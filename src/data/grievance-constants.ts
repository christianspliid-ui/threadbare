// src/data/grievance-constants.ts
//
// Tuning for the reactive loop (THR-1298) — how hot a harm burns and how it cools.
//
// The plan left the constants' home to the executor ("`ambition-selection-constants.ts`
// or fold into an existing constants file"). A dedicated file wins because the
// grievance family spans three consumers that share no other constants file between
// them — the mint lane (`ambitionTick`), the decay pass, and the decision board — and
// folding them into any one of those three would make the other two import across a
// seam that has nothing else to do with them.
//
// NFP #1: changing how long a world holds a grudge is changing a number here.

/**
 * Heat ceiling. A grievance opens at `harmMagnitude × GRIEVANCE_HEAT_INITIAL_SCALE`,
 * clamped here, so the worst harm in the table cannot open hotter than the scale's top
 * and the re-ignition boost has somewhere to saturate against.
 */
export const GRIEVANCE_HEAT_INITIAL_MAX = 1.0;

/**
 * Harm magnitude → opening heat.
 *
 * At 1.0 the two scales are the same scale, which is deliberate for v1: a killing
 * (magnitude 1.0) opens at maximum heat and an abandoned undertaking (0.3) opens
 * barely warm. Lowering this makes every grievance cool faster without touching the
 * relative ordering of the harms.
 */
export const GRIEVANCE_HEAT_INITIAL_SCALE = 1.0;

/**
 * Heat lost per 15-tick milestone pass.
 *
 * At 0.06 a maximum-heat grievance (1.0) reaches the cooling threshold in roughly
 * fourteen passes — about ten in-game days at 12 ticks to the day. That is the whole
 * temporal shape of a vendetta in one number: raise it and the world forgives quickly,
 * lower it and grudges outlive the people who earned them.
 */
export const GRIEVANCE_HEAT_DECAY_PER_CHECK = 0.06;

/**
 * At or below this heat, the grievance stops being a drive and becomes a grudge.
 *
 * Not zero, deliberately. A drive that decays to exactly nothing would sit at the
 * bottom of the board forever, technically active and never chosen — the starved-shelf
 * shape. Demoting at a floor above zero means a cold grievance leaves the board
 * outright and keeps existing as relationship colour instead.
 */
export const GRIEVANCE_COOL_THRESHOLD = 0.15;

/**
 * How much of a repeat harm's magnitude feeds the standing grievance's heat.
 *
 * Below 1.0 because a second injury from the same hand should reignite the first
 * rather than stack into a permanently maximal fury — the harm is already represented
 * by the grievance that exists.
 */
export const GRIEVANCE_HEAT_FEED = 0.5;

/**
 * How much heavier a new harm must be than the standing one to take its slot.
 *
 * Above 1.0 so that ties and near-ties never displace: the first wound keeps the slot
 * unless the new one is decisively worse. Without the margin, two comparable harms
 * would trade the slot back and forth and the agent would pursue neither.
 */
export const GRIEVANCE_REPLACE_RATIO = 1.25;

/**
 * Opening-heat multiplier when the culprit already holds a grudge edge with the victim.
 *
 * This is what makes the second betrayal worse than the first. Clamped against
 * `GRIEVANCE_HEAT_INITIAL_MAX` at the call site, so a boost can saturate but never
 * mint a grievance hotter than the scale admits.
 */
export const GRIEVANCE_REIGNITION_BOOST = 1.5;

/**
 * How far past the answered magnitude a reprisal must land to re-open the chain.
 *
 * Answered is not the same as wronged: a proportionate revenge closes the account and
 * mints nothing back. Only an answer that overshoots this ratio starts the next link,
 * which is why most chains end at one round by construction rather than by a cap.
 */
export const GRIEVANCE_OVERSHOOT_RATIO = 1.5;

/**
 * Maximum links in a revenge chain before victims get grudge edges only.
 *
 * Two, so a harm can be avenged and the avenging answered, and the third party holds a
 * grudge instead of a drive. Chains stay spotlight-only: an unbounded chain would turn
 * one razed village into a world where every agent is pursuing somebody.
 */
export const GRIEVANCE_CHAIN_DEPTH_MAX = 2;

