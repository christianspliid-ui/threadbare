/**
 * Unified Action Resolution — progress, collect, resolve, and execute
 * unified actions during the tick pipeline.
 *
 * These functions implement Phases 1-6 of the unified action pipeline:
 *   Phase 1: Progress all active actions (+1 stepProgress)
 *   Phase 2: Collect actions whose current step completed this tick
 *   Phase 3: Contestation detection and resolution (Sprint 4)
 *   Phase 4+5: Resolve and execute GraphOps
 *   Phase 6: Advance completed steps or mark action resolved
 *
 * Phase 7 (idle selection) is in a separate module (Sprint 3E).
 *
 * All functions are pure or take explicit state — no hidden globals.
 */

import { openingColorationReach } from './openingColoration';
import { heldStoryDifficultyRise } from './godsHandWeight';
import { GROUND_HELD_LINE, GROUND_SAYS_WHEN_IT_HELD, readHeldGround } from './heldGround';
import { circleHandScaleFor } from './godsCircle';
import { buildTierUpProse } from './chronicleGrowth';
import type { GameState, TickEvent } from '../types/gameState';
import type { WorldGraph } from './graph';
import type { SphereName } from '../types/index';
import type {
  AftermathVariant,
  EncounterAftermathChange,
  EncounterAftermathReaction,
  EncounterAftermathReactionEffect,
  EncounterAftermathSummary,
  UnifiedAction,
  UnifiedActionOutcome,
  UnifiedActionTemplate,
  StepOutcome,
} from '../types/unifiedAction';
import type { ActionStep, ActionStepOutcomeMetadata, StepCastRecord } from '../types/unifiedAction';
import { applyEncounterAftermathReaction } from './encounterAftermath';
import { buildMeansChange, selectOutcomeEffects, type MeansShiftResult } from './mortalMeans';
import { isLaneQuantity, resolveLaneAnchor, resolveShiftSettlement } from './economyShift';
import { snapshotCastEconomy, diffCastEconomy } from './castEconomyReceipt';
import { resolveSceneHere } from './sceneHere';
import { MORTAL_MEANS_ENABLED, COMMISSION_CAUSE_LINE } from '../data/mortal-means-constants';
import {
  foldActorReputation,
  isLostActionOutcome,
  REPUTATION_FOLD_EPSILON,
  reputationFoldId,
  lostEndingGainCap,
  nextReputationGainGap,
  settleLostEncounterReputation,
  stepReputationParts,
} from './reputationAftermathFold';
import {
  type CauseLineStep,
  type DerivedChange,
  buildAftermathCauseLine,
  outcomeClause,
  outcomeSentence,
  priceRowFor,
  foldGrowthOnLoss,
  lossRowFor,
  factionStandingSentence,
  gateStateSentence,
  growthSentence,
  overviewHighlightPhrase,
  reachDisplayName,
  reputationSentence,
  rewardHarmCauseClause,
  rewardSentence,
  traitGrantedSentence,
} from './aftermathWords';
import type { GraphOp } from '../types/graphOp';
// THR-1964 — a fight step's own title ("First exchange") names it in the cause line.
import { fightStepLabel } from './views/stage/buildOpponentHeaderModel';
import {
  progressUnifiedAction,
  isStepComplete,
  advanceStep,
  terminalActionOutcome,
  sortByPriority,
  resolveStepDefinition,
} from './unifiedActionLifecycle';
import {
  isStepSuccess,
  isStepFailure,
  isActionStepBranch,
  resolveAftermathVariant,
  LOSS_OUTCOMES,
} from '../types/unifiedAction';
import { applyAgentDecidedBranches } from './encounters/branchDecision';
import { applyLossMark, planLossMark } from './lossMark';
import { settleEnemyReturn } from './enemyReturns';
import { applyLossWear, applyCardWear, isHeldMortal } from './lossWear';
import { settleWalksWithHer } from './walksWithHer';
import { offerCardsForWonStory } from './cardDeck';
import { computeCapability, computeCapabilityWithRawBonus } from './domainCapability';
import { getAscendantDomainAffinities } from './ascendant';
import { getGroupOf } from './groups/groupQueries';
import { resolveGroupStep } from './groups/groupResolution';
import {
  collectBandOppositions,
  applyContestConsequences,
  contestedOutcomeFor,
} from './groups/bandOpposition';
import { outcomePinFor, recordOutcomePinVerdict } from './debugOutcomePin';
import type { OutcomeType } from '../types/resolution';
import type { ResolutionInput } from '../types/resolution';
import { executeGraphOps } from './graphOpExecutor';
import { applyFactionGovernanceVerb } from './factionGovernanceVerbs';
import { applyPlantSchism } from './schismPlant';
import { applyAnointSuccessor } from './anointSuccessor';
import { applyImbueItem, applyBestowPower, applyTeachSpell, applyAnointFaction, applyPlantTrap, applyCurseMark } from './ascendantExpression';
import { TEACH_SPELL_RECEIPT_SIGNIFICANCE } from '../data/spell-grant-constants';
import { recordDetectionCrossings } from './orchestrator/phaseDetectionPressure';
import { applyQuintessenceRestore } from './rekindleThread';
import { resolveRebuke } from './rivalRebuke';
import { RIVAL_REBUKE_TEMPLATE_ID } from '../data/rival-rebuke-content';
import { revealBestSecret } from './secretsFavorsConsequences';
import { SCHISM_PENDING_DURATION_TICKS } from '../data/game-config';
import { GATE_DUTY_NUDGE_IDS } from '../data/civic-guard-encounter-content';
import { emitTrace } from './traceBuffer';
import { castRoomLeft, deedBandOf, mandateCastCredit, mandateDeedCredit, mandateDeedSpheres } from './mandateLedger';
import { MANDATE_DEED_STRONG_POINTS } from '../data/game-config';
import { MANDATE_DEED_TITLE, MANDATE_DEED_WAY, mandateCastDeedLine, mandateDeedLine } from '../data/ascendant-bar-content';
import { isWonOutcome, measureWinPaths, storyCountsForLegend, WIN_LEGEND_TARGET, WIN_PATHS_ENABLED } from './winPaths';
import { WIN_PATH_WORDS, goalPaceOf } from '../data/win-path-content';
import { actionGodPaid } from './unifiedActionLifecycle';
import { sphereWord } from '../data/essence-format';
import type { MandateCredit } from '../types/sphereAffinity';
import { progressActionsWithPlayerHolds } from './playerStepHold';
import { enrichProse, gatherNarrativeContext, resolveEncounterTitle } from './proseEnrichment';
import { stepOutcomeToOutcomeBand } from '../data/outcome-band-content';
import { STEP_PROSE_HISTORY_MAX, type CardSwing, type StepProseRecord } from '../types/stepProseRecord';
import { CARD_SWING_LINES, CARD_SWING_PROBE_DRAW } from '../data/nudge-constants';
// THR-2180 — the classifier the Stage's forecast uses, so the frozen word is the
// word the player saw, even at a tier boundary (the encounter-forecast classifier
// uses `<=` there).
import { classifyStepForecastTier } from './stepResolutionCore';
import { FORECAST_TIER_WORDS, oddsMissedLine } from '../data/nudge-stage-content';
import {
  detectContestations,
  resolveContestationPair,
} from './contestation';
import { resolveHexActionFull, isHexTargetId, parseHexTargetId } from './hexActionBridge';
import { buildDiscoveryTickEvent } from './revelationResolver';
import { composeSurveyPeopleProse, buildSurveyCompletedTickEvent } from './surveyProseComposer';
import { computeElderEssenceReward, recordFoundationFinds } from './elderEssenceReward';
import { consumeTreasureMapsAtHex } from './treasureMapConsumption';
import { appendEvent } from './encounterTimeline';
import type { HexMutation } from '../types/hexMutation';
import type { RevelationMutation } from './revelationResolver';
import { applyRevelationMutations } from './revelationResolver';
import { applyEncounterGrowth, recordTierCross, type GrowthResult } from './capabilityGrowth';
import { recordArtifactEncounterPresence } from './artifactTraits';
import { applyChainStageCompletion } from './encounterChains';
import { handleTierPromotion } from './tierPromotion';
import { accruePlayerReachPractice } from './reachPractice';
import type { ControlEffect } from '../types/controlEffect';
import { spawnControlEffect } from './controlEffectSpawn';
import type { SpherePressureEvent } from '../types/sphereAffinity';
import { ACTION_PRESSURE_SUCCESS, ACTION_PRESSURE_FAILURE, GOD_PUSH_ESSENCE_CAP } from '../types/sphereAffinity';
import { castTargetBand, dominionSphereFactor, placeOf, shiftBreakSphere } from './dominion';
import { DOMINION_BREAK_PRESSURE, DOMINION_SHIFT_TEMPLATE_ID } from '../data/dominion-content';
import { resolveRevelationAction, observeRevealChange } from './revelationEmitter';
import { resolvePerceiveRelayAction, PERCEIVE_RELAY_TEMPLATE_IDS } from './ruins/perceiveRelay';
import { getAvatarsOf, getFactionMembershipEdges } from './graphQueries';
import {
  STILLNESS_ESSENCE_REGEN,
  RECEDE_DISCOUNT_FRACTION,
  FOCUS_TIER_BOOST,
  REVEAL_DEVOTION_DELTA,
  REVEAL_FEAR_DELTA,
  REVEAL_AWE_DELTA,
  REVEAL_WAKE_MARK_DURATION,
} from '../data/self-action-constants';
import type { SelfActionTrace, ResolutionInputTrace } from '../types/trace';
import { resolveCritFailureSeverity } from './resolutionScaleAdjust';
// THR-1292 slice 2 — the shared step-resolution library. `resolveUncontestedStep`
// derives its inputs and applies its returns; the ladder itself lives there.
import { resolveStepCore } from './stepResolutionCore';
import type { AscendantProperties } from '../types/influence';
import { computeMaxEssence } from './influence';
import { accumulateImportance, getImportanceDelta, getRarityTier } from './rarity';
import type { TraceEntry } from '../types/trace';
import type { SimulationRuntime } from './simulationRuntime';
import { touchWorld, touchStructure } from './simulationRuntime';
import { createUnifiedActionEventNode } from './encounterEventNode';
import { markWitnessed } from './spotlightPull';
import type { BalanceEvent } from '../types/balanceEval';
import { DEFAULT_REPUTATION } from '../types/disposition';
import { recordBalanceEvent } from './balanceTelemetry';
// THR-1284: the encounter-category predicate and the rarity→threat mapping the
// rest of the encounter stack already shares. Imported rather than re-derived so
// the balance instrument cannot drift from what the game calls an encounter.
import { isEncounterAction } from './chapterArchive';
import { RARITY_TO_THREAT } from './encounterCache';
import { computeOutcomeConsequence } from './outcomeConsequences';
import type { ComplicationContext } from '../types/complication';
import { applyComplicationEffects, type ComplicationEffectsOutcome } from './complicationEffects';
import { doomFeedProse } from './doomFeedProse';
import { getAgentLocationId, getAgentsAtLocation } from './graphQueries';
import { computeStandingModifierTotal } from './resolutionModifiers';
import { stepCastRecordFor, traceStepCastDecided } from './stepCast';
import { resolveCast } from './spellCasting';
import { resolveSpellTemplate } from '../data/spell-templates';
import { processFactionEncounterReputation } from './factionReputation';
import { takeUpCommission } from './factionCommissions';
import { processReputationTally } from './phaseReputationTraits';
import {
  canSpendQuintessence,
  getPushModifier,
  spendQuintessence,
} from './quintessenceActions';
import { isProvingSliceTemplate } from './outcomeConsequences';
import { LOCATION_ACTION_POST_EFFECT_TEMPLATE_IDS } from '../data/unified-action-templates';
import {
  LOC_BLESS_HARVEST_DURATION_TICKS,
  LOC_SICKEN_WELLS_DURATION_TICKS,
  LOC_CURSE_ROADS_DURATION_TICKS,
} from '../data/location-action-constants';
import { INTEL_DIFFICULTY_BONUS } from '../data/agent-behavior-constants';
import {
  emitIntelligenceReferenced,
  findActionableIntelligence,
  reliabilityDescriptor,
} from './intelligence';
import { REWARD_POSITIVE_TAG, drawSeededReward, isHarmfulRewardTemplate, rewardLinkTarget } from './rewardPool';
import { drawLuckRoll } from './luck';
import { recordReward } from './rewardHistory';
import { mulberry32 } from '../lib/prng';
import { mintCompanion } from './companions';
import { buildPredicateContext, collectTestShapers } from './effectResolver';
import { applyClearanceGateStepOutcome, summarizeClearanceGateUpdates } from './clearanceGate';
import { applyFlipTableTriggerWithConfig, matchesStepOutcomeTrigger } from './effectShellRuntime';
import { getEffectiveUnifiedActionChoiceMemory, NUDGE_COMMIT_INTERVENTION_TYPE } from './encounterChoiceMemory';
// THR-773 (Nudge Model WS0): named forecast modifiers + pure band riders.
import {
  cardBandLines,
  CAST_MODIFIER_SOURCE_PREFIX,
  NUDGE_MODIFIER_SOURCE_PREFIX,
  collectHeldTraitIds,
  collectNudgeModifiers,
  formatCardLine,
  priorStepOutcome,
  resolveTraitVariants,
  selectActiveRider,
  sumModifiers,
  sumVariantDifficultyDelta,
} from './encounters/nudges';
import { composeDealtStepFromState, isDealtNudgeId } from './encounters/dealHand';
import type { EncounterChoiceMemory } from '../types/encounter';
import type { ClearanceGateRuntimeState, ClearanceGateState } from '../types/contentShells';
import { getUnifiedTemplateById } from '../data/unified-action-templates';
import { appendDigestEntry, digestAgentName, settleDigestOutcome } from './digestBuffer';
import { snapshotCastTarget, snapshotTargetChanges, targetSideChanges, castDigestEntry } from './castTargetChanges';
import { castStepFoundNoHold } from './castInfluenceDrift';
import { realmBorderMap } from './realmBorderMap';
import { resolvePrayerCast } from './prayers';
import { holdingBlessingReceipt } from './godsStake';
import { isNotableEntry } from './attentionTier';
import type { DigestEntry } from '../types/attention';
import {
  checkAndFireActionTriggers,
  ladderEventsFor,
  type ActionTriggerContext,
  type ActionTriggerResult,
} from './effects/actionTrigger';
import { applyActionTriggerPayloads } from './effects/actionTriggerPayloads';
import type { ActionTriggerEvent, EffectRuntimeState } from '../types/effects';
import { collectAttachmentEffects } from './effects/effectWalker';
import { spendConsumableCharges } from './effects/consumableCharges';
import { tierScaledDifficulty } from './targetTierScaling';
import {
  fightComplicationScope,
  fightRoleOf,
  isActionOnFightStep,
  resolveFightStepInputs,
  stepScaleFor,
} from './fights/fightStepInputs';
import { FIGHT_ENCOUNTER_TYPE, FIGHT_RESULT_ACTION_OUTCOME } from '../data/fight-constants';
import type { FightEndReason, FightStepInputs, OpponentFightRoll } from '../types/fight';
import { rollOpponentSide } from './fights/opposedRoll';
import {
  applyFightStepResult,
  checkFightContinuation,
  fightStateForNoRollEnd,
} from './fights/fightState';
import { finalizeFightEnd } from './fights/fightOutcome';
import { raiseFightEnded } from './fights/fightEvents';
import type { ReachDomain } from '../types/traits';
import type { FightStepTrace } from '../types/traces/fight-traces';
import { isLocationNode, isPlaceNode, resolveToParentLocation } from './sublocationShape';
import {
  PLAYER_CAST_VARIANCE_ENABLED,
  PLAYER_CAST_PUSH_ENABLED,
  ascendantCastRawBonus,
} from '../data/player-cast-constants';

/**
 * How much a resolved card's price multiplies its sphere push (THR-2094 Decision 2).
 * Only the god's casts scale: `min(cap, max(1, essenceCost))`. Mortal and rival casts,
 * and a missing or zero price, are 1.
 */
export function godPushScale(
  isGodCast: boolean,
  essenceCost: number | undefined,
  cap: number = GOD_PUSH_ESSENCE_CAP,
): number {
  if (!isGodCast) return 1;
  const cost = typeof essenceCost === 'number' && Number.isFinite(essenceCost) ? essenceCost : 1;
  return Math.max(1, Math.min(cap, Math.max(1, cost)));
}

// ─── Phase 1: Progress ──────────────────────────────────────────

/**
 * Increment stepProgress by 1 for all active (unresolved) unified actions.
 * Returns a new array — no mutation.
 */
export function progressAllActions(
  actions: readonly UnifiedAction[],
): UnifiedAction[] {
  return actions.map((a) => progressUnifiedAction(a));
}

// ─── Phase 2: Collect Completions ───────────────────────────────

/**
 * Find all actions whose current step completed this tick
 * (stepProgress >= stepDuration after progression).
 */
export function collectCompletions(
  actions: readonly UnifiedAction[],
): UnifiedAction[] {
  return actions.filter((a) => !a.resolved && isStepComplete(a));
}

// ─── Phase 4+5: Resolve and Execute ─────────────────────────────

/**
 * Resolve a single uncontested action step.
 *
 * Uses the existing resolution system: computes domain capability
 * for the step's reach, then resolves via sigmoid → d100.
 *
 * Returns the step outcome and which GraphOps to execute.
 */
export interface StepResolutionResult {
  outcome: StepOutcome;
  /** Phase 3: The raw outcome from the shared resolver, before any mapping. */
  rawOutcome: OutcomeType;
  opsToExecute: readonly GraphOp[];
  capability: number;
  probability: number;
  roll: number;
  /** Phase 3: Whether a push was attempted and the Q cost */
  pushAttempted: boolean;
  pushCost: number;
  /** Phase 3: Whether a resist was attempted, succeeded, and the Q cost */
  resistAttempted: boolean;
  resistSucceeded: boolean;
  resistCost: number;
  /** Phase 3: The outcome before resist downgrade, if resist happened */
  preResistOutcome?: StepOutcome;
  /**
   * THR-1537 (plan doc §3c) — the reach and difficulty this step actually
   * resolved at, set on fight steps only. The phase loop passes them on to
   * `executeStepResult`, whose post-roll readers (growth, promotion, charges,
   * step prose, telemetry, the event node) read these rather than the authored
   * `step.reach` / `step.difficulty`. Absent ⇒ the authored values, as before.
   */
  reach?: ReachDomain;
  difficulty?: number;
  /**
   * THR-1538 (plan doc §1) — set when a fight step ends the fight **without a
   * roll**: its opponent never bound, died, or no longer shares the fighter's
   * hex. The band fields above then hold inert zeros that nothing on this route
   * reads; `executeStepResult` takes its no-roll branch instead.
   */
  fightEnd?: { reason: FightEndReason };
  /**
   * THR-1670 — the step's cast record (cast or declined), when the roller wields a
   * deliberate spell. The phase loop hands it to `executeStepResult`, which
   * resolves the cast on the band and stores the record on the action.
   */
  stepCast?: StepCastRecord;
  /**
   * THR-1556 (duels plan doc §1) — on a duel step, the opponent's synthesized
   * roll, drawn on its own stream right after the fighter's. Transient: the phase
   * loop hands it to `executeStepResult`, and only its band is ever stored.
   */
  opponentRoll?: OpponentFightRoll;
  /** What the god's played cards did to this roll ({@link cardSwingFor}); absent when nothing. */
  cardSwing?: CardSwing;
  /** The held place whose ground turned this roll ({@link groundSwingFor}); absent when it did not. */
  groundHeld?: string;
  /** The chance this roll would have met with the cards taken out ({@link cardFreeProbe}); absent when no card was played. */
  cardFreeProbability?: number;
}

/**
 * Phase 3: map the shared resolver's `OutcomeType` to a `StepOutcome`.
 *
 * THR-1292 slice 2 — the implementation moved to `stepResolutionCore.ts` so that
 * the band ladder has exactly one definition across both callers. Re-exported
 * from here because `encounter.ts` and `meetingEncounter.ts` already import it at
 * this path; re-exporting keeps that additive (NFP #6) while leaving one
 * implementation, which is what the slice's contract test pins.
 */
export { mapResolverOutcomeToStep } from './stepResolutionCore';

/**
 * THR-1543 — everything `resolveUncontestedStep` derives from the action, the
 * template and the graph before it calls the step core: the step's reach, scale
 * and difficulty (a fight step's from its opponent's card), the company answer,
 * capability, the test shapers, the push, and the one modifier total.
 *
 * Extracted so the roll and the debug forecast probe (`previewStepProbability`)
 * share one derivation — the fight block's promise is that the odds shown are the
 * odds rolled (plan doc §3b), and a probe that re-derived them would only prove it
 * agreed with itself. `dryRun` prices the push without spending it and skips the
 * intelligence trace; nothing else differs, and it draws no rng either way.
 */
function deriveStepRollInputs(
  action: UnifiedAction,
  template: UnifiedActionTemplate,
  state: GameState,
  step: ActionStep,
  dryRun: boolean,
  /**
   * THR-1670 — the step's recorded cast. Rides the roller's standing read (the
   * fighter's, on a fight step) as one named `spell` contribution. Absent when the
   * pre-card probability itself is being derived.
   */
  stepCast?: StepCastRecord,
) {
  // THR-1537 — a fight step is rated against its opponent. One pure function
  // derives its reach, difficulty, scale and the fighter's named terms, for this
  // roll and (FB7) for the attended forecast, so the odds shown are the odds
  // rolled. Undefined for every ordinary step, which keeps them byte-identical.
  const fightInputs = resolveFightStepInputs(state, action, step, template, stepCast);
  const stepReach = fightInputs?.reach ?? step.reach;
  const stepScale = fightInputs ? fightInputs.scale : template.scale;

  let effectiveDifficulty = fightInputs?.difficulty ?? step.difficulty;
  // THR-1073: a step may price its difficulty from the target's attachment tier,
  // so advancing Mythic→Legendary rolls against the authored hard number rather
  // than the tier-1 one every advancement used to share. The table lives in
  // `attachment-tier-content.ts` (NFP #1) — nothing numeric is decided here.
  if (!fightInputs && step.difficultyContext === 'target_tier_scaled') {
    effectiveDifficulty = tierScaledDifficulty(step, state.graph.getNode(action.targetId)?.properties);
  }
  if (!fightInputs && step.difficultyContext === 'intel_sensitive') {
    const targetNode = state.graph.getNode(action.targetId);
    const locationId = targetNode?.type === 'location'
      ? action.targetId
      : (getAgentLocationId(state.graph, action.actorId) ?? action.targetId);
    const locationNode = state.graph.getNode(locationId);
    const region = typeof locationNode?.properties?.region === 'string'
      ? locationNode.properties.region
      : typeof locationNode?.properties?.regionId === 'string'
        ? locationNode.properties.regionId
        : undefined;
    const intelMatch = findActionableIntelligence(state, action.actorId, {
      templateId: action.templateId,
      locationId,
      targetAgentId: targetNode?.type === 'actor' ? action.targetId : undefined,
      region,
    });
    if (intelMatch) {
      const band = reliabilityDescriptor(intelMatch.reliability);
      const weight = band === 'reliable' ? 1 : band === 'uncertain' ? 0.5 : 0;
      if (weight > 0) {
        effectiveDifficulty = Math.max(0, step.difficulty + INTEL_DIFFICULTY_BONUS * weight);
        if (!dryRun) {
          emitIntelligenceReferenced(state.tick, action.actorId, intelMatch.recordId, 'difficulty_modifier', {
            templateId: action.templateId,
            intelCategory: intelMatch.category,
          });
        }
      }
    }
  }

  // THR-74: Company substitution. When the actor belongs to an active company
  // and the template is group-eligible, the companion best suited to *this
  // step's* reach steps forward, and the rest of the company contributes a
  // capped assist. The nominal actor stays the action's owner throughout —
  // encounter/awareness systems never meet a positionless group node, and every
  // downstream consumer of `action.actorId` is unaffected.
  //
  // Fail-soft: `resolveGroupStep` returns undefined for a disbanded or emptied
  // company, and the whole lookup is skipped for a template without the 'group'
  // affinity, so the individual path below is the default in every other case.
  //
  // THR-1537 — fight steps skip it: the named fighter always rolls, and company
  // help counts once, through the Company advantage (FB7), never twice.
  const groupNode = getGroupOf(state.graph, action.actorId);
  const groupStep = !fightInputs && groupNode && (template.actorAffinities ?? []).includes('group')
    ? resolveGroupStep(state.graph, groupNode.id, step.reach, action.actorId)
    : undefined;

  // Compute domain capability for this step's reach — the acting member's when a
  // company answered, the actor's own otherwise.
  //
  // THR-728: a player cast adds the ascendant's innate divine aptitude, which is
  // not a term the shared raw score walks (see `ascendantCastRawBonus` for the
  // measured why). Player-path only — the mortal branch is untouched.
  const capabilityNodeId = groupStep?.actingMemberId ?? action.actorId;
  const capability = action.source === 'player'
    ? computeCapabilityWithRawBonus(
      state.graph,
      capabilityNodeId,
      stepReach,
      ascendantCastRawBonus(
        getAscendantDomainAffinities(state.graph, capabilityNodeId)?.[stepReach],
      ),
    )
    : computeCapability(state.graph, capabilityNodeId, stepReach);

  // THR-1748: the target's Dominion band sets the odds of a **player** cast only — a
  // mortal never rolls on the god's band. 0 while DOMINION_PRICES_LIVE is false
  // (§ Decided 13): the card chip that explains it ships with THR-1750.
  const sphereFactor = action.source === 'player'
    ? dominionSphereFactor(castTargetBand(state.graph, state.ascendantId, action.targetId), action.source)
    : 0;
  // THR-1537 — a fight step's context says "combat", so an `in_combat` shaper
  // works on a clash the card moved off Iron.
  const predicateContext = buildPredicateContext(
    state.graph, action.actorId, stepReach, fightInputs ? FIGHT_ENCOUNTER_TYPE : undefined,
  );
  const testShapers = collectTestShapers(
    state.graph,
    action.actorId,
    stepReach,
    predicateContext,
    state.effectStates,
  );

  // Phase 3: Push — risky actions attempt to spend quintessence for better odds.
  // The actor node must be resolvable and the template must be push-eligible.
  let pushModifier = 0;
  // THR-1121 — the step's choice memory is **no longer read here**. It was
  // the application site of the paid RNG modifier: a choice priced in essence
  // bought a flat addition to the roll's odds, on the same additive channel as
  // push and the company assist. The Nudge Model pivot (THR-773/WS0) rejects
  // exactly that trade — the god nudges the fiction, fate picks the outcome — so
  // there is no longer any surface that sells odds, and this was the last thing
  // reading the price as one.
  //
  // The choice memory itself stays: `resolveInterveneChoice` writes it, and
  // `resolveAftermathVariant` keys authored endings off `choiceId` via
  // `aftermathConfig.branchOnStep` (THR-989 — 30 of 34 variant-carrying templates
  // depend on it). An authored choice therefore still costs essence and still
  // decides which ending is reached; what it no longer does is move the roll.
  // Per-card forecast movement now lives on the *named* `nudge:<id>` channel
  // below, which the stage renders as words rather than percentages.
  let pushEvent: import('../types/quintessence').QuintessenceEvent | null = null;
  // THR-728: push is mortal-only. It spends the actor's quintessence pre-roll, and
  // the ascendant has no place in that economy.
  const pushAllowed = PLAYER_CAST_PUSH_ENABLED || action.source !== 'player';
  if (pushAllowed && isPushEligible(action.templateId) && (fightInputs?.difficulty ?? step.difficulty) >= 0.3) {
    const actorNode = state.graph.getNode(action.actorId);
    if (actorNode && canSpendQuintessence(actorNode, 'push')) {
      pushModifier = getPushModifier(actorNode);
      // A dry run (the forecast probe) prices the push without spending it.
      if (!dryRun) pushEvent = spendQuintessence(actorNode, 'push', `action_push_${action.templateId}`, state.tick);
    }
  }

  // Phase 2: Use shared resolution service.
  // Unified action difficulty is already normalized (0..1) — pass through directly.

  // THR-773: nudges the player committed to this step, plus any trait variants
  // the acting agent's traits switch on, contribute *named* forecast modifiers
  // (`nudge:<id>` / `trait:<id>`). They ride the same additive channel as push
  // and the company assist, so one modifier total feeds scale adjustment, the
  // probability floor, and the trace. Absent `activeNudges` and absent
  // `traitVariants` both sum to 0, leaving the pre-nudge path byte-equivalent.
  const nudgeTraitVariants = template.traitVariants?.length
    ? resolveTraitVariants(template, collectHeldTraitIds(state.graph, action.actorId))
    : [];
  // THR-892 — a carryover line declared for the band the *previous* step landed on
  // rides the same named channel as `carryover:<outcome>`. Zero new rng: the draw
  // it reads happened last step.
  const nudgeModifiers = collectNudgeModifiers(
    step,
    action.activeNudges,
    nudgeTraitVariants,
    priorStepOutcome(action),
    // THR-1179 — a Stumble attributes its delta to the cast member it works
    // against, which is only resolvable from this action's own bindings.
    action.supportBindings,
    // The god's circle: a held mortal inside it takes the god's cards harder; the hand shows the same.
    circleHandScaleFor(state, action.actorId),
  );
  const nudgeModifierTotal = sumModifiers(nudgeModifiers);
  // The played cards' own share of that total (a Stumble's delta is sourced from
  // the cast member it works against), so the roll can be asked again without them.
  const cardModifierTotal = sumModifiers(nudgeModifiers.filter(m =>
    m.source.startsWith(NUDGE_MODIFIER_SOURCE_PREFIX) || m.source.startsWith(CAST_MODIFIER_SOURCE_PREFIX)));
  // A trait variant may also ease (or steepen) the step itself, before the
  // scale adjustment below reads the difficulty.
  const variantDifficultyDelta = sumVariantDifficultyDelta(nudgeTraitVariants);
  if (variantDifficultyDelta !== 0) {
    effectiveDifficulty = Math.max(0, Math.min(1, effectiveDifficulty + variantDifficultyDelta));
  }
  // A story step that waits for the god is harder; the forecast adds the same (godsHandWeight.ts).
  const heldRise = heldStoryDifficultyRise(state.graph, action.actorId, template, step, state.doomClock?.progress);
  if (heldRise !== 0) effectiveDifficulty = Math.max(0, Math.min(1, effectiveDifficulty + heldRise));

  // THR-74: the company's assist + cohesion bonus rides the same additive
  // channel as push, so scale adjustment, the probability floor, and the trace
  // all see one consistent modifier total. (THR-1121 removed the intervention
  // boost from this sum — see the note at `rememberedChoice` above.)
  //
  // THR-1537 — a fight step's named terms (the fighter's standing modifiers) ride
  // it too. Zero for every ordinary step.
  //
  // THR-1535 — an ordinary step now reads the roller's standing modifiers (items,
  // conditions, the effect family, terrain, place conditions, sphere alignment):
  // the same total the attended forecast has always shown. Read for whoever rolls
  // (the company's acting member when one answered), and never for a fight step,
  // whose standing is already inside `fightInputs.modifierTotal` — one read per step.
  const standingModifierTotal = fightInputs
    ? 0
    : computeStandingModifierTotal(
      state.graph, capabilityNodeId, stepReach, template.sphereAffinity, state.effectStates, stepCast,
    );
  const totalActionModifiers = pushModifier + (groupStep?.totalBonus ?? 0)
    + nudgeModifierTotal + (fightInputs?.modifierTotal ?? 0) + standingModifierTotal;

  return {
    fightInputs,
    stepReach,
    stepScale,
    effectiveDifficulty,
    groupNode,
    groupStep,
    capability,
    sphereFactor,
    testShapers,
    pushEvent,
    standingModifierTotal,
    totalActionModifiers,
    cardModifierTotal,
  };
}

