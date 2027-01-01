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

import { resolveToParentLocation } from './sublocationShape';
import type { GameState } from '../types/gameState';
import { isRoutineChapter } from './chapterArchive';
import { isAspect } from './aspects';
import { STORY_ENDED_PROPERTY } from './lossWear';

export type WinPathId = 'spheres' | 'legend' | 'dominion' | 'apotheosis';

/**
 * Story chapters with the god's hand in them that bound mortals must win for the legend
 * path. 2026-12-28: every scene a held mortal plays now counts (`REGISTRY_SCENES_ARE_CHAPTERS`),
 * and six ages of the standard player hold 17, 15, 21, 22, 16 and 11 such wins on day 24
 * (17.0 on average; 9 to 14 before, when a third of scenes went uncounted). 18 keeps the
 * loop model's "Legend is won" row at 0.94: two of six over by the First's Return.
 *
 * 2026-12-31: 24. With the work floor, the mend and the companion, held mortals won 25 stories
 * an age and the 18th fell on day 17 in twelve of twelve played ages: the age was decided a third
 * before it ended. At 24 the standard player wins ten of twelve ages about day 20 (five by Legend,
 * five by The Apotheosis) and loses two at the Doom on 21 and 22; a god who pays for no card
 * wins fewer (`npm run tune:reading -- --play --ticks 480`, `legendAt` and `wayFullAt`).
 *
 * Later the same day: 20. Those twelve ages held three mortals from day 0, which no person can
 * do. Played as the game is (the First alone, others bound from its offers), 24 was reached in
 * one age of twelve and The Apotheosis decided every other win. At 20, with every held story
 * lifted to the floor, the age is won in eleven of twelve about day 22, five by Legend.
 */
export const WIN_LEGEND_TARGET = 20;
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
 * A mortal who is lost (grief, madness or death) lets go of the god's thread, but the
 * stories they won for the god while held stay won: the legend count never runs backwards.
 * Their holdings leave with them, so dominion can fall.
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

/**
 * A holding inside a location (a vault, a temple, a counting house) counts as that location, once.
 * Before 2026-12-31 each inner place counted by itself: a bound mortal who held the rooms of one
 * ruin stood for twelve places, and three of twelve played ages were won by Dominion on day 2 to 9.
 */
export const DOMINION_COUNTS_A_LOCATION_ONCE = true;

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

/** One story that counts toward Legend. */
export interface LegendStory {
  readonly actionId: string;
  readonly actorId: string;
  readonly actorName: string;
  readonly title: string;
}

/** One place, holding or road that counts toward Dominion, and who holds it. */
export interface DominionHolding {
  readonly id: string;
  readonly name: string;
  /** The god's own claim, or the held mortal who owns or controls it. */
  readonly holderId: string;
  readonly byGod: boolean;
}

/** The three mortal-judged readings and what each one is made of. */
export interface WinPathDetail {
  readonly readings: WinPathReading[];
  /** Counted stories, oldest first. */
  readonly legendStories: LegendStory[];
  readonly holdings: DominionHolding[];
  readonly aspectIds: string[];
}

/**
 * Did this won story have the god's hand in it? Legend counts a held mortal's story (never
 * daily life) won with a card committed or under the god's paid compulsion.
 */
export function storyCountsForLegend(
  record: { outcome?: string | null; godPaid?: boolean; compelled?: boolean; routine?: boolean },
): boolean {
  if (record.routine === true) return false;
  if (!WON_OUTCOMES.has(record.outcome ?? '')) return false;
  return !LEGEND_NEEDS_THE_GODS_HAND || !!record.godPaid || !!record.compelled;
}

/** Is this outcome a win, as Legend reads it? */
export function isWonOutcome(outcome: string | null | undefined): boolean {
  return WON_OUTCOMES.has(outcome ?? '');
}

/**
 * The three mortal-judged paths with what each is made of. Sphere growth is read by
 * `phaseMandate` itself and joined there, so it is not measured here.
 */
