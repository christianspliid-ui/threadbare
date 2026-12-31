/**
 * Nudge detection escalation — THR-1690.
 *
 * A committed card's `detectionDelta` writes regional pressure through
 * `applyRawDetectionDelta`. Before THR-1690 that write stopped there: the
 * crossing-and-seed block (`recordDetectionCrossings`) had lost its only caller
 * with the retired choice-commit loop (THR-964), so no amount of nudge attention
 * ever traced a `detection_threshold_crossed` or planted a `shadow.rival_strike`.
 *
 * These tests drive the **real** dispatcher across all three bands, threading the
 * returned state from one hand to the next exactly as the aftermath phase does.
 */

import { DETECTION_THRESHOLD_NOTICE } from '../../../data/encounter-experience-constants';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { WorldGraph } from '../../graph';
import { dispatchNudgeCommitments } from '../nudgeDispatch';
import { clearTraces, enableTracing, disableTracing, getTraces } from '../../traceBuffer';
import { createSimulationRuntime, type SimulationRuntime } from '../../simulationRuntime';
import type { GameState } from '../../../types/gameState';
import type { ActionStep, StepNudge, UnifiedAction } from '../../../types/unifiedAction';

// Un-mocked: the strike is gated on the family having an encounter to resolve to,
// and THR-1703 authored one (`encounter.rival.hired_knives`), so every case below
// runs through the real gate. The closed gate is pinned in phaseDetectionPressure.test.ts.

const ACTOR = 'actor-hero';
const REGION = 'region-vale';
/** Four hands of this delta walk 0 → 0.3 → 0.6 → 0.9 → 1.0 (clamped): one band per hand after the first. */
const STEP_DELTA = 0.3;

function buildState(): GameState {
  const graph = new WorldGraph();
  graph.addNode({ id: ACTOR, type: 'actor', name: 'Hero', properties: { actorType: 'individual' } });
  // Region membership is the region's `contains` edge — the only location→region
  // linkage worldgen writes (THR-841). A `properties.regionId` stamp has no
  // production writer, so a fixture built on it tests a world that never exists.
  graph.addNode({ id: REGION, type: 'region', name: 'The Vale', properties: {} });
  graph.addNode({
    id: 'loc-hold',
    type: 'location',
    name: 'The Hold',
    // A town: the rival strike (`encounter.rival.hired_knives`) lands at rural,
    // urban and wayside Locations only, and the planter checks where the mortal stands.
    properties: { hexCol: 4, hexRow: 4, locationSubtype: 'town' },
  });
  graph.addEdge({ id: 'vale_contains_hold', source: REGION, target: 'loc-hold', type: 'contains', properties: {} });
  graph.addEdge({ id: 'hero_at_hold', source: ACTOR, target: 'loc-hold', type: 'located_at', properties: {} });
  return {
    tick: 50, seed: 42, graph,
    unifiedActions: [], hiddenMarks: [], emittedOmens: [],
    regionalDetectionPressure: [],
  } as unknown as GameState;
}

function makeAction(actorId: string | undefined = ACTOR): UnifiedAction {
  return {
    actionId: 'ua_test', actorId, templateId: 'enc.test', targetId: actorId,
    scale: 'personal', source: 'agent',
    startTick: 1, currentStep: 0, stepProgress: 1, stepDuration: 1,
    resolved: true, outcome: 'success', stepOutcomes: [],
  } as unknown as UnifiedAction;
}

function card(detectionDelta: number): StepNudge {
  return {
    id: `card.detect.${detectionDelta}`,
    name: 'Test Card',
    essenceCost: 2,
    forecastDelta: 0.05,
    effectLine: 'It draws the eye.',
    costs: { detectionDelta },
  } as StepNudge;
}

function play(state: GameState, delta: number, tick: number, runtime: SimulationRuntime, actorId?: string): GameState {
  const c = card(delta);
  const step = { nudges: [c] } as Pick<ActionStep, 'nudges'>;
  return dispatchNudgeCommitments(state, makeAction(actorId), step, [c.id], tick, runtime).state;
}

function crossings(): string[] {
  return getTraces()
    .filter((t) => t.category === 'detection_threshold_crossed')
    .map((t) => (t as { thresholdCrossed?: string }).thresholdCrossed ?? '?');
}

