import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { UnifiedAction } from '../../../types/unifiedAction';
import type { EncounterNotification } from '../../../types/encounterVisibility';
import type { InterruptAutoPauseHandle } from './useInterruptAutoPause';
import { ANSWER_RUN_HANDS_THE_CLOCK_BACK } from '../../../data/world-clock-content';
import { shouldAutoOpenEncounterNotification } from '../encounterNotificationRuntime';
import {
  CHAPTER_ANSWER_DROPPED_TOAST,
  CHAPTER_ANSWER_PAUSED_STATUS,
  CHAPTER_ANSWER_RUN_MAX_TICKS,
  CHAPTER_ANSWER_TIMEOUT_TOAST,
  CHAPTER_ANSWER_TURNING_STATUS,
  chapterAnswerText,
} from '../../../data/nudge-stage-content';

/**
 * THR-1812 — a chapter step committed on a paused clock answers on screen.
 *
 * A step resolves only when world time passes, so a commit made while the
 * player had paused used to close the veil onto a silent, paused map. This hook
 * holds the one piece of state that fixes it, in four phases:
 *
 * - `answering_card` — the veil stays up after the commit and says the answer
 *   waits on world time (GameView renders it; the veil still holds the clock).
 * - `running` — *Let the world turn*: the clock runs through the ordinary run
 *   loop until this step answers. When the answer's veil opens the hold's saved
 *   state is set to paused (`pauseIfHeld`), so the god who paused stays paused.
 * - `waiting` — *Back to the map*, or the player paused mid-run: the clock
 *   stays where the player put it and the TIME readout names what is pending.
 * - `answering_live` — THR-2151: the same card after a commit on a *running*
 *   clock. The veil registers as `EncounterVeilAnswering`, which stops no time, so
 *   the world turns underneath it; when the step answers, its next beat or
 *   Aftermath opens in the card's place (`open_answer`). No *Let the world turn*.
 * - `none`.
 *
 * No forced resume (rulebook §3, 2026-09-27): the run starts through the hold's
 * existing `runIfHeld()` (THR-1716) or a plain `setRunning(true)`, and ends
 * through `pauseIfHeld()` (THR-1711) or `setRunning(false)`.
 */

export type ChapterAnswerPhase = 'none' | 'answering_card' | 'answering_live' | 'running' | 'waiting';

/** What the player committed and where its answer will come from. */
export interface ChapterAnswerTarget {
  actionId: string;
  stepIndex: number;
  /** The committed step's notification — the answer is any *other* pending one for the action. */
  notificationId: string;
  /** The chapter's display name (veil title); `null` renders "this chapter". */
  chapterName: string | null;
  /** "Played: …." / "Stayed silent." */
  choiceLine: string;
}

export interface ChapterAnswerRecord extends ChapterAnswerTarget {
  phase: Exclude<ChapterAnswerPhase, 'none'>;
  /** Tick *Let the world turn* was pressed (or the live card shown); `null` outside a run. */
  startedAtTick: number | null;
  /** The clock was seen moving during this run — a later stop is the player's. */
  sawRunning: boolean;
}

/** `__DEBUG.getChapterAnswer()` — mirrors `DebugChapterAnswer` in debug-bridge.d.ts. */
export interface DebugChapterAnswer {
  state: ChapterAnswerPhase;
  actionId: string | null;
  stepIndex: number | null;
  chapterName: string | null;
  ticksRun: number;
}

/**
 * Ticks an answered step may wait, clock running, for its pending beat to open
 * before the run gives up and stops the clock. The auto-open scan opens it
 * within one tick of the suppression window; anything longer means another
 * surface is in the way, and the thread badge is the recovery route (Law 39).
 */
export const CHAPTER_ANSWER_OPEN_GRACE_TICKS = 2;

/**
 * THR-2222 — ticks an answered step may wait for its answer beat to be posted
 * before the run calls the answer dropped. The engine resolves the step on one
 * tick and posts its next beat or Aftermath on a later one, so a run that
 * looked only on the resolving tick toasted "ended without an answer" over an
 * answer that was about to appear.
 */
