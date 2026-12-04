/**
 * A want has an aim (THR-2291, slice 1 of the THR-2280 design).
 *
 * An event-born want names a person (and, from slice 2, a place) in fields it already
 * carries. This module is the one reader of that aim and the three ways it reaches a
 * choice:
 *
 *  - `readWantAim()` — the holder's one live aim: the hottest of their aimed wants.
 *  - `applyWantAimPull()` — the post-pass that stamps `aimPull` on each scored scene
 *    with the aimed person, modelled line for line on `applyFirstPathPull`. The live
 *    board multiplies `aimPull` in beside `whisperPull` and `firstPathPull`.
 *  - `scoreAimJourney()` — the worth of setting out after a person out of reach,
 *    compared with the best scene on offer the way an appointment's journey is.
 *
 * Grip is the want's `heat`, the same number the ending design cools: no second
 * number (Law 43). Nothing here draws from a PRNG; ties go to heat, then priority,
 * then edge id (NFP #3). Every absence reads as "no aim" (NFP #4).
 */

import type { WorldGraph } from './graph';
import type { GraphEdge, GraphNode } from '../types/graph';
import type { SimulationRuntime } from './simulationRuntime';
import { getAmbitionTemplateId } from './ambitionShape';
import { resolveAgentHex } from './relocationIntent';
import { hexDistance } from '../lib/hexMath';
import { isAgentGone } from './groups/groupQueries';
import { computeThreatModifier, scoreMovementCandidate } from './movementCandidates';
import { computeHexThreatRating } from './threatRating';
import { findShortestPath } from './pathfinding';
import type { TickEvent } from '../types/gameState';
import { getGrievanceHeatWord } from '../data/grievance-prose';
import {
  AMBITION_TEMPLATES,
  EVENT_MINTED_AMBITION_TEMPLATES,
  GRIEVANCE_AMBITION_TEMPLATES,
} from '../data/ambition-templates';
import {
  WANT_AIMS,
  WANT_AIM_GROUP_MANY_OTHERS,
  WANT_AIM_GROUP_OTHERS_WORDS,
  WANT_AIM_JOURNEY_DECAY,
  WANT_AIM_JOURNEY_PULL,
  WANT_AIM_LEAN_GRIP,
  WANT_AIM_NEAR_HEXES,
  WANT_AIM_OFF_REACH_FIT,
  WANT_AIM_PERSON_PULL,
  WANT_AIM_PULL_MAX,
  WANT_AIM_PULL_MIN,
  WANT_AIM_SET_OUT_COOLDOWN_TICKS,
  WANT_AIM_SET_OUT_MIN_GRIP,
  WANT_AIM_SET_OUT_SIGNIFICANCE,
  WANT_AIM_GROUP_MIN,
  WANT_AIM_TOKEN_FALLBACKS,
  type WantAimPosture,
  type WantAimRow,
  type WantAimSense,
  WANT_AIM_MAX_JOURNEY_HEXES,
} from '../data/want-aims';

// ─── Types ──────────────────────────────────────────────────────────

export interface WantAimPerson {
  readonly id: string;
  readonly name: string;
  /** Null when the person stands nowhere resolvable this decision (that part is skipped). */
  readonly hex: { col: number; row: number } | null;
  /** The person's place-tier location, the journey's destination. */
  readonly locationId: string | null;
}

export interface WantAim {
  /** The `pursues` edge. */
  readonly edgeId: string;
  readonly holderId: string;
  readonly templateId: string;
  readonly mintedByEventId: string;
  readonly person: WantAimPerson | null;
  readonly sense: WantAimSense;
  /** `heat` clamped to 0..1, or `WANT_AIM_LEAN_GRIP` when the edge has none. */
  readonly grip: number;
  /** The want's reach affinity, for how well a scene suits it. */
  readonly affinity: Readonly<Record<string, number>>;
  readonly row: WantAimRow;
}

/** The journey memo on the holder (transient travel state beside `movementState`). */
export interface AimJourneyMemo {
  readonly edgeId: string;
  readonly destinationId: string;
  readonly personId?: string;
  readonly startedTick: number;
  /** Set on the first decision after the walk ends; the set-out cooldown runs from it. */
  readonly arrivedTick?: number;
}

/** The agent-node property that holds the memo. */
export const AIM_JOURNEY_PROP = 'aimJourney';

