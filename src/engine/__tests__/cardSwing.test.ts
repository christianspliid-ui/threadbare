/**
 * A resolved step says when the god's played cards decided it: the same roll,
 * asked again without the cards, went the other way.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { executeStepResult, resolveUncontestedStep } from '../unifiedActionResolution';
import { createUnifiedAction, resetUnifiedActionCounter } from '../unifiedActionLifecycle';
import { createSimulationRuntime } from '../simulationRuntime';
import { WorldGraph } from '../graph';
import { resetOpCounter } from '../graphOpExecutor';
import { CARD_SWING_LINES } from '../../data/nudge-constants';
import type { GameState } from '../../types/gameState';
import type { StepProseRecord } from '../../types/stepProseRecord';
import type { StepNudge, UnifiedActionTemplate } from '../../types/unifiedAction';
import { isStepFailure } from '../../types/unifiedAction';

const STRONG_CARD: StepNudge = {
  id: 'n.strong', name: 'Strong Hand', essenceCost: 1, forecastDelta: 0.4, fiction: '',
  effectLine: 'Widens the odds.', bandProse: {},
} as StepNudge;
const WEIGHT_CARD: StepNudge = { ...STRONG_CARD, id: 'n.weight', name: 'Dead Weight', forecastDelta: -0.4 } as StepNudge;

function makeTemplate(): UnifiedActionTemplate {
  return {
    id: 'action.iron.card_swing_probe',
    rarityTier: 1,
    intrinsicTier: 'background',
    name: 'Swing Probe',
    reach: 'iron',
    crudType: 'update',
    scale: 'personal',
    steps: [0, 1].map(() => ({
      reach: 'iron' as const,
      duration: { min: 1, max: 1 },
      difficulty: 0.5,
      narrativeTemplate: 'The probe leans in.',
      onSuccess: [],
      onFailure: [],
      failBehavior: 'continue' as const,
      nudges: [STRONG_CARD, WEIGHT_CARD],
    })),
    apCost: 1,
    actorAffinities: ['individual'],
    motivations: ['courage_prudence'],
    narrativeTemplates: { initiation: 'begins', success: 'succeeds', failure: 'fails' },
  } as unknown as UnifiedActionTemplate;
}

function setup(activeNudges: string[] | undefined) {
  const graph = new WorldGraph();
  graph.addNode({ id: 'agent-1', type: 'actor', name: 'Kael', properties: {} });
  const state = { tick: 5, seed: 7, graph, unifiedActions: [] } as unknown as GameState;
  const template = makeTemplate();
  const created = createUnifiedAction({
    actorId: 'agent-1', templateId: template.id, targetId: 'agent-1',
    scale: template.scale, source: 'agent', template, tick: state.tick, rng: () => 0.5,
  });
  return { state, template, action: activeNudges ? { ...created, activeNudges } : created };
}

/** Every d100 face, as the swing the resolver reports for it. */
function swingsAcrossTheDie(activeNudges: string[] | undefined) {
  const { state, template, action } = setup(activeNudges);
  const bare = setup(undefined);
  const seen: { swing: string | undefined; failed: boolean; bareFailed: boolean }[] = [];
  for (let face = 0; face < 100; face++) {
    const draw = (face + 0.5) / 100;
    const result = resolveUncontestedStep(action, template, state, () => draw);
    const without = resolveUncontestedStep(bare.action, bare.template, bare.state, () => draw);
    seen.push({ swing: result.cardSwing, failed: isStepFailure(result.outcome), bareFailed: isStepFailure(without.outcome) });
  }
  return seen;
}

describe('cardSwingFor — the roll, asked again without the cards', () => {
  beforeEach(() => {
    resetUnifiedActionCounter();
    resetOpCounter();
  });

  it('no hand never reports a swing', () => {
    expect(swingsAcrossTheDie(undefined).every(s => s.swing === undefined)).toBe(true);
  });

  it('a helping card is "turned" exactly on the rolls that fail without it', () => {
    const seen = swingsAcrossTheDie(['n.strong']);
    expect(seen.some(s => s.swing === 'turned')).toBe(true);
    for (const s of seen) {
      expect(s.swing === 'turned').toBe(!s.failed && s.bareFailed);
      expect(s.swing).not.toBe('cost');
    }
  });

  it('a hindering card is "cost" exactly on the rolls that hold without it', () => {
    const seen = swingsAcrossTheDie(['n.weight']);
    expect(seen.some(s => s.swing === 'cost')).toBe(true);
    for (const s of seen) {
      expect(s.swing === 'cost').toBe(s.failed && !s.bareFailed);
      expect(s.swing).not.toBe('turned');
    }
  });
});

describe('the step record carries the swing', () => {
  beforeEach(() => {
    resetUnifiedActionCounter();
    resetOpCounter();
  });

  it('the swing sentence leads the card lines', () => {
    const { state, template, action } = setup(['n.strong']);
    const { updatedAction } = executeStepResult(
      action, template, 'success', [], state, () => 0.5, state.tick,
      { capability: 60, probability: 0.5, roll: 40, cardSwing: 'turned' }, createSimulationRuntime(),
    );
    const record = ((updatedAction.stepProseHistory ?? []) as readonly StepProseRecord[])[0];
    expect(record.cardSwing).toBe('turned');
    expect(record.cardLines?.[0]).toBe(CARD_SWING_LINES.turned);
  });

  it('no swing leaves the record as it was', () => {
    const { state, template, action } = setup(['n.strong']);
    const { updatedAction } = executeStepResult(
      action, template, 'success', [], state, () => 0.5, state.tick,
      { capability: 60, probability: 0.5, roll: 40 }, createSimulationRuntime(),
    );
    const record = ((updatedAction.stepProseHistory ?? []) as readonly StepProseRecord[])[0];
    expect(record).not.toHaveProperty('cardSwing');
    expect(record).not.toHaveProperty('cardLines');
  });
});
