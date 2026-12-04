// src/engine/wantEndings.ts
//
// A want has an end (THR-2283, slice 1 of the THR-2281 design).
//
// One rule and one writer for every want whose template has a row in `WANT_ENDINGS`:
//
// - `evaluateWantEndings()` is the rule. It walks the row's endings in authored order
//   and closes the want by the first whose trigger holds. Two call sites: the milestone
//   pass (`phaseAmbitionProgress`, in place of the N-of-M check) and the work-completion
//   site in `strategicActionLifecycle.ts`, right after the deed's outcome node is
//   written, so a deed and the ending it earns share a tick.
// - `closeWant()` is the writer — the only code that closes such an edge. It writes
//   `status`, `resolvedTick`, `endedBy` and `endedByEventId`, writes the grudge edge
//   for an ending that keeps one, emits `want_ended` (and `grievance_transition` for a
//   vendetta, as before), and returns the chronicle `TickEvent`.
//
// The Story row is not stored: the sheet and the arc strip compose it at read time from
// `endedBy` and the same table row the chronicle line came from
// (`describeWantEnding`), so the two cannot disagree.
//
// NFP #3: no random draw anywhere. Ties resolve by authored order.

import type { WorldGraph } from './graph';
import type { GraphEdge } from '../types/graph';
import type { TickEvent } from '../types/gameState';
import type { AmbitionTemplate } from '../types/ambition';
import type { GrievanceTransitionTrace, WantEndedTrace } from '../types/trace';
import type { ConditionContext } from './graphConditions';
import { evaluateGraphCondition, readCulpritStruck, homeSettlementId, climbToLocation } from './graphConditions';
import { checkAbandonment } from './ambitionLifecycle';
import { resolveAmbitionProseFor } from './ambitionProse';
import { emitTrace } from './traceBuffer';
import { isLocationNode } from './sublocationShape';
import { writeGrudge } from './grievance/grudgeEdge';
import { findAmbitionTemplateById } from '../data/ambition-templates';
import {
  SYSTEM_WANT_ENDINGS,
  WANT_ENDING_DEED_CLAUSES,
  WANT_ENDING_GROUP_LINES,
  WANT_ENDING_GROUP_LINE_DEFAULT,
  WANT_ENDING_TOKEN_FALLBACKS,
  getWantEndingRow,
  type SystemWantEndingId,
  type WantEnding,
  type WantEndingOutcome,
} from '../data/want-endings';
import {
  GRIEVANCE_COOL_THRESHOLD,
  WANT_HEAT_WHEN_UNSET,
  GRIEVANCE_HEAT_DECAY_PER_CHECK,
  WANT_COOLS_WHILE_AT_WORK,
  WANT_ENDING_MORE_WORDS,
  WANT_ENDING_SIGNIFICANCE,
  WANT_ENDING_GROUP_MIN,
  WANT_ENDING_GROUP_NAMED,
  WANT_ENDING_OTHERS_WORDS,
  WANT_ENDING_MANY_OTHERS,
  WANT_KINDLE_HEAT_FLOOR,
  WANT_KINDLE_LINE,
  WANT_KINDLE_LINE_MANY,
  WANT_KINDLE_SIGNIFICANCE,
} from '../data/grievance-constants';
import { HARM_CLASS_LABELS, MINT_CLASS_LABELS, classifyMintEvent } from '../data/ambition-minting-rules';
import type { UndertakingHarmClass } from '../types/strategicAction';
import type { StrategicProjectRuntime } from '../types/strategicAction';

export type WantEndingDoor = WantEndedTrace['door'];

/** The template id behind a `pursues` edge, or undefined. */
export function edgeTemplateId(graph: WorldGraph, edge: GraphEdge): string | undefined {
  const id = graph.getNode(edge.target)?.properties.templateId;
  return typeof id === 'string' ? id : undefined;
}

// ─── Words ────────────────────────────────────────────────────────

function nodeName(graph: WorldGraph, id: unknown): string | undefined {
  if (typeof id !== 'string') return undefined;
  const name = graph.getNode(id)?.name;
  return typeof name === 'string' && name.length > 0 ? name : undefined;
}

function capitalise(s: string): string {
  return s.length > 0 ? s[0].toUpperCase() + s.slice(1) : s;
}

