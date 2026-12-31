/**
 * THR-1809 — when a ready opening gift may open on screen.
 *
 * The opening's spine gifts (beats 1–4, THR-1647) become due one tick after a player
 * act — usually a cast, i.e. the very click the player just made. Before this module
 * a pending gift mounted its modal on the next render, so round-3 cold testers who
 * clicked Observe, Cast, the Chapter Ledger or a profile got a gift instead (THR-1805).
 *
 * Readiness, spacing and order are the engine's and unchanged. This decides only when
 * the React modal enters (`beatEntered`, UI state): never over a surface the player
 * opened, never within `GIFT_QUIET_AFTER_INPUT_MS` of a click or key press, never over
 * another interrupt. While held, the offer pill shows "A gift waits" and opens it on a
 * click. Pure; GameView supplies the inputs.
 *
 * THR-1853 — a quiet moment was not enough. Warm round-2 testers click every 7–10 s,
 * so a gift that entered 2 s after the last click took the next one. A held spine gift
 * now opens only on a pill click or at a resume boundary: the instant the interrupt in
 * front of it closes, when the player's attention is already on a modal and the click
 * that closed it is spent. Between boundaries it waits behind the pill.
 *
 * Plan: Docs/plans/2026-10-10-thr-1805-gift-waits-its-turn.md
 */
import {
  ARRIVAL_HOLD_EXEMPT_SURFACES,
  GIFT_HOLD_EXEMPT_BEAT_IDS,
  GIFT_HOLD_SURFACES,
  GIFT_QUIET_AFTER_INPUT_MS,
  isSpineBeatId,
} from '../../data/ascendant-beat-content';
import { isLessonBeatId } from '../../data/lessons-content';

export interface GiftDeliveryInput {
  pendingBeatId: string | null;
  /** `isSpineBeatId(pendingBeatId)`. Pool beats never auto-enter; they keep their pill. */
  isSpine: boolean;
  /** Beat 0 (`GIFT_HOLD_EXEMPT_BEAT_IDS`) ignores the surface and recent-input holds. */
  isArrivalBeat: boolean;
  /** `interruptsSuppressed` (debug `suppressBeats`). */
  suppressed: boolean;
  /** A journey vignette is pending (THR-1744): two held decisions open one at a time. */
  journeyVignettePending: boolean;
  /** `interruptResolution.open` minus `AscendantBeatModal` and the player surfaces. */
  otherInterruptsOpen: readonly string[];
  /** From {@link openPlayerSurfaces}. */
  playerSurfacesOpen: readonly string[];
  msSinceLastInput: number;
  /**
   * THR-1853 — another interrupt closed under `GIFT_RESUME_BOUNDARY_WINDOW_MS` ago, so
   * the clock would resume now. Optional: absent = false (the gift waits for its pill).
   */
  atResumeBoundary?: boolean;
  /**
   * THR-2259 — the player has a card armed and is aiming it. A gift never takes the
   * cast the player is in the middle of. Optional: absent = no card armed.
   */
  cardArmed?: boolean;
}

export type GiftHoldReason =
  | 'player_surface'
  | 'recent_input'
  | 'interrupt'
  | 'vignette'
  | 'suppressed'
  /** THR-1853 — no interrupt has just closed; the gift waits for its pill or the next boundary. */
  | 'awaiting_boundary'
  /** THR-2259 — a card is armed; the gift waits until it is cast or set down. */
  | 'card_armed';

export interface GiftDelivery {
  /** The modal may enter now. */
  enter: boolean;
  /** Why it may not; empty when it enters or nothing is pending. */
  heldBy: GiftHoldReason[];
  /** Which player surfaces hold it (members of `GIFT_HOLD_SURFACES` only). */
  heldBySurfaces: string[];
  /** Re-evaluate after this long when the only hold is recent input; otherwise null. */
  recheckInMs: number | null;
}

const NOT_DUE: GiftDelivery = { enter: false, heldBy: [], heldBySurfaces: [], recheckInMs: null };

