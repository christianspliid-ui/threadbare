/**
 * The First's own thread: which scene brings each opening vignette's premise back.
 *
 * One row per candidate vignette that has a thread authored. A vignette without a
 * row simply has no thread yet (`firstThread.ts` plants nothing). Add a row when
 * its scenes exist under `src/data/encounters/first-thread-*.ts`.
 *
 * A row has one opener per pole of the mortal's opening scene (`cold-open-scenes.ts`),
 * so what returns is what she did there. `firstThreadOpener` picks one from the
 * record of that scene.
 */

import type { UnifiedActionTemplate } from '../types/unifiedAction';
import type { MeetingChoiceRecord } from '../types/meetingEncounter';
import { FIRST_THREAD_SENTINEL, SENTINEL_WORD_FROM_THE_WALL_ID } from './encounters/first-thread-sentinel';
import { FIRST_THREAD_SABOTEUR, SABOTEUR_THE_MEN_WHO_PAID_ID, SABOTEUR_THE_THIRD_BOLT_ID } from './encounters/first-thread-saboteur';
import { FIRST_THREAD_ORATOR, ORATOR_HIS_OLD_CRATE_ID, ORATOR_WITHOUT_A_CROWD_ID } from './encounters/first-thread-orator';
import { CHAMPION_THE_THIRD_ROW_ID, CHAMPION_THREE_PURSES_ID, FIRST_THREAD_CHAMPION } from './encounters/first-thread-champion';
import { FIRST_THREAD_TACTICIAN, TACTICIAN_ONE_OF_THE_FORTY_ID, TACTICIAN_THE_TALLY_SHE_BURNED_ID } from './encounters/first-thread-tactician';
import { DIVINER_ONE_SILVER_ID, DIVINER_PAID_TO_ANSWER_ID, FIRST_THREAD_DIVINER } from './encounters/first-thread-diviner';
import { FIRST_THREAD_INFILTRATOR, INFILTRATOR_A_SERVANTS_HAND_ID, INFILTRATOR_WHAT_THE_SERVANTS_SAW_ID } from './encounters/first-thread-infiltrator';
import { FIRST_THREAD_SCOUT, SCOUT_THANK_HER_OR_HANG_HER_ID, SCOUT_WHO_SAW_THEM_ID } from './encounters/first-thread-scout';
import { FIRST_THREAD_TEMPLAR, TEMPLAR_ASH_ID, TEMPLAR_THREE_DEAD_MEN_ID } from './encounters/first-thread-templar';
import { FIRST_THREAD_MANIPULATOR, MANIPULATOR_ON_SOMEONES_LIST_ID, MANIPULATOR_WHO_SOLD_HER_ID } from './encounters/first-thread-manipulator';
import { FIRST_THREAD_SMUGGLER, SMUGGLER_HER_OWN_GARRISON_ID, SMUGGLER_WHERE_HE_WAS_ID } from './encounters/first-thread-smuggler';
import { FIRST_THREAD_MERCHANT, MERCHANT_HER_NAME_ON_IT_ID, MERCHANT_WHAT_WAS_LEFT_IN_IT_ID } from './encounters/first-thread-merchant';
import { FIRST_THREAD_PATRON, PATRON_NOTHING_LEFT_TO_GIVE_ID, PATRON_RENT_DAY_ID } from './encounters/first-thread-patron';
import { COUNSELOR_A_SECOND_ANSWER_ID, COUNSELOR_THE_DUKES_QUESTION_ID, FIRST_THREAD_COUNSELOR } from './encounters/first-thread-counselor';
import { FIRST_THREAD_RUNECASTER, RUNECASTER_UNDER_THE_TURF_ID, RUNECASTER_WHAT_SHE_CUT_ID } from './encounters/first-thread-runecaster';
import { EMPATH_THE_DOOR_ID, EMPATH_THE_SLOW_WAY_ID, FIRST_THREAD_EMPATH } from './encounters/first-thread-empath';
import { FIRST_THREAD_MARTYR, MARTYR_HOW_LONG_HE_CALLED_ID, MARTYR_ON_DOVS_ROPE_ID } from './encounters/first-thread-martyr';
import { CARTOGRAPHER_BLACK_HANDS_ID, CARTOGRAPHER_THE_SECOND_COMMISSION_ID, FIRST_THREAD_CARTOGRAPHER } from './encounters/first-thread-cartographer';
import { FIRST_THREAD_ORACLE, ORACLE_THE_REST_OF_IT_ID, ORACLE_WHY_SHE_WATCHES_ID } from './encounters/first-thread-oracle';
import { FIRST_THREAD_MASON, MASON_NOT_SURE_ID, MASON_THE_SOUTHERNER_ID } from './encounters/first-thread-mason';
import { ELDER_NO_MORE_THAN_THAT_ID, ELDER_UNINVITED_ID, FIRST_THREAD_ELDER } from './encounters/first-thread-elder';
import { FIRST_THREAD_GEOMANCER, GEOMANCER_A_DATE_FOR_MIDSUMMER_ID, GEOMANCER_WHAT_THE_TIMBER_WILL_BEAR_ID } from './encounters/first-thread-geomancer';
import { FIRST_THREAD_SEER, SEER_TELL_ME_FIRST_ID, SEER_WHOSE_BARLEY_ID } from './encounters/first-thread-seer';
import { APOSTLE_PROOF_ID, APOSTLE_WHY_HE_WENT_ID, FIRST_THREAD_APOSTLE } from './encounters/first-thread-apostle';

