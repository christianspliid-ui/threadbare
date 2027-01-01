// Agency census — does the player's hand change how the age turns out?
// THR-2213 (promoted from proto/thr-2205-agency-census, as census:mandate was). Plan:
// Docs/plans/2026-11-13-thr-2205-measure-whether-the-player-matters.md.
// An offline product measure: no gate, no CI job, no weekly-review step.
//
// Two arms on the same seed and the same seeded route (`?view=game&seeded&size=medium&warm=<W>`,
// built headless exactly as scripts/essence-scarcity-census.ts builds it):
//   --arm none    hands-off: every held step is released with no card played (the mortal's own odds);
//   --arm greedy  played: every held step plays every card in hand order the pool can still pay for.
// Forks are left to the mortal in both arms (Law 11): a held choice step is released the same way.
// Journey visions are answered in both arms (THR-2229), or the First's journey never leaves its
// phase and no arm reaches the Ordeal: the played arm takes the costliest choice the pool can pay
// (paid from the primary pool, as the game charges it); the hands-off arm takes the "withdrawn"
// choice, as dismissing a vision does in the game. A choice-less vision (the Return) is closed.
// Nothing is cast in none/greedy. Determinism (NFP 3) makes every difference between the arms the
// player's doing; run the same arm twice to confirm the zero-noise floor. The verdict (pure) is
// scripts/agency-verdict.ts.
//
// THR-2243 — a third arm answers the clocks:
//   --arm answer  the greedy arm, plus: the god receives each gift beat the game offers it (as the
//                 player's Receive does; a selection beat takes its first option, an offering is let
//                 pass), casts Stay the Unmaking whenever it holds the card, can pay and is not
//                 already holding it back, and Rebukes each place a rival presses once, on the next
//                 tick it can pay. Casts go through preparePlayerCast → commitPlayerCast, the seam
//                 census:mandate's godloc arm uses; a refused cast costs that tick's attempt only.
//                 The cards are never granted by hand: an arm that never receives the gift reports
//                 stayHeld:false / rebukeHeld:false and where the gift was lost.
//
// THR-2248 (plan Docs/plans/2026-11-19-thr-2245-a-well-played-age-can-be-won.md) — a fourth arm
// plays the whole game, and held-step card spend now credits the Mandate as GameView does (THR-2208):
//   --arm full    the answer arm, plus, every tick after Stay's turn, the cheapest place card in each
//                 Mandate sphere still short of its target, when the purse can pay (placeAttempts /
//                 placeRefused count the purse's refusals). `--arms none,greedy,full --ticks 900`
//                 runs the win predicate (agencyWinPredicate), printed as one line naming each clause.
//
// Usage (repo root):
//   npm run census:agency -- --all --out-dir .cache/agency
//        nine arms (AGENCY_SEEDS × none/greedy/answer), at most AGENCY_MAX_PARALLEL at once, no
//        wall-clock budget (an arm ends on ticks or the age's end, never on wall time), then the
//        compare. Each arm takes about 15 minutes: launch it in the background.
//   npm run census:agency -- --compare --out-dir .cache/agency
//   npm run census:agency -- --compare none.json greedy.json [none.json greedy.json …]   (pairs, in order)
//        reprints the verdict from written files; a missing file or an arm stopped on --budget-s
//        is "not measured".
//   npm run census:agency -- --seed 42 --arm answer [--warm 300] [--ticks 800] [--budget-s 540] [--out f.json]
//        one arm; --budget-s is for hand-run single arms only.
import * as fs from 'fs';
import * as path from 'path';
import { spawn } from 'child_process';
import { agencyReport, agencyWinPredicate, agencyWinLine, lastStageLine, lastStagePredicate, isRaceTurn, raceForecastPredicate, raceForecastLine, AGENCY_COMPARE_TICK, AGENCY_WIN_TICKS, type AgencyArmResult } from './agency-verdict';

/* eslint-disable @typescript-eslint/no-explicit-any */

const AGENCY_SEEDS = [42, 99, 7];
const AGENCY_ARMS_ALL = ['none', 'greedy', 'answer', 'full'] as const;
const AGENCY_DEFAULT_ARMS = 'none,greedy,answer'; // the THR-2243 report; the win predicate wants none,greedy,full
const AGENCY_CAST_SEED_BASE = 2243; // seeds the answer arm's casts (census:mandate's godloc uses 2081)
const AGENCY_MAX_PARALLEL = 4;
const AGENCY_DEFAULT_WARM = 300;
const AGENCY_DEFAULT_TICKS = AGENCY_COMPARE_TICK; // run to the tick the headline is read at
const AGENCY_SNAP_EVERY = 100;
const AGENCY_PROGRESS_EVERY = 25;
const WARM_SETTLED_BEATS = ['beat.spine.the_seat', 'beat.spine.thing_left_behind', 'beat.spine.the_first_word'];

const argv = process.argv.slice(2);
const has = (k: string) => argv.includes(k);
const arg = (k: string, d: string) => { const i = argv.indexOf(k); return i >= 0 && i + 1 < argv.length ? argv[i + 1] : d; };
const SEED = Number(arg('--seed', '42'));
const ARM = arg('--arm', 'none') as 'none' | 'greedy' | 'answer' | 'full';
// THR-2248 — `full`: the answer arm plus the godloc place casts (cheapest place card in each
// Mandate sphere still short of its target, every tick the purse can pay, after Stay's turn).
// --arms picks the driver's arms; --snap-every sets the snapshot cadence (passed to child arms).
const AGENCY_ARMS = arg('--arms', AGENCY_DEFAULT_ARMS).split(',').filter((a) => (AGENCY_ARMS_ALL as readonly string[]).includes(a));
const SNAP_EVERY = Math.max(1, Number(arg('--snap-every', String(AGENCY_SNAP_EVERY))) || AGENCY_SNAP_EVERY);
const PLAYS = ARM === 'greedy' || ARM === 'answer' || ARM === 'full'; // answer and full are the greedy arm plus more
const WARM = Number(arg('--warm', String(AGENCY_DEFAULT_WARM)));
// THR-2248 — a run that includes the full arm reads the win predicate at the age's end.
const WANTS_WIN = ARM === 'full' || (has('--all') && AGENCY_ARMS.includes('full'));
const TICKS = Number(arg('--ticks', String(WANTS_WIN ? AGENCY_WIN_TICKS : AGENCY_DEFAULT_TICKS)));
const BUDGET_S = has('--budget-s') ? Number(arg('--budget-s', '0')) : 0; // 0 = no wall-clock budget
const OUT = arg('--out', '');
const VIGNETTE = arg('--vignette', '');
const POLE = arg('--pole', ''); // 'a' | 'b': how her opening scene ended (with --vignette)
const OUT_DIR = arg('--out-dir', '.cache/agency');

const armFile = (dir: string, seed: number | string, arm: string) => path.join(dir, `agency-${seed}-${arm}.json`);
const readArm = (f: string): AgencyArmResult | null => {
  try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; }
};

