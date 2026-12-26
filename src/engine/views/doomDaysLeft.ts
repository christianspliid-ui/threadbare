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
export const DOOM_DAYS_LEFT_HOVER = 'About {days} left at this pace. Each lost story quickens the pace.';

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
  const pace = Math.max(stepPace, samplePace);
  if (!(pace > 0)) return null;

  const endTick = Math.max(tick + Math.max(0, endAtProgress - progress) / pace, floor);
  return Math.max(1, Math.ceil((endTick - tick) / TICKS_PER_DAY));
}

/** "1 day" / "12 days". */
export function doomDaysWord(days: number): string {
  return days === 1 ? '1 day' : `${days} days`;
}
