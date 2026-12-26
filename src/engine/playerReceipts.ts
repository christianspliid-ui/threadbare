/**
 * Phase: player_receipts — Divine Receipt (THR-727).
 *
 * The player's action card is the core verb, and until now it had no consequence
 * surface: when a player-sourced `UnifiedAction` resolves the engine assembles a full
 * `aftermathSummary` (prose overview, itemized changes, optional authored reactions)
 * in `unifiedActionResolution.ts` and then discards it for player actions — the
 * resolution events carry no `notification`, player successes score below the chronicle
 * threshold, and the encounter-aftermath modal path only fires for threaded agents.
 * This phase closes that gap: each tick it finds resolved player actions that have not
 * yet produced a receipt, builds a `PlayerActionReceipt` from the summary, and queues
 * it for the UI as either a band-accented completion toast (minor casts) or a full
 * receipt dialogue (multi-step / rare / world-shifting casts).
 *
 * ─── Slot ────────────────────────────────────────────────────────────────────────
 * `post-resolution`: runs after `phaseUnifiedActionProgress` has assembled
 * `aftermathSummary`. Shares the slot with `phaseAutonomousAftermath`, which filters to
 * non-player actors — the two scans are disjoint by construction, so no ordering
 * constraint is needed.
 *
 * ─── Idempotency ──────────────────────────────────────────────────────────────────
 * A resolved action is flagged `playerReceiptEmitted` once consumed (mirrors
 * `autonomousAftermathApplied`); the scan skips flagged actions until cleanup prunes
 * them, so a receipt is enqueued exactly once.
 *
 * ─── Determinism (NFP #3) ─────────────────────────────────────────────────────────
 * Candidate order is a stable sort (oldest startTick first, actionId tie-break). No
 * PRNG — the framing line is chosen by an action-id hash in `receipt-content.ts`.
 *
 * ─── Fail-soft (NFP #4) ───────────────────────────────────────────────────────────
 * | Failure case                              | Fallback                                  |
 * |-------------------------------------------|-------------------------------------------|
 * | Template not found for a resolved action  | Skip receipt, `fallback_receipt` trace, mark|
 * | `aftermathSummary` absent                 | Minimal receipt (outcome + name, no changes)|
 * | `enrichProse()` throws                    | Raw overview string                       |
 * | Queue at RECEIPT_QUEUE_MAX                | Drop oldest, `queue_capped` trace         |
 * | Ascendant Beat template reaches the scan  | Excluded (has its own AscendantBeatModal) |
 * | Headless / CLI (nothing acknowledges)     | Queue self-caps; never blocks the tick    |
 */
import type { GameState, TickEvent } from '../types/gameState';
import type {
  UnifiedAction,
  UnifiedActionTemplate,
  UnifiedActionOutcome,
  EncounterAftermathChange,
  EncounterAftermathReaction,
} from '../types/unifiedAction';
import type { EncounterSupportBundle } from '../types/encounter';
import type { SphereName } from '../types';
import type { OutcomeBand } from './outcomeConsequences';
import type { PlayerReceiptTrace } from '../types/trace';
import type { EnginePhase, PhaseContext, PhaseResult } from './phaseRegistry';
import { emitTrace } from './traceBuffer';
import { getUnifiedTemplateById } from '../data/unified-action-templates';
import { ASCENDANT_POOL_BEAT_TEMPLATES } from '../data/ascendant-pool-beat-templates';
import { enrichProse, gatherNarrativeContext } from './proseEnrichment';
import {
  RECEIPT_MODAL_MIN_STEPS,
  RECEIPT_MODAL_RARITY_FLOOR,
  RECEIPT_MODAL_CHANGE_KINDS,
  RECEIPT_QUEUE_MAX,
  RECEIPT_EVENT_SIGNIFICANCE_TOAST,
  RECEIPT_EVENT_SIGNIFICANCE_MODAL,
  RECEIPT_TOAST_USES_OVERVIEW,
  receiptToastSentence,
  selectReceiptFrameLine,
  receiptBandWord,
  CAST_INFLUENCE_RECEIPT_LINES,
  CAST_INFLUENCE_CLEAN_BANDS,
  CAST_INFLUENCE_AT_COST_BANDS,
  fillCastInfluenceLine,
} from '../data/receipt-content';
import type { CastInfluenceReceiptType, CastInfluenceReceiptCase } from '../data/receipt-content';
import { parseHexTargetId } from './hexActionBridge';
import { hexPlaceName } from './targetContextBuilders';
import { resolveCastValueDrift, valuePoleWord, findValueDriftInfluence } from './castInfluenceDrift';
import type { DivineInfluenceEntry } from '../types/dream';
import { targetSideChanges } from './castTargetChanges';
import { isCrossedTargetEconomyChange } from './castEconomyReceipt';

