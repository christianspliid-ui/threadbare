/**
 * A paid card whose only job is better odds, offered while the odds cannot rise.
 *
 * The forecast is clamped at `PROBABILITY_CEILING`, so at the ceiling such a
 * card buys nothing, and the hand used to say so only after it was staged
 * ("your hand does not move the odds") while the commit still charged for it.
 * One pure test, read by the hand on screen. The modelled player in
 * `tune:reading` does not read it yet. A card that also leans the mortal's
 * choice, drifts a value, reveals or grants (`otherWork`) is never withheld.
 *
 * Only at the ceiling: at the floor one card may move nothing where two
 * together do, so nothing is withheld there.
 */
import { ODDS_CARD_AT_CEILING_NOT_SOLD } from '../../data/nudge-constants';
import { PROBABILITY_CEILING } from '../resolutionService';

const CEILING_EPSILON = 1e-9;

export interface OddsOnlyCardShape {
  readonly job?: string;
  readonly forecastDelta: number;
  readonly essenceCost: number;
  readonly resultLine?: string;
  readonly leanLabel?: string;
  readonly otherWork?: true;
}

/** True when the chance stands at the ceiling. */
export function chanceAtCeiling(probability: number): boolean {
  return Number.isFinite(probability) && probability >= PROBABILITY_CEILING - CEILING_EPSILON;
}

/** True when the staged cards carried the chance up to the ceiling from below it. */
export function liftedToCeiling(baseProbability: number, probability: number): boolean {
  return chanceAtCeiling(probability) && probability > baseProbability;
}

/** True when `card` would be paid for and change nothing at `probability`. */
export function oddsCardAtCeiling(card: OddsOnlyCardShape, probability: number): boolean {
  if (!ODDS_CARD_AT_CEILING_NOT_SOLD) return false;
  if (card.job !== 'odds') return false;
  if (!(card.forecastDelta > 0) || !(card.essenceCost > 0)) return false;
  if (card.resultLine || card.leanLabel || card.otherWork) return false;
  return chanceAtCeiling(probability);
}
