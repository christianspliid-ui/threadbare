/**
 * Nudge Model constants — THR-773 (WS0 engine substrate).
 *
 * Every magic number the nudge model, the broken-mortal state, and the god's
 * restore action depend on lives here (NFP #1). Changing the feel of any of it
 * is changing a number in this file, never rewriting logic.
 *
 * Plan: `Docs/plans/2026-07-26-nudge-model-ws0-engine-substrate.md`
 * Program: `Docs/plans/2026-07-26-nudge-model-encounter-system.md` (THR-772 epic)
 *
 * Revert path: the whole feature is absent-safe. `BROKEN_GATE_ENABLED = false`
 * kills the broken gate; setting the three erosion multipliers to 1 / 1 / 0
 * restores the flat pre-WS0 erosion; a step with no `nudges[]` never enters the
 * nudge path at all. Full rollback is constants-only.
 */

import type { NudgeRider, StepOutcome } from '../types/unifiedAction';
import type { QuintessenceThresholdState } from '../types/resolution';

// ─── Broken mortal state ─────────────────────────────────────────────

/**
 * Master switch for the broken-state *consequences* — candidacy exclusion and
 * the homeward drift pull. **Ships false.**
 *
 * The gate must never go live before the road out of it exists: flipping this
 * to `true` is a WS5 Done-when, gated on the rebuild encounters being authored.
 * Failure is plot, not punishment — a mortal locked out of all candidacy with
 * nothing to draw is stun-locked, not broken.
 *
 * Erosion scaling, the `brokenSince` bookkeeping, and every trace stay live
 * regardless, so telemetry accrues before the gate ever opens.
 */
export const BROKEN_GATE_ENABLED = false;

/** Threshold state at which a mortal enters the broken state. */
export const BROKEN_ENTER_STATE: QuintessenceThresholdState = 'critical';

/**
 * Threshold state a broken mortal must climb *past* before re-entering the
 * story. Deliberately above `BROKEN_ENTER_STATE` — the gap is the hysteresis
 * that stops an agent flickering in and out of the state tick by tick.
 */
export const BROKEN_EXIT_STATE: QuintessenceThresholdState = 'strained';

/**
 * Threshold states ordered worst → best. Used to compare a live state against
 * the enter/exit constants without hard-coding either comparison.
 */
export const QUINTESSENCE_STATE_ORDER: readonly QuintessenceThresholdState[] = [
  'broken',
  'critical',
  'weakened',
  'strained',
  'healthy',
];

// ─── Erosion scaling ─────────────────────────────────────────────────
//
// erosion = QUINTESSENCE_ENCOUNTER_FAILURE_EROSION
//           × bandMult × attendedMult × (1 + difficulty × DIFFICULTY_EROSION_SCALE)
//
// The base is the existing `QUINTESSENCE_ENCOUNTER_FAILURE_EROSION` (0.03,
// `src/types/quintessence.ts`) — unchanged. These multipliers scale it.

/** Multiplier applied to a catastrophic (critical_failure) outcome. */
export const EROSION_BAND_MULT_CRITFAIL = 5;

/** Multiplier applied when the failing encounter was *attended* (story_beat). */
export const EROSION_ATTENDED_MULT = 2;

/** +100% erosion at difficulty 1.0. */
export const DIFFICULTY_EROSION_SCALE = 1.0;

/**
 * Erosion clamps the *resulting ratio* at this floor — erosion alone can never
 * reach zero. Death stays owned by the existing zero-state paths.
 */
export const QUINTESSENCE_RATIO_FLOOR = 0.02;

/**
 * Erosion multiplier per step outcome. Only failing outcomes erode at all, so
 * the success side is 0 (never reached — the call site gates on failure — but
 * stated rather than left implicit).
 */
export const EROSION_BAND_MULT: Readonly<Record<StepOutcome, number>> = {
  critical_success: 0,
  success: 0,
  success_at_cost: 0,
  near_miss: 1,
  failure: 1,
  critical_failure: EROSION_BAND_MULT_CRITFAIL,
};

/** Per rebuild-encounter success restore (band-scaled by WS5 content). */
export const REBUILD_RESTORE_BASE = 0.06;

// ─── Broken drift (movement pull) ────────────────────────────────────
//
// A broken mortal stops ranging. The pull is a scoring bonus, never a movement
// override: it makes near, tended places outscore far and wild ones, and the
// agent's own scorer still decides. Same additive channel as the Draw Together
// convergence pull (`DRAW_TOGETHER_PULL_WEIGHT`), and comparable in magnitude.

/**
 * Weight of the stay-close pull, applied as `weight / (1 + hexDistance)`. At
 * distance 0 it is the full weight; it decays away with every hex of travel.
 */
export const BROKEN_DRIFT_PULL_WEIGHT = 2.0;

/**
 * Flat bonus for a candidate at a settlement — a tended place with people in it
 * is where someone worn to nothing goes.
 */
export const BROKEN_DRIFT_SETTLEMENT_BONUS = 1.0;

