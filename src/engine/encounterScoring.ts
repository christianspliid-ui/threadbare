/**
 * Encounter Scoring — value-per-tick scoring with desire multiplier.
 *
 * Deterministic selection of the highest-scoring candidate from a set
 * of EncounterCacheEntry objects. Each candidate is scored by:
 *   finalScore = valuePerTick * desireMultiplier + resonance
 *
 * ─── Constants ──────────────────────────────────────────────────
 * | Name                        | Default | Purpose                                    |
 * |-----------------------------|---------|--------------------------------------------|
 * | MINIMUM_DESIRE              | 0.1     | Floor for desire multiplier (prevents zero) |
 * | GROWTH_REWARD_WEIGHT        | 0.4     | Weight for tier growth value (stub = 0)    |
 * | IDLE_SCORE_THRESHOLD        | 0.05    | Below this, agent idles instead of acting  |
 * | AMBITION_REACH_BOOST        | 0.5     | Boost at full ambition pull (THR-2279)     |
 * | ENCOUNTER_RESONANCE_MULTIPLIER | 0.1  | Per net-sphere score resonance bonus       |
 * | ENCOUNTER_RESONANCE_CAP     | 0.5     | Maximum resonance modifier per encounter   |
 * | RARITY_ENCOUNTER_SCORE_MULTIPLIER | {1:1.0,2:1.3,3:1.7,4:2.5} | Rarity boost on encounter base score |
 *
 * ─── Tracing ────────────────────────────────────────────────────
 * Emits ScoringTrace (category: 'encounter_scoring') with top 5
 * candidates and selected action.
 *
 * ─── Fail-soft ──────────────────────────────────────────────────
 * | Failure case                    | Fallback                           |
 * |---------------------------------|------------------------------------|
 * | Missing agent node              | Return null selected, empty trace  |
 * | Missing axiological profile     | Use all-zeros profile              |
 * | computeCapability throws        | Use 0.5 (uncertain)               |
 * | Distance lookup fails           | Infinity travel cost → low score   |
 * | Empty candidates array          | Return null selected immediately   |
 * | Missing hex sphere affinity     | resonance = 0 (fail-soft)          |
 * | No encounter sphereAffinity     | resonance = 0 (fail-soft)          |
 *
 * ─── PRNG ───────────────────────────────────────────────────────
 * None — scoring is fully deterministic. Same inputs → same output.
 */

import type { EncounterCacheEntry } from './encounterCache';
import { FACTION_JOIN_FIT_BONUS } from '../data/faction-constants';
import { getFactionMembershipEdges } from './graphQueries';
import type { WorldGraph } from './graph';
import type { GraphNode } from '../types/graph';
import { resolveLocationToHex } from './encounterAwareness';
import { computeBrokenDriftBonus } from './brokenState';
import { computeRelocationIntentBonus } from './relocationIntent';
import { computeAppointmentPull, type AppointmentContext } from './appointments';
import { hexDistance } from '../lib/hexMath';
import { DRAW_TOGETHER_PULL_WEIGHT } from '../data/group-constants';
import type { ScoringTrace } from '../types/trace';
import type { ValuePair, AxiologicalProfile, MotivationPoles } from '../types/agent';
import { META_VALUE_PAIR } from '../types/agent';
import { VALUE_PAIRS } from '../types/agent';
import type { ReachDomain } from '../types/traits';
import type { SphereName } from '../types/index';
import type { SphereAffinity } from '../types/sphereAffinity';
import type { FundamentState } from '../types/worldSoul';
import { computeCapability, computeReachShare, computeTier } from './domainCapability';
// Distance matrix removed — hex distance used for travel cost estimation
import { getDivineInfluences, buildValueOverlay } from './interventionEffects';
import { BASE_ENCOUNTER_GROWTH, difficultyScaling, PROMOTION_ELIGIBLE_MULTIPLIER } from './capabilityGrowth';
import { computeBondModifier } from './socialEncounterGeneration';
import { getScoringBoost } from './factionRankBonus';
import { getTraitsForNode } from './traits';
import type { TraitDefinitionProperties, ReputationEffects } from '../types/traits';
import { REPUTATION_SCORING_WEIGHT, MARK_REVEAL_SCORING_BONUS, MARK_REVEAL_SCORING_CAP, INTEL_SCORING_BONUS } from '../data/agent-behavior-constants';
import type { ActionScale, HiddenMark, IntelligenceRecord } from '../types/unifiedAction';
import { scaledStepProbability } from './scaledForecast';
import { evaluateMarkReveals } from './hiddenMarks';
import { findActionableIntelligence, emitIntelligenceReferenced } from './intelligence';
import { getChainProgress, computeChainBonus } from './encounterChains';
import { getNodeSphereAffinity, getDominantSphere, SPHERE_AXIOLOGICAL_MAP, applyAxiologicalShift } from './sphereAffinity';
import { SPHERE_OPPOSITES } from './cosmology';
import { SPHERE_NAMES } from '../types/index';
import type { EffectRuntimeState } from '../types/effects';
import { getBehaviorWeights, computeBehaviorWeightMultiplier } from './effects/effectQueries';
import type { EligibilityFunnelCounters } from './kpi/gameplayKpi';
import type { TraceBuffer } from './traceBuffer';
import { computeBranchingCuratorMultiplier } from './encounter/branchingCurator';
import {
  ambitionReachPull,
  readActiveAmbitionsForScoring,
  AMBITION_FULL_PULL,
  type ActiveAmbitionForScoring,
} from './ambitionBoost';
import { computeSurfaceKey, getSurfaceAxisValues } from './encounterSurface';
import { computeEconomicContextBonus, resolveGoverningProsperity } from './economicContext';
import { computeLocationTraitBonus } from './locationTraitBonus';

// ─── Constants (re-exported from central tuning file) ───────────
export {
  MINIMUM_DESIRE,
  DESIRE_SCORE_POLE_MODE,
  GROWTH_REWARD_WEIGHT,
  IDLE_SCORE_THRESHOLD,
  AMBITION_REACH_BOOST,
  STEP_PROBABILITY_OFFSET,
  FAMILIARITY_DECAY_PER_ATTEMPT,
  FAMILIARITY_MAX_PENALTY,
  EXPLORATION_NOVELTY_BONUS,
  EXPLORATION_BONUS_DECAY_TICKS,
  TRAVEL_COST_WEIGHT,
  PERSONALITY_SCORE_EXPONENT,
  PERSONALITY_SELECTION_WEIGHT,
  WANDERLUST_MAX_DISCOUNT,
  WANDERLUST_PAIR,
  ROLE_PRIMARY_AFFINITY_BONUS,
  ROLE_SECONDARY_AFFINITY_BONUS,
  NOVELTY_GLOBAL_HALF_LIFE,
  NOVELTY_GLOBAL_MAX_PENALTY,
  NOVELTY_AGENT_HALF_LIFE,
  NOVELTY_AGENT_MAX_PENALTY,
  NOVELTY_CATEGORY_WINDOW_TICKS,
  NOVELTY_CATEGORY_QUOTA_SOFT,
  NOVELTY_CATEGORY_QUOTA_MAX_PENALTY,
  NOVELTY_COMBINED_CAP,
} from '../data/agent-behavior-constants';

import {
  MINIMUM_DESIRE,
  DESIRE_SCORE_POLE_MODE,
  GROWTH_REWARD_WEIGHT,
  IDLE_SCORE_THRESHOLD,
  AMBITION_REACH_BOOST,
  STEP_PROBABILITY_OFFSET,
  FAMILIARITY_DECAY_PER_ATTEMPT,
  FAMILIARITY_MAX_PENALTY,
  EXPLORATION_NOVELTY_BONUS,
  EXPLORATION_BONUS_DECAY_TICKS,
  TRAVEL_COST_WEIGHT,
  PERSONALITY_SCORE_EXPONENT,
  PERSONALITY_SELECTION_WEIGHT,
  WANDERLUST_MAX_DISCOUNT,
  WANDERLUST_PAIR,
  RUIN_LOCATION_SUBTYPES,
  RUINS_SEEKER_TRAIT_TAG,
  RUINS_TRAIT_BONUS,
  RUINS_TRAIT_BONUS_PER_LEVEL,
  EXPLORATION_ATTRACTION_WEIGHT,
  DIVINE_HUNCH_FIND_BONUS,
  ANOMALY_DISCOVERY_BASE_BONUS,
  ANOMALY_EYE_SCALING,
  ANOMALY_VEIL_SCALING,
  ANOMALY_EYE_THRESHOLD,
  ROLE_PRIMARY_AFFINITY_BONUS,
  ROLE_SECONDARY_AFFINITY_BONUS,
  NOVELTY_GLOBAL_HALF_LIFE,
  NOVELTY_GLOBAL_MAX_PENALTY,
  NOVELTY_AGENT_HALF_LIFE,
  NOVELTY_AGENT_MAX_PENALTY,
  NOVELTY_CATEGORY_WINDOW_TICKS,
  NOVELTY_CATEGORY_QUOTA_SOFT,
  NOVELTY_CATEGORY_QUOTA_MAX_PENALTY,
  NOVELTY_COMBINED_CAP,
  NOVELTY_TEMPLATE_SHARE_CEILING,
  NOVELTY_EMA_DECAY,
  NOVELTY_EMA_CEILING_THRESHOLD,
  NOVELTY_GLOBAL_SHARE_TARGET,
  NOVELTY_GLOBAL_SHARE_MIN_SAMPLES,
  NOVELTY_GLOBAL_SHARE_EXPONENT,
} from '../data/agent-behavior-constants';
import { ANOMALY_RESOURCE_MAP } from '../data/resource-content';
import { NPC_ROLE_REACH_MAP } from '../types/npc';
import type { NpcRole } from '../types/npc';
import type { HexTile } from '../types/index';
import { getRarityTier } from './rarity';
import { computeEngagementFit, type EngagementZone } from './engagementWindow';
import { heldStoryTooHard } from './heldStoryFloor';
import {
  BRANCHING_QUEST_WINDOW_EXEMPT_SCOPE,
  type BranchingQuestWindowExemptScope,
} from './encounter/branchingConstants';
import { ENGAGE_VALUE_ODDS_NEUTRAL, ENGAGE_VALUE_ODDS_PIVOT } from '../data/agent-behavior-constants';
import { RARITY_ENCOUNTER_SCORE_MULTIPLIER } from '../data/rarity-constants';
import {
  createStandingModifierReader,
  forecastEncounterExpectedUtility,
  type EncounterForecast,
  type StandingModifierReader,
} from './plannerForecast';

// ─── Sphere Resonance Constants ─────────────────────────────────

/** Score bonus per net sphere alignment point (aligned minus opposed) */
export const ENCOUNTER_RESONANCE_MULTIPLIER = 0.1;

/** Maximum (and minimum negative) resonance modifier per encounter candidate */
export const ENCOUNTER_RESONANCE_CAP = 0.5;

