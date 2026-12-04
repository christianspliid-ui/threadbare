/**
 * Meeting Encounter Types — "Meet The First" agent generation encounter.
 *
 * A player-initiated 4-step encounter that generates a bonded agent:
 *   Step 1: Intent + Candidate Selection (pick primary/secondary reach, sphere, flavor)
 *   Step 2: Defining Moment (2-3 dilemmas that shape axiological profile)
 *   Step 3: The Spark (reveal + god-given trait + ambition)
 *   Step 4: Confirmation (shape or surprise)
 *
 * The meeting encounter is a choice-point encounter — no resolution rolls,
 * only player decisions. It produces a new agent node with a 'the_first'
 * court position thread edge.
 */

import type { ReachDomain } from './traits';
import type { NpcRole } from './npc';
import type { SphereName } from './index';
import type { ValuePair, AxiologicalProfile } from './agent';
import type { CooperationStrategy } from './disposition';
import type { StepFactorLine, StepNudge, StepOutcome } from './unifiedAction';
import type { BondReception } from '../data/meeting-nudge-constants';
import type { HungerId, ResonanceTag } from './hunger';
import type { ForecastTier } from './resolution';

// ─── Constants ────────────────────────────────────────────────────

/** Number of candidates shown in Step 1 */
export const MEETING_CANDIDATE_COUNT = 3;

/**
 * Hexes within which `pickMeetingLocation` prefers a settlement carrying a current
 * culture over a nearer one without (THR-1605 S1). The meeting reads the culture
 * for candidate names and prose, so a cultured town a little further off makes a
 * better first meeting than an unnamed outpost next door.
 */
export const MEETING_CULTURED_PREFERENCE_RADIUS = 6;

/** Min dilemmas per meeting encounter */
export const MEETING_DILEMMA_COUNT_MIN = 2;

/** Max dilemmas per meeting encounter */
export const MEETING_DILEMMA_COUNT_MAX = 3;

/**
 * THR-2196 — kill switch for the trade gate on meeting dilemmas. `true` deals a
 * dilemma carrying `castsTrade` only to a candidate whose trade role it lists;
 * `false` restores the old deal, where a smith's-apprentice backstory could
 * precede a bond that writes Shrine-keeper.
 */
export const MEETING_DILEMMA_TRADE_GATE = true;

/** Axiological shift magnitude per dilemma choice */
export const DILEMMA_SHIFT_MAGNITUDE = 0.15;

/** Essence cost for Step 3 investment */
export const SPARK_INVESTMENT_COST = 2;

/** Reach capability boost from spark investment */
export const SPARK_CAPABILITY_BOOST = 1.0;

/** Probability ascendant's affinities appear in Step 1 options */
export const ASCENDANT_REACH_BIAS = 0.6;

/** Base reach capability for the primary reach */
export const PRIMARY_REACH_BASE = 0.4;

/** Base reach capability for the secondary reach */
export const SECONDARY_REACH_BASE = 0.25;

/** Base reach capability for remaining reaches (randomized around this) */
export const OTHER_REACH_BASE = 0.1;

/** Variance for randomized reach capabilities */
export const REACH_VARIANCE = 0.08;

// ─── Choice-Point Step Type ───────────────────────────────────────

/**
 * A choice option within a choice-point step.
 * Used for both meeting encounter steps and general encounter choices.
 */
export interface ChoiceOption {
  /** Unique choice ID within the step */
  id: string;
  /** Display text for the choice */
  text: string;
  /** How the god perceives/enacts this choice (sphere-filtered) */
  godAction?: string;
  /** Effects applied when this choice is selected */
  effects?: ChoiceEffects;
}

/**
 * Effects produced by selecting a choice option.
 */
export interface ChoiceEffects {
  /** Axiological profile shifts */
  axiologicalShifts?: Partial<Record<ValuePair, number>>;
  /** Reach capability changes */
  reachChanges?: Partial<Record<ReachDomain, number>>;
  /** Founding gate tags accumulated for the Return */
  gateTags?: string[];
  /** Narrative traits seeded by this choice */
  traitSeeds?: string[];
  /** Graph additions (allies, equipment, faction membership) */
  graphAdditions?: MeetingGraphAddition[];
}

