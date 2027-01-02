/**
 * Anchors (2026-12-22): what the god has invested in gives sight and a place to cast
 * from (`engine/anchors.ts`, `data/anchors-content.ts`).
 */
import { describe, it, expect } from 'vitest';
import { WorldGraph } from '../graph';
import { godAnchors, anchorReaches, castRangeNow, earnedReachOf, imbuedAnchorIds, markImbued } from '../anchors';
import { executeGraphOps } from '../graphOpExecutor';
import { heldSources } from '../essenceSources';
import { collectLOSSources } from '../visibility';
import {
  ANCHOR_SIGHT_PLACE, ANCHOR_SIGHT_PLACE_FLOWERING, ANCHOR_SIGHT_SEAT,
  ANCHOR_REACH_PLACE, ANCHOR_REACH_PLACE_FLOWERING,
  ANCHOR_IMBUED_MAX, ANCHOR_SIGHT_ARTIFACT, CLAIM_IN_PERSON_SANCTITY, REACH_CLAIM_SPREAD_HEXES, REACH_CLAIM_SPREAD_RUNG,
  REACH_DEFEND_AFAR_RUNG, REACH_THREAD_CARRIES_TIER,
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

const CLAIM = 'loc.consecrate_source', DEFEND = 'loc.defend_source', TEND = 'loc.sanctify_source';

function mortal(graph: WorldGraph, id: string, at: string, tier?: number): void {
  graph.addNode({ id, type: 'actor', name: id, properties: { actorType: 'individual' } });
  graph.addEdge({ id: `${id}_at`, source: id, target: at, type: 'located_at', properties: {} });
  if (tier !== undefined) graph.addEdge({ id: `thread_${id}`, source: ASC, target: id, type: 'thread', properties: { tier } });
}

function item(graph: WorldGraph, id: string, carrier?: string, props: Record<string, unknown> = {}): void {
  graph.addNode({ id, type: 'artifact', name: id, properties: { attachmentCategory: 'possession', ...props } });
  if (carrier) graph.addEdge({ id: `${carrier}_has_${id}`, source: carrier, target: id, type: 'possesses', properties: {} });
}

describe('what the god has earned carries the place cards past the circle (2027-01-02)', () => {
  const why = (graph: WorldGraph, templateId: string, targetId: string, rung: number) => {
    const p = graph.getNode(targetId)!.properties as { hexCol: number; hexRow: number };
    return earnedReachOf({ graph, ascendantId: ASC, templateId, targetId, hex: { col: p.hexCol, row: p.hexRow }, rung, anchors: godAnchors(graph, ASC) });
  };

  it('a place under attack is defended from afar once the rung brings it, a desecrated one is not', () => {
    const graph = world();
    place(graph, 'contested', 12, 12, { contestedBy: 'rival' } as Partial<EssenceSource>);
    place(graph, 'fallen', 16, 16, { desecrated: true, contestedBy: 'rival' } as Partial<EssenceSource>);
    place(graph, 'quiet', 20, 20, {});
    expect(why(graph, DEFEND, 'contested', REACH_DEFEND_AFAR_RUNG - 1)).toBeNull();
    expect(why(graph, DEFEND, 'contested', REACH_DEFEND_AFAR_RUNG)).toBe('defend_afar');
    expect(why(graph, DEFEND, 'fallen', 4)).toBeNull();
    expect(why(graph, DEFEND, 'quiet', 4)).toBeNull();
  });

  it('claiming spreads from a quiet held place, not from a contested one, and not for free at the start', () => {
    const graph = world();
    place(graph, 'held', 10, 10, {});
    place(graph, 'near', 10, 10 + REACH_CLAIM_SPREAD_HEXES);
    place(graph, 'far', 10, 11 + REACH_CLAIM_SPREAD_HEXES);
    expect(why(graph, CLAIM, 'near', REACH_CLAIM_SPREAD_RUNG - 1)).toBeNull();
    expect(why(graph, CLAIM, 'near', REACH_CLAIM_SPREAD_RUNG)).toBe('claim_spread');
    expect(why(graph, CLAIM, 'far', REACH_CLAIM_SPREAD_RUNG)).toBeNull();
    expect(why(graph, TEND, 'near', 4)).toBeNull();
    (graph.getNode('held')!.properties.essenceSource as { contestedBy?: string }).contestedBy = 'rival';
    expect(why(graph, CLAIM, 'near', REACH_CLAIM_SPREAD_RUNG)).toBeNull();
  });

  it('a deep thread carries every place card to where its mortal stands; a young one does not', () => {
    const graph = world();
    place(graph, 'town', 8, 2);
    place(graph, 'hamlet', 14, 2);
    mortal(graph, 'deep', 'town', REACH_THREAD_CARRIES_TIER);
    mortal(graph, 'young', 'hamlet', REACH_THREAD_CARRIES_TIER - 1);
    for (const card of [CLAIM, DEFEND, TEND]) expect(why(graph, card, 'town', 0)).toBe('deep_thread');
    expect(why(graph, CLAIM, 'hamlet', 0)).toBeNull();
  });

  it('the card says so: its mark and hover grow with the rung', () => {
    expect(castRangeNow(DEFEND, REACH_DEFEND_AFAR_RUNG - 1)).toMatchObject({ figure: '◎', grown: false });
    expect(castRangeNow(DEFEND, REACH_DEFEND_AFAR_RUNG)).toMatchObject({ figure: '◎+', grown: true });
    expect(castRangeNow(TEND, 4).grown).toBe(false);
  });

  it('a place claimed on the hex the god stands on starts one tending on', () => {
    const graph = world();
    graph.updateNode(ASC, { properties: { ...graph.getNode(ASC)!.properties, sphereAlignment: { primary: 'life' } } });
    graph.addNode({ id: 'av', type: 'actor', name: 'Presence', properties: { actorType: 'avatar', hexCol: 5, hexRow: 5 } });
    graph.addEdge({ id: 'av_of', source: 'av', target: ASC, type: 'avatar_of', properties: {} });
    place(graph, 'here', 5, 5);
    place(graph, 'there', 7, 5);
    graph.addEdge({ id: 'av_at', source: 'av', target: 'here', type: 'located_at', properties: {} });
    for (const id of ['here', 'there']) executeGraphOps(graph, [{ op: 'consecrate_source', nodeId: '$target' } as never], { actorId: ASC, targetId: id, locationId: id, tick: 1 });
    const sanctity = (id: string) => heldSources(graph, ASC).find(h => h.host.id === id)?.src.sanctity;
    expect(sanctity('here')).toBe(CLAIM_IN_PERSON_SANCTITY);
    expect(sanctity('there')).toBe(0);
  });
});

describe('an imbued item is an anchor (2027-01-02)', () => {
  it('sees and reaches where its carrier is, and goes along when it changes hands', () => {
    const graph = world();
    place(graph, 'town', 8, 2);
    place(graph, 'port', 14, 2);
    mortal(graph, 'stranger', 'town');
    mortal(graph, 'thief', 'port');
    item(graph, 'ring', 'stranger');
    markImbued(graph, ASC, 'ring', 3);
    expect(godAnchors(graph, ASC).find(a => a.id === 'ring')).toMatchObject({ kind: 'artifact', hex: { col: 8, row: 2 }, sight: ANCHOR_SIGHT_ARTIFACT });
    expect(collectLOSSources(graph, ASC, [])).toContainEqual({ hexCol: 8, hexRow: 2, range: ANCHOR_SIGHT_ARTIFACT });
    graph.removeEdge('stranger_has_ring');
    graph.addEdge({ id: 'thief_has_ring', source: 'thief', target: 'ring', type: 'possesses', properties: {} });
    expect(anchorReaches(godAnchors(graph, ASC), { col: 14, row: 2 })).toBe(true);
    graph.updateNode('thief', { properties: { ...graph.getNode('thief')!.properties, deceased: true } });
    expect(godAnchors(graph, ASC).some(a => a.id === 'ring')).toBe(false);
  });

  it('counts the newest few, and never the deed to a holding', () => {
    const graph = world();
    place(graph, 'town', 8, 2);
    mortal(graph, 'rich', 'town');
    for (let i = 0; i <= ANCHOR_IMBUED_MAX; i++) { item(graph, `r${i}`, 'rich'); markImbued(graph, ASC, `r${i}`, i); }
    item(graph, 'deed', 'rich', { attachmentCategory: 'holding' });
    markImbued(graph, ASC, 'deed', 99);
    const ids = imbuedAnchorIds(graph, ASC);
    expect(ids).toHaveLength(ANCHOR_IMBUED_MAX);
    expect(ids).not.toContain('r0');
    expect(ids).not.toContain('deed');
    markImbued(graph, ASC, 'r0', 50);
    expect(imbuedAnchorIds(graph, ASC)[0]).toBe('r0');
    // Lost with its carrier, it stops counting and an older one sees again.
    graph.removeEdge('rich_has_r0');
    expect(imbuedAnchorIds(graph, ASC)).toEqual(['r2', 'r1']);
  });
});
