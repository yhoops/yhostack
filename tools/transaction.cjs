'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

function inspectPath(root, relative, type = 'file') {
  if (path.isAbsolute(relative) || relative.split(/[\\/]/).includes('..')) {
    throw new Error('Invalid project path: ' + relative);
  }
  const parts = relative.split(/[\\/]/);
  let current = root;
  for (const [index, part] of parts.entries()) {
    current = path.join(current, part);
    const stat = fs.lstatSync(current, { throwIfNoEntry: false });
    if (!stat) return null;
    if (stat.isSymbolicLink()) throw new Error('Refusing linked path: ' + current);
    if (index < parts.length - 1 || type === 'directory') {
      if (!stat.isDirectory()) throw new Error('Expected directory: ' + current);
    } else if (!stat.isFile()) throw new Error('Expected regular file: ' + current);
  }
  return current;
}

function safeWrite(file, content, mode, create) {
  const temp = file + '.' + crypto.randomUUID() + '.tmp';
  try {
    fs.writeFileSync(temp, content, { flag: 'wx', mode });
    if (create) fs.linkSync(temp, file);
    else fs.renameSync(temp, file);
  } finally {
    if (fs.existsSync(temp)) fs.unlinkSync(temp);
  }
}

function transaction(root) {
  const files = new Map();
  const directories = new Set();

  function directory(relative) {
    if (!relative || relative === '.') return;
    inspectPath(root, relative, 'directory');
    const parent = path.posix.dirname(relative);
    if (!directories.has(parent)) directory(parent);
    if (files.has(relative)) throw new Error('Expected directory: ' + relative);
    directories.add(relative);
  }

  function read(relative) {
    const file = inspectPath(root, relative);
    return file ? fs.readFileSync(file) : null;
  }

  function stage(relative, content, before = read(relative)) {
    directory(path.posix.dirname(relative));
    if (directories.has(relative)) throw new Error('Expected regular file: ' + relative);
    const data = Buffer.from(content);
    if (files.has(relative)) {
      const existing = files.get(relative);
      if (existing.remove || !existing.data.equals(data)) throw new Error('Conflicting assets: ' + relative);
      return;
    }
    files.set(relative, { data, before, relative, file: path.join(root, relative) });
  }

  function remove(relative, before = read(relative)) {
    if (!before) return;
    directory(path.posix.dirname(relative));
    if (files.has(relative)) throw new Error('Conflicting assets: ' + relative);
    files.set(relative, { remove: true, before, relative, file: path.join(root, relative) });
  }

  function verify({ relative, before }) {
    const actual = read(relative);
    if (actual !== before && !(actual && before && actual.equals(before))) {
      throw new Error('Changed during preview: ' + relative);
    }
  }

  function apply(onProgress) {
    const written = [];
    const removed = [];
    const created = [];
    const lock = path.join(root, '.yhostack-install.lock');
    fs.mkdirSync(lock);
    try {
      for (const entry of files.values()) verify(entry);
      for (const dir of directories) {
        if (!inspectPath(root, dir, 'directory')) {
          fs.mkdirSync(path.join(root, dir));
          created.push(dir);
        }
      }
      for (const entry of files.values()) {
        const { file, data, before } = entry;
        verify(entry);
        if (entry.remove) {
          const temporary = file + '.' + crypto.randomUUID() + '.removed';
          fs.renameSync(file, temporary);
          removed.push({ entry, temporary });
          onProgress?.(entry);
          continue;
        }
        if (before?.equals(data)) {
          onProgress?.(entry);
          continue;
        }
        entry.mode = before ? fs.statSync(file).mode : undefined;
        safeWrite(file, data, entry.mode, !before);
        written.push(entry);
        onProgress?.(entry);
      }
      for (const { temporary } of removed) fs.unlinkSync(temporary);
    } catch (error) {
      const failed = [];
      for (const { file, relative, before, mode, data } of written.reverse()) {
        try {
          if (!read(relative)?.equals(data)) {
            failed.push(relative);
          } else if (before) safeWrite(file, before, mode, false);
          else fs.unlinkSync(file);
        } catch { failed.push(relative); }
      }
      for (const { entry, temporary } of removed.reverse()) {
        try {
          if (fs.existsSync(temporary) && !fs.existsSync(entry.file)) fs.renameSync(temporary, entry.file);
          else if (fs.existsSync(temporary)) failed.push(entry.relative);
        } catch { failed.push(entry.relative); }
      }
      for (const dir of created.reverse()) {
        try { fs.rmdirSync(path.join(root, dir)); }
        catch (err) { if (err.code !== 'ENOTEMPTY') failed.push(dir); }
      }
      if (failed.length) error.message += ' / Rollback incomplete: ' + failed.join(', ');
      error.rolledBack = true;
      error.rollbackFailed = failed;
      throw error;
    } finally {
      fs.rmdirSync(lock);
    }
  }
  return { directory, read, stage, remove, apply, files };
}

module.exports = { transaction, inspectPath };
