/**
 * Quintessence tick phase — processes accumulated erosion/recovery events,
 * applies passive regeneration, and handles zero-state dissolution.
 *
 * Orchestrator position: after phaseSpherePressure (~9.7), before phaseSphereAggregation.
 *
 * Design: Docs/plans/2026-03-28-cosmological-symmetry-refactor.md (TB-075)
 * Implemented: Phase 12, Plan 03
 */

import { regenCeiling, lossWearOf, easedWear, LOSS_WEAR_PROPERTY } from './lossWear';
import type { GameState, TickEvent } from '../types/gameState';
import {
  QUINTESSENCE_PASSIVE_REGEN,
  QUINTESSENCE_DEFAULT,
  QUINTESSENCE_MAX_DEFAULT,
  QUINTESSENCE_THRESHOLDS,
  ZERO_STATE_RULES,
  ZERO_STATE_RULE_PROSE,
  getQuintessenceThresholdState,
} from '../types/quintessence';
import type { QuintessenceThresholdState } from '../types/resolution';
import type { NodeType } from '../types/graph';
import type { SimulationRuntime } from './simulationRuntime';
import { recordBalanceEvent } from './balanceTelemetry';
import { reconcileBrokenState } from './brokenState';
import { buildPredicateContext, collectPreventLossEffects } from './effectResolver';

/**
 * Node types that can carry quintessence.
 * Only actor and location nodes are initialized with quintessence in gameInit.ts.
 */
const QUINTESSENCE_NODE_TYPES: NodeType[] = ['actor', 'location'];

/**
 * The `QuintessenceEvent.source` a spell's price is queued under (the `use × Power`
 * undertaking cell). Settled outside `prevent_loss`: a ward covers harm, never a
 * price the caster chose to pay (THR-1530 §3, THR-1539).
 */
export const QUINTESSENCE_SPELL_PRICE_SOURCE = 'spell_price';

function consumePreventLossAttachment(state: GameState, attachmentId: string): void {
  try {
    state.graph.removeNode(attachmentId);
  } catch {
    // Fail-soft: if the attachment is already gone, continue.
  }
  state.effectStates?.delete(attachmentId);
}

function applyQuintessenceLossPrevention(
  state: GameState,
  nodeId: string,
  totalDelta: number,
  runtime?: SimulationRuntime,
): number {
  if (totalDelta >= 0) return totalDelta;

  const node = state.graph.getNode(nodeId);
  if (!node || node.type !== 'actor') return totalDelta;

  const ctx = buildPredicateContext(state.graph, nodeId);
  const preventLoss = collectPreventLossEffects(
    state.graph,
    nodeId,
    'quintessence',
    ctx,
    state.effectStates,
  );

  if (preventLoss.length === 0) return totalDelta;

  const chosen = preventLoss[0];
  const preventedAmount = Math.min(Math.abs(totalDelta), chosen.amount ?? Math.abs(totalDelta));
  if (preventedAmount <= 0) return totalDelta;

  if (chosen.consumeOnPrevent) {
    const attachmentNode = state.graph.getNode(chosen.attachmentId);
    const attachmentCategory =
      (attachmentNode?.properties.subcategory as string | undefined)
      ?? attachmentNode?.type
      ?? 'attachment';

    consumePreventLossAttachment(state, chosen.attachmentId);

    if (runtime) {
      recordBalanceEvent(runtime, {
        tick: state.tick,
        kind: 'attachment_changed',
        agentId: nodeId,
        sourceSystem: 'attachment',
        attachmentId: chosen.attachmentId,
        attachmentCategory,
        attachmentOperation: 'removed',
      });
    }
  }

  return totalDelta + preventedAmount;
}

