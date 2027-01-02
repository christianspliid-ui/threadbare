/**
 * Build twenty-four — the words for the ways to win (`src/engine/winPaths.ts`).
 */
import type { WinPathGain, WinPathGainCause, WinPathId } from '../engine/winPaths';
import { WIN_PATH_GAIN_NAMES_SHOWN } from '../engine/winPaths';

/**
 * The goal beside the Doom: the way furthest along, drawn as a second bar on the Doom's own
 * scale, so "am I ahead of the Doom" is one look (agent rounds 13, 16 and 18: nobody could
 * say what winning needs). It is the comparison each omen makes (`phaseMandate.ts`).
 *
 * | Constant | Default | Purpose |
 * |---|---|---|
 * | `GOAL_PACE_STRIP_ENABLED` | true | Off: the Doom bar stands alone, as before |
 * | `GOAL_PACE_DEFAULT_WAY` | legend | The way shown until another is clearly further along |
 * | `GOAL_PACE_SWITCH_MARGIN` | 0.1 | How much fuller another way must be to take the strip |
 * | `WAYS_SHOW_NO_COUNT_BEFORE_A_GAIN` | true | A way nothing has moved shows its mark alone; the Apotheosis never shows a thread tier as a fraction |
 */
export const GOAL_PACE_STRIP_ENABLED = true;
export const GOAL_PACE_DEFAULT_WAY: WinPathId = 'legend';
/** How much fuller another way must be than the default before the strip shows it instead. */
export const GOAL_PACE_SWITCH_MARGIN = 0.1;
export const WAYS_SHOW_NO_COUNT_BEFORE_A_GAIN = true;
export const GOAL_PACE_WORDS = {
  oneOfFour: 'Any one of four ways wins the age; the rest are under Mandate.',
  goal: 'If the Doom fills first, the age is lost.',
  needsEvery: (days: string): string => `That is one every ${days} days until the Doom lands.`,
  needsADay: (n: string): string => `That is ${n} a day until the Doom lands.`,
  ahead: 'You are ahead of the Doom.',
  behind: 'The Doom is ahead of you.',
  won: 'The Mandate is won.',
  omens: 'At each mark it checks your pace: well ahead, its next blow is softer; behind, harder.',
} as const;

/** The rail, the strip and the Mandate window count the ways as they stand now, not as the Mandate phase last stored them. */
export const WIN_COUNTS_ARE_LIVE = true;

/** The omen's own comparison: the fullest way at least as full as the Doom is ahead of it. Pure. */
export function goalPaceOf(fills: readonly number[], doom: number): 'ahead' | 'behind' {
  const fullest = Math.max(0, ...fills.filter(n => Number.isFinite(n)));
  return fullest >= Math.max(0, Math.min(1, Number.isFinite(doom) ? doom : 0)) ? 'ahead' : 'behind';
}

/** "That is one every 1.4 days until the Doom lands." Empty when nothing is left or the days are unknown. */
export function goalPaceNeededLine(left: number | null, daysLeft: number | null): string {
  if (!left || left <= 0 || daysLeft === null || !Number.isFinite(daysLeft) || daysLeft <= 0) return '';
  const every = daysLeft / left;
  return every >= 1
    ? GOAL_PACE_WORDS.needsEvery((Math.round(every * 10) / 10).toString())
    : GOAL_PACE_WORDS.needsADay((Math.round((left / daysLeft) * 10) / 10).toString());
}

