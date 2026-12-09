/**
 * SimulationRuntime — per-session mutation observability and cache ownership.
 *
 * TB-086: Version counters (`worldVersion`, `structuralCacheVersion`) track
 * graph mutations so React selectors and engine caches can invalidate correctly.
 * The graph is mutated in place — object identity never changes — so all
 * change detection must go through these counters.
 *
 * TB-087: Caches (encounter cache, distance matrix) live here instead of as
 * module-global singletons, preventing cross-session bleed.
 *
 * Version semantics:
 * - worldVersion: bumps on ANY mutation the UI cares about (property edits,
 *   agent movement, encounter state, etc.). Bumps nearly every tick during
 *   active simulation — that's intentional; memos gate paused/idle states.
 * - structuralCacheVersion: bumps when node/edge structure or content-scoring
 *   inputs change (node add/remove, edge add/remove, locationSubtype changes
 *   that affect encounter matching via getLocationType() fallback). Intentionally
 *   coarse for v1 — over-invalidates the distance matrix on subtype changes.
 *   Split into finer-grained versions only if profiling shows unnecessary
 *   rebuilds are costly.
 *
 * touchStructure() implies touchWorld() — structural changes are always
 * world-visible.
 */

import { EncounterCacheManager, buildDangerMap, encounterCacheInputKey } from './encounterCache';
import { buildDistanceMatrix } from './distanceMatrix';
import { buildTraitRefIndex } from './traitRefIndex';
import type { TraitRefIndex } from './traitRefIndex';
import { buildRoleCensus } from './binding/roleCensus';
import { buildAreaProjection } from './areaProjection';
import type { AreaProjection } from './areaProjection';
import { buildRealmProjection, emptyRealmProjection, fingerprintFactionControls } from './realmProjection';
import type { RealmProjection } from './realmProjection';
import { buildDominionHexAssignment, buildDominionHexProjection, countHexBands, diffDominionDrops, emptyDominionProjection, fingerprintPlaceBands, frontierEdges } from './dominionProjection';
import type { DominionHexAssignment, DominionHexProjection, DominionDropBadge } from './dominionProjection';
import type { DominionBand } from '../data/dominion-content';
import { DOMINION_LENS_REFRESH_TICKS } from '../data/dominion-ui-content';
import { readDominionLedger } from './phaseDominion';
import type { HoldStandingLedgerEntry } from './holdStanding';
import type { RoleCensus } from './binding/roleCensus';
import { createBindingIndex, type BindingIndex } from './binding/bindingRegistry';
import type { DistanceMatrix } from './distanceMatrix';
import type { WorldGraph } from './graph';
import type { HexTile } from '../types';
import { createViewCache, clearViewCache, type ViewCache } from './views/readView';
import { clearTimelines } from './encounterTimeline';
import { clearRewardHistory } from './rewardHistory';
import type { BalanceTelemetry } from './balanceTelemetry';
import { createBalanceTelemetry } from './balanceTelemetry';
import { BALANCE_TARGETS_VERSION } from './balanceTargets';
import { emitTrace, emitTiming } from './traceBuffer';
import type { ForeshadowingResult } from '../types/foreshadowing';
import type { DetailPage } from '../types/detailPage';
import type { EligibilityFunnelCounters } from './kpi/gameplayKpi';
import { createEligibilityFunnelCounters } from './kpi/gameplayKpi';
import { createEngagementLedger } from './kpi/engagementKpi';
import type { EngagementLedger } from './kpi/engagementKpi';
import { createIncidentRecorder } from './incidentRecorder';
import type { IncidentRecorder } from './incidentRecorder';

// ─── Types ────────────────────────────────────────────────────────

export interface SimulationRuntime {
  /** Bumps on any graph mutation the UI/renderers care about. */
  worldVersion: number;
  /**
   * THR-1923 — the settlement economy's diversity snapshots (day 1 and every 25 days),
   * read by `__DEBUG.getSettlementDiversity` to judge the four measures over a session.
   * Session-owned like every engine cache; absent until the phase first records one.
   */
  settlementDiversityHistory?: import('./settlementEconomy/measures').DiversitySnapshot[];
  /** Bumps when structural caches (distance matrix, encounter cache) need rebuild. */
  structuralCacheVersion: number;

  // ── Caches (lazy-rebuilt from versions) ──
  encounterCache: EncounterCacheManager | null;
  distanceMatrix: DistanceMatrix | null;
  /** structuralCacheVersion at which the encounter cache was last built/rebuilt. */
  encounterCacheBuiltAt: number;
  /** structuralCacheVersion at which the distance matrix was last built/rebuilt. */
  distanceMatrixBuiltAt: number;
  /** Total full-rebuild count this session. Exposed via debug bridge for profiling. */
  encounterCacheRebuildCount: number;
  /**
   * What the last full build read (see `encounterCacheInputKey`), and from which graph.
   * Cleared by any incremental update, so a rebuild after one always runs for real.
   */
  encounterCacheInputKey?: string;
  encounterCacheInputGraph?: WorldGraph;
  /** Invalidations that found the cache's inputs unchanged and kept it. For profiling. */
  encounterCacheRebuildSkips?: number;
  /** Total distance-matrix full-rebuild count this session. Exposed for profiling (THR-580). */
  distanceMatrixRebuildCount: number;