/** The step core's input, built from the derived roll inputs (shared by the roll and the probe). */
function buildStepCoreInput(
  action: UnifiedAction,
  step: ActionStep,
  state: GameState,
  inputs: ReturnType<typeof deriveStepRollInputs>,
  pinnedBand: ReturnType<typeof outcomePinFor>,
): Parameters<typeof resolveStepCore>[0] {
  const {
    stepReach, capability, effectiveDifficulty, stepScale, totalActionModifiers,
    testShapers, sphereFactor, pushEvent,
  } = inputs;
  return {
    actorId: action.actorId,
    reach: stepReach,
    capability,
    difficulty: effectiveDifficulty,
    scale: stepScale,
    actionModifiers: totalActionModifiers,
    testShapers,
    sphereFactor,
    variancePolicy: action.source === 'player' ? 'player' : 'agent',
    quintessencePolicy: 'spend-intent',
    resistEligible: isResistEligible(action.templateId),
    resistActor: state.graph.getNode(action.actorId) ?? undefined,
    resistSourceLabel: action.templateId,
    pushIntent: pushEvent,
    // Rider *selection* reads the nudge registry, so it stays caller-side; the
    // core owns only where in the order the rider is applied.
    bandRider: selectActiveRider(step, action.activeNudges, action.templateId),
    bandOverride: pinnedBand,
    tick: state.tick,
    sourceLabel: 'unified_action',
  };
}

/**
 * THR-1670 (power runtime S2.1) — does the mortal whose capability this step reads
 * cast a spell on it? Pure: it reads the graph and writes nothing, so the attended
 * forecast and the roll ask the same question and get the same answer.
 *
 * The pre-card probability is this step's own derivation and step core with **no
 * god card** and no cast — capability, standing modifiers, company, push priced but
 * not spent — so the decision reads no nudge (lane decision 2). It is computed only
 * when a spell could actually go off.
 *
 * `null` for a player cast, a step that would not roll, and every roller who wields
 * no deliberate spell — nothing to record, nothing to trace.
 */
export function decideStepCast(
  action: UnifiedAction,
  template: UnifiedActionTemplate,
  state: GameState,
  resolvedStep?: ActionStep,
): StepCastRecord | null {
  try {
    if (action.source === 'player') return null;
    const step = resolvedStep ?? composeDealtStepFromState(
      resolveStepDefinition(template, action.currentStep, action.choiceHistory, action.climaxFit),
      state,
    ).step;
    if (!step || step.difficulty === 0 || checkFightContinuation(state, action, step)) return null;
    const fightInputs = resolveFightStepInputs(state, action, step, template);
    const groupNode = !fightInputs ? getGroupOf(state.graph, action.actorId) : undefined;
    const groupStep = groupNode && (template.actorAffinities ?? []).includes('group')
      ? resolveGroupStep(state.graph, groupNode.id, step.reach, action.actorId)
      : undefined;
    const casterId = groupStep?.actingMemberId ?? action.actorId;
    const targetIsActor = !!action.targetId && state.graph.getNode(action.targetId)?.type === 'actor';
    const site = {
      reach: fightInputs?.reach ?? step.reach,
      ...(step.fightRole ? { fightRole: step.fightRole } : {}),
      ...(fightInputs?.opponentId
        ? { targetNodeId: fightInputs.opponentId }
        : targetIsActor ? { targetNodeId: action.targetId } : {}),
    };
    return stepCastRecordFor(state, casterId, site, () => {
      const probe = { ...action, activeNudges: [] as string[] };
      const inputs = deriveStepRollInputs(probe, template, state, step, true, undefined);
      return resolveStepCore(buildStepCoreInput(probe, step, state, inputs, undefined), () => 0.5).probability;
    });
  } catch {
    return null; // NFP #4 — a decision that cannot be made is no cast
  }
}

/**
 * THR-1670 — the step's cast record: the one already written for this step, else
 * the pure decision. The forecast and the roll both read through here.
 */
export function stepCastFor(
  action: UnifiedAction,
  template: UnifiedActionTemplate,
  state: GameState,
  resolvedStep?: ActionStep,
): StepCastRecord | undefined {
  return action.stepCasts?.[action.currentStep] ?? decideStepCast(action, template, state, resolvedStep) ?? undefined;
}

/**
 * THR-1670 — resolve a recorded step cast on the band the step landed on, through
 * S1's one resolver. The god's cards bent that band, so the cast is nudgeable with
 * no new surface. Returns the record with its outcome half filled (a declined
 * record passes through untouched), or undefined when there is no record.
 *
 * Fail-soft (NFP #4): `resolveCast` catches its own throws and reports
 * `refused: 'error'`; a refusal here means the step resolved as if uncast.
 */
function resolveStepCastOnBand(
  state: GameState,
  action: UnifiedAction,
  record: StepCastRecord | undefined,
  band: StepOutcome,
  tick: number,
): StepCastRecord | undefined {
  if (!record || record.decision !== 'cast' || !record.spellId) return record;
  const spell = resolveSpellTemplate(state.graph, record.spellId);
  if (!spell) return { ...record, band, landed: false, refused: 'no_spell_template' };
  const result = resolveCast(state, {
    casterId: record.casterId,
    spell,
    band,
    ...(record.targetId ? { targetId: record.targetId } : {}),
    ...(record.filterRejected ? { filterRejected: record.filterRejected } : {}),
    tick,
    site: 'step',
    siteRef: `${action.actionId}:${action.currentStep}`,
    recordCrossings: recordDetectionCrossings,
  });
  return {
    ...record,
    band,
    landed: result.landed,
    ...(result.refused ? { refused: result.refused } : {}),
    writes: result.writes.map(w => ({ ...w })),
    ...(result.backlash?.narrative ? { backlashProse: result.backlash.narrative } : {}),
  };
}

/**
 * THR-1670 — a cast line's words, frozen at resolution. The cast vocabulary is
 * `{actor}` (the caster, who may be a company's acting member rather than the
 * action's owner) and `{target}` (who the spell was aimed at); both are filled
 * from the record, and any other brace is dropped rather than rendered (Law 43).
 */
function freezeCastLine(state: GameState, template: string | undefined, record: StepCastRecord): string | undefined {
  if (!template) return undefined;
  const nameOf = (id: string | undefined) => (id ? state.graph.getNode(id)?.name : undefined) ?? '';
  return template
    .replace(/\{actor\}/g, nameOf(record.casterId))
    .replace(/\{target\}/g, nameOf(record.targetId) || 'them')
    .replace(/\{[^}]*\}/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim() || undefined;
}


/**
 * Did the god's played cards change how this step landed? The same roll is asked
 * again with the cards taken out of the hand: no card modifier, no card rider.
 *
 * - `'turned'` — the step held, and without the cards it would have failed.
 * - `'cost'` — the step failed, and without the cards it would have held.
 *
 * Undefined when no card was played, when the cards changed nothing, and when the
 * question cannot be asked (fail-soft). Pure: the core mutates nothing, the push
 * is not priced twice, and the mortal's own resist is left out of the second
 * asking, so a `'turned'` step is one the roll alone would have lost.
 */
export function cardSwingFor(
  action: UnifiedAction,
  step: ActionStep,
  state: GameState,
  rollInputs: ReturnType<typeof deriveStepRollInputs>,
  roll: number,
  outcome: StepOutcome,
): CardSwing | undefined {
  const bare = cardFreeProbe(action, step, state, rollInputs, roll)?.outcome;
  if (bare === undefined) return undefined;
  if (!isStepFailure(outcome) && isStepFailure(bare)) return 'turned';
  if (isStepFailure(outcome) && !isStepFailure(bare)) return 'cost';
  return undefined;
}

/**
 * Did held ground change how this step landed? The same roll is asked again with the
 * ground's ease taken out of the difficulty. Returns the held place's name when the step
 * held and would have failed without it; undefined otherwise (and fail-soft). The map's
 * one effect on a story, said where the story is read (`GROUND_SAYS_WHEN_IT_HELD`).
 */
export function groundSwingFor(
  action: UnifiedAction,
  template: UnifiedActionTemplate,
  step: ActionStep,
  state: GameState,
  rollInputs: ReturnType<typeof deriveStepRollInputs>,
  roll: number,
  outcome: StepOutcome,
): string | undefined {
  if (!GROUND_SAYS_WHEN_IT_HELD || isStepFailure(outcome)) return undefined;
  // A fitted step (a climax, the held floor's lift) was fitted with the ground already in its
  // forecast: off that ground the fit would have eased it to the same chance, so nothing is claimed.
  if (action.climaxFit?.stepIndex === action.currentStep && action.climaxFit.fitted) return undefined;
  try {
    const progress = state.doomClock?.progress;
    const taken = heldStoryDifficultyRise(state.graph, action.actorId, template, step, progress, true)
      - heldStoryDifficultyRise(state.graph, action.actorId, template, step, progress);
    if (!(taken > 0)) return undefined;
    const bareInputs = { ...rollInputs, effectiveDifficulty: Math.min(1, rollInputs.effectiveDifficulty + taken) };
    const bare = resolveStepCore(
      { ...buildStepCoreInput(action, step, state, bareInputs, undefined), resistEligible: false, luckRoll: roll },
      () => CARD_SWING_PROBE_DRAW,
    );
    if (!isStepFailure(bare.outcome)) return undefined;
    const reading = readHeldGround(state.graph, state.ascendantId, action.actorId);
    return reading?.on ? reading.place.placeName : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The same roll asked with the god's cards taken out: the band it would have
 * landed on and the chance it would have rolled against. Read by
 * {@link cardSwingFor} and by the fate needle, which draws the cards' share of
 * the chance as the bright (or red) slice the needle can land in. Undefined
 * when no card was played or the question cannot be asked (fail-soft).
 */
export function cardFreeProbe(
  action: UnifiedAction,
  step: ActionStep,
  state: GameState,
  rollInputs: ReturnType<typeof deriveStepRollInputs>,
  roll: number,
): { outcome: StepOutcome; probability: number } | undefined {
  if ((action.activeNudges?.length ?? 0) === 0) return undefined;
  try {
    const bareAction = { ...action, activeNudges: [] as string[] };
    const bareInputs = {
      ...rollInputs,
      pushEvent: null,
      totalActionModifiers: rollInputs.totalActionModifiers - rollInputs.cardModifierTotal,
    };
    const bare = resolveStepCore(
      { ...buildStepCoreInput(bareAction, step, state, bareInputs, undefined), resistEligible: false, luckRoll: roll },
      () => CARD_SWING_PROBE_DRAW,
    );
    return { outcome: bare.outcome, probability: bare.probability };
  } catch {
    return undefined; // NFP #4 — a question that cannot be asked is no claim
  }
}

/**
 * THR-1543 (fight block §3b) — the probability the resolver would roll this
 * step's d100 against right now, without rolling: the same derivation and the
 * same step core, with the push priced but not spent and no trace emitted.
 * `activeNudges` overrides the committed hand (the "with a card selected" probe).
 * Undefined for a step that would not roll (no step, a fight's no-roll end, a
 * difficulty-0 or auto-success step). The debug bridge's forecast-equality
 * assertion is its reader; nothing on the tick path calls it.
 */
export function previewStepProbability(
  action: UnifiedAction,
  template: UnifiedActionTemplate,
  state: GameState,
  activeNudges?: readonly string[],
): number | undefined {
  const probeAction = activeNudges ? { ...action, activeNudges: [...activeNudges] } : action;
  const step = composeDealtStepFromState(
    resolveStepDefinition(template, probeAction.currentStep, probeAction.choiceHistory, probeAction.climaxFit),
    state,
  ).step;
  if (!step || checkFightContinuation(state, probeAction, step)) return undefined;
  if (step.difficulty === 0) return undefined;
  if (!PLAYER_CAST_VARIANCE_ENABLED && probeAction.source === 'player') return undefined;
  const inputs = deriveStepRollInputs(
    probeAction, template, state, step, true, stepCastFor(probeAction, template, state, step),
  );
  // The core draws the d100 (and a resist) from the rng; any value serves, since
  // only the probability — fixed before the roll — is read.
  const core = resolveStepCore(buildStepCoreInput(probeAction, step, state, inputs, undefined), () => 0.5);
  return core.probability;
}

export function resolveUncontestedStep(
  action: UnifiedAction,
  template: UnifiedActionTemplate,
  state: GameState,
  rng: () => number,
): StepResolutionResult {
  // THR-1247 — re-derive the dealt fill before anything reads the hand.
  //
  // `resolveStepDefinition` returns the *authored* nudges only, and every reader
  // below (`collectNudgeModifiers`, `selectActiveRider`, `dispatchNudgeCommitments`,
  // `collectNudgeBandProse`) resolves a committed id against that list, skipping
  // what it cannot find. Without this line a dealt card the player paid for would
  // contribute no delta, no rider, no cost channel, no grant and no band prose —
  // shown, charged, and inert.
  //
  // Sound because dealing is pure and zero-PRNG: the same repertoire and the
  // same declaration yield the same cards here as they did on the render path.
  // A step with no `deal` comes back by reference, so this is a no-op for every
  // shipped template.
  const step = composeDealtStepFromState(
    resolveStepDefinition(template, action.currentStep, action.choiceHistory, action.climaxFit),
    state,
  ).step;
  const noPushResist = { pushAttempted: false, pushCost: 0, resistAttempted: false, resistSucceeded: false, resistCost: 0 };

  if (!step) {
    return { outcome: 'failure', rawOutcome: 'failure', opsToExecute: [], capability: 0, probability: 0, roll: 0, ...noPushResist };
  }

  // THR-1538 (plan doc §1) — a fight whose opponent never bound, has died, or no
  // longer shares the fighter's hex ends here, before any roll. The band fields
  // are inert: `executeStepResult` takes its no-roll branch on `fightEnd`, which
  // records no `StepOutcome`, runs no consequence and grants no growth.
  const fightEndReason = checkFightContinuation(state, action, step);
  if (fightEndReason) {
    return {
      outcome: 'failure', rawOutcome: 'failure', opsToExecute: [], capability: 0, probability: 0, roll: 0,
      ...noPushResist,
      fightEnd: { reason: fightEndReason },
    };
  }

  // THR-1030 — the outcome-band review pin (`?outcome=<band>`). Read once here so
  // the two auto-success early returns below honour it too; a reviewer asking for
  // `critical_failure` on a divine action must not be handed a silent success.
  // In the main path it is applied at the *tail*, after the roll and every floor,
  // so the resolution genuinely runs and the trace stays honest.
  const pinnedBand = outcomePinFor(action.templateId);

  // Divine actions (difficulty 0) always succeed
  if (step.difficulty === 0) {
    const outcome = pinnedBand ?? 'success';
    const ops = isStepSuccess(outcome) ? step.onSuccess : step.onFailure;
    return { outcome, rawOutcome: 'success', opsToExecute: ops, capability: 1, probability: 1, roll: 0, ...noPushResist };
  }

  // THR-728: player casts roll the same ladder mortals do — but never below the
  // floor applied at the tail of this function. With the master switch off, the
  // pre-THR-728 auto-success early-return is restored verbatim (one-flag revert).
  if (!PLAYER_CAST_VARIANCE_ENABLED && action.source === 'player') {
    const outcome = pinnedBand ?? 'success';
    const ops = isStepSuccess(outcome) ? step.onSuccess : step.onFailure;
    return { outcome, rawOutcome: 'success', opsToExecute: ops, capability: 1, probability: 1, roll: 0, ...noPushResist };
  }

  // THR-1670 — the step cast, decided once (the forecast asked the same pure
  // question at step open) and traced the first time it is decided.
  const recordedCast = action.stepCasts?.[action.currentStep];
  const stepCast = recordedCast ?? decideStepCast(action, template, state, step) ?? undefined;
  if (stepCast && !recordedCast) traceStepCastDecided(state.tick, action.actionId, action.currentStep, stepCast);

  const rollInputs = deriveStepRollInputs(action, template, state, step, false, stepCast);
  const {
    fightInputs, stepScale, effectiveDifficulty, groupNode, groupStep, capability, pushEvent,
  } = rollInputs;

  // ── THR-1292 slice 2: the band ladder is no longer implemented here ──
  //
  // Everything above derives the core's inputs from the action, the template and
  // the graph (THR-1543: in `deriveStepRollInputs`, shared with the forecast
  // probe). Everything below applies what the core hands back. The core owns
  // scale adjustment → d100 → floors → band mapping → resist → rider → debug pin,
  // and it owns them for the undertaking caller too, so there is exactly one
  // implementation of the six-band ladder in the engine.
  //
  // It mutates nothing: quintessence comes back as `spendIntents` for this
  // function to queue, and telemetry comes back as `tracePayload` for this
  // function to emit. Push stays caller-side because it is pre-roll and draws no
  // rng — see the asymmetry note in `stepResolutionCore.ts`'s header.
  // The player's own mortals roll from their luck bag (Game Design Law 4). Dealt
  // here, at the live roll only — the forecast probes above never advance the bag.
  const luckRoll = drawLuckRoll(state.graph, state.seed, state.ascendantId, action.actorId, state.tick);
  const core = resolveStepCore({ ...buildStepCoreInput(action, step, state, rollInputs, pinnedBand), luckRoll }, rng);

  const trace = core.tracePayload;

  const cardSwing = pinnedBand
    ? undefined
    : cardSwingFor(action, step, state, rollInputs, core.roll, core.outcome);
  const groundHeld = pinnedBand ? undefined : groundSwingFor(action, template, step, state, rollInputs, core.roll, core.outcome);
  // The fate needle's card slice: the chance the roll would have met without the cards.
  const cardFreeProbability = pinnedBand
    ? undefined
    : cardFreeProbe(action, step, state, rollInputs, core.roll)?.probability;

  // THR-451 Phase A: full resolution input telemetry. Emitted here rather than in
  // the library, per the returns-only contract shared with `resolutionService`.
  emitTrace({
    category: 'resolution.input',
    tick: state.tick,
    actorId: action.actorId,
    templateId: action.templateId,
    scale: stepScale ?? 'regional',
    // THR-1578: additive — the reach the step rolled on.
    ...(rollInputs.stepReach ? { reach: rollInputs.stepReach } : {}),
    // THR-1535: additive — the standing-modifier share of `actionModifiers`.
    ...(rollInputs.standingModifierTotal !== 0 ? { standingModifiers: rollInputs.standingModifierTotal } : {}),
    capability: trace.capability,
    difficulty: trace.difficulty,
    rawDifficulty: trace.rawDifficulty,
    scaleOffsetApplied: trace.scaleOffsetApplied,
    sphereFactor: trace.sphereFactor,
    actionModifiers: trace.actionModifiers,
    influenceNudge: trace.influenceNudge,
    probability: trace.probability,
    scaleFloorApplied: trace.scaleFloorApplied,
    probabilityFloorApplied: trace.probabilityFloorApplied,
    roll: trace.roll,
    outcome: trace.outcome,
    rawOutcome: trace.rawOutcome,
    critClassification: trace.critClassification,
    floorUpgradeApplied: trace.floorUpgradeApplied,
    playerFloorApplied: trace.playerFloorApplied,
    // THR-74: present only when a company answered this step.
    groupId: groupNode?.id,
    actingMemberId: groupStep?.actingMemberId,
    groupAssistCount: groupStep?.assistCount,
    groupBonus: groupStep?.totalBonus,
    summary: `resolution.input: ${action.templateId} scale=${stepScale ?? 'regional'} cap=${trace.capability.toFixed(2)} diff=${trace.difficulty.toFixed(2)} P=${trace.probability.toFixed(2)} roll=${trace.roll} raw=${trace.rawOutcome}${trace.floorUpgradeApplied ? ' [floor↑]' : ''}${trace.playerFloorApplied ? ' [player-floor↑]' : ''} → ${trace.outcome}${groupStep ? ` [company ${groupStep.actingMemberName} +${groupStep.totalBonus.toFixed(2)} assists=${groupStep.assistCount}]` : ''}`,
  } as ResolutionInputTrace);

  // Phase 3: the library returned spend intents; this caller queues them. Order is
  // push then resist, the order they were incurred — preserved from when both were
  // queued inline.
  if (state.pendingQuintessenceEvents) {
    for (const intent of core.spendIntents) {
      state.pendingQuintessenceEvents.push(intent);
    }
  }

  // THR-1556 (duels plan doc §1) — a duel's opponent rolls too: after the
  // fighter's core, on its own seeded stream, so the step stream above is drawn
  // exactly as it would be with no opponent roll at all.
  const opponentRoll = fightInputs ? rollOpponentSide(state, action, template, step) : undefined;

  if (fightInputs) {
    emitFightStepTrace(state.tick, action, template, fightInputs, core.outcome, core.probability, opponentRoll);
  }

  const ops = isStepSuccess(core.outcome) ? step.onSuccess : step.onFailure;

  return {
    outcome: core.outcome,
    // Historically named `rawOutcome`, but it is the POST-floor resolver verdict;
    // the genuinely pre-floor one is `trace.rawOutcome`, emitted above. The two
    // disagree exactly on floored rows, and both have downstream readers.
    rawOutcome: core.resolverOutcome,
    opsToExecute: ops,
    capability,
    probability: core.probability,
    roll: core.roll,
    pushAttempted: pushEvent !== null,
    pushCost: pushEvent ? Math.abs(pushEvent.delta) : 0,
    resistAttempted: core.resistAttempted,
    resistSucceeded: core.resistSucceeded,
    resistCost: core.resistCost,
    preResistOutcome: core.preResistOutcome,
    ...(fightInputs ? { reach: fightInputs.reach, difficulty: effectiveDifficulty } : {}),
    ...(opponentRoll ? { opponentRoll } : {}),
    ...(cardSwing ? { cardSwing } : {}),
    ...(groundHeld ? { groundHeld } : {}),
    ...(cardFreeProbability !== undefined ? { cardFreeProbability } : {}),
    ...(stepCast ? { stepCast } : {}),
  };
}

/** THR-1537 — one `fight.step` trace per fight step, once its band is known. */
function emitFightStepTrace(
  tick: number,
  action: UnifiedAction,
  template: UnifiedActionTemplate,
  inputs: FightStepInputs,
  band: StepOutcome,
  probability: number,
  opponentRoll?: OpponentFightRoll,
): void {
  emitTrace({
    category: 'fight.step',
    tick,
    agentId: action.actorId,
    actionId: action.actionId,
    templateId: template.id,
    fighterId: action.actorId,
    opponentId: inputs.opponentId,
    opponentStatus: inputs.opponentStatus,
    role: inputs.role,
    exchange: action.currentStep,
    card: {
      dread: inputs.card.dread,
      might: inputs.card.might,
      reach: inputs.reach,
      authoredReach: inputs.authoredReach,
      readFrom: inputs.card.source,
    },
    difficulty: inputs.difficulty,
    opponentModifierDelta: inputs.opponentModifierDelta,
    scale: inputs.scale,
    modifiers: inputs.modifiers.map((m) => ({ name: m.name, delta: m.delta })),
    band,
    probability,
    clockDelta: 0,
    clockNow: inputs.card.clockFilled,
    clockSize: inputs.card.clockSize,
    harmQueued: 0,
    conditionsApplied: [] as string[],
    ...(opponentRoll ? {
      fightMode: 'agent' as const,
      opponentBand: opponentRoll.band,
      opponentProbability: opponentRoll.probability,
      fighterClockNow: action.fightState?.fighterClockNow ?? 0,
    } : {}),
    summary: `fight.step: ${template.id} ${inputs.role} vs ${inputs.opponentId ?? 'none'} (${inputs.card.source}) `
      + `${inputs.reach} diff=${inputs.difficulty.toFixed(2)} scale=${inputs.scale} P=${probability.toFixed(2)} → ${band}`
      + (opponentRoll ? ` | opponent P=${opponentRoll.probability.toFixed(2)} → ${opponentRoll.band}` : ''),
  } as FightStepTrace);
}

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = ((hash << 5) - hash + input.charCodeAt(i)) | 0;
  }
  return hash;
}


interface EncounterResolutionSnapshot {
  actorName: string;
  reputationScore: number;
  factionMemberships: ReadonlyMap<string, {
    factionName: string;
    reputation: number;
    role?: string;
  }>;
  reputationTallies: Readonly<Record<string, number>>;
  clearanceGates: ReadonlyMap<string, {
    state: ClearanceGateState;
  }>;
}

function snapshotEncounterResolutionContext(
  state: GameState,
  action: UnifiedAction,
): EncounterResolutionSnapshot {
  const actorNode = state.graph.getNode(action.actorId);
  const actorName = actorNode?.name ?? 'Unknown agent';
  const reputationScore = (actorNode?.properties?.reputationScore as number | undefined) ?? DEFAULT_REPUTATION;

  const factionMemberships = new Map<string, {
    factionName: string;
    reputation: number;
    role?: string;
  }>();
  for (const edge of getFactionMembershipEdges(state.graph, action.actorId)) {
    const factionNode = state.graph.getNode(edge.target);
    factionMemberships.set(edge.target, {
      factionName: factionNode?.name ?? edge.target,
      reputation: (edge.properties?.reputation as number | undefined) ?? 0,
      role: edge.properties?.role as string | undefined,
    });
  }

  const reputationTallies = {
    ...((actorNode?.properties?.reputationTallies as Record<string, number> | undefined) ?? {}),
  };

  const clearanceGates = new Map<string, {
    state: ClearanceGateState;
  }>();
  for (const runtimeId of action.clearanceGateIds ?? []) {
    const gate = state.clearanceGateStates?.get(runtimeId);
    if (!gate) continue;
    clearanceGates.set(runtimeId, {
      state: gate.state,
    });
  }

  return {
    actorName,
    reputationScore,
    factionMemberships,
    reputationTallies,
    clearanceGates,
  };
}

/**
 * THR-1606 — the target a player cast writes to, when it is someone other than
 * the caster. Undefined for every non-player action and for self-casts.
 */
function playerCastTargetId(action: UnifiedAction): string | undefined {
  if (action.source !== 'player') return undefined;
  if (!action.targetId || action.targetId === action.actorId) return undefined;
  return action.targetId;
}