export type FirstThreadPole = 'a' | 'b';

export interface FirstThreadOpener {
  /** The seed-only scene that opens the thread. */
  readonly templateId: string;
  /** What the chronicle says when the thread is planted. */
  readonly seedLabel: string;
}

export interface FirstThreadStory {
  /** The return when the opening scene ended on pole a, and on pole b. */
  readonly a: FirstThreadOpener;
  readonly b: FirstThreadOpener;
  /**
   * The opening scene's half-measure (a near miss) commits to neither pole. This names
   * the return whose prose still holds after it.
   */
  readonly tempered: FirstThreadPole;
  /** A First with no opening scene on record (the long opening, a seeded game). */
  readonly unknown: FirstThreadPole;
}

/**
 * Ticks after the bond before the thread's first scene may fire: half a season,
 * after her first chapters and before the opening is forgotten.
 * @range 12–180
 */
export const FIRST_THREAD_DELAY_TICKS = 45;

/** Above an ordinary sequel (1.0), so her own story is not crowded out when it comes due. @range 1–3 */
export const FIRST_THREAD_SEED_PRIORITY = 2;

/** Every mortal's opening scene in `cold-open-scenes.ts` has an id of this form (`CO-SABOTEUR`). */
export const OPENING_SCENE_ID_PREFIX = 'CO-';

const SENTINEL_OPENER: FirstThreadOpener = {
  templateId: SENTINEL_WORD_FROM_THE_WALL_ID,
  seedLabel: 'Something is still moving below the wall she used to watch.',
};

