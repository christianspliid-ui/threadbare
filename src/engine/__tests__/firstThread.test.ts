/**
 * The First's own thread: one seed per bond, for a vignette that has a thread authored,
 * and every authored thread names scenes that exist and cannot be drawn by anyone else.
 */
import { describe, it, expect } from 'vitest';
import { WorldGraph } from '../graph';
import type { GameState } from '../../types/gameState';
import { noteFirstThread } from '../firstThread';
import { FIRST_THREAD_DELAY_TICKS, FIRST_THREAD_STORIES } from '../../data/first-thread-stories';
import { CANDIDATE_VIGNETTES } from '../../data/candidate-vignettes';
import { getUnifiedTemplateById } from '../../data/unified-action-templates';
import { FIRST_THREAD_SENTINEL } from '../../data/encounters/first-thread-sentinel';
import { openingColorationReach } from '../openingColoration';

const TICK = 20;

function makeState(vignetteId: string | undefined, bonded = true): GameState {
  const graph = new WorldGraph();
  graph.addNode({ id: 'asc', type: 'actor', name: 'Asc', properties: { actorType: 'ascendant' } });
  graph.addNode({ id: 'seren', type: 'actor', name: 'Seren', properties: { actorType: 'individual' } });
  if (bonded) {
    graph.addEdge({
      id: 'e1', type: 'thread', source: 'asc', target: 'seren',
      properties: { courtPosition: 'the_first', meetingChoiceRecord: vignetteId ? { vignetteId } : {} },
    });
  }
  return { graph, ascendantId: 'asc', tick: TICK } as unknown as GameState;
}

describe("the First's own thread", () => {
  it('plants one seed for a vignette with a thread, due after the delay', () => {
    const state = makeState('vignette.iron.sentinel');
    expect(noteFirstThread(state)).toBe(true);
    const seeds = state.pendingEncounterSeeds ?? [];
    expect(seeds).toHaveLength(1);
    expect(seeds[0].targetAgentId).toBe('seren');
    expect(seeds[0].templateId).toBe(FIRST_THREAD_STORIES['vignette.iron.sentinel'].templateId);
    expect(seeds[0].eligibleAfterTick).toBe(TICK + FIRST_THREAD_DELAY_TICKS);
  });

  it('never plants a second time for the same bond', () => {
    const state = makeState('vignette.iron.sentinel');
    noteFirstThread(state);
    state.tick += 100;
    expect(noteFirstThread(state)).toBe(false);
    expect(state.pendingEncounterSeeds).toHaveLength(1);
  });

  it('plants nothing before the bond, without a vignette, or for a vignette with no thread yet', () => {
    for (const state of [makeState('vignette.iron.sentinel', false), makeState(undefined), makeState('vignette.none.such')]) {
      expect(noteFirstThread(state)).toBe(false);
      expect(state.pendingEncounterSeeds ?? []).toHaveLength(0);
    }
  });

  it('every authored thread belongs to a real vignette and opens on a seed-only scene', () => {
    const vignetteIds = new Set(CANDIDATE_VIGNETTES.map(v => v.id));
    for (const [vignetteId, story] of Object.entries(FIRST_THREAD_STORIES)) {
      expect(vignetteIds.has(vignetteId), vignetteId).toBe(true);
      const template = getUnifiedTemplateById(story.templateId);
      expect(template, story.templateId).toBeDefined();
      expect(template?.drawable, story.templateId).toBe(false);
    }
  });

  it('a scene about somewhere else never asks for a line about the ground underfoot', () => {
    for (const template of FIRST_THREAD_SENTINEL) {
      expect(template.aboutElsewhere, template.id).toBe(true);
      expect(openingColorationReach(template), template.id).toBeUndefined();
    }
    expect(openingColorationReach({ reach: 'iron' })).toBe('iron');
  });
});
