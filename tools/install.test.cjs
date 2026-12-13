'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const source = path.resolve(__dirname, '..');

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'yhostack install '));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const run = (...args) => spawnSync(process.execPath,
    [path.join(source, 'cli.cjs'), 'init', '--root', root, ...args], { encoding: 'utf8' });
  return { root, run };
}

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
  assert.equal(fs.readFileSync(path.join(root, '.claude/skills/yhostack/references/readme.md'), 'utf8'),
    fs.readFileSync(path.join(source, 'skills/yhostack/references/readme.md'), 'utf8'));
  assert.equal(fs.readdirSync(path.join(root, '.claude/skills')).length, 8);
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
  for (const skill of ['discover', 'prototype', 'verify', 'init', 'task', 'knowledge', 'architecture']) {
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
  assert.match(help.stdout, /--platform <claude\|omp>/);
  assert.equal(run('--platform', 'unknown', '--apply').status, 1);
  assert.deepEqual(fs.readdirSync(root), []);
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
  assert.equal(packedPaths.has('README.md'), true);
  assert.equal(packedPaths.has('README-en.md'), true);
  assert.equal(packedPaths.has('tools/assets.cjs'), true);
  assert.equal(packedPaths.has('tools/update.cjs'), true);
  assert.equal(packedPaths.has('tools/update.test.cjs'), false);
  assert.equal(packedPaths.has('skills/yhostack/SKILL.md'), true);
  assert.equal(packedPaths.has('skills/yhostack/references/readme.md'), true);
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
  assert.equal(fs.readdirSync(path.join(target, '.claude/skills')).length, 8);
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
  for (const skill of ['discover', 'prototype', 'verify', 'init', 'task', 'knowledge', 'architecture']) {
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
  assert.match(version.stdout, /CLI: v0\.1\.1/);
  assert.match(version.stdout, /Project: v0\.1\.1/);
  assert.match(version.stdout, /Platform: claude/);
  assert.match(command('check', '--help').stdout, /latest stable GitHub release/);
});
