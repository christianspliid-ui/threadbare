import { describe, expect, it } from 'vitest';
import { WorldGraph } from '../graph';
import { exploreTown, placeUnveilReason, veiledPlaceCount } from '../placeUnveiling';
import { PLACES_PER_EXPLORE } from '../../data/place-unveiling-content';
import { PLACE_ROW_RESOLVERS } from '../views/subjects/placeRows';
import type { LinksSection } from '../../types/detailPage';

/** A town of eight Places: one with a person, one built, one where a story happened, five quiet. */
function town(godHere: boolean) {
  const g = new WorldGraph();
  g.addNode({ id: 'town', type: 'location', name: 'Ardenmor Keep', properties: { locationSubtype: 'town', hexCol: 2, hexRow: 3 } });
  const names = ['Gatehouse', 'Market District', 'Temple Quarter', 'Armory', 'High Court', 'Hospice', 'Garden', 'Granary'];
  names.forEach((n, i) => {
    g.addNode({ id: `p${i}`, type: 'location', name: `${n} (Ardenmor Keep)`, properties: { locationSubtype: 'district', parentLocationId: 'town', hexCol: 2, hexRow: 3 } });
    g.addEdge({ id: `c${i}`, source: 'town', target: `p${i}`, type: 'contains', properties: {} });
  });
  g.addNode({ id: 'guard', type: 'actor', name: 'Guard', properties: { actorType: 'individual' } });
  g.addEdge({ id: 'at-guard', source: 'guard', target: 'p0', type: 'located_at', properties: {} });
  g.getNode('p1')!.properties.isBuilding = true;
  g.addNode({ id: 'ev', type: 'event', name: 'A riot', properties: {} });
  g.addEdge({ id: 'occ', source: 'ev', target: 'p2', type: 'occurred_at', properties: {} });
  g.addNode({ id: 'god', type: 'actor', name: 'Vara', properties: { actorType: 'ascendant' } });
  g.addNode({ id: 'avatar', type: 'actor', name: 'Avatar', properties: { actorType: 'individual' } });
  g.addEdge({ id: 'av', source: 'avatar', target: 'god', type: 'avatar_of', properties: {} });
  g.addNode({ id: 'far', type: 'location', name: 'Far', properties: { locationSubtype: 'hamlet', hexCol: 9, hexRow: 9 } });
  g.addEdge({ id: 'av-at', source: 'avatar', target: godHere ? 'town' : 'far', type: 'located_at', properties: {} });
  const state = { ascendantId: 'god', seed: 7, tick: 40, unifiedActions: [] as never[], graph: g };
  return { g, state };
}

describe('a town shows the Places that matter', () => {
  it('someone there, built, or a story there shows; the quiet ones wait', () => {
    const { g, state } = town(false);
    expect(placeUnveilReason(g, state, g.getNode('p0')!)).toBe('people');
    expect(placeUnveilReason(g, state, g.getNode('p1')!)).toBe('built');
    expect(placeUnveilReason(g, state, g.getNode('p2')!)).toBe('story');
    expect(placeUnveilReason(g, state, g.getNode('p3')!)).toBeNull();
    expect(veiledPlaceCount(g, state, 'town')).toBe(5);
  });

  it('a deed under way aims at a Place: it shows', () => {
    const { g, state } = town(false);
    const s = { ...state, unifiedActions: [{ targetId: 'p5', resolved: false }] as never[] };
    expect(placeUnveilReason(g, s, g.getNode('p5')!)).toBe('action');
  });

  it('the town page lists only those, and offers a walk for the rest', () => {
    const { g, state } = town(false);
    const s = PLACE_ROW_RESOLVERS.places_within({ state, graph: g, nodeId: 'town' } as never) as LinksSection;
    expect(s.rows.map(r => r.name).sort()).toEqual(['Gatehouse', 'Market District', 'Temple Quarter']);
    expect(s.explore).toEqual({ townId: 'town', townName: 'Ardenmor Keep', veiled: 5, presenceHere: false });
  });
});

describe('exploring a town', () => {
  it('needs the god there', () => {
    const { g, state } = town(false);
    const r = exploreTown(g, state, 'town');
    expect(r.ok).toBe(false);
    expect(r.message).toContain('presence');
    expect(veiledPlaceCount(g, state, 'town')).toBe(5);
  });

  it('finds a few Places each walk, keeps them, and the same world finds the same ones', () => {
    const a = town(true);
    const r = exploreTown(a.g, a.state, 'town');
    expect(r.ok).toBe(true);
    expect(r.found).toHaveLength(PLACES_PER_EXPLORE);
    expect(r.message).toMatch(/^Walking Ardenmor Keep, you find /);
    expect(r.message).not.toContain('(Ardenmor Keep)');
    for (const id of r.found) expect(placeUnveilReason(a.g, a.state, a.g.getNode(id)!)).toBe('explored');
    expect(veiledPlaceCount(a.g, a.state, 'town')).toBe(5 - PLACES_PER_EXPLORE);
    const b = town(true);
    expect(exploreTown(b.g, b.state, 'town').found).toEqual(r.found);
    exploreTown(a.g, a.state, 'town');
    expect(veiledPlaceCount(a.g, a.state, 'town')).toBe(0);
    expect(exploreTown(a.g, a.state, 'town')).toMatchObject({ ok: false, message: 'You know every place in Ardenmor Keep.' });
  });
});
