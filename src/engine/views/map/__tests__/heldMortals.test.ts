import { describe, expect, it } from 'vitest';
import { WorldGraph } from '../../../graph';
import { RELOCATION_INTENT_PROP } from '../../../relocationIntent';
import { HELD_MORTAL_CONSTANTS, buildHeldMortals, heldMortalCaption, heldMortalsSignature } from '../heldMortals';

function place(graph: WorldGraph, id: string, name: string, col: number, row: number) {
  graph.addNode({ id, type: 'location', name, properties: { hexCol: col, hexRow: row } } as never);
}

function mortal(graph: WorldGraph, id: string, name: string, at: string, props: Record<string, unknown> = {}, first = false) {
  graph.addNode({ id, type: 'actor', name, properties: { actorType: 'individual', ...props } } as never);
  graph.addEdge({ id: `at.${id}`, source: id, target: at, type: 'located_at', properties: {} } as never);
  graph.addEdge({ id: `thread.${id}`, source: 'god', target: id, type: 'thread', properties: first ? { courtPosition: 'the_first' } : {} } as never);
}

function world() {
  const graph = new WorldGraph();
  graph.addNode({ id: 'god', type: 'actor', name: 'Vara', properties: { actorType: 'ascendant' } } as never);
  place(graph, 'home', 'Sacred Grove', 5, 5);
  place(graph, 'mid', 'The Ford', 6, 5);
  place(graph, 'far', 'Hawkgate', 8, 5);
  place(graph, 'loc.transient.9,9', 'Waypoint', 9, 9);
  return graph;
}

describe('map.heldMortals', () => {
  it('lists the held mortals, the First first, and leaves out the dead and threaded places', () => {
    const graph = world();
    mortal(graph, 'b', 'Wuhaa', 'home');
    mortal(graph, 'a', 'Kael', 'home', {}, true);
    mortal(graph, 'c', 'Gone', 'home', { deceased: true });
    graph.addEdge({ id: 'thread.place', source: 'god', target: 'far', type: 'thread', properties: {} } as never);
    const held = buildHeldMortals(graph, 'god', 10);
    expect(held.map(m => m.name)).toEqual(['Kael', 'Wuhaa']);
    expect(held[0]).toMatchObject({ isFirst: true, hex: { col: 5, row: 5 }, journey: null, lean: null });
  });

  it('reads a road being walked: the stops ahead, where it ends, how far, and the story waiting', () => {
    const graph = world();
    mortal(graph, 'a', 'Kael', 'home', {
      movementState: { destinationId: 'far', movementQueue: ['mid', 'far'], targetEncounterId: 'no.such.story' },
    }, true);
    const [kael] = buildHeldMortals(graph, 'god', 10);
    expect(kael.journey).toMatchObject({
      destName: 'Hawkgate', destHex: { col: 8, row: 5 }, hexesLeft: 3,
      route: [{ col: 6, row: 5 }, { col: 8, row: 5 }],
    });
    expect(kael.journey!.purpose).toBe('no.such.story');
    expect(heldMortalCaption(kael)).toBe('to Hawkgate · 3 hexes');
  });

  it('follows the road hexes first when the mortal is on a road', () => {
    const graph = world();
    mortal(graph, 'a', 'Kael', 'home', {
      movementState: { destinationId: 'far', movementQueue: ['far'], roadHexQueue: [{ col: 6, row: 5 }, { col: 7, row: 5 }] },
    });
    const [kael] = buildHeldMortals(graph, 'god', 10);
    expect(kael.journey!.route).toEqual([{ col: 6, row: 5 }, { col: 7, row: 5 }, { col: 8, row: 5 }]);
    expect(kael.journey!.purpose).toBeNull();
  });

  it('calls a bare stretch of land open country, and a mortal with an empty queue is going nowhere', () => {
    const graph = world();
    mortal(graph, 'a', 'Kael', 'home', { movementState: { destinationId: 'loc.transient.9,9', movementQueue: ['loc.transient.9,9'] } });
    mortal(graph, 'b', 'Wuhaa', 'home', { movementState: { destinationId: 'far', movementQueue: [] } });
    const [kael, wuhaa] = buildHeldMortals(graph, 'god', 10);
    expect(kael.journey!.destName).toBe(HELD_MORTAL_CONSTANTS.UNNAMED_PLACE);
    expect(wuhaa.journey).toBeNull();
    expect(heldMortalCaption(wuhaa)).toBeNull();
  });

  it('reads a live lean toward a place, and drops it once it has lapsed', () => {
    const graph = world();
    mortal(graph, 'a', 'Kael', 'home', {
      [RELOCATION_INTENT_PROP]: { destinationHex: { col: 8, row: 5 }, destinationNodeId: 'far', expiresAtTick: 40, setAtTick: 4, source: 'aftermath' },
    });
    const [live] = buildHeldMortals(graph, 'god', 10);
    expect(live.lean).toEqual({ destHex: { col: 8, row: 5 }, destName: 'Hawkgate' });
    expect(heldMortalCaption(live)).toBe('drawn toward Hawkgate');
    expect(buildHeldMortals(graph, 'god', 41)[0].lean).toBeNull();
  });

  it('keeps one signature while nothing the map draws has changed', () => {
    const graph = world();
    mortal(graph, 'a', 'Kael', 'home', { movementState: { destinationId: 'far', movementQueue: ['mid', 'far'] } });
    const before = heldMortalsSignature(buildHeldMortals(graph, 'god', 10));
    expect(heldMortalsSignature(buildHeldMortals(graph, 'god', 11))).toBe(before);
    graph.updateNode('a', { properties: { movementState: { destinationId: 'far', movementQueue: ['far'] } } });
    expect(heldMortalsSignature(buildHeldMortals(graph, 'god', 12))).not.toBe(before);
  });

  it('returns nothing with no god', () => {
    expect(buildHeldMortals(world(), null, 0)).toEqual([]);
  });
});
