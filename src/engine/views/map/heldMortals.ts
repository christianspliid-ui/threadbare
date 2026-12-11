/**
 * map.heldMortals — the mortals the god holds a thread to, as marks for the map, and
 * where each of them is walking.
 *
 * The map used to ring and name the First alone, and showed nobody's destination: a
 * held mortal slid from hex to hex and the player could not tell where to, or why.
 * This view reads what the engine already keeps on the mortal (`movementState`, and a
 * `relocationIntent` when something leans them somewhere) and says it in map terms:
 *
 * - `journey` — a road being walked now: the hexes still ahead, the place it ends at,
 *   and the story waiting there when the mortal set out for one.
 * - `lean` — a pull toward a place with no road chosen yet (a lean, not a route: see
 *   `relocationIntent.ts`). The mortal may never go.
 *
 * Pure: a graph in, a short list out. The host keeps the previous list while
 * `heldMortalsSignature` is unchanged, so the map redraws only when a mortal's road
 * changes, never because a tick passed.
 *
 * NFP #1: the caps are in `HELD_MORTAL_CONSTANTS`.
 * NFP #4: a mortal with no hex, a queue node with no hex and an unknown story each
 * drop that one part and keep the rest.
 */
import type { HexCoord } from '../../../types';
import type { GraphNode } from '../../../types/graph';
import type { MovementState } from '../../../types/movement';
import type { WorldGraph } from '../../graph';
import { getThreadedAgents } from '../../graphQueries';
import { getFirstId } from '../../meetingEncounter';
import { getChapterTemplateName } from '../../chapterArchive';
import { readStoredRelocationIntent } from '../../relocationIntent';
import { WAYPOINT_LOCATION_ID_PREFIX } from '../../hexMovementPath';
import { hexDistance } from '../../../lib/hexMath';
import { resolveMortalHex, resolvePlaceHex } from './focusTargets';

export const HELD_MORTAL_CONSTANTS = {
  /** The most held mortals marked at once (a game holds three to six). */
  MAX_MORTALS: 8,
  /** The most hexes of a road drawn ahead of a mortal. */
  MAX_ROUTE_HEXES: 40,
  /** What a destination with no name of its own is called. */
  UNNAMED_PLACE: 'open country',
} as const;

export interface MapMortalJourneyVM {
  /** Where the road ends. */
  destHex: HexCoord;
  /** The place's name, or `open country` for a bare stretch of land. */
  destName: string;
  /** The story the mortal set out for, when they set out for one. */
  purpose: string | null;
  /** The stops still ahead, nearest first, ending at `destHex`. Never holds the mortal's own hex. Stops need not be neighbours. */
  route: HexCoord[];
  /** How many hexes of walking are left along `route`. */
  hexesLeft: number;
}

export interface MapMortalLeanVM {
  destHex: HexCoord;
  destName: string;
}

export interface MapHeldMortalVM {
  agentId: string;
  name: string;
  isFirst: boolean;
  /** The mortal's hex whether or not the map draws their portrait (inside a town it does not). */
  hex: HexCoord;
  journey: MapMortalJourneyVM | null;
  lean: MapMortalLeanVM | null;
}

const sameHex = (a: HexCoord, b: HexCoord): boolean => a.col === b.col && a.row === b.row;

function placeName(graph: WorldGraph, placeId: string): string {
  if (placeId.startsWith(WAYPOINT_LOCATION_ID_PREFIX)) return HELD_MORTAL_CONSTANTS.UNNAMED_PLACE;
  const node = graph.getNode(placeId);
  if (!node?.name || node.properties?.locationSubtype === 'wilderness_waypoint') return HELD_MORTAL_CONSTANTS.UNNAMED_PLACE;
  return node.name;
}