/** Location subtypes that count as "safe" for the drift pull. */
export const BROKEN_DRIFT_SAFE_SUBTYPES: ReadonlySet<string> = new Set([
  'hamlet',
  'town',
  'city',
  'capital',
]);

// ─── Nudge riders ────────────────────────────────────────────────────

/**
 * Strongest-single-rider order, strongest first. When a player commits several
 * nudges carrying riders, exactly one applies — the earliest in this list.
 * Riders never stack, and they never touch the d100.
 */
export const NUDGE_RIDER_PRIORITY: readonly NudgeRider[] = [
  // The floor leads since 2026-12-26: it covers everything `no_crit_fail` does, so a
  // hand holding both keeps the stronger promise.
  'floor_at_cost',
  'no_crit_fail',
  // The Gambit sits last on purpose (THR-885). It is the only rider that can
  // worsen an outcome, so when a player has also committed a protective card the
  // protection wins — a hand cannot accidentally cancel its own safety net.
  'all_or_nothing',
];

// ─── Sphere signature discount ───────────────────────────────────────

/**
 * The Signature (THR-885) — essence knocked off a card whose sphere matches one
 * the ascendant is aligned to. A discount, not a gate: full sphere *gating*
 * stays parked with THR-870.
 */
export const SPHERE_DISCOUNT = 1;

/**
 * Floor the discount can never push a card below. Free is an authored decision
 * (`essenceCost: 0` on a trait card), never something a discount arrives at —
 * otherwise a sphere-matched card silently becomes a different kind of card.
 */
export const SPHERE_DISCOUNT_MIN_COST = 1;

/**
 * THR-2201 — make the purse bite. Multiplies an authored **encounter-step** card's
 * essence cost before the sphere discount (`effectiveNudgeCost`'s `costScale`).
 *
 * Meeting cards are exempt: Meet The First prices against `meetingNudgeCostCap`
 * and its callers pass no scale (default 1). Authored-free cards stay free —
 * the scale multiplies zero. Tuned against the scarcity predicate P1–P4
 * (`npm run census:essence-scarcity`); range 1–4.
 *
 * **3 (THR-2216, decided on THR-2215).** Paired with a 35 pool cap and 0.5 base
 * and seat income (`influence-content.ts`). The lane chose 0.6 income; on the
 * 2026-11-14 main, 0.6 failed P1 on seeds 42 and 99 (54%, 53%), so the build took
 * 0.5, the lane's next measured row. Five seeds (42, 99, 7, 13, 2026) pass P1–P3:
 * the full hand is affordable on 9–43% of attended steps, some card on 95–100%.
 * The earlier 2026-11-13 settings that failed are on THR-2201.
 * Plan: Docs/plans/2026-11-13-thr-2201-make-the-purse-bite.md
 */
export const NUDGE_ESSENCE_COST_SCALE = 3;

// ─── The Repertoire (THR-887) ────────────────────────────────────────

/**
 * Essence knocked off a card signed by the ascendant's **secondary** sphere.
 *
 * Distinct from {@link SPHERE_DISCOUNT} by *layer*, not by arithmetic — both are
 * 1, and that is a coincidence worth keeping visible rather than collapsing.
 * `SPHERE_DISCOUNT` is THR-885's per-encounter price cut, applied by
 * `effectiveNudgeCost` to a card in an authored step hand. This one is the
 * repertoire layer: it prices a *library* card the god holds because their
 * secondary sphere signs its type. Tuning one should not silently move the other.
 *
 * Primary-sphere cards are full strength (no discount, no surcharge) — the
 * primary's reward is *access*, per plan Decision 7.1.
 */
export const SECONDARY_SPHERE_DISCOUNT = 1;

/**
 * Essence one **elder grant** must pay into a Foundation sphere (chaos, order,
 * light, darkness) to *find* it, opening that sphere's signed cards. THR-1753.
 * Read per grant by `recordFoundationFinds`, never off lifetime earnings:
 * ordinary income pays every sphere a floor, and that is not a find.
 *
 * Foundation magic is elder magic, found in ruins and never bought at
 * Remembrance (rulebook §5), so a found sphere opens at the *secondary* tier
 * (`discounted`): held, but the god has not made it their own.
 *
 * One, because the smallest elder grant the engine makes is 1.25 in a sphere
 * (`ELDER_SITE_ESSENCE_REWARD` 5 spread across four Foundation spheres, or
 * the catastrophic quarter into one). Any ruin the god draws essence from opens
 * what it touched. Raising this past 1.25 makes the smallest finds find nothing.
 */
export const FOUNDATION_DISCOVERY_ESSENCE_THRESHOLD = 1;

/**
 * Forecast penalty carried by an echo card returned from a **somber** age
 * (plan Decision 7.4). The scarred card is cheaper — a dead god's favorite
 * trick, come back wrong — and pays for it here.
 *
 * In pip terms this is one red down-triangle. Stored as a raw forecast delta;
 * the pip tiering is display-only (recorded on THR-885).
 */
export const ECHO_CARD_SCAR_PENALTY = 5;

/** Essence knocked off a scarred echo card. Pairs with {@link ECHO_CARD_SCAR_PENALTY}. */
export const ECHO_CARD_SCAR_DISCOUNT = 1;

