/**
 * What a card puts at stake, for its face: a number where the card has one, the job's
 * few words otherwise (`CARD_JOB_STAKE_TAGS`). Written 2026-12-31 with the fair prices:
 * a price a player cannot compare with the plus beside it is not a choice.
 *
 * - wear: points added to "Story ends" if this story is then lost (the roll's own sum);
 * - Doom: days of the age, the unit beside the Doom bar;
 * - loud and quiet: the region's notice before and after, out of 100, where 100 is a
 *   rival's strike.
 *
 * Pure and fail-soft: anything unreadable falls back to the words.
 */
import type { GameState } from '../../../types/gameState';
import type { StepNudge } from '../../../types/unifiedAction';
import type { CardJob } from '../../encounters/cardJob';
import { CARD_JOB_STAKE_TAGS, CARDS_SHOW_THEIR_STAKE, CARD_STAKE_NUMBERS } from '../../../data/nudge-card-display';
import { DEFAULT_DOOM_TICKS, DOOM_CARDS_PAY_FLAT, doomCardFlatTicks } from '../../../data/game-config';
import { DETECTION_THRESHOLD_ENCOUNTER } from '../../../data/encounter-experience-constants';
import { cardWearEndingPoints } from '../../lossWear';
import { applyRawDetectionDelta } from '../../encounters/detectionPressure';
import { resolveAgentRegionId } from '../../agentDetection';

/**
 * A card's wear lands after its story's roll today, so "Story ends +N if lost" would not be
 * the roll's number. Turn on with the build that applies wear before the roll.
 */
export const WEAR_LANDS_BEFORE_THE_ROLL = false;

/** Days a standard age lasts, for turning Doom ticks into the days the Doom bar counts. */
export const DOOM_AGE_DAYS = 30;

/** "½d", "1d", "1.5d": a count of days short enough for a card face. */
export function daysMark(days: number): string {
  const halves = Math.max(1, Math.round(days * 2));
  if (halves === 1) return '½d';
  return halves % 2 === 0 ? `${halves / 2}d` : `${(halves / 2).toFixed(1)}d`;
}

export function cardStakeTag(
  nudge: Pick<StepNudge, 'costs'>,
  job: CardJob | undefined,
  gameState: GameState | undefined,
  actorId: string,
  /**
   * Is the price charged as printed on this step? Today only a story's last step pays a
   * card's side price, and wear lands after the roll, so a number anywhere else would
   * quote a price nobody pays. `false` keeps the words.
   */
  charged: boolean = true,
): string | undefined {
  if (!CARDS_SHOW_THEIR_STAKE || !job || job === 'other') return undefined;
  const words = CARD_JOB_STAKE_TAGS[job];
  if (!CARD_STAKE_NUMBERS || !gameState || !charged) return words;
  try {
    const costs = nudge.costs;
    if (WEAR_LANDS_BEFORE_THE_ROLL && job === 'wear' && (costs?.wear ?? 0) > 0) {
      const points = cardWearEndingPoints(gameState, actorId, costs!.wear!);
      return points !== null && points > 0 ? `Story ends +${points} if lost` : words;
    }
    if (job === 'doom' && DOOM_CARDS_PAY_FLAT && (costs?.doomDelta ?? 0) > 0) {
      const days = (doomCardFlatTicks(costs!.doomDelta!) / DEFAULT_DOOM_TICKS) * DOOM_AGE_DAYS;
      return `Doom ${daysMark(days)} sooner`;
    }
    if ((job === 'loud' || job === 'quiet') && costs?.detectionDelta) {
      const regionId = resolveAgentRegionId(gameState.graph, actorId);
      if (!regionId) return words;
      const r = applyRawDetectionDelta(gameState.regionalDetectionPressure ?? [], regionId, costs.detectionDelta, 0);
      const pct = (v: number) => Math.round(v * 100);
      const strikes = r.toPressure >= DETECTION_THRESHOLD_ENCOUNTER && r.fromPressure < DETECTION_THRESHOLD_ENCOUNTER;
      return `Notice ${pct(r.fromPressure)} → ${pct(r.toPressure)}${strikes ? ', a rival strikes' : ''}`;
    }
    return words;
  } catch {
    return words;
  }
}
