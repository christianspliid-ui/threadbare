/**
 * Game Configuration — Tunable constants for game pacing and feel.
 *
 * ═══════════════════════════════════════════════════════════════════
 * CONTENT MANAGER: This is the file you edit to change game length,
 * pacing, and difficulty. Every number here is a design lever.
 * See also: Obsidian vault → "Doom Clock" and "Victory Mandate"
 * ═══════════════════════════════════════════════════════════════════
 *
 * For mandate difficulty (how hard each mandate is to complete),
 * edit the JSON files in src/data/mandates/ — specifically the
 * conditions.params.minCount values in each stage.
 */

import type { DoomClockArchetype } from '../types/doomClock';
import type { UndertakingHarmClass } from '../types/strategicAction';
import type { OmenCategory } from '../types/omen';

// ─── Doom Clock Pacing ──────────────────────────────────────────

/**
 * Default doom clock length in ticks.
 *
 * This is the single biggest lever on game length.
 * Obsidian design spec suggests three tiers:
 *   Short  ~30–50   ticks  (fast, tight)
 *   Medium ~80–120  ticks  (balanced, allows planning)
 *   Long   ~150–200 ticks  (epic scope, multiple escalation cycles)
 *
 * Current default: 470. One age is one year (Spliid, 2026-12-11: "One year is one age"),
 * and a year is 360 ticks (`TICKS_PER_SEASON` 90, `TICKS_PER_DAY` 12, thirty days). The clock
 * is longer than the year because failures feed it (`doom_micro_tick`): in nine simulated
 * standard games (2026-12-22, `npm run tune:reading -- --play`, three mortals) they pushed
 * 0.25 to 0.33 Doom ticks for every tick played. So 470 fills on about day 30, and the
 * First's Return (Doom 80%), where a won age closes, comes on about day 24.
 * It was 1080 (three years, THR-1646): a played age then ran to about tick 880, day 73,
 * and 150 story steps. It was 200 before that.
 * The clock only counts from the bond with The First (`DoomClockState.wokeAtTick`).
 */
export const DEFAULT_DOOM_TICKS = 470;

/**
 * THR-2207 — the lowest effective Doom rate any `doom_rate_multiplier` product can
 * produce. `advanceDoomClock(state, rateMultiplier)` clamps the per-tick advance
 * here; the same value `decelerateDoomClock` floors `tickModifier` at. Law 31:
 * nothing the god holds stops the Unmaking.
 */
export const DOOM_RATE_FLOOR = 0.1;

/**
 * THR-2255 — the Doom feeds at a place (plan `2026-11-19-thr-2247-dooms-last-stage-is-a-stand.md`).
 * A failure's `doom_micro_tick` is written to the top-level place it happened at
 * (`GameState.doomFeedings`). Ground the god tends absorbs it; an untended place fed
 * within the window can be Rebuked, which tends it and starves the Doom there.
 *
 * - `DOOM_REBUKE_WINDOW_DAYS`: days a feeding stays on the record and Rebukable (the rival window).
 * - `DOOM_FEED_ABSORB_SHARE`: share of a feeding absorbed on tended ground (1 = all of it).
 * - `DOOM_REBUKE_TENDS_RING`: hex rings around a doom-Rebuked place whose places it also tends (0 = the place only).
 * - `DOOM_FEED_ALERT_FROM_STAGE`: first Doom stage (1-based `currentStage`) that raises the daily alert.
 * - `DOOM_FEED_ALERT_EVERY_DAYS`: fewest days between two alerts.
 * - `DOOM_FEED_LIST_MAX` / `DOOM_FEED_OFTEN_COUNT`: the Doom panel's list (slice 2, THR-2256).
 * - `LAST_STAGE_DECISION_SHARE`: the census predicate — last-stage decisions per day ÷ the rate before it.
 */
export const DOOM_REBUKE_WINDOW_DAYS = 3;
export const DOOM_FEED_ABSORB_SHARE = 1.0;
export const DOOM_REBUKE_TENDS_RING = 0;
export const DOOM_FEED_ALERT_FROM_STAGE = 5;
export const DOOM_FEED_ALERT_EVERY_DAYS = 1;
export const DOOM_FEED_LIST_MAX = 3;
export const DOOM_FEED_OFTEN_COUNT = 3;
/**
 * THR-2269 (item 6, the design lane's fallback) — the Doom dialog's Where it feeds shows its
 * newest this-many rows once the current stage is the climax (stage 5), where the stage's
 * two cards plus race, Stay line and three rows ran 9px past the 1920×1080 dialog body.
 * Earlier stages keep all `DOOM_FEED_LIST_MAX`.
 */
