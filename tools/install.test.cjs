'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { getAssets } = require('./assets.cjs');
const { installedVersion, manifestPathFor, sha256 } = require('./update.cjs');
const packageVersion = require('../package.json').version;
const source = path.resolve(__dirname, '..');
const upstreamSources = require('../skills/yhostack/references/.upstream/sources.json');
const upstreamSkills = [
  'grilling', 'to-spec', 'to-tickets', 'improve-codebase-architecture',
  'reframe', 'sharpen', 'create-verification-skill', 'tdd', 'correct', 'no-prose',
];

function assertBundledSkills(directory) {
  const routes = fs.readFileSync(path.join(directory, 'yhostack/references/routes.md'), 'utf8');
  for (const name of upstreamSkills) {
    const file = `${name}/SKILL.md`;
    const content = fs.readFileSync(path.join(directory, file), 'utf8');
    assert.equal(content.match(/^name: (.+)$/m)?.[1], name);
    assert.ok(routes.includes(`[${name}](../../${file})`), `missing route to ${file}`);
  }
  for (const snapshot of Object.values(upstreamSources)) {
    for (const [file, hash] of Object.entries(snapshot.files)) {
      assert.equal(sha256(fs.readFileSync(path.join(directory, file))), hash, file);
    }
  }
}

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'yhostack install '));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const run = (...args) => spawnSync(process.execPath,
    [path.join(source, 'cli.cjs'), 'init', '--root', root, '--lang', 'en', ...(args.includes('--platform') ? [] : ['-u', 'tester', '--claude']), ...args], { encoding: 'utf8' });
  return { root, run };
}

function isolatedUserRun(root, ...args) {
  return spawnSync(process.execPath, [path.join(source, 'cli.cjs'), ...args], {
    encoding: 'utf8', cwd: root,
    env: {
      ...process.env,
      CLAUDE_CONFIG_DIR: path.join(root, 'Claude user'),
      CODEX_HOME: path.join(root, 'Codex user'),
      PI_CONFIG_DIR: path.join(root, 'OMP user'),
      PI_CODING_AGENT_DIR: '', OMP_PROFILE: '', PI_PROFILE: '',
    },
  });
}

test('uninstall help describes project cleanup and global CLI removal', t => {
  const cli = (...args) => spawnSync(process.execPath, [path.join(source, 'cli.cjs'), ...args], { encoding: 'utf8' });
  const help = cli('uninstall', '--help');
  assert.equal(help.status, 0, help.stderr);
  assert.match(help.stdout, /yhostack uninstall.*--dry-run/);
  assert.ok(help.stdout.includes('npm uninstall -g @yhoops/yhostack'));
  assert.ok(cli('--help').stdout.includes('update|uninstall'));
});

test('all entry points reject user scope before writing', t => {
  const { root } = fixture(t);
  for (const command of ['init', 'check', 'version', 'update']) {
    const result = isolatedUserRun(root, command, '--scope', 'user', '--platform', 'omp');
    assert.equal(result.status, 1);
    assert.match(result.stderr, /仅支持项目级/);
    assert.deepEqual(fs.readdirSync(root), []);
  }
});

test('project scope can select both Agents using the current working directory', t => {
  const { root } = fixture(t);
  const result = isolatedUserRun(root, 'init', '--scope', 'project', '--platform', 'claude,omp', '--apply');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.existsSync(path.join(root, '.claude/skills/yhostack/SKILL.md')), true);
  assert.equal(fs.existsSync(path.join(root, '.omp/skills/yhostack/SKILL.md')), true);
  assert.equal(fs.existsSync(path.join(root, 'Claude user')), false);
  assert.equal(fs.existsSync(path.join(root, 'OMP user')), false);
});

test('Codex project installation creates discoverable skills and uses the native invocation', t => {
  const { root, run } = fixture(t);
  const result = run('--platform', 'codex', '--apply');
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /invoke \$yhostack/);
  assertBundledSkills(path.join(root, '.agents/skills'));
  assert.equal(fs.existsSync(path.join(root, '.agents/skills/yhostack/SKILL.md')), true);
  assert.equal(fs.existsSync(path.join(root, '.agents/skills/yhostack-init/SKILL.md')), true);
  assert.equal(fs.existsSync(path.join(root, '.agents/skills/yhostack/tools/yhostack.py')), true);
  assert.equal(fs.existsSync(path.join(root, '.agents/commands/yhostack.md')), false);
  assert.equal(fs.existsSync(path.join(root, 'AGENTS.md')), false);
  assert.equal(installedVersion(root, 'codex').version, `v${packageVersion}`);
});

test('a conflict in the second selected Agent prevents writes to the first', t => {
  const { root } = fixture(t);
  const conflict = path.join(root, '.omp/agents/yhostack-reviewer.md');
  fs.mkdirSync(path.dirname(conflict), { recursive: true });
  fs.writeFileSync(conflict, 'user content');
  const result = isolatedUserRun(root, 'init', '-u', 'test', '--claude', '--omp', '--lang', 'en');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Existing file differs/);
  assert.equal(fs.existsSync(path.join(root, '.claude')), false);
  assert.equal(fs.existsSync(path.join(root, '.omp/skills')), false);
  assert.equal(fs.readFileSync(conflict, 'utf8'), 'user content');
});

