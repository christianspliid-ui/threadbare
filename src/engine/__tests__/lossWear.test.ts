/**
 * Mounting losses wear a held mortal down, and near nothing a loss can end their story
 * (`lossWear.ts`). Controls: a stranger is never worn, a win lifts wear, a full bar
 * never ends a story, and the First can only die.
 */
import { describe, it, expect } from 'vitest';

import { WorldGraph } from '../graph';
import {
  applyLossWear,
  LOSS_WEAR_PER_LOSS,
  LOSS_WEAR_HEAL_PER_WIN,
  STORY_ENDED_PROPERTY,
  STORY_ENDING_BELOW_RATIO,
  STORY_ENDING_ROW_ID,
  lossWearOf,
  regenCeiling,
  storyEndingChance,
} from '../lossWear';
import { phaseQuintessence } from '../phaseQuintessence';
import type { GameState } from '../../types/gameState';
import type { UnifiedAction, UnifiedActionOutcome } from '../../types/unifiedAction';

function baseState(q = 1): GameState {
  const graph = new WorldGraph();
  graph.addNode({ id: 'god', type: 'actor', name: 'The God', properties: { actorType: 'god' } });
  graph.addNode({ id: 'seren', type: 'actor', name: 'Seren', properties: { actorType: 'individual', quintessence: q, quintessenceMax: 1 } });
  graph.addNode({ id: 'ilsa', type: 'actor', name: 'Ilsa', properties: { actorType: 'individual', quintessence: 1, quintessenceMax: 1 } });
  graph.addEdge({ id: 't_seren', source: 'god', target: 'seren', type: 'thread', properties: {} });
  return { tick: 10, seed: 42, phase: 'playing', graph, ascendantId: 'god', effectStates: new Map() } as unknown as GameState;
}

function scene(outcome: UnifiedActionOutcome, actorId = 'seren', actionId = 'a1'): UnifiedAction {
  return {
    actionId, actorId, templateId: 'social.test', targetId: 'x', scale: 'personal', source: 'autonomous',
    startTick: 1, currentStep: 1, stepProgress: 0, stepDuration: 1, resolved: true, outcome, stepOutcomes: [],
  } as unknown as UnifiedAction;
}

const args = { actorName: 'Seren', sceneName: 'The Mill Lease', tick: 10 };

describe('losses wear a held mortal down', () => {
  it('a loss adds wear and takes quintessence now; a stranger is untouched', () => {
    const state = baseState();
    const r = applyLossWear(state, scene('failure'), 'heart', args);
    expect(r?.wearAfter).toBeCloseTo(LOSS_WEAR_PER_LOSS);
    expect(state.graph.getNode('seren')!.properties.quintessence).toBeCloseTo(1 - LOSS_WEAR_PER_LOSS);
    expect(r?.ending).toBeUndefined();
    expect(applyLossWear(state, scene('failure', 'ilsa'), 'heart', args)).toBeNull();
  });

  it('regen stops short while the losses are carried, and a win lifts some wear', () => {
    const state = baseState();
    for (let i = 0; i < 3; i++) applyLossWear(state, scene('failure', 'seren', `a${i}`), 'heart', { ...args, tick: 10 + i });
    const node = state.graph.getNode('seren')!;
    const wear = lossWearOf(node);
    expect(wear).toBeCloseTo(3 * LOSS_WEAR_PER_LOSS);
    for (let i = 0; i < 400; i++) phaseQuintessence({ ...state, tick: 20 + i, tickEvents: [], recentEvents: [], pendingQuintessenceEvents: [] } as unknown as GameState);
    expect(state.graph.getNode('seren')!.properties.quintessence as number).toBeCloseTo(regenCeiling(node, 1), 5);
    applyLossWear(state, scene('success'), 'heart', args);
    expect(lossWearOf(state.graph.getNode('seren'))).toBeCloseTo(wear - LOSS_WEAR_HEAL_PER_WIN);
  });

  it('the chance of an ending is zero above the line and grows toward the bottom', () => {
    expect(storyEndingChance(1)).toBe(0);
    expect(storyEndingChance(STORY_ENDING_BELOW_RATIO)).toBe(0);
    expect(storyEndingChance(0.1)).toBeGreaterThan(storyEndingChance(0.3));
  });

  it('worn near nothing, losses end a story: grief after a loss among people cuts the thread', () => {
    let ended: ReturnType<typeof applyLossWear> = null;
    for (let i = 0; i < 40 && !ended?.ending; i++) {
      const state = baseState(0.05);
      state.graph.updateNode('seren', { properties: { lossWear: 0.9 } });
      ended = applyLossWear(state, scene('failure', 'seren', `try${i}`), 'heart', args);
      if (ended?.ending) {
        expect(ended.ending).toBe('grief');
        expect(ended.row?.id).toBe(STORY_ENDING_ROW_ID);
        expect(ended.row?.detail).toContain('Seren');
        expect(state.graph.getOutgoingEdges('god', 'thread')).toHaveLength(0);
        expect(state.graph.getNode('seren')!.properties[STORY_ENDED_PROPERTY]).toMatchObject({ kind: 'grief' });
      }
    }
    expect(ended?.ending).toBe('grief');
  });

  it('a lost fight that ends a story ends it in death', () => {
    let ended: ReturnType<typeof applyLossWear> = null;
    for (let i = 0; i < 40 && !ended?.ending; i++) {
      const state = baseState(0.05);
      state.graph.updateNode('seren', { properties: { lossWear: 0.9 } });
      ended = applyLossWear(state, scene('failure', 'seren', `fight${i}`), 'iron', args);
      if (ended?.ending) expect(state.graph.getNode('seren')!.properties.deceased).toBe(true);
    }
    expect(ended?.ending).toBe('death');
  });
});