// ─── Global Sphere Resonance Constants (World-Soul) ─────────────

/** Converts sphere weight deviation into encounter score bonus from global World-Soul state */
export const ENCOUNTER_RESONANCE_SCALE = 2.0;

/** Minimum global resonance score (prevents sphere recession from completely blocking encounters) */
export const ENCOUNTER_RESONANCE_FLOOR = -0.15;

// ─── Axiological Drift Constants (World-Soul) ─────────────────

/** Converts sphere weight deviation into axiological value shift */
export const AXIOLOGICAL_DRIFT_SCALE = 1.5;

/** Maximum drift per axiological pair from World-Soul */
export const AXIOLOGICAL_DRIFT_MAX = 0.15;

/** Minimum sphere weight deviation before drift activates (prevents noise from balanced states) */
export const DRIFT_ACTIVATION_THRESHOLD = 0.03;

/**
 * Sphere → Axiological pair drift mapping.
 * Maps each sphere to its affected axiological pair and direction.
 *
 * Sign convention: drift is applied as `deviation * direction * SCALE` onto
 * `AxiologicalProfile`, where **+1 is the pair's FIRST pole** and -1 the second.
 * So `tradition_novelty` positive = tradition, negative = novelty;
 * `loyalty_ambition` positive = loyalty, negative = ambition;
 * `mercy_ruthlessness` positive = mercy, negative = ruthlessness.
 *
 * THR-1292 slice 1 — this table was half-dead and half-inverted:
 *  - `mercy_ambition` and `tradition_progress` are not members of `VALUE_PAIRS`,
 *    so nine of the twelve rows wrote keys nothing ever read (`undefined ?? 0`).
 *  - The three live rows (order/matter/time) carried a sign opposite to their own
 *    stated intent, because the author's mental axis ran ambition-positive while
 *    canonical `loyalty_ambition` is loyalty-positive.
 * Each row below is re-expressed in canonical pairs at the polarity its original
 * intent comment asked for; the trailing comment states the pole now driven.
 */
export const SPHERE_DRIFT_MAP: Record<SphereName, { pair: keyof AxiologicalProfile; direction: number }> = {
  // Foundation Spheres
  chaos: { pair: 'loyalty_ambition', direction: -0.5 }, // +ambition (disruption)
  order: { pair: 'loyalty_ambition', direction: 0.5 }, // +loyalty (stability)
  light: { pair: 'tradition_novelty', direction: -0.5 }, // +novelty (revelation)
  darkness: { pair: 'tradition_novelty', direction: 0.5 }, // +tradition (mystery)
  // Creation Spheres
  force: { pair: 'loyalty_ambition', direction: -1 }, // +ambition
  matter: { pair: 'loyalty_ambition', direction: 1 }, // +loyalty
  energy: { pair: 'loyalty_ambition', direction: -0.5 }, // +ambition (weaker)
  life: { pair: 'mercy_ruthlessness', direction: 1 }, // +mercy
  mind: { pair: 'tradition_novelty', direction: -1 }, // +novelty
  spirit: { pair: 'tradition_novelty', direction: 1 }, // +tradition
  time: { pair: 'loyalty_ambition', direction: 0.5 }, // +loyalty (weaker)
  entropy: { pair: 'mercy_ruthlessness', direction: -1 }, // +ruthlessness (decay)
};

/**
 * Compute the resonance bonus for an encounter at a given hex location.
 * Compares the encounter's sphere with its opposition sphere at the location.
 * Positive = aligned location, Negative = opposing location.
 * Fail-soft: undefined hexAffinity or encounterSphere → 0.
 */
export function computeResonance(
  hexAffinity: SphereAffinity | undefined,
  encounterSphere: SphereName | undefined,
): number {
  if (!hexAffinity || !encounterSphere) return 0;
  const locationScore = hexAffinity.scores[encounterSphere] ?? 0;
  const oppositionSphere = SPHERE_OPPOSITES[encounterSphere];
  const oppositionScore = oppositionSphere ? (hexAffinity.scores[oppositionSphere] ?? 0) : 0;
  const raw = (locationScore - oppositionScore) * ENCOUNTER_RESONANCE_MULTIPLIER;
  return Math.min(ENCOUNTER_RESONANCE_CAP, Math.max(-ENCOUNTER_RESONANCE_CAP, raw));
}

/**
 * Compute global encounter scoring bonus from World-Soul sphere balance.
 * Encounters whose sphere matches the world's dominant spheres score higher.
 * Fail-soft: undefined fundament or encounterSphere → 0.
 */
export function computeEncounterResonance(
  encounterSphere: SphereName | undefined,
  fundament: FundamentState | undefined,
): number {
  if (!fundament || !encounterSphere) return 0;

  const weight = fundament.sphereWeights[encounterSphere];
  if (weight === undefined) return 0;

  const balanced = 1 / SPHERE_NAMES.length;
  const deviation = weight - balanced;

  // Positive deviation → sphere is dominant → encounters score higher
  // Negative deviation → sphere is recessive → encounters score lower
  const raw = deviation * ENCOUNTER_RESONANCE_SCALE;

  // Apply floor but no cap (deviation can be large)
  return Math.max(ENCOUNTER_RESONANCE_FLOOR, raw);
}

/**
 * Compute axiological drift from World-Soul state.
 * Returns partial axiological profile with drift deltas applied to affected pairs.
 * Fail-soft: undefined fundament → empty drift object.
 */
export function computeWorldSoulValueDrift(
  fundament: FundamentState | undefined,
): Partial<AxiologicalProfile> {
  if (!fundament) return {};

  const drift: Partial<AxiologicalProfile> = {};

  // Clamp helper
  const clamp = (value: number, min: number, max: number): number =>
    Math.max(min, Math.min(max, value));

  for (const sphere of SPHERE_NAMES) {
    const weight = fundament.sphereWeights[sphere];
    if (weight === undefined) continue;

    const balanced = 1 / SPHERE_NAMES.length;
    const deviation = weight - balanced;

    // Skip if below activation threshold
    if (Math.abs(deviation) < DRIFT_ACTIVATION_THRESHOLD) continue;

    const mapping = SPHERE_DRIFT_MAP[sphere];
    if (!mapping) continue;

    // Accumulate drift for this pair
    const currentDrift = drift[mapping.pair] ?? 0;
    const newDrift = currentDrift + deviation * mapping.direction * AXIOLOGICAL_DRIFT_SCALE;
    drift[mapping.pair] = clamp(newDrift, -AXIOLOGICAL_DRIFT_MAX, AXIOLOGICAL_DRIFT_MAX);
  }

  return drift;
}

// ─── Familiarity Discount (B.1) ─────────────────────────────────

/** Tracks how many times an agent has attempted each encounter template. */
export interface FamiliarityRecord {
  attemptCount: Record<string, number>;
}

/**
 * Compute familiarity penalty for a repeated encounter.
 * Returns 0..FAMILIARITY_MAX_PENALTY — multiply final score by (1 - penalty).
 * Fail-soft: missing record → 0 penalty.
 */
export function computeFamiliarityPenalty(
  record: FamiliarityRecord | undefined,
  templateId: string,
): number {
  if (!record) return 0;
  const count = record.attemptCount[templateId] ?? 0;
  if (count === 0) return 0;
  return Math.min(count * FAMILIARITY_DECAY_PER_ATTEMPT, FAMILIARITY_MAX_PENALTY);
}

// ─── Exploration Bonus (B.2) ────────────────────────────────────

/** Tracks which locations an agent has visited and when. */
export interface ExplorationRecord {
  visitedLocations: Record<string, number>;
}

/**
 * Compute exploration bonus for an encounter at a given location.
 * Unvisited = full bonus, recently visited = decaying bonus, long-ago visited = 0.
 * Fail-soft: missing record → full bonus everywhere (pushes activity).
 */
export function computeExplorationBonus(
  record: ExplorationRecord | undefined,
  locationId: string,
  currentTick: number,
): number {
  if (!record) return EXPLORATION_NOVELTY_BONUS;
  const visitTick = record.visitedLocations[locationId];
  if (visitTick === undefined) return EXPLORATION_NOVELTY_BONUS;
  const ticksSinceVisit = currentTick - visitTick;
  if (ticksSinceVisit >= EXPLORATION_BONUS_DECAY_TICKS) return 0;
  // Linear decay from full bonus to 0
  const remaining = 1 - ticksSinceVisit / EXPLORATION_BONUS_DECAY_TICKS;
  return EXPLORATION_NOVELTY_BONUS * remaining;
}

// ─── Ruins Exploration Scoring ──────────────────────────────────

/** Adventurers Guild rank → effective ruin_seeker level */
const GUILD_RANK_RUIN_LEVEL: Record<string, number> = {
  journeyman: 1,
  sergeant: 2,
  lieutenant: 3,
  leader: 3,
};

/**
 * Compute ruins location bonus. Only active when the agent has a `ruin_seeker`
 * trait (from divine bestowment or archetype), a possession with
 * `grantsTraitWhileHeld: 'ruin_seeker'` (treasure maps), OR is a member of
 * the Adventurers Guild (rank determines effective level).
 *
 * Returns 0 for non-ruin locations or agents without any ruin-seeking source.
 */
export function computeRuinsBonus(
  graph: WorldGraph,
  locationId: string,
  agentId: string,
): number {
  // Check location is a ruin type
  const locationNode = graph.getNode(locationId);
  if (!locationNode) return 0;
  const subtype = locationNode.properties?.subtype ?? locationNode.properties?.locationType;
  if (!subtype || !RUIN_LOCATION_SUBTYPES.has(subtype as string)) return 0;

  // Check agent has ruin_seeker trait via has_trait edges
  let traitLevel = 0;
  const traitEdges = graph.getOutgoingEdges(agentId, 'has_trait');
  for (const edge of traitEdges) {
    const traitNode = graph.getNode(edge.target);
    if (!traitNode) continue;
    const tags = traitNode.properties?.tags as string[] | undefined;
    if (tags && tags.includes(RUINS_SEEKER_TRAIT_TAG)) {
      traitLevel = Math.max(traitLevel, (edge.properties?.level as number) ?? 1);
    }
  }

  // Check possessions that grant ruin_seeker while held (treasure maps)
  const possessionEdges = graph.getOutgoingEdges(agentId, 'possesses');
  for (const edge of possessionEdges) {
    const item = graph.getNode(edge.target);
    if (!item) continue;
    if (item.properties?.grantsTraitWhileHeld === RUINS_SEEKER_TRAIT_TAG) {
      const itemLevel = (item.properties?.grantedTraitLevel as number) ?? 1;
      traitLevel = Math.max(traitLevel, itemLevel);
    }
  }

  // Check Adventurers Guild membership via member_of edges
  const memberEdges = getFactionMembershipEdges(graph, agentId);
  for (const edge of memberEdges) {
    const factionDefId = edge.properties?.factionDefId as string | undefined;
    if (factionDefId !== 'adventuring_guild') continue;
    const rank = (edge.properties?.rank as string) ?? 'journeyman';
    const guildLevel = GUILD_RANK_RUIN_LEVEL[rank] ?? 1;
    traitLevel = Math.max(traitLevel, guildLevel);
  }

  if (traitLevel === 0) return 0;

  return RUINS_TRAIT_BONUS + traitLevel * RUINS_TRAIT_BONUS_PER_LEVEL;
}