test('invalid scope and ambiguous user targets do not write files', t => {
  const { root } = fixture(t);
  for (const args of [
    ['--scope', 'invalid'], ['--scope'], ['--scope', 'user'],
    ['--scope', 'user', '--platform', 'claude,claude'],
    ['--scope', 'user', '--platform', 'claude,omp', '--root', root],
  ]) {
    const result = isolatedUserRun(root, 'init', ...args, '--apply');
    assert.equal(result.status, 1, result.stdout);
    assert.deepEqual(fs.readdirSync(root), []);
  }
});

test('adding optional roles to a project install updates their managed hashes', t => {
  const { root } = fixture(t);
  const args = ['init', '--scope', 'project', '--platform', 'omp', '--apply'];
  assert.equal(isolatedUserRun(root, ...args, '--no-agents').status, 0);
  const target = path.join(root, '.omp');
  assert.equal(fs.existsSync(path.join(target, 'agents')), false);
  const result = isolatedUserRun(root, ...args);
  assert.equal(result.status, 0, result.stderr);
  const manifest = JSON.parse(fs.readFileSync(path.join(target, '.yhostack-install.json'), 'utf8'));
  assert.equal(manifest.files['.omp/agents/yhostack-reviewer.md'], sha256(fs.readFileSync(path.join(target, 'agents/yhostack-reviewer.md'))));
});

function sessionStart(command, cwd, source = 'startup') {
  const result = spawnSync(command, {
    cwd, shell: true, encoding: 'utf8', timeout: 5000,
    input: JSON.stringify({ cwd, source, hook_event_name: 'SessionStart' }),
  });
  assert.equal(result.status, 0, result.stderr);
  if (!result.stdout.trim()) return '';
  const { hookSpecificOutput } = JSON.parse(result.stdout);
  assert.equal(hookSpecificOutput.hookEventName, 'SessionStart');
  return hookSpecificOutput.additionalContext;
}

for (const platform of ['claude', 'codex']) {
  test(platform + ' merges project hooks once and handles session lifecycle events', t => {
    const { root, run } = fixture(t);
    const settings = platform === 'claude' ? 'settings.json' : 'hooks.json';
    const nested = path.join(root, 'src');
    fs.mkdirSync(nested);
    const file = path.join(root, '.' + platform, settings);
    const other = { matcher: 'startup', hooks: [{ type: 'command', command: 'another-tool' }] };
    const original = JSON.stringify({ description: 'keep', hooks: { SessionStart: [other], Stop: [other] } });
    fs.mkdirSync(path.dirname(file));
    fs.writeFileSync(file, original);
    assert.ok(run('--platform', platform).stdout.includes(file));
    assert.equal(fs.readFileSync(file, 'utf8'), original);
    for (let i = 0; i < 2; i++) {
      const result = run('--platform', platform, '--apply');
      assert.equal(result.status, 0, result.stderr);
    }
    const merged = JSON.parse(fs.readFileSync(file));
    assert.equal(merged.description, 'keep');
    assert.deepEqual(merged.hooks.Stop, [other]);
    assert.equal(merged.hooks.SessionStart.length, 2);
    assert.deepEqual(merged.hooks.SessionStart[0], other);
    const group = merged.hooks.SessionStart[1];
    for (const event of ['startup', 'resume', 'compact', 'clear', ...(platform === 'codex' ? ['fork'] : [])]) {
      assert.match(event, new RegExp(group.matcher));
      const context = sessionStart(group.hooks[0].command, nested, event);
      assert.match(context, /project context/);
      assert.match(context, /Engineering principles:/);
      assert.match(context, /smallest useful runnable vertical slice/);
      assert.match(context, /Avoid excessive defensive code/);
      assert.match(context, /Git is optional/);
      assert.match(context, /Never initialize Git or create or switch branches during session startup or task resumption/);
      assert.match(context, /continue without Git/);
      assert.equal(fs.existsSync(path.join(root, '.git')), false);
      assert.equal((context.match(/Engineering principles:/g) || []).length, 1);
    }
    fs.writeFileSync(path.join(nested, '.git'), 'gitdir: elsewhere');
    assert.equal(sessionStart(group.hooks[0].command, nested), '');
    const manifest = JSON.parse(fs.readFileSync(path.join(root, manifestPathFor(platform))));
    assert.equal(manifest.files['.' + platform + '/' + settings], undefined);
  });
}

test('invalid shared hook settings stop the entire install during preflight', t => {
  const { root, run } = fixture(t);
  fs.mkdirSync(path.join(root, '.codex'));
  const file = path.join(root, '.codex/hooks.json');
  for (const data of ['{', 'null', '{"hooks":[]}', '{"hooks":{"SessionStart":[{}]}}']) {
    fs.writeFileSync(file, data);
    const result = run('--platform', 'claude,omp,codex', '--apply');
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Invalid host configuration/);
    assert.deepEqual(fs.readdirSync(root), ['.codex']);
    assert.equal(fs.readFileSync(file, 'utf8'), data);
  }
});

