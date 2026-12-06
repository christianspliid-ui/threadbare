/**
 * Ascendant Beats — Divine Cadence (THR-500)
 *
 * An *Ascendant Beat* is an encounter addressed to the player-god rather than
 * resolved between mortals. "The First" (`src/engine/meetingEncounter.ts`) is the
 * hand-wired archetype; this module defines the flat *state* the Director keeps
 * plus the lightweight beat *catalogue* it draws from.
 *
 * Load-bearing decision: `AscendantBeat` is **not** a new graph node type. Beat
 * *content* is authored as a `UnifiedActionTemplate` multi-step encounter (content
 * pillar — separate issues), and beat *state* is flat GameState. The Director only
 * decides *which* beat fires *when* and *offers* it; resolution flows through the
 * existing encounter pipeline.
 */

import type { ReachDomain } from './traits';
import type { SphereName } from './index';

export type BeatKind =
  | 'spine'            // scripted onboarding
  | 'introduction'     // surface a generated culture/faction
  | 'investment'       // offer initial investment into actor/location/item/faction
  | 'selection'        // choose 1-of-N capability/path
  | 'delivery'         // wrap an existing branching encounter (THR-452 content)
  | 'deepening'        // god-side tier-crossing beat — Domain Capability rose in a reach (THR-613)
  | 'milestone'        // god-side breadth beat — holdings crossed a threshold worth naming (THR-613)
  | 'offering'         // the world offers three cards; take up one for earned essence, or let them pass (THR-1811)
  | 'rung_gift'        // a rung opened (or a later key of it) gives one key card (THR-1811)
  | 'companions';      // people on the First's road are offered; bind one for essence, or let them go

/** Why a beat became eligible. Structured + serializable for traces + prose. */
export type BeatTriggerKind =
  | 'turn'               // turn >= minTurn
  | 'first_bonded'       // The First is bonded (+ turn >= minTurn)
  | 'settlement_visited' // the ascendant has visited a settlement (+ turn >= minTurn)
  | 'cadence';           // pool draw (interval since the last beat)

export interface BeatTrigger {
  readonly kind: BeatTriggerKind;
  /** Earliest turn this trigger may fire (default 0). */
  readonly minTurn?: number;
}

/**
 * A serializable eligibility predicate (THR-516, plan §4.2). The Director drops a
 * beat from the cadence pool draw when this evaluates false against current world
 * state, so the world never offers a beat with nothing to say (an introduction beat
 * with no un-introduced group, an investment beat with no unthreaded target).
 *
 * Kept as a tagged descriptor rather than a closure so the catalogue stays plain
 * data, the schedule stays deterministic (NFP #3), and each predicate is unit-testable
 * in isolation. Evaluated by `isBeatEligible()` in `src/engine/ascendantBeat.ts`.
 *
 * - `always`              — no gate (default when `eligibility` is omitted).
 * - `unintroduced_group`  — a culture/faction the god has not yet been introduced to
 *                           exists (more culture+faction actors than resolved
 *                           introduction beats).
 * - `unthreaded_target`   — a notable actor/location the god has not yet threaded
 *                           exists (more threadable nodes than ascendant `thread` edges).
 * - `unacquired_reach_signature` — the ascendant holds an in-domain reach whose reach
 *                           signature is not yet unlocked (THR-523). Gates the secondary
 *                           signature acquisition beat so it stops offering once every
 *                           in-domain signature has been learned.
 */
export type BeatEligibility =
  | { readonly kind: 'always' }
  | { readonly kind: 'unintroduced_group' }
  | { readonly kind: 'unthreaded_target' }
  | { readonly kind: 'unacquired_reach_signature' };

/**
 * Identity-bias descriptor (THR-516, plan §3.2). Declares the reach and/or sphere a
 * beat *expresses*; the pool draw multiplies the beat's base weight by the ascendant's
 * affinity for that reach (from `domainAffinities`) and a bonus when the sphere matches
 * the ascendant's primary/secondary alignment — so a god draws its identity-aligned
 * beats more often. A beat that declares neither is unbiased (multiplier 1). Computed
 * by `computeIdentityBias()` in `src/engine/ascendantBeat.ts`.
 */
export interface BeatIdentityBias {
  /** Reach this beat aligns with; weight ×= base + slope × ascendant reach affinity. */
  readonly reach?: ReachDomain;
  /** Sphere this beat aligns with; weight ×= a primary/secondary-match bonus. */
  readonly sphere?: SphereName;
}

/**
 * Graph-seed descriptor for a scripted spine beat (THR-520, plan §4.1). When a beat
 * carries one, `resolvePendingBeat` runs the matching seeding aftermath on resolution —
 * turning the narrated promise (a throne, an artifact) into actual graph state, instead
 * of waiting for the player to fire the granted card. Kept as a tagged descriptor (like
 * {@link BeatEligibility} / {@link BeatIdentityBias}) so the catalogue stays plain data,
 * the seed is deterministic (NFP #3), and each variant is unit-testable in isolation. The
 * seeding logic lives in `src/engine/ascendantBeatSeeding.ts`; this carries only the tag.
 *
 * - `home_seat`         — designate the ascendant's home seat (throne) at the settlement
 *                         where The First was met (falls back to the deterministic default
 *                         in `setHomeSeat`), beginning `ESSENCE_PER_SEAT` income.
 * - `threaded_artifact` — mint a sphere-flavored artifact node, `thread` it (ascendant →
 *                         artifact), and grant it to the bonded First via a `possesses` edge.
 */
