/**
 * The loop model: every loop of the game, how often it turns in one playthrough, what it
 * turns inside, and whether it fits (2026-12-22).
 *
 *   npm run model:loops            the table
 *   npm run model:loops -- --json  the same as JSON (for the doc and the dashboards)
 *
 * Christian, 2026-12-22: "align all the loops in the game within the full game loop of one
 * playthrough ... the big loop, then another loop that maybe can run 3 times within the larger
 * loop, and other loops that can run within those ... make a meta model for all our different
 * loops. And then based on understanding that model, you can start to propose tweaks."
 *
 * The frame is four nested loops: the age (one playthrough), the season (four an age), the
 * chapter (one story of a held mortal) and the step (one hand). Every other loop hangs on one of
 * those and is given a band: how many times it should turn inside its parent. A loop's period
 * comes from the code's own constants wherever a constant sets it, so a retune moves this table;
 * what only play can tell is in MEASURED, with the simulated games it came from
 * (`npm run tune:reading -- --bound 0 --offers 2 --play --economy --cards 1 --cardsLate 2 --claim 4 --defend`,
 * the standard player: binds two mortals when the game offers them, one priced card a step and two
 * from autumn, four places kept). `loopShape.test.ts` fails when a loop a constant sets leaves its band.
 *
 * It is a table of rates, not the engine. `npm run model:economy` is the essence side of the same game.
 */
import { TICKS_PER_DAY } from '../src/data/attention-constants';
import { LESSON_MOVE_IDLE_TICKS, LESSON_CLAIM_IDLE_TICKS } from '../src/data/lessons-content';
import {
  DEFAULT_DOOM_TICKS,
  JOURNEY_CALL_PHASE_END,
  JOURNEY_TRIALS_PHASE_END,
  JOURNEY_CRISIS_PHASE_END,
  JOURNEY_ORDEAL_PHASE_END,
} from '../src/data/game-config';
import { WON_AGE_WINTER_ENDS_AT_DOOM } from '../src/engine/ageCloses';
import {
  CHAPTER_SPACING_TICKS,
  RETURN_DELAY_MAX_TICKS,
  BINDING_OFFERS_END_AT_DOOM,
} from '../src/data/loop-shape';
import {
  COMPANION_FIRST_OFFER_MIN_BOND_TICKS,
  COMPANION_OFFER_GAP_TICKS,
  COMPANION_COURT_MAX,
} from '../src/data/road-companion-constants';
import { TIER_PROMOTION_THRESHOLDS } from '../src/data/influence-content';
import { ASPECT_ELIGIBILITY_TICKS } from '../src/data/aspect-content';
import { CARD_OFFER_MIN_TICKS_APART } from '../src/engine/cardDeck';
import { WIN_LEGEND_TARGET, WIN_DOMINION_TARGET } from '../src/engine/winPaths';
import { GODS_CIRCLE_PLACES_FOR_RADIUS } from '../src/engine/godsCircle';
import { SANCTITY_FLOWERING_THRESHOLD, SANCTITY_BUILD_PER_ACTION } from '../src/data/essence-sources';
import { THREAD_ANSWER_DELAY_TICKS, THREAD_CLOSE_DELAY_TICKS, THREAD_AFTER_DELAY_TICKS } from '../src/data/encounters/first-thread-shared';
import { OPENING_REVEAL_CHAPTERS_PER_ARRIVAL, OPENING_REVEAL_CEILING_TICKS } from '../src/data/opening-reveal-table';
import { SLICE_FULL_MOON_DELAY_TICKS, SLICE_KIN_DELAY_TICKS, SLICE_CROSSROADS_RETURN_DELAY_TICKS, SLICE_SWINDLER_DELAY_TICKS } from '../src/data/encounters/vertical-slice';
import { COMPANY_GATE_RETURN_DELAY_TICKS, COMPANY_OFFER_RETURN_DELAY_TICKS, COMPANY_ROMANCE_RETURN_DELAY_TICKS, COMPANY_DISPUTE_RETURN_DELAY_TICKS } from '../src/data/encounters/company-drama';
import { MENTORSHIP_NEXT_MEETING_DELAY_TICKS } from '../src/data/mentorship-templates/law56-backing';
import { LOSS_WEAR_PER_LOSS, LOSS_WEAR_EASE_PER_TICK } from '../src/engine/lossWear';
import { GOD_MOVE_ASKS_PER_SEASON } from '../src/data/god-moves-content';
import { MEASURED as ECONOMY, POLICIES, runModel, summarise } from './economy-model';

