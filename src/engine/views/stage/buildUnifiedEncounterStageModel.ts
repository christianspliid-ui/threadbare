/**
 * General-purpose adapter that builds an EncounterStageModel from any
 * UnifiedActionTemplate-based encounter. Lightweight and data-driven —
 * unlike the gate-duty adapter, it derives all display content from the
 * template definition rather than hardcoded encounter-specific content.
 *
 * v1: Produces legible rendering for any unified encounter, including
 * branching encounters. Signals, shell state, factions, and illustration
 * are left empty — those are gate-duty-specific features for now.
 */

import { outcomeVerdict } from '../../aftermathWords';
import { openingColorationReach } from '../../openingColoration';
import type { WorldGraph } from '../../graph';
import type { GameState } from '../../../types/gameState';
import { CHORES_WEAR_MORTALS, chancePercent, storyRiskOf } from '../../lossWear';
import { isRoutineTemplate } from '../../attentionCadence';
import type { SphereName } from '../../../types/index';
import { enrichProse, gatherNarrativeContext, resolveEncounterTitle } from '../../proseEnrichment';
import { STORY_ENDING_IS_THE_HEADLINE, STORY_ENDING_KEPT_LINE, STORY_ENDING_ROW_ID, STORY_ENDING_VERDICTS, type StoryEndingKind } from '../../lossWear';
import { followsFromHeader } from './followsFromHeader';
import type { NarrativeContext } from '../../proseEnrichment';
import type { SimulationRuntime } from '../../simulationRuntime';
import { stepOutcomeToOutcomeBand, stepOutcomeWord } from '../../../data/outcome-band-content';
import { oddsMissedLine } from '../../../data/nudge-stage-content';
import { autoLinkNarrative, collectSupportBundleEntities } from './narrativeLinker';
import { buildAftermathConsequences } from './buildAftermathConsequences';
import { buildChipAnchorNameResolver, buildChipAnchorResolver, buildChipIconResolver, buildFightChipWorld } from './chipCollaborators';
import { buildFightChanges, mergeFightChanges } from './buildFightChanges';
import { buildCastChanges, stepCastModelFor } from './buildStepCastModel';
import { walkingWith } from '../../walksWithHer';
import { getCompanions } from '../../companions';
import { buildNudgeWriteChanges } from './buildNudgeWriteChanges';
import type { RealmProjectionThunk } from '../../sceneRealm';
import { resolveEntityVisual } from '../entityVisualResolver';
import { getFamiliarity, getKnowledgeLevel } from '../../familiarity';
import { supportRoleWord } from '../../supportRoleWords';
import { isDefaultSupportSpec } from '../../../data/default-support-bundles';
import { interventionStanceWord } from '../../interventionStanceWords';
import { buildNudgePhaseModel } from './buildNudgePhaseModel';
import { illustrationAltText, renderableIllustrationUrl } from './encounterIllustration';
import { stakesContextFor, stakesLineForAction } from '../../encounters/stakesLine';
import { resolveFightStepInputs } from '../../fights/fightStepInputs';
import { buildOpponentHeaderModel, fightStepLabel } from './buildOpponentHeaderModel';
import { resolveStepDefinition } from '../../unifiedActionLifecycle';
import { chapterWaitWord } from '../../playerStepHold';
import {
  CHAPTER_ALONE_AFTERMATH_LINE,
  CHAPTER_UNPLAYED_AFTERMATH_LINE,
  FATED_FUSE_FAILED_AFTERMATH_LINE,
  FATED_FUSE_PLAYED_ALONE_LINE,
} from '../../../data/ui-content';
import { godPresentForEncounter } from '../../unifiedActionResolution';
import { BRANCH_DECISION_INTERVENTION_TYPE } from '../../encounters/branchDecision';
import { firstPathFitFor, firstPathRecallFor } from '../../firstPath';
import {
  getAgentPortraitUrlFromProperties,
  getPortraitUrl,
} from '../../../data/portrait-assets';
import type {
  EncounterChoiceMemory,
  EncounterSupportActorSpec,
  EncounterSupportBinding,
} from '../../../types/encounter';
import type { EncounterNotification } from '../../../types/encounterVisibility';
import type { StepProseRecord } from '../../../types/stepProseRecord';
import {
  afterimageForOutcome,
  isActionStepBranch,
  isStepSuccess,
  resolveAftermathVariant,
  type ActionStep,
  type AftermathVariant,
  type BranchAwareAftermathConfig,
  type EncounterAftermathChange,
  type UnifiedAction,
  type UnifiedActionOutcome,
  type UnifiedActionTemplate,
} from '../../../types/unifiedAction';
import type { ThreadTier } from './types';
import type { DoomIdentityMatrix } from '../../../types/doomIdentity';
import { formatEssenceLabel } from '../../../data/essence-format';
import { cardSwayLineFor } from '../../../data/nudge-constants';
import type {
  EncounterCastRole,
  EncounterStageAftermathActorModel,
  EncounterStageAftermathHighlightModel,
  EncounterStageAftermathReactionModel,
  EncounterStageChoiceModel,
  EncounterStageCastModel,
  EncounterStageFalloutModel,
  EncounterStageHistoryModel,
  EncounterStageModel,
  EncounterStageNarrativeParagraph,
} from './types';

// ─── Args ─────────────────────────────────────────────────────────

export interface BuildUnifiedEncounterStageModelArgs {
  template: UnifiedActionTemplate;
  activeAction: UnifiedAction;
  notification: EncounterNotification;
  agentName: string;
  threadTier: ThreadTier;
  graph: WorldGraph;
  essence: number;
  /** Optional doom identity matrix for prose vocabulary enrichment (THR-21) */
  doomIdentityMatrix?: DoomIdentityMatrix | null;
  /** GameState for intelligence consumption (THR-113). When omitted, `{intel:*}`
   * placeholders silently strip. */
  gameState?: GameState;
  /** Current tick — paired with `gameState` for intelligence trace emission. */
  tick?: number;
  /** SimulationRuntime for outcome-band phrase dedup history (THR-460).
   * When omitted, {outcome_phrase} / {q_flavor} use pool[0] deterministically. */
  runtime?: SimulationRuntime;
  /**
   * THR-1499 — the political map `$realm` reads, as the thunk the effect binder
   * takes. A standing chip on a realm-court ending links the Realm the border
   * mesh draws; without this it stays `named` (NFP #4). Lazy so an ending with
   * no realm chip never pays for the map.
   */
  realmProjection?: RealmProjectionThunk;
  /**
   * THR-1720 — the sphere `handleEncounterIntervene` bills an authored choice
   * to. Wins over the identity's primary so the row the veil dims and the
   * spend the handler rejects price the same pool.
   */
  payingSphere?: SphereName;
}

// ─── Helpers ──────────────────────────────────────────────────────

/**
 * THR-1800 — a choice card's price, read fail-soft (NFP #4). `essenceCost` is
 * typed required, but five authored chapters shipped without it, and
 * `essence >= undefined` is always false: both cards greyed out as
 * unaffordable and the play button stayed dead. A missing price is free.
 */
export function choiceEssenceCost(cost: number | undefined): number {
  return typeof cost === 'number' && Number.isFinite(cost) ? cost : 0;
}

