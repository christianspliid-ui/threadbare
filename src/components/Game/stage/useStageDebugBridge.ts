/**
 * useStageDebugBridge — `__DEBUG.getStage()` and `__DEBUG.openHomedSurface(kind)`
 * (THR-1892, plan THR-1877 § Debug inspection).
 *
 * `getStage()` reports what the Stage was given and where everything landed, read live
 * from the DOM (`data-stage-panel`, `data-stage-window`) and the map handle, so an
 * assertion checks the screen, not the intent.
 *
 * `openHomedSurface(kind)` is one lever per kind through a `Record` over
 * `HomedSurfaceKind`, so a kind without a lever is a type error. S2 builds the story
 * beat's; S4 (THR-1897) the journey moment's and the emergence dilemma's, and routes the
 * premonition and the undertaking moment to their existing levers.
 */
import { useEffect, useRef, type Dispatch, type RefObject, type SetStateAction } from 'react';
import type { GameState } from '../../../types/gameState';
import type { SimulationRuntime } from '../../../engine/simulationRuntime';
import { touchWorld } from '../../../engine/simulationRuntime';
import { homedSurfaceFor, type HomedSurfaceKind } from '../../../data/homed-surfaces';
import { getUnifiedTemplateById } from '../../../data/unified-action-templates';
import type { StageVM } from '../../../engine/views/stage/stageView';
import type { HexMapV2Handle } from '../../HexMapV2/HexMapV2';
import type { GameScreenStore } from '../frame/GameScreenState';
import type { InterruptResolution } from '../interruptRegistry';
import type { DebugOpenHomedSurfaceResult, DebugStageState } from '../../../debug-bridge.d';
import { isStageOpen } from './stageState';
import { inMiddleBand } from '../../HexMapV2/camera/stageCamera';
import { STAGE_CLOSE_CENTRE_BAND_FRACTION } from '../../../data/stage-content';
import { getThreadsFrom } from '../../../engine/graphQueries';
import type { CampbellianPhase, ThreadEdgeProperties } from '../../../types/influence';
import { buildReturnRemainingLine, buildStateSnapshot, composeJourneyVignette, readVisionScene, selectTemplate } from '../../../engine/journeyEngine';
import { RETURN_CLOSE_LABEL, RETURN_OUTCOME_PROSE } from '../../../data/return-content';
import { JOURNEY_BEAT_TEMPLATES } from '../../../data/journey-content';
import type { PendingChoiceData } from '../../../engine/effectExecutors';

/** How long a debug-staged emergence dilemma waits before `let` auto-fires. */
const DEBUG_EMERGENCE_WAIT_TICKS = 30;

type Lever = () => Promise<DebugOpenHomedSurfaceResult>;

function rectOf(selector: string): { x: number; y: number; w: number; h: number } | null {
  const el = document.querySelector(selector);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
}

type ScrollBox = { element: string; axis: 'x' | 'y' };

/**
 * Law 57: the scroll boxes inside the panel that actually scroll, split by where they
 * scroll. A box as tall as the panel scrolls **at** the cap — the Stage's one lawful
 * scroll region, "the whole height of the panel" (THR-1895; the same rule
 * `getDialogSizes()` applies to a dialog at its cap). Any shorter box scrolls **below**
 * it, and that is the violation.
 */
function scrollingInside(panel: Element | null): { below: ScrollBox[]; atCap: ScrollBox[] } {
  const below: ScrollBox[] = [];
  const atCap: ScrollBox[] = [];
  if (!panel) return { below, atCap };
  const capPx = panel.clientHeight;
  for (const el of [panel, ...panel.querySelectorAll('*')]) {
    const style = getComputedStyle(el);
    const name = el.getAttribute('data-testid') ?? [...el.attributes].find(a => a.name.startsWith('data-'))?.name ?? el.tagName.toLowerCase();
    if (/(auto|scroll)/.test(style.overflowY) && el.scrollHeight > el.clientHeight + 1) {
      (el !== panel && el.clientHeight >= capPx - STAGE_SCROLL_CAP_TOLERANCE_PX ? atCap : below).push({ element: name, axis: 'y' });
    }
    if (/(auto|scroll)/.test(style.overflowX) && el.scrollWidth > el.clientWidth + 1) below.push({ element: name, axis: 'x' });
  }
  return { below, atCap };
}