/** Fill `{token}`s from `values`, then the fallbacks; an unknown token is dropped. */
function fill(text: string, values: Readonly<Record<string, string | undefined>>): string {
  return text.replace(/\{(\w+)\}/g, (whole, key: string) => {
    if (key in values) return values[key] ?? WANT_ENDING_TOKEN_FALLBACKS[key] ?? '';
    if (key in WANT_ENDING_TOKEN_FALLBACKS) return WANT_ENDING_TOKEN_FALLBACKS[key];
    // THR-2284: `{Home}` at the head of a sentence is `{home}` capitalised — its
    // fallback ("home") would otherwise open a line in lower case.
    const lower = key[0].toLowerCase() + key.slice(1);
    if (lower !== key && !PRONOUN_HEAD_TOKENS.has(key)
      && (lower in values || lower in WANT_ENDING_TOKEN_FALLBACKS)) {
      return capitalise(values[lower] ?? WANT_ENDING_TOKEN_FALLBACKS[lower] ?? '');
    }
    return whole; // a pronoun token — `resolveAmbitionProseFor` fills it next
  });
}

/** Capitalised pronoun tokens `resolveAmbitionProseFor` owns; never filled here. */
const PRONOUN_HEAD_TOKENS: ReadonlySet<string> = new Set(['They', 'Them', 'Their', 'Theirs', 'Themselves']);

/** The minting event's site, climbed to its Location (THR-2284). */
function mintSiteId(graph: WorldGraph, mintedByEventId: unknown): string | undefined {
  if (typeof mintedByEventId !== 'string') return undefined;
  return climbToLocation(graph, graph.getOutgoingEdges(mintedByEventId, 'occurred_at')[0]?.target);
}

/**
 * Every value an ending line can name, read from the edge and the world (THR-2283).
 * Absent values stay undefined and take their worded fallback in `fill`.
 */
function endingTokens(
  graph: WorldGraph,
  holderId: string,
  props: Record<string, unknown>,
  wantPhrase: string,
): Record<string, string | undefined> {
  const mintEvent = typeof props.mintedByEventId === 'string' ? graph.getNode(props.mintedByEventId) : undefined;
  const endEvent = typeof props.endedByEventId === 'string' ? graph.getNode(props.endedByEventId) : undefined;
  // THR-2284: the node a work raised or reached, or the town a holder founded.
  const endNode = nodeName(graph, props.endedByNodeId);
  const base: Record<string, string | undefined> = {
    name: graph.getNode(holderId)?.name || undefined,
    culprit: nodeName(graph, props.culpritAgentId),
    holding: nodeName(graph, mintEvent?.properties.targetNodeId),
    wrong: typeof props.mintedByLabel === 'string' && props.mintedByLabel.length > 0 ? props.mintedByLabel : undefined,
    home: nodeName(graph, homeSettlementId(graph, holderId)),
    place: nodeName(graph, mintSiteId(graph, props.mintedByEventId)),
    work: endNode,
    reached: endNode,
    founded: endNode,
  };
  // The new hand behind a displacement or replacement is the culprit of the event that
  // closed this want — the new grievance's minting harm.
  const newCulprit = nodeName(graph, endEvent?.properties.culpritAgentId);
  const want = fill(wantPhrase, base);
  const clause = typeof endEvent?.properties.harmClass === 'string'
    ? WANT_ENDING_DEED_CLAUSES[endEvent.properties.harmClass]
    : undefined;
  const deedValues = {
    ...base,
    target: nodeName(graph, endEvent?.properties.targetNodeId) ?? base.culprit,
  };
  return {
    ...base,
    newCulprit,
    want,
    Want: capitalise(want),
    deed: clause ? capitalise(fill(clause.chronicle, deedValues)) : undefined,
    deedRow: clause ? fill(clause.storyRow, deedValues) : undefined,
  };
}

/** One rendered line, tokens and pronouns filled. */
function renderLine(graph: WorldGraph, holderId: string, text: string, tokens: Record<string, string | undefined>): string {
  return resolveAmbitionProseFor(fill(text, tokens), graph, holderId);
}

/** A resolved ending: a table row's ending, or a system one. */
interface ResolvedEnding {
  readonly id: string;
  readonly outcome: WantEndingOutcome;
  readonly grudge: boolean;
  readonly chronicle: string;
  readonly storyRow: string;
}

