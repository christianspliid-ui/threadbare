/**
 * Influence & Ascendant type definitions.
 *
 * The player's Ascendant is a divine entity that accumulates sphere-typed
 * Influence Essence and spends it to manipulate actors in the world graph.
 */

import type { SphereName } from './index';
import type { AxiologicalProfile } from './agent';
import type { ReachDomain } from './traits';
import type { MeetingChoiceRecord } from './meetingEncounter';
import type { BeatOutcome, OrdealOutcome } from './journeyEngine';
import type { AscendantIdentity } from './remembrance';

// ─── Influence Essence ───────────────────────────────────────────────

/** Sphere-typed essence pool. Each sphere has its own balance. */
export type EssencePool = Record<SphereName, number>;

/**
 * Lifetime essence *earned* per sphere — the monotonic companion to
 * {@link EssencePool} (THR-1180).
 *
 * Partial rather than total: an absent key means "nothing earned there yet",
 * which is the same reading a whole absent counter gets. That keeps the field
 * additive on every legacy save without a migration.
 *
 * Declared here, beside the pool it shadows, rather than in the engine module
 * that maintains it — `src/types/` must not import from `src/engine/`, and
 * `GameState` needs the type.
 */
export type EssenceEarnedBySphere = Partial<Record<SphereName, number>>;

/**
 * Why a sphere's pool moved — the cause a phase diff or an out-of-tick spend is
 * filed under (THR-1713). Maintained by `src/engine/essenceMovement.ts`; declared
 * here for the same reason as {@link EssenceEarnedBySphere}.
 */
export type EssenceMovementCause =
  | 'income'          // phase `essence` — the cosmos's flow (worship, portfolio, places)
  | 'places'          // phase `essence_sources` — places of power and their streams
  | 'upkeep'          // phase `influence_maintenance` — thread upkeep
  | 'sustained'       // phase `control_effects` — sustained effects' cost and income
  | 'premonition'     // phase `divine_premonition`
  | 'acts'            // phase `unified_action_progress` — god-acts resolving in-tick
  | 'ruins'           // phases `delve_*` — what an elder site or a delve gave up (or cost)
  | 'spend_nudge'     // out-of-tick: a played hand (nudge commit, authored-choice spend)
  | 'spend_cast'      // out-of-tick: a cast (playerCastDispatch)
  | 'spend_other'     // out-of-tick: any other spend the player chooses (Read the Threads, a court title) — THR-2061
  | 'crossroads'      // out-of-tick: a Crossroads lean on a threaded mortal — THR-1926
  | 'other';          // any phase not in the cause table — still counted, never dropped

/** One rolling window of essence movement for one sphere. */
export interface EssenceMovementWindow {
  readonly fromTick: number;
  /** Net change per cause inside the window. Positive = fed, negative = drawn. */
  readonly byCause: Readonly<Partial<Record<EssenceMovementCause, number>>>;
}

/** The current window plus the last closed one, so a row just after a roll still has a story. */
export interface EssenceMovementRecord {
  readonly current: EssenceMovementWindow;
  readonly previous?: EssenceMovementWindow;
}

/** Per-sphere essence movement record. Absent ⇒ "no movement yet". */
export type EssenceMovementBySphere = Readonly<Partial<Record<SphereName, EssenceMovementRecord>>>;

/** Per-tick generation rates by sphere. */
export type EssenceGeneration = Record<SphereName, number>;

/** How essence generation is distributed based on sphere alignment. */
export interface EssenceDistribution {
  /** Primary sphere gets this fraction (e.g., 0.35) */
  primaryFraction: number;
  /** Secondary sphere gets this fraction (e.g., 0.25) */
  secondaryFraction: number;
  /** Remaining 6 spheres split the rest equally */
}

// ─── Influence Tiers ─────────────────────────────────────────────────

/** Influence tier levels (0-4). Higher = deeper divine connection. */
export type InfluenceTier = 0 | 1 | 2 | 3 | 4;

// ─── Influence Relationship Properties ───────────────────────────────

/** Court position within the divine court spectrum. */
export type CourtPosition = 'the_first' | 'retinue' | 'watched' | 'dormant';

/** Campbellian journey phase for The First's hero arc. */
export type CampbellianPhase = 'call' | 'road_of_trials' | 'crisis' | 'ordeal' | 'return';

/**
 * Properties stored on 'thread' edges (ascendant → mortal).
 * The god reaches down; the mortal is the subject.
 *
 * Migrated from InfluenceRelationshipProperties (worships edge).
 * Direction flipped: was mortal→god, now god→mortal.
 */
export interface ThreadEdgeProperties {
  // ── Court position (Phase 1+) ───────────────────────────────
  /** Position in the divine court. null = thread exists but no named position. */
  courtPosition?: CourtPosition | null;