/** A column as tall as the panel, give or take its border, counts as at the cap. */
const STAGE_SCROLL_CAP_TOLERANCE_PX = 2;

/** THR-2101 — how long a dialog lever waits for its dialog to draw, and between its steps. */
const DIALOG_LEVER_TIMEOUT_MS = 2000;
const DIALOG_LEVER_SETTLE_MS = 100;

/** The staged choice's two options (no consequences: choosing either only closes it). */
const DEBUG_CHOICE_OPTIONS: PendingChoiceData['options'] = [
  { id: 'debug_a', label: 'Stay the course', description: 'Keep to the road already chosen.', consequences: [] },
  { id: 'debug_b', label: 'Turn aside', description: 'Leave the road for the unknown.', consequences: [] },
];

/** The dialog panel around `anchor` once it draws, or null after the timeout. */
async function waitForPanel(anchor: string): Promise<Element | null> {
  const deadline = Date.now() + DIALOG_LEVER_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const el = document.querySelector(anchor);
    const panel = el?.closest('[data-dialog-size]') ?? (el?.matches('[data-dialog-size]') ? el : null);
    if (panel) return panel;
    await new Promise(r => setTimeout(r, DIALOG_LEVER_SETTLE_MS));
  }
  return null;
}

/** THR-2101 — what an open dialog drew, off its DOM. */
function dialogDressing(panel: Element): NonNullable<DebugOpenHomedSurfaceResult['dressing']> {
  const tier = panel.querySelector('[data-dialog-face]')?.getAttribute('data-dialog-face');
  return {
    face: tier === 'art' ? 'art' : tier === 'fallback' ? 'fallback' : 'none',
    headingIcons: [...panel.querySelectorAll('[data-dialog-heading-icon]')].map(el => el.getAttribute('data-dialog-heading-icon') ?? '').filter(Boolean),
    quietSlots: panel.querySelectorAll('[data-quiet-slot]').length,
    // THR-2124 — the one dialog title, and where it sits.
    titles: panel.querySelectorAll('[data-dialog-title]').length,
    titleAlign: (() => {
      const title = panel.querySelector('[data-dialog-title]');
      return title ? getComputedStyle(title).textAlign : '';
    })(),
  };
}

/** THR-2124 — the computed font size of an element in px; 0 when absent or unreadable. */
function fontPx(el: Element | null): number {
  if (!el) return 0;
  return parseFloat(getComputedStyle(el).fontSize) || 0;
}

/**
 * THR-2124 — the Stage's reading order, off its DOM (Panel anatomy § 2, § 4): the title's
 * size, whether it is the largest text in the header, and whether each anatomy element's
 * top edge lies inside the panel's visible rect (`null` when the element is absent).
 */
function stageAnatomy(panel: Element | null): DebugStageState['anatomy'] {
  const none = { title: false, now: null, firstSceneLine: null, firstHandRow: null, commit: null };
  if (!panel) return { titleSizePx: 0, titleIsLargestHeaderText: false, fold: none };
  const box = panel.getBoundingClientRect();
  const visibleBottom = Math.min(box.bottom, window.innerHeight);
  const inFold = (el: Element | null): boolean | null => {
    if (!el) return null;
    const top = el.getBoundingClientRect().top;
    return top >= box.top && top < visibleBottom;
  };
  const title = panel.querySelector('[data-stage-title]');
  const now = panel.querySelector('[data-stage-now]');
  const titleSizePx = fontPx(title);
  const context = panel.querySelector('[data-testid="encounter-context-block"]');
  const contextSizes = context ? [...context.querySelectorAll('*')].map(fontPx) : [];
  const others = [fontPx(now), ...contextSizes];
  return {
    titleSizePx,
    titleIsLargestHeaderText: titleSizePx > 0 && others.every(px => px < titleSizePx),
    fold: {
      title: inFold(title) ?? false,
      now: inFold(now),
      firstSceneLine: inFold(panel.querySelector('[data-stage-scene-line]')),
      firstHandRow: inFold(panel.querySelector('[data-testid="nudge-card-row"]')),
      commit: inFold(panel.querySelector('[data-testid="nudge-commit"], [data-testid="stage-commit"]')),
    },
  };
}