/**
 * What only played games can tell. Six simulated games on this build (2026-12-22, seeds 42, 99, 7,
 * the standard player twice: before and after the season stakes), each to the end of a won age.
 */
export const MEASURED = {
  /** Doom ticks failures push per tick played (the economy model's reading; 0.25 to 0.33). */
  doomFedPerTick: ECONOMY.doomFedPerTick,
  /** Chapters (stories that asked the player) in an age: 29, 26, 29; and 31, 25, 28. */
  chaptersPerAge: 28,
  /** Times the clock would stop for an idle held mortal in an age (threshold 4, six apart): 7, 6, 7. */
  idleStopsPerAge: 6.7,
  /** Steps that asked the player in one chapter: 59/29, 51/26, 55/29. */
  stepsPerChapter: 1.95,
  /** Chapters by season, spring to winter: [7,11,9,2], [3,10,10,3], [5,12,8,4]. */
  chaptersBySeason: [5, 11, 9, 3] as readonly number[],
  /** Chapters each mortal got, in the order bound (First, second, third): 15/11/3, 13/7/6, 12/11/6. */
  chaptersPerMortal: [13, 10, 5] as readonly number[],
  /** Ticks from the end of one mortal's story to her next (median): 23, 23, 24. She walks to it. */
  mortalGapTicks: 23,
  /** Cards won in an age (one of three after a won story): 10, 9, 8. */
  cardsWonPerAge: 9,
  /** Tick each rung opened: 37, 81 to 90, 144 to 155, 202 to 212. */
  rungAtTick: [37, 86, 150, 207] as readonly number[],
  /** Legend wins on day 24 (tick 288), twelve worlds, the standard player above (2026-12-31, every held story lifted to the floor): 24, 18, 20, 18, 24, 21, 9, 18, 28, 14, 21, 28. It was 17.0 over six worlds on 2026-12-28. */
  legendAtDay24: 20.3,
  /** Places counting for Dominion at the end, standard player (four claims): 5, 5, 5. */
  dominionStandard: 5,
  /** Places counting for Dominion on day 24 for a player who claims every two days (`--claim 14 --claimEvery 24 --defend`): 11, 12, 13 on 2026-12-31, with a mortal's stances capped and a location counted once (15 at the end; 14, 12 before). */
  dominionFocused: 12,
  /** Held mortals lost in an age, the standard player above (binds from the game's offers): 8 of 34 over twelve worlds on 2026-12-31 with every held story lifted to the floor (`HELD_FLOOR_LIFTS_EVERY_STORY`); 15 of 27 before it, where the mortal bound from an offer was lost in twelve of twelve. The 12 of 36 read earlier that day held three mortals from day 0 (`--bound 2`), which no person can. */
  // 2027-01-01: 9 of 35 (First 1) with summer to winter harder and held ground at 0.2; it had drifted to 4 of 35 before that.
  // 2027-01-01, a trade is played alone (`TRADE_TAKES_THE_STEP`): 21 of 71 over 24 worlds (13 of 35, then 8 of 36), and the model
  // player changed with it: it takes the best trade when that lifts more than its priced cards. Careful (`--trades sense`) 5 of 35, keen 8 of 31.
  // 2027-01-01, the circle's hand grows by rung (`CIRCLE_HAND_SCALE_BY_RUNG` 1.25, 1.25, 1.35, 1.5, 1.5): 12 of 35 over twelve worlds,
  // First lost in three (ticks 232, 313, 328, none in spring); with the 24 worlds before it, 33 of 106.
  // With `FIRST_SURVIVES_SPRING` and a second sample (seeds 11 to 22: 6 of 34), the final table reads 18 of 69 over 24 worlds.
  mortalsLostShare: 18 / 69,
  /** Share of rolls with cards played that the cards turned: 17/52, 14/42, 14/49. */
  cardsTurnedShare: 0.31,
  /** Pools' fill at the end of spring, summer, autumn and the age: 0.23, 0.33, 0.43, 0.53. */
  poolFillBySeason: [0.23, 0.33, 0.43, 0.53] as readonly number[],
  /** Minutes a person spends on one stop of each kind (a guess until Christian is timed: `cycle-hours`). */
  minutesPerStep: 2,
  minutesPerOtherStop: 1,
} as const;

