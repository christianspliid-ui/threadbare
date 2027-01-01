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

/**
 * After a held mortal's story ends, no other held mortal starts one for this many ticks, so
 * the ending is on screen before the next story opens (agent round 16: a second story opened
 * over the first one's unanswered step). The ending's scene is posted up to two ticks after
 * the step resolves (`CHAPTER_ANSWER_OPEN_GRACE_TICKS`), plus one to read it. 0 switches it off.
 */
export const WATCHED_STORY_RESULT_HOLD_TICKS = 3;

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
 * A story a scene promised to a mortal the god holds comes back as her next chapter, not
 * after two unrelated ones (agent players, 2026-12-26: "after a scene leaves me a hook,
 * give me the next scene of that story"; Christian, 2026-12-09: chapters of different
 * stories interleaved are "hard to follow"). The authored delay is held under her story
 * breath, so the sequel takes the slot a drawn scene would have had: no chapter is added
 * or lost. Not for the First's own thread (`first.` scenes, timed to the seasons), an
 * appointment, which has its own day, a seed that names no scene, or a long delay
 * (`HELD_SEQUEL_MAX_AUTHORED_TICKS`).
 */
export const HELD_SEQUEL_NEXT_CHAPTER: boolean = true;

/**
 * Only a named sequel written to come soon is brought forward. A longer delay is the
 * point of its story ("at the next fork", "next season", a teacher met again), and a seed
 * that names a family and no scene is a threat on its own clock.
 */
export const HELD_SEQUEL_MAX_AUTHORED_TICKS = 48;

/** Scene ids of the First's own returning story; their delays are left as written. */
export const FIRST_THREAD_TEMPLATE_PREFIX = 'first.';

/**
 * The delay a promised sequel waits: the authored one, or the held mortal's breath when
 * that is shorter. A delay written shorter than the breath stays as written.
 */
export function heldSequelDelayTicks(args: {
  authoredDelayTicks: number;
  breathTicks: number;
  targetIsHeld: boolean;
  templateId?: string;
  isAppointment: boolean;
}): number {
  const authored = Number.isFinite(args.authoredDelayTicks) ? args.authoredDelayTicks : 0;
  if (!HELD_SEQUEL_NEXT_CHAPTER || !args.targetIsHeld || args.isAppointment) return authored;
  if (!args.templateId || args.templateId.startsWith(FIRST_THREAD_TEMPLATE_PREFIX)) return authored;
  if (authored > HELD_SEQUEL_MAX_AUTHORED_TICKS) return authored;
  const breath = Number.isFinite(args.breathTicks) && args.breathTicks > 0 ? args.breathTicks : authored;
  return Math.min(authored, breath);
}

/**
 * Binding offers stop when the age's autumn begins (Doom progress, `JOURNEY_TRIALS_PHASE_END`
 * is the same number): a mortal bound later has under ten days and too few stories for an arc.
 */
export const BINDING_OFFERS_END_AT_DOOM = 0.55;

/**
 * A held mortal on "Asks you" does not take up a story with a step she would win less
 * often than this before any card, counting the rise a held story adds
 * (`HELD_STORY_DIFFICULTY_RISE`). 0 turns it off.
 *
 * Her own odds window (`ENGAGE_REFUSE_BELOW`) forecasts the chance a scene is not ended
 * early, without the rise, as a product over steps, so a step at 5 in 100 passed it. Once
 * scenes written for a reputation were held back from mortals without it (2026-12-26),
 * such scenes filled the gap: the First drew steps at 0.05 to 0.19 in spring and died of
 * wear in 4 of 6 modelled ages (13 of 18 mortals lost; the target is a quarter to a third).
 */
export const HELD_STORY_WORST_STEP_FLOOR: number = 0.3;

/**
 * The floor also lifts a held story she did not choose. The floor above only filters what she
 * picks from the pool; a scene that comes to her (a name scene, a lead, a sequel, a work) skipped
 * it. Played as a person must play (the First alone, others bound from the game's offers), the
 * mortal bound from an offer stood under 25 in 100 bare on 49 of 114 stories and was lost in
 * twelve of twelve ages (2026-12-31). With this on, a held story step that stands under the
 * floor is eased up to it when the step is entered (`computeClimaxFit`), as far as it can fall.
 */
export const HELD_FLOOR_LIFTS_EVERY_STORY: boolean = true;

/**
 * Cards a god may play on one step of a held story, counted over the cards that cost
 * something (essence, Doom or notice). A free card takes no slot. 0 means no limit.
 * Every step of The Apotheosis, fights, chores and the meeting hands are outside it (`stepPlayLimitFor`).
 * Written 2026-12-29: with no limit a hand was "play every plus", not a choice.
 * @range 0–4
 */
export const STEP_PLAY_LIMIT: number = 2;

/**
 * A card that trades something (a `TRADE_JOBS` job: wear, notice, Doom, all or nothing)
 * takes every slot of its step: it is played with free cards only. `false` lets it sit
 * beside a priced card again.
 * Written 2027-01-01: agent rounds 21 to 23, "every scene is solved the same way". A trade
 * and a priced card always fitted the two slots, so the pair was always right and the
 * trade's price rode along on a step already won.
 */
export const TRADE_TAKES_THE_STEP: boolean = true;