function compareFromDir(dir: string): string[] {
  // An arm whose file was never written (not in this run's --arms) is left out of the report;
  // one that was written but cannot be read is "not measured".
  const opt = (seed: number, arm: string) => (fs.existsSync(armFile(dir, seed, arm)) ? readArm(armFile(dir, seed, arm)) : undefined);
  const lines = agencyReport(AGENCY_SEEDS.map((seed) => ({
    seed, none: readArm(armFile(dir, seed, 'none')), played: readArm(armFile(dir, seed, 'greedy')),
    ...(opt(seed, 'answer') !== undefined ? { answer: opt(seed, 'answer') } : {}),
  })));
  // THR-2248 — the win predicate, when the full arm ran.
  if (AGENCY_SEEDS.some((seed) => fs.existsSync(armFile(dir, seed, 'full')))) {
    lines.push(agencyWinLine(agencyWinPredicate(AGENCY_SEEDS.map((seed) => ({
      seed, none: readArm(armFile(dir, seed, 'none')), greedy: readArm(armFile(dir, seed, 'greedy')), full: readArm(armFile(dir, seed, 'full')),
    })))));
  }
  // THR-2253 — the race predicate over every arm written (arms from before THR-2253 carry no
  // raceTurns and are left out as not measured).
  const raceSeeds = AGENCY_SEEDS.map((seed) => ({
    seed, arms: Object.fromEntries(AGENCY_ARMS_ALL.filter((arm) => fs.existsSync(armFile(dir, seed, arm))).map((arm) => [arm, readArm(armFile(dir, seed, arm))])),
  }));
  if (raceSeeds.some((s) => Object.values(s.arms).some((r) => typeof r?.raceTurns === 'number'))) {
    lines.push(raceForecastLine(raceForecastPredicate(raceSeeds)));
  }
  return lines;
}

// ─── Compare mode ────────────────────────────────────────────────────
if (has('--compare')) {
  const files = argv.slice(argv.indexOf('--compare') + 1).filter((f) => f.endsWith('.json'));
  let lines: string[];
  if (files.length) {
    const pairs = [];
    for (let i = 0; i < files.length; i += 2) {
      const none = readArm(files[i]);
      const played = i + 1 < files.length ? readArm(files[i + 1]) : null;
      pairs.push({ seed: none?.seed ?? played?.seed ?? files[i], none, played });
    }
    lines = agencyReport(pairs);
  } else {
    lines = compareFromDir(OUT_DIR);
  }
  for (const l of lines) console.log(l);
  process.exit(0);
}

// ─── Driver mode: nine arms in child processes, then the compare ─────
if (has('--all')) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const self = process.argv[1];
  const jobs = AGENCY_SEEDS.flatMap((seed) => AGENCY_ARMS.map((arm) => ({ seed, arm })));
  const runChild = (job: { seed: number; arm: string }) => new Promise<void>((resolve) => {
    const out = armFile(OUT_DIR, job.seed, job.arm);
    const args = [self, '--seed', String(job.seed), '--arm', job.arm, '--warm', String(WARM), '--ticks', String(TICKS), '--out', out, '--snap-every', String(SNAP_EVERY), ...(VIGNETTE ? ['--vignette', VIGNETTE] : []), ...(POLE ? ['--pole', POLE] : [])];
    const child = spawn(process.execPath, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    child.stderr.on('data', (d) => {
      for (const l of String(d).split('\n')) if (l.startsWith('[agency]')) console.error(`[seed ${job.seed} ${job.arm}] ${l}`);
    });
    child.on('close', (code) => { console.error(`[agency] seed ${job.seed} ${job.arm} done (exit ${code}) → ${out}`); resolve(); });
  });
  let next = 0;
  const worker = async () => { while (next < jobs.length) { const j = jobs[next++]; await runChild(j); } };
  await Promise.all(Array.from({ length: Math.min(AGENCY_MAX_PARALLEL, jobs.length) }, worker));
  for (const l of compareFromDir(OUT_DIR)) console.log(l);
  process.exit(0);
}

// ─── Arm mode: one seed, one arm ─────────────────────────────────────
const [
  { initializeGameStateFromIdentity, devSeedTheFirst, devSeedAscendantTestPackage, DEV_ASCENDANT_IDENTITY },
  { runTick, resetEventCounter, resetDecisionCache },
  { deriveCosmologyFromIdentity },
  { createSimulationRuntime },
  { resetReputationTraitInit },
  { DEV_SHOWCASE_DOOM_ARCHETYPE },
  { offerArrivalSpineBeat, settleOpeningSpineBeats },
  { toggleAttentionMode },
  { resolveAttentionMode },
  { isPlayerHoldLive, releasePlayerHold, unattended },
  { resolveStepDefinition },
  { getUnifiedTemplateById },
  { getAnyEncounterById },
  { buildNudgePhaseModel },
  { spendNudgeEssence },
  { withEssenceSpend },
  { getFirstId },
  { firstFate },
  { SPHERE_NAMES },
  { recordJourneyChoice },
  { spendAuthoredChoiceEssence },
  { enableTracing, disableTracing, isTracingEnabled, getTraces, clearTraces },
  { readLuckState },
  { resolvePendingBeat, getBeatDefinitionById },
  { preparePlayerCast, commitPlayerCast },
  { findHeldNonStackingEffect, findPendingNonStackingCast },
  { rebukablePlaceIds, rebukeTargetFor, rebukeAnswerFor },
  { DOOM_STAY_TEMPLATE_ID },
  { RIVAL_REBUKE_TEMPLATE_ID },
  { MILESTONE_FIRST_STAGE_BEAT_ID, MILESTONE_FIRST_REBUKE_BEAT_ID },
  { UNIFIED_ACTION_TEMPLATES },
  { getPlaceNodes, getLocationNodes },
  { addMandateSphereSpend },
  { DOOM_FEED_ALERT_FROM_STAGE, LAST_STAGE_DECISION_SHARE, DOOM_CLIMAX_START },
  { TICKS_PER_DAY },
  { resolveAftermathContextForAgent, applyEncounterAftermathReaction },
] = await Promise.all([
  import('../src/engine/gameInit'),
  import('../src/engine/orchestrator'),
  import('../src/engine/remembrance'),
  import('../src/engine/simulationRuntime'),
  import('../src/engine/phaseReputationTraits'),
  import('../src/engine/doomArchetypeSelection'),
  import('../src/engine/ascendantBeat'),
  import('../src/engine/encounterVisibility'),
  import('../src/engine/attentionCadence'),
  import('../src/engine/playerStepHold'),
  import('../src/engine/unifiedActionLifecycle'),
  import('../src/data/unified-action-templates'),
  import('../src/data/encounter-content'),
  import('../src/engine/views/stage/buildNudgePhaseModel'),
  import('../src/components/Game/encounter-stage/nudgeCommit'),
  import('../src/engine/essenceMovement'),
  import('../src/engine/meetingEncounter'),
  import('../src/engine/twilight'),
  import('../src/types/index'),
  import('../src/engine/journeyEngine'),
  import('../src/components/Game/encounter-stage/nudgeCommit'),
  import('../src/engine/traceBuffer'),
  import('../src/engine/luck'),
  import('../src/engine/ascendantBeat'),
  import('../src/engine/playerCastDispatch'),
  import('../src/engine/controlEffectSpawn'),
  import('../src/engine/rivalRebuke'),
  import('../src/data/doom-stay-content'),
  import('../src/data/rival-rebuke-content'),
  import('../src/data/player-progression'),
  import('../src/data/unified-action-templates'),
  import('../src/engine/sublocationShape'),
  import('../src/engine/mandateLedger'),
  import('../src/data/game-config'),
  import('../src/data/attention-constants'),
  import('../src/engine/encounterAftermath'),
]);

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

resetEventCounter(); resetReputationTraitInit(); resetDecisionCache();
const runtime = createSimulationRuntime();
const identity = DEV_ASCENDANT_IDENTITY;
const cosmology = deriveCosmologyFromIdentity({ sphereAlignment: identity.sphereAlignment, mortalTags: identity.mortalTags, hungerId: identity.hungerId });
let state: any = initializeGameStateFromIdentity(identity, SEED, cosmology, 'medium', DEV_SHOWCASE_DOOM_ARCHETYPE).state;
devSeedTheFirst(state);
devSeedAscendantTestPackage(state);
const arrival = offerArrivalSpineBeat(state);
if (arrival.ascendantBeats) state = { ...state, ...arrival };
const primary = identity.sphereAlignment.primary as string;

