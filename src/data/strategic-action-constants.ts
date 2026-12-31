// src/data/strategic-action-constants.ts
import type {
  UndertakingVerb,
  UndertakingVerbVariant,
  UndertakingOwnership,
  StrategicVerb as StrategicVerbForCells,
  UndertakingHarmClass as HarmClassForCells,
  StrategicFactionSeed,
} from '../types/strategicAction';
// THR-1438: the mutiny window is the group ladder's own fray threshold, imported
// rather than restated so the eligibility gate and the word the roster shows the
// player can never drift apart.
import { GROUP_FRAY_THRESHOLD } from './group-constants';
// THR-1450: the bandless-instant convention names a row on the outcome ladder, so it
// is typed by that ladder rather than by a bare string a typo could invent.
import type { StepOutcome } from '../types/unifiedAction';
//
// All tunable weights, caps, cooldowns, cadence, and catalyst constants
// for the ambition-driven strategic action system.
//
// NFP #1 (Tunability): Every magic number is a named constant.

// ─── Feature Gate ───────────────────────────────────────────────────

/** Rollout gate for safe A/B verification against encounter-only behavior */
export const ENABLE_STRATEGIC_ACTIONS = true;

// ─── Candidate Generation Caps ──────────────────────────────────────

/** Hard cap on proactive candidates generated per actor per tick */
export const STRATEGIC_MAX_CANDIDATES_PER_ACTOR = 12;

/** Prevent a single ambition from flooding the board — a template-model lever; a cell is not counted against it (THR-1403). */
export const STRATEGIC_MAX_CANDIDATES_PER_AMBITION = 5;

/**
 * Targets offered per cell on one board (THR-1403). Cells enumerate by object, not by
 * list position, so the per-ambition cap above does not bind them; this is the only cap
 * a cell takes besides `STRATEGIC_MAX_CANDIDATES_PER_ACTOR`.
 */
export const UNDERTAKING_MAX_CANDIDATES_PER_CELL = 2;

/**
 * Mentorship is its own initiative, not a cell (THR-1403): under the cells model the
 * board offers `MENTORSHIP_TEMPLATE_ID` beside a mortal's derived spread when their
 * active ambition's category is one of these — the two categories whose profiles
 * listed it under the template model (`ambition_arcane_enlightenment`,
 * `ambition_uncover_secrets`). The apprentice gate still refuses when nobody is eligible.
 */
export const MENTORSHIP_AMBITION_CATEGORIES: readonly string[] = ['mastery', 'discovery'];

/**
 * How many undertakings one mortal may have running at once (THR-1387).
 *
 * Until this constant, nothing but "this same template is already running for me"
 * (`project_already_active`) gated a start, and the decision loop never marks a
 * mortal busy for an undertaking (the substrate plan's addendum — an undertaking
 * runs *beside* encounters by design). So a spotlight mortal stacked them: measured
 * at tick 150 on a medium world, the busiest mortal held **8** (seed 42) and **11**
 * (seed 99) under contest B, and 4 / 5 under the live board. A mortal juggling
 * eleven works is the dashboard failure in miniature (Vision tension #5).
 *
 * Enforced at **candidate generation** — a mortal at the cap is offered no
 * undertaking, refused as `active_cap` on `strategic_candidate_board.refusals` —
 * and never at the busy-gate, which would also stop their encounters. Three is a
 * pair of hands full: the arc panel and the calling's ambition weight both read
 * best on a handful, and the board's per-mortal start rate (`CENSUS_STARTS_PER_
 * MORTAL_PER_100_TICKS_FLOOR`) is unaffected until a mortal is actually at the
 * cap. Doc 6's kind-row schema is where a per-kind cap belongs if a flat one
 * proves wrong (a builder may run two builds but one expedition).
 */
export const UNDERTAKING_MAX_ACTIVE_PER_ACTOR = 3;

/**
 * How many places one actor can hold by a control stance at a time (`claim_control`). A stance
 * starts at once and from anywhere, and nothing capped it: a bound mortal took a ruin a tick,
 * twelve by day 2, and that alone won the age by Dominion in three of twelve played ages
 * (2026-12-31). A further claim is refused on the board (`stance_cap`) until one lapses.
 */
export const CONTROL_STANCES_MAX_PER_ACTOR = 2;

// ─── Scoring Weights ────────────────────────────────────────────────
// These sum > 1.0 intentionally — they are relative weights, not a partition.

/** Reward actions that materially reshape graph state */
export const STRATEGIC_WORLD_IMPACT_WEIGHT = 0.24;

/** Reward steps that unblock ambition progress */
export const STRATEGIC_BLOCKER_RELIEF_WEIGHT = 0.22;

/** Reward actions likely to seed follow-up encounters */
export const STRATEGIC_CATALYST_VALUE_WEIGHT = 0.16;

/** Reward actions that fit the actor's archetype and domain profile */
export const STRATEGIC_ROLE_FIT_WEIGHT = 0.12;

/** Penalize proactive steps that demand unattractive travel */
export const STRATEGIC_TRAVEL_PENALTY_WEIGHT = 0.14;

/** Penalize same-template spam in recent history and candidate boards */
export const STRATEGIC_VARIETY_PENALTY_WEIGHT = 0.18;


// ─── Project and Control Cadence ────────────────────────────────────

/**
 * Default work an undertaking requires when its template authors no
 * `projectDuration` — i.e. the default `progressRequired`.
 *
 * Named for what it is since THR-1292: it was called
 * `STRATEGIC_DEFAULT_PROJECT_TIMEOUT_TICKS` while doing double duty as both the
 * work total and the abandonment timeout, and slice 3 split those. The timeout is
 * now `UNDERTAKING_TIMEOUT_TICKS`; this is work. The value is unchanged, and the
 * checkpoint cadence is pinned to it —
 * `UNDERTAKING_PROGRESS_PER_ADVANCE` × 3 checkpoints = 18.
 */
export const STRATEGIC_DEFAULT_PROJECT_WORK_TICKS = 18;

/** Window kept for player/debug strategic history summaries */
export const STRATEGIC_HISTORY_WINDOW_TICKS = 120;

/**
 * How long the same actor+template+target combination is refused as a
 * `recent_duplicate` — the variety guard in `strategicActionCandidates`.
 *
 * Named by THR-1442, where it stopped being merely a variety knob. It is the **only**
 * thing standing between a collapsed control stance and its immediate re-claim, now
 * that THR-1303 deleted `evaluateControlClaimGate` (correctly — that gate's first line
 * was `template.verb !== 'control'`, and no template carries `verb: 'control'` since
 * the six ambition-driven control templates were retired). The grid's
 * `cell.control_claim.location` produces every control stance in the world today and
 * has never carried that verb, so it was never covered by the deleted gate either.
 *
 * The collapse record this reads is written by `retireControl` — the THR-1286 fix that
 * survived the deletion — carrying the actor, template and target this guard matches on.
 *
 * Measured (THR-1442, `medium`, 300 ticks, one process per seed, gap from each collapse
 * to the next stance on the same actor+target):
 *
 * | seed | collapses | re-claims | min gap | `< 24` | `[24, 30)` |
 * |------|----------:|----------:|--------:|-------:|-----------:|
 * | 42   | 40        | 12        | 27      | 0      | 3          |
 * | 99   | 8         | 0         | —       | 0      | 0          |
 * | 7    | 54        | 8         | 24      | 0      | 1          |
 *
 * Zero re-claims under this window across 102 collapses, and seed 7's minimum gap of
 * *exactly* 24 is this constant releasing. Lowering it re-opens the churn THR-1286 was
 * built against (39.5% of seed-42 decisions), so it is pinned by
 * `strategicControlChurn.test.ts` rather than left as a bare literal.
 *
 * Must stay below `STRATEGIC_HISTORY_WINDOW_TICKS` — the record it reads is pruned with
 * that window.
 */
export const STRATEGIC_RECENT_DUPLICATE_WINDOW_TICKS = 24;

/** Default chance for eligible completions to emit a follow-up encounter seed */
export const STRATEGIC_CATALYST_SEED_CHANCE = 0.65;

/** Ticks a planted catalyst seed waits before it may spawn (narrative pacing) */
export const STRATEGIC_CATALYST_SEED_DELAY_TICKS = 3;

/** Priority carried by catalyst seeds (1.0 = neutral) — a follow-up, not an interrupt */
export const STRATEGIC_CATALYST_SEED_PRIORITY = 0.6;

/**
 * The `sourceReactionId` a catalyst seed carries (THR-1497). One string, two readers:
 * `maybeSeedCatalyst` stamps it on the planted `PendingEncounterSeed`, and the seeding
 * site reads it back to attribute the query to `undertaking_catalyst` rather than
 * `encounter_seed`. Before this constant the site was registered in
 * `CONTENT_QUERY_SITES` and emitted by nothing — a catalyst seed's resolution was
 * traced as an aftermath seed's, so the `catalyst_seeded` live claim could never pass
 * and the census could never see the site light up.
 */
export const STRATEGIC_CATALYST_REACTION_ID = 'strategic_catalyst';

/**
 * Ticks between a work's completion and the meeting it arranged (THR-1519) — the
 * `dueTick` of a cell's `appointmentPayoff` is completion plus this. Longer than the
 * catalyst's three so the mortal has a road to walk and the leave margin has room to
 * mean something; inside `APPOINTMENT_PULL_HORIZON_TICKS` (24) so the lean starts
 * the moment the promise is made.
 */
export const UNDERTAKING_APPOINTMENT_DELAY_TICKS = 18;

/** Priority carried by a work's appointment seed — a promise outranks a wake (`STRATEGIC_CATALYST_SEED_PRIORITY`). */
export const UNDERTAKING_APPOINTMENT_SEED_PRIORITY = 0.8;

/**
 * The `sourceReactionId` a work's appointment seed carries (THR-1519). The
 * `STRATEGIC_CATALYST_REACTION_ID` pattern: one string the planter stamps and the
 * seeding site reads back, so the resolution is attributed to the undertaking and not
 * to an encounter ending.
 */
export const UNDERTAKING_APPOINTMENT_REACTION_ID = 'undertaking_appointment';

/** Ticks before unattended control states begin degrading */
export const STRATEGIC_CONTROL_NEGLECT_GRACE_TICKS = 10;

/** Degradation rate per tick after grace period expires (0-1 scale) */
export const STRATEGIC_CONTROL_DEGRADATION_RATE = 0.05;

// ─── Control upkeep — a hold is kept by working it (THR-1287) ───────
//
// A *hold* is a Location a mortal claimed through `control:claim` and keeps by
// commitment; a *Freehold* (`owns`, THR-1280/THR-1314) is property and has no clock.
// The two words are never interchangeable in player-facing prose.
//
// Before THR-1287 nothing anywhere reset `neglectTicks` or lowered `degradation`, so
// every hold collapsed at grace + 1/rate ticks whatever its holder did. Renewal is a
// side effect of the work the holder already does *on the thing they hold* — no new
// verb (THR-1392 ruled `hold` out), no new cell, no change to the loop above.

/**
 * The cells whose completion on a held Location renews the hold.
 *
 * `use` is THR-1439's harvest (holding court, drawing a tithe by hand) and
 * `change:raise` is improving the place. Both already cost the holder something and
 * both require them to be there; neither knows about stances, which is the point —
 * the rule lives at the lifecycle's completion arm, never inside a semantic.
 */
export const CONTROL_RENEWING_VARIANTS: readonly UndertakingVerbVariant[] = ['use', 'change:raise'];

/**
 * Lowest outcome band that renews a hold, compared by **rank on the `STEP_OUTCOMES`
 * ladder** — never by `isStepSuccess`, which admits `near_miss` (`unifiedAction.ts`)
 * and would leave this constant decorative.
 *
 * A failed harvest — a court held for nothing, a tithe refused — pays its costs and
 * renews nothing; the clock keeps running. That is the story, not an oversight.
 */
