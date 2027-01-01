/**
 * Nudge dispatch — the cost channels a committed card charges and the world
 * changes it grants. THR-885 (card-system engine).
 *
 * **This module routes; it does not implement.** Every channel below hands off to
 * the system that already owns it — `applyDetectionDelta` for detection pressure,
 * `accelerateDoomClock` / `decelerateDoomClock` for doom, and the existing
 * aftermath applier for every grant. Nothing here writes a graph edge or mutates a
 * clock itself. That is the whole point: a card that plants an omen must reach the
 * omen system through the same door `emit_omen` already uses, or the two paths
 * drift and the second one rots (the failure the systems inventory exists to stop).
 *
 * Grants ride the existing `EncounterAftermathReactionEffect` vocabulary, so the
 * six dispatch hooks the plan names cost almost no new machinery:
 *
 * | Card                 | Effect kind         | Owning system         |
 * |----------------------|---------------------|-----------------------|
 * | The Omen             | `emit_omen`         | omens                 |
 * | The Balm             | `remove_condition`  | conditions            |
 * | The Cache            | `spawn_artifact`    | artifacts             |
 * | The Long Game        | `hidden_mark`       | traits/marks          |
 * | The Favor / Bargain  | `favor_creation`    | secrets & favors      |
 * | The Kindled Ambition | `assign_ambition`   | ambitions (new)       |
 * | The Compulsion       | `plant_compulsion`  | agent decision bias   |
 *
 * Only the last two needed a new effect kind. Ambitions genuinely had no
 * dispatcher outside the tick phase (THR-812 / THR-726); The Compulsion had no
 * *reachable* one (THR-886) — its apparent host, `buildCompulsionEvent`, takes the
 * decision pipeline's `ScoredCandidate[]`, a list that exists only mid-
 * `phaseAgentDecision` and that aftermath cannot obtain. Synthesizing fakes to fit
 * that signature would have been exactly the parallel path this module exists to
 * avoid, so the card waited on a design call instead of guessing.
 *
 * Christian resolved it 2026-08-09: The Compulsion plants a *weight*, not a menu.
 * A weight is available at the aftermath seam where a candidate list is not, so the
 * obstacle stopped being one — `plant_compulsion` writes a per-agent bias that
 * `phaseAgentDecision` folds into the same `combinedBias` the omen path feeds, and
 * `premonitionCompulsion` is not touched at all.
 *
 * Plan: `Docs/plans/2026-07-30-encounter-authoring-frameworks.md` § Decision 3.
 */

import type { GameState } from '../../types/gameState';
import type { SimulationRuntime } from '../simulationRuntime';
import type {
  ActionStep,
  EncounterAftermathReaction,
  EncounterAftermathReactionEffect,
  NudgeCostChannels,
  NudgeWriteRecord,
  StepNudge,
  UnifiedAction,
} from '../../types/unifiedAction';
import type { AftermathMutationSummary } from '../encounterAftermath';
import { applyEncounterAftermathReaction } from '../encounterAftermath';
import { applyRawDetectionDelta } from './detectionPressure';
import { recordDetectionCrossings } from '../orchestrator/phaseDetectionPressure';
import { driftTowardPole } from './branchDecision';
import { resolveAgentRegionId, noticeAfterStrike } from '../agentDetection';
import { UNDERTOW_DRIFT_MAGNITUDE } from '../../data/nudge-constants';
import { accelerateDoomClock, decelerateDoomClock } from '../doomClock';
import { applyCardWear } from '../lossWear';
import { DOOM_CARDS_PAY_FLAT, doomCardFlatTicks } from '../../data/game-config';
import { emitTrace } from '../traceBuffer';
import type { NudgeCostChargedTrace, NudgeDispatchFailedTrace } from '../../types/trace';

/** Reaction id the synthesized grant-carrier reaction reports as. */
export const NUDGE_GRANT_REACTION_ID = 'nudge_grants';

/**
 * `agentId` is optional on a trace and the project compiles with
 * `exactOptionalPropertyTypes`, so an absent actor must omit the key rather than
 * set it to `undefined`.
 */
