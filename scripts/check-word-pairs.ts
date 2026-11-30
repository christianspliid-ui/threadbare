/**
 * THR-2272 — print the word-pair leak count, and shrink the baseline.
 *
 *   npm run check:word-pairs              # print the count; exit 1 on a new leak or a stale entry
 *   npm run check:word-pairs -- --update  # drop baseline entries that no longer occur (never adds)
 *
 * The count is the number the weekly retrospective tracks. The baseline is
 * shrink-only: `--update` refuses to record a new leak — fix it with the game word
 * from `src/data/word-pairs.ts` instead.
 */
import fs from 'node:fs';
import path from 'node:path';
import { findWordPairLeaks, compareToBaseline, type WordPairLeakBaseline } from '../src/data/wordPairLeaks';

const BASELINE_PATH = path.resolve(process.cwd(), 'word-pair-leak-baseline.json');

const baseline = JSON.parse(fs.readFileSync(BASELINE_PATH, 'utf-8')) as WordPairLeakBaseline;
const leaks = findWordPairLeaks();
const { added, gone } = compareToBaseline(leaks, baseline);

console.log(`word-pair leaks: ${leaks.length} (baseline ${baseline.leaks.length})`);
for (const leak of leaks) console.log(`  ${leak.key}`);

if (added.length > 0) {
  console.error(`\n${added.length} new leak(s) — use the game word, do not baseline them:`);
  for (const key of added) console.error(`  + ${key}`);
}

if (process.argv.includes('--update')) {
  if (gone.length > 0) {
    const kept = baseline.leaks.filter((key) => !gone.includes(key));
    fs.writeFileSync(BASELINE_PATH, `${JSON.stringify({ ...baseline, leaks: kept }, null, 2)}\n`);
    console.log(`baseline shrunk by ${gone.length} → ${kept.length}`);
  } else {
    console.log('baseline already current');
  }
  process.exit(added.length > 0 ? 1 : 0);
}

if (gone.length > 0) {
  console.error(`\n${gone.length} baseline entr(y/ies) no longer occur — run with -- --update to shrink:`);
  for (const key of gone) console.error(`  - ${key}`);
}
process.exit(added.length > 0 || gone.length > 0 ? 1 : 0);
