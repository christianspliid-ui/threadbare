/**
 * Nudge stage display content — THR-775 (WS2 interface).
 *
 * Every player-facing word the nudge stage renders lives here (NFP #1): the
 * forecast tier words, the motive chips, the dimmed-card reasons, and the rider
 * labels. Changing how the stage *reads* is changing a string in this file,
 * never editing a component.
 *
 * **Words only.** The stage never renders a probability, a difficulty number, or
 * a forecast delta (ruling 6). The numerals exist in the stage model for the
 * designer view alone. Difficulty words come from `DIFFICULTY_WORD_BANDS`
 * (`nudge-constants.ts`) — the runtime band table — not from here.
 *
 * Plan: `Docs/plans/2026-07-27-nudge-encounter-experience-ws1-ws2.md` § WS2
 */

import { STEP_PLAY_LIMIT } from './loop-shape';
import type { ForecastTier } from '../types/traces/encounter-traces';
import type { MotiveSource } from '../engine/encounters/motiveClassifier';
import type { NudgeBlockedCode } from '../engine/encounters/nudges';
import type { NudgeRider, StepOutcome, UnifiedActionOutcome } from '../types/unifiedAction';
import type { StepFateView } from '../engine/views/stage/types';
import { HOMED_SURFACES, type HomedSurfaceEntry } from './homed-surfaces';
import { CARD_SWING_LINES } from './nudge-constants';

/**
 * Forecast tier → the single word the player reads. This *is* the probability
 * surface: no percentage, no bar, no numeral ever renders beside it.
 */
export const FORECAST_TIER_WORDS: Readonly<Record<ForecastTier, string>> = {
  doomed: 'Doomed',
  perilous: 'Perilous',
  uncertain: 'Uncertain',
  favorable: 'Favorable',
  fated: 'Fated',
};

/**
 * How often a step under each word is won, in words, beside the word on the hand
 * bar. Measured, not chosen: `npm run census:odds` (2026-12-08, 6,600 steps) put
 * success at Doomed 6%, Perilous 28%, Uncertain 47%, Favorable 62%, Fated 86%.
 * Three agent players lost trust in "Favorable" and "Fated" because nothing said
 * that the first misses one time in three and the second still misses.
 * 2026-12-28: the words are the tier's own band (`classifyForecast`), because the measured
 * average beside the step's exact chance read as two numbers that disagree (agent players,
 * round ten: "about one time in two" over 40 in 100).
 */
export const FORECAST_TIER_CHANCE_WORDS: Readonly<Record<ForecastTier, string>> = {
  doomed: 'wins under 20 times in 100',
  perilous: 'wins 20 to 39 times in 100',
  uncertain: 'wins 40 to 59 times in 100',
  favorable: 'wins 60 to 79 times in 100',
  fated: 'wins 80 or more times in 100',
};

/**
 * 2026-12-27 — the step's exact chance, for the wedge's hover while the hand is
 * being chosen (agent players, round nine: "the odds before and after each card
 * as a number"). The same count the needle's hover gives after the roll.
 */
export const FORECAST_EXACT_LINE = 'This step: {now} in 100.';
export const FORECAST_EXACT_LINE_MOVED = 'This step: {now} in 100, {base} without your cards.';
/**
 * The step's chance as a number beside the bar's wedge: "74", or "62 → 74" once the hand
 * moves it (agent round 15, all three: "a plain number before and after I pick cards").
 * `false` leaves the wedge alone, with the number in its hover.
 */
export const BAR_SHOWS_EXACT_CHANCE = true;
/** Wins in 100 for the bar: `now`, and `base` when the hand moved it. Empty when off or not finite. */
export function forecastExactMark(now: number, base?: number, shortfall: number = 0): string {
  if (!BAR_SHOWS_EXACT_CHANCE || !Number.isFinite(now)) return '';
  const pct = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 100);
  const n = pct(now);
  const b = base !== undefined && Number.isFinite(base) ? pct(base) : n;
  // A step that starts under the lowest chance shows where it really starts, so the
  // cards' pluses add up: "−28 → 36" for +64 (agent round 17: "+20, +8 and +36 took 5 to 36").
  if (BAR_SHOWS_SHORTFALL && shortfall > 0) return `${b - shortfall} → ${n}`;
  return b === n ? String(n) : `${b} → ${n}`;
}
/** `false` hides where a step under the lowest chance really starts. */
export const BAR_SHOWS_SHORTFALL = true;
/** Added to the wedge's hover on such a step. */
export const FORECAST_SHORTFALL_LINE = 'Without cards this step stands {gap} below the lowest chance, so it rolls at {floor} in 100. Cards make up the gap first.';
export function forecastShortfallLine(base: number, shortfall: number = 0): string {
  if (!BAR_SHOWS_SHORTFALL || !(shortfall > 0) || !Number.isFinite(base)) return '';
  return FORECAST_SHORTFALL_LINE.replace('{gap}', String(shortfall)).replace('{floor}', String(Math.round(base * 100)));
}
/**
 * The sum behind the chance before any card, for the wedge's hover. Agent rounds 24 and 26:
 * "no arithmetic behind the odds", "step two fell from 60 to 26 with no reason shown"; the
 * second step was simply harder and nothing said so. `false` hides it.
 */
export const FORECAST_SAYS_ITS_SUM = true;
export const FORECAST_SUM_LINE = 'Before cards: {start} to start, {skill} for {reach}, {difficulty} for how hard this step is{rest}.';
export const FORECAST_SUM_REST = ', {rest} for what they carry and where they are';
/** A leftover this small is rounding, and goes into the difficulty. */
const FORECAST_SUM_ROUNDING = 1;
const signedPoints = (n: number): string => (n < 0 ? `\u2212${Math.abs(n)}` : `+${n}`);
/** All in points of 100. The parts always add up to `total`, the number on the bar. Pure. */
export function forecastSumLine(parts: { start: number; skill: number; difficulty: number; total: number; reach: string }): string {
  const { start, skill, difficulty, total } = parts;
  if (!FORECAST_SAYS_ITS_SUM || ![start, skill, difficulty, total].every(Number.isFinite)) return '';
  const s = Math.round(start), k = Math.round(skill);
  let d = -Math.round(difficulty);
  let rest = Math.round(total) - s - k - d;
  if (Math.abs(rest) <= FORECAST_SUM_ROUNDING) { d += rest; rest = 0; }
  return FORECAST_SUM_LINE
    .replace('{start}', String(s)).replace('{skill}', signedPoints(k)).replace('{reach}', parts.reach)
    .replace('{difficulty}', signedPoints(d))
    .replace('{rest}', rest === 0 ? '' : FORECAST_SUM_REST.replace('{rest}', signedPoints(rest)));
}
export function forecastExactLine(now: number, base?: number): string {
  if (!Number.isFinite(now)) return '';
  const n = Math.round(Math.max(0, Math.min(1, now)) * 100);
  const b = base !== undefined && Number.isFinite(base) ? Math.round(Math.max(0, Math.min(1, base)) * 100) : n;
  return b === n
    ? FORECAST_EXACT_LINE.replace('{now}', String(n))
    : FORECAST_EXACT_LINE_MOVED.replace('{now}', String(n)).replace('{base}', String(b));
}

