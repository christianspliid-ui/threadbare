import { describe, it, expect } from 'vitest';
import { cardSlotCost, cardTakesSlot, cardTakesStep, idsWithinPlayLimit, stepPlayLimitFor } from '../godsHandWeight';
import { APOTHEOSIS_ASCENSION_TEMPLATE as apotheosisAscension } from '../../data/encounters/apotheosis-ascension';
import { isActionStepBranch } from '../../types/unifiedAction';
import { STEP_PLAY_LIMIT } from '../../data/loop-shape';
import { CARD_JOB_STAKE_TAGS } from '../../data/nudge-card-display';

describe('the step play limit', () => {
  it('is two priced cards a step', () => {
    expect(STEP_PLAY_LIMIT).toBe(2);
  });

  it('keeps every free card and the first two that take a slot', () => {
    const priced = new Set(['a', 'b', 'c']);
    const kept = idsWithinPlayLimit(['free1', 'a', 'b', 'free2', 'c'], (id) => priced.has(id), 2);
    expect(kept).toEqual(['free1', 'a', 'b', 'free2']);
  });

  it('keeps everything when the step has no limit', () => {
    expect(idsWithinPlayLimit(['a', 'b', 'c'], () => true, undefined)).toEqual(['a', 'b', 'c']);
  });

  it('a free card takes no slot, a card paid in essence, Doom or notice does', () => {
    expect(cardTakesSlot({ essenceCost: 0 })).toBe(false);
    expect(cardTakesSlot({ essenceCost: 3 })).toBe(true);
    expect(cardTakesSlot({ essenceCost: 0, costs: { doomDelta: 1 } })).toBe(true);
    expect(cardTakesSlot({ essenceCost: 0, costs: { detectionDelta: 1 } })).toBe(true);
    expect(cardTakesSlot(undefined)).toBe(false);
  });

  // 2027-01-01, agent rounds 21 to 23: a trade and a priced card always fitted the two
  // slots, so one pair was always right.
  it('a trade fills the step: it is played with free cards only', () => {
    expect(cardTakesStep({ essenceCost: 0, costs: { doomDelta: 1 } }, 'doom')).toBe(true);
    expect(cardTakesStep({ essenceCost: 4 }, 'wear')).toBe(true);
    expect(cardTakesStep({ essenceCost: 4 }, 'odds')).toBe(false);
    expect(cardTakesStep({ essenceCost: 0 }, 'swing')).toBe(true);
    expect(cardSlotCost({ takesStep: true }, 2)).toBe(2);
    expect(cardSlotCost({ takesSlot: true, takesStep: true }, 2)).toBe(2);
    expect(cardSlotCost({ takesSlot: true }, 2)).toBe(1);
    expect(cardSlotCost({}, 2)).toBe(0);
    const cost = (id: string) => (id === 'trade' ? 2 : id.startsWith('free') ? 0 : 1);
    expect(idsWithinPlayLimit(['trade', 'a', 'free1'], cost, 2)).toEqual(['trade', 'free1']);
    expect(idsWithinPlayLimit(['a', 'trade', 'b'], cost, 2)).toEqual(['a', 'b']);
  });

  it('every card that shows no plus says its stake in a few words', () => {
    for (const job of ['floor', 'spare', 'swing', 'drive'] as const) {
      const tag = CARD_JOB_STAKE_TAGS[job];
      expect(tag).toBeTruthy();
      expect(tag!.split(' ').length).toBeLessThanOrEqual(5);
    }
    expect(CARD_JOB_STAKE_TAGS.odds).toBeUndefined();
  });

  it('no step of The Apotheosis is limited, whoever holds the mortal', () => {
    const graph = { getEdgesByType: () => [], getEdgesFrom: () => [], getEdgesTo: () => [], getNode: () => undefined } as never;
    for (const step of apotheosisAscension.steps) {
      if (isActionStepBranch(step)) continue;
      const exempt = step.fitBareForecast !== undefined || step.dealEarned !== undefined
        || (typeof step.handMaxTotalDelta === 'number' && step.handMaxTotalDelta > 0) || !(step.nudges?.length || step.deal);
      expect(exempt).toBe(true);
      expect(stepPlayLimitFor(graph, 'nobody', apotheosisAscension, step)).toBeUndefined();
    }
  });
});

import { pointsBelowFloor, computeResolutionThreshold } from '../resolutionService';
import { forecastExactMark } from '../../data/nudge-stage-content';

describe('a step that starts under the lowest chance', () => {
  const hard = { capability: 0, difficulty: 1, sphereFactor: 0, actionModifiers: 0, influenceNudge: 0 } as never;
  it('counts the points it stands below the floor, and none when above it', () => {
    const gap = pointsBelowFloor(hard);
    expect(gap).toBeGreaterThan(0);
    expect(computeResolutionThreshold(hard)).toBe(0.05);
    expect(pointsBelowFloor({ capability: 1, difficulty: 0, sphereFactor: 0, actionModifiers: 0, influenceNudge: 0 } as never)).toBe(0);
  });
  it('shows on the bar where the step really starts, so the pluses add up', () => {
    expect(forecastExactMark(0.36, 0.05, 33)).toBe('-28 → 36');
    expect(forecastExactMark(0.05, 0.05, 33)).toBe('-28 → 5');
    expect(forecastExactMark(0.36, 0.05, 0)).toBe('5 → 36');
  });
});