export function measureWinPathDetail(
  state: Pick<GameState, 'graph' | 'ascendantId' | 'chapterArchive'>,
): WinPathDetail {
  const legendStories: LegendStory[] = [];
  const holdings: DominionHolding[] = [];
  const aspectIds: string[] = [];
  try {
    const bound = boundMortalIds(state);
    const avatars = new Set(state.graph.getIncomingEdges(state.ascendantId, 'avatar_of').map(e => e.source));
    const ended = (id: string): boolean => state.graph.getNode(id)?.properties?.[STORY_ENDED_PROPERTY] != null;
    for (const r of state.chapterArchive ?? []) {
      if (isRoutineChapter(r)) continue;
      if (avatars.has(r.actorId)) continue;
      // A story counts when the mortal was held as it closed (`threaded` is stamped then). So
      // the count never runs backwards when a held mortal is lost, and binding a mortal does
      // not add stories from before the bond. With the switch off: whoever is held now.
      const counts = LEGEND_KEEPS_ENDED_STORIES ? r.threaded === true : bound.has(r.actorId) || ended(r.actorId);
      if (!counts) continue;
      if (!storyCountsForLegend(r)) continue;
      legendStories.push({ actionId: r.actionId, actorId: r.actorId, actorName: r.actorName, title: r.templateName });
    }
    const seen = new Set<string>();
    const hold = (holderId: string, byGod: boolean): void => {
      for (const e of state.graph.getOutgoingEdges(holderId)) {
        if (!HOLD_EDGES.has(e.type) || seen.has(e.target)) continue;
        const inner = state.graph.getNode(e.target);
        if (!inner || !HELD_NODE_TYPES.has(inner.type)) continue;
        // A room, vault or temple inside a location is that location, counted once.
        const t = DOMINION_COUNTS_A_LOCATION_ONCE && inner.type === 'location'
          ? resolveToParentLocation(state.graph, inner) ?? inner
          : inner;
        if (seen.has(t.id)) continue;
        seen.add(e.target);
        seen.add(t.id);
        holdings.push({ id: t.id, name: typeof t.name === 'string' ? t.name : '', holderId, byGod });
      }
    };
    // The god's own claims first, so a place both hold reads as the god's.
    if (DOMINION_COUNTS_THE_GODS_PLACES) hold(state.ascendantId, true);
    for (const id of bound) {
      hold(id, false);
      if (isAspect(state.graph, id)) aspectIds.push(id);
    }
  } catch {
    // NFP #4 — every path reads 0.
    legendStories.length = 0;
    holdings.length = 0;
    aspectIds.length = 0;
  }
  return {
    readings: [
      reading('legend', legendStories.length, WIN_LEGEND_TARGET),
      reading('dominion', holdings.length, WIN_DOMINION_TARGET),
      reading('apotheosis', aspectIds.length, WIN_APOTHEOSIS_TARGET),
    ],
    legendStories,
    holdings,
    aspectIds,
  };
}

/** The three mortal-judged readings (see {@link measureWinPathDetail}). */
export function measureWinPaths(
  state: Pick<GameState, 'graph' | 'ascendantId' | 'chapterArchive'>,
): WinPathReading[] {
  return measureWinPathDetail(state).readings;
}

// ─── Gains: what moved a way to win, and what the player did to move it ─────────────────────

/** How many gains the Mandate keeps to show (newest first). */
export const WIN_PATH_GAINS_KEPT = 12;
/** How many names one gain line carries before it says "and N more". */
export const WIN_PATH_GAIN_NAMES_SHOWN = 2;
/** Kill switch: `false` records and announces no gains. */
export const WIN_PATH_GAINS_ENABLED = true;

/** What the Mandate remembers of last tick's reading, so this tick's change can be named. */
export interface WinPathSeen {
  readonly legend: readonly string[];
  readonly held: readonly string[];
  readonly aspects: readonly string[];
}

/** What moved the count. */
export type WinPathGainCause =
  | { readonly kind: 'story'; readonly actorId: string; readonly actorName: string; readonly title: string }
  | { readonly kind: 'claimed'; readonly placeId: string; readonly placeName: string }
  | { readonly kind: 'mortal_holds'; readonly placeId: string; readonly placeName: string; readonly holderId: string; readonly holderName: string }
  | { readonly kind: 'place_lost'; readonly placeId: string; readonly placeName: string }
  | { readonly kind: 'aspect'; readonly actorId: string; readonly actorName: string };

/** One move of one way to win: the new count and what caused it. */
export interface WinPathGain {
  readonly tick: number;
  readonly path: Exclude<WinPathId, 'spheres'>;
  /** The count after the move, and what it is out of. */
  readonly current: number;
  readonly target: number;
  /** Signed change in the count. */
  readonly delta: number;
  readonly causes: readonly WinPathGainCause[];
}

