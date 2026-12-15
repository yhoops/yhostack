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
const { Wizard, Cancelled } = require('./terminal.cjs');

const labels = { claude: 'Claude Code', codex: 'Codex', omp: 'Oh My Pi', pi: 'Pi' };
const identity = '.yhostack/.developer';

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
  const preserved = new Set();
  const hooks = [];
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
        preserved.add(destination);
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
      hooks.push(hook.relative);
    }
    tx.stage(relative, JSON.stringify(manifest, null, 2) + '\n', before);
  }
  return { tx, workspace, preserved, hooks };
}

async function runInit(options, locale, formatError = error => error.message) {
  const { t } = locale;
  const root = path.resolve(options.root || '.');
  if (!fs.lstatSync(root).isDirectory()) throw new Error(t('请选择项目目录', 'Expected project directory') + ' · ' + root);
  options.root = fs.realpathSync(root);
  const interactive = !options.legacy && (!options.developer || !options.selected.length);
  const rich = process.stdout.isTTY && process.env.TERM !== 'dumb';
  if (interactive && !(process.stdin.isTTY && rich)) {
    throw new Error(t('非交互安装需要开发者名和平台', 'Non-interactive init requires a developer and a platform') + ' · yhostack init -u NAME --codex');
  }
  const ui = rich ? new Wizard({ version, locale }) : null;
  const navigation = () => [t('↑↓ 移动   Enter 确认   Esc 取消', '↑↓ Move   Enter Confirm   Esc Cancel')];
  let applying = false;
  try {
    if (interactive && !locale.lang) {
      locale.lang = await ui.menu('选择语言 / Language', [{ label: '简体中文' }, { label: 'English' }], {
        help: ['↑↓ 移动 / Move   Enter 确认 / Confirm', 'Esc 取消 / Cancel'],
      }) ? 'en' : 'zh';
    }
    ui?.complete(t('语言', 'Language'), locale.lang === 'en' ? 'English' : '简体中文');
    const invalid = t('开发者名称无效，请使用有效的目录名（1–80 个字符）', 'Invalid developer name. Use a valid directory name (1–80 characters).');
    if (!options.developer) {
      const suggestion = suggestedDeveloper(root);
      options.developer = options.legacy ? suggestion || 'developer' : await ui.input(t('开发者名称', 'Developer name'), suggestion, {
        valid: validDeveloper, invalid, help: [t('Enter 确认   Esc 取消', 'Enter Confirm   Esc Cancel')],
      });
    }
    if (!validDeveloper(options.developer)) throw new Error(invalid);
    ui?.complete(t('开发者', 'Developer'), options.developer);
    if (!options.selected.length) {
      const found = platforms.map(name => detected(root, name));
      const indexes = await ui.menu(t('选择平台', 'Choose platforms'), platforms.map((name, i) => ({
        label: labels[name], meta: found[i] ? t('已检测', 'Detected') : t('未检测', 'Not detected'),
      })), {
        checked: found.flatMap((yes, i) => yes ? [i] : []),
        help: [t('↑↓ 移动   Space 选择   A 全选   I 反选', '↑↓ Move   Space Toggle   A All   I Invert'), t('Enter 确认   Esc 取消', 'Enter Confirm   Esc Cancel')],
        empty: t('请至少选择一个平台', 'Choose at least one platform'),
      });
      options.selected = indexes.map(i => platforms[i]);
    }
    ui?.complete(t('平台', 'Platforms'), options.selected.map(name => labels[name]).join(' · '));
    const preview = options.dryRun || (options.legacy && !options.apply);
    if (ui) ui.show({ status: 'working', title: t('检查项目与安装环境…', 'Checking project and environment…') });
    else console.log(t('安装预检', 'Install preflight') + ' · ' + options.root);
    const { tx, workspace, preserved, hooks } = prepare(options, t);
    const fields = [
      { label: t('项目目录', 'Project'), value: options.root },
      { label: t('工作区', 'Workspace'), value: workspace + '/' },
    ];
    const details = [t('项目工作流与技能 · 原生上下文 Hooks', 'Project workflow and skills · Native context hooks'),
      t('开发者工作区 · 任务与验收管理', 'Developer workspace · Tasks and acceptance')];
    if (preserved.size) details.push({ kind: 'warning', text: t('将保留本地修改的文件 ', 'Preserving locally edited files ') + preserved.size });
    ui?.complete(t('环境预检', 'Preflight'), t('通过', 'Passed'));
    if (preview) {
      if (ui) { ui.show({ title: t('安装预览', 'Install preview'), fields, details, final: true }); ui.close(); }
      else console.log(fields.map(field => field.value).join('\n'));
      for (const relative of hooks) console.log('SessionStart · ' + path.join(options.root, relative));
      for (const { relative, before, data } of tx.files.values()) {
        const action = preserved.has(relative) ? t('保留本地修改', 'Preserve local edit') : !before ? t('新增', 'Add') : before.equals(data) ? t('保留', 'Keep') : t('修改', 'Change');
        console.log(action + ' ' + relative);
      }
      return console.log(t('预览完成，未写入文件。', 'Preview complete. No files written.'));
    }
    if (interactive && await ui.menu(t('确认安装', 'Confirm installation'), [
      { label: t('确认安装', 'Install now') }, { label: t('取消', 'Cancel') },
    ], { fields, details, help: navigation() })) throw new Cancelled();
    const working = t('正在安装项目工作流…', 'Installing project workflow…');
    if (ui) ui.show({ status: 'working', title: working });
    else console.log(working);
    let processed = 0;
    let lastRender = Date.now();
    // Give the terminal a chance to flush the status before synchronous file operations.
    await new Promise(resolve => setImmediate(resolve));
    applying = true;
    tx.apply(entry => {
      processed++;
      if (ui && Date.now() - lastRender >= 80) {
        ui.show({ status: 'working', title: working, details: [t('配置文件 ', 'Configuring files ') + processed + '/' + tx.files.size,
          { text: entry.relative, kind: 'muted' }] });
        lastRender = Date.now();
      }
    });
    const hookStatus = t('Hook 已注册', 'Hook registered');
    const slash = options.selected.filter(name => name !== 'codex').map(name => labels[name]);
    const next = [];
    if (slash.length) next.push({ text: slash.join(' · '), kind: 'muted' }, { text: '  /yhostack', kind: 'active' });
    if (options.selected.includes('codex')) next.push({ text: 'Codex', kind: 'muted' }, { text: '  $yhostack', kind: 'active' });
    const trust = [t('请在宿主中信任项目并开启新会话', 'Trust the project in your host and start a new session')];
    if (options.selected.includes('codex')) trust.push(t('Codex 需通过 /hooks 或设置审核并信任 Hook', 'In Codex, review and trust hooks in /hooks or Settings'));
    if (ui) {
      ui.show({ completed: [], status: 'success', title: t('安装完成', 'Installed'), final: true,
        fields: [{ label: t('项目', 'Project'), value: path.basename(options.root) },
          { label: t('开发者', 'Developer'), value: options.developer }, { label: t('工作区', 'Workspace'), value: workspace + '/' }],
        details: ['', ...options.selected.map(name => ({ text: labels[name].padEnd(11) + '  ' + hookStatus, kind: 'success' })),
          ...(preserved.size ? [{ text: t('已保留本地修改文件 ', 'Preserved locally edited files ') + preserved.size, kind: 'warning' }] : []),
          '', t('开始使用', 'Get started'), ...next, '', ...trust.map(text => ({ text: '! ' + text, kind: 'warning' }))],
        help: [t('准备就绪', 'Ready')],
      });
    } else {
      console.log(t('安装完成', 'Installed') + ' · ' + workspace);
      for (const name of options.selected) console.log(labels[name] + ' · ' + hookStatus + t('，调用 ', ', invoke ') + (name === 'codex' ? '$yhostack' : '/yhostack'));
      if (preserved.size) console.log(t('已保留本地修改文件 ', 'Preserved locally edited files ') + preserved.size);
      for (const text of trust) console.log(text);
    }
  } catch (error) {
    if (ui) {
      if (error instanceof Cancelled) ui.show({ completed: [], status: 'cancel', title: t('已取消安装', 'Installation cancelled'), final: true });
      else ui.show({ status: 'error', title: applying ? t('安装失败', 'Installation failed') : t('环境预检失败', 'Preflight failed'),
        details: [formatError(error)], final: true, help: [error.rolledBack ? error.rollbackFailed?.length
          ? t('部分文件未能恢复，请检查以上路径', 'Some files could not be restored. Check the paths above')
          : t('已恢复本次修改', 'Changes from this installation were rolled back')
          : applying ? t('安装未完成', 'Installation did not complete') : t('本次未写入文件', 'No files written')],
      });
      error.reported = true;
    }
    throw error;
  } finally { ui?.close(); }
}

module.exports = { runInit, prepare };
