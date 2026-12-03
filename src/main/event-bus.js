// One way in for every event the pet reacts to. Sources (Claude hooks, file watchers,
// the idle and app monitors) emit here; "Pause reactions" stops all of them except the
// tray's test reactions and the battery (a low battery beats everything, even a pause).
//
// A test app reaction (an 'app' event from the tray's "Test reactions") holds for
// TEST_APP_HOLD_MS: closing the tray menu hands focus back to the previous window, and
// the real foreground-app monitor would otherwise replace the fake app at once. During
// the hold, real 'app' events (source 'apps') are not delivered. The bus always
// remembers the latest real 'app' event, whether it was delivered, held or dropped by a
// pause (the monitor only reports when the foreground window changes, so that is the
// window in front now). When the hold ends it delivers that one, unless paused, so the
// pet goes back to matching the real foreground window even when focus never changed
// during the hold. With no real app ever seen (off Windows, or the monitor is off) it
// delivers nothing. Only 'app' events are held; everything else passes as usual.
// Pausing cancels the hold (the pause's reset calms the pet anyway) but keeps the
// remembered app, which is harmless: it is only ever replayed at the end of a later
// hold, where it is still the window in front. Unpausing starts nothing.
// Pure apart from the injected timer functions, so it can be unit tested.

/** How long a test app reaction keeps the real foreground app from replacing it. */
export const TEST_APP_HOLD_MS = 10_000;

/**
 * @param {(event: object) => void} deliver  Sends an engine event to the pet.
 * @param {{ setTimer?: Function, clearTimer?: Function, testHoldMs?: number }} [options]
 */
export function createEventBus(deliver, { setTimer = setTimeout, clearTimer = clearTimeout, testHoldMs = TEST_APP_HOLD_MS } = {}) {
  let paused = false;
  let holdTimer = null;
  /** The latest real 'app' event (source 'apps'), replayed when a hold ends. */
  let lastRealApp = null;

  function cancelHold() {
    if (holdTimer !== null) clearTimer(holdTimer);
    holdTimer = null;
  }

  function endHold() {
    holdTimer = null;
    // A real app event is a non-test source, so a pause drops it like any other.
    if (lastRealApp && !paused) deliver(lastRealApp);
  }

  function startHold() {
    cancelHold();
    holdTimer = setTimer(endHold, testHoldMs);
    // Don't let the hold keep the process alive at quit.
    if (typeof holdTimer?.unref === 'function') holdTimer.unref();
  }

  return {
    /**
     * @param {{ source?: string }} [options]  'test' and 'battery' events get through while paused.
     * @returns {boolean}  false when a pause dropped the event. A real 'app' event held
     *   during a test hold counts as accepted (true): the latest one is delivered when
     *   the hold ends, unless a pause is on then.
     */
    emit(event, { source = 'app' } = {}) {
      if (event?.type === 'app' && source === 'apps') lastRealApp = event;
      if (paused && source !== 'test' && source !== 'battery') return false;
      if (event?.type === 'app') {
        if (source === 'test') {
          deliver(event);
          startHold();
          return true;
        }
        if (source === 'apps' && holdTimer !== null) return true;
      }
      deliver(event);
      return true;
    },
    setPaused(next) {
      if (next === paused) return;
      paused = next;
      // Calm the pet straight away rather than leaving it mid-reaction.
      if (paused) {
        cancelHold();
        deliver({ type: 'reset' });
      }
    },
    get paused() {
      return paused;
    },
    /** True while a test app reaction is holding off the real foreground app. */
    get holding() {
      return holdTimer !== null;
    },
    /** Stops the hold timer (at quit). Nothing is replayed. */
    dispose() {
      cancelHold();
    },
  };
}
