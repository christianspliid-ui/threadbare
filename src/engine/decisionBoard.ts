/**
 * The one prioritization board — THR-1292 §4.
 *
 * ## What this replaced
 *
 * An agent's decision used to be **three sequential winner-take contests**:
 * encounter-internal selection (`scoreAndSelect`), then strategic-vs-encounter
 * (contest B), then — until slice 4 deleted it — initiative-vs-encounter. The
 * scorers being compared were incommensurate by construction: an encounter score
 * is unbounded above (multiplicative gates 1.3–2.5 stacked on additive bonuses)
 * while a strategic score was clamped into `[0.08, 0.851]` by
 * `STRATEGIC_ENCOUNTER_SCORE_BRIDGE`. One clamp and one constant were the entire
 * commensurability story, and the comparison itself was never traced — nothing
 * recorded what the losing family's best was. Measured before the cutover
 * (THR-1349), the clamp had contest B choosing an undertaking on 42–46% of
 * spotlight decisions and stacking eight to eleven on one mortal.
 *
 * This module ranks every candidate an agent has, of every family, on one
 * currency, says so on the record, and — since THR-1349 slice 3 — decides.
 * Contest B, the bridge and the clamp were deleted in that commit; the encounter
 * scorer's own selection is the one legacy contest left, and only as the
 * `legacyWinner` half of the comparison trace.
 *
 * ## The currency: expected value per tick (EVT)
 *
 * The encounter scorer already computes `euRanking / totalCost` — a five-band
 * expected utility over tick cost. Undertakings join *that* rather than inventing
 * a third scale:
 *
 * ```
 * boardScore = EVT × desireMultiplier × temperamentFamilyWeight × varietyMultiplier
 * ```
 *
 * The fourth term arrived with THR-1349 and applies to undertakings only: it is
 * the legacy scorer's `varietyPenalty`, relocated into this currency as a
 * proportional discount. Plan §4 claimed the penalty would survive the cutover as
 * an EVT input and it did not, so a live board had no variety mechanism of any
 * kind. See `computeBoardVarietyMultiplier`.
 *
 * - **Encounters** contribute `valuePerTick` and `desireMultiplier` straight from
 *   `ScoredCandidate` — the same two numbers the live scorer multiplies — at
 *   temperament weight exactly `1.0`. The baseline is the encounter family by
 *   definition; what is tunable is every other family's weight *relative* to it.
 * - **Undertakings** derive EVT from the checkpoint machinery slice 3 shipped, so
 *   the board's forecast and the dice that resolve it read the same inputs.
 *
 * ### Why `P` appears twice in the undertaking EVT
 *
 * Per the plan:
 *
 * ```
 * expectedPayoff        = payoffValue × P(advance)
 * expectedDurationTicks = checkpointsRemaining × interval / P(advance)
 * EVT                   = expectedPayoff / expectedDurationTicks
 *                       = payoffValue × P² / (checkpointsRemaining × interval)
 * ```
 *
 * That is not a slip in the plan and it is not one here. `P` enters once because
 * an undertaking that halts forever never pays at all, and once more because
 * halts *stretch* the calendar — a coin-flip undertaking costs about twice the
 * ticks of a certain one. Both effects are real and they compound, so a marginal
 * undertaking is penalised quadratically against a safe one. Written as one
 * expression it would read like a bug, so it is kept as the plan's two named
 * terms and this paragraph exists to stop a future reader "fixing" it.
 *
 * ## Fail-soft, and deliberately loud (NFP #4, NFP #2)
 *
 * The legacy paths this sits beside degrade through **empty `catch` blocks** — a
 * strategic-generation throw silently produces encounter-only behaviour, which is
 * exactly what a healthy run looks like from outside. A shadow period spent
 * swallowing board throws would read as agreement. So a throw here is caught at
 * the call site and traced as `decision_board_error`: the board contributes
 * nothing to that decision, and the fact that it contributed nothing is on the
 * record.
 *
 * ## Scope
 *
 * Scoring only. This module reads the graph and returns a ranking; it never
 * mutates, never queues an event, never emits a trace (the caller owns emission,
 * matching `stepResolutionCore`'s returns-only contract). In `'shadow'` mode
 * nothing at all consumes the ranking except telemetry — which is the point.
 */

import { thievesGuildOfferWant } from './godsStake';
import { THIEVES_GUILD_OFFER_CELL_ID } from '../data/prayer-constants';
import type { WorldGraph } from './graph';
import type { ReachDomain } from '../types/traits';
import { REACH_DOMAINS } from '../types/traits';
import type { FundamentState } from '../types/worldSoul';
import type { AxiologicalProfile, MotivationPoles, ValuePair } from '../types/agent';
import type { DecisionFamily, StrategicActionTemplate } from '../types/strategicAction';
import type { ScoredCandidate } from './encounterScoring';
import type { ScoredStrategicCandidate } from './strategicActionScoring';
import { computeDesireScore, resolveAxiologicalProfile } from './encounterScoring';
import {
  breakdownToOutcome,
  classifyResolutionRoll,
  computeResolutionThreshold,
} from './resolutionService';
import { applyScaleDifficultyAdjust, MIN_PROBABILITY_BY_SCALE } from './resolutionScaleAdjust';
import { FLOOR_UPGRADE_OUTCOME, mapResolverOutcomeToStep } from './stepResolutionCore';
import { CHECKPOINT_EFFECT_BY_BAND, pickPrimaryReach } from './undertakingCheckpoints';
import { computeCapability } from './domainCapability';
import { findAmbitionTemplate, getStrategicTemplate } from './strategicActionCandidates';
import { ARRIVAL_GOAL_COMMITMENT_MULTIPLIER, RESTLESS_ROAD_ARRIVAL_PRECEDENCE } from '../data/movement-content';
import {
  findGrievanceForAmbitionTemplate,
  grievanceHeat01,
} from './grievance/grievanceLifecycle';
import { readWantAimForTemplate } from './wantAim';
import {
  GRIEVANCE_URGENCY_WEIGHT,
  GRIEVANCE_CULPRIT_AIM_WEIGHT,
  GRIEVANCE_OTHER_QUARREL_SHARE,
} from '../data/grievance-constants';
import {
  MINIMUM_DESIRE,
  PERSONALITY_SCORE_EXPONENT,
  PERSONALITY_SELECTION_WEIGHT,
  ROLE_AFFINITY_BOARD_WEIGHT,
  BOARD_CONTEXT_WEIGHT,
  BOARD_CONTEXT_PULL_MAX,
  BOARD_CONTEXT_PULL_MIN,
  BOARD_CONTEXT_NORMALIZE,
  BOARD_LATE_PULL_WEIGHT,
} from '../data/agent-behavior-constants';
import type { BoardContextTerm } from '../types/trace';
import {
  BOARD_SCORE_FLOOR,
  BOARD_TRACE_TOP_N,
  STRATEGIC_DEFAULT_PROJECT_WORK_TICKS,
  STRATEGIC_VERB_IMPACT,
  STRATEGIC_VERB_IMPACT_DEFAULT,
  UNDERTAKING_CHECKPOINT_INTERVAL_TICKS,
  UNDERTAKING_DEFAULT_CHECKPOINT_DIFFICULTY,
  UNDERTAKING_PAYOFF_SCALE,
  UNDERTAKING_PROGRESS_PER_ADVANCE,
  UNDERTAKING_AMBITION_CENTRALITY_BOOST,
  UNDERTAKING_TEMPERAMENT_AMBITION_WEIGHT,
  HELD_TOWN_AFFINITY_WEIGHT,
  UNDERTAKING_TEMPERAMENT_REACH_WEIGHT,
  BOARD_VARIETY_PENALTY_WEIGHT,
  UNDERTAKING_NEUTRAL_DESIRE,
  UNDERTAKING_VERB_PAYOFF,
  UNDERTAKING_VERB_DIFFICULTY,
} from '../data/strategic-action-constants';
import { heldTownAffinity, type HoldStanding } from './holdStanding';
import { computeEngagementFit, type EngagementZone } from './engagementWindow';
import { CLUE_LEAD_SURVEY_SKIPS_WINDOW } from './ruins/constants';
import { META_VALUE_PAIR } from '../types/agent';
import {
  isEarningCell,
  meansCellCost,
  readMeansWant,
  type MeansWantBreakdown,
} from './mortalMeans';
import { readWealth } from './wealth';
import { crossroadsLeanMultiplier, type CrossroadsLean } from './crossroads';
import { MEANS_CELL_COST_ENABLED } from '../data/mortal-means-constants';
import { isFoundingUnaffordable } from './foundingPatron';