function agentIdField(actorId: string | undefined): { agentId?: string } {
  return actorId ? { agentId: actorId } : {};
}

/**
 * Emit a nudge-dispatch trace.
 *
 * The cast is load-bearing, not laziness. `emitTrace` takes
 * `Omit<TraceEntry, 'id' | 'timestamp'>`, and `Omit` over a **discriminated
 * union** distributes into a single object type carrying only the keys every
 * member shares — so every category-specific field (`encounterId`, `channel`, …)
 * becomes an excess property and is rejected, no matter how correctly the trace
 * interface is declared. That is why this same error class runs through
 * `encounterAftermath.ts` in the type baseline.
 *
 * Typing the parameter as the real trace union here means the payload is still
 * checked against `NudgeCostChargedTrace` / `NudgeDispatchFailedTrace` — the cast
 * only crosses the collapsed boundary, it does not weaken the call sites.
 */
function emitNudgeTrace(
  entry:
    | Omit<NudgeCostChargedTrace, 'id' | 'timestamp'>
    | Omit<NudgeDispatchFailedTrace, 'id' | 'timestamp'>,
): void {
  emitTrace(entry as Parameters<typeof emitTrace>[0]);
}

/** Region a detection cost falls on when the actor's own region cannot be resolved. */
export const NUDGE_DETECTION_FALLBACK_REGION = 'unknown';

// ─── Pure collection ─────────────────────────────────────────────────

/**
 * Grants contributed by the committed hand, in authored card order.
 *
 * Pure — reads the step and the committed ids, touches nothing. Fail-soft: a
 * committed id with no matching card contributes nothing (the same tolerance
 * `collectNudgeModifiers` has for a stale id).
 */
export function collectNudgeGrants(
  step: Pick<ActionStep, 'nudges'>,
  activeNudgeIds: readonly string[] | undefined,
): EncounterAftermathReactionEffect[] {
  if (!activeNudgeIds || activeNudgeIds.length === 0 || !step.nudges) return [];
  const byId = new Map(step.nudges.map((n) => [n.id, n]));
  const grants: EncounterAftermathReactionEffect[] = [];
  for (const id of activeNudgeIds) {
    const nudge = byId.get(id);
    if (!nudge?.grants) continue;
    grants.push(...nudge.grants);
  }
  return grants;
}

/**
 * Summed cost channels across the committed hand.
 *
 * Summing is right, not merely convenient: two cards that each raise detection
 * both raise it, and The Veil's negative delta is *supposed* to net off against
 * The Heavy Hand's positive one when a player commits both.
 */
export function collectNudgeCostChannels(
  step: Pick<ActionStep, 'nudges'>,
  activeNudgeIds: readonly string[] | undefined,
): NudgeCostChannels {
  if (!activeNudgeIds || activeNudgeIds.length === 0 || !step.nudges) return {};
  const byId = new Map(step.nudges.map((n) => [n.id, n]));
  let detectionDelta = 0;
  let doomDelta = 0;
  let wear = 0;
  for (const id of activeNudgeIds) {
    const costs = byId.get(id)?.costs;
    if (!costs) continue;
    detectionDelta += costs.detectionDelta ?? 0;
    doomDelta += costs.doomDelta ?? 0;
    wear += Math.max(0, costs.wear ?? 0);
  }
  const result: NudgeCostChannels = {};
  return {
    ...result,
    ...(detectionDelta !== 0 ? { detectionDelta } : {}),
    ...(doomDelta !== 0 ? { doomDelta } : {}),
    ...(wear > 0 ? { wear } : {}),
  };
}

/**
 * Value-axis drifts declared by the committed hand, in authored card order.
 *
 * Pure, and tolerant of a stale id for the same reason its two siblings are.
 * Two Undertows on the same axis drift twice — that is correct, and it is why
 * this returns a list rather than a summed axis map: each play is its own claim
 * about the mortal, and each one's threshold crossing deserves its own trace.
 */
