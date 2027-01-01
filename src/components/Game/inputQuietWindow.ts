/**
 * THR-2197 — what counts as the player's hand being busy, for the quiet window that
 * holds arrivals (`INTERRUPT_QUIET_AFTER_INPUT_MS`), the world-opened chapter hold
 * (THR-2053) and the gift-delivery hold (THR-1809).
 *
 * THR-1809 stamped only `pointerdown` and `keydown`, so a player who hovered, read or
 * scrolled toward a button for the window's length got no hold, and a popup mounted
 * under the next click or took the scroll (cold playtest round 7). A wheel or a pointer
 * move now stamps too. `scroll` is deliberately absent: panels scroll themselves as the
 * world writes to them (the chronicle), and that is not the player's hand.
 *
 * Capture phase + passive: the listeners only stamp, never stop or delay the event.
 */

/** Events that stamp on every firing. */
export const QUIET_WINDOW_STAMP_EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchmove'] as const;

/** Events that fire continuously; they stamp at most once per `QUIET_WINDOW_MOVE_THROTTLE_MS`. */
export const QUIET_WINDOW_THROTTLED_EVENTS = ['pointermove'] as const;

/**
 * Minimum wall-clock gap between two stamps from a throttled event. Far below the
 * 2.5 s quiet window, so the window still ends within ~250 ms of the hand stopping.
 */
export const QUIET_WINDOW_MOVE_THROTTLE_MS = 250;

/**
 * A hover left open is the player reading: while a game tooltip is on screen the hand counts
 * as busy, so a scene or an arrival does not open over it. Agent round 22: two players had a
 * chapter open by itself eight times while they read a hover on the map; a still mouse over
 * a mark stamps nothing, so the 2.5 s window had run out. `false` restores that.
 */
export const QUIET_WINDOW_COUNTS_AN_OPEN_HOVER: boolean = true;
/** How often an open hover is looked for. */
export const QUIET_WINDOW_HOVER_POLL_MS = 500;
/** The longest one unbroken read holds the world, so a mouse parked on a mark never stops the game. */
export const QUIET_WINDOW_HOVER_MAX_MS = 15000;

/**
 * Stamp `onStamp(now)` every `QUIET_WINDOW_HOVER_POLL_MS` while `isOpen()` says a hover is
 * open, for at most `QUIET_WINDOW_HOVER_MAX_MS` of one unbroken read. Returns the detach.
 */
export function installOpenHoverStamp(
  isOpen: () => boolean,
  onStamp: (at: number) => void,
  now: () => number = Date.now,
  every: (fn: () => void, ms: number) => unknown = setInterval,
  stop: (handle: unknown) => void = h => clearInterval(h as ReturnType<typeof setInterval>),
): () => void {
  if (!QUIET_WINDOW_COUNTS_AN_OPEN_HOVER) return () => {};
  let openSince: number | null = null;
  const handle = every(() => {
    let open = false;
    try { open = isOpen(); } catch { open = false; }
    const at = now();
    if (!open) { openSince = null; return; }
    if (openSince === null) openSince = at;
    if (at - openSince <= QUIET_WINDOW_HOVER_MAX_MS) onStamp(at);
  }, QUIET_WINDOW_HOVER_POLL_MS);
  return () => stop(handle);
}

/**
 * Listen on `target` and call `onStamp(now)` for each counted input. Returns the
 * detach function. `now` is injectable for tests.
 */
export function installQuietWindowStamp(
  target: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>,
  onStamp: (at: number) => void,
  now: () => number = Date.now,
): () => void {
  const opts: AddEventListenerOptions = { capture: true, passive: true };
  let lastThrottledAt = -Infinity;
  const stamp = () => { onStamp(now()); };
  const stampThrottled = () => {
    const at = now();
    if (at - lastThrottledAt < QUIET_WINDOW_MOVE_THROTTLE_MS) return;
    lastThrottledAt = at;
    onStamp(at);
  };
  for (const type of QUIET_WINDOW_STAMP_EVENTS) target.addEventListener(type, stamp, opts);
  for (const type of QUIET_WINDOW_THROTTLED_EVENTS) target.addEventListener(type, stampThrottled, opts);
  return () => {
    for (const type of QUIET_WINDOW_STAMP_EVENTS) target.removeEventListener(type, stamp, opts);
    for (const type of QUIET_WINDOW_THROTTLED_EVENTS) target.removeEventListener(type, stampThrottled, opts);
  };
}
