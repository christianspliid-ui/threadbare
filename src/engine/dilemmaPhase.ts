/**
 * What people who know each other do to and for each other between scenes.
 *
 * When a mortal finishes something, they may also have dealings with somebody they have a tie
 * to: the two trust, cheat or avoid each other (`resolveDilemma`), the tie warms or cools, and
 * the Chronicle says what was done (`DILEMMA_STAKES_PROSE`).
 *
 * The other person used to be drawn from the whole world. Almost no such pair knew each other,
 * so no tie ever moved, and a sixth of the Chronicle was about strangers (read 2026-12-26 in a
 * played age). A mortal with no ties has no dealings.
 *
 * Every edge keeps its log from its source's side, so each of the two reads their own moves.
 *
 * Determinism: seeded from the world seed, the tick and the event's place in the tick.
 * Fail-soft: an event with no living mortal behind it, or no tie that is rested, writes nothing.
 */

import { ENEMY_SENTIMENT_THRESHOLD } from '../data/effect-constants';
import { DILEMMA_STAKES_PROSE, type DilemmaProseEntry } from '../data/narrative-content';
import { mulberry32 } from '../lib/prng';
import type { GameState, TickEvent } from '../types/gameState';
import type { GraphEdge, GraphNode } from '../types/graph';
import {
  DEFAULT_REPUTATION,
  DILEMMA_PAIR_REST_TICKS,
  DILEMMA_STAKES_THRESHOLD,
  DILEMMA_STAKES_WORD_HIGH,
  DILEMMA_STAKES_WORD_MEDIUM,
  type CooperationStrategy,
  type InteractionRecord,
} from '../types/disposition';
import type { ReachDomain } from '../types/traits';
import { readAgreement } from './agreementShape';
import { applyDilemmaEffects, computeStakes, logInteraction, resolveDilemma } from './disposition';
import type { WorldGraph } from './graph';
import { isAgentGone } from './groups/groupQueries';

/** Map Creation Sphere to Reach Domain for dilemma stakes computation. */
const SPHERE_TO_DOMAIN: Readonly<Record<string, ReachDomain>> = {
  force: 'iron',
  matter: 'gold',
  energy: 'veil',
  life: 'heart',
  mind: 'shadow',
  spirit: 'heart',
  time: 'star',
  entropy: 'shadow',
};
const DEFAULT_SPHERE = 'force';
const DEFAULT_STRATEGY: CooperationStrategy = 'tit-for-tat';
const DEFAULT_STRENGTH = 0.5;
const NAME_SLOT = /\{(?:actor|target)\}/u;

/** Two people and the edges that tie them: one each way, or only one. */
interface Tie {
  readonly other: GraphNode;
  readonly edges: readonly GraphEdge[];
}

const clamp = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));
const logOf = (edge: GraphEdge): InteractionRecord[] => (edge.properties?.interactionLog as InteractionRecord[] | undefined) ?? [];

/** A log told from the other side. */
function fromTheOtherSide(log: readonly InteractionRecord[]): InteractionRecord[] {
  return log.map(record => ({ ...record, actorMove: record.targetMove, targetMove: record.actorMove }));
}

/** What `selfId` remembers of a tie: their own edge, or the other's edge read from their side. */
function historyFor(tie: Tie, selfId: string): InteractionRecord[] {
  const own = tie.edges.find(edge => edge.source === selfId);
  return own ? logOf(own) : fromTheOtherSide(logOf(tie.edges[0]));
}

/** How the two feel about it, taken from the colder side. */
function sentimentOf(tie: Tie): number {
  return Math.min(...tie.edges.map(edge => Number(edge.properties?.sentiment ?? 0)));
}

/** The living people a mortal has a tie to that has rested, in graph order. */
export function restedTies(graph: WorldGraph, actorId: string, tick: number): Tie[] {
  const byOther = new Map<string, GraphEdge[]>();
  const add = (otherId: string, edge: GraphEdge): void => {
    if (otherId === actorId || readAgreement(edge.properties)) return;
    byOther.set(otherId, [...(byOther.get(otherId) ?? []), edge]);
  };
  for (const edge of graph.getOutgoingEdges(actorId, 'relates_to')) add(edge.target, edge);
  for (const edge of graph.getIncomingEdges(actorId, 'relates_to')) add(edge.source, edge);

  const ties: Tie[] = [];
  for (const [otherId, edges] of byOther) {
    const other = graph.getNode(otherId);
    if (other?.type !== 'actor' || other.properties?.actorType !== 'individual' || isAgentGone(other)) continue;
    const lastDealt = Math.max(...edges.flatMap(edge => logOf(edge).map(record => record.tick)), Number.NEGATIVE_INFINITY);
    if (tick - lastDealt >= DILEMMA_PAIR_REST_TICKS) ties.push({ other, edges });
  }
  return ties;
}

/** Two people who are enemies do not trust each other, whatever they do with everyone else. */
function strategyToward(node: GraphNode, sentiment: number): CooperationStrategy {
  const strategy = (node.properties?.cooperationStrategy as CooperationStrategy | undefined) ?? DEFAULT_STRATEGY;
  return sentiment <= ENEMY_SENTIMENT_THRESHOLD && strategy !== 'always-cooperate' ? 'always-defect' : strategy;
}