export function collectNudgeValueDrifts(
  step: Pick<ActionStep, 'nudges'>,
  activeNudgeIds: readonly string[] | undefined,
): readonly NonNullable<StepNudge['valueDrift']>[] {
  if (!activeNudgeIds || activeNudgeIds.length === 0 || !step.nudges) return [];
  const byId = new Map(step.nudges.map((n) => [n.id, n]));
  const drifts: NonNullable<StepNudge['valueDrift']>[] = [];
  for (const id of activeNudgeIds) {
    const drift = byId.get(id)?.valueDrift;
    if (drift) drifts.push(drift);
  }
  return drifts;
}

// ─── Application ─────────────────────────────────────────────────────

export interface NudgeDispatchResult {
  readonly state: GameState;
  readonly mutationSummary: AftermathMutationSummary;
  /** Grant effect kinds actually dispatched — empty when the hand granted nothing. */
  readonly dispatchedGrantKinds: readonly string[];
  /** Cost channels actually charged. */
  readonly chargedCosts: NudgeCostChannels;
  /**
   * Drift axis ids the hand moved (The Undertow) — empty for every hand that
   * committed no value-shifting card.
   */
  readonly driftedAxisIds: readonly string[];
  /**
   * THR-2147 — one record per grant that changed the world, for the Aftermath
   * chips. Empty when the hand wrote nothing (or wrote only a hidden mark).
   */
  readonly nudgeWrites: readonly NudgeWriteRecord[];
}

const EMPTY_SUMMARY: AftermathMutationSummary = {
  touchedWorld: false,
  touchedStructure: false,
  woundApplied: false,
};

/**
 * Charge a committed hand's non-essence costs and apply its grants.
 *
 * Call **after** the step resolves, so a card's fiction and its world change
 * cannot disagree about whether the thing happened. Essence is charged separately
 * at commit (`totalNudgeCost`) — that price is paid for playing the card, whereas
 * these channels are paid for what the card *did*.
 *
 * Fail-soft throughout (NFP #4): a hand with no costs and no grants returns the
 * input state untouched and allocates nothing; a throwing host API is caught, is
 * traced, and leaves every other channel to apply.
 */
