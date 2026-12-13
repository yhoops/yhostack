#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createInterface } = require('node:readline/promises');
const { version } = require('./package.json');
const { getAssets, resolveRoot } = require('./tools/assets.cjs');
const { manifestPathFor, runUpdateCommand, checkProject, installedVersion, sha256 } = require('./tools/update.cjs');

function assertPath(root, relative) {
  const parts = relative.split('/');
  let current = root;
  for (let i = 0; i < parts.length; i++) {
    current = path.join(current, parts[i]);
    const stat = fs.lstatSync(current, { throwIfNoEntry: false });
    if (!stat) continue;
    if (stat.isSymbolicLink()) throw new Error(`Refusing linked path: ${current}`);
    if (i < parts.length - 1 && !stat.isDirectory()) throw new Error(`Expected directory: ${current}`);
    if (i === parts.length - 1 && !stat.isFile()) throw new Error(`Expected regular file: ${current}`);
  }
}

function parseVersionArgs(args, command) {
  const options = { root: null, platform: null, scope: 'project' };
  const seen = new Set();
  for (let i = 0; i < args.length; i++) {
    const flag = args[i];
    if (seen.has(flag)) throw new Error(`Repeated option: ${flag}`);
    seen.add(flag);
    if (flag === '--root' || flag === '--platform' || flag === '--scope') {
      const value = args[++i];
      if (!value || value.startsWith('--')) throw new Error(`${flag} requires a value`);
      if (flag === '--platform' && !['claude', 'omp', 'codex'].includes(value)) throw new Error('--platform must be claude, omp, or codex');
      if (flag === '--scope' && !['project', 'user'].includes(value)) throw new Error('--scope must be project or user');
      options[flag.slice(2)] = value;
    } else if (flag === '--help' || flag === '-h') options.help = true;
    else throw new Error(`Unknown ${command} option: ${flag}`);
  }
  return options;
}

async function runVersionCommand(command, args) {
  const options = parseVersionArgs(args, command);
  if (options.help) {
    console.log(`Usage: yhostack ${command} [--scope <project|user>] [--root <directory>] [--platform <claude|omp>]
User scope requires --platform. version is offline; check compares with the latest stable GitHub release.`);
    return;
  }
  const label = options.scope === 'user' ? 'User' : 'Project';
  if (command === 'version') {
    const local = installedVersion(options.root, options.platform, options.scope);
    console.log(`CLI: v${version}`);
    console.log(`${label}: ${local.version || 'unknown'}${local.ref && !local.version ? ` (${local.ref}${local.commit ? ` @ ${local.commit.slice(0, 7)}` : ''})` : ''}`);
    console.log(`Platform: ${local.platform}`);
    return;
  }
  const result = await checkProject(options);
  console.log(`${label}: ${result.local.version || 'unknown'}${result.local.ref && !result.local.version ? ` (${result.local.ref}${result.local.commit ? ` @ ${result.local.commit.slice(0, 7)}` : ''})` : ''}`);
  if (!result.latest) console.log('Latest stable: none published');
  else console.log(`Latest stable: ${result.latest.version}`);
  console.log(`Status: ${result.status}`);
}

