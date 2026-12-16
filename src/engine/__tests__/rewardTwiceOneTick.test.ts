/**
 * The same reward granted to the same mortal twice in one tick threw "Duplicate node
 * ID" out of `instantiateReward` and ended a headless age (seed 99, tick 408). The
 * second copy now takes the next free id.
 */
import { describe, expect, it } from 'vitest';
import { WorldGraph } from '../graph';
import { instantiateReward } from '../rewardPool';

describe('a reward granted twice in one tick', () => {
  it('mints two copies instead of throwing', () => {
    const graph = new WorldGraph();
    graph.addNode({ id: 'hero', type: 'actor', name: 'Hero', properties: { actorType: 'individual' } });
    graph.addNode({ id: 'tpl.pouch', type: 'artifact', name: "Herbalist's Pouch", properties: { tags: [] } });
    const first = instantiateReward(graph, 'tpl.pouch', 'hero', 408);
    const second = instantiateReward(graph, 'tpl.pouch', 'hero', 408);
    expect(first?.instanceId).toBeDefined();
    expect(second?.instanceId).toBeDefined();
    expect(second!.instanceId).not.toBe(first!.instanceId);
    expect(graph.getOutgoingEdges('hero', 'possesses')).toHaveLength(2);
  });
});
