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
import { isAgentGone } from './groups/groupQueries';
import { CAST_RANGE_TOOLTIP, castRangeFigure, castRangeOf } from '../data/card-reach-content';
import {
  ANCHORS_ENABLED,
  ANCHOR_SIGHT_PLACE, ANCHOR_SIGHT_PLACE_FLOWERING, ANCHOR_SIGHT_SEAT, ANCHOR_SIGHT_THREADED_PLACE,
  ANCHOR_REACH_PLACE, ANCHOR_REACH_PLACE_FLOWERING, ANCHOR_REACH_MORTAL, ANCHOR_REACH_SEAT,
  ANCHOR_IMBUED_MAX, ANCHOR_SIGHT_ARTIFACT, ANCHOR_REACH_ARTIFACT, IMBUED_ANCHOR_KIND, IMBUED_NOW_LINE, IMBUED_FULL_LINE, IMBUED_ITEM_WITH,
  EARNED_REACH_ENABLED, REACH_THREAD_CARRIES_TIER, REACH_DEFEND_AFAR_RUNG, REACH_CLAIM_SPREAD_RUNG,
  REACH_CLAIM_SPREAD_HEXES, REACH_DEFEND_CARDS, REACH_CLAIM_CARDS, REACH_DEFEND_TOOLTIP, REACH_CLAIM_TOOLTIP,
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
  /** A deep thread: the place cards (range `circle`) land on this hex too. */
  readonly carriesPlaceCards?: boolean;
}

// ─── Imbued artifacts ────────────────────────────────────────────────

/** An item that can be imbued: an artifact that is not the paper face of a holding. */
export function isImbuable(node: { type: string; properties: Record<string, unknown> } | undefined): boolean {
  return !!node && (node.type === 'artifact' || node.type === 'artifact_legendary') && node.properties.attachmentCategory !== 'holding';
}

/** Who carries an artifact now, or null when no living mortal does. */
export function carrierOf(graph: WorldGraph, artifactId: string): string | null {
  for (const type of ['possesses', 'bonded_to'] as const) {
    for (const e of graph.getIncomingEdges(artifactId, type)) {
      if (!isAgentGone(graph.getNode(e.source))) return e.source;
    }
  }
  return null;
}

/** The hex an artifact is on: its living carrier's, else the place it lies at, else null. */
export function hexOfArtifact(graph: WorldGraph, artifactId: string): HexCoord | null {
  const carrier = carrierOf(graph, artifactId);
  if (carrier) return hexOfActor(graph, carrier);
  const lies = graph.getOutgoingEdges(artifactId, 'lies_at')[0];
  return lies ? resolveLocationToHex(graph, lies.target) ?? null : null;
}

/** The artifacts that see and reach for this god now: the newest `ANCHOR_IMBUED_MAX` it has imbued. */
export function imbuedAnchorIds(graph: WorldGraph, ascendantId: string): string[] {
  if (!EARNED_REACH_ENABLED) return [];
  return graph.getOutgoingEdges(ascendantId, 'blessed')
    .filter(e => e.properties?.kind === IMBUED_ANCHOR_KIND && !!graph.getNode(e.target)
      // An item lost with its carrier is nowhere: it must not hold the place of one that still sees.
      && hexOfArtifact(graph, e.target) !== null)
    .sort((a, b) => Number(b.properties?.sinceTick ?? 0) - Number(a.properties?.sinceTick ?? 0) || (a.target < b.target ? -1 : 1))
    .slice(0, ANCHOR_IMBUED_MAX)
    .map(e => e.target);
}

/** "You see through Hollowfang (with Jorane) now." for the imbuing card, or an empty string when nothing is imbued. */
export function imbuedNowWords(graph: WorldGraph, ascendantId: string): string {
  const ids = imbuedAnchorIds(graph, ascendantId);
  if (ids.length === 0) return '';
  const nameOf = (id: string) => graph.getNode(id)?.name ?? id;
  const items = ids.map(id => {
    const carrier = carrierOf(graph, id);
    return carrier ? IMBUED_ITEM_WITH.replace('{item}', nameOf(id)).replace('{mortal}', nameOf(carrier)) : nameOf(id);
  });
  return IMBUED_NOW_LINE.replace('{items}', items.join(' and '))
    + (ids.length >= ANCHOR_IMBUED_MAX ? IMBUED_FULL_LINE.replace('{oldest}', nameOf(ids[ids.length - 1])) : '');
}

