/**
 * Divine Premonition Constants — Central Tuning File
 *
 * All tunable numbers for the Whisper and Compulsion systems.
 * Edit this file to tune divine premonition feel without touching logic.
 *
 * @see Docs/plans/2026-04-04-divine-premonition-design.md
 */

// ═══════════════════════════════════════════════════════════════════
// WHISPER — Subconscious nudges during idle/cooldown
// ═══════════════════════════════════════════════════════════════════

/** Base essence cost for a Whisper nudge (reach bias, sphere bias, gather strength/courage).
 * @range 1–3 */
export const WHISPER_ESSENCE_COST_BASE = 1;

/** Essence cost for ambition drift (more impactful than other nudges).
 * @range 1–5 */
export const WHISPER_ESSENCE_COST_AMBITION_DRIFT = 2;

/** Ticks before Whisper influence fully decays.
 * @range 15–40 */
export const WHISPER_INFLUENCE_DURATION = 25;

/** Initial strength of Whisper scoring bias added to agent's encounter scoring.
 * @range 0.05–0.3 */
export const WHISPER_INFLUENCE_STRENGTH = 0.15;

/** Per-tick decay of Whisper influence strength.
 * Should reach ~0 at WHISPER_INFLUENCE_DURATION ticks.
 * @range 0.003–0.015 */
export const WHISPER_INFLUENCE_DECAY_RATE = 0.006;

/** THR-1781 — how hard a live Whisper pulls on the decision board. A matching
 * encounter's board score is multiplied by `1 + WHISPER_PULL_SCALE × strength`,
 * where strength is the influence's current decayed strength (WHISPER_INFLUENCE_STRENGTH
 * at the click, easing by WHISPER_INFLUENCE_DECAY_RATE, and 0 once
 * WHISPER_INFLUENCE_DURATION has passed). At the defaults a fresh
 * whisper is a ×1.6 lean — felt, not forced; a Compulsion is the forced steer.
 * @range 2–8 */
export const WHISPER_PULL_SCALE = 4;

/** Minimum nudge options per Whisper modal.
 * @range 2–3 */
export const WHISPER_NUDGE_COUNT_MIN = 2;

/** Maximum nudge options per Whisper modal.
 * @range 2–4 */
export const WHISPER_NUDGE_COUNT_MAX = 3;

/** Probability that ambition drift actually triggers an ambition re-evaluation.
 * @range 0.1–0.5 */
export const AMBITION_DRIFT_PROBABILITY = 0.25;

// ═══════════════════════════════════════════════════════════════════
// COMPULSION — Direct divine pressure at scoring moment
// ═══════════════════════════════════════════════════════════════════

/** Minimum essence cost for Compulsion (low-threat encounters).
 * @range 2–5 */
export const COMPULSION_ESSENCE_COST_MIN = 3;

/** Maximum essence cost for Compulsion (high-threat encounters).
 * @range 4–8 */
export const COMPULSION_ESSENCE_COST_MAX = 5;

/** Score boost applied to the player's chosen candidate, guaranteeing it wins.
 * @range 3.0–10.0 */
export const COMPULSION_SCORE_BOOST = 5.0;

/** Number of top candidates shown in Compulsion modal.
 * @range 3–5 */
export const COMPULSION_CANDIDATE_COUNT = 4;

/** THR-2068 — below this many story options (routine chores never count), God's Will
 * makes no offer at that decision and the cooldown is not stamped.
 * @range 1–3 */
export const COMPULSION_MIN_STORY_OPTIONS = 2;

/** THR-2068 — the chosen path's lean on The First's scenes whose main Reach is one of
 * the path's two Reaches (THR-2156: and whose motivations name one of the path's two
 * `themeAxes`): ×(1 + FIRST_PATH_PULL) on the live board and `finalScore`.
 * THR-2214: 0.5 → 2.0 (×3), the ticket's ceiling, so the path clearly outranks the
 * trade's ×1.4 role lean. Measured with 'npm run census:path' (seeds 42/7/13 × four paths,
 * 400 ticks hands-off): fitting chapters pooled 56% at ×2.5, 62% at ×3 (target ≥ 60%).
 * Never above 2.0: past ×3 the path stops being a lean and becomes all she does.
 * @range 0.2–2.0 */
export const FIRST_PATH_PULL = 2.0;

/** THR-1781 — how long a paid Compulsion waits for the mortal's next real decision.
 * The mortal is often mid-chapter when the player pays (the popup shows
 * PREMONITION_DISPLAY_DELAY_TICKS after the decision it was built from), so the
 * steer holds across the chapter and is spent at the next full decision. Past this
 * many ticks it lapses, and the player is told. 72 ticks = 6 game days.
 * @range 24–144 */
export const COMPULSION_HOLD_MAX_TICKS = 72;

/** THR-1781 — how long a paid Whisper waits for the mortal's next real decision.
 * Its WHISPER_INFLUENCE_DURATION pull starts at that decision, not at the click, so
 * a mortal mid-chapter still feels it. Past this many ticks unread it lapses and the
 * player is told. Matches COMPULSION_HOLD_MAX_TICKS.
 * @range 24–144 */
