import { describe, expect, it } from 'vitest';
import { WorldGraph } from '../../graph';
import type { LocationActivitySummary } from '../../../types/locationActivity';
import { buildHexPlaceHovers, hexOwnPlaceId } from '../hexPlaceHover';

function summary(locationId: string, locationName: string, agents: string[] = []): LocationActivitySummary {
  return {
    locationId,
    locationName,
    pulse: 'quiet',
    murmurs: ['Children play in the square.'],
    agentThreads: agents.map(id => ({
      agentId: id, agentName: id, visibleActivity: `${id} is here`, category: 'idle',
      movementPhase: 'present', temperature: 'cool', familiarityScore: 0,
    })),
    encounterPressure: 0,
    dominantActivity: null,
    hexCol: 3,
    hexRow: 4,
  };
}

function world(): WorldGraph {
  const g = new WorldGraph();
  g.addNode({ id: 'hawkgate', type: 'location', name: 'Hawkgate', properties: { locationSubtype: 'city', hexCol: 3, hexRow: 4 } });
  g.addNode({ id: 'hall', type: 'location', name: "Gem-cutter's hall (Hawkgate)", properties: { locationSubtype: 'workshop', parentLocationId: 'hawkgate', hexCol: 3, hexRow: 4 } });
  g.addNode({ id: 'gullet', type: 'location', name: 'Broken Gullet', properties: { locationSubtype: 'cavern', hexCol: 5, hexRow: 5 } });
  return g;
}

describe('the hex tooltip names the hex\'s own place', () => {
  it('a city wins over a hall inside it, whatever order the summaries come in', () => {
    const hovers = buildHexPlaceHovers([summary('hawkgate', 'Hawkgate', ['a']), summary('hall', "Gem-cutter's hall (Hawkgate)", ['b', 'a'])], world());
    const h = hovers.get('3,4')!;
    expect(h.locationName).toBe('Hawkgate');
    expect(h.kindWord).toBe('City');
    expect(h.settled).toBe(true);
    // Everyone on the hex, once each.
    expect(h.agentThreads.map(t => t.agentId)).toEqual(['a', 'b']);
    const reversed = buildHexPlaceHovers([summary('hall', "Gem-cutter's hall (Hawkgate)"), summary('hawkgate', 'Hawkgate')], world());
    expect(reversed.get('3,4')!.locationName).toBe('Hawkgate');
  });

  it('a cavern keeps its kind but drops the street murmur', () => {
    const s = { ...summary('gullet', 'Broken Gullet'), hexCol: 5, hexRow: 5 };
    const h = buildHexPlaceHovers([s], world()).get('5,5')!;
    expect(h.kindWord).toBe('Cavern');
    expect(h.settled).toBe(false);
    expect(h.murmurs).toEqual([]);
  });
});

describe('a click on a city\'s hex opens the city', () => {
  it('the city, not its hall; open land opens nothing', () => {
    const g = world();
    expect(hexOwnPlaceId(g, 3, 4)).toBe('hawkgate');
    expect(hexOwnPlaceId(g, 9, 9)).toBeNull();
  });

  it('a hex with no settlement opens its land, where its places are picked', () => {
    expect(hexOwnPlaceId(world(), 5, 5)).toBeNull();
  });

  it('an undiscovered place or a waypoint is not opened', () => {
    const g = new WorldGraph();
    g.addNode({ id: 'w', type: 'location', name: 'Waypoint', properties: { locationSubtype: 'wilderness_waypoint', hexCol: 1, hexRow: 1 } });
    g.addNode({ id: 'r', type: 'location', name: 'Ruin', properties: { locationSubtype: 'ruins', hexCol: 2, hexRow: 2, discovered: false } });
    expect(hexOwnPlaceId(g, 1, 1)).toBeNull();
    expect(hexOwnPlaceId(g, 2, 2)).toBeNull();
  });
});
