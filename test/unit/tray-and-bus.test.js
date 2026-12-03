import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEventBus, TEST_APP_HOLD_MS } from '../../src/main/event-bus.js';
import { buildTrayMenu, hooksStatusLabel, TEST_REACTIONS } from '../../src/main/tray-menu.js';
import { PETS } from '../../src/core/pets.js';
import { createEngine } from '../../src/core/engine.js';

test('the event bus delivers events until paused; test reactions always get through', () => {
  const delivered = [];
  const bus = createEventBus((e) => delivered.push(e.type));
  assert.equal(bus.emit({ type: 'commit' }, { source: 'git' }), true);
  bus.setPaused(true);
  assert.deepEqual(delivered, ['commit', 'reset'], 'pausing calms the pet with a reset');
  assert.equal(bus.emit({ type: 'commit' }, { source: 'git' }), false);
  assert.equal(bus.emit({ type: 'pet' }, { source: 'test' }), true);
  assert.equal(bus.emit({ type: 'battery', percent: 5 }, { source: 'battery' }), true, 'a low battery beats a pause');
  bus.setPaused(true);
  assert.deepEqual(delivered, ['commit', 'reset', 'pet', 'battery'], 'pausing twice sends one reset');
  bus.setPaused(false);
  bus.emit({ type: 'commit' });
  assert.deepEqual(delivered, ['commit', 'reset', 'pet', 'battery', 'commit']);
  assert.equal(bus.paused, false);
});

/** A bus with a hand-driven timer: `fire()` runs the pending timer, if any. */
function heldBus() {
  const delivered = [];
  const timers = new Map();
  let nextId = 1;
  const bus = createEventBus((e) => delivered.push(e.type === 'app' ? `app:${e.process}` : e.type), {
    setTimer: (fn, ms) => { const id = nextId++; timers.set(id, { fn, ms }); return id; },
    clearTimer: (id) => timers.delete(id),
  });
  const fire = () => {
    const [[id, { fn }]] = timers;
    timers.delete(id);
    fn();
  };
  return { bus, delivered, timers, fire };
}
const testApp = (process) => [{ type: 'app', process, title: process }, { source: 'test' }];
const realApp = (process) => [{ type: 'app', process, title: process }, { source: 'apps' }];

test('a test app reaction holds off the real foreground app for 10 seconds, then the latest real app takes over', () => {
  assert.equal(TEST_APP_HOLD_MS, 10_000);
  const { bus, delivered, timers, fire } = heldBus();
  assert.equal(bus.emit(...realApp('Code')), true, 'no hold yet: a real app goes straight through');
  assert.equal(bus.holding, false);
  assert.equal(bus.emit(...testApp('Spotify')), true);
  assert.equal(bus.holding, true);
  assert.deepEqual([...timers.values()].map((t) => t.ms), [TEST_APP_HOLD_MS]);
  assert.equal(bus.emit(...realApp('Code')), true, 'held, not dropped');
  assert.equal(bus.emit(...realApp('Explorer')), true);
  assert.deepEqual(delivered, ['app:Code', 'app:Spotify'], 'the fake app stays');
  fire();
  assert.deepEqual(delivered, ['app:Code', 'app:Spotify', 'app:Explorer'], 'only the latest real app is delivered');
  assert.equal(bus.holding, false);
  bus.emit(...realApp('Code'));
  assert.deepEqual(delivered.at(-1), 'app:Code', 'after the hold, real apps go straight through again');
});

test('every app test reaction in the tray holds off the real foreground app', () => {
  const ids = ['music', 'meeting', 'game', 'video', 'fullscreen', 'back-to-work'];
  for (const id of ids) {
    const reaction = TEST_REACTIONS.find((r) => r.id === id);
    assert.ok(reaction.events.every((e) => e.type === 'app'), `${id} sends app events`);
    const { bus, delivered, fire } = heldBus();
    for (const e of reaction.events) bus.emit(e, { source: 'test' });
    bus.emit(...realApp('Explorer'));
    assert.ok(!delivered.includes('app:Explorer'), `${id}: the real app waits`);
    fire();
    assert.equal(delivered.at(-1), 'app:Explorer', `${id}: then takes over`);
  }
  assert.deepEqual(TEST_REACTIONS.filter((r) => r.events.some((e) => e.type === 'app')).map((r) => r.id), ids,
    'no other test reaction sends app events');
});

test('with no real app ever seen, the end of a hold delivers nothing', () => {
  const { bus, delivered, fire } = heldBus();
  bus.emit(...testApp('Spotify'));
  fire();
  assert.deepEqual(delivered, ['app:Spotify']);
  assert.equal(bus.holding, false);
});

