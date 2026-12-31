// Collects everything the dashboards at /dashboards/ show, into one folder.
//
//   npm run dashboard:collect                  everything (about 15 minutes on four cores)
//   npm run dashboard:collect -- --quick       short runs, for trying the page locally
//   npm run dashboard:collect -- --skip build,played
//
// Writes `<out>/latest.json` (the full reading) and appends one row to
// `<out>/history.json` (the headline numbers per commit, for the trend lines).
// Every part is fail-soft: a part that crashes is recorded under `problems`
// and the rest is still written. Nothing here is a gate.
//
// The nightly workflow (.github/workflows/dashboards.yml) publishes the folder
// to the `dashboard-data` branch, which the page reads.

import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import os from 'node:os';
import path from 'node:path';
import { readBuilds, readGoals } from '../steering/read-steering.mjs';
import '../../public/dashboards/evals.js';

// ─── Knobs ────────────────────────────────────────────────────────
const SEEDS = [42, 99, 7];
/** Ticks per world run. A year is 360 ticks; an unattended age ends sooner or later than this. */
const WORLD_TICKS = 720;
const QUICK_WORLD_TICKS = 60;
/** The pair of identical runs that proves same seed, same world, and gives a clean speed reading. */
const REPEAT_SEED = 42;
const REPEAT_TICKS = 200;
const QUICK_REPEAT_TICKS = 40;
/** Played ages: hands-off, cards in scenes only, and everything a player can do. */
/** `wide` is the full player with `--wide`: it also tries every card the god holds (see agency-census). */
const PLAYED_ARMS = ['none', 'greedy', 'full', 'wide'];
const armArgs = (arm) => (arm === 'wide' ? ['--arm', 'full', '--wide'] : ['--arm', arm]);
const PLAYED_TICKS = 900;
const QUICK_PLAYED_TICKS = 60;
/** Rows kept in history.json. */
const HISTORY_MAX_ROWS = 400;
const LARGEST_FILES_LISTED = 15;
const CI_RUNS_READ = 50;
const REPO = 'christianspliid-ui/threadbare';
const AGENT_ROUNDS_FILE = 'scripts/agent-player/rounds.json';
/** Verdicts on one scale, so a round can be averaged and trended. */
const VERDICT_SCORE = { no: 0, 'maybe-no': 1, maybe: 2, 'maybe-yes': 3, yes: 4 };
const CODE_AREAS = [
  ['Engine', 'src/engine/'], ['Content tables', 'src/data/'], ['Interface', 'src/components/'],
  ['Types', 'src/types/'], ['Other game code', 'src/'], ['Scripts and tools', 'scripts/'], ['Tests outside src', 'tests/'],
];

const argv = process.argv.slice(2);
const arg = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
const quick = argv.includes('--quick');
const skip = new Set((arg('--skip', '') || '').split(',').filter(Boolean));
const outDir = arg('--out', '.cache/dashboard/data');
const work = '.cache/dashboard';
const parallel = Math.max(1, Math.min(4, os.cpus().length - (os.cpus().length > 2 ? 1 : 0)));
const problems = [];
const timings = {};

mkdirSync(outDir, { recursive: true });
mkdirSync(work, { recursive: true });

const sh = (cmd, args, opts = {}) => execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'], ...opts });
const tryPart = async (name, fn) => {
  if (skip.has(name)) return null;
  const start = Date.now();
  try { return await fn(); } catch (e) { problems.push({ part: name, error: String(e?.stderr || e?.message || e).slice(-600) }); return null; }
  finally { timings[name] = Math.round((Date.now() - start) / 1000); console.error(`[dashboard] ${name}: ${timings[name]} s`); }
};
const readJson = (f) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return null; } };
const run = (cmd, args) => new Promise((resolve) => {
  const child = spawn(cmd, args, { stdio: ['ignore', 'ignore', 'pipe'] });
  let err = '';
  child.stderr.on('data', (d) => { err = (err + d).slice(-2000); });
  child.on('close', (code) => resolve({ code, err }));
});
const pool = async (jobs) => {
  let next = 0;
  const worker = async () => { while (next < jobs.length) { const j = jobs[next++]; await j(); } };
  await Promise.all(Array.from({ length: Math.min(parallel, jobs.length) }, worker));
};
const bundle = (entry, outfile, extra = []) => sh('npx', ['esbuild', entry, '--bundle', '--platform=node', '--format=esm', `--outfile=${outfile}`, '--external:fs', '--external:path', '--log-level=error', ...extra]);

