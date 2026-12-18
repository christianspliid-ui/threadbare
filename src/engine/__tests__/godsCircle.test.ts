import { describe, it, expect } from 'vitest';
import {
  CIRCLE_HAND_SCALE, GODS_CIRCLE_PLACES_FOR_RADIUS, GODS_CIRCLE_RADIUS_BY_RUNG, circleGrowthLine, circleHandScaleFor,
  godsCircleRadius, godsCircleRadiusForPlaces, godsCircleRadiusForRung,
  godsCircleTooltip, readCircleGrowth, readGodsCircle, standsInGodsCircle,
} from '../godsCircle';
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
    expect(circleHandScaleFor(state(world([5, 5], [5, 5]), 0), 'mortal')).toBe(CIRCLE_HAND_SCALE);
    expect(circleHandScaleFor(state(world([5, 5], [15, 5]), 0), 'mortal')).toBe(1);
  });

  it('reaches further at a higher rung, once the god holds the places to fill it', () => {
    const graph = world([5, 5], [5, 8], GODS_CIRCLE_PLACES_FOR_RADIUS[3]); // three hexes down the column
    expect(standsInGodsCircle(state(graph, 0), 'mortal')).toBe(false);
    expect(standsInGodsCircle(state(graph, 3), 'mortal')).toBe(true);
    expect(readGodsCircle(state(graph, 0), 'mortal')).toEqual({ inside: false, hexesOutside: 2 });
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
    expect(godsCircleTooltip({ inside: true, hexesOutside: 0 }, 'Seren')).toContain('Seren stands inside it');
    expect(godsCircleTooltip({ inside: false, hexesOutside: 1 }, 'Seren')).toContain('1 hex outside');
    expect(godsCircleTooltip({ inside: false, hexesOutside: 4 }, 'Seren')).toContain('4 hexes outside');
  });
});