function resolveEnding(templateId: string | undefined, endingId: string): ResolvedEnding | undefined {
  const system = SYSTEM_WANT_ENDINGS[endingId as SystemWantEndingId];
  if (system) {
    return { id: endingId, outcome: 'abandoned', grudge: system.grudge === true, chronicle: system.chronicle, storyRow: system.storyRow };
  }
  const ending = getWantEndingRow(templateId)?.endings.find(e => e.id === endingId);
  return ending
    ? { id: ending.id, outcome: ending.outcome, grudge: ending.grudge === true, chronicle: ending.chronicle, storyRow: ending.storyRow }
    : undefined;
}

/**
 * The Story row for a closed want, from the same table row its chronicle line came
 * from (THR-2283). Undefined when the edge carries no `endedBy` or its template has no
 * row — the caller keeps today's display-name row.
 */
export function describeWantEnding(graph: WorldGraph, edge: GraphEdge, holderId: string): string | undefined {
  const endedBy = edge.properties.endedBy;
  if (typeof endedBy !== 'string') return undefined;
  const templateId = edgeTemplateId(graph, edge);
  const row = getWantEndingRow(templateId);
  const ending = resolveEnding(templateId, endedBy);
  if (!row || !ending) return undefined;
  const tokens = endingTokens(graph, holderId, edge.properties, row.wantPhrase);
  return renderLine(graph, holderId, ending.storyRow, tokens);
}

// ─── The writer ───────────────────────────────────────────────────

export interface CloseWantOptions {
  readonly door: WantEndingDoor;
  /** The deed's outcome node, or for displaced/replaced the new grievance's minting harm. */
  readonly endedByEventId?: string;
  /** Summed harm on the culprit, for the trace. */
  readonly answered?: number;
  /** THR-2284: the node a work raised or reached, or the town founded — the line names it. */
  readonly endedByNodeId?: string;
  /** `true` writes the edge and the trace but returns no event (one line per dead holder). */
  readonly silent?: boolean;
  /** Extra edge properties written with the close (`abandonedReason`, `completedMilestones`). */
  readonly extraProperties?: Record<string, unknown>;
}

export interface CloseWantResult {
  readonly closed: boolean;
  readonly endingId?: string;
  readonly outcome?: WantEndingOutcome;
  readonly event?: TickEvent;
}

function traceTransition(entry: Omit<GrievanceTransitionTrace, 'id' | 'timestamp' | 'category' | 'summary'>): void {
  const payload: Omit<GrievanceTransitionTrace, 'id' | 'timestamp'> = {
    ...entry,
    category: 'grievance_transition',
    summary: `${entry.agentId} grievance ${entry.transition}${entry.detail ? ` — ${entry.detail}` : ''}`,
  };
  emitTrace(payload);
}

/**
 * Close one want by a named ending (THR-2283). The only writer for a want with a row in
 * `WANT_ENDINGS`; also the writer for the three system endings on such a want.
 *
 * A no-op on an edge that is no longer `active` (fail-soft table, last row), and on an
 * ending id the table does not know.
 */
