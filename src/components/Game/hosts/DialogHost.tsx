/**
 * DialogHost — the game screen's dialogs: Scry, the warm-start cover,
 * the Chapter Ledger, delve progress, Read the Threads, divine receipts, the gift
 * beat (offer pill + AscendantBeatModal), Codex, Doom and Mandate details, and the
 * event popup. `MapAnchoredDialogs` (below) holds the three dialogs that render
 * inside the map area's `relative` box: the agenda picker, the intervention
 * confirm and the effect choice set.
 *
 * THR-1881 (the GameView split, step b): moved out of `GameView.tsx` verbatim. The
 * props carry GameView's own names so each mount reads exactly as it did inline.
 * The mount order inside this host is the order the mounts had in GameView, and
 * GameView mounts this host ahead of `CeremonyHost`: the
 * non-portal `z-50` overlays (warm start, then the ceremonies) keep
 * their DOM order, so equal-z stacking is unchanged. Everything else here either
 * portals (`Modal`, the Scry court) or carries its own z-index.
 *
 * THR-1877 (S1): the homed dialogs (the court, the warm start, the ledger, the receipt,
 * the gift beat, the popup) render by the home list — only while the interrupt
 * resolution names their kind — through one exhaustive switch over `DialogHomedKind`.
 * The tools beside them (Read the Threads, Codex, Doom, Mandate) are not
 * homed surfaces and mount as before.
 *
 * THR-1956: StrandView retired — nothing in the live game opened it, and the
 * Inspector's person page (THR-1827) carries what it showed.
 */
import { lazy, Suspense } from 'react';
import type { ComponentProps, Dispatch, ReactNode, SetStateAction } from 'react';
import type { DialogHomedKind, HomedSurfaceKind } from '../../../data/homed-surfaces';
import type { AscendantArchetype } from '../../../types/influence';
import type { ScryState } from '../../../types/scry';
import type { GameState } from '../../../types/gameState';
import type { PopupItem, NotificationState } from '../../../types/notification';
import type { PendingBeat } from '../../../types/ascendantBeat';
import type { WorldRef } from '../../../types/worldRef';
import type { RetinueAgent } from '../../../engine/retinue';
import type { PlayerActionReceipt } from '../../../engine/playerReceipts';
import type { SimulationRuntime } from '../../../engine/simulationRuntime';
import type { WheelSlot } from '../../../engine/wheel';
import { tellDigestEntry } from '../../../engine/threadDigest';
import type { AgendaTemplate } from '../../../data/agenda-content';
import type { InterventionType, LocalEncounterMode } from '../../../types/dream';
import type { PendingChoiceData, ExecutionContext } from '../../../engine/effectExecutors';
import { INTERVENTION_DEFINITIONS } from '../../../types/dream';
import { executeEffect } from '../../../engine/effectExecutors';
import { emitTrace } from '../../../engine/traceBuffer';
import { touchWorld } from '../../../engine/simulationRuntime';
import { withEssenceSpend } from '../../../engine/essenceMovement';
import { chargeReadThreads, readThreadsAvailable, readThreadsPayingPools, readThreadsPoolsLine } from '../readThreadsPools';
import { previewReachSignatureGrant } from '../../../engine/ascendantBeat';
import { previewHomeSeat } from '../../../engine/ascendantBeatSeeding';
import { describeOffering, isRungOpeningOffer } from '../../../engine/godProgression';
import { isSpineBeatId } from '../../../data/ascendant-beat-content';
import { courtFaces, dialogSubjectFace, receiptChangeArt, receiptTargetVisual } from '../../../engine/views/dialogDressing';
import { agentRowVisuals } from '../../../engine/views/rowVisual';
import { createSeenFloor } from '../../../engine/views/knowledge';
import { buildCodexRunContext, type CodexRunStateFilter } from '../../Codex/codexRunState';
import { AnimateMount } from '../../shared/AnimateMount';
import { Modal } from '../../shared/Modal';
import { DelveProgressPanel } from '../../ruins/DelveProgressPanel';
import type { UseWarmStartResult } from '../hooks/useWarmStart';
import { unplacedHomedKinds, type InterruptResolution } from '../interruptRegistry';
import { HomedSurfaceFallback } from './HomedSurfaceFallback';
import { DIALOG_HOST_KINDS } from './hostKinds';
import { ScryOverlay } from '../ScryOverlay';
import { ScryProvider } from '../contexts/ScryContext';
import { WarmStartOverlay } from '../WarmStartOverlay';
import { ChapterLedger, countThreadedChapters } from '../ChapterLedger';
import { ReadTheThreadsPanel } from '../ReadTheThreadsPanel';
import { DivineReceiptModal } from '../DivineReceiptModal';
import { AscendantBeatModal } from '../AscendantBeatModal';
import { companionOfferView } from '../companionOfferView';
import { DoomClockDetail } from '../DoomClockDetail';
import { MandateDetail } from '../MandateDetail';
import { selectWinPaths } from '../../../engine/views/subjects/godSheet';
import { EventPopup } from '../EventPopup';
import { WorldIntro } from '../../WorldIntro/WorldIntro';
import type { WorldIntroPage } from '../../../engine/worldIntro';
import { doomStayNotice, DOOM_STAY_NOTICE_EVENT_TYPE, type DoomStayNotice } from '../../../engine/views/doomStayNotice';
import { selectRaceLever, selectRaceView } from '../../../engine/views/subjects/godSheet';
import { selectDoomFeedings } from '../../../engine/views/doomFeedings';
import { AgendaPicker } from '../AgendaPicker';
import { InterventionConfirm } from '../InterventionConfirm';
import { ChoiceSetModal } from '../ChoiceSetModal';
import { useGameScreenState } from '../frame/GameScreenState';

