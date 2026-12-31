/**
 * THR-2227 (plan THR-2204 § Engine, slice 2) — the climax step's fit and earned hand.
 *
 * A step that carries `fitBareForecast` has its difficulty fitted, once, when it is
 * entered, so the bare (no-card) chance the Stage opens on is that target for this
 * mortal — the Apotheosis is always in doubt, and the god's hand always matters. A
 * step that carries `dealEarned: 'apotheosis'` deals extra cards for the First's
 * chapters the god paid into. Both are stored on the action (`climaxFit`) and read
 * by every derivation of the step through `resolveStepDefinition`, so the hand the
 * Stage shows, the forecast and the roll all read one value (Law 18, NFP #7).
 *
 * Pure and rng-free: the fit is a bisection over the same forecast the Stage and
 * the roll use (`computeBaseStepForecast` → `scaledStepProbability`); nothing here
 * draws from a stream or a marble bag.
 *
 * Fail-soft (NFP #4): a missing template, step or actor leaves the action as it
 * is; a fit that cannot bracket its target keeps the authored difficulty.
 */

import type { GameState } from '../types/gameState';
import type { ChapterRecord } from '../types/chapterRecord';
import type {
  ActionStep,
  ClimaxStepFit,
  UnifiedAction,
  UnifiedActionTemplate,
} from '../types/unifiedAction';
import {
  APOTHEOSIS_EARNED_SLOTS_MAX,
  APOTHEOSIS_PAID_CHAPTERS_PER_SLOT,
  FIT_ITERATIONS,
  NUDGE_ESSENCE_COST_SCALE,
} from '../data/nudge-constants';
import { getUnifiedTemplateById } from '../data/unified-action-templates';
import { HELD_FLOOR_LIFTS_EVERY_STORY, HELD_STORY_WORST_STEP_FLOOR } from '../data/loop-shape';
import { heldOnAsksYou, stepKeepsOwnNumbers } from './godsHandWeight';
import { actionGodPaid, resolveStepDefinition } from './unifiedActionLifecycle';
import { computeBaseStepForecast } from './views/stage/baseStepForecast';
import { collectHeldTraitIds, resolveTraitVariants } from './encounters/nudges';
import { composeDealtStepFromState } from './encounters/dealHand';
import { emitTrace } from './traceBuffer';
import { APOTHEOSIS_ENCOUNTER_TEMPLATE_ID } from '../data/aspect-content';
import type { ThreadEdgeProperties } from '../types/influence';

/**
 * Does the held-story floor lift this step (`HELD_FLOOR_LIFTS_EVERY_STORY`)? Keyed like the
 * held-story rise: a story (not a chore) of a mortal held on "Asks you", on a step that offers a
 * hand, not a fight and not a step that keeps its own numbers or its own fit.
 */
export function heldFloorApplies(
  state: Pick<GameState, 'graph'>,
  action: Pick<UnifiedAction, 'actorId'>,
  template: Pick<UnifiedActionTemplate, 'routine'>,
  step: ActionStep | undefined,
): boolean {
  if (!HELD_FLOOR_LIFTS_EVERY_STORY || HELD_STORY_WORST_STEP_FLOOR <= 0 || !step) return false;
  if (template.routine === true || step.fightRole || stepKeepsOwnNumbers(step)) return false;
  if (step.fitBareForecast !== undefined) return false;
  if ((step.nudges?.length ?? 0) === 0 && step.deal === undefined) return false;
  return heldOnAsksYou(state.graph, action.actorId);
}

/** Does this step ask for a stored climax fit? */
export function stepWantsClimaxFit(
  step: (Pick<ActionStep, 'fitBareForecast' | 'dealEarned'> & Partial<Pick<ActionStep, 'bareFloor'>>) | undefined,
): boolean {
  return !!step && (step.fitBareForecast !== undefined || step.dealEarned !== undefined || step.bareFloor !== undefined);
}

/**
 * The First's paid chapters → earned cards: one per `APOTHEOSIS_PAID_CHAPTERS_PER_SLOT`
 * archived chapters of `actorId` in which the god committed a card, capped at
 * `APOTHEOSIS_EARNED_SLOTS_MAX`. Records from before `godPaid` existed read as unpaid.
 */