/**
 * THR-2067 — the board's share of the scorer's role lean:
 * `1 + (roleAffinityMultiplier − 1) × ROLE_AFFINITY_BOARD_WEIGHT`. Fail-soft: a
 * missing or non-finite multiplier (a candidate scored before THR-2067, a fixture)
 * reads as no lean.
 */
export function roleAffinityBoardPull(roleAffinityMultiplier: number | undefined): number {
  if (typeof roleAffinityMultiplier !== 'number' || !Number.isFinite(roleAffinityMultiplier)) return 1;
  return 1 + (roleAffinityMultiplier - 1) * ROLE_AFFINITY_BOARD_WEIGHT;
}

/**
 * THR-2071 — which of the scorer's additive terms reach the mortal's own pick.
 *
 * `scoreAndSelect` adds these into `baseScore`; before THR-2071 they shaped only
 * `finalScore` — the shortlist gate and God's Will — so a boom town, a haunted place
 * or a mortal's reputation decided which scenes were *offered* and played no part in
 * which one was *taken*. The test for a Board term: does it describe where the mortal
 * stands or who the mortal is? (Plan: `Docs/plans/2026-10-26-thr-2071-board-reads-the-place.md`.)
 *
 * Board (summed here):
 * - `economicContextBonus`, `locationTraitBonus`, `resonance`, `globalResonance` — the place
 * - `reputationBonus`, `factionScoringBoost` — who the mortal is known as and sworn to
 * - `chainBonus`, `intelBonus` — the mortal's own story and knowledge (Law 44)
 *
 * Shortlist only (what the world chooses to offer; the board has its own variety
 * penalty, `BOARD_VARIETY_PENALTY_WEIGHT`):
 * - `explorationBonus`, `familiarityPenalty`, novelty / share ceilings / curator,
 *   `rarityMultiplier` — variety and pacing
 * - `identityBiasBonus` (doom and omen), `markRevealBonus` — the world arranging what comes up
 *
 * Late pulls (THR-2073, summed here × `BOARD_LATE_PULL_WEIGHT`) — the scorer adds
 * these after its multipliers, so before THR-2073 a god verb could put a scene on a
 * mortal's shortlist but never make the mortal prefer it:
 * - `attractionBonus` (Mark the Ground), `convergenceBonus` (Draw Together),
 *   `hunchBonus` (Whisper Intuition) — the god's steering verbs
 * - `relocationBonus`, `appointmentBonus`, `brokenDriftBonus` — where the mortal means
 *   to go. `appointmentDiscount` (below) is not the same channel: it discounts a scene
 *   that would outlast the slack; this pulls toward the promised place.
 * - `ruinsBonus`, `anomalyBonus` — who the mortal is (a ruin-seeker, an Eye-skilled seer)
 * Census with the verbs cast: `npm run census:board-late-pulls`.
 *
 * Already on the board as their own factors: role affinity (THR-2067), whisper pull
 * (THR-1781), engagement fit (THR-1582), appointment discount (THR-1686), arrival
 * commitment (THR-1668).
 */
type BoardContextSource = Pick<ScoredCandidate,
  'economicContextBonus' | 'locationTraitBonus' | 'resonance' | 'globalResonance'
  | 'reputationBonus' | 'factionScoringBoost' | 'chainBonus' | 'intelBonus'
  | 'attractionBonus' | 'convergenceBonus' | 'hunchBonus' | 'relocationBonus'
  | 'appointmentBonus' | 'brokenDriftBonus' | 'ruinsBonus' | 'anomalyBonus'>;

const BOARD_CONTEXT_FIELDS: ReadonlyArray<readonly [BoardContextTerm, keyof BoardContextSource]> = [
  ['economic', 'economicContextBonus'],
  ['locationTrait', 'locationTraitBonus'],
  ['resonance', 'resonance'],
  ['globalResonance', 'globalResonance'],
  ['reputation', 'reputationBonus'],
  ['faction', 'factionScoringBoost'],
  ['chain', 'chainBonus'],
  ['intel', 'intelBonus'],
];

/** THR-2073 — the scorer's late additive pulls, scaled by `BOARD_LATE_PULL_WEIGHT`. */
const BOARD_LATE_PULL_FIELDS: ReadonlyArray<readonly [BoardContextTerm, keyof BoardContextSource]> = [
  ['attraction', 'attractionBonus'],
  ['convergence', 'convergenceBonus'],
  ['hunch', 'hunchBonus'],
  ['relocation', 'relocationBonus'],
  ['appointment', 'appointmentBonus'],
  ['brokenDrift', 'brokenDriftBonus'],
  ['ruins', 'ruinsBonus'],
  ['anomaly', 'anomalyBonus'],
];

const BOARD_LATE_PULL_TERMS: ReadonlySet<BoardContextTerm> = new Set(BOARD_LATE_PULL_FIELDS.map(([name]) => name));

/** THR-2071 — the non-zero Board terms on a candidate, by name (THR-2073: late pulls included, unweighted). Non-finite or missing terms are dropped. */
export function boardContextTerms(c: Partial<BoardContextSource>): Partial<Record<BoardContextTerm, number>> {
  const out: Partial<Record<BoardContextTerm, number>> = {};
  for (const [name, field] of [...BOARD_CONTEXT_FIELDS, ...BOARD_LATE_PULL_FIELDS]) {
    const v = c[field];
    if (typeof v === 'number' && Number.isFinite(v) && v !== 0) out[name] = v;
  }
  return out;
}

/** THR-2071 — the sum of the Board terms, the late pulls × `BOARD_LATE_PULL_WEIGHT` (THR-2073); a missing or non-finite term reads 0. */
export function boardContextSum(c: Partial<BoardContextSource>): number {
  let sum = 0;
  for (const [name, v] of Object.entries(boardContextTerms(c)) as [BoardContextTerm, number][]) {
    sum += BOARD_LATE_PULL_TERMS.has(name) ? BOARD_LATE_PULL_WEIGHT * v : v;
  }
  return sum;
}

/**
 * THR-2071 — the board's context lean: `(base + BOARD_CONTEXT_WEIGHT × sum) / base`,
 * clamped to [`BOARD_CONTEXT_PULL_MIN`, `BOARD_CONTEXT_PULL_MAX`]. Keeps the scorer's
 * proportion. Fail-soft: base ≤ 0 or non-finite, a non-finite sum, or weight 0 → 1.
 */
export function boardContextPull(base: number, contextSum: number): number {
  if (!(base > 0) || !Number.isFinite(base) || !Number.isFinite(contextSum) || (BOARD_CONTEXT_WEIGHT as number) === 0) return 1;
  const raw = (base + BOARD_CONTEXT_WEIGHT * contextSum) / base;
  return Math.min(BOARD_CONTEXT_PULL_MAX, Math.max(BOARD_CONTEXT_PULL_MIN, raw));
}

/**
 * THR-2071 — every encounter's context pull on one board, divided by their geometric
 * mean while `BOARD_CONTEXT_NORMALIZE`.
 *
 * Context terms are mostly positive (reputation sits on two shortlisted scenes in
 * three), so the raw pull lifts encounters as a family and undertakings lose the board
 * without any reason of their own: measured at cap 2, the undertaking share of non-idle
 * verdicts fell 8.2 % → 5.7 % (seeds 42/99/7 × 240, `npm run census:board-context`),
 * and still 6.3 % at cap 1.5 — past the plan's 1-point kill line. Normalizing keeps
 * the ratio between any two encounters exactly (the scorer's proportion, decision 2)
 * while the board's average encounter stays at ×1, so a place leans which scene a
 * mortal takes, not whether they take a scene or an undertaking. A lone encounter
 * therefore reads ×1. The normalized pull is clamped to [MIN, MAX] again, so the cap
 * holds on the final factor (ratios hold exactly only between unclamped scenes).
 * Fail-soft: an empty list → []; a non-positive mean → raw pulls.
 */
