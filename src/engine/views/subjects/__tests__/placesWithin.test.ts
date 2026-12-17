import { describe, expect, it } from 'vitest';
import { WorldGraph } from '../../../graph';
import { PLACE_ROW_RESOLVERS } from '../placeRows';
import type { LinksSection } from '../../../../types/detailPage';

/** 2026-12-17 — a city's page lists the places inside it; each of those lists its neighbours. */
function world(): WorldGraph {
  const g = new WorldGraph();
  g.addNode({ id: 'hawkgate', type: 'location', name: 'Hawkgate', properties: { locationSubtype: 'city', hexCol: 3, hexRow: 4 } });
  const sub = (id: string, name: string, extra: Record<string, unknown> = {}) => {
    g.addNode({ id, type: 'location', name, properties: { locationSubtype: 'workshop', parentLocationId: 'hawkgate', hexCol: 3, hexRow: 4, ...extra } });
    g.addEdge({ id: `c-${id}`, source: 'hawkgate', target: id, type: 'contains', properties: {} });
  };
  // Found on a walk through the town (`placeUnveiling.ts`); quiet Places stay unfound.
  sub('hall', "Gem-cutter's hall (Hawkgate)", { unveiled: 'explored' });
  sub('house', 'Counting House');
  sub('vault', 'Hidden vault', { hidden: true });
  g.addNode({ id: 'p1', type: 'actor', name: 'Skosharash', properties: { actorType: 'individual' } });
  g.addEdge({ id: 'at1', source: 'p1', target: 'house', type: 'located_at', properties: {} });
  return g;
}

const run = (g: WorldGraph, id: string) =>
  PLACE_ROW_RESOLVERS.places_within({ state: { graph: g }, graph: g, nodeId: id } as never) as LinksSection | null;

describe('the places inside a city', () => {
  it('the city lists its places, busiest first, and never a hidden one', () => {
    const s = run(world(), 'hawkgate')!;
    expect(s.label).toBe('Inside Hawkgate');
    expect(s.rows.map(r => r.name)).toEqual(['Counting House', "Gem-cutter's hall"]);
    // The busy one says who is there; an empty one says nothing.
    expect(s.rows[0].fact).not.toBe('');
    expect(s.rows[1].fact).toBe('');
  });

  it('a place inside the city lists the others, so you can step between them', () => {
    const s = run(world(), 'hall')!;
    expect(s.label).toBe('Also in Hawkgate');
    expect(s.rows.map(r => r.name)).toEqual(['Counting House']);
  });

  it('a place with nothing inside says nothing', () => {
    const g = new WorldGraph();
    g.addNode({ id: 'shrine', type: 'location', name: 'Sacred Grove', properties: { locationSubtype: 'shrine', hexCol: 1, hexRow: 1 } });
    expect(run(g, 'shrine')).toBeNull();
  });
});
