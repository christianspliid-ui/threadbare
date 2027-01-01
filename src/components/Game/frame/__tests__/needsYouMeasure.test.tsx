// @vitest-environment jsdom
import { Profiler } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { buildNeedsYou } from '../../../../engine/views/needsYou';
import type { AlertItem } from '../../../../types/notification';
import { NEEDS_YOU_MEASURES_PER_FRAME, NEEDS_YOU_MEASURE_SLACK_PX, NeedsYou, sameNeedsYouPlace } from '../NeedsYou';

afterEach(cleanup);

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
  // Agent round 25: the crash came back. The open list set the window's height into state
  // after every render, same height or not, so every render asked for one more. React's
  // error pointed here each time another update ran beside it.
  it('an open list that is drawn again asks for no render of its own', () => {
    const vm = buildNeedsYou({
      currentTick: 100, beatOffer: null, receipts: [], namedPause: null, held: [],
      alerts: [{ id: 'a1', icon: 'faction', message: 'News a1', sourceEventId: 'a1', tick: 99 } as AlertItem],
    });
    let renders = 0;
    const tree = () => (
      <Profiler id="needs-you" onRender={() => { renders += 1; }}>
        <NeedsYou vm={vm} open onOpenChange={() => {}} guarded={false} raised={false} onPressRow={() => {}} />
      </Profiler>
    );
    const view = render(tree());
    const settled = renders;
    const REDRAWS = 6;
    for (let i = 0; i < REDRAWS; i++) view.rerender(tree());
    expect(renders - settled).toBe(REDRAWS);
  });
});