export const CHAPTER_ANSWER_DROP_GRACE_TICKS = 2;

export interface ChapterAnswerInputs {
  unifiedActions: readonly UnifiedAction[];
  encounterNotifications: readonly EncounterNotification[];
  tick: number;
  running: boolean;
  /** A tiered encounter veil is on screen. */
  veilOpen: boolean;
  /** The interrupt hold's saved state (`heldRunning`); `null` while nothing holds the clock. */
  heldRunning: boolean | null;
  /**
   * THR-2151 — while the live card is up, some other surface holds the clock (an arrival
   * held behind the card, a surface the player opened). Optional: absent = false.
   */
  heldElsewhere?: boolean;
}

export type ChapterAnswerEffect =
  | { kind: 'pause_if_held' }
  /** THR-2151 — open the step's answer beat in the live card's place. */
  | { kind: 'open_answer'; notificationId: string }
  /** THR-2151 — the live card ends with no answer to open: close the veil. */
  | { kind: 'close_card' }
  | { kind: 'stop_clock' }
  | { kind: 'toast'; message: string };

export interface ChapterAnswerStep {
  record: ChapterAnswerRecord | null;
  effects: ChapterAnswerEffect[];
  /** Tick the step was first seen answered during a run (grace bookkeeping). */
  answeredAtTick: number | null;
}

/** The committed step has moved on: next step, resolved, or the action is gone. */
export function isChapterStepAnswered(
  actions: readonly UnifiedAction[],
  target: Pick<ChapterAnswerTarget, 'actionId' | 'stepIndex'>,
): boolean {
  const action = actions.find(a => a.actionId === target.actionId);
  return !action || action.resolved || action.currentStep !== target.stepIndex;
}

/**
 * A beat for this action, other than the committed one, that the auto-open scan
 * will open by itself. The scan's own predicate decides: a *Lives on* thread's
 * beat carries an `autoResolveTick` and never auto-opens, so it is not an
 * answer on screen — the run ends with the dropped toast instead of a silent
 * stop (review gate, THR-1812).
 *
 * Only the *answer* counts: the action's aftermath, or the beat for the step
 * the action now stands on, past the committed one. Nothing marks a spent step
 * notification resolved (`encounterNotificationRuntime.ts`), so the earlier
 * steps' records are still "unresolved" and must not read as pending.
 */
export function hasPendingAnswerBeat(
  notifications: readonly EncounterNotification[],
  target: Pick<ChapterAnswerTarget, 'actionId' | 'notificationId' | 'stepIndex'>,
  actions: readonly UnifiedAction[],
): boolean {
  return findPendingAnswerBeat(notifications, target, actions) !== undefined;
}

/** THR-2151 — the pending answer beat itself (see `hasPendingAnswerBeat`), first in list order. */
export function findPendingAnswerBeat(
  notifications: readonly EncounterNotification[],
  target: Pick<ChapterAnswerTarget, 'actionId' | 'notificationId' | 'stepIndex'>,
  actions: readonly UnifiedAction[],
): EncounterNotification | undefined {
  const action = actions.find(a => a.actionId === target.actionId);
  return notifications.find(n => {
    if (n.actionId !== target.actionId || n.id === target.notificationId) return false;
    if (!shouldAutoOpenEncounterNotification(n)) return false;
    if (n.kind === 'aftermath') return true;
    return Boolean(action)
      && !action!.resolved
      && n.stepIndex === action!.currentStep
      && n.stepIndex > target.stepIndex;
  });
}

/**
 * THR-2222 — this chapter's answer reached the player by another route, so a
 * missing auto-open beat is not a dropped answer: the Aftermath (already read on
 * the veil, so marked resolved, or posted as a record), or a *Lives on* beat for a
 * later step (it carries an `autoResolveTick` and never auto-opens, but it is on
 * the thread). A moveless beat is a record of a step playing out, not the answer.
 */
