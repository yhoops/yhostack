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
    [path.join(source, 'cli.cjs'), 'init', '--root', root, ...args], { encoding: 'utf8' });
  return { root, run };
}

function isolatedUserRun(root, ...args) {
  return spawnSync(process.execPath, [path.join(source, 'cli.cjs'), ...args], {
    encoding: 'utf8', cwd: root,
    env: {
      ...process.env,
      CLAUDE_CONFIG_DIR: path.join(root, 'Claude user'),
      PI_CONFIG_DIR: path.join(root, 'OMP user'),
      PI_CODING_AGENT_DIR: '', OMP_PROFILE: '', PI_PROFILE: '',
    },
  });
}

for (const platform of ['claude', 'omp', 'codex']) {
  test(`user scope ${platform} previews without creating directories and installs at the Agent root`, t => {
    const { root } = fixture(t);
    const target = path.join(root, 'new user root');
    const args = ['init', '--scope', 'user', '--platform', platform, '--root', target];
    let result = isolatedUserRun(root, ...args);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Preview/);
    assert.equal(fs.existsSync(target), false);
    result = isolatedUserRun(root, ...args, '--apply');
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /\| Install \|/);
    assertBundledSkills(path.join(target, 'skills'));
    for (const asset of getAssets(true, platform, 'user')) {
      assert.deepEqual(fs.readFileSync(path.join(target, asset.destination)), fs.readFileSync(path.join(source, asset.source)));
    }
    assert.equal(fs.existsSync(path.join(target, `.${platform === 'claude' ? 'claude' : platform === 'omp' ? 'omp' : 'agents'}`)), false);
    const manifest = JSON.parse(fs.readFileSync(path.join(target, manifestPathFor(platform, 'user')), 'utf8'));
    for (const asset of getAssets(true, platform, 'user')) {
      assert.equal(manifest.files[asset.destination], sha256(fs.readFileSync(path.join(target, asset.destination))));
    }
    assert.equal(installedVersion(target, platform, 'user').version, `v${require('../package.json').version}`);
    const repeated = isolatedUserRun(root, ...args, '--apply');
    assert.equal(repeated.status, 0, repeated.stderr);
    assert.doesNotMatch(repeated.stdout, /^Add /m);
  });
}

test('user scope selects both default Agent roots and leaves the working directory unconfigured', t => {
  const { root } = fixture(t);
  const result = isolatedUserRun(root, 'init', '--scope', 'user', '--platform', 'claude,omp', '--apply');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.existsSync(path.join(root, 'Claude user/skills/yhostack/SKILL.md')), true);
  assert.equal(fs.existsSync(path.join(root, 'OMP user/agent/skills/yhostack/SKILL.md')), true);
  assert.equal(fs.existsSync(path.join(root, 'OMP user/agent/commands/yhostack.md')), true);
  assert.equal(fs.existsSync(path.join(root, '.claude')), false);
  assert.equal(fs.existsSync(path.join(root, '.omp')), false);
  for (const platform of ['claude', 'omp']) {
    const version = isolatedUserRun(root, 'version', '--scope', 'user', '--platform', platform);
    assert.equal(version.status, 0, version.stderr);
    assert.match(version.stdout, new RegExp(`User: v${require('../package.json').version.replaceAll('.', '\\.')}`));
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
  const conflict = path.join(root, 'OMP user/agent/agents/yhostack-reviewer.md');
  fs.mkdirSync(path.dirname(conflict), { recursive: true });
  fs.writeFileSync(conflict, 'user content');
  const result = isolatedUserRun(root, 'init', '--scope', 'user', '--platform', 'claude,omp', '--apply');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Existing file differs/);
  assert.equal(fs.existsSync(path.join(root, 'Claude user')), false);
  assert.equal(fs.existsSync(path.join(root, 'OMP user/agent/skills')), false);
  assert.equal(fs.readFileSync(conflict, 'utf8'), 'user content');
});

