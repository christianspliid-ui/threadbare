/**
 * The cold open (2026-12-11, Christian chose "Open on the wall").
 *
 * The game no longer opens on questions about the god. It opens on three mortals in the
 * middle of something; the one the player reaches for decides the god's hunger, the
 * world wakes behind her first scene, and the god's own past comes back in pieces
 * through spring (`engine/coldOpen.ts`).
 */

/** The line over the three mortals. */
export const COLD_OPEN_SENSING_LINE = 'Three lives are under way. One of them will hear you.';

/** A god that has not yet remembered its name carries this one. */
export const COLD_OPEN_UNNAMED = 'The Unnamed';

/** How many mortals the cold open shows: one per hunger. */
export const COLD_OPEN_CANDIDATE_COUNT = 3;

/** Cards in the hand of the First's opening scene: one for each way she may go, one that steadies. */
export const COLD_OPEN_HAND_SIZE = 3;

/**
 * Running ticks after the bond before the world opens the First's next scene by itself:
 * one game day in which the player sees the map clear and the clock moving. A scene the
 * player opens is never held.
 */
export const COLD_OPEN_QUIET_TICKS = 12;

/** The pieces of its past the god remembers, in order. */
export const REMEMBERING_ORDER = ['origin', 'drive', 'name'] as const;
export type RememberingPiece = (typeof REMEMBERING_ORDER)[number];

/**
 * Ticks after the bond before each piece may arrive. The surface is an arrival, so it
 * waits for a quiet moment and lands between the First's scenes, never over one.
 */
export const REMEMBERING_DUE_AFTER_BOND_TICKS: Readonly<Record<RememberingPiece, number>> = {
  origin: 20,
  drive: 70,
  name: 130,
};

/**
 * A remembering waits while a chapter is open (a step played, its Aftermath not yet
 * dismissed), so it lands between stories and never between two steps of one. It stops
 * waiting after this many ticks (three game days), because not every chapter ends on an
 * Aftermath the player dismisses.
 */
export const REMEMBERING_CHAPTER_HOLD_MAX_TICKS = 36;

/** The line that opens each remembering, over the existing memory screens. */
export const REMEMBERING_LEAD: Readonly<Record<RememberingPiece, string>> = {
  origin: 'You have reached into a life before. Something in you has done this.',
  drive: 'It comes back in pieces. This piece still burns.',
  name: 'They have started to speak of you. They will need a name.',
};

/** Chronicle lines written when a piece is remembered. `{name}` slots are filled by the engine. */
export const REMEMBERING_CHRONICLE: Readonly<Record<RememberingPiece, string>> = {
  origin: 'You remembered who you were: {mortalName}.',
  drive: 'You remembered what you could not release.',
  name: 'The mortals have a name for you now: {divineName}.',
};
