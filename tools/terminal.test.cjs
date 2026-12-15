'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { PassThrough } = require('node:stream');
const { EventEmitter } = require('node:events');
const { Wizard, Cancelled, renderFrame, displayWidth, wrap } = require('./terminal.cjs');

function terminal(t, env = {}) {
  const input = new PassThrough();
  input.isTTY = true;
  input.isRaw = false;
  input.setRawMode = value => { input.isRaw = value; };
  const output = new EventEmitter();
  output.columns = 80;
  output.rows = 24;
  output.chunks = [];
  output.write = chunk => { output.chunks.push(String(chunk)); return true; };
  const locale = { t: (zh, en) => zh };
  const ui = new Wizard({ version: '0.2.0', locale, input, output, env });
  const key = (name, text, extra = {}) => input.emit('keypress', text, { name, ...extra });
  t.after(() => { ui.close(); input.destroy(); });
  return { ui, input, output, key };
}

function platformView(english = false) {
  return { version: '0.2.0', completed: [{ label: english ? 'Language' : '语言', value: english ? 'English' : '简体中文' },
    { label: english ? 'Developer' : '开发者', value: 'yhoops' }], title: english ? 'Choose platforms  Selected 3/4' : '选择平台  已选 3/4',
    items: ['Claude Code', 'Codex', 'Oh My Pi', 'Pi'].map(label => ({ label, meta: english ? 'Detected' : '已检测' })),
    multiple: true, checked: [0, 1, 3], focus: 2,
    help: english ? ['↑↓ Move   Space Toggle   A All   I Invert', 'Enter Confirm   Esc Cancel'] : ['↑↓ 移动   Space 选择   A 全选   I 反选', 'Enter 确认   Esc 取消'] };
}

test('display columns cover Chinese, combining characters, emoji, flags and ANSI', () => {
  assert.equal(displayWidth('开发者'), 6);
  assert.equal(displayWidth('e\u0301'), 1);
  assert.equal(displayWidth('👩🏽‍💻'), 2);
  assert.equal(displayWidth('🇨🇳'), 2);
  assert.equal(displayWidth('\x1b[36m中文\x1b[0m'), 4);
  assert.deepEqual(wrap('中e\u0301👩🏽‍💻文', 3), ['中e\u0301', '👩🏽‍💻', '文']);
});

test('platform frames fit Chinese and English at 40, 60, 80 and 120 columns', () => {
  for (const english of [false, true]) for (const columns of [40, 60, 80, 120]) for (const color of [false, true]) {
    const { lines } = renderFrame(platformView(english), { columns, rows: 24, color });
    for (const line of lines) assert.ok(displayWidth(line) < columns, line);
    assert.ok(lines.length <= 22);
    assert.ok(lines.some(line => line.includes('Oh My Pi')));
    assert.ok(lines.some(line => line.includes('Enter')));
    assert.equal(lines.filter(line => line.includes('yhostack')).length, 1);
  }
});

test('fixed 60-column platform frame preserves hierarchy and focus', () => {
  const { lines } = renderFrame(platformView(), { columns: 60 });
  assert.equal(lines.join('\n'), [
    '  ◢ yhostack  v0.2.0', '  │', '  ✓  语言        简体中文', '  ✓  开发者      yhoops',
    '  ◆  选择平台  已选 3/4',
    '  │    [✓] Claude Code                               已检测',
    '  │    [✓] Codex                                     已检测',
    '  │  › [ ] Oh My Pi                                  已检测',
    '  │    [✓] Pi                                        已检测',
    '  │  ↑↓ 移动   Space 选择   A 全选   I 反选',
    '  └  Enter 确认   Esc 取消',
  ].join('\n'));
});

test('long paths wrap without losing characters and too-small terminals explain recovery', () => {
  const value = 'C:/项目/' + '很长的项目路径/'.repeat(5);
  const frame = renderFrame({ version: '0.2.0', title: '确认安装', final: true, fields: [{ label: '路径', value }] }, { columns: 40 });
  assert.ok(frame.lines.every(line => displayWidth(line) < 40));
  const text = frame.lines.slice(3).map(line => line.slice(5)).join('').replace(/^路径\s+/, '');
  assert.equal(text, value);
  const small = renderFrame(platformView(), { columns: 20, rows: 8 });
  assert.ok(small.lines.join(' ').includes('Enlarge terminal'));
});

test('long Unicode input keeps the insertion cursor inside its viewport', () => {
  for (const columns of [40, 60, 80]) for (const ascii of [false, true]) {
    const frame = renderFrame({ version: '0.2.0', title: '开发者名称', input: { value: '开发者'.repeat(25), position: 70 } }, { columns, ascii });
    assert.ok(frame.cursor.col < columns);
    assert.ok(frame.lines.every(line => displayWidth(line) < columns));
  }
});