/**
 * Board weight added to a strategic candidate whose ambition is a hot grievance.
 *
 * Scaled by `heat / GRIEVANCE_HEAT_INITIAL_MAX`, so urgency is the decay curve rather
 * than a scheduling special case: a fresh grievance outranks ordinary ambitions, and as
 * it cools it competes fairly and eventually leaves the board on its own.
 */
export const GRIEVANCE_URGENCY_WEIGHT = 0.4;

/**
 * Board temperament multiplier for an undertaking aimed at the culprit of the
 * grievance it pursues (THR-2279): its `victimAgentId` is the edge's `culpritAgentId`.
 * Revenge strikes the person it is about first; the avenger's other quarrels stay on
 * the board, only lower. Multiplies rather than adds so it orders candidates *within*
 * the grievance, on top of `GRIEVANCE_URGENCY_WEIGHT`, which lifts them all alike.
 * @range 1.0–4.0 (1 = no preference for the culprit)
 */
export const GRIEVANCE_CULPRIT_AIM_WEIGHT = 2.0;

/**
 * The most an undertaking under a grievance, aimed at someone *other* than its culprit,
 * may score, as a share of the best culprit-aimed undertaking under the same grievance
 * on that board (THR-2279). Below 1, so the culprit always leads the grievance's own
 * candidates; other quarrels stay on the board and win whenever the culprit offers
 * nothing. Applies only on a board where a culprit-aimed candidate exists.
 * @range 0.0–1.0 (1 = no ordering; 0 = other quarrels vanish while the culprit is offered)
 */
export const GRIEVANCE_OTHER_QUARREL_SHARE = 0.9;

// ─── Supply (THR-1383) ────────────────────────────────────────────
//
// The 300-tick observation run that closed THR-1298 minted zero grievances on both
// seeds while every emission site fired: the harms landed on mortals whose two want
// slots were full, or on factions, and aged out of a mint window that did not cover
// the mint cadence. These three numbers are the supply side of the reactive loop.

/**
 * A harm at or above this magnitude may take a full mortal's *secondary* want.
 *
 * On the `HARM_MAGNITUDE_BY_CLASS` scale: a razing (1.0) and a seizure (0.8) qualify, a
 * spoiled deal (0.3) does not. Below the bar a full mortal is offered nothing — the
 * ordinary mint gate applies unchanged — so the number decides how bad a wound must
 * be before it is allowed to change what someone was already doing. The primary want
 * is never displaced at any magnitude; only the secondary yields.
 */
export const GRIEVANCE_DISPLACE_MIN_MAGNITUDE = 0.5;

/**
 * Chronicle significance of the line that says a want was set aside for a vendetta.
 *
 * Between an ordinary abandonment (0.5) and a completed ambition (0.8): the mortal
 * chose it, so it is a chapter rather than weather, but it is the harm's line that
 * carries the news — this one only names what it cost.
 */
export const GRIEVANCE_DISPLACE_EVENT_SIGNIFICANCE = 0.6;

/**
 * Census ceiling on the share of active wants that are vendettas (kill criterion).
 *
 * The plan's monoculture guard: at a third, a world where every third drive is
 * revenge reads as a feud, not a society. The census reports the share and fails above
 * this; the lever to pull when it trips is `GRIEVANCE_DISPLACE_MIN_MAGNITUDE`, upward —
 * never this ceiling.
 */
export const GRIEVANCE_SHARE_CEILING = 0.35;

// ─── A want has an end (THR-2283, slice 1 of THR-2281) ────────────

/**
 * Share of the founding harm the avenger's own harm on the culprit must reach for the
 * vow to be kept (the **answered** ending).
 *
 * On the `HARM_MAGNITUDE_BY_CLASS` scale, summed over every deed the holder did to the
 * culprit since the vow was sworn. At 1.0 a seizure (0.6) is answered by a razing
 * (0.8), and a killing (1.0) is not answered by cutting a trade tie (0.5) — that is a
 * first blow, and the vow stays. The plan's kill criterion lowers it to 0.75 if fewer
 * than a quarter of ended grievances end on a deed.
 */
