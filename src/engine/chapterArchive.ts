/**
 * Chapter Archive (THR-603).
 *
 * Distills each resolving encounter `UnifiedAction` into a compact, self-contained
 * `ChapterRecord` and appends it to `gameState.chapterArchive`, so a resolved
 * encounter stays fully readable in the Chapter Ledger for the whole run — long
 * after the heavyweight `UnifiedAction` is pruned (`RESOLVED_ACTION_RETENTION_TICKS`).
 *
 * Prose is snapshotted here exactly as the player read it (post-`enrichProse()`),
 * mirroring the live encounter stage adapter (`buildUnifiedEncounterStageModel`), so
 * the ledger never re-enriches on render.
 *
 * ─── Constants ───────────────────────────────────────────────────
 * | CHAPTER_ARCHIVE_CAP        | 2000 | Max records per run before eviction |
 * | CHAPTER_ARCHIVE_EVICT_BATCH| 100  | Records dropped per overflow pass   |
 * | CHAPTER_LEDGER_PAGE_SIZE   | 40   | Ledger rows per page (UI-consumed)  |
 *
 * ─── PRNG ────────────────────────────────────────────────────────
 * None — deterministic bookkeeping. Prose enrichment reuses the same deterministic
 * paths the UI uses.
 *
 * ─── Fail-soft ───────────────────────────────────────────────────
 * The whole build is wrapped; any failure yields a best-effort record with
 * placeholder prose rather than throwing. Resolution is never blocked.
 */

import { isWorkClimaxTemplate } from './undertakingClimax';
import { isEnemyReturnTemplate } from './enemyReturns';
import { openingColorationReach } from './openingColoration';
import type { WorldGraph } from './graph';
import { isRoutineTemplate } from './attentionCadence';
import type { StepProseRecord } from '../types/stepProseRecord';
import type { GameState } from '../types/gameState';
import type { SimulationRuntime } from './simulationRuntime';
import type {
  ChapterRecord,
  ChapterStepRecord,
  ChapterParticipant,
} from '../types/chapterRecord';
import {
  afterimageForOutcome,
  isActionStepBranch,
  type EncounterAftermathSummary,
  type UnifiedAction,
  type UnifiedActionTemplate,
} from '../types/unifiedAction';
import { getUnifiedTemplateById, isEncounterShapedTemplate, UNIFIED_ACTION_TEMPLATES } from '../data/unified-action-templates';
import { getAnyEncounterById } from '../data/encounter-content';
import { FIRST_THREAD_TEMPLATES } from '../data/first-thread-stories';
import { isBranchingTemplate, isFactoryEncounterTemplate } from './kpi/gameplayKpi';
import { enrichProse, gatherNarrativeContext, resolveEncounterTitle } from './proseEnrichment';
import { actionGodPaid, resolveStepDefinition } from './unifiedActionLifecycle';
import { stepOutcomeToOutcomeBand } from '../data/outcome-band-content';
import { emitTrace } from './traceBuffer';
import { rememberedStakesLine } from './encounters/stakesLine';
import type { ChapterArchivedTrace } from '../types/trace';

// ─── Constants (NFP #1) ───────────────────────────────────────────

/** Max archived chapter records per run; eviction begins above this. */
export const CHAPTER_ARCHIVE_CAP = 2000;
/** Records evicted per overflow pass (oldest non-threaded first, then oldest). */
export const CHAPTER_ARCHIVE_EVICT_BATCH = 100;
/** Ledger rows per page (consumed by the Chapter Ledger UI). */
export const CHAPTER_LEDGER_PAGE_SIZE = 40; // THR-1820: one page overfills the L index column's cap at both screens

const FADED_STEP_PROSE = 'The record of this step has faded.';
const DEPARTED_MORTAL = 'a departed mortal';

// ─── Encounter-category predicate ─────────────────────────────────

/**
 * True when a resolved action is an *encounter* worth archiving as a chapter
 * (vs. a raw divine action). Encounters come from the encounter libraries, all
 * branching quest templates are encounters, and so is every factory-compiled
 * encounter, linear or not (THR-1676). Divine actions are none of these.
 */
/**
 * Every scene in the registry that a mortal walks into (faction quests, town scenes,
 * sequels, rival strikes, anomalies). Agent players, 2026-12-28: a won faction quest
 * showed "Legend 1/15" and the count stayed at 0, because 242 of 722 story templates
 * were scenes on screen and verbs to this predicate. `false` restores the old reading.
 */
export const REGISTRY_SCENES_ARE_CHAPTERS = true;

