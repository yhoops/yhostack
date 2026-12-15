#!/usr/bin/env node
'use strict';

const { version } = require('./package.json');
const { platforms, resolveRoot } = require('./tools/assets.cjs');
const { installedPlatforms, installedVersion, checkProject, latestRelease, parseArgs, updateProject } = require('./tools/update.cjs');
const { runInit } = require('./tools/install.cjs');
const { Cancelled } = require('./tools/terminal.cjs');
const { uninstallProject } = require('./tools/uninstall.cjs');

const locale = { lang: null, t: (zh, en) => locale.lang === 'en' ? en : zh };
const { t } = locale;

function help(command) {
  console.log('yhostack v' + version);
  const usage = t('用法', 'Usage') + ' · yhostack ';
  if (command === 'init') {
    console.log(usage + 'init [-u NAME] [--claude] [--codex] [--omp] [--pi] [--root DIR] [--dry-run] [--lang zh|en]');
    console.log(t('缺少参数时打开向导。指定开发者和平台后直接安装。', 'Missing arguments open the wizard. A name and platform flags install directly.'));
    console.log(t('--dry-run 仅预览，--no-agents 跳过助手角色。', '--dry-run previews changes. --no-agents skips helper roles.'));
    console.log(t('兼容参数', 'Legacy options') + ' · --platform <claude|omp|codex|pi> [--scope project] [--apply] [--enable-hooks]');
    console.log(t('旧式 --platform 接受逗号分隔列表，需加 --apply 写入。项目默认启用 Hook。', 'Legacy --platform takes a comma-separated list and requires --apply to write. Project hooks are enabled by default.'));
  } else if (command === 'uninstall') {
    console.log(usage + 'uninstall [--root DIR] [--platform <claude|codex|omp|pi>] [--dry-run] [--lang zh|en]');
    console.log(t('默认移除全部项目安装。先用 --dry-run 预览。保留任务、工作区和用户修改。', 'Removes all project installs by default. Preview with --dry-run. Tasks, workspaces and local edits are preserved.'));
    console.log(t('全局 CLI 使用 npm uninstall -g @yhoops/yhostack 卸载。', 'Remove the global CLI with npm uninstall -g @yhoops/yhostack.'));
  } else if (['version', 'check', 'update'].includes(command)) {
    console.log(usage + command + ' [--root DIR] [--platform <claude|omp|codex|pi>] [--lang zh|en]');
    console.log(t('默认管理项目内全部已安装平台。version 离线查询，check 对比 GitHub 最新稳定版。', 'Defaults to all installed project platforms. version works offline. check compares the latest stable GitHub release.'));
    if (command === 'update') console.log(t('默认升级并备份。--dry-run 预览，--ref 指定分支或标签，--overwrite 覆盖本地修改。', 'Applies upgrades with backups. --dry-run previews, --ref selects a branch or tag, --overwrite replaces local edits.'));
  } else {
    console.log(usage + '<init|version|check|update|uninstall> [--lang zh|en]');
    console.log(t('在项目目录运行 yhostack init。使用 yhostack <命令> --help 查看详情。', 'Run yhostack init in a project. See yhostack <command> --help for details.'));
  }
}

function parseInit(args) {
  const options = { agents: true, selected: [] };
  const seen = new Set();
  for (let i = 0; i < args.length; i++) {
    const flag = args[i];
    if (seen.has(flag)) throw new Error(t('重复选项', 'Repeated option') + ' ' + flag);
    seen.add(flag);
    if (flag === '--apply') options.apply = true;
    else if (flag === '--dry-run') options.dryRun = true;
    else if (flag === '--no-agents') options.agents = false;
    else if (flag === '--enable-hooks') continue;
    else if (platforms.some(name => flag === '--' + name)) options.selected.push(flag.slice(2));
    else if (['-u', '--platform', '--root', '--scope'].includes(flag)) {
      const value = args[++i];
      if (!value || value.startsWith('-')) throw new Error(t('缺少参数值', 'Missing value for') + ' ' + flag);
      if (flag === '-u') options.developer = value;
      if (flag === '--root') options.root = value;
      if (flag === '--scope') resolveRoot('claude', value);
      if (flag === '--platform') options.legacy = value.split(',');
    } else throw new Error(t('未知选项', 'Unknown option') + ' ' + flag);
  }
  if (options.apply && options.dryRun) throw new Error(t('请选择其中一个参数', 'Choose only one') + ' · --apply / --dry-run');
  if (options.legacy) {
    if (options.selected.length || options.legacy.some(name => !platforms.includes(name)) || new Set(options.legacy).size !== options.legacy.length) {
      throw new Error(t('请单独指定有效的平台列表', 'Specify a valid platform list separately') + ' · --platform claude,codex,omp,pi');
    }
    options.selected = options.legacy;
  }
  return options;
}

const checkLabels = {
  'no-release': '尚无稳定版', 'not-installed': '尚未安装', 'unknown-local-version': '本地版本未知',
  'update-available': '可更新', ahead: '高于稳定版', current: '已是最新', 'different-source': '来源不同',
};

