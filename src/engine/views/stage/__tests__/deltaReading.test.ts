import { describe, expect, it } from 'vitest';
import { buildAftermathConsequences, deltaReadingFor } from '../buildAftermathConsequences';

describe('a row without a sentence says its size in words', () => {
  it('reads a gain and a loss by how many triangles are drawn', () => {
    expect(deltaReadingFor('gain', 1, false)).toBe('rose a little');
    expect(deltaReadingFor('loss', 3, false)).toBe('fell sharply');
  });

  it('reads a Reach as stronger or weaker', () => {
    expect(deltaReadingFor('gain', 2, true)).toBe('stronger');
    expect(deltaReadingFor('loss', 1, true)).toBe('a little weaker');
  });

  it('gives the path marker no reading, and falls back for an unknown count', () => {
    expect(deltaReadingFor('opens', 1, false)).toBeUndefined();
    expect(deltaReadingFor('gain', 9, false)).toBe('rose a little');
  });

  it('puts the reading on the chip the builder returns', () => {
    const chips = buildAftermathConsequences({
      changes: [{ id: 'c1', title: 'Word Spreads', kind: 'reputation', polarity: 'gain', detail: 'Word spreads.', direction: 'gain', magnitude: { ladder: 'reputation', band: 0 }, storyWeight: 'incidental' }],
      enrich: (text) => text,
      link: (_id, text) => ({ segments: [{ text }] }) as never,
    });
    expect(chips[0].delta?.reading).toBe('rose a little');
  });
});
