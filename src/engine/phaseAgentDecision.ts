/**
 * Phase Agent Decision — unified encounter-driven decision pipeline.
 *
 * Replaces phaseIdleSelection as Phase 2b. For each idle individual agent,
 * runs the filter pipeline → scoring → action selection (start_local,
 * queue_movement, attempt_remote) or falls back to idle behavior (drift/stay).
 *
 * ─── Fail-soft ──────────────────────────────────────────────────
 * | Failure case                    | Fallback                              |
 * |---------------------------------|---------------------------------------|
 * | Agent has no location           | Skip agent, continue loop             |
 * | Filter pipeline throws          | Caught per-agent, agent stays idle    |
 * | Scoring throws                  | Caught per-agent, agent stays idle    |
 * | Pathfinding returns null        | Skip movement, agent stays            |
 * | initiateEncounter throws        | Caught per-agent, continue            |
 */

import type { GameState, TickEvent } from '../types/gameState';
import type { EncounterCacheManager } from './encounterCache';
import type { EncounterCacheEntry } from './encounterCache';
import type { DistanceMatrix } from './distanceMatrix';
import type { EncounterProgress } from '../types/encounter';
import type { UnifiedAction } from '../types/unifiedAction';
import type { ChapterRecord } from '../types/chapterRecord';
import type { GraphNode } from '../types/graph';
import type { WorldGraph } from './graph';
import {
  ENCOUNTER_ABANDON_COOLDOWN,
  ENCOUNTER_COMPLETION_COOLDOWN,
} from '../types/encounter';
import { runFilterPipeline } from './encounterFilterPipeline';
import { scoreAndSelect, resolveAxiologicalProfile, NOVELTY_CATEGORY_WINDOW_TICKS, type FamiliarityRecord, type ScoredCandidate, type EncounterNoveltyRecord } from './encounterScoring';
import { findActionableIntelligence } from './intelligence';
import { buildMotiveReceipt, resolveMintedAmbitionOrigin } from './foreshadowing/motiveReceipt';
import { resolveIdleBehavior } from './idleBehavior';
import { isEncounterOccupied } from './encounter';
import { getAnyEncounterById } from '../data/encounter-content';
import { getUnifiedTemplateById } from '../data/unified-action-templates';
import { generateSocialCandidates, collectBlessedHearthIds } from './socialEncounterGeneration';
import { generateFactionQuestCandidates, generateFactionLifecycleCandidates } from './factionQuestGeneration';
import { initMovementState } from './movementExecution';
import { buildHexMovementPath } from './hexMovementPath';
import { findShortestPath } from './pathfinding';
import { computeEdgeCost } from './movementCost';
import { emitTrace, emitPhaseTiming, isProfilingEnabled, isTracingEnabled } from './traceBuffer';
import { heldStoryTooHard } from './heldStoryFloor';
import { countConsecutiveFailures, isFailedOutcome, computeSetbackShift, computeEngagementFit } from './engagementWindow';
import { createStandingModifierReader, forecastEncounterExpectedUtility } from './plannerForecast';
import { isEncounterAction } from './chapterArchive';
import { filterForWatchedStory, isWatchedStory, orderPausedActorsByDrought, surfaceForPausedMortal, watchedStoryOwner } from './watchedStory';
import { isPausedThreadActor, applyStoryTellingsCap, recordStoryChapterStart, isRoutineTemplate, isTellingsCapRelaxed } from './attentionCadence';
import { restlessRoadDue, findRestlessRoadDestination, recordRestlessRoad, emitRestlessRoadTrace, buildRestlessRoadEvent } from './restlessRoad';
import { firstPathRoadDue, firstPathChapters, fittingEntries, recordFirstPathRoad, emitFirstPathRoadTrace, buildFirstPathRoadEvent } from './firstPathRoad';
import { FAILED_TEMPLATE_COOLDOWN_MULT, ENGAGE_WINDOW_LOW, ENGAGE_WINDOW_HIGH, ENGAGE_PERSONALITY_SHIFT } from '../data/agent-behavior-constants';
import { META_VALUE_PAIR } from '../types/agent';
import type { EngagementDecisionTrace } from '../types/trace';
import type { TraceEntry, IdleDecisionTrace } from '../types/trace';
import { IDLE_SCORE_THRESHOLD, COOLDOWN_FULL_POOL_SIZE, COOLDOWN_MINIMUM, PAUSED_STORY_REPEAT_FLOOR_TICKS, PAUSED_STORY_MAX_TELLINGS, MAX_COMPLETIONS_PER_TEMPLATE, IDLE_FORCED_TRAVEL_THRESHOLD, NOVELTY_EMA_DECAY } from '../data/agent-behavior-constants';
import {
  REROUTE_SCORE_MULTIPLIER,
  ARRIVAL_GOAL_COMMITMENT_MULTIPLIER,
  DECISION_REEVALUATION_TICKS,
  APPOINTMENT_JOURNEY_PULL,
  APPOINTMENT_WAITING_HOLD_ENABLED,
  APPOINTMENT_DEPARTING_PRICED_TRAVEL,
} from '../data/movement-content';
import type { MovementState } from '../types/movement';
import type { AgentRerouteTrace } from '../types/trace';
import { getAgentLocationId, getAvatarsOf } from './graphQueries';
import { appendEvent } from './encounterTimeline';
import { resolveLocationToHex } from './encounterAwareness';
import { hexDistance } from '../lib/hexMath';
import { MAX_AWARENESS_HOPS, EDGE_HEX_AWARENESS_BONUS } from '../data/agent-behavior-constants';
import type { SimulationRuntime } from './simulationRuntime';
import { touchWorld, applyEncounterCacheUpdate, ensureRealmProjection } from './simulationRuntime';
import { createHoldReader } from './holdStanding';
import { buildEncounterBinderContext } from './binding/encounterBinderContext';
import { resolveRelocationIntentForAgent, resolveAgentHex } from './relocationIntent';
import { observeResidence } from './agentResidence';
import {
  agentAppointmentSeeds,
  appointmentPlaceLocationId,
  readRegimeMemo,
  resolveAppointmentContext,
  rerankForAppointmentRegime,
  waitingTripOverruns,
  departingTripOverruns,
  departingWorkTicks,
  appointmentTicksPerHex,
  holdsWaitingMemberAtPlace,
  APPOINTMENT_REGIME_MEMO_PROP,
  type AppointmentContext,
} from './appointments';
import { scoreMovementCandidate } from './movementCandidates';
import { getStrategicTemplate as strategicTemplateFor } from './strategicActionCandidates';
import { STRATEGIC_DEFAULT_PROJECT_WORK_TICKS as DEFAULT_UNDERTAKING_WORK_TICKS } from '../data/strategic-action-constants';
import { recordBalanceEvent } from './balanceTelemetry';
import { prepareEncounterSupportBundle } from './encounterSupportBundle';
import { initializeClearanceGates } from './clearanceGate';
import { createUnifiedAction } from './unifiedActionLifecycle';
import { recordBoardDecision, recordIdleDecision, stampEngagementCommit, demandedDifficultyOf } from './kpi/engagementKpi';
import { computeCapability } from './domainCapability';
import { isCompulsionEligible, buildCompulsionEvent, shouldEmitCompulsion, FORCE_COMPULSION_FLAG, resolveCompulsionEncounterName } from './premonitionCompulsion';
import { applyWhisperPull, anchorHeldWhispers, whisperLapseMessage, resolveCompulsion, compulsionOutcomeMessage } from './premonitionSteer';
import { applyFirstPathPull, getFirstPathFor } from './firstPath';
import {
  aimSetOutBlockedBy,
  applyWantAimPull,
  buildAimSetOutEvent,
  planAimJourney,
  readAimJourney,
  readWantAim,
  readWantAimCached,
  scoreAimJourney,
  settleAimJourneyMemo,
  wantAimPullFor,
  writeAimJourney,
  type WantAim,
} from './wantAim';
import {
  WANT_AIM_JOURNEY_PULL,
  WANT_AIM_NEAR_HEXES,
  WANT_AIM_MAX_JOURNEY_HEXES,
  WANT_AIM_SET_OUT_MIN_GRIP,
  WANT_AIM_REROUTE_INTERVAL_TICKS,
} from '../data/want-aims';
import { getDivineInfluences } from './interventionEffects';
import type { CompulsionOutcomeTrace } from '../types/trace';
import type { PremonitionEvent } from '../types/premonition';
import { resolveEffectiveTier } from './attentionTier';
import type { BalanceEncounterPoolCandidate } from '../types/balanceEval';
import { deriveOmenEncounterBias, deriveEmittedOmenEncounterBias } from './phaseOmenAgenda';
import { derivePlantedCompulsionEncounterBias } from './plantedCompulsion';
import { IDENTITY_ENCOUNTER_BIAS_CAP } from '../types/doomIdentity';
import { ENABLE_STRATEGIC_ACTIONS, STRATEGIC_BOARD_TRACE_REFUSAL_CAP } from '../data/strategic-action-constants';
import { generateStrategicCandidates } from './strategicActionCandidates';
import { recordCovetRefusals } from './grievance/covetRivalry';
import {
  AMBITION_KIND_FACTION,
  AMBITION_KIND_TEMPLATE,
  getAmbitionKind,
  getAmbitionTemplateId,
  traceUnevaluableAmbition,
} from './ambitionShape';
import { isAutonomousDecisionActor } from './strategicKindReachability';
import { scoreStrategicCandidates } from './strategicActionScoring';
import { executeStrategicAction } from './strategicActionLifecycle';
import { enqueueUndertakingMoments } from './undertakingMoments';
import type { StrategicCandidateBoardTrace, StrategicActionStartedTrace } from '../types/trace';
import type { DecisionFamily, UndertakingMomentRecord } from '../types/strategicAction';
import type { BalanceEvent } from '../types/balanceEval';
import { scoreUnifiedBoard, type BoardEntry } from './decisionBoard';
import { buildCrossroadsSnapshotDetailed, settledness as crossroadsSettledness, readCrossroadsLean } from './crossroads';
import { prepareCrossroadsLean, resolveCrossroadsLean, bondReceptionOf, isThreadedByGod, awayLeanWaitsForReach, type PreparedLean } from './crossroadsDecision';
import { isSecretCellId } from './intentionReading';
import { CROSSROADS_ENABLED, COMPULSION_PREMONITION_ENABLED, CROSSROADS_LEAN_WAITS_FOR_ROAD } from '../data/premonition-constants';
import { UNIFIED_DECISION_BOARD_MODE, BOARD_SCORE_FLOOR } from '../data/strategic-action-constants';
import { computeSurfaceKey } from './encounterSurface';
import { resolveTemplateFragments } from './fragmentResolution';
import { getLocationType } from './encounterCache';
import { templatePaysActor } from './mortalMeans';
import { settingClassForSubtype } from '../data/settingClasses';
import { fightParticipantIds } from './fights/fightParticipants';

/**
 * Whether `actorId` is the bonded First — a `thread` edge at
 * `courtPosition: 'the_first'`. The same predicate as `fights/fightHarm.ts`
 * `isBondedFirst`, restated here because that module imports the aftermath
 * chain, and pulling it into the decision phase risks a load cycle.
 */
export function isBondedFirstActor(graph: WorldGraph, actorId: string): boolean {
  return graph.getIncomingEdges(actorId, 'thread').some(
    (e) => (e.properties as { courtPosition?: string } | undefined)?.courtPosition === 'the_first',
  );
}

/**
 * Compute effective cooldown scaled by available template pool size.
 * Large pools use full cooldown; small pools get shorter cooldowns
 * to prevent agents from hitting `all_on_cooldown` repeatedly.
 */
function getEffectiveCooldown(baseCooldown: number, availableTemplateCount: number): number {
  if (availableTemplateCount >= COOLDOWN_FULL_POOL_SIZE) return baseCooldown;
  const scale = availableTemplateCount / COOLDOWN_FULL_POOL_SIZE;
  return Math.max(COOLDOWN_MINIMUM, Math.round(baseCooldown * scale));
}

/**
 * Filter out candidates whose encounter template is on cooldown for this agent.
 * An encounter is on cooldown if the agent has an abandoned or completed progress
 * record whose last history tick is within the cooldown window.
 * Cooldown duration scales with the available template pool size.
 *
 * THR-1582 (forecast window S4, trap 1 — retry loops): a template the agent
 * *failed* stays on cooldown `FAILED_TEMPLATE_COOLDOWN_MULT` × the completion
 * cooldown. Under the window a failed mortal still sees the same even odds, so
 * without this it would come straight back to the same challenge. Success-family
 * outcomes keep today's cooldown; an unknown outcome gets today's cooldown too.
 *
 * THR-1581: a resolved `UnifiedAction` is pruned after
 * `RESOLVED_ACTION_RETENTION_TICKS` (20), which is shorter than a failed template's
 * cooldown at any multiplier above ~3 — so reading failures from `unifiedActions`
 * alone silently cut every failure cooldown to 20 ticks, and mortals came back to the
 * challenge they had just failed at 21–24 ticks, inside the retry trap's window. The
 * failure is therefore also read from `chapterArchive`, which outlives the prune.
 * The archive is appended in resolution order, so the scan walks back from its tail
 * and stops at the first record older than the failed window.
 *
 * THR-1804: `repeatFloorTicks` (a paused mortal's PAUSED_STORY_REPEAT_FLOOR_TICKS, THR-1218)
 * lifts the completed and failed cooldowns to at least that many ticks, whatever the
 * pool size. It is fail-soft: if the floor would empty the candidate list, the
 * call falls back to the scaled cooldowns alone.
 */
export function filterByCooldown(
  candidates: EncounterCacheEntry[],
  agentId: string,
  encounterProgress: readonly EncounterProgress[],
  unifiedActions: readonly UnifiedAction[],
  tick: number,
  availableTemplateCount: number,
  chapterArchive: readonly ChapterRecord[] = [],
  repeatFloorTicks = 0,
): EncounterCacheEntry[] {
  const args = [candidates, agentId, encounterProgress, unifiedActions, tick, availableTemplateCount, chapterArchive] as const;
  if (repeatFloorTicks <= 0) return applyCooldowns(...args, 0);
  const floored = applyCooldowns(...args, repeatFloorTicks);
  return floored.length > 0 || candidates.length === 0 ? floored : applyCooldowns(...args, 0);
}

/** One cooldown pass of {@link filterByCooldown}; `floor` lifts the completed and failed windows. */
function applyCooldowns(
  candidates: EncounterCacheEntry[],
  agentId: string,
  encounterProgress: readonly EncounterProgress[],
  unifiedActions: readonly UnifiedAction[],
  tick: number,
  availableTemplateCount: number,
  chapterArchive: readonly ChapterRecord[],
  floor: number,
): EncounterCacheEntry[] {
  const effectiveAbandon = getEffectiveCooldown(ENCOUNTER_ABANDON_COOLDOWN, availableTemplateCount);
  const scaledComplete = getEffectiveCooldown(ENCOUNTER_COMPLETION_COOLDOWN, availableTemplateCount);
  const effectiveComplete = Math.max(scaledComplete, floor);

  // Collect cooldown end ticks per template for this agent
  const cooldownEnd = new Map<string, number>();
  for (const p of encounterProgress) {
    if (p.actorId !== agentId) continue;
    if (p.status === 'abandoned') {
      const lastStep = p.history[p.history.length - 1];
      const abandonedAt = lastStep?.tick ?? p.startedTick;
      cooldownEnd.set(p.encounterId, abandonedAt + effectiveAbandon);
    } else if (p.status === 'completed') {
      const lastStep = p.history[p.history.length - 1];
      const completedAt = lastStep?.tick ?? p.startedTick;
      cooldownEnd.set(p.encounterId, completedAt + effectiveComplete);
    }
  }

  const effectiveFailed = Math.max(scaledComplete * FAILED_TEMPLATE_COOLDOWN_MULT, floor);
  for (const action of unifiedActions) {
    if (action.actorId !== agentId || !action.resolved) continue;
    const completedAt = action.completedAtTick ?? action.startTick;
    const end = completedAt + (isFailedOutcome(action.outcome) ? effectiveFailed : effectiveComplete);
    // Keep the latest end when a template appears more than once (a later success
    // must not shorten an earlier failure's cooldown, nor the reverse).
    const prior = cooldownEnd.get(action.templateId);
    cooldownEnd.set(action.templateId, prior !== undefined && prior > end ? prior : end);
  }
  for (let i = chapterArchive.length - 1; i >= 0; i--) {
    const record = chapterArchive[i];
    if (tick - record.resolvedTick > effectiveFailed) break;
    if (record.actorId !== agentId) continue;
    const failed = isFailedOutcome(record.outcome);
    // THR-1804: under a repeat floor a success counts too, because the resolved
    // action that carried it is pruned after RESOLVED_ACTION_RETENTION_TICKS,
    // well inside the floor.
    if (!failed && floor <= 0) continue;
    const end = record.resolvedTick + (failed ? effectiveFailed : effectiveComplete);
    const prior = cooldownEnd.get(record.templateId);
    cooldownEnd.set(record.templateId, prior !== undefined && prior > end ? prior : end);
  }

  if (cooldownEnd.size === 0) return candidates;

  return candidates.filter(c => {
    const end = cooldownEnd.get(c.templateId);
    return end === undefined || tick > end;
  });
}

/**
 * THR-1582 — assemble the `engagement_decision` trace from the board's top entries.
 * Pure over its inputs apart from the capability read for encounter entries.
 */
function buildEngagementDecisionTrace(
  graph: GameState['graph'],
  agentId: string,
  tick: number,
  consecutiveFailures: number,
  top: readonly BoardEntry[],
  encounterCandidates: readonly ScoredCandidate[],
  winner: BoardEntry | null,
): EngagementDecisionTrace {
  const profile = graph.getNode(agentId)?.properties?.axiologicalProfile as Partial<Record<string, number>> | undefined;
  const rawLean = profile?.[META_VALUE_PAIR];
  const courageLean = typeof rawLean === 'number' && Number.isFinite(rawLean) ? Math.max(-1, Math.min(1, rawLean)) : 0;
  const setbackShift = computeSetbackShift(consecutiveFailures);
  const shift = -ENGAGE_PERSONALITY_SHIFT * courageLean + setbackShift;
  const candidates = top.map(e => {
    let proficiency = e.proficiency ?? NaN;
    let difficulty = e.difficulty ?? NaN;
    let exempt: 'too_easy' | undefined;
    if (e.family === 'encounter') {
      const c = encounterCandidates[e.candidateIndex];
      if (c) {
        try { proficiency = computeCapability(graph, agentId, c.entry.reachPrimary); } catch { /* fail-soft: NaN */ }
        const diffs = c.entry.stepDifficulties;
        difficulty = diffs.length > 0 ? diffs.reduce((sum, d) => sum + d, 0) / diffs.length : NaN;
        // THR-1740 — only a quest that actually kept the exemption (a threaded mortal's,
        // per BRANCHING_QUEST_WINDOW_EXEMPT_SCOPE) is stamped exempt.
        if (c.questKeepsShipped && e.forecastZone === 'above') exempt = 'too_easy';
      }
    }
    return {
      kind: e.family === 'encounter' ? 'encounter' as const : 'undertaking' as const,
      id: e.id,
      forecast: e.forecast ?? NaN,
      proficiency,
      difficulty,
      fit: e.forecastFit ?? 1,
      zone: e.forecastZone ?? 'in',
      ...(exempt ? { exempt } : {}),
    };
  });
  const reason: EngagementDecisionTrace['reason'] = !winner
    ? 'idle'
    // THR-1686 — a 'certain' winner (a held lead's survey) was not discounted by the
    // window; it won on its own terms, the same as an in-window one.
    : winner.forecastZone === 'in' || winner.forecastZone === 'certain' ? 'in_window' : 'best_available';
  return {
    id: 0,
    tick,
    timestamp: tick,
    category: 'engagement_decision',
    agentId,
    windowLow: ENGAGE_WINDOW_LOW + shift,
    windowHigh: ENGAGE_WINDOW_HIGH + shift,
    courageLean,
    consecutiveFailures,
    setbackShift,
    candidates,
    chosenId: winner?.id ?? null,
    reason,
    summary: winner
      ? `${agentId} took ${winner.id} at forecast ${(winner.forecast ?? NaN).toFixed(2)} (${winner.forecastZone ?? 'in'}, fit ${(winner.forecastFit ?? 1).toFixed(2)})`
      : `${agentId} idles — no candidate worth engaging`,
  } as EngagementDecisionTrace;
}

