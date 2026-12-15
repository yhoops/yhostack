'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

const root = path.resolve(__dirname, '..');
const destination = path.join(root, 'skills');
const metadata = 'yhostack/references/.upstream';
const sources = {
  mattskills: {
    repository: 'https://github.com/mattpocock/skills',
    revision: '8497ce434abe59d36dc159ef47d46b4f84912c4f',
    entries: [
      'productivity/grilling', 'engineering/to-spec', 'engineering/to-tickets',
      'engineering/improve-codebase-architecture',
    ],
    references: ['engineering/codebase-design', 'engineering/domain-modeling'],
  },
  pstack: {
    repository: 'https://github.com/cursor/plugins/tree/main/pstack',
    revision: '0.15.51',
    entries: [
      'reframe', 'sharpen', 'create-verification-skill', 'tdd', 'correct', 'no-prose',
      'poteto-mode/playbooks/eval.md',
    ],
    references: [
      'principle-encode-lessons-in-structure',
      'arena', 'principle-separate-before-serializing-shared-state',
    ],
  },
};

const manifest = {};
function copy(source, relative, hashes) {
  const stat = fs.lstatSync(source);
  if (stat.isDirectory()) {
    for (const name of fs.readdirSync(source).sort()) copy(path.join(source, name), `${relative}/${name}`, hashes);
    return;
  }
  if (!stat.isFile()) throw new Error(`Review upstream asset: ${source}`);
  const file = path.join(destination, relative);
  const content = fs.readFileSync(source);
  if (process.argv.includes('--import') && !fs.existsSync(file)) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.copyFileSync(source, file, fs.constants.COPYFILE_EXCL);
  }
  if (!content.equals(fs.readFileSync(file))) throw new Error(`Source mismatch: ${relative}`);
  hashes[relative] = createHash('sha256').update(content).digest('hex');
}

for (const [name, { repository, revision, entries, references }] of Object.entries(sources)) {
  const directory = path.join(root, '..', name);
  const files = {};
  copy(path.join(directory, 'LICENSE'), `${metadata}/${name}/LICENSE`, files);
  for (const entry of entries) {
    const target = name === 'mattskills' ? path.basename(entry) : entry;
    copy(path.join(directory, 'skills', entry), target, files);
  }
  for (const entry of references) {
    copy(path.join(directory, 'skills', entry), `${metadata}/${name}/${path.basename(entry)}`, files);
  }
  manifest[name] = { repository, revision, files };
  console.log(`${name}: ${Object.keys(files).length} byte-identical files`);
}
const lock = path.join(destination, metadata, 'sources.json');
const data = `${JSON.stringify(manifest, null, 2)}\n`;
if (process.argv.includes('--import')) fs.writeFileSync(lock, data);
if (fs.readFileSync(lock, 'utf8') !== data) throw new Error('Upstream snapshot differs from sources.json');