export const STRATEGIC_CONTROL_RENEWAL_MIN_BAND = 'success_at_cost';

/** Degradation recovered per renewal (0-1 scale) — five degrading ticks' worth. */
export const STRATEGIC_CONTROL_RENEWAL_RECOVERY = 0.25;

/** Significance of the recovery chronicle line — below the collapse's 0.5. */
export const CONTROL_RENEWAL_EVENT_SIGNIFICANCE = 0.4;

/**
 * The recovery chronicle line, beside the collapse message it pairs with
 * (`retireControl` renders *"<name> loses control: <displayName>"*).
 *
 * Emitted **only** when a renewal recovers degradation that had already begun — a
 * routine reset on a healthy hold is noise the player does not need.
 */
export const controlRenewalMessage = (actorName: string, targetName: string): string =>
  `${actorName} keeps their grip on ${targetName}`;

// ─── A held town is a faction position (THR-1448) ────────────────────
//
// A hold on a Realm's ground opens a **standing** with that Realm: the keeper is,
// in the crown's eyes, the one who keeps that town. The standing itself is a
// *reading* (`holdStanding.ts`) computed from the active stances and the political
// map; the one write is the `member_of` edge it opens, seeded with the reputation
// below. `rank` is never written — it is a derived cache with disagreeing writers
// (THR-1211), and `getDerivedMembershipRank` is the reader everyone uses.

/**
 * Reputation written **once** on the membership a hold opens — inside *subject* on
 * the realm ladder (`REALM_RANK_THRESHOLDS`: subject `0.15`, yeoman `0.30`), so the
 * keeper reads the ladder's own second rung the day the standing opens.
 *
 * Never topped up by renewal and never floored: doing the court's work is how the
 * rank climbs, keeping the town is only what opens the door. A keeper who never
 * answers the court slides toward *stranger* while still keeping the town — and the
 * town's own business keeps coming through the `requiresHold` supply arm regardless.
 */
export const HOLD_STANDING_REPUTATION_SEED = 0.2;

/**
 * Reputation seeded at world creation on a spotlight protagonist's starting Realm
 * membership (`worldSeed.ts`, THR-1620). Pinned to the hold seed so a named hero
 * and a town keeper both start as a *subject* on the realm ladder — above the
 * `stranger` rung whose `encounterAccess` is empty, so the court's quests reach
 * them. Tune independently if protagonists should start higher or lower.
 */
export const SEEDED_PROTAGONIST_MEMBERSHIP_REPUTATION = HOLD_STANDING_REPUTATION_SEED;

/**
 * The board term's weight on `computeTemperamentWeight` — same order as
 * `UNDERTAKING_TEMPERAMENT_AMBITION_WEIGHT`, so a keeper's work leans toward what
 * they hold without swamping the ambition and reach terms.
 *
 * Kill criterion (plan): keepers doing nothing but hold-work → halve this before
 * moving the share below.
 */
export const HELD_TOWN_AFFINITY_WEIGHT = 0.3;

/**
 * The term's value for the Realm's *other* holdings (and the Realm itself), as a
 * share of the held town's `1`. Everything else scores `0`, which is what makes the
 * term discriminate by construction — the opposite of the THR-1301 shape.
 */
export const HELD_REALM_AFFINITY_SHARE = 0.5;

/**
 * `degradation` → the word the sheet reads (Law 13 — the number stays on the trace
 * and the debug tab). Bands are upper bounds, ascending: a hold at or below the first
 * bound reads *firm*, at or below the second *slipping*, else *failing*.
 */
export const HOLD_GRIP_WORDS: ReadonlyArray<readonly [number, string]> = [
  [0.33, 'firm'],
  [0.66, 'slipping'],
  [1, 'failing'],
];

/** Significance of the chronicle line when a standing opens — the renewal line's 0.4. */
export const HOLD_STANDING_EVENT_SIGNIFICANCE = 0.4;

/** The chronicle line when a hold opens a standing with the Realm whose ground it sits on. */
export const holdStandingOpenedMessage = (actorName: string, townName: string, realmName: string): string =>
  `${actorName} keeps ${townName} for ${realmName}`;


// ─── Normalization ──────────────────────────────────────────────────

/**
 * Score floor — strategic candidates below this are rejected at generation, on the
 * family's own `[0, 1]` scale.
 *
 * Not the same quantity as `BOARD_SCORE_FLOOR`, and never pinned to it: this gates
 * which undertakings reach the board at all (a normalised weighted sum of role fit,
 * impact, travel and variety), while the board's floor gates whether the best entry
 * of *either* family, in EVT currency, is worth acting on. A comment in
 * `phaseAgentDecision.ts` used to say the two were pinned equal; they were `0.08`
 * and `1e-6`, and the claim was corrected with the cutover (THR-1349).
 *
 * `STRATEGIC_ENCOUNTER_SCORE_BRIDGE` — the `0.85` that clamped this family's score
 * into `[0.08, 0.851]` so contest B could compare it against an unbounded encounter
 * score — was deleted in the cutover commit, as THR-1292 §4 scheduled: the board is
 * the one currency, and the strategic family's `finalScore` is now only its own
 * ordering plus tie-break jitter.
 */
export const STRATEGIC_SCORE_FLOOR = 0.08;

// ─── Sacred routes (THR-1184) ───────────────────────────────────────

/**
 * Encounter templates a consecrated pilgrimage route unlocks at its destination.
 *
 * `strategic_establish_sacred_route` targets `['shrine', 'temple', 'town', 'city']`, but
 * every pilgrimage encounter is gated `['shrine', 'temple']` — so the two settlement
 * targets consecrated a route to a place that could never host the pilgrimage its own
 * completion prose promises ("Pilgrims will follow where the faithful walked first").
 * A location carrying an incoming `sacred_route` edge pools these regardless of subtype:
 * the eight ticks and 30 wealth buy the destination the encounter, which is the whole
 * fiction of the verb.
 *
 * Tunable (NFP #1): widening a route's payoff is editing this list, not the cache.
 * Ids are resolved through `getAnyEncounterById` and silently skipped when unknown,
 * so a retired template degrades to "no supplement" rather than breaking the pool.
 */
export const SACRED_ROUTE_DESTINATION_ENCOUNTER_IDS: readonly string[] = [
  'encounter.pilgrimage_trial',
];

/**
 * Edge types whose creation changes what encounters a location can host.
 *
 * Minting one of these must refresh the destination's encounter-cache entries, or the
 * new pool is invisible until some unrelated system happens to invalidate the cache.
 * Measured on seed 42 / medium at tick 120 before this wiring existed: four
 * `sacred_route` edges, of which exactly **one** destination had its pilgrimage pooled —
 * the other three sat inert behind a cache built before their route was minted, which is
 * the same "changes nothing" defect THR-1184 set out to fix, only harder to see.
 */
export const ENCOUNTER_POOL_INVALIDATING_EDGE_TYPES: ReadonlySet<string> = new Set([
  'sacred_route',
]);

// ─── Undertaking Checkpoints (THR-1292 §2) ──────────────────────────
//
// Checkpoint dice replace passive per-tick progress: an undertaking advances
// because a roll said so, not because a tick elapsed. Every number below is the
// plan's first-guess calibration — retune against the §2 Done-when (non-zero
// halts on both seeds) and record the values used.

/** Ticks between checkpoint dice on an active undertaking */
export const UNDERTAKING_CHECKPOINT_INTERVAL_TICKS = 6;

/**
 * Progress granted per advancing checkpoint.
 *
 * Chosen for parity with the pre-checkpoint world: the default project runs 18
 * ticks at 1 progress/tick, so an always-succeeding agent still finishes in three
 * checkpoints. What changes is variance, not expected duration.
 */
export const UNDERTAKING_PROGRESS_PER_ADVANCE = 6;

/** Difficulty used when a template authors no `checkpointDifficulty` (doc 2 owns per-kind values) */
export const UNDERTAKING_DEFAULT_CHECKPOINT_DIFFICULTY = 0.45;

/** Critical success advances this many times the ordinary step (capped at completion) */
export const UNDERTAKING_CRIT_ADVANCE_MULTIPLIER = 2;

/** Accumulated halts that force the abandon-or-escalate fork */
export const UNDERTAKING_HALT_RATCHET_N = 3;

/** Ratchet points a critical failure adds (an ordinary halt adds 1) */
export const UNDERTAKING_CRIT_FAIL_RATCHET_WEIGHT = 2;

/** Fork weight baseline — the disposition to press on before anything is known about the agent */
export const UNDERTAKING_ESCALATE_BASE = 0.35;

/** Fork weight added while the driving `pursues` ambition edge is still live */
export const UNDERTAKING_ESCALATE_AMBITION_TERM = 0.25;

/** How hard the courage axis pushes the fork (applied to `courage01 − 0.5`) */
export const UNDERTAKING_ESCALATE_COURAGE_WEIGHT = 0.4;

/** Push toward abandon per halt accumulated beyond the ratchet threshold */
export const UNDERTAKING_ESCALATE_HALT_PRESSURE = 0.1;

/** Escalate at or above this weight; abandon below it */
export const UNDERTAKING_ESCALATE_THRESHOLD = 0.5;

/** Stakes raised on escalation — added to the undertaking's checkpoint difficulty */
export const UNDERTAKING_ESCALATE_DIFFICULTY_DELTA = 0.1;

/**
 * Fail-safe backstop replacing the flat 18-tick timeout.
 *
 * Halts now legitimately extend an undertaking's duration and the ratchet is the
 * *designed* exit, so a timeout tuned to the old passive cadence would fire on
 * healthy work. This one only catches undertakings the ratchet somehow never
 * reaches (an actor frozen absent, a deferral loop) — NFP #4, not game feel.
 */
export const UNDERTAKING_TIMEOUT_TICKS = 60;

/**
 * PRNG stream multiplier for checkpoint dice (NFP #3).
 *
 * Deliberately not 59 or 53: `seed + tick*59` already feeds three phases as
 * nominally-independent generators and 53 feeds two, so those streams are
 * correlated. That defect is pre-existing and not widened here.
 */
export const UNDERTAKING_CHECKPOINT_STREAM_MULTIPLIER = 97;

/** Consecutive absence deferrals that convert to one halt — neglect with teeth, no new movement AI */
export const UNDERTAKING_ABSENCE_DEFERRAL_LIMIT = 3;

// `requiresLocation` has no default constant (THR-1294): every multi-tick template
// authors it, and a contract test (`undertakingRequiresLocation.test.ts`) holds that.
// Every authored value is `false`, on measurement. The plan (§5) named `true`, but
// nothing moves an agent toward its undertaking's stage — the binder (doc 3) shipped
// 2026-08-27 without a stage mover, and the board (doc 5) shipped without one too —
// so `true` gates the dice on presence nothing in the world can deliver. Measured on
// 150-tick medium runs with `true`: seed 42 rolled 50 of 736 checkpoints (686
// deferred `actor_absent`), seed 99 rolled 15 of 668; a tick-80 probe found 0 of 45
// owners at their stage. The gate itself (`isActorAtStage`, the absence-deferral
// halt) is implemented and unit-tested; a template that authors `true` gets it.

/** Default for `canRunBeside` when a template authors none (preserves pre-flag behavior) */
export const UNDERTAKING_DEFAULT_CAN_RUN_BESIDE = true;

// ─── Expiring location boosts (THR-1292 §3, initiative retirement) ──
//
// The retired `phaseInitiativeProgress` owned the *only* expiry for the festival
// boost. The folded festival undertaking still writes that boost, so the sweep
// rehomes into `phaseStrategicProjects` — and it is driven by this list rather
// than by a hardcoded property name, so a second expiring boost is a data edit.
//
// Each entry names a location property written with an `expiresAfterTicks`
// mutation hint. The writer stamps `<property>ExpiresAtTick`; the sweep clears
// both once the tick arrives.