/**
 * How far the chance wedge fills for each word: the same shares the chance
 * words say ("under 20 times in 100" … "80 or more"), so the mark and its
 * hover never disagree. Christian chose the wedge on 2026-12-11.
 */
export const FORECAST_TIER_WEDGE_SHARE: Readonly<Record<ForecastTier, number>> = {
  doomed: 1 / 10,
  perilous: 1 / 4,
  uncertain: 1 / 2,
  favorable: 2 / 3,
  fated: 6 / 7,
};

/**
 * The forecast ladder, worst to best — the order a hand's move is read against
 * when the moved-forecast note names its direction (THR-1791).
 * Declared beside the words because the legend sentence below is built from it
 * at module load (THR-1985).
 */
export const FORECAST_TIER_LADDER: readonly ForecastTier[] = [
  'doomed',
  'perilous',
  'uncertain',
  'favorable',
  'fated',
];

/** Motive chip copy — why this mortal is standing here (`classifyMotive`). */
export const MOTIVE_CHIP_LABELS: Readonly<Record<MotiveSource, string>> = {
  choice: 'BY CHOICE',
  mission: 'A MISSION',
  chance: 'CHANCE',
  divine: "THE GOD'S HAND",
};

/**
 * Fallback motive sentence per source, used when the encounter authored none.
 * Second person singular is deliberate — the player is the god being addressed.
 */
export const MOTIVE_FALLBACK_SENTENCES: Readonly<Record<MotiveSource, string>> = {
  choice: 'They came here wanting this.',
  mission: 'They were sent, and they came.',
  chance: 'They were simply here when it started.',
  divine: 'Your hand set this in motion.',
};

/**
 * The **stakes line**'s lead clause — why this mortal is here (THR-1727).
 *
 * Replaces the THR-972 motive intro line. The line reads
 * `[lead] [actor] must [goal] — or [risk].`, so each lead ends in a comma and
 * hands over to the actor's name. `{mission}` and `{location}` are always
 * substituted by `buildStakesLine`; a lead whose token cannot be filled is
 * dropped rather than printed raw (NFP #4).
 *
 * **Register.** Plain, game prose (`Docs/canon/prose.md` rule zero).
 * "As part of {mission}," is Christian's own phrasing and stays. The `divine`
 * lead is the one place the god is addressed in second person (Law 42).
 *
 * One variant per source at ship; authors may add more. Selection is a stable
 * hash of the action id, never an rng draw (NFP #3). An empty list means
 * "no lead", never a divide by zero.
 */
export const STAKES_LEAD_VARIANTS: Readonly<Record<MotiveSource, readonly string[]>> = {
  mission: ['As part of {mission},'],
  divine: ['Led here by your hand,'],
  choice: ['Choosing this road,'],
  chance: ['Passing through {location},'],
};

/**
 * The band a result line is chosen by: the action's final outcome, plus the
 * step-level `near_miss` so a caller holding a step outcome can ask too.
 */
export type StakesResultBand = UnifiedActionOutcome | 'near_miss';

/**
 * The **result line** — the stakes line's ending form, chosen by outcome band
 * (THR-1727). `{actor}` is the mortal; `{won}` / `{lost}` / `{lostBadly}` are
 * the template's authored endings, already resolved against the fork arm the
 * encounter ran on. `{lostBadly}` falls back to `{lost}` when unauthored.
 *
 * The line names the story's ending, never its consequences — what the cost
 * was lives in the aftermath chips (Law 56).
 */
export const STAKES_RESULT_FORMS: Readonly<Record<StakesResultBand, string>> = {
  critical_success: '{actor} {won}.',
  success: '{actor} {won}.',
  contested_won: '{actor} {won}.',
  success_at_cost: '{actor} {won}, at a cost.',
  near_miss: '{actor} nearly {won}, but {lost}.',
  failure: '{actor} {lost}.',
  contested_lost: '{actor} {lost}.',
  critical_failure: '{actor} {lostBadly}.',
};

/** Cap on `goal` and `won`, so the stakes line stays one line at 1920 wide. */
export const STAKES_GOAL_MAX_CHARS = 60;
/** Cap on `risk`, `lost` and `lostBadly`. */
export const STAKES_RISK_MAX_CHARS = 60;
/**
 * Cap on the assembled opening line, lead and actor name included. Over it, the
 * lead is dropped first; the line is never truncated mid-word.
 */
export const STAKES_LINE_MAX_CHARS = 150;
/**
 * Words the authored stakes parts may not contain: the mortal is the subject of
 * their own stakes, never "the traveler", and the god is not in them at all.
 * Matched as whole words, case-insensitive, by the validator.
 */
export const STAKES_FORBIDDEN_WORDS: readonly string[] = ['traveler', 'god', 'you', 'your'];

/**
 * Drawn immediately before the difficulty word, inside one frame (THR-972).
 *
 * The director's find: *"The difficulty cant stand alone without some
 * explanation."* A bare `FAIR` beside the reach reads as a description of the
 * scene rather than as the bar the mortal must clear. The scales say "this is
 * being weighed" without spending a word, and the frame binds glyph and word into
 * a single unit the eye takes in at once.
 */
export const TEST_GLYPH = '⚖';

/** Accessible name for the framed test unit — the glyph alone says nothing aloud. */
export const TEST_UNIT_LABEL = 'Test difficulty';

