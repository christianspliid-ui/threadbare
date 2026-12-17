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
 * - {@link GODS_CIRCLE_RADIUS_BY_RUNG}: the circle grows with the god's rungs, so a
 *   young god stands over one mortal and a god at its peak covers a region.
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

/** The circle's radius in hexes for this rung. */
export function godsCircleRadiusForRung(rung: number): number {
  const table = GODS_CIRCLE_RADIUS_BY_RUNG;
  const i = Number.isFinite(rung) ? Math.max(0, Math.min(table.length - 1, Math.floor(rung))) : 0;
  return table[i] ?? 0;
}

/** The circle's radius in hexes for this game's god. */
export function godsCircleRadius(state: CircleState): number {
  return godsCircleRadiusForRung(state.godProgression?.rung ?? 0);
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

/** The mark above a scene's hand: a ringed dot, lit when the mortal is inside. */
export const GODS_CIRCLE_MARK = '◎';

/** The one name for the concept (word list: Circle of influence). */
export const GODS_CIRCLE_NAME = 'Circle of influence';

/** The mark's hover: the word for the concept lives here, not on the screen. */
export function godsCircleTooltip(reading: GodsCircleReading, actorName: string): string {
  const gain = `Your priced cards move the odds ${CIRCLE_HAND_SCALE} times as far`;
  if (reading.inside) return `${actorName} stands inside it. ${gain}.`;
  const hexes = reading.hexesOutside === 1 ? '1 hex' : `${reading.hexesOutside} hexes`;
  return `${actorName} stands ${hexes} outside it. ${gain} for a mortal inside: move your presence closer before the next step.`;
}
