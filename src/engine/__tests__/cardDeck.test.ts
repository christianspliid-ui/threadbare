/**
 * The deck (2026-12-18): a small starter set by god type, one card won per finished story.
 * Christian chose "Small deck, win a card per story".
 */
import { describe, expect, it } from 'vitest';
import {
  CARD_OFFER_MIN_TICKS_APART,
  CARD_OFFER_SIZE,
  cardOfferFor,
  offerCardsForWonStory,
  pickOfferCards,
  repertoireContextOf,
  starterDeckIds,
  takeOfferedCard,
} from '../cardDeck';
import { buildRepertoire } from '../nudgeCardRepertoire';
import { NUDGE_CARD_LIBRARY, PLAY_PROFILES } from '../../data/nudge-card-library';
import { cardJob } from '../encounters/cardJob';
import type { GameState } from '../../types/gameState';
import type { UnifiedAction } from '../../types/unifiedAction';

const GOD = { sphereAlignment: { primary: 'mind', secondary: 'spirit' }, hungerId: 'hunger.witness' };
const state = (extra: Partial<GameState> = {}) => ({ ascendantIdentity: GOD, ...extra }) as unknown as GameState;
const won = (id: string, outcome = 'success') =>
  ({ actionId: id, actorId: 'kael', templateId: 'encounter.healers_oath', resolved: true, outcome }) as unknown as UnifiedAction;
const args = (tick: number, held = true) => ({ actorName: 'Kael', sceneName: "The Healer's Oath", tick, held });

describe('the starter deck', () => {
  it('is the common cards, one card per sphere of the god, and the hunger card', () => {
    const ids = [...starterDeckIds({ primary: 'mind', secondary: 'spirit', hunger: 'witness' })];
    expect(ids).toEqual([
      'card.boost.core', 'card.insurance.core', 'card.mercy.core', 'card.trait_card.core',
      'card.compulsion.signature.mind', 'card.kindled_ambition.signature.spirit', 'card.whisper.hunger.witness',
    ]);
  });

  it('is what a running game holds before any story is won, and no moment card is in it', () => {
    const held = buildRepertoire(repertoireContextOf(state())!).map(e => e.member);
    expect(held).toHaveLength(7);
    expect(held.some(m => m.reach !== undefined)).toBe(false);
  });

  it('leaves the old wide repertoire to a caller that names no won cards', () => {
    const wide = buildRepertoire({ primary: 'mind', secondary: 'spirit', hunger: 'witness' });
    expect(wide.length).toBeGreaterThan(20);
  });

  it('a Foundation sphere found in a ruin brings its cards', () => {
    const held = buildRepertoire(repertoireContextOf(state({ foundationSpheresFound: ['darkness'] }))!).map(e => e.member.id);
    expect(held).toContain('card.veil.signature.darkness');
  });
});

describe('a won story offers three cards', () => {
  it('offers cards the god does not hold, the story\'s own kind of moment first, three different jobs', () => {
    const ids = pickOfferCards(state(), 'ua_1', 'iron');
    expect(ids).toHaveLength(CARD_OFFER_SIZE);
    const held = new Set(buildRepertoire(repertoireContextOf(state())!).map(e => e.member.id));
    expect(ids.some(id => held.has(id))).toBe(false);
    expect(NUDGE_CARD_LIBRARY.find(m => m.id === ids[0])?.reach).toBe('iron');
    expect(new Set(ids.map(id => cardJob(PLAY_PROFILES[id]))).size).toBe(CARD_OFFER_SIZE);
    expect(pickOfferCards(state(), 'ua_1', 'iron')).toEqual(ids);
  });

  it('queues an offer for a held mortal\'s won story, and none for a loss, a chore or a stranger', () => {
    const s = state();
    expect(offerCardsForWonStory(s, won('ua_lost', 'failure'), 'iron', args(10))).toBeNull();
    expect(offerCardsForWonStory(s, won('ua_other'), 'iron', args(10, false))).toBeNull();
    const offer = offerCardsForWonStory(s, won('ua_1'), 'iron', args(10));
    expect(offer?.cardIds).toHaveLength(CARD_OFFER_SIZE);
    expect(s.pendingCardOffers).toEqual([offer]);
  });

  it('paces offers: the next win inside the gap offers nothing', () => {
    const s = state();
    offerCardsForWonStory(s, won('ua_1'), 'iron', args(10));
    expect(offerCardsForWonStory(s, won('ua_2'), 'gold', args(10 + CARD_OFFER_MIN_TICKS_APART - 1))).toBeNull();
    expect(offerCardsForWonStory(s, won('ua_3'), 'gold', args(10 + CARD_OFFER_MIN_TICKS_APART))).not.toBeNull();
  });

  it('the card taken joins the deck, at any sphere, and the offer is gone', () => {
    const s = state();
    const offer = offerCardsForWonStory(s, won('ua_1'), 'iron', args(10))!;
    const patch = takeOfferedCard(s, offer.id, offer.cardIds[0]);
    expect(patch.taken).toBe(true);
    expect(patch.pendingCardOffers).toEqual([]);
    const after = state({ wonCardIds: patch.wonCardIds });
    expect(buildRepertoire(repertoireContextOf(after)!).map(e => e.member.id)).toContain(offer.cardIds[0]);
    const offSphere = state({ wonCardIds: ['card.gambit.signature.chaos'] });
    expect(buildRepertoire(repertoireContextOf(offSphere)!).map(e => e.member.id)).toContain('card.gambit.signature.chaos');
  });

  it('refuses a card that was not offered, and finds an offer by story or by mortal', () => {
    const s = state();
    const offer = offerCardsForWonStory(s, won('ua_1'), 'iron', args(10))!;
    expect(takeOfferedCard(s, offer.id, 'card.boost.core').taken).toBe(false);
    expect(cardOfferFor(s.pendingCardOffers, 'ua_1', undefined)).toBe(offer);
    expect(cardOfferFor(s.pendingCardOffers, 'ua_9', 'kael')).toBe(offer);
    expect(cardOfferFor(s.pendingCardOffers, 'ua_9', 'mira')).toBeNull();
  });
});