export function boardContextPulls(
  candidates: readonly (Pick<ScoredCandidate, 'valuePerTick' | 'desireMultiplier'>
    & Partial<Pick<ScoredCandidate, 'engagementFit'>>)[],
): number[] {
  const raw = candidates.map(c => boardContextPull(
    c.valuePerTick * c.desireMultiplier, boardContextSum(c as Partial<BoardContextSource>),
  ));
  if (!BOARD_CONTEXT_NORMALIZE || raw.length === 0) return raw;
  // The mean runs over scenes the board can take: one refused on its forecast (fit 0)
  // or with no value (base ≤ 0) scores ≤ 0 whatever its pull, so it must not move the
  // viable scenes' level against undertakings.
  const viable = raw.filter((_, i) => {
    const c = candidates[i];
    const base = c.valuePerTick * c.desireMultiplier;
    if (!(base > 0) || !Number.isFinite(base)) return false;
    const fit = c.engagementFit;
    return !(typeof fit === 'number' && Number.isFinite(fit) && fit <= 0);
  });
  if (viable.length === 0) return raw;
  const mean = Math.exp(viable.reduce((s, p) => s + Math.log(p), 0) / viable.length);
  if (!(mean > 0) || !Number.isFinite(mean)) return raw;
  // Clamp again after normalizing: dividing by a mean below 1 (a board of penalized
  // scenes) would otherwise lift its best scene past the cap against every undertaking.
  return raw.map(p => Math.min(BOARD_CONTEXT_PULL_MAX, Math.max(BOARD_CONTEXT_PULL_MIN, p / mean)));
}

// ─── Contract ───────────────────────────────────────────────────

/** One ranked candidate, of any family, in board currency. */
export interface BoardEntry {
  readonly family: DecisionFamily;
  /** Template id for an undertaking, encounter template id for an encounter. */
  readonly id: string;
  /** `EVT × desire × temperament` — the one number families are compared on. */
  readonly score: number;
  /** Expected value per tick, before the two multipliers. */
  readonly evt: number;
  readonly desireMultiplier: number;
  readonly temperamentWeight: number;
  /**
   * The repetition discount, for an undertaking; `undefined` for an encounter,
   * which has no repetition counter to read.
   *
   * On the entry rather than folded silently into `score` for the reason
   * `ambitionBoost` is: a multiplier's *inputs* are where this family of defect
   * hides, and the last variety mechanism to go missing did so by being asserted
   * in a plan and present in no trace (THR-1349).
   */
  readonly varietyMultiplier?: number;
  /**
   * `P(advance-equivalent)` for an undertaking; `undefined` for an encounter,
   * whose EVT already folds its five-band expected utility.
   */
  readonly advanceProbability?: number;
  /**
   * The held-town term inside `temperamentWeight` (THR-1448), for an undertaking:
   * `1` on a Location the actor holds, the Realm share on the Realm's other
   * holdings, else `0`. Carried for the same reason `ambitionBoost` is — the census
   * measures its spread, and a term present in no trace is how the last one went
   * vacuous.
   */
  readonly heldTownAffinity?: number;
  /**
   * THR-2279 — the undertaking strikes the culprit of the grievance it pursues;
   * `GRIEVANCE_CULPRIT_AIM_WEIGHT` is already folded into `temperamentWeight`.
   * Absent otherwise.
   */
  readonly aimedAtCulprit?: true;
  /**
   * THR-2279 — an undertaking under the same grievance aimed at someone else, whose
   * score was held to `GRIEVANCE_OTHER_QUARREL_SHARE` of the best culprit-aimed one.
   * Absent otherwise.
   */
  readonly cappedBelowCulprit?: true;
  /**
   * THR-1969 — the thieves' guild boost on `create × faction` (Open the Markets'
   * promise), already folded into `temperamentWeight`. Absent when 1.
   */
  readonly thievesGuildOffer?: number;
  /**
   * The ambition-centrality term inside `desireMultiplier`, for an undertaking;
   * `undefined` for an encounter, which is scored on its own path.
   *
   * Carried separately because a multiplier's *inputs* are where this family of
   * defect hides: the term was a frozen constant for the whole shadow period and
   * `desireMultiplier` still varied — its other input moved — so nothing on the
   * trace could have shown it (THR-1302). Surfacing the input is what makes the
   * liveness assertion possible at all (NFP #2).
   */
  readonly ambitionBoost?: number;
  /**
   * Index of this entry's source candidate in its own family's input array —
   * `encounterCandidates` for an encounter, `strategicCandidates` for an
   * undertaking.
   *
   * Carried because in `'live'` mode the winner has to resolve back to the exact
   * candidate object, and `id` cannot do that: two encounter candidates for the
   * same template at different locations share a `templateId` but score
   * differently here (board score is `valuePerTick × desire`, both per-instance).
   * A `find` by id would silently execute the higher-ranked *legacy* instance
   * whenever the board preferred the other one — a wrong-noun bug of exactly the
   * kind the debugging protocol exists to catch, and invisible in every trace
   * because both rows would print the same id.
   */
  readonly candidateIndex: number;
  /**
   * THR-1582 (forecast window S4) — the forecast the window judged: an encounter's
   * engagement forecast `F`, an undertaking's `advanceProbability`.
   */
  readonly forecast?: number;
  /** THR-1582 — the window's multiplier on this entry, already folded into `score`. */
  readonly forecastFit?: number;
  /** THR-1582 — where `forecast` sat against the mortal's window. */
  readonly forecastZone?: EngagementZone;
  /** THR-1582 — capability on the entry's primary reach (for the engagement trace). */
  readonly proficiency?: number;
  /** THR-1582 — the difficulty the entry demands (for the engagement trace). */
  readonly difficulty?: number;
  /**
   * THR-1668 — the arrival commitment on the encounter a mortal just walked to
   * (`ARRIVAL_GOAL_COMMITMENT_MULTIPLIER`), already folded into `score`; absent on
   * every other entry. On the entry for the reason `ambitionBoost` is: a
   * multiplier that lives in no trace is how THR-1639's first version of this
   * commitment went dead unnoticed (it scaled `finalScore`, which the board never reads).
   */
  readonly arrivalCommitment?: number;
  /**
   * THR-2036 — the goal of a restless road, ranked first on the board whatever its
   * `score` (`RESTLESS_ROAD_ARRIVAL_PRECEDENCE`). Absent on every other entry.
   */
  readonly restlessRoadGoal?: true;
  /**
   * THR-1663 — the pull of a survey on a ruin the mortal holds a lead on
   * (`CLUE_LEAD_SURVEY_PULL_MULT`), already folded into `desireMultiplier` and
   * `score`; absent on every other entry.
   */
  readonly leadPull?: number;
  /**
   * THR-1686 — the `leaning` appointment discount on an encounter that would outlast
   * the slack (`APPOINTMENT_OVERRUN_DISCOUNT`), already folded into `score`; absent on
   * every other entry. It used to scale `finalScore` only, which this board never
   * reads — the same dead-multiplier shape `arrivalCommitment` documents.
   */
  readonly appointmentDiscount?: number;
  /**
   * THR-1781 — the pull of the god's live whispers (`computeWhisperPull`), already
   * folded into `score`; absent when no whisper leans toward this encounter.
   */
  readonly whisperPull?: number;
  /**
   * THR-2067 — the trade's lean on an encounter of the mortal's role reach
   * (`roleAffinityPull`), already folded into `score`; absent when it is 1. The
   * scorer's `roleAffinityMultiplier` scaled only `finalScore`, which this board never
   * reads, so a healer's trade steered God's Will's ranking but not her own choice.
   */
  readonly roleAffinityPull?: number;
  /**
   * THR-2068 — The First's chosen path's lean (`firstPathPull`, ×(1 + FIRST_PATH_PULL) on a scene in one
   * of the path's two Reaches), already folded into `score`; absent when it is 1.
   */
  readonly firstPathPull?: number;
  /**
   * THR-2291 — the holder's want aimed at this scene's other party (`aimPull`, from
   * `applyWantAimPull`), already folded into `score`; absent when it is 1.
   */
  readonly aimPull?: number;
  /**
   * THR-2071 — the scorer's context lean (`boardContextPull`: boom/bust, place traits,
   * resonance, reputation, faction, chain, intel), already folded into `score`; absent
   * when it is 1. These terms used to scale only `finalScore`, which this board never reads.
   */
  readonly contextPull?: number;
  /** THR-2071 — the non-zero context terms behind `contextPull`, by name; present even at weight 0. */
  readonly contextTerms?: Partial<Record<BoardContextTerm, number>>;
  /**
   * THR-1952 — the Means want's multiplier on paying work (`1 + MEANS_WANT_WEIGHT ×
   * want`), already folded into `score` (an undertaking's into `temperamentWeight`);
   * absent on an entry that is not paying work or on a board with no want.
   */
  readonly meansMultiplier?: number;
  /** THR-1952 — this entry is paying work: an encounter that pays its actor, or an earning cell. */
  readonly meansEarning?: boolean;
  /**
   * THR-1926 — the god's held Crossroads lean on this exact road (family + template +
   * target): `CROSSROADS_LEAN_TOWARD_MULT` or `CROSSROADS_LEAN_AWAY_MULT`, already
   * folded into `score`; absent when no lean names this entry. On `score` only, never
   * `finalScore` (the board never reads it — `arrivalCommitment`'s lesson).
   */
  readonly crossroadsLean?: number;
}

