/**
 * Tuning reading: how many held mortals does a game lose?
 *
 *   npm run tune:reading -- --seeds 42 --ticks 360 --bound 3 --play
 *
 * The seeded game (as the dashboards build it: `/?view=game&seeded&size=medium`, opening
 * settled, the First bonded) with `--bound` more mortals held on "Asks you". Without
 * `--play` nobody plays (every held step is released: the worst case). With `--play` a
 * simple player answers every held step with every card the pool can pay for, in hand
 * order (the agency census's greedy arm), for every held mortal.
 *
 * One short game, one question, so a sweep (`npm run sweep`) can ask it many times.
 * The last line printed is one JSON object: `{ seed, play, held, lost, firstLost, ends }`,
 * with `rolledWithCards` and `cardsTurned` (rolls the played cards turned from lost to held).
 * `--stories` adds `storyRuns`: per held mortal, each asked story as `[tick, won, wear and bar before,
 * wear and bar after, template, hardest bare chance, in the circle]`, the input of `model:loss-runs`.
 * `--steps` also prints one JSON line per held step: its hand, the chance without and with
 * the cards, the roll, the outcome and the card lines the player read; each hand entry is
 * `id|state|cost|odds shift`. `misread` marks a step of a scene written for a reputation: true when the
 * mortal does not have it, or has its opposite when the name itself brought the scene (always a defect). `--aftermath` also prints each held scene's ending rows.
 * A mortal is lost when they are dead, pruned, or have let go of the thread.
 * Christian's target (2026-12-13): a game loses between one in four and one in three.
 */
import { DOOM_CARD_FLAT_TICKS } from '../src/data/game-config';
import { LESSONS_ENABLED } from '../src/data/lessons-content';
import { MANDATE_CAST_POINTS_PER_ESSENCE } from '../src/data/game-config';
import { takeOfferedCard } from '../src/engine/cardDeck';
import { initializeGameStateFromIdentity, devSeedTheFirst, devSeedAscendantTestPackage, DEV_ASCENDANT_IDENTITY } from '../src/engine/gameInit';
import type { MapSizePreset } from '../src/engine/gameInit';
import { deriveCosmologyFromIdentity } from '../src/engine/remembrance';
import { DEV_SHOWCASE_DOOM_ARCHETYPE } from '../src/engine/doomArchetypeSelection';
import { offerArrivalSpineBeat, settleOpeningSpineBeats, resolvePendingBeat } from '../src/engine/ascendantBeat';
import { runTick, resetEventCounter } from '../src/engine/orchestrator';
import { unattended, isPlayerHoldLive, releasePlayerHold } from '../src/engine/playerStepHold';
import { currentRung, rungMarks } from '../src/engine/godProgression';
import { createSimulationRuntime, touchStructure } from '../src/engine/simulationRuntime';
import { resetReputationTraitInit } from '../src/engine/phaseReputationTraits';
import { resolveStepDefinition } from '../src/engine/unifiedActionLifecycle';
import { getUnifiedTemplateById } from '../src/data/unified-action-templates';
import { getAnyEncounterById } from '../src/data/encounter-content';
import { buildNudgePhaseModel } from '../src/engine/views/stage/buildNudgePhaseModel';
import { spendNudgeEssence } from '../src/components/Game/encounter-stage/nudgeCommit';
import { withEssenceSpend } from '../src/engine/essenceMovement';
import { addMandateSphereSpend } from '../src/engine/mandateLedger';
import { LOSS_OUTCOMES } from '../src/types/unifiedAction';
import { knownForTheOpposite, missingRequiredReputation } from '../src/engine/reputationFit';
import { NAME_SCENE_SEED_PREFIX } from '../src/data/name-scene-content';
import { isRoutineTemplate } from '../src/engine/attentionCadence';
import { heldPlaces } from '../src/engine/heldGround';
import { readCircleGrowth, standsInGodsCircle, standWith } from '../src/engine/godsCircle';
import { getCompanions } from '../src/engine/companions';
import { WALKS_WITH_ROW_ID, WALKS_WITH_LEFT_ROW_ID } from '../src/engine/walksWithHer';
import { computeEssenceIncomeBreakdown } from '../src/engine/essenceIncome';
import { computeMaxEssence } from '../src/engine/influence';
import { computeSourceIncome } from '../src/engine/essenceSources';
import { computeThreadYield } from '../src/engine/dominion';
import { buildHandCards } from '../src/engine/views/godRail';
import { measureWinPaths, measureWinPathDetail } from '../src/engine/winPaths';
import { executeGraphOps } from '../src/engine/graphOpExecutor';
import { presenceHex, godsCircleRadius } from '../src/engine/godsCircle';
import { resolveLocationToHex } from '../src/engine/encounterAwareness';
import { earnedReachOf, godAnchors } from '../src/engine/anchors';
import { getLocationNodes } from '../src/engine/sublocationShape';
import { hexDistance } from '../src/lib/hexMath';
import { ageSeasonIndex, AGE_SEASON_ENDS } from '../src/engine/ageSeason';
import { recordJourneyChoice } from '../src/engine/journeyEngine';
import { companionOfferDue, bindRoadCompanion } from '../src/engine/roadCompanions';
import { applyEncounterAftermathReaction } from '../src/engine/encounterAftermath';
import { COMPANION_BEAT_ID } from '../src/data/road-companion-constants';

/* eslint-disable @typescript-eslint/no-explicit-any */

const DEFAULT_TICKS = 360; // one year is one age
const DEFAULT_BOUND = 3;   // the First and three more: a game holds three to six
const OPENING_BEATS = ['beat.spine.the_seat', 'beat.spine.thing_left_behind', 'beat.spine.the_first_word'];

const argv = process.argv.slice(2);
const arg = (n: string) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
const seeds = (arg('--seeds') ?? '42').split(',').map(Number);
const ticks = Number(arg('--ticks') ?? DEFAULT_TICKS);
const bound = Number(arg('--bound') ?? DEFAULT_BOUND);
const map = (arg('--map') ?? 'medium') as MapSizePreset;
const play = argv.includes('--play');
const STAND = arg('--stand') ?? 'first';
/** `--steps`: also print one JSON line per held step (its hand, the bare chance, what the cards did). */
const stepsOut = argv.includes('--steps');
/** `--aftermath`: also print each held scene's ending rows (kind, polarity, category, title). */
const aftermathOut = argv.includes('--aftermath');
/**
 * `--follow`: the player also answers the choice under a finished story, and takes the option that
 * plants a scene to come (else the first). Without it no choice is ever answered, so no follow-up
 * scene is met: the readings before 2026-12-26 were all taken that way.
 */
