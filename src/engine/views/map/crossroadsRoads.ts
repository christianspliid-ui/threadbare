/**
 * map.crossroadsRoads — a held mortal's next roads, placed on the map.
 *
 * The Crossroads (`crossroads.ts`) is the god's one way to steer a mortal: the mortal
 * weighs up to three roads and a lean, paid in essence, tips one of them. Until now it
 * lived only at the bottom of the mortal's page, so a player watching the map could not
 * see where those roads lead or use the lever from there.
 *
 * This view takes the row exactly as the page builds it (`buildCrossroadsSection`: the
 * same names, forecasts, prices and refusals, Law 18) and adds what the map needs: each
 * road's hex and how far it is from the mortal.
 *
 * Pure: state in, a small model out. Null when the reading is closed to the god or the
 * mortal weighs nothing (Law 25).
 *
 * NFP #4: a road whose target has no hex still reads in the panel; it gets no mark.
 */
import type { HexCoord } from '../../../types';
import type { CardsActStrip, CardTile } from '../../../types/detailPage';
import type { GameState } from '../../../types/gameState';
import type { SimulationRuntime } from '../../simulationRuntime';
import { hexDistance } from '../../../lib/hexMath';
import { buildCrossroadsSection } from '../subjects/crossroadsRow';
import { resolveMortalHex, resolvePlaceHex } from './focusTargets';
import { godsCircleRoadTooltip, readGodsCircleAtHex } from '../../godsCircle';
import { heldGroundAtHex, heldGroundRoadTooltip } from '../../heldGround';

export interface MapCrossroadsRoadVM {
  /** 0-based position in the reading: the first road is the one the mortal favours. */
  rank: number;
  /** The row's own tile: name, kind word, line, offers, whether the held lean rests on it. */
  tile: CardTile;
  /** Where the road leads on the map, or null when its target has no place on it. */
  hex: HexCoord | null;
  placeName: string | null;
  /** Hexes from the mortal to `hex`; 0 = where they stand; null with no hex. */
  hexesAway: number | null;
  /** Whether the road ends inside the god's circle of influence, with its hover; null with no hex or no circle. */
  circle: { inside: boolean; tooltip: string } | null;
  /** The hover when the road ends on held ground; null when it does not. */
  heldGround: { tooltip: string } | null;
}

export interface MapCrossroadsVM {
  agentId: string;
  agentName: string;
  /** "Next, Kael weighs". */
  heading: string;
  mortalHex: HexCoord | null;
  act: CardsActStrip;
  roads: MapCrossroadsRoadVM[];
}

/** The hex a node stands on: a place's own hex, or the hex of whoever or whatever it is. */
function targetHex(state: GameState, targetId: string): HexCoord | null {
  const node = state.graph.getNode(targetId);
  if (!node) return null;
  return node.type === 'location' ? resolvePlaceHex(state.graph, targetId) : resolveMortalHex(state.graph, targetId);
}

export function buildMapCrossroads(
  state: GameState,
  agentId: string | null | undefined,
  runtime?: SimulationRuntime | null,
): MapCrossroadsVM | null {
  if (!agentId) return null;
  let section;
  try {
    section = buildCrossroadsSection(state, agentId, runtime);
  } catch {
    return null; // NFP #4
  }
  if (!section?.act || section.tiles.length === 0) return null;
  const mortalHex = resolveMortalHex(state.graph, agentId);
  const roads = section.tiles.map((tile, rank): MapCrossroadsRoadVM => {
    const ref = tile.byLine?.ref;
    const hex = ref ? targetHex(state, ref.id) : null;
    const circleAt = readGodsCircleAtHex(state, hex);
    const groundAt = heldGroundAtHex(state.graph, state.ascendantId, hex);
    return {
      rank,
      tile,
      hex,
      placeName: tile.byLine?.name || null,
      hexesAway: hex && mortalHex ? hexDistance(mortalHex, hex) : null,
      circle: circleAt ? { inside: circleAt.inside, tooltip: godsCircleRoadTooltip(circleAt) } : null,
      heldGround: groundAt ? { tooltip: heldGroundRoadTooltip(groundAt) } : null,
    };
  });
  return {
    agentId,
    agentName: state.graph.getNode(agentId)?.name ?? '',
    heading: section.label ?? '',
    mortalHex,
    act: section.act,
    roads,
  };
}

/** How far a road is, in the panel's words: "here", "1 hex away", "4 hexes away"; null when unplaced. */
export function roadDistanceWords(hexesAway: number | null): string | null {
  if (hexesAway === null) return null;
  if (hexesAway === 0) return 'here';
  return `${hexesAway} ${hexesAway === 1 ? 'hex' : 'hexes'} away`;
}

/** Changes exactly when something the map draws for the reading changes. */
export function mapCrossroadsSignature(vm: MapCrossroadsVM | null): string {
  if (!vm) return '';
  const roads = vm.roads.map(r => {
    const offers = (r.tile.offers ?? []).map(o => `${o.direction}:${o.cost}:${o.desc}:${o.blockedReason ?? ''}`).join(',');
    return `${r.tile.title}|${r.tile.lines?.[0] ?? ''}|${r.hex ? `${r.hex.col},${r.hex.row}` : ''}|${r.hexesAway ?? ''}|${r.circle ? (r.circle.inside ? 'in' : r.circle.tooltip) : ''}|${r.heldGround?.tooltip ?? ''}|${r.tile.marked ? 1 : 0}|${r.tile.heldWeight?.desc ?? ''}|${offers}`;
  }).join('\n');
  const mortal = vm.mortalHex ? `${vm.mortalHex.col},${vm.mortalHex.row}` : '';
  return `${vm.agentId}|${vm.heading}|${mortal}|${vm.act.held?.line ?? ''}|${(vm.act.intro ?? []).map(p => (typeof p === 'string' ? p : p.text)).join('')}\n${roads}`;
}