function readJourney(graph: WorldGraph, mortal: GraphNode, from: HexCoord): MapMortalJourneyVM | null {
  const state = mortal.properties?.movementState as MovementState | undefined;
  if (!state || !Array.isArray(state.movementQueue) || state.movementQueue.length === 0) return null;
  const destHex = resolvePlaceHex(graph, state.destinationId);
  if (!destHex) return null;

  const route: HexCoord[] = [];
  const push = (hex: HexCoord | null | undefined) => {
    if (!hex || route.length >= HELD_MORTAL_CONSTANTS.MAX_ROUTE_HEXES) return;
    const prev = route.length > 0 ? route[route.length - 1] : from;
    if (!sameHex(prev, hex)) route.push({ col: hex.col, row: hex.row });
  };
  for (const hex of state.roadHexQueue ?? []) push(hex);
  for (const nodeId of state.movementQueue) push(resolvePlaceHex(graph, nodeId));
  push(destHex);
  if (route.length === 0) return null;

  let hexesLeft = 0;
  let at = from;
  for (const stop of route) {
    hexesLeft += hexDistance(at, stop);
    at = stop;
  }

  return {
    destHex,
    hexesLeft,
    destName: placeName(graph, state.destinationId),
    purpose: state.targetEncounterId ? getChapterTemplateName(state.targetEncounterId) : null,
    route,
  };
}

function readLean(graph: WorldGraph, mortal: GraphNode, from: HexCoord, tick: number): MapMortalLeanVM | null {
  const intent = readStoredRelocationIntent(mortal);
  if (!intent || intent.expiresAtTick < tick) return null;
  const destHex = { col: intent.destinationHex.col, row: intent.destinationHex.row };
  if (sameHex(destHex, from)) return null;
  const destName = intent.destinationNodeId ? placeName(graph, intent.destinationNodeId) : HELD_MORTAL_CONSTANTS.UNNAMED_PLACE;
  return { destHex, destName };
}

/** The held mortals, the First first, then by name. */
export function buildHeldMortals(graph: WorldGraph, ascendantId: string | null | undefined, tick: number): MapHeldMortalVM[] {
  if (!ascendantId) return [];
  const firstId = getFirstId(graph, ascendantId);
  const out: MapHeldMortalVM[] = [];
  for (const node of getThreadedAgents(graph, ascendantId)) {
    if (node.type !== 'actor' || node.properties?.actorType !== 'individual') continue;
    if (node.properties?.deceased === true) continue;
    const hex = resolveMortalHex(graph, node.id);
    if (!hex) continue;
    const journey = readJourney(graph, node, hex);
    out.push({
      agentId: node.id,
      name: node.name,
      isFirst: node.id === firstId,
      hex,
      journey,
      lean: journey ? null : readLean(graph, node, hex, tick),
    });
  }
  out.sort((a, b) => Number(b.isFirst) - Number(a.isFirst) || a.name.localeCompare(b.name) || a.agentId.localeCompare(b.agentId));
  return out.slice(0, HELD_MORTAL_CONSTANTS.MAX_MORTALS);
}

/** Changes exactly when something the map draws for the held mortals changes. */
export function heldMortalsSignature(mortals: readonly MapHeldMortalVM[]): string {
  return mortals.map(m => {
    const road = m.journey
      ? `>${m.journey.destName}|${m.journey.purpose ?? ''}|${m.journey.hexesLeft}|${m.journey.route.map(h => `${h.col},${h.row}`).join(';')}`
      : m.lean ? `~${m.lean.destName}|${m.lean.destHex.col},${m.lean.destHex.row}` : '';
    return `${m.agentId}|${m.name}|${m.isFirst ? 1 : 0}|${m.hex.col},${m.hex.row}|${road}`;
  }).join('\n');
}

/** What stands under a held mortal's name on the map, or null when they are going nowhere. */
export function heldMortalCaption(mortal: Pick<MapHeldMortalVM, 'journey' | 'lean'>): string | null {
  if (mortal.journey) {
    const left = mortal.journey.hexesLeft;
    return `to ${mortal.journey.destName} · ${left} ${left === 1 ? 'hex' : 'hexes'}`;
  }
  if (mortal.lean) return `drawn toward ${mortal.lean.destName}`;
  return null;
}