function getDecisionLocationSubtype(
  graph: GameState['graph'],
  locationId: string,
): string {
  const node = graph.getNode(locationId);
  if (!node) return 'unknown';
  const props = node.properties as Record<string, unknown>;
  const locationType = props.locationType;
  const locationSubtype = props.locationSubtype;
  if (typeof locationType === 'string' && locationType.length > 0 && locationType !== 'location') {
    return locationType;
  }
  if (typeof locationSubtype === 'string' && locationSubtype.length > 0) {
    return locationSubtype;
  }
  return 'unknown';
}

function getThreadContext(
  graph: GameState['graph'],
  ascendantId: string | null,
  agentId: string,
): { threaded: boolean; courtPosition?: string } {
  if (!ascendantId) return { threaded: false };
  const threadEdge = graph.getOutgoingEdges(ascendantId, 'thread').find(e => e.target === agentId);
  const courtPosition = typeof threadEdge?.properties?.courtPosition === 'string'
    ? threadEdge.properties.courtPosition
    : undefined;
  return {
    threaded: Boolean(threadEdge),
    ...(courtPosition ? { courtPosition } : {}),
  };
}

function isSelectedPoolCandidate(
  candidate: ScoredCandidate,
  selected: ScoredCandidate | null,
): boolean {
  if (!selected) return false;
  return candidate.entry.templateId === selected.entry.templateId
    && candidate.entry.locationId === selected.entry.locationId
    && candidate.entry.sublocationId === selected.entry.sublocationId
    && candidate.entry.targetAgentId === selected.entry.targetAgentId;
}

function buildEncounterPoolSnapshot(
  graph: GameState['graph'],
  rankedCandidates: readonly ScoredCandidate[],
  selected: ScoredCandidate | null,
): BalanceEncounterPoolCandidate[] {
  return rankedCandidates.map((candidate, index) => {
    const templateName = getAnyEncounterById(candidate.entry.templateId)?.name
      ?? getUnifiedTemplateById(candidate.entry.templateId)?.name
      ?? candidate.entry.templateId;
    const locationNode = graph.getNode(candidate.entry.locationId);
    const sublocationNode = candidate.entry.sublocationId
      ? graph.getNode(candidate.entry.sublocationId)
      : null;

    return {
      rank: index + 1,
      templateId: candidate.entry.templateId,
      templateName,
      locationId: candidate.entry.locationId,
      locationName: locationNode?.name ?? candidate.entry.locationId,
      ...(candidate.entry.sublocationId ? { sublocationId: candidate.entry.sublocationId } : {}),
      ...(sublocationNode?.name ? { sublocationName: sublocationNode.name } : {}),
      action: candidate.action,
      reachPrimary: candidate.entry.reachPrimary,
      reachSecondary: candidate.entry.reachSecondary,
      encounterType: candidate.entry.encounterType,
      threatBand: candidate.entry.threatRating,
      stepCount: candidate.entry.stepCount,
      totalTickCost: candidate.entry.totalTickCost,
      rewardEstimate: candidate.entry.successRewardEstimate,
      completionProb: candidate.completionProb,
      travelCost: candidate.travelCost,
      finalScore: candidate.finalScore,
      selected: isSelectedPoolCandidate(candidate, selected),
    };
  });
}

// ─── Travel (THR-1959) ──────────────────────────────────────────────────────

/**
 * Set a mortal moving to `destId` — forced travel's path, extracted so the
 * restless road (THR-1959) shares it: road-aware graph path first, hex A*
 * fallback, through `initMovementState` (the one movement writer, THR-1142).
 * Resets `consecutiveIdleTicks`. `false` when neither path finds a way.
 */
function startTravelTo(
  graph: WorldGraph,
  agentId: string,
  actor: GraphNode,
  fromLocationId: string,
  destId: string,
  tiles: Parameters<typeof buildHexMovementPath>[3],
  tick: number,
): boolean {
  // Try graph-based pathfinding first (uses roads), fall back to hex A* (raw terrain)
  const graphPath = findShortestPath(graph, agentId, fromLocationId, destId);
  if (graphPath && graphPath.path.length > 0) {
    const firstSeg = graphPath.roadSegments?.find(
      seg => (seg.fromId === fromLocationId && seg.toId === graphPath.path[0]) ||
             (seg.toId === fromLocationId && seg.fromId === graphPath.path[0]),
    );
    const firstEdgeCost = firstSeg
      ? firstSeg.discountedCost / Math.max(1, firstSeg.hexPath.length - 1)
      : computeEdgeCost(graph, agentId, fromLocationId, graphPath.path[0]).totalCost;
    const movState = initMovementState(
      destId,
      graphPath.path,
      firstEdgeCost,
      tick,
      graphPath.roadSegments ?? undefined,
      fromLocationId,
    );
    graph.updateNode(agentId, {
      properties: { ...actor.properties, movementState: movState, consecutiveIdleTicks: 0 },
    });
    return true;
  }
  // Graph pathfinding failed (no adjacent edges) — fall back to hex-based A*
  const hexPath = buildHexMovementPath(graph, fromLocationId, destId, tiles);
  if (!hexPath) return false;
  const movState = initMovementState(
    hexPath.destinationId,
    hexPath.locationIds,
    hexPath.firstEdgeCost,
    tick,
  );
  graph.updateNode(agentId, {
    properties: { ...actor.properties, movementState: movState, consecutiveIdleTicks: 0 },
  });
  return true;
}

// ─── A want's aim: pursuit (THR-2291) ────────────────────────────────────────

/**
 * A holder on the road after their aimed person, whose person has moved more than
 * `WANT_AIM_NEAR_HEXES` from the journey's destination, is re-routed to where they
 * stand now — the GUARD 3 re-route's shape (the road hex in progress is kept, only the
 * downstream queue changes). A memo whose want is no longer the holder's live aim is
 * cleared, and the walk in progress finishes as ordinary travel. A re-route raises no
 * News line. Returns true when the journey was re-routed.
 */
function pursueAimedPerson(
  graph: WorldGraph,
  agentId: string,
  actor: GraphNode,
  movementState: MovementState,
  tick: number,
): boolean {
  const memo = readAimJourney(actor);
  if (!memo || memo.destinationId !== movementState.destinationId) return false;
  const aim = readWantAim(graph, agentId);
  if (!aim || aim.edgeId !== memo.edgeId) {
    writeAimJourney(graph, agentId, null, actor);
    return false;
  }
  const newDestId = aim.person?.locationId;
  const personHex = aim.person?.hex;
  const destHex = resolveLocationToHex(graph, memo.destinationId);
  if (!newDestId || !personHex || newDestId === memo.destinationId) return false;
  if (destHex && hexDistance(destHex, personHex) <= WANT_AIM_NEAR_HEXES) return false;
  // The chase limit binds a pursuit as it binds a departure: a person who has gone too
  // far is not followed, and the walk in progress finishes as it was (review-gate).
  const holderHex = resolveAgentHex(graph, agentId);
  if (holderHex && hexDistance(holderHex, personHex) > WANT_AIM_MAX_JOURNEY_HEXES) return false;
  // Nor is one the vow no longer grips hard enough to set out for.
  if (aim.grip < WANT_AIM_SET_OUT_MIN_GRIP) return false;
  const rerouteFromId = movementState.movementQueue[0];
  if (!rerouteFromId) return false;
  const graphPath = findShortestPath(graph, agentId, rerouteFromId, newDestId);
  if (!graphPath) return false;
  const next: MovementState = {
    ...movementState,
    destinationId: newDestId,
    movementQueue: [rerouteFromId, ...graphPath.path],
    lastDecisionTick: tick,
    targetEncounterId: undefined,
    targetSublocationId: undefined,
    roadSegments: [
      ...(movementState.roadSegments ?? []),
      ...(graphPath.roadSegments ?? []).map(seg => ({
        fromId: seg.fromId,
        toId: seg.toId,
        roadType: seg.roadType,
        hexPath: seg.hexPath.map(h => ({ col: h.col, row: h.row })),
        discountedCost: seg.discountedCost,
      })),
    ],
  };
  graph.updateNode(agentId, { properties: { ...actor.properties, movementState: next } });
  writeAimJourney(graph, agentId, { ...memo, destinationId: newDestId }, actor);
  emitTrace({
    category: 'want_aim_set_out',
    tick,
    agentId,
    edgeId: aim.edgeId,
    templateId: aim.templateId,
    sense: aim.sense,
    ...(aim.person ? { personId: aim.person.id } : {}),
    destinationId: newDestId,
    grip: aim.grip,
    travelTicks: graphPath.totalCost,
    threatModifier: 1,
    journeyScore: scoreAimJourney(aim.grip, graphPath.totalCost, 1),
    beatScore: 0,
    rerouted: true,
    summary: `${actor.name ?? agentId} turns after ${aim.person?.name ?? 'their quarry'}, who has moved on`,
  });
  return true;
}

// ─── Appointments (THR-1479) ────────────────────────────────────────────────

function appointmentPlaceName(graph: WorldGraph, ctx: AppointmentContext): string {
  return graph.getNode(ctx.appointment.locationId)?.name ?? ctx.appointment.locationId;
}

/**
 * Queue the journey to the appointment's place — through `initMovementState`, the
 * same writer every departure in this phase uses (no second movement path, the
 * THR-1142 rule). Road-aware graph path first, hex A* fallback, exactly as the
 * forced-travel block below does. `false` when there is no way there or they are
 * standing on it already.
 */
function queueAppointmentJourney(
  graph: WorldGraph,
  agentId: string,
  actor: GraphNode,
  fromLocationId: string,
  ctx: AppointmentContext,
  tiles: Parameters<typeof buildHexMovementPath>[3],
  tick: number,
): boolean {
  const destId = appointmentPlaceLocationId(graph, ctx.appointment.locationId);
  if (!destId || destId === fromLocationId) return false;
  let movState: MovementState | null = null;
  const graphPath = findShortestPath(graph, agentId, fromLocationId, destId);
  if (graphPath && graphPath.path.length > 0) {
    const firstSeg = graphPath.roadSegments?.find(
      seg => (seg.fromId === fromLocationId && seg.toId === graphPath.path[0])
        || (seg.toId === fromLocationId && seg.fromId === graphPath.path[0]),
    );
    const firstEdgeCost = firstSeg
      ? firstSeg.discountedCost / Math.max(1, firstSeg.hexPath.length - 1)
      : computeEdgeCost(graph, agentId, fromLocationId, graphPath.path[0]).totalCost;
    movState = initMovementState(destId, graphPath.path, firstEdgeCost, tick, graphPath.roadSegments ?? undefined, fromLocationId);
  } else {
    const hexPath = buildHexMovementPath(graph, fromLocationId, destId, tiles);
    if (hexPath) {
      movState = initMovementState(hexPath.destinationId, hexPath.locationIds, hexPath.firstEdgeCost, tick);
    }
  }
  if (!movState) return false;
  movState.motivationPull = APPOINTMENT_JOURNEY_PULL;
  graph.updateNode(agentId, {
    properties: { ...actor.properties, movementState: movState, consecutiveIdleTicks: 0 },
  });
  return true;
}

/**
 * `appointment_regime` fires on change only — a handful per appointment, never per
 * tick — plus once more on the tick the journey is queued, so a reader can see the
 * departure. The memo lives on the agent node as a trace memo, not as a second copy
 * of the appointment (the seed stays the one record).
 */
function traceAppointmentRegime(
  graph: WorldGraph,
  agentId: string,
  actor: GraphNode,
  ctx: AppointmentContext,
  tick: number,
  journeyQueued: boolean,
): void {
  const memo = readRegimeMemo(actor);
  const changed = !memo || memo.seedId !== ctx.seed.seedId || memo.regime !== ctx.regime;
  if (!changed && !journeyQueued) return;
  if (changed) {
    graph.updateNode(agentId, {
      properties: { [APPOINTMENT_REGIME_MEMO_PROP]: { seedId: ctx.seed.seedId, regime: ctx.regime } },
    });
  }
  emitTrace({
    category: 'appointment_regime',
    tick,
    agentId,
    seedId: ctx.seed.seedId,
    regime: ctx.regime,
    slack: ctx.slack.slack,
    travelTicks: ctx.slack.travelTicks,
    leaveMargin: ctx.leaveMargin,
    journeyQueued,
    summary: `${actor.name ?? agentId} is ${ctx.regime} on the meeting at ${appointmentPlaceName(graph, ctx)} — slack ${Number.isFinite(ctx.slack.slack) ? ctx.slack.slack.toFixed(1) : 'none'}, margin ${ctx.leaveMargin.toFixed(1)}${journeyQueued ? ', journey queued' : ''}`,
  });
}