export const FIRST_THREAD_STORIES: Readonly<Record<string, FirstThreadStory>> = {
  // Went down the rope, or named the place at dawn: either way the wall wants it again.
  'vignette.iron.sentinel': { a: SENTINEL_OPENER, b: SENTINEL_OPENER, tempered: 'a', unknown: 'a' },
  'vignette.shadow.saboteur': {
    a: {
      templateId: SABOTEUR_THE_MEN_WHO_PAID_ID,
      seedLabel: 'The men who paid for an open gate have heard that it held.',
    },
    b: {
      templateId: SABOTEUR_THE_THIRD_BOLT_ID,
      seedLabel: 'Somebody walked out of the town behind the gate he opened.',
    },
    tempered: 'b',
    unknown: 'b',
  },
  'vignette.heart.demagogue': {
    a: {
      templateId: ORATOR_WITHOUT_A_CROWD_ID,
      seedLabel: 'The market square did something with his words after he left it.',
    },
    b: {
      templateId: ORATOR_HIS_OLD_CRATE_ID,
      seedLabel: 'There is a new man on the crate in the market square, and he talks about the old one.',
    },
    tempered: 'a',
    unknown: 'a',
  },
  'vignette.iron.champion': {
    a: {
      templateId: CHAMPION_THE_THIRD_ROW_ID,
      seedLabel: 'The woman in the third row kept her stake that night, and the pit has not forgiven her.',
    },
    b: {
      templateId: CHAMPION_THREE_PURSES_ID,
      seedLabel: 'The woman who bet everything on him in the fourth round is hauling for other people now.',
    },
    tempered: 'a',
    unknown: 'a',
  },
  'vignette.iron.tactician': {
    a: {
      templateId: TACTICIAN_THE_TALLY_SHE_BURNED_ID,
      seedLabel: 'Somebody in her old company has been counting what the east gate cost.',
    },
    b: {
      templateId: TACTICIAN_ONE_OF_THE_FORTY_ID,
      seedLabel: 'One of the forty she counted at the north gate is still walking.',
    },
    tempered: 'b',
    unknown: 'b',
  },
  'vignette.veil.diviner': {
    a: {
      templateId: DIVINER_PAID_TO_ANSWER_ID,
      seedLabel: 'The village that stoned her moved its grain on her word, and people have started to come.',
    },
    b: {
      templateId: DIVINER_ONE_SILVER_ID,
      seedLabel: 'The reeve who would not pay a silver has found one.',
    },
    tempered: 'a',
    unknown: 'b',
  },
  'vignette.shadow.infiltrator': {
    a: {
      templateId: INFILTRATOR_A_SERVANTS_HAND_ID,
      seedLabel: 'The man who did not drink is looking for the servant who stopped him.',
    },
    b: {
      templateId: INFILTRATOR_WHAT_THE_SERVANTS_SAW_ID,
      seedLabel: 'The widow of the man who drank is asking every servant what they saw.',
    },
    tempered: 'a',
    unknown: 'b',
  },
  'vignette.eye.scout': {
    a: {
      templateId: SCOUT_THANK_HER_OR_HANG_HER_ID,
      seedLabel: 'The general has not decided whether to thank her or hang her.',
    },
    b: {
      templateId: SCOUT_WHO_SAW_THEM_ID,
      seedLabel: 'The warband she counted went somewhere after it broke camp.',
    },
    tempered: 'a',
    unknown: 'b',
  },
  'vignette.star.templar': {
    a: { templateId: TEMPLAR_THREE_DEAD_MEN_ID, seedLabel: 'The village he stood for has decided why he is alive.' },
    b: { templateId: TEMPLAR_ASH_ID, seedLabel: 'The village he led to the hills is going to build the shrine again.' },
    tempered: 'b',
    unknown: 'a',
  },
  'vignette.shadow.manipulator': {
    a: { templateId: MANIPULATOR_ON_SOMEONES_LIST_ID, seedLabel: 'The man who asked about the miller\'s widow has started asking about her.' },
    b: { templateId: MANIPULATOR_WHO_SOLD_HER_ID, seedLabel: 'The mill has changed hands, and the widow wants to know who sold her.' },
    tempered: 'a',
    unknown: 'a',
  },
  'vignette.gold.merchant': {
    a: { templateId: MERCHANT_HER_NAME_ON_IT_ID, seedLabel: 'The table saw her give back two hundred crowns. Old Corwen has thought of a use for that.' },
    b: { templateId: MERCHANT_WHAT_WAS_LEFT_IN_IT_ID, seedLabel: 'Old Corwen has been going over the old count again, alone.' },
    tempered: 'b',
    unknown: 'a',
  },
  'vignette.gold.patron': {
    a: { templateId: PATRON_NOTHING_LEFT_TO_GIVE_ID, seedLabel: 'Halbrecht has sold the street\'s debts to someone who means to collect.' },
    b: { templateId: PATRON_RENT_DAY_ID, seedLabel: 'The roofs on his street leak, and the first rent day is coming.' },
    tempered: 'b',
    unknown: 'a',
  },
  'vignette.heart.counselor': {
    a: { templateId: COUNSELOR_A_SECOND_ANSWER_ID, seedLabel: 'The king has not sat a council since she said the name. He has sent for her alone.' },
    b: { templateId: COUNSELOR_THE_DUKES_QUESTION_ID, seedLabel: 'The king\'s brother has noticed who stayed behind that night.' },
    tempered: 'b',
    unknown: 'a',
  },
  'vignette.veil.runecaster': {
    a: { templateId: RUNECASTER_UNDER_THE_TURF_ID, seedLabel: 'Somebody from the valley has been up among the stones, looking for a goat.' },
    b: { templateId: RUNECASTER_WHAT_SHE_CUT_ID, seedLabel: 'The stone still hums, and on a quiet night the valley can hear it.' },
    tempered: 'b',
    unknown: 'a',
  },
  'vignette.veil.empath': {
    a: { templateId: EMPATH_THE_DOOR_ID, seedLabel: 'The girl\'s father carried her home well. Then he came back.' },
    b: { templateId: EMPATH_THE_SLOW_WAY_ID, seedLabel: 'The herbwife two villages over has sent word, and is following it herself.' },
    tempered: 'a',
    unknown: 'a',
  },
  'vignette.heart.martyr': {
    a: { templateId: MARTYR_ON_DOVS_ROPE_ID, seedLabel: 'Dov has bought a length of rope and has been practising a knot.' },
    b: { templateId: MARTYR_HOW_LONG_HE_CALLED_ID, seedLabel: 'The man at the top of the shrine stairs had a daughter on the hill farms.' },
    tempered: 'a',
    unknown: 'a',
  },
  'vignette.eye.cartographer': {
    a: { templateId: CARTOGRAPHER_THE_SECOND_COMMISSION_ID, seedLabel: 'The king liked the pass. He wants the rest of that corner drawn.' },
    b: { templateId: CARTOGRAPHER_BLACK_HANDS_ID, seedLabel: 'The king\'s surveyor has been looking at the one blank corner on the sheet.' },
    tempered: 'a',
    unknown: 'a',
  },
  'vignette.eye.oracle': {
    a: { templateId: ORACLE_THE_REST_OF_IT_ID, seedLabel: 'The boy\'s mother believed a stranger and ran. She has questions now.' },
    b: { templateId: ORACLE_WHY_SHE_WATCHES_ID, seedLabel: 'The boy in the doorway has noticed who looks at him.' },
    tempered: 'b',
    unknown: 'a',
  },
  'vignette.stone.mason': {
    a: { templateId: MASON_THE_SOUTHERNER_ID, seedLabel: 'The steward has not forgiven a late wall. He is sending a second pair of hands.' },
    b: { templateId: MASON_NOT_SURE_ID, seedLabel: 'The wall is finished and looks right. The steward is coming with the purse and a paper.' },
    tempered: 'a',
    unknown: 'a',
  },
  'vignette.stone.elder': {
    a: { templateId: ELDER_NO_MORE_THAN_THAT_ID, seedLabel: 'The old rule held at her bench. Old Harrow\'s widow has thought of a little more it might mean.' },
    b: { templateId: ELDER_UNINVITED_ID, seedLabel: 'The Harrows have stopped bringing things to her bench. They are settling one at the water.' },
    tempered: 'b',
    unknown: 'a',
  },
  'vignette.stone.geomancer': {
    a: { templateId: GEOMANCER_A_DATE_FOR_MIDSUMMER_ID, seedLabel: 'The priests have sent for him at last. They want a date.' },
    b: { templateId: GEOMANCER_WHAT_THE_TIMBER_WILL_BEAR_ID, seedLabel: 'Bertil has been down to look at the timber under the temple again.' },
    tempered: 'a',
    unknown: 'a',
  },
  'vignette.star.seer': {
    a: { templateId: SEER_TELL_ME_FIRST_ID, seedLabel: 'The frost came as she said. The headman is walking up to her hut with a jug.' },
    b: { templateId: SEER_WHOSE_BARLEY_ID, seedLabel: 'The frost took the late barley. Somebody remembers the seer looking up at the feast.' },
    tempered: 'b',
    unknown: 'a',
  },
  'vignette.star.apostle': {
    a: { templateId: APOSTLE_PROOF_ID, seedLabel: 'He was sick and did not die. The village has decided what that proves.' },
    b: { templateId: APOSTLE_WHY_HE_WENT_ID, seedLabel: 'The boy who watched him leave from the sick-house door has set out on foot.' },
    tempered: 'a',
    unknown: 'a',
  },
  'vignette.gold.smuggler': {
    a: { templateId: SMUGGLER_HER_OWN_GARRISON_ID, seedLabel: 'The captain who wrote his face down has the fever on her own side of the river.' },
    b: { templateId: SMUGGLER_WHERE_HE_WAS_ID, seedLabel: 'Someone on the far side wants to know where the medicine was for three nights.' },
    tempered: 'b',
    unknown: 'a',
  },
};