export function closeWant(
  graph: WorldGraph,
  edgeOrId: GraphEdge | string,
  holderId: string,
  tick: number,
  endingId: string,
  options: CloseWantOptions,
): CloseWantResult {
  const edge = graph.getEdge(typeof edgeOrId === 'string' ? edgeOrId : edgeOrId.id);
  if (!edge || edge.properties.status !== 'active') return { closed: false };
  const templateId = edgeTemplateId(graph, edge);
  const row = getWantEndingRow(templateId);
  const ending = resolveEnding(templateId, endingId);
  if (!row || !ending || !templateId) return { closed: false };

  const props: Record<string, unknown> = {
    ...edge.properties,
    ...(options.extraProperties ?? {}),
    status: ending.outcome,
    resolvedTick: tick,
    endedBy: ending.id,
    ...(options.endedByEventId ? { endedByEventId: options.endedByEventId } : {}),
    ...(options.endedByNodeId ? { endedByNodeId: options.endedByNodeId } : {}),
  };
  graph.updateEdge(edge.id, { properties: props });

  const culpritId = typeof props.culpritAgentId === 'string' ? props.culpritAgentId : undefined;
  if (ending.grudge && culpritId) {
    writeGrudge(graph, holderId, culpritId, tick, 'grievance_cooled', {
      sourceEventId: typeof props.mintedByEventId === 'string' ? props.mintedByEventId : undefined,
    });
  }

  const heat = typeof props.heat === 'number' ? props.heat : undefined;
  const mood = props.mood === true;
  const wantTrace: Omit<WantEndedTrace, 'id' | 'timestamp'> = {
    tick,
    category: 'want_ended',
    summary: `${holderId} ${templateId} ended ${ending.id} (${ending.outcome}) via ${options.door}`,
    agentId: holderId,
    templateId,
    endedBy: ending.id,
    outcome: ending.outcome,
    door: options.door,
    ...(options.endedByEventId ? { endedByEventId: options.endedByEventId } : {}),
    ...(culpritId ? { culpritAgentId: culpritId } : {}),
    ...(heat !== undefined ? { heat } : {}),
    ...(options.answered !== undefined ? { answered: options.answered } : {}),
    mood,
  };
  emitTrace(wantTrace);

  // The vendetta's own transition keeps firing, so its existing readers lose nothing.
  if (props.grievance === true) {
    if (ending.outcome === 'completed') {
      traceTransition({ tick, agentId: holderId, transition: 'satisfied', culpritAgentId: culpritId, heat, detail: ending.id });
    } else if (ending.id === 'went_cold') {
      traceTransition({ tick, agentId: holderId, transition: 'demoted_to_grudge', culpritAgentId: culpritId, heat, detail: 'heat fell to the cooling threshold' });
    }
  }

  // THR-2285: a mood ends with its Story row (the edge write above) and no line — the
  // world never promised it.
  if (options.silent || mood) return { closed: true, endingId: ending.id, outcome: ending.outcome };

  const tokens = endingTokens(graph, holderId, props, row.wantPhrase);
  return {
    closed: true,
    endingId: ending.id,
    outcome: ending.outcome,
    event: endingEvent(graph, holderId, tick, edge.id, ending, renderLine(graph, holderId, ending.chronicle, tokens), props.grievance === true),
  };
}

function endingEvent(
  graph: WorldGraph,
  holderId: string,
  tick: number,
  edgeId: string,
  ending: Pick<ResolvedEnding, 'outcome'>,
  message: string,
  vendetta: boolean,
): TickEvent {
  void graph;
  return {
    // Deterministic and unique: one edge closes at most once.
    id: `want_end_${edgeId}_${tick}`,
    tick,
    // alert-chronicle: ambition_completed, ambition_abandoned
    type: ending.outcome === 'completed' ? 'ambition_completed' : 'ambition_abandoned',
    message,
    significance: vendetta ? WANT_ENDING_SIGNIFICANCE.vendetta : WANT_ENDING_SIGNIFICANCE[ending.outcome],
    actorId: holderId,
    notification: ending.outcome === 'completed'
      ? { channel: 'alert', icon: 'discovery' }
      // THR-2283 (the slice's browser check): the dilemma crossroads read as a choice
      // waiting on the player; an unkept want is a cost, drawn as a scar.
      : { channel: 'alert', icon: 'unkept' },
  };
}

// ─── The rule ─────────────────────────────────────────────────────

export interface EvaluateWantEndingsOptions {
  readonly door: 'milestone_pass' | 'work_completion';
  /**
   * THR-2284, work door only: the node the work raised or reached. A completion whose
   * every op failed passes `workDone: false` and earns no "work" ending — nothing was
   * raised, so nothing was rebuilt.
   */
  readonly workNodeId?: string;
  readonly workDone?: boolean;
  readonly reachShare?: ConditionContext['reachShare'];
  /** Extra properties written with the close (the pass carries `completedMilestones`). */
  readonly extraProperties?: Record<string, unknown>;
}

/** Context for one edge: its own properties, and its own assignment as the window. */
function edgeContext(edge: GraphEdge, tick: number, reachShare?: ConditionContext['reachShare']): ConditionContext {
  return {
    currentTick: tick,
    windowStartTick: typeof edge.properties.assignedTick === 'number' ? edge.properties.assignedTick : 0,
    pursuesProperties: edge.properties,
    ...(reachShare ? { reachShare } : {}),
  };
}

/**
 * The settlement the holder founded at or after `since`, newest first (THR-2284) — the
 * town a **founded** ending names. Reads the holder's own incoming `constructed_by`
 * edges, never a scan of locations.
 */