function getNodeName(graph: WorldGraph, nodeId: string | undefined, fallback: string): string {
  if (!nodeId) return fallback;
  const node = graph.getNode(nodeId);
  return node?.name ?? fallback;
}

/** Map 0-1 difficulty to a human-readable threat label. */
function difficultyToThreatLabel(difficulty: number): string {
  if (difficulty <= 0.1) return 'Trivial';
  if (difficulty <= 0.3) return 'Easy';
  if (difficulty <= 0.5) return 'Moderate';
  if (difficulty <= 0.7) return 'Hard';
  return 'Deadly';
}

/** Resolve the location label from the action's target node. */
function resolveLocationLabel(graph: WorldGraph, targetId: string): string {
  const targetNode = graph.getNode(targetId);
  if (!targetNode) return 'Unknown Location';

  // If the target IS a location, use its name directly
  if (targetNode.type === 'location' || targetNode.type === 'sublocation') {
    return targetNode.name ?? 'Unknown Location';
  }

  // Otherwise look for a located_at edge from the target
  const edges = graph.getAllEdgesForNode(targetId);
  const locatedAtEdge = edges.find(e => e.type === 'located_at' && e.source === targetId);
  if (locatedAtEdge) {
    return getNodeName(graph, locatedAtEdge.target, 'Unknown Location');
  }

  return targetNode.name ?? 'Unknown Location';
}

/** Resolve the current step definition for the active action. */
function getCurrentStep(
  template: UnifiedActionTemplate,
  action: UnifiedAction,
): ActionStep {
  return resolveStepDefinition(template, action.currentStep, action.choiceHistory, action.climaxFit);
}

/** Last-resort opening line when a template carries neither template-level nor
 *  step-level prose. Named rather than inlined so the fallback copy is tunable
 *  in one place (NFP #1) instead of drifting across four call sites. */
const MISSING_INITIATION_PROSE = 'The moment arrives.';

/**
 * The template's opening prose, fail-soft (THR-1040).
 *
 * `narrativeTemplates` is declared *required* on `UnifiedActionTemplate`, but
 * the 15 `mc.*` mercenary templates omit it and type-check anyway only because
 * of the red baseline (THR-489). Reading `.initiation` off it unguarded threw
 * during render, so those encounters could never be driven to the aftermath
 * THR-1038 authored for them — a crash, not a degradation, which NFP #4
 * forbids.
 *
 * The fallback order is honest rather than merely non-throwing: these templates
 * *do* carry prose, on their steps, so the step's own `narrativeTemplate` is
 * the right second choice and the constant above is reached only by a template
 * carrying no prose at all.
 */
function resolveInitiationProse(
  template: UnifiedActionTemplate,
  currentStep: ActionStep | undefined,
): string {
  // `steps[0]` is an `ActionStepOrBranch` — a branch carries no prose of its
  // own, hence the `in` narrowing rather than a bare optional chain.
  const firstStep = template.steps?.[0];
  const firstStepProse =
    firstStep && 'narrativeTemplate' in firstStep ? firstStep.narrativeTemplate : undefined;

  return (
    template.narrativeTemplates?.initiation ??
    currentStep?.narrativeTemplate ??
    firstStepProse ??
    MISSING_INITIATION_PROSE
  );
}

// ─── Section Builders ─────────────────────────────────────────────

/** Plain keyword label for a reach domain (e.g. 'shadow' → 'Shadow'). */
function reachLabelFor(reach: string): string {
  return reach.length > 0 ? reach.charAt(0).toUpperCase() + reach.slice(1) : reach;
}

function buildHeader(
  args: BuildUnifiedEncounterStageModelArgs,
  ctx: NarrativeContext,
): EncounterStageModel['header'] {
  const { template, activeAction, agentName, threadTier, graph, notification } = args;
  const currentStep = getCurrentStep(template, activeAction);
  // THR-1728 — the veil never shows `template.description`: it is designer voice
  // ("A two-step master Heart job in a town…"), written for the factory, not the
  // player. A template without a usable stakes line (none authored, or a malformed
  // block that throws) falls back to the scene's own opening prose instead.
  const rawSubtitle = resolveInitiationProse(template, currentStep);

  // Portrait for the focal agent — same resolution the aftermath actor-moments use.
  //
  // THR-972: this read `getPortraitUrl(narrativeArchetype)`, which covers only the
  // generic archetype registry. An agent carrying a bespoke `portraitAssetPath`
  // — every meeting-generated mortal, The First included — resolved to null and
  // fell to a gradient tile, which is what made the test panel's portrait slot
  // read as an unfilled placeholder rather than as the acting agent. The helper
  // below is the superset the resolver itself uses: bespoke path first, archetype
  // second, null only when the agent genuinely has neither.
  const actorNode = graph.getNode(activeAction.actorId);

  // THR-1543 (fight block § Content pillar) — a fight step's authored difficulty
  // and reach are placeholders the roll never reads; the header's threat and reach
  // labels read what the opponent's card asks, from the same pure function the
  // roll uses. Fail-soft: no game state, or a throw, reads the authored values.
  let headerDifficulty = currentStep.difficulty;
  let headerReach: string = currentStep.reach;
  if (currentStep.fightRole && args.gameState) {
    try {
      const fight = resolveFightStepInputs(args.gameState, activeAction, currentStep, template);
      if (fight) {
        headerDifficulty = fight.difficulty;
        headerReach = fight.reach;
      }
    } catch {
      // Keep the authored labels.
    }
  }

  // THR-1727 — the stakes line replaces the hand-written summary wherever the
  // template authors stakes. Read from the context the tick path froze; an action
  // not yet stamped reads the live receipt (fail-open). A throw falls back to the
  // summary rather than losing the slot (NFP #4).
  let stakesLine: EncounterStageModel['header']['stakesLine'];
  try {
    const actorName = actorNode?.name ?? agentName;
    const line = stakesLineForAction(activeAction, template, graph, actorName);
    if (line) {
      const stakesCtx = stakesContextFor(activeAction, graph);
      const showsLocation = line.leadSource === 'chance' && stakesCtx.locationName;
      stakesLine = {
        text: enrichProse(line.text, ctx),
        actorId: activeAction.actorId,
        actorName,
        ...(showsLocation ? { locationId: stakesCtx.locationId, locationName: stakesCtx.locationName } : {}),
        leadSource: line.leadSource,
        fallback: line.fallback,
      };
    }
  } catch {
    stakesLine = undefined;
  }

  return {
    // THR-2096 — a faction set-piece names its faction ("The Merchant Consortium's Bounty").
    title: resolveEncounterTitle(template, ctx),
    ...followsFromHeader(activeAction, agentName),
    ...(stakesLine ? { stakesLine } : { subtitle: enrichProse(rawSubtitle, ctx) }),
    locationLabel: resolveLocationLabel(graph, activeAction.targetId),
    // THR-1551 (fight on screen F2) — a fight step states how hard it is once, in
    // the opponent header's card sentence; a threat word beside it would be a
    // second magnitude language on the same quantity (Law 10).
    ...(currentStep.fightRole ? {} : { threatLabel: difficultyToThreatLabel(headerDifficulty) }),
    threadTier,
    ...waitWordFor(args),
    familyLabel: agentName,
    agentName,
    focalActorId: activeAction.actorId,
    portraitUrl: getAgentPortraitUrlFromProperties(actorNode?.properties),
    hexCol: notification.hexCol,
    hexRow: notification.hexRow,
    reachLabel: reachLabelFor(headerReach),
  };
}