// Derived once from the static registry, the same for every session, so module scope is safe.
let registrySceneIds: Set<string> | undefined;
function isRegistryScene(templateId: string): boolean {
  if (!REGISTRY_SCENES_ARE_CHAPTERS) return false;
  registrySceneIds ??= new Set(UNIFIED_ACTION_TEMPLATES.filter(isEncounterShapedTemplate).map(t => t.id));
  return registrySceneIds.has(templateId);
}

export function isEncounterAction(templateId: string): boolean {
  return isRegistryScene(templateId)
    || getAnyEncounterById(templateId) !== undefined
    // The First's own thread lives in the registry only; its scenes are chapters too,
    // and the ending retells them from the archive.
    || FIRST_THREAD_TEMPLATES.has(templateId)
    // A big work's deciding hour is a chapter too (`undertakingClimax.ts`).
    || isWorkClimaxTemplate(templateId)
    // An old enemy's return is a chapter too (`enemyReturns.ts`).
    || isEnemyReturnTemplate(templateId)
    || isBranchingTemplate(templateId)
    || isFactoryEncounterTemplate(templateId);
}

/**
 * Is this ledger row daily life (THR-1715)? Reads the record's own flag, and
 * falls back to the template for records archived before the flag existed.
 */
export function isRoutineChapter(rec: Pick<ChapterRecord, 'routine' | 'templateId'>): boolean {
  return rec.routine === true || isRoutineTemplate(rec.templateId);
}

/** Display name for an encounter template id — falls back to the id when unknown. */
export function getChapterTemplateName(templateId: string): string {
  return resolveTemplate(templateId)?.name ?? templateId;
}

// ─── Prose helpers (mirror buildUnifiedEncounterStageModel) ───────

// THR-1041: `afterimageForOutcome` moved to `types/unifiedAction` and is now
// shared with the encounter stage model builder — the ledger and Scene So Far
// resolve the same band from the same function instead of drifting apart.

function resolveTemplate(templateId: string): UnifiedActionTemplate | undefined {
  return getUnifiedTemplateById(templateId) ?? getAnyEncounterById(templateId);
}

function nodeName(graph: WorldGraph, id: string | undefined, fallback: string): string {
  if (!id) return fallback;
  return graph.getNode(id)?.name ?? fallback;
}

function isActorThreaded(graph: WorldGraph, actorId: string, ascendantId: string | undefined): boolean {
  if (!ascendantId) return false;
  try {
    return graph.getIncomingEdges(actorId, 'thread').some(e => e.source === ascendantId);
  } catch {
    return false;
  }
}

// ─── Record builder ───────────────────────────────────────────────

/**
 * Build a `ChapterRecord` from an encounter action — resolved (for the archive) or
 * active (for the ledger's live rows). Returns `null` if the action is not an
 * encounter. Never throws — degrades to placeholder prose.
 *
 * @param action  An encounter `UnifiedAction`. When resolved, `completedAtTick` is stamped.
 * @param state   Current game state (live graph + tick).
 * @param runtime Optional runtime — passed to `enrichProse` for outcome-band dedup fidelity.
 */