test('session summary previews active tasks, scoped guidance and original paths within a fixed budget', t => {
  const { sessionContext } = require('./session-context.cjs');
  const { root } = fixture(t);
  const tasks = path.join(root, 'work');
  fs.mkdirSync(tasks);
  fs.mkdirSync(path.join(root, '.yhostack'));
  const config = path.join(root, '.yhostack/config.json');
  fs.writeFileSync(config, '{');
  assert.equal(sessionContext(root), '');
  fs.writeFileSync(config, JSON.stringify({ version: 1, tasks_dir: 'work', contexts: [
    null, { name: 'app', paths: ['src/**'], guides: ['Guide.md', 'gone.md'] },
  ] }));
  fs.writeFileSync(path.join(root, 'Guide.md'), 'Do not inline this file');
  const task = slug => ['---', 'id: ' + slug, 'status: active', '---', '', '# 中文 ' + slug,
    '## Current progress', 'Working', '## Verification evidence', 'do not inject', '## Next action', 'Review'].join('\r\n');
  fs.writeFileSync(path.join(tasks, 'bad.md'), 'invalid');
  fs.writeFileSync(path.join(tasks, 'old.md'), task('old').replace('active', 'archived'));
  fs.mkdirSync(path.join(tasks, 'archive'));
  fs.writeFileSync(path.join(tasks, 'archive/hidden.md'), task('hidden'));
  const empty = sessionContext(root);
  assert.match(empty, /Engineering principles:/);
  assert.match(empty, /Avoid excessive defensive code/);
  assert.doesNotMatch(empty, /Developer:|Current task:/);
  assert.match(empty, /src\/\*\* → Guide.md/);
  assert.doesNotMatch(empty, /Do not inline|gone.md|中文/);
  fs.writeFileSync(path.join(tasks, 'alpha.md'), task('alpha'));
  fs.writeFileSync(path.join(root, '.yhostack/.developer'), 'amy');
  const workspace = path.join(root, '.yhostack/workspace/amy');
  fs.mkdirSync(workspace, { recursive: true });
  fs.writeFileSync(path.join(workspace, 'current-task'), 'alpha\n');
  const single = sessionContext(root);
  assert.match(single, /work\/alpha.md — 中文 alpha\n  Progress: Working\n  Next: Review/);
  assert.match(single, /Developer: amy/);
  assert.ok(single.indexOf('Engineering principles:') < single.indexOf('Developer: amy'));
  assert.ok(single.indexOf('Developer: amy') < single.indexOf('Current task: work/alpha.md'));
  assert.doesNotMatch(single, /do not inject/);
  fs.writeFileSync(path.join(workspace, 'current-task'), '');
  for (const slug of ['beta', 'gamma', 'delta', 'epsilon']) {
    fs.writeFileSync(path.join(tasks, slug + '.md'), task(slug) + 'x'.repeat(3000));
  }
  const multiple = sessionContext(root);
  assert.match(multiple, /中文 beta/);
  assert.equal(multiple.match(/中文/g).length, 4);
  assert.match(multiple, /task list/);
  assert.ok(multiple.length <= 4200);
  const outside = fixture(t).root;
  fs.writeFileSync(path.join(outside, 'external.md'), task('external'));
  fs.symlinkSync(outside, path.join(root, 'link'), process.platform === 'win32' ? 'junction' : 'dir');
  fs.writeFileSync(config, JSON.stringify({ version: 1, tasks_dir: 'link' }));
  assert.doesNotMatch(sessionContext(root), /external/);
});

test('session context prioritizes engineering principles and fits available task summaries within budget', t => {
  const { sessionContext } = require('./session-context.cjs');
  const { root } = fixture(t);
  const tasks = path.join(root, 'work');
  fs.mkdirSync(tasks);
  const base = path.join(root, '.yhostack');
  fs.mkdirSync(base, { recursive: true });
  fs.writeFileSync(path.join(base, 'config.json'), JSON.stringify({ version: 1, tasks_dir: 'work', contexts: [] }));
  const contexts = [];
  for (let index = 0; index < 5; index++) {
    const guide = 'Guide-' + index + '.md';
    fs.writeFileSync(path.join(root, guide), 'guide');
    contexts.push({ name: 'guidance-' + index, paths: ['src/' + 'path/'.repeat(30) + index], guides: [guide] });
  }
  fs.writeFileSync(path.join(base, 'config.json'), JSON.stringify({ version: 1, tasks_dir: 'work', contexts }));
  const task = slug => [
    '---', 'id: ' + slug, 'status: active', '---', '', '# ' + slug + ' '.repeat(175),
    '## Current progress', 'p'.repeat(400), '## Next action', 'n'.repeat(400),
  ].join('\n');
  for (const slug of ['alpha', 'beta', 'gamma', 'delta', 'epsilon']) fs.writeFileSync(path.join(tasks, slug + '.md'), task(slug));

  const context = sessionContext(root);
  assert.ok(context.length <= 4200);
  assert.ok(context.length > 3600);
  assert.match(context, /Engineering principles:/);
  assert.match(context, /guidance-0/);
  assert.match(context, /work\/alpha\.md — alpha/);
  assert.match(context, /  Progress: p{100}/);
  assert.match(context, /  Next: n{100}/);
  assert.match(context, /More active tasks via yhostack\.py task list/);
});

test('preview is read-only', t => {
  const { root, run } = fixture(t);
  const result = run('--dry-run');
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Preview/);
  assert.deepEqual(fs.readdirSync(root), []);
});