const Codex = lazy(() => import('../../Codex/Codex'));

/**
 * THR-2155 — the seen floor's person test, for Read the Threads' Untouched lives.
 * Fail-soft: a floor that cannot be built, or a read that throws, names nobody new
 * (the list then hides what it cannot vouch for, never leaks a stranger).
 */
export function readThreadsCanName(state: GameState): (agentId: string) => boolean {
  try {
    const floor = createSeenFloor(state);
    return (agentId: string) => {
      try {
        return floor.canName({ kind: 'agent', id: agentId });
      } catch {
        return false;
      }
    };
  } catch {
    return () => false;
  }
}

export interface DialogHostProps {
  gameState: GameState;
  setGameState: Dispatch<SetStateAction<GameState>>;
  runtime: SimulationRuntime;
  archetype: AscendantArchetype;
  // Scry
  scryVisible: boolean;
  scryState: ScryState;
  retinueAgents: RetinueAgent[];
  handleScryAssign: ComponentProps<typeof ScryProvider>['value']['onAssign'];
  handleScryDemote: (positionId: string) => void;
  handleCloseScry: () => void;
  handleAgentSelect: (agentId: string) => void;
  // Warm start
  warmStart: UseWarmStartResult;
  warmFirstName: string | null;
  /** THR-2184 — the recap's "Read it in the Ledger" (GameView owns the Ledger opener, R4). */
  onWarmRecapOpenLedger: () => void;
  // Chapter Ledger (its open flag and seen-count are GameScreenState)
  openAgentSheetForId: (agentId: string) => void;
  // Read the Threads
  lastReadThreadsTick: number;
  setLastReadThreadsTick: Dispatch<SetStateAction<number>>;
  attentionPool: number;
  attentionCapacity: number;
  // Divine receipt
  activeReceipt: PlayerActionReceipt | null;
  handleAcknowledgeReceipt: () => void;
  handleReceiptReaction: (reactionId: string) => void;
  // Gift beat
  pendingBeat: PendingBeat | null;
  beatEntered: boolean;
  setBeatEntered: Dispatch<SetStateAction<boolean>>;
  handleWitnessBeat: (chosenActionId?: string) => void;
  beatProseOverride: { title: string; prose: string } | undefined;
  avatarName: string;
  beatSubjectRef: WorldRef | undefined;
  /** THR-2237: the gift's button words when the beat names its place ("Go to {place}"). */
  beatCtaOverride?: string;
  // Codex
  codexInitialFilter: CodexRunStateFilter;
  codexInitialEntryId: string | null;
  // Doom and Mandate
  doomJourneyLabel: string | undefined;
  // Event popup
  interruptResolution: InterruptResolution;
  currentPopup: PopupItem | null;
  notificationState: NotificationState;
  handleDismissPopup: () => void;
  /** The cold open's look at the world: its pages while it is owed, else null. */
  worldIntroPages?: readonly WorldIntroPage[] | null;
  handleWorldIntroPage?: (page: WorldIntroPage) => void;
  handleWorldIntroDone?: () => void;
  handlePopupChoice: (effect: string) => void;
  // THR-1877 — a rendering dialog kind this host has no case for (only data drift).
  onHomedSurfaceSkip?: (kind: HomedSurfaceKind) => void;
  onHomedSurfaceFallback?: (kind: HomedSurfaceKind) => void;
}

