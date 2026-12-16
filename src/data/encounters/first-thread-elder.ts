/**
 * The Elder's own thread: what a rule is for.
 *
 * Her opening scene (`CO-ELDER`) has twelve families from the burned valley at the well
 * the Harrows dug. She names the old rule, who dug it drinks (pole a), or she says a
 * thing she has never said, that the well belongs to whoever needs it (pole b).
 *
 * - The old rule: `no_more_than_that` (old Harrow's widow, Marit, wants the rule to
 *   give her family more), then `the_second_well` (the newcomers have dug a well of
 *   their own, and by the old rule it is theirs).
 * - A new rule: `uninvited` (the Harrows have stopped bringing things to her bench and
 *   are settling one at the water themselves), then `set_it_down` (both sides are at
 *   her bench, and the new rule has never been said in a form anyone can keep).
 *
 * The half-measure (she sent them away to think, and a boy was hurt in the dark) goes
 * the second way: nothing was settled, and it is being settled without her.
 * Shape: `first-thread-shared.ts`.
 */

import type { UnifiedActionTemplate } from '../../types/unifiedAction';
import {
  THREAD_CLOSE_DELAY_TICKS,
  hookChange,
  personChange,
  threadBond,
  threadEvent,
  threadMark,
  threadPerson,
  threadScene,
  threadSeed,
} from './first-thread-shared';

export const ELDER_NO_MORE_THAN_THAT_ID = 'first.elder.no_more_than_that';
export const ELDER_THE_SECOND_WELL_ID = 'first.elder.the_second_well';
export const ELDER_UNINVITED_ID = 'first.elder.uninvited';
export const ELDER_SET_IT_DOWN_ID = 'first.elder.set_it_down';

/** Telling a widow that her dead bought her only so much. */
const NO_MORE_THAN_THAT_DIFFICULTY = 0.55;
/** Holding the old rule against the family it was made for. */
const THE_SECOND_WELL_DIFFICULTY = 0.6;
/** Judging where nobody asked her to. */
const UNINVITED_DIFFICULTY = 0.6;
/** Making a rule, having only ever remembered them. */
const SET_IT_DOWN_DIFFICULTY = 0.55;

const marit = threadPerson('marit', 'Marit Harrow', 'elder', 'widow_of_old_harrow');
const wat = threadPerson('wat', 'Wat Burnley', 'laborer', 'speaker_for_the_burned_valley');

