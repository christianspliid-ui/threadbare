/**
 * A won age runs on until the First's Return (Spliid, 2026-12-11: a game is the
 * First's full arc plus the god's seasons, not a count of ticks).
 */
import { beforeEach, describe, expect, it } from 'vitest';
import type { GameState } from '../../types/gameState';
import { initializeGameStateFromIdentity, devSeedTheFirst, DEV_ASCENDANT_IDENTITY } from '../gameInit';
import { phaseDoomExpiry, resetDecisionCache, resetEventCounter } from '../orchestrator';
import { getFirstId } from '../meetingEncounter';
import { clearTraces, enableTracing, getTraces } from '../traceBuffer';
import { readFirstJourney, wonAgeMayClose, WON_AGE_CLOSES_WITHOUT_A_FIRST_AT_DOOM, WON_AGE_WINTER_ENDS_AT_DOOM } from '../ageCloses';
import { JOURNEY_ORDEAL_PHASE_END } from '../../data/game-config';

function wonWorld(): GameState {
  resetEventCounter();
  resetDecisionCache();
  const state = initializeGameStateFromIdentity(DEV_ASCENDANT_IDENTITY, 42, undefined, 'small').state;
  devSeedTheFirst(state);
  const def = state.mandateDefinition ?? ({ id: 'mandate.test', name: 'Test' } as NonNullable<GameState['mandateDefinition']>);
  return {
    ...state,
    mandateDefinition: def,
    mandateState: { ...(state.mandateState ?? { mandateId: def.id, currentStage: 'culmination', progress: 1, failed: false }), completed: true } as NonNullable<GameState['mandateState']>,
  };
}

function firstThread(state: GameState) {
  const firstId = getFirstId(state.graph, state.ascendantId);
  return state.graph.getOutgoingEdges(state.ascendantId, 'thread').find(e => e.target === firstId)!;
}

beforeEach(() => {
  enableTracing();
  clearTraces();
});

describe('a won age waits for the First', () => {
  it('holds the age open while the First is on her journey, and says so once', () => {
    const state = wonWorld();
    expect(readFirstJourney(state).runningFirstId).toBe(getFirstId(state.graph, state.ascendantId));
    expect(wonAgeMayClose(state)).toBe(false);

    const out = phaseDoomExpiry(state);
    expect(out.phase).toBeUndefined();
    expect(out.mandateState?.ageWaitsFromTick).toBe(state.tick);
    const line = (out.tickEvents ?? []).find(e => e.type === 'mandate_progress');
    expect(line?.message).toContain('runs on until');
    expect(getTraces().filter(t => t.category === 'age.close_waits')).toHaveLength(1);

    const again = phaseDoomExpiry({ ...state, ...out } as GameState);
    expect(again).toEqual({});
  });

  it('after the Return the age runs a short winter, then closes', () => {
    const state = wonWorld();
    state.graph.updateEdge(firstThread(state).id, { properties: { returnEnding: 'vanishing', returnEndingTick: state.tick } });
    const at = (progress: number) => ({ ...state, doomClock: { ...state.doomClock, progress } }) as GameState;
    expect(WON_AGE_WINTER_ENDS_AT_DOOM).toBeGreaterThan(JOURNEY_ORDEAL_PHASE_END);
    expect(WON_AGE_WINTER_ENDS_AT_DOOM).toBeLessThan(1);
    expect(phaseDoomExpiry(at(JOURNEY_ORDEAL_PHASE_END)).phase).toBeUndefined();
    expect(phaseDoomExpiry(at(WON_AGE_WINTER_ENDS_AT_DOOM - 0.01)).phase).toBeUndefined();
    const winterOver = at(WON_AGE_WINTER_ENDS_AT_DOOM);
    const onScreen = { ...winterOver, pendingVignettes: [{ data: { phase: 'return' } }] } as unknown as GameState;
    expect(wonAgeMayClose(onScreen)).toBe(false);
    expect(phaseDoomExpiry(winterOver).phase).toBe('twilight');
  });

  it('with no First, closes in the god\'s winter and not before', () => {
    const state = wonWorld();
    state.graph.updateEdge(firstThread(state).id, { properties: { courtPosition: null } });
    const autumn = { ...state, doomClock: { ...state.doomClock, progress: WON_AGE_CLOSES_WITHOUT_A_FIRST_AT_DOOM - 0.01 } };
    const winter = { ...state, doomClock: { ...state.doomClock, progress: WON_AGE_CLOSES_WITHOUT_A_FIRST_AT_DOOM } };
    expect(wonAgeMayClose(autumn)).toBe(false);
    expect(wonAgeMayClose(winter)).toBe(true);
  });

  it('the expired Doom always closes a won age', () => {
    const state = wonWorld();
    expect(wonAgeMayClose({ ...state, doomClock: { ...state.doomClock, expired: true } })).toBe(true);
  });
});