/**
 * A graph element added as a dilemma choice consequence.
 */
export interface MeetingGraphAddition {
  /** What kind of graph element to create */
  type: 'ally' | 'equipment' | 'faction_membership' | 'mount' | 'location_link';
  /** Template ID or descriptor for the element */
  templateId: string;
  /** Display name */
  name: string;
  /** Additional properties for the graph node/edge */
  properties?: Record<string, unknown>;
}

// ─── Meeting Encounter State Machine ──────────────────────────────

/** The four steps of the meeting encounter */
export type MeetingStep = 'sensing' | 'testing' | 'spark' | 'bond';

/** Ordered step sequence */
export const MEETING_STEP_ORDER: MeetingStep[] = [
  'sensing',
  'testing',
  'spark',
  'bond',
];

/**
 * Runtime state for an active meeting encounter.
 * Tracks progress through the 4-step flow and accumulates choices.
 */
export interface MeetingEncounterState {
  /** Unique encounter instance ID */
  id: string;
  /** Current step in the meeting flow */
  currentStep: MeetingStep;
  /** Location where the meeting is taking place */
  locationId: string;
  /** Ascendant initiating the meeting */
  ascendantId: string;
  /** Tick when the meeting started */
  startedTick: number;
  /** Whether the encounter is still active */
  status: 'active' | 'completed' | 'cancelled';

  // ── Step 1 results ──
  /** Beat 1: narrative candidates (replaces intent-based candidates). */
  narrativeCandidates?: NarrativeCandidate[];
  /** Generated candidates (3) */
  candidates?: MeetingCandidate[];
  /** Index of the selected candidate (0-2) */
  selectedCandidateIndex?: number;
  /** Flavor choices made by the player */
  flavorChoices?: FlavorChoices;

  // ── Step 2 results ──
  /** Dilemma templates selected for this encounter */
  dilemmas?: DilemmaInstance[];
  /** Index of the current dilemma being presented */
  currentDilemmaIndex?: number;
  /** Accumulated dilemma choice records */
  dilemmaChoiceRecords?: DilemmaChoiceRecord[];

  // ── Step 3 results ──
  /** Beat 3: available spark visions for the selected candidate. */
  sparkVisions?: SparkVision[];
  /** Beat 3: player's chosen spark vision ID. */
  sparkVisionId?: string;

  // ── Step 4 results ──
  /** Player-edited name (only if bond path) */
  editedName?: string;

  // ── Accumulated state ──
  /** Running axiological profile built from dilemma choices */
  accumulatedProfile?: Partial<AxiologicalProfile>;
  /** Accumulated founding gate tags */
  accumulatedGateTags?: string[];
  /** Narrative traits accumulated from dilemma choices */
  accumulatedTraitSeeds?: string[];
}

// ─── Meeting Candidates (Step 1) ──────────────────────────────────

/**
 * A candidate generated for the player to choose from in Step 1.
 * Created from scratch based on player's intent choices.
 */
export interface MeetingCandidate {
  /** Temp ID for this candidate (not yet a graph node) */
  tempId: string;
  /** Generated name */
  name: string;
  /** Narrative archetype ID from the 81-archetype map */
  archetypeId: string;
  /** Culture ID from the meeting location */
  cultureId: string;
  /** Primary reach (from player intent) */
  primaryReach: ReachDomain;
  /** Secondary reach (from player intent) */
  secondaryReach: ReachDomain;
  /** Sphere alignment */
  sphere: SphereName;
  /** Rich prose vignette — a person in a specific moment */
  vignetteText: string;
  /** Personality hints shown to the player (not the raw numbers) */
  personalityHints: string[];
  /** Pre-seeded axiological profile (hidden from player) */
  axiologicalSeed: AxiologicalProfile;
  /** Pre-seeded reach capabilities */
  reachCapabilities: Record<ReachDomain, number>;
  /** Cooperation strategy (hidden from player) */
  cooperationStrategy: CooperationStrategy;
  /** PRNG seed for appearance generation */
  appearanceSeed: number;
}