export const DOOM_DIALOG_CLIMAX_FEED_ROWS = 2;
export const LAST_STAGE_DECISION_SHARE = 0.5;

/**
 * THR-2207 — Stay the Unmaking (`divine.self.stay_the_unmaking`), the god's one
 * answer to the Doom clock. A sustained self card: an up-front price and per-tick
 * upkeep, both from the primary pool (the same purse the nudge cards draw on,
 * Law 30). While held, Doom runs at `DOOM_STAY_RATE` through the ascendant's
 * `doom_rate_multiplier` override; a crooked landing (`success_at_cost`) holds it
 * at `DOOM_STAY_RATE_CROOKED`. Starting points — THR-2201's purse tuning may move
 * the prices.
 *
 * `DOOM_STAY_DIFFICULTY` (THR-2244, plan THR-2202 § Amendments 2026-11-17): 0.05,
 * was 0.35. Stay rolls in `star` at `cosmic` scale (+0.10), and most gods have no
 * star affinity (fresh off-domain capability 0.168, THR-1775). At 0.35 that god
 * forecast "doomed" and landed clean 0 times in 400, so every hold was crooked and
 * Doom ran at 0.9×. At 0.05 the card promises "uncertain" (clean ≈ 141/400) for an
 * off-star god and "favorable" for a star-primary one (≈ 238/400). Not 0: the
 * resolver treats an unpriced step as certain, which would remove the crooked
 * landing (Law 26).
 */
/**
 * What a card paid for in Doom adds to the clock's own rate for the rest of the age
 * (`costs.doomDelta`, `accelerateDoomClock`). 0.05 is the price the four authored
 * Doom-priced cards already ask. The Bargain asked 1, which doubled the Doom's speed
 * for good each time it was played while its line said "a little sooner": two plays
 * ended a simulated age on day 41 instead of day 73 (2026-12-22).
 */
export const DOOM_CARD_RATE_STEP = 0.05;
/**
 * 2026-12-31 — a card paid for in Doom adds a flat amount to the clock instead of speeding
 * it for the rest of the age. The rate step cost about 1.1 days on day 3 and 0.3 on day 22:
 * cheapest when the god is richest, and no one number to print on the card. One card's
 * worth (`costs.doomDelta` of `DOOM_CARD_RATE_STEP`) is a sixtieth of the age, about half a
 * day, which is what the rate step cost on average. `false` restores the rate step.
 */
export const DOOM_CARDS_PAY_FLAT = true;
export const DOOM_CARD_FLAT_TICKS = DEFAULT_DOOM_TICKS / 60;
/** Flat Doom ticks a card's `costs.doomDelta` adds. */
export function doomCardFlatTicks(doomDelta: number): number {
  return Number.isFinite(doomDelta) ? (doomDelta / DOOM_CARD_RATE_STEP) * DOOM_CARD_FLAT_TICKS : 0;
}

export const DOOM_STAY_COST = 4;
export const DOOM_STAY_UPKEEP_PER_TICK = 0.15;
export const DOOM_STAY_RATE = 0.75;
export const DOOM_STAY_RATE_CROOKED = 0.9;
export const DOOM_STAY_DIFFICULTY = 0.05;

/**
 * THR-1646 — the floor under the Unmaking. `phaseDoomExpiry` will not move the
 * game to `twilight` until this many ticks have run since the doom clock woke at
 * the bond, whatever accelerated the clock (`doom_rate_multiplier`, nudge doom
 * costs, `doom_micro_tick`). An expired clock holds at Culmination until then.
 * 300 ticks = twenty-five days, the start of the year's winter: however hard a god
 * feeds the Doom, the Unmaking does not come before the First has had her three seasons.
 * It was 720 (two years) when the clock was 1080.
 */
export const DOOM_MIN_RUN_TICKS_AFTER_BOND = 300;

/**
 * THR-1646 — rivals take no action for this many ticks after the doom clock
 * wakes at the bond (four in-world days), and none at all before it wakes.
 */