export function apotheosisEarnedSlots(
  archive: readonly Pick<ChapterRecord, 'actorId' | 'godPaid' | 'resolved'>[] | undefined,
  actorId: string,
): number {
  if (!archive || !actorId) return 0;
  let paid = 0;
  for (const record of archive) {
    if (record.actorId === actorId && record.resolved !== false && record.godPaid === true) paid++;
  }
  const perSlot = Math.max(1, APOTHEOSIS_PAID_CHAPTERS_PER_SLOT);
  return Math.max(0, Math.min(APOTHEOSIS_EARNED_SLOTS_MAX, Math.floor(paid / perSlot)));
}

/**
 * Fit the action's current step, or `undefined` when it asks for none. Reads the
 * authored step (no stored fit), so a re-fit never compounds on itself.
 */
export function computeClimaxFit(
  state: GameState,
  action: UnifiedAction,
  template: UnifiedActionTemplate,
): ClimaxStepFit | undefined {
  const stepIndex = action.currentStep;
  const step = resolveStepDefinition(template, stepIndex, action.choiceHistory);
  const heldFloor = heldFloorApplies(state, action, template, step);
  if (!stepWantsClimaxFit(step) && !heldFloor) return undefined;
  const floor = step.bareFloor ?? (heldFloor ? HELD_STORY_WORST_STEP_FLOOR : undefined);

  const earnedSlots = step.dealEarned === 'apotheosis' && step.deal
    ? apotheosisEarnedSlots(state.chapterArchive, action.actorId)
    : 0;

  let fittedDifficulty = step.difficulty;
  let bareChance = Number.NaN;
  let fitted = false;
  if (step.fitBareForecast !== undefined || floor !== undefined) {
    try {
      const variants = resolveTraitVariants(template, collectHeldTraitIds(state.graph, action.actorId));
      // Bisect on the Stage's own base forecast at each candidate difficulty, so every
      // term that depends on the difficulty is re-decided as the Stage and the roll will
      // re-decide it on the fitted step: the mortal's step cast (its pre-card chance is
      // read at the step's difficulty), trait variants, test shapers, the scale floor.
      // A fit taken at the authored difficulty and frozen would miss the target for a
      // caster whose cast decision flips at the fitted one (review gate, round 1).
      const chanceAt = (difficulty: number): number => computeBaseStepForecast(
        state.graph, state, action, template, { ...step, difficulty }, variants,
      ).baseSummary.successProbability;
      // A floor only fits a step that stands under it; a target fits every step.
      const authoredChance = step.fitBareForecast === undefined ? chanceAt(step.difficulty) : Number.NaN;
      const target = step.fitBareForecast ?? floor!;
      const wanted = step.fitBareForecast !== undefined || authoredChance < target;
      if (wanted && chanceAt(0) >= target && chanceAt(1) <= target) {
        let lo = 0;
        let hi = 1;
        for (let i = 0; i < Math.max(1, FIT_ITERATIONS); i++) {
          const mid = (lo + hi) / 2;
          if (chanceAt(mid) > target) lo = mid;
          else hi = mid;
        }
        fittedDifficulty = (lo + hi) / 2;
        fitted = true;
      } else if (wanted && step.fitBareForecast === undefined && chanceAt(0) < target) {
        // The floor is out of reach for this mortal: the easiest the step can be.
        fittedDifficulty = 0;
        fitted = true;
      }
      bareChance = chanceAt(fittedDifficulty);
    } catch {
      fitted = false;
      fittedDifficulty = step.difficulty;
    }
  }

  return { stepIndex, fittedDifficulty, bareChance, fitted, earnedSlots, ...(heldFloor && step.bareFloor === undefined ? { heldFloor: true } : {}) };
}