const follow = argv.includes('--follow');
/** `--economy`: also print one JSON line every 60 ticks: the pools, where income comes from, places controlled, map cards held. */
const economyOut = argv.includes('--economy');
/** `--cards K`: the test player plays at most K priced cards a step (default: every card it can pay for). */
const cardsMax = Number(arg('--cards') ?? Infinity);
/** `--cardsLate K`: from the age's autumn on the player plays at most K priced cards a step (default: as `--cards`). */
const cardsLateMax = Number(arg('--cardsLate') ?? cardsMax);
/** `--defend`: with `--claim`, the test player pays to undo a rival's contest or desecration at once. */
const defend = argv.includes('--defend');
const RANGE = argv.includes('--range');
/**
 * `--bargain`: the test player also takes every card that is paid for in Doom (job `doom`: the Bargain
 * and four authored cards). They cost no essence, so the player used to take each one it was dealt, and
 * each one speeds the Doom for the rest of the age. A standard player leaves them (default).
 */
const bargain = argv.includes('--bargain');
/**
 * `--offers N`: the player binds mortals the way the game offers them ("Who else will you bind?",
 * `roadCompanions.ts`): when an offer is due it takes the first person offered and pays the price,
 * until it holds N mortals beside the First. Use with `--bound 0`, so the game starts with the
 * First alone as a real game does. An offer the pool cannot pay for is passed and comes again a gap later.
 */
const offersMax = Number(arg('--offers') ?? 0);
const DEFEND_COST = 4;
/**
 * `--claim N`: the player also takes places. Every 60 ticks from tick 30 it consecrates the nearest
 * unclaimed settlement to its presence (First Devotion's own write, 5 essence from the fullest pool),
 * up to N places, and every 30 ticks deepens each one (Tended Ground's write, 3 essence). A claim or
 * a deepening the pools cannot pay for is skipped. It answers "does holding places pay?".
 */
const claimMax = Number(arg('--claim') ?? 0);
/** `--claimEvery T`: ticks between two claims (default 60, five days). */
const CLAIM_COST = 5, DEEPEN_COST = 3, CLAIM_EVERY = Number(arg('--claimEvery') ?? 60), CLAIM_FROM = 30, DEEPEN_EVERY = Number(arg('--deepenEvery') ?? 30);
const quietLog = console.log;
console.log = () => {}; console.warn = () => {};

