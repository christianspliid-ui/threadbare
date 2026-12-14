/**
 * When a won age may close.
 *
 * Spliid, 2026-12-11: a game is the size of the First's full arc plus the god's
 * cycle of seasons, not a count of ticks. So winning the Mandate does not end the
 * age on the spot: the win stands, and the age runs on until the First's journey
 * has reached its Return. Then the Twilight begins.
 *
 * Pure reads of the graph and state; the decision is taken in `phaseDoomExpiry`.
 */
import type { GameState } from '../types/gameState';
import type { ThreadEdgeProperties } from '../types/influence';
import { getThreadsFrom } from './graphQueries';
import { JOURNEY_ORDEAL_PHASE_END } from '../data/game-config';

/** A won Mandate waits for the First's Return before the age closes. */
export const MANDATE_WAITS_FOR_THE_FIRSTS_RETURN = true;

/**
 * With no First on a journey, a won age closes once the Doom reaches the Return
 * phase: the god's winter. Nothing is left to wait for, and a new First bound this
 * late would have no arc to play.
 */
export const WON_AGE_CLOSES_WITHOUT_A_FIRST_AT_DOOM = JOURNEY_ORDEAL_PHASE_END;

/** How loud the "age runs on" line is in the Chronicle. */
export const AGE_RUNS_ON_EVENT_SIGNIFICANCE = 0.9;

export interface FirstJourneyReading {
  /** A First's Return has been told this age (its thread carries `returnEnding`). */
  returned: boolean;
  /** The Return's scene is still on screen, waiting for the player to close it. */
  returnOnScreen: boolean;
  /** The id and name of the First whose journey is still running, if any. */
  runningFirstId: string | null;
  runningFirstName: string | null;
}

export function readFirstJourney(state: GameState): FirstJourneyReading {
  const { graph, ascendantId } = state;
  let returned = false;
  let runningFirstId: string | null = null;
  let runningFirstName: string | null = null;
  for (const edge of getThreadsFrom(graph, ascendantId)) {
    const p = edge.properties as unknown as ThreadEdgeProperties;
    if (p.returnEnding != null) returned = true;
    if (p.courtPosition === 'the_first' && runningFirstId === null) {
      runningFirstId = edge.target;
      runningFirstName = graph.getNode(edge.target)?.name ?? null;
    }
  }
  const returnOnScreen = (state.pendingVignettes ?? []).some(v => v.data?.phase === 'return');
  return { returned, returnOnScreen, runningFirstId, runningFirstName };
}

/**
 * Whether a won age may close now. Fail-soft: the expired Doom always closes it.
 */
export function wonAgeMayClose(state: GameState): boolean {
  if (!MANDATE_WAITS_FOR_THE_FIRSTS_RETURN) return true;
  if (state.doomClock.expired) return true;
  const reading = readFirstJourney(state);
  if (reading.returnOnScreen) return false;
  if (reading.returned) return true;
  if (reading.runningFirstId === null) {
    return state.doomClock.progress >= WON_AGE_CLOSES_WITHOUT_A_FIRST_AT_DOOM;
  }
  return false;
}
