// src/types/unifiedAction.ts
import type { ReachDomain, TraitPredicate } from './traits';
import type { SphereName, CreationSphereName, HexCoord, LocationSubtype } from './index';
import type { OmenCategory, EmittedOmenScope } from './omen';
import type { ActorType } from './graph';
import type { ValuePair, MotivationPoles } from './agent';
import type { GraphOp } from './graphOp';
import type { TargetCategory } from './targetContext';
import type { ControlSpec } from './controlEffect';
import type { RarityTier } from './rarity';
import type { AttentionTier } from './attention';
import type { NpcRole } from './npc';
import type { RewardPoolRecipe } from './attachments';
import type { EncounterChoiceMemory, EncounterSupportBinding, EncounterSupportBundle, EncounterType } from './encounter';
import type { ClearanceGateConfig } from './contentShells';
import type { EffectPredicate } from './effects';
import type { EncounterForeshadowingDefinition } from './foreshadowing';
import type { AmbitionPriority } from './ambition';
import type { RelocationDestination } from './movement';
import type { NudgeCardTypeId } from '../data/nudge-card-library';
import type { ContentTag } from '../data/content-tags';
import type { ContentQuery } from './contentQuery';
import type { FightRole } from './fight';

export type ActionScale = 'cosmic' | 'regional' | 'local' | 'personal';
export type ActionSource = 'agent' | 'player' | 'system';

// ─── Layer Revelation ────────────────────────────────────────────────────────

/** The four narrative layers a hex can reveal independently. */
export type NarrativeLayer = 'land' | 'soul' | 'people' | 'ruins';

/** Per-layer revelation state for a single hex. */
export type HexRevelation = Record<NarrativeLayer, boolean>;

/** All narrative layers, for iteration. */
export const NARRATIVE_LAYERS: readonly NarrativeLayer[] = ['land', 'soul', 'people', 'ruins'];

/** Create a default (all unrevealed) HexRevelation. */
export function createDefaultHexRevelation(): HexRevelation {
  return { land: false, soul: false, people: false, ruins: false };
}
export type StepFailBehavior = 'fail_action' | 'continue_weakened';

/**
 * Compatibility payload carried forward from legacy encounter authoring.
 * Phase 5 uses this to preserve reward cadence and promotion hooks while
 * the runtime moves fully onto unified actions.
 */
export interface ActionStepOutcomeMetadata {
  readonly rewardPool?: RewardPoolRecipe;
  readonly tierPromotionEligible?: boolean;
  readonly reputationDelta?: number;
  /**
   * THR-783 — aftermath effects applied when *this* outcome side fires, dispatched
   * through the same {@link applyEncounterAftermathReaction} the reaction path uses,
   * so the full effect vocabulary is authorable per step rather than only per
   * encounter. Read symmetrically: declare it on `successMetadata` to mark a win,
   * on `failureMetadata` to mark a loss.
   *
   * Note the outcome-band split is `isStepSuccess`, which counts `near_miss` as
   * success — a near miss therefore does *not* fire `failureMetadata.effects`.
   *
   * Supersedes the never-declared, never-read `onFailureEffects` key that the
   * THR-101 tavern migration authored in place of the legacy `appliesWound` flag:
   * five sites named an effect nothing consumed, so a lost brawl marked no one.
   */
  readonly effects?: readonly EncounterAftermathReactionEffect[];
}

// ─── Structured Intelligence ────────────────────────────────────────────────

/** Category of intelligence record held by an agent. */
export type IntelligenceCategory =
  | 'shrine_location'
  | 'agent_network'
  | 'trade_route'
  | 'military_position'
  | 'political_secret'
  | 'cultural_knowledge';

/**
 * A queryable intelligence record held by an agent — structured knowledge
 * gained through encounter aftermath that future encounters can reference.
 *
 * Intelligence records live on GameState.intelligenceRecords (not on graph nodes)
 * so they are queryable without graph traversal.
 */
export interface IntelligenceRecord {
  readonly recordId: string;
  readonly category: IntelligenceCategory;
  /** Human-readable label for what this intelligence represents. */
  readonly label: string;
  /** Narrative description of what is known. */
  readonly detail: string;
  /** Geographic relevance — which region this intelligence is about. */
  readonly targetRegion?: string;
  /** Specific entity this intelligence concerns. */
  readonly targetEntityId?: string;
  readonly sourceEncounterId: string;
  /** Agent who holds this intelligence. */
  readonly agentId: string;
  readonly acquiredTick: number;
  /** Reliability 0-1; how trustworthy this intelligence is. */
  readonly reliability: number;
}

// ─── Hidden Marks ───────────────────────────────────────────────────────────

/** Category of concealed consequence placed on an agent. */
export type HiddenMarkCategory =
  | 'betrayal'
  | 'debt'
  | 'secret_knowledge'
  | 'concealed_action'
  | 'forbidden_contact'
  | 'soul_diminishment'
  | 'mystical_contract'
  | 'reputation_note'
  | 'divine_favor';

/**
 * A persistent hidden mark on an agent — a concealed consequence that can be
 * queried by future encounters and revealed through investigation.
 *
 * Marks live on GameState.hiddenMarks (not on graph nodes) so they are
 * queryable without graph traversal.
 */
export interface HiddenMark {
  readonly markId: string;
  readonly category: HiddenMarkCategory;
  /** Severity 0-1; affects reveal likelihood in future encounters. */
  readonly severity: number;
  /** Human-readable description of what the mark represents. */
  readonly label: string;
  readonly sourceEncounterId: string;
  readonly placedTick: number;
  readonly targetAgentId: string;
  /** Encounter families that can trigger reveal checks (prefix-matched). */
  readonly revealFamilies?: readonly string[];
}

/**
 * A dream-sent urge planted on one mortal, tilting their *own* next decision.
 * The Compulsion card's world change (THR-886).
 *
 * **Per-agent, where an omen is per-hex** — that difference is the whole card.
 * An omen stains a place and bends whoever walks through it; a compulsion is
 * addressed to a person and travels with them. So this cannot reuse
 * `state.emittedOmens`, and `derivePlantedCompulsionEncounterBias` keys on
 * `targetAgentId` where the omen path keys on hex distance.
 *
 * It expires rather than being consumed on use. The card's printed line says
 * "shaping the mortal's *next* decision", and a short `expiresTick` says that
 * without making the scoring path — a read — start writing state, which would
 * also burn the urge on decisions the strategic-candidate override later
 * overturns.
 */
export interface PlantedCompulsion {
  readonly compulsionId: string;
  /** The mortal the urge is addressed to. Never a hex, never a region. */
  readonly targetAgentId: string;
  /**
   * Encounter types the urge leans toward, and (negatively) away from —
   * the same authoring shape omen templates already use for `encounterBias`,
   * so a content author meets one vocabulary rather than two.
   *
   * Keyed on the closed {@link EncounterType} union rather than `string`, so a
   * misspelled type is a compile error instead of a card that silently does
   * nothing — which is the precise defect THR-886 exists to end.
   */
  readonly encounterBias: Partial<Record<EncounterType, number>>;
  /** Short prose; surfaces in the chronicle so the tilt is visible, not silent. */
  readonly narrativeHook?: string;
  readonly sourceEncounterId: string;
  readonly sourceReactionId: string;
  readonly plantedTick: number;
  readonly expiresTick: number;
}

export type EncounterAftermathChangeKind =
  | 'growth'
  | 'trait'
  | 'item'
  | 'reputation'
  | 'faction_reputation'
  | 'reputation_tally'
  | 'shell_state'
  | 'future_hook'
  /** THR-1936 — a mortal's Means moved (an `economy_shift` on `means`). */
  | 'economy';

export type EncounterAftermathChangePolarity = 'gain' | 'loss' | 'mixed' | 'info';

/**
 * THR-1004 — one game concept named inside an aftermath change's `detail`.
 *
 * The UI Law says every game concept rendered to the player carries its image,
 * its tooltip, and its link where a page exists. A surface cannot honour that
 * by reading English, so the producer of the sentence declares what it named.
 *
 * All three presentation fields are optional and independent: a reach has a
 * tooltip and no page, a faction has all three, an item has a visual and no
 * tooltip. Fail-open (NFP #4) — a concept the surface cannot decorate still
 * renders as plain text rather than vanishing.
 */
export interface EncounterAftermathConceptRef {
  /** The exact substring of `detail` this concept occupies. */
  readonly text: string;
  /** Tooltip concept id (`reach.star`, `ui.standing`, …) when one resolves. */
  readonly tooltipId?: string;
  /** Graph node id behind the concept, when the entity has a page to open. */
  readonly entityId?: string;
  /**
   * What this concept *is*. Two consumers read it, each fail-open (NFP #4):
   * the chip's **link** routes by it, and the chip's **icon** is resolved from
   * it where an entity-visual family exists. Absent ⇒ neither is drawn.
   *
   * Deliberately narrower than `EntityVisualKind`: only these name things the
   * aftermath can produce. A trait is a concept, not an entity with art — it
   * takes a tooltip and no tile rather than a wrong one.
   *
   * **`attachment` is the one member with a page and no tile (THR-1120).** The
   * consequence of an ending is routinely a granted attachment — a condition, a
   * blessing, a curse, a bestowed power — and until this member existed the chip
   * could name that grant and never reach it. It carries no entity-visual family
   * because an attachment's art lives on its own template node and
   * `AttachmentDetailView` draws it; `resolveIcon` therefore skips this kind
   * rather than resolving a wrong one, which the `EntityVisualKind` union
   * enforces at compile time.
   *
   * `entityId` for an `attachment` is the **template** node id, never a granted
   * instance: the grant is written by the reaction's effects, which apply after
   * the player picks — at which point the veil closes. What the chip can honestly
   * link is the thing being granted, not a node that does not exist yet.
   *
   * **`location` (THR-1172)** names a place by its location node id — a place the
   * ending moved someone to, opened a road to, or set a standing welcome at.
   * Unlike `attachment` it *does* carry an entity-visual family, so a chip
   * naming one draws the place's tile as well as routing to its sheet. The
   * instance is minted per world, so an author reaches for it through an anchor
   * sentinel rather than a literal id, exactly as they do for a faction.
   */
  readonly visualKind?: 'agent' | 'faction' | 'artifact' | 'companion' | 'attachment' | 'location' | 'area';
  /** Display name for the visual's alt text and fallback tile. */
  readonly visualName?: string;
}

/**
 * THR-1082 — the four story-first consequence categories.
 *
 * These replace the six *display* kinds (`EncounterStageConsequenceKind`) as the
 * player-facing taxonomy. The wire `kind` union above is untouched: it says what
 * the engine changed, this says what the change *means to the character*.
 *
 * - `scar` — what the trial cost them, on body or spirit.
 * - `bond` — who now stands with or against them.
 * - `boon` — what they earned, and why.
 * - `path` — a way that has opened **and that the engine now tracks**.
 *
 * **UI Law 56 (THR-1141) binds every member, and `path` most of all.** A chip may
 * only report state a write actually produced. `path` was the category that
 * invited the breach, because a way opening reads as atmosphere: the Unsafe
 * Bridge shipped `PATH · THE RIVER CROSSING` on a band whose only reaction had
 * `effects: []`, so the player was told a route existed that nothing in the
 * simulation had ever heard of. A `path` is a route learned (an `intelligence`
 * record), an offer that will come round again (an `encounter_seed`), or a door
 * a later system can open — never the sentence alone. Prose belongs in the
 * band's `overview`, which promises nothing and is the right home for a mood.
 *
 * There is deliberately no fifth "everything else" member: a bucket named that
 * can never be story-legible, which is why MARK was retired. An unclassifiable
 * change folds by polarity instead (see `buildAftermathConsequences.ts`).
 */
export type EncounterAftermathCategory = 'scar' | 'bond' | 'boon' | 'path';

/**
 * THR-1082 — which way the state moved, stated rather than inferred from prose.
 * `opens` is PATH's direction: a way opening has no gain/loss axis.
 */
export type EncounterAftermathDirection = 'gain' | 'loss' | 'opens';

/**
 * THR-1082 — a banded magnitude as *data*, so the surface can draw it.
 *
 * `band` is an **ascending rung index**: 0 is the faintest rung of the named
 * ladder, `length - 1` the strongest. Note this is the reverse of the literal
 * array order in `engine/aftermathWords.ts`, where ladders are declared
 * highest-first so `bandWord` can read them top-down. Ascending is the order a
 * display wants ("bigger index, bigger cluster"), so the conversion happens once
 * at the producer rather than at every consumer.
 *
 * The raw delta is not carried here and never should be — it stays on the trace
 * (Law 13). This is the banding the words were already built from, kept instead
 * of being thrown away once the sentence was assembled.
 */
export interface EncounterAftermathMagnitude {
  /**
   * THR-2258 — `mandate` is the two-rung deed ladder (0 ordinary, 1 strong at
   * `MANDATE_DEED_STRONG_POINTS`), so the row's cluster reads one value.
   */
  readonly ladder: 'growth' | 'reputation' | 'tally' | 'mandate';
  readonly band: number;
  /**
   * THR-1467 — the raw quantity `band` was computed from. **Designer data: it
   * is never rendered**, and the words-never-numerals gate (THR-1004) still
   * reads `detail`, which is built from the band's *word*.
   *
   * It exists because a band cannot be re-derived once it is banded, and two
   * changes to the same quantity in one encounter have to combine on the raw
   * amount before they band. Snow on the Pass is the motivating case: both its
   * steps are Stone, so both grew the same reach, and re-banding `0.4 + 0.4` is
   * arithmetic the band index cannot do (`▲▲` + `▲▲` is not `▲▲▲▲`).
   *
   * Optional, so every producer that never combines keeps shipping the pair it
   * always did (NFP #6).
   */
  readonly raw?: number;
}

/**
 * THR-1082 — how much narrative weight a derived change carries.
 *
 * The surface renders `incidental` changes as a compact icon-first row (tag +
 * delta cluster, sentence demoted to the tooltip) and `beat` changes as a full
 * chip with its sentence. The distinction is the producer's to make because only
 * the producer knows whether anything notable happened: a capability that merely
 * drifted upward is incidental, the same capability *crossing a tier* is a beat.
 *
 * Absent ⇒ `beat`. Authored consequences never set this: an author who wrote a
 * sentence meant it to be read.
 */
export type EncounterAftermathStoryWeight = 'incidental' | 'beat';

/**
 * Which ending a row or an answer belongs to. An ending shared by a win and a loss
 * kept answers written for one of them ("The rank is earned") on both; a tagged one
 * shows only on its own side. Absent: true on both.
 */
export type AftermathEnding = 'won' | 'lost';

export interface EncounterAftermathChange {
  readonly id: string;
  readonly endsIn?: AftermathEnding;
  readonly kind: EncounterAftermathChangeKind;
  readonly title: string;
  readonly detail: string;
  readonly polarity: EncounterAftermathChangePolarity;
  readonly actorId?: string;
  readonly actorName?: string;
  /**
   * THR-1004 — the game concepts `detail` names, declared by whoever built the
   * sentence.
   *
   * Optional, and usually absent on authored changes: the narrative linker runs
   * on `detail` unconditionally, so an entity it can scan for is already
   * reachable without being declared here. What this field adds is the *derived*
   * vocabulary no scan can find — a reach name, a standing tier, a reward — and
   * a segment the linker already claimed is left alone, because its entity link
   * is the richer one.
   *
   * THR-1053 corrected this comment's earlier claim that the field is simply
   * "absent on authored changes". That was written before {@link stateNoun}
   * existed (THR-1164) and read as though a chip need declare nothing at all. It
   * must declare *an* anchor — `stateNoun` for the state that changed, or this
   * field — and the Composition Contract enforces exactly that pair. Which one
   * is the author's call, and matches how the surface resolves: `stateNoun`
   * drives the tile, `concepts` is its fallback.
   */
  readonly concepts?: readonly EncounterAftermathConceptRef[];
  /**
   * THR-1082 — the structured half of a consequence, all optional and additive.
   *
   * Before this, a producer computed the state noun, the direction and the
   * magnitude, spent them on an English sentence, and handed the surface a
   * finished string — so the chip could not draw an icon, an arrow or a
   * cluster, because none of them existed as data any more. These fields keep
   * that structure alive to the surface. The sentence is still built and still
   * shipped: on a derived chip it becomes the tooltip and the aria text, which
   * is what keeps THR-1004's numeral gate a real gate.
   *
   * Every field is optional, so all pre-existing authored content renders
   * exactly as it did (NFP #6) — the adapter derives `category` from
   * `kind` + `polarity` when the producer declared none.
   */
  readonly category?: EncounterAftermathCategory;
  /**
   * THR-2095 — the change dealt harm (a reward draw that landed a `#negative`
   * attachment, or a bad-outcome flip). The adapter folds it to SCAR with cost
   * polarity whatever its wire kind or declared polarity, so a wound can never
   * render as a BOON ▲. Absent on every other change (NFP #6).
   */
  readonly harmful?: boolean;
  /**
   * The one concept that *is* the changed state — the reach that grew, the
   * faction whose measure moved, the item that changed hands. Distinct from
   * `concepts`, which decorates the sentence: this one drives the icon tile and
   * the `CATEGORY · NOUN` tag.
   */
  readonly stateNoun?: EncounterAftermathConceptRef;
  readonly direction?: EncounterAftermathDirection;
  readonly magnitude?: EncounterAftermathMagnitude;
  readonly storyWeight?: EncounterAftermathStoryWeight;
  /**
   * Authored chips only — the clause naming *why* this happened, drawn from the
   * scene. Rendered before the change ("Caught at the rail by a passing
   * wanderer — Jorun walks with her now"). Enriched like `detail`.
   */
  readonly causeClause?: string;
  /**
   * THR-1553 — an `opens` change's own word, drawn beside the ◆ marker in place
   * of the default "a way opens". A slain beast is a changed world object, not
   * a way opening, so the fight's PATH chips say *slain*, *cleared* or the
   * clock word instead. Ignored on `gain` / `loss`; absent, every existing PATH
   * chip keeps its label (NFP #6).
   */
  readonly deltaLabel?: string;
  /**
   * THR-1606 — whose state this change is, when it is not the action's actor.
   *
   * A player cast's graph-ops write to its *target*, not to the god who cast
   * it; `snapshotTargetChanges` records those writes with this set to the
   * target's id. Absent on every actor-side change (NFP #6). The receipt reads
   * it to name who changed, and keeps a target-side change from promoting the
   * receipt to its modal tier: the change rides the toast with a chip.
   */
  readonly subjectId?: string;
  /**
   * THR-1968 — on an `economy` change only: the quantity that moved (`means` for a
   * mortal's purse; `prosperity`, `unrest`, `staple` or `lane` for a place).
   * Absent on every other kind (NFP #6).
   */
  readonly economyQuantity?: 'means' | 'prosperity' | 'unrest' | 'staple' | 'lane' | 'land';
  /**
   * THR-1968 — on an `economy` change only: true when the move crossed a band (the
   * detail names the new word), false when it stayed inside one (the detail names
   * only the direction). A crossed target-side change opens the receipt dialog.
   */
  readonly crossed?: boolean;
}

// ─── World-shaping aftermath supporting types (THR-115) ─────────────────────

export type ArtifactTier = 'common' | 'shaping' | 'legendary';
export type ArtifactCategory = 'weapon' | 'talisman' | 'relic' | 'tome' | 'vessel' | 'key' | 'mundane';

export type FactionMemberSelection =
  | { readonly kind: 'all_matching_trait'; readonly traitId: string }
  | { readonly kind: 'within_radius'; readonly hexCol: number; readonly hexRow: number; readonly radius: number }
  | { readonly kind: 'by_reputation_below'; readonly threshold: number }
  | { readonly kind: 'by_reputation_above'; readonly threshold: number }
  | { readonly kind: 'explicit_ids'; readonly agentIds: readonly string[] }
  | { readonly kind: 'random_sample'; readonly fraction: number }
  /** THR-1957 — members whose observed residence resolves to this place-tier Location. */
  | { readonly kind: 'resident_of'; readonly locationId: string };

/**
 * Resolved target for a multi-target aftermath effect.
 * `actor_fallback` means no explicit target was supplied and the action actor was used.
 */
export type AftermathTarget =
  | { readonly kind: 'agent'; readonly id: string }
  | { readonly kind: 'faction'; readonly id: string }
  | { readonly kind: 'sublocation'; readonly id: string }
  /**
   * A place — hex, settlement or waypoint (THR-1143). All three are `location`
   * nodes, so "the pass" and "the town" are the same target kind; `sublocation`
   * stays a distinct member because it is resolved by a different sentinel rule
   * (a location *inside* a location), not because it is a different node type.
   */
  | { readonly kind: 'location'; readonly id: string }
  | { readonly kind: 'actor_fallback' };

/**
 * THR-2023 — settle a debt before its term: the oldest live `relates_to` debt owed to
 * the creditor is removed. `paid` — the debtor pays `DEBT_REPAY_MEANS`; `written_off` —
 * the debt is struck and no coin moves. The creditor's gain is authored as its own
 * `economy_shift` row, never inside the settle, so the coin is counted once. Debts only:
 * a favour (`owes_favor`) is never touched. Applier: `settleDebt` (`engine/debtSettle.ts`).
 */
export interface DebtSettleEffect {
  readonly kind: 'debt_settle';
  /** Who is owed. Sentinel-bound; default `$actor`. */
  readonly creditorAgentId?: string;
  /** Optional: settle only a debt this agent owes. Unset = any debtor. */
  readonly debtorAgentId?: string;
  readonly settlement: 'paid' | 'written_off';
  readonly when?: EffectPredicate;
}

