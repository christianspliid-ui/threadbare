/**
 * Unified Action Lifecycle — create, progress, advance, complete, and query unified actions.
 *
 * Pure functions operating on UnifiedAction instances. No mutation — all
 * functions return new instances. Mirrors the pattern of actionLifecycle.ts
 * but supports multi-step actions with per-step fail behaviors and
 * scale-based priority sorting.
 *
 * Design doc: Docs/plans/2026-03-12-unified-action-system-design.md
 */

import { CARDS_PAY_ON_THEIR_STEP } from '../data/nudge-constants';
import type {
  UnifiedAction,
  UnifiedActionOutcome,
  UnifiedActionTemplate,
  ActionStep,
  StepOutcome,
  ActionScale,
  ClimaxStepFit,
} from '../types/unifiedAction';
import type { EncounterSupportBinding, EncounterChoiceMemory } from '../types/encounter';
import { SCALE_PRIORITY, isStepSuccess, isStepFailure, isActionStepBranch } from '../types/unifiedAction';
import { tierScaledDuration } from './targetTierScaling';
import { FIGHT_RESULT_ACTION_OUTCOME } from '../data/fight-constants';
import { FINAL_STEP_FAILURE_LOSES } from '../data/encounter-experience-constants';

// ─── Counter for deterministic IDs ──────────────────────────────

let actionCounter = 0;

/** Reset counter for testing. */
export function resetUnifiedActionCounter(): void {
  actionCounter = 0;
}

// ─── Step Resolution ───────────────────────────────────────────

/**
 * Resolve a step definition from a template, handling branch points.
 * If the step at `stepIndex` is a branch, looks up the choice made at
 * the branch's `branchOnStep` in the choice history and returns the
 * matching variant (or fallback).
 * If it's a plain ActionStep, returns it directly.
 */
export function resolveStepDefinition(
  template: UnifiedActionTemplate,
  stepIndex: number,
  choiceHistory?: readonly EncounterChoiceMemory[],
  climaxFit?: ClimaxStepFit,
): ActionStep {
  const step = template.steps[stepIndex];
  if (!isActionStepBranch(step)) return applyClimaxFit(step, stepIndex, climaxFit);

  // Find the choice at the branch point step
  const branchChoice = choiceHistory?.find(c => c.stepIndex === step.branchOnStep);
  if (!branchChoice) return applyClimaxFit(step.fallback, stepIndex, climaxFit);

  return applyClimaxFit(step.variants[branchChoice.choiceId] ?? step.fallback, stepIndex, climaxFit);
}

/**
 * THR-2227 — did the god commit at least one card anywhere in this chapter? A card
 * on an earlier step (`cardsCommitted`, set as the spent hand is cleared), a card on
 * the current or final step (`activeNudges`), or a remembered nudge commit.
 */
export function actionGodPaid(
  action: Pick<UnifiedAction, 'activeNudges' | 'choiceHistory'> & Partial<Pick<UnifiedAction, 'cardsCommitted'>>,
): boolean {
  if (action.cardsCommitted === true) return true;
  if ((action.activeNudges?.length ?? 0) > 0) return true;
  return (action.choiceHistory ?? []).some((c) => c.interventionType === 'nudge_committed');
}

/**
 * THR-2227 — hand back the step with its stored climax fit applied: the fitted
 * difficulty on a `fitBareForecast` step, the earned slots on a `dealEarned` step's
 * deal count. A fit for another step, or a step that asks for neither, comes back
 * **by reference**, so every other step is byte-identical (NFP #6).
 */
export function applyClimaxFit(
  step: ActionStep,
  stepIndex: number,
  climaxFit: ClimaxStepFit | undefined,
): ActionStep {
  if (!step || !climaxFit || climaxFit.stepIndex !== stepIndex) return step;
  const fitDifficulty = (step.fitBareForecast !== undefined || step.bareFloor !== undefined || (climaxFit.heldFloor === true && climaxFit.fitted))
    && Number.isFinite(climaxFit.fittedDifficulty);
  const addEarned = step.dealEarned !== undefined && step.deal !== undefined && climaxFit.earnedSlots > 0;
  if (!fitDifficulty && !addEarned) return step;
  return {
    ...step,
    ...(fitDifficulty ? { difficulty: climaxFit.fittedDifficulty } : {}),
    ...(addEarned && step.deal ? { deal: { ...step.deal, count: step.deal.count + climaxFit.earnedSlots } } : {}),
  };
}

// ─── Creation ───────────────────────────────────────────────────