/** THR-2178 — the chapter's wait word, spread so an absent word adds no key. Fail-soft. */
function waitWordFor(args: BuildUnifiedEncounterStageModelArgs): { waitWord?: 'waits' | 'theirs_alone' } {
  try {
    const word = chapterWaitWord(args.graph, args.activeAction.actorId, args.template, args.activeAction.choiceHistory, args.activeAction.effectiveTier);
    return word ? { waitWord: word } : {};
  } catch {
    return {};
  }
}

/**
 * THR-2178 — the Aftermath's "alone" line: only when the chapter carries the
 * `theirs_alone` word, i.e. no step offered a move, so a chapter where the player
 * let fate decide never claims the mortal met it alone (THR-2139).
 */
export function aloneLineFor(args: BuildUnifiedEncounterStageModelArgs): string | undefined {
  const name = args.graph.getNode(args.activeAction.actorId)?.name || args.agentName;
  if (!name) return undefined;
  // THR-2211 — a step posted on the Fated fuse that played out alone and landed
  // below success says why a Fated step can fail, and that the god was not there.
  if (fusedStepFailedAlone(args)) return FATED_FUSE_FAILED_AFTERMATH_LINE.replace(/{name}/g, name);
  const word = waitWordFor(args).waitWord;
  if (word === 'theirs_alone') return CHAPTER_ALONE_AFTERMATH_LINE.replace(/{name}/g, name);
  // THR-2211 — a chapter that offered a move and ended without the god's hand:
  // the alone line would be false here (cards could have entered).
  if (word === 'waits' && !touchedSafely(args)) return CHAPTER_UNPLAYED_AFTERMATH_LINE.replace(/{name}/g, name);
  return undefined;
}

/** THR-2211 — `godPresentForEncounter`, fail-soft to "present" (no claim made). */
function touchedSafely(args: BuildUnifiedEncounterStageModelArgs): boolean {
  try {
    return godPresentForEncounter(args.activeAction);
  } catch {
    return true;
  }
}

/** Step bands below success: the near-miss and the two failures. */
const BELOW_SUCCESS_STEP_OUTCOMES: ReadonlySet<string> = new Set(['near_miss', 'failure', 'critical_failure']);

/**
 * THR-2211 — did a step of this chapter go out on the Fated fuse, untouched,
 * and land below success? Read off the step notifications the poster stamped
 * `fatedFuse` (they outlive the step by the retention trim, so they are there
 * when the ending is read). Fail-soft: false.
 */
function fusedStepFailedAlone(args: BuildUnifiedEncounterStageModelArgs): boolean {
  try {
    const action = args.activeAction;
    if (touchedSafely(args)) return false;
    const notifications = args.gameState?.encounterNotifications ?? [];
    return notifications.some((n) =>
      n.fatedFuse === true
      && n.actionId === action.actionId
      && n.stepIndex !== undefined
      && BELOW_SUCCESS_STEP_OUTCOMES.has(action.stepOutcomes[n.stepIndex] ?? ''),
    );
  } catch {
    return false;
  }
}

function buildScene(
  args: BuildUnifiedEncounterStageModelArgs,
  ctx: NarrativeContext,
): EncounterStageModel['scene'] {
  const { template, activeAction } = args;
  const currentStep = getCurrentStep(template, activeAction);

  return {
    situationProse: enrichProse(resolveInitiationProse(template, currentStep), ctx),
    pressureProse: enrichProse(currentStep.narrativeTemplate ?? '', ctx),
    noticeLines: [],
  };
}

function buildNarrative(
  args: BuildUnifiedEncounterStageModelArgs,
  ctx: NarrativeContext,
): EncounterStageModel['narrative'] {
  const { template, activeAction, graph } = args;
  const currentStep = getCurrentStep(template, activeAction);
  const rawSource = currentStep.narrativeTemplate ?? resolveInitiationProse(template, currentStep);
  const proseSource = enrichProse(rawSource, ctx);

  // Collect linkable entities from the support bundle plus the scene target (THR-696).
  // Runs even for a bundle-less template, because the target link does not depend on one.
  const bindings = activeAction.supportBindings ?? [];
  const { linkEntries, references } = collectSupportBundleEntities(
    graph,
    template.supportBundle ?? [],
    bindings,
    activeAction.targetId,
  );

  // Split prose into paragraphs and auto-link entity names
  const rawParagraphs = proseSource.split('\n\n').filter(Boolean);
  const paragraphs = rawParagraphs.map((text, index) =>
    autoLinkNarrative(`para-${index}`, text.trim(), linkEntries),
  );

  // Ensure at least one paragraph
  if (paragraphs.length === 0) {
    paragraphs.push(
      autoLinkNarrative('para-0', enrichProse(resolveInitiationProse(template, currentStep), ctx), linkEntries),
    );
  }

  // THR-1988 — The First's first chapter after the bond opens by recalling the path.
  const recall = firstPathRecallFor(graph, args.gameState?.ascendantId, activeAction);
  if (recall) paragraphs.unshift(autoLinkNarrative('para-first-path', recall, linkEntries));
  // THR-2156 — any other chapter of hers the path pulls says so on its opening step,
  // in the same slot ("Fits the reader of secrets."). The recall chapter never doubles up.
  // 2026-12-26 — off (`FIRST_PATH_FIT_LINE_IN_STORY`): as the story's first paragraph
  // it read as "a label that fell into the story" (agent players, rounds 5 and 7).
  const fit = recall || !FIRST_PATH_FIT_LINE_IN_STORY
    ? null
    : firstPathFitFor(graph, args.gameState?.ascendantId, activeAction, {
      reach: template.reach,
      motivations: template.motivations,
    });
  if (fit) paragraphs.unshift(autoLinkNarrative('para-first-path', fit, linkEntries));

  return {
    paragraphs,
    references,
  };
}