export function appendAftermathChanges(
  action: UnifiedAction,
  newChanges: readonly EncounterAftermathChange[],
  /**
   * THR-1467 — ids in the already-accumulated list that `newChanges` *supersedes*
   * rather than joins. Empty for every caller that only ever adds.
   *
   * The one producer that supersedes is capability growth: it folds a repeat
   * growth in the same reach into a single change carrying the summed amount
   * (see the growth block below), and the earlier per-step change has to leave
   * with it — otherwise the fold would add a third row instead of replacing two.
   */
  supersededIds: readonly string[] = [],
): UnifiedAction {
  if (newChanges.length === 0 && supersededIds.length === 0) return action;
  const kept = supersededIds.length === 0
    ? (action.aftermathChanges ?? [])
    : (action.aftermathChanges ?? []).filter(c => !supersededIds.includes(c.id));
  // A cast's own result (what Piercing Gaze read, a rebuke's hold, an answered prayer) lands
  // after the ending is written, and the receipt reads the ending's rows, so a row added here
  // has to reach both or the player never sees it (agent round 26: "only Eye grew").
  const summary = action.aftermathSummary;
  return {
    ...action,
    aftermathChanges: [...kept, ...newChanges],
    ...(summary ? {
      aftermathSummary: {
        ...summary,
        changes: [...newChanges, ...(summary.changes ?? []).filter(c => !supersededIds.includes(c.id))],
      },
    } : {}),
  };
}

/**
 * Resolve branch-aware aftermath variant from template config, choice history, and
 * final outcome. Returns undefined if the template has no aftermathConfig.
 *
 * The lookup itself lives in `types/unifiedAction` (THR-969) so the stage adapter
 * resolves through the identical code path; this wrapper only adds the
 * "no config ⇒ no authored variant" case the engine call site wants.
 */
function resolveTemplateAftermathVariant(
  template: UnifiedActionTemplate,
  choiceHistory?: readonly EncounterChoiceMemory[],
  outcome?: UnifiedActionOutcome,
): AftermathVariant | undefined {
  const config = template.aftermathConfig;
  if (!config) return undefined;
  return resolveAftermathVariant(config, choiceHistory, outcome);
}

/**
 * The name a player-facing line gives an action (THR-1708): the spell name the
 * cards and the Codex show when the template has one, else its plain name. A
 * cast of Piercing Gaze reported as "completed Observe" names a card the player
 * never saw.
 */
export function playerFacingTemplateName(template: Pick<UnifiedActionTemplate, 'name' | 'spellName'>): string {
  return template.spellName ?? template.name;
}

/**
 * THR-2096 — the name the veil showed, for the ending sentence and the event line:
 * a template with a `nameTemplate` ("The {faction}'s Bounty") enriched against the
 * actor's scene, else {@link playerFacingTemplateName}. Fail-soft to the plain name.
 */
export function playerFacingEncounterTitle(
  graph: WorldGraph,
  template: UnifiedActionTemplate,
  actorId: string,
): string {
  if (!template.nameTemplate) return playerFacingTemplateName(template);
  try {
    const ctx = gatherNarrativeContext(graph, actorId, undefined, undefined, undefined, undefined, undefined,
      { bindsFaction: template.bindsFaction, requiredTargetTraits: template.requiredTargetTraits });
    return resolveEncounterTitle(template, ctx);
  } catch {
    return template.name;
  }
}

/**
 * Did the god actually play into this encounter (THR-1708)? True when a nudge
 * hand was committed on any step (recorded in `choiceHistory` by
 * `recordUnifiedActionNudgeMemory`), essence was spent on any recorded choice,
 * a hand leaned a mortal-decided branch (`handCommitted`), or a hand is live on
 * the current step. A mortal-decided branch with no hand (`agent_decided`, zero
 * essence) is not the god's touch — that is the mortal
 * choosing, and the overview must not credit it to "your nudge".
 */
export function godTouchedEncounter(action: Pick<UnifiedAction, 'choiceHistory' | 'activeNudges'>): boolean {
  if ((action.activeNudges?.length ?? 0) > 0) return true;
  return (action.choiceHistory ?? []).some(entry =>
    entry.interventionType === NUDGE_COMMIT_INTERVENTION_TYPE
      || entry.essenceSpent > 0
      || entry.handCommitted === true,
  );
}

/**
 * THR-2211 — was the god present for this chapter: a hand on it
 * ({@link godTouchedEncounter}), or any hand committed at all, even an empty
 * one (on the final step it is still `activeNudges: []`; on an earlier step
 * `emptyHandCommitted`). An ending the god was present for stops the world;
 * one it was not waits on its badge. Distinct from `godTouchedEncounter`,
 * which the cause line and aftermath words read as "the god's hand moved
 * something" — an empty hand moves nothing.
 */
export function godPresentForEncounter(
  action: Pick<UnifiedAction, 'choiceHistory' | 'activeNudges'> & Partial<Pick<UnifiedAction, 'emptyHandCommitted'>>,
): boolean {
  if (godTouchedEncounter(action)) return true;
  if (action.activeNudges !== undefined) return true;
  return action.emptyHandCommitted === true;
}

/**
 * THR-1964 — the resolved steps as the cause line reads them: each step's band,
 * its Reach (branch-aware), its own title where it has one (a fight step's
 * "First exchange"), and whether the god's hand was on it — the per-step half of
 * {@link godTouchedEncounter}.
 */
export function causeLineSteps(
  action: Pick<UnifiedAction, 'stepOutcomes' | 'choiceHistory' | 'activeNudges'> & Partial<Pick<UnifiedAction, 'stepProseHistory'>>,
  template: UnifiedActionTemplate,
): CauseLineStep[] {
  const history = action.choiceHistory ?? [];
  const records = (action.stepProseHistory ?? []) as readonly StepProseRecord[];
  const lastIndex = action.stepOutcomes.length - 1;
  return action.stepOutcomes.map((band, index) => {
    let reach: string | undefined;
    try {
      reach = template.steps[index] ? resolveStepDefinition(template, index, history).reach : undefined;
    } catch {
      reach = undefined; // Fail-soft (NFP #4): the line drops to the outcome sentence.
    }
    const handOnStep = history.some(entry => entry.stepIndex === index && (
      entry.interventionType === NUDGE_COMMIT_INTERVENTION_TYPE
        || entry.essenceSpent > 0
        || entry.handCommitted === true
    ));
    const liveHand = index === lastIndex && (action.activeNudges?.length ?? 0) > 0;
    // THR-2180 — the odds word frozen at the roll; absent on old saves and no-roll steps.
    const record = records.find(r => r.index === index);
    const tier = record?.forecastTier;
    const odds = oddsMissedLine(tier, band, record?.fate?.probability);
    return {
      band,
      reach,
      title: fightStepLabel(template, index),
      godTouched: handOnStep || liveHand,
      ...(record?.cardSwing ? { cardSwing: record.cardSwing } : {}),
      ...(history.find(entry => entry.stepIndex === index)?.cardSway
        ? { cardSway: history.find(entry => entry.stepIndex === index)!.cardSway }
        : {}),
      ...(odds && tier ? { oddsMissedLine: odds, oddsMissedTierWord: FORECAST_TIER_WORDS[tier] } : {}),
    };
  });
}

export function buildEncounterAftermathOverview(
  actorName: string,
  templateName: string,
  outcome: UnifiedAction['outcome'],
  changes: readonly EncounterAftermathChange[],
  godTouched: boolean,
  causeLine?: string,
): string {
  // THR-2095 — a harmful draw is a wound on the bearer, not a reward left behind.
  const rewardCount = changes.filter(change => change.kind === 'item' && !change.harmful).length;
  const traitCount = changes.filter(change => change.kind === 'trait' || (change.kind === 'item' && change.harmful)).length;
  const growthCount = changes.filter(change => change.kind === 'growth').length;
  const hookCount = changes.filter(change => change.kind === 'future_hook' || change.kind === 'shell_state').length;
  // THR-1004 — counts are spelled out. A numeral on the overview line is the
  // same violation as a numeral on a chip, and this is the line Christian
  // quoted first ("Your nudge left 1 reward, 3 skill shifts behind…").
  const highlightPhrase = overviewHighlightPhrase({
    traits: traitCount,
    rewards: rewardCount,
    growth: growthCount,
    hooks: hookCount,
  });
  // THR-1964 — the cause line, when given, *is* the first sentence: it opens with
  // the same outcome sentence and goes on to say what decided it.
  const lead = causeLine ?? outcomeSentence(actorName, templateName, outcome);
  // 2026-12-06 — a loss ends on its result. "…left one skill shift behind in the
  // world" under "Lost" read as a consolation tally; the rows say what was left.
  // Build twenty — a win ends on its result too (`OVERVIEW_TALLY_ON_WIN`). Agent
  // players read "left one reward, two skill shifts behind in the world" as
  // machine-made, and "one lasting consequence" as a promise the line never named;
  // the rows under it name every one of them.
  if (!OVERVIEW_TALLY_ON_WIN || (outcome && LOSS_OUTCOMES.has(outcome))) return lead;
  if (!highlightPhrase) {
    return `${lead} The scene moved on quietly, but the world still bent a little around it.`;
  }
  // THR-1708 — "Your nudge" only when the god played into it. An encounter the
  // mortal resolved alone credits the mortal, or the Ledger lies about whose
  // doing it was.
  const author = godTouched ? 'Your nudge' : `${actorName}'s choices`;
  return `${lead} ${author} left ${highlightPhrase} behind in the world.`;
}

/**
 * Build twenty — whether a won ending's first line ends on a tally of what it left
 * ("Your nudge left one reward, two skill shifts behind in the world"). `false`: the
 * line ends on its result and the rows below say what changed.
 */
export const OVERVIEW_TALLY_ON_WIN = false;

function buildEncounterAftermathReactions(
  template: UnifiedActionTemplate,
): readonly EncounterAftermathReaction[] | undefined {
  if (template.id !== 'cg.quest.gate_duty') return undefined;

  return [
    {
      id: 'follow_witness_story',
      label: "Follow the witness's telling",
      intent: 'Keep one thread of your attention on the mortal version of the night that will travel furthest, so the story leaves the gate carrying your pressure inside it.',
      closeAfterSelection: true,
      effects: [
        // THR-1206 — was `gate_duty.witness_story_followed`, an off-axis key the
        // aftermath handler rejects: `isValidReputationTallyKey` accepts only
        // `<reach>.positive|negative`, so this write was traced and discarded on
        // every resolution since it shipped. Following a mortal's telling of the
        // night is Heart work, which is the reach the tally machinery can actually
        // carry. (`SUGGESTED_TALLY_REPLACEMENT` names it `hearth.positive`; the
        // reach is spelled `heart` — the hint's typo, not a ninth reach.)
        { kind: 'reputation_tally', key: 'heart.positive', delta: 1 },
        {
          kind: 'recent_event',
          eventType: 'ripple_consequence',
          message: 'You keep a finger on the witness’s version of the night as it begins to spread through the district.',
          significance: 0.58,
        },
      ],
    },
    {
      id: 'mark_captain_for_later',
      label: 'Keep your eye on the captain',
      intent: 'Remember exactly how the captain held or lost the line, preserving the moment as leverage, omen, or future favor when the watch comes into your hands again.',
      closeAfterSelection: true,
      effects: [
        // THR-1206 — was `gate_duty.captain_marked`, discarded for the same reason.
        // The fiction is standing inside the watch whose gate this is, which is what
        // `faction_reputation_gain` exists to carry — the replacement
        // `SUGGESTED_TALLY_REPLACEMENT` has named since the leak was first traced.
        { kind: 'faction_reputation_gain', factionId: 'civic_guard', amount: 0.05 },
        {
          kind: 'recent_event',
          eventType: 'narrative',
          message: 'You do not follow the cargo or the crowd — you follow the captain, and how she wore authority under pressure.',
          significance: 0.52,
        },
      ],
    },
    {
      id: 'let_it_settle',
      label: 'Let the district carry it',
      intent: 'Take the lesson, but leave the aftermath in mortal hands. You do not tighten the thread further; you let the district decide what sort of memory it wants to keep.',
      closeAfterSelection: true,
      effects: [
        // THR-1206 — was `gate_duty.left_to_settle`, discarded for the same reason.
        // Declining to press is not a reach the tallies score; it is a quiet note
        // about how this god handles a district, which is what a hidden mark is for.
        {
          kind: 'hidden_mark',
          category: 'reputation_note',
          severity: 0.2,
          label: 'Left the district to carry it',
        },
        {
          kind: 'recent_event',
          eventType: 'ripple_consequence',
          message: 'You leave the gate to the living and let the district carry the taste of the evening without further divine pressure.',
          significance: 0.48,
        },
      ],
    },
  ];
}

function getStepOutcomeMetadata(
  step: UnifiedActionTemplate['steps'][number] | undefined,
  outcome: StepOutcome,
): ActionStepOutcomeMetadata | undefined {
  if (!step) return undefined;
  return isStepSuccess(outcome) ? step.successMetadata : step.failureMetadata;
}

function applyOutcomeReputationDelta(
  state: GameState,
  actorId: string,
  metadata: ActionStepOutcomeMetadata | undefined,
): number {
  const delta = metadata?.reputationDelta ?? 0;
  return applyReputationScoreDelta(state, actorId, delta);
}

/**
 * Reaction-id prefix stamped on the synthetic reaction that carries a step's
 * `successMetadata.effects` / `failureMetadata.effects` into the aftermath
 * dispatcher. Every effect trace records `reactionId`, so this prefix is what
 * distinguishes a step-outcome effect from an author-picked aftermath reaction
 * when reading a trace dump (NFP #2).
 */
const STEP_OUTCOME_EFFECTS_REACTION_PREFIX = 'step_outcome_effects';

/**
 * THR-783 — apply a step outcome's authored aftermath effects.
 *
 * The step-metadata effect list is dispatched through the *same*
 * {@link applyEncounterAftermathReaction} the reaction path uses, by wrapping it
 * in a synthetic single-use reaction. That is deliberate: it means the whole
 * effect vocabulary (conditions, marks, seeds, intel, bonds, reach signatures …)
 * is authorable per step for free, and no effect kind can be live on one path and
 * dead on the other — the failure mode this ticket exists to close.
 *
 * The dispatcher is state-returning while `executeStepResult` mutates `state` in
 * place, so the changed fields are copied back onto the caller's object. The
 * returned `nextState` is a shallow spread of `state`, so assigning its own
 * enumerable properties back writes exactly the fields the dispatcher replaced
 * and leaves every untouched field pointing at the identical reference.
 *
 * Fail-soft (NFP #4): no effects, no runtime, or a throw from any effect resolver
 * leaves `state` untouched and the step resolution continues. The tick loop must
 * never crash on content.
 */
function applyStepOutcomeEffects(
  state: GameState,
  action: UnifiedAction,
  metadata: ActionStepOutcomeMetadata | undefined,
  outcome: StepOutcome,
  tick: number,
  runtime: SimulationRuntime | undefined,
  actionOutcome?: UnifiedActionOutcome,
): { woundApplied: boolean } {
  const effects = metadata?.effects;
  if (!effects || effects.length === 0) return { woundApplied: false };

  if (!runtime) {
    // Production always threads a runtime; tests may not. Skipping loudly beats
    // throwing from the dispatcher's own runtime guard.
    emitTrace({
      tick,
      category: 'encounter_aftermath_effect',
      agentId: action.actorId,
      encounterId: action.templateId,
      actionId: action.actionId,
      reactionId: STEP_OUTCOME_EFFECTS_REACTION_PREFIX,
      effectIndex: 0,
      effectKind: 'step_outcome_effects',
      success: false,
      failReason: 'no_runtime',
      effectiveTargetId: action.actorId,
      effectiveTargetKind: 'actor_fallback',
      summary: `step_outcome_effects skipped: no runtime (${action.templateId} step ${action.currentStep} ${outcome})`,
    } as unknown as Parameters<typeof emitTrace>[0]);
    return { woundApplied: false };
  }

  const reaction: EncounterAftermathReaction = {
    id: `${STEP_OUTCOME_EFFECTS_REACTION_PREFIX}_${action.currentStep}_${outcome}`,
    label: 'Step outcome',
    effects,
    stepOutcome: outcome,
    ...(actionOutcome ? { actionOutcome } : {}),
  };

  try {
    const { state: next, mutationSummary } = applyEncounterAftermathReaction(
      state, action, reaction, tick, runtime, { recordCrossings: recordDetectionCrossings },
    );
    Object.assign(state, next);
    // Same invalidation contract phaseAutonomousAftermath honours: the effect
    // resolvers mutate the graph in place, so nothing downstream re-reads it
    // without an explicit version bump (CLAUDE.md § Load-Bearing Decisions).
    // `condition_attachment` sets touchedStructure and does *not* touch itself.
    if (mutationSummary.touchedStructure) touchStructure(runtime);
    else if (mutationSummary.touchedWorld) touchWorld(runtime);
    emitTrace({
      tick,
      category: 'encounter_aftermath_effect',
      agentId: action.actorId,
      encounterId: action.templateId,
      actionId: action.actionId,
      reactionId: reaction.id,
      effectIndex: 0,
      effectKind: 'step_outcome_effects',
      effectDetail: {
        step: action.currentStep,
        outcome,
        effectKinds: effects.map(e => e.kind),
        woundApplied: mutationSummary.woundApplied,
      },
      success: true,
      effectiveTargetId: action.actorId,
      effectiveTargetKind: 'actor_fallback',
      summary: `step_outcome_effects: ${action.templateId} step ${action.currentStep} ${outcome} → ${effects.map(e => e.kind).join(', ')}`,
    } as unknown as Parameters<typeof emitTrace>[0]);
    return { woundApplied: mutationSummary.woundApplied };
  } catch (err) {
    emitTrace({
      tick,
      category: 'encounter_aftermath_effect',
      agentId: action.actorId,
      encounterId: action.templateId,
      actionId: action.actionId,
      reactionId: reaction.id,
      effectIndex: 0,
      effectKind: 'step_outcome_effects',
      success: false,
      failReason: err instanceof Error ? err.message : 'unknown_error',
      effectiveTargetId: action.actorId,
      effectiveTargetKind: 'actor_fallback',
      summary: `step_outcome_effects errored: ${err instanceof Error ? err.message : 'unknown'}`,
    } as unknown as Parameters<typeof emitTrace>[0]);
    return { woundApplied: false };
  }
}

function applyReputationScoreDelta(
  state: GameState,
  actorId: string,
  delta: number,
): number {
  if (delta === 0) return 0;

  const actorNode = state.graph.getNode(actorId);
  if (!actorNode) return 0;

  const current = (actorNode.properties?.reputationScore as number | undefined) ?? DEFAULT_REPUTATION;
  actorNode.properties.reputationScore = Math.max(0, Math.min(1, current + delta));
  return delta;
}

/**
 * Gate duty's per-step consequences, keyed by the **nudge card id** the god
 * played (THR-1123).
 *
 * This used to key on `EncounterChoiceMemory.interventionType` — the generic
 * supportive/coercive/withdrawn triple `generateInterventionChoices` produced
 * for every encounter that authored nothing. THR-1121 retired that producer,
 * and gate duty now authors its own hand, so the key is the card.
 *
 * Read off `action.activeNudges` rather than `choiceHistory`: the hand is
 * committed to the action's *current* step and this runs at that step's
 * resolution, which is exactly the window where `activeNudges` is the played
 * hand. `choiceHistory` still carries the same id for the stage adapter's
 * retrospective prose (see `recordUnifiedActionChoiceMemory` at commit), but
 * reading it here would add a second lookup path to one fact.
 */
type GateDutyCardId = string;

interface GateDutyBranchConsequence {
  successDelta?: number;
  failureDelta?: number;
  successNarrative?: string;
  failureNarrative?: string;
  successState?: ClearanceGateState;
  failureState?: ClearanceGateState;
}

const GATE_DUTY_BRANCH_CONSEQUENCES: Record<number, Record<GateDutyCardId, GateDutyBranchConsequence>> = {
  0: {
    [GATE_DUTY_NUDGE_IDS[0].steady]: {
      successDelta: 0.01,
      failureDelta: -0.005,
      successNarrative: 'The courier keeps moving as though held together by borrowed calm.',
      failureNarrative: 'The borrowed calm slips, and the line notices how close the panic was to breaking loose.',
    },
    [GATE_DUTY_NUDGE_IDS[0].force]: {
      successDelta: -0.005,
      failureDelta: -0.015,
      successNarrative: 'The captain acts quickly, but the line can taste the shove behind the order.',
      failureNarrative: 'The captain moves under pressure that no longer feels entirely her own.',
    },
    [GATE_DUTY_NUDGE_IDS[0].withhold]: {
      successDelta: 0,
      failureDelta: -0.01,
      successNarrative: 'The witness begins shaping the tale before the watch can settle on its own version.',
      failureNarrative: 'You preserve your strength, but the story starts leaving the gate without your hand on it.',
    },
  },
  1: {
    [GATE_DUTY_NUDGE_IDS[1].steady]: {
      successDelta: 0.02,
      failureDelta: -0.01,
      successNarrative: 'The seizure lands as discipline rather than appetite.',
      failureNarrative: 'The restraint feels strange enough that the crowd mistrusts it anyway.',
    },
    [GATE_DUTY_NUDGE_IDS[1].force]: {
      successDelta: -0.02,
      failureDelta: -0.03,
      successNarrative: 'The watch gains a harsher legitimacy by stepping through the courier’s public breaking.',
      failureNarrative: 'The courier’s collapse stains the checkpoint more deeply than the cargo ever could.',
    },
    [GATE_DUTY_NUDGE_IDS[1].withhold]: {
      successDelta: -0.01,
      failureDelta: -0.02,
      successNarrative: 'The crowd now owns part of the scene the watch wanted to contain.',
      failureNarrative: 'The gatehouse loses the right to narrate itself before the seizure is even finished.',
      successState: 'compromised',
      failureState: 'compromised',
    },
  },
  2: {
    [GATE_DUTY_NUDGE_IDS[2].steady]: {
      successDelta: 0.03,
      failureDelta: -0.01,
      successNarrative: 'The line leaves remembering restraint.',
      failureNarrative: 'Mercy arrives too late to keep the checkpoint from feeling wounded.',
    },
    [GATE_DUTY_NUDGE_IDS[2].force]: {
      successDelta: -0.03,
      failureDelta: -0.04,
      successNarrative: 'Order holds, but what remains of the evening tastes of dread.',
      failureNarrative: 'Authority wins the posture of command and loses the district’s confidence in the same breath.',
    },
    [GATE_DUTY_NUDGE_IDS[2].withhold]: {
      successDelta: -0.01,
      failureDelta: -0.02,
      successNarrative: 'The official account survives, but the witness carries the sharper story beyond the gate.',
      failureNarrative: 'You keep your distance, and the story slips beyond recall in mortal mouths.',
    },
  },
};

function applyGateDutyBranchConsequences(
  state: GameState,
  action: UnifiedAction,
  template: UnifiedActionTemplate,
  outcome: StepOutcome,
): {
  clearanceGateStates: Map<string, ClearanceGateRuntimeState>;
  reputationDelta: number;
  suffix: string;
} {
  const nextStates = new Map(state.clearanceGateStates ?? []);
  if (template.id !== 'cg.quest.gate_duty') {
    return { clearanceGateStates: nextStates, reputationDelta: 0, suffix: '' };
  }

  if (!resolveStepDefinition(template, action.currentStep, action.choiceHistory, action.climaxFit)) {
    return { clearanceGateStates: nextStates, reputationDelta: 0, suffix: '' };
  }

  const stepConsequences = GATE_DUTY_BRANCH_CONSEQUENCES[action.currentStep];
  if (!stepConsequences) {
    return { clearanceGateStates: nextStates, reputationDelta: 0, suffix: '' };
  }

  // The god may commit several cards; gate duty's consequence table names one
  // per step, so the first *committed* card that the table knows about is the
  // branch. Playing no card at all — fate alone, or a disregarded encounter —
  // is a real state, not a missing one: the step resolves with no branch
  // consequence, exactly as an unchosen stance did before THR-1123.
  const playedCardId = (action.activeNudges ?? []).find(id => id in stepConsequences);
  if (!playedCardId) {
    return { clearanceGateStates: nextStates, reputationDelta: 0, suffix: '' };
  }

  const branchConfig = stepConsequences[playedCardId];
  if (!branchConfig) {
    return { clearanceGateStates: nextStates, reputationDelta: 0, suffix: '' };
  }

  const success = isStepSuccess(outcome);
  const delta = success ? (branchConfig.successDelta ?? 0) : (branchConfig.failureDelta ?? 0);
  const appliedDelta = applyReputationScoreDelta(state, action.actorId, delta);
  const nextState = success ? branchConfig.successState : branchConfig.failureState;

  if (nextState && action.clearanceGateIds?.length) {
    for (const runtimeId of action.clearanceGateIds) {
      const current = nextStates.get(runtimeId);
      if (!current) continue;
      nextStates.set(runtimeId, {
        ...current,
        state: nextState,
      });
    }
  }

  const narrative = success ? branchConfig.successNarrative : branchConfig.failureNarrative;
  return {
    clearanceGateStates: nextStates,
    reputationDelta: appliedDelta,
    suffix: narrative ? ` — ${narrative}` : '',
  };
}

function resolveUnifiedTemplate(
  templates: readonly UnifiedActionTemplate[],
  templateId: string,
): UnifiedActionTemplate | undefined {
  return templates.find((template) => template.id === templateId)
    ?? getUnifiedTemplateById(templateId);
}

function summarizeMetadataConsequences(
  metadata: ActionStepOutcomeMetadata | undefined,
  success: boolean,
  rewardName?: string,
): string {
  const parts: string[] = [];
  if (metadata?.reputationDelta && metadata.reputationDelta !== 0) {
    parts.push(metadata.reputationDelta > 0 ? 'gained reputation' : 'lost reputation');
  }
  if (rewardName) {
    parts.push(success ? `earned ${rewardName}` : `suffered ${rewardName}`);
  } else if (metadata?.rewardPool) {
    parts.push(success ? 'earned a reward' : 'lost equipment');
  }
  if (success && metadata?.tierPromotionEligible) {
    parts.push('eligible for promotion');
  }
  return parts.length > 0 ? ` — ${parts.join(', ')}` : '';
}

function mapStepOutcomeToRewardOutcome(outcome: StepOutcome): OutcomeType {
  switch (outcome) {
    case 'critical_success':
      return 'critical_success';
    case 'critical_failure':
      return 'critical_failure';
    case 'failure':
      return 'failure';
    case 'success':
    case 'success_at_cost':
    case 'near_miss':
      return 'success';
  }
}

/**
 * A resolved reward: what to call it, and the graph node it became.
 *
 * THR-1004 widened this from a bare display name. The instantiated node id is
 * what lets the aftermath chip honour the UI Law — the item's own art and a
 * link to its page, rather than a name-hashed fallback tile and no link.
 */
interface ResolvedUnifiedReward {
  readonly displayName: string;
  /** Instantiated reward node id — the entity the prize chip pictures and links. */
  readonly instanceId: string;
  /** THR-1672 — the spell a teaching book taught its holder on the way in. */
  readonly taughtSpellName?: string;
  /**
   * THR-2095 — the draw dealt harm: a bad-outcome flip, or a template tagged
   * `#negative`. A harmful reward reaches the aftermath as a SCAR, never a BOON.
   */
  readonly harmful?: boolean;
  /** THR-2095 — the drawn template's tags, so the scar row can say why. */
  readonly tags?: readonly string[];
}

function resolveUnifiedReward(
  action: UnifiedAction,
  outcome: StepOutcome,
  metadata: ActionStepOutcomeMetadata | undefined,
  state: GameState,
  tick: number,
  runtime?: SimulationRuntime,
): ResolvedUnifiedReward | undefined {
  if (!metadata?.rewardPool) return undefined;

  // THR-1146 moved the draw itself into `drawSeededReward`, which the
  // `reward_draw` aftermath effect also calls. Same seed key, same roll order,
  // same pool assembly — one implementation, so the two routes cannot drift.
  const draw = drawSeededReward(state.graph, {
    recipe: metadata.rewardPool,
    outcomeType: mapStepOutcomeToRewardOutcome(outcome),
    seed: state.seed,
    tick,
    actorId: action.actorId,
    templateId: action.templateId,
    // THR-1487: name the route, so `content.query_*` can tell the step route from the
    // aftermath one. Until this slice the step route carried 481 of the corpus's 482
    // recipes and was invisible to both the gate and the traces.
    site: 'step_reward_pool',
    // THR-1241: the recipient's `reward_tier_bonus` reads here.
    overrideCtx: { graph: state.graph, effectStates: state.effectStates, persisted: state, tick },
    // The hidden Legendary deadline protects the player's own mortals (luck.ts).
    playerAscendantId: state.ascendantId,
  });
  const { isBadOutcome } = draw;
  const actorName = state.graph.getNode(action.actorId)?.name ?? '?';

  if (draw.poolSize === 0) {
    recordReward({
      tick,
      agentId: action.actorId,
      agentName: actorName,
      encounterId: action.templateId,
      templateId: null,
      templateName: null,
      instanceId: null,
      category: null,
      tier: null,
      isBadOutcome,
      poolSize: 0,
      roll: null,
    });

    if (runtime) {
      recordBalanceEvent(runtime, {
        tick,
        kind: 'reward_granted',
        agentId: action.actorId,
        sourceSystem: 'unified_action',
        encounterId: action.templateId,
        rewardTemplateId: null,
        isBadOutcome,
        rewardPoolSize: 0,
      });
    }
    return undefined;
  }

  const { drawnTemplateId: templateId, instantiation, tier, drawRoll } = draw;
  if (!templateId || !instantiation) return undefined;

  recordReward({
    tick,
    agentId: action.actorId,
    agentName: actorName,
    encounterId: action.templateId,
    templateId,
    templateName: draw.templateName ?? '?',
    instanceId: instantiation.instanceId,
    category: instantiation.category,
    tier,
    isBadOutcome,
    poolSize: draw.poolSize,
    roll: drawRoll,
  });

  if (runtime) {
    recordBalanceEvent(runtime, {
      tick,
      kind: 'reward_granted',
      agentId: action.actorId,
      sourceSystem: 'unified_action',
      encounterId: action.templateId,
      rewardTemplateId: templateId,
      rewardCategory: instantiation.category,
      // Always set alongside a non-null instantiation; `?? undefined` narrows
      // the shared helper's `number | null` without inventing a tier.
      rewardTier: tier ?? undefined,
      isBadOutcome,
      rewardPoolSize: draw.poolSize,
    });
  }

  // THR-2095 — harm is read off the drawn template. A bad-outcome draw counts too,
  // unless it picked a `#positive` template: the bad table weights `blessing`, and
  // a blessing applied as a buff must not read as a scar.
  const templateTags = state.graph.getNode(templateId)?.properties?.tags;
  const markedPositive = Array.isArray(templateTags) && templateTags.includes(REWARD_POSITIVE_TAG);
  const harmful = isHarmfulRewardTemplate(state.graph, templateId) || (isBadOutcome && !markedPositive);
  return {
    displayName: instantiation.displayName,
    instanceId: instantiation.instanceId,
    ...(instantiation.taughtSpellName ? { taughtSpellName: instantiation.taughtSpellName } : {}),
    ...(harmful ? { harmful: true } : {}),
    ...(harmful && Array.isArray(templateTags) ? { tags: templateTags.filter((t): t is string => typeof t === 'string') } : {}),
  };
}