export function DialogHost({
  gameState,
  setGameState,
  runtime,
  archetype,
  scryVisible,
  scryState,
  retinueAgents,
  handleScryAssign,
  handleScryDemote,
  handleCloseScry,
  handleAgentSelect,
  warmStart,
  warmFirstName,
  onWarmRecapOpenLedger,
  openAgentSheetForId,
  lastReadThreadsTick,
  setLastReadThreadsTick,
  attentionPool,
  attentionCapacity,
  activeReceipt,
  handleAcknowledgeReceipt,
  handleReceiptReaction,
  pendingBeat,
  beatEntered,
  setBeatEntered,
  handleWitnessBeat,
  beatProseOverride,
  avatarName,
  beatSubjectRef,
  beatCtaOverride,
  codexInitialFilter,
  codexInitialEntryId,
  doomJourneyLabel,
  interruptResolution,
  currentPopup,
  notificationState,
  handleDismissPopup,
  worldIntroPages = null,
  handleWorldIntroPage,
  handleWorldIntroDone,
  handlePopupChoice,
  onHomedSurfaceSkip,
  onHomedSurfaceFallback,
}: DialogHostProps) {
  // THR-1881 step e: flags the rails and top bar also write live in GameScreenState.
  const {
    state: { chapterLedgerOpen, chapterLedgerInitialKey, readThreadsOpen, codexOpen, doomDetailOpen, mandateDetailOpen },
    setChapterLedgerOpen,
    setChapterLedgerSeenCount,
    setReadThreadsOpen,
    setCodexOpen,
    setDoomDetailOpen,
    setMandateDetailOpen,
  } = useGameScreenState();
  // THR-1877 — the homed dialogs render only while the resolution names their kind,
  // through this exhaustive switch; each is called at the mount position it had, so
  // equal-z stacking is unchanged. The effect choice set mounts inside the map box
  // (`MapAnchoredDialogs`), so its case here places nothing.
  const renders = new Set<HomedSurfaceKind>(interruptResolution.rendering);
  // THR-2142 — the pools Read the Threads is paid from (primary, then secondary).
  const readThreadsPools = readThreadsPayingPools(gameState.essencePool, archetype.sphereAlignment.primary, archetype.sphereAlignment.secondary);
  const renderDialog = (kind: DialogHomedKind): ReactNode => {
    switch (kind) {
      /* Scry overlay */
      /* THR-1709: no AnimateMount — its animated wrapper is a stacking context
          that trapped the court under the top bar. The overlay portals itself to
          <body> and carries its own fade-in. */
    case 'divine-court': return renders.has(kind) && scryVisible && (
        <ScryProvider
          value={{
            scryState,
            retinueAgents,
            essencePool: gameState.essencePool,
            primarySphere: archetype.sphereAlignment.primary,
            secondarySphere: archetype.sphereAlignment.secondary,
            tick: gameState.tick,
            seed: gameState.seed + gameState.tick,
            // THR-2101 (decision 3): every seat's face, built here where the graph is held.
            faces: courtFaces(gameState, retinueAgents),
            onAssign: handleScryAssign,
            onDemote: handleScryDemote,
            onClose: handleCloseScry,
            // THR-1709: choosing a courtier leaves the court, so the action drawer
            // it opens is never hidden behind the (now body-level) overlay.
            onAgentSelect: (agentId: string) => {
              handleCloseScry();
              handleAgentSelect(agentId);
            },
          }}
        >
          <ScryOverlay />
        </ScryProvider>
      );

      /* Warm start overlay (THR-1744) — covers the game while the warm-up runs */
      /* THR-2184 — on arrival the same card becomes "While you were away" until Begin */
    case 'warm-start': return renders.has(kind) && ((warmStart.running && warmStart.progress) || warmStart.recap) && (
        <WarmStartOverlay
          progress={warmStart.running ? warmStart.progress : null}
          ticksPerSeason={gameState.clock?.ticksPerSeason}
          firstName={warmFirstName}
          recap={warmStart.running ? null : warmStart.recap}
          heldDecisionWaiting={
            interruptResolution.held.some(h => h.kind !== 'warm-start') || interruptResolution.heldArrivals.length > 0
          }
          onBegin={warmStart.dismissRecap}
          onOpenLedger={onWarmRecapOpenLedger}
        />
      );

      /* Chapter Ledger — always-readable archive of every encounter (THR-603) */
    case 'chapter-ledger': return renders.has(kind) && chapterLedgerOpen && (
        <ChapterLedger
          gameState={gameState}
          runtime={runtime}
          // THR-1893: a Ledger tab row opens the reader at its chapter.
          initialRecordKey={chapterLedgerInitialKey}
          onClose={() => {
            setChapterLedgerSeenCount(countThreadedChapters(gameState));
            setChapterLedgerOpen(false);
          }}
          // THR-1500 — the ledger is an archive of *other* people's chapters, so
          // the entity link almost never names the selected mortal. With the bare
          // opener it showed whoever happened to be selected, under the named
          // mortal's id.
          onOpenEntity={openAgentSheetForId}
        />
      );

      /* Divine Receipt — resolution-time outcome feedback for player action cards (THR-727) */
    case 'divine-receipt': return renders.has(kind) && activeReceipt && (
        <DivineReceiptModal
          open={true}
          receipt={activeReceipt}
          onAcknowledge={handleAcknowledgeReceipt}
          onReaction={handleReceiptReaction}
          // THR-2101: who the act touched, and the relics its changes name.
          targetVisual={receiptTargetVisual(gameState, activeReceipt)}
          changeArt={receiptChangeArt(gameState, activeReceipt.changes)}
        />
      );

    case 'world-intro': return renders.has(kind) && worldIntroPages && worldIntroPages.length > 0 && handleWorldIntroDone && (
        <WorldIntro pages={worldIntroPages} onPage={handleWorldIntroPage} onDone={handleWorldIntroDone} />
      );

    case 'ascendant-beat': return renders.has(kind) && pendingBeat && beatEntered && (
        <AscendantBeatModal
          open={true}
          pending={pendingBeat}
          // THR-1650: Witness on a delivery beat opens its encounter on The First.
          onResolve={handleWitnessBeat}
          // Enriched, run-specific prose for template-backed pool beats (THR-514).
          proseOverride={beatProseOverride}
          // THR-1609: Beat 0 names the avatar as the player's own shape.
          avatarName={avatarName}
          // THR-2057: The Seat names its place before the player presses.
          seatPreview={pendingBeat.beatId === 'beat.spine.the_seat' ? previewHomeSeat(gameState, gameState.ascendantId) : undefined}
          // THR-1811: the offering's cards with what each costs now.
          offering={pendingBeat.kind === 'offering'
            ? describeOffering(gameState, pendingBeat.offeredActionIds ?? [])
            : undefined}
          companions={pendingBeat.kind === 'companions' ? companionOfferView(gameState, pendingBeat.boundNodeIds) : undefined}
          rungOpening={pendingBeat.kind === 'rung_gift' ? isRungOpeningOffer(gameState, pendingBeat.beatId) : undefined}
          // THR-1855: the reach-signature card this gift grants, resolved for this god.
          signatureGrantId={previewReachSignatureGrant(gameState, pendingBeat.beatId)}
          // THR-1851: an introduction beat's bound people, so "Attend" can open them.
          subjectRef={beatSubjectRef}
          // THR-2237: the Rebuke gift's button names the place it opens.
          ctaOverride={beatCtaOverride}
          // Spine beats are not dismissable (onboarding); pool beats can be deferred. The offer
          // of new mortals closes only by an answer: bind one, or let them go.
          onClose={isSpineBeatId(pendingBeat.beatId) || pendingBeat.kind === 'companions' ? undefined : () => setBeatEntered(false)}
        />
      );

      /* Event popup overlay */
    case 'event-popup': {
      // THR-2207: a Doom notice offers Stay the Unmaking while the god holds it. "Stay it"
      // dismisses the notice and opens the god's page, whose Act row holds the card.
      const stay = currentPopup?.eventType === DOOM_STAY_NOTICE_EVENT_TYPE ? doomStayNotice(gameState) : {};
      return (
      <EventPopup
        popup={renders.has(kind) ? currentPopup : null}
        queueLength={notificationState.popupQueue.length}
        onDismiss={handleDismissPopup}
        onChoice={handlePopupChoice}
        noteLine={stay.line}
        secondaryAction={stay.button
          ? { label: stay.button, onClick: () => { handleDismissPopup(); openAgentSheetForId(gameState.ascendantId); } }
          : undefined}
      />
      );
    }

    case 'choice-set': return null;

    default: {
      const unplaced: never = kind;
      return unplaced;
    }
    }
  };
  // THR-2240 — read only while the Doom panel is open.
  const doomDetailStay: DoomStayNotice = doomDetailOpen ? doomStayNotice(gameState, { includeNotHeld: true }) : {};
  // THR-2252 — the race and its lever, read only while a dialog that shows them is open.
  const raceDialogOpen = doomDetailOpen || mandateDetailOpen;
  const raceView = raceDialogOpen ? selectRaceView(gameState) : null;
  const raceLeverView = raceDialogOpen && raceView ? selectRaceLever(gameState) : null;
  return (
    <>
      {renderDialog('divine-court')}

      {renderDialog('warm-start')}

      {renderDialog('chapter-ledger')}

      {/* Delve progress overlay — active delves for bonded agents (THR-152) */}
      {(gameState.activeDelves?.some(d => !d.aborted && d.beatIndex <= d.totalBeats) || gameState.pendingEmergenceDecision) && (
        <DelveProgressPanel
          gameState={gameState}
          graph={gameState.graph}
          ascendantId={gameState.ascendantId}
          // THR-1713 — an abort refunds essence; file it under ruins.
          onStateUpdate={(patch) => setGameState(prev => ({
            ...prev,
            ...patch,
            ...(patch.essencePool ? withEssenceSpend(prev, patch.essencePool, 'ruins') : {}),
          }))}
        />
      )}

      {/* Read the Threads panel — divine digest review */}
      <ReadTheThreadsPanel
        open={readThreadsOpen}
        onClose={() => setReadThreadsOpen(false)}
        digestBuffer={gameState.digestBuffer ?? []}
        currentTick={gameState.tick}
        // THR-2142: the read charges the god's two own pools, and says so — not all twelve.
        essenceAvailable={readThreadsAvailable(readThreadsPools)}
        payingPoolsLine={readThreadsPoolsLine(readThreadsPools)}
        lastReadTick={lastReadThreadsTick}
        attentionPool={attentionPool}
        attentionCapacity={attentionCapacity}
        // THR-2103 (S7.1): the digest's faces, resolved here (knowledge-gated, Law 8) and only while it is open.
        digestVisuals={readThreadsOpen
          ? agentRowVisuals({ graph: gameState.graph, familiarityMap: gameState.familiarityMap }, gameState.digestBuffer ?? [])
          : undefined}
        // THR-2155: Untouched lives lists only mortals the god has seen (the seen floor).
        canNameAgent={readThreadsOpen ? readThreadsCanName(gameState) : undefined}
        // THR-2235: a faded group's story line, told in Story So Far words — the beat lines need the graph.
        tellChapter={readThreadsOpen
          ? (entry, tick) => tellDigestEntry(entry, gameState.graph, tick)
          : undefined}
        onSpendEssence={(cost) => {
          setLastReadThreadsTick(gameState.tick);
          setGameState(prev => {
            const newPool = chargeReadThreads(prev.essencePool, archetype.sphereAlignment.primary, archetype.sphereAlignment.secondary, cost);
            // THR-2061 — a spend the player chose: files where the ▼ can see it.
            return { ...prev, ...withEssenceSpend(prev, newPool, 'spend_other') };
          });
        }}
      />

      {renderDialog('divine-receipt')}

      {/* THR-1875: the beat offer is a Needs-you Waiting row in the top bar; its floating pill retired. */}
      {renderDialog('world-intro')}

      {renderDialog('ascendant-beat')}

      {/* The Codex — the full three-state path catalog (THR-613 Slice 3b-tail), an XL
          dialog over the dimmed game (THR-1880): Escape or "Close codex" closes it. Mounted
          only while open, so the run context is not rebuilt on every game render. */}
      {codexOpen && <Modal open onClose={() => setCodexOpen(false)} size="xl" aria-label="Path codex">
        <Suspense
          fallback={
            <div
              className="h-full flex items-center justify-center"
              style={{ backgroundColor: 'var(--bg-abyss)', color: 'var(--text-muted)' }}
            >
              Loading Codex…
            </div>
          }
        >
          <Codex
            embedded
            onClose={() => setCodexOpen(false)}
            runContext={buildCodexRunContext(gameState)}
            initialStateFilter={codexInitialFilter}
            initialEntryId={codexInitialEntryId}
          />
        </Suspense>
      </Modal>}

      {/* Doom clock detail modal */}
      <DoomClockDetail
        open={doomDetailOpen}
        onClose={() => setDoomDetailOpen(false)}
        definition={gameState.doomDefinition}
        state={gameState.doomClock}
        journeyLabel={doomJourneyLabel}
        // THR-2240: the answer line, and "Stay it" through the stage notice's own handler
        // (close the panel, open the god's page, whose Act row holds the card).
        stayLine={doomDetailStay.line}
        stayButton={doomDetailStay.button}
        onStay={() => { setDoomDetailOpen(false); openAgentSheetForId(gameState.ascendantId); }}
        race={raceView}
        lever={raceLeverView}
        // THR-2256: where the Doom fed; each place opens its page (Rebuke leads there).
        feedings={doomDetailOpen ? selectDoomFeedings(gameState) : undefined}
      />

      {/* Mandate detail modal */}
      {gameState.mandateDefinition && gameState.mandateState && (
        <MandateDetail
          open={mandateDetailOpen}
          onClose={() => setMandateDetailOpen(false)}
          definition={gameState.mandateDefinition}
          state={gameState.mandateState}
          currentTick={gameState.tick}
          race={raceView}
          lever={raceLeverView}
          // THR-2252: the Stay lever reuses the Doom dialog's handler (close, open the god's page).
          onStay={() => { setMandateDetailOpen(false); openAgentSheetForId(gameState.ascendantId); }}
          paths={mandateDetailOpen ? selectWinPaths(gameState, gameState.mandateState.progress ?? 0) : undefined}
        />
      )}

      {renderDialog('event-popup')}
      {onHomedSurfaceSkip && unplacedHomedKinds(interruptResolution.rendering, 'dialog', DIALOG_HOST_KINDS).map(kind => (
        <HomedSurfaceFallback key={kind} kind={kind} onContinue={onHomedSurfaceSkip} onFallback={onHomedSurfaceFallback} />
      ))}
    </>
  );
}

