/**
 * Game State — single source of truth for the entire game.
 *
 * All game state lives in one flat TypeScript interface. No classes with
 * hidden state, no manager singletons. Every engine function takes pieces
 * of this state in and returns updated pieces out.
 */
import type { CardOffer } from '../engine/cardDeck';
import type { CosmologyProfile, HexTile, SphereName } from './index';
import type { SimulationClock, ActionInProgress } from './temporal';
import type { EssenceEarnedBySphere, EssenceMovementBySphere, EssencePool } from './influence';
import type { MandateState, MandateDefinition } from './mandate';
import type { RivalDefinition, RivalState } from './rival';
import type { DoomClockState, DoomClockDefinition, DoomClockArchetype } from './doomClock';
import type { NarrativeEvent, ChronicleEntry } from './narrative';
import type { EncounterProgress } from './encounter';
import type { UnifiedAction, PendingEncounterSeed, HiddenMark, IntelligenceRecord, PlantedCompulsion } from './unifiedAction';
import type { PlayerActionReceipt } from '../engine/playerReceipts';
import type { ChapterRecord } from './chapterRecord';
import type { ActiveDelve, DelveQueueEntry, PendingEmergenceDecision } from '../engine/ruins/delveTypes';
import type { HexMutation } from './hexMutation';
import type { NotificationDirective } from './notification';
import type { PendingVignette } from './journeyEngine';
import type { ControlEffect } from './controlEffect';
import type { AscendantIdentity } from './remembrance';
import type { AscendantBeatState, GodProgressionState } from './ascendantBeat';
import type { HexRevelation } from './unifiedAction';
import type { SpherePressureEvent, MandateCredit } from './sphereAffinity';
import type { QuintessenceEvent } from './quintessence';

export type { ChronicleEntry };
import type { WorldSoulState } from './worldSoul';
import type { EchoDefinition, EchoState, SeededEchoesSummary } from './echo';
import type { GreatChronicle } from './chronicle';
import type { WorldGraph } from '../engine/graph';
import type { VisibilityMap } from './visibility';
import type { FamiliarityMap } from './familiarity';
import type { AgentKnowledge } from './agentKnowledge';
import type { DigestEntry, ThreadTug, QueuedStoryBeat } from './attention';
import type { StrategicRuntimeState, UndertakingMomentRecord } from './strategicAction';
import type { OmenState, EmittedOmen } from './omen';
import type { EncounterNoveltyRecord } from '../engine/encounterScoring';

// ─── Active Composition ─────────────────────────────────────────

/** Runtime ledger entry for a live phased composition. */
export interface ActiveComposition {
  compositionId: string;
  firedAtTick: number;
  activatedPhaseIds: string[];
  phaseActivationTicks: Record<string, number>;
  resolvedNodes: Record<string, string>;
  status: 'active' | 'completed' | 'failed';
  /**
   * Tick the composition was marked `failed` (THR-2005). Anchors failed-retention GC
   * so a long-running agenda that fails late stays visible after it fails. Absent on
   * records written before THR-2005 — GC then falls back to the earliest activation.
   */
  failedAtTick?: number;
  lastEvaluationTick: number;
  /**
   * Inline phase list. The phase runner (phaseComposition) reads phases from
   * here directly (v1 has no recipe registry — TODO(THR-226)). Rival schemes
   * (THR-66) attach their four phases at launch.
   */
  phases?: import('../composition-dsl/schema').Phase[];
  /** Rival-scheme attribution (THR-66) — the rival actor sponsoring this composition. */
  sponsorRivalId?: string;
  /** Rival-scheme family id (THR-66), e.g. `corruptive` | `territorial`. */
  schemeFamily?: string;
  /** Notable-agenda attribution (THR-630) — the notable agent carrying this composition. */
  sponsorNotableId?: string;
  /** Notable-agenda family id (THR-630), e.g. `claim` | `feud`. */
  agendaFamily?: string;
}
import type { DoomIdentityMatrix } from './doomIdentity';
import type { PendingThreadingRite } from '../engine/threadingRite';
import { DEFAULT_DOOM_TICKS as CONFIG_DEFAULT_DOOM_TICKS } from '../data/game-config';

// ─── Game Phase ─────────────────────────────────────────────────

export type GamePhase = 'playing' | 'twilight' | 'harvest' | 'transition';

// ─── Tick Event ─────────────────────────────────────────────────