// ─── Motive classification ───────────────────────────────────────────

/** Receipt share that claims the motive as `choice` or `mission`. */
export const MOTIVE_DOMINANT_SHARE = 0.5;

// ─── Difficulty display ──────────────────────────────────────────────

/**
 * Step difficulty → display word. Words only — the mortal-facing surface never
 * shows the number (ruling 6).
 */
export const DIFFICULTY_WORD_BANDS: readonly { readonly min: number; readonly word: string }[] = [
  { min: 0.60, word: 'severe' },
  { min: 0.45, word: 'steep' },
  { min: 0.30, word: 'fair' },
  { min: 0, word: 'gentle' },
];

// ─── Climax fit (THR-2204 / THR-2226) ────────────────────────────────

/**
 * The bare (no-card, no-lean) chance the run's climaxes are fitted to — the Ordeal
 * (THR-2226) and each Apotheosis step (THR-2227). "Uncertain": the climax is always
 * in doubt, so the god's hand always matters. @range 0.40–0.59 (the uncertain tier)
 */
export const CLIMAX_BARE_FORECAST = 0.45;

/** Bisection steps `fitDifficultyToForecast` takes over difficulty in [0, 1]. */
export const FIT_ITERATIONS = 12;

// ─── The Apotheosis hand (THR-2227, plan THR-2204 slice 2) ───────────

/** Repertoire cards dealt on top of the authored seven on the deciding step (7 + 1 = `NUDGE_HAND_MAX`). */
export const APOTHEOSIS_DEAL_COUNT = 1;
/** The First's paid chapters per earned card on the deciding step. @range 1–6 */
export const APOTHEOSIS_PAID_CHAPTERS_PER_SLOT = 3;
/** Cap on earned cards. With the deal, the hand tops out at 7 + 1 + 2 = 10. */
export const APOTHEOSIS_EARNED_SLOTS_MAX = 2;
/** The deciding step's exception to `DEAL_HAND_MAX` (8): the only hand that can exceed it. */
export const APOTHEOSIS_HAND_MAX = 10;
/** The deciding step's exception to `DEAL_HAND_MAX_TOTAL_DELTA` (0.70). */
export const APOTHEOSIS_HAND_MAX_TOTAL_DELTA = 0.9;
/**
 * The premonition's lead: it fires once the Apotheosis offer is this many ticks
 * away or closer (the eligibility hold, `ASPECT_ELIGIBILITY_TICKS`, is 60), so a
 * god sees it when the hold starts and can save essence. @range 1–120
 */
export const APOTHEOSIS_PREMONITION_LEAD_TICKS = 60;

// ─── Rekindle the Thread ─────────────────────────────────────────────

/** Essence price of `divine.rekindle_thread` — expensive by design. */
export const REKINDLE_ESSENCE_COST = 6;

/**
 * Ratio the target is restored to. Lands the mortal `steady`-adjacent, above
 * the `BROKEN_EXIT_STATE` hysteresis, so the restore actually clears the state.
 */
export const REKINDLE_RESTORE_TO_RATIO = 0.6;

// ─── Agent-decided branches (THR-894) ────────────────────────────────
//
// A `decidedBy` fork asks the mortal a question about themselves. The answer is
// their live axis position (baseline + drift) plus whatever the god argued for
// with the cards committed on the deciding step. These four numbers are the
// whole feel of that: how loud one card is, how close to the middle counts as
// "undecided", which way an undecided mortal falls, and how much taking the
// fork moves them. Changing the feel is changing a number here (NFP #1).

/**
 * Pull of a `poleLean` card that names no explicit `weight`.
 *
 * Sized to the ±1 axis scale so a *single* leaning card can carry a mortal who
 * sits near neutral, but not one who is already committed the other way. A god
 * who wants to turn a convinced mortal must argue harder — more cards, or a
 * heavier one.
 */
export const POLE_LEAN_DEFAULT_WEIGHT = 0.35;

/**
 * Half-width of the "undecided" band around zero net lean.
 *
 * Inside it the mortal genuinely has no answer and the fork resolves by a seeded
 * coin. Deliberately small: a mortal with any real conviction, or a god with one
 * committed card, should land on a pole rather than a shrug.
 */
export const BRANCH_DECISION_NEUTRAL_EPSILON = 0.05;

/**
 * Coin threshold for an undecided fork. `rng() < this` ⇒ `'positive'`.
 *
 * A true coin at 0.5: neither pole is the safe default, because a silent
 * tiebreak toward one of them would quietly bias every neutral mortal in the
 * world the same way — the failure the meeting's `'none'` lean was written to
 * avoid.
 */
export const BRANCH_DECISION_COIN_THRESHOLD = 0.5;

/**
 * Signed drift the decided pole writes onto the mortal's axis.
 *
 * This is the loop that makes repeated choices become character: below the
 * `soft` drift threshold on its own, so one fork is a lean and not a rebrand,
 * but three in the same direction register as who this person is becoming.
 */
export const BRANCH_DECISION_DRIFT_MAGNITUDE = 0.08;