// ─── Reading marks (THR-1478) ────────────────────────────────────────
//
// Director ask, 2026-09-12: the difficulty and the forecast both lose their
// words on the surface and become marks. The words did not die — they moved to
// the accessible name, the tooltip, and the first-contact legend below. What
// lives here is the *ladder colour* each mark takes; the shapes themselves are
// `DifficultyScales` and `ForecastDie` in the shared icon set, and they are
// colour-agnostic by design (`currentColor`), so this is the one place the
// difficulty's colour reading is decided (NFP #1).

/**
 * Difficulty band → colour, on the same loss→gold→gain ladder the forecast and
 * the consequence chips already read.
 *
 * The direction is the mortal's, not the god's: a `gentle` step is good news, so
 * it takes the gain colour, and `severe` takes loss at full strength. `steep`
 * sits at the dimmer loss so the two hard bands stay distinguishable by more
 * than tilt alone.
 */
export const DIFFICULTY_BAND_COLORS: Readonly<Record<string, string>> = {
  gentle: 'rgb(var(--veil-gain-rgb) / 0.85)',
  fair: 'rgb(var(--veil-gold-rgb) / 0.85)',
  steep: 'rgb(var(--veil-loss-rgb) / 0.8)',
  severe: 'rgb(var(--veil-loss-rgb) / 1)',
};

/** Fail-soft (NFP #4): an unbanded word reads as gold, never as an unstyled mark. */
export const DIFFICULTY_BAND_COLOR_FALLBACK = 'rgb(var(--veil-gold-rgb) / 0.85)';

/**
 * Law 51 — the stage's reading legend is dismissed once, not once per encounter.
 * Namespaced alongside `threadbare.ui.consequenceLegendSeen`.
 */
export const NUDGE_READING_LEGEND_STORE_KEY = 'threadbare.ui.nudgeReadingLegendSeen';

export interface NudgeReadingLegendEntry {
  readonly id: 'forecast' | 'balance';
  /** Tooltip registry id — the legend teaches, the tooltip explains (Law 17). */
  readonly tooltipId: string;
  /** One or two words. A legend names a vocabulary; it does not define it. */
  readonly label: string;
}

/**
 * Law 12 — the three readings the merged header now carries as marks, named at
 * first contact so none of them has to be inferred from context.
 *
 * THR-1724 dropped `difficulty` ("how hard"): the header no longer draws a
 * difficulty mark, because the forecast already weighs it.
 *
 * `balance` is the entry that replaced the per-sentence "The Balance" hover
 * (THR-1478 item 5): the factor lines carry their polarity in their own colour,
 * and a colour vocabulary belongs in the legend rather than in a rulebook
 * tooltip repeated on every line.
 */
/**
 * THR-1985 — the legend reads as one sentence that names the ladder, worst to
 * best, so the order says Fated is the best word whatever its colour (round 4:
 * "I couldn't parse it at all"; grey Fated read as the worst). Its two halves
 * stay two hover targets so each keeps its registry tooltip (Law 17). Built from
 * the ladder and the tier words, never typed twice.
 */
/**
 * Christian, 2026-12-17: "Explanatory text should be tooltips ... it doesn't fill up
 * the UI, and I mouse over the particular element if I want to." The first-contact
 * keys on the scene (the reading key, the card key, the aftermath key) stay built
 * but are not drawn; each mark they named carries the same words in its hover.
 */
export const SCENE_KEYS_ON_SCREEN = false;

/** THR-2180 — the legend's last words on the ladder: the best word is still a roll. */
export const NUDGE_LEGEND_EVEN_FATED_MISSES = 'Even Fated can miss.';

export const NUDGE_READING_LEGEND_ENTRIES: readonly NudgeReadingLegendEntry[] = [
  {
    id: 'forecast',
    tooltipId: 'ui.nudge_forecast',
    label: `The circle fills with the odds, worst to best: ${FORECAST_TIER_LADDER.map((t) => FORECAST_TIER_WORDS[t]).join(', ')}. ${NUDGE_LEGEND_EVEN_FATED_MISSES}`,
  },
  // THR-1713 D6 — the key names the kind tags the lines now carry.
  { id: 'balance', tooltipId: 'ui.nudge_factors', label: 'Green lines help, red hinder.' },
];

/** The whole legend as the player reads it — one sentence (THR-1985). */
export const NUDGE_READING_LEGEND_SENTENCE = NUDGE_READING_LEGEND_ENTRIES.map((e) => e.label).join(' ');

/**
 * The kind tag before each coloured factor line (THR-1713 D6, Law 31): the
 * polarity as a word, not hue alone. Which way it pushes *this attempt* — never
 * whether the fact is good. Neutral lines carry no tag.
 */
export const NUDGE_FACTOR_KIND_TAGS: Readonly<Record<'for' | 'against', string>> = {
  for: 'helps',
  against: 'hinders',
};

/**
 * Why a dimmed card cannot be played. Only `essence_unavailable` reaches the
 * player stage — the other codes are withheld (ruling 4) and read in the
 * designer view, where the full lexicon is still wanted.
 */
/** 2027-01-01 — said on a card held back because a trade fills the step (`TRADE_TAKES_THE_STEP`). */
export const NUDGE_TRADE_ALONE_REASON = 'A trade is played alone.';

export const NUDGE_BLOCKED_REASONS: Readonly<Record<NudgeBlockedCode, string>> = {
  essence_unavailable: 'Not enough essence',
  sphere_locked: 'Sphere beyond your reach',
  unlock_missing: 'Not yet yours to give',
  trait_missing: 'They do not carry this',
  // THR-2147 — withheld: the card would end a condition the mortal does not carry.
  no_target: 'Nothing here for it to end',
  // 2026-12-27 — a paid card whose only job is the odds, with the odds at their ceiling.
  odds_at_ceiling: 'The odds are as high as they go. This card would add nothing here.',
  // 2026-12-29 — the step's slots are full (`STEP_PLAY_LIMIT`); said on one card more.
  play_limit: `${STEP_PLAY_LIMIT} cards a step. Take one back to play this one.`,
};

/**
 * THR-2206 (plan `2026-11-13-thr-2201-make-the-purse-bite.md` § Player-facing
 * text, PC-1) — a card greyed for want of essence names the pool that is short
 * and how fast it refills, in the essence bar's own refill words
 * (`ESSENCE_REFILL_WORDS`, Law 43: no new vocabulary). `{sphere}` is the pool's
 * name ("Mind"); `{refill}` the bar's row word in lower case ("refills slowly").
 * The `bare` forms are the fail-soft lines when no refill band can be read.
 */