const firstEdge = () => state.graph.getEdgesByType('thread').find((e: any) => e.properties?.courtPosition === 'the_first');
// The seeded First has no opening behind her, so her own thread (`firstThread.ts`) never
// starts. `--vignette <id>` gives her one, as every First met at the front door has, and
// `--pole a|b` says how her opening scene ended, which picks the return she is owed.
if (VIGNETTE) {
  const e = firstEdge();
  if (e) state.graph.updateEdge(e.id, { properties: { meetingChoiceRecord: {
    ...(e.properties.meetingChoiceRecord ?? {}),
    vignetteId: VIGNETTE,
    ...(POLE === 'a' || POLE === 'b' ? { formativeOutcomes: [{ testIndex: 0, templateId: 'CO-CENSUS', writtenPole: POLE, band: 'success' }] } : {}),
  } } });
}
let toggledForWarm = false;
if (WARM > 0) {
  const r = settleOpeningSpineBeats(state, WARM_SETTLED_BEATS, state.tick);
  if (r.settled.length) state = { ...state, ...r.patch };
  const e = firstEdge();
  if (e && resolveAttentionMode(e.properties) === 'pause') {
    toggledForWarm = toggleAttentionMode(state.graph, e.id, state.ascendantId, state.tick).ok;
  }
}
const firstId: string | null = getFirstId(state.graph, state.ascendantId);

const cardSwings = new Map<string, string>();
// Promises: every follow-up the First's endings offer is taken (the reaction that plants a
// sequel when one does, else the first), and each planted sequel is followed to its end.
const sequelCasts = new Map<string, { wants: number; has: number; templateId: string }>();
const drawnCasts = new Map<string, { wants: number; has: number; templateId: string }>();
const heldCasts = new Map<string, { place: string; wants: number; has: number; templateId: string; actorId: string; people: { id: string; name: string; reused: boolean }[]; unbound: string[] }>();
const heldNoRoles = new Set<string>();
const reactedActions = new Set<string>();
let reactionsTaken = 0;
const promises = new Map<string, { label: string; planted: number; byPlayer: boolean; end?: string; endTick?: number }>();
const plantsSequel = (r: any) => (r.effects ?? []).some((e: any) => e.kind === 'encounter_seed');
function takeOfferedFollowUps(): void {
  if (!firstId) return;
  for (const a of [...(state.unifiedActions ?? [])] as any[]) {
    const reactions = a.aftermathSummary?.reactions ?? [];
    if (a.actorId !== firstId || reactions.length === 0 || reactedActions.has(a.actionId)) continue;
    reactedActions.add(a.actionId);
    const pick = reactions.find(plantsSequel) ?? reactions[0];
    const ctx: any = resolveAftermathContextForAgent(state, firstId, pick.id, { actionId: a.actionId });
    if ('error' in ctx) continue;
    const before = new Set((state.pendingEncounterSeeds ?? []).map((x: any) => x.seedId));
    state = applyEncounterAftermathReaction(state, ctx.action, ctx.reaction, state.tick, runtime).state;
    reactionsTaken++;
    for (const seed of (state.pendingEncounterSeeds ?? []) as any[]) {
      if (!before.has(seed.seedId)) promises.set(seed.seedId, { label: seed.seedLabel, planted: state.tick, byPlayer: true });
    }
  }
}
let heldSteps = 0; let heldWithCards = 0; let cardsPlayed = 0; let essenceSpent = 0;
// Dashboards: which cards a held step offered and which were played, and which place cards were cast, by id.
const cardsOfferedById: Record<string, number> = {}; const cardsPlayedById: Record<string, number> = {}; const castsById: Record<string, number> = {};
// THR-2255 — the decisions the world offered the god (a held step with a hand, a vision with
// choices, a gift beat), the Doom's feedings and absorptions (from the doom.* traces), the
// last-stage alert days, and the doom Rebukes the answer arm cast.
const decisionTicks: number[] = [];
let doomPushTicks = 0; let doomPushAbsorbed = 0; let doomPushEvents = 0; let doomAbsorbEvents = 0;
let doomRebukesCast = 0;
const doomAlertDaySet = new Set<number>();
const doomRebukeDaySet = new Set<number>();
let lastStageFrom: number | null = null;
const beatSeen = new Set<string>();
const alertedThisTick = new Set<string>(); // places the last-stage alert named this tick
const dayOf = (t: number) => Math.floor(t / TICKS_PER_DAY);
const apotheosisSteps: any[] = [];
function handleHeldSteps(): void {
  for (const a0 of [...(state.unifiedActions ?? [])]) {
    const live = (state.unifiedActions ?? []).find((x: any) => x.actionId === a0.actionId);
    if (!live || live.resolved || !isPlayerHoldLive(live, state.graph, state.tick)) continue;
    heldSteps++;
    const played: string[] = [];
    const bySphere: Record<string, number> = {}; // THR-2248 — credited to the Mandate as GameView records it (THR-2208)
    let pool = state.essencePool;
    const template: any = getUnifiedTemplateById(live.templateId) ?? getAnyEncounterById(live.templateId);
    if (template) {
      const step = resolveStepDefinition(template, live.currentStep, live.choiceHistory, live.climaxFit);
      let phase: any;
      try { phase = buildNudgePhaseModel({ template, activeAction: live, step, graph: state.graph, gameState: state, allowEmptyHand: true } as any); } catch { phase = undefined; }
      const cards: any[] = phase?.cards ?? [];
      for (const c of cards) { const k = String(c.id); cardsOfferedById[k] = (cardsOfferedById[k] ?? 0) + 1; }
      if (cards.length) { heldWithCards++; decisionTicks.push(state.tick); } // THR-2255: a held step with a hand is a decision
      // THR-2227 — each held Apotheosis step: its hand size and the bare chance it opens on.
      if (/apotheosis/.test(String(live.templateId))) {
        apotheosisSteps.push({
          tick: state.tick, step: live.currentStep, cards: cards.length,
          playable: cards.filter((c: any) => c.state === "playable").length,
          bareChance: Number((phase?.baseForecast?.successProbability ?? phase?.baseForecast?.probability ?? NaN)),
          bareTier: phase?.baseForecast?.tier ?? null, climaxLine: phase?.climaxLine?.kind ?? null,
          earnedSlots: live.climaxFit?.earnedSlots ?? 0,
        });
      }
      if (PLAYS) {
        const budget = phase?.budgetSphere ?? primary;
        let slotsTaken = 0;
        for (const c of cards) {
          // The step's own limit (`STEP_PLAY_LIMIT`), as the game's commit applies it.
          const slotCost = c.takesStep && phase?.playLimit !== undefined ? phase.playLimit : c.takesSlot ? 1 : 0;
          if (slotCost > 0 && phase?.playLimit !== undefined && slotsTaken + slotCost > phase.playLimit) continue;
          slotsTaken += slotCost;
          const r: any = spendNudgeEssence(pool, [{ sphere: c.sphere ?? undefined, cost: Math.max(0, c.essenceCost ?? 0) }] as any, budget as any);
          if (r.ok) { pool = r.pool; played.push(c.id); essenceSpent += r.spent; for (const [k, v] of Object.entries(r.bySphere ?? {})) bySphere[k] = (bySphere[k] ?? 0) + (v as number); }
        }
      }
    }
    cardsPlayed += played.length;
    for (const k of played) cardsPlayedById[k] = (cardsPlayedById[k] ?? 0) + 1;
    const spendPatch = played.length ? withEssenceSpend(state, pool, 'spend_nudge' as any) : {};
    state = {
      ...state, ...spendPatch,
      unifiedActions: (state.unifiedActions ?? []).map((x: any) =>
        x.actionId === live.actionId ? (() => { const m = addMandateSphereSpend(x.mandateSphereSpend, bySphere as any); return { ...releasePlayerHold(x), activeNudges: [...played], ...(m ? { mandateSphereSpend: m } : {}) }; })() : x),
    };
  }
}

