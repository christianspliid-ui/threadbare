/**
 * When a won age may close.
 *
 * Spliid, 2026-12-11: a game is the size of the First's full arc plus the god's
 * cycle of seasons, not a count of ticks. So winning the Mandate does not end the
 * age on the spot: the win stands, and the age runs on until the First's journey
 * has reached its Return and a short winter has passed. Then the Twilight begins.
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
 * A won age has a short winter (2026-12-22). Spliid, 2026-12-11: winter is the god "settling
 * and getting ready for the next cycle, the next incarnation". Until now a won age closed the
 * moment the First's Return was told, at Doom 80%, which is the first day of winter: the
 * age had three seasons. Now it runs on until the Doom reaches this share, then closes.
 *
 * 0.9 is half the winter, about three days (`npm run tune:reading -- --play`: the Return on
 * day 24 to 25, this on day 27 to 29, the Doom full on day 30 to 32). In three simulated won
 * games it gave 5, 8 and 10 more story steps, and every story a held mortal had open at the
 * Return closed inside it. A whole winter (1.0) gave 7 to 17 steps and one more mortal lost.
 * With no First on a journey the same line closes it: nothing is left to wait for, and a new
 * First bound this late would have no arc to play.
 */
export const WON_AGE_WINTER_ENDS_AT_DOOM = 0.9;

/** Winter starts where the First's Ordeal phase ends. The won age never closes before it. */
export const WON_AGE_CLOSES_WITHOUT_A_FIRST_AT_DOOM = Math.max(JOURNEY_ORDEAL_PHASE_END, WON_AGE_WINTER_ENDS_AT_DOOM);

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
  if (reading.returned) return state.doomClock.progress >= WON_AGE_WINTER_ENDS_AT_DOOM;
  if (reading.runningFirstId === null) {
    return state.doomClock.progress >= WON_AGE_CLOSES_WITHOUT_A_FIRST_AT_DOOM;
  }
  return false;
}