// ─── Reader ─────────────────────────────────────────────────────────

const AFFINITY_BY_TEMPLATE: ReadonlyMap<string, Readonly<Record<string, number>>> = new Map(
  [...AMBITION_TEMPLATES, ...EVENT_MINTED_AMBITION_TEMPLATES, ...GRIEVANCE_AMBITION_TEMPLATES]
    .map(t => [t.id, t.reachAffinity as Record<string, number>]),
);

function finiteHeat(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

/** The person's place-tier location (a sublocation resolves to its parent place). */
function placeTierLocation(graph: WorldGraph, agentId: string): string | null {
  let id = graph.getOutgoingEdges(agentId, 'located_at')[0]?.target;
  for (let i = 0; i < 4 && id; i++) {
    const parent = graph.getNode(id)?.properties?.parentLocationId;
    if (typeof parent !== 'string' || !graph.getNode(parent)) break;
    id = parent;
  }
  return id ?? null;
}

function resolvePerson(graph: WorldGraph, holderId: string, edge: GraphEdge): WantAimPerson | null {
  const personId = edge.properties?.culpritAgentId;
  if (typeof personId !== 'string' || personId === holderId) return null;
  const node = graph.getNode(personId);
  if (!node || isAgentGone(node)) return null;
  return {
    id: personId,
    name: node.name || WANT_AIM_TOKEN_FALLBACKS.person,
    hex: resolveAgentHex(graph, personId),
    locationId: placeTierLocation(graph, personId),
  };
}

function resolveOne(graph: WorldGraph, holderId: string, edge: GraphEdge): WantAim | null {
  const p = edge.properties as Record<string, unknown> | undefined;
  if (!p || p.status !== 'active') return null;
  if (typeof p.mintedByEventId !== 'string') return null; // everyday wants are piece 5
  if (p.mood === true) return null; // a mood steers nothing (sibling decision 6)
  const ambitionNode = graph.getNode(edge.target);
  const templateId = getAmbitionTemplateId(ambitionNode);
  if (!templateId) return null;
  const row = WANT_AIMS[templateId];
  if (!row) return null;
  const person = row.person === 'culprit' ? resolvePerson(graph, holderId, edge) : null;
  if (!person) return null; // slice 1 rows have no place: no person, no aim
  const heat = finiteHeat(p.heat);
  const grip = heat === undefined ? WANT_AIM_LEAN_GRIP : Math.max(0, Math.min(1, heat));
  const nodeAffinity = ambitionNode?.properties?.reachAffinity as Record<string, number> | undefined;
  return {
    edgeId: edge.id,
    holderId,
    templateId,
    mintedByEventId: p.mintedByEventId,
    person,
    sense: row.sense,
    grip,
    affinity: nodeAffinity ?? AFFINITY_BY_TEMPLATE.get(templateId) ?? {},
    row,
  };
}

const PRIORITY_RANK: Record<string, number> = { primary: 0, secondary: 1 };

/** Every live aim the holder has, hottest first (heat, then priority, then edge id). */
export function resolveWantAims(graph: WorldGraph, holderId: string): WantAim[] {
  const out: { aim: WantAim; priority: number }[] = [];
  try {
    for (const edge of graph.getOutgoingEdges(holderId, 'pursues')) {
      const aim = resolveOne(graph, holderId, edge);
      if (aim) out.push({ aim, priority: PRIORITY_RANK[String(edge.properties?.priority)] ?? 2 });
    }
  } catch {
    return [];
  }
  out.sort((a, b) => (b.aim.grip - a.aim.grip) || (a.priority - b.priority)
    || (a.aim.edgeId < b.aim.edgeId ? -1 : a.aim.edgeId > b.aim.edgeId ? 1 : 0));
  return out.map(o => o.aim);
}

/** The holder's one live aim, or null (decision 2: one aim at a time, the hottest). */
export function readWantAim(graph: WorldGraph, holderId: string): WantAim | null {
  return resolveWantAims(graph, holderId)[0] ?? null;
}

/**
 * The aim of the holder's want of one template, if it has one. The board's culprit-first
 * rule asks this, so it and the scene pull read the person through the same resolution.
 */
export function readWantAimForTemplate(
  graph: WorldGraph,
  holderId: string,
  templateId: string,
): WantAim | null {
  return resolveWantAims(graph, holderId).find(a => a.templateId === templateId) ?? null;
}

/**
 * `readWantAim` cached per holder per tick on the session's runtime (engine caches are
 * owned per session, never at module scope). Without a runtime it reads uncached.
 */
export function readWantAimCached(
  runtime: SimulationRuntime | undefined | null,
  graph: WorldGraph,
  holderId: string,
  tick: number,
): WantAim | null {
  if (!runtime) return readWantAim(graph, holderId);
  let cache = runtime.wantAimCache;
  // Keyed on the graph too: a loaded save or a new world can reach the same tick with
  // another graph, and the aims read from the old one must not answer (review-gate).
  if (!cache || cache.tick !== tick || cache.graph !== graph) {
    cache = { tick, graph, byHolder: new Map() };
    runtime.wantAimCache = cache;
  }
  if (cache.byHolder.has(holderId)) return cache.byHolder.get(holderId) ?? null;
  const aim = readWantAim(graph, holderId);
  cache.byHolder.set(holderId, aim);
  return aim;
}

// ─── The pull on scenes ─────────────────────────────────────────────

/** How well a scene of this Reach suits the want: its affinity over the want's highest. */
export function wantAimReachFit(aim: Pick<WantAim, 'affinity'>, reach: string | undefined): number {
  const values = Object.values(aim.affinity).filter(v => Number.isFinite(v) && v > 0);
  if (values.length === 0) return 1; // fail-soft: no affinity reads full fit
  const top = Math.max(...values);
  const own = reach !== undefined ? aim.affinity[reach] ?? 0 : 0;
  return Math.max(WANT_AIM_OFF_REACH_FIT, Number.isFinite(own) ? own / top : 0);
}

/**
 * The factor a scene earns from the aim: `1 + PERSON_PULL × grip × fit` on a scene whose
 * other party is the aimed person, clamped; 1 otherwise.
 */
export function wantAimPullFor(
  aim: WantAim | null,
  scene: { readonly targetAgentId?: string; readonly reachPrimary?: string },
): number {
  if (!aim?.person || scene.targetAgentId !== aim.person.id) return 1;
  const raw = 1 + WANT_AIM_PERSON_PULL * aim.grip * wantAimReachFit(aim, scene.reachPrimary);
  return Math.max(WANT_AIM_PULL_MIN, Math.min(WANT_AIM_PULL_MAX, raw));
}

interface AimPullCandidate {
  readonly entry: { readonly reachPrimary: string; readonly targetAgentId?: string };
  finalScore: number;
  aimPull?: number;
  aimEventId?: string;
  aimPersonName?: string;
}

interface AimPullDecision<C extends AimPullCandidate> {
  rankedCandidates: C[];
  topCandidates: C[];
  selected: C | null;
}

/**
 * Fold the aim into the decision, in place — the same steps `applyFirstPathPull` takes:
 * matching candidates get `aimPull` and a scaled `finalScore`, the ranked list is
 * re-sorted and the top list re-cut at its size, and a legacy selection follows the new
 * leader when it clears `idleThreshold`. The live board multiplies `aimPull` in (it never
 * reads `finalScore`). Returns how many candidates were pulled; 0 with no aim.
 */
export function applyWantAimPull<C extends AimPullCandidate>(
  decision: AimPullDecision<C>,
  aim: WantAim | null,
  idleThreshold: number,
): number {
  if (!aim?.person) return 0;
  let pulled = 0;
  const reweigh = (c: C): C => {
    const pull = wantAimPullFor(aim, c.entry);
    if (pull === 1) return c;
    pulled++;
    return {
      ...c,
      finalScore: c.finalScore * pull,
      aimPull: pull,
      aimEventId: aim.mintedByEventId,
      aimPersonName: aim.person!.name,
    };
  };
  const ranked = decision.rankedCandidates.map(reweigh).sort((a, b) => b.finalScore - a.finalScore);
  if (pulled === 0) return 0;
  const topSize = decision.topCandidates.length;
  decision.rankedCandidates = ranked;
  // A scene with the person ranked below the scorer's top list is the scene the vow is
  // about: re-cut from the reweighed list, so the board can see it.
  decision.topCandidates = ranked.slice(0, topSize);
  if (decision.selected) {
    const top = ranked[0] ?? null;
    decision.selected = top && top.finalScore >= idleThreshold ? top : decision.selected;
  }
  return pulled;
}

// ─── Setting out ────────────────────────────────────────────────────

/**
 * The worth of setting out for the aim: `JOURNEY_PULL × grip × threat ÷ (1 + DECAY × ticks)`.
 * Compared with the best remaining scene's `finalScore`, as a promise's journey is.
 */
export function scoreAimJourney(grip: number, travelTicks: number, threatModifier: number): number {
  const ticks = Number.isFinite(travelTicks) && travelTicks > 0 ? travelTicks : 0;
  const threat = Number.isFinite(threatModifier) ? threatModifier : 1;
  return scoreMovementCandidate(WANT_AIM_JOURNEY_PULL * grip * threat, ticks, WANT_AIM_JOURNEY_DECAY);
}

export interface AimJourneyPlan {
  readonly destinationId: string;
  readonly travelTicks: number;
  readonly threatModifier: number;
  readonly journeyScore: number;
}

/**
 * Price the journey to where the aimed person stands now: the road-aware path's cost
 * (hex distance when no road path exists), the destination's threat weighed by the
 * holder's courage (a prudent mortal does not walk into a stronghold), and the grip.
 * Null when there is no person, no place, or the holder already stands there.
 */
export function planAimJourney(
  graph: WorldGraph,
  aim: WantAim,
  fromLocationId: string,
  couragePrudence: number | undefined,
): AimJourneyPlan | null {
  const destinationId = aim.person?.locationId;
  if (!destinationId || destinationId === fromLocationId) return null;
  // Too far to chase: no journey at all, rather than one the decay merely discounts.
  const crowHexes = wantAimDistance(graph, aim);
  if (crowHexes !== null && crowHexes > WANT_AIM_MAX_JOURNEY_HEXES) return null;
  const path = findShortestPath(graph, aim.holderId, fromLocationId, destinationId);
  let travelTicks: number;
  if (path && path.path.length > 0 && Number.isFinite(path.totalCost)) {
    travelTicks = path.totalCost;
  } else {
    const distance = wantAimDistance(graph, aim);
    if (distance === null) return null;
    travelTicks = distance;
  }
  const threat = computeHexThreatRating(graph, destinationId);
  const threatModifier = computeThreatModifier(
    Number.isFinite(threat) ? threat : 0,
    typeof couragePrudence === 'number' && Number.isFinite(couragePrudence) ? couragePrudence : 0,
  );
  return { destinationId, travelTicks, threatModifier, journeyScore: scoreAimJourney(aim.grip, travelTicks, threatModifier) };
}

/**
 * The set-out row: an `agent_movement` line on the appointment journey's channel,
 * carrying the holder's hex (so the fog filter sees it) and what grouping needs.
 */
export function buildAimSetOutEvent(
  graph: WorldGraph,
  aim: WantAim,
  holderName: string,
  tick: number,
): TickEvent {
  const holderHex = resolveAgentHex(graph, aim.holderId);
  const personName = aim.person?.name;
  return {
    id: `want_aim_set_out_${aim.holderId}_${tick}`,
    tick,
    type: 'agent_movement',
    message: renderWantAimLine(aim.row.setOut, { holder: holderName, person: personName }),
    significance: WANT_AIM_SET_OUT_SIGNIFICANCE,
    actorId: aim.holderId,
    ...(holderHex ? { hexCoords: holderHex } : {}),
    aimSetOut: {
      templateId: aim.templateId,
      holderName,
      ...(aim.person ? { personId: aim.person.id, personName: aim.person.name } : {}),
    },
  };
}

/**
 * Three or more holders who set out after the same person on one tick share one row
 * (PC-5). Runs on what the player may see (after the fog filter), so the row never
 * names or counts a mortal they cannot. One or two stand alone; a template with no
 * group words keeps each holder's own row. The grouped row takes the first member's
 * place and keeps the rest's ids in `aggregatedFromIds`.
 */
export function groupWantAimSetOuts(events: TickEvent[]): TickEvent[] {
  const groups = new Map<string, TickEvent[]>();
  for (const e of events) {
    const a = e.aimSetOut;
    if (!a?.personId) continue;
    const key = `${e.tick}|${a.personId}`;
    const list = groups.get(key) ?? [];
    list.push(e);
    groups.set(key, list);
  }
  let changed = false;
  const replace = new Map<string, TickEvent | null>();
  for (const members of groups.values()) {
    if (members.length < WANT_AIM_GROUP_MIN) continue;
    const first = members[0];
    const row = WANT_AIMS[first.aimSetOut!.templateId];
    if (!row?.setOutGroup) continue;
    changed = true;
    const names = members.map(m => m.aimSetOut!.holderName);
    replace.set(first.id, {
      ...first,
      id: `${first.id}_group`,
      message: renderWantAimLine(row.setOutGroup, { holders: wordHolders(names), person: first.aimSetOut!.personName }),
      aggregatedFromIds: members.map(m => m.id),
    });
    for (const m of members.slice(1)) replace.set(m.id, null);
  }
  if (!changed) return events;
  const out: TickEvent[] = [];
  for (const e of events) {
    if (!replace.has(e.id)) { out.push(e); continue; }
    const r = replace.get(e.id);
    if (r) out.push(r);
  }
  return out;
}

/** Hexes between the holder and the aimed person, or null when either stands nowhere. */
export function wantAimDistance(graph: WorldGraph, aim: WantAim): number | null {
  const here = resolveAgentHex(graph, aim.holderId);
  if (!here || !aim.person?.hex) return null;
  return hexDistance(here, aim.person.hex);
}

/** Read the journey memo off a node, shape-validated (an older save reads as none). */
export function readAimJourney(node: GraphNode | undefined): AimJourneyMemo | null {
  const raw = node?.properties?.[AIM_JOURNEY_PROP];
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Partial<AimJourneyMemo>;
  if (typeof m.edgeId !== 'string' || typeof m.destinationId !== 'string' || typeof m.startedTick !== 'number') return null;
  return m as AimJourneyMemo;
}

export interface AimSetOutGate {
  readonly travelling: boolean;
  /** The board chose a work in the want's name this decision. */
  readonly workChosenForWant: boolean;
  /** A work in the want's name is in progress. */
  readonly workInProgressForWant: boolean;
  /** An appointment holds the mortal (departing or waiting). */
  readonly appointmentHolds: boolean;
  /** A player's steer is held (a compelled journey, a held lean, a whisper). */
  readonly playerSteers: boolean;
}

export type AimSetOutBlock =
  | 'no_person' | 'travelling' | 'work_chosen' | 'work_in_progress' | 'appointment'
  | 'player_steer' | 'grip' | 'near' | 'cooldown' | 'unplaced';

/**
 * Whether the holder may weigh setting out at all this decision (the journey's price is
 * a separate step). Null when they may; else why not.
 */
export function aimSetOutBlockedBy(
  graph: WorldGraph,
  aim: WantAim | null,
  gate: AimSetOutGate,
  memo: AimJourneyMemo | null,
  tick: number,
): AimSetOutBlock | null {
  if (!aim?.person?.hex || !aim.person.locationId) return 'no_person';
  if (gate.travelling) return 'travelling';
  if (gate.appointmentHolds) return 'appointment';
  if (gate.playerSteers) return 'player_steer';
  if (gate.workChosenForWant) return 'work_chosen';
  if (gate.workInProgressForWant) return 'work_in_progress';
  if (aim.grip < WANT_AIM_SET_OUT_MIN_GRIP) return 'grip';
  const distance = wantAimDistance(graph, aim);
  if (distance === null) return 'unplaced';
  if (distance <= WANT_AIM_NEAR_HEXES) return 'near';
  // The cooldown runs from the last arrival; it is waived when the person has since left
  // (they are, by the check above, out of reach again).
  if (memo?.arrivedTick !== undefined && tick - memo.arrivedTick < WANT_AIM_SET_OUT_COOLDOWN_TICKS) {
    const personMoved = memo.personId === aim.person.id && memo.destinationId !== aim.person.locationId;
    if (!personMoved) return 'cooldown';
  }
  return null;
}

// ─── What the player reads ──────────────────────────────────────────

/** Fill `{token}` slots; a missing value reads its worded fallback, never a raw token. */
export function renderWantAimLine(template: string, tokens: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{(\w+)\}/g, (_m, key: string) => {
    const v = tokens[key];
    if (v !== undefined && v !== '') return v;
    return (WANT_AIM_TOKEN_FALLBACKS as Record<string, string>)[key] ?? '';
  });
}

