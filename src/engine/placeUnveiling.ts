/**
 * Which of a town's Places the player is shown, and the walk that finds more (2026-12-17).
 *
 * Every Place stays in the world graph; this only decides what the town's page lists.
 * A Place shows when the game needs it (a deed aims at it, someone is there, something
 * happened there, the town built it, a relic lies there, the god holds a thread to it), when
 * it is a hook (a condition on it, a tavern), or once the god has explored the town and
 * found it. The needed reasons are read live; only "explored" is kept, on the node
 * (`unveiled: 'explored'`), so a found Place stays found. A walk takes a day
 * (`EXPLORE_TICKS`) and holds the god there: moving off loses it (`abandonTownWalk`). Words and knobs:
 * `src/data/place-unveiling-content.ts`.
 */
import type { GraphNode } from '../types/graph';
import type { GameState } from '../types/gameState';
import type { WorldGraph } from './graph';
import { getAvatarHexPosition } from './visibility';
import { TAVERN_SUBLOCATION_TYPE_ID } from './sublocation';
import {
  EXPLORE_TICKS,
  EXPLORE_WORDS,
  PLACES_PER_EXPLORE,
  PLACE_UNVEILING_ON,
  type UnveilReason,
} from '../data/place-unveiling-content';

type UnveilState = Pick<GameState, 'ascendantId' | 'seed'> & Partial<Pick<GameState, 'unifiedActions' | 'tick'>>;

/** Why this Place is shown, or null while it is still unfound. */
export function placeUnveilReason(graph: WorldGraph, state: Partial<UnveilState> | null, place: GraphNode): UnveilReason | null {
  if (!PLACE_UNVEILING_ON) return 'explored';
  const p = place.properties;
  // A walk's finds show when its day is out (`EXPLORE_TICKS`).
  if (p.unveiled === 'explored' && (typeof p.unveilAtTick !== 'number' || p.unveilAtTick <= (state?.tick ?? 0))) return 'explored';
  if (state?.unifiedActions?.some(a => !a.resolved && a.targetId === place.id)) return 'action';
  if (graph.getIncomingEdges(place.id, 'located_at').length > 0) return 'people';
  if (graph.getIncomingEdges(place.id, 'occurred_at').length > 0) return 'story';
  if (p.isBuilding === true) return 'built';
  if (graph.getIncomingEdges(place.id, 'lies_at').length > 0) return 'relic';
  if (graph.getIncomingEdges(place.id, 'thread').length > 0) return 'thread';
  if (p.sublocationTypeId === TAVERN_SUBLOCATION_TYPE_ID || graph.getOutgoingEdges(place.id, 'has_trait').length > 0) return 'hook';
  return null;
}

/** A town's Places that can be found at all: not secret, not undiscovered. */
function findablePlaces(graph: WorldGraph, townId: string): GraphNode[] {
  return graph.getOutgoingEdges(townId, 'contains')
    .map(e => graph.getNode(e.target))
    .filter((n): n is GraphNode => !!n && n.type === 'location' && n.properties.hidden !== true && n.properties.discovered !== false);
}

/** How many of the town's Places are still unfound. */
export function veiledPlaceCount(graph: WorldGraph, state: Partial<UnveilState> | null, townId: string): number {
  return findablePlaces(graph, townId).filter(n => n.properties.unveiled !== 'explored' && placeUnveilReason(graph, state, n) === null).length;
}

/** The god's walk under way, kept on the avatar while its day runs. */
export interface TownWalk {
  townId: string;
  untilTick: number;
  placeIds: string[];
}

function avatarOf(graph: WorldGraph, ascendantId: string): GraphNode | undefined {
  const e = graph.getIncomingEdges(ascendantId, 'avatar_of')[0];
  return e ? graph.getNode(e.source) : undefined;
}

/** The walk under way through this town, or null. */
export function townWalk(graph: WorldGraph, state: Partial<UnveilState> | null, townId?: string): TownWalk | null {
  if (!state?.ascendantId) return null;
  const w = avatarOf(graph, state.ascendantId)?.properties.townWalk as TownWalk | undefined;
  if (!w || w.untilTick <= (state.tick ?? 0)) return null;
  return townId && w.townId !== townId ? null : w;
}

/**
 * The god moves off before the day is out: the walk is lost, and what it would have found
 * goes back to unfound. Called when the god's presence sets out (`moveAvatarToHex`).
 */
export function abandonTownWalk(graph: WorldGraph, avatarId: string, tick: number): void {
  const avatar = graph.getNode(avatarId);
  const w = avatar?.properties.townWalk as TownWalk | undefined;
  if (!avatar || !w) return;
  if (w.untilTick > tick) {
    for (const id of w.placeIds) {
      const n = graph.getNode(id);
      if (n && n.properties.unveilAtTick === w.untilTick) {
        delete n.properties.unveiled;
        delete n.properties.unveilAtTick;
      }
    }
  }
  delete avatar.properties.townWalk;
}

/** Whether the god's presence stands on the town's hex. */
export function presenceInTown(graph: WorldGraph, ascendantId: string, town: GraphNode): boolean {
  const at = getAvatarHexPosition(graph, ascendantId);
  return !!at && at.col === town.properties.hexCol && at.row === town.properties.hexRow;
}

/** A stable order for the walk: the same world finds the same Places first. */
function walkOrder(seed: number, id: string): number {
  let h = seed | 0;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return h >>> 0;
}

export interface ExploreResult {
  ok: boolean;
  message: string;
  found: string[];
}

/**
 * The god walks the town: up to `PLACES_PER_EXPLORE` unfound Places are found and kept.
 * Needs the god's presence in the town. Mutates the graph in place; the caller touches the
 * world so views rebuild.
 */
export function exploreTown(graph: WorldGraph, state: UnveilState, townId: string): ExploreResult {
  const town = graph.getNode(townId);
  if (!town) return { ok: false, message: '', found: [] };
  const name = town.name;
  const avatar = avatarOf(graph, state.ascendantId);
  const moving = ((avatar?.properties.movementState as { movementQueue?: unknown[] } | undefined)?.movementQueue?.length ?? 0) > 0;
  if (!avatar || !presenceInTown(graph, state.ascendantId, town) || moving) {
    return { ok: false, message: EXPLORE_WORDS.notHere.replace('{town}', name), found: [] };
  }
  const under = townWalk(graph, state);
  if (under) {
    const where = graph.getNode(under.townId)?.name ?? name;
    return { ok: false, message: EXPLORE_WORDS.busy.replace('{town}', where), found: [] };
  }
  const tick = state.tick ?? 0;
  const veiled = findablePlaces(graph, townId)
    .filter(n => n.properties.unveiled !== 'explored' && placeUnveilReason(graph, state, n) === null)
    .sort((a, b) => walkOrder(state.seed, a.id) - walkOrder(state.seed, b.id) || a.id.localeCompare(b.id));
  if (veiled.length === 0) return { ok: false, message: EXPLORE_WORDS.none.replace('{town}', name), found: [] };
  const found = veiled.slice(0, PLACES_PER_EXPLORE);
  const untilTick = tick + EXPLORE_TICKS;
  for (const n of found) {
    n.properties.unveiled = 'explored';
    n.properties.unveilAtTick = untilTick;
  }
  avatar.properties.townWalk = { townId, untilTick, placeIds: found.map(n => n.id) } satisfies TownWalk;
  return { ok: true, message: EXPLORE_WORDS.setOut.replace('{town}', name), found: found.map(n => n.id) };
}