/** A single event produced during a tick, for the UI to display */
export interface TickEvent {
  /** The player must act on this: the clock stops for it and names it (`useWorldStops`). */
  stopsClock?: boolean;
  id: string;
  tick: number;
  type: 'agent_action' | 'agent_action_resolved' | 'doom_escalation' | 'rival_action'
    // THR-2255: the last-stage daily alert — the Doom fed at a place the god can Rebuke
    | 'doom_feeding'
    | 'essence_gain' | 'mandate_progress' | 'narrative' | 'phase_change' | 'stealth_alert' | 'dilemma_resolved' | 'intervention_effect' | 'sublocation_dissolved' | 'agent_movement' | 'agent_encounter'
    | 'ambition_completed' | 'ambition_abandoned' | 'ambition_milestone' | 'ambition_assigned'
    | 'backstory_unlock'
    | 'settlement_tier_change'
    | 'economic_chronicle'
    | 'tier_promotion'
    // Encounter events
    | 'encounter_completed' | 'encounter_step_success' | 'encounter_step_failure'
    // Social fabric events
    | 'faction_founded' | 'faction_dissolved' | 'trust_shattered' | 'trust_deepened'
    | 'bond_formed' | 'social_encounter' | 'faction_rank_changed' | 'faction_member_joined'
    | 'dilemma_resolved_social'
    // Journey events
    | 'journey_beat' | 'journey_phase_change'
    // Return events
    | 'return_resolved' | 'ripple_consequence'
    // Control effect events
    | 'control_effect_established' | 'control_effect_lapsed'
  // Revelation events
    | 'domain_revealed'
    | 'survey_completed'   // THR-415 — Survey people-layer prose band
  // Ruins discovery events
    | 'hidden_site_discovered' | 'elder_site_discovered'
  // Anomaly discovery events
    | 'anomaly_discovered'
  // Army/battle events (TB-073)
    | 'army_mobilization' | 'army_disbanded' | 'battle_started' | 'battle_resolved' | 'siege_established' | 'siege_breach' | 'army_attrition'
  // A town changed hands, so the political border moved (THR-1155)
    | 'realm_territory_change'
  // Quintessence events
    | 'dissolution_event'
  // NPC graduation events
    | 'npc_graduated'
  // Divine premonition events
    | 'divine_premonition'
  // Avatar movement events
    | 'avatar_arrival'
  // Player choice resolution events (THR-73)
    | 'choice_set_resolved'
  // The calling changed — a spotlight mortal's readable identity moved (THR-1299)
    | 'calling_changed'
  // Omen agenda events (THR-19)
    | 'omen_started' | 'omen_expired' | 'omen_beat' | 'omen_forced_shift'
  // Complication outcome events (THR-20)
    | 'complication'
  // Intelligence reliability decay events (THR-137)
    | 'intelligence_decay'
  // Ruins quest hook events (THR-156)
    | 'quest_hook_issued'
  // Emergent personality trait events (THR-527)
    | 'personality_trait_emerged'
  // Divine Receipt — player action resolution feedback (THR-727)
    | 'player_action_receipt'
  // Company (group layer) events (THR-74)
    | 'group_formed' | 'group_dissolved' | 'group_member_left' | 'group_frayed'
  // Reunite window closing unanswered (THR-732). The *successful* reunion rides
  // 'group_formed', because a reunion is a formation — only the failure needs a type
  // of its own, since nothing else is created for it to ride on.
    | 'group_reunion_lapsed'
  // A fight ended — its face, told as a chronicle line when notable (THR-1549)
    | 'fight_ended';
  message: string;
  /** Optional sphere coloring for UI */
  sphere?: SphereName;
  /** Optional outcome band (e.g. 'fortunate', 'setback') for band-keyed toast accent (THR-727). */
  band?: string;
  /** Significance 0-1 for UI prominence */
  significance: number;
  /** Marks this event as the result of a divine intervention */
  isInterventionBeat?: boolean;
  notification?: NotificationDirective;
  /** Hex coordinates where this event occurred — absent for global events */
  hexCoords?: { col: number; row: number };
  /** Agent ID associated with this event — enables click-to-select on notifications */
  actorId?: string;
  /** Encounter ID — populated by encounter phases for notification navigation */
  encounterId?: string;
  /** Faction ID — populated by social fabric phases for notification navigation */
  factionId?: string;
  /** Journey ID — populated by journey phases for notification navigation */
  journeyId?: string;
  /** Agent IDs that also witnessed this event (for chronicle attribution). */
  witnessAgentIds?: readonly string[];
  /** IDs of the raw events this event was synthesized from (colocation aggregation). */
  aggregatedFromIds?: readonly string[];
  /**
   * The things this line is about, as world references (THR-1434, Law 2 — the
   * producer declares). A chronicle surface that renders links reads these; none
   * parses the message. Present on an undertaking's completion event.
   */
  refs?: readonly import('./worldRef').WorldRef[];
  /**
   * THR-1959 — the Chronicle line as segments (Law 2: the producer declares which
   * words are names). A segment with a `ref` renders as a link (Law 21). When
   * present, `phaseNarrative` copies it onto the Chronicle entry; the joined text
   * equals `playerProse ?? message`.
   */
  segments?: readonly import('./narrative').ChronicleSegment[];
  /**
   * The line the player reads in the Chronicle, when it differs from `message`
   * (THR-1986): no tier number, no `Q`. `message` stays byte-identical for
   * traces, logs and the agent analyser; the Chronicle reads
   * `playerProse ?? message`.
   */
  playerProse?: string;
  /**
   * The producer's declaration of who the Chronicle tells about this line
   * (THR-1986, Law 2). `'threaded_only'`: it enters the Chronicle only when the
   * god holds a thread to `actorId`.
   */
  chronicleGate?: 'threaded_only';
  /**
   * THR-2291 — a holder set out for their want's aim. Carried so the News can fold
   * three or more who set out after the same person on one tick into one row
   * (`groupWantAimSetOuts`, after the fog filter). Present on set-out lines only.
   */
  aimSetOut?: {
    readonly templateId: string;
    readonly holderName: string;
    readonly personId?: string;
    readonly personName?: string;
  };
}

