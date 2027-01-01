import { describe, expect, it } from 'vitest';
import { LATER_STEP_TOP_GAP_PX, laterStepScrollTop } from '../EncounterVeil';

// Agent round 25: on a second step two lines of the new story showed above the cards,
// under the title, the aim, the risk and the answer to the first step.
describe('a later step opens scrolled to the answer to the step before', () => {
  it('puts that answer at the top of the column, less a small gap', () => {
    expect(laterStepScrollTop(0, 400, 90)).toBe(310 - LATER_STEP_TOP_GAP_PX);
    expect(laterStepScrollTop(60, 340, 90)).toBe(310 - LATER_STEP_TOP_GAP_PX);
  });
  it('never scrolls above the top, and leaves the column alone on a bad measure', () => {
    expect(laterStepScrollTop(0, 95, 90)).toBe(0);
    expect(laterStepScrollTop(40, Number.NaN, 90)).toBe(40);
  });
});
