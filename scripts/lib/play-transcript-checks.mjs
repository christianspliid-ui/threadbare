// Checks on what a played run showed the player. Used by `scripts/play-run.mjs`.
//
// Each check is something Christian would otherwise have to report by hand.
// Add a check here when a played build shows a new kind of problem.

/**
 * @typedef {{
 *   kind: 'season' | 'scene' | 'choice' | 'moment' | 'aftermath' | 'notice' | 'ending' | 'stuck' | 'error' | 'pace' | 'dead-button' | 'opening',
 *   date?: string, title?: string, text: string,
 *   cards?: string[], played?: string | null, result?: string, tick?: number,
 * }} PlayEvent
 */

/** Text that only code should ever see. */
const LEAK_PATTERNS = [
  { name: 'code key in a name', pattern: /\b[A-Z][a-z]+ Type\.[a-z_]+/ },
  { name: 'unfilled slot', pattern: /\{[A-Za-z_][A-Za-z0-9_.]*\}/ },
  { name: 'undefined or null in prose', pattern: /\b(undefined|null|NaN)\b/ },
  { name: 'object printed as text', pattern: /\[object Object\]/ },
  { name: 'a person called "the agent"', pattern: /\bthe agent('s)?\b/i },
  { name: 'snake_case key in prose', pattern: /\b[a-z]+_[a-z]+(_[a-z]+)+\b/ },
];

/** A scene shorter than this is too generic to call a repeat. */
const MIN_REPEAT_LENGTH = 80;
/** A tick slower than this, on average over the last season of the run, is reported. */
export const SLOW_TICK_MS = 250;

const excerpt = (text, at) => text.slice(Math.max(0, at - 40), at + 60).trim();

/** The same scene text shown twice in one run. */
export function findRepeatedScenes(events) {
  const seen = new Map();
  const problems = [];
  for (const e of events) {
    if (e.kind !== 'scene' || e.text.length < MIN_REPEAT_LENGTH) continue;
    const first = seen.get(e.text);
    if (first) problems.push(`scene told twice: "${e.title}" at ${first.date} and again at ${e.date}`);
    else seen.set(e.text, e);
  }
  return problems;
}

/** Code keys, unfilled slots and the like in anything the player read. */
export function findLeaks(events) {
  const problems = new Set();
  for (const e of events) {
    if (e.kind === 'pace' || e.kind === 'dead-button' || e.kind === 'error' || e.kind === 'stuck' || e.kind === 'season') continue;
    const fields = [e.title, e.text, e.result, ...(e.cards ?? [])].filter(Boolean);
    for (const field of fields) {
      for (const { name, pattern } of LEAK_PATTERNS) {
        const hit = pattern.exec(field);
        if (hit) problems.add(`${name}: "…${excerpt(field, hit.index)}…"`);
      }
    }
  }
  return [...problems];
}

/**
 * A whole season with no scene step. The game is scenes (Christian, 2026-12-09), so a
 * season that passes without one means the mortals stopped living stories. Only seasons
 * that ended count: one followed by another season or by the ending. Added 2026-12-21,
 * when the First died off screen on day 82 and three seasons passed with no scene.
 */
export function findSilentSeasons(events) {
  const seasons = events.filter((e) => e.kind === 'season').map((e) => e.date);
  const ended = events.some((e) => e.kind === 'ending');
  const finished = ended ? seasons : seasons.slice(0, -1);
  return finished
    .filter((date) => !events.some((e) => e.kind === 'scene' && e.date === date))
    .map((date) => `no scene in all of ${date}`);
}

/** Average milliseconds per tick over the last tenth of the run, or null if it never ticked. */
export function lateTickMs(events) {
  const paces = events.filter((e) => e.kind === 'pace').map((e) => Number(e.text));
  if (paces.length === 0) return null;
  const late = paces.slice(-Math.max(1, Math.floor(paces.length / 10)));
  return Math.round(late.reduce((sum, ms) => sum + ms, 0) / late.length);
}

/**
 * @param {PlayEvent[]} events
 * @returns {{ problems: string[], summary: string[] }}
 */
export function checkTranscript(events) {
  const count = (kind) => events.filter((e) => e.kind === kind).length;
  const scenes = events.filter((e) => e.kind === 'scene');
  const stories = new Set(scenes.map((e) => e.title));
  const problems = [
    ...events.filter((e) => e.kind === 'error').map((e) => e.text),
    ...events.filter((e) => e.kind === 'stuck').map((e) => `stuck: ${e.title ?? ''} ${e.text}`.slice(0, 400)),
    ...new Set(events.filter((e) => e.kind === 'dead-button').map((e) => `a choice did nothing when pressed (${e.date}): ${e.text}`)),
    ...findRepeatedScenes(events),
    ...findLeaks(events),
    ...findSilentSeasons(events),
  ];
  const tickMs = lateTickMs(events);
  const summary = [
    `play-run: ${count('season')} seasons, ${scenes.length} scene steps in ${stories.size} stories, ` +
      `${count('choice')} choices, ${count('moment')} moments, ${count('move')} map moves, ${count('notice')} notices, ` +
      `${count('ending') > 0 ? 'reached the ending' : 'no ending'}.`,
  ];
  if (tickMs !== null) {
    summary.push(`late ticks: ${tickMs} ms each${tickMs > SLOW_TICK_MS ? ' (slow, see goal 10 in NEXT.md)' : ''}.`);
  }
  return { problems, summary };
}
