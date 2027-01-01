import { describe, it, expect } from 'vitest';
import {
  CIRCLE_HAND_SCALE, CIRCLE_HAND_SCALE_BY_RUNG, GODS_CIRCLE_PLACES_FOR_RADIUS, GODS_CIRCLE_RADIUS_BY_RUNG, circleGrowthLine, circleHandScaleFor,
  godsCircleRadius, godsCircleRadiusForPlaces, godsCircleRadiusForRung,
  godsCircleRoadTooltip, godsCircleTooltip, readCircleGrowth, readGodsCircle, readGodsCircleAtHex, standPresenceBeside, standsInGodsCircle,
  followStoodWith, readStanding, standWith, stoodWithId,
} from '../godsCircle';
import { WorldGraph as RealGraph } from '../graph';
import { CARD_ODDS_SCALE, cardOddsShift } from '../godsHandWeight';
import type { WorldGraph } from '../graph';

/** A graph with a god, its presence on one hex and a mortal on another. */
function world(presence: [number, number], mortal: [number, number], placesHeld = 0): WorldGraph {
  const nodes: Record<string, { id: string; type?: string; name?: string; properties: Record<string, unknown> }> = {
    loc_p: { id: 'loc_p', properties: { hexCol: presence[0], hexRow: presence[1] } },
    loc_m: { id: 'loc_m', properties: { hexCol: mortal[0], hexRow: mortal[1] } },
  };
  const held: { target: string; type: string }[] = [];
  for (let i = 0; i < placesHeld; i++) {
    nodes[`held_${i}`] = { id: `held_${i}`, type: 'location', name: `Held ${i}`, properties: { hexCol: 30 + i, hexRow: 30 } };
    held.push({ target: `held_${i}`, type: 'controls' });
  }
  const out: Record<string, { target: string }[]> = { avatar: [{ target: 'loc_p' }], mortal: [{ target: 'loc_m' }] };
  return {
    getNode: (id: string) => nodes[id],
    getOutgoingEdges: (id: string, type?: string) =>
      (type === 'located_at' ? out[id] ?? [] : type === undefined && id === 'god' ? held : []),
    getIncomingEdges: (id: string, type?: string) => (id === 'god' && type === 'avatar_of' ? [{ source: 'avatar' }] : []),
  } as unknown as WorldGraph;
}

const state = (graph: WorldGraph, rung: number) => ({ graph, ascendantId: 'god', godProgression: { rung } });

