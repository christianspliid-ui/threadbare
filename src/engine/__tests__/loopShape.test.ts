/**
 * The loop model (`npm run model:loops`): every loop that a constant sets must turn inside its
 * parent as often as the model's band says, so a retune that pulls one loop out of the age
 * (a thread tier that arrives after the Ordeal, a sequel that returns after the Return, a
 * binding offered in winter) fails here and not in a played game.
 */
import { describe, it, expect } from 'vitest';
import { buildLoops, verdict, ageShape, bindingOfferTicks, tierTicks, RETURN_DELAYS } from '../../../scripts/loop-model';
import { storyBreathForHeld, heldSequelDelayTicks, FIRST_THREAD_TEMPLATE_PREFIX, RETURN_DELAY_MAX_TICKS, STORY_BREATH_MIN_TICKS, STORY_BREATH_MAX_TICKS, CHAPTER_SPACING_TICKS, CHAPTER_STORY_TICKS } from '../../data/loop-shape';
import { TICKS_PER_DAY } from '../../data/attention-constants';

describe('the loop model', () => {
  it('lists every loop with finite numbers and a band', () => {
    const loops = buildLoops();
    expect(loops.length).toBeGreaterThanOrEqual(20);
    expect(new Set(loops.map(l => l.id)).size).toBe(loops.length);
    for (const l of loops) {
      expect(Number.isFinite(l.perAge)).toBe(true);
      expect(Number.isFinite(l.perParent)).toBe(true);
      expect(l.want[0]).toBeLessThanOrEqual(l.want[1]);
    }
  });

  it('every loop a constant sets fits inside its parent', () => {
    const off = buildLoops().filter(l => l.from === 'code' && verdict(l) === 'off').map(l => `${l.name}: ${l.perParent.toFixed(2)} outside ${l.want.join(' to ')}`);
    expect(off).toEqual([]);
  });

  it('one age is four seasons inside one year', () => {
    const age = ageShape();
    expect(age.closes / TICKS_PER_DAY).toBeLessThanOrEqual(30);
    expect(age.seasonTicks.every(t => t >= 2 * TICKS_PER_DAY)).toBe(true);
  });

  it('the chapter clock shares one pace among the mortals held', () => {
    expect(storyBreathForHeld(1)).toBe(STORY_BREATH_MIN_TICKS);
    expect(storyBreathForHeld(3)).toBe(CHAPTER_SPACING_TICKS * 3 - CHAPTER_STORY_TICKS);
    expect(storyBreathForHeld(12)).toBe(STORY_BREATH_MAX_TICKS);
    expect(storyBreathForHeld(Number.NaN)).toBe(STORY_BREATH_MIN_TICKS);
    for (let n = 1; n < 8; n++) expect(storyBreathForHeld(n + 1)).toBeGreaterThanOrEqual(storyBreathForHeld(n));
  });

  it('mortals are offered before autumn and the last one has a week or more', () => {
    const age = ageShape();
    const offers = bindingOfferTicks();
    expect(offers.length).toBeGreaterThanOrEqual(3);
    expect(Math.max(...offers)).toBeLessThan(age.crisisAt);
    expect((age.returnAt - Math.max(...offers)) / TICKS_PER_DAY).toBeGreaterThanOrEqual(7);
  });

  it("the First's thread reaches tier 4 before the Crisis, so the Apotheosis can be offered", () => {
    expect(tierTicks()[4]).toBeLessThan(ageShape().crisisAt);
  });

  it('nothing planted waits longer than a season to come back', () => {
    for (const [name, ticks] of Object.entries(RETURN_DELAYS)) expect(ticks, name).toBeLessThanOrEqual(RETURN_DELAY_MAX_TICKS);
  });
});

describe('a held mortal\'s promised story is her next chapter', () => {
  const base = { authoredDelayTicks: 36, breathTicks: 12, targetIsHeld: true, templateId: 'rival.strike.sequel', isAppointment: false };

  it('holds the authored delay under her story breath', () => {
    expect(heldSequelDelayTicks(base)).toBe(12);
  });

  it('keeps a shorter authored delay, and the authored one when the breath is unknown', () => {
    expect(heldSequelDelayTicks({ ...base, authoredDelayTicks: 5 })).toBe(5);
    expect(heldSequelDelayTicks({ ...base, breathTicks: 0 })).toBe(36);
  });

  it('leaves alone a mortal nobody holds, the First\'s own thread and an appointment', () => {
    expect(heldSequelDelayTicks({ ...base, targetIsHeld: false })).toBe(36);
    expect(heldSequelDelayTicks({ ...base, templateId: `${FIRST_THREAD_TEMPLATE_PREFIX}patron.rent_day` })).toBe(36);
    expect(heldSequelDelayTicks({ ...base, isAppointment: true })).toBe(36);
    expect(heldSequelDelayTicks({ ...base, templateId: undefined })).toBe(36);
    expect(heldSequelDelayTicks({ ...base, authoredDelayTicks: 96 })).toBe(96);
  });
});
