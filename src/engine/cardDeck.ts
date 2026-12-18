/**
 * The god's deck: a small starter set by god type, and one card won per finished story.
 *
 * Christian, 2026-12-18: "start the game with a set of generics based on your god type and
 * you can aquire more cards as you play the game"; chose "Small deck, win a card per story".
 *
 * The library and the repertoire's access rules are unchanged. This module only says which
 * of the cards a god *may* hold from the start they hold today (`starterDeckIds`), and adds
 * the rest through a pick of three when a held mortal's story is won (`offerCardsForWonStory`,
 * `takeOfferedCard`). Pure and seedless: an offer is chosen by a hash of the story's id.
 */

import type { GameState } from '../types/gameState';
import type { UnifiedAction } from '../types/unifiedAction';
import type { ReachDomain } from '../types/traits';
import type { SphereName } from '../types/index';
import type { EssenceEarnedBySphere } from '../types/influence';
import type { EchoDefinition } from '../types/echo';
import { NUDGE_CARD_LIBRARY, PLAY_PROFILES, nudgeCardMember, type NudgeCardMember } from '../data/nudge-card-library';
import { LOSS_OUTCOMES } from '../types/unifiedAction';
import { isRoutineTemplate } from './attentionCadence';
import { cardJob } from './encounters/cardJob';
import { toHungerId } from '../types/hunger';
import {
  buildRepertoire,
  echoCardsFromDefinitions,
  isMemberUnlocked,
  memberAccess,
  type AscendantSpheres,
  type RepertoireContext,
} from './nudgeCardRepertoire';

export { starterDeckIds, inDeck, STARTER_SECONDARY_SIGNATURES } from './nudgeCardRepertoire';

/** `false` gives every god every card they may hold from the first scene, as before 2026-12-18. */
export const SMALL_STARTER_DECK: boolean = true;
/** Cards offered when a story is won. The player keeps one. */
export const CARD_OFFER_SIZE = 3;
/**
 * Ticks between two offers at least. A game with four held mortals wins some sixty stories
 * an age (tune:reading, seed 42); one card for each would hand over the whole library by
 * summer. At 24 a played age gives about a dozen cards on top of the ten a god starts with.
 */
export const CARD_OFFER_MIN_TICKS_APART = 24;
/** Offers kept waiting at most; an older one is dropped unpicked rather than piling up. */
export const CARD_OFFERS_WAITING_MAX = 3;

/** Three cards offered for a won story. */
export interface CardOffer {
  /** The won story's action id. */
  readonly id: string;
  readonly tick: number;
  readonly actorId: string;
  readonly actorName: string;
  readonly sceneName: string;
  readonly cardIds: readonly string[];
}

function isStarting(member: NudgeCardMember): boolean {
  return (member.unlock?.kind ?? 'starting') === 'starting';
}

/** The repertoire context a running game reads its cards with: one place, three callers. */
/** The fields of the game state a god's cards are read from. `GameState` satisfies it. */
export interface DeckStateSlice {
  readonly ascendantIdentity?: {
    readonly sphereAlignment?: { readonly primary?: SphereName; readonly secondary?: SphereName };
    readonly hungerId?: string;
  } | null;
  readonly unlockedActionIds?: readonly string[];
  readonly essenceEarnedBySphere?: EssenceEarnedBySphere;
  readonly foundationSpheresFound?: readonly SphereName[];
  readonly echoDefinitions?: readonly EchoDefinition[];
  readonly wonCardIds?: readonly string[];
}

export function repertoireContextOf(state: DeckStateSlice | null | undefined): RepertoireContext | undefined {
  const identity = state?.ascendantIdentity;
  if (!identity) return undefined;
  return {
    primary: identity.sphereAlignment?.primary,
    secondary: identity.sphereAlignment?.secondary,
    hunger: toHungerId(identity.hungerId),
    unlockedActionIds: new Set(state?.unlockedActionIds ?? []),
    essenceEarnedBySphere: state?.essenceEarnedBySphere,
    discovered: state?.foundationSpheresFound,
    echoCards: echoCardsFromDefinitions(state?.echoDefinitions ?? []),
    ...(SMALL_STARTER_DECK ? { wonCardIds: state?.wonCardIds ?? [] } : {}),
  };
}

/** FNV-1a, for an order that is fixed per story and differs between stories. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Up to `CARD_OFFER_SIZE` cards the god does not hold and may: first a card of the kind of
 * moment the story was (its Reach), then cards with a job no earlier pick has, so the three
 * are three different things to gain.
 */
