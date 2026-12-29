/**
 * Meet The First — nudge-conversion constants. THR-868 (WS6).
 *
 * Every magic number the converted meeting depends on lives here (NFP #1).
 * Retuning how hard the First's soul is to steer is changing a number in this
 * file, never rewriting `resolveFormativeTest`.
 *
 * Plan: `Docs/plans/2026-07-30-thr-868-meet-the-first-nudge-conversion.md`
 * Program: `Docs/plans/2026-07-26-nudge-model-encounter-system.md` (THR-772 epic)
 *
 * **Band vocabulary reconciliation (executor note).** The plan's constants table
 * names its five bands `fated / favorable / uncertain / perilous / doomed`.
 * Those are `ForecastTier` values — the *pre-roll* expectation — not resolved
 * outcomes. The ladder a nudge hand actually resolves onto is the six-value
 * `StepOutcome`, which is what `nudges.ts` already speaks (`bandProse` keys on
 * it, riders remap it, `EROSION_BAND_MULT` is keyed by it), and `StepNudge`'s
 * own doc comment warns against substituting a five-band type here. Keying
 * these tables on `StepOutcome` is therefore the no-parallel-resolver choice the
 * plan asks for. The plan's five values map in ladder order, with the second
 * middle texture (`near_miss`) reading as the soft-failure side of the tempered
 * band — every plan number is preserved:
 *
 * | plan band   | `StepOutcome`      | shift   |
 * |-------------|--------------------|---------|
 * | fated       | `critical_success` | `+0.40` |
 * | favorable   | `success`          | `+0.30` |
 * | uncertain   | `success_at_cost`  | `+0.15` |
 * | (tempered−) | `near_miss`        | `−0.15` |
 * | perilous    | `failure`          | `−0.20` |
 * | doomed      | `critical_failure` | `−0.35` |
 *
 * Revert path: the whole conversion is data-presence gated. A dilemma template
 * with no `nudges[]` renders the legacy choice path, so setting
 * `MEETING_FORMATIVE_TEST_COUNT` to 0 — or simply shipping no converted
 * templates — restores the pre-WS6 meeting without touching logic.
 */

import type { StepOutcome } from '../types/unifiedAction';
import { QUINTESSENCE_THRESHOLDS } from '../types/quintessence';

// ─── Test structure ──────────────────────────────────────────────────

/**
 * Formative tests per meeting (Christian, grill verdict 8). Two tests plus the
 * bond test is three fate rolls total — enough for the lesson to repeat once
 * before the climax, short enough that onboarding stays under the kill-criteria
 * budget.
 */
export const MEETING_FORMATIVE_TEST_COUNT = 2;

/**
 * Every roll the meeting takes: the formative tests plus the bond test. Derived
 * rather than written, so cutting `MEETING_FORMATIVE_TEST_COUNT` to 1 (the
 * onboarding-length kill criterion) re-prices the nudge cost cap automatically.
 */
export const MEETING_TEST_COUNT_TOTAL = MEETING_FORMATIVE_TEST_COUNT + 1;

// ─── Band → soul write ───────────────────────────────────────────────

/**
 * Signed shift toward the **leaned** pole, per resolved band.
 *
 * Positive writes the pole the played hand leaned toward; negative writes the
 * opposite pole — the moment broke the other way. That asymmetry is the whole
 * design: "you nudged toward mercy, fate landed ruthlessness" (grill verdict 1)
 * has to be reachable, and a player who wants the other pole leans the other
 * way rather than hunting for a failure.
 *
 * Monotone non-increasing across the ladder — a better roll never writes less.
 */
export const MEETING_POLE_SHIFT_BY_BAND: Readonly<Record<StepOutcome, number>> = {
  critical_success: 0.40,
  success: 0.30,
  success_at_cost: 0.15,
  near_miss: -0.15,
  failure: -0.20,
  critical_failure: -0.35,
};

/**
 * The band that writes the tempered (reduced-magnitude) shift — the moment
 * lands, but only partly. Named so the tempered row is greppable from the
 * plan's `MEETING_TEMPERED_BAND` reference rather than inferred from magnitudes.
 */
export const MEETING_TEMPERED_BAND: StepOutcome = 'success_at_cost';