// ─── N-route decided forks (THR-898) ─────────────────────────────────
//
// A route fork asks a different question than a pole fork. A pole fork asks
// "which way do you lean?"; a route fork asks "which of these is *your* way in?"
// — bribe, intimidate, or persuade the same wainwright. The dominant term is
// therefore competence, not conviction: a mortal takes the course they are good
// at. The three weights below are that priority made tunable (NFP #1), and they
// are deliberately on comparable scales — capability is a 0–1 sigmoid, an axis
// position is ±1, and a card lean is ~±POLE_LEAN_DEFAULT_WEIGHT each.

/**
 * Weight on the mortal's capability in the route's reach.
 *
 * The largest of the three: what makes a course *theirs* is being able to walk
 * it. A thief bribes because bribery works when they do it, not because bribery
 * expresses a value they hold.
 */
export const ROUTE_DECISION_CAPABILITY_WEIGHT = 1;

/**
 * Weight on the mortal's standing on a route's declared axis, signed toward the
 * route's pole. Zero contribution for a route that declares no axis.
 *
 * Half of capability: character colors which course a mortal reaches for, but
 * does not override being good at one and hopeless at another.
 */
export const ROUTE_DECISION_AXIS_WEIGHT = 0.5;

/**
 * Weight on the cards the god committed — both those naming the route directly
 * and those arguing on the route's axis.
 *
 * Sized so that a single committed card is a real argument on a fork where two
 * routes sit close, and not enough to send a mortal down a course they have no
 * capability for. The god leans; the mortal still chooses.
 */
export const ROUTE_DECISION_CARD_WEIGHT = 1;

/**
 * How close two route scores must be to count as tied.
 *
 * Inside this band the mortal genuinely has no preference and a seeded draw
 * settles it, mirroring `BRANCH_DECISION_NEUTRAL_EPSILON` in pole mode. Small,
 * for the same reason: any real difference should decide the fork itself.
 */
export const ROUTE_DECISION_TIE_EPSILON = 0.02;

/**
 * Most routes one fork may declare.
 *
 * Not a technical limit — a cap on authoring. Past a handful of courses the
 * scoring stops being legible to a reader of the encounter, and the variants
 * stop being distinguishable in play. Validation fails a branch that exceeds it
 * rather than shipping a fork nobody can reason about.
 */
export const MAX_BRANCH_ROUTES = 6;

// ─── The Apotheosis (THR-1086) ───────────────────────────────────────
//
// `encounter.apotheosis.ascension` ran both its steps at `difficulty: 0` for as
// long as the player picked the ending: the file's own comment said "the choice
// is the point, not a roll". Once the mortal makes that choice (THR-894 pole
// mode), the roll is free to carry what the button was carrying — and what it
// carries is the branch the original director verdict named and the first
// implementation could not afford: whether the frame *holds*.
//
// Three numbers, one per question the encounter actually asks. They read as
// three different difficulty words (`fair`, `steep`, `gentle`) on the surface,
// which is the whole point of separating them — see `DIFFICULTY_WORD_BANDS`.
//
// `NUDGE_OFF_REACH_MAX_DIFFICULTY` (0.45) does not bind here. It governs
// `OPEN_DRAW_ATTENTION_TIER` content — ambient encounters a mortal draws by
// standing somewhere. This is a `story_beat` seeded onto one hand-picked mortal
// who has held tier-4 devotion for `ASPECT_ELIGIBILITY_TICKS`, so the audience is
// author-chosen and a `steep` step is authorable against it.

/**
 * Step 0 — can the god hold the doorway open long enough for the mortal to answer.
 *
 * `fair`. The god is not fighting anything here; it is keeping a thin place thin
 * while a worn soul finds its own answer. A stumble costs the clean ending
 * (`computeFinalActionOutcome` folds any failed step into `success_at_cost`) and
 * never the decision itself — the pole is recorded before the action resolves.
 */
export const APOTHEOSIS_THRESHOLD_DIFFICULTY = 0.35;

/**
 * Martyr variant — does the mortal frame hold what is poured into it.
 *
 * `steep`, and the highest of the three on purpose: this is the encounter's real
 * risk, and the one the pre-conversion template had no way to express. A failure
 * here is the **unmade** ending — the aspect is not granted, because the grant
 * rides `successMetadata` on this step and a failed step fires `failureMetadata`.
 */
export const APOTHEOSIS_VESSEL_DIFFICULTY = 0.50;

/**
 * Survivor variant — does the doorway close gently, or is the withdrawal felt.
 *
 * `gentle`. Letting go is the easier act, and the band still decides whether the
 * mortal is left whole or left aching — a low difficulty is not a free pass.
 */
export const APOTHEOSIS_WITHDRAWAL_DIFFICULTY = 0.25;

// ─── Per-type card mechanic magnitudes (THR-1179) ────────────────────