export interface MapAnchoredDialogsProps {
  gameState: GameState;
  setGameState: Dispatch<SetStateAction<GameState>>;
  runtime: SimulationRuntime;
  // Agenda picker
  agendaPickerOpen: boolean;
  pendingAgendas: AgendaTemplate[] | null;
  wheelSlots: WheelSlot[] | null;
  /** THR-1911: `slot` is the slot as dealt when the cast began from a person's page (no drawer, no `wheelSlots`). */
  pendingIntervention: { slotId: string; interventionType: InterventionType; slot?: WheelSlot } | null;
  handleAgendaSelect: (agenda: AgendaTemplate) => void;
  handleAgendaCancel: () => void;
  // Intervention confirm
  selectedAgenda: AgendaTemplate | null;
  handleInterventionConfirm: (encounterMode?: LocalEncounterMode) => void;
  handleInterventionCancel: () => void;
  // Effect choice set
  pendingChoice: PendingChoiceData | null;
  setPendingChoice: Dispatch<SetStateAction<PendingChoiceData | null>>;
}

/**
 * The three dialogs that render inside the map area's `relative` box (absolute
 * positioning). GameView mounts this where they stood, so their position at
 * 1920×1080 is unchanged; the map host (split step d) takes the mount with it.
 */
export function MapAnchoredDialogs({
  gameState,
  setGameState,
  runtime,
  agendaPickerOpen,
  pendingAgendas,
  wheelSlots,
  pendingIntervention,
  handleAgendaSelect,
  handleAgendaCancel,
  selectedAgenda,
  handleInterventionConfirm,
  handleInterventionCancel,
  pendingChoice,
  setPendingChoice,
}: MapAnchoredDialogsProps) {
  return (
    <>
      {/* Agenda picker overlay */}
      <AnimateMount show={agendaPickerOpen && !!pendingAgendas} animation="anim-fade">
        {pendingAgendas && (() => {
          const slot = wheelSlots?.find(s => s.id === pendingIntervention?.slotId) ?? pendingIntervention?.slot;
          return (
            <AgendaPicker
              agendas={pendingAgendas}
              onSelect={handleAgendaSelect}
              onCancel={handleAgendaCancel}
              sphere={slot?.sphere ?? 'mind'}
            />
          );
        })()}
      </AnimateMount>

      {/* Intervention confirmation popover */}
      {pendingIntervention && !agendaPickerOpen && (() => {
        const slot = wheelSlots?.find(s => s.id === pendingIntervention.slotId) ?? pendingIntervention.slot;
        if (!slot) return null;
        return (
          <InterventionConfirm
            interventionType={pendingIntervention.interventionType}
            label={slot.label}
            deliveryMode={INTERVENTION_DEFINITIONS[pendingIntervention.interventionType].deliveryMode}
            essenceCost={slot.essenceCost}
            sphere={slot.sphere ?? 'mind'}
            // THR-1002: detection is read from its own authority rather
            // than from a slot field. `WheelSlot.detectionRisk` was
            // hardcoded 0 by every live builder, so this popover has been
            // quoting "0% risk" on interventions whose authored risk runs
            // 0.1–0.6 — and `computeDetection` (reached in production via
            // useAgentInteraction → executeIntervention) rolls against the
            // authored value, not the zero. The concept is alive here; it
            // was only ever dead on the action card, which is why the field
            // retired and this read moved instead of going with it.
            detectionRisk={INTERVENTION_DEFINITIONS[pendingIntervention.interventionType].detectionRisk}
            rangeStatus={slot.rangeStatus}
            hexDistance={slot.hexDistance}
            description={INTERVENTION_DEFINITIONS[pendingIntervention.interventionType].description}
            agendaName={selectedAgenda?.name}
            agendaNarrativeHook={selectedAgenda?.narrativeHook}
            onConfirm={handleInterventionConfirm}
            onCancel={handleInterventionCancel}
          />
        );
      })()}

      {/* Player choice modal — fires when a choice_set effect resolves in 'player' mode */}
      <AnimateMount show={!!pendingChoice} animation="anim-fade">
        {pendingChoice && (
          <ChoiceSetModal
            pending={pendingChoice}
            // THR-2101 (S5.1): the mortal choosing.
            chooserFace={dialogSubjectFace(gameState, pendingChoice.actorId)}
            onResolve={(choiceId, selectedOptionId) => {
              if (!pendingChoice) return; // guard: race between timeout and click

              const selectedOption = pendingChoice.options.find(o => o.id === selectedOptionId);
              let nestedPending = null as typeof pendingChoice | null;

              if (selectedOption && selectedOption.consequences.length > 0) {
                const ctx: ExecutionContext = {
                  casterId: pendingChoice.actorId,
                  tick: gameState.tick,
                  graph: gameState.graph,
                };

                // Execute each consequence — effects mutate the graph in place
                for (const consequence of selectedOption.consequences) {
                  try {
                    const result = executeEffect(consequence, ctx);
                    if (result.pendingChoice) nestedPending = result.pendingChoice;
                  } catch (err) {
                    console.error('[THR-73] Consequence effect failed:', consequence.type, err);
                  }
                }

                // Emit resolution trace for debug panel visibility
                emitTrace({
                  category: 'choice_set_player_resolved',
                  tick: gameState.tick,
                  actorId: pendingChoice.actorId,
                  choiceId,
                  selectedOptionId,
                  consequenceCount: selectedOption.consequences.length,
                  agentId: pendingChoice.actorId,
                  summary: `Player resolved choice '${choiceId}' → '${selectedOptionId}' (${selectedOption.consequences.length} consequences)`,
                });

                // Bump world version — graph was mutated in place
                touchWorld(runtime);

                // Add player-visible event to the narrative log
                setGameState(prev => ({
                  ...prev,
                  recentEvents: [
                    ...prev.recentEvents.slice(-99),
                    {
                      id: `evt_choice_resolved_${prev.tick}_${Date.now()}`,
                      tick: prev.tick,
                      type: 'choice_set_resolved' as const,
                      message: selectedOption.label
                        ? `Choice made: ${selectedOption.label}`
                        : 'Your choice has been made.',
                      significance: 0.7,
                    },
                  ],
                }));
              }

              // Queue nested choice (if a consequence produced one) or clear.
              // The central auto-pause restores the clock (THR-1608).
              setPendingChoice(nestedPending);
            }}
            onDismiss={() => {
              if (pendingChoice) {
                emitTrace({
                  category: 'choice_set_player_dismissed',
                  tick: gameState.tick,
                  actorId: pendingChoice.actorId,
                  choiceId: pendingChoice.choiceId,
                  agentId: pendingChoice.actorId,
                  summary: `Player dismissed choice '${pendingChoice.choiceId}' — no consequences fired`,
                });
              }
              setPendingChoice(null);
            }}
          />
        )}
      </AnimateMount>
    </>
  );
}
