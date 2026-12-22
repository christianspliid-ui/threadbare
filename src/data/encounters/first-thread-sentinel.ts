/**
 * The Sentinel's own thread: what she heard below the wall.
 *
 * The opening shows the wall-watcher (`vignette.iron.sentinel`) on the third night
 * watch, listening to movement below the wall that nobody believed. A played age
 * (2026-12-04) never came back to it. These five scenes do:
 *
 * - `first.sentinel.word_from_the_wall` — a runner from her old watch finds her. What
 *   she heard was real. She has to tell them, from memory, where to dig.
 * - `first.sentinel.the_drain_sealed` — the **found** branch, most of a year later:
 *   the watch sealed the drain and sends her what they took out of it.
 * - `first.sentinel.the_wrong_stones` — the **missed** branch: they dug where she
 *   said and found nothing, and the wall was breached a second time.
 * - `first.sentinel.the_third_watch` — between the runner and the answer: she still
 *   wakes at the third watch, wherever she sleeps. Fills the first summer, which a
 *   played age (2026-12-04) left empty.
 * - `first.sentinel.the_empty_post` — the close, in year three on either branch: the
 *   sergeant comes himself and offers her the third post back.
 *
 * **Seed-only** (`drawable: false`): `firstThread.ts` plants the first one once, after
 * the bond, for a First with this vignette, and the first scene plants one of the two
 * sequels. All five fire wherever she stands, so the prose never names the place she
 * is in and no effect targets `$here`. The cast is the two people who come to her: the
 * runner, Pell Ostry, and at the close the sergeant, Dorn Hask. Each is minted when he
 * first arrives and carried on by `inheritContext`, so nothing binds a bystander at her
 * feet into her past. Every loss has its own ending.
 */

import type { UnifiedActionTemplate } from '../../types/unifiedAction';
import { hookChange, personChange, threadBond, threadMark, threadPerson, THREAD_ANSWER_DELAY_TICKS, THREAD_CLOSE_DELAY_TICKS } from './first-thread-shared';

export const SENTINEL_WORD_FROM_THE_WALL_ID = 'first.sentinel.word_from_the_wall';
export const SENTINEL_THE_DRAIN_SEALED_ID = 'first.sentinel.the_drain_sealed';
export const SENTINEL_THE_WRONG_STONES_ID = 'first.sentinel.the_wrong_stones';
export const SENTINEL_THE_THIRD_WATCH_ID = 'first.sentinel.the_third_watch';
export const SENTINEL_THE_EMPTY_POST_ID = 'first.sentinel.the_empty_post';

/** Placing a sound heard at night, from memory, for people who did not believe her. */
const WORD_FROM_THE_WALL_DIFFICULTY = 0.5;
/** Reading what the watch sends her: the proof is already in her hands. */
const DRAIN_SEALED_DIFFICULTY = 0.35;
/** Answering the watch after her directions failed them. */
const WRONG_STONES_DIFFICULTY = 0.55;
/**
 * From the runner to the watch's answer: the pace every First's thread keeps
 * (`THREAD_ANSWER_DELAY_TICKS`), so it lands in summer of the one-year age. It was
 * 320, written for an age of two and a half years; the answer then came after the
 * age had closed.
 */
const SENTINEL_SEQUEL_DELAY_TICKS = THREAD_ANSWER_DELAY_TICKS;
/** Telling a real sound from a remembered one, half asleep. */
const THIRD_WATCH_DIFFICULTY = 0.45;
/** Saying no to the man who did not believe her, now that he does. */
const EMPTY_POST_DIFFICULTY = 0.5;
/**
 * From the runner to the night she cannot sleep. The runner comes about tick 45 and a
 * season is 90, so 100 puts it in the first summer, which a played age left empty.
 */
const SENTINEL_THIRD_WATCH_DELAY_TICKS = 100;
/**
 * From the watch's answer to the sergeant's visit (`THREAD_CLOSE_DELAY_TICKS`): early
 * autumn of the one-year age. It was 350.
 */
const SENTINEL_CLOSE_DELAY_TICKS = THREAD_CLOSE_DELAY_TICKS;

const runner = threadPerson('runner', 'Pell Ostry', 'guard', 'runner_from_the_wall');
const sergeant = threadPerson('sergeant', 'Dorn Hask', 'guard_captain', 'sergeant_of_the_wall');

