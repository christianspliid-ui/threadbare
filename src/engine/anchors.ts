/**
 * Anchors: the nodes the god has invested in, each with the sight and the casting
 * reach it gives (table and Christian's words in `src/data/anchors-content.ts`).
 *
 * Read by the fog (`visibility.ts`), the range gate (`targetActions.ts`) and the lit
 * land of an armed card (`views/armedTargets.ts`), so what is seen, what is lit and
 * what may be played agree.
 *
 * Pure, no PRNG. Fail-soft: anything unreadable is "no anchor".
 */

import type { WorldGraph } from './graph';
import type { HexCoord } from '../types';
import { hexDistance } from '../lib/hexMath';
import { heldSources } from './essenceSources';
import { resolveLocationToHex } from './encounterAwareness';
import { hexOfActor } from './warAims/context';
import {
  ANCHORS_ENABLED,
  ANCHOR_SIGHT_PLACE, ANCHOR_SIGHT_PLACE_FLOWERING, ANCHOR_SIGHT_SEAT, ANCHOR_SIGHT_THREADED_PLACE,
  ANCHOR_REACH_PLACE, ANCHOR_REACH_PLACE_FLOWERING, ANCHOR_REACH_MORTAL, ANCHOR_REACH_SEAT,
  type AnchorKind,
} from '../data/anchors-content';

export interface Anchor {
  readonly id: string;
  readonly kind: AnchorKind;
  readonly hex: HexCoord;
  /** Hexes of fog it lifts; null = none here (a bound mortal's sight is the fog engine's own). */
  readonly sight: number | null;
  /** Hexes from it a touch card lands; null = it gives no casting now. */
  readonly reach: number | null;
}

/** Every anchor of this god, one per node, in graph order. Never throws. */
export function godAnchors(graph: WorldGraph, ascendantId: string): Anchor[] {
  if (!ANCHORS_ENABLED) return [];
  const out: Anchor[] = [];
  const seen = new Set<string>();
  const add = (a: Anchor) => { if (!seen.has(a.id)) { seen.add(a.id); out.push(a); } };
  try {
    for (const { host, src } of heldSources(graph, ascendantId)) {
      const hex = resolveLocationToHex(graph, host.id);
      if (!hex) continue;
      const flowering = src.tier === 'flowering';
      const troubled = !!src.contestedBy || !!src.desecrated;
      add({
        id: host.id, kind: 'place', hex,
        sight: src.desecrated ? null : flowering ? ANCHOR_SIGHT_PLACE_FLOWERING : ANCHOR_SIGHT_PLACE,
        reach: troubled ? null : flowering ? ANCHOR_REACH_PLACE_FLOWERING : ANCHOR_REACH_PLACE,
      });
    }
    const seatId = graph.getNode(ascendantId)?.properties?.homeSeatLocationId as string | undefined;
    const seatHex = seatId ? resolveLocationToHex(graph, seatId) : null;
    if (seatId && seatHex) add({ id: seatId, kind: 'seat', hex: seatHex, sight: ANCHOR_SIGHT_SEAT, reach: ANCHOR_REACH_SEAT });
    for (const edge of graph.getOutgoingEdges(ascendantId, 'thread')) {
      const tier = edge.properties?.tier as number | undefined;
      if (tier === undefined || tier < 1 || edge.properties?.courtPosition === 'dormant') continue;
      const node = graph.getNode(edge.target);
      if (!node) continue;
      if (node.type === 'location') {
        const hex = resolveLocationToHex(graph, node.id);
        if (hex) add({ id: node.id, kind: 'threaded_place', hex, sight: ANCHOR_SIGHT_THREADED_PLACE, reach: ANCHOR_REACH_PLACE });
      } else {
        // A bound mortal, or a thing on a thread (an artifact) wherever it lies. Their
        // sight is the fog engine's retinue loop (`collectLOSSources`).
        const hex = hexOfActor(graph, node.id);
        if (hex) add({ id: node.id, kind: 'mortal', hex, sight: null, reach: ANCHOR_REACH_MORTAL });
      }
    }
  } catch {
    // NFP #4: what was read so far stands.
  }
  return out;
}

/** Whether a touch card lands on this hex by an anchor's reach. */
export function anchorReaches(anchors: readonly Anchor[], target: HexCoord | null | undefined): boolean {
  if (!target) return false;
  return anchors.some(a => a.reach !== null && hexDistance(a.hex, target) <= a.reach);
}