function buildCast(
  args: BuildUnifiedEncounterStageModelArgs,
): EncounterStageCastModel[] {
  const { template, activeAction, graph, gameState } = args;
  // 2026-12-31: whoever walks with her is in every scene of hers, after the scene's own people.
  const actorName = getNodeName(graph, activeAction.actorId, 'them');
  const fromScenes = new Map(walkingWith({ graph }, activeAction.actorId).map(c => [c.id, c.personId]));
  const walking: EncounterStageCastModel[] = getCompanions(graph, activeAction.actorId).map((entry) => {
    // One who came out of her scenes is a person of a place, and the chip opens that person.
    const personId = fromScenes.get(entry.id);
    const person = personId ? graph.getNode(personId) : undefined;
    return {
      id: `walks_${entry.id}`,
      name: entry.name,
      role: 'support' as EncounterCastRole,
      roleLabel: entry.profession,
      reused: true,
      nodeId: person ? person.id : undefined,
      portraitUrl: person ? resolveEntityVisual({ id: person.id, kind: 'agent', name: entry.name }, graph, undefined).src : undefined,
      walksWith: `Walks with ${actorName}. ${entry.goodFor}`.trim(),
    };
  });
  if (!template.supportBundle) return walking;

  const bindings = activeAction.supportBindings ?? [];

  const scene: EncounterStageCastModel[] = template.supportBundle
    .filter((spec): spec is EncounterSupportActorSpec => spec.kind === 'actor')
    // THR-1465: a **default** spec that found nobody is not in the scene, so it
    // does not get a chip. THR-1041 kept unbound specs on the strip for a stated
    // reason — "the actor is still in the prose, so hiding it would be worse
    // than showing it inert" — and that reason is exactly what separates the two
    // sources. An authored spec is a promise the encounter's own prose makes, so
    // it keeps its inert chip. A default is the opposite: `withDefaultSupportBundle`
    // attaches it bind-only, and per THR-1132 a default that finds nobody "stays
    // unresolved … which is the honest outcome rather than a spawned prop". On a
    // wayside hex with no hermit, wanderer or ranger to bind, all three wayside
    // defaults stay unresolved — which is how every one of the five slice
    // parents came to show the same three strangers, two of them (Snow on the
    // Pass, The Swindled Family) with *no* other cast and prose naming no such
    // people. A scene row that lists people who are not present and cannot be
    // opened is not scenery, it is a false claim about the world (Law 13).
    .filter(spec => Boolean(bindings.find(b => b.key === spec.key)?.nodeId) || !isDefaultSupportSpec(spec))
    .map((spec) => {
      const binding = bindings.find(b => b.key === spec.key);
      // `spawnName` is optional on the spec, so the placeholder key is the last
      // resort — a chip with no name at all would be worse than one wearing the
      // author's binding key (NFP #4).
      const specName = spec.spawnName ?? spec.key;
      const resolvedName = binding
        ? getNodeName(graph, binding.nodeId, specName)
        : specName;

      const role: EncounterCastRole = mapSupportRoleToCastRole(spec.supportRole);

      // THR-1041: resolve the chip's art here, where the graph and the
      // familiarity map are both in hand. Same call the aftermath's actor
      // moments make, plus the knowledge gate — a scene actor the ascendant has
      // never met shows the authored fallback tile, not their face (Law 8).
      // No gameState ⇒ no gate ⇒ the resolver fails open, which is the
      // documented behaviour and keeps graph-free callers (tests, styleguide)
      // rendering art rather than nothing.
      let portraitUrl: string | undefined;
      if (binding?.nodeId) {
        const descriptor = resolveEntityVisual(
          { id: binding.nodeId, kind: 'agent', name: resolvedName },
          graph,
          gameState
            ? { knowledgeLevel: getKnowledgeLevel(getFamiliarity(gameState.familiarityMap, binding.nodeId)) }
            : undefined,
        );
        portraitUrl = descriptor.src;
      }

      return {
        id: spec.key,
        name: resolvedName,
        role,
        // Law 14: `supportRole` is an authoring key (`mct_ledger_clerk`).
        // Banded here at the source rather than at the surface, so any future
        // consumer of the cast model gets the player-facing form too.
        roleLabel: supportRoleWord(spec.supportRole),
        reused: binding?.reused ?? false,
        nodeId: binding?.nodeId,
        portraitUrl,
      };
    });
  return [...scene, ...walking];
}

function mapSupportRoleToCastRole(supportRole: string): EncounterCastRole {
  switch (supportRole) {
    case 'authority':
    case 'captain':
    case 'commander':
      return 'authority';
    case 'witness':
    case 'bystander':
      return 'witness';
    case 'support':
    case 'aide':
    case 'assistant':
      return 'support';
    default:
      return 'subject';
  }
}

function buildChoices(
  args: BuildUnifiedEncounterStageModelArgs,
  ctx: NarrativeContext,
): EncounterStageChoiceModel[] {
  const { notification, essence } = args;

  // THR-2161 — the authored-card builder that lived here is gone with
  // `authoredChoices`. The notification's own choices are the only source left.
  // THR-1048 — `intent` used to be `choice.interventionType`, so the card's
  // main italic line rendered the bare enum: not a dim stance tag but the
  // sentence the player reads first. It was unreachable then (the retired
  // `authoredChoices` was the sole thing that ever filled `notification.choices`
  // on a unified step), which is why the veil audit caught the tag and missed this. Unreachable is
  // one edit away from reachable, and the fix is the field the sibling adapter
  // already uses: `choice.text` is the choice's own display text.
  return notification.choices.map((choice) => {
    const essenceCost = choiceEssenceCost(choice.essenceCost);
    return {
      id: choice.id,
      label: choice.text,
      intent: choice.text,
      essenceCost,
      affordable: essenceCost <= essence,
      costLabel: essenceCost > 0 ? formatEssenceLabel(essenceCost) : 'Free',
      interventionType: choice.interventionType,
      stanceLabel: interventionStanceWord(choice.interventionType),
      godVoice: choice.godVoice,
      probabilityBoost: choice.probabilityBoost,
    };
  });
}