export type Verdict = 'fits' | 'tight' | 'off';

export interface Loop {
  id: string;
  /** What the player would call it. */
  name: string;
  /** The loop it turns inside. */
  parent: 'age' | 'season' | 'chapter' | 'step' | 'mortal' | 'place' | null;
  /** One turn, in words. */
  turn: string;
  /** Turns in one age (a standard game). */
  perAge: number;
  /** Turns inside one turn of the parent. */
  perParent: number;
  /** The band `perParent` should sit in. */
  want: readonly [number, number];
  /** The constants that set it. */
  levers: string;
  /** Whether a constant sets it (`loopShape.test.ts` holds those) or only play shows it. */
  from: 'code' | 'play';
  note?: string;
}

/** The standard age in ticks: the Doom full, and the age's close a short winter after the Return. */
export function ageShape() {
  const doomFull = DEFAULT_DOOM_TICKS / (1 + MEASURED.doomFedPerTick);
  const ends = [JOURNEY_CALL_PHASE_END, JOURNEY_TRIALS_PHASE_END, JOURNEY_ORDEAL_PHASE_END, WON_AGE_WINTER_ENDS_AT_DOOM].map(p => p * doomFull);
  const seasons = ends.map((e, i) => e - (i === 0 ? 0 : ends[i - 1]));
  return {
    doomFull, closes: ends[3], seasonEnds: ends, seasonTicks: seasons,
    crisisAt: JOURNEY_TRIALS_PHASE_END * doomFull, ordealAt: JOURNEY_CRISIS_PHASE_END * doomFull, returnAt: JOURNEY_ORDEAL_PHASE_END * doomFull,
  };
}

/** The ticks binding offers come at, until autumn or a full court. */
export function bindingOfferTicks(): number[] {
  const age = ageShape();
  const out: number[] = [];
  for (let t = COMPANION_FIRST_OFFER_MIN_BOND_TICKS; t < BINDING_OFFERS_END_AT_DOOM * age.doomFull && out.length < COMPANION_COURT_MAX - 1; t += COMPANION_OFFER_GAP_TICKS) out.push(t);
  return out;
}

/** Tick after binding at which a thread reaches each tier (index = tier). */
export function tierTicks(): number[] {
  const t2 = TIER_PROMOTION_THRESHOLDS[2], t3 = t2 + TIER_PROMOTION_THRESHOLDS[3], t4 = t3 + TIER_PROMOTION_THRESHOLDS[4];
  return [0, 0, t2, t3, t4];
}

