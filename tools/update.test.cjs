'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { getAssets } = require('./assets.cjs');
const { MANIFEST_PATH, MANIFEST_PATHS, manifestPathFor, checkProject, installedVersion, parseArgs, sha256, updateProject } = require('./update.cjs');

const source = path.resolve(__dirname, '..');
const commit = 'a'.repeat(40);
const apiBase = 'https://api.test';
const rawBase = 'https://raw.test/yhoops/yhostack';

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'yhostack update '));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}

function destination(root, relative) {
  return path.join(root, ...relative.split('/'));
}

function seedInstall(root, includeAgents = true, manifest = true) {
  const files = {};
  for (const asset of getAssets(includeAgents)) {
    const data = fs.readFileSync(path.join(source, asset.source));
    const target = destination(root, asset.destination);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, data);
    files[asset.destination] = sha256(data);
  }
  if (manifest) {
    const file = destination(root, MANIFEST_PATH);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `${JSON.stringify({
      version: 1,
      repository: 'yhoops/yhostack',
      ref: 'main',
      commit: 'old-commit',
      files,
    }, null, 2)}\n`);
  }
  return files;
}

function createRemoteFetch(assets, { missingSource, releaseTag } = {}) {
  const requests = [];
  const remote = new Map(assets.map(asset => [
    asset.source,
    Buffer.concat([fs.readFileSync(path.join(source, asset.source)), Buffer.from(`\nremote ${asset.source}\n`)]),
  ]));
  const fetchImpl = async (url, options) => {
    requests.push({ url, options });
    if (url === `${apiBase}/repos/yhoops/yhostack/releases/latest`) {
      return releaseTag
        ? { ok: true, status: 200, json: async () => ({ tag_name: releaseTag }) }
        : { ok: false, status: 404, statusText: 'Not Found' };
    }
    if (url.startsWith(`${apiBase}/repos/yhoops/yhostack/commits/`)) {
      return { ok: true, json: async () => ({ sha: commit }) };
    }
    const sourcePath = url.slice(`${rawBase}/${commit}/`.length);
    if (url.startsWith(`${rawBase}/${commit}/`) && remote.has(sourcePath) && sourcePath !== missingSource) {
      const content = remote.get(sourcePath);
      return {
        ok: true,
        arrayBuffer: async () => content.buffer.slice(content.byteOffset, content.byteOffset + content.byteLength),
      };
    }
    return { ok: false, status: 404, statusText: 'Not Found' };
  };
  return { fetchImpl, requests, remote };
}

function update(root, remote, options = {}) {
  return updateProject({
    root,
    ref: 'main',
    fetchImpl: remote.fetchImpl,
    apiBase,
    rawBase,
    ...options,
  });
}

for (const platform of ['claude', 'omp', 'codex']) {
  test(`user scope ${platform} checks and updates managed assets with backups in the user root`, async t => {
    const root = fixture(t);
    const assets = getAssets(true, platform, 'user');
    const files = {};
    for (const asset of assets) {
      const content = fs.readFileSync(path.join(source, asset.source));
      const target = destination(root, asset.destination);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, content);
      files[asset.destination] = sha256(content);
    }
    const manifestPath = manifestPathFor(platform, 'user');
    fs.writeFileSync(destination(root, manifestPath), `${JSON.stringify({ version: 1, repository: 'yhoops/yhostack', ref: 'v0.1.0', commit: 'old-commit', files }, null, 2)}\n`);
    const remote = createRemoteFetch(assets, { releaseTag: 'v0.2.0' });
    const options = { root, scope: 'user', platform, fetchImpl: remote.fetchImpl, apiBase, rawBase };
    const checked = await checkProject(options);
    assert.equal(checked.local.version, 'v0.1.0');
    assert.equal(checked.status, 'update-available');
    const preview = await updateProject(options);
    assert.equal(preview.applied, false);
    assert.equal(installedVersion(root, platform, 'user').version, 'v0.1.0');
    const updated = await updateProject({ ...options, apply: true });
    assert.equal(updated.applied, true);
    assert.ok(updated.backup);
    for (const asset of assets) {
      assert.deepEqual(fs.readFileSync(destination(root, asset.destination)), remote.remote.get(asset.source));
      assert.deepEqual(fs.readFileSync(destination(root, `${updated.backup}/${asset.destination}`)), fs.readFileSync(path.join(source, asset.source)));
    }
    assert.equal(installedVersion(root, platform, 'user').version, 'v0.2.0');
    assert.equal(fs.existsSync(destination(root, platform === 'claude' ? '.claude' : platform === 'omp' ? '.omp' : '.agents')), false);
    const repeated = await updateProject({ ...options, apply: true });
    assert.equal(repeated.replace.length, 0);
    assert.equal(repeated.add.length, 0);
    const changed = assets[0];
    fs.writeFileSync(destination(root, changed.destination), 'local user edit');
    const preserved = await updateProject({ ...options, apply: true });
    assert.equal(preserved.conflicts[0].destination, changed.destination);
    assert.equal(fs.readFileSync(destination(root, changed.destination), 'utf8'), 'local user edit');
    const overwritten = await updateProject({ ...options, apply: true, overwrite: true });
    assert.equal(fs.readFileSync(destination(root, `${overwritten.backup}/${changed.destination}`), 'utf8'), 'local user edit');
    assert.deepEqual(fs.readFileSync(destination(root, changed.destination)), remote.remote.get(changed.source));
  });
}