export interface BoardResult {
  /** THR-1952 — the deciding mortal's Means want; absent when Means is off or the decider is no mortal. */
  readonly meansWant?: MeansWantBreakdown;
  /** THR-1952 — costed cells dropped as unaffordable (founding costs on only). */
  readonly meansDropped?: readonly string[];
  /** Every scored entry, descending. */
  readonly entries: readonly BoardEntry[];
  /** The first `BOARD_TRACE_TOP_N` of `entries` — what the trace carries. */
  readonly top: readonly BoardEntry[];
  /** Highest-scoring entry, or `null` on an empty board. */
  readonly winner: BoardEntry | null;
}

export interface BoardInput {
  readonly graph: WorldGraph;
  readonly agentId: string;
  readonly tick: number;
  /** Ranked encounter candidates, as `scoreAndSelect` produced them. */
  readonly encounterCandidates: readonly ScoredCandidate[];
  /** Ranked strategic candidates, as `scoreStrategicCandidates` produced them. */
  readonly strategicCandidates: readonly ScoredStrategicCandidate[];
  readonly fundament?: FundamentState;
  /**
   * The agent's hold standing (THR-1448), resolved once by the caller — `null` or
   * absent when they hold nothing, which is the overwhelming case and costs nothing.
   */
  readonly holdStanding?: HoldStanding | null;
  /**
   * THR-1582 — the mortal's consecutive failed engagements, for the window's setback
   * shift. Absent → 0.
   */
  readonly consecutiveFailures?: number;
  /**
   * THR-1668 — the encounter a finished journey was walking to, when this is the
   * first decision after arrival and the goal is still on the encounter list. Its
   * entry scores `ARRIVAL_GOAL_COMMITMENT_MULTIPLIER` × its board score — only the
   * one at `locationId` when given (THR-1674: never a copy elsewhere), else every
   * entry of the template. Absent → no commitment.
   */
  readonly arrivalGoal?: {
    readonly templateId: string;
    readonly locationId?: string;
    /**
     * THR-2036 — the journey was a restless road: the goal's entry ranks first
     * (`RESTLESS_ROAD_ARRIVAL_PRECEDENCE`).
     */
    readonly restlessRoad?: boolean;
  };
  /**
   * THR-1952 — does this encounter template pay its actor on a success? The caller
   * binds it to the session runtime's memo (`templatePaysActor`). Absent → no
   * encounter counts as paying work (the cells still do).
   */
  readonly paysActor?: (templateId: string) => boolean;
  /**
   * THR-1926 — the god's held Crossroads lean, resolved by the caller to the instance
   * that reaches this board. Matching entries of either family multiply by
   * `crossroadsLeanMultiplier`. Absent → every entry multiplies by 1.
   */
  readonly crossroadsLean?: Pick<CrossroadsLean, 'family' | 'templateId' | 'targetId' | 'direction'> | null;
}

// ─── Payoff ─────────────────────────────────────────────────────

/**
 * An undertaking's payoff value: the authored field, else the shared verb-impact
 * table, scaled by `UNDERTAKING_PAYOFF_SCALE`.
 *
 * `payoffValue` is unauthored on every template in v1 — doc 2's kind rows are what
 * fill it — so this reads the verb table for all 43 today. That is the honest v1
 * state and not a stub: the verb table is the same one the legacy `worldImpact`
 * component already scores on, so the board is not being handed a made-up number.
 */
export function resolveUndertakingPayoff(
  template: StrategicActionTemplate | undefined,
  /** The object's tier when the candidate acts on one (THR-1392 slice 2) — a cell's payoff scales on it. */
  objectTier?: 1 | 2 | 3,
): number {
  if (template?.cellVariant && objectTier) return UNDERTAKING_VERB_PAYOFF[template.cellVariant][objectTier - 1] * UNDERTAKING_PAYOFF_SCALE;
  if (template?.payoffValue !== undefined) return template.payoffValue * UNDERTAKING_PAYOFF_SCALE;
  const byVerb = template ? STRATEGIC_VERB_IMPACT[template.verb] : undefined;
  return (byVerb ?? STRATEGIC_VERB_IMPACT_DEFAULT) * UNDERTAKING_PAYOFF_SCALE;
}

// ─── Desire ─────────────────────────────────────────────────────

/**
 * The encounter scorer's desire pipeline, applied to any motivation set.
 *
 * Extracted verbatim from `scoreAndSelect` steps 7–9 so undertakings and
 * encounters are weighted by personality through the *same* function rather than
 * through two implementations that agree today. The bond and behaviour-weight
 * terms stay at the encounter call site: both key off an encounter's target agent
 * and reach effects, and neither has an undertaking analogue to read.
 *
 * **Silence is neutrality, not revulsion (THR-1349).** `computeDesireScore` sums
 * the actor's conviction over the named values, so an *unauthored* motivation set
 * scores exactly `0` —
 * indistinguishable, downstream, from an actor who actively wants none of what the
 * option offers. The floor then maps both to `MINIMUM_DESIRE ** EXPONENT` =
 * `0.0112`, roughly 250× below a matched candidate's `2.775`.
 *
 * That is harmless where this pipeline was calibrated and ruinous where the
 * cutover moved it. Encounters cannot reach the branch at all: every one draws its
 * motivations from `ENCOUNTER_TYPE_MOTIVATIONS`, a central table whose ten rows are
 * uniformly arity-2, so no encounter is ever axiologically silent and the floor
 * only ever catches a genuine *mismatch*. Undertakings are hand-authored per
 * template and **35 of 64 name no motivations at all** — so importing the same
 * floor pinned 55% of the corpus at the floor for declining to state an opinion,
 * and contest B never read desire, which is why the cutover is what exposed it.
 *
 * So an empty set contributes neutrality where it used to contribute `0`, and an
 * authored one is scored exactly as before. Neutral is the *axiological* term only,
 * not the returned multiplier: the ambition boost still adds to it and the exponent
 * still applies, so a silent template with a central ambition outranks a silent one
 * without — the discrimination that survives is the one the content did not decline
 * to express. This deliberately does **not** loosen the floor for authored sets.
 * Since THR-1525 an unpinned axis reads `|v|` — a template names what the
 * undertaking is *about*, and a proposer leaning strongly either way is drawn — so
 * the floor now catches **indifference** (near-zero on every named value) and
 * **pinned opposition** (a `motivationPoles` pin the proposer leans against), not
 * the opposite pole of an unpinned value.
 *
 * **THR-1377 authored all 35 and the branch was deliberately kept.** It is now
 * unreachable from the shipped corpus — `undertaking-motivations.test.ts` pins
 * that, and would fail the moment it were not. It is retained because
 * `motivations` is still *optional* on `StrategicActionTemplate` and this function
 * takes a bare `readonly ValuePair[]`, so an empty set remains constructible by
 * every caller the type admits: a template added between two test runs, a pack
 * authored downstream, a candidate assembled at runtime. Deleting the branch would
 * restore "silence is revulsion" for exactly those, silently, which is the failure
 * this pair of tickets exists to close. A guard whose population is empty costs one
 * comparison and is the only thing standing between the corpus invariant and the
 * next silent template.
 */