export function isAnswerDeliveredElsewhere(
  notifications: readonly EncounterNotification[],
  target: Pick<ChapterAnswerTarget, 'actionId' | 'notificationId' | 'stepIndex'>,
): boolean {
  return notifications.some(n =>
    n.actionId === target.actionId
    && n.id !== target.notificationId
    && n.noPlayerMove !== true
    && (n.kind === 'aftermath' || (typeof n.stepIndex === 'number' && n.stepIndex > target.stepIndex)));
}

/**
 * THR-2140 — the action is playing out a step that offers the player no move
 * (its beat posted `noPlayerMove`), past the committed one. That beat never
 * opens, but the chapter is still live: its answer is the next move-bearing
 * beat or the aftermath, so the run keeps going rather than reading "ended
 * without an answer".
 */
export function isPlayingOutMovelessStep(
  notifications: readonly EncounterNotification[],
  target: Pick<ChapterAnswerTarget, 'actionId' | 'stepIndex'>,
  actions: readonly UnifiedAction[],
): boolean {
  const action = actions.find(a => a.actionId === target.actionId);
  if (!action || action.resolved || action.currentStep <= target.stepIndex) return false;
  return notifications.some(n =>
    n.actionId === target.actionId
    && n.noPlayerMove === true
    && n.stepIndex === action.currentStep);
}

/**
 * One pure step of the state machine — the hook's whole decision, so it can be
 * read and tested without React. Effects are applied by the hook in order.
 */
