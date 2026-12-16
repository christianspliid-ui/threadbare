/**
 * The Martyr's own thread: the door, and who holds the rope.
 *
 * Her opening scene (`CO-MARTYR`) has one voice left at the top of the burning shrine's
 * stairs, and her apprentice Dov crying with both hands on her sleeve. She goes back
 * toward the fire (pole a), or she stays out and listens until the voice stops (pole b).
 *
 * - Went back: `on_dovs_rope` (a mill is burning and Dov will only let her in on a rope
 *   he holds), then `his_turn` (Dov goes in himself, and she has to stay out and hold).
 * - Stayed out: `how_long_he_called` (the dead man's daughter, Signe Aldous, asks what
 *   she heard), then `the_third_name` (the rebuilt shrine is to be dedicated to the two
 *   she saved, and she has never spoken of the third).
 *
 * The half-measure (she got as far as the stairs and talked him down, both of them
 * burned) goes the first way, so those scenes never say whether the fourth trip brought
 * anybody out. Shape: `first-thread-shared.ts`.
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

export const MARTYR_ON_DOVS_ROPE_ID = 'first.martyr.on_dovs_rope';
export const MARTYR_HIS_TURN_ID = 'first.martyr.his_turn';
export const MARTYR_HOW_LONG_HE_CALLED_ID = 'first.martyr.how_long_he_called';
export const MARTYR_THE_THIRD_NAME_ID = 'first.martyr.the_third_name';

/** Coming back when a boy pulls, with somebody still inside. */
const ON_DOVS_ROPE_DIFFICULTY = 0.6;
/** Standing outside a fire with a rope in her hands. */
const HIS_TURN_DIFFICULTY = 0.65;
/** Telling a daughter the length of it. */
const HOW_LONG_HE_CALLED_DIFFICULTY = 0.55;
/** Speaking, at a feast held in her honour, of the thing she never speaks of. */
const THE_THIRD_NAME_DIFFICULTY = 0.55;

const dov = threadPerson('dov', 'Dov', 'civilian', 'her_apprentice');
const signe = threadPerson('signe', 'Signe Aldous', 'laborer', 'daughter_of_the_man_upstairs');

