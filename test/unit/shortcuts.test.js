import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseShortcut, shortcutFromKeyEvent, DEFAULT_TOGGLE_SHORTCUT } from '../../src/core/shortcuts.js';

const ok = (text) => parseShortcut(text).shortcut;
const error = (text) => parseShortcut(text).error;

test('the default shortcut is valid and already in the standard form', () => {
  assert.equal(ok(DEFAULT_TOGGLE_SHORTCUT), DEFAULT_TOGGLE_SHORTCUT);
});

test('shortcuts are written one standard way, whatever the spelling or order of modifiers', () => {
  assert.equal(ok('ctrl+alt+p'), 'Ctrl+Alt+P');
  assert.equal(ok('Alt+Control+P'), 'Ctrl+Alt+P');
  assert.equal(ok(' Shift + Ctrl + f5 '), 'Ctrl+Shift+F5');
  assert.equal(ok('CmdOrCtrl+Shift+H'), 'CommandOrControl+Shift+H');
  assert.equal(ok('Meta+Alt+Space'), 'Alt+Super+Space');
  assert.equal(ok('Option+Shift+Esc'), 'Alt+Shift+Escape');
  assert.equal(ok('Ctrl+Alt+Return'), 'Ctrl+Alt+Enter');
  assert.equal(ok('Ctrl+Alt+Plus'), 'Ctrl+Alt+Plus');
  assert.equal(ok('Ctrl+Alt++'), 'Ctrl+Alt+Plus');
  assert.equal(ok('Ctrl+Alt+/'), 'Ctrl+Alt+/');
  assert.equal(ok('Ctrl+Alt+F24'), 'Ctrl+Alt+F24');
  assert.equal(ok('Ctrl+Ctrl+Alt+P'), 'Ctrl+Alt+P', 'a repeated modifier counts once');
});

test('any two modifiers do, as long as one is Ctrl, Alt or the Windows key', () => {
  assert.equal(ok('Ctrl+Shift+K'), 'Ctrl+Shift+K');
  assert.equal(ok('Alt+Shift+X'), 'Alt+Shift+X');
  assert.equal(ok('Super+Alt+P'), 'Alt+Super+P');
  assert.equal(ok('Ctrl+Super+F5'), 'Ctrl+Super+F5');
  assert.equal(ok('Ctrl+Alt+Shift+C'), 'Ctrl+Alt+Shift+C', 'three modifiers make even C safe');
});

const ONE_MODIFIER = /needs two of Ctrl, Alt, Shift or the Windows key \(like Ctrl\+Alt\+P\)/;

test('one modifier is refused: it would take shortcuts like copy, paste or close from every app', () => {
  for (const text of ['Ctrl+C', 'Ctrl+V', 'Ctrl+X', 'Ctrl+Z', 'Alt+F4', 'Alt+Tab', 'Super+P', 'Super+L',
    'ctrl+c', 'CmdOrCtrl+C', 'Command+L', 'AltGr+E', 'Shift+X']) {
    assert.match(error(text), ONE_MODIFIER, text);
  }
  assert.match(error('Ctrl+CmdOrCtrl+C'), ONE_MODIFIER, 'CommandOrControl is Ctrl on Windows: still one');
  assert.match(error('Super+Command+L'), ONE_MODIFIER, 'Command is the Windows key on Windows: still one');
  assert.match(error('Shift+Shift+X'), ONE_MODIFIER, 'a repeated modifier counts once');
});

test('two-modifier shortcuts Windows or other apps already use are refused, however they are written', () => {
  const TAKEN = /already used by Windows or by other apps/;
  for (const text of ['Ctrl+Shift+Escape', 'shift+ctrl+esc', 'Ctrl+Alt+Delete', 'Alt+Control+delete',
    'Ctrl+Shift+C', 'Ctrl+Shift+V', 'Ctrl+Shift+T', 'Ctrl+Shift+N', 'Ctrl+Shift+I', 'ctrl+shift+i',
    'CmdOrCtrl+Shift+V', 'CommandOrControl+Shift+N', 'Ctrl+CmdOrCtrl+Shift+C']) {
    assert.match(error(text), TAKEN, text);
  }
});

test('shortcuts that would get in the way of typing, or that make no sense, are refused', () => {
  assert.match(error('P'), ONE_MODIFIER);
  assert.match(error('Shift+P'), ONE_MODIFIER);
  assert.match(error('Ctrl+Alt'), /needs a key/);
  assert.match(error('Ctrl+P+Q'), /only have one key/);
  assert.match(error('P+Ctrl'), /modifiers .* before the key/);
  assert.match(error('Ctrl+Alt+Banana'), /doesn't know: "Banana"/);
  assert.match(error('Ctrl+Alt+F25'), /doesn't know/);
  assert.match(error('Ctrl++P'), /isn't a shortcut like/);
  assert.match(error(''), /is empty/);
  assert.match(error('   '), /is empty/);
  assert.match(error(42), /is empty/);
  assert.match(error(null), /is empty/);
  assert.match(error(`Ctrl+Alt+${'A'.repeat(200)}`), /too long/);
});

const press = (code, mods = {}) => shortcutFromKeyEvent({
  code, ctrlKey: false, altKey: false, shiftKey: false, metaKey: false, ...mods,
});

test('a key press becomes a shortcut, using the physical key', () => {
  assert.deepEqual(press('KeyP', { ctrlKey: true, altKey: true }), { shortcut: 'Ctrl+Alt+P' });
  assert.deepEqual(press('Digit1', { ctrlKey: true, shiftKey: true }), { shortcut: 'Ctrl+Shift+1' },
    'Shift+1 stays "1", not "!"');
  assert.deepEqual(press('Numpad7', { altKey: true, shiftKey: true }), { shortcut: 'Alt+Shift+7' });
  assert.deepEqual(press('F9', { metaKey: true, altKey: true }), { shortcut: 'Alt+Super+F9' });
  assert.deepEqual(press('Slash', { ctrlKey: true, altKey: true }), { shortcut: 'Ctrl+Alt+/' });
  assert.deepEqual(press('ArrowUp', { ctrlKey: true, altKey: true }), { shortcut: 'Ctrl+Alt+Up' });
  assert.deepEqual(press('Space', { ctrlKey: true, altKey: true }), { shortcut: 'Ctrl+Alt+Space' });
});

test('modifiers on their own give nothing yet; unsafe or unknown presses are refused', () => {
  for (const code of ['ControlLeft', 'AltRight', 'ShiftLeft', 'MetaLeft', 'CapsLock', 'Fn', '']) {
    assert.equal(press(code, { ctrlKey: true }), null, code);
  }
  assert.match(press('KeyP').error, ONE_MODIFIER);
  assert.match(press('KeyP', { shiftKey: true }).error, ONE_MODIFIER);
  assert.match(press('KeyC', { ctrlKey: true }).error, ONE_MODIFIER, 'pressing Ctrl+C never takes copy');
  assert.match(press('KeyV', { ctrlKey: true }).error, ONE_MODIFIER);
  assert.match(press('F4', { altKey: true }).error, ONE_MODIFIER);
  assert.match(press('KeyC', { ctrlKey: true, shiftKey: true }).error, /already used by Windows or by other apps/);
  assert.match(press('Escape', { ctrlKey: true, shiftKey: true }).error, /already used by Windows or by other apps/);
});