/**
 * Compute anomaly discovery bonus — Eye/Veil-skilled agents are drawn to anomaly encounters.
 * Only applies when the location is an undiscovered anomaly.
 * Scales with agent's Eye and Veil reach shares (THR-1580): a standing gate and a
 * graded pull, not a d100 read. The share keeps the gate where it was (raw 6) and
 * grades the pull across the whole population, where the pre-refit curve saturated
 * it at raw ~18 so a raw-18 dabbler pulled as hard as a raw-40 seer.
 *
 * @returns Scoring bonus (0.0 if agent doesn't qualify or location isn't an anomaly)
 */
export function computeAnomalyDiscoveryBonus(
  graph: WorldGraph,
  locationId: string,
  agentId: string,
): number {
  const locationNode = graph.getNode(locationId);
  if (!locationNode) return 0;

  // Check location is an undiscovered anomaly
  const props = locationNode.properties as Record<string, unknown> | undefined;
  if (!props) return 0;
  if (props.isAnomalyLocation !== true) return 0;
  if (props.discoveredByExploration === true) return 0; // already discovered

  const subtype = (props.locationSubtype ?? props.locationType) as string | undefined;
  if (!subtype || !ANOMALY_RESOURCE_MAP[subtype]) return 0;

  // Check agent's Eye reach share meets threshold (computeReachShare is fail-soft: a throwing walk reads 0)
  const eyeCap = computeReachShare(graph, agentId, 'eye');
  if (eyeCap < ANOMALY_EYE_THRESHOLD) return 0;
  const veilCap = computeReachShare(graph, agentId, 'veil');

  // Scale bonus with Eye and Veil capability
  const eyeBonus = eyeCap * ANOMALY_EYE_SCALING * 10; // per 0.1 capability
  const veilBonus = veilCap * ANOMALY_VEIL_SCALING * 10;

  return ANOMALY_DISCOVERY_BASE_BONUS + eyeBonus + veilBonus;
}

/**
 * Compute exploration attraction bonus from hex.mark_ground divine action.
 * Applies regardless of trait — direct divine override.
 */
export function computeExplorationAttractionBonus(
  tiles: readonly HexTile[] | undefined,
  col: number | undefined,
  row: number | undefined,
): number {
  if (!tiles || col === undefined || row === undefined) return 0;
  const tile = tiles.find(t => t.coord.col === col && t.coord.row === row);
  if (!tile) return 0;
  return (tile.explorationAttraction ?? 0) * EXPLORATION_ATTRACTION_WEIGHT;
}

/**
 * Compute the Draw Together convergence bonus (THR-74) — the encounter-scoring
 * read-site that makes the divine action's "convergence pressure" a live pull.
 *
 * When the ascendant has drawn a scattered mortal toward a company, `draw_together`
 * stamps the mortal's node with a convergence hex and an expiry (`convergePullHexCol`
 * / `convergePullHexRow` / `convergePullUntilTick`). While that window is open, every
 * candidate encounter is nudged up in proportion to how close its location sits to the
 * convergence hex — so the mortal's *own* choices bend toward gathering, and none of it
 * is a command (the agent still picks, the odds are only tilted — Vision non-negotiable).
 *
 * This mirrors the `hex.mark_ground` attraction term above (a hex-proximity score
 * boost), but keyed per-agent rather than per-tile. A candidate at the convergence hex
 * earns the full {@link DRAW_TOGETHER_PULL_WEIGHT}; the bonus decays with hex distance
 * so nearer-to-convergence stories win. Fail-soft: no window, expired, or a missing
 * hex on either side returns 0.
 */
export function computeConvergenceBonus(
  agentNode: GraphNode | undefined,
  entryCol: number | undefined,
  entryRow: number | undefined,
  tick: number,
): number {
  if (!agentNode || entryCol === undefined || entryRow === undefined) return 0;
  const props = agentNode.properties as Record<string, unknown>;
  const until = props.convergePullUntilTick;
  if (typeof until !== 'number' || tick >= until) return 0;
  const col = props.convergePullHexCol;
  const row = props.convergePullHexRow;
  if (typeof col !== 'number' || typeof row !== 'number') return 0;
  const dist = hexDistance({ col, row }, { col: entryCol, row: entryRow });
  return DRAW_TOGETHER_PULL_WEIGHT / (1 + dist);
}

/**
 * Compute divine hunch bonus for Find-type encounters.
 * Written by hex.whisper_intuition to the thread edge.
 * Applies regardless of trait — direct divine override.
 */
export function computeDivineHunchBonus(
  graph: WorldGraph,
  agentId: string,
  encounterReach: string | undefined,
  tick: number,
): number {
  // Divine hunch boosts encounters at the Eye and Shadow reaches (Find-oriented)
  if (encounterReach !== 'eye' && encounterReach !== 'shadow') return 0;

  // Check thread edges for divineHunch property
  const threadEdges = graph.getIncomingEdges(agentId, 'thread');
  for (const edge of threadEdges) {
    const hunch = edge.properties?.divineHunch as
      | { strength?: number; expiresAtTick?: number } | undefined;
    if (!hunch) continue;
    if (hunch.expiresAtTick !== undefined && hunch.expiresAtTick <= tick) continue;
    return (hunch.strength ?? 1) * DIVINE_HUNCH_FIND_BONUS;
  }
  return 0;
}

// ─── THR-1740: quest window scope + odds-neutral value ──────────

/**
 * THR-1740 (Decision 1) — does this candidate keep the shipped window scoring (the
 * too-easy exemption, no odds-neutral scale)? Only branching quests can, and only for
 * the mortals `scope` names. An unknown scope reads as `'all'` (today's behaviour).
 */
export function questKeepsShippedScoring(
  isQuestEncounter: boolean,
  isThreaded: boolean,
  scope: BranchingQuestWindowExemptScope = BRANCHING_QUEST_WINDOW_EXEMPT_SCOPE,
): boolean {
  if (!isQuestEncounter) return false;
  if (scope === 'none') return false;
  if (scope === 'threaded') return isThreaded;
  return true;
}

/**
 * THR-1740 (Decision 3) — value-per-tick multiplier that stops value growing with the
 * odds above the window's midpoint: `pivot / F` when `F > pivot`, else 1. Expected
 * utility already counts the odds once; the window judges them, so they do not earn
 * value twice. 1 when the window is bypassed (not a free choice), when the candidate
 * keeps the shipped scoring, when `F` is not finite, or when the pivot is ≤ 0.
 */
export function computeOddsNeutralScale(
  forecast: number,
  windowBypassed: boolean,
  keepsShipped: boolean,
  enabled: boolean = ENGAGE_VALUE_ODDS_NEUTRAL,
  pivot: number = ENGAGE_VALUE_ODDS_PIVOT,
): number {
  if (!enabled || windowBypassed || keepsShipped) return 1;
  if (!Number.isFinite(forecast) || !Number.isFinite(pivot) || pivot <= 0) return 1;
  return forecast > pivot ? pivot / forecast : 1;
}

/** Is the mortal threaded to the ascendant? Fail-soft: a throwing read is `false`. */
function isThreadedAgent(graph: WorldGraph, agentId: string): boolean {
  try {
    return graph.getIncomingEdges(agentId, 'thread').length > 0;
  } catch {
    return false;
  }
}

// ─── Result Types ───────────────────────────────────────────────