describe('nudge detection pressure escalates (THR-1690)', () => {
  let runtime: SimulationRuntime;
  beforeEach(() => { clearTraces(); enableTracing(); runtime = createSimulationRuntime(); });
  afterEach(() => { clearTraces(); disableTracing(); });

  it('traces one crossing per band and plants one rival strike at the encounter band', () => {
    let state = buildState();
    state = play(state, STEP_DELTA, 50, runtime);
    expect(crossings()).toEqual([]);
    state = play(state, STEP_DELTA, 51, runtime);
    expect(crossings()).toEqual(['notice']);
    state = play(state, STEP_DELTA, 52, runtime);
    expect(crossings()).toEqual(['notice', 'turn']);
    expect(state.pendingEncounterSeeds ?? []).toHaveLength(0);
    state = play(state, STEP_DELTA, 53, runtime);
    expect(crossings()).toEqual(['notice', 'turn', 'encounter']);

    const seeds = state.pendingEncounterSeeds ?? [];
    expect(seeds).toHaveLength(1);
    expect(seeds[0].encounterFamily).toBe('shadow.rival_strike');
    expect(seeds[0].targetAgentId).toBe(ACTOR);
    expect(seeds[0].sourceEncounterId).toBe(`detection.escalation.${REGION}`);

    // 2026-12-31 — the strike spends the notice: the region falls back to "noticed"
    // (`STRIKE_SPENDS_NOTICE`), so the next loud play climbs again and plants no second strike.
    const after = (state.regionalDetectionPressure ?? []).find((r) => r.regionId === REGION)?.pressure;
    expect(after).toBeCloseTo(DETECTION_THRESHOLD_NOTICE);
    state = play(state, STEP_DELTA, 54, runtime);
    expect(crossings().filter((c) => c === 'encounter')).toHaveLength(1);
    expect(state.pendingEncounterSeeds ?? []).toHaveLength(1);
  });

  it('a lowering card (The Veil) crosses nothing', () => {
    let state = buildState();
    state = play(state, 0.9, 50, runtime);
    clearTraces();
    state = play(state, -0.5, 51, runtime);
    expect(crossings()).toEqual([]);
    expect(state.pendingEncounterSeeds ?? []).toHaveLength(0);
  });

  it('a jump across every band in one hand traces all three and seeds once', () => {
    const state = play(buildState(), 1, 50, runtime);
    expect(crossings()).toEqual(['notice', 'turn', 'encounter']);
    expect(state.pendingEncounterSeeds ?? []).toHaveLength(1);
  });

  it('leaves the seed queue untouched when no band is crossed', () => {
    const before = buildState();
    const after = play(before, 0.1, 50, runtime);
    expect(after.pendingEncounterSeeds).toBeUndefined();
  });

  it('with the rival strike authored, the real content gate plants the seed (THR-1703)', () => {
    const state = play(buildState(), 1, 50, runtime);
    expect(crossings()).toEqual(['notice', 'turn', 'encounter']);
    expect(state.pendingEncounterSeeds ?? []).toHaveLength(1);
    expect(state.pendingEncounterSeeds?.[0]?.encounterFamily).toBe('shadow.rival_strike');
    const encounterTrace = getTraces().find((t) => t.category === 'detection_threshold_crossed'
      && (t as { thresholdCrossed?: string }).thresholdCrossed === 'encounter');
    expect((encounterTrace as { seedSkipped?: string }).seedSkipped).toBeUndefined();
  });

  it('holds the strike back while the mortal stands where it cannot land (THR-1703)', () => {
    const state = buildState();
    state.graph.getNode('loc-hold')!.properties.locationSubtype = 'temple';
    const after = play(state, 1, 50, runtime);
    expect(crossings()).toEqual(['notice', 'turn', 'encounter']);
    expect(after.pendingEncounterSeeds ?? []).toHaveLength(0);
    const encounterTrace = getTraces().find((t) => t.category === 'detection_threshold_crossed'
      && (t as { thresholdCrossed?: string }).thresholdCrossed === 'encounter');
    expect((encounterTrace as { seedSkipped?: string }).seedSkipped).toBe('not_here');
  });

  it('a mortal outside any region writes the fallback bucket, which never escalates', () => {
    let state = buildState();
    state.graph.addNode({ id: 'loc-wild', type: 'location', name: 'Nowhere', properties: { hexCol: 9, hexRow: 9 } });
    state.graph.removeEdge('hero_at_hold');
    state.graph.addEdge({ id: 'hero_at_wild', source: ACTOR, target: 'loc-wild', type: 'located_at', properties: {} });
    state = play(state, 1, 50, runtime);
    expect(state.regionalDetectionPressure?.some((r) => r.regionId === 'unknown' && r.pressure === 1)).toBe(true);
    expect(crossings()).toEqual([]);
    expect(state.pendingEncounterSeeds ?? []).toHaveLength(0);
  });

  it('a mortal at a Place resolves to its parent Location’s region', () => {
    let state = buildState();
    state.graph.addNode({ id: 'place-cellar', type: 'location', name: 'The Cellar', properties: { parentLocationId: 'loc-hold' } });
    state.graph.removeEdge('hero_at_hold');
    state.graph.addEdge({ id: 'hero_at_cellar', source: ACTOR, target: 'place-cellar', type: 'located_at', properties: {} });
    state = play(state, 1, 50, runtime);
    expect(state.pendingEncounterSeeds?.[0]?.sourceEncounterId).toBe(`detection.escalation.${REGION}`);
  });
});