test('with no real app during the hold, the last real app from before it comes back at the end', () => {
  // The monitor only reports changes: if focus never moves during the hold, nothing new
  // arrives, and the window already reported is still the one in front.
  const { bus, delivered, fire } = heldBus();
  bus.emit(...realApp('Notepad'));
  bus.emit(...realApp('Code'));
  bus.emit(...testApp('Spotify'));
  fire();
  assert.deepEqual(delivered, ['app:Notepad', 'app:Code', 'app:Spotify', 'app:Code']);
  assert.equal(bus.holding, false);
});

test('a real app reported during a pause is the one replayed after a later hold', () => {
  const { bus, delivered, fire } = heldBus();
  bus.emit(...realApp('Code'));
  bus.setPaused(true);
  assert.equal(bus.emit(...realApp('Explorer')), false, 'dropped, but remembered');
  bus.setPaused(false);
  bus.emit(...testApp('Spotify'));
  fire();
  assert.deepEqual(delivered, ['app:Code', 'reset', 'app:Spotify', 'app:Explorer']);
});

test('a second test app reaction restarts the hold', () => {
  const { bus, delivered, timers, fire } = heldBus();
  bus.emit(...testApp('Spotify'));
  const first = [...timers.keys()];
  bus.emit(...realApp('Code'));
  bus.emit(...testApp('Zoom'));
  assert.equal(timers.size, 1, 'the first timer was cleared');
  assert.notDeepEqual([...timers.keys()], first, 'and a new one started');
  assert.deepEqual(delivered, ['app:Spotify', 'app:Zoom']);
  bus.emit(...realApp('Explorer'));
  fire();
  assert.deepEqual(delivered, ['app:Spotify', 'app:Zoom', 'app:Explorer']);
});

test('only app events are held: everything else passes during a hold', () => {
  const { bus, delivered } = heldBus();
  bus.emit(...testApp('Spotify'));
  bus.emit({ type: 'commit' }, { source: 'git' });
  bus.emit({ type: 'idle-time', seconds: 5 }, { source: 'idle' });
  bus.emit({ type: 'battery', percent: 50 }, { source: 'battery' });
  bus.emit({ type: 'claude', kind: 'working' }, { source: 'claude' });
  assert.deepEqual(delivered, ['app:Spotify', 'commit', 'idle-time', 'battery', 'claude']);
  assert.equal(bus.holding, true);
});

test('pausing cancels the hold; unpausing does not start it again', () => {
  const { bus, delivered, timers } = heldBus();
  bus.emit(...testApp('Spotify'));
  bus.emit(...realApp('Code'));
  bus.setPaused(true);
  assert.equal(bus.holding, false);
  assert.equal(timers.size, 0, 'the timer is cleared');
  assert.equal(bus.emit(...realApp('Explorer')), false, 'paused: dropped as before');
  bus.setPaused(false);
  assert.deepEqual(delivered, ['app:Spotify', 'reset']);
  bus.emit(...realApp('Code'));
  assert.deepEqual(delivered, ['app:Spotify', 'reset', 'app:Code'], 'no hold left after the pause');
});

test('nothing real is replayed if the pet is paused when the hold ends', () => {
  const { bus, delivered, fire } = heldBus();
  bus.emit(...realApp('Notepad'));
  bus.setPaused(true);
  bus.emit(...testApp('Spotify')); // test reactions get through a pause, and hold
  assert.equal(bus.holding, true);
  assert.equal(bus.emit(...realApp('Code')), false, 'a paused real app is dropped, not held');
  fire();
  assert.deepEqual(delivered, ['app:Notepad', 'reset', 'app:Spotify'], 'nothing real reaches a paused pet when the hold ends');
});

test('dispose stops the hold timer without replaying the real app', () => {
  const { bus, delivered, timers } = heldBus();
  bus.emit(...testApp('Spotify'));
  bus.emit(...realApp('Code'));
  bus.dispose();
  assert.equal(timers.size, 0);
  assert.equal(bus.holding, false);
  assert.deepEqual(delivered, ['app:Spotify']);
});

test('the hold timer is unref-ed so it never keeps the process alive', () => {
  let unrefs = 0;
  const bus = createEventBus(() => {}, { setTimer: () => ({ unref: () => { unrefs += 1; } }), clearTimer: () => {} });
  bus.emit(...testApp('Spotify'));
  assert.equal(unrefs, 1);
  // Timers without unref (a browser's numbers) are fine too.
  createEventBus(() => {}, { setTimer: () => 7, clearTimer: () => {} }).emit(...testApp('Spotify'));
});

const T = new Date(2026, 10, 26, 14, 0).getTime();
const EXPECTED = {
  'claude-working': 'working',
  'claude-needs-you': 'alert',
  'claude-done': 'happy',
  'file-edit': 'focused',
  commit: 'celebrating',
  sleep: 'sleeping',
  music: 'vibing',
  game: 'gaming',
  video: 'watching',
  'back-to-work': 'wander',
  pet: 'petted',
};