  // ── Balance Telemetry (phase 1 eval foundation) ──
  /** Session-owned balance telemetry. Owned here to prevent module-global bleed. */
  balanceTelemetry: BalanceTelemetry | null;
  /** Bumps on every balance event recorded. Allows UI/tooling memoization. */
  balanceTelemetryVersion: number;

  // ── Eligibility funnel counters (THR-457) ──
  /**
   * Per-template eligibility funnel counters accumulated by the filter pipeline and scoring hooks.
   * Null until `resetEligibilityFunnel()` is called or init overrides.
   * Initialized to active counters in `createSimulationRuntime()`.
   */
  eligibilityFunnel: EligibilityFunnelCounters | null;

  // ── Branching fire counter (THR-470) ──
  /**
   * Cumulative count of branching encounters that have resolved this session.
   * Incremented once per newly-resolved branching action in the orchestrator's
   * resolved-action cleanup, BEFORE `unifiedActions` is pruned (resolved actions are
   * dropped after RESOLVED_ACTION_RETENTION_TICKS). The KPI `firesPerChunk` rate reads
   * this lifetime total — counting from the pruned `unifiedActions` snapshot systematically
   * undercounts long runs (the numerator is windowed but the denominator is the full tick),
   * which is what made seed 99 read 0.5–0.75/30t when its true rate is ~3/30t (THR-470).
   */
  branchingFiresTotal: number;

  // ── Failure-story counters (THR-571 C1) ──
  /**
   * Cumulative count of resolved actions whose final outcome was failure/critical_failure
   * this session. Incremented once per newly-resolved failure-band action in the
   * orchestrator's resolved-action cleanup, BEFORE `unifiedActions` is pruned — the same
   * lifetime-counter pattern as branchingFiresTotal (THR-470), so failure_story_rate reads
   * an honest full-run denominator rather than the windowed/pruned snapshot. This is the
   * denominator for the KPI `failure_story_rate`.
   */
  failureOutcomesTotal: number;
  /**
   * Cumulative count of those failure-band resolutions that left ≥1 story artifact
   * (a complication, an encounter seed, or a hidden mark — guaranteed by the C1 post-pass).
   * Numerator for failure_story_rate. The post-pass places a scale-appropriate fallback
   * hidden mark whenever a failure would otherwise leave nothing, so this tracks the
   * denominator closely by design.
   */
  failureStoryArtifactsTotal: number;

  // ── Outcome-ladder tail counters (THR-571 U1 re-band) ──
  /**
   * Cumulative count of resolved actions this session (any outcome). Incremented once per
   * newly-resolved action in the orchestrator's resolved-action cleanup, BEFORE `unifiedActions`
   * is pruned — the same lifetime-counter pattern as branchingFiresTotal (THR-470). This is the
   * honest full-run denominator for the clean/crit-success rates, which are rare-signal bands:
   * at ~72 resolved/window a windowed ≥2% tail is 1–2 events (too noisy to gate — a real run can
   * read 0% purely from small-window variance). The lifetime numerator/denominator make those
   * bands stable enough to threshold. See the design gate on THR-571 (2026-07-04).
   */
  resolvedActionsTotal: number;
  /** Cumulative count of clean `success` resolutions this session. Numerator for the lifetime clean_success_rate. */
  cleanSuccessTotal: number;
  /** Cumulative count of `critical_success` resolutions this session. Numerator for the lifetime crit_success_rate. */
  critSuccessTotal: number;

  // ── Threaded beat counter (THR-541) ──
  /**
   * Cumulative count of "rich" encounters (multi-step or branching — see isRichTemplate)
   * that have resolved this session. Incremented once per newly-resolved rich action in
   * the orchestrator's resolved-action cleanup, BEFORE `unifiedActions` is pruned. The KPI
   * `beatsPerChunk` rate reads this lifetime total to avoid the same windowed-numerator /
   * full-tick-denominator undercount THR-470 fixed for branching fires.
   */
  threadedBeatsTotal: number;

  // ── Engagement ledger (THR-1578, forecast-window gauge) ──
  /**
   * Commit stamps (proficiency, attempted difficulty, forecast) keyed by action id,
   * plus lifetime per-proficiency-band totals, a bounded resolved-engagement log and
   * the board-decision idle counters. Stamped in the agent-decision phase when a
   * mortal commits to a unified encounter; folded in at the orchestrator's
   * newly-resolved transition, BEFORE `unifiedActions` is pruned — the same
   * lifetime-counter pattern as branchingFiresTotal (THR-470). Keeps `UnifiedAction`
   * free of a KPI-only field. Read by `computeEngagementKpiReport`.
   */
  engagementLedger: EngagementLedger;

  // ── Foreshadowing cache (THR-389) ──
  /**
   * Per-session cache of foreshadowing results keyed by
   * `${agentId}|${encounterId}|${intelVersion}|${interventionVersion}`.
   * Cleared by touchStructure() and resetRuntimeCaches().
   */
  foreshadowingCache: Map<string, ForeshadowingResult>;

  // ── Story-so-far Digest Cache (THR-455) ──
  /**
   * Per-session LRU cache of composed thread stories keyed by `${agentId}|${worldVersion}`.
   * Not cleared by touchStructure() — worldVersion keys auto-expire stale entries.
   */
  threadStoryCache: Map<string, import('../engine/threadDigest').ThreadStoryComposition>;

