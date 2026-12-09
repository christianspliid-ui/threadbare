/**
 * Encounter Cache — pre-computed scoring data for location-template pairs.
 *
 * Built once at game start via `buildFullCache`, then updated incrementally
 * through event callbacks (`onLocationCreated`, `onLocationDestroyed`,
 * `onLocationTypeChanged`).
 *
 * ─── Tracing ──────────────────────────────────────────────────
 * This module does not emit tick-loop traces (it is a lookup structure).
 * Consumers read entries via `getAllEntries` / `getEntriesForLocation`.
 *
 * ─── Fail-soft ─────────────────────────────────────────────────
 * | Failure case                    | Fallback                              |
 * |---------------------------------|---------------------------------------|
 * | Location node missing properties| Skip — no entries generated           |
 * | Unknown location type           | Skip — getEncountersByLocationType([])|
 * | Template missing step fields    | Default duration=1, reputationDelta=0 |
 *
 * ─── PRNG ──────────────────────────────────────────────────────
 * None — this is a deterministic lookup cache, no randomness involved.
 */

import type { ReachDomain } from '../types/traits';
import type { ThreatRating, EncounterType } from '../types/encounter';
import type { ActionScale, StepFailBehavior, UnifiedActionTemplate } from '../types/unifiedAction';
import { isActionStepBranch } from '../types/unifiedAction';
import type { ValuePair, MotivationPoles } from '../types/agent';
import type { HexTile, SphereName } from '../types/index';
import type { GraphNode } from '../types/graph';
import type { WorldGraph } from './graph';
import {
  getEncountersByLocationType,
  getEncountersBySublocationAndLocation,
  getAnyEncounterById,
} from '../data/encounter-content';
import { SACRED_ROUTE_DESTINATION_ENCOUNTER_IDS } from '../data/strategic-action-constants';
import {
  LOCATION_BRANCHING_ENCOUNTER_TEMPLATES,
  CACHE_REGISTERED_REGIONAL_TEMPLATES,
} from '../data/unified-action-templates';
import { hexKey } from '../lib/hexKey';
import { hexDistance, offsetToCube, cubeToOffset } from '../lib/hexMath';
import { DANGER_DIFFICULTY_SCALE } from './worldgen/constants';

// ─── Constants (re-exported from central tuning file) ───────────
export {
  CACHE_REBUILD_THRESHOLD,
  REPUTATION_REWARD_WEIGHT,
  LOOT_REWARD_WEIGHT,
  DOMAIN_EXERCISE_WEIGHT,
  EARLY_GAME_THRESHOLD,
  MID_GAME_THRESHOLD,
  DIFFICULTY_TIER_MULTIPLIERS,
} from '../data/agent-behavior-constants';

import {
  REPUTATION_REWARD_WEIGHT,
  LOOT_REWARD_WEIGHT,
  DOMAIN_EXERCISE_WEIGHT,
  EARLY_GAME_THRESHOLD,
  MID_GAME_THRESHOLD,
  DIFFICULTY_TIER_MULTIPLIERS,
  PLANNER_DIFFICULTY_MULTIPLIERS_ENABLED,
} from '../data/agent-behavior-constants';

// ─── Difficulty Tier ────────────────────────────────────────────

/**
 * Determine the current difficulty tier based on tick count.
 * Used to scale encounter difficulties over the course of a game.
 * Fail-soft: invalid tick → 'early'.
 */
export function selectDifficultyTier(tick: number): string {
  if (!Number.isFinite(tick) || tick < EARLY_GAME_THRESHOLD) return 'early';
  if (tick < MID_GAME_THRESHOLD) return 'mid';
  return 'late';
}

/**
 * Get the difficulty multiplier for the current tier.
 * Fail-soft: unknown tier → 1.0.
 */
export function getDifficultyMultiplier(tier: string): number {
  return DIFFICULTY_TIER_MULTIPLIERS[tier] ?? 1.0;
}

// ─── Cache Entry ────────────────────────────────────────────────

