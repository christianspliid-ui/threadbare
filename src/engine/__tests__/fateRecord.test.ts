/**
 * The fate needle reads the roll frozen on each step: the d100, the chance it
 * met, and the chance without the god's cards.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { executeStepResult, resolveUncontestedStep } from '../unifiedActionResolution';
import { createUnifiedAction, resetUnifiedActionCounter } from '../unifiedActionLifecycle';
import { createSimulationRuntime } from '../simulationRuntime';
import { WorldGraph } from '../graph';
import { resetOpCounter } from '../graphOpExecutor';
import type { GameState } from '../../types/gameState';
import type { StepProseRecord } from '../../types/stepProseRecord';
import type { StepNudge, UnifiedActionTemplate } from '../../types/unifiedAction';

const STRONG_CARD: StepNudge = {
  id: 'n.strong', name: 'Strong Hand', essenceCost: 1, forecastDelta: 0.4, fiction: '',
  effectLine: 'Widens the odds.', bandProse: {},
} as StepNudge;

function setup(activeNudges: string[] | undefined) {
  const graph = new WorldGraph();
  graph.addNode({ id: 'agent-1', type: 'actor', name: 'Kael', properties: {} });
  const state = { tick: 5, seed: 7, graph, unifiedActions: [] } as unknown as GameState;
  const template = {
    id: 'action.iron.fate_probe', rarityTier: 1, intrinsicTier: 'background', name: 'Fate Probe',
    reach: 'iron', crudType: 'update', scale: 'personal',
    steps: [0, 1].map(() => ({
      reach: 'iron' as const, duration: { min: 1, max: 1 }, difficulty: 0.5,
      narrativeTemplate: 'The probe leans in.', onSuccess: [], onFailure: [],
      failBehavior: 'continue' as const, nudges: [STRONG_CARD],
    })),
    apCost: 1, actorAffinities: ['individual'], motivations: ['courage_prudence'],
    narrativeTemplates: { initiation: 'begins', success: 'succeeds', failure: 'fails' },
  } as unknown as UnifiedActionTemplate;
  const created = createUnifiedAction({
    actorId: 'agent-1', templateId: template.id, targetId: 'agent-1',
    scale: template.scale, source: 'agent', template, tick: state.tick, rng: () => 0.5,
  });
  return { state, template, action: activeNudges ? { ...created, activeNudges } : created };
}

describe('the roll is frozen for the fate needle', () => {
  beforeEach(() => {
    resetUnifiedActionCounter();
    resetOpCounter();
  });

  it('a played card leaves the chance without it, lower than the chance with it', () => {
    const { state, template, action } = setup(['n.strong']);
    const result = resolveUncontestedStep(action, template, state, () => 0.5);
    expect(result.cardFreeProbability).toBeDefined();
    expect(result.cardFreeProbability!).toBeLessThan(result.probability);
  });

  it('no card, no card-free chance', () => {
    const { state, template, action } = setup(undefined);
    expect(resolveUncontestedStep(action, template, state, () => 0.5)).not.toHaveProperty('cardFreeProbability');
  });

  it('the step record carries the roll, the chance and the card-free chance', () => {
    const { state, template, action } = setup(['n.strong']);
    const { updatedAction } = executeStepResult(
      action, template, 'success', [], state, () => 0.5, state.tick,
      { capability: 60, probability: 0.7, roll: 61, cardFreeProbability: 0.5 }, createSimulationRuntime(),
    );
    const record = ((updatedAction.stepProseHistory ?? []) as readonly StepProseRecord[])[0];
    expect(record.fate).toEqual({ roll: 61, probability: 0.7, cardFreeProbability: 0.5 });
  });

  it('a step with no roll records no fate', () => {
    const { state, template, action } = setup(undefined);
    const { updatedAction } = executeStepResult(
      action, template, 'success', [], state, () => 0.5, state.tick, undefined, createSimulationRuntime(),
    );
    const record = ((updatedAction.stepProseHistory ?? []) as readonly StepProseRecord[])[0];
    expect(record?.fate).toBeUndefined();
  });
});
