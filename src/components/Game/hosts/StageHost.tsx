/**
 * StageHost — the game screen's Stage: the encounter veil and the interrupts that
 * take the screen for one moment (a followed mortal's moment card, The First's
 * journey vignette, a story beat, a premonition, a delve's emergence dilemma).
 *
 * THR-1881 (the GameView split, step c): moved out of `GameView.tsx` verbatim. The
 * props carry GameView's own names. GameView mounts this host where EncounterVeil
 * stood, after the agent sheet, the stub sheets and the attachment sheet, which stay
 * inline for now. Every surface here portals (`createPortal` in the veil, `Modal`
 * for the rest), so the mount point does not decide what is on top: each z-band is
 * its own, and between equal bands the one opened last wins, as before.
 *
 * THR-1877 (S1): the host renders by the home list. Each surface mounts only while the
 * interrupt resolution names its kind in `rendering`, through one exhaustive switch
 * over `StageHomedKind`; the resolution holds every other one (one foreground).
 *
 * THR-1895 (S3): the encounter plays on the Stage too, full layout — every step, the
 * aftermath and the watched view.
 *
 * THR-1892 (S2): a story beat plays on the Stage frame (`stage/Stage.tsx`), compact, over
 * the dimmed map with its hex lit.
 *
 * THR-1897 (S4): the last four play on the Stage too — the journey moment and the
 * undertaking moment compact, the premonition full (its options' places ringed on hover),
 * the emergence dilemma lit at its ruin. Each component renders its own `Stage`; this
 * host hands it the Stage view model. No Stage-home surface renders through `Modal`.
 */
import { Fragment, type Dispatch, type ReactNode, type RefObject, type SetStateAction } from 'react';
import type { HomedSurfaceKind, StageHomedKind } from '../../../data/homed-surfaces';
import { unplacedHomedKinds } from '../interruptRegistry';
import { HomedSurfaceFallback } from './HomedSurfaceFallback';
import { STAGE_HOST_KINDS } from './hostKinds';
import type { SphereName } from '../../../types';
import type { GameState } from '../../../types/gameState';
import type { EncounterNotification } from '../../../types/encounterVisibility';
import type { UndertakingMomentRecord } from '../../../types/strategicAction';
import type { UnifiedActionTemplate } from '../../../types/unifiedAction';
import type { WhisperNudge, CompulsionCandidate, PremonitionEvent } from '../../../types/premonition';
import { cardOfferFor, takeOfferedCard } from '../../../engine/cardDeck';
import type { CommittedOrdeal, PendingVignette } from '../../../types/journeyEngine';
import type { RefRouter } from '../../../hooks/useRefRouter';
import { WORLD_REF_KIND_BY_VISUAL_KIND } from '../../../types/worldRefAdapters';
import { resolveEmergenceDecision } from '../../../engine/ruins/delveVariant';
import type { HexMapV2Handle } from '../../HexMapV2/HexMapV2';
import { EmergenceDilemmaModal } from '../../ruins/EmergenceDilemmaModal';
import type { courtPositionToThreadTier, EncounterStageModel } from '../encounter-stage/types';
import type { FollowDescriptor } from '../FollowToggle';
import type { MomentCardModel } from '../../../engine/views/stage/momentCardModel';
import type { InterruptResolution } from '../interruptRegistry';
import type { ChapterAnswerRunHandle } from '../hooks/useChapterAnswerRun';
import { EncounterVeil } from '../EncounterVeil';
import { MomentCard } from '../MomentCard';
import { JourneyVignetteModal } from '../JourneyVignetteModal';
import { StoryBeatModal, StoryBeatStageBody } from '../StoryBeatModal';
import { isStageFrameKind } from '../../../data/stage-content';
import { Stage } from '../stage/Stage';
import { useGameScreenState } from '../frame/GameScreenState';
import type { StageVM } from '../../../engine/views/stage/stageView';
import { PremonitionModal } from '../PremonitionModal';

