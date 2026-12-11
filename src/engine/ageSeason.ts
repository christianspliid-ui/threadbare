/**
 * The god's seasons: one age is one year.
 *
 * Spliid, 2026-12-11: the god goes through "a seasonal cycle, growing ... young, growing
 * through spring, growing into summer, becoming powerful, going into autumn, becoming at
 * the peak of your powers and wisdom, and then, winter sort of settling and getting ready
 * for the next cycle, the next incarnation."
 *
 * The age's seasons follow the First's journey, which the Doom paces: spring is the Call,
 * summer the Road of Trials, autumn the Crisis and the Ordeal, winter the Return and the
 * Twilight. The top bar's season and year read from here (year = the age), so there is
 * one season on screen, not a short calendar season beside the god's.
 *
 * Pure. Fail-soft: a missing or broken progress reads as spring.
 */
import {
  JOURNEY_CALL_PHASE_END,
  JOURNEY_ORDEAL_PHASE_END,
  JOURNEY_TRIALS_PHASE_END,
} from '../data/game-config';

/** The calendar's season is the age's season, and its year is the age (the cycle). */
export const CALENDAR_SEASON_IS_THE_AGES = true;

/** Where each season ends, as Doom progress. Winter runs to the end of the age. */
export const AGE_SEASON_ENDS: readonly [number, number, number] = [
  JOURNEY_CALL_PHASE_END,
  JOURNEY_TRIALS_PHASE_END,
  JOURNEY_ORDEAL_PHASE_END,
];

/** 0 spring, 1 summer, 2 autumn, 3 winter. */
export function ageSeasonIndex(doomProgress: number): 0 | 1 | 2 | 3 {
  const p = Number.isFinite(doomProgress) ? doomProgress : 0;
  if (p < AGE_SEASON_ENDS[0]) return 0;
  if (p < AGE_SEASON_ENDS[1]) return 1;
  if (p < AGE_SEASON_ENDS[2]) return 2;
  return 3;
}
