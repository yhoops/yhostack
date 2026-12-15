'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { getAssets, platforms } = require('./assets.cjs');
const { transaction, inspectPath } = require('./transaction.cjs');
const { manifestPathFor, readManifest, sha256 } = require('./update.cjs');
const { validDeveloper } = require('./session-context.cjs');
const { planHook } = require('./hook-install.cjs');
const { version } = require('../package.json');
const { menu, input, Cancelled } = require('./terminal.cjs');

const labels = { claude: 'Claude Code', codex: 'Codex', omp: 'Oh My Pi', pi: 'Pi' };
const identity = '.yhostack/.developer';
const color = (code, text) => process.stdout.isTTY && !process.env.NO_COLOR ? '\x1b[' + code + 'm' + text + '\x1b[0m' : text;

function detected(root, name) {
  if (fs.existsSync(path.join(root, '.' + name)) || fs.existsSync(path.join(root, manifestPathFor(name)))) return true;
  const suffixes = process.platform === 'win32' ? ['.exe', '.cmd', '.bat', '.ps1'] : [''];
  return (process.env.PATH || '').split(path.delimiter).some(dir => suffixes.some(ext => {
    const file = path.join(dir, name + ext);
    try {
      fs.accessSync(file, fs.constants.X_OK);
      return fs.statSync(file).isFile();
    } catch { return false; }
  }));
}

function suggestedDeveloper(root) {
  const current = inspectPath(root, identity);
  const local = current && fs.readFileSync(current, 'utf8').trim();
  if (validDeveloper(local)) return local;
  const git = spawnSync('git', ['config', 'user.name'], { cwd: root, encoding: 'utf8', windowsHide: true });
  const name = git.stdout?.trim();
  return validDeveloper(name) ? name : '';
}

function projectPlan(root, t) {
  const helper = path.join(__dirname, 'yhostack.py');
  const choices = process.platform === 'win32' ? ['python', 'py', 'python3'] : ['python3', 'python'];
  for (const python of choices) {
    const args = ['-I', '-B', '-X', 'utf8', helper, '--root', root, 'init', '--json'];
    if (python === 'py') args.unshift('-3');
    const result = spawnSync(python, args, { encoding: 'utf8', timeout: 15000, windowsHide: true });
    if (result.error?.code === 'ENOENT' || result.status === 9009) continue;
    if (result.status !== 0) throw new Error(t('Python 项目配置检查失败', 'Python project validation failed') + ' · ' + (result.error?.message || result.stderr.trim()));
    return JSON.parse(result.stdout);
  }
  throw new Error(t('请安装 Python 3 并加入 PATH', 'Install Python 3 on PATH'));
}

function stageProject(tx, root, developer, t) {
  const config = '.yhostack/config.json';
  const before = tx.read(config);
  const plan = projectPlan(root, t);
  const tasks = plan.config.tasks_dir ?? plan.tasks;
  if (!tasks || tasks.includes(':') || plan.tasks === '.' || /^[\\/]/.test(tasks)) throw new Error(t('任务目录无效', 'Invalid tasks_dir'));
  inspectPath(root, tasks, 'directory');
  tx.stage(config, before ?? JSON.stringify(plan.config, null, 2) + '\n', before);
  tx.directory(plan.tasks + '/archive');
  const ignore = '.yhostack/.gitignore';
  const original = tx.read(ignore);
  const rules = original?.toString() || '';
  const newline = rules && !rules.endsWith('\n') ? '\n' : '';
  const next = rules.trimEnd().split(/\r?\n/).at(-1) === '/.developer' ? rules : rules + newline + '/.developer\n';
  tx.stage(ignore, next, original);
  const workspace = '.yhostack/workspace/' + developer;
  for (const [file, initial] of [['current-task', ''], ['journal.md', '# ' + developer + '\n\n']]) {
    const relative = workspace + '/' + file;
    const existing = tx.read(relative);
    tx.stage(relative, existing ?? initial, existing);
  }
  tx.stage(identity, developer + '\n');
  return workspace;
}

function prepare({ root, developer, selected, agents }, t) {
  const tx = transaction(root);
  const workspace = stageProject(tx, root, developer, t);
  for (const platform of selected) {
    const relative = manifestPathFor(platform);
    const before = tx.read(relative);
    const manifest = readManifest(root, relative) || { version: 1, repository: 'yhoops/yhostack', ref: 'package', commit: version, files: {} };
    const assets = getAssets(agents, platform);
    const peer = { pi: 'codex', codex: 'pi' }[platform];
    const shared = peer ? readManifest(root, manifestPathFor(peer))?.files : null;
    for (const { source, destination } of assets) {
      const data = fs.readFileSync(path.join(__dirname, '..', source));
      const existing = tx.read(destination);
      const tracked = manifest.files[destination] || shared?.[destination];
      if (existing && !existing.equals(data)) {
        if (!tracked) throw new Error(t('已有文件内容不同', 'Existing file differs') + ': ' + destination);
        console.log(t('保留已有文件', 'Keep existing file') + ' · ' + destination);
        manifest.files[destination] = tracked;
        tx.stage(destination, existing, existing);
        continue;
      }
      tx.stage(destination, data, existing);
      manifest.files[destination] = sha256(data);
    }
    const hook = planHook(root, platform, assets, inspectPath);
    if (hook) {
      tx.stage(hook.relative, hook.data, hook.before === null ? null : Buffer.from(hook.before));
      console.log('  SessionStart · ' + path.join(root, hook.relative));
    }
    tx.stage(relative, JSON.stringify(manifest, null, 2) + '\n', before);
  }
  return { tx, workspace };
}

