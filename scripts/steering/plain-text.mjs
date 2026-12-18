// `npm run text:plain`: where the game's text is ornate, file by file.
//
// Christian, 2026-12-17: the game's text should be "still fantasy evocative but less
// poetic and a little more practically fantasy in its wording", and interface text
// "more technical and easier to understand and less powerpoint slide talk".
//
// This reads every text file under `src/data/` and counts the marks of ornate writing in
// the strings a player can read: stock poetic words, a dash used for a dramatic turn,
// "not X but Y", "something" standing in for a noun, and slide-talk words. It prints the
// worst files first, which is the order to rewrite them in.
//
//   npm run text:plain                 the ranking
//   npm run text:plain -- --check      exit 1 if the total rose above the kept number
//   npm run text:plain -- --update     keep today's total as the number (only after it fell)
//   npm run text:plain -- --file src/data/omenTemplates.ts    every marked line of one file
//
// The count is a ratchet, like the type check: it may only fall. A mark is a hint, not
// a verdict. A peak moment may keep one image; the number only has to go down over time.
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = 'src/data';
const BASELINE_FILE = 'scripts/steering/plain-text-baseline.json';
/** Strings shorter than this are labels and ids, not prose. */
const MIN_PROSE_LENGTH = 25;
/** Files listed in the ranking. */
const RANKING_ROWS = 25;

/** Each mark: a name for the report and what it matches. Add a mark when played text shows a new habit. */
export const MARKS = [
  {
    name: 'stock poetic word',
    re: /\b(whisper\w*|shroud\w*|veil\w*|tapestr\w+|echo(?:es|ing|ed)?|eternal\w*|destin\w+|woven|weav\w+|the void|abyss\w*|embrace\w*|yearn\w*|beckon\w*|stirs?|stirring|murmur\w*|unravel\w*|shimmer\w*|ethereal|primal|inexorabl\w+|inevitabl\w+|profound\w*|luminous|radian\w+|ancient|timeless|fathomless|unknowable|ineffable|gossamer|ember\w*|smolder\w*|flicker\w*|guttering|hallowed|sorrow\w*|oblivion|dissolution|essence of|very (?:air|fabric|soul|heart|bones)|heart of|soul of|dance of|song of|weight of)\b/gi,
  },
  { name: 'dramatic dash', re: /\s[—–]\s|\w—\w/g },
  { name: 'not X but Y', re: /\bnot (?:a |an |the |by |in |with |as |to )?[\w' ]{2,30}(?:,| —| –) but\b|\bneither [\w' ]{2,30} nor\b/gi },
  { name: 'vague "something"', re: /\b[Ss]omething (?:has |had |is |was |in |about |stirs|ancient|old|deep|vast|green|dark|more|other|else)\b/g },
  { name: 'simile', re: /\b(?:like|as if|as though) (?:a|an|the|some|it)\b/gi },
  {
    name: 'slide talk',
    re: /\b(leverage\w*|synerg\w+|unlock\w*|empower\w*|optimi[sz]e\w*|robust|seamless\w*|holistic|elevate\w*|impactful|strategic\w*|key (?:driver|insight|factor)|journey of|at its core|landscape of|ecosystem|paradigm|actionable|stakeholder\w*|deep dive|game.changer|next level|best.in.class)\b/gi,
  },
];

function listFiles(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (name === '__tests__' || name === '__fixtures__' || name === 'content-eval') continue;
    if (statSync(full).isDirectory()) out.push(...listFiles(full));
    else if (name.endsWith('.ts') && !name.endsWith('.test.ts') && !name.endsWith('.d.ts')) out.push(full);
  }
  return out;
}

/** The prose strings of a source file: quoted text with a space in it, comments left out. */
export function proseStrings(source) {
  const code = source
    .replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '))
    .replace(/^\s*\/\/.*$/gm, '');
  const out = [];
  for (const m of code.matchAll(/(['"`])((?:\\.|(?!\1)[^\\\n])*)\1/g)) {
    const text = m[2].replace(/\\(['"`])/g, '$1');
    if (text.length < MIN_PROSE_LENGTH || !/\s/.test(text)) continue;
    // Paths, selectors and code-like strings are not prose.
    if (/^[\w./:@#-]+$/.test(text) || /^(?:import|export|src\/|Docs\/)/.test(text)) continue;
    out.push(text);
  }
  return out;
}

export function scoreText(text) {
  const hits = [];
  for (const mark of MARKS) for (const m of text.matchAll(mark.re)) hits.push({ mark: mark.name, word: m[0].trim() });
  return hits;
}

function scan() {
  const rows = [];
  for (const file of listFiles(ROOT)) {
    const strings = proseStrings(readFileSync(file, 'utf8'));
    if (!strings.length) continue;
    let marks = 0;
    let marked = 0;
    for (const s of strings) {
      const n = scoreText(s).length;
      marks += n;
      if (n) marked++;
    }
    rows.push({ file, strings: strings.length, marked, marks });
  }
  return rows;
}

const args = process.argv.slice(2);
const fileArg = args.includes('--file') ? args[args.indexOf('--file') + 1] : null;

if (fileArg) {
  for (const s of proseStrings(readFileSync(fileArg, 'utf8'))) {
    const hits = scoreText(s);
    if (hits.length) console.log(`[${hits.map(h => h.word).join(', ')}] ${s}`);
  }
  process.exit(0);
}

const rows = scan();
const total = rows.reduce((n, r) => n + r.marks, 0);
const strings = rows.reduce((n, r) => n + r.strings, 0);
const marked = rows.reduce((n, r) => n + r.marked, 0);

if (args.includes('--update')) {
  writeFileSync(BASELINE_FILE, `${JSON.stringify({ marks: total, markedLines: marked, lines: strings }, null, 2)}\n`);
  console.log(`text:plain: kept ${total} marks on ${marked} of ${strings} lines as the number to beat.`);
  process.exit(0);
}

if (args.includes('--check')) {
  const kept = JSON.parse(readFileSync(BASELINE_FILE, 'utf8')).marks;
  if (total > kept) {
    console.error(`text:plain: FAIL. Ornate marks rose from ${kept} to ${total}. Run \`npm run text:plain\` to see where, and reword the new lines plainly (.claude/skills/prose-content/SKILL.md).`);
    process.exit(1);
  }
  console.log(`text:plain: OK. ${total} ornate marks (the kept number is ${kept}).${total < kept ? ' It fell: run `npm run text:plain -- --update`.' : ''}`);
  process.exit(0);
}

rows.sort((a, b) => b.marks - a.marks);
console.log(`${total} ornate marks on ${marked} of ${strings} lines of player text (${Math.round((100 * marked) / strings)}% of lines carry one).\n`);
console.log('marks  lines  marked  file');
for (const r of rows.slice(0, RANKING_ROWS)) {
  console.log(`${String(r.marks).padStart(5)}  ${String(r.strings).padStart(5)}  ${String(Math.round((100 * r.marked) / r.strings)).padStart(5)}%  ${r.file}`);
}