function buildHistory(
  args: BuildUnifiedEncounterStageModelArgs,
  ctx: NarrativeContext,
): EncounterStageHistoryModel[] {
  const { template, activeAction, graph } = args;
  // Steps of this chapter that went out on the Fated fuse (the poster's stamp outlives the step).
  const fusedSteps = new Set<number>();
  try {
    for (const n of args.gameState?.encounterNotifications ?? []) {
      if (n.fatedFuse === true && n.actionId === activeAction.actionId && n.stepIndex !== undefined) fusedSteps.add(n.stepIndex);
    }
  } catch { /* fail-soft: nothing is claimed */ }

  return template.steps.map((step, index) => {
    const isResolved = index < activeAction.stepOutcomes.length;
    const isCurrent = index === activeAction.currentStep && !activeAction.resolved;

    // Derive a label from the step definition
    let stepLabel: string;
    // THR-1551 — a fight step names itself: "Facing it", "First exchange" …
    const stepTitle = fightStepLabel(template, index);
    if (stepTitle) {
      stepLabel = stepTitle;
    } else if (isActionStepBranch(step)) {
      stepLabel = `Step ${index + 1} (branching)`;
    } else {
      stepLabel = step.narrativeTemplate
        ? `Step ${index + 1}: ${step.reach}`
        : `Step ${index + 1}`;
    }

    let afterimage: string | undefined;
    let complication: { prose: string; name: string; severity: 'minor' | 'standard' | 'severe'; category: string } | undefined;
    let cast: import('./types').EncounterStageStepCastModel | undefined;
    // THR-636 replay fields
    let outcome: import('../../../types/unifiedAction').StepOutcome | undefined;
    let outcomeWord: string | undefined;
    let reachLabel: string | undefined;
    let replayNarrative: string | undefined;
    let choiceText: string | undefined;
    let choiceDecided = false;
    let oddsMissed: string | null = null;
    let cardLines: string[] | undefined;
    let cardSwayLine: string | undefined;
    let fate: import('./types').StepFateView | undefined;
    if (isResolved) {
      outcome = activeAction.stepOutcomes[index];
      const success = isStepSuccess(outcome);
      // Use authored afterimage text if available, otherwise fall back to bare status
      const resolvedStep = resolveStepDefinition(template, index, activeAction.choiceHistory, activeAction.climaxFit);
      // THR-1041: resolve the band the step actually landed on, not just
      // success-vs-failure. A `critical_failure` afterimage an author wrote was
      // reaching the chapter ledger and never reaching Scene So Far, because
      // this line asked a coarser question than `chapterArchive` did. Both now
      // call the same helper; the bare words stay as the last resort for a step
      // that authored no prose at all (NFP #4 — never blank).
      const rawAfterimage =
        (outcome !== undefined ? afterimageForOutcome(resolvedStep, outcome) : undefined)
        ?? (success ? 'Succeeded' : 'Failed');
      // Spread ctx to inject per-step outcomeBand without mutating the shared context (THR-460)
      const stepCtx = { ...ctx, outcomeBand: stepOutcomeToOutcomeBand(outcome) };
      afterimage = enrichProse(rawAfterimage, stepCtx, { runtime: args.runtime });

      // Attach complication prose if a complication fired on this step (THR-20)
      const complicationSlot = activeAction.stepComplications?.[index];
      if (complicationSlot) {
        complication = {
          prose: complicationSlot.prose,
          name: complicationSlot.name,
          severity: complicationSlot.severity,
          category: complicationSlot.category,
        };
      }

      // THR-1670 — the spell cast on this step, from the record the roll froze.
      cast = stepCastModelFor(graph, activeAction.stepCasts?.[index]);

      // Prefer the frozen replay record captured at resolution (THR-636); fall back
      // to the re-rendered afterimage summary when no record exists (old saves,
      // legacy path, cap overflow) — never blank, never re-enriched-into-a-wrong-past.
      outcomeWord = stepOutcomeWord(outcome);
      const record = (activeAction.stepProseHistory as readonly StepProseRecord[] | undefined)?.find(
        (r) => r.index === index,
      );
      // THR-1543 (fight block §3c) — the reach the step actually tested, frozen at
      // resolution: a clash whose card moved it to Eye is an Eye step. Identical to
      // the authored reach on every ordinary step.
      reachLabel = reachLabelFor(record?.reach ?? resolvedStep.reach);
      replayNarrative = record?.narrativeProse || undefined;
      // THR-2052 — the frozen record holds the player's own play; when it has
      // none, the history entry may be the mortal's branch decision, which
      // replaced it and must not read as the god's play.
      const memory = activeAction.choiceHistory?.find((c) => c.stepIndex === index);
      choiceText = record?.choiceText ?? memory?.choiceText;
      choiceDecided = !record?.choiceText
        && memory?.interventionType === BRANCH_DECISION_INTERVENTION_TYPE;
      // What the god's cards did to a choice the mortal made themselves.
      if (memory?.cardSway) cardSwayLine = cardSwayLineFor(memory.cardSway, graph.getNode(activeAction.actorId)?.name || args.agentName);
      // THR-2180 — the odds word frozen at the roll; old saves carry none.
      oddsMissed = oddsMissedLine(record?.forecastTier, outcome);
      // THR-2187 — the played cards' lines, frozen at the roll.
      if (record?.cardLines && record.cardLines.length > 0) cardLines = [...record.cardLines];
      // The fate needle: the frozen roll, read with the band it landed on.
      if (record?.fate && outcome !== undefined) {
        fate = {
          ...record.fate,
          outcome,
          ...(record.cardSwing ? { cardSwing: record.cardSwing } : {}),
        };
      }
    }

    return {
      stepId: `step-${index}`,
      stepLabel,
      ...(stepTitle ? { stepTitle } : {}),
      status: isResolved ? 'resolved' as const : isCurrent ? 'current' as const : 'future' as const,
      afterimage,
      complication,
      ...(cast ? { cast } : {}),
      outcome,
      outcomeWord,
      reachLabel,
      replayNarrative,
      choiceText,
      ...(choiceDecided ? { choiceDecided } : {}),
      ...(oddsMissed ? { oddsMissedLine: oddsMissed } : {}),
      // A god's own cast at a price reads as won (`GOD_CAST_AT_COST_READS_WON`): no priced ending to name.
      ...(args.gameState?.ascendantId && activeAction.actorId === args.gameState.ascendantId ? { godsOwnCast: true } : {}),
      // Untouched and fused: it played out alone, and the next step says why.
      ...(isResolved && fusedSteps.has(index) && !choiceText && !cardLines ? { playedAloneLine: FATED_FUSE_PLAYED_ALONE_LINE } : {}),
      ...(cardLines ? { cardLines } : {}),
      ...(cardSwayLine ? { cardSwayLine } : {}),
      ...(fate ? { fate } : {}),
    };
  });
}

/** Map polarity to mark tone */
function polarityToTone(polarity: string): 'gain' | 'loss' | 'info' {
  if (polarity === 'gain') return 'gain';
  if (polarity === 'loss') return 'loss';
  return 'info';
}

/** Glyph for non-attachment change kinds */
const KIND_GLYPHS: Record<string, string> = {
  future_hook: '◇',
  reputation: '◈',
  reputation_tally: '◈',
  faction_reputation: '◈',
  growth: '↑',
  shell_state: '⬡',
};

/**
 * Resolve the authored aftermath variant from the template's aftermathConfig,
 * bypassing the engine-merged summary.changes which includes raw mechanical deltas.
 *
 * Delegates to the shared resolver in `types/unifiedAction` (THR-969) so this
 * surface and the engine's aftermath assembly cannot disagree about which variant
 * — or which outcome band — an encounter ended on.
 */
function resolveAuthoredAftermath(
  config: BranchAwareAftermathConfig,
  choiceHistory?: readonly EncounterChoiceMemory[],
  outcome?: UnifiedActionOutcome,
): AftermathVariant {
  return resolveAftermathVariant(config, choiceHistory, outcome);
}

/**
 * Structured identity of the game concepts a change declares (THR-1004).
 *
 * Deliberately never the English of `detail` — two sentences can state the same
 * fact in different words, and prose-matching would both miss those and collide
 * on unrelated changes that happen to share a phrase.
 */
function aftermathConceptKeys(change: EncounterAftermathChange): Set<string> {
  const keys = new Set<string>();
  for (const concept of change.concepts ?? []) {
    keys.add((concept.entityId ?? concept.tooltipId ?? concept.text).toLowerCase());
  }
  return keys;
}

/**
 * THR-1042 — an authored variant overrides the *prose*, it never erases the *facts*.
 *
 * The engine already assembles `summary.changes` as `[...engine-derived, ...authored]`
 * (`unifiedActionResolution.ts`), so a prize the reward pool actually rolled, a growth
 * shift, or a reputation move is on the summary the moment it happened. This surface
 * used to replace that whole set with the authored variant's changes alone, which
 * dropped every derived fact: the world changed and the ending did not say so.
 *
 * The merge keeps every fact and still lets the author lead:
 *   - authored changes first (the curated statement), derived facts beneath them;
 *   - identical ids collapse, so the engine's own merge is not double-counted — and a
 *     summary that never went through it (old save, non-engine path) still gains the
 *     authored half rather than losing it;
 *   - a derived change is suppressed only when an authored change *declares* the same
 *     concepts. Authored changes normally carry none, so this fires rarely and by
 *     design (NFP #4): stating a fact twice is recoverable, hiding it is the defect.
 */
