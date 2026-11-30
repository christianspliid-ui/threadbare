/**
 * THR-2272 — the word-pair registry (game word ↔ code word) and its player-text leak
 * check. Registry: `src/data/word-pairs.ts`. Leak finder: `src/data/wordPairLeaks.ts`.
 * Baseline: `word-pair-leak-baseline.json` (repo root), shrink-only; count and
 * shrink with `npm run check:word-pairs` (`-- --update` after fixing a leak).
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { WORD_PAIRS, NEVER_PLAYER_FACING_CODE_WORDS } from '../word-pairs';
import { WORLD_OBJECT_KINDS } from '../world-objects';
import { DOMINION_BAND_WORDS } from '../dominion-content';
import {
  findWordPairLeaks,
  compareToBaseline,
  type WordPairLeakBaseline,
} from '../wordPairLeaks';
import { collectCoveredPlayerProse, type PlayerProseEntry } from '../playerProseSources';
import { ulTermProblem } from './helpers/ulTermResolver';

const BASELINE_PATH = path.resolve(__dirname, '..', '..', '..', 'word-pair-leak-baseline.json');
const baseline = JSON.parse(fs.readFileSync(BASELINE_PATH, 'utf-8')) as WordPairLeakBaseline;

describe('THR-2272 — the word-pair registry', () => {
  it('has unique ids and a non-empty game word, code word and note on every row', () => {
    expect(new Set(WORD_PAIRS.map((pair) => pair.id)).size).toBe(WORD_PAIRS.length);
    for (const pair of WORD_PAIRS) {
      expect(pair.gameWord.trim(), pair.id).not.toBe('');
      expect(pair.codeWords.length, pair.id).toBeGreaterThan(0);
      expect(pair.note.trim(), pair.id).not.toBe('');
    }
  });

  it('names a ulTerm that resolves to a real heading in a real shard on every row', () => {
    const broken = WORD_PAIRS
      .map((pair) => ({ id: pair.id, problem: ulTermProblem(pair.ulTerm) }))
      .filter((row) => row.problem !== null)
      .map((row) => `${row.id}: ${row.problem}`);
    expect(broken, 'ulTerm values that do not resolve to a UL heading').toEqual([]);
  });

  it('fails on a dangling ulTerm (the resolver is not vacuous)', () => {
    expect(ulTermProblem('Agents.md#no-such-term-thr2272')).toMatch(/no heading/);
    expect(ulTermProblem('Nowhere.md#means')).toMatch(/no shard/);
    expect(ulTermProblem('Agents.md')).toMatch(/malformed/);
    expect(ulTermProblem('Agents.md#means')).toBeNull();
  });

  it('shares no code word with the world-object registry', () => {
    // A world kind pairs its game word with its id and the discriminator values it
    // claims, wherever those differ from the game word. Those pairs live there; a
    // second row here would be the drift this registry exists to stop.
    const worldCodeWords = new Set<string>();
    for (const kind of WORLD_OBJECT_KINDS) {
      const game = kind.gameWord.toLowerCase();
      const words: string[] = [kind.id];
      if (kind.shape.kind === 'node') {
        words.push(...(kind.shape.discriminator?.values ?? []));
        if (kind.shape.refines) words.push(kind.shape.refines.value);
      }
      for (const word of words) if (word.toLowerCase() !== game) worldCodeWords.add(word.toLowerCase());
    }
    const shared = WORD_PAIRS.flatMap((pair) =>
      pair.codeWords.filter((word) => worldCodeWords.has(word.toLowerCase())).map((word) => `${pair.id}: ${word}`));
    expect(shared).toEqual([]);
  });

  it('reads band ladders from their typed source rather than restating them', () => {
    const byId = new Map(WORD_PAIRS.map((pair) => [pair.id, pair]));
    // Dominion has a typed constant: the registry's words are exactly its values.
    expect(new Set(byId.get('dominion')?.bandWords)).toEqual(new Set(Object.values(DOMINION_BAND_WORDS)));
    // The classifier-derived ladders found every rung (a probe that missed a
    // threshold would silently drop a word).
    expect(byId.get('means')?.bandWords).toHaveLength(5);
    expect(byId.get('heat')?.bandWords).toHaveLength(3);
    expect(byId.get('group_cohesion')?.bandWords).toHaveLength(4);
    expect(byId.get('memory_word')?.bandWords).toHaveLength(3);
  });
});

describe('THR-2272 — no never-player-facing code word reaches a covered player surface', () => {
  const corpus = collectCoveredPlayerProse();
  const leaks = findWordPairLeaks(corpus);

  it('sweeps a non-empty corpus from every covered source (guards against a vacuous pass)', () => {
    expect(corpus.filter((entry) => entry.source === 'action-templates').length).toBeGreaterThan(400);
    expect(corpus.filter((entry) => entry.source === 'ui-content').length).toBeGreaterThan(300);
    expect(NEVER_PLAYER_FACING_CODE_WORDS.length).toBeGreaterThan(0);
  });

  it('adds no leak the baseline does not hold, and the baseline holds no leak that is gone', () => {
    const { added, gone } = compareToBaseline(leaks, baseline);
    // eslint-disable-next-line no-console
    console.info(`[word-pairs] leak count ${leaks.length} (baseline ${baseline.leaks.length})`);
    expect(added, 'new player-text leaks of a never-player-facing code word — use the game word (src/data/word-pairs.ts)').toEqual([]);
    expect(gone, 'leaks fixed but still in the baseline — shrink it: npm run check:word-pairs -- --update').toEqual([]);
  });

  it('catches a planted leak, beside a placeholder, as a whole word only', () => {
    const planted: PlayerProseEntry[] = [
      { source: 'planted', path: 'a', text: '{name} remembers the last cycle of the world.' },
      { source: 'planted', path: 'b', text: 'A {cycle} placeholder is not prose.' },
      { source: 'planted', path: 'c', text: 'The bicycle and the cycles are other words.' },
      { source: 'planted', path: 'd', text: 'Its degradation is plain to see.' },
    ];
    expect(findWordPairLeaks(planted, ['cycle', 'degradation']).map((leak) => leak.key)).toEqual([
      'planted · a · cycle',
      'planted · d · degradation',
    ]);
  });

  it('reports a new leak against the recorded baseline', () => {
    const planted = findWordPairLeaks(
      [{ source: 'planted', path: 'x', text: 'A new cycle dawns.' }],
      ['cycle'],
    );
    expect(compareToBaseline(planted, baseline).added).toEqual(['planted · x · cycle']);
  });
});
