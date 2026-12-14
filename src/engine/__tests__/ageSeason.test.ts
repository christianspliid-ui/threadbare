import { describe, expect, it } from 'vitest';
import { ageSeasonIndex, AGE_SEASON_ENDS } from '../ageSeason';
import { AGE_SEASON_WORDS } from '../../data/age-season-content';

describe('the god\'s seasons follow the First\'s journey', () => {
  it('spring is the Call, summer the Trials, autumn to the Ordeal, winter the Return', () => {
    expect(ageSeasonIndex(0)).toBe(0);
    expect(ageSeasonIndex(AGE_SEASON_ENDS[0])).toBe(1);
    expect(ageSeasonIndex(AGE_SEASON_ENDS[1])).toBe(2);
    expect(ageSeasonIndex(AGE_SEASON_ENDS[2])).toBe(3);
    expect(ageSeasonIndex(1)).toBe(3);
  });
  it('a broken progress reads as spring', () => {
    expect(ageSeasonIndex(Number.NaN)).toBe(0);
  });
  it('every season after spring has a turning line', () => {
    expect(AGE_SEASON_WORDS.turnLine[0]).toBeNull();
    for (const i of [1, 2, 3] as const) expect(AGE_SEASON_WORDS.turnLine[i]).toMatch(/comes to you/);
  });
});