/** The sergeant's visit follows the watch's answer however that answer went. */
const SEED_THE_EMPTY_POST = {
  kind: 'encounter_seed',
  templateId: SENTINEL_THE_EMPTY_POST_ID,
  targetAgentId: '$actor',
  delayTicks: SENTINEL_CLOSE_DELAY_TICKS,
  inheritContext: true,
  seedLabel: 'The third post on the wall-watcher\'s old wall stands empty, and the sergeant has not filled it.',
} as const;

/** The sleepless night follows the runner whichever place she marked. */
const SEED_THE_THIRD_WATCH = {
  kind: 'encounter_seed',
  templateId: SENTINEL_THE_THIRD_WATCH_ID,
  targetAgentId: '$actor',
  delayTicks: SENTINEL_THIRD_WATCH_DELAY_TICKS,
  inheritContext: true,
  seedLabel: 'The wall-watcher has not slept through a third watch since the runner came.',
} as const;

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
  supportBundle: [runner],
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
        '{cast:runner} has run four days from the wall {name} used to watch, and he is still out of breath. ' +
        'Three nights ago something came up from below the third post and killed two of the watch before it went back down. ' +
        'The sergeant who told {name} she was hearing rats kept no note of what she told him. He wants the place again, exactly. ' +
        '{cast:runner} holds out a wax tablet with the wall scratched on it and waits for her to mark the place.',
      successAfterimage:
        '{name} marked the tablet a spear-length left of the third post, at the old drain, and {cast:runner} left with it before dark.',
      failureAfterimage:
        '{name} marked the tablet at the foot of the third post. She was not sure, and {cast:runner} saw that she was not sure.',
      deal: {
        count: 3,
        tags: ['insight', 'peril'],
      },
      nudges: [
        {
          id: 'sentinel.the_third_night',
          name: 'The Third Night',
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
          name: 'Steady Stylus',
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
            inheritContext: true,
            seedLabel: 'The watch is digging at the old drain where the wall-watcher marked the tablet.',
          },
          SEED_THE_THIRD_WATCH,
        ],
      },
      failureMetadata: {
        effects: [
          {
            kind: 'encounter_seed',
            templateId: SENTINEL_THE_WRONG_STONES_ID,
            targetAgentId: '$actor',
            delayTicks: SENTINEL_SEQUEL_DELAY_TICKS,
            inheritContext: true,
            seedLabel: 'The watch is digging at the foot of the third post, where the wall-watcher marked the tablet.',
          },
          SEED_THE_THIRD_WATCH,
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
      overview:
        '{cast:runner} wrapped the tablet in his shirt and said the sergeant would dig where it said. He did not rest. ' +
        'At the edge of sight he turned and held the tablet up, to show he still had it. It is four days back to the wall.',
      changes: [
        personChange(
          'sentinel_word_won_runner', 'runner', 'carrying her mark',
          '{cast:runner} is carrying her mark back to the wall: the old drain, a spear-length left of the third post.',
          'gain',
        ),
      ],
      byOutcome: {
        failure: {
          overview:
            '{cast:runner} looked at the mark and then at her. He did not ask whether she was sure, because he could see. ' +
            'He wrapped the tablet and said the sergeant would dig where it said. It is four days back to the wall. ' +
            'The drain is a spear-length to the left of her mark. She will know that by the time he is out of sight.',
          changes: [
            personChange(
              'sentinel_word_lost_runner', 'runner', 'the wrong mark',
              '{cast:runner} is carrying the wrong mark back to the wall. He saw that she was not sure, and took it anyway.',
              'loss',
            ),
            hookChange(
              'sentinel_word_lost_dig', 'The Wrong Stones', 'the foot of the third post',
              'The watch will dig at the foot of the third post, on her word. Whatever is below the wall will still have its way up.',
              'loss',
            ),
          ],
        },
      },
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
  supportBundle: [runner],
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
        '{cast:runner} has found {name} again, slower this time, with a sack over his shoulder. ' +
        'The watch dug at the old drain and found it open all the way under the wall. They have filled it with rubble and lime. ' +
        'In the sack is the sergeant\'s own lantern, which he says is hers now, and a claw as long as a hand that was wedged in the drain mouth. ' +
        '{cast:runner} asks whether she knows what it came from. The watch does not.',
      successAfterimage:
        '{name} turned the claw over and named the thing it came from, and {cast:runner} wrote the name down to carry back to the wall.',
      failureAfterimage:
        '{name} turned the claw over and could not name the thing it came from. She kept the lantern and the claw both.',
      deal: {
        count: 3,
        tags: ['insight', 'peril'],
      },
      nudges: [
        {
          id: 'sentinel.lamp_on_the_claw',
          name: 'Lantern on the Claw',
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
          SEED_THE_EMPTY_POST,
        ],
      },
      failureMetadata: { effects: [SEED_THE_EMPTY_POST] },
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
      overview:
        '{cast:runner} said the name twice to be sure of it, and wrote it on the tablet under her old mark. ' +
        'He said the watch would sleep better for having a name, though it was not a comfortable one. ' +
        'The lantern is the sergeant\'s own. He has never before given anyone anything.',
      changes: [
        personChange(
          'sentinel_drain_won_runner', 'runner', 'a name',
          '{cast:runner} is taking a name back to the wall for the thing in the drain. She gave it to him.',
          'gain',
        ),
      ],
      byOutcome: {
        failure: {
          overview:
            '{cast:runner} waited, and then said it did not matter, since the drain was shut. He left her the claw. Nobody at the wall wanted it. ' +
            'She has the sergeant\'s lantern, a claw as long as a hand, and no name for what she listened to for three nights. ' +
            'The drain is sealed. The thing that used it has found another way or it has not, and nobody can tell her which.',
          changes: [
            hookChange(
              'sentinel_drain_lost_claw', 'A Claw With No Name', 'no name for it',
              '{name} carries a claw from the drain under her old wall, and has no name for it. Something lost its way in. It may know another.',
              'loss',
            ),
            personChange(
              'sentinel_drain_lost_runner', 'runner', 'nothing to tell the wall',
              '{cast:runner} has gone back with nothing to tell the wall except that the drain is shut.',
              'loss',
            ),
          ],
        },
      },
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
  supportBundle: [runner],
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
        'A different runner has found {name}. {cast:runner} would not come. He carried her first mark to the wall, and the wall has not forgiven either of them. ' +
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
          name: 'What She Heard',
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
          SEED_THE_EMPTY_POST,
        ],
      },
      failureMetadata: { effects: [SEED_THE_EMPTY_POST] },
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
      overview:
        'The new runner checked the mark against the old one before she put the tablet away, and measured the gap between them with her thumb. A spear-length. ' +
        'She said two of the watch died for that gap. Then she said the sergeant would dig at the drain, and went.',
      changes: [
        hookChange(
          'sentinel_stones_won_drain', 'The Right Mark, The Second Time', 'dig at the drain',
          'The watch will dig at the drain now. It cost a second breach to get the right mark out of her.',
          'mixed',
        ),
      ],
      byOutcome: {
        failure: {
          overview:
            'The new runner walked back with nothing. On the wall they will say the wall-watcher heard rats after all, twice. ' +
            'The tablet is still lying where the runner put it. ' +
            '{name} picked it up that evening and looked at it for a long time. The drain is a spear-length to the left. She knows that now, with nobody there to tell.',
          changes: [
            hookChange(
              'sentinel_stones_lost_drain', 'The Drain Still Open', 'still open',
              'The old drain under the wall is still open. The only person who knows where it is has twice marked the wrong place.',
              'loss',
            ),
            personChange(
              'sentinel_stones_lost_runner', 'runner', 'blamed on the wall',
              '{cast:runner} is blamed on the wall for carrying her first mark. Now there is a second one.',
              'loss',
            ),
          ],
        },
      },
    },
  },
};