// ─── Repo ─────────────────────────────────────────────────────────
function collectRepo() {
  const files = sh('git', ['ls-files']).split('\n').filter(Boolean);
  const isCode = (f) => /\.(ts|tsx|mjs|js|css)$/.test(f) && !f.includes('.generated.');
  const isTest = (f) => /(\.test\.|\.spec\.|__tests__\/|^tests\/)/.test(f);
  const lines = (f) => { try { return readFileSync(f, 'utf8').split('\n').length; } catch { return 0; } };
  const areas = CODE_AREAS.map(([name]) => ({ name, files: 0, lines: 0, testFiles: 0, testLines: 0 }));
  const largest = [];
  let todo = 0;
  for (const f of files) {
    if (!isCode(f)) continue;
    const i = CODE_AREAS.findIndex(([, prefix]) => f.startsWith(prefix));
    if (i < 0) continue;
    const n = lines(f);
    if (isTest(f)) { areas[i].testFiles++; areas[i].testLines += n; } else {
      areas[i].files++; areas[i].lines += n;
      largest.push({ file: f, lines: n });
      try { todo += (readFileSync(f, 'utf8').match(/\b(TODO|FIXME|HACK)\b/g) ?? []).length; } catch { /* unreadable */ }
    }
  }
  largest.sort((a, b) => b.lines - a.lines);
  const pkg = readJson('package.json') ?? {};
  const typecheck = readJson('typecheck-baseline.json');
  const uiDebt = readJson('ui-debt-baseline.json');
  const wordPairs = readJson('word-pair-leak-baseline.json');
  const chips = readJson('chip-referent-baseline.json');
  const git = (args) => { try { return sh('git', args).trim(); } catch { return ''; } };
  const commitsSince = (days) => Number(git(['rev-list', '--count', `--since=${days} days ago`, 'HEAD']) || 0);
  const perDay = git(['log', '--since=30 days ago', '--date=short', '--pretty=%ad']).split('\n').filter(Boolean)
    .reduce((m, d) => { m[d] = (m[d] ?? 0) + 1; return m; }, {});
  return {
    areas,
    largest: largest.slice(0, LARGEST_FILES_LISTED),
    todo,
    npmScripts: Object.keys(pkg.scripts ?? {}).length,
    dependencies: Object.keys(pkg.dependencies ?? {}).length,
    devDependencies: Object.keys(pkg.devDependencies ?? {}).length,
    debt: {
      typeErrorsTolerated: typecheck?.total ?? null,
      typeErrorFiles: typecheck?.perFile ? Object.keys(typecheck.perFile).length : null,
      uiDebt: uiDebt?.rows ? Object.fromEntries(Object.entries(uiDebt.rows).map(([k, v]) => [k, v.total ?? 0])) : null,
      wordLeaks: Array.isArray(wordPairs?.leaks) ? wordPairs.leaks.length : null,
      chipAnchors: chips?.total ?? null,
    },
    commits: { last7: commitsSince(7), last30: commitsSince(30), perDay },
  };
}

// ─── Build size ───────────────────────────────────────────────────
function collectBuild() {
  const start = Date.now();
  sh('npx', ['vite', 'build', '--outDir', `${work}/dist`, '--emptyOutDir', '--logLevel', 'error']);
  const seconds = Math.round((Date.now() - start) / 1000);
  const kinds = { script: { bytes: 0, gzip: 0, files: 0 }, style: { bytes: 0, gzip: 0, files: 0 }, picture: { bytes: 0, files: 0 }, sound: { bytes: 0, files: 0 }, other: { bytes: 0, files: 0 } };
  const scripts = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const p = path.join(dir, name);
      const s = statSync(p);
      if (s.isDirectory()) { walk(p); continue; }
      const ext = path.extname(name).toLowerCase();
      const kind = ['.js', '.mjs'].includes(ext) ? 'script' : ext === '.css' ? 'style'
        : ['.png', '.jpg', '.jpeg', '.webp', '.svg', '.avif', '.gif', '.ktx2'].includes(ext) ? 'picture'
        : ['.mp3', '.ogg', '.wav', '.m4a'].includes(ext) ? 'sound' : 'other';
      kinds[kind].bytes += s.size; kinds[kind].files++;
      if (kind === 'script' || kind === 'style') {
        const gz = gzipSync(readFileSync(p)).length;
        kinds[kind].gzip += gz;
        if (kind === 'script' && p.includes(`${path.sep}assets${path.sep}`)) scripts.push({ file: name.replace(/-[A-Za-z0-9_-]{8}\./, '.'), bytes: s.size, gzip: gz });
      }
    }
  };
  walk(`${work}/dist`);
  scripts.sort((a, b) => b.bytes - a.bytes);
  return { seconds, kinds, scripts: scripts.slice(0, 12), totalBytes: Object.values(kinds).reduce((a, k) => a + k.bytes, 0) };
}

