/** The world's introduction (2026-12-17): pages built from the Chronicle's own lines. */
import { describe, it, expect } from 'vitest';
import { buildWorldIntro, noteWorldIntroSeen, worldIntroPending } from '../worldIntro';
import type { BeforeYouWokeGroup } from '../worldPastWords';
import { WORLD_INTRO_LINES_PER_PAGE } from '../../data/world-intro-content';
import type { ColdOpenState } from '../coldOpen';

const line = (id: string) => ({ id, segments: [{ text: id }] });
const group = (key: BeforeYouWokeGroup['key'], ids: string[], count = ids.length): BeforeYouWokeGroup =>
  ({ key, title: key, count, lines: ids.map(line) });
const first = { id: 'a1', name: 'Mirael', place: { id: 'l1', name: 'Pale Camp' }, placeLine: line('place-past') };

describe('buildWorldIntro', () => {
  const ALL_PAGES = ['here', 'elder', 'living', 'coming'] as const;

  it('shows two pages by default: where the First stands and what is coming', () => {
    const pages = buildWorldIntro({
      groups: [group('elder', ['e1']), group('living', ['w1'])],
      first,
      doomName: 'The Reckoning',
    });
    expect(pages.map(p => p.key)).toEqual(['here', 'coming']);
  });

  it('orders the pages: here, before, living memory, what is coming', () => {
    const pages = buildWorldIntro({
      groups: [group('elder', ['e1', 'e2', 'e3']), group('settling', ['s1']), group('living', ['w1'])],
      first,
      doomName: 'The Reckoning',
      order: ALL_PAGES,
    });
    expect(pages.map(p => p.key)).toEqual(['here', 'elder', 'living', 'coming']);
    expect(pages[0].lines[0].segments.map(s => s.text).join('')).toBe('Mirael is at Pale Camp.');
    expect(pages[0].lines[0].segments.filter(s => s.ref).map(s => s.ref?.id)).toEqual(['a1', 'l1']);
    expect(pages[0].lines[1].id).toBe('place-past');
    expect(pages[1].lines).toHaveLength(WORLD_INTRO_LINES_PER_PAGE);
    expect(pages[2].lines.map(l => l.id)).toEqual(['w1']);
    expect(pages[3].lines[0].segments.map(s => s.text).join('')).toContain('The Reckoning');
  });

  it('leaves out a page with nothing to say, and tells of the settling when no war is remembered', () => {
    const pages = buildWorldIntro({
      groups: [group('elder', ['elder:empty'], 0), group('settling', ['s1', 's2', 's3']), group('living', ['living:empty'], 0)],
      first: { id: 'a1', name: 'Mirael' },
      order: ALL_PAGES,
    });
    expect(pages.map(p => p.key)).toEqual(['living']);
    expect(pages[0].lines.map(l => l.id)).toEqual(['s1', 's2']);
    expect(buildWorldIntro({ groups: [], first: null })).toEqual([]);
  });
});

describe('worldIntroPending', () => {
  const cold = (over: Partial<ColdOpenState>): ColdOpenState =>
    ({ candidate: {} as ColdOpenState['candidate'], bondTick: null, remembered: { origin: false, drive: false, name: false }, ...over });

  it('is owed once, after the bond of a cold open', () => {
    expect(worldIntroPending({})).toBe(false);
    expect(worldIntroPending({ coldOpen: cold({}) })).toBe(false);
    const bonded = { coldOpen: cold({ bondTick: 0 }) };
    expect(worldIntroPending(bonded)).toBe(true);
    const seen = { ...bonded, ...noteWorldIntroSeen(bonded) };
    expect(worldIntroPending(seen)).toBe(false);
    expect(noteWorldIntroSeen(seen)).toEqual({});
    expect(noteWorldIntroSeen({})).toEqual({});
  });
});