test('each test reaction produces the mood its label promises', () => {
  for (const r of TEST_REACTIONS) {
    const engine = createEngine();
    let result;
    for (const e of r.events) result = engine.dispatch(e, T);
    if (r.id === 'meeting') assert.equal(result.modifiers.meeting, true, r.id);
    else if (r.id === 'fullscreen') assert.equal(result.modifiers.hidden, true, r.id);
    else if (r.id === 'wake') assert.equal(result.mood, 'wander', r.id);
    else assert.equal(result.mood, EXPECTED[r.id], r.id);
  }
  assert.equal(new Set(TEST_REACTIONS.map((r) => r.id)).size, TEST_REACTIONS.length);
});

test('the tray menu: pet radio list, pause checkbox, test reactions, quit', () => {
  const calls = [];
  const actions = {
    setPet: (id) => calls.push(['setPet', id]),
    setPaused: (p) => calls.push(['setPaused', p]),
    test: (id) => calls.push(['test', id]),
    installHooks: () => calls.push(['installHooks']),
    uninstallHooks: () => calls.push(['uninstallHooks']),
    openSettings: () => calls.push(['openSettings']),
    quit: () => calls.push(['quit']),
    toggleHidden: () => calls.push(['toggleHidden']),
  };
  const menu = buildTrayMenu({ config: { pet: 'bluepanda' }, paused: false, pets: PETS }, actions);
  const byLabel = Object.fromEntries(menu.filter((m) => m.label).map((m) => [m.label, m]));

  const pets = byLabel.Pet.submenu;
  assert.deepEqual(pets.map((p) => p.label), PETS.map((p) => `${p.name} (${p.species})`));
  assert.deepEqual(pets.filter((p) => p.checked).map((p) => p.label), ['Maple (Blue panda)']);
  assert.ok(pets.every((p) => p.type === 'radio'));
  pets[1].click();

  assert.equal(byLabel['Pause reactions'].type, 'checkbox');
  assert.equal(byLabel['Pause reactions'].checked, false);
  byLabel['Pause reactions'].click();

  assert.equal(byLabel['Test reactions'].submenu.length, TEST_REACTIONS.length);
  byLabel['Test reactions'].submenu[0].click();
  byLabel['Install Claude Code hooks'].click();
  byLabel['Remove Claude Code hooks'].click();
  byLabel['Settings...'].click();
  byLabel['Quit Desktop Pet'].click();
  byLabel['Hide pet'].click();

  assert.deepEqual(calls, [
    ['setPet', 'penguin'], ['setPaused', true], ['test', 'claude-working'],
    ['installHooks'], ['uninstallHooks'], ['openSettings'], ['quit'], ['toggleHidden'],
  ]);
  assert.equal(menu[0].label, 'Desktop Pet', 'no version given, just the name');
  assert.equal(buildTrayMenu({ config: { pet: 'cat' }, paused: false, pets: PETS, version: '1.2.3' }, actions)[0].label,
    'Desktop Pet 1.2.3', 'the version shows at the top');
  const hiddenMenu = buildTrayMenu({ config: { pet: 'cat' }, paused: false, pets: PETS, hidden: true }, actions);
  assert.equal(hiddenMenu[1].label, 'Show pet', 'the item says what it will do');
  assert.equal(hiddenMenu[1].accelerator, undefined, 'no shortcut, no hint');
  const withShortcut = buildTrayMenu({ config: { pet: 'cat' }, paused: false, pets: PETS, shortcut: 'Ctrl+Alt+P' }, actions)[1];
  assert.equal(withShortcut.accelerator, 'Ctrl+Alt+P', 'the shortcut is shown as a reminder');
  assert.equal(withShortcut.registerAccelerator, false, 'but the menu does not grab it');
  assert.equal(buildTrayMenu({ config: { pet: 'cat' }, paused: true, pets: PETS }, actions)
    .find((m) => m.label === 'Pause reactions').checked, true);
});

test('the Claude Code part of the tray follows the hook status', () => {
  const menu = (hooks) => {
    const items = buildTrayMenu({ config: { pet: 'cat' }, paused: false, pets: PETS, hooks }, {});
    const by = (label) => items.find((m) => m.label === label);
    return { status: items[3].label, install: by('Install Claude Code hooks').enabled, remove: by('Remove Claude Code hooks').enabled };
  };
  assert.deepEqual(menu({ status: 'not-installed', serverError: null }), { status: 'Claude Code: hooks not installed', install: true, remove: false });
  assert.deepEqual(menu({ status: 'installed', serverError: null }), { status: 'Claude Code: connected', install: false, remove: true });
  assert.deepEqual(menu({ status: 'outdated', serverError: null }), { status: 'Claude Code: hooks out of date', install: true, remove: true });
  assert.deepEqual(menu({ status: 'invalid-settings', serverError: null }), { status: "Claude Code: can't read its settings.json", install: false, remove: false });
  assert.match(hooksStatusLabel({ status: 'installed', serverError: 'Port in use' }), /can't listen/);
});
