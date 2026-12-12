// `npm run check:steering`: NEXT.md, the scorecard and the builds file must agree.
// Fails when the one list grows past ten goals, a goal does not say how it is met,
// a goal or a build names a scorecard row that does not exist, or NEXT.md grows a
// second list of findings beside the goals.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { BUILDS_FILE, BY_EYE_WORDS, MAX_GOALS, NEXT_FILE, readBuilds, readEvalIds, readGoals } from './read-steering.mjs';

/** NEXT.md holds what is open, not history. It was 31 KB when nobody could steer by it. */
const NEXT_MAX_BYTES = 18_000;
/** The only sections NEXT.md may have. A new finding goes under a goal, not into a new section. */
const NEXT_SECTIONS = ['Goals', 'Watched, not worked on', 'Small things seen, not yet fixed', "The director's loop", 'Housekeeping (not player-facing, do when cheap)'];
/**
 * Kept skills load by themselves on words like "style" or "UI", so a skill that points at a
 * file that is gone, or at an old guide, outranks the steering tools without anyone choosing it
 * (2026-12-12: a thread worked from the outdated STYLE.md that two skills name as the authority).
 * This is the number of repo paths the skills name that do not exist. It may only fall: fix or
 * delete a dead pointer and lower it, never raise it.
 */
const SKILL_DEAD_PATHS_MAX = 46;
const SKILLS_DIR = '.claude/skills';
/** Only paths written from the repo root; a short form like `scene/HexFillMesh.ts` is relative to its component and is not judged. */
const SKILL_PATH = /`((?:Docs|src|scripts|public|Design|\.claude|\.github)(?:\/[A-Za-z0-9_.-]+)+\.(?:md|ts|tsx|html|json|mjs|yml))`/g;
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

const deadPaths = [];
for (const dir of existsSync(SKILLS_DIR) ? readdirSync(SKILLS_DIR) : []) {
  const file = path.join(SKILLS_DIR, dir, 'SKILL.md');
  if (!existsSync(file)) continue;
  const named = new Set([...readFileSync(file, 'utf8').matchAll(SKILL_PATH)].map(m => m[1]));
  for (const ref of named) if (!existsSync(ref) && !existsSync(path.join(SKILLS_DIR, dir, ref))) deadPaths.push(`${dir}: ${ref}`);
}
if (deadPaths.length > SKILL_DEAD_PATHS_MAX) problems.push(`${SKILLS_DIR}: ${deadPaths.length} file paths named by skills do not exist; the ceiling is ${SKILL_DEAD_PATHS_MAX}. A skill must not point at a file that is gone. New since the ceiling was set, or all of them:\n${deadPaths.map(d => `      ${d}`).join('\n')}`);
if (deadPaths.length < SKILL_DEAD_PATHS_MAX) problems.push(`${SKILLS_DIR}: dead paths fell to ${deadPaths.length}. Lower SKILL_DEAD_PATHS_MAX in scripts/steering/check-steering.mjs to ${deadPaths.length} so the gain is kept.`);

if (problems.length) { console.error(`check:steering failed:\n${problems.map(p => `  - ${p}`).join('\n')}`); process.exit(1); }
console.log(`check:steering: ${goals.length} goals, ${goals.reduce((n, g) => n + g.evals.length, 0)} scorecard rows named, ${evalIds.size} rows defined, ${readBuilds().length} builds, ${deadPaths.length} dead skill paths (ceiling ${SKILL_DEAD_PATHS_MAX}).`);
