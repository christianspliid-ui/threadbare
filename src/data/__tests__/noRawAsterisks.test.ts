import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Agent round 23: "Hedor is *marked*." reached the screen with its asterisks. Nothing in the
// game draws *emphasis*, so story text must not carry it.
const FILES = [
  'meeting-dilemma-library.ts',
  'encounters/the-comet-at-the-turning.ts',
  'encounters/apotheosis-ascension.ts',
];
const EMPHASIS = /(?<![*/\w])\*([A-Za-z][^*\n]{0,80}?[A-Za-z.!?']|[A-Za-z])\*(?![*/\w])/;

describe('story text carries no raw asterisks', () => {
  it.each(FILES)('%s', (file) => {
    const lines = readFileSync(join(__dirname, '..', file), 'utf8').split('\n');
    const hits = lines
      .map((line, i) => ({ line, n: i + 1 }))
      .filter(({ line }) => !/^\s*(\*|\/\/|\/\*)/.test(line) && EMPHASIS.test(line))
      .map(({ n }) => n);
    expect(hits).toEqual([]);
  });
});
