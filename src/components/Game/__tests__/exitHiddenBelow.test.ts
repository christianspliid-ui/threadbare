import { describe, expect, it } from 'vitest';
import { AFTERMATH_BELOW_MARK_HIDDEN_PX, AFTERMATH_ROWS_BEHIND_PIN_PX, exitHiddenBelow, rowsBehindPin } from '../EncounterVeil';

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

// Agent round 26: a pinned choice covered the rows of what changed, with no sign of them.
describe('rowsBehindPin', () => {
  it('marks rows that lie behind the pinned choice until the column is scrolled through', () => {
    expect(rowsBehindPin(0, 980, 1300)).toBe(true);
    expect(rowsBehindPin(320, 980, 1300)).toBe(false);
  });
  it('shows no mark when the ending fits', () => {
    expect(rowsBehindPin(0, 980, 980)).toBe(false);
    expect(rowsBehindPin(0, 980, 980 + AFTERMATH_ROWS_BEHIND_PIN_PX)).toBe(false);
  });
});