export interface StageHostProps {
  gameState: GameState;
  setGameState: Dispatch<SetStateAction<GameState>>;
  interruptResolution: InterruptResolution;
  /** Opens a mortal's sheet; `initialTab` picks the tab (THR-1963: the work moments open Journey). */
  openAgentSheetForId: (agentId: string, initialTab?: import('../hooks/useAgentInteraction').ProfileTabId) => void;
  // Emergence dilemma: gated on `gameState.pendingEmergenceDecision` alone.
  // Encounter veil
  tieredEncounterState: {
    agentId: string;
    threadTier: ReturnType<typeof courtPositionToThreadTier>;
    notification: Pick<EncounterNotification, 'autoResolveTick' | 'actionId'>;
  } | null;
  encounterVeilModel: EncounterStageModel | null;
  /** THR-1895 — the Stage view model for the open encounter (lit hex, place tag). */
  encounterStageVM: StageVM | null;
  /**
   * THR-1895 — which encounter is open; keys its Stage so a new one mounts fresh.
   * THR-2151 — one key per chapter, so a chapter's next beat swaps in place.
   */
  openEncounterKey: string | null;
  describeFollowFor: (agentId: string) => FollowDescriptor;
  handleToggleFollow: (agentId: string, source: 'arc_panel' | 'encounter_ui') => void;
  encounterPayingEssence: number;
  encounterPayingSphere: SphereName;
  /** THR-1976 — commits, then closes the veil or shows the answering card. */
  handleEncounterCommitAndContinue: (choiceId: string, essenceSpent: number) => void;
  handleEncounterBoost: (essenceSpent: number) => void;
  handleEncounterPeek: () => void;
  handleEncounterDisregard: () => void;
  handleEncounterMinimize: () => void;
  handleEncounterAcknowledgeAftermath: () => void;
  handleEncounterAftermathReaction: (reactionId: string) => void;
  aftermathReactionTakenId: string | null;
  aftermathReactionError: string | null;
  refRouter: RefRouter;
  handleCommitNudges: (nudgeIds: string[], _essenceCost: number) => void;
  chapterAnswer: ChapterAnswerRunHandle;
  handleChapterLetWorldTurn: () => void;
  handleChapterBackToMap: () => void;
  hexMapRef: RefObject<HexMapV2Handle>;
  // Moment card
  pendingMoment: UndertakingMomentRecord | null;
  momentCardModel: MomentCardModel | null;
  handleAcknowledgeMoment: () => void;
  handleMomentDivineAct: (templateId: string, targetAgentId: string) => { success: boolean; message: string };
  /** THR-1897 — the Stage view models of the last four Stage moments (lit hex, place tag, context line). */
  momentStageVM?: StageVM | null;
  vignetteStageVM?: StageVM | null;
  premonitionStageVM?: StageVM | null;
  emergenceStageVM?: StageVM | null;
  // Journey vignette
  activeVignette: PendingVignette | null;
  handleJourneyChoice: (choiceId: string) => void;
  /** THR-2226 — the Ordeal commits at the click (pay, roll, record) and returns the committed roll. */
  handleOrdealCommit?: (choiceId: string) => CommittedOrdeal | null;
  /** THR-2226 — the roll already committed for a vision, so a remounted Ordeal shows its result. */
  getCommittedOrdeal?: (vignetteId: string) => CommittedOrdeal | null;
  /** THR-2226 — Escape on an unrolled Ordeal sets it aside, unrolled; it returns later. */
  handleOrdealSetAside?: () => void;
  // Story beat
  activeStoryBeatId: string | null;
  activeStoryBeatTemplate: UnifiedActionTemplate | null;
  activeStoryBeatAgentName: string;
  /** THR-1892 — the Stage view model for the open story beat (lit hex, place tag, context line). */
  storyBeatStageVM: StageVM | null;
  handleStoryBeatDismiss: () => void;
  // Premonition
  activePremonition: PremonitionEvent | null;
  handleWhisperChoice: (nudge: WhisperNudge) => void;
  handleCompulsionChoice: (candidate: CompulsionCandidate) => void;
  handlePremonitionDismiss: () => void;
  // THR-1877 — a rendering Stage kind this host has no case for (only data drift).
  onHomedSurfaceSkip?: (kind: HomedSurfaceKind) => void;
  onHomedSurfaceFallback?: (kind: HomedSurfaceKind) => void;
}

