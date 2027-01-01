/**
 * Held ground: a place the god or one of its mortals holds supports a held mortal
 * whose story happens there.
 *
 * Christian, 2026-12-17: the god's loop is also "taking control of and 'building up'
 * economy, power and resources on the board to support your agents". Before this a
 * held place fed the Dominion count and paid its keeper a tithe, and did nothing for
 * the stories. Second slice of the god's loop (go, perceive, act, **hold**, grow).
 *
 * - A place is held when the god `controls` it (an essence source) or a mortal on the
 *   god's thread `owns` or `controls` it. The same edges Dominion counts
 *   (`winPaths.ts`), locations only.
 * - {@link HELD_GROUND_EASE}: a held mortal's story step within
 *   {@link HELD_GROUND_REACH} hexes of a held place is easier. It is taken off
 *   `HELD_STORY_DIFFICULTY_RISE` inside `heldStoryDifficultyRise`, which the roll and
 *   the forecast both read, so the odds shown stay the odds rolled.
 *
 * Pure, no PRNG, fail-soft: anything unreadable is "not on held ground".
 */

import type { WorldGraph } from './graph';
import type { HexCoord } from '../types';
import { hexDistance } from '../lib/hexMath';
import { hexOfActor } from './warAims/context';
import { resolveLocationToHex } from './encounterAwareness';
import { getThreadTo } from './graphQueries';

/** Master switch. `false` restores stories that are as hard everywhere. */
export const HELD_GROUND_ENABLED: boolean = true;

/**
 * Hexes from a held place within which a story counts as on held ground. 0 = only
 * the place's own hex.
 * @range 0–3
 */
export const HELD_GROUND_REACH: number = 1;

/**
 * Difficulty taken off a held mortal's story step on held ground. Never more than
 * the rise the step carries (`HELD_STORY_DIFFICULTY_RISE`, 0.25): held ground makes
 * a held story less hard, never easier than an unheld mortal's. 0.2 since 2027-01-01 (0.1
 * before, when a held place turned a step once an age); set together with the season row.
 * @range 0–0.25
 */
export const HELD_GROUND_EASE: number = 0.2;

/** Edge types by which a place is held (the ones Dominion counts). */
const HOLD_EDGES: ReadonlySet<string> = new Set(['owns', 'controls']);

/** One place held for the god. */
export interface HeldPlace {
  readonly placeId: string;
  readonly placeName: string;
  /** The god, or the mortal on its thread who keeps the place. */
  readonly keeperId: string;
  readonly hex: HexCoord;
}

/** Every location the god or a mortal on its thread holds, in graph order; one entry per place. */
export function heldPlaces(graph: WorldGraph, ascendantId: string): HeldPlace[] {
  const out: HeldPlace[] = [];
  try {
    const keepers = [ascendantId, ...graph.getOutgoingEdges(ascendantId, 'thread').map(e => e.target)];
    const seen = new Set<string>();
    for (const keeperId of keepers) {
      for (const e of graph.getOutgoingEdges(keeperId)) {
        if (!HOLD_EDGES.has(e.type) || seen.has(e.target)) continue;
        const place = graph.getNode(e.target);
        if (!place || place.type !== 'location') continue;
        const hex = resolveLocationToHex(graph, place.id);
        if (!hex) continue;
        seen.add(place.id);
        out.push({ placeId: place.id, placeName: place.name ?? 'a held place', keeperId, hex });
      }
    }
  } catch {
    // NFP #4 — what was read so far stands.
  }
  return out;
}

/** How held ground stands to a mortal's scene. */
export interface HeldGroundReading {
  /** Within reach of a held place. */
  readonly on: boolean;
  /** The nearest held place. */
  readonly place: HeldPlace;
  /** Hexes from the mortal to that place. */
  readonly distance: number;
}

/**
 * The nearest held place to this actor (ties break on the place id); null when the
 * god holds nothing, or the actor has no place on the map.
 */
export function readHeldGround(graph: WorldGraph, ascendantId: string, actorId: string): HeldGroundReading | null {
  if (!HELD_GROUND_ENABLED || HELD_GROUND_EASE === 0) return null;
  try {
    const at = hexOfActor(graph, actorId);
    if (!at) return null;
    let best: HeldGroundReading | null = null;
    for (const place of heldPlaces(graph, ascendantId)) {
      const distance = hexDistance(at, place.hex);
      if (!best || distance < best.distance || (distance === best.distance && place.placeId < best.place.placeId)) {
        best = { on: distance <= HELD_GROUND_REACH, place, distance };
      }
    }
    return best;
  } catch {
    return null;
  }
}

/** The held place a hex is within reach of (nearest first, ties on the place id); null when it is not on held ground. */
export function heldGroundAtHex(graph: WorldGraph, ascendantId: string, hex: HexCoord | null | undefined): HeldPlace | null {
  if (!HELD_GROUND_ENABLED || HELD_GROUND_EASE === 0 || !hex) return null;
  try {
    let best: { place: HeldPlace; distance: number } | null = null;
    for (const place of heldPlaces(graph, ascendantId)) {
      const distance = hexDistance(hex, place.hex);
      if (distance > HELD_GROUND_REACH) continue;
      if (!best || distance < best.distance || (distance === best.distance && place.placeId < best.place.placeId)) best = { place, distance };
    }
    return best?.place ?? null;
  } catch {
    return null;
  }
}

/**
 * A step that held only because of held ground says so, with the place's name, in the step's
 * result (agent round 21: nothing done on the map was ever felt in a story).
 */
export const GROUND_SAYS_WHEN_IT_HELD: boolean = true;
export const GROUND_HELD_LINE = 'Your hold on {place} turned this. On ground that was not yours it was lost.';

/** A road's hover: the road ends on held ground. */
export function heldGroundRoadTooltip(place: HeldPlace): string {
  return `This road ends on held ground, by ${place.placeName}. Story steps are easier there.`;
}

/** The god whose thread holds this actor; null when unheld. */
function threadHolderOf(graph: WorldGraph, actorId: string): string | null {
  try {
    return getThreadTo(graph, actorId)?.source ?? null;
  } catch {
    return null;
  }
}

/** The difficulty held ground takes off this actor's held story step: {@link HELD_GROUND_EASE} on held ground, else 0. */
export function heldGroundEaseFor(graph: WorldGraph, actorId: string): number {
  const holder = threadHolderOf(graph, actorId);
  if (!holder) return 0;
  return readHeldGround(graph, holder, actorId)?.on ? HELD_GROUND_EASE : 0;
}

/** The mark above a scene's hand: a small keep, lit when the mortal is on held ground. */
export const HELD_GROUND_MARK = '♜';

/** The one name for the concept (word list: Held ground). */
export const HELD_GROUND_NAME = 'Held ground';

/** The mark's hover: the word for the concept lives here, not on the screen. */
export function heldGroundTooltip(reading: HeldGroundReading, actorName: string, keeperName: string | null): string {
  const kept = keeperName === actorName ? ', held in their own name' : keeperName ? `, which ${keeperName} holds` : ', which you hold';
  if (reading.on) return `${actorName} is ${reading.distance === 0 ? 'at' : 'beside'} ${reading.place.placeName}${kept}. Story steps are easier here.`;
  const hexes = reading.distance === 1 ? '1 hex' : `${reading.distance} hexes`;
  return `${actorName} is ${hexes} from ${reading.place.placeName}${kept}. Story steps are easier for a mortal there.`;
}