/**
 * Who a meeting candidate is drawn as (THR-1712). Stored on the created First as
 * the node's `gender` property, which the prose resolvers already read for
 * pronouns (`proseEnrichment.getPronouns`).
 */
export type MeetingCandidateGender = 'female' | 'male';

/** A candidate presented as a narrative vignette — no stats visible to the player. */
export interface NarrativeCandidate {
  /** Temp ID for this candidate (not yet a graph node). */
  tempId: string;
  /** Generated name. */
  name: string;
  /** Archetype from ARCHETYPE_NAME_MAP. */
  archetypeId: string;
  /** Culture from meeting location. */
  cultureId: string;
  /** Primary reach — derived from vignette archetype, never shown. */
  primaryReach: ReachDomain;
  /** Secondary reach — derived from vignette archetype, never shown. */
  secondaryReach: ReachDomain;
  /** Sphere alignment. */
  sphere: SphereName;
  /** Rich prose vignette — the player sees only this. */
  vignetteText: string;
  /** Narrative epithet (e.g. "merchant's daughter, sharp-tongued, restless"). */
  epithet: string;
  /** Path to 4:3 character portrait. */
  imageAssetPath: string;
  /** Gradient fallback when image is missing. */
  placeholderGradient: string;
  /**
   * Who the vignette depicts — copied from the vignette so the name, the
   * portrait, the prose pronouns and the created First agree (THR-1712).
   * Optional for saved meetings that predate it.
   */
  gender?: MeetingCandidateGender;
  /** What this person did before the god found them, copied from the vignette (THR-1982).
   *  Optional for saved meetings and fixtures that predate it. */
  trade?: { role: NpcRole; word: string };
  /** The vignette this candidate was drawn from (THR-1982). */
  vignetteId?: string;
  /** Hidden axiological profile. */
  axiologicalSeed: AxiologicalProfile;
  /** Hidden reach capabilities (0-1 range). */
  reachCapabilities: Record<ReachDomain, number>;
  /** Hidden cooperation strategy. */
  cooperationStrategy: CooperationStrategy;
  /** Appearance PRNG seed. */
  appearanceSeed: number;
}

/** A vision of the mortal's possible future — presented in Beat 3 (Spark). */
export interface SparkVision {
  /** Unique vision ID (e.g. 'vision.gold_eye.explorer'). */
  id: string;
  /**
   * THR-1988 — the path's name, two to four words in sentence case
   * ("Warden of the walls"). Shown under the card at rest, named at the bond,
   * on The First's sheet and in her first chapter. Every catalog vision carries
   * one (completeness test); optional so a fixture without it falls back to no line.
   */
  title?: string;
  /** Player-facing narrative prose. */
  prose: string;
  /** Path to 4:3 future portrait. */
  portraitAssetPath: string;
  /** Path to 16:9 scene backdrop. */
  sceneAssetPath: string;
  /** Gradient fallback for portrait. */
  portraitPlaceholder: string;
  /** Gradient fallback for scene. */
  scenePlaceholder: string;
  /** Which reach gets boosted. */
  reachInvestment: ReachDomain;
  /** Boost amount (added to reach capability). */
  investmentAmount: number;
  /** Trait seeds granted. */
  traitGrants: string[];
  /** Optional starter attachment template ID. */
  starterAttachment?: string;
  /** Which primary reach this vision requires on the candidate. */
  requiredPrimaryReach?: ReachDomain;
  /** Which secondary reach this vision pairs with (optional filter). */
  requiredSecondaryReach?: ReachDomain;
  /**
   * THR-2156 — the two things this path is *about*, as motivation axes with no
   * pole (THR-1525: a motivation names what a scene is about; never pin a pole
   * from a title). The path pulls a scene only when its Reach is one of the
   * path's two **and** its motivations name one of these. Every catalog vision
   * carries two distinct axes (completeness test); optional so an old save or a
   * fixture without it keeps the reach-only pull.
   */
  themeAxes?: readonly [ValuePair, ValuePair];
}

/**
 * Player-selected flavor choices for appearance and manner.
 * Optional — skip and the game randomizes.
 */