  // ── Investment depth (carried from InfluenceRelationshipProperties) ──
  tier: InfluenceTier;
  /** Ticks of continuous maintained influence at current tier. */
  ticksAtCurrentTier: number;
  /** Tick when this relationship was established. */
  establishedTick: number;
  /** Cumulative essence spent on this relationship. */
  totalEssenceSpent: number;
  /** Whether maintenance was paid this tick. */
  maintenanceCurrent: boolean;

  // ── Mortal's experience of the thread ───────────────────────
  /** How the mortal perceives the divine connection. */
  awareness?: 'unaware' | 'intuition' | 'faith' | 'communion';
  /** How many backstory tiers the player has read. Default 0. */
  readBackstoryTier: 0 | 1 | 2 | 3 | 4;

  // ── Attention mode (Phase 4+) ──────────────────────────────
  /** Determines vignette behavior: 'pause' = auto-interrupt, 'auto_resolve' = background. */
  attentionMode?: 'pause' | 'auto_resolve';
  /**
   * The story-breath anchor (THR-1715): the tick a pause-mode mortal's last
   * story chapter (non-routine encounter) resolved. Read by the filter
   * pipeline's `filterByStoryBreath` stage; written at the chapter-archive
   * write. Absent = no breath.
   */
  lastStoryChapterEndTick?: number;
  /**
   * THR-1218 E4 — tick a pause-mode mortal's latest story chapter (a non-routine
   * encounter) was started. Anchors her story drought (`storyDroughtTicks`),
   * which relaxes the tellings cap. Written at action creation in agent
   * decision. Absent = count from `establishedTick`.
   */
  lastStoryChapterStartTick?: number;
  /**
   * THR-1959 — tick a paused mortal last set out on the restless road (a story
   * drought sent her toward a place that holds one). Gates the next road by
   * RESTLESS_ROAD_COOLDOWN_TICKS. Absent = never.
   */
  lastRestlessRoadTick?: number;
  /**
   * THR-1959 — tick of her last restless-road check of any outcome (set out,
   * story at home, no destination). The next check waits
   * RESTLESS_ROAD_COOLDOWN_TICKS, so a drought the road cannot end costs one
   * cache scan per four days, not one per decision. Absent = never checked.
   */
  restlessRoadCheckTick?: number;
  /**
   * THR-2214 — tick The First last set out on the path's road (toward a story that
   * fits the path the god chose). Its checks share `restlessRoadCheckTick`.
   * Absent = never.
   */
  lastFirstPathRoadTick?: number;

  // ── Journey state (Phase 2+, only for The First) ───────────
  /** Current Campbellian journey phase. */
  storyPhase?: CampbellianPhase;
  /** Ordeal beat outcome (Phase 3+). THR-2226: written from the Ordeal's roll. */
  ordealOutcome?: OrdealOutcome;
  /**
   * THR-2229 — the band the Ordeal's roll landed (the outcome above is its class).
   * Written with the roll; read by the Twilight's Ordeal line and the agency census.
   * Absent = never rolled (or a save from before the roll).
   */
  ordealBand?: import('./unifiedAction').StepOutcome;
  /** THR-2229 — the god paid for the Ordeal choice it leaned with. */
  ordealGodPaid?: boolean;
  /** THR-2229 — the odds bonus the god's Ordeal choice added (0 = stepped back). */
  ordealLean?: number;
  /**
   * THR-2229 — which of the six Return endings closed the First's story. Written by
   * `applyReturnOutcome`. Read by the Twilight, the harvest summary and the Threads
   * row ("Gone" / "Transcended"). Absent = no Return yet.
   */
  returnEnding?: import('./returnEngine').ReturnOutcome;
  /** THR-2229 — the tick the Return closed the story; orders it against a later First's death. */
  returnEndingTick?: number;
  /**
   * THR-2227 — how the last Apotheosis this mortal faced ended (the action's final
   * outcome), written on completion. Read by the Twilight ending (THR-2204 slice 4)
   * and the agency census. Absent = never faced one.
   */
  apotheosisBand?: import('./unifiedAction').UnifiedActionOutcome;
  /** THR-2227 — the god committed a card in that Apotheosis. */
  apotheosisGodPaid?: boolean;
  /** THR-2227 — the action the two fields above were written from (write-once per action). */
  apotheosisResultActionId?: string;
  /** The tick the Apotheosis was last offered (stamped by `seedApotheosisEncounters`). */
  apotheosisOfferedTick?: number;
  /** THR-2227 — the tick the premonition for the coming offer fired. */
  apotheosisPremonitionTick?: number;
  /**
   * THR-2234 — the First was offered the Apotheosis on this journey (after the Ordeal).
   * Once set, the First is never offered it again, whatever the ending. Absent = not yet.
   */
  apotheosisOfferedForJourney?: boolean;
  /**
   * THR-2234 — the First's Ordeal was answered below tier 4, so this journey has no
   * Apotheosis: it goes on to the Return. Absent = not decided (or offered instead).
   */
  apotheosisPassedForJourney?: boolean;
  /** Record of choices made during the meeting encounter (Phase 1+). */
  meetingChoiceRecord?: MeetingChoiceRecord;
  /**
   * THR-1988 — The First's first chapter after the bond, pinned once on the tick
   * path (`noteFirstPathRecall`). That chapter opens by recalling the chosen path.
   * Absent = not pinned yet.
   */
  firstPathRecalledActionId?: string;
  /** History of journey beat outcomes (Phase 2+). */
  beatHistory?: BeatOutcome[];
  /**
   * THR-2233 — Doom progress when this First's first journey vision fired, written
   * once by `phaseJourneyBeat`. Beats whose thresholds lie at or before it passed
   * before this mortal held the thread, so the catch-up rule never replays them
   * (a replacement First threaded mid-Trials starts at the entry beat, as before).
   * Absent = no vision fired yet, or a save from before THR-2233 (no floor).
   */
  journeyStartDoom?: number;