export const WHISPER_HOLD_MAX_TICKS = 72;

/** Ticks after a Compulsion is offered before the same agent may be offered another.
 * Counted from the tick the event is emitted, so it covers all three endings —
 * chosen, dismissed, expired. 24 ticks = 2 game days at 12 ticks/day.
 * @range 12–72 */
export const COMPULSION_COOLDOWN_TICKS = 24;

// ═══════════════════════════════════════════════════════════════════
// CROSSROADS — read a threaded mortal's next roads and lean on one (THR-1926)
// @see Docs/plans/2026-10-14-thr-1926-the-crossroads.md § Constants table
// ═══════════════════════════════════════════════════════════════════

/** One-flag revert: off → no snapshot write, no lean applied. */
export const CROSSROADS_ENABLED = true;

/** God's Will emitter (the forced Compulsion pick). Slice A kept it `true`;
 * THR-1928 flipped it to `false` in the change that ships the Crossroads row
 * (Christian's ruling in chat 2026-10-14: "yes please replace").
 * `true` is the veto path: the forced pick beside the Crossroads.
 * The debug force (`FORCE_COMPULSION_FLAG`) bypasses it. */
export const COMPULSION_PREMONITION_ENABLED = false;

/**
 * The Whisper emitter ("A stirring in the thread"). Spliid, 2026-12-11, on its screen:
 * "this feature is strange ... improve or cut". Cut: it stopped the clock to offer an
 * abstract lean ("Turn toward Stone") whose only effect was a small, unseen boost to
 * stories of that kind for about 25 days, beside the Crossroads, which leans a mortal
 * toward a named next story without stopping the game. Off: no whisper is offered.
 * `true` restores it; the debug force (`FORCE_COMPULSION_FLAG`) is untouched.
 */
export const WHISPER_PREMONITION_ENABLED = false;

/** How many next roads the reading shows. @range 2–5 */
export const CROSSROADS_OPTION_COUNT = 3;

/** Board multiplier on the leaned-toward entry (Whisper ×1.6, retired Compulsion ×5).
 * Pinned by test: `CROSSROADS_LEANING_RATIO × CROSSROADS_LEAN_TOWARD_MULT === 1`.
 * @range 1.5–3 */
export const CROSSROADS_LEAN_TOWARD_MULT = 2.0;

/** Board multiplier on the leaned-away leader. Pinned equal to
 * `CROSSROADS_LEANING_RATIO` by test, so *set* means set in both directions.
 * @range 0.3–0.7 */
export const CROSSROADS_LEAN_AWAY_MULT = 0.5;

/** Second ÷ first score at or above which a mortal reads *torn*. @range 0.75–0.95 */
export const CROSSROADS_TORN_RATIO = 0.85;

/** Second ÷ first score above which (strict) a mortal reads *leaning*; at or below, *set*.
 * Pinned to `1 / CROSSROADS_LEAN_TOWARD_MULT`. @range 0.3–0.7 */
export const CROSSROADS_LEANING_RATIO = 0.5;

/** Lead the leaned target must hold to read *likely* rather than *may*.
 * THR-2188: 1.25 → 1.5 — at 1.25 the 1–1.25× and 1.25–1.5× lead bands were both
 * followed ~40% and both read *likely*; at 1.5 each word means more than the one below.
 * @range 1.1–1.5 */
export const CROSSROADS_LIKELY_MARGIN = 1.5;

/**
 * A lean is priced in its reach's sphere. When that pool cannot pay, the lean is paid from
 * another pool in the binding's order (fullest outside the god's own spheres, else the
 * fullest), so the one decision between stories is never a dead button for want of a pool
 * the god has not met (agent round 14). `false` restores reach-sphere only.
 */
export const LEAN_PAYS_FROM_ANY_POOL_WHEN_SHORT = true;
/** Essence added to a lean paid from another pool. 0 until a played age says leans are too free. */
export const LEAN_OFF_POOL_SURCHARGE = 0;
/** Essence for leaning toward the first road, before Dominion. @range 1–3 */
export const CROSSROADS_LEAN_COST_BASE = 2;

/** Extra essence per rank below the first. @range 0–2 */
export const CROSSROADS_LEAN_COST_PER_RANK = 1;

/** Essence for leaning away from the first road. @range 1–3 */
export const CROSSROADS_LEAN_AWAY_COST = 2;

/** How long a lean waits for the next full decision; past it, it lapses aloud.
 * Matches the THR-1781 holds. 72 ticks = 6 game days. @range 24–144 */
export const CROSSROADS_HOLD_MAX_TICKS = 72;

/** A lean is paid on one press, so it can be taken back: lifted within this many ticks
 * of being placed, while the mortal has not yet answered it, it returns the essence paid.
 * Later it returns nothing. 12 ticks = one game day. 0 = never a refund. @range 0-24 */
export const CROSSROADS_LIFT_GRACE_TICKS = 12;

/** THR-2188: a held lean whose road is on no list at a full decision waits for the
 * next decision (traced `crossroads_lean_waiting`) instead of lapsing; it still ends at
 * `CROSSROADS_HOLD_MAX_TICKS`. One-flag revert: `false` restores the THR-1926
 * `lapsed_unavailable` at the first decision without the road. */