// ─── THR-2229 — journey visions, answered in both arms ───────────────
let visionsAnswered = 0;
const visionChoices: string[] = [];
const ordealRolls: any[] = [];
function answerVisions(played: boolean): void {
  const pending: any[] = state.pendingVignettes ?? [];
  if (!pending.length) return;
  let pool = state.essencePool;
  let spent = false;
  for (const v of pending) {
    const data = v.data;
    const choices: any[] = data?.choices ?? [];
    let choice: any;
    if (played) {
      const affordable = choices.filter((c) => {
        const cost = c.effects?.essenceCost ?? 0;
        return cost <= 0 || spendAuthoredChoiceEssence(pool, cost, primary as any).ok;
      });
      choice = [...affordable].sort((a, b) => (b.effects?.essenceCost ?? 0) - (a.effects?.essenceCost ?? 0))[0];
    } else {
      choice = choices.find((c) => c.effects?.interventionType === 'withdrawn');
    }
    if (!choice) continue; // the Return (no choices) is closed below
    const cost = choice.effects?.essenceCost ?? 0;
    if (cost > 0) {
      const r: any = spendAuthoredChoiceEssence(pool, cost, primary as any);
      if (r.ok) { pool = r.pool; spent = true; essenceSpent += cost; }
    }
    const ordeal = !!data.isOrdeal;
    const was = isTracingEnabled();
    if (ordeal && !was) enableTracing();
    const bagBefore = ordeal ? readLuckState(state.graph.getNode(data.agentId)).bagDraws : undefined;
    recordJourneyChoice(state.graph, runtime, state.ascendantId, data, choice.id, state.tick, state.seed);
    if (ordeal) {
      const t: any = [...getTraces()].reverse().find((x: any) => x.category === 'journey.ordeal_roll' && x.actorId === data.agentId);
      if (!was) disableTracing();
      if (t) {
        const hit = (p: number) => t.roll <= Math.floor(p * 100);
        ordealRolls.push({
          tick: state.tick, choiceId: choice.id, band: t.band, outcome: t.outcome, lean: t.lean,
          chance: Number(t.chance.toFixed(3)), bareChance: Number(t.bareChance.toFixed(3)), roll: t.roll,
          luckDrawIndex: t.luckDrawIndex ?? bagBefore ?? null,
          // the lean decided the success line: the same roll at the bare chance lands on the other side
          leanDecisive: hit(t.chance) !== hit(t.bareChance),
        });
      }
    }
    visionChoices.push(`t${state.tick}:${data.templateId}:${choice.id}`);
    visionsAnswered++;
  }
  state = {
    ...state,
    ...(spent ? withEssenceSpend(state, pool, 'spend_nudge' as any) : {}),
    pendingVignettes: undefined,
  };
}

// ─── THR-2243 — the answer arm: receive the gifts, hold Stay, Rebuke ─
let stayCasts = 0; let rebukeCasts = 0; let stayHeldTicks = 0; let castAttempts = 0; let castsRefused = 0;
let stayHeldFrom: number | null = null; let rebukeHeldFrom: number | null = null;
// THR-2244 — how each Stay landed: clean (DOOM_STAY_RATE) or crooked (success_at_cost), by landing and by held tick.
let stayCleanLandings = 0; let stayCrookedLandings = 0; let stayCleanTicks = 0; let stayCrookedTicks = 0;
const stayEffectsSeen = new Set<string>();
const beatsReceived: string[] = [];
const rebuked = new Set<string>(); // `${rivalId}|${placeId}|${pressedAt}`: each pressing is answered once
const holds = (id: string) => (state.unlockedActionIds ?? []).includes(id);

/** Receive whatever gift beat is offered, as the player's Receive does (GameView's resolvePendingBeat call). */
function receiveGifts(): void {
  const pending = state.ascendantBeats?.pending;
  if (!pending) return;
  const def: any = getBeatDefinitionById(pending.beatId);
  // A selection beat takes its first option; an offering is let pass (it costs essence and is a choice).
  const chosenActionId = pending.kind === 'selection' ? def?.grantsActionIds?.[0] : undefined;
  try {
    const r: any = resolvePendingBeat(state, { ...(chosenActionId ? { chosenActionId } : {}), runtime, templateProvider: getUnifiedTemplateById },
      (id: string) => getUnifiedTemplateById(id) !== undefined);
    if (r.resolved || r.outcome === 'skipped') { state = r.state; beatsReceived.push(`t${state.tick}:${pending.beatId}:${r.outcome || 'received'}`); }
  } catch { /* fail-soft: an unresolvable beat stays pending */ }
}

/** Cast `templateId` on `targetId` through the player-cast seam, paid from the primary. */
function tryCast(templateId: string, targetId: string): boolean {
  const template: any = getUnifiedTemplateById(templateId);
  if (!template) return false;
  castAttempts++;
  try {
    const cast: any = preparePlayerCast({
      graph: state.graph, ascendantId: state.ascendantId, template, templateId, targetId, tick: state.tick,
      seed: AGENCY_CAST_SEED_BASE + castAttempts * 13, sphere: primary as any, runtime,
    });
    // commitPlayerCast clamps an overdraft to zero; the player's hand never offers an unaffordable card.
    if ((state.essencePool?.[primary] ?? 0) < cast.essenceCost) { castsRefused++; return false; }
    state = commitPlayerCast(state, { cast });
    return true;
  } catch { castsRefused++; return false; } // a refused cast costs this tick's attempt only
}

function answerClocks(): void {
  receiveGifts();
  const asc = state.ascendantId;
  if (holds(DOOM_STAY_TEMPLATE_ID)) {
    if (stayHeldFrom === null) stayHeldFrom = state.tick;
    const active = findHeldNonStackingEffect(state.controlEffects, DOOM_STAY_TEMPLATE_ID, asc, asc)
      ?? findPendingNonStackingCast(state.unifiedActions, DOOM_STAY_TEMPLATE_ID, asc, asc);
    if (active) {
      stayHeldTicks++;
      const held: any = findHeldNonStackingEffect(state.controlEffects, DOOM_STAY_TEMPLATE_ID, asc, asc);
      if (held) {
        const crookedValue = (getUnifiedTemplateById(DOOM_STAY_TEMPLATE_ID) as any)?.controlSpec?.ownerRuleOverride?.crookedValue;
        const crooked = held.ownerRuleOverride?.value === crookedValue;
        if (crooked) stayCrookedTicks++; else stayCleanTicks++;
        if (!stayEffectsSeen.has(held.effectId)) { stayEffectsSeen.add(held.effectId); if (crooked) stayCrookedLandings++; else stayCleanLandings++; }
      }
    }
    else if (tryCast(DOOM_STAY_TEMPLATE_ID, asc)) stayCasts++;
  }
  if (holds(RIVAL_REBUKE_TEMPLATE_ID)) {
    if (rebukeHeldFrom === null) rebukeHeldFrom = state.tick;
    for (const placeId of rebukablePlaceIds(state)) {
      const t: any = rebukeTargetFor(state, placeId);
      if (!t) continue;
      const key = `${t.rivalId}|${placeId}|${t.pressedAt}`;
      if (rebuked.has(key)) continue;
      if (tryCast(RIVAL_REBUKE_TEMPLATE_ID, placeId)) { rebukeCasts++; rebuked.add(key); }
    }
    // THR-2255 — and each place where the Doom fed, untended, once per feeding. In the last
    // stage the arm answers the daily alert instead (the place it names, the tick it fires), as
    // a player who reads it would: answering every feeding the tick it lands would leave the
    // alert nothing to name, and the predicate measures whether the alert is a choice.
    const inLastStage = lastStageFrom !== null;
    for (const placeId of [...rebukablePlaceIds(state)].sort()) {
      if (inLastStage && !alertedThisTick.has(placeId)) continue;
      const t: any = rebukeAnswerFor(state, placeId);
      if (!t || t.kind !== 'doom') continue;
      const key = `doom|${placeId}|${t.fedAt}`;
      if (rebuked.has(key)) continue;
      if (tryCast(RIVAL_REBUKE_TEMPLATE_ID, placeId)) { doomRebukesCast++; rebuked.add(key); doomRebukeDaySet.add(dayOf(state.tick)); }
    }
  }
}

