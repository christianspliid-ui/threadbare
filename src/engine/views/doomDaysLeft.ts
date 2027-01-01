/**
 * How many days until the Doom ends the age at the pace of the last days (2026-12-26).
 *
 * The top bar drew the Doom as a bar with no number, and agent players (round 7) were
 * told "Doom lands first" and "never told how long I have". This is the number beside
 * the bar: the clock that is left over the pace, never before the post-bond floor. The
 * pace is the faster of the clock's own step and the race's daily samples, so it shows
 * before the race forecast does (`projectRace` waits for its samples) and may read a
 * little sooner than that forecast. Early in an age the step alone carries it and the
 * number is on the long side; it falls faster than a day a day as lost stories feed the
 * clock. `endAtProgress` is where this age ends: a won age closes before the clock is full.
 *
 * Pure. Null when there is nothing honest to show: no clock, asleep, landed, or held still.
 */
import type { DoomClockState } from '../../types/doomClock';
import type { RaceWatch } from '../../types/mandate';
import { TICKS_PER_DAY } from '../../data/attention-constants';
import { doomFloorMetAtTick } from '../doomClock';

/** The hover's line; `{days}` is filled. */
export const DOOM_DAYS_LEFT_HOVER = 'About {days} left at this pace. Lost stories feed the clock.';

/**
 * The clock's own step fills it in about 39 days, but lost stories and the world feed it and an
 * age ends about day 30 (`npm run model:loops`, "The age"). Early, before any feed, the number
 * read 39 and then fell faster than a day a day (agent round 22: "38 to 26" across a few
 * screens). With this on, the pace is never taken slower than the age's modelled length, so the
 * number opens near 30 and falls about a day a day. `false` restores the clock's own step.
 */
export const DOOM_DAYS_ASSUME_AGE_PACE: boolean = true;
/** Days an age runs in the model; the same 30 the card stake tag uses (`DOOM_AGE_DAYS`). */
export const DOOM_DAYS_AGE_LENGTH = 30;

export function doomDaysLeft(
  clock: DoomClockState | undefined,
  watch: RaceWatch | undefined,
  tick: number,
  endAtProgress = 1,
): number | null {
  if (!clock || clock.expired || !Number.isFinite(tick)) return null;
  const floor = doomFloorMetAtTick(clock);
  if (floor === null) return null;
  const progress = clock.progress;
  if (!Number.isFinite(progress) || !(clock.totalTicks > 0)) return null;

  const step = clock.lastStep ?? clock.tickModifier;
  const stepPace = Number.isFinite(step) && step > 0 ? step / clock.totalTicks : 0;
  let samplePace = 0;
  const samples = watch?.samples ?? [];
  if (samples.length >= 2) {
    const first = samples[0];
    const last = samples[samples.length - 1];
    const span = last.tick - first.tick;
    const pace = span > 0 ? (last.doom - first.doom) / span : 0;
    if (Number.isFinite(pace) && pace > 0) samplePace = pace;
  }
  const measured = Math.max(stepPace, samplePace);
  if (!(measured > 0)) return null;
  const pace = Math.max(measured, DOOM_DAYS_ASSUME_AGE_PACE ? 1 / (DOOM_DAYS_AGE_LENGTH * TICKS_PER_DAY) : 0);

  const endTick = Math.max(tick + Math.max(0, endAtProgress - progress) / pace, floor);
  return Math.max(1, Math.ceil((endTick - tick) / TICKS_PER_DAY));
}

/**
 * The days of this age the god's cards have spent, beside the days left. Agent round 20:
 * the card that pays in Doom was "always the answer" because its half day was never added up.
 */
export const DOOM_SHOWS_CARD_DAYS: boolean = true;
export const DOOM_CARD_DAYS_HOVER = 'Your cards have brought the end {days} sooner.';

/** Days the cards have cost, to the half day; 0 when none. `ageDays` is the age's length in days. */
export function doomCardDaysPaid(clock: DoomClockState | undefined, ageDays: number): number {
  const paid = clock?.cardTicksPaid ?? 0;
  if (!DOOM_SHOWS_CARD_DAYS || !clock || !(paid > 0) || !(clock.totalTicks > 0)) return 0;
  return Math.round((paid / clock.totalTicks) * ageDays * 2) / 2;
}

/** "1 day" / "12 days". */
export function doomDaysWord(days: number): string {
  return days === 1 ? '1 day' : `${days} days`;
}
