import { afterEach, describe, expect, it } from 'vitest';
import { announceNamedSphere, getPricedSpheresVersion, hasNamedSphere, hasSpentAnySphere, resetEssencePreview } from '../essenceDisplay';

/** Agent round 15: a binding's price named a pool the quiet first map had not shown. */
describe('a pool a price names in words', () => {
  afterEach(() => resetEssencePreview());

  it('is remembered, tells the rail to re-read, and is not counted as a spend', () => {
    const before = getPricedSpheresVersion();
    expect(hasNamedSphere('energy')).toBe(false);
    announceNamedSphere('energy');
    expect(hasNamedSphere('energy')).toBe(true);
    expect(getPricedSpheresVersion()).toBe(before + 1);
    expect(hasSpentAnySphere()).toBe(false);
    announceNamedSphere('energy');
    expect(getPricedSpheresVersion()).toBe(before + 1);
  });
});