// THR-2248 — the full player's place casts (census:mandate's godloc arm, on the agency route).
// placeAttempts counts each tick × short sphere with a place card; placeRefused counts the ones the
// purse could not pay — the predicate's purse-bite clause (plan THR-2245 Decision 5).
let placeCasts = 0; let placeEssence = 0; let placeEssP = 0; let placeEssS = 0;
let placeAttempts = 0; let placeRefused = 0;
const AGENCY_PLACE_CAST_SEED_BASE = 2245; // seeds the full arm's place casts
function cheapestPlaceCard(sphere: string): any | undefined {
  const pick = (cats: string[]) => (UNIFIED_ACTION_TEMPLATES as any[])
    .filter((t) => t.sphereAffinity === sphere && (t.essenceCost ?? 0) > 0 && (t.actorAffinities ?? []).includes('ascendant'))
    .filter((t) => (t.targetCategories ?? ['actor']).some((c: string) => cats.includes(c)))
    .sort((a, b) => a.essenceCost - b.essenceCost)[0];
  return pick(['location', 'sublocation']) ?? pick(['actor']);
}
function castPlaces(): void {
  const d = state.mandateDefinition; if (!d) return;
  // A careful player casts only in a sphere still short of its target (the Mandate's fill line
  // names the short sphere, THR-2236).
  const led = state.mandateState?.godLedger ?? { primary: 0, secondary: 0 };
  const short = (sp: string) => (sp === d.primarySphere
    ? led.primary < ((d as any).primaryTargetPoints ?? Infinity)
    : led.secondary < ((d as any).secondaryTargetPoints ?? Infinity));
  for (const sp of [d.primarySphere, d.secondarySphere].filter(short)) {
    const t = cheapestPlaceCard(sp); if (!t) continue;
    placeAttempts++;
    if ((state.essencePool?.[sp] ?? 0) < t.essenceCost) { placeRefused++; continue; }
    const cats: string[] = t.targetCategories ?? ['actor'];
    const pool = cats.includes('location') ? getPlaceNodes(state.graph)
      : cats.includes('sublocation') ? state.graph.getNodesByType('location').filter((n: any) => typeof n.properties?.parentLocationId === 'string')
      : state.graph.getNodesByType('actor').filter((n: any) => n.properties?.actorType === 'individual' && n.properties?.alive !== false);
    const subs: string[] = t.targetSubtypes ?? [];
    const req = Object.entries(t.requiredNodeProperties ?? {});
    const legal = (subs.length > 0 ? getLocationNodes(state.graph).filter((n: any) => subs.includes(n.properties?.locationSubtype ?? n.properties?.locationType)) : pool)
      .filter((n: any) => req.every(([k, v]) => (v === undefined ? n.properties?.[k] != null : n.properties?.[k] === v)));
    if (!legal.length) continue;
    const target = legal[(state.tick * 7919 + placeCasts) % legal.length];
    try {
      const cast: any = preparePlayerCast({ graph: state.graph, ascendantId: state.ascendantId, template: t, templateId: t.id, targetId: target.id, tick: state.tick, seed: AGENCY_PLACE_CAST_SEED_BASE + placeCasts * 13, sphere: sp, runtime });
      state = commitPlayerCast(state, { cast }); placeCasts++; castsById[t.id] = (castsById[t.id] ?? 0) + 1; placeEssence += cast.essenceCost ?? 0;
      if (sp === d.primarySphere) placeEssP += cast.essenceCost ?? 0; else placeEssS += cast.essenceCost ?? 0;
    } catch { /* a refused cast costs this tick's attempt only */ }
  }
}

// Dashboards — `--wide` (with `--arm full`): besides everything the full player does, try the
// cards it otherwise never touches. Every AGENCY_WIDE_EVERY ticks it opens the same Act row the
// Inspector shows (`actOnSlots`) on a handful of subjects and casts the available card it has
// cast least. Same gates as a person meets: unlocks, reaches, range, essence. What the rows
// offered, and why a card was locked, are counted by card id.
const WIDE = has('--wide');
const AGENCY_WIDE_EVERY = 12;
const AGENCY_WIDE_CAST_SEED_BASE = 2954;
const wideOfferedById: Record<string, number> = {}; const wideLockedById: Record<string, string> = {};
let wideCasts = 0; let wideRefused = 0;
const { actOnSlots } = await import('../src/engine/views/subjects/actOn');
const { computeEssenceIncome: computeEssenceIncomeForCensus } = await import('../src/engine/essenceIncome');
const { templateIdFromSlotId, payingSphere } = await import('../src/engine/targetActions');
function wideSubjects(): any[] {
  const out: any[] = [];
  const g = state.graph;
  const people = g.getNodesByType('actor').filter((n: any) => n.properties?.actorType === 'individual' && n.properties?.alive !== false);
  const pickOf = (xs: any[], salt: number) => (xs.length ? xs[(state.tick * 31 + salt) % xs.length] : undefined);
  if (firstId && g.getNode(firstId)) out.push({ kind: 'agent', id: firstId });
  const other = pickOf(people, 1); if (other) out.push({ kind: 'agent', id: other.id });
  const faction = pickOf(g.getNodesByType('actor').filter((n: any) => n.properties?.actorType === 'faction'), 2); if (faction) out.push({ kind: 'faction', id: faction.id });
  const place: any = pickOf(getPlaceNodes(g) as any[], 3);
  if (place) {
    out.push({ kind: 'location', id: place.id });
    if (Number.isFinite(place.properties?.hexCol) && Number.isFinite(place.properties?.hexRow)) out.push({ kind: 'hex', col: place.properties.hexCol, row: place.properties.hexRow });
  }
  const sub = pickOf(g.getNodesByType('location').filter((n: any) => typeof n.properties?.parentLocationId === 'string'), 4); if (sub) out.push({ kind: 'sublocation', id: sub.id });
  const thing = pickOf([...g.getNodesByType('artifact'), ...g.getNodesByType('artifact_legendary' as any)].filter((n: any) => /^reward_.+_\d+_/.test(String(n.id)) || n.type !== 'artifact'), 5); if (thing) out.push({ kind: 'artifact', id: thing.id });
  return out;
}
function castWide(): void {
  if (state.tick % AGENCY_WIDE_EVERY !== 0) return;
  for (const subject of wideSubjects()) {
    let read: any;
    try { read = actOnSlots(state, subject); } catch { read = null; }
    if (!read) continue;
    const open: { id: string; slot: any }[] = [];
    for (const slot of read.slots as any[]) {
      const id = templateIdFromSlotId(String(slot.id)); if (!id) continue;
      wideOfferedById[id] = (wideOfferedById[id] ?? 0) + 1;
      if (slot.available) open.push({ id, slot }); else if (slot.lockedReason) wideLockedById[id] = String(slot.lockedReason).slice(0, 80);
    }
    open.sort((a, b) => (castsById[a.id] ?? 0) - (castsById[b.id] ?? 0) || (a.slot.essenceCost ?? 0) - (b.slot.essenceCost ?? 0) || a.id.localeCompare(b.id));
    const pick = open[0]; if (!pick) continue;
    const t: any = getUnifiedTemplateById(pick.id); if (!t) continue;
    const sp = payingSphere(t, primary as any, state.essencePool as any);
    try {
      const cast: any = preparePlayerCast({ graph: state.graph, ascendantId: state.ascendantId, template: t, templateId: t.id, targetId: read.ctx.nodeId, tick: state.tick, seed: AGENCY_WIDE_CAST_SEED_BASE + wideCasts * 17, sphere: sp, runtime });
      state = commitPlayerCast(state, { cast }); wideCasts++; castsById[t.id] = (castsById[t.id] ?? 0) + 1;
    } catch { wideRefused++; }
  }
}