export type EncounterAftermathReactionEffect =
  | {
    readonly kind: 'reputation_score';
    /** @deprecated Use targetAgentId instead. Kept for backward compatibility. */
    readonly actorId?: string;
    readonly delta: number;
    /** Direct the rep change at a specific agent (not the actor). */
    readonly targetAgentId?: string;
    /** Direct the rep change at a faction node. */
    readonly targetFactionId?: string;
    /** Optional predicate gate — effect skips if predicate evaluates false (THR-116). */
    readonly when?: EffectPredicate;
  }
  | {
    readonly kind: 'reputation_tally';
    /** @deprecated Use targetAgentId instead. Kept for backward compatibility. */
    readonly actorId?: string;
    readonly key: string;
    readonly delta: number;
    /** Direct the tally change at a specific agent (not the actor). */
    readonly targetAgentId?: string;
    /** Direct the tally change at a faction node. */
    readonly targetFactionId?: string;
    /** Optional predicate gate — effect skips if predicate evaluates false (THR-116). */
    readonly when?: EffectPredicate;
  }
  | {
    readonly kind: 'recent_event';
    readonly eventType?: 'narrative' | 'ripple_consequence';
    readonly message: string;
    readonly significance?: number;
    /**
     * Fan-out: record this event in each listed witness's recentEvents as well.
     * The actor always records implicitly; duplicates are de-duped.
     */
    readonly witnessAgentIds?: readonly string[];
    readonly when?: EffectPredicate;
  }
  | {
    readonly kind: 'encounter_seed';
    readonly encounterFamily?: string;
    readonly templateId?: string;
    /**
     * The sequel named by kind and tags instead of by literal id (THR-1488).
     *
     * The third and preferred operand. `templateId` names one template and breaks
     * when it is renamed; `encounterFamily` names an *id prefix*, which is the same
     * rot one level up — measured 2026-09-12, **41 of the 51 families the corpus
     * authors match zero templates**, and every one of those seeds has been quietly
     * withering since it was written. A query names the family the way the codex
     * says it (`tags: ['#circle_errand']`), so a renamed or newly authored member
     * joins the family by carrying the tag.
     *
     * Resolution order at fire time is `templateId` → `query` → `encounterFamily`,
     * so a seed may carry a literal *and* a query and the literal wins — which is
     * what lets a migration land the query beside the id and remove the id after a
     * release. An empty resolution is the family path's existing withered-narrative
     * fail-soft, never a throw; `check:encounter` is what makes it not happen.
     */
    readonly query?: ContentQuery;
    readonly targetAgentId?: string;
    readonly delayTicks: number;
    readonly priority?: number;
    readonly seedLabel: string;
    /**
     * Set when the label is true of any scene the `query` may draw ("the guild has work for
     * {actor}"). A query draws a whole family, so a label that names one story (a deed
     * contested again) is not shown over whatever errand came up.
     */
    readonly labelFitsFamily?: boolean;
    /**
     * THR-697 (Slice D) — opt-in scene-context inheritance. When true, the planting
     * site copies the source action's `targetId` and `supportBindings` onto the seed so
     * the follow-up encounter stars the same people (see `PendingEncounterSeed`). Default
     * false: the follow-up self-targets (today's behavior).
     */
    readonly inheritContext?: boolean;
    /**
     * THR-1479 — the seed is an **appointment**: it fires at a named place inside a
     * window after its due tick, and converts to the `missed` branch when the mortal
     * is not there. `locationId` takes `$here` (the place the scene happens at) or
     * `$cast:<key>`; `counterpartyId` takes `$cast:<key>`. `dueTick` is authored as
     * ticks-from-plant (the seed's own `delayTicks` is the due delay); the planter
     * stores the absolute tick. The only lawful way to write a place-and-time
     * promise in prose (prose rule 7b's one exception).
     */
    readonly appointment?: AppointmentBlock;
    readonly when?: EffectPredicate;
  }
  | {
    /**
     * THR-1082 — an authored shift in the target's quintessence: the "loss of
     * confidence" shape of consequence, where what the trial cost was existential
     * rather than material.
     *
     * The engine has moved quintessence since TB-075, but only ever *itself* —
     * overchannel, encounter failure, doom. No encounter could author the shift
     * as a consequence of its own fiction, so a scene that should have shaken
     * someone had to spend a reputation delta or an item instead. This member
     * closes that gap and reuses the existing write path exactly: the effect
     * queues a `QuintessenceEvent` onto `pendingQuintessenceEvents`, and
     * `phaseQuintessence` applies it next tick with all its clamping, dissolution
     * checks and loss-prevention intact.
     *
     * Surfaces as a SCAR when negative and a BOON when positive. Never renders a
     * number — `delta` is designer data and stays on the trace (Law 13).
     */
    /**
     * THR-1936 — move a mortal's Means (their `wealth`, 0–100) through the one funnel,
     * `bankWealth`. Authored in a template's outcome table (`outcomeEffects`) so the
     * money is written once, at the roll, by band. A loss on a mortal already below
     * Getting by is scaled by `MEANS_POOR_LOSS_SCALE`. Never writes `wealth` through
     * `update_node`, which neither clamps nor stamps a reason.
     *
     * THR-1953 (S3) widens `quantity` to the world, each on its own scale with its own
     * named steps (`ECONOMY_SHIFT_STEPS`, `economy-shift-constants.ts`):
     *
     * - `prosperity` / `unrest` — a settlement's 0–100 scalar; `targetLocationId`
     *   (default: the settlement the actor stands in, `$here`).
     * - `stock` — the quantities of `good` at that settlement (0–100 abundance): a
     *   resource id, `'staple'` (every staple, as the harvest verbs do) or `'deposit'`
     *   (the mined goods, `STOCK_DEPOSIT_GOODS`). Staple amounts come from `harvestStockAmount(band)`.
     * - `lane_volume` — the encounter's own lane ({@link UnifiedAction.laneEdgeId},
     *   THR-2046), else the busiest `trades_with` lane at that settlement (the anchor
     *   lane, as a toll or a sabotage reads it). An encounter never severs a lane.
     * - `lane_threat` (THR-2046) — `+1` marks that lane threatened (it clears itself after
     *   `ENCOUNTER_THREAT_CLEAR_TICKS`), `-1` clears it; a blockaded lane is never cleared.
     * - `lane_toll` (THR-2046) — `+1` strikes a toll on that lane (`controlledBy`) for the
     *   faction holding the town, else the acting mortal; never strips a mortal holder.
     * - `purse` — a faction's treasury, through `applyTreasuryDelta`; `targetFactionId`
     *   required (`$realm`, `$cast:<key>`, a definition id or a node id).
     */
    readonly kind: 'economy_shift';
    readonly quantity: 'means' | 'prosperity' | 'unrest' | 'stock' | 'lane_volume' | 'purse' | 'lane_threat' | 'lane_toll';
    /** Signed, on the quantity's own scale; use the named steps (`MEANS_STEP` …, `ECONOMY_SHIFT_STEPS`). */
    readonly amount: number;
    /** THR-1953 — the settlement a world quantity lands on. Accepts `$here` / `$target`. */
    readonly targetLocationId?: string;
    /** THR-1953 — the faction whose purse a `purse` shift moves. Accepts `$realm` / `$cast:<key>`. */
    readonly targetFactionId?: string;
    /** THR-1953 — the goods a `stock` shift moves: a resource id, `'staple'` or `'deposit'`. */
    readonly good?: string;
    /**
     * THR-1969 — move exactly one Means band instead of `amount` (author `amount: 0`).
     * `1` lands on the next band's floor; `-1` one below the current band's floor.
     * Computed at the write from the mortal's live wealth, unscaled, clamped 0–100
     * (Fortune's Favour, Ruin).
     */
    readonly bandStep?: 1 | -1;
    /**
     * Whose Means. Literal node id, `'$actor'`, `'$target'` or `'$cast:<key>'` —
     * bound by `bindAftermathSceneTargets`. Defaults to the encounter's actor.
     */
    readonly targetAgentId?: string;
    /** The source-phrase key the sheet's Means tooltip reads; defaults by sign and encounter type. */
    readonly reason?: string;
    readonly when?: EffectPredicate;
  }
  | {
    /**
     * THR-2048 — the actor holds a Place of `placeTypeId` at the site afterwards (the
     * forge they built, the claim they staked). One per site: an unheld one standing is
     * taken up (and made permanent, so a conditional mine never dissolves under its
     * holder); none standing raises one, named "{Actor}'s {nameNoun}"; one held by
     * someone else raises nothing and pays `heldElsewhereMeans` instead. Never takes a
     * holding away. Writes through `createSublocation` + `grantHolding`.
     */
    readonly kind: 'hold_place';
    /** The Place type held or raised, e.g. 'sublocation-type.forge'. */
    readonly placeTypeId: string;
    /** The noun the raised Place is named with: "{Actor}'s {noun}". */
    readonly nameNoun: string;
    /** Settlement or wild place; default the scene's own place (`$here`). */
    readonly targetLocationId?: string;
    /** When the Place stands and is held by someone else: this Means shift instead. */
    readonly heldElsewhereMeans?: number;
    readonly when?: EffectPredicate;
  }
  | {
    /**
     * THR-2077 — the town's own guild holds a town building afterwards (the mill a sealed
     * lease wins "for the fellowship"). The guild is `pickTownGuild`'s; none present writes
     * nothing. An unheld standing building is taken up; none standing is raised when a
     * building slot is free; one held by another faction stays theirs. Writes a faction →
     * Place `controls` edge with `role: 'guild_holding'`, which the purse pays dues on.
     */
    readonly kind: 'guild_hold_place';
    /** A building id from SETTLEMENT_BUILDINGS, e.g. 'mill'. */
    readonly buildingId: string;
    /** Guild affinities in preference order; default MILL_FELLOWSHIP_AFFINITIES. */
    readonly affinities?: readonly string[];
    /** The settlement; default the scene's own place (`$here`). */
    readonly targetLocationId?: string;
    readonly when?: EffectPredicate;
  }
  | {
    readonly kind: 'quintessence_shift';
    /** Negative = erosion, positive = recovery. Designer-facing only. */
    readonly delta: number;
    /** Shift a specific agent's quintessence (not the actor's). */
    readonly targetAgentId?: string;
    /**
     * Trace/debug provenance, appended to `encounter_aftermath:` so a shift is
     * attributable to the encounter that authored it. Defaults to the reaction id.
     */
    readonly source?: string;
    readonly when?: EffectPredicate;
  }
  | {
    readonly kind: 'hidden_mark';
    readonly category: HiddenMarkCategory;
    readonly severity: number;
    readonly label: string;
    readonly revealFamilies?: readonly string[];
    /** Place the mark on a specific agent (not the actor). */
    readonly targetAgentId?: string;
    readonly when?: EffectPredicate;
  }
  | {
    readonly kind: 'intelligence';
    readonly category: IntelligenceCategory;
    readonly label: string;
    readonly detail: string;
    readonly targetRegion?: string;
    readonly targetEntityId?: string;
    /** Reliability 0-1; defaults to 0.8 if omitted. */
    readonly reliability?: number;
    /** Grant intelligence to a specific agent (not the actor). */
    readonly targetAgentId?: string;
    readonly when?: EffectPredicate;
  }
  | {
    /**
     * THR-139 — Authored "the intel paid off" chronicle line.
     *
     * Fires when the actor (or `targetAgentId`) holds an intelligence record
     * matching `category` AND the action's encounter context (templateId /
     * locationId / region). The matched record's reliability band picks
     * which prose variant lands on `recentEvents` / `tickEvents` and is
     * surfaced in the chronicle.
     *
     * Closes the consumption loop: scoring, prose enrichment, resolution
     * match, and difficulty modifier all reference records passively. This
     * variant adds an authored, player-visible reference. Records are read,
     * never consumed.
     */
    readonly kind: 'intel_referenced_prose';
    /** Which intelligence category this prose is conditional on. Effect no-ops if the actor has no matching record. */
    readonly category: IntelligenceCategory;
    /**
     * Reliability-tiered prose variants. The matched record's reliability band
     * (`reliable` / `uncertain` / `dubious`) picks which line is appended to
     * `recentEvents` / `tickEvents`. Authors must supply at least `reliable`;
     * `uncertain` and `dubious` are optional and inherit upward when absent
     * (uncertain → reliable; dubious → uncertain → reliable).
     *
     * Use the same enrichment vocabulary as other aftermath prose
     * ({name}, {location}, {intel:category}, etc.) — the message string
     * passes through the standard prose-enrichment path before being
     * stored on the TickEvent.
     */
    readonly prose: {
      readonly reliable: string;
      readonly uncertain?: string;
      readonly dubious?: string;
    };
    /**
     * Optional significance override (0–1). Defaults derived per band:
     *   reliable → INTEL_REFERENCED_PROSE_SIGNIFICANCE_RELIABLE  (0.6)
     *   uncertain → INTEL_REFERENCED_PROSE_SIGNIFICANCE_UNCERTAIN (0.45)
     *   dubious → INTEL_REFERENCED_PROSE_SIGNIFICANCE_DUBIOUS    (0.3)
     */
    readonly significance?: number;
    /** Direct the reference at a specific agent (defaults to actor). */
    readonly targetAgentId?: string;
    readonly when?: EffectPredicate;
  }
  | {
    readonly kind: 'reputation_set';
    /** Absolute reputation value to assign (clamped to 0..1). */
    readonly value: number;
    /** Target a specific agent (not the actor). */
    readonly targetAgentId?: string;
    /** Target a faction node directly. */
    readonly targetFactionId?: string;
    readonly when?: EffectPredicate;
  }
  | {
    readonly kind: 'apply_condition';
    /** ID of an existing trait/condition node in the graph. */
    readonly conditionTraitId: string;
    /**
     * How long the condition lasts in ticks. 0 = indefinite (no auto-expiry).
     * Omitted → the condition's `CONDITION_DURATIONS` term, else indefinite (THR-1697).
     */
    readonly durationTicks?: number;
    /** Intensity 0-1. Stored on the has_trait edge. */
    readonly intensity?: number;
    readonly targetAgentId?: string;
    readonly targetFactionId?: string;
    readonly targetSublocationId?: string;
    /**
     * Put the condition on a **place** (THR-1143) — a pass closed for the season,
     * a town under a plague scare, a square under watch. Accepts scene sentinels
     * (`$target` binds when the action targets a location).
     */
    readonly targetLocationId?: string;
    readonly when?: EffectPredicate;
  }
  | {
    /**
     * Grant a named companion (THR-1096) — a person who joins the bearer and
     * grants their small always-on bonus until a story removes them.
     *
     * Authored grants deliberately ignore `COMPANION_MAX`: an encounter that
     * promised someone delivers them, and the surface shows the crowd honestly.
     */
    readonly kind: 'grant_companion';
    /** Companion template id from `src/data/companion-templates.ts`. */
    readonly companionTemplateId: string;
    /** Grant to a specific agent; defaults to the encounter's actor. */
    readonly targetAgentId?: string;
    readonly when?: EffectPredicate;
  }
  | {
    /** Remove a companion the bearer currently has (THR-1096). */
    readonly kind: 'remove_companion';
    /** Companion template id — the instance minted from it is the one that leaves. */
    readonly companionTemplateId: string;
    /** Why they left — every departure names a reason; defaults to 'story'. */
    readonly reason?: 'lured_away' | 'story';
    readonly targetAgentId?: string;
    readonly when?: EffectPredicate;
  }
  | {
    readonly kind: 'remove_condition';
    /** ID of the condition trait node to remove. */
    readonly conditionTraitId: string;
    /** Remove all matching edges (default: remove oldest). */
    readonly removeAll?: boolean;
    readonly targetAgentId?: string;
    readonly targetFactionId?: string;
    readonly targetSublocationId?: string;
    /** Lift a condition from a **place** (THR-1143) — the pass reopens early. */
    readonly targetLocationId?: string;
    readonly when?: EffectPredicate;
  }
  | {
    /**
     * The Kindled Ambition (THR-885) — plant or wake an ambition on an actor.
     *
     * This is the **missing dispatcher**, not a new system. Reactive ambition
     * templates have had no assignment path at all (THR-812 / THR-726): the world
     * mints ambitions from events during `ambitionTick`, but nothing outside that
     * phase could ever assign one, so a whole class of authored templates was
     * unreachable. This effect calls `assignAmbitionToActor` — the shared helper
     * extracted from the three in-phase copies of the node+edge write — so a
     * card-planted ambition is byte-identical to a world-minted one.
     */
    readonly kind: 'assign_ambition';
    /** Ambition template id (`AMBITION_TEMPLATES[].id`). Pinned live by the grant-liveness test. */
    readonly templateId: string;
    /**
     * Priority to assign at. Omitted ⇒ `primary` when the actor pursues nothing
     * active, `secondary` otherwise — the same slot rule `ambitionTick` uses.
     */
    readonly priority?: AmbitionPriority;
    /** Short prose for the chronicle entry. Falls back to the template's own selection prose. */
    readonly narrativeHook?: string;
    readonly targetAgentId?: string;
    readonly when?: EffectPredicate;
  }
  | {
    readonly kind: 'condition_attachment';
    /**
     * Condition trait node ID from condition-trait-content (e.g. 'trait.condition.wounded').
     * Unlike apply_condition's conditionTraitId, this surface also:
     *   • looks up the template's default duration from CONDITION_DURATIONS if durationOverride is absent,
     *   • surfaces a woundApplied signal for mid-encounter tier promotion when the template is the wounded condition.
     */
    readonly templateId: string;
    /** Who receives the condition. Defaults to action.actorId (same fallback as other effect kinds). */
    readonly targetAgentId?: string;
    /**
     * Put it on a **place** instead of a person (THR-1143) — the template-default
     * duration lookup and stacking behave identically; only the carrier changes.
     */
    readonly targetLocationId?: string;
    /** Duration override in ticks. If omitted, uses the template's default from CONDITION_DURATIONS. */
    readonly durationOverride?: number;
    /** Number of stacks to apply. Defaults to CONDITION_ATTACHMENT_DEFAULT_STACK_COUNT (1). */
    readonly stackCount?: number;
    readonly when?: EffectPredicate;
  }
  | {
    /**
     * THR-1110 — grant any catalog attachment as an authored consequence.
     *
     * THR-1082's palette rule names all seven attachment categories as legitimate
     * consequence material, but this vocabulary could reach only two of them:
     * `condition` (via `condition_attachment` / `apply_condition`) and `possession`
     * (via `spawn_artifact`). An aftermath that wanted to hand over a blessing, a
     * curse, a bestowed power, a spell or an agreement had no member to say it with,
     * so the author's only options were to fake it in prose — a chip claiming state
     * nothing wrote, the pathology THR-971's single-sourcing rule exists to stop —
     * or drop the consequence. Measured on THR-1097: A Bargain at the Crossroads is
     * literally an agreement and shipped carried by an `encounter_seed` instead.
     *
     * This is a **dispatcher, not a new system** (Law 3 / THR-658). Both write paths
     * already existed and are called unchanged:
     *   • node-backed (`blessing`, `curse`, `bestowed_power`, `spell`, and the two
     *     already-covered categories) → `instantiateReward`, which clones the
     *     template node and writes the `possesses` / `has_trait` edge.
     *   • edge-backed (`agreement`) → `instantiateAgreementReward`, which had been
     *     fully built since the attachment-slot design and had **zero callers** —
     *     a dormant path, the THR-614 shape.
     *
     * Category is never declared: it is a property of the template, resolved by the
     * same lookup the reward pool uses. An author names a thing, not a taxonomy.
     */
    readonly kind: 'attachment_grant';
    /**
     * Attachment template id. Either an agreement catalog id
     * (`AGREEMENT_REWARD_TEMPLATES[].id`) or a graph template node id from the
     * reward/starter catalogs. Pinned live by the grant-liveness sweep.
     */
    readonly templateId: string;
    /** Who receives it. Defaults to the encounter's actor. Accepts scene sentinels. */
    readonly targetAgentId?: string;
    /**
     * The other party — **agreements only, and required for them**.
     *
     * An agreement is a claim *between* two entities, unlike a condition which sits
     * on one, so it is edge-backed (`relates_to` with `agreement: true`) and needs
     * both ends. Accepts scene sentinels (`$actor`, `$target`, `$cast:<key>`) and
     * may name an agent, faction or location. An agreement grant whose counterparty
     * does not resolve to a real node no-ops with a trace rather than writing a
     * dangling edge (NFP #4) — a promise needs someone on the other end of it.
     *
     * Ignored by node-backed grants.
     */
    readonly counterpartyId?: string;
    /**
     * Duration override in ticks; `null` makes it permanent. When omitted the
     * template's own duration stands.
     */
    readonly durationOverride?: number | null;
    readonly when?: EffectPredicate;
  }
  | DebtSettleEffect
  | {
    /**
     * THR-1672 — the god teaches a mortal a spell (acquisition channel 1, the nudge
     * card's "leave something behind" grant). A card fired by the god is the god
     * teaching, so the grant is always `source: 'divine'` with `grantedBy` the player
     * ascendant, written through the one grant seam (`grantSpell`). Teaching a
     * transgression costs the god doom and detection, exactly as the Teach a Spell card.
     *
     * No pick (the mortal already knows all the god could teach) skips the grant with a
     * `spell.grant_skipped` trace; the card's other effects still apply.
     */
    readonly kind: 'spell_grant';
    /** Who is taught. Defaults to the encounter's actor. Accepts scene sentinels. */
    readonly targetAgentId?: string;
    /** `'god'`: the god's spheres, then the mortal's tradition. `'tradition'`: the tradition only. */
    readonly selector: 'god' | 'tradition';
    /** Highest tier taught; defaults to `DIVINE_TEACH_MAX_TIER`. */
    readonly maxTier?: number;
    readonly when?: EffectPredicate;
  }
  // ─── World-shaping effects (THR-115) ──────────────────────────────────────
  | {
    readonly kind: 'spawn_artifact';
    /** Artifact template id from content catalog. */
    readonly templateId?: string;
    /** Fallback category if templateId not given. */
    readonly category?: ArtifactCategory;
    /** Override template tier. Determines node type and edge kind. */
    readonly tier?: ArtifactTier;
    /** Override display name. */
    readonly nameOverride?: string;
    readonly tags?: readonly string[];
    /** Place artifact in actor inventory (possesses / bonded_to). Symbolic: $actor | $ally | $rival | $witness. */
    readonly targetAgentId?: string;
    /** Place artifact at location (contains). */
    readonly targetLocationId?: string;
    /** Chronicle message override. */
    readonly messageOverride?: string;
    readonly when?: EffectPredicate;
  }
  | {
    readonly kind: 'emit_omen';
    readonly category: OmenCategory;
    /** Intensity 0–1; drives encounter bias weight and chronicle significance. */
    readonly intensity: number;
    /** How long the omen stains the scope in ticks. Falls back to EMITTED_OMEN_DEFAULT_DURATION_TICKS when omitted. */
    readonly durationTicks?: number;
    /** Short prose, appears in chronicle + feeds enrichment {omen}. */
    readonly narrativeHook: string;
    readonly scope: EmittedOmenScope;
    /** Optional sphere tint — biases sphere_surge category encounters. */
    readonly sphereAlignment?: SphereName;
    readonly when?: EffectPredicate;
  }
  | {
    /**
     * The Compulsion (THR-886) — plant a dream-sent urge that tilts one mortal's
     * *own* next decision, then let the existing pipeline resolve it.
     *
     * The card was the last of THR-885's six dispatch hooks left unwired, because
     * its apparent host — `buildCompulsionEvent` — takes the decision pipeline's
     * `ScoredCandidate[]`, a list that exists only mid-`phaseAgentDecision` and
     * that aftermath cannot obtain. Synthesizing fakes to fit that signature would
     * have been the parallel-path failure `nudgeDispatch` exists to avoid, so the
     * card waited on a design call instead.
     *
     * Christian's ruling (2026-08-09): The Compulsion is *a whisper that tilts
     * them* — no second choice-screen inside an encounter mid-resolution. So this
     * plants a **weight**, which is available at the aftermath seam where a
     * candidate menu is not, and `phaseAgentDecision` folds it into the same
     * `combinedBias` the omen path already feeds. `premonitionCompulsion` is not
     * touched: the pick-one-of-three vision stays on the god's own premonition
     * turn, which is where it already lives.
     */
    readonly kind: 'plant_compulsion';
    /**
     * Encounter types to lean toward (positive) or away from (negative), before
     * scaling by `COMPULSION_BIAS_WEIGHT` and clamping. Mirrors the
     * `encounterBias` shape omen templates already author, and is keyed on the
     * closed {@link EncounterType} union so a typo cannot ship as a silent no-op.
     */
    readonly encounterBias: Partial<Record<EncounterType, number>>;
    /** Who dreams it. Defaults to `action.actorId`, as every other effect kind does. */
    readonly targetAgentId?: string;
    /** How long the urge lasts. Falls back to COMPULSION_DEFAULT_DURATION_TICKS. */
    readonly durationTicks?: number;
    /**
     * Short prose for the chronicle. Optional, but omitting it makes a successful
     * tilt indistinguishable from the do-nothing behaviour this card had before —
     * so authors should supply one.
     */
    readonly narrativeHook?: string;
    readonly when?: EffectPredicate;
  }
  | {
    readonly kind: 'faction_splinter';
    readonly sourceFactionId: string;
    readonly newFactionName: string;
    readonly memberSelection: FactionMemberSelection;
    /** Fraction of parent reputation transferred to splinter members (0–1). */
    readonly inheritReputationShare?: number;
    readonly narrativeHook?: string;
    readonly when?: EffectPredicate;
  }
  | {
    readonly kind: 'faction_absorb';
    readonly absorbingFactionId: string;
    readonly absorbedFactionId: string;
    readonly reputationMerge?: 'max' | 'sum_clamped' | 'weighted_avg';
    readonly narrativeHook?: string;
    readonly when?: EffectPredicate;
  }
  | {
    readonly kind: 'faction_dissolve';
    readonly factionId: string;
    readonly memberFallback?: 'independent' | 'drift_to_rival';
    readonly narrativeHook?: string;
    readonly when?: EffectPredicate;
  }
  | {
    readonly kind: 'faction_declare_war';
    readonly factionA: string;
    readonly factionB: string;
    readonly narrativeHook?: string;
    readonly when?: EffectPredicate;
  }
  | {
    readonly kind: 'faction_force_peace';
    readonly factionA: string;
    readonly factionB: string;
    /** Sentiment boost applied to both parties. Defaults to FACTION_PEACE_DEFAULT_SENTIMENT_BOOST. */
    readonly sentimentBoost?: number;
    readonly narrativeHook?: string;
    readonly when?: EffectPredicate;
  }
  | {
    /**
     * THR-1944 — a mortal brokers an oath of fealty. Swears one faction to the realm
     * the broker serves (or that realm's own liege, one layer only) through the crown's
     * writer (`crown/brokeredOath.ts`). The vassal is `vassalAgentId`'s faction, or with
     * none named the best-standing faction present at the broker's town. Every crown
     * rule holds; a refusal writes nothing and traces its reason.
     */
    readonly kind: 'faction_broker_fealty';
    /** The mortal who won the scene — `$actor`. */
    readonly brokerAgentId: string;
    /** Whose faction swears — `$cast:<key>`. Absent: the present-faction pick. */
    readonly vassalAgentId?: string;
    /**
     * `vassalAgentId`'s membership of this faction kind swears first (the Warlord's
     * `mercenary_company`), over a higher-ranked one. Without it, their top non-realm
     * faction swears; a named agent never hands over a realm or the liege's enemy.
     */
    readonly vassalFactionDefId?: string;
    /**
     * THR-2051 — where the liege comes from. 'broker_realm' (default): the realm the broker
     * serves (THR-1944). 'scene_town': the realm the scene's town answers to — its holder
     * when a realm, else its holder's liege.
     */
    readonly liegeFrom?: 'broker_realm' | 'scene_town';
    /** The oath's kind (`kind` is the effect discriminator). */
    readonly oathKind: 'persuaded' | 'coerced';
    /** What forced a coerced oath; `demand` reads "forced by a demand". */
    readonly forcedBy?: 'demand';
    readonly narrativeHook?: string;
    readonly when?: EffectPredicate;
  }
  // ─── Reach signature: Iron / Warhost (THR-550) ────────────────────────────
  | {
    /**
     * Iron's reach-signature aftermath — a divine "Call to Arms". Mobilizes a
     * faction for conflict: marks the faction `mobilized` and raises a force on
     * the existing army node form (`armySpawning.raiseWarhostForce` — NOT a new
     * node type) when a leader is available, falling back to a faction property
     * plus a rival-sentiment shift otherwise. Force strength scales with the
     * actor's primary-sphere power via `spherePowerMultiplier` (THR-548).
     */
    readonly kind: 'signature_warhost';
    /** Faction node id to rally. */
    readonly factionId: string;
    /**
     * Authored base force strength before sphere scaling. Defaults to
     * `WARHOST_BASE_STRENGTH` when omitted — the `scaledEffect(WARHOST_BASE_STRENGTH, mult)`
     * base from the plan.
     */
    readonly baseStrength?: number;
    /**
     * Preferred commander for the raised force. Falls back to the faction's
     * strongest Iron member (`selectCommander`) when omitted or invalid.
     */
    readonly leaderAgentId?: string;
    readonly when?: EffectPredicate;
  }
  // ─── Reach signature: Veil / Rend the Gate (THR-551) ──────────────────────
  | {
    /**
     * Veil's reach-signature aftermath — "Rend the Gate". Opens a sustained rift
     * onto a Creation Sphere at a location: while held it amplifies that sphere's
     * local influence each tick (pushed through the canonical pressure system, up
     * to a cap) at a per-tick essence cost, but each tick risks a hostile chaos
     * pulse leaking through (hex corruption + entropy pressure). Magnitude, cost,
     * AND leak chance all scale with the actor's primary-sphere power via
     * `spherePowerMultiplier` (THR-548) — the downside scales with the upside, so
     * it is the individualization, not a flat tax. Resolves into a `ControlEffect`
     * on `GameState.controlEffects[]`, ticked by `phaseControlEffects`.
     */
    readonly kind: 'sphere_influence_amplify';
    /** Location node id the rift anchors to (resolves to the rift's hex). */
    readonly locationId: string;
    /**
     * Sphere the rift amplifies — set by the content layer to the ascendant's
     * primary Creation Sphere, so individualization is intrinsic.
     */
    readonly sphere: CreationSphereName;
    /**
     * Authored base per-tick sphere influence before sphere-power scaling.
     * Defaults to `RIFT_INFLUENCE_PER_TICK` when omitted.
     */
    readonly perTick?: number;
    /** Sustained-effect marker (a rift persists until it lapses). */
    readonly durationMode: 'sustained';
    readonly when?: EffectPredicate;
  }
  // ─── Reach signature: Stone / The Great Work (THR-552) ────────────────────
  | {
    /**
     * Stone's reach-signature aftermath — "The Great Work". Mints a one-of-a-kind
     * `location` node (a legendary forge / deep mine) flagged `unique` (a property
     * + a `controls` edge from the actor — NOT a new node type, per the
     * everything-is-a-graph-node rule), de-duplicated by `uniqueTag` so only one
     * ever exists per run. Optionally forges an "extra-powerful artifact" by
     * reusing `spawn_artifact` with `tier: 'legendary'` (`GREAT_WORK_ARTIFACT_TIER`)
     * placed in the new location — no new artifact path. The sphere twist
     * (matter→inexhaustible mine, order→unbreakable forge, time→early completion)
     * comes from the individualization matrix (THR-549); this effect ships the
     * mint + dedup + legendary-forge reuse.
     */
    readonly kind: 'spawn_unique_location';
    /** Location subtype for the minted node (e.g. 'forge', 'mine', 'monument'). */
    readonly subtype: LocationSubtype;
    /**
     * Run-unique tag. Only one location carrying this tag exists per run — a
     * second cast with the same tag is a no-op (dedup, §3.10).
     */
    readonly uniqueTag: string;
    /** Explicit hex placement. Falls back to `nearAgentId`, then the actor's hex. */
    readonly hex?: HexCoord;
    /** Place the Great Work at this agent's hex when `hex` is omitted. */
    readonly nearAgentId?: string;
    /**
     * When set, also forge a legendary artifact inside the new location by reusing
     * the `spawn_artifact` path at this tier. Defaults to no artifact when omitted.
     */
    readonly artifactForgeTier?: ArtifactTier;
    /** Override display name for the minted location. */
    readonly nameOverride?: string;
    readonly when?: EffectPredicate;
  }
  // ─── Thread mutation effects (THR-116) ────────────────────────────────────
  | {
    readonly kind: 'thread_strengthen';
    readonly ascendantId: string;
    readonly mortalId: string;
    /** Strength delta. Defaults to THREAD_STRENGTHEN_DEFAULT. */
    readonly delta?: number;
    /** Narrative label stored on the thread edge. */
    readonly reason?: string;
    readonly when?: EffectPredicate;
  }
  | {
    readonly kind: 'thread_weaken';
    readonly ascendantId: string;
    readonly mortalId: string;
    /** Strength delta (positive value applied as subtraction). Defaults to THREAD_WEAKEN_DEFAULT. */
    readonly delta?: number;
    readonly reason?: string;
    readonly when?: EffectPredicate;
  }
  | {
    readonly kind: 'thread_break';
    readonly ascendantId: string;
    readonly mortalId: string;
    readonly reason?: string;
    readonly when?: EffectPredicate;
  }
  | {
    readonly kind: 'thread_branch';
    readonly ascendantId: string;
    /** Existing thread recipient the branch originates from. */
    readonly sourceMortalId: string;
    /** New thread recipient. */
    readonly newMortalId: string;
    /** Starting strength of the new thread edge. Defaults to THREAD_BRANCH_INITIAL_STRENGTH. */
    readonly initialStrength?: number;
    readonly reason?: string;
    readonly when?: EffectPredicate;
  }
  // ─── Archetype drift surface (THR-328) ───────────────────────────────────
  | {
    /**
     * UI surface trigger: register that a drift threshold is currently held
     * on a moral axis after encounter resolution.
     */
    readonly kind: 'archetype_drift_register';
    /** Moral axis the registration applies to (for example: protector_conqueror). */
    readonly axisId: string;
    /** Threshold band that must currently be held on the axis. */
    readonly threshold: 'soft' | 'banner' | 'becoming';
    /** Direct the registration at a specific agent (defaults to actor). */
    readonly targetAgentId?: string;
    /** Optional predicate gate — effect skips if predicate evaluates false. */
    readonly when?: EffectPredicate;
  }
  // ─── Ruins Layer clue effects (THR-150) ──────────────────────────────────
  | {
    /**
     * Spawn a knows_clue_of edge on the actor (or a specified candidate pool).
     * Runs Narrative Gravity to select the recipient.
     */
    readonly kind: 'spawn_clue';
    readonly source: 'library_research' | 'tavern_rumor' | 'treasure_map' | 'spy_debrief' | 'encounter_outcome' | 'faction_dossier';
    /** Precision of the clue. Defaults to 'vague'. */
    readonly precision?: 'vague' | 'narrowed' | 'located';
    /**
     * ID of the ruin this clue points at.
     * Use '$nearest_ruin' to let the runtime pick a ruin near the actor at resolution time.
     */
    readonly targetRuinId: string;
    readonly when?: EffectPredicate;
  }
  | {
    /**
     * THR-1664 — the visit to a lead's ruin sets the lead from how the encounter
     * ended. Acts only on the actor's own lead (the one carrying the visit stamp, else
     * the one on the ruin at their hex), never by Narrative Gravity. The action outcome
     * maps through `CLUE_VISIT_PRECISION_BY_OUTCOME`: success → `located`, at cost
     * (a near miss aggregates here) → `narrowed` and fresh, failure → cold (consumed).
     * Clears the visit stamp. Outcome-aware only as a step-outcome effect
     * (`successMetadata` / `failureMetadata`), and a no-op on a step that does not end
     * the encounter — so an author may put it on every step that can.
     */
    readonly kind: 'sharpen_clue';
    /** The missed visit: the lead goes cold whatever the outcome. */
    readonly missed?: boolean;
    readonly when?: EffectPredicate;
  }
  // ─── Secrets & Favors effects (THR-30) ────────────────────────────────────
  | {
    /**
     * Attempt secret discovery: run secretGeneration.ts against the encounter target
     * and create a knows_secret_of edge (actor → target) on success.
     * Source is used to pick magnitude modifier and prose.
     */
    readonly kind: 'secret_discovery';
    readonly source: 'confession' | 'observation' | 'spy_debrief' | 'tavern_gossip' | 'encounter_outcome';
    /** Magnitude modifier applied on top of generation roll (0.0–1.0, default 0). */
    readonly magnitudeBonus?: number;
    readonly when?: EffectPredicate;
  }
  | {
    /**
     * Create an owes_favor edge (debtor → actor) when the encounter succeeds.
     * The favor magnitude is sampled from magnitudeRange using the session RNG.
     *
     * **The debtor must be a person, and since THR-1175 you have to say which
     * one.** The debtor used to default to `action.targetId` unconditionally,
     * which is only a person when the encounter happens to target one — in The
     * Grateful Kin it targeted a *location*, so a town ended up owing a social
     * favour that no consumer of `owes_favor` can ever collect (they are all
     * individual-shaped; see the endpoint-enforcement note in
     * `secretGeneration.ts`). The graph layer now refuses that edge, which
     * turns the silent inert write into a loud refusal — but a refusal at
     * runtime is still an authored consequence that does not happen.
     *
     * `debtorAgentId` closes it at authoring time: name the person who owes.
     * Accepts scene sentinels, so `'$cast:innkeeper'` binds the scene's
     * persistent agent and `'$target'` re-states the old behaviour explicitly
     * for encounters that genuinely target a person. `check:encounter` requires
     * it — a bare `favor_creation` is red, because nothing static can prove its
     * target context resolves to a person.
     *
     * When the fiction is a *place* opening for someone rather than a person
     * owing them, the shape is not a favour at all: use `apply_condition` with
     * `targetLocationId` (a location condition, THR-1143) plus an
     * `encounter_seed` for the return visit. That pair has live consumers; a
     * location debtor has none.
     */
    readonly kind: 'favor_creation';
    readonly magnitudeRange: [number, number];
    readonly context: string;
    /**
     * Who owes. A cast sentinel (`$cast:<key>`), `$actor`, `$target`, or a
     * literal agent id. Required by the authoring gate; optional in the type so
     * the runtime keeps its historical fallback rather than throwing (NFP #4).
     */
    readonly debtorAgentId?: string;
    readonly when?: EffectPredicate;
  }
  // ─── Faction standing effects (THR-167) ──────────────────────────────────
  | {
    /**
     * Grow (or reduce) an agent's standing within a specific faction by calling
     * applyFactionReputationGain. This is the type-safe way for content authors
     * to advance rank as an encounter aftermath — preferred over reputation_tally
     * with off-axis keys.
     */
    readonly kind: 'faction_reputation_gain';
    /** The faction node ID (e.g. 'faction.civic-guard'). Accepts scene sentinels. */
    readonly factionId: string;
    /** Reputation delta. Applied as-is; clamped to [-1.0, +1.0] at runtime. */
    readonly amount: number;
    readonly when?: EffectPredicate;
  }
  | {
    /**
     * THR-1206 — move the actor's **reputation with** a place, a person, or a
     * faction they do not belong to.
     *
     * The general form of the concept the director ruled is the game's one social
     * score: *"reputation … the social score that modifies interactions between a
     * and b"*. Use this when the standing is earned **with** someone or somewhere:
     *
     * - a **place** (`targetLocationId`) — a town that keeps a door open for you.
     *   This is what replaced the bespoke `standing_welcome` condition, which was
     *   a property of the place rather than a score between two parties.
     * - a **person** (`targetAgentId`) — where no `relates_to` bond exists to carry
     *   it, or where the standing is public regard rather than private trust.
     * - a **faction you are not in** (`targetFactionId`) — the pair
     *   `faction_reputation_gain` structurally cannot serve, since
     *   `applyFactionReputationGain` no-ops with `not_a_member`.
     *
     * Prefer `faction_reputation_gain` when the actor **is** a member: that leg
     * carries rank, access and expulsion, and this one deliberately does not
     * duplicate it (`getReputationWith` reads membership first for the same reason).
     *
     * All three target fields accept scene sentinels. `delta` is capped at
     * `REPUTATION_WITH_MAX_DELTA_PER_OUTCOME` per outcome; a sublocation target
     * resolves up to its parent place before the write.
     */
    readonly kind: 'reputation_with';
    /** Standing with a place. Accepts `$target` when the action targets a location. */
    readonly targetLocationId?: string;
    /** Standing with a person. Accepts `$target` / `$cast:<key>`. */
    readonly targetAgentId?: string;
    /** Standing with a faction the actor need not belong to. Accepts `$target`. */
    readonly targetFactionId?: string;
    /** Signed change, capped at ±REPUTATION_WITH_MAX_DELTA_PER_OUTCOME at runtime. */
    readonly delta: number;
    readonly when?: EffectPredicate;
  }
  | {
    /**
     * THR-1144 — move **one person** in, out, or up a faction as the consequence
     * of an encounter: a recruitment, an expulsion, a defection, a promotion.
     *
     * The bulk faction verbs (`faction_splinter` / `faction_absorb` /
     * `faction_dissolve`) could already migrate members wholesale, and
     * `faction_reputation_gain` could move an existing member's *standing* — but
     * nothing in the vocabulary could make someone a member who was not one, or
     * unmake one who was. An ending that recruited you had to say so in prose
     * alone, which is the Law-56-hollow chip THR-971 exists to stop.
     *
     * Writes the `member_of` edge through the same shape `processFactionJoinOutcome`
     * writes, so a card-made member is byte-identical to a quest-made one.
     *
     * Fail-soft in every direction (NFP #4): a `join` for an existing member
     * no-ops, a `leave` for a non-member no-ops, an unresolvable faction or agent
     * no-ops — each with a trace, never a throw.
     */
    readonly kind: 'membership_change';
    /** Who moves. Defaults to the encounter's actor. Accepts scene sentinels. */
    readonly targetAgentId?: string;
    /**
     * The faction they move in or out of. Accepts scene sentinels — `$target`
     * binds when the action targets a faction, `$cast:<key>` binds a cast member.
     */
    readonly factionId: string;
    /** `join` creates the membership, `leave` removes it, `rank_delta` moves rank within it. */
    readonly op: 'join' | 'leave' | 'rank_delta';
    /**
     * Rank change for `rank_delta`, on the `member_of` edge's canonical 0–1 scale
     * (0 = recruit, 1 = leader — see {@link MemberOfEdgeProperties.rank}). The
     * result is clamped to `[0, FACTION_RANK_MAX]`. Required for `rank_delta`;
     * ignored by the other two ops.
     */
    readonly rankDelta?: number;
    /**
     * Emit a chronicle-visible recruitment/expulsion event as well as the trace.
     * Defaults to false — most membership moves are quiet.
     */
    readonly chronicle?: boolean;
    readonly when?: EffectPredicate;
  }
  // ─── Tag-filtered random prize (THR-1146) ─────────────────────────────────
  | {
    /**
     * THR-1146 — draw a *random* attachment matching a recipe, as the
     * consequence of a specific ending: "the keeper pays you off with a blade
     * from the strongbox" draws some `#weapon`, not one authored blade.
     *
     * The machinery is not new. `RewardPoolRecipe` + `assembleRewardPool` have
     * always resolved a tag-filtered, tier-weighted draw — but only from step
     * `successMetadata`/`failureMetadata`, so a *band* or a *reaction* could
     * only ever spawn one fixed artifact. This kind is the same recipe reaching
     * the rest of the effect vocabulary; it adds no tuning surface of its own.
     *
     * Tier curve and bad-outcome chance come from the action's already-resolved
     * outcome, exactly as the step route takes them from the step's — so a
     * better ending draws a better prize for free, and both routes run the
     * identical seeded draw (`drawSeededReward`, keyed seed/tick/actor/template).
     *
     * **`tagFilters` must name tags that exist.** Tags carry their `#` — the
     * library writes `'#weapon'`, and `'weapon'` matches nothing. A filter
     * matching zero templates is a silently empty pool, the THR-844 rot class,
     * so `check:encounter` resolves every recipe against the live catalogs and
     * fails on an empty one rather than trusting the author.
     *
     * Fail-soft at runtime (NFP #4): an empty pool emits
     * `aftermath_reward_draw_empty` and the encounter proceeds — never a throw.
     */
    readonly kind: 'reward_draw';
    /** The draw recipe — `categoryWeights` + optional `tagFilters` / `sphereTint`. */
    readonly pool: RewardPoolRecipe;
    /** Who receives the prize. Defaults to the encounter's actor. Accepts scene sentinels. */
    readonly targetAgentId?: string;
    readonly when?: EffectPredicate;
  }
  // ─── Aspect apex grant (THR-479) ──────────────────────────────────────────
  | {
    /**
     * Grant the *Aspect* apex milestone to a mortal: create an `aspect_of`
     * edge (ascendant → mortal), bump narrative gravity, and emit the
     * attainment beat. Idempotent — a no-op if the pair is already an Aspect.
     * Resolves the mortal from the encounter actor and the ascendant from
     * the mortal's incoming `thread` edge when ids are omitted.
     */
    readonly kind: 'grant_aspect';
    /** Explicit ascendant id. Defaults to the source of the mortal's thread edge. */
    readonly ascendantId?: string;
    /** Explicit mortal id. Defaults to the encounter actor. */
    readonly mortalId?: string;
    /** Narrative label stored on the aspect_of edge / chronicle beat. */
    readonly reason?: string;
    readonly when?: EffectPredicate;
  }
  // ─── Ascendant beat action unlock (THR-500) ───────────────────────────────
  | {
    /**
     * Unlock a player action into the run-scoped unlock set
     * (`GameState.unlockedActionIds`). The action drawer already filters on this
     * set via `isActionRevealed`, so a granted action simply appears — no drawer
     * change is needed. Idempotent: granting an already-unlocked id is a no-op.
     * Fail-soft: an unknown `actionId` is pushed harmlessly (no template matches,
     * so nothing reveals) rather than throwing.
     */
    readonly kind: 'unlock_action';
    /** Action template id to reveal. */
    readonly actionId: string;
    /** How the unlock should present in the UI (card-flight reveal vs. silent). */
    readonly revealStyle?: 'card_flight' | 'silent';
    readonly when?: EffectPredicate;
  }
  // ─── Formative-mark primitive (THR-529) ───────────────────────────────────
  | {
    /**
     * Apply a *permanent* formative mark: a rare, author-gated shift to the
     * actor's standing moral **baseline** on one reach's virtue↔vice axis. This
     * moves the baseline itself — the `AxiologicalProfile` value seeded at birth
     * by origin vignettes — not the temporary drift layer (THR-528) that decays
     * back toward it. Reserve for defining-moment encounters; rarity is enforced
     * by content discipline, magnitude by `FORMATIVE_MARK_MAX_MAGNITUDE`.
     *
     * Operates on the legacy ±1 axis scale (virtue toward +1, vice toward −1),
     * the scale shared by `AxiologicalProfile` and the drift accumulator. The
     * resulting baseline is clamped to [−1, +1].
     */
    readonly kind: 'axiological_mark_apply';
    /** Reach whose virtue↔vice axis the mark moves (e.g. 'iron', 'gold'). */
    readonly reach: ReachDomain;
    /**
     * Signed shift on the ±1 axis scale: positive tilts toward the reach's
     * virtue pole, negative toward the vice pole. Clamped to ±`FORMATIVE_MARK_MAX_MAGNITUDE`.
     */
    readonly signedMagnitude: number;
    /** Direct the mark at a specific agent (defaults to the encounter actor). */
    readonly targetAgentId?: string;
    readonly when?: EffectPredicate;
  }
  | {
    /**
     * THR-695 (Slice B) — move a directed relationship bond between two agents.
     *
     * Creates or mutates the actor→`withAgentId` `relates_to` edge: applies
     * `sentimentDelta` (result clamped to [-1, 1]) and, when supplied,
     * `trustDelta` (result clamped to [0, 1]). A missing edge is created with
     * `BOND_CREATE_INITIAL_SENTIMENT` / `BOND_CREATE_INITIAL_TRUST` before the
     * delta lands. `reciprocal` (default true) mirrors the same deltas onto the
     * reverse edge so a formed alliance is symmetric. No new node or edge type.
     */
    readonly kind: 'bond_change';
    /**
     * The other agent in the bond. Literal node id, `'$target'` (rebinds to the
     * action's resolved target), or `'$cast:<key>'` / `'role:<key>'` (rebinds via
     * the action's support bindings). Resolved by `bindAftermathSceneTargets`
     * before dispatch; an unresolved sentinel or non-agent node no-ops the effect.
     */
    readonly withAgentId: string;
    /** Signed change to edge sentiment; result clamped to [-1, 1]. */
    readonly sentimentDelta: number;
    /** Optional signed change to edge trust; result clamped to [0, 1]. */
    readonly trustDelta?: number;
    /** Mirror the deltas onto the reverse (with→actor) edge. Default true. */
    readonly reciprocal?: boolean;
    /**
     * THR-2023 — write ONLY the reverse (with→actor) edge: the other agent's feeling
     * toward the actor changes and the actor's does not (The Loan's borrower resents
     * the lender). Overrides `reciprocal`. Default false.
     */
    readonly reverseOnly?: boolean;
    readonly when?: EffectPredicate;
  }
  | {
    /**
     * THR-1142 — send someone somewhere: a departure, an exile, a pilgrimage,
     * a family taking the east road.
     *
     * Before this kind no effect in the vocabulary could move anyone, which is
     * the gap the THR-1141 Law 56 census kept hitting — "Maret Departs", "East
     * Is Theirs" and "He Left First" all *describe* movement that nothing caused,
     * so their chips claimed state no write backed.
     *
     * Default `travel` mode writes a `relocationIntent` onto the agent node and
     * lets the existing agent-decision/movement system pursue it: the mortal walks
     * there and the journey stays visible on the map. It does **not** teleport, and
     * it does not add a second movement path — the intent only tilts the movement
     * scoring already there. `instant` retargets the `located_at` edge immediately
     * and is for scene logic (someone flees the room *now*); rare by intent, not gated.
     */
    readonly kind: 'agent_relocation';
    /**
     * Who is being sent. Literal node id, `'$actor'`, `'$target'`, or
     * `'$cast:<key>'` / `'role:<key>'` — bound by `bindAftermathSceneTargets`
     * before dispatch. Defaults to the encounter's actor.
     */
    readonly targetAgentId?: string;
    /**
     * Where they are going. A `location` destination may carry `'$target'` or
     * `'$cast:<key>'`, bound by `bindReachSignatureTargets` (the nested field is
     * outside the generic top-level scene pass).
     */
    readonly destination: RelocationDestination;
    /** `travel` (default) writes an intent; `instant` retargets `located_at` now. */
    readonly mode?: 'travel' | 'instant';
    /** Intent lifetime. Defaults to `RELOCATION_INTENT_TTL_TICKS`. Ignored when instant. */
    readonly ttlTicks?: number;
    /**
     * `set_destination` stamps the observed-residence property on arrival (THR-822
     * shape) — the difference between visiting and moving house. Default `unchanged`.
     */
    readonly residence?: 'set_destination' | 'unchanged';
    readonly when?: EffectPredicate;
  };