export function pickOfferCards(state: GameState, storyId: string, reach: ReachDomain | undefined): readonly string[] {
  const context = repertoireContextOf(state);
  if (!context) return [];
  const spheres: AscendantSpheres = { primary: context.primary, secondary: context.secondary };
  const held = new Set(buildRepertoire(context).map(e => e.member.id));
  const pool = NUDGE_CARD_LIBRARY
    .filter(m => isStarting(m) && m.hunger === undefined && !held.has(m.id))
    .filter(m => isMemberUnlocked(m, context) && PLAY_PROFILES[m.id])
    .map(m => ({ m, own: memberAccess(m, spheres) !== 'locked', order: hash(`${storyId}:${m.id}`) }))
    // The god's own kinds of card first; another sphere's card only once those run short.
    .sort((a, b) => Number(b.own) - Number(a.own) || a.order - b.order || a.m.id.localeCompare(b.m.id))
    .map(x => x.m);
  const picked: NudgeCardMember[] = [];
  const jobs = new Set<string>();
  const take = (m: NudgeCardMember) => { picked.push(m); jobs.add(cardJob(PLAY_PROFILES[m.id])); };
  const ofTheMoment = pool.find(m => reach !== undefined && m.reach === reach);
  if (ofTheMoment) take(ofTheMoment);
  for (const m of pool) {
    if (picked.length >= CARD_OFFER_SIZE) break;
    if (picked.includes(m) || jobs.has(cardJob(PLAY_PROFILES[m.id]))) continue;
    take(m);
  }
  for (const m of pool) {
    if (picked.length >= CARD_OFFER_SIZE) break;
    if (!picked.includes(m)) take(m);
  }
  return picked.map(m => m.id);
}

/**
 * A held mortal's story was won: queue three cards to pick from. Nothing for a chore, a
 * loss, a mortal the god does not hold, or a god who holds every card already.
 */
export function offerCardsForWonStory(
  state: GameState,
  action: UnifiedAction,
  reach: ReachDomain | undefined,
  args: { readonly actorName: string; readonly sceneName: string; readonly tick: number; readonly held: boolean },
): CardOffer | null {
  if (!SMALL_STARTER_DECK) return null;
  try {
    if (!args.held || !action.resolved || !action.outcome) return null;
    if ((LOSS_OUTCOMES as ReadonlySet<string>).has(action.outcome)) return null;
    if (isRoutineTemplate(action.templateId)) return null;
    const waiting = state.pendingCardOffers ?? [];
    if (waiting.some(o => o.id === action.actionId)) return null;
    if (state.lastCardOfferTick !== undefined && args.tick - state.lastCardOfferTick < CARD_OFFER_MIN_TICKS_APART) return null;
    const cardIds = pickOfferCards(state, action.actionId, reach);
    if (cardIds.length === 0) return null;
    const offer: CardOffer = {
      id: action.actionId, tick: args.tick, actorId: action.actorId,
      actorName: args.actorName, sceneName: args.sceneName, cardIds,
    };
    state.pendingCardOffers = [...waiting, offer].slice(-CARD_OFFERS_WAITING_MAX);
    state.lastCardOfferTick = args.tick;
    return offer;
  } catch {
    return null;
  }
}

/**
 * Take one card of a waiting offer (or none, with `cardId` null). Returns the two state
 * fields to write; the same objects when the offer is unknown or the card is not in it.
 */
export function takeOfferedCard(
  state: Pick<GameState, 'pendingCardOffers' | 'wonCardIds'>,
  offerId: string,
  cardId: string | null,
): { readonly pendingCardOffers: readonly CardOffer[]; readonly wonCardIds: readonly string[]; readonly taken: boolean } {
  const waiting = state.pendingCardOffers ?? [];
  const won = state.wonCardIds ?? [];
  const offer = waiting.find(o => o.id === offerId);
  if (!offer) return { pendingCardOffers: waiting, wonCardIds: won, taken: false };
  const rest = waiting.filter(o => o.id !== offerId);
  if (cardId === null) return { pendingCardOffers: rest, wonCardIds: won, taken: false };
  if (!offer.cardIds.includes(cardId) || !nudgeCardMember(cardId)) return { pendingCardOffers: waiting, wonCardIds: won, taken: false };
  return { pendingCardOffers: rest, wonCardIds: won.includes(cardId) ? won : [...won, cardId], taken: true };
}

/** The offer an open story's aftermath shows: its own, else the oldest one waiting for that mortal. */
export function cardOfferFor(
  waiting: readonly CardOffer[] | undefined,
  actionId: string | undefined,
  actorId: string | undefined,
): CardOffer | null {
  const offers = waiting ?? [];
  return offers.find(o => actionId !== undefined && o.id === actionId)
    ?? offers.find(o => actorId !== undefined && o.actorId === actorId)
    ?? null;
}
