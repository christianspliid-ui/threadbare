/**
 * Band opposition — pairing and consequences (THR-731 PR 2).
 *
 * PR 1 put bands in the world; this is what makes meeting one cost something. The
 * tests lock the four decisions that separate a live contest from a dormant one:
 * who gets paired (and who deliberately does not), that a dissolved opponent
 * degrades to the uncontested path instead of blocking it, that both sides price a
 * step with company math, and that the consequences land where the plan says.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { WorldGraph } from '../../graph';
import type { GameState } from '../../../types/gameState';
import type { UnifiedAction } from '../../../types/unifiedAction';
import {
  collectBandOppositions,
  findOpposingBand,
  synthesizeBandCounter,
  applyContestConsequences,
  contestedOutcomeFor,
  counterTemplateFor,
  bandCounterIdFor,
  BAND_COUNTER_TEMPLATES,
} from '../bandOpposition';
import { detectContestations } from '../../contestation';
import { getGroupCohesion } from '../groupQueries';
import { clearTraces, enableTracing, disableTracing, getTraces } from '../../traceBuffer';
import {
  GROUP_COHESION_CONTEST_WON_DELTA,
  GROUP_COHESION_CONTEST_LOST_DELTA,
} from '../../../data/group-constants';

// ─── Fixture ────────────────────────────────────────────────────

function makeState(graph: WorldGraph, tick = 40): GameState {
  return { graph, tick, seed: 42, tickEvents: [] } as unknown as GameState;
}

function addLocation(graph: WorldGraph, id: string, col: number, row: number): void {
  graph.addNode({
    id, type: 'location', name: id,
    properties: { locationType: 'settlement', hexCol: col, hexRow: row },
  });
}

/**
 * A group standing at `locationId` with `size` living members.
 *
 * `bandRole` present ⇒ the node is a band (`isBandNode` keys on `groupType`
 * `faction_band` plus the role), absent ⇒ an ordinary company.
 */
function addGroup(
  graph: WorldGraph,
  id: string,
  locationId: string,
  size: number,
  opts: { bandRole?: string; bandFactionId?: string; cohesion?: number } = {},
): void {
  graph.addNode({
    id, type: 'actor', name: `Group ${id}`,
    properties: {
      actorType: 'group',
      groupType: opts.bandRole ? 'faction_band' : 'party',
      groupStatus: 'active',
      cohesion: opts.cohesion ?? 0.6,
      ...(opts.bandRole ? { bandRole: opts.bandRole } : {}),
      ...(opts.bandFactionId ? { bandFactionId: opts.bandFactionId } : {}),
    },
  });
  for (let i = 0; i < size; i++) {
    const memberId = `${id}.m${i}`;
    graph.addNode({
      id: memberId, type: 'actor', name: `${id} member ${i}`,
      properties: { actorType: 'individual' },
    });
    graph.addEdge({
      id: `mem.${memberId}`, source: memberId, target: id, type: 'member_of',
      properties: { role: i === 0 ? 'leader' : 'member', rank: 0, joinedTick: 0 },
    });
    graph.addEdge({
      id: `at.${memberId}`, source: memberId, target: locationId,
      type: 'located_at', properties: {},
    });
  }
  // Leadership is an edge, not a property — `getGroupLeader` reads `commanded_by`.
  graph.addEdge({
    id: `cmd.${id}`, source: id, target: `${id}.m0`,
    type: 'commanded_by', properties: {},
  });
  graph.updateNode(id, {
    properties: {
      ...graph.getNode(id)!.properties,
      roster: Array.from({ length: size }, (_, i) => `${id}.m${i}`),
    },
  });
}

function makeAction(overrides: Partial<UnifiedAction> = {}): UnifiedAction {
  return {
    actionId: 'ua_1',
    actorId: 'co.m0',
    templateId: 'encounter.sunken_vault',
    targetId: 'loc.hall',
    scale: 'personal',
    source: 'agent',
    startTick: 30,
    currentStep: 0,
    stepProgress: 1,
    stepDuration: 1,
    resolved: false,
    stepOutcomes: [],
    ...overrides,
  } as UnifiedAction;
}

/** A world with one company and one foreign band standing on the same hex. */
function confrontationWorld(): { graph: WorldGraph; state: GameState } {
  const graph = new WorldGraph();
  addLocation(graph, 'loc.hall', 3, 3);
  addGroup(graph, 'co', 'loc.hall', 3);
  addGroup(graph, 'band', 'loc.hall', 3, { bandRole: 'defender', bandFactionId: 'f.knives' });
  return { graph, state: makeState(graph) };
}

