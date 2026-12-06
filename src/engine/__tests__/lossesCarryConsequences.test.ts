/**
 * A lost encounter never shows the win's ending, and always names what it left.
 * Christian, 2026-12-06: "Losses should be interesting and consequential in
 * moving the story forward. just failing with no consequence is boring."
 */
import { describe, it, expect } from 'vitest';
import { resolveAftermathVariant } from '../../types/unifiedAction';
import type { AftermathVariant, BranchAwareAftermathConfig } from '../../types/unifiedAction';
import { lossRowFor, LOSS_ROW_ID } from '../aftermathWords';

const gain = { id: 'c.win', kind: 'reputation', title: 'Praised', detail: 'The child walked.', polarity: 'gain' } as const;
const mixed = { id: 'c.either', kind: 'shell_state', title: 'Done', detail: 'The deal is done or it is not.', polarity: 'mixed' } as const;

function config(fallback: AftermathVariant): BranchAwareAftermathConfig {
  return { branchOnStep: 0, variants: {}, fallback };
}

describe('resolveAftermathVariant on a loss', () => {
  it('drops a win-shaped ending that has no loss band', () => {
    const resolved = resolveAftermathVariant(config({ overview: 'The child walked.', changes: [gain] }), [], 'failure');
    expect(resolved.overview).toBe('');
    expect(resolved.changes).toHaveLength(0);
  });

  it('keeps the win-shaped ending on a win', () => {
    const resolved = resolveAftermathVariant(config({ overview: 'The child walked.', changes: [gain] }), [], 'success');
    expect(resolved.overview).toBe('The child walked.');
  });

  it('keeps an ending written to hold either way', () => {
    const resolved = resolveAftermathVariant(config({ overview: 'The deal is done or it is not.', changes: [mixed] }), [], 'failure');
    expect(resolved.overview).toBe('The deal is done or it is not.');
  });

  it('borrows the nearest authored loss band before showing nothing', () => {
    const resolved = resolveAftermathVariant(
      config({ overview: 'The child walked.', changes: [gain], byOutcome: { failure: { overview: 'The child did not wake.' } } }),
      [],
      'critical_failure',
    );
    expect(resolved.overview).toBe('The child did not wake.');
  });
});

describe('lossRowFor', () => {
  const base = { actorId: 'a1', actorName: 'Kael', templateName: 'The Star Pilgrim' };

  it('names what a loss left when nothing else does', () => {
    const row = lossRowFor({ ...base, outcome: 'failure', changes: [] });
    expect(row?.id).toBe(LOSS_ROW_ID);
    expect(row?.polarity).toBe('loss');
    expect(row?.detail).toContain('Kael');
  });

  it('stays out of a win, and of a loss that already names a loss or opens a thread', () => {
    expect(lossRowFor({ ...base, outcome: 'success_at_cost', changes: [] })).toBeNull();
    expect(lossRowFor({ ...base, outcome: 'failure', changes: [{ polarity: 'loss', kind: 'trait' }] })).toBeNull();
    expect(lossRowFor({ ...base, outcome: 'failure', changes: [{ polarity: 'info', kind: 'future_hook' }] })).toBeNull();
  });

  it('carries no numeral', () => {
    expect(lossRowFor({ ...base, outcome: 'critical_failure', changes: [] })?.detail).not.toMatch(/\d/);
  });
});
