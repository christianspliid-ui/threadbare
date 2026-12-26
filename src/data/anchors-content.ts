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
 * What anchors do NOT do (game designer's read, 2026-12-22): cards with a range of
 * their own (circle, near, far) are still measured from the presence, so claiming,
 * tending and defending a place stay a visit, and the circle's odds boost stays where
 * the god stands. A contested or desecrated place gives no casting, so a rival forces
 * a walk.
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

export type AnchorKind = 'place' | 'seat' | 'threaded_place' | 'mortal';