// ─── Discovery ──────────────────────────────────────────────────

describe('findOpposingBand', () => {
  it('finds a foreign band sharing the company hex', () => {
    const { graph } = confrontationWorld();
    expect(findOpposingBand(graph, makeAction(), 'co')?.id).toBe('band');
  });

  it('resolves hex, not location node — a band in the yard still opposes one in the hall', () => {
    const graph = new WorldGraph();
    addLocation(graph, 'loc.hall', 3, 3);
    // Second location node, same hex coordinates.
    addLocation(graph, 'loc.yard', 3, 3);
    addGroup(graph, 'co', 'loc.hall', 3);
    addGroup(graph, 'band', 'loc.yard', 3, { bandRole: 'defender', bandFactionId: 'f.knives' });

    expect(findOpposingBand(graph, makeAction(), 'co')?.id).toBe('band');
  });

  it('ignores a band on a different hex', () => {
    const graph = new WorldGraph();
    addLocation(graph, 'loc.hall', 3, 3);
    addLocation(graph, 'loc.far', 9, 9);
    addGroup(graph, 'co', 'loc.hall', 3);
    addGroup(graph, 'band', 'loc.far', 3, { bandRole: 'defender', bandFactionId: 'f.knives' });

    expect(findOpposingBand(graph, makeAction(), 'co')).toBeUndefined();
  });

  it('honours a seeded opposingGroupId over colocation', () => {
    const { graph } = confrontationWorld();
    const action = makeAction({ opposingGroupId: 'band' });
    expect(findOpposingBand(graph, action, 'co')?.id).toBe('band');
  });

  it('degrades to uncontested when the seeded band has dissolved (fail-soft row 1)', () => {
    const { graph } = confrontationWorld();
    graph.updateNode('band', {
      properties: { ...graph.getNode('band')!.properties, groupStatus: 'disbanded' },
    });
    const action = makeAction({ opposingGroupId: 'band' });
    expect(findOpposingBand(graph, action, 'co')).toBeUndefined();
  });

  it('degrades to uncontested when the band emptied out', () => {
    const { graph } = confrontationWorld();
    for (let i = 0; i < 3; i++) {
      const m = graph.getNode(`band.m${i}`)!;
      graph.updateNode(m.id, { properties: { ...m.properties, deceased: true } });
    }
    expect(findOpposingBand(graph, makeAction(), 'co')).toBeUndefined();
  });

  it('does not set a faction band against its own faction band', () => {
    const graph = new WorldGraph();
    addLocation(graph, 'loc.hall', 3, 3);
    addGroup(graph, 'co', 'loc.hall', 3, { bandRole: 'defender', bandFactionId: 'f.knives' });
    addGroup(graph, 'band', 'loc.hall', 3, { bandRole: 'raider', bandFactionId: 'f.knives' });

    expect(findOpposingBand(graph, makeAction(), 'co')).toBeUndefined();
  });
});

// ─── Synthesis ──────────────────────────────────────────────────