/**
 * Authoring magnitudes for the card types whose mechanics ship under THR-1179.
 *
 * **Why these live here rather than inline on each authored card.** A card type
 * is a *vocabulary word* — every Heavy Hand costs the same order of attention,
 * or the word stops meaning anything to the player who learned it once. Naming
 * the magnitude once makes the type tunable as a type (NFP #1); leaving it
 * inline on each authored option makes "what does a Heavy Hand cost" a question
 * you answer by grepping content.
 *
 * They are the numbers an authored `StepNudge` of that type is written against:
 * a Heavy Hand's `costs.detectionDelta`, an Omen's `grants[].intensity`. An
 * author may deviate for a specific scene — these are the type's centre of mass,
 * not a clamp — but a card that deviates far enough to change the decision the
 * keyword promises is a different type wearing the wrong word.
 *
 * The liveness of each mechanic — that a card carrying these actually reaches
 * its host system and changes the world — is pinned per type by
 * `src/engine/encounters/__tests__/nudgeTypeMechanics.test.ts`.
 */

/**
 * Detection pressure a Heavy Hand play adds in the actor's region.
 *
 * Sized against The Veil, which *lowers* pressure: the pair is meant to net off
 * when a player commits both, so a god who wants the large boost and none of the
 * attention can buy its way back to neutral for two cards instead of one.
 */
export const HEAVY_HAND_DETECTION_DELTA = 0.25;
/** The one loud card that is louder (the Witness hunger's Illuminate), and the quieter attunement Veil. */
export const LOUDEST_CARD_DETECTION_DELTA = 0.35;
/** What a Veil play takes off the region's notice: a Heavy Hand's worth, so the pair nets off. */
export const VEIL_DETECTION_DELTA = -HEAVY_HAND_DETECTION_DELTA;
export const DEEPEST_VEIL_DETECTION_DELTA = -LOUDEST_CARD_DETECTION_DELTA;
/**
 * What a "wears on them" card takes: half of what a lost story wears away
 * (`LOSS_WEAR_PER_LOSS` 0.2, `lossWear.ts`; a test holds the two together). It lands before
 * the story's ending roll, so it is a bet on this story: lost, the ending is likelier; won,
 * the win lifts half and the rest eases before her next story. A quintessence shift of 0.04 was back in 20 ticks
 * and a win restored more than it took, so the card was free.
 * @range 0.05–0.2
 */
export const WEAR_CARD_WEAR = 0.1;
/** A planted rival strike drops the region's notice back to "noticed" (`DETECTION_THRESHOLD_NOTICE`). */
export const STRIKE_SPENDS_NOTICE = true;

/**
 * 2026-12-31 — a card pays its side price and gives its grant on the step it is played
 * on. Before, only a hand played on a story's last step paid out: a Doom, loud, wear,
 * debt, keepsake or healing card on an earlier step moved the odds and nothing else.
 */
export const CARDS_PAY_ON_THEIR_STEP = true;

/**
 * Forecast shift a Heavy Hand contributes — the "large boost" half of the trade.
 *
 * Deliberately above the ordinary Boost band (~0.06–0.08 across shipped cards):
 * the card's whole decision is *power now, attention later*, and a boost that
 * does not visibly outclass a Boost makes the detection cost pure downside.
 */
export const HEAVY_HAND_FORECAST_DELTA = 0.18;

/**
 * Severity of the mark a Long Game plants.
 *
 * Mid-band on purpose: the card buys a *future*, not a wound. A severity high
 * enough to drive immediate consequences would make it a Bargain, which is the
 * type that already exists for paying now.
 */
export const LONG_GAME_MARK_SEVERITY = 0.4;

/**
 * Intensity of the omen an Omen card emits (0–1).
 *
 * This is the term `deriveEmittedOmenEncounterBias` scales the draw bias by, so
 * it is the card's whole strength. Held below 1 so a single card bends the story
 * without pinning it — "steer the story, not the roll" is the decision the
 * keyword promises, and a maximal omen would read as authorship.
 */
export const OMEN_CARD_INTENSITY = 0.6;

/**
 * Ticks an Omen card's bias stains its scope before decaying out.
 *
 * Twice the 12-tick day, so the omen outlives the encounter that bought it and
 * is gone within a run's memory — long enough that the player sees the story
 * bend, short enough that an early omen is not still steering draws at the end.
 */
export const OMEN_CARD_DURATION_TICKS = 24;

/**
 * Forecast shift a Stumble contributes.
 *
 * Sized *at* the ordinary Boost band rather than above it. The Stumble's appeal
 * is not that it is stronger — it is that the same tilt arrives as the
 * opposition faltering, which is a different thing to have done and leaves a
 * different person standing afterwards. Pricing it above Boost would turn a
 * flavour-and-consequence choice into an arithmetic one.
 */
export const STUMBLE_FORECAST_DELTA = 0.08;

/**
 * Intensity of the condition a Stumble may leave on the cast member it weakens.
 *
 * Low: the card buys one bad moment for them, not an injury. A Stumble that
 * meaningfully disabled the opposition would be doing the mortal's work for
 * them, which is the god-as-protagonist failure the whole nudge model exists to
 * avoid (non-negotiable #1).
 */
export const STUMBLE_CONDITION_INTENSITY = 0.25;