export interface ScoredCandidate {
  entry: EncounterCacheEntry;
  completionProb: number;
  expectedReward: number;
  /** Phase 4: Expected utility from 5-tier outcome ladder (replaces binary completionProb * reward) */
  expectedUtility: number;
  /**
   * THR-1579 — the engagement forecast `F`: P(the action ends in the success
   * family), from `forecastEncounterExpectedUtility`. Read by the forecast window
   * (S4); carried and traced now so the number is inspectable before it gates.
   */
  engagementForecast: number;
  /**
   * THR-1582 (S4) — the forecast window's multiplier on this candidate's score,
   * from `computeEngagementFit(engagementForecast, courage, setbacks)`. 1 in the
   * window, <1 above or below it, 0 when refused. Already folded into `finalScore`.
   */
  engagementFit: number;
  /** THR-1582 — where `engagementForecast` sat against the mortal's window. */
  engagementZone: EngagementZone;
  /**
   * THR-1740 — the window `computeEngagementFit` used (after courage and setback
   * shifts); NaN when the window is bypassed. Stamped on the commit so the gauge can
   * judge the mortal's own window.
   */
  engagementWindowLow: number;
  engagementWindowHigh: number;
  /** THR-1740 — value-per-tick multiplier above `ENGAGE_VALUE_ODDS_PIVOT` (1 at or below it, when the window is bypassed, or when `questKeepsShipped`). Already inside `valuePerTick`. */
  oddsNeutralScale: number;
  /** THR-1740 — a branching quest scored as shipped because of `BRANCHING_QUEST_WINDOW_EXEMPT_SCOPE` (a threaded mortal's quest, at the default). */
  questKeepsShipped: boolean;
  /**
   * THR-1686 — the `leaning` appointment regime's overrun discount
   * (`APPOINTMENT_OVERRUN_DISCOUNT`), set by the regime block on a candidate that would
   * outlast the slack. The regime also scales `finalScore`, but the live board never
   * reads `finalScore`, so this is the channel that reaches it (behind
   * `APPOINTMENT_DISCOUNT_ON_BOARD`). Absent on every other candidate.
   */
  appointmentDiscount?: number;
  /**
   * THR-1781 — the pull of the god's live whispers on this candidate
   * (`computeWhisperPull`), already folded into `finalScore` and read by the live
   * board. Absent when no whisper leans this way.
   */
  whisperPull?: number;
  /**
   * THR-2068 — The First's chosen path's lean on this candidate (`firstPathPullFor`),
   * already folded into `finalScore` and read by the live board. Absent when the
   * scene's main Reach is neither of the path's two, and on every other mortal.
   */
  firstPathPull?: number;
  /**
   * THR-2291 — the holder's want aimed at this scene's other party (`wantAimPullFor`),
   * already folded into `finalScore` and read by the live board. Absent when the scene
   * is not with the aimed person, and on every mortal with no aim.
   */
  aimPull?: number;
  /** THR-2291 — the minting event of the want behind `aimPull`, for the receipt's provenance. */
  aimEventId?: string;
  /** THR-2291 — the aimed person's name, for the receipt clause. */
  aimPersonName?: string;
  /** Phase 4: Estimated benefit of pushing (Q spend for better odds), 0 if not applicable */
  pushBenefit: number;
  /** Phase 4: Estimated benefit of resist option, 0 if not applicable */
  resistBenefit: number;
  travelCost: number;
  totalCost: number;
  valuePerTick: number;
  /** THR-1525: conviction over the encounter motivations — |v| on unpinned axes, signed on pinned ones. */
  axiologicalScore: number;
  /** THR-1525: how many motivations carry a pole pin (0 = both poles drawn on every axis). */
  pinnedAxes?: number;
  /** THR-531: axiologicalScore × PERSONALITY_SELECTION_WEIGHT — the amplified personality
   * alignment term that feeds the desire multiplier. Labeled for inspectability (NFP #2). */
  personalityBias: number;
  ambitionBoost: number;
  desireMultiplier: number;
  familiarityPenalty: number;
  explorationBonus: number;
  chainBonus: number;
  resonance: number;
  globalResonance: number;
  ruinsBonus: number;
  /** THR-2073 — Eye/Veil pull toward an undiscovered anomaly (`computeAnomalyDiscoveryBonus`), already folded into finalScore; carried so the live board can read it. Optional: older fixtures read it as 0. */
  anomalyBonus?: number;
  /** THR-2073 — pull toward a live relocation intent's destination (THR-1142), already folded into finalScore; carried for the board. Optional: older fixtures read it as 0. */
  relocationBonus?: number;
  /** THR-2073 — a broken mortal's homeward drift (THR-773), already folded into finalScore; carried for the board. Optional: older fixtures read it as 0. */
  brokenDriftBonus?: number;
  attractionBonus: number;
  /** Draw Together convergence pull toward the anchor hex (THR-74); 0 when no window. */
  convergenceBonus: number;
  /** Appointment pull toward the promised place (THR-1479); 0 outside the leaning/departing regimes. */
  appointmentBonus?: number;
  /** THR-1640 — guild-fit reward on a join entry (`computeGuildFitBonus`), already inside valuePerTick; 0 elsewhere. */
  guildFitBonus?: number;
  hunchBonus: number;
  rarityMultiplier: number;
  roleAffinityMultiplier: number;
  markRevealBonus: number;
  /** Signed axiological delta the divine value overlay added toward this encounter's motivations (THR-641). 0 when the agent is under no divine influence. Receipt keeps positive mass only. */
  divineOverlayBonus: number;
  /** Raw social-bond desire modifier for the encounter's target agent (THR-641). 0 when the encounter has no target agent; may be negative for antagonistic bonds. */
  bondBonus: number;
  /** Additive reputation/personality scoring term for the encounter's reach (THR-641; = computeReputationScoringBonus). Already folded into finalScore's baseScore. */
  reputationBonus: number;
  /** THR-2071 — the faction's per-template scoring boost (`getScoringBoost`), already folded into finalScore's baseScore; carried so the live board can read it. Optional: fixtures built before THR-2071 read it as 0. */
  factionScoringBoost?: number;
  /** Signed additive term from the settlement's boom/bust state and the template family's economic affinity (THR-725). 0 inside the neutral prosperity band or for families with no authored row. Already folded into finalScore's baseScore. */
  economicContextBonus: number;
  /** Additive term from the place's location traits × the template's tags (THR-790; = computeLocationTraitBonus). 0 at an unmarked place. Already folded into finalScore's baseScore. */
  locationTraitBonus: number;
  /** Hex distance from the agent to the encounter location (THR-641); Infinity when unreachable. Receipt derives the `proximity` pull from it. */
  hexDistanceToEntry: number;
  /** Flat additive boost from actionable intelligence held by the agent (THR-113). 0 or INTEL_SCORING_BONUS. */
  intelBonus: number;
  /** Flat additive bias from doom identity + active omen state for this encounter type (THR-81). */
  identityBiasBonus: number;
  /** Novelty pressure multiplier applied after curator bias (1.0 = no pressure, <1.0 = penalized). */
  noveltyMultiplier: number;
  /** Surface key used for novelty/recency tracking (THR-475). Stable, sorted, deterministic. */
  surfaceKey: string;
  finalScore: number;
  action: 'start_local' | 'queue_movement' | 'attempt_remote';
}

export interface DecisionResult {
  selected: ScoredCandidate | null;
  rankedCandidates: ScoredCandidate[];
  topCandidates: ScoredCandidate[];
  trace: ScoringTrace;
}

// ─── Novelty Tracking ──────────────────────────────────────────

/** Global novelty state stored in GameState and updated per tick when agents commit to encounters. */
export interface EncounterNoveltyRecord {
  /** Last tick each template was selected globally (across all agents). templateId → tick */
  globalLastSelected: Record<string, number>;
  /** Selection count per reach-category within the current rolling window. */
  categoryWindowCounts: Record<string, number>;
  /** Selection count per template within the current rolling window (for rung-4 share ceiling). */
  templateWindowCounts: Record<string, number>;
  /** Total selections in the current rolling window. */
  categoryWindowTotal: number;
  /** Tick when the current category window started. */
  categoryWindowStart: number;
  /** Per-template EMA frequency state for rung-5 ceiling (THR-464).
   * Stores { ema, lastTick } so the decayed value can be computed lazily per-tick. */
  selectionEMA: Record<string, { ema: number; lastTick: number }>;
}

/**
 * Global recency penalty: exponential decay since last global selection of this template.
 * Returns 0 when the template has never been selected.
 */
export function computeGlobalNoveltyPenalty(
  record: EncounterNoveltyRecord | undefined,
  templateId: string,
  currentTick: number,
): number {
  if (!record) return 0;
  const lastTick = record.globalLastSelected[templateId];
  if (lastTick === undefined) return 0;
  const ticksSince = Math.max(0, currentTick - lastTick);
  return NOVELTY_GLOBAL_MAX_PENALTY * Math.exp(-Math.LN2 * ticksSince / NOVELTY_GLOBAL_HALF_LIFE);
}

/**
 * Per-agent recency penalty: exponential decay since this agent last selected this template.
 * Returns 0 when the agent has never selected this template.
 */
export function computeAgentNoveltyPenalty(
  agentLastSelected: Record<string, number> | undefined,
  templateId: string,
  currentTick: number,
): number {
  if (!agentLastSelected) return 0;
  const lastTick = agentLastSelected[templateId];
  if (lastTick === undefined) return 0;
  const ticksSince = Math.max(0, currentTick - lastTick);
  return NOVELTY_AGENT_MAX_PENALTY * Math.exp(-Math.LN2 * ticksSince / NOVELTY_AGENT_HALF_LIFE);
}

/**
 * Combined novelty multiplier: 1 minus the capped sum of global recency, agent recency,
 * and category quota penalties. Returns a value in [1 - NOVELTY_COMBINED_CAP, 1.0].
 * Deterministic: same inputs → same output (no PRNG).
 */
export function computeNoveltyMultiplier(
  globalRecord: EncounterNoveltyRecord | undefined,
  agentLastSelected: Record<string, number> | undefined,
  templateId: string,
  category: string,
  currentTick: number,
): number {
  const globalPenalty = computeGlobalNoveltyPenalty(globalRecord, templateId, currentTick);
  const agentPenalty = computeAgentNoveltyPenalty(agentLastSelected, templateId, currentTick);

  let quotaPenalty = 0;
  if (globalRecord && globalRecord.categoryWindowTotal > 0) {
    const categoryCount = globalRecord.categoryWindowCounts[category] ?? 0;
    const categoryFraction = categoryCount / globalRecord.categoryWindowTotal;
    if (categoryFraction > NOVELTY_CATEGORY_QUOTA_SOFT) {
      const excess = categoryFraction - NOVELTY_CATEGORY_QUOTA_SOFT;
      const maxExcess = 1 - NOVELTY_CATEGORY_QUOTA_SOFT;
      quotaPenalty = NOVELTY_CATEGORY_QUOTA_MAX_PENALTY * Math.min(1, excess / maxExcess);
    }
  }

  const combinedPenalty = Math.min(
    NOVELTY_COMBINED_CAP,
    globalPenalty + agentPenalty + quotaPenalty,
  );
  return 1 - combinedPenalty;
}

/**
 * Rung-4 share-ceiling multiplier (applied OUTSIDE the combined novelty cap).
 * If a template has captured more than NOVELTY_TEMPLATE_SHARE_CEILING of the
 * rolling window's selections, returns a proportional suppressor (ceiling/actual).
 * Returns 1.0 when the template is within the ceiling or the window is too small.
 * Applied directly to finalScore, bypassing NOVELTY_COMBINED_CAP, so extreme
 * baseline dominance cannot escape it.
 */
export function computeShareCeilingMultiplier(
  globalRecord: EncounterNoveltyRecord | undefined,
  templateId: string,
): number {
  if (!globalRecord || globalRecord.categoryWindowTotal < 10) return 1;
  const templateCount = (globalRecord.templateWindowCounts ?? {})[templateId] ?? 0;
  if (templateCount === 0) return 1;
  const templateShare = templateCount / globalRecord.categoryWindowTotal;
  if (templateShare <= NOVELTY_TEMPLATE_SHARE_CEILING) return 1;
  return NOVELTY_TEMPLATE_SHARE_CEILING / templateShare;
}

/**
 * Rung-5 EMA frequency ceiling (THR-464) — applied OUTSIDE the combined novelty cap.
 *
 * Uses an exponentially-weighted moving average (EMA) of per-template selections to
 * provide a persistent frequency signal that doesn't suffer from rolling-window sparsity.
 * When the EMA exceeds NOVELTY_EMA_CEILING_THRESHOLD, returns a proportional suppressor
 * (threshold/ema) that drives the effective score below competing alternatives.
 *
 * Why EMA outperforms the rung-4 rolling window:
 *   The rolling window resets every NOVELTY_CATEGORY_WINDOW_TICKS ticks. When selections
 *   are sparse (e.g. total=1 at tick 30), the `categoryWindowTotal < 10` guard makes
 *   rung 4 permanently inactive, leaving extreme-advantage templates uncapped. The EMA
 *   uses lazy per-tick decay so every selection accumulates regardless of window resets.
 *
 * Equilibrium analysis: at DECAY=0.85 (half-life ≈4.25 ticks) and THRESHOLD=1.5, the
 * ceiling activates after ~2 selections within ~4 ticks. The steady-state selection rate
 * converges to ≈1 per 3–4 ticks, giving <40 selections per 120-tick run for a template
 * that would otherwise dominate — well below the 8% KPI bound for ~1000 total selections.
 */
