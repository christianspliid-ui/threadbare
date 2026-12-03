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
import { evaluateGraphCondition, readCulpritStruck } from './graphConditions';
import { checkAbandonment } from './ambitionLifecycle';
import { resolveAmbitionProseFor } from './ambitionProse';
import { emitTrace } from './traceBuffer';
import { writeGrudge } from './grievance/grudgeEdge';
import { findAmbitionTemplateById } from '../data/ambition-templates';
import {
  SYSTEM_WANT_ENDINGS,
  WANT_ENDING_DEED_CLAUSES,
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
} from '../data/grievance-constants';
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
    return whole; // a pronoun token — `resolveAmbitionProseFor` fills it next
  });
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
  const base: Record<string, string | undefined> = {
    name: graph.getNode(holderId)?.name || undefined,
    culprit: nodeName(graph, props.culpritAgentId),
    holding: nodeName(graph, mintEvent?.properties.targetNodeId),
    wrong: typeof props.mintedByLabel === 'string' && props.mintedByLabel.length > 0 ? props.mintedByLabel : undefined,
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
  };
  graph.updateEdge(edge.id, { properties: props });

  const culpritId = typeof props.culpritAgentId === 'string' ? props.culpritAgentId : undefined;
  if (ending.grudge && culpritId) {
    writeGrudge(graph, holderId, culpritId, tick, 'grievance_cooled', {
      sourceEventId: typeof props.mintedByEventId === 'string' ? props.mintedByEventId : undefined,
    });
  }

  const heat = typeof props.heat === 'number' ? props.heat : undefined;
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
    mood: false,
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

  if (options.silent) return { closed: true, endingId: ending.id, outcome: ending.outcome };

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

function endingHolds(
  graph: WorldGraph,
  ending: WantEnding,
  template: AmbitionTemplate,
  holderId: string,
  context: ConditionContext,
  door: EvaluateWantEndingsOptions['door'],
): { holds: boolean; deedEventId?: string; answered?: number } {
  switch (ending.trigger.kind) {
    case 'cooling':
      return { holds: false }; // the cooling exit is the decay step's, never the rule's
    case 'work':
      return { holds: door === 'work_completion' };
    case 'template_abandonment':
      return { holds: checkAbandonment(template, graph, holderId, context) };
    case 'condition': {
      const c = ending.trigger.condition;
      if (c.type === 'grievance_culprit_struck') {
        const reading = readCulpritStruck(graph, holderId, c.harmClasses, context);
        return { holds: reading.struck, deedEventId: reading.deedEventId, answered: reading.answered };
      }
      return { holds: evaluateGraphCondition(c, graph, holderId, context) };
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
    const reading = endingHolds(graph, ending, template, holderId, context, options.door);
    if (!reading.holds) continue;
    return closeWant(graph, edge, holderId, tick, ending.id, {
      door: options.door,
      ...(reading.deedEventId ? { endedByEventId: reading.deedEventId } : {}),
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
  const hottest = ordered[0];
  for (const e of ordered) closeWant(graph, e, holderId, tick, 'died', { door: 'death', silent: true });

  const closed = graph.getEdge(hottest.id) ?? hottest;
  const row = getWantEndingRow(edgeTemplateId(graph, closed));
  if (!row) return undefined;
  const more = ordered.length - 1;
  const tokens = {
    ...endingTokens(graph, holderId, closed.properties, row.wantPhrase),
    more: WANT_ENDING_MORE_WORDS[more] ?? 'more things',
  };
  const text = more > 0 && SYSTEM_WANT_ENDINGS.died.chronicleMany
    ? SYSTEM_WANT_ENDINGS.died.chronicleMany
    : SYSTEM_WANT_ENDINGS.died.chronicle;
  return endingEvent(graph, holderId, tick, hottest.id, { outcome: 'abandoned' }, renderLine(graph, holderId, text, tokens), closed.properties.grievance === true);
}