  // ── Outcome-band phrase dedup history (THR-460) ──
  /**
   * Per-actor sliding window of recently-used outcome-band phrase IDs.
   * Key: actorId (with '__q' suffix for q_flavor pool).
   * Value: Set of phraseIds used recently (bounded by OUTCOME_BAND_PHRASE_HISTORY_WINDOW).
   * Consumed by enrichProse() when resolving {outcome_phrase} / {q_flavor}.
   */
  outcomeBandPhraseHistory: Map<string, Set<string>>;

  // ── Paying work (THR-1952, mortal wealth S2) ──
  /**
   * Per-session memo of `templatePaysActor`: does an encounter template's outcome table
   * pay its actor on a success? Filled lazily, one entry per template id, by the
   * decision board. Templates are static data, so an entry never goes stale within a
   * session; a template registered later simply misses and is derived on first read.
   */
  meansPaysActorCache: Map<string, boolean>;

  /**
   * THR-2291 — `readWantAim` per holder, for one tick. The pull, the journey and the
   * board read through it inside the tick; it is dropped when the tick advances.
   * Absent until the decision phase first reads an aim.
   */
  wantAimCache?: { tick: number; graph: unknown; byHolder: Map<string, import('./wantAim').WantAim | null> };

  // ── Detail-page render cache (THR-577; migrated from module scope) ──
  /**
   * Per-session cache of fully resolved DetailPages keyed by
   * `${pageKind}:${nodeId}:${tick}`. TTL-evicts when the tick advances by
   * DETAIL_PROSE_CACHE_TTL_TICKS (see detailPageCacheTick). Owned here — not at
   * detailPageGenerator module scope — to prevent cross-session bleed.
   * Cleared by resetRuntimeCaches().
   */
  detailPageCache: Map<string, DetailPage>;
  /** Tick at which detailPageCache was last TTL-evicted. Starts at -Infinity. */
  detailPageCacheTick: number;

  // ── Entity-prose cache (THR-577; migrated from module scope) ──
  /**
   * Per-session cache of composed entity prose keyed by `${nodeId}:${tick}:${mode}`.
   * Evicts all entries when the tick advances (see proseCacheTick). Owned here —
   * not at proseGenerator module scope — to prevent cross-session bleed.
   * Cleared by resetRuntimeCaches().
   */
  proseCache: Map<string, string>;
  /** Tick at which proseCache was last evicted. Starts at -1. */
  proseCacheTick: number;

  // ── Trait ref index (THR-786) ──
  /**
   * Ref → trait-definition-ids index, used by the dev-only `validateTraitRefs()`
   * content sweep. Owned here rather than at `traitRefIndex` module scope per the
   * engine-caches-per-session rule — a module singleton would carry one playthrough's
   * culture traits into the next.
   *
   * Not on the predicate hot path: `resolveTraitPredicate` answers bearer-scoped gates
   * from the bearer's own edges, which is equivalent to ref→id expansion for a
   * membership test. See the header note in `traitRefIndex.ts`.
   */
  traitRefIndex: TraitRefIndex | null;
  /** structuralCacheVersion at which traitRefIndex was last built. */
  traitRefIndexBuiltAt: number;

  // ── The binder's role census (THR-1296 §8) ──
  /**
   * `npcRole` → live actors holding it, feeding the binder's scarcity term.
   *
   * Owned here rather than at module scope per the engine-caches-per-session rule.
   * Recon confirmed no role index existed anywhere and `getNodesByType` is a full
   * scan, so without this the scarcity term would be O(all actors) per cast slot
   * per step — the shape NFP #7 refuses.
   */
  roleCensus: RoleCensus | null;
  /** structuralCacheVersion at which roleCensus was last built. */
  roleCensusBuiltAt: number;

  // ── The Area partition the map draws (THR-1155) ──
  /**
   * Every hex to its Area and every Area to its hexes, projected from the graph.
   *
   * Owned here rather than in a React state or at module scope, for the two reasons
   * the encounter cache is: a module singleton carries one playthrough's geography
   * into the next, and a React state cannot be read by the engine — which is exactly
   * how the renderer came to keep a second, private partition. One owner means the
   * border layer, the labels and anything that resolves an Area cannot disagree.
   */
  areaProjection: AreaProjection | null;
  /** structuralCacheVersion at which areaProjection was last built. */
  areaProjectionBuiltAt: number;

  // ── The political map the map draws (THR-1155) ──
  /**
   * Every hex to the Realm that claims it and every Realm to its hexes, projected
   * from the `controls` edges Realms hold.
   *
   * Owned here for the Area projection's reasons, plus one of its own: unlike the Area
   * partition, this one *moves*. A won siege changes which faction holds a town, and
   * the border must follow within the tick. A React state could not be read by the
   * engine and a module singleton would carry one playthrough's borders into the next;
   * either way the map and `$realm` could disagree, which is the bug this replaces.
   */
  realmProjection: RealmProjection | null;
  /** structuralCacheVersion at which realmProjection was last built. */
  realmProjectionBuiltAt: number;
  /**
   * The faction-`controls` fingerprint the current projection was built from — the belt
   * behind the version check. A writer that moves an edge without `touchStructure`
   * leaves the version equal and this string different, which is what makes the
   * omission traceable rather than silent.
   */
  realmProjectionFingerprint: string | null;