export interface FlavorChoices {
  /** Gender presentation */
  gender?: string;
  /** Build/height descriptor */
  build?: string;
  /** Hair descriptor */
  hair?: string;
  /** Manner/bearing descriptor */
  manner?: string;
  /** Additional descriptors */
  extras?: string[];
}

// ─── Intent Options (Step 1) ──────────────────────────────────────

/**
 * An intent option shown to the player in Step 1.
 * Maps narrative text to a reach domain.
 */
export interface IntentOption {
  /** Reach domain this intent maps to */
  reach: ReachDomain;
  /** Narrative text displayed to the player */
  text: string;
  /** Short label */
  label: string;
}

/** All possible intent options for Step 1 primary reach selection */
export const INTENT_OPTIONS: IntentOption[] = [
  { reach: 'iron',   label: 'Iron',   text: 'A blade to carve your will into the world' },
  { reach: 'heart',  label: 'Heart',  text: 'A voice to move hearts and bend kingdoms' },
  { reach: 'eye',    label: 'Eye',    text: 'Eyes that see what others cannot' },
  { reach: 'shadow', label: 'Shadow', text: 'A shadow that moves where no one watches' },
  { reach: 'veil',   label: 'Veil',   text: 'A mind that touches the hidden world' },
  { reach: 'stone',  label: 'Stone',  text: 'Hands that shape the raw stuff of creation' },
  { reach: 'star',   label: 'Star',   text: 'A soul that burns bright enough to change fate' },
  { reach: 'gold',   label: 'Gold',   text: 'Gold, influence, the levers of mortal power' },
];

// ─── Dilemma Templates (Step 2) ──────────────────────────────────

/** Categories of dilemma templates */
export type DilemmaCategory = 'axiological' | 'reach_specific' | 'domain_specific' | 'general';

/**
 * A dilemma template — the authored content for a Step 2 choice scene.
 */
export interface DilemmaTemplate {
  /** Unique template ID */
  id: string;
  /** Dilemma category */
  category: DilemmaCategory;
  /** Which value pair this dilemma targets (axiological category) */
  targetValuePair?: ValuePair;
  /** Which reach this dilemma is keyed to (reach_specific category) */
  targetReach?: ReachDomain;
  /** Which sphere this dilemma is keyed to (domain_specific category) */
  targetSphere?: SphereName;
  /** Archetype IDs this dilemma works with (empty = universal) */
  archetypeIds?: string[];
  /** Location subtypes where this dilemma fits (empty = universal) */
  locationSubtypes?: string[];
  /**
   * THR-2196 — the trades this dilemma's backstory casts the mortal in (a
   * smith's apprentice, a scribe's student). When present, the dilemma is dealt
   * only to a candidate whose trade role is listed, so the meeting never tells
   * one trade while the bond writes another. Absent or empty ⇒ trade-neutral,
   * dealt to everyone. A candidate with no known trade is never filtered.
   */
  castsTrade?: readonly NpcRole[];
  /** Rich prose setup — the situation the god has arranged (3-5 sentences) */
  setup: string;
  /** How the god perceives this moment (sphere-filtered, 1-2 sentences) */
  godVoice: string;
  /** 2-3 choices the player can make */
  choices: DilemmaChoiceTemplate[];
}

/**
 * A choice within a dilemma template.
 */
export interface DilemmaChoiceTemplate {
  /** Unique choice ID within the dilemma */
  id: string;
  /** What happens narratively (1-2 sentences) */
  text: string;
  /** How the god pulls the threads (1 sentence) */
  godAction: string;
  /** Axiological profile shifts */
  axiologicalShifts: Partial<Record<ValuePair, number>>;
  /** Reach capability changes */
  reachChanges?: Partial<Record<ReachDomain, number>>;
  /** Founding gate tags */
  gateTags: string[];
  /** Narrative trait seeds */
  traitSeeds?: string[];
  /** Graph additions (allies, equipment, etc.) */
  graphAdditions?: MeetingGraphAddition[];
}

/**
 * A dilemma instance in an active meeting encounter.
 * References a template but may have enriched prose.
 */