export interface ArchetypeDrift {
  agentId: string;
  axisId: string;
  fromPosition: number;
  toPosition: number;
  lastUpdatedTick: number;
}

export interface RegionDetectionState {
  regionId: string;
  pressure: number;
  lastUpdatedTick: number;
}

export interface EncounterSpotlightState {
  agentId: string;
  encounterId?: string;
  beatIndex?: number;
  trigger: 'world_handoff' | 'manual_select' | 'beat_advancement';
  updatedTick: number;
}

/**
 * How often, and how climactically, one library card was played this run.
 * Consumed by `selectEchoCard` at twilight (THR-887).
 */
export interface CardPlayTallyEntry {
  /** Times this card was committed across the whole run. */
  timesPlayed: number;
  /**
   * How far into the run's dramatic clock the most climactic play landed —
   * doom-clock progress (0–1) at commit time, taken as a max.
   *
   * A **first-cut proxy** for the plan's "played at the chronicle's biggest
   * moment": the chronicle does not record which cards a beat was won with, so
   * there is no direct signal to read. Doom progress is the run's own tension
   * curve, is monotone, and is deterministic — which is what the tie-break
   * needs. Refine when the chronicle carries card provenance.
   */
  peakSignificance: number;
}

/**
 * THR-2255 — the Doom's feedings at one top-level place. `recentTicks` keeps the
 * feedings younger than `DOOM_REBUKE_WINDOW_DAYS` (the record, the panel and the Rebuke
 * offer share one window). `heldUntil` is set when a doom Rebuke lands there: a feeding
 * from before it is answered and is not offered again.
 */
export interface DoomFeeding {
  lastTick: number;
  lastActorId: string;
  recentTicks: number[];
  heldUntil?: number;
}

// ─── Game State ─────────────────────────────────────────────────

export interface GameState {
  // Meta
  cycle: number;
  tick: number;
  phase: GamePhase;
  seed: number;

  // World
  graph: WorldGraph;
  cosmology: CosmologyProfile;
  tiles: HexTile[];

  // Clock
  clock: SimulationClock;

  // Player
  ascendantId: string;
  ascendantIdentity: AscendantIdentity | null;  // null for legacy archetype-based creation
  essencePool: EssencePool;
  /**
   * Lifetime essence *earned* per sphere — monotonic, never decremented by
   * spending (THR-1180). Absent ⇒ all-zero, which is what every legacy save and
   * every run predating the counter reads as.
   *
   * Accrued at the phase-merge seam rather than at grant sites; see
   * `src/engine/essenceEarned.ts` for why. Read by the repertoire's
   * `sphere_attunement` unlock kind.
   */
  essenceEarnedBySphere?: EssenceEarnedBySphere;
  /**
   * THR-1811: earned essence spent taking up offered cards, per sphere. The
   * spendable balance is `essenceEarnedBySphere − offeringSpentBySphere`. A separate
   * ledger so taking up a card never lowers the earned counter (and so never lowers
   * the god's attunement or its rung). Absent ⇒ nothing spent.
   */
  offeringSpentBySphere?: Partial<Record<SphereName, number>>;
  /** THR-1811: cards taken up from offerings, per tier (drives price escalation). Absent ⇒ none. */
  offeringBoughtByTier?: Partial<Record<1 | 2 | 3 | 4, number>>;
  /** THR-1811: the god's rung on the card ladder and its queued key gifts. Absent ⇒ re-detected from the marks. */
  godProgression?: GodProgressionState;
  /**
   * Foundation spheres (chaos, order, light, darkness) the god has *found* by
   * drawing elder essence out of a ruin or an elder hidden site (THR-1753).
   * Each opens its signed cards at the secondary tier. Written only at the two
   * elder-grant sites (`recordFoundationFinds`), never derived from income:
   * the bought-vector split pays every sphere a small floor, so lifetime
   * essence cannot tell a find from a trickle. Absent ⇒ nothing found.
   */
  foundationSpheresFound?: SphereName[];
  /**
   * Recent essence movement per sphere, by cause (THR-1713) — the record behind
   * the essence row's trend arrow and "fed by / drawn by" hover. Two rolling
   * windows per sphere, bounded. Written at the same phase-merge seam as
   * `essenceEarnedBySphere` plus the three out-of-tick spend sites; observes
   * only, never writes `essencePool`. Absent ⇒ no movement yet.
   * See `src/engine/essenceMovement.ts`.
   */
  essenceMovement?: EssenceMovementBySphere;
  mandateDefinition: MandateDefinition | null;
  mandateState: MandateState | null;

