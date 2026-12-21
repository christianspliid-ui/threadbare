/**
 * A claimed place gives a card (2026-12-21).
 *
 * Christian, 2026-12-21: "i picture that towns have their own slow basic emergent economy
 * and that the gods can either manipulate those and or create/consecreate/manipulate those
 * or specific magic/holy sites". The cards that push a town (open its markets, keep its
 * stores, steel its walls) and the cards that work a holy site already resolve in the
 * engine, but they were offered only by the rung market and almost never reached a hand.
 * Christian, 2026-12-18 (deck decision): "places, mortals and rivals give cards too".
 * So the first time the god claims a place, that place gives one card that fits it.
 *
 * ─── Constants ───────────────────────────────────────
 * | PLACE_GIVES_CARD            | true | Whether a claimed place gives a card at all |
 * | PLACE_CARD_UNREST_AT        | 0.5  | Unrest at or above this: the town gives its calming card |
 * | PLACE_CARD_POOR_BELOW       | 0.4  | Prosperity below this: the town gives its trade card |
 * | PLACE_CARDS_TOWN            | …    | A town's cards, in the order tried |
 * | PLACE_CARDS_SITE            | …    | A shrine's or holy site's cards, in the order tried |
 */

/** `false`: claiming a place gives no card. */
export const PLACE_GIVES_CARD = true;

/** A town this restless gives the card that calms it. */
export const PLACE_CARD_UNREST_AT = 0.5;
export const PLACE_CARD_FOR_UNREST = 'loc.keep_vigil';

/** A town this poor gives the card that opens its trade. */
export const PLACE_CARD_POOR_BELOW = 0.4;
export const PLACE_CARD_FOR_POOR = 'loc.open_markets';

/**
 * A town's cards. The place's id picks where in the list to start, so two towns give
 * different cards; the first one the god does not hold is given.
 */
export const PLACE_CARDS_TOWN: readonly string[] = [
  'loc.stoke_forges',
  'loc.keep_stores',
  'loc.lay_footings',
  'loc.steel_walls',
  'loc.bless_harvest',
  'loc.tend_sick',
  'loc.open_markets',
  'loc.keep_vigil',
  'loc.guide_caravan',
  'loc.reveal_vein',
];

/** A shrine's or other holy site's cards, tried in order. */
export const PLACE_CARDS_SITE: readonly string[] = [
  'loc.sanctify_square',
  'loc.place_of_power',
  'loc.ward',
  'loc.keep_vigil',
];

/** Location subtypes that count as a holy site, not a town. */
export const PLACE_CARD_SITE_SUBTYPES: readonly string[] = ['shrine', 'temple', 'sanctum', 'ruin', 'landmark'];

/** The notice. Slots: `{place}`, `{card}`. */
export const PLACE_CARD_NOTICE = 'New card from {place}: {card}.';
export const PLACE_CARD_PLACE_FALLBACK = 'a place you hold';
