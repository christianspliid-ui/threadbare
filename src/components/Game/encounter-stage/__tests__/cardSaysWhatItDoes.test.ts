/**
 * 2026-12-26 — a scene card answers a hover anywhere on it, and the bar's "does not
 * move the odds" line is kept for cards that set out to move them.
 */
import { describe, it, expect } from 'vitest';
import { cardWholeHoverLine, stagedOddsCardsUnmoved } from '../shells/NudgePhaseShell';
import type { NudgeHandCard } from '../useNudgeHand';

const card = (over: Partial<NudgeHandCard>): NudgeHandCard => ({
  id: 'c', name: 'Card', essenceCost: 0, forecastDelta: 0, effectLine: '', state: 'available', selected: false, interactive: true,
  ...over,
} as unknown as NudgeHandCard);

describe('cardWholeHoverLine', () => {
  it('says what the card does, then what it costs and from which pool', () => {
    const line = cardWholeHoverLine(card({ effectLine: 'Take the ache out of eating alone, for one evening.', essenceCost: 6, payingSphere: 'mind' }));
    expect(line).toBe('Take the ache out of eating alone, for one evening. Costs 6 Mind essence.');
  });

  it('is never empty: a free card with no line still says it is free', () => {
    expect(cardWholeHoverLine(card({}))).toBe('Free.');
  });

  it('adds why a dimmed card cannot be played, and drops it once the card is staged', () => {
    const dimmed = card({ state: 'dimmed', blockedReason: 'Not enough Mind essence.', essenceCost: 9 });
    expect(cardWholeHoverLine(dimmed)).toBe('Costs 9 essence. Not enough Mind essence.');
    expect(cardWholeHoverLine({ ...dimmed, selected: true })).toBe('Costs 9 essence.');
  });
});

describe('stagedOddsCardsUnmoved', () => {
  const odds = card({ id: 'odds', forecastDelta: 0.1 });
  const floor = card({ id: 'floor', forecastDelta: 0, resultLine: 'Cannot end worse than a win at a price.' });

  it('is silent for a card whose job is not the odds', () => {
    expect(stagedOddsCardsUnmoved({ cards: [odds, floor], selectedIds: ['floor'], forecastMoved: false })).toBe(false);
  });

  it('speaks when a card meant to move the odds left them where they were', () => {
    expect(stagedOddsCardsUnmoved({ cards: [odds, floor], selectedIds: ['odds'], forecastMoved: false })).toBe(true);
  });

  it('is silent once the odds have moved, and with nothing staged', () => {
    expect(stagedOddsCardsUnmoved({ cards: [odds], selectedIds: ['odds'], forecastMoved: true })).toBe(false);
    expect(stagedOddsCardsUnmoved({ cards: [odds], selectedIds: [], forecastMoved: false })).toBe(false);
  });
});
