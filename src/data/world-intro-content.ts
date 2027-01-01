/**
 * The world's introduction (2026-12-17). Christian, after playing the cold open: "now i
 * also want an introduction to the world in some way."
 *
 * A short look at the world the god woke in, shown once, right after the bond and before
 * the map's first clear day. It tells nothing new: every line is one the Chronicle's
 * "Before you woke" already holds, picked and ordered (`engine/worldIntro.ts`).
 */

/** Every page the engine can fill. */
export type WorldIntroPageKey = 'here' | 'elder' | 'living' | 'coming';
/**
 * The pages shown, in reading order. A page with nothing to say is left out.
 * Two pages since 2027-01-01 (four before: `['here', 'elder', 'living', 'coming']`). Agent
 * rounds 21 and 22, all six players: the dead empires and the old war, right after the first
 * scene, were names nobody could place ("reads like a database row"), and with the pages
 * around them made a run of one-button screens. The Chronicle still holds both.
 */
export const WORLD_INTRO_PAGE_ORDER: readonly WorldIntroPageKey[] = ['here', 'coming'];

/** The small line over every page. */
export const WORLD_INTRO_EYEBROW = 'The world you woke in';

export const WORLD_INTRO_TITLES: Readonly<Record<WorldIntroPageKey, string>> = {
  here: 'Where your First stands',
  elder: 'What stood here before',
  living: 'What the living remember',
  coming: 'What is coming',
};

/** `{first}` and `{place}` are filled by the engine. */
export const WORLD_INTRO_HERE_LINE = '{first} is at {place}.';
/** `{doom}` is the name of the doom's last stage. */
export const WORLD_INTRO_COMING_LINE = 'The age will not last. It ends in {doom}, unless you win first: by the stories your mortals win, or by the places you hold.';
/** The closing line of the last page. */
export const WORLD_INTRO_CLOSING_LINE = 'What stood here before you is kept in the Chronicle, for when you want it.';

/** Most lines of the world's past one page shows, so a page stays a glance. */
export const WORLD_INTRO_LINES_PER_PAGE = 2;

export const WORLD_INTRO_NEXT_LABEL = 'Go on';
export const WORLD_INTRO_DONE_LABEL = 'Look at the world';
