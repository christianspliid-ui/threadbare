/**
 * An enemy made by a loss comes back as a scene (`enemyReturns.ts`), and a won
 * return ends the feud. Controls: one seed per pair, a loss never settles.
 */
import { describe, it, expect } from 'vitest';

import { WorldGraph } from '../graph';
import { applyLossMark, planLossMark } from '../lossMark';
import { hasGrudge } from '../grievance/grudgeEdge';
import {
  ENEMY_RETURN_DELAY_TICKS,
  ENEMY_SETTLED_ROW_ID,
  enemyReturnTemplateFor,
  isEnemyReturnTemplate,
  plantEnemyReturn,
  settleEnemyReturn,
} from '../enemyReturns';
import { getUnifiedTemplateById } from '../../data/unified-action-templates';
import { followsFromHeader, ENEMY_RETURN_FOLLOWS_LEAD } from '../views/stage/followsFromHeader';
import { isEncounterAction } from '../chapterArchive';
import type { GameState } from '../../types/gameState';
import type { UnifiedAction, UnifiedActionOutcome } from '../../types/unifiedAction';

function baseState(): GameState {
  const graph = new WorldGraph();
  graph.addNode({ id: 'god', type: 'actor', name: 'The God', properties: { actorType: 'god' } });
  for (const [id, name] of [['seren', 'Seren'], ['varo', 'Varo Denn']]) {
    graph.addNode({ id, type: 'actor', name, properties: { actorType: 'individual' } });
  }
  graph.addEdge({ id: 't_seren', source: 'god', target: 'seren', type: 'thread', properties: {} });
  return { tick: 10, seed: 42, phase: 'playing', graph, ascendantId: 'god', effectStates: new Map() } as unknown as GameState;
}

function action(templateId: string, outcome: UnifiedActionOutcome): UnifiedAction {
  return {
    actionId: 'a1', actorId: 'seren', templateId, targetId: 'varo', scale: 'personal', source: 'autonomous',
    startTick: 1, currentStep: 1, stepProgress: 0, stepDuration: 1, resolved: true, outcome, stepOutcomes: [],
  } as unknown as UnifiedAction;
}

const args = { actorName: 'Seren', sceneName: 'The Mill Lease', tick: 10 };

describe('an enemy made by a loss comes back', () => {
  it('making the enemy plants one return scene, most of a season out, aimed at the enemy', () => {
    const state = baseState();
    const plan = planLossMark(state, action('social.test', 'failure'), 'heart');
    applyLossMark(state, action('social.test', 'failure'), plan!, args);
    const seeds = state.pendingEncounterSeeds ?? [];
    expect(seeds).toHaveLength(1);
    expect(seeds[0]).toMatchObject({
      targetAgentId: 'seren',
      inheritedTargetId: 'varo',
      firesPlaceless: true,
      eligibleAfterTick: 10 + ENEMY_RETURN_DELAY_TICKS,
      templateId: enemyReturnTemplateFor('seren', 'varo'),
    });
    expect(seeds[0].seedLabel).toMatch(/Varo Denn|Seren/);
    // The same pair never plants twice.
    expect(plantEnemyReturn(state, { actorId: 'seren', actorName: 'Seren', enemyId: 'varo', enemyName: 'Varo Denn', sourceTemplateId: 'x', tick: 20 })).toBe(false);
  });

  it('both return scenes ship, are chapters, and open under their own lead', () => {
    for (const id of ['enemy.returns.comes_for', 'enemy.returns.vow']) {
      expect(getUnifiedTemplateById(id)?.steps).toHaveLength(2);
      expect(isEnemyReturnTemplate(id)).toBe(true);
      expect(isEncounterAction(id)).toBe(true);
    }
    const header = followsFromHeader({ spawnedFromSeedId: 'seed_enemy_seren_varo', spawnedFromSeedLabel: 'Varo Denn has not forgotten the day Seren lost.' }, 'Seren');
    expect(header.followsFromLead).toBe(ENEMY_RETURN_FOLLOWS_LEAD);
  });

  it('a won return ends the feud both ways and says so; a lost one settles nothing', () => {
    const state = baseState();
    applyLossMark(state, action('social.test', 'failure'), planLossMark(state, action('social.test', 'failure'), 'heart')!, args);
    expect(settleEnemyReturn(state, action('enemy.returns.vow', 'failure'), 'Seren')).toBeNull();
    expect(hasGrudge(state.graph, 'seren', 'varo')).toBe(true);
    const row = settleEnemyReturn(state, action('enemy.returns.vow', 'success'), 'Seren');
    expect(row).toMatchObject({ id: ENEMY_SETTLED_ROW_ID, polarity: 'gain' });
    expect(row!.detail).toContain('Varo Denn');
    expect(hasGrudge(state.graph, 'seren', 'varo')).toBe(false);
    expect(state.graph.getOutgoingEdges('varo', 'hostile_to')).toHaveLength(0);
  });

  it('an ordinary scene won against the same person does not end the feud', () => {
    const state = baseState();
    applyLossMark(state, action('social.test', 'failure'), planLossMark(state, action('social.test', 'failure'), 'heart')!, args);
    expect(settleEnemyReturn(state, action('social.test', 'success'), 'Seren')).toBeNull();
    expect(hasGrudge(state.graph, 'seren', 'varo')).toBe(true);
  });
});
