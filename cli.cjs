#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { version } = require('./package.json');
const { getAssets } = require('./tools/assets.cjs');
const { MANIFEST_PATHS, runUpdateCommand, checkProject, installedVersion, sha256 } = require('./tools/update.cjs');

function assertPath(root, relative) {
  const parts = relative.split('/');
  let current = root;
  for (let i = 0; i < parts.length; i++) {
    current = path.join(current, parts[i]);
    const stat = fs.lstatSync(current, { throwIfNoEntry: false });
    if (!stat) continue;
    if (stat.isSymbolicLink()) throw new Error(`Refusing linked path: ${current}`);
    if (i < parts.length - 1 && !stat.isDirectory()) {
      throw new Error(`Expected directory: ${current}`);
    }
    if (i === parts.length - 1 && !stat.isFile()) {
      throw new Error(`Expected regular file: ${current}`);
    }
  }
}

function parseVersionArgs(args, command) {
  const options = { root: process.cwd(), platform: null };
  const seen = new Set();
  for (let i = 0; i < args.length; i++) {
    const flag = args[i];
    if (seen.has(flag)) throw new Error(`Repeated option: ${flag}`);
    seen.add(flag);
    if (flag === '--root' || flag === '--platform') {
      const value = args[++i];
      if (!value || value.startsWith('--')) throw new Error(`${flag} requires a value`);
      if (flag === '--platform') {
        if (!['claude', 'omp'].includes(value)) throw new Error('--platform must be claude or omp');
        options.platform = value;
      } else options.root = value;
    } else if (flag === '--help' || flag === '-h') options.help = true;
    else throw new Error(`Unknown ${command} option: ${flag}`);
  }
  return options;
}

async function runVersionCommand(command, args) {
  const options = parseVersionArgs(args, command);
  if (options.help) {
    console.log(command === 'check'
      ? 'Usage: yhostack check [--root <project>] [--platform <claude|omp>]\nCompares the project installation with the latest stable GitHub release.'
      : 'Usage: yhostack version [--root <project>] [--platform <claude|omp>]\nShows local CLI and project installation versions without network access.');
    return;
  }
  if (command === 'version') {
    const local = installedVersion(options.root, options.platform);
    console.log(`CLI: v${version}`);
    console.log(`Project: ${local.version || 'unknown'}${local.ref && !local.version ? ` (${local.ref}${local.commit ? ` @ ${local.commit.slice(0, 7)}` : ''})` : ''}`);
    console.log(`Platform: ${local.platform}`);
    return;
  }
  const result = await checkProject(options);
  console.log(`Project: ${result.local.version || 'unknown'}${result.local.ref && !result.local.version ? ` (${result.local.ref}${result.local.commit ? ` @ ${result.local.commit.slice(0, 7)}` : ''})` : ''}`);
  if (!result.latest) console.log('Latest stable: none published');
  else console.log(`Latest stable: ${result.latest.version}`);
  console.log(`Status: ${result.status}`);
}

function install(rootArg, apply, agents, platform) {
  const root = fs.realpathSync(path.resolve(rootArg));
  if (!fs.statSync(root).isDirectory()) throw new Error(`Not a project directory: ${root}`);
  const files = getAssets(agents, platform).map(({ source, destination }) => [source, destination]);

  // Validate every destination before writing any part of an installation.
  const plan = files.map(([source, relative]) => {
    assertPath(root, relative);
    const data = fs.readFileSync(path.join(__dirname, source));
    const destination = path.join(root, relative);
    const exists = fs.existsSync(destination);
    if (exists && !fs.readFileSync(destination).equals(data)) {
      throw new Error(`Existing file differs: ${destination}\nNo files written. Compare and back up this file before replacing it; there is no force-overwrite option.`);
    }
    return { relative, destination, data, exists };
  });

  console.log(`yhostack ${version} | ${apply ? 'Install' : 'Preview'} | ${platform} | ${root}`);
  for (const file of plan) {
    console.log(`${file.exists ? 'Keep' : 'Add '} ${file.relative}`);
  }
  if (!apply) {
    console.log('No files written. Add --apply to install.');
    return;
  }
  for (const file of plan.filter(file => !file.exists)) {
    assertPath(root, file.relative);
    fs.mkdirSync(path.dirname(file.destination), { recursive: true });
    fs.writeFileSync(file.destination, file.data, { flag: 'wx' });
  }
  const manifestRelative = MANIFEST_PATHS[platform];
  assertPath(root, manifestRelative);
  const manifestPath = path.join(root, ...manifestRelative.split('/'));
  if (!fs.existsSync(manifestPath)) {
    const installedFiles = Object.fromEntries(plan.map(file => [file.relative, sha256(fs.readFileSync(file.destination))]));
    fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
    fs.writeFileSync(manifestPath, `${JSON.stringify({
      version: 1,
      repository: 'yhoops/yhostack',
      ref: 'package',
      commit: version,
      files: installedFiles,
    }, null, 2)}\n`, { flag: 'wx' });
  }
  console.log(`Installed for ${platform}. Start a new project session and use /yhostack.`);
  console.log('Project settings, root guidance, and task records were not changed.');
}

async function main(args) {
  if (args[0] === 'update') return runUpdateCommand(args.slice(1));
  if (args[0] === 'version' || args[0] === 'check') return runVersionCommand(args[0], args.slice(1));
  if (args[0] === 'init' && args.length === 2 && ['--help', '-h'].includes(args[1])) {
    console.log(`Usage: yhostack init [--platform <claude|omp>] [--root <project>] [--apply] [--no-agents]

Installs the skills and optional agents for Claude Code or oh-my-pi.
Preview only unless --apply is supplied. Existing different files and linked paths are refused.`);
    return;
  }
  if (!args.length || (args.length === 1 && ['--help', '-h'].includes(args[0]))) {
    console.log(`yhostack ${version}\nUsage: yhostack <init|version|check|update> [options]

init installs yhostack for Claude Code or oh-my-pi projects.
version shows local package and project installation versions.
check compares the project installation with the latest stable release.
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
  let root = process.cwd();
  let apply = false;
  let agents = true;
  let platform = 'claude';
  const seen = new Set();
  for (let i = 1; i < args.length; i++) {
    const flag = args[i];
    if (seen.has(flag)) throw new Error(`Repeated option: ${flag}`);
    seen.add(flag);
    if (flag === '--apply') apply = true;
    else if (flag === '--no-agents') agents = false;
    else if (flag === '--platform') {
      platform = args[++i];
      if (!['claude', 'omp'].includes(platform)) throw new Error('--platform must be claude or omp');
    }
    else if (flag === '--root') {
      root = args[++i];
      if (!root || root.startsWith('--')) throw new Error('--root requires a project path');
    } else throw new Error(`Unknown option: ${flag}`);
  }
  install(root, apply, agents, platform);
}

main(process.argv.slice(2)).catch(error => {
  console.error(`yhostack: ${error.message}`);
  process.exitCode = 1;
});
