'use strict';

const { emitKeypressEvents, moveCursor, cursorTo, clearScreenDown } = require('node:readline');

const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
const segments = text => Array.from(segmenter.segment(text), item => item.segment);
const stripAnsi = text => String(text).replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '');
const clean = text => stripAnsi(text).replace(/[\x00-\x1f\x7f-\x9f]/g, '');
const styles = { brand: '1;36', active: '1;36', success: '32', warning: '33', error: '31', muted: '2', text: '0' };
const unicode = { brand: '◢', active: '◆', working: '◇', success: '✓', error: '✗', cancel: '◇', pipe: '│', end: '└', focus: '›', ellipsis: '…' };
const asciiSymbols = { brand: '>', active: '*', working: '~', success: '+', error: 'x', cancel: '-', pipe: '|', end: '+', focus: '>', ellipsis: '...' };

class Cancelled extends Error {
  constructor(signal) {
    super('Installation cancelled');
    this.exitCode = signal === 'SIGTERM' ? 143 : 130;
  }
}

function graphemeWidth(value) {
  if (/^[\p{Mark}\p{Default_Ignorable_Code_Point}]+$/u.test(value)) return 0;
  if (/\p{Emoji_Presentation}|\uFE0F|\u200D|\u20E3/u.test(value)) return 2;
  const code = value.codePointAt(0);
  // East Asian wide/fullwidth ranges. Combining sequences occupy one grapheme.
  return code >= 0x1100 && (code <= 0x115f || code === 0x2329 || code === 0x232a ||
    (code >= 0x2e80 && code <= 0xa4cf && code !== 0x303f) ||
    (code >= 0xac00 && code <= 0xd7a3) || (code >= 0xf900 && code <= 0xfaff) ||
    (code >= 0xfe10 && code <= 0xfe19) || (code >= 0xfe30 && code <= 0xfe6f) ||
    (code >= 0xff00 && code <= 0xff60) || (code >= 0xffe0 && code <= 0xffe6) ||
    (code >= 0x1b000 && code <= 0x1b2ff) || (code >= 0x1f200 && code <= 0x1f251) ||
    (code >= 0x20000 && code <= 0x3fffd)) ? 2 : 1;
}

function displayWidth(text) {
  return segments(clean(text)).reduce((width, part) => width + graphemeWidth(part), 0);
}

function wrap(text, columns) {
  const result = [];
  let line = '';
  let width = 0;
  for (const part of segments(clean(text))) {
    const size = graphemeWidth(part);
    if (width + size > columns && line) {
      const boundary = line.lastIndexOf(' ');
      if (boundary > 0 && boundary < line.length - 1) {
        result.push(line.slice(0, boundary + 1));
        line = line.slice(boundary + 1);
        width = displayWidth(line);
      } else {
        result.push(line);
        line = '';
        width = 0;
      }
    }
    line += part;
    width += size;
  }
  result.push(line);
  return result;
}

function truncate(text, columns, ellipsis = '…') {
  if (displayWidth(text) <= columns) return clean(text);
  let result = '';
  for (const part of segments(clean(text))) {
    if (displayWidth(result + part + ellipsis) > columns) break;
    result += part;
  }
  return result + ellipsis;
}

function pad(text, width) {
  return clean(text) + ' '.repeat(Math.max(0, width - displayWidth(text)));
}

