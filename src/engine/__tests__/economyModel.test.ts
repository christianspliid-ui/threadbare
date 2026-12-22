/**
 * The economy model (`npm run model:economy`) must keep running when a constant it
 * imports is renamed or retuned, and must keep saying what a standard game is.
 */
import { describe, it, expect } from 'vitest';
import { POLICIES, runModel, summarise, ageClosesAtTick, doomFullAtTick } from '../../../scripts/economy-model';
import { TICKS_PER_DAY } from '../../data/attention-constants';

describe('economy model', () => {
  it('plays every policy to its end with finite numbers', () => {
    for (const policy of Object.values(POLICIES)) {
      const days = runModel(policy);
      expect(days.length).toBe(Math.ceil(ageClosesAtTick(policy) / TICKS_PER_DAY));
      for (const d of days) {
        for (const v of Object.values(d)) expect(Number.isFinite(v)).toBe(true);
        expect(d.essence).toBeLessThanOrEqual(d.cap + 1e-6);
      }
    }
  });

  it('the standard game binds three mortals, claims four places and never runs dry', () => {
    const days = runModel(POLICIES.standard);
    const s = summarise(POLICIES.standard, days);
    expect(Math.max(...days.map(d => d.mortals))).toBe(3);
    expect(days[days.length - 1].places).toBe(4);
    expect(s.unmet).toBe(0);
    expect(s.spentCards).toBeGreaterThan(s.spentMap);
  });

  it('an age is one year: the Doom fills about day 30 and a won age closes before it', () => {
    const doomDay = doomFullAtTick() / TICKS_PER_DAY;
    expect(doomDay).toBeGreaterThanOrEqual(28);
    expect(doomDay).toBeLessThanOrEqual(32);
    expect(runModel(POLICIES.standard).length).toBeLessThanOrEqual(30);
  });

  it('a god who spends on everything cannot pay for it', () => {
    const s = summarise(POLICIES.greedy, runModel(POLICIES.greedy));
    expect(s.unmet).toBeGreaterThan(0);
  });
});
