/**
 * Moment cards: each Reach brings two cards of its own into a dealt hand, beside
 * what the god's repertoire deals, and they answer in their own words.
 */
import { describe, expect, it } from 'vitest';
import { dealHand, DEALT_NUDGE_ID_PREFIX } from '../encounters/dealHand';
import { cardJob } from '../encounters/cardJob';
import { buildRepertoire, memberAccess } from '../nudgeCardRepertoire';
import { MOMENT_MEMBERS, NUDGE_CARD_LIBRARY, PLAY_PROFILES, cardDisplayTitle } from '../../data/nudge-card-library';
import { MOMENT_CARD_ANSWERS } from '../../data/moment-card-answers';
import { cardAnswerLine } from '../../data/card-answer-content';
import { DEAL_HAND_MAX, DEAL_MOMENT_CARDS_MAX, SCENE_HAND_MAX } from '../../data/nudge-constants';
import { REACH_DOMAINS } from '../../types/traits';
import type { ActionStep } from '../../types/unifiedAction';

const repertoire = buildRepertoire({ primary: 'mind', secondary: 'spirit', hunger: 'witness', unlockedActionIds: new Set() });
const context = { primarySphere: 'mind', secondarySphere: 'spirit' } as const;
const step = (reach: string | undefined, extra: Partial<ActionStep> = {}) =>
  ({ deal: { count: 4 }, reach, ...extra }) as unknown as Parameters<typeof dealHand>[0];
const ids = (s: Parameters<typeof dealHand>[0]) =>
  dealHand(s, repertoire, context).nudges.map(n => n.libraryCardId ?? '');

describe('moment cards', () => {
  it('are two for each Reach, each with a title, a profile and both answers', () => {
    for (const reach of REACH_DOMAINS) {
      expect(MOMENT_MEMBERS.filter(m => m.reach === reach)).toHaveLength(DEAL_MOMENT_CARDS_MAX);
    }
    for (const member of MOMENT_MEMBERS) {
      expect(cardDisplayTitle(member), member.id).not.toBe(member.typeId);
      expect(PLAY_PROFILES[member.id]?.effectLine, member.id).toBeTruthy();
      expect(MOMENT_CARD_ANSWERS[member.id]?.held, member.id).toBeTruthy();
      expect(MOMENT_CARD_ANSWERS[member.id]?.broke, member.id).toBeTruthy();
      expect(NUDGE_CARD_LIBRARY.some(m => m.id === member.id)).toBe(true);
    }
    expect(Object.keys(MOMENT_CARD_ANSWERS).sort()).toEqual(MOMENT_MEMBERS.map(m => m.id).sort());
  });

  it('are held by every god, whatever their spheres', () => {
    for (const member of MOMENT_MEMBERS) {
      expect(memberAccess(member, { primary: 'life', secondary: 'time' })).toBe('full');
      expect(memberAccess(member, {})).toBe('full');
    }
  });

  it('lead the hand on a step of their Reach, beside the cards the deal asked for', () => {
    const without = ids(step(undefined));
    const iron = ids(step('iron'));
    expect(iron.slice(0, 2).sort()).toEqual(['card.boost.moment.iron', 'card.mercy.moment.iron']);
    // A hand with room grows by the moment cards; a full hand of five keeps its size and
    // the moment cards take the place of the weakest dealt cards.
    expect(iron).toHaveLength(Math.min(without.length + DEAL_MOMENT_CARDS_MAX, SCENE_HAND_MAX));
    // One card per job: the moment's own odds card holds that job, so the repertoire's
    // plain odds card gives its slot to the next card with a job of its own.
    const jobs = iron.map(id => cardJob(PLAY_PROFILES[id]));
    expect(new Set(jobs).size).toBe(jobs.length);
    expect(iron).not.toContain('card.boost.core');
    expect(without).toContain('card.boost.core');
  });

  it('never reach a step of another Reach, and never push a hand past its ceiling', () => {
    for (const reach of REACH_DOMAINS) {
      const dealt = ids(step(reach)).filter(id => id.includes('.moment.'));
      expect(dealt.every(id => id.endsWith(`.${reach}`)), reach).toBe(true);
    }
    const authored = Array.from({ length: DEAL_HAND_MAX - 1 }, (_, i) => ({ id: `own_${i}`, forecastDelta: 0 }));
    const full = dealHand(step('gold', { nudges: authored } as never), repertoire, context);
    expect(authored.length + full.nudges.length).toBeLessThanOrEqual(DEAL_HAND_MAX);
    expect(full.nudges.every(n => n.id.startsWith(DEALT_NUDGE_ID_PREFIX))).toBe(true);
  });

  it('answer in their own line on their Reach', () => {
    const id = 'card.boost.moment.iron';
    expect(cardAnswerLine(id, 'iron', 'success')).toBe(MOMENT_CARD_ANSWERS[id].held);
    expect(cardAnswerLine(id, 'iron', 'failure')).toBe(MOMENT_CARD_ANSWERS[id].broke);
  });
});
