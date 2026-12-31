import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { WorldGraph } from '../../graph';
import { createSimulationRuntime } from '../../simulationRuntime';
import { clearTraces, enableTracing, disableTracing, getTraces } from '../../traceBuffer';
import { processAutonomousAftermath } from '../phaseAutonomousAftermath';
import type { GameState } from '../../../types/gameState';
import type { EncounterAftermathReaction, UnifiedAction } from '../../../types/unifiedAction';

const HEART_VICE: EncounterAftermathReaction = {
  id: 'betray',
  label: 'Betray the oath',
  effects: [{ kind: 'reputation_tally', key: 'heart.negative', delta: 1 }],
};
const HEART_VIRTUE: EncounterAftermathReaction = {
  id: 'keep',
  label: 'Keep the oath',
  effects: [{ kind: 'reputation_tally', key: 'heart.positive', delta: 1 }],
};

function makeAction(reactions: readonly EncounterAftermathReaction[]): UnifiedAction {
  return {
    actionId: 'ua-1',
    actorId: 'mortal-1',
    templateId: 'enc.test',
    targetId: 'mortal-1',
    scale: 'personal',
    source: 'agent',
    startTick: 1,
    currentStep: 0,
    stepProgress: 1,
    stepDuration: 1,
    resolved: true,
    outcome: 'success',
    stepOutcomes: [],
    aftermathSummary: {
      encounterId: 'enc.test',
      outcome: 'success',
      overview: 'o',
      changes: [],
      reactions,
    },
  };
}

function makeState(opts?: { profile?: Record<string, number>; threaded?: boolean }): GameState {
  const graph = new WorldGraph();
  graph.addNode({ id: 'asc-1', type: 'actor', name: 'God', properties: { actorType: 'individual' } });
  graph.addNode({
    id: 'mortal-1',
    type: 'actor',
    name: 'Kael',
    properties: {
      actorType: 'individual',
      ...(opts?.profile ? { axiologicalProfile: opts.profile } : {}),
    },
  });
  if (opts?.threaded) {
    graph.addEdge({ id: 't1', source: 'asc-1', target: 'mortal-1', type: 'thread', properties: { courtPosition: 'watched' } });
  }

  return {
    tick: 12,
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
    unifiedActions: [makeAction([HEART_VICE, HEART_VIRTUE])],
    archetypeDrift: [],
    worldSoul: {} as never,
    echoDefinitions: [],
    echoStates: [],
    chronicle: {} as never,
    encounterNotifications: [],
    clearanceGateStates: new Map(),
  } as unknown as GameState;
}

function tally(state: GameState, key: string): number {
  const t = state.graph.getNode('mortal-1')?.properties?.reputationTallies as Record<string, number> | undefined;
  return t?.[key] ?? 0;
}

