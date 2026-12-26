/**
 * Places you hold — the words of the god rail's Places line (2026-12-21).
 *
 * Christian, 2026-12-21: "the whole essence economy, building map control and building
 * and control locations etc. is not existing yet". The engine already let the god claim a
 * place, tend it and lose it to a rival (`engine/essenceSources.ts`), but a claimed place
 * showed only as a sentence in the folded Covenants row, so nobody saw it pay. This line
 * puts each held place beside the essence it feeds: its own shape, what it pays a day,
 * and its state as a colour, with the words in the hover (CLAUDE.md "Symbols over words").
 *
 * ─── Constants ───────────────────────────────────────────────────
 * | HELD_PLACES_ON_RAIL        | true | Whether the Places line renders at all |
 * | HELD_PLACES_RAIL_MAX       | 8    | Chips shown before the rest fold into "+N" |
 * | HELD_PLACE_STATE_ORDER     | …    | Trouble first: desecrated, contested, unpaid, new, flowering |
 */
import type { SphereName } from '../types';

/** `false` hides the Places line; the Covenants row still lists the sources. */
export const HELD_PLACES_ON_RAIL = true;

/** Chips shown on the rail before the rest fold into one "+N" chip. */
export const HELD_PLACES_RAIL_MAX = 8;

/** A held place's state as the player reads it. */
export type HeldPlaceState = 'desecrated' | 'contested' | 'unpaid' | 'new' | 'flowering';

/** Chip order: the places that need the god come first. */
export const HELD_PLACE_STATE_ORDER: readonly HeldPlaceState[] = ['desecrated', 'contested', 'unpaid', 'new', 'flowering'];

/** The line's label and its hover. */
export const HELD_PLACES_LABEL = 'Places';
export const HELD_PLACES_HOVER = {
  label: 'Places you hold',
  /** `{places}` essence a day from places, `{total}` a day in all, `{upkeep}` what holding them costs a day, `{next}` what one more would add. */
  desc: 'Places pay {places} of the {total} essence you gain a day. Holding them costs {upkeep} a day, and the next place would cost {next} more. A rival god can contest a place and then desecrate it.',
} as const;

/**
 * Hover sentences by state. Slots: `{pay}` essence a day, `{sphere}` the sphere it pays in,
 * `{rival}` the rival god, `{tend}` and `{defend}` the cards' names.
 */
export const HELD_PLACE_HOVER: Readonly<Record<HeldPlaceState, string>> = {
  new: 'Held. Pays {pay} {sphere} essence a day. You see around it, and cards that need you on the spot can be played here from anywhere. Go near and play {tend} here to make it flower and pay double.',
  flowering: 'In flower. Pays {pay} {sphere} essence a day, double a new place. You see further around it, and cards that need you on the spot can be played here and beside it from anywhere.',
  unpaid: 'Upkeep unpaid. Pays {pay} {sphere} essence a day, but you could not pay its upkeep, so it will not grow.',
  contested: '{rival} is contesting it. It pays {pay} {sphere} essence a day, less than half. Until it is defended you must stand on it to play cards here. Play {defend} here before it is desecrated.',
  desecrated: '{rival} desecrated it. It pays nothing. Play {defend} here to take it back.',
};

/** The mark after a contested place's number: it needs the god now. */
export const HELD_PLACE_CONTESTED_MARK = '!';

/** The rival's name when the contesting god cannot be read. */
export const HELD_PLACE_RIVAL_FALLBACK = 'A rival god';

/** The card names when a template cannot be read. */
export const HELD_PLACE_TEND_FALLBACK = 'Tended Ground';
export const HELD_PLACE_DEFEND_FALLBACK = 'Held Against Them';

/** The "+N" chip's hover; `{n}` more places. */
export const HELD_PLACES_MORE_HOVER = '{n} more places you hold. Open Covenants below for the full list.';

/** Colour token by state (index.css). */
export const HELD_PLACE_STATE_COLOR: Readonly<Record<HeldPlaceState, string>> = {
  desecrated: 'var(--negative)',
  contested: 'var(--warning)',
  unpaid: 'var(--text-muted)',
  new: 'var(--text-primary)',
  flowering: 'var(--veil-gold)',
};

export type HeldPlaceSphere = SphereName | null;

/**
 * The notices a rival god's move on a held place raises (the tick loop's `contest_source`
 * and `desecrate_source` steps). They name the card that answers, so the notice is a
 * thing to do and not only news. Slots: `{rival}`, `{place}`, `{defend}`.
 */
export const RIVAL_SOURCE_NOTICES = {
  contested: '{rival} is contesting {place}. It pays you less than half. Play {defend} there before it is desecrated.',
  desecrated: '{rival} has desecrated {place}. It pays you nothing. Play {defend} there to take it back.',
} as const;

/** The place's name when it cannot be read. */
export const RIVAL_SOURCE_PLACE_FALLBACK = 'a place you hold';

/** Fill a rival-source notice. The card's name is the library's own (`loc.defend_source`). */
export function fillRivalSourceNotice(template: string, rival: string, place: string | null | undefined, defend: string = HELD_PLACE_DEFEND_FALLBACK): string {
  return template
    .replace('{rival}', rival || HELD_PLACE_RIVAL_FALLBACK)
    .replace('{place}', place || RIVAL_SOURCE_PLACE_FALLBACK)
    .replace('{defend}', defend);
}

/** Added to a place's hover once it has given its card. Slot: `{card}`. */
export const HELD_PLACE_GAVE_CARD = 'It gave you {card}.';