export const RIVAL_GRACE_TICKS_AFTER_BOND = 48;

/** THR-1646 — ticks between a rival's action decisions, before jitter (was inline `8`). */
export const RIVAL_ACTION_INTERVAL_BASE = 8;

/** THR-1646 — exclusive upper bound of the `floor(rng * N)` interval jitter (was inline `5`). */
export const RIVAL_ACTION_INTERVAL_JITTER = 5;

/**
 * Journey pacing is intentionally aligned to the doom chapters:
 * - Chapter 1 (0-20%): Call
 * - Chapters 2-3 (20-55%): Road of Trials
 * - Late chapter 3 / early chapter 4 (55-70%): Crisis
 * - End of chapter 4 (70-80%): Ordeal
 * - Chapter 5 (80-100%): Return has resolved, the Climax plays out
 */
export const JOURNEY_CALL_PHASE_END = 0.20;
export const JOURNEY_TRIALS_PHASE_END = 0.55;
export const JOURNEY_CRISIS_PHASE_END = 0.70;
export const JOURNEY_ORDEAL_PHASE_END = 0.80;
export const DOOM_CLIMAX_START = JOURNEY_ORDEAL_PHASE_END;

// ─── Mandate Pacing ─────────────────────────────────────────────

/** Required increase to the primary remembrance sphere before doom expires. */
export const MANDATE_PRIMARY_TARGET_DELTA = 0.18;

/** Softer supporting target shown for the secondary remembrance sphere. */
export const MANDATE_SECONDARY_TARGET_DELTA = 0.10;

/** Doom progress checkpoints where the mandate feeds back into omen severity. */
export const MANDATE_CHECKPOINT_THRESHOLDS = [0.40, 0.60, 0.80, 1.00] as const;

/**
 * THR-2081 kill switch. On: the Mandate counts only what the god's own hand raised in
 * its two spheres (`mandateLedger.ts`), against the point targets below. Off: the
 * world-total rule against the relative targets above.
 */
export const MANDATE_GOD_LEDGER_ENABLED = true;

/**
 * Weighted points the god's hand must raise in its first sphere (place 1.0, mortal 0.2).
 * Fitted on the seeded Witness route only (`npm run census:mandate -- godfit`): a scripted
 * god spending every essence on the cheapest place cards holds 82.2 at doom 0.50 and
 * 87.2 at doom 0.60, so it completes near doom 0.6. Refit 80 → 87 by THR-2081's build;
 * the plan's proto census read 84.2 at 0.50 and suggested 80.
 *
 * Refit 2026-12-10 (dashboards, PR 2951): with cards in every scene the old 87 / 23 were
 * met by day 110 of an age that runs to about day 500-870. Census
 * (`agency-census --arm full|greedy --warm 0`, seeds 42 and 99, targets lifted out of
 * reach): the full player holds P 156-221 and S 245-336 at doom 0.7 (seed 7: P 164, S 234 at
 * doom 0.93, which missed 170 / 260 at 0.97); cards alone end the
 * age at P 34-55, S 82-96. 155 / 235 fills the full player's Mandate between doom 0.45
 * and 0.9, and leaves cards alone short, so spheres take tending places as well.
 */
// With `MANDATE_ONE_POOL_ENABLED` on, these two targets are not read.
export const MANDATE_PRIMARY_TARGET_POINTS = 155;

/** The second sphere's target, from the same census (it filled in under 100 days at 23). */
export const MANDATE_SECONDARY_TARGET_POINTS = 235;

/**
 * Remembrance is one pool: what the god's own hand raised in either of its two spheres,
 * against one target. Before 2026-12-27 each sphere had its own target (155 and 235) and
 * both had to fill. Nothing a player does steers essence into the second sphere (a
 * sphere-less card and a place cast bill the primary first), so in modelled ages it ended
 * at 7 to 42 of 235 and the way could not be won. `false` restores the two targets.
 */
export const MANDATE_ONE_POOL_ENABLED = true;

/**
 * The pool's target. Set from `tune:reading` on seeds 42, 99 and 7 with the one-year age:
 * a god who spends on its spheres (two cards a step, three from autumn, four places)
 * gathers 283 to 363 points by tick 320 to 336; the standard god 213 to 313; cards alone
 * 116 to 192. At 300 the first fills it between about tick 200 and 290 in two worlds of
 * three (level with its Legend), and the others end short or level with their Legend.
 */