export function dispatchNudgeCommitments(
  state: GameState,
  action: UnifiedAction | undefined,
  step: Pick<ActionStep, 'nudges'>,
  activeNudgeIds: readonly string[] | undefined,
  tick: number,
  runtime: SimulationRuntime,
  /** `stepIndex`: the hand was played on an earlier step; it keys the minted ids. */
  opts: { readonly stepIndex?: number } = {},
): NudgeDispatchResult {
  const grants = collectNudgeGrants(step, activeNudgeIds);
  const allCosts = collectNudgeCostChannels(step, activeNudgeIds);
  // The last hand's wear lands before the story's ending roll (`cardWearApplied`).
  const wearAlreadyLanded = action?.cardWearApplied === true && opts.stepIndex === undefined;
  const costs: NudgeCostChannels = wearAlreadyLanded ? { ...allCosts, wear: undefined } : allCosts;
  // A played id the step no longer deals pays nothing: say so instead of dropping it.
  const dealt = new Set((step.nudges ?? []).map((n) => n.id));
  for (const id of activeNudgeIds ?? []) {
    if (dealt.has(id)) continue;
    emitNudgeTrace({
      tick,
      category: 'nudge_dispatch_failed',
      ...agentIdField(action?.actorId),
      encounterId: action?.templateId ?? 'unknown',
      channel: 'grants',
      failReason: 'card_not_in_step',
      summary: `played card ${id} is not in step ${opts.stepIndex ?? action?.currentStep ?? '?'} of ${action?.templateId ?? 'unknown'}; nothing dispatched for it`,
    });
  }

  const valueDrifts = collectNudgeValueDrifts(step, activeNudgeIds);

  // The overwhelmingly common case: a hand of pure forecast-shifting cards.
  if (
    grants.length === 0
    && valueDrifts.length === 0
    && costs.detectionDelta === undefined
    && costs.doomDelta === undefined
    && costs.wear === undefined
  ) {
    return {
      state,
      mutationSummary: EMPTY_SUMMARY,
      dispatchedGrantKinds: [],
      chargedCosts: {},
      driftedAxisIds: [],
      nudgeWrites: [],
    };
  }

  let nextState = state;
  let mutationSummary = EMPTY_SUMMARY;
  const nudgeWrites: NudgeWriteRecord[] = [];

  // ── Grants, through the existing aftermath applier ──
  //
  // THR-2147 — one application per card, so each write is attributable to the
  // card that paid for it (`nudgeWrites`, read by the Aftermath chips). A card
  // that throws no longer takes the next card's grants down with it.
  //
  // The applier mints effect-derived ids from the reaction id and the effect's
  // index (`artifact_spawned_…_<reaction>_<i>_<tick>`, omens, compulsions, marks),
  // so each card after the first takes its own reaction id: two Caches in one
  // hand must not mint the same artifact id. A one-card hand keeps the old id.
  for (const [cardIndex, card] of collectNudgeGrantCards(step, activeNudgeIds).entries()) {
    const reaction: EncounterAftermathReaction = {
      id: (opts.stepIndex === undefined ? '' : `s${opts.stepIndex}_`)
        + (cardIndex === 0 ? NUDGE_GRANT_REACTION_ID : `${NUDGE_GRANT_REACTION_ID}_${cardIndex}`),
      label: 'the god’s hand',
      effects: card.grants,
    };
    try {
      const before = nextState;
      const probes = card.grants.map((grant) => probeGrantTarget(before, action, grant));
      const applied = applyEncounterAftermathReaction(nextState, action, reaction, tick, runtime, { recordCrossings: recordDetectionCrossings });
      nextState = applied.state;
      mutationSummary = mergeSummaries(mutationSummary, applied.mutationSummary);
      nudgeWrites.push(...observeNudgeWrites(card, probes, before, nextState, action, applied.mutationSummary));
    } catch (error) {
      emitNudgeTrace({
        tick,
        category: 'nudge_dispatch_failed',
        ...agentIdField(action?.actorId),
        encounterId: action?.templateId ?? 'unknown',
        channel: 'grants',
        failReason: error instanceof Error ? error.message : String(error),
        summary: `nudge grants failed to apply for ${action?.templateId ?? 'unknown'} (card ${card.cardId})`,
      });
    }
  }

  // ── Detection pressure, through the region detection API ──
  if (costs.detectionDelta !== undefined) {
    try {
      const resolvedRegionId = resolveActorRegionId(nextState, action);
      const regionId = resolvedRegionId ?? NUDGE_DETECTION_FALLBACK_REGION;
      // Signed, because The Veil *lowers* pressure and the choice-cost band API
      // can only raise it. Both entry points share the module's clamp.
      const result = applyRawDetectionDelta(
        nextState.regionalDetectionPressure ?? [],
        regionId,
        costs.detectionDelta,
        tick,
      );
      // Escalation (THR-1690): a write that crosses a band traces the crossing,
      // and reaching ENCOUNTER plants the rival strike on the mortal who drew
      // the attention. A lowering write (The Veil) crosses nothing. The fallback
      // bucket is not a region — it pools every unplaceable mortal's attention —
      // so it never escalates: a strike there would land on whoever tipped it.
      const seedsBefore = nextState.pendingEncounterSeeds ?? [];
      const seedsAfter = resolvedRegionId
        ? recordDetectionCrossings(
          tick,
          resolvedRegionId,
          result.fromPressure,
          result.toPressure,
          action?.actorId,
          seedsBefore,
          nextState.graph,
        )
        : seedsBefore;
      // 2026-12-31 — a strike answers the notice and spends it: the region falls back to
      // "noticed". It used to stay at the top, so every later loud card there struck again.
      const settled = seedsAfter !== seedsBefore
        ? noticeAfterStrike(result.regionalDetectionPressure, regionId, result.toPressure, tick)
        : result.regionalDetectionPressure;
      nextState = {
        ...nextState,
        regionalDetectionPressure: settled,
        ...(seedsAfter !== seedsBefore ? { pendingEncounterSeeds: [...seedsAfter] } : {}),
      };
      emitNudgeTrace({
        tick,
        category: 'nudge_cost_charged',
        ...agentIdField(action?.actorId),
        encounterId: action?.templateId ?? 'unknown',
        channel: 'detection',
        regionId,
        appliedDelta: result.appliedDelta,
        fromPressure: result.fromPressure,
        toPressure: result.toPressure,
        summary: `nudge detection cost: ${regionId} ${result.fromPressure.toFixed(2)} → ${result.toPressure.toFixed(2)}`,
      });
    } catch (error) {
      emitNudgeTrace({
        tick,
        category: 'nudge_dispatch_failed',
        ...agentIdField(action?.actorId),
        encounterId: action?.templateId ?? 'unknown',
        channel: 'detection',
        failReason: error instanceof Error ? error.message : String(error),
        summary: 'nudge detection cost failed to apply',
      });
    }
  }

  // ── Wear on the acting mortal, through the loss-wear writer ──
  if (costs.wear !== undefined && action?.actorId) {
    if (applyCardWear(nextState, action.actorId, costs.wear)) {
      mutationSummary = mergeSummaries(mutationSummary, { ...EMPTY_SUMMARY, touchedWorld: true });
      emitTrace({
        tick,
        category: 'loss_mark',
        actorId: action.actorId,
        actionId: action.actionId,
        markKind: 'wear',
        summary: `Card wear: ${action.actorId} +${costs.wear.toFixed(2)} from a card played on ${action.templateId}`,
      });
    }
  }

  // ── Doom clock, through the doom API ──
  if (costs.doomDelta !== undefined && nextState.doomClock) {
    try {
      const delta = costs.doomDelta;
      // A card's Doom price is a flat push on the clock (`DOOM_CARDS_PAY_FLAT`); a card
      // that slows the Doom still slows its rate.
      const nextDoom = delta > 0
        ? (DOOM_CARDS_PAY_FLAT
          ? { ...nextState.doomClock, currentTick: nextState.doomClock.currentTick + doomCardFlatTicks(delta), cardTicksPaid: (nextState.doomClock.cardTicksPaid ?? 0) + doomCardFlatTicks(delta) }
          : accelerateDoomClock(nextState.doomClock, delta))
        : decelerateDoomClock(nextState.doomClock, -delta);
      nextState = { ...nextState, doomClock: nextDoom };
      emitNudgeTrace({
        tick,
        category: 'nudge_cost_charged',
        ...agentIdField(action?.actorId),
        encounterId: action?.templateId ?? 'unknown',
        channel: 'doom',
        appliedDelta: delta,
        tickModifier: nextDoom.tickModifier,
        summary: delta > 0 && DOOM_CARDS_PAY_FLAT
          ? `nudge doom cost: +${doomCardFlatTicks(delta).toFixed(1)} Doom ticks, flat`
          : `nudge doom cost: tickModifier → ${nextDoom.tickModifier.toFixed(2)}`,
      });
    } catch (error) {
      emitNudgeTrace({
        tick,
        category: 'nudge_dispatch_failed',
        ...agentIdField(action?.actorId),
        encounterId: action?.templateId ?? 'unknown',
        channel: 'doom',
        failReason: error instanceof Error ? error.message : String(error),
        summary: 'nudge doom cost failed to apply',
      });
    }
  }

  // ── Value drift, through the shared drift accumulator ──
  //
  // The Undertow is the one card that changes *the mortal* rather than the odds
  // or the world, so it routes to `driftTowardPole` — the same function a branch
  // decision drifts through. Riding it (rather than calling `applyDriftMagnitude`
  // here) also inherits the threshold-crossing traces for free, which is how a
  // card-driven crossing shows up in the drift readout indistinguishably from a
  // choice-driven one. That indistinguishability is the design: the mortal is
  // becoming someone, and it does not matter to them who pushed.
  const driftedAxisIds: string[] = [];
  for (const drift of valueDrifts) {
    if (!action?.actorId) break;
    try {
      const applied = driftTowardPole(
        nextState.archetypeDrift ?? [],
        action.actorId,
        drift.axis,
        drift.toward,
        tick,
        UNDERTOW_DRIFT_MAGNITUDE,
      );
      nextState = { ...nextState, archetypeDrift: applied.drift };
      driftedAxisIds.push(applied.driftAxisId);
    } catch (error) {
      emitNudgeTrace({
        tick,
        category: 'nudge_dispatch_failed',
        ...agentIdField(action?.actorId),
        encounterId: action?.templateId ?? 'unknown',
        channel: 'grants',
        failReason: error instanceof Error ? error.message : String(error),
        summary: `nudge value drift failed to apply on ${drift.axis}`,
      });
    }
  }

  return {
    state: nextState,
    mutationSummary,
    dispatchedGrantKinds: grants.map((g) => g.kind),
    chargedCosts: costs,
    driftedAxisIds,
    nudgeWrites,
  };
}