function renderFrame(view, { columns = 80, rows = 24, color = false, ascii = false } = {}) {
  const s = ascii ? asciiSymbols : unicode;
  const width = Math.max(8, Math.min(76, columns - 1));
  const height = view.final ? Infinity : Math.max(2, rows - 2);
  const paint = (kind, text) => color ? '\x1b[' + styles[kind || 'text'] + 'm' + text + '\x1b[0m' : text;
  const connector = paint('muted', '  ' + s.pipe);
  const row = (marker, text, kind = 'text', markerKind = kind) => wrap(text, Math.max(2, width - 5)).map((part, i) =>
    paint(i ? 'muted' : markerKind, '  ' + (i ? s.pipe : marker)) + '  ' + paint(kind, part));
  const detail = (text, kind) => row(s.pipe, text, kind);
  const footer = [];
  for (let hint of view.help || []) {
    if (ascii) hint = hint.replace('↑↓', 'Up/Down');
    let line = '';
    for (const action of hint.split(/ {3,}/)) {
      if (line && displayWidth(line + '   ' + action) > width - 5) {
        footer.push(...detail(line, 'muted'));
        line = '';
      }
      line += (line ? '   ' : '') + action;
    }
    footer.push(...detail(line, 'muted'));
  }
  if (footer.length) footer[footer.length - 1] = footer.at(-1).replace(s.pipe, s.end);
  const compact = rows < 30 || columns < 60;
  const header = [paint('brand', '  ' + s.brand + ' yhostack') + paint('muted', '  v' + clean(view.version)), connector];
  if (!view.final && (columns < 24 || rows < 14)) {
    return { lines: [truncate('yhostack', width), ...wrap(view.tooSmall || 'Enlarge terminal', width).slice(0, height - 2),
      truncate('Esc / Ctrl+C', width)], cursor: null, tooSmall: true };
  }
  if (view.status === 'cancel') return { lines: [...header, ...row(s.end, view.title, 'muted')], cursor: null };
  const history = [];
  for (const item of view.completed || []) {
    history.push(...row(s.success, pad(item.label, columns < 60 ? 8 : 10) + '  ' + item.value, 'text', 'success'));
    if (!compact) history.push(connector);
  }
  const marker = s[view.status || 'active'];
  const kind = { working: 'active', cancel: 'muted' }[view.status] || view.status || 'active';
  const body = row(marker, view.title || '', kind);
  if (!compact) body.push(connector);
  const fields = view.fields || [];
  const labelWidth = Math.min(12, Math.max(0, ...fields.map(field => displayWidth(field.label))));
  for (const field of fields) body.push(...detail(pad(field.label, labelWidth) + '  ' + field.value));
  for (const item of view.details || []) body.push(...detail(typeof item === 'string' ? item : item.text, item.kind));
  let cursor = null;
  let questionStart = null;
  if (view.input) {
    const parts = segments(view.input.value);
    const position = view.input.position;
    const room = width - 7;
    let start = position;
    while (start > 0 && displayWidth(parts.slice(start - 1, position).join('')) < room - 4) start--;
    const before = (start ? s.ellipsis : '') + parts.slice(start, position).join('');
    const visible = truncate((start ? s.ellipsis : '') + parts.slice(start).join(''), room, s.ellipsis);
    cursor = { row: body.length, col: 7 + displayWidth(before) };
    body.push('  ' + paint('muted', s.pipe) + '  ' + paint('active', s.focus) + ' ' + visible);
  }
  if (view.items) {
    questionStart = body.length;
    view.items.forEach((item, index) => {
      const focus = index === view.focus;
      const check = view.multiple ? '[' + (view.checked.includes(index) ? s.success : ' ') + ']' : (index === view.focus ? (ascii ? '(*)' : '●') : (ascii ? '( )' : '○'));
      const prefix = (focus ? s.focus : ' ') + ' ' + check + ' ';
      const available = width - 5 - displayWidth(prefix);
      const label = clean(item.label);
      const meta = clean(item.meta || '');
      const gap = available - displayWidth(label) - displayWidth(meta);
      const text = prefix + (meta && gap >= 2 ? label + ' '.repeat(gap) + meta : label);
      const rendered = detail(text, focus ? 'active' : view.multiple && view.checked.includes(index) ? 'success' : 'text');
      if (meta && gap >= 2) rendered[0] = rendered[0].replace(meta, paint('muted', meta));
      body.push(...rendered);
      if (meta && gap < 2) body.push(...detail(' '.repeat(displayWidth(prefix)) + meta, 'muted'));
    });
  }
  if (view.error) body.push(...detail(view.error, 'error'));
  if (!compact && footer.length) body.push(connector);
  // The current question and its controls take precedence over completed steps.
  if (header.length + history.length + body.length + footer.length > height) history.length = 0;
  const bodyRoom = Math.max(1, height - header.length - history.length - footer.length);
  if (questionStart !== null && body.length > bodyRoom && body.length - questionStart <= bodyRoom - 2) {
    const keep = bodyRoom - (body.length - questionStart) - 1;
    body.splice(keep, questionStart - keep, detail(s.ellipsis, 'muted')[0]);
  }
  if (body.length > bodyRoom) {
    const start = cursor ? Math.max(0, cursor.row - bodyRoom + 2) : 0;
    body.splice(0, start);
    if (cursor) cursor.row -= start;
    body.splice(bodyRoom);
    if (!cursor) body[body.length - 1] = detail(s.ellipsis, 'muted')[0];
  }
  if (cursor) cursor.row += header.length + history.length;
  return { lines: [...header, ...history, ...body, ...footer].slice(0, height), cursor };
}