test('installs exact assets, supports spaces, preserves user files and repeats safely', t => {
  const { root, run } = fixture(t);
  fs.writeFileSync(path.join(root, 'CLAUDE.md'), 'custom');
  fs.mkdirSync(path.join(root, '.claude'));
  fs.writeFileSync(path.join(root, '.claude/settings.json'), '{}');
  let result = run('--apply');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.readFileSync(path.join(root, '.claude/skills/yhostack/SKILL.md'), 'utf8'),
    fs.readFileSync(path.join(source, 'skills/yhostack/SKILL.md'), 'utf8'));
  assert.equal(fs.readFileSync(path.join(root, '.claude/skills/yhostack-task/SKILL.md'), 'utf8'),
    fs.readFileSync(path.join(source, 'skills/yhostack-task/SKILL.md'), 'utf8'));
  assert.match(fs.readFileSync(path.join(root, '.claude/skills/yhostack/SKILL.md'), 'utf8'),
    /substantial work with multiple outcomes[\s\S]*before implementation/i);
  assert.equal(fs.readFileSync(path.join(root, '.claude/skills/yhostack/references/readme.md'), 'utf8'),
    fs.readFileSync(path.join(source, 'skills/yhostack/references/readme.md'), 'utf8'));
  assertBundledSkills(path.join(root, '.claude/skills'));
  assert.equal(fs.readdirSync(path.join(root, '.claude/agents')).length, 3);
  assert.equal(fs.readFileSync(path.join(root, '.claude/skills/yhostack/tools/yhostack.py'), 'utf8'),
    fs.readFileSync(path.join(source, 'tools/yhostack.py'), 'utf8'));
  assert.equal(fs.readFileSync(path.join(root, 'CLAUDE.md'), 'utf8'), 'custom');
  const settings = JSON.parse(fs.readFileSync(path.join(root, '.claude/settings.json'), 'utf8'));
  assert.equal(settings.hooks.SessionStart.length, 1);
  assert.equal(fs.existsSync(path.join(root, '.yhostack/config.json')), true);
  result = run('--apply');
  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stdout, /^Add /m);
});

test('late conflict prevents all writes and protects changed content', t => {
  const { root, run } = fixture(t);
  const destination = path.join(root, '.claude/agents/yhostack-reviewer.md');
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, 'user changes');
  const result = run('--apply');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Existing file differs/);
  assert.equal(fs.existsSync(path.join(root, '.claude/skills')), false);
  assert.equal(fs.readFileSync(destination, 'utf8'), 'user changes');
});

test('optional agents are not installed', t => {
  const { root, run } = fixture(t);
  assert.equal(run('--apply', '--no-agents').status, 0);
  assert.equal(fs.existsSync(path.join(root, '.claude/agents')), false);
});

test('rejects a file blocking a destination directory before writing', t => {
  const { root, run } = fixture(t);
  fs.writeFileSync(path.join(root, '.claude'), 'keep');
  const result = run('--apply');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Expected directory/);
  assert.deepEqual(fs.readdirSync(root), ['.claude']);
});

test('refuses linked installation directory, leaving external directory untouched', t => {
  const { root, run } = fixture(t);
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'yhostack outside '));
  t.after(() => fs.rmSync(outside, { recursive: true, force: true }));
  fs.symlinkSync(outside, path.join(root, '.claude'), process.platform === 'win32' ? 'junction' : 'dir');
  const result = run('--apply');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Refusing linked path/);
  assert.deepEqual(fs.readdirSync(outside), []);
});

test('installs native oh-my-pi skills, command, restricted agents, and a manifest', t => {
  const { root, run } = fixture(t);
  const result = run('--platform', 'omp', '--apply');
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
  assert.equal(fs.existsSync(path.join(root, '.omp/skills/yhostack/SKILL.md')), true);
  assertBundledSkills(path.join(root, '.omp/skills'));
  for (const skill of ['discover', 'prototype', 'verify', 'init', 'task', 'knowledge', 'architecture', 'skill-discovery', 'check-health']) {
    assert.equal(fs.existsSync(path.join(root, `.omp/skills/yhostack-${skill}/SKILL.md`)), true);
  }
  assert.equal(fs.existsSync(path.join(root, '.omp/commands/yhostack.md')), true);
  assert.match(fs.readFileSync(path.join(root, '.omp/commands/yhostack.md'), 'utf8'), /description: Start or resume/);
  assert.match(fs.readFileSync(path.join(root, '.omp/agents/yhostack-reviewer.md'), 'utf8'), /tools: read, grep, find, bash/);
  assert.equal(fs.existsSync(path.join(root, '.omp/yhostack/tools/yhostack.py')), true);
  assert.equal(fs.readFileSync(path.join(root, '.omp/yhostack/tools/session-context.cjs'), 'utf8'),
    fs.readFileSync(path.join(source, 'tools/session-context.cjs'), 'utf8'));
  assert.match(fs.readFileSync(path.join(root, '.omp/extensions/omp-session-context.ts'), 'utf8'),
    /context\.sessionContext\(ctx\.cwd\)/);
  assert.equal(fs.existsSync(path.join(root, '.omp/agents/yhostack-implementer.md')), true);
  assert.equal(fs.existsSync(path.join(root, '.claude')), false);
  const manifest = JSON.parse(fs.readFileSync(path.join(root, '.omp/.yhostack-install.json'), 'utf8'));
  const guidePath = '.omp/skills/yhostack/references/readme.md';
  assert.equal(fs.readFileSync(path.join(root, guidePath), 'utf8'),
    fs.readFileSync(path.join(source, 'skills/yhostack/references/readme.md'), 'utf8'));
  assert.ok(manifest.files[guidePath]);
});

test('init help describes platform selection and invalid platform does not write files', t => {
  const { root, run } = fixture(t);
  const help = spawnSync(process.execPath, [path.join(source, 'cli.cjs'), 'init', '--help'], { encoding: 'utf8' });
  assert.match(help.stdout, /--platform <claude\|omp\|codex\|pi>/);
  assert.equal(run('--platform', 'unknown', '--apply').status, 1);
  assert.deepEqual(fs.readdirSync(root), []);
});