// ─── Write records (THR-2147) ────────────────────────────────────────

/** A committed card's grants, keyed by the card that carries them. */
export function collectNudgeGrantCards(
  step: Pick<ActionStep, 'nudges'>,
  activeNudgeIds: readonly string[] | undefined,
): { readonly cardId: string; readonly grants: readonly EncounterAftermathReactionEffect[] }[] {
  if (!activeNudgeIds || activeNudgeIds.length === 0 || !step.nudges) return [];
  const byId = new Map(step.nudges.map((n) => [n.id, n]));
  const cards: { cardId: string; grants: readonly EncounterAftermathReactionEffect[] }[] = [];
  for (const id of activeNudgeIds) {
    const grants = byId.get(id)?.grants;
    if (grants && grants.length > 0) cards.push({ cardId: id, grants });
  }
  return cards;
}

function mergeSummaries(a: AftermathMutationSummary, b: AftermathMutationSummary): AftermathMutationSummary {
  return {
    touchedWorld: a.touchedWorld || b.touchedWorld,
    touchedStructure: a.touchedStructure || b.touchedStructure,
    woundApplied: a.woundApplied || b.woundApplied,
  };
}

/** The grant's mortal: `$actor` or absent ⇒ the actor; a literal node id ⇒ that node. */
function grantTargetId(
  state: GameState,
  action: UnifiedAction | undefined,
  grant: EncounterAftermathReactionEffect,
): string | undefined {
  const raw = 'targetAgentId' in grant ? grant.targetAgentId : undefined;
  if (raw === undefined || raw === '$actor') return action?.actorId;
  if (raw.startsWith('$')) return undefined; // another sentinel — not attributable here
  return state.graph.getNode(raw) ? raw : undefined;
}

