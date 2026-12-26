/**
 * A held mortal passes by a story with a step she would almost surely lose
 * (`HELD_STORY_WORST_STEP_FLOOR`, 2026-12-26).
 */
import { describe, it, expect } from 'vitest';
import { WorldGraph } from '../graph';
import { heldStoryTooHard, heldStoryWorstStep } from '../heldStoryFloor';
import { HELD_STORY_WORST_STEP_FLOOR } from '../../data/loop-shape';
import type { EncounterCacheEntry } from '../encounterCache';
import type { ReachDomain } from '../../types/traits';

function entry(difficulties: number[]): EncounterCacheEntry {
  return {
    templateId: 'tmpl_none', locationId: 'loc_a', sublocationId: null, sublocationTypeId: null,
    reachPrimary: 'iron', reachSecondary: 'gold', threatRating: 'moderate', encounterType: 'combat',
    motivations: [], requiresPresence: true, remotePenalty: 0, questPriority: 1, isQuestEncounter: false,
    totalTickCost: 3, successRewardEstimate: 2,
    stepCount: difficulties.length, stepDifficulties: difficulties,
    stepReaches: difficulties.map(() => 'iron' as ReachDomain),
  } as unknown as EncounterCacheEntry;
}

function world(attentionMode: 'pause' | 'auto_resolve' | null): WorldGraph {
  const g = new WorldGraph();
  g.addNode({ id: 'asc_1', type: 'actor', name: 'God', properties: { actorType: 'ascendant' } });
  g.addNode({ id: 'agent_1', type: 'actor', name: 'Mortal', properties: { actorType: 'individual', quintessence: 1, quintessenceMax: 1 } });
  if (attentionMode !== null) {
    g.addEdge({
      id: 'thread_1', source: 'asc_1', target: 'agent_1', type: 'thread',
      properties: { courtPosition: 'the_first', tier: 1, attentionMode, ticksAtCurrentTier: 0, establishedTick: 0 },
    } as never);
  }
  return g;
}

describe('a held mortal passes by a story she would almost surely lose', () => {
  it('ships with a floor', () => {
    expect(HELD_STORY_WORST_STEP_FLOOR).toBeGreaterThan(0);
    expect(HELD_STORY_WORST_STEP_FLOOR).toBeLessThanOrEqual(0.4);
  });

  it('reads the worst step, not the product or the first', () => {
    const g = world('pause');
    const easyThenHard = entry([0.1, 0.95]);
    expect(heldStoryWorstStep(g, 'agent_1', easyThenHard)).toBeLessThan(heldStoryWorstStep(g, 'agent_1', entry([0.1])));
    expect(heldStoryWorstStep(g, 'agent_1', easyThenHard)).toBeCloseTo(heldStoryWorstStep(g, 'agent_1', entry([0.95])), 5);
  });

  it('refuses a held mortal a story with a near-hopeless step', () => {
    const g = world('pause');
    expect(heldStoryTooHard(g, 'agent_1', entry([0.1, 0.95]))).toBe(true);
  });

  it('leaves a mortal who is not held on "Asks you" alone', () => {
    expect(heldStoryTooHard(world(null), 'agent_1', entry([0.95]))).toBe(false);
    expect(heldStoryTooHard(world('auto_resolve'), 'agent_1', entry([0.95]))).toBe(false);
  });
});