/** What to remember of a reading. */
export function winPathSeenOf(detail: WinPathDetail): WinPathSeen {
  return {
    legend: detail.legendStories.map(s => s.actionId),
    held: detail.holdings.map(h => h.id),
    aspects: [...detail.aspectIds],
  };
}

/**
 * The moves between last tick's reading and this one, one gain per way that changed. The
 * first reading of an age (`seen` absent) names nothing: the seat was not won this tick.
 * Pure; names are read now so a line keeps them when the node is later gone.
 */
export function winPathGains(
  seen: WinPathSeen | undefined,
  detail: WinPathDetail,
  state: Pick<GameState, 'graph' | 'tick'>,
): WinPathGain[] {
  if (!WIN_PATH_GAINS_ENABLED || !seen) return [];
  const nameOf = (id: string): string => {
    try { const n = state.graph.getNode(id)?.name; return typeof n === 'string' ? n : ''; } catch { return ''; }
  };
  const [legend, dominion, apotheosis] = detail.readings;
  const gains: WinPathGain[] = [];

  const seenStories = new Set(seen.legend);
  const newStories = detail.legendStories.filter(s => !seenStories.has(s.actionId));
  if (newStories.length > 0) {
    gains.push({
      tick: state.tick, path: 'legend', current: legend.current, target: legend.target, delta: newStories.length,
      causes: newStories.map(s => ({ kind: 'story' as const, actorId: s.actorId, actorName: s.actorName, title: s.title })),
    });
  }

  const seenHeld = new Set(seen.held);
  const nowHeld = new Set(detail.holdings.map(h => h.id));
  const added = detail.holdings.filter(h => !seenHeld.has(h.id));
  const lost = seen.held.filter(id => !nowHeld.has(id));
  if (added.length > 0) {
    gains.push({
      tick: state.tick, path: 'dominion', current: dominion.current, target: dominion.target, delta: added.length,
      causes: added.map(h => h.byGod
        ? { kind: 'claimed' as const, placeId: h.id, placeName: h.name }
        : { kind: 'mortal_holds' as const, placeId: h.id, placeName: h.name, holderId: h.holderId, holderName: nameOf(h.holderId) }),
    });
  }
  if (lost.length > 0) {
    gains.push({
      tick: state.tick, path: 'dominion', current: dominion.current, target: dominion.target, delta: -lost.length,
      causes: lost.map(id => ({ kind: 'place_lost' as const, placeId: id, placeName: nameOf(id) })),
    });
  }

  const seenAspects = new Set(seen.aspects);
  const newAspects = detail.aspectIds.filter(id => !seenAspects.has(id));
  if (newAspects.length > 0) {
    gains.push({
      tick: state.tick, path: 'apotheosis', current: apotheosis.current, target: apotheosis.target, delta: newAspects.length,
      causes: newAspects.map(id => ({ kind: 'aspect' as const, actorId: id, actorName: nameOf(id) })),
    });
  }
  return gains;
}

/**
 * How close the nearest held mortal's thread is to the Apotheosis: the highest thread tier
 * among living held mortals, out of {@link APOTHEOSIS_THREAD_TIER}. 0 with nobody held.
 */
export const APOTHEOSIS_THREAD_TIER = 4;
export function nearestApotheosisTier(state: Pick<GameState, 'graph' | 'ascendantId'>): { tier: number; mortalId: string | null } {
  let best = { tier: 0, mortalId: null as string | null };
  try {
    for (const e of state.graph.getOutgoingEdges(state.ascendantId, 'thread')) {
      const node = state.graph.getNode(e.target);
      if (node?.type !== 'actor') continue;
      const p = node.properties ?? {};
      if (p.deceased === true || p.status === 'dead' || p.deceasedTick != null) continue;
      const tier = Number(e.properties?.tier ?? 0);
      if (Number.isFinite(tier) && tier > best.tier) best = { tier: Math.min(APOTHEOSIS_THREAD_TIER, tier), mortalId: e.target };
    }
  } catch {
    // Fail-soft: nobody is near.
  }
  return best;
}

/** The first mortal-judged path that has reached its target, in table order; null when none. */
export function completedWinPath(paths: readonly WinPathReading[]): Exclude<WinPathId, 'spheres'> | null {
  if (!WIN_PATHS_ENABLED) return null;
  const hit = paths.find(p => p.progress >= 1 && p.id !== 'spheres');
  return hit ? (hit.id as Exclude<WinPathId, 'spheres'>) : null;
}
