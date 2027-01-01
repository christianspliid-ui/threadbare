/**
 * The weight of the god's hand: how hard a held mortal's story is before the god
 * plays, and how far one card moves it.
 *
 * Christian, 2026-12-16, approved "harder stories so a card is what saves them".
 * Measured before this (three played games, `npm run tune:reading -- --play --steps`):
 * a held step rolled a bare chance of 0.64 on average, a whole hand moved it by 0.12,
 * and so the cards turned 12% of the steps they were played on. Agent players called
 * a scene "a coin flip I was not part of".
 *
 * Two numbers, both read by the roll (`deriveStepRollInputs`) and by the forecast the
 * player sees (`computeBaseStepForecast`, `buildNudgeCardModel`), so the odds shown
 * stay the odds rolled:
 *
 * - {@link HELD_STORY_DIFFICULTY_RISE}: a story step that waits for the god is harder.
 * - {@link CARD_ODDS_SCALE}: every card's odds shift counts for more.
 *
 * Neither touches a step that carries its own hand budget (`handMaxTotalDelta`: The
 * Apotheosis, whose climax is fitted to a bare chance and a hand that can close it),
 * a fight step (rated against its opponent), a routine chore, or any mortal the god
 * does not hold on "Asks you". The world's other mortals roll exactly as before.
 *
 * Pure, no PRNG, fail-soft: anything unreadable is "not held" and "scale 1".
 */

import type { WorldGraph } from './graph';
import type { ActionStep, UnifiedActionTemplate } from '../types/unifiedAction';
import type { ThreadEdgeProperties } from '../types/influence';
import { resolveAttentionMode } from './attentionCadence';
import { getThreadTo } from './graphQueries';
import { heldGroundEaseFor } from './heldGround';
import { ageSeasonIndex } from './ageSeason';
import { STEP_PLAY_LIMIT, TRADE_TAKES_THE_STEP } from '../data/loop-shape';
import { TRADE_JOBS } from '../data/nudge-constants';

/**
 * Difficulty added to a story step that waits for the god's hand. At `ODDS_GAIN`
 * 1.25 this takes about 0.3 off the bare chance. 0 restores the old odds.
 * @range 0–0.3
 */
export const HELD_STORY_DIFFICULTY_RISE: number = 0.25;

/**
 * What the age's season adds to that rise: spring, summer, autumn, winter (`ageSeasonIndex`).
 *
 * The stakes follow the god's year (`data/loop-shape.ts`). A young god's first stories are a
 * little kinder; the Crisis, the Ordeal and the Return are harder. Before this the squeeze was
 * flat from the first scene to the last while income tripled, so a player's pools stood at a
 * quarter in spring and two thirds by winter with nothing asking for them. All 0 restores that.
 * 2027-01-01: summer to winter raised (0.02, 0.1, 0.12 before) together with `HELD_GROUND_EASE`
 * 0.1 to 0.2: mortals lost had drifted to 4 of 35, and now stands at 9 of 35 over twelve ages,
 * while a held place turns a step 2.6 times an age (1 before). Spring is untouched.
 * @range -0.1–0.15 each
 */
export const HELD_STORY_RISE_BY_SEASON: readonly [number, number, number, number] = [-0.05, 0.08, 0.15, 0.15];

/**
 * Multiplier on every played card's odds shift (authored and dealt alike). 1 restores
 * the old strength. The mortal's own traits and the carry from the step before are
 * not cards and are not scaled.
 * @range 1–3
 */
export const CARD_ODDS_SCALE: number = 2;

type WeightStep = Pick<ActionStep, 'handMaxTotalDelta' | 'fightRole' | 'nudges' | 'deal'>;

/** A step fitted to its own hand (The Apotheosis) keeps its authored numbers. */
export function stepKeepsOwnNumbers(step: WeightStep | undefined): boolean {
  const own = step?.handMaxTotalDelta;
  return typeof own === 'number' && Number.isFinite(own) && own > 0;
}

/**
 * Whether a free card (no essence, no price on another clock) counts double too.
 *
 * `false` since 2026-12-16: agent players (round 4) saw a held step open "Doomed" and
 * turn "Fated" with two or three free cards, the mortal's own trait card and an authored
 * free card among them, so the warning stopped meaning anything. Doubling was meant to
 * make the cards the god pays for save a story; a free card now moves the odds by its
 * written amount, and only a card with a price is what turns a Doomed step.
 * `true` restores the doubling for every card.
 */
export const FREE_CARDS_COUNT_DOUBLE: boolean = false;

/** The price fields that make a card not free. */
export type CardPrice = { readonly essenceCost?: number; readonly costs?: { readonly detectionDelta?: number; readonly doomDelta?: number; readonly wear?: number } };

/** A card that costs nothing: no essence and no price paid on another clock. Unreadable → not free. */
export function isFreeCard(card: CardPrice | undefined): boolean {
  if (!card) return false;
  const essence = card.essenceCost;
  if (typeof essence !== 'number' || !Number.isFinite(essence) || essence > 0) return false;
  const doom = card.costs?.doomDelta ?? 0;
  const detection = card.costs?.detectionDelta ?? 0;
  return !(doom > 0) && !(detection > 0) && !((card.costs?.wear ?? 0) > 0);
}

