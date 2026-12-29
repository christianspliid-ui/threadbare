import { describe, it, expect } from 'vitest';
import { leanPayment } from '../crossroads';
import type { GameState } from '../../types/gameState';

/** A god of life and death with the given pools. */
function stateWith(pool: Record<string, number>) {
  return {
    ascendantId: 'god',
    essencePool: pool,
    graph: { getNode: () => ({ properties: { sphereAlignment: { primary: 'life', secondary: 'death' } } }) },
  } as unknown as Pick<GameState, 'graph' | 'ascendantId' | 'essencePool'>;
}

describe('leanPayment', () => {
  it('pays from the reach sphere when it holds the price', () => {
    expect(leanPayment(stateWith({ spirit: 5, life: 20 }), 'spirit', 3)).toEqual({ sphere: 'spirit', cost: 3, affordable: true });
  });
  it('falls back to the fullest pool outside the god\'s own spheres', () => {
    expect(leanPayment(stateWith({ spirit: 0, life: 20, energy: 6, mind: 4 }), 'spirit', 3)).toEqual({ sphere: 'energy', cost: 3, affordable: true });
  });
  it('falls back to the fullest pool of all when no outside pool can pay', () => {
    expect(leanPayment(stateWith({ spirit: 0, life: 20, energy: 1 }), 'spirit', 3)).toEqual({ sphere: 'life', cost: 3, affordable: true });
  });
  it('is unaffordable in the reach sphere when no pool can pay', () => {
    expect(leanPayment(stateWith({ spirit: 1, life: 2 }), 'spirit', 3)).toEqual({ sphere: 'spirit', cost: 3, affordable: false });
  });
});
