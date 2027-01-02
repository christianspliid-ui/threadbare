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
 * | tend       | a held place has been tended (sanctity above what a claim in person starts with), or flowers |
 * | defend     | (opens when a held place is contested or desecrated)     |
 * | bind       | (opens when the First has closed LESSON_BIND_STORIES stories; until then a staged game keeps Mortal Thread out of the hand) |
 *
 * ─── PRNG ────────────────────────────────────────────────────────
 * None.
 *
 * ─── Fail-soft ───────────────────────────────────────────────────
 * | No ascendant / no bond yet | nothing opens, nothing granted |
 * | Any throw                  | `{}`: no change this tick      |
 */

import { CLAIM_IN_PERSON_SANCTITY } from '../data/anchors-content';
import type { GameState } from '../types/gameState';
import type { WorldGraph } from './graph';
import type { PendingBeat } from '../types/ascendantBeat';
import type { ChronicleEntry } from '../types/narrative';
import {
  LESSONS_ENABLED,
  LESSONS_ARRIVE_QUIETLY,
  LESSON_MOVE_IDLE_TICKS,
  LESSON_CLAIM_IDLE_TICKS,
  LESSON_SEEK_PLACES,
  LESSON_SEEK_IDLE_TICKS,
  LESSON_GIFT_WAIT_TICKS,
  LESSON_BIND_STORIES,
  LESSON_BIND_IDLE_TICKS,
  LESSON_BIND_CARD,
  PRESENCE_FOLLOWS_FIRST_BEFORE_MOVE,
  lessonRow,
  type LessonId,
  type LessonLedger,
} from '../data/lessons-content';
import { getFirstId } from './meetingEncounter';
import { resolveDoomWokeAtTick } from './doomClock';
import { isRoutineChapter } from './chapterArchive';
import { heldSources } from './essenceSources';
import { GOD_STANDS_WITH_A_MORTAL, followStoodWith, presenceHex, presenceWalkOrderedAt, standPresenceBeside, standWith } from './godsCircle';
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
  /** Every Chronicle line of this tick, when more than one lesson opened quietly. */
  readonly chronicles?: readonly Omit<ChronicleEntry, 'promptContext'>[];
  /** Lessons that opened this tick. */
  readonly opened?: readonly LessonId[];
}

type Chapter = { resolved?: boolean; actorId?: string; resolvedTick?: number };

