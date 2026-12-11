/**
 * Dashboards 2026-12-10 — upkeep is drawn from the fullest pool, so the first sphere
 * (which pays every card without a sphere of its own) is not emptied by holding ground.
 */
import { describe, expect, it } from 'vitest';
import { spreadUpkeep, upkeepSphere } from '../upkeepSphere';

describe('upkeepSphere', () => {
  it('draws from the fullest pool, ties to the first sphere', () => {
    expect(upkeepSphere({ mind: 2, life: 17, spirit: 23 }, 'mind')).toBe('spirit');
    expect(upkeepSphere({ mind: 5, life: 5 }, 'mind')).toBe('mind');
    expect(upkeepSphere(undefined, 'mind')).toBe('mind');
  });

  it('spreads a run of charges over the pools as they empty', () => {
    const pool = { mind: 2, life: 4, spirit: 4.5 };
    expect(spreadUpkeep(pool, 'mind', [1, 1, 1])).toEqual({ spirit: 2, life: 1 });
    expect(pool).toEqual({ mind: 2, life: 4, spirit: 4.5 });
  });
});
