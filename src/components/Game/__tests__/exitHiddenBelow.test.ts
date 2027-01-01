import { describe, expect, it } from 'vitest';
import { AFTERMATH_BELOW_MARK_HIDDEN_PX, exitHiddenBelow } from '../EncounterVeil';

// Agent round 23: the first won story showed "Take one card" and the top strip of three
// pictures, with the way on under the fold and no mark saying so, because the mark went
// as soon as the block's top came into view.
describe('exitHiddenBelow', () => {
  it('keeps the mark while the way on is still under the column foot', () => {
    expect(exitHiddenBelow(1400, 1055)).toBe(true);
    expect(exitHiddenBelow(1055 + AFTERMATH_BELOW_MARK_HIDDEN_PX + 1, 1055)).toBe(true);
  });
  it('drops the mark once the foot of the block is in view', () => {
    expect(exitHiddenBelow(1055, 1055)).toBe(false);
    expect(exitHiddenBelow(1055 + AFTERMATH_BELOW_MARK_HIDDEN_PX, 1055)).toBe(false);
    expect(exitHiddenBelow(900, 1055)).toBe(false);
  });
});