test('maintenance requires one explicit Agent for user scope and parses scope without widening defaults', async t => {
  const root = fixture(t);
  assert.equal(parseArgs(['--scope', 'user', '--platform', 'omp']).scope, 'user');
  assert.equal(parseArgs([]).scope, 'project');
  assert.throws(() => parseArgs(['--scope', 'other']), /--scope must/);
  assert.equal(parseArgs(['--platform', 'codex']).platform, 'codex');
  assert.throws(() => installedVersion(root, null, 'user'), /requires --platform/);
  await assert.rejects(updateProject({ root, scope: 'user', platform: null }), /requires --platform/);
  assert.deepEqual(fs.readdirSync(root), []);
});

test('version identifies package and tagged installs and check compares latest stable release', async t => {
  const root = fixture(t);
  seedInstall(root);
  const manifest = destination(root, MANIFEST_PATH);
  const parsed = JSON.parse(fs.readFileSync(manifest, 'utf8'));
  parsed.ref = 'package';
  parsed.commit = '0.1.0';
  fs.writeFileSync(manifest, JSON.stringify(parsed));
  assert.equal(installedVersion(root).version, 'v0.1.0');
  parsed.ref = 'v0.2.0';
  parsed.commit = commit;
  fs.writeFileSync(manifest, JSON.stringify(parsed));
  assert.equal(installedVersion(root).version, 'v0.2.0');
  const remote = createRemoteFetch(getAssets(false), { releaseTag: 'v0.3.0' });
  const checked = await checkProject({ root, fetchImpl: remote.fetchImpl, apiBase });
  assert.equal(checked.status, 'update-available');
  assert.equal(checked.latest.version, 'v0.3.0');
});

test('check reports no release and never invents a remote version', async t => {
  const root = fixture(t);
  seedInstall(root);
  const remote = createRemoteFetch(getAssets(false));
  const checked = await checkProject({ root, fetchImpl: remote.fetchImpl, apiBase });
  assert.equal(checked.status, 'no-release');
  assert.equal(checked.latest, null);
});

test('update defaults to latest stable tag and applies unless dry-run is requested', async t => {
  const root = fixture(t);
  seedInstall(root);
  const assets = getAssets(true);
  const remote = createRemoteFetch(assets, { releaseTag: 'v0.2.0' });
  assert.equal(parseArgs([]).apply, true);
  assert.equal(parseArgs(['--dry-run']).apply, false);
  await assert.rejects(async () => parseArgs(['--dry-run', '--apply']), /Choose either/);
  const result = await updateProject({ root, fetchImpl: remote.fetchImpl, apiBase, rawBase, apply: true });
  assert.equal(result.ref, 'v0.2.0');
  assert.equal(result.applied, true);
  const manifest = JSON.parse(fs.readFileSync(destination(root, MANIFEST_PATH), 'utf8'));
  assert.equal(manifest.ref, 'v0.2.0');
});

test('update refuses an implicit update until a stable release exists', async t => {
  const root = fixture(t);
  seedInstall(root);
  const remote = createRemoteFetch(getAssets(false));
  await assert.rejects(updateProject({ root, fetchImpl: remote.fetchImpl, apiBase, rawBase, apply: true }), /No stable GitHub release/);
  assert.equal(remote.requests.filter(request => request.url.includes('/releases/latest')).length, 1);
});

