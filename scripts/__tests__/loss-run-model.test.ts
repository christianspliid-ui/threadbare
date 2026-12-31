import { describe, it, expect } from 'vitest';
import { runLossRuns, MEASURED } from '../loss-run-model';

describe('model:loss-runs', () => {
  it('reproduces the played share of mortals lost within one standard error', () => {
    const r = runLossRuns({}, 8000, 7);
    expect(Math.abs(r.lostShare - MEASURED.lost / MEASURED.held)).toBeLessThan(0.08);
    // The First is guarded by her multiplier: she is lost less often than the others.
    expect(r.firstLostShare).toBeLessThan(r.lostShare);
  });

  it('is the same for the same seed', () => {
    expect(runLossRuns({}, 500, 3)).toEqual(runLossRuns({}, 500, 3));
  });

  it('moves the way its levers say', () => {
    const base = runLossRuns({}, 8000, 7).lostShare;
    expect(runLossRuns({ othersShift: 0.1 }, 8000, 7).lostShare).toBeLessThan(base - 0.05);
    expect(runLossRuns({ wearPerLoss: 0.12 }, 8000, 7).lostShare).toBeLessThan(base - 0.05);
    expect(runLossRuns({ maxChance: 0.5 }, 8000, 7).lostShare).toBeLessThan(base - 0.05);
    expect(runLossRuns({ gapScale: 0.8 }, 8000, 7).lostShare).toBeGreaterThan(base + 0.03);
  });
});
