import { useState, useEffect, useRef, useCallback } from 'react';
import type { TickEvent } from '../../../types/gameState';
import type { NotificationState, PopupItem, NotificationPreferences, ToastItem } from '../../../types/notification';
import { TOAST_DURATION_MS } from '../../../types/notification';
import type { VisibilityMap } from '../../../types/visibility';
import type { WorldGraph } from '../../../engine/graph';
import { routeNotifications, selectUnroutedEvents } from '../../../engine/notificationRouter';
import { filterEventsByVisibility } from '../../../engine/notificationVisibilityFilter';
import { groupWantAimSetOuts } from '../../../engine/wantAim';
import { buildThreadingGate } from '../../../engine/notificationThreadingGate';

// ─── Pure Helpers (exported for testing) ────────────────────────

function expireToasts(state: NotificationState, now: number): NotificationState {
  return { ...state, toasts: state.toasts.filter(t => t.expiresAt > now) };
}

function dismissAlert(state: NotificationState, id: string): NotificationState {
  return { ...state, alerts: state.alerts.filter(a => a.id !== id) };
}

function dismissToast(state: NotificationState, id: string): NotificationState {
  return { ...state, toasts: state.toasts.filter(t => t.id !== id) };
}

/**
 * THR-2194 — a grouped toast whose list the player opened stays while it is open: the
 * expiry timer would otherwise fold the list away mid-read. The prior expiry is kept on
 * `heldFrom` so `releaseToast` can give it a live one back.
 */
function holdToast(state: NotificationState, id: string): NotificationState {
  if (!state.toasts.some(t => t.id === id && t.heldFrom === undefined)) return state;
  return {
    ...state,
    toasts: state.toasts.map(t => (t.id === id ? { ...t, heldFrom: t.expiresAt, expiresAt: Infinity } : t)),
  };
}

/**
 * THR-2194 — the player folded a held toast's list: it lapses again a toast's lifetime
 * from now (a permanent-mode toast stays permanent), so a folded group never lingers as
 * the host every later burst of its kind folds into.
 */
function releaseToast(state: NotificationState, id: string, now: number): NotificationState {
  if (!state.toasts.some(t => t.id === id && t.heldFrom !== undefined)) return state;
  return {
    ...state,
    toasts: state.toasts.map(t => {
      if (t.id !== id || t.heldFrom === undefined) return t;
      const { heldFrom, ...rest } = t;
      return { ...rest, expiresAt: Math.max(heldFrom, now + TOAST_DURATION_MS) };
    }),
  };
}

function advancePopupQueue(state: NotificationState): NotificationState {
  return { ...state, popupQueue: state.popupQueue.slice(1) };
}

/**
 * THR-666/THR-667: reading a row clears the notices that were waiting on it.
 * `anchorId` is the row's node id — an agent's or a faction's.
 */
function clearEntityNotices(state: NotificationState, anchorId: string): NotificationState {
  return { ...state, entityNotices: (state.entityNotices ?? []).filter(n => n.anchorId !== anchorId) };
}

export const useNotificationsTestHelpers = {
  expireToasts,
  dismissAlert,
  dismissToast,
  holdToast,
  releaseToast,
  advancePopupQueue,
  clearEntityNotices,
};

// ─── Hook ───────────────────────────────────────────────────────

interface UseNotificationsParams {
  tickEvents: TickEvent[];
  /** Drives the toast expiry timer only. Pausing for popups is the interrupt registry's job (THR-1608). */
  running: boolean;
  visibilityMap: VisibilityMap;
  /** Notification preferences — controls which categories are shown and duration mode */
  preferences?: NotificationPreferences;
  /**
   * THR-666: world graph + ascendant, used to build the threading gate. When
   * omitted the gate is off and every event routes globally (pre-gate behaviour).
   */
  graph?: WorldGraph;
  ascendantId?: string;
}

