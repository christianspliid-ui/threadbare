/**
 * Which of a town's Places the player is shown (2026-12-17).
 *
 * Christian: "keep the full list in the data, but have a function that unveils locations
 * based on either an active choice by the player (exploring the city), by the game needing
 * the location for an encounter or undertaking or any other important game related thing
 * that must be visible, or because it is a hook to something interesting for the player."
 * The rule lives in `src/engine/placeUnveiling.ts`; these are its knobs and words.
 */

/** False shows every Place of a town at once, as before. */
export const PLACE_UNVEILING_ON = true;

/** How many unseen Places one walk through a town turns up. */
export const PLACES_PER_EXPLORE = 3;

/**
 * How long a walk takes: one day (`TICKS_PER_DAY` 12). Christian, 2026-12-17: "exploring
 * just costs time and opportunity cost." What it finds shows when the day is out; the god
 * walks one town at a time, and moving away before then loses the walk.
 */
export const EXPLORE_TICKS = 12;

/** Why a Place is shown. The order is the order the rule checks them in. */
export type UnveilReason =
  | 'explored'  // the god walked the town and found it
  | 'action'    // a deed under way aims at it
  | 'people'    // someone (a person, a hall, a band) is there
  | 'story'     // something happened there
  | 'built'     // the town raised it
  | 'relic'     // a relic lies there
  | 'thread'    // the god holds a thread to it
  | 'hook';     // something there is worth a look (a condition on it, a tavern's talk)

/** Each reason's hover line on the Place's row. */
export const UNVEIL_REASON_WORDS: Readonly<Record<UnveilReason, string>> = {
  explored: 'You found it walking the streets.',
  action: 'A deed under way aims here.',
  people: 'Someone is here.',
  story: 'Something happened here.',
  built: 'The town raised it.',
  relic: 'A relic lies here.',
  thread: 'You hold a thread to it.',
  hook: 'Something here is worth a look.',
};

export const EXPLORE_WORDS = {
  /** The button under a town's Places. */
  button: 'Explore',
  /** Its hover: `{n}` unseen Places, `{town}` the town. */
  hover: '{n} more places in {town} you have not found. Each walk turns up a few.',
  /** Why it cannot be pressed: the god's presence is elsewhere. */
  notHere: 'Your presence must be in {town} to explore it.',
  /** Its hover while a walk is under way. */
  walking: 'You are walking the streets of {town}. What you find shows when the day is out; leave before then and the walk is lost.',
  /** The press answer when a walk sets out. */
  setOut: 'You set out through {town}. What you find shows in a day.',
  /** A second walk while one is under way. */
  busy: 'You are already walking {town}.',
  /** Kept for the found line a walk's places are named by. */
  found: 'Walking {town}, you find {names}.',
  /** Nothing left to find. */
  none: 'You know every place in {town}.',
} as const;