export interface PendingEncounterSeed {
  readonly seedId: string;
  readonly sourceEncounterId: string;
  readonly sourceReactionId: string;
  readonly encounterFamily?: string;
  readonly templateId?: string;
  /**
   * The planted query, resolved at *fire* time rather than at plant time (THR-1488).
   *
   * Carrying the query rather than a drawn id is the whole point: a sequel planted
   * twenty ticks ago should find the family as it stands when it comes due, and a
   * seed whose family has grown since planting should be able to draw a member that
   * did not exist yet. It also keeps one resolution site — `evaluateEncounterSeeds`
   * — instead of one per planter, which is how the catalyst path and the aftermath
   * path came to disagree about what a dead id does.
   */
  readonly query?: ContentQuery;
  readonly targetAgentId: string;
  /**
   * The Location a query-resolved seed's `locationSubtypes` gate is judged against
   * *first*, in place of the target's feet (THR-1511).
   *
   * An undertaking completes wherever its actor happens to stand — a route is laid
   * from a fort, an army raised in the field — while every catalyst family it stirs
   * is gated to settlements. Judged at the actor's feet, 8 of 14 catalyst seeds on
   * seed 42 / medium / 200 ticks withered on a query that had eligible members. The
   * planter sets this to the completed work's own settlement (a route's far end, an
   * army's garrison, a founded place's parent), so the wake reads "the Consortium
   * comes to the town your road now reaches". `resolveSeedByQuery` tries this
   * location first and the target's current one second; a dangling id, or one that
   * yields nothing, falls back to the feet. Absent on every aftermath-planted seed.
   */
  readonly resolutionLocationId?: string;
  readonly eligibleAfterTick: number;
  readonly priority: number;
  readonly seedLabel: string;
  /** Copied from the planting effect: the label is true of any scene its query may draw. */
  readonly labelFitsFamily?: boolean;
  readonly plantedTick: number;
  /** Event node ID of the source encounter that planted this seed (THR-143). */
  readonly sourceEventNodeId?: string;
  /**
   * THR-697 (Slice D) — inherited scene context, set only when the planting effect
   * carried `inheritContext: true`. At spawn, `evaluateEncounterSeeds` re-validates
   * both against the live graph: a dead `inheritedTargetId` falls back to self-target,
   * and dead-node bindings are dropped. Absent on ordinary (self-targeting) seeds.
   */
  readonly inheritedTargetId?: string;
  readonly inheritedBindings?: readonly EncounterSupportBinding[];
  /**
   * THR-731 — the band this seeded encounter is *against*. Set when a confrontation
   * is seeded while a hostile band shares the hex; carried onto the spawned action
   * as {@link UnifiedAction.opposingGroupId}, which is what the contestation
   * detector pairs on. Absent on every ordinary (uncontested) seed.
   */
  readonly opposingGroupId?: string;
  /**
   * THR-2046 — the `trades_with` lane this seed is about. Written by the route-event
   * phase on every lane event it plants; carried onto the spawned action as
   * {@link UnifiedAction.laneEdgeId} (re-validated at spawn), so the outcome table
   * writes this road and not the town's busiest.
   */
  readonly laneEdgeId?: string;
  /**
   * THR-1479 — the appointment this seed is. Present only on a placed, timed seed:
   * `eligibleAfterTick` is the due tick, `locationId` is a Location or Place node
   * (bound from `$here` / `$cast:*` at plant), and `missed` is the branch the seed
   * rewrites itself to when the window closes with the mortal absent. The seed is
   * the appointment's one record of truth — nothing is copied onto the mortal.
   */
  readonly appointment?: PlantedAppointment;
  /**
   * THR-1479 — set when an appointment was missed and the seed became its missed
   * branch; kept so the chip and the trace can still name the place and the time
   * the mortal did not keep. Absent on every other seed.
   */
  readonly missedAppointment?: { readonly locationId: string; readonly dueTick: number; readonly reason: AppointmentMissReason };
  /**
   * THR-1929 — set once a ripe templateId sequel has started waiting for a place its
   * template accepts, so `encounter_seed_waiting` is traced once per seed rather than
   * every held tick. The wait itself is measured from `eligibleAfterTick`.
   */
  readonly placeWaitTraced?: boolean;
  /**
   * THR-1929 — the templateId place wait skips this seed on every tick, busy or not.
   * Set when the world lost an appointment's place and the appointment arm rewrote
   * the seed to fire its kept branch wherever the mortal is (THR-1479), and by
   * engine planters whose scene fires wherever the mortal stands (the apotheosis
   * capstone, `aspects.ts`).
   */
  readonly firesPlaceless?: boolean;
}