/**
 * Ticks the Stumble's cast-side condition lasts.
 *
 * One 12-tick day — long enough that the scene's opposition is still nursing it
 * if the encounter runs on, short enough that it never becomes a permanent
 * handicap the player bought once.
 */
export const STUMBLE_CONDITION_DURATION_TICKS = 12;

/**
 * Forecast shift an Undertow contributes — the "strong boost" half of the trade.
 *
 * Between Boost and Heavy Hand. The Undertow's price is not paid in essence or
 * attention but in *who the mortal becomes*, and that price is only legible if
 * the boost is plainly worth considering; set at Boost strength the card reads
 * as strictly worse than Boost, and nobody ever meets the trade.
 */
export const UNDERTOW_FORECAST_DELTA = 0.13;

/**
 * Signed drift magnitude one Undertow play applies on its declared axis.
 *
 * Deliberately smaller than `BRANCH_DECISION_DRIFT_MAGNITUDE`: a decision the
 * mortal *made* should say more about them than a nudge the god slipped under
 * it. The card still changes who they are — repeatedly played, it changes them
 * decisively — but a single play never outweighs a single choice.
 */
export const UNDERTOW_DRIFT_MAGNITUDE = 0.06;

// ─── Sphere attunement (THR-1180) ────────────────────────────────────

/**
 * Lifetime essence-earned-in-a-sphere marks at which attunement members unlock.
 *
 * **First-cut, iterated on the wiki page** exactly as `SPHERE_SIGNATURES` is —
 * which is why it is one ascending table read by every attunement member rather
 * than a threshold typed per card. A member names the mark it wants; nobody
 * hand-picks a number this table does not contain.
 *
 * Earned, not held: spending essence never un-earns it, so the marks measure how
 * much a god has *worked through* a sphere, not how much they are sitting on. A
 * hoarder and a spender who both drew 20 out of `chaos` are equally attuned to
 * it, which is the reading the design wants — attunement is practice.
 *
 * Ascending order is assumed by {@link attunementThresholdsCrossed} and pinned
 * by test; an unsorted table would report a crossing twice.
 */
export const SPHERE_ATTUNEMENT_THRESHOLDS: readonly number[] = [20, 60];

// ─── Dealing (THR-1247) ──────────────────────────────────────────────

/**
 * Cards dealt when a step declares `deal` without naming a count.
 *
 * Four, because that is `NUDGE_HAND_MIN` — a step that says only "fill this
 * hand" gets a hand that is legal on its own, before any authored special is
 * counted. An author who wants a fuller hand says so.
 */
export const DEAL_DEFAULT_COUNT = 4;

/**
 * Sphere-identity terms in the dealer's score.
 *
 * The god's own spheres outrank the common pool, and the primary outranks the
 * secondary, so a hand dealt to a darkness/order god *reads* as that god's hand
 * rather than as a neutral draw. The gap between the three is deliberately one
 * step each: the tag and provenance terms below must be able to overturn a
 * sphere preference, or context and progression would never be felt.
 */
export const DEAL_SPHERE_PRIMARY_WEIGHT = 3;
export const DEAL_SPHERE_SECONDARY_WEIGHT = 2;
export const DEAL_SPHERE_COMMON_WEIGHT = 1;

/**
 * Weight per `deal.tags` entry a member's `contextTags` matches.
 *
 * Sits between the secondary-sphere and primary-sphere weights on purpose: one
 * tag match lifts an off-sphere card past an on-sphere one that has nothing to
 * do with the step, which is the behavior that makes a dealt hand feel authored.
 */
export const DEAL_TAG_MATCH_WEIGHT = 2;

/**
 * Bonus for a member earned through play — attunement, a milestone, a hunger
 * unique, or an echo carried from a previous run.
 *
 * Progression has to be *felt*, and the only place a player can feel it is the
 * hand. Without this term a newly unlocked attunement card would rank exactly
 * alongside the core sibling it was meant to deepen, and the unlock would
 * announce itself once and then never be seen again.
 */
export const DEAL_PROVENANCE_BONUS = 1;

/**
 * The stakes lean (THR-2212, plan `2026-11-13-thr-2203-stop-only-for-real-decisions.md`
 * slice B): the dealt hand reads how hard the step is.
 *
 * Before this, sphere and tag terms alone decided the fill, so one hand was
 * dealt on 67% of all dealing steps for a new god (census, 24 gods). The step's
 * authored `difficulty` already says what kind of moment it is; the dealer now
 * hears it. Applied only to **sphereless** members (the core cards and hunger
 * uniques) whose type the band favours, and worth one tag match, so a step's
 * own tags still outrank it on a tie.
 *
 * - easy (below {@link DEAL_STAKES_EASY_BELOW}): the protective riders, Buy The
 *   Floor (insurance) and Reprieve (mercy) — the odds are already good,
 *   so the question is what a bad roll costs;
 * - middle: True to Form (trait_card);
 * - hard (from {@link DEAL_STAKES_HARD_FROM}): the cards that move the odds,
 *   Fair Wind (boost) and True to Form.
 *
 * Census arm D on `proto/thr-2203-deal-census`: modal hand share 0.67 → 0.27,
 * mean distinct hands 8.1 → 25.1. Pinned by `dealCensus.thr2212.test.ts`.
 * If boost vanishes from early play, lower the weight to 1 (below one tag match).
 */
