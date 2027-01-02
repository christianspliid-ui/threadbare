/**
 * Whether a hover was made by the player's hand, or by the page moving under a mouse at rest.
 *
 * When a new hand, a new screen or a scroll puts a trigger under a still mouse, the browser
 * sends the same `pointerenter` as for a real one. Agent round 26: a card's hover opened over
 * the story each time a hand was dealt, and a goal's hover covered the ending's rows. A real
 * entry always comes from a move, so its point differs from the last move the page saw; an
 * entry at exactly that point is the page's doing, and waits for the mouse to move.
 */

/** `false` lets a hover open under a mouse that has not moved, as before 2027-01-02. */
export const HOVER_WAITS_FOR_A_MOVE: boolean = true;

interface PointerPoint { clientX: number; clientY: number }

/** Where the page last saw the pointer move or press; `null` until it has. */
let lastPoint: PointerPoint | null = null;

const notePoint = (e: PointerPoint): void => {
  lastPoint = { clientX: e.clientX, clientY: e.clientY };
};

if (typeof window !== 'undefined') {
  const opts: AddEventListenerOptions = { capture: true, passive: true };
  window.addEventListener('pointermove', notePoint, opts);
  window.addEventListener('pointerdown', notePoint, opts);
}

/** True when this entry came to a pointer that has not moved since the page last saw it. */
export function enteredAtRest(e: PointerPoint): boolean {
  if (!HOVER_WAITS_FOR_A_MOVE || !lastPoint) return false;
  return e.clientX === lastPoint.clientX && e.clientY === lastPoint.clientY;
}