/** Why an appointment was missed (THR-1479). */
export type AppointmentMissReason = 'absent' | 'unreachable' | 'chose_to_miss' | 'place_lost';

/**
 * The authored appointment block on an `encounter_seed` effect (THR-1479).
 *
 * The kept branch is the seed's own `templateId` / `query`; this block names only
 * what is *additional* to a placeless seed: where, how long the meeting can be
 * kept once due, who the other party is, and what fires if it is missed. Both
 * branches pass `validateEncounterSeedRefs` — a gated literal or a query, never an
 * ungated id — and a seed with no `missed` branch is a liveness error, because a
 * meeting that cannot be missed is not a promise.
 */
export interface AppointmentBlock {
  /** `$here`, `$cast:<key>`, or a literal Location / Place node id. Never a bare hex. */
  readonly locationId: string;
  /** How long the meeting can be kept once due. Default `APPOINTMENT_WINDOW_TICKS`. */
  readonly windowTicks?: number;
  /** The other party — `$cast:<key>` or a literal agent id. Needs no agency; the seed brings them. */
  readonly counterpartyId?: string;
  /** What fires when the mortal is not there in the window. */
  readonly missed: {
    readonly templateId?: string;
    readonly query?: ContentQuery;
    readonly seedLabel: string;
    /** Ticks after the window closes before the missed sequel is eligible. Default `APPOINTMENT_MISSED_SEQUEL_DELAY_TICKS`. */
    readonly delayTicks?: number;
  };
}

/** The appointment as planted: sentinels bound, the due tick absolute (THR-1479). */
export interface PlantedAppointment {
  readonly locationId: string;
  readonly dueTick: number;
  readonly windowTicks: number;
  readonly counterpartyId?: string;
  readonly missed: AppointmentBlock['missed'];
  /** The `owes_favor` edge that is the promise; removed on kept, marked `broken` on missed. */
  readonly favourEdgeId?: string;
  /**
   * The payoff's flags, carried from `UndertakingAppointmentPayoff` at plant time
   * (THR-1560), because the seed's later readers — the window-closed rewrite and
   * `computeAppointmentPull` — see this block, not the payoff. All optional; absent
   * reads as today's behaviour.
   */
  /** The kept branch's inherited target belongs to it alone; the missed rewrite drops it. */
  readonly inheritSiteAsTarget?: boolean;
  /** Multiplies the travel pull. Absent reads as 1. */
  readonly pullMult?: number;
  /** A seed whose place is lost is dropped (after its favour is released), never fired placeless. */
  readonly requirePlace?: boolean;
  /** Price the slack by hex distance when the road graph has no path (an off-graph place). */
  readonly pricedByHex?: boolean;
}

export interface EncounterAftermathReaction {
  readonly id: string;
  readonly endsIn?: AftermathEnding;
  readonly label: string;
  readonly intent?: string;
  readonly effects: readonly EncounterAftermathReactionEffect[];
  readonly closeAfterSelection?: boolean;
  /**
   * THR-1664 — set only on the synthetic reaction that carries a step's
   * `successMetadata` / `failureMetadata` effects: the band the step resolved to, so
   * a band-aware effect (`sharpen_clue`) reads it. Absent on author-picked reactions.
   */
  readonly stepOutcome?: StepOutcome;
  /**
   * THR-1664 — on the same synthetic reaction: the outcome the action resolves with
   * once this step applies, or absent while it goes on to another step
   * (`terminalActionOutcome`). `sharpen_clue` keys on it, so the lead agrees with
   * the `byOutcome` ending the player reads.
   */
  readonly actionOutcome?: UnifiedActionOutcome;
}

export interface EncounterAftermathSummary {
  readonly encounterId: string;
  readonly outcome: UnifiedActionOutcome;
  readonly overview: string;
  /**
   * The overview's first sentences on their own: who won or lost, and what decided
   * it. The overview still opens with them; this lets a screen show the result
   * apart from the story that follows. Absent on summaries stored before it existed.
   */
  readonly causeLine?: string;
  readonly changes: readonly EncounterAftermathChange[];
  /** Outcome band tag (e.g. 'fortunate' for near_miss). Propagated into EncounterNotification.narrativeTag for toast styling (THR-462). */
  readonly narrativeTag?: string;
  /**
   * Reserved for future "react to what you learned" follow-up options.
   * Gate Duty does not use them yet, but the ending model can.
   */
  readonly reactionPrompt?: string;
  readonly reactions?: readonly EncounterAftermathReaction[];
}

// ─── Nudge Model (THR-773 / WS0) ───────────────────────────────────
//
// A nudge is an authored, essence-priced card the god may play into an
// *attended* encounter step. It shifts the odds; it never picks the outcome.
// The whole feature is opt-in: a step without `nudges` resolves exactly as it
// did before this schema landed (NFP #4, NFP #6).

/**
 * Band rider attached to a nudge — a deterministic remap of the resolved
 * `StepOutcome`, applied after the d100 has already been drawn.
 *
 * `reroll_once` was considered and REJECTED at design audit: any extra draw from
 * the resolution rng stream shifts every downstream consumer for that action.
 * Riders are pure band-mapping and take **zero** draws from any stream, so the
 * same seed plus the same nudges yields the same roll and the same outcome.
 */
export type NudgeRider =
  /** `critical_failure` → `failure`. Every other outcome passes through. */
  | 'no_crit_fail'
  /** `failure` → `success_at_cost` **and** `near_miss` → `success_at_cost`. */
  | 'floor_at_cost'
  /**
   * The Gambit (THR-885). Widens **both** ends: every non-critical band moves one
   * step away from the middle, so a good result gets better and a bad one gets
   * worse. The crits are already at the ends and pass through.
   *
   * This is the one rider that can make an outcome *worse*, which is the point —
   * it is a card the player chooses, not a hazard the world applies.
   */
  | 'all_or_nothing';

/**
 * Which pole of a value axis a nudge card argues for (THR-894).
 *
 * Two authoring forms, one meaning:
 *
 * - **Axis-explicit** `{ axis, toward, weight? }` — the general form. Names the
 *   `ValuePair` it argues on, so it counts only toward a branch deciding on
 *   *that* axis and abstains everywhere else. `toward: 'positive'` is the
 *   first-named pole of the pair (the `+1` direction in `AxiologicalProfile`);
 *   `'negative'` is the second-named pole.
 * - **Axis-implicit** `'a' | 'b'` — the shorthand, legal only where the *host*
 *   declares the axis for the whole beat. Today that is exactly one host: a
 *   meeting `FormativeTest`, whose `valuePair` supplies the axis for every card
 *   in the test (`MeetingStepNudge` narrows to this form). A bare shorthand on
 *   an ordinary encounter step names no axis and therefore abstains from every
 *   branch decision — the template validator warns rather than guessing.
 *
 * - **Route-explicit** `{ route, weight? }` — the N-route form (THR-898). Names a
 *   {@link BranchRoute.key} directly rather than a value axis, for the case a
 *   card argues for one *course* among several toward the same objective
 *   ("slip him a purse") where no axis cleanly separates the options. It counts
 *   only toward the route it names, and abstains from every two-pole decision —
 *   a route key is not an axis and must never be read as one.
 *
 * `weight` scales the card's pull; omitted ⇒ {@link POLE_LEAN_DEFAULT_WEIGHT}.
 * A heavier card is a louder argument, not a better one — it moves the
 * direction the moment takes, never the odds it takes it at (that is
 * `forecastDelta`, deliberately a separate field).
 */
export type StepNudgePoleLean =
  | {
      readonly axis: ValuePair;
      readonly toward: BranchPoleKey;
      readonly weight?: number;
    }
  | {
      readonly route: string;
      readonly weight?: number;
    }
  | 'a'
  | 'b';

/**
 * The two keys a `decidedBy` branch may name (THR-894).
 *
 * Deliberately not free strings: a `decidedBy` branch whose variants key
 * anything else fails template validation at build time rather than silently
 * falling through to `fallback` forever — the THR-844 lesson, where a typo'd
 * family id made 66 of 138 entries permanently unreachable and nothing noticed.
 */