export function stepChapterAnswer(
  record: ChapterAnswerRecord | null,
  inputs: ChapterAnswerInputs,
  answeredAtTick: number | null,
): ChapterAnswerStep {
  const none = (effects: ChapterAnswerEffect[]): ChapterAnswerStep => ({ record: null, effects, answeredAtTick: null });
  const keep = (next: ChapterAnswerRecord, at: number | null = answeredAtTick): ChapterAnswerStep => ({ record: next, effects: [], answeredAtTick: at });
  if (!record) return { record: null, effects: [], answeredAtTick: null };

  const dropped: ChapterAnswerEffect = {
    kind: 'toast',
    message: chapterAnswerText(CHAPTER_ANSWER_DROPPED_TOAST, record.chapterName),
  };

  // THR-2222 — the step answered and no beat will auto-open. An answer delivered
  // another way ends the record quietly; otherwise wait out the grace window for
  // the answer beat to be posted, and only then call it dropped.
  const answeredWithoutBeat = (endEffects: ChapterAnswerEffect[], current: ChapterAnswerRecord): ChapterAnswerStep => {
    if (isAnswerDeliveredElsewhere(inputs.encounterNotifications, record)) return none(endEffects);
    const at = answeredAtTick ?? inputs.tick;
    if (inputs.tick - at >= CHAPTER_ANSWER_DROP_GRACE_TICKS) return none([...endEffects, dropped]);
    return keep(current, at);
  };

  switch (record.phase) {
    case 'answering_card':
      // The card is the veil. Closed by any route other than its own two
      // controls, the answer is still pending — say so on the readout.
      return inputs.veilOpen ? keep(record) : keep({ ...record, phase: 'waiting' });

    case 'answering_live': {
      // THR-2151 — the card is the veil, and the clock runs under it. Closed by
      // *Back to the map* (or any other route), the answer arrives as an
      // ordinary beat: a waiting answer, as on the paused path (D4).
      if (!inputs.veilOpen) return keep({ ...record, phase: 'waiting', startedAtTick: null });
      if (
        isChapterStepAnswered(inputs.unifiedActions, record)
        && !isPlayingOutMovelessStep(inputs.encounterNotifications, record, inputs.unifiedActions)
      ) {
        // D2 — the answer opens in the card's place, before anything else (D3).
        const beat = findPendingAnswerBeat(inputs.encounterNotifications, record, inputs.unifiedActions);
        if (beat) return none([{ kind: 'open_answer', notificationId: beat.id }]);
        return answeredWithoutBeat([{ kind: 'close_card' }], record);
      }
      // The live card stops no time and cannot share the screen with anything that
      // does. An arrival held behind it (premonition, vignette, story beat, moment) or a
      // surface the player opened would hold the clock under a card that says the world
      // turns: the step could never answer, and a premonition expires a few ticks after
      // it is showable. So the card yields as any veil does — the answer waits and
      // arrives as an ordinary beat (plan D4, fail-soft table). Checked after the answer,
      // so an answer that is ready opens first and the arrival waits behind it (D3).
      if (inputs.heldElsewhere) {
        return { record: { ...record, phase: 'waiting', startedAtTick: null }, effects: [{ kind: 'close_card' }], answeredAtTick: null };
      }
      // D5 — bounded by the run's cap; a player pause stops the count with the clock.
      const ticksLive = record.startedAtTick === null ? 0 : inputs.tick - record.startedAtTick;
      if (ticksLive >= CHAPTER_ANSWER_RUN_MAX_TICKS) {
        return none([
          { kind: 'close_card' },
          { kind: 'toast', message: chapterAnswerText(CHAPTER_ANSWER_TIMEOUT_TOAST, record.chapterName) },
        ]);
      }
      return keep(record);
    }

    case 'waiting': {
      if (!isChapterStepAnswered(inputs.unifiedActions, record)) return keep(record);
      if (isPlayingOutMovelessStep(inputs.encounterNotifications, record, inputs.unifiedActions)) return keep(record);
      // The answer opened (or will open) by itself; a veil records the paused
      // clock as its return state, so nothing more to do.
      if (inputs.veilOpen || hasPendingAnswerBeat(inputs.encounterNotifications, record, inputs.unifiedActions)) return none([]);
      return answeredWithoutBeat([], record);
    }

    case 'running': {
      const sawRunning = record.sawRunning || inputs.running || inputs.heldRunning === true;
      const current = sawRunning === record.sawRunning ? record : { ...record, sawRunning };

      // THR-2140 — a moveless step playing out is not yet the answer: the run
      // carries on exactly as before the step advanced (a player pause still
      // turns it into a waiting answer; the max-ticks bound still applies).
      if (
        isChapterStepAnswered(inputs.unifiedActions, record)
        && !isPlayingOutMovelessStep(inputs.encounterNotifications, record, inputs.unifiedActions)
      ) {
        // The answer's veil is up: its hold saved "running" — make it paused.
        if (inputs.veilOpen) return none([{ kind: 'pause_if_held' }]);
        // Some other interrupt holds the clock: stop it there; the beat opens
        // when that surface closes, as today.
        if (inputs.heldRunning !== null) return none([{ kind: 'pause_if_held' }]);
        if (hasPendingAnswerBeat(inputs.encounterNotifications, record, inputs.unifiedActions)) {
          const at = answeredAtTick ?? inputs.tick;
          if (inputs.tick - at >= CHAPTER_ANSWER_OPEN_GRACE_TICKS) return none([{ kind: 'stop_clock' }]);
          return keep(current, at);
        }
        return answeredWithoutBeat([{ kind: 'stop_clock' }], current);
      }

      // The player took the clock back: Pause on the map, or a pause pressed
      // inside another interrupt's hold. The run becomes a waiting answer.
      if (sawRunning && ((!inputs.running && inputs.heldRunning === null) || inputs.heldRunning === false)) {
        return keep({ ...current, phase: 'waiting', startedAtTick: null });
      }

      const ticksRun = record.startedAtTick === null ? 0 : inputs.tick - record.startedAtTick;
      if (ticksRun >= CHAPTER_ANSWER_RUN_MAX_TICKS) {
        return none([
          { kind: 'stop_clock' },
          { kind: 'toast', message: chapterAnswerText(CHAPTER_ANSWER_TIMEOUT_TOAST, record.chapterName) },
        ]);
      }
      return keep(current);
    }
  }
}