/**
 * Consume all pending QuintessenceEvents, apply passive regen, and check for dissolution.
 *
 * Steps:
 * 1. Accumulate deltas per target from pendingQuintessenceEvents
 * 2. Apply accumulated deltas (clamped 0-1)
 * 3. Passive regeneration for all entities with quintessence in (0, 1.0)
 * 4. Zero-state dissolution check — emit dissolution_event TickEvent
 * 5. Clear pendingQuintessenceEvents
 *
 * Fail-soft: missing quintessence defaults to 1.0; unknown node IDs are skipped.
 * Graph nodes are mutated via updateNode following the established pattern in this codebase.
 */
export function phaseQuintessence(state: GameState, runtime?: SimulationRuntime): Partial<GameState> {
  const events = state.pendingQuintessenceEvents ?? [];
  const newTickEvents: TickEvent[] = [...state.tickEvents];
  const graph = state.graph;

  // ── Step 1: Accumulate deltas per target ─────────────────────────────
  // THR-1539 (THR-1530 §3) — a spell's price is accumulated apart from harm, so a
  // ward (`prevent_loss`) covers harm only: a warded caster still pays for the
  // spell. Every other source settles exactly as before.
  const deltaMap = new Map<string, number>();
  const priceMap = new Map<string, number>();
  for (const evt of events) {
    // Every target keys `deltaMap` at its first event, so settlement order is unchanged.
    if (!deltaMap.has(evt.targetNodeId)) deltaMap.set(evt.targetNodeId, 0);
    const bucket = evt.source === QUINTESSENCE_SPELL_PRICE_SOURCE ? priceMap : deltaMap;
    bucket.set(evt.targetNodeId, (bucket.get(evt.targetNodeId) ?? 0) + evt.delta);
  }

  // ── Step 2: Apply accumulated deltas ─────────────────────────────────
  for (const [nodeId, totalDelta] of deltaMap) {
    const node = graph.getNode(nodeId);
    if (!node) continue; // fail-soft: unknown node

    const adjustedDelta = applyQuintessenceLossPrevention(state, nodeId, totalDelta, runtime)
      + (priceMap.get(nodeId) ?? 0);
    const current = (node.properties.quintessence ?? QUINTESSENCE_DEFAULT) as number;
    const max = (node.properties.quintessenceMax ?? QUINTESSENCE_MAX_DEFAULT) as number;
    const updated = Math.max(0, Math.min(max, current + adjustedDelta));

    // Phase 2: Capture threshold state before and after for transition detection
    const stateBefore = getQuintessenceThresholdState(node);
    graph.updateNode(nodeId, { properties: { quintessence: updated } });
    const nodeAfter = graph.getNode(nodeId);
    const stateAfter = nodeAfter ? getQuintessenceThresholdState(nodeAfter) : stateBefore;

    // Balance telemetry: quintessence_changed (from pending events — player/encounter driven)
    if (runtime && adjustedDelta !== 0) {
      recordBalanceEvent(runtime, {
        tick: state.tick,
        kind: 'quintessence_changed',
        agentId: nodeId,
        sourceSystem: 'quintessence',
        quintessenceBefore: current,
        quintessenceAfter: updated,
        quintessenceDelta: updated - current,
        quintessenceReason: 'pending_event',
      });
    }

    // Phase 2: Emit threshold transition telemetry when state changes
    if (runtime && stateAfter !== stateBefore) {
      recordBalanceEvent(runtime, {
        tick: state.tick,
        kind: 'state_transition',
        agentId: nodeId,
        sourceSystem: 'quintessence',
        transitionType: `threshold_${stateBefore}_to_${stateAfter}`,
        quintessenceAfter: updated,
      });
    }
  }

  // ── Step 3 & 4: Passive regen + dissolution check ────────────────────
  // Iterate all quintessence-bearing node types (actor, location)
  for (const nodeType of QUINTESSENCE_NODE_TYPES) {
    const nodes = graph.getNodesByType(nodeType);
    for (const node of nodes) {
      // Only process nodes that have quintessence set (initialized entities)
      if (node.properties.quintessence == null) continue;

      let q = node.properties.quintessence as number;
      const max = (node.properties.quintessenceMax ?? QUINTESSENCE_MAX_DEFAULT) as number;

      // Phase 2: Passive regen toward quintessenceMax (not fixed 1.0)
      // 2026-12-10 — losses a mortal carries hold the refill short (`lossWear.ts`),
      // and that wear eases a little with every tick of rest.
      const wear = lossWearOf(node);
      if (wear > 0) graph.updateNode(node.id, { properties: { [LOSS_WEAR_PROPERTY]: easedWear(wear) } });
      const ceiling = regenCeiling(node, max);
      if (q > QUINTESSENCE_THRESHOLDS.DISSOLUTION && q < ceiling) {
        const qBefore = q;
        q = Math.min(ceiling, q + QUINTESSENCE_PASSIVE_REGEN);
        graph.updateNode(node.id, { properties: { quintessence: q } });

        // Phase 2 fix: Emit telemetry for passive regen so recovery metrics are accurate.
        // Without this, quintessence_recovery_per_100_ticks only counts event-driven gains.
        if (runtime && q !== qBefore) {
          recordBalanceEvent(runtime, {
            tick: state.tick,
            kind: 'quintessence_changed',
            agentId: node.id,
            sourceSystem: 'quintessence',
            quintessenceBefore: qBefore,
            quintessenceAfter: q,
            quintessenceDelta: q - qBefore,
            quintessenceReason: 'passive_regen',
          });
        }
      }

      // Dissolution check (after regen — regen does not rescue entities already at 0)
      // THR-1602: once only — a node stays at 0 after dissolving, and without
      // this guard every later tick re-announced it (the doubled chronicle line).
      if (q <= QUINTESSENCE_THRESHOLDS.DISSOLUTION && node.properties.dissolved !== true) {
        // Re-read from graph after potential regen update
        const updatedNode = graph.getNode(node.id)!;
        const finalQ = updatedNode.properties.quintessence as number;
        if (finalQ <= QUINTESSENCE_THRESHOLDS.DISSOLUTION) {
          const category = (node.type as string) ?? 'default';
          const rule = ZERO_STATE_RULES[category] ?? ZERO_STATE_RULES['default'];
          const nodeName = (node.name ?? node.id) as string;
          newTickEvents.push({
            id: `dissolution_${node.id}_t${state.tick}`,
            type: 'dissolution_event',
            tick: state.tick,
            message: `${nodeName} has dissolved. ${ZERO_STATE_RULE_PROSE[rule] ?? ZERO_STATE_RULE_PROSE.removal}`,
            significance: 1.0,
          });
          // Mark as dissolved — do not remove from graph (fail-soft: let downstream handle)
          graph.updateNode(node.id, { properties: { dissolved: true } });

          // Balance telemetry: state_transition (dissolution)
          if (runtime) {
            recordBalanceEvent(runtime, {
              tick: state.tick,
              kind: 'state_transition',
              agentId: node.id,
              sourceSystem: 'quintessence',
              transitionType: 'dissolved',
              quintessenceAfter: finalQ,
            });
          }
        }
      }

      // THR-773: reconcile the broken-mortal stamp against the ratio this phase
      // just settled. Folded into the walk the phase already does — no second
      // pass over the actor set (NFP #7).
      //
      // `reconcileBrokenState` emits only on an actual crossing, so this is
      // transition-fired, never one trace per agent per tick. It runs whether or
      // not `BROKEN_GATE_ENABLED` is set: the stamp and the telemetry accrue
      // from the start, so WS5 flips the gate onto a populated history rather
      // than a blank one.
      //
      // It takes the id, not `node`: the regen branch above may already have
      // called `updateNode`, which replaces the map entry rather than mutating
      // it, so `node` can be stale by this line. The helper re-reads.
      if (nodeType === 'actor') {
        reconcileBrokenState(graph, node.id, state.tick, runtime);
      }
    }
  }

  return {
    tickEvents: newTickEvents,
    pendingQuintessenceEvents: [],
  };
}