export type BranchPoleKey = 'positive' | 'negative';

/**
 * Authored per-encounter nudge option (THR-772 ruling 3).
 *
 * Lives on `ActionStep.nudges`. `bandProse` keys on the six-value `StepOutcome`
 * (including `near_miss`) — NOT the five-band `EncounterOutcomeBand`, and NOT
 * `OutcomeBand` from `outcomeConsequences.ts`, either of which would type-check
 * while being the wrong domain.
 */
export interface StepNudge {
  /** Unique within the owning template. */
  readonly id: string;
  /**
   * The library card this authored option *is* an instance of (THR-887) — an id
   * in `NUDGE_CARD_LIBRARY`.
   *
   * `id` is unique within its template; this is the shared identity across every
   * template that deals the same card. Two encounters both dealing the core
   * Boost carry different `id`s and the same `libraryCardId`, which is what lets
   * the twilight harvest tally "how often did this god play Boost" across a
   * whole run rather than counting per-template aliases as distinct cards.
   *
   * Absent ⇒ a one-off authored option that is not in the library: playable and
   * fully supported, simply never a candidate for the echo card.
   */
  readonly libraryCardId?: string;
  /** ≤6 words, plain language (interactivePlainness applies). */
  readonly name: string;
  /** Sphere gate; absent ⇒ common pool. */
  readonly sphere?: SphereName;
  /** God-power template id that must be unlocked before this card is playable. */
  readonly requiredUnlock?: string;
  /** Trait-only option; pairs with `UnifiedActionTemplate.traitVariants`. */
  readonly requiredTrait?: string;
  /**
   * The Fellowship (THR-885) — dealt only when the acting mortal is in a group.
   * Like `requiredTrait`, an unmet requirement *hides* the card rather than
   * dimming it: a card the player cannot make true from here is noise, not a goal.
   */
  readonly requiresGroup?: boolean;
  /**
   * The Favor, call variant (THR-885) — dealt only when the acting mortal is owed
   * an unredeemed, unbroken favor by someone. Hides when there is none, same
   * reasoning as {@link requiresGroup}.
   */
  readonly requiresFavor?: boolean;
  /** Essence price at commit. 0 is allowed (trait options). */
  readonly essenceCost: number;
  /** Named forecast modifier contributed as `{ source: 'nudge:<id>', delta }`. */
  readonly forecastDelta: number;
  /** Optional band rider applied at step-outcome selection. */
  readonly rider?: NudgeRider;
  /**
   * Which pole of a value axis this card argues for (THR-894).
   *
   * A card with no lean **abstains**: it moves the odds without arguing for a
   * direction, which is a legitimate and common way to author. Absent ⇒ every
   * shipped card behaves byte-for-byte as it does today (NFP #6).
   *
   * See {@link StepNudgePoleLean} for the two authoring forms.
   */
  readonly poleLean?: StepNudgePoleLean;
  /** WS4 image-library tag; absent ⇒ category generic. */
  readonly imageTag?: string;
  /*
   * `fiction` and `fictionBySetting` are **gone** (THR-1225), completing the
   * retirement Prose Doctrine v2 opened (director ruling 2026-08-25; THR-1224).
   *
   * The doctrine's § *Retired by name* strikes "the flavor quote". THR-1224
   * removed its last reader — `NudgePhaseShell`'s card face — and its word
   * budget; this pass removed the 767 authored strings and the fields
   * themselves. A card says what it does and nothing else: name, effect line,
   * cost, odds.
   *
   * Do not reintroduce either field. A card that wants scene grounding is
   * asking the *prose* to do its job — see the step spine and `bandProse`.
   */
  /** Player guidance, words only (never a number). */
  readonly effectLine: string;
  /** Appended to the step's prose when this nudge was active for that outcome. */
  readonly bandProse?: Partial<Record<StepOutcome, string>>;
  /**
   * Cost channels beyond essence (THR-885). A card may be cheap or free in
   * essence and paid for somewhere else entirely — that is the whole design of
   * The Heavy Hand, The Veil, and The Bargain.
   *
   * Applied once, at commit, through each host system's own API. Absent ⇒ the
   * card costs only its `essenceCost`, exactly as every shipped card does.
   */
  readonly costs?: NudgeCostChannels;
  /**
   * World changes this card makes when it was committed, expressed in the
   * **existing aftermath effect vocabulary** and dispatched through the existing
   * applier (THR-885).
   *
   * Sharing the vocabulary is the design, not a shortcut: every grant a card can
   * make (omen, condition lift, item, mark, favor, ambition) already has exactly
   * one host system that owns it, and reusing `EncounterAftermathReactionEffect`
   * routes the card to that owner instead of minting a second path to the same
   * place — the failure mode the systems inventory exists to prevent.
   *
   * Grants fire once per committed card, *after* the step resolves, so a card's
   * fiction and its world change cannot disagree about whether it happened.
   */
  readonly grants?: readonly EncounterAftermathReactionEffect[];
  /**
   * The Stumble (THR-1179) — the cast key this card's boost works *against*.
   *
   * The odds move by exactly `forecastDelta` either way; what this field changes
   * is whose doing it was. `collectNudgeModifiers` sources the named modifier
   * from the bound cast member instead of from the card, so the test panel
   * reports "the bridge-warden loses their footing" rather than a nameless tilt
   * in the god's favour — which is the entire difference between The Stumble and
   * an ordinary Boost, and the reason the type is hosted on the encounter cast
   * rather than on the forecast pipeline.
   *
   * Accepts a `supportBindings` key (bare, as authored on the template's cast)
   * or a full `$cast:<key>` sentinel; both resolve the same way. A key the scene
   * never bound falls back to card-sourced attribution rather than dropping the
   * modifier — the boost the player paid for always lands (NFP #4).
   */
  readonly opposes?: string;
  /**
   * The Undertow (THR-1179) — the value axis this card drags the mortal along.
   *
   * Applied at dispatch through the **same** `applyDriftMagnitude` accumulator a
   * branch decision drifts through, so a card-driven shift and a choice-driven
   * one are one quantity that decays back toward baseline together. A second
   * drift path would let the two disagree about who this person is becoming.
   *
   * Distinct from {@link poleLean}, which argues a fork the mortal is *already*
   * deciding and moves nothing when the step does not fork. This shifts values
   * unconditionally, because that is the card's printed promise: effective, and
   * it changes who they are.
   */
  readonly valueDrift?: {
    readonly axis: ValuePair;
    /** Pole dragged toward: `positive` = the axis's virtue end. */
    readonly toward: BranchPoleKey;
  };
  /**
   * The Whisper (THR-1179) — what committing this card shows the player.
   *
   * A reveal is a **read**, never a filter: it adds a line to the test panel and
   * changes nothing about which candidates exist or resolve. Intel-gating of
   * encounter candidates stays rejected (THR-138), and this field is the shape
   * that keeps the reveal on the safe side of that line — there is nowhere for it
   * to hide anything, because it only ever produces a sentence.
   */
  readonly reveals?: NudgeRevealKind;
}

/**
 * What a Whisper uncovers (THR-1179).
 *
 * `next_step_demand` — the reach and difficulty of the step *after* this one,
 * which is genuinely unknown pre-commit and is the reveal the type was specced
 * against ("pay to see before you spend"). Rendered in words, never digits.
 *
 * A union of one, deliberately: the second reveal the plan floats (a concealed
 * factor line) needs a concealment concept the panel does not have today, and
 * inventing one to fill out an enum would ship a shape with no reader.
 */
export type NudgeRevealKind = 'next_step_demand';

/**
 * Non-essence prices a nudge card charges (THR-885).
 *
 * Both deltas are signed: The Heavy Hand raises detection, The Veil lowers it;
 * The Bargain pushes doom forward. Zero and absent are the same thing.
 */
export interface NudgeCostChannels {
  /**
   * Detection-pressure delta in the acting mortal's region, applied through
   * `applyDetectionDelta`. Positive = more visible to rivals.
   */
  readonly detectionDelta?: number;
  /**
   * Doom price, in units where `DOOM_CARD_RATE_STEP` is one card's worth. Positive adds a
   * flat push to the clock (`doomCardFlatTicks`, `DOOM_CARDS_PAY_FLAT`); negative slows
   * its rate through `decelerateDoomClock`.
   */
  readonly doomDelta?: number;
  /**
   * Lasting wear on the acting mortal, 0–1, applied through `applyCardWear`
   * (`lossWear.ts`): the same wear a lost story leaves, so it is still there at her
   * next story. Positive only.
   */
  readonly wear?: number;
}

/**
 * Template-level variant applied when the acting agent holds `traitId`
 * (resolved through the same `has_trait` walk as `requiredTraits`).
 *
 * Fail-soft: a variant naming an absent trait — or an `addNudgeIds` entry with
 * no matching `StepNudge` — is inert and warns once.
 */
export interface TraitVariant {
  readonly traitId: string;
  /** Added to the forecast as `{ source: 'trait:<traitId>', delta }`. */
  readonly forecastDelta?: number;
  /** Added to the step's effective difficulty (negative eases the step). */
  readonly difficultyDelta?: number;
  /** Player-facing factor line surfaced alongside the forecast. */
  readonly factorLine: string;
  /** Nudge ids unlocked into the hand by holding this trait. */
  readonly addNudgeIds?: readonly string[];
}

/**
 * An authored for/against line in the step's test panel — the encounter's own
 * account of why the odds sit where they do (THR-820).
 *
 * Distinct from `beat.forecast_factors`, the bare string tuple the contract
 * adapter exposes: that pool carries no sign, so a line drawn from it can only
 * render `neutral`. An authored `StepFactorLine` declares its polarity, which
 * is what lets the panel colour it the way it colours a live `trait:*` line.
 *
 * **Naming its source is a prose rule, not a field.** Per the authoring spec's
 * canon rule 1, the cause lives *in the sentence* ("The mason cut his mark
 * beside the third pin"), exactly as a trait-derived line names its trait. A
 * structured `source` on this type would invite a label beside the line, which
 * is the key:value UX the project rejects.
 *
 * Authoring guardrails (`FACTOR_LINES_MIN`/`MAX`, `NUDGE_WORD_BUDGETS.factorLine`)
 * live in `data/content-eval/nudgeAuthoringConstants.ts` and are warn-level —
 * the renderer draws whatever is authored.
 */
export interface StepFactorLine {
  /** One concrete sentence, ≤`NUDGE_WORD_BUDGETS.factorLine` words. */
  readonly text: string;
  /** Which way this line cuts. Authored, never inferred. */
  readonly polarity: 'for' | 'against';
}

/**
 * A carryover line — how the *previous* step's resolution tilts this one (THR-892).
 *
 * The variance rule says a test-panel factor line earns its place only if it could
 * have read differently on another run. A static authored line cannot: it is the
 * same sentence every time, so it is priced into `difficulty` and belongs in the
 * prose. A carryover line is the one authored factor surface besides trait lines
 * that is **variant by construction** — it is keyed on an outcome the run rolled,
 * so a different roll shows a different line, or none.
 *
 * `forecastDelta` is optional and, when declared, rides the existing named-modifier
 * channel as `carryover:<outcome>` (see {@link CARRYOVER_MODIFIER_SOURCE_PREFIX}).
 * It takes no rng draw of its own — the draw already happened, on the prior step.
 */
export interface StepCarryoverFactorLine extends StepFactorLine {
  /** Additive forecast contribution, same 0–1 channel as a nudge or trait delta. */
  readonly forecastDelta?: number;
}

/**
 * The closed vocabulary a step uses to say what its fill is *about* (THR-1247).
 *
 * Closed on purpose. A free-text tag would let every author invent a private
 * synonym for the same idea, and the dealer's tag-match term would then score
 * against a vocabulary nobody agreed on — which is a scoring bug that reads as
 * a content bug. Widening this union is a spec change (the factory spec
 * documents the list), never a convenience at the call site.
 *
 * First cut: the eight permanent reaches, plus four situation words that cut
 * across them. A reach tag says *what the step tests*; a situation tag says
 * *what kind of trouble it is*.
 */
export type DealContextTag =
  | 'might'
  | 'finesse'
  | 'insight'
  | 'presence'
  | 'craft'
  | 'lore'
  | 'wild'
  | 'shadow'
  | 'social'
  | 'peril'
  | 'labor'
  | 'journey';

/** THR-2227 — a climax step's fit, stored on the action at step entry. */
export interface ClimaxStepFit {
  /** The step this fit belongs to; any other step ignores it. */
  readonly stepIndex: number;
  /** The difficulty every reader of the step uses (the authored one when `fitted` is false). */
  readonly fittedDifficulty: number;
  /** The bare (no-card) chance at that difficulty. */
  readonly bareChance: number;
  /** False when the target could not be bracketed and the authored difficulty stands. */
  readonly fitted: boolean;
  /** Earned cards added to the step's `deal.count` (0 when the step deals none). */
  readonly earnedSlots: number;
  /** The fit came from the held-story floor (`HELD_FLOOR_LIFTS_EVERY_STORY`), not from the step. */
  readonly heldFloor?: boolean;
}

/** THR-1247 — a step's request for cards from the god's Repertoire. */
export interface StepDealDeclaration {
  /**
   * How many cards to deal. Clamped by the dealer so the *composed* hand
   * (authored specials + dealt fill) stays inside `NUDGE_HAND_MIN..MAX` and
   * under `NUDGE_HAND_MAX_TOTAL_DELTA`; a step asking for more than the hand
   * can hold gets what fits rather than an oversized hand or an error.
   */
  readonly count: number;
  /** What this step is about, for the dealer's context-match term. Absent ⇒ scoring proceeds on sphere and provenance alone. */
  readonly tags?: readonly DealContextTag[];
  /**
   * Card types this step refuses to be dealt — the escape hatch for a scene
   * where a type would be nonsense (no Fellowship card in a solitary vigil).
   * Prefer authoring a special over excluding widely: a long exclude list is a
   * sign the step wants an authored hand, which is still legal.
   */
  readonly exclude?: readonly NudgeCardTypeId[];
  /**
   * 2026-12-31 — this hand is never given the one trade card every story hand holds
   * (`HAND_ALWAYS_HOLDS_A_TRADE`). Stamped on chores, whose losses wear nobody.
   */
  readonly noTrade?: boolean;
}

export interface ActionStep {
  readonly reach: ReachDomain;
  readonly duration: { readonly min: number; readonly max: number };
  readonly difficulty: number; // 0-1
  /**
   * Opt-in for state-derived difficulty during resolution. Declarative by
   * design — a serializable enum rather than a function, so the generated action
   * catalog and the running game cannot disagree about a step's price.
   *
   * - `'intel_sensitive'` — actionable intelligence eases the roll.
   * - `'target_tier_scaled'` (THR-1073) — difficulty *and* duration come from the
   *   authored per-tier ramp in `attachment-tier-content.ts`, indexed by the
   *   target artifact's current tier. Pair with `essenceCostContext` on the
   *   template so the price ramps alongside the difficulty. The duration half
   *   was unimplemented until THR-1100 — this line described it from the start,
   *   and `tierScaledDuration` is what finally made the sentence true; the
   *   marker stayed one enum rather than splitting, because both numbers are
   *   per-step and both index off the same source tier.
   * - `'opponent_rated'` (THR-1537) — difficulty comes from the opponent's card
   *   (Dread for a nerve step, Might for a clash) plus the opponent's own
   *   modifier delta. Implied by {@link fightRole}; a step carrying it without a
   *   `fightRole` resolves as a clash.
   */
  readonly difficultyContext?: 'intel_sensitive' | 'target_tier_scaled' | 'opponent_rated';
  /**
   * THR-1537 — the fight marker. A step with a `fightRole` is a fight step: it is
   * rated against its opponent's card, resolves at `FIGHT_STEP_SCALE` whatever
   * the template's scale, may have its reach overridden by the card, and reads
   * the fighter's standing modifiers in a combat context. Every fight behaviour
   * is engine logic keyed on this field; authors write no fight effects.
   * Absent ⇒ an ordinary step, byte-identical to before.
   */
  readonly fightRole?: FightRole;
  /**
   * THR-1537 — the cast key naming this fight step's opponent, resolved like
   * `StepNudge.opposes` against the action's `supportBindings`. **When set it
   * must bind**: an unbound ref never falls back to the action's target. Absent
   * ⇒ the opponent is the action's target.
   */
  readonly opponentRef?: string;
  /**
   * THR-1556 (duels plan doc §1) — the fight's mode, stamped by `fightBlock`.
   * `'agent'` makes the fight **opposed**: the opponent rolls too, on its own
   * stream, and both sides carry a per-fight clock. Absent ⇒ `'npc'`, the fight
   * block's one-roller fight, byte-identical to before.
   */
  readonly fightMode?: import('./fight').FightMode;
  readonly onSuccess: readonly GraphOp[];
  readonly onFailure: readonly GraphOp[];
  readonly failBehavior: StepFailBehavior;
  readonly narrativeTemplate?: string;
  readonly successMetadata?: ActionStepOutcomeMetadata;
  readonly failureMetadata?: ActionStepOutcomeMetadata;
  /** Narrative afterimage shown in Scene So Far on success (replaces bare "Succeeded"). */
  readonly successAfterimage?: string;
  /** Narrative afterimage shown in Scene So Far on failure (replaces bare "Failed"). */
  readonly failureAfterimage?: string;
  /** Band-specific afterimage overrides. When present, these take priority over
   *  successAfterimage/failureAfterimage for the named outcome band.
   *  When absent, falls back to successAfterimage or failureAfterimage with a
   *  `[band]` debug prefix so missing content is visible without breaking players. */
  readonly successAtCostAfterimage?: string;
  readonly criticalSuccessAfterimage?: string;
  readonly criticalFailureAfterimage?: string;
  /**
   * THR-1543 — the near-miss band's own afterimage (a fight's "holds, badly" /
   * "trades blows"). Absent ⇒ `successAfterimage`, as before.
   */
  readonly nearMissAfterimage?: string;
  /**
   * THR-1543 (fight block §12) — mid-fight events an author merged into this
   * fight's complication pool through `fightBlock(spec).complications`. Read only
   * on a fight step, alongside the shared `inFight` pool.
   */
  readonly fightComplications?: readonly import('./complication').ComplicationTemplate[];
  /** THR-773: authored nudge hand for this step. Absent ⇒ no hand, no nudge path. */
  readonly nudges?: readonly StepNudge[];
  /**
   * THR-1247 — the **deal declaration**: how many cards this step asks the god's
   * Repertoire to fill the hand with, on top of whatever {@link nudges} authors.
   *
   * The hybrid landing. An encounter authors only its **specials** — the 0–2
   * cards only *it* could offer — and declares a fill; the dealer supplies the
   * rest from cards the player already holds, so a hand reads as *this god's*
   * hand in any scene rather than as whatever its author happened to like.
   *
   * **Absent ⇒ no dealing, and today's behavior byte-identical** (NFP #6). Every
   * shipped template is untouched by construction; a fully-authored hand stays
   * legal forever.
   *
   * Dealing is pure and zero-PRNG (see `dealHand`): the same repertoire and the
   * same declaration always produce the same fill, so a dealt hand replays from
   * a save exactly as an authored one does.
   */
  readonly deal?: StepDealDeclaration;
  /**
   * THR-2227 (plan THR-2204 slice 2) — fit this step's bare (no-card) chance to the
   * given target for the acting mortal. The fit is computed once on step entry and
   * stored on the action (`UnifiedAction.climaxFit`); `resolveStepDefinition` then
   * hands every reader the fitted difficulty, so the forecast and the roll read one
   * value (Law 18). The authored `difficulty` stays the fallback. Absent ⇒ no fit.
   */
  readonly fitBareForecast?: number;
  /**
   * The bare (no-card) chance of this step is lifted towards this for the acting mortal:
   * when it stands under it, the step's difficulty is fitted down on entry, through the
   * same stored fit as `fitBareForecast`, as far as difficulty 0 (a mortal with no hand
   * for the reach can still stand under it). A step already above it keeps its authored
   * difficulty. It changes nothing else about the step (hand, play limit).
   */
  readonly bareFloor?: number;
  /**
   * THR-2227 — a named exception to the dealer's hand ceiling (`DEAL_HAND_MAX`).
   * Absent on every step but the Apotheosis's deciding step, so every other hand
   * keeps the constant.
   */
  readonly handMax?: number;
  /** THR-2227 — the matching exception to `DEAL_HAND_MAX_TOTAL_DELTA`. */
  readonly handMaxTotalDelta?: number;
  /**
   * THR-2227 — earned cards on top of `deal.count`, counted from state at step entry
   * (`apotheosisEarnedSlots`) and stored on `climaxFit.earnedSlots`. Only
   * `'apotheosis'` exists.
   */
  readonly dealEarned?: 'apotheosis';
  /**
   * THR-820: ≤`REACH_PURPOSE_MAX_WORDS` (4) words, plain — what this step is
   * *testing*, rendered beside the reach in the test panel. "Read the lock",
   * not "The mason's puzzle awaits". Absent ⇒ the panel renders reach +
   * difficulty alone, which is what every pre-nudge template does.
   */
  readonly purposeLine?: string;
  /**
   * THR-820: authored for/against lines for the test panel. When present these
   * are the panel's factor lines; when absent it falls back to the contract's
   * unsigned `beat.forecast_factors`, which can only render `neutral`. Live
   * trait-variant lines are appended in either case — they are derived, not
   * authored here.
   */
  readonly factorLines?: readonly StepFactorLine[];
  /**
   * THR-892: outcome-keyed lines describing how the *previous* step's resolution
   * tilts this one. Resolved against `UnifiedAction.stepOutcomes[currentStep - 1]`,
   * so the first step of an encounter never draws one and a step whose predecessor
   * landed on an unauthored band draws nothing rather than a fallback.
   *
   * This is the one authored factor surface besides trait lines that survives the
   * variance rule — see {@link StepCarryoverFactorLine}.
   */
  readonly carryoverFactorLines?: Partial<Record<StepOutcome, StepCarryoverFactorLine>>;
}

