import { describe, expect, it } from 'vitest';
import { forecastSumLine } from '../nudge-stage-content';

const points = (line: string): number => [...line.matchAll(/([+\u2212]?)(\d+) (?:to start|for)/g)]
  .reduce((sum, [, sign, n]) => sum + (sign === '\u2212' ? -1 : 1) * Number(n), 0);

describe('the sum behind the odds', () => {
  it('names each part, and the parts add up to the number on the bar', () => {
    const line = forecastSumLine({ start: 40, skill: 21.3, difficulty: 43.7, total: 26, reach: 'Heart' });
    expect(line).toBe('Before cards: 40 to start, +21 for Heart, \u221244 for how hard this step is, +9 for what they carry and where they are.');
    expect(points(line)).toBe(26);
  });
  it('folds a rounding leftover into the difficulty', () => {
    const line = forecastSumLine({ start: 40, skill: 20.5, difficulty: 30.4, total: 30, reach: 'Eye' });
    expect(line).not.toContain('carry');
    expect(points(line)).toBe(30);
  });
  it('says nothing when a part is unknown', () => {
    expect(forecastSumLine({ start: 40, skill: Number.NaN, difficulty: 1, total: 30, reach: 'Eye' })).toBe('');
  });
});