test('update preview pins one GitHub commit and performs no writes', async t => {
  const root = fixture(t);
  seedInstall(root);
  const assets = getAssets(true);
  const remote = createRemoteFetch(assets);
  const before = assets.map(asset => fs.readFileSync(destination(root, asset.destination)));

  const result = await update(root, remote);

  assert.equal(result.commit, commit);
  assert.equal(result.replace.length, assets.length);
  assert.equal(result.applied, false);
  assert.equal(remote.requests.length, assets.length + 1);
  assert.equal(remote.requests[0].options.headers['X-GitHub-Api-Version'], '2022-11-28');
  assert.deepEqual(assets.map(asset => fs.readFileSync(destination(root, asset.destination))), before);
  assert.equal(fs.existsSync(destination(root, '.claude/skills/yhostack/.update-backups')), false);
});

test('update applies clean files, backs them up, and becomes a no-op on repeat', async t => {
  const root = fixture(t);
  seedInstall(root);
  const assets = getAssets(true);
  const remote = createRemoteFetch(assets);

  const first = await update(root, remote, { apply: true });
  assert.equal(first.applied, true);
  assert.ok(first.backup);
  for (const asset of assets) {
    assert.deepEqual(fs.readFileSync(destination(root, asset.destination)), remote.remote.get(asset.source));
    const backupRelative = `${first.backup}/${asset.destination.slice('.claude/'.length)}`;
    assert.deepEqual(fs.readFileSync(destination(root, backupRelative)), fs.readFileSync(path.join(source, asset.source)));
  }
  const manifest = JSON.parse(fs.readFileSync(destination(root, MANIFEST_PATH), 'utf8'));
  assert.equal(manifest.commit, commit);

  const second = await update(root, remote);
  assert.equal(second.replace.length, 0);
  assert.equal(second.add.length, 0);
  assert.equal(second.conflicts.length, 0);
  assert.equal(second.unchanged.length, assets.length);
  assert.equal(second.applied, false);
});

test('update preserves local edits unless overwrite is explicit, then backs them up', async t => {
  const root = fixture(t);
  const hashes = seedInstall(root);
  const assets = getAssets(true);
  const editedAsset = assets.find(asset => asset.destination.endsWith('yhostack-discover/SKILL.md'));
  const editedPath = destination(root, editedAsset.destination);
  const localEdit = Buffer.from('my local customization\n');
  fs.writeFileSync(editedPath, localEdit);
  const remote = createRemoteFetch(assets);

  const safe = await update(root, remote, { apply: true });
  assert.equal(safe.conflicts.some(file => file.destination === editedAsset.destination), true);
  assert.deepEqual(fs.readFileSync(editedPath), localEdit);
  assert.equal(safe.replace.length, assets.length - 1);
  const manifestAfterSafeUpdate = JSON.parse(fs.readFileSync(destination(root, MANIFEST_PATH), 'utf8'));
  assert.equal(manifestAfterSafeUpdate.files[editedAsset.destination], hashes[editedAsset.destination]);

  const forced = await update(root, remote, { apply: true, overwrite: true });
  assert.equal(forced.replace.some(file => file.destination === editedAsset.destination && file.overwritten), true);
  assert.deepEqual(fs.readFileSync(editedPath), remote.remote.get(editedAsset.source));
  const backupRelative = `${forced.backup}/${editedAsset.destination.slice('.claude/'.length)}`;
  assert.deepEqual(fs.readFileSync(destination(root, backupRelative)), localEdit);
});

test('legacy installs treat untracked differences as conflicts and do not add optional agent roles', async t => {
  const root = fixture(t);
  const baseAssets = getAssets(false);
  seedInstall(root, false, false);
  const guide = baseAssets.find(asset => asset.source.endsWith('/references/readme.md'));
  fs.unlinkSync(destination(root, guide.destination));
  const edited = baseAssets[0];
  fs.writeFileSync(destination(root, edited.destination), 'legacy local file');
  const remote = createRemoteFetch(baseAssets);

  const result = await update(root, remote, { apply: true });

  assert.equal(result.conflicts.some(file => file.destination === edited.destination), true);
  assert.deepEqual(result.add.map(file => file.destination), [guide.destination]);
  assert.deepEqual(fs.readFileSync(destination(root, guide.destination)), remote.remote.get(guide.source));
  assert.equal(remote.requests.length, baseAssets.length + 1);
  assert.equal(fs.existsSync(destination(root, '.claude/agents/yhostack-implementer.md')), false);
  assert.equal(fs.readFileSync(destination(root, edited.destination), 'utf8'), 'legacy local file');
});