export const CROSSROADS_LEAN_WAITS_FOR_ROAD = true;

/** THR-2189: a held lean *away* whose road is on the board but is not the mortal's
 * unleaned first choice waits (traced `crossroads_lean_waiting`) until the decision
 * where the mortal reaches for that road again, so a `followed` ending is always the
 * lean's doing. With it on, `forecastLean` reads away-on-the-leader as `'likely'` (the
 * measured rate of the decision that does resolve it), and still ends at
 * `CROSSROADS_HOLD_MAX_TICKS`. One-flag revert: `false` restores the THR-1926 away
 * resolution at the next decision and the snapshot's away forecast arithmetic.
 * @see Docs/plans/2026-11-07-thr-2189-an-away-lean-waits-for-the-reach.md */
export const CROSSROADS_AWAY_WAITS_FOR_REACH = true;

// ═══════════════════════════════════════════════════════════════════
// QUEUE & ELIGIBILITY
// ═══════════════════════════════════════════════════════════════════

/** Ticks after creation before a premonition becomes visible to the player.
 * @range 0–15 */
export const PREMONITION_DISPLAY_DELAY_TICKS = 10;

/** Ticks after becoming visible before a premonition goes stale and is discarded.
 * @range 2–5 */
export const PREMONITION_EXPIRY_TICKS = 3;

// ═══════════════════════════════════════════════════════════════════
// NUDGE RELEVANCE — Thresholds for contextual nudge derivation
// ═══════════════════════════════════════════════════════════════════

/** Below this quintessence, "gather strength" becomes a nudge candidate.
 * @range 0.5–0.8 */
export const GATHER_STRENGTH_QUINTESSENCE_THRESHOLD = 0.7;

/** Scoring boost to higher-threat encounters for "gather courage" nudge.
 * @range 0.1–0.5 */
export const COURAGE_THREAT_BOOST = 0.3;

/** Below this threat tolerance (courage_prudence value), "gather courage" surfaces.
 * Agents with courage_prudence above this are already brave enough.
 * @range -0.3–0.3 */
export const COURAGE_NUDGE_THRESHOLD = 0.2;

/** Ticks an ambition must be held with no milestones before "ambition drift" surfaces.
 * @range 30–100 */
export const AMBITION_STALENESS_TICKS = 50;

// ═══════════════════════════════════════════════════════════════════
// SPHERE-REACH MAPPING — for nudge color and essence pool matching
// ═══════════════════════════════════════════════════════════════════

import type { SphereName, CreationSphereName } from '../types';
import type { ReachDomain } from '../types/traits';

/**
 * Maps each reach to its powering sphere (1:1 from cosmology model).
 *
 * THR-1422: sole declaration. `components/icons/constants.ts` re-exports this
 * rather than carrying a second map — the engine reads it
 * (`phaseDivinePremonition.ts`, `premonitionCompulsion.ts`), so a component
 * module cannot own it without inverting the layering. Two independent
 * reach→sphere maps could disagree about the cosmology itself; see
 * `Docs/canon/cosmology.md`.
 *
 * Typed to `CreationSphereName` (was `SphereName` here, and already the
 * narrower type at the icons site): all eight reaches map to Creation spheres,
 * and the narrower type is what the UI consumers were relying on.
 */
export const REACH_TO_SPHERE: Record<ReachDomain, CreationSphereName> = {
  iron: 'force',
  stone: 'matter',
  eye: 'energy',
  gold: 'life',
  veil: 'mind',
  heart: 'spirit',
  star: 'time',
  shadow: 'entropy',
};

/** Maps each sphere to its corresponding reach. */
export const SPHERE_TO_REACH: Partial<Record<SphereName, ReachDomain>> = {
  force: 'iron',
  matter: 'stone',
  energy: 'eye',
  life: 'gold',
  mind: 'veil',
  spirit: 'heart',
  time: 'star',
  entropy: 'shadow',
};

/**
 * Sphere colors from the cosmology model — used for UI tinting.
 *
 * THR-1422: sole declaration. `components/icons/constants.ts` re-exports this;
 * it previously held an identical twelve-entry copy, so one Sphere could be
 * painted two colours on two surfaces — a Law 4 / Law 14 hazard that renders as
 * "the UI is subtly wrong" and never as an error. `SPHERE_COLORS_BASE` at the
 * icons site is a genuinely distinct map and stays there.
 */
export const SPHERE_COLORS: Record<SphereName, string> = {
  // Foundation
  chaos: '#d4d4d8',
  order: '#fbbf24',
  light: '#fef3c7',
  darkness: '#8b7fbf',
  // Creation
  force: '#ff6b6b',
  matter: '#d4a87a',
  energy: '#ffe44d',
  life: '#33ff77',
  mind: '#44aaff',
  spirit: '#cc66ff',
  time: '#ffb355',
  entropy: '#8fd4c0',
};

/** Quintessence color for UI. */
export const QUINTESSENCE_COLOR = '#ff9ecf';
