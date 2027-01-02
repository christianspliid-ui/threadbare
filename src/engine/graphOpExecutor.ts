/**
 * GraphOp Executor — applies typed graph operations to the world graph.
 * Implements fail-soft semantics: individual operation failures don't crash
 * the entire batch. All operations are traced for inspectability.
 */
import type { WorldGraph } from './graph';
import type { GraphOp, GraphOpContext, GraphOpResult, GraphOpBatchResult } from '../types/graphOp';
import { resolveRef } from '../types/graphOp';
import { validateEdgeEndpoints } from '../types/edgeSchema';
import { grantHolding } from './holdings';
import { emitTrace } from './traceBuffer';
import { hydrateToTier } from './npcGraduation';
import type { SphereName } from '../types';
import type { EssenceSource, SourceKind } from '../types/essenceSource';
import { readEssenceSource, findLatentSourcesInRange } from './essenceSources';
import { writeEssenceSource } from './essenceSourceWrite';
import { resolveLocationToHex } from './encounterAwareness';
import { presenceHex } from './godsCircle';
import { CLAIM_IN_PERSON_SANCTITY, EARNED_REACH_ENABLED } from '../data/anchors-content';
import { getFortificationModifier } from './siegeResolution';
import { markMortalDead, type MortalDeathCause } from './agentLifecycle';
import {
  executeEstablishTradeRoute,
  executeConductTrade,
  executeDisruptTradeRoute,
  executeTaxTradeRoute,
} from './tradeRouteOps';
import { FORTIFY_MULTIPLIER_BONUS, FORTIFY_MULTIPLIER_MAX } from '../types/battle';
import type { AttachmentEffect } from '../types/effects';
import { SPHERE_EFFECT_TABLE, isArtifactNode } from './ascendantPrimitives';
import { advanceAttachmentTier } from './attachmentTierAdvancement';
import { resolveCastValueDrift } from './castInfluenceDrift';
import { assignArtifactTrait, removeArtifactTrait } from './artifactTraits';
import { ARTIFACT_CURSED_TRAIT_ID } from '../data/artifact-trait-content';
import { CURSE_QUINTESSENCE_DRAIN } from '../data/ascendant-expression-constants';
import {
  deriveSourceTier,
  SANCTITY_BUILD_PER_ACTION,
  SANCTITY_DEFEND_RESTORE,
  SOURCE_DISCOVERY_RANGE_HOPS,
} from '../data/essence-sources';
import { readResources } from './resourceEconomy';
import { blessHolding, markMarketsOpened } from './godsStake';
import { getResourceClass } from '../data/resource-classes';
import type { ResourceInstance } from '../types/resource';
import {
  LOC_BLESS_HARVEST_STOCK_DELTA,
  LOC_BLIGHT_STOCK_DELTA,
  LOC_REVEAL_VEIN_QUANTITY,
  LOC_REVEAL_VEIN_BOOST,
  LOC_GUIDE_CARAVAN_VOLUME_DELTA,
  LOC_SOUR_MINE_STOCK_DELTA,
  LOC_HEALTH_DEFAULT_BASELINE,
} from '../data/location-action-constants';
import { RESOURCE_DEFINITIONS } from '../data/resource-content';
import { TRADE_ROUTE_MAX_VOLUME } from './tradeRoute';
import { applyCohesionDelta } from './groups/groupCohesion';
import {
  isCompanyNode, isGrouped, isAgentGone, getReunitableMembers, getGroupLeader,
} from './groups/groupQueries';
import { getAgentLocationId } from './graphQueries';
import { completeThreadWrite, resolveThreadWrite } from './threadingRite';
import { appendLandShock, type GodLandShockSource } from './settlementEconomy/shocks';
import { hexDistance } from '../lib/hexMath';
import {
  BLESS_COMPANY_COHESION_DELTA,
  BLESS_COMPANY_DURATION_TICKS,
  DRAW_TOGETHER_DURATION_TICKS,
  DRAW_TOGETHER_RADIUS_HEXES,
  GROUP_MIN_MEMBERS,
  REUNITE_DURATION_TICKS,
  SUNDER_COHESION_DELTA,
  SUNDER_DURATION_TICKS,
} from '../data/group-constants';

interface ExecuteOptions {
  tick?: number;
  emitTrace?: boolean;
}

let opCounter = 0;

