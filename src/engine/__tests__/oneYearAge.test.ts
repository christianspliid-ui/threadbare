/**
 * One age is one year (Spliid, 2026-12-11). The numbers that pace an age were set for an age of
 * two and a half years until 2026-12-22; these checks hold them inside the year, so a retune of
 * one of them cannot quietly push the First's story, a binding offer or a rung past the end.
 *
 * `FED` is what simulated games measured (`npm run tune:reading -- --play`): failures push about
 * 0.28 Doom ticks for every tick played.
 */
import { describe, it, expect } from 'vitest';
import { DEFAULT_DOOM_TICKS, DOOM_MIN_RUN_TICKS_AFTER_BOND, DOOM_CARD_RATE_STEP, JOURNEY_ORDEAL_PHASE_END } from '../../data/game-config';
import { TICKS_PER_DAY } from '../../data/attention-constants';
import { TICKS_PER_YEAR } from '../worldPast';
import { FIRST_THREAD_DELAY_TICKS } from '../../data/first-thread-stories';
import { THREAD_ANSWER_DELAY_TICKS, THREAD_CLOSE_DELAY_TICKS, THREAD_AFTER_DELAY_TICKS } from '../../data/encounters/first-thread-shared';
import { COMPANION_FIRST_OFFER_MIN_BOND_TICKS, COMPANION_OFFER_GAP_TICKS } from '../../data/road-companion-constants';
import { PLAY_PROFILES } from '../../data/nudge-card-library';

const FED = 0.28;
const doomFull = DEFAULT_DOOM_TICKS / (1 + FED);
const firstReturns = doomFull * JOURNEY_ORDEAL_PHASE_END;

describe('one age is one year', () => {
  it('the Doom is full within two days of the turn of the year', () => {
    expect(Math.abs(doomFull - TICKS_PER_YEAR)).toBeLessThanOrEqual(2 * TICKS_PER_DAY);
  });

  it('the floor under the Unmaking lies inside the year', () => {
    expect(DOOM_MIN_RUN_TICKS_AFTER_BOND).toBeLessThanOrEqual(TICKS_PER_YEAR);
    expect(DOOM_MIN_RUN_TICKS_AFTER_BOND).toBeGreaterThanOrEqual(firstReturns);
  });

  it("the First's own four chapters are all due before her Return", () => {
    const lastChapterDue = FIRST_THREAD_DELAY_TICKS + THREAD_ANSWER_DELAY_TICKS + THREAD_CLOSE_DELAY_TICKS + THREAD_AFTER_DELAY_TICKS;
    expect(lastChapterDue).toBeLessThan(firstReturns - 2 * TICKS_PER_DAY);
  });

  it('three binding offers come with a week or more of the First\'s story left', () => {
    const third = COMPANION_FIRST_OFFER_MIN_BOND_TICKS + 2 * COMPANION_OFFER_GAP_TICKS;
    expect(third).toBeLessThanOrEqual(firstReturns - 6 * TICKS_PER_DAY);
  });

  it('no card paid for in Doom speeds the Doom by more than a tenth', () => {
    for (const [id, card] of Object.entries(PLAY_PROFILES)) {
      const delta = (card as { costs?: { doomDelta?: number } }).costs?.doomDelta ?? 0;
      expect(delta, id).toBeLessThanOrEqual(2 * DOOM_CARD_RATE_STEP);
    }
    expect(PLAY_PROFILES['card.bargain.signature.entropy']?.costs?.doomDelta).toBe(DOOM_CARD_RATE_STEP);
  });
});
