import { describe, expect, it } from 'vitest';
import { checkTranscript, findLeaks, findRepeatedScenes, findSilentSeasons, lateTickMs } from '../lib/play-transcript-checks.mjs';

const PROSE =
  'The bell tower at Wraithwood has leaned a hand further each winter, and this morning the ringer would not climb it.';

const scene = (date: string, text = PROSE, title = 'The Leaning Bell') =>
  ({ kind: 'scene', date, title, text, cards: [], played: null, result: '' }) as const;

describe('play transcript checks', () => {
  it('reports a scene whose text is shown twice', () => {
    const problems = findRepeatedScenes([scene('spring · year 1'), scene('autumn · year 1')]);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('The Leaning Bell');
    expect(problems[0]).toContain('autumn · year 1');
  });

  it('does not call two steps of one story a repeat', () => {
    expect(findRepeatedScenes([scene('spring · year 1'), scene('spring · year 1', `${PROSE} The ringer climbs.`)])).toEqual([]);
  });

  it('reports the name leaks a full run met', () => {
    const leaks = findLeaks([scene('spring · year 1', "She rested at Rhoen's Sublocation Type.healing Spring before the climb.")]);
    expect(leaks.some((l) => l.startsWith('code key in a name'))).toBe(true);
  });

  it('reports unfilled slots and stray keys, and passes clean prose', () => {
    expect(findLeaks([scene('s', '{Pronoun} woke knowing only that something could still change, far away.')])).toHaveLength(1);
    expect(findLeaks([{ kind: 'notice', date: 's', text: 'The want_take_aim began.' }])).toHaveLength(1);
    expect(findLeaks([scene('s')])).toEqual([]);
  });

  it('averages the pace over the end of the run', () => {
    const paces = [...Array(18).fill('100'), '400', '600'].map((text) => ({ kind: 'pace', text }) as const);
    expect(lateTickMs(paces)).toBe(500);
    expect(lateTickMs([])).toBeNull();
  });

  it('fails a run that got stuck or threw, and summarises one that did not', () => {
    expect(checkTranscript([{ kind: 'stuck', text: 'no ending after 1000 ticks' }]).problems).toHaveLength(1);
    const clean = checkTranscript([scene('spring · year 1'), { kind: 'ending', text: 'The age ends.' }]);
    expect(clean.problems).toEqual([]);
    expect(clean.summary[0]).toContain('reached the ending');
  });

  it('reports a finished season with no scene, but not the season still running', () => {
    const season = (date: string) => ({ kind: 'season', date, text: '' }) as const;
    const run = [season('spring · year 1'), scene('spring · year 1'), season('summer · year 1'), season('autumn · year 1')];
    expect(findSilentSeasons(run)).toEqual(['no scene in all of summer · year 1']);
    expect(findSilentSeasons([...run, { kind: 'ending', text: 'The age ends.' }])).toEqual([
      'no scene in all of summer · year 1',
      'no scene in all of autumn · year 1',
    ]);
  });
});
