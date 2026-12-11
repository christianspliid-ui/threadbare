/**
 * Dashboard collector: one seeded world, run headless, measured every tick.
 *
 * The world is the seeded game (`/?view=game&seeded&size=medium`, built as
 * `census:agency` builds it) with the opening settled, the First bonded and
 * `--bound` more mortals on "Asks you" (as `census:win-paths` binds them),
 * and nobody playing: every held step is released. It writes one JSON file the dashboards read (`public/dashboards/`).
 *
 * Report only: it never fails on a number. A crash inside a tick is caught,
 * recorded under `errors`, and the run stops there with what it has.
 *
 *   npx esbuild scripts/dashboard/collect-sim.ts --bundle --platform=node --format=esm \
 *     --outfile=.cache/dashboard/collect-sim.mjs --external:fs --external:path
 *   node .cache/dashboard/collect-sim.mjs --seed 42 --ticks 400 --out .cache/dashboard/sim-42.json
 */
import * as fs from 'fs';
import * as path from 'path';
import { initializeGameStateFromIdentity, devSeedTheFirst, devSeedAscendantTestPackage, DEV_ASCENDANT_IDENTITY } from '../../src/engine/gameInit';
import type { MapSizePreset } from '../../src/engine/gameInit';
import { deriveCosmologyFromIdentity } from '../../src/engine/remembrance';
import { DEV_SHOWCASE_DOOM_ARCHETYPE } from '../../src/engine/doomArchetypeSelection';
import { offerArrivalSpineBeat, settleOpeningSpineBeats } from '../../src/engine/ascendantBeat';
import { runTick, resetEventCounter, resetDecisionCache } from '../../src/engine/orchestrator';
import { unattended } from '../../src/engine/playerStepHold';
import { createSimulationRuntime, touchStructure } from '../../src/engine/simulationRuntime';
import { isRoutineChapter } from '../../src/engine/chapterArchive';
import { resetReputationTraitInit } from '../../src/engine/phaseReputationTraits';
import { computeGameplayKpiReport } from '../../src/engine/kpi/gameplayKpi';
import {
  enableTracing, getTraces, clearTraces,
  enableProfiling, getTimingTraces, clearTimingTraces,
} from '../../src/engine/traceBuffer';
import { getUnifiedTemplateById } from '../../src/data/unified-action-templates';
import { getAnyEncounterById } from '../../src/data/encounter-content';
import { QUINTESSENCE_DEFAULT, QUINTESSENCE_MAX_DEFAULT } from '../../src/types/quintessence';

/* eslint-disable @typescript-eslint/no-explicit-any */

// ─── Constants ────────────────────────────────────────────────────
const DEFAULT_SEED = 42;
const DEFAULT_TICKS = 400;
const DEFAULT_MAP: MapSizePreset = 'medium';
/** Mortals bound beside the First. Christian: a game has 3 to 6 mortals. */
const DEFAULT_BOUND = 2;
/** World numbers are sampled every this many ticks. */
const SERIES_EVERY = 10;
/** How often the whole graph is walked for catalogue ids (possessions, conditions, kinds). */
const CATALOGUE_EVERY = 50;
/** Node properties that name the catalogue entry a thing was made from. */
const CATALOGUE_KEYS = ['templateId', 'ambitionTemplateId', 'kindId', 'kind', 'resourceId', 'resourceType', 'resourceClass', 'classId', 'definitionId', 'companionKind', 'agreementTemplateId'];
/** Instances of a reward are named `reward_<bearer>_<tick>_<catalogue id>`. */
const REWARD_INSTANCE = /^reward_.+?_\d+_(.+)$/;
/** Tick cost and phase cost are averaged over windows this long. */
const PERF_WINDOW = 50;
/** Buckets of the forecast chance, for the said-versus-happened chart. */
const CALIBRATION_BUCKETS = 10;
/** Buckets of the d100 roll, for the dice-fairness chart. */
const ROLL_BUCKETS = 10;
/** Longest quiet stretch is measured between stories of held mortals. */
const ENGINE_WARNING_SAMPLES = 12;
/** The opening's beats, settled before the first tick as `census:agency --warm` settles them. */
const OPENING_BEATS = ['beat.spine.the_seat', 'beat.spine.thing_left_behind', 'beat.spine.the_first_word'];
const SUCCESS_OUTCOMES = new Set(['success', 'critical_success', 'partial_success', 'success_at_cost']);

