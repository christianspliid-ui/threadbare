import type { TraceEntry } from './types/trace';
import type { AgentAttachments } from './engine/agentAttachments';
import type { RewardHistoryEntry } from './engine/rewardHistory';
import type { BalanceRunSummary, BalanceTargets, BalanceEvaluationResult } from './types/balanceEval';
import type { TickEvent } from './types/gameState';
import type { DebugSpawnEncounterResult, DebugSpawnEncounterContextResult, DebugSpawnEncounterOptions, DebugSpawnEncounterContextOptions } from './engine/debugEncounterTools';
import type { DebugWorldSpawnResult, DebugSpawnLocationOptions, DebugSpawnSublocationOptions, DebugSpawnNpcOptions, DebugMoveAgentOptions, DebugSpawnAttachmentOptions, DebugSpawnCompanionOptions, DebugSpawnBandOptions } from './engine/debugWorldSpawnTools';
import type { PortfolioPinResult } from './engine/portfolioManager';
import type { SetHomeSeatResult } from './engine/influence';

export interface EncounterLogExportResult {
  allAgentsTsv: string;
  allAgentsFilename: string;
  perAgent: {
    id: string;
    name: string;
    tsv: string;
    filename: string;
  }[];
}

export interface EncounterLogSummary {
  trackedAgentCount: number;
  totalEvents: number;
  agentIds: string[];
}

export interface DebugActionInfo {
  id: string;
  name: string;
  sphere: string | null;
  reach: string | null;
  essenceCost: number;
  steps: number;
  scale: string;
  /**
   * The verb chip's word — *Create · Find · Change · Destroy*, or *Control* for a
   * sustained working (THR-1002).
   *
   * This is what the card prints, so asserting on it verifies the face rather than
   * the schema behind it. `scale` above is the raw key and stays raw: a debug
   * accessor is not a player surface, and having both lets a verification run
   * check the translation itself.
   */
  verbWord: string;
  /** The scale chip's word — *Personal · Local · Regional · Cosmic*. */
  scaleWord: string;
  /**
   * **No `forecastTier` here, deliberately.** A forecast belongs to a *slot*, not a
   * template: it needs a target and the god's capability in the hardest step's
   * reach, neither of which this accessor has. Reporting one would mean inventing
   * a capability, and a fabricated tier is precisely the claim this ticket removed
   * from the card. Read it off the rendered card
   * (`[data-testid^="action-card-forecast-"]`), which is the only place it is real.
   */
}

/**
 * Result of `__DEBUG.tick(n)` (THR-689).
 * `error` is set — and the tick fields absent — when the call was rejected
 * (no game loaded, or n was not a finite number >= 1).
 */
/** THR-2251 — `getRace()` / `forceRace()`: the race reading (`src/engine/raceForecast.ts`). */
export interface DebugRaceReading {
  shown: import('./types/mandate').RaceState;
  settled: import('./types/mandate').RaceState;
  forced: import('./types/mandate').RaceState | null;
  computed: import('./types/mandate').RaceState;
  mandateEndTick: number | null;
  doomEndTick: number | null;
  samples: import('./types/mandate').RaceSample[];
  pending: { state: import('./types/mandate').RaceState; since: number } | null;
  seen: boolean;
  lever: import('./engine/raceForecast').RaceLever | null;
  /** The forecast sentence for `shown`, or null while hidden. */
  sentence: string | null;
}

/** THR-2250 — what `setMandateProgress` wrote, or why it could not. */
export type DebugSetMandateProgressResult =
  | { progress: number; completed: boolean; godLedger: { primary: number; secondary: number } }
  | { error: string };

export interface DebugTickResult {
  /** Ticks actually advanced (may be < requested when capped or interrupted). */
  ticksRun?: number;
  /** Tick counter after the batch. */
  tick?: number;
  durationMs?: number;
  /** What was asked for, before clamping to DEBUG_TICK_MAX. */
  requested?: number;
  /** True when `requested` exceeded DEBUG_TICK_MAX (200) and was clamped. */
  capped?: boolean;
  stoppedReason?: 'completed' | 'capped' | 'phase_left_playing' | 'error';
  error?: string;
}

export interface DebugFireResult {
  success: boolean;
  actionId?: string;
  templateName?: string;
  message: string;
}

export interface DebugLockedActionInfo {
  id: string;
  name: string;
  rarityTier: number;
}

export interface DebugGrantActionResult {
  success: boolean;
  actionId?: string;
  message: string;
}

export interface DebugAftermathReaction {
  id: string;
  label: string;
}

export interface DebugAftermathListResult {
  reactions: DebugAftermathReaction[];
  error?: string;
}

export interface DebugAftermathPickResult {
  success: boolean;
  reactionId?: string;
  touchedWorld?: boolean;
  touchedStructure?: boolean;
  message: string;
}

export interface DebugPlayerReceiptInfo {
  id: string;
  templateId: string;
  presentation: 'modal' | 'toast';
  band: string;
  acknowledged: boolean;
  changeCount: number;
  /**
   * The sentence the toast carried (THR-1002) — read off the receipt, not
   * recomputed, so this is verbatim what the player was shown.
   *
   * Undefined only for a receipt created before the field existed.
   */
  toastMessage?: string;
  /**
   * True when {@link toastMessage} came from the resolver's overview; false when
   * it fell back to the band's frame line. The fallback *rate* across a run is
   * the kill criterion's real threshold — sample this rather than eyeballing
   * toasts.
   */
  toastOverviewUsed?: boolean;
}

export interface DebugPlayerReceiptsResult {
  receipts: DebugPlayerReceiptInfo[];
}

/** One Power on a mortal's sheet (THR-1429) — a spell they learned or a bestowal they were given. */
export interface DebugPower {
  id: string;
  name: string;
  /** `innate` (THR-1671): a power a monster was born with, `power.innate.<family>`. */
  powerClass: 'spell' | 'bestowal' | 'innate';
  /** The spell template behind a `spell`-class power; `null` for a bestowal. */
  spellTemplateId: string | null;
  /** The sphere shelf it came from; `null` when it declares none. */
  tradition: string | null;
}

/** `__DEBUG.getPowers()` — known, wielded, and what a seal has bound (THR-1429). */
export interface DebugPowers {
  actorId: string;
  /** Everything ever learned or given, wielded or not. Unlimited (THR-1231). */
  known: DebugPower[];
  /** What they are carrying now — under `SLOT_CAPS.spell`. */
  wielded: DebugPower[];
  /** The wielded spells a seal has bound. Empty unless the bearer wears a suppressing condition. */
  suppressed: DebugPower[];
}

/** One hex a ring has eyes on, and whose eyes they are (THR-1430). */
export interface DebugRingMemberHex {
  memberId: string;
  hex: { col: number; row: number };
}

/** `__DEBUG.getRings()` — a network, which is a group that never travels (THR-1430). */
export interface DebugRing {
  ringId: string;
  name: string;
  status: unknown;
  cohesion: unknown;
  leaderId: string | null;
  leaderName: string | null;
  members: { id: string; name: string; gone: boolean }[];
  /**
   * Where the ring's living members actually are — the ring itself has no position.
   * Reach is measured from every entry here, not from the leader.
   */
  memberHexes: DebugRingMemberHex[];
}

/** `__DEBUG.getPlots()` — a live `destroy × Mortal`, by the stage it has reached (THR-1430). */
export interface DebugPlot {
  projectId: string;
  actorId: string;
  actorName: string;
  targetId: string | null;
  targetName: string | null;
  targetDeceased: boolean;
  checkpointIndex: number;
  /** The named stage: 'the watching' | 'the positioning' | 'the strike'. */
  stage: string;
  nextCheckpointTick: number | null;
  /** Set once the god was warned. `null` means the target is not followed. */
  perilGrantedTick: number | null;
  /** How long the strike was pushed out by the warning. Zero when nobody was warned. */
  perilDeferredTicks: number;
}

export interface DebugRarityInfo {
  tier: number;
  tierName: string;
  importance: number;
  graduationThreshold: number | null;
}

export interface DebugForceGraduateResult {
  success: boolean;
  message: string;
  previousTier?: number;
  newTier?: number;
}

export interface DebugSceneSnapshot {
  hexCount: number;
  agentsVisible: number;
  locationsVisible: number;
  armiesVisible: number;
  battlesVisible: number;
  siegesVisible: number;
  threadLines: number;
  /** Company (party) cluster marks currently rendered — ring + bond glyph (THR-74). */
  companyClusters: number;
  activityIcons: number;
  fogEnabled: boolean;
  layersActive: string[];
}

export interface DebugViewportProjection {
  x: number;
  y: number;
  visible: boolean;
}

/**
 * `getStage()` (THR-1892, plan THR-1877 § Debug inspection) — what the Stage was given and
 * where everything landed: the moment, its view model, the panel and window rectangles,
 * the lit hex on screen, the camera, the map's dim, and the frame folded around it.
 */
export interface DebugStageState {
  open: { kind: string; surfaceId: string; phase: 'entering' | 'open' | 'closing'; layout: 'full' | 'compact' } | null;
  /** Exactly what the Stage was given (`StageVM`, `src/engine/views/stage/stageView.ts`). */
  vm: unknown | null;
  held: { kind: string; behind: string | null }[];
  panelRect: { x: number; y: number; w: number; h: number } | null;
  windowRect: { x: number; y: number; w: number; h: number } | null;
  /** The lit hex's centre on screen now. */
  litHexScreen: { x: number; y: number } | null;
  /** The camera assertion: the lit hex sits inside the window. */
  litHexInWindow: boolean;
  camera: { k: number; mode: 'eased' | 'cut' | 'stayed' | 'timed_out' } | null;
  /**
   * THR-2056 — after a Stage closes: the place it lit, whether the close re-centred it, where
   * it sits on screen now, the visible map (the canvas), and whether it sits in that map's
   * middle third. Null while a Stage is open and before the first close.
   */
  afterClose: {
    hex: string;
    recentred: boolean;
    litHexScreen: { x: number; y: number } | null;
    canvasRect: { left: number; top: number; right: number; bottom: number } | null;
    inMiddleThird: boolean;
  } | null;
  /** THR-1897 adds `options` (premonition option rings built) and `hoveredOption` (the one shown). */
  mapDim: { strength: number; lit: number; dimmed: number; options: number; hoveredOption: string | null } | null;
  folded: { inspector: boolean; ledgerRail: boolean; lensSuppressed: boolean; mapControlsHidden: boolean };
  /** Law 57: scroll boxes inside the panel that scroll while shorter than it. Empty when lawful. */
  scrollingBelowCap: { element: string; axis: 'x' | 'y' }[];
  /**
   * THR-1895 — scroll boxes as tall as the panel that scroll: the moment's one lawful
   * scroll region, scrolling at the cap (Law 57). Reported so evidence can name it.
   */
  scrollingAtCap?: { element: string; axis: 'x' | 'y' }[];
  /**
   * THR-1942 — cards of the open nudge hand sitting under the stuck hand bar (the number
   * `nudge-hand-more` reads). 0 when the hand fits, no hand is up, or every card is in view.
   */
  handCardsBelowBar: number;
  /**
   * THR-2100 — the art-led dressing the open Stage drew, read off its DOM: the subject's face
   * tier (`'none'` when no face is drawn), every Stage label's carved shape, every consequence
   * chip's carved shape, and the relic paintings on chips. Reports what was drawn, not why.
   */
  dressing: { face: 'art' | 'fallback' | 'none'; labelIcons: string[]; consequenceIcons: string[]; relicTiles: number };
  /**
   * THR-2124 — the Stage's reading order, read off its DOM: the title's computed size, whether
   * it is larger than every other text in the header (the context strip and the stakes line),
   * and per anatomy element whether its top edge lies inside `[data-stage-panel]`'s visible
   * rect. A fold value is `null` when that element is absent (no stakes line, no hand).
   */
  anatomy: {
    titleSizePx: number;
    titleIsLargestHeaderText: boolean;
    fold: { title: boolean; now: boolean | null; firstSceneLine: boolean | null; firstHandRow: boolean | null; commit: boolean | null };
  };
}

/** `openHomedSurface(kind)` (THR-1892) — whether the lever opened the moment, and why not. */
/**
 * `getCeremonyDressing()` (THR-2102, art-led pass slice 6) — what the open ceremony drew, read
 * off its DOM. Reports what was drawn, not why.
 */
/** `getListDressing()` (THR-2103, art-led pass slice 7) — one open list surface's dressing. */
export interface DebugListDressing {
  surface: 'chronicle' | 'notables' | 'rivals' | 'threads' | 'read-the-threads' | 'omens' | 'toasts' | 'find' | 'hover-card';
  /** Rows naming a person, place, faction, army or relic. */
  subjectRows: number;
  /** Of those, rows that drew no picture — the Done-when wants zero. */
  subjectRowsBare: number;
  /** Every heading shape drawn on the surface. */
  headingIcons: string[];
  /**
   * THR-2125 R5 — the surface's first `[data-row-name]`: computed face, size, weight, and
   * whether it is cut (`scrollWidth > clientWidth`). `null` when the surface draws none.
   */
  rowName: { family: string; sizePx: number; weight: number; clipped: boolean } | null;
  /** THR-2125 R5 — bordered boxes from that row up to the surface root (row included); 0 with no row. */
  frameDepth: number;
}

export interface DebugCeremonyDressing {
  kind: 'cycle-harvest' | 'age-twilight' | 'threading-rite';
  /** Every face drawn (`data-ceremony-face`): the god at the harvest, the First at the end, the rite's mortal. */
  faces: { role: 'god' | 'first' | 'rite'; tier: 'art' | 'fallback'; widthPx: number }[];
  /** Every heading shape (`data-ceremony-heading-icon`). */
  headingIcons: string[];
  /** The harvest's preserved-echo cards. */
  echoCards: number;
  /** Cards whose picture is art or the designed tile (Law 4). */
  echoCardsWithArt: number;
  /** The god's own echoes the harvest-leaves line names (`data-leave-count`). */
  leaveEchoes: number;
  /** The small pictures above that line. */
  leaveChips: number;
}

export interface DebugOpenHomedSurfaceResult {
  opened: boolean;
  reason?: string;
  /**
   * THR-2101 — what an opened dialog drew (chapter-ledger, divine-court, choice-set,
   * ascendant-beat), read off its DOM: the first face's tier (`data-dialog-face`), every
   * heading shape (`data-dialog-heading-icon`) and the quiet slots. THR-2124: `titles` counts
   * `[data-dialog-title]` (one per dialog) and `titleAlign` is the first title's computed
   * `text-align` (`''` when there is none).
   */
  dressing?: { face: 'art' | 'fallback' | 'none'; headingIcons: string[]; quietSlots: number; titles: number; titleAlign: string };
}

/** `getInterruptState()` (THR-1608) — the Stellaris clock's registry, as data. */
export interface DebugInterruptState {
  /** Interrupt ids open right now, from the registry. */
  open: string[];
  /** Clock state before the current run of interrupts; `null` when none is open. */
  wasRunningBeforeInterrupt: boolean | null;
  /** Popup-channel notifications waiting their turn. */
  queuedPopups: number;
  /** The clock right now. */
  running: boolean;
  /**
   * THR-1853 — world-pushed interrupts (premonition, journey moment, story beat, moment
   * card, popup) that want the screen but wait: behind another interrupt, a surface the
   * player opened, or the `INTERRUPT_QUIET_AFTER_INPUT_MS` window after a click.
   */
  heldArrivals: Array<{ id: string; heldBy: Array<'interrupt' | 'player_surface' | 'recent_input' | 'card_armed' | 'breather'> }>;
  /**
   * THR-2053 — a chapter the world would open, held while the player is mid-click
   * (`INTERRUPT_QUIET_AFTER_INPUT_MS`) or has a surface open (the ledger and court included).
   * `null` when no chapter waits. Badge-, row- and Needs-you-opened chapters never wait.
   * THR-2266 — `breather`: the quiet day after another chapter's Aftermath closed;
   * `ticksLeft` is the running ticks before it opens on its own.
   */
  heldEncounter: { notificationId: string; heldBy: Array<'interrupt' | 'player_surface' | 'recent_input' | 'card_armed' | 'breather'>; ticksLeft?: number } | null;
  /**
   * THR-1877 — every homed surface rendering now, stopping or not, by kind
   * (`HomedSurfaceKind`, `src/data/homed-surfaces.ts`). The hosts render exactly these.
   */
  rendering: string[];
  /** THR-1877 — the one ceremony or Stage surface rendering (one foreground); null when none. */
  foreground: string | null;
  /** THR-1877 — `foreground` when its home is the Stage. */
  stage: string | null;
  /** THR-1877 — surfaces that want the screen and wait, in list order, with what they wait behind. */
  held: Array<{ kind: string; surfaceId: string; behind: string | null }>;
  /** THR-1877 — the home list as data: each kind, its surface, its home, whether it stops time. */
  homedSurfaces: Array<{ kind: string; surfaceId: string; home: 'stage' | 'dialog' | 'ceremony'; stopsTime: boolean }>;
  /** THR-2141 — a card is armed, which holds the clock until it is cast or put down. */
  cardArmed: boolean;
}

/** One mounted count chip (THR-1885) — `getCountChips()`. */
export interface DebugCountChip {
  /** The owner's short key, e.g. 'notables'. */
  of: string;
  /** The number the chip shows. */
  count: number;
}

/** One open escape layer (THR-1884) — `getEscapeLayers()`. */
export interface DebugEscapeLayer {
  label: string;
  band: number;
}

/** `getClockHold()` (THR-1814) — who holds the clock, as the TIME readout names it. */
export interface DebugClockHold {
  /** An interrupt holds the clock right now. */
  held: boolean;
  /** The holder the readout names ("the Chapter Ledger", an encounter's title); null when not held. */
  holder: string | null;
  /** The clock runs on when the holder closes; null when not held. */
  runsOnAfter: boolean | null;
}

/** `getGiftDelivery()` (THR-1809) — why a ready opening gift is, or is not, on screen. */
export interface DebugGiftDelivery {
  /** The pending beat, or null. */
  pendingBeatId: string | null;
  /** Its modal is on screen. */
  entered: boolean;
  /** Why it waits (`giftDelivery.ts` `GiftHoldReason`); empty when entered or nothing is due. */
  heldBy: Array<'player_surface' | 'recent_input' | 'interrupt' | 'vignette' | 'suppressed' | 'awaiting_boundary' | 'card_armed'>;
  /** The player-opened surfaces holding it. */
  heldBySurfaces: string[];
  /** Wall-clock ms since the last pointer or key input (large when none yet). */
  msSinceLastInput: number;
}

/**
 * `getChapterAnswer()` (THR-1812) — a chapter step committed on a paused clock and
 * what its answer is waiting on: the answering card on screen, an answer run
 * turning the clock, or an answer waiting on a paused clock.
 */
export interface DebugChapterAnswer {
  /** `answering_live` (THR-2151): the live card on a running clock, stopping no time. */
  state: 'none' | 'answering_card' | 'answering_live' | 'running' | 'waiting';
  actionId: string | null;
  stepIndex: number | null;
  /** The chapter's display name; `null` when it did not resolve. */
  chapterName: string | null;
  /** Ticks since *Let the world turn* (or since the live card showed); 0 otherwise. */
  ticksRun: number;
}

export interface DebugActiveUIState {
  view: string;
  selectedAgentId: string | null;
  selectedLocationId: string | null;
  selectedFactionId: string | null;
  selectedHex: { col: number; row: number } | null;
  openModals: string[];
  actionDrawerOpen: boolean;
  scryActive: boolean;
  cameraFocusHex: { col: number; row: number } | null;
  /** Whether the sim run loop is active (THR-668 interrupt auto-pause verification). */
  simRunning: boolean;
}

export interface DebugForeshadowingResult {
  templateId: string;
  templateName: string;
  locationId: string;
  locationName: string;
  prose: string;
  /** Single-sentence tooltip render (THR-631); null on the authored path. */
  tooltipProse: string | null;
  variantId: string | null;
  resolvedAtTick: number;
  signals: import('./types/foreshadowing').ForeshadowingSignals;
  /** The Motive Receipt driving this foreshadowing (THR-631), or null. */
  receipt: import('./types/foreshadowing').MotiveReceipt | null;
  interventionAttribution: import('./types/foreshadowing').ForeshadowingInterventionAttribution | null;
}

// ── Ascendant Beats — Divine Cadence debug surface (THR-507) ────────────────

import type { BeatKind } from './types/ascendantBeat';

/** One catalogue entry returned by `listBeats()` — a beat the Director can schedule. */
export interface DebugBeatCatalogueEntry {
  beatId: string;
  kind: BeatKind;
  /** Which catalogue the beat lives in. */
  source: 'spine' | 'pool' | 'delivery';
  /** Trigger discriminant (turn / first_bonded / settlement_visited / cadence). */
  triggerKind: string;
  /** Earliest turn the trigger may fire, or null if unbounded. */
  minTurn: number | null;
  /** Source template the beat resolves into (delivery beats: the branching encounter). THR-506 */
  templateId?: string | null;
  /** Action ids the beat is expected to unlock on resolution. */
  grantsActionIds: string[];
  /** Per-beat draw weight (pool beats only); null for spine beats. */
  weight: number | null;
}

/** One resolved beat as recorded in the Director history. */
export interface DebugBeatHistoryEntry {
  beatId: string;
  kind: BeatKind;
  resolvedTurn: number;
  outcome: string;
  grantedActionIds: string[];
}

/** Live Director snapshot returned by `beatSchedule()`. */
export interface DebugBeatScheduleResult {
  /** False when the game / beat state is not loaded; all other fields are zeroed. */
  available: boolean;
  turn: number;
  spineCursor: number;
  spineLength: number;
  /** beatId the spine cursor points at, or null once the spine is exhausted. */
  nextSpineBeatId: string | null;
  lastBeatTurn: number;
  /** The currently-offered beat, or null. */
  pending: {
    beatId: string;
    kind: BeatKind;
    offeredTurn: number;
    triggerKind: string;
    /** Subject node ids the Director bound at offer time (THR-522), e.g. the introduced group. */
    boundNodeIds: string[];
    /** Resolved display names for `boundNodeIds` (id used as fallback when the node is gone). */
    boundNames: string[];
  } | null;
  /** Pool beat ids the Director may currently draw from. */
  eligiblePool: string[];
  poolSize: number;
  /** The within-run action unlock set the beats push into. */
  runUnlockedActionIds: string[];
  history: DebugBeatHistoryEntry[];
}

export interface DebugFireBeatResult {
  success: boolean;
  beatId?: string;
  kind?: BeatKind;
  message: string;
}

export interface DebugGrantUnlockResult {
  success: boolean;
  actionId?: string;
  message: string;
}

/** Result of resolving the currently-pending beat via `resolveBeat()`. THR-517 */
export interface DebugResolveBeatResult {
  /** True only when a beat actually resolved (grants applied, pending cleared). */
  success: boolean;
  /** The beat id acted on (resolved or skipped), if any. */
  beatId?: string;
  /** Action ids unlocked by this resolution. */
  grantedActionIds?: string[];
  message: string;
}

/** Result of `getAscendantSpheres()`. THR-1749 */
export interface DebugAscendantSpheresResult {
  /** The bought vector, or the preset built from `sphereAlignment` when the node carries none. */
  spherePoints: Partial<Record<string, number>>;
  /** The two largest entries (canonical-order tie-break); null for fewer than two. */
  derived: { primary: string; secondary: string } | null;
  /** The `sphereAlignment` stored on the node (written as the derived pair at creation). */
  stored: { primary: string; secondary: string } | null;
  source: 'bought' | 'fallback';
}

/** One entry of `listViews()`. THR-1822 */
export interface DebugViewListing {
  /** The selector's registry id (`map.agents`, `hexContents`, `lens`, …). */
  id: string;
  /** Which runtime counter keys its cache entries. */
  invalidation: 'world' | 'structure';
}

/** One drawn page in the Inspector lab (THR-1876). */
export interface DebugInspectorLabCell {
  row: string;
  kind: string;
  size: 'docked' | 'wide' | 'full';
  subjectKey: string;
  sectionsShown: string[];
  foldedGroups: string[];
  hiddenForWidth: string[];
  overflowX: boolean;
  /** Raw ids or numerals found in the cell's text (counts in group headers and folds excepted). */
  leaks: string[];
  /** THR-2097 — what the art-led dressing drew in this cell. */
  dressing: DebugInspectorDressing;
  /** THR-2123 — which reading slots end above the fold; null before the cell reported. */
  fold: DebugInspectorFold | null;
}

/**
 * THR-2123 (U4) — whether each reading slot ends inside the page's scroll box
 * (panel anatomy § 4). `null` = the slot is absent on this page.
 */
export interface DebugInspectorFold {
  who: boolean;
  now: boolean | null;
  act: boolean | null;
  tabs: boolean | null;
}

/** THR-2097 — the art-led dressing a page drew (plan 2026-10-31-art-led-ui-pass § Debug inspection). */
export interface DebugInspectorDressing {
  /** Section typeIds drawn in the wide/Full aside (`placement: 'aside'`). */
  asideSections: string[];
  /** The bond strip drew (the person is threaded to the god). */
  bondStrip: boolean;
  /** The Your First badge drew on the portrait. */
  firstBadge: boolean;
  /** Art tiles drawn. */
  galleryTiles: number;
  /** Section typeIds whose icon drew the fallback mark. */
  iconFallbacks: string[];
  /** THR-2123 — the section drawn in the Now slot (its typeId); null = the slot is empty. */
  nowSection: string | null;
}

/** Result of `getInspectorState()` (THR-1911). Null before a game is running. */
export interface DebugInspectorState {
  open: boolean;
  size: 'docked' | 'wide' | 'full';
  pinned: boolean;
  /** The open subject's key (`agent:abc`, `hex:3,4`), or null when closed. */
  subjectKey: string | null;
  /** The page kind the Inspector built for it (`person`, `land`, `faction`…). */
  pageKind: string | null;
  name: string | null;
  /** History, oldest first, as subject keys; `index` is the open step. */
  history: string[];
  index: number;
  sectionsShown: string[];
  foldedGroups: string[];
  hiddenForWidth: string[];
  /** THR-2097 — what the art-led dressing drew; null when nothing is open. */
  dressing: DebugInspectorDressing | null;
  /** THR-2123 — which reading slots end above the fold; null when nothing is open. */
  fold: DebugInspectorFold | null;
  /** The Act row's card ids, as the page shows them. */
  actCards: string[];
  /** THR-1913 — every rendered row's card count (`row` is `kind:id`); rows with no card are absent. */
  rowCounts: Array<{ row: string; count: number }>;
  /** THR-1913 — the row whose card tray is open (`kind:id`), or null. */
  trayOpen: string | null;
  /** THR-1913 — the card armed in the open tray and the row it targets, or null. */
  trayArmed: { actionId: string; target: string } | null;
}