export const MANDATE_POOL_TARGET_POINTS = 300;

/**
 * The share of the pool's target the second sphere must hold by itself. 0 while nothing
 * feeds the second sphere by choice; raise it when cards or casts priced in it exist.
 */
export const MANDATE_POOL_SECONDARY_FLOOR_SHARE = 0;

/** How far ahead of a checkpoint target the player must be to earn a counter-omen. */
export const MANDATE_COUNTER_OMEN_MARGIN = 0.02;

/**
 * Tick at which a sphere-growth Mandate re-takes its starting point (THR-2080).
 * Init measures the baseline before tick 1, which mints ~70 sublocations whose
 * sphere bags `phaseSphereAggregation` first sees on tick 2 — read as growth,
 * that filled over half the Mandate with no god acting. No progress or checkpoint
 * counts before this tick.
 */
export const MANDATE_BASELINE_SETTLE_TICK = 2;

/**
 * Significance of the tick event a mandate stage advance emits (THR-1197).
 * Below completion (1.0) and failure (0.95) — the spine turning, not the spine ending.
 */
export const MANDATE_MILESTONE_EVENT_SIGNIFICANCE = 0.85;

/** Significance of the tick event a mandate failure emits (THR-1197). */
export const MANDATE_FAILURE_EVENT_SIGNIFICANCE = 0.95;

// ─── Mandate deeds (THR-2208, plan 2026-11-13-thr-2202 slice 1) ──────────────
// A threaded mortal's chapter, once it closes, credits the Mandate directly: a base when
// the chapter's sphere is a Mandate sphere, plus the essence the god paid in the
// Mandate's spheres on that chapter's cards, both scaled by how the chapter ended.

/** Credit for a threaded chapter whose sphere is a Mandate sphere, before spend. */
export const MANDATE_DEED_BASE_POINTS = 1.5;

/** Credit per essence the god paid in a Mandate sphere on that chapter's cards. */
export const MANDATE_DEED_POINTS_PER_ESSENCE = 0.4;

/**
 * THR-2249 (plan 2026-11-19-thr-2245 Decisions 3–4) — Mandate points per essence the god
 * pays on a cast on a place in a Mandate sphere, scaled by the cast's band
 * (`MANDATE_DEED_BAND_FACTOR`) and keyed to the place, so rival wear can take it back.
 * Fit: the smallest value at which the careful full player (census `full` arm) finishes
 * the Mandate before Doom's last stage on at least two of three seeds while hands-off and
 * chapters-only do not. Plan projection (run c): 1.0 → 2 of 3. Shipped reading at 1.0
 * (2026-11-20, `census:agency --all --arms none,greedy,full --ticks 900`): HOLDS — full
 * finishes before Doom 0.8 on 3/3 seeds (42 at t616), hands-off 0/3, chapters-only 0/3,
 * purse refused 675/832 place casts (0.81).
 */
export const MANDATE_CAST_POINTS_PER_ESSENCE = 3.0;

/**
 * The cast that claims a place credits at this rate, not the one above: taking ground is
 * Dominion's count, tending it is Remembrance's. 0 = a claim adds nothing to Remembrance.
 */
export const MANDATE_CLAIM_CAST_POINTS_PER_ESSENCE = 0;

/**
 * The most cast points one place can hold toward Remembrance. Tending a place that is
 * already full changes nothing on the map, so past this it credits nothing either: about
 * a place tended from bare to full (seven casts of 3) and defended a few times.
 */
export const MANDATE_CAST_POINTS_CAP_PER_PLACE = 90;

/**
 * How the chapter ended scales its credit (Law 23: the hand shows at every band). Every
 * band credits something, so the card-face hint "Counts toward your Mandate." is never
 * a promise the world breaks (Law 56).
 */
export const MANDATE_DEED_BAND_FACTOR = {
  critical_success: 1.5,
  success: 1.0,
  success_at_cost: 0.75,
  near_miss: 0.5,
  failure: 0.25,
  critical_failure: 0.1,
} as const;