/**
 * The sheet's posture for the holder's aim: on the road (the journey memo names this
 * want and the holder is moving), near (within `WANT_AIM_NEAR_HEXES`), or far.
 */
export function wantAimPosture(graph: WorldGraph, aim: WantAim): WantAimPosture {
  const node = graph.getNode(aim.holderId);
  const memo = readAimJourney(node);
  const moving = ((node?.properties?.movementState as { movementQueue?: unknown[] } | undefined)?.movementQueue?.length ?? 0) > 0;
  const destination = (node?.properties?.movementState as { destinationId?: string } | undefined)?.destinationId;
  if (memo && memo.edgeId === aim.edgeId && moving && memo.arrivedTick === undefined
    && destination === memo.destinationId) return 'travelling';
  const distance = wantAimDistance(graph, aim);
  return distance !== null && distance <= WANT_AIM_NEAR_HEXES ? 'near' : 'far';
}

/** The sheet line for the holder's one live aim on this edge, or null (not their aim). */
export function wantAimSheetLine(graph: WorldGraph, holderId: string, edgeId: string): string | null {
  try {
    const aim = readWantAim(graph, holderId);
    if (!aim || aim.edgeId !== edgeId) return null;
    return aim.row.sheetLines[wantAimPosture(graph, aim)] ?? null;
  } catch {
    return null;
  }
}