export function buildChapterRecord(
  action: UnifiedAction,
  state: GameState,
  runtime?: SimulationRuntime,
): ChapterRecord | null {
  if (!isEncounterAction(action.templateId)) return null;

  const graph = state.graph;
  const template = resolveTemplate(action.templateId);
  const actorName = nodeName(graph, action.actorId, DEPARTED_MORTAL);
  const targetName = nodeName(graph, action.targetId, 'a distant place');
  const resolvedTick = action.completedAtTick ?? state.tick;

  const participants: ChapterParticipant[] = (action.supportBindings ?? []).map(b => ({
    id: b.nodeId,
    name: nodeName(graph, b.nodeId, b.key),
    kind: b.kind,
  }));

  // Base record — populated even if template/prose is unavailable (fail-soft).
  const base = {
    actionId: action.actionId,
    templateId: action.templateId,
    templateName: template?.name ?? action.templateId,
    ...(template?.routine === true ? { routine: true } : {}),
    actorId: action.actorId,
    actorName,
    targetId: action.targetId,
    targetName,
    scale: action.scale,
    startTick: action.startTick,
    resolvedTick,
    resolved: action.resolved,
    outcome: action.outcome,
    threaded: isActorThreaded(graph, action.actorId, state.ascendantId),
    // THR-2068 — the god compelled this chapter; the archive raises its done line.
    ...(action.compelledByGod ? { compelled: true as const } : {}),
    // THR-2227 — the god committed a card on some step (the Apotheosis's earned slots).
    ...(actionGodPaid(action) ? { godPaid: true as const } : {}),
    participants,
    eventNodeId: action.eventNodeId,
    aftermathProse: action.aftermathSummary?.overview,
    aftermathSummary: action.aftermathSummary,
  } satisfies Omit<ChapterRecord, 'openingProse' | 'steps'>;

  if (!template) {
    return { ...base, openingProse: FADED_STEP_PROSE, steps: [] };
  }

  try {
    const ctx = gatherNarrativeContext(
      graph,
      action.actorId,
      undefined,
      undefined,
      undefined,
      state,
      state.tick,
      {
        // THR-1779 — the scene's other party and its cast, threaded exactly as the
        // live stage threads them (`buildUnifiedEncounterStageModel`). Without the
        // bundle and bindings `ctx.cast` was undefined and every `{cast:*}` slot
        // stripped to empty, which is how "His only kin, , claims" reached the ledger.
        targetId: action.targetId,
        supportBundle: template.supportBundle,
        supportBindings: action.supportBindings,
        // THR-1635 — the chapter snapshots step prose "as the player read it", so it
        // threads what the live renderers thread: the template's fragment tables (the
        // `{frag:*}` slots, including the opening envelope) and its reach (the
        // `{frag:place_fact}` coloration line). Without them every slot stripped here.
        contextFragments: template.contextFragments,
        contextFragmentTemplateId: template.id,
        bindsFaction: template.bindsFaction,
        requiredTargetTraits: template.requiredTargetTraits,
        templateReach: openingColorationReach(template),
      },
    );

    const openingProse = enrichProse(template.narrativeTemplates?.initiation ?? '', ctx);

    // Snapshot each step the encounter reached, as the player saw it. Resolved chapters
    // include every resolved step; an active chapter also includes its in-progress step.
    const reachedCount = action.resolved
      ? action.stepOutcomes.length
      : Math.min(action.currentStep + 1, template.steps.length);
    const steps: ChapterStepRecord[] = [];
    for (let index = 0; index < Math.max(reachedCount, 0); index++) {
      steps.push(buildStepRecord(template, action, index, ctx, runtime));
    }

    // THR-1727 — the ledger, the thread row and the badge name the chapter by this
    // line. Built from the stamped stakes context, so it shares the opening line's lead.
    const rawStakesLine = rememberedStakesLine(action, template, graph, actorName);
    const stakesLine = rawStakesLine ? enrichProse(rawStakesLine, ctx) : undefined;

    // THR-1779 — the aftermath overview and change lines are stored as authored, so
    // they carried literal `{location}` / `{actor}` / `{cast:*}` tokens into the
    // ledger. Enrich them here, with the chapter's own context, as the live
    // aftermath does (`buildUnifiedEncounterStageModel`), so the ledger never
    // re-enriches on render.
    const aftermath = enrichAftermath(action.aftermathSummary, ctx);

    return {
      ...base,
      ...(aftermath
        ? { aftermathProse: aftermath.overview, aftermathSummary: aftermath }
        : {}),
      ...(stakesLine ? { stakesLine } : {}),
      // THR-2096 — the chapter keeps the name the veil showed ("The Merchant Consortium's Bounty").
      templateName: resolveEncounterTitle(template, ctx),
      openingProse,
      steps,
    };
  } catch {
    // Fail-soft: a malformed template/context must not block resolution or lose the chapter.
    return { ...base, openingProse: FADED_STEP_PROSE, steps: [] };
  }
}

/**
 * THR-1779 — the aftermath summary as the player read it: overview, and every
 * change's title and detail, run through `enrichProse`. Returns `undefined` for
 * an action with no summary. Fail-soft per field: a line that fails to enrich
 * keeps its authored text rather than losing the chapter.
 */
function enrichAftermath(
  summary: EncounterAftermathSummary | undefined,
  ctx: ReturnType<typeof gatherNarrativeContext>,
): EncounterAftermathSummary | undefined {
  if (!summary) return undefined;
  const enrich = (text: string): string => {
    try {
      return enrichProse(text, ctx);
    } catch {
      return text;
    }
  };
  return {
    ...summary,
    overview: enrich(summary.overview),
    changes: summary.changes.map(change => ({
      ...change,
      title: enrich(change.title),
      detail: enrich(change.detail),
    })),
  };
}