export interface EncounterCacheEntry {
  templateId: string;
  locationId: string;
  /** The specific sublocation instance ID, or null for location-level encounters. */
  sublocationId: string | null;
  /** The sublocation type ID (e.g. 'sublocation-type.market-district'), or null. */
  sublocationTypeId: string | null;
  reachPrimary: ReachDomain;
  reachSecondary: ReachDomain;
  threatRating: ThreatRating;
  encounterType: EncounterType;
  motivations: ValuePair[];
  /** THR-1525: optional per-axis pole pins, copied from the template. */
  motivationPoles?: MotivationPoles;
  visibleTo?: string[];
  requiresPresence: boolean;
  remotePenalty: number;
  remoteMaxRange?: number;
  sphereAffinity?: SphereName;
  questPriority: number;
  /** Target agent ID for social encounters (agent-to-agent). Undefined for location encounters. */
  targetAgentId?: string;
  /** NPC role of the social target (e.g. 'merchant', 'guard'). Null for non-social encounters.
   *  Used as the 'socialRole' axis in computeSurfaceKey (THR-475). */
  targetAgentRole?: string | null;
  /** True when the template contains at least one branching step (ActionStepBranch).
   *  Used by the curator pipeline (THR-452) to boost and preserve branching encounters. */
  isQuestEncounter: boolean;
  /**
   * True when this entry was generated *for one specific agent* — their faction
   * membership, their standing, their rank — rather than read off the location
   * cache that every agent on the hex shares (THR-814).
   *
   * Load-bearing at the cap stage only. `phaseAgentDecision` merges as
   * `[...nearbyEntries, ...dynamicEntries]`, so per-agent entries sit at the tail
   * of a list that runs to ~4,650 entries on a medium map; `capWithDiversity`
   * fills its 40 slots from the head and never reaches them. Measured before the
   * fix: 0 of 1,263 faction entries survived the pipeline, which is why guild
   * reputation gain was structurally zero.
   *
   * Optional and defaulting to falsy, so cache-built entries are unaffected —
   * only a generator that opts in claims a reserved slot.
   */
  personallyOffered?: boolean;
  /**
   * True for agent-to-agent entries built by `generateSocialCandidates` (THR-1614).
   * Claims a SOCIAL_OFFER_CAP_RESERVE slot at the cap stage — a sibling of
   * `personallyOffered`, kept separate so the social pool cannot crowd faction
   * quests out of their reserve. Optional and falsy by default.
   */
  socialOffer?: boolean;
  /**
   * True on the cache entry a mortal travelled to reach, set per decision by
   * `phaseAgentDecision` on a copy of the shared entry (THR-1639). Claims a
   * JOURNEY_GOAL_CAP_RESERVE slot at the cap stage. Optional and falsy by default.
   */
  journeyGoal?: boolean;
  /**
   * THR-1781 — true on the cache entry a paid God's Will compulsion names, set per
   * decision by `phaseAgentDecision` on a copy of the shared entry. Survives the story
   * breath and claims a slot at the cap stage, so the steer the player paid for reaches
   * the board. Optional and falsy by default.
   */
  compelledTarget?: boolean;
  /**
   * THR-2188 — true on the cache entry a held Crossroads lean names (either direction),
   * set per decision by `phaseAgentDecision` on a copy of the shared entry. Claims one
   * slot at the cap stage (Phase 1e-ter) so the road the god leaned on is still on the
   * board when the mortal chooses. Unlike `compelledTarget` it does NOT survive the
   * story breath: a lean is influence, not command (Law 9). Optional and falsy by default.
   */
  leanedRoad?: boolean;
  /**
   * THR-2291 — true on a scene whose other party is the person the deciding mortal's
   * fresh want is aimed at, set per decision by `phaseAgentDecision` on a copy of the
   * shared entry. Claims a slot at the cap stage (Phase 1e-quater, at most
   * `WANT_AIM_CAP_RESERVE`), so the scene the vow is about reaches the scorer; every
   * gate still runs and scoring still decides. Optional and falsy by default.
   */
  aimedPerson?: boolean;
  /**
   * THR-1640 — on a guild **join** entry only: the mortal's fit for that guild, the
   * mean reach share (0–1) over the guild's primary reaches, computed per agent by
   * `generateFactionLifecycleCandidates`. `scoreAndSelect` adds
   * `FACTION_JOIN_FIT_BONUS × guildFit` so membership follows character. Absent on
   * every other entry, so every other score is unchanged.
   */
  guildFit?: number;
  // Pre-computed for scoring:
  totalTickCost: number;
  /**
   * THR-1737 — the longest the work can run (`computeTotalTickCostMaxUnified`). Read
   * only by the `departing` appointment filter; scoring keeps `totalTickCost`.
   * Optional: an entry without it is priced at `totalTickCost`.
   */
  totalTickCostMax?: number;
  successRewardEstimate: number;
  stepCount: number;
  /** Normalized 0..1 difficulty for each step, matching the resolver contract. */
  stepDifficulties: number[];
  stepReaches: ReachDomain[];
  /**
   * THR-1579 — the template's scale, so the planner forecasts each step through
   * the same scale offset and floor the roll applies (`forecastActionAtScale`).
   * Optional: an entry without it forecasts as `'regional'`, the core's default.
   */
  scale?: ActionScale;
  /**
   * THR-1579 — each step's `failBehavior`, parallel to `stepDifficulties`. The
   * engagement forecast `F` reads it: only a `fail_action` failure (or any
   * critical failure) ends the action. Optional: absent reads every step as
   * `continue_weakened`, so only a critical failure ends it.
   */
  stepFailBehaviors?: StepFailBehavior[];
}

