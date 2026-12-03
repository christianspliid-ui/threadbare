// src/engine/graphConditions.ts
// Pure evaluator for GraphCondition objects against a minimal graph interface.
// Used by milestone and abandonment checks in the ambition system.

import { bondBasisMatches } from '../data/bond-basis';
import type { GraphCondition } from '../types/ambition';
import { collectBearerTraitRefs, bearerMatchesPredicate } from './traitRefIndex';
import { readResidence, dwellTicks, isAwayFromOrigin } from './agentResidence';
import type { ReachDomain } from '../types/traits';
import { rawToReachShare } from '../data/reach-share-constants';
import { isAtAncestralRuin, tookAncestralGround, isOffAncestralLand } from './descent';
import { OLD_BANNER_RUIN_REACH_HEXES } from '../data/descent-constants';
import { getWealthTier, readWealth, type WealthTier } from './wealth';
import { LOCATION_CLASSES } from '../data/world-objects';
import { GRIEVANCE_ANSWER_RATIO } from '../data/grievance-constants';

/** Location subtypes that count as a home settlement — the `settlement` class (THR-1967). */
const SETTLEMENT_LOCATION_SUBTYPES: ReadonlySet<string> = new Set(LOCATION_CLASSES.settlement ?? []);

/**
 * Minimal graph interface — keeps this module testable without the full WorldGraph.
 *
 * `name` is optional and additive (THR-786): the shared trait-ref walk resolves a
 * trait by display name as well as by id/tag, and a node's display name lives at the
 * node level. Existing implementors that omit it keep working — a missing name simply
 * contributes no name ref.
 *
 * **Method syntax, not arrow properties** (THR-822). Under `strictFunctionTypes` a
 * function-valued *property* is checked contravariantly in its parameters, so
 * `getOutgoingEdges(id, type?: string)` written as a property rejects `WorldGraph`'s
 * narrower `(id, edgeType?: EdgeType)` — meaning the real graph could not be passed to
 * anything typed against this view, and every such call site was a type error. Method
 * syntax is bivariant, which is the correct and intended behaviour for a structural
 * view whose only use is calling these three.
 */
export interface ConditionGraph {
  /**
   * `type` is optional and additive on the same terms as `name` above (THR-841): the
   * region walk has to tell a `region` node from a `location` one, and node type lives
   * at the node level. Implementors that omit it keep working — a node with no `type`
   * simply never satisfies the region test, which fails soft to "region unknown".
   */
  getNode(id: string): { id: string; name?: string; type?: string; properties: Record<string, unknown> } | undefined;
  getOutgoingEdges(id: string, type?: string): ReadonlyArray<{
    source: string;
    target: string;
    type: string;
    properties: Record<string, unknown>;
  }>;
  getIncomingEdges(id: string, type?: string): ReadonlyArray<{
    source: string;
    target: string;
    type: string;
    properties: Record<string, unknown>;
  }>;
  /**
   * Optional and additive (THR-1658): only `agent_at_ancestral_ruin` needs to enumerate
   * nodes (to find elder ruins). `WorldGraph` provides it; a view that omits it simply
   * reads that condition as `false`.
   */
  getNodesByType?(type: string): ReadonlyArray<{ id: string; properties: Record<string, unknown> }>;
  /**
   * Optional and additive (THR-1967): `agent_holds_lanes` reads lanes by edge id. A view
   * that omits them counts no tolled lane and no standing Route, so the condition reads
   * `false` rather than guessing.
   */
  getEdge?(id: string): { id: string; type: string; properties: Record<string, unknown> } | undefined;
  getEdgesByType?(type: string): ReadonlyArray<{ id: string; properties: Record<string, unknown> }>;
}

/** Wealth words, poorest first — the order `agent_means_at_least` compares on (THR-1967). */
const MEANS_TIER_ORDER: readonly WealthTier[] = ['Destitute', 'Getting by', 'Comfortable', 'Wealthy', 'Magnate'];

/**
 * The standing lanes an agent holds (THR-1967): tolled (`controlledBy` on the
 * `trades_with` edge), founded (`constructed_by` from the lane's Route node) or held
 * (`owns` on the Route node). A Route whose edge has decayed away no longer counts.
 */
