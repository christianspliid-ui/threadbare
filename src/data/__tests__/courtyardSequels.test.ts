/**
 * What The Courtyard Duel promised is kept (2026-12-16, `courtyard-sequels.ts`).
 */
import { describe, expect, it } from 'vitest';
import { getUnifiedTemplateById } from '../unified-action-templates';
import { COURTYARD_SEQUELS, GARRISON_LEDGER_ID, SECOND_BOUT_ID } from '../encounters/courtyard-sequels';
import { resolveAftermathVariant } from '../../types/unifiedAction';

interface SeedLike { readonly templateId?: string; readonly inheritContext?: boolean }

function seedsIn(value: unknown, out: SeedLike[] = []): SeedLike[] {
  if (Array.isArray(value)) { for (const v of value) seedsIn(v, out); return out; }
  if (value && typeof value === 'object') {
    const o = value as Record<string, unknown>;
    if (o.kind === 'encounter_seed') out.push(o as SeedLike);
    for (const v of Object.values(o)) seedsIn(v, out);
  }
  return out;
}

const DUEL_ID = 'enc.courtyard_duel';

describe('the courtyard duel keeps its promises', () => {
  it('the sequels are registered, seed-only, and use no pronoun for the mortal', () => {
    for (const template of COURTYARD_SEQUELS) {
      expect(getUnifiedTemplateById(template.id)?.drawable).toBe(false);
    }
    expect(JSON.stringify(COURTYARD_SEQUELS)).not.toMatch(/\{name\}(?:'s)? (?:she|he|her|his|him)\b/iu);
  });

  it('a win on skill plants the ledger, and a loss on either arm can plant the second bout, with the duel\'s own cast', () => {
    const duel = getUnifiedTemplateById(DUEL_ID)!;
    const config = duel.aftermathConfig!;
    const ledger = seedsIn(config.variants!.positive!.outcomeEffects?.success).filter(s => s.templateId === GARRISON_LEDGER_ID);
    expect(ledger.length).toBe(1);
    for (const arm of ['positive', 'negative'] as const) {
      const lost = resolveAftermathVariant(config, [{ stepIndex: 0, choiceId: arm } as never], 'failure');
      expect(lost.changes.some(c => c.polarity === 'loss'), arm).toBe(true);
      const bout = seedsIn(lost.reactions).filter(s => s.templateId === SECOND_BOUT_ID);
      expect(bout.length, arm).toBe(1);
      expect(bout.every(s => s.inheritContext)).toBe(true);
    }
  });

  it('a lost sequel leaves something the world keeps', () => {
    for (const template of COURTYARD_SEQUELS) {
      const step = template.steps[0] as { failureMetadata?: { effects?: readonly unknown[] } };
      expect(step.failureMetadata?.effects?.length ?? 0, template.id).toBeGreaterThanOrEqual(2);
      expect(template.aftermathConfig?.fallback.byOutcome?.failure?.changes?.length, template.id).toBeGreaterThan(0);
    }
  });
});
