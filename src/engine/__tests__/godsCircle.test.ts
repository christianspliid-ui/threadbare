import { describe, it, expect } from 'vitest';
import {
  CIRCLE_HAND_SCALE, GODS_CIRCLE_RADIUS_BY_RUNG, circleHandScaleFor, godsCircleRadiusForRung,
  godsCircleTooltip, readGodsCircle, standsInGodsCircle,
} from '../godsCircle';
import { CARD_ODDS_SCALE, cardOddsShift } from '../godsHandWeight';
import type { WorldGraph } from '../graph';

/** A graph with a god, its presence on one hex and a mortal on another. */
function world(presence: [number, number], mortal: [number, number]): WorldGraph {
  const nodes: Record<string, { id: string; properties: Record<string, unknown> }> = {
    loc_p: { id: 'loc_p', properties: { hexCol: presence[0], hexRow: presence[1] } },
    loc_m: { id: 'loc_m', properties: { hexCol: mortal[0], hexRow: mortal[1] } },
  };
  const out: Record<string, { target: string }[]> = { avatar: [{ target: 'loc_p' }], mortal: [{ target: 'loc_m' }] };
  return {
    getNode: (id: string) => nodes[id],
    getOutgoingEdges: (id: string, type?: string) => (type === 'located_at' ? out[id] ?? [] : []),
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

  it('reaches further at a higher rung', () => {
    const graph = world([5, 5], [5, 8]); // three hexes down the column
    expect(standsInGodsCircle(state(graph, 0), 'mortal')).toBe(false);
    expect(standsInGodsCircle(state(graph, 3), 'mortal')).toBe(true);
    expect(readGodsCircle(state(graph, 0), 'mortal')).toEqual({ inside: false, hexesOutside: 2 });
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