describe('the god\'s circle of influence', () => {
  it('grows with the rungs and never shrinks', () => {
    for (let r = 1; r < GODS_CIRCLE_RADIUS_BY_RUNG.length; r++) {
      expect(godsCircleRadiusForRung(r)).toBeGreaterThanOrEqual(godsCircleRadiusForRung(r - 1));
    }
    expect(godsCircleRadiusForRung(99)).toBe(GODS_CIRCLE_RADIUS_BY_RUNG[GODS_CIRCLE_RADIUS_BY_RUNG.length - 1]);
    expect(godsCircleRadiusForRung(Number.NaN)).toBe(GODS_CIRCLE_RADIUS_BY_RUNG[0]);
  });

  it('holds a mortal on the presence\'s own hex and loses one far away', () => {
    expect(standsInGodsCircle(state(world([5, 5], [5, 5]), 0), 'mortal')).toBe(true);
    expect(standsInGodsCircle(state(world([5, 5], [15, 5]), 0), 'mortal')).toBe(false);
    expect(circleHandScaleFor(state(world([5, 5], [5, 5]), 3), 'mortal')).toBe(CIRCLE_HAND_SCALE);
    // 2027-01-01: the hand grows with the god.
    expect(circleHandScaleFor(state(world([5, 5], [5, 5]), 0), 'mortal')).toBe(CIRCLE_HAND_SCALE_BY_RUNG[0]);
    expect(CIRCLE_HAND_SCALE_BY_RUNG[0]!).toBeLessThan(CIRCLE_HAND_SCALE);
    expect(circleHandScaleFor(state(world([5, 5], [5, 5]), 1), 'mortal')).toBe(CIRCLE_HAND_SCALE_BY_RUNG[1]);
    for (let i = 1; i < CIRCLE_HAND_SCALE_BY_RUNG.length; i++) expect(CIRCLE_HAND_SCALE_BY_RUNG[i]!).toBeGreaterThanOrEqual(CIRCLE_HAND_SCALE_BY_RUNG[i - 1]!);
    expect(circleHandScaleFor(state(world([5, 5], [15, 5]), 0), 'mortal')).toBe(1);
  });

  it('reaches further at a higher rung, once the god holds the places to fill it', () => {
    const graph = world([5, 5], [5, 8], GODS_CIRCLE_PLACES_FOR_RADIUS[3]); // three hexes down the column
    expect(standsInGodsCircle(state(graph, 0), 'mortal')).toBe(false);
    expect(standsInGodsCircle(state(graph, 3), 'mortal')).toBe(true);
    expect(readGodsCircle(state(graph, 0), 'mortal')).toMatchObject({ inside: false, hexesOutside: 2 });
  });

  it('a god who holds nothing stays small, whatever its rung', () => {
    const bare = state(world([5, 5], [5, 8]), 4);
    expect(godsCircleRadius(bare)).toBe(1);
    expect(readCircleGrowth(bare)).toEqual({ radius: 1, ceiling: 4, placesHeld: 0, placesToNext: GODS_CIRCLE_PLACES_FOR_RADIUS[2] });
    expect(standsInGodsCircle(bare, 'mortal')).toBe(false);
  });

  it('held places fill the circle only up to the season\'s ceiling', () => {
    const many = GODS_CIRCLE_PLACES_FOR_RADIUS[4] + 3;
    expect(godsCircleRadius(state(world([5, 5], [5, 5], many), 0))).toBe(GODS_CIRCLE_RADIUS_BY_RUNG[0]);
    expect(godsCircleRadius(state(world([5, 5], [5, 5], many), 2))).toBe(GODS_CIRCLE_RADIUS_BY_RUNG[2]);
    expect(readCircleGrowth(state(world([5, 5], [5, 5], many), 2)).placesToNext).toBeNull();
    expect(godsCircleRadius(state(world([5, 5], [5, 5], many), 4))).toBe(4);
  });

  it('asks for more places at each wider radius, and the first hex is free', () => {
    expect(GODS_CIRCLE_PLACES_FOR_RADIUS[1]).toBe(0);
    for (let r = 1; r < GODS_CIRCLE_PLACES_FOR_RADIUS.length; r++) {
      expect(GODS_CIRCLE_PLACES_FOR_RADIUS[r]).toBeGreaterThanOrEqual(GODS_CIRCLE_PLACES_FOR_RADIUS[r - 1]);
    }
    expect(godsCircleRadiusForPlaces(0)).toBe(1);
    expect(godsCircleRadiusForPlaces(Number.NaN)).toBe(1);
    expect(godsCircleRadiusForPlaces(999)).toBe(GODS_CIRCLE_PLACES_FOR_RADIUS.length - 1);
  });

  it('says in the hover what would widen the circle', () => {
    expect(circleGrowthLine({ radius: 1, ceiling: 3, placesHeld: 1, placesToNext: 1 })).toBe('It reaches 1 hex. Hold 1 more place to widen it.');
    expect(circleGrowthLine({ radius: 2, ceiling: 3, placesHeld: 2, placesToNext: 3 })).toBe('It reaches 2 hexes. Hold 3 more places to widen it.');
    expect(circleGrowthLine({ radius: 2, ceiling: 2, placesHeld: 9, placesToNext: null })).toBe('It reaches 2 hexes, as far as this season allows.');
  });

  it('is "outside" for anything unreadable', () => {
    expect(standsInGodsCircle(null, 'mortal')).toBe(false);
    expect(standsInGodsCircle(state(world([5, 5], [5, 5]), 0), 'nobody')).toBe(false);
    expect(circleHandScaleFor(undefined, 'mortal')).toBe(1);
  });

  it('scales a priced card and leaves a free card and a self-fitted step alone', () => {
    expect(cardOddsShift(0.1, {}, { essenceCost: 2 }, CIRCLE_HAND_SCALE)).toBeCloseTo(0.1 * CARD_ODDS_SCALE * CIRCLE_HAND_SCALE);
    expect(cardOddsShift(0.1, {}, { essenceCost: 2 })).toBeCloseTo(0.1 * CARD_ODDS_SCALE);
    expect(cardOddsShift(0.1, {}, { essenceCost: 0 }, CIRCLE_HAND_SCALE)).toBeCloseTo(0.1);
    expect(cardOddsShift(0.1, { handMaxTotalDelta: 0.9 }, { essenceCost: 2 }, CIRCLE_HAND_SCALE)).toBeCloseTo(0.1);
  });

  it('says in the hover where the mortal stands', () => {
    expect(godsCircleTooltip({ inside: true, hexesOutside: 0, scale: 1.5 }, 'Seren')).toContain('Seren stands inside it');
    expect(godsCircleTooltip({ inside: false, hexesOutside: 1, scale: 1.5 }, 'Seren')).toContain('1 hex outside');
    expect(godsCircleTooltip({ inside: false, hexesOutside: 4, scale: 1.5 }, 'Seren')).toContain('4 hexes outside');
  });
});