export const GRIEVANCE_ANSWER_RATIO = 1.0;

/**
 * Chronicle weight of an ending line. A vendetta's ending sits between the two
 * whichever way it went: a kept vow is less of a triumph than a founded town, and an
 * unkept one more of a chapter than a cooled hope.
 */
export const WANT_ENDING_SIGNIFICANCE = {
  completed: 0.8,
  abandoned: 0.5,
  vendetta: 0.7,
} as const;

/**
 * Opening heat of an encounter-born want that has an ending row and no grievance block
 * (THR-2283 for the two classes that mint Avenge the Wrong; THR-2284 widened it to every
 * encounter class). A harm-born soft want opens at its harm's magnitude instead
 * (`HARM_MAGNITUDE_BY_CLASS`), as a grievance always has.
 *
 * Idle lives on the one cooling curve: 0.6 → about 120 ticks, 0.8 → about 165.
 */
export const WANT_HEAT_BY_MINT_CLASS: Readonly<Record<string, number>> = {
  violence: 0.8,
  severance: 0.7,
  upheaval: 0.6,
  hardship: 0.6,
  wonder: 0.6,
};

/**
 * THR-2284: a witness opens cooler than the victim of the same event. Multiplies the
 * opening heat of every soft want minted from the `witness` relation, encounter- or
 * harm-born. A grievance is never a witness's (the rules table flags victims only).
 */
export const WANT_HEAT_WITNESS_SCALE = 0.75;

/**
 * THR-2284: when this many wants minted by the same event go cold on one milestone
 * pass, they share a single chronicle line ("The bloodshed at Thornhaven has gone
 * quiet. Lirik, Mara and three others have let it lie.") — wants minted by one event
 * open at the same heat and reach the floor together. Each holder still gets their own
 * Story row; only the line is shared.
 */
export const WANT_ENDING_GROUP_MIN = 3;

/** How many holders a grouped cooling line names before it counts the rest in words. */
export const WANT_ENDING_GROUP_NAMED = 2;

/**
 * Decision 5 of the THR-2281 design as a switch: `false` means a want does not cool on
 * a pass where its holder has a work in its name in progress, so a vow cannot go cold
 * mid-siege and leave the deed to land on a closed account. Slice 1 (THR-2283) applies
 * it to the wants with an ending row; slice 2 widens it with heat.
 */
export const WANT_COOLS_WHILE_AT_WORK = false;

/**
 * THR-2283: the heat a want with an ending row takes on its first cooling pass when it
 * was minted without one (a want kindled by a reaction, a soft want with no culprit, a
 * save from before heat was written). It is seeded, not decayed, on that pass, so the
 * want has (0.5 - 0.15) / 0.06 ≈ 6 passes (~90 ticks) to be answered before it goes cold —
 * never a close on first sight.
 */
export const WANT_HEAT_WHEN_UNSET = 0.5;

/** The worded count used when one dead holder's line covers more than one want. */
export const WANT_ENDING_MORE_WORDS: readonly string[] = [
  '', 'one thing more', 'two things more', 'three things more',
];

/** THR-2284: the worded count of the holders a grouped cooling line does not name. */
export const WANT_ENDING_OTHERS_WORDS: readonly string[] = [
  '', 'one other', 'two others', 'three others', 'four others', 'five others',
  'six others', 'seven others', 'eight others', 'nine others', 'ten others',
];

/** Past the end of `WANT_ENDING_OTHERS_WORDS`. */
export const WANT_ENDING_MANY_OTHERS = 'many others';

// ─── Moods (THR-2285, slice 3 of THR-2281) ─────────────────────────
//
// A mortal who does not decide carries a minted want as a mood: shown on their sheet,
// cooling like any want, ending with no chronicle line. If they come to decide while it
// is still warm, it kindles into a want.

/**
 * The least heat a kindled mood restarts at. A mood that cooled most of the way while
 * its holder could not act gets a fair run as a want: (0.5 - 0.15) / 0.06 ≈ 6 passes
 * (about 90 ticks) before it can go cold.
 */
export const WANT_KINDLE_HEAT_FLOOR = 0.5;

