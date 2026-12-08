import { describe, expect, it } from 'vitest';
import type { ActionStep, ActionStepBranch, UnifiedActionTemplate } from '../../types/unifiedAction';
import { withOutcomeStepDeal } from '../outcome-step-deal';
import { getUnifiedTemplateById } from '../unified-action-templates';
import { stepOffersPlayerMove } from '../../engine/playerStepHold';

const DEAL = { count: 3, tags: ['presence', 'lore'] } as const;
/** The fill alone must make a whole hand, so it is raised to the hand minimum. */
const DEALT = { ...DEAL, count: 4 };

function step(overrides: Partial<ActionStep> = {}): ActionStep {
  return {
    reach: 'heart', duration: { min: 1, max: 2 }, difficulty: 0.3, failBehavior: 'fail_action',
    onSuccess: [], onFailure: [], narrativeTemplate: 'x', ...overrides,
  } as ActionStep;
}

function template(first: ActionStep, branch: ActionStepBranch): UnifiedActionTemplate {
  return { id: 'test.scene', name: 'Test', steps: [first, branch] } as unknown as UnifiedActionTemplate;
}

describe('withOutcomeStepDeal', () => {
  it('deals the deciding step the hand of the step it branches on', () => {
    const t = template(step({ difficulty: 0, deal: DEAL }), {
      branchOnStep: 0, variants: { positive: step(), negative: step() }, fallback: step(),
    });
    const out = withOutcomeStepDeal(t);
    const branch = out.steps[1] as ActionStepBranch;
    expect(branch.variants.positive.deal).toEqual(DEALT);
    expect(branch.variants.negative.deal).toEqual(DEALT);
    expect(branch.fallback.deal).toEqual(DEALT);
  });

  it('leaves a variant that authors its own move, or rolls nothing, as written', () => {
    const own = step({ deal: { count: 2, tags: ['peril'] } });
    const still = step({ difficulty: 0 });
    const t = template(step({ deal: DEAL }), { branchOnStep: 0, variants: { positive: own, negative: still }, fallback: step() });
    const branch = withOutcomeStepDeal(t).steps[1] as ActionStepBranch;
    expect(branch.variants.positive).toBe(own);
    expect(branch.variants.negative).toBe(still);
  });

  it('returns the same template when there is nothing to deal', () => {
    const noDeal = template(step(), { branchOnStep: 0, variants: { positive: step() }, fallback: step() });
    expect(withOutcomeStepDeal(noDeal)).toBe(noDeal);
    const routine = { ...template(step({ deal: DEAL }), { branchOnStep: 0, variants: {}, fallback: step() }), routine: true } as UnifiedActionTemplate;
    expect(withOutcomeStepDeal(routine)).toBe(routine);
  });

  it("Pilgrim's Offering stops for the player on the step that wins or loses it", () => {
    const pilgrim = getUnifiedTemplateById('reputation.heart.pilgrims_offering');
    expect(stepOffersPlayerMove(pilgrim, 0)).toBe(true);
    expect(stepOffersPlayerMove(pilgrim, 1)).toBe(true);
  });
});
