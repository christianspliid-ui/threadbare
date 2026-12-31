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
    // Build twenty-three: a scene with no move anywhere is dealt too, so "nothing to
    // deal" is a scene whose steps do not roll.
    const calm = step({ difficulty: 0 });
    const noDeal = template(calm, { branchOnStep: 0, variants: { positive: calm }, fallback: calm });
    expect(withOutcomeStepDeal(noDeal)).toBe(noDeal);
    const routine = { ...template(step({ deal: DEAL }), { branchOnStep: 0, variants: {}, fallback: step() }), routine: true } as UnifiedActionTemplate;
    // 2026-12-31 — a chore keeps its steps; its dealt hands are only marked to hold no trade card.
    expect((withOutcomeStepDeal(routine).steps[0] as ActionStep).deal).toEqual({ ...DEAL, noTrade: true });
    expect(withOutcomeStepDeal(routine).steps).toHaveLength(routine.steps.length);
  });

  it("Pilgrim's Offering stops for the player on the step that wins or loses it", () => {
    const pilgrim = getUnifiedTemplateById('reputation.heart.pilgrims_offering');
    expect(stepOffersPlayerMove(pilgrim, 0)).toBe(true);
    expect(stepOffersPlayerMove(pilgrim, 1)).toBe(true);
  });
});

describe('build twenty: every rolling step of a dealt scene answers to the player', () => {
  it('a plain rolling step with no move borrows the nearest deal in the scene', () => {
    const t = { id: 't', name: 'T', steps: [step({ deal: DEAL }), step(), step({ reach: 'iron' })] } as unknown as UnifiedActionTemplate;
    const out = withOutcomeStepDeal(t).steps as ActionStep[];
    expect(out[1].deal).toEqual(DEALT);
    expect(out[2].deal).toEqual(DEALT);
  });

  it('a scene whose moves are all authored specials deals by the step reach', () => {
    const t = { id: 't', name: 'T', steps: [step({ nudges: [{} as never] }), step({ reach: 'iron' })] } as unknown as UnifiedActionTemplate;
    const out = withOutcomeStepDeal(t).steps as ActionStep[];
    expect(out[1].deal).toEqual({ count: 4, tags: ['might', 'peril'] });
  });

  it.each(['ts.quest.consecrate_ground', 'ts.quest.tend_shrine', 'encounter.the_haggle', 'encounter.slice.swindler_found'])(
    '%s stops for the player on every rolling step',
    (id) => {
      const t = getUnifiedTemplateById(id);
      expect(t).toBeDefined();
      t!.steps.forEach((s, i) => {
        const rolls = 'variants' in s ? true : (s.difficulty ?? 0) > 0;
        if (rolls) expect(stepOffersPlayerMove(t, i)).toBe(true);
      });
    },
  );
});

describe('build twenty-three: a scene with no move anywhere is dealt by its reach', () => {
  it('every rolling step of a once "Theirs alone" scene gets a hand', () => {
    const t = { id: 't', name: 'T', steps: [step(), step({ reach: 'iron', difficulty: 0 }), step({ reach: 'iron' })] } as unknown as UnifiedActionTemplate;
    const out = withOutcomeStepDeal(t).steps as ActionStep[];
    expect(out[0].deal?.tags).toEqual(['social', 'presence']);
    expect(out[1].deal).toBeUndefined();
    expect(out[2].deal?.tags).toEqual(['might', 'peril']);
  });
});