export function StageHost({
  gameState,
  setGameState,
  interruptResolution,
  openAgentSheetForId,
  tieredEncounterState,
  encounterVeilModel,
  encounterStageVM,
  openEncounterKey,
  describeFollowFor,
  handleToggleFollow,
  encounterPayingEssence,
  encounterPayingSphere,
  handleEncounterCommitAndContinue,
  handleEncounterBoost,
  handleEncounterPeek,
  handleEncounterDisregard,
  handleEncounterMinimize,
  handleEncounterAcknowledgeAftermath,
  handleEncounterAftermathReaction,
  aftermathReactionTakenId,
  aftermathReactionError,
  refRouter,
  handleCommitNudges,
  chapterAnswer,
  handleChapterLetWorldTurn,
  handleChapterBackToMap,
  hexMapRef,
  pendingMoment,
  momentCardModel,
  handleAcknowledgeMoment,
  handleMomentDivineAct,
  momentStageVM,
  vignetteStageVM,
  premonitionStageVM,
  emergenceStageVM,
  activeVignette,
  handleJourneyChoice,
  handleOrdealCommit,
  getCommittedOrdeal,
  handleOrdealSetAside,
  activeStoryBeatId,
  activeStoryBeatTemplate,
  activeStoryBeatAgentName,
  storyBeatStageVM,
  handleStoryBeatDismiss,
  activePremonition,
  handleWhisperChoice,
  handleCompulsionChoice,
  handlePremonitionDismiss,
  onHomedSurfaceSkip,
  onHomedSurfaceFallback,
}: StageHostProps) {
  // THR-1895 — a name or chip clicked in the encounter opens the Inspector *over* the
  // Stage (plan THR-1877 § D7). The veil opens it through callbacks, not the Stage's
  // router context, so it marks the flag the Stage's own router would.
  const { setStage } = useGameScreenState();
  const markInspectorOverStage = () => setStage(prev => (prev.phase === 'idle' ? prev : { ...prev, inspectorOverStage: true }));
  // THR-1897 — the moment card's and the premonition's name controls: the sheet opens over
  // the Stage, as the encounter's does, never folded away under it (Law 21).
  const openSheetOverStage = (agentId: string, initialTab?: import('../hooks/useAgentInteraction').ProfileTabId) => {
    markInspectorOverStage();
    openAgentSheetForId(agentId, initialTab);
  };
  // THR-1877 — the Stage renders only the kinds the resolution names (one foreground,
  // so at most one of these), each through this exhaustive switch.
  const renders = new Set<HomedSurfaceKind>(interruptResolution.rendering);
  const renderStageSurface = (kind: StageHomedKind): ReactNode => {
    // THR-2151 — the live answering card is the encounter veil under another registry
    // id (it stops no time); the `encounter` slot renders both, so the veil keeps its
    // place in the tree when the card gives way to the step's answer.
    const rendersHere = kind === 'encounter'
      ? renders.has('encounter') || renders.has('encounter-answering')
      : renders.has(kind);
    if (!rendersHere) return null;
    switch (kind) {
    case 'encounter-answering': return null;

    // Emergence Dilemma — a delve awaits a divine decision (THR-153); on the Stage (THR-1897).
    case 'emergence-dilemma': return gameState.pendingEmergenceDecision && (
        <EmergenceDilemmaModal
          key={gameState.pendingEmergenceDecision.delveId}
          gameState={gameState}
          stageVM={emergenceStageVM}
          onResolve={(choice) => {
            setGameState(prev => ({
              ...prev,
              ...resolveEmergenceDecision(prev, choice, prev.ascendantId),
            }));
          }}
        />
      );

    // EncounterVeil — unified encounter display for all encounter types.
    // THR-1895 — it plays on the Stage, in the full layout: the veil renders its
    // columns into the panel's slots (`renderFrame`), and the Stage's own entrance
    // replaces the THR-340 handoff fade. The veil keeps its own Escape (it minimises),
    // so the Stage's is off.
    case 'encounter': return tieredEncounterState && encounterVeilModel && (
          <EncounterVeil
            open={true}
            model={encounterVeilModel}
            threadTier={tieredEncounterState.threadTier}
            // THR-1299 slice 4 — follow the encounter's subject from the veil.
            followState={describeFollowFor(tieredEncounterState.agentId)}
            onToggleFollow={(agentId) => handleToggleFollow(agentId, 'encounter_ui')}
            essence={encounterPayingEssence}
            essenceSphere={encounterPayingSphere}
            tick={gameState.tick}
            autoResolveTick={tieredEncounterState.notification.autoResolveTick}
            // THR-1976 — the handler that closes the veil or shows the answering
            // card; the bare commit left the step on screen, holding the clock.
            onIntervene={handleEncounterCommitAndContinue}
            onBoost={handleEncounterBoost}
            onPeek={handleEncounterPeek}
            onDisregard={handleEncounterDisregard}
            onMinimize={handleEncounterMinimize}
            onAcknowledgeAftermath={handleEncounterAcknowledgeAftermath}
            onAftermathReaction={handleEncounterAftermathReaction}
            // 2026-12-18: a won story offers three cards; the one taken joins the deck.
            cardOffer={cardOfferFor(gameState.pendingCardOffers, tieredEncounterState.notification?.actionId, tieredEncounterState.agentId)}
            onTakeCard={(offerId, cardId) => setGameState(prev => {
              const { taken: _taken, ...patch } = takeOfferedCard(prev, offerId, cardId);
              return { ...prev, ...patch };
            })}
            aftermathReactionTakenId={aftermathReactionTakenId}
            aftermathReactionError={aftermathReactionError}
            // THR-1477 — the veil's name opens the *character sheet*, not the
            // action drawer. `handleAgentSelect` opens ActionDrawer, which sits
            // below the veil's z-index 50 and is therefore invisible while the
            // veil holds the screen: a control that looks live and does nothing
            // (Law 21). `AgentProfileModal` mounts at MODAL_Z_ABOVE_INTERRUPT
            // (65) precisely so it can stack above an interrupt (THR-1139), so
            // the sheet opens on top and closing it returns to the encounter —
            // the veil is never unmounted, so its step, hand and essence are
            // untouched.
            //
            // It is `openAgentSheetForId`, not `openAgentProfileForId`: the
            // latter sets only the modal id, while the card the modal renders
            // is memoised on `selectedAgentId`, so on its own it shows nothing
            // (no selection) or the previously selected agent. THR-1461 is the
            // same root cause on the premonition's name control; this ticket
            // builds the primitive, that one repoints its own surfaces.
            onSelectAgent={(agentId) => {
              markInspectorOverStage();
              openAgentSheetForId(agentId);
            }}
            // THR-1490 — the veil's `visualKind` adapter. Everything the four branches
            // this replaced used to do by hand — attachment to its sheet, faction and
            // artifact to the stub modal, Area to its centre hex — the router now does
            // from one table, and it does it for every kind rather than the five anyone
            // remembered to wire.
            //
            // **Card, not sheet, and that is the point.** The detail stack mounts above
            // the veil's z-index, so a chip now opens the thing's card *over* the
            // encounter and closing it returns you to the scene. The old stub-modal
            // route was a sheet on an unrelated z-band, and the `location` arm's other
            // destination (`handleLocationClick`) changes the whole view level — under a
            // veil that is a click that looks live and does nothing, the same Law 21
            // defect THR-1477 fixed for the agent's name. The card's own footer carries
            // "open its sheet ↗" for the player who wants the whole of it.
            onSelectEntity={(entityId, kind) => {
              markInspectorOverStage();
              // THR-1670 — a spell's shared definition node is a Power, not an item:
              // open its catalog card (and codex sheet) by template id. The `attachment`
              // world card reads artifacts only, so this would render as "Unknown".
              const spellTemplateId = kind === 'attachment'
                ? gameState.graph.getNode(entityId)?.properties.spellTemplateId
                : undefined;
              if (typeof spellTemplateId === 'string') {
                refRouter.open({ kind: 'power_template', id: spellTemplateId }, 'card', { via: 'veil' });
                return;
              }
              refRouter.open(
                { kind: WORLD_REF_KIND_BY_VISUAL_KIND[kind], id: entityId },
                'card',
                { via: 'veil' },
              );
            }}
            onCommitNudges={handleCommitNudges}
            // THR-1812 — after a commit on a paused clock the veil is the answering card.
            answering={chapterAnswer.answering ?? undefined}
            onLetWorldTurn={handleChapterLetWorldTurn}
            onBackToMap={handleChapterBackToMap}
            onShowOnMap={(col, row) => hexMapRef.current?.focusOn({ col, row })}
            // THR-2100 — the Stage's one face, in the veil's left column.
            subjectVisual={encounterStageVM?.subjectVisual ?? null}
            renderFrame={isStageFrameKind('encounter') && encounterStageVM ? ({ label, left, right, onWheel }) => (
              <Stage
                key={openEncounterKey ?? 'encounter'}
                kind="encounter"
                vm={encounterStageVM}
                label={label}
                onEscape={handleEncounterMinimize}
                closeOnEscape={false}
                holdLineShowsOnMap
                ground="var(--veil-void)"
                tick={gameState.tick}
                // A wheel over the art or the cast scrolls the right column (THR-1856).
                left={left && <div onWheel={onWheel} style={{ display: 'contents' }}>{left}</div>}
                right={right}
              />
            ) : undefined}
          />
      );

    // Moment card — a followed mortal's undertaking said something (THR-1299 slice 3).
    // Render-gated on the other interrupts so it waits behind an encounter rather
    // than stacking on it; the slot survives, the card returns when the veil closes.
    case 'undertaking-moment': return pendingMoment && momentCardModel && (
        <MomentCard
          key={pendingMoment.id}
          open={true}
          model={momentCardModel}
          graph={gameState.graph}
          stageVM={momentStageVM}
          tick={gameState.tick}
          onAcknowledge={handleAcknowledgeMoment}
          // THR-1500 — a moment arrives for a *followed* mortal, which is exactly
          // the case where the selection is someone else. Same root cause as the
          // premonition's name control (THR-1461), same primitive.
          // THR-1897 — on the Stage, the sheet opens in the Inspector over it (§ D7).
          onSelectAgent={openSheetOverStage}
          // THR-1963 — "See the work" opens the same sheet on its Journey tab.
          onSeeWork={(agentId) => openSheetOverStage(agentId, 'journey')}
          onDivineAct={handleMomentDivineAct}
        />
      );

    // Journey vignette modal (auto-interrupt for The First)
    case 'journey-vignette': return activeVignette && (
        <JourneyVignetteModal
          key={activeVignette.id}
          open={true}
          essenceAvailable={encounterPayingEssence}
          payingSphere={encounterPayingSphere}
          onOrdealCommit={handleOrdealCommit}
          committedOrdeal={getCommittedOrdeal?.(activeVignette.id) ?? null}
          onSetAside={handleOrdealSetAside}
          stageVM={vignetteStageVM}
          tick={gameState.tick}
          onClose={() => {
            // Dismissing = step back choice (withdrawn)
            const fallbackChoice = activeVignette.data.choices.find(c => c.effects.interventionType === 'withdrawn');
            if (fallbackChoice) {
              handleJourneyChoice(fallbackChoice.id);
            } else {
              // No withdrawn choice available — just dismiss
              setGameState(prev => ({
                ...prev,
                pendingVignettes: (prev.pendingVignettes ?? []).filter(v => v.id !== activeVignette.id),
              }));
            }
          }}
          onChoice={handleJourneyChoice}
          vignette={activeVignette.data}
        />
      );

    // Story beat (pacing governor) — on the Stage, compact (THR-1892), while
    // `STAGE_FRAME_KINDS` lists it; otherwise its dialog, as before.
    case 'story-beat': return activeStoryBeatId && activeStoryBeatTemplate && (!isStageFrameKind('story-beat') || !storyBeatStageVM ? (
        <StoryBeatModal
          open={true}
          onDismiss={handleStoryBeatDismiss}
          template={activeStoryBeatTemplate}
          agentName={activeStoryBeatAgentName}
        />
      ) : (
        <Stage
          key={activeStoryBeatId}
          kind="story-beat"
          vm={storyBeatStageVM}
          label={`Story beat: ${activeStoryBeatTemplate.name}`}
          onEscape={handleStoryBeatDismiss}
          tick={gameState.tick}
          right={(
            <StoryBeatStageBody
              template={activeStoryBeatTemplate}
              contextLine={storyBeatStageVM.contextLine}
              subjectVisual={storyBeatStageVM.subjectVisual}
              agentName={activeStoryBeatAgentName}
              onDismiss={handleStoryBeatDismiss}
            />
          )}
        />
      ));

    // Divine Premonition modal (Whisper / Compulsion)
    case 'premonition': return activePremonition && (
        <PremonitionModal
          open={true}
          key={activePremonition.id}
          premonition={activePremonition}
          essencePool={gameState.essencePool}
          stageVM={premonitionStageVM}
          tick={gameState.tick}
          graph={gameState.graph}
          tooltipContext={{
            graph: gameState.graph,
            familiarityMap: gameState.familiarityMap,
            ascendantId: gameState.ascendantId,
          }}
          onWhisperChoice={handleWhisperChoice}
          onCompulsionChoice={handleCompulsionChoice}
          // Opens the mortal's sheet *over* the premonition (THR-1139). The
          // premonition stays mounted and choosable underneath — this is a
          // context lookup, not a dismissal.
          //
          // THR-1461: `openAgentSheetForId`, the primitive THR-1477 built for the
          // veil, not `openAgentProfileForId`. The latter sets only the modal id
          // while the card it renders is memoised on `selectedAgentId`, so it
          // opened the *previously selected* mortal's sheet under the subject's id
          // — Kael's whisper opening Thorne's profile (Laws 1 and 33). The modal now
          // names its own subject, so the opener is passed by reference and there is
          // no closure here left to name the wrong one.
          //
          // Deliberately not `refRouter.open({ kind: 'actor' }, 'sheet')`: the
          // router's agent arm is `handleAgentSelect`, which opens the ActionDrawer
          // at z 40 — invisible beneath this modal at z 60, a Law 21 dead click.
          // A caller behind a full-screen interrupt wants the sheet on top, which
          // is the distinction `openAgentSheetForId` exists to draw.
          // THR-1897 — on the Stage, the sheet opens in the Inspector over it (§ D7).
          onViewAgent={openSheetOverStage}
          onDismiss={handlePremonitionDismiss}
        />
      );

    default: {
      const unplaced: never = kind;
      return unplaced;
    }
    }
  };

  return (
    <>
      {STAGE_HOST_KINDS.map(kind => <Fragment key={kind}>{renderStageSurface(kind)}</Fragment>)}
      {onHomedSurfaceSkip && unplacedHomedKinds(interruptResolution.rendering, 'stage', STAGE_HOST_KINDS).map(kind => (
        <HomedSurfaceFallback key={kind} kind={kind} onContinue={onHomedSurfaceSkip} onFallback={onHomedSurfaceFallback} />
      ))}
    </>
  );
}