/**
 * Where a gift that never reached the hand was lost: never enqueued (its trigger never held
 * on this route), or enqueued and left pending (no Receive). Null when the card is held.
 */
function giftLostAt(cardId: string, beatId: string): string | null {
  if (holds(cardId)) return null;
  const fired: string[] = state.graph.getNode(state.ascendantId)?.properties?.milestoneBeatsFired ?? [];
  const pending = state.ascendantBeats?.pending?.beatId ?? null;
  if (!fired.includes(beatId)) {
    // A milestone enqueues only into an empty beat slot (BEAT_MAX_PENDING = 1): a beat nobody
    // receives keeps the slot, and every later gift waits behind it.
    return pending
      ? `${beatId} never enqueued: the one beat slot held ${pending}, which nothing received`
      : `${beatId} never enqueued: its trigger never held on this route`;
  }
  if (pending === beatId) return `${beatId} enqueued but still pending at t${state.tick}: nothing received it`;
  return `${beatId} enqueued and resolved without granting the card`;
}

/** The Twilight's beat 2 as the ceremony would show it now (fate line, then the climax lines). */
function beat2(): string | null {
  try {
    const f: any = firstFate(state);
    return f ? [f.line, ...(f.lines ?? [])].join(' ') : null;
  } catch { return null; }
}

// ─── THR-2253 — the race forecast, watched every tick (warm included) ─
// The shown state, read off MandateState.raceWatch (absent reads `hidden`). A turn is a move
// between two shown states naming different endings (isRaceTurn); first sight and a return
// from a data gap pass through `hidden` and so never count. raceAtClimax is the state shown
// on the first tick Doom's progress reaches DOOM_CLIMAX_START.
const shownRace = (): string => state.mandateState?.raceWatch?.shown ?? 'hidden';
let raceTurns = 0;
const raceTurnTicks: string[] = [];
let racePrev = 'hidden';
let raceFirstSeenAt: number | null = null;
let raceAtClimax: string | null = null;
let raceClimaxTick: number | null = null;
function watchRace(): void {
  const now = shownRace();
  if (raceFirstSeenAt === null && now !== 'hidden') raceFirstSeenAt = state.tick;
  if (isRaceTurn(racePrev, now)) { raceTurns++; raceTurnTicks.push(`t${state.tick}:${racePrev}→${now}`); }
  racePrev = now;
  if (raceClimaxTick === null && (state.doomClock?.progress ?? 0) >= DOOM_CLIMAX_START) { raceClimaxTick = state.tick; raceAtClimax = now; }
}

function snapshot() {
  const ff = (() => { try { return firstFate(state); } catch { return undefined; } })();
  const chapters: any[] = (state.chapterArchive ?? []).filter((c: any) => c.actorId === firstId);
  const bands: Record<string, number> = {};
  for (const c of chapters) { const b = String(c.outcome ?? 'none'); bands[b] = (bands[b] ?? 0) + 1; }
  const firstNode = firstId ? state.graph.getNode(firstId) : undefined;
  const thread = firstId ? state.graph.getOutgoingEdges(state.ascendantId, 'thread').find((e: any) => e.target === firstId) : undefined;
  const facts = (): any => {
    if (thread) return thread.properties;
    const note: any = state.graph.getNode(state.ascendantId)?.properties?.firstRemembered;
    return note && note.id === firstId ? note : undefined;
  };
  return {
    tick: state.tick,
    phase: state.phase,
    raceState: shownRace(), // THR-2253 — the race state the player sees (never the debug-forced one)
    doomStage: state.doomClock?.currentStage ?? null,
    doomProgress: Number((state.doomClock?.progress ?? 0).toFixed(3)),
    mandateStage: state.mandateState?.currentStage ?? null,
    mandateProgress: Number((state.mandateState?.progress ?? 0).toFixed(3)),
    mandateCompleted: !!state.mandateState?.completed,
    wonByPath: (state.mandateState as any)?.wonByPath ?? null,
    winPaths: ((state.mandateState as any)?.winPaths ?? []).map((w: any) => `${w.id}:${w.current}/${w.target}`).join(' '),
    ledgerP: Number((state.mandateState?.godLedger?.primary ?? 0).toFixed(1)),
    ledgerS: Number((state.mandateState?.godLedger?.secondary ?? 0).toFixed(1)),
    placeEssP: Math.round(placeEssP), placeEssS: Math.round(placeEssS), // THR-2248 — the full arm's place essence per sphere (fit projection input)
    firstFate: (ff as any)?.fate ?? 'none',
    // THR-2229 — the climax facts on the First's thread, and the Twilight beat 2 they read as.
    // A death sweeps the thread; the god's note on its First keeps the same facts.
    ordealOutcome: facts()?.ordealOutcome ?? null,
    ordealBand: facts()?.ordealBand ?? null,
    ordealLean: facts()?.ordealLean ?? null,
    apotheosisBand: facts()?.apotheosisBand ?? null,
    apotheosisGodPaid: facts()?.apotheosisGodPaid ?? null,
    returnEnding: facts()?.returnEnding ?? null,
    beat2: beat2(),
    firstAlive: !!firstNode && firstNode.properties?.deceased !== true,
    threadTier: thread?.properties?.tier ?? null,
    apotheosis: chapters.some((c: any) => /apotheosis/.test(String(c.templateId))),
    firstChapters: chapters.length,
    firstChapterIds: chapters.map((c: any) => `${c.templateId}:${c.outcome ?? '-'}`),
    bands,
    essenceTotal: Math.round(sum((SPHERE_NAMES as readonly string[]).map((s) => state.essencePool?.[s] ?? 0))),
    pool: Object.fromEntries((SPHERE_NAMES as readonly string[]).map((s) => [s, Number((state.essencePool?.[s] ?? 0).toFixed(1))]).filter(([, v]) => (v as number) > 0)),
    primarySphere: primary,
    income: Object.fromEntries(Object.entries(computeEssenceIncomeForCensus(state.graph, state.ascendantId, state.controlEffects, state.essencePool)).map(([k, v]) => [k, Number((v as number).toFixed(3))]).filter(([, v]) => v !== 0)),
  };
}

