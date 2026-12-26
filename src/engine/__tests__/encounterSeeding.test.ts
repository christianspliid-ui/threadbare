import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { WorldGraph } from '../graph';
import { evaluateEncounterSeeds, seedAnchorSubtype, seedQuerySite, seedTargetSubtype } from '../encounterSeeding';
import { STRATEGIC_CATALYST_REACTION_ID } from '../../data/strategic-action-constants';
import { applyEncounterAftermathReaction } from '../encounterAftermath';
import { createSimulationRuntime, type SimulationRuntime } from '../simulationRuntime';
import { clearTraces, enableTracing, disableTracing, getTraces } from '../traceBuffer';
import { resetUnifiedActionCounter } from '../unifiedActionLifecycle';
import type { GameState } from '../../types/gameState';
import type { PendingEncounterSeed, EncounterAftermathReaction, UnifiedAction } from '../../types/unifiedAction';

// Deterministic test RNG
function testRng(): () => number {
  let seed = 42;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function createMinimalGameState(overrides?: Partial<GameState>): GameState {
  const graph = new WorldGraph();
  graph.addNode({
    id: 'actor-1',
    type: 'actor',
    name: 'Ashara',
    properties: { actorType: 'individual' },
  });

  return {
    tick: 20,
    seed: 42,
    cycle: 1,
    phase: 'playing',
    graph,
    cosmology: {} as never,
    tiles: [],
    clock: {} as never,
    ascendantId: 'asc-1',
    essencePool: {} as never,
    mandateDefinition: null,
    mandateState: null,
    rivalDefinitions: [],
    rivalStates: [],
    doomDefinition: {} as never,
    doomClock: {} as never,
    tickEvents: [],
    recentEvents: [],
    chronicleEntries: [],
    stealthExposure: 0,
    visibilityMap: {} as never,
    familiarityMap: {} as never,
    culturalInsightMap: new Map(),
    agentKnowledge: new Map(),
    encounterProgress: [],
    actionsInProgress: [],
    unifiedActions: [],
    pendingEncounterSeeds: [],
    worldSoul: {} as never,
    echoDefinitions: [],
    echoStates: [],
    chronicle: {} as never,
    encounterNotifications: [],
    clearanceGateStates: new Map(),
    ...overrides,
  } as GameState;
}

function makeSeed(overrides?: Partial<PendingEncounterSeed>): PendingEncounterSeed {
  return {
    seedId: 'seed_test_1',
    sourceEncounterId: 'broker.quest.rival_shrine_betrayal',
    sourceReactionId: 'accept_react_spend_intelligence',
    encounterFamily: 'broker.quest',
    targetAgentId: 'actor-1',
    eligibleAfterTick: 30,
    priority: 1.0,
    seedLabel: 'Test encounter seed',
    plantedTick: 15,
    ...overrides,
  };
}

describe('evaluateEncounterSeeds', () => {
  beforeEach(() => {
    resetUnifiedActionCounter();
  });

  it('returns state unchanged when pendingEncounterSeeds is empty', () => {
    const state = createMinimalGameState({ pendingEncounterSeeds: [] });
    const result = evaluateEncounterSeeds(state, 50, testRng());
    expect(result).toBe(state);
  });

  it('returns state unchanged when pendingEncounterSeeds is undefined', () => {
    const state = createMinimalGameState({ pendingEncounterSeeds: undefined });
    const result = evaluateEncounterSeeds(state, 50, testRng());
    expect(result).toBe(state);
  });

  it('keeps seeds that are not yet eligible (tick < eligibleAfterTick)', () => {
    const seed = makeSeed({ eligibleAfterTick: 100 });
    const state = createMinimalGameState({ pendingEncounterSeeds: [seed] });
    const result = evaluateEncounterSeeds(state, 50, testRng());

    // No events should be emitted
    expect(result.tickEvents).toHaveLength(0);
    // Seed should remain pending
    expect(result.pendingEncounterSeeds).toHaveLength(1);
    expect(result.pendingEncounterSeeds![0].seedId).toBe('seed_test_1');
  });

  it('returns state identity when no seeds are eligible', () => {
    const seed = makeSeed({ eligibleAfterTick: 100 });
    const state = createMinimalGameState({ pendingEncounterSeeds: [seed] });
    const result = evaluateEncounterSeeds(state, 50, testRng());

    // When no eligible seeds, should return the original state object
    expect(result).toBe(state);
  });

  it('spawns a unified action when seed has templateId and template exists', () => {
    // Use a real template ID from the registry
    const seed = makeSeed({
      templateId: 'broker.quest.rival_shrine_betrayal',
      eligibleAfterTick: 20,
      encounterFamily: undefined,
    });
    const state = createMinimalGameState({ pendingEncounterSeeds: [seed] });
    const result = evaluateEncounterSeeds(state, 25, testRng());

    // Should have created an action
    expect(result.unifiedActions.length).toBeGreaterThan(0);
    const newAction = result.unifiedActions[result.unifiedActions.length - 1];
    expect(newAction.actorId).toBe('actor-1');
    expect(newAction.templateId).toBe('broker.quest.rival_shrine_betrayal');
    expect(newAction.source).toBe('system');

    // Seed should be consumed (removed from pending)
    expect(result.pendingEncounterSeeds).toHaveLength(0);

    // Should emit a spawn event
    const spawnEvent = result.tickEvents.find(e => e.id.includes('_spawned'));
    expect(spawnEvent).toBeDefined();
    expect(spawnEvent!.message).toBe(`${seed.seedLabel}.`);
    expect(spawnEvent!.actorId).toBe('actor-1');
  });

  it('keeps seed for next tick when agent is busy (has active action)', () => {
    const seed = makeSeed({
      templateId: 'broker.quest.rival_shrine_betrayal',
      eligibleAfterTick: 20,
      encounterFamily: undefined,
    });
    const busyAction: UnifiedAction = {
      actionId: 'ua_busy',
      actorId: 'actor-1',
      templateId: 'some.other.action',
      targetId: 'target-1',
      scale: 'personal',
      source: 'agent',
      startTick: 18,
      currentStep: 0,
      stepProgress: 1,
      stepDuration: 5,
      resolved: false,
      stepOutcomes: [],
    };
    const state = createMinimalGameState({
      pendingEncounterSeeds: [seed],
      unifiedActions: [busyAction],
    });
    const result = evaluateEncounterSeeds(state, 25, testRng());

    // Seed should remain pending (agent is busy)
    expect(result.pendingEncounterSeeds).toHaveLength(1);
    expect(result.pendingEncounterSeeds![0].seedId).toBe('seed_test_1');

    // No new actions spawned
    expect(result.unifiedActions).toHaveLength(1); // only the existing busy action
  });

  it('emits fail-soft event when seed has templateId but template not found', () => {
    const seed = makeSeed({
      templateId: 'nonexistent.template.id',
      eligibleAfterTick: 20,
      encounterFamily: undefined,
    });
    const state = createMinimalGameState({ pendingEncounterSeeds: [seed] });
    const result = evaluateEncounterSeeds(state, 25, testRng());

    // Seed should be consumed (fail-soft — removed, not retried)
    expect(result.pendingEncounterSeeds).toHaveLength(0);

    // Should emit an expired event
    const expiredEvent = result.tickEvents.find(e => e.id.includes('_expired'));
    expect(expiredEvent).toBeDefined();
    expect(expiredEvent!.message).toContain('withered');
    expect(expiredEvent!.significance).toBe(0.3);
  });

  // THR-697 (Slice D): family-only seeds now draw a concrete template and spawn a real
  // encounter (was: emit an advisory "stirring" narrative event in v1).
  it('spawns a family-matched encounter when seed has encounterFamily only (Slice D)', () => {
    const seed = makeSeed({
      templateId: undefined,
      encounterFamily: 'broker.quest',
      eligibleAfterTick: 20,
    });
    const state = createMinimalGameState({ pendingEncounterSeeds: [seed] });
    const result = evaluateEncounterSeeds(state, 25, testRng());

    // Seed should be consumed
    expect(result.pendingEncounterSeeds).toHaveLength(0);

    // A real action spawned from a matched broker.quest.* template
    expect(result.unifiedActions.length).toBeGreaterThan(0);
    const spawned = result.unifiedActions[result.unifiedActions.length - 1];
    expect(spawned.templateId.startsWith('broker.quest.')).toBe(true);
    expect(spawned.actorId).toBe('actor-1');
    expect(spawned.source).toBe('system');

    // The drawn scene is not the story the label tells: the label is reported as told out of
    // sight, and the action is marked so its header does not claim an earlier choice comes due.
    const spawnEvent = result.tickEvents.find(e => e.id.includes('_spawned'));
    expect(spawnEvent?.message).toBe(`Out of sight, it went on: ${seed.seedLabel}.`);
    expect(spawned.seedLabelTellsAnotherStory).toBe(true);
  });

  it('keeps the label on a family-drawn scene when the author says any of the family tells it', () => {
    const seed = makeSeed({ templateId: undefined, encounterFamily: 'broker.quest', eligibleAfterTick: 20, labelFitsFamily: true });
    const state = createMinimalGameState({ pendingEncounterSeeds: [seed] });
    const result = evaluateEncounterSeeds(state, 25, testRng());

    const spawned = result.unifiedActions[result.unifiedActions.length - 1];
    expect(spawned.seedLabelTellsAnotherStory).toBeUndefined();
    expect(result.tickEvents.find(e => e.id.includes('_spawned'))?.message).toBe(`${seed.seedLabel}.`);
  });

  it('never prints a token only the first scene could fill', () => {
    const seed = makeSeed({
      templateId: undefined, encounterFamily: 'broker.quest', eligibleAfterTick: 20, seedLabel: '{cast:tessaly} keeps watch',
    });
    const result = evaluateEncounterSeeds(createMinimalGameState({ pendingEncounterSeeds: [seed] }), 25, testRng());
    expect(result.tickEvents.map(e => e.message).join(' ')).not.toMatch(/[{}]/);
  });

  it('drops a scene an earned name brought once the mortal is known for the opposite', () => {
    const seed = makeSeed({
      seedId: 'seed_name_actor-1', templateId: 'reputation.stone.the_stones_judgement', encounterFamily: undefined, eligibleAfterTick: 20,
    });
    const state = createMinimalGameState({ pendingEncounterSeeds: [seed] });
    const turned = 'trait.reputation.stone.negative';
    state.graph.addNode({ id: turned, type: 'trait', name: 'Immovable Tyrant', properties: {} });
    state.graph.addEdge({ id: 'e-turned', source: 'actor-1', target: turned, type: 'has_trait', properties: { level: 1 } });

    const result = evaluateEncounterSeeds(state, 25, testRng());
    expect(result.unifiedActions).toHaveLength(0);
    expect(result.pendingEncounterSeeds).toHaveLength(0);
  });

  it('never draws a family scene written for a reputation the mortal does not have', () => {
    const seed = makeSeed({ templateId: undefined, encounterFamily: 'reputation.iron', eligibleAfterTick: 20 });
    const state = createMinimalGameState({ pendingEncounterSeeds: [seed] });
    const result = evaluateEncounterSeeds(state, 25, testRng());
    expect(result.unifiedActions).toHaveLength(0);
  });

  // THR-697 (Slice D): a family that resolves to zero eligible templates takes the
  // withered narrative fallback. Since 2026-12-06 its sentence tells the premise and
  // never prints the family id, which is not a word the player knows.
  it('falls back to the withered narrative event when the family has no eligible template', () => {
    const seed = makeSeed({
      templateId: undefined,
      encounterFamily: 'zzz.no_such_family',
      eligibleAfterTick: 20,
    });
    const state = createMinimalGameState({ pendingEncounterSeeds: [seed] });
    const result = evaluateEncounterSeeds(state, 25, testRng());

    // Seed consumed, no action spawned
    expect(result.pendingEncounterSeeds).toHaveLength(0);
    expect(result.unifiedActions).toHaveLength(0);

    const familyEvent = result.tickEvents.find(e => e.id.includes('_family_ready'));
    expect(familyEvent).toBeDefined();
    expect(familyEvent!.message).not.toContain('zzz.no_such_family');
    expect(familyEvent!.message).toBe(`Out of sight, it went on: ${seed.seedLabel}.`);
    expect(familyEvent!.significance).toBe(0.55);
    expect(familyEvent!.actorId).toBe('actor-1');
  });

  it('family match is deterministic for a fixed seed (same rng ⇒ same pick)', () => {
    const seedA = makeSeed({ seedId: 'seed_det_a', templateId: undefined, encounterFamily: 'broker.quest', eligibleAfterTick: 20 });
    const seedB = makeSeed({ seedId: 'seed_det_b', templateId: undefined, encounterFamily: 'broker.quest', eligibleAfterTick: 20 });
    const stateA = createMinimalGameState({ pendingEncounterSeeds: [seedA] });
    const stateB = createMinimalGameState({ pendingEncounterSeeds: [seedB] });

    const resultA = evaluateEncounterSeeds(stateA, 25, testRng());
    const resultB = evaluateEncounterSeeds(stateB, 25, testRng());

    const pickA = resultA.unifiedActions[resultA.unifiedActions.length - 1].templateId;
    const pickB = resultB.unifiedActions[resultB.unifiedActions.length - 1].templateId;
    expect(pickA).toBe(pickB);
  });

  it('emits fail-soft expired event when seed has neither templateId nor family', () => {
    const seed = makeSeed({
      templateId: undefined,
      encounterFamily: undefined,
      eligibleAfterTick: 20,
    });
    const state = createMinimalGameState({ pendingEncounterSeeds: [seed] });
    const result = evaluateEncounterSeeds(state, 25, testRng());

    // Seed should be consumed
    expect(result.pendingEncounterSeeds).toHaveLength(0);

    // Should emit an expired event
    const expiredEvent = result.tickEvents.find(e => e.id.includes('_expired'));
    expect(expiredEvent).toBeDefined();
    expect(expiredEvent!.message).toContain('withered');
    expect(expiredEvent!.actorId).toBe('actor-1');
  });

  it('correctly partitions multiple seeds with mixed eligibility', () => {
    const eligibleFamilySeed = makeSeed({
      seedId: 'seed_eligible_family',
      encounterFamily: 'shadow.quest',
      templateId: undefined,
      eligibleAfterTick: 20,
    });
    const notYetEligibleSeed = makeSeed({
      seedId: 'seed_not_yet',
      eligibleAfterTick: 100,
    });
    const eligibleExpiredSeed = makeSeed({
      seedId: 'seed_eligible_expired',
      templateId: undefined,
      encounterFamily: undefined,
      eligibleAfterTick: 10,
    });

    const state = createMinimalGameState({
      pendingEncounterSeeds: [eligibleFamilySeed, notYetEligibleSeed, eligibleExpiredSeed],
    });
    const result = evaluateEncounterSeeds(state, 50, testRng());

    // Only the not-yet-eligible seed should remain
    expect(result.pendingEncounterSeeds).toHaveLength(1);
    expect(result.pendingEncounterSeeds![0].seedId).toBe('seed_not_yet');

    // Should have emitted events for both eligible seeds
    expect(result.tickEvents).toHaveLength(2);
    const familyEvent = result.tickEvents.find(e => e.id.includes('seed_eligible_family'));
    const expiredEvent = result.tickEvents.find(e => e.id.includes('seed_eligible_expired'));
    expect(familyEvent).toBeDefined();
    expect(expiredEvent).toBeDefined();
  });

  it('populates recentEvents alongside tickEvents', () => {
    // Withered family (no eligible template) still records the narrative beat in recentEvents.
    const seed = makeSeed({
      templateId: undefined,
      encounterFamily: 'zzz.no_such_family',
      eligibleAfterTick: 20,
    });
    const state = createMinimalGameState({ pendingEncounterSeeds: [seed] });
    const result = evaluateEncounterSeeds(state, 25, testRng());

    expect(result.recentEvents).toHaveLength(1);
    expect(result.recentEvents[0].id).toContain('family_ready');
  });
});

// ─── THR-697 (Slice D): context inheritance ──────────────────────

describe('evaluateEncounterSeeds — context inheritance (THR-697 Slice D)', () => {
  beforeEach(() => { resetUnifiedActionCounter(); clearTraces(); enableTracing(); });
  afterEach(() => { clearTraces(); disableTracing(); });

  function stateWithOther(seed: PendingEncounterSeed): GameState {
    const state = createMinimalGameState({ pendingEncounterSeeds: [seed] });
    // A living "other" node the inherited target/binding can point at.
    state.graph.addNode({ id: 'actor-other', type: 'actor', name: 'Doran', properties: { actorType: 'individual' } });
    return state;
  }

  it('spawned follow-up carries the inherited target instead of self-targeting', () => {
    const seed = makeSeed({
      seedId: 'seed_inherit_target',
      templateId: 'broker.quest.rival_shrine_betrayal',
      encounterFamily: undefined,
      eligibleAfterTick: 20,
      inheritedTargetId: 'actor-other',
    });
    const state = stateWithOther(seed);
    const result = evaluateEncounterSeeds(state, 25, testRng());

    const spawned = result.unifiedActions[result.unifiedActions.length - 1];
    expect(spawned.targetId).toBe('actor-other'); // not self ('actor-1')

    const trace = getTraces().find(t => t.category === 'seed_context_inherited') as
      | { inheritedTargetId: string | null; bindingCount: number; droppedBindingCount: number } | undefined;
    expect(trace).toBeDefined();
    expect(trace!.inheritedTargetId).toBe('actor-other');
  });

  it('carries surviving inherited bindings and drops dead-node bindings', () => {
    const seed = makeSeed({
      seedId: 'seed_inherit_bindings',
      templateId: 'broker.quest.rival_shrine_betrayal',
      encounterFamily: undefined,
      eligibleAfterTick: 20,
      inheritedBindings: [
        { key: 'ally', nodeId: 'actor-other', kind: 'actor', delivery: 'pre-seeded', persistence: 'scene-only', reused: true },
        { key: 'ghost', nodeId: 'actor-dead', kind: 'actor', delivery: 'pre-seeded', persistence: 'scene-only', reused: true },
      ],
    });
    const state = stateWithOther(seed);
    const result = evaluateEncounterSeeds(state, 25, testRng());

    const spawned = result.unifiedActions[result.unifiedActions.length - 1];
    // The survivor leads; the dead one is gone. The scene's own cast may follow.
    expect(spawned.supportBindings![0].key).toBe('ally');
    expect(spawned.supportBindings!.some(b => b.key === 'ghost')).toBe(false);
    expect(spawned.supportBindings!.filter(b => b.key === 'ally')).toHaveLength(1);

    const trace = getTraces().find(t => t.category === 'seed_context_inherited') as
      | { bindingCount: number; droppedBindingCount: number } | undefined;
    expect(trace).toBeDefined();
    expect(trace!.bindingCount).toBe(1);
    expect(trace!.droppedBindingCount).toBe(1);
  });

  it('falls back to self-target when the inherited target is dead at spawn', () => {
    const seed = makeSeed({
      seedId: 'seed_inherit_dead_target',
      templateId: 'broker.quest.rival_shrine_betrayal',
      encounterFamily: undefined,
      eligibleAfterTick: 20,
      inheritedTargetId: 'actor-vanished',
    });
    const state = createMinimalGameState({ pendingEncounterSeeds: [seed] });
    const result = evaluateEncounterSeeds(state, 25, testRng());

    const spawned = result.unifiedActions[result.unifiedActions.length - 1];
    expect(spawned.targetId).toBe('actor-1'); // self-target fallback

    const trace = getTraces().find(t => t.category === 'seed_context_inherited') as
      | { inheritedTargetId: string | null } | undefined;
    expect(trace!.inheritedTargetId).toBeNull();
  });

  it('does not emit seed_context_inherited for a seed without inherited context', () => {
    const seed = makeSeed({
      seedId: 'seed_no_inherit',
      templateId: 'broker.quest.rival_shrine_betrayal',
      encounterFamily: undefined,
      eligibleAfterTick: 20,
    });
    const state = createMinimalGameState({ pendingEncounterSeeds: [seed] });
    evaluateEncounterSeeds(state, 25, testRng());

    expect(getTraces().some(t => t.category === 'seed_context_inherited')).toBe(false);
  });

  it('planting site copies target + bindings only when inheritContext is set', () => {
    const runtime = createSimulationRuntime();
    const state = createMinimalGameState({ pendingEncounterSeeds: [] });
    const action: UnifiedAction = {
      actionId: 'ua_inherit_plant',
      actorId: 'actor-1',
      templateId: 'broker.quest.rival_shrine_betrayal',
      targetId: 'actor-other',
      scale: 'personal',
      source: 'agent',
      startTick: 10,
      currentStep: 0,
      stepProgress: 1,
      stepDuration: 1,
      resolved: true,
      outcome: 'success',
      stepOutcomes: ['success'],
      supportBindings: [
        { key: 'ally', nodeId: 'actor-other', kind: 'actor', delivery: 'pre-seeded', persistence: 'scene-only', reused: true },
      ],
    };
    const reaction: EncounterAftermathReaction = {
      id: 'reaction_inherit',
      label: 'Inheriting reaction',
      effects: [
        { kind: 'encounter_seed', encounterFamily: 'broker.quest', delayTicks: 5, seedLabel: 'A favor is called in', inheritContext: true },
      ],
    };
    const { state: updated } = applyEncounterAftermathReaction(state, action, reaction, 20, runtime);
    const seed = updated.pendingEncounterSeeds![0];
    expect(seed.inheritedTargetId).toBe('actor-other');
    expect(seed.inheritedBindings).toHaveLength(1);
    expect(seed.inheritedBindings![0].key).toBe('ally');
  });

  it('planting site omits inherited context when inheritContext is unset', () => {
    const runtime = createSimulationRuntime();
    const state = createMinimalGameState({ pendingEncounterSeeds: [] });
    const action: UnifiedAction = {
      actionId: 'ua_no_inherit_plant',
      actorId: 'actor-1',
      templateId: 'broker.quest.rival_shrine_betrayal',
      targetId: 'actor-other',
      scale: 'personal',
      source: 'agent',
      startTick: 10,
      currentStep: 0,
      stepProgress: 1,
      stepDuration: 1,
      resolved: true,
      outcome: 'success',
      stepOutcomes: ['success'],
    };
    const reaction: EncounterAftermathReaction = {
      id: 'reaction_no_inherit',
      label: 'Non-inheriting reaction',
      effects: [
        { kind: 'encounter_seed', encounterFamily: 'broker.quest', delayTicks: 5, seedLabel: 'No inheritance' },
      ],
    };
    const { state: updated } = applyEncounterAftermathReaction(state, action, reaction, 20, runtime);
    const seed = updated.pendingEncounterSeeds![0];
    expect(seed.inheritedTargetId).toBeUndefined();
    expect(seed.inheritedBindings).toBeUndefined();
  });
});

describe('applyEncounterAftermathReaction with encounter_seed effect', () => {
  let runtime: SimulationRuntime;
  beforeEach(() => { runtime = createSimulationRuntime(); });
  it('plants a seed into pendingEncounterSeeds', () => {
    const state = createMinimalGameState({ pendingEncounterSeeds: [] });
    const action: UnifiedAction = {
      actionId: 'ua_test',
      actorId: 'actor-1',
      templateId: 'broker.quest.rival_shrine_betrayal',
      targetId: 'loc-1',
      scale: 'personal',
      source: 'agent',
      startTick: 10,
      currentStep: 1,
      stepProgress: 1,
      stepDuration: 1,
      resolved: true,
      outcome: 'success',
      stepOutcomes: ['success', 'success'],
    };
    const reaction: EncounterAftermathReaction = {
      id: 'test_reaction',
      label: 'Test reaction with seed',
      effects: [
        {
          kind: 'encounter_seed',
          encounterFamily: 'broker.quest',
          delayTicks: 15,
          priority: 1.2,
          seedLabel: 'The rival shrine confrontation',
        },
      ],
    };

    const { state: updated } = applyEncounterAftermathReaction(state, action, reaction, 20, runtime);

    // Seed should be added
    expect(updated.pendingEncounterSeeds).toHaveLength(1);
    const seed = updated.pendingEncounterSeeds![0];
    expect(seed.seedId).toContain('ua_test');
    expect(seed.seedId).toContain('test_reaction');
    expect(seed.sourceEncounterId).toBe('broker.quest.rival_shrine_betrayal');
    expect(seed.sourceReactionId).toBe('test_reaction');
    expect(seed.encounterFamily).toBe('broker.quest');
    expect(seed.targetAgentId).toBe('actor-1');
    expect(seed.eligibleAfterTick).toBe(35); // tick 20 + 15 delay
    expect(seed.priority).toBe(1.2);
    expect(seed.seedLabel).toBe('The rival shrine confrontation');
    expect(seed.plantedTick).toBe(20);

    // Should also emit a planted narrative event
    const plantedEvent = updated.tickEvents.find(e => e.id.includes('_planted'));
    expect(plantedEvent).toBeDefined();
    expect(plantedEvent!.message).toContain('This will come back');
    expect(plantedEvent!.message).toContain('The rival shrine confrontation');
  });

  it('appends seeds to existing pendingEncounterSeeds', () => {
    const existingSeed: PendingEncounterSeed = {
      seedId: 'seed_existing',
      sourceEncounterId: 'some.encounter',
      sourceReactionId: 'some_reaction',
      encounterFamily: 'some.family',
      targetAgentId: 'actor-1',
      eligibleAfterTick: 50,
      priority: 1.0,
      seedLabel: 'Existing seed',
      plantedTick: 5,
    };
    const state = createMinimalGameState({ pendingEncounterSeeds: [existingSeed] });
    const action: UnifiedAction = {
      actionId: 'ua_test_2',
      actorId: 'actor-1',
      templateId: 'test.template',
      targetId: 'loc-1',
      scale: 'personal',
      source: 'agent',
      startTick: 10,
      currentStep: 0,
      stepProgress: 1,
      stepDuration: 1,
      resolved: true,
      outcome: 'success',
      stepOutcomes: ['success'],
    };
    const reaction: EncounterAftermathReaction = {
      id: 'reaction_new',
      label: 'New reaction',
      effects: [
        {
          kind: 'encounter_seed',
          encounterFamily: 'new.family',
          delayTicks: 10,
          seedLabel: 'New seed',
        },
      ],
    };

    const { state: updated } = applyEncounterAftermathReaction(state, action, reaction, 20, runtime);
    expect(updated.pendingEncounterSeeds).toHaveLength(2);
    expect(updated.pendingEncounterSeeds![0].seedId).toBe('seed_existing');
    expect(updated.pendingEncounterSeeds![1].seedLabel).toBe('New seed');
  });

  it('uses targetAgentId from effect when provided', () => {
    const state = createMinimalGameState({ pendingEncounterSeeds: [] });
    const action: UnifiedAction = {
      actionId: 'ua_target_test',
      actorId: 'actor-1',
      templateId: 'test.template',
      targetId: 'loc-1',
      scale: 'personal',
      source: 'agent',
      startTick: 10,
      currentStep: 0,
      stepProgress: 1,
      stepDuration: 1,
      resolved: true,
      outcome: 'success',
      stepOutcomes: ['success'],
    };
    const reaction: EncounterAftermathReaction = {
      id: 'reaction_target',
      label: 'Targeted reaction',
      effects: [
        {
          kind: 'encounter_seed',
          targetAgentId: 'actor-other',
          encounterFamily: 'test.family',
          delayTicks: 10,
          seedLabel: 'Targeted seed',
        },
      ],
    };

    const { state: updated } = applyEncounterAftermathReaction(state, action, reaction, 20, runtime);
    expect(updated.pendingEncounterSeeds![0].targetAgentId).toBe('actor-other');
  });

  it('defaults priority to 1.0 when not provided', () => {
    const state = createMinimalGameState({ pendingEncounterSeeds: [] });
    const action: UnifiedAction = {
      actionId: 'ua_priority_test',
      actorId: 'actor-1',
      templateId: 'test.template',
      targetId: 'loc-1',
      scale: 'personal',
      source: 'agent',
      startTick: 10,
      currentStep: 0,
      stepProgress: 1,
      stepDuration: 1,
      resolved: true,
      outcome: 'success',
      stepOutcomes: ['success'],
    };
    const reaction: EncounterAftermathReaction = {
      id: 'reaction_default_priority',
      label: 'Default priority reaction',
      effects: [
        {

          kind: 'encounter_seed',
          encounterFamily: 'test.family',
          delayTicks: 10,
          seedLabel: 'Default priority seed',
        },
      ],
    };

    const { state: updated } = applyEncounterAftermathReaction(state, action, reaction, 20, runtime);
    expect(updated.pendingEncounterSeeds![0].priority).toBe(1.0);
  });
});

// ─── THR-143 Contract Tests: Causation Edge Wiring ───────────────

describe('THR-143 contract: causation edge wiring', () => {
  let runtime: SimulationRuntime;
  beforeEach(() => { resetUnifiedActionCounter(); clearTraces(); enableTracing(); runtime = createSimulationRuntime(); });
  afterEach(() => { clearTraces(); disableTracing(); });

  it('spawned action carries pendingCausationSourceEventId when seed has sourceEventNodeId', () => {
    const SOURCE_EVENT_ID = 'evt_actor-1_10_0';
    const seed = makeSeed({
      seedId: 'seed_caus_thr143',
      templateId: 'broker.quest.rival_shrine_betrayal',
      sourceEncounterId: 'broker.quest.rival_shrine_betrayal',
      sourceEventNodeId: SOURCE_EVENT_ID,
      eligibleAfterTick: 20,
      encounterFamily: undefined,
    });
    const state = createMinimalGameState({ pendingEncounterSeeds: [seed] });
    const result = evaluateEncounterSeeds(state, 25, testRng(), runtime);

    expect(result.unifiedActions.length).toBeGreaterThan(0);
    const spawnedAction = result.unifiedActions[result.unifiedActions.length - 1];
    expect(spawnedAction.pendingCausationSourceEventId).toBe(SOURCE_EVENT_ID);
    expect(spawnedAction.spawnedFromSeedId).toBe('seed_caus_thr143');
    expect(spawnedAction.spawnedFromSeedLabel).toBe('Test encounter seed');
  });

  it('spawned action has no causation marker when seed lacks sourceEventNodeId, but still names its seed', () => {
    const seed = makeSeed({
      templateId: 'broker.quest.rival_shrine_betrayal',
      eligibleAfterTick: 20,
      encounterFamily: undefined,
      // no sourceEventNodeId
    });
    const state = createMinimalGameState({ pendingEncounterSeeds: [seed] });
    const result = evaluateEncounterSeeds(state, 25, testRng(), runtime);

    expect(result.unifiedActions.length).toBeGreaterThan(0);
    const spawnedAction = result.unifiedActions[result.unifiedActions.length - 1];
    expect(spawnedAction.pendingCausationSourceEventId).toBeUndefined();
    // THR-1497: provenance is a fact about the action whether or not an event node
    // planted it; only the caused_by edge needs the source event.
    expect(spawnedAction.spawnedFromSeedId).toBe('seed_test_1');
    expect(spawnedAction.spawnedFromSeedLabel).toBe('Test encounter seed');
  });

  it('aftermath plants seed with sourceEventNodeId from action.eventNodeId', () => {
    const state = createMinimalGameState({ pendingEncounterSeeds: [] });
    const action: UnifiedAction = {
      actionId: 'ua_evt_test',
      actorId: 'actor-1',
      templateId: 'broker.quest.rival_shrine_betrayal',
      targetId: 'actor-1',
      scale: 'personal',
      source: 'agent',
      startTick: 10,
      currentStep: 0,
      stepProgress: 1,
      stepDuration: 1,
      resolved: false,
      stepOutcomes: [],
      eventNodeId: 'evt_actor-1_10_0',
    };
    const reaction: EncounterAftermathReaction = {
      id: 'test_evt_reaction',
      label: 'Test event node reaction',
      effects: [
        {
          kind: 'encounter_seed',
          encounterFamily: 'broker.quest',
          delayTicks: 10,
          seedLabel: 'Seeded from event node',
        },
      ],
    };

    const { state: updated } = applyEncounterAftermathReaction(state, action, reaction, 20, runtime);

    expect(updated.pendingEncounterSeeds).toHaveLength(1);
    expect(updated.pendingEncounterSeeds![0].sourceEventNodeId).toBe('evt_actor-1_10_0');
  });

  it('no caused_by edge created on discarded seed; trace has outcome discarded', () => {
    const seed = makeSeed({
      seedId: 'seed_caus_discard',
      templateId: undefined,
      encounterFamily: undefined,
      sourceEncounterId: 'some.source.enc',
      eligibleAfterTick: 20,
    });
    const state = createMinimalGameState({ pendingEncounterSeeds: [seed] });

    evaluateEncounterSeeds(state, 25, testRng(), runtime);

    const causedByEdges = state.graph.getEdgesByType('caused_by');
    expect(causedByEdges).toHaveLength(0);

    const traces = getTraces();
    const triggeredTraces = traces.filter(t => t.category === 'encounter_seed_triggered');
    expect(triggeredTraces).toHaveLength(1);
    if (triggeredTraces[0].category === 'encounter_seed_triggered') {
      expect(triggeredTraces[0].outcome).toBe('discarded');
    }
  });
});

// ─── The seed query site, end to end (THR-1488) ───────────────────────

/**
 * The live-proof half of slice 4's Done-when, constructed rather than waited for.
 *
 * These run the real `evaluateEncounterSeeds` against the real trace buffer and the real
 * template registry, and assert the `content.query_resolved` trace the seeding site emits.
 * Deliberately *not* a citation from an organic run: a query seed's resolution depends on
 * where its target happens to be standing, so whether a given seed fires on seed 42 at
 * tick N is luck, and a Done-when satisfied by luck is not satisfied.
 *
 * The organic behaviour was measured anyway and is recorded on the ticket: on seed 42 /
 * medium, aliased-family seeds (`mct.quest` → `#consortium_errand`) reach the query site
 * and trace `content.query_empty`, because their targets are not standing anywhere the
 * family's templates accept. That is the same nothing the prefix scan produced — now
 * visible, which is what made the seven dead `templateId`s findable in the first place.
 */
describe('the encounter_seed query site resolves and traces (THR-1488)', () => {
  beforeEach(() => { resetUnifiedActionCounter(); clearTraces(); enableTracing(); });
  afterEach(() => { clearTraces(); disableTracing(); });

  /** `broker.quest.rival_shrine_betrayal` — the one member of `#broker_errand`. */
  const BROKER_MEMBER = 'broker.quest.rival_shrine_betrayal';

  function querySeed(overrides: Partial<PendingEncounterSeed>): PendingEncounterSeed {
    return makeSeed({
      seedId: 'seed_query_proof',
      templateId: undefined,
      encounterFamily: undefined,
      eligibleAfterTick: 20,
      seedLabel: 'a proof of the query site',
      ...overrides,
    });
  }

  it('an authored query spawns a member of the family and traces the resolution', () => {
    const state = createMinimalGameState({
      pendingEncounterSeeds: [querySeed({ query: { kind: 'encounter_template', tags: ['#broker_errand'] } })],
    });
    const result = evaluateEncounterSeeds(state, 25, testRng());

    const spawned = result.unifiedActions[result.unifiedActions.length - 1];
    expect(spawned, 'the query resolved nothing — no action spawned').toBeDefined();
    expect(spawned.templateId).toBe(BROKER_MEMBER);
    // THR-1497: provenance rides every spawned action, causation source or not — the
    // durable record of the resolution once the trace ring has evicted the trace.
    expect(spawned.spawnedFromSeedId).toBe('seed_query_proof');
    expect(spawned.pendingCausationSourceEventId, 'no sourceEventNodeId, so no causation marker').toBeUndefined();

    const trace = getTraces().find(t => t.category === 'content.query_resolved') as
      undefined | { site: string; candidateCount: number; pickedId?: string };
    expect(trace, 'no content.query_resolved trace at the seed site').toBeDefined();
    expect(trace!.site).toBe('encounter_seed');
    expect(trace!.candidateCount).toBeGreaterThan(0);
    expect(trace!.pickedId).toBe(spawned.templateId);
  });

  it('a legacy family with an alias row takes the same path and traces the same site', () => {
    // The migration's live half: a *shipped* seed shape — `encounterFamily`, no query —
    // reaches the resolver through ENCOUNTER_FAMILY_TAGS and is indistinguishable at the
    // trace from an authored query. This is what makes the alias table a real rewrite
    // rather than a hopeful one.
    const state = createMinimalGameState({
      pendingEncounterSeeds: [querySeed({ encounterFamily: 'broker.quest' })],
    });
    const result = evaluateEncounterSeeds(state, 25, testRng());

    expect(result.unifiedActions[result.unifiedActions.length - 1]?.templateId).toBe(BROKER_MEMBER);
    const trace = getTraces().find(t => t.category === 'content.query_resolved') as
      undefined | { site: string };
    expect(trace, 'an aliased family did not reach the resolver').toBeDefined();
    expect(trace!.site).toBe('encounter_seed');
  });

  it('an empty query traces content.query_empty and withers rather than throwing', () => {
    const state = createMinimalGameState({
      pendingEncounterSeeds: [querySeed({ query: { kind: 'encounter_template', tags: ['#no_such_family'] } })],
    });
    const result = evaluateEncounterSeeds(state, 25, testRng());

    expect(result.unifiedActions).toHaveLength(0);
    const empty = getTraces().find(t => t.category === 'content.query_empty') as
      undefined | { site: string };
    expect(
      empty,
      'a hungry query site left no trace — the exact indistinguishability this slice removes',
    ).toBeDefined();
    expect(empty!.site).toBe('encounter_seed');

    // Fail-soft (NFP #4): the withered narrative event fires, and it says the
    // matter went on without the mortal rather than leaking `undefined` into player-facing prose.
    const withered = result.tickEvents.find(e => e.id === 'seed_query_proof_family_ready');
    expect(withered?.message).toMatch(/^Out of sight, it went on: /);
    expect(withered?.message).not.toContain('undefined');
  });

  it('a literal templateId still wins over a query on the same seed', () => {
    const state = createMinimalGameState({
      pendingEncounterSeeds: [querySeed({
        templateId: BROKER_MEMBER,
        query: { kind: 'encounter_template', tags: ['#delve'] },
      })],
    });
    const result = evaluateEncounterSeeds(state, 25, testRng());

    expect(result.unifiedActions[0].templateId).toBe(BROKER_MEMBER);
    // And the resolver was never asked. That is what "the literal wins" has to mean if a
    // migration is to land a query beside an id and delete the id a release later.
    expect(getTraces().some(t => t.category.startsWith('content.query'))).toBe(false);
  });
});

/**
 * The query site is the seed's provenance, not the resolver's address (THR-1497).
 *
 * One resolution site serves two planters. Before this, every seed traced as
 * `encounter_seed`, so `undertaking_catalyst` was a registered site nothing emitted —
 * the census could not see a catalyst resolve and the `catalyst_seeded` live claim
 * filtered on a site that never fired. The site now follows `sourceReactionId`.
 */
describe('a catalyst seed traces its own query site (THR-1497)', () => {
  beforeEach(() => { resetUnifiedActionCounter(); clearTraces(); enableTracing(); });
  afterEach(() => { clearTraces(); disableTracing(); });

  it('seedQuerySite reads the provenance: a catalyst is undertaking_catalyst, anything else is encounter_seed', () => {
    expect(seedQuerySite(makeSeed({ sourceReactionId: STRATEGIC_CATALYST_REACTION_ID }))).toBe('undertaking_catalyst');
    expect(seedQuerySite(makeSeed())).toBe('encounter_seed');
    expect(seedQuerySite(makeSeed({ sourceReactionId: 'strategic_catalys' }))).toBe('encounter_seed');
  });

  it('a seed a completed undertaking planted resolves at undertaking_catalyst, and an aftermath seed still at encounter_seed', () => {
    const catalyst: PendingEncounterSeed = makeSeed({
      seedId: 'catalyst_cell.create.place_actor-1_10',
      sourceEncounterId: 'cand-1',
      sourceReactionId: STRATEGIC_CATALYST_REACTION_ID,
      encounterFamily: undefined,
      query: { kind: 'encounter_template', tags: ['#broker_errand'] },
      eligibleAfterTick: 13,
      seedLabel: 'the wake of Build a place',
    });
    const aftermath: PendingEncounterSeed = makeSeed({
      seedId: 'seed_aftermath',
      encounterFamily: undefined,
      query: { kind: 'encounter_template', tags: ['#broker_errand'] },
      eligibleAfterTick: 13,
    });
    // Two actors, so both seeds spawn rather than the second being crowded out.
    const state = createMinimalGameState({ pendingEncounterSeeds: [catalyst, aftermath] });
    state.graph.addNode({ id: 'actor-2', type: 'actor', name: 'Bren', properties: { actorType: 'individual' } });
    state.pendingEncounterSeeds = [catalyst, { ...aftermath, targetAgentId: 'actor-2' }];

    evaluateEncounterSeeds(state, 25, testRng());

    const sites = getTraces()
      .filter(t => t.category === 'content.query_resolved')
      .map(t => (t as { site: string; templateId?: string }))
      .map(t => `${t.templateId}:${t.site}`)
      .sort();
    expect(sites).toEqual(['broker.quest.rival_shrine_betrayal:encounter_seed', 'cand-1:undertaking_catalyst']);
  });

  it('a target standing inside a Place is judged by the Location that contains it', () => {
    // `bf.quest.*` accepts town/city/capital. The actor stands in a market district —
    // a Place, `type: 'location'` with `parentLocationId`, carrying no subtype of its
    // own — inside a town. Before THR-1497 the raw `located_at` read returned no
    // subtype here and the family withered for a target exactly where it wanted them.
    const state = createMinimalGameState({
      pendingEncounterSeeds: [makeSeed({
        sourceReactionId: STRATEGIC_CATALYST_REACTION_ID,
        encounterFamily: undefined,
        query: { kind: 'encounter_template', tags: ['#fellowship_errand'] },
        eligibleAfterTick: 13,
      })],
    });
    state.graph.addNode({ id: 'town-1', type: 'location', name: 'Wraithwood', properties: { locationSubtype: 'town' } });
    state.graph.addNode({ id: 'town-1_sub_market', type: 'location', name: 'Market district', properties: { parentLocationId: 'town-1' } });
    state.graph.addEdge({ id: 'e-loc', type: 'located_at', source: 'actor-1', target: 'town-1_sub_market', properties: {} });
    expect(seedTargetSubtype(state.graph, 'actor-1')).toBe('town');

    const result = evaluateEncounterSeeds(state, 25, testRng());
    const spawned = result.unifiedActions[result.unifiedActions.length - 1];
    expect(spawned?.templateId, 'the family withered for a target inside a Place of a town').toMatch(/^bf\.quest\./);
    const trace = getTraces().find(t => t.category === 'content.query_resolved') as undefined | { site: string };
    expect(trace?.site).toBe('undertaking_catalyst');
  });

  it('a Place whose parent is dangling resolves to nowhere, and the gated family withers rather than throwing', () => {
    const state = createMinimalGameState({
      pendingEncounterSeeds: [makeSeed({
        sourceReactionId: STRATEGIC_CATALYST_REACTION_ID,
        encounterFamily: undefined,
        query: { kind: 'encounter_template', tags: ['#fellowship_errand'] },
        eligibleAfterTick: 13,
      })],
    });
    state.graph.addNode({ id: 'orphan_sub', type: 'location', name: 'A room', properties: { parentLocationId: 'no-such-town' } });
    state.graph.addEdge({ id: 'e-loc', type: 'located_at', source: 'actor-1', target: 'orphan_sub', properties: {} });
    expect(seedTargetSubtype(state.graph, 'actor-1')).toBeUndefined();
    const result = evaluateEncounterSeeds(state, 25, testRng());
    expect(result.unifiedActions).toHaveLength(0);
  });

  it('a hungry catalyst query is empty at undertaking_catalyst, so the census can tell a dead family from a dead site', () => {
    const state = createMinimalGameState({
      pendingEncounterSeeds: [makeSeed({
        sourceReactionId: STRATEGIC_CATALYST_REACTION_ID,
        encounterFamily: undefined,
        query: { kind: 'encounter_template', tags: ['#no_such_family'] },
        eligibleAfterTick: 13,
      })],
    });
    const result = evaluateEncounterSeeds(state, 25, testRng());
    expect(result.unifiedActions).toHaveLength(0);
    const empty = getTraces().find(t => t.category === 'content.query_empty') as undefined | { site: string };
    expect(empty?.site).toBe('undertaking_catalyst');
  });
});

describe('a catalyst is judged where the work stands, then where the actor does (THR-1511)', () => {
  beforeEach(() => { resetUnifiedActionCounter(); clearTraces(); enableTracing(); });
  afterEach(() => { clearTraces(); disableTracing(); });

  type QueryTrace = { site: string; judgedAt?: string; judgedAtLocationId?: string };
  const queryTrace = (category: 'content.query_resolved' | 'content.query_empty') =>
    getTraces().find(t => t.category === category) as undefined | QueryTrace;

  /** `bf.quest.*` accepts town/city/capital only — the seed-99 route repro's family shape. */
  function catalystSeed(overrides?: Partial<PendingEncounterSeed>): PendingEncounterSeed {
    return makeSeed({
      seedId: 'catalyst_cell.create.route_actor-1_10',
      sourceEncounterId: 'cand-1',
      sourceReactionId: STRATEGIC_CATALYST_REACTION_ID,
      encounterFamily: undefined,
      query: { kind: 'encounter_template', tags: ['#fellowship_errand'] },
      eligibleAfterTick: 13,
      seedLabel: 'the wake of Create a route',
      ...overrides,
    });
  }

  function worldWithActorAt(subtype: string, extra?: (state: GameState) => void): GameState {
    const state = createMinimalGameState();
    state.graph.addNode({ id: 'stand-1', type: 'location', name: 'Where they stand', properties: { locationSubtype: subtype } });
    state.graph.addEdge({ id: 'e-loc', type: 'located_at', source: 'actor-1', target: 'stand-1', properties: {} });
    extra?.(state);
    return state;
  }

  it('the wake of a road laid from a fort is offered in the town the road reaches', () => {
    // Before THR-1511 this withered: the actor stands at a fort, and no member of the
    // family accepts a fort. The seed now names the town, and the town is judged first.
    const state = worldWithActorAt('fort', s => {
      s.graph.addNode({ id: 'town-1', type: 'location', name: 'Wraithwood', properties: { locationSubtype: 'town' } });
    });
    state.pendingEncounterSeeds = [catalystSeed({ resolutionLocationId: 'town-1' })];
    expect(seedAnchorSubtype(state.graph, state.pendingEncounterSeeds[0])).toBe('town');

    const result = evaluateEncounterSeeds(state, 25, testRng());
    const spawned = result.unifiedActions[result.unifiedActions.length - 1];
    expect(spawned?.templateId, 'the family withered at the fort although the road reaches a town').toMatch(/^bf\.quest\./);
    expect(spawned?.spawnedFromSeedId).toBe('catalyst_cell.create.route_actor-1_10');
    const trace = queryTrace('content.query_resolved');
    expect(trace?.site).toBe('undertaking_catalyst');
    expect(trace?.judgedAt).toBe('resolution_anchor');
    expect(trace?.judgedAtLocationId).toBe('town-1');
  });

  it('an anchor inside a Place is judged by the Location that contains it, as the feet are', () => {
    const state = worldWithActorAt('fort', s => {
      s.graph.addNode({ id: 'town-1', type: 'location', name: 'Wraithwood', properties: { locationSubtype: 'town' } });
      s.graph.addNode({ id: 'town-1_sub_yard', type: 'location', name: 'Mason\'s yard', properties: { parentLocationId: 'town-1' } });
    });
    state.pendingEncounterSeeds = [catalystSeed({ resolutionLocationId: 'town-1_sub_yard' })];
    const result = evaluateEncounterSeeds(state, 25, testRng());
    expect(result.unifiedActions[result.unifiedActions.length - 1]?.templateId).toMatch(/^bf\.quest\./);
    expect(queryTrace('content.query_resolved')?.judgedAtLocationId).toBe('town-1');
  });

  it('a hamlet anchor is accepted, so the settlement a founding cell makes gets its own wake (THR-1515)', () => {
    // cell.create.location founds a hamlet and anchors its catalyst on it. Until
    // THR-1515 no #fellowship_errand member accepted one, so the anchor fell through
    // to the feet and, with the founder in the wild, withered. The actor stands at a
    // fort here so the pass cannot come from the feet.
    const state = worldWithActorAt('fort', s => {
      s.graph.addNode({ id: 'hamlet-1', type: 'location', name: 'Dun', properties: { locationSubtype: 'hamlet' } });
    });
    state.pendingEncounterSeeds = [catalystSeed({ resolutionLocationId: 'hamlet-1' })];
    const result = evaluateEncounterSeeds(state, 25, testRng());
    expect(result.unifiedActions[result.unifiedActions.length - 1]?.templateId).toBe('bf.quest.lay_foundation');
    const trace = queryTrace('content.query_resolved');
    expect(trace?.judgedAt).toBe('resolution_anchor');
    expect(trace?.judgedAtLocationId).toBe('hamlet-1');
  });

  it('an anchor the family rejects falls back to the feet, so a settlement-standing actor still gets the wake', () => {
    // The anchor is a fort (nothing in the family accepts one — the seed-99 shape from
    // THR-1511); the actor stands in a city. The old behaviour is the floor: the feet
    // are still tried. The rejected anchor was a hamlet until THR-1515 admitted one.
    const state = worldWithActorAt('city', s => {
      s.graph.addNode({ id: 'fort-1', type: 'location', name: 'Dun', properties: { locationSubtype: 'fort' } });
    });
    state.pendingEncounterSeeds = [catalystSeed({ resolutionLocationId: 'fort-1' })];
    const result = evaluateEncounterSeeds(state, 25, testRng());
    expect(result.unifiedActions[result.unifiedActions.length - 1]?.templateId).toMatch(/^bf\.quest\./);
    const trace = queryTrace('content.query_resolved');
    expect(trace?.judgedAt).toBe('target_location');
    expect(trace?.judgedAtLocationId).toBe('stand-1');
  });

  it('a dangling anchor is judged at the feet exactly as a seed with no anchor is', () => {
    const state = worldWithActorAt('town');
    state.pendingEncounterSeeds = [catalystSeed({ resolutionLocationId: 'razed-long-ago' })];
    expect(seedAnchorSubtype(state.graph, state.pendingEncounterSeeds[0])).toBeUndefined();
    const result = evaluateEncounterSeeds(state, 25, testRng());
    expect(result.unifiedActions[result.unifiedActions.length - 1]?.templateId).toMatch(/^bf\.quest\./);
    expect(queryTrace('content.query_resolved')?.judgedAt).toBe('target_location');
  });

  it('a seed without an anchor traces that it was judged at the feet', () => {
    const state = worldWithActorAt('town');
    state.pendingEncounterSeeds = [catalystSeed()];
    evaluateEncounterSeeds(state, 25, testRng());
    const trace = queryTrace('content.query_resolved');
    expect(trace?.judgedAt).toBe('target_location');
    expect(trace?.judgedAtLocationId).toBe('stand-1');
  });

  it('a wake that no place accepts still withers, traced empty at the last place tried', () => {
    const state = worldWithActorAt('fort', s => {
      s.graph.addNode({ id: 'fort-2', type: 'location', name: 'Hollow Watch', properties: { locationSubtype: 'fort' } });
    });
    state.pendingEncounterSeeds = [catalystSeed({ resolutionLocationId: 'fort-2' })];
    const result = evaluateEncounterSeeds(state, 25, testRng());
    expect(result.unifiedActions).toHaveLength(0);
    const empty = queryTrace('content.query_empty');
    expect(empty?.site).toBe('undertaking_catalyst');
    expect(empty?.judgedAt).toBe('target_location');
    expect(empty?.judgedAtLocationId).toBe('stand-1');
  });

  it('the draw is one rng call whichever place was judged — same seed, same pick', () => {
    const build = (anchor: string | undefined) => {
      const state = worldWithActorAt('town', s => {
        s.graph.addNode({ id: 'town-2', type: 'location', name: 'Elsewhere', properties: { locationSubtype: 'town' } });
      });
      state.pendingEncounterSeeds = [catalystSeed(anchor ? { resolutionLocationId: anchor } : {})];
      return evaluateEncounterSeeds(state, 25, testRng()).unifiedActions[0]?.templateId;
    };
    expect(build('town-2')).toBe(build(undefined));
  });
});

// ─── A sequel scene brings its own people ────────────────────────

describe('evaluateEncounterSeeds — a sequel scene binds its own cast', () => {
  beforeEach(() => { resetUnifiedActionCounter(); });

  /** The actor stands in a town with a gatehouse and one guard on duty. */
  function stateAtTheGate(seed: PendingEncounterSeed): GameState {
    const state = createMinimalGameState({ pendingEncounterSeeds: [seed] });
    const graph = state.graph;
    graph.addNode({ id: 'loc_town', type: 'location', name: 'Mock Town', properties: { locationSubtype: 'town' } });
    graph.addNode({
      id: 'loc_gatehouse', type: 'location', name: 'North Gatehouse',
      properties: {
        locationSubtype: 'encounter_support',
        sublocationTypeId: 'sublocation-type.gatehouse',
        parentLocationId: 'loc_town',
      },
    });
    graph.addEdge({ id: 'town_contains_gate', source: 'loc_town', target: 'loc_gatehouse', type: 'contains', properties: {} });
    graph.addNode({
      id: 'guard_1', type: 'actor', name: 'Town Guard',
      properties: { actorType: 'individual', spotlightTier: 'ambient', npcRole: 'guard', importance: 0, sphereAffinity: null },
    });
    graph.addEdge({ id: 'guard_at_gate', source: 'guard_1', target: 'loc_gatehouse', type: 'located_at', properties: {} });
    graph.addNode({ id: 'actor-other', type: 'actor', name: 'Doran', properties: { actorType: 'individual' } });
    graph.addEdge({ id: 'actor_at_town', source: 'actor-1', target: 'loc_town', type: 'located_at', properties: {} });
    return state;
  }

  it('casts the people the scene names, as a drawn scene would', () => {
    const seed = makeSeed({
      seedId: 'seed_cast', templateId: 'cg.quest.gate_duty', encounterFamily: undefined, eligibleAfterTick: 20,
    });
    const result = evaluateEncounterSeeds(stateAtTheGate(seed), 25, testRng());

    const spawned = result.unifiedActions[result.unifiedActions.length - 1];
    expect(spawned.templateId).toBe('cg.quest.gate_duty');
    const byKey = new Map((spawned.supportBindings ?? []).map(b => [b.key, b.nodeId]));
    expect(byKey.get('gatehouse')).toBe('loc_gatehouse');
    expect(byKey.get('gate_guard')).toBe('guard_1');
  });

  it('keeps an inherited person in the role they already hold', () => {
    const seed = makeSeed({
      seedId: 'seed_cast_inherit', templateId: 'cg.quest.gate_duty', encounterFamily: undefined, eligibleAfterTick: 20,
      inheritedBindings: [
        { key: 'gate_guard', nodeId: 'actor-other', kind: 'actor', delivery: 'pre-seeded', persistence: 'scene-only', reused: true },
      ],
    });
    const result = evaluateEncounterSeeds(stateAtTheGate(seed), 25, testRng());

    const spawned = result.unifiedActions[result.unifiedActions.length - 1];
    const guards = (spawned.supportBindings ?? []).filter(b => b.key === 'gate_guard');
    expect(guards).toHaveLength(1);
    expect(guards[0].nodeId).toBe('actor-other');
    expect((spawned.supportBindings ?? []).some(b => b.key === 'gatehouse')).toBe(true);
  });
});

// ─── A sequel never restages a story a watched mortal already told ──

describe('evaluateEncounterSeeds — a told story is not staged twice', () => {
  beforeEach(() => { resetUnifiedActionCounter(); clearTraces(); enableTracing(); });
  afterEach(() => { clearTraces(); disableTracing(); });

  function watchedState(seed: PendingEncounterSeed, told: number, watched = true): GameState {
    const state = createMinimalGameState({ pendingEncounterSeeds: [seed] });
    const actor = state.graph.getNode('actor-1')!;
    actor.properties = { ...actor.properties, familiarityRecord: { attemptCount: { [seed.templateId!]: told } } };
    if (watched) {
      state.graph.addNode({ id: 'asc-1', type: 'actor', name: 'The God', properties: { actorType: 'ascendant' } });
      state.graph.addEdge({
        id: 'thread_asc_actor', source: 'asc-1', target: 'actor-1', type: 'thread',
        properties: { courtPosition: 'the_first', attentionMode: 'pause' },
      });
    }
    return state;
  }
  const sequel = () => makeSeed({
    seedId: 'seed_again', templateId: 'broker.quest.rival_shrine_betrayal', encounterFamily: undefined,
    eligibleAfterTick: 20, seedLabel: 'A rival has paid to answer it',
  });

  it('tells it out of sight when the watched mortal has been through it', () => {
    const result = evaluateEncounterSeeds(watchedState(sequel(), 1), 25, testRng());

    expect(result.unifiedActions).toHaveLength(0);
    expect(result.pendingEncounterSeeds).toHaveLength(0);
    expect(result.tickEvents.some(e => e.message === 'Out of sight, it went on: A rival has paid to answer it.')).toBe(true);
    const trace = getTraces().find(t => t.category === 'encounter_seed_triggered') as { discardReason?: string } | undefined;
    expect(trace?.discardReason).toBe('already_told');
  });

  it('stages it the first time', () => {
    const result = evaluateEncounterSeeds(watchedState(sequel(), 0), 25, testRng());
    expect(result.unifiedActions).toHaveLength(1);
  });

  it('leaves a mortal nobody watches alone', () => {
    const result = evaluateEncounterSeeds(watchedState(sequel(), 1, false), 25, testRng());
    expect(result.unifiedActions).toHaveLength(1);
  });
});

// ─── The sequels an ending promised are scenes that open ───────────

describe('evaluateEncounterSeeds — promised sequels open as scenes', () => {
  beforeEach(() => { resetUnifiedActionCounter(); });

  it.each([
    'sequel.pilgrim.the_grandmothers_road',
    'sequel.oracle.the_third_scholar',
  ])('%s is staged for the mortal who was promised it', (templateId) => {
    const seed = makeSeed({ seedId: `seed_${templateId}`, templateId, encounterFamily: undefined, eligibleAfterTick: 20 });
    const state = createMinimalGameState({ pendingEncounterSeeds: [seed] });
    const result = evaluateEncounterSeeds(state, 25, testRng());

    const spawned = result.unifiedActions[result.unifiedActions.length - 1];
    expect(spawned?.templateId).toBe(templateId);
    expect(spawned?.actorId).toBe('actor-1');
    expect(result.pendingEncounterSeeds).toHaveLength(0);
  });
});

describe('evaluateEncounterSeeds — a staged sequel counts as a telling', () => {
  beforeEach(() => { resetUnifiedActionCounter(); });

  it('two seeds for the same story stage it once for a watched mortal', () => {
    const first = makeSeed({
      seedId: 'seed_knives_1', templateId: 'broker.quest.rival_shrine_betrayal', encounterFamily: undefined, eligibleAfterTick: 20,
    });
    const second = { ...first, seedId: 'seed_knives_2', eligibleAfterTick: 40 };
    const state = createMinimalGameState({ pendingEncounterSeeds: [first, second] });
    state.graph.addNode({ id: 'asc-1', type: 'actor', name: 'The God', properties: { actorType: 'ascendant' } });
    state.graph.addEdge({
      id: 'thread_asc_actor', source: 'asc-1', target: 'actor-1', type: 'thread',
      properties: { courtPosition: 'the_first', attentionMode: 'pause' },
    });

    const afterFirst = evaluateEncounterSeeds(state, 25, testRng());
    expect(afterFirst.unifiedActions).toHaveLength(1);
    // The first telling ends; the second promise comes due a season later.
    const later = evaluateEncounterSeeds({ ...afterFirst, unifiedActions: [] }, 45, testRng());
    expect(later.unifiedActions).toHaveLength(0);
    expect(later.tickEvents.some(e => e.message.startsWith('Out of sight, it went on:'))).toBe(true);
  });
});

// ─── A grudge family offers a story the mortal has not been told ───

describe('evaluateEncounterSeeds — a family seed prefers an untold member', () => {
  beforeEach(() => { resetUnifiedActionCounter(); });

  const RIVAL_FAMILY = [
    'encounter.rival.hired_knives',
    'rival.strike.the_story_got_here_first',
    'rival.strike.the_writ',
    'rival.strike.smoke_under_the_door',
  ];

  function watchedWithTold(told: readonly string[]): GameState {
    const seed = makeSeed({
      seedId: 'seed_grudge', templateId: undefined, encounterFamily: 'shadow.rival_strike', eligibleAfterTick: 20,
      seedLabel: 'The smuggler\'s people look for the one who turned them in',
    });
    const state = createMinimalGameState({ pendingEncounterSeeds: [seed] });
    const actor = state.graph.getNode('actor-1')!;
    actor.properties = {
      ...actor.properties,
      familiarityRecord: { attemptCount: Object.fromEntries(told.map(id => [id, 1])) },
    };
    state.graph.addNode({ id: 'asc-1', type: 'actor', name: 'The God', properties: { actorType: 'ascendant' } });
    state.graph.addEdge({
      id: 'thread_asc_actor', source: 'asc-1', target: 'actor-1', type: 'thread',
      properties: { courtPosition: 'the_first', attentionMode: 'pause' },
    });
    // Every grudge story answers in a town, so the mortal stands in one.
    state.graph.addNode({ id: 'loc_town', type: 'location', name: 'Mock Town', properties: { locationSubtype: 'town' } });
    state.graph.addEdge({ id: 'actor_in_town', source: 'actor-1', target: 'loc_town', type: 'located_at', properties: {} });
    return state;
  }

  it('stages the one grudge story left untold', () => {
    const untold = 'rival.strike.the_writ';
    const result = evaluateEncounterSeeds(watchedWithTold(RIVAL_FAMILY.filter(id => id !== untold)), 25, testRng());
    expect(result.unifiedActions[result.unifiedActions.length - 1]?.templateId).toBe(untold);
  });

  it('tells it out of sight once every grudge story has been told', () => {
    const result = evaluateEncounterSeeds(watchedWithTold(RIVAL_FAMILY), 25, testRng());
    expect(result.unifiedActions).toHaveLength(0);
    expect(result.tickEvents.some(e => e.message.startsWith('Out of sight, it went on:'))).toBe(true);
  });
});
