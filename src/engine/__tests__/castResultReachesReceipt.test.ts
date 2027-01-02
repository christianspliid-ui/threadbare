/**
 * Agent round 26: Piercing Gaze's result said only "Eye grew". The row naming what it read
 * was added after the ending was written, and the receipt reads the ending's rows.
 */
import { describe, expect, it } from 'vitest';
import { appendAftermathChanges } from '../unifiedActionResolution';
import type { EncounterAftermathChange, UnifiedAction } from '../../types/unifiedAction';

const row = (id: string): EncounterAftermathChange => ({ id, kind: 'trait', title: id, detail: id, polarity: 'info' }) as EncounterAftermathChange;

describe("a cast's own result", () => {
  it('leads the rows of an ending that is already written', () => {
    const action = {
      aftermathChanges: [row('grew')],
      aftermathSummary: { encounterId: 'x', outcome: 'success', overview: '', changes: [row('grew')] },
    } as unknown as UnifiedAction;
    const after = appendAftermathChanges(action, [row('read')]);
    expect(after.aftermathSummary?.changes?.map(c => c.id)).toEqual(['read', 'grew']);
    expect(after.aftermathChanges?.map(c => c.id)).toEqual(['grew', 'read']);
  });

  it('writes no ending where there is none yet', () => {
    expect(appendAftermathChanges({} as UnifiedAction, [row('read')]).aftermathSummary).toBeUndefined();
  });
});