export interface CreateUnifiedActionParams {
  readonly actorId: string;
  readonly templateId: string;
  readonly targetId: string;
  readonly scale: ActionScale;
  readonly source: 'agent' | 'player' | 'system';
  readonly tick: number;
  readonly template: UnifiedActionTemplate;
  readonly rng: () => number;
  readonly essencePaid?: number;
  readonly supportBindings?: readonly EncounterSupportBinding[];
  readonly clearanceGateIds?: readonly string[];
  /** Rarity tier after Focus buff was applied (THR-416). Omit if no buff was active. */
  readonly effectiveRarityTier?: import('../types/rarity').RarityTier;
  /**
   * Properties of the target node, for steps whose duration is target-derived
   * (THR-1100). Only read when the step carries
   * `difficultyContext: 'target_tier_scaled'`; every other template ignores it.
   *
   * This is the whole reason THR-1073 could not scale duration: the draw happens
   * here, and this constructor had a target *id* but nothing to resolve it
   * against. Passing the properties — not a `WorldGraph` — keeps the lifecycle
   * free of graph traversal, and every caller that needs it already holds the
   * node (`graph.getNode(targetId)?.properties`). Omitting it is fail-soft: the
   * ramp clamps to its first entry, which is the pre-THR-1100 behaviour.
   */
  readonly targetProperties?: Readonly<Record<string, unknown>>;
}

/**
 * Create a new unified action from a template.
 * Computes initial stepDuration from the first step's duration range using rng,
 * scaled by the target's attachment tier when the step opts in (THR-1100).
 */
export function createUnifiedAction(params: CreateUnifiedActionParams): UnifiedAction {
  const {
    actorId, templateId, targetId, scale, source, tick, template, rng,
    essencePaid, supportBindings, clearanceGateIds, effectiveRarityTier,
    targetProperties,
  } = params;
  const firstStep = resolveStepDefinition(template, 0);
  const stepDuration = computeStepDuration(tierScaledDuration(firstStep, targetProperties), rng);

  return {
    actionId: `ua_${++actionCounter}`,
    actorId,
    templateId,
    targetId,
    scale,
    source,
    startTick: tick,
    currentStep: 0,
    stepProgress: 0,
    stepDuration,
    essencePaid,
    resolved: false,
    stepOutcomes: [],
    supportBindings,
    clearanceGateIds,
    ...(effectiveRarityTier !== undefined && { effectiveRarityTier }),
  };
}

// ─── Progression ────────────────────────────────────────────────

/**
 * Advance an action's step progress by 1 tick.
 * Returns a new instance — no mutation.
 */
export function progressUnifiedAction(action: UnifiedAction): UnifiedAction {
  if (action.resolved) return action;
  return {
    ...action,
    stepProgress: action.stepProgress + 1,
  };
}

/**
 * THR-1730 — drop a minimised-step hold. A hold is per step and never carries
 * into the next one (an object spread would carry it). Same object when absent.
 */
export function withoutPlayerHold(action: UnifiedAction): UnifiedAction {
  if (action.playerHold === undefined) return action;
  const rest: { -readonly [K in keyof UnifiedAction]?: UnifiedAction[K] } = { ...action };
  delete rest.playerHold;
  return rest as UnifiedAction;
}

/**
 * Check if the current step has completed (progress >= duration).
 */
export function isStepComplete(action: UnifiedAction): boolean {
  return action.stepProgress >= action.stepDuration;
}

// ─── Step Advancement ───────────────────────────────────────────

/**
 * Advance to the next step or mark the action resolved.
 *
 * Behavior depends on the step outcome and the step's failBehavior:
 * - success on non-final step → advance to next step
 * - success on final step → mark resolved with 'success'
 * - failure with 'fail_action' → mark resolved with 'failure'
 * - failure with 'continue_weakened' → advance to next step anyway
 *
 * @param action Current action state
 * @param outcome The outcome of the just-completed step
 * @param template The action's template (needed for step definitions)
 * @param rng Random number generator for computing next step duration
 * @param targetProperties Target node properties, for a next step whose duration
 *   is target-derived (THR-1100). Same contract as
 *   {@link CreateUnifiedActionParams.targetProperties}: read only under
 *   `difficultyContext: 'target_tier_scaled'`, fail-soft when omitted. Threaded
 *   here as well as at creation so the scaling is a property of the *step*, not
 *   of being step 0 — no tier-scaled template is multi-step today, and a later
 *   one must not silently draw the tier-1 range from step 1 onward.
 * @returns Updated action
 */
/**
 * THR-1664 — the outcome the action will resolve with once `outcome` is applied, or
 * `undefined` when the action will advance to another step. Pure and draw-free: the
 * same three terminal branches as {@link advanceStep} (hard failure, a set fight
 * result, the final step), read without the next-step duration roll, so a step's
 * outcome effects can know how the encounter ends before `advanceStep` runs.
 */