/** THR-1914 — one lit target of the armed card. */
export interface DebugArmedTarget {
  /** `kind:id` */
  ref: string;
  name: string;
  state: 'castable' | 'locked';
  reason: string | null;
  hexKey: string;
  /** Every seen hex the target is on (a faction's halls). */
  hexKeys: string[];
}

/** Result of `getArmedTargets()` (THR-1914): the armed card's lit targets, or null while nothing is armed. */
export interface DebugArmedTargets {
  actionId: string;
  cardName: string;
  targetWords: string;
  origin: 'hand' | 'drag' | 'find';
  /** The chosen target (`kind:id`) once a map click or a drop chose one, else null. */
  staged: string | null;
  /** The banner's answer to the last click, or null. */
  note: string | null;
  lit: DebugArmedTarget[];
  map: { lit: string[]; litLocked: string[]; hover: Record<string, string> };
  emptyLine: string | null;
  /** Whether the active lens is held off while the card is armed. */
  lensSuppressed: boolean;
}

/** @internal THR-1914 — what GameView registers for the arming levers. */
export interface DebugArmedBridge {
  getTargets: () => DebugArmedTargets | null;
  arm: (actionId: string) => boolean;
  choose: (kind: string, id: string) => { staged: string | null; note: string | null } | null;
  cast: () => { cast: boolean; reason: string | null };
  disarm: () => void;
}

/** Result of `getInspectorLab()` (THR-1876). */
export interface DebugInspectorLabResult {
  tier: '1080' | '1440';
  cells: DebugInspectorLabCell[];
}

/** Result of `getViewCacheStats()`. THR-1822 */
export interface DebugViewCacheStats {
  entries: number;
  maxEntries: number;
  bySelector: Record<string, { hits: number; misses: number; rebuilds: number; fallbacks: number }>;
}

/**
 * Result of `getMapChrome()` (THR-1878 plan § Debug inspection). Each slice of the map
 * chrome plan registers its own half; THR-1902 registers `fog`.
 */
export interface DebugMapChromeResult {
  fog: {
    /** Fog of war is drawn at all (off under `?nofog`). */
    enabled: boolean;
    /** What an unexplored in-grid hex shows: the parchment texture, or the palette's flat tint. */
    unexplored: 'parchment' | 'tint';
    textureLoaded: boolean;
    /** Hexes the parchment currently covers. */
    unexploredHexes: number;
  };
  /** THR-2282 — how the ground is drawn: one painted, lit surface, or the flat per-hex fill. */
  ground: {
    mode: 'painted' | 'flat';
    palette: string;
    /** The painted ground was painted once into a picture (false = live shader, or flat). */
    baked: boolean;
  };
  /** THR-1899 — the zoom as applied: d3 scale, tier and the MAP_MARKERS band. */
  k: number;
  tier: 'hero-local' | 'regional' | 'continental' | 'full-world';
  band: 'fullWorld' | 'continental' | 'regional' | 'heroLocal';
  /** THR-1899 — agent markers by MAP_MARKERS kind. */
  markers: {
    /** Sprites per kind (avatar, threadedAgent, agent). */
    byKind: Record<string, number>;
    /** Sprites per kind drawn in this band. */
    visibleByKind: Record<string, number>;
    /** The list's screen px per kind for this band (null = hidden here, or sized by its mesh). */
    sizePx: Record<string, number | null>;
    /** Screen px a drawn sprite of each kind measures now (world scale × k) — equals sizePx. */
    drawnPx: Record<string, number>;
  };
  /** THR-1899 — the last place-name collision pass. */
  labels: {
    lastPassMs: number;
    maxPassMs: number;
    passes: number;
    labels: number;
    /** Marker boxes names had to step aside for. */
    obstacles: number;
    /** Names moved to their free slot below the anchor. */
    moved: number;
    hidden: number;
  };
  /**
   * THR-1900 — the control cluster's buttons in `MAP_COMMANDS` order, each disabled with its
   * reason at a limit ("Closest view", "Widest view", "No one to centre on yet").
   */
  controls: { id: string; disabled: boolean; reason: string | null }[];
  /**
   * THR-1900 — the opening view: its zoom and what it centred on (the First, the god's seat,
   * the known land's centre, or the whole grid with fog off). Null before the camera is set up.
   */
  opening: { k: number; centredOn: 'first' | 'seat' | 'land' | 'grid' } | null;
  /**
   * THR-1903 — the carved place icons: the place types that drew the plain `fallback` mark
   * because they have no map icon entry (Law 58). Empty when every place drew its shape.
   */
  placeIcons: { fallbacks: string[] };
  /**
   * THR-1901 — the minimap: open (default open on a canvas ≥ 1400 px wide, so open at
   * 2560×1440 and folded at 1920×1080), whether that is the default or the player's kept
   * choice, and the view rectangle in minimap px (null while folded).
   */
  minimap: { open: boolean; source: 'default' | 'player'; viewRect: { x: number; y: number; w: number; h: number } | null };
}

/** Result of `getDominionLens()`. THR-1750 */
export interface DebugDominionLensResult {
  on: boolean;
  /** Land hexes per band in the projection. */
  byBand: Record<'hostile' | 'foreign' | 'touched' | 'held' | 'sovereign', number>;
  frontierEdges: number;
  hostileEdges: number;
  /** Band-drop badges on the map now. */
  drops: number;
}

/** Result of `setMapLens(id)`. THR-1878 */
export type DebugSetMapLensResult = { active: string | null } | { error: string };

/** Result of `getMapLens()`. THR-1878 § Debug inspection */
export interface DebugMapLensResult {
  /** The lens that is on (a MAP_LENSES id), or null. */
  active: string | null;
  /** True while a moment or an armed card holds the lens layer off (the button stays pressed). */
  suppressed: boolean;
  /** Hexes in focus: lit hexes for a hex lens, turf hexes for Dominion. */
  lit: number;
  /** Lens marks by MAP_MARKERS kind (hex lenses). */
  marks: Record<string, number>;
  /** Mark kinds with no MAP_MARKERS row (drawn as the fallback badge). */
  markFallbacks: string[];
  legendHead: string | null;
  /** The lens's empty line when it has nothing to light, else null. */
  emptyLine: string | null;
}

/** Result of `getDominionHex(col, row)`. THR-1750 */
export interface DebugDominionHexResult {
  /** 'hostile' | 'foreign' | 'touched' | 'held' | 'sovereign' */
  band: string;
  /** The top-level place that lent the band; null = terrain fallback past the radius. */
  placeId: string | null;
  /** A turf hex with at least one frontier edge. */
  frontier: boolean;
}

/** Result of `getDominion(objectId)`. THR-1748 */
export interface DebugDominionResult {
  /** 'hostile' | 'foreign' | 'touched' | 'held' | 'sovereign' */
  band: string;
  /** The weighted match on the 0–10 scale (debug only — never a player surface). */
  match: number;
  /** The god's power factor on the band read (capped at 2.0). */
  power: number;
  /** place / sublocation / mortal / culture / faction / army / company / artifact / ascendant / unknown */
  kind: string;
  /** Whose scores were read, e.g. 'own', 'faction-of-army', 'bearer', 'no-god'. */
  readThrough: string;
  /** Who tends the object's top-level place this tick ('claim' | 'seat' | 'carry' | 'anointed' | 'rebuke'), or null. */
  tendedBy: string[] | null;
}

/** Result of `getGodPower()`. THR-1748 */
export interface DebugGodPowerResult {
  /** The power factor the band read uses (capped). */
  power: number;
  /** True when the uncapped factor reached the cap. */
  capped: boolean;
  /** The bought-sphere score sum recorded at creation. */
  baseline: number;
  /** Dominion attunement marks crossed, per bought sphere. */
  marksCrossed: Partial<Record<string, number>>;
}

/** One reach-signature entry returned by `listSignatures()`. THR-554 */
export interface DebugSignatureInfo {
  reach: string;
  templateId: string;
  name: string;
  /** True when the signature's action id is in the run-scoped unlock set. */
  unlocked: boolean;
  /** True for the three engine-backed signatures that leave an on-map footprint. */
  engineBacked: boolean;
}

/** Result of `listSignatures()`. THR-554 */
export interface DebugListSignaturesResult {
  /** The ascendant's primary Creation Sphere, or null if unresolved. */
  primarySphere: string | null;
  sphereScore: number;
  /** spherePowerMultiplier(sphereScore) — the primary-sphere effect/cost multiplier. */
  primaryMultiplier: number;
  runUnlockedActionIds: string[];
  signatures: DebugSignatureInfo[];
}

/** Result of `fireSignature()`. THR-554 */
export interface DebugFireSignatureResult {
  success: boolean;
  message?: string;
  reach?: string;
  templateId?: string;
  /** True once the signature's action id is in the run-scoped unlock set. */
  unlocked?: boolean;
  primarySphere?: string | null;
  sphereScore?: number;
  multiplier?: number;
  /** multiplier × the signature reach base — the sphere-scaled magnitude it resolves with. */
  scaledMagnitude?: number;
  /** The on-map footprint minted for engine-backed reaches (null otherwise). */
  materialized?: { kind: string; id: string; hexCol: number; hexRow: number } | null;
}

/** Narrative interrupt surfaces `dismissBeats()` may clear. THR-1019 */
export type DebugBeatInterruptSurface =
  | 'AscendantBeatModal'
  | 'AscendantBeatOfferBanner'
  | 'JourneyVignetteModal'
  | 'StoryBeatModal'
  | 'PremonitionModal';

/** One surface's outcome within a single `dismissBeats()` pass. THR-1019 */
export interface DebugBeatDismissalRecord {
  surface: DebugBeatInterruptSurface;
  /** True when the surface's handler ran without throwing. */
  dismissed: boolean;
  /** Present when the handler threw — the drain continues regardless (NFP #4). */
  error?: string;
}

/** Result of `dismissBeats()`. THR-1019 */
export interface DebugBeatDismissalResult {
  /** How many interrupt surfaces were cleared across every pass. */
  dismissed: number;
  /** Surfaces cleared, in order, with repeats across passes. */
  surfaces: DebugBeatInterruptSurface[];
  /** How many drain passes ran. */
  passes: number;
  /** True when the drain stopped at the pass bound with beats still open. */
  exhausted: boolean;
  /** Dismissable interrupt surfaces still open when the drain stopped. */
  remaining: string[];
}

export interface DebugBridge {
  openDebugPanel: () => void;
  closeDebugPanel: () => void;
  toggleDebugPanel: () => void;
  /** @internal React registers its toggle callback here */
  _registerDebugPanelToggle: (fn: (open?: boolean) => void) => void;
  /** Find an agent by id or partial name, zoom the camera to their hex, and select them. Returns true if found. */
  gotoAgent: (id: string) => boolean;
  /** @internal GameView registers its gotoAgent handler here */
  _registerGotoAgent: (fn: (id: string) => boolean) => void;
  /**
   * Open a mortal's full character sheet (`AgentProfileModal`) by id, id prefix or
   * partial name (THR-1433): selects them as `gotoAgent` does, then opens the sheet
   * the info card's "Sheet →" button opens. Returns true when the mortal was found.
   * The constructed route for a sheet proof on a mortal the player holds no thread to.
   */
  openAgentSheet: (id: string) => boolean;
  /** @internal GameView registers its openAgentSheet handler here */
  _registerOpenAgentSheet: (fn: (id: string) => boolean) => void;
  /**
   * THR-689: advance the sim n ticks synchronously through the real runTick pipeline,
   * bypassing the `document.hidden`-throttled interval loop. Auto-pauses the run loop.
   * Clamped to DEBUG_TICK_MAX (200) per call.
   */
  tick: (n?: number) => DebugTickResult;
  /** @internal GameView registers its synchronous tick batch here */
  _registerTickBridge: (fn: (n: number) => DebugTickResult) => void;
  /**
   * List action templates available to fire on agents. Omit `agentId` to list every
   * actor-targeting template; pass an agent id/name to filter by that agent's context.
   * Doubles as an existence check — returns `[]` when the agent query matches nothing.
   *
   * The selector resolves through `resolveDebugAgent` (THR-1032): exact id, id
   * prefix, case-insensitive display-name substring, or `@hero` / `@avatar` for
   * the ascendant's avatar.
   */
  listActions: (agentId?: string) => DebugActionInfo[];
  /**
   * Fire an action template on a target agent immediately, bypassing UI animations.
   * `agentId` accepts the same selectors as {@link listActions}; `templateId`
   * accepts an exact id, an id substring, or a template-name substring.
   *
   * **The named agent is the *target*, not the actor.** The cast runs on the
   * player-cast path with the **ascendant as actor**, so a template op carrying
   * `nodeId: '$actor'` (e.g. `grant_companion`) lands on the ascendant and not
   * on the agent you named — the trace reads `bearerId asc.<identity>`. To put
   * an effect on the agent itself the template must target `$target` (THR-1412).
   *
   * A `hex_COL_ROW` first argument casts on that hex instead (THR-2168) — hex and
   * location cards, whose target has no graph node.
   */
  fireAction: (agentId: string, templateId: string) => DebugFireResult;
  /** List canonical Starter 12 action IDs. */
  listStarterActions: () => Promise<string[]>;
  /** List actions currently hidden by the starter/unlock gate. */
  listLockedActions: () => Promise<DebugLockedActionInfo[]>;
  /** Grant a non-starter action into unlockedActionIds for the current session. */
  grantAction: (actionId: string) => Promise<DebugGrantActionResult>;
  /** @internal GameView registers action bridge callbacks here */
  _registerActionBridge: (callbacks: {
    listActions: (agentId?: string) => DebugActionInfo[];
    fireAction: (agentId: string, templateId: string) => DebugFireResult;
    grantAction?: (actionId: string) => DebugGrantActionResult;
  }) => void;
  /** List pending aftermath reactions for the agent query (id, id prefix, or partial name). */
  listAftermathReactions: (agentId: string) => DebugAftermathListResult;
  /** Apply a pending aftermath reaction for the agent query. Omitting reactionId picks the first authored reaction. */
  pickAftermathReaction: (agentId: string, reactionId?: string) => DebugAftermathPickResult;
  /** @internal GameView registers aftermath bridge callbacks here */
  _registerAftermathBridge: (callbacks: {
    listAftermathReactions: (agentId: string) => DebugAftermathListResult;
    pickAftermathReaction: (agentId: string, reactionId?: string) => DebugAftermathPickResult;
  }) => void;
  /** List queued Divine Receipts for player actions (THR-727). Reads live GameState. */
  listPlayerReceipts: () => DebugPlayerReceiptsResult;
  /** @internal GameView registers a provider for the live WorldGraph here */
  _registerGraphProvider: (fn: () => import('./engine/graph').WorldGraph | null) => void;
  /** @internal GameView registers a provider for the live GameState here */
  _registerGameStateProvider: (fn: () => import('./types/gameState').GameState | null) => void;
  /**
   * THR-1715 D1 — The First's attention cadence (omit `agentId`), or a named
   * agent's. Always `await`.
   */
  getAttentionCadence: (agentId?: string) => Promise<{
    agentId: string;
    agentName: string;
    attentionMode: 'pause' | 'auto_resolve';
    storedAttentionMode: 'pause' | 'auto_resolve' | null;
    lastStoryChapterEndTick: number | null;
    breathRemaining: number;
    breathTicks: number;
    routineActive: number;
    storyActive: number;
    /** THR-1218 — tick her latest story chapter started (drought anchor), or null. */
    lastStoryChapterStartTick: number | null;
    /** THR-1218 — ticks since her latest story chapter started; 0 if not a paused mortal. */
    storyDroughtTicks: number;
    /** THR-1218 — attempts per story (non-routine) template; empty if not a paused mortal. */
    storyTellings: Record<string, number>;
    /** THR-1218 — PAUSED_STORY_MAX_TELLINGS. */
    maxTellings: number;
    /** THR-1218 — true while the drought has relaxed the tellings cap. */
    tellingsCapRelaxed: boolean;
    /** THR-1959 — tick she last set out on the restless road; null if never. */
    lastRestlessRoadTick: number | null;
    /** THR-1959 — tick of her last restless-road check of any outcome (starts the cooldown); null if never. */
    restlessRoadCheckTick: number | null;
    tick: number;
  } | { error: string }>;
  /**
   * Inspect the encounter notification pipeline.
   * Pass an agent name/id fragment to filter, or omit to see all threaded agents.
   * Returns thread edges, active encounterProgress entries, and pending encounterNotifications.
   */
  inspectEncounterPipeline: (agentFilter?: string) => unknown;
  /** Returns rarity info for a node by id. Returns tier 1 defaults if node not found. */
  getRarityInfo: (nodeId: string) => Promise<DebugRarityInfo>;
  /** Forces a node to graduate to the specified rarity tier. Never demotes. */
  forceGraduate: (nodeId: string, tier: number) => Promise<DebugForceGraduateResult>;
  /**
   * THR-1562: per-reach effective raw score and reach share (0–1) for an agent. The
   * share is the scale every capability requirement reads (ambition floors/milestones,
   * spell `minReach`, `reach_above:`, guild joins); the dice keep the sigmoid.
   * Accepts `@hero`, an agent id, id prefix, or partial name. Returns null if not found.
   */
  getReachShares: (agentIdOrName: string) => Promise<{
    agentId: string;
    name: string;
    reaches: Record<string, { raw: number; share: number }>;
  } | null>;
  /**
   * THR-1658: an agent's descent from a dead empire (worldgen's `backstoryStrata`
   * `relation: 'descent'`) and whether it holds the Raise-the-Old-Banner drive.
   * `ancestralRuinIds` are the elder ruins of its descent cultures (the
   * *walk the old stones* milestone's targets); `onAncestralLand` is true when its
   * current region was one of those empires' land. A read model, not a trace.
   * Accepts `@hero`, an agent id, id prefix, or partial name. Returns null if not
   * found. **Async — await it.**
   */
  getDescent: (nameOrId: string) => Promise<{
    actorId: string;
    descentCultureIds: string[];
    descentCultureNames: string[];
    ancestralRuinIds: string[];
    onAncestralLand: boolean;
    holdsOldBanner: boolean;
  } | null>;
  /**
   * Returns all attachments for an agent (possessions, conditions, powers, agreements).
   * Accepts an agent id, id prefix, or partial name (case-insensitive). Returns null if not found.
   */
  getAgentAttachments: (agentIdOrName: string) => Promise<AgentAttachments | null>;
  /**
   * THR-1429 — the Power kind, per mortal: what they know, what they carry, what is bound.
   *
   * `known` is unlimited (the biography) and includes everything wielded; `wielded` is
   * what they carry now, under the spell slot cap; `suppressed` is the wielded spells a
   * seal has bound, read off the **bearer's own conditions** rather than off the shared
   * spell node — two mortals knowing the same spell must not share one seal.
   *
   * Accepts `@hero`, an agent id, id prefix, or partial name. `null` if no agent matches.
   */
  getPowers: (agentIdOrName: string) => Promise<DebugPowers | null>;

  /**
   * THR-1430: every network in the world, with its leader, its members and the hexes
   * those members stand on.
   *
   * A ring has no position of its own, so `memberHexes` is how you answer "where is
   * it?" — and `RING_REACH_HEXES` is measured from every entry, which is why a ring
   * can act on somewhere its leader has never been.
   */
  getRings: () => Promise<DebugRing[]>;

  /**
   * THR-1430: every live plot, by the stage it has reached.
   *
   * Use this rather than counting checkpoints by hand: `stage` names the checkpoint
   * in the words the ladder uses, and `perilGrantedTick` is the only way to see
   * whether the god was warned before the strike.
   */
  getPlots: () => Promise<DebugPlot[]>;

  /**
   * THR-822: where an agent originated and how long it has held its current position.
   *
   * Residence is *observed* every `MILESTONE_CHECK_INTERVAL` (15) ticks from
   * `phaseAmbitionProgress`, not written by movement code — so `positionId` may lag
   * `livePositionId` by up to one interval right after a move. Both are returned so the
   * lag is visible rather than confusing.
   *
   * `dwellTicks` is total ticks at the current position. An ambition's settledness
   * trigger measures from `max(arrivedTick, assignedTick)` instead and will therefore
   * read shorter; that window is what stops such a trigger firing on its first tick.
   *
   * Accepts an agent id, id prefix, or partial name (case-insensitive). `null` if no
   * agent matches or the game is not loaded. Fields are `null` before first observation.
   */
  getAgentResidence: (agentIdOrName: string) => Promise<{
    agentId: string;
    agentName: string;
    originLocationId: string | null;
    originLocationName: string | null;
    positionId: string | null;
    positionName: string | null;
    livePositionId: string | null;
    arrivedTick: number | null;
    dwellTicks: number | null;
    awayFromOrigin: boolean;
  } | null>;

  /**
   * THR-1479: every live appointment — a placed, timed seed a mortal holds — with
   * the slack and regime the decision phase is acting on this tick. Optionally
   * one mortal's (id, id prefix, or partial name, case-insensitive).
   *
   * The seed is the appointment's one record: `seedId` names it in
   * `pendingEncounterSeeds`, `favourEdgeId` the `owes_favor` edge that is the
   * promise on the sheet, and `broken` whether the meeting was missed. `slack` is
   * `dueTick − tick − travelTicks` (null when the place cannot be resolved or
   * reached); `regime` is `far | leaning | departing | waiting | lost |
   * place_lost`. Empty when the game is not loaded or nothing matches.
   */
  getAppointments: (agentIdOrName?: string) => Promise<Array<{
    agentId: string;
    agentName: string;
    seedId: string;
    seedLabel: string;
    placeId: string;
    placeName: string;
    dueTick: number;
    windowTicks: number;
    slack: number | null;
    travelTicks: number | null;
    regime: 'far' | 'leaning' | 'departing' | 'waiting' | 'lost' | 'place_lost';
    leaveMargin: number;
    counterpartyId: string | null;
    counterpartyName: string | null;
    favourEdgeId: string | null;
    broken: boolean;
  }>>;

  /**
   * THR-1935: every prayer opened this run, in id order — the town, the status
   * (`open` / `answered` / `unanswered` / `recovered` / `unrecovered`), the window and
   * the tick it was answered. Always `await` it.
   */
  getPrayers: () => Promise<Array<{
    eventId: string;
    townId: string;
    status: 'open' | 'answered' | 'unanswered' | 'recovered' | 'unrecovered';
    openedTick: number;
    closesTick: number;
    answeredTick: number | null;
  }>>;

  /**
   * THR-1935: the god's faithful towns — faith (sanctity 0–1), whether it reads as
   * wavering, and the sphere it feeds. Always `await` it.
   */
  getFaithful: () => Promise<Array<{
    townId: string;
    sanctity: number;
    wavering: boolean;
    sphere: import('./types/index').SphereName | null;
  }>>;

  /**
   * THR-1935: review lever — opens a prayer at a town (id or partial name) for the
   * player's god, skipping the hunger gate; the cooldown still starts. Resolves false
   * when the town already has an active prayer or nothing matches. Always `await` it.
   */
  forcePrayer: (townIdOrName: string) => Promise<boolean>;

  /**
   * THR-1934 — a settlement's unrest pressure, by id, id prefix or partial name.
   * `unrest` is the number, `target` what it drifts toward (4 a day), `inputs` the six
   * terms the target sums (hunger, poverty, siege, sickness, deathSite, contentment),
   * `hungerDays` the days hungry in a row, `band` the plain reading of the number,
   * `chips` the Restless / Lawless trait edges the page shows, `leaveTo` where the
   * last leaver was sent. Null when nothing matches or the game is not loaded.
   * Always `await` it.
   */
  /**
   * THR-1923 — one settlement's economy, by id or name: population and cap, the food,
   * growth and build meters, the food and build balances, worked hexes with yields, the
   * buildings (idle days and why), seat / pull count, surplus routes in and out, target
   * tier, land shocks, and the size and livelihood lines. Null when it is no settlement.
   * Always `await` it.
   */
  getSettlementEconomy: (locationIdOrName: string) => Promise<import('./engine/settlementEconomy/describe').SettlementEconomyReadout | null>;
  /**
   * THR-1923 — the four diversity measures (sizes spread, building mixes distinct, traits
   * many and rare, no convergence) with PASS / FAIL / PENDING flags, judged from the
   * session's day-1 / 50 / 100 snapshots and a live one. Run `tick(1800)` (150 days) for
   * all four to read. Always `await` it.
   */
  getSettlementDiversity: () => Promise<(import('./engine/settlementEconomy/measures').DiversityVerdict & {
    day1?: import('./engine/settlementEconomy/measures').DiversitySnapshot;
    day50?: import('./engine/settlementEconomy/measures').DiversitySnapshot;
    day100?: import('./engine/settlementEconomy/measures').DiversitySnapshot;
    now: import('./engine/settlementEconomy/measures').DiversitySnapshot;
    historyDays: number[];
  }) | null>;
  getUnrest: (locationIdOrName: string) => Promise<{
    locationId: string;
    locationName: string;
    unrest: number;
    target: number | null;
    inputs: { hunger: number; poverty: number; siege: number; sickness: number; deathSite: number; contentment: number } | null;
    hungerDays: number;
    band: 'calm' | 'restless' | 'lawless' | 'on_the_edge' | 'rising';
    chips: { restless: boolean; lawless: boolean; onTheEdge: boolean };
    /** THR-1957: the tick the town last turned (defection or rising), or null. */
    lastTurnTick: number | null;
    restlessDays: number;
    leaveTo: string | null;
    fortunes: string | null;
  } | null>;

  /**
   * THR-1957 — how a town sees its holder and every lord near it (factions holding a
   * settlement within 8 hexes). Each view is the four parts — `protection` (the
   * crown's term over this town), `standing` (−1 a recent siege, +1 a hall or a
   * resident member), `fed` (share of the lord's towns not hungry), `solvent` — and
   * their weighted sum. A town On the edge turns when the best beats the holder by 0.4 (DEFECTION_MARGIN).
   * `holder` is null for an unheld town. Null when nothing matches. Always `await` it.
   */
  getTownView: (locationIdOrName: string) => Promise<{
    townId: string;
    townName: string;
    holder: string | null;
    holderView: { factionId: string; protection: number; standing: number; fed: number; solvent: number; view: number } | null;
    candidates: Array<{ factionId: string; protection: number; standing: number; fed: number; solvent: number; view: number }>;
  } | null>;