class Wizard {
  constructor({ version, locale, input = process.stdin, output = process.stdout, env = process.env }) {
    this.version = version;
    this.locale = locale;
    this.inputStream = input;
    this.output = output;
    this.color = env.NO_COLOR === undefined && env.FORCE_COLOR !== '0';
    this.ascii = env.YHOSTACK_ASCII === '1';
    this.completed = [];
    this.lines = [];
    this.cursorRow = 0;
    this.cursorCol = 0;
    this.lastColumns = output.columns || 80;
    this.resize = () => this.draw();
    output.on('resize', this.resize);
  }

  draw() {
    if (!this.view) return;
    const columns = this.output.columns || 80;
    const rows = this.output.rows || 24;
    const frame = renderFrame({ version: this.version, completed: this.completed, ...this.view,
      tooSmall: this.locale.t('请扩大终端窗口', 'Enlarge terminal') }, { columns, rows, color: this.color, ascii: this.ascii });
    this.tooSmall = !!frame.tooSmall;
    if (this.lines.length) {
      // A resize can reflow physical rows before Node receives the event.
      let above = this.cursorRow;
      if (columns !== this.lastColumns) {
        above = this.lines.slice(0, this.cursorRow).reduce((count, line) => count + Math.max(1, Math.ceil(displayWidth(line) / columns)), 0);
        above += Math.floor(this.cursorCol / columns);
      }
      cursorTo(this.output, 0);
      moveCursor(this.output, 0, -Math.min(above, rows - 1));
      clearScreenDown(this.output);
    }
    this.output.write('\x1b[?25l' + frame.lines.join('\n') + '\n');
    this.cursorRow = frame.lines.length;
    this.cursorCol = 0;
    if (frame.cursor) {
      moveCursor(this.output, 0, frame.cursor.row - frame.lines.length);
      cursorTo(this.output, frame.cursor.col);
      this.output.write('\x1b[?25h');
      this.cursorRow = frame.cursor.row;
      this.cursorCol = frame.cursor.col;
    }
    this.lines = frame.lines;
    this.lastColumns = columns;
  }

  show(view) {
    this.view = view;
    this.draw();
  }

  complete(label, value) {
    this.completed.push({ label, value });
  }

  ask(view, handle) {
    const input = this.inputStream;
    const raw = input.isRaw;
    const flowing = input.readableFlowing;
    return new Promise((resolve, reject) => {
      let finished = false;
      const finish = (error, value) => {
        if (finished) return;
        finished = true;
        input.removeListener('keypress', keypress);
        input.removeListener('end', end);
        input.removeListener('error', failed);
        process.removeListener('SIGTERM', terminate);
        process.removeListener('SIGINT', interrupt);
        input.setRawMode(!!raw);
        if (flowing !== true) input.pause();
        this.output.write('\x1b[?25h');
        if (error) reject(error);
        else resolve(value);
      };
      const end = () => finish(new Cancelled());
      const failed = error => finish(error);
      const terminate = () => finish(new Cancelled('SIGTERM'));
      const interrupt = () => finish(new Cancelled('SIGINT'));
      const keypress = (text, key = {}) => {
        try {
          if (key.name === 'escape' || (key.ctrl && ['c', 'd'].includes(key.name))) return end();
          if (this.tooSmall) return;
          const result = handle(text, key, view);
          if (result) return finish(null, result.value);
          this.draw();
        } catch (error) { finish(error); }
      };
      try {
        emitKeypressEvents(input);
        input.setRawMode(true);
        input.on('keypress', keypress);
        input.once('end', end);
        input.once('error', failed);
        process.once('SIGTERM', terminate);
        process.once('SIGINT', interrupt);
        input.resume();
        this.show(view);
      } catch (error) { finish(error); }
    });
  }