export const NUDGE_ESSENCE_SHORT_REASONS = {
  /** A card signed by a sphere: its own pool is short. */
  // 2026-12-11 — the refill words left the card (they repeat on every short card and
  // live on the essence bar); the pool's name is enough.
  signed: 'Not enough {sphere}',
  signedBare: 'Not enough {sphere}',
  /** A sphere-less card: the god's own spheres are short; `{sphere}` is the primary, which pays first. */
  common: 'Not enough {sphere}',
  commonBare: 'Not enough {sphere}',
} as const;

/**
 * THR-2206 — the line a card's price hover adds under the price. Words only
 * (Law 13): where the price is drawn from, and why a home-sphere card is cheaper
 * (Law 37).
 */
export const NUDGE_COST_NOTES = {
  /** A sphere-less card: paid from the god's own spheres, primary first. */
  common: 'Paid from your own spheres, {sphere} first.',
  /** A card the god's home sphere discounted. */
  discounted: 'One less: {sphere} is yours.',
} as const;

/** Rider display names — designer view only; riders never announce themselves. */
export const NUDGE_RIDER_LABELS: Readonly<Record<NudgeRider, string>> = {
  no_crit_fail: 'No catastrophe',
  floor_at_cost: 'Floors at a cost',
  all_or_nothing: 'Widens both ends',
};

/** Cost rendered in words. A free card says so rather than showing a zero. */
export const NUDGE_FREE_COST_LABEL = 'Free';

/** Heading above the hand. */
export const NUDGE_HAND_HEADING = 'What you can do';

/**
 * The commit verb with a hand staged — the player never "attacks", they play
 * their hand and let the world resolve. THR-1714: it names the act, because
 * "Let fate decide" read as *skip and roll randomly*. Also the veil's
 * authored-choice commit, where choosing an option is playing your hand.
 * Not "Whisper": that is already a nudge-card keyword.
 */
export const NUDGE_COMMIT_LABEL = 'Play your hand, let fate answer';

/**
 * The commit verb with nothing staged: a choice with odds of its own (THR-1714). "Stay silent"
 * read as giving the scene up (agent round 26), so it says what is done: no card is played.
 */
export const NUDGE_COMMIT_LABEL_SILENT = 'Play no card, let fate answer';

/**
 * THR-2218 — which step a played hand lands on, said on the hand bar before
 * Play. Cards always count for the current step; the only cue was the veil
 * tracker's "1 of 2", far from the hand. Reuses the tracker's words ("{n} of
 * {total}"), no new noun. Null on a one-step chapter, where there is no other
 * step to land on.
 */
export function nudgeHandStepLine(stepNumber: number, totalSteps: number): string | null {
  if (!(totalSteps > 1) || !(stepNumber >= 1) || stepNumber > totalSteps) return null;
  return `These cards go to step ${stepNumber} of ${totalSteps}.`;
}

// ── The chapter answering card (THR-1812, plan 2026-10-11-thr-1806) ──
// A step committed on a paused clock waits for world time. The veil stays up
// and says so, and offers to run the clock until the step answers.
// `{chapter}` is the chapter's display name (the veil title); `{cards}` the
// played cards' names. Neither ever renders an id (Law 43).

/** Under the choice line: why nothing has answered yet. */
export const CHAPTER_ANSWER_WAITS_LINE = 'The world must turn before this answers.';
/**
 * THR-2151 — the live card's waiting line, on a running clock: the world is
 * already turning and the answer lands on this card (Laws 4, 42).
 */
export const CHAPTER_ANSWER_LIVE_WAITS_LINE = 'The world turns. The answer comes here.';
/** The card's primary control: run the clock until this step answers, then stop. */
export const CHAPTER_ANSWER_RUN_LABEL = 'Let the world turn';
/** The card's secondary control: close, clock stays paused, the answer waits. */
export const CHAPTER_ANSWER_BACK_LABEL = 'Back to the map';
/** TIME readout while an answer run turns the clock. */
export const CHAPTER_ANSWER_TURNING_STATUS = 'turning · until {chapter} answers';
/** TIME readout while an answer waits on a paused clock. */
export const CHAPTER_ANSWER_PAUSED_STATUS = 'paused · {chapter} answers when time runs';
// ─── Who holds the clock (THR-1814) ─────────────────────────────────────────
// The TIME readout names whatever stops the world, for every interrupt, not
// only an encounter veil (Law 52). Keyed by the interrupt registry's surface
// ids — the values `resolveInterrupts().open` returns. An encounter veil uses
// its own header title first; this row is its fallback.

/**
 * Who the TIME readout names for each interrupt surface. Derived from the home list
 * (`HOMED_SURFACES`, THR-1877): the words live on each entry's `holderName`.
 */
export const INTERRUPT_HOLDER_NAMES: Readonly<Record<string, string>> = Object.fromEntries(
  (HOMED_SURFACES as readonly HomedSurfaceEntry[])
    .filter(e => e.holderName !== undefined)
    .map(e => [e.surfaceId, e.holderName as string]),
);
/** TIME readout while held, when the clock was running before the hold. */
export const CLOCK_HELD_RUNS_ON = 'held by {holder} · runs on when it closes';
/** TIME readout while held, when the clock was already paused. */
export const CLOCK_HELD_STAYS_PAUSED = 'held by {holder} · stays paused';
/** The holder named when no surface resolves to a name. */
export const CLOCK_HELD_FALLBACK_HOLDER = 'this window';

/**
 * The name of what holds the clock: the veil's title when an encounter holds it,
 * else the first open surface's row, else the fallback. Never empty (Law 43).
 */
export function resolveClockHolder(open: readonly string[], veilTitle?: string | null): string {
  const title = veilTitle?.trim();
  if (title && open.includes('EncounterVeil')) return title;
  for (const id of open) {
    const name = INTERRUPT_HOLDER_NAMES[id];
    if (name) return name;
  }
  return CLOCK_HELD_FALLBACK_HOLDER;
}