  /**
   * THR-790: every location trait on every place-tier Location — or one place's,
   * matched by id, id prefix, or partial name (case-insensitive).
   *
   * A row per `has_trait` edge whose target is a `trait.condition.location.*`
   * definition: the four the phase mints from the world's own scalars (*Welcoming*,
   * *Lawless*, *Veil-thin*, *Haunted*; `source` reads `phaseLocationTraits`,
   * `ticksRemaining` is null because a minted trait has a cause, not a term) and the
   * six an aftermath plants (`source` names the aftermath, `ticksRemaining` counts
   * down). `sustain` is the place's four counters this tick, so "how close is this
   * town to Welcoming?" is answerable before the word appears. Reads the same edges
   * the location page and the three engine readers read. Empty when the game is not
   * loaded or nothing matches. Always `await` it.
   */
  getLocationTraits: (locationIdOrName?: string) => Promise<Array<{
    locationId: string;
    locationName: string;
    traitId: string;
    traitName: string;
    since: number | null;
    source: string | null;
    ticksRemaining: number | null;
    sustain: Record<'welcoming' | 'restless' | 'lawless' | 'onTheEdge' | 'veilThin' | 'haunted' | 'bloodSoaked', number>;
    /**
     * THR-1528: the place's bloodshed this tick — the weighted count of battle records
     * inside the Blood-soaked window — or null when the place never saw a battle.
     */
    bloodshed: number | null;
  }>>;

  /**
   * THR-1528: every `battle_fought` / `fight_fought` record, newest first — or those at
   * one place, matched by id, id prefix, or partial name (case-insensitive).
   *
   * A record is an `event` node a battle leaves on the ground it was fought over
   * (`battleResolution.recordBattleFought`): a siege at its town, a field battle at the
   * battle's own Location, both resolved to the outer tier. `participants` are the
   * commanders given a `participated_in` edge, with the outcome read from the
   * resolution (a mutual destruction is `lost` for both). THR-1574: a fight's record
   * (`fights/fightRecord`, written when a fight had at least one exchange) sits at the
   * fighter's outer-tier Location, carries `result`, and names the fighter and opponent
   * as participants (`role` `fighter` / `opponent`). Reads the same nodes the
   * Blood-soaked rule and the place MEMORY read. Empty when the game is not loaded or
   * nothing matches. Always `await` it.
   */
  getBattleRecords: (locationIdOrName?: string) => Promise<Array<{
    eventId: string;
    eventType: string;
    tick: number | null;
    locationId: string | null;
    locationName: string | null;
    battleType: string | null;
    resolutionType: string | null;
    severity: string | null;
    /** A fight record's result (THR-1574); null on a battle record. */
    result: string | null;
    summary: string;
    participants: ReadonlyArray<{ actorId: string; name: string; role: string; outcome: string }>;
  }>>;

  /**
   * THR-1521: every artifact trait on every thing — or one thing's, matched by id, id
   * prefix, or partial name (case-insensitive).
   *
   * A row per `has_trait` edge whose target is a `trait.artifact.*` definition:
   * *Storied* (stamped at level 1 by `mintMasterwork`; `encountersPresent` is the count
   * the level climbs on, `ARTIFACT_STORIED_ENCOUNTERS_PER_LEVEL` per word) and *Cursed*
   * (written beside THR-661's `properties.cursed` flag by `curse_artifact`; removed by
   * `nullify_artifact`). `levelWord` is what the sheet shows — never a numeral. A
   * holding face is never listed: it cannot bear one. Reads the same edges the artifact
   * sheet reads. Empty when the game is not loaded or nothing matches. Always `await` it.
   */
  getArtifactTraits: (artifactIdOrName?: string) => Promise<Array<{
    artifactId: string;
    artifactName: string;
    traitId: string;
    name: string;
    level: number;
    levelWord: string | null;
    polarity: 'positive' | 'negative' | 'neutral';
    since: number | null;
    source: string | null;
    description: string | null;
    encountersPresent: number;
  }>>;

  /**
   * THR-1521: stamp an artifact trait on a thing, for a review capture — `storied`
   * (default) or `cursed`, bare or `#`-prefixed or the full `trait.artifact.*` id.
   *
   * `target` is an artifact id or exact name, or an agent query (`@hero`, an id, a
   * name) whose first trait-bearing possession is stamped. Refuses a holding face and a
   * non-artifact the way the engine writer does (`ok: false` with the writer's reason);
   * seeds the definition on demand; bumps the world version, so an open sheet shows the
   * trait on its next render (a stamp alone schedules none — follow it with `tick(1)`).
   * Dev lever only — production traits come from `mintMasterwork` and `curse_artifact`.
   * Always `await` it.
   */
  stampArtifactTrait: (target: string, traitRef?: string) => Promise<
    | { ok: true; edgeId: string; alreadyHeld: boolean; artifactId: string; artifactName: string; traitId: string }
    | { ok: false; reason: string; artifactId?: string; artifactName?: string; traitId?: string }
  >;

  /**
   * THR-1570: every generated item in the world (`properties.origin === 'generated'`) —
   * masterworks made with an idea, found things handed out as rewards (THR-1626,
   * `origin: 'found'`, id `gen_found_…`), and debug mints. `coreId` / `signatureId` name the
   * authored idea it grew around; `band` is 2 Storied / 3 Mythic / 4 Legendary;
   * `rerolls` is 0 in a healthy world. Empty when the game is not loaded. Always `await` it.
   */
  getGeneratedItems: () => Promise<Array<{
    id: string; name: string; coreId: string; signatureId: string; band: 2 | 3 | 4;
    origin: 'masterwork' | 'found'; makerId: string | null; tick: number | null; rerolls: number;
  }>>;

  /**
   * THR-1626: force the reward draw's generated-item share roll to pass (`true`) or give
   * it back to the coin (`false`). While on, every eligible Storied or Mythic reward pick
   * (an authored `artifact` of tier 2 or 3, not a service, on a prize draw) is offered to
   * the generator — but the two-core floor and the recipe's tags still apply, so a pick
   * can keep its authored item (`reward.generated` traces say why). A substituted reward
   * shows in {@link getGeneratedItems} with `origin: 'found'` and an id starting
   * `gen_found_`. Returns the new state. Module state — survives until reload. Always `await` it.
   */
  forceGeneratedRewards: (on: boolean) => Promise<boolean>;

  /**
   * THR-1570: preview a generated item without minting — the review batch's `index`-th
   * item for `seed` (default 42), from the review world. Returns the item, its plain
   * words (`does`, `catches`) and the validator's `problems` (empty on a pass).
   */
  previewGeneratedItem: (opts?: { seed?: number; band?: 2 | 3 | 4; origin?: 'masterwork' | 'found'; index?: number }) => Promise<{
    item: unknown; does: readonly string[]; catches: readonly string[]; problems: readonly string[]; seedKey: string; rerolls: number;
  }>;

  /**
   * THR-1570: mint a generated item onto a mortal (`holder` default `@hero`, `band`
   * default 3, `origin` default `masterwork`) and return its id — the browser-verify
   * lever for the artifact sheet's *Made by* / *What it does* / *The catch*. A masterwork
   * is made by its holder, dressed by their faction, place and culture; a found thing is
   * dressed by this world's past — its retained dead, its battles, its monster hosts
   * (THR-1637) — and from the review world only while the world has no past yet. Bumps
   * the world version. Dev lever only — production
   * items come from `mintMasterwork`. Always `await` it.
   */
  mintGeneratedItem: (opts?: { holder?: string; band?: 2 | 3 | 4; origin?: 'masterwork' | 'found'; seed?: number }) => Promise<
    | { ok: true; id: string; name: string; coreId: string; signatureId: string; band: 2 | 3 | 4; holderId: string }
    | { ok: false; reason: string; problems?: string[] }
  >;

  /**
   * THR-1142: read an agent's live travel intent — where an `agent_relocation`
   * aftermath effect sent them, and how far along they are.
   *
   * An intent is a *lean*, not a route: it adds a distance-decayed weight to the
   * agent's encounter-movement scoring (`RELOCATION_INTENT_SCORE_WEIGHT`), so a
   * mortal with a better reason to stay may never arrive — and `ticksRemaining`
   * going negative is that story ending, not a bug. The intent is cleared on the
   * agent's next decision tick after arrival or expiry.
   *
   * Accepts an agent id, id prefix, or partial name (case-insensitive). `null` when
   * no agent matches, the game is not loaded, or the agent carries no intent.
   */
  getRelocationIntent: (agentIdOrName: string) => Promise<{
    agentId: string;
    agentName: string;
    destinationNodeId: string | null;
    destinationName: string | null;
    destinationHex: { col: number; row: number };
    /** Live hex distance still to cover; 0 means the arrival sweep fires next decision phase. */
    hexesRemaining: number | null;
    setAtTick: number;
    expiresAtTick: number;
    /** Negative once lapsed but not yet swept. */
    ticksRemaining: number | null;
    /** THR-1934: `unrest` when a Restless town's leaver leans away. */
    source: 'aftermath' | 'unrest';
    templateId: string | null;
    stampResidenceOnArrival: boolean;
  } | null>;

  /**
   * THR-2285: every event-born (minted) want, open or ended, with whether its holder
   * carries it as a mood and whether the holder makes their own choices now. Scoped by
   * the same selector rules as `getGrievances`. Async — `await` it.
   */
  getEventBornWants: (agentIdOrName?: string) => Promise<Array<{
    agentId: string;
    agentName: string;
    templateId: string;
    status: string | null;
    /** THR-2285: the holder carries it as a mood — shown, never told in the chronicle. */
    mood: boolean;
    /** Whether the holder makes their own choices now (`isAutonomousDecisionActor`). */
    holderDecides: boolean;
    heat: number | null;
    /** The tick a mood was kindled into a want, or `null`. */
    kindledTick: number | null;
    endedBy: string | null;
  }>>;

  /**
   * THR-1298: the reactive loop's readout — active vendettas and the standing grudges
   * cooled ones left behind.
   *
   * `grievances` reads `pursues` edges carrying `grievance: true`; `grudges` reads
   * agent→agent `hostile_to` edges. Both are edge state, not node state: two agents
   * avenging two different harms pursue the *same* ambition node, so only the edge knows
   * whose harm it was.
   *
   * **Scope.** Called with no argument, sweeps every actor. Called with a selector (id,
   * id prefix, partial name, or `@hero`), scopes to that one agent — and a selector that
   * matches nobody returns empty rather than widening back to the world, so a typo reads
   * as "no match" and never as "the world has no grievances".
   *
   * `grudges` reads **outgoing edges only**. `writeGrudge` writes both directions, so a
   * world sweep would otherwise report every pair twice; a one-sided edge written by
   * another producer still appears on the side that holds it.
   *
   * `heat` is the engine's raw number and `heatWord` is the same value as the player
   * reads it on the sheet — assert against `heatWord` when checking what a surface
   * shows, and against `heat` when checking the decay curve.
   */
  getGrievances: (agentIdOrName?: string) => Promise<{
    grievances: Array<{
      agentId: string;
      agentName: string;
      /** The shared ambition node — not unique per grievance. */
      ambitionId: string;
      status: string | null;
      /** `null` when the harm resolved no culprit (fail-soft path), not an error. */
      culpritAgentId: string | null;
      culpritName: string | null;
      heat: number | null;
      heatWord: 'burning' | 'hot' | 'cooling';
      harmMagnitude: number | null;
      chainDepth: number | null;
      mintedByEventId: string | null;
      mintedByLabel: string | null;
      /** The named ending that closed it (THR-2283), or `null` while open. */
      endedBy: string | null;
      /** The deed's outcome node when a deed closed it (THR-2283). */
      endedByEventId: string | null;
      /**
       * THR-2291 — the want's aim, when this edge is the holder's one live aim (the
       * hottest); `null` otherwise. `grip` is the heat the aim pulls with; `posture`
       * is the sheet's phrase (`far` · `travelling` · `near`); `journey` is the set-out
       * memo while it names this edge.
       */
      aim: {
        personId: string | null;
        personName: string | null;
        sense: 'toward' | 'away' | 'stay';
        grip: number;
        posture: 'far' | 'travelling' | 'near';
        journey: { edgeId: string; destinationId: string; personId?: string; startedTick: number; arrivedTick?: number } | null;
      } | null;
      /** THR-2285: the holder carries this vendetta as a mood (they do not decide). */
      mood: boolean;
    }>;
    grudges: Array<{
      agentId: string;
      agentName: string;
      targetId: string;
      targetName: string;
      /** Raw provenance value, read across the `cause`/`reason`/`basis` key divergence. */
      provenance: string | null;
      causeClause: string;
      since: number | null;
      sourceEventId: string | null;
    }>;
  }>;

  /**
   * THR-1904: the icon registry at a glance. `carved` counts game-icons.net entries, `own`
   * counts our drawings (`fallback` plus the temporary open-place entries); `fallbacksDrawn`
   * lists class keys that drew the fallback mark since load (expected empty); `credits` is
   * `ICON_CREDITS`, as the start page's Credits renders it.
   */
  getIconReport: () => Promise<{
    registry: number;
    carved: number;
    own: number;
    fallbacksDrawn: { classId: string; key: string }[];
    credits: string[];
  }>;

  /**
   * THR-479: list the ascendant's Aspects (apex milestone beyond the five tiers),
   * including living Aspects and mythic echoes. Empty array if none / not loaded.
   */
  getAspects: () => Array<{
    ascendantId: string;
    mortalId: string;
    mortalName: string;
    attainedTick: number | null;
    sourceTier: number | null;
    mythicEcho: boolean;
    echoedTick: number | null;
  }>;

  /**
   * THR-479 (dev/QA only): grant the Aspect apex to a threaded mortal by id,
   * id prefix, or partial name. Returns the grant result, or null if not found.
   */
  grantAspectDebug: (mortalIdOrName: string) => Promise<{
    granted: boolean;
    reason: string;
    ascendantId?: string;
    mortalId: string;
    edgeId?: string;
  } | null>;

  /**
   * THR-1636: every trade lane (`trades_with` edge) with its traffic class this
   * tick — `carrying` (both towns stand; never decays), `suspended` (blockaded;
   * never dissolves), `idle` (an end razed or gone, roads cursed; decays) — plus
   * volume, `lastTraded`, threatened and blockader. Sorted by edge id. With the
   * kill switch off every lane reads `carrying`.
   */
  getTradeLanes: () => Promise<Array<{
    edgeId: string;
    source: string;
    target: string;
    /** Endpoint hexes (null when an end carries no hex coords) — for hovering the tooltip. */
    sourceHex: { col: number; row: number } | null;
    targetHex: { col: number; row: number } | null;
    traffic: 'carrying' | 'suspended' | 'idle';
    volume: number;
    lastTraded: number;
    threatened: boolean;
    blockadedBy: string | null;
    /** THR-2046 — the faction or mortal tolling the lane, or null. */
    controlledBy: string | null;
    /** THR-2046 — the tick the lane's threat was marked (back-dated for an encounter's), or null. */
    threatenedSinceTick: number | null;
  }>>;

  /**
   * THR-2046: the `trades_with` lane an action carries from its seed
   * (`UnifiedAction.laneEdgeId`), or null — an organic draw, or no such action.
   */
  getActionLane: (actionId: string) => string | null;

  /**
   * THR-401: inspect a location's THR-401 properties (health, presence,
   * countdown flags). Accepts id, id prefix, or partial name. Returns null
   * if not found.
   */
  inspectLocation: (idOrName: string) => null | {
    id: string;
    name: string;
    subtype: string | null;
    prosperity: number | null;
    unrest: number | null;
    populationHealth: number | null;
    divinePresence: number | null;
    magicalSaturation: number | null;
    routesCursedUntilTick: number | null;
    wellsSickenedUntilTick: number | null;
    migrationPullUntilTick: number | null;
    placeSpiritAwakenedAtTick: number | null;
    routesCursedActive: boolean;
    wellsSickenedActive: boolean;
    currentTick: number;
  };

