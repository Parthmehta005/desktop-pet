// One way in for every event the pet reacts to. Sources (Claude hooks, file watchers,
// the idle and app monitors) emit here; "Pause reactions" stops all of them except the
// tray's test reactions and the battery (a low battery beats everything, even a pause).
//
// A test app reaction (an 'app' event from the tray's "Test reactions") holds for
// TEST_APP_HOLD_MS: closing the tray menu hands focus back to the previous window, and
// the real foreground-app monitor would otherwise replace the fake app at once. During
// the hold, real 'app' events (source 'apps') are kept aside, only the latest one; when
// the hold ends it is delivered, so the pet goes back to matching the real foreground
// window. Only 'app' events are held; everything else passes as usual. Pausing cancels
// the hold and forgets the kept event (the pause's reset calms the pet anyway), so
// unpausing during what would have been the hold starts nothing: the pet waits for the
// monitor's next report.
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
  let heldApp = null;

  function cancelHold() {
    if (holdTimer !== null) clearTimer(holdTimer);
    holdTimer = null;
    heldApp = null;
  }

  function endHold() {
    const event = heldApp;
    holdTimer = null;
    heldApp = null;
    // A real app event is a non-test source, so a pause drops it like any other.
    if (event && !paused) deliver(event);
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
     * @returns {boolean}  false when a pause dropped the event. A real 'app' event kept
     *   aside during a test hold counts as accepted (true): it is delivered when the hold
     *   ends, unless a newer one replaces it or a pause drops it first.
     */
    emit(event, { source = 'app' } = {}) {
      if (paused && source !== 'test' && source !== 'battery') return false;
      if (event?.type === 'app') {
        if (source === 'test') {
          deliver(event);
          startHold();
          return true;
        }
        if (source === 'apps' && holdTimer !== null) {
          heldApp = event;
          return true;
        }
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
    /** Stops the hold timer (at quit). Nothing kept aside is delivered. */
    dispose() {
      cancelHold();
    },
  };
}