export function computeBoardDesireMultiplier(
  motivations: readonly ValuePair[],
  profile: AxiologicalProfile,
  ambitionBoost: number,
  poles?: MotivationPoles,
): number {
  // The *only* divergence from the encounter pipeline, and it is confined to the
  // axiological term: an unauthored set contributes neutrality instead of the `0`
  // that `computeDesireScore` returns for it. Floor, ambition boost and exponent
  // are untouched and still shared, so a silent template remains sensitive to
  // ambition centrality rather than becoming a flat constant.
  const personalityBias = motivations.length === 0
    ? UNDERTAKING_NEUTRAL_DESIRE
    : computeDesireScore(motivations, profile, poles) * PERSONALITY_SELECTION_WEIGHT;
  const base = Math.max(personalityBias + ambitionBoost, MINIMUM_DESIRE);
  return Math.pow(Math.max(base, 0.01), PERSONALITY_SCORE_EXPONENT);
}

// ─── Temperament ────────────────────────────────────────────────

/**
 * Does the ambition driving this candidate name its verb among its own
 * preferred ones?
 *
 * **This is not the reading the plan's bracket first suggests, and the obvious
 * reading is vacuous.** "An active ambition names this kind" is true of every
 * strategic candidate *by construction*: `generateStrategicCandidates` only ever
 * walks the templates an active ambition's `strategicProfile.templateIds` lists,
 * so a term keyed on membership would be a constant `+0.3` on every undertaking
 * and would tune nothing. `preferredVerbs` is the field that actually
 * discriminates — it is documented as "ordered by priority" and several ambitions
 * omit `change` or `destroy` entirely — so an ambition can permit a template
 * whose verb it does not prefer, which is exactly the distinction the weight is
 * for: is this undertaking what the ambition is *about*, or merely something it
 * allows?
 *
 * Fail-soft: an ambition with no strategic profile, or a template that cannot be
 * resolved, reads `false` — an absent signal, never a thrown one.
 */
/**
 * How central is this undertaking's reach to the ambition that proposed it?
 *
 * **The term this replaces was true by construction** (THR-1302). The board read
 * the encounter path's `getAmbitionBoost`, which asks *"does the agent pursue
 * **any** ambition with positive affinity for this reach?"* — a question whose
 * population the board itself generates, since `generateStrategicCandidates` only
 * ever walks an active ambition's own `templateIds` and the board takes its reach
 * from that same template. Measured over 150 ticks on seeds 42 and 99, the
 * undertaking desire multiplier was `0.354` at p25, p50 **and** p75, identical on
 * both seeds: the boost was a flat constant wearing a predicate's clothes. This is
 * the same vacuity one term over from the one the temperament bracket caught
 * (impediment #829), and `ambitionPrefersVerb`'s docblock above is its sibling.
 *
 * Two changes make it discriminate:
 *
 * 1. **It asks the generating ambition, not the agent's whole pursued set.** The
 *    board knows *which* ambition proposed this candidate, so the diffuse question
 *    is not the one it has to ask. On the shipped corpus **19 of 77** real
 *    (ambition, template) pairs sit on a reach the proposing ambition has no
 *    affinity for at all — permitted by its template list, but not what it is
 *    about. Every one of those was paid the full flat boost before.
 * 2. **It reads the magnitude, not `> 0`.** `reachAffinity` is authored as a
 *    graded map (0.2–0.9) and was being collapsed to a boolean.
 *
 * Normalised by the ambition's *own* maximum affinity rather than used raw. Raw
 * magnitudes are not calibrated across 24 separately-authored ambitions, and since
 * no ambition authors a `1.0`, the raw form would cap every undertaking at `0.4`
 * — a uniform level cut dressed as a spread (measured: raw max `0.400`, mean
 * `0.258`; normalised max `0.500`, mean `0.331`, and 8 distinct values against 6).
 * Normalised, an undertaking on its ambition's most-preferred reach is paid
 * exactly what the flat term paid, and everything else is paid less in proportion
 * to how peripheral it is — which is the "how strongly, not whether" this term was
 * asked for.
 *
 * **Not a double-count of the temperament weight** (this issue's second Done-when).
 * `computeTemperamentWeight` reads two signals, and this reads neither: the
 * ambition's `preferredVerbs` *membership* (via `ambitionPrefersVerb`) and the
 * **template's** own `reachProfile`. This reads the **ambition's** `reachAffinity`
 * — a different field on a different entity. `decisionBoard.test.ts` pins the
 * independence on real data rather than leaving it to this paragraph.
 *
 * Fail-soft (NFP #4): an unresolvable ambition, an absent `reachAffinity`, or an
 * all-zero one reads `0` — an absent signal, never a thrown one, and never a
 * divide-by-zero.
 */
export function computeAmbitionCentralityBoost(
  ambitionTemplateId: string,
  reach: ReachDomain,
): number {
  const affinities = findAmbitionTemplate(ambitionTemplateId)?.reachAffinity;
  if (!affinities) return 0;

  const own = affinities[reach] ?? 0;
  if (own <= 0) return 0;

  const strongest = Math.max(...REACH_DOMAINS.map(d => affinities[d] ?? 0));
  if (strongest <= 0) return 0;

  return UNDERTAKING_AMBITION_CENTRALITY_BOOST * clamp01(own / strongest);
}

export function ambitionPrefersVerb(
  ambitionTemplateId: string,
  template: StrategicActionTemplate | undefined,
): boolean {
  if (!template) return false;
  const profile = findAmbitionTemplate(ambitionTemplateId)?.strategicProfile;
  return profile?.preferredVerbs.includes(template.verb) ?? false;
}

/**
 * The family mix the THR-1280 verdict requires.
 *
 * `1 + 1.6 × [the ambition prefers this verb] + 0.8 × reachAffinity + 0.4 × heat`
 * (+ `0.3 × heldTown`; the first two weights were 0.3 / 0.2 until THR-1525).
 * An encounter candidate sits at a flat `1.0`, so these weights are the whole of
 * how an undertaking's pull is tuned *relative* to an encounter's — the tunable
 * the plan asks for, in one place (NFP #1).
 *
 * The third weight is the grievance urgency term THR-1298 declared here and slice 6
 * filled. `grievanceHeat01` is the candidate's own vendetta heat on `[0, 1]`, zero
 * for every ordinary candidate — so a fresh vendetta outranks an ordinary ambition
 * and, as its heat decays, competes fairly and eventually leaves the board on its
 * own. Urgency *is* the decay curve: there is no grievance scheduler anywhere, and
 * the plan's substrate ruling is that the one board is the competition surface.
 *
 * The fourth weight is the held-town term (THR-1448): `heldTownAffinity01` is `1`
 * when the candidate's object is a Location the actor holds through an active
 * stance, `HELD_REALM_AFFINITY_SHARE` on the Realm's other holdings, `0` for every
 * other candidate — computed at the call site, where the candidate is in scope, on
 * the `grievanceHeat01` pattern. A keeper's board leans toward what they hold; it
 * goes here, on the temperament weight, and never on `desireMultiplier` (which is
 * axiological and shared with the encounter path) nor as a bridge constant between
 * families (THR-1301's lesson).
 */
export function computeTemperamentWeight(
  template: StrategicActionTemplate | undefined,
  reach: ReachDomain,
  ambitionNamesThisKind: boolean,
  grievanceHeat01 = 0,
  heldTownAffinity01 = 0,
): number {
  const reachAffinity = template?.reachProfile?.[reach] ?? 0;
  return 1
    + UNDERTAKING_TEMPERAMENT_AMBITION_WEIGHT * (ambitionNamesThisKind ? 1 : 0)
    + UNDERTAKING_TEMPERAMENT_REACH_WEIGHT * clamp01(reachAffinity)
    + GRIEVANCE_URGENCY_WEIGHT * clamp01(grievanceHeat01)
    + HELD_TOWN_AFFINITY_WEIGHT * clamp01(heldTownAffinity01);
}

// ─── Variety ────────────────────────────────────────────────────

