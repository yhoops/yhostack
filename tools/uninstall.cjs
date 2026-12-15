'use strict';

const fs = require('node:fs');
const { transaction } = require('./transaction.cjs');
const { platforms, resolveRoot } = require('./assets.cjs');
const { MANIFEST_PATHS, manifestPathFor, readManifest, sha256 } = require('./update.cjs');

function cleanHook(relative, tx) {
  const before = tx.read(relative);
  if (!before) return false;
  let settings;
  try {
    settings = JSON.parse(before.toString().replace(/^\uFEFF/, ''));
  } catch (error) {
    throw new Error('Invalid host configuration ' + relative + ': ' + error.message);
  }
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
    throw new Error('Invalid host configuration: ' + relative);
  }
  const groups = settings.hooks?.SessionStart;
  if (!Array.isArray(groups)) return false;
  let changed = false;
  const filtered = groups.flatMap(group => {
    if (!group || typeof group !== 'object' || !Array.isArray(group.hooks)) {
      throw new Error('Invalid host configuration: ' + relative);
    }
    const hooks = group.hooks.filter(hook =>
      typeof hook?.command !== 'string' || !hook.command.includes('/* yhostack project */'),
    );
    if (hooks.length === group.hooks.length) return [group];
    changed = true;
    return hooks.length ? [{ ...group, hooks }] : [];
  });
  if (!changed) return false;
  if (filtered.length) settings.hooks.SessionStart = filtered;
  else delete settings.hooks.SessionStart;
  if (Object.keys(settings.hooks || {}).length === 0) delete settings.hooks;
  if (Object.keys(settings).length === 0) tx.remove(relative, before);
  else tx.stage(relative, JSON.stringify(settings, null, 2) + '\n', before);
  return true;
}

function uninstallProject({ root: rootArg, platform = null, dryRun = false } = {}) {
  const root = fs.realpathSync(resolveRoot(platform || 'claude', 'project', rootArg));
  const selected = platform ? [platform] : platforms;
  const manifests = new Map();
  for (const name of selected) {
    const relative = manifestPathFor(name);
    const manifest = readManifest(root, relative);
    if (manifest) manifests.set(name, { relative, manifest });
  }
  if (!manifests.size) throw new Error('No project yhostack installation found.');

  const owners = new Map();
  for (const name of platforms) {
    const manifest = manifests.get(name)?.manifest || readManifest(root, MANIFEST_PATHS[name]);
    if (!manifest) continue;
    for (const [relative, hash] of Object.entries(manifest.files)) {
      if (!owners.has(relative)) owners.set(relative, []);
      owners.get(relative).push({ platform: name, hash });
    }
  }

  const tx = transaction(root);
  const removed = [];
  const preserved = [];
  const keep = new Set();
  for (const [relative, ownedBy] of owners) {
    const selectedOwners = ownedBy.filter(owner => manifests.has(owner.platform));
    if (!selectedOwners.length) continue;
    const remainingOwners = ownedBy.filter(owner => !manifests.has(owner.platform));
    if (remainingOwners.length) {
      keep.add(relative);
      continue;
    }
    const current = tx.read(relative);
    if (!current) continue;
    if (selectedOwners.some(owner => sha256(current) === owner.hash)) {
      tx.remove(relative, current);
      removed.push(relative);
    } else {
      preserved.push(relative);
    }
  }
  for (const [name, { relative }] of manifests) tx.remove(relative);

  for (const name of manifests.keys()) {
    const hookPath = name === 'claude' ? '.claude/settings.json' : name === 'codex' ? '.codex/hooks.json' : null;
    if (hookPath && cleanHook(hookPath, tx)) removed.push(hookPath + ' · yhostack hook');
  }

  const summary = { root, platforms: [...manifests.keys()], removed, preserved, shared: [...keep].sort(), applied: false };
  if (!dryRun) {
    tx.apply();
    summary.applied = true;
  }
  return summary;
}

module.exports = { uninstallProject };