function planInstall(rootArg, agents, platform, scope) {
  let root = resolveRoot(platform, scope, rootArg);
  if (scope === 'project') root = fs.realpathSync(root);
  else {
    // Check the user root itself, including any existing ancestors, before creating it.
    let current = path.parse(root).root;
    for (const part of path.relative(current, root).split(path.sep)) {
      current = path.join(current, part);
      const stat = fs.lstatSync(current, { throwIfNoEntry: false });
      if (stat?.isSymbolicLink()) throw new Error(`Refusing linked path: ${current}`);
      if (stat && !stat.isDirectory()) throw new Error(`Expected directory: ${current}`);
    }
  }
  const stat = fs.lstatSync(root, { throwIfNoEntry: false });
  if (stat && !stat.isDirectory()) throw new Error(`Not an installation directory: ${root}`);
  const manifestRelative = manifestPathFor(platform, scope);
  assertPath(root, manifestRelative);
  installedVersion(root, platform, scope); // Validate existing metadata before any asset can be written.
  const manifestPath = path.join(root, ...manifestRelative.split('/'));
  const previous = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : null;
  const files = getAssets(agents, platform, scope).map(({ source, destination: relative }) => {
    assertPath(root, relative);
    const data = fs.readFileSync(path.join(__dirname, source));
    const destination = path.join(root, ...relative.split('/'));
    const exists = fs.existsSync(destination);
    if (exists && !fs.readFileSync(destination).equals(data)) {
      throw new Error(`Existing file differs: ${destination}\nNo files written. Compare and back up this file before replacing it; there is no force-overwrite option.`);
    }
    return { relative, destination, data, exists };
  });
  const manifest = previous || { version: 1, repository: 'yhoops/yhostack', ref: 'package', commit: version, files: {} };
  manifest.files = { ...manifest.files, ...Object.fromEntries(files.map(file => [file.relative, sha256(file.data)])) };
  const metadata = `${JSON.stringify(manifest, null, 2)}\n`;
  return { root, platform, scope, files, manifestRelative, manifestPath, metadata };
}

function showPlan(plans, apply) {
  for (const plan of plans) {
    console.log(`yhostack ${version} | ${apply ? 'Install' : 'Preview'} | ${plan.platform} | ${plan.scope} | ${plan.root}`);
    for (const file of plan.files) console.log(`${file.exists ? 'Keep' : 'Add '} ${file.relative}`);
  }
}

function applyInstall(plans) {
  // All selected roots, assets, and manifests have already been checked.
  for (const plan of plans) {
    for (const file of plan.files) {
      if (file.exists) continue;
      assertPath(plan.root, file.relative);
      fs.mkdirSync(path.dirname(file.destination), { recursive: true });
      fs.writeFileSync(file.destination, file.data, { flag: 'wx' });
    }
    assertPath(plan.root, plan.manifestRelative);
    fs.mkdirSync(path.dirname(plan.manifestPath), { recursive: true });
    if (!fs.existsSync(plan.manifestPath)) fs.writeFileSync(plan.manifestPath, plan.metadata, { flag: 'wx' });
    else if (fs.readFileSync(plan.manifestPath, 'utf8') !== plan.metadata) fs.writeFileSync(plan.manifestPath, plan.metadata);
    console.log(`Installed for ${plan.platform} (${plan.scope}) at ${plan.root}. Start a new session and invoke ${plan.platform === 'codex' ? '$yhostack' : '/yhostack'}.`);
  }
  console.log('Settings, root guidance, and task records were not changed.');
}

function parsePlatforms(value) {
  const platforms = value?.split(',');
  if (!platforms?.length || platforms.some(platform => !['claude', 'omp', 'codex'].includes(platform)) || new Set(platforms).size !== platforms.length) {
    throw new Error('--platform must be claude, omp, or codex; comma-separated values select multiple platforms');
  }
  return platforms;
}

