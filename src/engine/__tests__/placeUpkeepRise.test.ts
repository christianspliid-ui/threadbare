/**
 * Each further claimed place costs more upkeep (2026-12-21), and the readout agrees with the charge.
 */
import { describe, it, expect } from 'vitest';
import { WorldGraph } from '../graph';
import {
  SOURCE_CONTROL_SUSTAIN,
  SOURCE_UPKEEP_RISE_PER_PLACE,
  SOURCE_DR_BASE,
  BASE_SOURCE_INCOME,
  SOURCE_FLOWERING_MULTIPLIER,
  sourceUpkeepAtRank,
  sourceUpkeepCosts,
} from '../../data/essence-sources';
import { chargeSourceUpkeep } from '../essenceSources';

const GOD = 'god';

function world(count: number): WorldGraph {
  const g = new WorldGraph();
  g.addNode({ id: GOD, type: 'actor', name: 'The God', properties: { actorType: 'ascendant', sphereAlignment: { primary: 'mind', secondary: 'spirit' } } });
  for (let i = 0; i < count; i += 1) {
    g.addNode({ id: `p${i}`, type: 'location', name: `Place ${i}`, properties: { locationSubtype: 'town', essenceSource: { kind: 'shrine', sphereAffinity: 'mind', sanctity: 0.3, tier: 'dormant', discoveredBy: GOD } } });
    g.addEdge({ id: `c${i}`, source: GOD, target: `p${i}`, type: 'controls', properties: {} });
  }
  return g;
}

describe('rising upkeep on claimed places', () => {
  it('charges the first place the base upkeep and each further place more', () => {
    expect(sourceUpkeepAtRank(0)).toBe(SOURCE_CONTROL_SUSTAIN);
    expect(sourceUpkeepAtRank(3)).toBeCloseTo(SOURCE_CONTROL_SUSTAIN + 3 * SOURCE_UPKEEP_RISE_PER_PLACE, 10);
    expect(sourceUpkeepCosts(3)).toHaveLength(3);
    expect(sourceUpkeepCosts(0)).toEqual([]);
  });

  it('takes from the pool exactly what the per-place costs add up to', () => {
    const pool = { mind: 20 };
    const out = chargeSourceUpkeep(world(4), GOD, 'mind', pool);
    const expected = sourceUpkeepCosts(4).reduce((s, c) => s + c, 0);
    expect(out.paid).toBe(4);
    expect(out.charged).toBeCloseTo(expected, 10);
    expect(pool.mind).toBeCloseTo(20 - expected, 10);
  });

  it('lets a fourth place in flower pay for itself in one sphere, and a sixth not', () => {
    if (SOURCE_UPKEEP_RISE_PER_PLACE === 0) return;
    // A god's places take the god's sphere, so the place at `rank` also pays SOURCE_DR_BASE^rank.
    const pays = (rank: number) => BASE_SOURCE_INCOME.shrine * SOURCE_FLOWERING_MULTIPLIER * Math.pow(SOURCE_DR_BASE, rank);
    expect(pays(3)).toBeGreaterThan(sourceUpkeepAtRank(3));
    expect(pays(5)).toBeLessThan(sourceUpkeepAtRank(5));
  });
});
