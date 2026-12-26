import { describe, expect, it } from 'vitest';
import { NAME_SCENE_DELAY_TICKS, NAME_SCENE_FOLLOWS_LEAD, NAME_SCENE_MIN_TICKS_APART } from '../../data/name-scene-content';
import type { GameState } from '../../types/gameState';
import { WorldGraph } from '../graph';
import { noteEarnedNames } from '../nameScenes';
import { followsFromHeader } from '../views/stage/followsFromHeader';

const GOD = 'god';
const MORTAL = 'mortal';

function world(names: readonly string[]): GameState {
  const graph = new WorldGraph();
  graph.addNode({ id: GOD, type: 'actor', name: 'The god', properties: {} });
  graph.addNode({ id: MORTAL, type: 'actor', name: 'Kael', properties: { actorType: 'individual' } });
  graph.addEdge({ id: 'thread', source: GOD, target: MORTAL, type: 'thread', properties: {} });
  for (const name of names) {
    const id = `trait.reputation.${name}`;
    graph.addNode({ id, type: 'trait', name, properties: { subcategory: 'reputation' } });
    graph.addEdge({ id: `has-${name}`, source: MORTAL, target: id, type: 'has_trait', properties: { level: 1 } });
  }
  return { graph, tick: 50, ascendantId: GOD, pendingEncounterSeeds: [] } as unknown as GameState;
}

describe('an earned name brings the scene written for it', () => {
  it('plants the scene and does not send a second visitor while the first is on the way, told as the name getting around', () => {
    const state = world(['stone.positive']);
    expect(noteEarnedNames(state)).toBe(true);
    const [seed] = state.pendingEncounterSeeds!;
    expect(seed).toMatchObject({
      templateId: 'reputation.stone.the_stones_judgement', targetAgentId: MORTAL, eligibleAfterTick: 50 + NAME_SCENE_DELAY_TICKS,
    });
    expect(followsFromHeader({ spawnedFromSeedId: seed.seedId, spawnedFromSeedLabel: seed.seedLabel }, 'Kael')).toEqual({
      followsFrom: 'People have begun to call Kael the Steadfast Builder.', followsFromLead: NAME_SCENE_FOLLOWS_LEAD,
    });

    state.tick += NAME_SCENE_MIN_TICKS_APART;
    expect(noteEarnedNames(state)).toBe(false);
  });

  it('sends a visitor who never arrived once more, and then stops', () => {
    const state = world(['stone.positive']);
    const calls = [0, 1, 2].map(() => {
      const planted = noteEarnedNames(state);
      state.pendingEncounterSeeds = [];
      state.tick += NAME_SCENE_MIN_TICKS_APART;
      return planted;
    });
    expect(calls).toEqual([true, true, false]);
  });

  it('keeps two names apart', () => {
    const state = world(['stone.positive', 'gold.positive']);
    expect(noteEarnedNames(state)).toBe(true);
    expect(noteEarnedNames(state)).toBe(false);
    state.tick += NAME_SCENE_MIN_TICKS_APART;
    expect(noteEarnedNames(state)).toBe(true);
    expect(new Set(state.pendingEncounterSeeds!.map(seed => seed.templateId)).size).toBe(2);
  });

  it('does not call a second mortal to a scene the player has already read', () => {
    const state = world(['stone.positive']);
    const { graph } = state;
    graph.addNode({ id: 'other', type: 'actor', name: 'Taven', properties: { actorType: 'individual' } });
    graph.addEdge({ id: 'thread-2', source: GOD, target: 'other', type: 'thread', properties: {} });
    graph.addEdge({ id: 'has-2', source: 'other', target: 'trait.reputation.stone.positive', type: 'has_trait', properties: { level: 1 } });
    expect(noteEarnedNames(state)).toBe(true);
    const [first] = state.pendingEncounterSeeds!;
    state.pendingEncounterSeeds = [];
    state.tick += NAME_SCENE_MIN_TICKS_APART;
    noteEarnedNames(state);
    const second = state.pendingEncounterSeeds!.find(seed => seed.targetAgentId !== first.targetAgentId);
    expect(second?.templateId).not.toBe(first.templateId);
  });

  it('brings nothing for strength alone, for half of a pair of names, or for a mortal the god does not hold', () => {
    expect(noteEarnedNames(world(['power.renown']))).toBe(false);
    expect(noteEarnedNames(world(['veil.positive']))).toBe(false);
    const stranger = world(['stone.positive']);
    stranger.graph.removeEdge('thread');
    expect(noteEarnedNames(stranger)).toBe(false);
  });
});
