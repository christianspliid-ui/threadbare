/**
 * The world's introduction (2026-12-17). Christian, after playing the cold open: "now i
 * also want an introduction to the world in some way."
 *
 * A short look at the world the god woke in, shown once, right after the bond and before
 * the map's first clear day. It tells nothing new: every line is one the Chronicle's
 * "Before you woke" already holds, picked and ordered (`engine/worldIntro.ts`).
 */

/** The pages, in reading order. A page with nothing to say is left out. */
export const WORLD_INTRO_PAGE_ORDER = ['here', 'elder', 'living', 'coming'] as const;
export type WorldIntroPageKey = (typeof WORLD_INTRO_PAGE_ORDER)[number];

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
export const WORLD_INTRO_COMING_LINE = 'The age will not last. It ends in {doom}, unless your Mandate is fulfilled first.';
/** The closing line of the last page. */
export const WORLD_INTRO_CLOSING_LINE = 'The Chronicle keeps the rest.';

/** Most lines of the world's past one page shows, so a page stays a glance. */
export const WORLD_INTRO_LINES_PER_PAGE = 2;

export const WORLD_INTRO_NEXT_LABEL = 'Go on';
export const WORLD_INTRO_DONE_LABEL = 'Look at the world';