// ─── CI ───────────────────────────────────────────────────────────
function collectCi() {
  const api = (p) => JSON.parse(sh('gh', ['api', p]));
  const read = (workflow) => {
    const runs = api(`repos/${REPO}/actions/workflows/${workflow}/runs?per_page=${CI_RUNS_READ}&status=completed`).workflow_runs ?? [];
    const done = runs.filter(r => r.conclusion === 'success' || r.conclusion === 'failure');
    const minutes = done.map(r => (new Date(r.updated_at) - new Date(r.run_started_at)) / 60000).filter(m => m > 0 && m < 180).sort((a, b) => a - b);
    return {
      runs: done.length,
      passed: done.filter(r => r.conclusion === 'success').length,
      medianMinutes: minutes.length ? Math.round(minutes[Math.floor(minutes.length / 2)] * 10) / 10 : null,
      last: done.slice(0, 12).map(r => ({ ok: r.conclusion === 'success', at: r.run_started_at, branch: r.head_branch, url: r.html_url })),
    };
  };
  return { checks: read('ci.yml'), heavy: read('heavy-tests.yml') };
}

// ─── Run ──────────────────────────────────────────────────────────
const commit = (() => { try { return sh('git', ['rev-parse', 'HEAD']).trim(); } catch { return 'unknown'; } })();
const commitTitle = (() => { try { return sh('git', ['log', '-1', '--pretty=%s']).trim(); } catch { return ''; } })();
const commitAt = (() => { try { return sh('git', ['log', '-1', '--pretty=%cI']).trim(); } catch { return ''; } })();

const repo = await tryPart('repo', collectRepo);

await tryPart('bundle', () => {
  bundle('scripts/dashboard/collect-static.ts', `${work}/collect-static.mjs`);
  bundle('scripts/dashboard/collect-sim.ts', `${work}/collect-sim.mjs`);
  bundle('scripts/agency-census.ts', `${work}/agency-census.mjs`, ['--external:child_process']);
});

const content = await tryPart('content', async () => {
  const r = await run('node', [`${work}/collect-static.mjs`, '--out', `${work}/static.json`]);
  if (r.code !== 0) throw new Error(r.err);
  return readJson(`${work}/static.json`);
});

// The Codex and CMS registries pull in interface modules, so they get their own bundle:
// if one stops loading headless, the content read above still stands.
const catalogue = await tryPart('catalogue', async () => {
  bundle('scripts/dashboard/collect-catalogue.ts', `${work}/collect-catalogue.mjs`, ['--loader:.png=empty', '--loader:.jpg=empty', '--loader:.webp=empty', '--loader:.svg=empty', '--loader:.css=empty']);
  const r = await run('node', [`${work}/collect-catalogue.mjs`, '--out', `${work}/catalogue.json`]);
  if (r.code !== 0) throw new Error(r.err);
  return readJson(`${work}/catalogue.json`);
});

const worldTicks = quick ? QUICK_WORLD_TICKS : WORLD_TICKS;
const repeatTicks = quick ? QUICK_REPEAT_TICKS : REPEAT_TICKS;
const playedTicks = quick ? QUICK_PLAYED_TICKS : PLAYED_TICKS;
const seeds = quick ? SEEDS.slice(0, 1) : SEEDS;

const worlds = await tryPart('worlds', async () => {
  const jobs = seeds.map((seed) => async () => {
    const r = await run('node', [`${work}/collect-sim.mjs`, '--seed', String(seed), '--ticks', String(worldTicks), '--out', `${work}/sim-${seed}.json`]);
    if (r.code !== 0) problems.push({ part: `world ${seed}`, error: r.err.slice(-600) });
  });
  await pool(jobs);
  return seeds.map(seed => readJson(`${work}/sim-${seed}.json`)).filter(Boolean);
});