export const SENTINEL_THE_THIRD_WATCH: UnifiedActionTemplate = {
  id: SENTINEL_THE_THIRD_WATCH_ID,
  stakes: {
    goal: 'trust what she hears at night',
    risk: 'stop trusting what she hears at night',
    won: 'trusted what she heard at night',
    lost: 'stopped trusting what she hears at night',
  },
  // Seed-only: Word from the Wall plants it on both branches.
  drawable: false,
  aboutElsewhere: true,
  name: 'The Third Watch',
  description: '{name} still wakes at the third watch, wherever she sleeps. Tonight she hears something.',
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
      difficulty: THIRD_WATCH_DIFFICULTY,
      failBehavior: 'fail_action',
      onSuccess: [],
      onFailure: [],
      purposeLine: 'Listen, or lie back down',
      narrativeTemplate:
        '{name} wakes at the third watch, as she has every night since the runner came. Nobody has called her. There is no wall here and no post. ' +
        'She gets up anyway and stands in the dark with her back against the nearest thing that will hold it. ' +
        'Then she hears it: low, to her left, something moving where nothing should be. ' +
        'On the wall she heard this for three nights and let a sergeant tell her it was rats. She has to decide now what it is.',
      successAfterimage:
        '{name} listened until she was sure, and it was only water finding its way down. She knew the difference now. She slept until morning for the first time since the runner.',
      failureAfterimage:
        '{name} could not tell what it was. She stood with her back to the dark until it was light, and in the morning there was nothing there to find.',
      deal: {
        count: 3,
        tags: ['insight', 'peril'],
      },
      nudges: [
        {
          id: 'sentinel.still_the_night',
          name: 'Still Night',
          sphere: 'order',
          essenceCost: 1,
          forecastDelta: 0.1,
          imageTag: 'generic.focus',
          effectLine: 'Hold every other sound still for a breath, so the one she is listening for stands alone.',
          bandProse: {
            success: 'The night went quiet around the one sound, and she heard that it ran downhill and did not stop to listen back.',
            failure: 'The night went quiet, and in the quiet she heard her own blood and nothing else.',
          },
        },
        {
          id: 'sentinel.the_sergeants_voice',
          name: 'The Sergeant Silenced',
          sphere: 'mind',
          essenceCost: 2,
          forecastDelta: 0.12,
          imageTag: 'generic.memory',
          effectLine: 'Take the word rats out of her head for tonight, so she judges the sound herself.',
          bandProse: {
            success: 'Nobody told her what it was. She listened, and she decided.',
            failure: 'The word was gone, and without it she had nothing to measure the sound against.',
          },
        },
      ],
      successMetadata: {
        effects: [
          {
            kind: 'intelligence',
            category: 'cultural_knowledge',
            label: 'A sound, and the memory of one',
            detail: 'She can tell what she hears at the third watch from what she remembers hearing.',
            reliability: 0.9,
            targetAgentId: '$actor',
          },
        ],
      },
      failureMetadata: { effects: [threadMark('soul_diminishment', 'Cannot tell what she hears at the third watch from what she remembers')] },
    },
  ],
  narrativeTemplates: {
    initiation: '{name} is awake at the third watch again, and this time she hears something.',
    success: '{name} heard a sound in the night, knew it for what it was, and slept.',
    failure: '{name} heard a sound in the night, could not name it, and stood watch until dawn over nothing.',
  },
  aftermathConfig: {
    branchOnStep: 0,
    variants: {},
    fallback: {
      overview:
        'It was water, running downhill under a stone. {name} found the place in the morning to be sure, and it was where she had put it in the dark. ' +
        'She has not woken at the third watch since. She thinks she would, if there were something to hear.',
      changes: [
        hookChange(
          'sentinel_watch_won_ear', 'An Ear She Trusts', 'knows the difference',
          '{name} knows the difference now between a sound and a remembered one. Nobody had to believe her but herself.',
          'gain',
        ),
      ],
      byOutcome: {
        failure: {
          overview:
            'In the morning she walked the ground where the sound had been and found nothing. No water, no tracks. ' +
            'On the wall she was right and nobody believed her. Out here she is the only watch there is, and she is no longer sure that she believes herself. ' +
            'She has started sleeping with her back to something solid.',
          changes: [
            hookChange(
              'sentinel_watch_lost_ear', 'A Sound She Could Not Name', 'still wakes',
              '{name} still wakes at the third watch. She can no longer tell what she hears from what she remembers hearing.',
              'loss',
            ),
          ],
        },
      },
    },
  },
};

