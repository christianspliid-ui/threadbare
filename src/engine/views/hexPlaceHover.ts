/**
 * What the hex tooltip says about the place on a hex (2026-12-16, "Improve map and
 * location details").
 *
 * `deriveLocationActivities` summarises every location, a city's workshops and halls
 * included. Keying those summaries by hex let the last one win, so pointing at Hawkgate
 * named "Gem-cutter's hall (Hawkgate)" and a city read as one of its rooms. This picks
 * the hex's own place (the outer tier: a settlement first, then any named place, a
 * movement waypoint last), gathers everyone on the hex into it, and adds the kind word
 * the place page's header shows ("Shrine", "City").
 *
 * The murmur lines are written for streets and squares ("Children play in the square"),
 * so they stay only on a settlement; a cave or a shrine shows its kind and its people.
 * Pure: same summaries and graph, same answer (NFP #3).
 */
import type { WorldGraph } from '../graph';
import type { GraphNode } from '../../types/graph';
import type { AgentActivityThread, LocationActivitySummary } from '../../types/locationActivity';
import { isLocationNode, isPlaceNode } from '../sublocationShape';
import { isSettlementNode } from '../nearestSettlement';
import { subtitleForNode } from '../detailPageGenerator';

/** The movement pathing's waypoint on open ground: a place in the graph, never one to name first. */
export const WAYPOINT_SUBTYPE = 'wilderness_waypoint';

export interface HexPlaceHover extends LocationActivitySummary {
  /** The place's kind as its page header says it ("Shrine", "City"); null for a bare waypoint. */
  kindWord: string | null;
  /** A settlement: the murmur lines fit it. */
  settled: boolean;
}

function sentenceCase(word: string): string {
  return word.length > 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word;
}

/** Lower is named first: a settlement, a named place, a place within a place, a waypoint. */
function rank(node: GraphNode | undefined): number {
  if (!node) return 4;
  if (isPlaceNode(node)) return 2;
  if (!isLocationNode(node)) return 3;
  if (node.properties.locationSubtype === WAYPOINT_SUBTYPE) return 3;
  return isSettlementNode(node) ? 0 : 1;
}

/** The hex tooltip's place per hex key ("col,row"). */
export function buildHexPlaceHovers(
  summaries: Iterable<LocationActivitySummary>,
  graph: WorldGraph,
): Map<string, HexPlaceHover> {
  const byHex = new Map<string, LocationActivitySummary[]>();
  for (const s of summaries) {
    const key = `${s.hexCol},${s.hexRow}`;
    const list = byHex.get(key);
    if (list) list.push(s);
    else byHex.set(key, [s]);
  }
  const out = new Map<string, HexPlaceHover>();
  for (const [key, list] of byHex) {
    const ranked = list
      .map(s => ({ s, node: graph.getNode(s.locationId) }))
      .sort((a, b) => rank(a.node) - rank(b.node) || a.s.locationName.localeCompare(b.s.locationName));
    const { s: primary, node } = ranked[0];
    // Everyone on the hex, whichever room of it they stand in, once each.
    const seen = new Set<string>();
    const threads: AgentActivityThread[] = [];
    for (const { s } of ranked) {
      for (const t of s.agentThreads) {
        if (seen.has(t.agentId)) continue;
        seen.add(t.agentId);
        threads.push(t);
      }
    }
    const settled = isSettlementNode(node);
    const waypoint = node?.properties.locationSubtype === WAYPOINT_SUBTYPE;
    out.set(key, {
      ...primary,
      agentThreads: threads,
      murmurs: settled ? primary.murmurs : [],
      kindWord: node && !waypoint ? sentenceCase(subtitleForNode(node, 'place')) : null,
      settled,
    });
  }
  return out;
}

/**
 * The settlement a click on this hex opens (Spliid, 2026-12-17: "a city just fills out the
 * entire hex … so it confuses people to get a full land hex when they click the city"). Any
 * other hex can hold several places, so its click opens the land page, whose Places row
 * lets you pick one. Null when the hex holds no discovered settlement.
 */
export function hexOwnPlaceId(graph: WorldGraph, col: number, row: number): string | null {
  const onHex = graph.getNodesByType('location')
    .filter(n => isLocationNode(n) && isSettlementNode(n)
      && n.properties.hexCol === col && n.properties.hexRow === row
      && n.name && n.properties.discovered !== false)
    .sort((a, b) => a.name.localeCompare(b.name));
  return onHex[0]?.id ?? null;
}
