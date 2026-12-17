import { describe, it, expect } from 'vitest';
import { createGodsCircleLayer, hexesInCircle } from '../scene/GodsCircleLayer';

describe('GodsCircleLayer', () => {
  it('covers one hex at radius 0 and seven at radius 1', () => {
    expect(hexesInCircle({ col: 5, row: 5 }, 0, 20, 20)).toHaveLength(1);
    expect(hexesInCircle({ col: 5, row: 5 }, 1, 20, 20)).toHaveLength(7);
    expect(hexesInCircle({ col: 5, row: 5 }, 2, 20, 20)).toHaveLength(19);
  });

  it('draws only the outer edge: 6 edges for one hex, 18 for a ring of seven', () => {
    const one = createGodsCircleLayer({ centre: { col: 5, row: 5 }, radius: 0 }, 20, 20);
    expect(one.edges).toBe(6);
    const seven = createGodsCircleLayer({ centre: { col: 6, row: 6 }, radius: 1 }, 20, 20);
    expect(seven.edges).toBe(18);
    one.dispose(); seven.dispose();
  });

  it('keeps to the grid at the map edge', () => {
    expect(hexesInCircle({ col: 0, row: 0 }, 1, 20, 20).length).toBeLessThan(7);
    expect(() => createGodsCircleLayer({ centre: { col: 0, row: 0 }, radius: 2 }, 20, 20)).not.toThrow();
  });
});
