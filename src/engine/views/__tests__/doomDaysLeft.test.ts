import { describe, it, expect } from 'vitest';
import { DOOM_DAYS_AGE_LENGTH, doomDaysLeft, doomDaysWord } from '../doomDaysLeft';
import type { DoomClockState } from '../../../types/doomClock';
import type { RaceWatch } from '../../../types/mandate';
import { TICKS_PER_DAY } from '../../../data/attention-constants';
import { DOOM_MIN_RUN_TICKS_AFTER_BOND } from '../../../data/game-config';

const clock = (over: Partial<DoomClockState> = {}): DoomClockState => ({
  definitionArchetype: 'breach',
  currentTick: 235,
  totalTicks: 470,
  currentStage: 3,
  progress: 0.5,
  stageTransitions: [],
  expired: false,
  tickModifier: 1,
  nextEscalationSeverityModifier: 0,
  counterOmens: 0,
  resolvedEvents: [],
  wokeAtTick: 0,
  ...over,
});
const watch = (samples: RaceWatch['samples']): RaceWatch => ({ samples, shown: 'hidden', seen: false });
const LATE = DOOM_MIN_RUN_TICKS_AFTER_BOND + 1000;

describe('doomDaysLeft', () => {
  it('takes the pace no slower than the age the model runs (about 30 days)', () => {
    // The clock's own step would take 235 ticks (20 days) for the half left; fed as an age is, 15.
    expect(doomDaysLeft(clock(), undefined, LATE)).toBe(DOOM_DAYS_AGE_LENGTH / 2);
    // A new clock opens at the age's length, not at its own 39 days.
    expect(doomDaysLeft(clock({ progress: 0, currentTick: 0 }), undefined, LATE)).toBe(DOOM_DAYS_AGE_LENGTH);
  });

  it('reads the clock\'s own step when it runs faster than the age', () => {
    // Half of 470 ticks left at two a tick: 118 ticks.
    expect(doomDaysLeft(clock({ tickModifier: 2 }), undefined, LATE)).toBe(Math.ceil(117.5 / TICKS_PER_DAY));
  });

  it('counts to where a won age closes, not to a full clock', () => {
    // A won age closes at 0.9: 0.4 of the age's 30 days is 12.
    expect(doomDaysLeft(clock(), undefined, LATE, 0.9)).toBe(Math.ceil(0.4 * DOOM_DAYS_AGE_LENGTH - 1e-9));
  });

  it('reads the pace across the samples when lost stories have fed the Doom faster', () => {
    // 0.1 of the clock in 24 ticks: the half left takes 120 ticks.
    const w = watch([{ tick: LATE - 24, doom: 0.4, mandate: 0 }, { tick: LATE, doom: 0.5, mandate: 0 }]);
    expect(doomDaysLeft(clock(), w, LATE)).toBe(120 / TICKS_PER_DAY);
  });

  it('never reads slower than the clock runs now, so a Doom-priced card shows at once', () => {
    const w = watch([{ tick: LATE - 24, doom: 0.49, mandate: 0 }, { tick: LATE, doom: 0.5, mandate: 0 }]);
    const fast = doomDaysLeft(clock({ lastStep: 2 }), w, LATE);
    expect(fast).toBe(Math.ceil(235 / 2 / TICKS_PER_DAY));
  });

  it('never lands before the floor after the bond', () => {
    const days = doomDaysLeft(clock({ progress: 0.99, wokeAtTick: 100 }), undefined, 110);
    expect(days).toBe(Math.ceil((DOOM_MIN_RUN_TICKS_AFTER_BOND - 10) / TICKS_PER_DAY));
  });

  it('shows nothing for a clock that is asleep, landed, missing or held still', () => {
    expect(doomDaysLeft(undefined, undefined, 10)).toBeNull();
    expect(doomDaysLeft(clock({ wokeAtTick: null }), undefined, 10)).toBeNull();
    expect(doomDaysLeft(clock({ expired: true }), undefined, 10)).toBeNull();
    expect(doomDaysLeft(clock({ tickModifier: 0, lastStep: 0 }), undefined, LATE)).toBeNull();
  });

  it('says one day in the singular', () => {
    expect(doomDaysWord(1)).toBe('1 day');
    expect(doomDaysWord(12)).toBe('12 days');
  });
});

describe('the days the cards have cost', () => {
  it('adds up the Doom ticks cards paid, to the half day', async () => {
    const { doomCardDaysPaid } = await import('../doomDaysLeft');
    const clock = { totalTicks: 470, cardTicksPaid: 470 / 60 } as never;
    expect(doomCardDaysPaid(clock, 30)).toBe(0.5);
    expect(doomCardDaysPaid({ totalTicks: 470, cardTicksPaid: 3 * 470 / 60 } as never, 30)).toBe(1.5);
    expect(doomCardDaysPaid({ totalTicks: 470 } as never, 30)).toBe(0);
    expect(doomCardDaysPaid(undefined, 30)).toBe(0);
  });
});