function foundedSince(graph: WorldGraph, holderId: string, since: number, types: readonly string[]): string | undefined {
  let best: { id: string; tick: number } | undefined;
  for (const e of graph.getIncomingEdges(holderId, 'constructed_by')) {
    const tick = e.properties.tick;
    const node = graph.getNode(e.source);
    // The town, never a hall or mill raised inside it later (the place tier only), nor
    // a route's identity node: only the kinds the condition asked for.
    if (typeof tick !== 'number' || tick < since || !isLocationNode(node)) continue;
    const sub = node?.properties.locationSubtype ?? node?.properties.locationType;
    if (typeof sub !== 'string' || !types.includes(sub)) continue;
    if (!best || tick > best.tick || (tick === best.tick && e.source.localeCompare(best.id) < 0)) {
      best = { id: e.source, tick };
    }
  }
  return best?.id;
}

function endingHolds(
  graph: WorldGraph,
  ending: WantEnding,
  template: AmbitionTemplate,
  holderId: string,
  context: ConditionContext,
  options: EvaluateWantEndingsOptions,
): { holds: boolean; deedEventId?: string; answered?: number; nodeId?: string } {
  switch (ending.trigger.kind) {
    case 'cooling':
      return { holds: false }; // the cooling exit is the decay step's, never the rule's
    case 'work':
      return options.door === 'work_completion' && options.workDone !== false
        ? { holds: true, ...(options.workNodeId ? { nodeId: options.workNodeId } : {}) }
        : { holds: false };
    case 'template_abandonment':
      return { holds: checkAbandonment(template, graph, holderId, context) };
    case 'condition': {
      const c = ending.trigger.condition;
      if (c.type === 'grievance_culprit_struck') {
        const reading = readCulpritStruck(graph, holderId, c.harmClasses, context);
        return { holds: reading.struck, deedEventId: reading.deedEventId, answered: reading.answered };
      }
      const holds = evaluateGraphCondition(c, graph, holderId, context);
      if (holds && c.type === 'agent_controls_location' && c.foundedBySelf) {
        const types = typeof c.locationType === 'string' ? [c.locationType] : c.locationType;
        const nodeId = foundedSince(graph, holderId, c.sinceWindow ? (context.windowStartTick ?? 0) : 0, types);
        return { holds, ...(nodeId ? { nodeId } : {}) };
      }
      return { holds };
    }
  }
}

/**
 * Close a want by the first of its template's endings whose trigger holds (THR-2283).
 * A no-op on an edge already closed, on a template with no row, or when nothing holds.
 */
export function evaluateWantEndings(
  graph: WorldGraph,
  edgeOrId: GraphEdge | string,
  holderId: string,
  tick: number,
  options: EvaluateWantEndingsOptions,
): CloseWantResult {
  const edge = graph.getEdge(typeof edgeOrId === 'string' ? edgeOrId : edgeOrId.id);
  if (!edge || edge.properties.status !== 'active') return { closed: false };
  const templateId = edgeTemplateId(graph, edge);
  const row = getWantEndingRow(templateId);
  const template = templateId ? findAmbitionTemplateById(templateId) : undefined;
  if (!row || !template) return { closed: false };

  const context = edgeContext(edge, tick, options.reachShare);
  for (const ending of row.endings) {
    const reading = endingHolds(graph, ending, template, holderId, context, options);
    if (!reading.holds) continue;
    return closeWant(graph, edge, holderId, tick, ending.id, {
      door: options.door,
      ...(reading.deedEventId ? { endedByEventId: reading.deedEventId } : {}),
      ...(reading.nodeId ? { endedByNodeId: reading.nodeId } : {}),
      ...(reading.answered !== undefined && reading.answered > 0 ? { answered: reading.answered } : {}),
      ...(options.extraProperties ? { extraProperties: options.extraProperties } : {}),
    });
  }
  return { closed: false };
}

/**
 * The holder's active want, under this ambition template, whose template has an ending
 * row (THR-2283) — what the work-completion door evaluates. `ambitionId` on a project is
 * the *template* id, as `findGrievanceForAmbitionTemplate` documents.
 */
export function findWantWithEndingsForTemplate(
  graph: WorldGraph,
  holderId: string,
  ambitionTemplateId: string | undefined,
): GraphEdge | undefined {
  if (!ambitionTemplateId || !getWantEndingRow(ambitionTemplateId)) return undefined;
  return graph.getOutgoingEdges(holderId, 'pursues').find(
    e => e.properties.status === 'active' && edgeTemplateId(graph, e) === ambitionTemplateId,
  );
}

/** The template's cooling ending id, when its row has one. */
export function coolingEndingId(templateId: string | undefined): string | undefined {
  return getWantEndingRow(templateId)?.endings.find(e => e.trigger.kind === 'cooling')?.id;
}

