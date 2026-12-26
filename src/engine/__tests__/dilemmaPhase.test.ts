import { describe, it, expect } from 'vitest';
import { WorldGraph } from '../graph';
import { phaseDilemmaDetection } from '../dilemmaPhase';
import { DILEMMA_STAKES_PROSE } from '../../data/narrative-content';
import { DILEMMA_PAIR_REST_TICKS, type InteractionRecord } from '../../types/disposition';
import type { GameState, TickEvent } from '../../types/gameState';

const TICK = 200;

/** Mara knows Joss; Teld is alive, near, and a stranger to both. */
function worldOf(sentiment = 0.2, strategies: { mara?: string; joss?: string } = {}): WorldGraph {
  const graph = new WorldGraph();
  for (const [id, name, cooperationStrategy] of [['mara', 'Mara', strategies.mara], ['joss', 'Joss', strategies.joss], ['teld', 'Teld', undefined]] as const) {
    graph.addNode({ id, type: 'actor', name, properties: { actorType: 'individual', ...(cooperationStrategy ? { cooperationStrategy } : {}) } } as never);
  }
  for (const [source, target] of [['mara', 'joss'], ['joss', 'mara']] as const) {
    graph.addEdge({ id: `${source}_${target}`, type: 'relates_to', source, target, properties: { sentiment, strength: 0.5 } } as never);
  }
  return graph;
}

function stateOf(graph: WorldGraph, actorId = 'mara', tick = TICK, recentEvents: TickEvent[] = []): GameState {
  return {
    graph, tick, seed: 7, recentEvents,
    tickEvents: [{ id: 'e', tick, type: 'agent_action_resolved', message: 'Mara mended a gate.', sphere: 'force', significance: 0.5, actorId }],
  } as unknown as GameState;
}

const told = (state: GameState): TickEvent[] => (phaseDilemmaDetection(state).tickEvents ?? []).filter(e => e.type === 'dilemma_resolved');
const logOf = (graph: WorldGraph, id: string): InteractionRecord[] => graph.getEdge(id)!.properties.interactionLog as InteractionRecord[];

describe('dealings between people who know each other', () => {
  it('names the person the mortal knows, and warms the tie on both sides', () => {
    const graph = worldOf();
    const [event] = told(stateOf(graph));
    expect(event.message).toContain('Mara');
    expect(event.message).toContain('Joss');
    for (const id of ['mara_joss', 'joss_mara']) expect(Number(graph.getEdge(id)!.properties.sentiment)).toBeGreaterThan(0.2);
  });

  it('a mortal who knows nobody has no dealings', () => {
    const graph = worldOf();
    expect(told(stateOf(graph, 'teld'))).toEqual([]);
    expect(graph.getNode('teld')!.properties.reputationScore).toBeUndefined();
  });

  it('the dead have no dealings', () => {
    const graph = worldOf();
    graph.updateNode('joss', { properties: { ...graph.getNode('joss')!.properties, isDead: true, deceased: true, status: 'dead' } });
    expect(told(stateOf(graph))).toEqual([]);
  });

  it('a pair rests before it deals again, whichever of the two acts', () => {
    const graph = worldOf();
    expect(told(stateOf(graph))).toHaveLength(1);
    expect(told(stateOf(graph, 'joss', TICK + DILEMMA_PAIR_REST_TICKS - 1))).toEqual([]);
    expect(told(stateOf(graph, 'joss', TICK + DILEMMA_PAIR_REST_TICKS))).toHaveLength(1);
  });

  it('enemies do not trust each other', () => {
    const graph = worldOf(-0.6);
    told(stateOf(graph));
    expect(logOf(graph, 'mara_joss')[0]).toMatchObject({ actorMove: 'defect', targetMove: 'defect' });
    expect(Number(graph.getEdge('mara_joss')!.properties.sentiment)).toBeLessThan(-0.6);
  });

  it('each of the two remembers it from their own side, and answers it', () => {
    const graph = worldOf(0.2, { joss: 'always-defect' });
    told(stateOf(graph));
    expect(logOf(graph, 'mara_joss')[0]).toMatchObject({ actorMove: 'cooperate', targetMove: 'defect' });
    expect(logOf(graph, 'joss_mara')[0]).toMatchObject({ actorMove: 'defect', targetMove: 'cooperate' });
    // Mara was cheated and stops trusting; before, the one acted on copied their own last move.
    told(stateOf(graph, 'joss', TICK + DILEMMA_PAIR_REST_TICKS));
    expect(logOf(graph, 'mara_joss')[1]).toMatchObject({ actorMove: 'defect', targetMove: 'defect' });
  });

  it('does not tell a line again while it is still in the recent Chronicle', () => {
    const read = [...DILEMMA_STAKES_PROSE['mutual_trust.low'], ...DILEMMA_STAKES_PROSE['mutual_trust.medium']].map((entry, i) => ({
      id: `r${i}`, tick: TICK - 1, type: 'dilemma_resolved', significance: 0.5,
      message: entry.text.replace(/\{actor\}/g, 'Ode').replace(/\{target\}/g, 'Rill'),
    }) as TickEvent);
    const last = read.pop()!;
    const [event] = told(stateOf(worldOf(), 'mara', TICK, read));
    expect(event.message).toBe(last.message.replace(/Ode/g, 'Mara').replace(/Rill/g, 'Joss'));
    expect(told(stateOf(worldOf(), 'mara', TICK, [...read, last]))).toEqual([]);
  });

  it('gives the same mortal a new line each time, and opens a sentence with a capital', () => {
    const graph = worldOf();
    graph.updateNode('joss', { name: 'the Merchant' });
    const lines = Array.from({ length: 8 }, (_, i) => told(stateOf(graph, 'mara', TICK + i * DILEMMA_PAIR_REST_TICKS))[0].message);
    expect(new Set(lines).size).toBe(lines.length);
    for (const line of lines) expect(line).not.toMatch(/(^|[.!?]\s)the Merchant/);
  });
});