/** THR-1579 — each step's fail behaviour, reading a branch's fallback like the other step fields. */
export function stepFailBehaviorsOf(tmpl: UnifiedActionTemplate): StepFailBehavior[] {
  return tmpl.steps.map(sb => (isActionStepBranch(sb) ? sb.fallback : sb).failBehavior);
}

/**
 * THR-1579 — the cache-difficulty multiplier the planner applies, or 1 when
 * `PLANNER_DIFFICULTY_MULTIPLIERS_ENABLED` is off (the default): the roll never
 * multiplies authored difficulty, so the planner must not either.
 */
function plannerDifficultyMultiplier(tierMultiplier: number, danger: number): number {
  if (!PLANNER_DIFFICULTY_MULTIPLIERS_ENABLED) return 1.0;
  return tierMultiplier * (1 + danger * DANGER_DIFFICULTY_SCALE);
}

// ─── Pure Computation Helpers ───────────────────────────────────

// ─── UnifiedActionTemplate Helpers ─────────────────────────────

/** Maps rarityTier to legacy ThreatRating. */
export const RARITY_TO_THREAT: Record<number, ThreatRating> = {
  1: 'trivial',
  2: 'moderate',
  3: 'hard',
};

/** Maps crudType to legacy EncounterType for cache entries. */
export const CRUD_TO_ENCOUNTER_TYPE: Record<string, EncounterType> = {
  update: 'assist',
  create: 'build',
  delete: 'duel',
  read:   'explore',
};

/**
 * Estimate total reward value for a UnifiedActionTemplate.
 * Uses successMetadata.reputationDelta and successMetadata.rewardPool on each step.
 */
export function computeRewardEstimateUnified(template: UnifiedActionTemplate): number {
  let reputationSum = 0;
  let hasRewardPool = false;

  for (const stepOrBranch of template.steps) {
    const step = isActionStepBranch(stepOrBranch) ? stepOrBranch.fallback : stepOrBranch;
    reputationSum += step.successMetadata?.reputationDelta ?? 0;
    if (step.successMetadata?.rewardPool) hasRewardPool = true;
  }

  return (
    reputationSum * REPUTATION_REWARD_WEIGHT +
    (hasRewardPool ? LOOT_REWARD_WEIGHT : 0) +
    DOMAIN_EXERCISE_WEIGHT
  );
}

/**
 * Total tick cost of a UnifiedActionTemplate.
 * Uses step.duration.min; defaults to 1 if missing.
 */
export function computeTotalTickCostUnified(template: UnifiedActionTemplate): number {
  let total = 0;
  for (const stepOrBranch of template.steps) {
    const step = isActionStepBranch(stepOrBranch) ? stepOrBranch.fallback : stepOrBranch;
    total += step.duration?.min ?? 1;
  }
  return total;
}

/**
 * THR-1737 — the longest a UnifiedActionTemplate can run: the sum of each step's
 * `duration.max` (a branch counts its longest arm, fallback or variant); a step
 * without a duration counts 1, as in `computeTotalTickCostUnified`. The `departing`
 * filter prices work at this, because a mortal that must set out cannot gamble on
 * the shortest roll — `cathedral_loan` (two 1–2-tick steps) is 2 ticks at its
 * minimum and ran 4 on seed 42, costing the promise.
 */
export function computeTotalTickCostMaxUnified(template: UnifiedActionTemplate): number {
  const stepMax = (s: { duration?: { min: number; max: number } }): number =>
    s.duration ? Math.max(s.duration.min, s.duration.max) : 1;
  let total = 0;
  for (const stepOrBranch of template.steps) {
    if (isActionStepBranch(stepOrBranch)) {
      let longest = stepMax(stepOrBranch.fallback);
      for (const v of Object.values(stepOrBranch.variants)) longest = Math.max(longest, stepMax(v));
      total += longest;
    } else {
      total += stepMax(stepOrBranch);
    }
  }
  return total;
}

