/**
 * The First's own thread: one seed per bond, for a vignette that has a thread authored,
 * and every authored thread names scenes that exist and cannot be drawn by anyone else.
 */
import { describe, it, expect } from 'vitest';
import { WorldGraph } from '../graph';
import type { GameState } from '../../types/gameState';
import { noteFirstThread } from '../firstThread';
import {
  FIRST_THREAD_DELAY_TICKS,
  FIRST_THREAD_OPENER_IDS,
  FIRST_THREAD_SCENES,
  FIRST_THREAD_STORIES,
  FIRST_THREAD_TEMPLATES,
  firstThreadOpener,
} from '../../data/first-thread-stories';
import type { MeetingChoiceRecord } from '../../types/meetingEncounter';
import { CANDIDATE_VIGNETTES } from '../../data/candidate-vignettes';
import { getUnifiedTemplateById } from '../../data/unified-action-templates';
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
    expect(seeds[0].templateId).toBe(FIRST_THREAD_STORIES['vignette.iron.sentinel'].a.templateId);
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

  it('every authored thread belongs to a real vignette and opens on seed-only scenes', () => {
    const vignetteIds = new Set(CANDIDATE_VIGNETTES.map(v => v.id));
    for (const [vignetteId, story] of Object.entries(FIRST_THREAD_STORIES)) {
      expect(vignetteIds.has(vignetteId), vignetteId).toBe(true);
      for (const opener of [story.a, story.b]) {
        const template = getUnifiedTemplateById(opener.templateId);
        expect(template, opener.templateId).toBeDefined();
        expect(template?.drawable, opener.templateId).toBe(false);
      }
    }
  });

  it('the return follows the way the opening scene ended', () => {
    const story = FIRST_THREAD_STORIES['vignette.shadow.saboteur'];
    const record = (outcome?: { writtenPole: 'a' | 'b'; band: string; templateId?: string }): MeetingChoiceRecord =>
      ({ vignetteId: 'vignette.shadow.saboteur', ...(outcome ? { formativeOutcomes: [{ templateId: 'CO-SABOTEUR', ...outcome }] } : {}) }) as unknown as MeetingChoiceRecord;
    expect(story.a.templateId).not.toBe(story.b.templateId);
    expect(firstThreadOpener(record({ writtenPole: 'a', band: 'success' }))).toBe(story.a);
    expect(firstThreadOpener(record({ writtenPole: 'b', band: 'success' }))).toBe(story.b);
    // A broken-into pole still commits to that pole.
    expect(firstThreadOpener(record({ writtenPole: 'a', band: 'failure' }))).toBe(story.a);
    // The half-measure is written on the pole opposite the lean, and commits to neither.
    expect(firstThreadOpener(record({ writtenPole: 'a', band: 'near_miss' }))).toBe(story[story.tempered]);
    expect(firstThreadOpener(record({ writtenPole: 'b', band: 'near_miss' }))).toBe(story[story.tempered]);
    // The long opening and a seeded game have no opening scene on record.
    expect(firstThreadOpener(record())).toBe(story[story.unknown]);
    // A first test that was not her opening scene says nothing about the bolt.
    expect(firstThreadOpener(record({ writtenPole: 'a', band: 'success', templateId: 'dilemma.mercy.other' }))).toBe(story[story.unknown]);
    expect(firstThreadOpener(undefined)).toBeUndefined();
  });

  it('plants the return for the pole on record', () => {
    const state = makeState('vignette.shadow.saboteur');
    const edge = state.graph.getEdge('e1')!;
    (edge.properties.meetingChoiceRecord as Record<string, unknown>).formativeOutcomes = [{ templateId: 'CO-SABOTEUR', writtenPole: 'a', band: 'success' }];
    expect(noteFirstThread(state)).toBe(true);
    expect(state.pendingEncounterSeeds?.[0].templateId).toBe(FIRST_THREAD_STORIES['vignette.shadow.saboteur'].a.templateId);
  });

  it('a scene about somewhere else never asks for a line about the ground underfoot', () => {
    for (const template of FIRST_THREAD_SCENES) {
      expect(template.aboutElsewhere, template.id).toBe(true);
      expect(template.drawable, template.id).toBe(false);
      expect(openingColorationReach(template), template.id).toBeUndefined();
    }
    expect(openingColorationReach({ reach: 'iron' })).toBe('iron');
  });

  it('every scene is reached from an opener, and every seed names a scene of the thread', () => {
    const reached = new Set<string>(FIRST_THREAD_OPENER_IDS);
    const queue = [...reached];
    while (queue.length > 0) {
      const template = FIRST_THREAD_TEMPLATES.get(queue.pop()!);
      expect(template).toBeDefined();
      for (const step of template?.steps ?? []) {
        if (!('successMetadata' in step)) continue;
        for (const effect of [...(step.successMetadata?.effects ?? []), ...(step.failureMetadata?.effects ?? [])]) {
          if (effect.kind !== 'encounter_seed' || !effect.templateId) continue;
          expect(FIRST_THREAD_TEMPLATES.has(effect.templateId), `${template?.id} to ${effect.templateId}`).toBe(true);
          if (!reached.has(effect.templateId)) { reached.add(effect.templateId); queue.push(effect.templateId); }
        }
      }
    }
    expect([...FIRST_THREAD_TEMPLATES.keys()].filter(id => !reached.has(id))).toEqual([]);
  });

  it('every person a scene names is in its cast, under a role written as plain words', () => {
    for (const template of FIRST_THREAD_SCENES) {
      const cast = new Set((template.supportBundle ?? []).map(spec => spec.key));
      for (const spec of template.supportBundle ?? []) {
        expect(spec.kind === 'actor' && spec.supportRole, template.id).toMatch(/^[a-z]+(_[a-z]+)*$/);
      }
      const named = [...JSON.stringify(template).matchAll(/\{cast:([a-z_]+)\}|\$cast:([a-z_]+)/g)].map(m => m[1] ?? m[2]);
      expect(named.filter(key => !cast.has(key)), template.id).toEqual([]);
    }
  });

  it('every ending change marks words that are in its own sentence, and every loss has its own ending', () => {
    for (const template of FIRST_THREAD_SCENES) {
      const fallback = template.aftermathConfig?.fallback;
      const lost = fallback?.byOutcome?.failure;
      expect(lost?.changes?.length ?? 0, template.id).toBeGreaterThan(0);
      expect(
        (lost?.changes ?? []).some(change => change.kind === 'future_hook' || change.kind === 'shell_state'),
        template.id,
      ).toBe(true);
      for (const change of [...(fallback?.changes ?? []), ...(lost?.changes ?? [])]) {
        for (const concept of change.concepts ?? []) {
          expect(change.detail, `${template.id} ${change.id}`).toContain(concept.text);
        }
      }
    }
  });
});