export interface UseNotificationsReturn {
  notificationState: NotificationState;
  currentPopup: PopupItem | null;
  handleDismissToast: (id: string) => void;
  /** THR-2194: keep a toast until dismissed (a grouped toast whose list was opened). */
  handleHoldToast: (id: string) => void;
  /** THR-2194: a held toast's list was folded — it lapses again. */
  handleReleaseToast: (id: string) => void;
  handleDismissAlert: (id: string) => void;
  handleDismissPopup: () => void;
  handlePopupChoice: (effect: string) => void;
  /** Push a toast directly (bypasses tick event routing — for immediate player feedback). */
  pushToast: (toast: ToastItem) => void;
  /** THR-666/THR-667: clear the notices waiting on one thread row (agent or faction). */
  handleClearEntityNotices: (anchorId: string) => void;
}

export function useNotifications({
  tickEvents,
  running,
  visibilityMap,
  preferences,
  graph,
  ascendantId,
}: UseNotificationsParams): UseNotificationsReturn {
  const [state, setState] = useState<NotificationState>({
    toasts: [],
    alerts: [],
    popupQueue: [],
    entityNotices: [],
  });

  const prevTickEventsRef = useRef<TickEvent[]>([]);

  // The graph is mutated in place, so it is read through a ref rather than
  // tracked as an effect dependency — the gate is rebuilt per routing pass
  // instead, which is a thread scan and cheap at thread-count scale.
  const graphRef = useRef(graph);
  graphRef.current = graph;
  const ascendantIdRef = useRef(ascendantId);
  ascendantIdRef.current = ascendantId;

  // Route new tick events into notification state
  useEffect(() => {
    if (tickEvents === prevTickEventsRef.current) return;
    if (tickEvents.length === 0) {
      prevTickEventsRef.current = tickEvents;
      return;
    }
    // THR-2013: a between-tick append re-delivers the events already routed.
    const unrouted = selectUnroutedEvents(prevTickEventsRef.current, tickEvents);
    prevTickEventsRef.current = tickEvents;
    if (unrouted.length === 0) return;
    const now = Date.now();
    // THR-2291 — set-out rows are grouped after the fog filter, so a grouped row never
    // names or counts a mortal the player cannot see.
    const filtered = groupWantAimSetOuts(filterEventsByVisibility(unrouted, visibilityMap));
    const currentGraph = graphRef.current;
    const currentAscendantId = ascendantIdRef.current;
    const gate = currentGraph && currentAscendantId
      ? buildThreadingGate(currentGraph, currentAscendantId)
      : undefined;
    setState(prev => routeNotifications(filtered, prev, now, preferences, gate));
  }, [tickEvents, preferences]);

  // Toast expiry timer — pauses when sim is paused
  useEffect(() => {
    if (!running) return;
    const interval = setInterval(() => {
      setState(prev => expireToasts(prev, Date.now()));
    }, 500);
    return () => clearInterval(interval);
  }, [running]);

  // No pause path here (THR-1608): the popup channel is an entry in the
  // interrupt registry (`interruptRegistry.ts`, id `EventPopup`). It waits in
  // this queue until no other interrupt is open, and the central auto-pause
  // stops and restores the clock around it — one pause system, not two.

  const handleDismissToast = useCallback((id: string) => {
    setState(prev => dismissToast(prev, id));
  }, []);

  const handleHoldToast = useCallback((id: string) => {
    setState(prev => holdToast(prev, id));
  }, []);

  const handleReleaseToast = useCallback((id: string) => {
    setState(prev => releaseToast(prev, id, Date.now()));
  }, []);

  const pushToast = useCallback((toast: ToastItem) => {
    setState(prev => ({ ...prev, toasts: [...prev.toasts, toast] }));
  }, []);

  const handleDismissAlert = useCallback((id: string) => {
    setState(prev => dismissAlert(prev, id));
  }, []);

  const handleClearEntityNotices = useCallback((anchorId: string) => {
    setState(prev => clearEntityNotices(prev, anchorId));
  }, []);

  const handleDismissPopup = useCallback(() => {
    setState(prev => advancePopupQueue(prev));
  }, []);

  const handlePopupChoice = useCallback((_effect: string) => {
    // TODO(THR-14): dispatch effect to engine when choice resolution is implemented
    handleDismissPopup();
  }, [handleDismissPopup]);

  return {
    notificationState: state,
    currentPopup: state.popupQueue[0] ?? null,
    handleDismissToast,
    handleHoldToast,
    handleReleaseToast,
    handleDismissAlert,
    handleDismissPopup,
    handlePopupChoice,
    pushToast,
    handleClearEntityNotices,
  };
}
