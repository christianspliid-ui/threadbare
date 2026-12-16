/**
 * Card answers (card-answer-content.ts): every card the god can be dealt answers in
 * the Reach it was played into, and every line is readable prose.
 */
import { describe, expect, it } from 'vitest';
import { CARD_ANSWERS, cardAnswerLine } from '../card-answer-content';
import { MOMENT_CARD_ANSWERS } from '../moment-card-answers';
import { NUDGE_CARD_LIBRARY, PLAY_PROFILES } from '../nudge-card-library';
import { REACH_DOMAINS } from '../../types/traits';
import { cardBandLines } from '../../engine/encounters/nudges';
import type { ActionStep } from '../../types/unifiedAction';

const ALLOWED_TOKENS = new Set(['{name}', '{they}', '{them}', '{their}']);
// A pronoun subject before a present-tense verb renders "she know": lines stay in the past tense.
const PRESENT_AFTER_THEY = /\{they\} (are|is|have|has|know|want|need|do|does|were|was)\b/;

describe('card answers', () => {
  const dealable = NUDGE_CARD_LIBRARY.filter(m => PLAY_PROFILES[m.id] !== undefined);

  it('covers every dealable card type on every Reach', () => {
    const missing: string[] = [];
    for (const type of new Set(dealable.map(m => m.typeId))) {
      for (const reach of REACH_DOMAINS) {
        const row = CARD_ANSWERS[type]?.[reach];
        if (!row?.held?.trim() || !row?.broke?.trim()) missing.push(`${type}/${reach}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('writes each line as plain prose', () => {
    const bad: string[] = [];
    const all: Record<string, Record<string, { held: string; broke: string }>> = { ...CARD_ANSWERS, moment: MOMENT_CARD_ANSWERS };
    for (const [type, byReach] of Object.entries(all)) {
      for (const [reach, row] of Object.entries(byReach ?? {})) {
        for (const [side, line] of Object.entries(row)) {
          const at = `${type}/${reach}/${side}`;
          if (/[0-9]/.test(line)) bad.push(`${at}: numeral`);
          if (!/[.!?]$/.test(line)) bad.push(`${at}: no full stop`);
          if (PRESENT_AFTER_THEY.test(line)) bad.push(`${at}: present tense after {they}`);
          if (/\b(odds|roll|card|step)\b/i.test(line)) bad.push(`${at}: game word`);
          for (const token of line.match(/\{[^}]*\}/g) ?? []) {
            if (!ALLOWED_TOKENS.has(token)) bad.push(`${at}: token ${token}`);
          }
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it('says no line twice', () => {
    const seen = new Map<string, number>();
    for (const byReach of [...Object.values(CARD_ANSWERS), MOMENT_CARD_ANSWERS]) {
      for (const row of Object.values(byReach ?? {})) {
        for (const line of [row.held, row.broke]) seen.set(line, (seen.get(line) ?? 0) + 1);
      }
    }
    expect([...seen].filter(([, n]) => n > 1).map(([line]) => line)).toEqual([]);
  });

  it('reads held for any success band and broke for the rest, and stands aside when it has no row', () => {
    const id = 'card.boost.core';
    expect(cardAnswerLine(id, 'gold', 'success')).toBe(CARD_ANSWERS.boost!.gold.held);
    expect(cardAnswerLine(id, 'gold', 'success_at_cost')).toBe(CARD_ANSWERS.boost!.gold.held);
    expect(cardAnswerLine(id, 'gold', 'near_miss')).toBe(CARD_ANSWERS.boost!.gold.broke);
    expect(cardAnswerLine(id, 'gold', 'critical_failure')).toBe(CARD_ANSWERS.boost!.gold.broke);
    expect(cardAnswerLine(undefined, 'gold', 'success')).toBeUndefined();
    expect(cardAnswerLine('card.unknown', 'gold', 'success')).toBeUndefined();
    expect(cardAnswerLine(id, undefined, 'success')).toBeUndefined();
    expect(cardAnswerLine(id, 'gold', 'success', false)).toBeUndefined();
  });

  it('answers for a dealt card on the step record, and leaves an authored card its own line', () => {
    const step = {
      nudges: [
        { id: 'dealt.card.boost.core', libraryCardId: 'card.boost.core', name: 'Press The Odds', bandProse: { success: 'generic' } },
        { id: 'scene.own', libraryCardId: 'card.boost.core', name: 'Own', bandProse: { success: 'The scene wrote this.' } },
      ],
    } as unknown as ActionStep;
    const lines = cardBandLines(step, ['dealt.card.boost.core', 'scene.own'], 'success', true, 'iron');
    expect(lines.map(l => l.line)).toEqual([CARD_ANSWERS.boost!.iron.held, 'The scene wrote this.']);
    expect(cardBandLines(step, ['dealt.card.boost.core'], 'success', true)[0].line).toBe('generic');
  });
});