  // Adversarial
  rivalDefinitions: RivalDefinition[];
  rivalStates: RivalState[];
  doomDefinition: DoomClockDefinition;
  doomClock: DoomClockState;
  /** Per-archetype configuration bundle; loaded at game-init from doomDefinition.archetype. */
  doomIdentityMatrix: DoomIdentityMatrix | null;

  /**
   * Agents whose moments interrupt the player rather than merely landing as a
   * badge (THR-1292 §2). The default-followed set is the ascendant's threaded
   * retinue — The First and anyone else the god has reached down to.
   *
   * **Additive, not authoritative.** The threaded retinue is followed by
   * construction; this array names anyone else. Threads are minted long after
   * world init, so a field read as the sole authority would follow nobody for the
   * whole run. Optional for the same reason a pre-THR-1292 save must behave like a
   * fresh one. The follow *affordance* (arc panel, encounter UI) is plan doc 5;
   * the field lives here so the engine can stamp `everInterrupted` without it.
   */
  followedAgentIds?: readonly string[];

  /**
   * Agents the player has explicitly silenced (THR-1299 slice 1).
   *
   * The negative term `followedAgentIds` cannot express. A default-followed agent
   * — one whose `thread` edge sits at `the_first` or `retinue` — is followed by
   * construction, so un-following them by removing a list entry they were never in
   * is a no-op. This array is where that un-follow lands.
   *
   * A mute drops the **interrupt upgrade only**: the agent's moments still queue
   * and still badge, so nothing is hidden, it is merely made quiet. Kept separate
   * from `courtPosition` on purpose — court position is the god's standing with a
   * mortal, follow is the player's attention, and overloading the thread edge with
   * both is how a mute-by-default ships. Optional so a pre-THR-1299 save behaves
   * like a fresh one. Single writer: `src/engine/followedAgents.ts`.
   */
  mutedAgentIds?: readonly string[];

  /**
   * The moment queue (THR-1299 slice 2) — what an undertaking said to the player
   * and has not yet been acknowledged.
   *
   * Producers are the checkpoint pass (`phaseStrategicProjects`) and project
   * activation (`phaseAgentDecision`); the single writer for the array itself is
   * `src/engine/undertakingMoments.ts`, which caps it at `MOMENT_QUEUE_MAX` and
   * traces every push, drop and acknowledgement. Consumers are doc 5's surfaces:
   * the moment card pops the oldest unacknowledged `interrupt` record, the thread-row
   * badge counts the rest. Optional/additive — a save without it loads as an empty
   * queue, and a headless run that acknowledges nothing stays bounded by the cap.
   */
  pendingUndertakingMoments?: readonly UndertakingMomentRecord[];

  // Narrative
  tickEvents: TickEvent[];           // events from the current tick (cleared each tick)
  recentEvents: TickEvent[];         // rolling buffer of last ~100 events for UI
  chronicleEntries: ChronicleEntry[]; // tier-3 events for end-of-cycle chronicle

  // Stealth (simplified for vertical slice)
  stealthExposure: number;           // 0.0 (hidden) to 1.0 (fully detected)

  // Fog of War
  visibilityMap: VisibilityMap;      // hexCol,hexRow -> visibility state and snapshot

  // Knowledge Fog of War
  familiarityMap: FamiliarityMap;    // actor ID -> familiarity score (0.0-1.0)
  culturalInsightMap: Map<string, number>;  // culture ID -> insight score (0.0-1.0)
  /** Per-agent multi-facet knowledge model (additive overlay on familiarityMap) */
  agentKnowledge: Map<string, AgentKnowledge>;

