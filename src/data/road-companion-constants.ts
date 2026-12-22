/**
 * Tunables for the people on the First's road (`src/engine/roadCompanions.ts`).
 */

import type { UnifiedActionOutcome } from '../types/unifiedAction';

/** How many people one offer shows. Christian: "two or three at a time". */
export const COMPANION_OFFER_SIZE = 3;

/** An offer needs at least this many people, or it is not a choice. */
export const COMPANION_OFFER_MIN = 2;

/** Rank weight of each scene the person shared with the First. */
export const COMPANION_SHARED_SCENE_WEIGHT = 1;

/** Rank weight of a scene shared just now, fading to nothing over the span below. */
export const COMPANION_RECENCY_WEIGHT = 1;

/** Ticks after which a shared scene no longer counts as recent (two seasons). */
export const COMPANION_RECENCY_SPAN_TICKS = 180;

/** Outcomes of a shared scene that count as the First having lost it. */
export const COMPANION_LOSS_OUTCOMES: readonly UnifiedActionOutcome[] = [
  'failure',
  'critical_failure',
  'contested_lost',
];

/** Rank floor for anyone met in a scene, so they always outrank a mere neighbour. */
export const COMPANION_SCENE_BASE = 10;

/** Rank weight of a neighbour's best reach tier (tiers run 1 to 10, so under the floor). */
export const COMPANION_NEIGHBOUR_TIER_WEIGHT = 0.5;

/** How far from the First, in hexes, a stranger still counts as within sight. */
export const COMPANION_NEAR_HEXES = 3;

/** How many people near the First are weighed when scenes gave too few. */
export const COMPANION_NEIGHBOUR_SCAN = 40;

/** The beat id of the offer. One id: the offer recurs, and history tells the offers apart by tick. */
export const COMPANION_BEAT_ID = 'beat.companions';

/** The most mortals a god keeps (Christian: "on average 3-6 agents to manage"). No offer at this count. */
export const COMPANION_COURT_MAX = 6;

/**
 * Essence the next binding costs, per mortal already bound, paid in the god's primary
 * sphere: the second mortal costs this, the third twice this, and so on. A pool holds
 * about 45, so the price itself makes the fifth and sixth binding a real decision.
 */
export const COMPANION_COST_PER_BOUND = 10;

/** Story scenes the First must have finished before the first offer. */
export const COMPANION_FIRST_OFFER_MIN_SCENES = 3;

/**
 * Ticks between two offers: six days. With the first on day 6 the offers come on days 6, 12 and 18
 * of a thirty-day age, so a mortal bound at any of them has a week or more of story before the First's
 * Return (about day 24), and a game can hold three to five (Spliid, 2026-12-06: three to six).
 * Was 135 (a season and a half) when an age ran two and a half years: in a one-year age that put the
 * second offer on day 20.
 */
export const COMPANION_OFFER_GAP_TICKS = 72;

/** How deep the ranked list is read when an open offer's people are described again. */
export const COMPANION_DESCRIBE_SCAN = 60;

/** Ticks the First must have been bound before the first offer: six days, the end of the age's spring. Was 100. */
export const COMPANION_FIRST_OFFER_MIN_BOND_TICKS = 72;