/** The Apotheosis's hand on entry, for the `apotheosis.hand_built` trace. */
function traceHandBuilt(
  state: GameState,
  action: UnifiedAction,
  template: UnifiedActionTemplate,
  fit: ClimaxStepFit,
): void {
  try {
    const step = resolveStepDefinition(template, fit.stepIndex, action.choiceHistory, fit);
    const authored = step.nudges?.length ?? 0;
    const composed = composeDealtStepFromState(step, state).step.nudges ?? [];
    const dealtTotal = Math.max(0, composed.length - authored);
    // The step's deal count already carries the earned slots; whatever the dealer
    // could fill past the authored base request is the earned part.
    const baseRequest = step.deal ? Math.max(0, step.deal.count - fit.earnedSlots) : 0;
    const earned = Math.min(fit.earnedSlots, Math.max(0, dealtTotal - baseRequest));
    const pool = (state.essencePool ?? {}) as Readonly<Record<string, number>>;
    const primary = state.ascendantIdentity?.sphereAlignment?.primary;
    // A coarse "could pay for it": its own sphere's pool (or the primary's, for a
    // sphere-less card) covers its scaled price. The Stage's own gate is richer.
    const payable = composed.filter((n) => {
      const sphere = n.sphere ?? primary;
      const have = sphere ? (pool[sphere] ?? 0) : 0;
      return have >= n.essenceCost * NUDGE_ESSENCE_COST_SCALE;
    }).length;
    emitTrace({
      category: 'apotheosis.hand_built',
      tick: state.tick,
      agentId: action.actorId,
      actorId: action.actorId,
      actionId: action.actionId,
      stepIndex: fit.stepIndex,
      authored,
      dealt: dealtTotal - earned,
      earned,
      payable,
      fittedDifficulty: fit.fittedDifficulty,
      bareChance: fit.bareChance,
      fitted: fit.fitted,
      summary: `apotheosis.hand_built: ${action.actorId} step ${fit.stepIndex} — ${authored} authored + ${dealtTotal - earned} dealt + ${earned} earned; bare ${Number.isFinite(fit.bareChance) ? fit.bareChance.toFixed(2) : 'n/a'}`,
    });
  } catch {
    // A trace that cannot be built is skipped, never thrown (NFP #4).
  }
}

/**
 * Store a fit on every live action whose current step asks for one and has none
 * for that step yet. Returns the same array when nothing changed. Called by the
 * orchestrator after the step-advancing phase and after encounter seeding, so a
 * climax step carries its fit before it is posted and held.
 */
export function ensureClimaxFits(
  state: GameState,
  templates?: readonly UnifiedActionTemplate[],
): readonly UnifiedAction[] {
  const actions = state.unifiedActions ?? [];
  let changed = false;
  const next = actions.map((action) => {
    if (action.resolved) return action;
    if (action.climaxFit?.stepIndex === action.currentStep) {
      // A lift given because she waits for the god goes when she no longer does: the rise it
      // was fitted against is read live, and the eased step without it would be a gift.
      if (action.climaxFit.heldFloor === true && !heldOnAsksYou(state.graph, action.actorId)) {
        changed = true;
        const { climaxFit: _dropped, ...rest } = action;
        return rest as UnifiedAction;
      }
      return action;
    }
    try {
      const template = templates?.find((t) => t.id === action.templateId) ?? getUnifiedTemplateById(action.templateId);
      if (!template) return action;
      const fit = computeClimaxFit(state, action, template);
      if (!fit) return action;
      changed = true;
      const updated = { ...action, climaxFit: fit };
      if (action.templateId === APOTHEOSIS_ENCOUNTER_TEMPLATE_ID) traceHandBuilt(state, updated, template, fit);
      return updated;
    } catch {
      return action;
    }
  });
  return changed ? next : actions;
}


/**
 * THR-2227 — write a finished Apotheosis onto the mortal's thread edge
 * (`apotheosisBand`, `apotheosisGodPaid`), once per action. Mutates the edge in
 * place (the graph is mutated in place); returns true when anything was written so
 * the caller can touch the world. Fail-soft: a missing edge writes nothing.
 */
export function recordApotheosisResults(state: GameState): boolean {
  let wrote = false;
  for (const action of state.unifiedActions ?? []) {
    if (!action.resolved || !action.outcome || action.templateId !== APOTHEOSIS_ENCOUNTER_TEMPLATE_ID) continue;
    try {
      const edge = state.graph.getIncomingEdges(action.actorId, 'thread')
        .find((e) => e.source === state.ascendantId);
      if (!edge) continue;
      const props = edge.properties as unknown as ThreadEdgeProperties;
      if (props.apotheosisResultActionId === action.actionId) continue;
      props.apotheosisBand = action.outcome;
      props.apotheosisGodPaid = actionGodPaid(action);
      props.apotheosisResultActionId = action.actionId;
      wrote = true;
    } catch {
      // NFP #4 — an unreadable edge is skipped.
    }
  }
  return wrote;
}