export interface DilemmaInstance {
  /** Template ID */
  templateId: string;
  /** Category (copied from template for convenience) */
  category: DilemmaCategory;
  /** Enriched setup prose (template + dynamic enrichment) */
  setup: string;
  /** Enriched god voice */
  godVoice: string;
  /** Choices with enriched text */
  choices: DilemmaChoiceTemplate[];
  /**
   * Present when the source template has been converted to a formative test
   * (THR-868). The beat branches on presence: carrying a `test` renders the
   * nudge stage, absent renders the legacy choice scene.
   *
   * Declared here because `selectDilemmas` maps templates to instances through
   * an explicit field list — a converted template's `test` is dropped at that
   * boundary unless the instance type carries it, which would make the whole
   * converted path silently unreachable.
   */
  test?: FormativeTest;
  /** Rite-only line variants, carried through the mapper like `test` (THR-1754). */
  riteText?: DilemmaRiteText;
  /**
   * The source template's resonance tags, when it carries them (THR-1712).
   *
   * Same allowlist trap as `test`: the scene-art pickers in
   * `FormativeTestBeat` / `TestingBeat` read `resonance.emotionalRegister`,
   * and while the mapper dropped it every scene tied at score 0 and the
   * backdrop was picked by test index — test 2 was always the burning village.
   */
  resonance?: DilemmaResonanceTags;
}

/**
 * Record of a single dilemma choice made during the meeting.
 */
export interface DilemmaChoiceRecord {
  /** Dilemma template ID */
  dilemmaId: string;
  /** Category of the dilemma */
  category: DilemmaCategory;
  /** Which choice was selected */
  choiceId: string;
  /** The founding gate tags from this choice */
  gateTags: string[];
  /** Axiological shifts applied */
  axiologicalShifts: Partial<Record<ValuePair, number>>;
  /** Reach changes applied */
  reachChanges?: Partial<Record<ReachDomain, number>>;
  /** Trait seeds from this choice */
  traitSeeds?: string[];
}

// ─── Meeting Choice Record (persisted on thread edge) ─────────────

/**
 * Full record of all meeting encounter choices.
 * Stored on the thread edge as `meetingChoiceRecord`.
 */
export interface MeetingChoiceRecord {
  encounterTick: number;
  locationId: string;
  candidateIndex: number;
  archetypeId: string;
  dilemmaChoices: DilemmaChoiceRecord[];
  sparkVisionId: string;
  ascendantSphere: SphereName;
  foundingGateTags: string[];

  // ── Candidate Reaches (THR-2009, additive) ──
  /**
   * The chosen candidate's primary Reach — who the mortal is, not the mark
   * their path strengthened. The Return founding gates read it as the
   * "intent reach". Absent on records bonded before THR-2009; the resolver
   * (`intentReachOf`) falls back to the spark vision's family.
   */
  primaryReach?: ReachDomain;
  /**
   * The candidate vignette the god chose (`src/data/candidate-vignettes.ts`). The
   * First's own thread (`firstThread.ts`) reads it to bring the opening's premise
   * back. Absent on records bonded before it existed and on the dev-seeded First.
   */
  vignetteId?: string;
  /** The chosen candidate's secondary Reach (read by THR-2034). */
  secondaryReach?: ReachDomain;

  // ── Nudge conversion (THR-868, additive) ──
  /**
   * Resolved formative tests. Absent on records written by the legacy choice
   * path, which is why this is optional rather than an empty array by default —
   * "no tests were run" and "tests ran and wrote nothing" are different facts.
   */
  formativeOutcomes?: FormativeOutcome[];
  /** How the mortal received the bond. Absent on legacy-path records. */
  bondReception?: BondReception;

  // ── Hunger resonance (THR-1213 slice 2, additive) ──
  /**
   * Why this god got these formative tests. Absent when the deal was made
   * without a lens (a caller with neither identity nor spheres).
   */
  dilemmaSelection?: DilemmaSelectionRecord;
}

/**
 * The inspectable record of a resonance-scored deal.
 *
 * Dilemma selection runs inside the Meet-The-First flow, not the tick loop, so
 * there is no trace to emit and nothing to register with the trace buffer. This
 * record is the deliberate substitute (NFP #2): it answers "why did this god get
 * these tests" from state that already persists on the thread edge, readable via
 * `window.__DEBUG.getMeetingState()`.
 */