/** The TIME readout's held line. `runsOnAfter` is the state the clock returns to. */
export function clockHeldStatus(holder: string | undefined, runsOnAfter: boolean): string {
  const template = runsOnAfter ? CLOCK_HELD_RUNS_ON : CLOCK_HELD_STAYS_PAUSED;
  return template.replace('{holder}', holder?.trim() || CLOCK_HELD_FALLBACK_HOLDER);
}

/** The choice line for a played hand or an authored choice. */
export const CHAPTER_ANSWER_PLAYED_LINE = 'Played: {cards}.';
/** The choice line for an empty hand (or one whose names all fail to resolve). */
export const CHAPTER_ANSWER_SILENT_LINE = 'Stayed silent.';
/** Toast when an answer run reaches its tick cap without an answer. */
export const CHAPTER_ANSWER_TIMEOUT_TOAST = '{chapter} did not answer in time. Its record is in the Chapter Ledger.';
/** Toast when the answer is taken away (mortal gone, thread released, no beat opened). */
export const CHAPTER_ANSWER_DROPPED_TOAST = '{chapter} ended without an answer on screen. Its record is in the Chapter Ledger.';
/** `{chapter}` when the chapter's name does not resolve. */
export const CHAPTER_ANSWER_UNNAMED = 'this chapter';

/** Ticks an answer run waits before giving up (two in-world days; the longest content step is 8). */
export const CHAPTER_ANSWER_RUN_MAX_TICKS = 24;
/**
 * THR-2151 — show the answering card when the clock was running too. On a running
 * clock it is the *live* card: it stops no time (`EncounterVeilAnswering`, `stopsTime:
 * false`), offers no *Let the world turn*, and the step's answer opens in its place.
 * `false` is the kill switch: a running-clock commit closes onto the map, as before.
 */
export const CHAPTER_ANSWER_CARD_ON_RUNNING_CLOCK = true;
/** How long the timeout / dropped toasts stay on screen. */
export const CHAPTER_ANSWER_TOAST_MS = 8000;

/**
 * THR-2052 — the next step's veil opens on the answer to the last one. A step
 * committed on a running clock closes the veil and resolves out of sight; the
 * player then met step 2 with no word of how step 1 went, short of "re-read
 * the finished step". `{n}` is the 1-based step number, `{word}` its band word
 * (`OUTCOME_BAND_WORDS`: "held", "broke" …).
 */
export const CHAPTER_LAST_STEP_ANSWER_LINE = 'Step {n} {word}.';
/** Appended when the player played on that step. `{choice}` is the hand or choice. */
export const CHAPTER_LAST_STEP_CHOICE_SUFFIX = ' You: {choice}';

/**
 * THR-2180 — a step the player saw as good odds that missed says so, once, in
 * one sentence, where the player first learns the result. Fated still rolls
 * (rolls clamp at `PROBABILITY_CEILING`), so a Fated step misses now and then by
 * design; the line names that instead of leaving it to read as a bug.
 *
 * | Constant | Default | Purpose |
 * |---|---|---|
 * | `ODDS_MISSED_TIERS` | favorable, fated | Odds words whose miss is named |
 * | `ODDS_MISSED_BANDS` | failure, critical_failure | Results that count as a miss. Not `near_miss`: that roll *passed*, just close to the line (`mapResolverOutcomeToStep`), so "fate rolled against it" would be false |
 * | `ODDS_MISSED_LINE` | "It looked {tier}, but fate rolled against it." | The one sentence |
 */
export const ODDS_MISSED_TIERS: ReadonlySet<ForecastTier> = new Set<ForecastTier>(['favorable', 'fated']);
export const ODDS_MISSED_BANDS: ReadonlySet<StepOutcome> = new Set<StepOutcome>(['failure', 'critical_failure']);
export const ODDS_MISSED_LINE = 'It looked {tier}, but fate rolled against it.';
/** The same sentence as a count, when the step's chance was recorded with its roll. */
export const ODDS_MISSED_COUNTS_IT_OUT = true;
export const ODDS_MISSED_COUNTED_LINE = 'It stood at {wins} in 100, and this was one of the other {rest}.';

/** The odds-missed sentence for a step, or null when its odds were not good or it did not miss. */
export function oddsMissedLine(tier?: ForecastTier, band?: StepOutcome, probability?: number): string | null {
  if (!tier || !band) return null;
  if (!ODDS_MISSED_TIERS.has(tier) || !ODDS_MISSED_BANDS.has(band)) return null;
  const word = FORECAST_TIER_WORDS[tier];
  if (!word) return null;
  // With the roll's own chance on record the line counts it out (round 18: "don't let it
  // lose without showing me the roll").
  if (ODDS_MISSED_COUNTS_IT_OUT && typeof probability === 'number' && Number.isFinite(probability)) {
    const wins = Math.max(1, Math.min(99, Math.round(probability * 100)));
    return ODDS_MISSED_COUNTED_LINE.replace('{wins}', String(wins)).replace('{rest}', String(100 - wins));
  }
  return ODDS_MISSED_LINE.replace('{tier}', word);
}

/** What stands between a card's name and its line in a step's card lines (`cardBandLines`). */
const CARD_LINE_NAME_SEPARATOR = ' — ';

/** The slice of a step-history entry the last-step answer reads. */
export interface LastStepAnswerSource {
  status: 'resolved' | 'current' | 'future';
  outcomeWord?: string;
  afterimage?: string;
  replayNarrative?: string;
  choiceText?: string;
  /** The choice line is the mortal's own branch decision, not the player's play. */
  choiceDecided?: boolean;
  /** THR-2180 — "It looked Fated, but fate rolled against it.", when a good-odds step missed. */
  oddsMissedLine?: string;
  /** "It was Fated, so it played out without stopping you.", when the step went out on the Fated fuse untouched. */
  playedAloneLine?: string;
  /** The step's frozen card lines; a swing sentence (`CARD_SWING_LINES`) leads them when the cards decided it. */
  cardLines?: readonly string[];
  /** What the cards did to a choice the mortal made themselves (`CARD_SWAY_LINES`). */
  cardSwayLine?: string;
  /** Where fate landed on the step, for the fate needle. */
  fate?: StepFateView;
  /** The band the step landed on; a step that cost something caps the story at a win at a price. */
  outcome?: StepOutcome;
  /** The god's own cast: its priced ending reads as won, so nothing is said. */
  godsOwnCast?: boolean;
}