// Two identical runs, one after the other so the clock is not shared: the same
// seed must end in the same world, and with tracing off the tick cost is clean.
const repeat = await tryPart('repeat', async () => {
  const runs = [];
  for (const n of [1, 2]) {
    const f = `${work}/repeat-${n}.json`;
    const r = await run('node', [`${work}/collect-sim.mjs`, '--seed', String(REPEAT_SEED), '--ticks', String(repeatTicks), '--no-trace', '--out', f]);
    if (r.code !== 0) throw new Error(r.err);
    runs.push(readJson(f));
  }
  const [a, b] = runs;
  return {
    seed: REPEAT_SEED, ticks: repeatTicks, same: a.fingerprint === b.fingerprint, fingerprints: [a.fingerprint, b.fingerprint],
    avgMs: [a.perf.avgMs, b.perf.avgMs], p95Ms: [a.perf.p95Ms, b.perf.p95Ms], maxMs: [a.perf.maxMs, b.perf.maxMs],
    worldgenMs: [a.perf.worldgenMs, b.perf.worldgenMs], windows: a.perf.windows, phases: a.perf.phases,
    agentsAtStart: a.perf.agentsAtStart, agentsAtEnd: a.perf.agentsAtEnd,
  };
});

/**
 * The opening behind each played age's First. The seeded First has none, so her own
 * returning story (`src/data/first-thread-stories.ts`) never started in a played age and
 * the scorecard could not see it. One opening per seed, in turn: the vignette, and the
 * way its opening scene ended.
 */
const PLAYED_OPENINGS = [
  ['vignette.iron.sentinel', 'a'],
  ['vignette.shadow.saboteur', 'b'],
  ['vignette.heart.demagogue', 'a'],
  ['vignette.iron.champion', 'b'],
  ['vignette.iron.tactician', 'a'],
  ['vignette.veil.diviner', 'b'],
  ['vignette.shadow.infiltrator', 'a'],
  ['vignette.eye.scout', 'b'],
  ['vignette.star.templar', 'a'],
  ['vignette.shadow.manipulator', 'b'],
  ['vignette.gold.smuggler', 'a'],
  ['vignette.gold.merchant', 'b'],
  ['vignette.gold.patron', 'a'],
  ['vignette.heart.counselor', 'b'],
  ['vignette.veil.runecaster', 'a'],
  ['vignette.veil.empath', 'b'],
  ['vignette.heart.martyr', 'a'],
  ['vignette.eye.cartographer', 'b'],
  ['vignette.eye.oracle', 'a'],
  ['vignette.stone.mason', 'b'],
  ['vignette.stone.elder', 'a'],
  ['vignette.stone.geomancer', 'b'],
  ['vignette.star.seer', 'a'],
  ['vignette.star.apostle', 'b'],
];
const openingArgs = seed => {
  const [vignette, pole] = PLAYED_OPENINGS[seeds.indexOf(seed) % PLAYED_OPENINGS.length];
  return ['--vignette', vignette, '--pole', pole];
};