test('installed skill and delegate metadata is discoverable with bounded tool permissions', t => {
  const { root, run } = fixture(t);
  const result = run('--platform', 'omp', '--apply');
  assert.equal(result.status, 0, result.stderr);
  const allowed = {
    implementer: ['read', 'write', 'edit', 'bash', 'grep', 'find'],
    researcher: ['read', 'grep', 'find', 'bash', 'web_search'],
    reviewer: ['read', 'grep', 'find', 'bash'],
  };
  for (const { destination } of getAssets(true, 'omp')) {
    const match = destination.match(/\/(skills|agents)\/(yhostack(?:-[a-z]+)?)(?:\/SKILL)?\.md$/);
    if (!match) continue;
    const [, kind, name] = match;
    const text = fs.readFileSync(path.join(root, destination), 'utf8').replaceAll('\r\n', '\n');
    const parts = text.split(/^---$/m);
    assert.equal(parts[0], '', destination);
    assert.ok(parts[2]?.trim(), destination);
    assert.equal(parts[1].match(/^name: (.+)$/m)?.[1], name, destination);
    assert.match(parts[1], /^description: \S.+$/m, destination);
    if (name === 'yhostack-prototype') assert.match(parts[2], /Do not use Emoji as icons/);
    if (name === 'yhostack') assert.match(parts[2], /workflow\.max_concurrency/);
    if (kind === 'agents') {
      const tools = parts[1].match(/^tools: (.+)$/m)?.[1].split(/,\s*/);
      assert.deepEqual(new Set(tools), new Set(allowed[name.slice('yhostack-'.length)]), name);
    }
  }
});

test('a conflicting standalone skill blocks the entire install without replacing it', t => {
  const { root, run } = fixture(t);
  const directory = path.join(root, '.agents/skills');
  const file = path.join(directory, 'tdd/SKILL.md');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, 'local tdd');
  const result = run('--platform', 'codex', '--apply');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Existing file differs: .*tdd/);
  assert.equal(fs.readFileSync(file, 'utf8'), 'local tdd');
  assert.deepEqual(fs.readdirSync(directory), ['tdd']);
});

test('relative Markdown links resolve in the distribution', () => {
  for (const file of ['README.md', 'README-en.md', 'README-zh.md', 'agents/README.md',
    ...getAssets(true, 'omp').map(asset => asset.source).filter(file => file.endsWith('.md'))]) {
    const text = fs.readFileSync(path.join(source, file), 'utf8').replace(/^```[^\n]*\n[\s\S]*?^```\s*$/gm, '');
    for (const [, link] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^(?:https?:|#)/.test(link)) continue;
      const target = path.resolve(source, path.dirname(file), link.split('#')[0]);
      assert.ok(fs.existsSync(target), `${file}: ${link}`);
    }
  }
});

test('packed npm package installs a working command with all bundled assets', t => {
  if (!process.env.npm_execpath) {
    t.skip('Run npm test to exercise the npm packaging and command installation path.');
    return;
  }
  const { root } = fixture(t);
  const npm = (...args) => spawnSync(process.execPath,
    [process.env.npm_execpath, ...args], { encoding: 'utf8' });
  const packed = npm('pack', source, '--pack-destination', root, '--ignore-scripts', '--json');
  assert.equal(packed.status, 0, packed.stderr);
  const metadata = JSON.parse(packed.stdout)[0];
  const packedPaths = new Set(metadata.files.map(file => file.path));
  for (const { source: asset } of getAssets(true, 'omp')) assert.ok(packedPaths.has(asset), asset);
  assert.equal(packedPaths.has('README.md'), true);
  assert.equal(packedPaths.has('README-en.md'), true);
  assert.equal(packedPaths.has('tools/assets.cjs'), true);
  assert.equal(packedPaths.has('tools/update.cjs'), true);
  assert.equal(packedPaths.has('tools/uninstall.cjs'), true);
  assert.equal(packedPaths.has('tools/update.test.cjs'), false);
  assert.equal(packedPaths.has('skills/yhostack/SKILL.md'), true);
  assert.equal(packedPaths.has('skills/yhostack/references/readme.md'), true);
  assert.equal(packedPaths.has('skills/yhostack-check-health/SKILL.md'), true);
  assert.equal(packedPaths.has('skills/yhostack-skill-discovery/SKILL.md'), true);
  assert.equal(packedPaths.has('commands/yhostack.md'), true);
  assert.equal(packedPaths.has('agents/yhostack-implementer.md'), true);
  assert.equal(packedPaths.has('SKILL.md'), false);
  assert.match(fs.readFileSync(path.join(source, 'README.md'), 'utf8'), /简体中文（默认）.*README-en\.md/);
  assert.match(fs.readFileSync(path.join(source, 'README-en.md'), 'utf8'), /简体中文（默认）.*README\.md/);
  assert.equal(metadata.files.some(file => file.path.startsWith('.git/')), false);
  const prefix = path.join(root, 'installed');
  const installed = npm('install', '--global', '--prefix', prefix, '--offline',
    '--ignore-scripts', '--no-audit', '--no-fund', path.join(root, metadata.filename));
  assert.equal(installed.status, 0, installed.stderr);
  const target = path.join(root, 'target project');
  fs.mkdirSync(target);
  const command = process.platform === 'win32'
    ? spawnSync(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c',
      `""${path.join(prefix, 'yhostack.cmd')}" init --root "${target}" -u demo --claude --codex --pi --omp"`], { encoding: 'utf8', windowsVerbatimArguments: true })
    : spawnSync(path.join(prefix, 'bin/yhostack'), ['init', '--root', target, '-u', 'demo', '--claude', '--codex', '--pi', '--omp'], { encoding: 'utf8' });
  assert.equal(command.status, 0, `${command.stdout}\n${command.stderr}`);
  assertBundledSkills(path.join(target, '.claude/skills'));
  assert.equal(fs.readdirSync(path.join(target, '.claude/agents')).length, 3);
  assert.equal(fs.readFileSync(path.join(target, '.claude/skills/yhostack/references/readme.md'), 'utf8'),
    fs.readFileSync(path.join(source, 'skills/yhostack/references/readme.md'), 'utf8'));
  const uninstalled = npm('uninstall', '--global', '--prefix', prefix, '@yhoops/yhostack');
  assert.equal(uninstalled.status, 0, uninstalled.stderr);
  assert.equal(fs.existsSync(path.join(prefix, 'node_modules/@yhoops/yhostack')), false);
});