  /** @deprecated Replaced by unifiedActions. Kept for backward compatibility with existing tests. */
  encounterProgress: EncounterProgress[];

  /** @deprecated Replaced by unifiedActions. Kept for backward compatibility with existing tests. */
  actionsInProgress: ActionInProgress[];

  // Unified Actions (replaces actionsInProgress + encounterProgress)
  unifiedActions: UnifiedAction[];
  /**
   * Persistent archive of resolved encounter chapters (THR-603). Resolved
   * `unifiedActions` are pruned after `RESOLVED_ACTION_RETENTION_TICKS`; this array
   * keeps a compact, always-readable snapshot of each resolved encounter for the whole
   * run, powering the Chapter Ledger. Built at orchestrator cleanup before the prune.
   * Optional so old saves load as an empty ledger (fail-soft).
   */
  chapterArchive?: readonly ChapterRecord[];
  /** Run-scoped unlocked actions (Starter actions are always available regardless).
   *  Grown by the `unlock_action` aftermath effect when a beat is resolved (THR-500).
   *  Also the grant set milestone *card* unlocks ride (THR-887) — one ledger, not two. */
  unlockedActionIds?: readonly string[];
  /**
   * The card each claimed place gave the god, by location id ('' when it had none left).
   * A place gives once (`engine/placeCards.ts`, 2026-12-21).
   */
  placeCardsGiven?: Readonly<Record<string, string>>;
  /**
   * What the game has already asked about the god's moves on the map: closed chapters
   * looked at, kinds of move the clock was held for, holds by season
   * (`engine/views/godMoves.ts`, 2026-12-27). Absent on a new or older game.
   */
  godMoveAsks?: import('../engine/views/godMoves').GodMoveAskLedger;
  /**
   * THR-1844 — god cards this run may not be offered: the account's sealed set,
   * copied in at world creation so the tick loop never reads storage. Read by
   * `offerableCards`. Absent (dev routes, tests, the CLI) = nothing sealed.
   */
  sealedCardIds?: readonly string[];

  /**
   * Run-scoped tally of which library cards this god actually played (THR-887) —
   * the input the twilight harvest selects the echo card from.
   *
   * Keyed by `StepNudge.libraryCardId`, so a card dealt by four different
   * encounters accumulates one entry rather than four. Written at nudge commit
   * (`GameView.handleCommitNudges`); an authored option with no `libraryCardId`
   * is never tallied.
   *
   * Optional so old saves load with no tally, which the harvest reads as "this
   * god never nudged" — a real state, and the fail-soft path.
   */
  cardPlayTally?: Readonly<Record<string, CardPlayTallyEntry>>;

  /** Ascendant Beat Director state — scheduling for encounters addressed to the
   *  player-god. Optional/additive (THR-500); the Director no-ops when absent. */
  ascendantBeats?: AscendantBeatState;

  /**
   * THR-1837 — this session's god screen fills one gift at a time
   * (`selectOpeningReveal`). Set only by the UI arrival when The First is not yet
   * bonded; never by `initializeGameState`, so the CLI and fixtures keep the
   * full screen. Never unset. Absent means not staged.
   */
  openingRevealStaged?: boolean;

  /**
   * Divine Receipts — resolution-time outcome feedback for player-sourced actions
   * (THR-727). Enqueued by `processPlayerReceipts` when a player action resolves;
   * consumed by `DivineReceiptModal` (modal tier) and the ToastStack click-through
   * (toast tier). Capped at RECEIPT_QUEUE_MAX (drop-oldest) so headless/CLI runs
   * where nothing acknowledges never grow unbounded. Optional/additive — old saves
   * load as an empty queue.
   */
  playerActionReceipts?: readonly PlayerActionReceipt[];

  // Pending hex mutations — accumulated by hex action resolution, consumed by phaseHexState
  pendingHexMutations?: HexMutation[];

  // Pending sphere pressure events — accumulated by action/encounter/doom phases, consumed by phaseSpherePressure
  pendingSpherePressures?: SpherePressureEvent[];

  // Mandate ledger credits from this tick's sphere pressure (THR-2081) — written by
  // phaseSpherePressure, folded and cleared by phaseMandate the same tick
  pendingMandateCredits?: MandateCredit[];

  // THR-2265: the tick a closed chapter first credited the Mandate (a deed or a cast,
  // any band). Written once by phaseUnifiedActionProgress, never cleared; read by
  // `mandateNamed`, so the Mandate stays named after the resolved action is pruned.
  // Absent on old saves and before any credit.
  mandateFirstCreditedTick?: number;