// ─── Internal helpers ───────────────────────────────────────────

/**
 * Find sublocation nodes under a location (children linked via 'contains' edges
 * that have a sublocationTypeId property).
 */
function getSublocations(graph: WorldGraph, locationId: string): GraphNode[] {
  const containsEdges = graph.getOutgoingEdges(locationId, 'contains');
  const subs: GraphNode[] = [];
  for (const edge of containsEdges) {
    const child = graph.getNode(edge.target);
    if (child?.type === 'location') {
      const props = child.properties as Record<string, unknown>;
      if (props.parentLocationId === locationId && props.sublocationTypeId) {
        subs.push(child);
      }
    }
  }
  return subs;
}

/**
 * Build a single cache entry from a UnifiedActionTemplate, with sublocation context.
 * Maps UAT fields to the legacy EncounterCacheEntry shape used by the scoring pipeline.
 */
function buildEntryUnified(
  tmpl: UnifiedActionTemplate,
  locationId: string,
  sublocationId: string | null,
  sublocationTypeId: string | null,
  difficultyMultiplier: number = 1.0,
): EncounterCacheEntry {
  return {
    templateId: tmpl.id,
    locationId,
    sublocationId,
    sublocationTypeId,
    reachPrimary: tmpl.reach,
    reachSecondary: tmpl.reach,
    threatRating: RARITY_TO_THREAT[tmpl.rarityTier] ?? 'moderate',
    encounterType: CRUD_TO_ENCOUNTER_TYPE[tmpl.crudType] ?? 'explore',
    motivations: [...tmpl.motivations],
    ...(tmpl.motivationPoles ? { motivationPoles: { ...tmpl.motivationPoles } } : {}),
    visibleTo: undefined,
    requiresPresence: true,
    remotePenalty: 0,
    remoteMaxRange: undefined,
    sphereAffinity: tmpl.sphereAffinity,
    questPriority: 1.0,
    totalTickCost: computeTotalTickCostUnified(tmpl),
    totalTickCostMax: computeTotalTickCostMaxUnified(tmpl),
    successRewardEstimate: computeRewardEstimateUnified(tmpl),
    stepCount: tmpl.steps.length,
    isQuestEncounter: tmpl.steps.some(s => isActionStepBranch(s)),
    stepDifficulties: tmpl.steps.map(sb => {
      const s = isActionStepBranch(sb) ? sb.fallback : sb;
      return s.difficulty * difficultyMultiplier;
    }),
    stepReaches: tmpl.steps.map(sb => {
      const s = isActionStepBranch(sb) ? sb.fallback : sb;
      return s.reach;
    }),
    scale: tmpl.scale,
    stepFailBehaviors: stepFailBehaviorsOf(tmpl),
  };
}

/**
 * Templates a consecrated pilgrimage route unlocks at its destination (THR-1184).
 *
 * `sacred_route` is actor → location: a faction spent an eight-tick project and 30 wealth
 * consecrating a pilgrimage route *to this place*. Until now nothing anywhere read the
 * edge, so the project changed the world by exactly zero — the defect this resolves.
 *
 * Reading it here rather than at the mint site is deliberate: the cache is the one place
 * that already decides what a location can host, so a route's payoff arrives through the
 * same pooling every other location feature uses, and needs no new firing mechanism
 * (THR-1161's ruled substrate). It is also read from the live graph on every rebuild, so
 * a route minted mid-game takes effect at the next structural invalidation rather than
 * requiring bespoke cache-invalidation wiring through `strategicActionLifecycle`.
 *
 * Fail-soft (NFP #4): no edges → empty array, unknown template id → skipped.
 */
function sacredRouteDestinationTemplates(
  graph: WorldGraph,
  locationId: string,
): UnifiedActionTemplate[] {
  const routes = graph.getIncomingEdges(locationId, 'sacred_route');
  if (routes.length === 0) return [];

  const templates: UnifiedActionTemplate[] = [];
  for (const id of SACRED_ROUTE_DESTINATION_ENCOUNTER_IDS) {
    const tmpl = getAnyEncounterById(id);
    if (tmpl) templates.push(tmpl);
  }
  return templates;
}