const t0 = Date.now();
let stopReason = 'ticks';
let restored = false;
const snaps: any[] = [];
for (let i = 0; i < TICKS; i++) {
  if (BUDGET_S > 0 && Date.now() - t0 > BUDGET_S * 1000) { stopReason = 'budget'; break; }
  const warming = state.tick < WARM;
  if (!warming && toggledForWarm && !restored) {
    const e = firstEdge();
    if (e) toggleAttentionMode(state.graph, e.id, state.ascendantId, state.tick);
    restored = true;
  }
  // THR-2255 — the doom.* traces of this tick only (read after it, cleared before the next).
  if (!warming && !isTracingEnabled()) enableTracing();
  clearTraces();
  alertedThisTick.clear();
  state = runTick(state, [], runtime);
  // What the played cards did to each roll (`StepProseRecord.cardSwing`): steps whose record
  // carries card lines were played into; the swing says whether the cards decided the band.
  for (const x of (state.unifiedActions ?? []) as any[]) for (const r of (x.stepProseHistory ?? []) as any[]) {
    if (r.cardSwing || (r.cardLines?.length ?? 0) > 0) cardSwings.set(`${x.actionId}:${r.index}`, r.cardSwing ?? 'same');
  }
  // A scene a planted sequel spawned: how many of the people its template casts did it arrive with?
  for (const x of (state.unifiedActions ?? []) as any[]) {
    const casts = x.spawnedFromSeedId ? sequelCasts : drawnCasts;
    if ((casts.get(x.actionId)?.has ?? -1) >= (x.supportBindings ?? []).length) continue;
    const wants = (getUnifiedTemplateById(x.templateId)?.supportBundle ?? []).filter((spec: any) => spec.delivery !== 'blocked-primitive').length;
    casts.set(x.actionId, { wants, has: (x.supportBindings ?? []).length, templateId: x.templateId });
  }
  // The people in a held mortal's scenes: how many roles are filled, by whom, and do they come back?
  for (const x of (state.unifiedActions ?? []) as any[]) {
    if (state.graph.getIncomingEdges(x.actorId, 'thread').length === 0) continue;
    const specs = (getUnifiedTemplateById(x.templateId)?.supportBundle ?? []).filter((spec: any) => spec.kind === 'actor' && spec.delivery !== 'blocked-primitive');
    if (specs.length === 0) { heldNoRoles.add(x.actionId); continue; }
    const bound = ((x.supportBindings ?? []) as any[]).filter((b) => b.kind === 'actor');
    const prev = heldCasts.get(x.actionId);
    if (prev && prev.has >= bound.length) continue;
    const at = state.graph.getOutgoingEdges(x.actorId, 'located_at')[0]?.target;
    const atNode = at ? state.graph.getNode(at) : undefined;
    const place = String((atNode?.properties as any)?.parentLocationId ?? at ?? '?');
    heldCasts.set(x.actionId, { place: prev?.place ?? place, wants: specs.length, has: bound.length, templateId: x.templateId, actorId: x.actorId,
      people: bound.map((b) => ({ id: b.nodeId, name: String(state.graph.getNode(b.nodeId)?.name ?? '?'), reused: b.reused })),
      unbound: specs.filter((sp: any) => !bound.some((b) => b.key === sp.key)).map((sp: any) => `${sp.supportRole}/${sp.delivery}`) });
  }
  for (const seed of (state.pendingEncounterSeeds ?? []) as any[]) {
    if (!promises.has(seed.seedId)) promises.set(seed.seedId, { label: seed.seedLabel, planted: seed.plantedTick ?? state.tick, byPlayer: false });
  }
  if (!warming) {
    for (const tr of getTraces() as any[]) {
      if (tr.category === 'encounter_seed_triggered') {
        const p = promises.get(tr.seedId);
        if (p) { p.end = tr.outcome === 'fired' || (tr.resolvedTemplateId && tr.resolvedTemplateId !== 'none' && !tr.outcome) ? `scene ${tr.resolvedTemplateId}` : `${tr.outcome ?? 'ended'}${tr.discardReason ? ` (${tr.discardReason})` : ''} ${tr.resolvedTemplateId ?? ''}`.trim(); p.endTick = state.tick; }
      }
    }
    if (PLAYS) takeOfferedFollowUps();
    for (const tr of getTraces() as any[]) {
      if (tr.category === 'doom.fed') { doomPushTicks += tr.magnitude ?? 0; doomPushEvents++; }
      else if (tr.category === 'doom.feed_absorbed') { doomPushAbsorbed += tr.magnitude ?? 0; doomAbsorbEvents++; }
      else if (tr.category === 'doom.feed_alert') { doomAlertDaySet.add(dayOf(tr.tick ?? state.tick)); alertedThisTick.add(tr.placeId); }
    }
    if (lastStageFrom === null && (state.doomClock?.currentStage ?? 0) >= DOOM_FEED_ALERT_FROM_STAGE) lastStageFrom = state.tick;
    const pb: any = state.ascendantBeats?.pending;
    if (pb && !beatSeen.has(pb.beatId)) { beatSeen.add(pb.beatId); decisionTicks.push(state.tick); }
    for (const v of (state.pendingVignettes ?? []) as any[]) if ((v?.data?.choices ?? []).length) decisionTicks.push(state.tick);
  }
  if (warming) state = unattended(state);
  else handleHeldSteps();
  answerVisions(PLAYS && !warming);
  if ((ARM === 'answer' || ARM === 'full') && !warming) answerClocks();
  // The wide player spreads its essence over every card it holds, so it leaves the cheapest-place-card habit out.
  if (ARM === 'full' && !warming && !WIDE) castPlaces();
  if (WIDE && ARM === 'full' && !warming) castWide();
  watchRace();
  if (state.tick % SNAP_EVERY === 0) snaps.push(snapshot());
  if (state.tick % AGENCY_PROGRESS_EVERY === 0) console.error(`[agency] t${state.tick} ${((Date.now() - t0) / 1000).toFixed(0)}s held=${heldSteps} played=${cardsPlayed}`);
  if (state.phase && state.phase !== 'playing') { stopReason = `phase=${state.phase}`; break; }
}
const end = snapshot();
const ms = Date.now() - t0;
// THR-2243 — every arm says whether it held the two clock verbs, and where a gift was lost.
const clockVerbs = {
  stayHeld: holds(DOOM_STAY_TEMPLATE_ID), rebukeHeld: holds(RIVAL_REBUKE_TEMPLATE_ID),
  stayHeldFrom, rebukeHeldFrom, stayCasts, rebukeCasts, stayHeldTicks, castsRefused, beatsReceived,
  stayCleanLandings, stayCrookedLandings, stayCleanTicks, stayCrookedTicks,
  stayGiftLostAt: giftLostAt(DOOM_STAY_TEMPLATE_ID, MILESTONE_FIRST_STAGE_BEAT_ID),
  rebukeGiftLostAt: giftLostAt(RIVAL_REBUKE_TEMPLATE_ID, MILESTONE_FIRST_REBUKE_BEAT_ID),
};
// THR-2255 — the last stage: decisions per in-game day before it and in it, the Doom's feedings.
const perDay = (from: number, to: number, extra = 0) => (to > from
  ? (decisionTicks.filter((t) => t >= from && t < to).length + extra) / ((to - from) / TICKS_PER_DAY) : null);