const argv = process.argv.slice(2);
const arg = (n: string) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
const seed = Number(arg('--seed') ?? DEFAULT_SEED);
const ticks = Number(arg('--ticks') ?? DEFAULT_TICKS);
const map = (arg('--map') ?? DEFAULT_MAP) as MapSizePreset;
const bound = Number(arg('--bound') ?? DEFAULT_BOUND);
const out = arg('--out') ?? `.cache/dashboard/sim-${seed}.json`;
/** `--no-trace` turns decision tracing off, for a clean speed reading. */
const tracing = !argv.includes('--no-trace');

const inc = (o: Record<string, number>, k: string, by = 1) => { o[k] = (o[k] ?? 0) + by; };
const round = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d;
const histogram = (values: number[], lo: number, hi: number, buckets: number): number[] => {
  const h = new Array(buckets).fill(0);
  for (const v of values) {
    if (!Number.isFinite(v)) continue;
    const i = Math.min(buckets - 1, Math.max(0, Math.floor(((v - lo) / (hi - lo)) * buckets)));
    h[i]++;
  }
  return h;
};
const templateOf = (id: string): any => getUnifiedTemplateById(id) ?? getAnyEncounterById(id);

// ─── World ────────────────────────────────────────────────────────
resetDecisionCache();
resetEventCounter();
resetReputationTraitInit();
clearTimingTraces();
enableProfiling();
if (tracing) enableTracing();

const runtime = createSimulationRuntime();
const worldgenStart = performance.now();
const identity = DEV_ASCENDANT_IDENTITY;
const cosmology = deriveCosmologyFromIdentity({ sphereAlignment: identity.sphereAlignment, mortalTags: identity.mortalTags, hungerId: identity.hungerId });
let state: any = initializeGameStateFromIdentity(identity, seed, cosmology, map, DEV_SHOWCASE_DOOM_ARCHETYPE).state;
const worldgenMs = performance.now() - worldgenStart;
const firstId: string | undefined = devSeedTheFirst(state);
devSeedAscendantTestPackage(state);
{
  const arrival: any = offerArrivalSpineBeat(state);
  if (arrival.ascendantBeats) state = { ...state, ...arrival };
  const settled: any = settleOpeningSpineBeats(state, OPENING_BEATS, state.tick);
  if (settled.settled.length) state = { ...state, ...settled.patch };
}
const boundIds = new Set<string>(firstId ? [firstId] : []);
for (const n of state.graph.getNodesByType('actor')
  .filter((n: any) => n.id !== firstId && n.properties.actorType === 'individual' && n.properties.spotlightTier === 'spotlight')
  .slice(0, bound)) {
  state.graph.addEdge({
    id: `edge_thread_dashboard_${n.id}`, source: state.ascendantId, target: n.id, type: 'thread',
    properties: {
      courtPosition: 'retinue', attentionMode: 'pause', tier: 1, ticksAtCurrentTier: 0, establishedTick: 0,
      totalEssenceSpent: 0, maintenanceCurrent: true, awareness: 'faith', readBackstoryTier: 0, beatHistory: [],
    },
  } as never);
  boundIds.add(n.id);
}
touchStructure(runtime);
/** Names at the start: a dead mortal's node can be pruned before the run ends. */
const heldNames = new Map<string, string>([...boundIds].map((id) => { const n = state.graph.getNode(id); return [id, String(n?.name ?? n?.properties?.name ?? id)]; }));

