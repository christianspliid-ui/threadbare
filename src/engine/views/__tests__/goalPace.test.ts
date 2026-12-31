/**
 * The goal beside the Doom (`selectGoalPace`): one way, its count, and whether it is ahead
 * of the Doom on the Doom's own scale.
 */
import { describe, it, expect, vi } from 'vitest';

// The ways are measured live from the world; here the reading is the one the state carries.
vi.mock('../../winPaths', async (orig) => ({
  ...(await orig<typeof import('../../winPaths')>()),
  measureWinPaths: (state: { mandateState?: { winPaths?: unknown[] } }) => state.mandateState?.winPaths ?? [],
}));
import { selectGoalPace } from '../subjects/godSheet';
import { GOAL_PACE_DEFAULT_WAY, GOAL_PACE_SWITCH_MARGIN, goalPaceNeededLine } from '../../../data/win-path-content';
import type { GameState } from '../../../types/gameState';

function stateWith(legend: number, dominion: number, doom: number, spheres = 0): GameState {
  const reading = (id: string, progress: number, target: number) => ({ id, progress, current: Math.round(progress * target), target, won: false });
  return {
    tick: 100,
    graph: { getNode: () => undefined, getNodesByType: () => [], getEdgesFrom: () => [], getEdgesTo: () => [] },
    mandateDefinition: { name: 'Test', description: '' },
    mandateState: {
      progress: spheres,
      winPaths: [reading('legend', legend, 18), reading('dominion', dominion, 12), reading('apotheosis', 0, 1)],
    },
    doomClock: { progress: doom },
  } as unknown as GameState;
}

describe('the goal beside the Doom', () => {
  it('shows the stories way while nothing is clearly further along', () => {
    const pace = selectGoalPace(stateWith(0, 1 / 12, 0.1));
    expect(pace?.id).toBe(GOAL_PACE_DEFAULT_WAY);
    expect(pace?.reading).toBe('0/18');
    expect(pace?.pace).toBe('behind');
  });

  it('switches to a way that is further along by the margin', () => {
    const pace = selectGoalPace(stateWith(0.2, 0.2 + GOAL_PACE_SWITCH_MARGIN + 0.05, 0.1));
    expect(pace?.id).toBe('dominion');
    expect(pace?.pace).toBe('ahead');
  });

  it('reads ahead and behind as the omen does: at least as full as the Doom holds', () => {
    expect(selectGoalPace(stateWith(0.5, 0, 0.3))?.pace).toBe('ahead');
    expect(selectGoalPace(stateWith(0.5, 0, 0.5))?.pace).toBe('ahead');
    expect(selectGoalPace(stateWith(0.5, 0, 0.51))?.pace).toBe('behind');
  });

  it('judges the verdict on the fullest way, as the omen does, without renaming the goal', () => {
    // Legend 38%, Dominion 45%, Doom 40%: the omen is held on Dominion, so the verdict is
    // "ahead", and the way named does not change for a lead under the margin.
    const pace = selectGoalPace(stateWith(0.38, 0.45, 0.4));
    expect(pace?.id).toBe('legend');
    expect(pace?.pace).toBe('ahead');
  });

  it('marks the omen points before the end of the bar, and its hover says what to do', () => {
    const pace = selectGoalPace(stateWith(0.5, 0, 0.3));
    expect(pace?.marks).toEqual([0.4, 0.6, 0.8]);
    expect(pace?.hover).toContain('9 more stories to win.');
    expect(pace?.hover).toContain('Any one of four ways wins the age');
  });

  it('says the pace the count still needs, in days', () => {
    expect(goalPaceNeededLine(14, 23)).toBe('That is one every 1.6 days until the Doom lands.');
    expect(goalPaceNeededLine(18, 9)).toBe('That is 2 a day until the Doom lands.');
    expect(goalPaceNeededLine(0, 9)).toBe('');
    expect(goalPaceNeededLine(5, null)).toBe('');
  });
});