/**
 * The kindle toast: one per mortal per pass, naming the hottest kindled want. Tokens:
 * `{name}`, `{want}` (the template's display name), `{more}` (`WANT_ENDING_MORE_WORDS`),
 * and the pronoun tokens `resolveAmbitionProseFor` fills.
 */
export const WANT_KINDLE_LINE = '{name} takes up what {they} had only carried: {want}.';
export const WANT_KINDLE_LINE_MANY = '{name} takes up what {they} had only carried: {want}, and {more}.';

/** Significance of the kindle toast — a new drive's, as `ambition_assigned` uses. */
export const WANT_KINDLE_SIGNIFICANCE = 0.5;

// ─── Prose bands (THR-1298 slice 7) ───────────────────────────────
//
// Heat reaches the player as one of three words, never as a numeral. The bands are
// constants and not a hardcoded ladder because they are the only place the decay curve
// becomes something a player can read: move `GRIEVANCE_HEAT_DECAY_PER_CHECK` and these
// decide how long each word is on screen.

/** At or above this heat, a grievance reads **burning**. */
export const GRIEVANCE_HEAT_BAND_BURNING = 0.7;

/**
 * At or above this heat (and below burning), a grievance reads **hot**.
 *
 * Below it reads **cooling** — which runs down to `GRIEVANCE_COOL_THRESHOLD`, where the
 * drive demotes to a grudge and leaves the intent list entirely. So "cooling" is a real
 * window an agent lives in, not a floor label nobody ever sees.
 */
export const GRIEVANCE_HEAT_BAND_HOT = 0.4;

// ─── The covet rivalry (THR-1388) ────────────────────────────────────

/**
 * Boards on which a destroy was refused `no_motive` against the same owner before the
 * mortal comes to hold a rivalry with that owner — one game day at 12 ticks/day. The
 * probe saw 624 refusals over 26 actor–owner pairs on seed 42 in 300 ticks, so the
 * median pair crosses this inside a season.
 */
export const COVET_RIVALRY_THRESHOLD = 12;

/**
 * A newer refused owner replaces the counted one only while the count is still below
 * this — a mortal who has nearly formed a rivalry does not forget it for the next
 * warehouse.
 */
export const COVET_SWITCH_BELOW = 4;

/** Live covet edges (`hostile_to`, cause `covets`) a mortal may hold at once. */
export const MAX_COVET_RIVALRIES_PER_ACTOR = 1;

// ─── Grief reaches the living (THR-1536) ─────────────────────────────

/**
 * How many of a slain mortal's bonds a death is routed to as their own wound.
 *
 * A retained death leaves the victim's `participated_in role:'target'` edge on a corpse,
 * and the dead do not pursue — so without this routing a killing reached only the
 * witnesses standing at the site, never the sibling or friend elsewhere who loved them.
 * The top bonds by sentiment carry it instead. Kept small because the per-event mint cap
 * (`MINT_MAX_PER_EVENT` in `ambitionTick.ts`) is shared with those witnesses: a beloved mortal's death
 * should turn a few hearts, not recruit a crowd. The kill criterion on THR-1536 lowers
 * this to 1 if bond-routed vendettas crowd out the rest of the grievance supply.
 */
export const GRIEF_BOND_MAX = 3;

/**
 * The warmest a `relates_to` bond must run (sentiment, range −1…1) for its holder to
 * grieve. At 0.25 an acquaintance of neutral standing does not take up a vendetta for
 * someone they barely liked; a friend, a sibling or a mentor does.
 */
export const GRIEF_BOND_MIN_SENTIMENT = 0.25;

/**
 * The name an undertaking outcome event node falls back to when neither the strategic
 * registry nor the unified templates know its work (THR-2145, UI Law 14). The node's name
 * is what a mortal's sheet → Story row reads, so it must be words, never the template id.
 * `undertaking` should never show (it warns once per unknown id); `battle` is the normal
 * name for a commander slain in battle, whose caller passes the literal id `'battle'`.
 */
export const OUTCOME_DEED_FALLBACK_NAMES: Readonly<Record<'undertaking' | 'fight' | 'battle', string>> = {
  undertaking: 'A deed undone',
  fight: 'A death in a fight',
  battle: 'A commander slain in battle',
};
