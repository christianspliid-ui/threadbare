/**
 * @vitest-lane heavy
 *
 * A death that keeps the body (`markMortalDead` in `retain`: a band casualty, a mortal
 * worn down by losses) left the mortal deciding and their planted scenes firing, so a
 * held mortal walked on into new chapters with "Fate: fell in a fight" on their sheet
 * and their roads still offered. The dead start nothing.
 */
import { describe, expect, it } from 'vitest';
import { initializeGameStateFromIdentity, devSeedTheFirst, DEV_ASCENDANT_IDENTITY } from '../gameInit';
import { runTick } from '../orchestrator';
import { unattended } from '../playerStepHold';
import { getThreadedAgents } from '../graphQueries';
import { createBalancedCosmology } from '../cosmology';
import { markMortalDead } from '../agentLifecycle';
import { isAutonomousDecisionActor } from '../decisionTier';
import { crossroadsReadable } from '../views/subjects/crossroadsRow';
import { MULTI_WORLD_SIM_TEST_TIMEOUT_MS } from '../../testing/testTimeouts';

const TICKS_BEFORE = 10;
const TICKS_AFTER = 60;

describe('a mortal who fell in a fight stays down', () => {
  it('starts no new scene and offers no roads after a band death', { timeout: MULTI_WORLD_SIM_TEST_TIMEOUT_MS }, () => {
    let { state } = initializeGameStateFromIdentity(DEV_ASCENDANT_IDENTITY, 42, createBalancedCosmology(), 'medium');
    devSeedTheFirst(state);
    for (let i = 0; i < TICKS_BEFORE; i++) state = unattended(runTick(state));
    const first = getThreadedAgents(state.graph, state.ascendantId)[0];
    expect(first).toBeDefined();

    expect(markMortalDead(state.graph, first.id, state.tick, { cause: 'band', mode: 'retain' }).outcome).toBe('died');
    const node = state.graph.getNode(first.id)!;
    expect(isAutonomousDecisionActor(node)).toBe(false);
    expect(crossroadsReadable(state, first.id)).toBe(false);

    const before = new Set(state.unifiedActions.map(a => a.actionId));
    for (let i = 0; i < TICKS_AFTER; i++) state = unattended(runTick(state));
    const started = state.unifiedActions.filter(a => a.actorId === first.id && !before.has(a.actionId));
    expect(started.map(a => a.templateId)).toEqual([]);
  });
});
