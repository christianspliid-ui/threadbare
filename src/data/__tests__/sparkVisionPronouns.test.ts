import { describe, it, expect } from 'vitest';
import { SPARK_VISION_CATALOG } from '../spark-vision-catalog';
import { testingTransitionIn } from '../meeting-narrative-prose';
import { ambitionPronounsFor, resolveAmbitionPronouns } from '../../engine/ambitionProse';

// Agent round 22: a chosen woman's paths read "They whisper" and the line after
// choosing read "You keep your attention on them".
describe('a path speaks of the mortal as she or he', () => {
  const fill = (text: string, gender: unknown) => resolveAmbitionPronouns(text, ambitionPronounsFor(gender));

  it('leaves no token behind for any gender', () => {
    for (const vision of SPARK_VISION_CATALOG) {
      for (const gender of ['female', 'male', undefined]) {
        expect(fill(vision.prose, gender), vision.id).not.toMatch(/[{}]/);
      }
    }
  });

  it('reads as before for a mortal of no recorded gender', () => {
    const puppet = SPARK_VISION_CATALOG.find(v => v.id === 'vision.shadow.puppetmaster');
    expect(fill(puppet?.prose ?? '', undefined)).toMatch(/^They whisper in the ear/);
  });

  it('agrees the verb with she', () => {
    const puppet = SPARK_VISION_CATALOG.find(v => v.id === 'vision.shadow.puppetmaster');
    expect(fill(puppet?.prose ?? '', 'female')).toMatch(/^She whispers in the ear/);
    const all = SPARK_VISION_CATALOG.map(v => fill(v.prose, 'female')).join(' ');
    expect(all).not.toMatch(/\bShe (do|have|are|want|sit|see|bear|ask|give|fear|whisper) /);
    expect(all).toContain('She does not advance.');
  });

  it('the line after choosing names her', () => {
    expect(testingTransitionIn('female')).toBe('You keep your attention on her. A moment arrives that will settle part of who she becomes.');
    expect(testingTransitionIn(undefined)).toBe('You keep your attention on them. A moment arrives that will settle part of who they become.');
  });
});