  /**
   * THR-401: force a location countdown property to expire immediately.
   * Returns true if the property was present and was cleared.
   */
  forceLocationCountdownExpire: (
    idOrName: string,
    property: 'routesCursedUntilTick' | 'wellsSickenedUntilTick' | 'migrationPullUntilTick',
  ) => boolean;
  /** Returns the last n reward events (draws and empty-pool misses). Default: all retained (up to 200). */
  getRecentRewards: (n?: number) => Promise<readonly RewardHistoryEntry[]>;
  /** Resolve encounter foreshadowing prose for an agent's latest ranked encounter candidate. */
  getForeshadowing: (agentQuery: string, templateQuery?: string) => Promise<DebugForeshadowingResult | null>;
  /** THR-631: raw Motive Receipt from an agent's most recent encounter selection (ranked decision-causality contributions). Accepts `@hero`, id, id prefix, or partial name. Null if no match or no selection yet.
   *  THR-1032: became async when it moved onto the shared agent resolver — `await` it. */
  getMotiveReceipt: (agentQuery: string) => Promise<import('./types/foreshadowing').MotiveReceipt | null>;
  /** Returns the current encounter novelty record (surface-keyed since THR-475). Keys are surfaceKeys; values are last-selected tick. Null if no game state. */
  getEncounterNoveltyRecord: () => Record<string, number> | null;
  /**
   * Every content-object kind with its authored catalog size (THR-1485) — the browser
   * twin of the CLI's `content` command, and the answer to "what may an author write,
   * and how much of it is there?".
   *
   * **Reads the catalogs, never the world**, so the counts are identical on every seed
   * and at every tick — do not treat a stable number as a stale read. `entries` is what
   * this kind's own id prefixes claim across its own catalogs, de-duplicated; a kind
   * reading 0 is a registry row pointing at nothing, which the contract test and
   * `npm run generate-content-objects` both fail on. `gate` is null for the ten kinds
   * with no machine gate yet. Always `await` it.
   */
  getContentObjects: () => Promise<ReadonlyArray<{
    id: string;
    gameWord: string;
    entries: number;
    catalogs: string[];
    idPrefixes: string[];
    instantiatesAs: string | null;
    gate: string | null;
    owningSystem: string;
    status: 'live' | 'dormant' | 'legacy';
  }>>;
  /**
   * Run a content query against the **live session's** catalogs (THR-1487) — the one-line
   * answer to "would this filter match anything?".
   *
   * **Reads the world, not the library.** Deliberately the opposite of
   * `getContentObjects`: that counts what an author may write and is identical on every
   * seed; this counts what a draw could reach *right now*, so a prize minted three ticks
   * ago is a candidate and a template the world never seeded is not. That is the question
   * you have when a `content.query_empty` trace has just fired.
   *
   * Tags carry their `#` — `'weapon'` matches nothing, `'#weapon'` does (THR-1146), and
   * every tag in `tags` must be present (ALL-of). `classes` narrows within a kind:
   * `{ kind: 'power_template', classes: ['bestowed'] }` is a god's gift and not a learned
   * spell. `truncated` says the set is larger than a *draw* would see — resolution itself
   * is uncapped.
   *
   * **The bearer's side (THR-1520).** Pass a `bearer` — id, id prefix, partial name or
   * `@hero` — and the lever answers *what could this mortal be dealt*: when the query
   * names no `exclude` list of its own, what the bearer already holds (`possesses` /
   * `has_trait`, template ids recovered from the instance form) becomes the list, exactly
   * as `assembleRewardPool` builds it; `excludedIds` names what that removed, and
   * `bearerAdmitted` is the `requiresBearerTrait` verdict (always `true` when the query
   * carries no term; `false` for a term with no bearer to judge). `bearerFound` is `null`
   * when no bearer was asked for and `false` when the ref matched nobody — in which case
   * the query ran bearer-less rather than erroring.
   *
   * Returns `null` when there is no game state. Always `await` it.
   *
   * @example
   *   await window.__DEBUG.queryContent({ kind: 'item_template', tags: ['#weapon', '#entropy'] })
   *   await window.__DEBUG.queryContent({ kind: 'condition_template', classes: ['condition'] }, '@hero')
   */
  queryContent: (query: {
    kind: string | readonly string[];
    classes?: readonly string[];
    tags?: readonly string[];
    anyTags?: readonly string[];
    tier?: number | { min?: number; max?: number };
    exclude?: readonly string[];
    requiresBearerTrait?: { traitId: string; minLevel?: number };
  }, bearer?: string) => Promise<{
    query: unknown;
    candidateCount: number;
    truncated: boolean;
    hits: ReadonlyArray<{ kind: string; id: string; tier: number | null }>;
    /** Candidates the `exclude` list removed — what the bearer would have been dealt again. */
    excludedIds: readonly string[];
    bearerId: string | null;
    bearerFound: boolean | null;
    heldTemplateIds: readonly string[];
    bearerAdmitted: boolean;
  } | null>;
  /** Snapshot of the trace ring buffer. Empty unless tracing was enabled first. */
  getTraces: () => Promise<ReadonlyArray<TraceEntry>>;
  /**
   * What holdings paid (THR-1428 R3) — the `wealth_delta` traces whose reason is one
   * of `route_control` | `sublocation_income` | `location_tithe`, optionally narrowed
   * to one holder (`@hero`, id, id prefix or partial name).
   *
   * Payments fire only on a `HOLDING_INCOME_INTERVAL_TICKS` boundary, so an empty
   * result on tick 5 means "not a payday", not "nothing is held" — run past the next
   * boundary before reading it. Requires `enableTracing()` first, like every trace
   * reader here (an un-enabled buffer returns `[]`, not an error).
   */
  getHoldingIncome: (actorQuery?: string) => Promise<ReadonlyArray<TraceEntry>>;
  /**
   * The forecast window's verdicts (THR-1582, forecast window S4): the
   * `engagement_decision` traces — one per agent decision that reached the board —
   * each naming the mortal's window (after courage and setback shifts) and every
   * board candidate's forecast `F`, proficiency, demanded difficulty, fit and zone
   * (`refused` · `below` · `in` · `above`), plus the chosen id and a `reason`
   * (`in_window` · `best_available` · `idle`).
   *
   * `agentQuery` narrows to one agent (`@hero`, id, id prefix or partial name); an
   * unresolvable query returns `[]`. Newest last, at most `limit` (default 20).
   * **Returns `[]` when tracing is disabled** — call `enableTracing()` and advance
   * ticks first, like `getTraces`.
   */
  getEngagementVerdicts: (agentQuery?: string, limit?: number) => Promise<ReadonlyArray<TraceEntry>>;
  /**
   * The guild-join funnel (THR-1640) — how spotlight mortals get from a guild hall to
   * a membership. `reached` counts `engagement_decision` traces whose top entries
   * held a `.join`, `chosen` those where the join won; `resolvedByOutcome` and
   * `notJoinedByReason` read `guild_join_resolved` (reasons: `band_not_landed` ·
   * `already_member` · `no_faction_node` · `unresolved_meta`); `joined` counts joins
   * that wrote a `member_of` edge. Those four count the trace ring's window only.
   * `coverage` is exact: distinct non-Realm, non-monster guilds in which a spotlight
   * mortal holds a membership now, with `coverageMet` against `coverageMin`
   * (`GUILD_SPOTLIGHT_COVERAGE_MIN`). Returns `null` with no game state; the trace
   * counts are 0 until `enableTracing()` has run across some ticks.
   */
  getGuildJoinFunnel: () => Promise<import('./engine/guildJoinFunnel').GuildJoinFunnel | null>;
  /**
   * Every reader that ran at an undertaking cell completion (THR-1428) — writes *and*
   * refusals: a survey of somewhere already known traces `refused: 'already_known'`,
   * which is a different fact from a reader that never fired. Optionally narrowed to
   * one actor. Requires `enableTracing()` first.
   */
  getUndertakingReaders: (actorQuery?: string) => Promise<ReadonlyArray<TraceEntry>>;
  /** Start recording traces into the ring buffer. `openDebugPanel()` enables this implicitly. */
  enableTracing: () => Promise<void>;
  disableTracing: () => Promise<void>;
  isTracingEnabled: () => Promise<boolean>;
  /** Drop every buffered trace. Use before a measured run so the buffer holds only that run. */
  clearTraces: () => Promise<void>;
  /** Enable the tick-loop profiling/timing stream (THR-580). Independent of tracing. */
  enableProfiling: () => Promise<void>;
  /** Disable the profiling/timing stream (THR-580). */
  disableProfiling: () => Promise<void>;
  /** Per-phase avg/max/p95 timing aggregate over the last `windowTicks` (default 30) of profiling (THR-580). */
  getPhaseTimings: (windowTicks?: number) => Promise<import('./engine/traceBuffer').PhaseTimingAggregate[]>;
  /** Captured tick-loop exceptions (NFP #4 swallows them at runtime; they surface here). */
  getCrashLog: () => Promise<unknown>;
  clearCrashLog: () => Promise<void>;
  /** Aggregate session-health readout — the first stop when the sim "looks wrong" but does not throw. */
  getHealthReport: () => Promise<unknown>;
  /**
   * Full diagnostic bundle (health + crash log + counters) as one JSON-serializable blob.
   *
   * THR-1134: `stateMetrics` was `null` on every export before that ticket, because
   * the bridge invoked the underlying call with no state. It now passes the
   * registered game state, so the counters block is populated whenever a game is
   * loaded.
   */
  exportDiagnostics: () => Promise<unknown>;
  /**
   * THR-1134 — build an incident snapshot object *without* downloading it.
   *
   * Returns `null` when no game state is registered. The default bundle is the
   * incident tier (run identity, health, census, the event and metrics rings,
   * attention, clocks, the active-UI record, the focus neighbourhood, traces if
   * recording was armed); `{ includeWorld: true }` adds every node, every edge and
   * every state `Map`, which is megabytes on a large map.
   *
   * Serialize with `serializeIncidentBundle` from `engine/incidentBundle` — plain
   * `JSON.stringify` on the result drops every `Map`. Check
   * `bundle.serialization.incomplete` and `bundle.failedSections` before trusting a
   * section.
   */
  buildIncidentBundle: (opts?: { includeWorld?: boolean }) => Promise<unknown>;
  /**
   * THR-1134 — incident flight-recorder occupancy:
   * `{ events, metrics, eventsWritten, metricsWritten, misses }`. Returns `null`
   * when no runtime is registered. A non-zero `misses` means an append threw and
   * was swallowed, which is itself a finding.
   */
  /**
   * THR-1155 — the Area partition the map draws:
   * `{ areas, stampedHexes, landHexes, unstamped, builtAt, structuralCacheVersion, sample }`.
   * `null` when no game state or no runtime is registered.
   *
   * `unstamped` is land hexes with no Area and must be 0 — an Area is a game object a
   * hex belongs to, so a hole there is a hole in the world. The projection is the same
   * one `GeoBorderMesh` and the geographic label tier render from.
   */
  getAreaProjection: () => Promise<unknown>;
  /**
   * THR-1155 — the political map, projected from the `controls` edges Realms hold:
   * `{ realms: [{ id, name, seatLocationId, hexCount, heldLocationIds }], claimedHexes,
   * unclaimedHexes, builtAt, structuralCacheVersion }`. `null` when no game state or no
   * runtime is registered.
   *
   * The same projection the red border, the seat markers and the realm label tier render
   * from — so this is how you assert the map without screenshotting it. `unclaimedHexes`
   * is wilderness, not a hole: unlike the Area partition's `unstamped`, a non-zero value
   * here is the design working. It counts every unclaimed tile, **water included** — the
   * sea is nobody's — so it is not a measure of land wilderness. A Realm that holds no
   * town is absent, because it has no border.
   *
   * The `heldLocationIds` name is deliberate: a Realm *holds* towns through `controls`;
   * *holdings* is the `owns` edge and belongs to a mortal's sheet (THR-1314).
   */
  getRealmProjection: () => Promise<unknown>;
  /**
   * THR-1931 — the faction purse. One faction's last pay day (income by source, the two
   * largest named sources, upkeep owed / paid, armies paid / unpaid, `brokeSinceTick`)
   * plus its `wealth` and written `meansBand` — the same record the faction sheet's
   * Purse panel reads. `null` when the id is not a faction the purse has reached
   * (monster lairs; a save before the opening purse). Before the first pay day (tick 12)
   * it carries only `wealth` and `meansBand` from the opening purse.
   */
  /**
   * THR-1937 — what a founding left on a location: the founder (`constructed_by` to an
   * actor) and the ruler the founding wrote (`controls`, `via: 'founded'`) with why it
   * was picked. `null` when the id is not a location; the fields are null for a town
   * nobody founded.
   */
  getFoundingRecord: (locationId: string) => Promise<{
    founderId: string | null;
    rulerId: string | null;
    rulerReason: 'faction_rank' | 'realm_tie' | 'id_tie' | 'founder' | null;
  } | null>;
  /**
   * THR-1937 — a lane's toll holder (`controlledBy`) and founder (its identity node's
   * `constructed_by`), by `trades_with` edge id. `null` when the edge is gone.
   */
  getLaneHolders: (edgeId: string) => Promise<{ controlledBy: string | null; founderId: string | null } | null>;
  /**
   * THR-1936 — one mortal's Means: `wealth` (0–100), its `band` word, and the last
   * reason that moved it (`birth`, `trade_success`, …). `want` is null until S2.
   * `null` when the id is not an actor.
   */
  getMortalMeans: (agentId: string) => Promise<{
    wealth: number;
    band: 'Destitute' | 'Getting by' | 'Comfortable' | 'Wealthy' | 'Magnate';
    lastReason: string | null;
    /** THR-1952 — the want this mortal would carry onto a board; null for a non-mortal or with Means off. */
    want: {
      wealth: number;
      poverty: number;
      greed: number;
      generosity: number;
      unafforded: boolean;
      want: number;
      multiplier: number;
    } | null;
    /** THR-1967 — the tick of this mortal's last paid trade run (one a day); null when never paid. */
    lastTradeRunPaidTick: number | null;
  } | null>;
  getFactionPurse: (factionId: string) => Promise<{
    tick?: number;
    income?: { townTax: number; placeYield: number; landRent: number; tolls: number; guildWork: number; guildTaxIn: number; guildTaxOut: number };
    topSources?: { kind: 'town' | 'place' | 'land' | 'lane' | 'guild'; nodeId: string }[];
    paysTo?: string | null;
    upkeepOwed?: number;
    upkeepPaid?: number;
    armiesPaid?: string[];
    armiesUnpaid?: string[];
    brokeSinceTick?: number | null;
    taxHolderOf?: string[];
    paidBy?: string[];
    wealth: number;
    meansBand: 'Destitute' | 'Getting by' | 'Comfortable' | 'Wealthy' | 'Magnate';
  } | null>;
  /**
   * THR-2042 — one faction's commissions, oldest first. `escrow` is the coin still held
   * (0 once taken or lapsed); `takenBy` is derived from the `took_up` edge.
   */
  getFactionCommissions: (factionId: string) => Promise<Array<{
    id: string;
    status: 'open' | 'taken' | 'lapsed';
    escrow: number;
    createdTick: number;
    expiryTick: number;
    takenBy?: string;
    takenTick?: number;
  }>>;
  /**
   * THR-2072 — every bounty, or one faction's, oldest first. `escrow` is the coin still
   * held (0 once collected or lapsed); `collectedBy` is derived from the `collected` edge.
   */
  getBounties: (factionId?: string) => Promise<Array<{
    id: string;
    factionId: string;
    targetId: string;
    status: 'active' | 'collected' | 'lapsed';
    escrow: number;
    createdTick: number;
    expiryTick: number;
    collectedBy?: string;
    collectedTick?: number;
  }>>;
  /** THR-1931 — every faction's last pay day, keyed by faction id (empty before tick 12). */
  getPurseLedger: () => Promise<Record<string, unknown>>;
  /**
   * THR-1932 — every live oath of fealty (`sworn_to`, vassal → liege) with its terms:
   * `kind` (persuaded | bought | coerced), `taxShare`, `loyalty` (0–1, the reputation
   * ladder; below 0.2 the oath breaks), `swornTick`, `giftPaid`, `lastLoyaltyDay`
   * (today's deltas by reason), `recentLosses`, `taxPaidToday`, `taxPaidTotal`.
   */
  getOaths: () => Promise<Array<{
    vassalId: string;
    liegeId: string;
    kind: 'persuaded' | 'bought' | 'coerced';
    taxShare: number;
    loyalty: number;
    swornTick: number;
    giftPaid: number;
    lastLoyaltyDay: { tick: number; deltas: { reason: string; amount: number }[] } | null;
    recentLosses: { tick: number; reason: string; amount: number }[];
    taxPaidToday?: number;
    taxPaidTotal?: number;
    /** THR-1974 — the liege covered at least one of the vassal's armies on the last pay day. */
    wagesCoveredLastDay?: boolean;
    /** THR-1974 — wages the liege paid this vassal's soldiers on the last pay day. */
    wagesPaidToday?: number;
    /** A coerced oath: `siege`, `conquest`, or (THR-1944) `demand` — a mortal demanded it. */
    forcedBy?: 'siege' | 'conquest' | 'demand';
    /** THR-1944 — the mortal whose encounter win brokered the oath. Absent on courted oaths. */
    brokeredBy?: string;
  }>>;
  /**
   * THR-1974 — who an army fights for and who feeds it. `commanderFactionId` is its
   * paying liege while `liegePaidTick` is fresh (one pay day), else its own faction;
   * `supplyFactionIds` is its own faction plus that liege. `null` when the id is not an army.
   */
  /**
   * THR-1974 — verification lever: set a faction's purse (clamped to the treasury cap).
   * Returns the wealth written, or null when the id is not a faction.
   */
  setFactionWealth: (factionId: string, amount: number) => Promise<number | null>;
  getArmyPaymaster: (armyId: string) => Promise<{
    ownFactionId: string | null;
    commanderFactionId: string | null;
    liegePaidTick: number | null;
    supplyFactionIds: string[];
  } | null>;
  /**
   * THR-1933 — an army's war aim. `objective.reason` says why it marches
   * (`richest` / `feeds_staple` / `breaks_monopoly` / `completes_monopoly` / `defence`); `holdReason` is set while it holds for want
   * of a target; `candidates` are the top scored towns from its last pick (never rendered).
   * `null` when the id is not an army.
   */
  getWarAims: (armyId: string) => Promise<{
    objective: { type: string; targetNodeId: string; reason?: string; reasonResourceId?: string; againstArmyId?: string; source?: string } | null;
    holdReason: string | null;
    candidates: Array<{ townId: string; value: number; bonuses: number; hexes: number; score: number; inReach: boolean }>;
  } | null>;
  /**
   * THR-1955 — every regional monopoly and every standing embargo (towns and roads are
   * derived from the holder's one record; nothing is stored on them).
   */
  getRegionalMonopolies: () => Promise<{
    monopolies: Array<{ factionId: string; resourceId: string; anchorLocationId: string; share: number; placeIds: string[]; sinceTick: number }>;
    embargoes: Array<{ holderId: string; targetFactionId: string; resourceId: string; anchorLocationId: string; untilTick: number; townIds: string[]; laneIds: string[] }>;
  }>;
  /** THR-1933 — the war-aims enemy rule for two factions, with the arm that fired (or null). */
  isEnemyFaction: (a: string, b: string) => Promise<{ enemy: boolean; arm: 'hostile_to' | 'rival' | 'war' | 'sentiment' | 'monster' | null }>;
  /**
   * THR-1932 — a faction's place in the crown. `isCrown` is derived (two or more oaths
   * sworn to it); `ruler` is whoever leads the realm. `null` when the id is not a faction.
   */
  getCrown: (factionId: string) => Promise<{ isCrown: boolean; vassals: string[]; liege: string | null; ruler: string | null } | null>;
  /**
   * THR-1932 — verification lever: write an oath through the crown's own writer (exact
   * node ids) and bump structure. `false` when the one-layer rule, the never-swear
   * lists, or a non-realm liege forbid it.
   */
  swearFealty: (vassalId: string, liegeId: string, kind?: 'persuaded' | 'bought' | 'coerced') => Promise<boolean>;
  /**
   * THR-1155 — hand a town to a Realm the way a won siege does, and report what moved:
   * `{ locationId, fromFactionId, toFactionId, structuralCacheVersion }`, or `null` when
   * either ref does not resolve (one `console.warn`, never a throw).
   *
   * Both refs match by exact node id, then id prefix, then case-insensitive name
   * substring — the bridge's usual semantics. The faction ref must resolve to an
   * `actorType: 'faction'` actor; anything else is a miss rather than a coercion.
   *
   * **This is the real conquest path**, not a graph poke: it routes through
   * `applyConquestOrVacuum` with the registered runtime, so `touchStructure`, the seat
   * re-stamp on both courts, the `realm_territory_change` trace and the *takes* chronicle
   * line all fire. Follow it with `tick(1)` and the border on screen has moved;
   * `getRealmProjection()` before and after shows which hexes changed hands, which is how
   * a moved border is asserted without a screenshot.
   *
   * `fromFactionId` is `null` when nobody held the town (the victor *claims* it rather
   * than taking it from someone).
   */
  conquerLocation: (locationRef: string, factionRef: string) => Promise<unknown>;
  getIncidentRecorderStats: () => Promise<unknown>;
  /**
   * Sweep every authored trait ref against the trait definitions in the live graph
   * (THR-786). `null` when no game state is loaded.
   *
   * A ref in `dead[]` is an authored trait hook that can never fire — it names no
   * trait id, short id, display name or tag. `perSurface` counts refs *seen* per
   * surface, so a surface reading 0 means either nothing authored there yet or a
   * broken sweep; check it before concluding a surface is clean. `highFanout` is
   * informational only: ANY-match makes a ref shared by several definitions legal.
   *
   * `phantomGrants` is the lesser severity: a `trait_grant` key with no trait
   * definition still satisfies a gate (the grant returns the bare key), but the trait
   * has no name, visibility or contributions to display.
   *
   * Verified baseline 2026-07-26 (64 static trait definitions): **62 dead gates** — 43
   * ambition `boostingTraits`/`blockingTraits`/`requiredTraits`, 15 ambition
   * `agent_has_trait`/`agent_lacks_trait` conditions, 4 `has_trait:` choice-set
   * predicates (`negotiator`, `dauntless`, `leader`, `interrogator`) — plus 21 phantom
   * grants. Authored refs are bare snake_case keys; every trait definition uses
   * `trait.<category>.<kebab>` ids, Title Case names and `#tag` tags, so the two
   * vocabularies have never intersected. Filed as a defect, not fixed by THR-786.
   */
  validateTraitRefs: () => Promise<import('./engine/traitRefValidation').TraitRefValidationReport | null>;
  /** Returns a BalanceRunSummary for the current session. Pass endTick to override the current tick. */
  getBalanceSummary: (endTick?: number) => Promise<BalanceRunSummary | null>;
  /** Returns the encounter-decision funnel summary for the current session. */
  getEncounterDecisionSummary: (endTick?: number) => Promise<BalanceRunSummary['encounterDecisions'] | null>;
  /** Returns the current versioned balance targets. */
  getBalanceTargets: () => Promise<BalanceTargets>;
  /** Evaluates the current session telemetry against balance targets. Returns summary + evaluation result. */
  getBalanceEvaluation: (endTick?: number) => Promise<{ summary: BalanceRunSummary; result: BalanceEvaluationResult } | null>;
  /** Exports raw balance telemetry as a JSON-serializable snapshot. */
  exportBalanceTelemetry: () => Promise<Record<string, unknown> | null>;
  /**
   * THR-571 U1: live outcome-ladder distribution + KPI threshold verdicts.
   * `windowTicks` (optional) restricts the histogram to actions completed within the last
   * N ticks; cumulative rows (branching fires, failure→story) stay lifetime.
   */
  getOutcomeDistribution: (windowTicks?: number) => Promise<{
    tick: number;
    seed: number;
    outcomes: import('./engine/kpi/gameplayKpi').OutcomeDistribution;
    thresholds: import('./engine/kpi/gameplayKpi').KpiThresholdEvaluation[];
  } | null>;
  /**
   * Player action progression readout (THR-613): per permanent reach, accrued reach
   * practice, live Domain Capability + tier, tier snapshot, and pending-Deepening flag.
   */
  /**
   * God-card ladder readout (THR-1811): rung, summed attunement marks, queued key gifts,
   * spendable earned essence per sphere, the spend ledger, cards taken per tier, and the
   * pending offering (card ids, prices, price words, expiry).
   */
  getGodProgression: () => Promise<import('./engine/godProgression').GodProgressionReadout | { error: string }>;
  /** Draw an offering now, replacing any pending beat (THR-1811). Fails when no rung is open or nothing can be offered. */
  forceOffering: () => DebugFireBeatResult;
  getAscendantProgression: () => Promise<
    | {
        reaches: import('./engine/phaseAscendantProgression').AscendantReachProgress[];
        pendingBeatId: string | null;
      }
    | { error: string }
  >;
  /**
   * Divine-economy source portfolio (THR-611) with its mortal-economy coupling
   * (THR-618, the essence bridge). Lists every source the ascendant `controls` —
   * kind, derived tier, sphere typing, private sanctity, contested/desecrated
   * state — plus, per source, the `sustenance` the land under it provides: the
   * host location's goods that share the source's sphere, the weighted
   * `affinityScore` in [-1, 1] those goods' stock tiers produce, and the signed
   * sanctity `drift` the next tick will apply.
   *
   * `sustenance.reason` is non-null exactly when `drift` is 0 for a structural
   * reason: `untyped` (no sphereAffinity — still on the legacy alignment-distributed
   * income path), `no-host` (host resolves to no location carrying resources),
   * `no-matching-goods` (the land grows nothing of that sphere), or `ceiling`
   * (sanctity already at `ECON_SANCTITY_NURTURE_CEILING` — the land cannot flower a
   * source, only the god's hand can). A zero drift with a null reason just means a
   * neutral larder.
   *
   * Read-only; does not mutate sanctity. Returns `{ error }` with no live session.
   */
  /**
   * The Repertoire (THR-1180) — every nudge card this god holds, why it is held,
   * and how far along each sphere's attunement stands.
   *
   * `entries` lists held cards only: a locked card is absent, never listed with
   * `access: 'locked'`. What a card is *waiting on* is read off `attunement`,
   * which reports each sphere's lifetime earned total against
   * `SPHERE_ATTUNEMENT_THRESHOLDS` — so a member that has not arrived reads as
   * "12 earned, next mark 20" rather than as silence.
   *
   * `entries` is empty (not an error) for a legacy archetype run with no
   * `ascendantIdentity`: no sphere identity, no repertoire to build. `attunement`
   * is still populated there, because the counter runs regardless of identity.
   *
   * `lastDeal` (THR-1247) reports the most recent dealt hand — every candidate
   * the dealer weighed, its score broken into the three terms, why each one was
   * or was not taken, and the ids finally minted. It is `null` until something
   * has been dealt this session, and it is **diagnostic only**: no gameplay path
   * reads it, and dealing deliberately emits no trace (it is pure and replayable,
   * and hand assembly runs on the render path where a trace would double-fire),
   * so this readout is the inspectability surface for "why did I get this hand".
   *
   * `dealable.profiled` is how many library members carry a play profile at all
   * — the gauge that separates "the dealer had nothing to offer" from "the
   * dealer chose nothing". It climbs toward the library size as THR-1248's
   * corpus lands.
   *
   * Returns `{ error }` with no live session. **Async — `await` it** (the usual
   * forgotten-await trap reads as an empty object, impediment #405).
   */
  getRepertoire: () => Promise<
    | {
        entries: Array<{
          cardId: string;
          title: string;
          typeId: string;
          sphere: import('./types').SphereName | null;
          access: 'full' | 'discounted';
          source:
            | 'core'
            | 'signature'
            | 'hunger'
            | 'milestone'
            | 'god_trait'
            | 'sphere_attunement'
            | 'discovery'
            | 'echo';
          unlockKind: 'starting' | 'milestone' | 'god_trait' | 'sphere_attunement';
        }>;
        essenceEarnedBySphere: Partial<Record<import('./types').SphereName, number>>;
        attunement: Array<{
          sphere: import('./types').SphereName;
          earned: number;
          /** Marks already reached, ascending. */
          marksReached: readonly number[];
          /** The next mark, or `null` when every mark is reached. */
          nextMark: number | null;
        }>;
        /** THR-1247 — the most recent deal, or `null` if nothing has been dealt. */
        lastDeal: {
          templateId: string;
          /** Every member weighed, best score first. */
          candidates: ReadonlyArray<{
            cardId: string;
            title: string;
            score: number;
            sphereTerm: number;
            tagTerm: number;
            /** THR-2212 — the stakes lean: the step's difficulty band favouring this core card. 0 when it does not. */
            stakesTerm: number;
            provenanceTerm: number;
            /** Absent ⇒ this one was dealt. Present ⇒ why it was not. */
            eliminated?:
              | 'no_profile'
              | 'no_band_fragments'
              | 'type_already_authored'
              | 'type_excluded'
              | 'other_moment'
              | 'job_taken'
              | 'hand_full'
              | 'delta_budget'
              | 'not_selected';
          }>;
          /** Minted ids, in hand order. */
          dealt: readonly string[];
          /** Cards asked for, after clamping to the room the hand had. */
          requested: number;
          /** Cards the encounter authored on that step. */
          authored: number;
        } | null;
        /** THR-1247 — how much of the library the dealer can currently draw on. */
        dealable: { profiled: number };
      }
    | { error: string }
  >;

  /**
   * THR-1206 — `a`'s reputation with `b`, and which of the four stores answered.
   *
   * The single read behind every standing surface. `a` takes the bridge's usual fuzzy
   * agent query (`@hero`, an id, a partial name); `b` must be a **node id**, since the
   * counterparty may be a place or a faction and no agent resolver would find it.
   *
   * `source` is the diagnostic: `membership` → `member_of.reputation`; `edge` →
   * a `reputation_with` edge; `bond` → `relates_to.trust` remapped to [0,1];
   * `default` → nothing has happened between them. A `default` where you expected a
   * write means the effect did not land — the `reputation_with_changed` /
   * `encounter_aftermath_effect` traces carry the refusal reason.
   *
   * `band` is the player-facing word, from the one vocabulary every reputation
   * surface shares (`REPUTATION_WORDS`). `allStandings` lists every edge-leg standing
   * the actor holds (up to 20, strongest first), so a write that landed on the wrong
   * counterparty is visible rather than merely absent.
   *
   * **Async — `await` it.** An unawaited call logs a Promise, not the reading.
   */
  getReputationWith: (a: string, b: string) => Promise<
    | {
        score: number;
        band: string;
        source: 'membership' | 'edge' | 'bond' | 'default';
        actorId: string;
        actorName: string;
        targetId: string;
        targetName: string;
        allStandings: Array<{
          targetId: string;
          targetName: string;
          score: number;
          band: string;
        }>;
      }
    | { error: string }
  >;

  /**
   * THR-1713 — recent essence movement per sphere, filed by cause (two rolling
   * windows each). `{}` until a pool first moves. Positive = fed, negative = drawn.
   */
  getEssenceMovement: () => Promise<
    import('./types/influence').EssenceMovementBySphere | { error: string }
  >;

  /**
   * THR-1985 — how fast each essence pool refills, as a band: the sphere's net
   * income as a share of the god's total gross income (`fast` ≥ 0.2, `steady`
   * ≥ 0.08, `slow` > 0, else `drains`). `upkeepSphere` is the deepest sphere,
   * which pays thread and source upkeep and carries "pays your upkeep".
   * THR-2061 — each sphere also carries `direction`, the way its row's arrow
   * points: `ebbing` when it drains, `rising` below the cap, else `steady`.
   */
  /**
   * THR-2208 — the Mandate's deed credits: the trend word's key (read off the ledger's
   * last three days, THR-2236), `recentLedgerDelta`, the god ledger, the last deeds (records and the
   * lines the player reads), and the Mandate-sphere spend open chapters carry so far.
   */
  getMandateDeeds: () => Promise<
    | {
        trend: 'rising' | 'steady' | 'ebbing' | null;
        recentLedgerDelta: number;
        godLedger: { primary: number; secondary: number };
        recentDeeds: import('./types/mandate').MandateDeedRecord[];
        recentDeedLines: string[];
        pendingSpend: Array<{ actionId: string; actorId: string; spend: Partial<Record<import('./types').SphereName, number>> }>;
      }
    | { error: string }
  >;

  /**
   * THR-2251 — the race: `shown` (what the surfaces read — the debug override when
   * `forceRace` set one), `settled` (the phase's shown state), `computed` (this tick's
   * projection before the hold), both projected end ticks, the daily samples, the
   * pending state under the hold, and the lever for the shown state.
   */
  getRace: () => Promise<DebugRaceReading | { error: string }>;

  /**
   * THR-2256 — where the Doom fed: the Doom panel's view model (`selectDoomFeedings`, rows
   * newest first, at most DOOM_FEED_LIST_MAX), the Doom bar's hover line, and the raw
   * `GameState.doomFeedings` record.
   */
  getDoomFeedings: () => Promise<
    | (import('./engine/views/doomFeedings').DoomFeedingsView & {
      hoverLine: string | null;
      raw: Record<string, import('./types/gameState').DoomFeeding>;
    })
    | { error: string }
  >;

  getEssenceRefill: () => Promise<
    | (Omit<import('./engine/views/essenceRefill').EssenceRefillReading, 'spheres'> & {
        spheres: Partial<Record<
          import('./types').SphereName,
          import('./engine/views/essenceRefill').EssenceRefillSphere & {
            direction: import('./engine/views/essenceRefill').EssenceDirection;
            /** THR-2148 — the pool's limit (`computeMaxEssence`), where the row's bar ends. */
            cap: number;
          }
        >>;
        upkeepSphere: import('./types').SphereName | null;
        /** THR-2148 — who pays the upkeep: maintained threads and charged sources (counts). */
        upkeepPayers: { threads: number; sources: number };
      })
    | { error: string }
  >;

