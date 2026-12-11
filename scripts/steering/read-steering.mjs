// Reads the two hand-kept steering files so the dashboards and `npm run check:steering`
// agree on what they say:
//   NEXT.md                      the ordered goals, each with a `Scorecard:` line
//   scripts/steering/builds.json one row per build sent to Christian, with his verdict
import { existsSync, readFileSync } from 'node:fs';

export const NEXT_FILE = 'NEXT.md';
export const BUILDS_FILE = 'scripts/steering/builds.json';
/** NEXT.md's own rule: "At most ten goals". */
export const MAX_GOALS = 10;
/** A goal with no number says so with one of these words on its Scorecard line. */
export const BY_EYE_WORDS = ['picture', 'play'];

const GOAL_LINE = /^(\d+)\.\s+\*\*(.+?)\*\*/;
const FIELD_LINE = /^\s+-\s+\*\*(Met when|Scorecard|Now|Next):\*\*\s*(.*)$/;

/** The goals section of NEXT.md as rows: { n, title, metWhen, evals, byEye, now, next }. */
export function readGoals(text = readFileSync(NEXT_FILE, 'utf8')) {
  const goals = [];
  let inGoals = false;
  for (const line of text.split('\n')) {
    if (line.startsWith('## ')) { inGoals = line.trim() === '## Goals'; continue; }
    if (!inGoals) continue;
    const g = GOAL_LINE.exec(line);
    if (g) { goals.push({ n: Number(g[1]), title: g[2].replace(/\.$/, ''), metWhen: '', evals: [], byEye: '', now: '', next: '' }); continue; }
    const f = FIELD_LINE.exec(line);
    const goal = goals.at(-1);
    if (!f || !goal) continue;
    const [, field, value] = f;
    if (field === 'Met when') goal.metWhen = value;
    if (field === 'Now') goal.now = value;
    if (field === 'Next') goal.next = value;
    if (field === 'Scorecard') {
      goal.evals = [...value.matchAll(/`([a-z0-9-]+)`/g)].map(m => m[1]);
      goal.byEye = goal.evals.length ? '' : value;
    }
  }
  return goals;
}

/** The builds file as rows, oldest first; an empty list when it is missing or unreadable. */
export function readBuilds() {
  if (!existsSync(BUILDS_FILE)) return [];
  try { return JSON.parse(readFileSync(BUILDS_FILE, 'utf8')).builds ?? []; } catch { return []; }
}

/** Every eval id the scorecard defines, read from the page's own source. */
export function readEvalIds(source = readFileSync('public/dashboards/evals.js', 'utf8')) {
  const body = source.slice(source.indexOf('function computeEvals('));
  return [...body.matchAll(/add\('[a-z]+', '([a-z0-9-]+)'/g)].map(m => m[1]);
}