/**
 * What a grant's mortal held before the card fired. The graph is mutated in
 * place, so the facts the write is judged by are counted now, not diffed later.
 */
interface GrantProbe {
  readonly targetId?: string;
  readonly conditionCount: number;
  readonly edgeIds: ReadonlySet<string>;
}

function probeGrantTarget(
  state: GameState,
  action: UnifiedAction | undefined,
  grant: EncounterAftermathReactionEffect,
): GrantProbe {
  const targetId = grantTargetId(state, action, grant);
  if (!targetId) return { conditionCount: 0, edgeIds: new Set() };
  const edges = state.graph.getOutgoingEdges(targetId);
  const conditionCount = grant.kind === 'remove_condition'
    ? edges.filter((e) => e.type === 'has_trait' && e.target === grant.conditionTraitId).length
    : 0;
  return { targetId, conditionCount, edgeIds: new Set(edges.map((e) => e.id)) };
}

/** The first outgoing edge of the mortal's that the card created, if any. */
function newEdgeTarget(state: GameState, probe: GrantProbe, types: readonly string[]): string | undefined {
  if (!probe.targetId) return undefined;
  return state.graph.getOutgoingEdges(probe.targetId)
    .find((e) => !probe.edgeIds.has(e.id) && types.includes(e.type))?.target;
}

/**
 * One record per grant that changed something (Law 56 — a chip names only state
 * that was written). A removal that found nothing, a refused teaching or a full
 * favour book records nothing; `hidden_mark` never records.
 */