/**
 * Execute the resolution result for a completed step:
 * 1. Execute the step's GraphOps
 * 2. Advance the action to the next step or mark resolved
 * 3. Generate tick events and traces
 *
 * Returns the updated action and any events generated.
 */
/**
 * THR-401: apply tick-bounded countdown properties and emit the
 * location_action_resolved trace for the six new location-action templates.
 * GraphOps cannot reference currentTick at template-author time, so these
 * effects run after the static GraphOps batch in executeStepResult.
 */
function applyLocationActionPostEffects(
  state: GameState,
  action: UnifiedAction,
  template: UnifiedActionTemplate,
  tick: number,
): void {
  const target = state.graph.getNode(action.targetId);
  if (!target || target.type !== 'location') return;

  const effects: string[] = [];
  switch (template.id) {
    case 'loc.bless_harvest':
      target.properties.migrationPullUntilTick = tick + LOC_BLESS_HARVEST_DURATION_TICKS;
      effects.push(`migrationPullUntilTick=${target.properties.migrationPullUntilTick}`);
      break;
    case 'loc.sicken_wells':
      target.properties.wellsSickenedUntilTick = tick + LOC_SICKEN_WELLS_DURATION_TICKS;
      effects.push(`wellsSickenedUntilTick=${target.properties.wellsSickenedUntilTick}`);
      break;
    case 'loc.curse_roads':
      target.properties.routesCursedUntilTick = tick + LOC_CURSE_ROADS_DURATION_TICKS;
      effects.push(`routesCursedUntilTick=${target.properties.routesCursedUntilTick}`);
      break;
    case 'loc.awaken_spirit':
      target.properties.placeSpiritAwakenedAtTick = tick;
      effects.push(`placeSpiritAwakenedAtTick=${tick}`);
      break;
    default:
      // Other location actions need no tick-bounded post-effect — only
      // static GraphOps in the template's onSuccess apply.
      break;
  }

  emitTrace({
    category: 'location_action_resolved',
    tick,
    agentId: action.actorId,
    summary: `${template.name} → ${target.name}: ${effects.join(', ') || 'static effects only'}`,
    templateId: template.id,
    locationId: target.id,
    locationName: target.name,
    actorId: action.actorId,
    success: true,
    effectsApplied: effects,
  } as any);
}