export const DEAL_STAKES_WEIGHT = 2;
/** Below this step difficulty the guard cards are favoured. */
export const DEAL_STAKES_EASY_BELOW = 0.25;
/** From this step difficulty the odds cards are favoured. */
export const DEAL_STAKES_HARD_FROM = 0.5;
/** Which core card types each difficulty band favours (exactly census arm D). */
export const DEAL_STAKES_TYPES: Readonly<Record<'easy' | 'middle' | 'hard', readonly string[]>> = {
  easy: ['insurance', 'mercy'],
  middle: ['trait_card'],
  hard: ['boost', 'trait_card'],
};

/**
 * The sphere-spread pass guarantees only the **primary** signature (THR-2212).
 *
 * The spread pass fills until `DEAL_SPHERE_COVERAGE_MIN` spheres are present; a
 * two-sphere god never reaches four, so with this off the pass took every
 * signature card whatever the step was about and left one slot for context.
 * On, it takes the primary sphere's best card and lets score order — sphere,
 * tags, stakes — decide the rest.
 */
export const DEAL_SPREAD_PRIMARY_ONLY = true;

/**
 * The hand bounds the **dealer** works to, mirrored from the authoring
 * guardrails in `content-eval/nudgeAuthoringConstants.ts`.
 *
 * ─── Why these are copies and not imports ───────────────────────────
 * That file is authoring-time only and says so in its header: *"Nothing under
 * `src/components/**`, `src/engine/**` (outside tests), or the tick loop may
 * import this module"*, so authoring policy stays out of the client bundle. The
 * dealer runs at hand-assembly time in the engine, so it may not read them —
 * and the plan's instruction that the dealer "enforces them on the composed
 * hand" has to be honoured on this side of that boundary.
 *
 * So they are restated here, at runtime, and **pinned equal to the authoring
 * originals by test** (`dealHand.test.ts` § *bounds agree with the authoring
 * guardrails*), which is the same anti-drift device `SPHERE_ATTUNEMENT_THRESHOLDS`
 * and `unauthoredCardCount()` use: a copy nobody can silently change, rather
 * than an import edge that would undo the split. A test may read both files;
 * the bundle reads only this one.
 *
 * The distinction the boundary is protecting survives intact. The authoring
 * numbers stay **warn-level guidance to a human writing an encounter** — a hand
 * of nine is a lint warning, never a truncation. These are the **dealer's own
 * budget** for how many cards it may add to a hand somebody else authored, which
 * is a different question with the same answer.
 */
/**
 * Most moment cards (library members with a `reach`) a step's hand gains, on top of
 * the cards its `deal` asks for: the god's own repertoire keeps every slot it had,
 * and the kind of moment adds its own beside them, room in the hand allowing.
 * 0 deals none. @range 0–2
 */
export const DEAL_MOMENT_CARDS_MAX = 2;

/**
 * A dealt hand holds one card for each job (`cardJob` in `engine/encounters/cardJob.ts`):
 * one that only moves the odds, one floor, one that spares the worst, and so on. The
 * cards a scene authored hold their jobs first. Christian, 2026-12-18: a scene's
 * choices "all need to be distinct"; before this 78% of dealt hands held two cards
 * doing one job (`npm run census:hands`), most often two or three plain odds pushes
 * at one price. `false` restores the old fill.
 */
export const DEAL_ONE_CARD_PER_JOB: boolean = true;

/**
 * The most cards a scene hand holds once the dealer has filled it: what the scene
 * authored plus the fill. Christian, 2026-12-18: "a tighter 4-5 choices"; this is
 * "the core decision in the loop". The dealer adds nothing past it; a step that names
 * its own `handMax` (The Apotheosis's deciding step) keeps that. `DEAL_HAND_MAX`
 * below stays the authoring bound it is pinned to. @range 4–8
 */
export const SCENE_HAND_MAX: number = 5;

/**
 * 2026-12-31 — every dealt story hand holds one card that trades something for its plus
 * (`TRADE_JOBS`). Measured before: the five trade cards were dealt once in about 710
 * slots, so "pick the biggest plus" was the whole decision. Off: hands as before.
 */
export const HAND_ALWAYS_HOLDS_A_TRADE = true;
/** The jobs that pay for their plus with something other than essence. */
/**
 * A favor owed (`debt`) is not here yet: nothing brings the favor back as a scene, so it
 * has no price a player meets. Put it back when a favor called in is a scene.
 */
export const TRADE_JOBS: readonly string[] = ['wear', 'loud', 'doom', 'swing'];
/**
 * The trades any god is offered when its own deck holds none that fits: the four plain
 * signature trades. Never a hunger's own card or an attunement card. Which one a step
 * gets is fixed by the step (no dice), so the same scene always offers the same trade.
 */
export const TRADE_LIBRARY_FILL: readonly string[] = [
  'card.undertow.signature.darkness',
  'card.heavy_hand.signature.force',
  'card.bargain.signature.entropy',
  'card.gambit.signature.chaos',
];