  /**
   * The Dominion lens (THR-1750): hex → the nearest places (structure-only) and the
   * bands applied to it. Runtime-owned like the realm projection; a band is never
   * stored on a tile or a node. Built only while the lens is on.
   */
  dominionAssignment: DominionHexAssignment | null;
  dominionProjection: DominionHexProjection | null;
  /** The ledger bands the drop diff last read (null until the first read). */
  dominionPrevBands: Record<string, DominionBand> | null;
  /** Band-drop badges still on the map (§ Decided 6). */
  dominionDrops: DominionDropBadge[];
  /** The tick the drop diff last ran on — it runs once per tick. */
  dominionDropsReadAt: number;

  /**
   * The view-model seam's cache (THR-1822, `views/readView.ts`): one entry per
   * (selector, args), valid while the counter it was built at holds. Optional so a
   * hand-built runtime stays valid; `readView` creates it on first use.
   */
  viewCache?: ViewCache;

  /**
   * Which hold standings this session has announced (THR-1448): stance `controlId`
   * → the Realm node id the standing named, or `null` for a hold in the wilds.
   *
   * The standing itself is a *reading* (`holdStanding.ts`) and stores nothing; this
   * is only the ledger the `2a.55` reconciliation uses to open each standing once —
   * mint the membership, trace `position_opened`, say the chronicle line — and to
   * trace `position_closed` when a stance it announced is gone. Session-owned so a
   * saved world re-announces on its first pass (idempotent: `joinFaction` answers
   * `already_member`) rather than carrying one playthrough's ledger into the next.
   */
  holdStandings: Map<string, HoldStandingLedgerEntry>;

  // ── The binder's reverse binding index (THR-1296 §4) ──
  /**
   * nodeId → ledger positions, so the `removeNode` hook is one Map lookup rather
   * than a scan of every binding in the world.
   *
   * Session-owned for the same reason the census is: a module-scope singleton would
   * carry one playthrough's bindings into the next. The *ledger* itself is durable
   * state on `strategicState.bindings`; this is only the index over it, rebuilt
   * lazily from the ledger whenever the two disagree on length.
   */
  bindingIndex: BindingIndex;

  // ── Doom-phase curation generosity (THR-603) ──
  /**
   * Doom-phase generosity multiplier applied to the branching curator's bias,
   * recomputed once per tick in the orchestrator from
   * `CURATION_PHASE_MULTIPLIERS[getJourneyPhase(doomClock.progress)]`. Neutral (1.0)
   * until the first tick sets it. Read by `computeBranchingCuratorMultiplier`.
   */
  curationPhaseMultiplier: number;

  // ── Aftermath event sequence (THR-1447) ──
  /**
   * Monotonic sequence stamped into every aftermath-minted `TickEvent` id.
   *
   * Replaces `recentEvents.length`, which read as a uniquifier but is a *saturating*
   * quantity: `appendRecentEvent` slices to MAX_RECENT_EVENTS, so once the buffer fills
   * the suffix is the constant 100 and the id degenerates to `<prefix>_<reactionId>_<tick>`.
   * Two resolutions of one reaction on one tick then minted byte-identical ids — a
   * duplicate React key on the aftermath list, which React answers by duplicating or
   * *omitting* rows. An omitted row is an authored choice the player is never shown.
   *
   * Deliberately not reset by `resetRuntimeCaches()`, for the same reason the version
   * counters are not: monotonic within a session is the whole guarantee, and restarting
   * at 0 mid-session would re-open the collision it exists to close.
   *
   * Determinism (NFP #3) holds — the counter advances in the engine's own fixed
   * resolution order, so the same seed replays the same ids.
   */
  aftermathEventSeq: number;

  // ── Incident flight recorder (THR-1134) ──
  /**
   * Two head-indexed rings — the tick events beyond `recentEvents`' hundred, and
   * a per-tick census row — read by the incident snapshot.
   *
   * Owned here rather than at module scope (as `tickHealthMonitor` and
   * `encounterTimeline` are) per the engine-caches-per-session rule: a module
   * singleton would carry one playthrough's events into the next bundle, which
   * would mislead exactly the cold agent the snapshot serves. A fresh runtime per
   * playthrough is the reset, so no init hook and no reset call are needed.
   */
  incidentRecorder: IncidentRecorder;

  /**
   * THR-1921 — the last tick `runTick` produced on this runtime, and the graph it ran on
   * (replay detection). Written only at the end of a successful tick; `null` until the first.
   */
  lastTickRun: { tick: number; graph: WorldGraph } | null;
}

// ─── Factory ──────────────────────────────────────────────────────