/**
 * Cool one want with an ending row by a milestone pass, closing it by its template's
 * cooling ending when it goes cold (THR-2283). The same curve a grievance has always
 * had (`GRIEVANCE_HEAT_DECAY_PER_CHECK` down to `GRIEVANCE_COOL_THRESHOLD`).
 *
 * Fail-soft: heat missing or not finite reads as already at the floor, so the want ends
 * by its cooling ending rather than living for ever (plan § Fail-soft table).
 */
export function coolWant(
  graph: WorldGraph,
  edge: GraphEdge,
  holderId: string,
  tick: number,
  /** The world's projects; absent means the at-work pause does not apply (fail-soft). */
  projects?: ReadonlyArray<Pick<StrategicProjectRuntime, 'actorId' | 'ambitionId' | 'status'>>,
): CloseWantResult {
  // Decision 5: no cooling on a pass where the holder is at work in the want's name.
  if (!WANT_COOLS_WHILE_AT_WORK && projects) {
    const templateId = edgeTemplateId(graph, edge);
    if (templateId && projects.some(p => p.status === 'active' && p.actorId === holderId && p.ambitionId === templateId)) {
      return { closed: false };
    }
  }
  const raw = edge.properties.heat;
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    // Minted without heat: seed it this pass rather than reading it as already cold.
    graph.updateEdge(edge.id, { properties: { ...edge.properties, heat: WANT_HEAT_WHEN_UNSET } });
    return { closed: false };
  }
  const heat = raw;
  const cooled = heat - GRIEVANCE_HEAT_DECAY_PER_CHECK;
  const endingId = coolingEndingId(edgeTemplateId(graph, edge));
  if (cooled > GRIEVANCE_COOL_THRESHOLD || !endingId) {
    graph.updateEdge(edge.id, { properties: { ...edge.properties, heat: Math.max(0, cooled) } });
    return { closed: false };
  }
  graph.updateEdge(edge.id, { properties: { ...edge.properties, heat: cooled } });
  return closeWant(graph, edge.id, holderId, tick, endingId, { door: 'cooling' });
}

/**
 * Close every active want with an ending row held by a holder who is gone (THR-2283,
 * decision 8). One chronicle line per dead holder, naming the hottest want and counting
 * the rest in words; each want still gets its own Story row and trace.
 */
export function closeWantsOfTheDead(graph: WorldGraph, holderId: string, tick: number): TickEvent | undefined {
  const open = graph.getOutgoingEdges(holderId, 'pursues').filter(
    e => e.properties.status === 'active' && getWantEndingRow(edgeTemplateId(graph, e)) !== undefined,
  );
  if (open.length === 0) return undefined;
  const heatOf = (e: GraphEdge): number => (typeof e.properties.heat === 'number' ? e.properties.heat : 0);
  const ordered = [...open].sort((a, b) => heatOf(b) - heatOf(a) || a.id.localeCompare(b.id));
  // THR-2285: the line names only wants the world was told of; moods close silently.
  const told = ordered.filter(e => e.properties.mood !== true);
  for (const e of ordered) closeWant(graph, e, holderId, tick, 'died', { door: 'death', silent: true });
  if (told.length === 0) return undefined;
  const hottest = told[0];

  const closed = graph.getEdge(hottest.id) ?? hottest;
  const row = getWantEndingRow(edgeTemplateId(graph, closed));
  if (!row) return undefined;
  const more = told.length - 1;
  const tokens = {
    ...endingTokens(graph, holderId, closed.properties, row.wantPhrase),
    more: WANT_ENDING_MORE_WORDS[more] ?? 'more things',
  };
  const text = more > 0 && SYSTEM_WANT_ENDINGS.died.chronicleMany
    ? SYSTEM_WANT_ENDINGS.died.chronicleMany
    : SYSTEM_WANT_ENDINGS.died.chronicle;
  return endingEvent(graph, holderId, tick, hottest.id, { outcome: 'abandoned' }, renderLine(graph, holderId, text, tokens), closed.properties.grievance === true);
}


// ─── Grouped cooling lines (THR-2284) ─────────────────────────────

/** One want that went cold on this pass, and the line it would raise on its own. */
export interface CoolingClosure {
  readonly edgeId: string;
  readonly holderId: string;
  readonly event: TickEvent;
}

