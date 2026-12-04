// src/data/want-aims.ts
//
// What an event-born want is aimed at, and what the player reads about it (THR-2291,
// slice 1 of the THR-2280 design "a want has an aim").
//
// An aim is *read*, never stored: the person is the `culpritAgentId` already on the
// `pursues` edge, the place (slice 2) is found from `mintedByEventId`. This table only
// says, per template, which of the two the want is about and which way it pulls. The
// sheet line, the set-out line and the receipt clause sit on the same row, so the three
// surfaces can never name different aims (PC-6).
//
// Lives outside `ambition-templates.ts` for the reason `want-endings.ts` does: the
// ending design's builds work in that file.
//
// Tokens: `{holder}` (the mortal's name), `{holders}` (a worded list, grouped rows),
// `{person}` (the aimed person's name). Every token has a worded fallback
// (`WANT_AIM_TOKEN_FALLBACKS`), so no line ever renders a raw token or an id. Receipt
// clauses use the composer's own slots (`{name}`, `{subject}`, `{v:verb}`) plus `{person}`.
//
// Slice 1 rows: the person aims of Seek Revenge, Avenge the Fallen, and the person half
// of Reclaim the Homeland. Slice 2 (THR-2292) adds the place rows and Avenge the Wrong.

/** Which way an aim pulls its holder. Slice 1 uses `toward` only. */
export type WantAimSense = 'toward' | 'away' | 'stay';

/** The three phrases the sheet uses for how near a holder stands to their aim (Law 13/14). */
export type WantAimPosture = 'far' | 'travelling' | 'near';

export interface WantAimRow {
  /** The person the want is about: the edge's `culpritAgentId`. */
  readonly person: 'culprit' | null;
  readonly sense: WantAimSense;
  /** Sheet line under the want's existing lines, by posture. */
  readonly sheetLines: Readonly<Record<WantAimPosture, string>>;
  /** News and Chronicle line when one holder sets out. */
  readonly setOut: string;
  /** One row for three or more holders who set out after the same person on one tick. */
  readonly setOutGroup: string;
}

const VOW_ROW: WantAimRow = {
  person: 'culprit',
  sense: 'toward',
  sheetLines: {
    far: 'Far from them, for now.',
    travelling: 'On the road after them.',
    near: 'Keeping close to them.',
  },
  setOut: '{holder} sets out after {person}.',
  setOutGroup: '{holders} set out after {person}.',
};

/** Template id → aim row. A template with no row has no aim (fail-soft: today's behaviour). */
export const WANT_AIMS: Readonly<Record<string, WantAimRow>> = {
  ambition_seek_revenge: VOW_ROW,
  ambition_avenge_fallen: VOW_ROW,
  // The person half only; the seized holding is slice 2's place row.
  ambition_reclaim_homeland: VOW_ROW,
};

/**
 * Receipt clauses for the `aim` contribution kind (the "why they chose this" pull
 * sentence). `{person}` is the aimed person's name. Ticket THR-2295 writes more variants.
 */
export const WANT_AIM_RECEIPT_CLAUSES: readonly string[] = [
  '{name} sought this out: {person} is here.',
  '{Subject} {v:come} for {person}, and {person} is here.',
  'This is where {person} is, and that is reason enough for {name}.',
];

/** Worded fallbacks, so a missing name never reaches the player as an id or a blank (PC-3). */
export const WANT_AIM_TOKEN_FALLBACKS = {
  person: 'the one who wronged them',
  holder: 'Someone',
} as const;

/** The worded tail of a grouped row: "Lirik, Mara and two others". */
export const WANT_AIM_GROUP_OTHERS_WORDS: readonly string[] = [
  '', 'one other', 'two others', 'three others', 'four others', 'five others',
];
/** Past the worded counts. */
export const WANT_AIM_GROUP_MANY_OTHERS = 'others';

