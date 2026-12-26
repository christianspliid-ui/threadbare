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
 * | LESSON_BIND_STORIES           | 2    | Stories the First must close before Mortal Thread (the free pick of a second mortal) comes to the hand |
 * | LESSON_BIND_IDLE_TICKS        | 48   | Ticks after the bond when its gift is offered anyway (the day the first story-given binding offer may arrive); it always waits for a free gift slot, since its gift is the only place the rule is told |
 * | LESSONS_ARRIVE_QUIETLY        | true | A lesson opens with no pop-up: the control or card arrives ringed, a notice names it, its rule is in its hover |
 * | HAND_NEW_CARD_RING_MS         | 45000 | How long a card new to the hand keeps its gold ring |
 * | PRESENCE_FOLLOWS_FIRST_BEFORE_MOVE | true | Until Move opens the presence stays where the First is, so the hidden circle never weakens her cards |
 */

export const LESSONS_ENABLED: boolean = true;

/**
 * Christian, 2026-12-26, asked whether the god's map controls should keep being taught
 * by pop-ups or "just appear quietly with the lesson in their hover": "Sure let's go with
 * that". Three agent players had each named the run of lesson pop-ups after a scene as the
 * worst part of the game. With this on, a lesson opens without a gift: its control or
 * cards arrive in the hand with a gold ring for a while, the Chronicle notes it, and what
 * it does is said in its hover. False brings the pop-ups back.
 */
export const LESSONS_ARRIVE_QUIETLY: boolean = true;

/** The notice when Move arrives quietly. It brings no card, so nothing else would say it. */
export const LESSON_MOVE_NOTICE = 'New: Move. Walk the land yourself.';
/** How loud a quiet lesson's notice is: a toast, like a gift's new card. */
export const LESSON_NOTICE_SIGNIFICANCE = 0.85;

/** How long a card that has just come to the hand keeps its gold ring. */
export const HAND_NEW_CARD_RING_MS = 45_000;

export type LessonId = 'one_mortal' | 'move' | 'claim' | 'tend' | 'defend' | 'seek' | 'bind';

/**
 * Lesson order. `one_mortal` is open from the bond and has no gift: the opening teaches it.
 * `bind` runs beside the map lessons, on the First's stories alone.
 */
export const LESSON_ORDER: readonly LessonId[] = ['one_mortal', 'move', 'claim', 'tend', 'defend', 'seek', 'bind'];

export const LESSON_MOVE_IDLE_TICKS = 48;
export const LESSON_CLAIM_IDLE_TICKS = 12;
export const LESSON_SEEK_PLACES = 2;
export const LESSON_SEEK_IDLE_TICKS = 60;
/**
 * Christian, 2026-12-22, on whether Mortal Thread should wait until a story or two with
 * the First is done: "yes". Story-given binding offers are not held back.
 */
export const LESSON_BIND_STORIES = 2;
export const LESSON_BIND_IDLE_TICKS = 48;
/** The card the bind lesson keeps out of the hand until it opens. */
export const LESSON_BIND_CARD = 'bind_thread_agent';
/** Ticks a lesson that is due by the clock waits for a busy gift slot before it opens without its gift. */
export const LESSON_GIFT_WAIT_TICKS = 12;
export const PRESENCE_FOLLOWS_FIRST_BEFORE_MOVE: boolean = true;

export const LESSON_MOVE_BEAT_ID = 'beat.lesson.move';
export const LESSON_CLAIM_BEAT_ID = 'beat.lesson.claim';
export const LESSON_TEND_BEAT_ID = 'beat.lesson.tend';
export const LESSON_SEEK_BEAT_ID = 'beat.lesson.seek';
export const LESSON_BIND_BEAT_ID = 'beat.lesson.bind';

export interface LessonRow {
  readonly id: LessonId;
  /** The gift that tells it. Absent: the lesson opens without one. */
  readonly beatId?: string;
  /** The cards it brings. */
  readonly grants: readonly string[];
  /**
   * Cards put in the hand the moment the lesson opens, beside its gift. For a card an
   * earlier gift already granted (Mortal Thread, from the opening): a second gift that
   * granted it again would break the rule that no gift re-offers a card.
   */
  readonly handsOver?: readonly string[];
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
  { id: 'bind', beatId: LESSON_BIND_BEAT_ID, grants: [], handsOver: [LESSON_BIND_CARD], title: 'Another Thread' },
];

/**
 * True for a gift that tells a lesson. A lesson delivers itself like an opening gift
 * (at the moment the scene in front of it closes): left behind the waiting list it sat
 * as "after this" for most of a game of back-to-back scenes (agent players, round 7).
 */
export function isLessonBeatId(beatId: string): boolean {
  return LESSON_TABLE.some(row => row.beatId === beatId);
}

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
  /** True once the bind lesson has taken Mortal Thread out of the hand; if a later gift hands it back, the lesson opens. */
  readonly bindHeldBack?: boolean;
}