describe('synthesizeBandCounter', () => {
  it('answers with the counter template for the band role', () => {
    const { graph } = confrontationWorld();
    const counter = synthesizeBandCounter(makeAction(), graph.getNode('band')!, 'co', graph, 7)!;

    expect(counter.templateId).toBe(BAND_COUNTER_TEMPLATES.defender);
    expect(counter.counterToActionId).toBe('ua_1');
    expect(counter.opposingGroupId).toBe('co');
    // The actor is a person, never the positionless group node.
    expect(counter.actorId).toBe('band.m0');
    // Same target — the fight is over the same thing.
    expect(counter.targetId).toBe('loc.hall');
  });

  it('falls back to band.defend for an unrecognized role (fail-soft row 3)', () => {
    expect(counterTemplateFor('quartermaster')).toBe(BAND_COUNTER_TEMPLATES.defender);
    expect(counterTemplateFor('raider')).toBe(BAND_COUNTER_TEMPLATES.raider);
  });

  // ── THR-817: the id carries no session state ──────────────────────
  //
  // The defect was a module-scope sequence, so the test that catches its return has
  // to mint *repeatedly in one process* and assert the ids do not drift. Asserting a
  // single call's id would pass against the old counter too (the first call returned
  // `ua_band_counter_1`), which is why the loop rather than one expectation.

  it('derives the counter id from the action it answers, not from a sequence', () => {
    const { graph } = confrontationWorld();
    const counter = synthesizeBandCounter(makeAction(), graph.getNode('band')!, 'co', graph, 7)!;

    expect(counter.actionId).toBe('ua_band_counter_t7_ua_1');
    expect(counter.actionId).toBe(bandCounterIdFor(counter.counterToActionId!, 7));
  });

  it('mints the same id every time for the same initiator on one tick, with no reset seam', () => {
    const { graph } = confrontationWorld();
    const band = graph.getNode('band')!;

    const ids = Array.from({ length: 5 }, () =>
      synthesizeBandCounter(makeAction(), band, 'co', graph, 7)!.actionId,
    );

    // A monotonic counter would have produced five distinct ids here.
    expect(new Set(ids).size).toBe(1);
    expect(ids[0]).toBe('ua_band_counter_t7_ua_1');
  });

  it('still separates two different initiators answered in the same tick', () => {
    const { graph } = confrontationWorld();
    const band = graph.getNode('band')!;

    const first = synthesizeBandCounter(makeAction(), band, 'co', graph, 7)!;
    const second = synthesizeBandCounter(
      makeAction({ actionId: 'ua_2' }), band, 'co', graph, 7,
    )!;

    // Uniqueness within the tick's counter pool is what the sequence used to buy;
    // derivation has to keep it, or two fights would collide on one id.
    expect(first.actionId).not.toBe(second.actionId);
    expect(second.actionId).toBe('ua_band_counter_t7_ua_2');
  });

  // ── THR-1347: the id separates ticks as well as initiators ────────
  //
  // THR-817 removed a module-scope sequence and left uniqueness resting on three
  // facts that all hold *within* one tick. A counter is re-synthesized on every tick
  // its initiator is still completing, each with `currentStep: 0` and
  // `stepDuration: 1`, so each resolves step 1 and `unifiedActionResolution` keys
  // that event on `ua_${actionId}_step${stepNum}`. With a tick-free counter id, a
  // two-tick initiator minted that TickEvent id twice — observed in a generated
  // world as `ua_ua_band_counter_ua_34_step1` on ticks 40 and 41.

  it('separates the same initiator answered on two different ticks', () => {
    const { graph } = confrontationWorld();
    const band = graph.getNode('band')!;
    const action = makeAction();

    const onTick40 = synthesizeBandCounter(action, band, 'co', graph, 40)!;
    const onTick41 = synthesizeBandCounter(action, band, 'co', graph, 41)!;

    expect(onTick40.actionId).not.toBe(onTick41.actionId);
    // And the derived step-event id — the one React actually keys on — differs too.
    expect(`ua_${onTick40.actionId}_step1`).not.toBe(`ua_${onTick41.actionId}_step1`);
  });
});

describe('collectBandOppositions', () => {
  it('pairs a company action against a colocated band', () => {
    const { state } = confrontationWorld();
    const oppositions = collectBandOppositions([makeAction()], state);

    expect(oppositions).toHaveLength(1);
    expect(oppositions[0].initiatorGroupId).toBe('co');
    expect(oppositions[0].bandGroupId).toBe('band');
  });

  it('never lets a band fight two companies in one tick', () => {
    const { graph, state } = confrontationWorld();
    addGroup(graph, 'co2', 'loc.hall', 3);

    const oppositions = collectBandOppositions(
      [makeAction(), makeAction({ actionId: 'ua_2', actorId: 'co2.m0' })],
      state,
    );

    expect(oppositions).toHaveLength(1);
  });

  it('does not spawn a counter for a counter', () => {
    const { state } = confrontationWorld();
    const counter = makeAction({ actionId: 'ua_c', actorId: 'band.m0', counterToActionId: 'ua_1' });
    expect(collectBandOppositions([counter], state)).toHaveLength(0);
  });

  it('leaves an ungrouped actor uncontested', () => {
    const { graph, state } = confrontationWorld();
    graph.addNode({ id: 'solo', type: 'actor', name: 'Solo', properties: { actorType: 'individual' } });
    graph.addEdge({ id: 'at.solo', source: 'solo', target: 'loc.hall', type: 'located_at', properties: {} });

    expect(collectBandOppositions([makeAction({ actorId: 'solo' })], state)).toHaveLength(0);
  });
});

// ─── Detection ──────────────────────────────────────────────────