function buildStepRecord(
  template: UnifiedActionTemplate,
  action: UnifiedAction,
  index: number,
  ctx: ReturnType<typeof gatherNarrativeContext>,
  runtime?: SimulationRuntime,
): ChapterStepRecord {
  const outcome = action.stepOutcomes[index];
  let label = `Step ${index + 1}`;
  let narrativeProse = FADED_STEP_PROSE;
  let afterimageProse: string | undefined;

  try {
    const resolved = resolveStepDefinition(template, index, action.choiceHistory, action.climaxFit);
    // THR-1543 (fight block §3c) — label a step by the reach it actually tested,
    // frozen on its prose record at resolution (a clash the card moved to Eye is
    // an Eye step); the authored reach otherwise, identical on ordinary steps.
    const testedReach = (action.stepProseHistory as readonly StepProseRecord[] | undefined)
      ?.find((r) => r.index === index)?.reach ?? resolved.reach;
    label = resolved.narrativeTemplate ? `Step ${index + 1}: ${testedReach}` : `Step ${index + 1}`;
    narrativeProse = enrichProse(resolved.narrativeTemplate ?? '', ctx) || FADED_STEP_PROSE;

    if (outcome) {
      const rawAfterimage = afterimageForOutcome(resolved, outcome);
      if (rawAfterimage) {
        const stepCtx = { ...ctx, outcomeBand: stepOutcomeToOutcomeBand(outcome) };
        afterimageProse = enrichProse(rawAfterimage, stepCtx, { runtime });
      }
    }
  } catch {
    // Placeholder already set; a single malformed step never sinks the whole chapter.
  }

  const rawStep = template.steps[index];
  if (rawStep && isActionStepBranch(rawStep) && label === `Step ${index + 1}`) {
    label = `Step ${index + 1} (branching)`;
  }

  const complicationProse = action.stepComplications?.[index]?.prose;
  // THR-1670 — the cast line and the backlash line, as the roll froze them.
  const castRecord = action.stepCasts?.[index];
  const castProse = castRecord?.decision === 'cast' && castRecord.prose
    ? [castRecord.prose, castRecord.backlashProse].filter(Boolean).join(' ')
    : undefined;
  const choiceText = action.choiceHistory?.find(c => c.stepIndex === index)?.choiceText;
  // THR-2187 — the played cards' lines, as the roll froze them (never re-enriched).
  const cardLines = (action.stepProseHistory as readonly StepProseRecord[] | undefined)
    ?.find((r) => r.index === index)?.cardLines;

  return {
    index,
    label,
    narrativeProse,
    afterimageProse,
    outcome,
    complicationProse,
    ...(castProse ? { castProse } : {}),
    ...(cardLines && cardLines.length > 0 ? { cardLines: [...cardLines] } : {}),
    choiceText,
  };
}

// ─── Append + eviction ────────────────────────────────────────────

/**
 * Append new chapter records to the archive, evicting the oldest non-threaded
 * records first (then oldest overall) when the cap is exceeded. Pure — returns a
 * new array; never mutates its input.
 */
export function appendChapters(
  archive: readonly ChapterRecord[],
  newRecords: readonly ChapterRecord[],
  cap: number = CHAPTER_ARCHIVE_CAP,
  batch: number = CHAPTER_ARCHIVE_EVICT_BATCH,
): readonly ChapterRecord[] {
  const combined = [...archive, ...newRecords];
  if (combined.length <= cap) return combined;

  // Over cap: evict a batch (or the overflow, whichever is larger) to reduce churn.
  const overflow = combined.length - cap;
  const toEvict = Math.min(Math.max(overflow, batch), combined.length);

  // Prefer evicting oldest non-threaded chapters; keep player-invested (threaded) ones.
  const evictOrder = [...combined].sort((a, b) => {
    const at = a.threaded ? 1 : 0;
    const bt = b.threaded ? 1 : 0;
    if (at !== bt) return at - bt; // non-threaded (0) evicted first
    return a.resolvedTick - b.resolvedTick; // older first
  });
  const evictIds = new Set(evictOrder.slice(0, toEvict).map(r => r.actionId));

  return combined.filter(r => !evictIds.has(r.actionId));
}

// ─── Tracing (NFP #2) ─────────────────────────────────────────────

/** Emit an `encounter.chapter_archived` trace. No-op when tracing is disabled. */
export function emitChapterArchivedTrace(
  record: ChapterRecord,
  tick: number,
  archiveSize: number,
): void {
  // Typed local (not an inline object literal) so the union assignment does not
  // trip excess-property checks — the codebase's emitTrace(...) idiom for
  // category-discriminated traces carrying an agentId.
  const trace: Omit<ChapterArchivedTrace, 'id' | 'timestamp'> = {
    category: 'encounter.chapter_archived',
    tick,
    agentId: record.actorId,
    actionId: record.actionId,
    templateId: record.templateId,
    outcome: record.outcome ?? 'unknown',
    threaded: record.threaded,
    archiveSize,
    summary: `chapter archived: ${record.templateName} (${record.outcome ?? 'unknown'}) → archive ${archiveSize}`,
  };
  emitTrace(trace);
}
