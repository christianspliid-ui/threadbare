/**
 * Every lost fight leaves its own ending (2026-12-16, `fightLosses.ts`).
 */
import { describe, expect, it } from 'vitest';
import { FIGHT_LAIR_CONFRONT } from '../../encounters/fight-lair-confront';
import { FIGHT_DUEL_GRUDGE } from '../../encounters/fight-duel-grudge';
import { FIGHT_DUEL_BOUNTY, FIGHT_DUEL_BOUNTY_DEFENCE } from '../../encounters/fight-duel-bounty';
import { FIGHT_RESULT_ACTION_OUTCOME, FIGHT_RESULT_CHOICE_PREFIX } from '../../fight-constants';
import { FIGHT_LOSS_RESULTS } from '../fightLosses';
import { LOSS_OUTCOMES, resolveAftermathVariant } from '../../../types/unifiedAction';
import type { FightResult } from '../../../types/fight';

const FIGHTS = [FIGHT_LAIR_CONFRONT, FIGHT_DUEL_GRUDGE, FIGHT_DUEL_BOUNTY, FIGHT_DUEL_BOUNTY_DEFENCE];

/** Every string anywhere under a value. */
function strings(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(strings);
  if (value && typeof value === 'object') return Object.values(value).flatMap(strings);
  return [];
}

describe('a lost fight leaves its own ending', () => {
  it('the loss results are exactly the results whose outcome is a loss', () => {
    const lost = (Object.keys(FIGHT_RESULT_ACTION_OUTCOME) as FightResult[])
      .filter(r => LOSS_OUTCOMES.has(FIGHT_RESULT_ACTION_OUTCOME[r]));
    expect([...FIGHT_LOSS_RESULTS].sort()).toEqual(lost.sort());
  });

  for (const template of FIGHTS) {
    for (const result of FIGHT_LOSS_RESULTS) {
      it(`${template.id} · ${result}: a row naming the loss and effects at its own outcome`, () => {
        const variant = template.aftermathConfig!.variants![`${FIGHT_RESULT_CHOICE_PREFIX}${result}`]!;
        const outcome = FIGHT_RESULT_ACTION_OUTCOME[result];
        expect(variant.changes.some(c => c.polarity === 'loss')).toBe(true);
        expect(variant.changes.every(c => (c.concepts?.length ?? 0) > 0)).toBe(true);
        const effects = variant.outcomeEffects?.[outcome] ?? [];
        expect(effects.length).toBeGreaterThan(0);
        // Effect text is stored unfilled: a token there would reach the chronicle raw.
        for (const text of strings(effects)) expect(text, text).not.toMatch(/\{[a-z_:]+\}/);
        expect(variant.overview.split('. ').length).toBeGreaterThan(1);
      });
    }

    it(`${template.id}: a missing result memory still loses with an ending`, () => {
      const plain = resolveAftermathVariant(template.aftermathConfig!, undefined, 'failure');
      const grave = resolveAftermathVariant(template.aftermathConfig!, undefined, 'critical_failure');
      expect(plain.changes.length).toBeGreaterThan(0);
      expect(grave.changes.length).toBeGreaterThan(0);
    });
  }
});
