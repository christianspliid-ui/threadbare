/**
 * Dev-only debug bridge — exposes engine internals on window.__DEBUG
 * for Playwright-driven QA and interactive debugging.
 *
 * Tree-shaken in production: import.meta.env.DEV is statically replaced
 * by Vite, so the entire module becomes dead code in prod builds.
 */
if (import.meta.env.DEV) {
  /** `getInterruptState()` shape (THR-1608) — mirrors `DebugInterruptState` in debug-bridge.d.ts. */
  interface DebugInterruptState {
    open: string[];
    wasRunningBeforeInterrupt: boolean | null;
    queuedPopups: number;
    running: boolean;
    heldArrivals: Array<{ id: string; heldBy: Array<'interrupt' | 'player_surface' | 'recent_input' | 'card_armed' | 'breather'> }>;
    heldEncounter: { notificationId: string; heldBy: Array<'interrupt' | 'player_surface' | 'recent_input' | 'card_armed' | 'breather'>; ticksLeft?: number } | null;
    rendering: string[];
    foreground: string | null;
    stage: string | null;
    held: Array<{ kind: string; surfaceId: string; behind: string | null }>;
    homedSurfaces: Array<{ kind: string; surfaceId: string; home: 'stage' | 'dialog' | 'ceremony'; stopsTime: boolean }>;
  }
  /** `getClockHold()` shape (THR-1814) — mirrors `DebugClockHold` in debug-bridge.d.ts. */
  interface DebugClockHold {
    held: boolean;
    holder: string | null;
    runsOnAfter: boolean | null;
  }
  /** `getGiftDelivery()` shape (THR-1809) — mirrors `DebugGiftDelivery` in debug-bridge.d.ts. */
  interface DebugGiftDelivery {
    pendingBeatId: string | null;
    entered: boolean;
    heldBy: string[];
    heldBySurfaces: string[];
    msSinceLastInput: number;
  }
  /** `getChapterAnswer()` shape (THR-1812) — mirrors `DebugChapterAnswer` in debug-bridge.d.ts. */
  interface DebugChapterAnswer {
    state: 'none' | 'answering_card' | 'running' | 'waiting';
    actionId: string | null;
    stepIndex: number | null;
    chapterName: string | null;
    ticksRun: number;
  }
  interface SceneSnapshot {
    hexCount: number;
    agentsVisible: number;
    locationsVisible: number;
    armiesVisible: number;
    battlesVisible: number;
    siegesVisible: number;
    threadLines: number;
    companyClusters: number;
    activityIcons: number;
    fogEnabled: boolean;
    layersActive: string[];
  }

  interface ViewportHexProjection {
    x: number;
    y: number;
    visible: boolean;
  }

  interface ActiveUIState {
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

  interface ForeshadowingDebugResult {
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

  const getEmptySceneSnapshot = (): SceneSnapshot => ({
    hexCount: 0,
    agentsVisible: 0,
    locationsVisible: 0,
    armiesVisible: 0,
    battlesVisible: 0,
    siegesVisible: 0,
    threadLines: 0,
    companyClusters: 0,
    activityIcons: 0,
    fogEnabled: false,
    layersActive: [],
  });

  const getEmptyActiveUIState = (): ActiveUIState => ({
    view: 'game',
    selectedAgentId: null,
    selectedLocationId: null,
    selectedFactionId: null,
    selectedHex: null,
    openModals: [],
    actionDrawerOpen: false,
    scryActive: false,
    cameraFocusHex: null,
    simRunning: false,
  });

  // React components register their debug-panel toggle here
  let _debugPanelToggle: ((open?: boolean) => void) | null = null;
  // GameView registers this to zoom + select an agent by id/name
  let _gotoAgent: ((id: string) => boolean) | null = null;
  let _openAgentSheet: ((id: string) => boolean) | null = null;
  // GameView registers these to list and fire actions
  interface ActionBridge {
    listActions: (agentId?: string) => import('./debug-bridge.d').DebugActionInfo[];
    fireAction: (agentId: string, templateId: string) => import('./debug-bridge.d').DebugFireResult;
    grantAction?: (actionId: string) => import('./debug-bridge.d').DebugGrantActionResult;
  }
  interface AftermathBridge {
    listAftermathReactions: (agentId: string) => import('./debug-bridge.d').DebugAftermathListResult;
    pickAftermathReaction: (agentId: string, reactionId?: string) => import('./debug-bridge.d').DebugAftermathPickResult;
  }
  interface BeatBridge {
    fireBeat: (beatId: string) => import('./debug-bridge.d').DebugFireBeatResult;
    grantUnlock: (actionId: string) => import('./debug-bridge.d').DebugGrantUnlockResult;
    resolveBeat: (chosenActionId?: string) => import('./debug-bridge.d').DebugResolveBeatResult;
    forceOffering?: () => import('./debug-bridge.d').DebugFireBeatResult;
  }
  // GameView registers the synchronous tick batch here (THR-689)
  let _tickBridge: ((n: number) => import('./debug-bridge.d').DebugTickResult) | null = null;
  let _actionBridge: ActionBridge | null = null;
  let _aftermathBridge: AftermathBridge | null = null;
  // GameView registers beat-director mutation callbacks here (THR-507)
  let _beatBridge: BeatBridge | null = null;
  // GameView registers a provider for the live WorldGraph
  let _graphProvider: (() => import('./engine/graph').WorldGraph | null) | null = null;
  // GameView registers a provider for the live GameState
  let _gameStateProvider: (() => import('./types/gameState').GameState | null) | null = null;
  // GameView registers a provider for the live SimulationRuntime (for balance telemetry)
  let _runtimeProvider: (() => import('./engine/simulationRuntime').SimulationRuntime | null) | null = null;
  // GameView registers encounter spawn/world-spawn callbacks here
  let _encounterBridge: Record<string, (...args: unknown[]) => unknown> | null = null;
  // GameView registers its fog toggle callback here
  let _fogToggle: ((enabled?: boolean) => boolean) | null = null;
  // GameView registers the follow/unfollow writers here (THR-1299). A write lever,
  // not a provider: follow state is React state, so a direct mutation of the
  // provider's GameState would change the predicate without re-rendering the
  // surfaces that read it.
  let _followBridge:
    | {
        followAgent: (agentRef: string) => { success: boolean; agentId?: string; message?: string };
        unfollowAgent: (agentRef: string) => { success: boolean; agentId?: string; message?: string };
      }
    | null = null;
  // GameView registers scene and viewport projection callbacks here
  let _sceneSnapshot: (() => SceneSnapshot) | null = null;
  // THR-1750 — the Dominion lens, registered by GameView.
  let _dominionLens: {
    set: (on: boolean) => boolean;
    get: () => import('./debug-bridge.d').DebugDominionLensResult;
    hex: (col: number, row: number) => import('./debug-bridge.d').DebugDominionHexResult | null;
  } | null = null;
  // THR-1878 — the map lens (any lens), registered by GameView.
  let _mapLens: {
    set: (id: string | null) => import('./debug-bridge.d').DebugSetMapLensResult;
    get: () => import('./debug-bridge.d').DebugMapLensResult;
    setSuppressed: (on: boolean) => boolean;
  } | null = null;
  // THR-1893 — the screen frame's dev levers, registered by the Ledger rail.
  let _frameBridge: { setInspectorOpen: (open: boolean) => boolean } | null = null;
  // THR-1875 — the top bar registers its dev levers (Needs-you fixture, frame fixture).
  let _topBarBridge: {
    pushNeedsYouFixture: (opts?: { news?: number; burst?: number; heldPopup?: boolean }) => { pushed: number };
    setFrameFixture: (fixture: { revealAll?: boolean; omenName?: string; heldBy?: string } | null) => boolean;
    pushToastFixture?: (target: import('./types/notification').NavigationTarget, message?: string) => void;
  } | null = null;
  // THR-1813 — the account record, registered by GameView.
  let _accountBridge: {
    get: () => import('./types/account').AccountRecord | null;
    previewRunEnd: () => import('./types/account').AccountRecord | null;
    endAge: () => boolean;
    beginTwilight?: () => boolean;
    getTwilightBeats?: () => import('./engine/twilight').TwilightBeats | null;
  } | null = null;
  // THR-1902 — the map chrome (fog today), registered by HexMapV2.
  let _mapChrome: { get: () => import('./debug-bridge.d').DebugMapChromeResult } | null = null;
  // THR-1822 — the view-model seam, registered by GameView.
  // THR-1876 — the Inspector lab registers its reading here (`?view=inspector-lab` only).
  let _inspectorLabBridge: (() => import('./debug-bridge.d').DebugInspectorLabResult) | null = null;
  let _inspectorBridge: { getState: () => import('./debug-bridge.d').DebugInspectorState; open: (kind: string, id: string, mode?: 'card' | 'sheet') => boolean } | null = null;
  let _viewBridge: {
    get: (id: string, args?: unknown) => unknown;
    list: () => import('./debug-bridge.d').DebugViewListing[];
    stats: () => import('./debug-bridge.d').DebugViewCacheStats;
  } | null = null;
  let _viewportForHex: ((col: number, row: number) => ViewportHexProjection | null) | null = null;
  let _hexAtViewport: ((x: number, y: number) => { col: number; row: number } | null) | null = null;
  // GameView registers modal + UI state providers for playtest assertions
  let _openModalsProvider: (() => string[]) | null = null;
  let _interruptStateProvider: (() => DebugInterruptState) | null = null;
  // THR-1892 — the Stage reader and the homed-surface lever.
  let _stageProvider: (() => import('./debug-bridge.d').DebugStageState) | null = null;
  // THR-1914 — card-first arming: the lit targets and the arm / choose / cast levers.
  let _armedBridge: import('./debug-bridge.d').DebugArmedBridge | null = null;
  let _openHomedSurfaceCb: ((kind: string) => Promise<import('./debug-bridge.d').DebugOpenHomedSurfaceResult>) | null = null;
  let _clockHoldProvider: (() => DebugClockHold) | null = null;
  // THR-1716: the arrival's UI-session half of `getOpeningState()` (not in GameState).
  let _openingUiProvider: (() => { arrivalBeatOffered: boolean; clockEverRan: boolean }) | null = null;
  let _giftDeliveryProvider: (() => DebugGiftDelivery) | null = null;
  // THR-1837: the live opening reveal (GameView holds the "Show every panel" setting).
  let _openingRevealProvider: (() => import('./engine/openingReveal').OpeningReveal) | null = null;
  let _chapterAnswerProvider: (() => DebugChapterAnswer) | null = null;
  let _refRouterOpen:
    | ((ref: { kind: string; id: string }, mode: 'card' | 'sheet') => void)
    | null = null;
  let _activeUIStateProvider: (() => ActiveUIState) | null = null;
  // GameView registers the narrative-interrupt dismisser + suppression setter (THR-1019).
  // One pass over the currently-open beat surfaces; the drain loop lives in `dismissBeats`.
  let _beatDismisser: (() => import('./components/Game/beatDismissal').BeatDismissalRecord[]) | null = null;
  let _beatSuppressionSetter: ((enabled: boolean) => void) | null = null;
  let _beatSuppressionActive = false;
  // GameView registers its omniscience toggle callback here
  let _omniscienceToggle: ((enabled?: boolean) => boolean) | null = null;
  // AscendantBar debug: GameView registers a callback to set ascendant quintessence
  let _setQuintessenceCb: ((ratio: number) => void) | null = null;
  let _setMandateProgressCb:
    | ((fraction: number, heldAt?: string) => import('./debug-bridge.d').DebugSetMandateProgressResult)
    | null = null;
  /** THR-2251 — write the debug race override. Registered by the debug levers hook. */
  let _forceRaceCb:
    | ((state: import('./types/mandate').RaceState | null) => { ok: true } | { error: string })
    | null = null;

  /** THR-1414 — stage a premonition from the debug bridge. Registered by GameView. */
  let _forcePremonitionCb:
    | ((agentId: string, kind: 'whisper' | 'compulsion') => import('./debug-bridge.d').ForcePremonitionResult)
    | null = null;
  /** THR-1926 — place a Crossroads lean and spend for it. Registered by the debug levers hook. */
  let _crossroadsLeanCb:
    | ((agentId: string, optionIndex: number, direction: 'toward' | 'away') => import('./debug-bridge.d').DebugCrossroadsLeanResult)
    | null = null;
  // Thread story provider (THR-455)
  let _threadStoryProvider: ((agentRef: string) => import('./engine/threadDigest').ThreadStoryComposition | null) | null = null;

  /**
   * THR-1032: single agent-selector resolution for every accessor that takes one.
   *
   * Six accessors each hand-rolled this and none of them accepted `@hero` — the
   * alias CLAUDE.md documents for the ascendant's avatar, and the one actor every
   * `?spawn=` review route stages on. The result was a set of accessors that
   * could not name the only actor a reviewer would ask about, reporting it as
   * `No agent matching '<x>'` — indistinguishable from a typo (impediment #486).
   *
   * Async because this module deliberately has no static imports: `import.meta.env.DEV`
   * makes the whole file dead code in prod, and a static import would anchor the
   * resolver into the production bundle.
   */
  async function resolveAgentNode(
    query: string,
  ): Promise<import('./types/graph').GraphNode | null> {
    const state = _gameStateProvider?.();
    if (!state) return null;
    const { resolveDebugAgent, isDebugAgentMiss } = await import('./engine/debugAgentResolver');
    const resolved = resolveDebugAgent(state, query);
    return isDebugAgentMiss(resolved) ? null : resolved.node;
  }

  window.__DEBUG = {
    // Debug panel control — called from browser console or Playwright
    openDebugPanel: () => { _debugPanelToggle?.(true); },
    closeDebugPanel: () => { _debugPanelToggle?.(false); },
    toggleDebugPanel: () => { _debugPanelToggle?.(); },
    /** @internal React registers its toggle callback here */
    _registerDebugPanelToggle: (fn: (open?: boolean) => void) => { _debugPanelToggle = fn; },
    /** Find an agent by id or partial name, zoom the camera to their hex, and select them. Returns true if found. */
    gotoAgent: (id: string) => _gotoAgent?.(id) ?? false,
    /** @internal GameView registers its gotoAgent handler here */
    _registerGotoAgent: (fn: (id: string) => boolean) => { _gotoAgent = fn; },
    /**
     * Open a mortal's full character sheet (`AgentProfileModal`) by id, id prefix
     * or partial name — the same match `gotoAgent` uses, then the profile route the
     * info card's "Sheet →" button takes (THR-1433). The constructed route for any
     * sheet proof on a mortal the player holds no thread to.
     */
    openAgentSheet: (id: string) => _openAgentSheet?.(id) ?? false,
    /** @internal GameView registers its openAgentSheet handler here */
    _registerOpenAgentSheet: (fn: (id: string) => boolean) => { _openAgentSheet = fn; },
    /**
     * THR-689: advance the sim n ticks synchronously through the real runTick pipeline.
     * Bypasses the interval loop, which `document.hidden` throttles to ~1 tick per
     * interaction in an automated tab — making "run N ticks and observe X" checks
     * otherwise unreachable. Auto-pauses the run loop. Clamped to DEBUG_TICK_MAX (200).
     */
    tick: (n = 1) => {
      if (!_tickBridge) return { error: 'Game not loaded' };
      if (typeof n !== 'number' || !Number.isFinite(n) || Math.floor(n) < 1) {
        return { error: `tick(n): n must be a finite number >= 1, got ${String(n)}` };
      }
      return _tickBridge(n);
    },
    /** @internal GameView registers its synchronous tick batch here */
    _registerTickBridge: (fn: (n: number) => import('./debug-bridge.d').DebugTickResult) => { _tickBridge = fn; },
    listActions: (agentId?: string) => _actionBridge?.listActions(agentId) ?? [],
    fireAction: (agentId: string, templateId: string) =>
      _actionBridge?.fireAction(agentId, templateId) ?? { success: false, message: 'Game not loaded' },
    listStarterActions: async () => {
      const { STARTER_ACTION_IDS } = await import('./engine/actionUnlock');
      return [...STARTER_ACTION_IDS];
    },
    listLockedActions: async () => {
      const [{ UNIFIED_ACTION_TEMPLATES }, { STARTER_ACTION_IDS }] = await Promise.all([
        import('./data/unified-action-templates'),
        import('./engine/actionUnlock'),
      ]);
      const state = _gameStateProvider?.();
      const unlocked = new Set(state?.unlockedActionIds ?? []);
      const starters = new Set(STARTER_ACTION_IDS);
      return UNIFIED_ACTION_TEMPLATES
        .filter((template) => !starters.has(template.id) && !unlocked.has(template.id))
        .map((template) => ({
          id: template.id,
          name: template.name,
          rarityTier: template.rarityTier,
        }));
    },
    grantAction: async (actionId: string) =>
      _actionBridge?.grantAction?.(actionId) ?? { success: false, message: 'Game not loaded' },
    _registerActionBridge: (cb) => { _actionBridge = cb as ActionBridge; },
    listAftermathReactions: (agentId: string) =>
      _aftermathBridge?.listAftermathReactions(agentId) ?? { reactions: [], error: 'Game not loaded' },
    pickAftermathReaction: (agentId: string, reactionId?: string) =>
      _aftermathBridge?.pickAftermathReaction(agentId, reactionId) ?? { success: false, message: 'Game not loaded' },
    _registerAftermathBridge: (cb) => { _aftermathBridge = cb as AftermathBridge; },
    listPlayerReceipts: () => {
      const state = _gameStateProvider?.();
      const receipts = state?.playerActionReceipts ?? [];
      return {
        receipts: receipts.map((r) => ({
          id: r.id,
          templateId: r.templateId,
          presentation: r.presentation,
          band: r.outcomeBand,
          acknowledged: r.acknowledged,
          changeCount: r.changes.length,
          // THR-1002: read off the receipt, not recomputed. The toast sentence is
          // the feedback ~93% of casts actually deliver, so an inspector that
          // re-derived it could report a sentence the player was never shown.
          toastMessage: r.toastMessage,
          toastOverviewUsed: r.toastOverviewUsed,
        })),
      };
    },
    /** @internal GameView registers its graph provider here */
    _registerGraphProvider: (fn: () => import('./engine/graph').WorldGraph | null) => { _graphProvider = fn; },
    /** @internal GameView registers a provider for the live GameState here */
    _registerGameStateProvider: (fn: () => import('./types/gameState').GameState | null) => { _gameStateProvider = fn; },
    /** @internal GameView registers the SimulationRuntime provider for balance telemetry access */
    _registerRuntimeProvider: (fn: () => import('./engine/simulationRuntime').SimulationRuntime | null) => { _runtimeProvider = fn; },
    /** Compose and return the story-so-far for an agent by id, id prefix, or partial name (THR-455). Returns null if not available. */
    getThreadStory: (agentRef: string) => _threadStoryProvider?.(agentRef) ?? null,
    /** @internal GameView registers the thread story provider here */
    _registerThreadStoryProvider: (fn: (agentRef: string) => import('./engine/threadDigest').ThreadStoryComposition | null) => { _threadStoryProvider = fn; },
    /** @internal GameView registers encounter spawn / world-spawn callbacks here */
    _registerEncounterBridge: (cb: Record<string, (...args: unknown[]) => unknown>) => { _encounterBridge = cb; },
    toggleFog: () => _fogToggle?.() ?? false,
    setFog: (enabled: boolean) => { _fogToggle?.(enabled); },
    _registerFogToggle: (fn: (enabled?: boolean) => boolean) => { _fogToggle = fn; },

    // ── Follow affordance (THR-1299) ─────────────────────────────────────
    /**
     * The three-way follow read. `threaded` comes off live thread edges, filtered
     * to the default-followed court positions, so it answers for agents threaded
     * long after init — which every agent is.
     */
    // ── The world's past (THR-1631 S1) ───────────────────────────────────
    /**
     * The past worldgen wrote, read back through the same pure selector S2's surfaces
     * use — unfogged. `null` before a world exists. **Async**: `await` it.
     */
    getWorldPast: async (opts?: { fogged?: boolean }) => {
      const state = _gameStateProvider?.();
      if (!state) return null;
      const { readWorldPast, readWorldPastForPlayer } = await import('./engine/worldPast');
      if (!opts?.fogged) return readWorldPast(state.graph);
      // THR-1656 — the player's view, and the chapter's words as flat text.
      const { buildBeforeYouWoke, pastLineText } = await import('./engine/worldPastWords');
      const view = readWorldPastForPlayer(state.graph, {
        visibility: state.visibilityMap,
        hexRevelation: state.hexRevelation,
      });
      return {
        ...view,
        lines: buildBeforeYouWoke(state.graph, view).map(g => ({
          group: g.title,
          count: g.count,
          lines: g.lines.map(pastLineText),
        })),
      };
    },

    // ── Who matters here (THR-1655) ──────────────────────────────────────
    /**
     * The settlement page's notable line, from the same selector the page renders —
     * under the player's familiarity unless `{ unfogged: true }`. **Async**: `await` it.
     */
    getSettlementNotable: async (locationId: string, opts?: { unfogged?: boolean }) => {
      const state = _gameStateProvider?.();
      if (!state) return null;
      const { getSettlementNotable } = await import('./engine/settlementNotable');
      return getSettlementNotable(state.graph, locationId,
        opts?.unfogged ? {} : { familiarityMap: state.familiarityMap ?? new Map() });
    },

    getFollowedAgents: async () => {
      const state = _gameStateProvider?.();
      if (!state) return { explicit: [], threaded: [], muted: [] };
      const { getFollowState } = await import('./engine/followedAgents');
      return getFollowState(state, state.graph);
    },
    /**
     * The moment queue (THR-1299 slice 2): every record the checkpoints have said
     * to the player and the cap has not yet evicted, acknowledged ones included,
     * narrowed to one agent when a ref is given.
     */
    /**
     * The Undertakings codex section's census (THR-1434): entries built against the
     * grid's live cell count, plus any cell the builder had to skip, by name.
     */
    getUndertakingCodexCensus: async () => {
      const { undertakingCodexCensus } = await import('./components/Codex/undertakingCodex');
      return undertakingCodexCensus();
    },
    getUndertakingMoments: async (agentRef?: string) => {
      const state = _gameStateProvider?.();
      if (!state) return [];
      const { getPendingUndertakingMoments } = await import('./engine/undertakingMoments');
      if (!agentRef) return getPendingUndertakingMoments(state);
      const node = await resolveAgentNode(agentRef);
      return node ? getPendingUndertakingMoments(state, node.id) : [];
    },
    /**
     * One rule for reading a mortal's mind (THR-1433): whether the god may read
     * this mortal's intention, through which door, and via whom — the predicate
     * every sheet gate and the encounter receipt call.
     */
    canReadIntention: async (agentRef: string) => {
      const state = _gameStateProvider?.();
      if (!state) return null;
      const node = await resolveAgentNode(agentRef);
      if (!node) return null;
      const { canReadIntention, describeIntentionRead, secretIntentionOf } = await import('./engine/intentionReading');
      const read = canReadIntention(state, state.ascendantId, node.id);
      return {
        agentId: node.id,
        ...read,
        how: describeIntentionRead(read, node.name),
        secretWork: secretIntentionOf(state, node.id),
      };
    },
    /**
     * The calling (THR-1299 slice 5): the stored title and when it was set, plus
     * what a fresh derivation would say — so a verification run can see a
     * challenger the hysteresis gate is holding back.
     */
    /**
     * THR-1651: the divine influences on a mortal right now — each entry's value
     * drifts, live decay strength, and the time left as a player word. Expired
     * entries are dropped, matching what `buildValueOverlay` still applies.
     */
    getActiveInfluences: async (agentRef: string) => {
      const state = _gameStateProvider?.();
      if (!state) return null;
      const node = await resolveAgentNode(agentRef);
      if (!node) return null;
      const { describeActiveInfluences } = await import('./engine/castInfluenceDrift');
      return { agentId: node.id, name: node.name, influences: describeActiveInfluences(state.graph, node.id, state.tick) };
    },
    getLastCastConsequence: async () => {
      const state = _gameStateProvider?.();
      if (!state) return null;
      const { describeLastCastConsequence } = await import('./engine/castTargetChanges');
      return describeLastCastConsequence(state);
    },
    getCalling: async (agentRef: string) => {
      const state = _gameStateProvider?.();
      if (!state) return null;
      const node = await resolveAgentNode(agentRef);
      if (!node) return null;
      const { readStoredCalling, deriveCalling } = await import('./engine/calling');
      const stored = readStoredCalling(node);
      const derived = deriveCalling(state.graph, node.id);
      return {
        agentId: node.id,
        title: stored?.title ?? null,
        titleKey: stored?.titleKey ?? null,
        sinceTick: stored?.sinceTick ?? null,
        derived: { title: derived.title, titleKey: derived.titleKey, score: derived.score },
      };
    },
    /**
     * Test lever — the CLI world mints no thread edges, so the constructed
     * browser proof of the interrupt arm has no other way to make an agent
     * followed. Routes through GameView so the write lands in React state.
     */
    followAgent: (agentRef: string) =>
      _followBridge?.followAgent(agentRef) ?? { success: false, message: 'Game not loaded' },
    unfollowAgent: (agentRef: string) =>
      _followBridge?.unfollowAgent(agentRef) ?? { success: false, message: 'Game not loaded' },
    /** @internal GameView registers the follow write levers here */
    _registerFollowBridge: (cb: {
      followAgent: (agentRef: string) => { success: boolean; agentId?: string; message?: string };
      unfollowAgent: (agentRef: string) => { success: boolean; agentId?: string; message?: string };
    }) => { _followBridge = cb; },

    // ── Schism inspection (THR-430) ──────────────────────────────────────
    schism: {
      list: () => {
        const state = _gameStateProvider?.();
        if (!state) return [];
        return state.graph.getNodesByType('actor')
          .filter(n =>
            n.properties?.actorType === 'faction' &&
            typeof n.properties?.schismPendingResolutionTick === 'number'
          )
          .map(n => ({
            factionId: n.id,
            factionName: n.name ?? 'faction',
            plantedTick: n.properties?.schismPlantedTick as number | undefined,
            resolutionTick: n.properties?.schismPendingResolutionTick as number,
            ticksRemaining: Math.max(
              0,
              (n.properties?.schismPendingResolutionTick as number) - state.tick,
            ),
            actorAgentId: n.properties?.schismActorAgentId as string | undefined,
            baselineCohesion: n.properties?.schismBaselineCohesion as number | undefined,
          }));
      },
    },

    // ── Essence Sources — Divine Economy (THR-611) ─────────────────────────
    /**
     * List the ascendant's controlled essence sources with their tier, kind,
     * sphere typing, and private sanctity — plus each source's **sustenance** from
     * the mortal economy (the essence bridge, THR-618: which of the host location's
     * goods share the source's sphere, the resulting signed affinity score, and the
     * sanctity drift it will apply next tick) and the typed per-sphere income
     * breakdown. Read-only; returns { sources, sourceIncome } or { error }.
     */
    /**
     * THR-1206 — what is `a`'s reputation with `b`, and which store answered.
     *
     * The one read behind every standing surface: the Location Profile's row, the
     * Overview's standings, the eligibility gate, the social-scene opening. `a`
     * accepts the same fuzzy agent query as the rest of the bridge (`@hero`, an id,
     * a partial name); `b` is a **node id** — a place, a person, or a faction — because
     * the counterparty may be none of those things an agent resolver can find.
     *
     * `source` names the leg: `membership` (`member_of.reputation`), `edge`
     * (`reputation_with`), `bond` (`relates_to.trust`), or `default` when nothing has
     * happened between them. Reading `default` after an aftermath you expected to
     * write is the signal that the effect did not land — check the
     * `reputation_with_changed` trace, which carries the refusal reason.
     *
     * **Async** (`await` it) — this module has no static imports, so the engine module
     * is pulled in on call; an unawaited call logs a Promise, not the reading.
     */
    getReputationWith: async (a: string, b: string) => {
      const state = _gameStateProvider?.();
      if (!state) return { error: 'no live game state' };
      const actor = await resolveAgentNode(a);
      if (!actor) return { error: `No agent matching '${a}'` };
      const target = state.graph.getNode(b);
      if (!target) return { error: `No node with id '${b}'` };
      const { getReputationWith, getNotableStandings } = await import('./engine/reputation');
      const reading = getReputationWith(state.graph, actor.id, target.id);
      return {
        ...reading,
        actorId: actor.id,
        actorName: actor.name ?? actor.id,
        targetId: target.id,
        targetName: target.name ?? target.id,
        // Every standing this actor holds, so a reviewer can see at a glance whether
        // the write landed somewhere other than where they were looking.
        allStandings: getNotableStandings(state.graph, actor.id, 20).map(st => ({
          ...st,
          targetName: state.graph.getNode(st.targetId)?.name ?? st.targetId,
        })),
      };
    },

    // THR-1713 — the per-sphere, per-cause movement record behind the essence row's hover.
    getEssenceMovement: async () => {
      const state = _gameStateProvider?.();
      if (!state) return { error: 'no live game state' };
      return state.essenceMovement ?? {};
    },

    // THR-1985 — each sphere's refill band (net as a share of total gross income),
    // and the deepest sphere, which pays upkeep and carries "pays your upkeep".
    // THR-2208 — the Mandate's deed credits and the one-day trend the rail reads.
    getMandateDeeds: async () => {
      const state = _gameStateProvider?.();
      if (!state) return { error: 'no live game state' };
      const { selectMandateRow } = await import('./engine/views/subjects/godSheet');
      const row = selectMandateRow(state);
      const ms = state.mandateState;
      const pendingSpend = (state.unifiedActions ?? [])
        .filter(a => !a.resolved && a.mandateSphereSpend)
        .map(a => ({ actionId: a.actionId, actorId: a.actorId, spend: { ...a.mandateSphereSpend } }));
      return {
        trend: row?.trend ?? null,
        recentLedgerDelta: ms?.recentLedgerDelta ?? 0,
        godLedger: ms?.godLedger ?? { primary: 0, secondary: 0 },
        recentDeeds: [...(ms?.recentDeeds ?? [])],
        recentDeedLines: row?.recentDeedLines ?? [],
        pendingSpend,
      };
    },
    // THR-2251 — the race reading (shown / computed / ends / samples / lever).
    getRace: async () => {
      const state = _gameStateProvider?.();
      if (!state) return { error: 'no live game state' };
      if (!state.mandateState) return { error: 'This world has no Mandate' };
      const { raceReading } = await import('./engine/raceForecast');
      const { raceForecastLine } = await import('./data/race-content');
      const reading = raceReading(state);
      return { ...reading, sentence: raceForecastLine(reading.shown) };
    },
    // THR-2256 — where the Doom fed: the Doom panel's view model (rows newest first).
    getDoomFeedings: async () => {
      const state = _gameStateProvider?.();
      if (!state) return { error: 'no live game state' };
      const { selectDoomFeedings, doomFeedHoverLine } = await import('./engine/views/doomFeedings');
      const view = selectDoomFeedings(state);
      return { ...view, hoverLine: doomFeedHoverLine(view), raw: { ...(state.doomFeedings ?? {}) } };
    },
    getEssenceRefill: async () => {
      const state = _gameStateProvider?.();
      if (!state) return { error: 'no live game state' };
      const { readEssenceRefill, essenceDirection } = await import('./engine/views/essenceRefill');
      const { computeMaxEssence } = await import('./engine/influence');
      const reading = readEssenceRefill(state.graph, state.ascendantId, state.controlEffects, state.essencePool);
      const alignment = state.graph.getNode(state.ascendantId)?.properties.sphereAlignment as
        | { primary?: import('./types').SphereName }
        | undefined;
      // THR-2061 (E3) — the direction each row's arrow shows, from the same band.
      const cap = computeMaxEssence(state.graph, state.ascendantId);
      const spheres = Object.fromEntries(
        Object.entries(reading.spheres).map(([sphere, r]) => [
          sphere,
          { ...r, direction: essenceDirection(r, state.essencePool?.[sphere as import('./types').SphereName] ?? 0, cap) },
        ]),
      );
      // THR-2148 — the cap each row's bar ends at, and who pays the upkeep (counts).
      const { upkeepPayers } = await import('./engine/essenceIncome');
      const capped = Object.fromEntries(Object.entries(spheres).map(([sphere, r]) => [sphere, { ...r, cap }]));
      return { ...reading, spheres: capped, upkeepSphere: alignment?.primary ?? null, upkeepPayers: upkeepPayers(state.graph, state.ascendantId) };
    },

    // THR-1768 — sphere bags per node kind: total / seeded / unseeded / non-integer / route.
    getSphereSeedCensus: async () => {
      const state = _gameStateProvider?.();
      if (!state) return { error: 'no live game state' };
      const { computeSphereSeedCensus } = await import('./engine/sphereAffinity');
      return computeSphereSeedCensus(state.graph, state.tiles);
    },

    getEssenceSources: async () => {
      const state = _gameStateProvider?.();
      if (!state) return { error: 'no live game state' };
      const { readEssenceSource, computeSourceIncome } = await import('./engine/essenceSources');
      const { computeSanctitySustenance } = await import('./engine/essenceEconomyBridge');
      const graph = state.graph;
      const ascId = state.ascendantId;
      const sources = graph
        .getOutgoingEdges(ascId, 'controls')
        .map((edge) => {
          const host = graph.getNode(edge.target);
          const src = readEssenceSource(host?.properties);
          if (!host || !src) return null;
          const sustenance = computeSanctitySustenance(graph, host.id, src);
          return {
            hostId: host.id,
            hostName: host.name ?? host.id,
            kind: src.kind,
            tier: src.tier,
            sphereAffinity: src.sphereAffinity ?? null,
            sanctity: src.sanctity,
            contestedBy: src.contestedBy ?? null,
            desecrated: !!src.desecrated,
            // THR-1747: absent reads as paid.
            upkeepCurrent: src.upkeepCurrent !== false,
            sustenance: {
              drift: sustenance.drift,
              affinityScore: sustenance.affinityScore,
              polarity: sustenance.polarity,
              economicHostId: sustenance.economicHostId ?? null,
              matchedResourceIds: sustenance.matchedResourceIds,
              reason: sustenance.reason ?? null,
            },
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);
      return { sources, sourceIncome: computeSourceIncome(graph, ascId) };
    },

    // ── The Repertoire — which library cards this god holds (THR-1180) ─────
    /**
     * Every nudge card the god currently holds, with its access level and the
     * provenance that explains *why* it is held (`core` / `signature` / `hunger`
     * / `milestone` / `god_trait` / `sphere_attunement` / `echo`), alongside the
     * lifetime `essenceEarnedBySphere` counter and the attunement marks.
     *
     * `locked` never appears in `entries` — a locked card is not in the
     * repertoire at all. To see what is *missing* and why, read `attunement`:
     * it lists every mark with the sphere's current earned total, so a member
     * that has not arrived is legible as "12 of 20" rather than as an absence.
     *
     * Read-only; returns `{ error }` with no live session, and `entries: []`
     * with no ascendant identity (a legacy archetype run has no sphere identity
     * to build a repertoire from — that is a real state, not a failure).
     */
    getRepertoire: async () => {
      const state = _gameStateProvider?.();
      if (!state) return { error: 'no live game state' };
      const { buildRepertoire } = await import('./engine/nudgeCardRepertoire');
      const { repertoireContextOf } = await import('./engine/cardDeck');
      const { cardDisplayTitle } = await import('./data/nudge-card-library');
      const { SPHERE_ATTUNEMENT_THRESHOLDS } = await import('./data/nudge-constants');

      const identity = state.ascendantIdentity;
      const earned = state.essenceEarnedBySphere ?? {};
      const attunement = (Object.keys(earned) as import('./types').SphereName[])
        .map((sphere) => ({
          sphere,
          earned: earned[sphere] ?? 0,
          marksReached: SPHERE_ATTUNEMENT_THRESHOLDS.filter((t) => (earned[sphere] ?? 0) >= t),
          nextMark:
            SPHERE_ATTUNEMENT_THRESHOLDS.find((t) => (earned[sphere] ?? 0) < t) ?? null,
        }))
        .sort((a, b) => b.earned - a.earned);

      // THR-1247 — the last deal, so "why did I get this hand" is answerable.
      // Dealing emits no trace by design (pure, replayable, and on the render
      // path where a trace would double-fire), so this readout and the
      // encounter-log `dealt` column carry the whole inspectability requirement.
      const { lastDealReport } = await import('./engine/encounters/dealHand');
      const { profiledCardCount } = await import('./data/nudge-card-library');
      const deal = lastDealReport();
      const lastDeal = deal ? { templateId: deal.templateId, ...deal.report } : null;
      const dealable = { profiled: profiledCardCount() };

      if (!identity) {
        return { entries: [], essenceEarnedBySphere: earned, attunement, lastDeal, dealable };
      }

      const entries = buildRepertoire(repertoireContextOf(state)!).map((entry) => ({
        cardId: entry.member.id,
        title: cardDisplayTitle(entry.member),
        typeId: entry.member.typeId,
        sphere: entry.member.sphere ?? null,
        access: entry.access,
        source: entry.source,
        unlockKind: entry.member.unlock?.kind ?? 'starting',
      }));

      return { entries, essenceEarnedBySphere: earned, attunement, lastDeal, dealable };
    },

    /**
     * Player action progression readout (THR-613 §3.6): per permanent reach, the
     * ascendant's accrued reach practice, live Domain Capability + tier, last-fired
     * tier snapshot, and whether a Deepening beat is pending. Read-only; returns
     * { reaches, pendingBeatId } or { error }.
     */
    /**
     * God-card ladder readout (THR-1811): rung, summed marks, queued key gifts, spendable
     * earned essence per sphere, spend ledger, cards taken per tier, and the pending
     * offering's cards with their prices and price words. Read-only.
     */
    getGodProgression: async () => {
      const state = _gameStateProvider?.();
      if (!state) return { error: 'no live game state' };
      const { getGodProgressionReadout } = await import('./engine/godProgression');
      return getGodProgressionReadout(state);
    },

    getAscendantProgression: async () => {
      const state = _gameStateProvider?.();
      if (!state) return { error: 'no live game state' };
      const { getAscendantProgress } = await import('./engine/phaseAscendantProgression');
      const progress = getAscendantProgress(state);
      if (!progress) return { error: 'no ascendant found' };
      return progress;
    },

    /**
     * Entity Visual resolver readout (THR-637): given a node id or name (exact →
     * partial-id → case-insensitive partial-name), return the resolver's decision
     * — tier, chosen source, gradient index, kind. Answers "why is this showing a
     * fallback?" in one call. For location nodes, terrain is read from the hex tile
     * so the concept-art landscape resolves exactly as it does on screen. Read-only.
     */
    resolveEntityVisual: async (ref: string) => {
      const state = _gameStateProvider?.();
      if (!state) return { error: 'no live game state' };
      const graph = state.graph;
      const candidates = [
        ...graph.getNodesByType('actor'),
        ...graph.getNodesByType('location'),
        ...graph.getNodesByType('artifact'),
        ...graph.getNodesByType('artifact_legendary'),
      ];
      const lower = ref.toLowerCase();
      const node =
        graph.getNode(ref) ??
        candidates.find((n) => n.id.startsWith(ref)) ??
        candidates.find((n) => n.name?.toLowerCase().includes(lower));
      if (!node) return { error: `no node matching "${ref}"` };
      const { resolveEntityVisual } = await import('./components/shared/entityVisualResolver');
      // Best-effort terrain for location nodes so the landscape resolves on-screen.
      let terrain: import('./types').TerrainType | undefined;
      const col = node.properties?.hexCol;
      const row = node.properties?.hexRow;
      if (typeof col === 'number' && typeof row === 'number') {
        terrain = state.tiles.find((t) => t.coord.col === col && t.coord.row === row)?.terrain;
      }
      const descriptor = resolveEntityVisual({ id: node.id, name: node.name }, graph, { terrain });
      return { matchedId: node.id, matchedName: node.name, descriptor };
    },

    /**
     * Resolve the context-fragment bindings for an agent's current scene (THR-573).
     *
     * Answers "why did this scene read the way it did?" headlessly: which slot bound
     * which authored variant, on which axis, and whether it fell back to the `'*'`
     * default. `ref` matches an agent by exact id, id prefix, or partial name.
     *
     * With no argument, returns the static inventory instead — every template that
     * declares fragments, with its measured surface count. Pure in that form: no live
     * session needed.
     */
    resolveSurfaceFragments: async (ref?: string) => {
      const { reportSurfaceFragments } = await import('./engine/content-eval/surfaceFragmentReport');
      if (!ref) return reportSurfaceFragments();

      const state = _gameStateProvider?.();
      if (!state) return { error: 'no live game state' };
      const graph = state.graph;
      const actors = graph.getNodesByType('actor');
      const lower = ref.toLowerCase();
      const agent =
        graph.getNode(ref) ??
        actors.find((n) => n.id.startsWith(ref)) ??
        actors.find((n) => n.name?.toLowerCase().includes(lower));
      if (!agent) return { error: `no agent matching "${ref}"` };

      const progress = (state.encounterProgress ?? []).find(
        (p) => p.actorId === agent.id && p.status === 'active',
      );
      if (!progress) return { matchedId: agent.id, matchedName: agent.name, error: 'no active encounter' };

      const { UNIFIED_ACTION_TEMPLATES } = await import('./data/unified-action-templates');
      const { SOCIAL_SCENE_TEMPLATES } = await import('./data/social-scene-templates');
      const template =
        [...UNIFIED_ACTION_TEMPLATES, ...SOCIAL_SCENE_TEMPLATES].find(
          (t) => t.id === progress.encounterId,
        );
      if (!template) {
        return { matchedId: agent.id, matchedName: agent.name, error: `no template "${progress.encounterId}"` };
      }

      const { resolveTemplateFragments } = await import('./engine/fragmentResolution');
      const { getAgentLocation } = await import('./engine/graphQueries');
      const location = getAgentLocation(graph, agent.id);
      const place = (location?.properties?.sublocationTypeId as string | undefined) ?? null;
      const counterpartRole = progress.targetAgentId
        ? ((graph.getNode(progress.targetAgentId)?.properties?.npcRole as string | undefined) ?? null)
        : null;

      return {
        matchedId: agent.id,
        matchedName: agent.name,
        templateId: template.id,
        axes: { place, counterpartRole },
        declaresFragments: (template.contextFragments?.length ?? 0) > 0,
        bindings: resolveTemplateFragments(
          template.contextFragments,
          { place, counterpartRole },
          template.id,
        ),
      };
    },

    /**
     * The coloration line an encounter opening would state at a place (THR-1635), per
     * reach. `locationId` defaults to where the hero stands; `reach` narrows to one reach.
     * Read-only — the same gatherer the prose path uses, so this cannot disagree with it.
     */
    getOpeningColoration: async (locationId?: string, reach?: string) => {
      const state = _gameStateProvider?.();
      if (!state) return { error: 'no live game state' };
      const { describeOpeningColoration } = await import('./engine/openingColoration');
      const { getAgentLocation } = await import('./engine/graphQueries');
      const { REACH_DOMAINS } = await import('./types/traits');
      let target = locationId ?? null;
      if (!target) {
        const hero = await resolveAgentNode('@hero');
        target = hero ? (getAgentLocation(state.graph, hero.id)?.id ?? null) : null;
      }
      if (!target) return { error: 'no location given and the hero stands nowhere' };
      if (reach && !REACH_DOMAINS.includes(reach as never)) return { error: `unknown reach "${reach}"` };
      return describeOpeningColoration(
        state.graph,
        target,
        reach ? [reach as import('./types/traits').ReachDomain] : REACH_DOMAINS,
      );
    },

    /**
     * Place-tier census of the coloration line's inputs (THR-1635): Locations with a
     * current culture, with a dominant sphere at or above `SPHERE_FACT_MIN_SHARE`, both,
     * neither; the living cultures with their foundation and variant stamp; and any
     * same-foundation cultures that share a stamp. Read-only.
     */
    getColorationCensus: async () => {
      const state = _gameStateProvider?.();
      if (!state) return { error: 'no live game state' };
      const { buildColorationCensus } = await import('./engine/openingColoration');
      return buildColorationCensus(state.graph);
    },

    /**
     * List the god's active sustained controls ("covenants", THR-613 §5.A): the
     * effectIds, target, and per-tick cost/income the Covenants panel renders. Includes
     * any ids already queued for release this tick (`pendingReleases`). Read-only.
     */
    listControlEffects: () => {
      const state = _gameStateProvider?.();
      if (!state) return { error: 'no live game state' };
      const owner = state.ascendantId;
      const covenants = (state.controlEffects ?? [])
        .filter((e) => e.active && e.ownerId === owner)
        .map((e) => ({
          effectId: e.effectId,
          templateId: e.templateId,
          targetNodeId: e.targetNodeId,
          contested: !!e.encounterNodeId,
          hasCost: Object.values(e.perTickCost).some((v) => (v ?? 0) > 0),
        }));
      return { covenants, pendingReleases: state.pendingControlReleases ?? [] };
    },

    /**
     * Queue a voluntary release of a sustained control (THR-613 §3.4). Mirrors the
     * Covenants panel's Release button headlessly: enqueues the effectId; the next
     * tick's phaseControlEffects lapses it as 'voluntarily_released'. Advance one tick
     * to see the panel row disappear (the queue is consumed there). Returns the queue.
     */
    releaseControl: (effectId: string) => {
      const state = _gameStateProvider?.();
      if (!state) return { error: 'no live game state' };
      const exists = (state.controlEffects ?? []).some((e) => e.effectId === effectId && e.active);
      state.pendingControlReleases = [...(state.pendingControlReleases ?? []), effectId];
      return { success: true, effectId, matchedActiveEffect: exists, pendingReleases: state.pendingControlReleases };
    },

    // ── Encounter step-prose replay records (THR-636) ───────────────────────
    /**
     * Return the captured per-step replay records for an agent's active (or
     * most-recent) unified-action encounter. Resolves the agent by exact id,
     * id prefix, then case-insensitive partial name — same notes as gotoAgent.
     */
    /**
     * THR-1730 — every unified action carrying a minimised-step hold: the step
     * that waits for the player, how long it has waited, and whether Phase 1
     * still honours it (`live`). Empty when nothing is held. Read-only.
     */
    getPlayerHolds: async () => {
      const state = _gameStateProvider?.();
      if (!state) return [];
      const { isPlayerHoldLive } = await import('./engine/playerStepHold');
      return (state.unifiedActions ?? [])
        .filter(a => a.playerHold !== undefined)
        .map(a => ({
          actionId: a.actionId,
          actorId: a.actorId,
          templateId: a.templateId,
          stepIndex: a.playerHold!.stepIndex,
          sinceTick: a.playerHold!.sinceTick,
          heldTicks: Math.max(0, state.tick - a.playerHold!.sinceTick),
          live: isPlayerHoldLive(a, state.graph, state.tick),
        }));
    },

    getStepProse: (agentRef: string) => {
      const state = _gameStateProvider?.();
      if (!state) return { error: 'no live game state' };
      const graph = state.graph;
      const ref = agentRef.trim();
      const lc = ref.toLowerCase();
      const actors = graph.getNodesByType('actor');
      const actor =
        actors.find(n => n.id === ref) ??
        actors.find(n => n.id.startsWith(ref)) ??
        actors.find(n => (n.name ?? '').toLowerCase().includes(lc));
      if (!actor) return { error: `no actor matched "${agentRef}"` };
      const actions = state.unifiedActions ?? [];
      const action =
        actions.find(a => a.actorId === actor.id && !a.resolved) ??
        actions.find(a => a.actorId === actor.id);
      if (!action) return { error: `no unified action for ${actor.name ?? actor.id}` };
      const records = (action.stepProseHistory ?? []) as import('./types/stepProseRecord').StepProseRecord[];
      return { actionId: action.actionId, actorName: actor.name ?? actor.id, records };
    },

    /**
     * THR-694 — scene-context readout for an agent's active (or most-recent) unified
     * action: the resolved scene target (id / name / kind / actor→target relation) and
     * the bound support cast. The DoD state-assertion hook for the Scene Integration
     * slices ("is the scene wired?"). Resolves the agent by exact id, id prefix, then
     * case-insensitive partial name — same notes as gotoAgent. Read-only.
     */
    inspectSceneContext: async (agentRef: string) => {
      const state = _gameStateProvider?.();
      if (!state) return { error: 'no live game state' };
      const graph = state.graph;
      const ref = agentRef.trim();
      const lc = ref.toLowerCase();
      const actors = graph.getNodesByType('actor');
      const actor =
        actors.find(n => n.id === ref) ??
        actors.find(n => n.id.startsWith(ref)) ??
        actors.find(n => (n.name ?? '').toLowerCase().includes(lc));
      if (!actor) return { error: `no actor matched "${agentRef}"` };
      const actions = state.unifiedActions ?? [];
      const action =
        actions.find(a => a.actorId === actor.id && !a.resolved) ??
        actions.find(a => a.actorId === actor.id);
      if (!action) return { error: `no unified action for ${actor.name ?? actor.id}` };
      const { resolveSceneTargetContext, resolveSceneCastContext } =
        await import('./engine/proseEnrichment');
      const target = resolveSceneTargetContext(graph, actor.id, action.targetId);
      const bindings = (action.supportBindings ?? []).map(b => ({
        key: b.key,
        nodeId: b.nodeId,
        name: graph.getNode(b.nodeId)?.name ?? null,
        reused: b.reused,
      }));
      // THR-696 — the cast block prose actually sees: every declared key, resolved to the
      // bound entity's live name or the spec's authored fallback. `bindings` above is the
      // raw binding list; `cast` is what `{cast:<key>}` renders.
      const { getUnifiedTemplateById } = await import('./data/unified-action-templates');
      const template = getUnifiedTemplateById(action.templateId);
      const cast = resolveSceneCastContext(graph, template?.supportBundle, action.supportBindings);
      return {
        actionId: action.actionId,
        templateId: action.templateId,
        targetId: action.targetId,
        targetName: target?.name ?? null,
        targetKind: target?.kind ?? null,
        relation: target?.relation ?? null,
        bindings,
        cast: cast ?? null,
      };
    },

    // ── Ascendant Beats — Divine Cadence (THR-507) ──────────────────────────
    listBeats: async () => {
      const { ASCENDANT_SPINE, ASCENDANT_BEAT_POOL } = await import('./data/ascendant-beat-content');
      const { ALL_DELIVERY_BEATS } = await import('./engine/deliveryBeatAdapter');
      const map = (
        defs: readonly import('./types/ascendantBeat').BeatDefinition[],
        source: 'spine' | 'pool' | 'delivery',
      ) =>
        defs.map((d) => ({
          beatId: d.beatId,
          kind: d.kind,
          source,
          triggerKind: d.trigger.kind,
          minTurn: d.trigger.minTurn ?? null,
          templateId: d.templateId ?? null,
          grantsActionIds: [...(d.grantsActionIds ?? [])],
          weight: d.weight ?? null,
        }));
      return [
        ...map(ASCENDANT_SPINE, 'spine'),
        ...map(ASCENDANT_BEAT_POOL, 'pool'),
        ...map(ALL_DELIVERY_BEATS, 'delivery'),
      ];
    },
    beatSchedule: async () => {
      const { ASCENDANT_SPINE, ASCENDANT_BEAT_POOL } = await import('./data/ascendant-beat-content');
      const { eligibleDeliveryBeats } = await import('./engine/deliveryBeatAdapter');
      const state = _gameStateProvider?.();
      const beats = state?.ascendantBeats;
      if (!state || !beats) {
        return {
          available: false,
          turn: state?.tick ?? 0,
          spineCursor: -1,
          spineLength: ASCENDANT_SPINE.length,
          nextSpineBeatId: null,
          lastBeatTurn: 0,
          pending: null,
          eligiblePool: ASCENDANT_BEAT_POOL.map((b) => b.beatId),
          poolSize: ASCENDANT_BEAT_POOL.length,
          runUnlockedActionIds: [...(state?.unlockedActionIds ?? [])],
          history: [],
        };
      }
      const nextSpineBeatId =
        beats.spineCursor >= 0 && beats.spineCursor < ASCENDANT_SPINE.length
          ? ASCENDANT_SPINE[beats.spineCursor].beatId
          : null;
      // The Director draws from the base pool merged with delivery beats not yet
      // delivered this run (THR-506) — reflect that combined set honestly.
      const eligiblePoolIds = [
        ...ASCENDANT_BEAT_POOL.map((b) => b.beatId),
        ...eligibleDeliveryBeats(beats.history.map((h) => h.beatId)).map((b) => b.beatId),
      ];
      return {
        available: true,
        turn: state.tick,
        spineCursor: beats.spineCursor,
        spineLength: ASCENDANT_SPINE.length,
        nextSpineBeatId,
        lastBeatTurn: beats.lastBeatTurn,
        pending: beats.pending
          ? {
            beatId: beats.pending.beatId,
            kind: beats.pending.kind,
            offeredTurn: beats.pending.offeredTurn,
            triggerKind: beats.pending.trigger.kind,
            // THR-522: the Director-bound subject(s) (e.g. the introduced culture/faction),
            // with resolved names so the inspector can show what the beat will name.
            boundNodeIds: [...beats.pending.boundNodeIds],
            boundNames: beats.pending.boundNodeIds.map((id) => state.graph.getNode(id)?.name ?? id),
          }
          : null,
        eligiblePool: eligiblePoolIds,
        poolSize: eligiblePoolIds.length,
        runUnlockedActionIds: [...(state.unlockedActionIds ?? [])],
        history: beats.history.map((h) => ({
          beatId: h.beatId,
          kind: h.kind,
          resolvedTurn: h.resolvedTurn,
          outcome: h.outcome,
          grantedActionIds: [...h.grantedActionIds],
        })),
      };
    },
    fireBeat: (beatId: string) =>
      _beatBridge?.fireBeat(beatId) ?? { success: false, message: 'Game not loaded' },
    forceOffering: () =>
      _beatBridge?.forceOffering?.() ?? { success: false, message: 'Game not loaded' },
    grantUnlock: (actionId: string) =>
      _beatBridge?.grantUnlock(actionId) ?? { success: false, message: 'Game not loaded' },
    resolveBeat: (chosenActionId?: string) =>
      _beatBridge?.resolveBeat(chosenActionId) ?? { success: false, message: 'Game not loaded' },
    /** @internal GameView registers its beat bridge here */
    _registerBeatBridge: (cb) => { _beatBridge = cb as BeatBridge; },

    // ── Buy your spheres (THR-1749) ──────────────────────────────────────────
    /**
     * The god's sphere identity: the bought vector (or the preset fallback when the
     * node carries none), the derived primary / secondary, and which of the two it is.
     */
    getAscendantSpheres: async () => {
      const { getSpherePoints, getSpherePointsSource, deriveAlignmentFromPoints } = await import('./engine/spherePoints');
      const state = _gameStateProvider?.();
      const graph = _graphProvider?.();
      if (!state || !graph) return null;
      const node = graph.getNode(state.ascendantId);
      if (!node) return null;
      const spherePoints = getSpherePoints(node.properties);
      return {
        spherePoints,
        derived: deriveAlignmentFromPoints(spherePoints),
        stored: (node.properties.sphereAlignment as { primary: string; secondary: string } | undefined) ?? null,
        source: getSpherePointsSource(node.properties),
      };
    },

    // ── Dominion (THR-1748) ──────────────────────────────────────────────────
    /** The Dominion band of any object for the god, with the debug-only reasons. */
    getDominion: async (objectId: string) => {
      const { dominionOf, buildTendingIndex, isTended, placeOf, rebukeTendingOf } = await import('./engine/dominion');
      const state = _gameStateProvider?.();
      const graph = _graphProvider?.();
      if (!state || !graph || !graph.getNode(objectId)) return null;
      const read = dominionOf(graph, state.ascendantId, objectId);
      const index = buildTendingIndex(graph, state.ascendantId, state.controlEffects,
        (id) => dominionOf(graph, state.ascendantId, id).band, rebukeTendingOf(state));
      const place = placeOf(graph, objectId);
      return {
        band: read.band,
        match: read.reason.match,
        power: read.reason.power,
        kind: read.reason.kind,
        readThrough: read.reason.readThrough,
        tendedBy: place ? isTended(index, place.id) : null,
      };
    },
    /** THR-1750 — switch the Dominion map lens on or off; returns the new state (false before a game). */
    setDominionLens: async (on: boolean) => _dominionLens?.set(on) ?? false,
    /** THR-1750 — the lens state and the projection's counts (computed even while the lens is off). */
    getDominionLens: async () => _dominionLens?.get() ?? null,
    /** THR-1878 — turn a map lens on (by its MAP_LENSES id) or off (null); an unknown id returns { error }. */
    setMapLens: async (id: string | null) => _mapLens?.set(id) ?? { error: 'No game is running.' },
    /** THR-1878 — the lens that is on, whether it is held off, its lit hexes, marks by kind and legend head. */
    getMapLens: async () => _mapLens?.get() ?? null,
    /** THR-1878 — hold the lens layer off as the Stage would (D2); the button stays pressed. */
    setLensSuppressed: async (on: boolean) => _mapLens?.setSuppressed(on) ?? false,
    /** @internal GameView registers the lens bridge here */
    _registerMapLensBridge: (bridge) => { _mapLens = bridge as typeof _mapLens; },
    /** THR-1893 — what the frame drew: the Ledger rail's state, tab and strip, and the measured map share. */
    getFrameState: async () => (await import('./components/Game/frame/frameDebugState')).readFrameState(),
    /** THR-1893 — force the Inspector input the Ledger rail folds on (THR-1876 writes it once it lands). */
    setFrameInspectorOpen: async (open: boolean) => _frameBridge?.setInspectorOpen(open) ?? false,
    /** @internal the Ledger rail registers the frame bridge here */
    _registerFrameBridge: (bridge) => { _frameBridge = bridge; },
    pushNeedsYouFixture: async (opts) => _topBarBridge?.pushNeedsYouFixture(opts) ?? { pushed: 0 },
    setFrameFixture: async (fixture) => _topBarBridge?.setFrameFixture(fixture) ?? false,
    pushToastFixture: async (target, message) => { _topBarBridge?.pushToastFixture?.(target, message); },
    getListDressing: async () => (await import('./components/Game/listDressing')).readListDressing(),
    _registerTopBarBridge: (bridge) => { _topBarBridge = bridge; },
    getAccountRecord: async () => _accountBridge?.get() ?? null,
    /** THR-1843 — the echoes this world placed at creation (host, band, lift). Null before a game. */
    getSeededEchoes: async () => {
      const state = _gameStateProvider?.();
      if (!state) return null;
      return state.seededEchoes ?? { seeded: [], skipped: [] };
    },
    previewRunEnd: async () => _accountBridge?.previewRunEnd() ?? null,
    endAge: async () => _accountBridge?.endAge() ?? false,
    beginTwilight: async () => _accountBridge?.beginTwilight?.() ?? false,
    getTwilightBeats: async () => _accountBridge?.getTwilightBeats?.() ?? null,
    _registerAccountBridge: (bridge) => { _accountBridge = bridge as typeof _accountBridge; },
    /** THR-1750 — one hex's projected band, the place that lent it, and whether it sits on the frontier. */
    getDominionHex: async (col: number, row: number) => _dominionLens?.hex(col, row) ?? null,
    /** @internal GameView registers the lens here */
    _registerDominionLensBridge: (bridge) => { _dominionLens = bridge as typeof _dominionLens; },
    /** THR-1902 — the map chrome's state: `fog` says what uncharted land shows. */
    getMapChrome: async () => _mapChrome?.get() ?? null,
    /** @internal HexMapV2 registers the map chrome here */
    _registerMapChromeBridge: (bridge) => { _mapChrome = bridge; },
    /** THR-1822 — the view model a screen is given, by selector id (args default to the screen's own). */
    getView: async (id: string, args?: unknown) => _viewBridge?.get(id, args) ?? null,
    /** THR-1822 — every registered view-model selector with its invalidation class. */
    listViews: async () => _viewBridge?.list() ?? [],
    /** THR-1822 — the view cache's entries and per-selector hits, misses, rebuilds and fallbacks. */
    getViewCacheStats: async () => _viewBridge?.stats() ?? null,
    /** @internal GameView registers the view-model seam here */
    _registerViewBridge: (bridge) => { _viewBridge = bridge; },
    getInspectorLab: async () => _inspectorLabBridge?.() ?? null,
    _registerInspectorLabBridge: (bridge) => { _inspectorLabBridge = bridge; },
    getInspectorState: async () => _inspectorBridge?.getState() ?? null,
    openInInspector: async (kind, id, mode) => _inspectorBridge?.open(kind, id, mode) ?? false,
    _registerInspectorBridge: (bridge) => { _inspectorBridge = bridge; },
    getArmedTargets: async () => _armedBridge?.getTargets() ?? null,
    armCard: async (actionId: string) => _armedBridge?.arm(actionId) ?? false,
    chooseArmedTarget: async (kind: string, id: string) => _armedBridge?.choose(kind, id) ?? null,
    castArmed: async () => _armedBridge?.cast() ?? { cast: false, reason: 'no game running' },
    disarmCard: async () => { _armedBridge?.disarm(); return true; },
    _registerArmedBridge: (bridge) => { _armedBridge = bridge; },
    /** How many top-level places stand in each band. */
    getDominionCensus: async () => {
      const [{ dominionOf }, { getLocationNodes }] = await Promise.all([
        import('./engine/dominion'),
        import('./engine/sublocationShape'),
      ]);
      const state = _gameStateProvider?.();
      const graph = _graphProvider?.();
      if (!state || !graph) return null;
      const census = { hostile: 0, foreign: 0, touched: 0, held: 0, sovereign: 0 };
      for (const place of getLocationNodes(graph)) census[dominionOf(graph, state.ascendantId, place.id).band]++;
      return census;
    },
    /** The god's power factor, baseline and attunement marks crossed per bought sphere. */
    getGodPower: async () => {
      const [{ dominionPower, dominionPowerRaw, dominionPowerBaseline, getAttunementMarksCrossed, godSpherePoints }, { DOMINION_POWER_CAP }] =
        await Promise.all([import('./engine/dominion'), import('./data/dominion-content')]);
      const state = _gameStateProvider?.();
      const graph = _graphProvider?.();
      if (!state || !graph) return null;
      const points = godSpherePoints(graph, state.ascendantId);
      const marksCrossed: Partial<Record<string, number>> = {};
      for (const [sphere, p] of Object.entries(points)) {
        if (p && p > 0) marksCrossed[sphere] = getAttunementMarksCrossed({ ...state, graph }, sphere as never);
      }
      return {
        power: dominionPower(graph, state.ascendantId),
        capped: dominionPowerRaw(graph, state.ascendantId) >= DOMINION_POWER_CAP,
        baseline: dominionPowerBaseline(graph, state.ascendantId),
        marksCrossed,
      };
    },

    // ── Reach signatures — map signifiers + surfacing (THR-554) ─────────────
    /**
     * List the eight reach signatures with their run-unlock status and the
     * ascendant's primary-sphere power multiplier. The three engine-backed
     * signatures (iron/warhost, veil/rift, stone/wonder) leave an on-map
     * footprint rendered by the reach-signature signifier layer.
     */
    listSignatures: async () => {
      const [{ REACH_SIGNATURE_CONTENT_TEMPLATES }, { spherePowerMultiplier }, { getAscendantPrimarySphere }] =
        await Promise.all([
          import('./data/reach-signature-content'),
          import('./engine/sphereScaling'),
          import('./engine/ascendantExpression'),
        ]);
      const state = _gameStateProvider?.();
      const graph = _graphProvider?.();
      const unlocked = new Set(state?.unlockedActionIds ?? []);
      const ENGINE_BACKED = new Set(['iron', 'veil', 'stone']);
      const primarySphere = state && graph ? getAscendantPrimarySphere(graph, state.ascendantId) : undefined;
      const scores = state && graph
        ? (graph.getNode(state.ascendantId)?.properties.sphereAffinity as { scores?: Record<string, number> } | undefined)?.scores
        : undefined;
      const sphereScore = (primarySphere && scores?.[primarySphere]) ?? 0;
      const primaryMultiplier = spherePowerMultiplier(sphereScore);
      return {
        primarySphere: primarySphere ?? null,
        sphereScore,
        primaryMultiplier,
        runUnlockedActionIds: [...unlocked],
        signatures: REACH_SIGNATURE_CONTENT_TEMPLATES.map((t) => ({
          reach: t.reach,
          templateId: t.id,
          name: t.name,
          unlocked: unlocked.has(t.id),
          engineBacked: ENGINE_BACKED.has(t.reach),
        })),
      };
    },
    /**
     * Fire a reach signature (dev/QA): grant its unlock so it enters
     * runUnlockedActionIds, and — for the three engine-backed reaches — mint a
     * minimal on-map footprint (warhost actor / rift control effect / unique
     * location) matching the reach-signature marker detection contract, so the
     * signifier renders for visual verification. Returns the sphere-scaled
     * magnitude the signature would resolve with. Advance one tick to force a
     * re-render if the sim is paused.
     */
    fireSignature: async (reach: string) => {
      const state = _gameStateProvider?.();
      const graph = _graphProvider?.();
      const runtime = _runtimeProvider?.();
      if (!state || !graph) return { success: false, message: 'Game not loaded' };

      const [
        { REACH_SIGNATURE_CONTENT_TEMPLATES, SIGNATURE_BESPOKE_BASE_VALUE, GREAT_WORK_UNIQUE_TAG },
        { spherePowerMultiplier },
        { getAscendantPrimarySphere },
        { touchWorld, touchStructure },
        { UNIQUE_LOCATION_GENERATOR },
      ] = await Promise.all([
        import('./data/reach-signature-content'),
        import('./engine/sphereScaling'),
        import('./engine/ascendantExpression'),
        import('./engine/simulationRuntime'),
        import('./engine/reachSignatureMarkers'),
      ]);

      const template = REACH_SIGNATURE_CONTENT_TEMPLATES.find((t) => t.reach === reach);
      if (!template) return { success: false, message: `No reach signature for reach '${reach}'` };

      // 1. Grant the unlock → runUnlockedActionIds. The grant applies via a
      //    React state update, so `state.unlockedActionIds` read synchronously
      //    below is stale — trust the grant result for the `unlocked` field.
      const grant = _beatBridge?.grantUnlock(template.id);

      // 2. Sphere-scaled magnitude (real scaling).
      const primarySphere = getAscendantPrimarySphere(graph, state.ascendantId);
      const scores = (graph.getNode(state.ascendantId)?.properties.sphereAffinity as { scores?: Record<string, number> } | undefined)?.scores;
      const sphereScore = (primarySphere && scores?.[primarySphere]) ?? 0;
      const multiplier = spherePowerMultiplier(sphereScore);
      const scaledMagnitude = multiplier * SIGNATURE_BESPOKE_BASE_VALUE;

      // 3. Materialize a minimal footprint for the engine-backed reaches (DEV only).
      const baseLoc = graph.getNodesByType('location').find(
        (n) => typeof n.properties.hexCol === 'number' && typeof n.properties.hexRow === 'number',
      );
      let materialized: { kind: string; id: string; hexCol: number; hexRow: number } | null = null;
      if (baseLoc && (reach === 'iron' || reach === 'veil' || reach === 'stone')) {
        const baseCol = baseLoc.properties.hexCol as number;
        const baseRow = baseLoc.properties.hexRow as number;
        if (reach === 'iron') {
          const armyId = `debug_warhost_${state.tick}`;
          if (!graph.getNode(armyId)) {
            graph.addNode({ id: armyId, type: 'actor', name: 'Debug Warhost', properties: { actorType: 'group', groupKind: 'army', warhost: true } });
            graph.addEdge({ id: `located_at_${armyId}`, source: armyId, target: baseLoc.id, type: 'located_at', properties: {} });
          }
          materialized = { kind: 'warhost', id: armyId, hexCol: baseCol, hexRow: baseRow };
        } else if (reach === 'veil') {
          const effectId = `debug_rift_${state.tick}`;
          const riftEffect = {
            effectId, templateId: template.id, ownerId: state.ascendantId,
            targetHexCol: baseCol, targetHexRow: baseRow + 2, targetNodeId: baseLoc.id,
            establishedTick: state.tick, ritualEssenceInvested: 0,
            perTickCost: {}, perTickMutations: [], perTickGraphOps: [],
            perTickSphereInfluence: { sphere: primarySphere ?? 'mind', magnitude: scaledMagnitude, cap: 100 },
            active: true, ticksActive: 0,
            narrativeTemplates: { established: 'Debug rift.', active: 'Debug rift.', lapsed: 'Debug rift.' },
          } as import('./types/controlEffect').ControlEffect;
          state.controlEffects = [...(state.controlEffects ?? []).filter((e) => e.effectId !== effectId), riftEffect];
          materialized = { kind: 'rift', id: effectId, hexCol: baseCol, hexRow: baseRow + 2 };
        } else {
          const wonderId = `debug_wonder_${state.tick}`;
          if (!graph.getNode(wonderId)) {
            graph.addNode({
              id: wonderId, type: 'location', name: 'The Great Work (debug)',
              properties: {
                hexCol: baseCol + 2, hexRow: baseRow, locationSubtype: 'master_forge', locationType: 'master_forge',
                unique: true, uniqueTag: GREAT_WORK_UNIQUE_TAG, generatedBy: UNIQUE_LOCATION_GENERATOR,
              },
            });
          }
          materialized = { kind: 'wonder', id: wonderId, hexCol: baseCol + 2, hexRow: baseRow };
        }
        if (runtime) { touchWorld(runtime); touchStructure(runtime); }
      }

      return {
        success: true,
        reach,
        templateId: template.id,
        unlocked: grant?.success === true || (state.unlockedActionIds ?? []).includes(template.id),
        primarySphere: primarySphere ?? null,
        sphereScore,
        multiplier,
        scaledMagnitude,
        materialized,
      };
    },

    // ── Scene snapshot + coordinate conversion for interface playtests ───────
    snapshotScene: async () => _sceneSnapshot?.() ?? getEmptySceneSnapshot(),
    getViewportForHex: (col: number, row: number) => _viewportForHex?.(col, row) ?? null,
    getHexAtViewport: (x: number, y: number) => _hexAtViewport?.(x, y) ?? null,
    getOpenModals: async () => _openModalsProvider?.() ?? [],
    // THR-1884: every open escape layer, topmost first — the order Escape closes
    // them in. Dynamic import keeps the registry out of this module's static graph.
    getEscapeLayers: async () => (await import('./components/shared/useEscapeLayer')).getEscapeLayers(),
    // THR-1885: every mounted count chip, read from its data attributes (Law 40 — opening a
    // list never clears its count). Dynamic import keeps Chip out of this module's static graph.
    getCountChips: async () => (await import('./components/shared/Chip')).readCountChips(),
    // THR-2102: what the open ceremony drew, off its DOM. Dynamic import, as above.
    getCeremonyDressing: async () => (await import('./components/Game/hosts/ceremonyDressing')).readCeremonyDressing(),
    getInterruptState: async () => _interruptStateProvider?.()
      ?? { open: [], wasRunningBeforeInterrupt: null, queuedPopups: 0, running: false, heldArrivals: [], heldEncounter: null, rendering: [], foreground: null, stage: null, held: [], homedSurfaces: [] },
    getStage: async () => _stageProvider?.() ?? {
      open: null, vm: null, held: [], panelRect: null, windowRect: null, litHexScreen: null, litHexInWindow: false,
      camera: null, afterClose: null, mapDim: null,
      folded: { inspector: false, ledgerRail: false, lensSuppressed: false, mapControlsHidden: false },
      scrollingBelowCap: [],
      handCardsBelowBar: 0,
      dressing: { face: 'none', labelIcons: [], consequenceIcons: [], relicTiles: 0 },
      anatomy: { titleSizePx: 0, titleIsLargestHeaderText: false, fold: { title: false, now: null, firstSceneLine: null, firstHandRow: null, commit: null } },
    },
    openHomedSurface: async (kind: string) => _openHomedSurfaceCb?.(kind) ?? { opened: false, reason: 'Game not loaded' },
    getClockHold: async () => _clockHoldProvider?.()
      ?? { held: false, holder: null, runsOnAfter: null },
    getActiveUIState: async () => {
      const openModals = _openModalsProvider?.() ?? [];
      const uiState = _activeUIStateProvider?.() ?? getEmptyActiveUIState();
      return { ...uiState, openModals };
    },
    getEventsSince: async (tick: number) => {
      const state = _gameStateProvider?.();
      const recentEvents = state?.recentEvents ?? [];
      return recentEvents.filter((event) => event.tick > tick);
    },
    _registerSceneSnapshot: (fn: () => SceneSnapshot) => { _sceneSnapshot = fn; },
    _registerViewportForHex: (fn: (col: number, row: number) => ViewportHexProjection | null) => { _viewportForHex = fn; },
    _registerHexAtViewport: (fn: (x: number, y: number) => { col: number; row: number } | null) => { _hexAtViewport = fn; },
    _registerOpenModalsProvider: (fn: () => string[]) => { _openModalsProvider = fn; },
    _registerInterruptStateProvider: (fn: () => DebugInterruptState) => { _interruptStateProvider = fn; },
    _registerStageProvider: (fn: () => import('./debug-bridge.d').DebugStageState) => { _stageProvider = fn; },
    _registerOpenHomedSurface: (fn: (kind: string) => Promise<import('./debug-bridge.d').DebugOpenHomedSurfaceResult>) => { _openHomedSurfaceCb = fn; },
    _registerClockHoldProvider: (fn: () => DebugClockHold) => { _clockHoldProvider = fn; },
    _registerOpeningUiProvider: (fn: () => { arrivalBeatOffered: boolean; clockEverRan: boolean }) => { _openingUiProvider = fn; },
    _registerOpeningRevealProvider: (fn: () => import('./engine/openingReveal').OpeningReveal) => { _openingRevealProvider = fn; },
    getGiftDelivery: async () => _giftDeliveryProvider?.()
      ?? { pendingBeatId: null, entered: false, heldBy: [], heldBySurfaces: [], msSinceLastInput: 0 },
    _registerGiftDeliveryProvider: (fn: () => DebugGiftDelivery) => { _giftDeliveryProvider = fn; },
    getChapterAnswer: async () => _chapterAnswerProvider?.()
      ?? { state: 'none', actionId: null, stepIndex: null, chapterName: null, ticksRun: 0 },
    _registerChapterAnswerProvider: (fn: () => DebugChapterAnswer) => { _chapterAnswerProvider = fn; },

    // ── The ref router (THR-1490) ───────────────────────────────────────────
    /**
     * Both surface records, as data. The state assertion a browser-verify run cites: it
     * proves the registry the router read is the one this build shipped, which a
     * screenshot of an open card cannot.
     */
    getSurfaceRegistry: async () => {
      const { SURFACE_BY_WORLD_REF, SURFACE_BY_CONTENT_KIND } = await import('./data/surface-registry');
      return { worldRef: SURFACE_BY_WORLD_REF, content: SURFACE_BY_CONTENT_KIND };
    },
    /**
     * Dialogue contexts (THR-1586): the surface → context registry as shipped, plus the
     * `data-dialog-context` of every dialog panel mounted right now. The state assertion
     * for a palette browser-verify run — it proves which context the on-screen dialog
     * *declared*, which a screenshot cannot.
     */
    getDialogContexts: async () => {
      const { DIALOG_CONTEXT_SURFACES } = await import('./components/shared/dialogContext');
      const open = typeof document === 'undefined'
        ? []
        : Array.from(document.querySelectorAll('[data-dialog-context]'))
          .map((el) => el.getAttribute('data-dialog-context') ?? '')
          .filter(Boolean);
      return { surfaces: DIALOG_CONTEXT_SURFACES, open };
    },
    /**
     * Dialog size tiers (THR-1820, Law 57): the registry plus, for every open dialog
     * panel (`[data-dialog-size]`), its tier, measured size, cap at this viewport,
     * whether it is at the height cap, and `scrollingBelowCap` — every scroll box
     * inside it that scrolls while the panel is still below its cap. An empty
     * `scrollingBelowCap` on every open dialog is Law 57's machine check. DOM only.
     */
    getDialogSizes: async () => {
      const ds = await import('./components/shared/dialogSize');
      if (typeof document === 'undefined' || typeof window === 'undefined') {
        return { surfaces: ds.DIALOG_SIZE_SURFACES, open: [] };
      }
      const rootPx = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const toPx = (value: string, fallback: string): number => {
        const v = (value || fallback).trim();
        const n = parseFloat(v);
        if (!Number.isFinite(n)) return 0;
        return v.endsWith('rem') ? n * rootPx : n;
      };
      const rootStyle = getComputedStyle(document.documentElement);
      const gutterPx = toPx(rootStyle.getPropertyValue('--dialog-gutter'), ds.DIALOG_GUTTER_FALLBACK);
      const capHeightPx = Math.round(window.innerHeight * 0.85 * 100) / 100;
      const describe = (el: Element): string => {
        const testId = el.getAttribute('data-testid');
        if (testId) return `[data-testid="${testId}"]`;
        const cls = (el.getAttribute('class') ?? '').trim().split(/\s+/).filter(Boolean).slice(0, 2).join('.');
        return `${el.tagName.toLowerCase()}${cls ? `.${cls}` : ''}`;
      };
      const open = Array.from(document.querySelectorAll('[data-dialog-size]')).map((panel) => {
        const size = (panel.getAttribute('data-dialog-size') ?? 'free') as 's' | 'm' | 'l' | 'xl' | 'free';
        const rect = panel.getBoundingClientRect();
        const tierWidthPx = size === 'free'
          ? parseFloat(getComputedStyle(panel).maxWidth) || rect.width
          : toPx(rootStyle.getPropertyValue(ds.DIALOG_SIZE_WIDTH_VAR[size]), ds.DIALOG_SIZE_FALLBACK[size]);
        const capWidthPx = Math.min(tierWidthPx, window.innerWidth - 2 * gutterPx);
        const atCap = rect.height >= capHeightPx - ds.DIALOG_CAP_TOLERANCE_PX;
        const scrollingBelowCap: Array<{ element: string; axis: 'y' | 'x' }> = [];
        if (!atCap) {
          for (const el of [panel, ...Array.from(panel.querySelectorAll('*'))]) {
            const cs = getComputedStyle(el);
            if (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1) {
              scrollingBelowCap.push({ element: describe(el), axis: 'y' });
            }
            if (/(auto|scroll)/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + 1) {
              scrollingBelowCap.push({ element: describe(el), axis: 'x' });
            }
          }
        }
        return {
          label: panel.getAttribute('aria-label') ?? panel.closest('[aria-label]')?.getAttribute('aria-label') ?? null,
          size,
          widthPx: Math.round(rect.width * 100) / 100,
          heightPx: Math.round(rect.height * 100) / 100,
          capWidthPx: Math.round(capWidthPx * 100) / 100,
          capHeightPx,
          atCap,
          scrollingBelowCap,
        };
      });
      return { surfaces: ds.DIALOG_SIZE_SURFACES, open };
    },
    /**
     * The 1440p layout contract (THR-1819): the live tier and root size, every layout
     * and type token as `:root` resolves it, the measured top bar and rails, and the
     * map share at this viewport from the token table. The state assertion for a
     * layout browser-verify run; the frame / Inspector / Stage builds reuse it to prove
     * they consume the tokens. `measured.*` is null for an element not mounted.
     */
    getLayoutContract: async () => {
      const lc = await import('./components/shared/layoutContract');
      const hasDom = typeof window !== 'undefined' && typeof document !== 'undefined';
      const width = hasDom ? window.innerWidth : 0;
      const height = hasDom ? window.innerHeight : 0;
      const tier = lc.layoutTierFor(width);
      const names = [
        ...Object.keys(lc.FRAME_TOKENS_PX.base),
        '--panel-padding', '--tooltip-max-w', '--hovercard-w', '--toast-w',
        '--stage-compact-w', '--measure-prose', '--modal-max-h', '--dialog-s-w', '--dialog-m-w',
        ...Object.keys(lc.TYPE_SCALE_REM).map((step) => `--text-${step}`),
      ];
      const tokens: Record<string, string> = {};
      const rootStyle = hasDom ? getComputedStyle(document.documentElement) : null;
      for (const name of names) tokens[name] = rootStyle?.getPropertyValue(name).trim() ?? '';
      const measure = (selector: string, axis: 'width' | 'height'): number | null => {
        if (!hasDom) return null;
        const el = document.querySelector(selector);
        if (!el) return null;
        return Math.round(el.getBoundingClientRect()[axis] * 100) / 100;
      };
      const t = lc.FRAME_TOKENS_PX[tier];
      const screen = { w: width, h: height };
      return {
        tier,
        viewport: { width, height },
        rootFontPx: lc.rootFontPx(),
        tokens,
        measured: {
          topBarPx: measure('[data-testid="game-topbar"]', 'height'),
          godRailPx: measure('aside[aria-label="Ascendant status"]', 'width'),
          ledgerRailPx: measure('[data-testid="right-sidebar"]', 'width'),
        },
        mapShare: {
          railsOpen: lc.mapShare(screen, t['--rail-left-w'] + t['--rail-right-w'], t['--topbar-height']),
          inspectorDocked: lc.mapShare(
            screen,
            t['--rail-left-w'] + t['--rail-strip-w'] + t['--inspector-w'],
            t['--topbar-height'],
          ),
        },
      };
    },
    /**
     * Drive the router headlessly. Returns what it resolved, so a verification run can
     * assert the *routing decision* rather than infer it from pixels.
     *
     * Returns null when no router is mounted (no game view on screen).
     */
    openRef: async (kind: string, id: string, mode: 'hover' | 'card' | 'sheet' = 'card') => {
      const { isWorldRefKind } = await import('./types/worldRef');
      const { isContentObjectKindId } = await import('./types/contentRef');
      const isContent = isContentObjectKindId(kind);
      if (!isWorldRefKind(kind) && !isContent) {
        console.warn(`[__DEBUG.openRef] "${kind}" is neither a WorldRefKind nor a ContentObjectKindId`);
        return null;
      }
      if (!_refRouterOpen) {
        console.warn('[__DEBUG.openRef] no ref router mounted — is the game view open?');
        return null;
      }
      const { SURFACE_BY_WORLD_REF, SURFACE_BY_CONTENT_KIND } = await import('./data/surface-registry');
      const row = isContent ? SURFACE_BY_CONTENT_KIND[kind] : SURFACE_BY_WORLD_REF[kind];
      // A hover needs an anchor element and there is none in a headless call, so it is
      // refused by name rather than silently doing nothing.
      if (mode === 'hover') {
        console.warn('[__DEBUG.openRef] hover needs an anchor element; use "card"');
        return null;
      }
      _refRouterOpen({ kind, id }, mode);
      return { kind, id, mode, card: row.card, sheet: row.sheet };
    },
    /** @internal GameView registers the live router's `open` here */
    _registerRefRouterOpen: (fn: ((ref: { kind: string; id: string }, mode: 'card' | 'sheet') => void) | null) => {
      _refRouterOpen = fn;
    },
    _registerActiveUIStateProvider: (fn: () => ActiveUIState) => { _activeUIStateProvider = fn; },

    // ── Narrative-interrupt levers for browser verification (THR-1019) ───────
    dismissBeats: async () => {
      const { DEBUG_DISMISS_BEATS_MAX_PASSES, DISMISSABLE_BEAT_SURFACES } =
        await import('./components/Game/beatDismissal');
      const surfaces: import('./components/Game/beatDismissal').BeatInterruptSurface[] = [];
      let passes = 0;
      let exhausted = false;

      // Beats chain — resolving one can offer the next — and each successor only
      // becomes visible after React re-renders and GameView re-registers the
      // dismisser. So drain in passes with a macrotask yield between them rather
      // than looping inside a single closure over stale state.
      for (;;) {
        if (passes >= DEBUG_DISMISS_BEATS_MAX_PASSES) { exhausted = true; break; }
        const cleared = (_beatDismisser?.() ?? []).filter(record => record.dismissed);
        passes += 1;
        if (cleared.length === 0) break;
        surfaces.push(...cleared.map(record => record.surface));
        await new Promise(resolve => setTimeout(resolve, 0));
      }

      const dismissable = new Set<string>(DISMISSABLE_BEAT_SURFACES);
      return {
        dismissed: surfaces.length,
        surfaces,
        passes,
        exhausted,
        remaining: (_openModalsProvider?.() ?? []).filter(modal => dismissable.has(modal)),
      };
    },
    suppressBeats: (enabled = true) => {
      _beatSuppressionActive = enabled;
      _beatSuppressionSetter?.(enabled);
      return _beatSuppressionActive;
    },
    isBeatSuppressionActive: () => _beatSuppressionActive,

    /**
     * THR-1414: stage a premonition on an agent so the surface can be reached on
     * demand instead of waiting for the gate chain to coincide.
     *
     * `'whisper'` builds the real whisper the agent would receive — same nudge
     * derivation, same prose — and queues it **visible immediately** (no 10-tick
     * display delay), so the modal opens on the next render.
     *
     * `'compulsion'` cannot be built here: a compulsion is composed from the agent's
     * actual scored encounter candidates, which exist only inside the decision phase.
     * So this arms a one-shot flag and the next `tick(1)` emits a real one at the
     * real scoring moment. Advance one tick, then read `getOpenModals()`.
     *
     * `agentQuery` takes `@hero`, an agent id, an id prefix, or a partial name.
     */
    forcePremonition: async (agentQuery: string, kind: 'whisper' | 'compulsion' = 'whisper') => {
      if (kind !== 'whisper' && kind !== 'compulsion') {
        return { error: `forcePremonition: kind must be 'whisper' or 'compulsion', got ${String(kind)}` };
      }
      if (!_forcePremonitionCb) return { error: 'Game not loaded' };
      const node = await resolveAgentNode(agentQuery);
      if (!node) return { error: `No agent matching '${agentQuery}'` };
      return _forcePremonitionCb(node.id, kind);
    },
    /**
     * THR-1926 — a threaded mortal's Crossroads reading: the snapshot written at their
     * last full decision, its settledness word, the held lean, and the forecast word
     * for each option (`away` on the first option only).
     */
    getCrossroads: async (agentQuery: string) => {
      const state = _gameStateProvider?.();
      if (!state) return { error: 'Game not loaded' };
      const node = await resolveAgentNode(agentQuery);
      if (!node) return { error: `No agent matching '${agentQuery}'` };
      const cr = await import('./engine/crossroads');
      const snapshot = cr.readCrossroadsSnapshot(node.properties.crossroads);
      const lean = cr.readCrossroadsLean(node.properties.crossroadsLean);
      const forecasts: import('./debug-bridge.d').DebugCrossroadsState['forecasts'] = {};
      snapshot?.options.forEach((o, i) => {
        forecasts[i] = {
          toward: cr.forecastLean(snapshot, { ...o, direction: 'toward' }),
          ...(i === 0 ? { away: cr.forecastLean(snapshot, { ...o, direction: 'away' }) } : {}),
        };
      });
      return {
        agentId: node.id,
        agentName: node.name,
        snapshot,
        settledness: cr.settledness(snapshot),
        lean,
        forecasts,
      };
    },
    /**
     * THR-1926 — lean on option `optionIndex` of the mortal's current reading, through
     * the same placement and spend the Inspector row will use. Browser-verify only.
     */
    leanCrossroads: async (agentQuery: string, optionIndex: number, direction: 'toward' | 'away' = 'toward') => {
      if (direction !== 'toward' && direction !== 'away') {
        return { error: `leanCrossroads: direction must be 'toward' or 'away', got ${String(direction)}` };
      }
      if (!_crossroadsLeanCb) return { error: 'Game not loaded' };
      const node = await resolveAgentNode(agentQuery);
      if (!node) return { error: `No agent matching '${agentQuery}'` };
      return _crossroadsLeanCb(node.id, optionIndex, direction);
    },
    /** @internal the debug levers hook registers its Crossroads placer here */
    _registerCrossroadsLean: (
      fn: (agentId: string, optionIndex: number, direction: 'toward' | 'away') => import('./debug-bridge.d').DebugCrossroadsLeanResult,
    ) => { _crossroadsLeanCb = fn; },
    /** @internal GameView registers its premonition stager here */
    _registerForcePremonition: (
      fn: (agentId: string, kind: 'whisper' | 'compulsion') => import('./debug-bridge.d').ForcePremonitionResult,
    ) => { _forcePremonitionCb = fn; },

    _registerBeatDismisser: (fn: () => import('./components/Game/beatDismissal').BeatDismissalRecord[]) => {
      _beatDismisser = fn;
    },
    _registerBeatSuppression: (fn: (enabled: boolean) => void) => {
      _beatSuppressionSetter = fn;
      // Re-assert across remounts so a suppression set before navigation survives.
      if (_beatSuppressionActive) fn(true);
    },

    // ── Omniscience mode: bypass familiarity gating on agent character sheets ──
    toggleOmniscience: () => _omniscienceToggle?.() ?? false,
    setOmniscience: (enabled: boolean) => { _omniscienceToggle?.(enabled); },
    _registerOmniscienceToggle: (fn: (enabled?: boolean) => boolean) => { _omniscienceToggle = fn; },

    // ── Ascendant Bar: quintessence debug helpers (THR-184) ───────────────
    setQuintessence: (ratio: number) => {
      const clamped = Math.max(0, Math.min(1, ratio));
      _setQuintessenceCb?.(clamped);
    },
    setBand: (band: string) => {
      const BAND_MIDPOINTS: Record<string, number> = {
        transcendent: 1.0, healthy: 0.75, strained: 0.4,
        weakened: 0.175, critical: 0.05, dissolving: 0.0,
      };
      const ratio = BAND_MIDPOINTS[band] ?? 0.75;
      _setQuintessenceCb?.(ratio);
    },
    _registerSetQuintessence: (fn: (ratio: number) => void) => { _setQuintessenceCb = fn; },

    // ── THR-2250 — the Mandate at a share of its targets (debug-only) ─────
    setMandateProgress: async (fraction: number, heldAt?: string) => {
      if (!_setMandateProgressCb) return { error: 'Game not loaded' };
      const clamped = Math.max(0, Math.min(1, Number.isFinite(fraction) ? fraction : 0));
      return _setMandateProgressCb(clamped, heldAt);
    },
    _registerSetMandateProgress: (fn) => { _setMandateProgressCb = fn; },

    // ── THR-2251 — override the shown race state for evidence (debug-only) ─
    forceRace: async (raceState) => {
      if (!_forceRaceCb) return { error: 'Game not loaded' };
      const RACE_STATES = ['hidden', 'mandate_first', 'doom_first', 'close', 'stalled'];
      if (raceState !== null && !RACE_STATES.includes(raceState)) {
        return { error: `Unknown race state "${String(raceState)}" — one of ${RACE_STATES.join(', ')}, or null` };
      }
      const written = _forceRaceCb(raceState);
      if ('error' in written) return written;
      return window.__DEBUG!.getRace();
    },
    _registerForceRace: (fn) => { _forceRaceCb = fn; },

    // ── Spawn / world-spawn commands (delegated to encounter bridge) ──────
    spawnEncounter: (agentQuery: string, templateId: string, options?: Record<string, unknown>) =>
      (_encounterBridge?.spawnEncounter as ((...a: unknown[]) => unknown) | undefined)?.(agentQuery, templateId, options)
      ?? { success: false, message: 'Encounter bridge not registered' },

    /**
     * THR-775 — stage the nudge golden exemplar (`The Swollen Ford`) on an
     * agent, at the attended tier so the hand is actually in play.
     *
     * The exemplar is a fixture deliberately absent from every pool, so it has to
     * be registered into the lookup index before `spawnEncounter` can find it.
     * Registration adds it to the index only — never to `UNIFIED_ACTION_TEMPLATES`
     * — so no scoring pass can draw it afterwards.
     *
     * A fixture-only route: shipped encounters are reviewed through the
     * `?spawn=<templateId>` URL lever (THR-883). Read the hand back with
     * `getEncounterNudges(agentQuery, result.actionId)` (THR-893).
     */
    spawnNudgeExemplar: async (agentQuery: string) => {
      const [{ NUDGE_GOLDEN_EXEMPLAR }, { registerDebugTemplate }] = await Promise.all([
        import('./data/__fixtures__/nudge-exemplar/swollen-ford-exemplar'),
        import('./data/unified-action-templates'),
      ]);
      registerDebugTemplate(NUDGE_GOLDEN_EXEMPLAR);
      type SpawnResult = import('./engine/debugEncounterTools').DebugSpawnEncounterResult
        & { notificationId?: string };
      const spawn = _encounterBridge?.spawnEncounter as
        ((...a: unknown[]) => SpawnResult) | undefined;
      if (!spawn) return { success: false, message: 'Encounter bridge not registered' };
      // `the_first` is the strongest court position, which is what promotes the
      // encounter to the attended (`story_beat`) tier the nudge scope rule requires.
      return spawn(agentQuery, NUDGE_GOLDEN_EXEMPLAR.id, {
        open: true,
        courtPosition: 'the_first',
      });
    },

    spawnEncounterContext: (templateId: string, options?: Record<string, unknown>) =>
      (_encounterBridge?.spawnEncounterContext as ((...a: unknown[]) => unknown) | undefined)?.(templateId, options)
      ?? { success: false, message: 'Encounter bridge not registered' },

    spawnAttachment: (agentQuery: string, templateQuery: string, options?: Record<string, unknown>) =>
      (_encounterBridge?.spawnAttachment as ((...a: unknown[]) => unknown) | undefined)?.(agentQuery, templateQuery, options)
      ?? { success: false, message: 'Encounter bridge not registered' },

    spawnMark: (holderQuery: string, subjectQuery: string, options?: { secretType?: string; magnitude?: number }) =>
      ((_encounterBridge?.spawnMark as ((...a: unknown[]) => unknown) | undefined)?.(holderQuery, subjectQuery, options)
        ?? { success: false, message: 'Encounter bridge not registered' }
      ) as import('./engine/debugWorldSpawnTools').DebugWorldSpawnResult,

    spawnCompanion: (agentQuery: string, templateQuery: string, options?: Record<string, unknown>) =>
      (_encounterBridge?.spawnCompanion as ((...a: unknown[]) => unknown) | undefined)?.(agentQuery, templateQuery, options)
      ?? { success: false, message: 'Encounter bridge not registered' },

    spawnLocation: (subtype: string, col: number, row: number, options?: Record<string, unknown>) =>
      (_encounterBridge?.spawnLocation as ((...a: unknown[]) => unknown) | undefined)?.(subtype, col, row, options)
      ?? { success: false, message: 'Encounter bridge not registered' },

    spawnSublocation: (typeId: string, target: Record<string, unknown>, options?: Record<string, unknown>) =>
      (_encounterBridge?.spawnSublocation as ((...a: unknown[]) => unknown) | undefined)?.(typeId, target, options)
      ?? { success: false, message: 'Encounter bridge not registered' },

    spawnNpc: (role: string, target: Record<string, unknown>, options?: Record<string, unknown>) =>
      (_encounterBridge?.spawnNpc as ((...a: unknown[]) => unknown) | undefined)?.(role, target, options)
      ?? { success: false, message: 'Encounter bridge not registered' },

    // THR-731 — force one faction band into the world, skipping the interval + roll
    // but keeping every structural precondition. `options` is typed loosely here to
    // match the declared `DebugSpawnBandOptions` without importing it into the
    // runtime bundle; the `.d.ts` is what callers type against.
    spawnBand: (factionQuery: string, options?: { role?: 'raider' | 'defender' }) =>
      ((_encounterBridge?.spawnBand as ((...a: unknown[]) => unknown) | undefined)?.(factionQuery, options)
        ?? { success: false, message: 'Encounter bridge not registered' }
      ) as import('./engine/debugWorldSpawnTools').DebugWorldSpawnResult,

    moveAgent: (agentQuery: string, target: Record<string, unknown>, options?: Record<string, unknown>) =>
      (_encounterBridge?.moveAgent as ((...a: unknown[]) => unknown) | undefined)?.(agentQuery, target, options)
      ?? { success: false, message: 'Encounter bridge not registered' },

    pinAgent: (agentQuery: string) =>
      (_encounterBridge?.pinAgent as ((...a: unknown[]) => unknown) | undefined)?.(agentQuery)
      ?? { success: false, message: 'Encounter bridge not registered', pinnedCount: 0 },

    unpinAgent: (agentQuery: string) =>
      (_encounterBridge?.unpinAgent as ((...a: unknown[]) => unknown) | undefined)?.(agentQuery)
      ?? { success: false, message: 'Encounter bridge not registered', pinnedCount: 0 },

    setHomeSeat: (locationRef?: string): import('./engine/influence').SetHomeSeatResult =>
      (_encounterBridge?.setHomeSeat as ((...a: unknown[]) => import('./engine/influence').SetHomeSeatResult) | undefined)?.(locationRef)
      ?? { success: false, locationId: null, locationName: null, message: 'Encounter bridge not registered' },

    /**
     * THR-1715 D1 — The First's attention cadence (or a named agent's).
     *
     * Returns the effective attention mode, the story-breath anchor and how many
     * turns of breath remain, and how many of the agent's live actions are daily
     * life (routine) vs story. Omit `agentId` to read the thread at court
     * position `the_first`. How a Done-when proves "The First asks" is wired.
     * THR-1218 adds the firing-rhythm fields: the story drought, tellings per story
     * template, whether the tellings cap is relaxed, and the restless road (THR-1959).
     */
    getAttentionCadence: async (agentId?: string) => {
      const state = _gameStateProvider?.();
      if (!state) return { error: 'Game state not available — is the game loaded?' };
      const { isRoutineTemplate, resolveAttentionMode, storyBreathRemaining, storyBreathTicks, storyDroughtTicks, storyTellings, isTellingsCapRelaxed } = await import('./engine/attentionCadence');
      const { PAUSED_STORY_MAX_TELLINGS } = await import('./data/agent-behavior-constants');
      const { graph, ascendantId, tick } = state;
      const thread = agentId
        ? graph.getIncomingEdges(agentId, 'thread').find(e => e.source === ascendantId)
        : graph.getOutgoingEdges(ascendantId, 'thread')
          .find(e => (e.properties as Record<string, unknown>)['courtPosition'] === 'the_first');
      if (!thread) {
        return { error: agentId ? `No thread from the ascendant to ${agentId}` : 'No thread at court position the_first — The First is not bonded yet' };
      }
      const props = thread.properties as unknown as import('./types/influence').ThreadEdgeProperties;
      const live = (state.unifiedActions ?? []).filter(a => !a.resolved && a.actorId === thread.target);
      return {
        agentId: thread.target,
        agentName: graph.getNode(thread.target)?.name ?? '(unknown)',
        attentionMode: resolveAttentionMode(props),
        storedAttentionMode: props.attentionMode ?? null,
        lastStoryChapterEndTick: props.lastStoryChapterEndTick ?? null,
        breathRemaining: storyBreathRemaining(graph, thread.target, tick),
        breathTicks: storyBreathTicks(graph, thread.target),
        routineActive: live.filter(a => isRoutineTemplate(a.templateId)).length,
        storyActive: live.filter(a => !isRoutineTemplate(a.templateId)).length,
        lastStoryChapterStartTick: props.lastStoryChapterStartTick ?? null,
        storyDroughtTicks: storyDroughtTicks(graph, thread.target, tick),
        storyTellings: storyTellings(
          graph,
          thread.target,
          (graph.getNode(thread.target)?.properties?.familiarityRecord as { attemptCount?: Record<string, number> } | undefined)?.attemptCount,
        ),
        maxTellings: PAUSED_STORY_MAX_TELLINGS,
        tellingsCapRelaxed: isTellingsCapRelaxed(graph, thread.target, tick),
        // THR-1959 — the tick she last set out on the restless road, or null.
        lastRestlessRoadTick: props.lastRestlessRoadTick ?? null,
        restlessRoadCheckTick: props.restlessRoadCheckTick ?? null,
        tick,
      };
    },

    /**
     * Inspect the encounter notification pipeline for a threaded agent.
     * Pass an agent name/id fragment to filter, or omit to see all threaded agents.
     * Returns thread edges, active encounterProgress entries, and pending encounterNotifications.
     * Use this to diagnose why encounter modals are not appearing.
     */
    inspectEncounterPipeline: (rawAgentFilter?: string) => {
      const state = _gameStateProvider?.();
      if (!state) return { error: 'Game state not available — is the game loaded?' };

      const { graph, ascendantId, encounterProgress, encounterNotifications } = state;

      // THR-1005: `@hero` is the CLI's avatar alias, and callers reasonably assume
      // it works here too. It did not — every filter below is a raw substring match
      // on node id/name, and no node contains the literal "@hero", so the probe
      // returned `{threads:[],activeEncounters:[],notifications:[]}` for ANY world
      // state. That is a vacuous probe: it cannot report anything else, so it reads
      // as hard evidence of an empty pipeline while measuring nothing. It was read
      // exactly that way in impediment #447 and became a whole investigation's
      // "live lead". Resolve the alias to the ascendant's avatar node instead.
      let agentFilter = rawAgentFilter;
      if (rawAgentFilter === '@hero' || rawAgentFilter === '@avatar') {
        const avatarEdge = graph.getOutgoingEdges(ascendantId, 'avatar_of')[0]
          ?? graph.getIncomingEdges(ascendantId, 'avatar_of')[0];
        const avatarId = avatarEdge
          ? (avatarEdge.source === ascendantId ? avatarEdge.target : avatarEdge.source)
          : undefined;
        if (!avatarId) {
          return {
            error: `No avatar node found for ascendant ${ascendantId} — '${rawAgentFilter}' cannot resolve. `
              + 'Call with no argument to inspect the whole pipeline.',
          };
        }
        agentFilter = avatarId;
      }

      const threadEdges = graph.getOutgoingEdges(ascendantId, 'thread');

      const threads = threadEdges.map(e => {
        const agent = graph.getNode(e.target);
        const props = e.properties as Record<string, unknown>;
        return {
          agentId: e.target,
          agentName: agent?.name ?? '(unknown)',
          courtPosition: props['courtPosition'] ?? null,
          attentionMode: props['attentionMode'] ?? null,
          tier: props['tier'] ?? null,
        };
      }).filter(t =>
        !agentFilter ||
        t.agentId.includes(agentFilter) ||
        t.agentName.toLowerCase().includes(agentFilter.toLowerCase()),
      );

      const threadedIds = new Set(threads.map(t => t.agentId));

      const activeEncounters = (encounterProgress ?? [])
        .filter(ep =>
          !agentFilter ||
          threadedIds.has(ep.actorId) ||
          ep.actorId.includes(agentFilter) ||
          (graph.getNode(ep.actorId)?.name ?? '').toLowerCase().includes(agentFilter.toLowerCase()),
        )
        .map(ep => ({
          actorId: ep.actorId,
          agentName: graph.getNode(ep.actorId)?.name ?? '(unknown)',
          encounterId: ep.encounterId,
          status: ep.status,
          startedTick: ep.startedTick,
          isThreaded: threadedIds.has(ep.actorId),
        }));

      const notifications = (encounterNotifications ?? [])
        .filter(n =>
          !agentFilter ||
          n.agentId.includes(agentFilter) ||
          n.agentName.toLowerCase().includes(agentFilter.toLowerCase()),
        )
        .map(n => ({
          agentId: n.agentId,
          agentName: n.agentName,
          encounterId: n.encounterId,
          courtPosition: n.courtPosition,
          viewed: n.viewed,
          resolved: n.resolved,
          autoResolveTick: n.autoResolveTick,
          // THR-2211 — a beat that did not stop the world, and why.
          kind: n.kind,
          stepIndex: n.stepIndex,
          ...(n.fatedFuse ? { fatedFuse: true as const } : {}),
          ...(n.badgeOnly ? { badgeOnly: n.badgeOnly } : {}),
        }));

      return { threads, activeEncounters, notifications, tick: state.tick };
    },
    /** Returns rarity info for a node by id. Fail-soft: returns tier 1 defaults if node not found. */
    getRarityInfo: async (nodeId: string) => {
      const [rarityMod, constantsMod] = await Promise.all([
        import('./engine/rarity'),
        import('./data/rarity-constants'),
      ]);
      const graph = _graphProvider?.();
      const node = graph?.getNode(nodeId) ?? null;
      if (!node) {
        return {
          tier: 1,
          tierName: 'Mundane',
          importance: 0,
          graduationThreshold: constantsMod.RARITY_GRADUATION_THRESHOLDS[2],
        };
      }
      const tier = rarityMod.getRarityTier(node);
      const importance = typeof node.properties['importance'] === 'number'
        ? (node.properties['importance'] as number)
        : 0;
      const nextTier = (tier < 4 ? tier + 1 : null) as 2 | 3 | 4 | null;
      const graduationThreshold = nextTier !== null
        ? (constantsMod.RARITY_GRADUATION_THRESHOLDS[nextTier] ?? null)
        : null;
      const { RARITY_TIER_NAMES } = await import('./types/rarity');
      return {
        tier,
        tierName: RARITY_TIER_NAMES[tier],
        importance,
        graduationThreshold,
      };
    },
    /** Forces a node to graduate to the specified rarity tier. Fail-soft: returns failure if node not found. */
    forceGraduate: async (nodeId: string, tier: number) => {
      const [rarityMod, rarityTypes] = await Promise.all([
        import('./engine/rarity'),
        import('./types/rarity'),
      ]);
      const graph = _graphProvider?.();
      const node = graph?.getNode(nodeId) ?? null;
      if (!node) {
        return { success: false, message: `Node '${nodeId}' not found` };
      }
      const previousTier = rarityMod.getRarityTier(node);
      const clampedTier = rarityTypes.clampRarityTier(tier);
      const changed = rarityMod.graduateRarity(node, clampedTier);
      if (!changed) {
        return {
          success: false,
          message: `Node '${nodeId}' is already at tier ${previousTier} — no change (graduation never demotes)`,
          previousTier,
          newTier: previousTier,
        };
      }
      return {
        success: true,
        message: `Node '${nodeId}' graduated from tier ${previousTier} to tier ${clampedTier}`,
        previousTier,
        newTier: clampedTier,
      };
    },
    /**
     * THR-1562: an agent's reach shares beside their effective raw scores. The share
     * (0–1, `computeReachShare`) is the scale every capability requirement reads —
     * ambition floors and milestones, spell `minReach`, `reach_above:`, guild joins.
     * Accepts `@hero`, an agent id, id prefix, or partial name. Returns null if not found.
     */
    getReachShares: async (agentIdOrName: string) => {
      const graph = _graphProvider?.();
      if (!graph) return null;
      const match = await resolveAgentNode(agentIdOrName);
      if (!match) return null;
      const { computeRawScore, computeReachShare } = await import('./engine/domainCapability');
      const { REACH_DOMAINS } = await import('./types/traits');
      const reaches = {} as Record<string, { raw: number; share: number }>;
      for (const reach of REACH_DOMAINS) {
        reaches[reach] = {
          raw: computeRawScore(graph, match.id, reach),
          share: computeReachShare(graph, match.id, reach),
        };
      }
      return { agentId: match.id, name: match.name, reaches };
    },

    /**
     * THR-1658: an agent's descent from a dead empire and the Raise-the-Old-Banner
     * drive it can feed. Accepts `@hero`, an agent id, id prefix, or partial name.
     * Returns null if not found.
     */
    getDescent: async (nameOrId: string) => {
      const graph = _graphProvider?.();
      if (!graph) return null;
      const match = await resolveAgentNode(nameOrId);
      if (!match) return null;
      const { getDescentCultureIds, ancestralRuinIds, historicalCultureOfRegion } = await import('./engine/descent');
      const { resolveRegionId } = await import('./engine/graphConditions');
      const { OLD_BANNER_TEMPLATE_ID } = await import('./data/descent-constants');
      const descentCultureIds = getDescentCultureIds(match);
      const here = resolveRegionId(graph, graph.getOutgoingEdges(match.id, 'located_at')[0]?.target);
      const empireHere = here ? historicalCultureOfRegion(graph, here) : undefined;
      const holdsOldBanner = graph.getOutgoingEdges(match.id, 'pursues').some(e =>
        e.properties.status === 'active'
        && graph.getNode(e.target)?.properties.templateId === OLD_BANNER_TEMPLATE_ID);
      return {
        actorId: match.id,
        descentCultureIds,
        descentCultureNames: descentCultureIds.map(id => graph.getNode(id)?.name ?? id),
        ancestralRuinIds: ancestralRuinIds(graph, descentCultureIds),
        onAncestralLand: !!empireHere && descentCultureIds.includes(empireHere),
        holdsOldBanner,
      };
    },

    /**
     * Returns all attachments (possessions, conditions, powers, agreements) for an agent.
     * Accepts `@hero`, an agent id, id prefix, or partial name (case-insensitive).
     * Returns null if not found.
     */
    getAgentAttachments: async (agentIdOrName: string) => {
      const graph = _graphProvider?.();
      if (!graph) return null;

      const match = await resolveAgentNode(agentIdOrName);
      if (!match) return null;

      const { getAgentAttachments: getAttachments } = await import('./engine/agentAttachments');
      return getAttachments(graph, match.id);
    },

    /**
     * THR-1429: what a mortal can do with the Power kind — known, wielded, sealed.
     *
     * The three are different facts and the sheet says all three: `known` is the
     * biography (unlimited), `wielded` is what they carry now (capped by the spell
     * slot), and `sealed` is the subset a curse has bound. `sealed` is read off the
     * **bearer's own conditions**, never off the spell node — a spell definition is
     * shared by every mortal who learned it, so a per-node flag would report the
     * whole world sealed the moment one witch was cursed.
     *
     * Accepts `@hero`, an agent id, id prefix, or partial name. Returns null if not found.
     */
    getPowers: async (agentIdOrName: string) => {
      const graph = _graphProvider?.();
      if (!graph) return null;
      const match = await resolveAgentNode(agentIdOrName);
      if (!match) return null;

      const { isSpellSuppressedFor } = await import('./engine/effects/effectSuppression');
      const state = _gameStateProvider?.();
      const sealed = isSpellSuppressedFor(graph, match.id, state?.effectStates);

      const describe = (nodeId: string) => {
        const n = graph.getNode(nodeId);
        return {
          id: nodeId,
          name: n?.name ?? nodeId,
          powerClass: (n?.properties.subcategory as string) === 'spell' ? 'spell' as const
            : (n?.properties.subcategory as string) === 'innate_power' ? 'innate' as const
            : 'bestowal' as const,
          spellTemplateId: (n?.properties.spellTemplateId as string | undefined) ?? null,
          tradition: (n?.properties.sphereAffinity as string | undefined) ?? null,
        };
      };

      const wielded = graph.getOutgoingEdges(match.id, 'has_trait')
        .filter(e => {
          const sub = graph.getNode(e.target)?.properties.subcategory;
          return sub === 'spell' || sub === 'bestowed' || sub === 'innate_power';
        })
        .map(e => describe(e.target));
      const wieldedIds = new Set(wielded.map(w => w.id));
      const known = [
        ...wielded,
        ...graph.getOutgoingEdges(match.id, 'knows_spell')
          .filter(e => !wieldedIds.has(e.target))
          .map(e => describe(e.target)),
      ];

      return {
        actorId: match.id,
        known,
        wielded,
        // Every wielded spell, when the bearer is sealed — a bestowal is not a spell
        // and `suppress: 'spell'` does not touch it.
        suppressed: sealed ? wielded.filter(w => w.powerClass === 'spell') : [],
      };
    },

    /**
     * THR-1430: every network (a ring) in the world, with its leader and where its
     * members actually are.
     *
     * The member hexes are the point. A ring has no position of its own — that is the
     * whole difference between a ring and a company — so "where is it?" is answered by
     * a list, and its reach is measured from every entry in that list.
     */
    getRings: async () => {
      const graph = _graphProvider?.();
      if (!graph) return [];
      const [{ getAllGroups, getGroupMemberEdges, isAgentGone }, { ringMemberHexes }] = await Promise.all([
        import('./engine/groups/groupQueries'),
        import('./engine/strategicGraphOps'),
      ]);
      return getAllGroups(graph, ['network']).map(ring => {
        const leaderId = graph.getOutgoingEdges(ring.id, 'commanded_by')[0]?.target ?? null;
        const members = getGroupMemberEdges(graph, ring.id)
          .filter(e => (e.properties as Record<string, unknown>).leftAtTick === undefined)
          .map(e => graph.getNode(e.source))
          .filter((n): n is NonNullable<typeof n> => n !== undefined);
        return {
          ringId: ring.id,
          name: ring.name ?? ring.id,
          status: (ring.properties as Record<string, unknown>).groupStatus ?? 'active',
          cohesion: (ring.properties as Record<string, unknown>).cohesion ?? null,
          leaderId,
          leaderName: leaderId ? graph.getNode(leaderId)?.name ?? leaderId : null,
          members: members.map(m => ({
            id: m.id,
            name: m.name ?? m.id,
            gone: isAgentGone(m),
          })),
          memberHexes: ringMemberHexes(graph, ring.id),
        };
      });
    },

    /**
     * THR-1430: every live plot (`destroy × Mortal`), with the stage it has reached.
     *
     * `stage` is the named checkpoint the ladder is on — the watching, the
     * positioning, the strike — because a plot's index alone says nothing about how
     * close anyone is to dying. `perilGrantedTick` says whether the god was warned.
     */
    getPlots: async () => {
      const state = _gameStateProvider?.();
      const graph = _graphProvider?.();
      if (!state || !graph) return [];
      const { PLOT_CHECKPOINTS } = await import('./data/strategic-action-constants');
      const STAGE_WORDS = ['the watching', 'the positioning', 'the strike'];
      return (state.strategicState?.projects ?? [])
        .filter(p => p.objectTypeId === 'mortal' && p.status === 'active')
        .map(p => {
          const targetId = p.objectHandle?.kind === 'node' ? p.objectHandle.nodeId : null;
          const target = targetId ? graph.getNode(targetId) : undefined;
          const index = p.checkpointIndex ?? 0;
          return {
            projectId: p.projectId,
            actorId: p.actorId,
            actorName: graph.getNode(p.actorId)?.name ?? p.actorId,
            targetId,
            targetName: target?.name ?? targetId,
            targetDeceased: (target?.properties as Record<string, unknown> | undefined)?.deceased === true,
            checkpointIndex: index,
            stage: STAGE_WORDS[Math.min(index, PLOT_CHECKPOINTS - 1)] ?? 'the strike',
            nextCheckpointTick: p.nextCheckpointTick ?? null,
            perilGrantedTick: p.perilGrantedTick ?? null,
            perilDeferredTicks: p.perilDeferredTicks ?? 0,
          };
        });
    },

    /**
     * THR-1904: the icon registry at a glance — entries, carved vs our own drawings, the keys
     * that drew the fallback mark since load, and the credited authors. Needs no game loaded.
     */
    getIconReport: async () => {
      const [{ ICON_REGISTRY, ICON_CREDITS }, { getFallbacksDrawn }] = await Promise.all([
        import('./data/icons/iconRegistry'),
        import('./data/icons/conceptIcons'),
      ]);
      const entries = Object.values(ICON_REGISTRY) as { source: { family: string } }[];
      const carved = entries.filter((e) => e.source.family === 'game-icons').length;
      return {
        registry: entries.length,
        carved,
        own: entries.length - carved,
        fallbacksDrawn: getFallbacksDrawn().map((f) => ({ ...f })),
        credits: [...ICON_CREDITS],
      };
    },
    /**
     * THR-479: list the ascendant's Aspects (apex milestone beyond the five
     * tiers). Returns living Aspects and mythic echoes (dead Aspects whose bond
     * endures). Empty array if the game isn't loaded or there are none.
     */
    getAspects: () => {
      const graph = _graphProvider?.();
      const state = _gameStateProvider?.();
      if (!graph || !state) return [];
      return graph.getOutgoingEdges(state.ascendantId, 'aspect_of').map(edge => {
        const mortal = graph.getNode(edge.target);
        const props = edge.properties as Record<string, unknown>;
        return {
          ascendantId: edge.source,
          mortalId: edge.target,
          mortalName: mortal?.name ?? '(removed)',
          attainedTick: (props.attainedTick as number) ?? null,
          sourceTier: (props.sourceTier as number) ?? null,
          mythicEcho: props.mythicEcho === true,
          echoedTick: (props.echoedTick as number) ?? null,
        };
      });
    },

    /**
     * THR-479 (dev/QA only): grant the Aspect apex to a threaded mortal without
     * waiting for the natural apotheosis. Accepts an agent id, id prefix, or
     * partial name. Touches the world so the UI badge refreshes. Returns the
     * grant result, or null if the game isn't loaded / mortal not found.
     */
    grantAspectDebug: async (mortalIdOrName: string) => {
      const graph = _graphProvider?.();
      const state = _gameStateProvider?.();
      const runtime = _runtimeProvider?.();
      if (!graph || !state) return null;
      const actors = graph.getNodesByType('actor');
      const match =
        actors.find(n => n.id === mortalIdOrName) ??
        actors.find(n => n.id.startsWith(mortalIdOrName)) ??
        actors.find(n => typeof n.name === 'string' && n.name.toLowerCase().includes(mortalIdOrName.toLowerCase()));
      if (!match) return null;
      const { grantAspect } = await import('./engine/aspects');
      return grantAspect(graph, { mortalId: match.id, tick: state.tick, originEncounterId: 'debug.grant' }, runtime ?? undefined);
    },

    /**
     * THR-1636: every trade lane with its traffic class this tick (carrying /
     * suspended / idle), volume and freshness — the state the hex tooltip's
     * "blockaded" / "fading" words read. Sorted by edge id.
     */
    getTradeLanes: async () => {
      const graph = _graphProvider?.();
      const state = _gameStateProvider?.();
      if (!graph) return [];
      const { laneTraffic, isLaneTrafficEnabled } = await import('./engine/tradeRoute');
      const tick = state?.tick ?? 0;
      const on = isLaneTrafficEnabled();
      // Same read as the map adapter (tradeRouteMarkers.hexOf): coords present → a hex.
      const hexOfNode = (n: { properties: Record<string, unknown> } | undefined) =>
        n && n.properties.hexCol != null && n.properties.hexRow != null
          ? { col: Number(n.properties.hexCol), row: Number(n.properties.hexRow) } : null;
      return graph.getEdgesByType('trades_with')
        .map(e => ({
          edgeId: e.id,
          source: graph.getNode(e.source)?.name ?? e.source,
          target: graph.getNode(e.target)?.name ?? e.target,
          sourceHex: hexOfNode(graph.getNode(e.source)),
          targetHex: hexOfNode(graph.getNode(e.target)),
          traffic: on ? laneTraffic(graph, e, tick) : ('carrying' as const),
          volume: typeof e.properties.volume === 'number' ? e.properties.volume : 1,
          lastTraded: typeof e.properties.lastTraded === 'number' ? e.properties.lastTraded : 0,
          threatened: e.properties.threatened === true,
          blockadedBy: typeof e.properties.blockadedBy === 'string' ? e.properties.blockadedBy : null,
          // THR-2046 — who tolls the lane, and when its threat was marked.
          controlledBy: typeof e.properties.controlledBy === 'string' ? e.properties.controlledBy : null,
          threatenedSinceTick: typeof e.properties.threatenedSinceTick === 'number' ? e.properties.threatenedSinceTick : null,
        }))
        .sort((a, b) => a.edgeId.localeCompare(b.edgeId));
    },

    /**
     * THR-2046: the `trades_with` lane an action carries from its seed
     * (`UnifiedAction.laneEdgeId`), or null — an organic draw, or no such action.
     */
    getActionLane: (actionId: string) => {
      const state = _gameStateProvider?.();
      const action = state?.unifiedActions?.find(a => a.actionId === actionId);
      return action?.laneEdgeId ?? null;
    },

    /**
     * THR-401: inspect a location's THR-401 properties (population health,
     * divine presence, active time-bounded flags). Accepts a location id,
     * id prefix, or partial name. Returns null if not found.
     */
    inspectLocation: (idOrName: string) => {
      const graph = _graphProvider?.();
      const state = _gameStateProvider?.();
      if (!graph) return null;
      const locations = graph.getNodesByType('location');
      const match =
        locations.find(n => n.id === idOrName) ??
        locations.find(n => n.id.startsWith(idOrName)) ??
        locations.find(n =>
          typeof n.name === 'string' && n.name.toLowerCase().includes(idOrName.toLowerCase()),
        );
      if (!match) return null;
      const props = match.properties;
      const tick = state?.tick ?? 0;
      const numericOrNull = (v: unknown): number | null =>
        typeof v === 'number' ? v : null;
      return {
        id: match.id,
        name: match.name,
        subtype: typeof props.locationSubtype === 'string' ? props.locationSubtype : null,
        prosperity: numericOrNull(props.prosperity),
        unrest: numericOrNull(props.unrest),
        populationHealth: numericOrNull(props.populationHealth),
        divinePresence: numericOrNull(props.divinePresence),
        magicalSaturation: numericOrNull(props.magicalSaturation),
        routesCursedUntilTick: numericOrNull(props.routesCursedUntilTick),
        wellsSickenedUntilTick: numericOrNull(props.wellsSickenedUntilTick),
        migrationPullUntilTick: numericOrNull(props.migrationPullUntilTick),
        placeSpiritAwakenedAtTick: numericOrNull(props.placeSpiritAwakenedAtTick),
        routesCursedActive: typeof props.routesCursedUntilTick === 'number' && tick < (props.routesCursedUntilTick as number),
        wellsSickenedActive: typeof props.wellsSickenedUntilTick === 'number' && tick < (props.wellsSickenedUntilTick as number),
        currentTick: tick,
      };
    },

    /**
     * THR-401: force a location countdown property to expire immediately
     * (deletes the property). Used by tests and browser-verify to assert
     * the consuming phase clears the flag.
     */
    forceLocationCountdownExpire: (
      idOrName: string,
      property: 'routesCursedUntilTick' | 'wellsSickenedUntilTick' | 'migrationPullUntilTick',
    ): boolean => {
      const graph = _graphProvider?.();
      if (!graph) return false;
      const locations = graph.getNodesByType('location');
      const match =
        locations.find(n => n.id === idOrName) ??
        locations.find(n => n.id.startsWith(idOrName)) ??
        locations.find(n =>
          typeof n.name === 'string' && n.name.toLowerCase().includes(idOrName.toLowerCase()),
        );
      if (!match) return false;
      if (match.properties[property] === undefined) return false;
      delete match.properties[property];
      return true;
    },

    /** Returns the last n reward events (successful draws and empty-pool misses). Default: all retained. */
    getRecentRewards: (n?: number) =>
      import('./engine/rewardHistory').then((m) => m.getRecentRewards(n)),
    /** Resolve encounter foreshadowing prose for an agent's latest ranked encounter candidate. */
    getForeshadowing: async (agentQuery: string, templateQuery?: string) => {
      const state = _gameStateProvider?.();
      const runtime = _runtimeProvider?.();
      if (!state || !runtime?.balanceTelemetry) return null;

      // THR-1032: shared resolver — adds the `@hero` alias this never had.
      const { resolveDebugAgent, isDebugAgentMiss } = await import('./engine/debugAgentResolver');
      const resolved = resolveDebugAgent(state, agentQuery);
      if (isDebugAgentMiss(resolved)) return null;
      const agent = resolved.node;

      const decision = runtime.balanceTelemetry.latestEncounterDecisionByAgent.get(agent.id);
      if (!decision) return null;

      const pool = decision.rankedEncounterPool ?? [];
      if (pool.length === 0) return null;

      const candidate = templateQuery
        ? (pool.find(item =>
          item.templateId === templateQuery
          || item.templateId.includes(templateQuery)
          || item.templateName.toLowerCase().includes(templateQuery.toLowerCase())
        ) ?? null)
        : pool[0];
      if (!candidate) return null;

      const { getEncounterForeshadowing } = await import('./engine/foreshadowing/encounterForeshadowing');
      const { readMotiveReceipt } = await import('./engine/foreshadowing/receiptRead');
      const result = getEncounterForeshadowing({
        runtime,
        graph: state.graph,
        tick: state.tick,
        agentId: agent.id,
        decision,
        candidate,
      });
      const receipt = readMotiveReceipt(agent, candidate.templateId, candidate.locationId);

      return {
        templateId: candidate.templateId,
        templateName: candidate.templateName,
        locationId: candidate.locationId,
        locationName: candidate.locationName,
        prose: result.prose,
        tooltipProse: result.tooltipProse ?? null,
        variantId: result.variantId,
        resolvedAtTick: result.resolvedAtTick,
        signals: result.signals,
        receipt,
        interventionAttribution: result.interventionAttribution,
      } satisfies ForeshadowingDebugResult;
    },

    /**
     * THR-631: return the raw Motive Receipt an agent's most recent encounter
     * selection emitted — the ranked decision-causality contributions the scorer
     * computed. Accepts an actor id, id prefix, or partial name. Returns null if
     * no agent matches or the agent has not selected an encounter yet.
     */
    // THR-1032: async since the shared resolver is dynamically imported, in keeping
    // with this file's no-static-imports rule (it must dead-code-eliminate in prod).
    getMotiveReceipt: async (agentQuery: string) => {
      const state = _gameStateProvider?.();
      if (!state) return null;
      const { resolveDebugAgent, isDebugAgentMiss } = await import('./engine/debugAgentResolver');
      const resolved = resolveDebugAgent(state, agentQuery);
      if (isDebugAgentMiss(resolved)) return null;
      return (resolved.node.properties?.motiveReceipt as import('./types/foreshadowing').MotiveReceipt | undefined) ?? null;
    },

    /** Returns the current encounter novelty record (surface-keyed since THR-475). Keys are surfaceKeys; values are last-selected tick. */
    getEncounterNoveltyRecord: () => {
      const state = _gameStateProvider?.();
      return state?.encounterNoveltyRecord ?? null;
    },

    /**
     * Every content-object kind with its authored catalog size (THR-1485) — the CLI
     * `content` command's twin, and the browser-side answer to "what may an author
     * write, and how much of it is there?".
     *
     * Reads the catalogs, never the world, so the numbers are identical on every seed
     * and at every tick. That is the point: a kind reading 0 is a registry row pointing
     * at nothing, which `contentObjects.test.ts` and `generate-content-objects` both
     * fail on. Async like its siblings so the registry stays out of the prod bundle.
     */
    getContentObjects: async () => {
      const [registry, catalogs] = await Promise.all([
        import('./data/content-objects'),
        import('./data/contentCatalogs'),
      ]);
      return registry.CONTENT_OBJECT_KINDS.map((k) => ({
        id: k.id,
        gameWord: k.gameWord,
        entries: catalogs.entriesOfKind(k.id).length,
        catalogs: k.catalogs.map((ref) => catalogs.catalogKey(ref)),
        idPrefixes: [...k.idPrefixes],
        instantiatesAs: k.instantiatesAs,
        gate: k.gate,
        owningSystem: k.owningSystem,
        status: k.status,
      }));
    },

    /**
     * Run a {@link ContentQuery} against the **live session's** catalogs (THR-1487) —
     * the one-line answer to "would this filter match anything?".
     *
     * Reads the world, not the library, so a prize minted three ticks ago is a candidate
     * and a template the world never seeded is not. That is deliberately the opposite of
     * `getContentObjects`, which counts what an author may write: this counts what a
     * draw could actually reach right now, which is the question you have when a
     * `content.query_empty` trace just fired.
     *
     * Returns `null` when there is no game state. Always `await` it.
     */
    queryContent: async (query: {
      kind: string | readonly string[];
      classes?: readonly string[];
      tags?: readonly string[];
      anyTags?: readonly string[];
      tier?: number | { min?: number; max?: number };
      exclude?: readonly string[];
      requiresBearerTrait?: { traitId: string; minLevel?: number };
    }, bearer?: string) => {
      const state = _gameStateProvider?.();
      if (!state) return null;
      const [m, view, gate, pool] = await Promise.all([
        import('./engine/contentQuery'),
        import('./engine/contentCatalogView'),
        import('./engine/contentQueryBearer'),
        import('./engine/rewardPool'),
      ]);
      // Loose in, checked at resolve: a console user types raw JSON, and a `kind` that
      // names nothing simply resolves empty — which is the honest answer and the one
      // this lever exists to give, rather than a type error the console cannot show.
      const typed = query as unknown as import('./types/contentQuery').ContentQuery;
      // THR-1520 — the bearer's side. `bearer` resolves like every other agent lever
      // (id, id prefix, partial name, `@hero`). When given and the query names no exclude
      // list of its own, what the bearer already holds becomes the list — the reward
      // pool's rule — and the `requiresBearerTrait` term is judged against them. Without
      // a bearer the term is unmet, the same answer the pool gives a draw with no recipient.
      const bearerNode = bearer !== undefined ? await resolveAgentNode(bearer) : null;
      const bearerId = bearerNode?.id;
      const heldTemplateIds = bearerId !== undefined ? pool.heldTemplateIdsOf(state.graph, bearerId) : [];
      const effective = bearerId !== undefined && typed.exclude === undefined && heldTemplateIds.length > 0
        ? { ...typed, exclude: heldTemplateIds }
        : typed;
      // The *session* view, not the graph-only one: at a console you want to ask about
      // an encounter template as readily as about a prize.
      const { hits, excludedIds } = m.resolveContentQueryDetailed(effective, view.sessionContentCatalogs(state.graph));
      return {
        query: effective,
        candidateCount: hits.length,
        truncated: hits.length > m.CONTENT_QUERY_MAX_CANDIDATES,
        hits: hits.map((h) => ({ kind: h.kind, id: h.id, tier: h.tier })),
        excludedIds: [...excludedIds],
        bearerId: bearerId ?? null,
        bearerFound: bearer === undefined ? null : bearerNode !== null,
        heldTemplateIds,
        bearerAdmitted: gate.contentQueryAdmitsBearer(state.graph, bearerId, typed),
      };
    },

    getTraces: () => import('./engine/traceBuffer').then((m) => m.getTraces()),
    enableTracing: () => import('./engine/traceBuffer').then((m) => m.enableTracing()),
    disableTracing: () => import('./engine/traceBuffer').then((m) => m.disableTracing()),
    isTracingEnabled: () => import('./engine/traceBuffer').then((m) => m.isTracingEnabled()),
    clearTraces: () => import('./engine/traceBuffer').then((m) => m.clearTraces()),
    // Tick-loop profiling (THR-580): timing ring + per-phase aggregate.
    enableProfiling: () => import('./engine/traceBuffer').then((m) => m.enableProfiling()),
    disableProfiling: () => import('./engine/traceBuffer').then((m) => m.disableProfiling()),
    getPhaseTimings: (windowTicks?: number) =>
      import('./engine/traceBuffer').then((m) => m.aggregatePhaseTimings(m.getTimingTraces(), windowTicks)),
    getCrashLog: () => import('./engine/tickHealthMonitor').then((m) => m.getCrashLog()),
    clearCrashLog: () => import('./engine/tickHealthMonitor').then((m) => m.clearCrashLog()),
    getHealthReport: () => import('./engine/tickHealthMonitor').then((m) => m.getLatestReport()),
    // THR-1134: the call has always wanted the state. Invoked with none since the
    // bridge was written, so `stateMetrics` has been `null` on every export;
    // passing the provider's state is the whole repair, and it is the same call
    // the incident bundle's `census` section makes.
    exportDiagnostics: () => import('./engine/tickHealthMonitor').then((m) => m.exportDiagnostics(_gameStateProvider?.() ?? undefined)),

    /**
     * THR-1134 — build an incident snapshot without downloading it. The same two
     * leaf modules the Settings button calls, so the dev proof and the production
     * path share one implementation.
     */
    buildIncidentBundle: async (opts?: { includeWorld?: boolean }) => {
      const state = _gameStateProvider?.();
      if (!state) return null;
      const m = await import('./engine/incidentBundle');
      return m.buildIncidentBundle(state, _runtimeProvider?.() ?? null, {
        includeWorld: opts?.includeWorld,
        ui: _activeUIStateProvider?.() as never,
      });
    },

    /**
     * THR-1155 — the Area partition the map draws, read from the runtime that owns it.
     *
     * This is the same projection the dotted geographic borders and the geographic
     * label tier render from, so a disagreement between what this reports and what is
     * on screen is a defect rather than two views of two models — which is the state it
     * replaced. `unstamped` is the count of land hexes with no Area and must be 0.
     */
    getAreaProjection: async () => {
      const state = _gameStateProvider?.();
      const runtime = _runtimeProvider?.();
      if (!state || !runtime) return null;
      const { ensureAreaProjection } = await import('./engine/simulationRuntime');
      const { TERRAIN_TO_FEATURE } = await import('./engine/regionDetection');
      const projection = ensureAreaProjection(runtime, state.graph, state.tiles);
      let landHexes = 0;
      let unstamped = 0;
      for (const tile of state.tiles) {
        const feature = TERRAIN_TO_FEATURE[tile.terrain];
        if (feature === undefined || feature === 'sea') continue;
        landHexes++;
        if (!tile.regionId) unstamped++;
      }
      return {
        areas: projection.areas.length,
        stampedHexes: projection.hexAreaId.size,
        landHexes,
        unstamped,
        builtAt: runtime.areaProjectionBuiltAt,
        structuralCacheVersion: runtime.structuralCacheVersion,
        sample: projection.areas.slice(0, 5).map((a) => ({
          id: a.id, name: a.name, featureType: a.featureType, hexes: a.hexes.length,
        })),
      };
    },

    /**
     * THR-1155 — the political map, read from the runtime that owns it.
     *
     * The same projection `BorderMesh`, `CapitalMarkers` and the realm label tier render
     * from, so what this reports and what is on screen cannot be two models of one world.
     * Every Realm here holds at least one town: a Realm that holds nothing has no border
     * and is deliberately absent.
     *
     * `unclaimedHexes` is not a defect — it is wilderness, the ground beyond every
     * Realm's reach, and a world where it is 0 would mean the fill radius swallowed the
     * map. Call it before and after a `controls` change to see the border move.
     */
    /**
     * THR-1931 — one faction's last pay day plus its purse and Means band, or null
     * when the id does not name a faction the purse has reached.
     */
    getFactionPurse: async (factionId: string) => {
      const state = _gameStateProvider?.();
      if (!state) return null;
      const { readPurseDay, readMeansBand } = await import('./engine/factionPurse');
      const node = state.graph.getNode(factionId);
      const meansBand = readMeansBand(node);
      if (!node || !meansBand) return null;
      const day = readPurseDay(node);
      const wealth = typeof node.properties.wealth === 'number' ? node.properties.wealth : 0;
      return { ...(day ?? {}), wealth, meansBand };
    },
    /**
     * THR-2042 — one faction's commissions, oldest first: status, escrow held, and who
     * took it (from the `took_up` edge). Empty when the id names no poster.
     */
    getFactionCommissions: async (factionId: string) => {
      const state = _gameStateProvider?.();
      if (!state) return [];
      const { readFactionCommissions } = await import('./engine/factionCommissions');
      return readFactionCommissions(state.graph, factionId);
    },
    /**
     * THR-2072 — every bounty (or one faction's), oldest first: status, escrow still
     * held, and who collected it (from the `collected` edge).
     */
    getBounties: async (factionId?: string) => {
      const state = _gameStateProvider?.();
      if (!state) return [];
      const { readBounties } = await import('./engine/factionBounties');
      return readBounties(state.graph, factionId);
    },
    /**
     * THR-1936 — one mortal's Means: wealth, band word, last reason. `want` is null
     * until S2 ships the want. Null when the id is not an actor.
     */
    getMortalMeans: async (agentId: string) => {
      const state = _gameStateProvider?.();
      if (!state) return null;
      const { readMortalMeans } = await import('./engine/mortalMeans');
      const { resolveAxiologicalProfile } = await import('./engine/encounterScoring');
      // THR-1952 — the board's resolved profile, so the want read here is the want applied.
      const profile = resolveAxiologicalProfile(state.graph, agentId, state.tick, state.worldSoul?.fundament);
      return readMortalMeans(state.graph, agentId, profile as Partial<Record<string, number>>);
    },
    /** THR-1937 — who founded a location and who rules it because of the founding. */
    getFoundingRecord: async (locationId: string) => {
      const state = _gameStateProvider?.();
      if (!state) return null;
      const { readFoundingRecord } = await import('./engine/undertakingEconomy');
      return readFoundingRecord(state.graph, locationId);
    },
    /** THR-1937 — a lane's toll holder and founder, by its `trades_with` edge id. */
    getLaneHolders: async (edgeId: string) => {
      const state = _gameStateProvider?.();
      if (!state) return null;
      const { readLaneHolders } = await import('./engine/undertakingEconomy');
      return readLaneHolders(state.graph, edgeId);
    },
    /** THR-1931 — every faction's last pay day, keyed by faction id. */
    getPurseLedger: async () => {
      const state = _gameStateProvider?.();
      if (!state) return {};
      const { readPurseDay } = await import('./engine/factionPurse');
      const out: Record<string, unknown> = {};
      for (const n of state.graph.getNodesByType('actor')) {
        if (n.properties.actorType !== 'faction') continue;
        const day = readPurseDay(n);
        if (day) out[n.id] = day;
      }
      return out;
    },
    /**
     * THR-1933 — an army's war aim: its objective (with `reason`), its hold reason, and
     * the top scored towns from its last pick. Null when the id is not an army.
     */
    getWarAims: async (armyId: string) => {
      const state = _gameStateProvider?.();
      if (!state) return null;
      const { readWarAims } = await import('./engine/warAims');
      return readWarAims(state, armyId);
    },
    /** THR-1933 — whether two factions are enemies by the war-aims rule, and which arm fired. */
    isEnemyFaction: async (a: string, b: string) => {
      const state = _gameStateProvider?.();
      if (!state) return { enemy: false, arm: null };
      const { enemyArm } = await import('./engine/warAims/enemy');
      const arm = a && b ? enemyArm(state.graph, a, b) : null;
      return { enemy: arm !== null, arm };
    },
    /**
     * THR-1955 — every regional monopoly (holder, good, anchor, share, places, since) and
     * every standing embargo with its derived towns and roads.
     */
    getRegionalMonopolies: async () => {
      const state = _gameStateProvider?.();
      if (!state) return { monopolies: [], embargoes: [] };
      const m = await import('./engine/regionalMonopoly');
      const { realmBorderMap } = await import('./engine/realmBorderMap');
      const realms = realmBorderMap(_runtimeProvider?.(), state.graph, state.tiles, state.tick);
      return {
        monopolies: m.allRegionalMonopolies(state.graph).map(({ factionId, monopoly }) => ({ factionId, ...monopoly })),
        embargoes: m.allActiveEmbargoes(state.graph).map(({ holderId, record }) => ({
          holderId,
          ...record,
          townIds: m.embargoedTownsOf(state.graph, record, realms).map(t => t.id),
          laneIds: m.embargoedLanesOf(state.graph, record, realms).map(e => e.id),
        })),
      };
    },
    /**
     * THR-1974 — who an army fights for and who feeds it: its own faction, its commander
     * (the paying liege while the wage stamp is fresh, else its own), the stamp, and the
     * factions whose towns may supply it. `null` when the id is not an army.
     */
    getArmyPaymaster: async (armyId: string) => {
      const state = _gameStateProvider?.();
      if (!state) return null;
      const node = state.graph.getNode(armyId);
      const as = node?.properties.armyState as { liegePaidTick?: number } | undefined;
      if (!node || !as) return null;
      const { commanderFactionOf } = await import('./engine/warAims/enemy');
      const { ownFactionOf } = await import('./engine/crown/wages');
      const { supplyFactionsOf } = await import('./engine/armySupply');
      return {
        ownFactionId: ownFactionOf(state.graph, armyId) ?? null,
        commanderFactionId: commanderFactionOf(state.graph, armyId, state.tick) ?? null,
        liegePaidTick: typeof as.liegePaidTick === 'number' ? as.liegePaidTick : null,
        supplyFactionIds: supplyFactionsOf(state.graph, armyId, state.tick),
      };
    },
    /**
     * THR-1974 — verification lever: set a faction's purse (clamped through
     * `applyTreasuryDelta`), so a vassal's next pay day can leave its army unpaid and the
     * real wage step pay it. Returns the wealth written, or null when the id is not a faction.
     */
    setFactionWealth: async (factionId: string, amount: number) => {
      const state = _gameStateProvider?.();
      const node = state?.graph.getNode(factionId);
      if (!state || !node || node.properties.actorType !== 'faction' || !Number.isFinite(amount)) return null;
      const { applyTreasuryDelta } = await import('./engine/wealth');
      node.properties.wealth = applyTreasuryDelta(0, Math.max(0, amount));
      return node.properties.wealth as number;
    },
    /** THR-1932 — every live oath, vassal → liege, with the edge's properties. */
    getOaths: async () => {
      const state = _gameStateProvider?.();
      if (!state) return [];
      const { allOathEdges, readOath } = await import('./engine/crown/crownView');
      return allOathEdges(state.graph).map((e) => ({ vassalId: e.source, liegeId: e.target, ...readOath(e) }));
    },
    /** THR-1932 — one faction's place in the crown: is it a Crown, its vassals, its liege, its ruler. */
    getCrown: async (factionId: string) => {
      const state = _gameStateProvider?.();
      if (!state) return null;
      const node = state.graph.getNode(factionId);
      if (!node || node.properties.actorType !== 'faction') return null;
      const { isCrown, vassalsOf, liegeOf, crownRulerOf } = await import('./engine/crown/crownView');
      return {
        isCrown: isCrown(state.graph, factionId),
        vassals: vassalsOf(state.graph, factionId),
        liege: liegeOf(state.graph, factionId),
        ruler: crownRulerOf(state.graph, factionId),
      };
    },
    /**
     * THR-1932 — verification lever: write an oath (vassal → liege realm) through the
     * crown's own writer and bump structure, so the outline and the sheet can be checked
     * without waiting for courtship. Returns false when the one-layer rule forbids it.
     */
    swearFealty: async (vassalId: string, liegeId: string, kind: 'persuaded' | 'bought' | 'coerced' = 'persuaded') => {
      const state = _gameStateProvider?.();
      const runtime = _runtimeProvider?.();
      if (!state) return false;
      const { swearOathForDebug } = await import('./engine/crown');
      const { touchStructure } = await import('./engine/simulationRuntime');
      return swearOathForDebug(state, vassalId, liegeId, kind, {
        onStructure: runtime ? () => touchStructure(runtime) : undefined,
      });
    },
    getRealmProjection: async () => {
      const state = _gameStateProvider?.();
      const runtime = _runtimeProvider?.();
      if (!state || !runtime) return null;
      const { ensureRealmProjection } = await import('./engine/simulationRuntime');
      const projection = ensureRealmProjection(
        runtime, state.graph, state.tiles, state.clock.currentTick,
      );
      return {
        realms: projection.realms.map((r) => ({
          id: r.id,
          name: r.name,
          seatLocationId: r.seatLocationId,
          hexCount: r.hexes.length,
          heldLocationIds: r.heldLocationIds,
        })),
        claimedHexes: projection.hexRealmId.size,
        unclaimedHexes: projection.unclaimedHexes,
        builtAt: runtime.realmProjectionBuiltAt,
        structuralCacheVersion: runtime.structuralCacheVersion,
      };
    },

    /**
     * THR-1155 — move a town from one Realm to another the way a won siege does.
     *
     * The write lever behind the browser Done-when: a border that moves is *constructed*
     * here rather than waited for, because a siege reaching `total` severity on a town a
     * rival Realm holds is rare enough that waiting for one is not a verification plan.
     * It routes through the real `applyConquestOrVacuum` with the real runtime, so
     * `touchStructure`, the seat re-stamp, the `realm_territory_change` trace and the
     * *takes* line all fire exactly as they would from the war path — this is the same
     * code, not a shortcut past it.
     *
     * Fail-soft (NFP #4): an unresolvable ref warns once and returns `null`.
     */
    conquerLocation: async (locationRef: string, factionRef: string) => {
      const state = _gameStateProvider?.();
      const runtime = _runtimeProvider?.();
      if (!state) { console.warn('[__DEBUG.conquerLocation] no game state'); return null; }
      const graph = state.graph;

      type Candidate = ReturnType<typeof graph.getNodesByType>[number];
      const match = (ref: string, candidates: Candidate[]): Candidate | undefined => {
        const lower = ref.toLowerCase();
        return graph.getNode(ref)
          ?? candidates.find((n) => n.id.startsWith(ref))
          ?? candidates.find((n) => n.name?.toLowerCase().includes(lower));
      };

      const location = match(locationRef, graph.getNodesByType('location'));
      if (!location) {
        console.warn(`[__DEBUG.conquerLocation] no location matching "${locationRef}"`);
        return null;
      }
      const factions = graph.getNodesByType('actor')
        .filter((n) => n.properties.actorType === 'faction');
      const faction = match(factionRef, factions);
      if (!faction || faction.properties.actorType !== 'faction') {
        console.warn(`[__DEBUG.conquerLocation] no faction matching "${factionRef}"`);
        return null;
      }

      const before = graph.getIncomingEdges(location.id, 'controls')
        .find((e) => graph.getNode(e.source)?.properties.actorType === 'faction')?.source ?? null;

      // A conquest needs a victor *army*, because that is what the engine's rule is about
      // — the army that sacks a town takes it for its faction. A throwaway member of the
      // faction stands in for one, and is removed again, so the world is left with the
      // territory change and nothing else.
      // Shaped like a real army, not merely named one: `actorType: 'group'` with
      // `groupKind: 'army'` (armySpawning.ts), and the three `member_of` properties the
      // edge schema requires. A proxy carrying `actorType: 'army'` still conquered — the
      // engine reads only the `member_of` edge — but it is a value no world-object kind
      // claims, so every use of this lever tripped the write-time schema guard and three
      // edge warnings into the console of the browser session the lever exists to serve,
      // where console cleanliness is itself part of the evidence.
      const proxyId = `dbg_conquest_army_${state.tick}_${location.id}`;
      graph.addNode({
        id: proxyId, type: 'actor', name: 'debug host',
        properties: { actorType: 'group', groupKind: 'army' },
      });
      graph.addEdge({
        id: `e_${proxyId}_member`, source: proxyId, target: faction.id,
        type: 'member_of',
        properties: { role: 'member', rank: 0, joinedTick: state.tick },
      });
      try {
        const { applyConquestOrVacuum } = await import('./engine/battleAftermath');
        applyConquestOrVacuum(state, location.id, proxyId, runtime ?? undefined);
      } finally {
        try { graph.removeNode(proxyId); } catch { /* already gone */ }
      }

      const after = graph.getIncomingEdges(location.id, 'controls')
        .find((e) => graph.getNode(e.source)?.properties.actorType === 'faction')?.source ?? null;

      return {
        locationId: location.id,
        fromFactionId: before,
        toFactionId: after,
        structuralCacheVersion: runtime?.structuralCacheVersion ?? null,
      };
    },

    /** THR-1134 — ring occupancy and the swallowed-append count for the flight recorder. */
    getIncidentRecorderStats: async () => {
      const runtime = _runtimeProvider?.();
      if (!runtime?.incidentRecorder) return null;
      const m = await import('./engine/incidentRecorder');
      return m.getIncidentRecorderStats(runtime.incidentRecorder);
    },

    /**
     * THR-786 — sweep all six authored trait-ref surfaces against the trait
     * definitions in the live graph. Returns `null` when no game state is loaded.
     *
     * Uses the `SimulationRuntime`-owned ref index when a runtime is registered, and
     * builds a throwaway index otherwise, so the sweep works from a bare state too.
     */
    validateTraitRefs: async () => {
      const state = _gameStateProvider?.();
      if (!state) return null;
      const runtime = _runtimeProvider?.();
      const { validateTraitRefs } = await import('./engine/traitRefValidation');
      let index;
      if (runtime) {
        const { ensureTraitRefIndex } = await import('./engine/simulationRuntime');
        index = ensureTraitRefIndex(runtime, state.graph);
      }
      return validateTraitRefs(state.graph, index);
    },

    // Balance telemetry accessors
    /** Returns a BalanceRunSummary for the current session. endTick defaults to the current game tick. */
    getBalanceSummary: async (endTick?: number) => {
      const runtime = _runtimeProvider?.();
      if (!runtime?.balanceTelemetry) return null;
      const tick = endTick ?? (_gameStateProvider?.()?.tick ?? 0);
      const { buildBalanceRunSummary } = await import('./engine/balanceSummary');
      return buildBalanceRunSummary(runtime, tick);
    },
    /** Returns just the encounter-decision funnel summary for the current session. */
    getEncounterDecisionSummary: async (endTick?: number) => {
      const runtime = _runtimeProvider?.();
      if (!runtime?.balanceTelemetry) return null;
      const tick = endTick ?? (_gameStateProvider?.()?.tick ?? 0);
      const { buildBalanceRunSummary } = await import('./engine/balanceSummary');
      return buildBalanceRunSummary(runtime, tick)?.encounterDecisions ?? null;
    },
    /** Returns the current balance targets (versioned bands). */
    getBalanceTargets: async () => {
      const { getDefaultBalanceTargets } = await import('./engine/balanceTargets');
      return getDefaultBalanceTargets();
    },
    /** Evaluates the current session telemetry against balance targets. */
    getBalanceEvaluation: async (endTick?: number) => {
      const runtime = _runtimeProvider?.();
      if (!runtime?.balanceTelemetry) return null;
      const tick = endTick ?? (_gameStateProvider?.()?.tick ?? 0);
      const [summaryMod, evalMod, targetsMod] = await Promise.all([
        import('./engine/balanceSummary'),
        import('./engine/balanceEvaluator'),
        import('./engine/balanceTargets'),
      ]);
      const summary = summaryMod.buildBalanceRunSummary(runtime, tick);
      if (!summary) return null;
      const result = evalMod.evaluateBalanceSummary(summary, targetsMod.getDefaultBalanceTargets());
      return { summary, result };
    },
    /** Exports raw balance telemetry as a JSON-serializable snapshot. */
    exportBalanceTelemetry: async () => {
      const runtime = _runtimeProvider?.();
      if (!runtime) return null;
      const { exportBalanceTelemetry: exportFn } = await import('./engine/balanceTelemetry');
      return exportFn(runtime);
    },

    // The people on the First's road who could be bound next, best first.
    getRoadCompanions: async (max?: number) => {
      const state = _gameStateProvider?.();
      if (!state) return [];
      const { roadCompanionCandidates } = await import('./engine/roadCompanions');
      return roadCompanionCandidates(state, max);
    },

    // Why the offer of new mortals is or is not due, and what holds the beat slot.
    getCompanionOfferStatus: async () => {
      const state = _gameStateProvider?.();
      if (!state) return null;
      const { companionOfferStatus } = await import('./engine/roadCompanions');
      const status = companionOfferStatus(state);
      return {
        ...status,
        candidates: status.candidates.map(c => c.name),
        tick: state.tick,
        pendingBeatId: state.ascendantBeats?.pending?.beatId ?? null,
        pendingSince: state.ascendantBeats?.pending?.offeredTurn ?? null,
        spineCursor: state.ascendantBeats?.spineCursor ?? null,
        lastBeatTurn: state.ascendantBeats?.lastBeatTurn ?? null,
      };
    },

    // Chapter archive (THR-603) — resolved encounter chapters, always readable.
    // Optional filter matches actor id/name, template id, or a participant id/name.
    getChapterArchive: (filter?: string) => {
      const state = _gameStateProvider?.();
      const archive = state?.chapterArchive ?? [];
      const needle = filter?.toLowerCase();
      const records = needle
        ? archive.filter(
            r =>
              r.actorId === filter ||
              r.actorId.includes(filter!) ||
              r.actorName.toLowerCase().includes(needle) ||
              r.templateId.toLowerCase().includes(needle) ||
              r.participants.some(
                p => p.id === filter || p.name.toLowerCase().includes(needle),
              ),
          )
        : archive;
      return { count: records.length, records };
    },

    /**
     * THR-571 U1: live outcome-ladder distribution + KPI threshold verdicts.
     * The instrument for the outcome-ladder design call — see the live clean/at-cost/
     * crit split and each band's green/amber/red status without a screenshot.
     *
     * `windowTicks` (optional) restricts the resolved-action histogram to actions
     * completed within the last N ticks (via `completedAtTick`). Cumulative-counter rows
     * (branching fires, failure→story rate) stay lifetime — mirroring computeGameplayKpiReport,
     * which already prefers the runtime's session counters over the pruned action window.
     */
    getOutcomeDistribution: async (windowTicks?: number) => {
      const state = _gameStateProvider?.();
      if (!state) return null;
      const runtime = _runtimeProvider?.() ?? null;
      const { computeGameplayKpiReport } = await import('./engine/kpi/gameplayKpi');
      let view = state;
      if (windowTicks !== undefined && windowTicks > 0) {
        const cutoff = (state.tick ?? 0) - windowTicks;
        view = {
          ...state,
          unifiedActions: (state.unifiedActions ?? []).filter(
            a => !a.resolved || (a.completedAtTick ?? a.startTick) >= cutoff,
          ),
        };
      }
      const report = computeGameplayKpiReport(view, runtime);
      return {
        tick: report.tick,
        seed: report.seed,
        outcomes: report.outcomes,
        thresholds: report.thresholds,
      };
    },

    // Encounter log exports — returns TSV strings for writing to disk
    getEncounterLogAll: () =>
      Promise.all([
        import('./engine/encounterTimeline'),
        import('./engine/encounterLogExporter'),
      ]).then(([timeline, exporter]) => {
        const ids = timeline.getTrackedAgentIds();
        const agents = ids.map(id => ({
          id,
          name: id, // graph not available here — caller can enrich
          timeline: timeline.getTimeline(id),
        }));
        return {
          trackedAgentCount: ids.length,
          totalEvents: agents.reduce((sum, a) => sum + a.timeline.length, 0),
          agentIds: ids,
        };
      }),
    exportEncounterLogAll: (agentNames?: Record<string, string>, seed?: string) =>
      Promise.all([
        import('./engine/encounterTimeline'),
        import('./engine/encounterLogExporter'),
      ]).then(([timeline, exporter]) => {
        const ids = timeline.getTrackedAgentIds();
        const seedStr = seed ?? 'unknown';
        const agents = ids.map(id => ({
          id,
          name: agentNames?.[id] ?? id,
          timeline: timeline.getTimeline(id),
        }));
        return {
          allAgentsTsv: exporter.formatAllAgentsLog(agents, seedStr),
          allAgentsFilename: exporter.makeAllAgentsFilename(seedStr),
          perAgent: agents.map(a => ({
            id: a.id,
            name: a.name,
            tsv: exporter.formatEncounterLog(a.timeline, {
              agentId: a.id,
              agentName: a.name,
              seed: seedStr,
              tickRange: a.timeline.length > 0
                ? [a.timeline[0].tick, a.timeline[a.timeline.length - 1].tick] as [number, number]
                : [0, 0] as [number, number],
            }),
            filename: exporter.makeFilename(seedStr, a.name),
          })),
        };
      }),

    // Encounter cache diagnostics (THR-187)
    getEncounterCacheRebuildCount: () => {
      const runtime = _runtimeProvider?.();
      return runtime?.encounterCacheRebuildCount ?? 0;
    },
    getEncounterCacheRebuildTraces: async () => {
      const { getTraces } = await import('./engine/traceBuffer');
      const traces = getTraces();
      return traces.filter(t => t.category === 'encounter_cache_rebuild');
    },
    /** Returns all foreshadowing traces (optionally narrowed to one agent query). */
    listForeshadowingTraces: async (agentQuery?: string) => {
      const { getTraces } = await import('./engine/traceBuffer');
      const traces = getTraces().filter(t => t.category === 'foreshadowing');
      if (!agentQuery) return traces;

      const state = _gameStateProvider?.();
      if (!state) return traces.filter(t => t.agentId === agentQuery || t.agentId?.startsWith(agentQuery));
      // THR-1032: shared resolver — adds the `@hero` alias this never had.
      const { resolveDebugAgent, isDebugAgentMiss } = await import('./engine/debugAgentResolver');
      const resolved = resolveDebugAgent(state, agentQuery);
      if (isDebugAgentMiss(resolved)) return [];
      return traces.filter(t => t.agentId === resolved.node.id);
    },

    /**
     * What a mortal's holdings paid this interval (THR-1428 R3), read off the
     * `wealth_delta` traces the pass emits. Requires `enableTracing()` first, like
     * every trace reader here.
     */
    getHoldingIncome: async (actorQuery?: string) => {
      const { getTraces } = await import('./engine/traceBuffer');
      const INCOME_REASONS = new Set(['route_control', 'sublocation_income', 'location_tithe']);
      const paid = getTraces().filter(
        t => t.category === 'wealth_delta'
          && INCOME_REASONS.has((t as { reason?: string }).reason ?? ''),
      );
      if (!actorQuery) return paid;
      const state = _gameStateProvider?.();
      if (!state) return paid.filter(t => (t as { actorId?: string }).actorId === actorQuery);
      const { resolveDebugAgent, isDebugAgentMiss } = await import('./engine/debugAgentResolver');
      const resolved = resolveDebugAgent(state, actorQuery);
      if (isDebugAgentMiss(resolved)) return [];
      return paid.filter(t => (t as { actorId?: string }).actorId === resolved.node.id);
    },

    /**
     * The forecast window's verdicts (THR-1582) — `engagement_decision` traces, newest
     * last, optionally narrowed to one agent (`@hero`, id, id prefix or partial name)
     * and capped at `limit`. Requires `enableTracing()` first.
     */
    getEngagementVerdicts: async (agentQuery?: string, limit = 20) => {
      const { getTraces } = await import('./engine/traceBuffer');
      let verdicts = getTraces().filter(t => t.category === 'engagement_decision');
      if (agentQuery) {
        const state = _gameStateProvider?.();
        if (!state) {
          verdicts = verdicts.filter(t => t.agentId === agentQuery || t.agentId?.startsWith(agentQuery));
        } else {
          const { resolveDebugAgent, isDebugAgentMiss } = await import('./engine/debugAgentResolver');
          const resolved = resolveDebugAgent(state, agentQuery);
          if (isDebugAgentMiss(resolved)) return [];
          verdicts = verdicts.filter(t => t.agentId === resolved.node.id);
        }
      }
      return verdicts.slice(-Math.max(0, limit));
    },

    /**
     * THR-1640 — the guild-join funnel: joins that reached a board, were chosen,
     * resolved (by band) and became memberships, plus spotlight guild coverage now.
     */
    getGuildJoinFunnel: async () => {
      const state = _gameStateProvider?.();
      if (!state) return null;
      const { getTraces } = await import('./engine/traceBuffer');
      const { computeGuildJoinFunnel } = await import('./engine/guildJoinFunnel');
      return computeGuildJoinFunnel(state.graph, getTraces());
    },

    /**
     * Every reader that ran at a cell completion (THR-1428), writes and refusals
     * alike — a survey that turned up nothing new is the interesting case.
     */
    getUndertakingReaders: async (actorQuery?: string) => {
      const { getTraces } = await import('./engine/traceBuffer');
      const readers = getTraces().filter(t => t.category === 'undertaking_reader');
      if (!actorQuery) return readers;
      const state = _gameStateProvider?.();
      if (!state) return readers.filter(t => (t as { actorId?: string }).actorId === actorQuery);
      const { resolveDebugAgent, isDebugAgentMiss } = await import('./engine/debugAgentResolver');
      const resolved = resolveDebugAgent(state, actorQuery);
      if (isDebugAgentMiss(resolved)) return [];
      return readers.filter(t => (t as { actorId?: string }).actorId === resolved.node.id);
    },

    // Strategic action inspection
    getStrategicDecisionSummary: async (agentId?: string) => {
      const state = _gameStateProvider?.();
      if (!state) return null;
      const { getStrategicDecisionSummary } = await import('./engine/strategicTelemetry');
      return getStrategicDecisionSummary(state.strategicState, agentId);
    },
    getStrategicProjects: async () => {
      const state = _gameStateProvider?.();
      if (!state?.strategicState) return [];
      return state.strategicState.projects;
    },
    // THR-1448 — a held town is a faction position. The reading one mortal's hold
    // opens, through the runtime's one political map; every keeper's when omitted.
    /**
     * Held ground (`engine/heldGround.ts`): every place held for the god, and how the
     * named mortal (default: the First) stands to the nearest one.
     */
    /** The lessons' ledger (`engine/lessons.ts`): what has opened, what is done, and the cards held. */
    getLessons: async () => {
      const state = _gameStateProvider?.();
      if (!state) return null;
      const { readLessonLedger, lessonHidesControl } = await import('./engine/lessons');
      return {
        tick: state.tick,
        ledger: readLessonLedger(state.graph, state.ascendantId),
        moveHidden: lessonHidesControl(state, 'move'),
        staged: state.openingRevealStaged === true,
        bondTick: state.doomClock?.wokeAtTick ?? null,
        pendingBeat: state.ascendantBeats?.pending?.beatId ?? null,
        cards: (state.unlockedActionIds ?? []).filter(id => id.startsWith('loc.')),
      };
    },
    getGodMoves: async () => {
      const state = _gameStateProvider?.();
      if (!state) return null;
      const { buildGodMoves, closedHeldChapters } = await import('./engine/views/godMoves');
      const vm = buildGodMoves(state);
      // Why a nearby place has no claim mark: the claim card's verdict on every place within three hexes.
      const { evaluateCardOnTarget } = await import('./engine/views/armedTargets');
      const { presenceHex } = await import('./engine/godsCircle');
      const { getLocationNodes } = await import('./engine/sublocationShape');
      const { resolveLocationToHex } = await import('./engine/encounterAwareness');
      const { hexDistance } = await import('./engine/delivery');
      const { GOD_MOVE_CARD } = await import('./data/god-moves-content');
      const here = presenceHex(state.graph, state.ascendantId);
      const claimNearby = here ? getLocationNodes(state.graph).flatMap(n => {
        const hex = resolveLocationToHex(state.graph, n.id);
        if (!hex || hexDistance(here, hex) > 3) return [];
        const verdict = evaluateCardOnTarget(state, GOD_MOVE_CARD.claim, { kind: 'location', id: n.id });
        return [{ id: n.id, name: n.name, subtype: n.properties?.locationSubtype, away: hexDistance(here, hex), state: verdict.state, reason: verdict.reason }];
      }) : [];
      return { ...vm, presence: here, claimNearby, asks: state.godMoveAsks ?? null, closedHeldChapters: closedHeldChapters(state) };
    },
    getHeldGround: async (agentId?: string) => {
      const state = _gameStateProvider?.();
      if (!state) return null;
      const { heldPlaces, readHeldGround, heldGroundEaseFor } = await import('./engine/heldGround');
      const { getFirstId } = await import('./engine/meetingEncounter');
      const id = agentId ?? getFirstId(state.graph, state.ascendantId);
      return {
        places: heldPlaces(state.graph, state.ascendantId),
        mortalId: id,
        reading: id ? readHeldGround(state.graph, state.ascendantId, id) : null,
        ease: id ? heldGroundEaseFor(state.graph, id) : 0,
      };
    },
    /**
     * Dev: the named mortal (default: the First) is granted the place they stand in,
     * through the real holdings writer. For looking at held ground without playing to it.
     */
    grantHoldingHere: async (agentId?: string, placeName?: string) => {
      const state = _gameStateProvider?.();
      const runtime = _runtimeProvider?.();
      if (!state) return null;
      const { grantHolding } = await import('./engine/holdings');
      const { placeTierLocationOf } = await import('./engine/warAims/context');
      const { getFirstId } = await import('./engine/meetingEncounter');
      const { touchWorld, touchStructure } = await import('./engine/simulationRuntime');
      const id = agentId ?? getFirstId(state.graph, state.ascendantId);
      const named = placeName ? state.graph.getNodesByType('location').find(n => n.name === placeName)?.id ?? null : null;
      const placeId = named ?? (id && !placeName ? placeTierLocationOf(state.graph, id) : null);
      if (!id || !placeId) return { success: false, error: 'no_mortal_or_place' };
      const result = grantHolding(state.graph, id, placeId, { tick: state.clock.currentTick });
      if (runtime) { touchWorld(runtime); touchStructure(runtime); }
      return { ...result, mortalId: id, placeId };
    },
    /**
     * Dev: the god claims the named place through First Devotion's own write
     * (`consecrate_source`), then optionally sets the source's state, so the Places line
     * can be looked at without playing to a contest. `state`: 'flowering', 'contested'
     * or 'desecrated' (the last two by the first rival god).
     */
    claimPlace: async (placeName: string, sourceState?: 'flowering' | 'contested' | 'desecrated') => {
      const state = _gameStateProvider?.();
      const runtime = _runtimeProvider?.();
      if (!state) return null;
      const { executeGraphOps } = await import('./engine/graphOpExecutor');
      const { readEssenceSource } = await import('./engine/essenceSources');
      const { deriveSourceTier } = await import('./data/essence-sources');
      const { touchWorld, touchStructure } = await import('./engine/simulationRuntime');
      const host = state.graph.getNodesByType('location').find(n => n.name === placeName);
      if (!host) return { success: false, error: 'no_place' };
      const res = executeGraphOps(state.graph, [{ op: 'consecrate_source', nodeId: '$target' } as never], {
        actorId: state.ascendantId, targetId: host.id, locationId: host.id, tick: state.clock.currentTick,
      });
      const src = readEssenceSource(state.graph.getNode(host.id)?.properties);
      if (src && sourceState) {
        const rival = (state.rivalDefinitions ?? [])[0]?.id ?? 'rival';
        const sanctity = sourceState === 'flowering' ? 0.7 : src.sanctity;
        const contested = sourceState !== 'flowering';
        const desecrated = sourceState === 'desecrated';
        state.graph.updateNode(host.id, {
          properties: {
            ...state.graph.getNode(host.id)!.properties,
            essenceSource: { ...src, sanctity, contestedBy: contested ? rival : undefined, desecrated, tier: deriveSourceTier(sanctity, { contested, desecrated }) },
          },
        });
      }
      if (runtime) { touchWorld(runtime); touchStructure(runtime); }
      return { success: res.allSucceeded, placeId: host.id, source: readEssenceSource(state.graph.getNode(host.id)?.properties) ?? null };
    },
    getHoldStanding: async (agentQuery?: string) => {
      const state = _gameStateProvider?.();
      const runtime = _runtimeProvider?.();
      if (!state) return agentQuery ? null : [];
      const { createHoldReader, gripWord } = await import('./engine/holdStanding');
      const { ensureRealmProjection } = await import('./engine/simulationRuntime');
      const reader = createHoldReader(
        state.graph,
        state.strategicState?.controls,
        runtime ? () => ensureRealmProjection(runtime, state.graph, state.tiles, state.clock.currentTick) : null,
      );
      const describe = (agentId: string) => {
        const standing = reader.standingFor(agentId);
        if (!standing) return null;
        return {
          ...standing,
          actorName: state.graph.getNode(standing.actorId)?.name ?? standing.actorId,
          townName: state.graph.getNode(standing.townId)?.name ?? standing.townId,
          realmName: standing.realmNodeId
            ? (state.graph.getNode(standing.realmNodeId)?.name ?? standing.realmNodeId)
            : null,
          gripWord: gripWord(standing.grip),
          ledgered: [...runtime?.holdStandings.values() ?? []].some(e => e.actorId === standing.actorId),
        };
      };
      if (agentQuery) {
        const { resolveDebugAgent, isDebugAgentMiss } = await import('./engine/debugAgentResolver');
        const resolved = resolveDebugAgent(state, agentQuery);
        if (isDebugAgentMiss(resolved)) return null;
        return describe(resolved.node.id);
      }
      const keepers = new Set((state.strategicState?.controls ?? []).filter(c => c.active).map(c => c.actorId));
      return [...keepers].map(describe).filter(s => s !== null);
    },
    // THR-1348 — attention follows ambition. The ledger the pull writes on actor
    // nodes: who was pulled into the spotlight, whom they displaced, who was refused.
    getSpotlightLedger: async () => {
      const state = _gameStateProvider?.();
      if (!state) return { pulled: [], overflow: 0, overflowAllowance: 0, refused: [], unwatchedDemotions: [] };
      const { readSpotlightLedger } = await import('./engine/spotlightPull');
      return readSpotlightLedger(state.graph);
    },
    getStrategicHistory: async (agentId?: string) => {
      const state = _gameStateProvider?.();
      if (!state?.strategicState) return [];
      const history = state.strategicState.history;
      return agentId ? history.filter(h => h.actorId === agentId) : history;
    },

    // Composition phase runner inspection (THR-225)
    getActiveCompositions: () => {
      const state = _gameStateProvider?.();
      if (!state) return [];
      return state.activeCompositions ?? [];
    },

    // Gameplay KPI report (THR-457)
    getKpiReport: async () => {
      const state = _gameStateProvider?.();
      const runtime = _runtimeProvider?.();
      if (!state) return null;
      const { computeGameplayKpiReport } = await import('./engine/kpi/gameplayKpi');
      return computeGameplayKpiReport(state, runtime ?? null);
    },

    // THR-460: outcome band phrase usage inspection
    bandPhraseUsage: (actorId?: string) => {
      const runtime = _runtimeProvider?.();
      if (!runtime) return null;
      if (actorId) return runtime.outcomeBandPhraseHistory.get(actorId) ?? null;
      return runtime.outcomeBandPhraseHistory;
    },

    // Phase 6: consequence inspection (THR-63)
    consequencesFor: async (actorRef: string, last = 10) => {
      const { getTraces } = await import('./engine/traceBuffer');
      const state = _gameStateProvider?.();
      const allTraces = getTraces();
      // THR-1032: this called `graph.getAllNodes()`, which did not exist, so the
      // accessor threw for every argument. Resolution now goes through the shared
      // resolver, which also gives it the `@hero` alias it never had.
      let actorId = actorRef;
      if (state) {
        const { resolveDebugAgent, isDebugAgentMiss } = await import('./engine/debugAgentResolver');
        const resolved = resolveDebugAgent(state, actorRef);
        if (isDebugAgentMiss(resolved)) return { error: resolved.error, consequences: [] };
        actorId = resolved.node.id;
      }
      const consequences = allTraces
        .filter(t => t.category === 'consequence_applied' && t.actorId === actorId)
        .slice(-last)
        .map(t => ({
          tick: (t as Record<string, unknown>).tick,
          templateId: (t as Record<string, unknown>).templateId,
          band: (t as Record<string, unknown>).band,
          qDelta: (t as Record<string, unknown>).qDelta,
          growthMultiplier: (t as Record<string, unknown>).growthMultiplier,
          progressCounterDelta: (t as Record<string, unknown>).progressCounterDelta,
          dropIntent: (t as Record<string, unknown>).dropIntent,
          complicationId: (t as Record<string, unknown>).complicationId,
        }));
      return { actorId, consequences };
    },

    // THR-490: prose-quality audit over the static authored-content library.
    // Pure + deterministic — no GameState, no runtime. Mirrors the DebugPanel
    // "Prose QA" tab so the same report is scriptable from preview_eval / CLI.
    proseQualityReport: async () => {
      const [{ collectAuthoredProse }, { scoreProseBatch }] = await Promise.all([
        import('./engine/content-eval/collectAuthoredProse'),
        import('./engine/content-eval/proseQualityScore'),
      ]);
      return scoreProseBatch(collectAuthoredProse());
    },
    scoreProseEntry: async (entryId: string) => {
      const [{ collectAuthoredProse }, { scoreProseEntry: scoreOne }] = await Promise.all([
        import('./engine/content-eval/collectAuthoredProse'),
        import('./engine/content-eval/proseQualityScore'),
      ]);
      const corpus = collectAuthoredProse();
      const match = corpus.find((e) => e.entryId === entryId)
        ?? corpus.find((e) => e.entryId.toLowerCase().includes(entryId.toLowerCase()));
      if (!match) return { error: `no authored entry matching "${entryId}"` };
      return scoreOne(match);
    },

    // THR-659: orphaned action-card inspector. Player-castable templates that no run
    // can ever surface — neither a starter, a static beat grant, nor a dynamic reach
    // signature. Pure + deterministic; independent of any live session. Mirrors the
    // DebugPanel "Orphaned Cards" tab so the same report is scriptable from CLI.
    listUnreachableActions: async () => {
      const { reportUnreachableActions } = await import('./engine/content-eval/unreachableActions');
      return reportUnreachableActions();
    },

    /**
     * THR-773 — the nudge hand for an agent's active (or most-recent) unified
     * action step: every authored card partitioned playable / dimmed / hidden,
     * the ids currently committed, and the forecast the committed hand produces
     * (base, the named modifier list, and the resulting delta).
     *
     * WS0's visibility deliverable — WS2 owns the player-facing surface, so this
     * is the state assertion that proves the substrate is wired before any
     * interface exists to show it. Read-only.
     *
     * THR-893: resolves the agent exactly as the spawners do (`findAgent` —
     * `@hero` / `@avatar` / `@ascendant`, then id, id prefix, partial name), and
     * reads the encounter on screen rather than whichever unresolved action comes
     * first: an explicit `actionId`, else the newest opened one, else the newest
     * unresolved (`selectDebugReaderAction`).
     */
    getEncounterNudges: async (agentRef: string, actionId?: string) => {
      const state = _gameStateProvider?.();
      if (!state) return { error: 'no live game state' };
      const graph = state.graph;
      const { findAgent, selectDebugReaderAction } = await import('./engine/debugEncounterTools');
      const actor = findAgent(state, agentRef);
      if (!actor) return { error: `no actor matched "${agentRef}"` };
      const action = selectDebugReaderAction(
        state.unifiedActions ?? [], state.encounterNotifications ?? [], actor.id, actionId,
      );
      if (!action) {
        return {
          error: actionId
            ? `no unified action ${actionId} for ${actor.name ?? actor.id}`
            : `no unified action for ${actor.name ?? actor.id}`,
        };
      }

      const { getUnifiedTemplateById } = await import('./data/unified-action-templates');
      const template = getUnifiedTemplateById(action.templateId);
      if (!template) return { error: `no template ${action.templateId}` };
      const step = template.steps?.[action.currentStep];
      if (!step || !('nudges' in step)) {
        return {
          actionId: action.actionId,
          templateId: action.templateId,
          stepIndex: action.currentStep,
          attended: action.effectiveTier === 'story_beat',
          playable: [], dimmed: [], hidden: [],
          activeNudges: [...(action.activeNudges ?? [])],
          modifiers: [], modifierTotal: 0,
        };
      }

      const {
        buildNudgeHand, collectHeldTraitIds, collectNudgeModifiers,
        resolveTraitVariants, selectActiveRider, sumModifiers, totalNudgeCost, effectiveNudgeCost,
      } = await import('./engine/encounters/nudges');
      const heldTraits = collectHeldTraitIds(graph, actor.id);
      const pool = state.essencePool ?? {};
      // THR-2201 — the stage's own pricing rules, through the stage's own
      // helpers: the discount and a sphere-less card's reach are the god's
      // bought spheres, and step cards carry NUDGE_ESSENCE_COST_SCALE.
      const { homeSpheresFor, essenceReader, nudgeShortSphere } = await import('./engine/views/stage/buildNudgePhaseModel');
      const { NUDGE_ESSENCE_COST_SCALE } = await import('./data/nudge-constants');
      const { SPHERE_NAMES } = await import('./types/index');
      const homeSpheres = state.ascendantIdentity ? homeSpheresFor(state) : [];
      const accessibleSpheres = SPHERE_NAMES.filter(
        (s) => ((pool as Record<string, number>)[s] ?? 0) > 0,
      );
      const discountSpheres = homeSpheres.length > 0 ? homeSpheres : accessibleSpheres;
      const hand = buildNudgeHand(step, template, {
        availableEssence: essenceReader(pool as Record<string, number>, homeSpheres),
        accessibleSpheres,
        discountSpheres,
        costScale: NUDGE_ESSENCE_COST_SCALE,
        unlockedTemplateIds: new Set(state.unlockedActionIds ?? []),
        heldTraits,
      });
      const priceOf = (n: { sphere?: import('./types/index').SphereName; essenceCost: number }) =>
        effectiveNudgeCost(n, discountSpheres, NUDGE_ESSENCE_COST_SCALE);
      const variants = resolveTraitVariants(template, heldTraits);
      const modifiers = collectNudgeModifiers(step, action.activeNudges, variants);

      return {
        actionId: action.actionId,
        templateId: action.templateId,
        stepIndex: action.currentStep,
        // Nudges exist only in the attended encounter — a false here means the
        // hand is authored but the scope rule says it is not in play.
        attended: action.effectiveTier === 'story_beat',
        playable: hand.playable.map(e => ({ id: e.nudge.id, name: e.nudge.name, cost: priceOf(e.nudge), authoredCost: e.nudge.essenceCost, rider: e.nudge.rider ?? null })),
        // THR-2206 — the pool a greyed card's reason names, through the stage's own helper.
        dimmed: hand.dimmed.map(e => ({
          id: e.nudge.id, name: e.nudge.name, cost: priceOf(e.nudge), authoredCost: e.nudge.essenceCost, blocked: e.blocked ?? null,
          shortSphere: e.blocked === 'essence_unavailable' && state.ascendantIdentity
            ? nudgeShortSphere(e.nudge, state.ascendantIdentity.sphereAlignment?.primary as import('./types/index').SphereName | undefined) ?? null
            : null,
        })),
        hidden: [...hand.hidden],
        activeNudges: [...(action.activeNudges ?? [])],
        activeRider: selectActiveRider(step, action.activeNudges, template.id) ?? null,
        committedCost: totalNudgeCost(step, action.activeNudges, discountSpheres, NUDGE_ESSENCE_COST_SCALE),
        homeSpheres,
        traitVariants: variants.map(v => ({ traitId: v.traitId, factorLine: v.factorLine })),
        modifiers: modifiers.map(m => ({ source: m.source, delta: m.delta })),
        modifierTotal: sumModifiers(modifiers),
      };
    },

    /**
     * THR-868 — where the Meet-The-First flow currently is, and what its
     * formative/bond tests have resolved to.
     *
     * Unlike every other method here this does **not** read `GameState`: the
     * meeting runs before the candidate is a graph node, so its progress lives
     * in React state. `MeetTheFirstFlow` publishes a flat snapshot on each beat
     * transition and clears it on unmount, and this returns that snapshot.
     *
     * `null` means no meeting is on screen. `usingFormativeTests: false` during
     * a meeting means this run drew only unconverted templates and is showing
     * the legacy choice scene — a real rollout state, not a fault.
     *
     * **Async** — this module has no static imports (it is tree-shaken whole in
     * production), so the snapshot module is pulled in on call. `await` it; an
     * unawaited call logs a Promise, not the snapshot.
     */
    getMeetingState: async () => {
      const { readMeetingDebugState } = await import(
        './components/MeetTheFirst/meetingDebugState'
      );
      return readMeetingDebugState();
    },

    /**
     * THR-1632 — faith and politics at game start: the world scenario block this world
     * was made with, plus a census of what it put there (the same selector the
     * `readers/faith.ts` census reader calls).
     *
     * **Async** (`await` it) — the census selector is pulled in on call.
     */
    getWorldScenario: async () => {
      const state = _gameStateProvider?.();
      if (!state) return { error: 'no live game state' };
      const { selectWorldScenarioCensus } = await import('./engine/worldScenarioCensus');
      return {
        scenario: state.worldScenario ?? null,
        ...selectWorldScenarioCensus(state.graph),
      };
    },

    /**
     * THR-1660 — every pilgrim way in the world (seeded and consecrated), through the
     * one selector the Location and Faction sheet lines read, with each end's name.
     *
     * **Async** (`await` it) — the selector is pulled in on call, like every reader here.
     */
    getPilgrimWays: async () => {
      const state = _gameStateProvider?.();
      if (!state) return { error: 'no live game state' };
      const { selectPilgrimWays } = await import('./engine/pilgrimWays');
      return selectPilgrimWays(state.graph).map(w => ({
        ...w,
        congregationName: state.graph.getNode(w.congregationId)?.name ?? null,
        siteName: state.graph.getNode(w.siteId)?.name ?? null,
      }));
    },

    /**
     * THR-1605 — the opening: has the player met The First, and where.
     *
     * S1 fields plus the S2 doom wake (THR-1646); the spine gift gates (S4)
     * extend this object later. `meetingLocationId` is set the moment the
     * auto-trigger fires and stays set after the bond.
     *
     * **Async** (`await` it) — the engine helper is pulled in on call.
     */
    /** THR-1837 — see `debug-bridge.d.ts`. Falls back to the selector with the setting off. */
    getOpeningReveal: async () => {
      const state = _gameStateProvider?.();
      if (!state) return { error: 'no live game state' };
      if (_openingRevealProvider) return _openingRevealProvider();
      const { selectOpeningReveal } = await import('./engine/openingReveal');
      return selectOpeningReveal(state);
    },

    /** THR-1986 — see `debug-bridge.d.ts`. */
    getFirstUseCaptions: async () => {
      const { getFirstUseCaptionSnapshot } = await import('./components/shared/firstUseCaptionStore');
      const snap = getFirstUseCaptionSnapshot();
      return { visible: [...snap.visible], dismissed: [...snap.dismissed], queued: [...snap.queued] };
    },

    /** THR-1982 — see `debug-bridge.d.ts`. */
    getFirstTrade: async () => {
      const state = _gameStateProvider?.();
      if (!state) return null;
      const { getFirstId } = await import('./engine/meetingEncounter');
      const { readTrade } = await import('./engine/firstTrade');
      const firstId = getFirstId(state.graph, state.ascendantId);
      return firstId ? readTrade(state.graph.getNode(firstId)) : null;
    },

    /** THR-1988 — see `debug-bridge.d.ts`. */
    getFirstPath: async () => {
      const state = _gameStateProvider?.();
      if (!state) return null;
      const { getFirstPath } = await import('./engine/firstPath');
      return getFirstPath(state);
    },

    /** THR-2068 — see `debug-bridge.d.ts`. */
    setFirstPath: async (visionId: string) => {
      const state = _gameStateProvider?.();
      if (!state?.ascendantId) return null;
      const { firstPathFromRecord, getFirstPath } = await import('./engine/firstPath');
      if (!firstPathFromRecord({ sparkVisionId: visionId } as never)) return null;
      const thread = state.graph.getOutgoingEdges(state.ascendantId, 'thread')
        .find(e => e.properties.courtPosition === 'the_first');
      if (!thread) return null;
      const prior = (thread.properties.meetingChoiceRecord ?? {}) as Record<string, unknown>;
      state.graph.updateEdge(thread.id, { properties: { meetingChoiceRecord: { ...prior, sparkVisionId: visionId } } });
      return getFirstPath(state);
    },

    resetFirstUseCaptions: async () => {
      const { resetFirstUseCaptions } = await import('./components/shared/firstUseCaptionStore');
      resetFirstUseCaptions();
    },

    getOpeningState: async () => {
      const state = _gameStateProvider?.();
      if (!state) return { error: 'no live game state' };
      const { isFirstBonded, isMeetTheFirstAvailable } = await import('./engine/meetingEncounter');
      const { ASCENDANT_SPINE } = await import('./data/ascendant-beat-content');
      const { resolveDoomWokeAtTick, doomFloorMetAtTick } = await import('./engine/doomClock');
      const { spineGateBlockedBy } = await import('./engine/ascendantBeat');
      const openingBeatId = ASCENDANT_SPINE[0].beatId;
      const beats = state.ascendantBeats;
      return {
        firstBonded: isFirstBonded(state.graph, state.ascendantId),
        meetTheFirstAvailable: isMeetTheFirstAvailable(state.graph, state.ascendantId, state.tick),
        openingBeatResolved: state.ascendantBeats
          ? state.ascendantBeats.history.some(r => r.beatId === openingBeatId)
          : true,
        meetingAutoTriggered: state.meetTheFirstAutoTriggered === true,
        meetingLocationId: state.meetingLocationId ?? null,
        // THR-1646 (S2): the doom clock sleeps until the bond.
        doomWokeAtTick: resolveDoomWokeAtTick(state.doomClock),
        doomFloorMetAtTick: doomFloorMetAtTick(state.doomClock),
        doomCurrentTick: state.doomClock?.currentTick ?? 0,
        // THR-1774: which doom this world drew (or was pinned to).
        doomArchetype: state.doomDefinition.archetype,
        // THR-1647 (S4): the spine gifts wait for the player.
        playerActCount: state.playerActCount ?? 0,
        nextSpineBeat: beats && beats.spineCursor >= 0 && beats.spineCursor < ASCENDANT_SPINE.length
          ? ASCENDANT_SPINE[beats.spineCursor].beatId
          : null,
        spineGateBlockedBy: spineGateBlockedBy(state),
        // THR-1716: the opening beat offered at arrival; the clock has run this session.
        arrivalBeatOffered: _openingUiProvider?.().arrivalBeatOffered ?? false,
        clockEverRan: _openingUiProvider?.().clockEverRan ?? false,
      };
    },

    /**
     * THR-1030 — what the `?outcome=<band>` review pin actually produced.
     *
     * Resolves `null` when no pin is armed, or when one is armed but the pinned
     * template has not resolved yet. Read `status` before trusting the ending on
     * screen: only `band_rendered` means the authored band for the requested
     * outcome is what you are looking at. `unauthored_band` means the encounter
     * ended where you asked but nobody wrote that band, so the base ending is
     * showing; `outcome_diverged` means the action aggregated its pinned steps to
     * a different action-level outcome (a pinned `near_miss` always does, and a
     * pinned `failure` does unless the step's `failBehavior` is `fail_action`).
     *
     * **Async** (`await` it) — the bridge has no static imports, so the pin module
     * is pulled in on call. An unawaited call logs a Promise, not the verdict.
     */
    /**
     * THR-1727 — the encounter's stakes line, as built and as rendered.
     *
     * With no argument: the encounter behind the newest open encounter
     * notification (what the veil shows). With an `actionId`: that action, live
     * or archived, and its result line once resolved. `rendered` is the veil's
     * DOM text (null when the veil is not showing a stakes line), so a check can
     * compare what was built with what is on screen.
     */
    getEncounterStakes: async (actionId?: string) => {
      const state = _gameStateProvider?.();
      if (!state) return null;
      const { getUnifiedTemplateById } = await import('./data/unified-action-templates');
      const sl = await import('./engine/encounters/stakesLine');
      const rendered = typeof document !== 'undefined'
        ? document.querySelector('[data-testid="encounter-stakes-line"]')?.textContent ?? null
        : null;

      let id = actionId;
      if (!id) {
        const open = [...(state.encounterNotifications ?? [])]
          .filter(n => !n.resolved && n.actionId)
          .sort((x, y) => y.createdTick - x.createdTick)[0];
        id = open?.actionId;
      }
      if (!id) return { templateId: null, line: null, rendered, hasStakes: false, reason: 'no open encounter' };

      const action = state.unifiedActions.find(a => a.actionId === id);
      if (!action) {
        const record = state.chapterArchive?.find(r => r.actionId === id);
        if (!record) return { templateId: null, line: null, rendered, hasStakes: false, reason: `no action ${id}` };
        return {
          actionId: id,
          templateId: record.templateId,
          line: null,
          resultLine: record.stakesLine ?? null,
          rendered,
          hasStakes: Boolean(record.stakesLine),
          archived: true,
        };
      }
      const template = getUnifiedTemplateById(action.templateId);
      const built = template ? sl.stakesLineForAction(action, template, state.graph) : null;
      return {
        actionId: id,
        templateId: action.templateId,
        line: built?.text ?? null,
        leadSource: built?.leadSource ?? null,
        fallback: built ? built.fallback : 'no_stakes_initiation_used',
        stamped: Boolean(action.stakesContext),
        stakesContext: action.stakesContext ?? null,
        resultLine: template && action.resolved ? sl.rememberedStakesLine(action, template, state.graph) : null,
        armKey: template ? sl.resolveStakesArmKey(template, action.choiceHistory) ?? null : null,
        rendered,
        hasStakes: Boolean(template?.stakes),
        archived: false,
      };
    },

    // ── The threading rite (THR-1644 S1) ─────────────────────────────────
    /** Pending rite, queue, the god's thread count and its last rite. */
    getThreadingRite: async () => {
      const state = _gameStateProvider?.();
      if (!state) return null;
      const { getThreadingRiteSnapshot } = await import('./engine/threadingRiteQueue');
      return getThreadingRiteSnapshot(state);
    },
    /**
     * THR-1754 — thread a mortal through the real card path (`bind_thread_agent`,
     * the player-cast pipeline at list price) and advance the world until its rite
     * is pending, so the `ThreadingRite` surface opens. Ticks one at a time, at
     * most `maxTicks`; the card's roll can fail, which the result reports.
     */
    openThreadingRite: async (agentId: string, maxTicks = 8) => {
      const fired = _actionBridge?.fireAction(agentId, 'bind_thread_agent')
        ?? { success: false, message: 'Game not loaded' };
      if (!fired.success) return { opened: false, ticks: 0, message: fired.message, snapshot: null };
      const { getThreadingRiteSnapshot } = await import('./engine/threadingRiteQueue');
      // The cast lands through a React state update — let it commit before ticking.
      await new Promise(resolve => setTimeout(resolve, 80));
      for (let i = 1; i <= Math.max(1, Math.floor(maxTicks)); i++) {
        _tickBridge?.(1);
        await new Promise(resolve => setTimeout(resolve, 80));
        const state = _gameStateProvider?.();
        const snapshot = state ? getThreadingRiteSnapshot(state) : null;
        if (snapshot?.pending || snapshot?.queue.length) {
          return { opened: true, ticks: i, message: fired.message, snapshot };
        }
      }
      const state = _gameStateProvider?.();
      return {
        opened: false,
        ticks: maxTicks,
        message: `${fired.message} — no rite pending after ${maxTicks} ticks (the thread may have failed its roll)`,
        snapshot: state ? getThreadingRiteSnapshot(state) : null,
      };
    },

    getOutcomePinVerdict: async () => {
      const { getOutcomePinVerdict, getOutcomePin } = await import('./engine/debugOutcomePin');
      const verdict = getOutcomePinVerdict();
      if (verdict) return verdict;
      const pin = getOutcomePin();
      return pin ? { ...pin, status: 'pending' as const } : null;
    },

    // ── The power runtime (THR-1571) ─────────────────────────────────────
    /** Every mortal who knows or wields a spell, with where each edge came from. */
    getSpellHolders: () => {
      const state = _gameStateProvider?.();
      if (!state) return [];
      const g = state.graph;
      // THR-1671: a monster's innate power is a carried Power too, so its bearers list here.
      const isSpell = (id: string) => {
        const sub = g.getNode(id)?.properties.subcategory;
        return sub === 'spell' || sub === 'innate_power';
      };
      type GrantEdge = { spellId: string; source: string; grantedBy?: string; viaItemId?: string };
      const out: Array<{ actorId: string; name: string; wielded: string[]; known: string[]; source: string; tradition?: string; grants: GrantEdge[] }> = [];
      for (const actor of g.getNodesByType('actor')) {
        const wieldedEdges = g.getOutgoingEdges(actor.id, 'has_trait').filter(e => isSpell(e.target));
        const knownEdges = g.getOutgoingEdges(actor.id, 'knows_spell');
        if (wieldedEdges.length === 0 && knownEdges.length === 0) continue;
        out.push({
          actorId: actor.id,
          name: actor.name ?? actor.id,
          wielded: wieldedEdges.map(e => e.target),
          known: knownEdges.map(e => e.target),
          source: String(wieldedEdges[0]?.properties.source ?? knownEdges[0]?.properties.source ?? ''),
          // THR-1572 — the tradition recorded on a library-seeded or library-learned edge.
          ...(knownEdges.find(e => typeof e.properties.tradition === 'string')
            ? { tradition: String(knownEdges.find(e => typeof e.properties.tradition === 'string')!.properties.tradition) }
            : {}),
          // THR-1672 — where each known spell came from, per edge.
          grants: knownEdges.map(e => ({
            spellId: e.target,
            source: String(e.properties.source ?? ''),
            ...(typeof e.properties.grantedBy === 'string' ? { grantedBy: e.properties.grantedBy } : {}),
            ...(typeof e.properties.viaItemId === 'string' ? { viaItemId: e.properties.viaItemId } : {}),
          })),
        });
      }
      return out.sort((a, b) => a.actorId.localeCompare(b.actorId));
    },

    // ── The seeded spell generator (THR-1572) ───────────────────────────
    /** Every tradition library in this world, with each spell's holders. */
    getSpellLibraries: async () => {
      const state = _gameStateProvider?.();
      if (!state) return [];
      const { traditionCatalog } = await import('./engine/spellGenerator/traditionCatalog');
      const { getTraditionLibrary, spellProvenance } = await import('./engine/spellGenerator/spellLibrary');
      const { spellDefinitionNodeId } = await import('./data/spell-templates');
      const g = state.graph;
      const holders = new Map<string, number>();
      for (const actor of g.getNodesByType('actor')) {
        for (const e of g.getOutgoingEdges(actor.id, 'has_trait')) holders.set(e.target, (holders.get(e.target) ?? 0) + 1);
      }
      return traditionCatalog()
        .map(t => ({
          traditionId: t.id,
          name: t.name,
          spells: getTraditionLibrary(g, t.id).map(s => ({
            id: s.id,
            name: s.name,
            tier: s.tier,
            agency: s.agency ?? 'fate_woven',
            arena: s.arena ?? 'encounter',
            priceLayer: spellProvenance(g, s.id)?.priceLayer ?? 'free',
            coreId: spellProvenance(g, s.id)?.coreId ?? '',
            holders: holders.get(spellDefinitionNodeId(s.id)) ?? 0,
          })),
        }))
        .filter(l => l.spells.length > 0);
    },
    /** Generate one spell without minting it — the spell, its words and its validator problems. */
    previewGeneratedSpell: async (opts: { tradition: string; tier: number; slot?: number; seed?: number; agency?: string; arena?: string }) => {
      const state = _gameStateProvider?.();
      const { generateSpell } = await import('./engine/spellGenerator/generateSpell');
      const { validateGeneratedSpell } = await import('./engine/spellGenerator/validateGeneratedSpell');
      const { describeSpell } = await import('./engine/spellGenerator/describeSpell');
      const { planLibrarySlots } = await import('./engine/spellGenerator/spellLibrary');
      const traditionId = opts.tradition.startsWith('magic.') ? opts.tradition : `magic.${opts.tradition}`;
      const worldSeed = opts.seed ?? Number(state?.seed ?? 42);
      const tier = Math.max(1, Math.min(4, Math.round(opts.tier))) as 1 | 2 | 3 | 4;
      const planned = planLibrarySlots(traditionId, worldSeed).find(s => s.tier === tier && (opts.slot === undefined || s.slot === opts.slot));
      const agency = (opts.agency ?? planned?.agency ?? (tier >= 4 ? 'deliberate' : 'fate_woven')) as 'deliberate' | 'fate_woven';
      const arena = (opts.arena ?? planned?.arena ?? 'encounter') as 'encounter';
      const spell = generateSpell({ worldSeed, traditionId, tier, slot: opts.slot ?? planned?.slot ?? 0, agency, arena });
      if (!spell) return { error: `no core fits ${traditionId} tier ${tier} ${agency} ${arena}` };
      return {
        spell: spell.template,
        provenance: spell.provenance,
        words: describeSpell(spell.template, spell.provenance.catchIndexes),
        problems: validateGeneratedSpell(spell.template, spell.provenance),
      };
    },
    /**
     * Run one cast through `resolveCast` directly — the engine lever for review. The
     * band is the roll (no die is thrown); the target resolves from the spell's
     * `targeting` exactly as `use × Power` resolves it.
     */
    castSpell: async (opts: { caster: string; spell: string; band?: string; target?: string }) => {
      const state = _gameStateProvider?.();
      if (!state) return { error: 'no live game state' };
      const { resolveCast, resolveCastTarget } = await import('./engine/spellCasting');
      const { resolveSpellTemplate } = await import('./data/spell-templates');
      const { STEP_OUTCOMES } = await import('./types/unifiedAction');
      const spell = resolveSpellTemplate(state.graph, opts.spell) ?? resolveSpellTemplate(state.graph, `spell_${opts.spell}`);
      if (!spell) return { error: `no spell template: ${opts.spell}` };
      if (!state.graph.getNode(opts.caster)) return { error: `no caster: ${opts.caster}` };
      const band = (STEP_OUTCOMES as readonly string[]).includes(opts.band ?? '') ? opts.band as typeof STEP_OUTCOMES[number] : 'success';
      const target = resolveCastTarget(state.graph, opts.caster, spell, opts.target);
      return resolveCast(state, {
        casterId: opts.caster, spell, band, ...target,
        tick: state.tick, site: 'undertaking', siteRef: `debug:${opts.caster}:${state.tick}`,
      });
    },
    /**
     * THR-1670 — the step cast record(s) for one action: every recorded
     * `stepCasts` entry, plus the pure decision the current step would make
     * (`pending`, what the forecast is showing). Defaults to the newest unresolved
     * action whose actor wields a deliberate spell, else the newest with a record.
     */
    getStepCast: async (actionId?: string) => {
      const state = _gameStateProvider?.();
      if (!state) return { error: 'no live game state' };
      const actions = state.unifiedActions ?? [];
      const { wieldedDeliberateSpells } = await import('./engine/stepCast');
      const action = actionId
        ? actions.find(a => a.actionId === actionId)
        : [...actions].reverse().find(a => !a.resolved && wieldedDeliberateSpells(state, a.actorId).length > 0)
          ?? [...actions].reverse().find(a => a.stepCasts && Object.keys(a.stepCasts).length > 0);
      if (!action) return { error: actionId ? `no unified action ${actionId}` : 'no action with a step cast' };
      const { decideStepCast } = await import('./engine/unifiedActionResolution');
      const { getUnifiedTemplateById } = await import('./data/unified-action-templates');
      const template = getUnifiedTemplateById(action.templateId);
      const pending = !action.resolved && template ? decideStepCast(action, template, state) : null;
      return {
        actionId: action.actionId,
        templateId: action.templateId,
        actorId: action.actorId,
        currentStep: action.currentStep,
        resolved: action.resolved,
        stepOutcomes: [...action.stepOutcomes],
        recorded: action.stepCasts ?? {},
        pending,
      };
    },

    // ── Fight review levers (THR-1543, fight block FB7) ───────────────────
    /**
     * A fight's own state — `action.fightState` plus where the action stands. Read
     * `fightState.result`, `clockNow`/`clockSize`, `advantages` (with `spent`),
     * `forks` and `endReason` here rather than from traces, which are off unless
     * tracing is enabled.
     */
    getFightState: (actionId: string) => {
      const state = _gameStateProvider?.();
      if (!state) return { error: 'no live game state' };
      const action = (state.unifiedActions ?? []).find(a => a.actionId === actionId);
      if (!action) return { error: `no unified action ${actionId}` };
      return {
        actionId,
        templateId: action.templateId,
        fighterId: action.actorId,
        opponentId: action.fightState?.opponentId ?? action.targetId ?? null,
        currentStep: action.currentStep,
        resolved: action.resolved,
        outcome: action.outcome ?? null,
        stepOutcomes: [...action.stepOutcomes],
        fightState: action.fightState ?? null,
        // THR-1556 (duels) — the opposed side, lifted for a glance; null on an NPC-mode fight.
        fightMode: action.fightState?.fightMode ?? (action.fightState ? 'npc' : null),
        fighterClockSize: action.fightState?.fighterClockSize ?? null,
        fighterClockNow: action.fightState?.fighterClockNow ?? null,
        opponentBands: action.fightState?.opponentBands ? [...action.fightState.opponentBands] : null,
        opponentLoss: action.fightState?.opponentLoss ?? null,
        // THR-1548 — the fighter-side ending record (face, guards, kill draw, writes).
        ending: action.fightState?.ending ?? null,
        // THR-1557 — a duel's other side: the opponent's face, and the mercy fork they lived or died by.
        opponentEnding: action.fightState?.opponentEnding ?? null,
      };
    },

    /**
     * THR-1551 (fight on screen F2) — the opponent header the veil renders for this
     * action's current step: name, card sentence, clock (pips + word), a duel's
     * second clock, the step title and the watched view's one line. `{ header: null }`
     * off a fight step (the header renders only on `fightRole` steps).
     */
    getOpponentHeaderModel: async (actionId: string) => {
      const state = _gameStateProvider?.();
      if (!state) return { error: 'no live game state' };
      const action = (state.unifiedActions ?? []).find(a => a.actionId === actionId);
      if (!action) return { error: `no unified action ${actionId}` };
      const [{ getUnifiedTemplateById }, { buildOpponentHeaderModel }] = await Promise.all([
        import('./data/unified-action-templates'),
        import('./components/Game/encounter-stage/adapters/buildOpponentHeaderModel'),
      ]);
      const template = getUnifiedTemplateById(action.templateId);
      if (!template) return { error: `no template ${action.templateId}` };
      const header = buildOpponentHeaderModel(state, action, template);
      return header ?? { header: null, currentStep: action.currentStep };
    },

    /**
     * THR-1553 (fight on screen F3) — the fight chips the aftermath renders for this
     * action: built through the same adapter the veil uses (`buildUnifiedEncounterStageModel`),
     * then filtered to the chips `buildFightChanges` minted from `fightState`.
     */
    getFightChips: async (actionId: string) => {
      const state = _gameStateProvider?.();
      if (!state) return { error: 'no live game state' };
      const action = (state.unifiedActions ?? []).find(a => a.actionId === actionId);
      if (!action) return { error: `no unified action ${actionId}` };
      const [{ getUnifiedTemplateById }, { buildUnifiedEncounterStageModel }, { FIGHT_CHANGE_ID_PREFIX }] = await Promise.all([
        import('./data/unified-action-templates'),
        import('./components/Game/encounter-stage/adapters/buildUnifiedEncounterStageModel'),
        import('./components/Game/encounter-stage/adapters/buildFightChanges'),
      ]);
      const template = getUnifiedTemplateById(action.templateId);
      if (!template) return { error: `no template ${action.templateId}` };
      if (!action.fightState) return { chips: [], reason: 'no fightState on this action' };
      if (!action.aftermathSummary) return { chips: [], reason: 'no aftermath yet (the fight has not ended)' };
      const agentName = state.graph.getNode(action.actorId)?.name ?? action.actorId;
      const node = state.graph.getNode(action.actorId);
      const model = buildUnifiedEncounterStageModel({
        template,
        activeAction: action,
        notification: {
          id: `debug-${actionId}`,
          agentId: action.actorId,
          agentName,
          courtPosition: null,
          encounterId: action.templateId,
          encounterName: template.name,
          actionId,
          prose: '',
          choices: [],
          createdTick: state.tick,
          autoResolveTick: null,
          hexCol: (node?.properties?.hexCol as number | undefined) ?? 0,
          hexRow: (node?.properties?.hexRow as number | undefined) ?? 0,
        } as unknown as import('./types/encounterVisibility').EncounterNotification,
        agentName,
        threadTier: 'strong',
        graph: state.graph,
        essence: 0,
        gameState: state,
        tick: state.tick,
      });
      const chipPrefix = `consequence-${FIGHT_CHANGE_ID_PREFIX}-`;
      const chips = (model.aftermath?.consequences ?? []).filter(c => c.id.startsWith(chipPrefix));
      return { chips };
    },

    /** The opponent card a fight against this actor would read right now (lazy clock recovery included). */
    inspectOpponentCard: async (idOrName: string) => {
      const state = _gameStateProvider?.();
      if (!state) return { error: 'no live game state' };
      const node = (await resolveAgentNode(idOrName)) ?? state.graph.getNode(idOrName) ?? null;
      if (!node) return { error: `no actor matched "${idOrName}"` };
      const { readOpponentCard } = await import('./engine/fights/opponentCard');
      return { opponentId: node.id, name: node.name ?? node.id, card: readOpponentCard(state.graph, node.id, state.tick) };
    },

    /** Every lair monster with its card (THR-1544). Slain monsters are listed, flagged. */
    listMonsters: async () => {
      const state = _gameStateProvider?.();
      if (!state) return [];
      const { listMonsters } = await import('./engine/monsters/listMonsters');
      // THR-1560: the active hunt projects fill each row's `huntedBy`.
      return listMonsters(state.graph, state.strategicState?.projects ?? []);
    },

    /**
     * The lair card the sidebar renders for one lair (THR-1550, F1: the monster's
     * name; THR-1552, F4: the sentence, the clock, and the slain reading). Matches a lair node id exactly, else a lair whose name matches
     * case-insensitively (exact first, then substring; lowest id wins).
     */
    getLairMonsterCard: async (lairIdOrName: string) => {
      const state = _gameStateProvider?.();
      if (!state) return { error: 'no live game state' };
      const isLairNode = (n: { properties?: Record<string, unknown> } | undefined) => {
        const sub = n?.properties?.locationSubtype ?? n?.properties?.locationType;
        return sub === 'lair' || sub === 'cleared_lair';
      };
      let lair = state.graph.getNode(lairIdOrName);
      if (!lair || !isLairNode(lair)) {
        const needle = lairIdOrName.trim().toLowerCase();
        const lairs = [...state.graph.getNodesByType('location')]
          .filter(isLairNode)
          .sort((a, b) => a.id.localeCompare(b.id));
        lair = lairs.find(n => (n.name ?? '').toLowerCase() === needle)
          ?? lairs.find(n => (n.name ?? '').toLowerCase().includes(needle));
      }
      if (!lair) return { error: `no lair matched "${lairIdOrName}"` };
      const { buildLairMonsterCardModel } = await import('./components/Game/lair/buildLairMonsterCardModel');
      return buildLairMonsterCardModel(state.graph, lair.id, state.tick, state.ascendantId) ?? { error: `lair "${lair.id}" has no node` };
    },

    /**
     * The review lever for a fight: moves `@hero` to the target's location (a fight
     * whose sides no longer share a hex ends `separated`), then stages
     * `fight.lair.confront` on `@hero` against the named target, open, as The First.
     * `clockFilled` presets a persistent (monster) clock through `advanceFightClock`
     * (cause `debug`); a mortal's per-fight clock is cleared at fight start, so the
     * preset only holds against a card that carries `monsterState`. `outcome` pins
     * the band through `setOutcomePin` (read `getOutcomePinVerdict()`).
     * `fighterRaw` stamps the hero's raw capability in all eight reaches and
     * `fighterConditions` lands conditions on the hero — the setups for the
     * forecast checks at the regional floor and below it.
     */
    spawnFight: async (
      targetIdOrName: string,
      opts: { clockFilled?: number; outcome?: string; fighterRaw?: number; fighterConditions?: readonly string[] } = {},
    ) => {
      const state = _gameStateProvider?.();
      if (!state) return { success: false, message: 'no live game state' };
      const target = await resolveAgentNode(targetIdOrName);
      if (!target) return { success: false, message: `no actor matched "${targetIdOrName}"` };
      const hero = await resolveAgentNode('@hero');
      if (!hero) return { success: false, message: 'no @hero to fight with' };
      if (hero.id === target.id) return { success: false, message: 'a fighter cannot fight themself' };
      const graph = state.graph;
      const targetLocation = graph.getOutgoingEdges(target.id, 'located_at')[0]?.target;
      if (!targetLocation) return { success: false, message: `${target.name} has no location` };
      const heroLocation = graph.getOutgoingEdges(hero.id, 'located_at')[0]?.target;
      if (heroLocation !== targetLocation) {
        const move = (_encounterBridge?.moveAgent as ((...a: unknown[]) => { success?: boolean; message?: string }) | undefined)
          ?.(hero.id, { locationQuery: targetLocation });
        if (!move?.success) return { success: false, message: `could not move @hero: ${move?.message ?? 'no bridge'}` };
      }
      const runtime = _runtimeProvider?.();
      if (typeof opts.fighterRaw === 'number' && Number.isFinite(opts.fighterRaw)) {
        const { REACH_DOMAINS } = await import('./types/traits');
        const raw: Record<string, number> = {};
        for (const reach of REACH_DOMAINS) raw[reach] = opts.fighterRaw;
        graph.getNode(hero.id)!.properties.domainCapabilities = raw;
      }
      if (opts.fighterConditions?.length) {
        const { applyConditionToActor } = await import('./engine/encounterAftermath');
        for (const conditionId of opts.fighterConditions) {
          applyConditionToActor(state, hero.id, conditionId, { tick: state.tick, durationTicks: 100 });
        }
      }
      if (typeof opts.clockFilled === 'number' && Number.isFinite(opts.clockFilled)) {
        const [{ advanceFightClock }, { readOpponentCard }] = await Promise.all([
          import('./engine/fights/fightClock'),
          import('./engine/fights/opponentCard'),
        ]);
        const now = readOpponentCard(graph, target.id, state.tick).clockFilled;
        advanceFightClock(graph, target.id, opts.clockFilled - now, 'debug', state.tick);
      }
      if (runtime) {
        const { touchWorld } = await import('./engine/simulationRuntime');
        touchWorld(runtime);
      }
      const { FIGHT_LAIR_CONFRONT_ID } = await import('./data/encounters/fight-lair-confront');
      if (opts.outcome) {
        const pin = await import('./engine/debugOutcomePin');
        if (!pin.isReviewableOutcomeBand(opts.outcome)) {
          return { success: false, message: `${opts.outcome} is not a reviewable band` };
        }
        pin.setOutcomePin(FIGHT_LAIR_CONFRONT_ID, opts.outcome);
      }
      type SpawnResult = import('./engine/debugEncounterTools').DebugSpawnEncounterResult;
      const spawn = _encounterBridge?.spawnEncounter as ((...a: unknown[]) => SpawnResult) | undefined;
      if (!spawn) return { success: false, message: 'Encounter bridge not registered' };
      const result = spawn(hero.id, FIGHT_LAIR_CONFRONT_ID, {
        open: true,
        courtPosition: 'the_first',
        targetId: target.id,
      });
      return { ...result, fighterId: hero.id, opponentId: target.id };
    },

    /**
     * THR-1556 (duels plan doc § Debug inspection) — stage a duel: moves `b` to
     * `a`'s location (a duel whose sides no longer share a hex ends `separated`),
     * then stages `fight.duel.grudge` with `a` as the actor and `b` as the
     * opponent, open. Both sides roll. `courtPosition` threads `a` first (e.g.
     * `the_first`) so the veil opens on the duel.
     */
    spawnDuel: async (
      aIdOrName: string,
      bIdOrName: string,
      opts: { courtPosition?: string } = {},
    ) => {
      const state = _gameStateProvider?.();
      if (!state) return { success: false, message: 'no live game state' };
      const a = await resolveAgentNode(aIdOrName);
      const b = await resolveAgentNode(bIdOrName);
      if (!a || !b) return { success: false, message: `no actor matched "${!a ? aIdOrName : bIdOrName}"` };
      if (a.id === b.id) return { success: false, message: 'a duellist cannot duel themself' };
      const graph = state.graph;
      const aLocation = graph.getOutgoingEdges(a.id, 'located_at')[0]?.target;
      if (!aLocation) return { success: false, message: `${a.name} has no location` };
      const bLocation = graph.getOutgoingEdges(b.id, 'located_at')[0]?.target;
      if (bLocation !== aLocation) {
        const move = (_encounterBridge?.moveAgent as ((...x: unknown[]) => { success?: boolean; message?: string }) | undefined)
          ?.(b.id, { locationQuery: aLocation });
        if (!move?.success) return { success: false, message: `could not move ${b.name}: ${move?.message ?? 'no bridge'}` };
      }
      const runtime = _runtimeProvider?.();
      if (runtime) {
        const { touchWorld } = await import('./engine/simulationRuntime');
        touchWorld(runtime);
      }
      const { FIGHT_DUEL_GRUDGE_ID } = await import('./data/encounters/fight-duel-grudge');
      type SpawnResult = import('./engine/debugEncounterTools').DebugSpawnEncounterResult;
      const spawn = _encounterBridge?.spawnEncounter as ((...x: unknown[]) => SpawnResult) | undefined;
      if (!spawn) return { success: false, message: 'Encounter bridge not registered' };
      const result = spawn(a.id, FIGHT_DUEL_GRUDGE_ID, {
        open: true,
        ...(opts.courtPosition ? { courtPosition: opts.courtPosition } : {}),
        targetId: b.id,
      });
      return { ...result, fighterId: a.id, opponentId: b.id };
    },

    /**
     * THR-1543 (fight block §3b) — the odds shown against the odds rolled, for an
     * action's current step: the attended forecast (the stage's own phase model and
     * `forecastWithNudges`) beside the resolver's probability for the same step
     * (`previewStepProbability`, the roll's own derivation, run dry). `equal`
     * compares the d100 thresholds, the number a roll is actually judged against.
     * `selectedNudgeIds` selects cards in both. Read-only: nothing is spent.
     */
    getFightForecastCheck: async (actionId: string, selectedNudgeIds: readonly string[] = []) => {
      const state = _gameStateProvider?.();
      if (!state) return { error: 'no live game state' };
      const action = (state.unifiedActions ?? []).find(a => a.actionId === actionId);
      if (!action) return { error: `no unified action ${actionId}` };
      const [
        { getUnifiedTemplateById },
        { getAnyEncounterById },
        { resolveStepDefinition },
        { buildNudgePhaseModel },
        { forecastWithNudges },
        { previewStepProbability },
      ] = await Promise.all([
        import('./data/unified-action-templates'),
        import('./data/encounter-content'),
        import('./engine/unifiedActionLifecycle'),
        import('./components/Game/encounter-stage/adapters/buildNudgePhaseModel'),
        import('./components/Game/encounter-stage/useNudgeHand'),
        import('./engine/unifiedActionResolution'),
      ]);
      const template = getUnifiedTemplateById(action.templateId) ?? getAnyEncounterById(action.templateId);
      if (!template) return { error: `no template ${action.templateId}` };
      const step = resolveStepDefinition(template, action.currentStep, action.choiceHistory, action.climaxFit);
      const phase = buildNudgePhaseModel({
        template, activeAction: action, step, graph: state.graph, gameState: state, allowEmptyHand: true,
      });
      if (!phase) return { error: 'no forecast phase for this step' };
      const forecast = forecastWithNudges(phase, selectedNudgeIds);
      const resolverProbability = previewStepProbability(action, template, state, selectedNudgeIds);
      const forecastThreshold = Math.floor(forecast.probability * 100);
      const resolverThreshold = resolverProbability === undefined ? null : Math.floor(resolverProbability * 100);
      return {
        actionId,
        stepIndex: action.currentStep,
        fightRole: step.fightRole ?? null,
        reach: phase.testPanel.reach,
        difficulty: phase.testPanel.difficultyValue,
        forecastScale: phase.forecastScale ?? null,
        forecastWord: forecast.word,
        forecastProbability: forecast.probability,
        forecastThreshold,
        resolverProbability: resolverProbability ?? null,
        resolverThreshold,
        equal: resolverThreshold !== null && resolverThreshold === forecastThreshold,
        selectedNudgeIds: [...selectedNudgeIds],
        cards: phase.cards.map(c => ({ id: c.id, name: c.name, forecastDelta: c.forecastDelta })),
        factors: phase.testPanel.factors.map(f => ({ text: f.text, polarity: f.polarity, delta: f.delta ?? null })),
      };
    },

    // ── Undertaking review levers (THR-1300 slice 2) ──────────────────────
    // The start lever mutates state, so it is delegated to the encounter bridge
    // GameView registers (the `spawnEncounter` shape); the pin and the force flag
    // are module state and are reached directly.
    startUndertaking: (agentRef: string, templateId: string, options?: { target?: string; band?: string }) => {
      type ReviewStartSummary = {
        readonly ok: boolean;
        readonly reason?: 'unknown_template' | 'unknown_actor' | 'no_target' | 'refused';
        readonly refusals?: readonly string[];
        readonly projectId?: string;
        readonly bypassedGates?: readonly string[];
        readonly belowSpotlight?: boolean;
        readonly targetOwned?: boolean;
        readonly message: string;
      };
      const start = _encounterBridge?.startUndertaking as ((...a: unknown[]) => ReviewStartSummary) | undefined;
      return start?.(agentRef, templateId, options)
        ?? { ok: false, reason: 'unknown_actor' as const, message: 'Encounter bridge not registered' };
    },
    pinUndertakingBand: async (templateId: string | null, band?: string) => {
      const levers = await import('./engine/undertakingReviewLevers');
      if (templateId === null || band === undefined) { levers.clearUndertakingBandPin(); return false; }
      return levers.setUndertakingBandPin(templateId, band);
    },
    getUndertakingPinVerdict: async () => {
      const levers = await import('./engine/undertakingReviewLevers');
      return levers.getUndertakingPinVerdict();
    },
    forceMoments: async (on: boolean) => {
      const levers = await import('./engine/undertakingReviewLevers');
      levers.setForceMoments(on);
    },

    /**
     * THR-1212 — every `WorldRef` that resolved to nothing, newest last.
     *
     * A reference that fails to resolve is *supposed* to fall soft: the surface draws
     * plain text and no affordance rather than a dead link (NFP #4, Law 21). That is
     * correct behaviour and therefore invisible — which is exactly how THR-1165's two
     * hollow `$cast:` sentinels survived, type-checking cleanly while naming a caravan
     * that was never in the world. This is where that silence becomes readable.
     *
     * Each entry is `{ refKind, id, surface, tick }`. `surface` is `'unknown'` and
     * `tick` is `-1` when the caller resolved without supplying them — a thin record
     * rather than no record, since knowing a drop happened beats losing it.
     *
     * A ring buffer capped at `WORLDREF_DROP_LOG_MAX` (200): drops are cheap and can
     * fire per rendered chip, so this is a debugging window, not an audit trail. When
     * the cap is reached the **oldest** entries are evicted, so a long session shows
     * the most recent 200 rather than the first 200.
     *
     * **Async** (`await` it) — the bridge has no static imports, so the resolver module
     * is pulled in on call. An unawaited call reads as a Promise, not an array, and
     * `.filter` on it throws.
     */
    getWorldRefDrops: async () => {
      const { getWorldRefDrops } = await import('./engine/worldRefResolver');
      return getWorldRefDrops();
    },

    /**
     * THR-1212 — empty the `WorldRef` drop log, to start a clean observation window.
     *
     * Use before a `tick(n)` batch or an encounter you want to measure in isolation;
     * without it the buffer still holds whatever the session did on the way here.
     *
     * **Async** (`await` it) — see {@link getWorldRefDrops}.
     */
    clearWorldRefDrops: async () => {
      const { clearWorldRefDrops } = await import('./engine/worldRefResolver');
      clearWorldRefDrops();
    },

    /**
     * THR-773 — every mortal currently in the **broken state**, with how long
     * they have been there. The pacing falsifier's measurement hook: the plan's
     * kill criterion is ">5% of living mortals simultaneously broken, or median
     * ticks-broken outside 84–168".
     *
     * `gateEnabled` reports `BROKEN_GATE_ENABLED` alongside the list, because
     * the state accrues (and this list populates) whether or not the gate's
     * consequences are live — reading a populated list as "the gate is on" would
     * be wrong.
     */
    getBrokenAgents: async () => {
      const state = _gameStateProvider?.();
      if (!state) return { error: 'no live game state' };
      const { listBrokenAgents } = await import('./engine/brokenState');
      const { BROKEN_GATE_ENABLED } = await import('./data/nudge-constants');
      const agents = listBrokenAgents(state.graph, state.tick);
      const livingActors = state.graph.getNodesByType('actor')
        .filter(a => !a.properties.dead && !a.properties.dissolved).length;
      return {
        tick: state.tick,
        gateEnabled: BROKEN_GATE_ENABLED,
        brokenCount: agents.length,
        livingActorCount: livingActors,
        brokenShare: livingActors > 0 ? agents.length / livingActors : 0,
        agents,
      };
    },

    /**
     * THR-775 — flip the nudge stage's designer view. Writes the same store the
     * DebugPanel's Nudges tab writes, so an open stage re-renders immediately.
     * Returns the state in force after the write.
     */
    setNudgeDesignerView: async (enabled: boolean) => {
      const store = await import('./components/Game/encounter-stage/designerView');
      store.setNudgeDesignerView(!!enabled);
      return store.isNudgeDesignerViewEnabled();
    },

    /** THR-775 — read the designer-view state without changing it. */
    isNudgeDesignerView: async () => {
      const store = await import('./components/Game/encounter-stage/designerView');
      return store.isNudgeDesignerViewEnabled();
    },

    /**
     * THR-822 — where an agent originated, and how long it has held its current
     * position. This is the inspection surface for the residence primitive: the
     * settledness abandonment triggers are otherwise invisible until they fire.
     *
     * Accepts an agent id, id prefix, or partial name (case-insensitive), matching
     * `getAgentAttachments`. Returns `null` if no agent matches.
     *
     * `dwellTicks` here is the *unwindowed* dwell — total ticks at the current
     * position. An ambition's trigger measures from `max(arrivedTick, assignedTick)`
     * instead, so a live trigger will read shorter than this; that difference is the
     * point, not a discrepancy (see `agentResidence.ts` § "The window rule").
     */
    getAgentResidence: async (agentIdOrName: string) => {
      const graph = _graphProvider?.();
      const state = _gameStateProvider?.();
      if (!graph) return null;

      const match = await resolveAgentNode(agentIdOrName);
      if (!match) return null;

      const { readResidence, dwellTicks, isAwayFromOrigin, currentPositionId } =
        await import('./engine/agentResidence');
      const residence = readResidence(graph, match.id);
      const tick = state?.tick;

      const nameOf = (id?: string) => (id ? graph.getNode(id)?.name ?? id : null);

      return {
        agentId: match.id,
        agentName: match.name ?? match.id,
        originLocationId: residence.originLocationId ?? null,
        originLocationName: nameOf(residence.originLocationId),
        /** Position as last *observed*; may lag the live edge by up to one interval. */
        positionId: residence.positionId ?? null,
        positionName: nameOf(residence.positionId),
        /** Position on the live `located_at` edge, for comparison against the above. */
        livePositionId: currentPositionId(graph, match.id) ?? null,
        arrivedTick: residence.arrivedTick ?? null,
        dwellTicks: tick === undefined ? null : dwellTicks(residence, tick) ?? null,
        awayFromOrigin: isAwayFromOrigin(residence),
      };
    },

    // THR-1479: appointment readout — the placed, timed seeds a mortal holds, with
    // the slack and regime the decision phase is acting on this tick.
    getAppointments: async (agentIdOrName?: string) => {
      const graph = _graphProvider?.();
      const state = _gameStateProvider?.();
      if (!graph || !state) return [];
      let agentId: string | undefined;
      if (agentIdOrName) {
        const match = await resolveAgentNode(agentIdOrName);
        if (!match) return [];
        agentId = match.id;
      }
      const { describeAppointments } = await import('./engine/appointments');
      const { resolveAxiologicalProfile } = await import('./engine/encounterScoring');
      return describeAppointments(
        { pendingEncounterSeeds: state.pendingEncounterSeeds, graph, tick: state.tick },
        (id) => resolveAxiologicalProfile(graph, id, state.tick, state.worldSoul?.fundament),
        agentId,
      ).map(r => ({
        ...r,
        // `-Infinity` does not survive JSON; the console wants a word.
        slack: r.slack !== null && !Number.isFinite(r.slack) ? null : r.slack,
        travelTicks: r.travelTicks !== null && !Number.isFinite(r.travelTicks) ? null : r.travelTicks,
      }));
    },

    // THR-790: the traits a place carries — minted by `phaseLocationTraits` from the
    // world's own scalars, or planted by an aftermath — with the five sustain counters
    // and the place's bloodshed (THR-1528).
    getLocationTraits: async (locationIdOrName?: string) => {
      const graph = _graphProvider?.();
      if (!graph) return [];
      const { describeLocationTraits } = await import('./engine/phaseLocationTraits');
      return describeLocationTraits(graph, locationIdOrName, _gameStateProvider?.()?.tick ?? 0);
    },

    // THR-1923: one settlement's economy — people, cap, meters, balances, worked hexes,
    // buildings (idle days and why), seat and pulls, surplus routes, land shocks, and the
    // size and livelihood lines the place page reads from the same numbers.
    getSettlementEconomy: async (locationIdOrName: string) => {
      const graph = _graphProvider?.();
      if (!graph) return null;
      const { describeSettlementEconomy } = await import('./engine/settlementEconomy/describe');
      return describeSettlementEconomy(graph, locationIdOrName, _gameStateProvider?.()?.tick ?? 0);
    },

    // THR-1923: the four diversity measures (THR-1866) over this session — day 1, 50 and
    // 100 from the phase's snapshots, and now. A measure missing its snapshots reads PENDING.
    getSettlementDiversity: async () => {
      const graph = _graphProvider?.();
      if (!graph) return null;
      const { measureDiversity, judgeDiversity } = await import('./engine/settlementEconomy/measures');
      const { TICKS_PER_DAY } = await import('./data/attention-constants');
      const day = Math.floor((_gameStateProvider?.()?.tick ?? 0) / TICKS_PER_DAY);
      const history = _runtimeProvider?.()?.settlementDiversityHistory ?? [];
      const at = (d: number) => history.find(h => h.day === d) ?? history.find(h => h.day > d);
      const now = measureDiversity(graph, day);
      const snapshots = { day1: at(1), day50: at(50), day100: at(100), now };
      return { ...judgeDiversity(snapshots), ...snapshots, historyDays: history.map(h => h.day) };
    },

    // THR-1934: a settlement's unrest pressure — the number, its target, the six inputs,
    // the hunger counter, the band and where its last leaver was sent.
    getUnrest: async (locationIdOrName: string) => {
      const graph = _graphProvider?.();
      if (!graph) return null;
      const { describeUnrest } = await import('./engine/unrestPressure/describe');
      return describeUnrest(graph, locationIdOrName);
    },

    // THR-1957: how a town sees its holder and the lords near it — each lord's
    // protection, standing, fed and solvent parts and the summed view.
    getTownView: async (locationIdOrName: string) => {
      const graph = _graphProvider?.();
      if (!graph) return null;
      const { describeTownView } = await import('./engine/unrestPressure/describe');
      return describeTownView(graph, _gameStateProvider?.()?.tick ?? 0, locationIdOrName);
    },

    // THR-1935: prayers — every prayer opened this run, with its status and window.
    getPrayers: async () => {
      const graph = _graphProvider?.();
      if (!graph) return [];
      const { listPrayers } = await import('./engine/prayers');
      return listPrayers(graph);
    },

    // THR-1935: the god's faithful towns — faith (sanctity), wavering, the sphere it feeds.
    getFaithful: async () => {
      const graph = _graphProvider?.();
      const state = _gameStateProvider?.();
      if (!graph || !state) return [];
      const { listFaithful } = await import('./engine/prayers');
      return listFaithful(graph, state.ascendantId);
    },

    // THR-1935: review lever — open a prayer at a town for the player's god, skipping the
    // hunger gate (like ?spawn=). Accepts an id or a partial name. False when the town
    // already has an active prayer or nothing matches.
    forcePrayer: async (townIdOrName: string) => {
      const graph = _graphProvider?.();
      const state = _gameStateProvider?.();
      if (!graph || !state) return false;
      const [{ openPrayer }, { getLocationNodes }, { touchWorld }] = await Promise.all([
        import('./engine/prayers'),
        import('./engine/sublocationShape'),
        import('./engine/simulationRuntime'),
      ]);
      const q = townIdOrName.toLowerCase();
      const town = graph.getNode(townIdOrName)
        ?? getLocationNodes(graph).find(n => n.id.toLowerCase() === q || n.name.toLowerCase().includes(q));
      if (!town) return false;
      const id = openPrayer({ graph, ascendantId: state.ascendantId, tick: state.tick }, town.id, [], true);
      const runtime = _runtimeProvider?.();
      if (id && runtime) touchWorld(runtime);
      return !!id;
    },

    // THR-1528: the records battles leave on the ground they were fought over.
    getBattleRecords: async (locationIdOrName?: string) => {
      const graph = _graphProvider?.();
      if (!graph) return [];
      const { describeBattleRecords } = await import('./engine/battleRecord');
      return describeBattleRecords(graph, locationIdOrName);
    },

    // THR-1521: the traits a thing carries — Storied / Cursed on artifacts.
    getArtifactTraits: async (artifactIdOrName?: string) => {
      const graph = _graphProvider?.();
      if (!graph) return [];
      const { describeArtifactTraits } = await import('./engine/artifactTraits');
      return describeArtifactTraits(graph, artifactIdOrName);
    },

    // THR-1521: stamp an artifact trait for a review — the dev lever that lets the sheet's
    // Traits slot be photographed without waiting for a masterwork to be made in-run.
    stampArtifactTrait: async (target: string, traitRef: string = 'storied') => {
      const graph = _graphProvider?.();
      const state = _gameStateProvider?.();
      if (!graph) return { ok: false as const, reason: 'no_game' as const };
      const { assignArtifactTrait, isArtifactTraitBearer } = await import('./engine/artifactTraits');
      const { ARTIFACT_TRAIT_ID_PREFIX } = await import('./data/artifact-trait-content');
      const traitId = traitRef.startsWith(ARTIFACT_TRAIT_ID_PREFIX)
        ? traitRef
        : `${ARTIFACT_TRAIT_ID_PREFIX}${traitRef.replace(/^#/, '')}`;

      // An artifact by id or exact name first; else an agent query (`@hero` included)
      // and the first thing they carry that can bear a trait.
      let artifactId: string | null = null;
      const direct = graph.getNode(target);
      if (direct && isArtifactTraitBearer(direct)) artifactId = direct.id;
      if (!artifactId) {
        const lowered = target.toLowerCase();
        const byName = [...graph.getNodesByType('artifact'), ...graph.getNodesByType('artifact_legendary')]
          .find(n => isArtifactTraitBearer(n) && (n.name ?? '').toLowerCase() === lowered);
        if (byName) artifactId = byName.id;
      }
      if (!artifactId) {
        const agent = await resolveAgentNode(target);
        if (agent) {
          const carried = [
            ...graph.getOutgoingEdges(agent.id, 'possesses'),
            ...graph.getOutgoingEdges(agent.id, 'bonded_to'),
          ].map(e => graph.getNode(e.target)).find(n => isArtifactTraitBearer(n));
          if (carried) artifactId = carried.id;
        }
      }
      if (!artifactId) return { ok: false as const, reason: 'no_artifact_resolved' as const };

      const result = assignArtifactTrait(graph, artifactId, traitId, {
        tick: state?.tick ?? 0,
        source: 'debug_stamp',
      });
      const runtime = _runtimeProvider?.();
      if (runtime) {
        const { touchWorld } = await import('./engine/simulationRuntime');
        touchWorld(runtime);
      }
      return { ...result, artifactId, traitId, artifactName: graph.getNode(artifactId)?.name ?? artifactId };
    },

    // THR-1570: every generated item in the world — core, signature, band, maker.
    getGeneratedItems: async () => {
      const graph = _graphProvider?.();
      if (!graph) return [];
      const { getGeneratedItemNodes } = await import('./engine/itemGenerator/worldContext');
      return getGeneratedItemNodes(graph).map(n => {
        const g = (n.properties.generated ?? {}) as import('./engine/itemGenerator/types').GeneratedItemProvenance;
        return {
          id: n.id, name: n.name, coreId: g.coreId, signatureId: g.signatureId, band: g.band, origin: g.origin,
          makerId: g.makerId ?? null, tick: (n.properties.createdTick as number | undefined) ?? null, rerolls: g.rerolls ?? 0,
        };
      });
    },

    // THR-1626: force the reward draw's generated-item share roll to pass, so a browser
    // check sees a found thing without waiting on a coin. The floor and fit check still apply.
    forceGeneratedRewards: async (on: boolean) => {
      const { setForceGeneratedRewards } = await import('./engine/debugGeneratedRewardPin');
      return setForceGeneratedRewards(on);
    },

    // THR-1570: preview a generated item without minting it — the review world by default.
    previewGeneratedItem: async (opts: { seed?: number; band?: 2 | 3 | 4; origin?: 'masterwork' | 'found'; index?: number } = {}) => {
      const { generateReviewBatch } = await import('./engine/itemGenerator/reviewBatch');
      const index = opts.index ?? 0;
      const batch = generateReviewBatch({ seed: opts.seed ?? 42, count: index + 1, band: opts.band, origin: opts.origin });
      const r = batch[index];
      return { item: r.item, does: r.does, catches: r.catches, problems: r.problems, seedKey: r.seedKey, rerolls: r.rerolls };
    },

    // THR-1570: mint a generated item onto a mortal — the browser-verify lever, because a
    // masterwork is a ~1-in-40-ticks event. A masterwork is made by its holder in the live
    // world; a found thing is dressed by the live world's past (THR-1637) — the review
    // world only when this world has no past yet.
    mintGeneratedItem: async (opts: { holder?: string; band?: 2 | 3 | 4; origin?: 'masterwork' | 'found'; seed?: number } = {}) => {
      const graph = _graphProvider?.();
      const state = _gameStateProvider?.();
      if (!graph) return { ok: false as const, reason: 'no_game' };
      const agent = await resolveAgentNode(opts.holder ?? '@hero');
      if (!agent) return { ok: false as const, reason: 'holder_not_found' };
      const origin = opts.origin ?? 'masterwork';
      const tick = state?.tick ?? 0;
      const { buildItemWorldContext, hasItemWorldPast, itemGenHistoryFromGraph } = await import('./engine/itemGenerator/worldContext');
      const { reviewWorldContext } = await import('./engine/itemGenerator/reviewWorld');
      const { generateValidItem, mintGeneratedItem } = await import('./engine/itemGenerator/mintGeneratedItem');
      const past = origin === 'found' ? buildItemWorldContext(graph, {}) : null;
      const world = origin === 'masterwork' ? buildItemWorldContext(graph, { makerId: agent.id })
        : past && hasItemWorldPast(past) ? past : reviewWorldContext(null);
      const history = itemGenHistoryFromGraph(graph);
      const n = graph.getNodesByType('artifact').filter(x => x.id.startsWith('gen_debug_')).length;
      const seedKey = `gen_item:${opts.seed ?? state?.seed ?? 0}:${origin}:debug:${agent.id}:${tick}:${n}`;
      const result = generateValidItem({ seedKey, band: opts.band ?? 3, origin, world, history });
      if (!result.ok) return { ok: false as const, reason: result.reason, problems: result.lastProblems };
      const id = mintGeneratedItem(graph, result.item, {
        id: `gen_debug_${agent.id}_${tick}_${n}`, tick, holderId: agent.id,
        makerId: origin === 'masterwork' ? agent.id : null, rerolls: result.rerolls, source: 'debug_mint',
        edgeTags: origin === 'masterwork' ? ['masterwork'] : [],
      });
      if (!id) return { ok: false as const, reason: 'mint_failed' };
      const runtime = _runtimeProvider?.();
      if (runtime) {
        const { touchWorld } = await import('./engine/simulationRuntime');
        touchWorld(runtime);
      }
      return { ok: true as const, id, name: result.item.name, coreId: result.item.coreId, signatureId: result.item.signatureId, band: result.item.band, holderId: agent.id };
    },

    // THR-1672: the god teaches a mortal a spell — the divine path with the gates bypassed
    // (the `applySpellStamp` pattern). Picks as the card would, unless `spellId` names one.
    teachSpell: async (agentQuery = '@hero', spellId?: string) => {
      const state = _gameStateProvider?.();
      if (!state) return { ok: false as const, reason: 'no_game' };
      const agent = await resolveAgentNode(agentQuery);
      if (!agent) return { ok: false as const, reason: 'agent_not_found' };
      const { applyTeachSpell } = await import('./engine/ascendantExpression');
      const taught = applyTeachSpell(state, state.ascendantId, agent.id, state.tick, {
        bypassGates: true,
        ...(spellId ? { spellId: spellId.startsWith('spell_') ? spellId : `spell_${spellId}` } : {}),
      });
      const runtime = _runtimeProvider?.();
      if (runtime) {
        const { touchStructure } = await import('./engine/simulationRuntime');
        touchStructure(runtime);
      }
      return taught.success
        ? { ok: true as const, agentId: agent.id, spellId: taught.spellId, spellName: taught.spellName, dark: !!taught.dark, wielded: !!taught.wielded }
        : { ok: false as const, reason: taught.failSoft ?? 'refused' };
    },

    // THR-1672: hand a mortal a reward book through `instantiateReward`, so the teaching
    // hook runs for real (`reward_tomes_scrolls_veilscript_fragment` teaches).
    giveTome: async (agentQuery = '@hero', templateId = 'reward_tomes_scrolls_veilscript_fragment') => {
      const state = _gameStateProvider?.();
      if (!state) return { ok: false as const, reason: 'no_game' };
      const agent = await resolveAgentNode(agentQuery);
      if (!agent) return { ok: false as const, reason: 'agent_not_found' };
      const { instantiateReward } = await import('./engine/rewardPool');
      const result = instantiateReward(state.graph, templateId, agent.id, state.tick);
      if (!result) return { ok: false as const, reason: 'template_or_agent_missing' };
      const runtime = _runtimeProvider?.();
      if (runtime) {
        const { touchStructure } = await import('./engine/simulationRuntime');
        touchStructure(runtime);
      }
      return { ok: true as const, agentId: agent.id, itemId: result.instanceId, itemName: result.displayName, ...(result.taughtSpellName ? { taughtSpellName: result.taughtSpellName } : {}) };
    },

    // THR-1142: travel-intent readout — where an encounter ending sent this agent.
    getRelocationIntent: async (agentIdOrName: string) => {
      const graph = _graphProvider?.();
      const state = _gameStateProvider?.();
      if (!graph) return null;

      const match = await resolveAgentNode(agentIdOrName);
      if (!match) return null;

      const { readStoredRelocationIntent, resolveAgentHex } = await import('./engine/relocationIntent');
      const intent = readStoredRelocationIntent(match);
      if (!intent) return null;

      const { hexDistance } = await import('./lib/hexMath');
      const tick = state?.tick;
      const here = resolveAgentHex(graph, match.id);

      return {
        agentId: match.id,
        agentName: match.name ?? match.id,
        destinationNodeId: intent.destinationNodeId ?? null,
        destinationName: intent.destinationNodeId
          ? graph.getNode(intent.destinationNodeId)?.name ?? intent.destinationNodeId
          : null,
        destinationHex: { col: intent.destinationHex.col, row: intent.destinationHex.row },
        /** Live hex distance still to cover — 0 means the arrival sweep fires next decision phase. */
        hexesRemaining: here ? hexDistance(here, intent.destinationHex) : null,
        setAtTick: intent.setAtTick,
        expiresAtTick: intent.expiresAtTick,
        /** Negative once lapsed; the intent is cleared on the owning agent's next decision tick. */
        ticksRemaining: tick === undefined ? null : intent.expiresAtTick - tick,
        source: intent.source,
        templateId: intent.templateId ?? null,
        stampResidenceOnArrival: intent.stampResidenceOnArrival ?? false,
      };
    },

    // THR-2285: every event-born want, with whether its holder carries it as a mood.
    getEventBornWants: async (agentIdOrName?: string) => {
      const graph = _graphProvider?.();
      if (!graph) return [];
      const { isAutonomousDecisionActor } = await import('./engine/decisionTier');
      let scope: string[] | null = null;
      if (agentIdOrName !== undefined) {
        const match = await resolveAgentNode(agentIdOrName);
        scope = match ? [match.id] : [];
      }
      const ids = scope ?? graph.getNodesByType('actor').map(n => n.id);
      const out: Awaited<ReturnType<import('./debug-bridge.d').DebugBridge['getEventBornWants']>> = [];
      for (const agentId of ids) {
        const holder = graph.getNode(agentId);
        if (!holder) continue;
        for (const edge of graph.getOutgoingEdges(agentId, 'pursues')) {
          const p = edge.properties;
          if (typeof p.mintedByEventId !== 'string') continue;
          const templateId = graph.getNode(edge.target)?.properties.templateId;
          out.push({
            agentId,
            agentName: holder.name ?? agentId,
            templateId: typeof templateId === 'string' ? templateId : edge.target,
            status: typeof p.status === 'string' ? p.status : null,
            mood: p.mood === true,
            holderDecides: isAutonomousDecisionActor(holder),
            heat: typeof p.heat === 'number' ? p.heat : null,
            kindledTick: typeof p.kindledTick === 'number' ? p.kindledTick : null,
            endedBy: typeof p.endedBy === 'string' ? p.endedBy : null,
          });
        }
      }
      return out;
    },
    // THR-1298: the reactive loop's readout — who is carrying a vendetta, against whom,
    // and what the cooled ones left behind.
    getGrievances: async (agentIdOrName?: string) => {
      const graph = _graphProvider?.();
      if (!graph) return { grievances: [], grudges: [] };

      const [{ getGrievanceHeatWord, getGrudgeCauseClause }, { readWantAim, readAimJourney, wantAimPosture }] = await Promise.all([
        import('./data/grievance-prose'),
        import('./engine/wantAim'),
      ]);

      // A selector that matches nobody returns empty rather than falling through to the
      // whole world — silently widening a filtered query into a world sweep is how a
      // typo reads as "no grievances exist anywhere" (impediment #405's shape).
      let scope: string[] | null = null;
      if (agentIdOrName !== undefined) {
        const match = await resolveAgentNode(agentIdOrName);
        scope = match ? [match.id] : [];
      }

      const nameOf = (id: string) => graph.getNode(id)?.name ?? id;
      const actors = scope ?? graph.getNodesByType('actor').map(n => n.id);

      // Shape borrowed from the declaration rather than restated: the two drifting apart
      // is exactly the failure a hand-written literal here would hide.
      type Grievances = Awaited<ReturnType<import('./debug-bridge.d').DebugBridge['getGrievances']>>;
      const grievances: Grievances['grievances'] = [];
      const grudges: Grievances['grudges'] = [];

      for (const agentId of actors) {
        for (const edge of graph.getOutgoingEdges(agentId, 'pursues')) {
          const p = edge.properties;
          if (p.grievance !== true) continue;
          const culpritId = typeof p.culpritAgentId === 'string' ? p.culpritAgentId : null;
          grievances.push({
            agentId,
            agentName: nameOf(agentId),
            ambitionId: edge.target,
            status: typeof p.status === 'string' ? p.status : null,
            culpritAgentId: culpritId,
            culpritName: culpritId ? nameOf(culpritId) : null,
            /** Raw heat — the engine number, which the UI never shows. */
            heat: typeof p.heat === 'number' ? p.heat : null,
            /** The same value as the player reads it. */
            heatWord: getGrievanceHeatWord(p.heat as number | undefined),
            harmMagnitude: typeof p.harmMagnitude === 'number' ? p.harmMagnitude : null,
            chainDepth: typeof p.chainDepth === 'number' ? p.chainDepth : null,
            mintedByEventId: typeof p.mintedByEventId === 'string' ? p.mintedByEventId : null,
            mintedByLabel: typeof p.mintedByLabel === 'string' ? p.mintedByLabel : null,
            endedBy: typeof p.endedBy === 'string' ? p.endedBy : null,
            endedByEventId: typeof p.endedByEventId === 'string' ? p.endedByEventId : null,
            aim: (() => {
              // THR-2291 — the holder's one live aim, when it is this edge's.
              const aim = readWantAim(graph, agentId);
              if (!aim || aim.edgeId !== edge.id) return null;
              const memo = readAimJourney(graph.getNode(agentId));
              return {
                personId: aim.person?.id ?? null,
                personName: aim.person?.name ?? null,
                sense: aim.sense,
                grip: aim.grip,
                posture: wantAimPosture(graph, aim),
                journey: memo && memo.edgeId === edge.id ? { ...memo } : null,
              };
            })(),
            mood: p.mood === true,
          });
        }

        // Outgoing only. `writeGrudge` writes both directions, so reading both would
        // report every pair twice; a one-sided edge from another writer still appears
        // on whichever side holds it.
        for (const edge of graph.getOutgoingEdges(agentId, 'hostile_to')) {
          if (graph.getNode(edge.target)?.type !== 'actor') continue;
          const provenance = ['cause', 'reason', 'basis']
            .map(k => edge.properties[k])
            .find((v): v is string => typeof v === 'string');
          grudges.push({
            agentId,
            agentName: nameOf(agentId),
            targetId: edge.target,
            targetName: nameOf(edge.target),
            provenance: provenance ?? null,
            causeClause: getGrudgeCauseClause(provenance),
            since: typeof edge.properties.since === 'number' ? edge.properties.since : null,
            sourceEventId: typeof edge.properties.sourceEventId === 'string'
              ? edge.properties.sourceEventId
              : null,
          });
        }
      }

      return { grievances, grudges };
    },

    // THR-66: rival scheme inspection — reads the denormalized RivalState.schemes summaries.
    getRivalSchemes: () => {
      const state = _gameStateProvider?.();
      if (!state) return [];
      const out: Array<{
        rivalId: string;
        compositionId: string;
        family: string;
        phase: string;
        escalationTier: number;
        status: 'active' | 'completed' | 'failed';
        hostility: number;
        hostilityCause?: { kind: 'scheme' | 'countered' | 'rebuked'; placeId?: string; tick: number };
        lastPressed?: { placeId: string; tick: number };
      }> = [];
      for (const rs of state.rivalStates ?? []) {
        for (const s of rs.schemes ?? []) {
          out.push({
            rivalId: rs.rivalId,
            compositionId: s.compositionId,
            family: s.family,
            phase: s.phase,
            escalationTier: s.escalationTier,
            status: s.status,
            // THR-2185: the rival's temper, its cause and its last landing.
            hostility: rs.hostilityToPlayer,
            ...(rs.hostilityCause ? { hostilityCause: rs.hostilityCause } : {}),
            ...(rs.lastPressed ? { lastPressed: rs.lastPressed } : {}),
          });
        }
      }
      return out;
    },

    // THR-621: what each rival is bleeding out of the player's essence sources.
    // Deliberately synchronous — this file has no static imports (the bridge must
    // not pull engine modules into the bundle eagerly), so rather than making the
    // accessor async for one dynamic import, it reads the `essenceSource` bag off
    // node properties directly. A sync accessor is also harder to misuse: an
    // unawaited async one returns a Promise that prints as `{}`.
    getRivalSourceDrains: () => {
      const state = _gameStateProvider?.();
      if (!state) return [];
      const byId = new Map((state.rivalDefinitions ?? []).map((r) => [r.id, r]));
      return (state.rivalStates ?? []).map((rs) => {
        const sources = (rs.drainedSourceIds ?? []).map((hostId) => {
          const host = state.graph.getNode(hostId);
          const raw = host?.properties?.essenceSource;
          const src = (raw && typeof raw === 'object' ? raw : undefined) as
            | { kind?: string; tier?: string; desecrated?: boolean }
            | undefined;
          return {
            hostId,
            hostName: (host?.properties.name as string | undefined) ?? hostId,
            kind: src?.kind ?? 'unknown',
            tier: src?.tier ?? 'unknown',
            desecrated: !!src?.desecrated,
          };
        });
        return {
          rivalId: rs.rivalId,
          rivalName: byId.get(rs.rivalId)?.name ?? rs.rivalId,
          drainedEssence: rs.drainedEssence ?? 0,
          sources,
        };
      });
    },

    // THR-66: force-launch a rival scheme (dev/QA). Mutates live state in place;
    // the engine picks it up next tick.
    forceRivalScheme: async (rivalName: string, family: string) => {
      const state = _gameStateProvider?.();
      if (!state) return { success: false, message: 'Game not loaded' };
      const rival = state.rivalDefinitions.find(
        (r) =>
          r.id === rivalName ||
          r.id.startsWith(rivalName) ||
          r.name.toLowerCase().includes(rivalName.toLowerCase()),
      );
      if (!rival) return { success: false, message: `Rival "${rivalName}" not found` };
      const [
        { buildRivalScheme, computeRivalEscalationTier },
        { getRivalSchemeFamily },
        { findContestableSources },
      ] = await Promise.all([
        import('./engine/rival'),
        import('./data/rival-schemes'),
        import('./engine/rivalSourceContestation'),
      ]);
      const fam = getRivalSchemeFamily(family);
      if (!fam) return { success: false, message: `Unknown scheme family "${family}"` };
      const rsIdx = state.rivalStates.findIndex((s) => s.rivalId === rival.id);
      if (rsIdx < 0) return { success: false, message: 'Rival has no runtime state' };
      const tier = computeRivalEscalationTier(state);
      let target: { id: string; name: string } | undefined;
      if (fam.requiresPlayerSource) {
        // THR-621: a source-contesting arc needs a host that actually carries one
        // of the player's sources. Targeting the first top-level location (the
        // generic path below) would leave every beat a silent no-op. Richest
        // first, so the forced scheme goes after a keystone the way a real one
        // would.
        const contestable = state.ascendantId
          ? findContestableSources(state.graph, state.ascendantId)
          : [];
        if (contestable.length === 0) {
          return {
            success: false,
            message:
              'No contestable essence source — the player controls none that is undrained and non-desecrated',
          };
        }
        const pick = [...contestable].sort((a, b) => b.weight - a.weight)[0];
        target = { id: pick.hostId, name: pick.name };
      } else if (fam.requiresTarget) {
        const loc = state.graph
          .getNodesByType('location')
          .find(
            (l) => l.properties.parentLocationId === undefined && l.properties.hexCol !== undefined,
          );
        if (!loc) return { success: false, message: 'No target location available' };
        target = { id: loc.id, name: (loc.properties.name as string | undefined) ?? loc.id };
      }
      // Simple LCG rng — dev-only tool, determinism not required here.
      let seed = (state.tick + 1) | 0;
      const rng = () => {
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        return seed / 0x7fffffff;
      };
      const plan = buildRivalScheme(
        rival,
        state.rivalStates[rsIdx],
        fam,
        tier,
        state.tick,
        target?.id,
        target?.name,
        rng,
      );
      state.activeCompositions = [...(state.activeCompositions ?? []), plan.composition];
      state.worldFlags = { ...(state.worldFlags ?? {}), ...plan.worldFlagUpdates };
      state.rivalStates[rsIdx] = plan.updatedRivalState;
      return {
        success: true,
        message: `Launched ${fam.label} for ${rival.name}${target ? ` against ${target.name}` : ''}`,
        rivalId: rival.id,
        rivalName: rival.name,
        family: fam.id,
        compositionId: plan.composition.compositionId,
      };
    },

    // THR-630: notable-agenda inspection — reads agenda compositions off state.
    getNotableAgendas: () => {
      const state = _gameStateProvider?.();
      if (!state) return [];
      return (state.activeCompositions ?? [])
        .filter((c) => c.sponsorNotableId && c.agendaFamily)
        .map((c) => {
          const notable = state.graph.getNode(c.sponsorNotableId!);
          const targetId = c.resolvedNodes.target;
          const target = targetId ? state.graph.getNode(targetId) : null;
          return {
            compositionId: c.compositionId,
            notableId: c.sponsorNotableId!,
            notableName: notable?.name ?? c.sponsorNotableId!,
            family: c.agendaFamily!,
            phase:
              c.activatedPhaseIds[c.activatedPhaseIds.length - 1] ?? 'pending',
            phaseIndex: c.activatedPhaseIds.length,
            status: c.status,
            targetId,
            targetName: target?.name,
            firedAtTick: c.firedAtTick,
          };
        });
    },

    // THR-630: force-launch a notable agenda (dev/QA). Mutates live state in
    // place; the engine picks it up next tick.
    forceNotableAgenda: async (notableName: string, family: string) => {
      const state = _gameStateProvider?.();
      if (!state) return { success: false, message: 'Game not loaded' };
      const [agendas, families] = await Promise.all([
        import('./engine/notableAgendas'),
        import('./data/notable-agendas'),
      ]);
      const fam = families.getNotableAgendaFamily(family);
      if (!fam) return { success: false, message: `Unknown agenda family "${family}"` };
      const notables = agendas.listNotables(state.graph);
      const match = notables.find((n) => {
        const node = state.graph.getNode(n.notableId);
        return (
          n.notableId === notableName ||
          n.notableId.startsWith(notableName) ||
          (node?.name ?? '').toLowerCase().includes(notableName.toLowerCase())
        );
      });
      if (!match) return { success: false, message: `Notable "${notableName}" not found (must hold a leads edge)` };
      let target: { targetId: string; targetName: string } | undefined;
      const picked = agendas.selectAgendaTarget(
        state, fam, match.notableId, match.factionId, notables, new Set(),
      );
      if (picked === undefined) return { success: false, message: `No valid ${fam.targetKind} target found` };
      if (picked !== 'none') target = picked;
      const notableNode = state.graph.getNode(match.notableId);
      const factionNode = state.graph.getNode(match.factionId);
      // Simple LCG rng — dev-only tool, determinism not required here.
      let seed = (state.tick + 1) | 0;
      const rng = () => {
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        return seed / 0x7fffffff;
      };
      const plan = agendas.buildNotableAgenda(
        match.notableId,
        notableNode?.name ?? match.notableId,
        factionNode?.name ?? match.factionId,
        fam,
        state.tick,
        target?.targetId,
        target?.targetName,
        rng,
      );
      state.activeCompositions = [...(state.activeCompositions ?? []), plan.composition];
      state.worldFlags = { ...(state.worldFlags ?? {}), ...plan.worldFlagUpdates };
      return {
        success: true,
        message: `Launched ${fam.label} for ${notableNode?.name ?? match.notableId}${target ? ` against ${target.targetName}` : ''}`,
        notableId: match.notableId,
        family: fam.id,
        compositionId: plan.composition.compositionId,
      };
    },

    // THR-614 (war seam 3) — headless army/battle readout for CLI/automated
    // verification. The DebugPanel "Armies" tab renders the same graph state
    // visually; these return plain data so a headless run can assert war fired
    // without a browser. Ground-truth read: no monster-faction filter (unlike
    // the tab's display choice) — headless inspection wants the full picture.
    getArmies: () => {
      const state = _gameStateProvider?.();
      if (!state) return [];
      const graph = state.graph;
      const tick = state.tick ?? 0;
      // THR-1438 — who has had eyes on each army. `observe × Army` records its
      // intelligence on the *scout* (`strategicIntelligence`, keyed `army_<id>`), so
      // reading it per army would rescan every actor once per army. One pass builds
      // the whole index instead.
      const scoutsByArmy = new Map<string, string[]>();
      for (const actor of graph.getNodesByType('actor')) {
        const intel = actor.properties.strategicIntelligence as Record<string, number> | undefined;
        if (!intel) continue;
        for (const key of Object.keys(intel)) {
          if (!key.startsWith('army_')) continue;
          const armyId = key.slice('army_'.length);
          const list = scoutsByArmy.get(armyId);
          if (list) list.push(actor.name ?? actor.id);
          else scoutsByArmy.set(armyId, [actor.name ?? actor.id]);
        }
      }
      return graph
        .getNodesByType('actor')
        .filter((n) => n.properties.armyState != null)
        .map((army) => {
          const as = army.properties.armyState as import('./types/army').ArmyState;
          const cmdEdge = graph.getOutgoingEdges(army.id, 'commanded_by')[0];
          const commander = cmdEdge ? graph.getNode(cmdEdge.target) : null;
          const facEdge = graph.getOutgoingEdges(army.id, 'member_of')[0];
          const faction = facEdge ? graph.getNode(facEdge.target) : null;
          const locEdge = graph.getOutgoingEdges(army.id, 'located_at')[0];
          const location = locEdge ? graph.getNode(locEdge.target) : null;
          const objTarget = as.objective ? graph.getNode(as.objective.targetNodeId) : null;
          return {
            id: army.id,
            name: army.name,
            faction: faction?.name ?? null,
            factionId: faction?.id ?? null,
            commander: commander?.name ?? null,
            location: location?.name ?? null,
            locationId: location?.id ?? null,
            size: as.size,
            headcount: as.headcount,
            cohesion: as.cohesion,
            cohesionMax: as.cohesionMax,
            cohesionPct:
              as.cohesionMax > 0
                ? Math.round((as.cohesion / as.cohesionMax) * 100)
                : 0,
            objective: as.objective
              ? {
                  type: as.objective.type,
                  targetNodeId: as.objective.targetNodeId,
                  targetName: objTarget?.name ?? null,
                }
              : null,
            raisedTick: as.raisedTick,
            ticksActive: tick - as.raisedTick,
            maintenanceCost: as.maintenanceCost,
            // THR-626 — supply web. Reads the tier `phaseArmySupply` persists on
            // the army rather than re-deriving it: this accessor is synchronous
            // and the module imports engine code dynamically, and re-deriving
            // would fork the threshold logic in the one place most likely to be
            // read as ground truth. An army the supply phase has not scanned yet
            // reads `supplied` — never provisioned is not the same as starving.
            supplyTier: as.supplyTier ?? 'supplied',
            supply: as.supply ?? null,
            supplyMax: as.supplyMax ?? null,
            supplyHostId: as.supplyHostId ?? null,
            supplyHost: as.supplyHostId ? (graph.getNode(as.supplyHostId)?.name ?? null) : null,
            supplyHops: as.supplyHops ?? null,
            // THR-1438 — the mortals who have scouted this army. Empty is a real
            // answer: nobody has looked.
            scoutedBy: (scoutsByArmy.get(army.id) ?? []).slice().sort(),
          };
        });
    },

    /**
     * THR-74 — headless company readout. Ground-truth graph read, mirroring
     * `getArmies()`. Includes disbanded companies: a company's afterlife is part of
     * the record, and filtering them out here would hide the dissolution evidence.
     *
     * Cohesion is exposed numerically because debug is the one place numbers belong;
     * player-facing surfaces render `cohesionState` instead.
     */
    getGroups: async () => {
      const state = _gameStateProvider?.();
      if (!state) return [];
      const { getAllGroups, getGroupLeader, getGroupMembers, getGroupPosition, getGroupCohesion, getCohesionState } =
        await import('./engine/groups/groupQueries');
      const graph = state.graph;
      const tick = state.tick ?? 0;
      return getAllGroups(graph).map((group) => {
        const props = group.properties as Record<string, unknown>;
        const leader = getGroupLeader(graph, group.id);
        const positionId = getGroupPosition(graph, group.id);
        const cohesion = getGroupCohesion(group);
        return {
          id: group.id,
          name: group.name,
          groupType: props.groupType as string,
          groupStatus: (props.groupStatus as string) ?? 'active',
          cohesion,
          cohesionState: getCohesionState(cohesion),
          leader: leader?.name ?? null,
          leaderId: leader?.id ?? null,
          members: getGroupMembers(graph, group.id).map((m) => ({
            id: m.id,
            name: m.name,
            role: m.id === leader?.id ? 'leader' : 'member',
          })),
          position: positionId ? (graph.getNode(positionId)?.name ?? positionId) : null,
          positionId: positionId ?? null,
          destinationId: (props.groupDestinationId as string | undefined) ?? null,
          blessedUntilTick: (props.blessedUntilTick as number | undefined) ?? null,
          // THR-732 — the two divine windows. `reunite*` appear only on disbanded
          // companies, `sunderedUntilTick` only on active ones; a company may carry
          // blessed and sundered at once, which is why they are separate readouts.
          reuniteUntilTick: (props.reuniteUntilTick as number | undefined) ?? null,
          reuniteSphereFlavor: (props.reuniteSphereFlavor as string | undefined) ?? null,
          sunderedUntilTick: (props.sunderedUntilTick as number | undefined) ?? null,
          formedAtTick: (props.formedAtTick as number | undefined) ?? null,
          ticksActive: tick - ((props.formedAtTick as number | undefined) ?? tick),
          disbandedAtTick: (props.disbandedAtTick as number | undefined) ?? null,
          dissolutionReason: (props.dissolutionReason as string | undefined) ?? null,
          // THR-731 — null on ordinary companies, set on NPC bands.
          bandRole: (props.bandRole as 'raider' | 'defender' | undefined) ?? null,
          bandFactionId: (props.bandFactionId as string | undefined) ?? null,
        };
      });
    },

    // THR-614 (war seam 3) — headless battle readout. Companion to getArmies.
    getBattles: () => {
      const state = _gameStateProvider?.();
      if (!state) return [];
      const graph = state.graph;
      const tick = state.tick ?? 0;
      return graph
        .getNodesByType('actor')
        .filter((n) => n.properties.battleState != null)
        .map((battle) => {
          const bs = battle.properties.battleState as import('./types/battle').BattleState;
          // Mirrors BATTLE_RESOLUTION_THRESHOLD (8) / SIEGE_RESOLUTION_THRESHOLD (12)
          // in types/battle.ts — kept inline to keep this reader sync + import-free.
          const resolutionThreshold = bs.battleType === 'siege' ? 12 : 8;
          return {
            id: battle.id,
            name: battle.name,
            battleType: bs.battleType,
            momentum: bs.momentum,
            resolutionThreshold,
            leader:
              bs.momentum > 0 ? 'attacker' : bs.momentum < 0 ? 'defender' : 'even',
            startedTick: bs.startedTick,
            ticksElapsed: tick - bs.startedTick,
            attackerArmyId: bs.attackerArmyId,
            defenderArmyId: bs.defenderArmyId,
            settlementId: bs.settlementId ?? null,
            spotlightCount: bs.spotlightHistory.length,
          };
        });
    },

    // THR-1564 — the war news, written from state by `reportWar` (never from traces).
    // Reads this tick's events and the rolling `recentEvents` buffer, and says which
    // lines reached the chronicle. Works with tracing off, which is the point.
    getWarNews: () => {
      const state = _gameStateProvider?.();
      if (!state) return [];
      const inChronicle = new Set((state.chronicleEntries ?? []).map((c) => c.id));
      const seen = new Set<string>();
      const out: Array<{ id: string; tick: number; type: string; significance: number; message: string; inChronicle: boolean }> = [];
      for (const e of [...(state.recentEvents ?? []), ...(state.tickEvents ?? [])]) {
        if (!e.id.startsWith('evt_war_') || seen.has(e.id)) continue;
        seen.add(e.id);
        out.push({ id: e.id, tick: e.tick, type: e.type, significance: e.significance, message: e.message, inChronicle: inChronicle.has(e.id) });
      }
      for (const c of state.chronicleEntries ?? []) {
        if (!c.id.startsWith('evt_war_') || seen.has(c.id)) continue;
        seen.add(c.id);
        out.push({ id: c.id, tick: c.tick, type: 'chronicle', significance: 1, message: c.prose, inChronicle: true });
      }
      return out.sort((a, b) => a.tick - b.tick);
    },
  };
}