async function maintain(command, args) {
  if (command !== 'update' && args.some(arg => ['--ref', '--apply', '--overwrite'].includes(arg))) {
    throw new Error(t('此选项仅适用于 update', 'This option requires update'));
  }
  const options = parseArgs(args);
  if (command === 'uninstall') {
    const result = uninstallProject({ ...options, dryRun: !options.apply });
    console.log((result.applied ? t('已卸载', 'Uninstalled') : t('卸载预览', 'Uninstall preview')) + ' · ' + result.platforms.join(', '));
    for (const file of result.removed) console.log(t('移除', 'Remove') + ' ' + file);
    for (const file of result.shared) console.log(t('其他已安装平台仍在使用', 'Kept for another installed platform') + ' ' + file);
    for (const file of result.preserved) console.log(t('保留本地修改', 'Preserve local edit') + ' ' + file);
    if (!result.applied) console.log(t('预览完成，未写入文件。', 'Preview complete. No files written.'));
    console.log(t('项目任务、身份和个人工作区均已保留。使用 npm uninstall -g @yhoops/yhostack 移除全局 CLI。', 'Project tasks, identity and personal workspaces were kept. Remove the global CLI with npm uninstall -g @yhoops/yhostack.'));
    return;
  }
  if (command === 'update') {
    const result = await updateProject(options);
    console.log((result.applied ? t('已升级', 'Applied') : t('预览', 'Preview')) + ' · ' + result.platform + ' · ' + result.ref + ' @ ' + result.commit);
    const actions = { add: t('新增', 'Add'), replace: t('更新', 'Update'), unchanged: t('保留', 'Keep'), conflicts: t('保留本地修改', 'Preserve local edit'), deleted: t('保留删除状态', 'Preserve deletion') };
    for (const [key, label] of Object.entries(actions)) {
      for (const file of result[key]) console.log(label + ' ' + file.destination);
    }
    if (result.backup) console.log(t('备份', 'Backup') + ' · ' + result.backup);
    return;
  }
  const root = resolveRoot(options.platform || 'claude', options.scope, options.root);
  const selected = options.platform ? [options.platform] : installedPlatforms(root);
  console.log('CLI: v' + version);
  if (!selected.length) return console.log(t('项目尚未安装 yhostack', 'No project installation'));
  const latest = command === 'check' ? await latestRelease() : undefined;
  for (const platform of selected) {
    const check = command === 'check' && await checkProject({ root, platform, latest });
    const local = check ? check.local : installedVersion(root, platform);
    console.log(t('平台', 'Platform') + ': ' + platform);
    console.log(t('项目', 'Project') + ': ' + (local.version || local.ref || t('未知', 'unknown')));
    if (check) console.log(t('最新稳定版', 'Latest stable') + ' · ' + (check.latest?.version || t('暂无', 'none')) + ' · ' + t(checkLabels[check.status], check.status));
  }
}

async function main(args) {
  const index = args.indexOf('--lang');
  if (index >= 0) {
    const lang = args[index + 1];
    if (!['zh', 'en'].includes(lang) || args.lastIndexOf('--lang') !== index) throw new Error('请选择语言 / Choose a language · --lang zh|en');
    locale.lang = lang;
    args.splice(index, 2);
  }
  const command = args.shift();
  if (!command || ['--help', '-h'].includes(command) || args.includes('-h') || args.includes('--help')) return help(command);
  if (command === '--version') return console.log(version);
  if (command === 'init') return runInit(parseInit(args), locale, errorText);
  if (['version', 'check', 'update', 'uninstall'].includes(command)) return maintain(command, args);
  throw new Error(t('未知命令', 'Unknown command') + ' · yhostack --help');
}

function errorText(error) {
  if (error.message.startsWith('--scope must')) {
    return t('仅支持项目级安装。请在项目中重新运行 yhostack init -u NAME --codex，旧用户级文件可手动管理。', 'Only project scope is supported. Run yhostack init -u NAME --codex in the project. Manage old user files manually.');
  }
  if (locale.lang === 'en') return error.message;
  const system = { ENOENT: '找不到路径', EPERM: '权限不足', EACCES: '无法访问', ENOSPC: '磁盘空间不足', EEXIST: '路径已存在或安装正在进行' };
  if (system[error.code]) return system[error.code] + ' · ' + error.path;
  const messages = {
    'Refusing linked path': '路径含符号链接', 'Expected directory': '需要目录', 'Expected regular file': '需要普通文件',
    'Invalid host configuration': '宿主配置无效', 'Cannot read': '无法读取', 'Unsupported or invalid': '格式不受支持或无效',
    'Invalid file entry in': '清单中包含无效文件', 'Changed during preview': '预览期间文件已发生变化',
    'Invalid project path': '项目路径无效', 'Conflicting assets': '安装文件冲突', 'Platform is not installed': '尚未安装该平台',
    'Invalid GitHub ref': 'GitHub 分支或标签无效', 'Repeated option': '选项重复', 'Unknown update option': '未知选项',
    'No stable GitHub release is published yet. Specify --ref to update from a branch or tag.': 'GitHub 暂无稳定版，请使用 --ref 指定分支或标签。',
    'No yhostack installation manifest found. Run yhostack init first.': '找不到项目安装清单，请先运行 yhostack init。',
    'No project yhostack installation found.': '当前项目没有 yhostack 安装记录。',
    'Choose either --apply or --dry-run, not both.': '请在 --apply 和 --dry-run 中选择一项。',
    '--platform must be claude, omp, codex, or pi': '--platform 可选 claude、omp、codex 或 pi',
    'fetch failed': '网络请求失败',
  };
  for (const [message, translated] of Object.entries(messages)) {
    if (error.message.startsWith(message)) return translated + error.message.slice(message.length);
  }
  return error.message.replace('requires a value', '需要参数值').replace('Rollback incomplete', '以下文件未能恢复');
}

main(process.argv.slice(2)).catch(error => {
  if (error instanceof Cancelled) {
    if (!error.reported) console.log(t('已取消安装。', 'Installation cancelled.'));
    process.exitCode = error.exitCode;
    return;
  }
  if (!error.reported) console.error(t('yhostack 操作失败 · ', 'yhostack: ') + errorText(error));
  process.exitCode = 1;
});
