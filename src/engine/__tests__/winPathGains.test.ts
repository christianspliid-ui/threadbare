/**
 * 2026-12-27 — every move of a way to win is named with what caused it, so a player can tie
 * the Mandate to what they did (agent players, round nine: "rose by itself").
 */
import { describe, expect, it } from 'vitest';
import { WorldGraph } from '../graph';
import {
  measureWinPathDetail, measureWinPaths, nearestApotheosisTier, storyCountsForLegend,
  winPathGains, winPathSeenOf, WIN_DOMINION_TARGET, WIN_LEGEND_TARGET,
} from '../winPaths';
import { WIN_PATH_GOAL_LINE, winPathGainLine } from '../../data/win-path-content';
import { projectRace, sampleRace, emptyRaceWatch } from '../raceForecast';
import { ENCOUNTER_TEMPLATES } from '../../data/encounter-content';
import type { ChapterRecord } from '../../types/chapterRecord';
import type { DoomClockState } from '../../types/doomClock';

const STORY = ENCOUNTER_TEMPLATES.find(t => t.routine !== true)!.id;

function world() {
  const g = new WorldGraph();
  g.addNode({ id: 'asc', type: 'actor', name: 'God', properties: {} });
  g.addNode({ id: 'kael', type: 'actor', name: 'Kael', properties: {} });
  g.addEdge({ id: 't_kael', source: 'asc', target: 'kael', type: 'thread', properties: { tier: 2 } });
  for (const id of ['blackwood', 'pinedale']) g.addNode({ id, type: 'location', name: id === 'blackwood' ? 'Blackwood' : 'Pinedale', properties: {} });
  return g;
}
const story = (actionId: string, over: Partial<ChapterRecord> = {}) =>
  ({ actionId, actorId: 'kael', actorName: 'Kael', templateId: STORY, templateName: 'The Errand', outcome: 'success', godPaid: true, threaded: true, ...over }) as unknown as ChapterRecord;
const state = (g: WorldGraph, archive: ChapterRecord[], tick = 10) => ({ graph: g, ascendantId: 'asc', chapterArchive: archive, tick });

