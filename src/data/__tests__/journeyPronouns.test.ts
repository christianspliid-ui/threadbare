import { describe, it, expect } from 'vitest';
import { JOURNEY_BEAT_TEMPLATES } from '../journey-content';
import { ambitionPronounsFor, resolveAmbitionPronouns } from '../../engine/ambitionProse';

/** Every line of a journey vision the player reads, with where it came from. */
function journeyLines(): { where: string; text: string }[] {
  const lines: { where: string; text: string }[] = [];
  for (const template of JOURNEY_BEAT_TEMPLATES) {
    for (const variant of template.variants) {
      const at = `${template.id}/${variant.key}`;
      lines.push({ where: `${at} setup`, text: variant.setupProse });
      lines.push({ where: `${at} tension`, text: variant.tensionProse });
      for (const choice of variant.choices) {
        lines.push({ where: `${at}/${choice.id} text`, text: choice.text });
        if (choice.effects.consequenceProse) lines.push({ where: `${at}/${choice.id} consequence`, text: choice.effects.consequenceProse });
        for (const line of Object.values(choice.effects.consequenceByOutcome ?? {})) {
          if (line) lines.push({ where: `${at}/${choice.id} outcome`, text: line });
        }
      }
    }
  }
  return lines;
}

/** The lines where "them" or "their" is someone other than the mortal. */
const OTHERS = ['tear them apart', 'reveals their true face', 'barely save themselves'];

describe('journey visions speak of the mortal by their own pronouns', () => {
  const lines = journeyLines();

  it('leaves no pronoun token unfilled for any gender', () => {
    for (const gender of ['female', 'male', undefined]) {
      for (const { where, text } of lines) {
        expect(resolveAmbitionPronouns(text, ambitionPronounsFor(gender)), where).not.toMatch(/[{}]/);
      }
    }
  });

  it('never calls a woman "they" (played 2026-12-06: "Seren stands at the height of their power")', () => {
    for (const { where, text } of lines) {
      if (OTHERS.some((phrase) => text.includes(phrase))) continue;
      const read = resolveAmbitionPronouns(text, ambitionPronounsFor('female'));
      expect(read, where).not.toMatch(/\b(they|them|their|theirs|themselves)\b/i);
    }
  });

  it('keeps verbs agreeing with the pronoun', () => {
    const she = (text: string) => resolveAmbitionPronouns(text, ambitionPronounsFor('female'));
    const they = (text: string) => resolveAmbitionPronouns(text, ambitionPronounsFor(undefined));
    expect(she('{they} {have} become, {they} {is} not, {they} need{s}')).toBe('she has become, she is not, she needs');
    expect(they('{they} {have} become, {they} {is} not, {they} need{s}')).toBe('they have become, they are not, they need');
  });
});