export function resolveGiftDelivery(input: GiftDeliveryInput): GiftDelivery {
  // Nothing pending, or a pool beat: nothing to auto-enter (pool beats wait behind the pill).
  if (!input.pendingBeatId || !input.isSpine) return NOT_DUE;

  const heldBy: GiftHoldReason[] = [];
  if (input.suppressed) heldBy.push('suppressed');
  if (input.journeyVignettePending) heldBy.push('vignette');
  if (input.otherInterruptsOpen.length > 0) heldBy.push('interrupt');

  // Fail-soft: an unknown id never holds — only listed surfaces do.
  const heldBySurfaces = input.isArrivalBeat
    ? []
    : input.playerSurfacesOpen.filter(id => GIFT_HOLD_SURFACES.includes(id));
  if (heldBySurfaces.length > 0) heldBy.push('player_surface');
  if (input.cardArmed === true && !input.isArrivalBeat) heldBy.push('card_armed');

  // At a resume boundary the click that closed the interrupt is spent: it never holds.
  const atBoundary = input.atResumeBoundary === true;
  if (!input.isArrivalBeat && !atBoundary) heldBy.push('awaiting_boundary');
  const quietLeft = GIFT_QUIET_AFTER_INPUT_MS - Math.max(0, input.msSinceLastInput);
  const recentInput = !input.isArrivalBeat && !atBoundary && quietLeft > 0;
  if (recentInput) heldBy.push('recent_input');

  return {
    enter: heldBy.length === 0,
    heldBy,
    heldBySurfaces,
    recheckInMs: recentInput && heldBy.length === 1 ? quietLeft : null,
  };
}

/** The registry id of the live answering card (`homed-surfaces.ts`, THR-2151). */
export const ANSWERING_CARD_SURFACE_ID = 'EncounterVeilAnswering';

/**
 * THR-2259 — the interrupts that hold a gift. `open` lists only surfaces that stop time,
 * so the live answering card (`encounter-answering`, `stopsTime: false`) was missing:
 * on Play the chapter's veil turned into the answering card, the list emptied, and that
 * read as a resume boundary, so a due gift (the Seat) entered over the chapter's answer.
 * The answering card counts here while it renders. The step from `encounter` to
 * `encounter-answering` then keeps the list non-empty, so it is no boundary; the
 * boundary comes when the chapter's Aftermath closes. The ledger and the court are
 * reported as player surfaces instead, and the gift's own modal never holds itself.
 */
export function giftHoldingInterrupts(
  open: readonly string[],
  rendering: readonly string[],
): string[] {
  const held = open.filter(id => id !== 'AscendantBeatModal' && !PLAYER_SURFACE_INTERRUPT_IDS.includes(id));
  if (rendering.includes('encounter-answering') && !held.includes(ANSWERING_CARD_SURFACE_ID)) {
    held.push(ANSWERING_CARD_SURFACE_ID);
  }
  return held;
}

/** The hold a pending Rite of the Thread puts on a gift (`withRiteHold`). */
export const RITE_HOLD_ID = 'ThreadingRite';
/** `false` lets a gift enter over a rite again. */
export const RITE_HOLDS_GIFTS = true;
/** Adds the rite to the interrupts that hold a gift while one is owed or under way. */
export function withRiteHold(held: readonly string[], ritePending: boolean): string[] {
  if (!RITE_HOLDS_GIFTS || !ritePending || held.includes(RITE_HOLD_ID)) return [...held];
  return [...held, RITE_HOLD_ID];
}

/**
 * Which pending beats enter by themselves at a quiet moment (`GiftDeliveryInput.isSpine`):
 * the opening's gifts, the offer of new mortals (left behind the pill it held the one
 * beat slot and nothing else could arrive) and, behind `LESSONS_DELIVER_THEMSELVES`, the lessons.
 */
/**
 * Whether a lesson's gift opens by itself when the scene in front of it closes. Tried on
 * 2026-12-26 because a lesson sat unseen as "after this" (agent players, round 7); off the
 * same day: with it on, all three players of round 8 named the run of teaching pop-ups
 * after a scene as the worst part of the game. A lesson waits behind its pill again.
 * How the god's controls should be taught at all is Christian's open call.
 */
