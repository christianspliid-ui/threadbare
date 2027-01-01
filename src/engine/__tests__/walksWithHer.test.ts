/**
 * A place person she has met before joins a held mortal after a won story, and a grave
 * loss sends them home (`walksWithHer.ts`). Controls: a stranger's scenes record nothing,
 * a first meeting brings nobody, a chore brings nobody, one walks with her at a time.
 */
import { describe, it, expect } from 'vitest';

import { WorldGraph } from '../graph';
import {
  settleWalksWithHer, scenesMet, walkingWith,
  WALKS_WITH_ROW_ID, WALKS_WITH_LEFT_ROW_ID, WALKS_WITH_SCENES_NEEDED, WALKS_WITH_REST_TICKS,
  WALKS_WITH_TEMPLATE_BY_ROLE, WALKS_WITH_DEFAULT_TEMPLATE, hasWalkedAway, MET_IN_SCENE_EDGE,
  WALKS_WITH_DID_ROW_ID, WALKS_WITH_DID_LINES,
} from '../walksWithHer';
import { getCompanions, removeCompanion } from '../companions';
import { getCompanionTemplate } from '../../data/companion-templates';
import { PLACE_ROLE_FAMILIES } from '../encounterSupportBundle';
import type { GameState } from '../../types/gameState';
import type { UnifiedAction, UnifiedActionOutcome } from '../../types/unifiedAction';

function world(): GameState {
  const graph = new WorldGraph();
  graph.addNode({ id: 'god', type: 'actor', name: 'The God', properties: { actorType: 'god' } });
  graph.addNode({ id: 'seren', type: 'actor', name: 'Seren', properties: { actorType: 'individual', quintessence: 1, quintessenceMax: 1 } });
  graph.addNode({ id: 'ilsa', type: 'actor', name: 'Ilsa', properties: { actorType: 'individual' } });
  graph.addNode({ id: 'healer', type: 'actor', name: 'Maren Voss', properties: { actorType: 'individual', placeRoleHolder: true, encounterSupportRole: 'healer' } });
  graph.addNode({ id: 'smith', type: 'actor', name: 'Odo Carr', properties: { actorType: 'individual', placeRoleHolder: true, encounterSupportRole: 'blacksmith' } });
  graph.addNode({ id: 'traveller', type: 'actor', name: 'A Stranger', properties: { actorType: 'individual' } });
  graph.addEdge({ id: 't_seren', source: 'god', target: 'seren', type: 'thread', properties: {} });
  return { tick: 10, seed: 42, phase: 'playing', graph, ascendantId: 'god', effectStates: new Map() } as unknown as GameState;
}

function scene(outcome: UnifiedActionOutcome, cast: string[], actorId = 'seren', templateId = 'social.test'): UnifiedAction {
  return {
    actionId: `a_${Math.random()}`, actorId, templateId, targetId: 'x', scale: 'personal', source: 'autonomous',
    startTick: 1, currentStep: 1, stepProgress: 0, stepDuration: 1, resolved: true, outcome, stepOutcomes: [],
    supportBindings: cast.map((nodeId, i) => ({ key: `k${i}`, nodeId, kind: 'actor', delivery: 'present', persistence: 'place', reused: true })),
  } as unknown as UnifiedAction;
}

const at = (tick: number) => ({ actorName: 'Seren', tick });

