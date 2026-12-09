/**
 * THR-2179 (slice 2) — the five chapters The First most often met alone now
 * deal the god a hand on step 0, and only on step 0.
 *
 * Asserted on the SHIPPED objects (`getUnifiedTemplateById`), never on the raw
 * authoring arrays: `encounter-content.ts` runs its entries through a field
 * allowlist converter, which once dropped `deal` silently (THR-1634 E1).
 */
import { describe, expect, it } from 'vitest';
import { getUnifiedTemplateById } from '../unified-action-templates';
import { chapterOffersPlayerMove } from '../../engine/playerStepHold';
import { DEAL_DEFAULT_COUNT } from '../nudge-constants';
import { isActionStepBranch, type ActionStep, type ActionStepOrBranch } from '../../types/unifiedAction';

function plainStep(step: ActionStepOrBranch): ActionStep {
  if (isActionStepBranch(step)) throw new Error('expected a plain step, got a branch');
  return step;
}

const STEP_ZERO_DEAL_TEMPLATES: ReadonlyArray<readonly [string, string]> = [
  ['ts.quest.consecrate_ground', 'lore'],
  ['encounter.the_haggle', 'finesse'],
  ['ts.quest.tend_shrine', 'lore'],
  ['encounter.market_haggle', 'finesse'],
  ['ts.quest.heal_the_sick', 'presence'],
];

describe('THR-2179 — step-0 dealt hand on the five alone chapters', () => {
  it.each(STEP_ZERO_DEAL_TEMPLATES)('%s deals a pure-fill hand on step 0', (id, tag) => {
    const template = getUnifiedTemplateById(id);
    expect(template, `${id} is registered`).toBeDefined();
    const step0 = plainStep(template!.steps![0]);
    expect(step0.deal).toEqual({ count: DEAL_DEFAULT_COUNT, tags: [tag] });
    // Pure fill: no authored specials were added alongside the deal.
    expect(step0.nudges ?? []).toHaveLength(0);
  });

  // Build twenty — the later steps were the mortal's own, and agent players lost
  // Consecrate the Ground on a step they never saw. They now borrow step 0's deal,
  // raised to a whole hand (`withOutcomeStepDeal`).
  it.each(STEP_ZERO_DEAL_TEMPLATES)('%s deals its later rolling steps the same hand', (id, tag) => {
    const template = getUnifiedTemplateById(id)!;
    const later = template.steps!.slice(1).map(plainStep).filter((s) => (s.difficulty ?? 0) > 0);
    expect(later.length).toBeGreaterThan(0);
    for (const step of later) {
      expect(step.deal?.tags).toEqual([tag]);
    }
  });

  it.each(STEP_ZERO_DEAL_TEMPLATES)('%s now offers the player a move (THR-2178 "Waits for you")', (id) => {
    expect(chapterOffersPlayerMove(getUnifiedTemplateById(id))).toBe(true);
  });
});