/** Create a fresh runtime for a new game session. */
export function createSimulationRuntime(): SimulationRuntime {
  return {
    worldVersion: 0,
    structuralCacheVersion: 0,
    encounterCache: null,
    distanceMatrix: null,
    encounterCacheBuiltAt: -1,
    distanceMatrixBuiltAt: -1,
    encounterCacheRebuildCount: 0,
    distanceMatrixRebuildCount: 0,
    balanceTelemetry: createBalanceTelemetry({ targetVersion: BALANCE_TARGETS_VERSION }),
    balanceTelemetryVersion: 0,
    eligibilityFunnel: createEligibilityFunnelCounters(0),
    branchingFiresTotal: 0,
    failureOutcomesTotal: 0,
    failureStoryArtifactsTotal: 0,
    resolvedActionsTotal: 0,
    cleanSuccessTotal: 0,
    critSuccessTotal: 0,
    threadedBeatsTotal: 0,
    engagementLedger: createEngagementLedger(),
    foreshadowingCache: new Map(),
    threadStoryCache: new Map(),
    outcomeBandPhraseHistory: new Map(),
    meansPaysActorCache: new Map(),
    detailPageCache: new Map(),
    detailPageCacheTick: -Infinity,
    proseCache: new Map(),
    proseCacheTick: -1,
    traitRefIndex: null,
    traitRefIndexBuiltAt: -1,
    roleCensus: null,
    roleCensusBuiltAt: -1,
    areaProjection: null,
    areaProjectionBuiltAt: -1,
    realmProjection: null,
    realmProjectionBuiltAt: -1,
    realmProjectionFingerprint: null,
    dominionAssignment: null,
    dominionProjection: null,
    dominionPrevBands: null,
    dominionDrops: [],
    dominionDropsReadAt: -1,
    viewCache: createViewCache(),
    holdStandings: new Map(),
    bindingIndex: createBindingIndex(),
    curationPhaseMultiplier: 1.0,
    aftermathEventSeq: 0,
    incidentRecorder: createIncidentRecorder(),
    lastTickRun: null,
  };
}

/**
 * Reset balance telemetry to a clean state, preserving tracked agent ids.
 * Call on game reset or cycle transition where stale telemetry would mislead evaluations.
 */
export function resetBalanceTelemetry(runtime: SimulationRuntime): void {
  const trackedIds = runtime.balanceTelemetry?.trackedAgentIds ?? [];
  const meta = runtime.balanceTelemetry?.meta;
  runtime.balanceTelemetry = createBalanceTelemetry({
    seed: meta?.seed,
    mapSize: meta?.mapSize,
    targetVersion: meta?.targetVersion ?? BALANCE_TARGETS_VERSION,
  });
  // Re-register tracked agents
  if (trackedIds.length > 0 && runtime.balanceTelemetry) {
    runtime.balanceTelemetry.trackedAgentIds = trackedIds;
    for (const id of trackedIds) {
      runtime.balanceTelemetry.trackedAgentEvents.set(id, []);
    }
  }
  runtime.balanceTelemetryVersion++;
}

// ─── Touch API ────────────────────────────────────────────────────

/**
 * Mark that a world-visible mutation occurred (property edits, agent movement,
 * encounter state changes, etc.). UI selectors should depend on worldVersion.
 */
export function touchWorld(runtime: SimulationRuntime): void {
  runtime.worldVersion++;
}

/**
 * Mark that a structural mutation occurred (node/edge add/remove, locationSubtype
 * changes that affect encounter scoring). Implies touchWorld().
 * Structural caches (distance matrix, encounter cache) will lazily rebuild.
 */
export function touchStructure(runtime: SimulationRuntime): void {
  runtime.structuralCacheVersion++;
  runtime.worldVersion++;
  // Structural changes may invalidate agent encounter pools — clear foreshadowing cache.
  runtime.foreshadowingCache.clear();
}

// ─── Cache Management ─────────────────────────────────────────────

/**
 * Apply an incremental encounter-cache update without forcing a full rebuild
 * next tick. Bumps structuralCacheVersion (for UI memos and distance matrix)
 * and syncs encounterCacheBuiltAt so ensureEncounterCache reuses the cache.
 *
 * If the cache hasn't been built yet (null), the callback is skipped — the
 * lazy build path will produce a correct cache on demand.
 *
 * Fail-soft: if the callback throws, the cache is invalidated so the next
 * ensureEncounterCache triggers a full rebuild.
 */
export function applyEncounterCacheUpdate(
  runtime: SimulationRuntime,
  update: (cache: EncounterCacheManager) => void,
): void {
  const cache = runtime.encounterCache;
  // The cache is now the last full build plus an incremental change, which need not
  // equal a fresh build of the same world (THR-2277 skip below must not keep it).
  runtime.encounterCacheInputKey = undefined;
  if (cache) {
    try {
      update(cache);
    } catch (err) {
      console.warn(
        '[applyEncounterCacheUpdate] incremental update failed, falling back to full rebuild',
        err,
      );
      runtime.encounterCache = null;
      runtime.encounterCacheBuiltAt = -1;
    }
  }
  runtime.structuralCacheVersion++;
  runtime.worldVersion++;
  if (runtime.encounterCache) {
    runtime.encounterCacheBuiltAt = runtime.structuralCacheVersion;
  }
}

/**
 * Ensure the encounter cache is up-to-date. Rebuilds if structuralCacheVersion
 * has advanced since the last build.
 */