/**
 * The minting event as a phrase and its class (THR-2284): "the bloodshed at
 * Thornhaven" (a Reach class), "the razing of Dunmar" (a harm class). Never the
 * provenance label with its "— Hesk's work" tail, which reads wrongly as a subject.
 */
function mintingEventPhrase(
  graph: WorldGraph,
  eventId: string,
  fallbackLabel: string | undefined,
): { phrase: string | undefined; cls: string | undefined } {
  const ev = graph.getNode(eventId);
  const loc = nodeName(graph, graph.getOutgoingEdges(eventId, 'occurred_at')[0]?.target);
  if (ev?.properties.eventType === 'undertaking_outcome' && typeof ev.properties.harmClass === 'string') {
    const stem = HARM_CLASS_LABELS[ev.properties.harmClass as UndertakingHarmClass];
    if (stem) return { phrase: loc ? `${stem} of ${loc}` : stem, cls: ev.properties.harmClass };
  }
  if (ev?.properties.eventType === 'encounter_outcome') {
    const cls = classifyMintEvent(ev.properties.reachTested as string | undefined);
    if (cls) return { phrase: loc ? `${MINT_CLASS_LABELS[cls]} at ${loc}` : MINT_CLASS_LABELS[cls], cls };
  }
  const trimmed = fallbackLabel?.split(' — ')[0]?.split(', done to ')[0];
  return { phrase: trimmed && trimmed.length > 0 ? trimmed : undefined, cls: undefined };
}

/** "Lirik", "Lirik and Mara", "Lirik, Mara and Hesk", "Lirik, Mara and three others". */
function holderNames(names: readonly string[]): string {
  if (names.length <= WANT_ENDING_GROUP_NAMED + 1) {
    return names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  }
  const rest = names.length - WANT_ENDING_GROUP_NAMED;
  const others = WANT_ENDING_OTHERS_WORDS[rest] ?? WANT_ENDING_MANY_OTHERS;
  return `${names.slice(0, WANT_ENDING_GROUP_NAMED).join(', ')} and ${others}`;
}

/**
 * Thin the cooling lines of one pass (THR-2284, plan § How often an ending line fires).
 * Wants minted by one event open at the same heat and go cold together; when
 * `WANT_ENDING_GROUP_MIN` or more of them do so on one pass they share one line, and
 * every other closure keeps its own — a vendetta always does, because its line says
 * the grudge stays. The edges are already closed — each holder keeps
 * their own Story row; only the chronicle is thinned.
 *
 * Order is stable: groups and singles come out in the order their first closure came in.
 */
export function groupCoolingLines(graph: WorldGraph, closures: readonly CoolingClosure[], tick: number): TickEvent[] {
  const byEvent = new Map<string, CoolingClosure[]>();
  const order: Array<CoolingClosure | string> = [];
  for (const c of closures) {
    const edgeProps = graph.getEdge(c.edgeId)?.properties;
    const mintedBy = edgeProps?.mintedByEventId;
    // A vendetta's cooling line says the grudge stays; a shared "let it lie" would
    // contradict the grudge edge just written. Vendettas keep their own lines.
    if (typeof mintedBy !== 'string' || edgeProps?.grievance === true) { order.push(c); continue; }
    const list = byEvent.get(mintedBy);
    if (list) list.push(c);
    else { byEvent.set(mintedBy, [c]); order.push(mintedBy); }
  }
  const out: TickEvent[] = [];
  for (const entry of order) {
    if (typeof entry !== 'string') { out.push(entry.event); continue; }
    const group = byEvent.get(entry) ?? [];
    if (group.length < WANT_ENDING_GROUP_MIN) { for (const c of group) out.push(c.event); continue; }
    const first = graph.getEdge(group[0].edgeId);
    const label = typeof first?.properties.mintedByLabel === 'string' ? first.properties.mintedByLabel : undefined;
    const { phrase, cls } = mintingEventPhrase(graph, entry, label);
    const names = group.map(c => graph.getNode(c.holderId)?.name || WANT_ENDING_TOKEN_FALLBACKS.name);
    const text = (cls ? WANT_ENDING_GROUP_LINES[cls] : undefined) ?? WANT_ENDING_GROUP_LINE_DEFAULT;
    const message = text
      .replace('{Event}', capitalise(phrase ?? WANT_ENDING_TOKEN_FALLBACKS.event))
      .replace('{names}', holderNames(names));
    const allCompleted = group.every(c => c.event.type === 'ambition_completed');
    // alert-chronicle: ambition_completed, ambition_abandoned
    out.push({
      ...group[0].event,
      id: `want_end_group_${entry}_${tick}`,
      type: allCompleted ? 'ambition_completed' : 'ambition_abandoned',
      message,
      significance: Math.max(...group.map(c => c.event.significance)),
      notification: allCompleted ? { channel: 'alert', icon: 'discovery' } : { channel: 'alert', icon: 'unkept' },
    });
  }
  return out;
}