test('current updater fills skills and route resources into a v0.1.3 installation', async t => {
  const root = fixture(t);
  const oldSkills = ['discover', 'prototype', 'verify', 'init', 'task', 'knowledge', 'architecture', 'skill-discovery', 'check-health'];
  const legacyAssets = [
    { source: 'skills/yhostack/SKILL.md', destination: '.claude/skills/yhostack/SKILL.md' },
    { source: 'skills/yhostack/references/readme.md', destination: '.claude/skills/yhostack/references/readme.md' },
    { source: 'tools/yhostack.py', destination: '.claude/skills/yhostack/tools/yhostack.py' },
    ...oldSkills.map(name => ({ source: `skills/yhostack-${name}/SKILL.md`, destination: `.claude/skills/yhostack-${name}/SKILL.md` })),
    ...['implementer', 'researcher', 'reviewer'].map(name => ({ source: `agents/yhostack-${name}.md`, destination: `.claude/agents/yhostack-${name}.md` })),
  ];
  const files = {};
  for (const asset of legacyAssets) {
    const content = fs.readFileSync(path.join(source, asset.source));
    fs.mkdirSync(path.dirname(destination(root, asset.destination)), { recursive: true });
    fs.writeFileSync(destination(root, asset.destination), content);
    files[asset.destination] = sha256(content);
  }
  fs.writeFileSync(destination(root, MANIFEST_PATH), `${JSON.stringify({
    version: 1,
    repository: 'yhoops/yhostack',
    ref: 'v0.1.3',
    commit: 'old-commit',
    files,
  }, null, 2)}\n`);
  const currentAssets = getAssets(true);
  const remote = createRemoteFetch(currentAssets);

  const result = await update(root, remote, { apply: true });

  assert.equal(result.applied, true);
  for (const asset of getAssets(false)) {
    assert.deepEqual(fs.readFileSync(destination(root, asset.destination)), remote.remote.get(asset.source), asset.destination);
  }
  assert.equal(fs.existsSync(destination(root, '.claude/skills/grilling/SKILL.md')), true);
  assert.equal(fs.existsSync(destination(root, '.claude/skills/tdd/SKILL.md')), true);
  assert.equal(fs.existsSync(destination(root, '.claude/skills/yhostack/references/routes.md')), true);
});

test('oh-my-pi update targets native project paths, preserves local edits, and backs up explicit overwrites', async t => {
  const root = fixture(t);
  const assets = getAssets(true, 'omp');
  const manifestPath = MANIFEST_PATHS.omp;
  const tracked = {};
  for (const asset of assets) {
    const data = fs.readFileSync(path.join(source, asset.source));
    const target = destination(root, asset.destination);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, data);
    tracked[asset.destination] = sha256(data);
  }
  const guide = assets.find(asset => asset.source.endsWith('/references/readme.md'));
  fs.unlinkSync(destination(root, guide.destination));
  delete tracked[guide.destination];
  const manifestFile = destination(root, manifestPath);
  fs.writeFileSync(manifestFile, `${JSON.stringify({version: 1, files: tracked}, null, 2)}\n`);
  const edited = assets.find(asset => asset.destination.endsWith('/yhostack/SKILL.md'));
  const editedFile = destination(root, edited.destination);
  fs.writeFileSync(editedFile, 'local OMP customization');
  const remote = createRemoteFetch(assets);

  const safe = await update(root, remote, { platform: 'omp', apply: true });
  assert.equal(safe.conflicts.some(file => file.destination === edited.destination), true);
  assert.equal(safe.replace.length, assets.length - 2);
  assert.deepEqual(safe.add.map(file => file.destination), [guide.destination]);
  assert.deepEqual(fs.readFileSync(destination(root, guide.destination)), remote.remote.get(guide.source));
  assert.equal(fs.readFileSync(editedFile, 'utf8'), 'local OMP customization');
  assert.equal(safe.backup.startsWith('.omp/.update-backups/'), true);
  const otherSkill = assets.find(asset => asset.destination.endsWith('/yhostack-discover/SKILL.md'));
  assert.equal(fs.existsSync(destination(root, `${safe.backup}/${otherSkill.destination.slice('.omp/'.length)}`)), true);

  const forced = await update(root, remote, { platform: 'omp', apply: true, overwrite: true });
  assert.deepEqual(fs.readFileSync(editedFile), remote.remote.get(edited.source));
  assert.equal(forced.platform, 'omp');
});

test('update refuses a broken manifest before network access or writes', async t => {
  const root = fixture(t);
  const file = destination(root, MANIFEST_PATH);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, '{bad json');
  const remote = createRemoteFetch(getAssets(false));

  await assert.rejects(update(root, remote, { apply: true }), /Cannot read/);
  assert.equal(remote.requests.length, 0);
  assert.equal(fs.readFileSync(file, 'utf8'), '{bad json');
});