export interface DilemmaSelectionRecord {
  /** The lens hunger that scored the deal. Absent on the stub/identity-less lens. */
  hungerId?: HungerId;
  /** One entry per filled slot, in deal order. */
  slots: ReadonlyArray<{
    templateId: string;
    /** Resonance score of the winner, jitter excluded. */
    score: number;
    /** How many candidates it beat. */
    poolSize: number;
    /** The variety valve fired for this slot — the *least* resonant was taken. */
    antiResonance: boolean;
  }>;
}

// ─── Spark Investment Options (Step 3) ────────────────────────────

/**
 * An investment option shown in Step 3 — the god steers the mortal's path.
 */
export interface SparkInvestmentOption {
  /** Unique ID */
  id: string;
  /** Display text */
  text: string;
  /** Which reach this investment boosts */
  reach: ReachDomain;
  /** Trait seed from this investment */
  traitSeed?: string;
}

// ─── Output: Created Agent ────────────────────────────────────────

/**
 * The final output of a completed meeting encounter.
 * Used to create the agent node and thread edge.
 */
export interface MeetingEncounterResult {
  /** Generated agent name */
  name: string;
  /** Narrative archetype ID */
  archetypeId: string;
  /** Culture ID */
  cultureId: string;
  /** Final axiological profile */
  axiologicalProfile: AxiologicalProfile;
  /** Final reach capabilities */
  reachCapabilities: Record<ReachDomain, number>;
  /** Primary reach */
  primaryReach: ReachDomain;
  /** Secondary reach */
  secondaryReach: ReachDomain;
  /** Sphere alignment */
  sphere: SphereName;
  /** Cooperation strategy */
  cooperationStrategy: CooperationStrategy;
  /** All founding gate tags */
  foundingGateTags: string[];
  /** Narrative trait seeds (from dilemmas + spark) */
  traitSeeds: string[];
  /** Flavor choices */
  flavorChoices?: FlavorChoices;
  /** Explicit portrait selected during the meeting flow, if one was authored */
  portraitAssetPath?: string;
  /** Who the First is drawn as — lands on the node as `gender` (THR-1712). */
  gender?: MeetingCandidateGender;
  /** What this person did before the god found them, copied from the chosen candidate (THR-1982).
   *  Optional for saved meetings and fixtures that predate it. */
  trade?: { role: NpcRole; word: string };
  /** The vignette this candidate was drawn from (THR-1982). */
  vignetteId?: string;
  /** Appearance PRNG seed */
  appearanceSeed: number;
  /** The full meeting choice record (persisted on thread edge) */
  meetingChoiceRecord: MeetingChoiceRecord;
  /** Location ID where the agent was created */
  locationId: string;

  // ── Nudge conversion (THR-868, additive) ──
  /**
   * Starting quintessence after formative-test scarring, already floor-clamped.
   * Absent means "unscarred" — `createAgentFromMeeting` leaves the property off
   * the node and the existing `QUINTESSENCE_DEFAULT` fallback applies, so the
   * legacy path is byte-identical to before.
   */
  startingQuintessence?: number;
  /** How the mortal received the bond, for the thread edge. */
  bondReception?: BondReception;
  /**
   * The resolved bond test, whole (THR-1714) — read by `createAgentFromMeeting`
   * to emit `meeting.bond_resolved`. Not persisted: the thread edge keeps only
   * `bondReception`. The formative outcomes ride on
   * `meetingChoiceRecord.formativeOutcomes`, which already carries them.
   */
  bondOutcome?: BondOutcome;
}

// ─── Dilemma Resonance & Lens Overlay (Enriched Templates) ──────

/**
 * Tags that allow a dilemma to be scored for resonance against the
 * AscendantLens. Used by the dilemma selector to pick the most
 * narratively fitting dilemmas for a given god.
 */