export const WIN_PATH_WORDS = {
  heading: 'Ways to win',
  footer: 'Your Mandate is won by whichever fills first.',
  wonTag: 'Won',
  /** Short name on the Mandate panel. */
  name: {
    spheres: 'Remembrance',
    legend: 'Legend',
    dominion: 'Dominion',
    apotheosis: 'Apotheosis',
  } satisfies Record<WinPathId, string>,
  /** What counts, one line under the name. */
  counts: {
    spheres: 'Your places are tended deep.',
    legend: 'Stories your mortals win with your hand in them.',
    dominion: 'Places you have claimed, and the places, holdings and roads your mortals hold.',
    apotheosis: 'One of your mortals becomes your aspect.',
  } satisfies Record<WinPathId, string>,
  /** What adds one, and what does not: the hover on each way's mark. */
  rule: {
    spheres: 'Rises most when you tend or defend a place you hold. Your cards in a held mortal\'s story add a little. Claiming adds nothing.',
    legend: 'One for each story a held mortal wins with your card played or under your compulsion. Daily work and stories won without you do not count.',
    dominion: 'One for each place you claim and each place, holding or road a held mortal owns. A place lost takes one away.',
    apotheosis: 'A held mortal\'s thread must reach the fourth tier. Then they are offered The Apotheosis, and must win it.',
  } satisfies Record<WinPathId, string>,
  /** The noun a count is of, for "13 more stories". */
  unit: {
    legend: (n: number): string => (n === 1 ? 'story' : 'stories'),
    dominion: (n: number): string => (n === 1 ? 'place' : 'places'),
  },
  /** "13 more stories to win." */
  needs: (left: number, unit: string): string => `${left} more ${unit} to win.`,
  /** The Apotheosis's reading before it is won: the nearest held mortal's thread tier. */
  nearestTier: (name: string, tier: number, of: number): string => `Nearest: ${name}, thread tier ${tier} of ${of}.`,
  noneHeld: 'No mortal is held.',
  lastGainsHeading: 'Last',
  /** The aftermath row when a won story counts, and when it does not. */
  storyCountedTitle: 'Legend',
  /**
   * Agent round 26: two of three players learned what wins from a hover after an hour, and
   * none knew whether they were on track. The ending of a won story is the one place all
   * three read, so its row says the goal the first time and the pace after that.
   */
  storyCounted: (current: number, target: number, pace?: 'ahead' | 'behind'): string => current <= 1 || !pace
    ? `${current}/${target}. Win ${target} stories with your hand in them before the Doom and the age is yours.`
    : `${current}/${target} stories toward winning the age. ${GOAL_PACE_WORDS[pace]}`,
  storyNotCounted: 'Unchanged. Won without a card of yours, so it does not count toward Legend.',
  /** The Chronicle line the age ends on when this path wins. */
  /** The won age runs on until the First's journey closes (`ageCloses.ts`). */
  runsOnLine: (firstName: string | null): string => firstName
    ? `The Mandate is won. The age runs on until ${firstName}'s story is told.`
    : 'The Mandate is won. The age runs on into its winter.',
  wonLine: (id: Exclude<WinPathId, 'spheres'>): string => ({
    legend: 'The songs of your mortals outrun the doom. Your Mandate is won by Legend.',
    dominion: 'What you claimed and what your mortals hold is held in your name. Your Mandate is won by Dominion.',
    apotheosis: 'A mortal of yours has become part of you. Your Mandate is won by Apotheosis.',
  })[id],
};

/** One cause, as the player reads it. */
function causeLine(c: WinPathGainCause): string {
  switch (c.kind) {
    case 'story': return `${c.actorName || 'A held mortal'} won ${c.title}`;
    case 'claimed': return `you claimed ${c.placeName || 'a place'}`;
    case 'mortal_holds': return `${c.holderName || 'a held mortal'} holds ${c.placeName || 'a place'}`;
    case 'place_lost': return `${c.placeName || 'a place'} was lost`;
    case 'aspect': return `${c.actorName || 'a held mortal'} became your aspect`;
  }
}

/** "Kael won The Page's Errand" / "You claimed Blackwood and Pinedale" / "…, Y and 2 more". */
export function winPathGainCauseLine(gain: Pick<WinPathGain, 'causes'>): string {
  const lines = gain.causes.map(causeLine);
  const shown = lines.slice(0, WIN_PATH_GAIN_NAMES_SHOWN);
  const more = lines.length - shown.length;
  const joined = more > 0 ? `${shown.join(', ')} and ${more} more` : shown.join(' and ');
  return joined.charAt(0).toUpperCase() + joined.slice(1);
}

/** The notice and the Mandate window's line: "Legend 3/15. Kael won The Page's Errand." */
export function winPathGainLine(gain: WinPathGain): string {
  const cause = winPathGainCauseLine(gain);
  const line = `${WIN_PATH_WORDS.name[gain.path]} ${gain.current}/${gain.target}.${cause ? ` ${cause}.` : ''}`;
  // The first move on a way says what the counts are for: after 30 days no player of agent
  // round 13 knew what winning was, and the marks' hovers went unread.
  const first = WIN_PATH_FIRST_GAIN_SAYS_THE_GOAL && gain.current - gain.delta <= 0;
  return first ? `${line} ${WIN_PATH_GOAL_LINE}` : line;
}

/** Whether a way's first move also says what the four counts are for. */
export const WIN_PATH_FIRST_GAIN_SAYS_THE_GOAL: boolean = true;
/** The goal in one sentence, on the first move of each way to win. */
export const WIN_PATH_GOAL_LINE = 'Fill any one of your four ways to win before the Doom lands and the age is yours.';