export function terminalActionOutcome(
  action: UnifiedAction,
  outcome: StepOutcome,
  template: UnifiedActionTemplate,
): UnifiedActionOutcome | undefined {
  const currentStepDef = resolveStepDefinition(template, action.currentStep, action.choiceHistory, action.climaxFit);
  if (isStepFailure(outcome) && (
    currentStepDef.failBehavior === 'fail_action' || outcome === 'critical_failure'
  )) {
    return outcome === 'critical_failure' ? 'critical_failure' : 'failure';
  }
  const fightResult = action.fightState?.result;
  if (fightResult) return FIGHT_RESULT_ACTION_OUTCOME[fightResult];
  if (action.currentStep + 1 >= template.steps.length) {
    return computeFinalActionOutcome([...action.stepOutcomes, outcome]);
  }
  return undefined;
}

export function advanceStep(
  action: UnifiedAction,
  outcome: StepOutcome,
  template: UnifiedActionTemplate,
  rng: () => number,
  targetProperties?: Readonly<Record<string, unknown>>,
): UnifiedAction {
  // THR-1730 (E4): every branch below spreads `action`; the step is over, so its hold is too.
  action = withoutPlayerHold(action);
  const currentStepDef = resolveStepDefinition(template, action.currentStep, action.choiceHistory, action.climaxFit);
  const newStepOutcomes = [...action.stepOutcomes, outcome];

  // Hard failure with fail_action → entire action fails
  // critical_failure always triggers fail_action regardless of template setting
  if (isStepFailure(outcome) && (
    currentStepDef.failBehavior === 'fail_action' || outcome === 'critical_failure'
  )) {
    const actionOutcome: UnifiedActionOutcome = outcome === 'critical_failure' ? 'critical_failure' : 'failure';
    return {
      ...action,
      resolved: true,
      outcome: actionOutcome,
      stepOutcomes: newStepOutcomes,
      hadCriticalStep: computeHadCriticalStep(newStepOutcomes),
    };
  }

  // THR-1538 (plan doc §6) — a fight whose result is set ends the action now, like
  // the natural final step, but its outcome is read from the result, never from
  // `computeFinalActionOutcome`: that reads any failure in the history as
  // `success_at_cost`, so a yield would read as a success. Runs after the
  // critical-failure short-circuit above and never overrides it (a rout or a
  // struck-down fighter already maps to `critical_failure`).
  const fightResult = action.fightState?.result;
  if (fightResult) {
    return {
      ...action,
      resolved: true,
      outcome: FIGHT_RESULT_ACTION_OUTCOME[fightResult],
      stepOutcomes: newStepOutcomes,
      hadCriticalStep: computeHadCriticalStep(newStepOutcomes),
    };
  }

  // Check if this was the final step
  const nextStepIndex = action.currentStep + 1;
  if (nextStepIndex >= template.steps.length) {
    // Final step — determine overall outcome from the step history
    const finalOutcome = computeFinalActionOutcome(newStepOutcomes);
    return {
      ...action,
      resolved: true,
      outcome: finalOutcome,
      stepOutcomes: newStepOutcomes,
      hadCriticalStep: computeHadCriticalStep(newStepOutcomes),
    };
  }

  // Advance to next step
  const nextStep = resolveStepDefinition(template, nextStepIndex, action.choiceHistory);
  const nextDuration = computeStepDuration(tierScaledDuration(nextStep, targetProperties), rng);

  // THR-1801 — `activeNudges` is the hand committed to the *current* step, and
  // it was spent on the step that just resolved. Carrying it into the next step
  // let that step resolve with cards nobody paid for (dealt ids repeat across
  // steps) and made the stage pre-select them, charging the player again. The
  // per-step record survives in `choiceHistory` (THR-1123), which every
  // retrospective reader uses. Final-step and fight-result returns above keep
  // the hand: the aftermath dispatch reads it off the step it was played on.
  const withoutSpentHand: { -readonly [K in keyof UnifiedAction]?: UnifiedAction[K] } = { ...action };
  delete withoutSpentHand.activeNudges;
  // THR-2211 — an empty commit leaves no choiceHistory entry; keep the fact that
  // the god was there, so the chapter's ending still stops for them.
  if (action.activeNudges !== undefined && action.activeNudges.length === 0) {
    withoutSpentHand.emptyHandCommitted = true;
  }
  // THR-2227 — a hand with cards in it was paid for; keep that fact too. The
  // choice-history entry cannot carry it on a pole or branch step (the decided
  // pole replaces it at the same step index).
  if ((action.activeNudges?.length ?? 0) > 0) {
    withoutSpentHand.cardsCommitted = true;
    // 2026-12-31 — the spent hand still owes its side prices and grants; the aftermath
    // phase pays them against the step it was played on.
    if (CARDS_PAY_ON_THEIR_STEP) {
      withoutSpentHand.stepHandsPending = [
        ...(action.stepHandsPending ?? []),
        { step: action.currentStep, ids: [...(action.activeNudges ?? [])] },
      ];
    }
  }

  return {
    ...(withoutSpentHand as UnifiedAction),
    currentStep: nextStepIndex,
    stepProgress: 0,
    stepDuration: nextDuration,
    stepOutcomes: newStepOutcomes,
  };
}

