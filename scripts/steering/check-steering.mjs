// `npm run check:steering`: NEXT.md, the scorecard and the builds file must agree.
// Fails when the one list grows past ten goals, a goal does not say how it is met,
// a goal or a build names a scorecard row that does not exist, or NEXT.md grows a
// second list of findings beside the goals.
import { readFileSync } from 'node:fs';
import { BUILDS_FILE, BY_EYE_WORDS, MAX_GOALS, NEXT_FILE, readBuilds, readEvalIds, readGoals } from './read-steering.mjs';

/** NEXT.md holds what is open, not history. It was 31 KB when nobody could steer by it. */
const NEXT_MAX_BYTES = 18_000;
/** The only sections NEXT.md may have. A new finding goes under a goal, not into a new section. */
const NEXT_SECTIONS = ['Goals', 'Watched, not worked on', 'Small things seen, not yet fixed', "The director's loop", 'Housekeeping (not player-facing, do when cheap)'];
const VERDICTS = ['no', 'maybe-no', 'maybe', 'maybe-yes', 'yes'];

const problems = [];
const text = readFileSync(NEXT_FILE, 'utf8');
const goals = readGoals(text);
const evalIds = new Set(readEvalIds());

if (!goals.length) problems.push(`${NEXT_FILE}: no goals found under "## Goals".`);
if (goals.length > MAX_GOALS) problems.push(`${NEXT_FILE}: ${goals.length} goals; the list allows ${MAX_GOALS}. Delete a met goal or merge two.`);
goals.forEach((g, i) => {
  if (g.n !== i + 1) problems.push(`${NEXT_FILE}: goal "${g.title}" is numbered ${g.n}; expected ${i + 1}.`);
  for (const field of ['metWhen', 'now', 'next']) if (!g[field]) problems.push(`${NEXT_FILE}: goal ${g.n} has no "${{ metWhen: 'Met when', now: 'Now', next: 'Next' }[field]}" line.`);
  if (!g.evals.length && !BY_EYE_WORDS.some(w => g.byEye.toLowerCase().includes(w))) problems.push(`${NEXT_FILE}: goal ${g.n} "Scorecard" line names no row in backticks and does not say "by picture" or "by play".`);
  for (const id of g.evals) if (!evalIds.has(id)) problems.push(`${NEXT_FILE}: goal ${g.n} names scorecard row \`${id}\`, which public/dashboards/evals.js does not define.`);
});
for (const m of text.matchAll(/^## (.+)$/gm)) if (!NEXT_SECTIONS.includes(m[1].trim())) problems.push(`${NEXT_FILE}: section "${m[1]}" is a second list. Put its items under a goal or into "Small things".`);
const bytes = Buffer.byteLength(text);
if (bytes > NEXT_MAX_BYTES) problems.push(`${NEXT_FILE}: ${bytes} bytes; the limit is ${NEXT_MAX_BYTES}. Delete what is done; git keeps it.`);

let buildsRaw = null;
try { buildsRaw = JSON.parse(readFileSync(BUILDS_FILE, 'utf8')); } catch (e) { problems.push(`${BUILDS_FILE}: not readable JSON (${e.message}).`); }
if (buildsRaw) for (const b of readBuilds()) {
  if (!b.build || !b.date) problems.push(`${BUILDS_FILE}: a build has no "build" or "date".`);
  for (const id of b.aimed ?? []) if (!evalIds.has(id)) problems.push(`${BUILDS_FILE}: build ${b.build} aimed at \`${id}\`, which is not a scorecard row.`);
  if (b.verdict != null && !VERDICTS.includes(b.verdict)) problems.push(`${BUILDS_FILE}: build ${b.build} has verdict "${b.verdict}"; use one of ${VERDICTS.join(', ')} or null.`);
}

if (problems.length) { console.error(`check:steering failed:\n${problems.map(p => `  - ${p}`).join('\n')}`); process.exit(1); }
console.log(`check:steering: ${goals.length} goals, ${goals.reduce((n, g) => n + g.evals.length, 0)} scorecard rows named, ${evalIds.size} rows defined, ${readBuilds().length} builds.`);