const later = (kind: HomedSurfaceKind, how: string): Lever => async () => ({ opened: false, reason: `${kind} has no one-call lever yet — ${how}` });

export function useStageDebugBridge(args: {
  gameScreen: GameScreenStore;
  hexMapRef: RefObject<HexMapV2Handle>;
  interruptResolution: InterruptResolution;
  /** The view model of the moment on the Stage now. */
  stageVM: StageVM | null;
  setGameState: Dispatch<SetStateAction<GameState>>;
  runtime: SimulationRuntime | null;
  /**
   * THR-2101 — the dialog levers' hands: open the court, stage a choice, enter a held
   * gift beat. Absent → those kinds report the hint, as before.
   */
  dialogs?: {
    openCourt: () => void;
    /** GameView's own Ledger opener — the chrome owns opening the Ledger (R4). */
    openLedger: () => void;
    setPendingChoice: Dispatch<SetStateAction<PendingChoiceData | null>>;
    enterBeat: () => void;
  };
}): void {
  const latest = useRef(args);
  latest.current = args;

  useEffect(() => {
    if (!import.meta.env.DEV || !window.__DEBUG) return;

    const getStage = (): DebugStageState => {
      const { gameScreen, hexMapRef, interruptResolution, stageVM } = latest.current;
      const stage = gameScreen.state.stage;
      const open = isStageOpen(stage);
      const map = hexMapRef.current;
      const vm = open && stageVM && stageVM.kind === stage.kind ? stageVM : null;
      const windowRect = open ? rectOf('[data-stage-window]') : null;
      const lit = vm?.litHex?.split(',').map(Number) ?? null;
      const vp = lit && map ? map.getViewportForHex(lit[0], lit[1]) : null;
      const litHexScreen = vp ? { x: vp.x, y: vp.y } : null;
      const inWindow = Boolean(litHexScreen && windowRect
        && litHexScreen.x >= windowRect.x && litHexScreen.x <= windowRect.x + windowRect.w
        && litHexScreen.y >= windowRect.y && litHexScreen.y <= windowRect.y + windowRect.h);
      return {
        open: open && stage.kind ? {
          kind: stage.kind,
          surfaceId: homedSurfaceFor(stage.kind)?.surfaceId ?? stage.kind,
          phase: stage.phase === 'idle' ? 'entering' : stage.phase,
          layout: vm?.layout ?? 'compact',
        } : null,
        vm,
        held: interruptResolution.held.map(h => ({ kind: h.kind, behind: h.behind ?? null })),
        panelRect: open ? rectOf('[data-stage-panel]') : null,
        windowRect,
        litHexScreen,
        litHexInWindow: inWindow,
        camera: open && stage.cameraMode && map ? { k: map.getCameraState().k, mode: stage.cameraMode } : null,
        afterClose: !open && stage.closeCamera ? (() => {
          const { hex, recentred } = stage.closeCamera;
          const [col, row] = hex.split(',').map(Number);
          const vp = map?.projectHex(col, row) ?? null;
          const rect = map?.getCanvasRect() ?? null;
          return {
            hex,
            recentred,
            litHexScreen: vp ? { x: vp.x, y: vp.y } : null,
            canvasRect: rect,
            inMiddleThird: Boolean(vp && rect && inMiddleBand(vp, rect, STAGE_CLOSE_CENTRE_BAND_FRACTION)),
          };
        })() : null,
        mapDim: map?.getStageFocusState() ?? null,
        folded: {
          inspector: open && !stage.inspectorOverStage,
          ledgerRail: open && document.querySelector('[data-ledger-state]') === null,
          lensSuppressed: gameScreen.state.lensSuppressed,
          mapControlsHidden: document.querySelector('[data-testid="map-corner-chrome"]') === null,
        },
        ...(() => {
          const scroll = open ? scrollingInside(document.querySelector('[data-stage-panel]')) : { below: [], atCap: [] };
          return { scrollingBelowCap: scroll.below, scrollingAtCap: scroll.atCap };
        })(),
        // THR-1942 — the count the hand bar's "more cards below" line reads, off its DOM.
        handCardsBelowBar: Number(document.querySelector('[data-testid="nudge-hand-bar"]')?.getAttribute('data-cards-below') ?? 0) || 0,
        dressing: stageDressing(open ? document.querySelector('[data-stage-panel]') : null),
        anatomy: stageAnatomy(open ? document.querySelector('[data-stage-panel]') : null),
      };
    };

    /** THR-2100 — what the open Stage drew, off its DOM: the face tier, label shapes, chip shapes, relic tiles. */
    function stageDressing(panel: Element | null): DebugStageState['dressing'] {
      if (!panel) return { face: 'none', labelIcons: [], consequenceIcons: [], relicTiles: 0 };
      const tier = panel.querySelector('[data-stage-face]')?.getAttribute('data-stage-face');
      const values = (sel: string, attr: string) =>
        [...panel.querySelectorAll(sel)].map(el => el.getAttribute(attr) ?? '').filter(Boolean);
      return {
        face: tier === 'art' ? 'art' : tier === 'fallback' ? 'fallback' : 'none',
        labelIcons: values('[data-stage-label-icon]', 'data-stage-label-icon'),
        consequenceIcons: values('[data-consequence-icon]', 'data-consequence-icon'),
        relicTiles: panel.querySelectorAll('[data-testid="consequence-chip-relic"]').length,
      };
    }

    const storyBeat: Lever = () => new Promise(resolve => {
      const { setGameState, runtime } = latest.current;
      setGameState(prev => {
        const asc = prev.graph.getNode(prev.ascendantId);
        if (!asc) {
          resolve({ opened: false, reason: 'no god in the world' });
          return prev;
        }
        const open = (prev.unifiedActions ?? []).filter(a => !a.resolved && getUnifiedTemplateById(a.templateId));
        const ua = open.find(a => a.effectiveTier === 'story_beat') ?? open[0];
        if (!ua) {
          resolve({ opened: false, reason: 'no unresolved chapter to stage — tick the world first (__DEBUG.tick(n))' });
          return prev;
        }
        (asc.properties as Record<string, unknown>).pacingActiveStoryBeat = ua.actionId;
        if (runtime) touchWorld(runtime);
        resolve({ opened: true });
        // GameView's story-beat memo re-reads on `worldVersion`, as the dismiss handler bumps it.
        const version = (prev as GameState & { worldVersion?: number }).worldVersion ?? 0;
        return { ...prev, worldVersion: version + 1 } as GameState;
      });
    });

    // THR-1897 — The First's journey moment: a real beat for her current phase, queued now.
    const journeyVignetteFor = (phaseOverride?: CampbellianPhase) => new Promise<DebugOpenHomedSurfaceResult>(resolve => {
      const { setGameState } = latest.current;
      setGameState(prev => {
        const first = getThreadsFrom(prev.graph, prev.ascendantId)
          .find(e => (e.properties as unknown as ThreadEdgeProperties).courtPosition === 'the_first');
        const agent = first ? prev.graph.getNode(first.target) : undefined;
        if (!first || !agent) {
          resolve({ opened: false, reason: 'no First is bonded — use ?view=game&seeded' });
          return prev;
        }
        const props = first.properties as unknown as ThreadEdgeProperties;
        // THR-2228 — `:return` stages the Return's vision for review only: its shape (no
        // choices, the last-days line, "Go on"), never `executeReturn`'s writes. The First
        // still holds the slot, so the open-thread clause is shown as the open case.
        if (phaseOverride === 'return') {
          const ticksLeft = Math.max(0, prev.doomClock.totalTicks - prev.doomClock.currentTick);
          resolve({ opened: true });
          return {
            ...prev,
            pendingVignettes: [
              ...(prev.pendingVignettes ?? []).filter(v => v.data.agentId !== agent.id),
              {
                id: `vignette_debug_return_${agent.id}_${prev.tick}`,
                priority: 100,
                queuedTick: prev.tick,
                data: {
                  agentId: agent.id, agentName: agent.name, phase: 'return', doomClockPercent: prev.doomClock.progress,
                  beatIndex: 0, templateId: 'return_convergence', variantKey: 'vanishing',
                  setupProse: RETURN_OUTCOME_PROSE.vanishing.replace(/\{name\}/g, agent.name), tensionProse: '',
                  choices: [], stateSnapshot: buildStateSnapshot(prev.graph, agent.id, props), isOrdeal: false, tick: prev.tick,
                  closeLabel: RETURN_CLOSE_LABEL,
                  remainingLine: buildReturnRemainingLine({ firstName: agent.name, doomTicksRemaining: ticksLeft, threadOpen: true }),
                },
              },
            ],
          };
        }
        const phase = phaseOverride
          ? phaseOverride
          : props.storyPhase && props.storyPhase !== 'return' ? props.storyPhase : 'call';
        const snapshot = buildStateSnapshot(prev.graph, agent.id, props);
        // THR-2226 — the same scene read and composition the tick phase uses.
        const scene = readVisionScene(prev.graph, agent.id, prev.strategicState);
        const picked = selectTemplate(JOURNEY_BEAT_TEMPLATES, phase, snapshot, prev.seed + prev.tick, props.beatHistory ?? [], scene);
        if (!picked) {
          resolve({ opened: false, reason: `no journey beat for the ${phase} phase` });
          return prev;
        }
        const data = composeJourneyVignette(prev.graph, agent.id, phase, 0, prev.doomClock.progress, picked.template, picked.variant, snapshot, prev.tick, scene);
        resolve({ opened: true });
        return {
          ...prev,
          pendingVignettes: [
            ...(prev.pendingVignettes ?? []).filter(v => v.data.agentId !== agent.id),
            { id: `vignette_debug_${agent.id}_${prev.tick}`, data, priority: 100, queuedTick: prev.tick },
          ],
        };
      });
    });
    const journeyVignette: Lever = () => journeyVignetteFor();

    // THR-1897 — a ruin's emergence dilemma: the nearest-to-hand elder ruin and the First
    // (or any mortal), with a transformed outcome so every card can be chosen.
    const emergenceDilemma: Lever = () => new Promise(resolve => {
      const { setGameState } = latest.current;
      setGameState(prev => {
        const ruin = prev.graph.getNodesByType('location')
          .find(n => n.properties.locationType === 'elder_ruin' || n.properties.locationSubtype === 'elder_ruin');
        if (!ruin) {
          resolve({ opened: false, reason: 'no elder ruin in this world' });
          return prev;
        }
        const first = getThreadsFrom(prev.graph, prev.ascendantId)
          .find(e => (e.properties as unknown as ThreadEdgeProperties).courtPosition === 'the_first');
        const agentId = first?.target ?? prev.graph.getNodesByType('actor').find(n => n.properties.actorType === 'individual')?.id;
        if (!agentId) {
          resolve({ opened: false, reason: 'no mortal in the world' });
          return prev;
        }
        resolve({ opened: true });
        return {
          ...prev,
          pendingEmergenceDecision: {
            delveId: `delve_debug_${prev.tick}`,
            agentId,
            ruinId: ruin.id,
            ruinMagnitude: 1,
            sphereAlignment: 'force',
            consequenceRoll: 'transformed',
            autoFiresTick: prev.tick + DEBUG_EMERGENCE_WAIT_TICKS,
          },
        };
      });
    });

    // THR-1897 — routes to the existing levers: a whisper about The First opens at once (a compulsion is
    // composed at a scoring moment: `forcePremonition('@hero', 'compulsion')` then `tick(1)`);
    // `forceMoments(true)` makes the next undertaking checkpoint an interrupt.
    const premonition: Lever = async () => {
      // About The First when one is bonded (the mortal a god dreams through), else `@hero`.
      const firstId = await new Promise<string | null>(resolve => {
        latest.current.setGameState(prev => {
          resolve(getThreadsFrom(prev.graph, prev.ascendantId)
            .find(e => (e.properties as unknown as ThreadEdgeProperties).courtPosition === 'the_first')?.target ?? null);
          return prev;
        });
      });
      const result = await window.__DEBUG?.forcePremonition?.(firstId ?? '@hero', 'whisper');
      if (!result || 'error' in result) return { opened: false, reason: result && 'error' in result ? result.error : 'no premonition lever' };
      return { opened: true };
    };
    const undertakingMoment: Lever = async () => {
      await window.__DEBUG?.forceMoments?.(true);
      return { opened: false, reason: 'armed — the next undertaking checkpoint opens on the Stage; tick the world (__DEBUG.tick(n))' };
    };

    // ── THR-2101 — the dialog levers. Each opens its dialog, waits for it to draw, and reads
    // what it drew (`dressing`): the face tier, the heading shapes, the quiet slots.
    const dialogLever = (open: () => void | Promise<unknown>, anchor: string, hint: string): Lever => async () => {
      const hands = latest.current.dialogs;
      if (!hands) return { opened: false, reason: hint };
      await open();
      const panel = await waitForPanel(anchor);
      if (!panel) return { opened: false, reason: `the dialog did not draw (${anchor}) — ${hint}` };
      return { opened: true, dressing: dialogDressing(panel) };
    };
    const firstMortalId = () => new Promise<string | null>(resolve => {
      latest.current.setGameState(prev => {
        resolve(getThreadsFrom(prev.graph, prev.ascendantId)
          .find(e => (e.properties as unknown as ThreadEdgeProperties).courtPosition === 'the_first')?.target
          ?? prev.graph.getNodesByType('actor').find(n => n.properties.actorType === 'individual')?.id ?? null);
        return prev;
      });
    });
    const chapterLedger = dialogLever(
      () => latest.current.dialogs?.openLedger(),
      '[data-testid="chapter-ledger-index"]',
      'open it from the Ledger rail',
    );
    const divineCourt = dialogLever(
      () => latest.current.dialogs?.openCourt(),
      '[data-testid="scry-overlay"]',
      'open it from the god rail',
    );
    const choiceSet = dialogLever(async () => {
      const actorId = await firstMortalId();
      if (!actorId) return;
      latest.current.dialogs?.setPendingChoice({
        choiceId: `debug_choice_${Date.now()}`,
        actorId,
        sourceId: 'debug',
        options: DEBUG_CHOICE_OPTIONS,
        timeoutMs: 0,
      });
    }, '[data-testid="choice-set-modal"]', 'cast a choice-set card from the god rail');
    // Anchored on the beat's own name, not `.frame-ceremonial` (RevealCard surfaces share it).
    const beatLever = dialogLever(async () => {
      latest.current.dialogs?.enterBeat();
    }, '[aria-label^="Ascendant beat"] [data-dialog-size], [data-dialog-size][aria-label^="Ascendant beat"]', 'use __DEBUG.forceOffering()');
    const ascendantBeat: Lever = async () => {
      const offered = window.__DEBUG?.forceOffering?.();
      if (!offered?.success) return { opened: false, reason: offered?.message ?? 'no offering lever' };
      await new Promise(r => setTimeout(r, DIALOG_LEVER_SETTLE_MS));
      return beatLever();
    };

    const levers: Record<HomedSurfaceKind, Lever> = {
      'warm-start': later('warm-start', 'it opens on a warm start (?warm)'),
      'meet-the-first': later('meet-the-first', 'use ?view=game&firstunmet'),
      'threading-rite': later('threading-rite', 'use __DEBUG.openThreadingRite(agentId)'),
      encounter: later('encounter', 'use ?forceencounters or __DEBUG.spawnEncounter; it plays on the Stage'),
      premonition,
      'journey-vignette': journeyVignette,
      'story-beat': storyBeat,
      'world-intro': later('world-intro', 'it opens once after the bond of a cold open (the front door)'),
      'ascendant-beat': ascendantBeat,
      'choice-set': choiceSet,
      'emergence-dilemma': emergenceDilemma,
      'divine-receipt': later('divine-receipt', 'it opens when a divine act resolves'),
      'chapter-ledger': chapterLedger,
      'divine-court': divineCourt,
      'undertaking-moment': undertakingMoment,
      'event-popup': later('event-popup', 'it opens on a doom stage or the Mandate'),
      'age-twilight': later('age-twilight', 'use __DEBUG.beginTwilight()'),
      'cycle-harvest': later('cycle-harvest', 'it opens at the end of the age'),
    };

    window.__DEBUG._registerStageProvider?.(getStage);
    window.__DEBUG._registerOpenHomedSurface?.(async (kind: string) => {
      // THR-2226 — `'journey-vignette:<phase>'` opens a vision for that phase (e.g. `:ordeal`).
      const [base, arg] = kind.split(':');
      if (base === 'journey-vignette' && arg) return journeyVignetteFor(arg as CampbellianPhase);
      const lever = (levers as Record<string, Lever | undefined>)[kind];
      return lever ? lever() : { opened: false, reason: `unknown kind '${kind}' — see HOMED_SURFACES (src/data/homed-surfaces.ts)` };
    });
  }, []);
}