/**
 * The share of its score a candidate keeps given how repeated it is.
 *
 * `varietyPenalty` is already computed per candidate by `scoreStrategicCandidates`
 * — `min(1, (boardCount - 1) × 0.2 + historyCount × 0.15)` over this agent's own
 * board duplicates and its recent starts — so this consumes the existing signal
 * rather than inventing a second one. That is the relocation plan §4 promised and
 * did not perform.
 *
 * Returns a multiplier in `[1 - BOARD_VARIETY_PENALTY_WEIGHT, 1]`. An encounter
 * entry has no analogue and is not discounted: `varietyPenalty` is defined over an
 * actor's undertaking history, and there is no encounter-side counter to read.
 * That asymmetry is deliberate and is the same one `temperamentWeight` already
 * carries, where the encounter family sits at a flat `1.0` baseline.
 *
 * Fail-soft (NFP #4): a candidate whose `varietyPenalty` is absent or non-finite
 * reads as unrepeated — an absent signal is never a penalty.
 */
export function computeBoardVarietyMultiplier(varietyPenalty: number | undefined): number {
  if (varietyPenalty === undefined || !Number.isFinite(varietyPenalty)) return 1;
  return 1 - BOARD_VARIETY_PENALTY_WEIGHT * clamp01(varietyPenalty);
}

// ─── The board ──────────────────────────────────────────────────

/**
 * Rank every candidate the agent has, of every family, on one currency.
 *
 * Pure with respect to game state. May throw — the caller catches and traces
 * `decision_board_error` rather than degrading in silence.
 */
