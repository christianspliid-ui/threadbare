import { describe, expect, it } from 'vitest';
import { FATE_NEEDLE_PRICE_INSIDE_LINE, FATE_NEEDLE_TOOLTIP_LINES, fateNeedleLine } from '../fateNeedlePlan';

describe('fateNeedleLine', () => {
  it('does not say "outside the chance" for a price paid on a roll that was inside', () => {
    expect(fateNeedleLine('price', { roll: 73, probability: 0.74 })).toBe(FATE_NEEDLE_PRICE_INSIDE_LINE);
  });
  it('keeps the outside line for a price on a roll past the chance', () => {
    expect(fateNeedleLine('price', { roll: 80, probability: 0.74 })).toBe(FATE_NEEDLE_TOOLTIP_LINES.price);
  });
  it('leaves every other kind alone', () => {
    expect(fateNeedleLine('held', { roll: 10, probability: 0.74 })).toBe(FATE_NEEDLE_TOOLTIP_LINES.held);
  });
});
