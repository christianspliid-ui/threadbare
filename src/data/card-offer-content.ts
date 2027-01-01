import { STEP_PLAY_LIMIT } from './loop-shape';

/** Words of the card offer a won story makes (engine/cardDeck.ts, 2026-12-18). */

/** The heading over the three offered cards. A choice, so it stays words. */
export const CARD_OFFER_HEADING = 'Take one card';
/** The heading once a card is taken. */
export const CARD_OFFER_TAKEN_HEADING = 'Added to your scene deck';
/** The heading's hover. */
export const CARD_OFFER_TOOLTIP_ID = 'ui.card.offer';
export const CARD_OFFER_TOOLTIP = {
  label: 'A card from a won story',
  desc: 'A story you win offers three cards. The one you take joins your scene deck and can be dealt into any later scene. It is not one of the cards you play on the map. The other two are gone.',
};
/** The deck count on the god's rail, and its hover. */
export const DECK_COUNT_TOOLTIP_ID = 'ui.card.deck';
/** The hand bar's slot marks (`STEP_PLAY_LIMIT`): one pip per priced card the step takes. */
export const STEP_SLOTS_TOOLTIP = {
  label: 'Cards this step',
  desc: `A step takes ${STEP_PLAY_LIMIT} cards that cost something, or one card that trades something (wear, notice, Doom, all or nothing) alone. Any other card with no price takes no slot.`,
};
export const DECK_COUNT_TOOLTIP = {
  label: 'Your scene deck',
  desc: 'The cards a scene can deal you. You start with a few set by your spheres and your hunger, and win more from stories. They are apart from the cards you play on the map.',
};
