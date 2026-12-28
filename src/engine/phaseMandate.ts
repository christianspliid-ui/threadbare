/**
 * Phase Mandate — evaluate mandate progress and feed checkpoint outcomes back into doom.
 *
 * Legacy graph mandates still use the older 3-stage evaluator.
 * Remembrance-shaped mandates use sphere-growth progress tied to the global aggregate.
 */

import type { GameState, TickEvent } from '../types/gameState';
import type {
  MandateDefinition,
  MandateSecondaryObjectiveDefinition,
  MandateStage,
  MandateState,
} from '../types/mandate';
import type { SpherePressureEvent } from '../types/sphereAffinity';
import { MANDATE_PRESSURE_MILESTONE, MANDATE_PRESSURE_COMPLETION } from '../types/sphereAffinity';
import { evaluateMandate, advanceMandateStage } from './mandate';
import { completedWinPath, measureWinPathDetail, winPathGains, winPathSeenOf, WIN_PATH_GAINS_KEPT, type WinPathReading } from './winPaths';
import { WIN_PATH_WORDS, winPathGainLine } from '../data/win-path-content';
import { emitTrace } from './traceBuffer';
import { TWILIGHT_WORDS } from '../data/twilight-content';
import {
  MANDATE_COUNTER_OMEN_MARGIN,
  MANDATE_MILESTONE_EVENT_SIGNIFICANCE,
  MANDATE_FAILURE_EVENT_SIGNIFICANCE,
  MANDATE_BASELINE_SETTLE_TICK,
  MANDATE_GOD_LEDGER_ENABLED,
  MANDATE_PRIMARY_TARGET_POINTS,
  MANDATE_SECONDARY_TARGET_POINTS,
  MANDATE_ONE_POOL_ENABLED,
  MANDATE_POOL_TARGET_POINTS,
  MANDATE_POOL_SECONDARY_FLOOR_SHARE,
  MANDATE_PRIMARY_TARGET_DELTA,
  MANDATE_SECONDARY_TARGET_DELTA,
  MANDATE_RECENT_DEEDS_KEPT,
} from '../data/game-config';
import { applyMandateCredits, rollLedgerWindow, type AppliedMandateCredit } from './mandateLedger';
import type { MandateDeedRecord, RaceState, RaceWatch, RaceWayFills } from '../types/mandate';
import type { SphereName } from '../types/index';
import { mandateTrendOf } from './mandateLedger';
import { emptyRaceWatch, projectRace, raceLever, raceWayFillsOf, sampleRace, settleRace, shownRaceState } from './raceForecast';
import {
  RACE_FIRST_SIGHT_LEAD,
  RACE_LEVER_STAY,
  raceWayLeverLine,
  RACE_TURN_LEAD,
  raceChapterLeverLine,
  raceForecastLine,
  racePlaceLeverLine,
} from '../data/race-content';
import { sphereWord } from '../data/essence-format';

/** THR-2251 — a race turn or first sight is an alert-channel Chronicle row, like a checkpoint. */
const MANDATE_RACE_EVENT_SIGNIFICANCE = 0.65;
/** A way to win moved: worth a notice, below the forecast turning. */
const WIN_PATH_GAIN_EVENT_SIGNIFICANCE = 0.6;
/**
 * An omen asks whether the god is keeping pace with the Doom. It is held when the way to win
 * the god is furthest along is at least as full as the Doom's clock at that omen, not only
 * when Remembrance is. Before 2026-12-27 only sphere growth was judged, so a god ahead on
 * stories or places was told each omen was missed and the Doom struck harder for it.
 * `false` judges sphere growth alone.
 */
export const OMENS_JUDGE_THE_LEADING_WAY = true;
/** How far past an omen's mark the leading way must be to bank a counter-omen. */
export const OMEN_LEADING_WAY_MARGIN = 0.1;

/**
 * THR-2208 — one record per mortal whose chapter credited the Mandate this tick: the
 * sphere it raised most (the primary on a tie) and the total it added. The name is read
 * now, so the line keeps it if the mortal later dies or is renamed. Fail-soft: a
 * missing node keeps the record nameless (the line then reads "A mortal bound to you").
 */
