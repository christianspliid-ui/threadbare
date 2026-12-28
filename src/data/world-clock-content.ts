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
export const HARM_STOPS_ENABLED: boolean = true;
export const QUIET_NEWS_TICKS = 3;
export const QUIET_SKIP_ENABLED: boolean = true;
export const QUIET_SKIP_AFTER_TICKS = 3;
export const QUIET_SKIP_FACTOR = 4;
export const CLOCK_MIN_TICK_MS = 50;

export const WORLD_CLOCK_WORDS = {
  /** The reason an idle stop names. */
  idle: '{name} has nothing to do',
  /** The card over a stopped map, when the player stopped it. */
  stopped: 'Time stands still',
  goOn: 'Go on',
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