function observeNudgeWrites(
  card: { readonly cardId: string; readonly grants: readonly EncounterAftermathReactionEffect[] },
  probes: readonly GrantProbe[],
  before: GameState,
  after: GameState,
  action: UnifiedAction | undefined,
  summary: AftermathMutationSummary,
): NudgeWriteRecord[] {
  const out: NudgeWriteRecord[] = [];
  card.grants.forEach((grant, index) => {
    const probe = probes[index];
    const targetId = probe?.targetId;
    if (!probe || !targetId) return;
    const record = (kind: NudgeWriteRecord['kind'], refId?: string): void => {
      out.push({ cardId: card.cardId, kind, targetId, ...(refId !== undefined ? { refId } : {}) });
    };
    switch (grant.kind) {
      case 'remove_condition': {
        const now = after.graph.getOutgoingEdges(targetId, 'has_trait')
          .filter((e) => e.target === grant.conditionTraitId).length;
        if (now < probe.conditionCount) record('remove_condition', grant.conditionTraitId);
        break;
      }
      case 'spawn_artifact': {
        const artifactId = newEdgeTarget(after, probe, ['possesses', 'bonded_to']);
        if (artifactId) record('spawn_artifact', artifactId);
        break;
      }
      case 'spell_grant': {
        if (!summary.touchedStructure) break;
        const spellId = newEdgeTarget(after, probe, ['knows_spell']);
        record('spell_grant', spellId);
        break;
      }
      case 'assign_ambition':
        if (summary.touchedStructure) record('assign_ambition', grant.templateId);
        break;
      case 'plant_compulsion': {
        // A new id, not a longer list: at COMPULSION_MAX_ACTIVE the applier appends
        // one and evicts the oldest, so the length stays the same.
        const known = new Set((before.plantedCompulsions ?? []).map((c) => c.compulsionId));
        if (!(after.plantedCompulsions ?? []).some((c) => !known.has(c.compulsionId))) break;
        let lean: string | undefined;
        let weight = 0;
        for (const [type, w] of Object.entries(grant.encounterBias)) {
          if ((w ?? 0) > weight) { lean = type; weight = w ?? 0; }
        }
        record('plant_compulsion', lean);
        break;
      }
      case 'emit_omen': {
        // A new id, not a longer list: the global cap evicts as it appends.
        const known = new Set((before.emittedOmens ?? []).map((o) => o.omenId));
        if ((after.emittedOmens ?? []).some((o) => !known.has(o.omenId))) record('emit_omen');
        break;
      }
      case 'favor_creation':
        if (summary.touchedWorld) record('favor_creation', action?.actorId);
        break;
      case 'intelligence':
        // Round 18: "Learns a secret" was paid three times and no secret was shown.
        {
          const known = new Set((before.intelligenceRecords ?? []).map((r) => r.recordId));
          if ((after.intelligenceRecords ?? []).some((r) => !known.has(r.recordId))) record('intelligence', grant.label);
        }
        break;
      default:
        break;
    }
  });
  return out;
}

// ─── Helpers ─────────────────────────────────────────────────────────

/**
 * The region the acting mortal stands in: the region node whose `contains` edge
 * holds the actor's location, climbing `parentLocationId` from a sublocation
 * (`graphConditions.resolveRegionId`, THR-841). Returns undefined when the actor
 * cannot be placed in a region; the caller falls back rather than skipping the charge.
 *
 * THR-1690: this used to read `properties.regionId` off the location — a property
 * nothing writes — so every live write pooled under the fallback region, and once
 * crossings became live a mortal could tip the whole world's pooled pressure and
 * draw a strike for attention someone else gathered.
 *
 * THR-1672: the walk itself moved to `agentDetection.resolveAgentRegionId`, so the god's
 * teaching price resolves the region exactly as this channel does.
 */
function resolveActorRegionId(state: GameState, action: UnifiedAction | undefined): string | undefined {
  return resolveAgentRegionId(state.graph, action?.actorId);
}
