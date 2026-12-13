'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { getAssets, resolveRoot } = require('./assets.cjs');

const REPOSITORY = 'yhoops/yhostack';
const MANIFEST_PATH = '.claude/skills/yhostack/.yhostack-install.json';
const MANIFEST_PATHS = {
  claude: MANIFEST_PATH,
  omp: '.omp/.yhostack-install.json',
  codex: '.agents/skills/yhostack/.yhostack-install.json',
};
const MANIFEST_VERSION = 1;
const HASH_PATTERN = /^[a-f0-9]{64}$/;

function sha256(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function parseStableVersion(tag) {
  const match = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.exec(tag);
  return match ? match.slice(1).map(Number) : null;
}

function compareVersions(left, right) {
  for (let index = 0; index < 3; index++) {
    if (left[index] !== right[index]) return left[index] < right[index] ? -1 : 1;
  }
  return 0;
}

function installedVersion(rootArg, platform, scope = 'project') {
  if (scope === 'user' && !platform) throw new Error('User scope requires --platform claude, omp, or codex.');
  const rootPath = resolveRoot(platform || 'claude', scope, rootArg);
  const root = scope === 'user' && !fs.existsSync(rootPath) ? rootPath : fs.realpathSync(rootPath);
  const platforms = platform ? [platform] : Object.keys(MANIFEST_PATHS);
  const installed = platforms
    .map(name => ({ platform: name, manifest: readManifest(root, manifestPathFor(name, scope)) }))
    .filter(item => item.manifest);
  if (installed.length > 1) {
    throw new Error('Multiple yhostack installations were found; select one with --platform.');
  }
  if (installed.length === 0) {
    return { installed: false, platform: platform || 'unknown', version: null, ref: null, commit: null };
  }
  const { platform: foundPlatform, manifest } = installed[0];
  const packageVersion = manifest.ref === 'package' && parseStableVersion(`v${manifest.commit}`)
    ? `v${manifest.commit}` : null;
  const version = parseStableVersion(manifest.ref) ? manifest.ref : packageVersion;
  return {
    installed: true,
    platform: foundPlatform,
    version,
    ref: manifest.ref || null,
    commit: /^[a-f0-9]{40}$/i.test(manifest.commit) ? manifest.commit : null,
  };
}

async function latestRelease({ fetchImpl = globalThis.fetch, apiBase = 'https://api.github.com' } = {}) {
  if (typeof fetchImpl !== 'function') throw new Error('Node.js with built-in fetch is required.');
  const url = `${apiBase}/repos/${REPOSITORY}/releases/latest`;
  const response = await fetchImpl(url, {
    headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'yhostack-version-check' },
    signal: AbortSignal.timeout(15000),
  });
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`GitHub latest release lookup failed with HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ''}`);
  }
  const release = await response.json();
  if (release?.draft || release?.prerelease || !parseStableVersion(release?.tag_name || '')) {
    throw new Error('GitHub latest release does not have a stable vMAJOR.MINOR.PATCH tag.');
  }
  return { tag: release.tag_name, version: release.tag_name };
}

async function checkProject({ root, platform, scope = 'project', fetchImpl = globalThis.fetch, apiBase = 'https://api.github.com' } = {}) {
  const local = installedVersion(root, platform, scope);
  const release = await latestRelease({ fetchImpl, apiBase });
  if (!release) return { local, latest: null, status: 'no-release' };
  if (!local.installed) return { local, latest: release, status: 'not-installed' };
  if (!local.version && !local.commit) return { local, latest: release, status: 'unknown-local-version' };
  if (local.version) {
    const comparison = compareVersions(parseStableVersion(local.version), parseStableVersion(release.version));
    return { local, latest: release, status: comparison < 0 ? 'update-available' : comparison > 0 ? 'ahead' : 'current' };
  }
  const latestCommit = await fetchCommitForRef(release.tag, { fetchImpl, apiBase });
  return { local, latest: { ...release, commit: latestCommit }, status: local.commit === latestCommit ? 'current' : 'different-source' };
}

async function fetchCommitForRef(ref, { fetchImpl = globalThis.fetch, apiBase = 'https://api.github.com' } = {}) {
  const response = await responseOrThrow(fetchImpl, `${apiBase}/repos/${REPOSITORY}/commits/${encodeURIComponent(ref)}`, `GitHub ref lookup (${ref})`, {
    Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'yhostack-version-check',
  });
  const data = await response.json();
  if (!/^[a-f0-9]{40}$/i.test(data?.sha || '')) throw new Error(`GitHub returned an invalid commit for ${ref}.`);
  return data.sha;
}

