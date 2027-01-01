/**
 * useNudgeHand — THR-775 (WS2 interface).
 *
 * Component-local toggle state for the nudge hand, plus the live forecast
 * recompute. No GameState field is added: an uncommitted hand is a UI
 * intention, and only the committed ids ride the in-flight action (WS0).
 *
 * **Determinism (NFP #3).** Recompute calls `forecastAction`, the same pure
 * function resolution calls, with the same `ResolutionInput` plus the selected
 * nudges' named deltas. It takes no rng draw, so toggling a card cannot move
 * the world — the word the player watches change is the word the roll will use.
 *
 * **Affordability is live.** Every toggle changes what the remaining budget can
 * buy, so a playable card can become unaffordable without the stage rebuilding.
 * That is computed here rather than in the adapter, which is exactly why
 * `essence_unavailable` dims instead of hiding — a hidden card would flicker.
 */

import { useCallback, useMemo, useState } from 'react';
import { oddsCardAtCeiling } from '../../../engine/encounters/oddsCardAtCeiling';
import { forecastAction } from '../../../engine/resolutionService';
import { forecastActionAtScale } from '../../../engine/scaledForecast';
import { cardSlotCost } from '../../../engine/godsHandWeight';
import { FORECAST_TIER_WORDS, NUDGE_BLOCKED_REASONS, NUDGE_TRADE_ALONE_REASON } from '../../../data/nudge-stage-content';
import type {
  EncounterStageForecastModel,
  EncounterStageNudgeCardModel,
  EncounterStageNudgePhaseModel,
} from './types';
import type { SphereName } from '../../../types/index';

/** THR-1858 — a probability shift smaller than this is float noise, not a move. */
export const FORECAST_MOVE_EPSILON = 1e-6;

/**
 * THR-1858 — has the hand moved the odds? A tier change, or any shift inside
 * one tier larger than float noise.
 */
export function forecastHasMoved(
  base: Pick<EncounterStageForecastModel, 'tier' | 'probability'>,
  now: Pick<EncounterStageForecastModel, 'tier' | 'probability'>,
): boolean {
  return now.tier !== base.tier || Math.abs(now.probability - base.probability) > FORECAST_MOVE_EPSILON;
}

/**
 * THR-1706 — what is left in the paying sphere's own pool after the current
 * selection. Only cards billed to that sphere count against it: a gated card
 * of another sphere pays from its own pool, which this line does not describe.
 *
 * `undefined` when the phase names no budget sphere (no identity), so the
 * shell falls back to the pooled total. Pure — the hook and its tests share it.
 */
export function budgetSphereRemaining(
  phase: EncounterStageNudgePhaseModel | undefined,
  selectedIds: readonly string[],
): { sphere: SphereName; remaining: number } | undefined {
  if (!phase?.budgetSphere) return undefined;
  const sphere = phase.budgetSphere;
  let spent = 0;
  for (const id of selectedIds) {
    const card = phase.cards.find((c) => c.id === id);
    if (card?.payingSphere === sphere) spent += Math.max(0, card.essenceCost);
  }
  return { sphere, remaining: Math.max(0, (phase.budgetSphereEssence ?? 0) - spent) };
}

/**
 * THR-1858 — what is left in every paying sphere's pool after the selection,
 * budget sphere first, then the others in the order the hand offers them.
 * Each card counts only against its own payer. Empty when the phase names no
 * payer (no identity). Pure — the hook and its tests share it.
 */