/**
 * Three days of ledger change decide the Mandate's trend word (36 = 3 × `TICKS_PER_DAY`).
 * THR-2208 read one day (12); THR-2236 widened it, because a chapter that offers a move
 * comes about every 25 ticks, so "Rising" lapsed to "Holding" before the next chance and
 * read as progress lost.
 */
export const MANDATE_TREND_WINDOW_TICKS = 36;

/** A deed crediting at least this many points reads "raised … far". */
export const MANDATE_DEED_STRONG_POINTS = 4;

/** How many deed lines the Mandate block keeps for its "last deeds" list. */
export const MANDATE_RECENT_DEEDS_KEPT = 3;

/** Default secondary-objective targets by court shape. */
export const MANDATE_WEB_SECONDARY_TARGET = 8;
export const MANDATE_CIRCLE_SECONDARY_TARGET = 3;
export const MANDATE_HIGH_HOUSE_SECONDARY_TARGET = 4;
export const MANDATE_ABYSS_SECONDARY_TARGET = 5;

// ─── Doom Card Effects ──────────────────────────────────────────

/** Base count of hexes affected by a corruption/drain doom card. */
export const DOOM_CARD_HEX_TARGET_COUNT = 6;

/** Base count of settlements affected by an unrest or prosperity doom card. */
export const DOOM_CARD_LOCATION_TARGET_COUNT = 4;

/** Base count of threaded agents affected by a personal doom card. */
export const DOOM_CARD_AGENT_TARGET_COUNT = 2;

/** Base corruption/drain delta applied by doom cards before severity scaling. */
export const DOOM_CARD_HEX_DELTA = 0.18;

/** Base unrest delta applied by doom cards before severity scaling. */
export const DOOM_CARD_UNREST_DELTA = 12;

/** Base prosperity shock applied by doom cards before severity scaling. */
export const DOOM_CARD_PROSPERITY_DELTA = -8;

/** Base sphere-pressure magnitude applied by doom cards before severity scaling. */
export const DOOM_CARD_PRESSURE_MAGNITUDE = 3;

/** Minimum severity multiplier for a resolved doom beat after counter-omens soften it. */
export const DOOM_MIN_SEVERITY = 0.5;

/** How much one counter-omen softens the next doom beat's severity. */
export const DOOM_COUNTER_OMEN_SOFTENING = 0.5;

/**
 * Doom archetypes available for selection at run start.
 * Each archetype has its own JSON file in src/data/doom/
 * defining stage names and thresholds.
 */
export const DOOM_ARCHETYPES: DoomClockArchetype[] = [
  'breach', 'convergence', 'changing', 'sundering', 'failing', 'ascension', 'reckoning',
];

// ─── Twilight Phase ─────────────────────────────────────────────

// THR-1381 retired the Twilight's tick count (seven silent wind-down ticks):
// the Twilight is now a ceremony the player watches with time stopped, and the
// ceremony's button (`completeTwilight`) is the only way out of it.

/** THR-1381 — how strongly the World-Soul remembers an age that doom ended (`doom_scar`). */
export const RESONANCE_SIGNIFICANCE_DOOM = 0.9;
/** THR-1381 — the same for an age that ended with the Mandate fulfilled (`mandate_triumph`). */
export const RESONANCE_SIGNIFICANCE_MANDATE = 0.85;
/** THR-1381 — the god's greatest mark, its first harvested echo (`divine_intervention`). */
export const RESONANCE_SIGNIFICANCE_DIVINE = 0.8;
/** THR-1381 — the sphere the world leaned to most when the age ended (`sphere_dominance`). */
export const RESONANCE_SIGNIFICANCE_DOMINANCE = 0.7;
/**
 * THR-1381 — how much every carried memory fades each age. At 0.15 a memory is
 * gone after seven ages (`pruneMemories` drops degradation ≥ 1).
 */
export const RESONANCE_DEGRADE_PER_RUN = 0.15;
/** THR-1381 — memory lines the end-of-age ceremony shows. */
export const TWILIGHT_MEMORIES_SHOWN = 3;

// Retired by THR-1198 with their only consumer, `generateMandate`:
// MANDATE_PRIMARY_WEIGHT, MANDATE_SECONDARY_WEIGHT, MANDATE_BASE_WEIGHT,
// MANDATE_ACHIEVABLE_MULTIPLIER. They weighted a sphere-weighted selection over
// the 12 mandate templates; the run's spine is remembrance-derived, so nothing
// selects a template and these tuned nothing.