export function ensureEncounterCache(
  runtime: SimulationRuntime,
  graph: WorldGraph,
  tick: number,
  tiles: HexTile[],
): EncounterCacheManager {
  if (
    !runtime.encounterCache ||
    runtime.encounterCacheBuiltAt < runtime.structuralCacheVersion
  ) {
    const dangerMap = buildDangerMap(tiles);
    // Most structural touches come from scene outcomes (an edge between two mortals,
    // an item changing hands) and leave every place exactly as it was. The cache reads
    // only places, their sublocations and routes, the danger map and the difficulty
    // tier, so when all of those are unchanged since the last full build the rebuild
    // would produce the same cache: keep it. At seed 42 this skips most of the
    // rebuilds a long game used to pay for.
    const inputKey = encounterCacheInputKey(graph, tick, dangerMap);
    if (
      runtime.encounterCache &&
      runtime.encounterCacheInputGraph === graph &&
      runtime.encounterCacheInputKey === inputKey
    ) {
      runtime.encounterCacheBuiltAt = runtime.structuralCacheVersion;
      runtime.encounterCacheRebuildSkips = (runtime.encounterCacheRebuildSkips ?? 0) + 1;
      return runtime.encounterCache;
    }
    const reason = !runtime.encounterCache ? 'initial' : 'structural_invalidation';
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    runtime.encounterCache = new EncounterCacheManager();
    runtime.encounterCache.buildFullCache(graph, tick, dangerMap);
    runtime.encounterCacheBuiltAt = runtime.structuralCacheVersion;
    runtime.encounterCacheInputKey = inputKey;
    runtime.encounterCacheInputGraph = graph;
    runtime.encounterCacheRebuildCount++;
    const durationMs = typeof performance !== 'undefined' ? performance.now() - t0 : undefined;
    emitTrace({
      category: 'encounter_cache_rebuild',
      tick,
      agentId: undefined,
      reason,
      // Both mint shapes counted: `location` covers the canonical shape (and, since
      // THR-1183, every sublocation), `sublocation` covers legacy nodes in saved worlds.
      // A node has exactly one type, so the sum never double-counts.
      locationCount: graph.getNodesByType('location').length + graph.getNodesByType('sublocation').length,
      totalRebuildsThisSession: runtime.encounterCacheRebuildCount,
      durationMs,
      summary: `encounter cache rebuilt (${reason}), rebuild #${runtime.encounterCacheRebuildCount}`,
    });
  }
  return runtime.encounterCache;
}

/**
 * Ensure the distance matrix is up-to-date. Rebuilds if structuralCacheVersion
 * has advanced since the last build.
 *
 * THR-580: previously dark — now traces every rebuild (`distance_matrix_rebuild`,
 * timing ring) and counts them so the large-map stall's rebuild-storm hypothesis
 * is evidenceable. `tick` is threaded in solely to stamp the trace; it never feeds
 * the matrix computation, preserving determinism (NFP #3).
 */
export function ensureDistanceMatrix(
  runtime: SimulationRuntime,
  graph: WorldGraph,
  tick: number,
): DistanceMatrix {
  if (
    !runtime.distanceMatrix ||
    runtime.distanceMatrixBuiltAt < runtime.structuralCacheVersion
  ) {
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    runtime.distanceMatrix = buildDistanceMatrix(graph);
    runtime.distanceMatrixBuiltAt = runtime.structuralCacheVersion;
    runtime.distanceMatrixRebuildCount++;
    const durationMs = typeof performance !== 'undefined' ? performance.now() - t0 : undefined;
    emitTiming({
      category: 'distance_matrix_rebuild',
      tick,
      locationCount: runtime.distanceMatrix.locationCount,
      totalRebuildsThisSession: runtime.distanceMatrixRebuildCount,
      durationMs,
      summary: `distance matrix rebuilt: ${runtime.distanceMatrix.locationCount} locations in ${durationMs?.toFixed(1) ?? '?'}ms`,
    });
  }
  return runtime.distanceMatrix;
}

/**
 * Ensure the trait ref index is up-to-date. Rebuilds when structuralCacheVersion has
 * advanced, since minting a culture trait or granting a new definition adds nodes.
 *
 * Untraced by design: the floor adds no runtime tracing (the index is dev-sweep-only
 * and rebuilds are not on any per-tick path), and the trace ring is a scarce resource.
 */
export function ensureTraitRefIndex(
  runtime: SimulationRuntime,
  graph: WorldGraph,
): TraitRefIndex {
  if (!runtime.traitRefIndex || runtime.traitRefIndexBuiltAt < runtime.structuralCacheVersion) {
    runtime.traitRefIndex = buildTraitRefIndex(graph);
    runtime.traitRefIndexBuiltAt = runtime.structuralCacheVersion;
  }
  return runtime.traitRefIndex;
}

/**
 * Ensure the binder's role census is up-to-date (THR-1296 §8).
 *
 * Rebuilds when `structuralCacheVersion` has advanced — births, deaths, and mints all
 * bump it, which is exactly the set of events that can change a role's population.
 *
 * Untraced, following `ensureTraitRefIndex` rather than `ensureEncounterCache`: the
 * rebuild is an O(actors) scan with no sub-structure worth timing, and the trace ring
 * is a scarce resource. Census *contents* are inspectable via the CLI (`eval`).
 */
export function ensureRoleCensus(
  runtime: SimulationRuntime,
  graph: WorldGraph,
): RoleCensus {
  if (!runtime.roleCensus || runtime.roleCensusBuiltAt < runtime.structuralCacheVersion) {
    runtime.roleCensus = buildRoleCensus(graph);
    runtime.roleCensusBuiltAt = runtime.structuralCacheVersion;
  }
  return runtime.roleCensus;
}

/**
 * Ensure the Area partition is up to date (THR-1155).
 *
 * Rebuilds when `structuralCacheVersion` has advanced — an Area's name or its node
 * going away are structural, and the hex stamps themselves are worldgen-fixed, so a
 * per-tick rebuild would be waste.
 *
 * Fail-soft (NFP #4): a throwing build leaves the previous projection in place with
 * its `BuiltAt` unchanged, so the next structural bump retries and the map draws the
 * last good geography rather than none. The very first build failing returns an empty
 * projection — no borders, no labels, no crash.
 */