/** Location properties that carry a timed expiry, swept by `phaseStrategicProjects`. */
export const EXPIRING_LOCATION_PROPERTIES: readonly string[] = ['festivalBoost'];

/** Suffix of the companion property holding the expiry tick. */
export const LOCATION_BOOST_EXPIRY_SUFFIX = 'ExpiresAtTick';

/** How long the folded festival undertaking's boost lasts (was INITIATIVE festival duration 10). */
export const FESTIVAL_BOOST_DURATION_TICKS = 10;

/** Magnitude of the folded festival undertaking's boost (was the initiative outcome's 0.5). */
export const FESTIVAL_BOOST_DELTA = 0.5;

// ─── Divine riders on undertakings (THR-1292 §3) ────────────────────
//
// The retired `action.initiative.inspire` / `.sabotage` wrote a scorer bonus and a
// force-fail coin flip. Retargeted onto undertakings they write a **one-shot**
// modifier consumed by the next checkpoint, so a god's nudge tilts one roll rather
// than deciding the outcome outright.

/** Modifier added to the next checkpoint roll by `action.undertaking.inspire`. */
export const UNDERTAKING_INSPIRE_MODIFIER = 0.15;

/** Modifier subtracted from the next checkpoint roll by `action.undertaking.sabotage`. */
export const UNDERTAKING_SABOTAGE_MODIFIER = 0.15;

/** Actor property carrying a pending inspire rider. */
export const UNDERTAKING_INSPIRE_FLAG = 'undertakingInspireBonus';

/** Actor property carrying a pending sabotage rider. */
export const UNDERTAKING_SABOTAGE_FLAG = 'undertakingSabotaged';

// ─── Moment surfaces (THR-1299 slice 2) ─────────────────────────────
//
// A moment is what a checkpoint *says* to the player — the setback, the
// doubling-down, the abandonment, the finish. Every moment lands as a TickEvent
// and as a record in `state.pendingUndertakingMoments`; these constants decide
// how loud each one is and how many the queue keeps.

/**
 * FIFO cap on `pendingUndertakingMoments`. Overflow drops the oldest record with a
 * `moment_surface{dropped}` trace — the `playerReceipts` idiom — so a headless run
 * where nothing acknowledges never grows unbounded.
 */
export const MOMENT_QUEUE_MAX = 8;

/**
 * TickEvent significance for an interrupt-tier moment. Sits above `phaseNarrative`'s
 * 0.8 chronicle threshold on purpose: a moment loud enough to interrupt the player
 * is a chronicle line by definition, and this is the one constant that makes it so —
 * no orchestrator threshold is touched.
 */
export const MOMENT_INTERRUPT_SIGNIFICANCE = 0.85;

/** Significance of a badge-tier setback (complication, abandonment) — chronicle-silent. */
export const MOMENT_SETBACK_SIGNIFICANCE = 0.55;

/** Significance of any other badge-tier moment (at-cost, fork, founding). */
export const MOMENT_BADGE_SIGNIFICANCE = 0.4;

/**
 * Significance of a badge-tier completion — the one moment class whose TickEvent
 * the lifecycle emits (it alone knows the christened name), not the checkpoint.
 * Was the literal `0.6` on that event before slice 2 named it.
 */
export const MOMENT_COMPLETION_SIGNIFICANCE = 0.6;

/**
 * How long an unacknowledged moment stays countable on a thread row's badge
 * (THR-1299 slice 4). Four days: long enough that a player who stepped away
 * finds the news, short enough that the badge is about what is happening now
 * rather than a ledger — the arc panel is the ledger.
 */
export const MOMENT_BADGE_RETENTION_TICKS = 48;

/** Most entries on the JourneyTab's arc-so-far strip (THR-1299 slice 4). */
export const MOMENT_ARC_STRIP_MAX = 12;

// ─── The calling (THR-1299 slice 5, THR-1281 §7b) ───────────────────
//
// A mortal's readable identity, derived — never stored as a stat — from their
// leading reach pair, their active ambition and their personality lean, scored
// against the naming table in `src/data/calling-content.ts`. Recompute is
// event-driven at three sites (ambition change, undertaking completion, tier
// promotion), never per tick, and a challenger replaces the incumbent only past
// both hysteresis gates below. Retune the feel here, not in the scorer.

/** Ambition term weight — the volatile input leads (review M1: deeds move it). */
export const CALLING_AMBITION_WEIGHT = 0.5;

/** Leading reach-pair term weight. */
export const CALLING_REACH_WEIGHT = 0.35;

/** Personality-lean term weight. */
export const CALLING_PERSONALITY_WEIGHT = 0.15;

/** Hysteresis floor — a calling holds at least this long before any challenger wins. */
export const CALLING_MIN_HOLD_TICKS = 36;

/** A challenger must beat the incumbent's *current* score by this margin. */
export const CALLING_SCORE_MARGIN = 0.15;

/**
 * TickEvent significance for a spotlight mortal's calling change — clears the
 * chronicle threshold, because a calling change IS a chronicle moment (ruling).
 * Set to 0 to apply the plan's kill criterion (static title, no chronicle claim).
 */
export const CALLING_CHANGE_SIGNIFICANCE = 0.85;

/** Title when no naming-table row matches the profile. */
export const CALLING_FALLBACK_TITLE = 'Wanderer';

// ─── The one prioritization board (THR-1292 §4) ─────────────────────
//
// An agent's decision *was* three sequential winner-take contests between
// scorers incommensurate by construction: the encounter score unbounded above,
// the strategic score clamped into [0.08, 0.851] by a single bridge constant.
// One clamp and one constant were the entire commensurability story, and the
// comparison itself was never traced.
//
// The board replaces that with a single ranking in one currency — **expected
// value per tick (EVT)** — which the encounter scorer already computes as
// `euRanking / totalCost`. Undertakings join *that* currency rather than
// inventing a third.
//
// It ships in `'shadow'`: the board scores every decision alongside the legacy
// contests and legacy still decides. Nothing below changes behaviour until the
// mode flips, and the flip is gated on measurement (see the cutover table).

/** How the board participates: scored not at all, scored-but-ignored, or deciding. */
export type UnifiedDecisionBoardMode = 'off' | 'shadow' | 'live';

/**
 * Board participation mode. **`'live'` since THR-1349 slice 3** — the one
 * prioritization board (THR-1292 §4) decides; contest B, its
 * `STRATEGIC_ENCOUNTER_SCORE_BRIDGE` clamp and the strategic-vs-encounter
 * comparison it performed were deleted in the same commit.
 *
 * It shipped `'shadow'` for a week by the plan's binding obligation — a redesign of
 * how agents choose that swaps in unmeasured is how a decision mix silently
 * collapses — and the cutover gate was run four times before this flipped:
 *
 * 1. THR-1292 slice 6: failed on seed 99 (4.1% undertaking share) — the undertaking
 *    desire multiplier was a hard constant. THR-1297 slice 5 and THR-1302 unpinned
 *    both of its inputs.
 * 2. THR-1301: green on both seeds, and still declined — the gate reads the share
 *    *between* families and could not see composition *within* one.
 * 3. THR-1349 passes 1–3: the variety term shipped (`BOARD_VARIETY_PENALTY_WEIGHT`),
 *    the neutral-desire branch shipped (`UNDERTAKING_NEUTRAL_DESIRE`), and a
 *    throughput gate was sized against the shipped arm's 892 starts as the loss
 *    the board could not afford.
 * 4. THR-1349 pass 4 (the design session) read the column no pass had read — what
 *    contest B actually *did*, which the census in `'shadow'` never reported because
 *    it reads the board's preference — and found the 892-start baseline was contest
 *    B choosing an undertaking on 42–46% of spotlight decisions (outside the
 *    `BOARD_UNDERTAKING_SHARE_RANGE` envelope) while letting one mortal carry eight
 *    to eleven concurrent undertakings. Against what the world did, the live board
 *    sits inside the envelope on both seeds, starts *more* encounters (472 → 692,
 *    389 → 627), idles the same or less (571 → 525, 847 → 417), and holds fewer
 *    undertakings per mortal. The one real loss — variety at a fixed start sample —
 *    was a knob (`BOARD_VARIETY_PENALTY_WEIGHT`, retuned in this commit). The
 *    census gates were re-derived from the design rather than from either arm
 *    (`CENSUS_STARTS_PER_MORTAL_PER_100_TICKS_FLOOR`, `CENSUS_DISTINCT_AT_SAMPLE_FLOOR`)
 *    and pass on both seeds under `'live'`; the closing PR carries the run.
 *
 * `'shadow'` and `'off'` remain legal values for debugging only — **neither is a
 * playable configuration any more.** With contest B gone there is no other selector
 * for undertakings: under `'shadow'` the board records and nothing starts a single
 * undertaking (measured: 0 starts on both seeds), and under `'off'` the board does
 * not run at all. A future scorer proposed to replace the board would need its own
 * shadow channel beside this one, not this mode.
 */
export const UNIFIED_DECISION_BOARD_MODE: UnifiedDecisionBoardMode = 'live';

/**
 * Live-mode idle threshold: a board whose best entry scores below this is empty.
 *
 * **This is an epsilon, not a tuning knob, and the difference is the whole note.**
 * Board score is expected value per tick. An option with *any* positive EVT is by
 * that currency's own definition worth more than standing still, so the honest
 * threshold is zero and this constant is only the float-noise guard around it.
 * Raising it would not be "tuning idleness" — it would be asserting that some
 * positive-value options are worth less than nothing, which the currency cannot
 * express.
 *
 * It shipped as `0.08`, "deliberately equal to `STRATEGIC_SCORE_FLOOR`", and that
 * was a **units error** — the same class the plan itself rejected when it refused
 * an 8× bridge scale as "not a units conversion". `STRATEGIC_SCORE_FLOOR` gates a
 * weighted score normalised to `[0, 1]`; board score is `EVT × desire ×
 * temperament`, whose median winner on seed 42 / 150 ticks is **0.0006**. The two
 * numbers were never in the same currency, so copying one across was arithmetic on
 * unlike units, and 0.08 landed at roughly the 92nd percentile of the quantity it
 * was gating.
 *
 * Measured at cutover (THR-1301), seed 42, 150 ticks, medium — idle share of all
 * decisions, against a legacy baseline of **28.7%**:
 *
 * | floor | idle | undertakings started | checkpoints |
 * |---|---|---|---|
 * | `0.08`  | **91.8%** | 30  | 73  |
 * | `0.001` | 64.2%     | 503 | 619 |
 * | `1e-6`  | **30.3%** | 586 | 618 |
 *
 * The 0.08 row is what a green census looked like while 92% of the world stood
 * still — see the `boardFamily` note in `phaseAgentDecision.ts` for why the gate
 * could not see it.
 */
export const BOARD_SCORE_FLOOR = 1e-6;

/**
 * Verb → payoff value, the v1 bridge until doc 2's per-kind rows land.
 *
 * This is the **same table** the legacy `worldImpact` score component reads
 * (`strategicActionCandidates.computeWorldImpact`), deliberately shared rather
 * than copied: a second copy would drift, and the board and the scorer it is
 * being measured against would then disagree about the same verb for a reason
 * nobody could see in either file.
 */
export const STRATEGIC_VERB_IMPACT: Readonly<Record<string, number>> = {
  create: 0.8,
  destroy: 0.7,
  change: 0.5,
  control: 0.6,
  gather_info: 0.3,
};

/** Payoff for a verb with no row above — the legacy table's `default`. */
export const STRATEGIC_VERB_IMPACT_DEFAULT = 0.3;

/** Verb-impact → `payoffValue` bridge scale. Doc 2's kind rows refine per kind. */
export const UNDERTAKING_PAYOFF_SCALE = 1.0;

