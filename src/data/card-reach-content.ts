/**
 * card-reach-content — how far from the god's presence each card lands.
 *
 * Christian, 2026-12-12: "default should be the hex the god stands on, but some cards
 * and some abilities should allow for extension of range in some cases. like dnd spells
 * the answer depends on the 'spell'".
 *
 * So a card has a cast range, one of four words, and a card not listed here is `touch`:
 * it lands only on the hex the presence stands on. The lists below are the cards whose
 * nature carries further: sight, dreams and whispers, a herald, a bolt from the sky.
 * A thread still reaches its mortal or place from anywhere (`targetActions.ts`).
 *
 * The player-facing word is "Range" (word list: Cast range). "Reach" already names the
 * eight Reaches, so it is not used for this on screen.
 *
 * To tune: move a card between lists, or change a range's hexes. Nothing else reads
 * distances for cards.
 */

export type CastRange = 'touch' | 'near' | 'far' | 'anywhere';

/** Hexes from the presence for each range; null = no limit. */
export const CAST_RANGE_HEXES: Record<CastRange, number | null> = {
  touch: 0,
  near: 2,
  far: 5,
  anywhere: null,
};

export const DEFAULT_CAST_RANGE: CastRange = 'touch';

/** The cards that reach past the god's own hex. Everything else is `touch`. */
const CARDS_BY_RANGE: Record<Exclude<CastRange, 'touch'>, readonly string[]> = {
  // Close work done from a short way off: reading the land around you, a strike, a claim.
  near: [
    'hex.survey', 'hex.read_currents', 'hex.dowse_resources', 'hex.read_stones',
    'hex.smite', 'hex.scatter',
    'hex.claim_dominion', 'loc.rebuke_rival',
  ],
  // Sight, and what travels by itself: a gaze, a dream, a whisper, a herald.
  far: [
    'observe_agent',
    'divine.perceive.cast_attention', 'divine.perceive.listen_for_a_name',
    'divine.perceive.read_the_threads', 'divine.perceive.taste_the_wake', 'divine.perceive.refine_the_hush',
    'dream_sending', 'whisper_insight', 'hex.plant_dream', 'hex.whisper_intuition', 'hex.bestow_vision',
    'hex.send_herald',
  ],
  // Scrying is seeing from afar by its nature.
  anywhere: ['scry_agent'],
};

const RANGE_BY_CARD: ReadonlyMap<string, CastRange> = new Map(
  (Object.entries(CARDS_BY_RANGE) as [CastRange, readonly string[]][]).flatMap(([range, ids]) => ids.map(id => [id, range] as const)),
);

/** Every card id that is given a range above. For the test that each one is a real card. */
export const CARDS_WITH_A_CAST_RANGE: readonly string[] = [...RANGE_BY_CARD.keys()];

export function castRangeOf(templateId: string): CastRange {
  return RANGE_BY_CARD.get(templateId) ?? DEFAULT_CAST_RANGE;
}

/** Hexes from the presence this card can land; null = anywhere. */
export function cardReachHexes(templateId: string): number | null {
  return CAST_RANGE_HEXES[castRangeOf(templateId)];
}

/** The mark's figure beside a card: the hexes, or ∞. Touch shows no mark. */
export function castRangeFigure(range: CastRange): string | null {
  if (range === 'touch') return null;
  const hexes = CAST_RANGE_HEXES[range];
  return hexes === null ? '∞' : String(hexes);
}

/** The mark's hover: the word for the concept lives here, not on the row. */
export const CAST_RANGE_TOOLTIP: Record<CastRange, string> = {
  touch: 'Lands only on the hex your presence stands on.',
  near: `Lands up to ${CAST_RANGE_HEXES.near} hexes from your presence.`,
  far: `Lands up to ${CAST_RANGE_HEXES.far} hexes from your presence.`,
  anywhere: 'Lands anywhere on the map.',
};
