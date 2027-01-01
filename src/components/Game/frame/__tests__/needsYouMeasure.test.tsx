// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { NEEDS_YOU_MEASURES_PER_FRAME, NEEDS_YOU_MEASURE_SLACK_PX, sameNeedsYouPlace } from '../NeedsYou';

// Agent round 24: pressing the pill killed the game with React's "too many updates" error
// for two players of three. The list measured its place after every render and set state on
// any change at all.
describe('the Needs you list measures its place without chasing itself', () => {
  it('a move inside the slack is no move', () => {
    const at = { left: 500, top: 10, bottom: 34 };
    expect(sameNeedsYouPlace(at, { left: 500 + NEEDS_YOU_MEASURE_SLACK_PX, top: 10, bottom: 34 })).toBe(true);
    expect(sameNeedsYouPlace(at, { left: 501, top: 10, bottom: 34 })).toBe(false);
    expect(sameNeedsYouPlace(at, { left: 500, top: 10, bottom: 36 })).toBe(false);
  });
  it('takes a bounded number of place changes a frame', () => {
    expect(NEEDS_YOU_MEASURES_PER_FRAME).toBeGreaterThan(0);
    expect(NEEDS_YOU_MEASURES_PER_FRAME).toBeLessThan(10);
  });
});
