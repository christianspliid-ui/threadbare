/**
 * Anchors: what the god has invested in gives sight and a place to cast from.
 *
 * Christian, 2026-12-22: "i picture that the god can invest in certain nodes in the
 * graph (consecreated places, threaded agents and artifacts) that could potentially
 * give line of sight and allow for the casting of god powers in that area."
 *
 * An anchor is a claimed place, the god's seat, a place or thing on a thread, or a
 * bound mortal. Each lifts the fog around itself, and a card with the default range
 * (touch: the god's own hex) can also be played at an anchor without walking there.
 *
 * The place cards (claim, take, tend, defend: range `circle`) are measured from the
 * presence until the god has earned more. Christian, 2027-01-02, on defending a place
 * from afar: "yes if you have the right powers/cards"; on claiming from what you hold:
 * "yes if you have the right powers/cards/through agents and threads"; on investing in
 * an artifact: "yes". So:
 *  - a deep thread carries them to the hex its mortal (or place) is on,
 *  - at `REACH_DEFEND_AFAR_RUNG` the defend card lands on any held place under attack,
 *  - at `REACH_CLAIM_SPREAD_RUNG` the claim cards land near any quiet held place,
 *  - an imbued artifact is an anchor wherever it is carried.
 * The powers come with the god's rung and widen the cards already in the hand: two more
 * cards would be near-copies, and the rung gift queue outlasts the age. What walking
 * still buys: a place claimed where the god stands starts one tending on, a desecrated
 * place is won back in person (or through a deep thread), and the circle's odds boost
 * stays where the god is.
 *
 * ─── Constants ───────────────────────────────────────────────────
 * | ANCHORS_ENABLED              | true | Master switch; false restores sight and range from the presence and bound mortals only |
 * | ANCHOR_SIGHT_PLACE           | 1    | Hexes a claimed place sees |
 * | ANCHOR_SIGHT_PLACE_FLOWERING | 2    | Hexes a tended, flowering place sees (as far as the god itself) |
 * | ANCHOR_SIGHT_SEAT            | 1    | Hexes the god's seat sees |
 * | ANCHOR_SIGHT_THREADED_PLACE  | 1    | Hexes a place on a thread sees |
 * | ANCHOR_REACH_PLACE           | 0    | Hexes from a claimed place a touch card lands (0 = its own hex) |
 * | ANCHOR_REACH_PLACE_FLOWERING | 1    | The same for a flowering place |
 * | ANCHOR_REACH_MORTAL          | 0    | Hexes from a bound mortal a touch card lands |
 * | ANCHOR_REACH_SEAT            | 0    | Hexes from the seat a touch card lands |
 * | EARNED_REACH_ENABLED         | true | Switch for everything below; false = the place cards from the presence only, no artifact anchors |
 * | REACH_THREAD_CARRIES_TIER    | 3    | Thread tier from which the place cards land where that thread ends (day 7 of holding; tier 2 comes before the claim card does) |
 * | REACH_DEFEND_AFAR_RUNG       | 2    | Rung from which a contested place is defended from anywhere (day 6) |
 * | REACH_CLAIM_SPREAD_RUNG      | 3    | Rung from which the claim cards spread from held places (day 11) |
 * | REACH_CLAIM_SPREAD_HEXES     | 3    | How far they spread. On six medium maps 53% of places have no neighbour within 2 hexes, 27% within 3 |
 * | CLAIM_IN_PERSON_SANCTITY     | 0.15 | Sanctity a place starts with when claimed on the hex the god stands on: one Tended Ground |
 * | ANCHOR_IMBUED_MAX            | 2    | Imbued artifacts that count at once, newest first |
 * | ANCHOR_SIGHT_ARTIFACT        | 1    | Hexes an imbued artifact sees |
 * | ANCHOR_REACH_ARTIFACT        | 0    | Hexes from it a touch card lands |
 */

export const ANCHORS_ENABLED: boolean = true;

/** @range 0–3 */
export const ANCHOR_SIGHT_PLACE = 1;
/** @range 0–4 */
export const ANCHOR_SIGHT_PLACE_FLOWERING = 2;
/** @range 0–3 */
export const ANCHOR_SIGHT_SEAT = 1;
/** @range 0–3 */
export const ANCHOR_SIGHT_THREADED_PLACE = 1;
/** @range 0–2 */
export const ANCHOR_REACH_PLACE = 0;
/** @range 0–3 */
export const ANCHOR_REACH_PLACE_FLOWERING = 1;
/** @range 0–2 */
export const ANCHOR_REACH_MORTAL = 0;
/** @range 0–2 */
export const ANCHOR_REACH_SEAT = 0;

export const EARNED_REACH_ENABLED: boolean = true;
/** @range 1–4 */
export const REACH_THREAD_CARRIES_TIER = 3;
/** @range 0–4 */
export const REACH_DEFEND_AFAR_RUNG = 2;
/** @range 0–4 */
export const REACH_CLAIM_SPREAD_RUNG = 3;
/** @range 1–6 */
export const REACH_CLAIM_SPREAD_HEXES = 3;
/** @range 0–0.5 */
export const CLAIM_IN_PERSON_SANCTITY = 0.15;
/** @range 0–5 */
export const ANCHOR_IMBUED_MAX = 2;
/** @range 0–3 */
export const ANCHOR_SIGHT_ARTIFACT = 1;
/** @range 0–2 */
export const ANCHOR_REACH_ARTIFACT = 0;

/** `kind` on the god's `blessed` edge to an artifact it has imbued (`godsStake.ts` uses the same edge for holdings). */
export const IMBUED_ANCHOR_KIND = 'imbued_anchor';

/** The cards each power widens. */
export const REACH_DEFEND_CARDS: readonly string[] = ['loc.defend_source'];
export const REACH_CLAIM_CARDS: readonly string[] = ['loc.consecrate_source', 'loc.claim_source'];

/** Said after the card's own range hover once the power is held. */
export const REACH_DEFEND_TOOLTIP = ' Also lands on any place you hold that a rival is contesting, however far.';
export const REACH_CLAIM_TOOLTIP = ` Also lands up to ${REACH_CLAIM_SPREAD_HEXES} hexes from a place you hold that no rival is at. Each further place costs more to keep.`;
/** Said in the imbuing card's own words while an item is imbued: which ones see for the god now, and which the next one puts out. */
export const IMBUE_CARD = 'action.imbue';
export const IMBUED_NOW_LINE = ' You see through {items} now.';
export const IMBUED_FULL_LINE = ' One more, and {oldest} goes dark.';
export const IMBUED_ITEM_WITH = '{item} (with {mortal})';
/** The notice on the tick the power comes. `{card}` is the card's name. */
export const REACH_DEFEND_NOTICE = '{card} now lands on any place of yours under attack, however far.';
export const REACH_CLAIM_NOTICE = '{card} now spreads from the places you hold.';

export type AnchorKind = 'place' | 'seat' | 'threaded_place' | 'mortal' | 'artifact';
