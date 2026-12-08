/**
 * Encounter Experience constants (THR-321, Phase A2).
 * Foundation-only tunables consumed by later encounter UI phases.
 */

// Drift threshold for soft scene-state signaling.
export const DRIFT_THRESHOLD_SOFT = 0.3;
// Drift threshold for identity banner signaling.
export const DRIFT_THRESHOLD_BANNER = 0.6;
// Drift threshold for becoming-event signaling.
export const DRIFT_THRESHOLD_BECOMING = 0.85;

// ── Personality drift from authored choices (THR-528) ───────────────
// Authored per-choice drift magnitudes (unsigned), declared on the choice card.
// A choice nudges the actor's live axis position by this much, toward the
// authored pole. Skewed small so streaks of behavior accumulate gradually.
export const PERSONALITY_DRIFT_DELTA_SUBTLE = 0.05;
export const PERSONALITY_DRIFT_DELTA_MODERATE = 0.1;
export const PERSONALITY_DRIFT_DELTA_STRONG = 0.15;
export const PERSONALITY_DRIFT_DELTA_DEFINING = 0.2;
// Fallback magnitude when a choice declares a pole/axis but omits an explicit
// magnitude (and the default for heuristic-inferred, un-migrated choices).
export const PERSONALITY_DRIFT_DELTA_DEFAULT = PERSONALITY_DRIFT_DELTA_MODERATE;

// Passive drift decay when choices do not reinforce direction. Drift is a
// *temporary delta*; because the live position = clamp(baseline + drift), pulling
// the delta toward zero relaxes the live position back to the agent's (mutable)
// baseline — it rests at the baseline, never at neutral. (THR-528)
export const PERSONALITY_DRIFT_DECAY_PER_TICK = 0.001;
/** @deprecated Renamed to PERSONALITY_DRIFT_DECAY_PER_TICK (THR-528). Kept as an alias. */
export const DRIFT_DECAY_RATE_PER_TICK = PERSONALITY_DRIFT_DECAY_PER_TICK;

// ── Detection pressure deltas (THR-963) ─────────────────────────────
// Detection pressure is a normalised 0–1 fraction (see MAX_DETECTION_PRESSURE),
// so the delta a divine choice writes to it must be a fraction too. Until THR-963
// the delta was priced by the CHOICE_ESSENCE_COST_* constants (retired, THR-964) — a whole-unit
// resource cost on a different scale entirely — so the smallest possible write
// (1 × 0.8 sphere visibility = 0.8) already cleared both NOTICE and TURN, and any
// louder choice saturated straight to ENCOUNTER. The ladder collapsed in one step.
//
// Sized against the three thresholds below (0.5 / 0.8 / 1.0) and the sphere
// visibility multipliers the phase applies (0.8 / 1.0 / 1.2):
//   - SMALL stays under the 0.2-wide TURN→ENCOUNTER gap even at 1.2×, so a single
//     small breath can never cross more than one band from any starting pressure.
//   - FULLER reaches NOTICE on the 2nd choice, TURN on the 3rd, ENCOUNTER on the 4th
//     at neutral visibility — one band per step, which is the point of having three.
//   - DEEP is deliberately loud: one draught reaches NOTICE, two saturate.
export const DETECTION_DELTA_SMALL = 0.15;
export const DETECTION_DELTA_FULLER = 0.3;
export const DETECTION_DELTA_DEEP = 0.5;

// Detection threshold for notice-level rival pressure.
export const DETECTION_THRESHOLD_NOTICE = 0.5;
// Detection threshold for turn-level rival pressure.
export const DETECTION_THRESHOLD_TURN = 0.8;
// Detection threshold for encounter-level rival pressure.
export const DETECTION_THRESHOLD_ENCOUNTER = 1;
// Passive detection pressure decay over time.
export const DETECTION_DECAY_RATE_PER_TICK = 0.005;

// Forecast tier boundary for "doomed".
export const FORECAST_TIER_DOOMED_MAX = 0.2;
// Forecast tier boundary for "perilous".
export const FORECAST_TIER_PERILOUS_MAX = 0.4;
// Forecast tier boundary for "uncertain".
export const FORECAST_TIER_UNCERTAIN_MAX = 0.6;
// Forecast tier boundary for "favorable".
export const FORECAST_TIER_FAVORABLE_MAX = 0.8;
/**
 * THR-1985 — a move inside one tier whose new odds sit within this of the next
 * rung (in the move's direction) reads "— close to {Next}" instead of
 * "— still {Tier}". A probability distance; the player never sees it.
 */