/**
 * Whether the decision board may offer this template unprompted (THR-1526).
 * `drawable: false` marks a seed-only sequel — one whose opening assumes its parent —
 * which only a seed, an appointment branch, a trigger or a debug spawn may start.
 * Applied at cache build (every append below) and by the delivery-beat filter; seed
 * resolution never reads it. Absent means drawable (NFP #6: additive default).
 */
export function isDrawable(template: Pick<UnifiedActionTemplate, 'drawable'>): boolean {
  return template.drawable !== false;
}

/**
 * Build cache entries for a location and all its sublocations.
 * If sublocations exist: creates entries per sublocation using sublocation-aware template lookup.
 * If no sublocations: falls back to location-level template lookup (sublocationId: null).
 */
function buildEntriesForLocationAndSublocations(
  graph: WorldGraph,
  locationId: string,
  locationType: string,
  difficultyMultiplier: number = 1.0,
): EncounterCacheEntry[] {
  const sublocations = getSublocations(graph, locationId);
  const entries: EncounterCacheEntry[] = [];

  if (sublocations.length > 0) {
    for (const sub of sublocations) {
      const subTypeId = (sub.properties as Record<string, unknown>).sublocationTypeId as string;
      const templates = getEncountersBySublocationAndLocation(subTypeId, locationType);
      for (const tmpl of templates) {
        if (!isDrawable(tmpl)) continue;
        entries.push(buildEntryUnified(tmpl, locationId, sub.id, subTypeId, difficultyMultiplier));
      }
    }
  } else {
    const templates = getEncountersByLocationType(locationType);
    for (const tmpl of templates) {
      if (!isDrawable(tmpl)) continue;
      entries.push(buildEntryUnified(tmpl, locationId, null, null, difficultyMultiplier));
    }
  }

  // Location-type-matched supplements, appended in both branches alike:
  //   - branching quest templates (THR-452)
  //   - regional-scale templates the array-scored path skips by scale (THR-779)
  // Both are location-level (sublocationId null), so they attach once per location
  // regardless of how many sublocations it has.
  for (const tmpl of LOCATION_BRANCHING_ENCOUNTER_TEMPLATES) {
    if (!isDrawable(tmpl)) continue;
    if (tmpl.locationSubtypes?.includes(locationType as never)) {
      entries.push(buildEntryUnified(tmpl, locationId, null, null, difficultyMultiplier));
    }
  }
  for (const tmpl of CACHE_REGISTERED_REGIONAL_TEMPLATES) {
    if (!isDrawable(tmpl)) continue;
    if (tmpl.locationSubtypes?.includes(locationType as never)) {
      entries.push(buildEntryUnified(tmpl, locationId, null, null, difficultyMultiplier));
    }
  }

  // Consecrated pilgrimage destinations (THR-1184). Deliberately NOT subtype-gated —
  // the whole point is that a town or city the zealots consecrated a route to can host
  // the pilgrimage that shrine/temple gating would otherwise deny it. Deduped by
  // templateId so a shrine, which already pools these by subtype above, is unaffected.
  const alreadyPooled = new Set(entries.map(e => e.templateId));
  for (const tmpl of sacredRouteDestinationTemplates(graph, locationId)) {
    if (alreadyPooled.has(tmpl.id)) continue;
    if (!isDrawable(tmpl)) continue;
    entries.push(buildEntryUnified(tmpl, locationId, null, null, difficultyMultiplier));
  }

  return entries;
}

/**
 * The subtype token a location registers encounters under.
 *
 * Exported (THR-884) because the setting-envelope binding must resolve a location to
 * the *same* token the cache filtered on — the prose the player reads has to be bound
 * to the class the template was drawn in under. Two copies of this precedence would be
 * two things to drift apart, so callers outside the cache use this one.
 */
export function locationTypeFromProperties(
  props: Record<string, unknown> | undefined,
): string | undefined {
  if (!props) return undefined;
  // Check locationType first, fall back to locationSubtype (worldSeed uses both)
  const locType = props.locationType as string | undefined;
  const locSubtype = props.locationSubtype as string | undefined;
  // Skip generic 'location' — it doesn't match any encounter template
  if (locType && locType !== 'location') return locType;
  return locSubtype ?? undefined;
}

export function getLocationType(
  graph: WorldGraph,
  locationId: string,
): string | undefined {
  return locationTypeFromProperties(graph.getNode(locationId)?.properties as Record<string, unknown> | undefined);
}