const individuals = () => state.graph.getNodesByType('actor').filter((n: any) => n.properties.actorType === 'individual');
const isDead = (n: any) => n.properties.deceased === true || n.properties.alive === false;
const quintessenceOf = (n: any) => Number(n.properties.quintessence ?? QUINTESSENCE_DEFAULT) / Number(n.properties.quintessenceMax ?? QUINTESSENCE_MAX_DEFAULT);
const threadOf = (id: string) => state.graph.getOutgoingEdges(state.ascendantId, 'thread').find((e: any) => e.target === id);
/** The tick each held mortal's story ended (death, or the thread let go), and how. */
const heldEnds = new Map<string, { tick: number; how: string }>();
function watchHeld(): void {
  for (const id of boundIds) {
    if (heldEnds.has(id)) continue;
    const n = state.graph.getNode(id);
    if (!n || isDead(n)) heldEnds.set(id, { tick: state.tick, how: String(n?.properties?.storyEnded?.kind ?? n?.properties?.storyEnded ?? n?.properties?.deathCause ?? 'death') });
    else if (!threadOf(id)) heldEnds.set(id, { tick: state.tick, how: String(state.graph.getNode(id)?.properties?.storyEnded?.kind ?? state.graph.getNode(id)?.properties?.storyEnded ?? 'let go of the thread') });
  }
}

// ─── Per-tick harvest ─────────────────────────────────────────────
const errors: string[] = [];
const tickMs: number[] = [];
const perfWindows: Array<{ tick: number; avgMs: number; maxMs: number; p95Ms: number; agents: number; phases: Record<string, number> }> = [];
let windowPhases: Record<string, number> = {};
let windowTicks: number[] = [];
const phaseTotals: Record<string, { totalMs: number; maxMs: number }> = {};
const series: any[] = [];
const traceCategories: Record<string, number> = {};
const warningSamples: Record<string, number> = {};

// Scenes: every unified action, seen the tick it appears and the tick it resolves.
const seenAction = new Map<string, { templateId: string; actorId: string; start: number; held: boolean; seeded: boolean; source: string }>();
const recorded = new Set<string>();
const templateStats: Record<string, { started: number; resolved: number; won: number; lost: number; held: number; seeded: number }> = {};
const outcomeCounts: Record<string, number> = {};
const outcomeByReach: Record<string, Record<string, number>> = {};
const sourceCounts: Record<string, number> = {};
const stepsPerScene: number[] = [];
const durationPerScene: number[] = [];

// Rolls: every resolution the engine traced.
const calibration = Array.from({ length: CALIBRATION_BUCKETS }, () => ({ n: 0, won: 0, sumP: 0 }));
const rollValues: number[] = [];
const capabilityValues: number[] = [];
const difficultyValues: number[] = [];
const probabilityValues: number[] = [];
const outcomeByScale: Record<string, Record<string, number>> = {};
let probabilityFloorHits = 0;
let difficultyFloorHits = 0;
let resolutions = 0;

const tmpl = (id: string) => (templateStats[id] ??= { started: 0, resolved: 0, won: 0, lost: 0, held: 0, seeded: 0 });

/** Every catalogue id anything in the world was made from, by any tick sampled. */
const catalogueSeen = new Set<string>();
function harvestCatalogue(): void {
  try {
    for (const n of state.graph.getAllNodes() as any[]) {
      const made = REWARD_INSTANCE.exec(String(n.id));
      if (made) catalogueSeen.add(made[1]);
      for (const key of CATALOGUE_KEYS) {
        const v = n.properties?.[key];
        if (typeof v === 'string' && v.length < 90) catalogueSeen.add(v);
      }
    }
    for (const p of (state.strategicState?.projects ?? []) as any[]) if (typeof p.templateId === 'string') catalogueSeen.add(p.templateId);
  } catch { /* fail-soft: a reading without this part is still a reading */ }
}