function createDeterministicHydrationRng(seedInput: string): () => number {
  let seed = 0;
  for (let i = 0; i < seedInput.length; i++) {
    seed = (Math.imul(31, seed) + seedInput.charCodeAt(i)) | 0;
  }

  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hydrateThreadedIndividual(
  graph: WorldGraph,
  sourceId: string,
  targetId: string,
): void {
  const targetNode = graph.getNode(targetId);
  if (!targetNode || targetNode.type !== 'actor') return;
  if (targetNode.properties.actorType !== 'individual') return;
  if (targetNode.properties.spotlightTier === 'spotlight') return;

  hydrateToTier(
    graph,
    targetId,
    'spotlight',
    createDeterministicHydrationRng(`${sourceId}->${targetId}`),
  );
}

/**
 * Reset the operation counter for testing.
 * Generated node/edge IDs use this counter to stay deterministic within test runs.
 */
export function resetOpCounter(): void {
  opCounter = 0;
}

/**
 * Execute a batch of graph operations with fail-soft semantics.
 * Returns a batch result with all individual results and a flag indicating
 * whether all operations succeeded.
 *
 * @param graph The world graph to mutate
 * @param ops Array of operations to execute in sequence
 * @param ctx Execution context mapping symbolic refs to actual node IDs
 * @param options Optional tracing and tick metadata
 * @returns Batch result with per-operation success/failure and created IDs
 */
export function executeGraphOps(
  graph: WorldGraph,
  ops: GraphOp[],
  ctx: GraphOpContext,
  options: ExecuteOptions = {},
): GraphOpBatchResult {
  const results: GraphOpResult[] = [];
  const createdIds: Record<string, string> = {};

  // ── Positional created-node refs (THR-1193) ───────────────────────────────
  // A recipe that mints a node and then edges it needs to name the node it just
  // made, and six sites across `hexActionBridge` already spelled that `$created_0`
  // — but nothing resolved it. `createdIds` is keyed by the *generated* id
  // (`createdIds[id] = id`), and `resolveRef` never consulted it either way, so
  // every such edge failed `Source node not found: $created_0` and the minted node
  // was left orphaned with no edges at all. The action still reported success,
  // because a failed op inside a fail-soft batch is a per-op flag nobody read.
  //
  // Resolution rides `GraphOpContext.extras`, which `resolveRef` has always
  // checked — so this adds no new resolution surface and no new syntax, it makes
  // the existing spelling mean what its six callers already assumed. `$created_N`
  // is positional over the *node-creating* ops of this batch, 0-indexed.
  //
  // The working ctx is a copy: `ctx` belongs to the caller, and the batch must not
  // leak its created refs back into a context that outlives it.
  const workingCtx: GraphOpContext = { ...ctx, extras: { ...ctx.extras } };
  let createdNodeIndex = 0;

  for (const op of ops) {
    const result = executeSingleOp(graph, op, workingCtx, createdIds);
    if (result.success && result.createdId && op.op === 'add_node') {
      workingCtx.extras![`$created_${createdNodeIndex++}`] = result.createdId;
    }
    results.push(result);
  }

  const batchResult: GraphOpBatchResult = {
    results,
    allSucceeded: results.every((r) => r.success),
    createdIds,
  };

  if (options.emitTrace) {
    const successCount = results.filter((r) => r.success).length;
    const failCount = results.filter((r) => !r.success).length;

    emitTrace({
      tick: options.tick ?? 0,
      category: 'graph_op_execution',
      summary: `Executed ${ops.length} ops: ${successCount} succeeded, ${failCount} failed`,
      ops: results.map((r) => ({
        op: r.op.op,
        success: r.success,
        error: r.error,
        createdId: r.createdId,
      })),
    });
  }

  return batchResult;
}

/**
 * Execute a single operation with try-catch wrapper.
 * Catches both validation errors (thrown by graph) and application errors.
 */
function executeSingleOp(
  graph: WorldGraph,
  op: GraphOp,
  ctx: GraphOpContext,
  createdIds: Record<string, string>,
): GraphOpResult {
  try {
    switch (op.op) {
      case 'add_node':
        return executeAddNode(graph, op, createdIds);

      case 'remove_node':
        return executeRemoveNode(graph, op, ctx);

      case 'mark_mortal_dead':
        return executeMarkMortalDead(graph, op, ctx);

      case 'update_node':
        return executeUpdateNode(graph, op, ctx);

      case 'add_edge':
        return executeAddEdge(graph, op, ctx, createdIds);

      case 'remove_edge':
        return executeRemoveEdge(graph, op);

      case 'update_edge':
        return executeUpdateEdge(graph, op);

      case 'apply_influence':
        return executeApplyInfluence(graph, op, ctx);

      case 'set_thread_courtposition':
        return executeSetThreadCourtPosition(graph, op, ctx);

      case 'reveal_secret':
        return executeRevealSecret(graph, op, ctx);

      case 'call_in_favor':
        return executeCallInFavor(graph, op, ctx);

      case 'plant_secret':
        return executePlantSecret(graph, op, ctx);

      case 'consecrate_source':
        return executeConsecrateSource(graph, op, ctx);

      case 'sanctify_source':
        return executeSanctifySource(graph, op, ctx);

      case 'defend_source':
        return executeDefendSource(graph, op, ctx);

      case 'find_source':
        return executeFindSource(graph, op, ctx);

      case 'claim_source':
        return executeClaimSource(graph, op, ctx);

      case 'fortify_location':
        return executeFortifyLocation(graph, op, ctx);

      // THR-1188 — the four catalog trade verbs. Graph-only, so
      // `unifiedActionResolution` routes them here through `graphOnlyOps` with
      // no interception; each resolves its own location pair (see tradeRouteOps).
      case 'establish_trade_route':
        return executeEstablishTradeRoute(graph, op, ctx);

      case 'conduct_trade':
        return executeConductTrade(graph, op, ctx);

      case 'disrupt_trade_route':
        return executeDisruptTradeRoute(graph, op, ctx);

      case 'tax_trade_route':
        return executeTaxTradeRoute(graph, op, ctx);

      case 'attune_artifact':
        return executeAttuneArtifact(graph, op, ctx);

      case 'curse_artifact':
        return executeCurseArtifact(graph, op, ctx);

      case 'nullify_artifact':
        return executeNullifyArtifact(graph, op, ctx);

      case 'advance_artifact_tier':
        return executeAdvanceArtifactTier(graph, op, ctx);

      case 'scry_sublocation':
        return executeScrySublocation(graph, op, ctx);

      case 'reveal_vein':
        return withLandShock(executeRevealVein(graph, op, ctx), graph, op, ctx, 'reveal_vein');

      case 'guide_caravan':
        return executeGuideCaravan(graph, op, ctx);

      case 'sour_mine':
        return withLandShock(executeSourMine(graph, op, ctx), graph, op, ctx, 'sour_mine');
      case 'bless_harvest':
        return withLandShock(executeBlessHarvest(graph, op, ctx), graph, op, ctx, 'bless_harvest');

      case 'blight_harvest':
        return withLandShock(executeBlightHarvest(graph, op, ctx), graph, op, ctx, 'blight');

      case 'bless_holding':
        return executeBlessHolding(graph, op, ctx);

      case 'mark_markets_opened':
        return executeMarkMarketsOpened(graph, op, ctx);

      case 'bless_company':
        return executeBlessCompany(graph, op, ctx);

      case 'draw_together':
        return executeDrawTogether(graph, op, ctx);

      case 'reunite_company':
        return executeReuniteCompany(graph, op, ctx);

      case 'sunder_company':
        return executeSunderCompany(graph, op, ctx);

      // THR-773 `quintessence_restore` is deliberately NOT a case here. Unlike
      // fortify/attune/scry (graph+ctx only), it must also append the mortal's
      // `recent_event` receipt — "whose fire is in them now" — which needs the
      // full GameState. It therefore rides the resolution-intercept path in
      // `unifiedActionResolution` alongside `plant_trap` and `reveal_secret`,
      // and is filtered out of `graphOnlyOps` there. Reaching this default would
      // mean that filter regressed.

      default:
        return {
          op,
          success: false,
          error: `Unknown op type: ${(op as any).op}`,
        };
    }
  } catch (err) {
    return {
      op,
      success: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Add a new node to the graph.
 * Generated node IDs use a module-level counter to ensure uniqueness.
 */
function executeAddNode(
  graph: WorldGraph,
  op: GraphOp,
  createdIds: Record<string, string>,
): GraphOpResult {
  if (!op.nodeType) {
    return {
      op,
      success: false,
      error: 'add_node requires nodeType',
    };
  }

  const id = `gen_${op.nodeType}_${++opCounter}`;
  graph.addNode({
    id,
    type: op.nodeType,
    name: op.nodeName ?? id,
    properties: op.properties ?? {},
  });

  createdIds[id] = id;

  return {
    op,
    success: true,
    createdId: id,
  };
}

/**
 * Remove a node from the graph (and all its connected edges).
 */
function executeRemoveNode(graph: WorldGraph, op: GraphOp, ctx: GraphOpContext): GraphOpResult {
  if (!op.nodeId) {
    return {
      op,
      success: false,
      error: 'remove_node requires nodeId',
    };
  }

  const nodeId = resolveRef(op.nodeId, ctx);
  const node = graph.getNode(nodeId);

  if (!node) {
    return {
      op,
      success: false,
      error: `Node not found: ${nodeId}`,
    };
  }

  graph.removeNode(nodeId);

  return {
    op,
    success: true,
  };
}

/**
 * Kill a mortal and leave the body (THR-1430).
 *
 * The card-level counterpart of `remove_node` for a target who is a *person*. It goes
 * through `markMortalDead` in `retain`, so a commissioned killing honours the ward and
 * the Aspect echo and leaves a `deceased` node the chronicle can still name and the
 * grievance lane can still avenge.
 *
 * A warded target is `success: true` with nothing written: the god paid, the killer
 * went, and something older refused it. That is an outcome of the card, not a failure
 * of the op.
 */
function executeMarkMortalDead(graph: WorldGraph, op: GraphOp, ctx: GraphOpContext): GraphOpResult {
  if (!op.nodeId) {
    return { op, success: false, error: 'mark_mortal_dead requires nodeId' };
  }

  const nodeId = resolveRef(op.nodeId, ctx);
  if (!graph.getNode(nodeId)) {
    return { op, success: false, error: `Node not found: ${nodeId}` };
  }

  const cause = typeof op.changes?.cause === 'string'
    ? (op.changes.cause as MortalDeathCause)
    : 'commission';

  const result = markMortalDead(
    graph,
    nodeId,
    ctx.tick ?? 0,
    { cause, byActorId: ctx.actorId, mode: 'retain' },
    undefined,
    ctx.overrideCtx,
  );

  if (result.outcome === 'not_a_mortal') {
    return { op, success: false, error: `Not a living mortal: ${nodeId}` };
  }

  return { op, success: true };
}

/**
 * Update a node's properties.
 * Uses either 'changes' or 'properties' field (changes takes precedence).
 */
function executeUpdateNode(graph: WorldGraph, op: GraphOp, ctx: GraphOpContext): GraphOpResult {
  if (!op.nodeId) {
    return {
      op,
      success: false,
      error: 'update_node requires nodeId',
    };
  }

  const nodeId = resolveRef(op.nodeId, ctx);
  const node = graph.getNode(nodeId);

  if (!node) {
    return {
      op,
      success: false,
      error: `Node not found: ${nodeId}`,
    };
  }

  const updates = op.changes ?? op.properties;
  if (updates) {
    graph.updateNode(nodeId, { properties: applyNodeChanges(node.properties, updates) });
  }

  return {
    op,
    success: true,
  };
}

/**
 * A relative change authored as an object — `{ delta: -25 }` (THR-1456).
 *
 * Returns the numeric delta, or `null` when `value` is not this shape. `null` means
 * "not a relative change", not "a broken one": a broken one is caught by
 * `isMisshapenNumericChange` below so it can be reported rather than written.
 */
function asRelativeDeltaObject(value: unknown): number | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const keys = Object.keys(value as Record<string, unknown>);
  if (keys.length !== 1 || keys[0] !== 'delta') return null;
  const delta = (value as { delta: unknown }).delta;
  return typeof delta === 'number' && !isNaN(delta) ? delta : null;
}

/**
 * Is this write about to drop a non-numeric value onto a numeric property?
 *
 * Deliberately narrow. Object-valued properties are legitimate elsewhere, so warning on
 * every object replacement would be noise; what is never wanted is an object landing on
 * a key the readers treat as a number, or a `delta`-keyed object whose delta is not one.
 */
function isMisshapenNumericChange(previous: unknown, value: unknown): boolean {
  if (typeof value !== 'object' || value === null) return false;
  if (Array.isArray(value)) return typeof previous === 'number';
  if ('delta' in (value as Record<string, unknown>)) return true;
  return typeof previous === 'number';
}

/**
 * Apply a changes object to existing node properties.
 *
 * Supports relative changes in two spellings, both added to the current value:
 *   - a **string** prefixed '+' or '-' — `{ unrest: '+20' }`, `{ magicalSaturation: '+0.15' }`
 *   - a **`{ delta: n }` object** — `{ prosperity: { delta: -25 } }` (THR-1456)
 * All other values are direct replacements (existing behavior).
 *
 * The object spelling is the one `monster-encounter-content.ts` has always authored, and
 * until THR-1456 it fell through to the replacement branch — so a horde raid wrote the
 * literal `{ delta: -25 }` into `properties.prosperity`. Every guarded reader then saw
 * that settlement's prosperity as `0` (a devastating raid and a merely severe one became
 * indistinguishable, and the settlement could never recover), and the one unguarded
 * reader crashed the tick loop. Teaching the executor the shape is the additive
 * direction (NFP #6) over rewriting the content, and it restores what the constants
 * already declared the raid should do.
 *
 * Fail-soft (NFP #4): a change that parses as NaN is skipped, and a mis-shaped value is
 * written but reported. Both paths warn — before THR-1456 only the string path did,
 * which is why the object corruption sat on `main` silently.
 */
/**
 * THR-2090 review gate: a relative change to a property no writer seeds starts from the
 * value its readers already assume when it is absent, not 0. `populationHealth` is never
 * seeded at worldgen and every reader treats absent as LOC_HEALTH_DEFAULT_BASELINE, so a
 * `'+10'` on a fresh town used to write 10 — the healing card made the town sick.
 */
export const RELATIVE_CHANGE_ABSENT_DEFAULTS: Readonly<Record<string, number>> = {
  populationHealth: LOC_HEALTH_DEFAULT_BASELINE,
};

function relativeBase(current: unknown, key: string): number {
  if (typeof current === 'number') return current;
  return RELATIVE_CHANGE_ABSENT_DEFAULTS[key] ?? 0;
}

function applyNodeChanges(
  current: Record<string, unknown>,
  changes: Record<string, unknown>,
): Record<string, unknown> {
  const result = { ...current };
  for (const [key, value] of Object.entries(changes)) {
    if (typeof value === 'string' && (value.startsWith('+') || value.startsWith('-'))) {
      const delta = parseFloat(value);
      if (isNaN(delta)) {
        console.warn(`[graphOpExecutor] applyNodeChanges: non-numeric relative change "${value}" for key "${key}" — skipped`);
        continue;
      }
      const prev = relativeBase(result[key], key);
      result[key] = prev + delta;
      continue;
    }

    const objectDelta = asRelativeDeltaObject(value);
    if (objectDelta !== null) {
      // Same `prev` rule as the string branch: a non-number current value counts as 0
      // (or its RELATIVE_CHANGE_ABSENT_DEFAULTS baseline).
      // The original number is unrecoverable once corrupted, but the corruption does not
      // survive the next delta that touches the key.
      const prev = relativeBase(result[key], key);
      result[key] = prev + objectDelta;
      continue;
    }

    if (isMisshapenNumericChange(result[key], value)) {
      console.warn(`[graphOpExecutor] applyNodeChanges: non-numeric change ${JSON.stringify(value)} for numeric key "${key}" — written verbatim; author it as { delta: n } or a '+n'/'-n' string`);
    }
    result[key] = value;
  }
  return result;
}

/**
 * Add a new edge to the graph.
 * Source and target node IDs are resolved from context.
 * Throws if either source or target node doesn't exist (caught by wrapper).
 */
function executeAddEdge(
  graph: WorldGraph,
  op: GraphOp,
  ctx: GraphOpContext,
  createdIds: Record<string, string>,
): GraphOpResult {
  if (!op.edgeType || !op.source || !op.target) {
    return {
      op,
      success: false,
      error: 'add_edge requires edgeType, source, and target',
    };
  }

  const source = resolveRef(op.source, ctx);
  const target = resolveRef(op.target, ctx);

  // ── Schema chokepoint (THR-1177) ──────────────────────────────────────────
  // This is one of the two generic paths by which *any* edge family reaches the graph,
  // and until now it checked nothing: `op.source`/`op.target` come out of sentinel
  // resolution, and a cast default can bind ambient scenery, so a content-authored
  // `add_edge` could edge a location into a family every consumer reads as person-shaped
  // (the THR-1175 favour defect). Validating here closes that route for every family at
  // once. Refuse fail-soft — return the op's failure shape, never throw (NFP #4).
  const sourceNode = graph.getNode(source);
  const targetNode = graph.getNode(target);
  const violation = validateEdgeEndpoints(op.edgeType, sourceNode?.type, targetNode?.type);
  if (violation) {
    emitTrace({
      category: 'edge_schema_refused',
      tick: ctx.tick ?? 0,
      summary: `Refused ${op.edgeType} edge: ${violation.message}`,
      edgeType: op.edgeType,
      chokepoint: 'graph_op_add_edge',
      reason: violation.reason,
      sourceId: source,
      targetId: target,
      sourceNodeType: sourceNode?.type,
      targetNodeType: targetNode?.type,
    });
    return { op, success: false, error: violation.message };
  }

  // Thread source guard (THR-1177): every `thread` consumer assumes the source is the
  // ascendant reaching down — the schema's `actor` row is too wide to say so, since
  // mortals are actors too. A thread from a mortal source would be read as divine
  // attention by everything downstream.
  if (op.edgeType === 'thread' && sourceNode?.properties?.actorType !== 'ascendant') {
    const actual = String(sourceNode?.properties?.actorType ?? 'unknown');
    emitTrace({
      category: 'edge_schema_refused',
      tick: ctx.tick ?? 0,
      summary: `Refused thread edge: source must be the ascendant, got actorType "${actual}"`,
      edgeType: 'thread',
      chokepoint: 'graph_op_add_edge',
      reason: 'source_type',
      sourceId: source,
      targetId: target,
      sourceNodeType: sourceNode?.type,
      targetNodeType: targetNode?.type,
    });
    return {
      op,
      success: false,
      error: `Edge "thread" source must be the ascendant, got actorType "${actual}"`,
    };
  }

  // Dedup guard: a given ascendant may only hold one thread edge to any target.
  // If a thread already exists from source → target, fail rather than create a duplicate.
  if (op.edgeType === 'thread') {
    const existing = graph.getOutgoingEdges(source, 'thread');
    const duplicate = existing.find(e => e.target === target);
    if (duplicate) {
      return {
        op,
        success: false,
        error: `Thread edge already exists from ${source} to ${target} (edge ${duplicate.id})`,
      };
    }
  }

  // ── Ownership routes through the single writer (THR-1297) ─────────────────
  //
  // Two authored templates (`conquer`, `establish_network`) mint ownership through
  // this generic path. A raw `addEdge` here would write an `owns` edge with an empty
  // property bag — violating its own `requiredProperties` — and, worse, no
  // bearer-side face, so the character sheet would never show a place the agent had
  // just taken. Routing to `grantHolding` keeps the "one module writes all three
  // objects" doctrine true even for content-authored ownership, which is the half
  // that made `controls` drift into five property shapes across eight writers.
  //
  // `via: 'conquest'` — the two templates that reach here both take a place by force.
  if (op.edgeType === 'owns') {
    const result = grantHolding(graph, source, target, { tick: ctx.tick ?? 0 }, 'conquest');
    if (!result.success) {
      return { op, success: false, error: result.error ?? 'grant_holding_failed' };
    }
    if (result.edgeId) createdIds[result.edgeId] = result.edgeId;
    return { op, success: true, createdId: result.edgeId };
  }

  const id = `edge_${op.edgeType}_${++opCounter}`;

  // ── The threading rite (THR-1644 S1) ──────────────────────────────────────
  // A thread from the god to a mortal is a rite-bearing thread: D3 resolves its
  // court position here (the first mortal threaded becomes The First), the real
  // tick replaces the template's hard-coded `establishedTick: 0`, and after the
  // write the thread is counted and a pending-rite marker left for the
  // orchestrator's rite drain. `null` = not rite-bearing (a place, an artifact,
  // the god's own herald) → the template's properties are written untouched.
  const tick = ctx.tick ?? 0;
  const riteWrite = op.edgeType === 'thread'
    ? resolveThreadWrite(graph, source, target, { ...(op.properties ?? {}) }, tick)
    : null;

  graph.addEdge({
    id,
    source,
    target,
    type: op.edgeType,
    properties: riteWrite ? riteWrite.properties : (op.properties ?? {}),
  });

  if (op.edgeType === 'thread') {
    hydrateThreadedIndividual(graph, source, target);
    if (riteWrite) completeThreadWrite(graph, id, source, target, riteWrite, tick);
  }

  createdIds[id] = id;

  return {
    op,
    success: true,
    createdId: id,
  };
}

/**
 * Remove an edge from the graph.
 * Gracefully succeeds even if the edge doesn't exist (fail-soft for idempotency).
 */
function executeRemoveEdge(graph: WorldGraph, op: GraphOp): GraphOpResult {
  if (!op.edgeId) {
    return {
      op,
      success: false,
      error: 'remove_edge requires edgeId',
    };
  }

  graph.removeEdge(op.edgeId);

  return {
    op,
    success: true,
  };
}

/**
 * Update an edge's properties.
 */
function executeUpdateEdge(graph: WorldGraph, op: GraphOp): GraphOpResult {
  if (!op.edgeId) {
    return {
      op,
      success: false,
      error: 'update_edge requires edgeId',
    };
  }

  const edge = graph.getEdge(op.edgeId);
  if (!edge) {
    return {
      op,
      success: false,
      error: `Edge not found: ${op.edgeId}`,
    };
  }

  const updates = op.changes ?? op.properties;
  if (updates) {
    graph.updateEdge(op.edgeId, { properties: updates });
  }

  return {
    op,
    success: true,
  };
}

/**
 * Apply a decaying divine influence entry to a target actor node.
 * Appends to any existing divineInfluences without replacing them.
 * Fail-soft: returns error result if target node doesn't exist.
 */
function executeApplyInfluence(
  graph: WorldGraph,
  op: GraphOp,
  ctx: GraphOpContext,
): GraphOpResult {
  if (!op.influence) {
    return { op, success: false, error: 'apply_influence op missing influence payload' };
  }

  const targetId = resolveRef(op.target ?? '$target', ctx);
  const node = graph.getNode(targetId);
  if (!node) {
    return { op, success: false, error: `Target node ${targetId} not found` };
  }

  // THR-1651: a drift rule resolves against the caster and target now, and the
  // rule itself is not stored — the entry carries only the resolved drift.
  const { valueDriftRule, ...payload } = op.influence;
  let valueDrifts = payload.valueDrifts;
  if (valueDriftRule) {
    const casterId = resolveRef(op.source ?? '$actor', ctx);
    const resolved = resolveCastValueDrift(graph, casterId, targetId, valueDriftRule);
    if (resolved.outcome !== 'drift' || !resolved.pair) {
      // Nothing to hold: write no entry, so nothing shows on the mortal that is
      // not really there (Law 56). The op still succeeds — the cast landed.
      emitTrace({
        tick: ctx.tick ?? 0,
        category: 'influence.no_lean',
        agentId: targetId,
        interventionType: payload.interventionType,
        casterId,
        targetId,
        valuePair: resolved.pair,
        reason: resolved.outcome === 'no_reach' ? 'no_reach' : 'no_lean',
        summary: `influence: ${payload.interventionType} on ${node.name ?? targetId} found nothing to hold (${resolved.outcome}${resolved.pair ? `, ${resolved.pair}` : ''})`,
      });
      return { op, success: true };
    }
    valueDrifts = { ...(valueDrifts ?? {}), [resolved.pair]: resolved.drift };
    emitTrace({
      tick: ctx.tick ?? 0,
      category: 'influence.applied',
      agentId: targetId,
      interventionType: payload.interventionType,
      casterId,
      targetId,
      valuePair: resolved.pair,
      drift: resolved.drift,
      durationTicks: payload.maxDuration,
      summary: `influence: ${payload.interventionType} drifts ${node.name ?? targetId} ${resolved.drift >= 0 ? '+' : ''}${resolved.drift} on ${resolved.pair} (lean ${resolved.lean.toFixed(2)}, ${payload.maxDuration} ticks)`,
    });
  }

  const existing: unknown[] = (node.properties?.divineInfluences as unknown[]) ?? [];
  const entry = {
    id: `influence-${++opCounter}`,
    ...payload,
    ...(valueDrifts ? { valueDrifts } : {}),
    tickApplied: ctx.tick ?? 0,
  };

  graph.updateNode(targetId, {
    properties: { divineInfluences: [...existing, entry] },
  });

  return { op, success: true };
}

/**
 * Set the courtPosition on the thread edge between actor and target.
 * Used by dormant/reactivate thread actions.
 *
 * Requires: op.source (actor, defaults to $actor) + op.target (agent, defaults to $target)
 *           op.changes.courtPosition — the new court position value (or null to clear)
 */
function executeSetThreadCourtPosition(
  graph: WorldGraph,
  op: GraphOp,
  ctx: GraphOpContext,
): GraphOpResult {
  const actorId  = resolveRef(op.source ?? '$actor',  ctx);
  const targetId = resolveRef(op.target ?? '$target', ctx);

  const threadEdges = graph.getIncomingEdges(targetId, 'thread');
  const edge = threadEdges.find(e => e.source === actorId);
  if (!edge) {
    return { op, success: false, error: `No thread edge from ${actorId} to ${targetId}` };
  }

  const courtPosition = (op.changes ?? op.properties)?.courtPosition ?? null;
  graph.updateEdge(edge.id, { properties: { courtPosition } });

  return { op, success: true };
}

// ─── THR-30: Secrets & Favors divine ops ─────────────────────────────────────

function executeRevealSecret(
  graph: WorldGraph,
  op: GraphOp,
  ctx: GraphOpContext,
): GraphOpResult {
  const actorId  = resolveRef(op.source ?? '$actor',  ctx);
  const targetId = resolveRef(op.target ?? '$target', ctx);

  // Reveal the best (highest magnitude) unrevealed secret the actor holds about the target
  const secretEdges = graph.getOutgoingEdges(actorId, 'knows_secret_of')
    .filter(e => e.target === targetId && !(e.properties.revealed as boolean));

  if (secretEdges.length === 0) {
    return { op, success: false, error: `No unrevealed secrets about ${targetId}` };
  }

  const best = secretEdges.reduce((a, b) =>
    ((b.properties.magnitude as number) ?? 0) > ((a.properties.magnitude as number) ?? 0) ? b : a
  );

  graph.updateEdge(best.id, { properties: { ...best.properties, revealed: true } });
  return { op, success: true, createdId: best.id };
}

function executeCallInFavor(
  graph: WorldGraph,
  op: GraphOp,
  ctx: GraphOpContext,
): GraphOpResult {
  const actorId  = resolveRef(op.source ?? '$actor',  ctx);
  const targetId = resolveRef(op.target ?? '$target', ctx);

  // Redeem the target's best unredeemed/unbroken owes_favor edge directed TO the actor
  const favorEdges = graph.getOutgoingEdges(targetId, 'owes_favor')
    .filter(e =>
      e.target === actorId &&
      !(e.properties.redeemed as boolean) &&
      !(e.properties.broken as boolean)
    );

  if (favorEdges.length === 0) {
    return { op, success: false, error: `No redeemable favors owed by ${targetId}` };
  }

  const best = favorEdges.reduce((a, b) =>
    ((b.properties.magnitude as number) ?? 0) > ((a.properties.magnitude as number) ?? 0) ? b : a
  );

  graph.updateEdge(best.id, { properties: { ...best.properties, redeemed: true } });
  return { op, success: true, createdId: best.id };
}

function executePlantSecret(
  graph: WorldGraph,
  op: GraphOp,
  ctx: GraphOpContext,
): GraphOpResult {
  const actorId  = resolveRef(op.source ?? '$actor',  ctx);
  const targetId = resolveRef(op.target ?? '$target', ctx);
  const tick = ctx.tick ?? 0;

  const magnitude = (op.properties?.magnitude as number) ?? 0.45;
  const secretType = (op.properties?.secretType as string) ?? 'hidden_weakness';
  const detail = (op.properties?.detail as string) ?? `A fabricated secret about ${targetId}.`;

  const edgeId = `secret_divine_${actorId}_${targetId}_${tick}`;
  try {
    graph.addEdge({
      id: edgeId,
      type: 'knows_secret_of',
      source: actorId,
      target: targetId,
      properties: {
        secretType,
        magnitude,
        discoveredTick: tick,
        source: 'divine_revelation',
        revealed: false,
        detail,
        planted: true,
      },
    });
    return { op, success: true, createdId: edgeId };
  } catch (err) {
    return { op, success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

// ─── THR-611 Essence-source ops (Divine Economy — Build / Defend loop) ────────
//
// These three ops mutate the `essenceSource` property bag on a host node the
// player acts on. They need only the graph + `GraphOpContext` (actor / target /
// tick), never full GameState, so they live here as graph-executor cases (the
// resolution split routes them through `graphOnlyOps` → executeGraphOps). Tier
// derivation is centralized in `data/essence-sources.ts` — the ops never hardcode
// a tier. Per the Slice-1 precedent (`phaseEssenceSources`), these do not call
// `touchWorld()`: the source tick phase re-derives tiers and income every tick and
// `worldVersion` bumps per tick during play, so UI reflects the change within one
// tick (an accepted, documented 1-tick lag). All three are fail-soft (NFP #4).

const SOURCE_KINDS: readonly SourceKind[] = [
  'placeOfPower',
  'shrine',
  'faithfulCommunity',
  'relic',
  'rite',
];

/** Read the acting ascendant's primary sphere (for untyped-source consecration). */
function readActorPrimarySphere(
  graph: WorldGraph,
  actorId: string,
): SphereName | undefined {
  const actor = graph.getNode(actorId);
  const alignment = actor?.properties?.sphereAlignment as
    | { primary?: SphereName }
    | undefined;
  return alignment?.primary;
}

/**
 * Consecrate the target host into a **typed** essence source (Build / Create leg).
 * Assigns a `sphereAffinity` (op-specified, else the ascendant's primary sphere)
 * so its income routes to that sphere, marks it discovered, and ensures a
 * `controls` edge so the income actually flows. Idempotent: re-consecrating an
 * already-typed source is a no-op success. A migrated, untyped place of power is
 * upgraded in place (sanctity / contested / desecrated state preserved).
 */
/**
 * Whether the god stands on the place's own hex as the claim lands. Only the player-god
 * has a presence, so a faithful town's own gift never counts.
 */
function claimedInPerson(graph: WorldGraph, actorId: string, hostId: string): boolean {
  if (!EARNED_REACH_ENABLED || CLAIM_IN_PERSON_SANCTITY <= 0) return false;
  const here = presenceHex(graph, actorId);
  const at = resolveLocationToHex(graph, hostId);
  return !!here && !!at && here.col === at.col && here.row === at.row;
}

/** A place claimed in person starts one tending on: the reason left to walk there (2027-01-02). */
function startTended(graph: WorldGraph, hostId: string): void {
  const host = graph.getNode(hostId);
  const src = readEssenceSource(host?.properties);
  if (!host || !src || (src.sanctity ?? 0) >= CLAIM_IN_PERSON_SANCTITY) return;
  graph.updateNode(hostId, { properties: { ...host.properties, essenceSource: { ...src, sanctity: CLAIM_IN_PERSON_SANCTITY, claimedInPerson: true } } });
}

function executeConsecrateSource(
  graph: WorldGraph,
  op: GraphOp,
  ctx: GraphOpContext,
): GraphOpResult {
  const targetId = resolveRef(op.nodeId ?? op.target ?? '$target', ctx);
  const host = graph.getNode(targetId);
  if (!host) return { op, success: false, error: `consecrate_source: host ${targetId} not found` };

  const existing = readEssenceSource(host.properties);
  // Already a typed source → idempotent success (don't clobber built sanctity).
  if (existing?.sphereAffinity) return { op, success: true };

  const sphere = (op.sourceSphere as SphereName | undefined)
    ?? readActorPrimarySphere(graph, ctx.actorId);
  if (!sphere) {
    return { op, success: false, error: 'consecrate_source: no sphere (op.sourceSphere absent and actor has no primary sphere alignment)' };
  }

  const kind: SourceKind = (SOURCE_KINDS as readonly string[]).includes(op.sourceKind ?? '')
    ? (op.sourceKind as SourceKind)
    : 'shrine';

  // THR-1935: the write itself is the shared helper, so the prayer phase can write a
  // faithful town's source without a cast. Same bag, same `controls` edge.
  const res = writeEssenceSource(graph, {
    hostId: targetId,
    actorId: ctx.actorId,
    sphere,
    kind,
    tick: ctx.tick,
    nextControlsEdgeId: () => `edge_controls_${++opCounter}`,
  });
  if (claimedInPerson(graph, ctx.actorId, targetId)) startTended(graph, targetId);
  if (!res.success) return { op, success: false, error: `consecrate_source: ${res.error}` };
  return { op, success: true, createdId: res.createdId };
}

/**
 * Raise a typed source's sanctity toward flowering (Build leg). Requires a
 * pre-consecrated (typed) source — sanctifying an untyped host does nothing for
 * income, so it fail-softs with guidance to consecrate first. Re-derives the tier.
 */
function executeSanctifySource(
  graph: WorldGraph,
  op: GraphOp,
  ctx: GraphOpContext,
): GraphOpResult {
  const targetId = resolveRef(op.nodeId ?? op.target ?? '$target', ctx);
  const host = graph.getNode(targetId);
  const src = readEssenceSource(host?.properties);
  if (!host || !src) return { op, success: false, error: `sanctify_source: no essence source on ${targetId}` };
  if (!src.sphereAffinity) return { op, success: false, error: 'sanctify_source: source is untyped — consecrate it first' };
  // THR-1935: only bread moves a town's faith — Sanctify cannot touch a faithful town.
  if (src.kind === 'faithfulCommunity') return { op, success: false, error: "sanctify_source: a faithful town's faith moves only with its bread" };

  const sanctity = Math.min(1, src.sanctity + SANCTITY_BUILD_PER_ACTION);
  const tier = deriveSourceTier(sanctity, { contested: !!src.contestedBy, desecrated: !!src.desecrated });
  graph.updateNode(host.id, {
    properties: { ...host.properties, essenceSource: { ...src, sanctity, tier } },
  });
  return { op, success: true };
}

/**
 * Defend / ward a source (Defend leg): clear `contestedBy` and `desecrated`, and
 * restore a chunk of sanctity, then re-derive the (now uncontested) tier. Works
 * whether or not the source was under attack — reinforcing an unthreatened source
 * is a harmless sanctity top-up.
 */
function executeDefendSource(
  graph: WorldGraph,
  op: GraphOp,
  ctx: GraphOpContext,
): GraphOpResult {
  const targetId = resolveRef(op.nodeId ?? op.target ?? '$target', ctx);
  const host = graph.getNode(targetId);
  const src = readEssenceSource(host?.properties);
  if (!host || !src) return { op, success: false, error: `defend_source: no essence source on ${targetId}` };

  const sanctity = Math.min(1, src.sanctity + SANCTITY_DEFEND_RESTORE);
  const restored: EssenceSource = {
    ...src,
    sanctity,
    contestedBy: undefined,
    desecrated: false,
    tier: deriveSourceTier(sanctity, { contested: false, desecrated: false }),
  };
  graph.updateNode(host.id, { properties: { ...host.properties, essenceSource: restored } });
  return { op, success: true };
}

/**
 * Find (reveal) latent essence sources near the target (Find leg, THR-611 Slice 4).
 * Resolves the target location to a hex, reveals every latent (undiscovered)
 * source within `op.discoveryRangeHops ?? SOURCE_DISCOVERY_RANGE_HOPS` hexes by
 * stamping `discoveredBy = actorId`. Fail-soft: an unplaceable target or an empty
 * neighbourhood is a no-op success (a Find that reveals nothing is not a failure).
 * `createdIds` is unused; the revealed count rides in the (no-op) result.
 */
function executeFindSource(
  graph: WorldGraph,
  op: GraphOp,
  ctx: GraphOpContext,
): GraphOpResult {
  const targetId = resolveRef(op.nodeId ?? op.target ?? '$target', ctx);
  const center = resolveLocationToHex(graph, targetId);
  if (!center) return { op, success: true }; // unplaceable target → nothing to scan

  const range = typeof op.discoveryRangeHops === 'number'
    ? op.discoveryRangeHops
    : SOURCE_DISCOVERY_RANGE_HOPS;

  const latent = findLatentSourcesInRange(graph, center, range);
  for (const locId of latent) {
    const host = graph.getNode(locId);
    const src = readEssenceSource(host?.properties);
    if (!host || !src) continue;
    graph.updateNode(host.id, {
      properties: { ...host.properties, essenceSource: { ...src, discoveredBy: ctx.actorId } },
    });
  }
  return { op, success: true };
}

/**
 * Claim a discovered source (Claim leg, THR-611 Slice 4): establish the
 * `controls` edge actor→host so the source's typed income begins flowing.
 * Requires an already-**discovered** source (you cannot claim what you have not
 * found — the Find→Claim prerequisite). Fail-soft: no bag → error; undiscovered
 * → error; already-controlled → idempotent success.
 */
function executeClaimSource(
  graph: WorldGraph,
  op: GraphOp,
  ctx: GraphOpContext,
): GraphOpResult {
  const targetId = resolveRef(op.nodeId ?? op.target ?? '$target', ctx);
  const host = graph.getNode(targetId);
  const src = readEssenceSource(host?.properties);
  if (!host || !src) return { op, success: false, error: `claim_source: no essence source on ${targetId}` };
  if (!src.discoveredBy) return { op, success: false, error: 'claim_source: source not yet discovered — Find it first' };

  // THR-1297: `owns` counts as already-claimed here too — see the guard in
  // `executeConsecrateSource` for why a node held under one name must not be
  // re-claimed under the other.
  const alreadyControls = graph
    .getOutgoingEdges(ctx.actorId, 'controls')
    .some((e) => e.target === targetId)
    || graph.getOutgoingEdges(ctx.actorId, 'owns').some((e) => e.target === targetId);
  if (alreadyControls) return { op, success: true }; // idempotent

  const createdId = `edge_controls_${++opCounter}`;
  graph.addEdge({ id: createdId, source: ctx.actorId, target: targetId, type: 'controls', properties: {} });
  if (claimedInPerson(graph, ctx.actorId, targetId)) startTended(graph, targetId);
  return { op, success: true, createdId };
}

// ─── THR-605 Slice 1: fortify_location ───────────────────────────────────────
//
// Raise the target location's `fortificationMultiplier` property by
// `FORTIFY_MULTIPLIER_BONUS`, clamped to `FORTIFY_MULTIPLIER_MAX`. The property
// is read by `siegeResolution.ts` (initial-momentum calc + breach path), which
// falls back to the subtype base `getFortificationModifier(...)` when unset — so
// the first fortify seeds the base before bumping it. Needs only graph + ctx, so
// it lives here as a graph-executor case (auto-routed via `graphOnlyOps`), like
// the THR-611 essence-source ops. A relative `update_node` change could add but
// not cap; the clamp is why this is a composed op. Fail-soft: missing location →
// error result (fail-soft success at the action layer).

/**
 * Fortify a location: bump its `fortificationMultiplier` toward the grand-fortress
 * cap. Seeds from the subtype base on the first cast, then adds one wall tier per
 * cast up to `FORTIFY_MULTIPLIER_MAX`. Consumed by `siegeResolution.ts`.
 */
function executeFortifyLocation(
  graph: WorldGraph,
  op: GraphOp,
  ctx: GraphOpContext,
): GraphOpResult {
  const targetId = resolveRef(op.nodeId ?? op.target ?? '$target', ctx);
  const location = graph.getNode(targetId);
  if (!location) return { op, success: false, error: `fortify_location: location ${targetId} not found` };

  const subtype = location.properties.locationSubtype as string | undefined;
  const current = typeof location.properties.fortificationMultiplier === 'number'
    ? (location.properties.fortificationMultiplier as number)
    : getFortificationModifier(subtype);

  const fortified = Math.min(FORTIFY_MULTIPLIER_MAX, current + FORTIFY_MULTIPLIER_BONUS);
  graph.updateNode(location.id, {
    properties: { ...location.properties, fortificationMultiplier: fortified },
  });
  return { op, success: true };
}

// ─── THR-605 Slice 2: artifact trio (attune / curse / nullify) ───────────────
//
// All three write the same `properties.effects: AttachmentEffect[]` array that
// `collectAttachmentEffects` (effectWalker.ts) reads off any possessed/bonded
// artifact — so each is genuinely consumed, no new consumer subsystem. They need
// only graph + ctx (the acting ascendant is `ctx.actorId`, resolved from
// `graphOnlyOps`), so they live here as graph-executor cases like fortify and the
// THR-611 essence ops. Attune reads the ascendant's primary sphere via the local
// `readActorPrimarySphere` helper. All fail-soft: a missing/non-artifact target
// returns an error result (fail-soft success at the action layer, per NFP #4).

/**
 * Attune an artifact to the ascendant's primary sphere. Appends the sphere's
 * canonical positive `AttachmentEffect` (`SPHERE_EFFECT_TABLE[sphere][0]` — the
 * deterministic, RNG-free counterpart to imbue's seeded pick) to the artifact's
 * `effects` array and stamps `attunedSphere`. Consumed by the effect walker for
 * whoever holds the artifact. Fail-soft: no ascendant sphere / no vocabulary for
 * the sphere → no-op success (nothing appended). No `aligned_with` edge: that edge
 * only admits actor/location sources and is read only for actor/location context,
 * so an artifact edge would be write-only theatre — the stamp + effect carry the
 * alignment.
 */
function executeAttuneArtifact(
  graph: WorldGraph,
  op: GraphOp,
  ctx: GraphOpContext,
): GraphOpResult {
  const targetId = resolveRef(op.nodeId ?? op.target ?? '$target', ctx);
  const artifact = graph.getNode(targetId);
  if (!artifact) return { op, success: false, error: `attune_artifact: artifact ${targetId} not found` };
  if (!isArtifactNode(artifact)) return { op, success: false, error: `attune_artifact: ${targetId} is not an artifact` };

  const sphere = readActorPrimarySphere(graph, ctx.actorId);
  if (!sphere) return { op, success: true }; // fail-soft: unaligned ascendant → no-op success
  const effect = SPHERE_EFFECT_TABLE[sphere]?.[0];
  if (!effect) return { op, success: true }; // fail-soft: no vocab for sphere → no-op success

  const existing = (artifact.properties.effects as AttachmentEffect[] | undefined) ?? [];
  graph.updateNode(artifact.id, {
    properties: { effects: [...existing, effect], attunedSphere: sphere },
  });
  return { op, success: true };
}

/**
 * Curse an artifact so misfortune travels with whoever carries it. Appends a
 * concealed per-tick quintessence drain (`CURSE_QUINTESSENCE_DRAIN`, applied as a
 * negative-amount `resource_manipulate` — the direct inverse of the bestow regen
 * boon) to the artifact's `effects` array and sets `cursed` / `curseConcealed`.
 * The drain is consumed each tick by `tickResourceManipulate` for the bearer;
 * the bearer is not told, matching the prose. Fail-soft: missing/non-artifact → error.
 */
function executeCurseArtifact(
  graph: WorldGraph,
  op: GraphOp,
  ctx: GraphOpContext,
): GraphOpResult {
  const targetId = resolveRef(op.nodeId ?? op.target ?? '$target', ctx);
  const artifact = graph.getNode(targetId);
  if (!artifact) return { op, success: false, error: `curse_artifact: artifact ${targetId} not found` };
  if (!isArtifactNode(artifact)) return { op, success: false, error: `curse_artifact: ${targetId} is not an artifact` };

  const curse: AttachmentEffect = {
    type: 'resource_manipulate',
    resource: 'quintessence',
    target: 'self',
    amount: -CURSE_QUINTESSENCE_DRAIN,
    mode: 'per_tick',
  };
  const existing = (artifact.properties.effects as AttachmentEffect[] | undefined) ?? [];
  graph.updateNode(artifact.id, {
    properties: { effects: [...existing, curse], cursed: true, curseConcealed: true },
  });
  // THR-1521 — the readable form of the curse. `properties.cursed` was an untyped flag
  // read by nobody; the `has_trait` edge is what `resolveTraitPredicate` and the sheet
  // see. Fail-soft: a holding face keeps its flag and gets no edge (never a bearer).
  assignArtifactTrait(graph, artifact.id, ARTIFACT_CURSED_TRAIT_ID, { tick: ctx.tick ?? 0, source: 'curse_artifact' });
  return { op, success: true };
}

/**
 * Nullify an artifact: strip every applied `effects` entry (whatever imbue /
 * attune / curse wrote) and clear the attune/curse flags back to inert. The
 * inverse of imbue/attune/curse; the bearer loses all applied bonuses and curses
 * via the effect walker. Fail-soft: nullifying an already-inert artifact clears
 * nothing and still succeeds. Scoped to the `effects` array (the artifact-trio
 * substrate) — the separate `enchanted_by` spell-edge mechanic is untouched.
 */
function executeNullifyArtifact(
  graph: WorldGraph,
  op: GraphOp,
  ctx: GraphOpContext,
): GraphOpResult {
  const targetId = resolveRef(op.nodeId ?? op.target ?? '$target', ctx);
  const artifact = graph.getNode(targetId);
  if (!artifact) return { op, success: false, error: `nullify_artifact: artifact ${targetId} not found` };
  if (!isArtifactNode(artifact)) return { op, success: false, error: `nullify_artifact: ${targetId} is not an artifact` };

  // updateNode merges properties, so overwrite (don't delete) the keys to inert.
  graph.updateNode(artifact.id, {
    properties: { effects: [], attunedSphere: undefined, cursed: false, curseConcealed: false },
  });
  // THR-1521 — the curse's readable form goes with the flag.
  removeArtifactTrait(graph, artifact.id, ARTIFACT_CURSED_TRAIT_ID, { tick: ctx.tick ?? 0, source: 'nullify_artifact' });
  return { op, success: true };
}

/**
 * Advance an artifact one attachment tier (THR-996) — the production caller
 * `advanceAttachmentTier` never had. Enchant (magical) and Empower (martial) both
 * route here; the resolver is shared because the mechanical move is identical and
 * only the authored fiction differs.
 *
 * The resolver owns the substrate decision: it scales the artifact's
 * `stat_contribution` effects — the live item→capability path `computeRawScore`
 * reads (THR-718/THR-723) — clamped to `ITEM_STAT_BAND_LEGENDARY` so repeated
 * bumps cannot become a back door around the authored power budget. This op only
 * validates the target and translates the result into a GraphOpResult.
 *
 * Fail-soft, matching the artifact-trio siblings: a missing or non-artifact target
 * is an error result (never a throw). An artifact already at `MAX_ATTACHMENT_TIER`
 * is *also* an error result rather than a silent success — the essence has been
 * spent by then, so a no-op that reported success would be indistinguishable from a
 * real advance on every surface the player can see.
 */
function executeAdvanceArtifactTier(
  graph: WorldGraph,
  op: GraphOp,
  ctx: GraphOpContext,
): GraphOpResult {
  const targetId = resolveRef(op.nodeId ?? op.target ?? '$target', ctx);
  const artifact = graph.getNode(targetId);
  if (!artifact) return { op, success: false, error: `advance_artifact_tier: artifact ${targetId} not found` };
  if (!isArtifactNode(artifact)) return { op, success: false, error: `advance_artifact_tier: ${targetId} is not an artifact` };

  const result = advanceAttachmentTier(graph, targetId);
  if (!result.advanced) {
    return { op, success: false, error: `advance_artifact_tier: ${result.reason ?? 'not_advanced'}` };
  }
  return { op, success: true };
}

/**
 * Bless this Company (THR-74) — the player's soft-power boon on a bonded company.
 * Applies an immediate cohesion boost (`BLESS_COMPANY_COHESION_DELTA`) and opens a
 * dispute-suppression window (`blessedUntilTick = tick + BLESS_COMPANY_DURATION_TICKS`).
 * The window is *read*, not re-applied: `isGroupBlessed` gates negative dissent
 * (`groupCohesion`), fray→dissolution (`groupDissolution`), and movement dissent
 * (`groupMovement`) for its duration. This op is the missing *writer* — the consumers
 * shipped in PR 1.
 *
 * Discriminates on `isCompanyNode` so an army (also `actorType:'group'`, but carrying
 * `armyState` not `groupType`) can never be blessed. Fail-soft: a missing or non-company
 * target returns an error result rather than throwing, and the tick loop never sees it.
 */
function executeBlessCompany(
  graph: WorldGraph,
  op: GraphOp,
  ctx: GraphOpContext,
): GraphOpResult {
  const targetId = resolveRef(op.nodeId ?? op.target ?? '$target', ctx);
  const company = graph.getNode(targetId);
  if (!company) return { op, success: false, error: `bless_company: company ${targetId} not found` };
  if (!isCompanyNode(company)) return { op, success: false, error: `bless_company: ${targetId} is not a company` };

  applyCohesionDelta(graph, targetId, BLESS_COMPANY_COHESION_DELTA);
  // updateNode merges properties, so this sets the window without disturbing cohesion/roster.
  graph.updateNode(targetId, {
    properties: { blessedUntilTick: (ctx.tick ?? 0) + BLESS_COMPANY_DURATION_TICKS },
  });
  return { op, success: true };
}

/**
 * Draw Together (THR-74) — the player's soft-power *formation nudge*. The player reaches
 * through a bond (a threaded mortal, the anchor) and every scattered threaded mortal near
 * them feels a pull to gather. It is the missing *writer* for the convergence read-site
 * that shipped with this slice: `encounterScoring.computeConvergenceBonus` boosts each
 * mortal's candidate encounters in proportion to how close they sit to the convergence hex
 * while the window is open, so the mortals' *own* choices bend toward one another — a tilt,
 * never a command (Vision non-negotiable: the player shifts odds, does not issue orders).
 * When enough of them colocate, the existing formation scan binds them and records the
 * company's `cause` as `draw_together` (groupFormation).
 *
 * The convergence point is the anchor's current hex. The anchor is stamped too, so they
 * tend to hold the ground rather than wander off before the others arrive. Only mortals
 * threaded to THIS ascendant, living, ungrouped (the anchor excepted), and within
 * `DRAW_TOGETHER_RADIUS_HEXES` are pulled — a pull beyond a mortal's awareness horizon
 * would bias nothing they can perceive (see the constant's note).
 *
 * Fail-soft (NFP #4): a missing / non-mortal / unthreaded anchor, or an anchor whose hex
 * cannot be resolved, returns an error result rather than throwing. An action that finds
 * no scattered companions still succeeds — the god spent the essence; nothing is refunded
 * (plan fail-soft row).
 */
function executeDrawTogether(
  graph: WorldGraph,
  op: GraphOp,
  ctx: GraphOpContext,
): GraphOpResult {
  const ascId = ctx.actorId;
  const anchorId = resolveRef(op.nodeId ?? op.target ?? '$target', ctx);
  const anchor = graph.getNode(anchorId);
  if (!anchor) return { op, success: false, error: `draw_together: anchor ${anchorId} not found` };
  if (anchor.properties.actorType !== 'individual' || isAgentGone(anchor)) {
    return { op, success: false, error: `draw_together: ${anchorId} is not a living mortal` };
  }
  const isThreaded = (id: string): boolean =>
    graph.getIncomingEdges(id, 'thread').some(e => e.source === ascId);
  if (!isThreaded(anchorId)) {
    return { op, success: false, error: `draw_together: ${anchorId} is not threaded to the ascendant` };
  }

  const anchorLocId = getAgentLocationId(graph, anchorId);
  const convergeHex = anchorLocId ? resolveLocationToHex(graph, anchorLocId) : null;
  if (!convergeHex) {
    return { op, success: false, error: `draw_together: cannot resolve anchor ${anchorId} hex` };
  }

  const until = (ctx.tick ?? 0) + DRAW_TOGETHER_DURATION_TICKS;

  // Sphere flavor for the company that gathers out of this pull (THR-770), read the
  // same way Reunite reads it. It rides on the pulled mortals rather than on a company
  // node because the company does not exist yet — `runFormationScan` mints it later,
  // and reads this back off whichever member it gathered. Absent on an unaligned
  // ascendant, in which case the name generator simply skips the sphere pool.
  const casterSphere = readActorPrimarySphere(graph, ascId);

  for (const node of graph.getNodesByType('actor')) {
    if (node.properties.actorType !== 'individual') continue;
    if (isAgentGone(node)) continue;
    // Already-grouped mortals are left alone — a new company gathers among the ungathered.
    // The anchor is excepted so a grouped anchor can still serve as the beacon point.
    if (node.id !== anchorId && isGrouped(graph, node.id)) continue;
    if (!isThreaded(node.id)) continue;
    const locId = getAgentLocationId(graph, node.id);
    const hex = locId ? resolveLocationToHex(graph, locId) : null;
    if (!hex) continue;
    if (hexDistance(hex, convergeHex) > DRAW_TOGETHER_RADIUS_HEXES) continue;
    // updateNode merges properties — sets the pull window without disturbing anything else.
    graph.updateNode(node.id, {
      properties: {
        convergePullHexCol: convergeHex.col,
        convergePullHexRow: convergeHex.row,
        convergePullUntilTick: until,
        ...(casterSphere ? { convergePullSphere: casterSphere } : {}),
      },
    });
  }

  return { op, success: true };
}

/**
 * Reunite (THR-732) — the god's memory verb, cast on a *disbanded* company.
 *
 * Opens a reunion window on the dead company node and stamps **Draw Together's own**
 * convergence pull (`convergePullHexCol` / `_HexRow` / `_UntilTick`) on every former
 * member who could still answer it. Reusing those exact property names is the whole
 * design: `encounterScoring.computeConvergenceBonus` is already the read-site, so the
 * scattered bend their own roads homeward through machinery that shipped with THR-74
 * and nothing here invents a second convergence mechanism (plan: "do not build a
 * separate convergence mechanism").
 *
 * Three deliberate differences from Draw Together:
 *
 *  - **No thread requirement.** Draw Together reaches through the god's bond, so it
 *    pulls only threaded mortals. Reunite reaches through the *company's* history —
 *    the bond being pulled on is the one these people already have with each other.
 *  - **No radius gate.** A reunion is defined by *who*, not by who happens to be
 *    nearby; scattering is the premise. `computeConvergenceBonus` decays as
 *    `weight / (1 + dist)`, so a distant member is pulled proportionately weakly
 *    rather than needing to be excluded.
 *  - **Former members come from the edges, not the roster.** `dissolveGroup` clears
 *    `roster` to `[]`, so the surviving record is the `member_of` edges it stamped
 *    with `leftAtTick` — see `getFormerGroupMembers`.
 *
 * Fail-soft (NFP #4): a missing / non-company / still-active target, or too few
 * gatherable former members, returns an error result rather than throwing.
 */
function executeReuniteCompany(
  graph: WorldGraph,
  op: GraphOp,
  ctx: GraphOpContext,
): GraphOpResult {
  const targetId = resolveRef(op.nodeId ?? op.target ?? '$target', ctx);
  const company = graph.getNode(targetId);
  if (!company) return { op, success: false, error: `reunite_company: company ${targetId} not found` };
  if (!isCompanyNode(company)) {
    return { op, success: false, error: `reunite_company: ${targetId} is not a company` };
  }
  if ((company.properties as Record<string, unknown>).groupStatus !== 'disbanded') {
    return { op, success: false, error: `reunite_company: ${targetId} is not disbanded` };
  }

  const gatherable = getReunitableMembers(graph, targetId);
  if (gatherable.length < GROUP_MIN_MEMBERS) {
    return {
      op,
      success: false,
      error: `reunite_company: ${targetId} has ${gatherable.length} gatherable former member(s), needs ${GROUP_MIN_MEMBERS}`,
    };
  }

  // The reunion point is the old leader's ground when they still walk it — the
  // company re-forms around whoever it followed — else the first member who can
  // still be found. Anchoring on a *person* rather than the disbandment site is
  // what makes the reunion feel chosen instead of archaeological.
  const oldLeader = getGroupLeader(graph, targetId);
  const anchor = (oldLeader && gatherable.some(m => m.id === oldLeader.id))
    ? oldLeader
    : gatherable[0];

  const anchorLocId = getAgentLocationId(graph, anchor.id);
  const convergeHex = anchorLocId ? resolveLocationToHex(graph, anchorLocId) : null;
  if (!convergeHex) {
    return { op, success: false, error: `reunite_company: cannot resolve anchor ${anchor.id} hex` };
  }

  const until = (ctx.tick ?? 0) + REUNITE_DURATION_TICKS;
  for (const member of gatherable) {
    graph.updateNode(member.id, {
      properties: {
        convergePullHexCol: convergeHex.col,
        convergePullHexRow: convergeHex.row,
        convergePullUntilTick: until,
      },
    });
  }

  // Sphere flavor is the caster's own alignment, read the same way the essence ops
  // read it. Absent on an unaligned ascendant — the name generator simply skips the
  // sphere adjective pool rather than the whole reunion failing.
  const casterSphere = readActorPrimarySphere(graph, ctx.actorId);
  graph.updateNode(targetId, {
    properties: {
      reuniteUntilTick: until,
      ...(casterSphere ? { reuniteSphereFlavor: casterSphere } : {}),
    },
  });

  return { op, success: true };
}

/**
 * Sunder (THR-732) — the god's breaking verb, cast on an *active* company.
 *
 * The mirror of Bless: an immediate cohesion hit plus a window, except every read
 * amplifies instead of suppressing. `isGroupSundered` doubles each dissent's bite
 * (`groupCohesion`), doubles leave probability for a fraying company
 * (`groupDissolution`), and makes the fray drama pool treat the company as frayed
 * (`phaseGroups`) so the player *sees* scenes rather than a falling number.
 *
 * Bless and Sunder do not cancel. A company under both has its dissent suppressed
 * by one read and doubled by another, and the tug-of-war between two gods pulling
 * opposite ways is the story the plan deliberately declines to resolve mechanically.
 *
 * Fail-soft: a missing / non-company / already-disbanded target returns an error
 * result. Re-casting inside an open window refreshes the expiry and re-applies the
 * cast-time hit — the god spent the essence again, and the company feels it again.
 */
function executeSunderCompany(
  graph: WorldGraph,
  op: GraphOp,
  ctx: GraphOpContext,
): GraphOpResult {
  const targetId = resolveRef(op.nodeId ?? op.target ?? '$target', ctx);
  const company = graph.getNode(targetId);
  if (!company) return { op, success: false, error: `sunder_company: company ${targetId} not found` };
  if (!isCompanyNode(company)) {
    return { op, success: false, error: `sunder_company: ${targetId} is not a company` };
  }
  if ((company.properties as Record<string, unknown>).groupStatus === 'disbanded') {
    return { op, success: false, error: `sunder_company: ${targetId} is already disbanded` };
  }

  applyCohesionDelta(graph, targetId, SUNDER_COHESION_DELTA);
  // updateNode merges properties, so this sets the window without disturbing the
  // cohesion the line above just wrote.
  graph.updateNode(targetId, {
    properties: { sunderedUntilTick: (ctx.tick ?? 0) + SUNDER_DURATION_TICKS },
  });
  return { op, success: true };
}

// ─── THR-605 Slice 3: scry_sublocation ───────────────────────────────────────
//
// A "read" action whose world change is a reveal: it flips every concealed
// `knows_secret_of` edge (`revealed: false` → `true`) held by any actor on the
// target sublocation's hex. That flip is genuinely consumed — `agentDetail.ts`
// filters to *unrevealed* secrets when it lists what an agent hides, so revealing
// surfaces those secrets in the agent panel, and `phaseSecretsFavors.ts` exempts
// revealed secrets from decay so they persist. Awareness is hex-granular (the
// load-bearing rule): resolving the sublocation up to its hex and scanning every
// actor on that hex mirrors the perceive-family `taste_the_wake` reveal, but this
// version actually flips the flag instead of only tracing. Needs only graph +
// ctx, so it lives here as a graph-executor case (auto-routed via `graphOnlyOps`)
// like fortify and the artifact trio. Deterministic — no PRNG, no magnitudes.
// Fail-soft: an unplaced target or a hex with nothing concealed returns success
// with nothing revealed (the place "keeps its silence", per the prose).

/**
 * Scry a sublocation: reveal concealed secrets on its hex. Resolves the target up
 * to its hex, then flips every unrevealed `knows_secret_of` edge held by any actor
 * on that hex to `revealed: true`. Consumed by `agentDetail.ts` (surfaces the
 * secret) + `phaseSecretsFavors.ts` (revealed secrets no longer decay). Fail-soft:
 * unplaced target or nothing concealed → no-op success.
 */
function executeScrySublocation(
  graph: WorldGraph,
  op: GraphOp,
  ctx: GraphOpContext,
): GraphOpResult {
  const targetId = resolveRef(op.nodeId ?? op.target ?? '$target', ctx);
  const target = graph.getNode(targetId);
  if (!target) return { op, success: false, error: `scry_sublocation: target ${targetId} not found` };

  const hex = resolveLocationToHex(graph, targetId);
  if (!hex) return { op, success: true }; // fail-soft: unplaced target → nothing to reveal

  for (const actor of graph.getNodesByType('actor')) {
    const locEdges = graph.getOutgoingEdges(actor.id, 'located_at');
    if (!locEdges.length) continue;
    const actorHex = resolveLocationToHex(graph, locEdges[0].target);
    if (!actorHex || actorHex.col !== hex.col || actorHex.row !== hex.row) continue;

    for (const secret of graph.getOutgoingEdges(actor.id, 'knows_secret_of')) {
      if (secret.properties.revealed) continue;
      graph.updateEdge(secret.id, {
        properties: { ...secret.properties, revealed: true },
      });
    }
  }
  return { op, success: true };
}


// ─── THR-618 P4: reveal_vein / guide_caravan / sour_mine ──────────────────────
//
// The remaining divine economic verbs, same shape as bless/blight: graph+ctx
// only, auto-routed via graphOnlyOps, deterministic, fail-soft, no touchWorld
// (the stock-tier phase touches on derived-tier change; route reads are live).

/**
 * Reveal the Vein: surface a terrain-appropriate non-staple deposit at the
 * target. If an eligible deposit already exists there, swell the poorest one
 * by LOC_REVEAL_VEIN_BOOST instead. Deterministic pick: first terrain-matching
 * absent resource id in sort order. Fail-soft: no eligible resource → no-op
 * success (the land holds nothing the god can call up).
 */
function executeRevealVein(
  graph: WorldGraph,
  op: GraphOp,
  ctx: GraphOpContext,
): GraphOpResult {
  const targetId = resolveRef(op.nodeId ?? op.target ?? '$target', ctx);
  const location = graph.getNode(targetId);
  if (!location) return { op, success: false, error: `reveal_vein: location ${targetId} not found` };

  const terrain = location.properties.terrain as string | undefined;
  const resources = readResources(location.properties);
  const candidates = Object.values(RESOURCE_DEFINITIONS)
    .filter((d) => getResourceClass(d.id).category !== 'staple')
    .filter((d) => !terrain || (d.terrains as readonly string[]).includes(terrain))
    .map((d) => d.id)
    .sort();

  const absent = candidates.find((id) => !resources[id]);
  const next = { ...resources };
  if (absent) {
    next[absent] = { resourceId: absent, quantity: LOC_REVEAL_VEIN_QUANTITY } as unknown as ResourceInstance;
  } else {
    const present = candidates.filter((id) => resources[id]);
    if (present.length === 0) return { op, success: true }; // nothing to call up — fail-soft no-op
    const poorest = present.sort((a, b) => (resources[a].quantity ?? 0) - (resources[b].quantity ?? 0))[0];
    next[poorest] = {
      ...resources[poorest],
      quantity: Math.min(100, (resources[poorest].quantity ?? 0) + LOC_REVEAL_VEIN_BOOST),
    };
  }
  graph.updateNode(location.id, { properties: { resources: next } });
  return { op, success: true };
}

/**
 * Guide the Caravan: every trade route touching the guided settlement gains
 * volume, sheds its threatened mark, and counts as freshly traded — the god
 * walks the wagons through. Fail-soft: no routes → no-op success.
 */
function executeGuideCaravan(
  graph: WorldGraph,
  op: GraphOp,
  ctx: GraphOpContext,
): GraphOpResult {
  const targetId = resolveRef(op.nodeId ?? op.target ?? '$target', ctx);
  const location = graph.getNode(targetId);
  if (!location) return { op, success: false, error: `guide_caravan: location ${targetId} not found` };

  const routes = [
    ...graph.getOutgoingEdges(targetId, 'trades_with'),
    ...graph.getIncomingEdges(targetId, 'trades_with'),
  ];
  for (const route of routes) {
    const volume = typeof route.properties.volume === 'number' ? route.properties.volume : 1;
    graph.updateEdge(route.id, {
      properties: {
        ...route.properties,
        volume: Math.min(TRADE_ROUTE_MAX_VOLUME, volume + LOC_GUIDE_CARAVAN_VOLUME_DELTA),
        threatened: false,
        threatenedSinceTick: undefined,
        lastTraded: ctx.tick ?? (route.properties.lastTraded as number | undefined) ?? 0,
      },
    });
  }
  return { op, success: true };
}

/**
 * THR-1923 — the settlement economy's land shock, laid by the four economic god verbs on
 * top of their existing writes (which stand unchanged). A successful verb on a settlement
 * (or a Place in one) appends a `landShocks` record on its best food or stone hex that
 * fades over `SHOCK_DAYS` (`settlementEconomy/shocks.ts`). Fail-soft: a failed verb, a
 * target that is no settlement, or the economy switched off writes nothing.
 */
function withLandShock(
  result: GraphOpResult,
  graph: WorldGraph,
  op: GraphOp,
  ctx: GraphOpContext,
  source: GodLandShockSource,
): GraphOpResult {
  if (!result.success) return result;
  try {
    const targetId = resolveRef(op.nodeId ?? op.target ?? '$target', ctx);
    const tick = ctx.tick ?? 0;
    const shock = appendLandShock(graph, targetId, source, tick);
    if (shock) {
      emitTrace({
        category: 'settlement_land_shock',
        tick,
        agentId: ctx.actorId,
        summary: `${source} lays a land shock on ${targetId} (×${shock.factor}, fading by tick ${shock.untilTick})`,
        locationId: targetId,
        hexKey: shock.hexKey,
        channel: shock.channel,
        factor: shock.factor,
        untilTick: shock.untilTick,
        source,
      });
    }
  } catch { /* NFP #4: the verb's own writes stand */ }
  return result;
}

/**
 * Sour the Mine: drain every non-staple deposit at the target — the vein
 * pinches, the lode runs to rubble. The strategic/luxury inverse of blight.
 * Fail-soft: no non-staple deposits → no-op success.
 */
function executeSourMine(
  graph: WorldGraph,
  op: GraphOp,
  ctx: GraphOpContext,
): GraphOpResult {
  const targetId = resolveRef(op.nodeId ?? op.target ?? '$target', ctx);
  const location = graph.getNode(targetId);
  if (!location) return { op, success: false, error: `sour_mine: location ${targetId} not found` };

  const resources = readResources(location.properties);
  const next = { ...resources };
  let changed = false;
  for (const [resourceId, instance] of Object.entries(resources)) {
    if (!instance || typeof instance.quantity !== 'number') continue;
    if (getResourceClass(resourceId).category === 'staple') continue;
    const adjusted = Math.max(0, instance.quantity - LOC_SOUR_MINE_STOCK_DELTA);
    if (adjusted === instance.quantity) continue;
    next[resourceId] = { ...instance, quantity: adjusted };
    changed = true;
  }
  if (changed) graph.updateNode(location.id, { properties: { resources: next } });
  return { op, success: true };
}

// ─── THR-616 P2: bless_harvest / blight_harvest ───────────────────────────────
//
// The two first divine *economic* verbs act on the P1 resource stock substrate
// (`resourceEconomy.ts`), not just the prosperity scalar THR-401's Bless the
// Harvest already moved. Each shifts the `quantity` of every *staple* resource
// (grain / grazing / fish / water — the famine drivers) at the target location by
// a named delta, clamped to the 0-100 abundance scale. The coarse tier
// (`scarce | adequate | surplus`) re-derives next tick in `phaseResourceStockTiers`,
// which is what prose, encounters, and the Livelihood UI read — so the god tilts
// the harvest toward Glut or Famine without ever touching a visible number.
//
// Both need only graph + ctx (the target location id), so they live here as
// graph-executor cases auto-routed via `graphOnlyOps`, exactly like fortify and
// the THR-605 artifact/scry ops. No `touchWorld()` here: the stock-tier phase
// already touches the world when a derived tier actually changes (the
// `locationSubtype` precedent), so touching on the raw quantity write would
// over-invalidate. Deterministic — no PRNG, no visible magnitudes.
//
// Fail-soft (NFP #4): a missing location returns an error result (fail-soft
// success at the action layer); a location with no staple resources returns a
// no-op success (the fields are simply not the kind the verb can reach).

/**
 * Shift every staple resource's quantity at the target location by `delta`,
 * clamped to the [0, 100] abundance scale. Shared body of bless_harvest /
 * blight_harvest. Fail-soft: a missing location returns an error result; a
 * location with no staple resources returns a no-op success.
 */
function adjustStapleQuantities(
  graph: WorldGraph,
  op: GraphOp,
  ctx: GraphOpContext,
  delta: number,
): GraphOpResult {
  const targetId = resolveRef(op.nodeId ?? op.target ?? '$target', ctx);
  const location = graph.getNode(targetId);
  if (!location) return { op, success: false, error: `${op.op}: location ${targetId} not found` };

  const resources = readResources(location.properties);
  const next: Record<string, ResourceInstance> = { ...resources };
  let changed = false;
  for (const [resourceId, instance] of Object.entries(resources)) {
    if (!instance || typeof instance.quantity !== 'number') continue;
    if (getResourceClass(resourceId).category !== 'staple') continue;
    const adjusted = Math.max(0, Math.min(100, instance.quantity + delta));
    if (adjusted === instance.quantity) continue;
    next[resourceId] = { ...instance, quantity: adjusted };
    changed = true;
  }

  if (changed) {
    graph.updateNode(location.id, { properties: { resources: next } });
  }
  return { op, success: true };
}

/**
 * Bless the Harvest (economic leg): swell every staple resource at the target
 * toward Glut by `LOC_BLESS_HARVEST_STOCK_DELTA`. Consumed by the stock-tier
 * phase next tick. Fail-soft: no location → error; no staples → no-op success.
 */
function executeBlessHarvest(
  graph: WorldGraph,
  op: GraphOp,
  ctx: GraphOpContext,
): GraphOpResult {
  return adjustStapleQuantities(graph, op, ctx, LOC_BLESS_HARVEST_STOCK_DELTA);
}

// ─── THR-1969: bless_holding / mark_markets_opened ───────────────────────────
//
// Graph-only, routed like bless_harvest. Bless the Holding writes the god's `blessed`
// edge on a held place; Open the Markets stamps the tick it opened a town. The
// readers are `holdingBlessingMult` and `thievesGuildOfferWant` (`godsStake.ts`).

/**
 * Bless the Holding: the actor's `blessed` edge (kind holding_yield) on the target, its
 * holders' tax or holding income ×`BLESS_HOLDING_YIELD_MULT` for a year. A recast
 * extends; a place no one holds is refused and nothing is written (fail-soft).
 */
function executeBlessHolding(graph: WorldGraph, op: GraphOp, ctx: GraphOpContext): GraphOpResult {
  const targetId = resolveRef(op.nodeId ?? op.target ?? '$target', ctx);
  const tick = ctx.tick ?? 0;
  const result = blessHolding(graph, ctx.actorId, targetId, tick);
  if ('refused' in result) return { op, success: false, error: `bless_holding: ${result.refused} (${targetId})` };
  return { op, success: true };
}

/** Open the Markets: stamp `marketsOpenedTick` on the target settlement. */
function executeMarkMarketsOpened(graph: WorldGraph, op: GraphOp, ctx: GraphOpContext): GraphOpResult {
  const targetId = resolveRef(op.nodeId ?? op.target ?? '$target', ctx);
  if (!markMarketsOpened(graph, targetId, ctx.tick ?? 0)) {
    return { op, success: false, error: `mark_markets_opened: location ${targetId} not found` };
  }
  return { op, success: true };
}

/**
 * Blight (economic leg): draw every staple resource at the target toward Famine
 * by `LOC_BLIGHT_STOCK_DELTA`. The inverse of bless_harvest. Fail-soft: no
 * location → error; no staples → no-op success.
 */
function executeBlightHarvest(
  graph: WorldGraph,
  op: GraphOp,
  ctx: GraphOpContext,
): GraphOpResult {
  return adjustStapleQuantities(graph, op, ctx, -LOC_BLIGHT_STOCK_DELTA);
}
