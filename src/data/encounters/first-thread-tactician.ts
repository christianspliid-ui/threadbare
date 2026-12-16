/**
 * The Officer's own thread: what her numbers were for.
 *
 * Her opening scene (`CO-TACTICIAN`) has two numbers on her table, three hundred at the
 * east gate the commander chose and forty at the north gate. She keeps them from the
 * general and stands in the first rank at the east gate (pole a), or her tally reaches
 * the general and the attack goes in at the north gate (pole b).
 *
 * - East gate: `the_tally_she_burned` (a sergeant of her own company, Harl Veck, asks
 *   whether she knew), then `the_commanders_game` (the commander, Aldous Crane, brings
 *   her the next battle to plan for him).
 * - North gate: `one_of_the_forty` (Harl Veck stood at the north gate and lived). Told,
 *   `the_names` (the widows are owed her signature). Either way `the_seventh_time`
 *   closes it: he makes her fight the gate from inside.
 *
 * The half-measure (an unsigned tally, the attack split) goes the second way, so those
 * scenes say her tally reached the general and never that she carried it. Shape:
 * `first-thread-shared.ts`.
 *
 * A season after `the_commanders_game`, whichever way it went: `her_own_hand` (east gate:
 * the general's adjutant, Isolde Marr, has worked out whose plans the commander carries,
 * and asks her to sign the next one and bring its number to the general herself).
 */