  /**
   * THR-1768 — sphere bags per node kind (`ascendant`, `individual`, `culture`,
   * `faction`, `place`, `sublocation`, `other`): total, seeded, unseeded, nodes with a
   * non-integer score, and the seed route each seeded node takes.
   */
  getSphereSeedCensus: () => Promise<
    | import('./engine/sphereAffinity').SphereSeedCensus
    | { error: string }
  >;
  getEssenceSources: () => Promise<
    | {
        sources: Array<{
          hostId: string;
          hostName: string;
          kind: import('./types/essenceSource').SourceKind;
          tier: import('./types/essenceSource').SourceTier;
          sphereAffinity: import('./types').SphereName | null;
          sanctity: number;
          contestedBy: string | null;
          desecrated: boolean;
          /** THR-1747: whether the god paid this source's upkeep last tick. */
          upkeepCurrent: boolean;
          sustenance: {
            drift: number;
            affinityScore: number;
            polarity: import('./data/essence-sources').SustenancePolarity;
            economicHostId: string | null;
            matchedResourceIds: string[];
            reason: import('./engine/essenceEconomyBridge').SustenanceBlockReason | null;
          };
        }>;
        sourceIncome: Partial<Record<import('./types').SphereName, number>>;
      }
    | { error: string }
  >;
  /** Entity Visual resolver readout (THR-637): tier/source/gradient/kind for a node id or name. Read-only. */
  resolveEntityVisual: (ref: string) => Promise<
    | {
        matchedId: string;
        matchedName: string;
        descriptor: import('./components/shared/entityVisualResolver').EntityVisualDescriptor;
      }
    | { error: string }
  >;
  /**
   * Context-fragment bindings for an agent's current scene (THR-573). Read-only.
   * With no `ref`, returns the static authored inventory instead (no session needed).
   */
  resolveSurfaceFragments: (ref?: string) => Promise<
    | import('./engine/content-eval/surfaceFragmentReport').SurfaceFragmentReport
    | {
        matchedId: string;
        matchedName: string;
        templateId: string;
        axes: { place: string | null; counterpartRole: string | null };
        declaresFragments: boolean;
        bindings: readonly import('./engine/fragmentResolution').FragmentBinding[];
      }
    | { matchedId: string; matchedName: string; error: string }
    | { error: string }
  >;
  /**
   * The one stated fact an encounter opening would add at a place (THR-1635) — the town
   * culture's custom or the place's dominant-sphere fact — per reach. Read-only.
   *
   * `locationId` defaults to the hero's current location; a Place resolves up to its
   * town (Location tier) for the culture, and reads its own sphere first. `reach` narrows
   * `perReach` to that one reach. Each `perReach` entry says which table fired (`kind`),
   * why (`reason`: `culture`, `sphere`, `no_place`, `no_culture`, `unknown_foundation`,
   * `culture_cell_unauthored`, `sphere_below_share`, `sphere_cell_unauthored`,
   * `no_reach`), and the `line` with `{demonym}`/`{place}` filled and `{actor}` still a
   * token — `''` when `kind` is `'none'`.
   */
  getOpeningColoration: (locationId?: string, reach?: string) => Promise<
    | import('./engine/openingColoration').OpeningColorationReadout
    | { error: string }
  >;
  /**
   * World-wide census of the coloration line's inputs (THR-1635): place-tier Locations
   * with a current culture, with a dominant sphere at or above `SPHERE_FACT_MIN_SHARE`
   * (0.55), both, and neither; each living culture's foundation and `customVariant`
   * stamp; and `sharedStamps` — same-foundation cultures that read the same customs
   * (empty while a world has three or fewer per foundation). Read-only.
   */
  getColorationCensus: () => Promise<
    | import('./engine/openingColoration').ColorationCensus
    | { error: string }
  >;
  /** List the god's active sustained controls ("covenants", THR-613 §5.A). Read-only. */
  listControlEffects: () =>
    | {
        covenants: Array<{
          effectId: string;
          templateId: string;
          targetNodeId?: string;
          contested: boolean;
          hasCost: boolean;
        }>;
        pendingReleases: string[];
      }
    | { error: string };
  /** Queue a voluntary release of a sustained control (THR-613 §3.4), mirroring the Covenants panel. */
  releaseControl: (effectId: string) =>
    | { success: true; effectId: string; matchedActiveEffect: boolean; pendingReleases: string[] }
    | { error: string };
  /** @internal GameView registers the SimulationRuntime provider for balance telemetry access */
  _registerRuntimeProvider: (fn: () => import('./engine/simulationRuntime').SimulationRuntime | null) => void;
  /** @internal GameView registers encounter spawn / world-spawn callbacks here */
  _registerEncounterBridge: (callbacks: Record<string, (...args: unknown[]) => unknown>) => void;
  /** Toggle fog of war on/off. Returns the new enabled state. */
  toggleFog(): boolean;
  /** Explicitly set fog of war enabled state. */
  setFog(enabled: boolean): void;
  /** @internal GameView registers its fog toggle callback here */
  _registerFogToggle(fn: (enabled?: boolean) => boolean): void;

  // ── The world's past (THR-1631 S1) ────────────────────────────────────────
  /**
   * The past worldgen wrote (`src/engine/worldPast.ts`), read back through
   * `readWorldPast` — the same pure selector the S2 chronicle section and place
   * lines read. **Unfogged**: every specific is present whether or not the player
   * has seen its hex. Resolves `null` before a world exists.
   *
   * Shape: `elderAge.empires[]` (each dead empire's ruin counts), `elderAge.war?`
   * (the two empires, their battlefield ids, `yearsAgo`, `pastName`), `settling[]`
   * (Realm seats with `founderId` first, then oldest), `livingMemory[]` (each war's
   * Realms, winner, loser, burned town, fallen commander ids, `yearsAgo`), and
   * `wonders[]` (finder and holder ids).
   *
   * **`{ fogged: true }` (THR-1656)** returns the player's view instead —
   * `readWorldPastForPlayer` over the live fog (`visibilityMap` + `hexRevelation`):
   * the same outline, with each specific marked — `elderAge.war.knownSiteIds`,
   * `livingMemory[].burnedTownKnown` and `.fallen[].known`, `wonders[].known` — plus
   * `lines`, the four "Before you woke" groups as flat text (what the chronicle shows).
   * It reads `gameState.visibilityMap` directly, so under `?nofog` it still reports
   * the fog the engine holds, not the UI's all-visible proxy.
   *
   * Async — `await` it.
   */
  getWorldPast(opts?: { fogged?: boolean }): Promise<
    | import('./types/worldPast').WorldPastView
    | (import('./types/worldPast').WorldPastPlayerView & {
        lines: Array<{ group: string; count: number; lines: string[] }>;
      })
    | null
  >;

  // ── Who matters here (THR-1655) ───────────────────────────────────────────
  /**
   * The settlement's seeded notable and the clauses of its page sentence — the same
   * `settlementNotable.getSettlementNotable` the settlement page's Inhabitants renders.
   *
   * `clauses[]` are `{ kind, targetId, targetName, targetKind }` in sentence order:
   * `holds` (owned Place), `at_odds_with` (`hostile_to` `old_quarrel`), `knows_secret_of`
   * (unrevealed mark), `is_owed_by` (live favour owed to the notable). By default the
   * secret clause is gated on the player's familiarity with the notable at `known`+ and
   * `secretWithheld` says whether one was dropped; `{ unfogged: true }` returns every clause.
   * `null` when the location has no living, resident seeded notable (or no world yet).
   *
   * Async — `await` it.
   */
  getSettlementNotable(
    locationId: string,
    opts?: { unfogged?: boolean },
  ): Promise<import('./engine/settlementNotable').SettlementNotable | null>;

  // ── Follow affordance (THR-1299) ──────────────────────────────────────────
  /**
   * Who the player is watching, as the three terms that decide it.
   *
   * `explicit` is the affordance's list. `threaded` is derived from **live**
   * `thread` edges filtered to the default-followed court positions
   * (`the_first` / `retinue`; an unstamped edge reads as `retinue`) — so
   * `dormant` and `watched` agents are absent here even though their edge
   * exists. `muted` names default-followed agents whose interrupt upgrade the
   * player dropped; their moments still queue and still badge.
   *
   * Async — `await` it. A forgotten `await` reads as an empty object rather
   * than as a missing await.
   */
  getFollowedAgents(): Promise<{
    explicit: readonly string[];
    threaded: readonly string[];
    muted: readonly string[];
  }>;
  /**
   * The moment queue — `state.pendingUndertakingMoments` (THR-1299 slice 2).
   *
   * Every record the checkpoints have produced and the cap (`MOMENT_QUEUE_MAX`)
   * has not evicted, **acknowledged ones included** — the badge model decides
   * what it counts, this does not pre-decide. Each carries the `presentation`
   * stamped at emission (`interrupt` / `badge` / `none`), so a constructed proof
   * can assert the interrupt arm without a card on screen. Pass an id, id
   * prefix, partial name or `@hero` to narrow to one actor; an unknown ref
   * returns `[]`, never throws.
   *
   * In a CLI or unfollowed world every record reads `badge` or `none` — the
   * interrupt arm needs `followAgent()` first. Async — `await` it.
   */
  getUndertakingMoments(agentRef?: string): Promise<readonly import('./types/strategicAction').UndertakingMomentRecord[]>;
  /**
   * The Undertakings codex section's census (THR-1434): how many cards the section
   * built against the grid's live cell count, and any cell it had to skip, by name.
   * Async — `await` it.
   */
  getUndertakingCodexCensus(): Promise<{ entries: number; liveCells: number; kinds: number; problems: { cellId: string; problem: string }[] }>;
  /**
   * The calling (THR-1299 slice 5) — the stored title on the agent node and the
   * tick it was set, plus `derived`: what a fresh derivation says right now.
   * When `derived.titleKey` differs from `titleKey`, the hysteresis gate is
   * holding a challenger back (hold floor or margin); the trace buffer's
   * `calling_change` rows carry both scores. `null` for an unknown ref or no
   * game. Async — `await` it.
   */
  /**
   * One rule for reading a mortal's mind (THR-1433). `readable` with the door it
   * came through — `familiarity`, `mark` (via the followed holder) or `network`
   * (via the followed ring) — and `how`, the sentence the sheet's tooltip shows;
   * `secretWork` names the mortal's active secret cell (the plot) when one closes
   * the familiarity door. `null` for an unknown ref or no game. Async — `await` it.
   */
  canReadIntention(agentRef: string): Promise<({
    agentId: string;
    how: string;
    secretWork: string | null;
  } & (
    | { readable: true; through: 'familiarity' | 'mark' | 'network'; via?: string; viaName?: string; secret: boolean }
    | { readable: false; secret: boolean }
  )) | null>;
  /**
   * THR-1651: the divine influences still steering a mortal — the entries
   * `buildValueOverlay` would apply at the current tick (expired ones dropped).
   * Each carries its `valueDrifts` (Oneiric Sending / Divine Compulsion write one
   * signed drift on the pair bound to the god's primary reach), its live decay
   * `strength`, and `durationLabel`, the time left as the player reads it.
   * Accepts an id, id prefix, partial name or `@hero`; `null` when unresolved.
   */
  getActiveInfluences(agentRef: string): Promise<{
    agentId: string;
    name: string;
    influences: Array<{
      id: string;
      interventionType: string;
      sphere: string;
      tickApplied: number;
      valueDrifts: Readonly<Record<string, number>>;
      strength: number;
      ticksRemaining: number;
      durationLabel: string;
    }>;
  } | null>;
  /**
   * THR-1606: the newest player cast's consequence — who it touched, what the
   * receipt's toast said, every change it carried (`subject` is the target's id
   * for a change written on the target, the actor's otherwise; `word` is the
   * chip noun or the change title), and whether the cast was filed on the
   * target's own digest so their Story So Far tells it. `null` before any cast.
   */
  getLastCastConsequence(): Promise<{
    templateId: string;
    targetId: string | null;
    targetName: string | null;
    toastMessage: string | null;
    changes: Array<{ kind: string; subject: string; word: string }>;
    digestFiledOnTarget: boolean;
  } | null>;
  getCalling(agentRef: string): Promise<{
    agentId: string;
    title: string | null;
    titleKey: string | null;
    sinceTick: number | null;
    derived: { title: string; titleKey: string; score: number };
  } | null>;
  /**
   * Follow an agent by id, id prefix, partial name, or `@hero`.
   *
   * The sanctioned route for the constructed interrupt proof: CLI worlds carry
   * no thread edges, so nothing is default-followed there and a moment can
   * never resolve `interrupt` without this. Clears any mute as well as adding
   * the explicit entry. Synchronous; the write lands in React state, so read it
   * back with `getFollowedAgents()` on the next frame.
   */
  followAgent(agentRef: string): { success: boolean; agentId?: string; message?: string };
  /**
   * Un-follow an agent. Removes the explicit entry; if the agent is still
   * default-followed by court position afterwards, records a mute instead —
   * that is the only way to silence a retinue member without touching their
   * court position.
   */
  unfollowAgent(agentRef: string): { success: boolean; agentId?: string; message?: string };
  /** @internal GameView registers the follow write levers here */
  _registerFollowBridge(callbacks: {
    followAgent: (agentRef: string) => { success: boolean; agentId?: string; message?: string };
    unfollowAgent: (agentRef: string) => { success: boolean; agentId?: string; message?: string };
  }): void;

  // ── Strategic action inspection (shipped THR-1292; declared THR-1299) ─────
  /**
   * Decision-board summary for one agent, or the whole board when omitted.
   * Returns null when no game is loaded. Async — `await` it.
   */
  getStrategicDecisionSummary(agentId?: string): Promise<unknown>;
  /** Every live `StrategicProjectRuntime` (undertaking) on the board. Async. */
  getStrategicProjects(): Promise<unknown[]>;
  /**
   * A held town is a faction position (THR-1448) — the **hold standing** a mortal's
   * `control:claim` stance opens with the Realm whose ground the town sits on, read
   * through the runtime's one political map (never a projection of its own).
   *
   * With an agent query (name, partial name, id or `@hero`): that mortal's reading —
   * `townId`/`townName`, `realmNodeId`/`realmName` (`null` for a hold in unclaimed
   * wilds), `heldLocationIds`, the Realm's `realmHeldLocationIds`, `grip` (the
   * stance's `degradation`, raw) beside `gripWord` (*firm · slipping · failing*, the
   * sheet's word), and `ledgered` (whether this session's `2a.55` pass has announced
   * it — `position_opened` traced, membership minted). `null` when they hold nothing
   * or no match. Omitted: one reading per keeper in the world, `[]` when none.
   * Async — `await` it. CLI sibling: `hold [agent|@hero]`.
   */
  /** Held ground (`engine/heldGround.ts`): the places held for the god and how a mortal (default the First) stands to the nearest. Always `await`. */
  getHeldGround(agentId?: string): Promise<unknown>;
  /** The god's open moves on the map (`engine/views/godMoves.ts`): each with its score and reasons, the count before the cap, and the ledger of what the game has asked. Always `await`. */
  getGodMoves(): Promise<unknown>;
  /** The lessons (`engine/lessons.ts`): which have opened, which are done, the place cards held. Always `await`. */
  getLessons(): Promise<unknown>;
  /** Dev: grants a mortal (default the First) the place they stand in, or the place named, through the holdings writer. Always `await`. */
  grantHoldingHere(agentId?: string, placeName?: string): Promise<unknown>;
  /** Dev: the god claims the named place (First Devotion's own write) and optionally sets its state, to look at the Places line. Always `await`. */
  claimPlace(placeName: string, sourceState?: 'flowering' | 'contested' | 'desecrated'): Promise<unknown>;
  getHoldStanding(agentQuery?: string): Promise<unknown>;
  /**
   * Attention follows ambition (THR-1348) — the spotlight-pull ledger read off the
   * actor nodes: `pulled` (who was pulled into the spotlight, by which ambition, at
   * which tick, and whom they displaced — `demotedId: null` for a net-additive pull;
   * `reason` names the door, `'ambition'` or `'graduation'` (THR-1653: a notable's
   * graduation goes through the same budget, with `templateId: ''`),
   * `overflow` (outstanding net-additive pulls) against `overflowAllowance` (the share of
   * the deciding population this world may add, capped by `SPOTLIGHT_AMBITION_PULL_MAX`), and `refused` (the last refusal per mortal: `budget`, `no_capability_path`,
   * `already_pulled`, `disabled`; `via` names the door, so a graduate left notable by
   * `budget` reads `via: 'graduation'` and is re-tested next tick), and `unwatchedDemotions` (THR-1523 — the builders who
   * stepped back for a pull after going unwatched: `{ agentId, tick, unwatchedTicks }`,
   * where `unwatchedTicks` is how long they had gone with no witnessed scene and no
   * undertaking progress). Empty ledger, never null, when no game is loaded.
   * Sorted by tick then id. Async — `await` it. CLI sibling: `spotlight`.
   */
  getSpotlightLedger(): Promise<import('./engine/spotlightPull').SpotlightLedger>;
  /**
   * Completed/abandoned undertaking history, narrowed to one actor id when
   * given. Note this filters on an exact `actorId` — unlike most accessors it
   * takes no name or `@hero` alias. Async.
   */
  getStrategicHistory(agentId?: string): Promise<unknown[]>;
  /** Structural scene snapshot for test/audit assertions without screenshots. */
  snapshotScene(): Promise<DebugSceneSnapshot>;
  /** Convert a hex coordinate to viewport pixels. Returns null when off-canvas. */
  getViewportForHex(col: number, row: number): DebugViewportProjection | null;
  /** Inverse conversion from viewport pixel coordinate to hex. */
  getHexAtViewport(x: number, y: number): { col: number; row: number } | null;
  /** Names of currently-open modal/overlay components in GameView. */
  getOpenModals(): Promise<string[]>;
  /**
   * Every open escape layer, topmost first — the order Escape will close them in
   * (THR-1884, plan THR-1821 § Debug inspection). `label` is the Overlay's label or
   * the `useEscapeLayer` caller's (`'unlabelled'` if none); `band` is its
   * `Z_BAND` value. The read behind every Escape-order assertion. Async.
   */
  getEscapeLayers(): Promise<DebugEscapeLayer[]>;
  /**
   * Every mounted count chip (THR-1885, plan THR-1821 § Debug inspection), read from its
   * `data-count-of` / `data-count` attributes — the top bar's Notables and Rivals badges
   * today. The read behind "opening the list did not clear the count" (Law 40). A count of
   * zero renders no chip, so it is absent here. Async.
   */
  getCountChips(): Promise<DebugCountChip[]>;
  /**
   * THR-2102 — the open ceremony's dressing (harvest, end of the age, rite), read off its DOM;
   * null when no ceremony is open. Async.
   */
  getCeremonyDressing(): Promise<DebugCeremonyDressing | null>;
  /**
   * The Stellaris clock (THR-1608, plan `2026-09-27-thr-1605-the-opening.md` § S3).
   * What stops the world right now, and what the clock returns to when it closes.
   *
   * - `open` — interrupt ids from the registry (`src/components/Game/interruptRegistry.ts`),
   *   the same resolution the auto-pause reads. Empty means the clock is free.
   * - `wasRunningBeforeInterrupt` — the clock state recorded when the first interrupt of
   *   the current run opened; the state restored when the last one closes. `null` while
   *   nothing is open. A player who paused stays paused (`false`).
   * - `queuedPopups` — popup-channel notifications (doom stages, the Unmaking, mandate
   *   failure) waiting their turn behind another interrupt, or behind the one showing.
   * - `running` — the clock right now.
   *
   * Async. Returns the empty shape before GameView mounts.
   */
  getInterruptState(): Promise<DebugInterruptState>;
  /**
   * THR-1892 — the Stage: the open moment, its view model, the panel and window rectangles
   * (viewport px), the lit hex on screen and whether it sits in the window, the camera's
   * zoom and mode, the map dim's counts, and the frame folded around the Stage.
   * Async. Returns the closed shape when no moment plays on the Stage.
   */
  getStage(): Promise<DebugStageState>;
  /**
   * THR-1892 — open one homed surface by kind (`HomedSurfaceKind`, `src/data/homed-surfaces.ts`).
   * `'story-beat'` stages the pacing governor's beat on an unresolved chapter, so it plays on
   * the Stage. THR-1897: `'journey-vignette'` queues The First's beat for her phase
   * (THR-2226: `'journey-vignette:ordeal'` — or any other phase after the colon — queues that phase's beat;
   * THR-2228: `'journey-vignette:return'` stages the Return's vision for review, without running the Return);
   * `'emergence-dilemma'` stages a transformed dilemma at an elder ruin; `'premonition'` queues a
   * whisper about The First, else `@hero` (a compulsion, with option rings: `forcePremonition('@hero', 'compulsion')`
   * then `tick(1)`); `'undertaking-moment'` arms `forceMoments(true)` and answers `opened: false`
   * until a checkpoint fires. Kinds with no one-call lever say so in `reason`. Async.
   */
  openHomedSurface(kind: string): Promise<DebugOpenHomedSurfaceResult>;
  /**
   * THR-1814 — who holds the clock: `{ held, holder, runsOnAfter }`, the same
   * values the TIME readout renders ("held by {holder} · runs on when it closes").
   * Async. Returns `{ held: false, holder: null, runsOnAfter: null }` before GameView mounts.
   */
  getClockHold(): Promise<DebugClockHold>;
  /** Snapshot of current high-level UI state for test assertions. */
  getActiveUIState(): Promise<DebugActiveUIState>;
  /** Returns recent UI tick-events where event.tick > provided tick. */
  getEventsSince(tick: number): Promise<TickEvent[]>;
  /** @internal GameView registers scene snapshot provider here */
  _registerSceneSnapshot(fn: () => DebugSceneSnapshot): void;
  /** @internal GameView registers hex -> viewport projection callback here */
  _registerViewportForHex(fn: (col: number, row: number) => DebugViewportProjection | null): void;
  /** @internal GameView registers viewport -> hex projection callback here */
  _registerHexAtViewport(fn: (x: number, y: number) => { col: number; row: number } | null): void;
  /** @internal GameView registers open-modal provider here */
  _registerOpenModalsProvider(fn: () => string[]): void;
  /** @internal GameView registers the interrupt-state provider here (THR-1608) */
  _registerInterruptStateProvider(fn: () => DebugInterruptState): void;
  /** @internal THR-1892 — GameView registers the Stage reader and the homed-surface lever. */
  _registerStageProvider(fn: () => DebugStageState): void;
  _registerOpenHomedSurface(fn: (kind: string) => Promise<DebugOpenHomedSurfaceResult>): void;
  _registerClockHoldProvider(fn: () => DebugClockHold): void;
  /** THR-1716 — GameView registers the UI-session half of `getOpeningState()`. */
  _registerOpeningUiProvider(fn: () => { arrivalBeatOffered: boolean; clockEverRan: boolean }): void;
  /** THR-1837 — GameView registers the live opening reveal (it holds the "Show every panel" setting). */
  _registerOpeningRevealProvider(fn: () => import('./engine/openingReveal').OpeningReveal): void;
  /**
   * THR-1809 — the opening-gift delivery: whether a ready spine gift (beats 1–4) is on
   * screen, and if not, what holds it — a player-opened surface, input within
   * `GIFT_QUIET_AFTER_INPUT_MS`, another interrupt, a journey vignette, or suppression.
   * Async. Returns the empty shape before GameView mounts.
   */
  getGiftDelivery(): Promise<DebugGiftDelivery>;
  /** @internal GameView registers the gift-delivery provider here (THR-1809). */
  _registerGiftDeliveryProvider(fn: () => DebugGiftDelivery): void;
  /**
   * THR-1812 — the chapter answer: `answering_card` after a commit on a paused clock,
   * `running` while *Let the world turn* runs the clock until that step answers,
   * `waiting` while the answer waits on a paused clock. Async.
   */
  getChapterAnswer(): Promise<DebugChapterAnswer>;
  /** @internal GameView registers the chapter-answer provider here (THR-1812). */
  _registerChapterAnswerProvider(fn: () => DebugChapterAnswer): void;
  /**
   * Both surface records the ref router dispatches on (THR-1490, THR-1491).
   *
   * `worldRef` is a total `Record<WorldRefKind, { card, sheet, note? }>` and `content` a
   * total `Record<ContentObjectKindId, …>` — every kind has a row by type, so a missing
   * key in either means the build is not the one you think. The state assertion for any
   * browser-verify run that opens a card.
   *
   * Every `content` row carries `card: 'content'`; its `sheet` is `'codex'` for the kinds
   * the codex catalogues and `null` for the ones it does not (THR-1495; `trait_template`
   * since THR-1520), each `null` carrying its measured reason in `note`.
   */
  getSurfaceRegistry(): Promise<{
    worldRef: Record<string, { card: string; sheet: string | null; note?: string }>;
    content: Record<string, { card: string; sheet: string | null; note?: string }>;
  }>;
  /**
   * Dialogue contexts (THR-1586) — which kind of moment each dialog is.
   *
   * `surfaces` is the surface → context registry this build shipped
   * (`src/components/shared/dialogContext.ts`): every surface that is not neutral,
   * including the two that own their palette outside `Modal`'s `context` prop
   * (`PremonitionModal` → `divine`, `EncounterVeil` → `encounter`, `ownsPalette: true`).
   *
   * `open` lists the `data-dialog-context` value of every `Modal` panel mounted right
   * now — `'neutral'` for a reference surface, `'story'` / `'elder'` / `'gain'` for a
   * moment. `[]` when no dialog is open. The state assertion for a palette browser-verify
   * run: it proves the context the on-screen dialog *declared*.
   */
  getDialogContexts(): Promise<{
    surfaces: ReadonlyArray<{
      surface: string;
      context: 'neutral' | 'story' | 'elder' | 'gain' | 'divine' | 'encounter';
      ownsPalette: boolean;
    }>;
    open: string[];
  }>;
  /**
   * Dialog size tiers (THR-1820, Law 57): the registry, and for every open dialog panel
   * its tier, measured size, cap at this viewport, whether it sits at the 85vh cap, and
   * `scrollingBelowCap` — scroll boxes inside it that scroll while it is below its cap.
   * Empty `scrollingBelowCap` on every open dialog = Law 57 holds. DOM only.
   */
  getDialogSizes(): Promise<{
    surfaces: ReadonlyArray<{ surface: string; file: string; sizes: ReadonlyArray<'s' | 'm' | 'l' | 'xl'>; pending?: string }>;
    open: Array<{
      label: string | null;
      size: 's' | 'm' | 'l' | 'xl' | 'free';
      widthPx: number;
      heightPx: number;
      capWidthPx: number;
      capHeightPx: number;
      atCap: boolean;
      scrollingBelowCap: Array<{ element: string; axis: 'y' | 'x' }>;
    }>;
  }>;
  /**
   * The 1440p layout contract (THR-1819): live tier, root font size, every layout and
   * type token as `:root` resolves it, the rendered top bar / god rail / Ledger rail
   * (null when not mounted), and the map share at this viewport from the token table.
   */
  getLayoutContract(): Promise<{
    tier: 'base' | 'fhd' | 'qhd' | 'uwqhd';
    viewport: { width: number; height: number };
    rootFontPx: number;
    tokens: Record<string, string>;
    measured: {
      topBarPx: number | null;
      godRailPx: number | null;
      ledgerRailPx: number | null;
    };
    mapShare: { railsOpen: number; inspectorDocked: number };
  }>;
  /**
   * Open a reference through the live router, headlessly.
   *
   * `kind` may be a `WorldRefKind` **or** a `ContentObjectKindId` (THR-1491) — the two
   * unions are disjoint, so the spelling alone decides which record is read and which
   * generator builds the page. A content kind's `'sheet'` mode reaches the codex overlay
   * and falls back to the card when that entry is not catalogued.
   *
   * Returns the routing decision — `{ kind, id, mode, card, sheet }` — or `null` when the
   * kind is in neither vocabulary, no router is mounted, or `mode` is `'hover'` (a hover
   * needs an anchor element, which a headless call has not got; ask for `'card'`).
   */
  openRef(
    kind: string,
    id: string,
    mode?: 'hover' | 'card' | 'sheet',
  ): Promise<{ kind: string; id: string; mode: string; card: string; sheet: string | null } | null>;
  /** @internal GameView registers the live router's `open` here */
  _registerRefRouterOpen(
    fn: ((ref: { kind: string; id: string }, mode: 'card' | 'sheet') => void) | null,
  ): void;
  /** @internal GameView registers active UI state provider here */
  _registerActiveUIStateProvider(fn: () => DebugActiveUIState): void;

