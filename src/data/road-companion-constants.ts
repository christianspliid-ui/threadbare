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
 * Essence the next binding costs, per mortal already bound: the second mortal costs this,
 * the third twice this, and so on. A pool holds about 45, so the price itself makes the
 * fifth and sixth binding a real decision. Which pool pays: {@link BIND_PAYS_FROM_FULLEST_POOL}.
 */
export const COMPANION_COST_PER_BOUND = 10;

/**
 * The binding is paid from the fullest pool that is not one of the god's own two spheres,
 * when one holds the price; otherwise from the fullest pool of all. Before, it came from
 * the primary sphere, the pool story cards are paid from: agent players (round twelve)
 * bound a mortal, found every card of the next story unaffordable and lost three stories
 * running while other pools sat full. The free-pick bind card already paid from the
 * fullest pool. `false` restores the primary sphere.
 */
export const BIND_PAYS_FROM_FULLEST_POOL: boolean = true;

/** Story scenes the First must have finished before the first offer. */
export const COMPANION_FIRST_OFFER_MIN_SCENES = 3;

/**
 * Ticks between two offers: four days. With the first on day 4 the offers come on days 4, 8, 12 and
 * 16 of a thirty-day age and stop when autumn begins (`BINDING_OFFERS_END_AT_DOOM`, `data/loop-shape.ts`),
 * so a game can hold the First and up to four more (Spliid, 2026-12-06: three to six) and every one
 * bound has two weeks or more of story before the First's Return (about day 24). An offer passed comes
 * again four days later. Was 72 (days 6, 12, 18, and a fourth in winter that nobody could use), and 135
 * when an age ran two and a half years. Since the chapter clock (`loop-shape.ts`) holding more mortals
 * no longer brings more stops, so an early second mortal does not crowd the spring.
 */
export const COMPANION_OFFER_GAP_TICKS = 48;

/** How deep the ranked list is read when an open offer's people are described again. */
export const COMPANION_DESCRIBE_SCAN = 60;

/** Ticks the First must have been bound before the first offer: four days, the middle of the age's spring (after her third story on the chapter clock). Was 72, before that 100. */
export const COMPANION_FIRST_OFFER_MIN_BOND_TICKS = 48;
