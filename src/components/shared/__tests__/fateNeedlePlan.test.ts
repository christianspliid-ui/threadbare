import { describe, expect, it } from 'vitest';
import {
  FATE_NEEDLE_LONG_INTRO_COUNT,
  FATE_NEEDLE_LONG_MS,
  FATE_NEEDLE_QUICK_MS,
  fateNeedleAngle,
  fateNeedleKind,
  fateNeedleLanding,
  planFateNeedle,
} from '../fateNeedlePlan';
import type { StepFateView } from '../../../engine/views/stage/types';

const fate = (over: Partial<StepFateView>): StepFateView => ({ roll: 31, probability: 0.55, outcome: 'success', ...over });

describe('the fate needle plan', () => {
  it('lands the spark on the roll, inside the fill when the step held', () => {
    const plan = planFateNeedle(fate({ roll: 31 }));
    expect(plan.landing).toBeCloseTo(0.305);
    expect(plan.landing).toBeLessThan(plan.share);
    expect(plan.held).toBe(true);
  });

  it('lands outside the fill when the step broke', () => {
    const plan = planFateNeedle(fate({ roll: 84, outcome: 'failure' }));
    expect(plan.landing).toBeGreaterThan(plan.share);
    expect(plan.kind).toBe('broke');
  });

  it('never contradicts the band: a floored or resisted step lands on its own side of the edge', () => {
    expect(fateNeedleLanding({ roll: 90, probability: 0.5, outcome: 'success' })).toBeLessThan(0.5);
    expect(fateNeedleLanding({ roll: 10, probability: 0.5, outcome: 'failure' })).toBeGreaterThan(0.5);
    // held at a price may sit on either side: it is shown where it fell
    expect(fateNeedleLanding({ roll: 90, probability: 0.5, outcome: 'success_at_cost' })).toBeCloseTo(0.895);
  });

  it('draws the cards\' share as a bright slice, or a red one when they cost the chance', () => {
    expect(planFateNeedle(fate({ probability: 0.67, cardFreeProbability: 0.55 })).slice)
      .toEqual({ from: 0.55, to: 0.67, kind: 'push' });
    expect(planFateNeedle(fate({ probability: 0.4, cardFreeProbability: 0.55 })).slice)
      .toEqual({ from: 0.4, to: 0.55, kind: 'setback' });
    expect(planFateNeedle(fate({})).slice).toBeUndefined();
  });

  it('names how it landed from the band and the cards', () => {
    expect(fateNeedleKind('success', 'turned')).toBe('turned');
    expect(fateNeedleKind('near_miss')).toBe('hair');
    expect(fateNeedleKind('failure', 'cost')).toBe('cost');
    expect(fateNeedleKind('critical_success')).toBe('brilliance');
    expect(fateNeedleKind('critical_failure')).toBe('disaster');
    expect(fateNeedleKind('success_at_cost')).toBe('price');
  });

  it('plays quick on an ordinary step once the player has seen a few, long when it matters', () => {
    expect(planFateNeedle(fate({}), FATE_NEEDLE_LONG_INTRO_COUNT).durationMs).toBe(FATE_NEEDLE_QUICK_MS);
    expect(planFateNeedle(fate({}), 0).durationMs).toBe(FATE_NEEDLE_LONG_MS);
    expect(planFateNeedle(fate({ outcome: 'near_miss' })).pace).toBe('long');
    expect(planFateNeedle(fate({ roll: 22, outcome: 'critical_success' })).pace).toBe('long');
  });

  it('the spark ends exactly where it lands, after its whole turns', () => {
    for (const pace of ['quick', 'long'] as const) {
      const plan = { landing: 0.6, turns: pace === 'long' ? 2 : 1, pace };
      expect(fateNeedleAngle(plan, 0)).toBe(0);
      expect(fateNeedleAngle(plan, 1)).toBeCloseTo(plan.turns + 0.6);
      expect(fateNeedleAngle(plan, 0.5)).toBeLessThan(fateNeedleAngle(plan, 0.9));
    }
  });
});
