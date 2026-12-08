import { describe, it, expect } from 'vitest';
import { ADDITIONAL_THREAD_UPKEEP_SHARE, TIER_MAINTENANCE, threadUpkeepCosts } from '../../data/influence-content';

describe('a second mortal does not empty the god', () => {
  it('one thread pays in full', () => {
    expect(threadUpkeepCosts([3])).toEqual([TIER_MAINTENANCE[3]]);
  });

  it('the dearest thread pays in full and the rest a share, wherever it sits', () => {
    const costs = threadUpkeepCosts([1, 4, 3]);
    expect(costs[1]).toBe(TIER_MAINTENANCE[4]);
    expect(costs[0]).toBeCloseTo(TIER_MAINTENANCE[1] * ADDITIONAL_THREAD_UPKEEP_SHARE);
    expect(costs[2]).toBeCloseTo(TIER_MAINTENANCE[3] * ADDITIONAL_THREAD_UPKEEP_SHARE);
  });

  it('four devoted mortals cost less than two did at full price', () => {
    const four = threadUpkeepCosts([3, 3, 3, 3]).reduce((a, b) => a + b, 0);
    expect(four).toBeLessThan(TIER_MAINTENANCE[3] * 2);
  });
});