function mergeAftermathChanges(
  summaryChanges: readonly EncounterAftermathChange[],
  authoredChanges: readonly EncounterAftermathChange[],
): readonly EncounterAftermathChange[] {
  const authoredIds = new Set(authoredChanges.map(change => change.id));
  const authoredConceptSets = authoredChanges
    .map(aftermathConceptKeys)
    .filter(keys => keys.size > 0);

  const derived = summaryChanges.filter(change => {
    // Already present as an authored entry — the engine merged it in for us.
    if (authoredIds.has(change.id)) return false;
    const keys = aftermathConceptKeys(change);
    // Nothing structured to match on: keep it. Never fall back to prose-matching.
    if (keys.size === 0) return true;
    return !authoredConceptSets.some(authored =>
      Array.from(keys).every(key => authored.has(key)),
    );
  });

  return [...authoredChanges, ...derived];
}

function buildAftermath(
  args: BuildUnifiedEncounterStageModelArgs,
  ctx: NarrativeContext,
): EncounterStageModel['aftermath'] {
  const { activeAction, template, graph, realmProjection } = args;
  const summary = activeAction.aftermathSummary;
  if (!summary) return undefined;
  const aloneLine = aloneLineFor(args);

  // When the template has an aftermathConfig, the authored variant supplies the
  // curated prose — but the engine-derived changes stay (THR-1042). See
  // `mergeAftermathChanges` for why suppressing them was the defect.
  const authoredVariant = template.aftermathConfig
    ? resolveAuthoredAftermath(
        template.aftermathConfig,
        activeAction.choiceHistory,
        activeAction.outcome,
      )
    : undefined;
  const mergedChanges = authoredVariant
    ? mergeAftermathChanges(summary.changes, authoredVariant.changes)
    : summary.changes;
  // A mortal's end is the scene's headline and a paragraph of its own, not a row in the ledger.
  const endingRow = STORY_ENDING_IS_THE_HEADLINE
    ? mergedChanges.find(change => change.id === STORY_ENDING_ROW_ID) as (typeof mergedChanges[number] & { storyEnding?: StoryEndingKind }) | undefined
    : undefined;
  // The dead learn nothing: a gain row ("lost, and still learned a little") is dropped with it.
  const endedInDeath = endingRow?.storyEnding === 'death';
  const displayChanges = endingRow
    ? mergedChanges.filter(change => change !== endingRow && !(endedInDeath && change.direction === 'gain'))
    : mergedChanges;
  // THR-1964 — the resolver stores the authored overview behind its cause line
  // ("Kael won …, at a price. The work on Gold nearly broke …"). Prefer that
  // stored line whenever it carries this variant's overview, so the cause line
  // reaches the screen; a variant the stored summary does not carry still wins.
  const rawOverview = authoredVariant?.overview && !summary.overview.endsWith(authoredVariant.overview)
    ? authoredVariant.overview
    : summary.overview;
  const displayOverview = enrichProse(rawOverview, ctx);
  // The result apart from the story: only when the stored cause line really opens
  // this overview and a story follows it. Otherwise the overview shows whole.
  const causeLine = summary.causeLine;
  const opensWithCause = Boolean(causeLine) && (rawOverview === causeLine || rawOverview.startsWith(`${causeLine} `));
  const storyAfterCause = causeLine && opensWithCause ? rawOverview.slice(causeLine.length).trim() : '';
  const verdict = endingRow
    ? { word: STORY_ENDING_VERDICTS[endingRow.storyEnding ?? 'death'] ?? STORY_ENDING_VERDICTS.death, tone: 'loss' as const }
    : outcomeVerdict(summary.outcome);
  // An ending with no written story tells its last step instead: what the mortal
  // did there is the only account of how it ended, and it used to sit behind
  // "re-read the steps" (agent play round 1: "the ending read like a spreadsheet").
  const lastStep = ((activeAction.stepProseHistory ?? []) as readonly import('../../../types/stepProseRecord').StepProseRecord[]).at(-1);
  const lastStepStory = (lastStep?.afterimageProse || lastStep?.narrativeProse || '').trim();
  const resultSplit = causeLine && opensWithCause
    ? {
        resultLine: enrichProse(causeLine, ctx),
        overviewStory: storyAfterCause ? enrichProse(storyAfterCause, ctx) : lastStepStory,
      }
    : undefined;

  // Build actor name → support binding lookup from support bundle
  const bindings = activeAction.supportBindings ?? [];
  const actorNameToBinding = new Map<string, EncounterSupportBinding>();
  const actorNameToSpec = new Map<string, EncounterSupportActorSpec>();
  if (template.supportBundle) {
    for (const spec of template.supportBundle) {
      if (spec.kind !== 'actor') continue;
      const actorSpec = spec as EncounterSupportActorSpec;
      const binding = bindings.find(b => b.key === spec.key);
      if (!binding) continue;
      const node = graph.getNode(binding.nodeId);
      const name = node?.name ?? actorSpec.spawnName ?? spec.key;
      actorNameToBinding.set(name, binding);
      actorNameToBinding.set(name.toLowerCase(), binding);
      actorNameToSpec.set(name, actorSpec);
      actorNameToSpec.set(name.toLowerCase(), actorSpec);
      if (actorSpec.spawnName && actorSpec.spawnName !== name) {
        actorNameToBinding.set(actorSpec.spawnName, binding);
        actorNameToBinding.set(actorSpec.spawnName.toLowerCase(), binding);
        actorNameToSpec.set(actorSpec.spawnName, actorSpec);
        actorNameToSpec.set(actorSpec.spawnName.toLowerCase(), actorSpec);
      }
    }
  }

  // Group authored changes into actor moments and highlights
  const actorMoments = new Map<string, EncounterStageAftermathActorModel>();
  const highlights: EncounterStageAftermathHighlightModel[] = [];

  for (const change of displayChanges) {
    const enrichedDetail = enrichProse(change.detail, ctx);
    // Check if this change's title matches an actor name
    const binding = actorNameToBinding.get(change.title) ?? actorNameToBinding.get(change.title.toLowerCase());

    if (binding && change.kind === 'reputation') {
      // Actor-centered change — group under actor moment
      const key = binding.nodeId;
      if (!actorMoments.has(key)) {
        const node = graph.getNode(binding.nodeId);
        const archetypeId = node?.properties?.narrativeArchetype as string | undefined;
        actorMoments.set(key, {
          id: key,
          actorName: change.title,
          portraitUrl: getPortraitUrl(archetypeId),
          summaryLines: [],
          marks: [],
        });
      }
      const moment = actorMoments.get(key)!;
      moment.summaryLines.push(enrichedDetail);

      // Add a mark with icon glyph
      moment.marks!.push({
        id: change.id,
        label: change.polarity === 'gain' ? 'Favorable' : change.polarity === 'loss' ? 'Damaged' : 'Changed',
        iconGlyph: KIND_GLYPHS[change.kind] ?? '◈',
        tone: polarityToTone(change.polarity),
      });
    } else if (change.kind === 'future_hook') {
      // Future hook — highlight
      highlights.push({
        id: change.id,
        title: change.title,
        detail: enrichedDetail,
        tone: change.polarity === 'gain' ? 'gain' : change.polarity === 'loss' ? 'loss' : 'info',
      });
    } else if (change.kind === 'item' || change.kind === 'reputation_tally') {
      // Trait/condition — try to find actor, add as mark
      // Fall through to highlight if no actor match
      highlights.push({
        id: change.id,
        title: change.title,
        detail: enrichedDetail,
        tone: change.polarity === 'gain' ? 'gain' : change.polarity === 'loss' ? 'loss' : 'mixed',
      });
    } else {
      // Other changes — highlight
      highlights.push({
        id: change.id,
        title: change.title,
        detail: enrichedDetail,
        tone: change.polarity === 'gain' ? 'gain' : change.polarity === 'loss' ? 'loss' : 'info',
      });
    }
  }

  const displayReactions = authoredVariant?.reactions ?? summary.reactions;

  // Hoisted above the reaction mapper (THR-1084): the reactions need the same
  // link entries the consequence chips use, and they are built from the support
  // bundle, so nothing below this point depends on the old ordering.
  const { linkEntries: aftermathLinkEntries } = collectSupportBundleEntities(
    graph,
    template.supportBundle ?? [],
    bindings,
    activeAction.targetId,
  );

  // THR-1050 — reaction prose runs through the same enricher as the overview and
  // the change details above. Authored labels and intents carry `{cast:*}` tokens,
  // and passing them through raw put the token itself on screen (Law 14).
  //
  // THR-1084 — and through the same *linker*, so an entity the change-detail line
  // above renders as a link is a link here too. Before this, one modal named the
  // same person twice: gold and clickable in the SEED line, flat text in the
  // reaction directly beneath it (Laws 1, 21). `label`/`intent` keep the plain
  // enriched string; the segments ride alongside (NFP #6), so the Gate Duty
  // adapter and the debug-bridge reaction listing are untouched.
  const reactions: EncounterStageAftermathReactionModel[] | undefined = displayReactions?.map(
    (reaction) => {
      const label = enrichProse(reaction.label, ctx);
      const intent = reaction.intent != null ? enrichProse(reaction.intent, ctx) : undefined;
      return {
        id: reaction.id,
        label,
        intent,
        labelSegments: autoLinkNarrative(`reaction-${reaction.id}-label`, label, aftermathLinkEntries),
        intentSegments:
          intent != null
            ? autoLinkNarrative(`reaction-${reaction.id}-intent`, intent, aftermathLinkEntries)
            : undefined,
      };
    },
  );

  const actorMomentArray = Array.from(actorMoments.values());

  // THR-971 — the mockup's consequence chips. Built from the same authored
  // change set the highlights above use, plus the seeds the ending actually
  // plants (reachable only through the reaction effects). The stage renders
  // these instead of highlights/changes; both are kept on the model so a
  // consumer that has not adopted chips still gets the old shape.
  //
  // THR-1553 — a fight's chips come from its `fightState`, the one record the
  // fight's writers leave on the action (Law 56). Appended to the chip input
  // only: the highlights above stay the authored/derived set they always were.
  //
  // THR-1670 — a step cast's chips come from `stepCasts[i].writes`, the one record
  // the cast resolver leaves on the action, merged the same way.
  const chipWorld = buildFightChipWorld(graph);
  const consequences = buildAftermathConsequences({
    // THR-2147 — and a played card's writes from `nudgeWrites`, the same way.
    changes: mergeFightChanges(
      mergeFightChanges(
        mergeFightChanges(
          displayChanges,
          buildFightChanges(activeAction.fightState, activeAction.actorId, chipWorld),
        ),
        buildCastChanges(activeAction.stepCasts, chipWorld),
      ),
      buildNudgeWriteChanges(activeAction.nudgeWrites, chipWorld),
    ),
    reactions: displayReactions,
    enrich: (text) => enrichProse(text, ctx),
    link: (id, text) => autoLinkNarrative(id, text, aftermathLinkEntries),
    // THR-1004 / THR-1164 — the image half and the anchor half of the UI Law,
    // both graph-holding, both shared with the gate-duty adapter since THR-1498
    // (`chipCollaborators.ts` carries the reasoning that used to sit inline here).
    resolveIcon: buildChipIconResolver(graph),
    resolveAnchor: buildChipAnchorResolver(graph, activeAction, realmProjection),
    // THR-1479 — the appointment chip's place, through the same anchor lookup.
    placeNameFor: (ref) => {
      const id = buildChipAnchorResolver(graph, activeAction, realmProjection)(ref);
      return id ? graph.getNode(id)?.name ?? undefined : undefined;
    },
    // THR-1685 — a noun's `{target}` reads its own anchor when that is a person.
    anchorNameFor: buildChipAnchorNameResolver(graph),
  });

  return {
    title: 'Aftermath',
    overview: displayOverview,
    ...(resultSplit ?? {}),
    ...(verdict ? { verdict } : {}),
    ...(endingRow ? { storyEnding: { line: endingRow.detail, kept: STORY_ENDING_KEPT_LINE } } : {}),
    ...(aloneLine ? { aloneLine } : {}),
    // Use actorMoments + highlights instead of raw changes — suppresses mechanical deltas
    actorMoments: actorMomentArray.length > 0 ? actorMomentArray : undefined,
    highlights: highlights.length > 0 ? highlights : undefined,
    consequences: consequences.length > 0 ? consequences : undefined,
    // Agent players, 2026-12-28: "The herbs are in {actor}'s pouch". The prompt was the one
    // aftermath line that skipped the enricher.
    reactionPrompt: enrichOptional(authoredVariant?.reactionPrompt ?? summary.reactionPrompt, ctx),
    reactions: reactions && reactions.length > 0 ? reactions : undefined,
  };
}