// ─── Scarring ────────────────────────────────────────────────────────
//
// Quintessence is a 0–1 ratio (`QUINTESSENCE_DEFAULT` is 1.0), so the plan's
// erosion figures of "4" and "8" are percentage points expressed here as ratio
// units. Light by construction: a First who fails both formative tests and the
// bond at the worst band still starts well clear of `weakened`.

/** Starting-quintessence erosion on a `failure` band (plan: perilous). */
export const MEETING_SCAR_EROSION_PERILOUS = 0.04;

/** Starting-quintessence erosion on a `critical_failure` band (plan: doomed). */
export const MEETING_SCAR_EROSION_DOOMED = 0.08;

/**
 * Erosion per resolved band. Only the two clear-failure bands scar; the
 * tempered textures cost the shift, not the mortal's substance.
 *
 * Stated over the full six-value domain so no band falls through by accident —
 * the same discipline `RIDER_MAPS` uses in `nudges.ts`.
 */
export const MEETING_SCAR_EROSION_BY_BAND: Readonly<Record<StepOutcome, number>> = {
  critical_success: 0,
  success: 0,
  success_at_cost: 0,
  near_miss: 0,
  failure: MEETING_SCAR_EROSION_PERILOUS,
  critical_failure: MEETING_SCAR_EROSION_DOOMED,
};

/**
 * Floor on the First's starting quintessence — one point above the `weakened`
 * band's lower bound, so a scarred First can never start `critical` or `broken`
 * (Christian, grill verdict 6: light scarring, never starts broken).
 *
 * Failure writes character, not a wall: a mortal who begins the game locked out
 * of candidacy by the broken gate has no story to be in.
 */
export const MEETING_QUINTESSENCE_FLOOR = QUINTESSENCE_THRESHOLDS.CRITICAL + 0.01;

// ─── Bond reception ──────────────────────────────────────────────────

/** How the mortal receives the god reaching for them. */
export type BondReception = 'awe' | 'devotion' | 'bargain' | 'doubt' | 'defiance';

/**
 * Resolved band → reception (Christian, chat 2026-07-30).
 *
 * The bond **always forms** — a defiant First still bonds, and defies you. The
 * band colors the relationship; it never denies it. Both middle textures read
 * as `bargain`: the moment did not land cleanly, so the mortal negotiates.
 *
 * Every one of the five receptions is reachable from some band; a reception no
 * band can produce is dead content, and the unit test pins that.
 */
export const BOND_RECEPTION_BY_BAND: Readonly<Record<StepOutcome, BondReception>> = {
  critical_success: 'awe',
  success: 'devotion',
  success_at_cost: 'bargain',
  near_miss: 'bargain',
  failure: 'doubt',
  critical_failure: 'defiance',
};

/** Reception used when a bond test template is malformed — neutral, never a refusal. */
export const BOND_RECEPTION_FALLBACK: BondReception = 'bargain';

// ─── Affordability ───────────────────────────────────────────────────

/**
 * Nudges the god must be able to play in **every** test, however they spent
 * earlier (Christian, grill verdict 3: real essence, but guaranteed affordable).
 * A teaching encounter that can price the player out of its own lesson has
 * failed at the one job it has.
 */
export const MEETING_MIN_AFFORDABLE_NUDGES = 2;

/**
 * Maximum authored essence cost of any meeting nudge, given the god's starting
 * pool. Derived so the guarantee holds across all three rolls even if the player
 * spends the cap every time.
 *
 * A content invariant test enforces this over the converted population — pinned
 * non-empty, because a cap that matches nothing passes vacuously.
 */
export function meetingNudgeCostCap(startingPool: number): number {
  const pool = Number.isFinite(startingPool) ? Math.max(0, startingPool) : 0;
  return pool / (MEETING_TEST_COUNT_TOTAL * MEETING_MIN_AFFORDABLE_NUDGES);
}

// ─── Pool coverage ───────────────────────────────────────────────────

/**
 * Converted templates a selection slot needs before the converted path is
 * preferred over the legacy one. Below this, a reach would draw the same
 * converted test every run, which reads worse than the legacy choice scene.
 */
export const MEETING_POOL_MIN_CONVERTED = 3;

// ─── Pure fate ───────────────────────────────────────────────────────

