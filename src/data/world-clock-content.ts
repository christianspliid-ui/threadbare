/**
 * World clock — when time stops by itself, how fast a quiet stretch runs, and the words for it.
 *
 * Christian, 2026-12-28: "we only want the time to go when nothing is happening ... skip
 * through those idle turns, but we don't want the game to skip through important things."
 *
 * | Constant | Value | Purpose |
 * |---|---|---|
 * | IDLE_STOPS_ENABLED | true | The clock stops for a held mortal with nothing to do |
 * | IDLE_STOP_TICKS | 4 | Ticks a held mortal stands idle before the stop (a third of a day) |
 * | IDLE_STOPS_APART_TICKS | 6 | Least ticks between any stop of the clock and an idle stop |
 * | OFFER_STOPS_ENABLED | true | The clock stops once when an offer or gift comes to wait |
 * | GIFT_STOPS_ENABLED | false | A one-button gift (Take the Seat, Speak) stops the clock; off, it waits in Needs you |
 * | OFFER_STOPS_APART_TICKS | 6 | Least ticks between any stop of the clock and an offer's stop (half a day) |
 * | HARM_STOPS_ENABLED | true | The clock stops when a rival presses on or breaks a held place |
 * | QUIET_NEWS_TICKS | 3 | Ticks a fresh alert keeps the clock at the player's own speed |
 * | QUIET_SKIP_ENABLED | true | A quiet stretch runs faster |
 * | QUIET_SKIP_AFTER_TICKS | 3 | Quiet ticks before the clock speeds up |
 * | QUIET_SKIP_FACTOR | 4 | How much faster a quiet stretch runs |
 * | CLOCK_MIN_TICK_MS | 50 | The shortest a tick may last, whatever the speeds multiply to |
 */
export const IDLE_STOPS_ENABLED: boolean = true;
/** One-tick gaps between two errands are constant; spells of 2 or 3 end by themselves. */
export const IDLE_STOP_TICKS = 4;
export const IDLE_STOPS_APART_TICKS = 6;
export const OFFER_STOPS_ENABLED: boolean = true;
/**
 * Agent players, round eleven: four stops back to back, "Go on and stopped again before a
 * day passed, three times". An offer waits in Needs you until time has run this long.
 */
export const OFFER_STOPS_APART_TICKS = 6;
/**
 * Agent players, rounds eleven and twelve: up to two thirds of the clock's stops were one
 * button ("Take the Seat", "Leave Your Mark", "Speak"), and three back to back was a quit
 * point. A gift has nothing to decide, so it waits in Needs you without stopping time.
 * Offers with a choice (who to bind, three powers) still stop. The coordinator's call on
 * 2026-12-29, open to Christian's veto: `true` restores the stop.
 */
export const GIFT_STOPS_ENABLED: boolean = false;
export const HARM_STOPS_ENABLED: boolean = true;
/** While Needs you lists anything, the clock keeps the player's own speed: "running fast, nothing
 * needs you" stood beside "Needs you 2" (agent players, round 13). */
export const QUIET_SKIP_YIELDS_TO_NEEDS_YOU: boolean = true;
/**
 * A waiting gift still opens by itself at a quiet moment. Off for one build (2026-12-29): in
 * agent round 14 the Seat then never opened, because its Needs you row is read-only while a
 * scene waits and scenes kept coming; one player ended summer with no Seat and Dominion 0.
 * Keep on until a gift can be given without its window.
 */
export const GIFT_OPENS_ITSELF: boolean = true;
/**
 * The three opening gifts with nothing to choose (the Seat, the object, the first word) are
 * given without their window: the gift resolves itself between stories and its notices say
 * what arrived ("X is now your seat.", "New card: Y."). Agent round 21: with the two memory
 * pictures and the naming they were six one-button screens in the first minutes, the
 * skimmer's would-quit point; rounds 11 to 14 said the same. `false` restores the windows.
 */
export const GIFT_GIVEN_WITHOUT_WINDOW: boolean = true;
export const WINDOWLESS_GIFT_BEATS: readonly string[] = [
  'beat.spine.the_seat', 'beat.spine.thing_left_behind', 'beat.spine.the_first_word',
];
/** True when this gift is given without a window. */
export function giftIsWindowless(beatId: string | null | undefined): boolean {
  return GIFT_GIVEN_WITHOUT_WINDOW && !!beatId && WINDOWLESS_GIFT_BEATS.includes(beatId);
}
/** How long a waiting gift's notice stays up (ms). */
export const GIFT_NOTICE_MS = 9000;
export const QUIET_NEWS_TICKS = 3;
export const QUIET_SKIP_ENABLED: boolean = true;
/** A stopped map with no named reason shows the first thing waiting under Needs you, with a button that opens it. */
export const STILL_CARD_NAMES_WHAT_WAITS = true;
/** A clock that *Let the world turn* set going runs on once the answer it stopped for has been read. */
export const ANSWER_RUN_HANDS_THE_CLOCK_BACK: boolean = true;
/** A rival-harm stop's button plays the answering card on the place, or walks the god there when it is out of reach. */
export const HARM_STOP_DOES_THE_ANSWER = true;
export const QUIET_SKIP_AFTER_TICKS = 3;
export const QUIET_SKIP_FACTOR = 4;
export const CLOCK_MIN_TICK_MS = 50;

export const WORLD_CLOCK_WORDS = {
  /** The reason an idle stop names. */
  idle: '{name} has nothing to do',
  /** The card over a stopped map, when the player stopped it. */
  stopped: 'Time stands still',
  goOn: 'Go on',
  /** On an open move's stop: the button that does the move (agent round 14: "no button that does it"). */
  aimMove: 'Aim it',
  walkMove: 'Walk there',
  /** The notice for a gift that waits without stopping time. `{line}` is its Needs you line. */
  giftNotice: '{line}. It is under Needs you.',
  goOnTooltip: 'Time runs until something needs you',
  see: 'See {name}',
  show: 'Show',
  open: 'Open',
  dialLabel: 'Day {day}',
  dialRunning: 'Time is running. The line fills once a day.',
  dialSkipping: 'Nothing needs you, so time runs faster. It stops by itself when something does.',
  dialStopped: 'Time stands still. The line fills once a day.',
} as const;

export function idleStopLine(name: string): string {
  return WORLD_CLOCK_WORDS.idle.replace('{name}', name);
}