  // ── Intervention tracking (Phase 4+) ──────────────────────
  interventionTracking?: Record<string, unknown>;
}

/** @deprecated Use ThreadEdgeProperties instead. Alias for backward compatibility. */
export type InfluenceRelationshipProperties = ThreadEdgeProperties;

// ─── Aspect apex state (THR-479) ─────────────────────────────────────

/**
 * Properties stored on an `aspect_of` edge (ascendant → mortal).
 *
 * "Aspect" is the apex milestone *beyond* the five Influence tiers — a
 * mortal who has become a partial aspect of the god. It is a distinct
 * relationship, not a sixth tier, and is modelled as its own edge so it
 * can survive the mortal's death (the edge is never garbage-collected).
 */
export interface AspectEdgeProperties {
  /** Tick the Aspect was attained. */
  attainedTick: number;
  /** Encounter instance id of the apotheosis capstone that granted it. */
  originEncounterId: string;
  /** Influence tier at the moment of grant (always 4; recorded for audit). */
  sourceTier: InfluenceTier;
  /** Invariant marker: an Aspect is permanent and survives death. */
  survivesDeath: true;
  /**
   * Set true when the Aspect's mortal body dies. The relationship persists
   * as lasting myth; a mythic echo no longer channels essence.
   */
  mythicEcho?: boolean;
  /** Tick the mortal died and the Aspect became a mythic echo. */
  echoedTick?: number;
}

// ─── Ascendant ───────────────────────────────────────────────────────

/** Sphere alignment for an Ascendant — primary and secondary. */
export interface SphereAlignment {
  primary: SphereName;
  secondary: SphereName;
}

/**
 * Properties stored on the Ascendant actor node (in node.properties).
 */
