/**
 * Anchors (2026-12-22): what the god has invested in gives sight and a place to cast
 * from (`engine/anchors.ts`, `data/anchors-content.ts`).
 */
import { describe, it, expect } from 'vitest';
import { WorldGraph } from '../graph';
import { godAnchors, anchorReaches } from '../anchors';
import { collectLOSSources } from '../visibility';
import {
  ANCHOR_SIGHT_PLACE, ANCHOR_SIGHT_PLACE_FLOWERING, ANCHOR_SIGHT_SEAT,
  ANCHOR_REACH_PLACE, ANCHOR_REACH_PLACE_FLOWERING,
} from '../../data/anchors-content';
import type { EssenceSource } from '../../types/essenceSource';

const ASC = 'asc-1';

function world(): WorldGraph {
  const graph = new WorldGraph();
  graph.addNode({ id: ASC, type: 'actor', name: 'The God', properties: { actorType: 'ascendant', homeSeatLocationId: 'seat' } });
  place(graph, 'seat', 0, 0);
  graph.addEdge({ id: 'controls_seat', source: ASC, target: 'seat', type: 'controls', properties: {} });
  return graph;
}

function place(graph: WorldGraph, id: string, col: number, row: number, src?: Partial<EssenceSource>): void {
  const essenceSource: EssenceSource | undefined = src ? { kind: 'shrine', sphereAffinity: 'life', sanctity: 0, tier: 'dormant', ...src } : undefined;
  graph.addNode({ id, type: 'location', name: id, properties: { locationType: 'location', hexCol: col, hexRow: row, ...(essenceSource ? { essenceSource } : {}) } });
  if (src) graph.addEdge({ id: `controls_${id}`, source: ASC, target: id, type: 'controls', properties: {} });
}

describe('anchors', () => {
  it('a claimed place sees around itself and lets a touch card land on its hex', () => {
    const graph = world();
    place(graph, 'shrine', 6, 6, {});
    const a = godAnchors(graph, ASC).find(x => x.id === 'shrine');
    expect(a).toMatchObject({ kind: 'place', sight: ANCHOR_SIGHT_PLACE, reach: ANCHOR_REACH_PLACE });
    expect(anchorReaches(godAnchors(graph, ASC), { col: 6, row: 6 })).toBe(true);
    expect(anchorReaches(godAnchors(graph, ASC), { col: 9, row: 9 })).toBe(false);
    expect(collectLOSSources(graph, ASC, [])).toContainEqual({ hexCol: 6, hexRow: 6, range: ANCHOR_SIGHT_PLACE });
  });

  it('a flowering place sees and reaches further', () => {
    const graph = world();
    place(graph, 'shrine', 6, 6, { tier: 'flowering', sanctity: 0.7 });
    const a = godAnchors(graph, ASC).find(x => x.id === 'shrine');
    expect(a).toMatchObject({ sight: ANCHOR_SIGHT_PLACE_FLOWERING, reach: ANCHOR_REACH_PLACE_FLOWERING });
    expect(anchorReaches([a!], { col: 6, row: 7 })).toBe(true);
  });

  it('a contested place still sees but gives no casting; a desecrated one gives neither', () => {
    const graph = world();
    place(graph, 'contested', 6, 6, { contestedBy: 'rival' } as Partial<EssenceSource>);
    place(graph, 'fallen', 9, 9, { desecrated: true } as Partial<EssenceSource>);
    const anchors = godAnchors(graph, ASC);
    expect(anchors.find(x => x.id === 'contested')).toMatchObject({ sight: ANCHOR_SIGHT_PLACE, reach: null });
    expect(anchors.find(x => x.id === 'fallen')).toMatchObject({ sight: null, reach: null });
    expect(anchorReaches(anchors, { col: 6, row: 6 })).toBe(false);
  });

  it('the seat is an anchor, and so is the hex a bound mortal stands on', () => {
    const graph = world();
    place(graph, 'town', 4, 2);
    graph.addNode({ id: 'm1', type: 'actor', name: 'Mirael', properties: { actorType: 'individual' } });
    graph.addEdge({ id: 'm1_at', source: 'm1', target: 'town', type: 'located_at', properties: {} });
    graph.addEdge({ id: 'thread_m1', source: ASC, target: 'm1', type: 'thread', properties: { tier: 1 } });
    const anchors = godAnchors(graph, ASC);
    expect(anchors.find(x => x.id === 'seat')).toMatchObject({ kind: 'seat', sight: ANCHOR_SIGHT_SEAT });
    expect(anchors.find(x => x.id === 'm1')).toMatchObject({ kind: 'mortal', hex: { col: 4, row: 2 } });
    expect(anchorReaches(anchors, { col: 4, row: 2 })).toBe(true);
  });

  it('an unreadable graph has no anchors', () => {
    expect(godAnchors(new WorldGraph(), 'nobody')).toEqual([]);
  });
});