/** The return owed to a First, from the record of her opening scene. Undefined when her vignette has no thread. */
export function firstThreadOpener(record: MeetingChoiceRecord | undefined): FirstThreadOpener | undefined {
  const story = record?.vignetteId ? FIRST_THREAD_STORIES[record.vignetteId] : undefined;
  if (!story) return undefined;
  const outcome = record?.formativeOutcomes?.[0];
  // Only her own opening scene says which way she went. Any other first test (a First
  // met before those scenes existed, the long opening) is about something else.
  if (!outcome || !outcome.templateId?.startsWith(OPENING_SCENE_ID_PREFIX)) return story[story.unknown];
  if (outcome.band === 'near_miss') return story[story.tempered];
  return story[outcome.writtenPole];
}

/** Every scene a thread can open on. `seedOnlySequels.ts` lets the engine plant them. */
export const FIRST_THREAD_OPENER_IDS: readonly string[] = [
  ...new Set(Object.values(FIRST_THREAD_STORIES).flatMap(story => [story.a.templateId, story.b.templateId])),
];

/** Every thread's scenes, in one list. `unified-action-templates.ts` registers it. */
export const FIRST_THREAD_SCENES: readonly UnifiedActionTemplate[] = [
  ...FIRST_THREAD_SENTINEL,
  ...FIRST_THREAD_SABOTEUR,
  ...FIRST_THREAD_ORATOR,
  ...FIRST_THREAD_CHAMPION,
  ...FIRST_THREAD_TACTICIAN,
  ...FIRST_THREAD_DIVINER,
  ...FIRST_THREAD_INFILTRATOR,
  ...FIRST_THREAD_SCOUT,
  ...FIRST_THREAD_TEMPLAR,
  ...FIRST_THREAD_MANIPULATOR,
  ...FIRST_THREAD_SMUGGLER,
  ...FIRST_THREAD_MERCHANT,
  ...FIRST_THREAD_PATRON,
  ...FIRST_THREAD_COUNSELOR,
  ...FIRST_THREAD_RUNECASTER,
  ...FIRST_THREAD_EMPATH,
  ...FIRST_THREAD_MARTYR,
  ...FIRST_THREAD_CARTOGRAPHER,
  ...FIRST_THREAD_ORACLE,
  ...FIRST_THREAD_MASON,
  ...FIRST_THREAD_ELDER,
  ...FIRST_THREAD_GEOMANCER,
  ...FIRST_THREAD_SEER,
  ...FIRST_THREAD_APOSTLE,
];

/** Every scene that belongs to a First's own thread, by id. The ending reads it. */
export const FIRST_THREAD_TEMPLATES: ReadonlyMap<string, UnifiedActionTemplate> = new Map(
  FIRST_THREAD_SCENES.map(template => [template.id, template] as const),
);

/** The ending retells at most this many of her thread's scenes, the latest ones. @range 1–4 */
export const FIRST_THREAD_ENDING_MAX_LINES = 2;
