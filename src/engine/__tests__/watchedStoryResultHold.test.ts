/**
 * Agent round 16: a second held mortal's story opened before the first one's ending was
 * shown. For a few ticks after a held mortal's story ends, the gate stays hers.
 */
import { describe, expect, it } from 'vitest';
import { WorldGraph } from '../graph';
import { filterForWatchedStory, watchedStoryOwner } from '../watchedStory';
import { WATCHED_STORY_RESULT_HOLD_TICKS } from '../../data/loop-shape';
import { ENCOUNTER_TEMPLATES } from '../../data/encounter-content';

const STORY = ENCOUNTER_TEMPLATES.find(t => t.routine !== true)!.id;

function graph(ended: Record<string, number | undefined>, mode: 'pause' | 'auto_resolve' = 'pause'): WorldGraph {
  const g = new WorldGraph();
  g.addNode({ id: 'asc', type: 'actor', name: 'God', properties: {} });
  for (const [id, end] of Object.entries(ended)) {
    g.addNode({ id, type: 'actor', name: id, properties: {} });
    g.addEdge({
      id: `t_${id}`, source: 'asc', target: id, type: 'thread',
      properties: {
        courtPosition: 'retinue', tier: 1, attentionMode: mode, establishedTick: 0,
        ...(end !== undefined ? { lastStoryChapterEndTick: end } : {}),
      } as unknown as Record<string, unknown>,
    });
  }
  return g;
}

describe('the result hold after a watched story', () => {
  it('keeps the gate with the mortal whose story just ended, then opens it', () => {
    const g = graph({ a: 20, b: undefined });
    expect(WATCHED_STORY_RESULT_HOLD_TICKS).toBeGreaterThan(0);
    expect(watchedStoryOwner(g, [], 20)).toBe('a');
    expect(watchedStoryOwner(g, [], 20 + WATCHED_STORY_RESULT_HOLD_TICKS - 1)).toBe('a');
    expect(watchedStoryOwner(g, [], 20 + WATCHED_STORY_RESULT_HOLD_TICKS)).toBeNull();
  });

  it('holds the other mortal to daily life, and never the one whose story ended', () => {
    const g = graph({ a: 20, b: undefined });
    const owner = watchedStoryOwner(g, [], 21);
    expect(filterForWatchedStory([{ templateId: STORY }], 'b', g, owner, 21)).toEqual([]);
    expect(filterForWatchedStory([{ templateId: STORY }], 'a', g, owner, 21)).toHaveLength(1);
  });

  it('ignores a mortal who is not asked about, a future stamp, and a call without a tick', () => {
    expect(watchedStoryOwner(graph({ a: 20 }, 'auto_resolve'), [], 21)).toBeNull();
    expect(watchedStoryOwner(graph({ a: 30 }), [], 21)).toBeNull();
    expect(watchedStoryOwner(graph({ a: 20 }), [])).toBeNull();
  });
});