export function payingSpheresRemaining(
  phase: EncounterStageNudgePhaseModel | undefined,
  selectedIds: readonly string[],
): Array<{ sphere: SphereName; remaining: number }> {
  if (!phase) return [];
  const order: SphereName[] = [];
  if (phase.budgetSphere) order.push(phase.budgetSphere);
  for (const card of phase.cards) {
    if (card.payingSphere && !order.includes(card.payingSphere)) order.push(card.payingSphere);
  }
  return order.map((sphere) => {
    const pool = sphere === phase.budgetSphere
      ? (phase.budgetSphereEssence ?? phase.payingSphereEssence?.[sphere] ?? 0)
      : (phase.payingSphereEssence?.[sphere] ?? 0);
    let spent = 0;
    for (const id of selectedIds) {
      const card = phase.cards.find((c) => c.id === id);
      if (card?.payingSphere === sphere) spent += Math.max(0, card.essenceCost);
    }
    return { sphere, remaining: Math.max(0, pool - spent) };
  });
}

/**
 * THR-1801 — which step a hand belongs to. A selection made under one key is
 * never carried to another: a step change starts the hand over. Pure, so the
 * hook and its tests share it. `''` for no phase.
 */
export function handStepKey(phase: EncounterStageNudgePhaseModel | undefined): string {
  return phase ? `${phase.actionId}:${phase.stepIndex}` : '';
}

/**
 * The forecast a given selection produces — the single implementation the hook
 * and the commit handler both call, so the tier the player watched change and
 * the tier recorded in `nudge_played` can never disagree.
 *
 * Pure: `forecastAction` takes no rng draw, so this is safe to call on every
 * render and again at commit.
 */
export function forecastWithNudges(
  phase: EncounterStageNudgePhaseModel,
  selectedIds: readonly string[],
): EncounterStageForecastModel {
  const byId = new Map(phase.cards.map((c) => [c.id, c]));
  const nudgeDelta = selectedIds.reduce(
    (sum, id) => sum + (byId.get(id)?.forecastDelta ?? 0),
    0,
  );
  const input = {
    ...phase.forecastInput,
    actionModifiers: phase.forecastInput.actionModifiers + nudgeDelta,
  };
  // THR-1543 (fight block §3b) — a step that resolves at a scale the plain forecast
  // ignores (a fight step) takes the core's scale step and post-roll floor. After
  // the cards' deltas are summed, because the floor depends on which are chosen.
  const summary = phase.forecastScale
    ? forecastActionAtScale(input, phase.forecastScale)
    : forecastAction(input);
  return {
    tier: summary.forecastTier,
    word: FORECAST_TIER_WORDS[summary.forecastTier],
    probability: summary.successProbability,
  };
}

export interface NudgeHandCard extends EncounterStageNudgeCardModel {
  /** Currently toggled on. */
  selected: boolean;
  /**
   * Whether clicking does anything right now. A selected card is always
   * toggleable — deselecting must never be blocked by the budget it freed.
   */
  interactive: boolean;
}

export interface UseNudgeHandResult {
  cards: NudgeHandCard[];
  selectedIds: string[];
  /** Forecast with the current selection applied — moves as cards toggle. */
  forecast: EncounterStageForecastModel;
  /** Forecast with nothing selected, for the "was → is" read. */
  baseForecast: EncounterStageForecastModel;
  /** Essence the current selection costs. */
  selectedCost: number;
  /** Essence left after paying for the selection. */
  remainingEssence: number;
  /**
   * THR-1706 — the paying sphere and what its own pool holds after the
   * selection. The hand's "essence left" line reads this when present, so it
   * agrees with that sphere's bar after the commit.
   */
  budget?: { sphere: SphereName; remaining: number };
  /** THR-1858 — every paying sphere's pool after the selection (budget sphere first). */
  payers: Array<{ sphere: SphereName; remaining: number }>;
  /**
   * True when the selection has moved the odds at all — a tier change, or a
   * shift inside one tier (THR-1858: a +0.10 card inside "Uncertain" showed no
   * movement, so the player read the card as dead).
   */
  forecastMoved: boolean;
  /**
   * A staged card puts a floor under the step (`floor_at_cost`): a plain loss ends as a
   * win at a price. The odds mark counts clean wins and cannot say it, so the header
   * draws the floor mark beside it (agent players, 2026-12-24: "the dial still says one
   * in four" with Soft Landing played).
   */
  floorStaged: boolean;
  /** The step's slots for priced cards, when it has a limit (`STEP_PLAY_LIMIT`). */
  slots?: { used: number; limit: number };
  toggle: (nudgeId: string) => void;
  clear: () => void;
}

