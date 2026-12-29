/**
 * The Crossroads — words (THR-1926).
 *
 * Every line names the mortal by `{name}` (never a guessed pronoun) and every road by
 * a resolved display name (`{road}`), never a template id. Rendered through
 * `fillCrossroadsLine`, which uses function replacers so a `$` in a name is literal.
 *
 * @see Docs/plans/2026-10-14-thr-1926-the-crossroads.md § Content pillar
 */

import type { BondReception } from './meeting-nudge-constants';
import type { ReachDomain } from '../types/traits';

export type CrossroadsSettlednessKey = 'set' | 'leaning' | 'torn';
export type CrossroadsForecastKey = 'likely' | 'may' | 'not_enough';
export type CrossroadsDirectionKey = 'toward' | 'away';

/** The reading's heading. */
export const CROSSROADS_HEADING = 'Next, {name} weighs';

/** How far ahead the first road is. */
export const SETTLEDNESS_LINE: Record<CrossroadsSettlednessKey, string> = {
  torn: '{name} is torn.',
  leaning: '{name} leans one way, but not by much.',
  set: "{name}'s mind is set.",
};

/** The forecast word before paying (Law 17), from the decision's own arithmetic (Law 18). */
export const LEAN_FORECAST: Record<CrossroadsDirectionKey, Record<CrossroadsForecastKey, string>> = {
  toward: {
    likely: '{name} will likely turn to it.',
    may: 'It may tip {name}.',
    not_enough: 'Not enough to turn {name}.',
  },
  /** THR-2189: with `CROSSROADS_AWAY_WAITS_FOR_REACH` on, the away offer only ever
   * reads `likely` — a conditional promise. `may` / `not_enough` serve the flag-off path. */
  away: {
    likely: 'If {name} reaches for it again, your hand will likely turn them from it.',
    may: '{name} may set it aside.',
    not_enough: '{name} will hold to it anyway.',
  },
};

/**
 * The weight's hover. A lean is one press on a balance: the weight wears the Reach the
 * road mostly tests and its price; everything said in words is here.
 */
export const LEAN_WEIGHT = {
  toward: 'Lean toward · {reach}',
  away: 'Lean away · {reach}',
  /** Forecast, then price, then what the mark on the weight means. */
  desc: '{forecast} Costs {cost} {sphere} essence, paid now whatever {name} chooses. Mostly tests {reach}: {kind}.',
  /** Added while a wrong press can be taken back. */
  undo: ' Lift it within a day to get the essence back.',
  held: 'Your weight · {reach}',
  heldRefund: '{line} Press to lift it and get the {cost} {sphere} essence back. After a day it is spent.',
  heldSpent: '{line} Press to lift it. The essence is spent.',
} as const;

/** What a road that mostly tests each Reach is about, in a few plain words. */
export const LEAN_REACH_KIND: Readonly<Record<ReachDomain, string>> = {
  iron: 'fights and force',
  gold: 'trade and wealth',
  shadow: 'stealth and secrets',
  veil: 'magic and the unseen',
  heart: 'people and bonds',
  eye: 'watching and finding out',
  stone: 'craft and endurance',
  star: 'faith and rites',
};

/** While a lean is held — it waits for its road, up to `CROSSROADS_HOLD_MAX_TICKS` (THR-2188). */
export const LEAN_HELD: Record<CrossroadsDirectionKey, string> = {
  toward: 'Your hand rests on {name}, toward {road}. It waits until {name} next faces that road.',
  /** THR-2189: an away lean waits for the reach, not merely for the road to be on the board. */
  away: 'Your hand rests on {name}, away from {road}. It waits until {name} reaches for that road again.',
};

/** The placement acknowledgement the action returns (the row's held state carries it on screen). */
export const LEAN_PLACED_MESSAGE = LEAN_HELD;

/** One toast per resolved lean. `{chosen}` is what the mortal took instead. */
export const OUTCOME_TOAST = {
  followed: {
    toward: '{name} turns to {road}, as you leaned.',
    away: '{name} sets {road} aside, as you leaned.',
  },
  resisted: {
    toward: '{name} feels your hand and chooses {chosen} anyway.',
    away: '{name} feels your hand and holds to {road} anyway.',
  },
  /** Resisted toward, onto an idle board: there is no road to name. */
  resisted_idle: '{name} feels your hand and chooses to rest instead.',
  /** THR-2188 review: true whether the mortal stayed busy past the hold or the road never came back.
   * THR-2189: keyed by direction — an away lean fades because the mortal never reached for it. */
  lapsed_expired: {
    toward: 'Your lean fades: {name} did not face {road} again in time.',
    away: 'Your lean fades: {name} never reached for {road} again.',
  },
  lapsed_unavailable: "Your lean finds nothing to hold: {road} is gone from {name}'s road.",
} as const;