describe('a hex read against the circle', () => {
  it('reads a road\'s end as inside or so many hexes outside', () => {
    const s = state(world([5, 5], [5, 5]), 0);
    expect(readGodsCircleAtHex(s, { col: 5, row: 6 })).toMatchObject({ inside: true, hexesOutside: 0 });
    expect(readGodsCircleAtHex(s, { col: 5, row: 9 })).toMatchObject({ inside: false, hexesOutside: 3 });
    expect(readGodsCircleAtHex(s, null)).toBeNull();
    expect(readGodsCircleAtHex(null, { col: 1, row: 1 })).toBeNull();
  });

  it('says in the hover what moving the presence would buy', () => {
    expect(godsCircleRoadTooltip({ inside: true, hexesOutside: 0, scale: CIRCLE_HAND_SCALE })).toContain(`${CIRCLE_HAND_SCALE} times as far there`);
    expect(godsCircleRoadTooltip({ inside: false, hexesOutside: 1, scale: CIRCLE_HAND_SCALE })).toContain('1 hex outside it');
    expect(godsCircleRoadTooltip({ inside: false, hexesOutside: 4, scale: CIRCLE_HAND_SCALE })).toContain('4 hexes outside it');
  });
});

describe('the presence comes to stand beside the First', () => {
  function bondWorld(): RealGraph {
    const g = new RealGraph();
    g.addNode({ id: 'god', type: 'actor', name: 'God', properties: { actorType: 'ascendant' } });
    g.addNode({ id: 'presence', type: 'actor', name: 'Presence', properties: { actorType: 'individual' } });
    g.addNode({ id: 'grove', type: 'location', name: 'Sacred Grove', properties: { hexCol: 10, hexRow: 10 } });
    g.addNode({ id: 'town', type: 'location', name: 'Greyford', properties: { hexCol: 3, hexRow: 4 } });
    g.addNode({ id: 'inn', type: 'location', name: 'The Inn', properties: { parentLocationId: 'town' } });
    g.addNode({ id: 'first', type: 'actor', name: 'Mirael', properties: { actorType: 'individual' } });
    g.addEdge({ id: 'av', source: 'presence', target: 'god', type: 'avatar_of', properties: {} });
    g.addEdge({ id: 'p_at', source: 'presence', target: 'grove', type: 'located_at', properties: {} });
    g.addEdge({ id: 'f_at', source: 'first', target: 'inn', type: 'located_at', properties: {} });
    return g;
  }

  it('moves the presence to the location the First is in, not into the room', () => {
    const g = bondWorld();
    expect(standPresenceBeside(g, 'god', 'first')).toBe(true);
    expect(g.getOutgoingEdges('presence', 'located_at').map(e => e.target)).toEqual(['town']);
    expect(standsInGodsCircle({ graph: g, ascendantId: 'god', godProgression: { rung: 0 } }, 'first')).toBe(true);
    expect(standPresenceBeside(g, 'god', 'first')).toBe(false); // already there
  });

  it('stands with a held mortal, follows her, and lets go when told', () => {
    const g = bondWorld();
    g.addEdge({ id: 'th', source: 'god', target: 'first', type: 'thread', properties: {} });
    expect(stoodWithId(g, 'god')).toBeNull();
    expect(followStoodWith(g, 'god')).toBe(false);
    expect(standWith(g, 'god', 'first', 5)).toBe(true);
    expect(standWith(g, 'god', 'first', 6)).toBe(false); // already
    expect(stoodWithId(g, 'god')).toBe('first');
    expect(followStoodWith(g, 'god')).toBe(true);
    expect(g.getOutgoingEdges('presence', 'located_at').map(e => e.target)).toEqual(['town']);
    // One mortal, stood with: nothing to choose, so the rail shows no row.
    expect(readStanding({ graph: g, ascendantId: 'god', godProgression: { rung: 0 } })).toBeNull();
    // A second held mortal makes it a choice.
    g.addNode({ id: 'second', type: 'actor', name: 'Orsa', properties: { actorType: 'individual' } });
    g.addEdge({ id: 'th2', source: 'god', target: 'second', type: 'thread', properties: {} });
    expect(readStanding({ graph: g, ascendantId: 'god', godProgression: { rung: 0 } })?.choices.map(c => [c.name, c.standing])).toEqual([['Mirael', true], ['Orsa', false]]);
    expect(standWith(g, 'god', null, 7)).toBe(true);
    expect(stoodWithId(g, 'god')).toBeNull();
    expect(readStanding({ graph: g, ascendantId: 'god', godProgression: { rung: 0 } })?.withId).toBeNull();
  });

  it('no longer stands with a mortal who is not held', () => {
    const g = bondWorld();
    standWith(g, 'god', 'first', 1);
    expect(stoodWithId(g, 'god')).toBeNull();
  });

  it('leaves a walking presence and an unplaced mortal alone', () => {
    const walking = bondWorld();
    walking.updateNode('presence', { properties: { actorType: 'individual', movementState: { destinationId: 'x' } } });
    expect(standPresenceBeside(walking, 'god', 'first')).toBe(false);
    expect(walking.getOutgoingEdges('presence', 'located_at').map(e => e.target)).toEqual(['grove']);
    expect(standPresenceBeside(bondWorld(), 'god', 'nobody')).toBe(false);
  });
});