const lastEnd = state.tick + 1;
const alertDaysInLast = lastStageFrom === null ? 0 : [...doomAlertDaySet].filter((d) => d >= dayOf(lastStageFrom!)).length;
const lastStage = {
  lastStageFrom,
  decisionsPerDayBeforeLastStage: lastStageFrom === null ? null : perDay(WARM, lastStageFrom),
  decisionsPerDayLastStage: lastStageFrom === null ? null : perDay(lastStageFrom, lastEnd),
  decisionsPerDayLastStageWithAlerts: lastStageFrom === null ? null : perDay(lastStageFrom, lastEnd, alertDaysInLast),
  doomAlertDays: doomAlertDaySet.size,
  doomAlertDaysAnswered: [...doomAlertDaySet].filter((d) => doomRebukeDaySet.has(d)).length,
};
const lastStageVerdict = lastStagePredicate(lastStage, LAST_STAGE_DECISION_SHARE);
const doomFeeds = {
  doomPushTicks: Number(doomPushTicks.toFixed(2)), doomPushEvents, doomPushAbsorbed: Number(doomPushAbsorbed.toFixed(2)), doomAbsorbEvents,
  doomRebukesCast, ...lastStage, lastStageVerdict,
};
const race = { raceTurns, raceTurnTicks, raceFirstSeenAt, raceAtClimax, raceClimaxTick, raceShownAtEnd: shownRace() };
const result = { ...race, heldCardIds: [...(state.unlockedActionIds ?? [])], wide: WIDE, wideCasts, wideRefused, wideOfferedById, wideLockedById, cardsOfferedById, cardsPlayedById, castsById, placeCasts, placeEssence: Math.round(placeEssence), placeAttempts, placeRefused, seed: SEED, arm: ARM, warm: WARM, ranTo: state.tick, seconds: Math.round(ms / 1000), stopReason, heldSteps, heldWithCards, cardsPlayed, essenceSpent: Math.round(essenceSpent), apotheosisSteps, visionsAnswered, visionChoices, ordealRolls, ...clockVerbs, ...doomFeeds, end, snaps,
  // Read by the dashboards (scripts/dashboard/collect.mjs): what the log lines below print.
  cardSwingCounts: { turned: [...cardSwings.values()].filter((v) => v === 'turned').length, cost: [...cardSwings.values()].filter((v) => v === 'cost').length, same: [...cardSwings.values()].filter((v) => v === 'same').length },
  reactionsTaken,
  sequels: { planted: promises.size, returned: [...promises.values()].filter((p) => p.end?.startsWith('scene ')).length, waiting: [...promises.values()].filter((p) => !p.end).length },
  heldCast: (() => {
    const all = [...heldCasts.values()];
    const seen = new Map<string, number>();
    for (const c of all) for (const q of c.people) seen.set(`${c.actorId}|${q.id}`, (seen.get(`${c.actorId}|${q.id}`) ?? 0) + 1);
    return { scenes: all.length + heldNoRoles.size, withRoles: all.length, nobody: all.filter((c) => c.has === 0).length, rolesEmpty: all.reduce((n, c) => n + c.unbound.length, 0), people: seen.size, returning: [...seen.values()].filter((n) => n > 1).length };
  })(),
  castScenes: { drawn: [...drawnCasts.values()].filter((c) => c.wants > 0).length, drawnNobodyBound: [...drawnCasts.values()].filter((c) => c.wants > 0 && c.has === 0).length },
  decisionTicks,
};
const { firstChapterIds, ...endShort } = end;
console.log(JSON.stringify({ ...result, end: endShort, snaps: undefined }));
{
  const n = (k: string) => [...cardSwings.values()].filter((v) => v === k).length;
  console.log(`  card swings: ${heldWithCards} steps played into · turned ${n('turned')} · cost ${n('cost')} · recorded with card lines and no swing ${n('same')}`);
}
{
  const mine = [...promises.values()].filter((p) => p.byPlayer);
  const rest = [...promises.values()].filter((p) => !p.byPlayer);
  const tally = (list: typeof mine) => {
    const by = new Map<string, number>();
    for (const p of list) { const k = p.end ? (p.end.startsWith('scene ') ? 'came back as a scene' : p.end.split(' ')[0]) : 'still waiting'; by.set(k, (by.get(k) ?? 0) + 1); }
    return [...by.entries()].map(([k, n]) => `${k} ${n}`).join(' · ') || 'none';
  };
  console.log(`  promises: ${reactionsTaken} follow-ups taken on the First's endings · sequels they planted ${mine.length}: ${tally(mine)}`);
  console.log(`  other planted sequels ${rest.length}: ${tally(rest)}`);
  const casts = [...sequelCasts.values()].filter((c) => c.wants > 0);
  const empty = casts.filter((c) => c.has === 0);
  console.log(`  sequel scenes that cast people: ${casts.length} · arrived with nobody bound ${empty.length} · partly bound ${casts.filter((c) => c.has > 0 && c.has < c.wants).length}`);
  const drawn = [...drawnCasts.values()].filter((c) => c.wants > 0);
  console.log(`  for comparison, drawn scenes that cast people: ${drawn.length} · nobody bound ${drawn.filter((c) => c.has === 0).length} · partly bound ${drawn.filter((c) => c.has > 0 && c.has < c.wants).length}`);
  console.log(`    nobody bound, e.g.: ${[...new Set(empty.map((c) => c.templateId))].slice(0, 8).join(' · ')}`);
  const drawnEmpty = new Map<string, number>();
  for (const c of drawn.filter((d) => d.has === 0)) drawnEmpty.set(c.templateId, (drawnEmpty.get(c.templateId) ?? 0) + 1);
  console.log(`    drawn with nobody bound: ${[...drawnEmpty.entries()].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([id, n]) => `${id} x${n}`).join(' · ')}`);
  for (const p of mine) console.log(`    t${p.planted} "${p.label}" -> ${p.end ? `${p.end} (t${p.endTick}, ${p.endTick! - p.planted} ticks)` : 'still waiting'}`);
}
{
  const all = [...heldCasts.values()];
  const tallyOf = (xs: string[]) => { const m = new Map<string, number>(); for (const k of xs) m.set(k, (m.get(k) ?? 0) + 1); return [...m.entries()].sort((a, b) => b[1] - a[1]); };
  const seen = tallyOf(all.flatMap((c) => c.people.map((p) => `${c.actorId}|${p.id}|${p.name}`)));
  console.log(`  held mortals' scenes: ${all.length + heldNoRoles.size} · with no role for a person ${heldNoRoles.size} · with roles ${all.length}: nobody in them ${all.filter((c) => c.has === 0).length}, some ${all.filter((c) => c.has > 0 && c.has < c.wants).length}, all ${all.filter((c) => c.has >= c.wants).length}`);
  console.log(`    people cast ${seen.length} · seen once ${seen.filter(([, n]) => n === 1).length} · twice or more ${seen.filter(([, n]) => n > 1).length} · most seen: ${seen.slice(0, 8).map(([k, n]) => `${k.split('|')[2]} x${n}`).join(' · ')}`);
  const perPlace = tallyOf(all.map((c) => `${c.actorId}|${c.place}`));
  console.log(`    a mortal's scenes with roles, by place: ${perPlace.length} mortal-places · scenes at a place she already had one ${all.length - perPlace.length} of ${all.length} · ${perPlace.slice(0, 6).map(([k, n]) => `${state.graph.getNode(k.split('|')[1])?.name ?? k.split('|')[1]} x${n}`).join(' · ')}`);
  console.log(`    role families asked for: ${tallyOf(all.flatMap((c) => (getUnifiedTemplateById(c.templateId)?.supportBundle ?? []).filter((sp: any) => sp.kind === 'actor').map((sp: any) => `${c.actorId.slice(-4)}:${sp.supportRole}`))).filter(([, n]) => n > 1).map(([k, n]) => `${k} x${n}`).join(' · ') || 'none twice'}`);
  console.log(`    roles left empty: ${tallyOf(all.flatMap((c) => c.unbound)).slice(0, 12).map(([k, n]) => `${k} x${n}`).join(' · ')}`);
  console.log(`    scenes with nobody: ${tallyOf(all.filter((c) => c.has === 0).map((c) => c.templateId)).slice(0, 12).map(([k, n]) => `${k} x${n}`).join(' · ')}`);
  console.log(`    names: ${[...new Set(all.flatMap((c) => c.people.map((p) => p.name)))].slice(0, 30).join(' · ')}`);
}
console.log(`  first chapters: ${firstChapterIds.join(' · ')}`);
console.log(`  doom feeds: pushed ${doomFeeds.doomPushTicks} clock ticks in ${doomPushEvents} feedings · absorbed ${doomFeeds.doomPushAbsorbed} in ${doomAbsorbEvents} · doom Rebukes cast ${doomRebukesCast}`);
console.log(`  ${lastStageLine(SEED, lastStage, lastStageVerdict, LAST_STAGE_DECISION_SHARE)}`);
console.log(`  race: first shown t${raceFirstSeenAt ?? '-'} · ${raceTurns} turn(s)${raceTurnTicks.length ? ` (${raceTurnTicks.join(', ')})` : ''} · at Doom ${DOOM_CLIMAX_START} (t${raceClimaxTick ?? '-'}) ${raceAtClimax ?? 'unreached'} · at end ${race.raceShownAtEnd}`);
if (OUT) { fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(result, null, 1)); }