  /**
   * THR-1019: clear every currently-open narrative interrupt so a browser-verification
   * run can reach the surface behind it. **The sanctioned replacement for the
   * hand-rolled `[role="dialog"]` dismissal loop** (impediments #385, #427, #445, #446,
   * #447, #453, #455).
   *
   * Resolves each surface through its own React handler — and so through the engine's
   * beat state machine (`resolvePendingBeat`) — never by clicking DOM nodes, so it works
   * regardless of which component renders the beat. A `selection` beat is resolved with
   * its first grant, because the engine refuses one that arrives with no choice and the
   * modal would otherwise stay open (see `selectDefaultBeatChoice`).
   *
   * Beats chain, so this drains in passes with a re-render between each, bounded by
   * `DEBUG_DISMISS_BEATS_MAX_PASSES` (12) — hitting the bound returns `exhausted: true`
   * rather than throwing (NFP #4).
   *
   * **Scope, deliberately narrow:** ascendant beats (entered + offer banner), journey
   * vignettes, story beats and premonitions. It does **not** touch the encounter veil,
   * the Meet-The-First flow, choice sets, emergence dilemmas or divine receipts — those
   * are what a verification run is usually there to observe.
   */
  dismissBeats(): Promise<DebugBeatDismissalResult>;
  /**
   * THR-1019: while set, newly-arriving narrative interrupts are resolved silently as
   * they appear, for scripted playthroughs that tick past many beats. Prefer this over
   * repeated `dismissBeats()` when driving `__DEBUG.tick(n)` — a beat that arrives
   * mid-batch is cleared without the run having to notice it.
   *
   * Off by default and dev-only (the whole bridge is tree-shaken in prod). This is a
   * verification lever, **not** a change to interrupt behavior — nothing about how the
   * game presents beats to a player changes.
   *
   * Returns the resulting state. Call `suppressBeats(false)` to restore normal beats.
   */
  suppressBeats(enabled?: boolean): boolean;
  /**
   * THR-1414: stage a premonition on an agent so the Premonition surface can be
   * reached on demand, instead of waiting for the whole gate chain (threaded ·
   * tier ≥ 1 · idle · whisper available · undissolved · has nudge candidates) to
   * coincide with an open display window.
   *
   * `'whisper'` builds the real whisper that agent would receive — the same nudge
   * derivation and prose `phaseDivinePremonition` uses — and queues it **visible
   * immediately**, bypassing `PREMONITION_DISPLAY_DELAY_TICKS`. The modal opens on
   * the next render; no ticking required.
   *
   * `'compulsion'` is composed from the agent's actual scored encounter candidates,
   * which exist only inside the decision phase — so it cannot be built from outside.
   * This arms a one-shot flag that bypasses the court-position and cooldown gates;
   * call `tick(1)` and a real compulsion is emitted at the real scoring moment.
   * `staged` is `'armed'` in that case rather than `'queued'`.
   *
   * Async — it resolves `agentQuery` (`@hero`, an id, an id prefix, or a partial
   * name) the same way the other agent accessors do. Always `await` it.
   */
  forcePremonition(
    agentQuery: string,
    kind?: 'whisper' | 'compulsion',
  ): Promise<ForcePremonitionResult>;
  /**
   * THR-1926 — a threaded mortal's Crossroads reading: the snapshot written at their
   * last full decision (`null` before one), its settledness word, the held lean, and
   * the forecast word per option index (`away` on option 0 only). Async — always `await`.
   */
  getCrossroads(agentQuery: string): Promise<DebugCrossroadsState | { error: string }>;
  /**
   * THR-1926 — lean on option `optionIndex` of the current reading through the real
   * placement (`placeCrossroadsLean`) and spend (`withEssenceSpend(…, 'crossroads')`).
   * The lean resolves at the mortal's next full decision. Browser-verify only.
   */
  leanCrossroads(
    agentQuery: string,
    optionIndex: number,
    direction?: 'toward' | 'away',
  ): Promise<DebugCrossroadsLeanResult>;
  /** @internal the debug levers hook registers its Crossroads placer here */
  _registerCrossroadsLean(
    fn: (agentId: string, optionIndex: number, direction: 'toward' | 'away') => DebugCrossroadsLeanResult,
  ): void;
  /** @internal GameView registers its premonition stager here */
  _registerForcePremonition(
    fn: (agentId: string, kind: 'whisper' | 'compulsion') => ForcePremonitionResult,
  ): void;
  /** THR-1019: whether `suppressBeats(true)` is currently in force. */
  isBeatSuppressionActive(): boolean;
  /** @internal GameView registers its one-pass narrative-interrupt dismisser here */
  _registerBeatDismisser(fn: () => DebugBeatDismissalRecord[]): void;
  /** @internal GameView registers its beat-suppression setter here */
  _registerBeatSuppression(fn: (enabled: boolean) => void): void;

  /** Toggle omniscience mode — bypasses familiarity gating, shows all agent character sheet data. Returns the new enabled state. */
  toggleOmniscience(): boolean;
  /** Explicitly set omniscience mode enabled state. */
  setOmniscience(enabled: boolean): void;
  /** @internal GameView registers its omniscience toggle callback here */
  _registerOmniscienceToggle(fn: (enabled?: boolean) => boolean): void;

  // ── Ascendant Bar: quintessence band visualisation (THR-184) ────────────
  /** Set the ascendant's quintessence to the given ratio (0–1). Triggers a re-render. */
  setQuintessence(ratio: number): void;
  /** Set the ascendant's quintessence to the midpoint of the named band. */
  setBand(band: 'transcendent' | 'healthy' | 'strained' | 'weakened' | 'critical' | 'dissolving'): void;
  /** @internal AscendantBar / GameView registers its setQuintessence callback here */
  _registerSetQuintessence(fn: (ratio: number) => void): void;

  /**
   * THR-2250 (debug-only) — write the god ledger to `fraction` (clamped 0–1) of both
   * Mandate targets and set the progress the bar and the Twilight read; 1 completes the
   * Mandate. With `heldAt` (an entity id), that entity holds the whole ledger in
   * `godHeld`, so a Mandate ending's reckon line names it. Then call `beginTwilight()`.
   */
  setMandateProgress(fraction: number, heldAt?: string): Promise<DebugSetMandateProgressResult>;
  /** @internal useGameDebugLevers registers the writer here */
  _registerSetMandateProgress(
    fn: (fraction: number, heldAt?: string) => DebugSetMandateProgressResult,
  ): void;

  /**
   * THR-2251 (debug-only) — override the race state the surfaces show, for evidence;
   * `null` clears it. Written to `mandateState.raceWatch.forced`, which the phase never
   * writes and keeps as it finds it. Returns the reading after the write.
   */
  forceRace(state: import('./types/mandate').RaceState | null): Promise<DebugRaceReading | { error: string }>;
  /** @internal useGameDebugLevers registers the writer here */
  _registerForceRace(
    fn: (state: import('./types/mandate').RaceState | null) => { ok: true } | { error: string },
  ): void;

  // ── Spawn / world-spawn commands ────────────────────────────────────────
  /** Spawn an encounter on an agent. Opens the encounter modal by default. */
  spawnEncounter: (agentQuery: string, templateId: string, options?: DebugSpawnEncounterOptions & { open?: boolean }) => DebugSpawnEncounterResult & { notificationId?: string };
  /** THR-775 — Stage the nudge golden exemplar (`The Swollen Ford`) on an agent at
   *  the attended tier, so the nudge hand is actually in play.
   *
   *  The exemplar is a fixture deliberately absent from every pool, so this registers it
   *  into the lookup index first (index only — never `UNIFIED_ACTION_TEMPLATES`, so no
   *  scoring pass can draw it afterwards). A fixture-only route: the sanctioned
   *  browser-verify path for a shipped encounter is the `?spawn=<templateId>` URL lever
   *  (THR-883). Read the staged hand back with `getEncounterNudges(agentQuery, result.actionId)`. */
  spawnNudgeExemplar: (agentQuery: string) => Promise<DebugSpawnEncounterResult & { notificationId?: string }>;
  /** Prepare encounter context (support bundle, anchor location) without spawning. */
  spawnEncounterContext: (templateId: string, options?: DebugSpawnEncounterContextOptions) => DebugSpawnEncounterContextResult;
  /** Spawn an attachment (artifact, trait, etc.) on an agent. */
  spawnAttachment: (agentQuery: string, templateQuery: string, options?: DebugSpawnAttachmentOptions) => DebugWorldSpawnResult;
  /** Mint a leverage mark (THR-1433) — `holder` learns a secret of `subject`'s
   *  (`knows_secret_of`, unrevealed), through the same `mintLeverageMark` op the
   *  observe cells use. The constructed route for the mind-reading proof: follow the
   *  holder, mint the mark, and the subject's sheet shows the intention line through
   *  the mark. Both queries accept an id, an id prefix, a partial name or `@hero`. */
  spawnMark: (holderQuery: string, subjectQuery: string, options?: { secretType?: string; magnitude?: number }) => DebugWorldSpawnResult;
  /** Mint a companion (THR-1413) onto an agent or the ascendant, and show the row.
   *
   *  `spawnAttachment` cannot do this: it searches artifact/trait **nodes** in the graph,
   *  and `COMPANION_TEMPLATES` are a data array that never becomes nodes. Match ladder:
   *  exact id (`companion.wayfarer`) → id prefix → profession substring. `@hero` and
   *  `@ascendant` both resolve; an ascendant companion renders on `AscendantSheet`.
   *  Repeat mints of the same template on the same bearer walk the tick forward, so the
   *  second call adds a second companion rather than silently no-opping. */
  spawnCompanion: (agentQuery: string, templateQuery: string, options?: DebugSpawnCompanionOptions) => DebugWorldSpawnResult;
  /** Spawn a location at the specified hex coordinates. */
  spawnLocation: (subtype: string, col: number, row: number, options?: DebugSpawnLocationOptions) => DebugWorldSpawnResult;
  /** Spawn a sublocation under a location at the specified target. */
  spawnSublocation: (typeId: string, target: { locationQuery?: string; col?: number; row?: number }, options?: DebugSpawnSublocationOptions) => DebugWorldSpawnResult;
  /** Spawn an NPC at the specified target location. */
  spawnNpc: (role: string, target: { locationQuery?: string; col?: number; row?: number }, options?: DebugSpawnNpcOptions) => DebugWorldSpawnResult;
  /**
   * Force a faction to field one NPC band (THR-731). Skips the interval gate and the
   * spawn roll; every structural precondition still applies, so a faction without an
   * unbanded colocated cluster is refused with the reason.
   */
  spawnBand: (factionQuery: string, options?: DebugSpawnBandOptions) => DebugWorldSpawnResult;
  /** Move an agent to a target location or hex. */
  moveAgent: (agentQuery: string, target: { locationQuery?: string; col?: number; row?: number }, options?: DebugMoveAgentOptions) => DebugWorldSpawnResult;
  /** Add an agent to the player's protagonist portfolio. */
  pinAgent: (agentQuery: string) => PortfolioPinResult;
  /** Remove an agent from the player's protagonist portfolio. */
  unpinAgent: (agentQuery: string) => PortfolioPinResult;
  /**
   * Designate a location as the ascendant's home seat (throne) — THR-502.
   * Sets `homeSeatLocationId` + a `controls` edge; the seat then yields one
   * ESSENCE_PER_SEAT term and renders a seat signifier. `locationRef` resolves
   * by id / id-prefix / name; omit to auto-pick the top settlement.
   */
  setHomeSeat: (locationRef?: string) => SetHomeSeatResult;

  /**
   * Resolved encounter Chapter Records (THR-603), always readable for the whole run.
   * Optional `filter` matches actor id/name, template id, or a participant id/name.
   */
  getChapterArchive: (filter?: string) => {
    count: number;
    records: ReadonlyArray<import('./types/chapterRecord').ChapterRecord>;
  };

  /** Counts only — how many agents are tracked and how many encounter events exist. Cheap pre-check before exporting. */
  getEncounterLogAll: () => Promise<EncounterLogSummary>;
  /** Encounter log as TSV strings (one combined sheet plus one per agent), ready to feed the `agent-analyser` skill. */
  exportEncounterLogAll: (agentNames?: Record<string, string>, seed?: string) => Promise<EncounterLogExportResult>;
  /** Returns total encounter cache full-rebuild count for this session (THR-187). */
  getEncounterCacheRebuildCount: () => number;
  /** Returns all encounter_cache_rebuild traces (THR-187). */
  getEncounterCacheRebuildTraces: () => Promise<ReadonlyArray<TraceEntry>>;
  /** Returns foreshadowing traces, optionally filtered by agent query. */
  listForeshadowingTraces: (agentQuery?: string) => Promise<ReadonlyArray<TraceEntry>>;
  /** Returns all active compositions from the current game state (THR-225). */
  getActiveCompositions: () => import('./types/gameState').ActiveComposition[];
  /** Resolve encounter foreshadowing prose for an agent + encounter pair (THR-389). Returns null if state/runtime unavailable. */
  getForeshadowing: (agentId: string, encounterId: string) => Promise<import('./engine/foreshadowing/types').ForeshadowingResult | null>;
  /** Returns all foreshadowing resolution traces, optionally filtered to a specific agent id (THR-389). */
  listForeshadowingTraces: (agentId?: string) => Promise<ReadonlyArray<import('./types/trace').TraceEntry>>;

  /** Returns a KPI report for the current game state (THR-457). Returns null if state is unavailable. */
  getKpiReport: () => Promise<import('./engine/kpi/gameplayKpi').GameplayKpiReport | null>;

  /**
   * THR-460: Returns outcome-band phrase usage history from the runtime.
   * - With actorId: returns the Set<phraseId> for that actor (key format: actorId or actorId+'__q').
   * - Without actorId: returns the full Map<actorId, Set<phraseId>> for all actors.
   * Returns null when no runtime is available.
   */
  bandPhraseUsage: (actorId?: string) => Map<string, Set<string>> | Set<string> | null;

  /** Phase 6: Returns the last N consequence_applied traces for an actor (THR-63).
   *
   *  THR-1032: this threw `getAllNodes is not a function` for EVERY argument until
   *  2026-08-17, so it had no working callers and its shape was changed freely to
   *  match this file's `{ items, error }` convention. An unresolvable selector now
   *  returns `{ error, consequences: [] }` naming the collection searched, rather
   *  than an empty array that reads as "this actor has no consequences".
   *
   *  @param actorRef - `@hero`, an exact actor id, an id prefix, or a partial name
   *  @param last - number of records to return (default 10)
   */
  consequencesFor: (actorRef: string, last?: number) => Promise<{
    /** The resolved actor id — confirms which actor the records belong to. */
    actorId?: string;
    error?: string;
    consequences: Array<{
      tick: unknown;
      templateId: unknown;
      band: unknown;
      qDelta: unknown;
      growthMultiplier: unknown;
      progressCounterDelta: unknown;
      dropIntent: unknown;
      complicationId: unknown;
    }>;
  }>;

  /** Compose and return the story-so-far for an agent by id, id prefix, or partial name (THR-455). Returns null if not available. */
  getThreadStory(agentRef: string): import('./engine/threadDigest').ThreadStoryComposition | null;

  /** THR-1730 — every unified action carrying a minimised-step hold (the step waits for the player);
   *  `live` is whether Phase 1 still honours it. Empty when nothing is held. Async. */
  getPlayerHolds(): Promise<Array<{
    actionId: string;
    actorId: string;
    templateId: string;
    stepIndex: number;
    sinceTick: number;
    heldTicks: number;
    live: boolean;
  }>>;

  /** THR-636 — captured per-step replay records for an agent's active/most-recent unified-action encounter.
   *  Resolves the agent by exact id, id prefix, then case-insensitive partial name. */
  getStepProse(agentRef: string):
    | { actionId: string; actorName: string; records: import('./types/stepProseRecord').StepProseRecord[] }
    | { error: string };

  /** THR-694 — scene-context readout for an agent's active/most-recent unified action:
   *  the resolved scene target (id/name/kind/relation) and the bound support cast.
   *  DoD state-assertion hook for the Scene Integration slices. Resolves the agent by
   *  exact id, id prefix, then case-insensitive partial name. */
  inspectSceneContext(agentRef: string): Promise<
    | {
        actionId: string;
        templateId: string;
        targetId: string;
        targetName: string | null;
        targetKind: 'agent' | 'location' | null;
        relation: 'ally' | 'rival' | 'stranger' | null;
        bindings: Array<{ key: string; nodeId: string; name: string | null; reused: boolean }>;
        /** THR-696 — the cast block `{cast:<key>}` renders: every declared bundle key
         *  resolved to its bound entity's live name, or the spec's authored fallback. */
        cast: Record<string, { name: string; role: string; reused: boolean }> | null;
      }
    | { error: string }
  >;
  /** @internal GameView registers the thread story provider here */
  _registerThreadStoryProvider(fn: (agentRef: string) => import('./engine/threadDigest').ThreadStoryComposition | null): void;

  // ── Ascendant Beats — Divine Cadence (THR-507) ──────────────────────────
  /** List the Director's beat catalogue (scripted spine + cadence pool). */
  listBeats: () => Promise<DebugBeatCatalogueEntry[]>;
  /** Live snapshot of the Director: spine cursor, pending beat, eligible pool, run-unlock set. */
  beatSchedule: () => Promise<DebugBeatScheduleResult>;
  /** Force-offer a beat by id (exact or partial match), bypassing cadence/spine gates. Replaces any pending beat. */
  fireBeat: (beatId: string) => DebugFireBeatResult;
  /** Push an action id into the run-scoped unlock set (the path beats use), emitting an `action.unlock.granted` (via: 'debug') trace. */
  grantUnlock: (actionId: string) => DebugGrantUnlockResult;
  /** Resolve the currently-pending beat: apply its grants to the unlock set + clear `pending`. For selection beats pass the chosen action id. THR-517 */
  resolveBeat: (chosenActionId?: string) => DebugResolveBeatResult;
  /** @internal GameView registers beat bridge callbacks here */
  _registerBeatBridge: (callbacks: {
    fireBeat: (beatId: string) => DebugFireBeatResult;
    grantUnlock: (actionId: string) => DebugGrantUnlockResult;
    resolveBeat: (chosenActionId?: string) => DebugResolveBeatResult;
    forceOffering?: () => DebugFireBeatResult;
  }) => void;

  /** THR-1749 — the god's bought sphere points, derived primary / secondary, and whether bought or fallback. Null before a game is running. */
  getAscendantSpheres: () => Promise<DebugAscendantSpheresResult | null>;
  /** THR-1748 — the Dominion band of any object for the god, with the match, power and who tends its place. Null before a game is running or for an unknown id. */
  getDominion: (objectId: string) => Promise<DebugDominionResult | null>;
  /** THR-1750 — switch the Dominion map lens on/off. Resolves to the new state. */
  setDominionLens: (on: boolean) => Promise<boolean>;
  /** THR-1750 — lens on/off plus the projection's band counts, frontier edges and drop badges. Null before a game. */
  getDominionLens: () => Promise<DebugDominionLensResult | null>;
  /** THR-1750 — a hex's projected band, the place that lent it, and frontier membership. Null for water or before a game. */
  getDominionHex: (col: number, row: number) => Promise<DebugDominionHexResult | null>;
  /** THR-1878 — turn a map lens on by id ('dominion', 'threads') or off (null). An unknown id returns `{ error }` naming the valid ids and traces `ui_map_lens_changed` with source `unknown_id`. */
  setMapLens: (id: string | null) => Promise<DebugSetMapLensResult>;
  /** THR-1878 — the lens that is on, its suppression, lit hexes, marks by kind, fallbacks, legend head and empty line. Null before a game. */
  getMapLens: () => Promise<DebugMapLensResult | null>;
  /** THR-1878 — hold the lens layer off as the Stage would (`lensSuppressed`, D2). Resolves to the new value. */
  setLensSuppressed: (on: boolean) => Promise<boolean>;
  /** @internal GameView registers the map lens bridge here (THR-1878). */
  _registerMapLensBridge: (bridge: {
    set: (id: string | null) => DebugSetMapLensResult;
    get: () => DebugMapLensResult;
    setSuppressed: (on: boolean) => boolean;
  }) => void;
  /**
   * THR-1893 (frame plan § Debug inspection) — what the frame drew, read off the DOM:
   * the Ledger rail's state ('open' | 'strip' | 'hidden'), why it folded, the flyout,
   * the Chronicle tab and the tabs rendered, the strip counts, and the measured map share.
   * THR-1894 adds `godRail`: the sections drawn and open, and the hand (its cards, fit mode
   * whole | grouped, open group, armed card, rest state, free height). Slice 3 adds the top bar.
   */
  getFrameState: () => Promise<import('./components/Game/frame/frameDebugState').DebugFrameState>;
  /** THR-1893 — dev lever: force the Inspector input the Ledger rail folds on. Resolves to the value set. */
  setFrameInspectorOpen: (open: boolean) => Promise<boolean>;
  /** @internal the Ledger rail registers the frame bridge here (THR-1893). */
  _registerFrameBridge: (bridge: { setInspectorOpen: (open: boolean) => boolean }) => void;
  /**
   * THR-1875 (frame plan § Debug inspection) — dev lever: push Needs-you fixtures. `news` alerts
   * land one per tick (current tick minus its index), so they stay separate rows; `burst` alerts
   * land in one tick and coalesce into one row; `heldPopup` lists a held message. Lines name a
   * real mortal (The First). Resolves to how many alerts were pushed.
   */
  pushNeedsYouFixture: (opts?: { news?: number; burst?: number; heldPopup?: boolean }) => Promise<{ pushed: number }>;
  /**
   * THR-1875 — dev lever for the one-row check's worst state: `revealAll` forces every top-bar
   * gate, `omenName` and `heldBy` are display-only names. Never touches GameState. `null` clears.
   */
  setFrameFixture: (fixture: { revealAll?: boolean; omenName?: string; heldBy?: string } | null) => Promise<boolean>;
  /**
   * THR-2103 (art-led pass slice 7) — dev lever: push one toast whose click opens `target`, so
   * its subject picture can be read (`data-row-art` on `[data-testid="toast"]`). Follows
   * `pushNeedsYouFixture`. No-op before GameView mounts.
   */
  pushToastFixture: (target: import('./types/notification').NavigationTarget, message?: string) => Promise<void>;
  /**
   * THR-2103 — what every open list surface drew, read off its DOM: per surface, how many rows
   * name a person, place, faction, army or relic (`data-row-subject`), how many of those drew
   * no picture (`data-row-art="none"`), and its heading shapes (`data-heading-icon`). `[]` when
   * none is open. Reports what was drawn, not why.
   */
  getListDressing: () => Promise<DebugListDressing[]>;
  /** @internal GameView registers the top bar's levers here (THR-1875). */
  _registerTopBarBridge: (bridge: {
    pushNeedsYouFixture: (opts?: { news?: number; burst?: number; heldPopup?: boolean }) => { pushed: number };
    setFrameFixture: (fixture: { revealAll?: boolean; omenName?: string; heldBy?: string } | null) => boolean;
    pushToastFixture?: (target: import('./types/notification').NavigationTarget, message?: string) => void;
  }) => void;
  /** THR-1902 — the map's chrome state (`fog`: what uncharted land shows). Null before the map mounts. */
  getMapChrome: () => Promise<DebugMapChromeResult | null>;
  /** @internal HexMapV2 registers the map-chrome bridge here (THR-1902). */
  _registerMapChromeBridge: (bridge: { get: () => DebugMapChromeResult }) => void;
  /**
   * THR-1813 — the account record this world folds into: the loaded record before
   * the harvest, the concluded (and saved) one after it. Null before a game.
   */
  getAccountRecord: () => Promise<import('./types/account').AccountRecord | null>;
  /**
   * THR-1843 — the earlier runs' echoes this world placed at creation: each seeded
   * echo's node, host, relation, target band, the band the new god reads and the
   * lift; and each skipped echo with its reason. Empty when the world was not built
   * from an account; null before a game. Async — `await` it.
   */
  getSeededEchoes: () => Promise<import('./types/echo').SeededEchoesSummary | null>;
  /** THR-1813 — the record `concludeRun` would write now, without saving. Null before a game. */
  previewRunEnd: () => Promise<import('./types/account').AccountRecord | null>;
  /**
   * THR-1813 — end the age now: straight to the harvest, past the ceremony
   * (the record is concluded as the harvest screen mounts — and saved only off the
   * `?view=game` dev routes and `?account=` overrides, which conclude in memory).
   * False when the harvest is already open or no game is running.
   */
  endAge: () => Promise<boolean>;
  /**
   * THR-1381 — end the age now by the normal path (the Mandate if it is fulfilled,
   * else doom) and open the ceremony *The age ends*. Unlike `endAge`, the harvest
   * opens only from the ceremony's button. False when the age has already ended.
   */
  beginTwilight: () => Promise<boolean>;
  /** THR-1381 — the beats the end-of-age ceremony shows; null outside the Twilight. */
  getTwilightBeats: () => Promise<import('./engine/twilight').TwilightBeats | null>;
  /** @internal GameView registers the account bridge here (THR-1813). */
  _registerAccountBridge: (bridge: {
    get: () => import('./types/account').AccountRecord | null;
    previewRunEnd: () => import('./types/account').AccountRecord | null;
    endAge: () => boolean;
    beginTwilight?: () => boolean;
    getTwilightBeats?: () => import('./engine/twilight').TwilightBeats | null;
  }) => void;
  /** @internal GameView registers the Dominion lens bridge here (THR-1750). */
  _registerDominionLensBridge: (bridge: {
    set: (on: boolean) => boolean;
    get: () => DebugDominionLensResult;
    hex: (col: number, row: number) => DebugDominionHexResult | null;
  }) => void;
  /**
   * THR-1822 — the view model a screen is given, read off the same per-session cache.
   * `args` default to the screen's own (map and lens selectors), so
   * `await getView('map.agents')` returns the rows the map drew, and `getView('lens')`
   * the lens view model the map drew (off or on). `hexContents` takes
   * `{ hexKey: 'col,row' }`. Null before a game or for an unknown id.
   */
  getView: (id: string, args?: unknown) => Promise<unknown>;
  /** THR-1822 — every registered view-model selector and its invalidation class. Empty before a game. */
  listViews: () => Promise<DebugViewListing[]>;
  /** THR-1822 — cache entries and per-selector hits, misses, rebuilds and fallbacks. Null before a game. */
  getViewCacheStats: () => Promise<DebugViewCacheStats | null>;
  /** @internal GameView registers the view-model seam here (THR-1822). */
  _registerViewBridge: (bridge: {
    get: (id: string, args?: unknown) => unknown;
    list: () => DebugViewListing[];
    stats: () => DebugViewCacheStats;
  }) => void;
  /**
   * THR-1876 — the Inspector lab's reading (`?view=inspector-lab` only; null elsewhere): the
   * tier it draws, and per cell the page kind, size, subject key, the sections shown, the
   * Connections groups folded to fit, what the size hides that a wider one shows, and
   * whether anything overflows sideways or leaks a raw id or numeral.
   *
   *   await window.__DEBUG.getInspectorLab()
   */
  getInspectorLab: () => Promise<DebugInspectorLabResult | null>;
  /**
   * THR-1911 — the Inspector in the game: open, size, pin, the subject and history, and
   * what its page shows. Null before a game is running.
   *
   *   await window.__DEBUG.openInInspector('faction', 'faction_0')
   *   await window.__DEBUG.getInspectorState()   // { open: true, size: 'wide', … }
   */
  getInspectorState: () => Promise<DebugInspectorState | null>;
  /**
   * THR-1911 — open a world ref through the router, as a link would (`card` opens at the
   * kind's `opensAt`; `sheet` opens wide). Resolves false before a game is running.
   */
  openInInspector: (kind: string, id: string, mode?: 'card' | 'sheet') => Promise<boolean>;
  /**
   * THR-1914 — the card armed from the hand and every target it lights, on the map and in
   * the Inspector. Null while nothing is armed.
   *
   *   await window.__DEBUG.armCard('whisper_insight')
   *   await window.__DEBUG.getArmedTargets()   // { cardName: 'Illuminating Whisper', lit: [...] }
   */
  getArmedTargets: () => Promise<DebugArmedTargets | null>;
  /** THR-1914 — arm a hand card as a press would (a second press disarms). False when it is not in the hand. */
  armCard: (actionId: string) => Promise<boolean>;
  /** THR-1914 — choose a target for the armed card as a map click would; never casts. */
  chooseArmedTarget: (kind: string, id: string) => Promise<{ staged: string | null; note: string | null } | null>;
  /** THR-1914 — cast the armed card on its chosen target (the commit line's cast button). */
  castArmed: () => Promise<{ cast: boolean; reason: string | null }>;
  /** THR-1914 — put the armed card down (Esc). */
  disarmCard: () => Promise<boolean>;
  /** @internal GameView registers the arming levers here (THR-1914). */
  _registerArmedBridge: (bridge: DebugArmedBridge | null) => void;
  /** @internal GameView registers the Inspector bridge here (THR-1911). */
  _registerInspectorBridge: (bridge: { getState: () => DebugInspectorState; open: (kind: string, id: string, mode?: 'card' | 'sheet') => boolean } | null) => void;
  /** @internal The Inspector lab registers its reading here (THR-1876). */
  _registerInspectorLabBridge: (bridge: (() => DebugInspectorLabResult) | null) => void;
  /** THR-1748 — how many top-level places stand in each Dominion band. Null before a game is running. */
  getDominionCensus: () => Promise<Record<'hostile' | 'foreign' | 'touched' | 'held' | 'sovereign', number> | null>;
  /** THR-1748 — the god's power factor, its baseline and the attunement marks crossed per bought sphere. Null before a game is running. */
  getGodPower: () => Promise<DebugGodPowerResult | null>;
  /** THR-554 — list the eight reach signatures, their run-unlock status, and the ascendant's primary-sphere multiplier. */
  listSignatures: () => Promise<DebugListSignaturesResult>;
  /** THR-554 — grant a reach signature's unlock + materialize a minimal on-map footprint (engine-backed reaches only). */
  fireSignature: (reach: string) => Promise<DebugFireSignatureResult>;

