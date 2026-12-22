/**
 * Build twenty-four — the words for the ways to win (`src/engine/winPaths.ts`).
 */
import type { WinPathId } from '../engine/winPaths';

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
    spheres: 'Your spheres grow in the world.',
    legend: 'Stories your mortals win with your hand in them.',
    dominion: 'Places you have claimed, and the places, holdings and roads your mortals hold.',
    apotheosis: 'One of your mortals becomes your aspect.',
  } satisfies Record<WinPathId, string>,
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