function deedRecordsFrom(
  applied: readonly AppliedMandateCredit[],
  state: GameState,
  primary: SphereName,
): MandateDeedRecord[] {
  const byActor = new Map<string, Map<SphereName, number>>();
  for (const c of applied) {
    if (c.source !== 'deed' || !(c.applied > 0)) continue;
    const spheres = byActor.get(c.entityId) ?? new Map<SphereName, number>();
    spheres.set(c.sphere, (spheres.get(c.sphere) ?? 0) + c.applied);
    byActor.set(c.entityId, spheres);
  }
  const records: MandateDeedRecord[] = [];
  for (const [actorId, spheres] of byActor) {
    let sphere: SphereName = primary;
    let best = -Infinity;
    let total = 0;
    for (const [s, pts] of spheres) {
      total += pts;
      if (pts > best || (pts === best && s === primary)) { best = pts; sphere = s; }
    }
    let actorName: string | undefined;
    try { actorName = state.graph.getNode(actorId)?.name; } catch { actorName = undefined; }
    records.push({ tick: state.tick, actorId, ...(actorName ? { actorName } : {}), sphere, points: total });
  }
  return records;
}
/**
 * THR-2251 — one tick of the race: sample, project, settle. On a turn or the first sight
 * it returns one `mandate_progress` alert (no pause, Law 39) and emits
 * `mandate.race_turned`. Fail-soft: a throw keeps the previous watch and owes nothing.
 */
function readRace(
  state: GameState,
  mandateState: MandateState,
  definition: MandateDefinition,
  progress: number,
  wayFills?: RaceWayFills,
): { watch: RaceWatch; event?: TickEvent } {
  const previous = mandateState.raceWatch ?? emptyRaceWatch();
  try {
    const doomProgress = state.doomClock?.progress;
    const sampled = sampleRace(previous, state.tick, progress, doomProgress ?? Number.NaN, wayFills);
    const trendRising = mandateTrendOf(mandateState.recentLedgerDelta) === 'rising';
    const projection = projectRace(sampled, state.doomClock, state.tick, { mandateProgress: progress, trendRising, wayFills });
    const settledRaw = settleRace(sampled, projection.state, state.tick);
    const { leadWay: _oldLead, ...watchRest } = settledRaw.watch;
    const settled = {
      ...settledRaw,
      watch: { ...watchRest, ...(projection.leadWay ? { leadWay: projection.leadWay } : {}) } as RaceWatch,
    };
    mandateState = { ...mandateState, raceWatch: settled.watch };
    if (!settled.turned) return { watch: settled.watch };

    emitTrace({
      category: 'mandate.race_turned',
      tick: state.tick,
      agentId: state.ascendantId,
      summary: settled.firstSight
        ? `The race comes into view: ${settled.turned}.`
        : `The race turns: ${settled.from} → ${settled.turned}.`,
      from: settled.from,
      to: settled.turned,
      firstSight: settled.firstSight,
      mandateProgress: progress,
      doomProgress: doomProgress ?? 0,
      mandateEndTick: projection.mandateEndTick,
      doomEndTick: projection.doomEndTick,
    });

    const forecast = raceForecastLine(settled.turned);
    if (!forecast) return { watch: settled.watch };
    const lead = settled.firstSight ? RACE_FIRST_SIGHT_LEAD : RACE_TURN_LEAD;
    const leverLine = raceLeverLine(state, definition, settled.turned, mandateState);
    const event: TickEvent = {
      id: nextEventId(state.tick),
      tick: state.tick,
      type: 'mandate_progress',
      message: [lead, forecast, leverLine].filter(Boolean).join(' '),
      significance: MANDATE_RACE_EVENT_SIGNIFICANCE,
      // alert-chronicle: mandate_progress
      notification: { channel: 'alert', icon: 'mandate' },
    };
    return { watch: settled.watch, event };
  } catch {
    return { watch: previous };
  }
}

/** THR-2251 — the lever's sentence for the turn alert, or undefined when none is offered. */
function raceLeverLine(
  state: GameState,
  definition: MandateDefinition,
  shown: RaceState,
  mandateState: MandateState,
): string | undefined {
  const lever = raceLever(shown, { ...state, mandateDefinition: definition, mandateState });
  if (!lever) return undefined;
  if (lever.kind === 'stay') return lever.held ? undefined : RACE_LEVER_STAY;
  if (lever.kind === 'legend' || lever.kind === 'dominion') {
    let held: string | undefined;
    try { held = lever.kind === 'legend' && lever.mortalId ? state.graph.getNode(lever.mortalId)?.name : undefined; } catch { held = undefined; }
    return raceWayLeverLine(lever.kind, held);
  }
  if (lever.kind === 'place') {
    let placeName: string | undefined;
    try { placeName = state.graph.getNode(lever.placeId)?.name; } catch { placeName = undefined; }
    return racePlaceLeverLine(sphereWord(lever.sphere), placeName);
  }
  let name: string | undefined;
  try { name = state.graph.getNode(lever.mortalId)?.name; } catch { name = undefined; }
  return raceChapterLeverLine(sphereWord(lever.sphere), name);
}

