'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { transaction, inspectPath } = require('./transaction.cjs');
const { getAssets, resolveRoot, platforms } = require('./assets.cjs');

const REPOSITORY = 'yhoops/yhostack';
const MANIFEST_PATH = '.claude/skills/yhostack/.yhostack-install.json';
const MANIFEST_PATHS = {
  claude: MANIFEST_PATH,
  pi: '.pi/.yhostack-install.json',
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

function installedPlatforms(root) {
  return platforms.filter(name => readManifest(root, manifestPathFor(name)));
}

function installedVersion(rootArg, platform, scope = 'project') {
  const root = fs.realpathSync(resolveRoot(platform || 'claude', scope, rootArg));
  const names = platform ? [platform] : platforms;
  const installed = names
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

async function checkProject({ root, platform, scope = 'project', fetchImpl = globalThis.fetch, apiBase = 'https://api.github.com', latest } = {}) {
  const local = installedVersion(root, platform, scope);
  const release = latest === undefined ? await latestRelease({ fetchImpl, apiBase }) : latest;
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

function manifestPathFor(platform, scope = 'project') {
  resolveRoot(platform, scope);
  return MANIFEST_PATHS[platform];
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
  const sources = [...new Set(assets.map(asset => asset.source))];
  const downloads = new Map(await Promise.all(sources.map(async source => {
    const response = await responseOrThrow(
      fetchImpl,
      `${rawBase}/${commit}/${source}`,
      `Download ${source}`,
    );
    return [source, Buffer.from(await response.arrayBuffer())];
  })));
  const files = assets.map(asset => ({ ...asset, content: downloads.get(asset.source) }));
  return { commit, files };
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

function stageBackups(tx, replacements, platform) {
  if (!replacements.length) return null;
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const prefix = { omp: '.omp/', codex: '.agents/', claude: '.claude/' }[platform] || '';
  const base = prefix ? prefix + (platform === 'omp' ? '' : 'skills/yhostack/') : '.yhostack/';
  const backup = base + '.update-backups/' + stamp + '-' + crypto.randomBytes(3).toString('hex');
  for (const file of replacements) {
    const target = backup + '/' + file.destination.slice(prefix.length);
    tx.stage(target, file.before, null);
  }
  return backup;
}

async function updateProject({
  root: rootArg, ref = null, apply = false, overwrite = false, platform = 'claude', scope = 'project',
  fetchImpl = globalThis.fetch, apiBase = 'https://api.github.com', rawBase = 'https://raw.githubusercontent.com/' + REPOSITORY,
} = {}) {
  const root = fs.realpathSync(resolveRoot(platform || 'claude', scope, rootArg));
  const selected = platform ? [platform] : installedPlatforms(root);
  if (!selected.length) throw new Error('No yhostack installation manifest found. Run yhostack init first.');
  const tx = transaction(root);
  const manifests = new Map();
  const assets = new Map();
  const hashes = {};
  for (const name of selected) {
    const relative = manifestPathFor(name);
    const before = tx.read(relative);
    const previous = readManifest(root, relative);
    const available = getAssets(true, name);
    if (!previous && (['pi', 'codex'].includes(name) || !inspectPath(root, available[0].destination))) {
      throw new Error('Platform is not installed: ' + name);
    }
    const files = { ...previous?.files };
    const managed = available.filter(asset => {
      if (files[asset.destination]) return true;
      if (asset.source.startsWith('agents/')) return inspectPath(root, asset.destination);
      if (!previous && (asset.source.startsWith('extensions/') || asset.source === 'tools/session-context.cjs')) return false;
      return true;
    });
    manifests.set(name, { before, relative, files, managed });
    for (const asset of managed) {
      assets.set(asset.destination, asset);
      if (files[asset.destination]) hashes[asset.destination] = files[asset.destination];
    }
  }
  if (!ref) {
    const release = await latestRelease({ fetchImpl, apiBase });
    if (!release) throw new Error('No stable GitHub release is published yet. Specify --ref to update from a branch or tag.');
    ref = release.tag;
  }
  if (!/^[A-Za-z0-9._/-]+$/.test(ref) || ref.startsWith('/') || ref.split('/').includes('..')) {
    throw new Error('Invalid GitHub ref: ' + ref);
  }
  const { commit, files } = await fetchRemoteAssets({ ref, fetchImpl, apiBase, rawBase, assets: [...assets.values()] });
  const plan = makePlan(root, files, { files: hashes }, overwrite);
  const summary = { commit, ref, platform: selected.join(','), ...plan, applied: false, dryRun: !apply, backup: null };
  if (!apply) return summary;

  for (const file of plan.replace) {
    file.before = tx.read(file.destination);
    if (!file.before || sha256(file.before) !== file.currentHash) throw new Error('Changed during preview: ' + file.destination);
  }
  summary.backup = stageBackups(tx, plan.replace, summary.platform);
  const updated = new Map();
  for (const file of [...plan.add, ...plan.replace, ...plan.unchanged]) {
    const before = file.remoteHash ? file.before ?? null : file.content;
    tx.stage(file.destination, file.content, before);
    updated.set(file.destination, sha256(file.content));
  }
  // A targeted update may also change the shared skills tracked by the other host.
  for (const name of ['codex', 'pi']) {
    if (!manifests.has(name) && manifests.has(name === 'pi' ? 'codex' : 'pi')) {
      const relative = manifestPathFor(name);
      const before = tx.read(relative);
      const previous = readManifest(root, relative);
      if (previous) {
        for (const [file, hash] of updated) {
          if (file in previous.files) previous.files[file] = hash;
        }
        tx.stage(relative, JSON.stringify(previous, null, 2) + '\n', before);
      }
    }
  }
  for (const { relative, before, files, managed } of manifests.values()) {
    for (const { destination } of managed) {
      if (updated.has(destination)) files[destination] = updated.get(destination);
    }
    const manifest = { version: MANIFEST_VERSION, repository: REPOSITORY, ref, commit, files };
    tx.stage(relative, JSON.stringify(manifest, null, 2) + '\n', before);
  }
  tx.apply();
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
      if (value !== 'project') throw new Error('--scope must be project. Use init -u NAME with a platform flag.');
      options.scope = value;
    }
    else if (flag === '--platform') {
      const value = args[++i];
      if (!platforms.includes(value)) throw new Error('--platform must be claude, omp, codex, or pi');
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

module.exports = { MANIFEST_PATH, MANIFEST_PATHS, checkProject, compareVersions, installedPlatforms, installedVersion,
  latestRelease, manifestPathFor, parseArgs, readManifest, sha256, updateProject };