// ─── Constants ──────────────────────────────────────────────────────
//
// Starting values from the plan's constants table; slice 1 tunes them against the
// census targets and says what it changed (THR-2291 PR).

/** Pull on a scene with the aimed person, at full grip and full fit. */
export const WANT_AIM_PERSON_PULL = 2.0;

/**
 * Least fit: how much of the pull a scene of the wrong kind still earns.
 *
 * THR-2291 set this to 0 from the plan's 0.25, by the plan's own kill criterion: on
 * seed 99 the only scenes a culprit could share were forging an alliance, recruiting
 * to a faction and asking after a reputation, and at 0.25 the first two (heart, which
 * no vow carries) were pulled — a vow-holder courting their enemy. At 0 a scene earns
 * pull only through the want's own Reaches. The confrontations are THR-2293's scenes.
 */
export const WANT_AIM_OFF_REACH_FIT = 0;

/** Pull on a scene on the aimed place's hex, at full grip (slice 2). */
export const WANT_AIM_PLACE_PULL = 1.0;

/** Push off a scene on the site's hex, for Flee (slice 2). */
export const WANT_AIM_AWAY_PUSH = 0.5;

/** "Near": matches the range at which a scene with someone can be offered (`VISIBLE_AGENT_MAX_HOPS`). */
export const WANT_AIM_NEAR_HEXES = 2;

/** Clamp on the factor. */
export const WANT_AIM_PULL_MIN = 0.5;
export const WANT_AIM_PULL_MAX = 3.0;

/** Grip of an event-born want with no heat; the level piece 5's everyday wants will use. */
export const WANT_AIM_LEAN_GRIP = 0.25;

/** Least grip to set out: the floor of "hot" (`GRIEVANCE_HEAT_BAND_HOT`). */
export const WANT_AIM_SET_OUT_MIN_GRIP = 0.4;

/** Worth of setting out, at full grip, before distance and threat. */
export const WANT_AIM_JOURNEY_PULL = 4.0;

/** Loss per tick of travel; gentler than a promise's, since a culprit is usually far. */
export const WANT_AIM_JOURNEY_DECAY = 0.03;

/**
 * Farthest a holder will set out after the person, in hexes as the crow flies (about
 * three days a hex on the road, `APPOINTMENT_HEX_TICKS_PER_HEX`). Past it the enemy is
 * too far to chase and the holder keeps living where they are; the pull on scenes with
 * the person still holds if the person comes near. Christian's call on the THR-2291
 * census (2026-12-04, "chase only nearer enemies"): on two of three worlds the road ate
 * most of a short-lived vow and the holder's other scenes. Hexes, not the path's cost:
 * the path cost read 10 where the walk took about 25 ticks.
 */
export const WANT_AIM_MAX_JOURNEY_HEXES = 12;

/** Rest after arriving before setting out again. */
export const WANT_AIM_SET_OUT_COOLDOWN_TICKS = 30;

/** How far from the site counts as away (slice 2). */
export const WANT_AIM_FLEE_MIN_HEXES = 8;

/** Chronicle weight of the set-out line; the appointment journey's. */
export const WANT_AIM_SET_OUT_SIGNIFICANCE = 0.35;

/** Holders who set out after the same person on one tick before their rows share one (PC-5). */
export const WANT_AIM_GROUP_MIN = 3;

/** How often a travelling holder checks whether the person has moved: the ambition pass. */
export const WANT_AIM_REROUTE_INTERVAL_TICKS = 15;

/**
 * Cap-stage slots kept for scenes with the aimed person (filter Phase 1e-quater): one
 * per social template a target can offer (`MAX_SOCIAL_CANDIDATES_PER_AGENT`).
 */
export const WANT_AIM_CAP_RESERVE = 3;

/** Receipt weight of the aim: `(aimPull - 1) × this`, beside the other multiplier terms. */
export const WANT_AIM_RECEIPT_SCALE = 1.0;
