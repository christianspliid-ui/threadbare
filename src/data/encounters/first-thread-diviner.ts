/**
 * The Diviner's own thread: being right, and being heard.
 *
 * Her opening scene (`CO-DIVINER`) has the reeve who threw the first stone asking
 * whether the river rises, with one copper. She tells him everything for nothing (pole
 * a), or names her price of one silver and the village loses the low barn again (pole b).
 *
 * - Named her price: `one_silver` (the reeve, Orrin Pike, is back with a silver and a
 *   worse question), then the scenes below.
 * - Told him: `paid_to_answer` (the mother of the child she said would come wrong,
 *   Hesper Lowe, pays to ask whether the village will drive her daughter out too).
 *   Useful, `the_child_who_came_wrong` (Hesper left in time and has brought the child,
 *   Wren, who sees as the diviner sees). True and no more, `the_first_frost` (it
 *   happened, and Hesper wants her coin back).
 *
 * The half-measure (a copper taken, half an answer) goes the first way. Shape:
 * `first-thread-shared.ts`.
 *
 * A season after either ending (`the_child_who_came_wrong` or `the_first_frost`):
 * `walk_the_fields` (the reeve who threw the first stone comes to the crossroads for his
 * village, which is hungry, and asks her where to sow).
 */

import type { UnifiedActionTemplate } from '../../types/unifiedAction';
import {
  THREAD_AFTER_DELAY_TICKS,
  THREAD_ANSWER_DELAY_TICKS,
  hookChange,
  personChange,
  threadBond,
  threadEvent,
  threadMark,
  threadPerson,
  threadScene,
  threadSeed,
} from './first-thread-shared';

export const DIVINER_PAID_TO_ANSWER_ID = 'first.diviner.paid_to_answer';
export const DIVINER_THE_CHILD_WHO_CAME_WRONG_ID = 'first.diviner.the_child_who_came_wrong';
export const DIVINER_THE_FIRST_FROST_ID = 'first.diviner.the_first_frost';
export const DIVINER_ONE_SILVER_ID = 'first.diviner.one_silver';
export const DIVINER_WALK_THE_FIELDS_ID = 'first.diviner.walk_the_fields';

/** Giving more than the answer that was paid for. */
const PAID_TO_ANSWER_DIFFICULTY = 0.5;
/** Teaching the one thing she never learned. */
const CHILD_WHO_CAME_WRONG_DIFFICULTY = 0.5;
/** Making room for people her own answer failed. */
const FIRST_FROST_DIFFICULTY = 0.45;
/** Answering the question the reeve should have asked. */
const ONE_SILVER_DIFFICULTY = 0.5;
/** Going back among people who stoned her, to say it slowly enough to be believed. */
const WALK_THE_FIELDS_DIFFICULTY = 0.55;

const hesper = threadPerson('hesper', 'Hesper Lowe', 'civilian', 'mother_from_her_village');
const wren = threadPerson('wren', 'Wren Lowe', 'civilian', 'child_who_came_wrong');
const orrin = threadPerson('orrin', 'Orrin Pike', 'elder', 'reeve_of_her_village');