export function computeEMACeilingMultiplier(
  globalRecord: EncounterNoveltyRecord | undefined,
  templateId: string,
  currentTick: number,
): number {
  if (!globalRecord?.selectionEMA) return 1;
  const entry = globalRecord.selectionEMA[templateId];
  if (!entry) return 1;
  const decayedEMA = entry.ema * Math.pow(NOVELTY_EMA_DECAY, Math.max(0, currentTick - entry.lastTick));
  if (decayedEMA <= NOVELTY_EMA_CEILING_THRESHOLD) return 1;
  return NOVELTY_EMA_CEILING_THRESHOLD / decayedEMA;
}

/**
 * Rung 6 (THR-464): Global share ceiling — direct feedback from the eligibility funnel.
 *
 * When a template's cumulative share (selections/total) exceeds NOVELTY_GLOBAL_SHARE_TARGET,
 * applies a polynomial penalty (target/share)^EXPONENT. At exponent=8 this is effectively
 * blocking when share ≥ 2×target regardless of novelty recovery level:
 *   share=8% target=4%: (0.5)^8=0.004  →  score ≈ 0 for any competitor-winning template
 *
 * Unlike the EMA ceiling (rung 5), this ceiling cannot be bypassed by global-novelty
 * decay — it reads the actual distribution accumulated over the full run.
 */
export function computeGlobalShareMultiplier(
  templateId: string,
  funnelTotal: number,
  funnel: EligibilityFunnelCounters | null,
): number {
  if (!funnel || funnelTotal < NOVELTY_GLOBAL_SHARE_MIN_SAMPLES) return 1;
  const count = funnel.byTemplate[templateId]?.selected ?? 0;
  if (count === 0) return 1;
  const share = count / funnelTotal;
  if (share <= NOVELTY_GLOBAL_SHARE_TARGET) return 1;
  const ratio = NOVELTY_GLOBAL_SHARE_TARGET / share;
  return Math.pow(ratio, NOVELTY_GLOBAL_SHARE_EXPONENT);
}

// ─── Step Probability ───────────────────────────────────────────

/**
 * Estimate a single step's success probability using the shared resolution service.
 *
 * Phase 2: This now uses the same math as live resolution — no planner-only offsets.
 * The old STEP_PROBABILITY_OFFSET (+0.7) is removed; forecast and live use the same
 * threshold formula: P = capability + sphereFactor - normalizedDifficulty + modifiers.
 *
 * Legacy encounter difficulty (0–100) is normalized at this boundary.
 *
 * - capability is 0–1 (from computeCapability)
 * - difficulty is 0–1 (the EncounterCacheEntry contract)
 * - Clamped to [0.05, 0.95] — never guaranteed success or failure
 *
 * THR-1579 (forecast window S2): forecasts at the template's `scale` — the scale
 * offset, the difficulty cap and the post-roll floor `resolveStepCore` applies —
 * so the number a mortal plans with is the number the dice use. `scale`
 * undefined reads as `'regional'`, the core's own default.
 */
export function estimateStepProbability(
  capability: number,
  difficulty: number,
  modifierTotal?: number,
  scale?: ActionScale,
): number {
  return scaledStepProbability({
    actorId: '', // not needed for threshold computation
    domain: 'iron', // not needed for threshold computation
    capability,
    difficulty,
    sphereFactor: 0,
    actionModifiers: modifierTotal ?? 0,
  }, scale);
}

// ─── Growth Value ───────────────────────────────────────────────

/**
 * How much tier progress an encounter offers a mortal at `currentCap` on its
 * primary reach — the growth term `scoreAndSelect` adds to the reward scale.
 *
 * THR-1579 — `difficultyScaling` bands a 0–100 difficulty (`< 20`, `< 40`, …);
 * cache difficulties are 0–1, so passed unscaled they all fell in the bottom band
 * and growth credit was the same for every encounter. Scaled here, as
 * `phaseAscendantProgression` scales it.
 */
export function estimateEncounterGrowthValue(entry: EncounterCacheEntry, currentCap: number): number {
  const avgDifficulty = entry.stepDifficulties.reduce((s, d) => s + d, 0) / Math.max(entry.stepCount, 1);
  const hasPromotionStep = false; // Encounter cache doesn't track per-step promotion eligibility
  const estimatedGrowth = BASE_ENCOUNTER_GROWTH * difficultyScaling(avgDifficulty * 100) *
    (hasPromotionStep ? PROMOTION_ELIGIBLE_MULTIPLIER : 1.0);
  const currentTier = computeTier(currentCap);
  const nextTierBoundary = currentTier / 10;
  const distanceToNext = nextTierBoundary - currentCap;
  const tierWidth = 0.1;
  const proximityToNextTier = Math.max(0, 1.0 - (distanceToNext / tierWidth));
  return estimatedGrowth * proximityToNextTier * GROWTH_REWARD_WEIGHT;
}

// ─── Completion Probability ─────────────────────────────────────

/**
 * Product of per-step probabilities for the full encounter.
 * Fail-soft: if computeCapability throws, uses 0.5 (uncertain).
 */
export function estimateCompletionProb(
  entry: EncounterCacheEntry,
  agentId: string,
  graph: WorldGraph,
  /** THR-1535 — the agent's standing modifiers; absent → a fresh reader. */
  standing?: StandingModifierReader,
): number {
  const standingOf = standing ?? createStandingModifierReader(graph, agentId);
  let prob = 1.0;
  for (let i = 0; i < entry.stepCount; i++) {
    let cap: number;
    try {
      cap = computeCapability(graph, agentId, entry.stepReaches[i]);
    } catch {
      cap = 0.5; // Fail-soft: uncertain capability
    }
    prob *= estimateStepProbability(
      cap, entry.stepDifficulties[i], standingOf(entry.stepReaches[i], entry.sphereAffinity), entry.scale,
    );
  }
  return prob;
}

// ─── Desire Score ───────────────────────────────────────────────

/**
 * How strongly a mortal is drawn to a scene about these values (THR-1525).
 *
 * `motivations` names what a scene is *about*, not which side it is for. Per named
 * value `m`, with `v = profile[m] ?? 0`:
 * - unpinned → `|v|` under `DESIRE_SCORE_POLE_MODE = 'absolute'` (the design: a
 *   mortal leaning strongly either way is drawn), or `v` under `'signed'` (the
 *   pre-THR-1525 virtue-only reading, kept for census comparison and rollback);
 * - pinned `'positive'` → `v`; pinned `'negative'` → `-v` (the scene draws one pole
 *   and actively repels the other).
 *
 * A malformed pin value reads as unpinned (fail-soft). A pin on an axis not in
 * `motivations` is ignored. Returns the sum over `motivations`; empty ⇒ `0`.
 */
export function computeDesireScore(
  motivations: readonly ValuePair[],
  profile: AxiologicalProfile,
  poles?: MotivationPoles,
): number {
  const signedUnpinned = (DESIRE_SCORE_POLE_MODE as string) === 'signed';
  let score = 0;
  for (const motivation of motivations) {
    const v = profile[motivation] ?? 0;
    const pin = poles?.[motivation];
    if (pin === 'positive') score += v;
    else if (pin === 'negative') score -= v;
    else score += signedUnpinned ? v : Math.abs(v);
  }
  return score;
}

/** THR-1525: how many of `motivations` carry a valid pole pin (trace inspection). */
export function countPinnedMotivations(
  motivations: readonly ValuePair[],
  poles?: MotivationPoles,
): number {
  if (!poles) return 0;
  let n = 0;
  for (const m of motivations) {
    const pin = poles[m];
    if (pin === 'positive' || pin === 'negative') n++;
  }
  return n;
}

// ─── Ambition Boost ─────────────────────────────────────────────

/**
 * Whether an agent has an **active** pursues-edge to an ambition with positive
 * reachAffinity for the given reach. Shared predicate for curator metadata and the
 * encounter scoring boost so both stay in lockstep. A completed or abandoned want
 * no longer counts (THR-2279).
 */
export function agentPursuesReach(
  graph: WorldGraph,
  agentId: string,
  reach: ReachDomain,
): boolean {
  return ambitionReachPull(readActiveAmbitionsForScoring(graph, agentId), reach) > 0;
}

/**
 * The encounter ambition boost (THR-2279): `AMBITION_REACH_BOOST` scaled by how hard
 * the agent's active wants pull toward the entry's primary reach, relative to a
 * primary want at full affinity (`AMBITION_FULL_PULL`). The main want outweighs the
 * side want; a finished want pays nothing. Was a flat `AMBITION_REACH_BOOST` for any
 * match on any `pursues` edge.
 */
function getAmbitionBoostForEntry(
  graph: WorldGraph,
  agentId: string,
  reachPrimary: ReachDomain,
): number {
  return computeEncounterAmbitionBoost(readActiveAmbitionsForScoring(graph, agentId), reachPrimary);
}

/** The encounter boost for a given set of active ambitions — pure, exported for tests. */
export function computeEncounterAmbitionBoost(
  ambitions: readonly ActiveAmbitionForScoring[],
  reach: ReachDomain,
): number {
  if (ambitions.length === 0) return 0;
  return AMBITION_REACH_BOOST * (ambitionReachPull(ambitions, reach) / AMBITION_FULL_PULL);
}

// ─── Axiological Profile Resolver ───────────────────────────────

/**
 * Build the effective axiological profile for an agent, applying
 * divine influence overlays, sphere-derived axiological shift, and World-Soul drift.
 * Fail-soft: returns all-zeros profile if agent/profile missing.
 */
function resolveProfile(
  graph: WorldGraph,
  agentId: string,
  tick: number,
  fundament?: FundamentState,
  options?: { skipDivineOverlay?: boolean },
): AxiologicalProfile {
  const zeroProfile = Object.fromEntries(
    VALUE_PAIRS.map((p) => [p, 0]),
  ) as AxiologicalProfile;

  const node = graph.getNode(agentId);
  if (!node) return zeroProfile;

  const baseProfile =
    (node.properties?.axiologicalProfile as AxiologicalProfile | undefined) ??
    zeroProfile;

  // Apply divine influence overlay if present. `skipDivineOverlay` builds the
  // otherwise-identical profile without it, so the motive receipt can attribute
  // the divine value-overlay delta as its own contribution (THR-641).
  const influences = options?.skipDivineOverlay ? [] : getDivineInfluences(graph, agentId);
  let profile = influences.length > 0
    ? buildValueOverlay(baseProfile, influences, tick)
    : baseProfile;

  // Apply sphere-derived axiological shift from agent's dominant sphere
  const agentAffinity = getNodeSphereAffinity(node);
  if (agentAffinity) {
    const dominant = getDominantSphere(agentAffinity);
    if (dominant) {
      profile = applyAxiologicalShift(profile, SPHERE_AXIOLOGICAL_MAP[dominant]);
    }
  }

  // Apply World-Soul axiological drift
  const worldSoulDrift = computeWorldSoulValueDrift(fundament);
  for (const [pair, drift] of Object.entries(worldSoulDrift)) {
    if (drift !== 0) {
      profile = {
        ...profile,
        [pair]: (profile[pair as keyof AxiologicalProfile] ?? 0) + drift,
      };
    }
  }

  return profile;
}