/** The TIME readout's status text for this record, or `undefined` for the usual one. */
export function chapterAnswerStatus(record: ChapterAnswerRecord | null, running: boolean): string | undefined {
  if (!record) return undefined;
  if ((record.phase === 'running' || record.phase === 'answering_live') && running) {
    return chapterAnswerText(CHAPTER_ANSWER_TURNING_STATUS, record.chapterName);
  }
  if ((record.phase === 'waiting' || record.phase === 'answering_live') && !running) return chapterAnswerText(CHAPTER_ANSWER_PAUSED_STATUS, record.chapterName);
  return undefined;
}

export interface UseChapterAnswerRunParams extends ChapterAnswerInputs {
  hold: Pick<InterruptAutoPauseHandle, 'pauseIfHeld' | 'runIfHeld'>;
  setRunning: (running: boolean) => void;
  pushToast: (message: string) => void;
  /**
   * THR-2151 — open a pending answer beat in place; `false` when it declines (the
   * auto-open scan opens it on its next pass, the thread badge is the recovery route).
   */
  openAnswer?: (notificationId: string) => boolean;
  /** THR-2151 — close the live card's veil (no answer to open). */
  closeVeil?: () => void;
}

export interface ChapterAnswerRunHandle {
  /** The current record; `null` when nothing is pending. */
  record: ChapterAnswerRecord | null;
  /** The answering card's model while the card is up. */
  answering: { choiceLine: string; live?: boolean } | null;
  /** A commit on a paused clock: keep the veil up as the answering card. */
  showCard: (target: ChapterAnswerTarget) => void;
  /** THR-2151 — a commit on a running clock: keep the veil up as the live card. */
  showLiveCard: (target: ChapterAnswerTarget) => void;
  /** *Let the world turn* — call while the veil still holds the clock, then close it. */
  letWorldTurn: () => void;
  /** *Back to the map* — the answer waits; close the veil. */
  backToMap: () => void;
  /** TIME readout override, or `undefined`. */
  answerStatus: string | undefined;
  getDebugState: () => DebugChapterAnswer;
}