/** "Lirik", "Lirik and Mara", "Lirik, Mara and two others" (a grouped set-out row). */
export function wordHolders(names: readonly string[]): string {
  const shown = names.slice(0, 2);
  const rest = names.length - shown.length;
  if (rest <= 0) return shown.length === 2 ? `${shown[0]} and ${shown[1]}` : (shown[0] ?? WANT_AIM_TOKEN_FALLBACKS.holder);
  const others = WANT_AIM_GROUP_OTHERS_WORDS[rest] ?? WANT_AIM_GROUP_MANY_OTHERS;
  return `${shown.join(', ')} and ${others}`;
}

/** The heat word the sheet already shows, for a trace or a debug read. */
export function wantAimHeatWord(aim: WantAim): string {
  return getGrievanceHeatWord(aim.grip);
}

// ─── The journey memo ───────────────────────────────────────────────

/**
 * Write (or clear, with null) the journey memo on both handles: the graph's current
 * node and the decision loop's snapshot, whose properties later writes spread.
 */
export function writeAimJourney(
  graph: WorldGraph,
  agentId: string,
  memo: AimJourneyMemo | null,
  snapshot?: GraphNode,
): void {
  const handles = new Set<GraphNode>();
  const live = graph.getNode(agentId);
  if (live) handles.add(live);
  if (snapshot) handles.add(snapshot);
  for (const h of handles) {
    if (memo) h.properties[AIM_JOURNEY_PROP] = memo;
    else delete h.properties[AIM_JOURNEY_PROP];
  }
}

/**
 * On a decision taken standing still: a memo whose want has ended is cleared (the
 * walk already finished as ordinary travel), and a finished journey records its
 * arrival, which starts the set-out cooldown. Returns the memo as it now stands.
 */
export function settleAimJourneyMemo(
  graph: WorldGraph,
  agentId: string,
  tick: number,
  snapshot?: GraphNode,
): AimJourneyMemo | null {
  const node = graph.getNode(agentId) ?? snapshot;
  const memo = readAimJourney(node);
  if (!memo) return null;
  const edge = graph.getEdge(memo.edgeId);
  if (!edge || edge.properties?.status !== 'active') {
    writeAimJourney(graph, agentId, null, snapshot);
    return null;
  }
  // A finished walk leaves `movementState` on the node with an empty queue, so only a
  // queue with hexes still in it counts as on the road (review-gate, THR-2291).
  const stillMoving = ((node?.properties?.movementState as { movementQueue?: unknown[] } | undefined)
    ?.movementQueue?.length ?? 0) > 0;
  if (memo.arrivedTick !== undefined || stillMoving) return memo;
  const arrived: AimJourneyMemo = { ...memo, arrivedTick: tick };
  writeAimJourney(graph, agentId, arrived, snapshot);
  return arrived;
}