/**
 * Coin threshold deciding which pole a *zero-lean* hand writes. A god who plays
 * no pole-leaning cards gets pure fate — which pole is a seeded draw, not a
 * silent default to the virtue side.
 */
export const MEETING_NEUTRAL_LEAN_COIN = 0.5;

// ─── Shared resolution inputs ────────────────────────────────────────
//
// These three feed `resolveAction` in `resolveMeetingBand` **and** the stage
// adapter's forecast. They live here rather than module-private in the engine
// because the forecast word the player reads must be computed from the exact
// values resolution will roll against — a second copy in the UI is a silent
// drift vector, which is the failure this file exists to prevent (NFP #1).

/**
 * Capability the god brings to a meeting test.
 *
 * **Not 0.5.** The attended sigmoid is not centred such that equal capability
 * and difficulty means even odds: measured against the live resolver, 0.5 vs an
 * authored difficulty of 0.5 yields p=0.09 — `doomed`. That made every formative
 * test open as already lost, and forced a hand costing more essence than the
 * player holds just to reach the middle of the ladder.
 *
 * At 0.8, an authored difficulty of 0.5 opens at p=0.40 (`uncertain`) with no
 * cards played, and a modest two-card lean (~0.22) reaches p=0.62
 * (`favorable`). That is the intended shape: an unled moment sits mid-ladder
 * and genuinely could go either way, and leaning moves it without demanding the
 * whole hand. Authored difficulty stays the per-test dial (NFP #1).
 *
 * **THR-1581 re-set 0.8 → 0.3.** Under the re-fitted odds formula
 * (`ODDS_AT_PAR + ODDS_GAIN × (cap − diff) + sphere + mods`) 0.8 against 0.5 read
 * p=0.95 — `fated`. 0.3 reproduces the tuned shape exactly:
 * 0.55 + 1.25 × (0.3 − 0.5) + 0.1 = 0.40 (`uncertain`) unled, and the same
 * two-card lean (~0.22, outside the gain) reaches 0.62 (`favorable`).
 *
 * **Re-set 0.3 → 0.42 when `ODDS_AT_PAR` was calibrated 0.55 → 0.40** (same
 * ticket): 0.40 + 1.25 × (0.42 − 0.5) + 0.1 = 0.40 unled, and the ~0.22 lean
 * still reaches 0.62 — the same tuned shape.
 */
export const MEETING_TEST_CAPABILITY = 0.42;

/** Sphere factor for meeting tests — the god is acting through raw attention. */
export const MEETING_TEST_SPHERE_FACTOR = 0.1;

/**
 * Pseudo-actor id for the meeting's resolution inputs. The candidate is not a
 * graph node until `createAgentFromMeeting` runs, so resolution needs a stable
 * stand-in rather than a lookup that would fail.
 */
export const MEETING_TEST_ACTOR_ID = 'meeting_candidate';

/** Reach the meeting's tests resolve under — the god is reaching for a person. */
export const MEETING_TEST_REACH = 'heart';

// ─── THR-1815: the miss line ────────────────────────────────────
//
// Said above commit, before the roll: a missed formative test writes the
// opposite pole (`resolveWrittenPole`). `{name}` is the mortal's name — not a
// pronoun, because a candidate can be any gender; `{opposite}` is the other
// pole's sheet word (`poleWordsFor`), the same word the fate line names.

/**
 * The bond hand's stakes, shown above its play button (agent round 15: "eight
 * cards with no stated stakes"). True to `BOND_RECEPTION_BY_BAND`: the bond
 * always forms, the roll only decides how the mortal takes it.
 */
export const BOND_TEST_STAKES_LINE = 'The bond forms either way. A win binds {name} in devotion, a miss in doubt.';

/** The hand leans to a pole: a miss can write the other one. */
export const MEETING_MISS_FLIPS_LINE = 'On a miss, {name} may become {opposite} instead.';
/** The hand leans nowhere: the seeded coin picks the pole. */
export const MEETING_MISS_FLIPS_LINE_UNLEANED = 'With no lean, fate picks which way {name} goes.';
/** Fail-soft: the opposite pole's word cannot be resolved. */
export const MEETING_MISS_FLIPS_LINE_GENERIC = 'On a miss, fate may push {name} the other way.';