/** Lifting a held lean past the grace, and inside it (`CROSSROADS_LIFT_GRACE_TICKS`). */
export const LIFT_TOAST = 'You lift your hand from {name}.';
export const LIFT_TOAST_REFUNDED = 'You lift your hand from {name}. The essence returns.';

/** Refusal reasons `placeCrossroadsLean` returns, in plain words. */
export const LEAN_REFUSAL: Record<string, string> = {
  disabled: 'The Crossroads is closed.',
  no_agent: 'There is no one there to lean on.',
  unthreaded: 'You hold no thread to {name}.',
  unreadable: "You cannot read {name}'s mind yet.",
  no_reading: '{name} has not weighed their roads yet.',
  stale_option: '{name} no longer weighs that road.',
  held: 'Your hand already rests on {name}.',
  away_not_leader: '{name} is not set on that road; there is nothing to lean away from.',
  /** THR-2189: a work runs on its own; the mortal does not reach for it at a choice. */
  away_on_a_work: '{name} is not choosing that work; it runs on its own.',
  unaffordable: 'Not enough {sphere} essence.',
  /** No pool holds the price (a lean falls back to another pool when its own is short). */
  unaffordableAnywhere: 'No pool holds enough essence.',
  nothing_held: 'Your hand does not rest on {name}.',
};

/**
 * The mortal's answer (Law 12), keyed by the thread's bond reception × followed /
 * resisted. Words only: it writes no devotion delta (no system reads one; Law 45).
 * Lapses carry no answer — the mortal never felt the hand.
 */
export const CROSSROADS_ANSWER: Record<BondReception, { followed: string; resisted: string }> = {
  awe: {
    followed: '{name} goes, hushed, as if called by name.',
    resisted: '{name} trembles at your touch, and still turns away.',
  },
  devotion: {
    followed: '{name} calls it faith.',
    resisted: '{name} asks your pardon, and goes their own way.',
  },
  bargain: {
    followed: '{name} takes your lean as a debt to be repaid.',
    resisted: '{name} weighs your price and finds it short.',
  },
  doubt: {
    followed: '{name} goes, and wonders whose wish it was.',
    resisted: '{name} shrugs off the hand, unsure it was ever there.',
  },
  defiance: {
    followed: '{name} goes, and tells no one why.',
    resisted: '{name} pushes the hand away and does not look back.',
  },
};

/** The answer for a thread with no reception (THR-1643's no-position threads). */
export const CROSSROADS_ANSWER_DEFAULT = {
  followed: '{name} goes, without a word.',
  resisted: '{name} keeps to their own road.',
} as const;

/** The one control left in words: lifting a lean whose road is no longer on the row. */
export const CROSSROADS_CONTROLS = {
  lift: 'Lift your hand',
} as const;

/** The kind word on each road's tile (THR-1928). */
export const CROSSROADS_KIND_WORD: Record<'encounter' | 'strategic_action', string> = {
  encounter: 'A chance',
  strategic_action: 'A work',
};

/** The word before a road's place or target link: "at Greyford". */
export const CROSSROADS_TARGET_LEAD = 'at';

/** The thread row's torn badge (THR-1928): its word and its screen-reader label. */
export const CROSSROADS_TORN_BADGE = {
  label: 'Torn',
  ariaLabel: '{name} is torn between roads. Open their page to lean.',
} as const;

/** The road noun when an undertaking's template cannot be named. */
export const CROSSROADS_UNNAMED_WORK_NOUN = 'a work nearby';

/** Fill the named slots. A missing value leaves no brace behind. */
export function fillCrossroadsLine(
  line: string,
  slots: Partial<Record<'name' | 'road' | 'chosen' | 'sphere' | 'reach' | 'kind' | 'cost' | 'forecast' | 'line', string>>,
): string {
  return line.replace(/\{(name|road|chosen|sphere|reach|kind|cost|forecast|line)\}/g, (_m, key: keyof typeof slots) => slots[key] ?? '');
}

/**
 * The Crossroads on the map — the panel that brings the reading out of the mortal's page
 * and beside the map, so the roads can be seen where they lead and leaned on from there.
 */
export const CROSSROADS_MAP_PANEL = {
  fold: 'Fold',
  unfold: 'Show the roads',
  /** A road with no place on the map. */
  unplaced: 'no place on the map',
  /** Before a place name. */
  at: 'at',
} as const;
