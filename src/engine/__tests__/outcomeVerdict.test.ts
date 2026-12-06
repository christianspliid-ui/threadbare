/**
 * The aftermath's headline says the ending in a word or three, in the same
 * words as the sentence under it (Spliid, 2026-12-06: the aftermath should
 * land as a payoff, good or bad).
 */
import { describe, it, expect } from 'vitest';
import { outcomeVerdict, outcomeSentence } from '../aftermathWords';

describe('outcomeVerdict', () => {
  it('names a win, a costly win and a loss, each with its tone', () => {
    expect(outcomeVerdict('success')).toEqual({ word: 'Won', tone: 'gain' });
    expect(outcomeVerdict('critical_success')).toEqual({ word: 'Won outright', tone: 'gain' });
    expect(outcomeVerdict('success_at_cost')?.tone).toBe('cost');
    expect(outcomeVerdict('failure')).toEqual({ word: 'Lost', tone: 'loss' });
    expect(outcomeVerdict('critical_failure')).toEqual({ word: 'Lost badly', tone: 'loss' });
  });

  it('uses the words of the ending sentence', () => {
    const verdict = outcomeVerdict('success_at_cost')!.word.toLowerCase();
    expect(outcomeSentence('Kael', 'Bridge Toll', 'success_at_cost')).toBe(`Kael ${verdict.replace('won', 'won Bridge Toll')}.`);
  });

  it('has no headline for an ending that is not known', () => {
    expect(outcomeVerdict(undefined)).toBeUndefined();
  });
});
