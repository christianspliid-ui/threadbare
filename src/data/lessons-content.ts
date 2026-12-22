/**
 * The lessons: the order in which the god's own controls arrive (2026-12-22).
 *
 * Christian, 2026-12-22: "it's a complex simulation, and people need an onboarding
 * where they learn how to manipulate a single mortal. They learn how to move their god
 * around and take control of the map, build things in the map, create line of sight,
 * and so on ... building the tutorial into how the game slowly uncovers new
 * functionality."
 *
 * One table. A lesson opens when the player has done the one before it (or after an
 * idle wait, so nobody is stuck), brings only the controls it needs, and is told by one
 * gift. Before this the Move button and the circle stood on the first map from tick 0
 * with nothing asking for them, and the five place cards arrived together on a timer.
 *
 * "Lesson" is the word; "rung" already means the god's progression rung.
 *
 * ─── Constants ───────────────────────────────────────────────────
 * | LESSONS_ENABLED               | true | Master switch; false restores the five-card Wellspring gift on its timer and Move from the bond |
 * | LESSON_MOVE_IDLE_TICKS        | 48   | Ticks after the bond when Move opens even if her first story has not closed (four days: a waiting scene holds the clock, so this is world time, not patience) |
 * | LESSON_CLAIM_IDLE_TICKS       | 12   | Ticks after Move opened when Claim opens even if the god has not moved |
 * | LESSON_SEEK_PLACES            | 2    | Claimed places at which the two finding cards arrive |
 * | LESSON_SEEK_IDLE_TICKS        | 60   | Ticks after Claim opened when they arrive anyway (a world with nothing to claim in sight) |
 * | LESSON_GIFT_WAIT_TICKS        | 12   | Ticks a clock-due lesson waits for a busy gift slot, then opens without its gift (an unread gift must not keep Move closed) |
 * | PRESENCE_FOLLOWS_FIRST_BEFORE_MOVE | true | Until Move opens the presence stays where the First is, so the hidden circle never weakens her cards |
 */

export const LESSONS_ENABLED: boolean = true;

export type LessonId = 'one_mortal' | 'move' | 'claim' | 'tend' | 'defend' | 'seek';

/** Lesson order. `one_mortal` is open from the bond and has no gift: the opening teaches it. */
export const LESSON_ORDER: readonly LessonId[] = ['one_mortal', 'move', 'claim', 'tend', 'defend', 'seek'];

export const LESSON_MOVE_IDLE_TICKS = 48;
export const LESSON_CLAIM_IDLE_TICKS = 12;
export const LESSON_SEEK_PLACES = 2;
export const LESSON_SEEK_IDLE_TICKS = 60;
/** Ticks a lesson that is due by the clock waits for a busy gift slot before it opens without its gift. */
export const LESSON_GIFT_WAIT_TICKS = 12;
export const PRESENCE_FOLLOWS_FIRST_BEFORE_MOVE: boolean = true;

export const LESSON_MOVE_BEAT_ID = 'beat.lesson.move';
export const LESSON_CLAIM_BEAT_ID = 'beat.lesson.claim';
export const LESSON_TEND_BEAT_ID = 'beat.lesson.tend';
export const LESSON_SEEK_BEAT_ID = 'beat.lesson.seek';

export interface LessonRow {
  readonly id: LessonId;
  /** The gift that tells it. Absent: the lesson opens without one. */
  readonly beatId?: string;
  /** The cards it brings. */
  readonly grants: readonly string[];
  /** Chronicle title of its gift. */
  readonly title?: string;
}

/**
 * What each lesson brings. Defend has no gift: the rival's notice already names the
 * card, and a contested place drains every tick, so the card is handed over at once.
 */
export const LESSON_TABLE: readonly LessonRow[] = [
  { id: 'one_mortal', grants: [] },
  { id: 'move', beatId: LESSON_MOVE_BEAT_ID, grants: [], title: 'The God Walks' },
  { id: 'claim', beatId: LESSON_CLAIM_BEAT_ID, grants: ['loc.consecrate_source'], title: 'First Ground' },
  { id: 'tend', beatId: LESSON_TEND_BEAT_ID, grants: ['loc.sanctify_source'], title: 'Tended Ground' },
  { id: 'defend', grants: ['loc.defend_source'] },
  { id: 'seek', beatId: LESSON_SEEK_BEAT_ID, grants: ['loc.find_source', 'loc.claim_source'], title: 'Further Ground' },
];

export function lessonRow(id: LessonId): LessonRow {
  return LESSON_TABLE.find(r => r.id === id) ?? { id, grants: [] };
}

/** Per-run lesson bookkeeping on the ascendant node (`AscendantProperties.lessons`). */
export interface LessonLedger {
  /** Lesson → tick it opened. */
  readonly openedAt: Partial<Record<LessonId, number>>;
  /** Lesson → tick the player did what it teaches. */
  readonly doneAt: Partial<Record<LessonId, number>>;
  /** "col,row" of the presence when Move opened; Move is done once the presence stands elsewhere. */
  readonly moveFromHex?: string;
}
