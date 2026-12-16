/**
 * Piercing Gaze showed nothing: it read Iron first on everyone, the sheet drew only
 * the Reaches the knowledge level picked, and the cast's result named only the god's
 * Eye growing. Now it reads the strongest Reach the sheet does not show yet, the sheet
 * draws every Reach read, and the result names the Reach and its rank.
 */
import { describe, expect, it } from 'vitest';
import { WorldGraph } from '../graph';
import { observeNextReach, observeHasNothingLeft, observeRevealChange, OBSERVE_DEPTH_CEILING } from '../revelationEmitter';
import { getAgentInfoCard } from '../agentDetail';
import { FAMILIARITY_THRESHOLDS } from '../../types/familiarity';
import type { AgentKnowledge } from '../../types/agentKnowledge';

function world(): WorldGraph {
  const graph = new WorldGraph();
  graph.addNode({ id: 'asc', type: 'actor', name: 'The God', properties: { actorType: 'ascendant' } });
  graph.addNode({ id: 'kael', type: 'actor', name: 'Kael', properties: { actorType: 'individual' } });
  return graph;
}

function knowing(domains: readonly string[], depth = 0): Map<string, AgentKnowledge> {
  return new Map([['kael', { revealedDomains: new Set(domains), interactionDepth: depth } as unknown as AgentKnowledge]]);
}

describe('Piercing Gaze shows what it read', () => {
  it('skips the Reaches the sheet already shows by knowledge level', () => {
    const graph = world();
    const stranger = observeNextReach(knowing([]), 'kael', { graph, familiarityMap: new Map() });
    const recognised = observeNextReach(knowing([]), 'kael', {
      graph, familiarityMap: new Map([['kael', FAMILIARITY_THRESHOLDS.recognised]]),
    });
    expect(stranger).not.toBeNull();
    expect(recognised).not.toBeNull();
    // At recognised the strongest Reach already shows, so the Gaze reads another one.
    expect(recognised).not.toBe(stranger);
  });

  it('has nothing left once an intimate mortal is read deep enough', () => {
    const graph = world();
    const sight = { graph, familiarityMap: new Map([['kael', FAMILIARITY_THRESHOLDS.intimate]]) };
    expect(observeNextReach(knowing([]), 'kael', sight)).toBeNull();
    expect(observeHasNothingLeft(knowing([], OBSERVE_DEPTH_CEILING), 'kael', sight)).toBe(true);
    expect(observeHasNothingLeft(knowing([], OBSERVE_DEPTH_CEILING - 1), 'kael', sight)).toBe(false);
  });

  it('a read Reach joins the sheet even for a stranger', () => {
    const graph = world();
    const card = getAgentInfoCard(graph, 'kael', 'asc', 'stranger', 0, 0, null, new Set(['veil']));
    expect(card?.domains?.map(d => d.domain)).toEqual(['veil']);
  });

  it('the result names the Reach and its rank on the target', () => {
    const graph = world();
    const change = observeRevealChange(graph, 'ua_1', 'kael', 'veil');
    expect(change?.subjectId).toBe('kael');
    expect(change?.detail).toMatch(/^Kael's Veil: \S/);
    expect(change?.kind).not.toBe('growth');
  });
});