export const SENTINEL_THE_EMPTY_POST: UnifiedActionTemplate = {
  id: SENTINEL_THE_EMPTY_POST_ID,
  stakes: {
    goal: 'tell the sergeant what watch she keeps now',
    risk: 'let the sergeant leave believing she will come back',
    won: 'told the sergeant what watch she keeps now',
    lost: 'let the sergeant leave believing she would come back',
  },
  // Seed-only: The Drain Sealed and The Wrong Stones plant it, however they went.
  drawable: false,
  aboutElsewhere: true,
  name: 'The Empty Post',
  supportBundle: [sergeant],
  description: 'The sergeant who told {name} she was hearing rats has come himself. The third post is hers if she wants it.',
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
      difficulty: EMPTY_POST_DIFFICULTY,
      failBehavior: 'fail_action',
      onSuccess: [],
      onFailure: [],
      purposeLine: 'Answer the sergeant',
      narrativeTemplate:
        'No runner this time. The sergeant from the wall has walked out himself, and the walk has cost him. His name is {cast:sergeant}. On the wall nobody used it. ' +
        'He does not say whether he came to thank {name} or to blame her. He says the third post has stood empty since she left it. ' +
        'Nobody he puts there hears anything, and he no longer believes that means there is nothing to hear. ' +
        'The post is hers if she wants it. He stands and waits, the way he never waited for her to finish a sentence on the wall.',
      successAfterimage:
        '{name} told him she keeps a different watch now, and for whom. {cast:sergeant} looked at her for a while, nodded once as he would to an equal, and started the long walk back.',
      failureAfterimage:
        '{name} said she would think on it. {cast:sergeant} took that for a yes, and said the post would be kept for her. She watched him go and did not call him back.',
      deal: {
        count: 3,
        tags: ['insight', 'peril'],
      },
      nudges: [
        {
          id: 'sentinel.show_the_thread',
          name: 'The Thread Felt',
          sphere: 'spirit',
          essenceCost: 2,
          forecastDelta: 0.12,
          imageTag: 'generic.light',
          effectLine: 'Let her feel the thread between you for a breath, so she knows what she would be leaving.',
          bandProse: {
            success: 'She felt the thread pull taut, and she knew which watch was hers.',
            failure: 'She felt the thread, and she felt the wall, and they pulled the same.',
          },
        },
        {
          id: 'sentinel.give_her_the_words',
          name: 'The Unfinished Sentence',
          sphere: 'mind',
          essenceCost: 1,
          forecastDelta: 0.08,
          imageTag: 'generic.focus',
          effectLine: 'Put the plain sentence in her mouth, the one she never got to finish on the wall.',
          bandProse: {
            success: 'She said it once, plainly, and he let her finish.',
            failure: 'She had the words, and she held them too long, and he spoke first.',
          },
        },
      ],
      successMetadata: {
        effects: [
          {
            kind: 'intelligence',
            category: 'cultural_knowledge',
            label: 'The third post stands empty',
            detail: 'The sergeant of the old wall keeps no watcher at the third post. He knows whose watch she keeps now.',
            reliability: 0.9,
            targetAgentId: '$actor',
          },
        ],
      },
      failureMetadata: { effects: [threadBond('sergeant', false), threadMark('debt', 'Let the sergeant keep the third post empty for her')] },
    },
  ],
  narrativeTemplates: {
    initiation: 'The sergeant from her old wall has come to find {name} himself.',
    success: '{name} told the sergeant she keeps a different watch now, and he went back to the wall without her.',
    failure: '{name} gave the sergeant no answer, and he went back to the wall to keep her post for her.',
  },
  aftermathConfig: {
    branchOnStep: 0,
    variants: {},
    fallback: {
      overview:
        '{cast:sergeant} did not argue. He said he had come a long way to be told no by someone who was right, and that it was the second time. ' +
        'Before he left he asked what she listens for now. She told him. He said the wall could use someone who listened for that, and that he supposed everywhere could.',
      changes: [
        personChange(
          'sentinel_post_won_sergeant', 'sergeant', 'an equal',
          '{cast:sergeant} went back to the wall without her. He nodded to her as he would to an equal.',
          'gain',
        ),
      ],
      byOutcome: {
        failure: {
          overview:
            '{cast:sergeant} will tell the wall she is coming. They will keep the third post empty for her, and the wall will be a watcher short for as long as he believes it. ' +
            'She did not say yes. She watched him out of sight. ' +
            'She has had a year to learn to say plainly what she hears, and she let him leave with the wrong thing.',
          changes: [
            personChange(
              'sentinel_post_lost_sergeant', 'sergeant', 'keeping the third post',
              '{cast:sergeant} is keeping the third post empty for her. She is not coming, and has not told him.',
              'loss',
            ),
            hookChange(
              'sentinel_post_lost_wall', 'A Watcher Short', 'a watcher short',
              'Her old wall stands a watcher short, waiting for her. What comes up from below it has never waited for anyone.',
              'loss',
            ),
          ],
        },
      },
    },
  },
};

export const FIRST_THREAD_SENTINEL: readonly UnifiedActionTemplate[] = [
  SENTINEL_WORD_FROM_THE_WALL,
  SENTINEL_THE_DRAIN_SEALED,
  SENTINEL_THE_WRONG_STONES,
  SENTINEL_THE_THIRD_WATCH,
  SENTINEL_THE_EMPTY_POST,
];