  // THR-2209: places the god rebuked, keyed by top-level place id, to the tick the
  // rebuke stops tending them. Written by a landed Rebuke cast; read by
  // `buildTendingIndex` (`rebukeTendingOf`). Absent on old saves = none.
  rebukedPlaces?: Record<string, number>;

  // THR-2255: where the Doom fed, keyed by top-level place id. Written by a failure's
  // `doom_micro_tick` on untended ground (complicationEffects.ts) and by a doom Rebuke
  // landing (`heldUntil`); read by Rebuke's target filter and the last-stage alert.
  // Absent on old saves = none fed.
  doomFeedings?: Record<string, DoomFeeding>;
  // THR-2255: the tick the last-stage doom-feeding alert last fired (once a day at most).
  doomFeedAlertTick?: number;

  // Pending quintessence events — accumulated by overchannel/encounter failure phases, consumed by phaseQuintessence
  pendingQuintessenceEvents?: QuintessenceEvent[];

  // The deck (2026-12-18, engine/cardDeck.ts): cards won from finished stories, and the
  // offers of three still waiting for a pick.
  wonCardIds?: readonly string[];
  pendingCardOffers?: readonly CardOffer[];
  lastCardOfferTick?: number;

  // Journey vignettes — queued by journey beat phase, consumed by UI
  pendingVignettes?: PendingVignette[];

  // Encounter notifications — queued by encounter visibility phase, consumed by UI
  encounterNotifications?: import('./encounterVisibility').EncounterNotification[];

  /** Silently accumulated encounter outcomes for Read the Threads. Append-only, pruned on read. */
  digestBuffer?: DigestEntry[];
  /** Active thread tugs awaiting player attention. Managed by phaseAttention. */
  activeThreadTugs?: ThreadTug[];
  /** Queued story beats awaiting pacing governor clearance. Max depth: STORY_BEAT_QUEUE_MAX. */
  storyBeatQueue?: QueuedStoryBeat[];

  // Divine premonitions — queued by phaseDivinePremonition + phaseAgentDecision, consumed by UI
  premonitionQueue?: import('./premonition').PremonitionEvent[];

  // Clearance gates — runtime state for checkpoint/scrutiny encounter shells
  clearanceGateStates?: Map<string, import('./contentShells').ClearanceGateRuntimeState>;

  // Flip tables — runtime state for binary/small-N state flip shells (THR-53)
  flipTableStates?: Map<string, import('./contentShells').FlipTableRuntimeState>;

  // Result band history — deterministic band selections across all templates (THR-53)
  resultBandHistory?: Array<import('./contentShells').ResultBandSelectionRecord>;

  // Control effects — sustained divine effects with per-tick costs, ticked by phaseControlEffects
  controlEffects?: ControlEffect[];

  // Queued by the Covenants panel when the player releases a sustained control (THR-613 §3.4);
  // consumed by phaseControlEffects, which lapses each named effect as 'voluntarily_released'
  // and clears the queue. Holds effectIds.
  pendingControlReleases?: string[];

  // Generic effect system runtime state — cooldowns, stacks, decay values per attachment.
  // Keyed by attachment identity (node ID for possessions/traits, edge ID for agreements).
  // Ticked by phaseEffectTick.
  effectStates?: Map<string, import('./effects').EffectRuntimeState>;

  /**
   * THR-1571 — the last tick each caster cast each spell, keyed `caster::spell`
   * (`castCooldownKey`). A dedicated map, not `effectStates`: every reader of that map
   * treats its keys as attachment ids, and a spell's definition node is shared by every
   * bearer, so a cooldown there was one caster's cooldown for the whole world.
   */
  castCooldowns?: Map<string, number>;

  // ─── Persisted effect overlays / rule overrides (THR-1240) ──────────
  //
  // `alter_terrain` and `modify_rules` executors have always *produced*
  // ActiveTerrainOverlay / ActiveRuleOverride on ExecutionResult; until this
  // landed, every consumer read `.mutations` and dropped the other two fields on
  // the floor, so both primitives executed and discarded. These are the
  // collections that give them somewhere to live.
  //
  // Keyed for O(1) point lookup because the stage-3 consumers are hot paths
  // (movement cost per step, awareness range per encounter scan) — a flat array
  // would make every one of them a scan. Overlays are hex-keyed via
  // `hexKey(col, row)`; overrides are agent-keyed.
  //
  // Deliberately GameState and not node properties: an overlay is transient
  // rule-state, not a world fact, and keeping it off the graph leaves the graph
  // clean and the drain symmetrical with `pendingHexMutations`.
  activeTerrainOverlays?: Record<string, import('./effects').ActiveTerrainOverlay[]>;
  activeRuleOverrides?: Record<string, import('./effects').ActiveRuleOverride[]>;

