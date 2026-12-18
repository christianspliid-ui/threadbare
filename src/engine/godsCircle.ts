/**
 * The god's circle of influence: the hexes around the god's presence where its hand
 * is strongest.
 *
 * Christian, 2026-12-17: "the gods movement around the board allows them to perceive
 * and influence within their sphere of influence". Before this, where the presence
 * stood changed nothing for a held mortal: a thread reaches from anywhere, so position
 * was never a trade (five played games and a read of the code, same day).
 *
 * First slice of the god's loop (go, perceive, act, hold, grow):
 *
 * - {@link GODS_CIRCLE_RADIUS_BY_RUNG}: the widest the circle may be at each of the
 *   god's rungs, so a young god stands over one mortal and a god at its peak can cover
 *   a region.
 * - {@link GODS_CIRCLE_PLACES_FOR_RADIUS}: the places held for the god fill the circle
 *   up to that ceiling (`readCircleGrowth`), so holding ground is how a god grows.
 * - {@link CIRCLE_HAND_SCALE}: a card played for a mortal who stands inside the circle
 *   moves the odds further. Read by the roll (`unifiedActionResolution`) and by the hand
 *   the player sees (`buildNudgePhaseModel`), so the odds shown stay the odds rolled.
 *
 * A thread still reaches its mortal from anywhere; the circle only decides how hard
 * the hand lands. Pure, no PRNG, fail-soft: anything unreadable is "outside".
 */

import type { WorldGraph } from './graph';
import type { GameState } from '../types/gameState';
import type { HexCoord } from '../types';
import { hexDistance } from '../lib/hexMath';
import { hexOfActor } from './warAims/context';
import { heldPlaces } from './heldGround';
import { resolveToParentLocation } from './sublocationShape';

/** Master switch. `false` restores a hand that lands the same everywhere. */
export const GODS_CIRCLE_ENABLED: boolean = true;

/**
 * Hexes from the presence the circle reaches, by the god's rung (0 = before the
 * opening spine ends, 4 = the last rung). A rung past the table reads its last entry.
 * @range 0–8 each
 */
export const GODS_CIRCLE_RADIUS_BY_RUNG: readonly number[] = [1, 1, 2, 3, 4];

/**
 * Multiplier on a priced card's odds shift when the mortal stands inside the circle.
 * 1 = no effect. Stacks on `CARD_ODDS_SCALE` (godsHandWeight.ts).
 * @range 1–2
 */
export const CIRCLE_HAND_SCALE: number = 1.5;

type CircleState = Pick<GameState, 'graph' | 'ascendantId'> & { godProgression?: { rung?: number } | null };

/** The god's presence on the map: the node that is `avatar_of` the ascendant. */
export function presenceIdOf(graph: WorldGraph, ascendantId: string): string | null {
  try {
    return graph.getIncomingEdges(ascendantId, 'avatar_of')[0]?.source ?? null;
  } catch {
    return null;
  }
}

/** The hex the presence stands on; null when there is no presence or it has no place. */
export function presenceHex(graph: WorldGraph, ascendantId: string): HexCoord | null {
  const id = presenceIdOf(graph, ascendantId);
  if (!id) return null;
  try {
    return hexOfActor(graph, id);
  } catch {
    return null;
  }
}

/**
 * Whether the presence comes to stand where the First is at the bond.
 *
 * From the front door the presence woke at the Sacred Grove, often many hexes from the
 * First, so her first stories fell outside the circle and the player met the circle as
 * something they were already missing. Standing beside her at the bond makes the first
 * stories happen inside it; walking away is then the player's own trade. `false` leaves
 * the presence where it woke.
 */
export const PRESENCE_STARTS_BESIDE_FIRST = true;

/**
 * Stand the presence at the location a mortal is in. Returns whether it moved.
 * A presence already walking somewhere is left alone. Never throws.
 */
