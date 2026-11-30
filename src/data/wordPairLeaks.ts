/**
 * The word-pair leak check (THR-2272): which covered player-facing strings name a
 * code word the registry marks `playerFacing: 'never'`.
 *
 * Built to stay low-noise (impediment #556): enrichment placeholders are stripped
 * before matching, a code word matches only as a whole word (`wealth` never matches
 * *Wealthy*, `cycle` never matches `cycleCount`), and only `'never'` words are hunted —
 * a code word that is also ordinary English carries `'allowed'` instead.
 *
 * Existing hits are held in a shrinking baseline (`word-pair-leak-baseline.json`),
 * not an exemption list: the test fails on any hit the baseline does not hold, and on
 * a baseline entry that no longer occurs, so the count can only go down.
 */
import { NEVER_PLAYER_FACING_CODE_WORDS } from './word-pairs';
import { collectCoveredPlayerProse, stripEnrichment, type PlayerProseEntry } from './playerProseSources';

/** A baseline key: `<source> · <path> · <code word>`. */
export type WordPairLeakKey = string;

export interface WordPairLeak {
  readonly key: WordPairLeakKey;
  readonly source: string;
  readonly path: string;
  readonly codeWord: string;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Whole-word, case-insensitive matcher for a code word. Word characters include `_`,
 * so `wealth_tier` is left to the THR-1085 snake_case sweep rather than counted twice.
 */
export function codeWordPattern(codeWord: string): RegExp {
  return new RegExp(`(?<![A-Za-z0-9_])${escapeRegExp(codeWord)}(?![A-Za-z0-9_])`, 'i');
}

/** The leaks in `entries` for `codeWords`, one per (entry, code word), sorted by key. */
export function findWordPairLeaks(
  entries: readonly PlayerProseEntry[] = collectCoveredPlayerProse(),
  codeWords: readonly string[] = NEVER_PLAYER_FACING_CODE_WORDS,
): WordPairLeak[] {
  const patterns = codeWords.map((codeWord) => ({ codeWord, pattern: codeWordPattern(codeWord) }));
  const leaks: WordPairLeak[] = [];
  for (const entry of entries) {
    const text = stripEnrichment(entry.text);
    for (const { codeWord, pattern } of patterns) {
      if (pattern.test(text)) {
        leaks.push({
          key: `${entry.source} · ${entry.path} · ${codeWord}`,
          source: entry.source,
          path: entry.path,
          codeWord,
        });
      }
    }
  }
  return leaks.sort((a, b) => a.key.localeCompare(b.key));
}

/** The baseline file's shape. */
export interface WordPairLeakBaseline {
  readonly note: string;
  readonly leaks: readonly WordPairLeakKey[];
}

/** Compare current leaks to the baseline: what is new (fails), and what is gone (shrink it). */
export function compareToBaseline(
  leaks: readonly WordPairLeak[],
  baseline: WordPairLeakBaseline,
): { added: WordPairLeakKey[]; gone: WordPairLeakKey[] } {
  const current = new Set(leaks.map((leak) => leak.key));
  const recorded = new Set(baseline.leaks);
  return {
    added: [...current].filter((key) => !recorded.has(key)).sort(),
    gone: [...recorded].filter((key) => !current.has(key)).sort(),
  };
}