export const ELDER_NO_MORE_THAN_THAT: UnifiedActionTemplate = threadScene({
  id: ELDER_NO_MORE_THAN_THAT_ID,
  name: 'No More Than That',
  reach: 'stone',
  difficulty: NO_MORE_THAN_THAT_DIFFICULTY,
  stakes: {
    goal: 'tell the widow the rule gives her no more',
    risk: 'give the Harrows the trough, for peace',
    won: 'told the widow the rule gave her no more',
    lost: 'gave the Harrows the trough, for peace',
  },
  description: '{name} named the old rule at her bench, and the Harrows were pleased. Now old Harrow\'s widow wants the rule to give them a little more.',
  purposeLine: 'Hold the rule where it is',
  cast: [marit],
  scene:
    '{cast:marit} is old Harrow\'s widow. Her husband died digging that well, and she has come to the bench alone, leaning on a stick, to thank {name} for naming the old rule. Then she asks for something. ' +
    'Who dug it, drinks: very well. She would like it said, also, that who dug it drinks first. The burned-valley people should draw after dusk, when the Harrows are done. And their beasts should not use the trough at all. ' +
    'She says it is only the same rule, a little further on. ' +
    '{name} knows every rule the village has, and who made each one, and what was asked. She has never been asked to say what a rule does not mean.',
  won: '{name} told her what the Harrows asked of the incomers three generations ago, word for word, and that it was a day\'s work and nothing else. She said that the rule was her husband\'s and it would stay the size he left it. {cast:marit} did not answer for a while.',
  lost: '{name} said that it seemed a small thing, for peace, and gave her the trough and the dusk. {cast:marit} thanked her very warmly. By morning there was a Harrow boy sitting on the well-head with a stick.',
  dealTags: ['lore', 'presence'],
  cards: [
    {
      id: 'elder.word_for_word',
      name: 'Word For Word',
      sphere: 'time',
      cost: 1,
      picture: 'generic.memory',
      effect: 'Bring back to her, exact, what was said at this bench three generations ago when the last incomers came.',
      won: 'She had the old words exactly, and they did not stretch.',
      lost: 'She had the old words exactly, and let the widow read more into them.',
    },
    {
      id: 'elder.a_steady_bench',
      name: 'A Steady Bench',
      sphere: 'matter',
      cost: 2,
      picture: 'generic.ward',
      effect: 'Make the stone bench under her feel like what it is: the place where things are settled, not bargained.',
      won: 'She felt the bench under her, and remembered that nobody sits on it to be liked.',
      lost: 'She felt the bench under her, hard and cold, and wanted one person in the village to be pleased with her.',
    },
  ],
  told: {
    initiation: 'Old Harrow\'s widow has asked {name} to say that the old rule also lets her family drink first.',
    success: '{name} told old Harrow\'s widow that the old rule gives her family no more than it says.',
    failure: '{name} gave the Harrows first use of the well and the trough, for the sake of peace.',
  },
  onWon: [
    threadBond('marit', false),
    { kind: 'reputation_tally', key: 'stone.positive', delta: 1 },
    threadSeed(ELDER_THE_SECOND_WELL_ID, THREAD_CLOSE_DELAY_TICKS, 'The old rule stands at the size it was made. The burned-valley families have been looking at the ground above the mill.'),
    threadEvent('{name} told {cast:marit} that the old rule is a day\'s work a week and nothing more.'),
  ],
  onLost: [
    threadBond('marit', true),
    threadMark('reputation_note', 'Let the Harrows stretch an old rule further than it was made'),
    threadSeed(ELDER_THE_SECOND_WELL_ID, THREAD_CLOSE_DELAY_TICKS, 'The burned-valley families draw after dusk and water their beasts at the river. They have been looking at the ground above the mill.'),
    threadEvent('The Harrows drink first at the well now, and the trough is theirs. {name} said it was the same rule.'),
  ],
  wonEnding: {
    overview:
      '{cast:marit} said at last that her husband would have asked for the trough. {name} said that he had not, though, and that she had been there. ' +
      'The widow went home. The Harrows are cool with her, for the first time in her life. ' +
      'The burned-valley families have heard what was said at the bench. They had taken her for the Harrows\' creature. They are not sure now what she is.',
    changes: [
      personChange(
        'elder_more_won_marit', 'marit', 'would have asked for the trough',
        '{cast:marit} says her husband would have asked for the trough. She is cool with {name}, and has not asked again.',
        'loss',
      ),
      hookChange(
        'elder_more_won_size', 'The Size He Left It', 'not sure now what she is',
        'The burned-valley families are not sure now what she is. She held the old rule against the family it favours.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'It was a small thing. Then there was the Harrow boy on the well-head with a stick, and after him a second. ' +
      'The burned-valley women draw in the dark. Their beasts go to the river, which is a mile off and not clean. ' +
      '{cast:marit} speaks of {name} very kindly. Everyone knows now that the old rule can be made to mean a little more, if one asks nicely at the bench.',
    changes: [
      personChange(
        'elder_more_lost_marit', 'marit', 'very kindly',
        '{cast:marit} speaks of {name} very kindly. She asked for a little more and got it, and will be back.',
        'mixed',
      ),
      hookChange(
        'elder_more_lost_stick', 'A Boy With A Stick', 'made to mean a little more',
        'The old rule can be made to mean a little more, if one asks nicely. There is a Harrow boy on the well-head.',
        'loss',
      ),
    ],
  },
});

export const ELDER_THE_SECOND_WELL: UnifiedActionTemplate = threadScene({
  id: ELDER_THE_SECOND_WELL_ID,
  name: 'The Second Well',
  reach: 'stone',
  difficulty: THE_SECOND_WELL_DIFFICULTY,
  stakes: {
    goal: 'name the newcomers as diggers of the new well',
    risk: 'say the Harrows\' land makes it Harrow water',
    won: 'named the newcomers as diggers of the new well',
    lost: 'said the Harrows\' land made it Harrow water',
  },
  description: 'The burned-valley families have dug a well of their own, and struck sweet water. The Harrows say the ground was always theirs.',
  purposeLine: 'Who dug it, drinks',
  cast: [wat, marit],
  scene:
    'The burned-valley families have dug a well above the mill, in six weeks, with their own hands. They have struck water, and it is sweeter than the old well\'s. ' +
    '{cast:wat}, who speaks for them, has come to the bench and asked for one thing: that {name} say who dug it. ' +
    '{cast:marit} is there too, with half the Harrows behind her. She says the ground above the mill has been Harrow grazing since her husband\'s father. She says water under Harrow grass is Harrow water. ' +
    'It is the old rule that everyone is waiting for. {name} has said it all her life. She has never before had to say it to a Harrow\'s face about somebody else.',
  won: '{name} named who dug the well above the mill: every family from the burned valley, one by one, as she had watched them do it. Then she named what they owed the Harrows for the ground, and it was the same day\'s work a week.',
  lost: '{name} said that grazing rights were older than any well, and that water followed the land. The Harrows nodded. {cast:wat} asked, quite quietly, whether that had been the rule last month.',
  dealTags: ['lore', 'presence'],
  cards: [
    {
      id: 'elder.blistered_hands',
      name: 'Blistered Hands',
      sphere: 'life',
      cost: 1,
      picture: 'generic.vigor',
      effect: 'Turn her eye to the newcomers\' hands as they stand there: six weeks of rope and shovel on every one.',
      won: 'She saw their hands, and the old rule was written on them plainly.',
      lost: 'She saw their hands, and then she saw how many Harrows had come.',
    },
    {
      id: 'elder.the_same_mouth',
      name: 'The Same Mouth',
      sphere: 'spirit',
      cost: 2,
      picture: 'generic.oath',
      effect: 'Let her hear her own voice from the last time, saying the rule, in exactly the words she must now say again.',
      won: 'She heard herself say it the last time, and could not say anything else with the same mouth.',
      lost: 'She heard herself say it the last time, and found a way to say that this was different.',
    },
  ],
  told: {
    initiation: 'The burned-valley families have dug their own well, and the Harrows claim it lies on their ground.',
    success: '{name} named the burned-valley families as the diggers of the new well, by the old rule.',
    failure: '{name} gave the newcomers\' well to the Harrows, saying water follows the land.',
  },
  onWon: [
    threadBond('wat', true),
    threadBond('marit', false),
    { kind: 'reputation_tally', key: 'stone.positive', delta: 1 },
    threadEvent('{name} named the burned-valley families as diggers of the well above the mill. The old rule was used against the Harrows for the first time.'),
  ],
  onLost: [
    threadBond('wat', false),
    threadMark('betrayal', 'Bent the old rule to keep a well for the Harrows that others dug'),
    threadEvent('{name} ruled that the well above the mill is Harrow water. The families who dug it must ask leave to draw from it.'),
  ],
  wonEnding: {
    overview:
      'The Harrows were furious, and had nothing to say. It was their own rule, in the mouth that has always said it for them. ' +
      'The burned-valley families pay a day\'s work a week for the ground, and drink their own water. They have asked {name} to say their names in the telling, when the well is spoken of, and she has agreed. ' +
      'The rule turned out to be bigger than the family it was made for. She had always said so. It is another thing to have done it.',
    changes: [
      personChange(
        'elder_second_won_wat', 'wat', 'say their names in the telling',
        '{cast:wat} has asked her to say their names in the telling. His people are in the village\'s memory now, by her mouth.',
        'gain',
      ),
      personChange(
        'elder_second_won_marit', 'marit', 'had nothing to say',
        '{cast:marit} was furious, and had nothing to say. It was her own husband\'s rule.',
        'loss',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The Harrows have two wells. The families who dug the second must ask at the Harrow door before they lower a bucket into it. ' +
      '{cast:wat} said that he understood the rule now. He said it was: who the Harrows are, drink. ' +
      'Nobody from the burned valley has brought anything to her bench since. A bench that is only for one family is a piece of that family\'s furniture.',
    changes: [
      personChange(
        'elder_second_lost_wat', 'wat', 'understood the rule now',
        '{cast:wat} says he understood the rule now: who the Harrows are, drink. His people do not come to her bench.',
        'loss',
      ),
      hookChange(
        'elder_second_lost_bench', 'A Piece Of Furniture', 'only for one family',
        'A bench that is only for one family settles nothing for the rest. Twelve families have stopped bringing their quarrels to her.',
        'loss',
      ),
    ],
  },
});

export const ELDER_UNINVITED: UnifiedActionTemplate = threadScene({
  id: ELDER_UNINVITED_ID,
  name: 'Uninvited',
  reach: 'stone',
  difficulty: UNINVITED_DIFFICULTY,
  stakes: {
    goal: 'walk down to the water and judge it there',
    risk: 'wait at her bench to be asked',
    won: 'walked down to the water and judged it there',
    lost: 'waited at her bench to be asked',
  },
  description: 'The Harrows have caught a burned-valley boy at their water and are settling it themselves. Nobody has come to {name}\'s bench.',
  purposeLine: 'Go where it is',
  cast: [marit, wat],
  scene:
    'The Harrows do not bring things to {name}\'s bench any more. They are settling one now, down at the water, without her. ' +
    'They have caught a burned-valley boy with a bucket where they say he had no business. They have the bucket. They have the boy by the arm. {cast:marit}, old Harrow\'s widow, is there, and so is {cast:wat}, who speaks for the newcomers, and each has a crowd. ' +
    '{name} can hear it from her bench. In forty years nobody has ever settled a thing in this village anywhere else. ' +
    'An elder waits to be asked. That is the custom, and she kept every custom there is, until the day she did not.',
  won: '{name} got up from the bench, which she has never done in the middle of a quarrel, and walked down to the water. She stood between the two crowds and said that she would hear it here. After a moment somebody fetched her a bucket to sit on.',
  lost: '{name} stayed on her bench, with her hands on her knees, where an elder belongs. Nobody came. Toward evening the shouting stopped by itself, and she did not know how.',
  dealTags: ['presence', 'peril'],
  cards: [
    {
      id: 'elder.lift_her_from_the_bench',
      name: 'Lift Her From The Bench',
      sphere: 'force',
      cost: 1,
      picture: 'generic.strength',
      effect: 'Take forty years of sitting out of her knees, long enough to stand.',
      won: 'Her knees let her up as if she were thirty, and once up she kept walking.',
      lost: 'Her knees would have let her up. Something else kept her sitting.',
    },
    {
      id: 'elder.hush_at_the_water',
      name: 'Hush At The Water',
      sphere: 'spirit',
      cost: 2,
      picture: 'generic.crowd',
      effect: 'Lay a quiet over both crowds at the moment she comes in sight, the quiet they keep at her bench.',
      won: 'They went quiet when they saw her, from habit, and she spoke into it.',
      lost: 'They would have gone quiet for her. She was not there to see it.',
    },
  ],
  told: {
    initiation: 'The Harrows have seized a burned-valley boy at the water and are settling it without {name}.',
    success: '{name} left her bench and judged the quarrel at the water, uninvited.',
    failure: '{name} waited at her bench to be asked, and the quarrel at the water was settled without her.',
  },
  onWon: [
    threadBond('wat', true),
    { kind: 'reputation_tally', key: 'stone.positive', delta: 1 },
    threadSeed(ELDER_SET_IT_DOWN_ID, THREAD_CLOSE_DELAY_TICKS, 'She judged a quarrel at the water, off her bench. Both sides have noticed that the new rule has never been said in a form anyone can hold her to.'),
    threadEvent('{name} judged a quarrel sitting on an upturned bucket at the water. The boy was let go, and the bucket given back.'),
  ],
  onLost: [
    threadBond('wat', false),
    threadMark('reputation_note', 'Kept to her bench while a boy was held at the water'),
    threadSeed(ELDER_SET_IT_DOWN_ID, THREAD_CLOSE_DELAY_TICKS, 'A quarrel at the water ended without her. Both sides have noticed that the new rule has never been said in a form anyone can hold her to.'),
    threadEvent('The Harrows kept a burned-valley boy\'s bucket and sent him home with a split lip. {name} was at her bench.'),
  ],
  wonEnding: {
    overview:
      'She let the boy go and gave back the bucket, and told the Harrows that if they wanted a watch on water they could ask for one at the bench. ' +
      '{cast:marit} said that elders do not come down to the water. {name} said that this one did, now. ' +
      '{cast:wat} walked her back up the hill. He said that where he came from the elder had legs. It was the first civil thing anyone from the burned valley had said to her.',
    changes: [
      personChange(
        'elder_uninvited_won_wat', 'wat', 'walked her back up the hill',
        '{cast:wat} walked her back up the hill. He has decided that she is worth bringing things to.',
        'gain',
      ),
      hookChange(
        'elder_uninvited_won_legs', 'An Elder With Legs', 'this one did, now',
        'Elders do not come down to the water, and this one did, now. A thing can be settled wherever she is standing.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'She learned afterwards how it had ended. The Harrows kept the bucket and sent the boy home with a split lip, and {cast:wat} let it go, since he had fewer men. ' +
      'It was settled. It was settled by counting heads. ' +
      'Nobody came to tell her. She found out from a child. Her bench is where things used to be decided.',
    changes: [
      personChange(
        'elder_uninvited_lost_wat', 'wat', 'he had fewer men',
        '{cast:wat} let it go, since he had fewer men. He does not expect anything from her bench.',
        'loss',
      ),
      hookChange(
        'elder_uninvited_lost_heads', 'Settled By Counting Heads', 'settled by counting heads',
        'It was settled by counting heads. Her bench is where things used to be decided.',
        'loss',
      ),
    ],
  },
});

export const ELDER_SET_IT_DOWN: UnifiedActionTemplate = threadScene({
  id: ELDER_SET_IT_DOWN_ID,
  name: 'Set It Down',
  reach: 'stone',
  difficulty: SET_IT_DOWN_DIFFICULTY,
  stakes: {
    goal: 'say the new rule whole, with a duty in it',
    risk: 'settle today\'s quarrel and leave the rule unsaid',
    won: 'said the new rule whole, with a duty in it',
    lost: 'settled the day\'s quarrel and left the rule unsaid',
  },
  description: 'Both families are at {name}\'s bench. They want to know what the rule about water is now, in words they can hold her to.',
  purposeLine: 'Make the rule',
  cast: [marit, wat],
  scene:
    '{cast:marit} and {cast:wat} have come to the bench together, which has not happened before. They do not like each other any better. They have one question, and it is the same question. ' +
    'What is the rule? Who needs it, drinks: is that it? Then who mends the rope? Who cleans the shaft in a dry year? If a third valley burns, do they drink too? ' +
    '{name} has remembered rules all her life. Every one of them was made by somebody dead. She knows who, and when, and what was asked. ' +
    'Nobody living has made a rule in this village. They are waiting for her to make one, and to put her own name where the dead go.',
  won: '{name} said it slowly, so that it could be repeated: the water is for whoever needs it, and whoever drinks, keeps the well. A day each month on the rope and the shaft, from every house that lowers a bucket, Harrow or not. She said: this is my rule. Say my name when you tell it.',
  lost: '{name} settled the rope: the Harrows this year, the newcomers next. She said the rest could be met as it arose. They both went away with half an answer, and each with a different half.',
  dealTags: ['lore', 'social'],
  cards: [
    {
      id: 'elder.the_makers_before_her',
      name: 'The Makers Before Her',
      sphere: 'time',
      cost: 1,
      picture: 'generic.memory',
      effect: 'Remind her that every rule she keeps was once said for the first time, by somebody who was only alive.',
      won: 'She thought of the first Harrow saying his rule aloud, unsure, and took her turn.',
      lost: 'She thought of the first Harrow, and did not feel that she was his kind.',
    },
    {
      id: 'elder.words_that_hold',
      name: 'Words That Hold',
      sphere: 'mind',
      cost: 2,
      picture: 'generic.focus',
      effect: 'Give her the shape a rule needs: short enough to be said by a child, with the duty inside it.',
      won: 'It came out short enough for a child to carry, with the duty inside it.',
      lost: 'She had the shape of it, and could not bring herself to say "my rule".',
    },
  ],
  told: {
    initiation: 'Both families have asked {name} to say what the new rule about the water is.',
    success: '{name} made a new rule for the water, with a duty for every house, and put her name to it.',
    failure: '{name} settled who mends the rope this year and left the new rule unsaid.',
  },
  onWon: [
    threadBond('marit', true),
    threadBond('wat', true),
    { kind: 'reputation_tally', key: 'stone.positive', delta: 1 },
    threadEvent('{name} made a rule: whoever drinks, keeps the well. It is the first rule in the village with a living name on it.'),
  ],
  onLost: [
    threadBond('marit', false),
    threadBond('wat', false),
    threadMark('reputation_note', 'Broke an old rule and would not put her name to a new one'),
    threadEvent('{name} settled the well rope for a year and said the rest could wait. Neither family knows what the rule is.'),
  ],
  wonEnding: {
    overview:
      '{cast:marit} said that it was not her husband\'s rule. Then she said that he would have liked the part about the rope, since nobody ever helped him with it. ' +
      '{cast:wat} had the children say it back, twice, to be sure they had it. ' +
      'In three generations somebody will sit on this bench and say: this was asked by {name}, in the year the valley burned. She will be one of the dead whose words are kept. She has decided that she can bear that.',
    changes: [
      personChange(
        'elder_set_won_marit', 'marit', 'liked the part about the rope',
        '{cast:marit} thinks her husband would have liked the part about the rope. She will keep the new rule, grudgingly.',
        'gain',
      ),
      personChange(
        'elder_set_won_wat', 'wat', 'had the children say it back',
        '{cast:wat} had the children say it back, twice. His people have a rule to stand on, with her name in it.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The rope is settled until next year. Everything else is as it was: a well that belongs to whoever needs it, by the word of a woman who will not say what that means. ' +
      '{cast:marit} tells it one way and {cast:wat} tells it another. Both of them say that {name} said so. ' +
      'She broke a rule that had stood three generations, and put nothing where it was. That is not a new rule. It is a gap.',
    changes: [
      personChange(
        'elder_set_lost_marit', 'marit', 'tells it one way',
        '{cast:marit} tells it one way and the newcomers another. She says the elder has lost her nerve.',
        'loss',
      ),
      hookChange(
        'elder_set_lost_gap', 'A Gap Where A Rule Was', 'put nothing where it was',
        'She broke a rule and put nothing where it was. The next dry year will find the village with no rule about water.',
        'loss',
      ),
    ],
  },
});

export const FIRST_THREAD_ELDER: readonly UnifiedActionTemplate[] = [
  ELDER_NO_MORE_THAN_THAT,
  ELDER_THE_SECOND_WELL,
  ELDER_UNINVITED,
  ELDER_SET_IT_DOWN,
];