  menu(title, items, { checked, fields, details, help, empty, initial = 0 } = {}) {
    const multiple = !!checked;
    const view = { title: title + (multiple ? '  ' + this.locale.t('已选 ', 'Selected ') + checked.length + '/' + items.length : ''),
      items, focus: initial, multiple, checked: checked ? [...checked] : [], fields, details, help };
    return this.ask(view, (_, key) => {
      if (key.name === 'return') {
        if (view.multiple && !view.checked.length) { view.error = empty; return; }
        return { value: view.multiple ? view.checked.sort((a, b) => a - b) : view.focus };
      }
      if (key.name === 'up') view.focus = (view.focus + items.length - 1) % items.length;
      if (key.name === 'down') view.focus = (view.focus + 1) % items.length;
      if (view.multiple) {
        const selected = new Set(view.checked);
        if (key.name === 'space') selected.has(view.focus) ? selected.delete(view.focus) : selected.add(view.focus);
        if (key.name === 'a') items.forEach((_, i) => selected.add(i));
        if (key.name === 'i') items.forEach((_, i) => selected.has(i) ? selected.delete(i) : selected.add(i));
        view.checked = [...selected];
        if (selected.size) view.error = null;
        view.title = title + '  ' + this.locale.t('已选 ', 'Selected ') + selected.size + '/' + items.length;
      }
    });
  }

  input(title, suggestion, { valid, invalid, help }) {
    const view = { title, input: { value: suggestion || '', position: segments(suggestion || '').length }, help };
    return this.ask(view, (text, key) => {
      const field = view.input;
      const parts = segments(field.value);
      if (key.name === 'return') {
        const value = field.value.trim();
        if (valid(value)) return { value };
        view.error = invalid;
        return;
      }
      if (key.name === 'left') field.position = Math.max(0, field.position - 1);
      else if (key.name === 'right') field.position = Math.min(parts.length, field.position + 1);
      else if (key.name === 'home' || (key.ctrl && key.name === 'a')) field.position = 0;
      else if (key.name === 'end' || (key.ctrl && key.name === 'e')) field.position = parts.length;
      else if (key.name === 'backspace' && field.position) parts.splice(--field.position, 1);
      else if (key.name === 'delete') parts.splice(field.position, 1);
      else if (key.ctrl && key.name === 'u') { parts.splice(0, field.position); field.position = 0; }
      else if (key.ctrl && key.name === 'k') parts.splice(field.position);
      else if (key.ctrl && key.name === 'w') {
        const before = parts.slice(0, field.position).join('').replace(/\s*\S+\s*$/u, '');
        parts.splice(0, field.position, ...segments(before));
        field.position = segments(before).length;
      } else if (text && !key.ctrl && !key.meta && clean(text)) {
        const prefix = parts.slice(0, field.position).join('') + clean(text);
        field.value = prefix + parts.slice(field.position).join('');
        field.position = segments(prefix).length;
        view.error = null;
        return;
      }
      field.value = parts.join('');
      view.error = null;
    });
  }

  close() {
    this.output.removeListener('resize', this.resize);
    if (this.lines.length) {
      moveCursor(this.output, 0, this.lines.length - this.cursorRow);
      cursorTo(this.output, 0);
      this.output.write('\x1b[?25h');
    }
    this.lines = [];
  }
}

module.exports = { Wizard, Cancelled, displayWidth, wrap, renderFrame };