test('multi-select wraps, toggles, selects all, inverts and rejects empty Enter', async t => {
  const { ui, key, input, output } = terminal(t);
  const promise = ui.menu('选择平台', [{ label: 'Claude' }, { label: 'Codex' }, { label: 'Pi' }], { checked: [], empty: '请至少选择一个平台' });
  key('return');
  assert.equal(ui.view.error, '请至少选择一个平台');
  key('up'); assert.equal(ui.view.focus, 2);
  key('space'); assert.deepEqual(ui.view.checked, [2]);
  key('a'); assert.equal(ui.view.checked.length, 3);
  key('i'); assert.equal(ui.view.checked.length, 0);
  key('down'); key('space'); key('return');
  assert.deepEqual(await promise, [0]);
  assert.equal(input.isRaw, false);
  assert.equal(input.listenerCount('keypress'), 0);
  ui.close();
  assert.equal(output.listenerCount('resize'), 0);
  assert.ok(output.chunks.at(-1).endsWith('\x1b[?25h'));
});

test('editable suggestions preserve invalid input and edit graphemes', async t => {
  const { ui, key } = terminal(t);
  const promise = ui.input('开发者名称', '开发者e\u0301', { valid: value => value === '开发者甲', invalid: '名称无效' });
  key('return');
  assert.equal(ui.view.input.value, '开发者e\u0301');
  assert.equal(ui.view.error, '名称无效');
  key('backspace'); key('甲', '甲'); key('return');
  assert.equal(await promise, '开发者甲');
});

for (const event of ['escape', 'ctrl+c', 'end', 'error', 'SIGTERM']) {
  test('restores terminal after ' + event, async t => {
    const { ui, key, input, output } = terminal(t);
    const signalCount = process.listenerCount('SIGTERM');
    const promise = ui.menu('Language', [{ label: 'English' }]);
    if (event === 'escape') key('escape');
    if (event === 'ctrl+c') key('c', '', { ctrl: true });
    if (event === 'end') input.emit('end');
    if (event === 'error') input.emit('error', new Error('test failure'));
    if (event === 'SIGTERM') process.emit('SIGTERM');
    await assert.rejects(promise, event === 'error' ? /test failure/ : Cancelled);
    ui.close();
    assert.equal(input.isRaw, false);
    assert.equal(input.listenerCount('keypress'), 0);
    assert.equal(process.listenerCount('SIGTERM'), signalCount);
    assert.equal(output.listenerCount('resize'), 0);
    assert.ok(output.chunks.at(-1).endsWith('\x1b[?25h'));
  });
}

test('resize redraws the question, retaining focus and selection', async t => {
  const { ui, output, key } = terminal(t, { NO_COLOR: '' });
  const promise = ui.menu('平台', [{ label: 'Claude' }, { label: 'Codex' }], { checked: [0] });
  key('down');
  output.columns = 40;
  output.emit('resize');
  assert.equal(ui.view.focus, 1);
  assert.deepEqual(ui.view.checked, [0]);
  assert.ok(ui.lines.every(line => displayWidth(line) < 40));
  assert.ok(!output.chunks.join('').match(/\x1b\[[\d;]*m/));
  key('return');
  await promise;
});

test('ASCII fallback changes structural symbols and retains choice state', async t => {
  const { ui, output, key } = terminal(t, { NO_COLOR: '1', YHOSTACK_ASCII: '1' });
  const promise = ui.menu('Platforms', [{ label: 'Codex' }], { checked: [0] });
  assert.ok(ui.lines.join('\n').includes('[+]'));
  assert.doesNotMatch(output.chunks.join(''), /◢|◆|│|✓|\x1b\[[\d;]*m/);
  key('return');
  assert.deepEqual(await promise, [0]);
});


test('a long project path keeps the confirmation controls visible', () => {
  const frame = renderFrame({ version: '0.2.0', title: '确认安装',
    fields: [{ label: '项目目录', value: 'C:/' + '很长的路径/'.repeat(100) }],
    items: [{ label: '确认安装' }, { label: '取消' }], focus: 0, help: ['Enter 确认   Esc 取消'] }, { columns: 40, rows: 24 });
  const text = frame.lines.join('\n');
  assert.ok(text.includes('› ● 确认安装'));
  assert.ok(text.includes('○ 取消'));
  assert.ok(text.includes('Enter 确认'));
  assert.ok(frame.lines.length <= 22);
});

test('a tiny terminal waits for resize and still accepts cancellation', async t => {
  const { ui, output, key } = terminal(t);
  output.rows = 8;
  const promise = ui.menu('Language', [{ label: 'English' }]);
  key('return');
  assert.equal(ui.tooSmall, true);
  assert.equal(ui.inputStream.isRaw, true);
  output.rows = 24;
  output.emit('resize');
  assert.equal(ui.tooSmall, false);
  key('return');
  assert.equal(await promise, 0);
});

test('completion preserves commands and trust guidance when its receipt scrolls', () => {
  const frame = renderFrame({ version: '0.2.0', title: '安装完成', status: 'success', final: true,
    fields: [{ label: '工作区', value: '.yhostack/workspace/' + '很长的开发者名称'.repeat(10) }],
    details: ['Claude Code · Oh My Pi · Pi', '/yhostack', 'Codex', '$yhostack', 'Codex /hooks 审核并信任'] }, { columns: 40, rows: 24 });
  const text = frame.lines.join('\n');
  assert.ok(text.includes('/yhostack'));
  assert.ok(text.includes('$yhostack'));
  assert.ok(text.includes('/hooks'));
  assert.ok(frame.lines.every(line => displayWidth(line) < 40));
});