// ─── Receipt type ────────────────────────────────────────────────────────────────

/**
 * A resolution-time outcome record for one player-sourced action. Transient
 * presentation state (not a graph node — the world-side record already exists as the
 * encounter event node). Lives on `GameState.playerActionReceipts`.
 */
export interface PlayerActionReceipt {
  readonly id: string;
  readonly actionId: string;
  readonly templateId: string;
  readonly templateName: string;
  readonly targetId: string;
  readonly targetName: string;
  readonly sphere?: SphereName;
  readonly essencePaid: number;
  readonly startTick: number;
  readonly resolvedTick: number;
  readonly outcome: UnifiedActionOutcome;
  readonly outcomeBand: OutcomeBand;
  readonly overview: string;
  readonly changes: readonly EncounterAftermathChange[];
  readonly reactions?: readonly EncounterAftermathReaction[];
  readonly presentation: 'modal' | 'toast';
  readonly acknowledged: boolean;
  /**
   * The sentence this receipt's toast carried (THR-1002).
   *
   * Stored rather than recomputed on demand: this is the feedback ~93% of casts
   * actually deliver, and an inspector that re-derived it could report a sentence
   * the player was never shown. Optional because receipts persisted before this
   * field existed do not carry one.
   */
  readonly toastMessage?: string;
  /**
   * True when {@link toastMessage} came from the resolver's overview, false when
   * it fell back to the band's frame line.
   *
   * The kill criterion's real threshold is the fallback *rate*, so it has to be
   * measurable rather than asserted — this is the bit that makes it so.
   */
  readonly toastOverviewUsed?: boolean;
  /**
   * THR-2168 — the cast landed (clean or at-cost band) but found nothing to take
   * hold of (`found_nothing` overview). The dialog's frame line reads from the
   * no-hold pool so it cannot say "It went as you meant it to" above
   * "they wake as they were".
   */
  readonly tookNoHold?: boolean;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────────

/** Lazy set of Ascendant Beat template ids — beats keep their own AscendantBeatModal. */
let _beatTemplateIds: Set<string> | null = null;
function isBeatTemplate(templateId: string): boolean {
  if (!_beatTemplateIds) {
    _beatTemplateIds = new Set(ASCENDANT_POOL_BEAT_TEMPLATES.map((t) => t.id));
  }
  return _beatTemplateIds.has(templateId);
}

/** Fallback map from the final action outcome to an outcome band (used when the summary carries no narrativeTag). */
const ACTION_OUTCOME_TO_BAND: Record<UnifiedActionOutcome, OutcomeBand> = {
  critical_success: 'surge',
  success: 'neutral',
  success_at_cost: 'strained',
  contested_won: 'neutral',
  contested_lost: 'setback',
  failure: 'setback',
  critical_failure: 'catastrophe',
};

function outcomeBandForAction(action: UnifiedAction): OutcomeBand {
  const tag = action.aftermathSummary?.narrativeTag;
  if (tag) return tag as OutcomeBand;
  return ACTION_OUTCOME_TO_BAND[action.outcome ?? 'success'] ?? 'neutral';
}

/** Tier the receipt into a modal (major cast) or a toast (minor cast). */
function decidePresentation(
  templateSteps: number,
  rarityTier: number,
  changes: readonly EncounterAftermathChange[],
  reactionCount: number,
): 'modal' | 'toast' {
  if (templateSteps >= RECEIPT_MODAL_MIN_STEPS) return 'modal';
  if (rarityTier >= RECEIPT_MODAL_RARITY_FLOOR) return 'modal';
  // THR-1606: a change on the cast's *target* rides the toast with a chip; only
  // the actor-side world-shifting kinds promote the receipt to its dialogue.
  if (changes.some((c) => c.subjectId === undefined && RECEIPT_MODAL_CHANGE_KINDS.includes(c.kind))) return 'modal';
  // THR-1968: a crossed band on the target (a lane freed of threat is one) opens the
  // dialog; an economy move inside a band rides the toast.
  if (changes.some(isCrossedTargetEconomyChange)) return 'modal';
  if (reactionCount > 0) return 'modal';
  return 'toast';
}

/** True when the text carries a `{placeholder:...}` token worth enriching. */
function needsEnrichment(text: string | undefined): boolean {
  return !!text && text.includes('{');
}

/**
 * Gather the narrative context a receipt's authored prose resolves against.
 * Returns undefined when it cannot be built, so callers fall soft to the raw string.
 *
 * THR-1050 — `supportBundle` is required for `{cast:*}` to resolve at all:
 * `resolveSceneCastContext` returns undefined without it, so every cast token
 * stripped instead of naming its actor. The bundle supplies the declared keys,
 * the action's bindings supply who each key resolved to; the attended stage
 * adapter has threaded both since THR-696 and this path had only the bindings.
 */
function receiptNarrativeContext(
  state: GameState,
  action: UnifiedAction,
  supportBundle: EncounterSupportBundle | undefined,
) {
  try {
    return gatherNarrativeContext(
      state.graph,
      action.actorId,
      undefined,
      undefined,
      state.doomIdentityMatrix,
      state,
      state.tick,
      { targetId: action.targetId, supportBundle, supportBindings: action.supportBindings },
    );
  } catch {
    return undefined;
  }
}

/** Enrich one authored string against an already-gathered context; fail-soft to raw. */
function enrichReceiptText(
  raw: string,
  ctx: ReturnType<typeof receiptNarrativeContext>,
): string {
  if (!needsEnrichment(raw) || !ctx) return raw ?? '';
  try {
    return enrichProse(raw, ctx);
  } catch {
    return raw;
  }
}

/**
 * THR-1651: the overview for a value-drifting cast (Oneiric Sending, Divine
 * Compulsion) — who changed and which way, or that the dream found nothing.
 *
 * Reads the template's own `apply_influence` drift rule and re-resolves it through
 * the executor's resolver, so the line can never describe a different drift from
 * the one written. A landed line needs the entry to actually be on the target
 * (Law 56); a band outside clean/at-cost, or a cast whose influence is not there,
 * returns `undefined` and the resolver's own overview stands.
 */
export function castInfluenceReceiptLine(
  state: GameState,
  action: UnifiedAction,
  template: Pick<UnifiedActionTemplate, 'steps'>,
  band: OutcomeBand,
  targetName: string,
): string | undefined {
  return castInfluenceReceiptReading(state, action, template, band, targetName)?.line;
}

/**
 * THR-2168 — {@link castInfluenceReceiptLine} plus which case it read, so the
 * receipt can tell a cast that found nothing from one that landed.
 */
export function castInfluenceReceiptReading(
  state: GameState,
  action: UnifiedAction,
  template: Pick<UnifiedActionTemplate, 'steps'>,
  band: OutcomeBand,
  targetName: string,
): { line: string; lineCase: CastInfluenceReceiptCase } | undefined {
  const payload = findValueDriftInfluence(template);
  const rule = payload?.valueDriftRule;
  if (!payload || !rule || !action.targetId) return undefined;
  const lines = CAST_INFLUENCE_RECEIPT_LINES[payload.interventionType as CastInfluenceReceiptType];
  if (!lines) return undefined;

  const resolved = resolveCastValueDrift(state.graph, action.actorId, action.targetId, rule);
  if (resolved.outcome !== 'drift' || !resolved.pair) {
    // Only a cast that landed can have found nothing; a failed one keeps its own overview.
    if (CAST_INFLUENCE_CLEAN_BANDS.includes(band) || CAST_INFLUENCE_AT_COST_BANDS.includes(band)) {
      return { line: fillCastInfluenceLine(lines.found_nothing, targetName, ''), lineCase: 'found_nothing' };
    }
    return undefined;
  }

  const lineCase = CAST_INFLUENCE_CLEAN_BANDS.includes(band)
    ? 'clean'
    : CAST_INFLUENCE_AT_COST_BANDS.includes(band)
      ? 'at_cost'
      : undefined;
  if (!lineCase) return undefined;

  const pair = resolved.pair;
  const written = ((state.graph.getNode(action.targetId)?.properties?.divineInfluences ?? []) as DivineInfluenceEntry[])
    .some((e) =>
      e.interventionType === payload.interventionType &&
      e.tickApplied >= action.startTick &&
      (e.valueDrifts?.[pair] ?? 0) !== 0,
    );
  if (!written) return undefined;
  return { line: fillCastInfluenceLine(lines[lineCase], targetName, valuePoleWord(pair, resolved.drift)), lineCase };
}

/**
 * THR-2168 — the name a receipt reads for its target. A hex target has no graph
 * node (its id is minted `hex_COL_ROW`), so it resolves to the place on the hex or
 * its terrain via {@link hexPlaceName}; any other id with no node reads as no name
 * (the dialog then drops its "on …" clause). A node id never reaches the player.
 */
export function receiptTargetName(
  state: Pick<GameState, 'graph' | 'tiles'>,
  action: Pick<UnifiedAction, 'actorId' | 'targetId'>,
): string {
  if (!action.targetId) return '';
  if (action.targetId === action.actorId) return 'yourself';
  const node = state.graph.getNode(action.targetId);
  if (node?.name) return node.name;
  const hex = parseHexTargetId(action.targetId);
  if (hex) {
    const tile = (state.tiles ?? []).find((t) => t.coord.col === hex.col && t.coord.row === hex.row);
    return hexPlaceName(hex.col, hex.row, tile?.terrain ?? '', state.graph);
  }
  return '';
}

function emitReceiptTrace(entry: Omit<PlayerReceiptTrace, 'id' | 'timestamp'>): void {
  emitTrace(entry as unknown as Parameters<typeof emitTrace>[0]);
}

// ─── Phase ───────────────────────────────────────────────────────────────────────

/**
 * The sentence a receipt's toast carries, and whether it came from the overview.
 *
 * Extracted so the debug bridge can report what the player was actually told
 * without re-deriving it (THR-1002). Two routes to one sentence is how the
 * inspector and the game come to disagree about what happened — and this is the
 * inspector for the surface that carries ~93% of all cast feedback, so a
 * disagreement here would be invisible in exactly the place it matters most.
 *
 * Pure: same receipt fields, same reading, no state.
 */
export function receiptToastReading(
  overview: string,
  band: OutcomeBand,
  actionId: string,
  templateWord: string,
): { message: string; overviewUsed: boolean } {
  const overviewSentence = RECEIPT_TOAST_USES_OVERVIEW
    ? receiptToastSentence(overview)
    : undefined;
  return {
    overviewUsed: overviewSentence !== undefined,
    message: overviewSentence
      ?? (RECEIPT_TOAST_USES_OVERVIEW
        ? selectReceiptFrameLine(band, actionId)
        : `Your ${templateWord} ${receiptBandWord(band)}.`),
  };
}

export function processPlayerReceipts(state: GameState, _ctx: PhaseContext): PhaseResult {
  const candidates = state.unifiedActions.filter(
    (a) =>
      a.resolved &&
      a.source === 'player' &&
      !a.playerReceiptEmitted &&
      !isBeatTemplate(a.templateId),
  );
  if (candidates.length === 0) return {};

  const sorted = [...candidates].sort((l, r) =>
    l.startTick !== r.startTick ? l.startTick - r.startTick : l.actionId.localeCompare(r.actionId),
  );

  let queue: PlayerActionReceipt[] = [...(state.playerActionReceipts ?? [])];
  const newEvents: TickEvent[] = [];
  const markedIds = new Set<string>();

  for (const action of sorted) {
    markedIds.add(action.actionId);
    const template = getUnifiedTemplateById(action.templateId);
    const band = outcomeBandForAction(action);

    if (!template) {
      emitReceiptTrace({
        tick: state.tick,
        category: 'player_receipt',
        event: 'fallback_receipt',
        actionId: action.actionId,
        templateId: action.templateId,
        presentation: 'toast',
        band,
        changeCount: 0,
        summary: `player_receipt: no template for ${action.actionId} (${action.templateId}) — skipped`,
      });
      continue;
    }

    const summary = action.aftermathSummary;
    const changes = summary?.changes ?? action.aftermathChanges ?? [];
    const reactions = summary?.reactions;
    const reactionCount = reactions?.length ?? 0;
    const isFallback = !summary;

    const targetNode =
      action.targetId && action.targetId !== action.actorId
        ? state.graph.getNode(action.targetId)
        : undefined;
    const targetName = receiptTargetName(state, action);

    // Law 14: the word a player reads for a template is its `spellName` where one
    // exists — `name` is the internal handle. This fallback is also the only place
    // the bare-name sentence survives, and only when the resolver wrote no overview
    // at all.
    const templateWord = template.spellName ?? template.name;
    // THR-1606: when the cast changed its target and the resolver's overview never
    // names them (it is actor-centric — "‹God› completed …"), the receipt leads with
    // the first target-side change instead, so the toast says who and what.
    const firstTargetChange = targetSideChanges(changes)[0];
    const targetLedOverview =
      firstTargetChange && targetNode && !(summary?.overview ?? '').includes(targetName)
        ? firstTargetChange.detail
        : undefined;
    const influenceReading = castInfluenceReceiptReading(state, action, template, band, targetName);
    const tookNoHold = influenceReading?.lineCase === 'found_nothing';
    const rawOverview =
      influenceReading?.line ??
      targetLedOverview ??
      summary?.overview ??
      `Your ${templateWord} ${receiptBandWord(band)}.`;
    // THR-1050 — the overview and every reaction label/intent share one context,
    // gathered at most once per receipt and only when some field actually carries a
    // placeholder (preserving the original overview-only fast path). Reactions used
    // to ship raw, putting `{cast:*}` on screen in DivineReceiptModal (Law 14).
    const anyPlaceholder =
      needsEnrichment(rawOverview) ||
      (reactions?.some((r) => needsEnrichment(r.label) || needsEnrichment(r.intent)) ?? false);
    const proseCtx = anyPlaceholder
      ? receiptNarrativeContext(state, action, template.supportBundle)
      : undefined;
    const overview = enrichReceiptText(rawOverview, proseCtx);
    const enrichedReactions = proseCtx
      ? reactions?.map((r) => ({
          ...r,
          label: enrichReceiptText(r.label, proseCtx),
          intent: r.intent != null ? enrichReceiptText(r.intent, proseCtx) : r.intent,
        }))
      : reactions;

    const rarityTier = action.effectiveRarityTier ?? template.rarityTier;
    const presentation = decidePresentation(template.steps?.length ?? 1, rarityTier, changes, reactionCount);

    // Computed before the receipt so the receipt can carry it (THR-1002). The
    // toast event below reads the same two values rather than deriving its own —
    // what the player is shown and what the receipt records are one string.
    const { message: toastMessage, overviewUsed: toastOverviewUsed } =
      receiptToastReading(overview, band, action.actionId, templateWord);

    const receipt: PlayerActionReceipt = {
      id: `receipt_${action.actionId}`,
      actionId: action.actionId,
      templateId: action.templateId,
      // The name the player played it under (Law 14): the card says "First Devotion", so the
      // result does too, not the template's own "Consecrate a Source" (agent players, round 8).
      templateName: templateWord,
      targetId: action.targetId,
      targetName,
      sphere: template.sphereAffinity,
      essencePaid: action.essencePaid ?? 0,
      startTick: action.startTick,
      resolvedTick: action.completedAtTick ?? state.tick,
      outcome: action.outcome ?? 'success',
      outcomeBand: band,
      overview,
      changes,
      reactions: reactionCount > 0 ? enrichedReactions : undefined,
      presentation,
      acknowledged: false,
      toastMessage,
      toastOverviewUsed,
      ...(tookNoHold ? { tookNoHold: true } : {}),
    };

    queue.push(receipt);
    if (queue.length > RECEIPT_QUEUE_MAX) {
      queue = queue.slice(queue.length - RECEIPT_QUEUE_MAX);
      emitReceiptTrace({
        tick: state.tick,
        category: 'player_receipt',
        event: 'queue_capped',
        actionId: action.actionId,
        templateId: action.templateId,
        presentation,
        band,
        changeCount: changes.length,
        summary: `player_receipt: queue capped at ${RECEIPT_QUEUE_MAX}, dropped oldest`,
      });
    }

    // THR-1606: who the cast changed. A receipt with any target-side change names
    // the target as the event's world reference, so the toast links to them (Law 1).
    const targetChanges = targetSideChanges(changes);
    const linksToTarget = targetChanges.length > 0 && !!targetNode;
    if (linksToTarget) {
      emitTrace({
        tick: state.tick,
        category: 'receipt.target_changes',
        templateId: action.templateId,
        targetId: action.targetId,
        changeKinds: targetChanges.map((c) => c.kind),
        summary: `receipt: ${template.name} changed ${targetName} (${targetChanges.length} change${targetChanges.length === 1 ? '' : 's'})`,
      });
    }

    // THR-1968: what an economic card changed, and whether it opened the dialog.
    const economyChanges = changes.filter((c) => c.kind === 'economy' && c.subjectId !== undefined);
    if (economyChanges.length > 0) {
      emitTrace({
        tick: state.tick,
        category: 'receipt.economy',
        actionId: action.actionId,
        targetId: action.targetId,
        changes: economyChanges.map((c) => ({
          quantity: c.economyQuantity ?? 'unknown',
          title: c.title,
          crossed: c.crossed === true,
        })),
        presentation,
        summary: `receipt: ${template.name} moved ${economyChanges.length} economy row(s) on ${targetName} (${presentation})`,
      });
    }

    const significance =
      presentation === 'modal' ? RECEIPT_EVENT_SIGNIFICANCE_MODAL : RECEIPT_EVENT_SIGNIFICANCE_TOAST;
    const event: TickEvent = {
      // id === receipt.id so the notification router can derive the receipt navigation
      // target directly from event.id (one toast event per action → unique).
      id: receipt.id,
      tick: state.tick,
      type: 'player_action_receipt',
      // THR-1002: what the cast *did*, not what it was called. The overview is the
      // sentence the resolver already wrote and the modal already showed; the toast
      // had been discarding it in favour of the template's internal name and a band
      // word, which is ~93% of all cast feedback by the reachable-deck measurement.
      // Falls back to the band's frame line — a truthful sentence — rather than to
      // the bare name, whenever the overview is missing, blank, or still carries an
      // unresolved placeholder.
      message: toastMessage,
      significance,
      sphere: template.sphereAffinity,
      band,
      actorId: action.actorId,
      ...(linksToTarget ? { refs: [{ kind: 'agent' as const, id: action.targetId, name: targetName }] } : {}),
      // Toast tier surfaces as a completion toast; modal tier has no toast (the modal is
      // the surface) but still lands in the chronicle via its significance.
      ...(presentation === 'toast' ? { notification: { channel: 'toast' as const } } : {}),
    };
    newEvents.push(event);

    emitReceiptTrace({
      tick: state.tick,
      category: 'player_receipt',
      event: isFallback ? 'fallback_receipt' : 'enqueued',
      actionId: action.actionId,
      templateId: action.templateId,
      presentation,
      band,
      changeCount: changes.length,
      toastOverviewUsed,
      summary: `player_receipt: ${isFallback ? 'fallback ' : ''}${presentation} receipt for ${template.name} (${band})`,
    });
  }

  const nextActions = state.unifiedActions.map((a) =>
    markedIds.has(a.actionId) ? { ...a, playerReceiptEmitted: true } : a,
  );

  return {
    unifiedActions: nextActions,
    playerActionReceipts: queue,
    tickEvents: newEvents.length > 0 ? [...state.tickEvents, ...newEvents] : state.tickEvents,
  };
}

export const playerReceiptsPhase: EnginePhase = {
  id: 'player_receipts',
  slot: 'post-resolution',
  label: 'Divine Receipts',
  run: (state, ctx) => processPlayerReceipts(state, ctx),
};