export function heldLaneIds(graph: ConditionGraph, agentId: string): Set<string> {
  const lanes = new Set<string>();
  for (const e of graph.getEdgesByType?.('trades_with') ?? []) {
    if (e.properties.controlledBy === agentId) lanes.add(e.id);
  }
  const routeNodeIds = [
    ...graph.getOutgoingEdges(agentId, 'owns').map(e => e.target),
    ...graph.getIncomingEdges(agentId, 'constructed_by').map(e => e.source),
  ];
  for (const id of routeNodeIds) {
    const edgeId = graph.getNode(id)?.properties.routeEdgeId;
    if (typeof edgeId === 'string' && graph.getEdge?.(edgeId)?.type === 'trades_with') lanes.add(edgeId);
  }
  return lanes;
}

/**
 * The agent's home settlement id (THR-1967): its residence origin, else its last
 * observed position, each climbed from a Place to its Location and kept only when that
 * Location is a settlement. The same rule as `fighterHomeSettlement`, on the condition view.
 */
export function homeSettlementId(graph: ConditionGraph, agentId: string): string | undefined {
  const residence = readResidence(graph, agentId);
  for (const id of [residence.originLocationId, residence.positionId]) {
    if (!id) continue;
    let node = graph.getNode(id);
    const parentId = node?.properties.parentLocationId;
    if (typeof parentId === 'string' && parentId.length > 0) node = graph.getNode(parentId);
    if (node && node.type === 'location' && SETTLEMENT_LOCATION_SUBTYPES.has(node.properties.locationSubtype as string)) {
      return node.id;
    }
  }
  return undefined;
}

/**
 * A position climbed to the Location it sits in (THR-2284): a Place reads as its parent
 * Location, anything else as itself. Bounded like `resolveRegionId`. Undefined for an
 * absent id or a node that is gone.
 */
export function climbToLocation(graph: ConditionGraph, id: string | undefined): string | undefined {
  let currentId = id;
  for (let depth = 0; depth < MAX_PARENT_WALK_DEPTH; depth++) {
    if (!currentId) return undefined;
    const node = graph.getNode(currentId);
    if (!node) return undefined;
    const parentId = node.properties.parentLocationId;
    if (typeof parentId !== 'string' || parentId.length === 0) return node.id;
    currentId = parentId;
  }
  return currentId;
}

/** The harms that strike a home (THR-2284): it was razed, or it was taken. */
const HOME_STRIKING_HARM_CLASSES: ReadonlySet<string> = new Set(['property_destroyed', 'holding_seized']);

/**
 * `agent_home_struck` (THR-2284). Reads the incoming `occurred_at` edges of the home and
 * of each Place inside it — one settlement's own events, never a scan by type.
 */
function homeStruck(graph: ConditionGraph, agentId: string, context: ConditionContext | undefined): boolean {
  // The plan's second arm — "a recorded origin whose node no longer exists" — is left
  // out on purpose: nothing records *when* a node went, so an origin Place razed before
  // the want was born (often the very harm that minted it) read as fallen on the first
  // pass. Measured on seed 42 at 400 ticks: 5 of 18 "fell" endings were on holders whose origin Place was gone.
  const homeId = homeSettlementId(graph, agentId);
  if (!homeId) return false;
  const windowStart = context?.windowStartTick ?? 0;
  const mintedBy = context?.pursuesProperties?.mintedByEventId;
  const sites = [homeId, ...graph.getOutgoingEdges(homeId, 'contains').map(e => e.target)];
  return sites.some(siteId => graph.getIncomingEdges(siteId, 'occurred_at').some(e => {
    if (e.source === mintedBy) return false; // the harm the want was born of is not news
    const p = graph.getNode(e.source)?.properties;
    return p !== undefined
      && p.culpritAgentId !== agentId // their own seizure in town is not their home falling
      && p.eventType === 'undertaking_outcome'
      && typeof p.harmClass === 'string' && HOME_STRIKING_HARM_CLASSES.has(p.harmClass)
      && typeof p.tick === 'number' && p.tick >= windowStart;
  }));
}

/** A Place's type with the `sublocation-type.` prefix stripped, or undefined. */
function placeTypeOf(properties: Record<string, unknown>): string | undefined {
  return typeof properties.sublocationTypeId === 'string'
    ? properties.sublocationTypeId.replace(/^sublocation-type\./, '')
    : undefined;
}