// ─── Danger Map ─────────────────────────────────────────────────

/**
 * Build a hex-key → dangerLevel lookup from tiles.
 * Used by the encounter cache to scale difficulty at dangerous locations.
 */
export function buildDangerMap(tiles: HexTile[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const t of tiles) {
    const dl = t.dangerLevel ?? 0;
    if (dl > 0) {
      map.set(hexKey(t.coord.col, t.coord.row), dl);
    }
  }
  return map;
}

/**
 * Resolve a location node's dangerLevel from the danger map.
 * Falls back to 0 if location has no hex coords or hex has no danger.
 */
function locationDangerLevel(graph: WorldGraph, locationId: string, dangerMap?: Map<string, number>): number {
  if (!dangerMap || dangerMap.size === 0) return 0;
  const loc = graph.getNode(locationId);
  if (!loc) return 0;
  const props = loc.properties as Record<string, unknown>;
  const col = props.hexCol as number | undefined;
  const row = props.hexRow as number | undefined;
  if (col == null || row == null) return 0;
  return dangerMap.get(hexKey(col, row)) ?? 0;
}

/**
 * Everything {@link EncounterCacheManager.buildFullCache} reads, as one string: the
 * difficulty tier, the danger map, and for every location node (both tiers) the
 * properties the build consults, its `contains` children and whether a sacred route
 * ends there. Two equal keys on the same graph mean a full build would produce the
 * same cache, so `ensureEncounterCache` may keep the one it has. A new input to the
 * build must be added here too, or the cache goes stale after a change to it; the
 * contract test `encounterCacheSkip` builds both ways and compares.
 */
export function encounterCacheInputKey(
  graph: WorldGraph,
  tick: number,
  dangerMap?: Map<string, number>,
): string {
  const parts: string[] = [selectDifficultyTier(tick)];
  if (dangerMap) for (const [k, v] of dangerMap) parts.push(`${k}=${v}`);
  parts.push('|');
  for (const loc of graph.getNodesByType('location')) {
    const p = loc.properties as Record<string, unknown>;
    const children = graph.getOutgoingEdges(loc.id, 'contains').map(e => e.target).join(',');
    const routed = graph.getIncomingEdges(loc.id, 'sacred_route').length > 0 ? 1 : 0;
    parts.push(`${loc.id};${String(p.locationType)};${String(p.locationSubtype)};${String(p.hexCol)};${String(p.hexRow)};${String(p.parentLocationId)};${String(p.sublocationTypeId)};${children};${routed}`);
  }
  return parts.join('\n');
}

// ─── Cache Manager ──────────────────────────────────────────────

/**
 * Number of hexes within `range` steps on a hex grid (hex-disk area): 3·r·(r+1)+1.
 * The bounded neighborhood probe in `getEntriesNearHex` inspects this many candidate
 * hexes independent of map size, so it is the crossover point past which probing
 * beats scanning every occupied hex. Pure geometry — no tuning knob needed (NFP #1/#7).
 */
function hexDiskArea(range: number): number {
  return 3 * range * (range + 1) + 1;
}

export class EncounterCacheManager {
  /** locationId → entries for that location */
  private byLocation = new Map<string, EncounterCacheEntry[]>();

  /** hexKey → entries at that hex (spatial index for awareness filtering) */
  private byHex = new Map<string, EncounterCacheEntry[]>();

  /**
   * hexKey → {col, row, seq}. `seq` records first-insertion order so the bounded
   * neighborhood probe can re-order its matches into the exact same sequence a
   * full `hexCoords` scan would produce — keeping output byte-identical regardless
   * of which strategy `getEntriesNearHex` picks (determinism parity, NFP #3).
   */
  private hexCoords = new Map<string, { col: number; row: number; seq: number }>();

  /** Monotonic counter assigning insertion order to hexes as they are first indexed. */
  private hexSeqCounter = 0;

  /** Current difficulty tier — updated on each full cache rebuild */
  private currentTier: string = 'early';

  /** Cached danger map for incremental updates */
  private dangerMap?: Map<string, number>;