export function scoreUnifiedBoard(input: BoardInput): BoardResult {
  const { graph, agentId, tick } = input;
  const entries: BoardEntry[] = [];

  const profile = resolveAxiologicalProfile(graph, agentId, tick, input.fundament);
  // THR-1582 — the window's per-agent shifts, read once for both families.
  const courageLean = (profile as Partial<Record<ValuePair, number>>)[META_VALUE_PAIR] ?? 0;
  const consecutiveFailures = input.consecutiveFailures ?? 0;

  // ── THR-1952: the Means want (mortal wealth S2) ──
  //
  // Founding costs first (only while `MEANS_CELL_COST_ENABLED`): a costed cell the
  // mortal cannot afford leaves the board, and when the mortal's most-wanted cell is
  // one of those, wanting it pushes them toward paying work. Then one want per board,
  // one multiplier on every paying entry. The multiplier weighs *what* is on the board,
  // never the forecast or the window (Law 20).
  const droppedIdx = new Set<number>();
  const meansDropped: string[] = [];
  let topCellUnaffordable = false;
  const deciderNode = graph.getNode(agentId);
  const deciderWealth = readWealth((deciderNode?.properties ?? {}) as Record<string, unknown>);
  if (MEANS_CELL_COST_ENABLED) {
    let topCellDesire = -Infinity;
    // The most-wanted cell is judged over every cell on the board, free or costed: a
    // free cell the mortal wants more means the unaffordable founding is not their top.
    for (const [index, candidate] of input.strategicCandidates.entries()) {
      const template = getStrategicTemplate(candidate.templateId);
      if (!template?.cellVariant) continue;
      const cost = meansCellCost(template);
      // THR-2008 — a founding the mortal cannot pay stays on when their faction can (the patron).
      const unaffordable = isFoundingUnaffordable(graph, agentId, deciderWealth, cost);
      if (unaffordable) {
        droppedIdx.add(index);
        meansDropped.push(candidate.templateId);
      }
      const desire = computeBoardDesireMultiplier(
        template?.motivations ?? [], profile,
        computeAmbitionCentralityBoost(candidate.ambitionId, pickPrimaryReach(template)),
        template?.motivationPoles,
      );
      if (desire > topCellDesire) {
        topCellDesire = desire;
        topCellUnaffordable = unaffordable;
      }
    }
  }
  const meansWant = readMeansWant(
    graph, agentId, profile as Partial<Record<string, number>>, topCellUnaffordable,
  ) ?? undefined;
  const payingMultiplier = meansWant?.multiplier ?? 1;

  // THR-1969 — Open the Markets' promise: in a town it opened, while prosperity holds,
  // a Shadow-led resident leans toward founding a guild (a thieves' guild, by the
  // founded guild's calling). One read per board; only `create × faction` takes it.
  const thievesWant = thievesGuildOfferWant(graph, agentId, tick);

  // ── Encounters: the baseline family ──
  //
  // `valuePerTick` IS the EVT — `(euRanking + pushBenefit + resistBenefit) /
  // totalCost`, already computed by the live scorer. Reading it rather than
  // recomputing is what makes this a genuine comparison: if the board and the
  // encounter scorer ever disagree about an encounter's value, the disagreement
  // is in the multipliers, which are visible on the entry.
  //
  // THR-1582: the forecast window's fit was computed once by `scoreAndSelect` and
  // rides on the candidate; applying the same number here keeps the two scorers from
  // disagreeing about the window. A candidate scored before S4 reads fit 1.
  //
  // THR-1668: the arrival commitment is applied here, where the decision is made.
  // THR-1674: only the goal's instance at `locationId` carries it. A copy of the
  // template elsewhere is a different encounter — committing to it walked The
  // First back to the town it had just left. No `locationId` → every instance.
  //
  // THR-2071: the context pull leans encounters against each other, not against
  // undertakings — see `boardContextPulls`.
  const goal = input.arrivalGoal;
  const contextPulls = boardContextPulls(input.encounterCandidates);
  for (const [index, candidate] of input.encounterCandidates.entries()) {
    const forecastFit = Number.isFinite(candidate.engagementFit) ? candidate.engagementFit : 1;
    const isGoal = goal !== undefined
      && candidate.entry.templateId === goal.templateId
      && (goal.locationId === undefined || candidate.entry.locationId === goal.locationId);
    const arrivalCommitment = isGoal ? ARRIVAL_GOAL_COMMITMENT_MULTIPLIER : 1;
    // THR-1686 — set by the appointment regime only while `APPOINTMENT_DISCOUNT_ON_BOARD`.
    const appointmentDiscount = candidate.appointmentDiscount;
    // THR-1781 — a paid whisper leans the board toward matching encounters.
    const whisperPull = candidate.whisperPull;
    // THR-2067 — the trade leans the board toward encounters of the mortal's role reach.
    const roleAffinityPull = roleAffinityBoardPull(candidate.roleAffinityMultiplier);
    // THR-2068 — The First's chosen path leans the board toward its two Reaches.
    const firstPathPull = candidate.firstPathPull;
    // THR-2291 — a fresh want leans the board toward scenes with the one it is aimed at.
    const aimPull = candidate.aimPull;
    // THR-2071 — where the mortal stands and who they are lean the pick, in the scorer's proportion.
    const contextTerms = boardContextTerms(candidate);
    const contextPull = contextPulls[index];
    // THR-1952 — an encounter whose outcome table pays its actor is paying work.
    const encEarning = input.paysActor?.(candidate.entry.templateId) ?? false;
    const encMeans = encEarning ? payingMultiplier : 1;
    // THR-1926 — the god's held Crossroads lean on this exact instance.
    const crossroadsLean = crossroadsLeanMultiplier(
      { family: 'encounter', templateId: candidate.entry.templateId, targetId: candidate.entry.locationId ?? null },
      input.crossroadsLean,
    );
    const score = candidate.valuePerTick * candidate.desireMultiplier * forecastFit * arrivalCommitment
      * (appointmentDiscount ?? 1) * (whisperPull ?? 1) * roleAffinityPull * (firstPathPull ?? 1)
      * (aimPull ?? 1) * contextPull * encMeans * crossroadsLean;
    // THR-2036: only a goal she would still take ranks first — one refused on arrival
    // (fit 0) or otherwise under the floor sorts by its score, so it cannot idle her.
    const roadGoal = isGoal && goal.restlessRoad === true && RESTLESS_ROAD_ARRIVAL_PRECEDENCE
      && score >= BOARD_SCORE_FLOOR;
    entries.push({
      family: 'encounter',
      id: candidate.entry.templateId,
      evt: candidate.valuePerTick,
      desireMultiplier: candidate.desireMultiplier,
      temperamentWeight: 1,
      score,
      ...(encEarning ? { meansEarning: true } : {}),
      ...(meansWant && encEarning ? { meansMultiplier: encMeans } : {}),
      ...(isGoal ? { arrivalCommitment } : {}),
      ...(roadGoal ? { restlessRoadGoal: true as const } : {}),
      ...(appointmentDiscount !== undefined ? { appointmentDiscount } : {}),
      ...(whisperPull !== undefined ? { whisperPull } : {}),
      ...(roleAffinityPull !== 1 ? { roleAffinityPull } : {}),
      ...(firstPathPull !== undefined ? { firstPathPull } : {}),
      ...(aimPull !== undefined ? { aimPull } : {}),
      ...(contextPull !== 1 ? { contextPull } : {}),
      ...(crossroadsLean !== 1 ? { crossroadsLean } : {}),
      // Terms ride even at weight 0, so the census can measure the off arm.
      ...(Object.keys(contextTerms).length > 0 ? { contextTerms } : {}),
      candidateIndex: index,
      forecast: candidate.engagementForecast,
      forecastFit,
      forecastZone: candidate.engagementZone ?? 'in',
    });
  }

  // ── Undertakings ──
  /** THR-2279 — undertakings with a victim, under a grievance that names a culprit. */
  const grievanceRows: { at: number; ambitionId: string; aimed: boolean }[] = [];
  for (const [index, candidate] of input.strategicCandidates.entries()) {
    // THR-1952 — a founding the mortal cannot afford is not on their board at all.
    if (droppedIdx.has(index)) continue;
    const template = getStrategicTemplate(candidate.templateId);
    const reach = pickPrimaryReach(template);

    const proficiency = safeCapability(graph, candidate.actorId, reach);
    const checkpointDifficulty = template?.cellVariant && candidate.objectTier
      ? UNDERTAKING_VERB_DIFFICULTY[template.cellVariant][candidate.objectTier - 1]
      : template?.checkpointDifficulty ?? UNDERTAKING_DEFAULT_CHECKPOINT_DIFFICULTY;
    // THR-1686 — a survey of a held lead (instant, carrying `leadPull`) has no dice:
    // it completes at `INSTANT_COMPLETION_BAND` and never rolls. The window would be
    // judging a roll that never happens, so the board takes it as certain. Every
    // other instant cell still faces the window — exempting them all was measured
    // at +560% to +2120% `observe` undertakings and rejected.
    const certain = CLUE_LEAD_SURVEY_SKIPS_WINDOW
      && candidate.executionMode === 'instant'
      && candidate.leadPull !== undefined;
    const advanceProbability = certain
      ? 1
      : forecastAdvanceProbability(proficiency, checkpointDifficulty);
    // THR-1582 — an undertaking's forecast is its checkpoint advance probability.
    const engagement: { fit: number; zone: EngagementZone } = certain
      ? { fit: 1, zone: 'certain' }
      : computeEngagementFit(advanceProbability, courageLean, consecutiveFailures);
    const payoff = resolveUndertakingPayoff(template, candidate.objectTier);

    // A candidate has not started, so the whole undertaking is remaining.
    const workTicks = template?.projectDuration ?? STRATEGIC_DEFAULT_PROJECT_WORK_TICKS;
    const checkpointsRemaining = Math.max(1, Math.ceil(workTicks / UNDERTAKING_PROGRESS_PER_ADVANCE));

    const evt = undertakingEVT(payoff, advanceProbability, checkpointsRemaining);

    const ambitionBoost = computeAmbitionCentralityBoost(candidate.ambitionId, reach);
    const leadPull = candidate.leadPull;
    const desireMultiplier = computeBoardDesireMultiplier(
      template?.motivations ?? [],
      profile,
      ambitionBoost,
      template?.motivationPoles,
    ) * (leadPull ?? 1);

    // The grievance this candidate would pursue, if any (THR-1298 slice 6). Resolved
    // per candidate rather than once per board because a board carries candidates from
    // several ambitions and only the ones under the vendetta may claim its urgency —
    // the lookup is two edge reads against an agent holding at most one grievance, and
    // an agent with none exits on the first.
    const grievanceEdge = findGrievanceForAmbitionTemplate(graph, candidate.actorId, candidate.ambitionId);
    const grievanceHeat = grievanceHeat01(grievanceEdge);
    // THR-2279 — revenge strikes the culprit first: a candidate whose victim is the
    // culprit of the grievance it would pursue ranks ahead of the avenger's other
    // quarrels, which stay on the board, only lower.
    // THR-2291 — the culprit is found through the one aim reader, so this rule and the
    // scene pull can never name different people; a want that names a person and is not
    // a grievance gets the same rule. A grievance the reader does not see (one passed to
    // an heir carries no minting event) keeps its own culprit, as before.
    const wantAim = readWantAimForTemplate(graph, candidate.actorId, candidate.ambitionId);
    const culpritId = wantAim?.person?.id ?? grievanceEdge?.properties.culpritAgentId;
    const aimedAtCulprit = typeof culpritId === 'string' && candidate.victimAgentId === culpritId;
    const culpritAim = aimedAtCulprit ? GRIEVANCE_CULPRIT_AIM_WEIGHT : 1;
    if (typeof culpritId === 'string' && candidate.victimAgentId !== undefined) {
      grievanceRows.push({ at: entries.length, ambitionId: candidate.ambitionId, aimed: aimedAtCulprit });
    }

    // A held town is a faction position (THR-1448): the keeper's work leans toward
    // what they hold. Keyed on the candidate's *object*, so most candidates read `0`
    // and the term discriminates by construction.
    const affinity = heldTownAffinity(input.holdStanding, candidate.targetNodeId);

    // THR-1952 — the Means multiplier rides the temperament weight, earning cells only.
    const cellEarning = isEarningCell(template);
    const cellMeans = cellEarning ? payingMultiplier : 1;
    const thievesGuildOffer = thievesWant !== 1 && candidate.templateId === THIEVES_GUILD_OFFER_CELL_ID
      ? thievesWant
      : 1;
    const temperamentWeight = computeTemperamentWeight(
      template, reach, ambitionPrefersVerb(candidate.ambitionId, template), grievanceHeat, affinity,
    ) * cellMeans * thievesGuildOffer * culpritAim;

    const varietyMultiplier = computeBoardVarietyMultiplier(
      candidate.scoreComponents?.varietyPenalty,
    );
    // THR-1926 — the god's held Crossroads lean on this exact (template, target).
    const crossroadsLean = crossroadsLeanMultiplier(
      { family: 'strategic_action', templateId: candidate.templateId, targetId: candidate.targetNodeId ?? null },
      input.crossroadsLean,
    );

    entries.push({
      family: 'strategic_action',
      id: candidate.templateId,
      evt,
      desireMultiplier,
      temperamentWeight,
      varietyMultiplier,
      advanceProbability,
      ambitionBoost,
      heldTownAffinity: affinity,
      ...(aimedAtCulprit ? { aimedAtCulprit: true as const } : {}),
      ...(leadPull !== undefined ? { leadPull } : {}),
      ...(cellEarning ? { meansEarning: true } : {}),
      ...(meansWant && cellEarning ? { meansMultiplier: cellMeans } : {}),
      ...(thievesGuildOffer !== 1 ? { thievesGuildOffer } : {}),
      ...(crossroadsLean !== 1 ? { crossroadsLean } : {}),
      score: evt * desireMultiplier * temperamentWeight * varietyMultiplier * engagement.fit * crossroadsLean,
      candidateIndex: index,
      forecast: advanceProbability,
      forecastFit: engagement.fit,
      forecastZone: engagement.zone,
      proficiency,
      difficulty: checkpointDifficulty,
    });
  }

  capOtherQuarrelsBelowCulprit(entries, grievanceRows);

  // Ties break on the input order both families already arrived in (each is
  // pre-ranked by its own scorer), never on `sort`'s unspecified behaviour for
  // equal keys — the board decides in live mode, and determinism is NFP #3.
  // THR-2036: a restless road's story ranks first on arrival, whatever its score
  // (`RESTLESS_ROAD_ARRIVAL_PRECEDENCE`); the scores stay honest for the trace.
  entries.sort((a, b) => (Number(!!b.restlessRoadGoal) - Number(!!a.restlessRoadGoal))
    || (b.score - a.score)
    // THR-2279 — at equal score, revenge strikes the culprit first.
    || (Number(!!b.aimedAtCulprit) - Number(!!a.aimedAtCulprit))
    || (a.candidateIndex - b.candidateIndex));

  return {
    entries,
    top: entries.slice(0, BOARD_TRACE_TOP_N),
    winner: entries.length > 0 ? entries[0] : null,
    ...(meansWant ? { meansWant } : {}),
    ...(meansDropped.length > 0 ? { meansDropped } : {}),
  };
}