export interface DilemmaResonanceTags {
  /**
   * Core emotional registers of this dilemma (e.g. 'loss', 'ambition').
   *
   * This is the channel hunger resonance scores against (THR-1213 slice 2):
   * `emotionalRegister ∩ hunger.dilemmaResonanceTags`. The retired
   * `hungerResonance` field held bare hunger *ids* and was compared against
   * theme *tags* — disjoint vocabularies, zero fires across all 167 shipped
   * dilemmas ever (THR-1158). One tag space, one comparison.
   */
  emotionalRegister: readonly ResonanceTag[];
  /** Drive tags this dilemma resonates with */
  driveResonance: readonly ResonanceTag[];
  /** Tags that make this dilemma a poor fit (negative scoring) */
  incompatibleWith: readonly string[];
}

/**
 * An enriched dilemma template with resonance scoring data.
 * Extends the base DilemmaTemplate with the data needed for the
 * Meet The First redesign.
 *
 * THR-1318 retired the `lensOverlays` field and its `LensOverlay` shape: a
 * per-Hunger prose overlay authored for 1 of 12 Hungers on 10 of 167 dilemmas,
 * read by an engine with no production caller. The Hunger reaches the meeting
 * through `resonance` — which dilemmas get dealt — not through a second prose
 * channel almost no god could see.
 */
export interface EnrichedDilemmaTemplate extends DilemmaTemplate {
  /** Resonance tags for scoring against the AscendantLens */
  resonance: DilemmaResonanceTags;
  /** Visual/thematic tags for art direction */
  artTags: readonly string[];

  // ── Nudge conversion (THR-868, additive) ──
  //
  // Data-presence branching: a template carrying `test` renders as a formative
  // test; one without it renders the legacy choice scene. Per-template and
  // reversible — no flag day, mirroring the WS5 migration.
  /** Present once this template has been converted to a formative test. */
  test?: FormativeTest;

  /**
   * Threading-rite variant lines (THR-1754). The rite plays a meeting test on a
   * mortal the god has just threaded, who can feel the thread; a line that
   * assumes a stranger who does not know the god is there gets a rite variant
   * here rather than an edit of the meeting text.
   */
  riteText?: DilemmaRiteText;
}

/** Rite-only replacements for a meeting test line (THR-1754). Absent field = the meeting line stands. */
export interface DilemmaRiteText {
  readonly godVoice?: string;
  readonly setup?: string;
}

// ─── Formative & Bond Tests (THR-868, WS6) ───────────────────────────

/**
 * A nudge card in the meeting, extending the WS0 `StepNudge` **structurally**.
 *
 * Deliberately declared here and not as a field on `StepNudge` itself: that type
 * lives in `src/types/unifiedAction.ts`, which 278 files import. Structural
 * compatibility means the whole WS2 hand pipeline (`buildNudgeHand`,
 * `collectNudgeModifiers`, `selectActiveRider`, `useNudgeHand`, `nudgeCommit`)
 * consumes these unchanged, with no high-impact file edited.
 */
export interface MeetingStepNudge extends StepNudge {
  /**
   * Which pole of the test's value pair this card pulls toward. `'a'` is the
   * first-named pole of the `ValuePair` (the positive direction in
   * `AxiologicalProfile`), `'b'` the second.
   *
   * Absent on cards that shift the odds without arguing for an outcome — a hand
   * of only those gets pure fate, which is a legitimate way to play.
   */
  readonly poleLean?: 'a' | 'b';
}

/**
 * A formative test — a defining moment happening **now**, while the god's
 * attention rests on the mortal (Christian, grill verdict 13: present-tense
 * trials; the "unset weave" framing was rejected and must not be reintroduced).
 *
 * The player never picks which way the moment goes. They lean the odds; fate
 * resolves the band; the band writes the pole.
 */
export interface FormativeTest {
  /** The value pair this moment is about. */
  readonly valuePair: ValuePair;
  /** ≤4 words — what is actually at stake. */
  readonly purposeLine: string;
  /** Authored 0–1. Rendered only as a difficulty word, never as the number. */
  readonly difficulty: number;
  /** 2–4 authored for/against lines. The cause lives in the sentence. */
  readonly factorLines: readonly StepFactorLine[];
  /** The hand — 4–8 cards, ≥1 sphere-less common option. */
  readonly nudges: readonly MeetingStepNudge[];
  /** Prose per resolved band, keyed by which pole the band wrote. */
  readonly bandProse: FormativeBandProse;
}