  /**
   * Build the full cache from scratch by scanning all location nodes.
   * Applies difficulty tier multiplier based on the current tick,
   * composed with per-hex dangerLevel when provided.
   */
  buildFullCache(graph: WorldGraph, tick: number = 0, dangerMap?: Map<string, number>): void {
    this.byLocation.clear();
    this.byHex.clear();
    this.hexCoords.clear();
    this.hexSeqCounter = 0;
    this.dangerMap = dangerMap;
    const newTier = selectDifficultyTier(tick);
    const baseMult = getDifficultyMultiplier(newTier);
    this.currentTier = newTier;

    const locations = graph.getNodesByType('location');
    for (const loc of locations) {
      const locationType = getLocationType(graph, loc.id);
      if (!locationType) continue;
      const danger = locationDangerLevel(graph, loc.id, dangerMap);
      const multiplier = plannerDifficultyMultiplier(baseMult, danger);
      const entries = buildEntriesForLocationAndSublocations(graph, loc.id, locationType, multiplier);
      if (entries.length > 0) {
        this.byLocation.set(loc.id, entries);
        this.indexByHex(graph, loc.id, entries);
      }
    }
  }

  /** Index entries by their location's hex coordinates for spatial queries. */
  private indexByHex(graph: WorldGraph, locationId: string, entries: EncounterCacheEntry[]): void {
    const loc = graph.getNode(locationId);
    if (!loc) return;
    const col = loc.properties.hexCol as number | undefined;
    const row = loc.properties.hexRow as number | undefined;
    if (col == null || row == null) return;
    const key = hexKey(col, row);
    const existing = this.byHex.get(key);
    if (existing) {
      existing.push(...entries);
    } else {
      this.byHex.set(key, [...entries]);
    }
    if (!this.hexCoords.has(key)) {
      this.hexCoords.set(key, { col, row, seq: this.hexSeqCounter++ });
    }
  }

  /** Remove entries for a location from the hex index. */
  private unindexByHex(graph: WorldGraph, locationId: string): void {
    const loc = graph.getNode(locationId);
    if (!loc) return;
    const col = loc.properties.hexCol as number | undefined;
    const row = loc.properties.hexRow as number | undefined;
    if (col == null || row == null) return;
    const key = hexKey(col, row);
    const existing = this.byHex.get(key);
    if (existing) {
      const filtered = existing.filter(e => e.locationId !== locationId);
      if (filtered.length > 0) {
        this.byHex.set(key, filtered);
      } else {
        this.byHex.delete(key);
        this.hexCoords.delete(key);
      }
    }
  }

  /** Current difficulty tier string ('early' | 'mid' | 'late'). */
  getCurrentTier(): string {
    return this.currentTier;
  }

  /**
   * Incrementally add cache entries when a new location is created.
   * Applies cached dangerMap if available.
   */
  onLocationCreated(graph: WorldGraph, locationId: string): void {
    const locationType = getLocationType(graph, locationId);
    if (!locationType) return;
    const danger = locationDangerLevel(graph, locationId, this.dangerMap);
    const multiplier = plannerDifficultyMultiplier(1.0, danger);
    const entries = buildEntriesForLocationAndSublocations(graph, locationId, locationType, multiplier);
    if (entries.length > 0) {
      this.byLocation.set(locationId, entries);
      this.indexByHex(graph, locationId, entries);
    }
  }

  /**
   * Remove all cache entries for a destroyed location.
   */
  onLocationDestroyed(locationId: string, graph?: WorldGraph): void {
    if (graph) this.unindexByHex(graph, locationId);
    this.byLocation.delete(locationId);
  }

  /**
   * Re-compute cache entries when a location's type changes.
   */
  onLocationTypeChanged(graph: WorldGraph, locationId: string): void {
    this.unindexByHex(graph, locationId);
    this.byLocation.delete(locationId);
    this.onLocationCreated(graph, locationId);
  }

  /**
   * Incrementally rebuild parent location's cache entries when a sublocation is created.
   * The new sublocation's templates are added to (or replace) the parent's entry set.
   */
  onSublocationCreated(graph: WorldGraph, sublocationId: string, parentLocationId: string): void {
    // Rebuild the entire parent location's cache entries (includes all sublocations)
    this.unindexByHex(graph, parentLocationId);
    this.byLocation.delete(parentLocationId);
    this.onLocationCreated(graph, parentLocationId);
  }

  /**
   * Remove cache entries for a destroyed sublocation from the parent location's set.
   * Filters out entries referencing the destroyed sublocation ID.
   */
  onSublocationDestroyed(sublocationId: string, parentLocationId: string, graph?: WorldGraph): void {
    const existing = this.byLocation.get(parentLocationId);
    if (!existing) return;
    // Remove from hex index first (uses old entries)
    if (graph) this.unindexByHex(graph, parentLocationId);
    const filtered = existing.filter(e => e.sublocationId !== sublocationId);
    if (filtered.length > 0) {
      this.byLocation.set(parentLocationId, filtered);
      // Re-index with filtered entries
      if (graph) this.indexByHex(graph, parentLocationId, filtered);
    } else {
      this.byLocation.delete(parentLocationId);
    }
  }

