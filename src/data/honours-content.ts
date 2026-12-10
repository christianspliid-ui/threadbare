/**
 * Honours — achievements an age can earn, read when the age ends (2026-12-10).
 *
 * Spliid, on a Mandate lost by a hair as the doom landed: "no that is a fine ending,
 * and should probably get an achievement :)". So a near miss is marked, not tuned away,
 * and each way to win earns its own honour the first time it is taken.
 *
 * Earned honours are kept across games in the browser (`honourStore.ts`); the ending
 * screen says when one is earned for the first time.
 */

export type HonourId = 'by_a_hair' | 'won_spheres' | 'won_legend' | 'won_dominion' | 'won_apotheosis';

export interface HonourDef {
  readonly id: HonourId;
  readonly name: string;
  /** One line under the name: what earned it. */
  readonly line: string;
}

/** A doom ending earns By a Hair when the fullest way to win stood at least this full. */
export const HONOUR_BY_A_HAIR_PROGRESS = 0.9;

/** The localStorage key for the honours kept across games. */
export const HONOUR_STORE_KEY = 'threadbearer.honours.v1';

export const HONOURS: readonly HonourDef[] = [
  { id: 'by_a_hair', name: 'By a Hair', line: 'The doom landed with your Mandate all but won.' },
  { id: 'won_spheres', name: 'Remembered', line: 'You won an age by Remembrance.' },
  { id: 'won_legend', name: 'Sung', line: 'You won an age by Legend.' },
  { id: 'won_dominion', name: 'Sovereign', line: 'You won an age by Dominion.' },
  { id: 'won_apotheosis', name: 'Made Flesh', line: 'You won an age by Apotheosis.' },
];

export const HONOUR_WORDS = {
  heading: 'Honours',
  firstTime: 'First time',
  timesEarned: (n: number) => `Earned ${n} times`,
} as const;