  /** THR-490 — Prose-quality audit over the static authored-content library.
   *  Returns the full batch report ({ entries, summary, bottomTail, marqueeEntries }).
   *  Pure + deterministic; independent of any live session. */
  proseQualityReport: () => Promise<import('./engine/content-eval/proseQualityScore').ProseQualityBatchResult>;
  /** THR-490 — Score a single authored entry by exact id or partial-id match.
   *  Returns the entry's ProseQualityResult, or { error } if no entry matches. */
  scoreProseEntry: (entryId: string) => Promise<import('./engine/content-eval/proseQualityScore').ProseQualityResult | { error: string }>;

  /** THR-659 — Orphaned action-card inspector. Reports player-castable templates that no
   *  run can ever surface (neither starter, static beat grant, nor dynamic reach signature).
   *  Pure + deterministic; independent of any live session. */
  listUnreachableActions: () => Promise<import('./engine/content-eval/unreachableActions').UnreachableActionReport>;

  /** THR-773 — The nudge hand for an agent's active (or most-recent) unified action step.
   *  Returns every authored card partitioned playable / dimmed / hidden, the committed
   *  ids, the single active rider, the trait variants in force, and the named forecast
   *  modifiers (`nudge:<id>` / `trait:<id>`) the committed hand contributes.
   *
   *  `attended` reports whether the action sits at the `story_beat` tier — the scope rule
   *  is that nudges exist ONLY in the attended encounter, so an authored hand on a
   *  background action is inert by design, not by bug.
   *
   *  Agent matching (THR-893): the same resolver the spawners use — `@hero`, `@avatar`,
   *  `@ascendant`, then exact id, id prefix, case-insensitive partial name.
   *
   *  Action choice (THR-893): pass `actionId` (e.g. the `actionId` a spawn returned) to
   *  read exactly that action. Without it, reads the newest unresolved action whose
   *  notification is open (the encounter on screen), else the newest unresolved, else the
   *  newest of any state — never merely the first unresolved one.
   *
   *  Read-only. `{ error }` when no live state / no matching actor / no action / no template. */
  getEncounterNudges: (agentRef: string, actionId?: string) => Promise<
    | { error: string }
    | {
      actionId: string;
      templateId: string;
      stepIndex: number;
      attended: boolean;
      /** `cost` is the effective price the stage shows and the commit charges (THR-2201:
       *  scaled by `NUDGE_ESSENCE_COST_SCALE`, discounted only on `homeSpheres`);
       *  `authoredCost` is the number written on the card's content. */
      playable: Array<{ id: string; name: string; cost: number; authoredCost: number; rider: string | null }>;
      /**
       * THR-2206 — `shortSphere`: on a card dimmed for want of essence, the pool
       * the card's greyed reason names (its own sphere, or the god's primary for a
       * sphere-less card); null otherwise, or on a run with no primary.
       */
      dimmed: Array<{ id: string; name: string; cost: number; authoredCost: number; blocked: string | null; shortSphere: string | null }>;
      hidden: string[];
      activeNudges: string[];
      activeRider?: string | null;
      committedCost?: number;
      /** THR-2201 — the god's own (bought) spheres, primary first: the discount list and
       *  the only pools a sphere-less card is paid from. */
      homeSpheres?: string[];
      traitVariants?: Array<{ traitId: string; factorLine: string }>;
      modifiers: Array<{ source: string; delta: number }>;
      modifierTotal: number;
    }
  >;

  /** THR-868 — Where the Meet-The-First flow is, and what its tests resolved to.
   *
   *  The only bridge method that does **not** read `GameState`: the meeting runs before
   *  the candidate exists as a graph node, so `MeetTheFirstFlow` publishes a snapshot to
   *  a module-local store on each beat transition and clears it on unmount.
   *
   *  Resolves `null` when no meeting is on screen. During a meeting,
   *  `usingFormativeTests: false` means every drawn template is unconverted and the
   *  legacy choice scene is showing — a real state during the THR-868 rollout, not a
   *  fault. `convertedCount` is how many of `dilemmaIds` carried a `test`.
   *
   *  *Why* those dilemmas were dealt is a different question, answered elsewhere: the
   *  resonance scoring behind the deal persists as `meetingChoiceRecord.dilemmaSelection`
   *  on the thread edge once the meeting completes (THR-1213 slice 2) — hunger, per-slot
   *  score, pool size, and whether the anti-resonance valve fired. Selection is flow-time,
   *  not tick-loop, so that record is the inspectability channel in place of a trace.
   *
   *  **Async** (`await` it) — the bridge has no static imports, so the store module is
   *  pulled in on call. An unawaited call logs a Promise. */
  getMeetingState: () => Promise<
    | null
    | {
      beat: 'sensing' | 'testing' | 'spark' | 'bond';
      candidateName?: string;
      dilemmaIds: string[];
      convertedCount: number;
      usingFormativeTests: boolean;
      formativeOutcomes: Array<{
        templateId: string;
        band: string;
        writtenPole: 'a' | 'b';
        netLean: 'a' | 'b' | 'none';
        shift: number;
        playedNudgeIds: string[];
        /** THR-1714 — forecast tier with no cards, and with the played hand. */
        baseForecastTier?: 'doomed' | 'perilous' | 'uncertain' | 'favorable' | 'fated';
        handForecastTier?: 'doomed' | 'perilous' | 'uncertain' | 'favorable' | 'fated';
        /** THR-1714 — the fate line the reveal showed, `${leanState}.${fateAnswer}`. */
        fateLineKey: string;
      }>;
      bondOutcome?: {
        band: string;
        reception: string;
        playedNudgeIds: string[];
      };
    }
  >;

  /** THR-1605 — The opening: has the player met The First, and where did the meeting happen.
   *
   *  - `firstBonded` — the ascendant holds a `thread` edge at `the_first` (`isFirstBonded`).
   *  - `openingBeatResolved` — spine Beat 0 ("Reach Down") is in the beat history; the
   *    meeting auto-trigger waits on it. `true` when the world has no beat state at all.
   *  - `meetingAutoTriggered` — the one-shot auto-trigger has fired.
   *  - `meetingLocationId` — the settlement `pickMeetingLocation` chose (or the avatar's own
   *    location on the fallback path); `null` until the trigger fires, then stays set.
   *
   *  - `doomWokeAtTick` — THR-1646 (S2): the tick the doom clock woke at the bond; `null`
   *    while it sleeps. A clock that predates the field reads `0`.
   *  - `doomFloorMetAtTick` — the first tick the Unmaking may begin
   *    (`doomWokeAtTick + DOOM_MIN_RUN_TICKS_AFTER_BOND`); `null` while the clock sleeps.
   *  - `doomCurrentTick` — `doomClock.currentTick`; stays `0` until the bond.
   *
   *  - `playerActCount` — THR-1647 (S4): the player's own acts so far (casts, avatar move
   *    commands, Follows); `0` on a world that predates the field.
   *  - `nextSpineBeat` — the spine gift the director will offer next; `null` once the spine
   *    is exhausted.
   *  - `spineGateBlockedBy` — why that gift is held: `min_turn` (its authored turn has not
   *    come), `first_not_bonded`, `min_gap` (`BEAT_MIN_GAP` since the last gift),
   *    `awaiting_player_act` (no act since the last gift and `SPINE_IDLE_FALLBACK_TICKS`
   *    not yet run). `null` when it may be offered now, or when the spine is exhausted.
   *    A gift already pending on screen is not "held" — read `beatSchedule().pending`.
   *
   *  - `arrivalBeatOffered` — THR-1716: the opening beat ("Reach Down") was offered at
   *    arrival, before any tick (an unbonded First). `false` on the pre-bonded dev routes.
   *  - `clockEverRan` — THR-1716: the clock has run at least once this session (Play, Space,
   *    the bond's "Let them walk.", or a debug tick). While `false` and nothing holds the
   *    clock, the Play control shows the first-run prompt.
   *
   *  Resolves `{ error }` with no live game state.
   *
   *  **Async** (`await` it). */
  getOpeningState: () => Promise<
    | { error: string }
    | {
      firstBonded: boolean;
      meetTheFirstAvailable: boolean;
      openingBeatResolved: boolean;
      meetingAutoTriggered: boolean;
      meetingLocationId: string | null;
      doomWokeAtTick: number | null;
      doomFloorMetAtTick: number | null;
      doomCurrentTick: number;
      /** THR-1774 — the doom this world drew at its making, or was pinned to (`?seeded` / `?firstunmet` → `breach`; `?doom=`). */
      doomArchetype: import('./types/doomClock').DoomClockArchetype;
      playerActCount: number;
      nextSpineBeat: string | null;
      spineGateBlockedBy: 'min_turn' | 'first_not_bonded' | 'min_gap' | 'awaiting_player_act' | null;
      arrivalBeatOffered: boolean;
      clockEverRan: boolean;
    }
  >;

  /** THR-1837 — the god's screen fills one gift at a time.
   *
   *  - `staged` — this session arrived with The First unbonded, so the post-bond screen
   *    is staged. `false` on the pre-bonded dev routes (`?seeded`, `?spawn=`, warm starts)
   *    and in the CLI: every row then reads `not_staged`.
   *  - `showAll` — the player's "Show every panel" setting.
   *  - `rows[surface]` — whether each dashboard surface in `OPENING_REVEAL_TABLE` shows
   *    and why: `at_bond`, `gift:<beatId>`, `waiting:<beatId>`, `first_chapter`,
   *    `waiting:first_chapter`, `ceiling` (200 ticks after the bond), `spine_done`,
   *    `pre_bond`, `not_staged`, `no_beat_state`, `unknown_beat`. Live values: the
   *    screen latches a surface once shown, so a `revealed: true` row never hides again.
   *  - `direction` — the standing top-bar line: `show` until The First's first
   *    non-routine post-bond chapter resolves; `mode` `chapter_waiting` while one of hers
   *    is open (its id in `chapterActionId`), else `let_time_run`.
   *  - THR-2060 — `queued`: rows whose trigger fired but which have not arrived yet
   *    (reason `waiting:queue`), in table order; an arrived row reads `queued` with its
   *    trigger in `readyReason`. `ledger`: `{ arrived: surface → tick, lastArrivalTick }`,
   *    one arrival per closed First chapter (pairs share a tick: Reaches + Dominion).
   *    `rival_acted`, `waiting:rival_acted` and `waiting:ceiling` are new reasons. The
   *    selector fallback (no screen mounted) has no ledger and an empty `queued`.
   *
   *  Resolves `{ error }` with no live game state. **Async** (`await` it). */
  getOpeningReveal: () => Promise<{ error: string } | import('./engine/openingReveal').OpeningReveal>;
  /**
   * THR-1986 — the first-use captions: which show now (at most two, table order),
   * which the player dismissed (remembered, Law 51), and which wait for a slot.
   * **Async** (`await` it).
   */
  getFirstUseCaptions: () => Promise<{ visible: string[]; dismissed: string[]; queued: string[] }>;
  /**
   * THR-1982 — The First's trade, as the bond (or the dev seed) wrote it: the role
   * every role reader sees and the word the player reads. `null` before the bond,
   * or for a First from a save that predates the trade. **Async** (`await` it).
   */
  getFirstTrade: () => Promise<{ role: import('./types/npc').NpcRole; word: string } | null>;
  /**
   * THR-1988 — the path the god chose for The First on "What will they become?": the
   * spark vision's id, its title ("Warden of the walls") and the Reach it strengthened.
   * `null` before the bond, or for a First with no meeting record (the `?seeded` dev
   * route). **Async** (`await` it).
   */
  getFirstPath: () => Promise<import('./engine/firstPath').FirstPath | null>;
  /** The people the First's scenes cast who could be bound next, best first (`roadCompanions.ts`). */
  getRoadCompanions: (max?: number) => Promise<import('./engine/roadCompanions').CompanionCandidate[]>;
  /** Why the offer of new mortals is or is not due, and what holds the beat slot now. */
  getCompanionOfferStatus: () => Promise<(Omit<import('./engine/roadCompanions').CompanionOfferStatus, 'candidates'> & {
    candidates: string[]; tick: number; pendingBeatId: string | null; pendingSince: number | null; spineCursor: number | null; lastBeatTurn: number | null;
  }) | null>;
  /**
   * THR-2068 — dev-only: stamp a spark vision onto The First's thread (`meetingChoiceRecord
   * .sparkVisionId`), so the `?seeded` route can show the path lean and God's Will's
   * "Fits the …" line. Returns the resolved path, or `null` (no First, unknown vision).
   * **Async** (`await` it).
   */
  setFirstPath: (visionId: string) => Promise<import('./engine/firstPath').FirstPath | null>;
  /** THR-1986 — forget every caption dismissal, for repeat captures. **Async**. */
  resetFirstUseCaptions: () => Promise<void>;

  /** THR-1632 — faith and politics at game start.
   *
   *  `scenario` is the resolved world scenario block the world was made with (`null` on
   *  a save that predates it). The rest is `selectWorldScenarioCensus` over the live
   *  graph: one row per Temple congregation (culture, venerated sphere, seat, halls, halls
   *  off its heartland — expected 0 — and whether a pilgrim route runs to the seat); holy
   *  places per living culture's heartland; fringe settlements (and fringe links on
   *  non-settlements — expected 0); cultureless settlements; town guilds labelled;
   *  unheld hamlet-and-up settlements; and `sacred_route` edges.
   *
   *  Resolves `{ error }` with no live game state. **Async** (`await` it). */
  getWorldScenario: () => Promise<
    | { error: string }
    | ({ scenario: import('./data/world-scenario').WorldScenario | null }
      & import('./engine/worldScenarioCensus').WorldScenarioCensus)
  >;

  /** THR-1660 — every pilgrim way (`sacred_route`, congregation → settlement) whose two
   *  ends still stand, sorted by edge id: the rows `selectPilgrimWays` returns — the same
   *  read the Location sheet's *Pilgrims come here* line and the Faction sheet's *Pilgrim
   *  ways to* line use — plus each end's name. `origin` is `'worldgen'` for the seeded
   *  way to each congregation's seat, `'undertaking'` for one a mortal consecrated (with
   *  its `projectId`), `'legacy'` when the writer left none.
   *
   *  Resolves `{ error }` with no live game state. **Async** (`await` it). */
  getPilgrimWays: () => Promise<
    | { error: string }
    | Array<import('./engine/pilgrimWays').PilgrimWayRow & { congregationName: string | null; siteName: string | null }>
  >;

  /** THR-1030 — What the `?outcome=<band>` review pin actually produced.
   *
   *  Resolves `null` when no pin is armed. `{ ..., status: 'pending' }` means a pin is
   *  armed but the template has not resolved yet.
   *
   *  Read `status` before trusting the ending on screen — this is the field that keeps
   *  the lever from laundering the very defect it exists to find:
   *  - `band_rendered` — the authored band for the requested outcome is on screen.
   *  - `unauthored_band` — the encounter ended where you asked, but **no variant
   *    authors that band**, so the base ending is showing under the band's name.
   *  - `outcome_diverged` — the steps were pinned but the action aggregated to a
   *    different action-level outcome. A pinned `near_miss` always diverges (it has no
   *    `UnifiedActionOutcome` counterpart); a pinned `failure` diverges unless the
   *    step's `failBehavior` is `fail_action`.
   *  - `no_aftermath_config` — the template authors no aftermath at all.
   *
   *  `authoredBands` lists every action outcome any variant of the template authors a
   *  band for — the quickest way to see which bands are worth asking for.
   *
   *  **Async** (`await` it) — the bridge has no static imports, so the pin module is
   *  pulled in on call. An unawaited call logs a Promise, not the verdict. */
  /** THR-1571 — every mortal who knows or wields a spell. `source` is the first
   *  edge's (`'seeded'` for worldgen's seeded knowing, `'learn_spell'` for study).
   *  Spell ids are definition-node ids (`power.spell.<templateId>`). THR-1671: a lair's
   *  elite lists here too, wielding `power.innate.<family>` with `source: 'innate'`.
   *  Synchronous. */
  getSpellHolders: () => ReadonlyArray<{
    readonly actorId: string;
    readonly name: string;
    readonly wielded: readonly string[];
    readonly known: readonly string[];
    readonly source: string;
    /** THR-1572 — the tradition on a library-seeded or library-learned `knows_spell` edge. */
    readonly tradition?: string;
    /** THR-1672 — every `knows_spell` edge with its provenance: `source` (`'divine'`,
     *  `'tome'`, …), the teaching god's id (`grantedBy`) or the book's id (`viaItemId`). */
    readonly grants: ReadonlyArray<{ readonly spellId: string; readonly source: string; readonly grantedBy?: string; readonly viaItemId?: string }>;
  }>;
  /** THR-1672 — the god teaches a mortal a spell, gates bypassed (debug). Picks as the
   *  Teach a Spell card would — the god's spheres, then the mortal's tradition — unless
   *  `spellId` names one (`hollow_crown` or `spell_hollow_crown`). A dark spell charges
   *  the god doom and detection, as the card does. **Async** — `await` it. */
  teachSpell: (agentQuery?: string, spellId?: string) => Promise<
    | { readonly ok: true; readonly agentId: string; readonly spellId?: string; readonly spellName?: string; readonly dark: boolean; readonly wielded: boolean }
    | { readonly ok: false; readonly reason: string }
  >;
  /** THR-1672 — hand a mortal a reward book through `instantiateReward` so the teaching
   *  hook runs for real (default `reward_tomes_scrolls_veilscript_fragment`).
   *  `taughtSpellName` is set when the book taught them. **Async** — `await` it. */
  giveTome: (agentQuery?: string, templateId?: string) => Promise<
    | { readonly ok: true; readonly agentId: string; readonly itemId: string; readonly itemName: string; readonly taughtSpellName?: string }
    | { readonly ok: false; readonly reason: string }
  >;
  /** THR-1572 — every tradition library this world built, each spell with its holder
   *  count (`has_trait` bearers). Spell ids are template ids (`spell_gen_holy_1_0`), the
   *  form `?spell=` accepts. Empty before the world exists. **Async** — `await` it. */
  getSpellLibraries: () => Promise<ReadonlyArray<{
    readonly traditionId: string;
    readonly name: string;
    readonly spells: ReadonlyArray<{
      readonly id: string;
      readonly name: string;
      readonly tier: number;
      readonly agency: string;
      readonly arena: string;
      readonly priceLayer: string;
      readonly coreId: string;
      readonly holders: number;
    }>;
  }>>;
  /** THR-1572 — generate one spell without minting it: `tradition` is `magic.holy` or
   *  `holy`, `tier` 1–4; `slot`/`agency`/`arena` default to that tier's planned library
   *  slot, `seed` to the live world's. Returns the template, provenance, the sheet's words
   *  and the validator's problems (`[]` = honest). **Async** — `await` it. */
  previewGeneratedSpell: (opts: { tradition: string; tier: number; slot?: number; seed?: number; agency?: string; arena?: string }) => Promise<
    | { readonly error: string }
    | {
      readonly spell: { readonly id: string; readonly name: string; readonly tier: number; readonly agency?: string; readonly arena?: string };
      readonly provenance: { readonly traditionId: string; readonly coreId: string; readonly priceLayer: string; readonly seedKey: string };
      readonly words: { readonly does: string; readonly costs: string; readonly wrong: string };
      readonly problems: readonly string[];
    }
  >;
  /** THR-1571 — run one cast through `resolveCast` (the only cast path). `spell` is a
   *  template id (`spell_veilwalk`, or `veilwalk`); `band` is one of the six step
   *  outcomes and defaults to `success` — the band *is* the roll, no die is thrown.
   *  Writes to the live graph: a landed Veilwalk moves the caster, strain lands as
   *  `condition.strained.<reach>`. Returns the `CastResult` (`landed`, `applied`,
   *  `backlash`, `paid`, `writes`, `refused`). **Async** — `await` it. */
  castSpell: (opts: { caster: string; spell: string; band?: string; target?: string }) => Promise<
    | { readonly error: string }
    | {
      readonly landed: boolean;
      readonly applied: readonly { readonly type: string }[];
      readonly backlash?: { readonly effect: { readonly type: string }; readonly narrative?: string };
      readonly paid: readonly { readonly type: string }[];
      readonly soulPrice?: number;
      readonly writes: readonly { readonly kind: string; readonly actorId: string; readonly ref: string; readonly fromBacklash?: boolean }[];
      readonly refused?: string;
    }
  >;
  /** THR-1670 — the step cast (power runtime S2) for one action. `recorded` is the
   *  action's `stepCasts` map (step index → record: `decision` cast/declined, the
   *  `casterId`, `spellId`, `threshold`, `preCardProbability`, `declinedReason`, and
   *  for a resolved cast `band`, `landed`, `writes`, `prose`, `backlashProse`).
   *  `pending` is the pure decision the current step would make right now — what
   *  the forecast is showing — or null. Defaults to the newest unresolved action
   *  whose actor wields a deliberate spell (the `?spell=` review), else the newest
   *  action carrying a cast record.
   *  **Async** — `await` it. */
  getStepCast: (actionId?: string) => Promise<
    | { readonly error: string }
    | {
      readonly actionId: string;
      readonly templateId: string;
      readonly actorId: string;
      readonly currentStep: number;
      readonly resolved: boolean;
      readonly stepOutcomes: readonly string[];
      readonly recorded: Readonly<Record<number, import('./types/unifiedAction').StepCastRecord>>;
      readonly pending: import('./types/unifiedAction').StepCastRecord | null;
    }
  >;
  /** THR-1727 — the encounter's stakes line as built (`line`) and as the veil renders it
   *  (`rendered`, null when no stakes line is mounted). No argument: the encounter behind
   *  the newest open notification. With `actionId`: that action, and its `resultLine` once
   *  resolved (archived actions read the Chapter Record). `hasStakes` is false for a
   *  template that authors no `stakes` (the veil then shows its description).
   *  **Async** — `await` it. */
  getEncounterStakes: (actionId?: string) => Promise<
    | null
    | {
      readonly actionId?: string;
      readonly templateId: string | null;
      readonly line: string | null;
      readonly leadSource?: 'choice' | 'mission' | 'chance' | 'divine' | 'none' | null;
      readonly fallback?: string | null;
      readonly stamped?: boolean;
      readonly stakesContext?: import('./types/encounterStakes').StakesContext | null;
      readonly resultLine?: string | null;
      readonly armKey?: string | null;
      readonly rendered: string | null;
      readonly hasStakes: boolean;
      readonly archived?: boolean;
      readonly reason?: string;
    }
  >;
  /**
   * The threading rite (THR-1644 S1): the rite waiting for its surface, the queue
   * behind it, how many mortals the god has ever threaded, and the god's most
   * recent rite (shape, ordinal, reception, mark). `null` with no live game.
   */
  getThreadingRite: () => Promise<import('./engine/threadingRiteQueue').ThreadingRiteSnapshot | null>;
  /**
   * THR-1754 — thread `agentId` through the real Mortal Thread card path and tick
   * (one at a time, at most `maxTicks`, default 8) until its rite is pending, so
   * the `ThreadingRite` surface opens. `opened: false` when the card failed or no
   * rite came due; `snapshot` is `getThreadingRite()` at the end.
   */
  openThreadingRite: (agentId: string, maxTicks?: number) => Promise<{
    readonly opened: boolean;
    readonly ticks: number;
    readonly message: string;
    readonly snapshot: import('./engine/threadingRiteQueue').ThreadingRiteSnapshot | null;
  }>;
  getOutcomePinVerdict: () => Promise<
    | null
    | { readonly templateId: string; readonly band: string; readonly status: 'pending' }
    | {
      readonly templateId: string;
      readonly requestedBand: 'critical_success' | 'success' | 'success_at_cost' | 'near_miss' | 'failure' | 'critical_failure';
      readonly actualOutcome: string;
      readonly status: 'band_rendered' | 'unauthored_band' | 'outcome_diverged' | 'no_aftermath_config';
      /** The aftermath path the action resolved on — a `variants` key, or `'fallback'` (THR-1509). */
      readonly variantKey: string;
      /** Bands authored on `variantKey` — the path on screen. The verdict is judged against THIS list (THR-1509). */
      readonly authoredBands: readonly string[];
      /** Bands authored anywhere on the template. A band here but not in `authoredBands` is on another arm of the fork. */
      readonly templateBands: readonly string[];
      readonly message: string;
    }
  >;