export interface AscendantProperties {
  actorType: 'ascendant';
  /**
   * Primary and secondary sphere alignment. Since THR-1749 a derived field: the
   * two largest entries of `spherePoints` (canonical-order tie-break).
   */
  sphereAlignment: SphereAlignment;
  /**
   * The god's bought sphere affinities (UL § Dominion), fixed for the run
   * (THR-1749). Read through `getSpherePoints` (`engine/spherePoints.ts`), never
   * directly — its fallback covers nodes without the field.
   */
  spherePoints?: Partial<Record<SphereName, number>>;
  /**
   * Whether `spherePoints` is the player's buy or the preset written by the
   * creation fallback (THR-1749). Absent on nodes created before it shipped.
   */
  spherePointsSource?: 'bought' | 'fallback';
  /**
   * Creation-time snapshot of the starting pool. **Not the live store** — the
   * player's essence lives in `GameState.essencePool` (THR-1645), which the
   * bar reads and every spend and regen writes. Nothing updates this after
   * creation; it stays readable for saved worlds only.
   */
  essencePool: EssencePool;
  /** Maximum essence pool size (computed, cached). */
  maxEssence: number;
  /** The archetype chosen at creation. */
  archetypeId: string;
  /**
   * Reach affinities persisted at creation (THR-503). Fixed for the whole run —
   * the ascendant's primary + secondary reach. Read by the reach gate in
   * getTargetActionSlots() to hide cards requiring a reach this god lacks.
   */
  domainAffinities?: Partial<Record<ReachDomain, number>>;
  /** Identity drift tracking: running tally of intervention types used. */
  interventionHistory: Record<string, number>;
  /** Avatar node ID. */
  avatarId: string;
  /**
   * Remembrance origin fragment id, carried over from the AscendantIdentity
   * (THR-981). The portrait key: `getOriginPortraitUrl()` maps it to the
   * mortal-face layer of the two-layer portrait system, which is what
   * `IdentityChip` has always rendered and what `resolveEntityVisual`'s
   * `avatar` branch reads to reach the `art` tier.
   *
   * Optional because the identity-less quick-start path (`createAscendant`,
   * reached by bare `?view=game`) makes no origin choice — there the fallback
   * letter tile is the correct result, not a gap.
   */
  originFragmentId?: string;
  /**
   * Home seat (throne) location id (THR-502). The location flagged as the
   * ascendant's seat — a named, higher-yield place of power. Set by a spine
   * beat (or the `setHomeSeat` debug helper). When it resolves to a live
   * location node, essence generation gains one `ESSENCE_PER_SEAT` term and
   * the hex map renders a seat signifier. Optional: a run without a seat omits it.
   */
  homeSeatLocationId?: string;
  /**
   * Fraction of the next non-self action's essence cost to refund (set by Recede).
   * Cleared after the discount is applied. 0.5 = 50% refund.
   */
  nextActionDiscount?: number;
  /**
   * Tier bonus applied to the next non-self action's capability roll (set by Focus).
   * Cleared after consumed. 1 = +1 effective tier.
   */
  nextActionTierBoost?: number;
  /**
   * God-side reach practice accumulation (THR-613, plan §3.1). Additive raw-score
   * contribution to Domain Capability per reach, accrued when the player resolves an
   * in-domain action. Only the ascendant carries this bag; `computeRawScore` reads it
   * generically (undefined elsewhere → +0, so it is purely additive). Property bag —
   * no new node/edge type. Lazy-init: absent → treated as 0.
   */
  reachPractice?: Partial<Record<ReachDomain, number>>;
  /**
   * Last-fired Domain Capability tier per reach (THR-613, plan §3.2). Seeded from the
   * current derived tier on the first progression-phase run (no spurious beat); a
   * Deepening beat fires and the snapshot advances by one step whenever the live tier
   * rises above the snapshot. Absent → seed on first run.
   */
  reachTierSnapshot?: Partial<Record<ReachDomain, number>>;
  /**
   * Milestone (breadth) beat ids already enqueued this run (THR-613, plan §4.2). A
   * milestone names a threshold the god's holdings crossed once — it must never re-fire
   * when the count dips and recovers — so the id is recorded here at *enqueue* time
   * rather than inferred from beat history (a beat that is offered but never resolved
   * would otherwise re-fire every tick). Absent → nothing has fired yet.
   */
  milestoneBeatsFired?: readonly string[];
  /** The lessons' ledger (2026-12-22): which have opened and which the player has done. `engine/lessons.ts`. */
  lessons?: import('../data/lessons-content').LessonLedger;
}

/**
 * An Ascendant archetype offered during creation.
 * Generated from World-Soul state; player picks one.
 */
export interface AscendantArchetype {
  id: string;
  name: string;
  title: string;
  description: string;
  sphereAlignment: SphereAlignment;
  /** Bought sphere points (THR-1749); absent → preset from `sphereAlignment`. */
  spherePoints?: Partial<Record<SphereName, number>>;
  /** Starting domain affinities (which Reaches this god is good at). */
  startingDomainAffinities: Partial<Record<ReachDomain, number>>;
  /** Personality seed — initial axiological profile. */
  personalitySeed: AxiologicalProfile;
  /** Flavor text for the archetype. */
  flavorText: string;
}

/**
 * Avatar creation config.
 */
export interface AvatarConfig {
  name: string;
  /** Starting location node ID. */
  startLocationId: string;
  /** Avatar form flavor (e.g., "old wizard", "wandering shaman"). */
  formDescription: string;
}

/**
 * Full creation config passed to createAscendant().
 */
export interface AscendantCreationConfig {
  archetype: AscendantArchetype;
  avatar: AvatarConfig;
}

// AscendantIdentity is defined in src/types/remembrance.ts (Task 1 Step 1).
export interface RemembranceCreationConfig {
  identity: AscendantIdentity;
  avatar: AvatarConfig;
}

// ─── Re-exports from influence-content ────────────────────────────

// Re-export content data for backward compatibility
export {
  BASE_ESSENCE_PER_TICK,
  ESSENCE_PER_THREAD,
  ESSENCE_PER_WORSHIPPER,
  ESSENCE_PER_PLACE_OF_POWER,
  ESSENCE_PER_SEAT,
  BASE_MAX_ESSENCE,
  MAX_ESSENCE_PER_THREAD,
  MAX_ESSENCE_PER_WORSHIPPER,
  TIER_NAMES,
  TIER_MAINTENANCE,
  TIER_PROMOTION_THRESHOLDS,
  RECRUIT_COST,
  DISCOVER_COST,
  OBSERVE_COST,
} from '../data/influence-content';