function enrichOptional(text: string | undefined, ctx: Parameters<typeof enrichProse>[1]): string | undefined {
  return text ? enrichProse(text, ctx) : text;
}

/** The At stake line's direction marks, the aftermath's own triangles. */
export const FALLOUT_UP = '▲';
export const FALLOUT_DOWN = '▼';

/** Exported for THR-2257's agreement test: the "At Stake" line against the applied total. */
export function buildFalloutPreview(
  args: BuildUnifiedEncounterStageModelArgs,
): EncounterStageFalloutModel[] {
  const { template, activeAction } = args;
  const currentStep = getCurrentStep(template, activeAction);
  const fallout: EncounterStageFalloutModel[] = [];

  // Extract hints from success/failure metadata.
  // 2026-12-16 — one line per stat, the direction as a mark: two boxed sentences
  // ("Reputation may increase on success", "Reputation may decrease on failure")
  // said "Reputation may" twice for one fact.
  const arrow = (delta: number): string => (delta > 0 ? FALLOUT_UP : FALLOUT_DOWN);
  // 2026-12-17 — the words went to the hover: on screen, the stat and a mark per
  // ending, the win's first ("Reputation ▲ ▼").
  const marks: string[] = [];
  const words: string[] = [];
  const winDelta = currentStep.successMetadata?.reputationDelta;
  if (winDelta) {
    marks.push(arrow(winDelta));
    words.push(`${winDelta > 0 ? 'rises' : 'falls'} if this step succeeds`);
  }
  const lossDelta = currentStep.failureMetadata?.reputationDelta;
  if (lossDelta) {
    marks.push(arrow(lossDelta));
    words.push(`${lossDelta > 0 ? 'rises' : 'falls'} if it fails`);
  }
  if (marks.length > 0) {
    fallout.push({
      kind: 'reputation',
      label: `Reputation ${marks.join(' ')}`,
      hover: `Their reputation ${words.join(', and ')}.`,
    });
  }

  // 2026-12-26 — the other thing a loss can take: the mortal's story itself. Shown only
  // when the roll's own chance is above zero (agent players, round 7: a lost scene put
  // Thorne one loss from death and "At stake" had listed only Reputation).
  const storyChip = storyAtStake(args);
  if (storyChip) fallout.push(storyChip);

  return fallout;
}

