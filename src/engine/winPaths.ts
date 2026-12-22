/**
 * Ways to win (build twenty-four).
 *
 * Spliid, 2026-12-09: "mandate should be a great, flexible set of win conditions to
 * make the game interesting and allow for varied ways of playing".
 *
 * The Mandate's sphere growth stays one way. Beside it, three more are open all game,
 * each judged by what the god's bound mortals actually do:
 *
 * | id         | what counts                                                     |
 * |------------|-----------------------------------------------------------------|
 * | legend     | story chapters won by a bound mortal (not daily life)            |
 * | dominion   | places, holdings and roads a bound mortal owns or controls       |
 * | apotheosis | a bound mortal becomes an aspect of the god                     |
 *
 * The first path to reach its target completes the Mandate (`phaseMandate`). Targets
 * sit above what an age with nobody playing reaches (`npm run census:win-paths`:
 * seed 42, two bound mortals, 19 stories won and 19 places held by tick 700), so a
 * win takes the god's hand.
 *
 * Pure, zero PRNG. Fail-soft: an unreadable graph reads every path at 0.
 */

import type { GameState } from '../types/gameState';
import { isRoutineChapter } from './chapterArchive';
import { isAspect } from './aspects';
import { STORY_ENDED_PROPERTY } from './lossWear';

export type WinPathId = 'spheres' | 'legend' | 'dominion' | 'apotheosis';

/**
 * Story chapters with the god's hand in them that bound mortals must win for the legend
 * path. Census 2026-12-10 (agency-census, seeds 42 and 99): a bot that plays every card
 * holds 10-14 such wins when the age ends; a player tending 3-6 mortals should pass 15 in
 * the last act.
 */
export const WIN_LEGEND_TARGET = 15;
/**
 * Places, holdings and roads the god and its bound mortals must hold for the dominion path.
 *
 * Loop model, 2026-12-22 (`npm run model:loops`): a player who claims a place every two days
 * holds 12 and 14 on day 24 and has emptied every pool doing it; the standard player (four
 * claims) holds 5. So 12 is won in autumn by a god who gives the game to it, and by no one else.
 * Was 28, set for an age of two and a half years and counting only the mortals' holdings: no
 * played game passed a third of it.
 */
export const WIN_DOMINION_TARGET = 12;
/** Bound mortals who must become aspects for the apotheosis path. */
export const WIN_APOTHEOSIS_TARGET = 1;
/**
 * A mortal whose story ended in grief or madness lets go of the god's thread
 * (`lossWear.ts`), but the stories they won for the god stay won: the legend bar
 * never runs backwards. Their holdings leave with them, so dominion can fall.
 */
export const LEGEND_KEEPS_ENDED_STORIES = true;
/**
 * Dashboards 2026-12-10: with nobody playing, Legend filled itself on 2 of 3 seeds. A
 * story counts toward Legend only when the god's hand was in it: a card committed
 * (`godPaid`) or the god's paid compulsion chose it (`compelled`).
 */
export const LEGEND_NEEDS_THE_GODS_HAND = true;
/** Kill switch: `false` leaves sphere growth the only way to win. */
export const WIN_PATHS_ENABLED = true;

/**
 * The places the god itself claims (First Devotion, the map's own loop) count toward Dominion
 * beside what its mortals hold. Before 2026-12-22 only the mortals' holdings counted, so the one
 * thing a player does on the map to hold ground moved no way to win.
 */
export const DOMINION_COUNTS_THE_GODS_PLACES = true;

/** Chapter outcomes that count as won. */
const WON_OUTCOMES = new Set(['success', 'critical_success', 'contested_won', 'success_at_cost']);

/** Edge types by which a bound mortal holds a place. */
const HOLD_EDGES = new Set(['owns', 'controls']);
/** Node types a holding can be. */
const HELD_NODE_TYPES = new Set(['location', 'resource', 'route']);

export interface WinPathReading {
  readonly id: WinPathId;
  readonly current: number;
  readonly target: number;
  /** current / target, clamped to 0..1. */
  readonly progress: number;
}

function reading(id: WinPathId, current: number, target: number): WinPathReading {
  return { id, current, target, progress: target > 0 ? Math.max(0, Math.min(1, current / target)) : 0 };
}

/** The bound mortals: targets of the god's thread edges (dormant included; a held place stays held). */
function boundMortalIds(state: Pick<GameState, 'graph' | 'ascendantId'>): Set<string> {
  return new Set(state.graph.getOutgoingEdges(state.ascendantId, 'thread').map(e => e.target));
}

/**
 * The three mortal-judged paths. Sphere growth is read by `phaseMandate` itself and
 * joined there, so it is not measured here.
 */
export function measureWinPaths(
  state: Pick<GameState, 'graph' | 'ascendantId' | 'chapterArchive'>,
): WinPathReading[] {
  let legend = 0;
  let dominion = 0;
  let aspects = 0;
  try {
    const bound = boundMortalIds(state);
    const ended = (id: string): boolean =>
      LEGEND_KEEPS_ENDED_STORIES && state.graph.getNode(id)?.properties?.[STORY_ENDED_PROPERTY] != null;
    for (const r of state.chapterArchive ?? []) {
      if (isRoutineChapter(r)) continue;
      if (!bound.has(r.actorId) && !ended(r.actorId)) continue;
      if (LEGEND_NEEDS_THE_GODS_HAND && !r.godPaid && !r.compelled) continue;
      if (WON_OUTCOMES.has(r.outcome ?? '')) legend++;
    }
    const held = new Set<string>();
    for (const id of bound) {
      for (const e of state.graph.getOutgoingEdges(id)) {
        if (!HOLD_EDGES.has(e.type)) continue;
        const t = state.graph.getNode(e.target);
        if (t && HELD_NODE_TYPES.has(t.type)) held.add(e.target);
      }
      if (isAspect(state.graph, id)) aspects++;
    }
    if (DOMINION_COUNTS_THE_GODS_PLACES) {
      for (const e of state.graph.getOutgoingEdges(state.ascendantId)) {
        if (!HOLD_EDGES.has(e.type)) continue;
        const t = state.graph.getNode(e.target);
        if (t && HELD_NODE_TYPES.has(t.type)) held.add(e.target);
      }
    }
    dominion = held.size;
  } catch {
    // NFP #4 — every path reads 0.
  }
  return [
    reading('legend', legend, WIN_LEGEND_TARGET),
    reading('dominion', dominion, WIN_DOMINION_TARGET),
    reading('apotheosis', aspects, WIN_APOTHEOSIS_TARGET),
  ];
}

/** The first mortal-judged path that has reached its target, in table order; null when none. */
export function completedWinPath(paths: readonly WinPathReading[]): Exclude<WinPathId, 'spheres'> | null {
  if (!WIN_PATHS_ENABLED) return null;
  const hit = paths.find(p => p.progress >= 1 && p.id !== 'spheres');
  return hit ? (hit.id as Exclude<WinPathId, 'spheres'>) : null;
}