export function standPresenceBeside(graph: WorldGraph, ascendantId: string, actorId: string): boolean {
  if (!PRESENCE_STARTS_BESIDE_FIRST) return false;
  try {
    const presenceId = presenceIdOf(graph, ascendantId);
    if (!presenceId) return false;
    if (graph.getNode(presenceId)?.properties?.movementState) return false;
    const at = graph.getNode(graph.getOutgoingEdges(actorId, 'located_at')[0]?.target ?? '');
    const location = resolveToParentLocation(graph, at);
    if (!location || location.properties?.hexCol == null || location.properties?.hexRow == null) return false;
    const current = graph.getOutgoingEdges(presenceId, 'located_at');
    if (current.length === 1 && current[0].target === location.id) return false;
    for (const edge of current) graph.removeEdge(edge.id);
    graph.addEdge({
      id: `${presenceId}_located_at_${location.id}`,
      source: presenceId,
      target: location.id,
      type: 'located_at',
      properties: {},
    });
    return true;
  } catch {
    return false;
  }
}

/** The circle's radius in hexes for this rung. */
export function godsCircleRadiusForRung(rung: number): number {
  const table = GODS_CIRCLE_RADIUS_BY_RUNG;
  const i = Number.isFinite(rung) ? Math.max(0, Math.min(table.length - 1, Math.floor(rung))) : 0;
  return table[i] ?? 0;
}

/**
 * Whether the places held for the god fill the circle up to the season's ceiling.
 *
 * Christian, 2026-12-18, chose "Both" over "Places you hold" and "The seasons, as now":
 * each season sets a ceiling for the circle and held places fill it up to that ceiling,
 * so a god who holds nothing stays small. `false` restores a circle that is always as
 * wide as its rung allows.
 */
export const CIRCLE_GROWS_BY_HELD_PLACES: boolean = true;

/**
 * Places that must be held for the god (`heldPlaces`: the god's own and its mortals')
 * before the circle reaches each radius; index = radius in hexes. Radius 1 is free.
 * Readings 2026-12-18, four held mortals, a full age: 12 places on seed 42, 5 on seed 99;
 * a god alone starts with 1 (its seat).
 * @range 0–30 each, never falling
 */
export const GODS_CIRCLE_PLACES_FOR_RADIUS: readonly number[] = [0, 0, 2, 5, 9];

/** The widest radius this many held places can fill, before the season's ceiling. */
export function godsCircleRadiusForPlaces(placesHeld: number): number {
  const held = Number.isFinite(placesHeld) ? placesHeld : 0;
  let radius = 0;
  GODS_CIRCLE_PLACES_FOR_RADIUS.forEach((needed, r) => { if (held >= needed) radius = Math.max(radius, r); });
  return radius;
}

/** Why the circle is the size it is, for the hover and the readings. */
export interface CircleGrowthReading {
  /** The circle's radius in hexes now. */
  readonly radius: number;
  /** The widest the god's rung allows. */
  readonly ceiling: number;
  /** Places held for the god. */
  readonly placesHeld: number;
  /** More places to hold before the circle widens; null at the ceiling (or when held places do not count). */
  readonly placesToNext: number | null;
}

/** The circle's size and what would widen it. Unreadable holdings count as none. */
export function readCircleGrowth(state: CircleState): CircleGrowthReading {
  const ceiling = godsCircleRadiusForRung(state.godProgression?.rung ?? 0);
  if (!CIRCLE_GROWS_BY_HELD_PLACES) return { radius: ceiling, ceiling, placesHeld: 0, placesToNext: null };
  let placesHeld = 0;
  try {
    placesHeld = heldPlaces(state.graph, state.ascendantId).length;
  } catch {
    placesHeld = 0;
  }
  const radius = Math.min(ceiling, godsCircleRadiusForPlaces(placesHeld));
  const next = radius < ceiling ? GODS_CIRCLE_PLACES_FOR_RADIUS[radius + 1] : undefined;
  return { radius, ceiling, placesHeld, placesToNext: next === undefined ? null : Math.max(1, next - placesHeld) };
}

/** The circle's radius in hexes for this game's god: what its held places fill, up to its rung's ceiling. */
export function godsCircleRadius(state: CircleState): number {
  return readCircleGrowth(state).radius;
}

/** Does this actor stand inside the god's circle? Unreadable → false. */
export function standsInGodsCircle(state: CircleState | null | undefined, actorId: string): boolean {
  if (!GODS_CIRCLE_ENABLED || !state?.graph || !state.ascendantId) return false;
  try {
    const centre = presenceHex(state.graph, state.ascendantId);
    const at = hexOfActor(state.graph, actorId);
    if (!centre || !at) return false;
    return hexDistance(centre, at) <= godsCircleRadius(state);
  } catch {
    return false;
  }
}