function harvestActions(): void {
  for (const a of (state.unifiedActions ?? []) as any[]) {
    if (!seenAction.has(a.actionId)) {
      const held = boundIds.has(a.actorId);
      const seeded = Boolean(a.spawnedFromSeedId);
      seenAction.set(a.actionId, { templateId: a.templateId, actorId: a.actorId, start: state.tick, held, seeded, source: String(a.source ?? 'unknown') });
      const s = tmpl(a.templateId);
      s.started++;
      if (held) s.held++;
      if (seeded) s.seeded++;
      inc(sourceCounts, String(a.source ?? 'unknown'));
    }
    if (a.resolved && !recorded.has(a.actionId)) {
      recorded.add(a.actionId);
      const outcome = String(a.outcome ?? 'unknown');
      const s = tmpl(a.templateId);
      s.resolved++;
      if (SUCCESS_OUTCOMES.has(outcome)) s.won++; else s.lost++;
      inc(outcomeCounts, outcome);
      const reach = String(templateOf(a.templateId)?.reach ?? 'unknown');
      inc((outcomeByReach[reach] ??= {}), outcome);
      stepsPerScene.push((a.stepOutcomes ?? []).length);
      durationPerScene.push(state.tick - (seenAction.get(a.actionId)?.start ?? state.tick));
    }
  }
}

function harvestTraces(): void {
  if (!tracing) return;
  for (const t of getTraces() as any[]) {
    inc(traceCategories, String(t.category));
    if (t.category === 'engine_warning') {
      const key = String(t.summary ?? t.message ?? t.code ?? 'warning').replace(/[0-9]+/g, '#').slice(0, 110);
      inc(warningSamples, key);
    }
    if (t.category !== 'resolution.input') continue;
    resolutions++;
    const p = Number(t.probability);
    const won = SUCCESS_OUTCOMES.has(String(t.outcome));
    if (Number.isFinite(p)) {
      const b = Math.min(CALIBRATION_BUCKETS - 1, Math.max(0, Math.floor(p * CALIBRATION_BUCKETS)));
      calibration[b].n++;
      calibration[b].sumP += p;
      if (won) calibration[b].won++;
      probabilityValues.push(p);
    }
    if (Number.isFinite(Number(t.roll))) rollValues.push(Number(t.roll));
    if (Number.isFinite(Number(t.capability))) capabilityValues.push(Number(t.capability));
    if (Number.isFinite(Number(t.difficulty))) difficultyValues.push(Number(t.difficulty));
    if (t.probabilityFloorApplied) probabilityFloorHits++;
    if (t.scaleFloorApplied) difficultyFloorHits++;
    inc((outcomeByScale[String(t.scale ?? 'unknown')] ??= {}), String(t.outcome));
  }
  clearTraces();
}

function harvestTiming(): number {
  let total = 0;
  for (const t of getTimingTraces() as any[]) {
    if (t.category === 'tick_phase_profile') {
      const d = t.durationMs ?? 0;
      inc(windowPhases, t.phase, d);
      const acc = (phaseTotals[t.phase] ??= { totalMs: 0, maxMs: 0 });
      acc.totalMs += d;
      if (d > acc.maxMs) acc.maxMs = d;
    } else if (t.category === 'tick_profile') {
      total = t.totalMs ?? 0;
    }
  }
  clearTimingTraces();
  return total;
}

