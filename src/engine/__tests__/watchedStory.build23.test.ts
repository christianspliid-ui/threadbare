/**
 * Build twenty-three — one watched story at a time. While one paused mortal's
 * story chapter is open, another paused mortal starts no story of her own
 * choosing; her daily life, her journey goal and a compelled story go on.
 */
import { describe, expect, it } from 'vitest';
import { WorldGraph } from '../graph';
import { filterForWatchedStory, isWatchedStory, orderPausedActorsByDrought, watchedStoryOwner } from '../watchedStory';
import type { UnifiedAction } from '../../types/unifiedAction';
import { UNIFIED_ACTION_TEMPLATES } from '../../data/unified-action-templates';
import { ENCOUNTER_TEMPLATES } from '../../data/encounter-content';

const ROUTINE = UNIFIED_ACTION_TEMPLATES.find(t => t.routine === true)!.id;
const STORY = ENCOUNTER_TEMPLATES.find(t => t.routine !== true)!.id;

function graph(modes: Record<string, 'pause' | 'auto_resolve' | null>, lastStart: Record<string, number> = {}): WorldGraph {
  const g = new WorldGraph();
  g.addNode({ id: 'asc', type: 'actor', name: 'God', properties: {} });
  for (const [id, mode] of Object.entries(modes)) {
    g.addNode({ id, type: 'actor', name: id, properties: {} });
    if (!mode) continue;
    g.addEdge({
      id: `t_${id}`, source: 'asc', target: id, type: 'thread',
      properties: {
        courtPosition: 'retinue', tier: 1, attentionMode: mode, ticksAtCurrentTier: 0, establishedTick: 0,
        totalEssenceSpent: 0, maintenanceCurrent: true, readBackstoryTier: 0,
        ...(lastStart[id] !== undefined ? { lastStoryChapterStartTick: lastStart[id] } : {}),
      } as unknown as Record<string, unknown>,
    });
  }
  return g;
}

const action = (actorId: string, templateId: string, extra: Partial<UnifiedAction> = {}): UnifiedAction =>
  ({ actionId: `a_${actorId}_${templateId}`, actorId, templateId, startTick: 0, currentStep: 0, resolved: false, ...extra }) as UnifiedAction;

describe('watched story (build twenty-three)', () => {
  it('a paused mortal\'s open story is watched; routine, resolved, background and unbound ones are not', () => {
    const g = graph({ a: 'pause', b: 'auto_resolve', c: null });
    expect(isWatchedStory(g, action('a', STORY))).toBe(true);
    expect(isWatchedStory(g, action('a', ROUTINE))).toBe(false);
    expect(isWatchedStory(g, action('a', STORY, { resolved: true }))).toBe(false);
    expect(isWatchedStory(g, action('a', STORY, { effectiveTier: 'background' }))).toBe(false);
    expect(isWatchedStory(g, action('b', STORY))).toBe(false);
    expect(isWatchedStory(g, action('c', STORY))).toBe(false);
  });

  it('the owner is the earliest-started watched story', () => {
    const g = graph({ a: 'pause', b: 'pause' });
    expect(watchedStoryOwner(g, [])).toBeNull();
    expect(watchedStoryOwner(g, [action('b', STORY, { startTick: 5 }), action('a', STORY, { startTick: 3 })])).toBe('a');
  });

  it('a story open past the hold cap no longer holds the others back', () => {
    const g = graph({ a: 'pause', b: 'pause' });
    const acts = [action('a', STORY, { startTick: 0 }), action('b', STORY, { startTick: 10 })];
    expect(watchedStoryOwner(g, acts, 14)).toBe('a');
    expect(watchedStoryOwner(g, acts, 15)).toBe('b');
    expect(watchedStoryOwner(g, acts, 40)).toBeNull();
  });

  it('another paused mortal keeps only daily life, her journey goal and a compelled story', () => {
    const g = graph({ a: 'pause', b: 'pause', c: 'auto_resolve' });
    const entries = [
      { templateId: STORY }, { templateId: ROUTINE },
      { templateId: STORY, journeyGoal: true }, { templateId: STORY, compelledTarget: true },
    ];
    expect(filterForWatchedStory(entries, 'b', g, 'a', 1)).toEqual(entries.slice(1));
    // The owner herself, an unbound-pace mortal, and no open story: pass-through.
    expect(filterForWatchedStory(entries, 'a', g, 'a', 1)).toBe(entries);
    expect(filterForWatchedStory(entries, 'c', g, 'a', 1)).toBe(entries);
    expect(filterForWatchedStory(entries, 'b', g, null, 1)).toBe(entries);
  });

  it('paused mortals decide longest-drought first; everyone else keeps their place', () => {
    const g = graph({ x: null, a: 'pause', y: null, b: 'pause', c: 'pause' }, { a: 90, b: 10, c: 50 });
    const order = orderPausedActorsByDrought(['x', 'a', 'y', 'b', 'c'].map(id => ({ id })), g, 100).map(n => n.id);
    expect(order).toEqual(['x', 'b', 'y', 'c', 'a']);
  });
});

describe('a paused mortal\'s stories surface (build twenty-three)', () => {
  it('background rises to shaping on "Asks you" only', async () => {
    const { surfaceForPausedMortal } = await import('../watchedStory');
    const g = graph({ a: 'pause', b: 'auto_resolve' });
    expect(surfaceForPausedMortal(g, 'a', 'background')).toBe('shaping');
    expect(surfaceForPausedMortal(g, 'a', 'story_beat')).toBe('story_beat');
    expect(surfaceForPausedMortal(g, 'a', 'invisible')).toBe('invisible');
    expect(surfaceForPausedMortal(g, 'b', 'background')).toBe('background');
  });
});

describe('a seeded story waits its turn (build twenty-three)', () => {
  it('waits while another paused mortal\'s story is open, inside the cap', async () => {
    const { seedWaitsForWatchedStory } = await import('../watchedStory');
    const g = graph({ a: 'pause', b: 'pause', c: 'auto_resolve' });
    const acts = [action('a', STORY, { startTick: 0 })];
    expect(seedWaitsForWatchedStory(g, acts, 'b', STORY, 5)).toBe(true);
    expect(seedWaitsForWatchedStory(g, acts, 'b', ROUTINE, 5)).toBe(false);
    expect(seedWaitsForWatchedStory(g, acts, 'c', STORY, 5)).toBe(false);
    expect(seedWaitsForWatchedStory(g, acts, 'a', STORY, 5)).toBe(false);
    expect(seedWaitsForWatchedStory(g, acts, 'b', STORY, 30)).toBe(false);
  });
});