export function executeStepResult(
  action: UnifiedAction,
  template: UnifiedActionTemplate,
  outcome: StepOutcome,
  ops: readonly GraphOp[],
  state: GameState,
  rng: () => number,
  tick: number,
  resolutionStats?: {
    capability: number;
    probability: number;
    roll: number;
    /**
     * THR-1537 (plan doc §3c) — a fight step's resolved reach and difficulty.
     * Every post-roll reader below reads `resolutionStats?.reach ?? step.reach`
     * (and the same for difficulty), so a clash the card moved to Eye grows Eye,
     * spends an Eye charge and is recorded as an Eye step.
     */
    reach?: ReachDomain;
    difficulty?: number;
    /** THR-1538 (plan doc §1) — the fight ended before its roll; take the no-roll route. */
    fightEnd?: { reason: FightEndReason };
    /** THR-1556 — a duel step's synthesized opponent roll (`StepResolutionResult.opponentRoll`). */
    opponentRoll?: OpponentFightRoll;
    /**
     * THR-1556 — a calibration lever: no complication is selected for this step.
     * The duel calibration runs with mid-fight events off (THR-1264's sim had
     * none). The phase loop never sets it.
     */
    noComplications?: boolean;
    /** THR-1670 — the step's cast record (`StepResolutionResult.stepCast`). */
    stepCast?: StepCastRecord;
    /** What the played cards did to the roll (`StepResolutionResult.cardSwing`). */
    cardSwing?: CardSwing;
    /** The held place whose ground turned the roll (`StepResolutionResult.groundHeld`). */
    groundHeld?: string;
    /** The chance without the cards (`StepResolutionResult.cardFreeProbability`). */
    cardFreeProbability?: number;
  },
  runtime?: SimulationRuntime,
  /**
   * THR-2257 — this step closes a group contest the actor lost. The contest loop
   * stamps `contested_lost` only after this returns, over what may read here as
   * `success_at_cost`, so the lost-ending settle has to be told in advance.
   */
  ending?: { contestLost?: boolean },
): { updatedAction: UnifiedAction; events: TickEvent[] } {
  if (resolutionStats?.fightEnd) {
    return executeFightNoRollEnd(action, template, resolutionStats.fightEnd.reason, state, rng, tick, runtime);
  }
  const events: TickEvent[] = [];
  const beforeSnapshot = snapshotEncounterResolutionContext(state, action);
  // THR-1670 — the step cast lands (or fizzles) on this band, before anything
  // below reads the graph, so a fight-arena spell's writes precede the step's own
  // consequences (fight-block plan §5 ordering).
  let stepCastRecord = resolveStepCastOnBand(state, action, resolutionStats?.stepCast, outcome, tick);
  // THR-1606: a player cast writes to its target, not its actor — read the target
  // before this step's ops so the diff below can name what changed on them.
  const castTargetId = playerCastTargetId(action);
  // THR-1968: the realm map the stock-tier phase reads, so the economy rows' staple
  // tiers take the same embargo cut.
  const castRealmMap = castTargetId ? realmBorderMap(runtime, state.graph, state.tiles, tick) : undefined;
  const beforeTargetSnapshot = castTargetId ? snapshotCastTarget(state.graph, castTargetId, castRealmMap) : undefined;
  const clearanceGateResult = applyClearanceGateStepOutcome(
    state.clearanceGateStates,
    action,
    template,
    outcome,
    tick,
  );
  state.clearanceGateStates = clearanceGateResult.clearanceGateStates;
  let clearanceSuffix = summarizeClearanceGateUpdates(clearanceGateResult.updates);

  // Flip table step_outcome triggers (THR-53)
  if (template.flipTables && template.flipTables.length > 0) {
    for (const config of template.flipTables) {
      if (config.flipTrigger.kind !== 'step_outcome') continue;
      if (!matchesStepOutcomeTrigger(config.flipTrigger, action.currentStep, outcome)) continue;
      const runtimeId = `flip_table_${template.id}_${config.id}_${action.actorId}`;
      const flipResult = applyFlipTableTriggerWithConfig(
        state.flipTableStates,
        runtimeId,
        config,
        state.seed,
        tick,
      );
      state.flipTableStates = flipResult.flipTableStates;
      if (flipResult.transition) {
        const { previousState, nextState, variantKey } = flipResult.transition;
        emitTrace({
          category: 'effect_shell',
          subkind: 'flip_revealed',
          tick,
          actorId: action.actorId,
          runtimeId,
          templateId: action.templateId,
          flipId: config.id,
          variantKey,
          previousState,
          nextState,
          summary: `flip_table ${config.id}: ${previousState} → ${nextState} (variant: ${variantKey})`,
        } as import('../types/trace').EffectShellFlipRevealedTrace);
      }
    }
  }

  // Execute GraphOps (fail-soft)
  if (ops.length > 0) {
    // THR-400 — intercept `faction_verb` ops before the graph executor sees
    // them. Faction governance verbs need full GameState (not just graph) to
    // mutate `pendingEncounterSeeds` and read `ascendantId`. Dispatch them
    // here, then forward the remainder to executeGraphOps as usual.
    // THR-430 — same dispatch pattern for `plant_schism`: needs state.tick and
    // the live runtime for touchWorld/touchStructure invalidation.
    const factionVerbOps: GraphOp[] = [];
    const plantSchismOps: GraphOp[] = [];
    const anointSuccessorOps: GraphOp[] = [];
    const imbueItemOps: GraphOp[] = [];
    const bestowPowerOps: GraphOp[] = [];
    // THR-1672: `teach_spell` routes here beside Bestow — it writes the god's two prices
    // (doom, detection) and a receipt, and the graph executor has no GameState for either.
    const teachSpellOps: GraphOp[] = [];
    // THR-1096: companions are minted through the engine module (name generation,
    // single-bearer invariant, trace) rather than by the generic node executor,
    // which has no way to do any of those.
    const grantCompanionOps: GraphOp[] = [];
    const anointFactionOps: GraphOp[] = [];
    const plantTrapOps: GraphOp[] = [];
    // THR-724: `reveal_secret` needs full GameState (chronicle events + tick), not just
    // the graph, so it routes here instead of through executeGraphOps — which flipped
    // the edge's `revealed` flag and applied no social consequence at all.
    const revealSecretOps: GraphOp[] = [];
    // THR-773: `quintessence_restore` routes here for the same reason — the
    // restore must leave the mortal a `recent_event` receipt naming the god who
    // mended them, and the graph executor has no GameState to append it to.
    const quintessenceRestoreOps: GraphOp[] = [];
    // THR-661: `curse_artifact` is the one op that routes BOTH ways. The graph
    // executor still binds the concealed quintessence drain into the artifact
    // (THR-605 Slice 2, unchanged) — so the op is forwarded to graphOnlyOps as
    // well — while this intercept adds the half the executor cannot reach: a
    // hidden mark on the bearer, which lives on GameState, not the graph.
    const curseArtifactOps: GraphOp[] = [];
    const graphOnlyOps: GraphOp[] = [];
    for (const op of ops) {
      if (op.op === 'reveal_secret') revealSecretOps.push(op);
      else if (op.op === 'faction_verb') factionVerbOps.push(op);
      else if (op.op === 'plant_schism') plantSchismOps.push(op);
      else if (op.op === 'anoint_successor') anointSuccessorOps.push(op);
      else if (op.op === 'imbue_item') imbueItemOps.push(op);
      else if (op.op === 'bestow_power') bestowPowerOps.push(op);
      else if (op.op === 'teach_spell') teachSpellOps.push(op);
      else if (op.op === 'grant_companion') grantCompanionOps.push(op);
      else if (op.op === 'anoint_faction') anointFactionOps.push(op);
      else if (op.op === 'plant_trap') plantTrapOps.push(op);
      else if (op.op === 'quintessence_restore') quintessenceRestoreOps.push(op);
      else if (op.op === 'curse_artifact') {
        curseArtifactOps.push(op);
        graphOnlyOps.push(op); // drain stays on the executor path
      } else graphOnlyOps.push(op);
    }

    if (quintessenceRestoreOps.length > 0) {
      // THR-773 — Rekindle the Thread. Raises the target mortal back to
      // REKINDLE_RESTORE_TO_RATIO, clears the broken stamp so the predicate
      // releases immediately, and appends the receipt. The acting ascendant is
      // action.actorId; the mortal is action.targetId unless the op names one.
      for (const op of quintessenceRestoreOps) {
        const ref = op.nodeId ?? op.target ?? '$target';
        const resolvedTargetId = ref === '$target' ? action.targetId
          : ref === '$actor' ? action.actorId
            : ref;
        try {
          applyQuintessenceRestore(state, action.actorId, resolvedTargetId, tick, runtime);
        } catch {
          // Fail-soft per NFP #4: never crash the tick.
        }
      }
    }

    if (factionVerbOps.length > 0) {
      const factionId = action.targetId;
      for (const op of factionVerbOps) {
        const kind = op.factionVerbKind as
          | 'stir_dissent' | 'whisper_leader' | 'recover_doctrine' | 'surface_doubter'
          | 'kindle_a_calling'
          | undefined;
        if (!kind) continue;
        try {
          applyFactionGovernanceVerb(state, kind, factionId, {
            preferredPole: op.factionVerbPreferredPole as
              | 'protector' | 'conqueror' | 'sworn' | 'renegade' | undefined,
          });
        } catch {
          // Fail-soft per NFP #4: log nothing, never crash the tick.
        }
      }
    }

    if (plantSchismOps.length > 0) {
      const factionId = action.targetId;
      for (const op of plantSchismOps) {
        const delay = typeof op.schismResolutionDelay === 'number'
          ? op.schismResolutionDelay
          : SCHISM_PENDING_DURATION_TICKS;
        try {
          applyPlantSchism(state, runtime, factionId, action.actorId, delay, tick);
        } catch {
          // Fail-soft per NFP #4: log nothing, never crash the tick.
        }
      }
    }

    if (anointSuccessorOps.length > 0) {
      // THR-432 — Anoint Successor targets an agent; the helper resolves the
      // agent's faction from their `member_of` edges. Needs full GameState
      // (for state.tick stamping and ascendantId attribution).
      const targetAgentId = action.targetId;
      for (let i = 0; i < anointSuccessorOps.length; i++) {
        try {
          applyAnointSuccessor(state, targetAgentId, state.ascendantId);
        } catch {
          // Fail-soft per NFP #4: log nothing, never crash the tick.
        }
      }
    }

    if (imbueItemOps.length > 0) {
      // THR-508 — Imbue targets an artifact; the helper reads the ascendant's
      // primary sphere, picks a sphere-flavored effect (seeded PRNG), and
      // appends it to the artifact's `effects`. The acting ascendant is the
      // player-god (action.actorId). A locally-derived seeded PRNG keeps the
      // pick deterministic without disturbing the resolution rng stream.
      const imbueRng = mulberry32(
        state.seed + tick * 53 + hashString(action.actorId) + hashString(action.targetId),
      );
      for (const op of imbueItemOps) {
        const artifactId = op.nodeId ? op.nodeId : action.targetId;
        const resolvedArtifactId = artifactId === '$target' ? action.targetId : artifactId;
        try {
          applyImbueItem(state.graph, action.actorId, resolvedArtifactId, imbueRng, tick);
        } catch {
          // Fail-soft per NFP #4: log nothing, never crash the tick.
        }
      }
    }

    if (bestowPowerOps.length > 0) {
      // THR-512 — Bestow targets a threaded agent; the helper gates on the
      // thread's awareness, reads the ascendant's primary reach, and mints a
      // "divine gift" artifact (reach bonus + per-tick quintessence regen) the
      // agent possesses. Deterministic — no PRNG. The acting ascendant is the
      // player-god (action.actorId).
      for (const op of bestowPowerOps) {
        const agentRef = op.nodeId ? op.nodeId : action.targetId;
        const resolvedAgentId = agentRef === '$target' ? action.targetId : agentRef;
        try {
          applyBestowPower(state.graph, action.actorId, resolvedAgentId, tick);
        } catch {
          // Fail-soft per NFP #4: log nothing, never crash the tick.
        }
      }
    }

    if (teachSpellOps.length > 0) {
      // THR-1672 — Teach a Spell. Same gates and site as Bestow; the receipt names the
      // spell, read back off the grant (never off intent — Law 56).
      for (const op of teachSpellOps) {
        const agentRef = op.nodeId ? op.nodeId : action.targetId;
        const resolvedAgentId = agentRef === '$target' ? action.targetId : agentRef;
        try {
          const taught = applyTeachSpell(state, action.actorId, resolvedAgentId, tick, { recordCrossings: recordDetectionCrossings });
          if (taught.success && taught.spellName) {
            const agentName = state.graph.getNode(resolvedAgentId)?.name ?? resolvedAgentId;
            const event: TickEvent = {
              id: `teach_spell_${resolvedAgentId}_${taught.spellId}_t${tick}`,
              tick,
              type: 'ripple_consequence',
              message: `${agentName} wakes knowing ${taught.spellName}, and does not remember learning it.`,
              significance: TEACH_SPELL_RECEIPT_SIGNIFICANCE,
              actorId: resolvedAgentId,
            };
            state.recentEvents = [...(state.recentEvents ?? []), event];
            state.tickEvents = [...(state.tickEvents ?? []), event];
            if (runtime) touchStructure(runtime);
          }
        } catch {
          // Fail-soft per NFP #4: never crash the tick.
        }
      }
    }

    if (grantCompanionOps.length > 0) {
      // THR-1096 — the hire-mercenaries migration and any later action that
      // brings a person along. The bearer is the acting agent unless the op
      // names a target. Seeded from the action id + tick so a replay of the same
      // seed hires the same captain.
      for (const op of grantCompanionOps) {
        const bearerRef = op.nodeId ?? op.target ?? '$actor';
        const resolvedBearerId = bearerRef === '$actor' ? action.actorId
          : bearerRef === '$target' ? action.targetId
            : bearerRef;
        const templateId = op.companionTemplateId;
        if (!templateId || !resolvedBearerId) continue;
        try {
          mintCompanion(
            state.graph,
            templateId,
            resolvedBearerId,
            tick,
            mulberry32((state.seed + tick * 977 + hashString(action.actionId)) >>> 0),
            { source: action.templateId, respectCap: false },
          );
        } catch {
          // Fail-soft per NFP #4: never crash the tick over a companion.
        }
      }
    }

    if (anointFactionOps.length > 0) {
      // THR-513 — Anoint targets a faction node; the helper reads the
      // ascendant's primary reach (two-domain lock) and stamps a `chosen` status
      // carrying a domain-keyed power (THR-509 primitive). The per-tick consumer
      // phaseChosenFactionPowers then grants that faction's members reputation —
      // so the chosen status is no longer dead content. Deterministic — no PRNG.
      // The acting ascendant is the player-god (action.actorId).
      for (const op of anointFactionOps) {
        const factionRef = op.nodeId ? op.nodeId : action.targetId;
        const resolvedFactionId = factionRef === '$target' ? action.targetId : factionRef;
        try {
          applyAnointFaction(state.graph, action.actorId, resolvedFactionId, tick);
        } catch {
          // Fail-soft per NFP #4: log nothing, never crash the tick.
        }
      }
    }

    if (plantTrapOps.length > 0) {
      // THR-605 Slice 4 — Plant Trap targets a sublocation; the helper resolves
      // the intended victim currently present there (or on its hex) and plants a
      // PendingEncounterSeed that spawns the authored trap beat against them.
      // Needs full GameState to mutate `pendingEncounterSeeds`, so it lives here
      // in the resolution-intercept path (not the graph-executor case like the
      // other THR-605 slices). The acting ascendant is the player-god
      // (action.actorId); the target sublocation is action.targetId.
      for (const op of plantTrapOps) {
        const subRef = op.nodeId ? op.nodeId : action.targetId;
        const resolvedSublocationId = subRef === '$target' ? action.targetId : subRef;
        try {
          applyPlantTrap(state, action.actorId, resolvedSublocationId, tick);
        } catch {
          // Fail-soft per NFP #4: log nothing, never crash the tick.
        }
      }
    }

    if (curseArtifactOps.length > 0) {
      // THR-661 — the deferred half of THR-605 Slice 2. The executor binds the
      // drain to the object; this leaves the matching residue on whoever is
      // carrying it, so an investigation/veil draw can surface the curse later.
      // Fail-soft: an unpossessed artifact marks nobody and the curse still lands.
      for (const op of curseArtifactOps) {
        const artifactRef = op.nodeId ?? op.target ?? '$target';
        const resolvedArtifactId = artifactRef === '$target' ? action.targetId
          : artifactRef === '$actor' ? action.actorId
            : artifactRef;
        try {
          applyCurseMark(state, action.actorId, resolvedArtifactId, tick);
        } catch {
          // Fail-soft per NFP #4: log nothing, never crash the tick.
        }
      }
    }

    if (revealSecretOps.length > 0) {
      // THR-724 — Divine Whisper. `revealBestSecret` picks the same edge the graph op
      // did (heaviest unrevealed secret about the target) and then applies the fallout
      // the op never had access to: trust and sentiment deltas plus a chronicle line.
      // The patch's event arrays are copies of state's, so the delta is spliced back in
      // place rather than reassigned — this intercept mutates like `applyPlantTrap`.
      for (const _op of revealSecretOps) {
        try {
          const patch = revealBestSecret(state, action.actorId, action.targetId);
          if (patch.tickEvents) {
            state.tickEvents.push(...patch.tickEvents.slice(state.tickEvents.length));
          }
          if (patch.recentEvents) {
            const added = patch.recentEvents.filter(e => !state.recentEvents.includes(e));
            state.recentEvents.push(...added);
          }
        } catch {
          // Fail-soft per NFP #4: a reveal with no secret behind it is a no-op.
        }
      }
    }

    if (graphOnlyOps.length > 0) {
      const ctx = {
        actorId: action.actorId,
        targetId: action.targetId,
        locationId: action.targetId, // default — caller can override
        tick,
        // THR-1534: lets a `mark_mortal_dead` op ask the "will not die" ward.
        overrideCtx: { graph: state.graph, effectStates: state.effectStates, persisted: state, tick },
      };

      try {
        executeGraphOps(state.graph, graphOnlyOps, ctx);
      } catch {
        // Fail-soft: log but don't crash
      }
    }
  }

  // Location action post-effects (THR-401) — apply tick-bounded countdowns
  // and emit the location_action_resolved trace. Static deltas are handled
  // by the template's GraphOps above; only properties that depend on
  // currentTick are set here.
  if (LOCATION_ACTION_POST_EFFECT_TEMPLATE_IDS.has(template.id) && isStepSuccess(outcome)) {
    applyLocationActionPostEffects(state, action, template, tick);
  }

  // Phase 3: Assemble ComplicationContext for failure-tier outcome enrichment (THR-20)
  const locationId = getAgentLocationId(state.graph, action.actorId) ?? null;
  const locationNode = locationId ? state.graph.getNode(locationId) : undefined;
  const locationSubtype = (locationNode?.properties?.locationSubtype
    ?? locationNode?.properties?.locationType) as string | undefined;
  const atSettlement = !!(locationSubtype &&
    ['hamlet', 'town', 'city', 'capital'].includes(locationSubtype));
  const presentAgentIds = locationId
    ? getAgentsAtLocation(state.graph, locationId)
        .map(n => n.id)
        .filter(id => id !== action.actorId)
    : [];
  const factionIds = getFactionMembershipEdges(state.graph, action.actorId)
    .map(e => e.target);
  const activeOmenCategory = state.omenState?.primary?.category ?? null;
  const doomStage = state.doomClock?.currentStage ?? 0;
  const existingAttachments = (
    state.graph.getNode(action.actorId)?.properties?.activeAttachmentIds as string[] | undefined
  ) ?? [];
  const locationUnrest = typeof locationNode?.properties?.unrest === 'number'
    ? locationNode.properties.unrest : 0;

  // THR-1543 (fight block §12) — a fight step draws only mid-fight events, and
  // names its opponent. The step definition is resolved once more below for the
  // handler; both reads are pure.
  const complicationFightStep = resolveStepDefinition(template, action.currentStep, action.choiceHistory, action.climaxFit);
  const complicationFight = fightRoleOf(complicationFightStep)
    ? fightComplicationScope(state, action, complicationFightStep)
    : undefined;
  const complicationContext: ComplicationContext = {
    action,
    template,
    stepIndex: action.currentStep,
    locationId,
    atSettlement,
    presentAgentIds,
    factionIds,
    activeOmenCategory,
    doomStage,
    existingAttachments,
    locationUnrest,
    rng,
    graph: state.graph,
    doomIdentityComplicationBias: state.doomIdentityMatrix?.complicationBias,
    // THR-571 E2: scale-appropriate consequence tier for critical_failure.
    // THR-1537: a fight step's critical failure has the severity of the scale it
    // resolved at (`FIGHT_STEP_SCALE`), not the template's.
    critFailureSeverity: resolveCritFailureSeverity(stepScaleFor(
      template,
      resolveStepDefinition(template, action.currentStep, action.choiceHistory, action.climaxFit),
    )),
    ...(complicationFight ? { fight: complicationFight } : {}),
  };

  // Phase 3: Compute differentiated consequences (all templates for failure tiers; THR-20)
  // Phase 6: Gate removed for success tiers — all templates receive band-differentiated consequences
  // THR-1539 — a fight step's quintessence is its own harm (queued by the fight
  // handler below), so the generic band quintessence event is skipped for it.
  const fightStepDef = resolveStepDefinition(template, action.currentStep, action.choiceHistory, action.climaxFit);
  const consequence = computeOutcomeConsequence(
    action.templateId, outcome, action.actorId, tick,
    resolutionStats?.noComplications ? undefined : complicationContext,
    { fightStep: fightRoleOf(fightStepDef) !== undefined },
  );

  // Phase 6: Emit consequence_applied trace (NFP #2 inspectability)
  emitTrace({
    category: 'consequence_applied',
    summary: `consequence:${outcome} t=${tick} actor=${action.actorId}`,
    tick,
    actorId: action.actorId,
    templateId: action.templateId,
    band: outcome,
    qDelta: consequence.quintessenceEvent?.delta ?? 0,
    growthMultiplier: consequence.growthMultiplier,
    progressCounterDelta: consequence.progressCounterDelta,
    dropIntent: consequence.attachmentDropIntent
      ? { tierHint: consequence.attachmentDropIntent.tierHint, weight: consequence.attachmentDropIntent.weight }
      : null,
    complicationId: consequence.complication?.templateId ?? null,
  });

  // Phase 3: Queue quintessence effect from outcome consequence
  if (consequence.quintessenceEvent && state.pendingQuintessenceEvents) {
    state.pendingQuintessenceEvents.push(consequence.quintessenceEvent);
  }

  // Phase 3: Apply complication effects and generate complication tick event (THR-20)
  let complicationProseShown = consequence.complication?.prose;
  if (consequence.complication) {
    const complicationOutcome: ComplicationEffectsOutcome = {};
    const complicationEvents = applyComplicationEffects(
      consequence.complication.effects,
      complicationContext,
      state,
      tick,
      consequence.complication.name,
      complicationOutcome,
      consequence.complication.templateId,
    );
    events.push(...complicationEvents);
    // THR-2255 — the Doom feeds at a place. On tended ground the complication says the
    // ground held (its `heldProse`, picked by tick — no rng draw); on untended ground,
    // while the god holds Rebuke, the fed line names the answer.
    const complicationProse = complicationProseShown = doomFeedProse(
      consequence.complication,
      complicationOutcome,
      state,
      tick,
      state.graph.getNode(action.actorId)?.name,
    );

    // Emit a 'complication' tick event for narrative visibility
    const severity = consequence.complication.severity;
    // alert-chronicle: complication
    const complicationNotification: import('../types/notification').NotificationDirective | undefined =
      severity === 'severe'
        ? { channel: 'alert', icon: 'discovery' }
        : severity === 'standard'
          ? { channel: 'toast' }
          : undefined; // minor complications: no toast
    events.push({
      id: `complication_${tick}_${action.actionId}`,
      tick,
      type: 'complication',
      message: `${consequence.complication.name} — ${complicationProse}`,
      significance: 0.3 + consequence.complication.significanceBoost,
      actorId: action.actorId,
      sphere: undefined,
      notification: complicationNotification,
    });
  }

  // THR-1538 (plan doc §5–6) — the fight handler. It sits here, after the
  // consequence and its complication are selected and before growth and
  // `advanceStep`, so the clock-full check can end the fight in this same step.
  // `fightAction` carries the updated `fightState` into everything below; for an
  // ordinary step it is `action` itself.
  // THR-1539 — it also queues the step's harm, lands its band condition and carries
  // its momentum; harm reads the step's resolved difficulty (plan doc §3c, §7).
  // THR-1540 — and it takes the fight's forks (temper, then concession), on the
  // step rng after the core's draws, weighing the dealt hand's lean.
  let fightAction = fightRoleOf(fightStepDef)
    ? applyFightStepResult(state, action, template, fightStepDef, outcome, tick, {
      difficulty: resolutionStats?.difficulty ?? fightStepDef.difficulty,
      // THR-1541 — the fight events raise the step's outcome on its resolved reach.
      reach: resolutionStats?.reach ?? fightStepDef.reach,
      rng,
      handNudges: composeDealtStepFromState(fightStepDef, state).step.nudges,
      // THR-1543 — the step complication's fight effects, applied by the handler.
      complicationEffects: consequence.complication?.effects,
      events,
      // THR-1556 — a duel step carries the opponent's band, rolled with the fighter's.
      ...(resolutionStats?.opponentRoll ? { opponentRoll: resolutionStats.opponentRoll } : {}),
    })
    : action;

  // Apply capability growth from step resolution
  //
  // THR-1247 — composed for the same reason the resolution site above is, and
  // for one more: this `step` is what `applyAgentDecidedBranches` reads
  // `nudges` off to weigh the hand's pole lean. No shipped play profile carries
  // a `poleLean` yet, so today this changes nothing — but the two derivations
  // of the same step must not be allowed to disagree about what was in the
  // hand, which is precisely the kind of drift that only surfaces once the
  // corpus lands (THR-1248) and then reads as a branch bug.
  const step = composeDealtStepFromState(
    resolveStepDefinition(template, action.currentStep, action.choiceHistory, action.climaxFit),
    state,
  ).step;
  // THR-1537 (plan doc §3c) — below, every post-roll reader of the step's reach
  // or difficulty reads `resolutionStats?.reach ?? step.reach` (and likewise for
  // difficulty): what the step actually tested. Identical to the authored values
  // on every ordinary step, since the resolver sets neither field for them.
  const stepMetadata = getStepOutcomeMetadata(step, outcome);
  const metadataReputationDelta = applyOutcomeReputationDelta(state, action.actorId, stepMetadata);
  // THR-783: authored step-outcome effects (conditions, marks, seeds …). No-ops for
  // every template that declares none; the helper owns its own tracing and cache
  // invalidation, so the result is intentionally unbound here.
  // THR-1664: the effects also learn how the encounter ends (undefined while it goes
  // on), so a band-aware effect (`sharpen_clue`) agrees with the ending prose.
  applyStepOutcomeEffects(
    state, action, stepMetadata, outcome, tick, runtime,
    terminalActionOutcome(fightAction, outcome, template),
  );
  const branchConsequence = applyGateDutyBranchConsequences(
    state,
    action,
    template,
    outcome,
  );
  state.clearanceGateStates = branchConsequence.clearanceGateStates;
  clearanceSuffix += branchConsequence.suffix;
  let promotionTraitGranted: string | undefined;
  let growthApplied = 0;
  let growthDomain: string | undefined;
  let growthTierFrom: number | undefined;
  let growthTierTo: number | undefined;
  // THR-2220 — a landed dream that found nothing to take hold of grows nothing:
  // its receipt says the cast found no hold, and a "Heart grew" chip beside that
  // line read as the screen contradicting itself. Withholding the growth (rather
  // than hiding its chip) keeps the sheet and the receipt telling one story. The
  // cause is already on the trail: the executor emitted `influence.no_lean` for
  // this cast when its `apply_influence` op wrote nothing.
  const castFoundNoHold =
    !!step && isStepSuccess(outcome) && castStepFoundNoHold(state.graph, action.actorId, action.targetId, step);
  if (step) {
    // Unified action difficulty is 0-1; scale to 0-100 for growth computation
    const difficultyScaled = (resolutionStats?.difficulty ?? step.difficulty) * 100;
    const isSuccess = isStepSuccess(outcome);
    const tierPromotionEligible = Boolean(isSuccess && stepMetadata?.tierPromotionEligible);
    // Only the growth is withheld on a no-hold cast; artifact presence below still records.
    const growthResult: GrowthResult = castFoundNoHold
      ? {
          domain: (resolutionStats?.reach ?? step.reach),
          growthApplied: 0,
          previousCapability: 0,
          newCapability: 0,
          previousTier: 1,
          newTier: 1,
          tierCrossed: false,
        }
      : applyEncounterGrowth(
      state.graph,
      action.actorId,
      (resolutionStats?.reach ?? step.reach),
      difficultyScaled,
      isSuccess,
      tierPromotionEligible,
      consequence.growthMultiplier, // Phase 3: outcome-differentiated growth (1.5 crit, 0.5 at-cost)
      // THR-1241: `tier_advancement_cost_multiplier` reads here.
      { graph: state.graph, effectStates: state.effectStates, persisted: state, tick },
    );
    // THR-1521: the things carried through this step were present in it (see
    // `encounter.ts` for the legacy road — both roads, or neither).
    const presence = recordArtifactEncounterPresence(state.graph, action.actorId, tick);
    // THR-1538 — a fight records the Storied things whose level rose during it, so
    // plan doc 4's chips read a state-backed list (Law 56) rather than a trace.
    if (fightAction.fightState && presence.climbed.length > 0) {
      const climbs = new Set(fightAction.fightState.storiedClimbs);
      for (const c of presence.climbed) climbs.add(c.artifactId);
      fightAction = { ...fightAction, fightState: { ...fightAction.fightState, storiedClimbs: [...climbs] } };
    }
    growthApplied = growthResult.growthApplied;
    growthDomain = growthResult.domain;
    growthTierFrom = growthResult.previousTier;
    growthTierTo = growthResult.newTier;

    // Handle tier promotion if crossed
    if (growthResult.tierCrossed) {
      // THR-1815: the info card lists the domain the aftermath is about to name.
      const tierCrossRecorded = recordTierCross(
        state.graph, action.actorId, (resolutionStats?.reach ?? step.reach), tick,
      );
      if (tierCrossRecorded && runtime) touchWorld(runtime);
      const promotion = handleTierPromotion(
        state.graph,
        action.actorId,
        (resolutionStats?.reach ?? step.reach),
        growthResult.newTier,
      );

      const actorNode = state.graph.getNode(action.actorId);
      const agentName = actorNode?.name ?? 'An agent';
      if (promotion.traitGranted) {
        promotionTraitGranted = promotion.traitGranted;
        events.push({
          // Tick embedded (THR-853): the action id alone is not unique here — a
          // multi-step action resolves one step per tick and can cross a tier on
          // more than one of them, so `ua_12_promotion` was minted on ticks 26
          // and 28 of a seed-42 run. Only one step of an action resolves per
          // tick, so the tick is a sufficient discriminator.
          id: `ua_${action.actionId}_promotion_${tick}`,
          tick,
          type: 'tier_promotion',
          message: `${agentName} reached ${(resolutionStats?.reach ?? step.reach)} tier ${growthResult.newTier}: "${promotion.traitGranted}"`,
          significance: 0.8,
          actorId: action.actorId,
          // THR-1986: the Chronicle tells growth only for a threaded mortal, in words.
          chronicleGate: 'threaded_only',
          playerProse: buildTierUpProse(
            state.graph, action.actorId, agentName, (resolutionStats?.reach ?? step.reach), promotion.traitGranted,
          ),
        });
      }

      // Balance telemetry: growth_applied
      if (runtime) {
        recordBalanceEvent(runtime, {
          tick,
          kind: 'growth_applied',
          agentId: action.actorId,
          sourceSystem: 'unified_action',
          templateId: action.templateId,
          reach: (resolutionStats?.reach ?? step.reach),
          growthReach: (resolutionStats?.reach ?? step.reach),
          growthDelta: growthResult.growthApplied,
          newTier: growthResult.newTier,
          ...(tierCrossRecorded ? { tierCrossRecorded: true } : {}),
        });
      }
    }
  }

  // THR-894: agent-decided branches. Any `decidedBy` fork keying off the step
  // that just resolved is decided here — the last moment a choice can land and
  // still be visible when `advanceStep` resolves the next step's definition.
  // No-op for every template with no such branch, which is every template
  // shipped today.
  const branchDecision = applyAgentDecidedBranches(state, fightAction, template, step, tick, rng);
  state.archetypeDrift = branchDecision.archetypeDrift;
  const decidedAction = branchDecision.action;

  // Advance step or complete action. THR-1100: the next step's duration ramps
  // off the target's tier under the same marker that scaled `effectiveDifficulty`
  // above, so a multi-step tier-scaled template stays scaled past step 0.
  let finalAction = advanceStep(
    decidedAction, outcome, template, rng,
    state.graph.getNode(action.targetId)?.properties,
  );

  // THR-1538 (plan doc §6) — the dispatcher's call site on the rolled route. A set
  // result resolved the action in `advanceStep` just now, so this runs exactly once
  // per fight: it writes the result memory, runs `onFightEnded`, and traces
  // `fight.end`, all before the aftermath below reads the choice history.
  if (finalAction.resolved && finalAction.fightState?.result) {
    const ended = finalizeFightEnd(state, finalAction, template, {
      tick,
      rng,
      runtime,
      overrideCtx: { graph: state.graph, effectStates: state.effectStates, persisted: state, tick },
      // THR-1557 — a duel's mercy fork weighs the ending step's dealt hand.
      ...(fightRoleOf(fightStepDef) ? { handNudges: composeDealtStepFromState(fightStepDef, state).step.nudges } : {}),
    }, true);
    finalAction = ended.action;
    events.push(...ended.events);
    // THR-1541 (plan doc §9) — a rolled fight always raised `combat_started` at its
    // first step, so its end is raised for both sides, whatever the result.
    raiseFightEnded(state, action.actorId, finalAction.fightState?.opponentId ?? null, rng);
  }

  // Partial_progress complication: give the next step a head start (THR-119).
  // Read fraction directly from the ComplicationResult effects — no transient node property needed.
  if (!finalAction.resolved && consequence.complication) {
    const ppEffect = consequence.complication.effects.find(
      (e): e is { type: 'partial_progress'; fraction: number } => e.type === 'partial_progress',
    );
    if (ppEffect) {
      const fraction = Math.min(1, Math.max(0, ppEffect.fraction));
      // Never allow the head start to complete the step immediately (cap at duration - 1).
      const headStart = Math.min(
        Math.floor(fraction * finalAction.stepDuration),
        Math.max(0, finalAction.stepDuration - 1),
      );
      if (headStart > 0) {
        finalAction = { ...finalAction, stepProgress: headStart };
        emitTrace({
          tick,
          category: 'complication_partial_progress',
          agentId: action.actorId,
          templateId: action.templateId,
          stepIndex: action.currentStep,
          fraction,
          headStart,
          stepDuration: finalAction.stepDuration,
          summary: `partial_progress: next step gets ${headStart}/${finalAction.stepDuration} ticks head start`,
        } as any);
      }
    }
  }

  // Accumulate per-step complication result (THR-20)
  if (consequence.complication !== undefined) {
    const prevComplications = action.stepComplications ?? [];
    // THR-2255 — the Stage and the chapter archive read this entry's `prose`, so it carries
    // the line the player was shown (the held line on tended ground, the fed line with its
    // Rebuke sentence), never the raw template line beside a contradicting tick event.
    const rawComplication = consequence.complication;
    const shownProse: string | undefined = complicationProseShown;
    const shownComplication: typeof rawComplication = rawComplication && typeof shownProse === 'string' && shownProse !== rawComplication.prose
      ? { ...rawComplication, prose: shownProse }
      : rawComplication;
    finalAction = {
      ...finalAction,
      stepComplications: [...prevComplications, shownComplication],
    };
  }

  // THR-636: freeze the enriched prose the player saw for this just-resolved
  // step so the encounter step-navigator can replay it exactly. Placeholders
  // ({ally}, {artifact}) resolve against live world state, so re-rendering later
  // could show a *different* past — capture-at-resolution is the design. The
  // seeded resolution `rng` is threaded into enrichProse so
  // the same seed + same tick stores the same record (NFP #3). Fail-soft: any
  // throw stores the raw template prose and never crashes the tick loop.
  if (step) {
    const resolvedStepIndex = action.currentStep;
    let narrativeProse = step.narrativeTemplate ?? '';
    let afterimageProse: string | undefined;
    // THR-2187 — what the played cards did, each line raw until enriched below.
    // `activeNudges` still holds this step's committed hand: the lifecycle drops
    // it only when the step advances (unifiedActionLifecycle, THR-1801).
    const rawCardLines = cardBandLines(step, action.activeNudges, outcome, undefined, resolutionStats?.reach ?? step.reach);
    let cardLines: string[] = rawCardLines.map(c => formatCardLine(c.name, c.line));
    try {
      const proseCtx = gatherNarrativeContext(
        state.graph,
        action.actorId,
        undefined,
        undefined,
        state.doomIdentityMatrix,
        state,
        tick,
        {
          targetId: action.targetId, // THR-694 — name the scene's other party in prose
          // THR-696 — name the scene's cast in the frozen step prose, so the replayed
          // record shows the same people the player was shown at resolution time.
          supportBundle: template.supportBundle,
          supportBindings: action.supportBindings,
          // THR-573 — the template's context fragments, so `{frag:*}` in this step's
          // prose binds to the scene's place/counterpart axes at render time.
          contextFragments: template.contextFragments,
          contextFragmentTemplateId: template.id,
          bindsFaction: template.bindsFaction,
          requiredTargetTraits: template.requiredTargetTraits,
          templateReach: openingColorationReach(template), // THR-1635 — the {frag:place_fact} line
          // THR-1516 — the template id keys `{sphere_flavor}`'s approach lookup.
          templateId: template.id,
        },
      );
      narrativeProse = enrichProse(step.narrativeTemplate ?? '', proseCtx, { runtime, rng }) || narrativeProse;
      const rawAfterimage = isStepSuccess(outcome) ? step.successAfterimage : step.failureAfterimage;
      if (rawAfterimage) {
        const stepCtx = { ...proseCtx, outcomeBand: stepOutcomeToOutcomeBand(outcome) };
        afterimageProse = enrichProse(rawAfterimage, stepCtx, { runtime, rng });
      }
      if (rawCardLines.length > 0) {
        const cardCtx = { ...proseCtx, outcomeBand: stepOutcomeToOutcomeBand(outcome) };
        cardLines = rawCardLines.map(c => {
          try {
            return formatCardLine(c.name, enrichProse(c.line, cardCtx, { runtime, rng }) || c.line);
          } catch {
            return formatCardLine(c.name, c.line);
          }
        });
      }
    } catch {
      // narrativeProse already holds the raw template; a malformed step never sinks the tick.
    }
    // The swing sentence leads the card lines, so the veil and the Ledger both say it.
    if (resolutionStats?.cardSwing) cardLines = [CARD_SWING_LINES[resolutionStats.cardSwing], ...cardLines];
    // And the ground's, after it: the place the god holds, named where it decided the step.
    if (resolutionStats?.groundHeld) cardLines = [...cardLines, GROUND_HELD_LINE.replace('{place}', resolutionStats.groundHeld)];
    const choiceMemory = action.choiceHistory?.find(c => c.stepIndex === resolvedStepIndex);
    const record: StepProseRecord = {
      index: resolvedStepIndex,
      label: step.narrativeTemplate
        ? `Step ${resolvedStepIndex + 1}: ${(resolutionStats?.reach ?? step.reach)}`
        : `Step ${resolvedStepIndex + 1}`,
      narrativeProse,
      afterimageProse,
      outcome,
      reach: (resolutionStats?.reach ?? step.reach),
      choiceId: choiceMemory?.choiceId,
      choiceText: choiceMemory?.choiceText,
      complicationProse: complicationProseShown,
      tick,
      // THR-2180 — freeze the odds word only for a step that actually rolled.
      ...(resolutionStats && !resolutionStats.fightEnd && Number.isFinite(resolutionStats.probability)
        ? { forecastTier: classifyStepForecastTier(resolutionStats.probability) }
        : {}),
      ...(cardLines.length > 0 ? { cardLines } : {}),
      ...(resolutionStats?.cardSwing ? { cardSwing: resolutionStats.cardSwing } : {}),
      ...(resolutionStats?.groundHeld ? { groundHeld: resolutionStats.groundHeld } : {}),
      // The fate needle: where the d100 landed against the chance it met, frozen at the roll.
      ...(resolutionStats && !resolutionStats.fightEnd && Number.isFinite(resolutionStats.probability)
        && Number.isFinite(resolutionStats.roll) && resolutionStats.roll > 0
        ? {
          fate: {
            roll: resolutionStats.roll,
            probability: resolutionStats.probability,
            ...(resolutionStats.cardFreeProbability !== undefined
              ? { cardFreeProbability: resolutionStats.cardFreeProbability }
              : {}),
          },
        }
        : {}),
    };
    const priorRecords = (finalAction.stepProseHistory ?? []) as readonly StepProseRecord[];
    const mergedRecords = [...priorRecords, record];
    const cappedRecords =
      mergedRecords.length > STEP_PROSE_HISTORY_MAX
        ? mergedRecords.slice(mergedRecords.length - STEP_PROSE_HISTORY_MAX)
        : mergedRecords;
    finalAction = { ...finalAction, stepProseHistory: cappedRecords };
    emitTrace({
      category: 'encounter_step_prose_recorded',
      tick,
      actionId: action.actionId,
      actorId: action.actorId,
      stepIndex: resolvedStepIndex,
      outcomeBand: stepOutcomeToOutcomeBand(outcome),
      reach: (resolutionStats?.reach ?? step.reach),
      proseLength: narrativeProse.length,
      forecastTier: record.forecastTier,
      summary: `step_prose_recorded: ${template.name} step ${resolvedStepIndex + 1} ${outcome}`,
    } as any);
  }

  // THR-1670 — freeze the step cast's record on the action: the decision (so the
  // forecast and a later read agree), and for a cast the band's verdict, the
  // writes a chip may name, and the cast line and backlash line in words.
  if (stepCastRecord) {
    if (stepCastRecord.decision === 'cast' && stepCastRecord.spellId && !stepCastRecord.refused) {
      const spell = resolveSpellTemplate(state.graph, stepCastRecord.spellId);
      const prose = freezeCastLine(
        state,
        stepCastRecord.landed ? spell?.castProse?.landed : spell?.castProse?.fizzled,
        stepCastRecord,
      );
      const backlashProse = freezeCastLine(state, stepCastRecord.backlashProse, stepCastRecord);
      stepCastRecord = {
        ...stepCastRecord,
        ...(prose ? { prose } : {}),
        ...(backlashProse ? { backlashProse } : {}),
      };
    }
    finalAction = {
      ...finalAction,
      stepCasts: { ...(finalAction.stepCasts ?? {}), [action.currentStep]: stepCastRecord },
    };
  }

  const resolvedReward = finalAction.resolved
    ? resolveUnifiedReward(action, outcome, stepMetadata, state, tick, runtime)
    : undefined;
  const rewardName = resolvedReward?.displayName;

  // Phase 5: migrated encounter templates should carry forward the real
  // faction reputation and reputation-tally progression they already had in
  // the legacy runtime. Non-encounter unified actions naturally no-op here.
  // THR-2042 — the faction a completed faction encounter counted for (null otherwise).
  let commissionFactionId: string | null = null;
  if (isStepSuccess(outcome)) {
    const encounterCompleted = finalAction.resolved && isActionSuccess(finalAction.outcome);
    const creditedFactionId = processFactionEncounterReputation(
      state.graph,
      action.actorId,
      action.templateId,
      true,
      encounterCompleted,
      tick,
    );
    if (encounterCompleted) commissionFactionId = creditedFactionId;
    processReputationTally(
      state.graph,
      action.actorId,
      action.templateId,
      true,
      encounterCompleted,
      tick,
    );

    // THR-803: the production write half of encounter chains. This is the site that
    // owns graph writes for a just-resolved encounter, which is why the call lives
    // here and not in `unifiedActionLifecycle.ts` (pure, no graph access). Gated on
    // the *whole encounter* landing successfully — a chain stage is a completed
    // narrative beat, not a passed step — matching `encounterCompleted` above.
    // No-ops for the ~all templates that belong to no chain.
    if (encounterCompleted) {
      applyChainStageCompletion(
        state.graph,
        action.actorId,
        action.templateId,
        tick,
        runtime,
      );
    }
  }

  const aftermathChanges: EncounterAftermathChange[] = [];
  const actorName = beforeSnapshot.actorName;
  // THR-1004 — every derived sentence below is built by `engine/aftermathWords.ts`,
  // never assembled here. That is what keeps the words-never-numerals rule
  // testable at one address instead of at eleven template literals.
  //
  // THR-1082 — and every builder now returns the *structure* it spent on that
  // sentence too. `derivedFields` copies it onto the change verbatim, so the
  // chip surface can draw an icon, a direction and a cluster instead of parsing
  // English back out of a finished string. One helper rather than four repeated
  // property lists, so a builder gaining a field cannot reach some call sites
  // and miss others.
  const derivedFields = (sentence: DerivedChange) => ({
    stateNoun: sentence.stateNoun,
    direction: sentence.direction,
    magnitude: sentence.magnitude,
    storyWeight: sentence.storyWeight,
  });
  /**
   * THR-1467 — ids of earlier per-step growth changes this step's growth absorbs.
   *
   * A multi-step encounter whose steps share a reach grows that reach once per
   * step, and each growth minted its own change — so Snow on the Pass, whose two
   * steps are both Stone, ended on two `BOON · STONE` chips that were identical
   * down to the cluster. Both grants were real; what the ending could not say is
   * which was which, because there is nothing to tell: one reach moved, twice.
   *
   * So the ending states the reach's *net* movement, which is the state the sheet
   * will show and what Law 56 makes the chip answerable for. Folding here rather
   * than at the chip surface keeps one reading of the encounter: the receipt and
   * the trace consumers read the same list the player does, and the surface stays
   * a renderer. Distinct reaches never fold — a Stone step and an Eye step are two
   * different things that grew, and those already read as two chips.
   */
  let supersededGrowthIds: readonly string[] = [];
  if (growthApplied > 0 && growthDomain) {
    const priorGrowth = (action.aftermathChanges ?? []).filter(
      c => c.kind === 'growth' && c.id.endsWith(`:growth:${growthDomain}`),
    );
    // Re-band the total, never the bands: `magnitudeBandIndex` is not additive,
    // so two `▲▲` steps are re-banded from their summed amount inside
    // `growthSentence` rather than by adding triangles.
    const totalApplied = priorGrowth.reduce(
      (sum, c) => sum + (c.magnitude?.raw ?? 0),
      growthApplied,
    );
    // A tier that turned over on *either* step is still a beat on the folded
    // change — the mastery crossing is the story, and it must not be swallowed
    // by a later incidental step in the same reach.
    const tierCrossedNow =
      growthTierFrom != null && growthTierTo != null && growthTierTo > growthTierFrom;
    const tierCrossed = tierCrossedNow || priorGrowth.some(c => c.storyWeight === 'beat');
    const sentence = growthSentence({
      actorName,
      domain: growthDomain,
      applied: totalApplied,
      tierCrossed,
    });
    supersededGrowthIds = priorGrowth.map(c => c.id);
    aftermathChanges.push({
      // Step-free once folded: the change speaks for the reach across the whole
      // encounter, so pinning it to the step that happened to land last would be
      // the same half-truth the two chips told.
      id: priorGrowth.length > 0
        ? `${action.actionId}:growth:${growthDomain}`
        : `${action.actionId}:step:${action.currentStep}:growth:${growthDomain}`,
      kind: 'growth',
      title: `${reachDisplayName(growthDomain)} grew`,
      detail: sentence.detail,
      concepts: sentence.concepts,
      ...derivedFields(sentence),
      polarity: 'gain',
      actorId: action.actorId,
      actorName,
    });
  }
  if (promotionTraitGranted) {
    const sentence = traitGrantedSentence({ actorName, traitLabel: promotionTraitGranted });
    aftermathChanges.push({
      id: `${action.actionId}:step:${action.currentStep}:trait:${promotionTraitGranted}`,
      kind: 'trait',
      title: 'A new trait surfaced',
      detail: sentence.detail,
      concepts: sentence.concepts,
      ...derivedFields(sentence),
      polarity: 'gain',
      actorId: action.actorId,
      actorName,
    });
  }

  // THR-1789 — the authored and branch reputation shifts no longer push their
  // own rows here. They fold with the snapshot residual into one net row per
  // mortal after the final snapshot, below.

  // Emit trace
  emitTrace({
    id: 0,
    category: 'action_execution',
    tick,
    timestamp: tick,
    summary: `${template.name} step ${action.currentStep} ${outcome}`,
    agentId: action.actorId,
    templateId: action.templateId,
    actorId: action.actorId,
    outcome,
    opsApplied: outcome === 'success' ? ops.length : 0,
    opsFailed: outcome === 'failure' ? ops.length : 0,
    duration: action.stepDuration,
  } as any);

  // ── Consumable charges: spend one on a matching-reach step (THR-1239) ──
  //
  // Placed at STEP completion, not action completion: a charge is a use of the
  // item, and a five-step encounter uses a matching item five times. The
  // action-trigger block further down is gated on `finalAction.resolved`, which
  // is the wrong granularity for this.
  //
  // `chargesRemaining` had no decrement anywhere before this, so the tick
  // handler's destroy-at-0 branch was unreachable and every charged item was
  // effectively unlimited.
  if (step) {
    const chargeStates = state.effectStates ?? new Map<string, EffectRuntimeState>();
    const chargeResult = spendConsumableCharges(
      state.graph,
      action.actorId,
      (resolutionStats?.reach ?? step.reach),
      chargeStates,
      tick,
    );
    if (chargeResult.spent > 0) {
      state.effectStates = chargeResult.updatedStates;
    }
  }

  // Timeline: ACTION_STEP event
  if (step && resolutionStats) {
    // Phase 3: map rich step outcome to timeline result label
    const timelineResult = isStepSuccess(outcome) ? 'PASS' : 'FAIL';
    const costSuffix = outcome === 'success_at_cost' ? '_COST' : '';
    const critPrefix = outcome === 'critical_success' ? 'CRIT_' : outcome === 'critical_failure' ? 'CRIT_' : '';
    appendEvent(action.actorId, {
      phase: 'ACTION_STEP',
      tick,
      template: template.name,
      step: `${action.currentStep + 1}/${template.steps.length}`,
      reach: (resolutionStats?.reach ?? step.reach),
      diff: (resolutionStats?.difficulty ?? step.difficulty),
      cap: resolutionStats.capability,
      prob: resolutionStats.probability,
      roll: resolutionStats.roll,
      result: `${critPrefix}${timelineResult}${costSuffix}`,
      // THR-1247 — how many cards the Repertoire supplied. `step` here is the
      // composed step, so this counts what the player was actually dealt.
      // Omitted entirely on a fully-authored hand (every shipped template), so
      // the column stays absent rather than reading as a meaningful zero.
      ...(step.deal
        ? { dealt: (step.nudges ?? []).filter((n) => isDealtNudgeId(n.id)).length }
        : {}),
    });

    // Balance telemetry: step_resolved — Phase 3: preserves rich outcome type
    if (runtime) {
      recordBalanceEvent(runtime, {
        tick,
        kind: 'step_resolved',
        agentId: action.actorId,
        sourceSystem: 'unified_action',
        templateId: action.templateId,
        stepIndex: action.currentStep,
        reach: (resolutionStats?.reach ?? step.reach),
        difficulty: (resolutionStats?.difficulty ?? step.difficulty),
        capability: resolutionStats.capability,
        probability: resolutionStats.probability,
        roll: resolutionStats.roll,
        result: outcome as BalanceEvent['result'],
      });
    }
  }

  // Timeline: ACTION_END + balance telemetry when the action fully resolves.
  if (finalAction.resolved) {
    recordResolvedActionTelemetry(action, finalAction, template, tick, runtime);
  }

  // ── Action trigger: action_complete / encounter_success / encounter_failure (TB-104 Phase 1B) ──
  //
  // THR-1538 (plan doc §6) — a fight feeds the ladder its result's outcome, not the
  // last step's band: a yield after an at-cost wound must not fire success items.
  if (finalAction.resolved) {
    const ladderOutcome: StepOutcome = finalAction.fightState?.result
      ? FIGHT_RESULT_ACTION_OUTCOME[finalAction.fightState.result]
      : outcome;
    fireResolvedActionTriggers(state, action, template, ladderOutcome, tick, rng, runtime, aftermathChanges);
  }

  // Generate tick event
  const actorNode = state.graph.getNode(action.actorId);
  const currentActorName = actorNode?.name ?? actorName;
  if (resolvedReward) {
    // THR-2095 — a harmful draw is a scar on any band: never "gained", never a boon,
    // and it says why, so a won step that still scars reads as a cost of winning.
    const harmful = resolvedReward.harmful === true;
    // THR-2258 — harm decides gain, not the band: a harmless draw on a lost step is
    // a consolation BOON ("still came away with"), never a scar.
    const gained = !harmful;
    const link = rewardLinkTarget(state.graph, resolvedReward.instanceId);
    const sentence = rewardSentence({
      actorName: currentActorName,
      rewardName: resolvedReward.displayName,
      rewardId: link.entityId,
      visualKind: link.visualKind,
      gained,
      consolation: gained && !isStepSuccess(outcome),
      ...(resolvedReward.taughtSpellName ? { learnedSpellName: resolvedReward.taughtSpellName } : {}),
    });
    aftermathChanges.push({
      id: `${action.actionId}:step:${action.currentStep}:item:${rewardName}`,
      kind: 'item',
      title: gained ? 'A reward changed hands' : 'The scene cost something tangible',
      detail: sentence.detail,
      concepts: sentence.concepts,
      ...derivedFields(sentence),
      polarity: gained ? 'gain' : 'loss',
      ...(harmful
        ? {
          harmful: true,
          category: 'scar' as const,
          causeClause: rewardHarmCauseClause({ tags: resolvedReward.tags ?? [], stepWon: isStepSuccess(outcome) }),
        }
        : {}),
      actorId: action.actorId,
      actorName: currentActorName,
    });
  }

  const finalSnapshot = snapshotEncounterResolutionContext(state, action);
  const reputationDelta = finalSnapshot.reputationScore - beforeSnapshot.reputationScore;
  // THR-1789 — one reputation row per mortal, carrying the encounter's net.
  // The step's three producers (authored, branch, residual) sum to the
  // measured movement. The residual is what the other two do not explain, so
  // nothing is counted twice. The step then folds into the row earlier steps
  // left, under one stable id, as capability growth does (THR-1467). A net
  // that cancels to nothing removes the row.
  const reputationParts = stepReputationParts({
    authored: metadataReputationDelta,
    branch: branchConsequence.reputationDelta,
    total: reputationDelta,
  });
  let supersededReputationIds: readonly string[] = [];
  // THR-2257 — a lost ending settles the row to its final band: the earlier
  // steps' gains are forfeited, so "lost" never sits over "rose". Runs even on
  // an ending step that moved nothing, since an earlier step's gain may stand.
  const lostEnding = finalAction.resolved
    && (isLostActionOutcome(finalAction.outcome) || ending?.contestLost === true);
  if (reputationParts.net !== 0 || lostEnding) {
    const foldArgs = {
      prior: action.aftermathChanges,
      actionId: action.actionId,
      actorId: action.actorId,
    };
    const fold = foldActorReputation({ ...foldArgs, stepNet: reputationParts.net });
    supersededReputationIds = fold.supersededIds;
    let rowNet = fold.net;
    const priorNet = foldActorReputation({ ...foldArgs, stepNet: 0 }).net;
    if (!lostEnding) {
      // Review round 2 — record how much of the chapter's gain stands on the
      // score, so a later lost ending can forfeit it exactly, even after decay
      // has carried the score across neutral.
      finalAction = {
        ...finalAction,
        reputationGainGap: nextReputationGainGap({
          prior: action.reputationGainGap,
          tick,
          score: finalSnapshot.reputationScore,
          priorNet,
          stepNet: reputationParts.net,
        }),
      };
    }
    if (lostEnding) {
      const settle = settleLostEncounterReputation({
        priorNet,
        stepNet: reputationParts.net,
        gainCap: lostEndingGainCap({
          record: action.reputationGainGap,
          tick,
          scoreBeforeEndingStep: beforeSnapshot.reputationScore,
        }),
      });
      rowNet = settle.settledNet;
      if (settle.correction !== 0) {
        const scoreOf = () => (state.graph.getNode(action.actorId)?.properties?.reputationScore as number | undefined)
          ?? DEFAULT_REPUTATION;
        const scoreBefore = scoreOf();
        applyReputationScoreDelta(state, action.actorId, settle.correction);
        // Traced as applied: the [0, 1] clamp may swallow part of the correction.
        const applied = scoreOf() - scoreBefore;
        // Review round 2 — the row reports what the sheet shows, so a correction
        // the floor clamp swallowed comes back out of the settled net.
        rowNet = settle.settledNet + (applied - settle.correction);
        if (Math.abs(rowNet) <= REPUTATION_FOLD_EPSILON) rowNet = 0;
        emitTrace({
          tick,
          category: 'reputation_lost_encounter_settled',
          agentId: action.actorId,
          actionId: action.actionId,
          templateId: action.templateId,
          outcome: ending?.contestLost ? 'contested_lost' : (finalAction.outcome ?? 'failure'),
          priorNet,
          stepNet: reputationParts.net,
          correction: applied,
          settledNet: rowNet,
          summary: `${action.templateId} lost: reputation settled ${(priorNet + reputationParts.net).toFixed(3)} → ${rowNet.toFixed(3)}`,
        });
      }
    }
    if (rowNet !== 0) {
      // The checkpoint's clause is true only when its judgement is the whole
      // movement the row reports.
      const branchOnly = !fold.hadPrior
        && reputationParts.branch !== 0
        && reputationParts.authored === 0
        && reputationParts.residual === 0;
      const sentence = reputationSentence({
        actorName: currentActorName,
        actorId: action.actorId,
        delta: rowNet,
        flavour: branchOnly ? 'branch' : 'authored',
      });
      aftermathChanges.push({
        id: reputationFoldId(action.actionId, action.actorId),
        kind: 'reputation',
        title: 'Reputation shifted',
        detail: sentence.detail,
        concepts: sentence.concepts,
        ...derivedFields(sentence),
        polarity: rowNet > 0 ? 'gain' : 'loss',
        actorId: action.actorId,
        actorName: currentActorName,
      });
    }
  }

  for (const [factionId, afterMembership] of finalSnapshot.factionMemberships.entries()) {
    const beforeMembership = beforeSnapshot.factionMemberships.get(factionId);
    if (!beforeMembership) continue;
    const delta = afterMembership.reputation - beforeMembership.reputation;
    const rankChanged = afterMembership.role !== beforeMembership.role;
    if (Math.abs(delta) <= 0.0001 && !rankChanged) continue;
    const sentence = factionStandingSentence({
      actorName: currentActorName,
      factionId,
      factionName: afterMembership.factionName,
      delta: Math.abs(delta) <= 0.0001 ? 0 : delta,
      beforeRole: beforeMembership.role,
      afterRole: afterMembership.role,
    });
    aftermathChanges.push({
      id: `${action.actionId}:step:${action.currentStep}:faction:${factionId}`,
      kind: 'faction_reputation',
      title: `${afterMembership.factionName} changed its measure`,
      detail: sentence.detail,
      concepts: sentence.concepts,
      ...derivedFields(sentence),
      polarity: delta > 0 ? 'gain' : delta < 0 ? 'loss' : 'mixed',
      actorId: action.actorId,
      actorName: currentActorName,
    });
  }

  // THR-1136 §5 — the snapshot diff no longer reports reputation *tallies* to
  // the player. Director ruling, 2026-08-16: a quantity the aftermath reports
  // must be inspectable on some player surface, and the per-Reach tallies are
  // on none — they were invisible on the character sheet and reported here,
  // and that asymmetry was the defect. Each ending carried two or three
  // one-line "their record in Eye deepened" chips that told the player nothing
  // they could act on and crowded out the changes that did.
  //
  // Only the *reporting* stopped. `finalSnapshot.reputationTallies` is still
  // written by the tally effects, still steers scoring and gating, still emits
  // its traces (NFP #2 — inspectability lives in the traces and the designer
  // view, not on a mortal-facing chip), and the Whispered/Known/Legendary
  // threshold mints in `phaseReputationTraits.ts` are untouched. A minted trait
  // is a real, sheet-visible change and still reports as one.

  for (const [runtimeId, afterGate] of finalSnapshot.clearanceGates.entries()) {
    const beforeGate = beforeSnapshot.clearanceGates.get(runtimeId);
    if (!beforeGate) continue;
    if (afterGate.state !== beforeGate.state) {
      const sentence = gateStateSentence({
        beforeState: beforeGate.state,
        afterState: afterGate.state,
      });
      aftermathChanges.push({
        id: `${action.actionId}:step:${action.currentStep}:gate:${runtimeId}:state`,
        kind: 'shell_state',
        title: 'The checkpoint changed state',
        detail: sentence.detail,
        ...derivedFields(sentence),
        polarity: 'info',
      });
    }
  }

  if (beforeTargetSnapshot) {
    try {
      const targetNode = state.graph.getNode(beforeTargetSnapshot.targetId);
      aftermathChanges.push(...snapshotTargetChanges(
        beforeTargetSnapshot,
        snapshotCastTarget(state.graph, beforeTargetSnapshot.targetId, castRealmMap),
        {
          graph: state.graph,
          idStem: `${action.actionId}:step:${action.currentStep}`,
          targetName: targetNode?.name ?? beforeTargetSnapshot.targetId,
        },
      ));
    } catch (err) {
      // Fail-soft (NFP #4): the receipt proceeds without target changes.
      console.warn('[unifiedActionResolution] snapshotTargetChanges failed:', err);
    }
  }

  // THR-2042 — a decider who finished their faction's work takes up its oldest open
  // commission. Only a landed Means shift draws the change (Law 56).
  if (commissionFactionId) {
    const taken = takeUpCommission(state, action.actorId, commissionFactionId, tick);
    if (taken) {
      if (runtime) touchWorld(runtime);
      aftermathChanges.push(buildMeansChange(
        `${action.actionId}:commission:${taken.commissionId}`,
        action.actorId,
        state.graph.getNode(action.actorId)?.name,
        taken.shift,
        action.actorId,
        { cause: COMMISSION_CAUSE_LINE },
      ));
    }
  }

  // THR-2208 — a bound mortal's closed chapter credits the Mandate, and says so in its
  // aftermath (one row). Once per chapter: only on the step that resolves it.
  if (finalAction.resolved && !action.resolved) {
    const deed = mandateDeedForChapter(state, finalAction, template, currentActorName, tick)
      ?? mandateCastForPlace(state, finalAction, template, tick);
    if (deed) {
      aftermathChanges.push(deed.change);
      finalAction = { ...finalAction, mandateDeedCredits: deed.credits };
    }
    const legendRow = legendRowForChapter(state, finalAction, template);
    if (legendRow) aftermathChanges.push(legendRow);
  }

  // THR-1936 — the outcome table, once per resolved action, before the summary.
  finalAction = applyOutcomeEffectsTable(state, finalAction, template, tick, runtime, aftermathChanges);
  finalAction = appendAftermathChanges(
    finalAction, aftermathChanges, [...supersededGrowthIds, ...supersededReputationIds],
  );
  finalAction = withResolvedAftermathSummary(
    finalAction, action, template, currentActorName, consequence.narrativeTag,
    playerFacingEncounterTitle(state.graph, template, action.actorId),
    { state, tick },
  );
  if (finalAction.resolved) {
    // Phase 3: outcome-differentiated event messages
    // THR-1964 — the same ending words the aftermath uses ("won …, at a price").
    // Agent round 15: "The Unnamed won First Devotion, at a price" named no price. A god's
    // own cast pays its essence up front and lands whole on this band, so its line says "won".
    const endingBand = reportedBand(state, action.actorId, finalAction.outcome);
    const endingClause = outcomeClause(currentActorName, playerFacingEncounterTitle(state.graph, template, action.actorId), endingBand);
    const baseSignificance = isActionSuccess(finalAction.outcome) ? 0.6 : 0.4;
    // Phase 3: critical_success gets hardcoded 0.8; other tiers get base + consequence boost
    const significance = finalAction.outcome === 'critical_success'
      ? 0.8
      : baseSignificance + consequence.significanceBoost;
    const metadataSuffix = summarizeMetadataConsequences(
      stepMetadata,
      isActionSuccess(finalAction.outcome),
      rewardName,
    );
    // Phase 6: Q delta annotation for chronicle/toast visibility
    const qDelta = consequence.quintessenceEvent?.delta ?? 0;
    const qSuffix = qDelta !== 0
      ? ` (${qDelta > 0 ? '+' : ''}${qDelta.toFixed(2)}Q)`
      : '';
    events.push({
      id: `ua_${action.actionId}_resolved`,
      tick,
      type: 'agent_action_resolved',
      message: `${endingClause}${metadataSuffix}${clearanceSuffix}${qSuffix}.`,
      significance,
      actorId: action.actorId,
      // THR-1986: the player's line drops the Q suffix; a critical success (the
      // one path to the Chronicle here) is told only for a threaded mortal.
      playerProse: `${endingClause}${metadataSuffix}${clearanceSuffix}.`,
      ...(finalAction.outcome === 'critical_success' ? { chronicleGate: 'threaded_only' as const } : {}),
    });
  } else {
    // Multi-step: report step progression with rich outcome
    const stepNum = action.currentStep + 1;
    const totalSteps = template.steps.length;
    const stepVerb = describeStepOutcome(outcome);
    // Phase 3: critical_success gets 0.7; other tiers get base 0.5 + consequence boost
    const stepSignificance = outcome === 'critical_success' ? 0.7 : 0.5 + consequence.significanceBoost;
    const metadataSuffix = summarizeMetadataConsequences(stepMetadata, isStepSuccess(outcome), rewardName);
    // Phase 6: Q delta annotation for chronicle/toast visibility
    const stepQDelta = consequence.quintessenceEvent?.delta ?? 0;
    const stepQSuffix = stepQDelta !== 0
      ? ` (${stepQDelta > 0 ? '+' : ''}${stepQDelta.toFixed(2)}Q)`
      : '';
    events.push({
      id: `ua_${action.actionId}_step${stepNum}`,
      tick,
      type: 'agent_action_resolved',
      message: `${actorName} ${stepVerb} in ${template.name} (step ${stepNum}/${totalSteps})${metadataSuffix}${clearanceSuffix}${stepQSuffix}.`,
      significance: stepSignificance,
      actorId: action.actorId,
      playerProse: `${actorName} ${stepVerb} in ${template.name} (step ${stepNum}/${totalSteps})${metadataSuffix}${clearanceSuffix}.`,
    });
  }

  finalAction = recordStepEventNode(
    state, action, template, outcome,
    resolutionStats?.reach ?? template.steps[action.currentStep]?.reach,
    tick, !!(promotionTraitGranted), runtime, finalAction,
  );

  return { updatedAction: finalAction, events };
}

