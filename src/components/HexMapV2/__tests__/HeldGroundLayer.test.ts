import { describe, it, expect } from 'vitest';
import { createHeldGroundLayer, heldGroundHexes, HELD_GROUND_LAYER_NAME } from '../scene/HeldGroundLayer';

describe('HeldGroundLayer', () => {
  it('draws nothing when nothing is held', () => {
    const layer = createHeldGroundLayer({ places: [], reach: 1 }, 20, 20);
    expect(layer.edges).toBe(0);
    expect(layer.group.name).toBe(HELD_GROUND_LAYER_NAME);
    layer.dispose();
  });

  it('outlines one place and its ring: 7 hexes, 18 outer edges', () => {
    const vm = { places: [{ col: 10, row: 10 }], reach: 1 };
    expect(heldGroundHexes(vm, 20, 20)).toHaveLength(7);
    const layer = createHeldGroundLayer(vm, 20, 20);
    expect(layer.edges).toBe(18);
    layer.dispose();
  });

  it('joins two neighbouring places into one outline', () => {
    const one = createHeldGroundLayer({ places: [{ col: 10, row: 10 }], reach: 1 }, 20, 20);
    const two = createHeldGroundLayer({ places: [{ col: 10, row: 10 }, { col: 10, row: 11 }], reach: 1 }, 20, 20);
    expect(heldGroundHexes({ places: [{ col: 10, row: 10 }, { col: 10, row: 11 }], reach: 1 }, 20, 20)).toHaveLength(10);
    expect(two.edges).toBeLessThan(one.edges * 2);
    one.dispose(); two.dispose();
  });
});