/**
 * A step that failed or was won at a price caps the whole story at "won at a price"
 * (`computeFinalActionOutcome`), and a priced win mends the mortal less than a clean one
 * (`PRICED_WIN_MEND_SHARE`). The answer to that step says so once, on the step that
 * did it (agent round 22: 93 in 100 gave "won at a price" and no screen had said so).
 */
export const PRICED_ENDING_SAID = true;
export const PRICED_STEP_BANDS: ReadonlySet<StepOutcome> = new Set<StepOutcome>(['failure', 'critical_failure', 'success_at_cost', 'near_miss']);
export const PRICED_ENDING_LINE = 'The best this story can now end is won at a price.';

/**
 * THR-2052 — the answer to the step just before the current one, or `null`
 * when the veil is on the first step, the encounter has ended, or the step
 * before it carries no band word (an adapter that records none).
 */
export function lastStepAnswer(
  history: ReadonlyArray<LastStepAnswerSource> | undefined,
): { line: string; prose: string | null; swing: string | null; cards: readonly string[]; fate: StepFateView | null } | null {
  if (!history) return null;
  const current = history.findIndex(step => step.status === 'current');
  if (current <= 0) return null;
  const previous = history[current - 1];
  if (!previous || previous.status !== 'resolved' || !previous.outcomeWord) return null;
  const choice = previous.choiceDecided ? undefined : previous.choiceText?.trim().replace(/[.!?]+$/, '');
  const priced = (step: LastStepAnswerSource) => step.outcome !== undefined && PRICED_STEP_BANDS.has(step.outcome);
  // Said once, on the first step that cost something.
  const pricedHere = PRICED_ENDING_SAID && !previous.godsOwnCast && priced(previous) && !history.slice(0, current - 1).some(priced);
  const line = CHAPTER_LAST_STEP_ANSWER_LINE
    .replace('{n}', String(current))
    .replace('{word}', previous.outcomeWord)
    + (choice ? CHAPTER_LAST_STEP_CHOICE_SUFFIX.replace('{choice}', `${choice}.`) : '')
    + (previous.playedAloneLine ? ` ${previous.playedAloneLine}` : '')
    + (previous.oddsMissedLine ? ` ${previous.oddsMissedLine}` : '')
    + (pricedHere ? ` ${PRICED_ENDING_LINE}` : '');
  // The stage model writes a bare 'Succeeded' / 'Failed' when a step authored no
  // afterimage; the line already says how it went, so the frozen narrative reads instead.
  const afterimage = previous.afterimage?.trim();
  const authored = afterimage && !LAST_STEP_BARE_STATUS_WORDS.has(afterimage) ? afterimage : undefined;
  const prose = authored || previous.replayNarrative?.trim() || null;
  const swingLines: readonly string[] = Object.values(CARD_SWING_LINES);
  const swing = previous.cardLines?.find(l => swingLines.includes(l)) ?? previous.cardSwayLine ?? null;
  // What each played card did, without its "Card Name — " lead: the line above
  // already names the play. Shown where the player first learns how it went.
  const cards = (previous.cardLines ?? [])
    .filter(l => !swingLines.includes(l))
    .map(l => {
      const at = l.indexOf(CARD_LINE_NAME_SEPARATOR);
      return at < 0 ? l : l.slice(at + CARD_LINE_NAME_SEPARATOR.length);
    });
  return { line, prose, swing, cards, fate: previous.fate ?? null };
}

/** The stage model's no-prose afterimage fallback (`buildHistory`). Never shown as the answer's prose. */
const LAST_STEP_BARE_STATUS_WORDS: ReadonlySet<string> = new Set(['Succeeded', 'Failed']);

/**
 * 2026-12-27 — the chapter's last step, for the aftermath page. `lastStepAnswer`
 * only speaks at the top of the next step, so the roll that decided a chapter
 * was the one roll never shown (agent players, round nine: "a loss at the best
 * odds with no roll shown"). Null while any step is unresolved, when the last
 * step carries no band word, or when it froze no roll.
 */
export function finalStepAnswer(
  history: ReadonlyArray<LastStepAnswerSource> | undefined,
): { line: string; fate: StepFateView } | null {
  if (!history || history.length === 0) return null;
  if (history.some(step => step.status === 'current')) return null;
  let at = -1;
  history.forEach((step, index) => { if (step.status === 'resolved') at = index; });
  const last = at >= 0 ? history[at] : undefined;
  if (!last || !last.outcomeWord || !last.fate) return null;
  const choice = last.choiceDecided ? undefined : last.choiceText?.trim().replace(/[.!?]+$/, '');
  const line = CHAPTER_LAST_STEP_ANSWER_LINE
    .replace('{n}', String(at + 1))
    .replace('{word}', last.outcomeWord)
    + (choice ? CHAPTER_LAST_STEP_CHOICE_SUFFIX.replace('{choice}', `${choice}.`) : '')
    + (last.oddsMissedLine ? ` ${last.oddsMissedLine}` : '');
  return { line, fate: last.fate };
}

/** Fill `{chapter}` in a chapter-answer string; an unresolved name reads "this chapter". */
export function chapterAnswerText(template: string, chapterName: string | null | undefined): string {
  const name = chapterName?.trim() || CHAPTER_ANSWER_UNNAMED;
  // A sentence-initial `{chapter}` capitalises the fallback ("This chapter ended…").
  const filled = template.replace('{chapter}', name);
  return template.startsWith('{chapter}') ? filled.charAt(0).toUpperCase() + filled.slice(1) : filled;
}

/**
 * The answering card's choice line. Names that fail to resolve are dropped,
 * never shown as ids; an empty result reads as silence.
 */
export function chapterAnswerChoiceLine(names: ReadonlyArray<string | null | undefined>): string {
  // THR-1976 — an authored choice's label is a sentence ("Stay your hand. Let
  // the truth surface."); drop its closing stop so the line does not end "..".
  const resolved = names
    .map(n => n?.trim().replace(/[.!?]+$/, ''))
    .filter((n): n is string => Boolean(n));
  return resolved.length > 0
    ? CHAPTER_ANSWER_PLAYED_LINE.replace('{cards}', resolved.join(', '))
    : CHAPTER_ANSWER_SILENT_LINE;
}