/**
 * THR-2208 (plan 2026-11-13-thr-2202 slice 1, Decision 1) — the Mandate credit a
 * threaded mortal's closed chapter earns, and the aftermath row that tells the player.
 *
 * `undefined` when the actor is not bound to the god by a thread, when the run has no
 * sphere-growth Mandate, or when the chapter earns nothing (not in a Mandate sphere and
 * nothing paid in one). Fail-soft: any graph read that throws credits nothing.
 */
export function mandateDeedForChapter(
  state: GameState,
  action: UnifiedAction,
  template: Pick<UnifiedActionTemplate, 'sphereAffinity'>,
  actorName: string | undefined,
  tick: number,
): { credits: MandateCredit[]; change: EncounterAftermathChange } | undefined {
  const def = state.mandateDefinition;
  if (!def || def.runtimeKind !== 'sphere_growth' || !def.primarySphere || !def.secondarySphere) return undefined;
  if (mandateDeedSpheres(state, state.graph, action.actorId).size === 0) return undefined;
  const band = deedBandOf(action.outcome);
  const spend = action.mandateSphereSpend ?? {};
  const credits = mandateDeedCredit({
    actorId: action.actorId,
    chapterSphere: template.sphereAffinity,
    band,
    mandateSphereSpend: spend,
    primary: def.primarySphere,
    secondary: def.secondarySphere,
  });
  if (credits.length === 0) return undefined;
  const top = credits.reduce((best, c) => (c.points > best.points ? c : best), credits[0]);
  const total = credits.reduce((sum, c) => sum + c.points, 0);
  const strong = total >= MANDATE_DEED_STRONG_POINTS;
  const detail = mandateDeedLine(actorName, sphereWord(top.sphere), top.points);
  const change: EncounterAftermathChange = {
    id: `${action.actionId}:mandate_deed`,
    kind: 'shell_state',
    title: MANDATE_DEED_TITLE,
    detail,
    polarity: 'gain',
    category: 'boon',
    direction: 'gain',
    // THR-2258 — the cluster reads the deed's whole size; `detail` says the named sphere's points.
    magnitude: { ladder: 'mandate', band: strong ? 1 : 0, raw: total },
    stateNoun: { text: MANDATE_DEED_WAY, tooltipId: 'ui.win_remembrance' },
    storyWeight: 'beat',
    actorId: action.actorId,
    ...(actorName ? { actorName } : {}),
  };
  emitTrace({
    category: 'mandate.deed_credit',
    tick,
    agentId: action.actorId,
    summary: `mandate.deed_credit: ${action.templateId} (${band}) credits ${credits
      .map(c => `${c.sphere} +${c.points.toFixed(2)}`).join(', ')}`,
    actorId: action.actorId,
    encounterId: action.templateId,
    actionId: action.actionId,
    band,
    ...(template.sphereAffinity ? { chapterSphere: template.sphereAffinity } : {}),
    spend,
    credits: credits.map(c => ({ sphere: c.sphere, points: c.points })),
  });
  return { credits, change };
}

/** Show the Legend row in a held mortal's aftermath. `false` shows none. */
export const LEGEND_AFTERMATH_ROW = true;

/**
 * The aftermath row that ties the Legend count to the story just won (2026-12-27): the new
 * count when the god's hand was in it, and a plain "unchanged" row when a held mortal won
 * without the god, so "why did my goal not move" has its answer where the story ends.
 * `undefined` for a lost story, daily work, or a mortal the god does not hold. The count
 * shown is the archive's count plus this story, which is archived after this row is built.
 */
export function legendRowForChapter(
  state: GameState,
  action: UnifiedAction,
  template: Pick<UnifiedActionTemplate, 'routine'>,
): EncounterAftermathChange | undefined {
  if (!LEGEND_AFTERMATH_ROW || !WIN_PATHS_ENABLED) return undefined;
  if (!state.mandateState || state.mandateState.completed || state.mandateState.failed) return undefined;
  if (template.routine === true || !isWonOutcome(action.outcome)) return undefined;
  try {
    if (!state.ascendantId || action.actorId === state.ascendantId) return undefined;
    const held = state.graph.getIncomingEdges(action.actorId, 'thread').some(e => e.source === state.ascendantId);
    if (!held) return undefined;
    if (state.graph.getOutgoingEdges(action.actorId, 'avatar_of').some(e => e.target === state.ascendantId)) return undefined;
    const counted = storyCountsForLegend({
      outcome: action.outcome, routine: false, godPaid: actionGodPaid(action), compelled: !!action.compelledByGod,
    });
    const ways = measureWinPaths(state);
    const before = ways.find(p => p.id === 'legend')?.current ?? 0;
    const pace = goalPaceOf(
      [(before + 1) / WIN_LEGEND_TARGET, state.mandateState.progress ?? 0, ...ways.map(p => p.progress)],
      state.doomClock?.progress ?? 0,
    );
    return {
      id: `${action.actionId}:legend`,
      kind: 'shell_state',
      title: WIN_PATH_WORDS.storyCountedTitle,
      detail: counted ? WIN_PATH_WORDS.storyCounted(before + 1, WIN_LEGEND_TARGET, pace) : WIN_PATH_WORDS.storyNotCounted,
      polarity: counted ? 'gain' : 'info',
      ...(counted ? { category: 'boon' as const, direction: 'gain' as const } : {}),
      stateNoun: { text: 'Legend', tooltipId: 'ui.win_legend' },
      storyWeight: counted ? 'beat' : 'incidental',
      actorId: action.actorId,
    };
  } catch {
    return undefined;
  }
}

/**
 * THR-2249 (plan 2026-11-19-thr-2245 Decision 3) — the Mandate credit the god's own cast
 * on a place earns by what it cost, and the aftermath row that tells the player.
 *
 * `undefined` unless the action is a `source === 'player'` cast by the ascendant on a
 * place (either location tier), the run has a sphere-growth Mandate, and the cast's
 * sphere is one of its two with essence paid. Never overlaps {@link mandateDeedForChapter},
 * which credits nothing for the ascendant's own actions. Fail-soft: a graph read that
 * throws credits nothing.
 */
/** The cast that claims a place; it counts for Dominion, not Remembrance. */
const CLAIM_PLACE_TEMPLATE_IDS: ReadonlySet<string> = new Set(['loc.consecrate_source', 'loc.claim_source']);

export function mandateCastForPlace(
  state: GameState,
  action: UnifiedAction,
  template: Pick<UnifiedActionTemplate, 'sphereAffinity'>,
  tick: number,
): { credits: MandateCredit[]; change: EncounterAftermathChange } | undefined {
  const def = state.mandateDefinition;
  if (!def || def.runtimeKind !== 'sphere_growth' || !def.primarySphere || !def.secondarySphere) return undefined;
  if (action.source !== 'player' || !state.ascendantId || action.actorId !== state.ascendantId) return undefined;
  if (!action.targetId) return undefined;
  let place: ReturnType<typeof state.graph.getNode>;
  try {
    place = state.graph.getNode(action.targetId);
  } catch {
    return undefined;
  }
  if (!isLocationNode(place) && !isPlaceNode(place)) return undefined;
  const band = deedBandOf(action.outcome);
  const credits = mandateCastCredit({
    targetId: action.targetId,
    sphere: action.castSphere ?? template.sphereAffinity,
    essencePaid: action.essencePaid,
    band,
    primary: def.primarySphere,
    secondary: def.secondarySphere,
    claim: CLAIM_PLACE_TEMPLATE_IDS.has(action.templateId),
  });
  if (credits.length === 0) return undefined;
  // A place at its cap takes no more, so the aftermath does not say the Mandate rose.
  if (credits.every(c => castRoomLeft(state.mandateState?.godCastHeld, c.entityId, c.sphere) <= 0)) return undefined;
  const placeName = place?.name;
  const change: EncounterAftermathChange = {
    id: `${action.actionId}:mandate_cast`,
    kind: 'shell_state',
    title: MANDATE_DEED_TITLE,
    detail: mandateCastDeedLine(placeName, sphereWord(credits[0].sphere)),
    polarity: 'gain',
    category: 'boon',
    direction: 'gain',
    stateNoun: { text: MANDATE_DEED_WAY, tooltipId: 'ui.win_remembrance' },
    storyWeight: 'beat',
    actorId: action.actorId,
  };
  emitTrace({
    category: 'mandate.deed_credit',
    tick,
    agentId: action.actorId,
    summary: `mandate.deed_credit: cast ${action.templateId} on ${action.targetId} (${band}) credits ${credits
      .map(c => `${c.sphere} +${c.points.toFixed(2)}`).join(', ')}`,
    actorId: action.actorId,
    encounterId: action.templateId,
    actionId: action.actionId,
    band,
    source: 'cast',
    targetId: action.targetId,
    essencePaid: action.essencePaid,
    spend: { [credits[0].sphere]: action.essencePaid },
    credits: credits.map(c => ({ sphere: c.sphere, points: c.points })),
  });
  return { credits, change };
}

/**
 * THR-1538 (plan doc §1) — the fight's **no-roll end**: a route through the
 * resolution tail, not around it. Taken when `resolveUncontestedStep` found the
 * fight's opponent unbound, dead, or gone from the fighter's hex before the roll.
 *
 * It **skips** everything that presumes a roll: the clearance gate, ops, the
 * consequence and its complication, growth and tier promotion, decided branches,
 * the `StepOutcome` append (`advanceStep` is not called), step prose, charges,
 * step telemetry, the success-keyed faction block and the `action_execution`
 * trace. It **sets** `fightState.result = 'broke_off'` with its `endReason` and
 * resolves the action with `FIGHT_RESULT_ACTION_OUTCOME.broke_off`. It **still
 * runs** the tail: the result memory, `onFightEnded` and `fight.end`,
 * `combat_ended` for a fight already under way, the action triggers, the
 * aftermath (which reads `fight:broke_off`), the resolved tick event (with no
 * consequence terms), the resolution telemetry and the event node. Plan docs 3
 * and 6 depend on it: a hunt whose beast died, or whose hunter left, must still
 * reach its aftermath.
 */
function executeFightNoRollEnd(
  action: UnifiedAction,
  template: UnifiedActionTemplate,
  reason: FightEndReason,
  state: GameState,
  rng: () => number,
  tick: number,
  runtime?: SimulationRuntime,
): { updatedAction: UnifiedAction; events: TickEvent[] } {
  const events: TickEvent[] = [];
  const step = resolveStepDefinition(template, action.currentStep, action.choiceHistory, action.climaxFit);
  const midFight = action.fightState !== undefined;
  const outcome = FIGHT_RESULT_ACTION_OUTCOME.broke_off;

  let finalAction: UnifiedAction = {
    ...action,
    fightState: fightStateForNoRollEnd(state, action, step, reason),
    resolved: true,
    outcome,
  };
  const ended = finalizeFightEnd(state, finalAction, template, {
    tick,
    rng,
    runtime,
    overrideCtx: { graph: state.graph, effectStates: state.effectStates, persisted: state, tick },
  }, false);
  finalAction = ended.action;
  events.push(...ended.events);

  // A fight already under way ends for both sides: its `combat_started` was raised
  // at its first rolled step (THR-1541). A fight that ends before any roll never
  // started, so it raises no end either.
  if (midFight) {
    raiseFightEnded(state, action.actorId, finalAction.fightState?.opponentId ?? null, rng);
  }

  recordResolvedActionTelemetry(action, finalAction, template, tick, runtime);

  const aftermathChanges: EncounterAftermathChange[] = [];
  fireResolvedActionTriggers(state, action, template, outcome, tick, rng, runtime, aftermathChanges);
  // THR-2208 review — a fight that ends before its roll still closes the chapter, so a
  // threaded mortal's deed credits the Mandate here too (the rolled route does it in
  // `executeStepResult`).
  if (finalAction.resolved && !action.resolved) {
    const deed = mandateDeedForChapter(state, finalAction, template, state.graph.getNode(action.actorId)?.name, tick)
      ?? mandateCastForPlace(state, finalAction, template, tick);
    if (deed) {
      aftermathChanges.push(deed.change);
      finalAction = { ...finalAction, mandateDeedCredits: deed.credits };
    }
    const legendRow = legendRowForChapter(state, finalAction, template);
    if (legendRow) aftermathChanges.push(legendRow);
  }
  finalAction = applyOutcomeEffectsTable(state, finalAction, template, tick, runtime, aftermathChanges);
  finalAction = appendAftermathChanges(finalAction, aftermathChanges, []);

  const actorName = state.graph.getNode(action.actorId)?.name ?? 'An agent';
  finalAction = withResolvedAftermathSummary(finalAction, action, template, actorName, undefined,
    playerFacingEncounterTitle(state.graph, template, action.actorId), { state, tick });

  events.push({
    id: `ua_${action.actionId}_resolved`,
    tick,
    type: 'agent_action_resolved',
    message: outcomeSentence(actorName, playerFacingEncounterTitle(state.graph, template, action.actorId), reportedBand(state, action.actorId, finalAction.outcome)),
    significance: isActionSuccess(finalAction.outcome) ? 0.6 : 0.4,
    actorId: action.actorId,
  });

  finalAction = recordStepEventNode(
    state, action, template, outcome, step?.reach, tick, false, runtime, finalAction,
  );
  return { updatedAction: finalAction, events };
}

/**
 * The resolved action's telemetry: the ACTION_END timeline event and the
 * `action_resolved` / `encounter_resolved` balance events. Shared by the rolled
 * route and the fight's no-roll end (THR-1538): a fight that ended without a
 * roll is still an encounter resolved.
 */
function recordResolvedActionTelemetry(
  action: UnifiedAction,
  finalAction: UnifiedAction,
  template: UnifiedActionTemplate,
  tick: number,
  runtime: SimulationRuntime | undefined,
): void {
  appendEvent(action.actorId, {
    phase: 'ACTION_END',
    tick,
    template: template.name,
    status: finalAction.outcome ?? 'unknown',
    stepResults: finalAction.stepOutcomes.map(o => o === 'success' ? 'P' : 'F').join(''),
  });

  // Balance telemetry: action_resolved — Phase 3: rich outcome type
  if (runtime) {
    const actionResult = mapActionOutcomeToBalanceResult(finalAction.outcome);
    const actionFinalStatus = isActionSuccess(finalAction.outcome) ? 'completed' : 'abandoned';
    recordBalanceEvent(runtime, {
      tick,
      kind: 'action_resolved',
      agentId: action.actorId,
      sourceSystem: 'unified_action',
      templateId: action.templateId,
      result: actionResult,
      finalStatus: actionFinalStatus,
    });

    // Balance telemetry: encounter_resolved (THR-1284)
    //
    // `action_resolved` counts every unified action — divine interventions and
    // strategic verbs included — so it cannot serve as the encounter counter.
    // The encounter half was only ever emitted from the legacy progress path in
    // `orchestrator.ts`, which no live decision reaches: `start_local` builds a
    // *unified* action from the encounter template, so `balance summary` read
    // "Encounters: 0 attempted" on a run that had recorded 398 `start_local`
    // decisions. That legacy emit is left exactly as it is — this is the missing
    // unified half, not a replacement (NFP #6).
    //
    // `isEncounterAction` is the same predicate the chapter archive uses to
    // decide what is worth archiving as a chapter, so the instrument and the
    // ledger agree on what an encounter *is* rather than drifting apart behind
    // two hand-rolled id tests.
    if (isEncounterAction(action.templateId)) {
      recordBalanceEvent(runtime, {
        tick,
        kind: 'encounter_resolved',
        agentId: action.actorId,
        sourceSystem: 'unified_action',
        encounterId: action.templateId,
        finalStatus: actionFinalStatus,
        // Derived from `rarityTier` the way the encounter cache, the event node
        // and the stage model all derive it. `UnifiedActionTemplate` carries no
        // `threatRating` field at all — which is why the legacy emit's read of
        // one banded every legacy encounter as 'unknown' and left
        // `completionByBand` a single dead row.
        threatBand: RARITY_TO_THREAT[template.rarityTier] ?? 'unknown',
      });
    }
  }
}

