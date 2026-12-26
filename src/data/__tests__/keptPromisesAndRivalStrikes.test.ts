import { describe, expect, it } from 'vitest';
import { getUnifiedTemplateById, UNIFIED_ACTION_TEMPLATES } from '../unified-action-templates';
import {
  AUDIT_REACHES_THE_FORGE_ID, CAPTAIN_BRINGS_A_BLADE_ID, CAPTAIN_WITHOUT_A_COMPANY_ID,
  COURIER_WITHOUT_CERTAINTY_ID, KEPT_PROMISES, MAN_WHO_WAS_LED_ID, SECOND_THRESHOLD_ID,
  WHAT_THE_RIVER_KEPT_ID,
} from '../encounters/kept-promises';
import {
  BURNED_HAND_ID, EVERY_DEBT_BUT_ONE_ID, NAME_SEQUELS, SALT_FISH_ID, SOMEBODY_KNOCKS_ID,
  THE_KITCHEN_BOOK_ID, THE_OTHER_SHOULDER_ID, THE_STOPPED_RIVER_ID, UNPAID_RENT_ID,
} from '../encounters/name-sequels';
import { RIVAL_STRIKES, STRIKE_SEQUELS, SMOKE_UNDER_THE_DOOR_ID, THE_CARVED_PEG_ID } from '../encounters/rival-strikes';

interface SeedLike { readonly templateId?: string; readonly inheritContext?: boolean }

/** Every `encounter_seed` effect anywhere under a value. */
function seedsIn(value: unknown, out: SeedLike[] = []): SeedLike[] {
  if (Array.isArray(value)) { for (const v of value) seedsIn(v, out); return out; }
  if (value && typeof value === 'object') {
    const o = value as Record<string, unknown>;
    if (o.kind === 'encounter_seed') out.push(o as SeedLike);
    for (const v of Object.values(o)) seedsIn(v, out);
  }
  return out;
}

type StepLike = {
  readonly failureMetadata?: { readonly effects?: ReadonlyArray<{ readonly kind: string }> };
  readonly nudges?: ReadonlyArray<{ readonly name: string }>;
};

const NEW_SCENES = [...KEPT_PROMISES, ...NAME_SEQUELS, ...RIVAL_STRIKES];

describe('kept promises and rival strikes', () => {
  it('are registered and seed-only', () => {
    for (const template of NEW_SCENES) {
      const registered = getUnifiedTemplateById(template.id);
      expect(registered?.name).toBe(template.name);
      expect(registered?.drawable).toBe(false);
    }
  });

  it('never use a pronoun for the mortal, who can be anyone', () => {
    const prose = JSON.stringify(NEW_SCENES);
    expect(prose).not.toMatch(/\{name\}(?:'s)? (?:she|he|her|his|him)\b/iu);
    expect(prose).not.toContain('the agent');
  });

  it('a lost final step leaves something the world keeps', () => {
    for (const template of NEW_SCENES) {
      const last = template.steps[template.steps.length - 1] as unknown as StepLike;
      const effects = last.failureMetadata?.effects ?? [];
      expect(effects.length, template.id).toBeGreaterThanOrEqual(2);
      expect(template.aftermathConfig?.fallback.byOutcome?.failure?.changes?.length, template.id).toBeGreaterThan(0);
    }
  });

  it('every card name is short enough for the hand', () => {
    for (const template of NEW_SCENES) {
      for (const step of template.steps as unknown as StepLike[]) {
        for (const nudge of step.nudges ?? []) expect(nudge.name.split(' ').length, nudge.name).toBeLessThanOrEqual(4);
      }
    }
  });

  it.each([
    ['liminal.quest.soul_ferryman', WHAT_THE_RIVER_KEPT_ID],
    ['liminal.quest.soul_ferryman', COURIER_WITHOUT_CERTAINTY_ID],
    ['liminal.quest.road_ambush', CAPTAIN_WITHOUT_A_COMPANY_ID],
    ['enc.brink_rescue', MAN_WHO_WAS_LED_ID],
    ['enc.brink_rescue', SECOND_THRESHOLD_ID],
    ['crafting.quest.flawed_steel', AUDIT_REACHES_THE_FORGE_ID],
    ['crafting.quest.flawed_steel', CAPTAIN_BRINGS_A_BLADE_ID],
    ['reputation.stone.the_stones_judgement', UNPAID_RENT_ID],
    ['reputation.eye.the_blinded_oracle', BURNED_HAND_ID],
    ['reputation.gold.the_merchants_favor', EVERY_DEBT_BUT_ONE_ID],
    ['reputation.power.the_renowned_duel', THE_OTHER_SHOULDER_ID],
    ['reputation.veil.the_silent_chamber', THE_KITCHEN_BOOK_ID],
    ['reputation.veil.the_veiled_consultation', THE_STOPPED_RIVER_ID],
    ['reputation.iron.warlords_tribute', SOMEBODY_KNOCKS_ID],
    ['reputation.gold.the_unmarked_crossing', SALT_FISH_ID],
  ])('%s plants %s with its own cast', (planterId, sequelId) => {
    const planted = seedsIn(getUnifiedTemplateById(planterId)).filter(s => s.templateId === sequelId);
    expect(planted.length).toBeGreaterThan(0);
    expect(planted.every(s => s.inheritContext === true)).toBe(true);
  });

  it('the grudge family has more than one answer', () => {
    const family = UNIFIED_ACTION_TEMPLATES.filter(t => t.tags?.includes('#rival_strike'));
    expect(family.length).toBeGreaterThanOrEqual(4);
  });
});

describe('the fire\'s clue is followed (2026-12-26)', () => {
  it('both endings of Smoke Under the Door plant The Carved Peg', () => {
    const planted = seedsIn(getUnifiedTemplateById(SMOKE_UNDER_THE_DOOR_ID)).filter(s => s.templateId === THE_CARVED_PEG_ID);
    expect(planted.length).toBe(2);
    expect(planted.every(s => s.inheritContext === true)).toBe(true);
  });

  it('The Carved Peg is registered, seed-only, outside the grudge family, and names no pronoun', () => {
    for (const template of STRIKE_SEQUELS) {
      const registered = getUnifiedTemplateById(template.id);
      expect(registered?.drawable).toBe(false);
      expect(registered?.tags ?? []).not.toContain('#rival_strike');
      const last = template.steps[template.steps.length - 1] as unknown as StepLike;
      expect(last.failureMetadata?.effects?.length ?? 0).toBeGreaterThanOrEqual(2);
    }
    expect(JSON.stringify(STRIKE_SEQUELS)).not.toMatch(/\{name\}(?:'s)? (?:she|he|her|his|him)\b/iu);
  });
});
