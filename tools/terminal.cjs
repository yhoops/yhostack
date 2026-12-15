'use strict';

const { emitKeypressEvents, moveCursor, cursorTo, clearScreenDown } = require('node:readline');
const { createInterface } = require('node:readline/promises');
const { stdin, stdout } = process;

class Cancelled extends Error {}

async function input(prompt, suggestion) {
  const rl = createInterface({ input: stdin, output: stdout });
  const controller = new AbortController();
  rl.once('close', () => controller.abort());
  rl.once('SIGINT', () => controller.abort());
  try {
    const answer = rl.question(prompt, { signal: controller.signal });
    if (suggestion) rl.write(suggestion);
    return (await answer).trim();
  } catch (error) {
    if (error.name === 'AbortError') throw new Cancelled();
    throw error;
  } finally {
    rl.close();
  }
}

function menu(title, labels, { checked, initial = 0, help } = {}) {
  let cursor = initial;
  let lines = 0;
  const raw = stdin.isRaw;
  const selected = checked && new Set(checked);
  const draw = () => {
    cursorTo(stdout, 0);
    if (lines) moveCursor(stdout, 0, -lines);
    clearScreenDown(stdout);
    const body = [title, ...labels.map((label, i) =>
      (cursor === i ? '› ' : '  ') + (selected ? (selected.has(i) ? '◉ ' : '○ ') : '') + label), help].filter(Boolean);
    stdout.write(body.join('\n') + '\n');
    lines = body.length;
  };
  return new Promise((resolve, reject) => {
    function finish(value, cancelled) {
      stdin.removeListener('keypress', keypress);
      stdin.removeListener('end', end);
      stdin.setRawMode(raw);
      stdin.pause();
      if (cancelled) reject(new Cancelled());
      else resolve(value);
    }
    const end = () => finish(null, true);
    function keypress(_, key = {}) {
      if (key.name === 'escape' || (key.ctrl && ['c', 'd'].includes(key.name))) return end();
      if (key.name === 'return' && (!selected || selected.size)) return finish(selected ? [...selected].sort((a, b) => a - b) : cursor);
      if (key.name === 'up') cursor = (cursor + labels.length - 1) % labels.length;
      if (key.name === 'down') cursor = (cursor + 1) % labels.length;
      if (selected) {
        const toggle = i => selected.has(i) ? selected.delete(i) : selected.add(i);
        if (key.name === 'space') toggle(cursor);
        if (key.name === 'a') labels.forEach((_, i) => selected.add(i));
        if (key.name === 'i') labels.forEach((_, i) => toggle(i));
      }
      draw();
    }
    emitKeypressEvents(stdin);
    stdin.setRawMode(true);
    stdin.on('keypress', keypress);
    stdin.once('end', end);
    stdin.resume();
    draw();
  });
}

module.exports = { Cancelled, input, menu };