for (const seed of seeds) {
  const started = Date.now();
  resetEventCounter();
  resetReputationTraitInit();
  const runtime = createSimulationRuntime();
  const identity = DEV_ASCENDANT_IDENTITY;
  const cosmology = deriveCosmologyFromIdentity({ sphereAlignment: identity.sphereAlignment, mortalTags: identity.mortalTags, hungerId: identity.hungerId });
  let state: any = initializeGameStateFromIdentity(identity, seed, cosmology, map, DEV_SHOWCASE_DOOM_ARCHETYPE).state;
  const firstId: string | undefined = devSeedTheFirst(state);
  devSeedAscendantTestPackage(state);
  {
    const arrival: any = offerArrivalSpineBeat(state);
    if (arrival.ascendantBeats) state = { ...state, ...arrival };
    const settled: any = settleOpeningSpineBeats(state, OPENING_BEATS, state.tick);
    if (settled.settled.length) state = { ...state, ...settled.patch };
  }
  const lessonsTaken: string[] = [];
  const held = new Map<string, string>();
  const nameOf = (n: any) => String(n?.name ?? n?.properties?.name ?? n?.id);
  if (firstId) held.set(firstId, nameOf(state.graph.getNode(firstId)));
  for (const n of state.graph.getNodesByType('actor')
    .filter((n: any) => n.id !== firstId && n.properties.actorType === 'individual' && n.properties.spotlightTier === 'spotlight')
    .slice(0, bound)) {
    state.graph.addEdge({
      id: `edge_thread_tune_${n.id}`, source: state.ascendantId, target: n.id, type: 'thread',
      properties: { courtPosition: 'retinue', attentionMode: 'pause', tier: 1, ticksAtCurrentTier: 0, establishedTick: 0,
        totalEssenceSpent: 0, maintenanceCurrent: true, awareness: 'faith', readBackstoryTier: 0, beatHistory: [] },
    } as never);
    held.set(n.id, nameOf(n));
  }
  touchStructure(runtime);

  const primary = identity.sphereAlignment.primary as string;
  let heldSteps = 0, cardsPlayed = 0;
  /** Held steps that showed the held-ground mark, and those where the mortal was on held ground (`heldGround.ts`). */
  let groundShown = 0, onHeldGround = 0;
  /** Steps that rolled with cards played, and how many of those rolls the cards turned (`StepProseRecord.cardSwing`). */
  const swings = new Map<string, string>();
  /** Held steps a held place turned from lost to held (`StepProseRecord.groundHeld`). */
  const groundTurned = new Set<string>();
  const stepLog = new Map<string, any>();
  /** For the economy model: what hands asked and what was paid, and how many steps were stories or chores. */
  let handAsked = 0, handCards = 0, sceneSpent = 0, storySteps = 0, choreSteps = 0;
  /**
   * Pace: how the age's length is spent. Story steps asked in each of the age's seasons, the tick each
   * season ended (the Doom's progress crossing `AGE_SEASON_ENDS`, then filling), and what moved the Doom
   * besides its own clock: `doomFed` is Doom ticks pushed by failures, `doomRate` its rate at the end
   * (1 unless a card paid in Doom raised it).
   */
  const stepsBySeason = [0, 0, 0, 0];
  const seasonEndedAtTick: (number | null)[] = [null, null, null, null];
  let doomFed = 0, doomCardsPlayed = 0, tradesOffered = 0, tradesPlayed = 0;
  const tradesPolicy = (() => { const i = process.argv.indexOf('--trades'); return i >= 0 ? process.argv[i + 1] : undefined; })();
  /** The tick each attunement mark (what opens the god's rungs) was reached, in order. */
  const marksAtTick: number[] = [];
  /** The First's journey visions the player answered, as `phase@tick`, and what the Return made of her. */
  const visions: string[] = [];
  let returnEnding: string | null = null;
  /**
   * Winter: the tick the Return was told, the stories held mortals had open then (`template@step`),
   * how many ticks later each one closed (null: still open at the end), and story steps asked after it.
   */
  let returnTick: number | null = null, stepsAfterReturn = 0;
  const openAtReturn = new Map<string, { template: string; closedAfter: number | null }>();
  /**
   * Loops (`pace.loops`): what one turn of each of the game's loops took in this game, for the loop
   * model (`npm run model:loops`). A story is one non-routine action of a held mortal, from its start
   * to its resolution; `asked` is how many of its steps stopped for the player.
   */
  let walksJoined = 0, walksLeft = 0;
  const standBefore = new Map<string, { wear: number; ratio: number }>();
  const storyLog = new Map<string, { actor: string; t0: number; t1: number | null; steps: number; asked: number; won: boolean | null; template?: string; tier?: string }>();
  const cardTakenAtTick: number[] = [];
  /** `--offers`: the tick each mortal was bound from an offer, and every offer as `tick:bound|passed`. */
  const boundByOffer: number[] = [];
  const offerLog: string[] = [];
  /** Asked story steps, as `[tick, season, mortals held then]`, and the pools' fill when each was asked. */
  const askedAt: number[][] = [];
  const tierAtTick = new Map<string, number[]>();
  const poolFillByDay: number[] = [];
  /** Win paths every six days, as `tick:legend/dominion/apotheosis`. */
  const winPathsLog: string[] = [];
  /** The tick Legend's count first reached each number, and the tick each way first stood full (within three ticks). */
  const legendAt: Record<number, number> = {};
  const wayFullAt: Record<string, number> = {};
  const dominionHow: string[] = [];
  const med = (xs: number[]) => { if (!xs.length) return null; const a = [...xs].sort((x, y) => x - y); return a[Math.floor(a.length / 2)]; };
  /**
   * Answer every waiting journey vision the way the game's own screen does (`recordJourneyChoice`,
   * then the price from the primary pool): the first choice the pool can pay for. Without this the
   * First never leaves her Call in a simulated game, because a vision waits for the player.
   */
  function answerVisions(): void {
    for (const v of [...(state.pendingVignettes ?? [])] as any[]) {
      const data = v.data;
      if (!data) continue;
      const pool = { ...state.essencePool } as Record<string, number>;
      const choice = ((data.choices ?? []) as any[]).find(c => (c.effects?.essenceCost ?? 0) <= (pool[primary] ?? 0)) ?? (data.choices ?? [])[0];
      if (choice && data.phase !== 'return') {
        if (!recordJourneyChoice(state.graph, runtime, state.ascendantId, data, choice.id, state.tick, state.seed)) continue;
        const cost = Math.max(0, choice.effects?.essenceCost ?? 0);
        if (cost > 0 && (pool[primary] ?? 0) >= cost) { pool[primary] -= cost; state = { ...state, essencePool: pool }; }
      }
      visions.push(`${data.phase}@${state.tick}`);
      state = { ...state, pendingVignettes: (state.pendingVignettes ?? []).filter((x: any) => x.id !== v.id) };
    }
    if (firstId && returnEnding === null) {
      const e: any = state.graph.getOutgoingEdges(state.ascendantId, 'thread').find((x: any) => x.target === firstId);
      if (e?.properties?.returnEnding != null) {
        returnEnding = String(e.properties.returnEnding); returnTick = state.tick;
        for (const a of (state.unifiedActions ?? []) as any[]) if (!a.resolved && held.has(a.actorId) && !ends.has(a.actorId) && !isRoutineTemplate(a.templateId)) openAtReturn.set(a.actionId, { template: a.templateId, closedAfter: null });
      }
    }
  }
  /** Every held step: play each card the pool can still pay for, then let the step go. */
  function playHeldSteps(): void {
    for (const a0 of [...(state.unifiedActions ?? [])] as any[]) {
      const live = (state.unifiedActions ?? []).find((x: any) => x.actionId === a0.actionId);
      if (!live || live.resolved || !isPlayerHoldLive(live, state.graph, state.tick)) continue;
      heldSteps++;
      if (!isRoutineTemplate(live.templateId)) {
        let sl = storyLog.get(live.actionId);
        if (!sl) { sl = { actor: live.actorId, t0: Number(live.startTick ?? state.tick), t1: null, steps: 0, asked: 0, won: null }; storyLog.set(live.actionId, sl); }
        sl.asked++;
      }
      const played: string[] = [];
      const bySphere: Record<string, number> = {};
      let pool = state.essencePool;
      const template: any = getUnifiedTemplateById(live.templateId) ?? getAnyEncounterById(live.templateId);
      if (template) {
        let phase: any;
        try {
          const step = resolveStepDefinition(template, live.currentStep, live.choiceHistory, live.climaxFit);
          phase = buildNudgePhaseModel({ template, activeAction: live, step, graph: state.graph, gameState: state, allowEmptyHand: true } as any);
        } catch { phase = undefined; }
        if (phase?.heldGround) { groundShown++; if (phase.heldGround.on) onHeldGround++; }
        {
          // `--stories`: the hardest bare chance the story asked, and whether she stood in the circle.
          const slp: any = storyLog.get(live.actionId);
          const bare = Number(phase?.baseForecast?.probability ?? NaN);
          if (slp && Number.isFinite(bare)) { slp.bare = Math.min(slp.bare ?? 1, bare); slp.circle = standsInGodsCircle(state as any, live.actorId) ? 1 : 0; }
        }
        const budget = phase?.budgetSphere ?? primary;
        const stepKey = `${live.actionId}:${live.currentStep}`;
        // A step held a second time is a step the player is asked twice.
        if (stepsOut && stepLog.has(stepKey)) quietLog(JSON.stringify({ seed, askedTwice: live.templateId, step: live.currentStep, tick: state.tick, firstTick: stepLog.get(stepKey).tick }));
        if (stepsOut) stepLog.set(stepKey, {
          tick: state.tick, template: live.templateId, step: live.currentStep, chore: isRoutineTemplate(live.templateId),
          // Story steps whose scene is written for a reputation, and whether this mortal has it.
          ...(template?.requiredTargetTraits?.length ? { misread: live.spawnedFromSeedId?.startsWith(NAME_SCENE_SEED_PREFIX)
            ? knownForTheOpposite(state.graph, live.actorId, template)
            : missingRequiredReputation(state.graph, live.actorId, template).length > 0 } : {}),
          bare: Number((phase?.baseForecast?.probability ?? NaN).toFixed?.(2)),
          hand: ((phase?.cards ?? []) as any[]).map((c) => `${c.id}|${c.state}|${c.essenceCost ?? 0}|${Number(c.forecastDelta ?? 0).toFixed(2)}`),
        });
        let pricedPlayed = 0, slotsTaken = 0;
        const isChore = isRoutineTemplate(live.templateId);
        if (isChore) choreSteps++; else { askedAt.push([state.tick, ageSeasonIndex(state.doomClock?.progress ?? 0), held.size - ends.size]); storySteps++; if (returnTick !== null) stepsAfterReturn++; stepsBySeason[ageSeasonIndex(state.doomClock?.progress ?? 0)]++; }
        handAsked += ((phase?.cards ?? []) as any[]).reduce((x, c) => x + Math.max(0, c.essenceCost ?? 0), 0);
        handCards += ((phase?.cards ?? []) as any[]).filter((c) => (c.essenceCost ?? 0) > 0).length;
        if (!isChore) tradesOffered += ((phase?.cards ?? []) as any[]).filter((c) => ['wear', 'loud', 'doom', 'swing'].includes(c.job)).length;
        // A trade fills the step (`TRADE_TAKES_THE_STEP`): the player takes whichever lifts the
        // odds more, the best trade it may play or its best priced cards, never both.
        const aloneSkip = new Set<string>();
        {
          const limit = phase?.playLimit;
          const live = ((phase?.cards ?? []) as any[]).filter((c) => (c.takesSlot || c.takesStep) && c.state !== 'dimmed');
          const mayTrade = (c: any) => tradesPolicy !== 'never' && !(tradesPolicy === 'sense' && !(Number(phase?.baseForecast?.probability ?? 1) < 0.5)) && !(c.job === 'doom' && !bargain && !tradesPolicy);
          const trades = live.filter((c) => c.takesStep && mayTrade(c)).sort((x, y) => Number(y.forecastDelta ?? 0) - Number(x.forecastDelta ?? 0));
          if (limit !== undefined && !process.argv.includes('--noLimit') && live.some((c) => c.takesStep)) {
            const priced = live.filter((c) => !c.takesStep).sort((x, y) => Number(y.forecastDelta ?? 0) - Number(x.forecastDelta ?? 0)).slice(0, limit);
            const pricedLift = priced.reduce((x, c) => x + Math.max(0, Number(c.forecastDelta ?? 0)), 0);
            const tradeLift = trades.length ? Math.max(0, Number(trades[0].forecastDelta ?? 0)) : -1;
            for (const c of live) {
              if (tradeLift > pricedLift ? c.id !== trades[0].id : c.takesStep) aloneSkip.add(c.id);
            }
          }
        }
        for (const c of (phase?.cards ?? []) as any[]) {
          if (aloneSkip.has(c.id)) continue;
          // `--cards K`: a player who plays at most K priced cards a step, like a person does.
          if ((c.essenceCost ?? 0) > 0 && pricedPlayed >= (ageSeasonIndex(state.doomClock?.progress ?? 0) >= 2 ? cardsLateMax : cardsMax)) continue;
          // The step's own limit (`STEP_PLAY_LIMIT`), as the game's commit applies it.
          const slotCost = c.takesStep && phase?.playLimit !== undefined ? phase.playLimit : c.takesSlot ? 1 : 0;
          if (!process.argv.includes('--noLimit') && slotCost > 0 && phase?.playLimit !== undefined && slotsTaken + slotCost > phase.playLimit) continue;
          slotsTaken += slotCost;
          // `--trades never|always|sense`: what the player does with a card that trades something
          // (wear, loud, Doom, all-or-nothing, debt). `sense` takes it only on a step under an even chance.
          const isTrade = ['wear', 'loud', 'doom', 'swing'].includes(c.job);
          if (isTrade && tradesPolicy === 'never') continue;
          if (isTrade && tradesPolicy === 'sense' && !(Number(phase?.baseForecast?.probability ?? 1) < 0.5)) continue;
          if (c.job === 'doom') { if (!bargain && !tradesPolicy) continue; doomCardsPlayed++; }
          if (isTrade) tradesPlayed++;
          if ((c.essenceCost ?? 0) > 0) pricedPlayed++;
          const r: any = spendNudgeEssence(pool, [{ sphere: c.sphere ?? undefined, cost: Math.max(0, c.essenceCost ?? 0) }] as any, budget as any, phase?.payableSpheres);
          if (r.ok) { sceneSpent += Math.max(0, c.essenceCost ?? 0); pool = r.pool; played.push(c.id); for (const [k, v] of Object.entries(r.bySphere ?? {})) bySphere[k] = (bySphere[k] ?? 0) + (v as number); }
        }
      }
      cardsPlayed += played.length;
      const spendPatch = played.length ? withEssenceSpend(state, pool, 'spend_nudge' as any) : {};
      state = {
        ...state, ...spendPatch,
        unifiedActions: (state.unifiedActions ?? []).map((x: any) => {
          if (x.actionId !== live.actionId) return x;
          const m = addMandateSphereSpend(x.mandateSphereSpend, bySphere as any);
          return { ...releasePlayerHold(x), activeNudges: [...played], ...(m ? { mandateSphereSpend: m } : {}) };
        }),
      };
    }
  }

  const ends = new Map<string, { tick: number; how: string; scene?: string }>();
  const seen = new Set<string>();
  const scenes = { won: 0, lost: 0, choresWon: 0, choresLost: 0 };
  let ranTo = 0;
  /** Every 60 ticks: the circle's radius, its ceiling and the places held (`readCircleGrowth`). */
  const circleLog: string[] = [];
  let claims = 0, deepens = 0, claimSpent = 0, defends = 0;
  const claimRefused = new Set<string>();
  const reachUsed: Record<string, number> = {}; let defendsOutOfRange = 0;
  /** For the economy model: income the ledger promised, summed, to set against what the pools really gained. */
  let netPromised = 0; const poolAtStart = Object.values(state.essencePool ?? {}).reduce((x: number, y: any) => x + (Number(y) || 0), 0) as number;
  for (let i = 1; i <= ticks; i++) {
    try { netPromised += Object.values(computeEssenceIncomeBreakdown(state.graph, state.ascendantId, state.controlEffects, state.essencePool).net).reduce((x: number, y: any) => x + (Number(y) || 0), 0) as number; } catch { /* reading only */ }
    const doomBefore = Number(state.doomClock?.currentTick ?? 0), rateBefore = Number(state.doomClock?.tickModifier ?? 1);
    // `--stand first|weak|none` (default first, as the game starts): whom the god's presence stands with.
    {
      const alive = [...held.keys()].filter(id => !ends.has(id) && state.graph.getOutgoingEdges(state.ascendantId, 'thread').some((e: any) => e.target === id));
      const ratioOf = (id: string) => { const n: any = state.graph.getNode(id); return Number(n?.properties?.quintessence ?? 1) / Number(n?.properties?.quintessenceMax ?? 1); };
      const who = STAND === 'none' ? null
        : STAND === 'weak' ? ([...alive].sort((x, y) => ratioOf(x) - ratioOf(y))[0] ?? null)
        : (firstId && alive.includes(firstId) ? firstId : alive[0] ?? null);
      standWith(state.graph as any, state.ascendantId, who, state.tick);
    }
    state = runTick(state, [], runtime);
    // A playing god takes a lesson's or a milestone's gift when it is offered (`engine/lessons.ts`); an unread
    // gift would hold the one beat slot and no later lesson could open.
    if (play && state.ascendantBeats?.pending?.kind === 'milestone') {
      const taken = resolvePendingBeat(state, {}, (id: string) => getUnifiedTemplateById(id) !== undefined);
      if (taken.resolved) { state = taken.state; lessonsTaken.push(`${state.tick}:${taken.beatId}`); }
    }
    {
      const d: any = state.doomClock ?? {};
      if (!d.expired) doomFed += Math.max(0, Number(d.currentTick ?? 0) - doomBefore - rateBefore);
      for (let m = rungMarks(state); marksAtTick.length < m;) marksAtTick.push(state.tick);
      [...AGE_SEASON_ENDS, 1].forEach((end, k) => { if (seasonEndedAtTick[k] === null && Number(d.progress ?? 0) >= end) seasonEndedAtTick[k] = state.tick; });
    }
    if (play) { playHeldSteps(); answerVisions(); } else state = unattended(state);
    if (offersMax > 0) {
      const offered = companionOfferDue(state);
      if (offered && offered.length) {
        let boundName: string | null = null;
        if (boundByOffer.length < offersMax) {
          const r = bindRoadCompanion(state, offered.map(c => c.agentId), offered[0].agentId);
          if (r.bound) { state = r.state; held.set(offered[0].agentId, nameOf(state.graph.getNode(offered[0].agentId))); boundName = held.get(offered[0].agentId) ?? null; boundByOffer.push(state.tick); touchStructure(runtime); }
        }
        offerLog.push(`${state.tick}:${boundName ? 'bound' : 'passed'}`);
        const beats: any = state.ascendantBeats ?? { history: [] };
        state = { ...state, ascendantBeats: { ...beats, history: [...(beats.history ?? []), { beatId: COMPANION_BEAT_ID, kind: 'offering', resolvedTurn: state.tick, outcome: boundName ? 'bound' : 'passed', grantedActionIds: [], seededNodeIds: [] }] } };
      }
    }
    if (returnTick !== null) for (const [id, o] of openAtReturn) if (o.closedAfter === null && ((state.unifiedActions ?? []) as any[]).some(a => a.actionId === id && a.resolved)) o.closedAfter = state.tick - returnTick;
    // The bot takes the first card of every offer a won story makes (engine/cardDeck.ts).
    if (play) for (const offer of (state.pendingCardOffers ?? []) as any[]) {
      const { taken, ...patch } = takeOfferedCard(state, offer.id, offer.cardIds[0] ?? null);
      state = { ...state, ...patch };
      if (taken) cardTakenAtTick.push(state.tick);
    }
    ranTo = state.tick;
    if (state.tick % 3 === 0) {
      try {
        for (const w of measureWinPaths(state) as any[]) {
          if (w.id === 'legend') { for (const n of [18, 20, 22, 24, 26, 28]) if (w.current >= n && legendAt[n] === undefined) legendAt[n] = state.tick; }
          if (w.progress >= 1 && wayFullAt[w.id] === undefined) wayFullAt[w.id] = state.tick;
          if (w.id === 'dominion' && w.progress >= 1 && !dominionHow.length) {
            for (const h of measureWinPathDetail(state).holdings) {
              const holder = state.graph.getNode(h.holderId); const t = state.graph.getNode(h.id);
              const edge = state.graph.getOutgoingEdges(h.holderId).find(e => e.target === h.id);
              dominionHow.push(`${holder?.name ?? h.holderId} ${edge?.type} ${t?.type}:${h.name} [${edge?.id} ${JSON.stringify(edge?.properties ?? {})} ${String(t?.properties?.locationSubtype ?? t?.properties?.locationType ?? "")}]`);
            }
          }
        }
      } catch { /* a reading is never worth a throw */ }
    }
    for (const a of (state.unifiedActions ?? []) as any[]) {
      if (!held.has(a.actorId) || isRoutineTemplate(a.templateId)) continue;
      // A mortal whose story with the god has ended lives on unheld: what she starts after that is not a held story
      // (2026-12-31: these were two thirds of `storiesAlone` and read as held stories the player never saw).
      if (ends.has(a.actorId) && !storyLog.has(a.actionId)) continue;
      let sl = storyLog.get(a.actionId);
      if (!sl) { sl = { actor: a.actorId, t0: Number(a.startTick ?? state.tick), t1: null, steps: 0, asked: 0, won: null }; storyLog.set(a.actionId, sl); }
      if (a.resolved && sl.t1 === null) {
        for (const ch of (a.aftermathSummary?.changes ?? []) as any[]) { if (ch.id === WALKS_WITH_ROW_ID) walksJoined++; if (ch.id === WALKS_WITH_LEFT_ROW_ID) walksLeft++; }
        // `--stories`: where the mortal stood before and after, for `model:loss-runs`.
        const n: any = state.graph.getNode(a.actorId);
        const now = { wear: Number(n?.properties?.lossWear ?? 0), ratio: Number(n?.properties?.quintessence ?? 1) / Number(n?.properties?.quintessenceMax ?? 1) };
        (sl as any).stand = [standBefore.get(a.actorId) ?? { wear: 0, ratio: 1 }, now];
      }
      if (a.resolved && sl.t1 === null) { sl.t1 = state.tick; sl.steps = (a.stepOutcomes ?? []).length; sl.won = !(LOSS_OUTCOMES as ReadonlySet<string>).has(a.outcome); sl.template = a.templateId; sl.tier = `${String(a.effectiveTier ?? 'none')}/${String(a.source ?? '?')}${a.fightRole ? '/fight' : ''}${a.targetId && held.has(a.targetId) ? '/onHeld' : ''}`; }
    }
    for (const id of held.keys()) {
      const n: any = state.graph.getNode(id);
      standBefore.set(id, { wear: Number(n?.properties?.lossWear ?? 0), ratio: Number(n?.properties?.quintessence ?? 1) / Number(n?.properties?.quintessenceMax ?? 1) });
    }
    for (const e of state.graph.getOutgoingEdges(state.ascendantId, 'thread') as any[]) {
      if (!held.has(e.target)) continue;
      const tier = Number(e.properties?.tier ?? 0);
      const seenTiers = tierAtTick.get(e.target) ?? [];
      while (seenTiers.length < tier) seenTiers.push(state.tick);
      tierAtTick.set(e.target, seenTiers);
    }
    if (state.tick % 72 === 0) { try { const w = measureWinPaths(state) as any[]; winPathsLog.push(`${state.tick}:${w.map(x => x.current).join('/')}/r${Math.round((state.mandateState?.progress ?? 0) * 100)}`); } catch { /* reading only */ } }
    if (state.tick % 12 === 0) {
      const capNow = computeMaxEssence(state.graph, state.ascendantId);
      const poolsNow = Object.values(state.essencePool ?? {}) as number[];
      poolFillByDay.push(Number((poolsNow.reduce((x, y) => x + (Number(y) || 0), 0) / Math.max(1, capNow * poolsNow.length)).toFixed(2)));
    }
    if (claimMax > 0) {
      const pay = (cost: number, placeId?: string): boolean => {
        const pool = { ...state.essencePool } as Record<string, number>;
        // As the game does (`playerCastDispatch.ts`): a place cast bills the god's primary
        // sphere, and what it cost counts toward Remembrance (`mandateCastCredit`).
        const own = [state.mandateDefinition?.primarySphere, state.mandateDefinition?.secondarySphere].filter(Boolean) as string[];
        const k = own.find(x => pool[x] >= cost) ?? Object.keys(pool).sort((x, y) => pool[y] - pool[x])[0];
        if (!k || pool[k] < cost) return false;
        pool[k] -= cost; claimSpent += cost;
        const credit = own.includes(k) && placeId ? [{ entityId: placeId, sphere: k, points: cost * MANDATE_CAST_POINTS_PER_ESSENCE, cause: 'god', sources: ['divine_action'], source: 'cast' }] : [];
        state = { ...state, essencePool: pool, pendingMandateCredits: [...(state.pendingMandateCredits ?? []), ...credit] } as any; return true;
      };
      // `--range`: the bot may claim, tend and defend only where the card would land for a player
      // (the circle around the presence, which stands with the First, or what the god has earned).
      const lands = (card: string, id: string): boolean => {
        if (!RANGE) return true;
        const at = presenceHex(state.graph, state.ascendantId), hex = resolveLocationToHex(state.graph, id);
        if (!at || !hex) return false;
        if (hexDistance(at, hex) <= godsCircleRadius(state)) return true;
        const why = earnedReachOf({ graph: state.graph, ascendantId: state.ascendantId, templateId: card, targetId: id, hex, rung: currentRung(state), anchors: godAnchors(state.graph, state.ascendantId) });
        if (why) reachUsed[why] = (reachUsed[why] ?? 0) + 1; else if (card === 'loc.defend_source') defendsOutOfRange++;
        return !!why;
      };
      const mine = () => state.graph.getOutgoingEdges(state.ascendantId, 'controls').map((e: any) => e.target).filter((id: string) => state.graph.getNode(id)?.properties?.essenceSource?.sphereAffinity);
      // The claim card arrives with its lesson (`engine/lessons.ts`); the player cannot claim before it.
      const canClaim = !LESSONS_ENABLED || (state.unlockedActionIds ?? []).includes('loc.consecrate_source');
      if (canClaim && state.tick >= CLAIM_FROM && (state.tick - CLAIM_FROM) % CLAIM_EVERY === 0 && mine().length < claimMax) {
        const at = presenceHex(state.graph, state.ascendantId);
        const taken = new Set(state.graph.getOutgoingEdges(state.ascendantId, 'controls').map((e: any) => e.target));
        const spots = getLocationNodes(state.graph)
          .filter((n: any) => !taken.has(n.id) && ['settlement', 'hamlet', 'town', 'city', 'capital', 'shrine'].includes(String(n.properties.locationSubtype ?? n.properties.locationType)) && n.properties.hexCol != null)
          .map((n: any) => ({ n, d: at ? hexDistance(at, { col: n.properties.hexCol, row: n.properties.hexRow }) : 0 }))
          .sort((x: any, y: any) => x.d - y.d || String(x.n.id).localeCompare(String(y.n.id)));
        // A place that will not take the claim (another god's, or no sphere to give) is tried once and
        // never paid for: the game's own card would not be offered there.
        const open = spots.filter((x: any) => !claimRefused.has(x.n.id) && lands('loc.consecrate_source', x.n.id));
        for (const spot of open.slice(0, 6)) {
          const before = mine().length;
          executeGraphOps(state.graph, [{ op: 'consecrate_source', nodeId: '$target' } as any], { actorId: state.ascendantId, targetId: spot.n.id, locationId: spot.n.id, tick: state.tick });
          if (mine().length > before) { if (pay(CLAIM_COST)) { touchStructure(runtime); claims++; } break; }
          claimRefused.add(spot.n.id);
        }
      }
      // `--defend`: answer a rival's contest or desecration with Held Against Them (4 essence).
      if (defend) for (const id of mine()) {
        const src: any = state.graph.getNode(id)?.properties?.essenceSource;
        if ((src?.contestedBy || src?.desecrated) && lands('loc.defend_source', id) && pay(DEFEND_COST, id)) {
          executeGraphOps(state.graph, [{ op: 'defend_source', nodeId: '$target' } as any], { actorId: state.ascendantId, targetId: id, locationId: id, tick: state.tick });
          defends++;
        }
      }
      if (state.tick % DEEPEN_EVERY === 0) for (const id of mine()) if (!(state.graph.getNode(id)?.properties as any)?.essenceSource?.desecrated && (((state.graph.getNode(id)?.properties as any)?.essenceSource?.sanctity ?? 0) < 0.9) && lands('loc.sanctify_source', id) && pay(DEEPEN_COST, id)) {
        executeGraphOps(state.graph, [{ op: 'sanctify_source', nodeId: '$target' } as any], { actorId: state.ascendantId, targetId: id, locationId: id, tick: state.tick });
        deepens++;
      }
    }
    if (economyOut && (state.tick % 60 === 0 || i === 1 || i === ticks || (state.phase && state.phase !== 'playing'))) {
      const sum = (o: any) => Object.values(o ?? {}).reduce((x: number, y: any) => x + (Number(y) || 0), 0) as number;
      const b = computeEssenceIncomeBreakdown(state.graph, state.ascendantId, state.controlEffects, state.essencePool);
      const cap = computeMaxEssence(state.graph, state.ascendantId);
      const pools = Object.values(state.essencePool ?? {}) as number[];
      const hand = buildHandCards(state, identity.sphereAlignment.primary as any, identity.sphereAlignment.secondary as any);
      const controls = state.graph.getOutgoingEdges(state.ascendantId, 'controls');
      const r2 = (n: number) => Number(n.toFixed(2));
      let paths: any; try { paths = measureWinPaths(state); } catch { paths = undefined; }
      quietLog(JSON.stringify({
        seed, economy: state.tick,
        poolFull: r2(sum(state.essencePool) / (cap * pools.length)), poolsAtCap: pools.filter(v => v >= cap - 0.5).length, cap,
        grossPerTick: r2(b.grossTotal), netPerTick: r2(sum(b.net)),
        fromThreads: r2(computeThreadYield(state.graph, state.ascendantId).total), fromSources: r2(sum(computeSourceIncome(state.graph, state.ascendantId))),
        fromEffects: r2((state.controlEffects ?? []).reduce((x: number, e: any) => x + (e.active ? sum(e.perTickIncome) : 0), 0)),
        controls: controls.length, placesHeld: heldPlaces(state.graph, state.ascendantId).length,
        mapCards: hand.length, mapCardNames: hand.map((c: any) => c.name),
        claims, deepens, defends, claimSpent, reachUsed, defendsOutOfRange,
        poolTotal: r2(sum(state.essencePool)), poolAtStart: r2(poolAtStart), netPromised: r2(netPromised), pools: Object.fromEntries(Object.entries(state.essencePool ?? {}).map(([k, v]) => [k, Math.round(Number(v))])),
        heldSteps, storySteps, choreSteps, handAsked, handCards, sceneSpent: r2(sceneSpent), cardsPlayed,
        doom: r2(state.doomClock?.progress ?? 0), rung: currentRung(state), rungMarks: rungMarks(state), circle: readCircleGrowth(state).radius, mortals: held.size - ends.size, phase: state.phase,
        sources: controls.map((e: any) => { const n = state.graph.getNode(e.target); const src = n?.properties?.essenceSource; return src ? `${n.name}|${src.kind}|${src.tier}|s${Number(src.sanctity ?? 0).toFixed(2)}|${src.contested ? 'contested' : ''}${src.desecrated ? 'desecrated' : ''}|${src.sphereAffinity ?? 'untyped'}` : null; }).filter(Boolean),
        mapCardsCast: (state.unifiedActions ?? []).filter((x: any) => x.actorId === state.ascendantId).length,
        winPaths: paths,
      }));
    }
    if (state.tick % 60 === 0) { const g = readCircleGrowth(state); circleLog.push(`${state.tick}:r${g.radius}/c${g.ceiling}/p${g.placesHeld}`); }
    for (const a of (state.unifiedActions ?? []) as any[]) {
      if (!a.resolved || !a.outcome || !held.has(a.actorId) || seen.has(a.actionId)) continue;
      seen.add(a.actionId);
      const lostIt = (LOSS_OUTCOMES as ReadonlySet<string>).has(a.outcome);
      const chore = isRoutineTemplate(a.templateId);
      scenes[chore ? (lostIt ? 'choresLost' : 'choresWon') : (lostIt ? 'lost' : 'won')]++;
      const reactions = (follow ? a.aftermathSummary?.reactions ?? [] : []) as any[];
      if (reactions.length > 0) {
        const chosen = reactions.find((r) => (r.effects ?? []).some((e: any) => e.kind === 'encounter_seed')) ?? reactions[0];
        state = applyEncounterAftermathReaction(state, a, chosen, state.tick, runtime).state;
        touchStructure(runtime);
      }
      if (aftermathOut && a.aftermathSummary) quietLog(JSON.stringify({
        seed, tick: state.tick, mortal: held.get(a.actorId), aftermath: a.templateId, outcome: a.outcome, steps: a.stepOutcomes,
        rows: ((a.aftermathSummary.changes ?? []) as any[]).map((c) => `${c.kind}|${c.polarity}|${c.category ?? ''}|${c.title ?? ''}`),
      }));
    }
    for (const a of (state.unifiedActions ?? []) as any[]) for (const r of (a.stepProseHistory ?? []) as any[]) {
      if (held.has(a.actorId) && r.fate && r.fate.cardFreeProbability !== undefined) swings.set(`${a.actionId}:${r.index}`, r.cardSwing ?? 'same');
      if (held.has(a.actorId) && r.groundHeld) groundTurned.add(`${a.actionId}:${r.index}`);
    }
    if (stepsOut) for (const a of (state.unifiedActions ?? []) as any[]) for (const r of (a.stepProseHistory ?? []) as any[]) {
      const row = stepLog.get(`${a.actionId}:${r.index}`);
      if (!row || row.outcome) continue;
      row.outcome = r.outcome; row.reach = r.reach; row.p = r.fate?.probability; row.pBare = r.fate?.cardFreeProbability; row.roll = r.fate?.roll; row.swing = r.cardSwing ?? null; row.cardLines = r.cardLines ?? []; 
      quietLog(JSON.stringify({ seed, ...row }));
    }
    for (const id of held.keys()) {
      if (ends.has(id)) continue;
      const n = state.graph.getNode(id);
      const ended = n?.properties?.storyEnded as { kind?: string; scene?: string } | undefined;
      const dead = !n || n.properties.deceased === true || n.properties.alive === false;
      const letGo = !state.graph.getOutgoingEdges(state.ascendantId, 'thread').some((e: any) => e.target === id);
      if (dead || letGo) ends.set(id, { tick: state.tick, how: String(ended?.kind ?? n?.properties?.deathCause ?? (dead ? 'death' : 'let go')), scene: ended?.scene });
    }
    if (state.phase && state.phase !== 'playing') break;
  }
  const alive = [...held.keys()].filter(id => !ends.has(id)).map(id => {
    const n = state.graph.getNode(id);
    return { name: held.get(id), ratio: Number((Number(n.properties.quintessence ?? 1) / Number(n.properties.quintessenceMax ?? 1)).toFixed(2)) };
  });
  quietLog(JSON.stringify({
    seed, play, ranTo, seconds: Math.round((Date.now() - started) / 1000),
    held: held.size, lost: ends.size, firstLost: firstId ? ends.has(firstId) : false,
    scenes, heldSteps, cardsPlayed, cardsWon: (state.wonCardIds ?? []).length, groundShown, onHeldGround, placesHeld: heldPlaces(state.graph, state.ascendantId).length, circle: readCircleGrowth(state), rung: state.godProgression?.rung ?? 0, circleLog, lessons: lessonsTaken,
    // Anchors (2026-12-22): how much of the map is in sight now, and has ever been seen.
    sight: (() => { const all = [...(state.visibilityMap?.values() ?? [])]; const n = Math.max(1, all.length); return { hexes: all.length, visible: Number((all.filter(v => v.state === 'visible').length / n).toFixed(2)), seen: Number((all.filter(v => v.state !== 'unexplored').length / n).toFixed(2)) }; })(),
    pace: {
      stepsBySeason, seasonEndedAtTick, rungOpenedAtTick: state.godProgression?.rungOpenedTick ?? {},
      doom: Number(Number(state.doomClock?.progress ?? 0).toFixed(2)), doomRate: Number(Number(state.doomClock?.tickModifier ?? 1).toFixed(2)), doomFed: Number(Math.max(0, doomFed - doomCardsPlayed * DOOM_CARD_FLAT_TICKS).toFixed(1)), doomFedByCards: Number((doomCardsPlayed * DOOM_CARD_FLAT_TICKS).toFixed(1)), doomCardsPlayed, tradesOffered, tradesPlayed, marksAtTick,
      phase: state.phase,
      visions, returnEnding,
      loops: (() => {
        const seasonAt = (t: number) => { let k = 0; while (k < 3 && seasonEndedAtTick[k] !== null && t >= (seasonEndedAtTick[k] as number)) k++; return k; };
        const done = [...storyLog.values()].filter(x => x.t1 !== null) as { actor: string; t0: number; t1: number; steps: number; asked: number; won: boolean }[];
        const askedStories = done.filter(x => x.asked > 0);
        const gaps: number[] = [];
        for (const id of held.keys()) {
          const mine = askedStories.filter(x => x.actor === id).sort((x, y) => x.t0 - y.t0);
          for (let k = 1; k < mine.length; k++) gaps.push(mine[k].t0 - mine[k - 1].t1);
        }
        const perMortal = [...held.keys()].map(id => askedStories.filter(x => x.actor === id).length);
        return {
          stories: done.length, storiesAsked: askedStories.length, storiesAlone: done.length - askedStories.length,
          // Why a held mortal's story ended with no step asked of the god: its tier, how many were lost, and the commonest.
          alone: (() => {
            const alone = (done as { asked: number; won: boolean; template?: string; tier?: string }[]).filter(x => x.asked === 0);
            const count = (key: (x: { template?: string; tier?: string }) => string) => {
              const m = new Map<string, number>();
              for (const x of alone) m.set(key(x), (m.get(key(x)) ?? 0) + 1);
              return Object.fromEntries([...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8));
            };
            return { lost: alone.filter(x => !x.won).length, byTier: count(x => x.tier ?? 'none'), top: count(x => x.template ?? '?') };
          })(),
          askedPerMortal: perMortal, askedWon: askedStories.filter(x => x.won).length,
          stepsPerAskedStory: med(askedStories.map(x => x.steps)), askedStepsPerStory: Number((askedStories.reduce((x, y) => x + y.asked, 0) / Math.max(1, askedStories.length)).toFixed(2)),
          storyTicks: med(askedStories.map(x => x.t1 - x.t0)), gapTicks: med(gaps),
          storyStartsByWeek: [0, 1, 2, 3, 4].map(w => askedStories.filter(x => Math.floor(x.t0 / 84) === w).length),
          cardTakenAtTick, tierAtTick: [...tierAtTick.values()], poolFillByDay,
          boundByOffer, offerLog, winPathsLog, legendAt, wayFullAt, dominionHow, endPhase: state.phase, endDoom: Number((state.doomClock?.progress ?? 0).toFixed(2)),
          omens: (state.mandateState?.checkpointResults ?? []).map((c: any) => `${c.index}:${c.passed ? (c.exceeded ? 'room' : 'held') : 'missed'}${c.heldByWay ? `(${c.heldByWay})` : ''}`),
          gains: (state.mandateState?.recentGains ?? []).length, ledger: state.mandateState?.godLedger, mandateSpheres: [state.mandateDefinition?.primarySphere, state.mandateDefinition?.secondarySphere],
          storiesAskedBySeason: [0, 1, 2, 3].map(k => askedStories.filter(x => seasonAt(x.t0) === k).length),
          storiesWonBySeason: [0, 1, 2, 3].map(k => askedStories.filter(x => seasonAt(x.t0) === k && x.won).length),
          seasonDays: [0, 1, 2, 3].map(k => { const from = k === 0 ? 0 : seasonEndedAtTick[k - 1]; const to = seasonEndedAtTick[k] ?? ranTo; return from === null ? null : Number(((to - from) / 12).toFixed(1)); }),
          lostAtTick: [...ends.values()].map(e => e.tick),
          // The longest wait between two asked story steps, in ticks, in each season.
          longestWaitBySeason: [0, 1, 2, 3].map(k => { const ts = askedAt.filter(x => x[1] === k).map(x => x[0]); let w = 0; for (let j = 1; j < ts.length; j++) w = Math.max(w, ts[j] - ts[j - 1]); return w; }),
        };
      })(),
      winter: { returnTick, closedAtTick: state.tick, stepsAfterReturn, openAtReturn: [...openAtReturn.values()] },
      legendWins: (() => { try { return (measureWinPaths(state) as any[]).find(p => p.id === 'legend')?.current ?? null; } catch { return null; } })(),
    },
    groundTurned: groundTurned.size,
    rolledWithCards: swings.size, cardsTurned: [...swings.values()].filter(v => v === 'turned').length,
    ends: [...ends].map(([id, e]) => ({ name: held.get(id), first: id === firstId, ...e })), alive,
    walksWith: [...held.keys()].map(id => getCompanions(state.graph, id).map(c => `${c.name} (${c.profession}) t${c.sinceTick}`)), walksJoined, walksLeft,
    ...(argv.includes('--stories') ? { storyRuns: [...held.keys()].map(id => ({
      first: id === firstId, endedAt: ends.get(id)?.tick ?? null,
      runs: [...storyLog.values()].filter(x => x.actor === id && x.t1 !== null && x.asked > 0).sort((x, y) => x.t1! - y.t1!)
        .map(x => [x.t1, x.won ? 1 : 0, ...((x as any).stand ?? []).flatMap((st: any) => [Math.round(st.wear * 1000) / 1000, Math.round(st.ratio * 1000) / 1000]), x.template, Math.round(((x as any).bare ?? -1) * 100) / 100, (x as any).circle ?? -1]),
    })) } : {}),
  }));
}