describe('detectContestations — group-opposition pass', () => {
  it('emits a pair with the initiator attacking and the band defending', () => {
    const pairs = detectContestations([], [], [{
      initiatorActionId: 'ua_1',
      counterActionId: 'ua_band_counter_1',
      targetId: 'loc.hall',
      initiatorGroupId: 'co',
      bandGroupId: 'band',
    }]);

    expect(pairs).toHaveLength(1);
    expect(pairs[0].attackerActionId).toBe('ua_1');
    expect(pairs[0].defenderActionId).toBe('ua_band_counter_1');
    expect(pairs[0].groupOpposition).toEqual({
      initiatorGroupId: 'co', bandGroupId: 'band',
    });
  });

  it('gives an authored contestsWith pair the stronger claim on a contested action', () => {
    const a = makeAction({ actionId: 'ua_a', templateId: 't.a' });
    const b = makeAction({ actionId: 'ua_b', templateId: 't.b' });
    const templates = [
      { id: 't.a', contestsWith: ['t.b'], steps: [], scale: 'personal' },
      { id: 't.b', steps: [], scale: 'personal' },
    ] as never;

    // The group pass claims ua_a first, so the template contest cannot re-pair it.
    const pairs = detectContestations([a, b], templates, [{
      initiatorActionId: 'ua_a',
      counterActionId: 'ua_band_counter_9',
      targetId: 'loc.hall',
      initiatorGroupId: 'co',
      bandGroupId: 'band',
    }]);

    expect(pairs).toHaveLength(1);
    expect(pairs[0].defenderActionId).toBe('ua_band_counter_9');
  });

  it('leaves the ordinary contestsWith path untouched when no group opposition exists', () => {
    expect(detectContestations([], [])).toEqual([]);
  });
});

// ─── Consequences ───────────────────────────────────────────────