/**
 * Board variety: how much of an undertaking's board score a fully-repeated
 * template gives up (THR-1349).
 *
 * The board's score is `EVT × desire × temperament` and carried no variety term
 * at all, while the legacy contest-B scorer subtracted
 * `STRATEGIC_VARIETY_PENALTY_WEIGHT × varietyPenalty` from a `[0, 1]` normalised
 * score. Plan §4 asserted that penalty would "survive as a candidate-generation
 * feature feeding EVT inputs"; it does not — `varietyPenalty` lands in
 * `ScoredStrategicCandidate.finalScore`, which the board never reads.
 *
 * **It enters multiplicatively, not by subtraction, and that is not a stylistic
 * choice.** `varietyPenalty` is a `[0, 1]` quantity and board score is an
 * EVT-scaled one whose median strategic entry is `1.9e-3`; subtracting `0.18 ×
 * penalty` from that would not discount a repeat, it would annihilate every
 * undertaking on the board. Copying a constant across two currencies is precisely
 * the units error `BOARD_SCORE_FLOOR` shipped and this file has now documented
 * twice, so the term is expressed as the *fraction of its score* a maximally
 * repeated candidate forfeits.
 *
 * It shipped at `0.18` — the same magnitude the legacy scorer applied, so the
 * relocation moved the mechanism without retuning it — and that value was never
 * calibrated on the live arm: PR #1724 measured `trades_with`, not variety at a
 * fixed sample. THR-1349's fourth pass measured it (distinct templates in the first
 * 300 starts, both seeds, live board, 150 ticks, medium):
 *
 * | weight | distinct @150 | distinct @300 | starts | undertaking share |
 * | -- | -- | -- | -- | -- |
 * | 0.18 | 23 / 24 | 27 / 32 | 331 / 404 | 21.4% / 27.9% |
 * | 0.35 | — | 32 / 32 | 345 / 370 | 22.2% / 26.6% |
 * | 0.5 | 27 / 25 | 31–36 / 35–36 | 297–300 / 408–421 | 19.8% / 27.5% |
 * | **0.7** | **27 / 27** | 36 / 36 | 303 / 324 | 18.3% / 24.8% |
 *
 * (seed 42 / seed 99; the 0.5 row spans two runs, which is the run-to-run spread.)
 * Against contest B's 36 / 41 at 150 and 45 / 45 at 300, the shipped weight was a
 * real loss; the term is a knob, and the family mix does not move with it — which
 * is what lets this retune ship inside the cutover rather than as a balance pass of
 * its own. The plan doc chose `0.5` on the 300-sample column, where the two upper
 * rows tie; at the 150-sample the census actually gates on (see
 * `CENSUS_VARIETY_SAMPLE_STARTS` for why 150), `0.7` is the plateau on both seeds
 * and `0.5` sits on the floor on seed 99, so `0.7` shipped. A candidate at full
 * penalty keeps 30% of its score.
 */
export const BOARD_VARIETY_PENALTY_WEIGHT = 0.7;

/**
 * Desire multiplier for a candidate whose template authors **no** motivations.
 *
 * `1.0` because it is the identity of a multiplier: a template that states no
 * axiological opinion should neither be preferred nor punished, it should simply
 * not move on this term. Any other value would be an opinion the content declined
 * to express, invented here.
 *
 * The alternative this replaced was not a choice anyone made — it was
 * `computeDesireScore([]) === 0` falling through the shared floor to `0.0112`,
 * which reads an unauthored set as active revulsion. See the note on
 * `computeBoardDesireMultiplier` for why that is inert for encounters and
 * ruinous for undertakings, where 35 of 64 templates were silent.
 *
 * THR-1377 authored those 35, so no *shipped* template reaches this value any
 * more (pinned by `undertaking-motivations.test.ts`). It is kept rather than
 * deleted because `motivations` remains optional on `StrategicActionTemplate` —
 * see the retention note on `computeBoardDesireMultiplier`. Treat a trace showing
 * this value as a signal that something authored a silent template, not as
 * routine.
 *
 * @range 0.5–1.5 (below 1 taxes silence, above 1 rewards it; neither is intended)
 */
export const UNDERTAKING_NEUTRAL_DESIRE = 1.0;

/**
 * Board mix: weight of "the agent's active ambition names this kind/verb".
 *
 * **Retuned 0.3 → 1.6 with THR-1525** (and the reach weight 0.2 → 0.8, the
 * centrality ceiling 0.5 → 1.2 beside it). The old weights were calibrated on the
 * signed desire reading, under which a flaw-leaning mortal's *encounter* desire sat
 * at the floor while undertakings kept their ambition boost, so the board handed
 * flaw-leaners to undertakings by default. About half the undertaking share the
 * census floors were measured against came from that defect. Once encounters read
 * both poles, the same weights gave 13.6% / 15.9% share and 2.3 / 2.8 starts per
 * mortal per 100 ticks (floor 4) on seeds 42 / 99. Sweep (150 ticks, medium,
 * ambition / reach / centrality → share, starts): 0.6/0.4/0.5 → 19%/13%, 3.1/2.2;
 * 2.0/1.0/0.5 → 22%/30%, 3.7/5.9; 1.2/0.8/1.0 → 27%/24%, 4.6/3.7;
 * 1.5/1.0/1.0 → 25%/27%, 4.3/4.4 (seed-42 variety sample unfilled);
 * 2.0/1.0/1.0 → 34.5%/29%, 6.5/5.2 (hugs the 0.35 ceiling); **1.6/0.8/1.2 →
 * 29.0%/30.7%, 5.3/5.1, census PASS**, which is where the pre-flip board sat
 * (28.9%/29.5%, 5.6/5.2). No single lever restored throughput: temperament alone
 * lifts share faster than starts, centrality alone barely moves either.
 */
export const UNDERTAKING_TEMPERAMENT_AMBITION_WEIGHT = 1.6;

/** Board mix: weight of the agent's reach affinity for the undertaking's reach. Retuned 0.2 → 0.8 with THR-1525 — see the ambition weight above. */
export const UNDERTAKING_TEMPERAMENT_REACH_WEIGHT = 0.8;

/**
 * Board desire: the **ceiling** of the undertaking ambition boost (THR-1302).
 *
 * Born equal to the encounter path's `AMBITION_REACH_BOOST` (0.5) and deliberately
 * a separate constant, which is what let THR-1525 raise it to 1.2 without moving
 * the encounter path (see `UNDERTAKING_TEMPERAMENT_AMBITION_WEIGHT` for the sweep).
 * Different meaning too: on the encounter path the boost is paid flat whenever
 * *any* pursued ambition cares about the candidate's reach; here it is the *most*
 * an undertaking can be paid, earned only by one sitting on its own ambition's
 * most-preferred reach.
 *
 * Separate rather than shared because the two are now different shapes, and
 * `getAmbitionBoostForEntry` is on the encounter ranking path — turning one knob
 * must not move the other. Retuning the board's undertaking pull relative to
 * encounters is what this constant is for (NFP #1).
 */
export const UNDERTAKING_AMBITION_CENTRALITY_BOOST = 1.2;

// ─── Cutover gate (measured, never asserted) ────────────────────────
//
// The THR-1277 method: headless CLI, seeds 42 **and** 99, ≥150 ticks, decision mix
// read from cumulative balance telemetry. The mode flips to `'live'` only when the
// shadow board's own rankings satisfy every row below on *both* seeds.
//
// Agreement with legacy is deliberately **not** a criterion. The board is a
// redesign; divergence is the point. What gates is distributional health — that
// the world the board would produce still has mortals doing a mix of things.

/** Undertaking share of spotlight decisions must land inside this range. */
export const BOARD_UNDERTAKING_SHARE_RANGE: readonly [number, number] = [0.10, 0.35];

/** Encounter share of spotlight decisions must stay at or above this floor. */
export const BOARD_ENCOUNTER_SHARE_FLOOR = 0.15;

/** Idle share of spotlight decisions must stay at or below this ceiling. */
export const BOARD_IDLE_SHARE_CEILING = 0.40;

/**
 * Undertaking **throughput** floor, stated per spotlight mortal: starts per
 * autonomous mortal per 100 ticks (THR-1349, fourth pass — the design session).
 *
 * ## What the number it replaces was made of
 *
 * This file previously carried `CENSUS_UNDERTAKING_START_FLOOR = 700`, an absolute
 * count sized against the shipped `'shadow'` arm's 892 / 891 starts. The design
 * session read the `legacyWinner` column of `decision_board_comparison` — what
 * contest B actually *did*, which the census in `'shadow'` never reported because it
 * reads the board's preference — and found those starts were contest B choosing an
 * undertaking on **42–46% of spotlight decisions** (outside the
 * `BOARD_UNDERTAKING_SHARE_RANGE` envelope above) and letting one mortal carry
 * **eight to eleven concurrent undertakings**, because nothing but
 * `project_already_active` gates a start. The floor protected a stacking artefact.
 *
 * ## Why per mortal, and why 4
 *
 * An absolute floor is a statement about population size as much as behaviour. A
 * per-mortal rate is a statement about a life: a spotlight mortal begins a new
 * undertaking about every two days (12 ticks a day; the calling's own hold is 36
 * ticks), which is one every ~25 ticks, or 4 per 100. Measured, 150 ticks, medium:
 *
 * | arm | seed 42 | seed 99 |
 * | -- | -- | -- |
 * | `'shadow'` (contest B) | 21.9 | 22.0 |
 * | `'live'` (the board) | 8.1 | 10.0 |
 *
 * The floor sits at roughly half the board's rate and a fifth of the artefact's —
 * headroom in the direction the gate guards, derived from the design rather than
 * from either arm. The census divides starts by the mean count of
 * `isAutonomousDecisionActor` mortals it sampled per tick, so the gate reads the
 * same population the decision loop runs.
 */
export const CENSUS_STARTS_PER_MORTAL_PER_100_TICKS_FLOOR = 4;

/**
 * The fixed start sample **variety** is measured at (THR-1349, fourth pass).
 *
 * The previous variety gate, `CENSUS_DISTINCT_TEMPLATE_FLOOR = 30`, counted distinct
 * templates over a whole run, and its own note conceded that distinct count tracks
 * sample size — 39 over 495 starts passed as readily as 48 over 891. Measured at a
 * *fixed* sample the two arms separate for the right reason.
 *
 * **Why 150, and why it is derived rather than chosen.** The sample must be one that
 * every arm passing the throughput floor beside it can *fill*, or the variety gate
 * silently becomes a second throughput gate wearing the wrong name — the vacuity this
 * file has shipped twice. `CENSUS_STARTS_PER_MORTAL_PER_100_TICKS_FLOOR = 4` over the
 * ~27 autonomous mortals of a medium world across the 150-tick census guarantees
 * ~162 starts, so 150 is the largest sample the throughput floor underwrites. The
 * plan doc first wrote 300; the live board at its calibrated weight starts 297–324
 * on seed 42 and the gate reported "sample never filled" while the throughput gate
 * beside it passed — the exact double-counting this derivation rules out. Corrected
 * at execution with the reasoning recorded on the plan and the ticket.
 */
export const CENSUS_VARIETY_SAMPLE_STARTS = 150;