test('user scope refuses linked roots and blocked manifests before writing', t => {
  const { root } = fixture(t);
  const outside = path.join(root, 'outside');
  const linked = path.join(root, 'linked');
  fs.mkdirSync(outside);
  fs.symlinkSync(outside, linked, process.platform === 'win32' ? 'junction' : 'dir');
  let result = isolatedUserRun(root, 'init', '--scope', 'user', '--platform', 'omp', '--root', linked, '--apply');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Refusing linked path/);
  assert.deepEqual(fs.readdirSync(outside), []);
  const target = path.join(root, 'blocked');
  fs.mkdirSync(path.join(target, '.yhostack-install.json'), { recursive: true });
  result = isolatedUserRun(root, 'init', '--scope', 'user', '--platform', 'omp', '--root', target, '--apply');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Expected regular file/);
  assert.deepEqual(fs.readdirSync(target), ['.yhostack-install.json']);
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

test('adding optional roles to a user install updates their managed hashes', t => {
  const { root } = fixture(t);
  const args = ['init', '--scope', 'user', '--platform', 'omp', '--apply'];
  assert.equal(isolatedUserRun(root, ...args, '--no-agents').status, 0);
  const target = path.join(root, 'OMP user/agent');
  assert.equal(fs.existsSync(path.join(target, 'agents')), false);
  const result = isolatedUserRun(root, ...args);
  assert.equal(result.status, 0, result.stderr);
  const manifest = JSON.parse(fs.readFileSync(path.join(target, '.yhostack-install.json'), 'utf8'));
  assert.equal(manifest.files['agents/yhostack-reviewer.md'], sha256(fs.readFileSync(path.join(target, 'agents/yhostack-reviewer.md'))));
});

test('user roots honor OMP default overrides and named profile precedence', t => {
  const { root } = fixture(t);
  const args = [path.join(source, 'cli.cjs'), 'init', '--scope', 'user', '--platform', 'omp', '--apply'];
  const env = { ...process.env, PI_CONFIG_DIR: path.join(root, 'config'), PI_CODING_AGENT_DIR: path.join(root, 'override'), OMP_PROFILE: '', PI_PROFILE: 'legacy' };
  let result = spawnSync(process.execPath, args, { env, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.existsSync(path.join(root, 'override/skills/yhostack/SKILL.md')), true);
  assert.equal(fs.existsSync(path.join(root, 'config')), false);
  result = spawnSync(process.execPath, args, { env: { ...env, OMP_PROFILE: 'work' }, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.existsSync(path.join(root, 'config/profiles/work/agent/skills/yhostack/SKILL.md')), true);
  assert.equal(fs.existsSync(path.join(root, 'config/agent')), false);
});

test('preview is read-only', t => {
  const { root, run } = fixture(t);
  const result = run();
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
  assert.equal(fs.readFileSync(path.join(root, '.claude/settings.json'), 'utf8'), '{}');
  assert.equal(fs.existsSync(path.join(root, '.yhostack')), false);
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
  assert.match(help.stdout, /--platform <claude\|omp\|codex>/);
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
      `""${path.join(prefix, 'yhostack.cmd')}" init --root "${target}" --apply"`], { encoding: 'utf8', windowsVerbatimArguments: true })
    : spawnSync(path.join(prefix, 'bin/yhostack'), ['init', '--root', target, '--apply'], { encoding: 'utf8' });
  assert.equal(command.status, 0, `${command.stdout}\n${command.stderr}`);
  assertBundledSkills(path.join(target, '.claude/skills'));
  assert.equal(fs.readdirSync(path.join(target, '.claude/agents')).length, 3);
  assert.equal(fs.readFileSync(path.join(target, '.claude/skills/yhostack/references/readme.md'), 'utf8'),
    fs.readFileSync(path.join(source, 'skills/yhostack/references/readme.md'), 'utf8'));
});

test('Pi installs the project package and exposes both the yhostack command and skill', t => {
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
  const installed = pi(['install', source, '--local', '--approve']);
  assert.equal(installed.status, 0, `${installed.stdout}\n${installed.stderr}`);
  const settingsPath = path.join(root, '.pi/settings.json');
  const settings = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
  assert.equal(path.resolve(path.dirname(settingsPath), settings.packages[0]), source);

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
    [path.join(source, 'cli.cjs'), ...args], { encoding: 'utf8' });
  const version = command('version', '--root', root);
  assert.equal(version.status, 0, version.stderr);
  assert.ok(version.stdout.split(/\r?\n/).includes(`CLI: v${packageVersion}`));
  assert.ok(version.stdout.split(/\r?\n/).includes(`Project: v${packageVersion}`));
  assert.match(version.stdout, /Platform: claude/);
  assert.match(command('check', '--help').stdout, /latest stable GitHub release/);
});