/**
 * The engine's death flag, in one place (THR-808).
 *
 * `properties.deceased === true` is the *only* death signal with real writers —
 * `aspects.ts` sets it when a mortal is consumed, `groups/bandOpposition.ts` when a
 * victim falls, and `agentLifecycle` / `groupCohesion` / the three personality phases
 * all read it. Two neighbouring spellings are deliberately NOT accepted here because
 * nothing in the repo writes either one, so honouring them would encode a phantom:
 *
 * - `properties.status === 'dead'` — was read once (by the retired initiative phase), written
 *   nowhere. That read was repointed at `isAgentGone` in THR-812; the spelling now has
 *   neither a reader nor a writer outside the permissive `isAgentGone` / `groupCohesion`
 *   accepts, which tolerate it rather than depend on it.
 * - `properties.eliminated === true` — was read once (`target_agent_eliminated`, below),
 *   written nowhere. Repointed here in THR-812; the spelling now has zero readers.
 */
function isDeceased(node: { properties: Record<string, unknown> }): boolean {
  return node.properties.deceased === true;
}

/**
 * How far up the sublocation chain `resolveRegionId` will walk before giving up.
 *
 * The position model is three tiers deep by design (hex → location → sublocation), so
 * 4 is slack, not a limit anyone should reach. It exists because the walk follows a
 * mutable property rather than a validated tree: a `parentLocationId` cycle introduced
 * by a future writer would otherwise hang the tick loop, and a hang inside a milestone
 * check is a hang inside `phaseAmbitionProgress` (NFP #4 — the tick loop must never
 * crash, and must never stall either).
 */
const MAX_PARENT_WALK_DEPTH = 4;

/** The location (or sublocation) an agent currently stands on, via `located_at`. */
function agentPositionId(graph: ConditionGraph, agentId: string): string | undefined {
  if (!graph.getNode(agentId)) return undefined;
  const edges = graph.getOutgoingEdges(agentId, 'located_at');
  return edges.length > 0 ? edges[0].target : undefined;
}

/**
 * Resolve the region a location sits in, **from the graph alone** (THR-841).
 *
 * Region membership is a `contains` edge from a `region` node, minted at seed
 * (`worldSeed.ts`) — not a property on the location. That is the load-bearing shape:
 * a relationship between two entities is an edge, and the `regionId` property this
 * replaces was the property-bag spelling of exactly that relationship, which is why it
 * never acquired a writer.
 *
 * Resolving by *edge* rather than by a stamped property is also what keeps this off
 * the rake THR-822 named: there are 24 location-creation sites in `src/` today, and
 * stamping a region onto each would strand every future 25th one at no region at all,
 * silently. The edge is minted in one pass over every location worldgen creates.
 *
 * A sublocation carries no region edge of its own, so the walk climbs
 * `parentLocationId` to the location that does — bounded by `MAX_PARENT_WALK_DEPTH`.
 *
 * Returns `undefined` when the region genuinely cannot be determined; every caller
 * treats that as "we do not know" and fails soft to `false`.
 */
export function resolveRegionId(graph: ConditionGraph, locationId: string | undefined): string | undefined {
  let currentId = locationId;

  for (let depth = 0; depth < MAX_PARENT_WALK_DEPTH; depth++) {
    if (!currentId) return undefined;
    const node = graph.getNode(currentId);
    if (!node) return undefined;

    // `contains` is shared by region→location and location→sublocation (see
    // `types/graph.ts`), so the source's node type is what distinguishes them. Matching
    // on the edge alone would resolve a sublocation's parent *location* as its region.
    const containing = graph.getIncomingEdges(currentId, 'contains')
      .find((edge) => graph.getNode(edge.source)?.type === 'region');
    if (containing) return containing.source;

    const parentId = node.properties.parentLocationId;
    currentId = typeof parentId === 'string' ? parentId : undefined;
  }

  return undefined;
}

/**
 * Optional evaluation context (THR-822).
 *
 * Most conditions read only current graph state and need nothing here. The two
 * settledness conditions are *durational* — they need a clock, and they need to know
 * when the asking thing began, so that "has stayed put for N ticks" is measured over
 * the asker's own lifetime rather than the agent's.
 *
 * Both fields are optional and both are load-bearing when present; a durational
 * condition evaluated without a clock fails soft to `false`. That polarity is
 * deliberate: for an abandonment trigger, absent evidence must never end an ambition.
 */
