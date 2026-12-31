/**
 * Build twenty-four — ways to win beside sphere growth, judged by what bound mortals do.
 */
import { describe, expect, it } from 'vitest';
import { WorldGraph } from '../graph';
import { completedWinPath, measureWinPathDetail, measureWinPaths, WIN_DOMINION_TARGET, WIN_LEGEND_TARGET } from '../winPaths';
import { UNIFIED_ACTION_TEMPLATES } from '../../data/unified-action-templates';
import { ENCOUNTER_TEMPLATES } from '../../data/encounter-content';
import type { ChapterRecord } from '../../types/chapterRecord';

const STORY = ENCOUNTER_TEMPLATES.find(t => t.routine !== true)!.id;
const ROUTINE = UNIFIED_ACTION_TEMPLATES.find(t => t.routine === true)!.id;

function world() {
  const g = new WorldGraph();
  g.addNode({ id: 'asc', type: 'actor', name: 'God', properties: {} });
  for (const id of ['a', 'b', 'x']) g.addNode({ id, type: 'actor', name: id, properties: {} });
  for (const id of ['a', 'b']) g.addEdge({ id: `t_${id}`, source: 'asc', target: id, type: 'thread', properties: {} });
  return g;
}
const rec = (actorId: string, templateId: string, outcome: string, godPaid = true) =>
  ({ actorId, templateId, outcome, threaded: actorId !== 'x', routine: templateId === ROUTINE, ...(godPaid ? { godPaid: true } : {}) }) as unknown as ChapterRecord;

describe('measureWinPaths (build twenty-four)', () => {
  it('legend counts won story chapters of bound mortals only', () => {
    const g = world();
    const archive = [
      rec('a', STORY, 'success'), rec('b', STORY, 'contested_won'), rec('a', STORY, 'failure'),
      rec('a', ROUTINE, 'success'), rec('x', STORY, 'success'),
    ];
    const legend = measureWinPaths({ graph: g, ascendantId: 'asc', chapterArchive: archive }).find(p => p.id === 'legend')!;
    expect(legend.current).toBe(2);
    expect(legend.progress).toBeCloseTo(2 / WIN_LEGEND_TARGET);
  });

  it('dominion counts distinct places bound mortals own or control', () => {
    const g = world();
    for (const id of ['p1', 'p2', 'p3']) g.addNode({ id, type: 'location', name: id, properties: {} });
    g.addEdge({ id: 'e1', source: 'a', target: 'p1', type: 'owns', properties: {} });
    g.addEdge({ id: 'e2', source: 'b', target: 'p1', type: 'controls', properties: {} });
    g.addEdge({ id: 'e3', source: 'b', target: 'p2', type: 'owns', properties: {} });
    g.addEdge({ id: 'e4', source: 'x', target: 'p3', type: 'owns', properties: {} });
    const dom = measureWinPaths({ graph: g, ascendantId: 'asc', chapterArchive: [] }).find(p => p.id === 'dominion')!;
    expect(dom.current).toBe(2);
    expect(dom.target).toBe(WIN_DOMINION_TARGET);
  });

  it('dominion counts the rooms of one location as that location, once (2026-12-31)', () => {
    const g = world();
    g.addNode({ id: 'town', type: 'location', name: 'Stoneheim', properties: {} });
    for (const id of ['vault', 'temple']) g.addNode({ id, type: 'location', name: id, properties: { parentLocationId: 'town' } });
    g.addEdge({ id: 'e1', source: 'a', target: 'vault', type: 'controls', properties: {} });
    g.addEdge({ id: 'e2', source: 'a', target: 'temple', type: 'owns', properties: {} });
    g.addEdge({ id: 'e3', source: 'b', target: 'town', type: 'owns', properties: {} });
    const detail = measureWinPathDetail({ graph: g, ascendantId: 'asc', chapterArchive: [] });
    expect(detail.holdings.map(h => h.name)).toEqual(['Stoneheim']);
  });

  it('apotheosis completes when a bound mortal becomes an aspect', () => {
    const g = world();
    g.addEdge({ id: 'asp', source: 'asc', target: 'a', type: 'aspect_of', properties: {} });
    const paths = measureWinPaths({ graph: g, ascendantId: 'asc', chapterArchive: [] });
    expect(paths.find(p => p.id === 'apotheosis')!.progress).toBe(1);
    expect(completedWinPath(paths)).toBe('apotheosis');
  });

  it('a mortal who let go of the thread keeps their won stories in the legend', () => {
    const g = world();
    g.removeEdge('t_b');
    g.updateNode('b', { properties: { storyEnded: { kind: 'grief', tick: 9, scene: 's' } } });
    const archive = [rec('a', STORY, 'success'), rec('b', STORY, 'success'), rec('x', STORY, 'success')];
    const legend = measureWinPaths({ graph: g, ascendantId: 'asc', chapterArchive: archive }).find(p => p.id === 'legend')!;
    expect(legend.current).toBe(2);
  });

  it('a story the god never touched does not count toward the legend', () => {
    const g = world();
    const archive = [rec('a', STORY, 'success'), rec('a', STORY, 'success', false), rec('b', STORY, 'success', false)];
    const legend = measureWinPaths({ graph: g, ascendantId: 'asc', chapterArchive: archive }).find(p => p.id === 'legend')!;
    expect(legend.current).toBe(1);
  });

  it('nothing completes in a fresh world', () => {
    expect(completedWinPath(measureWinPaths({ graph: world(), ascendantId: 'asc', chapterArchive: [] }))).toBeNull();
  });
});
