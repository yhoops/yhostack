'use strict';

const fs = require('node:fs');
const path = require('node:path');

const heading = '[yhostack project context]';
const configFile = '.yhostack/config.json';

function projectRoot(cwd) {
  if (typeof cwd !== 'string' || !path.isAbsolute(cwd)) return;
  for (let dir = fs.realpathSync(cwd); ; dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, configFile))) return dir;
    if (fs.existsSync(path.join(dir, '.git')) || dir === path.dirname(dir)) return;
  }
}

function localFile(root, relative) {
  if (typeof relative !== 'string' || path.isAbsolute(relative)) return;
  try {
    const file = fs.realpathSync(path.resolve(root, relative));
    const rel = path.relative(root, file);
    if (rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel)) return file;
  } catch {
    // Missing or inaccessible sources contribute no context.
  }
}

function read(file, maxBytes = 65536) {
  if (!file) return '';
  const stat = fs.lstatSync(file);
  return stat.isFile() && stat.size <= maxBytes ? fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '') : '';
}

function excerpt(value, limit = 180) {
  const text = value.replace(/\s+/g, ' ').trim();
  return text.length > limit ? text.slice(0, limit - 1) + '…' : text;
}

function taskSummary(directory, entry) {
  if (!entry.isFile() || !/^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?\.md$/.test(entry.name)) return;
  try {
    const body = read(path.join(directory, entry.name)).replace(/\r\n/g, '\n');
    const task = /^---\n([\s\S]*?)\n---\n\s*# ([^\n]+)/.exec(body);
    if (!task || !/^status:[ \t]*active[ \t]*$/m.test(task[1])) return;
    if (!task[1].split('\n').includes('id: ' + entry.name.slice(0, -3))) return;
    const sections = body.split(/^## /m);
    const section = name => excerpt(sections.find(part => part.startsWith(name + '\n'))?.slice(name.length) || '');
    return { title: excerpt(task[2]), progress: section('Current progress'), next: section('Next action') };
  } catch {
    // A task may be archived during startup.
  }
}

function sessionContext(cwd, options = {}) {
  try {
    const root = projectRoot(cwd);
    if (!root || (options.root && root !== fs.realpathSync(options.root))) return '';
    const config = JSON.parse(read(localFile(root, configFile)));
    if (config?.version !== 1) return '';
    const developer = read(localFile(root, '.yhostack/.developer'), 1024).trim();
    const identified = validDeveloper(developer);
    const current = identified
      ? read(localFile(root, '.yhostack/workspace/' + developer + '/current-task'), 128).trim()
      : '';
    const lines = [heading, 'Project index: ' + configFile,
      'Match any task candidates to the current request. For substantial work, read the matching task and decisions log or use the existing tracker. Verify branch, diff and evidence before resuming.',
      'Resolve guidance with yhostack.py context for affected paths. Read original sources, record verification in the task and update the owning docs for durable changes.'];
    if (identified) lines.push('Developer: ' + developer);
    const contexts = Array.isArray(config.contexts) ? config.contexts : [];
    for (const item of contexts.slice(0, 5)) {
      if (!Array.isArray(item?.paths) || !Array.isArray(item.guides)) continue;
      const patterns = item.paths.filter(value => typeof value === 'string').slice(0, 4);
      const guides = item.guides.slice(0, 4).filter(value => localFile(root, value));
      if (!patterns.length || !guides.length) continue;
      const name = typeof item.name === 'string' ? item.name + ' — ' : '';
      lines.push('- ' + excerpt(name + patterns.join(', ') + ' → ' + guides.join(', ')));
    }
    const dir = localFile(root, config.tasks_dir ?? '.yhostack/tasks');
    if (dir && fs.statSync(dir).isDirectory()) {
      let count = 0;
      const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
      const index = entries.findIndex(entry => entry.name === current + '.md');
      if (index > 0) entries.unshift(...entries.splice(index, 1));
      for (const entry of entries) {
        const summary = taskSummary(dir, entry);
        if (!summary) continue;
        if (++count > 4) {
          lines.push('More active tasks via yhostack.py task list.');
          break;
        }
        const relative = path.relative(root, path.join(dir, entry.name)).split(path.sep).join('/');
        const preferred = entry.name === current + '.md';
        lines.push((preferred ? 'Current task: ' : '- ') + relative + ' — ' + summary.title);
        if (summary.progress) lines.push('  Progress: ' + summary.progress);
        if (summary.next) lines.push('  Next: ' + summary.next);
        if (preferred) break;
      }
    }
    return lines.join('\n').slice(0, 4200);
  } catch {
    return '';
  }
}

function validDeveloper(name) {
  return typeof name === 'string' && name.length > 0 && name.length <= 80 && name.trim() === name &&
    !/[<>:"/\\|?*\p{Cc}]|[. ]$/u.test(name) && !/^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³]) *(?:\.|$)/i.test(name);
}

function run() {
  try {
    const { cwd, hook_event_name: event } = JSON.parse(fs.readFileSync(0, 'utf8'));
    if (event !== 'SessionStart') return;
    const options = { root: path.resolve(__dirname, '../../../..') };
    const additionalContext = sessionContext(cwd, options);
    if (additionalContext) console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: event, additionalContext } }));
  } catch {
    // Optional context should never interrupt session startup.
  }
}

module.exports = { heading, run, sessionContext, validDeveloper };
if (require.main === module) run();