async function runInit(options, locale) {
  const { t } = locale;
  const root = path.resolve(options.root || '.');
  if (!fs.lstatSync(root).isDirectory()) throw new Error(t('请选择项目目录', 'Expected project directory') + ' · ' + root);
  options.root = fs.realpathSync(root);
  const interactive = !options.legacy && (!options.developer || !options.selected.length);
  if (interactive && !(process.stdin.isTTY && process.stdout.isTTY)) {
    throw new Error(t('非交互安装需要开发者名和平台', 'Non-interactive init requires a developer and a platform') + ' · yhostack init -u NAME --codex');
  }
  if (interactive) {
    console.log(color('1;36', [
      ' Y   Y  H   H   OOO   SSSS  TTTTT   AAA    CCCC  K  K',
      '  Y Y   HHHHH  O   O  SS      T    A   A  C      KKK ',
      '   Y    H   H  O   O    SS    T    AAAAA  C      K  K',
      '   Y    H   H   OOO   SSSS    T    A   A   CCCC  K   K',
    ].join('\n')) + '  v' + version);
    if (!locale.lang) locale.lang = await menu('◆ 选择语言 / Language', ['简体中文', 'English']) ? 'en' : 'zh';
    console.log(t('产品与工程工作流', 'Product and engineering workflow'));
  }
  const invalid = t('开发者名称无效，请使用有效的目录名（1–80 个字符）', 'Invalid developer name. Use a valid directory name (1–80 characters).');
  if (!options.developer) {
    let suggestion = suggestedDeveloper(root);
    if (options.legacy) options.developer = suggestion || 'developer';
    else {
      do {
        options.developer = await input(t('◆ 开发者名称  ', '◆ Developer name  '), suggestion);
        if (!validDeveloper(options.developer)) console.log(invalid);
        suggestion = '';
      } while (!validDeveloper(options.developer));
    }
  }
  if (!validDeveloper(options.developer)) throw new Error(invalid);
  if (!options.selected.length) {
    const found = platforms.map(name => detected(root, name));
    const rows = platforms.map((name, i) => labels[name].padEnd(17) + (found[i] ? t('已检测', 'Detected') : t('未检测', 'Not detected')));
    const indexes = await menu(t('◆ 选择至少一个平台', '◆ Choose one or more platforms'), rows, {
      checked: found.flatMap((yes, i) => yes ? [i] : []),
      help: t('↑↓ 移动  Space 选择  A 全选  I 反选  Enter 确认  Esc 取消', '↑↓ Move  Space Toggle  A All  I Invert  Enter Confirm  Esc Cancel'),
    });
    options.selected = indexes.map(i => platforms[i]);
  }
  const preview = options.dryRun || (options.legacy && !options.apply);
  console.log(color('36', preview ? t('◆ 预览', '◆ Preview') : t('◆ 安装预检', '◆ Install preflight')) + ' · ' + options.root);
  console.log('  ' + options.selected.map(name => labels[name]).join(' / '));
  const { tx, workspace } = prepare(options, t);
  console.log('  ' + workspace);
  console.log(t('  项目技能 · 原生 Hook · 开发者工作区 · 任务与验收', '  Project skills · Native hooks · Workspace · Tasks and acceptance'));
  if (preview) {
    for (const { relative, before, data } of tx.files.values()) {
      const action = !before ? t('新增', 'Add') : before.equals(data) ? t('保留', 'Keep') : t('修改', 'Change');
      console.log(action + ' ' + relative);
    }
    return console.log(t('预览完成，未写入文件。', 'Preview complete. No files written.'));
  }
  if (interactive && await menu(t('◆ 确认安装？', '◆ Install now?'), [t('是', 'Yes'), t('否', 'No')])) throw new Cancelled();
  console.log(t('◇ 正在安装工作流…', '◇ Installing workflow…'));
  tx.apply();
  console.log(color('32', t('✓ 安装完成', '✓ Installed')) + ' · ' + workspace);
  for (const name of options.selected) {
    const hook = ['codex', 'claude'].includes(name) ? 'SessionStart' : 'before_agent_start';
    console.log('  ✓ ' + labels[name] + ' · ' + hook + t(' 已注册，调用 ', ' registered, invoke ') + (name === 'codex' ? '$yhostack' : '/yhostack'));
  }
  console.log(t('在宿主中信任项目并开启新会话以加载 Hook。', 'Trust the project in your host and start a new session to load hooks.'));
  if (options.selected.includes('codex')) console.log(t('在 Codex /hooks 或设置中审核并信任 Hook。', 'Review and trust the hook in Codex /hooks or Settings > Hooks.'));
}

module.exports = { runInit, prepare };