/** The scale a card's `forecastDelta` is multiplied by on this step (a free card's: see {@link FREE_CARDS_COUNT_DOUBLE}). */
export function cardOddsScaleFor(step: WeightStep | undefined, card?: CardPrice, circleScale: number = 1): number {
  if (stepKeepsOwnNumbers(step)) return 1;
  if (!FREE_CARDS_COUNT_DOUBLE && isFreeCard(card)) return 1;
  // A mortal inside the god's circle takes a priced card harder (godsCircle.ts).
  const circle = Number.isFinite(circleScale) && circleScale > 0 ? circleScale : 1;
  return CARD_ODDS_SCALE * circle;
}

/** A card's odds shift on this step, as the roll adds it and the hand shows it. */
export function cardOddsShift(forecastDelta: number, step: WeightStep | undefined, card?: CardPrice, circleScale: number = 1): number {
  return Number.isFinite(forecastDelta) ? forecastDelta * cardOddsScaleFor(step, card, circleScale) : 0;
}

/**
 * How many priced cards this step takes (`STEP_PLAY_LIMIT`), or `undefined` for no limit.
 * Scoped like `heldStoryDifficultyRise`: a story step of a mortal held on "Asks you".
 */
export function stepPlayLimitFor(
  graph: WorldGraph,
  actorId: string,
  template: Pick<UnifiedActionTemplate, 'routine'> | undefined,
  step: (WeightStep & Pick<ActionStep, 'fitBareForecast' | 'dealEarned'>) | undefined,
): number | undefined {
  if (!(STEP_PLAY_LIMIT > 0) || !step || !template) return undefined;
  if (template.routine === true || step.fightRole || stepKeepsOwnNumbers(step)) return undefined;
  // The Apotheosis, every step of it: a climax hand fitted to the mortal keeps its own size.
  if (step.fitBareForecast !== undefined || step.dealEarned !== undefined) return undefined;
  if (!heldOnAsksYou(graph, actorId)) return undefined;
  return STEP_PLAY_LIMIT;
}

/** Does this card take one of the step's slots? A free card does not. */
export function cardTakesSlot(card: CardPrice | undefined): boolean {
  return !!card && !isFreeCard(card);
}

/** Does this card take the whole step (`TRADE_TAKES_THE_STEP`)? A trade does, priced or free. */
export function cardTakesStep(card: CardPrice | undefined, job: string | undefined): boolean {
  return TRADE_TAKES_THE_STEP && !!card && job !== undefined && TRADE_JOBS.includes(job);
}

/** The slots a card fills under `limit`: all of them for a trade (even a free one), 0 for a free card, else 1. */
export function cardSlotCost(card: { takesSlot?: true; takesStep?: true } | undefined, limit: number | undefined): number {
  if (card?.takesStep && limit !== undefined && limit > 0) return limit;
  return card?.takesSlot ? 1 : 0;
}

/**
 * The ids a step accepts under its limit: every free card, and the cards that take
 * slots while their cost still fits, in the order given. No limit → all of them.
 */
export function idsWithinPlayLimit(
  ids: readonly string[],
  slotCost: (id: string) => number | boolean,
  limit: number | undefined,
): string[] {
  if (limit === undefined || !(limit > 0)) return [...ids];
  let used = 0;
  return ids.filter((id) => {
    const cost = Number(slotCost(id));
    if (!(cost > 0)) return true;
    if (used + cost > limit) return false;
    used += cost;
    return true;
  });
}

/** Is the actor held on a live "Asks you" thread? Missing thread or unreadable → false. */
export function heldOnAsksYou(graph: WorldGraph, actorId: string): boolean {
  try {
    const thread = getThreadTo(graph, actorId);
    if (!thread) return false;
    const props = thread.properties as unknown as ThreadEdgeProperties;
    if (props.courtPosition === 'dormant') return false;
    return resolveAttentionMode(props) === 'pause';
  } catch {
    return false;
  }
}

/**
 * The difficulty this step gains because it waits for the god: a story (not a chore)
 * of a mortal held on "Asks you", on a step that offers a hand. 0 otherwise.
 */
export function heldStoryDifficultyRise(
  graph: WorldGraph,
  actorId: string,
  template: Pick<UnifiedActionTemplate, 'routine'> | undefined,
  step: WeightStep | undefined,
  /** The Doom's progress (0..1), which names the age's season; left out, the season adds nothing. */
  doomProgress?: number,
  /** Ask what the rise would be with no held ground under her (the probe behind "the ground turned this"). */
  withoutGround = false,
): number {
  if (HELD_STORY_DIFFICULTY_RISE === 0 || !step || !template) return 0;
  if (template.routine === true || step.fightRole || stepKeepsOwnNumbers(step)) return 0;
  if ((step.nudges?.length ?? 0) === 0 && step.deal === undefined) return 0;
  if (!heldOnAsksYou(graph, actorId)) return 0;
  // Held ground takes some of the rise back, never more than the rise (heldGround.ts).
  const season = doomProgress === undefined ? 0 : (HELD_STORY_RISE_BY_SEASON[ageSeasonIndex(doomProgress)] ?? 0);
  return Math.max(0, HELD_STORY_DIFFICULTY_RISE + season - (withoutGround ? 0 : heldGroundEaseFor(graph, actorId)));
}
