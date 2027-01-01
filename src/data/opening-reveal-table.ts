/**
 * The opening reveal table (THR-1837, plan `2026-10-12-thr-1808-post-bond-reveal.md` C1).
 *
 * After the bond the god's screen shows The First, her chapter, the essence and
 * the hand; every other panel arrives with the gift whose words introduce it.
 * (THR-1893: World Pulse retired, so its row went; the a_path_opens toast now reads
 * "New: your Reaches, the World-Soul and Omens.")
 * (THR-1986: Attention waits for the first chapter, the first moment that draws
 * on it; Dominion arrives with the Reaches it is read with.)
 * Each row keys one dashboard surface (by id, never by screen position) to the
 * thing that brings it: the bond, The First's first chapter, or one opening gift.
 * (THR-2060, plan `2026-10-26-thr-2058-one-thing-at-a-time.md` E1–E2: a fired
 * trigger makes a labelled row *ready*; ready rows then arrive one per closed First
 * chapter, in table order. Rivals and the map lenses joined the table.)
 *
 * Moving a row is a one-line change (NFP #1). Every gift `beatId` must be an
 * `ASCENDANT_SPINE` id — a test asserts it; at runtime an unknown id reveals at
 * the bond (`unknown_beat`).
 *
 * ─── Constants ───────────────────────────────────────────────────
 * | OPENING_REVEAL_TABLE         | 25 rows   | Which surface waits for which trigger |
 * | QUIET_FIRST_MAP              | true      | The Chronicle, the Crossroads and the unused pools wait (2026-12-16); false restores the full first map |
 * | OPENING_REVEAL_CEILING_TICKS | 200       | Ticks after the bond when every row is ready (THR-2060: they still arrive one at a time) |
 * | OPENING_REVEAL_CHAPTERS_PER_ARRIVAL | 2   | Closed First chapters between two arrivals (THR-2060) |
 * | OPENING_REVEAL_ARRIVAL_IDLE_TICKS   | 72  | Running ticks after which the next arrival comes without a chapter |
 * | ATTENTION_GAUGE_SHOWN        | true      | Master switch; the gauge shows while `attentionCanBeSpent` holds (THR-2062) |
 * | OPENING_REVEAL_HIGHLIGHT_MS  | 6000      | Gold ring on a newly revealed panel (0 = off) |
 * | OPENING_REVEAL_SHOW_ALL_KEY  | localStorage key for "Show every panel" |
 */

import { SPINE_IDLE_FALLBACK_TICKS } from './ascendant-beat-content';

export type OpeningRevealSurfaceId =
  | 'time_controls'
  | 'identity'
  | 'essence'
  | 'attention'
  | 'hand'
  | 'threads'
  | 'chapter_ledger'
  | 'investiture'
  | 'chronicle'
  | 'settings'
  | 'read_threads'
  | 'doom'
  | 'mandate'
  | 'notables'
  | 'reaches'
  | 'world_soul'
  | 'omen'
  | 'dominion'
  | 'rivals'
  | 'lens_threads'
  | 'lens_trade'
  | 'crossroads'
  | 'essence_all'
  /** 2026-12-22: the Move button and the circle's line wait for the Move lesson (`lessons-content.ts`). */
  | 'move'
  | 'gods_circle';

export type OpeningRevealTrigger =
  | { readonly kind: 'bond' }
  | { readonly kind: 'first_chapter' }
  /** Once The First has closed a chapter after the bond: the first story is over. */
  | { readonly kind: 'first_chapter_closed' }
  | { readonly kind: 'gift'; readonly beatId: string }
  /** THR-2060: once any rival has acted (an intervention landed or a scheme launched). */
  | { readonly kind: 'rival_acted' }
  /** THR-2060: only the ceiling brings it. */
  | { readonly kind: 'ceiling' }
  /**
   * THR-2265: once the game has named the Mandate — the Seat gift, or the first
   * chapter that credits it (`mandateNamed`, `src/engine/mandateNamed.ts`).
   */
  | { readonly kind: 'mandate_named' }
  /** 2026-12-22: once this lesson has opened (`engine/lessons.ts`). No newLabel: its gift, or its quiet notice (`LESSON_MOVE_NOTICE`), announces it. */
  | { readonly kind: 'lesson'; readonly lesson: import('./lessons-content').LessonId };

