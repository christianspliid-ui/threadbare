import { describe, it, expect } from 'vitest';
import { PLAY_PROFILES } from '../../data/nudge-card-library';
import { HEAVY_HAND_DETECTION_DELTA, WEAR_CARD_WEAR } from '../../data/nudge-constants';
import { DEFAULT_DOOM_TICKS, DOOM_CARD_RATE_STEP, doomCardFlatTicks } from '../../data/game-config';
import { LOSS_WEAR_PER_LOSS, LOSS_WEAR_HEAL_PER_WIN, LOSS_WEAR_EASE_PER_TICK, cardWearLanding } from '../lossWear';
import { cardJob } from '../encounters/cardJob';
import { isFreeCard } from '../godsHandWeight';
import { daysMark } from '../views/stage/cardStakeTag';
import { DETECTION_THRESHOLD_ENCOUNTER } from '../../data/encounter-experience-constants';

const cards = Object.entries(PLAY_PROFILES) as [string, { costs?: { detectionDelta?: number; doomDelta?: number; wear?: number }; grants?: unknown[] }][];

describe('a card that trades something has a fair price (2026-12-31)', () => {
  it('no loud card reaches a rival strike in one play, and no quiet card wipes a region', () => {
    for (const [id, card] of cards) {
      const d = card.costs?.detectionDelta ?? 0;
      expect(Math.abs(d), id).toBeLessThan(DETECTION_THRESHOLD_ENCOUNTER / 2);
    }
    expect(PLAY_PROFILES['card.heavy_hand.signature.force']?.costs?.detectionDelta).toBe(HEAVY_HAND_DETECTION_DELTA);
  });

  it('wear is lasting wear, half a loss, and outlasts what a win lifts', () => {
    expect(WEAR_CARD_WEAR).toBeCloseTo(LOSS_WEAR_PER_LOSS / 2);
    expect(WEAR_CARD_WEAR).toBeGreaterThan(LOSS_WEAR_HEAL_PER_WIN);
    // Still there after a mortal's shortest wait between stories (25 ticks).
    expect(WEAR_CARD_WEAR - 25 * LOSS_WEAR_EASE_PER_TICK).toBeGreaterThan(0);
    const wearCards = cards.filter(([, c]) => (c.costs?.wear ?? 0) > 0);
    expect(wearCards.length).toBeGreaterThanOrEqual(3);
    for (const [id, c] of wearCards) {
      expect(cardJob(c as never), id).toBe('wear');
      expect(isFreeCard({ essenceCost: 0, costs: c.costs }), id).toBe(false);
    }
    // No library card still pays in a quintessence shift that regen gives straight back.
    for (const [id, c] of cards) {
      for (const g of (c.grants ?? []) as { kind?: string; delta?: number }[]) {
        expect(g.kind === 'quintessence_shift' && (g.delta ?? 0) < 0, id).toBe(false);
      }
    }
  });

  it('a card wears the bar by its share and never below the floor', () => {
    const node = { id: 'm', properties: { quintessence: 80, quintessenceMax: 100 } };
    const landed = cardWearLanding(node, false, WEAR_CARD_WEAR);
    expect(landed.wearAfter).toBeCloseTo(0.1);
    expect(landed.qAfter).toBeCloseTo(70);
    const low = cardWearLanding({ id: 'm', properties: { quintessence: 2, quintessenceMax: 100 } }, false, WEAR_CARD_WEAR);
    expect(low.qAfter).toBeGreaterThan(0);
    expect(low.qAfter).toBeLessThanOrEqual(2);
  });

  it('the Doom card costs half a day, flat', () => {
    const ticks = doomCardFlatTicks(DOOM_CARD_RATE_STEP);
    expect(ticks).toBeCloseTo(DEFAULT_DOOM_TICKS / 60);
    expect(daysMark((ticks / DEFAULT_DOOM_TICKS) * 30)).toBe('½d');
    expect(daysMark(1)).toBe('1d');
    expect(daysMark(1.5)).toBe('1.5d');
  });
});