export interface ConditionContext {
  /** The tick being evaluated. */
  readonly currentTick?: number;
  /**
   * Start of the measurement window — for an ambition, its `assignedTick`. Dwell is
   * counted from `max(arrivedTick, windowStartTick)`, which is what stops a durational
   * trigger from firing on its first tick against an already-stationary agent. See the
   * header of `agentResidence.ts` for the full argument.
   */
  readonly windowStartTick?: number;
  /**
   * Properties of the `pursues` edge being evaluated (THR-1298 slice 6).
   *
   * The edge is where a minted drive's per-agent state lives — `culpritAgentId`,
   * `harmMagnitude`, `heat` — because ambition *nodes* are shared per `templateId`, so
   * two agents avenging different harms would otherwise overwrite each other. A
   * condition that needs to know *whose* harm this is has to be handed the edge; there
   * is no way to derive it from `(template, agentId)` alone.
   *
   * Passed as the whole property bag rather than a single extracted id so the next
   * edge-reading condition needs no signature change. Absent for every caller that
   * evaluates a condition outside an edge walk, and every condition that reads it
   * fails soft to `false` there.
   */
  readonly pursuesProperties?: Record<string, unknown>;
  /**
   * The reach-share reader (THR-1562). Production passes `computeReachShare`, which
   * reads the *effective* score (traits, items, companions). A caller or test mock that
   * omits it gets a base-only share computed from the node's own
   * `domainCapabilities` — on the same 0–1 scale, so an un-migrated fixture storing
   * 0.5 reads share 0.0125 and fails **closed** rather than passing by accident.
   */
  readonly reachShare?: (agentId: string, reach: ReachDomain) => number;
}

/**
 * Resolve an agent's reach share for a condition. `undefined` means "no agent" (the
 * condition fails soft to false either way).
 */
function readReachShare(
  graph: ConditionGraph,
  agentId: string,
  reach: ReachDomain,
  context: ConditionContext | undefined,
): number | undefined {
  const agent = graph.getNode(agentId);
  if (!agent) return undefined;
  if (context?.reachShare) {
    const share = context.reachShare(agentId, reach);
    return Number.isFinite(share) ? share : 0;
  }
  const caps = agent.properties.domainCapabilities as Record<string, number> | undefined;
  const raw = caps?.[reach];
  return rawToReachShare(typeof raw === 'number' ? raw : 0);
}

/** One deed the holder did to a grievance's culprit (THR-2283). */
export interface CulpritDeed {
  readonly eventId: string;
  readonly harmClass: string | undefined;
  readonly harmMagnitude: number;
  readonly tick: number;
}

/**
 * Every deed the holder did to the culprit since `windowStartTick` (THR-2283).
 *
 * Walks one holder's own `participated_in` edges — never a scan of event nodes by
 * type (plan § Notes for the executor) — keeping the `undertaking_outcome` nodes where
 * the holder is the culprit and the culprit named on the edge is the victim or the
 * target. Oldest first, so the last entry is the deed that tipped a sum.
 */
export function deedsAgainstCulprit(
  graph: ConditionGraph,
  holderId: string,
  culpritId: string,
  windowStartTick: number,
): CulpritDeed[] {
  const deeds: CulpritDeed[] = [];
  for (const e of graph.getOutgoingEdges(holderId, 'participated_in')) {
    if (e.properties.role !== 'primary') continue;
    const node = graph.getNode(e.target);
    if (!node) continue;
    const p = node.properties;
    if (p.eventType !== 'undertaking_outcome' || p.culpritAgentId !== holderId) continue;
    if (p.victimAgentId !== culpritId && p.targetNodeId !== culpritId) continue;
    const tick = typeof p.tick === 'number' ? p.tick : -Infinity;
    if (tick < windowStartTick) continue;
    const magnitude = typeof p.harmMagnitude === 'number' && Number.isFinite(p.harmMagnitude) ? p.harmMagnitude : 0;
    deeds.push({
      eventId: node.id,
      harmClass: typeof p.harmClass === 'string' ? p.harmClass : undefined,
      harmMagnitude: magnitude,
      tick,
    });
  }
  deeds.sort((a, b) => a.tick - b.tick || a.eventId.localeCompare(b.eventId));
  return deeds;
}

