/**
 * The lessons: the god's own controls arrive in the order a player can learn them
 * (2026-12-22; table and Christian's words in `src/data/lessons-content.ts`).
 *
 *   one mortal → move → claim → tend → defend → seek
 *
 * `stepLessons` runs once a tick inside `phaseAscendantProgression`. It marks a lesson
 * done when the world shows the player did it, opens the next one, and hands back the
 * gift that tells it (when the beat slot is free) and the cards it brings. The ledger
 * lives on the ascendant node (`properties.lessons`), like `milestoneBeatsFired`.
 *
 * What counts as done:
 * | one_mortal | the First has closed a story since the bond            |
 * | move       | the presence stands on another hex than when Move opened |
 * | claim      | the god holds a claimed place (the seat does not count)  |
 * | tend       | a held place has been tended (sanctity above 0), or flowers |
 * | defend     | (opens when a held place is contested or desecrated)     |
 *
 * ─── PRNG ────────────────────────────────────────────────────────
 * None.
 *
 * ─── Fail-soft ───────────────────────────────────────────────────
 * | No ascendant / no bond yet | nothing opens, nothing granted |
 * | Any throw                  | `{}`: no change this tick      |
 */

import type { GameState } from '../types/gameState';
import type { WorldGraph } from './graph';
import type { PendingBeat } from '../types/ascendantBeat';
import type { ChronicleEntry } from '../types/narrative';
import {
  LESSONS_ENABLED,
  LESSON_MOVE_IDLE_TICKS,
  LESSON_CLAIM_IDLE_TICKS,
  LESSON_SEEK_PLACES,
  LESSON_SEEK_IDLE_TICKS,
  LESSON_GIFT_WAIT_TICKS,
  PRESENCE_FOLLOWS_FIRST_BEFORE_MOVE,
  lessonRow,
  type LessonId,
  type LessonLedger,
} from '../data/lessons-content';
import { getFirstId } from './meetingEncounter';
import { resolveDoomWokeAtTick } from './doomClock';
import { isRoutineChapter } from './chapterArchive';
import { heldSources } from './essenceSources';
import { presenceHex, standPresenceBeside } from './godsCircle';
import { emitTrace } from './traceBuffer';
import { readOpeningRevealShowAllSetting } from '../data/opening-reveal-table';

const EMPTY_LEDGER: LessonLedger = { openedAt: {}, doneAt: {} };

/** The run's lesson ledger. Absent → nothing has opened. Never throws. */
export function readLessonLedger(graph: WorldGraph | null | undefined, ascendantId: string | null | undefined): LessonLedger {
  try {
    const raw = ascendantId ? (graph?.getNode(ascendantId)?.properties as { lessons?: LessonLedger } | undefined)?.lessons : undefined;
    return raw && raw.openedAt && raw.doneAt ? raw : EMPTY_LEDGER;
  } catch {
    return EMPTY_LEDGER;
  }
}

/**
 * Whether a lesson's controls are on screen. With the switch off, or in a game the
 * lessons never ran in (no ledger: a fixture, an old save), everything is open.
 */
export function lessonOpen(state: Pick<GameState, 'graph' | 'ascendantId'> | null | undefined, id: LessonId): boolean {
  if (!LESSONS_ENABLED || !state) return true;
  const ledger = readLessonLedger(state.graph, state.ascendantId);
  if (ledger === EMPTY_LEDGER) return true;
  return ledger.openedAt[id] !== undefined;
}

/**
 * True while a staged (front door) game keeps this lesson's controls off the screen.
 * For readers outside the reveal hook: the map's circle line, the Move hotkey.
 */