  // Set by any overlay/override apply or expiry, cleared by the orchestrator's
  // effect-tick phase after it calls touchWorld()/touchStructure().
  //
  // The producing sites (phaseMovement, phaseDoom, battleResolution) have no
  // SimulationRuntime in scope and so cannot touch the version counters
  // themselves; the orchestrator does, and it runs the expiry pass every tick
  // anyway. This flag is how a phase tells it "something changed, bump the
  // counters" — the same deferred-drain shape as `pendingHexMutations`.
  overlayStateDirty?: boolean;
  // Set alongside the above when the change affects movement, which additionally
  // invalidates the distance matrix (touchStructure, not just touchWorld).
  overlayStateStructural?: boolean;

  // Delve variant state (THR-152 — PR 4 of Ruins Layer)
  activeDelves?: ActiveDelve[];
  delveAdmissionQueue?: DelveQueueEntry[];
  /** Set when a delve reaches beat 5; cleared when the player (or auto-fire) resolves it */
  pendingEmergenceDecision?: PendingEmergenceDecision;

  // Pending encounter seeds — planted by aftermath reactions, consumed by evaluateEncounterSeeds phase
  pendingEncounterSeeds?: PendingEncounterSeed[];

  // Hidden marks — concealed consequences on agents, queryable by future encounters
  hiddenMarks?: HiddenMark[];

  // Intelligence records — structured knowledge held by agents, queryable by future encounters
  intelligenceRecords?: IntelligenceRecord[];

  // Encounter experience scaffolding — Phase A2 foundational state surfaces.
  archetypeDrift: ArchetypeDrift[];
  regionalDetectionPressure: RegionDetectionState[];
  encounterSpotlight?: EncounterSpotlightState;
  /** @deprecated Phase A2 legacy alias. Use regionalDetectionPressure. */
  regionDetection: RegionDetectionState[];
  /** @deprecated Phase A2 legacy alias. Use encounterSpotlight?.agentId. */
  spotlightedAgent?: string;

  // Layer revelation — per-hex, per-layer visibility. Key: hexKey(col,row)
  // Land auto-reveals with fog of war. Soul/People/Ruins require Find actions.
  hexRevelation?: Record<string, HexRevelation>;

  // Prosperity shocks — one-time deltas pushed by other phases, consumed by phaseProsperity
  // Cleared each tick. Each shock traces back to a discrete cause (encounter, route loss, etc.)
  prosperityShocks?: ProsperityShock[];

  // Dynamic faction definitions created at runtime, keyed by definition ID.
  //
  // **This field has a live producer again as of THR-1309** (`foundFaction` in
  // `strategicGraphOps.ts`, reached by `strategic_found_order`). It had none between
  // THR-1292 §3 retiring the initiative pipeline — its sole writer — and that ticket,
  // so it was a declared field nothing filled: a founded "order" got a guild hall and
  // no organisation.
  //
  // Read through `data/faction-definition-lookup.ts`, the one lookup for both
  // context-carrying and context-free callers (THR-1322). Callers that hold a
  // `GameState` pass this map explicitly; the render side — tooltips, the sigil
  // registry, the hex map's coat-of-arms roster — resolves from an id alone
  // against a session-scoped mirror of this field, written where this field is
  // written. This map remains the authority; the mirror is republished from it
  // at game init.
  dynamicFactionDefinitions?: Record<string, import('./faction').FactionDefinition>;

  /**
   * The world scenario block this world was made with (THR-1632) — faith and politics
   * at game start. Written once by `initializeGameState`; read by
   * `window.__DEBUG.getWorldScenario()` and a later scenario picker. Absent on saves
   * that predate it — nothing branches on its absence.
   */
  worldScenario?: import('../data/world-scenario').WorldScenario;

  // Strategic actions — proactive world-shaping behavior driven by ambitions
  strategicState?: StrategicRuntimeState;

  // Omen agenda — world atmospheric pressure tracks (THR-19)
  omenState?: OmenState;

  // Emitted omens — aftermath-spawned regional/global omen events (THR-115)
  emittedOmens?: EmittedOmen[];

  // Planted compulsions — per-agent decision urges from The Compulsion card (THR-886).
  // Sibling of emittedOmens, not a variant of it: an omen is addressed to a place,
  // a compulsion to a person, so the two cannot share a carrier.
  plantedCompulsions?: PlantedCompulsion[];