export function useChapterAnswerRun(params: UseChapterAnswerRunParams): ChapterAnswerRunHandle {
  const {
    unifiedActions, encounterNotifications, tick, running, veilOpen, heldRunning, hold, setRunning, pushToast,
    openAnswer, closeVeil, heldElsewhere = false,
  } = params;
  const [record, setRecord] = useState<ChapterAnswerRecord | null>(null);
  const answeredAtRef = useRef<number | null>(null);
  /**
   * The clock this run started is owed back once its answer is read: `armed` when the run
   * stopped the clock for an answer beat that has yet to open, `held` once a surface holds it.
   */
  const handBackRef = useRef<'armed' | 'held' | null>(null);
  const tickRef = useRef(tick);
  tickRef.current = tick;

  const showCard = useCallback((target: ChapterAnswerTarget) => {
    answeredAtRef.current = null;
    setRecord({ ...target, phase: 'answering_card', startedAtTick: null, sawRunning: false });
  }, []);

  const showLiveCard = useCallback((target: ChapterAnswerTarget) => {
    answeredAtRef.current = null;
    setRecord({ ...target, phase: 'answering_live', startedAtTick: tickRef.current, sawRunning: true });
  }, []);

  const letWorldTurn = useCallback(() => {
    // While the veil holds the clock, set the state it returns to; closing the
    // veil then runs it. With no hold (never expected here), just run.
    if (!hold.runIfHeld()) setRunning(true);
    handBackRef.current = null;
    answeredAtRef.current = null;
    setRecord(prev => prev && { ...prev, phase: 'running', startedAtTick: tickRef.current, sawRunning: false });
  }, [hold, setRunning]);

  const backToMap = useCallback(() => {
    setRecord(prev => prev && { ...prev, phase: 'waiting', startedAtTick: null });
  }, []);

  useEffect(() => {
    if (!record) return;
    const step = stepChapterAnswer(
      record,
      { unifiedActions, encounterNotifications, tick, running, veilOpen, heldRunning, heldElsewhere },
      answeredAtRef.current,
    );
    answeredAtRef.current = step.answeredAtTick;
    if (ANSWER_RUN_HANDS_THE_CLOCK_BACK && record.phase === 'running' && step.record === null) {
      // Only an answer that will be read on a surface hands the clock back; a run that
      // timed out, or an answer nothing will show, leaves it standing as before.
      const paused = step.effects.some(e => e.kind === 'pause_if_held');
      const stoppedForBeat = step.effects.length === 1 && step.effects[0].kind === 'stop_clock'
        && hasPendingAnswerBeat(encounterNotifications, record, unifiedActions);
      // A next step is a new decision with its own *Let the world turn*; only the story's
      // end (its aftermath) is something read and done with.
      const live = unifiedActions.find(a => a.actionId === record.actionId);
      const ended = !live || live.resolved === true;
      handBackRef.current = !ended ? null : paused ? 'held' : stoppedForBeat ? 'armed' : null;
    }
    for (const effect of step.effects) {
      if (effect.kind === 'pause_if_held') {
        if (!hold.pauseIfHeld()) setRunning(false);
      } else if (effect.kind === 'stop_clock') {
        if (!hold.pauseIfHeld()) setRunning(false);
      } else if (effect.kind === 'open_answer') {
        // A declined open must not leave the spent step on screen.
        if (!openAnswer?.(effect.notificationId)) closeVeil?.();
      } else if (effect.kind === 'close_card') {
        closeVeil?.();
      } else {
        pushToast(effect.message);
      }
    }
    if (step.record !== record) setRecord(step.record);
  }, [record, unifiedActions, encounterNotifications, tick, running, veilOpen, heldRunning, heldElsewhere, hold, setRunning, pushToast, openAnswer, closeVeil]);

  // The player pressed *Let the world turn*, the run stopped the clock to show the answer,
  // and the answer has been read: time goes on. Before, the map stood still with no reason
  // after every story played this way (agent round 19). A clock the player set going or
  // stopped meanwhile is theirs: running ends the debt, and so does a new run.
  useEffect(() => {
    if (handBackRef.current === null) return;
    if (running) { handBackRef.current = null; return; }
    if (heldRunning !== null) {
      // The player pressed play inside the hold: the clock is theirs again.
      handBackRef.current = heldRunning ? null : 'held';
      return;
    }
    if (handBackRef.current !== 'held' || record !== null) return;
    handBackRef.current = null;
    setRunning(true);
  }, [running, heldRunning, record, setRunning]);

  const phase: ChapterAnswerPhase = record?.phase ?? 'none';
  const loggedPhaseRef = useRef<ChapterAnswerPhase>('none');
  useEffect(() => {
    if (!import.meta.env.DEV || loggedPhaseRef.current === phase) return;
    loggedPhaseRef.current = phase;
    console.debug('[chapter-answer]', phase, record?.actionId ?? null, record?.stepIndex ?? null);
    // Logged on phase changes only; the ids ride along for context.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const getDebugState = useCallback((): DebugChapterAnswer => ({
    state: record?.phase ?? 'none',
    actionId: record?.actionId ?? null,
    stepIndex: record?.stepIndex ?? null,
    chapterName: record?.chapterName ?? null,
    ticksRun: (record?.phase === 'running' || record?.phase === 'answering_live') && record.startedAtTick !== null
      ? Math.max(0, tickRef.current - record.startedAtTick)
      : 0,
  }), [record]);

  const answering = useMemo(
    () => (record?.phase === 'answering_card'
      ? { choiceLine: record.choiceLine }
      : record?.phase === 'answering_live' ? { choiceLine: record.choiceLine, live: true } : null),
    [record],
  );

  return {
    record,
    answering,
    showCard,
    showLiveCard,
    letWorldTurn,
    backToMap,
    answerStatus: chapterAnswerStatus(record, running),
    getDebugState,
  };
}