test('Pi loads the project extension and discovers each shared skill once', t => {
  const { root } = fixture(t);
  let piCommand = 'pi';
  let piPrefix = [];
  if (process.platform === 'win32') {
    const shim = spawnSync('pwsh', ['-NoProfile', '-Command', '(Get-Command pi).Source'], {
      encoding: 'utf8', timeout: 10000,
    });
    assert.equal(shim.status, 0, shim.stderr);
    const cli = path.resolve(path.dirname(shim.stdout.trim()),
      'node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js');
    assert.equal(fs.existsSync(cli), true, `Pi CLI bundle missing at ${cli}`);
    piCommand = process.execPath;
    piPrefix = [cli];
  }
  const pi = (args, input) => spawnSync(piCommand, [...piPrefix, ...args], {
    cwd: root, input, encoding: 'utf8', timeout: 30000,
  });
  const installed = isolatedUserRun(root, 'init', '-u', 'pi-test', '--codex', '--pi');
  assert.equal(installed.status, 0, installed.stderr);
  assert.equal(fs.readFileSync(path.join(root, '.pi/tools/session-context.cjs'), 'utf8'),
    fs.readFileSync(path.join(source, 'tools/session-context.cjs'), 'utf8'));
  assert.match(fs.readFileSync(path.join(root, '.pi/extensions/yhostack.ts'), 'utf8'), /context\.sessionContext\(ctx\.cwd\)/);
  const agentDir = path.join(root, 'isolated pi home');
  const rpc = pi(['--mode', 'rpc', '--agent-dir', agentDir, '--no-session', '--approve',
    '--no-tools', '--no-context-files', '--no-mcp', '--offline'],
    '{"type":"get_commands"}\n{"type":"quit"}\n');
  assert.equal(rpc.status, 0, `${rpc.stdout}\n${rpc.stderr}`);
  const responses = rpc.stdout.split(/\r?\n/).filter(Boolean).map(line => JSON.parse(line));
  const response = responses.find(message => message.command === 'get_commands');
  assert.ok(response?.success, rpc.stdout);
  const commands = response.data.commands;
  assert.ok(commands.some(command => command.name === 'yhostack' && command.source === 'extension'), JSON.stringify(commands, null, 2));
  assert.ok(commands.some(command => command.name === 'skill:yhostack' && command.source === 'skill'));
  for (const skill of upstreamSkills) {
    assert.equal(commands.filter(command => command.name === `skill:${skill}`).length, 1, skill);
  }
  for (const skill of ['discover', 'prototype', 'verify', 'init', 'task', 'knowledge', 'architecture', 'skill-discovery', 'check-health']) {
    assert.ok(commands.some(command => command.name === `skill:yhostack-${skill}`), `missing skill ${skill}`);
  }
});

test('invalid arguments do not write files', t => {
  const { root, run } = fixture(t);
  for (const args of [['--force'], ['--apply', '--apply'], ['--root']]) {
    assert.equal(run(...args).status, 1);
  }
  assert.deepEqual(fs.readdirSync(root), []);
});

test('version reports the local CLI and project package without network access', t => {
  const { root, run } = fixture(t);
  assert.equal(run('--apply').status, 0);
  const command = (...args) => spawnSync(process.execPath,
    [path.join(source, 'cli.cjs'), ...args, '--lang', 'en'], { encoding: 'utf8' });
  const version = command('version', '--root', root);
  assert.equal(version.status, 0, version.stderr);
  assert.ok(version.stdout.split(/\r?\n/).includes(`CLI: v${packageVersion}`));
  assert.ok(version.stdout.split(/\r?\n/).includes(`Project: v${packageVersion}`));
  assert.match(version.stdout, /Platform: claude/);
  assert.match(command('check', '--help').stdout, /latest stable GitHub release/);
});

