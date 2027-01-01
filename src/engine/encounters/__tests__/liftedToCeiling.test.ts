import { describe, expect, it } from 'vitest';
import { liftedToCeiling } from '../oddsCardAtCeiling';
import { PROBABILITY_CEILING } from '../../resolutionService';

// Agent round 23: a hand that took a step to 95 was never told 95 is as high as a step goes.
describe('liftedToCeiling', () => {
  it('is true when cards carry the chance up to the ceiling', () => {
    expect(liftedToCeiling(0.62, PROBABILITY_CEILING)).toBe(true);
  });
  it('is false below the ceiling, and when the step already stood there', () => {
    expect(liftedToCeiling(0.62, 0.9)).toBe(false);
    expect(liftedToCeiling(PROBABILITY_CEILING, PROBABILITY_CEILING)).toBe(false);
  });
});
