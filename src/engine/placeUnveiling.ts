/**
 * Which of a town's Places the player is shown, and the walk that finds more (2026-12-17).
 *
 * Every Place stays in the world graph; this only decides what the town's page lists.
 * A Place shows when the game needs it (a deed aims at it, someone is there, something
 * happened there, the town built it, a relic lies there, the god holds a thread to it), when
 * it is a hook (a condition on it, a tavern), or once the god has explored the town and
 * found it. The needed reasons are read live; only "explored" is kept, on the node
 * (`unveiled: 'explored'`), so a found Place stays found. Words and knobs:
 * `src/data/place-unveiling-content.ts`.
 */
import type { GraphNode } from '../types/graph';
import type { GameState } from '../types/gameState';
import type { WorldGraph } from './graph';
import { getAvatarHexPosition } from './visibility';
import { TAVERN_SUBLOCATION_TYPE_ID } from './sublocation';
import {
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
  if (p.unveiled === 'explored') return 'explored';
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
  return findablePlaces(graph, townId).filter(n => placeUnveilReason(graph, state, n) === null).length;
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
  if (!presenceInTown(graph, state.ascendantId, town)) {
    return { ok: false, message: EXPLORE_WORDS.notHere.replace('{town}', name), found: [] };
  }
  const veiled = findablePlaces(graph, townId)
    .filter(n => placeUnveilReason(graph, state, n) === null)
    .sort((a, b) => walkOrder(state.seed, a.id) - walkOrder(state.seed, b.id) || a.id.localeCompare(b.id));
  if (veiled.length === 0) return { ok: false, message: EXPLORE_WORDS.none.replace('{town}', name), found: [] };
  const found = veiled.slice(0, PLACES_PER_EXPLORE);
  for (const n of found) {
    n.properties.unveiled = 'explored';
    n.properties.unveiledAtTick = state.tick ?? 0;
  }
  const suffix = ` (${name})`;
  const names = found.map(n => (n.name.endsWith(suffix) ? n.name.slice(0, -suffix.length) : n.name));
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  return { ok: true, message: EXPLORE_WORDS.found.replace('{town}', name).replace('{names}', list), found: found.map(n => n.id) };
}
