import { describe, expect, it } from 'vitest';
import { GIFT_GIVEN_WITHOUT_WINDOW, WINDOWLESS_GIFT_BEATS, giftIsWindowless } from '../world-clock-content';
import { ASCENDANT_SPINE } from '../ascendant-beat-content';

describe('gifts given without a window', () => {
  it('names only opening gifts that have nothing to choose', () => {
    for (const id of WINDOWLESS_GIFT_BEATS) {
      const beat = ASCENDANT_SPINE.find(b => b.beatId === id);
      expect(beat, id).toBeDefined();
      expect(beat?.kind).toBe('spine');
    }
  });

  it('never takes the window from a choice, and says nothing of an unknown gift', () => {
    expect(giftIsWindowless('beat.spine.a_path_opens')).toBe(false);
    expect(giftIsWindowless(null)).toBe(false);
    expect(giftIsWindowless('beat.spine.the_seat')).toBe(GIFT_GIVEN_WITHOUT_WINDOW);
  });
});