export interface OpeningRevealRow {
  readonly surface: OpeningRevealSurfaceId;
  readonly trigger: OpeningRevealTrigger;
  /** The noun the "New beside the map" line uses. Absent for rows shown at the bond. */
  readonly newLabel?: string;
  /**
   * THR-2060: arrives in the same step as this surface (Reaches and Dominion, THR-1986).
   * An unknown id is ignored: the row arrives on its own.
   */
  readonly arrivesWith?: OpeningRevealSurfaceId;
  /**
   * THR-2265: a ready row with this flag arrives on the render it becomes ready,
   * ahead of the queue and whether or not an arrival is due. It counts as that
   * chapter's arrival (sets `lastArrivalTick`), so the rows behind it keep their
   * one-per-chapter pacing measured from it.
   */
  readonly jumpsQueue?: boolean;
}

/**
 * Master switch for the Attention gauge (THR-2060 U4). THR-2062: answering a Thread
 * Tug spends Attention (`attendThreadTug`), and the gauge renders only while
 * `attentionCanBeSpent` holds — a mortal on *Lives on* is in the court.
 */
export const ATTENTION_GAUGE_SHOWN = true;

const BOND = { kind: 'bond' } as const;

/**
 * The quiet first map (2026-12-16; an agent player nearly quit at the first full map
 * screen): the map opens on The First, her thread, the hand and the pools in use. The
 * Chronicle and the Crossroads arrive once her first story has closed, and the pools
 * nobody has priced or spent wait as small marks until the ceiling. `false` puts all
 * three back at the bond, as before.
 */
export const QUIET_FIRST_MAP = true;
const AFTER_FIRST_STORY: OpeningRevealTrigger = QUIET_FIRST_MAP ? { kind: 'first_chapter_closed' } : BOND;
const gift = (beatId: string): OpeningRevealTrigger => ({ kind: 'gift', beatId });

/**
 * Table order is queue order (THR-2060): ready rows arrive first to last, one per
 * closed First chapter. Rows with no `newLabel` never queue (they show when ready).
 */
export const OPENING_REVEAL_TABLE: readonly OpeningRevealRow[] = [
  { surface: 'time_controls', trigger: BOND },
  { surface: 'identity', trigger: BOND },
  { surface: 'essence', trigger: BOND },
  { surface: 'hand', trigger: BOND },
  { surface: 'threads', trigger: BOND },
  { surface: 'settings', trigger: BOND },
  { surface: 'read_threads', trigger: BOND },
  // The god stands with the First until her first story has closed; then it learns to walk.
  { surface: 'move', trigger: { kind: 'lesson', lesson: 'move' } },
  { surface: 'gods_circle', trigger: { kind: 'lesson', lesson: 'move' } },
  // While the gauge is hidden it has nothing to announce, so it does not queue.
  // THR-2062: no newLabel — the gauge appears with its first-use caption once a mortal
  // on *Lives on* gives it something to show, and never takes an arrival slot.
  { surface: 'attention', trigger: { kind: 'first_chapter' } },
  // Every pool as a full row. Until then a pool shows in full once it is the god's own,
  // priced by a card on screen, spent from or running low (`EssenceBlock`).
  { surface: 'essence_all', trigger: QUIET_FIRST_MAP ? { kind: 'ceiling' } : BOND },
  // The Chronicle arrives holding her first story, and brings its Ledger tab with it.
  QUIET_FIRST_MAP
    ? { surface: 'chronicle', trigger: AFTER_FIRST_STORY, newLabel: 'the Chronicle' }
    : { surface: 'chronicle', trigger: BOND },
  QUIET_FIRST_MAP
    ? { surface: 'chapter_ledger', trigger: AFTER_FIRST_STORY, newLabel: 'the Chapter Ledger', arrivesWith: 'chronicle' }
    : { surface: 'chapter_ledger', trigger: { kind: 'first_chapter' }, newLabel: 'the Chapter Ledger' },
  // Where she goes next is a question for after her first story, not beside it.
  QUIET_FIRST_MAP
    ? { surface: 'crossroads', trigger: AFTER_FIRST_STORY, newLabel: 'the Crossroads' }
    : { surface: 'crossroads', trigger: BOND },
  { surface: 'notables', trigger: gift('beat.spine.the_first_word'), newLabel: 'Notables' },
  { surface: 'reaches', trigger: gift('beat.spine.a_path_opens'), newLabel: 'your Reaches' },
  { surface: 'dominion', trigger: gift('beat.spine.a_path_opens'), newLabel: 'Dominion', arrivesWith: 'reaches' },
  { surface: 'rivals', trigger: { kind: 'rival_acted' }, newLabel: 'Rivals' },
  // THR-2265: the Mandate arrives with its first mention — the Seat gift or the first
  // Aftermath that credits it — and jumps the queue, so the row is on screen when the
  // words "raised your Mandate" are.
  { surface: 'mandate', trigger: { kind: 'mandate_named' }, newLabel: 'Mandates', jumpsQueue: true },
  // 2026-12-26: the Doom comes with the Mandate, the two clocks of one race. It waited
  // for the Seat gift and then its turn behind five panels, while the rail already said
  // "Doom lands first" and a card was priced in Doom (agent players, round 7).
  { surface: 'doom', trigger: { kind: 'mandate_named' }, newLabel: 'Doom', arrivesWith: 'mandate' },
  { surface: 'investiture', trigger: gift('beat.spine.the_seat'), newLabel: 'Investiture' },
  { surface: 'lens_threads', trigger: gift('beat.spine.the_seat'), newLabel: 'the Threads lens' },
  { surface: 'world_soul', trigger: gift('beat.spine.a_path_opens'), newLabel: 'the World-Soul' },
  { surface: 'omen', trigger: gift('beat.spine.a_path_opens'), newLabel: 'Omens' },
  { surface: 'lens_trade', trigger: { kind: 'ceiling' }, newLabel: 'the Trade lens' },
];