describe('a place person walks with her', () => {
  it('a first meeting is recorded and brings nobody; the second won scene brings her along under her own name', () => {
    const state = world();
    expect(settleWalksWithHer(state, scene('success', ['healer']), at(10))).toBeNull();
    expect(scenesMet(state, 'seren', 'healer')).toBe(1);
    expect(state.graph.getOutgoingEdges('seren', MET_IN_SCENE_EDGE)).toHaveLength(1);
    expect(getCompanions(state.graph, 'seren')).toHaveLength(0);

    const row = settleWalksWithHer(state, scene('success', ['healer']), at(30));
    expect(WALKS_WITH_SCENES_NEEDED).toBe(2);
    expect(row?.id).toBe(WALKS_WITH_ROW_ID);
    expect(row?.detail).toBe('Maren Voss goes with Seren from here.');
    const companions = getCompanions(state.graph, 'seren');
    expect(companions).toHaveLength(1);
    expect(companions[0].name).toBe('Maren Voss');
    expect(companions[0].templateId).toBe('companion.hedge-healer');
    expect(walkingWith(state, 'seren')[0].personId).toBe('healer');
    // She has left her place: the town's scenes cast someone else.
    expect(hasWalkedAway(state.graph, 'healer')).toBe(true);
  });

  it('a lost second scene, a chore, a stranger and a traveller bring nobody', () => {
    const state = world();
    settleWalksWithHer(state, scene('success', ['healer', 'traveller']), at(10));
    expect(scenesMet(state, 'seren', 'traveller')).toBe(0);
    expect(settleWalksWithHer(state, scene('failure', ['healer']), at(20))).toBeNull();
    expect(scenesMet(state, 'seren', 'healer')).toBe(2);
    expect(getCompanions(state.graph, 'seren')).toHaveLength(0);
    // Not held: nothing is recorded at all.
    expect(settleWalksWithHer(state, scene('success', ['healer'], 'ilsa'), at(21))).toBeNull();
    expect(scenesMet(state, 'ilsa', 'healer')).toBe(0);
  });

  it('one walks with her at a time, and the one met most is the one who joins', () => {
    const state = world();
    settleWalksWithHer(state, scene('failure', ['healer', 'smith']), at(10));
    settleWalksWithHer(state, scene('failure', ['smith']), at(12));
    const row = settleWalksWithHer(state, scene('success', ['healer', 'smith']), at(14));
    expect(row?.detail).toContain('Odo Carr');
    expect(getCompanions(state.graph, 'seren')[0].templateId).toBe(WALKS_WITH_DEFAULT_TEMPLATE);
    expect(settleWalksWithHer(state, scene('success', ['healer']), at(16))).toBeNull();
    expect(getCompanions(state.graph, 'seren')).toHaveLength(1);
  });

  it('a grave loss sends her home, and nobody joins again for a while', () => {
    const state = world();
    settleWalksWithHer(state, scene('success', ['healer']), at(10));
    settleWalksWithHer(state, scene('success', ['healer']), at(20));
    // An ordinary loss costs her nothing here.
    expect(settleWalksWithHer(state, scene('failure', []), at(22))).toBeNull();
    expect(getCompanions(state.graph, 'seren')).toHaveLength(1);
    const left = settleWalksWithHer(state, scene('critical_failure', []), at(24));
    expect(left?.id).toBe(WALKS_WITH_LEFT_ROW_ID);
    expect(left?.detail).toBe('Maren Voss has seen enough and goes home.');
    expect(getCompanions(state.graph, 'seren')).toHaveLength(0);
    expect(hasWalkedAway(state.graph, 'healer')).toBe(false);
    expect(settleWalksWithHer(state, scene('success', ['healer']), at(26))).toBeNull();
    expect(settleWalksWithHer(state, scene('success', ['healer']), at(24 + WALKS_WITH_REST_TICKS))?.id).toBe(WALKS_WITH_ROW_ID);
  });

  it('she comes home by any door: when the companion is removed elsewhere, or dies at home', () => {
    const state = world();
    settleWalksWithHer(state, scene('success', ['healer']), at(10));
    settleWalksWithHer(state, scene('success', ['healer']), at(20));
    removeCompanion(state.graph, getCompanions(state.graph, 'seren')[0].id, 'lured_away', 22);
    expect(hasWalkedAway(state.graph, 'healer')).toBe(false);

    settleWalksWithHer(state, scene('success', ['healer']), at(30));
    expect(getCompanions(state.graph, 'seren')).toHaveLength(1);
    state.graph.updateNode('healer', { properties: { deceased: true } });
    settleWalksWithHer(state, scene('success', []), at(32));
    expect(getCompanions(state.graph, 'seren')).toHaveLength(0);
  });

  it('a story her trade bore on tells what she did; one it did not bear on says nothing', () => {
    const state = world();
    settleWalksWithHer(state, scene('success', ['healer']), at(10));
    settleWalksWithHer(state, scene('success', ['healer']), at(30));
    expect(getCompanions(state.graph, 'seren')[0].templateId).toBe('companion.hedge-healer');
    // A hedge-healer is good at heart: a heart story names her act, won or lost.
    const won = settleWalksWithHer(state, scene('success', [], 'seren', 'action.heart.forge-alliance'), at(40));
    expect(won?.id).toBe(WALKS_WITH_DID_ROW_ID);
    expect(won?.detail).toBe('Maren Voss said the right word to the right person before it began.');
    const lost = settleWalksWithHer(state, scene('failure', [], 'seren', 'action.heart.forge-alliance'), at(50));
    expect(lost?.detail).toBe('Maren Voss saw to the hurt afterwards and asked no questions.');
    // Control: a story of iron alone is not her trade, and a story with no known template says nothing.
    expect(settleWalksWithHer(state, scene('success', [], 'seren', 'action.iron.raise-force'), at(60))).toBeNull();
    expect(settleWalksWithHer(state, scene('success', [], 'seren', 'social.test'), at(70))).toBeNull();
    // Every companion a place person can become has its lines.
    for (const id of new Set([...Object.values(WALKS_WITH_TEMPLATE_BY_ROLE), WALKS_WITH_DEFAULT_TEMPLATE])) {
      expect(WALKS_WITH_DID_LINES[id], id).toBeDefined();
    }
  });

  it('every role named leads to a real companion, and is a role the places cast', () => {
    const families = new Set(Object.values(PLACE_ROLE_FAMILIES));
    for (const [role, templateId] of Object.entries(WALKS_WITH_TEMPLATE_BY_ROLE)) {
      expect(getCompanionTemplate(templateId), templateId).toBeDefined();
      expect(families.has(role), role).toBe(true);
    }
    expect(getCompanionTemplate(WALKS_WITH_DEFAULT_TEMPLATE)).toBeDefined();
  });
});