describe('phaseAutonomousAftermath', () => {
  let runtime: ReturnType<typeof createSimulationRuntime>;
  beforeEach(() => { clearTraces(); enableTracing(); runtime = createSimulationRuntime(); });
  afterEach(() => { clearTraces(); disableTracing(); });

  it('applies the profile-aligned reaction for a non-hero agent (not index 0)', () => {
    const state = makeState({ profile: { loyalty_ambition: 0.8 } }); // virtuous-heart
    const next = processAutonomousAftermath(state, { runtime }) as GameState;

    // Chooser picked HEART_VIRTUE (index 1), so the virtue tally fires, not the vice one.
    expect(tally(next, 'heart.positive')).toBe(1);
    expect(tally(next, 'heart.negative')).toBe(0);

    const sel = getTraces().find(t => (t.category as string) === 'reaction_selected') as
      | Record<string, unknown>
      | undefined;
    expect(sel).toBeTruthy();
    expect(sel!.reactionId).toBe('keep');
    expect(sel!.aligned).toBe(true);
  });

  it('applies drift toward the chosen pole', () => {
    const state = makeState({ profile: { loyalty_ambition: 0.8 } });
    const next = processAutonomousAftermath(state, { runtime }) as GameState;
    const drift = next.archetypeDrift.find(d => d.agentId === 'mortal-1' && d.axisId === 'heart_axis');
    expect(drift).toBeTruthy();
    expect(drift!.toPosition).toBeGreaterThan(0); // pushed toward virtue
  });

  it('marks the action applied so it is not re-applied next tick (idempotent)', () => {
    const state = makeState({ profile: { loyalty_ambition: 0.8 } });
    const after1 = processAutonomousAftermath(state, { runtime }) as GameState;
    expect(after1.unifiedActions[0].autonomousAftermathApplied).toBe(true);
    expect(tally(after1, 'heart.positive')).toBe(1);

    const after2 = processAutonomousAftermath(after1, { runtime });
    // No new candidates → phase no-ops (returns empty delta), tally unchanged.
    expect(Object.keys(after2).length).toBe(0);
    expect(tally(after1, 'heart.positive')).toBe(1);
  });

  it('falls back to reactions[0] when the agent has no profile', () => {
    const state = makeState(); // no profile
    const next = processAutonomousAftermath(state, { runtime }) as GameState;
    expect(tally(next, 'heart.negative')).toBe(1); // reactions[0] = HEART_VICE
    expect(tally(next, 'heart.positive')).toBe(0);
  });

  it('skips threaded (hero) agents — their aftermath waits for the player', () => {
    const state = makeState({ profile: { loyalty_ambition: 0.8 }, threaded: true });
    const next = processAutonomousAftermath(state, { runtime });
    expect(Object.keys(next).length).toBe(0); // no-op
    expect(tally(state, 'heart.positive')).toBe(0);
  });

  // THR-2147 — a card played on the god's own mortal reaches the world. Before,
  // this phase skipped heroes entirely and read only the template's authored
  // cards, so a dealt card on the First charged essence and changed nothing.
  it('dispatches a dealt card played on a hero’s encounter, once', () => {
    const KINDLE = 'dealt.card.kindled_ambition.signature.spirit';
    const base = makeState({ threaded: true });
    const state = {
      ...base,
      // Build twenty-one — spirit primary, so its signature is in every hand it deals
      // (off-identity creation cards can now outscore a secondary signature).
      ascendantIdentity: { sphereAlignment: { primary: 'spirit', secondary: 'mind' }, hungerId: 'hunger.witness' },
      unifiedActions: [{
        ...makeAction([]),
        templateId: 'encounter.town.assize_letter',
        activeNudges: [KINDLE],
      }],
    } as unknown as GameState;

    const next = processAutonomousAftermath(state, { runtime }) as GameState;
    const action = next.unifiedActions[0];
    expect(action.nudgeGrantsDispatched).toBe(true);
    expect(action.nudgeWrites).toEqual([expect.objectContaining({
      cardId: KINDLE, kind: 'assign_ambition', targetId: 'mortal-1', refId: 'ambition_great_work',
    })]);
    // The hero's own reaction still waits for the player.
    expect(action.autonomousAftermathApplied).toBeUndefined();

    const again = processAutonomousAftermath(next, { runtime });
    expect(Object.keys(again).length).toBe(0); // never pays out twice
  });

  // 2026-12-31 — a card pays on the step it was played on, not only on the last step.
  it('pays a hand played on an earlier step while the story is still running, once', () => {
    const KINDLE = 'dealt.card.kindled_ambition.signature.spirit';
    const base = makeState({ threaded: true });
    const state = {
      ...base,
      ascendantIdentity: { sphereAlignment: { primary: 'spirit', secondary: 'mind' }, hungerId: 'hunger.witness' },
      unifiedActions: [{
        ...makeAction([]),
        templateId: 'encounter.town.assize_letter',
        resolved: false,
        outcome: undefined,
        aftermathSummary: undefined,
        currentStep: 1,
        stepHandsPending: [{ step: 0, ids: [KINDLE, 'dealt.card.no_longer_there'] }],
      }],
    } as unknown as GameState;

    const next = processAutonomousAftermath(state, { runtime }) as GameState;
    const action = next.unifiedActions[0];
    expect(action.stepHandsPending).toBeUndefined();
    expect(action.nudgeGrantsDispatched).toBeUndefined(); // that flag is the last hand's
    expect(action.nudgeWrites).toEqual([expect.objectContaining({ cardId: KINDLE, kind: 'assign_ambition' })]);
    // The id the step no longer deals is named in the trace instead of dropped.
    expect(getTraces().some((t) => t.category === 'nudge_dispatch_failed' && String(t.summary).includes('no_longer_there'))).toBe(true);

    const again = processAutonomousAftermath(next, { runtime });
    expect(Object.keys(again).length).toBe(0);
  });

  it('never pays a hero’s cards out twice when the thread later lapses', () => {
    const KINDLE = 'dealt.card.kindled_ambition.signature.spirit';
    const base = makeState({ threaded: true });
    const state = {
      ...base,
      // Build twenty-one — spirit primary, so its signature is in every hand it deals
      // (off-identity creation cards can now outscore a secondary signature).
      ascendantIdentity: { sphereAlignment: { primary: 'spirit', secondary: 'mind' }, hungerId: 'hunger.witness' },
      unifiedActions: [{
        ...makeAction([HEART_VICE, HEART_VIRTUE]),
        templateId: 'encounter.town.assize_letter',
        activeNudges: [KINDLE],
      }],
    } as unknown as GameState;
    const first = processAutonomousAftermath(state, { runtime }) as GameState;
    expect(first.unifiedActions[0].nudgeGrantsDispatched).toBe(true);
    const pursuesBefore = first.graph.getOutgoingEdges('mortal-1').length;

    first.graph.removeEdge('t1'); // no longer a hero: the reaction loop now takes it
    const second = processAutonomousAftermath(first, { runtime }) as GameState;
    expect(second.unifiedActions[0].autonomousAftermathApplied).toBe(true);
    expect(second.graph.getOutgoingEdges('mortal-1').length).toBe(pursuesBefore);
    expect(second.unifiedActions[0].nudgeWrites).toEqual(first.unifiedActions[0].nudgeWrites);
  });

  it('no-ops without a runtime (fail-soft)', () => {
    const state = makeState({ profile: { loyalty_ambition: 0.8 } });
    const next = processAutonomousAftermath(state, {});
    expect(Object.keys(next).length).toBe(0);
  });
});