for (let mask = 1; mask < 16; mask++) {
  const names = ['claude', 'codex', 'omp', 'pi'].filter((name, i) => mask & (1 << i));
  test('project workflow: ' + names.join('+'), t => {
    const { root } = fixture(t);
    const result = isolatedUserRun(root, 'init', '-u', '开发者', ...names.map(name => '--' + name));
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /安装完成/);
    const version = isolatedUserRun(root, 'version');
    assert.equal(version.status, 0, version.stderr);
    for (const name of names) {
      assert.ok(version.stdout.includes('平台: ' + name));
      const manifest = JSON.parse(fs.readFileSync(path.join(root, manifestPathFor(name))));
      for (const asset of getAssets(true, name)) {
        assert.equal(manifest.files[asset.destination], sha256(fs.readFileSync(path.join(root, asset.destination))));
      }
    }
    assert.equal(fs.existsSync(path.join(root, '.codex/hooks.json')), names.includes('codex'));
    assert.equal(fs.existsSync(path.join(root, '.pi/extensions/yhostack.ts')), names.includes('pi'));
    for (const userRoot of ['Claude user', 'Codex user', 'OMP user']) assert.equal(fs.existsSync(path.join(root, userRoot)), false);
    assert.ok(fs.existsSync(path.join(root, '.yhostack/workspace/开发者/journal.md')));
    assert.ok(fs.existsSync(path.join(root, '.yhostack/tasks/archive')));
  });
}

test('invalid developer, incomplete arguments and corrupt configuration leave the project intact', t => {
  const { root } = fixture(t);
  for (const name of ['..', 'A/B', 'A\\B', 'NUL.txt', 'COM1', 'bad:', 'trailing.', 'x ']) {
    assert.equal(isolatedUserRun(root, 'init', '-u', name, '--pi').status, 1, name);
  }
  for (const args of [[], ['--pi'], ['-u', 'amy'], ['--lang', 'ja']]) {
    assert.equal(isolatedUserRun(root, 'init', ...args).status, 1);
  }
  assert.deepEqual(fs.readdirSync(root), []);
  fs.mkdirSync(path.join(root, '.yhostack'));
  for (const data of ['{', '{"version":1,"tasks_dir":"../outside"}', '{"version":1,"workflow":{"max_concurrency":0}}']) {
    fs.writeFileSync(path.join(root, '.yhostack/config.json'), data);
    assert.equal(isolatedUserRun(root, 'init', '-u', 'amy', '--codex').status, 1);
    assert.deepEqual(fs.readdirSync(root), ['.yhostack']);
    assert.deepEqual(fs.readdirSync(path.join(root, '.yhostack')), ['config.json']);
  }
});

test('interrupted writes restore project files and remove just-created directories', t => {
  const { root } = fixture(t);
  const { transaction } = require('./transaction.cjs');
  const queue = transaction(root);
  fs.writeFileSync(path.join(root, 'existing'), 'before');
  queue.stage('existing', 'after');
  queue.stage('new/file', 'new');
  queue.stage('new/error', 'error');
  const link = fs.linkSync;
  t.mock.method(fs, 'linkSync', (from, to) => {
    if (to.endsWith('error')) throw new Error('injected failure');
    link(from, to);
  });
  assert.throws(() => queue.apply(), /injected failure/);
  assert.deepEqual(fs.readdirSync(root), ['existing']);
  assert.equal(fs.readFileSync(path.join(root, 'existing'), 'utf8'), 'before');
});