/**
 * Distinct undertaking templates among the first `CENSUS_VARIETY_SAMPLE_STARTS`
 * starts (THR-1349, fourth pass).
 *
 * Measured, medium, 150 ticks, distinct templates in the first 150 starts, seeds
 * 42 / 99:
 *
 * | arm | distinct @150 |
 * | -- | -- |
 * | contest B (the shipped path, before the cutover) | 36 / 41 |
 * | the board, `BOARD_VARIETY_PENALTY_WEIGHT = 0.18` (uncalibrated) | 23 / 24 |
 * | the board at `0.5` | 27 / 25 |
 * | the board at `0.7` (shipped) | 27 / 27 |
 *
 * `25` is placed so the shipped path and the calibrated board pass, and the
 * uncalibrated board fails on both seeds — a gate that can tell the calibrated board
 * from the uncalibrated one is the falsification this number needs. It is deliberately
 * not placed to admit the 0.18 arm: the variety loss at that weight was measured, and
 * a gate that hides a measured loss is the vacuity this file has shipped twice (see
 * `BOARD_SCORE_FLOOR`). The margin at the shipped weight is two templates on each seed;
 * a retune that closes it is a retune the census should refuse.
 *
 * The trade-route count that motivated the ticket stays *reported*, never gated: the
 * healthy baseline is 1 and 0 on the two seeds, and THR-1348 owns the route economy.
 *
 * **Applied to the mean over the census seeds, not per seed** (THR-1383 amendment,
 * 2026-09-02). A mint-lane change that touched nothing on the board moved seed 99 from
 * 26 to 24 while seed 42 stayed at 28; the same build reads 31 on seed 123 and 17 on
 * seed 7. A single seed's count carries ±2 of chaos, which is the whole margin above.
 * The mean over the default pair (26) still separates the calibrated board from the
 * uncalibrated one (23.5) and from contest B (38.5), which is the discrimination the
 * floor exists for; the per-seed number is reported beside it so a collapse on one
 * seed is still visible.
 */
export const CENSUS_DISTINCT_AT_SAMPLE_FLOOR = 25;

/**
 * Census ceiling on the busiest mortal's active undertakings at run end (THR-1387).
 *
 * Equal to `UNDERTAKING_MAX_ACTIVE_PER_ACTOR` by construction — the census reads
 * the number the cap enforces, so a cap that stopped enforcing (a new start path
 * that bypasses candidate generation, say) reds the census rather than printing a
 * larger number nobody reads. Reported as max + top-8 + mean either way.
 */
export const CENSUS_MAX_ACTIVE_PER_MORTAL_CEILING = UNDERTAKING_MAX_ACTIVE_PER_ACTOR;

/** Control-deletion gate (§6): undertaking share must have *grown* past this floor. */
export const DECISION_MIX_FLOOR_UNDERTAKING_SHARE = 0.12;

/** Control-deletion gate (§6): the deletion must not convert control churn into idleness. */
export const DECISION_MIX_IDLE_CEILING = 0.40;

/** How many board entries the comparison trace carries. */
export const BOARD_TRACE_TOP_N = 5;

// ─── Motive Gate (THR-1297 §2) ──────────────────────────────────────

/**
 * The destroy motive vocabulary — the complete set a template may name.
 *
 * Exported as data (not only as a type) because the registry's schema gate checks
 * membership at test time, and a type cannot be iterated. Adding a fifth motive is
 * a two-line edit here plus a reader in `undertakingMotive.ts`; the gate then holds
 * the new member to the same standard as the four without further edits.
 */
export const MOTIVE_GATE_KINDS = [
  'rivalry',
  'grudge',
  'contested_ambition',
  'faction_war',
] as const;

/**
 * How many rejection reasons the candidate-board trace carries.
 *
 * The board trace has always reported `candidatesRejected` as a bare count, which
 * makes every refusal reason — including the motive gate's, whose fail-soft row says
 * "never a silent skip" — invisible from outside. The list is capped for the same
 * reason `BindingDecisionTrace.rows` is: the count stays exact, the detail is bounded.
 */
export const STRATEGIC_BOARD_TRACE_REFUSAL_CAP = 8;

// ─── Target selection reach (THR-1310) ──────────────────────────────
//
// `findValidTargets` resolves a scanning target rule — `location_subtype` and its
// three siblings — by walking the whole graph, filtering, and keeping the first N in
// **insertion order**. Insertion order is worldgen order, which is identical for every
// agent, so every agent pursuing the same ambition proposed the same distant site and
// the near ones were sliced away before scoring ever saw them.
//
// Measured at THR-1297 slice 5, seed 42 / medium / 150 ticks: with the wilderness chart
// verbs gated on presence (`requiresLocation: true`) the `chart_find` kind produced
// **nothing at all** — 0 completed, 0 treasure maps, 0 clues — because the site an agent
// was sent to was never the site it stood near. Slice 5 shipped `requiresLocation: false`
// to buy liveness, which removed the stage requirement rather than making the stage
// reachable.
//
// **The fix is ordering, not a second penalty.** The cap is applied to a set sorted by
// hex distance from the acting agent, so what survives is the nearest N rather than the
// oldest N. `travelPenalty` (see `STRATEGIC_TRAVEL_PENALTY_WEIGHT`) still does all the
// *scoring* of distance and is deliberately not duplicated here — a hard exclusion
// radius would have been a second, uncalibrated distance term, and on a sparse map it
// could empty a target set that the scan had legitimately filled.
//
// The caps below preserve each rule's shipped value exactly (NFP #6, additive): this
// sweep re-points *which* targets survive, never *how many*, so the golden comparison
// has one variable in it.

// ─── Hunts (THR-1560, plan doc `Docs/plans/2026-09-23-hunts.md`) ─────────────────

/** A lair this close (hexes) to a mortal's settlement home is a reason to hunt its beast (THR-1533). */
export const HUNT_THREAT_RADIUS_HEXES = 2;
/** The monster object's tier for the grid tables, by its lair's tier. */
export const HUNT_TIER_BY_LAIR: Readonly<Record<'major' | 'legendary', 1 | 2 | 3>> = { major: 2, legendary: 3 };
/** The secret type tracking a beast mints (an existing `SecretType`). */
export const HUNT_TRACK_SECRET_TYPE = 'hidden_weakness';
/** The tracking mark's magnitude — sets its tier, revelation risk and decay. */
export const HUNT_TRACK_MARK_MAGNITUDE = 0.5;
/** The hunt payoff's `pullMult`; the lever when hunters are near but outvoted on the road. */
export const HUNT_APPOINTMENT_PULL_MULT = 1.0;
/**
 * The hunt row's `delayTicks`: time to travel from wherever the hunt was prepared to the
 * den. The default appointment delay (18) puts a far hunter in the `lost` regime, where
 * the pull is zero — and far beasts are the case the scan cap exists for.
 */
export const HUNT_APPOINTMENT_DELAY_TICKS = 48;
/**
 * `STRATEGIC_TARGET_SCAN_CAPS.monster`: at least the living-monster count on every preset.
 * Measured at 300 ticks on seed 42 (THR-1560): medium 34, large 95, epic 120 — so the
 * plan's 64 was raised to 128 to keep the epic preset whole.
 */
export const HUNT_TARGET_SCAN_CAP = 128;

/**
 * How many targets each graph-scanning target rule returns, after proximity ordering.
 *
 * Keyed by `StrategicTargetRule['type']` — and, for the `object` rule, optionally by an
 * object type id (THR-1560): `findValidTargets` reads `caps[rule.objectTypeId] ?? caps.object`,
 * so a type whose objects are few but far (a monster) keeps its own cap. Only rules that
 * scan the whole graph appear —
 * `self`, `faction`, `trade_route` and `hex_region` are bounded by graph structure and
 * need no cap. `colocated_actor` is listed because it carries a cap, but it is already
 * proximity-bounded by construction (it reads one location's `located_at` edges), so it
 * is capped without being reordered.
 */
export const STRATEGIC_TARGET_SCAN_CAPS: Readonly<Record<string, number>> = {
  any_location: 5,
  location_subtype: 8,
  sublocation_type: 5,
  actor_with_trait: 5,
  colocated_actor: 5,
  // THR-1309. Small because both arms of the rule are naturally small: a commander
  // holds very few bands, and a rival only needs the nearest few to have a real choice.
  group_node: 5,
  // THR-1392: every object of a type in the world, nearest first. Eight, so a cell
  // see a real choice without pricing the whole map.
  object: 8,
  // THR-1560: the monster type's own scan. A scarred mortal's beast is rarely among
  // their eight nearest, and the cut runs before any gate, so the reasoned beast would
  // never be seen. Bounded by the living-monster count, not the map.
  monster: HUNT_TARGET_SCAN_CAP,
};

/**
 * Distance assigned to a target whose hex cannot be resolved (NFP #4, fail-soft).
 *
 * Deliberately sorts such a target **last** rather than dropping it: a node with no
 * resolvable hex is still a legal target, and dropping it would let this sweep empty a
 * target set that the pre-THR-1310 scan filled — turning a targeting fix into a
 * liveness regression. Same treatment when the *acting agent's* hex is unresolvable, in
 * which case there is no proximity information at all and insertion order is kept.
 */
export const STRATEGIC_TARGET_UNRESOLVED_HEX_DISTANCE = Number.MAX_SAFE_INTEGER;

// ─── The T2 undertaking tier (THR-1308) ─────────────────────────────
//
// T2's objects are *places*, which is the whole reason this tier needed a new op:
// every T1 kind's object was an edge, a possession or an actor-side record, and none
// of those needed a node minted at a hex.

/**
 * The `LocationSubtype` a route-identity node carries.
 *
 * Named rather than inlined because three writers/readers have to agree on it — the
 * minting op, the blockade verb that finds the node again, and the display tables
 * keyed by subtype. A literal in three files is the drift this constant prevents.
 */
export const ROUTE_IDENTITY_SUBTYPE = 'trade_route';

/**
 * Seed prosperity for a settlement founded by `create_location`.
 *
 * Deliberately below `INITIAL_PROSPERITY.hamlet` (20 at worldgen): a place founded
 * inside the run is a season old, not a generation old, and `phaseProsperity` grows
 * it from here on the same curve as everywhere else. Starting it level with a seeded
 * hamlet would hand the founder the outcome the undertaking's checkpoints are there
 * to make them earn.
 */
export const FOUNDED_SETTLEMENT_INITIAL_PROSPERITY = 8;

/**
 * Hex ring searched for an unclaimed site when founding a place-tier location.
 *
 * A founded settlement lands on the founder's own hex when nothing is there, and
 * otherwise on the nearest empty hex within this radius — "an unclaimed hex adjacent
 * to demand", as the plan puts it. Zero would make the verb fail wherever the founder
 * is standing somewhere that already exists, which is nearly everywhere agents are.
 */
export const FOUNDED_SETTLEMENT_SITE_SEARCH_RADIUS = 2;

// ─── The T3 undertaking tier (THR-1309) ─────────────────────────────
//
// T3's objects are *organisations* — people who answer to someone. T1 minted records
// and edges, T2 minted places; this tier mints the one thing that can act back.

/**
 * How many companions a raised warband musters beyond its commander.
 *
 * `createGroup` refuses below `GROUP_MIN_MEMBERS` (2, counting the leader), so this
 * is the authored intent rather than the floor: a warband is meant to read as a
 * force, and a commander plus one is a pair. Capped by `GROUP_MAX_MEMBERS` inside
 * `createGroup`, so raising the number here can never overflow the roster.
 */
export const WARBAND_TARGET_MEMBER_COUNT = 5;

/**
 * The cast key a raised warband's recruits fill.
 *
 * Named rather than inlined because two files have to agree on it exactly — the
 * template that authors the slot and the completion dispatch that reads the ledger
 * back by `castKey`. A literal in both places is a silent empty roster the moment
 * either is renamed: the ledger read would match nothing, `raiseWarband` would fall
 * through to colocation, and the failure would look like an empty field rather than
 * a typo.
 */
export const WARBAND_RECRUIT_CAST_KEY = 'recruit';

/**
 * Starting cohesion for a raised warband.
 *
 * Deliberately above `GROUP_COHESION_START_BASE` (0.55): a company that forms because
 * strangers fell in together starts at the base, but a warband was *recruited* — the
 * undertaking's checkpoints are the recruiting, and the commander who passed them has
 * already done the work that cohesion measures. Not so high that upkeep never bites;
 * the band still frays if it is led badly.
 */
export const WARBAND_INITIAL_COHESION = 0.7;