  /**
   * Return all cached entries (flat array, read-only).
   */
  getAllEntries(): readonly EncounterCacheEntry[] {
    const all: EncounterCacheEntry[] = [];
    for (const entries of this.byLocation.values()) {
      all.push(...entries);
    }
    return all;
  }

  /**
   * Return cached entries within `maxRange` hex distance of the given hex.
   *
   * Two strategies, chosen per-call by a self-tuning crossover (NFP #7):
   *   - **scan-all** — walk every occupied hex, keep those in range. O(occupied hexes).
   *   - **neighborhood probe** — enumerate only the hexes within `maxRange` (a fixed
   *     `hexDiskArea(maxRange)` candidates, independent of map size) and look each up
   *     directly. O(1) in map size. This is the fix for the large-map `agent_decision`
   *     super-linear stall (THR-581): scan-all made agent_decision cost
   *     ≈ agents × occupied-hexes, a product of two map-growing terms.
   *
   * Both strategies emit entries in identical `hexCoords`-insertion order (the probe
   * re-sorts its matches by `seq`), so the choice never changes output — the
   * downstream reroute max and scoreAndSelect stable-sort tie-breaks stay deterministic
   * (NFP #3). Falls back to getAllEntries() when the hex index is empty.
   */
  getEntriesNearHex(col: number, row: number, maxRange: number): readonly EncounterCacheEntry[] {
    if (this.byHex.size === 0) return this.getAllEntries();

    // Crossover: probe examines ~hexDiskArea(maxRange) candidate hexes; scan-all
    // examines every occupied hex. Use whichever inspects fewer.
    if (this.byHex.size <= hexDiskArea(maxRange)) {
      const result: EncounterCacheEntry[] = [];
      for (const [key, coord] of this.hexCoords) {
        if (hexDistance({ col, row }, coord) <= maxRange) {
          const entries = this.byHex.get(key);
          if (entries) result.push(...entries);
        }
      }
      return result;
    }

    // Neighborhood probe: enumerate the cube-coordinate disk of radius `maxRange`
    // around the center hex. hexDistance == max(|dq|,|dr|,|ds|), so bounding each
    // axis to [-maxRange, maxRange] yields exactly the in-range set.
    const center = offsetToCube({ col, row });
    const matched: { seq: number; entries: EncounterCacheEntry[] }[] = [];
    for (let dq = -maxRange; dq <= maxRange; dq++) {
      const drLo = Math.max(-maxRange, -dq - maxRange);
      const drHi = Math.min(maxRange, -dq + maxRange);
      for (let dr = drLo; dr <= drHi; dr++) {
        const off = cubeToOffset({ q: center.q + dq, r: center.r + dr, s: center.s - dq - dr });
        const key = hexKey(off.col, off.row);
        const entries = this.byHex.get(key);
        if (entries) {
          const meta = this.hexCoords.get(key);
          matched.push({ seq: meta ? meta.seq : 0, entries });
        }
      }
    }
    // Reproduce scan-all iteration order (hexCoords insertion order) for byte parity.
    matched.sort((a, b) => a.seq - b.seq);
    const result: EncounterCacheEntry[] = [];
    for (const m of matched) result.push(...m.entries);
    return result;
  }

  /**
   * Return cached entries for a specific location (empty array if none).
   */
  getEntriesForLocation(locationId: string): readonly EncounterCacheEntry[] {
    return this.byLocation.get(locationId) ?? [];
  }

  /**
   * Total number of cached entries across all locations.
   */
  getEntryCount(): number {
    let count = 0;
    for (const entries of this.byLocation.values()) {
      count += entries.length;
    }
    return count;
  }

  /**
   * Return location IDs that have at least `minEntries` cached encounter templates.
   * Used by born-later spawn logic to prefer content-rich locations.
   */
  getLocationsWithMinEntries(minEntries: number): string[] {
    const result: string[] = [];
    for (const [locationId, entries] of this.byLocation) {
      if (entries.length >= minEntries) {
        result.push(locationId);
      }
    }
    return result;
  }
}