/**
 * The moved-forecast note beside the pill (THR-1714, THR-1791). Present tense
 * and names its cause: the old "was Perilous" read as *the roll already
 * happened*. It names the **direction** only — the pill beside it already
 * carries the new word, and "your hand: Perilous → Uncertain" put three odds
 * words on one screen (warm round 1, 3/3).
 */
export const NUDGE_FORECAST_SHIFT_LINES: Readonly<Record<'up' | 'down', string>> = {
  up: '▲ your hand lifts the odds',
  down: '▼ your hand lowers the odds',
};

/**
 * THR-1985 — a move that keeps the forecast word says the word held, so a card
 * that cost essence visibly did something ("Doomed that didn't move", round 4).
 * `near` replaces `held` when the new odds sit within
 * `FORECAST_NEAR_NEXT_TIER_MARGIN` of the next rung in the move's direction.
 * `{tier}` is a `FORECAST_TIER_WORDS` word.
 */
export const NUDGE_FORECAST_HOLD_LINES: Readonly<Record<'held' | 'near', string>> = {
  held: ' — still {tier}',
  near: ' — close to {tier}',
};

/**
 * The first-contact legend's sample pill word (THR-1791). The legend shows the
 * pill's *shape*; a real tier word there read as data the game never computed.
 */
export const NUDGE_LEGEND_FORECAST_SAMPLE_WORD = 'odds';

/**
 * A meeting card that argues for a pole says which (THR-1714). `{word}` is the
 * axis's own sheet word (`getAxisByValuePair`) — a fact about the card, like
 * its cost, so the reveal's "Fate went with you" can be traced to it.
 */
export const NUDGE_LEAN_TAG = 'Leans {word}';
/** A scene card that argues for one course of the mortal's choice says so on its face, as a binding card does (agent round 15: +12 cards that "do not move the odds" were leaning the choice, and nothing on the card said it). */
export const SCENE_CARDS_SHOW_THEIR_LEAN = true;

/** Shown in place of the hand when every authored card is withheld. */
export const NUDGE_EMPTY_HAND_LINE = 'Nothing here answers to you. Let it play out.';

/**
 * THR-1942 — the hand bar's line while cards of a two-row hand sit under it.
 * `{n}` is the count. One card reads in the singular.
 */
export const NUDGE_HAND_MORE_ONE = '1 more card below';
export const NUDGE_HAND_MORE_MANY = '{n} more cards below';

/**
 * The same line while the whole hand still sits under the story (2026-12-06):
 * the story fills the first screen, so the bar's first button leads to the cards.
 */
export const NUDGE_HAND_SEE_ONE = 'See your card';
export const NUDGE_HAND_SEE_MANY = 'See your {n} cards';

/**
 * The hand bar's "more cards below" line for `n` hidden cards (`n` ≥ 1) of a
 * hand of `total`. With every card hidden it invites the god down to the hand.
 */
export function nudgeHandMoreLine(n: number, total?: number): string {
  if (total !== undefined && n >= total) {
    return n === 1 ? NUDGE_HAND_SEE_ONE : NUDGE_HAND_SEE_MANY.replace('{n}', String(n));
  }
  return n === 1 ? NUDGE_HAND_MORE_ONE : NUDGE_HAND_MORE_MANY.replace('{n}', String(n));
}

/**
 * How long the pre-roll rejection toast lives. Long enough to read, short
 * enough that it is gone before the next encounter surfaces.
 */
export const NUDGE_REJECT_TOAST_MS = 6000;

// ─── Derived factor lines (THR-892) ────────────────────────────────

/**
 * How a derived factor line reads, per modifier source and direction.
 *
 * **Canon rule 1 lives here.** Every template names its source *inside the
 * sentence* — "Sera Vance carries the Rusted Key" — never as a label beside a
 * number. That is why these are sentence templates rather than a `{label}:
 * {value}` pair: the key:value shape is the unfinished-UX pattern the project
 * rejects, and a table of half-sentences is the only way to keep it impossible.
 *
 * `{actor}` is the acting mortal's name, `{source}` the named cause. Both are
 * always substituted; a template referencing neither is legal (the rule line).
 *
 * Register is plain and descriptive on purpose — these sit under the prose, not
 * beside it, and a lyrical factor line competes with the scene for attention.
 */
/**
 * A companion whose trade bears on the step's reach (2026-12-31). Their lift is already
 * inside the mortal's reach, so the line carries no pips: it says who is there and why
 * the reach reads higher than hers alone.
 */
export const COMPANION_FACTOR_LINE = '{source}, {profession}, is at {actor}\'s side.';

export const DERIVED_FACTOR_SENTENCES: Readonly<
  Record<string, { readonly for: string; readonly against: string }>
> = {
  equipment: {
    for: '{actor} carries {source}.',
    against: '{source} hampers {actor}.',
  },
  trait: {
    for: '{actor} is {source}.',
    against: 'Being {source} tells against {actor}.',
  },
  terrain: {
    for: 'The {source} will help here.',
    against: 'The {source} will hinder this.',
  },
  faction: {
    for: '{source} holds this ground.',
    against: '{source} holds this ground, and no friend of {actor}.',
  },
  sphere: {
    for: 'The {source} sphere helps.',
    against: 'The {source} sphere hinders.',
  },
  effect: {
    for: '{source} steadies {actor}.',
    against: '{source} drags at {actor}.',
  },
  divine: {
    for: 'Your attention rests on {actor}.',
    against: 'Your attention weighs on {actor}.',
  },
  rule: {
    for: 'The rules of this place are bent.',
    against: 'The rules of this place are bent.',
  },
  // THR-1243. `{source}` is the *emitting agent*, not an item: an aura is the one
  // factor sourced from somebody else standing nearby, and naming the artifact
  // would credit gear the actor does not carry. Without this pair the modifier
  // would still move the roll while `deriveContributionLines` dropped its line —
  // an unnamed number changing the odds, which is what the factor panel exists
  // to prevent.
  aura: {
    for: 'Having {source} near steadies {actor}.',
    against: 'Having {source} near unsettles {actor}.',
  },
  // THR-1483. `{source}` is the *condition's* name — `Under Watch`, `A Tended
  // Shrine` — so the line names what has happened to the place rather than the
  // place itself, which is the part that varies run to run. Distinct from
  // `terrain` on purpose: the moor is always the moor, but a watcher posted here
  // last week is exactly the kind of fact a player can act on or wait out.
  //
  // Required, not decorative: `deriveContributionLines` drops any contribution
  // whose kind has no sentence pair, so without this the modifier would move the
  // roll while no line explained it — an unnamed number changing the odds, which
  // is what the factor panel exists to prevent.
  condition: {
    for: '{source} helps here.',
    against: '{source} hinders here.',
  },
  // THR-1670. `{source}` is the *spell's* name — the mortal reaches for it because
  // the odds looked bad, and the same roll decides the step and the spell. A cast
  // bonus is never negative, so the `against` half exists only to satisfy the pair.
  spell: {
    for: '{actor} is casting {source}.',
    against: '{actor} is casting {source}.',
  },
};