// ─── Grievance aim ──────────────────────────────────────────────

/**
 * Revenge strikes the culprit first (THR-2279). Within one grievance, an undertaking
 * aimed at someone other than the culprit scores at most
 * `GRIEVANCE_OTHER_QUARREL_SHARE` of the best culprit-aimed one, so the culprit leads
 * that grievance's candidates whatever their EVT. The other quarrels stay on the
 * board, and win whenever the culprit offers nothing live this tick (no culprit row at
 * or above `BOARD_SCORE_FLOOR`). Encounter entries and
 * other ambitions are untouched. Compared on scores before the Crossroads lean, which
 * is then re-applied, so a held lean still moves the row it names. Mutates `entries`
 * in place (replacing capped rows).
 */
export function capOtherQuarrelsBelowCulprit(
  entries: BoardEntry[],
  rows: readonly { at: number; ambitionId: string; aimed: boolean }[],
): void {
  if (rows.length === 0) return;
  // Compared before the god's Crossroads lean (THR-1926): the cap orders the mortal's
  // own revenge, and a lean is the player's — it must still move whichever row it names.
  const unleaned = (e: BoardEntry): number => e.score / (e.crossroadsLean ?? 1);
  const bestAimed = new Map<string, number>();
  for (const r of rows) {
    if (!r.aimed) continue;
    const entry = entries[r.at];
    // A culprit row the board refused (forecast window, variety) is not an offer:
    // the other quarrels stand uncapped, as when the culprit offers nothing.
    if (!entry || !(entry.score >= BOARD_SCORE_FLOOR)) continue;
    bestAimed.set(r.ambitionId, Math.max(bestAimed.get(r.ambitionId) ?? 0, unleaned(entry)));
  }
  for (const r of rows) {
    if (r.aimed) continue;
    const best = bestAimed.get(r.ambitionId);
    const entry = entries[r.at];
    if (best === undefined || !entry) continue;
    const ceiling = best * GRIEVANCE_OTHER_QUARREL_SHARE;
    if (unleaned(entry) > ceiling) {
      entries[r.at] = { ...entry, score: ceiling * (entry.crossroadsLean ?? 1), cappedBelowCulprit: true };
    }
  }
}

// ─── EVT ────────────────────────────────────────────────────────

/**
 * `payoffValue × P² / (checkpointsRemaining × interval)`.
 *
 * See the module header for why `P` is squared — it is the plan's two named terms
 * multiplied out, not an error. Kept as a named function so the golden test can
 * pin the shape independently of how the board assembles its inputs.
 */
export function undertakingEVT(
  payoffValue: number,
  advanceProbability: number,
  checkpointsRemaining: number,
): number {
  const expectedPayoff = payoffValue * advanceProbability;
  const expectedDurationTicks =
    (checkpointsRemaining * UNDERTAKING_CHECKPOINT_INTERVAL_TICKS)
    / Math.max(advanceProbability, PROBABILITY_EPSILON);
  return expectedPayoff / Math.max(expectedDurationTicks, 1);
}

/**
 * Floor on the probability divisor.
 *
 * `computeOutcomeProbabilities` already clamps to `[0.05, 0.95]`, so this can only
 * bite if a caller hands in a hand-built zero. It exists so `undertakingEVT` is
 * total for every input rather than only for the ones the engine happens to
 * produce — a helper that divides by a caller's number owes that (NFP #4).
 */
const PROBABILITY_EPSILON = 0.01;

/**
 * `P(advance-equivalent)` — the odds a checkpoint lands on a band that moves the
 * undertaking forward, enumerated over all 100 rolls of the real ladder.
 *
 * **`successProbability` is the obvious answer and it is wrong**, by about five
 * points, always in the same direction. `CHECKPOINT_EFFECT_BY_BAND` sends
 * `critical_success`, `success` and `success_at_cost` to an advance — but it
 * sends **`near_miss` to a halt**, and a near miss is a *succeeding* roll:
 * `mapResolverOutcomeToStep` reclassifies a `success` whose margin is within
 * `NEAR_MISS_MARGIN` (5). So the top five points of the success range halt, and
 * `successProbability` counts them as advances. Below the scale probability floor
 * the error runs the other way — `FLOOR_UPGRADE_OUTCOME` turns sub-floor failures
 * into `success_at_cost`, which advances.
 *
 * Since the EVT squares this number, a systematic ~5-point error is not a rounding
 * concern; so the forecast enumerates instead of approximating. Every step below
 * calls the *same* function the dice call — `classifyResolutionRoll`,
 * `breakdownToOutcome`, `mapResolverOutcomeToStep`, `CHECKPOINT_EFFECT_BY_BAND` —
 * so a future edit to the band map or the near-miss margin moves the forecast with
 * it rather than leaving it quietly stale. The contract test drives the real
 * `resolveStepCore` over all 100 rolls and requires an exact match.
 *
 * 100 iterations per undertaking candidate, and candidates are capped per actor
 * (`STRATEGIC_MAX_CANDIDATES_PER_ACTOR`), so this is bounded arithmetic on the
 * decision path with no graph access (NFP #7).
 *
 * ## The band this actually responds over, measured
 *
 * `computeCapability` is a sigmoid over raw domain scores of 10–40, so competent
 * mortals sit near the top of it: a 150-tick seed-42 medium run resolved 384
 * checkpoints whose capability ranged **0.792–1.000** (mean 0.983) against
 * difficulties of 0.450–0.550. Across that band this forecast is monotone and
 * spread 0.21–0.48.
 *
 * Below roughly 0.65 it is **constant**, because the raw threshold drops under the
 * regional scale floor and `FLOOR_UPGRADE_OUTCOME` decides the band instead of the
 * roll. That is the ladder working as designed, not a dead term — but it is worth
 * stating, because a reader sanity-checking this function over a natural-looking
 * 0.2–0.8 sweep will see a flat 0.14 and conclude the forecast is broken. The unit
 * tests sweep the measured band for exactly that reason, and pin the floor-pinned
 * region separately so a change to `MIN_PROBABILITY_BY_SCALE` surfaces as a test
 * failure rather than as a quietly different ranking for incapable actors.
 */
export function forecastAdvanceProbability(capability: number, difficulty: number): number {
  // The checkpoint passes no `scale`, so both the adjust and the floor resolve at
  // their `'regional'` default — matching `undertakingCheckpoints`, which passes
  // none either.
  const { adjustedDifficulty } = applyScaleDifficultyAdjust(difficulty, capability, 0, 0, undefined);

  const probability = computeResolutionThreshold({
    actorId: FORECAST_ACTOR_LABEL,
    domain: REACH_DOMAINS[0],
    capability,
    difficulty: adjustedDifficulty,
    sphereFactor: 0,
    actionModifiers: 0,
  });

  const scaleMinP = MIN_PROBABILITY_BY_SCALE['regional'];
  const floorActive = probability < scaleMinP;
  const floorThreshold = Math.floor(scaleMinP * 100);

  let advances = 0;
  for (let roll = 1; roll <= 100; roll++) {
    const breakdown = classifyResolutionRoll(probability, roll);
    let outcome = breakdownToOutcome(breakdown);

    if (floorActive
      && roll <= floorThreshold
      && (outcome === 'failure' || outcome === 'critical_failure')) {
      outcome = FLOOR_UPGRADE_OUTCOME;
    }

    const band = mapResolverOutcomeToStep(outcome, breakdown.nearMiss);
    if (CHECKPOINT_EFFECT_BY_BAND[band] !== 'halt') advances++;
  }

  return advances / 100;
}

/**
 * `computeResolutionThreshold` takes an `actorId` purely for telemetry attribution
 * and never reads the graph with it. The forecast has no telemetry, so it passes a
 * label that says so rather than an id that would imply a lookup happened.
 */
const FORECAST_ACTOR_LABEL = 'board-forecast';

function safeCapability(graph: WorldGraph, actorId: string, reach: ReachDomain): number {
  try {
    return computeCapability(graph, actorId, reach);
  } catch {
    return 0.5;
  }
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}