/**
 * Whether a chapter the First's path pulls opens with "Fits the reader of secrets." as
 * its first paragraph. Off since 2026-12-26: a system's label in the story's own voice.
 * God's Will still shows the line on its options, where it is a reason to pick one.
 */
export const FIRST_PATH_FIT_LINE_IN_STORY = false;

/**
 * The story chip: the mortal's quintessence meter and the chance as a number, the sentence
 * in its hover. No word on screen: "story" also names the chapter being played.
 */
export const STORY_AT_STAKE_LABEL = '{percent}%';
export const STORY_AT_STAKE_HOVER =
  'If this story is lost, there is about a {percent}% chance it is {actor}\'s last. Lost stories wear a mortal down; won ones mend. A disaster takes more.';

function storyAtStake(args: BuildUnifiedEncounterStageModelArgs): EncounterStageFalloutModel | null {
  try {
    const { gameState, activeAction, template } = args;
    if (!gameState || activeAction.resolved) return null;
    if (!CHORES_WEAR_MORTALS && isRoutineTemplate(template.id)) return null;
    const risk = storyRiskOf(gameState, activeAction.actorId);
    if (!risk || !(risk.nextLossChance > 0)) return null;
    const percent = String(chancePercent(risk.nextLossChance));
    const actor = gameState.graph.getNode(activeAction.actorId)?.name ?? 'this mortal';
    return {
      kind: 'story',
      label: STORY_AT_STAKE_LABEL.replace('{percent}', percent),
      quintessenceRatio: risk.ratio,
      hover: STORY_AT_STAKE_HOVER.replace('{percent}', percent).replace('{actor}', actor),
    };
  } catch {
    return null;
  }
}

// ─── Main Builder ─────────────────────────────────────────────────

export function buildUnifiedEncounterStageModel(
  args: BuildUnifiedEncounterStageModelArgs,
): EncounterStageModel {
  const { graph, activeAction } = args;

  // Build enrichment context once — shared by all section builders
  const ctx = gatherNarrativeContext(
    graph,
    activeAction.actorId,
    undefined,
    undefined,
    args.doomIdentityMatrix,
    args.gameState,
    args.tick,
    {
      targetId: activeAction.targetId, // THR-694 — name the scene's other party in prose
      // THR-696 — name the scene's cast. The bundle supplies the declared keys, the
      // action's bindings supply who each key actually resolved to.
      supportBundle: args.template.supportBundle,
      supportBindings: activeAction.supportBindings,
      // THR-932 — the attended stage never threaded these, so every `{frag:*}` token
      // in step prose stripped to an empty string here while the same template
      // rendered correctly on the resolution path (`unifiedActionResolution.ts`).
      // That is the second half of the missing-opening bug: compiling the envelope is
      // not enough if the surface that shows it cannot resolve the token.
      contextFragments: args.template.contextFragments,
      contextFragmentTemplateId: args.template.id,
      bindsFaction: args.template.bindsFaction,
      requiredTargetTraits: args.template.requiredTargetTraits,
      templateReach: openingColorationReach(args.template), // THR-1635 — the {frag:place_fact} line
    },
  );

  // Show illustration at step 0 only (opening scene), not during aftermath
  const isAftermath = activeAction.resolved;
  const isOpeningStep = activeAction.currentStep === 0;
  // THR-1800 — a known-missing placeholder renders no panel and no caption.
  const illustrationSrc = renderableIllustrationUrl(args.template.illustrationUrl);
  const illustration = !isAftermath && isOpeningStep && illustrationSrc
    ? {
        src: illustrationSrc,
        alt: illustrationAltText(args.template),
        caption: 'Some encounters arrive with a remembered image already clinging to them.',
      }
    : undefined;

  // THR-775 — the nudge phase is present when the *current* step carries an
  // authored hand. (THR-2161 retired the `authoredChoices` screen this used to
  // fall back to.) Never built during aftermath: the hand is a pre-roll surface,
  // and offering it after the roll would be a lie.
  //
  // THR-1121 — it is *also* built, with an empty hand, when the step has no
  // authored choices either. Before this, such a step fell through to the generic
  // supportive/coercive/withdrawn stance triple priced in `probabilityBoost`; that
  // producer is retired, so `choices` is now empty for every unauthored step and
  // the branch below would have rendered a screen with no move on it at all.
  // Fate-alone is the replacement: the stage still frames the moment (motive,
  // test, cast) and offers `Stay silent, let fate answer`. Note the check reads the built
  // `choices`, never re-derives the condition here, so the two cannot drift.
  const choices = buildChoices(args, ctx);
  const nudgePhase = isAftermath
    ? undefined
    : buildNudgePhaseModel({
        allowEmptyHand: choices.length === 0,
        template: args.template,
        activeAction,
        step: getCurrentStep(args.template, activeAction),
        graph,
        gameState: args.gameState,
        // THR-923 — hand the nudge adapter the context this builder already
        // gathered, so card fiction and factor lines resolve their placeholders
        // against the same actor/target/cast the header above them does, at no
        // extra traversal cost.
        narrativeContext: ctx,
        runtime: args.runtime,
      });

  // THR-1551 — the opponent header, on a live fight step only. Fail-soft: a throw
  // omits the block rather than the stage.
  let opponentHeader: ReturnType<typeof buildOpponentHeaderModel> = null;
  if (!isAftermath && args.gameState) {
    try {
      opponentHeader = buildOpponentHeaderModel(args.gameState, activeAction, args.template);
    } catch {
      opponentHeader = null;
    }
  }

  return {
    header: buildHeader(args, ctx),
    illustration,
    scene: buildScene(args, ctx),
    narrative: buildNarrative(args, ctx),
    cast: buildCast(args),
    factions: [],
    signals: [],
    choices,
    falloutPreview: buildFalloutPreview(args),
    history: buildHistory(args, ctx),
    aftermath: buildAftermath(args, ctx),
    nudgePhase,
    ...(opponentHeader ? { opponentHeader } : {}),
  };
}