describe('winPathGains', () => {
  it('names nothing on the first reading of an age', () => {
    const g = world();
    const s = state(g, [story('s1')]);
    expect(winPathGains(undefined, measureWinPathDetail(s), s)).toEqual([]);
  });

  it('a story won with the god\'s hand in it adds one to Legend and names the mortal and the story', () => {
    const g = world();
    const before = winPathSeenOf(measureWinPathDetail(state(g, [])));
    const s = state(g, [story('s1')]);
    const [gain] = winPathGains(before, measureWinPathDetail(s), s);
    expect(gain).toMatchObject({ path: 'legend', current: 1, target: WIN_LEGEND_TARGET, delta: 1 });
    expect(winPathGainLine(gain)).toBe(`Legend 1/${WIN_LEGEND_TARGET}. Kael won The Errand. ${WIN_PATH_GOAL_LINE}`);
  });

  it('a story won without the god moves nothing', () => {
    const g = world();
    const before = winPathSeenOf(measureWinPathDetail(state(g, [])));
    const s = state(g, [story('s1', { godPaid: undefined })]);
    expect(winPathGains(before, measureWinPathDetail(s), s)).toEqual([]);
    expect(storyCountsForLegend({ outcome: 'success' })).toBe(false);
    expect(storyCountsForLegend({ outcome: 'success', compelled: true })).toBe(true);
    expect(storyCountsForLegend({ outcome: 'success_at_cost', godPaid: true })).toBe(true);
    expect(storyCountsForLegend({ outcome: 'success', godPaid: true, routine: true })).toBe(false);
  });

  it('a claimed place adds one to Dominion as the god\'s; a place lost takes it away and says which', () => {
    const g = world();
    const before = winPathSeenOf(measureWinPathDetail(state(g, [])));
    g.addEdge({ id: 'c1', source: 'asc', target: 'blackwood', type: 'controls', properties: {} });
    g.addEdge({ id: 'o1', source: 'kael', target: 'pinedale', type: 'owns', properties: {} });
    const s = state(g, []);
    const detail = measureWinPathDetail(s);
    const [gain] = winPathGains(before, detail, s);
    expect(gain).toMatchObject({ path: 'dominion', current: 2, target: WIN_DOMINION_TARGET, delta: 2 });
    expect(winPathGainLine(gain)).toBe(`Dominion 2/${WIN_DOMINION_TARGET}. You claimed Blackwood and Kael holds Pinedale. ${WIN_PATH_GOAL_LINE}`);

    g.removeEdge('o1');
    const [fall] = winPathGains(winPathSeenOf(detail), measureWinPathDetail(s), s);
    expect(fall).toMatchObject({ path: 'dominion', current: 1, delta: -1 });
    expect(winPathGainLine(fall)).toBe(`Dominion 1/${WIN_DOMINION_TARGET}. Pinedale was lost.`);
  });

  it('Legend never runs backwards when a held mortal is lost by death', () => {
    const g = world();
    const archive = [story('s1'), story('s2')];
    expect(measureWinPaths(state(g, archive)).find(p => p.id === 'legend')!.current).toBe(2);
    g.removeEdge('t_kael');
    expect(measureWinPaths(state(g, archive)).find(p => p.id === 'legend')!.current).toBe(2);
  });

  it('binding a mortal does not add the stories they won before the bond', () => {
    const g = world();
    const archive = [story('old', { threaded: false }), story('s1')];
    expect(measureWinPaths(state(g, archive)).find(p => p.id === 'legend')!.current).toBe(1);
  });

  it('reads how near the nearest held mortal is to the Apotheosis', () => {
    const g = world();
    expect(nearestApotheosisTier({ graph: g, ascendantId: 'asc' })).toEqual({ tier: 2, mortalId: 'kael' });
  });
});

describe('the forecast reads every way to win', () => {
  const doom = (progress: number) => ({
    definitionArchetype: 'breach', currentTick: 0, totalTicks: 470, currentStage: 2, progress,
    stageTransitions: [0, 20, 40, 60, 80], expired: false, tickModifier: 1,
    nextEscalationSeverityModifier: 0, counterOmens: 0, resolvedEvents: [], bondTick: 0,
  }) as unknown as DoomClockState;

  /** Six daily samples: Doom climbs 2 points a day, sphere growth stays at zero, Legend climbs. */
  function watchWith(legendPerDay: number) {
    let watch = emptyRaceWatch();
    for (let day = 0; day < 6; day += 1) {
      watch = sampleRace(watch, day * 12, 0, 0.3 + day * 0.02, { spheres: 0, legend: day * legendPerDay, dominion: 0.08 });
    }
    return watch;
  }

  it('a god ahead on stories is not told the Doom lands first because its spheres stand still', () => {
    const watch = watchWith(0.1);
    const fills = { spheres: 0, legend: 0.5, dominion: 0.08 };
    const read = projectRace(watch, doom(0.4), 60, { mandateProgress: 0, trendRising: false, wayFills: fills });
    expect(read.state).not.toBe('hidden');
    expect(read.leadWay).toBe('legend');
    expect(read.state).toBe('mandate_first');
    // Sphere growth alone, as before, reads stalled.
    const old = projectRace(watch, doom(0.4), 60, { mandateProgress: 0, trendRising: false });
    expect(old.state).toBe('stalled');
  });

  it('with nothing rising the fullest way is the one the advice is for', () => {
    const watch = watchWith(0);
    const read = projectRace(watch, doom(0.4), 60, { mandateProgress: 0, trendRising: false, wayFills: { spheres: 0, legend: 0, dominion: 0.08 } });
    expect(read.state).not.toBe('hidden');
    expect(read.state).toBe('stalled');
    expect(read.leadWay).toBe('dominion');
  });
});