/**
 * A scene's own cards obey "one card per job" too, for the plainest job: of the
 * cards a step wrote itself that only raise the odds, the hand keeps one (the god's
 * own sphere first) and the dealer fills the freed places from the deck, one job
 * each. Before this, 43 of the 49 steps that write their whole hand repeated a job
 * and 16 were five odds cards and nothing else (Ward the Camp, Sharpen Blades);
 * Christian, 2026-12-18: the choices "all need to be distinct". Only the `odds` job
 * is thinned: cards that lean a choice or carry a rider are different decisions even
 * when they share a mark. `false` restores every authored card.
 */
export const AUTHORED_ONE_ODDS_CARD: boolean = true;

export const DEAL_HAND_MIN = 4;
export const DEAL_HAND_MAX = 8;
export const DEAL_HAND_MAX_TOTAL_DELTA = 0.7;
export const DEAL_SPHERE_COVERAGE_MIN = 4;
export const DEAL_COMMON_OPTIONS_MIN = 1;

/**
 * The failure textures a profiled member's band fragments must reach into,
 * mirrored from `FAILURE_BAND_OUTCOMES` for the same boundary reason as the
 * bounds above and pinned equal by the same test.
 *
 * `near_miss` counts as a failure texture even though `isStepSuccess()` treats
 * it as advancing: the step got through, the god's hand did not land clean, and
 * the prose owes that.
 */
export const DEAL_FAILURE_BAND_OUTCOMES: readonly StepOutcome[] = [
  'near_miss',
  'failure',
  'critical_failure',
];

// ─── Card band lines on the step record (THR-2187) ──────────────────

/**
 * THR-2187 — kill switch for the card band lines frozen on each resolved step.
 * `false` restores the pre-THR-2187 output: no step record carries `cardLines`.
 */
export const CARD_LINES_ENABLED = true;

/**
 * THR-2187 — at most this many played cards add their band line to a resolved
 * step, in the order the hand was committed. The rest are still counted by the
 * cause clause ("your cards were behind it").
 */
export const MAX_CARD_LINES_PER_STEP = 2;

/**
 * The sentence a resolved step carries when the played cards changed how it
 * landed (`cardSwingFor`): the same roll, asked again without the cards, went
 * the other way. It leads the step's card lines, above the cap.
 */
export const CARD_SWING_LINES: Record<'turned' | 'cost', string> = {
  turned: 'Your cards turned this. Without them it was lost.',
  cost: 'Your cards cost this. Without them it would have held.',
};

/**
 * The sentence the next step opens on when the god played cards into a choice
 * the mortal made themselves (`EncounterChoiceMemory.cardSway`).
 */
export const CARD_SWAY_LINES: Record<'swayed' | 'tipped' | 'unmoved' | 'agreed' | 'resisted', string> = {
  swayed: 'Your cards swayed {name}, who would have gone another way alone.',
  tipped: '{name} was undecided, and your cards tipped the choice.',
  unmoved: '{name} chose by nature. Your cards did not change the choice.',
  agreed: '{name} went the way you leaned, and would have alone.',
  resisted: '{name} went against your lean. Nature was the stronger.',
};

/** The sway line with the mortal's name: a named man or woman is never "they" (agent rounds 12, 13). */
export function cardSwayLineFor(sway: 'swayed' | 'tipped' | 'unmoved' | 'agreed' | 'resisted', name: string): string {
  return CARD_SWAY_LINES[sway].replace('{name}', name || BRANCH_CHOICE_NAMELESS);
}

/** Stands for a mortal whose name is missing. */
export const BRANCH_CHOICE_NAMELESS = 'The mortal';
/** What the mortal's own choice reads as when the god chose nothing for them. `{name}` is the mortal. */
export const BRANCH_CHOICE_LINES: Record<'coin' | 'nature', string> = {
  coin: 'The moment found {name} undecided.',
  nature: '{name} chose by nature.',
};

/** The stand-in for every draw after the d100 when the roll is asked again without the cards. */
export const CARD_SWING_PROBE_DRAW = 0.5;

/**
 * THR-2187 — the nearest band on the same side, for a card that authored no
 * line for the exact band. A card that vanishes on the worst roll would make
 * failure read as punishment (encounters canon), so a critical failure falls
 * back to the card's failure line. `success` and `failure` have no fallback:
 * every dealable library card authors both.
 */
export const CARD_BAND_FALLBACK: Readonly<Partial<Record<StepOutcome, StepOutcome>>> = {
  critical_success: 'success',
  success_at_cost: 'success',
  near_miss: 'failure',
  critical_failure: 'failure',
};

/**
 * 2026-12-27 — a paid card whose only job is better odds is not sold while the
 * step's chance already stands at the ceiling (`PROBABILITY_CEILING`): it is
 * greyed and its hover says why. Agent players, round nine: "paid 12 for
 * nothing". Free cards from the mortal's own nature stay playable, and so does
 * every card with another job. Read by `oddsCardAtCeiling`.
 */
export const ODDS_CARD_AT_CEILING_NOT_SOLD: boolean = true;