// ─── Branching step support ────────────────────────────────────

/**
 * A branching step definition — the step to execute depends on
 * which choice the player made at a prior step.
 * Discriminated from ActionStep by the presence of `branchOnStep`.
 *
 * SCOPE (THR-191): step-level branching is exclusive to *branching
 * encounters* in `src/data/encounters/` (authored via the
 * `encounter-pipeline` skill). Linear-template encounters — guild,
 * social, tavern, combat, borderland — must NOT use ActionStepBranch.
 * Their player-choice surface is aftermath reactions and, optionally,
 * `BranchAwareAftermathConfig.variants`. If a linear template needs a
 * mid-quest fork, that is a signal it should be promoted to a branching
 * encounter, not that the linear format should carry step branching.
 * See `Docs/plans/2026-05-15-thr-191-actionstepbranch-linear-template-scope.md`.
 */
export interface ActionStepBranch {
  /** Step index (0-based) whose choiceId determines the variant. */
  readonly branchOnStep: number;
  /** Map from choiceId → step definition. */
  readonly variants: Readonly<Record<string, ActionStep>>;
  /** Fallback step if the choice was not recorded (e.g., disregarded). */
  readonly fallback: ActionStep;
  /**
   * Opt-in: let the **acting mortal** decide this fork from who they are,
   * instead of waiting for a recorded `choiceId` (THR-894).
   *
   * Absent ⇒ today's behavior exactly: the branch reads `choiceHistory` for a
   * `choiceId` and falls back when none is there. That path is why branches
   * authored *today* can only ever take `fallback` — the one thing that ever
   * recorded a `choiceId` was the retired player-pick (`authoredChoices`).
   *
   * Present ⇒ at the moment `branchOnStep` resolves, the engine reads the
   * mortal's live position on {@link BranchPoleDecision.axis} (their standing
   * `AxiologicalProfile` baseline plus accumulated drift), adds the net
   * {@link StepNudge.poleLean} of the cards the god committed on that step, and
   * records the resulting key through the **existing** choice-history path.
   * `variants` must then key exactly the decision's keys — `'positive'` /
   * `'negative'` in pole mode, the declared route keys in route mode — so the
   * decision arrives at `resolveStepDefinition` as an ordinary recorded choice
   * and no second branch-resolution path exists.
   *
   * The player never picks. They lean; the mortal chooses; the choice is theirs
   * to keep — it drifts their axis toward the pole they took.
   */
  readonly decidedBy?: BranchDecision;
}

/**
 * A two-pole agent-decided fork (THR-894): one axis, two opposed answers.
 *
 * The question is *which way* a mortal leans, so `variants` key `'positive'` and
 * `'negative'` and the decision is a signed number collapsed to a side.
 */
export interface BranchPoleDecision {
  /** The value axis this fork is a question about. */
  readonly axis: ValuePair;
}

/**
 * One course toward the objective in an N-route fork (THR-898).
 *
 * A route is not a pole. Poles are the two ends of one question; routes are
 * several *different* questions pointing at the same door — bribe the wainwright
 * (Gold), intimidate him (Iron), win him over (Heart). What separates them is
 * primarily **capability**: the mortal takes the course they are actually good
 * at, which is why {@link reach} is required and {@link axis} is not.
 */
export interface BranchRoute {
  /** Variant key this route selects. Unique within the branch. */
  readonly key: string;
  /** The reach whose capability makes this course come naturally to the mortal. */
  readonly reach: ReachDomain;
  /**
   * Optional value axis this course *also* speaks to. Present ⇒ the mortal's
   * standing on it counts toward the route, and taking the route drifts them —
   * exactly as a two-pole decision does. Absent ⇒ the route is a pure question
   * of competence and nothing drifts.
   */
  readonly axis?: ValuePair;
  /** Which pole of {@link axis} this course sits at. Required when `axis` is present. */
  readonly toward?: BranchPoleKey;
}

/**
 * An N-route agent-decided fork (THR-898): several courses, one objective.
 *
 * `variants` must key exactly the declared route keys — same contract as pole
 * mode, same reason (a key that matches nothing is silently unreachable
 * forever, the THR-844 shape).
 */
export interface BranchRouteDecision {
  readonly routes: readonly BranchRoute[];
}

/**
 * Configuration for an agent-decided branch: two poles (THR-894) or N routes
 * (THR-898). Discriminated by the presence of `routes` — see
 * {@link isRouteDecision}.
 */
export type BranchDecision = BranchPoleDecision | BranchRouteDecision;

/** Type guard: distinguish an N-route decision from a two-pole one. */
export function isRouteDecision(decision: BranchDecision): decision is BranchRouteDecision {
  return 'routes' in decision;
}

/**
 * A step in a template is either a concrete ActionStep or a branch point.
 */
export type ActionStepOrBranch = ActionStep | ActionStepBranch;

/** Type guard: distinguish branching steps from concrete steps. */
export function isActionStepBranch(step: ActionStepOrBranch): step is ActionStepBranch {
  return 'branchOnStep' in step;
}

/**
 * One concrete step a template can actually run, with the position and arm it
 * runs at.
 *
 * A `steps[]` walk that skips branch nodes sees only half of a forked encounter:
 * the arms carry their own prose, hand, reach, difficulty and outcome metadata,
 * and none of it is reachable from the branch node itself. Every gate that
 * filtered branches out was therefore checking the plain half and reporting
 * green over the rest — the defect THR-1273 measured, where three editorial
 * defects sat in the unchecked half of the factory's first `personality_fork`
 * and would have shipped.
 *
 * The walk lives here, beside {@link isActionStepBranch}, because its callers
 * span the contract, the hand checklist, grant liveness and the gate runner —
 * modules that already import this one and cannot all import each other.
 */
export interface RunnableStepSite {
  /** The concrete step. */
  readonly step: ActionStep;
  /** Index in `template.steps` of the *position* this step runs at. */
  readonly index: number;
  /**
   * Branch arm this step is: a `variants` key, or `'fallback'`. Absent for a
   * plain step, which is the discriminator — never test the step itself.
   */
  readonly variantKey?: string;
  /** Message label: `step 2`, or `step 2 variant 'positive'`. */
  readonly label: string;
}

/**
 * Every concrete step the template can run, branch arms included, each tagged
 * with where it sits.
 *
 * Ordered by position, and within a branch by `variants` insertion order then
 * `fallback`, so a message's step numbering matches the authored file.
 */
export function runnableStepSites(
  steps: readonly ActionStepOrBranch[] | undefined,
): readonly RunnableStepSite[] {
  const out: RunnableStepSite[] = [];
  for (const [index, entry] of (steps ?? []).entries()) {
    if (!isActionStepBranch(entry)) {
      out.push({ step: entry, index, label: `step ${index}` });
      continue;
    }
    const seen = new Set<ActionStep>();
    for (const [key, variant] of Object.entries(entry.variants)) {
      seen.add(variant);
      out.push({
        step: variant,
        index,
        variantKey: key,
        label: `step ${index} variant '${key}'`,
      });
    }
    // A `fallback` that *is* one of the variants is the same arm named twice —
    // the common shape, since a fork usually falls back to one of its poles.
    // Emitting it again would double every violation found on that arm and
    // report a step count the authored file does not contain. Dedup is by
    // identity and scoped to this branch: the same step object at a *different*
    // position is a different position the player traverses, and stays.
    if (!seen.has(entry.fallback)) {
      out.push({
        step: entry.fallback,
        index,
        variantKey: 'fallback',
        label: `step ${index} variant 'fallback'`,
      });
    }
  }
  return out;
}

/**
 * Branch-aware aftermath — different summaries per choice path.
 * Resolved at aftermath assembly time by inspecting choice history.
 */
export interface BranchAwareAftermathConfig {
  /** Step index (0-based) whose choiceId determines the aftermath variant. */
  readonly branchOnStep: number;
  /** Map from choiceId → aftermath definition. */
  readonly variants: Readonly<Record<string, AftermathVariant>>;
  /** Fallback aftermath if choice was not recorded. */
  readonly fallback: AftermathVariant;
}

/** THR-1936 — band → ordinary aftermath effects (see `UnifiedActionTemplate.outcomeEffects`). */
export type OutcomeEffectsTable = Readonly<Partial<Record<UnifiedActionOutcome, readonly EncounterAftermathReactionEffect[]>>>;

export interface AftermathVariant {
  readonly overview: string;
  /** THR-1936 — this path's outcome table; replaces the template's for the resolution. */
  readonly outcomeEffects?: OutcomeEffectsTable;
  readonly changes: readonly EncounterAftermathChange[];
  readonly reactionPrompt?: string;
  readonly reactions?: readonly EncounterAftermathReaction[];
  /**
   * Outcome-banded overrides of this variant (THR-969) — the ending reflects how
   * the encounter ended, not only which route was taken.
   *
   * Optional and additive (NFP #6): a variant without it resolves exactly as it
   * did before this field existed. Authored on the variant itself, so both a
   * choice-keyed `variants[choiceId]` entry and the `fallback` may carry bands —
   * which is what lets a choice-less encounter (`encounter.slice.unsafe_bridge`)
   * have distinct endings at all.
   */
  readonly byOutcome?: Readonly<Partial<Record<UnifiedActionOutcome, AftermathOutcomeOverride>>>;
}

/**
 * One outcome band's authored overrides of an {@link AftermathVariant} (THR-969).
 *
 * Every field is optional and layers over the un-banded variant field by field,
 * so a band may restate only what actually differs — a band that changes the
 * closing paragraph but keeps the same consequences authors `overview` alone.
 */
export interface AftermathOutcomeOverride {
  readonly overview?: string;
  readonly changes?: readonly EncounterAftermathChange[];
  readonly reactionPrompt?: string;
  readonly reactions?: readonly EncounterAftermathReaction[];
}

/**
 * Layer an outcome band's overrides onto an already-chosen aftermath variant (THR-969).
 *
 * A band the variant does not author leaves every field as the un-banded variant
 * had it — fail-soft by construction (NFP #4), so an encounter ending in an
 * outcome nobody wrote prose for still renders its base ending rather than
 * throwing or blanking.
 *
 * Keyed on `UnifiedActionOutcome` — the value `UnifiedAction.outcome` actually
 * carries at the aftermath assembly site. Deliberately NOT the five-band
 * `EncounterOutcomeBand` (a trace type), NOT the six-value `StepOutcome`, and NOT
 * `OutcomeBand` from `outcomeConsequences.ts`; each would type-check while being
 * the wrong domain — the same trap {@link StepNudge}'s `bandProse` documents.
 */
export function applyAftermathOutcomeBand(
  variant: AftermathVariant,
  outcome?: UnifiedActionOutcome,
): AftermathVariant {
  if (!outcome) return variant;
  const band = variant.byOutcome?.[outcome];
  if (!band) return keepEnding(variant, outcome);
  return keepEnding({
    ...variant,
    overview: band.overview ?? variant.overview,
    changes: band.changes ?? variant.changes,
    reactionPrompt: band.reactionPrompt ?? variant.reactionPrompt,
    reactions: band.reactions ?? variant.reactions,
  }, outcome);
}

/** Drop the rows and answers tagged for the other ending. Untouched when none is. */
function keepEnding(variant: AftermathVariant, outcome: UnifiedActionOutcome): AftermathVariant {
  const other: AftermathEnding = LOSS_OUTCOMES.has(outcome) ? 'won' : 'lost';
  const tagged = (x: { readonly endsIn?: AftermathEnding }) => x.endsIn === other;
  if (!variant.changes?.some(tagged) && !variant.reactions?.some(tagged)) return variant;
  return {
    ...variant,
    changes: variant.changes.filter(c => !tagged(c)),
    reactions: variant.reactions?.filter(r => !tagged(r)),
  };
}

/**
 * Resolve the authored aftermath variant for a finished encounter (THR-969).
 *
 * Resolution order is **choice → outcome band → base variant → fallback**: the
 * choice keying (THR-191) picks the variant, then {@link applyAftermathOutcomeBand}
 * layers the band on top of it. Pure lookup, no PRNG — the band is read from the
 * already-resolved outcome, so this adds no rng to the tick (NFP #3).
 *
 * Single implementation on purpose. The engine's aftermath assembly and the stage
 * adapter each had their own copy of the choice lookup; two resolvers over one
 * authored config is the shape that silently drifts, and a UI copy that missed the
 * band would render the un-banded ending the engine had already resolved past.
 *
 * Fail-soft on a config with no reachable base (THR-1038, NFP #4). `fallback` is
 * declared required, so a config that arrives without one is already outside the
 * type — but the red baseline (THR-489) means such a literal compiles, and 15
 * shipped mercenary templates did exactly that. The old body then read `byOutcome`
 * off `undefined` and threw on *every* resolved action, swallowed by the tick
 * loop's fail-soft envelope: no crash, no red test, and the authored aftermath
 * silently reaching nobody. Returning the empty variant keeps the tick loop's
 * contract without pretending the content is fine — the loud gate is the corpus
 * test in `unifiedTemplateAftermathReachability.test.ts`, which fails on a config
 * missing its fallback rather than waiting for a player to walk into it.
 */
export function resolveAftermathVariant(
  config: BranchAwareAftermathConfig,
  choiceHistory?: readonly EncounterChoiceMemory[],
  outcome?: UnifiedActionOutcome,
): AftermathVariant {
  const branchChoice = choiceHistory?.find(c => c.stepIndex === config.branchOnStep);
  const base = branchChoice
    ? config.variants[branchChoice.choiceId] ?? config.fallback
    : config.fallback;
  const authoredLoss = LOSS_OUTCOME_ORDER.find(o => base?.byOutcome?.[o]);
  if (base && outcome && LOSS_OUTCOMES.has(outcome) && !base.byOutcome?.[outcome] && (authoredLoss || isWinShapedVariant(base))) {
    // 2026-12-06 — a lost encounter never wears the win's ending. An un-banded
    // variant that hands out a gain is written for the encounter going well
    // ("the child walked"), so a loss with no band of its own first borrows the
    // nearest authored loss band, and failing that shows no authored ending at
    // all: the engine's own result line and derived consequences then stand
    // alone, which is thin but true. A variant with no gain in it is written to
    // hold either way ("the deal is done or it isn't") and stays, unless its author
    // wrote a loss band: that band is then the ending for every kind of loss.
    return authoredLoss ? applyAftermathOutcomeBand(base, authoredLoss) : { ...EMPTY_AFTERMATH_VARIANT, byOutcome: base.byOutcome };
  }
  return applyAftermathOutcomeBand(base ?? EMPTY_AFTERMATH_VARIANT, outcome);
}

/** A variant that hands out a gain is an ending for the encounter going well. */
export function isWinShapedVariant(variant: AftermathVariant): boolean {
  return variant.changes.some(change => change.polarity === 'gain');
}

/** The outcomes that mean the mortal lost. */
export const LOSS_OUTCOMES: ReadonlySet<UnifiedActionOutcome> = new Set<UnifiedActionOutcome>([
  'failure', 'critical_failure', 'contested_lost',
]);
/** Which authored loss band a loss without its own borrows first. */
const LOSS_OUTCOME_ORDER: readonly UnifiedActionOutcome[] = ['failure', 'contested_lost', 'critical_failure'];

/**
 * The variant substituted when a config carries no reachable base (THR-1038).
 *
 * Deliberately empty rather than apologetic: an aftermath surface renders nothing
 * for it, which is what "this template has no authored ending" should look like.
 * A placeholder sentence here would ship prose no author wrote.
 */
export const EMPTY_AFTERMATH_VARIANT: AftermathVariant = Object.freeze({
  overview: '',
  changes: Object.freeze([]) as readonly EncounterAftermathChange[],
});

/**
 * One slot's authored prose variants along one identity axis (THR-573).
 *
 * `variants` maps an axis value (a `sublocationTypeId` for the `place` axis, an
 * `npcRole` for `counterpartRole`) to the authored fragment for that value, and MUST
 * carry the `'*'` default key. That declared-default invariant — transplanted from the
 * `{cast:*}` system — is what lets authored prose reference its own slots unguarded:
 * a declared slot always resolves, so an unmapped context degrades to the default
 * rather than leaking a raw token. Resolution is a pure lookup, no PRNG.
 */
export interface ContextFragmentSet {
  /** Slot name referenced from prose as `{frag:<slot>}`, e.g. 'opening'. */
  readonly slot: string;
  /** Axis this slot varies on — an identity axis (`SURFACE_FRAGMENT_AXES`), or a
   * coloration axis (`COLORATION_FRAGMENT_AXES`, THR-1635). Coloration sets are built at
   * render time from the shared culture/sphere tables; a template that *authors* one is
   * reported by surface enumeration, since v1 keeps those tables the only source. */
  readonly axis: 'place' | 'counterpartRole' | 'setting' | 'foundation' | 'sphere';
  /** axisValue -> authored prose. MUST contain the `'*'` default key. */
  readonly variants: Readonly<Record<string, string>>;
}

/**
 * THR-1811 (decided THR-1794) — where a god card sits on the run's ladder and how a
 * god comes to hold it. Data on the card, so the distribution is tuned by editing the
 * template, never code. Not `rarityTier` (that is visual weight, with 30+ readers).
 */
export interface CardProgression {
  /** Rung (1–4) from which the card can be offered or gifted. */
  readonly tier: 1 | 2 | 3 | 4;
  /** 'market' = the world may offer it for a price; 'gift' = it arrives only by a beat. */
  readonly offer: 'market' | 'gift';
  /** For a gift: the beat that gives it. 'rung' = the rung beats; 'signature' = the reach-signature path. */
  readonly giftBy?: 'spine' | 'milestone' | 'rung' | 'signature';
  /** true = the same card for every god: no identity weighting, priced in the god's primary. */
  readonly generic: boolean;
  /** Sphere whose earned essence pays. Defaults to `sphereAffinity`. Required on a sphereless, non-generic market card. */
  readonly pricedIn?: SphereName;
  /** Scales how often the card is offered. Default 1. */
  readonly offerWeight?: number;
  /**
   * Review flags for content passes (e.g. 'merge', 'whispers'). One flag is read by a
   * game system: `'answers_prayer'` (THR-1935) marks a card whose successful cast
   * answers a hungry town's prayer (`engine/prayers.ts`, `answersPrayer.test.ts`).
   */
  readonly flags?: readonly string[];
}

/** THR-2096 — how a template binds the faction it is about (`factionEncounterBinding.ts`). */
export type FactionBindingMode = 'posting' | 'member' | 'rival';

export interface UnifiedActionTemplate {
  // Identity
  readonly id: string;
  /** Narrative significance tier. Drives visual treatment. Not the progression ladder (see `progression`, THR-1811). */
  readonly rarityTier: RarityTier;
  /**
   * THR-1811: where a god card sits on the run's ladder and how a god comes to hold it.
   * Required on every ascendant-castable template by `check:god-card-progression`;
   * absent on mortal-only templates. Read by `src/engine/godProgression.ts`.
   */
  readonly progression?: CardProgression;
  /** Attention tier classification — controls how this action surfaces to the player. */
  readonly intrinsicTier: AttentionTier;
  /**
   * The scene is about somewhere else (a runner bringing word from a far wall). It fires
   * wherever the actor stands, so the opening never adds a line about the ground under
   * their feet (`proseEnrichment.ts`, opening coloration). Absent = coloured as usual.
   */
  readonly aboutElsewhere?: boolean;
  /**
   * Daily life (THR-1715, UL: *Daily life*): a chore — authored
   * `threatRating: 'trivial'` on a raw encounter. It still happens, archives and
   * has consequences, but it never notifies, never asks the god, and is never a
   * row in the Chapter Ledger's default view or badge. Orthogonal to
   * `intrinsicTier` on purpose. Absent = story. Read through
   * `isRoutineTemplate` (`engine/attentionCadence.ts`).
   */
  readonly routine?: boolean;
  /**
   * THR-1982 — the protagonist roles this template's premise casts. When set, an actor
   * whose `npcRole` is outside the list does not draw it; an actor with no `npcRole`
   * passes (fail-open). Read by the `protagonist_role_fit` filter stage
   * (`encounterFilterPipeline.ts`). An empty list is treated as unset.
   */
  readonly protagonistRoles?: readonly NpcRole[];
  readonly name: string;
  /**
   * THR-2096 — the title with tokens (`{faction}`, `{rival_faction}`), enriched against
   * the scene's context where an encounter is shown by name (veil header, aftermath,
   * the clock's "held by", the chronicle). `name` stays the token-free fallback every
   * other surface reads. Resolve through `resolveEncounterTitle`.
   */
  readonly nameTemplate?: string;
  readonly reach: ReachDomain;
  readonly crudType: 'create' | 'read' | 'update' | 'delete';
  /**
   * Words another piece of content may find this one by (THR-1488, slice 4 of
   * THR-1481) — the encounter half of the content-tag vocabulary.
   *
   * **Author the `form` and `family` axes only.** `reach` and `sphereAffinity` are
   * typed fields already, so their tags are *projected* at index time by
   * `effectiveTags` and authoring them again is a contradiction the contract test
   * fails by name. What belongs here is the axis no field carries: which family of
   * errand or night this template is one of, so a sequel can be planted by family
   * (`{ kind: 'encounter_template', tags: ['#circle_errand'] }`) rather than by a
   * literal id that rots the moment the template is renamed.
   *
   * The type is only `#`-prefixed, not the closed union: membership in
   * `CONTENT_TAGS` is enforced on the *authored literal* by `contentTags.test.ts`
   * and the gates, never by narrowing the reader — the rule the vocabulary states
   * for node-property tags, for the same reason (a saved world and a fixture may
   * carry spellings the vocabulary does not seat, and a matcher that dropped them
   * would widen silently).
   *
   * Optional and absent on the whole corpus at introduction, so every template
   * that does not author it reads exactly as it did before (NFP #6).
   */
  readonly tags?: readonly ContentTag[];
  /**
   * The authored kind of encounter — `explore`, `assist`, `duel`, `trade`, … — as the
   * raw entry wrote it (THR-1641). The four raw-entry converters used to spend it on
   * `crudType` and drop it, so the word was lost at conversion. It is kept here so the
   * encounter kind can *project* it as a tag (`#explore`, `#trade`, …) through
   * `effectiveTags`, which is what gives the place-trait bonus rows tags with bearers.
   *
   * Never authored by hand on a direct template: it is a passthrough from the raw
   * entry shapes only. Absent on every direct template, which projects nothing.
   */
  readonly encounterType?: string;