/** The longest run of words in a line that holds no name: enough to know the line again. */
function wordsOf(line: string): string {
  return line.split(NAME_SLOT).reduce((longest, part) => (part.length > longest.length ? part : longest), '');
}

/** Serious dealings can still be about a small thing, so the line for them may be either. */
function linesFor(outcome: string, stakes: number): readonly DilemmaProseEntry[] {
  const lines = (word: string): readonly DilemmaProseEntry[] => DILEMMA_STAKES_PROSE[`${outcome}.${word}`] ?? [];
  if (stakes > DILEMMA_STAKES_WORD_HIGH) return lines('high');
  return stakes > DILEMMA_STAKES_WORD_MEDIUM ? [...lines('low'), ...lines('medium')] : lines('low');
}

/** Every line this mortal has been told in, with anybody. */
function linesAlreadyTold(graph: WorldGraph, actorId: string): ReadonlySet<string> {
  const edges = [...graph.getOutgoingEdges(actorId, 'relates_to'), ...graph.getIncomingEdges(actorId, 'relates_to')];
  return new Set(edges.flatMap(edge => logOf(edge).flatMap(record => record.told ?? [])));
}

/** "the Merchant" opens a sentence as "The Merchant". */
function tellOf(line: string, actorName: string, targetName: string): string {
  return line
    .replace(/\{actor\}/gu, actorName)
    .replace(/\{target\}/gu, targetName)
    .replace(/(^|[.!?]\s+)(\p{Ll})/gu, (_match, before: string, letter: string) => before + letter.toUpperCase());
}

export function phaseDilemmaDetection(state: GameState): Partial<GameState> {
  const { graph, tick } = state;
  const events: TickEvent[] = [];
  const told = (state.recentEvents ?? []).filter(event => event.type === 'dilemma_resolved').map(event => event.message);

  state.tickEvents.filter(event => event.type === 'agent_action_resolved').forEach((event, index) => {
    const actor = event.actorId ? graph.getNode(event.actorId) : undefined;
    if (actor?.type !== 'actor' || actor.properties?.actorType !== 'individual' || isAgentGone(actor)) return;

    const ties = restedTies(graph, actor.id, tick);
    if (ties.length === 0) return;
    const rng = mulberry32(state.seed + tick * 41 + index);
    const tie = ties[Math.floor(rng() * ties.length)];
    const target = tie.other;

    const sphere = event.sphere ?? DEFAULT_SPHERE;
    const domain = SPHERE_TO_DOMAIN[sphere] ?? 'stone';
    const leads = actor.properties?.isFactionLeader === true || target.properties?.isFactionLeader === true;
    // The gate leaves the feeling out, or the pairs who feel most would deal the most and drift further.
    if (computeStakes(domain, 0, leads, false) < DILEMMA_STAKES_THRESHOLD) return;
    const sentiment = sentimentOf(tie);
    const stakes = computeStakes(domain, sentiment, leads, false);

    const dilemma = resolveDilemma(
      actor.id, target.id,
      strategyToward(actor, sentiment), strategyToward(target, sentiment),
      historyFor(tie, actor.id), historyFor(tie, target.id),
      tick, sphere, stakes,
    );
    const effects = applyDilemmaEffects(dilemma.outcome);

    const mine = linesAlreadyTold(graph, actor.id);
    const fresh = linesFor(dilemma.outcome, stakes)
      .filter(entry => !mine.has(entry.phraseId) && !told.some(message => message.includes(wordsOf(entry.text))));
    const line = fresh[Math.floor(rng() * fresh.length)];

    for (const edge of tie.edges) {
      const own = edge.source === actor.id;
      graph.updateEdge(edge.id, {
        properties: {
          ...edge.properties,
          sentiment: clamp(Number(edge.properties?.sentiment ?? 0) + effects.sentimentDelta, -1, 1),
          strength: clamp(Number(edge.properties?.strength ?? DEFAULT_STRENGTH) + effects.strengthDelta, 0, 1),
          interactionLog: logInteraction(
            logOf(edge), tick,
            own ? dilemma.actorMove : dilemma.targetMove,
            own ? dilemma.targetMove : dilemma.actorMove,
            dilemma.context, stakes,
          ).map(record => (record.tick === tick && line ? { ...record, told: line.phraseId } : record)),
        },
      });
    }
    for (const [node, delta] of [[actor, effects.actorRepDelta], [target, effects.targetRepDelta]] as const) {
      node.properties.reputationScore = clamp(Number(node.properties.reputationScore ?? DEFAULT_REPUTATION) + delta, 0, 1);
    }

    if (!line) return;
    const message = tellOf(line.text, actor.name, target.name);
    told.push(message);
    events.push({
      id: `dilemma_${tick}_${index}`,
      tick,
      type: 'dilemma_resolved',
      message,
      sphere: event.sphere,
      significance: stakes,
      actorId: actor.id,
    });
  });

  return { tickEvents: [...state.tickEvents, ...events] };
}
