/**
 * THR-1634 (E1 + E3) — the fired-template completion ratchet.
 *
 * Asserts clauses 1–3 of the plan's § What "complete" means for every id in
 * `FIRED_TEMPLATE_COMPLETION`, on the **shipped** template from
 * `getUnifiedTemplateById` (the lookup resolution uses) — never the authored
 * literal, because a field the converter drops type-checks and does nothing
 * (THR-838).
 */
import { REACH_DEAL_TAGS } from '../outcome-step-deal';
import { describe, expect, it } from 'vitest';
import { getUnifiedTemplateById } from '../unified-action-templates';
import { FIRED_TEMPLATE_COMPLETION } from '../content-eval/firedTemplateCompletion';
import { runnableStepSites, type UnifiedActionTemplate } from '../../types/unifiedAction';
import {
  authoredOutcomeBandsOnVariant,
  reachableLosingBandsOnPath,
} from '../../engine/debugOutcomePin';

const AFTERIMAGE_FIELDS = [
  'successAfterimage',
  'successAtCostAfterimage',
  'criticalSuccessAfterimage',
  'failureAfterimage',
  'criticalFailureAfterimage',
] as const;

function shipped(id: string): UnifiedActionTemplate {
  const template = getUnifiedTemplateById(id);
  if (!template) throw new Error(`${id} is not in the registry`);
  return template;
}

describe('THR-1634 E1 — a raw entry\'s deal reaches the shipped template', () => {
  it('carries barter_supplies\' declarations onto every shipped step', () => {
    const steps = runnableStepSites(shipped('encounter.barter_supplies').steps);
    expect(steps).toHaveLength(2);
    // 2026-12-31 — a chore's dealt hand is marked to hold no trade card (`noTrade`).
    expect(steps[0].step.deal).toEqual({ count: 4, tags: ['social', 'labor'], noTrade: true });
    expect(steps[1].step.deal).toEqual({ count: 4, tags: ['social', 'presence'], noTrade: true });
  });

  it('leaves an entry that declares no deal without one', () => {
    // political_intrigue is a sibling entry in the same file with no `deal`
    // (mend_equipment was, until S3 completed it; master_craftsman_challenge, until
    // THR-2128 did).
    // Build twenty-three: the completion pass adds no deal of its own, but the shipped
    // scene now deals each rolling step a hand fitted to its reach (DEAL_THEIRS_ALONE_SCENES).
    for (const site of runnableStepSites(shipped('encounter.political_intrigue').steps)) {
      if ((site.step.difficulty ?? 0) > 0) {
        expect(site.step.deal?.tags).toEqual(REACH_DEAL_TAGS[site.step.reach as keyof typeof REACH_DEAL_TAGS]);
      } else {
        expect(site.step.deal).toBeUndefined();
      }
    }
  });
});

describe('THR-1634 E3 — every listed fired template is complete', () => {
  it('lists each id once, and every id resolves', () => {
    expect(new Set(FIRED_TEMPLATE_COMPLETION).size).toBe(FIRED_TEMPLATE_COMPLETION.length);
    for (const id of FIRED_TEMPLATE_COMPLETION) expect(getUnifiedTemplateById(id), id).toBeDefined();
  });

  describe.each(FIRED_TEMPLATE_COMPLETION.map((id) => [id]))('%s', (id) => {
    const template = shipped(id);
    const sites = runnableStepSites(template.steps);

    it('clause 1 — the full afterimage ladder on every runnable step', () => {
      const missing: string[] = [];
      for (const site of sites) {
        for (const field of AFTERIMAGE_FIELDS) {
          if (!site.step[field]?.trim()) missing.push(`${site.label}.${field}`);
        }
      }
      expect(missing).toEqual([]);
    });

    it('clause 2 — every runnable step offers the god a verb', () => {
      // A hand: authored nudges or a deal declaration. (An authored choice used
      // to count too; THR-2161 retired `authoredChoices`.)
      const bare = sites
        .filter((site) => !(site.step.nudges?.length || site.step.deal))
        .map((site) => site.label);
      expect(bare).toEqual([]);
    });

    it('clause 3 — every aftermath path authors each losing band it can reach', () => {
      const config = template.aftermathConfig;
      if (!config) return; // clause 4: no aftermath ⇒ no new one owed.
      const keys = [...Object.keys(config.variants ?? {}), 'fallback'];
      const owed: string[] = [];
      for (const key of keys) {
        const authored = authoredOutcomeBandsOnVariant(template, key);
        for (const band of reachableLosingBandsOnPath(template, key)) {
          if (!authored.includes(band)) owed.push(`${key}:${band}`);
        }
      }
      expect(owed).toEqual([]);
    });
  });
});
