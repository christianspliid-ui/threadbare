/**
 * The Sentinel's own thread: what she heard below the wall.
 *
 * The opening shows the wall-watcher (`vignette.iron.sentinel`) on the third night
 * watch, listening to movement below the wall that nobody believed. A played age
 * (2026-12-04) never came back to it. These three scenes do:
 *
 * - `first.sentinel.word_from_the_wall` — a runner from her old watch finds her. What
 *   she heard was real. She has to tell them, from memory, where to dig.
 * - `first.sentinel.the_drain_sealed` — the **found** branch, most of a year later:
 *   the watch sealed the drain and sends her what they took out of it.
 * - `first.sentinel.the_wrong_stones` — the **missed** branch: they dug where she
 *   said and found nothing, and the wall was breached a second time.
 *
 * **Seed-only** (`drawable: false`): `firstThread.ts` plants the first one once, after
 * the bond, for a First with this vignette, and the first scene plants one of the two
 * sequels. All three fire wherever she stands, so the prose never names the place she
 * is in and no effect targets `$here`. There is no cast: the watch is far away and
 * speaks through a runner, so nothing binds a bystander at her feet into her past.
 */

import type { UnifiedActionTemplate } from '../../types/unifiedAction';

export const SENTINEL_WORD_FROM_THE_WALL_ID = 'first.sentinel.word_from_the_wall';
export const SENTINEL_THE_DRAIN_SEALED_ID = 'first.sentinel.the_drain_sealed';
export const SENTINEL_THE_WRONG_STONES_ID = 'first.sentinel.the_wrong_stones';

/** Placing a sound heard at night, from memory, for people who did not believe her. */
const WORD_FROM_THE_WALL_DIFFICULTY = 0.5;
/** Reading what the watch sends her: the proof is already in her hands. */
const DRAIN_SEALED_DIFFICULTY = 0.35;
/** Answering the watch after her directions failed them. */
const WRONG_STONES_DIFFICULTY = 0.55;
/**
 * From the runner to the watch's answer. The runner comes about 45 ticks after the bond
 * and a year is 360, so 320 puts the answer in the first spring of year two. At 200 it
 * arrived in the first autumn (played age, 2026-12-04).
 */
const SENTINEL_SEQUEL_DELAY_TICKS = 320;

export const SENTINEL_WORD_FROM_THE_WALL: UnifiedActionTemplate = {
  id: SENTINEL_WORD_FROM_THE_WALL_ID,
  stakes: {
    goal: 'tell the watch where the sound below the wall came from',
    risk: 'send the watch to dig in the wrong place',
    won: 'told the watch where the sound below the wall came from',
    lost: 'sent the watch to dig in the wrong place',
  },
  // Seed-only: planted once after the bond for a First with the sentinel vignette.
  drawable: false,
  aboutElsewhere: true,
  name: 'Word from the Wall',
  description: 'A runner from the wall {name} used to watch has found her. What she heard on the night watch was real.',
  rarityTier: 2,
  intrinsicTier: 'shaping',
  reach: 'iron',
  crudType: 'read',
  scale: 'local',
  apCost: 1,
  actorAffinities: ['individual'],
  motivations: ['preservation_transformation'],
  steps: [
    {
      reach: 'iron',
      duration: { min: 1, max: 2 },
      difficulty: WORD_FROM_THE_WALL_DIFFICULTY,
      failBehavior: 'fail_action',
      onSuccess: [],
      onFailure: [],
      purposeLine: 'Tell them where to dig',
      narrativeTemplate:
        'A runner from the wall {name} used to watch has found her. He is still out of breath. ' +
        'Three nights ago something came up from below the third post and killed two of the watch before it went back down. ' +
        'The sergeant who told {name} she was hearing rats wants to know exactly where she heard it. ' +
        'The runner holds out a wax tablet with the wall scratched on it and waits for her to mark the place.',
      successAfterimage:
        '{name} marked the tablet a spear-length left of the third post, at the old drain, and the runner left with it before dark.',
      failureAfterimage:
        '{name} marked the tablet at the foot of the third post. She was not sure, and the runner saw that she was not sure.',
      deal: {
        count: 3,
        tags: ['insight', 'peril'],
      },
      nudges: [
        {
          id: 'sentinel.the_third_night',
          name: 'Recall The Third Night',
          sphere: 'time',
          essenceCost: 2,
          forecastDelta: 0.12,
          imageTag: 'generic.memory',
          effectLine: 'Give her back the third night as it was: the cold, the post at her shoulder, and where the sound was.',
          bandProse: {
            success: 'She was on the wall again for a breath, and the sound was to her left, low, at the drain.',
            failure: 'She was on the wall again for a breath, but the sound came from everywhere at once.',
          },
        },
        {
          id: 'sentinel.steady_the_stylus',
          name: 'Steady The Stylus',
          sphere: 'mind',
          essenceCost: 1,
          forecastDelta: 0.08,
          imageTag: 'generic.focus',
          effectLine: 'Quiet the voice of the sergeant in her head, the one that said rats, so that she marks what she heard and not what she was told.',
          bandProse: {
            success: 'She stopped hearing the sergeant and marked the tablet without looking up.',
            failure: 'She heard the sergeant say rats, and her hand moved toward the foot of the post.',
          },
        },
      ],
      successMetadata: {
        effects: [
          {
            kind: 'encounter_seed',
            templateId: SENTINEL_THE_DRAIN_SEALED_ID,
            targetAgentId: '$actor',
            delayTicks: SENTINEL_SEQUEL_DELAY_TICKS,
            seedLabel: 'The watch is digging at the old drain where the wall-watcher marked the tablet.',
          },
        ],
      },
      failureMetadata: {
        effects: [
          {
            kind: 'encounter_seed',
            templateId: SENTINEL_THE_WRONG_STONES_ID,
            targetAgentId: '$actor',
            delayTicks: SENTINEL_SEQUEL_DELAY_TICKS,
            seedLabel: 'The watch is digging at the foot of the third post, where the wall-watcher marked the tablet.',
          },
        ],
      },
    },
  ],
  narrativeTemplates: {
    initiation: 'A runner from her old wall has found {name}. What she heard below it was real.',
    success: '{name} marked the old drain on the runner\'s tablet, and he carried it back to the wall.',
    failure: '{name} marked the wrong place on the runner\'s tablet, and he carried it back to the wall.',
  },
  aftermathConfig: {
    branchOnStep: 0,
    variants: {},
    fallback: {
      overview: 'A runner from her old wall found {name} and left with a mark on a wax tablet.',
      changes: [],
    },
  },
};

