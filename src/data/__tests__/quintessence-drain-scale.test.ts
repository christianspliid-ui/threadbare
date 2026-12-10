/**
 * Quintessence runs 0–1 and passive regen is 0.002 a tick, so a per-tick drain or
 * gain on a reward must be of that order. Mark of Debt once drained 1 a tick: the
 * first time a loss gave its bearer a quintessence bar, it emptied in one tick and
 * broke them (2026-12-10).
 */
import { describe, it, expect } from 'vitest';
import { REWARD_POSSESSIONS, REWARD_CONDITIONS, REWARD_BESTOWED_POWERS } from '../reward-attachment-catalog';
import { QUINTESSENCE_PASSIVE_REGEN } from '../../types/quintessence';

/** No per-tick quintessence effect may move more than this many ticks of passive regen. */
const MAX_PER_TICK_IN_REGENS = 5;

describe('per-tick quintessence effects are on the 0–1 scale', () => {
  it('no reward drains or restores more than a few ticks of regen per tick', () => {
    const bad: string[] = [];
    for (const node of [...REWARD_POSSESSIONS, ...REWARD_CONDITIONS, ...REWARD_BESTOWED_POWERS]) {
      const effects = (node.properties as { effects?: Array<Record<string, unknown>> }).effects ?? [];
      for (const e of effects) {
        if (e.type !== 'resource_manipulate' || e.resource !== 'quintessence' || e.mode !== 'per_tick') continue;
        if (Math.abs(Number(e.amount)) > QUINTESSENCE_PASSIVE_REGEN * MAX_PER_TICK_IN_REGENS) bad.push(`${node.id}: ${e.amount}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
