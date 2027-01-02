/**
 * The god's own claim makes held ground: First Devotion (`consecrate_source`) binds a
 * place to the god with a `controls` edge, and `heldPlaces` reads that edge.
 */
import { describe, it, expect } from 'vitest';
import { WorldGraph } from '../graph';
import { executeGraphOps, resetOpCounter } from '../graphOpExecutor';
import type { GraphOpContext } from '../../types/graphOp';
import { heldPlaces } from '../heldGround';
import { cardReachHexes, castRangeFigure, castRangeOf, CAST_RANGE_CIRCLE_MARK, CAST_RANGE_TOOLTIP } from '../../data/card-reach-content';
import { GODS_CIRCLE_MARK, GODS_CIRCLE_RADIUS_BY_RUNG } from '../godsCircle';

const god = 'asc.player';
const place = 'loc.peak';

describe('a place the god claims is held ground', () => {
  it('consecrating a place puts it among the held places, kept by the god', () => {
    const graph = new WorldGraph();
    resetOpCounter();
    graph.addNode({ id: god, type: 'actor', name: 'The Verdant One', properties: { actorType: 'ascendant', sphereAlignment: { primary: 'life', secondary: 'spirit' } } });
    graph.addNode({ id: place, type: 'location', name: 'Sky-Peak', properties: { locationType: 'location', hexCol: 4, hexRow: 7 } });
    expect(heldPlaces(graph, god)).toEqual([]);
    const ctx: GraphOpContext = { actorId: god, targetId: place, locationId: place, tick: 1 };
    executeGraphOps(graph, [{ op: 'consecrate_source', nodeId: '$target' }], ctx);
    expect(heldPlaces(graph, god)).toEqual([{ placeId: place, placeName: 'Sky-Peak', keeperId: god, hex: { col: 4, row: 7 } }]);
  });
});

describe('the place-holding cards land inside the circle', () => {
  const cards = ['loc.consecrate_source', 'loc.claim_source', 'loc.sanctify_source', 'loc.defend_source'];

  it('reads the circle for its hexes, and the god\'s own hex when the circle is unknown', () => {
    for (const id of cards) {
      expect(castRangeOf(id)).toBe('circle');
      expect(cardReachHexes(id)).toBe(0);
      for (const radius of GODS_CIRCLE_RADIUS_BY_RUNG) expect(cardReachHexes(id, radius)).toBe(radius);
      expect(cardReachHexes(id, Number.NaN)).toBe(0);
    }
  });

  it('leaves every other range alone whatever the circle is', () => {
    expect(cardReachHexes('hex.smite', 4)).toBe(2);
    expect(cardReachHexes('scry_agent', 4)).toBeNull();
    expect(cardReachHexes('a.card.nobody.listed', 4)).toBe(0);
  });

  it('shows the circle\'s own mark and says so in the hover', () => {
    expect(CAST_RANGE_CIRCLE_MARK).toBe(GODS_CIRCLE_MARK);
    expect(castRangeFigure('circle')).toBe(GODS_CIRCLE_MARK);
    expect(CAST_RANGE_TOOLTIP.circle).toMatch(/^Lands anywhere inside your circle of influence, and wherever .* deep thread/);
  });
});