import type { UnifiedActionTemplate } from '../../types/unifiedAction';
import {
  THREAD_ANSWER_DELAY_TICKS,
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

export const TACTICIAN_THE_TALLY_SHE_BURNED_ID = 'first.tactician.the_tally_she_burned';
export const TACTICIAN_ONE_OF_THE_FORTY_ID = 'first.tactician.one_of_the_forty';
export const TACTICIAN_THE_NAMES_ID = 'first.tactician.the_names';
export const TACTICIAN_THE_COMMANDERS_GAME_ID = 'first.tactician.the_commanders_game';
export const TACTICIAN_THE_SEVENTH_TIME_ID = 'first.tactician.the_seventh_time';
export const TACTICIAN_HER_OWN_HAND_ID = 'first.tactician.her_own_hand';

/** Telling a man who buried her company that she knew the price. */
const TALLY_SHE_BURNED_DIFFICULTY = 0.5;
/** Saying yes to a man she counted as dead. */
const ONE_OF_THE_FORTY_DIFFICULTY = 0.5;
/** Signing away a commission in one line. */
const THE_NAMES_DIFFICULTY = 0.5;
/** Working past the first plan that wins. */
const COMMANDERS_GAME_DIFFICULTY = 0.55;
/** Seeing her own battle from the place she never stood. */
const SEVENTH_TIME_DIFFICULTY = 0.5;
/** Putting a number in front of the one man she once kept it from. */
const HER_OWN_HAND_DIFFICULTY = 0.55;

const harl = threadPerson('harl', 'Harl Veck', 'soldier', 'sergeant_from_the_gate');
const crane = threadPerson('crane', 'Aldous Crane', 'commander', 'her_commander');
const marr = threadPerson('marr', 'Isolde Marr', 'commander', 'adjutant_to_the_general');

const SEED_THE_SEVENTH_TIME = (seedLabel: string) =>
  threadSeed(TACTICIAN_THE_SEVENTH_TIME_ID, THREAD_CLOSE_DELAY_TICKS, seedLabel);

export const TACTICIAN_THE_TALLY_SHE_BURNED: UnifiedActionTemplate = threadScene({
  id: TACTICIAN_THE_TALLY_SHE_BURNED_ID,
  name: 'The Tally She Burned',
  reach: 'heart',
  difficulty: TALLY_SHE_BURNED_DIFFICULTY,
  stakes: {
    goal: 'tell the sergeant she knew the cost beforehand',
    risk: 'tell the sergeant nobody could have known',
    won: 'told the sergeant she knew the cost beforehand',
    lost: 'told the sergeant nobody could have known',
  },
  description: 'A sergeant of {name}\'s own company has heard there was a tally before the east gate, and another gate.',
  purposeLine: 'Answer the sergeant',
  cast: [harl],
  scene:
    'The attack went in at the east gate, where the commander wanted it. {name} had fought it on the table first. ' +
    'She knew the number beside that gate, and the much smaller number beside the north gate, and the general never saw either. ' +
    '{cast:harl} was a sergeant in her company at the east gate. He buried a good part of it. ' +
    'Since then a clerk has told him that there was a tally, and that there was another gate. ' +
    'He has come to ask her one thing: whether she knew.',
  won: '{name} said yes. She told him both numbers, and that she kept them from the general so that her commander would not be shamed. {cast:harl} asked her to say the smaller number again.',
  lost: '{name} said that nobody can know what a gate will cost. {cast:harl} said that was what he had always believed, and that he would like to go on believing it.',
  dealTags: ['presence', 'insight'],
  cards: [
    {
      id: 'tactician.the_smell_of_the_wax',
      name: 'The Smell Of The Wax',
      sphere: 'time',
      cost: 1,
      picture: 'generic.memory',
      effect: 'Give her back the night at the table: the wax, the two numbers, and her own hand closing the tally.',
      won: 'She smelled the wax, and could not say she had not known.',
      lost: 'She smelled the wax, and remembered also how sure the commander had sounded.',
    },
    {
      id: 'tactician.the_empty_places',
      name: 'The Empty Places',
      sphere: 'spirit',
      cost: 2,
      picture: 'generic.oath',
      effect: 'Let her see her company as it stands now, with the gaps where the files used to close.',
      won: 'She saw the gaps in the files, and each one was a man the north gate would not have cost.',
      lost: 'She saw the gaps in the files and began to count them, which was easier than answering.',
    },
  ],
  told: {
    initiation: 'A sergeant of {name}\'s own company has asked whether she knew what the east gate would cost.',
    success: '{name} told a sergeant of her company that she knew what the east gate would cost, and what the north gate would have.',
    failure: '{name} told a sergeant of her company that nobody could have known what the east gate would cost.',
  },
  onWon: [
    threadBond('harl', true),
    threadSeed(TACTICIAN_THE_COMMANDERS_GAME_ID, THREAD_CLOSE_DELAY_TICKS, 'The commander has been given the next campaign on the strength of the east gate. He cannot plan it.'),
    threadEvent('{cast:harl}, a sergeant who buried half a company at the east gate, has learned from {name} that she knew the price beforehand.'),
  ],
  onLost: [
    threadBond('harl', false),
    threadMark('concealed_action', 'Told a sergeant of her own company that nobody could have known the cost'),
    threadSeed(TACTICIAN_THE_COMMANDERS_GAME_ID, THREAD_CLOSE_DELAY_TICKS, 'The commander has been given the next campaign on the strength of the east gate. He cannot plan it.'),
    threadEvent('{name} told a sergeant of her own company that the cost of the east gate could not have been known.'),
  ],
  wonEnding: {
    overview:
      '{cast:harl} did not raise his voice. He knew where she had stood that day. It was not what he had asked. ' +
      'He asked what loyalty to that commander had bought, and she had no figure for it. ' +
      'He said he would not tell the company. They had followed her into that gate, and it would be a poor thing to take from them now. ' +
      'He said she should plan the next one as if he were reading over her shoulder.',
    changes: [
      personChange(
        'tactician_tally_won_harl', 'harl', 'will not tell the company',
        '{cast:harl} will not tell the company. He knows both numbers, and that she said them to his face.',
        'mixed',
      ),
      hookChange(
        'tactician_tally_won_shoulder', 'Over Her Shoulder', 'the next table',
        'One sergeant means to read over her shoulder at the next table she plans on.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:harl} thanked her and said it was a comfort. ' +
      'Then he said the clerk had been very sure about the tally, that clerks talk, and that he hoped for her sake nobody else in the company went asking. ' +
      'He did not salute when he left. He had always saluted.',
    changes: [
      personChange(
        'tactician_tally_lost_harl', 'harl', 'did not salute',
        '{cast:harl} did not salute. He was given a comfort and knows what it was.',
        'loss',
      ),
      hookChange(
        'tactician_tally_lost_clerk', 'A Clerk Who Talks', 'another gate',
        'A clerk is telling people there was a tally and another gate. The next one to ask may not ask her first.',
        'loss',
      ),
    ],
  },
});

export const TACTICIAN_ONE_OF_THE_FORTY: UnifiedActionTemplate = threadScene({
  id: TACTICIAN_ONE_OF_THE_FORTY_ID,
  name: 'One Of The Forty',
  reach: 'iron',
  difficulty: ONE_OF_THE_FORTY_DIFFICULTY,
  stakes: {
    goal: 'tell the sergeant what her number meant',
    risk: 'hide behind the general\'s name on the order',
    won: 'told the sergeant what her number meant',
    lost: 'hid behind the general\'s name on the order',
  },
  description: 'A sergeant from the north gate has found {name}. He has the paper with her number on it.',
  purposeLine: 'Answer the sergeant',
  cast: [harl],
  scene:
    '{name}\'s tally reached the general, and the attack went in at the north gate, the way she had fought it on the sand table. The city fell. ' +
    '{cast:harl} was a sergeant at the north gate. He has the tally, in her hand. Beside the east gate it says three hundred, and beside the north gate it says forty. ' +
    'Thirty-nine died there. He has worked out that he is the difference. ' +
    'He is not angry, or not yet. He puts the paper down and asks whether, when she wrote that number, he was one of the forty.',
  won: '{name} said yes. The plan needed forty to hold that gate until the flank closed, and she knew which company would be sent. {cast:harl} nodded slowly.',
  lost: '{name} said the order was the general\'s, which it was. {cast:harl} looked at her handwriting for a while, and then folded it away.',
  dealTags: ['presence', 'insight'],
  cards: [
    {
      id: 'tactician.the_paper_between_them',
      name: 'Hold Her Eyes On The Paper',
      sphere: 'mind',
      cost: 1,
      picture: 'generic.focus',
      effect: 'Keep her eyes on her own handwriting, so she cannot talk about the number as if someone else wrote it.',
      won: 'She read the number in her own hand, and could not call it anyone else\'s.',
      lost: 'She read the number in her own hand, and thought of the general\'s seal on the order, and chose the seal.',
    },
    {
      id: 'tactician.one_face_at_the_gate',
      name: 'Give Her One Face',
      sphere: 'spirit',
      cost: 2,
      picture: 'generic.memory',
      effect: 'Turn one of the forty marks on her table into the man sitting in front of her.',
      won: 'For a breath she saw him at the gate, where she had only ever seen a number.',
      lost: 'For a breath she saw him at the gate, and counted him, out of habit.',
    },
  ],
  told: {
    initiation: 'A sergeant who lived through the north gate has found {name}, with her count of the dead in his hand.',
    success: '{name} told a sergeant from the north gate that she had counted him among the dead, and why.',
    failure: '{name} told a sergeant from the north gate that the order was the general\'s.',
  },
  onWon: [
    threadBond('harl', true),
    threadSeed(
      TACTICIAN_THE_NAMES_ID,
      THREAD_ANSWER_DELAY_TICKS,
      'A sergeant from the north gate knows who counted the dead before the battle. He is deciding what the count is good for.',
    ),
    threadEvent('{cast:harl}, a sergeant who lived through the north gate, has learned from {name} that his death was in the plan.'),
  ],
  onLost: [
    threadBond('harl', false),
    threadMark('concealed_action', 'Disowned her own count of the dead to a man who was in it'),
    threadSeed(
      TACTICIAN_THE_SEVENTH_TIME_ID,
      THREAD_CLOSE_DELAY_TICKS,
      'The garrison has started teaching the officer\'s battle. A sergeant from the north gate drills it.',
    ),
    threadEvent('{name} told a sergeant from the north gate that the forty were the general\'s to answer for.'),
  ],
  wonEnding: {
    overview:
      '{cast:harl} asked whether she had known their names. She said she had made a point of not learning them. He said that was honest, at least. ' +
      'Then he told her nine of the names, the ones from his own file, and made her say each one back. ' +
      'He kept the paper. He said a number like that, written down beforehand, might turn out to be worth something to somebody.',
    changes: [
      personChange(
        'tactician_forty_won_harl', 'harl', 'kept the paper',
        '{cast:harl} kept the paper with her number on it. He knows it was hers, and that she said so.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:harl} said the general had never seen the north gate, and that somebody who had seen it wrote that number. He said it without heat. ' +
      'He left the question where it was and took the tally with him. ' +
      'It is in her hand. He can show it to anyone who asks who chose which gate.',
    changes: [
      personChange(
        'tactician_forty_lost_harl', 'harl', 'did not believe her',
        '{cast:harl} did not believe her. He still has the paper, in her hand.',
        'loss',
      ),
      hookChange(
        'tactician_forty_lost_tally', 'A Tally In Her Hand', 'in her hand',
        'A sergeant who was meant to die at the north gate carries the tally, in her hand. He has not decided who to show it to.',
        'loss',
      ),
    ],
  },
});

export const TACTICIAN_THE_NAMES: UnifiedActionTemplate = threadScene({
  id: TACTICIAN_THE_NAMES_ID,
  name: 'The Names',
  reach: 'heart',
  difficulty: THE_NAMES_DIFFICULTY,
  stakes: {
    goal: 'sign that the deaths at the north gate were planned',
    risk: 'redraft the statement until it is never signed',
    won: 'signed that the deaths at the north gate were planned',
    lost: 'redrafted the statement until it was never signed',
  },
  description: 'The north gate has been reported as lost to disorder, so its widows get nothing. {name}\'s number proves otherwise.',
  purposeLine: 'Put her name to it',
  cast: [harl],
  scene:
    '{cast:harl} is back, with a roll of thirty-nine names. ' +
    'The general\'s report gives the north gate as lost to disorder in the ranks. A man who dies in disorder dies at his own risk, and his widow is owed nothing. ' +
    'A man who dies holding a gate he was ordered to hold is owed a pension. Her tally says forty, written the night before. ' +
    '{cast:harl} has had a clerk draw up one line for her to sign: that the losses at the north gate were foreseen and intended. ' +
    'He says plainly that it will end her commission. The general does not keep officers who put that in writing.',
  won: '{name} read the line once and signed it. She wrote her rank under her name, since she would not be using it again. {cast:harl} sanded the ink himself.',
  lost: '{name} said the line was imprecise, and rewrote it. Then again. By the sixth draft it was exact, and four pages, and she had not signed any of them.',
  dealTags: ['presence', 'lore'],
  cards: [
    {
      id: 'tactician.the_first_draft',
      name: 'Hold Her To One Line',
      sphere: 'time',
      cost: 1,
      picture: 'generic.focus',
      effect: 'Stop the second draft before it starts. The first line is true enough to sign.',
      won: 'Her pen went to correct the line, and stopped, and signed under it.',
      lost: 'Her pen stopped for a breath, and then she turned the page over and began again.',
    },
    {
      id: 'tactician.read_her_the_roll',
      name: 'Read Her The Roll',
      sphere: 'spirit',
      cost: 2,
      picture: 'generic.oath',
      effect: 'Let her hear the thirty-nine names in the sergeant\'s voice, one after another, while the pen is in her hand.',
      won: 'She heard the roll to the end, and signed before the last name faded.',
      lost: 'She heard the roll to the end, and wanted the statement to be worthy of it, and began to improve it.',
    },
  ],
  told: {
    initiation: 'The widows of the north gate will get nothing unless {name} signs that she planned the deaths there.',
    success: '{name} signed that the deaths at the north gate were planned, and lost her commission for it.',
    failure: '{name} could not make the statement exact enough to sign, and the widows of the north gate got nothing.',
  },
  onWon: [
    threadBond('harl', true),
    { kind: 'reputation_tally', key: 'heart.positive', delta: 1 },
    SEED_THE_SEVENTH_TIME('The officer signed for the north gate and lost her commission. The garrison has started teaching her battle.'),
    threadEvent('{name} signed that thirty-nine deaths at the north gate were foreseen and intended. The widows will be paid. She is no longer an officer.'),
  ],
  onLost: [
    threadBond('harl', false),
    threadMark('debt', 'Thirty-nine widows are owed a signature she did not give'),
    SEED_THE_SEVENTH_TIME('The officer kept her commission and did not sign for the north gate. The garrison has started teaching her battle.'),
    threadEvent('The north gate stays on the record as lost to disorder. {cast:harl} left {name} with six unsigned drafts.'),
  ],
  wonEnding: {
    overview:
      'The general had her struck from the list within the month, for conduct. He could not dispute the tally, since he had fought the battle by it. ' +
      'The pensions were granted. {cast:harl} says the widows do not thank her, and that she should not expect them to. ' +
      'She is not an officer now. She still counts things. It is harder to stop than the rank was.',
    changes: [
      personChange(
        'tactician_names_won_harl', 'harl', 'got the pensions',
        '{cast:harl} got the pensions for his file\'s widows with her signature. He does not say he forgives her.',
        'gain',
      ),
      hookChange(
        'tactician_names_won_commission', 'No Longer An Officer', 'struck from the list',
        '{name} was struck from the list for signing. The battle is still taught as the general\'s.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:harl} waited two days. On the third he took the one-line statement back, unsigned, and left her the six drafts. ' +
      'He said all six were more accurate than his, and that an accurate thing nobody signs is worth the same as a wrong one. ' +
      'She has her commission. The gate was lost to disorder. It says so on the roll.',
    changes: [
      personChange(
        'tactician_names_lost_harl', 'harl', 'took the statement back',
        '{cast:harl} took the statement back unsigned. He is going to the widows with nothing.',
        'loss',
      ),
      hookChange(
        'tactician_names_lost_roll', 'Lost To Disorder', 'on the roll',
        'Thirty-nine men are on the roll as lost to disorder. {name} holds six exact accounts of why that is false.',
        'loss',
      ),
    ],
  },
});

export const TACTICIAN_THE_COMMANDERS_GAME: UnifiedActionTemplate = threadScene({
  id: TACTICIAN_THE_COMMANDERS_GAME_ID,
  name: 'The Commander\'s Game',
  reach: 'eye',
  difficulty: COMMANDERS_GAME_DIFFICULTY,
  stakes: {
    goal: 'find the crossing that costs fewer men',
    risk: 'hand the commander the first plan that wins',
    won: 'found the crossing that cost fewer men',
    lost: 'handed the commander the first plan that won',
  },
  description: 'The commander who called {name}\'s table a game has another battle to fight, and has brought the table.',
  purposeLine: 'Look past the first answer',
  cast: [crane, harl],
  scene:
    '{cast:crane} has come himself, with a sand table in a cart. He has been given the river campaign on the strength of the east gate, and he cannot plan it. ' +
    'He does not say so, and he does not laugh at the table any more. He says he thought she might enjoy a game. ' +
    'It is a river crossing. {name} sees the answer before he has finished laying out the blocks: straight over the ford at dawn, and the number beside the ford is sixty. ' +
    'There may be a second answer. It would take all night to find, and he is already smiling at the first.',
  won: '{name} worked until the lamp went out, and found it: upstream, a day slower, eleven men. {cast:crane} said it lacked dash. He took it, because it was the only one she would give him.',
  lost: '{name} showed him the ford, since it wins. {cast:crane} clapped his hands once. She wrote sixty beside it, out of habit, and he did not look at the number.',
  dealTags: ['insight', 'lore'],
  cards: [
    {
      id: 'tactician.cloud_the_ford',
      name: 'Cloud The Ford',
      sphere: 'entropy',
      cost: 1,
      picture: 'generic.dark',
      effect: 'Make the obvious crossing hard to look at, so her eye has to go somewhere else on the table.',
      won: 'The ford blurred on the table, and her eye went upstream.',
      lost: 'The ford blurred, and she rubbed her eyes and looked at it harder.',
    },
    {
      id: 'tactician.lengthen_the_night',
      name: 'Lengthen The Night',
      sphere: 'time',
      cost: 2,
      picture: 'generic.light',
      effect: 'Give her lamp another hour, and her another hour of wanting to use it.',
      won: 'The lamp burned an hour longer than its oil, and the upstream crossing was in that hour.',
      lost: 'The lamp burned an hour longer than its oil. She spent the hour making the ford plan tidier.',
    },
  ],
  told: {
    initiation: 'The commander who called {name}\'s table a game has brought her another battle to plan for him.',
    success: '{name} found her commander a river crossing that costs eleven men where the obvious one cost sixty.',
    failure: '{name} gave her commander the first river crossing that wins, with sixty written beside it.',
  },
  onWon: [
    threadSeed(TACTICIAN_HER_OWN_HAND_ID, THREAD_AFTER_DELAY_TICKS, "Somebody on the general's staff has noticed that the commander's plans come with the losses already written beside them."),
    { kind: 'reputation_tally', key: 'eye.positive', delta: 1 },
    threadEvent('{cast:crane} crossed the river a day late and lost eleven men. The plan was {name}\'s, and so was the number.'),
  ],
  onLost: [
    threadSeed(TACTICIAN_HER_OWN_HAND_ID, THREAD_AFTER_DELAY_TICKS, "Somebody on the general's staff has noticed that the commander's plans are written in two hands."),
    threadMark('debt', 'Sixty at the ford, for want of one night\'s work'),
    threadEvent('{cast:crane} took the ford at dawn and won. Sixty men died in the water, as written.'),
  ],
  wonEnding: {
    overview:
      'The crossing went upstream, a day late, and cost eleven. {cast:crane} was praised for his patience, which is a new thing to praise him for. ' +
      'He has not thanked her. He has sent the sand table back with a note asking if she would care for another game. ' +
      '{cast:harl} heard the number from a man who was there. He sent no note. He sent a scrap with two numbers on it, sixty crossed out and eleven written under it, and a question mark.',
    changes: [
      personChange(
        'tactician_game_won_crane', 'crane', 'another game',
        '{cast:crane} wants another game. He has learned that she will only give him the plan she chooses.',
        'mixed',
      ),
      personChange(
        'tactician_game_won_harl', 'harl', 'a question mark',
        '{cast:harl} has heard what the river cost. He sent her the two numbers and a question mark.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The ford was taken at dawn. It worked exactly, and sixty men went into the water and did not come out, exactly. ' +
      '{cast:crane} has been given a third command. ' +
      '{name} has the table still. Twice since then she has set out the river and looked upstream for an hour, to see whether there was anything there. There was.',
    changes: [
      hookChange(
        'tactician_game_lost_upstream', 'The Crossing Upstream', 'looked upstream',
        '{name} has looked upstream since, and found the crossing that would have cost eleven. Nobody has asked her for it.',
        'loss',
      ),
      personChange(
        'tactician_game_lost_crane', 'crane', 'a third command',
        '{cast:crane} has a third command and no plan for it. He knows where plans come from.',
        'loss',
      ),
    ],
  },
});

export const TACTICIAN_THE_SEVENTH_TIME: UnifiedActionTemplate = threadScene({
  id: TACTICIAN_THE_SEVENTH_TIME_ID,
  name: 'The Seventh Time',
  reach: 'iron',
  difficulty: SEVENTH_TIME_DIFFICULTY,
  stakes: {
    goal: 'hold the north gate from the inside, on the table',
    risk: 'prove her own count right a seventh time',
    won: 'held the north gate from the inside, on the table',
    lost: 'proved her own count right a seventh time',
  },
  description: 'The sergeant from the north gate has set up {name}\'s battle on a sand table. This time she commands the gate.',
  purposeLine: 'Fight it from the gate',
  cast: [harl],
  scene:
    'The garrison teaches her battle now. Young officers fight it on the sand table and win it her way, and write forty beside the north gate, because that is the answer. ' +
    '{cast:harl} drills them. He has started making them fight it a seventh time, from inside the gate, and none of them has liked it. ' +
    'He has brought the table to {name}. He sets out the blocks from memory and takes the attacking side himself. ' +
    'He gives her forty wooden pegs and the north gate, and tells her to hold it until the flank closes.',
  won: '{name} lost the gate twice. The third time she found the old sally port, which cannot be seen from above. Nineteen pegs were still standing when the flank closed.',
  lost: '{name} held the gate until the flank closed. It cost forty pegs, to the peg. She said the count had been right. {cast:harl} began packing the table.',
  dealTags: ['insight', 'might'],
  cards: [
    {
      id: 'tactician.put_her_at_the_gate',
      name: 'Stand Her In The Gate',
      sphere: 'mind',
      cost: 2,
      picture: 'generic.ward',
      effect: 'Shrink the table around her until she is looking out from the gate and not down on it.',
      won: 'She saw the gate from the height of a man standing in it, and there was a door in the wall behind her.',
      lost: 'She saw the gate from the height of a man standing in it, and then stood back up to her own height.',
    },
    {
      id: 'tactician.forget_the_answer',
      name: 'Take Away The Answer',
      sphere: 'entropy',
      cost: 1,
      picture: 'generic.decay',
      effect: 'Let the number forty slip out of her head for the length of one game.',
      won: 'She reached for the number and it was not there, so she had to look at the pegs.',
      lost: 'She reached for the number and it was not there. She worked it out again, and got forty.',
    },
  ],
  told: {
    initiation: 'The sergeant from the north gate has set {name} to fight her own battle again, from inside the gate.',
    success: '{name} fought her own battle from inside the north gate, and found a way to hold it at half the cost.',
    failure: '{name} fought her own battle from inside the north gate, and proved her count right.',
  },
  onWon: [
    threadBond('harl', true),
    { kind: 'reputation_tally', key: 'iron.positive', delta: 1 },
    threadEvent('The garrison\'s young officers now write nineteen beside the north gate. {name} found the number, on {cast:harl}\'s table.'),
  ],
  onLost: [
    threadBond('harl', false),
    threadMark('reputation_note', 'Fought the north gate a seventh time and changed nothing'),
    threadEvent('{name} fought the north gate again on a sand table, and wrote forty beside it again.'),
  ],
  wonEnding: {
    overview:
      '{cast:harl} looked at the nineteen pegs for a long time. Then he asked, quite gently, why she had not looked for the sally port the first six times. ' +
      'She said that from above there had been no reason to. The plan won. ' +
      'He is taking the new number back to the garrison. He said the young ones will hate it: it is harder to remember than forty, and it has a door in it.',
    changes: [
      personChange(
        'tactician_seventh_won_harl', 'harl', 'the new number',
        '{cast:harl} is taking the new number back to the garrison. Twenty-one men is the difference, and he has decided to count that in her favour.',
        'gain',
      ),
      hookChange(
        'tactician_seventh_won_door', 'A Battle With A Door In It', 'from inside the gate',
        'The garrison now teaches the north gate from inside the gate. The lesson has her name on it, and the general\'s on the old one.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:harl} put the pegs back in their bag, forty of them. He said he had hoped she would find something. He had tried himself for a year and was not clever enough. ' +
      'She said there was nothing to find. The count was right. ' +
      'He said it probably was. He said that was not what he had asked her to look for.',
    changes: [
      personChange(
        'tactician_seventh_lost_harl', 'harl', 'hoped she would find something',
        '{cast:harl} hoped she would find something. He has stopped bringing her the table.',
        'loss',
      ),
      hookChange(
        'tactician_seventh_lost_forty', 'Forty, Again', 'still write forty',
        'The young officers still write forty beside the north gate. It is still the answer. There may be a sally port nobody has looked for.',
        'loss',
      ),
    ],
  },
});

export const TACTICIAN_HER_OWN_HAND: UnifiedActionTemplate = threadScene({
  id: TACTICIAN_HER_OWN_HAND_ID,
  name: 'Her Own Hand',
  reach: 'eye',
  difficulty: HER_OWN_HAND_DIFFICULTY,
  stakes: {
    goal: 'sign the plan and take its number to the general',
    risk: 'pass the plan up through the commander, unsigned',
    won: 'signed the plan and took its number to the general',
    lost: 'passed the plan up through the commander, unsigned',
  },
  description: 'The general\'s adjutant knows whose plans the commander has been carrying. She has asked {name} to sign the next one herself.',
  purposeLine: 'Sign it',
  cast: [marr, crane, harl],
  scene:
    '{cast:marr} is the general\'s adjutant, and she reads everything twice. She has noticed that {cast:crane}\'s plans arrive in two hands: his signature, and somebody else\'s arithmetic. She has found the somebody. ' +
    'There is a third campaign. The hill forts, in winter. {cast:marr} has put the maps on the table and asked for a plan, and she has asked for it in a particular way: signed by the officer who made it, with the losses written beside each choice, carried to the general by that officer in person. ' +
    '{name} kept two numbers from the general once, at the east gate, and stood in the first rank instead. {cast:harl} buried what that cost. ' +
    '{cast:crane} is waiting outside. He has said, warmly, that he would be glad to carry it up for her, as always, and that there is no need for her to be troubled with the staff.',
  won: '{name} signed it, and wrote the number beside each of the three routes, and carried it up. She stood in front of the general while he read the largest number, and did not explain it away. He read for a long time and chose the smallest.',
  lost: '{name} gave it to {cast:crane} unsigned. He copied it fair, leaving out the column of numbers, since the general dislikes clutter. {cast:marr} watched him carry it past her desk.',
  dealTags: ['insight', 'presence'],
  cards: [
    {
      id: 'tactician.the_column_of_numbers',
      name: 'The Column Of Numbers',
      sphere: 'mind',
      cost: 1,
      picture: 'generic.focus',
      effect: 'Make the column of losses the darkest ink on the page, so that her eye cannot leave it.',
      won: 'The numbers stood out black. A plan without them was a different plan. She signed under the column.',
      lost: 'The numbers stood out black. She thought how the general\'s face would look, reading them, with her in the room.',
    },
    {
      id: 'tactician.the_first_rank',
      name: 'The First Rank',
      sphere: 'force',
      cost: 2,
      picture: 'generic.strength',
      effect: 'Give her the nerve she found in the first rank at the east gate, for use on a staircase.',
      won: 'She had walked up to a gate with three hundred. A general\'s stairs were shorter.',
      lost: 'She had walked up to a gate with three hundred. That had only wanted courage. This wanted her to be answerable.',
    },
  ],
  told: {
    initiation: 'The general\'s adjutant has asked {name} to sign her own plan for the hill forts and carry its cost to the general.',
    success: '{name} signed her plan for the hill forts and put its losses in front of the general herself.',
    failure: '{name} let her commander carry her plan for the hill forts to the general, unsigned and without its numbers.',
  },
  onWon: [
    threadBond('marr', true),
    threadBond('harl', true),
    { kind: 'bond_change', withAgentId: '$cast:crane', sentimentDelta: THREAD_BOND_LOSS, trustDelta: THREAD_BOND_LOSS },
    { kind: 'reputation_tally', key: 'eye.positive', delta: 1 },
    threadEvent('{name} carried her own plan to the general, signed, with the cost of each route written beside it.'),
  ],
  onLost: [
    threadBond('marr', false),
    threadMark('concealed_action', 'Let her plan go to the general without her name or its numbers'),
    threadEvent('{cast:crane} carried the plan for the hill forts to the general in his own fair copy. The column of losses was left out.'),
  ],
  wonEnding: {
    overview:
      'The general chose the slow route, the one with the smallest number beside it. He said that nobody had ever shown him the price before the purchase. He did not sound grateful. He sounded like a man who would now have to be shown it every time. ' +
      '{cast:crane} keeps his command and has lost his planner. He has been heard to say that she was always ambitious. ' +
      '{cast:harl} is to take a company to the hill forts. He sent a scrap with one number on it, the small one, and under it: this I can bury.',
    changes: [
      personChange(
        'tactician_hand_won_marr', 'marr', 'shown it every time',
        '{cast:marr} will see that the general is shown it every time. Plans go up signed now, with their numbers.',
        'gain',
      ),
      personChange(
        'tactician_hand_won_harl', 'harl', 'this I can bury',
        '{cast:harl} sent back the small number, and under it: this I can bury. He will serve under a plan with her name on it.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The general liked the bold route. Without the column there was nothing to choose between them but dash, and {cast:crane} presented it very well. ' +
      'The hill forts fell in nine days. The number was the large one. It was the number she had written, on the page that stayed in her drawer. ' +
      '{cast:marr} came down to her quarters afterwards and asked for the drawer copy. She read it, standing, and put it in her own case. She said only that she would know where to look next time, and whom not to ask.',
    changes: [
      personChange(
        'tactician_hand_lost_marr', 'marr', 'whom not to ask',
        '{cast:marr} has the drawer copy and knows whom not to ask. The general\'s staff has written her down as a planner who will not sign.',
        'loss',
      ),
      hookChange(
        'tactician_hand_lost_drawer', 'The Page In Her Drawer', 'stayed in her drawer',
        'The page with the numbers stayed in her drawer. She kept a cost from the general twice, and the second time she was asked for it.',
        'loss',
      ),
    ],
  },
});

export const FIRST_THREAD_TACTICIAN: readonly UnifiedActionTemplate[] = [
  TACTICIAN_THE_TALLY_SHE_BURNED,
  TACTICIAN_ONE_OF_THE_FORTY,
  TACTICIAN_THE_NAMES,
  TACTICIAN_THE_COMMANDERS_GAME,
  TACTICIAN_THE_SEVENTH_TIME,
  TACTICIAN_HER_OWN_HAND,
];
