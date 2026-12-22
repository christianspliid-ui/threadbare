// `npm run design:moved [-- --base <ref>]`: what a change moved in the game's models.
//
// The models (`model:economy`, and `model:loops` once it is on main) have tests that fail when a
// number leaves its band. This shows the movement inside the bands: it runs each model on the
// change and on the commit it branched from, and prints every number that differs. A retune that
// was meant to move one thing and moved three is seen here before a played game shows it.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** Models that print `--json`. One that is missing on either side is skipped and said so. */
const MODELS = ['model:economy', 'model:loops'];
/** Smaller relative changes than this are rounding, not a retune. */
const MOVED_MIN_SHARE = 0.005;
/** Keys that hold a day-by-day or step-by-step series; the summary beside them says the same. */
const SKIPPED_KEYS = new Set(['days']);

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const arg = name => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };

function flatten(value, prefix, out) {
  if (typeof value === 'number' || typeof value === 'string' || typeof value === 'boolean') { out.set(prefix, value); return out; }
  if (Array.isArray(value)) { value.forEach((v, i) => flatten(v, `${prefix}.${v && typeof v === 'object' && typeof v.id === 'string' ? v.id : i}`, out)); return out; }
  if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) if (!SKIPPED_KEYS.has(k)) flatten(v, prefix ? `${prefix}.${k}` : k, out);
  return out;
}

function runModel(cwd, model) {
  const scripts = JSON.parse(readFileSync(path.join(cwd, 'package.json'), 'utf8')).scripts ?? {};
  if (!scripts[model]) return null;
  const out = execFileSync('npm', ['run', '-s', model, '--', '--json'], { cwd, encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore'] });
  return flatten(JSON.parse(out.slice(out.indexOf('{'))), '', new Map());
}

const show = v => (typeof v === 'number' ? (Number.isInteger(v) ? String(v) : v.toFixed(Math.abs(v) < 10 ? 3 : 1)) : JSON.stringify(v));

let base = arg('--base');
if (!base) { try { base = git('merge-base', 'HEAD', 'origin/main'); } catch { base = ''; } }
if (!base) { console.error('design:moved: no base commit found. Fetch main, or pass --base <ref>.'); process.exit(1); }

const tree = mkdtempSync(path.join(os.tmpdir(), 'design-base-'));
let failed = false;
try {
  git('worktree', 'add', '--detach', '--force', tree, base);
  if (existsSync('node_modules')) symlinkSync(path.resolve('node_modules'), path.join(tree, 'node_modules'), 'dir');
  console.log(`What this change moved in the models, against ${git('rev-parse', '--short', base)}:`);
  for (const model of MODELS) {
    let before = null; let after = null;
    try { before = runModel(tree, model); after = runModel(process.cwd(), model); } catch (e) { console.log(`\n${model}: did not run (${String(e.message).split('\n')[0]}).`); failed = true; continue; }
    if (!before || !after) { console.log(`\n${model}: ${!before && !after ? 'not in this repo yet' : !before ? 'new in this change' : 'removed by this change'}.`); continue; }
    const rows = [];
    for (const key of new Set([...before.keys(), ...after.keys()])) {
      const a = before.get(key); const b = after.get(key);
      if (a === b) continue;
      if (typeof a === 'number' && typeof b === 'number') {
        const share = a === 0 ? Infinity : Math.abs(b - a) / Math.abs(a);
        if (share < MOVED_MIN_SHARE) continue;
        rows.push(`  ${key}: ${show(a)} to ${show(b)}${Number.isFinite(share) ? ` (${b > a ? '+' : '-'}${Math.round(share * 100)}%)` : ''}`);
      } else rows.push(`  ${key}: ${a === undefined ? 'absent' : show(a)} to ${b === undefined ? 'absent' : show(b)}`);
    }
    console.log(`\n${model}: ${rows.length ? `${rows.length} numbers moved` : 'nothing moved'}`);
    for (const row of rows) console.log(row);
  }
} finally {
  try { git('worktree', 'remove', '--force', tree); } catch { rmSync(tree, { recursive: true, force: true }); try { git('worktree', 'prune'); } catch { /* nothing to prune */ } }
}
process.exit(failed ? 1 : 0);