import {
  resolveMilestoneProse,
  transitionForStageChange,
  type MandateProseTransition,
} from './mandateMilestoneProse';

const STAGE_ORDER: MandateStage[] = ['setup', 'escalation', 'culmination'];
const SETTLEMENT_SUBTYPES = new Set(['hamlet', 'town', 'city', 'capital']);
const ABYSS_LOCATION_SUBTYPES = new Set([
  'corruption_zone',
  'ruins',
  'ruined_tower',
  'ruined_city',
  'ruined_village',
]);

let eventCounter = 0;
export function resetMandateCounter(): void {
  eventCounter = 0;
}

function nextEventId(tick: number): string {
  return `mandate_evt_${tick}_${eventCounter++}`;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

/**
 * Build the tick event for a mandate transition (THR-1197), preferring the line
 * authored for this mandate in its JSON and falling back to the generated text
 * when none was written (NFP #4 — a missing key narrates, it never throws).
 *
 * Traces the resolution either way so a fallback is inspectable rather than silent:
 * a mandate family with no authored prose is a content gap, and the trace is where
 * it shows up.
 */
function buildMandateProseEvent(
  state: GameState,
  definition: MandateDefinition,
  transition: MandateProseTransition,
  fallback: string,
  significance: number,
  notification: TickEvent['notification'],
): TickEvent {
  const resolved = resolveMilestoneProse(
    definition.id,
    transition,
    fallback,
    definition.primarySphere,
  );

  emitTrace({
    category: 'mandate_milestone_prose',
    tick: state.tick,
    agentId: state.ascendantId,
    summary: resolved.authored
      ? `Mandate "${definition.name}" narrates its ${transition} beat from authored prose (${resolved.key}).`
      : `Mandate "${definition.name}" has no authored ${transition} prose; the generated line stands in.`,
    mandateId: definition.id,
    transition,
    authored: resolved.authored,
    proseKey: resolved.key,
  });

  return {
    id: nextEventId(state.tick),
    tick: state.tick,
    type: 'mandate_progress',
    message: resolved.text,
    significance,
    notification,
  };
}

function computeSphereDelta(current: number, baseline: number): number {
  if (!Number.isFinite(current)) return 0;
  const safeBaseline = Math.max(1, baseline);
  return (current - baseline) / safeBaseline;
}

function getSecondaryObjectiveProgress(
  state: GameState,
  secondaryObjective: MandateSecondaryObjectiveDefinition | undefined,
): number {
  if (!secondaryObjective) return 0;

  const threadEdges = state.graph.getOutgoingEdges(state.ascendantId, 'thread');

  switch (secondaryObjective.type) {
    case 'web_relationships':
      return threadEdges.length;

    case 'circle_retinue':
      return threadEdges.filter((edge) => {
        const targetNode = state.graph.getNode(edge.target);
        return targetNode?.type === 'actor' && targetNode.properties.actorType === 'individual';
      }).length;

    case 'high_house_settlements':
      return threadEdges.filter((edge) => {
        const targetNode = state.graph.getNode(edge.target);
        return (
          targetNode?.type === 'location' &&
          SETTLEMENT_SUBTYPES.has((targetNode.properties.locationSubtype as string | undefined) ?? '')
        );
      }).length;

    case 'abyss_anomalies':
      return threadEdges.filter((edge) => {
        const targetNode = state.graph.getNode(edge.target);
        if (targetNode?.type !== 'location') return false;
        const subtype = (targetNode.properties.locationSubtype as string | undefined) ?? '';
        return targetNode.properties.isAnomalyLocation === true || ABYSS_LOCATION_SUBTYPES.has(subtype);
      }).length;

    default:
      return 0;
  }
}

function checkpointPassed(
  results: MandateState['checkpointResults'],
  index: number,
): boolean {
  return results?.some((result) => result.index === index && result.passed) ?? false;
}

function hydrateSphereGrowthDefinition(
  definition: MandateDefinition,
  state: MandateState,
): MandateDefinition {
  const checkpoints = definition.checkpoints ?? [];
  if (definition.runtimeKind !== 'sphere_growth' || checkpoints.length < 4) {
    return definition;
  }

  return {
    ...definition,
    stages: [
      {
        ...definition.stages[0],
        conditions: definition.stages[0].conditions.map((condition, index) => ({
          ...condition,
          met: index === 0
            ? (state.primaryDelta ?? 0) >= checkpoints[0].requiredPrimaryDelta
            : (state.secondaryDelta ?? 0) >= checkpoints[0].requiredSecondaryDelta,
        })),
      },
      {
        ...definition.stages[1],
        conditions: definition.stages[1].conditions.map((condition, index) => ({
          ...condition,
          met: checkpointPassed(state.checkpointResults, index + 1),
        })),
      },
      {
        ...definition.stages[2],
        conditions: definition.stages[2].conditions.map((condition, index) => ({
          ...condition,
          met: index === 0
            ? (state.primaryDelta ?? 0) >= (definition.primaryTargetDelta ?? 0)
            : (state.secondaryDelta ?? 0) >= (definition.secondaryTargetDelta ?? 0),
        })),
      },
    ],
  };
}

function evaluateSphereGrowthMandate(state: GameState): Partial<GameState> {
  const initialDefinition = state.mandateDefinition;
  const initialMandateState = state.mandateState;
  const aggregate = state.worldSoul.aggregate;

  if (
    !initialDefinition ||
    !initialMandateState ||
    initialDefinition.runtimeKind !== 'sphere_growth' ||
    !aggregate ||
    !initialDefinition.primarySphere ||
    !initialDefinition.secondarySphere
  ) {
    return {};
  }

  const primaryCurrent = aggregate.totalBySphere[initialDefinition.primarySphere] ?? 0;
  const secondaryCurrent = aggregate.totalBySphere[initialDefinition.secondarySphere] ?? 0;

  // THR-2080 — the init baseline predates tick 1's sublocation mints, so the world
  // settling read as Mandate growth. Nothing counts until the world has settled.
  if (initialMandateState.baselineSettledTick == null && state.tick < MANDATE_BASELINE_SETTLE_TICK) {
    return {
      mandateState: {
        ...initialMandateState,
        progress: 0,
        primaryCurrent,
        secondaryCurrent,
        primaryDelta: 0,
        secondaryDelta: 0,
      },
      pendingMandateCredits: [],
    };
  }

  let definition = initialDefinition;
  let mandateState = initialMandateState;
  if (mandateState.baselineSettledTick == null) {
    const oldPrimary = definition.primaryBaseline;
    const oldSecondary = definition.secondaryBaseline;
    definition = { ...definition, primaryBaseline: primaryCurrent, secondaryBaseline: secondaryCurrent };
    mandateState = { ...mandateState, baselineSettledTick: state.tick };
    emitTrace({
      category: 'mandate_baseline_settled',
      tick: state.tick,
      agentId: state.ascendantId,
      summary:
        `Mandate "${definition.name}" takes its starting point from the settled world: ` +
        `${definition.primarySphere} ${(oldPrimary ?? 0).toFixed(1)} → ${primaryCurrent.toFixed(1)}, ` +
        `${definition.secondarySphere} ${(oldSecondary ?? 0).toFixed(1)} → ${secondaryCurrent.toFixed(1)}.`,
      mandateId: definition.id,
      oldPrimaryBaseline: oldPrimary,
      newPrimaryBaseline: primaryCurrent,
      oldSecondaryBaseline: oldSecondary,
      newSecondaryBaseline: secondaryCurrent,
    });
  }
  // THR-2081 — only the god's own hand fills the Mandate. The targets become points of
  // the god's making, written once (at the settle, or the first tick a pre-build save is
  // read); the relative target and checkpoint deltas are rescaled to them so every
  // reader of `primaryDelta` / `primaryTargetDelta` stays correct.
  // One pool: both spheres are measured against the same target, so each sphere's share of
  // it adds to the whole. A game saved under the two targets is rescaled once.
  const primaryPoints = MANDATE_ONE_POOL_ENABLED ? MANDATE_POOL_TARGET_POINTS : MANDATE_PRIMARY_TARGET_POINTS;
  const secondaryPoints = MANDATE_ONE_POOL_ENABLED ? MANDATE_POOL_TARGET_POINTS : MANDATE_SECONDARY_TARGET_POINTS;
  if (MANDATE_GOD_LEDGER_ENABLED && (definition.primaryTargetPoints !== primaryPoints || definition.secondaryTargetPoints !== secondaryPoints)) {
    const primaryTargetDelta = primaryPoints / Math.max(1, definition.primaryBaseline ?? 0);
    const secondaryTargetDelta = secondaryPoints / Math.max(1, definition.secondaryBaseline ?? 0);
    definition = {
      ...definition,
      primaryTargetPoints: primaryPoints,
      secondaryTargetPoints: secondaryPoints,
      primaryTargetDelta,
      secondaryTargetDelta,
      checkpoints: definition.checkpoints?.map((checkpoint) => ({
        ...checkpoint,
        requiredPrimaryDelta: primaryTargetDelta * checkpoint.doomProgressThreshold,
        requiredSecondaryDelta: secondaryTargetDelta * checkpoint.doomProgressThreshold,
      })),
    };
  }

  let primaryDelta: number;
  let secondaryDelta: number;
  if (MANDATE_GOD_LEDGER_ENABLED) {
    const folded = applyMandateCredits(
      mandateState.godLedger ?? { primary: 0, secondary: 0 },
      mandateState.godHeld ?? {},
      state.pendingMandateCredits ?? [],
      definition.primarySphere!,
      definition.secondarySphere!,
      mandateState.godCastHeld ?? {},
    );
    for (const credit of folded.applied) {
      emitTrace({
        category: 'mandate_ledger_credit',
        tick: state.tick,
        agentId: state.ascendantId,
        summary:
          `Mandate ${credit.sphere} ${credit.applied >= 0 ? '+' : ''}${credit.applied.toFixed(2)} ` +
          `(${credit.cause}) at ${credit.entityId} from ${[...new Set(credit.sources)].join(', ')}; ` +
          `ledger ${credit.ledgerAfter.toFixed(2)}`,
        entityId: credit.entityId,
        sphere: credit.sphere,
        points: credit.applied,
        cause: credit.cause,
        sources: credit.sources,
        ledgerAfter: credit.ledgerAfter,
      });
    }
    // THR-2208 — the trend reads the ledger's last three days (`MANDATE_TREND_WINDOW_TICKS`,
    // THR-2236), and a bound mortal's deeds
    // join the Mandate block's "last deeds" list (one record per mortal per tick).
    const net = folded.applied.reduce((sum, c) => sum + c.applied, 0);
    const window = rollLedgerWindow(mandateState.recentLedgerMoves, state.tick, net);
    const deeds = deedRecordsFrom(folded.applied, state, definition.primarySphere!);
    mandateState = {
      ...mandateState,
      godLedger: folded.ledger,
      godHeld: folded.held,
      godCastHeld: folded.castHeld,
      recentLedgerMoves: window.moves,
      recentLedgerDelta: window.delta,
      ...(deeds.length > 0
        ? { recentDeeds: [...deeds, ...(mandateState.recentDeeds ?? [])].slice(0, MANDATE_RECENT_DEEDS_KEPT) }
        : {}),
    };
    primaryDelta = folded.ledger.primary / Math.max(1, definition.primaryBaseline ?? 0);
    secondaryDelta = folded.ledger.secondary / Math.max(1, definition.secondaryBaseline ?? 0);
  } else {
    primaryDelta = computeSphereDelta(primaryCurrent, definition.primaryBaseline ?? 0);
    secondaryDelta = computeSphereDelta(secondaryCurrent, definition.secondaryBaseline ?? 0);
  }
  const primaryTargetDelta = definition.primaryTargetDelta ?? 0;
  const secondaryTargetDelta = definition.secondaryTargetDelta ?? 0;
  const primaryRatio = primaryTargetDelta > 0 ? primaryDelta / primaryTargetDelta : 0;
  const secondaryRatio = secondaryTargetDelta > 0 ? secondaryDelta / secondaryTargetDelta : 0;
  // One pool: the two shares add, and the second sphere's floor (when set) caps the whole.
  const onePool = MANDATE_GOD_LEDGER_ENABLED && MANDATE_ONE_POOL_ENABLED;
  const poolFill = Math.max(0, primaryRatio) + Math.max(0, secondaryRatio);
  const floorFill = MANDATE_POOL_SECONDARY_FLOOR_SHARE > 0 ? Math.max(0, secondaryRatio) / MANDATE_POOL_SECONDARY_FLOOR_SHARE : Infinity;
  const progress = onePool
    ? clamp01(Math.min(poolFill, floorFill))
    : clamp01((clamp01(primaryRatio) + clamp01(secondaryRatio)) / 2);

  // THR-2251 — the race: sample both clocks once a day, project which lands first at the
  // window's pace, and settle it through the two-day hold. Pure; see raceForecast.ts.
  // Build twenty-four — the mortal-judged ways to win are open beside sphere growth.
  const winDetail = measureWinPathDetail(state);
  const winPaths: WinPathReading[] = winDetail.readings;
  const race = readRace(state, mandateState, definition, progress, raceWayFillsOf({ progress, winPaths }));
  mandateState = { ...mandateState, raceWatch: race.watch };
  const raceLine = raceForecastLine(shownRaceState(race.watch));

  // THR-2081 review: the counter-omen margin keeps its share of the target when the
  // targets are rescaled to points, so a big or sparse sphere neither forbids nor gifts
  // a counter-omen (0.02 of 0.18 / 0.10 under the world-total rule).
  const primaryMargin = definition.primaryTargetPoints != null
    ? MANDATE_COUNTER_OMEN_MARGIN * (primaryTargetDelta / MANDATE_PRIMARY_TARGET_DELTA)
    : MANDATE_COUNTER_OMEN_MARGIN;
  const secondaryMargin = definition.secondaryTargetPoints != null
    ? MANDATE_COUNTER_OMEN_MARGIN * (secondaryTargetDelta / MANDATE_SECONDARY_TARGET_DELTA)
    : MANDATE_COUNTER_OMEN_MARGIN;

  const checkpointResults = [...(mandateState.checkpointResults ?? [])];
  const events: TickEvent[] = [];
  const pressures: SpherePressureEvent[] = [...(state.pendingSpherePressures ?? [])];
  let counterOmensDelta = 0;
  let severityPenaltyDelta = 0;

  for (const checkpoint of definition.checkpoints ?? []) {
    if (state.doomClock.progress < checkpoint.doomProgressThreshold) continue;
    if (checkpointResults.some((result) => result.index === checkpoint.index)) continue;

    const spheresPassed = onePool
      ? progress >= checkpoint.doomProgressThreshold
      : primaryDelta >= checkpoint.requiredPrimaryDelta &&
        secondaryDelta >= checkpoint.requiredSecondaryDelta;
    const spheresExceeded = onePool
      ? progress >= checkpoint.doomProgressThreshold + OMEN_LEADING_WAY_MARGIN
      : spheresPassed &&
        primaryDelta >= checkpoint.requiredPrimaryDelta + primaryMargin &&
        secondaryDelta >= checkpoint.requiredSecondaryDelta + secondaryMargin;
    // The way the god leads on, when it is not sphere growth.
    const leading = OMENS_JUDGE_THE_LEADING_WAY
      ? winPaths.reduce<WinPathReading | null>((best, p) => (!best || p.progress > best.progress ? p : best), null)
      : null;
    const leadPassed = !!leading && leading.progress >= checkpoint.doomProgressThreshold;
    const leadExceeded = !!leading && leading.progress >= checkpoint.doomProgressThreshold + OMEN_LEADING_WAY_MARGIN;
    const passed = spheresPassed || leadPassed;
    const exceeded = spheresExceeded || leadExceeded;
    const heldByWay = !spheresPassed && leadPassed && leading && leading.id !== 'spheres' ? leading.id : undefined;

    checkpointResults.push({
      index: checkpoint.index,
      doomProgressThreshold: checkpoint.doomProgressThreshold,
      passed,
      exceeded,
      evaluatedTick: state.tick,
      requiredPrimaryDelta: checkpoint.requiredPrimaryDelta,
      observedPrimaryDelta: primaryDelta,
      ...(heldByWay ? { heldByWay } : {}),
    });

    if (passed && exceeded) {
      counterOmensDelta += 1;
    } else if (!passed) {
      severityPenaltyDelta += 1;
    }

    emitTrace({
      category: 'mandate_checkpoint',
      tick: state.tick,
      agentId: state.ascendantId,
      summary: passed
        ? `${checkpoint.label} held. ${exceeded ? 'A counter-omen is banked.' : 'The pace is maintained.'}`
        : `${checkpoint.label} was missed. Doom gathers force.`,
      checkpointIndex: checkpoint.index,
      doomProgressThreshold: checkpoint.doomProgressThreshold,
      requiredPrimaryDelta: checkpoint.requiredPrimaryDelta,
      observedPrimaryDelta: primaryDelta,
      passed,
      exceeded,
      counterOmensDelta: passed && exceeded ? 1 : 0,
      severityPenaltyDelta: passed ? 0 : 1,
    });

    events.push({
      id: nextEventId(state.tick),
      tick: state.tick,
      type: 'mandate_progress',
      message: passed
        ? exceeded
          ? `${checkpoint.label} held. A counter-omen gathers around your mandate.`
          // THR-2251 (PC-6) — never "on pace" beside a forecast that says Doom comes first.
          : raceLine ? `${checkpoint.label} held. ${raceLine}` : `${checkpoint.label} held.`
        : `${checkpoint.label} missed. Doom will strike harder at the next escalation.`,
      significance: passed ? 0.65 : 0.8,
      // alert-chronicle: mandate_progress
      notification: {
        channel: passed ? 'alert' : 'popup',
        icon: 'mandate',
      },
    });
  }

  if (race.event) events.push(race.event);

  const secondaryObjectiveCurrent = getSecondaryObjectiveProgress(state, definition.secondaryObjective);
  const secondaryObjectiveCompleted = definition.secondaryObjective
    ? secondaryObjectiveCurrent >= definition.secondaryObjective.target
    : false;
  const passedCount = checkpointResults.filter((result) => result.passed).length;
  // What moved a way to win this tick, named with its cause, kept and told as a notice.
  const gains = winPathGains(mandateState.winPathSeen, winDetail, state);
  for (const gain of gains) {
    emitTrace({
      category: 'mandate.win_path_moved',
      tick: state.tick,
      agentId: state.ascendantId,
      summary: winPathGainLine(gain),
      path: gain.path,
      current: gain.current,
      target: gain.target,
      delta: gain.delta,
    });
    events.push({
      id: nextEventId(state.tick),
      tick: state.tick,
      type: 'mandate_progress',
      message: winPathGainLine(gain),
      significance: WIN_PATH_GAIN_EVENT_SIGNIFICANCE,
      // alert-chronicle: mandate_progress
      notification: { channel: 'alert', icon: 'mandate' },
    });
  }
  const sphereWon = onePool
    ? Math.min(poolFill, floorFill) >= 1
    : primaryDelta >= primaryTargetDelta && secondaryDelta >= secondaryTargetDelta;
  const wonByPath = sphereWon ? null : completedWinPath(winPaths);
  const completed = sphereWon || wonByPath !== null;
  const failed = !completed && state.doomClock.expired;

  let currentStage: MandateStage = 'setup';
  if (completed || passedCount >= 3) {
    currentStage = 'culmination';
  } else if (passedCount >= 1) {
    currentStage = 'escalation';
  }

  const stageCompletedTicks = { ...(mandateState.stageCompletedTicks ?? {}) };
  if (passedCount >= 1 && stageCompletedTicks.setup == null) {
    stageCompletedTicks.setup = state.tick;
  }
  if (passedCount >= 3 && stageCompletedTicks.escalation == null) {
    stageCompletedTicks.escalation = state.tick;
  }
  if (completed && stageCompletedTicks.culmination == null) {
    stageCompletedTicks.culmination = state.tick;
  }

  const milestoneReached =
    !mandateState.completed &&
    !completed &&
    currentStage !== mandateState.currentStage;

  if (milestoneReached && definition.primarySphere) {
    pressures.push({
      targetEntityId: state.ascendantId,
      sphere: definition.primarySphere,
      magnitude: MANDATE_PRESSURE_MILESTONE,
      source: 'mandate',
      sourceId: definition.id,
    });
  }

  // THR-1197 — the spine used to turn in silence here: a milestone advance emitted
  // sphere pressure and no tick event at all. Not gated on primarySphere: the beat
  // is worth narrating whether or not the mandate carries a sphere to press on.
  if (milestoneReached) {
    const transition = transitionForStageChange(mandateState.currentStage, currentStage);
    if (transition) {
      events.push(
        buildMandateProseEvent(
          state,
          definition,
          transition,
          `Mandate "${definition.name}" enters its next stage.`,
          MANDATE_MILESTONE_EVENT_SIGNIFICANCE,
          // alert-chronicle: mandate_progress
          { channel: 'alert', icon: 'mandate' },
        ),
      );
    }
  }

  if (completed && !mandateState.completed && definition.primarySphere) {
    pressures.push({
      targetEntityId: state.ascendantId,
      sphere: definition.primarySphere,
      magnitude: MANDATE_PRESSURE_COMPLETION,
      source: 'mandate',
      sourceId: definition.id,
    });
    events.push(
      buildMandateProseEvent(
        state,
        definition,
        'completed',
        // THR-1381 Decided 6 — the age ends on this line; the ceremony says the rest.
        wonByPath ? WIN_PATH_WORDS.wonLine(wonByPath) : TWILIGHT_WORDS.chronicleMandate(definition.name),
        1.0,
        // alert-chronicle: mandate_progress
        { channel: 'alert', icon: 'mandate' },
      ),
    );
  }

  if (failed && !mandateState.failed) {
    events.push(
      buildMandateProseEvent(
        state,
        definition,
        'failed',
        `Mandate failed. ${definition.name} did not crest before doom expired.`,
        MANDATE_FAILURE_EVENT_SIGNIFICANCE,
        {
          channel: 'popup',
          popup: {
            title: 'Mandate Failed',
            body: `${definition.name} fell short before the doom clock expired.`,
          },
        },
      ),
    );
  }

  const updatedState: MandateState = {
    ...mandateState,
    currentStage,
    progress,
    completed,
    failed,
    winPaths,
    winPathSeen: winPathSeenOf(winDetail),
    ...(gains.length > 0
      ? { recentGains: [...[...gains].reverse(), ...(mandateState.recentGains ?? [])].slice(0, WIN_PATH_GAINS_KEPT) }
      : {}),
    ...(wonByPath ? { wonByPath } : {}),
    primaryCurrent,
    secondaryCurrent,
    primaryDelta,
    secondaryDelta,
    secondaryObjectiveCurrent,
    secondaryObjectiveCompleted,
    checkpointResults,
    counterOmensEarned: (mandateState.counterOmensEarned ?? 0) + counterOmensDelta,
    doomSeverityPenalties: (mandateState.doomSeverityPenalties ?? 0) + severityPenaltyDelta,
    stageCompletedTicks,
  };

  return {
    mandateDefinition: hydrateSphereGrowthDefinition(definition, updatedState),
    mandateState: updatedState,
    doomClock: {
      ...state.doomClock,
      counterOmens: state.doomClock.counterOmens + counterOmensDelta,
      nextEscalationSeverityModifier:
        state.doomClock.nextEscalationSeverityModifier + severityPenaltyDelta,
    },
    tickEvents: [...state.tickEvents, ...events],
    pendingSpherePressures: pressures,
    pendingMandateCredits: [],
  };
}

function evaluateLegacyMandate(state: GameState): Partial<GameState> {
  if (!state.mandateDefinition || !state.mandateState) return {};

  const evaluated: MandateState = evaluateMandate(
    state.graph,
    state.mandateDefinition as any,
    state.mandateState,
    state.ascendantId,
    state.tick,
  );

  const wasStageAdvanced = evaluated.progress >= 1.0 && !state.mandateState.completed;
  const advanced: MandateState = wasStageAdvanced
    ? advanceMandateStage(evaluated, state.tick)
    : evaluated;

  const events: TickEvent[] = [];
  const pressures: SpherePressureEvent[] = [...(state.pendingSpherePressures ?? [])];
  const mandateSphere = state.mandateDefinition.targetSphere;

  if (wasStageAdvanced && mandateSphere) {
    if (advanced.completed) {
      pressures.push({
        targetEntityId: state.ascendantId,
        sphere: mandateSphere,
        magnitude: MANDATE_PRESSURE_COMPLETION,
        source: 'mandate',
        sourceId: state.mandateDefinition.id,
      });
    } else {
      pressures.push({
        targetEntityId: state.ascendantId,
        sphere: mandateSphere,
        magnitude: MANDATE_PRESSURE_MILESTONE,
        source: 'mandate',
        sourceId: state.mandateDefinition.id,
      });
    }
  }

  // THR-1197 — a non-completing stage advance narrated nothing here either.
  if (wasStageAdvanced && !advanced.completed) {
    const transition = transitionForStageChange(
      state.mandateState.currentStage,
      advanced.currentStage,
    );
    if (transition) {
      events.push(
        buildMandateProseEvent(
          state,
          state.mandateDefinition,
          transition,
          `Mandate "${state.mandateDefinition.name}" enters its next stage.`,
          MANDATE_MILESTONE_EVENT_SIGNIFICANCE,
          // alert-chronicle: mandate_progress
          { channel: 'alert', icon: 'mandate' },
        ),
      );
    }
  }

  if (advanced.completed && !state.mandateState.completed) {
    events.push(
      buildMandateProseEvent(
        state,
        state.mandateDefinition,
        'completed',
        TWILIGHT_WORDS.chronicleMandate(state.mandateDefinition.name),
        1.0,
        // alert-chronicle: mandate_progress
        { channel: 'alert', icon: 'mandate' },
      ),
    );
  }

  return {
    mandateState: advanced,
    tickEvents: [...state.tickEvents, ...events],
    pendingSpherePressures: pressures,
  };
}

export function phaseMandate(state: GameState): Partial<GameState> {
  if (
    !state.mandateState ||
    !state.mandateDefinition ||
    state.mandateState.completed ||
    state.mandateState.failed
  ) {
    return {};
  }

  if (state.mandateDefinition.runtimeKind === 'sphere_growth') {
    return evaluateSphereGrowthMandate(state);
  }

  return evaluateLegacyMandate(state);
}
