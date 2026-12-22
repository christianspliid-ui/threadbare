/**
 * The shape of the game's loops (2026-12-22).
 *
 * Christian, 2026-12-22: "align all the loops in the game within the full game loop of one
 * playthrough ... we have the big loop, then another loop that maybe can run 3 times within the
 * larger loop, and other loops that can run within those ... make a meta model for all our
 * different loops."
 *
 * One playthrough is one age: about 29 days of 12 ticks, four seasons. Inside it turn the
 * season, the chapter (one story of a held mortal) and the step (one hand). Every other loop
 * hangs on one of those four and should turn a known number of times inside its parent. The
 * numbers that set how often a loop turns live here when they belong to no older table, and
 * `npm run model:loops` (`scripts/loop-model.ts`) reads every loop's period from the code,
 * says how often it turns in a standard age and flags the ones that do not fit.
 *
 * Pure data and pure functions. No PRNG.
 */

/**
 * The chapter clock. Before this each held mortal had her own breath of 22 ticks between two
 * stories, so the god's stops went with the number of mortals: one a day with the First alone
 * (spring had 4 to 9 story steps in seven days, waits of three days), three a day with three,
 * six with six. The Doom, Legend and the essence spend all ran faster the more you held.
 *
 * Now the stream of chapters is the god's attention and has one pace: a chapter starts about
 * every `CHAPTER_SPACING_TICKS`, shared by the mortals held. Holding more mortals makes each
 * one's story come round less often (breadth against depth), not the game run faster.
 * `false` restores the fixed breath (`PAUSED_STORY_BREATH_TICKS`).
 */
export const ONE_CHAPTER_CLOCK: boolean = true;

/** Ticks between the starts of two chapters, across every mortal the god holds. @range 6–16 */
export const CHAPTER_SPACING_TICKS = 8;

/** Ticks a story takes from its first step to its end (measured: median 3). @range 2–6 */
export const CHAPTER_STORY_TICKS = 3;

/** The shortest breath: a mortal held alone still lives a day between two stories. @range 8–22 */
export const STORY_BREATH_MIN_TICKS = 12;

/** The longest breath, however many are held: nobody waits more than four days. @range 30–72 */
export const STORY_BREATH_MAX_TICKS = 48;

/**
 * The breath after one mortal's story when the god holds `mortalsHeld` mortals who ask
 * (pause-mode threads): 12, 13, 21, 29, 37, 45 ticks for one to six.
 */
export function storyBreathForHeld(mortalsHeld: number): number {
  const n = Math.max(1, Math.floor(Number.isFinite(mortalsHeld) ? mortalsHeld : 1));
  const breath = CHAPTER_SPACING_TICKS * n - CHAPTER_STORY_TICKS;
  return Math.min(STORY_BREATH_MAX_TICKS, Math.max(STORY_BREATH_MIN_TICKS, breath));
}

/**
 * The longest a planted return may wait (a sequel, an enemy coming back, a company's quarrel
 * picked up again): one season of the age's four, so what is planted by the end of summer is
 * back before the Return. Delays written for the old long age (132 to 300 ticks) are held under
 * this by `loopShape.test.ts`.
 */
export const RETURN_DELAY_MAX_TICKS = 96;

/**
 * Binding offers stop when the age's autumn begins (Doom progress, `JOURNEY_TRIALS_PHASE_END`
 * is the same number): a mortal bound later has under ten days and too few stories for an arc.
 */
export const BINDING_OFFERS_END_AT_DOOM = 0.55;