/**
 * The agent's own capability in the step's reach — the "first line" of the panel.
 *
 * `{word}` is the reach's tier word (`DOMAIN_WORD_SCALES`), lowercased so the
 * sentence reads as prose rather than as a stat readout. `{reach}` is the reach's
 * display label — title-case, matching the reach chip the same stage renders, so
 * the domain reads as a domain and not as a place the actor is standing in.
 *
 * Two shapes, because the tier vocabulary mixes word classes (THR-1494). An
 * adjective takes no article; a noun must have one, or the line reads "Vara is
 * oracle in eye." `DOMAIN_TIER_WORD_FORMS` says which a word is and, for a noun,
 * which article — the producer never guesses from spelling.
 */
export const DERIVED_SKILL_SENTENCE = '{actor} is {word} in {reach}.';

/** The noun-form counterpart — `{article}` comes from `DOMAIN_TIER_WORD_FORMS`. */
export const DERIVED_SKILL_SENTENCE_ARTICLED = '{actor} is {article} {word} in {reach}.';

/** Stand-in when the acting node has no resolvable name (NFP #4, never throws). */
export const DERIVED_FACTOR_ACTOR_FALLBACK = 'The acting hand';

// ─── Whisper reveal (THR-1179) ───────────────────────────────────────

/**
 * What a committed Whisper shows about the step *after* this one.
 *
 * `{reach}` is the coming step's reach, `{word}` its difficulty word — words on
 * both sides, never digits (UI Law 13/14). The sentence deliberately reads as a
 * glimpse rather than a readout: the card sells foreknowledge, and a line shaped
 * like a stat block would sell a spreadsheet row instead.
 */
export const WHISPER_NEXT_STEP_SENTENCE =
  'What comes after this will ask for {reach}, and it looks {word}.';

/**
 * The reveal when this step is the last one.
 *
 * Still a real answer, which is why the card does not simply render nothing
 * here: "there is no next demand" is exactly the thing a god deciding how much
 * to spend on *this* step wanted to know, and withholding it would make the
 * Whisper feel broken on the one step where its answer is most actionable.
 */
export const WHISPER_NO_NEXT_STEP_SENTENCE =
  'Nothing waits beyond this. What is spent here is spent on the whole of it.';

/**
 * The reveal when a next step exists but its demand is not yet fixed — the way
 * ahead branches on what happens here.
 *
 * Without this line the Whisper would have to choose between two lies on a
 * branching template: claiming nothing follows, or naming one branch's demand as
 * though it were settled. Saying "it turns on this" is both true and useful — it
 * tells the god that this step is the hinge, which is worth knowing.
 */
export const WHISPER_UNSETTLED_NEXT_STEP_SENTENCE =
  'What comes after this is not yet settled. It turns on how this goes.';

// ─── Reading the hand (2026-12-06) ─────────────────────────────────

/** Leads the odds hover on the scene's title row: how hard the step is, apart from who attempts it. */
export const NUDGE_ODDS_DIFFICULTY_LINE = (difficultyWord: string, actorName?: string): string =>
  `The test itself is ${difficultyWord.toLowerCase()}${actorName ? `; the odds weigh it against ${actorName}'s skill` : ''}.`;
/** Beside the bar's odds when the staged cards leave the odds where they were. */
export const NUDGE_BAR_ODDS_UNMOVED = 'your hand does not move the odds';
/** The same line when the chance already stands at its ceiling: it gives the reason (agent round 15: +12 cards paid for, "does not move the odds", no why). */
/** `{ceiling}` is the highest a step's odds go, filled by the hand bar. Short: the bar cuts a long line. */
export const NUDGE_BAR_ODDS_AT_CEILING = '{ceiling} is as high as it goes';
/**
 * Said when the staged cards carry the odds to the ceiling. Agent round 23: the veteran took
 * every scene to 95 with the same two cards and was never told 95 is as high as a step goes.
 */
export const NUDGE_BAR_ODDS_LIFTED_TO_CEILING = '\u25B2 {ceiling} is as high as it goes';
/** At the ceiling with a staged card that also leans a choice, drifts a value, reveals or grants: its other work still lands. */
export const NUDGE_BAR_ODDS_AT_CEILING_OTHER_WORK = '{ceiling} is the top; effects still apply';
/** Heads the reach mark in the scene's title row: what this step tests. */
export const NUDGE_HEADER_TEST_LABEL = 'Tests';
/** Heads the first half of the stakes sentence: what the mortal is trying to do. */
export const STAKES_AIM_LABEL = 'Aim';
/** Heads the second half of the stakes sentence: what happens if it goes wrong. */
export const STAKES_RISK_LABEL = 'Risk';
/** The seam the stakes formula puts between the aim and the risk. */
export const STAKES_RISK_SEAM = ' — or ';
/**
 * The short name the title row gives the acting mortal beside their skill word.
 * A given name when there is one; a role such as "the Father" stays whole.
 */
export function nudgeHeaderActorShortName(name: string | undefined): string {
  const trimmed = (name ?? '').trim();
  if (!trimmed) return '';
  const first = trimmed.split(/\s+/)[0];
  return /^[A-Z]/.test(first) && first.toLowerCase() !== 'the' ? first : trimmed;
}
/** The line every card in the hand shared, said once on the bar. */
export function nudgeHandSharedHintLine(hint: string): string {
  return `Every card here: ${hint.charAt(0).toLowerCase()}${hint.slice(1)}`;
}

/** Hover on the floor mark beside the odds while a floor card (Soft Landing) is staged. */
export const NUDGE_FLOOR_STAGED_HOVER = 'With your card, a loss on this step ends as a win at a price.';