  // Scale & Priority
  readonly scale: ActionScale;

  // Steps (1 = simple, 2+ = encounter-like)
  readonly steps: readonly ActionStepOrBranch[];

  // Costs
  readonly apCost: number; // typically 1
  readonly essenceCost?: number; // divine actions only
  /**
   * Opt-in for a target-derived price (THR-1073). Absent → `essenceCost` is the
   * price, as it is for every other card in the catalog.
   *
   * `'target_tier_scaled'` reads the authored ramp in `attachment-tier-content.ts`
   * indexed by the target artifact's current tier, so advancing Mythic→Legendary
   * costs more than Mundane→Storied. Declarative rather than a function for the
   * reason given on {@link ActionStep.difficultyContext}: the template is
   * serialized into the generated action catalog, where a function would vanish.
   *
   * Pair it with `difficultyContext: 'target_tier_scaled'` on the step — the
   * markers sit at two levels because the two numbers do (price is per-template,
   * difficulty is per-step). Resolved through `tierScaledEssenceCost`, which is
   * the only reader; see `src/engine/targetTierScaling.ts`.
   */
  readonly essenceCostContext?: 'target_tier_scaled';

  // Filtering
  readonly actorAffinities: readonly ActorType[];
  /**
   * Minimum living company members required for this template to be eligible
   * (THR-74). Only meaningful on templates whose `actorAffinities` include
   * `'group'`; party-exclusive content sets it to 2+, so a lone agent — or a
   * company whittled down below the floor — never draws it. Omit → no floor,
   * which is the correct default for a template a solo agent may also take.
   */
  readonly minGroupMembers?: number;
  /**
   * Only eligible when an opposing band shares the drawer's hex (THR-731).
   *
   * Set by the confrontation family, whose whole subject is a specific enemy: a
   * Den Assault with no den to assault, or a Guild Falls with no guild standing
   * in the way, is an encounter about nobody. The gate is a template flag rather
   * than an id list in the engine so the predicate stays authorable — a later
   * confrontation opts in by declaring it, not by being added to a set that rots.
   */
  readonly requiresOpposingBand?: boolean;
  /**
   * Only drawable where a living lair monster stands (THR-1545, monsters plan doc §4).
   *
   * The draw location, resolved to its outer tier, must be a lair whose
   * `namedEliteId` names a node that `isMonster` and is not deceased. A hunt that
   * fights a named beast is not offered where there is no beast to fight. Like
   * `requiresOpposingBand`, the gate can only hide content. Seeds by `templateId`
   * skip the draw filters; they carry the beast through `inheritContext` instead.
   */
  readonly requiresLiveMonster?: boolean;
  /**
   * The scene is about one named faction (THR-2096) — the generic `fa.*` set-pieces.
   * `'posting'`: the actor's own faction present at the location, else the faction
   * present there. `'member'`: the actor's own faction present there, no fallback (a
   * scene only a member can be in). `'rival'`: the actor's own faction and a declared rival.
   * Resolved by `factionEncounterBinding.ts`; it fills `{faction}` / `{rival_faction}`
   * in the prose and `nameTemplate`. Like `requiresLiveMonster`, the gate only hides
   * content: with no faction to bind the template is not offered.
   */
  readonly bindsFaction?: FactionBindingMode;
  /**
   * A decisive loss in a group contest on this template never kills (THR-731).
   *
   * The casualty roll is otherwise unconditional on a decisive loss, which would
   * make every rung of band conflict the same rung. The Standoff exists precisely
   * so conflict at company scale is not only ever slaughter: losing it costs
   * cohesion, standing, and the ground — not a life. Omit for the ordinary lethal
   * default.
   */
  readonly contestNonLethal?: boolean;
  /**
   * Drawable by a **broken** mortal (THR-773). Broken agents are excluded from
   * all candidacy except templates that opt in here — the WS5 rebuild encounters
   * that form the road back out. Omit for the ordinary default: a broken mortal
   * is out of the story until they mend.
   *
   * Inert until `BROKEN_GATE_ENABLED` flips (a WS5 Done-when, gated on those
   * rebuild encounters actually existing).
   */
  readonly drawableWhileBroken?: boolean;
  /**
   * Drawable by **the decision board** (THR-1526). Omit (or `true`) for the ordinary
   * default: the encounter cache registers the template at every location its
   * envelope matches, and any mortal there may be offered it.
   *
   * `false` marks a **seed-only sequel** — a template whose opening assumes its parent
   * (a promise made, a family met, a word broken). It starts only when something
   * *names* it: a seed (`templateId` or `query`), an appointment's kept or missed
   * branch, a trigger, or a debug spawn (`?spawn=`, `spawn encounter`). The cache
   * build (`isDrawable`, `encounterCache.ts`) and the delivery-beat filter skip it;
   * seed resolution is untouched, so a named sequel still resolves.
   *
   * Unrelated to *Draw Together* and to the reward/consequence draws — "drawn" here
   * means offered unprompted by the board. Keep the template in its catalog array
   * (the query catalog reads it) and keep its `locationSubtypes` (`eligibleAt` reads
   * them); this flag is the only thing that keeps it off the board.
   */
  readonly drawable?: boolean;
  /**
   * Trait gate (THR-801) — every predicate must be satisfied for this template
   * to be drawable. Evaluated in `filterByPrerequisites` (stage 3 of the encounter
   * filter pipeline) through the shared THR-786 resolver, so each `traitId` is a
   * **ref**: node id, short id, display name, or tag, matched on ANY-of.
   *
   * The engine side shipped with THR-773/THR-786 while this declaration did not,
   * which made the field a phantom API — read every tick, declarable by nobody,
   * and the source of all eight of `encounterFilterPipeline.ts`'s baseline type
   * errors. Declaring it here is what makes the gate authorable at all.
   *
   * Asymmetry with `blockedByTraits` is deliberate: a requirement can demand a
   * level, an exclusion cannot (see below).
   */
  readonly requiredTraits?: readonly TraitPredicate[];
  /**
   * Trait gate (THR-801) — holding **any** of these refs excludes this template.
   *
   * Bare ref strings, not predicates: there is no `minLevel`, because holding a
   * blocking trait at any level blocks. Each is lifted to a level-free
   * `TraitPredicate` at the match site. Item-granted keys (THR-737) block
   * symmetrically, so an item conferring a trait cannot open that trait's gated
   * content while leaving its blocked content reachable.
   */
  readonly blockedByTraits?: readonly string[];
  /**
   * Trait-conditional variants (THR-773). Applied when the acting agent holds
   * the named trait: contributes a forecast modifier, a difficulty delta, a
   * player-facing factor line, and/or extra nudge cards into the hand.
   */
  readonly traitVariants?: readonly TraitVariant[];
  readonly locationSubtypes?: readonly string[];
  readonly sphereAffinity?: SphereName;

  /**
   * Reach domain this template requires (THR-503). When set, the reach gate in
   * getTargetActionSlots() hides the card unless the ascendant holds this reach
   * (affinity ≥ REACH_GATE_MIN_AFFINITY). Because an ascendant's reaches are
   * fixed at creation, this is a permanent filter — never surfaced as aspiration.
   * Omit → no reach restriction (backward compatible).
   */
  readonly requiresReach?: ReachDomain;

  // ── Target filtering ──────────────────────────────────────────────

  /**
   * Which node categories this template can target.
   * Omit or empty → defaults to ['actor'] for backward compatibility.
   */
  readonly targetCategories?: readonly TargetCategory[];

  /**
   * Subtypes of the target node this template applies to.
   * Checked against TargetContext.subtype.
   * Omit or empty → no subtype restriction.
   */
  readonly targetSubtypes?: readonly string[];

  /**
   * Node property key/value pairs that must all be present on the target.
   * Checked against TargetContext.properties (AND logic — all must match).
   * Omit or empty → no property restriction.
   *
   * Example: { locationSubtype: 'settlement' } to target only settlements.
   */
  readonly requiredNodeProperties?: Readonly<Record<string, unknown>>;

  /**
   * Trait IDs that must be present on the target node.
   * All listed traits must be present (AND logic).
   * Omit or empty → no trait restriction.
   */
  readonly requiredTargetTraits?: readonly string[];

  /**
   * THR-1206 — the actor's **reputation with this template's target** must reach a
   * band before the template is offered at all.
   *
   * The general form of "you have to be known here first", and the sibling of the
   * faction-rank gate: rank asks about standing *inside* a group you belong to, this
   * asks about standing *with* anyone or anywhere. A return-visit encounter that only
   * makes sense once a town keeps a door open for you gates on
   * `{ atLeast: 'Respected' }` rather than on a bespoke condition trait, which is what
   * this replaced.
   *
   * `atLeast` names a band from the single vocabulary (`REPUTATION_WORDS`), never a
   * number — a band that is not in that list never satisfies the gate, so a typo
   * closes the door rather than opening it.
   *
   * Fail-open by omission at both check sites: a surface built without a graph or a
   * viewer in scope (tests, the codex) skips the gate rather than hiding everything.
   */
  readonly requiredReputationWith?: {
    readonly atLeast: string;
  };

  /**
   * Hold gate (THR-1448) — the town-keeper's own content.
   *
   * A template carrying `{ ofRealm: true }` is offered only to a mortal whose
   * **hold standing** names the Realm whose ground this encounter sits on: a mortal
   * keeping a town (a `control:claim × Location` stance) for the crown that claims
   * that ground. It is a template field rather than a `FACTION_ENCOUNTER_META`
   * column because `minRank` is required on every one of ~150 rows and an optional
   * sibling there would be silently absent everywhere.
   *
   * Two doors read it. The **filter** (`encounterFilterPipeline.ts`) hides the
   * template from a non-keeper, with the `requiredReputationWith` convention — an
   * unresolvable template or an absent hold reader fails *open*, because a gate that
   * can only hide content must never empty a pool on a lookup miss. The **supply**
   * side (`factionQuestGeneration.ts`) offers it to a keeper regardless of the
   * rank's `encounterAccess` allowlist, so the town's business keeps arriving at the
   * keeper's door after the court has stopped asking.
   */
  readonly requiresHold?: {
    readonly ofRealm: true;
  };

  // ── Layer revelation gating ─────────────────────────────────────

  /**
   * Which narrative layer this template belongs to.
   * Used for Gate 7 (revelation gating) in getTargetActionSlots().
   * Templates without this field are not revelation-gated (backward compatible).
   */
  readonly narrativeLayer?: NarrativeLayer;

  /**
   * If true, this template bypasses layer revelation gating. Default: false.
   * Typically true for Create actions — you're bringing something new into existence.
   */
  readonly bypassRevelationGate?: boolean;

  // ── Duration mode ──────────────────────────────────────────────

  /** 'instant' (default) = fire-and-forget. 'sustained' = spawns ControlEffect on success. */
  readonly durationMode?: 'instant' | 'sustained';

  /** Only for durationMode: 'sustained'. Defines the persistent effect. */
  readonly controlSpec?: ControlSpec;

  // ── Revelation action marker ────────────────────────────────────

  /**
   * If present, this action triggers resolveRevelationAction on completion.
   * Values: 'observe' | 'scry' | 'whisper_insight' | 'dream_sending'
   * (extensible — any string routes to revelationEmitter.resolveRevelationAction)
   */
  readonly revelationAction?: string;

  // Contestation
  readonly contestsWith?: readonly string[];

  // Selection
  /** The values this scene is *about*. Mortals leaning strongly either way on a named
   *  value are drawn to it (THR-1525); `motivationPoles` narrows an axis to one pole. */
  readonly motivations: readonly ValuePair[];
  /** Optional per-axis pole pins (THR-1525). Author one only with written evidence
   *  that the scene should draw one side of the value; absent ⇒ both poles drawn. */
  readonly motivationPoles?: MotivationPoles;

  // Narrative
  readonly narrativeTemplates: {
    readonly initiation: string;
    readonly success: string;
    readonly failure: string;
    readonly contested?: string;
  };
  /** Optional authored foreshadowing variants for encounter-pool previews (THR-389). */
  readonly foreshadowing?: EncounterForeshadowingDefinition;

  /** Evocative spell-like display name (Ars Magica style, max 3 words).
   * Replaces `name` in focused card spell-name zone.
   * Current `name` is kept for engine/debug identification. */
  readonly spellName?: string;

  /** Qualitative game-mechanical description — 2-3 sentences, no numbers.
   * Shown in the focused card description text box.
   * If absent, ActionCard falls back to slot.description (narrativeTemplates.initiation). */
  readonly description?: string;

  /**
   * THR-1727 — the parts of the encounter's **stakes line** (`[lead], [actor] must
   * [goal] — or [risk].`) and its **result line**. Where present, the stakes line
   * replaces `description` on the encounter veil; `description` stays as the
   * fallback for a template without stakes and for every other reader.
   * Builder: `src/engine/encounters/stakesLine.ts`.
   */
  readonly stakes?: import('./encounterStakes').EncounterStakes;

  /**
   * Technical game-mechanical statement of what this action does (THR-604).
   * 1–3 sentences, wiki-facing register — names the state that changes (node
   * property, edge, condition, resource, visibility), the direction/nature of the
   * change, and duration/persistence when relevant. Sourced from the resolving
   * code, NOT paraphrased from `description`. Magnitudes stay symbolic (name the
   * constant or say "scales with X") — never literal numbers (constants are
   * tunable, NFP #1). Distinct from `description`, which is atmospheric prose for
   * the in-game card. Consumed by the wiki catalog / Manual Designer-Notes layer
   * AND surfaced in-game (THR-610) as the ActionDrawer focused-card + Codex "Effect"
   * block — mechanical text, not atmospheric player prose. Omit → catalog renders
   * "—" + `unauthored`; the in-game Effect block is hidden entirely.
   */
  readonly technicalEffect?: string;

  /** Optional custom consequence message for toast/feed output.
   * If absent, falls back to narrativeTemplates.success/failure.
   * Hybrid field: allows selective customization without rewriting all templates. */
  readonly consequenceMessage?: {
    readonly success: string;
    readonly failure: string;
  };

  /**
   * Context-multiplication fragments (THR-573) — authored prose variants that bind to
   * the same identity axes the surface key is computed from, so the same template reads
   * as a different scene at a tavern versus a shrine. Referenced from prose fields with
   * the `{frag:<slot>}` token. Omit → the template renders exactly as it does today;
   * the whole layer is opt-in per template. See `src/engine/fragmentResolution.ts`.
   */
  readonly contextFragments?: readonly ContextFragmentSet[];

  /**
   * Setting envelope (THR-884) — the `SettingClass` list this template was authored
   * for. Advisory metadata on the converted template: the *enforcing* field is
   * `locationSubtypes`, which the converter expands this into and which
   * `encounterCache` filters on unchanged. Kept here so the coverage matrix and the
   * envelope-completeness test can read an envelope back off a live template
   * without re-deriving it from 20 subtypes.
   */
  readonly settings?: readonly string[];

  /**
   * Per-setting-class opening paragraphs (THR-884). Checklist questions 1–4 (where
   * are we, how does it feel, who is here, what must we know) live in the opening;
   * the complication, stakes, and hand are setting-neutral. So one template is one
   * shared spine plus one authored opening per declared class.
   *
   * The converter compiles this into a `ContextFragmentSet` on the reserved
   * `opening` slot and points the first step's prose at `{frag:opening}`, so
   * resolution is the existing THR-573 path with no second mechanism. A template
   * that declares `openings` must cover every class in its `settings` — enforced
   * build-time, fail loud (`settingClasses.test.ts`).
   */
  readonly openings?: Readonly<Record<string, string>>;

  /**
   * The consequence families this encounter drew at brief time (THR-1145).
   *
   * A hand of two (three at `rarityTier` ≥ 3) drawn from the reach-weighted table
   * in `src/data/content-eval/consequenceDraw.ts`. The draw is a pure function of
   * `id` + `reach` + `rarityTier`, so recording it here is a *claim* the gate
   * recomputes rather than data anyone can edit — `check:encounter` fails a
   * mismatch, and fails a recorded family that nothing wires.
   *
   * Optional because the corpus predates the draw. New factory output carries it;
   * the legacy corpus is grandfathered by the field simply being absent, which is
   * why this is additive rather than required (NFP #6).
   *
   * Values are `ConsequenceFamily` strings, typed as `string` here to keep
   * `src/types/` from importing `src/data/` — the gate narrows them and rejects
   * a name that is not a family.
   */
  readonly consequenceDraw?: readonly string[];

  /**
   * The one swap the author took against their drawn hand (THR-1145).
   *
   * The pressure valve that keeps a drawn `companion` out of an encounter with no
   * persistent cast, without letting authors quietly regress to the five
   * favorites: exactly one swap, recorded with its reason, and the traded-in
   * family must still hold `CONSEQUENCE_SWAP_MIN_WEIGHT` in this reach. Zero
   * unrecorded deviations — a recorded hand that does not match the computed one
   * is a gate failure whether or not a swap is present.
   */
  readonly consequenceSwap?: {
    readonly from: string;
    readonly to: string;
    /** Why the drawn family fought the fiction. Required — an unexplained swap is an unrecorded one. */
    readonly reason: string;
  };

  /** Encounter-network support that should be resolved at action start. */
  readonly supportBundle?: EncounterSupportBundle;
  /**
   * Route this template's **actor** support specs through the scored binder
   * (THR-1296 §7) instead of the legacy find-or-mint path.
   *
   * Opt-in, per-template, and deliberately not a global flip. Two things change
   * when it is true:
   *
   * 1. **Casting gets a board.** The legacy resolver takes the first actor at the
   *    placement whose `npcRole` is in `reuseNpcRoles`; the binder scores every
   *    local candidate on story ties, identity fit, distance and role scarcity,
   *    and may `modify` a blank field to make someone fit rather than minting a
   *    stranger.
   * 2. **`must-persist` starts meaning something.** The resolved node is written
   *    to the binding ledger, so housekeeping reapers defer on it and a narrative
   *    reaper's kill is traced as a severance instead of vanishing silently.
   *
   * Until a template sets this, its authored `persistence` declarations remain
   * unenforced — which is the status quo the flag exists to retire one template at
   * a time. Flipping it back is a complete rollback: the legacy path is untouched
   * and is covered by a golden test.
   */
  readonly useScoredBinder?: boolean;
  /** Optional scrutiny/proof shell configs migrated from encounter packets. */
  readonly clearanceGates?: readonly ClearanceGateConfig[];
  /** Branch-aware aftermath config. If present, overrides default aftermath assembly. */
  readonly aftermathConfig?: BranchAwareAftermathConfig;
  /**
   * THR-1936 — the outcome table: what the final band writes, applied once per
   * resolved action, for every mortal, before the aftermath summary is built. Keyed on
   * the band, not on the reaction the mortal picks: the dice decide what the venture
   * paid; the reaction decides what they do about it. A resolved aftermath variant's
   * own table replaces this one for that resolution.
   *
   * Key it on the rolled bands only (critical success … critical failure). A group
   * contest stamps `contested_won` / `contested_lost` after the table has been read, so
   * those keys never fire; `outcomeEffects.test.ts` refuses them.
   */
  readonly outcomeEffects?: OutcomeEffectsTable;

  /**
   * Concept art image URL for the encounter opening scene.
   * Shown above the scene prose at step 0. Relative to public/ root.
   * Example: '/concept-art/encounters/flawed-steel.jpg'
   */
  readonly illustrationUrl?: string;

  /**
   * Alt text for the concept art image (accessibility).
   */
  readonly illustrationAlt?: string;

  /*
   * `authoredChoices` is **gone** (THR-2161). It was the player-pick: authored
   * cards whose ids were aftermath keys, so a click chose the ending. Christian,
   * 2026-07-26: "the player must never pick an ending". Every template now forks
   * through `ActionStepBranch.decidedBy` (the mortal decides, the god leans with
   * a nudge hand). `assertNoRetiredPlayerPickField` in `contentInvariants.ts`
   * fails the build if a shipped template carries the field again.
   */