/**
 * THR-1936 — apply the band's outcome table once, for every mortal, and add an
 * `economy` aftermath change for every Means shift that moved wealth.
 *
 * Runs after the item triggers and before the summary is built, so the summary's change
 * list carries what the table wrote. The table keys on the action's final band, never on
 * the reaction the mortal picks; `outcomeEffectsApplied` makes a second application a
 * no-op. The resolved aftermath variant's table replaces the template's (plan
 * § Resolution 3). Same synthetic-reaction route as {@link applyStepOutcomeEffects}.
 *
 * Fail-soft (NFP #4): no table, no runtime, Means switched off, or a throw from any
 * effect leaves `state` and the action as they were and the resolution proceeds.
 */
function applyOutcomeEffectsTable(
  state: GameState,
  finalAction: UnifiedAction,
  template: UnifiedActionTemplate,
  tick: number,
  runtime: SimulationRuntime | undefined,
  aftermathChanges: EncounterAftermathChange[],
): UnifiedAction {
  if (!MORTAL_MEANS_ENABLED) return finalAction;
  if (!finalAction.resolved || !finalAction.outcome || finalAction.outcomeEffectsApplied) return finalAction;
  const variant = template.aftermathConfig
    ? resolveTemplateAftermathVariant(template, finalAction.choiceHistory, finalAction.outcome)
    : undefined;
  const effects = selectOutcomeEffects(template, variant, finalAction.outcome);
  if (effects.length === 0) return finalAction;
  const applied: UnifiedAction = { ...finalAction, outcomeEffectsApplied: true };
  if (!runtime) {
    console.warn(`[unifiedActionResolution] outcome table skipped: no runtime (${template.id} ${finalAction.outcome})`);
    return applied;
  }
  const reaction: EncounterAftermathReaction = {
    id: `${template.id}:outcome:${finalAction.outcome}`,
    label: 'Outcome',
    effects,
    actionOutcome: finalAction.outcome,
  };
  const shifts: { agentId: string; shift: MeansShiftResult }[] = [];
  // THR-1953 — the town a world row moves is read before and after, and the diff gives
  // the aftermath its `economy` changes in the town page's own words (the cast receipt's
  // reader, `castEconomyReceipt.ts`), so the two can never disagree.
  const worldTowns = outcomeTableSettlements(state, finalAction, effects);
  const townsBefore = worldTowns.map(id => snapshotCastEconomy(state.graph, id));
  try {
    const { state: next, mutationSummary } = applyEncounterAftermathReaction(
      state, applied, reaction, tick, runtime, {
        recordCrossings: recordDetectionCrossings,
        encounterType: template.encounterType,
        outcomeBand: finalAction.outcome,
        onMeansShift: (agentId, shift) => shifts.push({ agentId, shift }),
      },
    );
    Object.assign(state, next);
    if (mutationSummary.touchedStructure) touchStructure(runtime);
    else if (mutationSummary.touchedWorld) touchWorld(runtime);
  } catch (err) {
    console.warn(`[unifiedActionResolution] outcome table failed (${template.id}):`, err);
    return applied;
  }
  shifts.forEach(({ agentId, shift }, index) => {
    aftermathChanges.push(buildMeansChange(
      `${finalAction.actionId}:outcome:${finalAction.outcome}:means:${agentId}:${index}`,
      agentId,
      state.graph.getNode(agentId)?.name,
      shift,
      finalAction.actorId,
    ));
  });
  worldTowns.forEach((townId, index) => {
    const town = state.graph.getNode(townId);
    aftermathChanges.push(...diffCastEconomy(townsBefore[index], snapshotCastEconomy(state.graph, townId), {
      idStem: `${finalAction.actionId}:outcome:${finalAction.outcome}`,
      targetId: townId,
      targetName: town?.name ?? '',
    }));
  });
  return applied;
}

/**
 * THR-1953 — the settlements an outcome table's world rows land on: a literal or
 * `$target` location, else where the actor stands (`$here`, the default). Purse and
 * Means rows name no town. Deduplicated, in first-seen order.
 */
function outcomeTableSettlements(
  state: GameState,
  action: UnifiedAction,
  effects: readonly EncounterAftermathReactionEffect[],
): string[] {
  const out: string[] = [];
  for (const e of effects) {
    if (e.kind !== 'economy_shift' || e.quantity === 'means' || e.quantity === 'purse') continue;
    const raw = e.targetLocationId;
    const located = raw === undefined || raw === '$here'
      ? resolveSceneHere(state.graph, action.actorId, 'location') ?? undefined
      : (raw === '$target' ? action.targetId : raw);
    // THR-2046 — a lane row, and any row left at `$here` on an encounter about a road, reads
    // the town that road touches (the write's anchor), so the receipt and the write agree
    // when the mortal has moved off the road.
    const anchored = isLaneQuantity(e.quantity) || raw === undefined
      ? resolveLaneAnchor(state.graph, action.laneEdgeId, located).settlementId
      : located;
    const town = resolveShiftSettlement(state.graph, anchored);
    if (town && !out.includes(town.id)) out.push(town.id);
  }
  return out;
}

/**
 * Fire the actor's "after the action" item triggers (TB-104 Phase 1B) and push
 * their authored prose onto `aftermathChanges`. `ladderOutcome` is the band the
 * outcome ladder reads: the last step's band, or a fight's result outcome
 * (THR-1538). Shared by the rolled route and the fight's no-roll end.
 */
function fireResolvedActionTriggers(
  state: GameState,
  action: UnifiedAction,
  template: UnifiedActionTemplate,
  ladderOutcome: StepOutcome,
  tick: number,
  rng: () => number,
  runtime: SimulationRuntime | undefined,
  aftermathChanges: EncounterAftermathChange[],
): void {
  const triggerActorNode = state.graph.getNode(action.actorId);
  if (triggerActorNode) {
    const tProps = triggerActorNode.properties as Record<string, unknown>;
    const triggerCtx: ActionTriggerContext = {
      agentId: action.actorId,
      tick,
      agentResources: {
        essence: (tProps.essence as number) ?? 0,
        quintessence: (tProps.quintessence as number) ?? 0,
        quintessenceMax: (tProps.quintessenceMax as number) ?? Infinity,
        doom: (tProps.doom as number) ?? 0,
        doomThreshold: (tProps.doomThreshold as number) ?? 100,
      },
    };
    const effectStates = state.effectStates ?? new Map();
    const attachedEffects = collectAttachmentEffects(state.graph, action.actorId, effectStates);

    // THR-719: on-use item behavior rides this path. Narrative substitution needs
    // the actor's name, and probability guards need the seeded resolution stream
    // (NFP #3).
    triggerCtx.nextRoll = rng;
    triggerCtx.actorName = triggerActorNode.name;

    // Fire action_complete for any completed action, then the outcome bands.
    // `ladderEventsFor` widens rather than partitions, so a trigger authored on
    // `encounter_success` still fires on every outcome `isStepSuccess` accepted
    // before the bands existed — shipped content keeps its exact behavior.
    const isEncounterTemplate = template.steps.length > 1;
    const triggerEvents: ActionTriggerEvent[] = [
      'action_complete',
      ...(isEncounterTemplate ? ladderEventsFor(ladderOutcome) : []),
    ];

    const allResults: ActionTriggerResult[] = [];
    let runningStates: ReadonlyMap<string, EffectRuntimeState> = effectStates;
    for (const evt of triggerEvents) {
      const res = checkAndFireActionTriggers(
        attachedEffects,
        evt,
        { ...triggerCtx, agentResources: { ...triggerCtx.agentResources } },
        runningStates,
      );
      allResults.push(res);
      runningStates = res.updatedStates;
    }

    const totalFired = allResults.reduce((n, r) => n + r.firedCount, 0);
    if (totalFired > 0) {
      const allDeltas = allResults.flatMap(r => r.resourceDeltas);
      for (const delta of allDeltas) {
        (tProps as Record<string, number>)[delta.resource] = delta.after;
      }
      if (allDeltas.length > 0) {
        state.graph.updateNode(action.actorId, { properties: tProps });
      }
      for (const trace of allResults.flatMap(r => r.traces)) {
        emitTrace({ category: 'effect_reaction', tick: state.tick, event: 'action_trigger_fired', ...trace } as unknown as TraceEntry);
      }
      if (!state.effectStates) state.effectStates = new Map();
      for (const [k, v] of runningStates) {
        state.effectStates.set(k, v);
      }

      // Apply the graph-affecting payloads (condition grant/remove, breakage).
      const intents = allResults.flatMap(r => r.payloadIntents);
      if (intents.length > 0) {
        // `state`, not `state.graph`, since THR-1257: the condition payloads now
        // raise `damaged` / `healed`. This site already merged `runningStates` into
        // `state.effectStates` just above and does not thread its own map onward,
        // so the raise writes `state.effectStates` directly and no map is threaded.
        const applied = applyActionTriggerPayloads(state, action.actorId, intents, state.tick);
        if (applied.touchedStructure && runtime) touchStructure(runtime);

        // Surface the authored prose as player-visible aftermath — the whole point
        // of the ticket is that item drama stops being invisible.
        for (let ti = 0; ti < intents.length; ti++) {
          const intent = intents[ti];
          if (!intent.narrative) continue;
          const isLoss = intent.payload.kind === 'self_remove'
            || intent.payload.kind === 'condition_grant';
          aftermathChanges.push({
            id: `${action.actionId}:step:${action.currentStep}:trigger:${intent.attachmentId}:${ti}`,
            kind: intent.payload.kind === 'self_remove' ? 'item' : 'trait',
            title: intent.payload.kind === 'self_remove'
              ? 'Something broke'
              : intent.payload.kind === 'condition_remove'
                ? 'Something mended'
                : 'The item exacted its price',
            detail: intent.narrative,
            polarity: intent.payload.kind === 'condition_remove' ? 'gain' : isLoss ? 'loss' : 'mixed',
            actorId: action.actorId,
            actorName: triggerActorNode.name,
          });
        }
      }
    }
  }
}

/**
 * Attach the aftermath summary to a resolved action: the branch-aware variant
 * (read from the choice history, so a fight's `fight:<result>` memory selects its
 * ending) or the derived overview. Shared by the rolled route and the fight's
 * no-roll end (THR-1538). No-op for an unresolved action.
 */
export function withResolvedAftermathSummary(
  finalAction: UnifiedAction,
  action: UnifiedAction,
  template: UnifiedActionTemplate,
  currentActorName: string,
  narrativeTag: EncounterAftermathSummary['narrativeTag'],
  /** THR-2096 — the encounter's player-facing title (`playerFacingEncounterTitle`). */
  title: string = playerFacingTemplateName(template),
  /** 2026-12-09 — the world, so a loss that names nothing can leave a visible mark (`lossMark.ts`). */
  world?: { readonly state: GameState; readonly tick: number },
): UnifiedAction {
  if (finalAction.resolved && finalAction.outcome) {
    const changes = finalAction.aftermathChanges ?? [];

    // Branch-aware aftermath: if the template has an aftermathConfig,
    // resolve the variant from choice history and use its authored content.
    const aftermathVariant = resolveTemplateAftermathVariant(
      template,
      finalAction.choiceHistory,
      finalAction.outcome,
    );

    // THR-1030 — the anti-vacuity half of the `?outcome=` review pin. A pinned band
    // that no variant authors would otherwise render the *base* ending while the URL
    // claimed a band, which is precisely the defect THR-989 and THR-973 exist to
    // find. No-ops entirely when no pin is armed for this template.
    //
    // THR-1509 — judged against the SAME choice history `aftermathVariant` above
    // was resolved from, so the verdict is about the path on screen, not about
    // whether some other arm of the fork authored the band.
    recordOutcomePinVerdict(template, finalAction.outcome, finalAction.choiceHistory);

    const reactions = aftermathVariant?.reactions
      ?? buildEncounterAftermathReactions(template);
    // THR-1964 — the first line says what decided the ending, authored or derived.
    const resolvedSteps = causeLineSteps(finalAction, template);
    // Agent round 26: the notice "Veshkar won First Devotion, at a price." is this line, and it
    // missed the rule the Chronicle's line already followed (`GOD_CAST_AT_COST_READS_WON`).
    const toldBand = (world ? reportedBand(world.state, finalAction.actorId, finalAction.outcome) : undefined) ?? finalAction.outcome;
    const causeLine = buildAftermathCauseLine({
      actorName: currentActorName,
      templateName: title,
      outcome: toldBand,
      steps: resolvedSteps,
    });
    // 2026-12-16 — a lost ending says what was learned once, not a boon per Reach.
    const summaryChanges = foldGrowthOnLoss(aftermathVariant
      ? [...changes, ...aftermathVariant.changes]
      : changes, finalAction.outcome, currentActorName);
    // THR-1964 — an "at a price" ending always names its price.
    const priceRow = priceRowFor({
      outcome: toldBand,
      actorId: finalAction.actorId,
      actorName: currentActorName,
      changes: summaryChanges,
      drewComplication: (finalAction.stepComplications ?? []).some(slot => slot != null),
      paidAtCostStep: finalAction.stepOutcomes.includes('success_at_cost'),
      steps: resolvedSteps,
    });
    // 2026-12-06 — a loss always names what it left behind.
    const vagueLossRow = lossRowFor({
      outcome: finalAction.outcome,
      actorId: finalAction.actorId,
      actorName: currentActorName,
      templateName: title,
      changes: summaryChanges,
    });
    // 2026-12-09 — a threaded mortal's loss that names nothing leaves a visible
    // mark (a wound, a weight, an enemy) and the row says which.
    const markPlan = vagueLossRow && world ? planLossMark(world.state, finalAction, template.reach) : null;
    const lossRow = (markPlan && world
      ? applyLossMark(world.state, finalAction, markPlan, { actorName: currentActorName, sceneName: title, tick: world.tick })
      : null) ?? vagueLossRow;
    // 2026-12-09 — a won return of an old enemy ends the feud and says so.
    const settledRow = world ? settleEnemyReturn(world.state, finalAction, currentActorName) : null;
    // 2026-12-31 — the last hand's wear lands before the ending roll, so the card's
    // "Story ends +N if lost" is the roll's own number.
    const lastHandWear = world ? committedHandWear(world.state, finalAction, template) : 0;
    const cardWearApplied = lastHandWear > 0 && world ? applyCardWear(world.state, finalAction.actorId, lastHandWear) : false;
    // 2026-12-10 — losses wear a held mortal down, and near nothing one can end their story.
    const wear = world
      ? applyLossWear(world.state, finalAction, template.reach, { actorName: currentActorName, sceneName: title, tick: world.tick })
      : null;
    // 2026-12-31: a place person she has met before may join her after a win (walksWithHer.ts).
    const walksRow = world && !wear?.row ? settleWalksWithHer(world.state, finalAction, { actorName: currentActorName, tick: world.tick }) : null;
    const endingRows = [...(wear?.row ? [wear.row] : wear?.wornRow ? [wear.wornRow] : []), ...(walksRow ? [walksRow] : [])];
    // 2026-12-18: a won story of a held mortal offers three cards; the player keeps one.
    if (world) offerCardsForWonStory(world.state, finalAction, template.reach, {
      actorName: currentActorName, sceneName: title, tick: world.tick, held: isHeldMortal(world.state, finalAction.actorId),
    });
    const finalSummary: EncounterAftermathSummary = {
      encounterId: action.templateId,
      outcome: finalAction.outcome,
      overview: aftermathVariant?.overview
        ? `${causeLine} ${aftermathVariant.overview}`
        : buildEncounterAftermathOverview(
          currentActorName,
          title,
          finalAction.outcome,
          changes,
          godTouchedEncounter(finalAction),
          causeLine,
        ),
      causeLine,
      changes: [
        ...(priceRow ? [...summaryChanges, priceRow] : lossRow ? [...summaryChanges, lossRow] : settledRow ? [...summaryChanges, settledRow] : summaryChanges),
        ...endingRows,
      ],
      narrativeTag,
      // THR-1029 §3 — these two defaults are player-facing prose and were written
      // in system register. "Consequence thread" is a schema noun, not a game noun,
      // and the second line was mood rather than mechanism — both fail Law 42
      // ("UI microcopy explains mechanism, not mood"). The director quoted the
      // first back verbatim, which is the tell: a default the player notices is a
      // default that is wrong.
      //
      // The choose-framing is also gated on there being more than one reaction, so
      // the engine never manufactures a question the player cannot answer (Law 25).
      // The veil suppresses a one-option prompt independently; gating here means
      // every other surface reading `reactionPrompt` inherits the same honesty.
      reactionPrompt: aftermathVariant?.reactionPrompt
        ?? (reactions && reactions.length > 1
          ? 'Choose what to carry forward.'
          : changes.length > 0
            ? 'What this changed.'
          : undefined),
      reactions,
    };
    finalAction = {
      ...finalAction,
      aftermathSummary: finalSummary,
      ...(cardWearApplied ? { cardWearApplied: true as const } : {}),
    };
  }
  return finalAction;
}

/** Wear asked by the cards committed to the action's current (last) step. Fail-soft: 0. */
function committedHandWear(state: GameState, action: UnifiedAction, template: UnifiedActionTemplate): number {
  try {
    if (!action.activeNudges?.length) return 0;
    const def = resolveStepDefinition(template, action.currentStep, action.choiceHistory, action.climaxFit);
    if (!def || isActionStepBranch(def)) return 0;
    const nudges = composeDealtStepFromState(def, state).step.nudges ?? [];
    let total = 0;
    for (const n of nudges) if (action.activeNudges.includes(n.id)) total += Math.max(0, n.costs?.wear ?? 0);
    return total;
  } catch {
    return 0;
  }
}

/**
 * Mark the scene's mortals witnessed, mint the step's encounter event node, add
 * its `caused_by` edge for a seed-spawned action, and persist the node id on the
 * action (THR-143, THR-1348). Shared by the rolled route and the fight's no-roll
 * end (THR-1538).
 */
function recordStepEventNode(
  state: GameState,
  action: UnifiedAction,
  template: UnifiedActionTemplate,
  outcome: StepOutcome,
  stepReach: ReachDomain | undefined,
  tick: number,
  tierPromotionOccurred: boolean,
  runtime: SimulationRuntime | undefined,
  finalAction: UnifiedAction,
): UnifiedAction {
  // ── THR-143: Create encounter event node for this unified action step ──
  // Uses the input action's step index (pre-advance) to generate a stable ID.
  // Only propagate targetAgentId for actor-typed targets; unified actions can target
  // locations, artifacts, and other non-actor nodes that must not get participated_in edges.
  const targetNodeType = action.targetId !== action.actorId
    ? state.graph.getNode(action.targetId)?.type
    : undefined;

  // ── THR-1348: witnessed. A mortal is witnessed when their encounter resolves and
  // the player could have seen it — this site, where the Event node is minted. The
  // actor, an actor-typed target, and the bound cast; never the scene's unbound
  // extras. `lastWitnessedTick` is what the spotlight pull's demotion order reads.
  markWitnessed(state.graph, tick, [
    action.actorId,
    ...(targetNodeType === 'actor' ? [action.targetId] : []),
    ...(action.supportBindings ?? []).filter(b => b.kind === 'actor').map(b => b.nodeId),
  ]);

  const unifiedEventNodeId = createUnifiedActionEventNode({
    graph: state.graph,
    actorId: action.actorId,
    targetAgentId: targetNodeType === 'actor' ? action.targetId : undefined,
    actionId: action.actionId,
    templateId: template.id,
    templateName: template.name,
    stepIndex: action.currentStep,
    stepReach,
    outcome,
    tick,
    tierPromotionOccurred,
  });

  // ── THR-143: Emit caused_by edge if this is a seed-spawned action ──
  if (action.pendingCausationSourceEventId) {
    if (unifiedEventNodeId) {
      try {
        state.graph.addEdge({
          id: `caused_by_${unifiedEventNodeId}_${action.pendingCausationSourceEventId}`,
          source: unifiedEventNodeId,
          target: action.pendingCausationSourceEventId,
          type: 'caused_by',
          properties: {
            seedId: action.spawnedFromSeedId,
            seedLabel: action.spawnedFromSeedLabel,
            firedTick: tick,
          },
        });
        if (runtime) touchWorld(runtime);
        emitTrace({
          tick,
          category: 'causation_edge_created',
          sourceEventId: unifiedEventNodeId,
          causedByEventId: action.pendingCausationSourceEventId,
          seedId: action.spawnedFromSeedId,
          seedLabel: action.spawnedFromSeedLabel,
          summary: `Causation edge: ${unifiedEventNodeId} caused_by ${action.pendingCausationSourceEventId} (seed: "${action.spawnedFromSeedLabel}")`,
        } as TraceEntry);
      } catch {
        emitTrace({
          tick,
          category: 'causation_edge_creation_skipped',
          sourceEventId: unifiedEventNodeId,
          causedByEventId: action.pendingCausationSourceEventId,
          seedId: action.spawnedFromSeedId,
          reason: 'graph_add_edge_failed',
          summary: `Causation edge skipped: add failed for ${unifiedEventNodeId}→${action.pendingCausationSourceEventId}`,
        } as TraceEntry);
      }
    } else {
      emitTrace({
        tick,
        category: 'causation_edge_creation_skipped',
        causedByEventId: action.pendingCausationSourceEventId,
        seedId: action.spawnedFromSeedId,
        reason: 'no_new_event_node',
        summary: `Causation edge skipped: event node creation failed for ${template.id} step ${action.currentStep}`,
      } as TraceEntry);
    }
  }

  // Persist event node ID; clear pending causation marker after first use.
  finalAction = {
    ...finalAction,
    ...(unifiedEventNodeId !== undefined && { eventNodeId: unifiedEventNodeId }),
    ...(action.pendingCausationSourceEventId !== undefined && { pendingCausationSourceEventId: undefined }),
  };

  return finalAction;
}

// ─── Phase 3: Push/Resist Template Sets ────────────────────────

/**
 * Risky/coercive actions where agents will attempt to push (spend Q for better odds).
 * Phase 3 proving slice: narrow seam, not all actions.
 */
const PUSH_ELIGIBLE_PREFIXES = [
  // `action.shadow.assassinate` retired by THR-1430; the bought killing below stays.
  'action.iron.conquer',
  'action.gold.commission-assassination',
];

/**
 * Social/influence actions where agents will attempt to resist negative outcomes.
 * Phase 3 proving slice: narrow seam, not all actions.
 */
const RESIST_ELIGIBLE_PREFIXES = [
  'action.heart.',
  'action.shadow.recruit',
];

function isPushEligible(templateId: string): boolean {
  return PUSH_ELIGIBLE_PREFIXES.some(p => templateId.startsWith(p));
}

function isResistEligible(templateId: string): boolean {
  return RESIST_ELIGIBLE_PREFIXES.some(p => templateId.startsWith(p));
}

// ─── Phase 3: Outcome Helpers ──────────────────────────────────

/**
 * A god's own cast that lands "won, at a price" is reported as "won": the cast's
 * effect is whole on that band and nothing on screen could name a price.
 */
export const GOD_CAST_AT_COST_READS_WON = true;

/** The band an ending line is written in: a god's own cast at a price reads as won. */
export function reportedBand(
  state: Pick<GameState, 'ascendantId'>,
  actorId: string,
  outcome: UnifiedAction['outcome'],
): UnifiedAction['outcome'] {
  return GOD_CAST_AT_COST_READS_WON && actorId === state.ascendantId && outcome === 'success_at_cost' ? 'success' : outcome;
}

/** Check if an action outcome is any form of success (including success_at_cost). */
function isActionSuccess(outcome?: UnifiedActionOutcome): boolean {
  return outcome === 'success' || outcome === 'critical_success' || outcome === 'success_at_cost' || outcome === 'contested_won';
}

/** Map UnifiedActionOutcome to BalanceEvent result field. */
function mapActionOutcomeToBalanceResult(outcome?: UnifiedActionOutcome): BalanceEvent['result'] {
  switch (outcome) {
    case 'critical_success': return 'critical_success';
    case 'success': return 'success';
    case 'success_at_cost': return 'success_at_cost';
    case 'critical_failure': return 'critical_failure';
    case 'contested_won': return 'success';
    case 'contested_lost': return 'failure';
    default: return 'failure';
  }
}

/** Human-readable verb for step-level outcomes. */
function describeStepOutcome(outcome: StepOutcome): string {
  switch (outcome) {
    case 'critical_success': return 'excels';
    case 'success': return 'progresses';
    case 'success_at_cost': return 'pushes through at cost';
    case 'near_miss': return 'nearly has it';
    case 'failure': return 'stumbles';
    case 'critical_failure': return 'falters badly';
  }
}

// ─── Self-Action Post-Processor (THR-399) ───────────────────────

/** Exported additively (THR-604) so engineEffectRegistry can aggregate the ids
 *  the engine post-processes for self-actions. Runtime behavior unchanged. */
export const SELF_ACTION_TEMPLATE_IDS = new Set([
  'divine.self.stillness',
  'divine.self.recede',
  'divine.self.focus',
  'divine.self.reveal',
]);

/**
 * Applies side-effects that require engine access beyond GraphOps:
 *   - Stillness: regenerate essence on primary sphere
 *   - Reveal: push divineInfluences onto every individual actor on the avatar's hex
 *
 * Recede and Focus write their buffs via onSuccess GraphOps in the template definition.
 * Fail-soft: any error logs a warning and returns without crashing.
 */
function resolveSelfActionEffect(
  templateId: string,
  state: GameState,
  tick: number,
): void {
  const ascendantNode = state.graph.getNode(state.ascendantId);
  const props = ascendantNode?.properties as AscendantProperties | undefined;

  if (templateId === 'divine.self.stillness') {
    // THR-1645: the regen lands on `GameState.essencePool` — the one store the
    // essence bar reads and `commitPlayerCast` spends from — capped at the same
    // `computeMaxEssence` ceiling `phaseEssence` uses. The ascendant node's
    // `properties.essencePool` is a creation-time snapshot and is never written.
    if (!state.essencePool || !props?.sphereAlignment) return;
    const primarySphere = props.sphereAlignment.primary as SphereName;
    const current = state.essencePool[primarySphere] ?? 0;
    const max = computeMaxEssence(state.graph, state.ascendantId);
    const newTotal = Math.max(current, Math.min(current + STILLNESS_ESSENCE_REGEN, max));
    // A fresh object, so any selector keyed on the pool's identity sees the change.
    state.essencePool = { ...state.essencePool, [primarySphere]: newTotal };
    emitTrace({
      category: 'self_action',
      tick,
      templateId,
      ascendantId: state.ascendantId,
      essenceRegen: { sphere: primarySphere, delta: newTotal - current, newTotal },
      summary: `Stillness: +${newTotal - current} ${primarySphere} essence (now ${newTotal})`,
    } as SelfActionTrace);
    return;
  }

  if (templateId === 'divine.self.recede') {
    const discount = props?.nextActionDiscount ?? RECEDE_DISCOUNT_FRACTION;
    emitTrace({
      category: 'self_action',
      tick,
      templateId,
      ascendantId: state.ascendantId,
      discountStored: discount,
      summary: `Recede: ${Math.round(discount * 100)}% discount stored for next action`,
    } as SelfActionTrace);
    return;
  }

  if (templateId === 'divine.self.focus') {
    const boost = props?.nextActionTierBoost ?? FOCUS_TIER_BOOST;
    emitTrace({
      category: 'self_action',
      tick,
      templateId,
      ascendantId: state.ascendantId,
      tierBoostStored: boost,
      summary: `Focus: +${boost} tier boost stored for next action`,
    } as SelfActionTrace);
    return;
  }

  if (templateId === 'divine.self.reveal') {
    const avatars = getAvatarsOf(state.graph, state.ascendantId);
    if (avatars.length === 0) return;

    // Resolve avatar hex
    const avatar = avatars[0];
    const avatarLocationId = avatar.properties?.locationId as string | undefined;
    if (!avatarLocationId) return;
    // THR-1183: resolve through the shared discriminator so both sublocation mint
    // shapes reach the parent location the same way.
    const locNode = resolveToParentLocation(state.graph, state.graph.getNode(avatarLocationId));
    if (!locNode) return;
    const hexCol = locNode.properties?.hexCol as number | undefined;
    const hexRow = locNode.properties?.hexRow as number | undefined;
    if (hexCol === undefined || hexRow === undefined) return;

    // Apply reveal influence to all individual actors on the avatar's hex
    let mortalsAffected = 0;
    const allActors = state.graph.getNodesByType('actor')
      .filter(a => a.properties?.actorType === 'individual');

    for (const actor of allActors) {
      const actorLocationId = actor.properties?.locationId as string | undefined;
      if (!actorLocationId) continue;
      const actorLoc = resolveToParentLocation(state.graph, state.graph.getNode(actorLocationId));
      if (!actorLoc) continue;
      const aCol = actorLoc.properties?.hexCol as number | undefined;
      const aRow = actorLoc.properties?.hexRow as number | undefined;
      if (aCol !== hexCol || aRow !== hexRow) continue;

      const existing: unknown[] = (actor.properties?.divineInfluences as unknown[]) ?? [];
      state.graph.updateNode(actor.id, {
        properties: {
          divineInfluences: [
            ...existing,
            {
              id: `reveal_${actor.id}_${tick}`,
              interventionType: 'reveal',
              devotionDelta: REVEAL_DEVOTION_DELTA,
              fearDelta: REVEAL_FEAR_DELTA,
              aweDelta: REVEAL_AWE_DELTA,
              expiresAtTick: tick + REVEAL_WAKE_MARK_DURATION,
              tickApplied: tick,
            },
          ],
        },
      });
      mortalsAffected++;
    }

    emitTrace({
      category: 'self_action',
      tick,
      templateId,
      ascendantId: state.ascendantId,
      mortalsAffected,
      revealHex: { col: hexCol, row: hexRow },
      summary: `Reveal: divine presence shown at (${hexCol},${hexRow}), ${mortalsAffected} mortals affected`,
    } as SelfActionTrace);
  }
}