/** What `grievance_culprit_struck` decided, for the ending writer and its trace. */
export interface CulpritStruckReading {
  readonly struck: boolean;
  /** Summed harm on the culprit (the summing form only). */
  readonly answered: number;
  /** The deed that decided it, when one did. */
  readonly deedEventId?: string;
}

/**
 * The reading behind `grievance_culprit_struck` (THR-2283), exported so the ending
 * writer can name the deed and the sum without walking the edges twice.
 */
export function readCulpritStruck(
  graph: ConditionGraph,
  holderId: string,
  harmClasses: readonly string[] | undefined,
  context: ConditionContext | undefined,
): CulpritStruckReading {
  const none: CulpritStruckReading = { struck: false, answered: 0 };
  const props = context?.pursuesProperties;
  const culpritId = props?.culpritAgentId;
  if (typeof culpritId !== 'string') return none;
  const windowStart = context?.windowStartTick ?? 0;
  const deeds = deedsAgainstCulprit(graph, holderId, culpritId, windowStart);

  if (harmClasses && harmClasses.length > 0) {
    const hit = deeds.find(d => d.harmClass !== undefined && harmClasses.includes(d.harmClass));
    if (hit) return { struck: true, answered: hit.harmMagnitude, deedEventId: hit.eventId };
    // A beast felled in a fight is marked dead with `slainBy`, and writes no outcome
    // node (`monsterFelling.ts`): the holder's hand is on the death all the same.
    if (harmClasses.includes('named_death')) {
      const culprit = graph.getNode(culpritId);
      if (culprit && isDeceased(culprit) && culprit.properties.slainBy === holderId) {
        return { struck: true, answered: 0 };
      }
    }
    return none;
  }

  const founding = props?.harmMagnitude;
  if (typeof founding !== 'number' || !Number.isFinite(founding) || founding <= 0) return none;
  const need = founding * GRIEVANCE_ANSWER_RATIO;
  let sum = 0;
  for (const d of deeds) {
    sum += d.harmMagnitude;
    if (sum >= need) return { struck: true, answered: sum, deedEventId: d.eventId };
  }
  return { struck: false, answered: sum };
}

function culpritStruck(
  graph: ConditionGraph,
  holderId: string,
  harmClasses: readonly string[] | undefined,
  context: ConditionContext | undefined,
): boolean {
  return readCulpritStruck(graph, holderId, harmClasses, context).struck;
}

/**
 * Evaluate a single GraphCondition against the world graph for a given agent.
 * Pure function — reads graph state, returns boolean, no side effects.
 * Fails soft: returns false for any missing data rather than throwing.
 *
 * `context` is optional and only consulted by durational conditions (THR-822); every
 * caller that predates it keeps working unchanged.
 */