/**
 * Band prose for a formative test, in the five slots the plan specifies.
 *
 * Keyed by *what happened to the soul* rather than by raw band, because the same
 * band writes a different pole depending on how the hand leaned — the prose has
 * to follow the pole, not the roll.
 */
export interface FormativeBandProse {
  /** Clean resolution into pole `a`. */
  readonly cleanA: string;
  /** Clean resolution into pole `b`. */
  readonly cleanB: string;
  /** The moment lands only partly — tempered shift. */
  readonly tempered: string;
  /** The moment broke the other way, into pole `a`. */
  readonly brokenIntoA: string;
  /** The moment broke the other way, into pole `b`. */
  readonly brokenIntoB: string;
}

/**
 * The bond test — the climax. The mortal senses the god reaching for them, and
 * fate decides how that lands.
 *
 * One universal template rather than a pool: this beat happens exactly once per
 * run and closes the flow, so variety comes from the sphere-flavored hand and
 * the per-hunger god-voice line, not from template selection.
 */
export interface BondTest {
  readonly id: string;
  /** Register-compliant setup — the moment of reaching, in plain language. */
  readonly setup: string;
  /** ≤4 words. */
  readonly purposeLine: string;
  /** Authored 0–1. */
  readonly difficulty: number;
  readonly factorLines: readonly StepFactorLine[];
  /** 6–8 sphere-flavored cards, ≥4 spheres covered, ≥1 common. */
  readonly nudges: readonly MeetingStepNudge[];
  /** Per-hunger god-voice framing. Keyed by hunger id. */
  readonly godVoiceByHunger: Readonly<Record<string, string>>;
  /** Fallback god-voice line for a hunger with no authored variant. */
  readonly godVoiceFallback: string;
  /** Prose and trait seed per reception band. */
  readonly receptions: Readonly<Record<BondReception, BondReceptionContent>>;
}

/** What a reception band writes. */
export interface BondReceptionContent {
  /** Player-facing prose for this reception. */
  readonly prose: string;
  /** Trait seed the reception grants. */
  readonly traitSeed: string;
}

// ─── Test outcomes ───────────────────────────────────────────────────

/** Net pole lean of a played hand — `'none'` means the god argued for neither. */
export type MeetingPoleLean = 'a' | 'b' | 'none';

/** The resolved result of one formative test. */
export interface FormativeOutcome {
  /** Which test in the sequence (0-indexed). */
  readonly testIndex: number;
  /** Converted template this test came from. */
  readonly templateId: string;
  readonly valuePair: ValuePair;
  /** Lean of the played hand, before fate. */
  readonly netLean: MeetingPoleLean;
  readonly playedNudgeIds: readonly string[];
  /** Resolved band from the shared ladder. */
  readonly band: StepOutcome;
  /** The pole the band actually wrote. */
  readonly writtenPole: 'a' | 'b';
  /** Signed shift applied to `valuePair` (sign is relative to pole `a`). */
  readonly shift: number;
  /** Quintessence erosion this band cost, before the floor clamp. */
  readonly quintessenceErosion: number;
  readonly essenceSpent: number;
  /** Prose slot selected for this outcome. */
  readonly prose: string;
  /**
   * Forecast tier with no cards played (THR-1714) — what the moment stood at
   * before the god spoke. Computed from the same `ResolutionInput` the band
   * rolls against, without an rng draw. Optional: outcomes from an in-flight
   * meeting that predates the field have none, and the fate line degrades.
   */
  readonly baseForecastTier?: ForecastTier;
  /** Forecast tier with the played hand (THR-1714). Equal to base when silent. */
  readonly handForecastTier?: ForecastTier;
}

/** The resolved result of the bond test. */
export interface BondOutcome {
  readonly band: StepOutcome;
  readonly reception: BondReception;
  readonly playedNudgeIds: readonly string[];
  readonly essenceSpent: number;
  readonly prose: string;
  readonly traitSeed: string;
  /** Forecast tier with no cards played (THR-1714). */
  readonly baseForecastTier?: ForecastTier;
  /** Forecast tier with the played hand (THR-1714). */
  readonly handForecastTier?: ForecastTier;
}
