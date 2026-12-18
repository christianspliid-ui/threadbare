import { describe, it, expect } from 'vitest';
import * as heldGround from '../heldGround';
import { HELD_GROUND_EASE, HELD_GROUND_REACH, heldGroundTooltip } from '../heldGround';
import { HELD_STORY_DIFFICULTY_RISE } from '../godsHandWeight';

describe('held ground', () => {
  it('never eases a held story by more than the rise it carries', () => {
    expect(HELD_GROUND_EASE).toBeGreaterThan(0);
    expect(HELD_GROUND_EASE).toBeLessThanOrEqual(HELD_STORY_DIFFICULTY_RISE);
    expect(HELD_GROUND_REACH).toBeGreaterThanOrEqual(0);
  });

  it('reads nothing from an unreadable graph', () => {
    const broken = { getOutgoingEdges: () => { throw new Error('x'); }, getIncomingEdges: () => { throw new Error('x'); }, getNode: () => undefined } as never;
    expect(heldGround.heldPlaces(broken, 'god')).toEqual([]);
    expect(heldGround.readHeldGround(broken, 'god', 'mortal')).toBeNull();
    expect(heldGround.heldGroundEaseFor(broken, 'mortal')).toBe(0);
  });

  it('names the place, the keeper and the distance in the hover', () => {
    const place = { placeId: 'p', placeName: 'Stonebridge', keeperId: 'k', hex: { col: 0, row: 0 } };
    expect(heldGroundTooltip({ on: true, place, distance: 0 }, 'Kael', 'Mirael'))
      .toBe('Kael is at Stonebridge, which Mirael holds. Story steps are easier here.');
    expect(heldGroundTooltip({ on: false, place, distance: 3 }, 'Kael', null))
      .toBe('Kael is 3 hexes from Stonebridge, which you hold. Story steps are easier for a mortal there.');
    expect(heldGroundTooltip({ on: true, place, distance: 1 }, 'Kael', 'Kael'))
      .toBe('Kael is beside Stonebridge, held in their own name. Story steps are easier here.');
  });

  it('finds the held place a road ends beside, and none when it ends far off', () => {
    const nodes: Record<string, unknown> = {
      near: { id: 'near', type: 'location', name: 'Stonebridge', properties: { hexCol: 4, hexRow: 4 } },
      far: { id: 'far', type: 'location', name: 'Blackwood', properties: { hexCol: 20, hexRow: 20 } },
    };
    const graph = {
      getNode: (id: string) => nodes[id],
      getOutgoingEdges: (id: string) => (id === 'god' ? [{ target: 'near', type: 'controls' }, { target: 'far', type: 'controls' }] : []),
      getIncomingEdges: () => [],
    } as never;
    expect(heldGround.heldGroundAtHex(graph, 'god', { col: 4, row: 5 })?.placeName).toBe('Stonebridge');
    expect(heldGround.heldGroundAtHex(graph, 'god', { col: 10, row: 10 })).toBeNull();
    expect(heldGround.heldGroundAtHex(graph, 'god', null)).toBeNull();
    expect(heldGround.heldGroundRoadTooltip({ placeId: 'near', placeName: 'Stonebridge', keeperId: 'god', hex: { col: 4, row: 4 } }))
      .toBe('This road ends on held ground, by Stonebridge. Story steps are easier there.');
  });
});