export function evaluateGraphCondition(
  condition: GraphCondition,
  graph: ConditionGraph,
  agentId: string,
  context?: ConditionContext,
): boolean {
  switch (condition.type) {
    // THR-1562: both read the reach share (0–1), the scale the thresholds are authored
    // on — never the raw stored capability (10–40+), which made every milestone pass on
    // first check and every abandonment trigger dead.
    case 'agent_reach_above': {
      const share = readReachShare(graph, agentId, condition.reach, context);
      return share !== undefined && share >= condition.threshold;
    }

    case 'agent_reach_below': {
      const share = readReachShare(graph, agentId, condition.reach, context);
      return share !== undefined && share < condition.threshold;
    }

    // THR-786: both cases route through the one shared trait resolver. The
    // `trait.<key>` short-id form these conditions author keeps working (the ref walk
    // emits it for every trait node), and tag / display-name / full-id refs now
    // resolve too. The old `properties.traitId` comparison is preserved inside the
    // shared walk, though no producer has ever written that property.
    case 'agent_has_trait':
      return bearerMatchesPredicate(
        collectBearerTraitRefs(graph, agentId),
        { traitId: condition.trait },
      );

    case 'agent_lacks_trait':
      return !bearerMatchesPredicate(
        collectBearerTraitRefs(graph, agentId),
        { traitId: condition.trait },
      );

    // THR-1519. Reads the Event kind slice 1 writes (`writeAppointmentEvent`): the
    // mortal `participated_in` an `event` node whose `eventType` is `appointment_kept`.
    // Missed ones share the edge shape and are filtered out by type — the whole point
    // of a kept-word milestone is that only the kept ones count. Fails soft to `false`
    // on a missing agent, the `agent_deceased` rule: absence is never progress.
    case 'agent_kept_appointment': {
      if (!graph.getNode(agentId)) return false;
      const kept = graph.getOutgoingEdges(agentId, 'participated_in')
        .filter((e) => graph.getNode(e.target)?.properties.eventType === 'appointment_kept')
        .length;
      return kept >= condition.minCount;
    }

    // THR-808. Fails soft to `false` on a missing node: `phaseAmbitionProgress` walks
    // live `actor` nodes to reach this, so the agent always exists at call time, and
    // treating absence as death would be an auto-complete waiting to happen. THR-812
    // brought `target_agent_eliminated` below onto the same rule, so the two siblings
    // now agree on both the flag they read and what absence means.
    case 'agent_deceased': {
      const agent = graph.getNode(agentId);
      if (!agent) return false;
      return isDeceased(agent);
    }

    // ── Durational residence conditions (THR-822) ──
    //
    // Both read observed residence (`agentResidence.ts`), never the `located_at` edge
    // directly: the edge says where the agent is, not how long it has been there.
    //
    // Three separate absences each mean `false`, and each is a real "we do not know"
    // rather than a measured negative: no clock in the context, no arrival ever
    // observed, or (for the origin variant) no origin recorded. An abandonment trigger
    // that fired on missing data would end ambitions for the least-observed agents
    // first, which is exactly backwards.
    case 'agent_settled_since': {
      if (typeof context?.currentTick !== 'number') return false;
      const dwell = dwellTicks(readResidence(graph, agentId), context.currentTick, context.windowStartTick);
      return dwell !== undefined && dwell >= condition.minTicks;
    }

    case 'agent_away_from_origin': {
      if (typeof context?.currentTick !== 'number') return false;
      const residence = readResidence(graph, agentId);
      if (!isAwayFromOrigin(residence)) return false;
      const dwell = dwellTicks(residence, context.currentTick, context.windowStartTick);
      return dwell !== undefined && dwell >= condition.minTicks;
    }

    case 'agent_has_bonds': {
      const edges = graph.getOutgoingEdges(agentId, 'relates_to');
      const count = edges.filter((e) => bondBasisMatches(e.properties.basis, condition.basis)).length;
      return count >= condition.minCount;
    }

    case 'agent_controls_location': {
      // THR-1297: reads `owns` as well as `controls`, which finally makes the
      // condition's name honest. An *agent* holding a place holds it on an `owns`
      // edge now; `controls` at agent scope is the divine economy's seat and the
      // strategic stance. Content asking "does this agent hold a market?" means
      // either, and before this it silently missed every holding.
      const edges = [
        ...graph.getOutgoingEdges(agentId, 'controls'),
        ...graph.getOutgoingEdges(agentId, 'owns'),
      ];
      return edges.some((edge) => {
        const locNode = graph.getNode(edge.target);
        // THR-1394: a holding is a Location (`locationSubtype`, older worlds `locationType`)
        // or a Place (`sublocationTypeId`, compared bare) — the world-object catalogue's two
        // place tiers. Before this the Place branch could never match: a held market Place
        // carries no `locationType`, so "does this agent hold a market?" was always false.
        if (!locNode) return false;
        const p = locNode.properties;
        const typeId = typeof p.sublocationTypeId === 'string' ? p.sublocationTypeId.replace(/^sublocation-type./, '') : undefined;
        // THR-1967: a list matches any of its types; `foundedBySelf` asks for the
        // `constructed_by` edge back to the agent (a town they founded, not one they took).
        const wanted: readonly string[] = typeof condition.locationType === 'string' ? [condition.locationType] : condition.locationType;
        const typed = wanted.some(t => p.locationSubtype === t || p.locationType === t || typeId === t);
        if (!typed) return false;
        if (!condition.foundedBySelf) return true;
        // THR-2284: `sinceWindow` also asks that the founding fall inside the window.
        // A founding with no recorded tick cannot be placed in time, so it reads `false`.
        const since = condition.sinceWindow ? (context?.windowStartTick ?? 0) : undefined;
        return graph.getOutgoingEdges(locNode.id, 'constructed_by').some(c =>
          c.target === agentId
          && (since === undefined || (typeof c.properties.tick === 'number' && c.properties.tick >= since)));
      });
    }

    // ── Economic undertakings' measures (THR-1967) ──
    case 'agent_means_at_least': {
      const agent = graph.getNode(agentId);
      if (!agent) return false;
      const have = MEANS_TIER_ORDER.indexOf(getWealthTier(readWealth(agent.properties)));
      const want = MEANS_TIER_ORDER.indexOf(condition.tier);
      return want >= 0 && have >= want;
    }

    case 'agent_holds_lanes':
      return heldLaneIds(graph, agentId).size >= condition.minCount;

    case 'agent_home_has_place': {
      const homeId = homeSettlementId(graph, agentId);
      if (!homeId) return false;
      if (graph.getOutgoingEdges(homeId, 'contains').some(e => {
        const place = graph.getNode(e.target);
        return place !== undefined && placeTypeOf(place.properties) === condition.placeType;
      })) return true;
      return (graph.getNodesByType?.('location') ?? []).some(n =>
        n.properties.parentLocationId === homeId && placeTypeOf(n.properties) === condition.placeType);
    }

    // ── Region conditions (THR-841) ──
    //
    // All four resolve region through `resolveRegionId`, which walks the `contains`
    // edge. They previously read `loc.properties.regionId`, a property with **no
    // writer anywhere in the repo** — measured 0 distinct values across all 727
    // locations of a live seed-42 run — so both literal conditions were false for
    // every agent in every world. Eight unit tests covered them green by stamping the
    // phantom property onto their own fixtures.
    //
    // The origin-relative pair is what authored content should use; the literal pair
    // is only meaningful to a caller holding a runtime-captured region id. See
    // `types/ambition.ts` for why a literal can never be authored.
    case 'agent_in_region': {
      const regionId = resolveRegionId(graph, agentPositionId(graph, agentId));
      if (regionId === undefined) return false;
      return regionId === condition.region;
    }

    case 'agent_not_in_region': {
      const regionId = resolveRegionId(graph, agentPositionId(graph, agentId));
      // Unresolvable region is "we do not know", not "somewhere else" — a negative
      // condition must not read absence as satisfaction, or every agent the graph
      // cannot place would complete this milestone for free.
      if (regionId === undefined) return false;
      return regionId !== condition.region;
    }

    case 'agent_in_origin_region': {
      const here = resolveRegionId(graph, agentPositionId(graph, agentId));
      const origin = resolveRegionId(graph, readResidence(graph, agentId).originLocationId);
      if (here === undefined || origin === undefined) return false;
      return here === origin;
    }

    case 'agent_not_in_origin_region': {
      const here = resolveRegionId(graph, agentPositionId(graph, agentId));
      const origin = resolveRegionId(graph, readResidence(graph, agentId).originLocationId);
      if (here === undefined || origin === undefined) return false;
      return here !== origin;
    }

    // ── Descent conditions (THR-1658) ──
    //
    // Both read descent through `descent.ts` and fail soft to `false` on every
    // unresolvable input. The ruin walk needs `getNodesByType`, which the minimal view
    // only optionally offers: a view without it cannot find ruins, so reads `false`.
    case 'agent_at_ancestral_ruin': {
      const { getNodesByType } = graph;
      if (typeof getNodesByType !== 'function') return false;
      return isAtAncestralRuin(
        { getNode: (id) => graph.getNode(id), getOutgoingEdges: (id, t) => graph.getOutgoingEdges(id, t), getNodesByType: (t) => getNodesByType.call(graph, t) },
        agentId,
        OLD_BANNER_RUIN_REACH_HEXES,
      );
    }

    case 'agent_took_ancestral_ground':
      return tookAncestralGround(graph, agentId, context?.windowStartTick, (locId) => resolveRegionId(graph, locId));

    // Durational like `agent_settled_since` (same window rule), but region-aware: only
    // a settled position *off* the old land counts as letting the banner go.
    case 'agent_rooted_off_ancestral_land': {
      if (typeof context?.currentTick !== 'number') return false;
      if (!isOffAncestralLand(graph, agentId, (locId) => resolveRegionId(graph, locId))) return false;
      const dwell = dwellTicks(readResidence(graph, agentId), context.currentTick, context.windowStartTick);
      return dwell !== undefined && dwell >= condition.minTicks;
    }

    // THR-812 repointed this at the real death flag and inverted the missing-node
    // fallback. Both halves were wrong in the same direction:
    //
    // - It read `properties.eliminated`, which no producer writes, so the property
    //   branch was permanently false — a target that genuinely died kept its node
    //   (with `deceased: true`) and never satisfied the milestone.
    // - `!target` returned `true`, so an unresolvable ref *auto-completed* the
    //   milestone. Every shipped author of this condition passed an unbindable
    //   `$`-ref, making that the only true-path any of them ever took.
    //
    // Absence now means `false`, matching this file's stated fail-soft rule and the
    // `agent_deceased` sibling. A caller that wants "target is gone" to count as
    // elimination must say so with a condition that means it — the `$`-ref
    // authorings are gone (`ambition-templates.ts`), and a test pins that no pool
    // reintroduces one.
    case 'target_agent_eliminated': {
      const target = graph.getNode(condition.targetRef);
      if (!target) return false; // unresolvable ref is not evidence of death
      return isDeceased(target);
    }

    // The satisfaction door THR-812 could not build (THR-1298 slice 6). Same death
    // flag and the same fail-soft polarity as its two siblings above; the only
    // difference is where the target comes from — the edge under evaluation rather
    // than an authored literal, which is what makes it bindable at all.
    //
    // Three separate absences each read `false`, and each is a genuine "we do not
    // know" rather than a measured negative: no edge context, an edge with no
    // grievance block, or a culprit whose node is gone. Absence must never complete a
    // milestone — that is the exact auto-complete THR-812 removed.
    case 'grievance_culprit_eliminated': {
      const culpritId = context?.pursuesProperties?.culpritAgentId;
      if (typeof culpritId !== 'string') return false;
      const culprit = graph.getNode(culpritId);
      if (!culprit) return false;
      return isDeceased(culprit);
    }

    // THR-2283: the holder's own hand on the culprit. See the union member's doc.
    case 'grievance_culprit_struck':
      return culpritStruck(graph, agentId, condition.harmClasses, context);

    // THR-2283: the holding the grievance was minted over is the holder's again.
    case 'grievance_holding_retaken': {
      const eventId = context?.pursuesProperties?.mintedByEventId;
      if (typeof eventId !== 'string') return false;
      const holdingId = graph.getNode(eventId)?.properties.targetNodeId;
      if (typeof holdingId !== 'string' || !graph.getNode(holdingId)) return false;
      // Every way a holding is held — owns, controls, possesses (an item), commanded_by
      // (a company) — the same four edges the motive gate reads (resolveTargetOwners).
      const held = ['owns', 'controls', 'possesses'].some(type =>
        graph.getOutgoingEdges(agentId, type).some(e => e.target === holdingId));
      return held || graph.getOutgoingEdges(holdingId, 'commanded_by').some(e => e.target === agentId);
    }

    // THR-2284: the home a Protect-the-Home want watches over was struck.
    case 'agent_home_struck':
      return homeStruck(graph, agentId, context);

    // THR-2284: the holder has made a life away from where the want was born.
    case 'agent_left_minting_site': {
      if (typeof context?.currentTick !== 'number') return false;
      const eventId = context.pursuesProperties?.mintedByEventId;
      if (typeof eventId !== 'string' || !graph.getNode(eventId)) return false;
      const siteId = graph.getOutgoingEdges(eventId, 'occurred_at')[0]?.target;
      const site = climbToLocation(graph, siteId);
      if (!site) return false;
      const residence = readResidence(graph, agentId);
      const here = climbToLocation(graph, residence.positionId);
      if (!here || here === site) return false;
      // They must have lived there to leave it: their origin, climbed to its Location, is
      // the site. A bond who heard of the death at Dunmar from Thornhaven and never left
      // Thornhaven fled nothing, however often they cross Thornhaven's market.
      if (climbToLocation(graph, residence.originLocationId) !== site) return false;
      const dwell = dwellTicks(residence, context.currentTick, context.windowStartTick);
      return dwell !== undefined && dwell >= condition.minTicks;
    }

    default: {
      // Exhaustive check — TypeScript will error if a condition type is unhandled
      const _exhaustive: never = condition;
      return _exhaustive;
    }
  }
}