/** Every planted return's delay, by name. */
export const RETURN_DELAYS: Readonly<Record<string, number>> = {
  SLICE_FULL_MOON_DELAY_TICKS, SLICE_KIN_DELAY_TICKS, SLICE_CROSSROADS_RETURN_DELAY_TICKS, SLICE_SWINDLER_DELAY_TICKS,
  COMPANY_GATE_RETURN_DELAY_TICKS, COMPANY_OFFER_RETURN_DELAY_TICKS, COMPANY_ROMANCE_RETURN_DELAY_TICKS, COMPANY_DISPUTE_RETURN_DELAY_TICKS,
  MENTORSHIP_NEXT_MEETING_DELAY_TICKS,
  THREAD_ANSWER_DELAY_TICKS, THREAD_CLOSE_DELAY_TICKS, THREAD_AFTER_DELAY_TICKS,
};

export function buildLoops(): Loop[] {
  const age = ageShape();
  const seasonAvg = age.closes / 4;
  const offers = bindingOfferTicks();
  const tiers = tierTicks();
  const chapters = MEASURED.chaptersPerAge;
  const steps = chapters * MEASURED.stepsPerChapter;
  const economy = summarise(POLICIES.standard, runModel(POLICIES.standard));
  const tendsToFlower = Math.ceil((SANCTITY_FLOWERING_THRESHOLD - SANCTITY_BUILD_PER_ACTION) / SANCTITY_BUILD_PER_ACTION);
  const flowerTicks = tendsToFlower * 30;
  const firstOwn = [THREAD_ANSWER_DELAY_TICKS, THREAD_ANSWER_DELAY_TICKS + THREAD_CLOSE_DELAY_TICKS, THREAD_ANSWER_DELAY_TICKS + THREAD_CLOSE_DELAY_TICKS + THREAD_AFTER_DELAY_TICKS];
  const longestReturn = Math.max(...Object.values(RETURN_DELAYS));
  const lastOffer = offers[offers.length - 1] ?? 0;
  const otherStops = 8 /* journey visions */ + MEASURED.cardsWonPerAge + offers.length + 4 /* rung gifts */ + chapters /* one map decision a chapter */;
  const hours = (steps * MEASURED.minutesPerStep + otherStops * MEASURED.minutesPerOtherStop + 25 /* opening and ending */) / 60;

  return [
    { id: 'age', name: 'The age (one playthrough)', parent: null, turn: "The First's whole journey and the god's year, Doom against Mandate.", perAge: 1, perParent: hours, want: [2, 4], levers: 'DEFAULT_DOOM_TICKS', from: 'code',
      note: `${(age.closes / TICKS_PER_DAY).toFixed(0)} days, ${age.closes.toFixed(0)} ticks; about ${hours.toFixed(1)} hours for a person (the band is hours, at ${MEASURED.minutesPerStep} minutes a story step).` },
    { id: 'season', name: 'The season', parent: 'age', turn: "One stage of the First's journey, one rung for the god, one step wider for the circle, harder stories.", perAge: 4, perParent: 4, want: [4, 4], levers: 'JOURNEY_*_PHASE_END, HELD_STORY_RISE_BY_SEASON', from: 'code',
      note: `spring ${(age.seasonTicks[0] / 12).toFixed(0)} days, summer ${(age.seasonTicks[1] / 12).toFixed(0)}, autumn ${(age.seasonTicks[2] / 12).toFixed(0)}, winter ${(age.seasonTicks[3] / 12).toFixed(0)}.` },
    { id: 'chapter', name: 'The chapter (one story)', parent: 'season', turn: 'A held mortal reaches a story, you play it, it closes, you take a card and make one move on the map.', perAge: chapters, perParent: chapters / 4, want: [5, 10], levers: 'CHAPTER_SPACING_TICKS, STORY_BREATH_MIN_TICKS, STORY_DROUGHT_TICKS', from: 'play',
      note: `by season ${MEASURED.chaptersBySeason.join(', ')}; one about every ${(age.closes / chapters).toFixed(0)} ticks (the clock allows one every ${CHAPTER_SPACING_TICKS}; the walk to the next story is the rest).` },
    { id: 'spring-chapters', name: 'Chapters in spring', parent: 'season', turn: 'The First alone, then with a second mortal from day 4.', perAge: MEASURED.chaptersBySeason[0], perParent: MEASURED.chaptersBySeason[0], want: [5, 9], levers: 'STORY_BREATH_MIN_TICKS, FIRST_PATH_ROAD_DROUGHT_TICKS, the stories within her reach', from: 'play',
      note: 'Three worlds gave 7, 3 and 5: where she must walk far, spring is thin. Open.' },
    { id: 'step', name: 'The step (one hand)', parent: 'chapter', turn: 'A hand of up to five cards, essence spent, fate answers.', perAge: steps, perParent: MEASURED.stepsPerChapter, want: [1.8, 3], levers: 'authored steps per story', from: 'play',
      note: 'Stories are written in two or three steps; just under two ask you.' },
    { id: 'essence', name: 'Essence against the hand', parent: 'step', turn: 'Income between two steps against what one hand asks.', perAge: steps, perParent: economy.incomeOverAsk, want: [0.35, 0.6], levers: 'BASE_ESSENCE_PER_TICK, thread and place pay, card prices', from: 'code',
      note: `the game's whole income buys ${(economy.incomeOverAsk * 100).toFixed(0)}% of every card offered (the band is that share): one card a step in spring, two by autumn. Pools stand ${MEASURED.poolFillBySeason.map(f => `${(f * 100).toFixed(0)}%`).join(', ')} full at each season's end.` },
    { id: 'cards-turn', name: 'Cards turn the roll', parent: 'step', turn: 'A played hand changes what fate would have said.', perAge: steps * MEASURED.cardsTurnedShare, perParent: MEASURED.cardsTurnedShare, want: [0.25, 0.4], levers: 'CARD_ODDS_SCALE, HELD_STORY_DIFFICULTY_RISE', from: 'play' },
    { id: 'deck', name: 'The deck grows', parent: 'season', turn: 'A won story offers three cards, you keep one.', perAge: MEASURED.cardsWonPerAge, perParent: MEASURED.cardsWonPerAge / 4, want: [2, 3], levers: 'CARD_OFFER_MIN_TICKS_APART', from: 'play',
      note: `seven cards become ${7 + MEASURED.cardsWonPerAge}; the gap allows one every ${CARD_OFFER_MIN_TICKS_APART} ticks at most.` },
    { id: 'binding', name: 'A new mortal is offered', parent: 'age', turn: '"Who else will you bind?", three people from the First\'s road.', perAge: offers.length, perParent: offers.length, want: [3, 5], levers: 'COMPANION_FIRST_OFFER_MIN_BOND_TICKS, COMPANION_OFFER_GAP_TICKS, BINDING_OFFERS_END_AT_DOOM', from: 'code',
      note: `on days ${offers.map(t => (t / 12).toFixed(0)).join(', ')}; none after autumn begins.` },
    { id: 'arc', name: "A mortal's arc", parent: 'age', turn: 'Bound, her stories, a deeper thread, an ending or the age\'s end.', perAge: 3, perParent: (age.returnAt - lastOffer) / TICKS_PER_DAY, want: [7, 30], levers: 'COMPANION_OFFER_GAP_TICKS, BINDING_OFFERS_END_AT_DOOM, CHAPTER_SPACING_TICKS', from: 'code',
      note: `the band is the days the last mortal offered has before the Return; chapters per mortal ${MEASURED.chaptersPerMortal.join(', ')} in the order bound.` },
    { id: 'tier', name: 'A thread deepens', parent: 'mortal', turn: 'A thread held long enough rises a tier (pays more, costs more).', perAge: 3, perParent: tiers[4] / age.crisisAt, want: [0.5, 1], levers: 'TIER_PROMOTION_THRESHOLDS', from: 'code',
      note: `tier 2, 3, 4 on day ${tiers.slice(2).map(t => (t / 12).toFixed(0)).join(', ')} of holding. The band is tier 4 as a share of the time to the Crisis (day ${(age.crisisAt / 12).toFixed(0)}): over 1 and the Apotheosis cannot be offered.` },
    { id: 'apotheosis', name: 'The Apotheosis can be reached', parent: 'age', turn: 'A mortal at tier 4 becomes an aspect of the god.', perAge: 1, perParent: (offers[0] + tiers[4] + ASPECT_ELIGIBILITY_TICKS) / age.returnAt, want: [0.5, 1], levers: 'TIER_PROMOTION_THRESHOLDS, ASPECT_ELIGIBILITY_TICKS', from: 'code',
      note: 'the band is when the second mortal bound could be offered it, as a share of the time to the Return.' },
    { id: 'rung', name: 'The god climbs a rung', parent: 'season', turn: 'Attunement marks open the next rung: a gift, stronger cards, a wider circle.', perAge: 4, perParent: MEASURED.rungAtTick[3] / age.crisisAt, want: [0.7, 1.1], levers: 'PROGRESSION_RUNG_MARKS', from: 'play',
      note: `rungs on days ${MEASURED.rungAtTick.map(t => (t / 12).toFixed(0)).join(', ')}: one in spring, two in summer, the last as autumn begins. The band is the last rung against the start of autumn.` },
    { id: 'circle', name: 'The circle widens', parent: 'season', turn: 'Each rung lets the circle be one hex wider, and held places fill it.', perAge: 2, perParent: MEASURED.dominionStandard / GODS_CIRCLE_PLACES_FOR_RADIUS[3], want: [1, 1.8], levers: 'GODS_CIRCLE_PLACES_FOR_RADIUS, GODS_CIRCLE_RADIUS_BY_RUNG', from: 'play',
      note: `radius 2, 3, 4 need ${GODS_CIRCLE_PLACES_FOR_RADIUS.slice(2).join(', ')} places; the standard player holds ${MEASURED.dominionStandard} and reaches radius 3. The band is places held against what radius 3 needs.` },
    { id: 'place', name: 'A place is claimed and flowers', parent: 'season', turn: 'Claim, tend three times, it flowers and pays double; a rival may contest it.', perAge: 4, perParent: flowerTicks / seasonAvg, want: [0.5, 1.2], levers: 'SANCTITY_BUILD_PER_ACTION, SANCTITY_FLOWERING_THRESHOLD, SOURCE_UPKEEP_RISE_PER_PLACE', from: 'code',
      note: `${tendsToFlower} tendings, about ${(flowerTicks / 12).toFixed(0)} days to flower (the band is that as a share of a season); the first two places pay back in two to three days (\`npm run model:economy\`).` },
    { id: 'first-story', name: "The First's own story", parent: 'season', turn: 'What the opening said about her comes back: a return, a close, a last chapter.', perAge: 3, perParent: firstOwn[2] / age.crisisAt, want: [0.6, 1.05], levers: 'THREAD_ANSWER_DELAY_TICKS, THREAD_CLOSE_DELAY_TICKS, THREAD_AFTER_DELAY_TICKS', from: 'code',
      note: `on days ${firstOwn.map(t => (t / 12).toFixed(0)).join(', ')}: spring, summer, the edge of autumn. After that her journey visions carry her (Crisis, Ordeal, Return).` },
    { id: 'returns', name: 'What is planted comes back', parent: 'season', turn: 'A sequel, an enemy, a quarrel picked up again.', perAge: 0, perParent: longestReturn / RETURN_DELAY_MAX_TICKS, want: [0, 1], levers: 'RETURN_DELAY_MAX_TICKS and each *_DELAY_TICKS', from: 'code',
      note: `the longest wait is ${longestReturn} ticks (${(longestReturn / 12).toFixed(0)} days), one season; six were 120 to 300.` },
    { id: 'panels', name: 'The interface arrives', parent: 'age', turn: 'One panel beside the map for every second story of the First.', perAge: 10, perParent: (10 * OPENING_REVEAL_CHAPTERS_PER_ARRIVAL * (age.closes / MEASURED.chaptersPerMortal[0])) / age.crisisAt, want: [0.3, 1], levers: 'OPENING_REVEAL_CHAPTERS_PER_ARRIVAL, OPENING_REVEAL_CEILING_TICKS', from: 'play',
      note: `about ten panels (the Doom comes with the Mandate, at its first mention), one every ${OPENING_REVEAL_CHAPTERS_PER_ARRIVAL} of her stories, and she closes about ${MEASURED.chaptersPerMortal[0]} in an age: the last ones arrive in winter or not at all (all are ready by tick ${OPENING_REVEAL_CEILING_TICKS}). Left alone: the quiet first map is Christian's open call. The band is when the last panel arrives, against the start of autumn.` },
    { id: 'lessons', name: 'The lessons', parent: 'season', turn: 'One mortal, then the god moves, claims a place, tends it; each opens when the one before is done. A second mortal by free pick after two of her stories.', perAge: 7, perParent: (LESSON_MOVE_IDLE_TICKS + LESSON_CLAIM_IDLE_TICKS) / (POLICIES.standard.firstClaimDay * TICKS_PER_DAY), want: [0.3, 1.3], levers: 'LESSON_MOVE_IDLE_TICKS, LESSON_CLAIM_IDLE_TICKS, LESSON_SEEK_IDLE_TICKS, LESSONS_ENABLED', from: 'code',
      note: `a player who does nothing still holds the claim card on day ${((LESSON_MOVE_IDLE_TICKS + LESSON_CLAIM_IDLE_TICKS) / TICKS_PER_DAY).toFixed(0)} (the band is that against day ${POLICIES.standard.firstClaimDay}, where the standard game makes its first claim: an idle player may be a day behind it); one who plays gets each lesson as the last is done. Tending to flower is summer's payoff, not a lesson.` },
    { id: 'map-move', name: 'The map move', parent: 'season', turn: 'A closed chapter holds the clock for a move on the map when the move is new or matters: the first of its kind, a rival at a held place, a story headed outside the circle.', perAge: GOD_MOVE_ASKS_PER_SEASON * 4, perParent: GOD_MOVE_ASKS_PER_SEASON, want: [1, 3], levers: 'GOD_MOVE_ASKS_PER_SEASON, GOD_MOVE_ASKS_ENABLED, GOD_MOVES_SHOWN', from: 'code',
      note: `at most ${GOD_MOVE_ASKS_PER_SEASON} holds a season, ${GOD_MOVE_ASKS_PER_SEASON * 4} an age, of the ${chapters} chapters; the marks stand on the map after every chapter without stopping it. The hours above already count a minute of map time for every chapter.` },
    { id: 'idle-stop', name: 'A mortal stands idle', parent: 'season', turn: 'A held mortal with nothing to do for a third of a day stops the clock, once per spell.', perAge: MEASURED.idleStopsPerAge, perParent: MEASURED.idleStopsPerAge / 4, want: [1, 3], levers: 'IDLE_STOP_TICKS, IDLE_STOPS_APART_TICKS', from: 'play',
      note: 'more than three a season and time no longer runs by itself between stories; under one and an idle mortal goes unseen. Rises with mortals held.' },
    { id: 'wear', name: 'A loss wears off', parent: 'season', turn: 'A lost story wears a mortal; a quiet season mends one loss.', perAge: 0, perParent: (LOSS_WEAR_PER_LOSS / LOSS_WEAR_EASE_PER_TICK) / seasonAvg, want: [0.7, 1.3], levers: 'LOSS_WEAR_PER_LOSS, LOSS_WEAR_EASE_PER_TICK', from: 'code' },
    { id: 'lost', name: 'Mortals lost', parent: 'age', turn: 'A run of losses ends a mortal\'s story in grief, madness or death.', perAge: 3 * MEASURED.mortalsLostShare, perParent: MEASURED.mortalsLostShare, want: [0.25, 0.34], levers: 'LOSS_WEAR_PER_LOSS, LOSS_WEAR_HEAL_PER_WIN, STORY_ENDING_*', from: 'play',
      note: 'fifteen of thirty-six in twelve games on 2026-12-31, the First in one. A loss wears a fifth of the bar, a win mends half of that, and a whole mortal survives one lost story. Above the target: work scenes skip the held-story floor and come in runs.' },
    { id: 'legend', name: 'Legend is won', parent: 'age', turn: `${WIN_LEGEND_TARGET} stories won with your hand in them.`, perAge: 1, perParent: MEASURED.legendAtDay24 / WIN_LEGEND_TARGET, want: [0.85, 1.25], levers: 'WIN_LEGEND_TARGET', from: 'play',
      note: 'the band is wins on day 24 (the Return) against the target: it should be decided in autumn.' },
    { id: 'dominion', name: 'Dominion is won', parent: 'age', turn: `${WIN_DOMINION_TARGET} places held by you and your mortals.`, perAge: 1, perParent: MEASURED.dominionFocused / WIN_DOMINION_TARGET, want: [0.85, 1.25], levers: 'WIN_DOMINION_TARGET, DOMINION_COUNTS_THE_GODS_PLACES', from: 'play',
      note: `the band is what a player who claims every two days holds at the Return against the target; the standard player holds ${MEASURED.dominionStandard}.` },
  ];
}

