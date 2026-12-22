/**
 * Influence Content Package — Tier names, costs, and economy constants.
 *
 * ═══════════════════════════════════════════════════════════════════
 * CONTENT MANAGER: This is the file you edit to change influence
 * tier names, maintenance costs, promotion thresholds, and economy.
 * ═══════════════════════════════════════════════════════════════════
 */

import type { InfluenceTier } from '../types/influence';

// ─── Economy Constants ────────────────────────────────────────────

/** Base generation rate: 0.5 essence per tick (THR-2216; was 1.0). */
export const BASE_ESSENCE_PER_TICK = 0.5;

/** Essence per threaded mortal per tick. */
export const ESSENCE_PER_THREAD = 0.1;
/** @deprecated Use ESSENCE_PER_THREAD */
export const ESSENCE_PER_WORSHIPPER = ESSENCE_PER_THREAD;

/** Essence bonus per controlled place of power per tick. */
export const ESSENCE_PER_PLACE_OF_POWER = 0.5;

/**
 * Essence per tick from the ascendant's home seat (throne) — THR-502.
 * The seat is a named, higher-yield place of power: the location identified by
 * `AscendantProperties.homeSeatLocationId`. It replaces (does not stack with)
 * the ordinary place-of-power bonus for that one location, so threading a fresh
 * (non-place-of-power) location as the seat raises per-tick essence by exactly
 * this amount.
 */
export const ESSENCE_PER_SEAT = 0.5;

/**
 * THR-1792 — how far (in hexes) the Seat beat looks for a settlement when The First
 * stands somewhere that is not one (a Waypoint on open ground, a lair, a ruin, a shrine).
 * The seat lands in the nearest settlement within this radius; past it the beat keeps
 * the old placement (fail-soft, traced).
 */
export const HOME_SEAT_MAX_SEARCH_RADIUS_HEXES = 6;

/** Maximum essence pool scales with total influence level. */
export const BASE_MAX_ESSENCE = 35;
export const MAX_ESSENCE_PER_THREAD = 5;
/** @deprecated Use MAX_ESSENCE_PER_THREAD */
export const MAX_ESSENCE_PER_WORSHIPPER = MAX_ESSENCE_PER_THREAD;

// ─── Tier Data ────────────────────────────────────────────────────

/** Working names for each tier. */
export const TIER_NAMES: Record<InfluenceTier, string> = {
  0: 'Unaware',
  1: 'Touched',
  2: 'Devoted',
  3: 'Champion',
  4: 'Aspect',
};

/**
 * The badge the god's own avatar wears where a threaded mortal shows its tier.
 * The avatar carries no thread edge, so the tier fallback named it "Unaware" —
 * the player's own shape read as a stranger (THR-1710).
 */
export const AVATAR_TIER_LABEL = 'Your mortal shape';

/**
 * Maintenance cost per tick per tier, charged from the god's primary sphere.
 *
 * THR-1747: retuned from 0.5 / 1 / 2 / 4, under which one Devoted thread (1.0 a
 * tick) out-spent the ~0.73 a tick of primary income and emptied the pool by
 * tick 240 with no casts. At these values base + seat income keeps one thread
 * all the way to Aspect (+0.235 net) or two at tier 3 (+0.07); two at tier 4
 * need held ground (a consecrated source) to stay paid — the Dominion loop in
 * miniature. Ledger: Docs/plans/2026-10-06-thr-1747-divine-economy-shared-prerequisites.md § E1.
 */
export const TIER_MAINTENANCE: Record<InfluenceTier, number> = {
  0: 0,
  1: 0.1,
  2: 0.2,
  3: 0.35,
  4: 0.5,
};

/**
 * The share of its upkeep each thread after the dearest one pays. A game holds
 * three to six mortals (Christian, 2026-12-06), and at full price two threads
 * already left the primary pool with nothing for cards: an agent player who bound
 * a second mortal sat at zero essence with every card greyed out (2026-12-08).
 * At a quarter, four tier-3 threads cost 0.61 a tick against about 0.73 of income.
 * The rising price of each binding is what limits the count, not the upkeep.
 */
export const ADDITIONAL_THREAD_UPKEEP_SHARE = 0.25;

/** What each thread pays this tick, in the order given: the dearest in full, the rest a share. */
export function threadUpkeepCosts(tiers: readonly InfluenceTier[]): number[] {
  let dearest = -1;
  tiers.forEach((tier, i) => {
    if (dearest < 0 || TIER_MAINTENANCE[tier] > TIER_MAINTENANCE[tiers[dearest]]) dearest = i;
  });
  return tiers.map((tier, i) => TIER_MAINTENANCE[tier] * (i === dearest ? 1 : ADDITIONAL_THREAD_UPKEEP_SHARE));
}

/**
 * Ticks a thread must be held at one tier before it deepens to the next.
 *
 * One tier a season of holding: the First is at tier 2 on day 2, tier 3 on day 7 (the end of
 * spring) and tier 4 on day 14 (before the Crisis, about day 17), so the Apotheosis, which needs
 * tier 4 when the Ordeal is answered, can be reached inside a one-year age. A mortal bound on
 * day 4 or 8 reaches tier 4 in autumn. Was 30 / 90 / 180 (tier 4 on day 25, as the age ended:
 * no played game could offer the Apotheosis), written when an age ran two and a half years.
 */
export const TIER_PROMOTION_THRESHOLDS: Record<InfluenceTier, number> = {
  0: 0,    // automatic
  1: 0,    // immediate on recruitment (costs 5 essence)
  2: 24,   // two days
  3: 60,   // five days more
  4: 84,   // a week more
};

// ─── Action Costs ─────────────────────────────────────────────────

/** Cost to recruit a new actor (establish Tier 1 influence). */
export const RECRUIT_COST = 5;

/** Cost to discover actors at current location. */
export const DISCOVER_COST = 1;

/** Cost to observe (reveal hidden properties). */
export const OBSERVE_COST = 0.5;

// ─── Reach Gate (THR-503) ─────────────────────────────────────────

/**
 * Minimum reach affinity an ascendant must have in a template's `requiresReach`
 * domain for that card to be shown. The reach gate is a permanent two-domain
 * membership filter: an ascendant holds a fixed primary + secondary reach for
 * the whole game, so a card requiring any other reach is hidden for the entire
 * run (never surfaced as aspiration). Since an ascendant's domain affinities only
 * carry entries for its actual reaches (raw scores 2–5) and absent reaches resolve
 * to 0, this floor acts as a fixed set-membership check.
 */
export const REACH_GATE_MIN_AFFINITY = 0.2;