export function ensureAreaProjection(
  runtime: SimulationRuntime,
  graph: WorldGraph,
  tiles: HexTile[],
): AreaProjection {
  if (!runtime.areaProjection || runtime.areaProjectionBuiltAt < runtime.structuralCacheVersion) {
    try {
      runtime.areaProjection = buildAreaProjection(tiles, graph);
      runtime.areaProjectionBuiltAt = runtime.structuralCacheVersion;
    } catch (err) {
      console.warn('[ensureAreaProjection] build failed; keeping the last good projection', err);
      return runtime.areaProjection ?? { areas: [], hexAreaId: new Map() };
    }
  }
  return runtime.areaProjection;
}

/**
 * Ensure the political map is up to date (THR-1155).
 *
 * Two triggers, and the second is the point. **The version check** is the ordinary
 * path: a writer moved a `controls` edge, called `touchStructure`, and the next reader
 * gets a rebuilt border. **The fingerprint belt** covers the writer that forgot — it
 * compares the faction-`controls` edge set against the one the current projection was
 * built from and rebuilds on a difference even when the version matches, tracing
 * `reason: 'fingerprint'`. Without it a missed `touchStructure` would leave the map
 * quietly wrong, which is indistinguishable from the pre-THR-1155 world where the
 * border could not move at all. With it, the map is right one read late and the
 * omission is named in the trace.
 *
 * The belt is affordable because the fingerprint is the thing it guards: ~112 sorted
 * `source>target` pairs on a medium world, against a projection rebuild that walks
 * every tile against every held town. Never per tick — only when something asks.
 *
 * Fail-soft (NFP #4): a throwing build keeps the previous projection and its
 * `BuiltAt`/fingerprint, so the next structural bump retries and the map draws the last
 * good border rather than none. The very first build failing returns an empty
 * projection — no borders, no markers, no crash.
 */
export function ensureRealmProjection(
  runtime: SimulationRuntime,
  graph: WorldGraph,
  tiles: HexTile[],
  tick: number,
): RealmProjection {
  const versionStale = !runtime.realmProjection
    || runtime.realmProjectionBuiltAt < runtime.structuralCacheVersion;

  // The fingerprint is only worth taking when the version says the projection is
  // current — that is the one case where a difference means a writer skipped the bump.
  let reason: 'version' | 'fingerprint' | null = versionStale ? 'version' : null;
  let fingerprint: string | null = null;
  if (!versionStale) {
    try {
      fingerprint = fingerprintFactionControls(graph);
      if (fingerprint !== runtime.realmProjectionFingerprint) reason = 'fingerprint';
    } catch (err) {
      // A fingerprint we cannot take is not a reason to rebuild; the version check
      // still governs. Never let the belt be the thing that throws.
      console.warn('[ensureRealmProjection] fingerprint failed; version check stands', err);
    }
  }

  if (reason === null) return runtime.realmProjection!;

  try {
    const projection = buildRealmProjection(graph, tiles);
    runtime.realmProjection = projection;
    runtime.realmProjectionBuiltAt = runtime.structuralCacheVersion;
    runtime.realmProjectionFingerprint = fingerprint ?? fingerprintFactionControls(graph);

    emitTrace({
      category: 'realm_projection_rebuilt',
      tick,
      summary: `political map rebuilt (${reason}) — ${projection.realms.length} realms, ${projection.hexRealmId.size} hexes held`,
      reason,
      realms: projection.realms.length,
      claimedHexes: projection.hexRealmId.size,
      unclaimedHexes: projection.unclaimedHexes,
      structuralCacheVersion: runtime.structuralCacheVersion,
    });
    return projection;
  } catch (err) {
    console.warn('[ensureRealmProjection] build failed; keeping the last good projection', err);
    return runtime.realmProjection ?? emptyRealmProjection();
  }
}

/**
 * The Dominion lens projection (THR-1750 § E2), owned by the session.
 *
 * - The assignment (hex → the nearest places) is rebuilt when `structuralCacheVersion`
 *   moves.
 * - The bands are re-read when the lens opens (`lensOpened`), when a place's band in
 *   the ledger moved since the last build, or every `DOMINION_LENS_REFRESH_TICKS`.
 *
 * Only call this while the lens is on; the drop badge reads `updateDominionDrops`.
 * Fail-soft: a throwing build keeps the previous projection and traces `reason: 'error'`;
 * this runs after the tick, so the tick loop never sees it.
 */