export function lessonHidesControl(
  state: Pick<GameState, 'graph' | 'ascendantId' | 'openingRevealStaged' | 'doomClock'> | null | undefined,
  id: LessonId,
): boolean {
  if (!LESSONS_ENABLED || !state || state.openingRevealStaged !== true) return false;
  if (readOpeningRevealShowAllSetting()) return false;
  // Before the bond the old screen stands (the long opening walks the god to the First).
  if (resolveDoomWokeAtTick(state.doomClock) === null) return false;
  return readLessonLedger(state.graph, state.ascendantId).openedAt[id] === undefined;
}

export interface LessonStep {
  /** The gift to put in the beat slot this tick. */
  readonly pending?: PendingBeat;
  /** `unlockedActionIds` with a gift-less lesson's cards added. */
  readonly unlockedActionIds?: readonly string[];
  readonly chronicle?: Omit<ChronicleEntry, 'promptContext'>;
}

type Chapter = { resolved?: boolean; actorId?: string; resolvedTick?: number };

function firstStoryClosed(state: GameState, firstId: string | null, bondTick: number): boolean {
  if (!firstId) return false;
  for (const rec of (state.chapterArchive ?? []) as readonly Chapter[]) {
    if (rec.resolved && rec.actorId === firstId && (rec.resolvedTick ?? -1) >= bondTick
      && !isRoutineChapter(rec as Parameters<typeof isRoutineChapter>[0])) return true;
  }
  return false;
}

const hexKey = (h: { col: number; row: number } | null): string | undefined => (h ? `${h.col},${h.row}` : undefined);

/**
 * One tick of the lessons. `slotFree`: no beat is pending, so a gift may be offered.
 * A lesson whose gift cannot be offered yet stays closed and is tried again next tick.
 */