function inspectPath(root, relative, finalType = 'file') {
  const parts = relative.split('/');
  let current = root;
  for (let i = 0; i < parts.length; i++) {
    current = path.join(current, parts[i]);
    const stat = fs.lstatSync(current, { throwIfNoEntry: false });
    if (!stat) return null;
    if (stat.isSymbolicLink()) throw new Error(`Refusing linked path: ${current}`);
    if (i < parts.length - 1 && !stat.isDirectory()) {
      throw new Error(`Expected directory: ${current}`);
    }
    if (i === parts.length - 1) {
      if (finalType === 'file' && !stat.isFile()) throw new Error(`Expected regular file: ${current}`);
      if (finalType === 'directory' && !stat.isDirectory()) throw new Error(`Expected directory: ${current}`);
    }
  }
  return current;
}

function manifestPathFor(platform, scope = 'project') {
  const manifestPath = MANIFEST_PATHS[platform];
  if (!manifestPath) throw new Error(`Unsupported platform: ${platform}`);
  if (!['project', 'user'].includes(scope)) throw new Error(`Unsupported scope: ${scope}`);
  return scope === 'user' ? manifestPath.replace(/^\.(claude|omp|agents)\//, '') : manifestPath;
}

function readManifest(root, manifestPath) {
  const manifestFile = inspectPath(root, manifestPath);
  if (!manifestFile) return null;
  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
  } catch (error) {
    throw new Error(`Cannot read ${manifestPath}: ${error.message}`);
  }
  if (manifest?.version !== MANIFEST_VERSION || !manifest.files || typeof manifest.files !== 'object' || Array.isArray(manifest.files)) {
    throw new Error(`Unsupported or invalid ${manifestPath}; no files were changed.`);
  }
  for (const [relative, hash] of Object.entries(manifest.files)) {
    if (relative.startsWith('/') || relative.split('/').includes('..') || !HASH_PATTERN.test(hash)) {
      throw new Error(`Invalid file entry in ${manifestPath}: ${relative}`);
    }
  }
  return manifest;
}