export function ensureDominionProjection(
  runtime: SimulationRuntime,
  graph: WorldGraph,
  tiles: HexTile[],
  ascendantId: string,
  tick: number,
  lensOpened = false,
): DominionHexProjection {
  let reason: 'structure' | 'refresh' | 'band_change' | 'lens_opened' | null = null;
  try {
    if (!runtime.dominionAssignment || runtime.dominionAssignment.builtAtStructure < runtime.structuralCacheVersion) {
      runtime.dominionAssignment = buildDominionHexAssignment(graph, tiles, runtime.structuralCacheVersion);
      reason = 'structure';
    }
    const current = runtime.dominionProjection;
    if (reason === null) {
      if (!current || lensOpened) reason = 'lens_opened';
      else if (tick - current.builtAtTick >= DOMINION_LENS_REFRESH_TICKS || tick < current.builtAtTick) reason = 'refresh';
      else {
        const ledgerBands = readDominionLedger(graph, ascendantId).bands;
        const subset = new Map<string, DominionBand>();
        for (const id of current.placeBand.keys()) if (ledgerBands[id]) subset.set(id, ledgerBands[id]);
        if (subset.size > 0 && fingerprintPlaceBands(subset) !== current.placeBandFingerprint) reason = 'band_change';
      }
    }
    if (reason === null) return current!;

    const projection = buildDominionHexProjection(graph, ascendantId, runtime.dominionAssignment, tick);
    runtime.dominionProjection = projection;
    const edges = frontierEdges(projection);
    emitTrace({
      category: 'dominion.lens_rebuilt',
      tick,
      summary: `dominion lens rebuilt (${reason}) — ${projection.placeBand.size} places, ${edges.length} frontier edges`,
      reason,
      places: projection.placeBand.size,
      byBand: countHexBands(projection),
      frontierEdges: edges.length,
      terrainFallbackHexes: projection.terrainFallbackHexes,
    });
    return projection;
  } catch (err) {
    console.warn('[ensureDominionProjection] build failed; keeping the last good projection', err);
    emitTrace({
      category: 'dominion.lens_rebuilt',
      tick,
      summary: 'dominion lens rebuild failed; previous projection kept',
      reason: 'error',
      places: 0,
      byBand: { hostile: 0, foreign: 0, touched: 0, held: 0, sovereign: 0 },
      frontierEdges: 0,
      terrainFallbackHexes: 0,
    });
    return runtime.dominionProjection ?? emptyDominionProjection(tick, runtime.structuralCacheVersion);
  }
}

/**
 * Advance the band-drop badges (THR-1750 § Decided 6) once per tick, lens on or off —
 * the drop is news. Reads the ledger `phaseDominion` writes; never throws.
 */
export function updateDominionDrops(
  runtime: SimulationRuntime,
  graph: WorldGraph,
  ascendantId: string,
  tick: number,
  /** THR-2185: rivals are run state, not graph nodes — the drop line names them from here. */
  rivalDefinitions?: readonly { id: string; name: string }[],
): DominionDropBadge[] {
  if (runtime.dominionDropsReadAt === tick) return runtime.dominionDrops;
  // The clock went backwards (a cycle restart or a load without a reset): the badges
  // and the band diff belong to another timeline.
  if (tick < runtime.dominionDropsReadAt) {
    runtime.dominionDrops = [];
    runtime.dominionPrevBands = null;
  }
  try {
    const ledger = readDominionLedger(graph, ascendantId);
    const rivalNames = new Map((rivalDefinitions ?? []).map(r => [r.id, r.name]));
    const next = diffDominionDrops(graph, runtime.dominionPrevBands, ledger, tick, runtime.dominionDrops,
      id => rivalNames.get(id) || undefined);
    // Keep the same array when nothing changed, so the map's badge layer is not rebuilt every tick.
    const same = next.length === runtime.dominionDrops.length
      && next.every((d, i) => d.placeId === runtime.dominionDrops[i].placeId && d.untilTick === runtime.dominionDrops[i].untilTick);
    if (!same) runtime.dominionDrops = next;
    runtime.dominionPrevBands = { ...ledger.bands };
  } catch (err) {
    console.warn('[updateDominionDrops] diff failed; badges unchanged', err);
  }
  runtime.dominionDropsReadAt = tick;
  return runtime.dominionDrops;
}

/**
 * Reset all runtime caches and timelines (e.g. for cycle transitions).
 * Does NOT reset version counters — those monotonically increase within a session.
 * Does NOT reset balance telemetry — telemetry spans the full session by design.
 */
export function resetRuntimeCaches(runtime: SimulationRuntime): void {
  runtime.encounterCache = null;
  runtime.encounterCacheInputKey = undefined;
  runtime.encounterCacheInputGraph = undefined;
  // THR-2291 — a new world restarts the tick and reuses ids; last world's aims must go.
  runtime.wantAimCache = undefined;
  // THR-1750 — a new cycle restarts the tick at 0, so tick-stamped lens state goes too:
  // a badge minted late last cycle would otherwise outlive its 36 ticks by a whole cycle.
  runtime.dominionProjection = null;
  runtime.dominionDrops = [];
  runtime.dominionPrevBands = null;
  runtime.dominionDropsReadAt = -1;
  if (runtime.viewCache) clearViewCache(runtime.viewCache);
  runtime.distanceMatrix = null;
  runtime.encounterCacheBuiltAt = -1;
  runtime.distanceMatrixBuiltAt = -1;
  runtime.foreshadowingCache.clear();
  runtime.detailPageCache.clear();
  runtime.detailPageCacheTick = -Infinity;
  runtime.proseCache.clear();
  runtime.proseCacheTick = -1;
  runtime.traitRefIndex = null;
  runtime.traitRefIndexBuiltAt = -1;
  runtime.roleCensus = null;
  runtime.roleCensusBuiltAt = -1;
  runtime.areaProjection = null;
  runtime.areaProjectionBuiltAt = -1;
  runtime.realmProjection = null;
  runtime.realmProjectionBuiltAt = -1;
  runtime.realmProjectionFingerprint = null;
  runtime.holdStandings.clear();
  // The ledger survives a cache reset (it is game state); the index over it does not.
  runtime.bindingIndex = createBindingIndex();
  clearTimelines();
  clearRewardHistory();
}