async function runInit(args) {
  const options = { root: null, scope: null, platforms: null, apply: false, agents: true };
  const seen = new Set();
  for (let i = 0; i < args.length; i++) {
    const flag = args[i];
    if (seen.has(flag)) throw new Error(`Repeated option: ${flag}`);
    seen.add(flag);
    if (flag === '--apply') options.apply = true;
    else if (flag === '--no-agents') options.agents = false;
    else if (flag === '--platform') options.platforms = parsePlatforms(args[++i]);
    else if (flag === '--scope') {
      options.scope = args[++i];
      if (!['project', 'user'].includes(options.scope)) throw new Error('--scope must be project or user');
    } else if (flag === '--root') {
      options.root = args[++i];
      if (!options.root || options.root.startsWith('--')) throw new Error('--root requires a directory');
    } else throw new Error(`Unknown option: ${flag}`);
  }
  const interactive = process.stdin.isTTY && process.stdout.isTTY && ((!options.scope && !options.root) || !options.platforms);
  const rl = interactive ? createInterface({ input: process.stdin, output: process.stdout }) : null;
  const abort = new AbortController();
  if (rl) rl.once('close', () => abort.abort());
  const choose = async (prompt, choices, fallback) => {
    while (true) {
      const answer = (await rl.question(prompt, { signal: abort.signal })).trim() || fallback;
      if (choices.includes(answer)) return answer;
      console.log(`Choose ${choices.join(', ')}.`);
    }
  };
  try {
    if (!options.scope && !options.root && rl) {
      options.scope = (await choose('Install location / 安装范围: 1) Current project / 工作目录  2) Agent user root / Agent 根目录 [1]: ', ['1', '2'], '1')) === '1' ? 'project' : 'user';
    }
    options.scope ||= 'project';
    if (!options.platforms && rl) {
      const answer = await choose('Agent: 1) Claude Code  2) oh-my-pi (OMP)  3) Codex  4) All / 全部 [1]: ', ['1', '2', '3', '4'], '1');
      const platforms = ['claude', 'omp', 'codex'];
      options.platforms = answer === '4' ? platforms : [platforms[Number(answer) - 1]];
    }
    if (!options.platforms && options.scope === 'user') throw new Error('User scope requires --platform claude, omp, or codex.');
    options.platforms ||= ['claude'];
    if (options.scope === 'user' && options.root && options.platforms.length > 1) {
      throw new Error('A user --root belongs to one Agent; select one --platform or omit --root to use both default Agent roots.');
    }
    const plans = options.platforms.map(platform => planInstall(options.root, options.agents, platform, options.scope));
    if (plans.length > 1 && options.scope === 'user') {
      const nested = (left, right) => {
        const relative = path.relative(left, right);
        return !relative || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative));
      };
      if (nested(plans[0].root, plans[1].root) || nested(plans[1].root, plans[0].root)) {
        throw new Error('Selected Agent user roots overlap; choose separate roots. No files written.');
      }
    }
    showPlan(plans, options.apply);
    if (!options.apply && rl) options.apply = (await choose('Apply this plan? / 确认安装? [y/N]: ', ['y', 'Y', 'n', 'N'], 'N')).toLowerCase() === 'y';
    if (!options.apply) {
      console.log('No files written. Add --apply to install.');
      return;
    }
    applyInstall(plans);
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('Installation cancelled. No files written.');
    throw error;
  } finally {
    rl?.close();
  }
}

async function main(args) {
  if (args[0] === 'update') return runUpdateCommand(args.slice(1));
  if (args[0] === 'version' || args[0] === 'check') return runVersionCommand(args[0], args.slice(1));
  if (args[0] === 'init' && args.length === 2 && ['--help', '-h'].includes(args[1])) {
    console.log(`Usage: yhostack init [--scope <project|user>] [--platform <claude|omp|codex>] [--root <directory>] [--apply] [--no-agents]

Run yhostack init in a terminal to choose the install location and Agent, preview, and confirm.
--platform accepts claude, omp, codex, or a comma-separated combination. In scripts, user scope requires an explicit --platform.
Project scope defaults to the current directory. User scope defaults to ~/.claude, ~/.omp/agent, or ~/.agents for Codex.
--root overrides the project's directory or a single Agent's user root.
Preview only unless --apply is supplied or the interactive plan is confirmed.
Existing different files and linked paths are refused.`);
    return;
  }
  if (!args.length || (args.length === 1 && ['--help', '-h'].includes(args[0]))) {
    console.log(`yhostack ${version}\nUsage: yhostack <init|version|check|update> [options]

init installs yhostack into a project or Agent user root, with interactive selection in a terminal.
version shows local package and installation versions.
check compares the installation with the latest stable release.
update applies the latest stable release; use --dry-run to preview.
Use yhostack <command> --help for details.
`);
    return;
  }
  if (args.length === 1 && args[0] === '--version') {
    console.log(version);
    return;
  }
  if (args[0] !== 'init') throw new Error('Unknown command. Use yhostack --help.');
  return runInit(args.slice(1));
}

main(process.argv.slice(2)).catch(error => {
  console.error(`yhostack: ${error.message}`);
  process.exitCode = 1;
});