/** Stories the First has closed since the bond (routine chapters do not count). */
function firstStoriesClosed(state: GameState, firstId: string | null, bondTick: number): number {
  if (!firstId) return 0;
  let n = 0;
  for (const rec of (state.chapterArchive ?? []) as readonly Chapter[]) {
    if (rec.resolved && rec.actorId === firstId && (rec.resolvedTick ?? -1) >= bondTick
      && !isRoutineChapter(rec as Parameters<typeof isRoutineChapter>[0])) n++;
  }
  return n;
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
    let bindHeldBack = stored.bindHeldBack === true;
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
    const storiesClosed = firstStoriesClosed(state, firstId, bondTick);
    if (storiesClosed > 0) done('one_mortal');
    // The presence travels with whom it stands with, so leaving the hex is not the player's walk:
    // Move is done by a walk the player ordered since it opened.
    const walkedAt = presenceWalkOrderedAt(graph, ascId);
    const walkedSinceMove = !GOD_STANDS_WITH_A_MORTAL || (walkedAt !== null && openedAt.move !== undefined && walkedAt >= openedAt.move);
    if (openedAt.move !== undefined && moveFromHex !== undefined && hexKey(here) !== undefined && hexKey(here) !== moveFromHex && walkedSinceMove) done('move');
    if (held.length > 0) done('claim');
    // A place claimed in person starts one tending on, which is not the player's own tending.
    if (held.some(({ src }) => src.tier === 'flowering' || src.sanctity > (src.claimedInPerson ? CLAIM_IN_PERSON_SANCTITY : 0))) done('tend');

    // Until Move opens the god stands with her: the circle is not on screen yet, so it
    // must not be something her cards can silently fall out of. Only where the Move
    // button is in fact hidden (a staged game); a dev or fixture game shows it from the start.
    if (PRESENCE_FOLLOWS_FIRST_BEFORE_MOVE && state.openingRevealStaged === true && openedAt.move === undefined && firstId) {
      standPresenceBeside(graph, ascId, firstId);
      // She is whom the god stands with when Move opens; from then the player chooses.
      standWith(graph, ascId, firstId, turn);
    } else {
      followStoodWith(graph, ascId);
    }

    // ── What opens next (one gift a tick) ──
    let pending: PendingBeat | undefined;
    let chronicle: LessonStep['chronicle'];
    const chronicles: NonNullable<LessonStep['chronicle']>[] = [];
    const opened: LessonId[] = [];
    let unlockedActionIds: string[] | undefined;
    // Until the bind lesson opens, a staged game keeps Mortal Thread out of the hand:
    // the First was bound by the opening, and the free pick of a second mortal waits
    // for a story or two with her. Several gifts grant the card, so this runs every tick.
    if (state.openingRevealStaged === true && openedAt.bind === undefined && (state.unlockedActionIds ?? []).includes(LESSON_BIND_CARD)) {
      // A second mortal already held (an old save, a story-given binding), or a later
      // gift that handed the card back: the lesson is over, the card stays.
      const mortalsHeld = graph.getOutgoingEdges(ascId, 'thread').filter(e => graph.getNode(e.target)?.properties?.actorType === 'individual').length;
      if (bindHeldBack || mortalsHeld >= 2) {
        openedAt.bind = turn;
        changed = true;
        emitTrace({ category: 'ascendant.progression.milestone_enqueued', tick: turn, turn, beatId: 'lesson.bind.opened', summary: `Lesson opened: bind (${bindHeldBack ? 'a gift handed the card back' : 'a second mortal is held'})` });
      } else {
        unlockedActionIds = (state.unlockedActionIds ?? []).filter(id => id !== LESSON_BIND_CARD);
        bindHeldBack = true;
        changed = true;
      }
    }
    const open = (id: LessonId, why: string, overdueSince?: number): boolean => {
      const row = lessonRow(id);
      const have = unlockedActionIds ?? state.unlockedActionIds ?? [];
      const brings = [...row.grants, ...(row.handsOver ?? [])];
      const allHeld = brings.length > 0 && brings.every(g => have.includes(g));
      // A gift left unread holds the one beat slot. A lesson that is due by the clock
      // waits LESSON_GIFT_WAIT_TICKS for the slot, then opens without its gift.
      const waitedOut = overdueSince !== undefined && turn >= overdueSince + LESSON_GIFT_WAIT_TICKS && (!slotFree || !!pending);
      if (LESSONS_ARRIVE_QUIETLY && !allHeld) {
        // No gift: the cards come to the hand and the Chronicle notes it (`LESSONS_ARRIVE_QUIETLY`).
        if (row.grants.length > 0) unlockedActionIds = [...new Set([...have, ...row.grants])];
        if (row.title) { chronicle = { id: `lesson-${id}-${turn}`, tier: 'chronicle', title: row.title, prose: LESSON_CHRONICLE[id] ?? '', tick: turn }; chronicles.push(chronicle); }
      } else if (waitedOut && !allHeld) {
        if (row.grants.length > 0) unlockedActionIds = [...new Set([...have, ...row.grants])];
      } else if (row.beatId && !allHeld) {
        if (!slotFree || pending) return false;
        pending = { beatId: row.beatId, kind: 'milestone', offeredTurn: turn, boundNodeIds: [ascId], trigger: { kind: 'turn', minTurn: turn } };
        if (row.title) chronicle = { id: `lesson-${id}-${turn}`, tier: 'chronicle', title: row.title, prose: LESSON_CHRONICLE[id] ?? '', tick: turn };
      } else if (!row.beatId && row.grants.length > 0 && !allHeld) {
        unlockedActionIds = [...new Set([...have, ...row.grants])];
      }
      if (row.handsOver?.length) unlockedActionIds = [...new Set([...(unlockedActionIds ?? have), ...row.handsOver])];
      openedAt[id] = turn;
      opened.push(id);
      changed = true;
      emitTrace({ category: 'ascendant.progression.milestone_enqueued', tick: turn, turn, beatId: `lesson.${id}.opened`, summary: `Lesson opened: ${id} (${why})` });
      return true;
    };

    // Binding runs beside the map lessons: it waits on her stories, not on the god's ground.
    // Once Move is open it goes first, so a map lesson's gift cannot keep it waiting (its
    // gift was the only place its rule was told, so with pop-ups on it never opens without
    // one; arriving quietly, the rule is in the card's hover).
    if (openedAt.bind === undefined && openedAt.move !== undefined) {
      if (storiesClosed >= LESSON_BIND_STORIES) open('bind', `${storiesClosed} of her stories closed`);
      else if (turn >= bondTick + LESSON_BIND_IDLE_TICKS) open('bind', 'idle');
    }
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
      const next: LessonLedger = { openedAt, doneAt, ...(moveFromHex !== undefined ? { moveFromHex } : {}), ...(bindHeldBack ? { bindHeldBack } : {}) };
      (node.properties as { lessons?: LessonLedger }).lessons = next;
    }
    return {
      ...(pending ? { pending } : {}),
      ...(unlockedActionIds ? { unlockedActionIds } : {}),
      ...(chronicle ? { chronicle } : {}),
      ...(chronicles.length > 0 ? { chronicles } : {}),
      ...(opened.length > 0 ? { opened } : {}),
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
  bind: 'You learned that your thread can hold more than one mortal.',
  seek: 'You learned to search the land for hidden ground worth holding, and to take what you find.',
};