// ─── Encounter World-Shaping Constants (THR-115) ────────────────────────────

/** How strongly an active emitted omen biases encounter scoring when its category synergizes. */
export const EMITTED_OMEN_SCORE_WEIGHT = 0.35;

/** Fallback duration in ticks for emit_omen when author omits durationTicks. */
export const EMITTED_OMEN_DEFAULT_DURATION_TICKS = 15;

/** Hard cap on simultaneous emitted omens; oldest is evicted when exceeded. */
export const EMITTED_OMEN_MAX_ACTIVE = 20;

/** Default hex radius for scope.kind='local' when radius is not specified. */
export const EMITTED_OMEN_LOCAL_DEFAULT_RADIUS = 2;

// ─── A mortal's work casts omens (THR-1432) ─────────────────────────────────
//
// The omen agenda phase reads the `undertaking_outcome` event nodes a harm-carrying
// undertaking leaves behind (a razing, a seizure, a killing) and lets the loudest
// recent one become an emitted omen — the world portends what mortals did, not only
// what the doom clock is doing to them. One portent per tick at most; each outcome
// node portends once (it is stamped `portendedTick`).

/** How far back the phase looks for an outcome node to portend, in ticks (half a twelve-tick day). */
export const OMEN_UNDERTAKING_LOOKBACK_TICKS = 6;

/**
 * How loudly each harm class portends, multiplied by the node's own `harmMagnitude`
 * (`HARM_MAGNITUDE_BY_CLASS`). A killing and a razing carry their full weight; work
 * merely walked away from is barely a murmur.
 */
export const OMEN_UNDERTAKING_WEIGHT_BY_HARM: Readonly<Record<UndertakingHarmClass, number>> = {
  named_death: 1.0,
  property_destroyed: 1.0,
  holding_seized: 0.9,
  network_severed: 0.8,
  afflicted: 0.8,
  undertaking_abandoned: 0.4,
};

/** Attention term: a followed culprit's or victim's work outranks an unfollowed one at equal harm. */
export const OMEN_UNDERTAKING_FOLLOWED_WEIGHT = 2;

/** Portents cast per tick, at most. */
export const OMEN_UNDERTAKING_MAX_PER_TICK = 1;

/** How long a portent lingers, in ticks (one day). */
export const OMEN_UNDERTAKING_DURATION_TICKS = 12;

/**
 * The omen category a portent reads under, by harm — the category picks the encounter
 * types it tilts (`EMITTED_OMEN_ENCOUNTER_AFFINITY`): blood and rubble echo the doom
 * (duels, thefts); a severed tie or a curse strains the culture (aid, trade, leading).
 */
export const OMEN_UNDERTAKING_CATEGORY_BY_HARM: Readonly<Record<UndertakingHarmClass, OmenCategory>> = {
  named_death: 'doom_echo',
  property_destroyed: 'doom_echo',
  holding_seized: 'doom_echo',
  network_severed: 'cultural',
  afflicted: 'cultural',
  undertaking_abandoned: 'cultural',
};

/** Chronicle significance for a spawned artifact at common tier. */
export const SPAWN_ARTIFACT_DEFAULT_SIGNIFICANCE_COMMON = 0.55;

// ─── Planted Compulsion Constants (THR-886) ─────────────────────────────────

/**
 * How strongly an authored compulsion bias translates into decision weight.
 * Deliberately above EMITTED_OMEN_SCORE_WEIGHT: an omen stains a place and
 * catches whoever passes, a compulsion is aimed at one named mortal and should
 * be felt more than ambient weather.
 */
export const COMPULSION_BIAS_WEIGHT = 0.5;

/**
 * Fallback lifetime in ticks for plant_compulsion when the author omits
 * durationTicks. Three ticks against a 12-tick game day is "the next few
 * hours" — long enough to shape the next decision, short enough that a card
 * played once does not tilt that mortal forever.
 */
export const COMPULSION_DEFAULT_DURATION_TICKS = 3;

/** Hard cap on simultaneous planted compulsions; oldest is evicted when exceeded. */
export const COMPULSION_MAX_ACTIVE = 40;