/**
 * Ticks after the bond when every staged row is ready regardless (spine worst case ≈ 4 × 36).
 * THR-2060: ready, not shown — the rows still arrive one at a time.
 */
export const OPENING_REVEAL_CEILING_TICKS = 200;

/**
 * The first queued panel waits its turn like the rest: two closed chapters of the First
 * (or the idle ticks) from the start, not the moment her first story closes. That moment
 * already brings the Move button and often the Mandate and the Doom; the Chronicle and its
 * Ledger landed on top of them (agent round 20: "arrived together", a would-quit point).
 * `false` restores the first arrival at once.
 */
export const OPENING_FIRST_ARRIVAL_WAITS: boolean = true;

/** Closed First chapters between two arrivals (THR-2060). */
export const OPENING_REVEAL_CHAPTERS_PER_ARRIVAL = 2;

/**
 * Running ticks after the last arrival when the next ready row arrives without a
 * chapter (THR-2060). Mirrors `SPINE_IDLE_FALLBACK_TICKS` (36), the spine's own idle pace.
 */
export const OPENING_REVEAL_ARRIVAL_IDLE_TICKS = SPINE_IDLE_FALLBACK_TICKS * 2;

/** How long a newly revealed panel keeps its gold ring. 0 disables the ring. */
export const OPENING_REVEAL_HIGHLIGHT_MS = 6000;

/** localStorage key for the "Show every panel" setting. */
export const OPENING_REVEAL_SHOW_ALL_KEY = 'tb.openingReveal.showAll';

/** THR-2060 — which queued surfaces have arrived, and when the last one did. Held by the screen. */
export interface OpeningArrivalLedger {
  /** Surface → tick it arrived. */
  readonly arrived: Readonly<Partial<Record<OpeningRevealSurfaceId, number>>>;
  readonly lastArrivalTick: number | null;
}

// The screen's live arrival ledger, for readers outside its reveal hook (the
// inspector's Dominion row). A UI snapshot like the setting below, not an engine
// cache: the hook republishes it every render and clears it on unmount, so a new
// session never reads the last one's. Null → no screen → readers see readiness.
let publishedArrivalLedger: OpeningArrivalLedger | null = null;

/** THR-2060 — the screen publishes its ledger (null on unmount). */
export function publishOpeningArrivalLedger(ledger: OpeningArrivalLedger | null): void {
  publishedArrivalLedger = ledger;
}

/** THR-2060 — the screen's arrival ledger, or null when no screen holds one. */
export function readPublishedOpeningArrivalLedger(): OpeningArrivalLedger | null {
  return publishedArrivalLedger;
}

/**
 * The "Show every panel" setting, for readers outside the screen's reveal hook
 * (THR-1986: the inspector's Dominion row). Fail-soft: unreadable storage is off.
 */
export function readOpeningRevealShowAllSetting(): boolean {
  try {
    return globalThis.localStorage?.getItem(OPENING_REVEAL_SHOW_ALL_KEY) === '1';
  } catch {
    return false;
  }
}