test('two developers resume independent tasks and share records in a custom directory', t => {
  const { root } = fixture(t);
  const config = '{"version":1,"tasks_dir":"work/tasks","contexts":[],"workflow":{"max_concurrency":3}}';
  fs.mkdirSync(path.join(root, '.yhostack'));
  fs.writeFileSync(path.join(root, '.yhostack/config.json'), config);
  const init = name => {
    const result = isolatedUserRun(root, 'init', '-u', name, '--pi', '--codex');
    assert.equal(result.status, 0, result.stderr);
  };
  const task = (...args) => {
    const result = spawnSync('python', ['.agents/skills/yhostack/tools/yhostack.py', 'task', ...args], { cwd: root, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
  };
  const context = () => require('./session-context.cjs').sessionContext(root);
  init('Alice');
  task('new', '--slug', 'one', '--title', 'First');
  task('log', '--slug', 'one', '--phase', 'build', '--decision', 'a', '--why', 'b', '--evidence', 'c', '--result', 'd');
  init('小王');
  task('new', '--slug', 'two', '--title', 'Second');
  assert.match(context(), /Developer: 小王[\s\S]*Current task: work\/tasks\/two.md/);
  init('Alice');
  assert.match(context(), /Developer: Alice[\s\S]*Current task: work\/tasks\/one.md/);
  assert.doesNotMatch(context(), /Second/);
  task('switch', '--slug', 'two');
  const second = path.join(root, 'work/tasks/two.md');
  fs.writeFileSync(second, fs.readFileSync(second, 'utf8').replace(/## Acceptance criteria[\s\S]*?\n## /, '## Acceptance criteria\n- [x] OK (observed: yes)\n## '));
  task('archive', '--slug', 'two');
  const workspace = path.join(root, '.yhostack/workspace/Alice');
  assert.equal(fs.readFileSync(path.join(workspace, 'current-task'), 'utf8'), '');
  assert.match(fs.readFileSync(path.join(workspace, 'journal.md'), 'utf8'), /start one[\s\S]*progress one build[\s\S]*switch two[\s\S]*archive two/);
  init('小王');
  assert.match(context(), /First/);
  assert.doesNotMatch(context(), /Current task:/);
  assert.equal(fs.readFileSync(path.join(root, '.yhostack/config.json'), 'utf8'), config);
  assert.match(fs.readFileSync(path.join(root, '.yhostack/.gitignore'), 'utf8'), /^\/\.developer$/m);
});


test('uninstall preview and apply remove clean platform assets while preserving task data and local edits', t => {
  const { root } = fixture(t);
  const installed = isolatedUserRun(root, 'init', '-u', 'Alice', '--claude', '--codex', '--omp', '--pi');
  assert.equal(installed.status, 0, installed.stderr);
  const task = spawnSync('python', [path.join(source, 'tools/yhostack.py'), '--root', root,
    'task', 'new', '--slug', 'keep-me', '--title', 'Keep my work'], { encoding: 'utf8' });
  assert.equal(task.status, 0, task.stderr);
  const identity = path.join(root, '.yhostack/.developer');
  const current = path.join(root, '.yhostack/workspace/Alice/current-task');
  fs.writeFileSync(current, 'keep-me\n');
  const local = path.join(root, '.claude/skills/yhostack/SKILL.md');
  fs.appendFileSync(local, '\nlocal changes\n');
  const settings = path.join(root, '.claude/settings.json');
  const extra = { matcher: 'startup', hooks: [{ type: 'command', command: 'another-tool' }] };
  const original = JSON.parse(fs.readFileSync(settings, 'utf8'));
  original.hooks.SessionStart.push(extra);
  fs.writeFileSync(settings, JSON.stringify(original));

  const preview = isolatedUserRun(root, 'uninstall', '--dry-run');
  assert.equal(preview.status, 0, preview.stderr);
  assert.match(preview.stdout, /保留本地修改/);
  assert.equal(fs.existsSync(path.join(root, manifestPathFor('claude'))), true);
  assert.equal(fs.existsSync(local), true);

  const removed = isolatedUserRun(root, 'uninstall');
  assert.equal(removed.status, 0, removed.stderr);
  assert.equal(fs.existsSync(path.join(root, manifestPathFor('claude'))), false);
  assert.equal(fs.existsSync(path.join(root, manifestPathFor('codex'))), false);
  assert.equal(fs.existsSync(path.join(root, manifestPathFor('omp'))), false);
  assert.equal(fs.existsSync(path.join(root, manifestPathFor('pi'))), false);
  assert.equal(fs.existsSync(path.join(root, '.codex/hooks.json')), false);
  assert.equal(fs.existsSync(path.join(root, '.pi/extensions/yhostack.ts')), false);
  assert.equal(fs.readFileSync(local, 'utf8').endsWith('local changes\n'), true);
  assert.equal(fs.existsSync(path.join(root, '.agents/skills/yhostack/SKILL.md')), false);
  assert.equal(fs.existsSync(path.join(root, '.omp/skills/yhostack/SKILL.md')), false);
  assert.deepEqual(JSON.parse(fs.readFileSync(settings)).hooks.SessionStart, [extra]);
  assert.equal(fs.existsSync(path.join(root, '.yhostack/tasks/keep-me.md')), true);
  assert.equal(fs.readFileSync(identity, 'utf8').trim(), 'Alice');
  assert.equal(fs.readFileSync(current, 'utf8'), 'keep-me\n');
  assert.equal(fs.existsSync(path.join(root, 'Codex user')), false);
});

test('platform uninstall retains skills still owned by the other shared Agent', t => {
  const { root } = fixture(t);
  assert.equal(isolatedUserRun(root, 'init', '-u', 'PiDev', '--codex', '--pi').status, 0);
  const removed = isolatedUserRun(root, 'uninstall', '--platform', 'pi');
  assert.equal(removed.status, 0, removed.stderr);
  assert.equal(fs.existsSync(path.join(root, '.pi/.yhostack-install.json')), false);
  assert.equal(fs.existsSync(path.join(root, '.pi/extensions/yhostack.ts')), false);
  assert.equal(fs.existsSync(path.join(root, '.agents/skills/yhostack/SKILL.md')), true);
  assert.equal(fs.existsSync(path.join(root, '.agents/skills/yhostack/.yhostack-install.json')), true);
  const codex = isolatedUserRun(root, 'uninstall', '--platform', 'codex');
  assert.equal(codex.status, 0, codex.stderr);
  assert.equal(fs.existsSync(path.join(root, '.agents/skills/yhostack/SKILL.md')), false);
  assert.equal(fs.existsSync(path.join(root, '.yhostack/workspace/PiDev')), true);
});

test('invalid host settings abort uninstall before touching managed assets', t => {
  const { root } = fixture(t);
  assert.equal(isolatedUserRun(root, 'init', '-u', 'dev', '--claude').status, 0);
  const settings = path.join(root, '.claude/settings.json');
  fs.writeFileSync(settings, '{');
  const result = isolatedUserRun(root, 'uninstall');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /宿主配置无效/);
  assert.equal(fs.existsSync(path.join(root, manifestPathFor('claude'))), true);
  assert.equal(fs.existsSync(path.join(root, '.claude/skills/yhostack/SKILL.md')), true);
});

test('uninstall removes staged files transactionally when a later write fails', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'yhostack uninstall rollback '));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.writeFileSync(path.join(root, 'remove-me'), 'preserve');
  const queue = require('./transaction.cjs').transaction(root);
  const before = queue.read('remove-me');
  queue.remove('remove-me', before);
  queue.stage('create-me', 'new');
  const link = fs.linkSync;
  t.mock.method(fs, 'linkSync', () => { throw new Error('injected write failure'); });
  assert.throws(() => queue.apply(), /injected write failure/);
  assert.equal(fs.readFileSync(path.join(root, 'remove-me'), 'utf8'), 'preserve');
  assert.equal(fs.existsSync(path.join(root, 'create-me')), false);
  assert.deepEqual(fs.readdirSync(root), ['remove-me']);
});
