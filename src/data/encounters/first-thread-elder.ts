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
 *
 * A season after either close: `who_keeps_the_tellings` (the old rule: a girl from the
 * burned valley, Edie Burnley, asks to learn the tellings, which have always gone to the
 * village-born) and `the_drover` (a new rule: a drover, Corin Tash, brings two hundred
 * thirsty cattle to the well in a dry month).
 */

import type { UnifiedActionTemplate } from '../../types/unifiedAction';
import {
  THREAD_AFTER_DELAY_TICKS,
  THREAD_BOND_LOSS,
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
export const ELDER_WHO_KEEPS_THE_TELLINGS_ID = 'first.elder.who_keeps_the_tellings';
export const ELDER_THE_DROVER_ID = 'first.elder.the_drover';

/** Telling a widow that her dead bought her only so much. */
const NO_MORE_THAN_THAT_DIFFICULTY = 0.55;
/** Holding the old rule against the family it was made for. */
const THE_SECOND_WELL_DIFFICULTY = 0.6;
/** Judging where nobody asked her to. */
const UNINVITED_DIFFICULTY = 0.6;
/** Making a rule, having only ever remembered them. */
const SET_IT_DOWN_DIFFICULTY = 0.55;
/** Giving the village's memory to a child the village did not bear. */
const WHO_KEEPS_THE_TELLINGS_DIFFICULTY = 0.5;
/** Holding to her own words when the whole village, for once united, wants her to take them back. */
const THE_DROVER_DIFFICULTY = 0.55;

const marit = threadPerson('marit', 'Marit Harrow', 'elder', 'widow_of_old_harrow');
const wat = threadPerson('wat', 'Wat Burnley', 'laborer', 'speaker_for_the_burned_valley');
const edie = threadPerson('edie', 'Edie Burnley', 'civilian', 'girl_from_the_burned_valley');
const corin = threadPerson('corin', 'Corin Tash', 'wanderer', 'drover_on_the_dry_road');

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
    threadSeed(ELDER_WHO_KEEPS_THE_TELLINGS_ID, THREAD_AFTER_DELAY_TICKS, 'She is old, and nobody has been taught the tellings after her. A child has been listening at the bench.'),
    threadBond('wat', true),
    threadBond('marit', false),
    { kind: 'reputation_tally', key: 'stone.positive', delta: 1 },
    threadEvent('{name} named the burned-valley families as diggers of the well above the mill. The old rule was used against the Harrows for the first time.'),
  ],
  onLost: [
    threadSeed(ELDER_WHO_KEEPS_THE_TELLINGS_ID, THREAD_AFTER_DELAY_TICKS, 'She is old, and nobody has been taught the tellings after her. A child has been listening at the bench.'),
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
    threadSeed(ELDER_THE_DROVER_ID, THREAD_AFTER_DELAY_TICKS, 'It has not rained in seven weeks. There is dust on the drove road.'),
    threadBond('marit', true),
    threadBond('wat', true),
    { kind: 'reputation_tally', key: 'stone.positive', delta: 1 },
    threadEvent('{name} made a rule: whoever drinks, keeps the well. It is the first rule in the village with a living name on it.'),
  ],
  onLost: [
    threadSeed(ELDER_THE_DROVER_ID, THREAD_AFTER_DELAY_TICKS, 'It has not rained in seven weeks. There is dust on the drove road.'),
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

export const ELDER_WHO_KEEPS_THE_TELLINGS: UnifiedActionTemplate = threadScene({
  id: ELDER_WHO_KEEPS_THE_TELLINGS_ID,
  name: 'Who Keeps The Tellings',
  reach: 'stone',
  difficulty: WHO_KEEPS_THE_TELLINGS_DIFFICULTY,
  stakes: {
    goal: 'teach the tellings to the girl from the burned valley',
    risk: 'say the tellings are for the village-born',
    won: 'taught the tellings to the girl from the burned valley',
    lost: 'said the tellings were for the village-born',
  },
  description: 'Nobody has been taught the village\'s rules after {name}. A girl from the burned valley has asked to learn them.',
  purposeLine: 'Teach her',
  cast: [edie, marit, wat],
  scene:
    '{cast:edie} is ten. She came with the twelve families, and she has sat in the dust beside the bench at every hearing since, where the village children do not bother to. Nobody sent her. ' +
    'Today she has said the well rule back to {name}, word for word, with the name of the man who made it and the year. She has it right. Then she asked for the next one. ' +
    'The tellings have always gone to a child of the village, chosen by the elder. {name} has chosen nobody. The village children are not interested, and she is seventy-one. ' +
    '{cast:marit} has heard about it already and has come to say what everyone knows: that the memory of this place is not for a child who arrived last year on a cart. ' +
    '{cast:wat} is standing behind his daughter. He has not said a word. He looks as if he expects very little.',
  won: '{name} told the girl to sit on the bench, beside her and not in the dust, and began with the oldest rule, the one about the boundary oak. {cast:marit} stood and listened to the whole of it with her mouth shut.',
  lost: '{name} said that the tellings went to the village-born, and that this too was a rule. {cast:edie} asked who had made it, and in what year. {name} found that she did not know.',
  dealTags: ['presence', 'lore'],
  cards: [
    {
      id: 'elder.the_empty_bench',
      name: 'The Empty Bench',
      sphere: 'time',
      cost: 2,
      picture: 'generic.memory',
      effect: 'Show her the bench twenty years on, with nobody on it, and two families shouting at the well.',
      won: 'She saw the bench empty and the rules gone with her. A child who could say them back was worth more than a child born in the right house.',
      lost: 'She saw the bench empty. She told herself there was time yet to find a Harrow child who would listen.',
    },
    {
      id: 'elder.word_for_word',
      name: 'Word For Word',
      sphere: 'mind',
      cost: 1,
      picture: 'generic.focus',
      effect: 'Let her hear the girl\'s recital again, slowly, and how exact it was.',
      won: 'She heard it again. Not a word was out of place. She had been fifteen before she could do that.',
      lost: 'She heard it again. Not a word was out of place, and the voice was not a village voice.',
    },
  ],
  told: {
    initiation: 'A girl from the burned valley has asked {name} to teach her the village\'s tellings.',
    success: '{name} sat a girl from the burned valley on the elder\'s bench and began to teach her the tellings.',
    failure: '{name} told a girl from the burned valley that the tellings were only for the village-born.',
  },
  onWon: [
    threadBond('edie', true),
    threadBond('wat', true),
    { kind: 'bond_change', withAgentId: '$cast:marit', sentimentDelta: THREAD_BOND_LOSS, trustDelta: 0 },
    { kind: 'reputation_tally', key: 'stone.positive', delta: 1 },
    threadEvent('{name} has chosen {cast:edie}, a child of the burned valley, to learn the village\'s tellings after her.'),
  ],
  onLost: [
    threadBond('edie', false),
    threadMark('reputation_note', 'Turned away the only child who wanted the tellings'),
    threadEvent('{cast:edie} of the burned valley asked to learn the tellings. {name} said they were for the village-born.'),
  ],
  wonEnding: {
    overview:
      '{cast:edie} has eleven of the rules now and wants them faster than {name} can say them. She asks who was wronged each time, which no pupil ever asked before. ' +
      '{cast:marit} has sent her own grandson to the bench, to sit on the other side, so that it should not all go to one valley. He fidgets. He is learning three. ' +
      'There will be somebody on the bench when {name} is gone. It will not be anyone the village expected, and the rules will be the same rules.',
    changes: [
      personChange(
        'elder_tellings_won_edie', 'edie', 'has eleven of the rules',
        '{cast:edie} has eleven of the rules and asks who was wronged each time. The village\'s memory will outlive its elder.',
        'gain',
      ),
      personChange(
        'elder_tellings_won_marit', 'marit', 'sent her own grandson',
        '{cast:marit} sent her own grandson to the bench so that it should not all go to one valley. He is learning three.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:edie} went on sitting in the dust for a week, and then did not come. {cast:wat} has her minding goats. ' +
      'No village child has asked. {name} has started saying the rules over to herself at night, in order, to be sure they are all still there. ' +
      'Last week she reached the one about the mill leat and could not find the year.',
    changes: [
      personChange(
        'elder_tellings_lost_edie', 'edie', 'minding goats',
        '{cast:edie} is minding goats. She still has the well rule by heart, and nobody to say it to.',
        'loss',
      ),
      hookChange(
        'elder_tellings_lost_year', 'A Year She Cannot Find', 'could not find the year',
        'She reached the rule about the mill leat and could not find the year. The tellings are in one old head, and it has begun to drop them.',
        'loss',
      ),
    ],
  },
});

export const ELDER_THE_DROVER: UnifiedActionTemplate = threadScene({
  id: ELDER_THE_DROVER_ID,
  name: 'The Drover',
  reach: 'stone',
  difficulty: THE_DROVER_DIFFICULTY,
  stakes: {
    goal: 'give the drover water, for a day\'s work on the shaft',
    risk: 'say the well was only ever for the village',
    won: 'gave the drover water, for a day\'s work on the shaft',
    lost: 'said the well was only ever for the village',
  },
  description: 'In a dry month a drover has brought two hundred thirsty cattle to the well {name} said belonged to whoever needs it.',
  purposeLine: 'Keep her word',
  cast: [corin, marit, wat],
  scene:
    'It has not rained in seven weeks. {cast:corin} is a drover, three days from the last water, with two hundred head of cattle and four men. The beasts can smell the well from the road. ' +
    'He has heard, as far off as the market town, that there is a village where the water belongs to whoever needs it. He has come to ask whether that is so. ' +
    'The well is a third down already. Two hundred cattle would take it to the mud. ' +
    '{cast:marit} and {cast:wat} are standing shoulder to shoulder in front of the well-head, which {name} has never seen before. They both say the same thing: she never meant strangers. She never meant cattle. ' +
    'She said: whoever needs it. They are waiting to hear what she meant.',
  won: '{name} said she had meant what she said, and that it had a second half: whoever drinks, keeps the well. The cattle would drink in lots of twenty, a lot each dawn, and the drover\'s four men would spend the days deepening the shaft. {cast:corin} spat on his hand.',
  lost: '{name} said that the rule had been made for neighbours. {cast:corin} said nothing. He looked at the well, and at the twelve families who had been strangers at it a year ago, and turned his cattle back onto the road.',
  dealTags: ['presence', 'social'],
  cards: [
    {
      id: 'elder.twelve_families_at_the_well',
      name: 'Twelve Families At The Well',
      sphere: 'time',
      cost: 1,
      picture: 'generic.memory',
      effect: 'Lay last year\'s twelve families over the drover\'s herd, standing in the same dust with the same look.',
      won: 'For a breath it was the burned valley at the well again. She had not turned them back. She could not turn this back and still be the one who had not.',
      lost: 'For a breath it was the burned valley at the well again. Those had been people, she told herself, and these were cows.',
    },
    {
      id: 'elder.deeper_water',
      name: 'Deeper Water',
      sphere: 'matter',
      cost: 2,
      picture: 'generic.matter',
      effect: 'Let her feel how much water lies under the shaft\'s floor, a man\'s height further down.',
      won: 'She felt cold water a man\'s height under the mud. Four strong men could reach it in three days. It made the rule possible to keep.',
      lost: 'She felt cold water a man\'s height under the mud. Nobody else could feel it, and she did not think they would take her word.',
    },
  ],
  told: {
    initiation: 'A drover with two hundred thirsty cattle has asked {name} whether her well belongs to whoever needs it.',
    success: '{name} gave a drover\'s herd water from the village well, in return for his men deepening the shaft.',
    failure: '{name} told a drover that the well\'s rule was for neighbours, and sent his herd back onto the dry road.',
  },
  onWon: [
    threadBond('corin', true),
    { kind: 'reputation_tally', key: 'stone.positive', delta: 1 },
    threadEvent('{name} held the village well open to {cast:corin}\'s herd in the dry month. His men dug the shaft a man\'s height deeper.'),
  ],
  onLost: [
    threadBond('wat', false),
    threadMark('reputation_note', 'Said "whoever needs it" and then said she had meant neighbours'),
    threadEvent('{cast:corin} the drover was turned from the village well in the dry month, with two hundred head.'),
  ],
  wonEnding: {
    overview:
      'The drover\'s men went down a man\'s height and struck a second spring. The well stands fuller now than it did before the drought. Eleven beasts died waiting their turn, and {cast:corin} did not complain of it. ' +
      'He has told the drove road that there is a village where the water costs a day\'s digging. Two more herds have come since, and the shaft is lined in stone. ' +
      '{cast:marit} says it is a ruinous rule. She says it with her bucket full.',
    changes: [
      personChange(
        'elder_drover_won_corin', 'corin', 'told the drove road',
        '{cast:corin} has told the drove road that the water there costs a day\'s digging. Drovers come to the village now with shovels.',
        'gain',
      ),
      hookChange(
        'elder_drover_won_rule', 'Whoever Drinks, Keeps The Well', 'fuller now than it did',
        'The well stands fuller now than it did before the drought. Her rule was tried by two hundred cattle, and it held.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The herd reached the river four days on with sixty head fewer. Drovers remember that kind of thing, and they are the ones who carry the village\'s wool to market. ' +
      '{cast:wat} had stood against the drover with the rest. Afterwards he said to {name} that he had been waiting a year to hear where the rule stopped, and that now he knew it stopped just past him. ' +
      'The well held out the dry month. Nobody deepened it.',
    changes: [
      personChange(
        'elder_drover_lost_wat', 'wat', 'stopped just past him',
        '{cast:wat} knows now that the rule stopped just past him. He is glad of it and ashamed, and trusts it less.',
        'loss',
      ),
      hookChange(
        'elder_drover_lost_road', 'What The Drove Road Says', 'Drovers remember',
        'Drovers remember a closed well. The village\'s wool goes to market on their carts, or it did.',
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
  ELDER_WHO_KEEPS_THE_TELLINGS,
  ELDER_THE_DROVER,
];