  // Composition DSL runtime state (THR-225)
  /** Live phased compositions being tracked by the phase runner. */
  activeCompositions?: ActiveComposition[];
  /** World flags set by composition effects. Key: flag key, value: arbitrary. */
  worldFlags?: Record<string, unknown>;
  /** IDs of compositions that have fired (mark-composition-fired effect). */
  firedCompositions?: string[];

  /**
   * The cold open (2026-12-11): set when the game opened on a mortal and the god's past
   * is still being remembered. Absent on every other route (dev quick starts, the CLI,
   * fixtures), where the god arrives whole. See `engine/coldOpen.ts`.
   */
  coldOpen?: import('../engine/coldOpen').ColdOpenState;

  // Onboarding — one-shot flags for auto-triggered encounters
  meetTheFirstAutoTriggered?: boolean;
  /** Where the auto-triggered Meet-The-First beat took place (THR-1605 S1) —
   *  the settlement `pickMeetingLocation` chose, or the avatar's own location on
   *  the fallback path. Unset until the auto-trigger fires. */
  meetingLocationId?: string;
  /** The threading rite waiting for its surface (THR-1644 S1). Absent or null =
   *  no pending rite; the thread it belongs to is already written. GameState is
   *  not persisted today, so a reload simply has no pending rite. */
  pendingThreadingRite?: PendingThreadingRite | null;
  /** Rites queued behind the open one, at most `RITE_QUEUE_MAX` (THR-1644 S1). */
  pendingThreadingRiteQueue?: PendingThreadingRite[];
  /** True once a rite surface is mounted for this session (THR-1754): only then
   *  does the rite drain queue a rite for the player. A headless run (CLI, tests,
   *  sim harness) has no surface, so its rites resolve at once without a hand. */
  riteSurfaceMounted?: boolean;
  /** Monotonic count of the player's own acts — a cast, an avatar move command, a
   *  Follow (THR-1647 S4). Engine pacing counter, never a player-facing word. Read
   *  as 0 when absent (older saves). The beat director spaces spine gifts 1–4 by it. */
  playerActCount?: number;

  // Template novelty pressure — global recency/quota tracking to prevent template monopoly (THR-453)
  encounterNoveltyRecord?: EncounterNoveltyRecord;

  /**
   * Fight-trigger cooldowns (THR-1547, plan doc `2026-09-23-monsters-as-opponents.md`
   * § Engine 6). Key: `fightPairKey(a, b)` (the two ids sorted, joined with `|`);
   * value: the **expiry tick**, `tick + that trigger's own cooldown`. A pair is on
   * cooldown while `tick < expiry`. One map serves every fight trigger (lair arrivals
   * here, grudge duels later), each writing its own cooldown length. Transient
   * bookkeeping, not a relationship; pruned of expired entries on every write.
   * Missing reads as empty.
   */
  fightCooldowns?: Record<string, number>;

  // Metaprogression (persists across cycles)
  worldSoul: WorldSoulState;
  echoDefinitions: EchoDefinition[];
  echoStates: EchoState[];
  /**
   * THR-1843 — the earlier runs' echoes this world placed at creation (monument,
   * heir, relic), with host, band and lift. Written once; absent when the world was
   * not built from an account. Read by the Chronicle and `getSeededEchoes`.
   */
  seededEchoes?: SeededEchoesSummary;
  chronicle: GreatChronicle;
}

// ─── Prosperity Shock ───────────────────────────────────────────

/** A one-time prosperity delta pushed by an upstream phase, consumed by phaseProsperity. */
export interface ProsperityShock {
  locationId: string;
  delta: number;
  causeType: 'trade_route_established' | 'trade_route_lost' | 'trade_route_threatened' | 'trade_route_secured'
    | 'encounter_impact' | 'faction_arrival' | 'faction_departure'
    | 'corruption_shock' | 'corruption_cleared' | 'divine_blessing' | 'divine_blessing_lost'
    | 'unrest_shock' | 'unrest_relief'
    | 'agent_economic_action' | 'wealthy_resident_arrival' | 'wealthy_resident_departure'
    | 'doom_card';
  causeId: string;
  description: string;
}

// ─── Constants ──────────────────────────────────────────────────

/** Maximum recent events kept in the UI buffer */
export const MAX_RECENT_EVENTS = 100;

/** Stealth exposure decay per tick (natural forgetting) */
export const STEALTH_DECAY_PER_TICK = 0.01;

/** Default doom clock length in ticks. Re-exported from shared game config. */
export const DEFAULT_DOOM_TICKS = CONFIG_DEFAULT_DOOM_TICKS;

/** Doom archetypes available for selection */
export const DOOM_ARCHETYPES: DoomClockArchetype[] = [
  'breach', 'convergence', 'changing', 'sundering', 'failing', 'ascension', 'reckoning',
];