// ─── Reputation Scoring Bonus ──────────────────────────────────

/**
 * Compute additive scoring bonus from an agent's trait scoring-modifiers, for the
 * encounter's primary reach, scaled by trait level. Two trait families contribute:
 *  - `reputation` traits — modifier nested under `reputationEffects.scoringModifiers`
 *    (how the world reacts to the bearer).
 *  - `personality` traits (THR-527) — modifier on the top-level `scoringModifiers`
 *    field (what the agent reaches for as their personality crystallizes).
 */
export function computeReputationScoringBonus(
  graph: WorldGraph,
  agentId: string,
  entry: EncounterCacheEntry,
): number {
  const traitEdges = getTraitsForNode(graph, agentId);
  let bonus = 0;

  for (const edge of traitEdges) {
    const traitNode = graph.getNode(edge.target);
    if (!traitNode) continue;

    const props = traitNode.properties as unknown as TraitDefinitionProperties;

    let modifiers: Partial<Record<ReachDomain, number>> | undefined;
    if (props.subcategory === 'reputation') {
      modifiers = (props.reputationEffects as ReputationEffects | undefined)?.scoringModifiers;
    } else if (props.subcategory === 'personality') {
      modifiers = props.scoringModifiers;
    } else {
      continue;
    }
    if (!modifiers) continue;

    const modifier = modifiers[entry.reachPrimary as ReachDomain] ?? 0;
    if (modifier === 0) continue;

    const level = (edge.properties as { level?: number }).level ?? 1;
    bonus += modifier * level * REPUTATION_SCORING_WEIGHT;
  }

  return bonus;
}

// ─── Guild Fit (THR-1640) ──────────────────────────────────────────

/**
 * Reward term for a guild join: `FACTION_JOIN_FIT_BONUS × entry.guildFit`, added to the
 * entry's success reward so it reaches valuePerTick (and so the decision board).
 * `guildFit` is written only on join entries by `generateFactionLifecycleCandidates`,
 * so this is 0 for every other candidate. Non-finite or out-of-range fit clamps to 0–1.
 */
export function computeGuildFitBonus(entry: Pick<EncounterCacheEntry, 'guildFit'>): number {
  const fit = entry.guildFit;
  if (typeof fit !== 'number' || !Number.isFinite(fit)) return 0;
  return FACTION_JOIN_FIT_BONUS * Math.max(0, Math.min(1, fit));
}

// ─── Role-Reach Affinity ──────────────────────────────────────────

/**
 * Multiplicative bonus when an encounter's primary reach aligns with
 * the agent's NPC role reach affinity. Guards prefer iron encounters,
 * scholars prefer eye encounters, etc.
 *
 * Returns 1.0 + ROLE_PRIMARY_AFFINITY_BONUS   if encounter reach matches role primary
 *         1.0 + ROLE_SECONDARY_AFFINITY_BONUS if encounter reach matches role secondary
 *         1.0                                 if no match or agent has no role
 *
 * Fail-soft: missing npcRole or unmapped role → 1.0 (no bonus, no penalty).
 */
export function computeRoleAffinityMultiplier(
  agentNode: GraphNode,
  encounterReachPrimary: ReachDomain,
): number {
  const role = agentNode.properties?.npcRole as NpcRole | undefined;
  if (!role) return 1.0;

  const affinity = NPC_ROLE_REACH_MAP[role];
  if (!affinity) return 1.0;

  if (encounterReachPrimary === affinity.primary) {
    return 1.0 + ROLE_PRIMARY_AFFINITY_BONUS;
  }
  if (encounterReachPrimary === affinity.secondary) {
    return 1.0 + ROLE_SECONDARY_AFFINITY_BONUS;
  }
  return 1.0;
}

// ─── Main: Score and Select ─────────────────────────────────────

/**
 * Score all candidate encounter cache entries for an agent and select
 * the highest-scoring one. Deterministic: same inputs → same output.
 */
/** Minimal runtime view needed by encounter scoring for funnel counters and curator nudge traces. */
interface ScoringRuntime {
  eligibilityFunnel: EligibilityFunnelCounters | null;
  traceBuffer?: TraceBuffer;
}