/** Record that the god has imbued this artifact: one edge per artifact, a second imbuing makes it the newest. */
export function markImbued(graph: WorldGraph, ascendantId: string, artifactId: string, tick: number): void {
  if (!EARNED_REACH_ENABLED || !isImbuable(graph.getNode(artifactId))) return;
  const id = `blessed_imbued_${ascendantId}_${artifactId}`;
  const properties = { kind: IMBUED_ANCHOR_KIND, sinceTick: tick };
  if (graph.getEdge(id)) graph.updateEdge(id, { properties });
  else graph.addEdge({ id, source: ascendantId, target: artifactId, type: 'blessed', properties });
}

// ─── Anchors ─────────────────────────────────────────────────────────

/** Every anchor of this god, one per node, in graph order. Never throws. */
export function godAnchors(graph: WorldGraph, ascendantId: string): Anchor[] {
  if (!ANCHORS_ENABLED) return [];
  const out: Anchor[] = [];
  const seen = new Set<string>();
  const add = (a: Anchor) => {
    if (!seen.has(a.id)) { seen.add(a.id); out.push(a); return; }
    // A claimed place that is also on a deep thread keeps what the thread gives.
    const i = out.findIndex(o => o.id === a.id);
    if (a.carriesPlaceCards && i >= 0) out[i] = { ...out[i], carriesPlaceCards: true };
  };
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
      const carriesPlaceCards = EARNED_REACH_ENABLED && tier >= REACH_THREAD_CARRIES_TIER;
      if (node.type === 'location') {
        const hex = resolveLocationToHex(graph, node.id);
        if (hex) add({ id: node.id, kind: 'threaded_place', hex, sight: ANCHOR_SIGHT_THREADED_PLACE, reach: ANCHOR_REACH_PLACE, carriesPlaceCards });
      } else {
        // A bound mortal. Their sight is the fog engine's retinue loop (`collectLOSSources`).
        const hex = hexOfActor(graph, node.id);
        if (hex) add({ id: node.id, kind: 'mortal', hex, sight: null, reach: ANCHOR_REACH_MORTAL, carriesPlaceCards });
      }
    }
    for (const id of imbuedAnchorIds(graph, ascendantId)) {
      const hex = hexOfArtifact(graph, id);
      if (hex) add({ id, kind: 'artifact', hex, sight: ANCHOR_SIGHT_ARTIFACT, reach: ANCHOR_REACH_ARTIFACT });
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

// ─── Earned reach of the place cards ─────────────────────────────────

/** What lets a place card land outside the circle: a deep thread, or a power the god's rung brought. */
export type EarnedReach = 'deep_thread' | 'defend_afar' | 'claim_spread';

/**
 * Why a place card (range `circle`) lands on this target although it is outside the
 * circle, or null when it does not. The one rule the range gate reads; the lit land
 * and the map's marks go through that gate.
 */
export function earnedReachOf(args: {
  graph: WorldGraph;
  ascendantId: string;
  templateId: string;
  targetId: string;
  hex: HexCoord;
  rung: number;
  anchors: readonly Anchor[];
}): EarnedReach | null {
  if (!EARNED_REACH_ENABLED || castRangeOf(args.templateId) !== 'circle') return null;
  const { graph, ascendantId, templateId, targetId, hex, rung, anchors } = args;
  if (anchors.some(a => a.carriesPlaceCards && hexDistance(a.hex, hex) === 0)) return 'deep_thread';
  if (rung >= REACH_DEFEND_AFAR_RUNG && REACH_DEFEND_CARDS.includes(templateId)) {
    const src = heldSources(graph, ascendantId).find(h => h.host.id === targetId)?.src;
    if (src?.contestedBy && !src.desecrated) return 'defend_afar';
  }
  if (rung >= REACH_CLAIM_SPREAD_RUNG && REACH_CLAIM_CARDS.includes(templateId)
    && anchors.some(a => a.kind === 'place' && a.reach !== null && hexDistance(a.hex, hex) <= REACH_CLAIM_SPREAD_HEXES)) return 'claim_spread';
  return null;
}

/** A card's range mark and hover as they stand for a god of this rung. `grown` is true once a power widened it. */
export function castRangeNow(templateId: string, rung: number): { figure: string | null; tooltip: string; grown: boolean } {
  const range = castRangeOf(templateId);
  const extra = !EARNED_REACH_ENABLED ? ''
    : rung >= REACH_DEFEND_AFAR_RUNG && REACH_DEFEND_CARDS.includes(templateId) ? REACH_DEFEND_TOOLTIP
      : rung >= REACH_CLAIM_SPREAD_RUNG && REACH_CLAIM_CARDS.includes(templateId) ? REACH_CLAIM_TOOLTIP : '';
  const figure = castRangeFigure(range);
  return { figure: extra && figure ? `${figure}+` : figure, tooltip: CAST_RANGE_TOOLTIP[range] + extra, grown: !!extra };
}