/**
 * The dissolution reason a suborned warband records.
 *
 * Reuses the existing `betrayal` member rather than widening `DissolutionReason` with
 * a `suborned` synonym: buying a band's captains *is* the band turning on its
 * commander, which is what `betrayal` already means and what every existing consumer
 * of the reason already handles. A new member would need every one of those consumers
 * revisited to earn a distinction the fiction does not actually make.
 */
export const SUBORNED_WARBAND_DISSOLUTION_REASON = 'betrayal' as const;

// ─── Verb × object type (THR-1392) ──────────────────────────────────
//
// The undertaking model. `cells` — the live model since THR-1403 (2026-09-08) —
// enumerates verb × object-type cells over the world's own objects
// (`src/data/undertaking-objects.ts`, `src/engine/undertakingResolver.ts`), derived
// per mortal by the division rule (`src/engine/divisionRule.ts`). `templates` is the
// retired authored-kind-row model, kept as the legacy arm the review levers and the
// contract tests still start by id; nothing on the board walks it.

export type UndertakingModel = 'templates' | 'cells';
export const UNDERTAKING_MODEL: UndertakingModel = 'cells';

/** The closed verb set. `control` resolves to `claim` or `seize` by ownership. */
export const UNDERTAKING_VERBS: readonly UndertakingVerb[] = ['create', 'change', 'use', 'control', 'destroy', 'observe'];

/** Every variant a cell may name — the verbs, with `control` split. */
export const UNDERTAKING_VERB_VARIANTS: readonly UndertakingVerbVariant[] = [
  'create', 'change:raise', 'change:lower', 'use', 'control:claim', 'control:seize', 'destroy', 'observe',
];

/** The legacy `StrategicVerb` each undertaking verb reads as on shared traces and history. */
export const STRATEGIC_VERB_OF_UNDERTAKING_VERB: Readonly<Record<UndertakingVerb, StrategicVerbForCells>> = {
  create: 'create', change: 'change', use: 'change', control: 'control', destroy: 'destroy', observe: 'gather_info',
};

/** Which verb variants require a quarrel with the object's holder. */
export const MOTIVE_GATED_VERBS: readonly UndertakingVerbVariant[] = ['control:seize', 'change:lower', 'destroy'];

/** The cell's default ownership rule per variant. */
export const OWNERSHIP_BY_VERB: Readonly<Record<UndertakingVerbVariant, UndertakingOwnership>> = {
  create: 'any', 'change:raise': 'own', 'change:lower': 'other', use: 'own', 'control:claim': 'unowned', 'control:seize': 'other', destroy: 'other', observe: 'any',
};

type PerTier = readonly [number, number, number];

/** Checkpoint difficulty by verb variant and object tier — inside the existing tier bands. */
export const UNDERTAKING_VERB_DIFFICULTY: Readonly<Record<UndertakingVerbVariant, PerTier>> = {
  create: [0.45, 0.5, 0.55], 'change:raise': [0.4, 0.45, 0.5], 'change:lower': [0.5, 0.55, 0.6], use: [0.35, 0.4, 0.45],
  'control:claim': [0.4, 0.45, 0.5], 'control:seize': [0.55, 0.6, 0.6], destroy: [0.5, 0.55, 0.6], observe: [0.35, 0.4, 0.45],
};

/**
 * The board's payoff by verb variant and object tier. Every value sits inside
 * `UNDERTAKING_TIER_PAYOFF_BANDS` for its tier (T1 0.4–0.9, T2 0.9–1.6, T3 1.3–2.2;
 * pinned by `undertaking-objects.test.ts`); destroy and seize sit at the band's top.
 */
export const UNDERTAKING_VERB_PAYOFF: Readonly<Record<UndertakingVerbVariant, PerTier>> = {
  create: [0.7, 1.3, 1.8], 'change:raise': [0.6, 1.1, 1.6], 'change:lower': [0.8, 1.4, 2.0], use: [0.5, 1.0, 1.5],
  'control:claim': [0.7, 1.3, 1.8], 'control:seize': [0.9, 1.6, 2.2], destroy: [0.9, 1.6, 2.2], observe: [0.45, 0.95, 1.4],
};

/**
 * Project length in checkpoints; `0` means instant. `control × location` is the sustained
 * mode, not a project. T1/T2/T3 = 2/3/4 checkpoints = 12/18/24 progress at
 * `UNDERTAKING_PROGRESS_PER_ADVANCE` 6, restoring the documented 18 at T2 (THR-1403) —
 * the comment above `STRATEGIC_DEFAULT_PROJECT_WORK_TICKS` has said "3 checkpoints = 18"
 * since before this change; the two now agree. Expected finish share at p = 0.5 with
 * ratchet 3 ≈ 0.69 / 0.45 / 0.34 for T1 / T2 / T3 (THR-1403 calibration, measured on the
 * closeout).
 */
export const UNDERTAKING_VERB_DURATION: Readonly<Record<UndertakingVerbVariant, PerTier>> = {
  create: [2, 3, 4], 'change:raise': [2, 3, 4], 'change:lower': [2, 3, 4], use: [0, 0, 0],
  'control:claim': [2, 3, 4], 'control:seize': [2, 3, 4], destroy: [2, 3, 4], observe: [0, 0, 0],
};

/** What seizing anything registers as to the grievance lane. */
export const HARM_ON_SEIZE: HarmClassForCells = 'holding_seized';
/** What lowering another's thing registers as: it is still theirs, and the poorer for it. */
export const HARM_ON_LOWER: HarmClassForCells = 'property_destroyed';

/** The share of a type's objects that may fall to the default tier before the slice fails. */
export const TIER_DEFAULT_SHARE_MAX = 0.1;

/** How many authored flavour variants one cell may carry before it is a pack again. */
export const CELL_OVERRIDE_MAX_PER_CELL = 3;

/** The tier an object falls to when its type's source is missing (traced `undertaking_tier_defaulted`). */
export const UNDERTAKING_DEFAULT_TIER = 2 as const;

// ─── The capability rider (THR-1440) ────────────────────────────────
//
// Christian's standing rider on the grid (THR-1397, 2026-09-03): *"a completed
// undertaking grows capability in the Reach it leaned on"*. It binds every cell on
// the grid rather than any one band, which is why it lives with the cell tables and
// not inside a band's constants.

/**
 * The ceiling a mortal's `domainCapabilities[reach]` may reach.
 *
 * **Not a new number** — this is the ceiling `generateDomainCapabilities` has always
 * clamped its boosted reaches to in `worldSeed.ts`, named here and imported there so
 * the seeder and the only other writer of that field cannot drift to two ceilings.
 * The scale is the raw 0–100 one (`LEARN_SPELL_CASTER_VEIL_FLOOR` above records the
 * measurement that settled it), not the 0–1 several plans have guessed at.
 */
export const CAPABILITY_MAX = 100;

/**
 * What one completed undertaking adds to the Reach it leaned on, by object tier.
 *
 * Deliberately conservative on the raw 0–100 scale: the capability sigmoid is flat
 * above ~20, so a T2 work moving a mid-competent Reach by 1 is a step a player feels
 * over a season of work rather than a level-up. Growth is the *story's* reward for
 * finishing, so only a `completed` outcome pays it — a failed or abandoned work grows
 * nothing.
 *
 * Tuning lever: raise these if the census (`npm run census:cells`) shows a 150-tick
 * run producing no tier crossings at all; lower them if a protagonist saturates.
 */
export const UNDERTAKING_COMPLETION_CAPABILITY_GROWTH: PerTier = [0.5, 1, 2];

/** Route tier by hex length of the pair: ≤ first is T1, ≤ second T2, longer T3. */
export const UNDERTAKING_ROUTE_TIER_HEX_BANDS: readonly [number, number] = [3, 6];
/** Company tier by roster size. */
export const UNDERTAKING_COMPANY_TIER_ROSTER_BANDS: readonly [number, number] = [3, 8];
/** Faction tier by member count. */
export const UNDERTAKING_FACTION_TIER_MEMBER_BANDS: readonly [number, number] = [5, 15];
/** Agreement (mark) tier by the edge's `magnitude`. */
export const UNDERTAKING_MARK_TIER_MAGNITUDE_BANDS: readonly [number, number] = [0.4, 0.7];
/** Army tier by roster size. */
export const UNDERTAKING_ARMY_TIER_ROSTER_BANDS: readonly [number, number] = [5, 20];
/** Standing tier by the `reputation_with` score's distance from neutral (0.5). */
export const UNDERTAKING_STANDING_TIER_DISTANCE_BANDS: readonly [number, number] = [0.15, 0.3];
/**
 * Standing tier from a `relates_to` sentiment's magnitude (|−1..1|) when no
 * `reputation_with` score exists for the pair (THR-1436) — the seeded relationship is
 * the fallback the score overrides. Mirrors the distance bands above.
 */
export const UNDERTAKING_STANDING_TIER_SENTIMENT_BANDS: readonly [number, number] = [0.3, 0.6];
/**
 * Item tier by `subcategory` class when the artifact carries no stamped `tier`
 * (THR-1403) — a stamped tier always wins, this is the fallback `itemTier` reads in
 * `undertaking-objects.ts`. Subcategory spellings read from `reward-attachment-catalog.ts`.
 * Typed as `1 | 2 | 3` rather than importing `UndertakingObjectTier` from
 * `undertaking-objects.ts`, which already imports this module for its constants.
 */
export const ITEM_TIER_BY_CLASS: Readonly<Record<string, 1 | 2 | 3>> = {
  arms: 1, vestments: 1, tools_instruments: 1, provisions: 1,
  tomes_scrolls: 2, relics_talismans: 2, mounts_beasts: 2,
};

/** `create × place` with no override mints this type; a cell override names another. */
export const UNDERTAKING_DEFAULT_PLACE_TYPE_ID = 'sublocation-type.workshop';
/** `create × location` with no override founds this subtype (settlement class). */
export const UNDERTAKING_DEFAULT_LOCATION_SUBTYPE = 'hamlet';
/**
 * `change × location`: prosperity added (raise) or removed (lower) per completion.
 * Settlement prosperity is a 0–100 value, so this is points on that scale, clamped to
 * [0, 100] (THR-1862 — it was 0.1 against a [0, 1] clamp, which set a town at 48 to 1).
 * For scale: the god's Bless the Harvest is +12, Open the Markets +6.
 */
export const UNDERTAKING_CHANGE_PROSPERITY_DELTA = 10;
/** Upper bound of settlement `prosperity` (the 0–100 scale every economy phase writes). */
export const SETTLEMENT_PROSPERITY_MAX = 100;
/**
 * `change × location` on any other named property (a cell override may name one): those
 * are 0–1 values, so the delta and clamp stay on the unit scale.
 */
export const UNDERTAKING_CHANGE_UNIT_PROPERTY_DELTA = 0.1;
/**
 * `destroy × location`: prosperity is floored here and the subtype becomes `ruins`.
 * On the 0–100 prosperity scale this is effectively zero ("ruined ≈ nothing left"), which is
 * the intent; the holding tithe reads it the same way (THR-1862).
 */
export const RUINED_SETTLEMENT_PROSPERITY_FLOOR = 0.1;
/** `change × standing`: reputation delta per completion (raise +, lower −). */
export const UNDERTAKING_STANDING_DELTA = 0.15;
/** `destroy × standing`: the quarrel's reputation blow, beside the `hostile_to` edge. */
export const UNDERTAKING_QUARREL_STANDING_DELTA = -0.3;
/** `create × agreement` with no override: the mark's secret type and magnitude. */
export const UNDERTAKING_DEFAULT_MARK_SECRET_TYPE = 'indiscretion';
export const UNDERTAKING_DEFAULT_MARK_MAGNITUDE = 0.5;
/** `create × army` with no override: the warhost's strength (0–1). */
export const UNDERTAKING_DEFAULT_WARHOST_STRENGTH = 0.5;
/** `observe × anything`: the intelligence key the survey writes. */
export const UNDERTAKING_OBSERVE_INTELLIGENCE_TYPE = 'observed';
/**
 * `create × faction` with no override founds this order. The four content-id lists
 * point at the generic guild content every founded order runs (THR-1309) — an order
 * founded with unresolvable ids would be live by every dashboard and inert in play.
 */