export function scoreAndSelect(
  candidates: readonly EncounterCacheEntry[],
  agentId: string,
  agentLocationId: string,
  graph: WorldGraph,
  tick: number,
  fundament?: FundamentState,
  tiles?: readonly HexTile[],
  effectStates?: ReadonlyMap<string, EffectRuntimeState>,
  /** Combined encounter-type bias from doom identity + active omen. Capped at ±IDENTITY_ENCOUNTER_BIAS_CAP per source. */
  encounterTypeBias?: Partial<Record<string, number>>,
  /** Active hidden marks for this agent — matching candidates score higher (THR-112). */
  hiddenMarks?: readonly HiddenMark[],
  /** Active intelligence records for this agent — actionable intel boosts scoring (THR-113). */
  intelligenceRecords?: readonly IntelligenceRecord[],
  runtime?: ScoringRuntime,
  /** Global novelty record from GameState — penalizes recently over-selected templates (THR-453). */
  noveltyRecord?: EncounterNoveltyRecord,
  /**
   * THR-1479 — the mortal's governing appointment this tick, resolved once by the
   * decision phase. Adds the second additive term on the relocation channel while
   * they lean or depart; absent or out of regime, every score is unchanged.
   */
  appointment?: AppointmentContext | null,
  /**
   * THR-1582 (S4) — the forecast window's per-agent inputs. `consecutiveFailures`
   * drives the setback shift; absent → 0. `bypass` switches the window off for a
   * path that is not the mortal's free choice (every candidate fits 1).
   */
  engagement?: { consecutiveFailures?: number; bypass?: boolean },
): DecisionResult {
  // Fail-soft: missing agent → null result
  const agentNode = graph.getNode(agentId);
  if (!agentNode) {
    return {
      selected: null,
      rankedCandidates: [],
      topCandidates: [],
      trace: buildTrace(agentId, tick, null, []),
    };
  }

  // Fail-soft: empty candidates → null result
  if (candidates.length === 0) {
    return {
      selected: null,
      rankedCandidates: [],
      topCandidates: [],
      trace: buildTrace(agentId, tick, null, []),
    };
  }

  const profile = resolveProfile(graph, agentId, tick, fundament);
  // THR-1582 — the window shifts with the mortal's courage (incl. drift) and its setbacks.
  const courageLean = (profile as Partial<Record<ValuePair, number>>)[META_VALUE_PAIR] ?? 0;
  const consecutiveFailures = engagement?.consecutiveFailures ?? 0;
  const windowBypassed = engagement?.bypass === true;
  // THR-1740 — read once per pass: a threaded mortal's branching quests keep the
  // shipped window scoring (BRANCHING_QUEST_WINDOW_EXEMPT_SCOPE).
  const isThreaded = isThreadedAgent(graph, agentId);

  // For the motive receipt's `divine` contribution (THR-641): resolve the same
  // profile without the divine value overlay so each candidate can attribute the
  // overlay's steering as its own labeled term. Gated — only pay the extra resolve
  // when the agent is actually under divine influence; otherwise the delta is 0.
  const hasDivineInfluence = getDivineInfluences(graph, agentId).length > 0;
  const profileWithoutDivine = hasDivineInfluence
    ? resolveProfile(graph, agentId, tick, fundament, { skipDivineOverlay: true })
    : profile;

  // Pre-fetch behavior weights once per agent (behavior_weight effects)
  const behaviorWeights = effectStates !== undefined
    ? getBehaviorWeights(graph, agentId, effectStates)
    : [];

  // Read agent tracking records (fail-soft: treat missing as empty)
  const familiarityRecord = agentNode.properties?.familiarityRecord as FamiliarityRecord | undefined;
  const explorationRecord = agentNode.properties?.explorationRecord as ExplorationRecord | undefined;
  const agentNoveltyLastSelected = agentNode.properties?.agentNoveltyLastSelected as Record<string, number> | undefined;
  const chainProgress = getChainProgress(agentNode.properties as Record<string, unknown>);

  const scored: ScoredCandidate[] = [];
  // Dedup `intelligence_referenced` trace emission: a single record can match
  // many candidates in one scoreAndSelect call, but we only want one audit trace
  // per (record, scoring_boost) pair per call.
  const emittedIntelRecords = new Set<string>();
  // Track pre-novelty winner to detect novelty-driven selection changes (NFP #2 inspectability).
  let preNoveltyBestScore = -Infinity;
  let preNoveltyBestId: string | null = null;

  // THR-1535 — the mortal's standing modifiers, read once per (reach, sphere) for
  // this whole decision pass: the roll adds the same total, so the odds planned
  // with are the odds rolled.
  const standing = createStandingModifierReader(graph, agentId, effectStates);

  // THR-464 rung 6: Pre-compute funnel total once (O(n_templates)) for the global share ceiling.
  const funnel = runtime?.eligibilityFunnel ?? null;
  let funnelTotal = 0;
  if (funnel) {
    for (const rec of Object.values(funnel.byTemplate)) {
      funnelTotal += rec.selected;
    }
  }

  for (const entry of candidates) {
    // 1. Completion probability (kept for backward compat / trace output)
    let completionProb = estimateCompletionProb(entry, agentId, graph, standing);
    if (!entry.requiresPresence && entry.remotePenalty > 0) {
      completionProb *= 1 - entry.remotePenalty;
    }

    // 2. Growth value — estimate how much tier progress this encounter offers
    let currentCap: number;
    try {
      currentCap = computeCapability(graph, agentId, entry.reachPrimary);
    } catch {
      currentCap = 0.5;
    }
    const growthValue = estimateEncounterGrowthValue(entry, currentCap);

    // 3. Phase 4: Expected utility from 5-tier outcome ladder (replaces binary model).
    // Uses the same math as live resolution via forecastEncounterExpectedUtility.
    // Reward scale includes both direct reward and growth value.
    // 2b. Guild fit (THR-1640) — a join entry carries the mortal's fit for that guild,
    // and a good fit is worth belonging to. It rides the *reward*, not an additive
    // bonus: the live decision board ranks encounters by valuePerTick × desire × fit
    // and never reads the additive terms. Absent on every other entry, so 0 there.
    const guildFitBonus = computeGuildFitBonus(entry);
    const rewardWithGrowth = entry.successRewardEstimate + growthValue + guildFitBonus;
    const forecast = forecastEncounterExpectedUtility(entry, agentId, graph, rewardWithGrowth, standing);
    const expectedUtility = forecast.expectedUtility;
    const engagementForecast = forecast.engagementForecast;
    const pushBenefit = forecast.pushBenefit;
    const resistBenefit = forecast.resistBenefit;

    // 3b. Binary expected reward — fallback when EU is negative (incapable agents, extreme difficulty).
    const expectedReward =
      completionProb * (entry.successRewardEstimate + growthValue + guildFitBonus);

    // 4. Travel cost (B.3: dampened by TRAVEL_COST_WEIGHT, modulated by personality wanderlust)
    const wanderlust = Math.min(1, Math.max(0, -(profile[WANDERLUST_PAIR] ?? 0))); // clamped 0..1, higher = more curious
    const personalTravelCostWeight = TRAVEL_COST_WEIGHT * (1 - wanderlust * WANDERLUST_MAX_DISCOUNT);
    // Hex-distance travel cost: consistent with hex-based awareness model
    const agentHex = resolveLocationToHex(graph, agentLocationId);
    const entryHex = resolveLocationToHex(graph, entry.locationId);
    const distance = (agentHex && entryHex) ? hexDistance(agentHex, entryHex) : Infinity;
    let travelCost: number;
    if (distance === 0) {
      travelCost = 0;
    } else if (!entry.requiresPresence) {
      travelCost = 0;
    } else if (!isFinite(distance)) {
      travelCost = 9999; // Unreachable — effectively eliminates candidate
    } else {
      travelCost = distance * personalTravelCostWeight;
    }

    // 5. Total cost (floor at 1)
    const totalCost = Math.max(travelCost + entry.totalTickCost, 1);

    // 6. Value per tick — Phase 4 hybrid ranking model.
    // 5-tier EU drives ranking when positive (capable agents, manageable difficulty).
    // Binary expectedReward (completionProb × reward) is the fallback when EU ≤ 0,
    // preserving travel-cost and desire-multiplier scoring invariants for incapable
    // agents where EU goes negative. This is intentional: pure EU ranking inverts
    // those invariants (negative ÷ larger cost = higher score), so EU acts as the
    // primary signal where it's meaningful and steps aside where it isn't.
    const euRanking = expectedUtility > 0 ? expectedUtility : expectedReward;
    // 6a. Odds-neutral value (THR-1740, Decision 3) — above the window's midpoint the
    // odds already counted inside expected utility stop earning value a second time;
    // the window judges them. Free choices only; a threaded mortal's quests excepted.
    const questKeepsShipped = questKeepsShippedScoring(entry.isQuestEncounter === true, isThreaded);
    const oddsNeutralScale = computeOddsNeutralScale(engagementForecast, windowBypassed, questKeepsShipped);
    const valuePerTick = ((euRanking + pushBenefit + resistBenefit) / totalCost) * oddsNeutralScale;

    // 7. Axiological score — conviction over the values this encounter is about
    // (THR-1525): |v| on unpinned axes (either pole draws), signed on pinned ones.
    const axiologicalScore = computeDesireScore(entry.motivations, profile, entry.motivationPoles);

    // 7a. Divine value-overlay delta (THR-641) — how much the divine influence
    // overlay intensified the conviction this encounter is about, in either
    // direction (THR-1525). Signed; the receipt keeps only positive mass, so a god
    // pushing a mortal across zero can yield a negative delta the receipt drops.
    const divineOverlayBonus = hasDivineInfluence
      ? axiologicalScore - computeDesireScore(entry.motivations, profileWithoutDivine, entry.motivationPoles)
      : 0;

    // 7b. Personality bias (THR-531) — amplify the axiological alignment so agents clearly
    // gravitate toward encounters matching their dominant axes ("strong & legible"). At
    // PERSONALITY_SELECTION_WEIGHT = 1.0 this reproduces the pre-THR-531 baseline.
    const personalityBias = axiologicalScore * PERSONALITY_SELECTION_WEIGHT;

    // 8. Ambition boost
    const ambitionBoost = getAmbitionBoostForEntry(
      graph,
      agentId,
      entry.reachPrimary,
    );

    // 9. Desire multiplier (D.1: personality exponent + social bond)
    let desireMultiplier = Math.max(
      personalityBias + ambitionBoost,
      MINIMUM_DESIRE,
    );

    // D.1: Amplify personality signal — clamp to ≥0.01 before exponentiation to prevent NaN
    desireMultiplier = Math.pow(Math.max(desireMultiplier, 0.01), PERSONALITY_SCORE_EXPONENT);

    // Social bond modifier (hoisted so the receipt can surface it as the `bond`
    // contribution, THR-641). 0 when the encounter has no target agent.
    const bondBonus = entry.targetAgentId
      ? computeBondModifier(graph, agentId, entry.targetAgentId)
      : 0;
    if (entry.targetAgentId) {
      desireMultiplier *= (1.0 + bondBonus);
    }

    // D.2: Behavior weight multiplier (behavior_weight effects on the agent)
    desireMultiplier *= computeBehaviorWeightMultiplier(behaviorWeights, entry.reachPrimary);

    // 10. Faction scoring boost (TB-062) — additive for faction encounters
    const factionScoringBoost = getScoringBoost(graph, agentId, entry.templateId);

    // 11. Sphere resonance bonus — hex sphere alignment with encounter sphere (local)
    const hexNode = graph.getNode(entry.locationId);
    const hexAffinity = hexNode ? getNodeSphereAffinity(hexNode) : undefined;
    const resonance = computeResonance(hexAffinity, entry.sphereAffinity);

    // 12. Global sphere resonance — World-Soul fundament alignment (M1.2)
    const globalResonance = computeEncounterResonance(entry.sphereAffinity, fundament);

    // 13. B.1: Familiarity penalty — repeated encounters score lower
    const familiarityPenalty = computeFamiliarityPenalty(familiarityRecord, entry.templateId);

    // 14. B.2: Exploration bonus — unvisited locations score higher
    const explorationBonus = computeExplorationBonus(explorationRecord, entry.locationId, tick);

    // 15. C.2: Chain bonus — next stage in an active encounter chain
    const chainBonus = computeChainBonus(entry.templateId, chainProgress);

    // 16. Ruins exploration bonus (gated behind ruin_seeker trait or treasure map possession)
    const ruinsBonus = computeRuinsBonus(graph, entry.locationId, agentId);

    // 16b. Anomaly discovery bonus — Eye/Veil-skilled agents drawn to undiscovered anomalies
    const anomalyBonus = computeAnomalyDiscoveryBonus(graph, entry.locationId, agentId);

    // 17. Exploration attraction bonus (divine action: hex.mark_ground)
    const attractionBonus = computeExplorationAttractionBonus(tiles, entryHex?.col, entryHex?.row);

    // 17a. Draw Together convergence bonus (divine action: company.draw_together, THR-74) —
    // a per-agent, hex-proximity pull toward the convergence point while the window is open.
    const convergenceBonus = computeConvergenceBonus(agentNode, entryHex?.col, entryHex?.row, tick);

    // 17a-bis. Relocation intent pull (THR-1142) — an encounter ending told this
    // mortal to go somewhere, and this is the whole of how that steers them. Same
    // additive channel and same `W / (1 + dist)` shape as the convergence bonus
    // above, at a quarter its weight: a departure is a standing lean, not a god's
    // summons, and a good enough reason to stay still outscores it. 0 when the
    // agent carries no live intent, so every pre-THR-1142 score is unchanged.
    const relocationBonus = computeRelocationIntentBonus(agentNode, entryHex?.col, entryHex?.row, tick);

    // 17a-ter. Appointment pull (THR-1479) — a promise to be at a place by a time,
    // leaning the board toward candidates near the place as the slack shrinks. The
    // relocation channel's second term, at twice its weight: a promise *is* the
    // trade THR-1142 declined for a mere lean. 0 outside the leaning/departing
    // regimes, so every pre-THR-1479 score is unchanged.
    const appointmentBonus = computeAppointmentPull(appointment, entryHex?.col, entryHex?.row);

    // 18. Divine hunch bonus (divine action: hex.whisper_intuition)
    const hunchBonus = computeDivineHunchBonus(graph, agentId, entry.reachPrimary, tick);

    // 18b. Reputation trait scoring bonus
    const reputationBonus = computeReputationScoringBonus(graph, agentId, entry);

    // 19. Rarity multiplier — based on location node's rarityTier (fail-soft: missing node → tier 1 → multiplier 1.0)
    const locationNode = graph.getNode(entry.locationId);
    const locRarityTier = getRarityTier(locationNode ?? { id: '', type: 'location', name: '', properties: {} });
    const rarityMultiplier = RARITY_ENCOUNTER_SCORE_MULTIPLIER[locRarityTier];

    // 20. Role-reach affinity — professional identity shapes encounter preference
    const roleAffinityMultiplier = computeRoleAffinityMultiplier(agentNode, entry.reachPrimary);

    // 20b. Economic context (THR-725) — a blighted province wants desperate stories, a boom
    // throws festivals. Reuses the `locationNode` already resolved above rather than walking
    // the graph again per candidate (NFP #7); only a sublocation costs the one parent hop.
    const candidateProsperity =
      typeof locationNode?.properties?.prosperity === 'number'
        ? (locationNode.properties.prosperity as number)
        : resolveGoverningProsperity(graph, entry.locationId);
    const economicContextBonus = computeEconomicContextBonus(candidateProsperity, entry.templateId);

    // 20c. Location traits (THR-790) — a welcoming town leans toward its markets and
    // common rooms, a lawless one toward the quiet work, thin or haunted ground toward
    // the uncanny. Reuses the same `locationNode`; 0 at any place carrying no
    // `trait.condition.location.*` edge, so every pre-THR-790 score is unchanged.
    const locationTraitBonus = computeLocationTraitBonus(graph, locationNode, entry.templateId);

    // 21. Final score — rarity + role affinity multipliers on baseScore (exploration/ruins/chain bonuses are fixed)
    const baseScore = valuePerTick * desireMultiplier + factionScoringBoost + reputationBonus + economicContextBonus + locationTraitBonus + resonance + globalResonance;
    // 22. Doom identity + omen bias — additive, applied after all multipliers (already capped at source)
    const identityBiasBonus = encounterTypeBias?.[entry.encounterType] ?? 0;
    // 23. Hidden mark reveal bonus — encounters matching an agent's marks score higher (THR-112)
    let markRevealBonus = 0;
    if (hiddenMarks && hiddenMarks.length > 0) {
      const markMatches = evaluateMarkReveals(hiddenMarks, agentId, entry.templateId);
      const rawBonus = markMatches.reduce((sum, m) => sum + MARK_REVEAL_SCORING_BONUS * m.mark.severity, 0);
      markRevealBonus = Math.min(rawBonus, MARK_REVEAL_SCORING_CAP);
    }
    // 24. Intelligence scoring bonus (THR-113) — actionable intel adds a flat boost once per candidate
    let intelBonus = 0;
    if (intelligenceRecords && intelligenceRecords.length > 0) {
      // Resolve region from the location node so region-only records (no
      // targetEntityId) still count as actionable intel for this candidate.
      const entryRegion =
        typeof locationNode?.properties?.region === 'string'
          ? (locationNode.properties.region as string)
          : typeof locationNode?.properties?.regionId === 'string'
            ? (locationNode.properties.regionId as string)
            : undefined;
      const intelMatch = findActionableIntelligence(intelligenceRecords, agentId, {
        templateId: entry.templateId,
        locationId: entry.locationId,
        targetAgentId: entry.targetAgentId,
        region: entryRegion,
      });
      if (intelMatch) {
        intelBonus = INTEL_SCORING_BONUS;
        if (!emittedIntelRecords.has(intelMatch.recordId)) {
          emitIntelligenceReferenced(tick, agentId, intelMatch.recordId, 'scoring_boost', {
            templateId: entry.templateId,
            intelCategory: intelMatch.category,
          });
          emittedIntelRecords.add(intelMatch.recordId);
        }
      }
    }
    // 24b. Broken drift (THR-773) — a mortal worn past the broken threshold stops
    // ranging: near candidates and tended settlements outscore far, wild ones.
    // Additive on the same channel as the Draw Together pull, and 0 whenever the
    // gate is off (the shipped default) or the agent is not broken, so the
    // pre-WS0 score is recovered term for term. `locationNode` is already
    // resolved above — no extra graph walk per candidate (NFP #7).
    const brokenDriftBonus = computeBrokenDriftBonus(agentNode, distance, locationNode ?? undefined);

    const rawFinalScore = baseScore * rarityMultiplier * roleAffinityMultiplier * (1 - familiarityPenalty) + explorationBonus + chainBonus
      + ruinsBonus + anomalyBonus + attractionBonus + convergenceBonus + hunchBonus + identityBiasBonus + markRevealBonus + intelBonus
      + brokenDriftBonus + relocationBonus + appointmentBonus;

    // 17b. Branching curator bias (THR-452) — boost under-selected branching templates
    const curatorMultiplier = computeBranchingCuratorMultiplier(entry, agentId, tick, runtime ?? null);
    const preNoveltyScore = rawFinalScore * curatorMultiplier;
    if (preNoveltyScore > preNoveltyBestScore) {
      preNoveltyBestScore = preNoveltyScore;
      preNoveltyBestId = entry.templateId;
    }
    // 17c. Novelty pressure (THR-453) — penalise recently over-selected surfaces (re-keyed to surfaceKey, THR-475)
    const surfaceKey = computeSurfaceKey(entry);
    const noveltyMultiplier = computeNoveltyMultiplier(noveltyRecord, agentNoveltyLastSelected, surfaceKey, entry.reachPrimary, tick);
    // 17d. Share-ceiling backstop (THR-464 rung 4) — rolling-window ceiling, guards sparse windows
    const ceilingMultiplier = computeShareCeilingMultiplier(noveltyRecord, entry.templateId);
    // 17e. EMA frequency ceiling (THR-464 rung 5) — persistent frequency signal, immune to window resets
    const emaCeilingMultiplier = computeEMACeilingMultiplier(noveltyRecord, entry.templateId, tick);
    // 17f. Global share ceiling (THR-464 rung 6) — direct feedback from eligibility funnel; bypasses novelty decay
    const globalShareMultiplier = computeGlobalShareMultiplier(entry.templateId, funnelTotal, funnel);
    // 17g. The forecast window (THR-1582, S4) — a multiplier, never a replacement:
    // the mortal seeks challenges it forecasts winning about half the time, and
    // every term above still decides which in-window challenge it picks. Branching
    // quests keep the too-easy exemption only where BRANCHING_QUEST_WINDOW_EXEMPT_SCOPE
    // says (THR-1740: a threaded mortal's); every other quest faces the window.
    const engagementFitResult = windowBypassed
      ? null
      : computeEngagementFit(engagementForecast, courageLean, consecutiveFailures, {
        exemptTooEasy: questKeepsShipped,
      });
    // A held mortal passes by a story with a step she would almost surely lose (2026-12-26).
    const tooHardForHeld = !windowBypassed && heldStoryTooHard(graph, agentId, entry, standing);
    const engagementFit = tooHardForHeld ? 0 : engagementFitResult?.fit ?? 1;
    const engagementZone: EngagementZone = tooHardForHeld ? 'refused' : engagementFitResult?.zone ?? 'in';
    const finalScore = preNoveltyScore * noveltyMultiplier * ceilingMultiplier * emaCeilingMultiplier * globalShareMultiplier
      * engagementFit;

    // 17. Action classification
    let action: ScoredCandidate['action'];
    if (distance === 0) {
      action = 'start_local';
    } else if (!entry.requiresPresence) {
      action = 'attempt_remote';
    } else {
      action = 'queue_movement';
    }

    scored.push({
      entry,
      completionProb,
      expectedReward,
      expectedUtility,
      engagementForecast,
      engagementFit,
      engagementZone,
      engagementWindowLow: engagementFitResult?.windowLow ?? NaN,
      engagementWindowHigh: engagementFitResult?.windowHigh ?? NaN,
      oddsNeutralScale,
      questKeepsShipped,
      pushBenefit,
      resistBenefit,
      travelCost,
      totalCost,
      valuePerTick,
      axiologicalScore,
      pinnedAxes: countPinnedMotivations(entry.motivations, entry.motivationPoles),
      personalityBias,
      ambitionBoost,
      desireMultiplier,
      familiarityPenalty,
      explorationBonus,
      chainBonus,
      resonance,
      globalResonance,
      ruinsBonus,
      anomalyBonus,
      relocationBonus,
      brokenDriftBonus,
      attractionBonus,
      convergenceBonus,
      appointmentBonus,
      guildFitBonus,
      hunchBonus,
      rarityMultiplier,
      roleAffinityMultiplier,
      markRevealBonus,
      divineOverlayBonus,
      bondBonus,
      reputationBonus,
      factionScoringBoost,
      economicContextBonus,
      locationTraitBonus,
      hexDistanceToEntry: distance,
      intelBonus,
      identityBiasBonus,
      noveltyMultiplier,
      surfaceKey,
      finalScore,
      action,
    });

    // Funnel: record scored (only if the template already has a funnel record from the filter pipeline)
    const scoredFunnelRec = runtime?.eligibilityFunnel?.byTemplate[entry.templateId];
    if (scoredFunnelRec) scoredFunnelRec.scored++;
  }

  // Sort descending by finalScore
  scored.sort((a, b) => b.finalScore - a.finalScore);

  const top5 = scored.slice(0, 5);
  const best = scored[0];

  const selected = best.finalScore >= IDLE_SCORE_THRESHOLD ? best : null;

  // Funnel: record selected
  if (selected) {
    const selectedFunnelRec = runtime?.eligibilityFunnel?.byTemplate[selected.entry.templateId];
    if (selectedFunnelRec) selectedFunnelRec.selected++;
  }

  // Detect if novelty pressure changed which template won (NFP #2 — emit trace for inspectability)
  const noveltyChangedSelection =
    selected !== null &&
    preNoveltyBestId !== null &&
    selected.entry.templateId !== preNoveltyBestId;
  const preNoveltyWinnerId = noveltyChangedSelection ? preNoveltyBestId : null;

  return {
    selected,
    rankedCandidates: scored,
    topCandidates: top5,
    trace: buildTrace(agentId, tick, selected, top5, noveltyChangedSelection, preNoveltyWinnerId),
  };
}