  /**
   * When present, triggers secret discovery aftermath on success.
   * Drives secretGeneration.ts — creates `knows_secret_of` edges.
   */
  readonly secretDiscovery?: {
    readonly onSuccess: boolean;
    readonly sourceName: import('./encounter').SecretDiscoverySource;
  };

  /**
   * When present, creates an `owes_favor` edge on success — the encounter's
   * subject becomes indebted to the actor. Read at the newly-resolved transition
   * by `secretsFromResolution.ts` (THR-724). `context` is the prose reason the
   * debt exists, surfaced in the chronicle when the favor is broken.
   */
  readonly favorGeneration?: {
    readonly onSuccess: boolean;
    readonly magnitudeRange: readonly [number, number];
    readonly context: string;
  };

  /**
   * Explicit reputation polarity override. When set, overrides the heuristic
   * in phaseReputationTraits.ts for templates where the default crudType mapping
   * would produce the wrong sign (e.g. 'threaten' templates that are read/explore).
   */
  readonly reputationPolarity?: 'positive' | 'negative';

  /**
   * Explicit ascendant action tray tier. When present, classifyTrayTier returns
   * this value directly (after the rare override for rarityTier >= 3 / story_beat).
   * Omit on most templates — the fallback inference uses target structure.
   */
  readonly trayTier?: 'core' | 'self' | 'rare';

  /**
   * Starter-floor marker (THR-419).
   * Starter actions are always visible, even without explicit unlocks.
   */
  readonly starter?: boolean;
}

// Scale priority for tick resolution ordering (lower = resolves first)
export const SCALE_PRIORITY: Record<ActionScale, number> = {
  cosmic: 0,
  regional: 1,
  local: 2,
  personal: 3,
};

// Runtime action instance
export type UnifiedActionOutcome =
  | 'success'
  | 'failure'
  | 'contested_won'
  | 'contested_lost'
  | 'critical_success'
  | 'critical_failure'
  | 'success_at_cost';

/** Phase 3: Check if a step outcome is any form of success (including at cost). */
export function isStepSuccess(outcome: StepOutcome): boolean {
  return outcome === 'critical_success' || outcome === 'success' || outcome === 'success_at_cost' || outcome === 'near_miss';
}

/** Phase 3: Check if a step outcome is any form of failure. */
export function isStepFailure(outcome: StepOutcome): boolean {
  return outcome === 'failure' || outcome === 'critical_failure';
}

/**
 * THR-1041: pick the afterimage a step authored for a *resolved outcome band*,
 * falling back to the coarse success/failure line when the band has no bespoke
 * prose. Returns `undefined` only when the step authored neither — the caller
 * owns the bare "Succeeded"/"Failed" last resort, because the two callers word
 * it differently (the veil shows it to a player, the chapter ledger archives it).
 *
 * This lives here, next to `isStepSuccess`, because it has **two** consumers and
 * they used to disagree: `chapterArchive` resolved the band while the encounter
 * stage model resolved only success-vs-failure, so the same resolved step read
 * back one way in the ledger and another in Scene So Far. A band-specific
 * afterimage an author wrote for `critical_failure` reached the archive and
 * never reached the surface that narrates the scene (audit finding 6,
 * `Docs/audits/2026-08-08-encounter-composition-audit.md`).
 *
 * `near_miss` deliberately maps to `successAfterimage`: `isStepSuccess` counts
 * it as a success, so the step *advanced*, and prose describing a failure would
 * contradict the ladder the player just watched.
 */
export function afterimageForOutcome(step: ActionStep, outcome: StepOutcome): string | undefined {
  switch (outcome) {
    case 'critical_success':
      return step.criticalSuccessAfterimage ?? step.successAfterimage;
    case 'near_miss':
      return step.nearMissAfterimage ?? step.successAfterimage;
    case 'success':
      return step.successAfterimage;
    case 'success_at_cost':
      return step.successAtCostAfterimage ?? step.successAfterimage;
    case 'critical_failure':
      return step.criticalFailureAfterimage ?? step.failureAfterimage;
    case 'failure':
      return step.failureAfterimage;
    default:
      return undefined;
  }
}

/**
 * Step-level outcome from the shared resolution service.
 * Phase 3: expanded from binary success/failure to the full outcome ladder.
 * `success_at_cost` means the step completed but with a penalty attached.
 * `near_miss` (Phase 6): dice success in the near-miss zone — step advances but with
 *   partial growth credit and no Q delta. Distinct from shaper-shifted `success_at_cost`.
 */
/**
 * The six outcome bands, as a runtime vocabulary.
 *
 * `StepOutcome` is derived *from* this array rather than declared alongside it,
 * so the two cannot drift: a seventh band added here widens the type
 * automatically, and a band added to the type alone is not expressible. That
 * matters because band tables elsewhere (`CHECKPOINT_EFFECT_BY_BAND`,
 * `STEP_OUTCOME_TO_BAND`) are asserted *total* by iterating this array — a test
 * that re-typed the six names would agree with itself while a new band fell
 * through to `undefined` at runtime.
 */
export const STEP_OUTCOMES = [
  'critical_success',
  'success',
  'success_at_cost',
  'near_miss',
  'failure',
  'critical_failure',
] as const;

export type StepOutcome = typeof STEP_OUTCOMES[number];

export interface UnifiedAction {
  readonly actionId: string;
  readonly actorId: string;
  readonly templateId: string;
  readonly targetId: string;

  // Priority
  readonly scale: ActionScale;
  readonly source: ActionSource;
  readonly startTick: number;

  // Step progression
  readonly currentStep: number; // 0-indexed
  readonly stepProgress: number; // ticks completed on current step
  readonly stepDuration: number; // total ticks for current step

  // Resources (already deducted on creation)
  readonly essencePaid?: number;

  /**
   * THR-2068 — the god's paid compulsion chose this action (the override in
   * `phaseAgentDecision`). Copied onto the archived `ChapterRecord` as `compelled`,
   * where the archive raises the "Your will is done" line. Absent on a free choice.
   */
  readonly compelledByGod?: true;

  // Contestation
  readonly contestedWith?: string; // actionId of opposing action
  /**
   * THR-731 — the opposing *group* this action is set against (a band, or the
   * company a band's counter answers). The contestation detector's group pass
   * pairs on this plus {@link counterToActionId}; `contestsWith` template lists
   * are untouched and still drive every non-group contest.
   *
   * Additive/optional: an action without it takes the ordinary uncontested path.
   */
  readonly opposingGroupId?: string;
  /**
   * THR-2046 — the `trades_with` lane this encounter happens on, carried from its seed.
   * Every lane write in its outcome table (`lane_volume`, `lane_threat`, `lane_toll`)
   * lands here; absent (an organic draw), the write falls back to the town's lanes.
   */
  readonly laneEdgeId?: string;
  /**
   * THR-731 — set only on a *synthesized* band counter-action, naming the action
   * it answers. Its presence is what marks a side as the defender of a group
   * contest (bands answer; they never initiate the pair), so the detector needs
   * no scale/FIFO tiebreak and the pairing is deterministic by construction.
   */
  readonly counterToActionId?: string;

  // Resolution
  readonly resolved: boolean;
  readonly outcome?: UnifiedActionOutcome;
  readonly completedAtTick?: number; // tick when resolved became true (set by orchestrator cleanup)
  readonly stepOutcomes: readonly StepOutcome[]; // per-step results
  /**
   * THR-571: the polarity of any mid-action critical step, preserved through final-outcome
   * aggregation so prose/aftermath can reference a fluke of brilliance (or a disaster survived)
   * even when the final outcome collapses to success_at_cost. 'failure' wins over 'success' when
   * both are present; null when no step classified as a critical. Additive/optional — old saves
   * and externally-completed actions (contestation) simply omit it.
   */
  readonly hadCriticalStep?: 'success' | 'failure' | null;
  /** Remembered player-facing encounter interventions keyed by step. */
  readonly choiceHistory?: readonly EncounterChoiceMemory[];
  /** Player has chosen to stop interfering; remaining beats resolve on mortal terms. */
  readonly disregardRemaining?: boolean;
  /**
   * THR-1730 — the player set this step down (minimise) at pause-tier attention.
   * While live (`isPlayerHoldLive`), Phase 1 does not advance `stepProgress`: the
   * step waits for its god. Absent ⇒ today's behaviour, byte for byte.
   */
  readonly playerHold?: { readonly stepIndex: number; readonly sinceTick: number };
  /** Effective attention tier — computed at action creation, may be promoted mid-encounter. */
  readonly effectiveTier?: AttentionTier | 'invisible';
  /**
   * THR-773: ids of the `StepNudge` cards the player committed to the current
   * step. Essence is already spent by the time these are present — a commit that
   * loses the race for an empty pool never lands here. Absent/empty ⇒ the
   * pre-nudge resolution path, byte for byte.
   */
  readonly activeNudges?: readonly string[];
  /**
   * THR-2211 — the god committed an empty hand on some step of this chapter that
   * has since advanced. Set when the spent hand is cleared on step advance (an
   * empty commit writes no `choiceHistory` entry, THR-1123), so "the player was
   * there" survives to the ending. Absent on older records ⇒ unknown, read as not.
   */
  readonly emptyHandCommitted?: true;
  /**
   * THR-2227 — the god committed at least one card on a step of this chapter that
   * has since advanced (set as the spent hand is cleared). Read through
   * `actionGodPaid`. Absent on older records ⇒ unknown, read as not.
   */
  readonly cardsCommitted?: true;
  /**
   * THR-2227 — the fitted climax step: computed once when a step carrying
   * `fitBareForecast` (or `dealEarned`) is entered, and read by every derivation
   * of that step through `resolveStepDefinition`. Keyed by `stepIndex`, so a
   * stale record from an earlier step is ignored. Absent ⇒ the authored step.
   */
  readonly climaxFit?: ClimaxStepFit;
  /** Rarity tier after Focus buff was applied at action creation (THR-416). Prefer this over template.rarityTier at read sites. */
  readonly effectiveRarityTier?: RarityTier;
  /** Reuse-first binding of encounter support cast/places resolved at action start. */
  readonly supportBindings?: readonly EncounterSupportBinding[];
  /** Persistent clearance/scrutiny shell instances bound at action start. */
  readonly clearanceGateIds?: readonly string[];
  /**
   * THR-1538 (fight block FB2) — a fight's action-local state: the opponent, the
   * clock, the exchanges and, once set, the result. Created at the block's first
   * fight step. Absent on every action that has never resolved a fight step.
   */
  readonly fightState?: import('./fight').FightState;
  /** Accumulated world-facing deltas across resolved steps, used to build the final aftermath summary. */
  readonly aftermathChanges?: readonly EncounterAftermathChange[];
  /**
   * THR-2257 — the actor's real reputation score minus the score it would hold
   * without this chapter's earlier gains, as of `tick` (`ReputationGainGap` in
   * `reputationAftermathFold.ts`). Rewritten after each step that moves the
   * actor's reputation; a lost ending forfeits exactly this gap, decayed to now.
   * Absent until a step moves reputation, and on saves made before it.
   */
  readonly reputationGainGap?: { readonly tick: number; readonly score: number; readonly gap: number };
  /** THR-1936 — the outcome table was applied; it never runs twice for one action. */
  readonly outcomeEffectsApplied?: boolean;
  /**
   * THR-2208 — essence the god paid, per sphere, on this chapter's cards, summed across
   * every committed hand (`addMandateSphereSpend`). Read once when the chapter closes,
   * to credit the Mandate. Absent (no card paid, or an old save) ⇒ `{}`.
   */
  readonly mandateSphereSpend?: Partial<Record<SphereName, number>>;
  /**
   * THR-2249 — the sphere a god's player cast was charged from (`preparePlayerCast`),
   * which for a card with no `sphereAffinity` is the god's primary. Read once at
   * resolution by `mandateCastForPlace`. Absent (an old save, a free cast) ⇒ the
   * template's `sphereAffinity`.
   */
  readonly castSphere?: SphereName;
  /**
   * THR-2208 — the Mandate credits this chapter's close earned (`mandateDeedCredit`),
   * set once on the resolving step. `phaseUnifiedActionProgress` queues them on
   * `pendingMandateCredits`. Absent on any chapter that credited nothing.
   */
  readonly mandateDeedCredits?: readonly import('./sphereAffinity').MandateCredit[];
  /** World-facing summary of what changed because this encounter resolved. */
  readonly aftermathSummary?: EncounterAftermathSummary;
  /**
   * THR-530: set once the autonomous in-encounter chooser has applied this
   * action's aftermath for a non-player, non-threaded actor. Idempotency guard
   * so `phaseAutonomousAftermath` does not re-apply the same reaction every tick
   * (non-hero agents receive no `encounterNotification` to mark resolved). The
   * player/threaded path is unaffected — it resolves via notifications.
   */
  readonly autonomousAftermathApplied?: boolean;
  /**
   * THR-1112: the tick at which `autonomousAftermathApplied` was set. Lets a later
   * manual path (CLI `aftermath pick`, the debug bridge) refuse a second application
   * and say *when* the tick loop already ran it, instead of silently re-applying every
   * effect. Additive/optional — a flag set before this field existed, or by any path
   * that omits it, degrades to a notice without a tick rather than to a re-apply.
   */
  readonly autonomousAftermathAppliedTick?: number;
  /**
   * THR-727: set once `processPlayerReceipts` has emitted the Divine Receipt for this
   * resolved, player-sourced action. Idempotency guard mirroring
   * `autonomousAftermathApplied` — the scan skips flagged actions on later ticks so a
   * receipt is enqueued exactly once. Additive/optional; old saves and non-player
   * actions simply omit it.
   */
  readonly playerReceiptEmitted?: boolean;
  /**
   * Per-step complication results (parallel to stepOutcomes).
   * Null entries indicate the step had no complication or was a success tier.
   * Used by the UI to display complication prose alongside step narratives. (THR-20)
   * Typed as readonly unknown[] here to avoid a circular type dependency with complication.ts.
   * Cast to ComplicationResult at consumer sites.
   */
  readonly stepComplications?: readonly (StepComplicationSlot | null)[];
  /**
   * THR-1670 (power runtime S2) — the step cast, keyed by step index. Written once
   * per step by the roll (`executeStepResult`), from the same pure decision the
   * attended forecast reads, so the odds shown are the odds rolled. Holds the
   * decision (cast or declined, with its inputs) and, for a cast, what the step's
   * band did with it: landed or fizzled, the writes a chip may name (Law 56), and
   * the prose frozen at resolution. Absent on every step where the mortal wields
   * no deliberate spell. Additive/optional.
   */
  readonly stepCasts?: Readonly<Record<number, StepCastRecord>>;
  /**
   * THR-2147 — what the god's played cards wrote to the world, one entry per
   * grant that changed something. Written once by `dispatchNudgeCommitments` in
   * `autonomous_aftermath`, read only by `buildNudgeWriteChanges` for the
   * Aftermath chips (the `stepCasts.writes` precedent, Law 56). A grant that
   * found nothing to change records nothing. Absent on every action whose cards
   * wrote nothing, and on actions from before this field. Additive/optional.
   */
  readonly nudgeWrites?: readonly NudgeWriteRecord[];
  /**
   * THR-2147 — the committed cards' grants and costs have been dispatched
   * (`autonomous_aftermath`). Set once, so a card never pays out twice. Absent on
   * actions from before this field.
   */
  readonly nudgeGrantsDispatched?: boolean;
  /**
   * 2026-12-31 — hands played on steps the story has moved past, waiting for the
   * aftermath phase to pay their side prices and give their grants
   * (`CARDS_PAY_ON_THEIR_STEP`). Before this a card paid out only when played on a
   * story's last step. Cleared once dispatched.
   */
  readonly stepHandsPending?: readonly { readonly step: number; readonly ids: readonly string[] }[];
  /**
   * 2026-12-31 — the last hand's wear landed before the story's ending roll
   * (`unifiedActionResolution`), so the dispatcher must not charge it again.
   */
  readonly cardWearApplied?: true;
  /**
   * THR-636: per-resolved-step replay records — the enriched prose the player
   * saw at each step's resolution, frozen so the encounter step-navigator can
   * replay a past step without re-enriching against a moved-on world. Additive/
   * optional; capped at STEP_PROSE_HISTORY_MAX (drop-oldest). Typed as
   * readonly unknown[] here to avoid widening unifiedAction.ts's import graph;
   * cast to StepProseRecord[] at consumer sites (src/types/stepProseRecord.ts).
   */
  readonly stepProseHistory?: readonly unknown[];
  /** Graph event node ID created when this action's first step resolved (THR-143). */
  readonly eventNodeId?: string;
  /** Source event node ID to emit a caused_by edge on first step resolution (THR-143). Cleared after use. */
  readonly pendingCausationSourceEventId?: string;
  /**
   * Seed ID that spawned this action (THR-143). Stamped on every seed-spawned action
   * since THR-1497, not only one carrying a causation source — the durable record of
   * a seed's resolution after the trace ring has evicted its `content.query_resolved`.
   */
  readonly spawnedFromSeedId?: string;
  /** Seed label that spawned this action, for causation edge properties (THR-143). */
  readonly spawnedFromSeedLabel?: string;
  /**
   * Set when the seed's label tells another story than this scene: a query drew the scene from
   * a family, and the label did not say it fits them all. The scene's header stays silent.
   */
  readonly seedLabelTellsAnotherStory?: boolean;
  /**
   * THR-1727 — why the mortal is here, frozen by `stampStakesContext` on the tick
   * path once the encounter action exists, so the stakes line and the result line
   * share one lead. Absent on an action that has not been stamped yet (or an old
   * save); readers rebuild it from the live receipt then (fail-open).
   */
  readonly stakesContext?: import('./encounterStakes').StakesContext;
}

/**
 * Opaque slot for a complication result stored on a UnifiedAction step.
 * Defined here to avoid circular imports between unifiedAction.ts and complication.ts.
 * The actual runtime value is a ComplicationResult from src/types/complication.ts.
 */
/** THR-1670 — why a mortal who could reach for a spell on a step did not. */
export type StepCastDeclinedReason =
  | 'odds_good'
  | 'cooldown'
  | 'cost'
  | 'sealed'
  | 'prerequisite'
  | 'no_target'
  | 'no_fitting_spell';

/** THR-1670 — one graph write a step cast produced (mirrors `CastWrite`, Law 56). */
export interface StepCastWrite {
  readonly kind: 'moved' | 'condition' | 'strain' | 'lifted' | 'silenced';
  readonly actorId: string;
  readonly ref: string;
  readonly fromBacklash?: boolean;
  readonly fromPrice?: boolean;
  /** THR-1683 — the cast channel's bearing (the spell's modifier-only effects, held). */
  readonly channel?: 'cast_condition';
  /** THR-1683 — the channel bearing leaves the caster worse off (a loss chip). */
  readonly harmful?: boolean;
}

/**
 * THR-2147 — one world write a played card made (`UnifiedAction.nudgeWrites`).
 * `hidden_mark` never records: the Long Game is hidden by design.
 */
export interface NudgeWriteRecord {
  /** The played card's step-level nudge id. */
  readonly cardId: string;
  readonly kind:
    | 'remove_condition'
    | 'spawn_artifact'
    | 'assign_ambition'
    | 'plant_compulsion'
    | 'emit_omen'
    | 'favor_creation'
    | 'spell_grant'
    /** 2026-12-31 — a secret learned; `refId` is its name. */
    | 'intelligence';
  /** Whose state changed — the mortal the grant named. */
  readonly targetId: string;
  /**
   * What changed: the condition, artifact or spell node id, the ambition template
   * id, the encounter kind an urge leans toward, or the favour's creditor.
   * Absent for an omen, which names nothing but itself.
   */
  readonly refId?: string;
}

/**
 * THR-1670 (power runtime S2) — the step cast record. The decision half is fixed
 * before the roll and read by the forecast and the roll alike; the outcome half is
 * written once the step's band has landed.
 */
export interface StepCastRecord {
  readonly decision: 'cast' | 'declined';
  /** The mortal whose capability the step reads — the actor, or a company's acting member. */
  readonly casterId: string;
  /** The spell template chosen (or, when declined, the best fitting one, if any). */
  readonly spellId?: string;
  /** The node the spell is aimed at, resolved at decision time from `spell.targeting`. */
  readonly targetId?: string;
  /** THR-1683 — mortals the spell's target filter turned away while choosing the target. */
  readonly filterRejected?: number;
  /** The named odds line's value (`CAST_STEP_BONUS_BY_TIER[tier]`); cast only. */
  readonly bonus?: number;
  /** The mortal's own cast threshold (courage against prudence). */
  readonly threshold: number;
  /** The step's probability before any god card and without the cast (absent when a gate declined first). */
  readonly preCardProbability?: number;
  readonly declinedReason?: StepCastDeclinedReason;
  // ── Outcome (written after the band lands; cast only) ──
  readonly band?: StepOutcome;
  readonly landed?: boolean;
  /** The resolver refused at resolution time (the step resolved as if uncast). */
  readonly refused?: string;
  readonly writes?: readonly StepCastWrite[];
  /** `castProse.landed` / `.fizzled`, enriched and frozen at resolution. */
  readonly prose?: string;
  /** The backlash narrative, when the price bit. */
  readonly backlashProse?: string;
}

export interface StepComplicationSlot {
  readonly templateId: string;
  readonly category: string;
  readonly severity: 'minor' | 'standard' | 'severe';
  readonly prose: string;
  readonly name: string;
  readonly narrativeTag: string;
  readonly significanceBoost: number;
}