/**
 * Per-encounter-type clamp on the summed compulsion bias, applied before it
 * joins combinedBias. Stacked cards accumulate, but cannot swamp the identity
 * and omen terms they are added to.
 */
export const COMPULSION_BIAS_CAP = 0.5;

/** Chronicle significance for a spawned artifact at shaping tier. */
export const SPAWN_ARTIFACT_DEFAULT_SIGNIFICANCE_SHAPING = 0.7;

/** Chronicle significance for a spawned artifact at legendary tier. */
export const SPAWN_ARTIFACT_DEFAULT_SIGNIFICANCE_LEGENDARY = 0.9;

/** Fraction of parent reputation transferred to new splinter faction members. */
export const FACTION_SPLINTER_DEFAULT_REPUTATION_SHARE = 0.8;

/** Initial relates_to sentiment between splinter faction and its parent (negative = resentful). */
export const FACTION_SPLINTER_INITIAL_SENTIMENT_TO_PARENT = -0.3;

/** Default sentiment boost for faction_force_peace when sentimentBoost is omitted. */
export const FACTION_PEACE_DEFAULT_SENTIMENT_BOOST = 0.1;

/** Peace cannot set sentiment below this floor. */
export const FACTION_PEACE_SENTIMENT_FLOOR = 0.2;

/** Declare-war clamps sentiment to this ceiling. */
export const FACTION_WAR_SENTIMENT_FLOOR = -0.8;

/** Starting reputation when memberFallback='drift_to_rival' in faction_dissolve. */
export const FACTION_DRIFT_TO_RIVAL_INITIAL_REPUTATION = 0.1;

// ─── Reach signature: Iron / Warhost (THR-550) ─────────────────────────────
/**
 * Base warhost force strength before sphere-power scaling (NFP #1). The
 * `signature_warhost` aftermath computes `scaledEffect(WARHOST_BASE_STRENGTH, mult)`
 * where `mult = spherePowerMultiplier(score) ∈ [SIGNATURE_SCALE_FLOOR, SIGNATURE_SCALE_CEIL]`.
 * Default 30 matches a warband's base cohesion (ARMY_COHESION_BASE.warband),
 * so a no-mastery warhost (mult 0.6) raises a weak warband and a maxed one (mult 2.0)
 * raises a regiment-scale host.
 */
export const WARHOST_BASE_STRENGTH = 30;

/**
 * Sentiment delta applied to a mobilized faction's existing rival relations when no
 * force can be raised (no valid leader/location — the fallback path). Negative =
 * more belligerent; clamped at FACTION_WAR_SENTIMENT_FLOOR.
 */
export const WARHOST_FALLBACK_SENTIMENT_SHIFT = -0.15;

// ─── Reach signature: Veil / Rend the Gate (THR-551) ───────────────────────
//
// The `sphere_influence_amplify` aftermath opens a sustained rift onto the
// ascendant's primary Creation Sphere at a location: while held, it amplifies
// that sphere's local influence at a per-tick essence cost, but each tick risks
// a hostile chaos pulse leaking through the gate. Both magnitude and cost scale
// with the actor's sphere power via `spherePowerMultiplier` (THR-548): a maxed
// rift amplifies harder, costs more, and — because the leak chance also scales —
// spills chaos more often. The downside is the individualization, not a flat tax.

/**
 * Base per-tick sphere-influence the rift pushes onto its location, before
 * sphere-power scaling. Pushed through the canonical pressure system as a
 * `control_effect` SpherePressureEvent of magnitude `scaledEffect(this, mult)` —
 * larger than the generic `CONTROL_PRESSURE_PER_TICK` so a rift amplifies faster.
 */
export const RIFT_INFLUENCE_PER_TICK = 2;

/**
 * Sphere-score cap at/above which a rift stops adding influence. Clamped to
 * `MAX_SPHERE_SCORE` (10) by the consumer, so a value ≥ 10 means "no early cap".
 */
export const RIFT_INFLUENCE_CAP = 10;

/**
 * Base per-tick essence cost to sustain a rift, before sphere-power scaling.
 * `scaledCost(this, mult)` floors the multiplier at 1× — sphere mastery makes a
 * rift more potent, never cheaper. Charged in the rift's primary sphere.
 */
export const RIFT_PERTICK_COST = 0.4;