  // ── Fight review levers (THR-1543, fight block FB7) ─────────────────────

  /** A fight's own state: `action.fightState` (result, clock, exchanges, wounds,
   *  blows, momentum, advantages with `spent`, forks, `endReason`, the ending
   *  records) plus where the action stands. `fightState` is `null` before the nerve
   *  step resolves. Synchronous. Returns `{ error }` for an unknown action id. */
  getFightState: (actionId: string) =>
    | { readonly error: string }
    | {
      readonly actionId: string;
      readonly templateId: string;
      readonly fighterId: string;
      readonly opponentId: string | null;
      readonly currentStep: number;
      readonly resolved: boolean;
      readonly outcome: string | null;
      readonly stepOutcomes: readonly string[];
      readonly fightState: import('./types/fight').FightState | null;
      /** THR-1556 — `agent` on a duel, `npc` on a one-roller fight, null before the nerve step. */
      readonly fightMode: import('./types/fight').FightMode | null;
      /** THR-1556 — a duel's own-side clock (the opponent's blows); null on an NPC-mode fight. */
      readonly fighterClockSize: number | null;
      readonly fighterClockNow: number | null;
      /** THR-1556 — the opponent's synthesized band per step, nerve first; null on an NPC-mode fight. */
      readonly opponentBands: readonly string[] | null;
      /** THR-1556 — how the opponent lost (`clock` / `struck_down` / `yielded` / `routed`), or null. */
      readonly opponentLoss: import('./types/fight').FightOpponentLoss | null;
      /** THR-1548 — what the ending left on the fighter: `face`, `scarWritten`,
       *  `grudgeWritten`, `humiliation?`, `killRoll?` (present exactly when a kill draw
       *  was taken), `guard?` (`the_first` / `avatar` / `warded`), `drift?`. Null until
       *  the fight has ended. The whole audit trail of an ending. */
      readonly ending: import('./types/fight').FightEndingRecord | null;
      /** THR-1557 — a duel's other side (null on an NPC-mode fight or before the end):
       *  the opponent's `face` (`spared` / `mauled` / `slain` when beaten, `yielded_to_mortal`,
       *  `routed`, `overcome_mortal` when they won), and `mercy` — the victor's fork
       *  (`pole`, `profileLean`, `cardLean`, `decidedBy`) — on whichever side was beaten. */
      readonly opponentEnding: import('./types/fight').FightEndingRecord | null;
    };

  /** THR-1551 (fight on screen F2) — the opponent header the veil renders for this
   *  action's current fight step: `name` (never "an unknown foe" on a review route),
   *  `opponentId`, `linkable`, `visualKind` (`monster` / `agent`), `stepLabel`
   *  ("Facing it", "First exchange" …), the card `sentence` / `sentenceText` (Law 16),
   *  `clock` (`{ size, filled, word, wordTooltipId, ariaLabel }` — the word matches
   *  `getFightState`'s `clockNow` once the fight exists, else the card's recovered
   *  clock), `fighterClock` on a duel, and `line` (the watched view's compact form).
   *  Resolves `{ header: null, currentStep }` off a fight step and `{ error }` for an
   *  unknown action. **Async.** */
  getOpponentHeaderModel: (actionId: string) => Promise<
    | import('./engine/views/stage/buildOpponentHeaderModel').OpponentHeaderModel
    | { readonly header: null; readonly currentStep: number }
    | { readonly error: string }
  >;

  /** THR-1553 (fight on screen F3) — the fight consequence chips the aftermath renders
   *  for this action, built through the veil's own adapter and filtered to the chips
   *  minted from `fightState` (id prefix `consequence-fight-chip-`). Each chip carries
   *  `category` (`scar` / `bond` / `boon` / `path`), `nounLabel`, `nounEntityId` (the
   *  anchor), `sentenceText`, and `delta` (`{ direction, count, label, word? }` — a PATH
   *  chip's `word` is the one drawn beside ◆: the clock word, `slain`, `cleared`).
   *  `{ chips: [], reason }` before the fight has ended or off a fight; `{ error }` for
   *  an unknown action. **Async.** */
  getFightChips: (actionId: string) => Promise<
    | { readonly chips: readonly import('./components/Game/encounter-stage/types').EncounterStageConsequenceChipModel[]; readonly reason?: string }
    | { readonly error: string }
  >;

  /** The opponent card a fight against this actor would read right now: Dread, Might,
   *  the card's reach overrides, clock (after lazy recovery), temper, persistence and
   *  where it was read from (`monsterState` / `derived` / `default`). Matches by id,
   *  id prefix or partial name. **Async.** */
  inspectOpponentCard: (idOrName: string) => Promise<
    | { readonly error: string }
    | { readonly opponentId: string; readonly name: string; readonly card: import('./types/fight').OpponentCard }
  >;

  /** Every lair monster in the world with its card (THR-1544, plan doc 3): id, name,
   *  lair and its tier (`major` / `legendary` / `cleared`), family, Dread, Might, clock
   *  (as stored — no lazy recovery; `inspectOpponentCard` applies that), temper (from its
   *  `trait.temper.*` edge; stubborn when none), `temperShown`, and `deceased` — slain
   *  monsters are listed too. `cardMissing: true` flags a monster node with no
   *  `monsterState` (the M1 kill criterion). Ordered by id. Resolves `[]` with no live
   *  game. **Async.** The row shape is pinned: plan docs 4 and 6 build on it.
   *  `huntedBy[]` (THR-1560, plan doc 6): the mortals with an active hunt
   *  (`cell.destroy.monster`, `work: 'hunt'`) or tracking (`cell.observe.monster`,
   *  `work: 'track'`) project on the monster, each with the door that admits them today —
   *  `blood_drawn`, `grievance`, `threat_radius`, or `motive` when only the social gate does.
   *  `apex` (THR-1698): the apex card id (`golem.colossus` / `behemoth.ancient`) when the
   *  monster grew into one as its lair went legendary (THR-1682); absent otherwise. */
  listMonsters: () => Promise<readonly import('./engine/monsters/listMonsters').ListedMonster[]>;

  /** The lair card the hex sidebar renders for one lair (plan doc 4, F1 THR-1550 + F4
   *  THR-1552): `{ lairId, lairName, monster: LairMonsterRow | null }`. `monster` is the
   *  living monster that holds the lair, else the lair's slain monster (the retained
   *  deceased elite whose `lairId` names it, latest death first) — `null` when neither
   *  resolves, and then the sidebar shows no card rather than a raw id. The row carries
   *  `name`, `deceased`, the card `sentence`/`sentenceText` (temper clause only once
   *  `temperShown`), the `clock` (`size`, `filled` — recovered at the current tick —
   *  `word`; a slain monster reads full and "slain"), and `slainBy`/`slainById` only when
   *  the monster's own sheet names the killer (`getAgentInfoCard(...).death.by`).
   *  Matches a lair (or cleared lair) node id exactly, else by name, case-insensitive:
   *  exact first, then substring, lowest id wins. Resolves `{ error }` with no live game
   *  or no match. **Async.** */
  getLairMonsterCard: (lairIdOrName: string) => Promise<
    | import('./components/Game/lair/buildLairMonsterCardModel').LairMonsterCardModel
    | { readonly error: string }
  >;

  /** The fight review lever. Moves `@hero` to the target's location, then stages
   *  `fight.lair.confront` on `@hero` against the named target — open, as The First.
   *  Use this rather than `?spawn=fight.lair.confront`, which stages the template with
   *  no named opponent.
   *   - `clockFilled` presets the target's clock through `advanceFightClock` (cause
   *     `debug`). Holds for a persistent (monster) card; a mortal's per-fight clock
   *     is cleared at fight start.
   *   - `outcome` pins the band through `setOutcomePin` — read `getOutcomePinVerdict()`.
   *   - `fighterRaw` stamps `@hero`'s raw capability in all eight reaches;
   *     `fighterConditions` lands condition traits on `@hero` (e.g.
   *     `trait.condition.terrified`). The setups for the forecast checks at the
   *     regional floor and below it.
   *  Resolves `{ success, actionId, fighterId, opponentId, message }`. **Async.** */
  spawnFight: (
    targetIdOrName: string,
    opts?: {
      readonly clockFilled?: number;
      readonly outcome?: 'critical_success' | 'success' | 'success_at_cost' | 'near_miss' | 'failure' | 'critical_failure';
      readonly fighterRaw?: number;
      readonly fighterConditions?: readonly string[];
    },
  ) => Promise<{
    readonly success: boolean;
    readonly actionId?: string;
    readonly fighterId?: string;
    readonly opponentId?: string;
    readonly message: string;
  }>;

  /** The duel review lever (THR-1556, duels plan doc § Debug inspection). Moves `b`
   *  to `a`'s location, then stages `fight.duel.grudge` with `a` as the actor and
   *  `b` as the opponent, open — an agent-mode fight where both sides roll. Read it
   *  back with `getFightState(actionId)` (`fightMode`, both clocks, `opponentBands`,
   *  `opponentLoss`). `courtPosition` threads `a` first (e.g. `the_first`).
   *  Use this rather than `?spawn=fight.duel.grudge`, which stages a duel with no
   *  named opponent. Resolves `{ success, actionId, fighterId, opponentId, message }`.
   *  **Async.** */
  spawnDuel: (
    aIdOrName: string,
    bIdOrName: string,
    opts?: { readonly courtPosition?: string },
  ) => Promise<{
    readonly success: boolean;
    readonly actionId?: string;
    readonly fighterId?: string;
    readonly opponentId?: string;
    readonly message: string;
  }>;

  /** The odds shown against the odds rolled for an action's current step (fight
   *  block §3b): the stage's attended forecast (`buildNudgePhaseModel` +
   *  `forecastWithNudges`) beside `previewStepProbability` — the roll's own
   *  derivation and step core, run dry (push priced not spent, no trace). `equal`
   *  compares the d100 thresholds. `selectedNudgeIds` selects cards on both sides;
   *  `cards` lists what the hand holds. Read-only. **Async.** */
  getFightForecastCheck: (actionId: string, selectedNudgeIds?: readonly string[]) => Promise<
    | { readonly error: string }
    | {
      readonly actionId: string;
      readonly stepIndex: number;
      readonly fightRole: 'nerve' | 'clash' | null;
      readonly reach: string;
      readonly difficulty: number;
      readonly forecastScale: string | null;
      readonly forecastWord: string;
      readonly forecastProbability: number;
      readonly forecastThreshold: number;
      readonly resolverProbability: number | null;
      readonly resolverThreshold: number | null;
      readonly equal: boolean;
      readonly selectedNudgeIds: readonly string[];
      readonly cards: readonly { readonly id: string; readonly name: string; readonly forecastDelta: number }[];
      readonly factors: readonly { readonly text: string; readonly polarity: string; readonly delta: number | null }[];
    }
  >;

  /** THR-1300 slice 2 — start an undertaking on an agent for review, through the board's
   *  own candidate helpers and start path. Bypasses exactly three generation gates
   *  (`ambition_profile`, `active_cap`, `motive_gate`), each named on the
   *  `strategic_action_started` trace as `bypassedGates` with `startedBy: 'review_lever'`,
   *  so the census excludes it. Every other refusal (reach floor, apprentice, control,
   *  remote anchor, duplicate window) still applies and comes back in `refusals`.
   *
   *  A destroy prefers a target with an owner; `targetOwned: false` means the start is a
   *  raze of nothing. `belowSpotlight: true` means the actor is not an autonomous decision
   *  actor — the undertaking exists but its checkpoints roll only when the phase visits
   *  them, and a live-proof claim on such a start is a failed claim. `band` arms
   *  `pinUndertakingBand` for the template in the same call. `@first` resolves to the
   *  bonded First. Returns `{ ok: false, reason }` rather than throwing. */
  startUndertaking: (agentRef: string, templateId: string, options?: { target?: string; band?: string }) => {
    readonly ok: boolean;
    readonly reason?: 'unknown_template' | 'unknown_actor' | 'no_target' | 'refused';
    readonly refusals?: readonly string[];
    readonly projectId?: string;
    readonly bypassedGates?: readonly string[];
    readonly belowSpotlight?: boolean;
    readonly targetOwned?: boolean;
    readonly message: string;
  };

  /** THR-1300 slice 2 — pin every checkpoint of `templateId`'s projects to `band` while
   *  set (the `?outcome=` analog for undertakings). Roll, floors and riders still run and
   *  trace; only the band is substituted, so creation effects, halts, forks and moments
   *  fire as a real resolution's would. Pass `null` to clear. Returns whether it armed. */
  pinUndertakingBand: (templateId: string | null, band?: string) => Promise<boolean>;

  /** THR-1300 slice 2 — what the pin has done. `not_reached` until a checkpoint of the
   *  template resolves; `band_landed` when it landed on a band the template authors
   *  `creationEffects` for; `no_effect_on_band` when it landed but the base checkpoint
   *  texture is on screen — do not mistake that for authored content. `null` when no pin.
   *  **Async** (`await` it) — the levers module is pulled in on call. */
  getUndertakingPinVerdict: () => Promise<{
    readonly templateId: string;
    readonly requestedBand: string;
    readonly status: 'band_landed' | 'no_effect_on_band' | 'not_reached';
    readonly landed: number;
    readonly message: string;
  } | null>;

  /** THR-1300 slice 2 — the `?forceencounters` analog for moments: while on, every
   *  followed mortal's `started` moment interrupts instead of badging. Follow scope is
   *  unchanged — an unfollowed mortal stays invisible. Headless twin of `?forcemoments`.
   *  Async — `await` it before the next `tick(n)`. */
  forceMoments: (on: boolean) => Promise<void>;

  /** THR-1212 — every `WorldRef` that resolved to nothing, newest last.
   *
   *  A reference that fails to resolve is *supposed* to fall soft: the surface draws
   *  plain text and no affordance rather than a dead link (NFP #4, Law 21). Correct,
   *  and therefore invisible — which is how THR-1165's two hollow `$cast:` sentinels
   *  survived, type-checking cleanly while naming a caravan never in the world. This
   *  is where that silence becomes readable.
   *
   *  `surface` is `'unknown'` and `tick` is `-1` when the caller resolved without
   *  supplying them — a thin record rather than none.
   *
   *  A ring buffer capped at `WORLDREF_DROP_LOG_MAX` (200), evicting **oldest** first,
   *  so a long session shows the most recent 200 drops rather than the first 200.
   *
   *  **Async** (`await` it) — the bridge has no static imports, so the resolver module
   *  is pulled in on call. An unawaited call reads as a Promise, not an array, and
   *  `.filter` on it throws. */
  getWorldRefDrops: () => Promise<readonly {
    readonly refKind: string;
    readonly id: string;
    readonly surface: string;
    readonly tick: number;
  }[]>;

  /** THR-1212 — empty the `WorldRef` drop log, to start a clean observation window.
   *
   *  Use before a `tick(n)` batch or an encounter you want to measure in isolation;
   *  without it the buffer still holds whatever the session did on the way here.
   *
   *  **Async** (`await` it) — see {@link DebugBridge.getWorldRefDrops}. */
  clearWorldRefDrops: () => Promise<void>;

  /** THR-775 — Toggle the nudge stage's **designer view**.
   *
   *  Off (the default) the encounter stage is the player surface: words only, and the
   *  `sphere_locked` / `unlock_missing` / `trait_missing` cards are withheld. On, the
   *  same stage additionally renders the difficulty value, the forecast probability,
   *  each card's forecast delta and rider, and the withheld list with its reasons.
   *
   *  Same store the DebugPanel's Nudges tab writes — flipping either moves both.
   *  Returns the state actually in force after the write. */
  setNudgeDesignerView: (enabled: boolean) => Promise<boolean>;

  /** THR-775 — Current designer-view state, without changing it. */
  isNudgeDesignerView: () => Promise<boolean>;

  /** THR-773 — Every mortal currently in the broken state, with ticks-broken each.
   *
   *  The measurement hook for the plan's pacing falsifier (">5% of living mortals
   *  simultaneously broken, or median ticks-broken outside 84–168"): read `brokenShare`
   *  and the `ticksBroken` distribution off a long headless run.
   *
   *  `gateEnabled` mirrors `BROKEN_GATE_ENABLED`. It ships **false**, and the state
   *  accrues regardless — so a populated `agents` list does NOT mean the candidacy
   *  exclusion and drift pull are live. Read the flag, not the list length. */
  getBrokenAgents: () => Promise<
    | { error: string }
    | {
      tick: number;
      gateEnabled: boolean;
      brokenCount: number;
      livingActorCount: number;
      brokenShare: number;
      agents: Array<{
        id: string;
        name: string;
        ratio: number;
        state: import('./types/resolution').QuintessenceThresholdState;
        ticksBroken: number;
      }>;
    }
  >;

  /**
   * THR-66 — List active/terminal rival schemes across all rivals.
   *
   * THR-2185: each row also carries its rival's temper (`hostility`), the latest rise's
   * cause (`hostilityCause`, undefined before the first rise) and the last place its
   * probe landed (`lastPressed`). Synchronous.
   */
  getRivalSchemes: () => Array<{
    rivalId: string;
    compositionId: string;
    family: string;
    phase: string;
    escalationTier: number;
    status: 'active' | 'completed' | 'failed';
    hostility: number;
    hostilityCause?: import('./types/rival').RivalHostilityCause;
    lastPressed?: { placeId: string; tick: number };
  }>;
  /**
   * THR-621 — What each rival is bleeding out of the player's essence sources.
   *
   * One row per rival (including rivals draining nothing, so absence is visible).
   * `drainedEssence` is the cumulative essence redirected off the player's
   * portfolio to that rival — the ledger behind "income redirects to the rival",
   * since rivals are not graph nodes and hold no pool of their own. `sources`
   * lists the host nodes it currently contests or has desecrated; a row with
   * `desecrated: true` yields the player nothing until reclaimed.
   *
   * Synchronous — safe to read directly, no `await`.
   */
  getRivalSourceDrains: () => Array<{
    rivalId: string;
    rivalName: string;
    drainedEssence: number;
    sources: Array<{
      hostId: string;
      hostName: string;
      kind: string;
      tier: string;
      desecrated: boolean;
    }>;
  }>;
  /** THR-66 — Force-launch a rival scheme for QA. Accepts rival id, id prefix, or partial name,
   *  and a family id (`corruptive` | `territorial` | `economic` | `profane`). Mutates live state; engine picks it up next tick. */
  forceRivalScheme: (rivalName: string, family: string) => Promise<{
    success: boolean;
    message: string;
    rivalId?: string;
    rivalName?: string;
    family?: string;
    compositionId?: string;
  }>;

  /** THR-430 — Schism inspection: list pending schisms in the live game state. */
  schism: {
    list: () => ReadonlyArray<{
      factionId: string;
      factionName: string;
      plantedTick?: number;
      resolutionTick: number;
      ticksRemaining: number;
      actorAgentId?: string;
      baselineCohesion?: number;
    }>;
  };

  /** THR-614 (war seam 3) — Headless readout of active armies (ground-truth graph
   *  read; no monster-faction filter). Companion to the DebugPanel "Armies" tab. */
  getArmies: () => Array<{
    id: string;
    name: string;
    faction: string | null;
    factionId: string | null;
    commander: string | null;
    location: string | null;
    locationId: string | null;
    size: 'warband' | 'regiment' | 'host';
    headcount: number;
    cohesion: number;
    cohesionMax: number;
    cohesionPct: number;
    objective: {
      type: 'raid' | 'conquer' | 'defend' | 'intercept' | 'reinforce_siege';
      targetNodeId: string;
      targetName: string | null;
    } | null;
    raisedTick: number;
    ticksActive: number;
    maintenanceCost: number;
    /**
     * THR-626 — provisioning state from the supply web. `supplyTier` is the read
     * surface every non-debug surface uses; `supply`/`supplyMax` are the raw
     * larder, exposed here because debug is where numbers belong. An army the
     * supply phase has not scanned yet reads `'supplied'` with null scalars —
     * never provisioned is not the same as starving.
     */
    supplyTier: 'supplied' | 'strained' | 'starving';
    supply: number | null;
    supplyMax: number | null;
    /** Location currently provisioning this army; null when the line is cut. */
    supplyHostId: string | null;
    supplyHost: string | null;
    /** Conduit hops to that host; null when cut off. */
    supplyHops: number | null;
    /**
     * THR-1438 — the mortals who have scouted this army, by name, sorted.
     *
     * Written by `observe × Army`, which records its intelligence on the **scout**
     * (`strategicIntelligence`, keyed `army_<armyId>`) and makes them familiar with
     * where the host stands. An empty array is a real answer — nobody has looked —
     * and is not the same as an army the scouting cell cannot reach.
     */
    scoutedBy: string[];
  }>;

  /**
   * THR-74 — Headless readout of companies (the group layer). Ground-truth graph
   * read, mirroring `getArmies()`. Includes **disbanded** companies so dissolution
   * is inspectable; filter on `groupStatus` for the live set.
   *
   * `cohesion` is the raw number (debug is where numbers belong); `cohesionState`
   * is the ladder player-facing surfaces render instead.
   */
  getGroups: () => Promise<Array<{
    id: string;
    name: string;
    groupType: string;
    groupStatus: string;
    cohesion: number;
    cohesionState: 'bound' | 'holding' | 'frayed' | 'breaking';
    leader: string | null;
    leaderId: string | null;
    members: Array<{ id: string; name: string; role: string }>;
    /** Derived from the leader — companies carry no `located_at` edge of their own. */
    position: string | null;
    positionId: string | null;
    destinationId: string | null;
    blessedUntilTick: number | null;
    /** THR-732 — Reunite window; set only on disbanded companies. */
    reuniteUntilTick: number | null;
    reuniteSphereFlavor: string | null;
    /** THR-732 — Sunder window; set only on active companies. Independent of blessed. */
    sunderedUntilTick: number | null;
    formedAtTick: number | null;
    ticksActive: number;
    disbandedAtTick: number | null;
    dissolutionReason: string | null;
    /** THR-731 — set only on NPC bands; null on player-facing companies. */
    bandRole: 'raider' | 'defender' | null;
    bandFactionId: string | null;
  }>>;

  /** THR-614 (war seam 3) — Headless readout of active battles/sieges. */
  getBattles: () => Array<{
    id: string;
    name: string;
    battleType: 'field_battle' | 'siege';
    momentum: number;
    resolutionThreshold: number;
    leader: 'attacker' | 'defender' | 'even';
    startedTick: number;
    ticksElapsed: number;
    attackerArmyId: string;
    defenderArmyId: string;
    settlementId: string | null;
    spotlightCount: number;
  }>;

  /**
   * THR-1564 — The war news: every line `reportWar` wrote (id prefix `evt_war_`), from
   * this tick's events, the rolling 100-entry `recentEvents` buffer and the chronicle,
   * sorted by tick. `inChronicle` says whether the line reached the Chronicle panel.
   * Written from state, so it works with tracing off. Synchronous.
   */
  getWarNews: () => Array<{
    id: string;
    tick: number;
    /** The TickEvent type, or `'chronicle'` for a line only the chronicle still holds. */
    type: string;
    significance: number;
    message: string;
    inChronicle: boolean;
  }>;
}

/** Result of `window.__DEBUG.getCrossroads` (THR-1926). */
export interface DebugCrossroadsState {
  agentId: string;
  agentName: string;
  snapshot: import('./engine/crossroads').CrossroadsSnapshot | null;
  settledness: import('./engine/crossroads').SettlednessWord | null;
  lean: import('./engine/crossroads').CrossroadsLean | null;
  forecasts: Record<number, {
    toward: import('./engine/crossroads').LeanForecast;
    away?: import('./engine/crossroads').LeanForecast;
  }>;
}

/** Result of `window.__DEBUG.leanCrossroads` (THR-1926). */
export type DebugCrossroadsLeanResult =
  | {
      success: boolean;
      /** The refusal reason when `success` is false. */
      reason?: string;
      lean: import('./engine/crossroads').CrossroadsLean | null;
      essenceCost: number;
      sphere: string | null;
      forecast: import('./engine/crossroads').LeanForecast | null;
      message: string;
    }
  | { error: string };

/** Result of `window.__DEBUG.forcePremonition` (THR-1414). */
export type ForcePremonitionResult =
  | {
      /** `'queued'` — a whisper is on the queue and visible now. `'armed'` — the next tick emits a compulsion. */
      staged: 'queued' | 'armed';
      kind: 'whisper' | 'compulsion';
      agentId: string;
      agentName: string;
      /** Premonition id, for whispers. Null when a compulsion is merely armed — it does not exist yet. */
      id: string | null;
      /** What the caller must do next before the modal can appear. */
      nextStep: string;
    }
  | { error: string };

declare global {
  interface Window {
    __DEBUG?: DebugBridge;
  }
}