export function phaseAgentDecision(
  state: GameState,
  encounterCache: EncounterCacheManager,
  distanceMatrix: DistanceMatrix,
  rng: () => number,
  runtime?: SimulationRuntime,
): Partial<GameState> {
  const graph = state.graph;
  // Max spatial query range: MAX_AWARENESS_HOPS + edge hex bonus + 1 (safety margin for effects)
  const spatialQueryRange = MAX_AWARENESS_HOPS + EDGE_HEX_AWARENESS_BONUS + 1;
  // THR-581: accumulate the per-tick encounter-awareness pre-filter cost so the
  // neighborhood-probe optimization is measured, not assumed (NFP #2/#7). Gated on
  // profiling → zero cost when off; emitted ONCE per tick (never per-agent, which
  // would flood the timing ring — see reference_trace_buffer_per_tick_volume).
  const profiling = isProfilingEnabled();
  let awarenessMs = 0;
  const newEvents: TickEvent[] = [];
  const newEncounterProgress: EncounterProgress[] = [];
  const newUnifiedActions: UnifiedAction[] = [];
  const newPremonitions: PremonitionEvent[] = [];
  let nextClearanceGateStates = state.clearanceGateStates
    ? new Map(state.clearanceGateStates)
    : undefined;
  let accumulatedStrategicState = state.strategicState;
  // Founding moments minted by project starts this tick (THR-1299 slice 2).
  const newMoments: UndertakingMomentRecord[] = [];

  // Mutable novelty record for this tick — updated as agents commit to encounters (THR-453).
  // Clone shallowly so we don't mutate the previous state's object.
  const noveltyRecord: EncounterNoveltyRecord = state.encounterNoveltyRecord
    ? {
        globalLastSelected: { ...state.encounterNoveltyRecord.globalLastSelected },
        categoryWindowCounts: { ...state.encounterNoveltyRecord.categoryWindowCounts },
        templateWindowCounts: { ...(state.encounterNoveltyRecord.templateWindowCounts ?? {}) },
        categoryWindowTotal: state.encounterNoveltyRecord.categoryWindowTotal,
        categoryWindowStart: state.encounterNoveltyRecord.categoryWindowStart,
        selectionEMA: { ...(state.encounterNoveltyRecord.selectionEMA ?? {}) },
      }
    : {
        globalLastSelected: {},
        categoryWindowCounts: {},
        templateWindowCounts: {},
        categoryWindowTotal: 0,
        categoryWindowStart: state.tick,
        selectionEMA: {},
      };

  // Derive map dimensions for edge hex awareness bonus
  let mapCols = 0;
  let mapRows = 0;
  for (const tile of state.tiles) {
    if (tile.coord.col >= mapCols) mapCols = tile.coord.col + 1;
    if (tile.coord.row >= mapRows) mapRows = tile.coord.row + 1;
  }

  // THR-662: taverns under an active Hearthfire Blessing — built once per phase.
  const blessedHearthIds = collectBlessedHearthIds(state.controlEffects);

  // A held town is a faction position (THR-1448): one reader per pass for the
  // `requiresHold` supply arm, the filter's `requiresHold` gate and the board's
  // held-town term. The political map is resolved lazily and at most once, and only
  // if some agent this pass actually holds something.
  const holdReader = createHoldReader(
    graph,
    state.strategicState?.controls,
    runtime ? () => ensureRealmProjection(runtime, graph, state.tiles, state.tick) : null,
  );

  // Build set of avatar IDs to exclude from autonomous decision-making
  const avatarNodeIds = new Set<string>();
  if (state.ascendantId) {
    for (const a of getAvatarsOf(graph, state.ascendantId)) {
      avatarNodeIds.add(a.id);
    }
  }

  // Get all individual spotlight actors, excluding the player's avatar.
  // Ambient/notable NPCs are excluded — they don't participate in autonomous decision-making.
  // Legacy nodes without spotlightTier default to 'spotlight' for backward compatibility.
  //
  // THR-1329: the tier test itself now lives in `strategicKindReachability`, so the
  // reachability instrument measures the population this loop actually runs rather
  // than a copy of it that can drift. The avatar exclusion stays here — the player
  // drives that agent, which is not a statement about the tier.
  const actors = graph.getNodesByType('actor').filter(
    (n) => isAutonomousDecisionActor(n) && !avatarNodeIds.has(n.id),
  );

  // Pre-compute set of agents with active (unresolved) unified actions — O(actions) once
  // instead of O(actors × actions) per-agent .some() scan.
  const busyAgentIds = new Set<string>();
  for (const a of state.unifiedActions) {
    if (!a.resolved) busyAgentIds.add(a.actorId);
  }
  // THR-1558 — one live fight per mortal. The *opponent* of an unresolved fight is
  // busy too, keyed `fightState?.opponentId ?? targetId` so a freshly spawned duel
  // holds its opponent before `fightState` exists (plan doc 2026-09-23-mortal-duels §6).
  for (const id of fightParticipantIds(state.unifiedActions)) busyAgentIds.add(id);

  // Build twenty-three — one watched story at a time. The mortal whose story is
  // open now; updated below when a paused mortal starts one this tick. The paused
  // mortals decide longest-drought first, so the next turn goes to who waited.
  let storyOwner = watchedStoryOwner(graph, state.unifiedActions, state.tick);

  for (const actor of orderPausedActorsByDrought(actors, graph, state.tick)) {
    const agentId = actor.id;

    try {
      // ── Relocation intent resolution (THR-1142) ──────────────────────────
      // Runs BEFORE every skip below, deliberately: an agent mid-journey is
      // skipped by the movement guard, and that is exactly the agent most likely
      // to be arriving. Placing this after the skips would mean an intent could
      // only ever resolve on a tick the mortal happened to be idle.
      //
      // This is the whole of the intent lifecycle — no new phase, no second
      // movement path. The *pull* lives in `computeRelocationIntentBonus`, read
      // inside `scoreAndSelect` further down; here we only retire an intent that
      // has been fulfilled or has run out of time, so nobody walks forever.
      {
        const reloc = resolveRelocationIntentForAgent(state, agentId, state.tick);
        if (reloc.outcome === 'arrived' || reloc.outcome === 'expired') {
          const intent = reloc.intent!;
          if (reloc.outcome === 'arrived' && intent.stampResidenceOnArrival) {
            // THR-822 shape: residence is observed where the agent actually
            // stands, not stamped from the authored destination.
            observeResidence(graph, agentId, state.tick);
          }
          if (runtime) touchWorld(runtime);
          emitTrace({
            category: reloc.outcome === 'arrived' ? 'relocation_arrived' : 'relocation_expired',
            tick: state.tick,
            agentId,
            agentName: actor.name,
            destination: intent.destinationNodeId ?? `hex ${intent.destinationHex.col},${intent.destinationHex.row}`,
            destinationHex: intent.destinationHex,
            ticksTaken: state.tick - intent.setAtTick,
            templateId: intent.templateId,
            summary: reloc.outcome === 'arrived'
              ? `${actor.name} reaches ${intent.destinationNodeId ?? 'their destination'} after ${state.tick - intent.setAtTick} ticks`
              : `${actor.name} gives up on reaching ${intent.destinationNodeId ?? 'their destination'} after ${state.tick - intent.setAtTick} ticks`,
          });
        }
      }

      // Skip if already active (unified action)
      if (
        busyAgentIds.has(agentId)
        || newUnifiedActions.some((a) => a.actorId === agentId && !a.resolved)
      ) {
        continue;
      }

      // Skip if occupied in encounter (check both existing and newly started)
      const activeEncounter = state.encounterProgress.find(
        (ep) => ep.actorId === agentId && ep.status === 'active',
      ) ?? newEncounterProgress.find(
        (ep) => ep.actorId === agentId && ep.status === 'active',
      );
      if (activeEncounter && isEncounterOccupied(activeEncounter, state.tick)) {
        continue;
      }
      // Also skip if agent already has ANY active encounter (not just occupied ones)
      if (activeEncounter) continue;

      // Gated re-evaluation for moving agents (replaces blanket skip).
      // Moving agents do NOT enter the full decision pipeline. They only check:
      // "is my current destination still the best heading?"
      // ── Appointment context (THR-1479) ─────────────────────────────────
      // Resolved once per mortal per tick, and only for a mortal holding a placed
      // seed (a filter over the seed queue, then one priced path). Handed to the
      // scorer as the relocation channel's second term and read below for the
      // regime. The seed is the record; nothing here copies it onto the mortal.
      const appointmentCtx: AppointmentContext | null = agentAppointmentSeeds(state, agentId).length > 0
        ? resolveAppointmentContext(
            state, agentId, state.tick,
            resolveAxiologicalProfile(graph, agentId, state.tick, state.worldSoul?.fundament),
          )
        : null;

      const movementState = actor.properties?.movementState as MovementState | undefined;
      if (movementState?.movementQueue && movementState.movementQueue.length > 0) {
        // THR-1479 — departing, but heading somewhere else: the promise re-routes
        // the journey now, through the same writer every departure uses, rather
        // than waiting on the reroute guard's cache scan (which knows nothing
        // about promises). Heading for the place already → leave them be.
        //
        // THR-1669 — one rule in both places: the board's outvote stands for the
        // length of the journey. A journey the full decision chose while this same
        // promise was already departing (and so already competing, and already
        // filtered to what fits the slack) is not turned back here; re-routing it
        // held the board's verdict for exactly one tick and sent one mortal on seed
        // 99 out and back 41 times. A journey begun before the regime turned — or
        // rewritten since by the reroute guard — carries no mark and is re-routed.
        //
        // THR-2068 — a compelled journey is the god's outvote: neither this re-route
        // nor GUARD 3 below turns it aside, or the paid steer lapses at arrival.
        const compelledJourneyHeld = !!movementState.targetEncounterId
          && actor.properties?.compelledJourneyTemplateId === movementState.targetEncounterId;
        if (appointmentCtx?.regime === 'departing') {
          const destHex = resolveLocationToHex(graph, movementState.destinationId);
          const outvoteStands = compelledJourneyHeld || (!!movementState.targetEncounterId
            && movementState.appointmentOutvoteSeedId === appointmentCtx.seed.seedId);
          const leaveBe = outvoteStands
            || (destHex ? hexDistance(destHex, appointmentCtx.slack.placeHex) === 0 : false);
          const fromId = getAgentLocationId(graph, agentId);
          if (!leaveBe && fromId
            && queueAppointmentJourney(graph, agentId, actor, fromId, appointmentCtx, state.tiles, state.tick)) {
            traceAppointmentRegime(graph, agentId, actor, appointmentCtx, state.tick, true);
            newEvents.push({
              id: `appointment_reroute_${agentId}_${state.tick}`,
              tick: state.tick,
              type: 'agent_movement',
              message: `${actor.name} turns back toward ${appointmentPlaceName(graph, appointmentCtx)}`,
              significance: 0.3,
            });
            continue;
          }
        }
        // THR-2291 — on the ambition pass's rhythm, a holder on the road after their
        // aimed person follows them if they have moved on. A compelled journey is the
        // god's outvote and is never turned aside here.
        if (!compelledJourneyHeld && state.tick % WANT_AIM_REROUTE_INTERVAL_TICKS === 0) {
          try {
            if (pursueAimedPerson(graph, agentId, actor, movementState, state.tick)) {
              if (runtime) touchWorld(runtime);
              continue;
            }
          } catch {
            // Fail-soft: the pursuit is a lean; the walk in progress goes on.
          }
        }

        // GUARD 1: Tick gating — only re-evaluate every DECISION_REEVALUATION_TICKS
        if (state.tick - (movementState.lastDecisionTick ?? 0) < DECISION_REEVALUATION_TICKS) {
          continue;
        }

        // GUARD 5: Target invalidation — check if current target encounter still exists
        const currentTargetId = movementState.targetEncounterId;
        // THR-1639: a target is valid if EITHER catalog knows it. The legacy-only
        // lookup read every unified-template goal (fa.*, veil.*, realm.*, mc.* …)
        // as vanished and cleared it mid-journey — 42 journeys in 200 ticks on
        // seed 99 lost their goal that way.
        const currentTargetValid = currentTargetId
          ? !!(getAnyEncounterById(currentTargetId) ?? getUnifiedTemplateById(currentTargetId))
          : true; // No target encounter → just traveling (drift), always "valid"

        if (currentTargetValid) {
          // Quick scan: does any encounter cache entry for a DIFFERENT location score
          // dramatically better? We don't run the full pipeline — just check the cache.
          const currentScore = movementState.motivationPull ?? 0;

          // Get agent location for distance calculation
          const agentLocId = getAgentLocationId(graph, agentId);

          if (agentLocId) {
            // Spatial pre-filter for reroute check
            const movingHex = resolveLocationToHex(graph, agentLocId);
            const awStart1 = profiling ? performance.now() : 0;
            const rerouteEntries = movingHex
              ? encounterCache.getEntriesNearHex(movingHex.col, movingHex.row, spatialQueryRange)
              : encounterCache.getAllEntries();
            if (profiling) awarenessMs += performance.now() - awStart1;
            let bestAltScore = 0;
            let bestAltLocationId: string | null = null;
            let bestAltTemplateId: string | undefined;
            let bestAltSublocationId: string | undefined;

            for (const entry of rerouteEntries) {
              if (entry.locationId === movementState.destinationId) continue; // Skip current destination
              // Simple heuristic: questPriority as rough score proxy
              const entryScore = entry.questPriority ?? 1.0;
              if (entryScore > bestAltScore) {
                bestAltScore = entryScore;
                bestAltLocationId = entry.locationId;
                bestAltTemplateId = entry.templateId;
                bestAltSublocationId = entry.sublocationId ?? undefined;
              }
            }

            // GUARD 3: Reroute threshold — alternative must be dramatically better
            if (!compelledJourneyHeld && bestAltScore >= currentScore * REROUTE_SCORE_MULTIPLIER && bestAltLocationId) {
              // GUARD 4: Only allow queue_movement (moving agents can't start local/remote)
              // Pathfind from the NEXT graph node (movementQueue[0]), not agentLocId.
              // agentLocId is the located_at edge which is stale mid-road — using it
              // would teleport the agent back to their origin.
              const rerouteFromId = movementState.movementQueue[0] ?? agentLocId;
              const graphPath = findShortestPath(graph, agentId, rerouteFromId, bestAltLocationId);
              if (graphPath) {
                // Reroute: emit trace, create new movement state
                const oldDestId = movementState.destinationId;
                const currentHexPos = movementState.currentHexPosition ?? { col: 0, row: 0 };

                emitTrace({
                  category: 'agent_reroute',
                  tick: state.tick,
                  agentId,
                  agentName: actor.name,
                  oldDestinationId: oldDestId,
                  newDestinationId: bestAltLocationId,
                  currentHexPosition: currentHexPos,
                  reason: 'better_encounter',
                  oldScore: currentScore,
                  newScore: bestAltScore,
                  summary: `${actor.name} reroutes from ${graph.getNode(oldDestId)?.name ?? '?'} to ${graph.getNode(bestAltLocationId)?.name ?? '?'}`,
                } as AgentRerouteTrace & { agentName: string; summary: string });

                // Timeline: REROUTE event
                appendEvent(agentId, {
                  phase: 'REROUTE',
                  tick: state.tick,
                  oldTarget: graph.getNode(oldDestId)?.name ?? oldDestId,
                  newTarget: graph.getNode(bestAltLocationId)?.name ?? bestAltLocationId,
                  reason: 'better_encounter',
                });

                // Build new movement state preserving current road hex progress.
                // The agent stays at their current hex position and continues walking
                // their current road segment — only the downstream queue changes.
                const newMovState: MovementState = {
                  destinationId: bestAltLocationId,
                  movementQueue: [rerouteFromId, ...graphPath.path],
                  ticksAccumulated: movementState.ticksAccumulated,
                  currentEdgeCost: movementState.currentEdgeCost,
                  lastDecisionTick: state.tick,
                  movementHistory: movementState.movementHistory,
                  motivationPull: bestAltScore,
                  // THR-1639: the reroute was to an encounter — keep it as the goal,
                  // so arrival (lair check, sublocation entry) and the next re-check
                  // know what the mortal came for. GUARD 5 treats a vanished id as drift.
                  targetEncounterId: bestAltTemplateId,
                  targetSublocationId: bestAltSublocationId,
                  // Preserve current road traversal state — agent keeps walking
                  currentHexPosition: movementState.currentHexPosition,
                  roadHexQueue: movementState.roadHexQueue,
                  roadHexCost: movementState.roadHexCost,
                  currentRoadType: movementState.currentRoadType,
                  // Merge road segments: current + new path segments
                  roadSegments: [
                    ...(movementState.roadSegments ?? []),
                    ...(graphPath.roadSegments ?? []).map(s => ({
                      fromId: s.fromId,
                      toId: s.toId,
                      roadType: s.roadType,
                      hexPath: s.hexPath.map(h => ({ col: h.col, row: h.row })),
                      discountedCost: s.discountedCost,
                    })),
                  ],
                };

                graph.updateNode(agentId, {
                  properties: { ...actor.properties, movementState: newMovState },
                });
                continue;
              }
            }
          }
        } else {
          // Target invalid — reroute unconditionally to any available destination
          const agentLocId = getAgentLocationId(graph, agentId);

          if (agentLocId) {
            const currentHexPos = movementState.currentHexPosition ?? { col: 0, row: 0 };

            emitTrace({
              category: 'agent_reroute',
              tick: state.tick,
              agentId,
              agentName: actor.name,
              oldDestinationId: movementState.destinationId,
              newDestinationId: agentLocId, // Will idle at current location
              currentHexPosition: currentHexPos,
              reason: 'target_invalid',
              oldScore: movementState.motivationPull ?? 0,
              newScore: 0,
              summary: `${actor.name} abandons invalid target, will idle on arrival`,
            } as AgentRerouteTrace & { agentName: string; summary: string });

            // Timeline: REROUTE (target invalid)
            appendEvent(agentId, {
              phase: 'REROUTE',
              tick: state.tick,
              oldTarget: graph.getNode(movementState.destinationId)?.name ?? movementState.destinationId,
              newTarget: graph.getNode(agentLocId)?.name ?? agentLocId,
              reason: 'target_invalid',
            });

            // Clear target encounter — agent will pick a new one on arrival
            const updatedState: MovementState = {
              ...movementState,
              targetEncounterId: undefined,
              targetSublocationId: undefined,
              lastDecisionTick: state.tick,
            };
            graph.updateNode(agentId, {
              properties: { ...actor.properties, movementState: updatedState },
            });
          }
        }

        // Update lastDecisionTick to prevent re-evaluation next tick
        const updatedMs: MovementState = {
          ...movementState,
          lastDecisionTick: state.tick,
        };
        graph.updateNode(agentId, {
          properties: { ...actor.properties, movementState: updatedMs },
        });
        continue;
      }

      // THR-2291 — a finished aim journey records its arrival (the set-out cooldown
      // runs from it); a memo whose want has ended is cleared.
      try {
        settleAimJourneyMemo(graph, agentId, state.tick, actor);
      } catch {
        // Fail-soft: a memo left as it was only delays the next set-out.
      }

      // Get agent location — check located_at outgoing, then contains outgoing
      // (worldSeed uses contains: source=agent, target=location — legacy fallback)
      let locationId = getAgentLocationId(graph, agentId);
      if (!locationId) {
        const outContains = graph.getOutgoingEdges(agentId, 'contains');
        if (outContains.length > 0) locationId = outContains[0].target;
      }

      if (!locationId) continue;

      const originLocationSubtype = getDecisionLocationSubtype(graph, locationId);
      const threadContext = getThreadContext(graph, state.ascendantId, agentId);

      // Generate social encounter candidates (agent-to-agent)
      const socialEntries = generateSocialCandidates(
        graph,
        agentId,
        locationId,
        distanceMatrix,
        state.tick,
        blessedHearthIds,
      );

      // Generate faction quest candidates (TB-060)
      const factionEntries = generateFactionQuestCandidates(
        graph,
        agentId,
        locationId,
        state.tick,
        holdReader,
      );

      // Generate faction lifecycle candidates: join & promotion (TB-061)
      const lifecycleEntries = generateFactionLifecycleCandidates(
        graph,
        agentId,
        locationId,
      );

      // Spatial pre-filter: only fetch cache entries near the agent's hex
      const agentHex = resolveLocationToHex(graph, locationId);
      const awStart2 = profiling ? performance.now() : 0;
      const nearbyEntries = agentHex
        ? encounterCache.getEntriesNearHex(agentHex.col, agentHex.row, spatialQueryRange)
        : encounterCache.getAllEntries();
      if (profiling) awarenessMs += performance.now() - awStart2;

      // Merge static cache entries with dynamic social + faction + lifecycle entries
      const dynamicEntries = [...socialEntries, ...factionEntries, ...lifecycleEntries];
      const unflaggedEntries = dynamicEntries.length > 0
        ? [...nearbyEntries, ...dynamicEntries]
        : nearbyEntries;

      // THR-1639: a finished journey that still names its encounter flags that
      // entry (on a copy — cache entries are shared) so the cap stage keeps a slot
      // for it. Prefer the entry at the journey's destination; one entry only.
      const arrivedState = (graph.getNode(agentId)?.properties?.movementState ?? actor.properties?.movementState) as MovementState | undefined;
      const journeyGoalId = arrivedState?.targetEncounterId && (arrivedState.movementQueue?.length ?? 0) === 0
        ? arrivedState.targetEncounterId
        : undefined;
      // THR-1674: the goal is the encounter *here* — at the journey's destination or
      // on the hex the mortal arrived on (awareness is hex-granular). A copy of the
      // same template elsewhere is a different encounter: committing to it sent The
      // First straight back to the town it had just left, recorded as `kept`.
      const isGoalHere = (entry: { templateId: string; locationId: string }): boolean => {
        if (entry.templateId !== journeyGoalId) return false;
        if (entry.locationId === arrivedState?.destinationId) return true;
        if (!agentHex) return false;
        const entryHex = resolveLocationToHex(graph, entry.locationId);
        return !!entryHex && entryHex.col === agentHex.col && entryHex.row === agentHex.row;
      };
      let mergedEntries = unflaggedEntries;
      if (journeyGoalId) {
        let goalIndex = -1;
        for (let i = 0; i < unflaggedEntries.length; i++) {
          const e = unflaggedEntries[i];
          if (!isGoalHere(e)) continue;
          if (goalIndex < 0) goalIndex = i;
          if (e.locationId === arrivedState?.destinationId) { goalIndex = i; break; }
        }
        if (goalIndex >= 0) {
          const flagged = unflaggedEntries.slice();
          flagged[goalIndex] = { ...unflaggedEntries[goalIndex], journeyGoal: true };
          mergedEntries = flagged;
        }
      }

      // THR-1781: a held compulsion flags its target the same way (on a copy), so the
      // story breath and the cap keep it for the decision that spends the steer.
      // Prefer the paid instance; else any instance of the template in reach.
      const compelledId = actor.properties?.compulsionTargetTemplateId as string | undefined;
      if (compelledId) {
        const compelledLoc = actor.properties?.compulsionTargetLocationId as string | undefined;
        let idx = -1;
        for (let i = 0; i < mergedEntries.length; i++) {
          const e = mergedEntries[i];
          if (e.templateId !== compelledId) continue;
          if (idx < 0) idx = i;
          if (e.locationId === compelledLoc) { idx = i; break; }
        }
        if (idx >= 0) {
          const flagged = mergedEntries.slice();
          flagged[idx] = { ...mergedEntries[idx], compelledTarget: true };
          mergedEntries = flagged;
        }
      }

      // THR-2188: a held Crossroads encounter lean (either direction) flags its road
      // the same way, so the cap (Phase 1e-ter) keeps it for the decision the lean
      // resolves at. Read through `readCrossroadsLean`: a malformed lean flags nothing.
      // NOT kept through the story breath (Law 9) — a lean the breath hides waits.
      const leanForCap = CROSSROADS_ENABLED && actor.properties?.crossroadsLean !== undefined
        ? readCrossroadsLean(actor.properties.crossroadsLean)
        : null;
      if (leanForCap && leanForCap.family === 'encounter') {
        let idx = -1;
        for (let i = 0; i < mergedEntries.length; i++) {
          const e = mergedEntries[i];
          if (e.templateId !== leanForCap.templateId) continue;
          if (idx < 0) idx = i;
          if (e.locationId === leanForCap.targetId) { idx = i; break; }
        }
        if (idx >= 0) {
          const flagged = mergedEntries.slice();
          flagged[idx] = { ...mergedEntries[idx], leanedRoad: true };
          mergedEntries = flagged;
        }
      }

      // THR-2291: a scene with the person a fresh want is aimed at flags itself the
      // same way (on a copy), so the cap (Phase 1e-quater) keeps it for the scorer.
      const aimForCap = (() => {
        try { return readWantAimCached(runtime, graph, agentId, state.tick); } catch { return null; }
      })();
      if (aimForCap?.person) {
        // Only a scene the aim would pull (one of the want's own Reaches): a scene with
        // the person that the want does not lean toward competes for the cap as before.
        const pulls = (e: EncounterCacheEntry): boolean => wantAimPullFor(aimForCap, e) > 1;
        if (mergedEntries.some(pulls)) {
          mergedEntries = mergedEntries.map(e => (pulls(e) ? { ...e, aimedPerson: true } : e));
        }
      }

      // Run filter pipeline (hex-distance awareness with edge hex bonus)
      const filterResult = runFilterPipeline(
        mergedEntries,
        agentId,
        locationId,
        graph,
        state.tick,
        mapCols,
        mapRows,
        runtime,
        holdReader,
      );
      const rawCandidates = filterResult.candidates;

      // Emit filter pipeline trace
      emitTrace(filterResult.trace as TraceEntry);

      // C.1: Max completions retirement — permanently exclude templates the agent has exhausted.
      // THR-1804: runs before the cooldown pass (the two filters commute) so the First's
      // repeat-floor fallback judges the pool the agent can actually draw from.
      const familiarityRecord = (actor.properties?.familiarityRecord as FamiliarityRecord | undefined) ?? { attemptCount: {} };
      const unretiredCandidates = rawCandidates.filter(c => {
        const completions = familiarityRecord.attemptCount[c.templateId] ?? 0;
        return completions < MAX_COMPLETIONS_PER_TEMPLATE;
      });
      // THR-1218 E3 — a paused mortal tells one story at most PAUSED_STORY_MAX_TELLINGS
      // times while another is within reach. After retirement, before cooldown, so the
      // repeat floor's fallback judges the pool she can actually draw from.
      const cappedCandidates = applyStoryTellingsCap(
        graph,
        agentId,
        state.tick,
        unretiredCandidates,
        familiarityRecord.attemptCount,
      );

      // Filter out encounters on cooldown (abandoned/completed recently)
      // Pool size for dynamic cooldown = raw candidates after filter pipeline
      let candidates = filterByCooldown(
        cappedCandidates,
        agentId,
        state.encounterProgress,
        state.unifiedActions,
        state.tick,
        rawCandidates.length,
        state.chapterArchive,
        // THR-1804 — a paused mortal does not restart a chapter minutes after it ends.
        // THR-1218 D4: every paused mortal, and the bonded First in either mode.
        isPausedThreadActor(graph, agentId) || isBondedFirstActor(graph, agentId) ? PAUSED_STORY_REPEAT_FLOOR_TICKS : 0,
      );

      // THR-1959 (THR-1218 D6 / E5) — the restless road. A paused mortal six days
      // without a story, with no story among the candidates she can actually draw,
      // sets out for the nearest place that holds one. Runs on the real candidate
      // list (after the tellings cap and cooldown), so "no story in reach" is the
      // decision's own verdict. A mortal with an appointment keeps it (THR-1479).
      const roadDrought = appointmentCtx ? null : restlessRoadDue(graph, agentId, state.tick);
      // A story she would refuse (forecast under the engagement window's refuse
      // edge, fit 0 in scoring) is not a story she can draw — at home or there.
      // Same reader scoreAndSelect builds below (no effect states), so the verdict
      // matches the forecast the board will use. Built only when a road is checked.
      let roadStanding: ReturnType<typeof createStandingModifierReader> | null = null;
      const engages = (e: EncounterCacheEntry): boolean => {
        roadStanding ??= createStandingModifierReader(graph, agentId);
        if (heldStoryTooHard(graph, agentId, e, roadStanding)) return false;
        return computeEngagementFit(
          forecastEncounterExpectedUtility(e, agentId, graph, undefined, roadStanding).engagementForecast,
          0, 0,
        ).fit > 0;
      };
      // The stories at a far place she could draw standing there — shared by both roads.
      const mayStillDraw = (storyEntries: EncounterCacheEntry[], placeId: string): EncounterCacheEntry[] => {
        // Her own checks first (retirement, the tellings cap, cooldown), so the
        // pipeline's candidate cap below never cuts the stories she can still tell.
        // The tellings cap binds a paused mortal only (as applyStoryTellingsCap).
        const relaxed = !isPausedThreadActor(graph, agentId) || isTellingsCapRelaxed(graph, agentId, state.tick);
        const open = storyEntries.filter(e => {
          const told = familiarityRecord.attemptCount[e.templateId] ?? 0;
          return told < MAX_COMPLETIONS_PER_TEMPLATE && (relaxed || told < PAUSED_STORY_MAX_TELLINGS);
        });
        // The floor without filterByCooldown's fail-soft drop: this list holds
        // stories only, so an empty floored list means every story here is one
        // the floor would hold back on arrival too — not a reason to lift it.
        const cooled = applyCooldowns(
          open, agentId, state.encounterProgress, state.unifiedActions, state.tick,
          rawCandidates.length, state.chapterArchive ?? [], PAUSED_STORY_REPEAT_FLOOR_TICKS,
        ).filter(engages);
        if (cooled.length === 0) return cooled;
        // Then the real pipeline, as if she stood there (no runtime: the eligibility
        // funnel counts her actual decisions only). A story her own pipeline already
        // rejected for a prerequisite or a gate is rejected here too.
        return runFilterPipeline(
          cooled, agentId, placeId, graph, state.tick, mapCols, mapRows, undefined, holdReader,
        ).candidates;
      };
      let roadChecked = false;
      if (roadDrought !== null) {
        const homeStories = candidates.filter(c => !isRoutineTemplate(c.templateId) && engages(c)).map(c => c.templateId);
        if (homeStories.length > 0) {
          recordRestlessRoad(graph, agentId, state.tick, 'story_at_home');
          emitRestlessRoadTrace(state.tick, agentId, roadDrought, 'story_at_home', locationId, null, homeStories);
        } else {
          const dest = findRestlessRoadDestination(graph, locationId, encounterCache.getAllEntries(), mayStillDraw);
          const setOut = dest !== null
            && startTravelTo(graph, agentId, graph.getNode(agentId) ?? actor, locationId, dest.locationId, state.tiles, state.tick);
          const outcome = setOut ? 'set_out' : 'no_destination';
          recordRestlessRoad(graph, agentId, state.tick, outcome);
          emitRestlessRoadTrace(state.tick, agentId, roadDrought, outcome, locationId, setOut ? dest : null);
          if (setOut && dest) {
            // THR-1639: the journey names its story and records its pull on the axis
            // the moving path's re-route check scores alternatives on (questPriority),
            // so the road is not dropped at the first re-check, and the arrival flags
            // that story as her journey goal.
            const travellerNode = graph.getNode(agentId);
            const travelling = travellerNode?.properties?.movementState as MovementState | undefined;
            if (travellerNode && travelling) {
              graph.updateNode(agentId, {
                properties: {
                  ...travellerNode.properties,
                  movementState: {
                    ...travelling,
                    targetEncounterId: dest.targetEntry.templateId,
                    targetSublocationId: dest.targetEntry.sublocationId ?? undefined,
                    // THR-2036: on arrival this story takes the first decision outright.
                    restlessRoad: true,
                    ...(Number.isFinite(dest.targetEntry.questPriority) ? { motivationPull: dest.targetEntry.questPriority } : {}),
                  },
                },
              });
            }
            // Law 45: the line lands only once the move is set.
            newEvents.push(buildRestlessRoadEvent(graph, agentId, dest.locationId, state.tick));
            appendEvent(agentId, {
              phase: 'IDLE',
              tick: state.tick,
              reason: 'restless_road',
              idleAction: 'restless_road',
              driftTarget: graph.getNode(dest.locationId)?.name ?? dest.locationId,
            });
            if (runtime) touchWorld(runtime);
            continue;
          }
        }
        roadChecked = true; // checked this decision (any outcome): the path road waits for the next
      }

      // Combine doom identity + omen encounter biases (additive; each capped at ±IDENTITY_ENCOUNTER_BIAS_CAP)
      const identityBias = state.doomIdentityMatrix?.encounterPoolBias ?? {};
      const omenBias = state.omenState ? deriveOmenEncounterBias(state.omenState) : {};
      const emittedOmenBias = (state.emittedOmens && agentHex)
        ? deriveEmittedOmenEncounterBias(state.emittedOmens, agentHex.col, agentHex.row)
        : {};
      // The Compulsion (THR-886) — a per-agent urge joins here rather than in a second
      // reader, so the god's whisper and the world's weather are weighed together once.
      // It carries its own cap (COMPULSION_BIAS_CAP, applied at derive) because it is
      // aimed at one mortal and is meant to be felt more than ambient weather.
      const compulsionBias = derivePlantedCompulsionEncounterBias(
        state.plantedCompulsions,
        agentId,
        state.tick,
      );
      const combinedBias: Partial<Record<string, number>> = {};
      const allTypes = new Set([
        ...Object.keys(identityBias),
        ...Object.keys(omenBias),
        ...Object.keys(emittedOmenBias),
        ...Object.keys(compulsionBias),
      ]);
      for (const t of allTypes) {
        const id = Math.max(-IDENTITY_ENCOUNTER_BIAS_CAP, Math.min(IDENTITY_ENCOUNTER_BIAS_CAP, identityBias[t] ?? 0));
        const om = Math.max(-IDENTITY_ENCOUNTER_BIAS_CAP, Math.min(IDENTITY_ENCOUNTER_BIAS_CAP, omenBias[t] ?? 0));
        const eo = Math.max(-IDENTITY_ENCOUNTER_BIAS_CAP, Math.min(IDENTITY_ENCOUNTER_BIAS_CAP, emittedOmenBias[t] ?? 0));
        combinedBias[t] = id + om + eo + (compulsionBias[t] ?? 0);
      }

      // Score and select (hex-distance travel cost, no distance matrix)
      const agentHiddenMarks = (state.hiddenMarks ?? []).filter(m => m.targetAgentId === agentId);
      const agentIntelligence = (state.intelligenceRecords ?? []).filter(r => r.agentId === agentId);
      // THR-1582 — the window's setback shift reads the mortal's run of failed
      // engagements since its last success (trap 2 — the stuck spiral).
      const consecutiveFailures = countConsecutiveFailures(state.unifiedActions, agentId, isEncounterAction);
      // Build twenty-three — after the restless road (which reads her own stories in
      // reach), so waiting her turn never sends her walking away for a story.
      candidates = filterForWatchedStory(candidates, agentId, graph, storyOwner, state.tick);
      const decision = scoreAndSelect(
        candidates,
        agentId,
        locationId,
        graph,
        state.tick,
        state.worldSoul?.fundament,
        state.tiles,
        undefined,
        combinedBias,
        agentHiddenMarks,
        agentIntelligence,
        runtime,
        noveltyRecord,
        appointmentCtx,
        { consecutiveFailures },
      );

      // Emit scoring trace
      emitTrace(decision.trace as TraceEntry);

      // ── THR-1781: a paid whisper leans the decision ──────────────────
      // Whispers write `whisper_*` influences; until now nothing read them. The
      // pull rides on each matching candidate as `whisperPull` (the live board
      // multiplies it in) and scales `finalScore` for the legacy pick.
      // A whisper is held until this, the mortal's next full decision: its pull
      // runs from here, and one that waited past WHISPER_HOLD_MAX_TICKS lapses
      // with a toast rather than fading unseen. Entries are mutated in place (the
      // node's own array), so a later `...actor.properties` spread keeps them.
      try {
        const whisperInfluences = getDivineInfluences(graph, agentId);
        const held = anchorHeldWhispers(whisperInfluences, state.tick);
        if (runtime && (held.anchored > 0 || held.lapsed.length > 0)) touchWorld(runtime);
        for (const lapsed of held.lapsed) {
          const message = whisperLapseMessage(actor.name);
          emitTrace({
            category: 'divine_premonition',
            subtype: 'whisper_outcome',
            tick: state.tick,
            agentId,
            agentName: actor.name,
            behaviorTag: lapsed.behaviorTag ?? '',
            outcome: 'lapsed_expired',
            heldTicks: state.tick - lapsed.tickApplied,
            summary: message,
          });
          newEvents.push({
            id: `divine_whisper_lapse_${agentId}_${lapsed.id}`,
            tick: state.tick,
            type: 'divine_premonition',
            message,
            significance: 0.5,
            isInterventionBeat: true,
            actorId: agentId,
            notification: { channel: 'toast' },
          });
        }
        applyWhisperPull(decision, whisperInfluences, state.tick, IDLE_SCORE_THRESHOLD);
      } catch {
        // Fail-soft: the whisper is a lean, never a reason to drop the decision.
      }

      // ── THR-2068: The First's chosen path leans her chapters ──────────
      // A scene whose main Reach is one of the path's two carries `firstPathPull`
      // (×(1 + FIRST_PATH_PULL)) and a scaled `finalScore`, so the live board and the
      // God's Will ranking agree. The First only, and only after the bond.
      try {
        applyFirstPathPull(decision, getFirstPathFor(graph, state.ascendantId, agentId), IDLE_SCORE_THRESHOLD);
      } catch {
        // Fail-soft: the path is a lean, never a reason to drop the decision.
      }

      // ── THR-2291: a fresh want leans toward the one it is aimed at ──────
      // A scene whose other party is the aimed person carries `aimPull` (heat × how
      // well the scene suits the want) and a scaled `finalScore`; the live board
      // multiplies it in beside `whisperPull` and `firstPathPull`.
      let wantAim: WantAim | null = null;
      try {
        wantAim = readWantAimCached(runtime, graph, agentId, state.tick);
        applyWantAimPull(decision, wantAim, IDLE_SCORE_THRESHOLD);
      } catch {
        // Fail-soft: the aim is a lean, never a reason to drop the decision.
        wantAim = null;
      }

      // ── THR-2214: the path's road ─────────────────────────────────────
      // The First, with no scene on her shortlist that the path pulls and her path gone
      // quiet (no chapter yet since the bond, or FIRST_PATH_ROAD_DROUGHT_TICKS since her
      // latest fitting one started), sets out for the nearest place whose stories fit it:
      // the restless road's search, filtered to fitting entries. After the path's lean,
      // because `firstPathPull` lives on the scored shortlist (the census on THR-2200:
      // the lean only fails when no fitting scene is on it). The restless road was
      // checked first and shares the cooldown: one road per decision. The player's own
      // steer outranks it: an arriving journey, a held whisper, a held paid Compulsion or a
      // held Crossroads lean keeps her here.
      const playerSteers = !!journeyGoalId
        || actor.properties?.crossroadsLean !== undefined
        // A held paid Compulsion (target or compelled journey) resolves below; the road must not spend it.
        || actor.properties?.compulsionTargetTemplateId !== undefined
        || actor.properties?.compelledJourneyTemplateId !== undefined
        || decision.rankedCandidates.some(c => (c.whisperPull ?? 1) > 1);
      const pathRoad = appointmentCtx || roadChecked || playerSteers ? null : (() => {
        let sceneIndex: Map<string, EncounterCacheEntry> | null = null;
        const sceneOf = (templateId: string): EncounterCacheEntry | undefined => {
          if (!sceneIndex) {
            sceneIndex = new Map();
            for (const e of encounterCache.getAllEntries()) if (!sceneIndex.has(e.templateId)) sceneIndex.set(e.templateId, e);
          }
          return sceneIndex.get(templateId);
        };
        return firstPathRoadDue(
          graph, state.ascendantId, agentId, state.tick,
          decision.topCandidates,
          () => firstPathChapters(graph, state.ascendantId, agentId, state.chapterArchive, state.unifiedActions),
          sceneOf,
        );
      })();
      if (pathRoad) {
        const dest = findRestlessRoadDestination(
          graph, locationId, encounterCache.getAllEntries(),
          (entries, placeId) => mayStillDraw(fittingEntries(pathRoad.path, entries), placeId),
        );
        const setOut = dest !== null
          && startTravelTo(graph, agentId, graph.getNode(agentId) ?? actor, locationId, dest.locationId, state.tiles, state.tick);
        const outcome = setOut ? 'set_out' : 'no_destination';
        recordFirstPathRoad(graph, state.ascendantId, agentId, state.tick, outcome);
        emitFirstPathRoadTrace(state.tick, agentId, pathRoad, outcome, locationId, setOut ? dest : null);
        if (setOut && dest) {
          // The journey names its story and carries the restless road's arrival
          // precedence (`restlessRoad` → the board's `restlessRoadGoal`), so the board
          // takes the target on arrival if it still clears BOARD_SCORE_FLOOR.
          const travellerNode = graph.getNode(agentId);
          const travelling = travellerNode?.properties?.movementState as MovementState | undefined;
          if (travellerNode && travelling) {
            graph.updateNode(agentId, {
              properties: {
                ...travellerNode.properties,
                movementState: {
                  ...travelling,
                  targetEncounterId: dest.targetEntry.templateId,
                  targetSublocationId: dest.targetEntry.sublocationId ?? undefined,
                  restlessRoad: true,
                  ...(Number.isFinite(dest.targetEntry.questPriority) ? { motivationPull: dest.targetEntry.questPriority } : {}),
                },
              },
            });
          }
          // Law 45: the line lands only once the move is set.
          newEvents.push(buildFirstPathRoadEvent(graph, agentId, dest.locationId, pathRoad.path, state.tick));
          appendEvent(agentId, {
            phase: 'IDLE',
            tick: state.tick,
            reason: 'first_path_road',
            idleAction: 'first_path_road',
            driftTarget: graph.getNode(dest.locationId)?.name ?? dest.locationId,
          });
          if (runtime) touchWorld(runtime);
          continue;
        }
      }

      // ── THR-1639: a journey keeps its goal on arrival ─────────────────
      // A finished journey (empty queue) that still names the encounter it was
      // walking to gets one committed decision: that encounter scores
      // ARRIVAL_GOAL_COMMITMENT_MULTIPLIER × its board score, and the goal is then
      // consumed so the bias never outlives the arrival. Ineligible on arrival →
      // the goal is dropped and the board decides as before (fail-soft).
      //
      // THR-1668: in `'live'` the unified board below makes the decision, and it
      // scores encounters from `valuePerTick`, never `finalScore` — so the commit
      // here only moves the legacy pick. The board gets the goal as `arrivalGoal`
      // and applies the same multiplier where it decides. It sees only
      // `topCandidates` (the scorer's top five), so a goal ranked below that is
      // appended — otherwise the commitment could never reach it.
      let arrivalGoal: 'kept' | 'dropped' | undefined;
      let boardArrivalGoal: { templateId: string; locationId?: string } | undefined;
      if (journeyGoalId && arrivedState) {
        const goalId = journeyGoalId;
        // THR-1674: one instance only — the goal here, preferring the destination's.
        // No instance here → the goal is gone: dropped, and copies elsewhere compete
        // on their own scores like anything else on the board.
        const goalCandidate = decision.rankedCandidates.find(
          c => c.entry.templateId === goalId && c.entry.locationId === arrivedState.destinationId,
        ) ?? decision.rankedCandidates.find(c => isGoalHere(c.entry));
        const isCommitted = (c: ScoredCandidate): boolean => !!goalCandidate
          && c.entry.templateId === goalId && c.entry.locationId === goalCandidate.entry.locationId;
        const commit = (list: ScoredCandidate[]): ScoredCandidate[] => list
          .map(c => (isCommitted(c) ? { ...c, finalScore: c.finalScore * ARRIVAL_GOAL_COMMITMENT_MULTIPLIER } : c))
          .sort((a, b) => b.finalScore - a.finalScore);
        const goalOnBoard = !!goalCandidate;
        if (goalCandidate) {
          decision.rankedCandidates = commit(decision.rankedCandidates);
          decision.topCandidates = commit(decision.topCandidates);
          const top = decision.rankedCandidates[0] ?? null;
          if (top && top.finalScore >= IDLE_SCORE_THRESHOLD) decision.selected = top;
          if (!decision.topCandidates.some(isCommitted)) {
            const committed = decision.rankedCandidates.find(isCommitted);
            if (committed) decision.topCandidates = [...decision.topCandidates, committed];
          }
          boardArrivalGoal = {
            templateId: goalId,
            locationId: goalCandidate.entry.locationId,
            ...(arrivedState.restlessRoad ? { restlessRoad: true } : {}),
          };
        }
        arrivalGoal = goalOnBoard ? 'kept' : 'dropped';
        // THR-1930: the DECIDE timeline event carries this verdict only when an
        // encounter is selected; this trace carries it on every exit (undertaking,
        // appointment, idle), so a goal cut on arrival is visible however it ends.
        emitTrace({
          category: 'movement',
          tick: state.tick,
          agentId,
          agentName: actor.name,
          event: 'arrival_goal',
          arrivalGoal,
          ...(!goalOnBoard && filterResult.journeyGoalCutBy
            ? { arrivalGoalCutBy: filterResult.journeyGoalCutBy }
            : {}),
          encounterId: goalId,
          destinationId: arrivedState.destinationId,
          summary: `${actor.name} arrives for ${goalId}: goal ${arrivalGoal}`,
        });
        // Consumed in place: later writes in this iteration spread the actor's
        // properties snapshot, which shares this movementState object.
        arrivedState.targetEncounterId = undefined;
        arrivedState.restlessRoad = undefined;
      }

      // ── THR-1479: the regime — discount, drop, and the journey ─────────
      // Runs *before* the board, never inside `scoreUnifiedBoard` (THR-1448 is
      // adding a desire term there; two editors on one function is the mutex this
      // avoids). Leaning: a candidate that would outlast the slack is discounted.
      // Departing: it is dropped, and a journey to the place competes with what is
      // left — if the board still outvotes the promise, that is traced, never
      // forced. A running undertaking is never abandoned here: its checkpoints
      // already defer on absence, and that deferral is the price of the walk.
      // THR-1686 — Waiting: the mortal is at the place. A candidate off its own hex
      // that would outlast the time left is dropped; local work, and a far trip it
      // can be back from, stay open. The strategic work budget is not applied.
      // Leaning's discount also rides on the candidate as `appointmentDiscount`,
      // because the live board never reads `finalScore`.
      let appointmentJourneyQueued = false;
      let appointmentWorkBudget: number | null = null;
      if (appointmentCtx && (appointmentCtx.regime === 'leaning' || appointmentCtx.regime === 'departing'
        || (appointmentCtx.regime === 'waiting' && APPOINTMENT_WAITING_HOLD_ENABLED))) {
        const { slack, appointment, regime } = appointmentCtx;
        // Leaning: hex distances stand in for travel ticks, the same proxy the scorer's
        // own travel cost uses. THR-1736 — departing prices both legs at the mortal's
        // own road rate (the slack's priced path over its hexes), so local work it
        // cannot fit before setting out is dropped, not started.
        const budget = appointment.dueTick - state.tick;
        const hereHex = resolveLocationToHex(graph, locationId);
        const ticksPerHex = regime === 'departing' && APPOINTMENT_DEPARTING_PRICED_TRAVEL
          ? appointmentTicksPerHex(slack.travelTicks, hereHex ? hexDistance(hereHex, slack.placeHex) : 0)
          : 1;
        const overruns = (c: ScoredCandidate): boolean => {
          const entryHex = resolveLocationToHex(graph, c.entry.locationId);
          const onward = entryHex ? hexDistance(entryHex, slack.placeHex) : Infinity;
          // THR-1737 — departing prices the work at its longest roll; leaning keeps the minimum.
          const workTicks = regime === 'departing' ? departingWorkTicks(c.entry) : c.entry.totalTickCost;
          return departingTripOverruns(workTicks, c.hexDistanceToEntry, onward, ticksPerHex, budget);
        };
        // THR-1686 — waiting prices the trip there and back at the hex-priced rate.
        const waitingOverruns = (c: ScoredCandidate): boolean =>
          waitingTripOverruns(c.entry.totalTickCost, c.hexDistanceToEntry, budget);
        const rerank = (list: ScoredCandidate[]): ScoredCandidate[] =>
          rerankForAppointmentRegime(list, regime, regime === 'waiting' ? waitingOverruns : overruns);
        const hadSelection = decision.selected !== null;
        decision.rankedCandidates = rerank(decision.rankedCandidates);
        // THR-1686 — the live board reads `topCandidates` alone, which the scorer cut
        // at its top five. For `waiting`, re-cut it from the reranked full list, so a
        // local encounter ranked sixth survives a filter that emptied the five (local
        // work stays, whatever it costs); an entry appended above (the arrival goal) is
        // kept when the re-cut does not already hold it. `leaning` and `departing` keep
        // the scorer's five, reranked in place: when this was measured their `overruns`
        // priced a hex at one tick (departing uses the road rate since THR-1736), so
        // widening their board let in trips that only looked as if they fit —
        // measured over twelve seeds, re-cutting leaning too took kept visits 16 → 15
        // and delves 3 → 2, and re-cutting departing raised missed appointments 18 → 22.
        if (regime !== 'waiting') {
          decision.topCandidates = rerank(decision.topCandidates);
        } else {
          const topSize = decision.topCandidates.length;
          const reTop = decision.rankedCandidates.slice(0, topSize);
          for (const c of rerank(decision.topCandidates)) {
            if (!reTop.some(t => t.entry === c.entry)) reTop.push(c);
          }
          decision.topCandidates = reTop;
        }
        decision.selected = hadSelection ? (decision.rankedCandidates[0] ?? null) : null;
        if (regime === 'departing') {
          appointmentWorkBudget = budget;
          const journeyScore = scoreMovementCandidate(APPOINTMENT_JOURNEY_PULL, slack.travelTicks);
          const bestRemaining = decision.rankedCandidates[0]?.finalScore ?? -Infinity;
          // THR-2068 — a compelled scene waiting here is taken first (the arrival block
          // below); the promise's journey sets out at the next decision instead.
          const heldSteerId = actor.properties?.compelledJourneyTemplateId as string | undefined;
          const compelledSceneHere = !!heldSteerId && boardArrivalGoal?.templateId === heldSteerId;
          if (!compelledSceneHere && journeyScore > bestRemaining
            && queueAppointmentJourney(graph, agentId, actor, locationId, appointmentCtx, state.tiles, state.tick)) {
            appointmentJourneyQueued = true;
          }
        }
      }
      if (appointmentCtx) {
        traceAppointmentRegime(graph, agentId, actor, appointmentCtx, state.tick, appointmentJourneyQueued);
      }
      if (appointmentJourneyQueued && appointmentCtx) {
        newEvents.push({
          id: `appointment_journey_${agentId}_${state.tick}`,
          tick: state.tick,
          type: 'agent_movement',
          message: `${actor.name} sets out to keep a promise at ${appointmentPlaceName(graph, appointmentCtx)}`,
          significance: 0.35,
        });
        continue;
      }

      // ── Strategic Candidate Integration ─────────────────────────────
      // When enabled, generate strategic candidates from active ambitions
      // and compare them with the encounter board. If the best strategic
      // candidate beats the best encounter candidate, override the selection.
      let decisionFamily: DecisionFamily = decision.selected ? 'encounter' : 'idle';
      let strategicWinner: ReturnType<typeof scoreStrategicCandidates>[number] | null = null;
      // Hoisted out of the try below so the shadow board can read the same ranked
      // candidates the legacy contest just compared, rather than regenerating them
      // (which would double the generation cost and could disagree on rng draws).
      let scoredStrategic: ReturnType<typeof scoreStrategicCandidates> = [];

      if (ENABLE_STRATEGIC_ACTIONS) {
        try {
          // Find active ambition template IDs via pursues edges
          const pursuesEdges = graph.getOutgoingEdges(agentId, 'pursues');
          const activeAmbitionTemplateIds: string[] = [];
          for (const edge of pursuesEdges) {
            const props = edge.properties as Record<string, unknown> | undefined;
            if (props?.status === 'active') {
              const ambitionNode = graph.getNode(edge.target);
              // THR-1285: same shape question as ambitionTick, same tripwire. Asking
              // the module rather than `properties.templateId` keeps "wrong vocabulary"
              // distinguishable from "corrupt template ambition" — silently dropping
              // both was what let the class stay invisible.
              const templateId = getAmbitionTemplateId(ambitionNode);
              if (templateId) {
                activeAmbitionTemplateIds.push(templateId);
              } else if (ambitionNode) {
                const kind = getAmbitionKind(ambitionNode);
                traceUnevaluableAmbition(
                  state.tick, agentId, actor.name || agentId, ambitionNode.id,
                  kind === AMBITION_KIND_FACTION ? 'faction_kind_ambition'
                    : kind === AMBITION_KIND_TEMPLATE ? 'missing_template_id'
                      : 'unclassifiable_ambition',
                );
              }
              // A missing target node is not traced — see the note in ambitionTick:
              // the graph API cannot produce a dangling `pursues` edge.
            }
          }

          if (activeAmbitionTemplateIds.length > 0) {
            const stratResult = generateStrategicCandidates(
              graph, agentId, activeAmbitionTemplateIds, accumulatedStrategicState, state.tick, rng,
            );
            const scored = scoreStrategicCandidates(
              stratResult.candidates, accumulatedStrategicState, state.tick, rng,
            );
            // THR-1479 — departing: no new work longer than the slack. Priced by the
            // template's own work ticks, the same figure the board turns into
            // checkpoints; a running undertaking is untouched by this filter.
            scoredStrategic = appointmentWorkBudget === null
              ? scored
              : scored.filter(c =>
                  (strategicTemplateFor(c.templateId)?.projectDuration ?? DEFAULT_UNDERTAKING_WORK_TICKS)
                    <= appointmentWorkBudget!,
                );

            // The strategic-vs-encounter contest (THR-1292 §4's contest B) stood
            // here until THR-1349 slice 3: `bestStrategicScore > bestEncounterScore`,
            // comparing a score clamped into `[0.08, 0.851]` by
            // `STRATEGIC_ENCOUNTER_SCORE_BRIDGE` against an unbounded encounter score.
            // It chose an undertaking on 42–46% of spotlight decisions and let one
            // mortal stack eight to eleven of them, because the clamp put most
            // undertakings above most encounters. The board below is the one
            // selector now; this block only generates, scores and traces the family.

            // Emit strategic candidate board trace
            emitTrace({
              category: 'strategic_candidate_board',
              tick: state.tick,
              agentId,
              ambitionIds: activeAmbitionTemplateIds,
              candidatesGenerated: stratResult.candidates.length,
              candidatesRejected: stratResult.rejections.length,
              topCandidateIds: scored.slice(0, 3).map(c => c.candidateId),
              chosenCandidateId: null, // Updated below if strategic wins
              featureEnabled: true,
              // THR-1297 §2: the count alone made every generation gate invisible.
              // Capped detail, exact count — the `BindingDecisionTrace.rows` idiom.
              refusals: stratResult.rejections
                .slice(0, STRATEGIC_BOARD_TRACE_REFUSAL_CAP)
                .map(r => ({ templateId: r.templateId, reason: r.reason })),
              summary: `Strategic board: ${stratResult.candidates.length} generated, ${stratResult.rejections.length} rejected, top=${scored[0]?.finalScore.toFixed(3) ?? 'none'}`,
            } as StrategicCandidateBoardTrace & { summary: string });
            // THR-1388 — the covet rivalry: the refusals already in hand feed the counter;
            // at the threshold the world writes the quarrel the motive gate was asking for.
            recordCovetRefusals(graph, agentId, stratResult.rejections, activeAmbitionTemplateIds, state.tick, state.ascendantId);
          }
        } catch {
          // Fail-soft: strategic generation failure → fall through to encounter path
        }
      }

      // ── The one prioritization board (THR-1292 §4; live since THR-1301) ─────
      //
      // In `'live'` this **is** the decision: it ranks both families in one
      // currency and its winner becomes `decisionFamily`, the strategic winner and
      // the selected encounter alike. In `'shadow'` it changes nothing and only
      // records — the mode is kept rather than deleted because the shadow channel
      // is how the cutover envelope is re-measured whenever the scorers are
      // retuned, and the census script re-runs the same comparison.
      //
      // `agreement` compares the winning *family* against what legacy would have
      // said, read here rather than at the balance-event sites below because this
      // is the point where scoring has finished and nothing downstream can still
      // move a decision between families — compulsion redirects *which* encounter,
      // never whether one happens.
      let shadowFields: Pick<
        BalanceEvent, 'shadowWinnerFamily' | 'shadowWinnerId' | 'shadowAgreement'
      > = {};

      // ── THR-1926: a held Crossroads lean, before the board ──────────────
      // Read the god's held lean, check its hold, and make sure an encounter target
      // can reach the board (the Compulsion's pull, shared via `findHeldEncounter`):
      // without it a lean toward the third road dies whenever the scorer's five shift.
      let preparedLean: PreparedLean | null = null;
      if (CROSSROADS_ENABLED && actor.properties?.crossroadsLean !== undefined) {
        try {
          preparedLean = prepareCrossroadsLean(actor.properties.crossroadsLean, decision, scoredStrategic, state.tick);
          if (preparedLean.pulledUp) decision.topCandidates = [...decision.topCandidates, preparedLean.pulledUp];
        } catch {
          // Fail-soft: the decision proceeds unleaned; the lean is cleared below with a trace.
          preparedLean = { held: null, malformed: true, expired: false, effective: null, pulledUp: null };
        }
      }
      // The board this decision was made on, for the lean's resolution and the snapshot.
      let crossroadsBoard: { entries: readonly BoardEntry[]; winner: BoardEntry | null } | null = null;

      if (UNIFIED_DECISION_BOARD_MODE !== 'off') {
        try {
          const board = scoreUnifiedBoard({
            graph,
            agentId,
            tick: state.tick,
            encounterCandidates: decision.topCandidates,
            strategicCandidates: scoredStrategic,
            fundament: state.worldSoul?.fundament,
            holdStanding: holdReader.standingFor(agentId),
            consecutiveFailures,
            ...(boardArrivalGoal ? { arrivalGoal: boardArrivalGoal } : {}),
            // THR-1952 — paying work is derived from the outcome tables, memoized per session.
            paysActor: (templateId: string) => templatePaysActor(
              templateId, runtime?.meansPaysActorCache, getUnifiedTemplateById,
            ),
            ...(preparedLean?.effective ? { crossroadsLean: preparedLean.effective } : {}),
          });

          // An empty board is a real verdict, not a missing one: it is what the
          // live mode reads as idle. Recording it as `'idle'` keeps the idle share
          // the cutover gate reads honest — dropping the row would make the ceiling
          // trivially passable by a board that finds nothing to do.
          //
          // **A below-floor winner is the same verdict and must count the same
          // way.** This line read `board.winner?.family ?? 'idle'` and so counted
          // idle only when the board was *empty*, never when its winner failed the
          // floor — while the live branch below idles on both. The gate and the
          // behaviour therefore disagreed about what idle means, and the gate was
          // the blind one: at the mis-scaled `BOARD_SCORE_FLOOR = 0.08` the census
          // reported **idle 0.0%, PASS** on a seed where 2646 of 2882 decisions
          // (91.8%) actually idled. Every criterion passed on both seeds and the
          // world had stopped moving.
          //
          // So the floor is applied once, here, and both the telemetry and the
          // cutover read the same resolved winner. A gate that cannot observe the
          // failure mode it exists to catch is not a weak gate, it is a vacuous
          // one, and this was the shape of it.
          const boardWinner = board.winner && board.winner.score >= BOARD_SCORE_FLOOR
            ? board.winner
            : null;
          const boardFamily: DecisionFamily = boardWinner?.family ?? 'idle';
          crossroadsBoard = { entries: board.entries, winner: boardWinner };

          // With contest B gone (THR-1349 slice 3), the "legacy" side of the
          // comparison is the encounter scorer's own pick — `'encounter'` with its
          // selected template, or `'idle'` when `scoreAndSelect` declined. That is
          // the one legacy contest left, and `agreement` is now the drift between
          // it and the board: reported by the census, never gated.
          const legacyScore = decision.topCandidates.length > 0 ? decision.topCandidates[0].finalScore : 0;
          const legacyId = decision.selected?.entry.templateId ?? null;

          // Read *before* the live branch below mutates `decisionFamily`, which is
          // what keeps the encounter scorer's baseline a baseline rather than a
          // comparison of the board against itself.
          const agreement = boardFamily === decisionFamily;

          shadowFields = {
            shadowWinnerFamily: boardFamily,
            shadowWinnerId: board.winner?.id ?? null,
            shadowAgreement: agreement,
          };

          emitTrace({
            category: 'decision_board_comparison',
            tick: state.tick,
            agentId,
            mode: UNIFIED_DECISION_BOARD_MODE,
            legacyWinner: { family: decisionFamily, id: legacyId, score: legacyScore },
            // `advanceProbability` is spread conditionally rather than written as
            // `advanceProbability: e.advanceProbability`: an encounter entry has
            // none, and under `exactOptionalPropertyTypes` an explicit `undefined`
            // is not the same as an absent key. Absent is also the honest reading
            // — an encounter has no checkpoint to forecast, it does not have a
            // forecast of unknown value.
            boardTop: board.top.map(e => ({
              family: e.family,
              id: e.id,
              score: e.score,
              evt: e.evt,
              desireMultiplier: e.desireMultiplier,
              temperamentWeight: e.temperamentWeight,
              ...(e.advanceProbability !== undefined
                ? { advanceProbability: e.advanceProbability }
                : {}),
              ...(e.ambitionBoost !== undefined
                ? { ambitionBoost: e.ambitionBoost }
                : {}),
              ...(e.heldTownAffinity !== undefined
                ? { heldTownAffinity: e.heldTownAffinity }
                : {}),
              ...(e.forecastFit !== undefined ? { forecastFit: e.forecastFit } : {}),
              ...(e.forecastZone !== undefined ? { forecastZone: e.forecastZone } : {}),
              ...(e.arrivalCommitment !== undefined ? { arrivalCommitment: e.arrivalCommitment } : {}),
              ...(e.restlessRoadGoal ? { restlessRoadGoal: e.restlessRoadGoal } : {}),
              ...(e.aimedAtCulprit ? { aimedAtCulprit: e.aimedAtCulprit } : {}),
              ...(e.cappedBelowCulprit ? { cappedBelowCulprit: e.cappedBelowCulprit } : {}),
              ...(e.leadPull !== undefined ? { leadPull: e.leadPull } : {}),
              ...(e.appointmentDiscount !== undefined ? { appointmentDiscount: e.appointmentDiscount } : {}),
              ...(e.whisperPull !== undefined ? { whisperPull: e.whisperPull } : {}),
              ...(e.crossroadsLean !== undefined ? { crossroadsLean: e.crossroadsLean } : {}),
              ...(e.roleAffinityPull !== undefined ? { roleAffinityPull: e.roleAffinityPull } : {}),
              ...(e.firstPathPull !== undefined ? { firstPathPull: e.firstPathPull } : {}),
              ...(e.aimPull !== undefined ? { aimPull: e.aimPull } : {}),
              ...(e.contextPull !== undefined ? { contextPull: e.contextPull } : {}),
              ...(e.contextTerms !== undefined ? { contextTerms: e.contextTerms } : {}),
              ...(e.meansMultiplier !== undefined ? { meansMultiplier: e.meansMultiplier } : {}),
              ...(e.thievesGuildOffer !== undefined ? { thievesGuildOffer: e.thievesGuildOffer } : {}),
            })),
            ...(board.meansWant ? { meansWant: board.meansWant } : {}),
            agreement,
            boardFamily,
            encounterCandidates: decision.topCandidates.length,
            undertakingCandidates: scoredStrategic.length,
            summary: `Board (${UNIFIED_DECISION_BOARD_MODE}): legacy=${decisionFamily}, board=${boardFamily}${agreement ? '' : ' [DIVERGED]'}, top=${board.winner?.score.toFixed(3) ?? 'none'}`,
          });

          // ── The cutover branch (THR-1301; live since THR-1349 slice 3) ──
          //
          // Everything above is measurement and runs in both modes. Below is the
          // only place the board's ranking touches behaviour, and it does three
          // things the legacy contests did between them. It shipped inert under
          // `'shadow'` for a week and flipped once the census gates were re-derived
          // from the design rather than from the contest it replaces — the story is
          // on `UNIFIED_DECISION_BOARD_MODE`'s docblock.
          //
          // 1. **Idle is re-keyed to the board.** The legacy idle branch is
          //    encounter-only — a strategic winner `continue`s past it, so idle
          //    meant "no *encounter* worth doing" while an undertaking may have
          //    been available all along. Live idle is "the board is empty, or its
          //    best entry is below `BOARD_SCORE_FLOOR`" — one floor over both
          //    families, in EVT currency. (An earlier version of this note said
          //    that floor was pinned equal to `STRATEGIC_SCORE_FLOOR`; it never was
          //    — `1e-6` against `0.08` — and they gate different quantities. See
          //    `STRATEGIC_SCORE_FLOOR`'s docblock.)
          // 2. **The winner resolves by index, never by id.** `candidateIndex`
          //    exists for this line; see its contract note on `BoardEntry`.
          // 3. **The legacy encounter selection is overridden, not consulted.**
          //    `scoreAndSelect` applies its own threshold to pick `selected`, and
          //    in live mode that threshold is not the one that decides — the
          //    board's floor is. So a board-chosen encounter is selected even
          //    where legacy declined to, and a board that chooses an undertaking
          //    leaves `decision.selected` in place *deliberately*: the strategic
          //    execution path below fails soft onto it.
          if (UNIFIED_DECISION_BOARD_MODE === 'live') {
            if (!boardWinner) {
              decisionFamily = 'idle';
              strategicWinner = null;
              decision.selected = null;
            } else if (boardWinner.family === 'strategic_action') {
              const chosen = scoredStrategic[boardWinner.candidateIndex];
              if (chosen) {
                strategicWinner = chosen;
                decisionFamily = 'strategic_action';
              }
            } else {
              const chosen = decision.topCandidates[boardWinner.candidateIndex];
              if (chosen) {
                strategicWinner = null;
                decisionFamily = 'encounter';
                decision.selected = chosen;
              }
            }
          }

          // THR-1582 — the forecast window's verdict on this decision (NFP #2).
          // Built only while tracing is on: proficiency costs a capability walk per
          // encounter entry, which the untraced tick loop should not pay (NFP #7).
          if (isTracingEnabled()) {
            emitTrace(buildEngagementDecisionTrace(
              graph, agentId, state.tick, consecutiveFailures, board.top, decision.topCandidates,
              UNIFIED_DECISION_BOARD_MODE === 'live' ? boardWinner : board.winner,
            ));
          }
        } catch (err) {
          // Deliberately NOT the empty catch the legacy path above degrades
          // through. A shadow period that swallowed board throws would report
          // perfect agreement while having measured nothing at all, and the
          // cutover gate would then be evaluated against a board that never ran.
          // `shadowFields` stays empty, so this decision is absent from the
          // denominator rather than counted as agreement (NFP #2, NFP #4).
          emitTrace({
            category: 'decision_board_error',
            tick: state.tick,
            agentId,
            mode: UNIFIED_DECISION_BOARD_MODE,
            message: err instanceof Error ? err.message : String(err),
            summary: `Board scoring threw for ${actor.name}: ${err instanceof Error ? err.message : String(err)}`,
          });
        }
      }

      // THR-1578: the idle-rate gauge's denominator — one row per decision that got
      // this far. The numerator is counted where the mortal actually idles, below.
      if (runtime) recordBoardDecision(runtime.engagementLedger);

      // ── Compulsion Check ──────────────────────────────────────────
      // Before committing, check if this agent is eligible for a Compulsion
      // premonition. If so, emit the event to the queue. The agent's decision
      // will be influenced by compulsionTargetTemplateId if the player acts.
      // THR-2068: no new offer while a paid steer is still unresolved. A held steer
      // spent at this decision may need travel and become a compelled journey (set
      // below, after this offer is built); a second steer paid during that journey
      // would take the arrival decision and the first would lapse with a false
      // "beyond reach". One paid steer in flight at a time — the cooldown is not
      // stamped, so the next decision may offer.
      const heldTargetId = actor.properties?.compulsionTargetTemplateId as string | undefined;
      if (decision.selected && decision.topCandidates.length > 1 && !heldTargetId) {
        try {
          const compulsionActor = graph.getNode(agentId);
          // THR-1414: `window.__DEBUG.forcePremonition(agent, 'compulsion')` stamps a
          // one-shot flag so a reviewer can reach this surface without waiting for an
          // eligible court position and a cleared cooldown to coincide. Dev-only —
          // nothing in the simulation writes it.
          const compulsionForced = compulsionActor?.properties?.[FORCE_COMPULSION_FLAG] === true;
          if (
            compulsionActor
            // THR-1926: the forced pick stops being offered when the Crossroads row
            // ships (COMPULSION_PREMONITION_ENABLED, flipped by THR-1928). The debug
            // force still reaches it for review while it exists.
            && (compulsionForced
              || (COMPULSION_PREMONITION_ENABLED && isCompulsionEligible(graph, state.ascendantId, agentId)))
            && shouldEmitCompulsion(
              compulsionActor, state.tick, state.premonitionQueue ?? [], newPremonitions,
            )
          ) {
            // THR-1781: never offer the encounter the mortal is about to start. By
            // the time a held steer is spent that encounter is on cooldown, so paying
            // for it could only lapse — and it is not a steer at all. (A held steer
            // suppresses the offer outright, above.)
            // THR-2068: a compelled journey's scene counts too — the arrival block
            // below takes it this tick, after this offer is built.
            const heldJourneyId = actor.properties?.compelledJourneyTemplateId as string | undefined;
            const offerable = (c: ScoredCandidate): boolean =>
              c.entry.templateId !== decision.selected?.entry.templateId
              && c.entry.templateId !== heldJourneyId;
            // THR-2068: story only — the builder drops chores and fills from the
            // ranked list; below COMPULSION_MIN_STORY_OPTIONS it returns null and
            // the cooldown is not stamped.
            const compulsionEvent = buildCompulsionEvent(
              state, agentId, actor.name,
              decision.topCandidates.filter(offerable),
              rng,
              decision.rankedCandidates.filter(offerable),
            );
            if (compulsionEvent) {
              newPremonitions.push(compulsionEvent);
              // Stamp at emission, not at resolution — one write covers all three
              // endings (chosen, dismissed, expired). Direct property write, not
              // spread: updateNode replaces the handle.
              const freshForStamp = graph.getNode(agentId);
              if (freshForStamp) {
                freshForStamp.properties.lastCompulsionTick = state.tick;
                // A forced compulsion is one-shot — clear the flag so the agent
                // returns to the ordinary gates immediately (THR-1414).
                if (compulsionForced) delete freshForStamp.properties[FORCE_COMPULSION_FLAG];
              }
            }
          }
        } catch {
          // Fail-soft: if compulsion module fails, proceed normally
        }
      }

      // ── Compulsion Override ────────────────────────────────────────
      // THR-1781: a paid compulsion is held on the mortal until this, its next full
      // decision — the mortal is usually mid-chapter when the player pays, and the old
      // three-tick window spent itself while the chapter ran. It is taken from the
      // board's five, or pulled up from the full ranked list; otherwise it lapses
      // with a reason. Either way the player hears how it ended.
      //
      // A god's compulsion overrides the decision family too: an undertaking or an
      // idle board would otherwise swallow the steer the player paid for.
      const compulsionTargetId = actor.properties?.compulsionTargetTemplateId as string | undefined;
      // THR-1578: a god's compulsion is not the mortal's free choice — the
      // engagement gauge keeps it out of the per-band success invariant.
      let compulsionOverrode = false;
      if (compulsionTargetId) {
        try {
          const compulsionTick = (actor.properties?.compulsionTick as number | undefined) ?? state.tick;
          const targetLocationId = actor.properties?.compulsionTargetLocationId as string | undefined;
          const targetName = (actor.properties?.compulsionTargetName as string | undefined) ?? compulsionTargetId;
          const resolution = resolveCompulsion(
            decision, compulsionTargetId, targetLocationId, compulsionTick, state.tick,
          );
          if (resolution.kind === 'taken') {
            decision.selected = resolution.candidate;
            compulsionOverrode = true;
            strategicWinner = null;
            decisionFamily = 'encounter';
          }
          const message = compulsionOutcomeMessage(actor.name, targetName, resolution);
          if (message) {
            const outcome: CompulsionOutcomeTrace['outcome'] = resolution.kind === 'taken'
              ? 'taken'
              : resolution.kind === 'lapsed' && resolution.reason === 'expired'
                ? 'lapsed_expired'
                : 'lapsed_unavailable';
            emitTrace({
              category: 'divine_premonition',
              subtype: 'compulsion_outcome',
              tick: state.tick,
              agentId,
              agentName: actor.name,
              templateId: compulsionTargetId,
              outcome,
              heldTicks: state.tick - compulsionTick,
              summary: message,
            });
            newEvents.push({
              id: `divine_steer_${agentId}_${state.tick}`,
              tick: state.tick,
              type: 'divine_premonition',
              message,
              significance: 0.6,
              isInterventionBeat: true,
              actorId: agentId,
              notification: { channel: 'toast' },
            });
          }
        } catch {
          // Fail-soft: a broken steer never blocks the decision.
        }
        // Clear the held compulsion — direct property write, not spread. Clear the
        // loop's `actor` snapshot too: a same-tick `updateNode` (appointment regime,
        // residence arrival) replaces the node object, and later writes in this
        // iteration spread `...actor.properties` back — which would restore the
        // steer and, within its 72-tick hold, resolve it a second time.
        const freshForClear = graph.getNode(agentId);
        for (const handle of [freshForClear, actor]) {
          if (!handle) continue;
          handle.properties.compulsionTargetTemplateId = undefined;
          handle.properties.compulsionTick = undefined;
          handle.properties.compulsionTargetLocationId = undefined;
          handle.properties.compulsionTargetName = undefined;
        }
      }

      // ── THR-2068: a compelled journey answers at arrival ────────────────
      // A compelled scene that needed travel was held on the mortal
      // (`compelledJourneyTemplateId`). Moving mortals skip this decision, so this is
      // the arrival: the scene is taken here — overriding the board as the
      // compulsion did — or, if it is not here (gone, re-routed, never reached), the
      // steer lapses aloud. Either way the paid steer is never silent.
      const compelledJourneyId = actor.properties?.compelledJourneyTemplateId as string | undefined;
      if (compelledJourneyId) {
        try {
          const here = !compulsionOverrode && boardArrivalGoal?.templateId === compelledJourneyId
            ? decision.rankedCandidates.find(c => c.entry.templateId === compelledJourneyId
              && c.entry.locationId === boardArrivalGoal?.locationId)
            : undefined;
          if (here) {
            decision.selected = here;
            if (!decision.topCandidates.includes(here)) decision.topCandidates = [...decision.topCandidates, here];
            compulsionOverrode = true;
            strategicWinner = null;
            decisionFamily = 'encounter';
            // Trace-only: the player was told when the journey was queued. This records
            // that the arrival override replaced the board's own pick.
            emitTrace({
              category: 'divine_premonition',
              subtype: 'compulsion_outcome',
              tick: state.tick,
              agentId,
              agentName: actor.name,
              templateId: compelledJourneyId,
              outcome: 'taken',
              heldTicks: 0,
              summary: `${actor.name} arrives and answers the compelled ${resolveCompulsionEncounterName(compelledJourneyId)}, over the board's own pick.`,
            });
          } else {
            const encounterName = resolveCompulsionEncounterName(compelledJourneyId);
            const message = compulsionOutcomeMessage(actor.name, encounterName, { kind: 'lapsed', reason: 'unavailable' });
            if (message) {
              emitTrace({
                category: 'divine_premonition',
                subtype: 'compulsion_outcome',
                tick: state.tick,
                agentId,
                agentName: actor.name,
                templateId: compelledJourneyId,
                outcome: 'lapsed_unavailable',
                heldTicks: 0,
                summary: message,
              });
              newEvents.push({
                id: `divine_steer_journey_${agentId}_${state.tick}`,
                tick: state.tick,
                type: 'divine_premonition',
                message,
                significance: 0.6,
                isInterventionBeat: true,
                actorId: agentId,
                notification: { channel: 'toast' },
              });
            }
          }
        } catch {
          // Fail-soft: a broken steer never blocks the decision.
        }
        for (const handle of [graph.getNode(agentId), actor]) {
          if (handle) handle.properties.compelledJourneyTemplateId = undefined;
        }
      }

      // ── THR-1926: the held Crossroads lean resolves ─────────────────────
      // After the live branch AND both overrides (review-gate round 1): a held legacy
      // compulsion or a compelled journey still wins over a lean (save-only or the veto
      // flag), and when one does, the lean resolves against what the mortal actually
      // takes, so its toast never describes a choice that did not happen. One trace,
      // one toast (the outcome and the mortal's answer), then both handles cleared so
      // a later `...actor.properties` spread cannot restore it and resolve it twice.
      // A board that threw leaves an unexpired lean held for the next decision.
      const crossroadsOverriddenTo = compulsionOverrode && decision.selected
        ? { family: 'encounter' as const, templateId: decision.selected.entry.templateId, targetId: decision.selected.entry.locationId ?? null }
        : undefined;
      let leanTurned = false;
      // THR-2188: a held, unexpired lean whose road is on neither list waits for the
      // next full decision instead of lapsing `unavailable`. Kept on the mortal, traced;
      // `CROSSROADS_HOLD_MAX_TICKS` still ends it as `lapsed_expired`.
      // THR-2189: a held away lean whose road IS on the board, but is not the mortal's
      // unleaned first choice, waits too — the mortal is not reaching for that road, so
      // the hand has nothing to push against yet (`awayLeanWaitsForReach`).
      const leanWaits = (CROSSROADS_LEAN_WAITS_FOR_ROAD && preparedLean !== null
        && preparedLean.held !== null && preparedLean.effective === null
        && !preparedLean.expired && !preparedLean.malformed)
        || awayLeanWaitsForReach(
          preparedLean, crossroadsBoard, decision.topCandidates, scoredStrategic,
          BOARD_SCORE_FLOOR, crossroadsOverriddenTo !== undefined,
        );
      if (leanWaits && preparedLean?.held && isTracingEnabled()) {
        const held = preparedLean.held;
        emitTrace({
          category: 'crossroads_lean_waiting',
          tick: state.tick, agentId, family: held.family, templateId: held.templateId,
          targetId: held.targetId, direction: held.direction, heldTicks: state.tick - held.tick,
          summary: `Crossroads: the lean on ${actor.name} waits for ${held.templateId}`,
        });
      }
      if (preparedLean && !leanWaits && (preparedLean.malformed || preparedLean.expired || crossroadsBoard)) {
        try {
          if (preparedLean.held) {
            const resolved = resolveCrossroadsLean(
              preparedLean,
              crossroadsBoard ?? { entries: [], winner: null },
              decision.topCandidates, scoredStrategic,
              {
                agentId, agentName: actor.name, tick: state.tick, floor: BOARD_SCORE_FLOOR,
                reception: bondReceptionOf(graph, state.ascendantId, agentId),
                ...(crossroadsOverriddenTo ? { overriddenTo: crossroadsOverriddenTo } : {}),
              },
            );
            if (resolved) {
              leanTurned = resolved.leanTurned;
              emitTrace(resolved.trace);
              newEvents.push({
                id: `divine_crossroads_${agentId}_${state.tick}`,
                tick: state.tick,
                type: 'divine_premonition',
                message: resolved.message,
                significance: 0.6,
                isInterventionBeat: true,
                actorId: agentId,
                notification: { channel: 'toast' },
              });
            }
          } else {
            emitTrace({
              category: 'crossroads_lean_outcome',
              tick: state.tick, agentId, family: 'encounter', templateId: 'unknown', targetId: null,
              direction: 'toward', outcome: 'lapsed_unavailable', heldTicks: 0,
              winnerFamily: 'idle', winnerId: null, leanTurned: false, forecastAtPlacement: 'not_enough',
              summary: `Crossroads: a malformed lean on ${actor.name} was cleared`,
            });
          }
        } catch {
          // Fail-soft: a broken resolve never blocks the decision; the lean is cleared.
        }
        for (const handle of [graph.getNode(agentId), actor]) {
          if (handle) handle.properties.crossroadsLean = undefined;
        }
        if (runtime) touchWorld(runtime);
      }

      // ── THR-1926: write the Crossroads snapshot ───────────────────────────
      // For mortals the god threads, after the lean and both overrides: the board
      // this decision was made on, minus the road just taken and secret cells. An
      // idle board still writes what lay below the floor, so a torn idle mortal reads.
      if (CROSSROADS_ENABLED && crossroadsBoard && isThreadedByGod(graph, state.ascendantId, agentId)) {
        try {
          const built = buildCrossroadsSnapshotDetailed(
            crossroadsBoard.entries, decision.topCandidates, scoredStrategic,
            crossroadsOverriddenTo ?? crossroadsBoard.winner, isSecretCellId, state.tick,
          );
          for (const handle of [graph.getNode(agentId), actor]) {
            if (handle) handle.properties.crossroads = built.snapshot;
          }
          if (runtime) touchWorld(runtime);
          if (isTracingEnabled()) {
            const word = crossroadsSettledness(built.snapshot);
            emitTrace({
              category: 'crossroads_snapshot',
              tick: state.tick,
              agentId,
              options: built.snapshot.options.map(o => ({
                family: o.family, templateId: o.templateId, targetId: o.targetId, score: o.score,
              })),
              excludedTaken: built.excludedTaken,
              excludedSecret: built.excludedSecret,
              settledness: word,
              summary: `Crossroads: ${actor.name} weighs ${built.snapshot.options.map(o => o.templateId).join(', ') || 'nothing'} (${word ?? 'one road'})`,
            });
          }
        } catch {
          // Fail-soft: no snapshot this decision; the last one stays.
        }
      }

      const ft = filterResult.trace;
      const topScore = decision.topCandidates.length > 0
        ? decision.topCandidates[0].finalScore
        : undefined;
      const rankedEncounterPool = buildEncounterPoolSnapshot(
        graph,
        decision.rankedCandidates,
        decision.selected,
      );

      // ── THR-2291: setting out after the aim ──────────────────────────────
      // When the aimed person is out of reach, the journey to them competes with the
      // best scene on offer, as a promise's journey does (decision 5: chosen, never
      // forced). It runs after the board has chosen and defers to a work in the want's
      // name (chosen now or in progress), to a promise, and to a held steer of the
      // player's; a prudent mortal prices a dangerous destination down. The set-out
      // line replaces the ordinary travel line for this departure.
      if (wantAim) {
        try {
          const aim = wantAim;
          const memo = readAimJourney(graph.getNode(agentId) ?? actor);
          // Any work the board chose this decision holds the holder: the journey is
          // weighed only against scenes, so it never overrides an undertaking the board
          // picked, in this want's name or another's (review-gate, THR-2291).
          const workChosenForWant = decisionFamily === 'strategic_action';
          const workInProgressForWant = (accumulatedStrategicState?.projects ?? []).some(
            p => p.actorId === agentId && p.ambitionId === aim.templateId
              && (p.status === 'active' || p.status === 'stalled'),
          );
          const blocked = aimSetOutBlockedBy(graph, aim, {
            travelling: false,
            workChosenForWant,
            workInProgressForWant,
            appointmentHolds: !!appointmentCtx
              && (appointmentCtx.regime === 'departing' || appointmentCtx.regime === 'waiting'),
            playerSteers: playerSteers || actor.properties?.compelledJourneyTemplateId !== undefined,
          }, memo, state.tick);
          if (!blocked) {
            const profile = resolveAxiologicalProfile(graph, agentId, state.tick, state.worldSoul?.fundament);
            const plan = planAimJourney(graph, aim, locationId, profile?.courage_prudence);
            const beatScore = decision.rankedCandidates[0]?.finalScore ?? -Infinity;
            if (plan && plan.journeyScore > beatScore
              && startTravelTo(graph, agentId, graph.getNode(agentId) ?? actor, locationId, plan.destinationId, state.tiles, state.tick)) {
              const traveller = graph.getNode(agentId);
              const travelling = traveller?.properties?.movementState as MovementState | undefined;
              if (traveller && travelling) {
                // The road's own pull, so the reroute guard weighs the vow as it
                // weighs a promise's journey.
                travelling.motivationPull = WANT_AIM_JOURNEY_PULL * aim.grip;
              }
              writeAimJourney(graph, agentId, {
                edgeId: aim.edgeId,
                destinationId: plan.destinationId,
                ...(aim.person ? { personId: aim.person.id } : {}),
                startedTick: state.tick,
              }, actor);
              emitTrace({
                category: 'want_aim_set_out',
                tick: state.tick,
                agentId,
                edgeId: aim.edgeId,
                templateId: aim.templateId,
                sense: aim.sense,
                ...(aim.person ? { personId: aim.person.id } : {}),
                destinationId: plan.destinationId,
                grip: aim.grip,
                travelTicks: plan.travelTicks,
                threatModifier: plan.threatModifier,
                journeyScore: plan.journeyScore,
                beatScore,
                summary: `${actor.name} sets out after ${aim.person?.name ?? 'their quarry'} (journey ${plan.journeyScore.toFixed(3)} > best scene ${Number.isFinite(beatScore) ? beatScore.toFixed(3) : 'none'})`,
              });
              newEvents.push(buildAimSetOutEvent(graph, aim, actor.name, state.tick));
              appendEvent(agentId, {
                phase: 'IDLE',
                tick: state.tick,
                reason: 'want_aim_set_out',
                idleAction: 'want_aim_set_out',
                driftTarget: graph.getNode(plan.destinationId)?.name ?? plan.destinationId,
              });
              if (runtime) touchWorld(runtime);
              continue;
            }
          }
        } catch {
          // Fail-soft: no journey this decision; the board's choice stands.
        }
      }

      // ── Strategic Action Execution ──────────────────────────────────
      // If a strategic candidate beat all encounter candidates, execute it
      // and skip the encounter path entirely.
      if (strategicWinner && decisionFamily === 'strategic_action') {
        try {
          // Execute against the ACCUMULATED strategic state, not the tick-start
          // snapshot — reading `state.strategicState` here silently dropped every
          // project started by an earlier agent in the same tick (last-writer-wins;
          // the reason no trade route ever survived to completion — THR-669).
          const stratResult = executeStrategicAction(
            accumulatedStrategicState && accumulatedStrategicState !== state.strategicState
              ? ({ ...state, strategicState: accumulatedStrategicState } as GameState)
              : state,
            graph, strategicWinner, state.tick, rng,
          );

          // Accumulate strategic state for return + downstream agents
          if (stratResult.strategicState) {
            accumulatedStrategicState = stratResult.strategicState;
          }
          if (stratResult.moments?.length) newMoments.push(...stratResult.moments);
          // THR-1287: the recovery chronicle line when working a hold pulled it back
          // from degradation. The lifecycle returns patches; this phase owns the feed.
          if (stratResult.events?.length) newEvents.push(...stratResult.events);

          // THR-1184: an instant mutation can mint an edge that changes what a location
          // can host. Refresh that location's encounter pool now, or it waits for an
          // unrelated structural invalidation. (The eight-tick sacred-route project
          // completes on the phaseStrategicProjects path, which does the same.)
          if (runtime && stratResult.poolInvalidatedLocationIds?.length) {
            for (const locationId of stratResult.poolInvalidatedLocationIds) {
              applyEncounterCacheUpdate(runtime, cache => cache.onLocationTypeChanged(graph, locationId));
            }
          }

          emitTrace({
            category: 'strategic_action_started',
            tick: state.tick,
            agentId,
            candidateId: strategicWinner.candidateId,
            templateId: strategicWinner.templateId,
            behaviorFamily: strategicWinner.behaviorFamily,
            verb: strategicWinner.verb,
            targetNodeId: strategicWinner.targetNodeId,
            targetHex: strategicWinner.targetHex,
            executionMode: strategicWinner.executionMode,
            summary: `${actor.name} begins strategic action: ${strategicWinner.displayName}`,
          } as StrategicActionStartedTrace & { summary: string });

          newEvents.push({
            id: `decision_strategic_${agentId}_${state.tick}`,
            tick: state.tick,
            type: 'agent_action',
            message: `${actor.name} ${strategicWinner.displayName.toLowerCase()}`,
            significance: 0.5,
            actorId: agentId,
          });

          // Reset idle counter
          const freshForStrat = graph.getNode(agentId);
          if (freshForStrat) freshForStrat.properties.consecutiveIdleTicks = 0;

          if (runtime) {
            recordBalanceEvent(runtime, {
              tick: state.tick,
              kind: 'encounter_decision',
              agentId,
              ...shadowFields,
              sourceSystem: 'strategic',
              decisionType: strategicWinner.executionMode === 'instant'
                ? 'strategic_instant'
                : strategicWinner.executionMode === 'claim_control'
                  ? 'strategic_control'
                  : 'strategic_project',
              templateId: strategicWinner.templateId,
              locationId,
              locationSubtype: originLocationSubtype,
              targetLocationId: strategicWinner.targetNodeId,
              threaded: threadContext.threaded,
              courtPosition: threadContext.courtPosition,
            });
          }

          continue; // Skip encounter execution path
        } catch {
          // Fail-soft: strategic execution failure → fall through to encounter path
          decisionFamily = 'encounter';
          strategicWinner = null;
        }
      }

      // The initiative contest block lived here (THR-1292 §3). It was the *third*
      // competitor in this loop — encounters, strategic actions and initiatives all
      // bidding on one agent-tick — and its whole job was to start a parallel
      // multi-tick project system. Undertakings are that system now, so the contest
      // collapses to two: what the strategic path wins, it wins outright.

      if (decision.selected) {
        const sel = decision.selected;

        // THR-631 Phase B: emit the Motive Receipt — the real decision causality
        // the scorer computed for the winning candidate, kept instead of thrown
        // away. Stored on the agent node (internal decision data → property, not
        // an edge) for foreshadowing prose, trace, and DebugPanel. Fresh node ref
        // avoids clobbering earlier same-tick writes (same pattern as familiarity).
        try {
          const locNodeForReceipt = graph.getNode(sel.entry.locationId);
          const receiptRegion =
            typeof locNodeForReceipt?.properties?.region === 'string'
              ? (locNodeForReceipt.properties.region as string)
              : typeof locNodeForReceipt?.properties?.regionId === 'string'
                ? (locNodeForReceipt.properties.regionId as string)
                : undefined;
          const intelMatch = sel.intelBonus > 0 && agentIntelligence.length > 0
            ? findActionableIntelligence(agentIntelligence, agentId, {
                templateId: sel.entry.templateId,
                locationId: sel.entry.locationId,
                targetAgentId: sel.entry.targetAgentId,
                region: receiptRegion,
              })
            : undefined;
          // A minted want names its origin in the receipt (THR-726); when that origin
          // is an undertaking outcome the term reads as `undertaking` (THR-1432).
          const mintedProvenance = resolveMintedAmbitionOrigin(
            graph, agentId, sel.entry.reachPrimary,
          );
          const receipt = buildMotiveReceipt(
            sel,
            intelMatch?.reliability ?? null,
            intelMatch?.recordId ?? null,
            state.tick,
            mintedProvenance,
          );
          const freshForReceipt = graph.getNode(agentId);
          if (freshForReceipt) {
            freshForReceipt.properties.motiveReceipt = receipt;
          }
        } catch {
          // Fail-soft: receipt is a presentation/inspectability layer — never
          // block the decision phase if it fails.
        }

        // Phase 4: Record forecast at decision time for drift tracking
        if (runtime) {
          recordBalanceEvent(runtime, {
            tick: state.tick,
            kind: 'forecast_recorded',
            agentId,
            sourceSystem: 'planner',
            templateId: sel.entry.templateId,
            forecastedUtility: sel.expectedUtility,
            forecastedCompletionProb: sel.completionProb,
            forecastedPushBenefit: sel.pushBenefit,
            forecastedResistBenefit: sel.resistBenefit,
          });
        }

        // Timeline: DECIDE event
        const selCandidate = decision.topCandidates.find(c => c.entry.templateId === sel.entry.templateId);
        const targetLocNode = graph.getNode(sel.entry.locationId);
        const targetHexCol = (targetLocNode?.properties?.hexCol as number) ?? 0;
        const targetHexRow = (targetLocNode?.properties?.hexRow as number) ?? 0;
        const targetLocationSubtype = getDecisionLocationSubtype(graph, sel.entry.locationId);
        appendEvent(agentId, {
          phase: 'DECIDE',
          tick: state.tick,
          targetEncounter: sel.entry.templateId,
          targetLocation: targetLocNode?.name ?? sel.entry.locationId,
          targetHex: [targetHexCol, targetHexRow],
          score: selCandidate?.finalScore ?? 0,
          travelCost: selCandidate?.travelCost ?? 0,
          completionProb: selCandidate?.completionProb ?? 0,
          desireMultiplier: selCandidate?.desireMultiplier,
          ...(arrivalGoal ? { journeyGoal: arrivalGoal } : {}),
        });

        if (sel.action === 'start_local' || sel.action === 'attempt_remote') {
          const template = getAnyEncounterById(sel.entry.templateId);
          const unifiedTemplate = getUnifiedTemplateById(sel.entry.templateId);
          if (template || unifiedTemplate) {
            if (unifiedTemplate) {
              const supportBindings = prepareEncounterSupportBundle(
                state,
                unifiedTemplate,
                sel.entry.targetAgentId ?? sel.entry.locationId,
                sel.entry.locationId,
                // The scored-binder route (THR-1296 §7). The assembler owns the
                // both-must-exist rule and returns undefined when this session cannot
                // ledger, which routes the template to the legacy path rather than
                // binding un-ledgered (THR-1305 moved it out of here so the debug
                // tools and the CLI share one copy of that rule).
                buildEncounterBinderContext(runtime, state, agentId),
                agentId,
              );
              const gateInit = initializeClearanceGates(
                nextClearanceGateStates,
                unifiedTemplate,
                supportBindings,
                sel.entry.locationId,
                state.tick,
              );
              nextClearanceGateStates = gateInit.clearanceGateStates;
              // Resolve effectiveTier for unified action — same court position logic.
              const uaThreadEdges = state.ascendantId
                ? state.graph.getOutgoingEdges(state.ascendantId, 'thread')
                : [];
              const uaPrimaryThread = uaThreadEdges.find(e => e.target === agentId);
              const uaPrimaryPos = (uaPrimaryThread?.properties?.courtPosition as import('../types/influence').CourtPosition | undefined) ?? null;
              let uaCourtPos = uaPrimaryPos;
              if (sel.entry.targetAgentId) {
                const uaTargetThread = uaThreadEdges.find(e => e.target === sel.entry.targetAgentId);
                const uaTargetPos = (uaTargetThread?.properties?.courtPosition as import('../types/influence').CourtPosition | undefined) ?? null;
                const UA_COURT_RANK: Record<string, number> = { the_first: 3, retinue: 2, watched: 1, dormant: 0 };
                const uaPrimaryRank = uaPrimaryPos ? (UA_COURT_RANK[uaPrimaryPos] ?? -1) : -1;
                const uaTargetRank = uaTargetPos ? (UA_COURT_RANK[uaTargetPos] ?? -1) : -1;
                if (uaTargetRank > uaPrimaryRank) uaCourtPos = uaTargetPos;
              }
              const uaEffectiveTier = surfaceForPausedMortal(graph, agentId, resolveEffectiveTier(
                unifiedTemplate.intrinsicTier ?? 'background',
                uaCourtPos,
              ));

              const action = {
                ...createUnifiedAction({
                  actorId: agentId,
                  templateId: unifiedTemplate.id,
                  targetId: sel.entry.targetAgentId ?? sel.entry.locationId,
                  scale: unifiedTemplate.scale,
                  source: 'agent',
                  tick: state.tick,
                  template: unifiedTemplate,
                  rng,
                  supportBindings,
                  clearanceGateIds: gateInit.gateIds,
                  // THR-1100: target-derived step duration for tier-scaled templates.
                  targetProperties: state.graph.getNode(
                    sel.entry.targetAgentId ?? sel.entry.locationId,
                  )?.properties,
                }),
                effectiveTier: uaEffectiveTier,
                // THR-2068 — the archive raises the done line for compelled work.
                ...(compulsionOverrode ? { compelledByGod: true as const } : {}),
              };
              newUnifiedActions.push(action);
              if (storyOwner === null && isWatchedStory(graph, action)) storyOwner = agentId;
              // THR-1578: stamp what the mortal knew at commit — its proficiency on
              // the primary reach, the difficulty the steps demand after the scale
              // offset, and the planner's forecast — for the engagement gauge.
              if (runtime) {
                try {
                  const attemptedDifficulty = demandedDifficultyOf(unifiedTemplate.steps ?? [], unifiedTemplate.scale);
                  stampEngagementCommit(runtime.engagementLedger, action.actionId, {
                    agentId,
                    templateId: unifiedTemplate.id,
                    committedTick: state.tick,
                    proficiency: computeCapability(graph, agentId, sel.entry.reachPrimary),
                    attemptedDifficulty,
                    // THR-1582: the window judges the engagement forecast `F`, so the
                    // in-window share is measured against the same number.
                    forecast: sel.engagementForecast,
                    // THR-1926: a lean that turned the winner is not the mortal's free choice either.
                    freeChoice: !compulsionOverrode && !leanTurned,
                    // THR-1740: the window the scorer used (courage + setback shifts),
                    // so the gauge judges the mortal's own window. Absent when bypassed.
                    ...(Number.isFinite(sel.engagementWindowLow) && Number.isFinite(sel.engagementWindowHigh)
                      ? { windowLow: sel.engagementWindowLow, windowHigh: sel.engagementWindowHigh }
                      : {}),
                  });
                } catch {
                  // Fail-soft: the gauge never blocks a decision; the action resolves as band `unknown`.
                }
              }
            } else if (template) {
              const firstStepDuration = template.steps[0]?.duration ?? 1;

              // Resolve effectiveTier at creation time.
              // Use HIGHEST court position among participants (primary + target agent).
              const COURT_RANK: Record<string, number> = {
                the_first: 3, retinue: 2, watched: 1, dormant: 0,
              };
              const threadEdges = state.ascendantId
                ? state.graph.getOutgoingEdges(state.ascendantId, 'thread')
                : [];
              const primaryThread = threadEdges.find(e => e.target === agentId);
              const primaryPos = (primaryThread?.properties?.courtPosition as import('../types/influence').CourtPosition | undefined) ?? null;
              let courtPos = primaryPos;
              if (sel.entry.targetAgentId) {
                const targetThread = threadEdges.find(e => e.target === sel.entry.targetAgentId);
                const targetPos = (targetThread?.properties?.courtPosition as import('../types/influence').CourtPosition | undefined) ?? null;
                const primaryRank = primaryPos ? (COURT_RANK[primaryPos] ?? -1) : -1;
                const targetRank = targetPos ? (COURT_RANK[targetPos] ?? -1) : -1;
                if (targetRank > primaryRank) courtPos = targetPos;
              }
              const effectiveTier = resolveEffectiveTier(
                template.intrinsicTier ?? 'background',
                courtPos,
              );

              const progress: EncounterProgress = {
                encounterId: sel.entry.templateId,
                actorId: agentId,
                ...(sel.entry.targetAgentId ? { targetAgentId: sel.entry.targetAgentId } : {}),
                currentEncounterIndex: 0,
                history: [],
                status: 'active',
                startedTick: state.tick,
                occupiedUntilTick: state.tick + firstStepDuration,
                effectiveTier,
              };
              newEncounterProgress.push(progress);

              // THR-573 — one aggregate fragment-binding trace per encounter
              // instantiation (never per step render, never per agent-tick). Skipped
              // entirely for templates that declare no fragments, so the trace volume
              // scales with authored Tier-2 content rather than with tick count.
              if (template.contextFragments && template.contextFragments.length > 0) {
                const bindings = resolveTemplateFragments(
                  template.contextFragments,
                  {
                    place: sel.entry.sublocationTypeId,
                    counterpartRole: sel.entry.targetAgentRole,
                    // THR-884 — same `locationType`-then-`locationSubtype` precedence
                    // the cache used to register this entry (`getLocationType`), so the
                    // trace reports the class the prose path will bind.
                    setting: settingClassForSubtype(getLocationType(state.graph, sel.entry.locationId)) ?? null,
                  },
                  template.id,
                );
                if (bindings.length > 0) {
                  emitTrace({
                    category: 'surface_fragments_bound',
                    tick: state.tick,
                    agentId,
                    templateId: template.id,
                    surfaceKey: computeSurfaceKey(sel.entry),
                    bindings: bindings.map(b => ({
                      slot: b.slot,
                      axis: b.axis,
                      value: b.value,
                      usedDefault: b.usedDefault,
                    })),
                    summary: `surface_fragments_bound: ${template.id} ${bindings.map(b => `${b.slot}=${b.value}`).join(' ')}`,
                  } as any);
                }
              }
            }

            // B.1: Track familiarity — direct property write, not spread.
            // Using a fresh node ref avoids clobbering updates made by earlier phases
            // in the same tick (same pattern as the whisperAvailable fix below).
            {
              const freshForFamiliarity = graph.getNode(agentId);
              if (freshForFamiliarity) {
                const existingFamiliarity = (freshForFamiliarity.properties?.familiarityRecord as FamiliarityRecord | undefined) ?? { attemptCount: {} };
                freshForFamiliarity.properties.familiarityRecord = {
                  attemptCount: {
                    ...existingFamiliarity.attemptCount,
                    [sel.entry.templateId]: (existingFamiliarity.attemptCount[sel.entry.templateId] ?? 0) + 1,
                  },
                };
                freshForFamiliarity.properties.consecutiveIdleTicks = 0;
                // THR-1218 E4 — a paused mortal's story chapter starts: anchor her drought clock.
                recordStoryChapterStart(graph, agentId, sel.entry.templateId, state.tick);

                // THR-453: Track per-agent novelty — which surfaces this agent recently selected. (Re-keyed to surfaceKey, THR-475.)
                const existingAgentNovelty = (freshForFamiliarity.properties?.agentNoveltyLastSelected as Record<string, number> | undefined) ?? {};
                freshForFamiliarity.properties.agentNoveltyLastSelected = {
                  ...existingAgentNovelty,
                  [computeSurfaceKey(sel.entry)]: state.tick,
                };
              }
            }

            // THR-453: Update global novelty record — tracks recency and category quotas.
            {
              // Roll category window forward if it has expired.
              if (state.tick - noveltyRecord.categoryWindowStart >= NOVELTY_CATEGORY_WINDOW_TICKS) {
                noveltyRecord.categoryWindowCounts = {};
                noveltyRecord.templateWindowCounts = {};
                noveltyRecord.categoryWindowTotal = 0;
                noveltyRecord.categoryWindowStart = state.tick;
              }
              noveltyRecord.globalLastSelected[computeSurfaceKey(sel.entry)] = state.tick;
              const cat = sel.entry.reachPrimary;
              noveltyRecord.categoryWindowCounts[cat] = (noveltyRecord.categoryWindowCounts[cat] ?? 0) + 1;
              noveltyRecord.templateWindowCounts[sel.entry.templateId] = (noveltyRecord.templateWindowCounts[sel.entry.templateId] ?? 0) + 1;
              noveltyRecord.categoryWindowTotal += 1;
              // THR-464 rung 5: Update per-template EMA frequency signal.
              const prevEntry = noveltyRecord.selectionEMA[sel.entry.templateId];
              const prevEMA = prevEntry ? prevEntry.ema * Math.pow(NOVELTY_EMA_DECAY, Math.max(0, state.tick - prevEntry.lastTick)) : 0;
              noveltyRecord.selectionEMA[sel.entry.templateId] = { ema: prevEMA + 1, lastTick: state.tick };
              if (runtime) touchWorld(runtime);
            }
            // Reset whisperAvailable — non-generic encounters consume the Whisper.
            // Generic encounters (questPriority <= 1.0) do NOT reset the flag.
            // Direct property write to avoid stale-snapshot issues.
            const isGenericEncounter = (sel.entry.questPriority ?? 1.0) <= 1.0;
            if (!isGenericEncounter) {
              const freshAfterCommit = graph.getNode(agentId);
              if (freshAfterCommit) freshAfterCommit.properties.whisperAvailable = false;
            }

            const prefix = sel.action === 'attempt_remote' ? 'remotely begins' : 'begins';
            // THR-1722: name whichever catalogue resolved the selection. A
            // unified-only template leaves `template` undefined, and reading its
            // name threw into the per-agent catch — dropping this event and the
            // balance record below for ~1 in 7 planner encounter starts.
            // Legacy name first so templates in both catalogues read as before.
            const startedName = template?.name ?? unifiedTemplate?.name ?? sel.entry.templateId;
            newEvents.push({
              id: `decision_${agentId}_${state.tick}`,
              tick: state.tick,
              type: 'agent_encounter',
              message: `${actor.name} ${prefix} ${startedName}`,
              significance: 0.4,
            });

            if (runtime) {
              recordBalanceEvent(runtime, {
                tick: state.tick,
                kind: 'encounter_decision',
                agentId,
                ...shadowFields,
                sourceSystem: 'planner',
                decisionType: sel.action,
                templateId: sel.entry.templateId,
                forecastedUtility: sel.expectedUtility,
                forecastedCompletionProb: sel.completionProb,
                locationId,
                locationSubtype: originLocationSubtype,
                targetLocationId: sel.entry.locationId,
                targetLocationSubtype: targetLocationSubtype,
                filterCacheSize: ft.cacheSize,
                filterAfterAwareness: ft.afterAwareness,
                filterAfterVisibility: ft.afterVisibility,
                filterAfterPrerequisites: ft.afterPrerequisites,
                filterAfterThreat: ft.afterThreat,
                filterAfterCap: ft.afterCap,
                candidatesBeforeCooldown: rawCandidates.length,
                candidatesAfterCooldown: candidates.length,
                rankedEncounterPool,
                bestScore: topScore,
                travelCost: selCandidate?.travelCost ?? 0,
                threaded: threadContext.threaded,
                courtPosition: threadContext.courtPosition,
              });
            }
          }
        } else if (sel.action === 'queue_movement') {
          // Queue movement toward the encounter's location.
          // Try graph-level pathfinding first (road-aware), fall back to hex A*.
          let movState: ReturnType<typeof initMovementState> | null = null;
          let queueLength = 0;

          const graphPath = findShortestPath(graph, agentId, locationId, sel.entry.locationId);
          if (graphPath && graphPath.roadSegments && graphPath.roadSegments.length > 0 && graphPath.path.length > 0) {
            // Road-aware path: use graph-level path with road segments
            // Find the road segment that matches the FIRST leg (start → path[0]),
            // not just roadSegments[0] which may be for a later leg.
            const firstSeg = graphPath.roadSegments.find(
              seg => (seg.fromId === locationId && seg.toId === graphPath.path[0]) ||
                     (seg.toId === locationId && seg.fromId === graphPath.path[0]),
            );
            const firstEdgeCost = firstSeg
              ? firstSeg.discountedCost / Math.max(1, firstSeg.hexPath.length - 1)
              : computeEdgeCost(graph, agentId, locationId, graphPath.path[0]).totalCost;
            movState = initMovementState(
              sel.entry.locationId,
              graphPath.path,
              firstEdgeCost,
              state.tick,
              graphPath.roadSegments,
              locationId,
            );
            queueLength = graphPath.path.length;
          } else {
            // Fall back to hex-by-hex A* (no road segments)
            const hexPath = buildHexMovementPath(
              graph,
              locationId,
              sel.entry.locationId,
              state.tiles,
            );
            if (hexPath) {
              movState = initMovementState(
                hexPath.destinationId,
                hexPath.locationIds,
                hexPath.firstEdgeCost,
                state.tick,
              );
              queueLength = hexPath.locationIds.length;
            }
          }

          if (movState) {
            // Attach encounter targeting fields
            movState.targetSublocationId = sel.entry.sublocationId ?? undefined;
            movState.targetEncounterId = sel.entry.templateId;
            // THR-2068: a compelled scene that needs travel is held on the mortal until
            // her next full decision (the arrival), where it is taken or lapses aloud.
            if (compulsionOverrode) {
              for (const handle of [graph.getNode(agentId), actor]) {
                if (handle) handle.properties.compelledJourneyTemplateId = sel.entry.templateId;
              }
            }
            // THR-1669: chosen while departing — `sel` came off the regime-filtered
            // board, so it already fits the slack. Mark the journey so the moving
            // path's promise re-route lets the outvote stand to the end of the walk.
            if (appointmentCtx?.regime === 'departing') {
              movState.appointmentOutvoteSeedId = appointmentCtx.seed.seedId;
            }
            // THR-1639: record the pull that chose this journey. The reroute check
            // (GUARD 3) compares alternatives against `motivationPull ?? 0`, so an
            // unset pull meant any entry elsewhere won at the first re-check and the
            // mortal abandoned the encounter it set out for.
            //
            // The pull is recorded on the axis GUARD 3 scores alternatives on — the
            // cache entry's `questPriority` — not the candidate's `finalScore`. The
            // two scales differ by ~10× (finalScore ~0.1–1.4, questPriority 1–9), and
            // recording finalScore made a low-scoring pick lose to any default-priority
            // entry at the next re-check: measured on seed 11, The First ping-ponged
            // between two towns for 77 ticks without an encounter. The finalScore
            // stays on the DECIDE timeline event. Fail-soft: a non-finite priority
            // leaves the pull unset (today's behaviour).
            if (Number.isFinite(sel.entry.questPriority)) {
              movState.motivationPull = sel.entry.questPriority;
            }

            // Reset idle counter on any non-idle decision (queue_movement)
            graph.updateNode(agentId, {
              properties: {
                ...actor.properties,
                movementState: movState,
                consecutiveIdleTicks: 0,
              },
            });
            // Get location name for better message
            const destNode = graph.getNode(sel.entry.locationId);
            const destName = destNode?.name ?? sel.entry.locationId;
            newEvents.push({
              id: `decision_move_${agentId}_${state.tick}`,
              tick: state.tick,
              type: 'agent_movement',
              message: `${actor.name} sets out toward ${destName}`,
              significance: 0.3,
            });

            // Trace: depart toward encounter
            const sublocNode = sel.entry.sublocationId ? graph.getNode(sel.entry.sublocationId) : null;
            emitTrace({
              category: 'movement',
              tick: state.tick,
              agentId,
              agentName: actor.name,
              event: 'depart',
              fromLocationId: locationId,
              fromLocationName: graph.getNode(locationId)?.name ?? '?',
              destinationId: sel.entry.locationId,
              destinationName: destName,
              sublocationId: sel.entry.sublocationId ?? undefined,
              sublocationName: sublocNode?.name ?? undefined,
              encounterId: sel.entry.templateId,
              queueLength,
              summary: `${actor.name} departs for ${destName} (${queueLength} hops, encounter: ${sel.entry.templateId})`,
            } as TraceEntry);

            if (runtime) {
              recordBalanceEvent(runtime, {
                tick: state.tick,
                kind: 'encounter_decision',
                agentId,
                ...shadowFields,
                sourceSystem: 'planner',
                decisionType: 'queue_movement',
                templateId: sel.entry.templateId,
                forecastedUtility: sel.expectedUtility,
                forecastedCompletionProb: sel.completionProb,
                locationId,
                locationSubtype: originLocationSubtype,
                targetLocationId: sel.entry.locationId,
                targetLocationSubtype: getDecisionLocationSubtype(graph, sel.entry.locationId),
                filterCacheSize: ft.cacheSize,
                filterAfterAwareness: ft.afterAwareness,
                filterAfterVisibility: ft.afterVisibility,
                filterAfterPrerequisites: ft.afterPrerequisites,
                filterAfterThreat: ft.afterThreat,
                filterAfterCap: ft.afterCap,
                candidatesBeforeCooldown: rawCandidates.length,
                candidatesAfterCooldown: candidates.length,
                rankedEncounterPool,
                bestScore: topScore,
                travelCost: selCandidate?.travelCost ?? 0,
                threaded: threadContext.threaded,
                courtPosition: threadContext.courtPosition,
              });
            }

          }

          // THR-464: Update novelty for queue_movement regardless of pathfinding outcome.
          // The KPI funnel counts scoreAndSelect winners (including failed-path attempts), so
          // novelty must update here too — otherwise agents for whom pathfinding fails keep
          // re-selecting the same template every tick with zero recency penalty, inflating
          // concentration without bound.  Updating even on movState=null also penalises the
          // agent so subsequent ticks explore other options.
          {
            const freshForNovelty = graph.getNode(agentId);
            if (freshForNovelty) {
              const existingAgentNovelty = (freshForNovelty.properties?.agentNoveltyLastSelected as Record<string, number> | undefined) ?? {};
              freshForNovelty.properties.agentNoveltyLastSelected = {
                ...existingAgentNovelty,
                [sel.entry.templateId]: state.tick,
              };
            }
          }
          if (state.tick - noveltyRecord.categoryWindowStart >= NOVELTY_CATEGORY_WINDOW_TICKS) {
            noveltyRecord.categoryWindowCounts = {};
            noveltyRecord.templateWindowCounts = {};
            noveltyRecord.categoryWindowTotal = 0;
            noveltyRecord.categoryWindowStart = state.tick;
          }
          noveltyRecord.globalLastSelected[sel.entry.templateId] = state.tick;
          {
            const cat = sel.entry.reachPrimary;
            noveltyRecord.categoryWindowCounts[cat] = (noveltyRecord.categoryWindowCounts[cat] ?? 0) + 1;
            noveltyRecord.templateWindowCounts[sel.entry.templateId] = (noveltyRecord.templateWindowCounts[sel.entry.templateId] ?? 0) + 1;
            noveltyRecord.categoryWindowTotal += 1;
            // THR-464 rung 5: Update per-template EMA frequency signal.
            const prevEntryQM = noveltyRecord.selectionEMA[sel.entry.templateId];
            const prevEMAQM = prevEntryQM ? prevEntryQM.ema * Math.pow(NOVELTY_EMA_DECAY, Math.max(0, state.tick - prevEntryQM.lastTick)) : 0;
            noveltyRecord.selectionEMA[sel.entry.templateId] = { ema: prevEMAQM + 1, lastTick: state.tick };
          }
        }
      } else {
        // Agent is idle — mark whisperAvailable for next Whisper phase.
        // Direct property write — do NOT spread actor.properties (stale snapshot).
        {
          const freshNode = graph.getNode(agentId);
          if (freshNode && !(freshNode.properties?.whisperAvailable as boolean | undefined)) {
            freshNode.properties.whisperAvailable = true;
          }
        }

        // Idle behavior — determine reason for idling
        let idleReason: IdleDecisionTrace['reason'];
        if (filterResult.candidates.length === 0) {
          idleReason = 'no_candidates_after_filter';
        } else if (candidates.length === 0) {
          idleReason = 'no_candidates_after_cooldown';
        } else {
          idleReason = 'below_score_threshold';
        }

        // THR-1578: the idle-rate gauge's numerator.
        if (runtime) recordIdleDecision(runtime.engagementLedger);
        const localEntries = encounterCache.getEntriesForLocation(locationId);
        const idle = resolveIdleBehavior(
          agentId,
          locationId,
          graph,
          distanceMatrix,
          localEntries,
          rng,
        );

        // Emit idle decision trace
        const bestScore = topScore ?? null;
        const driftTargetNode = idle.targetLocationId ? graph.getNode(idle.targetLocationId) : null;

        const effectiveCd = getEffectiveCooldown(ENCOUNTER_ABANDON_COOLDOWN, rawCandidates.length);
        emitTrace({
          category: 'idle_decision',
          tick: state.tick,
          agentId,
          agentName: actor.name,
          locationId,
          reason: idleReason,
          filterPipeline: {
            cacheSize: ft.cacheSize,
            afterAwareness: ft.afterAwareness,
            afterVisibility: ft.afterVisibility,
            afterPrerequisites: ft.afterPrerequisites,
            afterThreat: ft.afterThreat,
            afterCap: ft.afterCap,
          },
          candidatesBeforeCooldown: rawCandidates.length,
          candidatesAfterCooldown: candidates.length,
          effectiveCooldown: effectiveCd,
          bestScore,
          scoreThreshold: IDLE_SCORE_THRESHOLD,
          idleAction: idle.action,
          driftTargetId: idle.targetLocationId,
          driftTargetName: driftTargetNode?.name ?? undefined,
          summary: `${actor.name} idles (${idleReason}): ${idle.action}${idle.targetLocationId ? ` → ${driftTargetNode?.name ?? idle.targetLocationId}` : ''}${bestScore !== null ? ` [best=${bestScore.toFixed(3)}, threshold=${IDLE_SCORE_THRESHOLD}]` : ''} [cd=${effectiveCd}]`,
        } as TraceEntry);

        // Timeline: IDLE event (include filter pipeline stage counts for diagnostics)
        const pipelineStr = `${ft.cacheSize}>${ft.afterAwareness}>${ft.afterVisibility}>${ft.afterPrerequisites}>${ft.afterThreat}>${ft.afterCap}`;
        appendEvent(agentId, {
          phase: 'IDLE',
          tick: state.tick,
          reason: idleReason,
          idleAction: idle.action,
          driftTarget: driftTargetNode?.name ?? idle.targetLocationId ?? undefined,
          pipeline: pipelineStr,
        });

        if (runtime) {
          recordBalanceEvent(runtime, {
            tick: state.tick,
            kind: 'encounter_decision',
            agentId,
            ...shadowFields,
            sourceSystem: 'planner',
            decisionType: 'idle',
            idleReason,
            idleAction: idle.action,
            locationId,
            locationSubtype: originLocationSubtype,
            filterCacheSize: ft.cacheSize,
            filterAfterAwareness: ft.afterAwareness,
            filterAfterVisibility: ft.afterVisibility,
            filterAfterPrerequisites: ft.afterPrerequisites,
            filterAfterThreat: ft.afterThreat,
            filterAfterCap: ft.afterCap,
            candidatesBeforeCooldown: rawCandidates.length,
            candidatesAfterCooldown: candidates.length,
            rankedEncounterPool,
            bestScore: bestScore ?? undefined,
            threaded: threadContext.threaded,
            courtPosition: threadContext.courtPosition,
          });
        }

        // THR-1686 — a mortal waiting at its appointment does not drift, or get forced
        // out, on a trip it cannot be back from: the same hold company travel asks.
        const heldAtAppointment = (targetId: string, by: 'idle_drift' | 'forced_travel'): boolean =>
          appointmentCtx?.regime === 'waiting'
          && holdsWaitingMemberAtPlace(state, agentId, targetId, state.tick, by);
        if (idle.action === 'drift' && idle.targetLocationId && !heldAtAppointment(idle.targetLocationId, 'idle_drift')) {
          // Hex-by-hex A* pathfinding for idle drift (same as encounter movement)
          const hexPath = buildHexMovementPath(
            graph,
            locationId,
            idle.targetLocationId,
            state.tiles,
          );
          if (hexPath) {
            const driftState = initMovementState(
              hexPath.destinationId,
              hexPath.locationIds,
              hexPath.firstEdgeCost,
              state.tick,
            );
            graph.updateNode(agentId, {
              properties: {
                ...actor.properties,
                movementState: driftState,
              },
            });
          }
        }

        // Track consecutive idle ticks for forced travel fallback
        const prevIdleTicks = ((actor.properties?.consecutiveIdleTicks as number | undefined) ?? 0);
        const idleTicks = prevIdleTicks + 1;
        graph.updateNode(agentId, {
          properties: { ...actor.properties, consecutiveIdleTicks: idleTicks },
        });

        // Forced travel fallback — break content desert or cooldown exhaustion after threshold
        if ((idleReason === 'no_candidates_after_filter' || idleReason === 'no_candidates_after_cooldown') && idleTicks >= IDLE_FORCED_TRAVEL_THRESHOLD) {
          // Find nearest location with available encounter entries (using hex distance)
          const agentHex = resolveLocationToHex(graph, locationId);
          let nearestContentLocId: string | null = null;
          let nearestDist = Infinity;
          for (const entry of encounterCache.getAllEntries()) {
            if (entry.locationId === locationId) continue;
            const entryHex = resolveLocationToHex(graph, entry.locationId);
            if (!agentHex || !entryHex) continue;
            const dist = hexDistance(agentHex, entryHex);
            if (dist < nearestDist) {
              nearestDist = dist;
              nearestContentLocId = entry.locationId;
            }
          }

          if (nearestContentLocId && !heldAtAppointment(nearestContentLocId, 'forced_travel')) {
            const didMove = startTravelTo(graph, agentId, actor, locationId, nearestContentLocId, state.tiles, state.tick);

            if (didMove) {
              const destNode = graph.getNode(nearestContentLocId);
              newEvents.push({
                id: `decision_forced_travel_${agentId}_${state.tick}`,
                tick: state.tick,
                type: 'agent_movement',
                message: `${actor.name} grows restless and sets out for ${destNode?.name ?? nearestContentLocId}`,
                significance: 0.3,
              });

              // Timeline: FORCED_TRAVEL event
              appendEvent(agentId, {
                phase: 'IDLE',
                tick: state.tick,
                reason: 'forced_travel',
                idleAction: 'forced_travel',
                driftTarget: destNode?.name ?? nearestContentLocId,
              });

              if (runtime) {
                recordBalanceEvent(runtime, {
                  tick: state.tick,
                  kind: 'encounter_decision',
                  agentId,
                  ...shadowFields,
                  sourceSystem: 'planner',
                  decisionType: 'forced_travel',
                  idleReason,
                  idleAction: 'forced_travel',
                  locationId,
                  locationSubtype: originLocationSubtype,
                  targetLocationId: nearestContentLocId,
                  targetLocationSubtype: getDecisionLocationSubtype(graph, nearestContentLocId),
                  filterCacheSize: ft.cacheSize,
                  filterAfterAwareness: ft.afterAwareness,
                  filterAfterVisibility: ft.afterVisibility,
                  filterAfterPrerequisites: ft.afterPrerequisites,
                  filterAfterThreat: ft.afterThreat,
                  filterAfterCap: ft.afterCap,
                  candidatesBeforeCooldown: rawCandidates.length,
                  candidatesAfterCooldown: candidates.length,
                  rankedEncounterPool,
                  bestScore: topScore,
                  threaded: threadContext.threaded,
                  courtPosition: threadContext.courtPosition,
                });
              }
            }
          }
          // If no reachable content location → agent stays idle (fail-soft)
        }
      }
    } catch {
      // Fail-soft: per-agent error → skip this agent, continue loop
      continue;
    }
  }

  // THR-581: emit the aggregated awareness timing once per tick. Surfaces in the
  // `profile` table / DebugPanel Phases tab as a sub-row of `agent_decision`, so the
  // neighborhood-probe win is attributable to the pre-filter (NFP #2).
  if (profiling) {
    emitPhaseTiming({
      tick: state.tick,
      phase: 'agent_decision_awareness',
      durationMs: awarenessMs,
      summary: `agent_decision_awareness: ${awarenessMs.toFixed(2)}ms across ${actors.length} actors`,
    });
  }

  // Merge premonitions into existing queue (discard stale entries)
  const existingPremonitions = (state.premonitionQueue ?? []).filter(
    p => p.eligibleUntilTick > state.tick,
  );

  return {
    tickEvents: [...state.tickEvents, ...newEvents],
    encounterProgress: [...state.encounterProgress, ...newEncounterProgress],
    unifiedActions: [...state.unifiedActions, ...newUnifiedActions],
    clearanceGateStates: nextClearanceGateStates ?? state.clearanceGateStates,
    premonitionQueue: [...existingPremonitions, ...newPremonitions],
    encounterNoveltyRecord: noveltyRecord,
    ...(accumulatedStrategicState ? { strategicState: accumulatedStrategicState } : {}),
    ...(newMoments.length > 0
      ? { pendingUndertakingMoments: enqueueUndertakingMoments(state.pendingUndertakingMoments, newMoments, state.tick) }
      : {}),
  };
}