// ─── Orchestrator Phase: Unified Action Progress ────────────────

/**
 * Combined orchestrator phase that replaces phaseActionProgress and
 * phaseEncounterProgression for actions in state.unifiedActions.
 *
 * Executes Phases 1-6 of the unified pipeline:
 * 1. Progress all active actions
 * 2. Collect completing actions
 * 3. Sort by priority (scale → FIFO)
 * 4-5. Resolve and execute each
 * 6. Advance or complete
 *
 * Returns partial GameState with updated unifiedActions and tickEvents.
 */
export function phaseUnifiedActionProgress(
  state: GameState,
  templates: readonly UnifiedActionTemplate[],
  rng: () => number,
  runtime?: SimulationRuntime,
): Partial<GameState> {
  const events: TickEvent[] = [];
  const hexMutations: HexMutation[] = [];
  const revelationMutations: RevelationMutation[] = [];
  const spawnedEffects: ControlEffect[] = [];
  const spherePressures: SpherePressureEvent[] = [];
  // Digest buffer: accumulate background/invisible action outcomes for Read the Threads.
  const digestBuffer: DigestEntry[] = [...(state.digestBuffer ?? [])];
  // THR-1753 — Foundation spheres an elder reveal finds this phase.
  const foundationSpheresFoundBefore = state.foundationSpheresFound;
  // THR-2209 — Rebuke writes: the places it holds and the rivals' raised tempers.
  // Carried across this phase's completions so two rebukes in one tick compound.
  let rebukedPlaces = state.rebukedPlaces;
  let rebukeRivalStates = state.rivalStates;
  let foundationSpheresFound = foundationSpheresFoundBefore;

  // Phase 1: Progress all (defensive: state may not have unifiedActions yet).
  // THR-1730: a step the player minimised at pause-tier attention waits for them
  // (live hold → un-progressed); a stale hold releases and progresses this tick.
  let actions = progressActionsWithPlayerHolds(state.unifiedActions ?? [], state.graph, state.tick);

  // Phase 2: Collect completions
  const completing = collectCompletions(actions);

  // Phase 3: Contestation detection and resolution
  //
  // THR-731: before detection, give any band standing against a completing company
  // action its side of the fight. The synthesized counters are transient — they are
  // resolved in this loop and never enter `state.unifiedActions` — so they are held
  // in a local pool rather than pushed onto `actions`.
  //
  // THR-1537 — band opposition never resolves a fight step: a fight is between its
  // fighter and its opponent, and the band's roll would price the step's
  // placeholder difficulty on its authored reach.
  const bandOppositions = collectBandOppositions(
    completing,
    state,
    (a) => isActionOnFightStep(a, resolveUnifiedTemplate(templates, a.templateId)),
  );
  const counterPool = new Map<string, UnifiedAction>(
    bandOppositions.map((o) => [o.counter.actionId, o.counter]),
  );
  const oppositionByInitiator = new Map(
    bandOppositions.map((o) => [o.initiator.actionId, o]),
  );

  const contestPairs = detectContestations(
    completing,
    templates,
    bandOppositions.map((o) => ({
      initiatorActionId: o.initiator.actionId,
      counterActionId: o.counter.actionId,
      targetId: o.initiator.targetId,
      initiatorGroupId: o.initiatorGroupId,
      bandGroupId: o.bandGroupId,
    })),
  );
  const contestedIds = new Set<string>();

  for (const pair of contestPairs) {
    const attacker = actions.find((a) => a.actionId === pair.attackerActionId)
      ?? counterPool.get(pair.attackerActionId);
    const defender = actions.find((a) => a.actionId === pair.defenderActionId)
      ?? counterPool.get(pair.defenderActionId);
    if (!attacker || !defender) continue;

    const atkTemplate = resolveUnifiedTemplate(templates, attacker.templateId);
    const defTemplate = resolveUnifiedTemplate(templates, defender.templateId);
    if (!atkTemplate || !defTemplate) continue;

    const contestResult = resolveContestationPair(
      attacker, defender, atkTemplate, defTemplate, state, rng,
    );

    const opposition = pair.groupOpposition
      ? oppositionByInitiator.get(pair.attackerActionId)
      : undefined;

    // Apply attacker outcome
    const atkOps = contestResult.attackerOutcome === 'success'
      ? (atkTemplate.steps[attacker.currentStep]?.onSuccess ?? [])
      : (atkTemplate.steps[attacker.currentStep]?.onFailure ?? []);
    const { updatedAction: updAtk, events: atkEvents } = executeStepResult(
      attacker, atkTemplate, contestResult.attackerOutcome, atkOps, state, rng, state.tick,
      undefined, runtime,
      { contestLost: !!opposition && contestResult.attackerOutcome !== 'success' },
    );

    // Apply defender outcome
    const defOps = contestResult.defenderOutcome === 'success'
      ? (defTemplate.steps[defender.currentStep]?.onSuccess ?? [])
      : (defTemplate.steps[defender.currentStep]?.onFailure ?? []);
    const { updatedAction: updDef, events: defEvents } = executeStepResult(
      defender, defTemplate, contestResult.defenderOutcome, defOps, state, rng, state.tick,
      undefined, runtime,
      { contestLost: !!opposition && contestResult.defenderOutcome !== 'success' },
    );

    // THR-731: a group contest is the one contested shape that carries consequences
    // beyond the step's own ops — cohesion swings on both sides, a possible casualty
    // on the losing one, and a standing `hostile_to` grudge between the two groups.
    // Applied before the outcome is stamped so the trace records the cohesion the
    // engagement actually produced.
    let atkResolved = updAtk;
    let defResolved = updDef;
    if (opposition) {
      applyContestConsequences(
        state, opposition,
        contestResult.attackerOutcome === 'success' ? 'success' : 'failure',
        contestResult.defenderOutcome === 'success' ? 'success' : 'failure',
        rng,
      );
      // Stamp the contested outcome band on any side that resolved. Until now
      // `contested_won`/`contested_lost` had display strings and a receipt mapping
      // but no producer — a company that lost a fight read as one that merely failed.
      if (atkResolved.resolved) {
        atkResolved = {
          ...atkResolved,
          outcome: contestedOutcomeFor(contestResult.attackerOutcome === 'success' ? 'success' : 'failure'),
        };
      }
      if (defResolved.resolved) {
        defResolved = {
          ...defResolved,
          outcome: contestedOutcomeFor(contestResult.defenderOutcome === 'success' ? 'success' : 'failure'),
        };
      }
    }

    // Replace in actions array. A synthesized band counter is not in `actions` —
    // it is transient by design, so the map simply never matches it.
    actions = actions.map((a) => {
      if (a.actionId === atkResolved.actionId) return atkResolved;
      if (a.actionId === defResolved.actionId) return defResolved;
      return a;
    });

    // Spawn ControlEffect for contested winners (TB-044)
    if (atkResolved.resolved && isActionSuccess(atkResolved.outcome) && atkTemplate.durationMode === 'sustained') {
      const spawnResult = spawnControlEffect(atkResolved, atkTemplate, state.tick, state.graph);
      if (spawnResult) {
        spawnedEffects.push(spawnResult.effect);
        events.push(spawnResult.event);
      }
    }
    if (defResolved.resolved && isActionSuccess(defResolved.outcome) && defTemplate.durationMode === 'sustained') {
      const spawnResult = spawnControlEffect(defResolved, defTemplate, state.tick, state.graph);
      if (spawnResult) {
        spawnedEffects.push(spawnResult.effect);
        events.push(spawnResult.event);
      }
    }

    // Sphere pressure: contested action resolutions also push pressure
    if (atkResolved.resolved && atkTemplate.sphereAffinity && attacker.targetId) {
      spherePressures.push({
        targetEntityId: attacker.targetId,
        sphere: atkTemplate.sphereAffinity,
        magnitude: isActionSuccess(atkResolved.outcome) ? ACTION_PRESSURE_SUCCESS : ACTION_PRESSURE_FAILURE,
        source: 'divine_action',
        sourceId: attacker.actionId,
        causedBy: attacker.actorId,
      });
    }
    if (defResolved.resolved && defTemplate.sphereAffinity && defender.targetId) {
      spherePressures.push({
        targetEntityId: defender.targetId,
        sphere: defTemplate.sphereAffinity,
        magnitude: isActionSuccess(defResolved.outcome) ? ACTION_PRESSURE_SUCCESS : ACTION_PRESSURE_FAILURE,
        source: 'divine_action',
        sourceId: defender.actionId,
        causedBy: defender.actorId,
      });
    }

    events.push(...atkEvents, ...defEvents);
    contestedIds.add(pair.attackerActionId);
    contestedIds.add(pair.defenderActionId);
  }

  // Phase 3b: Sort remaining (uncontested) completions by priority
  const uncontested = completing.filter((a) => !contestedIds.has(a.actionId));
  const sorted = sortByPriority(uncontested);

  // Phase 4-6: Resolve and execute uncontested actions
  for (const completing_action of sorted) {
    const template = resolveUnifiedTemplate(templates, completing_action.templateId);
    if (!template) continue; // fail-soft: skip unknown template

    // Resolve step
    const stepResult = resolveUncontestedStep(
      completing_action, template, state, rng,
    );
    const { outcome, opsToExecute, capability, probability, roll } = stepResult;

    // Phase 3: Emit push/resist telemetry
    if (runtime && stepResult.pushAttempted) {
      recordBalanceEvent(runtime, {
        tick: state.tick,
        kind: 'quintessence_push',
        agentId: completing_action.actorId,
        sourceSystem: 'unified_action',
        templateId: completing_action.templateId,
        spendKind: 'push',
        quintessenceDelta: -stepResult.pushCost,
      });
    }
    if (runtime && stepResult.resistAttempted) {
      recordBalanceEvent(runtime, {
        tick: state.tick,
        kind: 'quintessence_resist',
        agentId: completing_action.actorId,
        sourceSystem: 'unified_action',
        templateId: completing_action.templateId,
        spendKind: 'resist',
        resistSucceeded: stepResult.resistSucceeded,
        preResistOutcome: stepResult.preResistOutcome,
        postResistOutcome: stepResult.outcome,
        quintessenceDelta: -stepResult.resistCost,
      });
    }

    // Execute and advance
    const { updatedAction: stepAction, events: stepEvents } = executeStepResult(
      completing_action, template, outcome, opsToExecute, state, rng, state.tick,
      // THR-1537 — a fight step's resolved reach and difficulty ride along (§3c);
      // THR-1538 — and a fight that ended before its roll takes the no-roll route (§1).
      {
        capability, probability, roll, reach: stepResult.reach, difficulty: stepResult.difficulty,
        ...(stepResult.fightEnd ? { fightEnd: stepResult.fightEnd } : {}),
        // THR-1556 — and a duel step carries its opponent's roll.
        ...(stepResult.opponentRoll ? { opponentRoll: stepResult.opponentRoll } : {}),
        // THR-1670 — and the step's cast record, resolved on this band.
        ...(stepResult.stepCast ? { stepCast: stepResult.stepCast } : {}),
        ...(stepResult.cardSwing ? { cardSwing: stepResult.cardSwing } : {}),
        ...(stepResult.groundHeld ? { groundHeld: stepResult.groundHeld } : {}),
        ...(stepResult.cardFreeProbability !== undefined ? { cardFreeProbability: stepResult.cardFreeProbability } : {}),
      },
      runtime,
    );
    // THR-1935: re-bound once below when a cast answers a prayer (its receipt line).
    let updatedAction = stepAction;

    // If this action targets a hex, route through hexActionBridge to get mutations
    if (
      completing_action.targetId &&
      isHexTargetId(completing_action.targetId) &&
      updatedAction.resolved
    ) {
      const coords = parseHexTargetId(completing_action.targetId);
      if (coords) {
        const finalOutcome = isActionSuccess(updatedAction.outcome) ? 'success' : 'failure';
        const result = resolveHexActionFull(
          completing_action.templateId,
          coords.col,
          coords.row,
          finalOutcome,
          state.tick,
          state.graph,
        );
        hexMutations.push(...result.hexMutations);
        revelationMutations.push(...result.revelationMutations);
        // Execute graph ops for hex actions that produce graph mutations (e.g., forge artifacts, spawn agents)
        if (result.graphOps.length > 0) {
          executeGraphOps(state.graph, result.graphOps, {
            actorId: state.ascendantId,
            targetId: completing_action.targetId,
            locationId: completing_action.targetId,
            tick: state.tick,
            overrideCtx: { graph: state.graph, effectStates: state.effectStates, persisted: state, tick: state.tick },
          }, { tick: state.tick, emitTrace: true });
        }
        // Emit discovery TickEvents and essence rewards for hidden site reveals
        if (result.hiddenSiteReveals.length > 0) {
          for (const reveal of result.hiddenSiteReveals) {
            events.push(buildDiscoveryTickEvent(reveal, state.tick));
            // Grant essence reward for discovery
            const reward = computeElderEssenceReward(reveal, state.tick);
            if (state.essencePool) {
              for (const [sphere, delta] of Object.entries(reward.deltas)) {
                const s = sphere as SphereName;
                if (state.essencePool[s] !== undefined) {
                  state.essencePool[s] += delta;
                }
              }
              foundationSpheresFound = recordFoundationFinds(
                foundationSpheresFound,
                reward.deltas,
                state.tick,
                'hidden_site_reveal',
              );
              events.push({
                id: `evt_essence_discovery_${reveal.sublocationId}_${state.tick}`,
                tick: state.tick,
                type: 'essence_gain',
                message: `Gained ${reward.totalReward.toFixed(1)} essence from ${reveal.sublocationName}`,
                significance: reveal.hasElderMagic ? 0.7 : 0.4,
                sphere: reveal.hasElderMagic ? 'spirit' : undefined,
                hexCoords: { col: reveal.hexCol, row: reveal.hexRow },
              });
            }
          }
          // Consume treasure maps held by agents at this hex
          const mapEvents = consumeTreasureMapsAtHex(
            state.graph, coords.col, coords.row, state.tick, 'hidden_site_discovered',
          );
          events.push(...mapEvents);
        }
        // THR-415: Survey people-layer prose band — emit on Survey success
        if (completing_action.templateId === 'hex.survey' && finalOutcome === 'success') {
          try {
            const band = composeSurveyPeopleProse(state.graph, coords.col, coords.row, rng, state.tick);
            if (band) {
              events.push(buildSurveyCompletedTickEvent(band, coords.col, coords.row, state.tick));
            }
          } catch (err) {
            console.warn('[THR-415] survey prose composer error — skipping event', err);
          }
        }
      }
    }

    // PHASE-D (Fix 4): Player action importance accumulation.
    // When the ascendant fires an action that resolves successfully against an individual actor
    // target, accumulate importance on that target node.
    // Fail-soft: missing targetId, hex targets, missing node, non-individual nodes → skip silently.
    if (
      updatedAction.resolved &&
      isActionSuccess(updatedAction.outcome) &&
      completing_action.actorId === state.ascendantId &&
      completing_action.targetId &&
      !isHexTargetId(completing_action.targetId)
    ) {
      const targetNodeForRarity = state.graph.getNode(completing_action.targetId);
      if (targetNodeForRarity && targetNodeForRarity.properties?.actorType === 'individual') {
        const playerActionDelta = getImportanceDelta('player_action');
        const playerActionNewImportance = accumulateImportance(targetNodeForRarity, playerActionDelta);
        emitTrace({
          category: 'rarity_importance',
          tick: state.tick,
          nodeId: targetNodeForRarity.id,
          nodeName: targetNodeForRarity.name ?? targetNodeForRarity.id,
          source: 'player_action',
          delta: playerActionDelta,
          newImportance: playerActionNewImportance,
          currentTier: getRarityTier(targetNodeForRarity),
          summary: `importance +${playerActionDelta} for ${targetNodeForRarity.name ?? targetNodeForRarity.id} (now ${playerActionNewImportance})`,
          agentId: targetNodeForRarity.id,
        } as import('../types/trace').RarityImportanceTrace);
      }
    }

    // Player reach-practice accrual (THR-613, plan §3.1): god-side Domain Capability
    // growth. When the ascendant resolves an action carrying an in-domain reach, accrue
    // practice into `reachPractice[reach]` — the additive raw-score term the
    // progression phase reads to detect tier crossings. Fail-soft: off-domain reach or
    // non-ascendant actor → no-op inside the helper.
    if (updatedAction.resolved && completing_action.actorId === state.ascendantId) {
      const resolvedStep = template.steps[completing_action.currentStep];
      const stepDifficulty =
        resolvedStep && !isActionStepBranch(resolvedStep) ? resolvedStep.difficulty : 0;
      accruePlayerReachPractice(
        state.graph,
        state.ascendantId,
        template.reach,
        stepDifficulty,
        state.tick,
      );
    }

    // Spawn ControlEffect for successful sustained actions (TB-044)
    if (updatedAction.resolved && isActionSuccess(updatedAction.outcome)) {
      const spawnResult = spawnControlEffect(
        updatedAction, template, state.tick, state.graph,
        [...(state.controlEffects ?? []), ...spawnedEffects],
      );
      if (spawnResult) {
        spawnedEffects.push(spawnResult.effect);
        events.push(spawnResult.event);
      }
    }

    // Revelation actions: if template has revelationAction metadata, dispatch
    // to resolveRevelationAction on successful resolution. Fail-soft wrapped.
    if (updatedAction.resolved && isActionSuccess(updatedAction.outcome) && template.revelationAction) {
      try {
        const revelation = resolveRevelationAction(template.revelationAction, state, completing_action.targetId);
        // Piercing Gaze's result names the Reach it read, not only the god's Eye growing.
        const read = revelation.revealedReach
          ? observeRevealChange(state.graph, completing_action.actionId, completing_action.targetId, revelation.revealedReach)
          : null;
        if (read) updatedAction = appendAftermathChanges(updatedAction, [read]);
      } catch (revelationErr) {
        console.warn('[unifiedActionResolution] revelation action error:', revelationErr);
      }
    }

    // Perceive/Relay divine actions (THR-151): dispatch to ruins resolver on success.
    if (
      updatedAction.resolved &&
      isActionSuccess(updatedAction.outcome) &&
      PERCEIVE_RELAY_TEMPLATE_IDS.has(completing_action.templateId)
    ) {
      try {
        resolvePerceiveRelayAction(
          completing_action.templateId,
          state,
          completing_action.targetId,
          rng,
        );
      } catch (perceiveRelayErr) {
        console.warn('[unifiedActionResolution] perceive/relay action error:', perceiveRelayErr);
      }
    }

    // Self-targeting divine actions (THR-399): apply essence regen and hex influence.
    if (
      updatedAction.resolved &&
      isActionSuccess(updatedAction.outcome) &&
      completing_action.actorId === state.ascendantId &&
      SELF_ACTION_TEMPLATE_IDS.has(completing_action.templateId)
    ) {
      try {
        resolveSelfActionEffect(completing_action.templateId, state, state.tick);
      } catch (selfActionErr) {
        console.warn('[unifiedActionResolution] self-action post-processor error:', selfActionErr);
      }
    }

    // THR-1748: Shift Dominion breaks the opposing pole of a place — one push of
    // the god's bought sphere whose opposite weighs most there.
    if (
      updatedAction.resolved &&
      isActionSuccess(updatedAction.outcome) &&
      completing_action.templateId === DOMINION_SHIFT_TEMPLATE_ID &&
      completing_action.actorId === state.ascendantId &&
      completing_action.targetId
    ) {
      // A sublocation resolves to its place, as Claim does: the place tier is what
      // every band, tending and neglect read (review gate).
      const breakTargetId = placeOf(state.graph, completing_action.targetId)?.id ?? completing_action.targetId;
      const breakSphere = shiftBreakSphere(state.graph, state.ascendantId, breakTargetId);
      if (breakSphere) {
        spherePressures.push({
          targetEntityId: breakTargetId,
          sphere: breakSphere,
          magnitude: DOMINION_BREAK_PRESSURE,
          source: 'divine_action',
          sourceId: completing_action.actionId,
          causedBy: completing_action.actorId,
          // THR-2094: the break reads the place's own band, so the town re-aim must skip it.
          keepOnTarget: true,
        });
      }
    }

    // THR-2209: Rebuke holds the place a rival just pressed, pushes the god's primary
    // back on a clean landing, and raises that rival's temper (engine/rivalRebuke.ts).
    if (
      updatedAction.resolved &&
      isActionSuccess(updatedAction.outcome) &&
      completing_action.templateId === RIVAL_REBUKE_TEMPLATE_ID &&
      completing_action.actorId === state.ascendantId
    ) {
      try {
        const rebuke = resolveRebuke(
          { ...state, rebukedPlaces, rivalStates: rebukeRivalStates },
          {
            actorId: completing_action.actorId,
            targetId: completing_action.targetId,
            outcome: updatedAction.outcome as StepOutcome,
            actionId: completing_action.actionId,
          },
        );
        if (rebuke) {
          rebukedPlaces = rebuke.rebukedPlaces;
          if (rebuke.rivalStates) rebukeRivalStates = rebuke.rivalStates;
          // THR-2255: written in place, as the step path writes a feeding (`complicationEffects`),
          // so a feeding later this tick and this hold land on one record.
          if (rebuke.doomFeedings) state.doomFeedings = rebuke.doomFeedings;
          if (rebuke.pressure) spherePressures.push(rebuke.pressure);
          updatedAction = appendAftermathChanges(updatedAction, [rebuke.change]);
        }
      } catch (rebukeErr) {
        console.warn('[unifiedActionResolution] rebuke error:', rebukeErr);
      }
    }

    // THR-1935: a successful player cast of an answering card answers the town's open
    // prayer (push 2, split by bought points) or aids a hungry town off the god's
    // ground (push 1); the receipt gains one line. Fail-soft inside the resolver.
    if (updatedAction.resolved && isActionSuccess(updatedAction.outcome)) {
      const prayer = resolvePrayerCast(state, {
        templateId: completing_action.templateId,
        actionId: completing_action.actionId,
        targetId: completing_action.targetId,
        success: true,
        isPlayerCast: completing_action.source === 'player' && completing_action.actorId === state.ascendantId,
      }, template);
      if (prayer.pressures.length > 0) spherePressures.push(...prayer.pressures);
      if (prayer.change) updatedAction = appendAftermathChanges(updatedAction, [prayer.change]);
    }

    // THR-1969 — Bless the Holding's receipt line: read off the edge its op just wrote,
    // so an unheld place (refused, nothing written) says nothing.
    if (updatedAction.resolved && isActionSuccess(updatedAction.outcome) && completing_action.actorId === state.ascendantId) {
      const blessed = holdingBlessingReceipt(
        state.graph, completing_action.actorId, completing_action.targetId, state.tick, completing_action.actionId,
      );
      if (blessed) updatedAction = appendAftermathChanges(updatedAction, [blessed]);
    }

    // Sphere pressure: push pressure on action's target entity on resolution.
    // Fail-soft: skip if template has no sphereAffinity or action has no targetId.
    if (updatedAction.resolved && template.sphereAffinity && completing_action.targetId) {
      const base = isActionSuccess(updatedAction.outcome)
        ? ACTION_PRESSURE_SUCCESS
        : ACTION_PRESSURE_FAILURE;
      // THR-2094 Decision 2: the god's card pushes by its price, capped (a look 3, a working 6).
      const pushScale = godPushScale(completing_action.actorId === state.ascendantId, template.essenceCost);
      spherePressures.push({
        targetEntityId: completing_action.targetId,
        sphere: template.sphereAffinity,
        magnitude: base * pushScale,
        source: 'divine_action',
        sourceId: completing_action.actionId,
        causedBy: completing_action.actorId,
        ...(pushScale > 1 ? { pushScale } : {}),
      });
    }

    // ── Digest Buffer: accumulate background/invisible unified action outcomes ──
    // Only runs when the action is fully resolved. Fail-soft: missing template or
    // agent node → use defaults. Only accumulates if effectiveTier was set at creation.
    if (
      updatedAction.resolved &&
      (completing_action.effectiveTier === 'background' || completing_action.effectiveTier === 'invisible')
    ) {
      const digestAgentNode = state.graph.getNode(completing_action.actorId);
      const digestEntry: DigestEntry = {
        agentId: completing_action.actorId,
        agentName: digestAgentName(digestAgentNode),
        encounterId: completing_action.templateId,
        encounterName: template.name ?? 'Unknown Action',
        encounterType: 'explore',
        reachPrimary: template.reach ?? 'iron',
        tick: state.tick,
        success: isActionSuccess(updatedAction.outcome),
        ...(updatedAction.outcome ? { outcomeBand: updatedAction.outcome } : {}),
        significantOutcomes: [],
        capabilityChanges: {},
        attachmentsGained: [],
        attachmentsLost: [],
        quintessenceDelta: 0,
        isNotable: false,
        wasCuratedOut: false,
        isDormantAgent: completing_action.effectiveTier === 'invisible',
        sourceType: 'agent',
      };
      digestEntry.isNotable = isNotableEntry({
        quintessenceDelta: digestEntry.quintessenceDelta,
        attachmentsLost: digestEntry.attachmentsLost,
      });
      appendDigestEntry(digestBuffer, digestEntry);
    }

    // ── THR-1606: the target's story remembers your hand ──
    // A player cast that changed its target files a digest entry under the
    // target's id, so `composeThreadStory(target)` tells it. Only a cast whose
    // capture found a real target-side change files one (Law 56).
    if (updatedAction.resolved && updatedAction.source === 'player' && updatedAction.targetId) {
      const targetChanges = targetSideChanges(updatedAction.aftermathChanges);
      if (targetChanges.length > 0) {
        try {
          appendDigestEntry(digestBuffer, castDigestEntry({
            graph: state.graph,
            targetId: updatedAction.targetId,
            templateId: completing_action.templateId,
            templateName: template.spellName ?? template.name ?? 'Unknown Action',
            reach: template.reach ?? 'iron',
            tick: state.tick,
            success: isActionSuccess(updatedAction.outcome),
            changes: targetChanges,
          }));
        } catch (err) {
          console.warn('[unifiedActionResolution] cast digest on target failed:', err);
        }
      }
    }

    // Replace action in array
    actions = actions.map((a) =>
      a.actionId === updatedAction.actionId ? updatedAction : a,
    );

    events.push(...stepEvents);
  }

  // ── THR-2055: a chapter filed before it resolved learns how it went ──
  // A tug that lapsed unattended (or a curated-out candidate) is filed by
  // phaseAttention with `unresolved`, keyed by the action id. Settled here,
  // after both the contested and the uncontested loops, so a chapter that
  // ended in a contest (contested_won / contested_lost) is settled too.
  const completingIds = new Set(completing.map((a) => a.actionId));
  // THR-2208 — a bound mortal's chapter that closed this tick queues its Mandate
  // credit; the mandate phase (post-narrative) folds it the same tick.
  const mandateDeedCredits: MandateCredit[] = [];
  for (const a of actions) {
    if (completingIds.has(a.actionId) && a.resolved && a.outcome) {
      settleDigestOutcome(digestBuffer, a.actionId, a.outcome);
      if (a.mandateDeedCredits?.length) mandateDeedCredits.push(...a.mandateDeedCredits);
    }
  }

  return {
    unifiedActions: actions,
    tickEvents: [...state.tickEvents, ...events],
    digestBuffer,
    pendingHexMutations: [
      ...(state.pendingHexMutations ?? []),
      ...hexMutations,
    ],
    ...(revelationMutations.length > 0
      ? { hexRevelation: applyRevelationMutations(state.hexRevelation, revelationMutations) }
      : {}),
    // TB-044: Append spawned control effects from successful sustained actions
    ...(spawnedEffects.length > 0
      ? { controlEffects: [...(state.controlEffects ?? []), ...spawnedEffects] }
      : {}),
    // Sphere pressure: accumulate events for phaseSpherePressure to consume
    ...(spherePressures.length > 0
      ? { pendingSpherePressures: [...(state.pendingSpherePressures ?? []), ...spherePressures] }
      : {}),
    ...(foundationSpheresFound !== foundationSpheresFoundBefore ? { foundationSpheresFound } : {}),
    ...(rebukedPlaces !== state.rebukedPlaces ? { rebukedPlaces } : {}),
    ...(rebukeRivalStates !== state.rivalStates ? { rivalStates: rebukeRivalStates } : {}),
    ...(mandateDeedCredits.length > 0
      ? { pendingMandateCredits: [...(state.pendingMandateCredits ?? []), ...mandateDeedCredits] }
      : {}),
    // THR-2265 — the first credit names the Mandate for good (`mandateNamed`).
    ...(mandateDeedCredits.length > 0 && state.mandateFirstCreditedTick === undefined
      ? { mandateFirstCreditedTick: state.tick }
      : {}),
  };
}