async function responseOrThrow(fetchImpl, url, label, headers = {}) {
  const response = await fetchImpl(url, {
    headers,
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    throw new Error(`${label} failed with HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ''}`);
  }
  return response;
}

async function fetchRemoteAssets({ ref, fetchImpl, apiBase, rawBase, assets }) {
  const api = await responseOrThrow(
    fetchImpl,
    `${apiBase}/repos/${REPOSITORY}/commits/${encodeURIComponent(ref)}`,
    `GitHub ref lookup (${ref})`,
    { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'yhostack-updater' },
  );
  const details = await api.json();
  if (!details || typeof details.sha !== 'string' || !/^[a-f0-9]{40}$/i.test(details.sha)) {
    throw new Error(`GitHub returned an invalid commit SHA for ref "${ref}".`);
  }
  const commit = details.sha;
  const files = await Promise.all(assets.map(async asset => {
    const response = await responseOrThrow(
      fetchImpl,
      `${rawBase}/${commit}/${asset.source}`,
      `Download ${asset.source}`,
    );
    return { ...asset, content: Buffer.from(await response.arrayBuffer()) };
  }));
  return { commit, files };
}

function safeWrite(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const temporary = `${filePath}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  try {
    fs.writeFileSync(temporary, content, { flag: 'wx' });
    fs.renameSync(temporary, filePath);
  } finally {
    if (fs.existsSync(temporary)) fs.unlinkSync(temporary);
  }
}

function makePlan(root, remoteFiles, previous, overwrite) {
  const priorHashes = previous?.files || {};
  const plan = { add: [], replace: [], unchanged: [], conflicts: [], deleted: [] };
  for (const file of remoteFiles) {
    const destination = inspectPath(root, file.destination);
    const oldHash = priorHashes[file.destination];
    const remoteHash = sha256(file.content);
    if (!destination) {
      if (oldHash) {
        plan.deleted.push(file);
      } else {
        plan.add.push({ ...file, remoteHash });
      }
      continue;
    }
    const currentHash = sha256(fs.readFileSync(destination));
    if (currentHash === remoteHash) {
      plan.unchanged.push(file);
    } else if (oldHash && currentHash === oldHash) {
      plan.replace.push({ ...file, remoteHash, currentHash });
    } else if (overwrite) {
      plan.replace.push({ ...file, remoteHash, currentHash, overwritten: true });
    } else {
      plan.conflicts.push(file);
    }
  }
  return plan;
}

function backupReplacements(root, replacements, platform, scope) {
  if (replacements.length === 0) return null;
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const managedRoot = scope === 'user' ? '' : platform === 'omp' ? '.omp/' : platform === 'codex' ? '.agents/' : '.claude/';
  const backupRoot = platform === 'omp'
    ? `${managedRoot}.update-backups`
    : `${managedRoot}skills/yhostack/.update-backups`;
  const backupRelative = `${backupRoot}/${stamp}-${crypto.randomBytes(3).toString('hex')}`;
  inspectPath(root, backupRelative, 'directory');
  for (const file of replacements) {
    const relativeFromManagedRoot = file.destination.slice(managedRoot.length);
    const backupFileRelative = `${backupRelative}/${relativeFromManagedRoot}`;
    const backupFile = inspectPath(root, backupFileRelative);
    if (backupFile) throw new Error(`Backup already exists: ${backupFileRelative}`);
  }
  for (const file of replacements) {
    const relativeFromManagedRoot = file.destination.slice(managedRoot.length);
    const backupFile = path.join(root, backupRelative, ...relativeFromManagedRoot.split('/'));
    fs.mkdirSync(path.dirname(backupFile), { recursive: true });
    fs.copyFileSync(path.join(root, ...file.destination.split('/')), backupFile, fs.constants.COPYFILE_EXCL);
  }
  return backupRelative;
}

async function updateProject({
  root: rootArg,
  ref = null,
  apply = false,
  overwrite = false,
  platform = 'claude',
  scope = 'project',
  fetchImpl = globalThis.fetch,
  apiBase = 'https://api.github.com',
  rawBase = `https://raw.githubusercontent.com/${REPOSITORY}`,
} = {}) {
  if (scope === 'user' && !platform) throw new Error('User scope requires --platform claude, omp, or codex.');
  const root = fs.realpathSync(resolveRoot(platform || 'claude', scope, rootArg));
  if (!fs.statSync(root).isDirectory()) throw new Error(`Not an installation directory: ${root}`);
  if (!platform) platform = installedVersion(root).platform;
  if (platform === 'unknown') throw new Error('No yhostack installation manifest found; install yhostack first.');
  if (typeof fetchImpl !== 'function') throw new Error('Node.js with built-in fetch is required.');
  const release = ref ? null : await latestRelease({ fetchImpl, apiBase });
  if (!ref && !release) throw new Error('No stable GitHub release is published yet; specify --ref to update from a branch or tag.');
  ref = ref || release.tag;
  if (!/^[A-Za-z0-9._/-]+$/.test(ref) || ref.startsWith('/') || ref.split('/').includes('..')) {
    throw new Error(`Invalid GitHub ref: ${ref}`);
  }
  const manifestPath = manifestPathFor(platform, scope);
  const previous = readManifest(root, manifestPath);
  const allAssets = getAssets(true, platform, scope);
  const baseAssets = getAssets(false, platform, scope);
  const baseDestinations = new Set(baseAssets.map(asset => asset.destination));
  const roleAssets = allAssets.filter(asset => !baseDestinations.has(asset.destination));
  const assets = [
    ...baseAssets,
    ...roleAssets.filter(asset => previous?.files?.[asset.destination] || inspectPath(root, asset.destination)),
  ];
  const { commit, files } = await fetchRemoteAssets({ ref, fetchImpl, apiBase, rawBase, assets });
  const plan = makePlan(root, files, previous, overwrite);
  const summary = { commit, ref, platform, ...plan, applied: false, dryRun: !apply, backup: null };
  if (!apply) return summary;

  const manifestDestination = inspectPath(root, manifestPath);
  if (manifestDestination) {
    const manifestHash = sha256(fs.readFileSync(manifestDestination));
    if (previous && manifestHash !== sha256(Buffer.from(`${JSON.stringify(previous, null, 2)}\n`))) {
      // Preserve hand-edited metadata; the file hashes themselves remain the safety authority.
      throw new Error(`${manifestPath} was modified; refusing to update metadata.`);
    }
  }

  const writes = [...plan.add, ...plan.replace];
  for (const file of writes) {
    const destination = inspectPath(root, file.destination);
    if (file.currentHash) {
      if (!destination || sha256(fs.readFileSync(destination)) !== file.currentHash) {
        throw new Error(`${file.destination} changed during update planning; no update was applied.`);
      }
    } else if (destination) {
      throw new Error(`${file.destination} appeared during update planning; no update was applied.`);
    }
  }

  summary.backup = backupReplacements(root, plan.replace, platform, scope);
  const nextFiles = { ...(previous?.files || {}) };
  for (const file of plan.unchanged) nextFiles[file.destination] = sha256(file.content);
  for (const file of writes) {
    safeWrite(path.join(root, ...file.destination.split('/')), file.content);
    nextFiles[file.destination] = file.remoteHash;
  }
  const manifest = {
    version: MANIFEST_VERSION,
    repository: REPOSITORY,
    ref,
    commit,
    files: nextFiles,
  };
  safeWrite(path.join(root, ...manifestPath.split('/')), `${JSON.stringify(manifest, null, 2)}\n`);
  summary.applied = true;
  return summary;
}