export const UNDERTAKING_DEFAULT_FACTION_SEED: StrategicFactionSeed = {
  factionType: 'guild',
  nameTemplate: '{actor}\'s Company',
  description: 'An order founded by one mortal\'s work, taking its name and its purpose from its founder.',
  themeColor: '#8a6a1e',
  locationTypes: ['town', 'city', 'capital'],
  joinEncounterTemplateId: 'ag.join',
  promotionEncounterTemplateId: 'ag.promotion',
  questTemplateIds: ['ag.quest.escort_caravan', 'ag.quest.recover_artifact', 'ag.quest.wilderness_survey', 'ag.senior.bounty_hunt'],
  socialTemplateIds: ['ag.social.tavern_tales', 'ag.social.mentor', 'ag.social.rivalry'],
};
/** `undo × faction`: ticks until the planted schism resolves. */
export const UNDERTAKING_SCHISM_RESOLUTION_DELAY_TICKS = 12;

// ─── The ownership of people-things (THR-1438) ──────────────────────
//
// Seven cells that change who commands a group of people. Every knob below is a
// consequence Christian decided on THR-1397; none of them is a difficulty (the verb
// tables already own that) and none is a probability (the checkpoint ladder rolled
// before any of this is read).

/**
 * A mutiny is only possible while the company's cohesion already reads *frayed* or
 * worse — the cohesion system decides when a band is coming apart, and this cell only
 * notices. Deliberately the group ladder's own threshold rather than a second number:
 * a mutiny window that could drift away from the word the roster shows the player
 * would make the UI lie about eligibility.
 */
export const COMPANY_MUTINY_COHESION_MAX = GROUP_FRAY_THRESHOLD;

/** What a mutiny costs the company's cohesion, on top of the deposing itself. */
export const COMMAND_SEIZED_COHESION_DELTA = -0.1;

/**
 * The `will_succeed.priority` a candidacy files with, by the band the work landed on.
 * A band absent from this table files **nothing** — standing for a seat and being
 * taken seriously are one act, so a work that went badly leaves no weak claim behind.
 *
 * Both values sit below `NOTABLE_HEIR_PRIORITY` below `ANOINTMENT_PRIORITY`: the god's
 * card outranks a notable's heir outranks a mortal's bid outranks the derived ladder.
 * Christian's veto handle is exactly these three numbers — *"a mortal's bid beats the
 * god's card"* is a swap, not a rewrite.
 */
export const CANDIDACY_PRIORITY_BY_BAND: Readonly<Record<string, number | undefined>> = {
  critical_success: 2,
  success: 1,
};

/** The priority the god's anointment writes on its `will_succeed` edge. Highest by design. */
export const ANOINTMENT_PRIORITY = 10;

/** The priority a notable's designated heir writes. Below the god, above any mortal's bid. */
export const NOTABLE_HEIR_PRIORITY = 5;

/**
 * The `reputation_with` the faction docks a failed usurper or a failed coup.
 *
 * **Half of `REPUTATION_WITH_MAX_DELTA_PER_OUTCOME` (0.15), and that is the whole
 * reason for the number.** The plan pinned 0.15 here; measured at execution, the
 * reputation writer caps every single outcome's delta at exactly 0.15, so a 0.15 base
 * doubled on a `critical_failure` was capped straight back to 0.15 — the two failure
 * arms would have been indistinguishable, and the doubling a silent no-op. (The test
 * `costs twice as much standing on a critical failure` is what caught it, which is why
 * a controlled arm has to confirm the perturbation actually landed.)
 *
 * So: a plain failure costs half of what one outcome may ever cost a mortal's standing,
 * and a critical failure costs the whole of it. Raising this above 0.075 does not make
 * a critical failure hurt more — it only stops it hurting *differently*.
 */
export const USURPATION_STANDING_LOSS = 0.075;

/**
 * How much worse a `critical_failure` is for the usurper's standing.
 *
 * THR-1438 grey zone, decided at execution: the plan offered `member_of` role
 * `'outcast'` *if the role union has it*, else double the loss. Measured — there is no
 * role union; `role` is a free string written as `'leader'` / `'member'` at the group
 * writers, and ~49 `member_of` readers would meet an `'outcast'` value none of them
 * knows. Minting a third role to express a magnitude is the property-bag failure the
 * group layer already paid for once (`groupShape.ts`), so the magnitude stays a
 * magnitude.
 */
export const USURPATION_CRITICAL_FAILURE_STANDING_MULT = 2;

/** The intelligence record a scouting writes, which the war readout reads back as `scoutedBy`. */
export const ARMY_SCOUT_INTELLIGENCE_TYPE = 'army';

// ─── The owed readers (THR-1428) ────────────────────────────────────
//
// Nine live cells wrote into systems nothing read. These are the knobs of the
// readers they were decided to have (THR-1397), banded so a survey's worth and a
// freehold's yield are tuned by changing a number, never by rewriting a reader.

/**
 * **The band a completion with no checkpoint reads as (THR-1450).**
 *
 * Every table below is keyed by the band the work's final checkpoint landed on. An
 * **instant** cell — `use` and `observe`, the two verbs whose
 * `UNDERTAKING_VERB_DURATION` row is `[0,0,0]` — has no checkpoint, so it has no band
 * to hand its readers. That absence means *"nothing could have gone wrong"*, not
 * *"the band went missing"*: an instant cell completes by construction, and the
 * lifecycle has already gated on at least one of its ops succeeding.
 *
 * So a bandless completion takes the **plain-success row**, and this constant is the
 * one place that is said. `executeStrategicAction`'s instant arm stamps it before any
 * reader sees the completion, so readers are handed a real band and none of them has
 * to hand-roll the convention — which is what let two families drift out of it:
 * `yieldBandScale` scaled an absent band to **0**, making `use × Location`'s harvest
 * pay nothing in every live run (the defect THR-1450 was filed for), while
 * `maybeSpawnSiteClue` refused a survey's clue outright. Three other readers —
 * `CONDITION_TIER_CAP_DEFAULT`, `CURSE_DURATION_TICKS_DEFAULT` and `plotDeath`'s
 * `?? 'success'` — had honoured it all along; `strategic-action-constants.test.ts`
 * pins those two defaults to this row so the agreement cannot rot back apart.
 *
 * A **checkpointed** cell whose band is genuinely missing is the opposite case and
 * keeps the failure arm: there the absence is a lost reading, not a terminal nothing
 * could miss. See `renewControlStance`, which ranks it `-1` and renews nothing.
 */
export const INSTANT_COMPLETION_BAND: StepOutcome = 'success';

/**
 * How good a lead a survey yields on a ruin- or wonder-class Location, by the band
 * the work landed on. A band absent from this table yields no clue at all — which is
 * what makes observe → clue → delve a climb: only a `critical_success` writes the
 * `located` precision the delve admission scan requires (THR-1399's band order).
 */
export const OBSERVE_CLUE_PRECISION_BY_BAND: Readonly<Record<string, 'vague' | 'narrowed' | 'located'>> = {
  critical_success: 'located',
  success: 'narrowed',
  success_at_cost: 'vague',
};

/** Clue magnitude a survey writes; the delve scale reads the ruin's own magnitude, not this. */
export const OBSERVE_CLUE_MAGNITUDE = 0.5;

/** Locations an area survey makes familiar per completion. */
export const OBSERVE_AREA_FAMILIARITY_CAP = 3;

/** The band at which a survey doubles into a secret about someone who was there. */
export const OBSERVE_MARK_BAND = 'critical_success';

/** The band at which an area survey mints a chart anyone who can read a map may follow. */
export const OBSERVE_CHART_BAND = 'critical_success';

/** The secret type a survey's mark carries — what watching someone actually learns. */
export const OBSERVE_MARK_SECRET_TYPE = 'observed_movement';

/** Magnitude of the mark a survey's strong result mints. */
export const OBSERVE_MARK_MAGNITUDE = 0.4;

/** The delve scale a mortal-ruined settlement carries, banded from what it was before. */
export const RUINED_SETTLEMENT_MAGNITUDE_BY_SUBTYPE: Readonly<Record<string, number>> = {
  hamlet: 0.3, camp: 0.3, farmland: 0.3,
  town: 0.5, city: 0.7, capital: 0.8,
  castle: 0.6, fort: 0.5, tower: 0.4,
};

/** The magnitude a ruined settlement falls to when its pre-ruin subtype is not in the table. */
export const RUINED_SETTLEMENT_DEFAULT_MAGNITUDE = 0.5;

/** How long a fresh ruin waits before the delve layer admits it — the dust has to settle. */
export const RUINED_SETTLEMENT_DELVE_DECAY_TICKS = 36;

/** How often holdings pay (one day). */
export const HOLDING_INCOME_INTERVAL_TICKS = 12;

/** Per controlled Location per interval, before the prosperity multiplier. */
export const WEALTH_CONTROLLED_LOCATION_TITHE = 1;

/**
 * A rich town tithes more. Steps are read against the Location's `prosperity` (0–100):
 * at or above the first threshold the first multiplier applies, and so on upward; below
 * the first, nothing. (THR-1862: these were 0–1 values, so every living town took the
 * top band.)
 */
export const HOLDING_TITHE_PROSPERITY_THRESHOLDS: readonly [number, number, number] = [25, 50, 75];
export const HOLDING_TITHE_PROSPERITY_MULTIPLIER: readonly [number, number, number] = [0.5, 1, 2];

/** Rate limit on the freehold-income chronicle line per holder (six days). */
export const HOLDING_INCOME_CHRONICLE_INTERVAL_TICKS = 72;

/** Above this many freeholds, one holder's payments write one aggregated `wealth_delta` trace. */
export const HOLDING_INCOME_TRACE_AGGREGATE_ABOVE = 5;

/**
 * Doom points → quintessence fraction. The 30-point cap per cast (`DOOM_COST_CAP_PER_CAST`)
 * becomes at most 0.15 of a 0–1 meter, so a spell's price is felt without one cast
 * emptying the caster.
 */
export const SPELL_SOUL_PRICE_QUINTESSENCE_SCALE = 0.005;

// ─── The dormant kinds I — powers and conditions (THR-1429) ─────────
//
// Every threshold, duration and cap the three cells read. The *pools* are catalog
// tags rather than id lists, so adding a blessing to the catalog widens the cell
// without touching this file (NFP #1).

/**
 * The Veil capability at which a mortal with neither a caster trait nor a caster role
 * may still study a spell.
 *
 * The third limb of THR-1230 ruling 4's composed caster predicate: a mortal who has
 * gone deep enough into the Veil can teach themselves, so the caster population is
 * not the seeded roles alone.
 *
 * **Units: the raw 0–100 `domainCapabilities` scale, measured, not the 0–1 the plan
 * guessed** (seed 42 / small, tick 1: veil min 10, median 27, max 62). A `0.35` floor
 * on this field would have passed every agent that carries it, which reads in a trace
 * exactly like a gate that works.
 *
 * It is deliberately a *thin* limb: only 11 of 331 mortals carry `domainCapabilities`
 * at all on that world, so the role limb below is what actually supplies casters. Do
 * not widen this one to fix a starved cell — it cannot fix it; widen the roles.
 */
export const LEARN_SPELL_CASTER_VEIL_FLOOR = 40;