const played = await tryPart('played', async () => {
  const dir = `${work}/played`;
  mkdirSync(dir, { recursive: true });
  const jobs = seeds.flatMap(seed => PLAYED_ARMS.map(arm => async () => {
    const r = await run('node', [`${work}/agency-census.mjs`, '--seed', String(seed), ...armArgs(arm), ...openingArgs(seed), '--warm', '0', '--ticks', String(playedTicks), '--out', `${dir}/${seed}-${arm}.json`]);
    if (r.code !== 0) problems.push({ part: `played ${seed} ${arm}`, error: r.err.slice(-600) });
  }));
  await pool(jobs);
  return seeds.flatMap(seed => PLAYED_ARMS.map((arm) => {
    const r = readJson(`${dir}/${seed}-${arm}.json`);
    if (!r) return null;
    const { firstChapterIds = [], ...end } = r.end ?? {};
    return {
      seed, arm, ranTo: r.ranTo, stopReason: r.stopReason, seconds: r.seconds,
      heldSteps: r.heldSteps, heldWithCards: r.heldWithCards, cardsPlayed: r.cardsPlayed, essenceSpent: r.essenceSpent,
      placeCasts: r.placeCasts, placeRefused: r.placeRefused, castsRefused: r.castsRefused,
      visionsAnswered: r.visionsAnswered, beatsReceived: (r.beatsReceived ?? []).length,
      heldCardIds: r.heldCardIds ?? [], wideCasts: r.wideCasts ?? 0, wideOfferedById: r.wideOfferedById ?? {}, wideLockedById: r.wideLockedById ?? {},
      cardsOfferedById: r.cardsOfferedById ?? {}, cardsPlayedById: r.cardsPlayedById ?? {}, castsById: r.castsById ?? {},
      cardSwingCounts: r.cardSwingCounts ?? null, reactionsTaken: r.reactionsTaken ?? null, sequels: r.sequels ?? null, castScenes: r.castScenes ?? null, heldCast: r.heldCast ?? null,
      decisionTicks: r.decisionTicks ?? [],
      end, firstChapters: firstChapterIds,
      snaps: (r.snaps ?? []).map(s => ({ tick: s.tick, mandate: s.mandateProgress, doom: s.doomProgress, doomStage: s.doomStage, chapters: s.firstChapters, threadTier: s.threadTier })),
    };
  }).filter(Boolean));
});

const build = await tryPart('build', collectBuild);
const ci = await tryPart('ci', collectCi);

// The first ten minutes: a real browser walks the front door. Needs Playwright, so it
// is skipped in a quick reading and fails soft where no browser is installed.
const first = quick ? null : await tryPart('first', async () => {
  const out = path.join(work, 'first.json');
  rmSync(out, { force: true });
  await run('node', ['scripts/dashboard/collect-first.mjs', '--out', out]);
  const read = readJson(out);
  if (!read) throw new Error('the first ten minutes wrote nothing');
  if (read.problem) throw new Error(read.problem);
  return read;
});

// The steering files: NEXT.md's goals with the scorecard rows each is measured by, and the
// builds sent to Christian with what each aimed to move and what he said.
const goals = await tryPart('goals', () => readGoals());
const builds = await tryPart('builds', () => readBuilds());

// Agent-player rounds are written down by hand after each round.
const agents = await tryPart('agents', () => readJson(AGENT_ROUNDS_FILE)?.rounds ?? []);

/**
 * Reserved for play data from real people. Nothing collects it yet (Spliid, 2026-12-10:
 * "make space for real player data, but lets wait with the instrumentation"). When it is
 * collected, fill `sessions` with rows of this shape and the Real players tab draws them.
 */
const players = {
  collected: false,
  sessionShape: {
    id: 'anonymous session id', build: 'commit the player ran', startedAt: 'ISO time', minutesPlayed: 0,
    reachedTick: 0, ended: 'won | doom | left', leftAt: 'screen or scene the player was on when they left',
    scenesMet: 0, cardsPlayed: 0, mortalsBound: 0, mortalsLost: 0, wonBy: 'win path or null',
    stops: [{ atS: 0, kind: 'scene | choice | moment', id: 'template id', picked: 'card or option id or null', waitedS: 0 }],
  },
  sessions: [],
};

// A world notes every id it made things from, raw. Keep only the ones that are Codex
// entries, so the reading carries hundreds of ids per world, not thousands.
if (catalogue && worlds) {
  const ids = catalogue.codex.entries.map(e => e.id);
  for (const w of worlds) {
    const raw = w.world?.catalogueSeen;
    if (!Array.isArray(raw)) continue;
    const exact = new Set(raw);
    w.world.catalogueSeen = ids.filter(id => exact.has(id) || raw.some(x => x.endsWith(`_${id}`)));
  }
}

// ─── Write ────────────────────────────────────────────────────────
const latest = {
  version: 1,
  generatedAt: new Date().toISOString(),
  commit, commitTitle, commitAt, quick,
  machine: { cores: os.cpus().length, model: os.cpus()[0]?.model ?? '', node: process.version, ci: Boolean(process.env.GITHUB_ACTIONS) },
  settings: { seeds, worldTicks, repeatTicks, playedTicks },
  timings, problems,
  repo, content, worlds: worlds ?? [], repeat, played: played ?? [], build, ci,
  first, agents: agents ?? [], goals: goals ?? [], builds: builds ?? [], players, catalogue,
};
writeFileSync(path.join(outDir, 'latest.json'), JSON.stringify(latest));