function parseArgs(args) {
  const options = { root: null, ref: null, platform: null, scope: 'project', apply: true, overwrite: false, dryRun: false };
  const seen = new Set();
  for (let i = 0; i < args.length; i++) {
    const flag = args[i];
    if (seen.has(flag)) throw new Error(`Repeated option: ${flag}`);
    seen.add(flag);
    if (flag === '--apply') options.apply = true;
    else if (flag === '--dry-run') { options.apply = false; options.dryRun = true; }
    else if (flag === '--overwrite') options.overwrite = true;
    else if (flag === '--scope') {
      const value = args[++i];
      if (!['project', 'user'].includes(value)) throw new Error('--scope must be project or user');
      options.scope = value;
    }
    else if (flag === '--platform') {
      const value = args[++i];
      if (!['claude', 'omp', 'codex'].includes(value)) throw new Error('--platform must be claude, omp, or codex');
      options.platform = value;
    }
    else if (flag === '--root' || flag === '--ref') {
      const value = args[++i];
      if (!value || value.startsWith('--')) throw new Error(`${flag} requires a value`);
      options[flag === '--root' ? 'root' : 'ref'] = value;
    } else if (flag === '--help' || flag === '-h') {
      options.help = true;
    } else {
      throw new Error(`Unknown update option: ${flag}`);
    }
  }
  if (seen.has('--apply') && seen.has('--dry-run')) throw new Error('Choose either --apply or --dry-run, not both.');
  return options;
}

async function runUpdateCommand(args) {
  const options = parseArgs(args);
  if (options.help) {
    console.log(`Usage: yhostack update [--scope <project|user>] [--platform <claude|omp|codex>] [--root <directory>] [--ref <branch-or-tag>] [--dry-run] [--overwrite]

Updates managed installation files from the latest stable GitHub release. User scope requires --platform.
Use --ref to select another branch or tag.
Locally modified files are preserved unless --overwrite is supplied; overwritten files are backed up.
Use --dry-run to preview without writing.`);
    return;
  }
  const summary = await updateProject(options);
  console.log(`yhostack update | ${summary.applied ? 'Applied' : 'Preview'} | ${summary.platform} | ${summary.ref} @ ${summary.commit}`);
  for (const category of ['add', 'replace', 'unchanged', 'conflicts', 'deleted']) {
    for (const file of summary[category]) {
      const action = category === 'add' ? 'Add' : category === 'replace' ? (file.overwritten ? 'Overwrite (backup)' : 'Update') : category === 'unchanged' ? 'Keep' : category === 'conflicts' ? 'Preserve local edit' : 'Preserve deleted file';
      console.log(`${action} ${file.destination}`);
    }
  }
  if (summary.backup) console.log(`Backup: ${summary.backup}`);
  if (!summary.applied && summary.dryRun) console.log('No files written.');
  else if (summary.conflicts.length) console.log('Some locally modified files were preserved. Review the list; use --overwrite only if you want to replace them.');
  else console.log('Update complete.');
}

module.exports = { MANIFEST_PATH, MANIFEST_PATHS, checkProject, compareVersions, installedVersion, latestRelease, manifestPathFor, parseArgs, runUpdateCommand, sha256, updateProject };