// ─── Completion ─────────────────────────────────────────────────

/**
 * Mark an action as resolved with a specific outcome.
 * Used for external resolution (e.g., contestation outcomes).
 */
export function completeUnifiedAction(
  action: UnifiedAction,
  outcome: UnifiedActionOutcome,
): UnifiedAction {
  return {
    ...withoutPlayerHold(action),
    resolved: true,
    outcome,
  };
}

// ─── Queries ────────────────────────────────────────────────────

/**
 * Check if an agent has no active (unresolved) unified actions.
 */
export function isUnifiedAgentIdle(
  actions: readonly UnifiedAction[],
  agentId: string,
): boolean {
  return !actions.some((a) => a.actorId === agentId && !a.resolved);
}

/**
 * Get only the unresolved actions from a list.
 */
export function getActiveUnifiedActions(
  actions: readonly UnifiedAction[],
): UnifiedAction[] {
  return actions.filter((a) => !a.resolved);
}

/**
 * Sort actions by priority: scale band first (cosmic → personal),
 * then FIFO by startTick within the same band.
 *
 * Returns a new sorted array — no mutation.
 */
export function sortByPriority(
  actions: readonly UnifiedAction[],
): UnifiedAction[] {
  return [...actions].sort((a, b) => {
    const scaleDiff = SCALE_PRIORITY[a.scale] - SCALE_PRIORITY[b.scale];
    if (scaleDiff !== 0) return scaleDiff;
    return a.startTick - b.startTick;
  });
}

// ─── Helpers ────────────────────────────────────────────────────

/**
 * Compute step duration from a range using the provided RNG.
 * Zero-duration beats are allowed so an encounter step can resolve on the next tick
 * without waiting extra in-world time.
 */
function computeStepDuration(
  range: { readonly min: number; readonly max: number },
  rng: () => number,
): number {
  const { min, max } = range;
  if (min === max) return Math.max(0, min);
  return Math.max(0, min + Math.floor(rng() * (max - min + 1)));
}

/**
 * Phase 3: Determine the overall action outcome from the full step outcome history.
 *
 * Rules:
 * - The final step failed → failure (`FINAL_STEP_FAILURE_LOSES`): how it ended
 *   decides it, and a mortal who pushed on only to fail at the end has lost
 * - An earlier step failure with continue_weakened → success_at_cost
 * - Any success_at_cost step → success_at_cost (costs propagate)
 * - Any critical_success step on an otherwise clean run → critical_success
 *   (THR-571: relaxed from "all-crit OR final-step-crit" so a single fluke of
 *   brilliance is not aggregated away when it lands mid-action)
 * - Mix of plain successes only → success
 */
function computeFinalActionOutcome(stepOutcomes: readonly StepOutcome[]): UnifiedActionOutcome {
  if (stepOutcomes.length === 0) return 'failure';

  const finalStep = stepOutcomes[stepOutcomes.length - 1];
  if (FINAL_STEP_FAILURE_LOSES && isStepFailure(finalStep)) {
    return finalStep === 'critical_failure' ? 'critical_failure' : 'failure';
  }

  const hasAnyFailure = stepOutcomes.some(isStepFailure);
  const hasAnyCost = stepOutcomes.includes('success_at_cost') || stepOutcomes.includes('near_miss');

  // If any step was a failure that continued (continue_weakened), the action
  // succeeded but at cost — the agent pushed through damaged
  if (hasAnyFailure) return 'success_at_cost';

  // Any step was success_at_cost → whole action is success_at_cost
  if (hasAnyCost) return 'success_at_cost';

  // THR-571: any critical-success step on a clean run (no failures/costs, guaranteed
  // by the early returns above) → critical_success. Previously required all-crit or a
  // final-step crit, which made surviving crits nearly unreachable at aggregation.
  if (stepOutcomes.some(o => o === 'critical_success')) return 'critical_success';

  return 'success';
}

/**
 * THR-571: Reduce a step-outcome history to the polarity of any mid-action critical
 * step, preserved on the resolved action so prose/aftermath can reference it even when
 * the final outcome collapses to success_at_cost. A disaster survived ('failure') wins
 * over a fluke of brilliance ('success') when both occurred; null when neither did.
 */
export function computeHadCriticalStep(
  stepOutcomes: readonly StepOutcome[],
): 'success' | 'failure' | null {
  if (stepOutcomes.some(o => o === 'critical_failure')) return 'failure';
  if (stepOutcomes.some(o => o === 'critical_success')) return 'success';
  return null;
}
