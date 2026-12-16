/**
 * The quiet death (low reputation, a per-tick roll, the node removed with one toast)
 * passes over a mortal the god holds: a held mortal's ending is a scene. Control: a
 * stranger with the same reputation, on the same rolls, does die.
 */
import { describe, it, expect } from 'vitest';

import { WorldGraph } from '../graph';
import { phaseAgentLifecycle, resetLifecycleCounter, LOW_REP_THRESHOLD, QUIET_DEATH_SPARES_HELD } from '../agentLifecycle';
import type { GameState } from '../../types/gameState';

const TICKS = 400; // a 2% roll a tick: a stranger survives this with a chance near 0.0003

function run(heldId: string | null): Set<string> {
  resetLifecycleCounter();
  const graph = new WorldGraph();
  graph.addNode({ id: 'god', type: 'actor', name: 'The God', properties: { actorType: 'god' } });
  for (const id of ['seren', 'ilsa']) {
    graph.addNode({ id, type: 'actor', name: id, properties: { actorType: 'individual', reputationScore: LOW_REP_THRESHOLD / 2 } });
  }
  if (heldId) graph.addEdge({ id: 't_held', source: 'god', target: heldId, type: 'thread', properties: {} });
  const died = new Set<string>();
  let n = 0;
  for (let tick = 1; tick <= TICKS; tick++) {
    const state = { tick, seed: 42, phase: 'playing', graph, ascendantId: 'god', effectStates: new Map(), tickEvents: [] } as unknown as GameState;
    phaseAgentLifecycle(state, () => `ev-${++n}`);
    for (const id of ['seren', 'ilsa']) if (!graph.getNode(id) || graph.getNode(id)!.properties.deceased === true) died.add(id);
  }
  return died;
}

describe('the quiet death spares a held mortal', () => {
  it('a stranger at low reputation dies; the same mortal, held, does not', () => {
    expect(QUIET_DEATH_SPARES_HELD).toBe(true);
    expect(run(null).has('seren')).toBe(true);
    const died = run('seren');
    expect(died.has('seren')).toBe(false);
    expect(died.has('ilsa')).toBe(true);
  });
});