function sample(): void {
  const people = individuals();
  const actors = state.graph.getNodesByType('actor');
  const stats = state.graph.getStats?.() ?? { nodeCount: 0, edgeCount: 0 };
  const essence = Object.values((state.essencePool ?? {}) as Record<string, number>).reduce((a, b) => a + (Number(b) || 0), 0);
  const archive = (state.chapterArchive ?? []) as any[];
  const heldStories = archive.filter(r => boundIds.has(r.actorId) && !isRoutineChapter(r));
  series.push({
    tick: state.tick,
    people: people.length,
    dead: people.filter(isDead).length,
    factions: actors.filter((n: any) => n.properties.actorType === 'faction').length,
    groups: actors.filter((n: any) => n.properties.actorType === 'group').length,
    nodes: stats.nodeCount,
    edges: stats.edgeCount,
    liveScenes: (state.unifiedActions ?? []).filter((a: any) => !a.resolved).length,
    undertakings: (state.strategicState?.projects ?? []).filter((p: any) => p.status === 'active').length,
    chronicle: (state.chronicleEntries ?? []).length,
    essence: round(essence, 1),
    mandate: round(state.mandateState?.progress ?? 0, 3),
    doomStage: state.doomClock?.currentStage ?? 0,
    heldStories: heldStories.length,
    heldStoriesWon: heldStories.filter(r => SUCCESS_OUTCOMES.has(String(r.outcome))).length,
    heldAlive: [...boundIds].filter(id => { const n = state.graph.getNode(id); return n && !isDead(n); }).length,
    heldQuintessence: round(Math.min(...[...boundIds].map(id => state.graph.getNode(id)).filter((n: any) => n && !isDead(n)).map(quintessenceOf), 1), 3),
    heapMb: round(process.memoryUsage().heapUsed / 1048576, 0),
  });
}

// ─── Run ──────────────────────────────────────────────────────────
const agentsAtStart = individuals().length;
sample();
const runStart = performance.now();
let ranTo = 0;
let endPhase = 'playing';
for (let i = 1; i <= ticks; i++) {
  try {
    state = unattended(runTick(state, [], runtime));
  } catch (e) {
    errors.push(`tick ${i}: ${String((e as Error)?.stack ?? e).slice(0, 600)}`);
    break;
  }
  ranTo = i;
  const total = harvestTiming();
  tickMs.push(total);
  windowTicks.push(total);
  try { harvestActions(); harvestTraces(); watchHeld(); } catch (e) { errors.push(`harvest at tick ${i}: ${String(e).slice(0, 300)}`); }
  if (i % PERF_WINDOW === 0 || i === ticks) {
    const sorted = [...windowTicks].sort((a, b) => a - b);
    const phases: Record<string, number> = {};
    for (const [k, v] of Object.entries(windowPhases)) phases[k] = round(v / windowTicks.length, 2);
    perfWindows.push({
      tick: i,
      avgMs: round(sorted.reduce((a, b) => a + b, 0) / sorted.length, 1),
      maxMs: round(sorted[sorted.length - 1], 1),
      p95Ms: round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))], 1),
      agents: individuals().length,
      phases,
    });
    windowPhases = {};
    windowTicks = [];
  }
  if (i % SERIES_EVERY === 0 || i === ticks) sample();
  if (i % CATALOGUE_EVERY === 0 || i === ticks) harvestCatalogue();
  if (state.phase && state.phase !== 'playing') { endPhase = state.phase; break; }
}
const runMs = performance.now() - runStart;

// ─── End of run ───────────────────────────────────────────────────
const people = individuals();
const living = people.filter((n: any) => !isDead(n));
const quintessenceRatio = living.filter((n: any) => n.properties.quintessence !== undefined).map(quintessenceOf).filter(Number.isFinite);
const reachBest: number[] = [];
const reachLeader: Record<string, number> = {};
const reachMean: Record<string, { sum: number; n: number }> = {};
for (const n of living) {
  const caps = (n.properties.domainCapabilities ?? {}) as Record<string, number>;
  let best = -1; let bestReach = '';
  for (const [k, v] of Object.entries(caps)) {
    const m = (reachMean[k] ??= { sum: 0, n: 0 });
    m.sum += Number(v) || 0; m.n++;
    if (Number(v) > best) { best = Number(v); bestReach = k; }
  }
  if (best >= 0) { reachBest.push(best); inc(reachLeader, bestReach); }
}

const projects = (state.strategicState?.projects ?? []) as any[];
const undertakingStatus: Record<string, number> = {};
const undertakingKinds: Record<string, Record<string, number>> = {};
for (const p of projects) {
  inc(undertakingStatus, String(p.status));
  const kind = String(p.templateId ?? 'unknown').replace(/^cell\./, '');
  inc((undertakingKinds[kind] ??= {}), String(p.status));
}

