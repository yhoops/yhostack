'use strict';

const fs = require('node:fs');
const path = require('node:path');

const heading = '[yhostack project context]';
const configFile = '.yhostack/config.json';
const contextLimit = 4200;
const engineeringPrinciples = [
  'Engineering principles:',
  '- Default to agile delivery. Build the smallest useful runnable vertical slice, validate it, and iterate.',
  '- Keep solutions simple and focused on current requirements. Avoid speculative abstractions, premature optimization, unnecessary compatibility layers, and overengineering.',
  '- Avoid excessive defensive code. Validate unknown input at system boundaries and handle failures where recovery or reporting has real value.',
  '- Implement clear, low-risk changes directly. Use planning, specifications, architecture reviews, and TDD when they answer a real question or prevent a likely regression.',
  '- Accept proportionate technical debt. Refactor when evidence shows a real maintenance, performance, or reliability problem.',
  '- Match verification to risk. Preserve data integrity, real security boundaries, user decisions, and necessary recovery.',
  '- Git is optional. Use branch and diff checks only when the project is already inside a Git repository and they matter to the task.',
  '- Never initialize Git or create or switch branches during session startup or task resumption. In non-Git projects, use task records and project files, and continue without Git.',
];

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
    const lines = [heading, 'Project index: ' + configFile, '', ...engineeringPrinciples,
      '', 'For substantial work, continue the matching task or existing tracker. Read the original task and decisions log before resuming.'];
    const appendBlock = block => {
      const extra = block.join('\n');
      if (lines.join('\n').length + 1 + extra.length > contextLimit) return false;
      lines.push(...block);
      return true;
    };
    if (identified) appendBlock(['', 'Developer: ' + developer]);
    const dir = localFile(root, config.tasks_dir ?? '.yhostack/tasks');
    const taskBlocks = [];
    let hasMoreTasks = false;
    if (dir && fs.statSync(dir).isDirectory()) {
      const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
      const currentIndex = entries.findIndex(entry => entry.name === current + '.md');
      if (currentIndex > 0) entries.unshift(...entries.splice(currentIndex, 1));
      for (const entry of entries) {
        const summary = taskSummary(dir, entry);
        if (!summary) continue;
        if (taskBlocks.length === 4) {
          hasMoreTasks = true;
          break;
        }
        const relative = excerpt(path.relative(root, path.join(dir, entry.name)).split(path.sep).join('/'));
        const preferred = entry.name === current + '.md';
        taskBlocks.push({ preferred, lines: [
          (preferred ? 'Current task: ' : '- ') + relative + ' — ' + summary.title,
          ...(summary.progress ? ['  Progress: ' + summary.progress] : []),
          ...(summary.next ? ['  Next: ' + summary.next] : []),
        ] });
      }
    }
    const currentTask = taskBlocks.find(task => task.preferred);
    if (currentTask) appendBlock(['', ...currentTask.lines]);
    appendBlock(['', 'Resolve guidance with yhostack.py context for affected paths. Read original sources, record verification in the task and update the owning docs for durable changes.']);
    const contexts = Array.isArray(config.contexts) ? config.contexts : [];
    const guidance = [];
    for (const item of contexts.slice(0, 5)) {
      if (!Array.isArray(item?.paths) || !Array.isArray(item.guides)) continue;
      const patterns = item.paths.filter(value => typeof value === 'string').slice(0, 4);
      const guides = item.guides.slice(0, 4).filter(value => localFile(root, value));
      if (!patterns.length || !guides.length) continue;
      const name = typeof item.name === 'string' ? item.name + ' — ' : '';
      guidance.push('- ' + excerpt(name + patterns.join(', ') + ' → ' + guides.join(', ')));
    }
    if (guidance.length) appendBlock(['', 'Project guidance index:', ...guidance]);
    if (!currentTask) {
      for (const task of taskBlocks) {
        if (!appendBlock(['', ...task.lines])) {
          hasMoreTasks = true;
          break;
        }
      }
    }
    if (hasMoreTasks) appendBlock(['', 'More active tasks via yhostack.py task list.']);
    return lines.join('\n');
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