export function stepLessons(state: GameState, slotFree: boolean, turn: number): LessonStep {
  if (!LESSONS_ENABLED) return {};
  try {
    const graph = state.graph;
    const ascId = state.ascendantId;
    const node = graph.getNode(ascId);
    if (!node) return {};
    const bondTick = resolveDoomWokeAtTick(state.doomClock);
    if (bondTick === null) return {};

    const stored = readLessonLedger(graph, ascId);
    const openedAt = { ...stored.openedAt };
    const doneAt = { ...stored.doneAt };
    let moveFromHex = stored.moveFromHex;
    let changed = false;
    const done = (id: LessonId) => {
      if (doneAt[id] !== undefined) return;
      doneAt[id] = turn;
      changed = true;
      emitTrace({ category: 'ascendant.progression.milestone_enqueued', tick: turn, turn, beatId: `lesson.${id}.done`, summary: `Lesson done: ${id}` });
    };

    if (openedAt.one_mortal === undefined) { openedAt.one_mortal = bondTick; changed = true; }

    const firstId = getFirstId(graph, ascId);
    const here = presenceHex(graph, ascId);
    const held = heldSources(graph, ascId);

    // ── What the player has done ──
    if (firstStoryClosed(state, firstId, bondTick)) done('one_mortal');
    if (openedAt.move !== undefined && moveFromHex !== undefined && hexKey(here) !== undefined && hexKey(here) !== moveFromHex) done('move');
    if (held.length > 0) done('claim');
    if (held.some(({ src }) => src.tier === 'flowering' || src.sanctity > 0)) done('tend');

    // Until Move opens the god stands with her: the circle is not on screen yet, so it
    // must not be something her cards can silently fall out of. Only where the Move
    // button is in fact hidden (a staged game); a dev or fixture game shows it from the start.
    if (PRESENCE_FOLLOWS_FIRST_BEFORE_MOVE && state.openingRevealStaged === true && openedAt.move === undefined && firstId) {
      standPresenceBeside(graph, ascId, firstId);
    }

    // ── What opens next (one gift a tick) ──
    let pending: PendingBeat | undefined;
    let chronicle: LessonStep['chronicle'];
    let unlockedActionIds: string[] | undefined;
    const open = (id: LessonId, why: string, overdueSince?: number): boolean => {
      const row = lessonRow(id);
      const have = unlockedActionIds ?? state.unlockedActionIds ?? [];
      const allHeld = row.grants.length > 0 && row.grants.every(g => have.includes(g));
      // A gift left unread holds the one beat slot. A lesson that is due by the clock
      // waits LESSON_GIFT_WAIT_TICKS for the slot, then opens without its gift.
      const waitedOut = overdueSince !== undefined && turn >= overdueSince + LESSON_GIFT_WAIT_TICKS && (!slotFree || !!pending);
      if (waitedOut && !allHeld) {
        if (row.grants.length > 0) unlockedActionIds = [...new Set([...have, ...row.grants])];
      } else if (row.beatId && !allHeld) {
        if (!slotFree || pending) return false;
        pending = { beatId: row.beatId, kind: 'milestone', offeredTurn: turn, boundNodeIds: [ascId], trigger: { kind: 'turn', minTurn: turn } };
        if (row.title) chronicle = { id: `lesson-${id}-${turn}`, tier: 'chronicle', title: row.title, prose: LESSON_CHRONICLE[id] ?? '', tick: turn };
      } else if (!row.beatId && row.grants.length > 0 && !allHeld) {
        unlockedActionIds = [...new Set([...have, ...row.grants])];
      }
      openedAt[id] = turn;
      changed = true;
      emitTrace({ category: 'ascendant.progression.milestone_enqueued', tick: turn, turn, beatId: `lesson.${id}.opened`, summary: `Lesson opened: ${id} (${why})` });
      return true;
    };

    if (openedAt.move === undefined) {
      if (doneAt.one_mortal !== undefined) { if (open('move', 'her first story closed')) moveFromHex = hexKey(here); }
      else if (turn >= bondTick + LESSON_MOVE_IDLE_TICKS) { if (open('move', 'idle', bondTick + LESSON_MOVE_IDLE_TICKS)) moveFromHex = hexKey(here); }
    } else if (openedAt.claim === undefined) {
      if (doneAt.move !== undefined) open('claim', 'the god moved');
      else if (turn >= openedAt.move + LESSON_CLAIM_IDLE_TICKS) open('claim', 'idle', openedAt.move + LESSON_CLAIM_IDLE_TICKS);
    } else if (openedAt.tend === undefined) {
      if (doneAt.claim !== undefined) open('tend', 'a place was claimed');
    } else if (openedAt.seek === undefined) {
      if (held.length >= LESSON_SEEK_PLACES) open('seek', `${held.length} places held`);
    }
    // Seeking also comes by the clock: a world may show nothing to claim.
    if (openedAt.seek === undefined && openedAt.claim !== undefined && turn >= openedAt.claim + LESSON_SEEK_IDLE_TICKS) open('seek', 'idle', openedAt.claim + LESSON_SEEK_IDLE_TICKS);
    // Defending waits for no one: the place drains every tick it is contested.
    if (openedAt.defend === undefined && held.some(({ src }) => !!src.contestedBy || !!src.desecrated)) open('defend', 'a held place was contested');

    if (changed) {
      const next: LessonLedger = { openedAt, doneAt, ...(moveFromHex !== undefined ? { moveFromHex } : {}) };
      (node.properties as { lessons?: LessonLedger }).lessons = next;
    }
    return {
      ...(pending ? { pending } : {}),
      ...(unlockedActionIds ? { unlockedActionIds } : {}),
      ...(chronicle ? { chronicle } : {}),
    };
  } catch (err) {
    console.warn(`[stepLessons] error (turn ${turn}): ${err instanceof Error ? err.message : String(err)}`);
    return {};
  }
}

/** One Chronicle line per lesson gift. */
const LESSON_CHRONICLE: Partial<Record<LessonId, string>> = {
  move: 'You left her side for the first time and walked the land yourself.',
  claim: 'You learned to make a place your own.',
  tend: 'You learned to tend a place you hold until it gives more.',
  seek: 'You learned to search the land for hidden ground worth holding, and to take what you find.',
};