// ─── Trace Builder ──────────────────────────────────────────────

function buildTrace(
  agentId: string,
  tick: number,
  selected: ScoredCandidate | null,
  top5: ScoredCandidate[],
  noveltyChangedSelection?: boolean,
  preNoveltyWinnerId?: string | null,
): ScoringTrace {
  return {
    id: 0,
    tick,
    timestamp: tick,
    category: 'encounter_scoring',
    agentId,
    topCandidates: top5.map((c) => ({
      templateId: c.entry.templateId,
      locationId: c.entry.locationId,
      isLocal: c.action === 'start_local',
      valuePerTick: c.valuePerTick,
      desireMultiplier: c.desireMultiplier,
      personalityBias: c.personalityBias,
      axiologicalScore: c.axiologicalScore,
      ...(c.pinnedAxes ? { pinnedAxes: c.pinnedAxes } : {}),
      familiarityPenalty: c.familiarityPenalty,
      explorationBonus: c.explorationBonus,
      chainBonus: c.chainBonus,
      finalScore: c.finalScore,
      travelCost: c.travelCost,
      completionProb: c.completionProb,
      resonance: c.resonance,
      globalResonance: c.globalResonance,
      rarityMultiplier: c.rarityMultiplier,
      roleAffinityMultiplier: c.roleAffinityMultiplier,
      noveltyMultiplier: c.noveltyMultiplier,
      surfaceKey: c.surfaceKey,
      // Phase 4: rich forecast fields
      expectedUtility: c.expectedUtility,
      engagementForecast: c.engagementForecast,
      forecastFit: c.engagementFit,
      forecastZone: c.engagementZone,
      pushBenefit: c.pushBenefit,
      resistBenefit: c.resistBenefit,
      identityBiasBonus: c.identityBiasBonus,
      // THR-725 — the economy's contribution, so "why did a famine town pick this?" is answerable.
      economicContextBonus: c.economicContextBonus,
      // THR-790 — the place's traits, so "why did a haunted town pick this?" is answerable too.
      locationTraitBonus: c.locationTraitBonus,
    })),
    selectedTemplateId: selected?.entry.templateId ?? null,
    selectedLocationId: selected?.entry.locationId ?? null,
    selectedSurfaceKey: selected?.surfaceKey ?? null,
    selectedSurfaceAxes: selected ? getSurfaceAxisValues(selected.entry) : undefined,
    selectedNoveltyMultiplier: selected?.noveltyMultiplier ?? null,
    action: selected ? selected.action : 'idle',
    noveltyChangedSelection: noveltyChangedSelection ?? false,
    preNoveltyWinnerId: preNoveltyWinnerId ?? null,
    summary: selected
      ? `Agent ${agentId} chose ${selected.entry.templateId} (score=${selected.finalScore.toFixed(3)})`
      : `Agent ${agentId} idles (no candidates above threshold)`,
  };
}

// ─── Shared with the unified decision board (THR-1292 §4) ───────
//
// A private helper of `scoreAndSelect`. The board resolves an agent's profile
// through the *same* function rather than through a second implementation that
// agrees today and drifts tomorrow — which is the whole reason the plan calls for
// one board rather than two scorers. Exported under its public name; the internal
// call sites are untouched.
//
// `getAmbitionBoostForEntry` was exported here as `getAmbitionBoost` for the same
// reason and is not any more (THR-1302). Sharing it turned out to be the bug:
// "does the agent pursue any ambition with affinity for this reach?" discriminates
// for encounters, whose candidates come from the hex, and is true by construction
// for undertakings, whose candidates come from the ambition that proposed them.
// The board asks the sharper question in `computeAmbitionCentralityBoost` now, and
// this stays private to the encounter path so retuning one cannot move the other.

export { resolveProfile as resolveAxiologicalProfile };
