// Idle moments: a butterfly, a ball, looking around. They only start while the pet is
// just wandering, and anything else beats them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { harness, SECOND } from './helpers/harness.js';
import { IDLE_MOMENTS, MOODS } from '../../src/core/moods.js';

const moment = (kind) => ({ type: 'idle-moment', kind });

test('each idle moment starts while the pet is wandering, and ends on its own', () => {
  for (const kind of IDLE_MOMENTS) {
    const h = harness();
    h.send(moment(kind));
    assert.equal(h.mood(), kind);
    h.advance(MOODS[kind].durationMs - SECOND);
    assert.equal(h.mood(), kind, `${kind} lasts its time`);
    h.advance(SECOND);
    assert.equal(h.mood(), 'wander');
  }
});

test('an unknown kind is ignored', () => {
  const h = harness();
  for (const kind of ['dance', 'wander', 'working', undefined, 3]) h.send(moment(kind));
  assert.equal(h.mood(), 'wander');
});

test('no idle moment while anything else is going on', () => {
  const busy = {
    greeting: (h) => h.send({ type: 'app-start' }),
    working: (h) => h.claude('PreToolUse', 's1'),
    focused: (h) => h.send({ type: 'file-activity' }),
    vibing: (h) => h.send({ type: 'app', process: 'Spotify' }),
    sleeping: (h) => h.send({ type: 'idle-time', seconds: 3600 }),
    held: (h) => h.send({ type: 'grab' }),
  };
  for (const [mood, setup] of Object.entries(busy)) {
    const h = harness();
    setup(h);
    h.send(moment('ball'));
    assert.equal(h.mood(), mood, `still ${mood}`);
    assert.ok(!('ball' in h.state.timers), `no ball waiting behind ${mood}`);
  }
});

test('no idle moment in a meeting or over a fullscreen app', () => {
  const meeting = harness().send({ type: 'app', process: 'Zoom', title: 'Zoom Meeting' });
  meeting.send(moment('butterfly'));
  assert.equal(meeting.mood(), 'wander');
  const fullscreen = harness().send({ type: 'app', process: 'game', title: 'Game', fullscreen: true });
  fullscreen.send(moment('butterfly'));
  assert.equal(fullscreen.mood(), 'wander');
});

test('anything that comes up during a moment wins at once', () => {
  const h = harness();
  h.send(moment('looking-around'));
  h.claude('PreToolUse', 's1');
  assert.equal(h.mood(), 'working');
  const petted = harness().send(moment('ball')).send({ type: 'pet' });
  assert.equal(petted.mood(), 'petted');
});

test('with idle moments turned off none start, and turning them off ends one under way', () => {
  const off = harness({ idleMoments: false });
  off.send(moment('ball'));
  assert.equal(off.mood(), 'wander');
  const h = harness();
  h.send(moment('butterfly'));
  assert.equal(h.mood(), 'butterfly');
  h.send({ type: 'config', config: { idleMoments: false } });
  assert.equal(h.mood(), 'wander');
  h.send({ type: 'config', config: { idleMoments: true } }).send(moment('ball'));
  assert.equal(h.mood(), 'ball', 'and back on again');
});