export type BeatGraphSeed =
  | { readonly kind: 'home_seat' }
  | { readonly kind: 'threaded_artifact' };

/**
 * A lightweight catalogue entry the Director can schedule. The rich, player-facing
 * content (prose, choice cards, aftermath effects) lives on the matching
 * `UnifiedActionTemplate` (`templateId`); this descriptor carries only what the
 * Director needs to *schedule* the beat.
 */
export interface BeatDefinition {
  readonly beatId: string;
  readonly kind: BeatKind;
  readonly trigger: BeatTrigger;
  /** UnifiedActionTemplate id the beat resolves into (optional in the foundation phase). */
  readonly templateId?: string;
  /** Action ids the beat is expected to unlock on resolution (catalogue metadata). */
  readonly grantsActionIds?: readonly string[];
  /** Relative draw weight within the pool (pool beats only; multiplies the kind weight; default 1). */
  readonly weight?: number;
  /** Optional eligibility predicate (THR-516). When set, the cadence draw drops the beat
   *  unless it evaluates true against world state. Omitted = always eligible. */
  readonly eligibility?: BeatEligibility;
  /** Optional identity-bias descriptor (THR-516). When set, the cadence draw scales the
   *  beat's weight by the ascendant's reach/sphere affinity. Omitted = unbiased. */
  readonly identity?: BeatIdentityBias;
  /** Optional graph-seed descriptor (THR-520). When set, beat resolution seeds the
   *  promised graph state (throne / artifact) rather than waiting on a fired card.
   *  Omitted = the beat only grants action cards (the THR-517 resolve contract). */
  readonly seedsGraph?: BeatGraphSeed;
  /**
   * Dynamic reach-signature grant (THR-523). When set, beat resolution *also* unlocks the
   * ascendant's reach signature for its `'primary'` or `'secondary'` reach — resolved
   * per-run from the ascendant's ranked domain affinities, because *which* of the eight
   * `invest.<reach>.<name>` signatures is "primary" depends on the run (the two-domain
   * lock fixes the reaches, but the catalogue is static). Orthogonal to `grantsActionIds`:
   * a `selection` beat can carry a god-path choice *and* unconditionally grant a reach
   * signature. Applied by `resolvePendingBeat`; resolves to a no-op (fail-soft) when the
   * ascendant has no reach for the requested slot. Omitted = no signature grant. */
  readonly grantsReachSignature?: 'primary' | 'secondary';
}

export interface PendingBeat {
  readonly beatId: string;
  readonly kind: BeatKind;
  readonly offeredTurn: number;
  /** Resolved target/subject node ids the beat will operate on (e.g. the culture to introduce). */
  readonly boundNodeIds: readonly string[];
  /** Why it fired (for traces + prose). */
  readonly trigger: BeatTrigger;
  /** THR-1811: an `offering`'s cards, in draw order. Absent on every other kind. */
  readonly offeredActionIds?: readonly string[];
  /** THR-1811: the turn an unentered `offering` passes (a day boundary). Absent ⇒ never expires. */
  readonly expiresTurn?: number;
}

/**
 * THR-1811 — the god's place on the card ladder. Flat GameState (`godProgression`).
 * The rung only rises: it is stored, so spending or a dip in marks never closes it.
 */
export interface GodProgressionState {
  /** Highest rung opened (0 before the spine ends). */
  readonly rung: number;
  /** Tick each rung opened, keyed by rung number. */
  readonly rungOpenedTick: Readonly<Record<number, number>>;
  /** Rung-gift beat ids waiting for an empty slot, head first (`beat.rung.<n>.<cardId>`). */
  readonly rungGiftQueue: readonly string[];
  /** Earliest tick the next rung gift may take the slot. */
  readonly nextRungGiftTick: number;
}

export interface BeatRecord {
  readonly beatId: string;
  readonly kind: BeatKind;
  readonly resolvedTurn: number;
  /** Outcome-ladder rung id. */
  readonly outcome: string;
  readonly grantedActionIds: readonly string[];
  readonly seededNodeIds: readonly string[];
  /**
   * Subject node ids the resolved beat operated on, carried over from
   * {@link PendingBeat.boundNodeIds} (THR-522). For an `introduction` beat this is the
   * specific culture/faction the Director surfaced — recorded so later draws never
   * re-introduce the same group and the debug surface can name what each beat touched.
   * Optional for back-compat with pre-THR-522 records (old saves / fixtures); treat
   * absent as `[]`.
   */
  readonly boundNodeIds?: readonly string[];
}

export interface AscendantBeatState {
  /** Index into the ordered spine; -1 once the spine is exhausted. */
  readonly spineCursor: number;
  /** At most one beat may be pending/offered at a time (BEAT_MAX_PENDING). */
  readonly pending: PendingBeat | null;
  /** Append-only record for inspectability + dedup. */
  readonly history: readonly BeatRecord[];
  /** Turn the last beat was offered (cadence gate). */
  readonly lastBeatTurn: number;
  /** Tick the last spine beat resolved (THR-1647 S4). Absent → derived from `history`. */
  readonly lastSpineResolvedTick?: number;
  /** `GameState.playerActCount` when the last spine beat resolved (THR-1647 S4). Absent → 0. */
  readonly playerActCountAtLastSpine?: number;
  /** Dedup key (`beatId|reason`) of the last `beat.spine_deferred` trace, so a held gift
   *  traces once per reason rather than every tick (THR-1647 S4). */
  readonly lastSpineDeferralKey?: string;
}