export const SENTINEL_THE_DRAIN_SEALED: UnifiedActionTemplate = {
  id: SENTINEL_THE_DRAIN_SEALED_ID,
  stakes: {
    goal: 'learn what the watch took out of the drain',
    risk: 'never know what she heard those three nights',
    won: 'learned what the watch took out of the drain',
    lost: 'never learned what she heard those three nights',
  },
  // Seed-only: Word from the Wall (found branch) is its only planter.
  drawable: false,
  aboutElsewhere: true,
  name: 'The Drain Sealed',
  description: 'The watch dug where {name} marked the tablet. They have sent her what they found.',
  rarityTier: 2,
  intrinsicTier: 'shaping',
  reach: 'iron',
  crudType: 'read',
  scale: 'local',
  apCost: 1,
  actorAffinities: ['individual'],
  motivations: ['preservation_transformation'],
  steps: [
    {
      reach: 'iron',
      duration: { min: 1, max: 2 },
      difficulty: DRAIN_SEALED_DIFFICULTY,
      failBehavior: 'fail_action',
      onSuccess: [],
      onFailure: [],
      purposeLine: 'Read what the watch sent',
      narrativeTemplate:
        'The same runner has found {name} again, slower this time, with a sack over his shoulder. ' +
        'The watch dug at the old drain and found it open all the way under the wall. They have filled it with rubble and lime. ' +
        'In the sack is the sergeant\'s own lantern, which he says is hers now, and a claw as long as a hand that was wedged in the drain mouth. ' +
        'The runner asks whether she knows what it came from. The watch does not.',
      successAfterimage:
        '{name} turned the claw over and named the thing it came from, and the runner wrote the name down to carry back to the wall.',
      failureAfterimage:
        '{name} turned the claw over and could not name the thing it came from. She kept the lantern and the claw both.',
      deal: {
        count: 3,
        tags: ['insight', 'peril'],
      },
      nudges: [
        {
          id: 'sentinel.lamp_on_the_claw',
          name: 'Light The Claw',
          sphere: 'light',
          essenceCost: 1,
          forecastDelta: 0.1,
          imageTag: 'generic.light',
          effectLine: 'Light the lantern in her hand, so she sees the wear on the claw and what kind of ground it dug.',
          bandProse: {
            success: 'The lantern caught, and she saw the claw was worn flat on one side from stone.',
            failure: 'The lantern caught and went out again before she had turned the claw over.',
          },
        },
      ],
      successMetadata: {
        effects: [
          {
            kind: 'intelligence',
            category: 'cultural_knowledge',
            label: 'What came up under the wall',
            detail: 'The thing below the third post came through the old drain. The watch has sealed it with rubble and lime.',
            reliability: 0.85,
            targetAgentId: '$actor',
          },
        ],
      },
      failureMetadata: { effects: [] },
    },
  ],
  narrativeTemplates: {
    initiation: 'The runner from the wall is back, with a sack and the sergeant\'s lantern.',
    success: 'The drain under the wall is sealed, and {name} told the watch what had been using it.',
    failure: 'The drain under the wall is sealed, and nobody knows what had been using it.',
  },
  aftermathConfig: {
    branchOnStep: 0,
    variants: {},
    fallback: {
      overview: 'The watch sealed the drain {name} pointed them to and sent her the sergeant\'s lantern.',
      changes: [],
    },
  },
};