const ambitions: Record<string, number> = {};
for (const n of state.graph.getNodesByType('ambition') as any[]) {
  inc(ambitions, String(n.properties.templateId ?? n.properties.ambitionTemplateId ?? n.properties.kind ?? 'unknown'));
}

const archive = (state.chapterArchive ?? []) as any[];
const heldStories = archive
  .filter(r => boundIds.has(r.actorId) && !isRoutineChapter(r))
  .map(r => ({
    tick: r.resolvedTick, start: r.startTick, templateId: r.templateId, name: r.templateName,
    actor: r.actorName, outcome: String(r.outcome ?? 'unknown'), first: r.actorId === firstId,
  }))
  .sort((a, b) => a.tick - b.tick);
const routineHeld = archive.filter(r => boundIds.has(r.actorId) && isRoutineChapter(r)).length;
const storyTicks = heldStories.map(s => s.tick);
const gaps = storyTicks.map((t, i) => (i === 0 ? t : t - storyTicks[i - 1]));
const toldTwice = Object.entries(heldStories.reduce<Record<string, number>>((m, s) => { inc(m, `${s.actor}|${s.templateId}`); return m; }, {}))
  .filter(([, n]) => n > 1).length;

let kpi: any = null;
try { kpi = computeGameplayKpiReport(state, runtime); } catch (e) { errors.push(`kpi: ${String(e).slice(0, 300)}`); }

const sortedTicks = [...tickMs].sort((a, b) => a - b);
const pick = (q: number) => (sortedTicks.length ? round(sortedTicks[Math.min(sortedTicks.length - 1, Math.floor(sortedTicks.length * q))], 1) : 0);
const expectedRoll = rollValues.length / ROLL_BUCKETS;
const rollHist = histogram(rollValues, 1, 101, ROLL_BUCKETS);
const rollChi2 = expectedRoll > 0 ? rollHist.reduce((s, n) => s + ((n - expectedRoll) ** 2) / expectedRoll, 0) : 0;

// A short fingerprint of where the world ended, to compare two runs of one seed.
const fingerprint = [
  state.tick, people.length, living.length, state.graph.getStats?.().edgeCount ?? 0,
  (state.chronicleEntries ?? []).length, archive.length, round(state.mandateState?.progress ?? 0, 4),
  Object.values((state.essencePool ?? {}) as Record<string, number>).map(v => round(Number(v) || 0, 2)).join('/'),
].join(':');

