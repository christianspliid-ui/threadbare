/**
 * A threaded mortal's lost scene leaves a mark the player can see (`lossMark.ts`).
 * Binds to the shipped condition nodes, and every arm has its control: a stranger's
 * loss and a win leave nothing.
 */
import { describe, it, expect } from 'vitest';

import { WorldGraph } from '../graph';
import { applyLossMark, planLossMark, LOSS_MARK_ROW_ID } from '../lossMark';
import { hasGrudge } from '../grievance/grudgeEdge';
import { CONDITION_TRAIT_DEFINITIONS } from '../../data/condition-trait-content';
import { containsNumeral } from '../aftermathWords';
import type { GameState } from '../../types/gameState';
import type { UnifiedAction, UnifiedActionOutcome } from '../../types/unifiedAction';

function baseState(): GameState {
  const graph = new WorldGraph();
  graph.addNode({ id: 'god', type: 'actor', name: 'The God', properties: { actorType: 'god' } });
  for (const [id, name] of [['seren', 'Seren'], ['varo', 'Varo Denn'], ['stranger', 'Ilsa']]) {
    graph.addNode({ id, type: 'actor', name, properties: { actorType: 'individual' } });
  }
  for (const node of CONDITION_TRAIT_DEFINITIONS) graph.addNode(node);
  graph.addEdge({ id: 't_seren', source: 'god', target: 'seren', type: 'thread', properties: {} });
  return { tick: 10, seed: 42, phase: 'playing', graph, ascendantId: 'god', effectStates: new Map() } as unknown as GameState;
}

function lost(outcome: UnifiedActionOutcome, actorId = 'seren', targetId = 'varo'): UnifiedAction {
  return {
    actionId: 'a1', actorId, templateId: 'social.test', targetId, scale: 'personal', source: 'autonomous',
    startTick: 1, currentStep: 1, stepProgress: 0, stepDuration: 1, resolved: true, outcome, stepOutcomes: [],
  } as unknown as UnifiedAction;
}

const args = { actorName: 'Seren', sceneName: 'The Mill Lease', tick: 10 };

describe('a lost scene leaves a visible mark', () => {
  it('a lost fight wounds the mortal, and the row names the wound in words', () => {
    const state = baseState();
    const plan = planLossMark(state, lost('failure'), 'iron');
    expect(plan).toMatchObject({ kind: 'condition', conditionId: 'trait.condition.wounded' });
    const row = applyLossMark(state, lost('failure'), plan!, args);
    expect(row).toMatchObject({ id: LOSS_MARK_ROW_ID, title: 'A wound to carry', polarity: 'loss' });
    expect(row!.detail).toContain('The Mill Lease');
    expect(containsNumeral(row!.detail)).toBe(false);
    for (const concept of row!.concepts) expect(row!.detail).toContain(concept.text);
    const edge = state.graph.getOutgoingEdges('seren', 'has_trait').find(e => e.target === 'trait.condition.wounded');
    expect(edge?.properties.ticksRemaining).toBeGreaterThan(0);
  });

  it('a lost scene of people makes the opponent an enemy, both ways', () => {
    const state = baseState();
    const plan = planLossMark(state, lost('critical_failure'), 'heart');
    expect(plan).toMatchObject({ kind: 'enemy', enemyId: 'varo', grave: true });
    const row = applyLossMark(state, lost('critical_failure'), plan!, args);
    expect(row?.title).toBe('An enemy made');
    expect(row!.detail).toContain('Varo Denn');
    expect(hasGrudge(state.graph, 'seren', 'varo')).toBe(true);
    expect(state.graph.getOutgoingEdges('varo', 'hostile_to')[0]?.properties.cause).toBe('scene_lost');
  });

  it('with no one to blame, a lost scene of people weighs on them instead', () => {
    const state = baseState();
    const plan = planLossMark(state, lost('failure', 'seren', 'nobody'), 'heart');
    expect(plan).toMatchObject({ kind: 'condition', conditionId: 'trait.condition.shaken' });
  });

  it('an enemy who already stood weighs on them instead of a second grudge', () => {
    const state = baseState();
    const action = lost('failure');
    applyLossMark(state, action, planLossMark(state, action, 'gold')!, args);
    const again = applyLossMark(state, { ...action, actionId: 'a2' }, planLossMark(state, action, 'gold')!, args);
    expect(again?.title).toBe('It weighs on them');
  });

  it('never marks a stranger, a win, or one of the god\'s own as the enemy', () => {
    const state = baseState();
    expect(planLossMark(state, lost('failure', 'stranger'), 'iron')).toBeNull();
    expect(planLossMark(state, lost('success'), 'iron')).toBeNull();
    state.graph.addEdge({ id: 't_varo', source: 'god', target: 'varo', type: 'thread', properties: {} });
    expect(planLossMark(state, lost('failure'), 'heart')).toMatchObject({ kind: 'condition' });
  });
});