/**
 * Fail-soft: a null phase yields an inert hand rather than forcing every caller
 * to branch. Hooks cannot be called conditionally, so the shell always calls
 * this and renders nothing when there is nothing to render.
 */
export function useNudgeHand(
  phase: EncounterStageNudgePhaseModel | undefined,
): UseNudgeHandResult {
  const [selectedIds, setSelectedIds] = useState<string[]>(() => [...(phase?.committedIds ?? [])]);

  // THR-1801 — the selection belongs to one step. The veil stays mounted
  // across a step change, so without this the previous step's picks carried
  // into the next step and were charged again at its commit. On a new
  // action/step the hand restarts from what that step itself has committed
  // (nothing, for a step the god has not touched). Adjusting state during
  // render, not in an effect, so the stale hand never paints for a frame.
  const stepKey = handStepKey(phase);
  const [handStep, setHandStep] = useState(stepKey);
  if (handStep !== stepKey) {
    setHandStep(stepKey);
    setSelectedIds([...(phase?.committedIds ?? [])]);
  }

  const cardsById = useMemo(() => {
    const map = new Map<string, EncounterStageNudgeCardModel>();
    for (const card of phase?.cards ?? []) map.set(card.id, card);
    return map;
  }, [phase]);

  const toggle = useCallback((nudgeId: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(nudgeId)) return prev.filter((id) => id !== nudgeId);
      const limit = phase?.playLimit;
      const cost = (id: string) => cardSlotCost(cardsById.get(id), limit);
      const used = prev.reduce((sum, id) => sum + cost(id), 0);
      if (limit !== undefined && cost(nudgeId) > 0 && used + cost(nudgeId) > limit) return prev;
      return [...prev, nudgeId];
    });
  }, [phase, cardsById]);

  const clear = useCallback(() => setSelectedIds([]), []);

  const selectedCost = useMemo(
    () => selectedIds.reduce((sum, id) => sum + Math.max(0, cardsById.get(id)?.essenceCost ?? 0), 0),
    [selectedIds, cardsById],
  );

  const availableEssence = phase?.availableEssence ?? 0;
  const remainingEssence = Math.max(0, availableEssence - selectedCost);
  const budget = useMemo(() => budgetSphereRemaining(phase, selectedIds), [phase, selectedIds]);
  const payers = useMemo(() => payingSpheresRemaining(phase, selectedIds), [phase, selectedIds]);

  const forecast = useMemo((): EncounterStageForecastModel => {
    if (!phase) return { tier: 'uncertain', word: FORECAST_TIER_WORDS.uncertain, probability: 0 };
    return forecastWithNudges(phase, selectedIds);
  }, [phase, selectedIds]);

  const playLimit = phase?.playLimit;
  const slotsUsed = selectedIds.reduce((sum, id) => sum + cardSlotCost(cardsById.get(id), playLimit), 0);
  const slotsFull = playLimit !== undefined && slotsUsed >= playLimit;
  const tradeStaged = selectedIds.some((id) => cardsById.get(id)?.takesStep);

  const cards = useMemo((): NudgeHandCard[] => {
    const source = phase?.cards ?? [];
    return source.map((card) => {
      const selected = selectedIds.includes(card.id);
      // Re-price against the live remainder. A selected card stays interactive
      // so the player can always undo; an unselected one needs its own cost to
      // still fit in what is left after everything else selected.
      // THR-1706 — a card billed to the budget sphere must fit in *that*
      // pool. Pricing it against the pooled total let the card read "Mind" and
      // then spill onto Force at commit when Mind ran short.
      const billedToBudget = budget !== undefined && card.payingSphere === budget.sphere;
      // THR-1858 — a gated card of another sphere must fit in *its* pool too,
      // now that the footer shows that pool: two Chaos cards could overdraw
      // Chaos while the pooled total still said yes, and the commit refused.
      const ownPayer = !billedToBudget && card.payingSphere !== undefined
        && phase?.payingSphereEssence?.[card.payingSphere] !== undefined
        ? payers.find((p) => p.sphere === card.payingSphere)
        : undefined;
      const affordable = selected || (billedToBudget
        ? card.essenceCost <= budget.remaining + 1e-9
        : ownPayer
          ? card.essenceCost <= ownPayer.remaining + 1e-9 && card.essenceCost <= remainingEssence + 1e-9
          : card.essenceCost <= remainingEssence + 1e-9);
      // 2026-12-27 — a paid odds card is not sold while the chance stands at its ceiling.
      const wasted = !selected && card.state !== 'dimmed' && oddsCardAtCeiling(card, forecast.probability);
      if (wasted) {
        return {
          ...card,
          selected,
          interactive: false,
          state: 'dimmed' as const,
          blockedCode: 'odds_at_ceiling' as const,
          blockedReason: NUDGE_BLOCKED_REASONS.odds_at_ceiling,
        };
      }
      // 2026-12-29 — the step's slots are full: a third priced card waits until one is taken back.
      // 2027-01-01 — a trade fills the step: it waits while any priced card is staged, and
      // priced cards wait while it is.
      const slotCost = cardSlotCost(card, playLimit);
      const noRoom = playLimit !== undefined && slotCost > 0 && slotsUsed + slotCost > playLimit;
      if ((slotsFull || noRoom) && !selected && slotCost > 0 && card.state !== 'dimmed') {
        const alone = card.takesStep || tradeStaged;
        return {
          ...card,
          selected,
          interactive: false,
          state: 'dimmed' as const,
          blockedCode: 'play_limit' as const,
          blockedReason: alone ? NUDGE_TRADE_ALONE_REASON : NUDGE_BLOCKED_REASONS.play_limit,
        };
      }
      const blocked = card.state === 'dimmed' || !affordable;
      return {
        ...card,
        selected,
        interactive: selected || !blocked,
        state: (selected || affordable) ? card.state : 'dimmed',
        blockedCode: card.blockedCode ?? (affordable ? undefined : 'essence_unavailable'),
        // THR-2206 — a card the live remainder greys names its short pool, in the
        // words the engine precomputed for it; no payer ⇒ the generic reason.
        blockedReason: card.blockedReason
          ?? (affordable ? undefined : (card.essenceShortReason ?? NUDGE_BLOCKED_REASONS.essence_unavailable)),
        // Only a card greyed for want of essence names a short pool (review gate r1).
        ...(card.shortSphere || affordable || !card.essenceShortReason || !card.payingSphere
          || (card.blockedCode !== undefined && card.blockedCode !== 'essence_unavailable')
          ? {}
          : { shortSphere: card.payingSphere }),
      };
    });
  }, [phase, selectedIds, remainingEssence, budget, payers, forecast.probability, slotsFull, slotsUsed, tradeStaged, playLimit]);

  return {
    cards,
    selectedIds,
    forecast,
    baseForecast: phase?.baseForecast
      ?? { tier: 'uncertain', word: FORECAST_TIER_WORDS.uncertain, probability: 0 },
    selectedCost,
    remainingEssence,
    budget,
    payers,
    forecastMoved: !!phase && forecastHasMoved(phase.baseForecast, forecast),
    ...(playLimit !== undefined ? { slots: { used: Math.min(slotsUsed, playLimit), limit: playLimit } } : {}),
    floorStaged: cards.some((card) => card.selected && card.job === 'floor'),
    toggle,
    clear,
  };
}
