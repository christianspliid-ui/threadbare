/**
 * The deciding step of a scene answers to the player.
 *
 * The most-met scenes are shaped "meet, then decide": step one is the mortal's
 * choice, which the player leans with a dealt hand, and step two is a branch step
 * that rolls how the choice went. That second step authored no hand, so it played
 * out unseen (`SKIP_STEPS_WITHOUT_PLAYER_MOVE`), and the roll that wins or loses
 * the scene was the one roll the player had no card on. Three agent players named
 * it (2026-12-08): "a scene resolves its last step unseen".
 *
 * This overlay gives such a step the hand its scene already declares: every
 * variant of a branch step that rolls and offers no move is dealt the same fill
 * as the step it branches on. Dealing draws on cards the player already holds
 * (`dealHand`, pure and zero-PRNG), so nothing new is authored and the step now
 * holds for the player like any other.
 *
 * Applied once in `withRegistryOverlays`. A step that authors nudges or a deal
 * keeps them; a step that rolls nothing (`difficulty` 0) stays moveless.
 */

import type { ActionStep, ActionStepBranch, UnifiedActionTemplate } from '../types/unifiedAction';
import { NUDGE_HAND_MIN } from './content-eval/nudgeAuthoringConstants';

/** Kill switch. `false` restores the unseen deciding step. */
export const DEAL_OUTCOME_STEPS = true;

function isBranch(step: ActionStep | ActionStepBranch): step is ActionStepBranch {
  return (step as ActionStepBranch).variants !== undefined && (step as ActionStepBranch).fallback !== undefined;
}

function offersMove(step: ActionStep): boolean {
  return (step.nudges?.length ?? 0) > 0 || step.deal !== undefined;
}

function dealt(step: ActionStep, deal: NonNullable<ActionStep['deal']>): ActionStep {
  if (offersMove(step) || !((step.difficulty ?? 0) > 0)) return step;
  return { ...step, deal };
}

/**
 * Give each moveless, rolling variant of a branch step the deal of the step it
 * branches on. Returns the same object when nothing changes.
 */
export function withOutcomeStepDeal(template: UnifiedActionTemplate): UnifiedActionTemplate {
  if (!DEAL_OUTCOME_STEPS || template.routine === true) return template;
  const steps = template.steps ?? [];
  let changed = false;
  const next = steps.map((step) => {
    if (!isBranch(step)) return step;
    const source = steps[step.branchOnStep];
    if (!source || isBranch(source) || source.deal === undefined) return step;
    // The deciding step authors no cards of its own, so the fill alone must make a
    // whole hand (`NUDGE_HAND_MIN`); the step it branches on had its specials too.
    const deal = { ...source.deal, count: Math.max(source.deal.count, NUDGE_HAND_MIN) };
    const variants: Record<string, ActionStep> = {};
    let stepChanged = false;
    for (const [key, variant] of Object.entries(step.variants)) {
      const out = dealt(variant, deal);
      if (out !== variant) stepChanged = true;
      variants[key] = out;
    }
    const fallback = dealt(step.fallback, deal);
    if (fallback !== step.fallback) stepChanged = true;
    if (!stepChanged) return step;
    changed = true;
    return { ...step, variants, fallback };
  });
  return changed ? { ...template, steps: next } : template;
}