const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const r2 = (n) => (n === null || n === undefined || !Number.isFinite(n) ? null : Math.round(n * 100) / 100);
const ws = worlds ?? [];
const scenesFired = new Set(ws.flatMap(w => Object.keys(w.scenes?.templates ?? {})));
const outcomeTotals = ws.reduce((m, w) => { for (const [k, v] of Object.entries(w.scenes?.outcomes ?? {})) m[k] = (m[k] ?? 0) + v; return m; }, {});
const outcomeN = Object.values(outcomeTotals).reduce((a, b) => a + b, 0);
const lostN = (outcomeTotals.failure ?? 0) + (outcomeTotals.critical_failure ?? 0);
const fullArms = (played ?? []).filter(p => p.arm === 'full');
const cardsHeld = new Set((played ?? []).flatMap(p => p.heldCardIds ?? []));
const cardsCast = new Set((played ?? []).flatMap(p => Object.keys(p.castsById ?? {})));
const lastRound = (agents ?? []).at(-1) ?? null;
const row = {
  at: latest.generatedAt, commit: commit.slice(0, 9), title: commitTitle.slice(0, 80), quick,
  tickMs: r2(repeat ? mean(repeat.avgMs) : null),
  tickP95Ms: r2(repeat ? mean(repeat.p95Ms) : null),
  sameWorld: repeat ? repeat.same : null,
  scenes: content?.scenes?.total ?? null,
  words: content?.scenes?.words ?? null,
  scenesFiredShare: content?.scenes?.total ? r2(scenesFired.size / content.scenes.total) : null,
  lossShare: outcomeN ? r2(lostN / outcomeN) : null,
  heldStories: r2(mean(ws.map(w => w.held?.stories?.length ?? 0))),
  longestQuiet: r2(mean(ws.map(w => w.held?.longestQuietTicks ?? 0))),
  ageLengthFull: r2(mean(fullArms.map(p => p.ranTo))),
  ageLengthWorld: r2(mean(ws.map(w => w.ranTo))),
  engineWarnings: r2(mean(ws.map(w => (w.traces?.engineWarnings ?? 0) / Math.max(1, w.ranTo) * 100))),
  typeErrors: repo?.debt?.typeErrorsTolerated ?? null,
  codeLines: repo ? repo.areas.reduce((a, x) => a + x.lines, 0) : null,
  testFiles: repo ? repo.areas.reduce((a, x) => a + x.testFiles, 0) : null,
  scriptGzipKb: build ? Math.round(build.kinds.script.gzip / 1024) : null,
  buildMb: build ? r2(build.totalBytes / 1048576) : null,
  ciPassShare: ci?.checks?.runs ? r2(ci.checks.passed / ci.checks.runs) : null,
  ciMinutes: ci?.checks?.medianMinutes ?? null,
  godCardsHeld: played?.length ? cardsHeld.size : null,
  godCardsCast: played?.length ? cardsCast.size : null,
  firstSceneS: first?.firstSceneS ?? null,
  firstTenStops: first?.stops ?? null,
  firstTenWords: first?.wordsRead ?? null,
  firstTenLongestWaitS: first?.longestWaitS ?? null,
  firstTenProblems: first?.checks?.problems?.length ?? null,
  agentVerdict: lastRound ? r2(mean(lastRound.players.map(p => VERDICT_SCORE[p.verdict]).filter(Number.isFinite))) : null,
  agentRound: lastRound?.round ?? null,
  problems: problems.length,
  // Every scorecard row as [met, reading], so a build can be judged by the row it aimed to move.
  evals: Object.fromEntries(globalThis.threadbearerScorecard.computeEvals(latest).map(e => [e.id, [e.ok, e.now]])),
};
const historyFile = path.join(outDir, 'history.json');
const history = (existsSync(historyFile) ? readJson(historyFile) : null) ?? [];
if (!quick || history.length === 0) history.push(row);
writeFileSync(historyFile, JSON.stringify(history.slice(-HISTORY_MAX_ROWS)));

console.error(`[dashboard] wrote ${outDir}/latest.json (${Math.round(statSync(path.join(outDir, 'latest.json')).size / 1024)} KB), ${history.length} history rows, ${problems.length} problems`);
for (const p of problems) console.error(`  problem in ${p.part}: ${p.error.split('\n').slice(-2).join(' ')}`);