/**
 * Base per-tick probability the rift leaks a hostile chaos pulse, before
 * sphere-power scaling. The resolver stores `min(1, this × mult)` on the effect,
 * so a maxed rift (mult 2.0) leaks roughly twice as often as a no-mastery one.
 */
export const RIFT_LEAK_CHANCE = 0.08;

/** Hex `corruption` added when a rift leaks (a chaos pulse staining the land). */
export const RIFT_LEAK_CORRUPTION = 6;

/** Entropy sphere pressure pushed onto the rift's location when it leaks. */
export const RIFT_LEAK_ENTROPY_PRESSURE = 2;

/** Chronicle significance for a rift-leak chaos-pulse tick event. */
export const RIFT_LEAK_SIGNIFICANCE = 0.6;

/** Chronicle significance for establishing a rift. */
export const RIFT_ESTABLISHED_SIGNIFICANCE = 0.7;

// ─── Reach signature: Stone / The Great Work (THR-552) ─────────────────────
//
// The `spawn_unique_location` aftermath mints a one-of-a-kind location (a
// legendary forge / deep mine) flagged `unique`, de-duplicated by `uniqueTag`
// so only one exists per run, and optionally forges an extra-powerful artifact
// by reusing the `spawn_artifact` path at `GREAT_WORK_ARTIFACT_TIER`. The build
// is one-time (no per-tick cost), so the only scaling is the reuse of the
// legendary artifact tier — the sphere twist is supplied by the individualization
// matrix (THR-549), not by a number here.

/**
 * Location subtype minted by `spawn_unique_location` when the effect omits an
 * explicit subtype fallback isn't needed (the effect always carries `subtype`),
 * but this documents the canonical Great Work form for content authors.
 */
export const GREAT_WORK_DEFAULT_SUBTYPE = 'monument';

/**
 * Artifact tier forged by a Great Work's optional artifact path. Reuses the
 * shipped `spawn_artifact` legendary path (node type `artifact_legendary`,
 * `bonded_to` edge) — no new artifact code (THR-552 scope).
 */
export const GREAT_WORK_ARTIFACT_TIER = 'legendary' as const;

/** Chronicle significance for raising a unique Great Work location. */
export const GREAT_WORK_ESTABLISHED_SIGNIFICANCE = 0.85;

/** Chronicle significance for faction topology effects. */
export const FACTION_MUTATION_CHRONICLE_SIGNIFICANCE = {
  declare_war: 0.85,
  force_peace: 0.75,
  splinter: 0.8,
  absorb: 0.7,
  dissolve: 0.7,
} as const;

// ─── Schism (THR-430) ────────────────────────────────────────────────────────
// Schism is the deferred-resolution faction action: plant a crisis now,
// the resolution tick decides reform-or-split based on faction state.

/** Action essence cost for Schism (matches THR-400 spec). */
export const SCHISM_ESSENCE_COST = 14;

/** Default ticks between plant and resolution — 2 game days @ 12 ticks/day. */
export const SCHISM_PENDING_DURATION_TICKS = 24;

/** Contribution of cohesion-drop signal to splitPressure. */
export const SCHISM_WEIGHT_COHESION = 0.4;

/** Contribution of member-axiology stddev signal to splitPressure. */
export const SCHISM_WEIGHT_SPREAD = 0.4;

/** Contribution of pre-resolution dissent signal to splitPressure. */
export const SCHISM_WEIGHT_DISSENT = 0.2;

/**
 * THR-1931 — contribution of an empty purse (Destitute for PURSE_SCHISM_GRACE_DAYS) to
 * splitPressure. Bounded: alone it never splits a faction; it tips one already strained.
 */
export const SCHISM_WEIGHT_PURSE = 0.15;

/** Reputation lost on the faction node when a schism resolves to reform. */
export const SCHISM_REFORM_REPUTATION_PENALTY = 0.15;

/** Number of most-misaligned members expelled on reform (clamped to members.length - 1). */
export const SCHISM_REFORM_EXPULSION_COUNT = 3;

/** TickEvent significance for the resolution beat (higher than plant). */
export const SCHISM_RESOLUTION_CHRONICLE_SIGNIFICANCE = 0.85;

/** TickEvent significance for the plant beat (visible but not pop-up). */
export const SCHISM_PLANT_CHRONICLE_SIGNIFICANCE = 0.7;