describe('applyContestConsequences', () => {
  beforeEach(() => { clearTraces(); enableTracing(); });
  afterEach(() => disableTracing());

  function opposition(state: GameState) {
    const action = makeAction();
    const counter = synthesizeBandCounter(action, state.graph.getNode('band')!, 'co', state.graph, state.tick)!;
    return { initiator: action, counter, initiatorGroupId: 'co', bandGroupId: 'band' };
  }

  it('swings cohesion toward the winner and away from the loser', () => {
    const { graph, state } = confrontationWorld();
    const before = { co: getGroupCohesion(graph.getNode('co')), band: getGroupCohesion(graph.getNode('band')) };

    // rng high enough to skip the casualty roll.
    const result = applyContestConsequences(state, opposition(state), 'success', 'failure', () => 0.99)!;

    expect(result.winnerGroupId).toBe('co');
    expect(getGroupCohesion(graph.getNode('co'))).toBeCloseTo(before.co + GROUP_COHESION_CONTEST_WON_DELTA, 5);
    expect(getGroupCohesion(graph.getNode('band'))).toBeCloseTo(before.band + GROUP_COHESION_CONTEST_LOST_DELTA, 5);
    expect(result.casualtyId).toBeUndefined();
  });

  it('kills a losing-side member on a decisive loss when the roll lands', () => {
    const { graph, state } = confrontationWorld();
    const result = applyContestConsequences(state, opposition(state), 'success', 'failure', () => 0)!;

    expect(result.casualtyId).toBeDefined();
    expect(graph.getNode(result.casualtyId!)!.properties.deceased).toBe(true);
    // Never the leader while anyone else stands — a headless band is a different story.
    expect(result.casualtyId).not.toBe('band.m0');
  });

  // THR-1534: the band casualty path now asks the "will not die" ward. With the roll
  // pinned at 0 the victim is the first non-leader, `band.m1`; ward exactly that one.
  function wardAgainstDeath(graph: WorldGraph, agentId: string): void {
    graph.addNode({
      id: `charm.${agentId}`, type: 'artifact', name: 'Charm',
      properties: {
        effects: [{
          type: 'modify_rules', rule: 'death_prevented', value: true,
          scope: { scope: 'self' }, ticks: 'permanent',
        }],
      },
    });
    graph.addEdge({
      id: `e.${agentId}.has`, type: 'possesses', source: agentId, target: `charm.${agentId}`, properties: {},
    });
  }

  it('a warded victim survives: no casualty, and nobody is picked in their place', () => {
    const { graph, state } = confrontationWorld();
    wardAgainstDeath(graph, 'band.m1');

    const result = applyContestConsequences(state, opposition(state), 'success', 'failure', () => 0)!;

    expect(result.casualtyId).toBeUndefined();
    expect(graph.getNode('band.m1')!.properties.deceased).toBeUndefined();
    expect(graph.getNode('band.m2')!.properties.deceased).toBeUndefined();
    const trace = getTraces().filter(t => t.category === 'group_contested');
    expect(trace).toHaveLength(1);
    expect((trace[0] as { casualtyId?: string }).casualtyId).toBeUndefined();
  });

  // 2026-12-21: the First died this way off screen, as a member of the god's own company.
  it('a mortal the god holds is spared: no casualty, and nobody is picked in their place', () => {
    const { graph, state } = confrontationWorld();
    graph.addNode({ id: 'asc', type: 'actor', name: 'The god', properties: { actorType: 'ascendant' } });
    graph.addEdge({ id: 'thread.asc.m1', source: 'asc', target: 'band.m1', type: 'thread', properties: {} });
    const held = { ...state, ascendantId: 'asc' } as GameState;

    const result = applyContestConsequences(held, opposition(held), 'success', 'failure', () => 0)!;

    expect(result.casualtyId).toBeUndefined();
    expect(graph.getNode('band.m1')!.properties.deceased).toBeUndefined();
    expect(graph.getNode('band.m2')!.properties.deceased).toBeUndefined();
  });

  it('a mortal another god holds is not spared by this god', () => {
    const { graph, state } = confrontationWorld();
    graph.addNode({ id: 'rival', type: 'actor', name: 'A rival', properties: { actorType: 'ascendant' } });
    graph.addEdge({ id: 'thread.rival.m1', source: 'rival', target: 'band.m1', type: 'thread', properties: {} });
    const held = { ...state, ascendantId: 'asc' } as GameState;

    const result = applyContestConsequences(held, opposition(held), 'success', 'failure', () => 0)!;

    expect(result.casualtyId).toBe('band.m1');
  });

  it('an unwarded victim still dies when someone else in the band is warded (regression)', () => {
    const { graph, state } = confrontationWorld();
    wardAgainstDeath(graph, 'band.m2');

    const result = applyContestConsequences(state, opposition(state), 'success', 'failure', () => 0)!;

    expect(result.casualtyId).toBe('band.m1');
    expect(graph.getNode('band.m1')!.properties.deceased).toBe(true);
  });

  it('writes a standing rivalry both ways, once', () => {
    const { graph, state } = confrontationWorld();
    const opp = opposition(state);

    const first = applyContestConsequences(state, opp, 'success', 'failure', () => 0.99)!;
    expect(first.grudgeWritten).toBe(true);
    expect(graph.getOutgoingEdges('co', 'hostile_to').map(e => e.target)).toContain('band');
    expect(graph.getOutgoingEdges('band', 'hostile_to').map(e => e.target)).toContain('co');

    const second = applyContestConsequences(state, opp, 'success', 'failure', () => 0.99)!;
    expect(second.grudgeWritten).toBe(false);
  });

  it('mutual failure costs no cohesion and takes no life, but still makes enemies', () => {
    const { graph, state } = confrontationWorld();
    const before = getGroupCohesion(graph.getNode('co'));

    const result = applyContestConsequences(state, opposition(state), 'failure', 'failure', () => 0);

    expect(result).toBeUndefined();
    expect(getGroupCohesion(graph.getNode('co'))).toBe(before);
    expect(graph.getOutgoingEdges('co', 'hostile_to').map(e => e.target)).toContain('band');
    expect(graph.getNode('band.m1')!.properties.deceased).toBeUndefined();
  });

  it('emits one group_contested trace carrying both sides and the verdict', () => {
    const { state } = confrontationWorld();
    applyContestConsequences(state, opposition(state), 'failure', 'success', () => 0.99);

    const traces = getTraces().filter(t => t.category === 'group_contested');
    expect(traces).toHaveLength(1);
    expect(traces[0]).toMatchObject({
      initiatorGroupId: 'co',
      bandGroupId: 'band',
      verdict: 'band_won',
      winnerGroupId: 'band',
      loserGroupId: 'co',
    });
  });
});

// ─── Outcome band ───────────────────────────────────────────────

describe('contestedOutcomeFor', () => {
  it('gives the contested outcome band its first production producer', () => {
    // `contested_won`/`contested_lost` shipped with TB-044, carried display strings
    // in ChapterView and a playerReceipts severity mapping — and had zero producers
    // until group contests. Losing a fight must not read as merely failing.
    expect(contestedOutcomeFor('success')).toBe('contested_won');
    expect(contestedOutcomeFor('failure')).toBe('contested_lost');
  });
});
