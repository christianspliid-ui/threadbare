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

import type { ActionStep, ActionStepBranch, DealContextTag, UnifiedActionTemplate } from '../types/unifiedAction';
import type { ReachDomain } from '../types/traits';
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
 * Build twenty — what a step's reach is about, for the dealer's context term, when the
 * scene declares no deal anywhere (its moves are all authored specials). Two tags each,
 * the pair the authored deals of that reach use most.
 */
export const REACH_DEAL_TAGS: Readonly<Record<ReachDomain, readonly DealContextTag[]>> = {
  iron: ['might', 'peril'],
  gold: ['social', 'craft'],
  shadow: ['shadow', 'finesse'],
  veil: ['lore', 'insight'],
  heart: ['social', 'presence'],
  eye: ['insight', 'lore'],
  stone: ['craft', 'labor'],
  star: ['lore', 'wild'],
};

/**
 * Build twenty — a scene's other rolling steps answer to the player too. Agent players
 * on build nineteen still met "your cards were on another step, and this one was faced
 * alone" (Consecrate the Ground) and haggles whose last two steps played themselves.
 * `false` keeps build nineteen's rule: only the deciding branch step of a dealt scene.
 */
export const DEAL_EVERY_ROLLING_STEP = true;

/**
 * Build twenty-three — a scene that authors no move anywhere ("Theirs alone") is
 * dealt too: each rolling step gets a hand fitted to its reach. Spliid, 2026-12-09:
 * scenes are "the meat and potatoes of the game"; over three played ages 83 of 155
 * stories of bound mortals gave the god no move. `false` leaves them as written.
 */
export const DEAL_THEIRS_ALONE_SCENES = true;

/** The deal a moveless step borrows: the nearest dealt step before it, else the first after it. */
function borrowedDeal(
  steps: readonly (ActionStep | ActionStepBranch)[],
  index: number,
  reach: ReachDomain,
): NonNullable<ActionStep['deal']> {
  const plain = (s: ActionStep | ActionStepBranch | undefined) => (s && !isBranch(s) ? s.deal : undefined);
  let found: ActionStep['deal'];
  for (let i = index - 1; i >= 0 && !found; i--) found = plain(steps[i]);
  for (let i = index + 1; i < steps.length && !found; i++) found = plain(steps[i]);
  const deal = found ?? { count: NUDGE_HAND_MIN, tags: REACH_DEAL_TAGS[reach] };
  // A borrowed deal stands alone (the step authors no specials), so the fill alone
  // must make a whole hand.
  return { ...deal, count: Math.max(deal.count, NUDGE_HAND_MIN) };
}

/**
 * Give each moveless, rolling step of a scene that offers the player any move a hand:
 * a branch step's variants get the deal of the step they branch on (build nineteen);
 * any other such step, and a branch whose source deals nothing, borrows the nearest
 * deal in the scene, or a hand fitted to its reach. A scene that offers no move at all
 * ("Theirs alone") is dealt the same way unless `DEAL_THEIRS_ALONE_SCENES` is off.
 * Returns the same object when nothing changes.
 */
/** A chore's dealt hands hold no trade card: a chore's loss wears nobody, so the price would be a lie. */
function withoutTrade(template: UnifiedActionTemplate): UnifiedActionTemplate {
  const stamp = (s: ActionStep): ActionStep => (s.deal && !s.deal.noTrade ? { ...s, deal: { ...s.deal, noTrade: true } } : s);
  let changed = false;
  const steps = (template.steps ?? []).map((step) => {
    if (!isBranch(step)) {
      const next = stamp(step);
      if (next !== step) changed = true;
      return next;
    }
    const variants: Record<string, ActionStep> = {};
    for (const [k, v] of Object.entries(step.variants)) {
      variants[k] = stamp(v);
      if (variants[k] !== v) changed = true;
    }
    const fallback = stamp(step.fallback);
    if (fallback !== step.fallback) changed = true;
    return { ...step, variants, fallback };
  });
  return changed ? { ...template, steps } as UnifiedActionTemplate : template;
}

export function withOutcomeStepDeal(template: UnifiedActionTemplate): UnifiedActionTemplate {
  if (template.routine === true) return withoutTrade(template);
  if (!DEAL_OUTCOME_STEPS) return template;
  const steps = template.steps ?? [];
  if (DEAL_EVERY_ROLLING_STEP && !DEAL_THEIRS_ALONE_SCENES) {
    const anyMove = steps.some((s) => (isBranch(s) ? [...Object.values(s.variants), s.fallback] : [s]).some(offersMove));
    if (!anyMove) return template;
  }
  let changed = false;
  const next = steps.map((step, index) => {
    if (!isBranch(step)) {
      if (!DEAL_EVERY_ROLLING_STEP || offersMove(step) || !((step.difficulty ?? 0) > 0)) return step;
      changed = true;
      return { ...step, deal: borrowedDeal(steps, index, step.reach) };
    }
    const source = steps[step.branchOnStep];
    const sourceDeal = source && !isBranch(source) ? source.deal : undefined;
    if (!sourceDeal && !DEAL_EVERY_ROLLING_STEP) return step;
    // The deciding step authors no cards of its own, so the fill alone must make a
    // whole hand (`NUDGE_HAND_MIN`); the step it branches on had its specials too.
    const dealFor = (v: ActionStep) => (sourceDeal
      ? { ...sourceDeal, count: Math.max(sourceDeal.count, NUDGE_HAND_MIN) }
      : borrowedDeal(steps, index, v.reach));
    const variants: Record<string, ActionStep> = {};
    let stepChanged = false;
    for (const [key, variant] of Object.entries(step.variants)) {
      const out = dealt(variant, dealFor(variant));
      if (out !== variant) stepChanged = true;
      variants[key] = out;
    }
    const fallback = dealt(step.fallback, dealFor(step.fallback));
    if (fallback !== step.fallback) stepChanged = true;
    if (!stepChanged) return step;
    changed = true;
    return { ...step, variants, fallback };
  });
  return changed ? { ...template, steps: next } : template;
}
