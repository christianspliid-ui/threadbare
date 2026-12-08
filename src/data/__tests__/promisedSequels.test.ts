import { describe, expect, it } from 'vitest';
import { getUnifiedTemplateById } from '../unified-action-templates';
import {
  GRANDMOTHERS_ROAD_ID, PROMISED_SEQUELS, SEED_THE_GRANDMOTHERS_ROAD, SEED_THE_THIRD_SCHOLAR, THIRD_SCHOLAR_ID,
} from '../encounters/promised-sequels';

/** Every `encounter_seed` effect anywhere under a value. */
function seedsIn(value: unknown, out: Array<{ templateId?: string }> = []): Array<{ templateId?: string }> {
  if (Array.isArray(value)) { for (const v of value) seedsIn(v, out); return out; }
  if (value && typeof value === 'object') {
    const o = value as Record<string, unknown>;
    if (o.kind === 'encounter_seed') out.push(o as { templateId?: string });
    for (const v of Object.values(o)) seedsIn(v, out);
  }
  return out;
}

describe('promised sequels', () => {
  it('are registered, seed-only, and never draw a cast from where the mortal stands', () => {
    for (const template of PROMISED_SEQUELS) {
      const registered = getUnifiedTemplateById(template.id);
      expect(registered?.name).toBe(template.name);
      expect(registered?.drawable).toBe(false);
      expect(registered?.supportBundle ?? []).toHaveLength(0);
    }
  });

  it('never use a pronoun for the mortal, who can be anyone', () => {
    const prose = JSON.stringify(PROMISED_SEQUELS);
    expect(prose).not.toMatch(/\{name\}(?:'s)? (?:she|he|her|his|him)\b/iu);
    expect(prose).not.toContain('the agent');
  });

  it('a failed step leaves a mark, so the loss is not empty', () => {
    for (const template of PROMISED_SEQUELS) {
      const step = template.steps[0] as { failureMetadata?: { effects?: ReadonlyArray<{ kind: string }> } };
      const effects = step.failureMetadata?.effects ?? [];
      expect(effects.some(effect => effect.kind === 'hidden_mark')).toBe(true);
    }
  });

  it("Pilgrim's Offering plants the grandmother's visit from the carried ending", () => {
    const planted = seedsIn(getUnifiedTemplateById('reputation.heart.pilgrims_offering'))
      .filter(s => s.templateId === GRANDMOTHERS_ROAD_ID);
    expect(planted.length).toBeGreaterThan(0);
    expect(SEED_THE_GRANDMOTHERS_ROAD.templateId).toBe(GRANDMOTHERS_ROAD_ID);
  });

  it("The Oracle Consulted plants the scholar's visit when the letter is answered", () => {
    const planted = seedsIn(getUnifiedTemplateById('reputation.eye.the_oracle_consulted'))
      .filter(s => s.templateId === THIRD_SCHOLAR_ID);
    expect(planted.length).toBeGreaterThan(0);
    expect(SEED_THE_THIRD_SCHOLAR.templateId).toBe(THIRD_SCHOLAR_ID);
  });
});