export function verdict(l: Loop): Verdict {
  const [lo, hi] = l.want;
  if (l.perParent >= lo && l.perParent <= hi) return 'fits';
  const slack = 0.15 * Math.max(Math.abs(lo), Math.abs(hi));
  return l.perParent >= lo - slack && l.perParent <= hi + slack ? 'tight' : 'off';
}

function main(): void {
  const loops = buildLoops();
  if (process.argv.includes('--json')) { console.log(JSON.stringify({ age: ageShape(), measured: MEASURED, offers: bindingOfferTicks(), tiers: tierTicks(), loops: loops.map(l => ({ ...l, verdict: verdict(l) })) })); return; }
  const age = ageShape();
  console.log(`\nOne playthrough: ${(age.closes / 12).toFixed(0)} days (${age.closes.toFixed(0)} ticks). Seasons end on days ${age.seasonEnds.map(e => (e / 12).toFixed(0)).join(', ')}. Crisis day ${(age.crisisAt / 12).toFixed(0)}, Ordeal day ${(age.ordealAt / 12).toFixed(0)}, Return day ${(age.returnAt / 12).toFixed(0)}.\n`);
  console.log('loop'.padEnd(34) + 'inside'.padEnd(9) + 'an age'.padStart(7) + 'in parent'.padStart(11) + '  band'.padEnd(14) + 'verdict  from');
  for (const l of loops) {
    const f = (x: number) => (Math.abs(x) >= 10 ? x.toFixed(0) : x.toFixed(2));
    console.log(l.name.padEnd(34).slice(0, 34) + String(l.parent ?? '').padEnd(9) + f(l.perAge).padStart(7) + f(l.perParent).padStart(11) + `  ${f(l.want[0])} to ${f(l.want[1])}`.padEnd(14) + verdict(l).padEnd(9) + l.from);
    if (l.note) console.log(`    ${l.note}`);
  }
  const off = loops.filter(l => verdict(l) !== 'fits');
  console.log(`\n${loops.length - off.length} of ${loops.length} loops fit. ${off.length ? 'Not fitting: ' + off.map(l => `${l.name} (${verdict(l)})`).join('; ') + '.' : ''}\n`);
}

if (process.argv[1] && /loop-model\.(ts|mjs)$/.test(process.argv[1])) main();
