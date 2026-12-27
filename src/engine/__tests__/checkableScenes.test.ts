import { describe, expect, it } from 'vitest';
import { chanceAtCeiling, oddsCardAtCeiling } from '../encounters/oddsCardAtCeiling';
import { PROBABILITY_CEILING, classifyResolutionRoll } from '../resolutionService';
import { fateNumbersLine } from '../../components/shared/fateNeedlePlan';
import { finalStepAnswer, forecastExactLine } from '../../data/nudge-stage-content';

const paidOdds = { job: 'odds', forecastDelta: 0.1, essenceCost: 4 };

describe('a paid odds card at the ceiling', () => {
  it('is not sold when the chance cannot rise', () => {
    expect(chanceAtCeiling(PROBABILITY_CEILING)).toBe(true);
    expect(oddsCardAtCeiling(paidOdds, PROBABILITY_CEILING)).toBe(true);
  });
  it('is sold below the ceiling, and at the floor', () => {
    expect(oddsCardAtCeiling(paidOdds, 0.9)).toBe(false);
    expect(oddsCardAtCeiling(paidOdds, 0.05)).toBe(false);
  });
  it('leaves free cards and cards with another job alone', () => {
    expect(oddsCardAtCeiling({ ...paidOdds, essenceCost: 0 }, 0.95)).toBe(false);
    expect(oddsCardAtCeiling({ ...paidOdds, job: 'character' }, 0.95)).toBe(false);
    expect(oddsCardAtCeiling({ ...paidOdds, job: 'floor' }, 0.95)).toBe(false);
    expect(oddsCardAtCeiling({ ...paidOdds, leanLabel: 'toward mercy' }, 0.95)).toBe(false);
    expect(oddsCardAtCeiling({ ...paidOdds, resultLine: 'Gives a blade.' }, 0.95)).toBe(false);
    expect(oddsCardAtCeiling({ ...paidOdds, otherWork: true }, 0.95)).toBe(false);
  });
});

describe('the roll in numbers', () => {
  it('says what was needed, what was rolled and what the cards added', () => {
    expect(fateNumbersLine({ roll: 81, probability: 0.72, cardFreeProbability: 0.58, outcome: 'failure' }))
      .toBe('Needed 72 or less of 100. Rolled 81. Without your cards: 57 or less.');
  });
  it('uses the resolver threshold, rounded down', () => {
    const line = fateNumbersLine({ roll: 73, probability: 0.726, outcome: 'failure' });
    expect(line).toBe('Needed 72 or less of 100. Rolled 73.');
    expect(classifyResolutionRoll(0.726, 73).margin).toBe(1);
  });
  it('leaves the cards out when they moved nothing', () => {
    expect(fateNumbersLine({ roll: 12, probability: 0.95, cardFreeProbability: 0.95, outcome: 'success' }))
      .toBe('Needed 95 or less of 100. Rolled 12.');
  });
  it('says so when the band and the bare roll disagree', () => {
    expect(fateNumbersLine({ roll: 90, probability: 0.6, outcome: 'success' })).toContain('something else held it');
    expect(fateNumbersLine({ roll: 10, probability: 0.6, outcome: 'failure' })).toContain('something else broke it');
    expect(fateNumbersLine({ roll: 90, probability: 0.6, outcome: 'success_at_cost' })).toBe('Needed 60 or less of 100. Rolled 90.');
  });
});

describe('the exact chance in the wedge hover', () => {
  it('names the chance, and the bare chance once cards move it', () => {
    expect(forecastExactLine(0.72, 0.72)).toBe('This step: 72 in 100.');
    expect(forecastExactLine(0.72, 0.58)).toBe('This step: 72 in 100, 58 without your cards.');
  });
});

describe('the last step on the aftermath', () => {
  const fate = { roll: 97, probability: 0.95, outcome: 'failure' as const };
  it('gives the deciding step its line and its roll', () => {
    const answer = finalStepAnswer([
      { status: 'resolved', outcomeWord: 'held' },
      { status: 'resolved', outcomeWord: 'broke', choiceText: 'Fair Wind', fate, oddsMissedLine: 'It looked Fated, but fate rolled against it.' },
    ]);
    expect(answer?.line).toBe('Step 2 broke. You: Fair Wind. It looked Fated, but fate rolled against it.');
    expect(answer?.fate.roll).toBe(97);
  });
  it('covers a chapter that ended before its last step', () => {
    expect(finalStepAnswer([{ status: 'resolved', outcomeWord: 'broke', fate }, { status: 'future' }])?.line).toBe('Step 1 broke.');
  });
  it('draws nothing mid-chapter or without a frozen roll', () => {
    expect(finalStepAnswer([{ status: 'resolved', outcomeWord: 'held', fate }, { status: 'current' }])).toBeNull();
    expect(finalStepAnswer([{ status: 'resolved', outcomeWord: 'held' }])).toBeNull();
  });
});
