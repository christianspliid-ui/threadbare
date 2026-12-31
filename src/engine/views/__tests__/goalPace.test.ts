/**
 * The goal beside the Doom (`selectGoalPace`): one way, its count, and whether it is ahead
 * of the Doom on the Doom's own scale.
 */
import { describe, it, expect } from 'vitest';
import { selectGoalPace } from '../subjects/godSheet';
import { GOAL_PACE_DEFAULT_WAY, GOAL_PACE_SWITCH_MARGIN } from '../../../data/win-path-content';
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

  it('never shows a way behind the Doom while another way is ahead of it', () => {
    // Legend 38%, Dominion 45%, Doom 40%: the omen is held on Dominion, so the strip shows it.
    const pace = selectGoalPace(stateWith(0.38, 0.45, 0.4));
    expect(pace?.id).toBe('dominion');
    expect(pace?.pace).toBe('ahead');
  });

  it('marks the omen points before the end of the bar, and its hover says what to do', () => {
    const pace = selectGoalPace(stateWith(0.5, 0, 0.3));
    expect(pace?.marks).toEqual([0.4, 0.6, 0.8]);
    expect(pace?.hover).toContain('9 more stories to win.');
    expect(pace?.hover).toContain('before the Doom fills its own');
  });
});