export const SENTINEL_THE_WRONG_STONES: UnifiedActionTemplate = {
  id: SENTINEL_THE_WRONG_STONES_ID,
  stakes: {
    goal: 'give the watch the right place this time',
    risk: 'be remembered at the wall as the one who sent them wrong',
    won: 'gave the watch the right place the second time',
    lost: 'was remembered at the wall as the one who sent them wrong',
  },
  // Seed-only: Word from the Wall (missed branch) is its only planter.
  drawable: false,
  aboutElsewhere: true,
  name: 'The Wrong Stones',
  description: 'The watch dug where {name} marked the tablet and found nothing. The wall was breached again.',
  rarityTier: 2,
  intrinsicTier: 'shaping',
  reach: 'iron',
  crudType: 'read',
  scale: 'local',
  apCost: 1,
  actorAffinities: ['individual'],
  motivations: ['preservation_transformation'],
  steps: [
    {
      reach: 'iron',
      duration: { min: 1, max: 2 },
      difficulty: WRONG_STONES_DIFFICULTY,
      failBehavior: 'fail_action',
      onSuccess: [],
      onFailure: [],
      purposeLine: 'Mark the tablet again',
      narrativeTemplate:
        'A different runner has found {name}. The first one is dead. ' +
        'The watch pulled up the paving at the foot of the third post and found solid rock, and four nights later the thing came up again somewhere behind them. ' +
        'This runner does not hold the tablet out. She puts it on the ground between them, with the old mark still on it, and says the sergeant wants a better answer.',
      successAfterimage:
        '{name} knelt, rubbed out the old mark and made a new one at the drain, a spear-length to the left. The runner picked the tablet up without thanking her.',
      failureAfterimage:
        '{name} looked at the tablet for a long time and made the same mark again. The runner left it lying there and walked back the way she came.',
      deal: {
        count: 3,
        tags: ['insight', 'peril'],
      },
      nudges: [
        {
          id: 'sentinel.what_she_knows',
          name: 'Show What She Heard',
          sphere: 'mind',
          essenceCost: 2,
          forecastDelta: 0.12,
          imageTag: 'generic.focus',
          effectLine: 'Put the difference in front of her: what she was told she heard, and what she heard.',
          bandProse: {
            success: 'She saw the two marks side by side in her mind, and only one of them was hers.',
            failure: 'She saw the two marks side by side in her mind and could not tell which was hers.',
          },
        },
      ],
      successMetadata: {
        effects: [
          {
            kind: 'intelligence',
            category: 'cultural_knowledge',
            label: 'What came up under the wall',
            detail: 'The thing below the third post comes through the old drain, a spear-length left of where the watch first dug.',
            reliability: 0.7,
            targetAgentId: '$actor',
          },
        ],
      },
      failureMetadata: { effects: [] },
    },
  ],
  narrativeTemplates: {
    initiation: 'A new runner from the wall has found {name}. The watch dug in the wrong place.',
    success: '{name} gave the watch the drain, the second time they asked.',
    failure: '{name} gave the watch the same wrong stones, and the runner left the tablet on the ground.',
  },
  aftermathConfig: {
    branchOnStep: 0,
    variants: {},
    fallback: {
      overview: 'The watch dug in the wrong place on {name}\'s word, and sent a second runner.',
      changes: [],
    },
  },
};

export const FIRST_THREAD_SENTINEL: readonly UnifiedActionTemplate[] = [
  SENTINEL_WORD_FROM_THE_WALL,
  SENTINEL_THE_DRAIN_SEALED,
  SENTINEL_THE_WRONG_STONES,
];