// ─── Moods (THR-2285) ─────────────────────────────────────────────

/** Is this edge a minted want carried as a mood? */
export function isMoodEdge(edge: GraphEdge): boolean {
  return edge.properties.mood === true;
}

/**
 * Can this edge be a mood? A minted want (`mintedByEventId`) whose template has an
 * ending row — the nine event-born templates. An everyday want the holder chose for
 * themselves is never a mood.
 */
export function canBeMood(graph: WorldGraph, edge: GraphEdge): boolean {
  return edge.properties.status === 'active'
    && typeof edge.properties.mintedByEventId === 'string'
    && getWantEndingRow(edgeTemplateId(graph, edge)) !== undefined;
}

/** Mark an active minted want as a mood (THR-2285). Returns whether it changed. */
export function markWantAsMood(graph: WorldGraph, edgeId: string): boolean {
  const edge = graph.getEdge(edgeId);
  if (!edge || !canBeMood(graph, edge) || isMoodEdge(edge)) return false;
  graph.updateEdge(edge.id, { properties: { ...edge.properties, mood: true } });
  return true;
}

/**
 * Kindle a mood into a want (THR-2285): the flag comes off and heat rises to at least
 * `WANT_KINDLE_HEAT_FLOOR`. Returns whether it changed. The caller raises the toast,
 * one per mortal per pass (`kindleToast`).
 */
export function kindleMood(graph: WorldGraph, edgeId: string, tick: number): boolean {
  const edge = graph.getEdge(edgeId);
  if (!edge || edge.properties.status !== 'active' || !isMoodEdge(edge)) return false;
  // Only a warm mood kindles. One at or under the floor is the cooling pass's to end; an
  // unset heat reads as warm (the cooling pass would seed it, never close it).
  const raw = edge.properties.heat;
  if (typeof raw === 'number' && Number.isFinite(raw) && raw <= GRIEVANCE_COOL_THRESHOLD) return false;
  const heat = typeof raw === 'number' && Number.isFinite(raw) ? raw : 0;
  // `updateEdge` merges properties, so the flag is cleared by writing `undefined` —
  // every reader asks `mood === true`.
  graph.updateEdge(edge.id, {
    properties: { mood: undefined, heat: Math.max(heat, WANT_KINDLE_HEAT_FLOOR), kindledTick: tick },
  });
  return true;
}

/**
 * The one toast for a mortal whose moods kindled this pass (THR-2285): names the hottest
 * as heat stood before kindling (ties by edge id), and counts the rest in words.
 * Undefined for an empty list.
 */
export function kindleToast(
  graph: WorldGraph,
  holderId: string,
  tick: number,
  kindled: ReadonlyArray<{ edgeId: string; heatBefore: number }>,
): TickEvent | undefined {
  if (kindled.length === 0) return undefined;
  const ordered = [...kindled].sort((a, b) => b.heatBefore - a.heatBefore || a.edgeId.localeCompare(b.edgeId));
  const first = graph.getEdge(ordered[0].edgeId);
  if (!first) return undefined;
  const templateId = edgeTemplateId(graph, first);
  const template = templateId ? findAmbitionTemplateById(templateId) : undefined;
  const want = template?.displayName ?? nodeName(graph, first.target) ?? 'what they carried';
  const more = ordered.length - 1;
  const text = more > 0 ? WANT_KINDLE_LINE_MANY : WANT_KINDLE_LINE;
  const message = renderLine(graph, holderId, text, {
    name: graph.getNode(holderId)?.name || undefined,
    want,
    more: WANT_ENDING_MORE_WORDS[more] ?? 'more things',
  });
  return {
    id: `want_kindle_${holderId}_${tick}`,
    tick,
    type: 'ambition_assigned',
    message,
    significance: WANT_KINDLE_SIGNIFICANCE,
    actorId: holderId,
    notification: { channel: 'toast' },
  };
}