export const DIVINER_ONE_SILVER: UnifiedActionTemplate = threadScene({
  id: DIVINER_ONE_SILVER_ID,
  name: 'One Silver',
  reach: 'veil',
  difficulty: ONE_SILVER_DIFFICULTY,
  stakes: {
    goal: 'tell the reeve where grain is to be had',
    risk: 'name the houses and take the silver',
    won: 'told the reeve where grain was to be had',
    lost: 'named the houses and took the silver',
  },
  description: 'The reeve who would not pay {name}\'s price has come back with a silver, and a worse question.',
  purposeLine: 'Answer what he should have asked',
  cast: [orrin],
  scene:
    'The river rose on the ninth night, and the village lost the low barn again. ' +
    '{cast:orrin} is the reeve. He threw the first stone the day they drove {name} out, and when he came to ask about the river he would not pay her price. ' +
    'He has come back with one silver. He puts it on the ground between them and asks a different question. ' +
    'The grain will not last the winter for everyone. Which houses should be sent to the town before the snow? ' +
    '{name} can see the answer. It is three houses, and she knows which.',
  won: '{name} did not name a house. She told him what he had not asked: a miller two valleys north has a full loft and a debt, and will sell cheap before the thaw. Then she took the silver, since he had brought it.',
  lost: '{name} named three houses and took the silver. It was the true answer. {cast:orrin} wrote the names down.',
  dealTags: ['insight', 'social'],
  cards: [
    {
      id: 'diviner.show_her_the_loft',
      name: 'Show Her The Loft',
      sphere: 'mind',
      cost: 2,
      picture: 'generic.light',
      effect: 'Turn her sight from the village to the country around it, where there is grain the question did not ask about.',
      won: 'She saw past the village to a loft full of grain, and a miller counting what he owed.',
      lost: 'She saw the loft, and thought that he had not paid for that.',
    },
    {
      id: 'diviner.the_first_stone',
      name: 'The First Stone',
      sphere: 'time',
      cost: 1,
      picture: 'generic.memory',
      effect: 'Put the stone he threw back in her mind, and let her find that it has stopped hurting.',
      won: 'She remembered the stone, and found she could look at him anyway.',
      lost: 'She remembered the stone, and gave him exactly what he paid for.',
    },
  ],
  told: {
    initiation: 'The reeve of the village that drove {name} out has paid a silver to ask which families to send away.',
    success: '{name} told the reeve where to buy grain, and nobody was sent away.',
    failure: '{name} named three houses for the reeve, and they were sent to the town before the snow.',
  },
  onWon: [
    threadBond('orrin', true),
    { kind: 'reputation_tally', key: 'veil.positive', delta: 1 },
    threadSeed(DIVINER_PAID_TO_ANSWER_ID, THREAD_ANSWER_DELAY_TICKS, 'The village that drove the diviner out has started asking her what it ought to ask. One mother has a question of her own.'),
    threadEvent('{cast:orrin} bought a miller\'s grain on {name}\'s word, and no house in his village was sent away.'),
  ],
  onLost: [
    threadMark('reputation_note', 'Named three houses to be sent away, when there was grain to be had'),
    threadSeed(DIVINER_PAID_TO_ANSWER_ID, THREAD_ANSWER_DELAY_TICKS, 'Three houses were sent away on the diviner\'s word. A mother in the village has started to count who is next.'),
    threadEvent('Three families walked to the town before the snow. {cast:orrin} had their names from {name}, for one silver.'),
  ],
  wonEnding: {
    overview:
      '{cast:orrin} bought the miller\'s grain with the last of the village\'s silver. Nobody was sent away. ' +
      'He does not like her better for it. He told the village the answer cost one silver, and did not tell them the useful half was free. ' +
      'But the people who come to the crossroads from that village have started to ask her what they ought to be asking.',
    changes: [
      personChange(
        'diviner_silver_won_orrin', 'orrin', 'bought the miller\'s grain',
        '{cast:orrin} bought the miller\'s grain. He has not said who told him where it was.',
        'gain',
      ),
      hookChange(
        'diviner_silver_won_asking', 'The Useful Half', 'what they ought to be asking',
        'People from her old village have started to ask her what they ought to be asking. She was never driven out for the answers.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'Three families walked to the town before the snow, with the reeve\'s blessing and the diviner\'s word for it. ' +
      'She was right. The grain lasted for the ones who stayed. ' +
      'The silver is good. The three families know who named them.',
    changes: [
      personChange(
        'diviner_silver_lost_orrin', 'orrin', 'wrote the names down',
        '{cast:orrin} wrote the names down and did as they said. He will tell anyone who asks whose names they were.',
        'loss',
      ),
      hookChange(
        'diviner_silver_lost_houses', 'Three Houses', 'know who named them',
        'Three families in the town know who named them. One of them has a son old enough to walk back.',
        'loss',
      ),
    ],
  },
});

export const DIVINER_PAID_TO_ANSWER: UnifiedActionTemplate = threadScene({
  id: DIVINER_PAID_TO_ANSWER_ID,
  name: 'Paid To Answer',
  reach: 'veil',
  difficulty: PAID_TO_ANSWER_DIFFICULTY,
  stakes: {
    goal: 'give the mother an answer she can use',
    risk: 'give the mother the true answer and nothing else',
    won: 'gave the mother an answer she could use',
    lost: 'gave the mother the true answer and nothing else',
  },
  description: 'A woman from the village that drove {name} out has come with a coin and one question.',
  purposeLine: 'Answer so it can be used',
  cast: [hesper],
  scene:
    '{cast:hesper} is from the village that drove {name} out. Hers was the child {name} said would come wrong. ' +
    'The child lived. She is small and silent, counts everything she sees, and will not be touched. The village has begun to say what it said once before, about someone else. ' +
    '{cast:hesper} has walked to the crossroads and put down a coin, because she has heard that is how it is done now. ' +
    'She asks one question: will they drive my daughter out, as they drove you? ' +
    '{name} can see the answer. It is yes. A coin buys the answer. It has never bought what to do about it.',
  won: '{name} said yes. Then, unpaid, she said when: the first frost after a thin harvest. She said a thing known that far ahead can be walked away from. {cast:hesper} took that with her.',
  lost: '{name} said yes, and took the coin. {cast:hesper} waited for the rest. There was no rest. She was still right, and that was the whole of it.',
  dealTags: ['insight', 'social'],
  cards: [
    {
      id: 'diviner.show_her_the_road',
      name: 'Show Her The Road Out',
      sphere: 'time',
      cost: 2,
      picture: 'generic.light',
      effect: 'Widen what she sees past the yes, to the days before it, when there is still a road and nobody on it.',
      won: 'She saw the frost, and before the frost a road with a woman and a child already on it.',
      lost: 'She saw the frost, and the road, and said only the frost.',
    },
    {
      id: 'diviner.push_back_the_coin',
      name: 'Dull The Coin',
      sphere: 'matter',
      cost: 1,
      picture: 'generic.matter',
      effect: 'Take the shine off the coin on the ground between them, so that it stops being the measure of what she owes.',
      won: 'The coin looked like any stone, and she forgot to stop at what it bought.',
      lost: 'The coin looked like any stone. She picked it up anyway, and that was the end of the answer.',
    },
  ],
  told: {
    initiation: 'The mother of the child {name} foretold has paid to ask whether the village will drive the girl out too.',
    success: '{name} told the mother yes, and when, and that there was time to leave first.',
    failure: '{name} told the mother yes, took her coin, and said nothing more.',
  },
  onWon: [
    threadBond('hesper', true),
    threadSeed(
      DIVINER_THE_CHILD_WHO_CAME_WRONG_ID,
      THREAD_ANSWER_DELAY_TICKS,
      'A mother from the diviner\'s old village knows the frost is coming for her daughter, and has time to leave ahead of it.',
    ),
    threadEvent('{cast:hesper} paid {name} one coin and was told more than a coin buys. She has started packing.'),
  ],
  onLost: [
    threadMark('debt', 'Sold a mother the truth about her child and nothing she could do with it'),
    threadSeed(
      DIVINER_THE_FIRST_FROST_ID,
      THREAD_ANSWER_DELAY_TICKS,
      'A mother from the diviner\'s old village was told her daughter will be driven out. She was not told when.',
    ),
    threadEvent('{cast:hesper} paid {name} one coin, and went home knowing only that it will happen.'),
  ],
  wonEnding: {
    overview:
      '{cast:hesper} asked why {name} had not said it like that to the village, about the river. {name} said she had. She had said the river would rise. ' +
      '{cast:hesper} said no. You said it would rise. You never said move the grain. ' +
      'She left the coin, because she pays what she owes. It is the first one {name} has looked at twice.',
    changes: [
      personChange(
        'diviner_paid_won_hesper', 'hesper', 'time to leave',
        '{cast:hesper} knows when it will happen and has time to leave first. She means to.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:hesper} stood there a while longer. Then she said she understood now why they had driven {name} out. It was not for being right. ' +
      'She went back to the village to wait for a thing she could not put a day to. ' +
      'The coin is good. {name} has a jar of them.',
    changes: [
      personChange(
        'diviner_paid_lost_hesper', 'hesper', 'cannot put a day to',
        '{cast:hesper} is waiting in the village for a thing she cannot put a day to.',
        'loss',
      ),
      hookChange(
        'diviner_paid_lost_frost', 'The First Frost', 'first frost after a thin harvest',
        '{name} knows it will come at the first frost after a thin harvest. Nobody paid to hear that part.',
        'loss',
      ),
    ],
  },
});

export const DIVINER_THE_CHILD_WHO_CAME_WRONG: UnifiedActionTemplate = threadScene({
  id: DIVINER_THE_CHILD_WHO_CAME_WRONG_ID,
  name: 'The Child Who Came Wrong',
  reach: 'veil',
  difficulty: CHILD_WHO_CAME_WRONG_DIFFICULTY,
  stakes: {
    goal: 'teach the child to say it so that she is heard',
    risk: 'teach the child to hold out her hand first',
    won: 'taught the child to say it so that she was heard',
    lost: 'taught the child to hold out her hand first',
  },
  description: 'The mother left the village in time. She has brought her daughter to {name}, and the daughter sees what {name} sees.',
  purposeLine: 'Teach her what you never learned',
  cast: [hesper, wren],
  scene:
    '{cast:hesper} left the village before the frost and has come to the crossroads with everything she owns and the child. ' +
    '{cast:wren} looks at {name} for a long moment and then says, flatly, the sentence {name} was about to say. Then the next one. ' +
    'So that is what came wrong. ' +
    '{cast:hesper} asks {name} to teach her daughter how to live with it. {name} never learned that. ' +
    'She learned how to be right, how to be driven out, and how to charge. The child is waiting, and already knows which of those she is about to be taught.',
  won: '{name} taught her one thing: say the river a week before you say it will rise. Let them walk to it. {cast:wren} thought, and said, slowly, that it was going to rain. It was.',
  lost: '{name} showed her how to hold out her hand before she speaks. {cast:wren} learned it at once. {cast:hesper} watched her daughter\'s small palm and said nothing.',
  dealTags: ['insight', 'lore'],
  cards: [
    {
      id: 'diviner.her_own_first_time',
      name: 'Give Her The Low Barn',
      sphere: 'time',
      cost: 2,
      picture: 'generic.memory',
      effect: 'Give her the day she told them about the river, as it was: what she said, and the faces while she said it.',
      won: 'She heard herself say it would rise, and heard what she had left out.',
      lost: 'She heard herself say it would rise, and heard only that she had been right.',
    },
    {
      id: 'diviner.close_her_hand',
      name: 'Close Her Open Hand',
      sphere: 'force',
      cost: 1,
      picture: 'generic.strength',
      effect: 'Shut the hand she holds out by habit, so it cannot be the first thing the child sees her do.',
      won: 'Her hand stayed in her lap, and the child looked at her face.',
      lost: 'Her hand stayed in her lap for a moment. Then it was out again, palm up, and the child copied it.',
    },
  ],
  told: {
    initiation: 'The child {name} foretold has been brought to her. The girl sees what {name} sees, and needs teaching.',
    success: '{name} taught the child who sees as she does how to say a thing so that people can hear it.',
    failure: '{name} taught the child who sees as she does to ask for a coin first.',
  },
  onWon: [
    threadSeed(DIVINER_WALK_THE_FIELDS_ID, THREAD_AFTER_DELAY_TICKS, 'The village that drove her out had a thin harvest and a hard frost. It has to decide where to sow.'),
    threadBond('wren', true),
    threadBond('hesper', true),
    { kind: 'reputation_tally', key: 'veil.positive', delta: 1 },
    threadEvent('{cast:wren}, a child who sees what is coming, has been taught by {name} how to say it so that it is heard.'),
  ],
  onLost: [
    threadSeed(DIVINER_WALK_THE_FIELDS_ID, THREAD_AFTER_DELAY_TICKS, 'The village that drove her out had a thin harvest and a hard frost. It has to decide where to sow.'),
    threadBond('hesper', false),
    threadMark('reputation_note', 'Taught a child seer to charge before she speaks'),
    threadEvent('A child sits at the crossroads beside {name} with her hand out. She is right as often as {name} is.'),
  ],
  wonEnding: {
    overview:
      'They have stayed at the crossroads, a little way off. {cast:wren} practises on travellers. ' +
      'She tells a carter his axle looks tired, and three days later it would have broken, and he had it seen to because a child said so kindly. ' +
      '{cast:hesper} says nobody will drive that out of anywhere. {name} has started listening to how the child does it.',
    changes: [
      personChange(
        'diviner_child_won_wren', 'wren', 'practises on travellers',
        '{cast:wren} practises on travellers at the crossroads. They thank her, which nobody ever did for {name}.',
        'gain',
      ),
      personChange(
        'diviner_child_won_hesper', 'hesper', 'stayed at the crossroads',
        '{cast:hesper} has stayed at the crossroads with her daughter. She is the first neighbour {name} has had since the village.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The child is very good at it. She is six, and travellers pay her more readily than they pay {name}, because it is strange to be asked for a coin by someone so small. ' +
      '{cast:hesper} takes the money, since they must eat. ' +
      'She told {name} that she had brought her daughter here so that she would not end up alone at a crossroads, and that she had at least managed the alone part.',
    changes: [
      personChange(
        'diviner_child_lost_wren', 'wren', 'her hand out',
        '{cast:wren} sits at the crossroads with her hand out. She is six, and she is always right.',
        'loss',
      ),
      hookChange(
        'diviner_child_lost_two', 'Two At The Crossroads', 'two seers',
        'There are two seers at the crossroads who answer only when paid. The second learned it from the first.',
        'loss',
      ),
    ],
  },
});

export const DIVINER_THE_FIRST_FROST: UnifiedActionTemplate = threadScene({
  id: DIVINER_THE_FIRST_FROST_ID,
  name: 'The First Frost',
  reach: 'heart',
  difficulty: FIRST_FROST_DIFFICULTY,
  stakes: {
    goal: 'make room at the crossroads for the mother and child',
    risk: 'give the coin back and let them walk on',
    won: 'made room at the crossroads for the mother and child',
    lost: 'gave the coin back and let them walk on',
  },
  description: 'It happened as {name} said. The mother and the child are on the road, and the mother wants her coin back.',
  purposeLine: 'Give her more than the coin',
  cast: [hesper, wren],
  scene:
    'The frost came after a thin harvest, and the village did what {name} saw it do. ' +
    '{cast:hesper} is at the crossroads with a bundle, a split lip, and the child, {cast:wren}, who is counting the stones of the waymarker. ' +
    '{cast:hesper} has not come for another answer. She has come for her coin. ' +
    'She says an answer that changes nothing was not worth one, and she needs it for bread. ' +
    'It is cold. There is one stool at the crossroads, one lean-to, and a jar of coins.',
  won: '{name} gave back the coin, and then moved the stool over. She said the crossroads was not much, but it belonged to nobody, so nobody could drive a person out of it.',
  lost: '{name} counted the coin back into {cast:hesper}\'s hand. That was what was asked. {cast:hesper} took the child\'s wrist and they went on up the north road in the cold.',
  dealTags: ['presence', 'social'],
  cards: [
    {
      id: 'diviner.warm_the_lean_to',
      name: 'Warm The Lean-To',
      sphere: 'energy',
      cost: 1,
      picture: 'generic.warmth',
      effect: 'Put a little heat under the lean-to, enough that she notices how much room there is in it.',
      won: 'The lean-to was warm, and she saw that it would hold three.',
      lost: 'The lean-to was warm, and she thought it was only just big enough for one.',
    },
    {
      id: 'diviner.the_child_counting',
      name: 'Let Her Hear The Counting',
      sphere: 'mind',
      cost: 2,
      picture: 'generic.focus',
      effect: 'Turn her ear to the child counting stones, the way she herself once counted the days before the river.',
      won: 'She heard the child counting, and knew the sound from the inside.',
      lost: 'She heard the child counting, and it was a small noise in the cold.',
    },
  ],
  told: {
    initiation: 'The village drove the child out as {name} foretold. The mother is at the crossroads, asking for her coin back.',
    success: '{name} made room at the crossroads for the mother and child her answer did not save.',
    failure: '{name} gave the mother her coin back and watched her take the child up the north road.',
  },
  onWon: [
    threadSeed(DIVINER_WALK_THE_FIELDS_ID, THREAD_AFTER_DELAY_TICKS, 'The village that drove her out had a thin harvest and a hard frost. It has to decide where to sow.'),
    threadBond('hesper', true),
    threadBond('wren', true),
    { kind: 'reputation_tally', key: 'heart.positive', delta: 1 },
    threadEvent('{cast:hesper} and her daughter winter at the crossroads, in the lean-to of the diviner who foretold their leaving.'),
  ],
  onLost: [
    threadSeed(DIVINER_WALK_THE_FIELDS_ID, THREAD_AFTER_DELAY_TICKS, 'The village that drove her out had a thin harvest and a hard frost. It has to decide where to sow.'),
    threadBond('hesper', false),
    threadMark('debt', 'Let a mother and child walk on into the frost she foretold'),
    threadEvent('{cast:hesper} and her daughter were seen on the north road at first frost, with one coin between them.'),
  ],
  wonEnding: {
    overview:
      '{cast:hesper} did not say thank you. She said the lean-to leaked, and by dark she had fixed it. ' +
      '{cast:wren} counted the coins in the jar and told {name} the number, which was right, and then told her the day the jar would be empty, which {name} had not asked. ' +
      'That is how {name} learned what had come wrong with the child. It was the same thing.',
    changes: [
      personChange(
        'diviner_frost_won_hesper', 'hesper', 'fixed the lean-to',
        '{cast:hesper} fixed the lean-to and has stayed. She has not forgiven the answer. She has decided to live next to it.',
        'gain',
      ),
      personChange(
        'diviner_frost_won_wren', 'wren', 'sees as',
        '{cast:wren} sees as {name} sees. She has not learned to charge for it yet.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      'It was a fair return. A coin was paid for an answer, the answer was no use, and the coin went back. ' +
      '{name} watched them as far as the bend. She could see how the north road goes for them, a good way along it. ' +
      'Nobody had paid her to say.',
    changes: [
      personChange(
        'diviner_frost_lost_hesper', 'hesper', 'north road',
        '{cast:hesper} and the child are somewhere on the north road. {name} knows roughly how that goes.',
        'loss',
      ),
      hookChange(
        'diviner_frost_lost_coin', 'One Coin Returned', 'the only thing she has ever given back',
        'The coin is the only thing she has ever given back. It was not what was needed.',
        'loss',
      ),
    ],
  },
});

export const DIVINER_WALK_THE_FIELDS: UnifiedActionTemplate = threadScene({
  id: DIVINER_WALK_THE_FIELDS_ID,
  name: 'Walk The Fields',
  reach: 'veil',
  difficulty: WALK_THE_FIELDS_DIFFICULTY,
  stakes: {
    goal: 'go back and walk the fields with the village',
    risk: 'name her price and answer from her stool',
    won: 'went back and walked the fields with the village',
    lost: 'named her price and answered from her stool',
  },
  description: 'The reeve who threw the first stone at {name} has come to the crossroads. His village is hungry and must decide where to sow.',
  purposeLine: 'Go back with him',
  cast: [orrin],
  scene:
    '{cast:orrin} is the reeve of the village that drove {name} out. He threw the first stone. He is thinner than he was. ' +
    'The harvest was poor and the frost was hard, and the village has seed for one sowing and no second. If it goes into the wrong fields, that is the end of the place. ' +
    'He has brought the village\'s silver, all of it, in a sock. He asks which fields. ' +
    '{name} can see which fields. She could say it from her stool in a breath and take the sock, and it would be true. ' +
    'It would also be one more thing she was right about that nobody walked to. They would sow half of it her way and half the old way, to be safe, as they always have. ' +
    'Or she could go back up that road, and walk each strip with whoever farms it, and let them get there a step before she says it.',
  won: '{name} left the sock where it was and went back with him. She walked every strip for nine days, with its farmer, and asked each one what he had noticed about the wet corner. By the time she said which fields, they were saying it with her.',
  lost: '{name} told him: the high strips, not the river ones, and nothing in the hollow. She took the silver, since it was offered. {cast:orrin} said it three times over to be sure of it, and went home.',
  dealTags: ['insight', 'social'],
  cards: [
    {
      id: 'diviner.a_step_before',
      name: 'A Step Before',
      sphere: 'time',
      cost: 2,
      picture: 'generic.focus',
      effect: 'Slow her tongue by one breath, so that the other person can reach the thought first.',
      won: 'Her tongue waited one breath each time. In that breath the farmer said it himself, and then it was his.',
      lost: 'Her tongue waited one breath. It was a long breath, with a hungry man standing there, and she filled it.',
    },
    {
      id: 'diviner.the_first_stone',
      name: 'The First Stone',
      sphere: 'spirit',
      cost: 1,
      picture: 'generic.mercy',
      effect: 'Take the sting out of the old bruise, for as long as it takes to walk up the road.',
      won: 'The place where the stone had landed did not ache. She walked up the road as if it were any road.',
      lost: 'The place where the stone had landed did not ache. She found she could remember it perfectly well without.',
    },
  ],
  told: {
    initiation: 'The reeve who drove {name} from her village has come to ask her where it should sow its last seed.',
    success: '{name} went back to the village that drove her out, and walked its fields with it until it knew where to sow.',
    failure: '{name} told the reeve where to sow from her stool at the crossroads, and took the village\'s silver.',
  },
  onWon: [
    threadBond('orrin', true),
    { kind: 'reputation_tally', key: 'veil.positive', delta: 1 },
    threadEvent('{name} spent nine days walking the fields of the village that stoned her. It sowed the high strips, all of them.'),
  ],
  onLost: [
    threadBond('orrin', false),
    threadMark('reputation_note', 'Sold a starving village a true answer it only half believed'),
    threadEvent('{cast:orrin} paid {name} the village\'s silver to learn where to sow. The village sowed half of it her way.'),
  ],
  wonEnding: {
    overview:
      'The whole sowing went into the high strips. It came up thick. Nobody in the village will say that the diviner told them. They say they worked it out, that week she was there. ' +
      'She has found that she does not mind. It grew. ' +
      '{cast:orrin} walked her back to the crossroads himself. He did not mention the stone. He said there was an empty cottage by the ford, if she ever tired of the stool, and that nobody would have to be asked.',
    changes: [
      personChange(
        'diviner_fields_won_orrin', 'orrin', 'an empty cottage by the ford',
        '{cast:orrin} says there is an empty cottage by the ford. He threw the first stone, and he walked her home.',
        'gain',
      ),
      hookChange(
        'diviner_fields_won_heard', 'They Worked It Out', 'they worked it out',
        'The village says they worked it out, that week she was there. She was right and it was acted on, for the first time in her life.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The village argued for a week about whether to trust her. It sowed half in the high strips and half by the river, to be safe. ' +
      'The river half rotted. The high half came up thick. There will be bread for some. ' +
      '{cast:orrin} came back in the autumn. He did not ask for the silver. He asked why, if she had known so surely, she had not come and made them listen. She said that he had only asked which fields.',
    changes: [
      personChange(
        'diviner_fields_lost_orrin', 'orrin', 'had only asked which fields',
        '{cast:orrin} was told that he had only asked which fields. He will not climb to the crossroads again.',
        'loss',
      ),
      hookChange(
        'diviner_fields_lost_half', 'Half A Harvest', 'sowed half',
        'The village sowed half of it her way. She was right, and paid, and not heard, exactly as before.',
        'loss',
      ),
    ],
  },
});

export const FIRST_THREAD_DIVINER: readonly UnifiedActionTemplate[] = [
  DIVINER_ONE_SILVER,
  DIVINER_PAID_TO_ANSWER,
  DIVINER_THE_CHILD_WHO_CAME_WRONG,
  DIVINER_THE_FIRST_FROST,
  DIVINER_WALK_THE_FIELDS,
];