const result = {
  seed, map, ticksAsked: ticks, ranTo, endPhase, bound: boundIds.size, tracing,
  node: process.version, measuredAt: new Date().toISOString(),
  errors,
  fingerprint,
  perf: {
    worldgenMs: round(worldgenMs, 0),
    runMs: round(runMs, 0),
    avgMs: round(tickMs.reduce((a, b) => a + b, 0) / Math.max(1, tickMs.length), 1),
    p50Ms: pick(0.5), p95Ms: pick(0.95), maxMs: pick(1),
    agentsAtStart, agentsAtEnd: people.length,
    windows: perfWindows,
    phases: Object.entries(phaseTotals)
      .map(([phase, v]) => ({ phase, avgMs: round(v.totalMs / Math.max(1, ranTo), 2), maxMs: round(v.maxMs, 1) }))
      .sort((a, b) => b.avgMs - a.avgMs),
  },
  series,
  scenes: {
    started: seenAction.size,
    resolved: recorded.size,
    templates: templateStats,
    outcomes: outcomeCounts,
    outcomeByReach,
    sources: sourceCounts,
    stepsHist: histogram(stepsPerScene, 0, 8, 8),
    durationHist: histogram(durationPerScene, 0, 40, 10),
  },
  rolls: {
    resolutions,
    calibration: calibration.map((b, i) => ({
      from: i / CALIBRATION_BUCKETS, n: b.n,
      said: b.n ? round(b.sumP / b.n, 3) : null, happened: b.n ? round(b.won / b.n, 3) : null,
    })),
    rollHist, rollChi2: round(rollChi2, 2), rollMean: rollValues.length ? round(rollValues.reduce((a, b) => a + b, 0) / rollValues.length, 2) : null,
    capabilityHist: histogram(capabilityValues, 0, 1, 10),
    difficultyHist: histogram(difficultyValues, 0, 1, 10),
    probabilityHist: histogram(probabilityValues, 0, 1, 10),
    outcomeByScale,
    probabilityFloorHits, difficultyFloorHits,
  },
  world: {
    people: people.length, living: living.length,
    quintessenceTracked: quintessenceRatio.length,
    quintessenceHist: histogram(quintessenceRatio, 0, 1.0001, 10),
    reachBestHist: histogram(reachBest, 0, 100.0001, 10),
    reachLeader,
    reachMean: Object.fromEntries(Object.entries(reachMean).map(([k, v]) => [k, round(v.sum / Math.max(1, v.n), 1)])),
    undertakingStatus, undertakingKinds,
    ambitions,
    catalogueSeen: (harvestCatalogue(), [...catalogueSeen].sort()),
    essencePool: state.essencePool ?? {},
    mandate: state.mandateState ? {
      name: state.mandateDefinition?.name, progress: state.mandateState.progress, completed: state.mandateState.completed,
      failed: state.mandateState.failed, stage: state.mandateState.currentStage, winPaths: state.mandateState.winPaths ?? [],
      wonByPath: state.mandateState.wonByPath ?? null,
    } : null,
    doom: { stage: state.doomClock?.currentStage ?? 0, archetype: state.doomDefinition?.archetype, tick: state.doomClock?.currentTick, total: state.doomClock?.totalTicks },
  },
  held: {
    mortals: [...boundIds].map(id => { const n = state.graph.getNode(id); return {
      name: heldNames.get(id) ?? id, first: id === firstId, alive: Boolean(n && !isDead(n)),
      threadTier: threadOf(id)?.properties?.tier ?? null, quintessence: n ? round(quintessenceOf(n), 2) : null,
      lossWear: n ? round(Number(n.properties.lossWear ?? 0), 2) : null,
      ended: heldEnds.get(id) ?? null,
    }; }),
    stories: heldStories,
    routine: routineHeld,
    longestQuietTicks: gaps.length ? Math.max(...gaps, ranTo - storyTicks[storyTicks.length - 1]) : ranTo,
    medianGapTicks: gaps.length ? [...gaps].sort((a, b) => a - b)[Math.floor(gaps.length / 2)] : null,
    toldTwice,
  },
  kpi: kpi ? {
    thresholds: kpi.thresholds, outcomes: kpi.outcomes,
    topShare: kpi.templateConcentration?.topShare, entropy: kpi.templateConcentration?.entropy,
    branchingPer30: kpi.branchingFire?.firesPerChunk, resolutionGap: kpi.resolutionGap,
    engagement: kpi.engagement ? {
      bands: kpi.engagement.bands, idleRate: kpi.engagement.idleRate, ownWindowShare: kpi.engagement.ownWindowShare,
      retryAfterFailureRate: kpi.engagement.retryAfterFailureRate, maxFailureStreakP95: kpi.engagement.maxFailureStreakP95,
    } : null,
    mostGated: (kpi.eligibilityFunnel?.mostGatedBranching ?? []).slice(0, 12),
  } : null,
  traces: {
    categories: Object.fromEntries(Object.entries(traceCategories).sort((a, b) => b[1] - a[1]).slice(0, 40)),
    engineWarnings: traceCategories.engine_warning ?? 0,
    warningSamples: Object.entries(warningSamples).sort((a, b) => b[1] - a[1]).slice(0, ENGINE_WARNING_SAMPLES).map(([text, n]) => ({ text, n })),
  },
};

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(result));
console.error(`[dashboard] seed ${seed}: ran ${ranTo}/${ticks} ticks in ${Math.round(runMs / 1000)} s, ${recorded.size} scenes resolved, ${heldStories.length} held stories, ${errors.length} errors → ${out}`);
process.exit(0);