export const MARTYR_ON_DOVS_ROPE: UnifiedActionTemplate = threadScene({
  id: MARTYR_ON_DOVS_ROPE_ID,
  name: 'On Dov\'s Rope',
  reach: 'heart',
  difficulty: ON_DOVS_ROPE_DIFFICULTY,
  stakes: {
    goal: 'go in on his rope and come back when he pulls',
    risk: 'slip the rope and go in alone',
    won: 'went in on his rope and came back when he pulled',
    lost: 'slipped the rope and went in alone',
  },
  description: 'The mill is burning with the miller\'s boy inside. Dov has a rope in his hands, and says {name} goes in tied to it or not at all.',
  purposeLine: 'Come back when he pulls',
  cast: [dov],
  scene:
    'The mill is burning, and the miller\'s boy is somewhere in the loft. {name} is already at the door with a wet cloth over her mouth. ' +
    '{cast:dov} has got there first. He has a rope, and he has tied one end around the gatepost, and he is holding the other out to her with both hands. He is not crying this time. ' +
    'He says that she goes in on the rope, and that when he pulls twice she comes out, with the boy or without him. He says that otherwise he will stand in the doorway and she can knock him down. ' +
    'She has never in her life come out of a fire because somebody else decided it was time.',
  won: '{name} tied the rope round her waist. She found the boy at the foot of the loft ladder. She was reaching for the ladder to look for the cat he was crying about when the rope pulled twice, and she turned round, and came out.',
  lost: '{name} took the rope, went in, and untied it at the first beam. She brought the boy out, and went back for the cat. {cast:dov} hauled in a rope with nothing on the end of it.',
  dealTags: ['peril', 'might'],
  cards: [
    {
      id: 'martyr.a_good_knot',
      name: 'A Good Knot',
      sphere: 'matter',
      cost: 1,
      picture: 'generic.matter',
      effect: 'Swell the knot at her waist with the wet, so that it will not come loose for burned fingers in a hurry.',
      won: 'The knot would not give to one hand, and while she fought it the rope pulled, and she went with it.',
      lost: 'The knot was tight. She has untied worse in the dark.',
    },
    {
      id: 'martyr.two_pulls',
      name: 'Two Pulls',
      sphere: 'force',
      cost: 2,
      picture: 'generic.strength',
      effect: 'Put all the boy\'s weight into the rope when he pulls, so that it turns her bodily toward the door.',
      won: 'The rope swung her round to face the door, and facing it, she could see that he was right.',
      lost: 'The rope swung her round, and she leaned against it like a dog on a lead.',
    },
  ],
  told: {
    initiation: 'A mill is burning, and {name}\'s apprentice will only let her in on a rope he holds.',
    success: '{name} went into a burning mill on her apprentice\'s rope and came out when he pulled.',
    failure: '{name} untied her apprentice\'s rope inside a burning mill and went on alone.',
  },
  onWon: [
    threadBond('dov', true),
    { kind: 'reputation_tally', key: 'heart.positive', delta: 1 },
    threadSeed(MARTYR_HIS_TURN_ID, THREAD_CLOSE_DELAY_TICKS, 'She came out of a fire because her apprentice pulled the rope. He has been practising the knot, and watching how she goes in.'),
    threadEvent('{name} brought the miller\'s boy out of the burning mill on a rope {cast:dov} held, and came out when he pulled.'),
  ],
  onLost: [
    threadBond('dov', false),
    threadMark('betrayal', 'Untied the rope her apprentice asked her to wear into the fire'),
    threadSeed(MARTYR_HIS_TURN_ID, THREAD_CLOSE_DELAY_TICKS, 'She untied the rope. Her apprentice has stopped asking her to be careful, and started watching how she goes in.'),
    threadEvent('{cast:dov} pulled an empty rope out of the burning mill. {name} came out later, by the other door, with a cat.'),
  ],
  wonEnding: {
    overview:
      'The mill loft came down not long after. The cat got out by itself, as cats do. ' +
      '{cast:dov} coiled the rope very carefully and did not say anything. His hands were shaking so much that he had to do it twice. ' +
      'She has come out of a fire with time to spare. She did not know there was such a thing. She has told him to keep the rope.',
    changes: [
      personChange(
        'martyr_rope_won_dov', 'dov', 'keep the rope',
        '{cast:dov} is to keep the rope. He pulled, and she came, and he will hold her to it every time.',
        'gain',
      ),
      hookChange(
        'martyr_rope_won_time', 'Time To Spare', 'with time to spare',
        'She has come out of a fire with time to spare. Somebody else decided when, and she let him.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The boy is alive, and the cat, and {name}, with a new burn from wrist to elbow. The town has another story about her. ' +
      '{cast:dov} did not shout. He laid the rope down at her feet with the end she had untied on top, where she would see it. ' +
      'He has gone on being her apprentice. He has stopped asking her anything.',
    changes: [
      personChange(
        'martyr_rope_lost_dov', 'dov', 'stopped asking her anything',
        '{cast:dov} has stopped asking her anything. He held a rope for her, and she untied it.',
        'loss',
      ),
      hookChange(
        'martyr_rope_lost_burn', 'From Wrist To Elbow', 'another story about her',
        'The town has another story about her, and she has another burn. The door gets smaller each time, and she still goes through it alone.',
        'loss',
      ),
    ],
  },
});

export const MARTYR_HIS_TURN: UnifiedActionTemplate = threadScene({
  id: MARTYR_HIS_TURN_ID,
  name: 'His Turn',
  reach: 'heart',
  difficulty: HIS_TURN_DIFFICULTY,
  stakes: {
    goal: 'stay outside and hold the boy\'s rope',
    risk: 'drop the rope and go in after him',
    won: 'stayed outside and held the boy\'s rope',
    lost: 'dropped the rope and went in after him',
  },
  description: 'A house is burning on the lower lane. Dov has tied the rope round his own waist, and put the other end in {name}\'s burned hands.',
  purposeLine: 'Hold the rope',
  cast: [dov],
  scene:
    'A house on the lower lane is burning, with a grandmother in the back room. {name} reached for the wet cloth, and found that her hands would not close on it. The last burns have not healed. ' +
    '{cast:dov} has seen it. He has tied the rope round his own waist. He has put the other end in her hands, and wrapped it twice round her wrist, since her fingers will not grip. ' +
    'He says: two pulls, and I come out. He says: you taught me. Then he is through the door. ' +
    'She is standing in a lane, outside a fire, holding a rope. The rope is moving. She can hear him coughing. She has never once been the one who waits.',
  won: '{name} stood in the lane and paid the rope out, and counted. At sixty she pulled twice. Nothing came. She pulled twice more, with her whole back, and did not let go, and did not go in. {cast:dov} came out backwards, dragging a chair with an old woman in it.',
  lost: '{name} counted to twenty, and dropped the rope, and went in after him. She met him in the passage coming out. There was not room for two and a chair, and the lintel was coming down.',
  dealTags: ['presence', 'peril'],
  cards: [
    {
      id: 'martyr.count_for_her',
      name: 'Count For Her',
      sphere: 'time',
      cost: 1,
      picture: 'generic.luck',
      effect: 'Keep her count slow and even, so that sixty feels like sixty and not like a year.',
      won: 'The count stayed even in her head, and she got to sixty without her feet moving.',
      lost: 'The count stayed even, and every number in it was too long.',
    },
    {
      id: 'martyr.feet_in_the_lane',
      name: 'Feet In The Lane',
      sphere: 'force',
      cost: 2,
      picture: 'generic.ward',
      effect: 'Root her where she stands, heavy as the gatepost, with the rope running through her.',
      won: 'She was the post the rope was tied to, and a post does not go indoors.',
      lost: 'She stood heavy for twenty breaths, and then she was running.',
    },
  ],
  told: {
    initiation: '{name}\'s apprentice has gone into a burning house on a rope, and she is holding the other end.',
    success: '{name} stayed out of a burning house and pulled her apprentice back on the rope.',
    failure: '{name} dropped her apprentice\'s rope and ran into the burning house after him.',
  },
  onWon: [
    threadBond('dov', true),
    { kind: 'reputation_tally', key: 'heart.positive', delta: 1 },
    threadEvent('{cast:dov} brought a grandmother out of a burning house on the lower lane. {name} held his rope and did not go in.'),
  ],
  onLost: [
    threadBond('dov', false),
    threadMark('debt', 'Let go of the rope her apprentice had trusted her to hold'),
    threadEvent('{name} dropped the rope and went into the fire after {cast:dov}. They got out, and he was burned getting past her.'),
  ],
  wonEnding: {
    overview:
      'The grandmother is alive, and furious about the chair. {cast:dov} has no eyebrows. He sat down in the lane and laughed until he was sick. ' +
      '{name}\'s wrist is cut to the bone where the rope ran. It is the only wound she has ever got from staying out. ' +
      'There are two of them now who can go in. It follows that one of them can always stay outside, holding on.',
    changes: [
      personChange(
        'martyr_turn_won_dov', 'dov', 'no eyebrows',
        '{cast:dov} has no eyebrows, and one rescue of his own. He went in because he knew who was holding the rope.',
        'gain',
      ),
      hookChange(
        'martyr_turn_won_two', 'Two Who Can Go In', 'one of them can always stay outside',
        'There are two now, so one of them can always stay outside. She has found that she can be that one.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'They all three got out, by luck and a window. {cast:dov} was burned across the shoulders, getting the chair past her in the passage. ' +
      'He said, when he could talk, that he had counted on the rope. He said it was all he had asked her for. ' +
      'She can go into a fire. She could not stand outside one for the length of sixty.',
    changes: [
      personChange(
        'martyr_turn_lost_dov', 'dov', 'counted on the rope',
        '{cast:dov} had counted on the rope. He is burned across the shoulders, and he will not tie himself to her again.',
        'loss',
      ),
      hookChange(
        'martyr_turn_lost_sixty', 'The Length Of Sixty', 'could not stand outside',
        'She could not stand outside a fire for the length of sixty. Whoever goes in beside her goes in without a rope.',
        'loss',
      ),
    ],
  },
});

export const MARTYR_HOW_LONG_HE_CALLED: UnifiedActionTemplate = threadScene({
  id: MARTYR_HOW_LONG_HE_CALLED_ID,
  name: 'How Long He Called',
  reach: 'heart',
  difficulty: HOW_LONG_HE_CALLED_DIFFICULTY,
  stakes: {
    goal: 'tell her how long he called, and what he said',
    risk: 'tell her that it was quick',
    won: 'told her how long he called, and what he said',
    lost: 'told her that it was quick',
  },
  description: 'The man at the top of the shrine stairs had a daughter. She has come to ask {name}, who was at the door, what she heard.',
  purposeLine: 'Tell her what she heard',
  cast: [signe],
  scene:
    'The voice at the top of the stairs belonged to an old man who swept the shrine and slept in its loft. Nobody in town had known his name. His daughter knows it. ' +
    '{cast:signe} has walked in from the hill farms, eleven days after. She has found {name} among the burned beams, where {name} is clearing the ground with her own hands. ' +
    'She does not ask why nobody went up. She has seen the stairs, or where they were. She asks what he said. She asks how long. ' +
    '{name} has never spoken of it. She stood at the door and heard every word, to the end, and it was not quick.',
  won: '{name} put down the beam and told her. She gave the words he called, as near as she had them, and for how long, and when they stopped. {cast:signe} sat down on the shrine step and heard all of it.',
  lost: '{name} told her that the smoke takes people before the fire does, and that he would not have known much. {cast:signe} thanked her. She said that she had been told there was a woman at the door the whole time.',
  dealTags: ['presence', 'social'],
  cards: [
    {
      id: 'martyr.his_words_back',
      name: 'His Words Back',
      sphere: 'time',
      cost: 1,
      picture: 'generic.memory',
      effect: 'Bring the old man\'s words back to her exactly, in order, so that she has them to give.',
      won: 'She had every word in order, and they were his daughter\'s to have.',
      lost: 'She had every word in order, and could not put them into another person.',
    },
    {
      id: 'martyr.ash_on_her_hands',
      name: 'Ash On Her Hands',
      sphere: 'entropy',
      cost: 2,
      picture: 'generic.decay',
      effect: 'Make the ash on her hands plain to her: she is standing in what is left of him.',
      won: 'She saw what was on her hands, and would not lie with it on them.',
      lost: 'She saw what was on her hands, and wiped them, and said the gentle thing.',
    },
  ],
  told: {
    initiation: 'The daughter of the man who died in the shrine fire has asked {name} what she heard at the door.',
    success: '{name} told the dead man\'s daughter everything he called from the stairs, and for how long.',
    failure: '{name} told the dead man\'s daughter that it was quick.',
  },
  onWon: [
    threadBond('signe', true),
    { kind: 'reputation_tally', key: 'heart.positive', delta: 1 },
    threadSeed(MARTYR_THE_THIRD_NAME_ID, THREAD_CLOSE_DELAY_TICKS, 'One person knows what was said on the shrine stairs. The town still tells it as two saved, and is planning a feast.'),
    threadEvent('{name} told {cast:signe} what her father called from the shrine stairs. It is the only time she has spoken of it.'),
  ],
  onLost: [
    threadBond('signe', false),
    threadMark('concealed_action', 'Told a dead man\'s daughter that it was quick'),
    threadSeed(MARTYR_THE_THIRD_NAME_ID, THREAD_CLOSE_DELAY_TICKS, 'The dead man\'s daughter was told it was quick, by the woman who heard all of it. The town is planning a feast.'),
    threadEvent('{cast:signe} asked {name} how her father died and was told that the smoke is merciful.'),
  ],
  wonEnding: {
    overview:
      '{cast:signe} said that he had called her name, then, in the middle. She had needed to know whether he would. ' +
      'She said she did not know whether she would have gone up those stairs, and that she would not ask it of a stranger. ' +
      'She stayed three days and carried beams. When she left she asked that his name be put somewhere on the new shrine, low down, where a sweeper would see it.',
    changes: [
      personChange(
        'martyr_long_won_signe', 'signe', 'stayed three days and carried beams',
        '{cast:signe} stayed three days and carried beams. She knows what {name} heard, and does not hold the stairs against her.',
        'gain',
      ),
      hookChange(
        'martyr_long_won_name', 'Low Down, Where A Sweeper Would See', 'his name be put somewhere',
        'She asked that his name be put somewhere on the new shrine. {name} knows it now, and has said what she heard aloud once.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:signe} went back to the hill farms the same day. She had come eleven days on foot for the truth, and she knew a kindness when she was handed one in its place. ' +
      '{name} went back to the beams. She still has every word he called, in order. ' +
      'There was one person alive to whom they belonged, and she has sent her home without them.',
    changes: [
      personChange(
        'martyr_long_lost_signe', 'signe', 'knew a kindness when she was handed one',
        '{cast:signe} knew a kindness when she was handed one in place of the truth. She will not come back to ask twice.',
        'loss',
      ),
      hookChange(
        'martyr_long_lost_words', 'Every Word, In Order', 'still has every word',
        'She still has every word he called, and nobody to give them to. She carries them alone, as she chose.',
        'loss',
      ),
    ],
  },
});

export const MARTYR_THE_THIRD_NAME: UnifiedActionTemplate = threadScene({
  id: MARTYR_THE_THIRD_NAME_ID,
  name: 'The Third Name',
  reach: 'heart',
  difficulty: THE_THIRD_NAME_DIFFICULTY,
  stakes: {
    goal: 'name the one she left, at the dedication',
    risk: 'let the town tell it as two saved',
    won: 'named the one she left, at the dedication',
    lost: 'let the town tell it as two saved',
  },
  description: 'The shrine is rebuilt, and the town will dedicate it to the two {name} carried out. Nobody means to mention the third.',
  purposeLine: 'Say there were three',
  cast: [dov, signe],
  scene:
    'The shrine is rebuilt. {name} laid most of it with her own hands, and the stairs are stone this time. Today the town dedicates it. ' +
    'There is a board by the door, carved with the names of the two she carried out. The headman will read them, and then her name, and everybody will cheer. The town calls what she did that night sense. ' +
    '{cast:dov} is beside her. He was at the door too. He has never asked her about it, and has never stopped watching her not speak of it. ' +
    '{cast:signe} has come in from the hill farms and is standing at the back, by herself. There is no third name on the board.',
  won: '{name} stopped the headman before the cheer. She said that there had been three in the shrine. She said the third man\'s name, and that she had stood at the door and heard him to the end, and that she would do the same again and was not proud of it.',
  lost: '{name} stood and was cheered. She looked at the board and not at the back of the crowd. {cast:dov} did not cheer. He looked at her the whole time.',
  dealTags: ['presence', 'social'],
  cards: [
    {
      id: 'martyr.the_blank_on_the_board',
      name: 'The Blank On The Board',
      sphere: 'mind',
      cost: 1,
      picture: 'generic.focus',
      effect: 'Draw her eye to the planed, empty wood under the second name, where a third would go.',
      won: 'She could see nothing but the empty wood, and had to say what belonged on it.',
      lost: 'She saw the empty wood, and thought that a board can always be added to later.',
    },
    {
      id: 'martyr.quiet_the_square',
      name: 'Quiet The Square',
      sphere: 'spirit',
      cost: 2,
      picture: 'generic.crowd',
      effect: 'Lay a hush over the crowd in the breath before the cheer, the kind into which one voice can speak.',
      won: 'The square went quiet for a breath, and she used it.',
      lost: 'The square went quiet for a breath. Then somebody cheered, and it was over.',
    },
  ],
  told: {
    initiation: 'The rebuilt shrine is being dedicated to the two {name} saved, with no word of the man who died.',
    success: '{name} named the man she could not save at the shrine\'s dedication, in front of the whole town.',
    failure: '{name} let the shrine be dedicated to the two she saved and said nothing of the third.',
  },
  onWon: [
    threadBond('dov', true),
    threadBond('signe', true),
    { kind: 'reputation_tally', key: 'heart.positive', delta: 1 },
    threadEvent('At the shrine\'s dedication {name} said that three had been inside, and named the one she left.'),
  ],
  onLost: [
    threadBond('dov', false),
    threadMark('concealed_action', 'Let the shrine be dedicated without the name of the man who died in it'),
    threadEvent('The new shrine was dedicated to two saved. {cast:signe} stood at the back, and left before the feast.'),
  ],
  wonEnding: {
    overview:
      'Nobody cheered, which was right. The headman had the carver fetched, and the third name was cut that afternoon, low down, with the town watching. ' +
      '{cast:signe} came forward and put her hand on it. ' +
      '{cast:dov} said on the way home that he had waited the whole of the building to hear her say it. He said he could stop being afraid now of what she would do at the next fire, in either direction.',
    changes: [
      personChange(
        'martyr_third_won_dov', 'dov', 'stop being afraid',
        '{cast:dov} can stop being afraid of what she will do at the next fire. She has said it aloud, and he was there.',
        'gain',
      ),
      personChange(
        'martyr_third_won_signe', 'signe', 'put her hand on it',
        '{cast:signe} put her hand on it: her father\'s name, cut low on the board. She will come down from the hill farms every year.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The feast went on until dark. {name} left early, and sat on the stone stairs, which go up to a loft where nobody sleeps. ' +
      '{cast:dov} found her there. He asked her, at last, straight out, what she had heard that night. She said it was late. ' +
      'The board has two names on it, and room.',
    changes: [
      personChange(
        'martyr_third_lost_dov', 'dov', 'asked her, at last, straight out',
        '{cast:dov} asked her, at last, straight out, and was told it was late. He does not know who he is apprenticed to.',
        'loss',
      ),
      hookChange(
        'martyr_third_lost_board', 'Two Names, And Room', 'two names on it, and room',
        'The board has two names on it, and room. The town calls it sense, and she has let them.',
        'loss',
      ),
    ],
  },
});

export const FIRST_THREAD_MARTYR: readonly UnifiedActionTemplate[] = [
  MARTYR_ON_DOVS_ROPE,
  MARTYR_HIS_TURN,
  MARTYR_HOW_LONG_HE_CALLED,
  MARTYR_THE_THIRD_NAME,
];