/** The scale the god's cards gain for this actor: {@link CIRCLE_HAND_SCALE} inside the circle, else 1. */
export function circleHandScaleFor(state: CircleState | null | undefined, actorId: string): number {
  return standsInGodsCircle(state, actorId) ? CIRCLE_HAND_SCALE : 1;
}

/** How the circle stands to a mortal's scene, for the mark above the hand. */
export interface GodsCircleReading {
  inside: boolean;
  /** Hexes the mortal stands beyond the circle's edge; 0 inside. */
  hexesOutside: number;
}

/** Where this actor stands to the circle; null when there is no circle to read. */
export function readGodsCircle(state: CircleState | null | undefined, actorId: string): GodsCircleReading | null {
  if (!GODS_CIRCLE_ENABLED || CIRCLE_HAND_SCALE === 1 || !state?.graph || !state.ascendantId) return null;
  try {
    const centre = presenceHex(state.graph, state.ascendantId);
    const at = hexOfActor(state.graph, actorId);
    if (!centre || !at) return null;
    const beyond = hexDistance(centre, at) - godsCircleRadius(state);
    return { inside: beyond <= 0, hexesOutside: Math.max(0, beyond) };
  } catch {
    return null;
  }
}

/** Where a hex stands to the circle (a road's end, before the mortal is there); null when there is no circle to read. */
export function readGodsCircleAtHex(state: CircleState | null | undefined, hex: HexCoord | null | undefined): GodsCircleReading | null {
  if (!GODS_CIRCLE_ENABLED || CIRCLE_HAND_SCALE === 1 || !state?.graph || !state.ascendantId || !hex) return null;
  try {
    const centre = presenceHex(state.graph, state.ascendantId);
    if (!centre) return null;
    const beyond = hexDistance(centre, hex) - godsCircleRadius(state);
    return { inside: beyond <= 0, hexesOutside: Math.max(0, beyond) };
  } catch {
    return null;
  }
}

/** A road's hover: whether the god's hand will be strong where the road leads. */
export function godsCircleRoadTooltip(reading: GodsCircleReading): string {
  if (reading.inside) return `This road ends inside it. Your priced cards will move the odds ${CIRCLE_HAND_SCALE} times as far there.`;
  const hexes = reading.hexesOutside === 1 ? '1 hex' : `${reading.hexesOutside} hexes`;
  return `This road ends ${hexes} outside it. Move your presence there first and your priced cards move the odds ${CIRCLE_HAND_SCALE} times as far.`;
}

/** The mark above a scene's hand: a ringed dot, lit when the mortal is inside. */
export const GODS_CIRCLE_MARK = '◎';

/** The one name for the concept (word list: Circle of influence). */
export const GODS_CIRCLE_NAME = 'Circle of influence';

/** The mark's hover: the word for the concept lives here, not on the screen. */
export function godsCircleTooltip(reading: GodsCircleReading, actorName: string, growth?: CircleGrowthReading | null): string {
  const gain = `Your priced cards move the odds ${CIRCLE_HAND_SCALE} times as far`;
  const size = growth ? ` ${circleGrowthLine(growth)}` : '';
  if (reading.inside) return `${actorName} stands inside it. ${gain}.${size}`;
  const hexes = reading.hexesOutside === 1 ? '1 hex' : `${reading.hexesOutside} hexes`;
  return `${actorName} stands ${hexes} outside it. ${gain} for a mortal inside: move your presence closer before the next step.${size}`;
}

/** One sentence on what would widen the circle. */
export function circleGrowthLine(growth: CircleGrowthReading): string {
  const reach = growth.radius === 1 ? '1 hex' : `${growth.radius} hexes`;
  if (growth.placesToNext === null) return `It reaches ${reach}, as far as this season allows.`;
  const more = growth.placesToNext === 1 ? '1 more place' : `${growth.placesToNext} more places`;
  return `It reaches ${reach}. Hold ${more} to widen it.`;
}