export const LESSONS_DELIVER_THEMSELVES = false;
export function beatDeliversItself(pending: { beatId: string; kind?: string } | null): boolean {
  if (!pending) return false;
  return isSpineBeatId(pending.beatId) || pending.kind === 'companions' || (LESSONS_DELIVER_THEMSELVES && isLessonBeatId(pending.beatId));
}

/** True for Beat 0 and any other gift that opens at once regardless (THR-1716). */
export function isGiftHoldExempt(beatId: string): boolean {
  return GIFT_HOLD_EXEMPT_BEAT_IDS.includes(beatId);
}

/**
 * The flags GameView already holds, each already resolved to "this surface is on
 * screen" (e.g. the mandate flag is `mandateDetailOpen && !!gameState.mandateDefinition`).
 */
export interface PlayerSurfaceFlags {
  settingsPanelOpen: boolean;
  readThreadsOpen: boolean;
  agendaPickerOpen: boolean;
  doomDetailOpen: boolean;
  mandateDetailOpen: boolean;
  harvestOpen: boolean;
  codexOpen: boolean;
  chapterLedgerOpen: boolean;
  scryOpen: boolean;
  /** THR-1853 — the top bar's Rivals dropdown. Optional: absent = closed. */
  rivalsOpen?: boolean;
  /** THR-1853 — the top bar's Notables dropdown. Optional: absent = closed. */
  notablesOpen?: boolean;
  /** THR-1911 — the Inspector at its Full size. Optional: absent = closed. */
  inspectorFullOpen?: boolean;
}

/**
 * The player-opened surfaces on screen, as ids, in `GIFT_HOLD_SURFACES` order. Shared
 * with `getDebugOpenModals` so the debug list and the gift hold cannot drift.
 */
export function openPlayerSurfaces(f: PlayerSurfaceFlags): string[] {
  const open: string[] = [];
  if (f.settingsPanelOpen) open.push('SettingsPanel');
  if (f.readThreadsOpen) open.push('ReadTheThreadsPanel');
  if (f.agendaPickerOpen) open.push('AgendaPicker');
  if (f.doomDetailOpen) open.push('DoomClockDetail');
  if (f.mandateDetailOpen) open.push('MandateDetail');
  if (f.harvestOpen) open.push('HarvestScreen');
  if (f.codexOpen) open.push('Codex');
  if (f.chapterLedgerOpen) open.push('ChapterLedger');
  if (f.scryOpen) open.push('ScryOverlay');
  if (f.rivalsOpen) open.push('RivalsPanel');
  if (f.notablesOpen) open.push('NotablesPanel');
  if (f.inspectorFullOpen) open.push('InspectorFull');
  return open;
}

/** Player surfaces that are also registry interrupts — reported once, as surfaces. */
export const PLAYER_SURFACE_INTERRUPT_IDS: readonly string[] = ['ChapterLedger', 'ScryOverlay'];

/**
 * THR-1853 — the open player surfaces that hold a world-pushed interrupt (an arrival).
 * The ledger and the court hold arrivals as registry interrupts already, and the card
 * hand is exempt (`ARRIVAL_HOLD_EXEMPT_SURFACES`): it stays open through play.
 */
export function arrivalHoldingSurfaces(open: readonly string[]): string[] {
  return open.filter(id => !PLAYER_SURFACE_INTERRUPT_IDS.includes(id) && !ARRIVAL_HOLD_EXEMPT_SURFACES.includes(id));
}

/**
 * THR-2053 — the open player surfaces that hold a chapter the world opens. Unlike the
 * other arrivals, an encounter shares the screen with dialogs, so the ledger and the
 * court hold it here too ("clicked Ledger and got step 2"). Full steps down as before.
 */
export function encounterHoldingSurfaces(open: readonly string[]): string[] {
  return open.filter(id => !ARRIVAL_HOLD_EXEMPT_SURFACES.includes(id));
}