export const FORECAST_NEAR_NEXT_TIER_MARGIN = 0.05;

/**
 * THR-2211 — a step on a pause thread that reads Fated before any card and whose
 * whole hand is dealt (no authored nudges) plays out on a short fuse instead of
 * stopping the world. Off ⇒ every step with a hand stops, as before.
 */
export const FATED_STEP_FUSE_ENABLED = true;
/**
 * THR-2211 — ticks a fused step waits on its badge before it plays out alone.
 * 8 ticks = 16 in-world hours, so the badge's "within the day" is true; a fuse
 * above 12 ticks needs `ui.badge.fated_fuse.tooltip` reworded with it.
 */
export const FATED_STEP_FUSE_TICKS = 8;
/**
 * THR-2211 — an ending the god took no part in (`godTouchedEncounter` false)
 * waits on its badge and never stops the world. Off ⇒ every pause-thread ending
 * auto-opens, as before.
 */
export const UNTOUCHED_ENDING_BADGE_ENABLED = true;

// Maximum number of visible forecast factors with hover expansion.
export const FORECAST_FACTORS_VISIBLE_HOVER_MAX = 4;

// Soft cap for primary cast tiles before editorial review.
export const CAST_TILES_PRIMARY_SOFT_CAP = 4;
// Threshold where background cast tiles collapse behind an expander.
export const CAST_TILES_BACKGROUND_COLLAPSE_THRESHOLD = 5;

// Default number of visible hand cards before expansion.
export const HAND_VISIBLE_CARDS_DEFAULT = 3;
// Default number of choice options per beat.
export const CHOICE_OPTIONS_PER_BEAT_DEFAULT = 3;
// Hard cap for choice options per beat.
export const CHOICE_OPTIONS_PER_BEAT_MAX = 6;
// Default encounter beat count.
export const BEAT_COUNT_DEFAULT = 4;
// Hard cap for encounter beat count.
export const BEAT_COUNT_MAX = 8;

// The aftermath registration animation constants (fade-in + settle) were retired
// with the prototype cluster they tuned (THR-1049 / THR-1167). Both were already
// unreferenced at THR-1049's base commit, so the spec they timed never had a live
// mount. The live "what registered" surface is the consequence-chip block in
// `EncounterVeil.tsx` (THR-971 / THR-1082), which is not animated. Recover from
// git history if the animation spec is revived.

// World-to-encounter handoff transition duration.
export const ENCOUNTER_HANDOFF_TRANSITION_MS = 400;

// Phase D2's EffectRegistration sequencing constants (THR-335) were retired with
// the prototype cluster they tuned (THR-1049) — the landing components, the
// `useEffectSequencing` lane assignment, and the styleguide demo that was their
// only mount. The live surface for "what registered" is the consequence-chip
// block in `EncounterVeil.tsx` (THR-971 / THR-1082), which is not animated and
// reads none of these. Recover from git history if the animation spec is revived.

// Outcome band cutoffs for choice resolution (THR-323, Phase B1).
// Within the success zone (roll <= p), bottom CRITICAL_SUCCESS_ZONE_FRACTION → critical_success.
export const OUTCOME_CRITICAL_SUCCESS_ZONE_FRACTION = 0.3;
// Within the failure zone (roll > p), bottom FAIL_FORWARD_ZONE_FRACTION → fail_forward.
export const OUTCOME_FAIL_FORWARD_ZONE_FRACTION = 0.2;
// Within the failure zone (roll > p), top CRITICAL_FAIL_ZONE_FRACTION → critical_fail.
export const OUTCOME_CRITICAL_FAIL_ZONE_FRACTION = 0.15;

/**
 * 2026-12-06 — a failed final step loses the encounter.
 *
 * A step marked `continue_weakened` let the mortal push on after a failure, and
 * the encounter then always ended "won, at a price", even when every step had
 * failed. Christian: "just failing with no consequence is boring". With this on,
 * a failure on the last step ends the encounter as lost; a failure on an earlier
 * step followed by a final step that holds is still a win at a price. Off
 * restores the old rule everywhere it is read (the lifecycle and the forecast).
 */
export const FINAL_STEP_FAILURE_LOSES = true;

/**
 * A scene a planted sequel spawns binds its template's own cast before it opens
 * (`bindSequelCast`), as a drawn scene does. `false` restores the old opening:
 * only the cast the seed inherited, which for most sequels was nobody.
 */
export const BIND_SEQUEL_CAST = true;

/** A sequel that would restage a story a watched mortal already told is told out of sight instead. */
export const SEQUEL_TOLD_ONCE = true;
