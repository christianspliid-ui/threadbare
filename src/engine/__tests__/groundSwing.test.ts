/**
 * A resolved step says when held ground decided it: the same roll, asked again
 * on ground that is not the god's, would have failed.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { resolveUncontestedStep } from '../unifiedActionResolution';
import { createUnifiedAction, resetUnifiedActionCounter } from '../unifiedActionLifecycle';
import { WorldGraph } from '../graph';
import { resetOpCounter } from '../graphOpExecutor';
import { GROUND_HELD_LINE, HELD_GROUND_EASE } from '../heldGround';
import type { GameState } from '../../types/gameState';
import type { StepNudge, UnifiedActionTemplate } from '../../types/unifiedAction';
import { isStepFailure } from '../../types/unifiedAction';

const CARD: StepNudge = {
  id: 'n.hand', name: 'A Hand', essenceCost: 1, forecastDelta: 0.1, fiction: '',
  effectLine: 'Widens the odds.', bandProse: {},
} as StepNudge;

function makeTemplate(): UnifiedActionTemplate {
  return {
    id: 'action.iron.ground_swing_probe',
    rarityTier: 1,
    intrinsicTier: 'background',
    name: 'Ground Probe',
    reach: 'iron',
    crudType: 'update',
    scale: 'personal',
    steps: [0, 1].map(() => ({
      reach: 'iron' as const,
      duration: { min: 1, max: 1 },
      difficulty: 0.4,
      narrativeTemplate: 'The probe leans in.',
      onSuccess: [],
      onFailure: [],
      failBehavior: 'continue' as const,
      nudges: [CARD],
    })),
    apCost: 1,
    actorAffinities: ['individual'],
    motivations: ['courage_prudence'],
    narrativeTemplates: { initiation: 'begins', success: 'succeeds', failure: 'fails' },
  } as unknown as UnifiedActionTemplate;
}

/** A mortal held on "Asks you", standing in a town; the god holds that town or not. */
function setup(holdsTheTown: boolean) {
  const graph = new WorldGraph();
  graph.addNode({ id: 'asc_1', type: 'actor', name: 'The God', properties: {} });
  graph.addNode({ id: 'agent-1', type: 'actor', name: 'Kael', properties: {} });
  graph.addNode({ id: 'town', type: 'location', name: 'Stonebridge', properties: { hexCol: 4, hexRow: 4 } });
  graph.addEdge({ id: 'at_1', source: 'agent-1', target: 'town', type: 'located_at', properties: {} });
  graph.addEdge({
    id: 'thread_1', source: 'asc_1', target: 'agent-1', type: 'thread',
    properties: {
      courtPosition: 'the_first', tier: 1, attentionMode: 'pause', ticksAtCurrentTier: 0, establishedTick: 0,
      totalEssenceSpent: 0, maintenanceCurrent: true, readBackstoryTier: 0,
    } as unknown as Record<string, unknown>,
  });
  if (holdsTheTown) graph.addEdge({ id: 'hold_1', source: 'asc_1', target: 'town', type: 'controls', properties: {} });
  const state = { tick: 5, seed: 7, graph, ascendantId: 'asc_1', unifiedActions: [] } as unknown as GameState;
  const template = makeTemplate();
  const action = createUnifiedAction({
    actorId: 'agent-1', templateId: template.id, targetId: 'agent-1',
    scale: template.scale, source: 'agent', template, tick: state.tick, rng: () => 0.5,
  });
  return { state, template, action };
}

describe('groundSwingFor: the roll, asked again off held ground', () => {
  beforeEach(() => {
    resetUnifiedActionCounter();
    resetOpCounter();
  });

  it('names the place on exactly the faces the ground turned', () => {
    expect(HELD_GROUND_EASE).toBeGreaterThan(0);
    const held = setup(true);
    const bare = setup(false);
    let named = 0;
    for (let face = 0; face < 100; face++) {
      const draw = (face + 0.5) / 100;
      const on = resolveUncontestedStep(held.action, held.template, held.state, () => draw);
      const off = resolveUncontestedStep(bare.action, bare.template, bare.state, () => draw);
      expect(off.groundHeld).toBeUndefined();
      if (on.groundHeld) {
        named++;
        expect(on.groundHeld).toBe('Stonebridge');
        expect(isStepFailure(on.outcome)).toBe(false);
        expect(isStepFailure(off.outcome)).toBe(true);
      } else if (!isStepFailure(on.outcome)) {
        expect(isStepFailure(off.outcome)).toBe(false);
      }
    }
    // The ease is a tenth of difficulty: some faces turn, and far from all of them.
    expect(named).toBeGreaterThan(0);
    expect(named).toBeLessThan(40);
  });

  it('has a line that names the place', () => {
    expect(GROUND_HELD_LINE.replace('{place}', 'Stonebridge')).toContain('Stonebridge');
  });
});