/**
 * NPC roles that make a mortal a caster outright.
 *
 * **Corrected against the seeded vocabulary, not guessed** (THR-1429 handoff asked the
 * executor to do exactly this). Measured on seed 42 / small at tick 1: 313 of 331
 * mortals carry an `npcRole`, and the plan's starting list — `mage`, `hedge_witch`,
 * `sage` — matches **none** of them; those three roles are not in the world. The
 * eleven below are, and they are the ones a spell-study reads as: 65 of 331 mortals,
 * which is a population rather than a rounding error.
 *
 * Widening this is the tuning lever if the census (THR-1402) finds `learn_spell`
 * never firing.
 */
export const CASTER_NPC_ROLES: readonly string[] = [
  'priest', 'oracle', 'acolyte', 'monk', 'chaplain',
  'enchanter', 'warmage', 'alchemist', 'scholar', 'healer', 'herald',
];

/**
 * Mastery traits that make a mortal a caster. Matched as a substring of the trait node's id.
 *
 * THR-1571: `'spell-weaver'` added — the real trait id is `trait.mastery.spell-weaver`
 * (hyphen, `mastery-trait-content.ts`), which none of the other three spellings match,
 * so this arm measured 0 on seed 42 until then.
 */
export const CASTER_MASTERY_TRAIT_IDS: readonly string[] = ['spell-weaver', 'spell_weaver', 'spellweaver', 'arcanist'];

/**
 * Whether a mortal with **no** sphere alignment may study from the whole shelf.
 *
 * THR-1429 specified the tradition shelf as "spell definitions whose `sphereAffinity`
 * is one of the actor's aligned spheres — a shelf, not a shop". Measured on seed 42 /
 * small at tick 30: **3 of 337** mortals carry any non-zero `sphereAffinity` score and
 * **1** carries a `sphereAlignment`. Read literally, the shelf is empty for ~99% of the
 * world and the cell can never fire — the plan's own kill criterion ("the shelf or the
 * caster floor is too narrow — the constants move, not the shape"), reached at build
 * time from a measurement instead of after two census seeds.
 *
 * So the shape is kept exactly: aligned mortals still draw from their tradition first,
 * sorted by id, first unknown. This constant only decides what an *unaligned* mortal
 * sees — the whole shelf, rather than nothing. Set it `false` once sphere alignment is
 * a broadly-populated field and the shelf can afford to be a shelf for everyone.
 */
export const LEARN_SPELL_UNALIGNED_SHELF_OPEN = true;

/**
 * `reputation_with` score at which another mortal counts as an ally for a blessing.
 *
 * Above `Accepted` (0.5) on purpose: the neutral midpoint is not friendship, and a
 * blessing handed to everyone the actor merely tolerates would make the sign
 * meaningless (the gate *is* the story rule).
 */
export const CONDITION_ALLY_STANDING_MIN = 0.6;

/**
 * Whether curing an ally's condition bypasses the motive gate (THR-1436). The cure is
 * signed the way the blessing is: a healer needs no quarrel to help a friend, while
 * curing a stranger or an enemy (lifting their seal) stays gated. `false` restores the
 * verb's default gate, so curing anyone needs a motive against them.
 */
export const CONDITION_CURE_UNGATED_FOR_ALLIES = true;

/** The highest condition tier each outcome band may inflict. The tier-3 conditions stay encounter rewards. */
export const CONDITION_TIER_CAP_BY_BAND: Readonly<Record<string, number>> = {
  critical_success: 2,
  success: 1,
  success_at_cost: 1,
};

/**
 * The tier cap when the completion carried no band (the instant path) — the
 * `INSTANT_COMPLETION_BAND` row of the table above, pinned to it by test (THR-1450).
 */
export const CONDITION_TIER_CAP_DEFAULT = 1;

/** A curse's `ticksRemaining` by band — three days, two, one, on the 12-tick day. */
export const CURSE_DURATION_TICKS_BY_BAND: Readonly<Record<string, number>> = {
  critical_success: 36,
  success: 24,
  success_at_cost: 12,
};

/**
 * A curse's duration when the completion carried no band — the
 * `INSTANT_COMPLETION_BAND` row of the table above, pinned to it by test (THR-1450).
 */
export const CURSE_DURATION_TICKS_DEFAULT = 24;

/** How long a sealed power stays bound, before the band table scales it. */
export const SEAL_POWER_SUPPRESS_TICKS = 24;

/** The catalog tag naming the blessing pool. */
export const CONDITION_BLESSING_TAG = '#blessing';

/** The catalog tag naming the curse pool — the seal draws from it too. */
export const CONDITION_CURSE_TAG = '#curse';

/** The condition a seal mints: the catalog's existing spell-suppressing curse. */
export const SEAL_POWER_CONDITION_ID = 'reward_condition_null_touched';

/** What a curse or a seal registers as, for the grievance funnel. */
export const HARM_ON_AFFLICT: HarmClassForCells = 'afflicted';

// ─── Rings and the plot (THR-1430) ───────────────────────────────────

/** Members a founding recruits toward. Smaller than a warband: a ring is thin by design. */
export const RING_TARGET_MEMBER_COUNT = 4;

/**
 * How far from *any* member a ring can recruit, watch or mark, in hexes.
 *
 * This is the whole of what makes a ring different from a company: a company acts
 * where it stands, a ring acts wherever one of its people happens to be. Raising it
 * widens every ring's reach at once — which is the tuning lever if rings feel inert.
 */
export const RING_REACH_HEXES = 3;

/**
 * The Shadow reach share at which a stranger is ring material (raw 14 at 0.35).
 *
 * The **Reach**, not the Sphere: Shadow is a thing a mortal does, and the two axes
 * are orthogonal — reading `sphereAlignment.darkness` here found nobody on seed 42,
 * because it asks a different question entirely. Measured against the live
 * population (see the ring-founding test): it sits low enough that an ordinary
 * settlement supplies recruits and high enough that not everyone is one. Read on the
 * reach share, not the pre-refit curve (THR-1580): Shadow is bimodal (p90 raw 2–3,
 * leaners raw 9+), so both scales pick the same ~3–4% of people; the dice would
 * halve them.
 */
export const RING_RECRUIT_SHADOW_MIN = 0.35;

/** The sheet's banded phrase for a ring's size — never a numeral (UI Law 14). */
export const NETWORK_SIZE_WORDS: readonly (readonly [number, string])[] = [
  [2, 'a few'],
  [4, 'a handful'],
  [8, 'a web'],
] as const;

/**
 * The only motives that license a killing.
 *
 * Deliberately narrower than the general motive gate: `rivalry` and
 * `contested_ambition` are opportunism, and opportunism does not get to kill
 * (THR-1397). A grudge is an injury actually done; a faction war is a war.
 */
export const PLOT_MOTIVES: readonly string[] = ['grudge', 'faction_war'] as const;

/** The watching, the positioning, the strike. */
export const PLOT_CHECKPOINTS = 3;

/** Added to the strike's difficulty above `destroy`'s band — the hardest roll on the grid. */
export const PLOT_DIFFICULTY_BONUS = 0.15;

/** Subtracted on the positioning when the actor has an anchor near the target. */
export const PLOT_POSITIONING_EASE = 0.10;

/** How long the strike waits after a followed target's peril moment — half a day. */
export const PLOT_PERIL_GRACE_TICKS = 6;

/** The bands on which the plotter is exposed. */
export const PLOT_EXPOSURE_BANDS: readonly string[] = ['success_at_cost', 'critical_failure'] as const;

/** The secret a witness to an exposed killing carries. */
export const PLOT_WITNESS_SECRET_TYPE = 'witnessed_killing';

/** How damning that secret is. Heavier than an observed movement: they saw a murder. */
export const PLOT_WITNESS_MAGNITUDE = 0.9;

// ─── Yield and leverage (THR-1439) ──────────────────────────────────
//
// The last band of the undertaking grid: four cells that move quantities the world
// already pays and already spends. A held Location can be harvested, a claimed lane's
// volume raised, a secret stolen outright, and a favour called in on good standing.
//
// The costs below are the point of the band. A harvest is not a button: it thins the
// town's prosperity and the holder's standing there whether or not it lands, so greed
// reads as a risk rather than a free lever (NFP #5).

/** The lump a harvest draws before the prosperity and Place multipliers — three days of tithe. */
export const YIELD_DRAW_BASE = 3;

/** Each productive Place in the Location adds this much again to the harvest. */
export const YIELD_PLACE_MULTIPLIER = 0.25;

/** At most this many productive Places count — a market town, not an arbitrage engine. */
export const YIELD_DRAW_MAX_PLACES = 4;

/**
 * Which Place classes multiply a harvest (`placeClassOf`, `src/data/world-objects.ts`).
 * Commerce alone today: a warehouse and a counting house are what a tithe is drawn on;
 * a barracks is not.
 */
export const YIELD_PRODUCTIVE_PLACE_CLASSES: readonly string[] = ['commerce'] as const;

/** What a harvest costs the Location's prosperity (the 0–100 score), floored at 0. */
export const YIELD_DRAW_PROSPERITY_COST = 4;

/** What a harvest costs the holder's standing *with the Location* — the town notices. */
export const YIELD_DRAW_STANDING_COST = 0.05;

/** A Location is harvested at most once an income interval (`HOLDING_INCOME_INTERVAL_TICKS`). */
export const YIELD_DRAW_COOLDOWN_TICKS = 12;

/**
 * The band scales the lump. A band with no row here scales to nothing — and the costs
 * are paid anyway, which is what makes the harvest a risk rather than a button.
 *
 * The harvest is an instant cell, so it reads the `INSTANT_COMPLETION_BAND` row above
 * (THR-1450). It reaching this table with no band at all was the defect that made it
 * pay nothing in every live run.
 */
export const YIELD_DRAW_BAND_SCALE: Readonly<Record<string, number>> = {
  critical_success: 1.5,
  success: 1,
  success_at_cost: 0.75,
};

/** The volume an expansion work writes onto a lane, capped at `TRADE_ROUTE_MAX_VOLUME`. */
export const ROUTE_RAISE_VOLUME_DELTA = 2;

/**
 * The standing a favour can be called in on. `Accepted` (0.5) is the neutral default
 * every stranger carries, so the gate sits at Respected — a favour is owed by someone
 * who thinks well of you, not by someone who merely has no quarrel.
 */
export const FAVOR_STANDING_MIN = 0.6;

/** The seeded-`relates_to` equivalent, read when no `reputation_with` score exists yet. */
export const FAVOR_SENTIMENT_MIN = 0.3;

/** What calling in a favour spends of the standing it rests on. */
export const FAVOR_STANDING_COST = 0.1;

/** The favour's weight — the mark's default, so both classes of Agreement band alike. */
export const FAVOR_MAGNITUDE = UNDERTAKING_DEFAULT_MARK_MAGNITUDE;

/** What redeeming a favour buys the holder with the debtor's faction (or the debtor). */
export const FAVOR_REDEEM_STANDING_GAIN = 0.1;

/** What forgiving a debt earns with the debtor — generosity the debtor notices. */
export const FAVOR_FORGIVE_STANDING_GAIN = 0.05;

// ─── Pilgrim ways (THR-1660) ────────────────────────────────────────

/**
 * Where a pilgrim way may be consecrated. Shrines and temples are left out on purpose:
 * every pilgrimage encounter already accepts them, so a way to one adds nothing to the
 * pool (the legacy template's defect, THR-1184).
 */
export const PILGRIM_WAY_SITE_SUBTYPES: readonly string[] = ['town', 'city', 'capital'];

/**
 * The reaches a consecration leans on — Star work, not the builder's Stone/Gold that
 * `create` carries generically. Growth on completion reads this, so a zealot who
 * consecrates grows in faith work.
 */
export const PILGRIM_WAY_REACH_PROFILE = { star: 0.6, heart: 0.4 } as const;

/** The `origin` stamp on a consecrated way; the worldgen seeding writes `'worldgen'`. */
export const PILGRIM_WAY_EDGE_ORIGIN = 'undertaking';
