'use strict';

const fs = require('node:fs');
const path = require('node:path');

function object(value) {
  return value && typeof value === 'object' && !Array.isArray(value);
}

function hookCommand(script) {
  // Both hosts can launch in a subdirectory and execute commands through different shells.
  const bootstrap = [
    '/* yhostack project */',
    "const fs = require('node:fs'), path = require('node:path');",
    'for (let dir = process.cwd(); ; dir = path.dirname(dir)) {',
    "  const script = path.join(dir, '" + script + "');",
    '  if (fs.existsSync(script)) { require(script).run(); break; }',
    "  if (fs.existsSync(path.join(dir, '.git')) || dir === path.dirname(dir)) break;",
    '}',
  ];
  return 'node -e "' + bootstrap.join(' ') + '"';
}

function planHook(root, platform, files, inspectPath) {
  if (platform !== 'claude' && platform !== 'codex') return null;
  const isCodex = platform === 'codex';
  const relative = isCodex ? '.codex/hooks.json' : '.claude/settings.json';
  inspectPath(root, relative);
  const destination = path.join(root, relative);
  const before = fs.existsSync(destination) ? fs.readFileSync(destination, 'utf8') : null;
  try {
    const settings = before === null ? {} : JSON.parse(before.replace(/^\uFEFF/, ''));
    if (!object(settings)) throw new Error('expected an object');
    if (!Object.hasOwn(settings, 'hooks')) settings.hooks = {};
    if (!object(settings.hooks)) throw new Error('hooks must be an object');
    if (!Object.hasOwn(settings.hooks, 'SessionStart')) settings.hooks.SessionStart = [];
    const groups = settings.hooks.SessionStart;
    if (!Array.isArray(groups) || groups.some(group => !object(group) || !Array.isArray(group.hooks) || group.hooks.some(hook => !object(hook)))) {
      throw new Error('SessionStart must contain hook groups');
    }
    const asset = files.find(file => file.destination.endsWith('/session-context.cjs'));
    const command = hookCommand(asset.destination);
    const matcher = 'startup|resume|compact|clear' + (isCodex ? '|fork' : '');
    const registered = groups.some(group => group.matcher === matcher && group.hooks.some(hook => hook.type === 'command' && hook.command === command));
    if (!registered) groups.push({ matcher, hooks: [{ type: 'command', command, timeout: 5 }] });
    return { relative, before, data: registered ? before : JSON.stringify(settings, null, 2) + '\n' };
  } catch (error) {
    throw new Error('Invalid host configuration ' + destination + ': ' + error.message);
  }
}

module.exports = { planHook };
