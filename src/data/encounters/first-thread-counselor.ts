/**
 * The Counselor's own thread: answers.
 *
 * Her opening scene (`CO-COUNSELOR`) has the king ask her straight out who on his council
 * is selling his plans. It is his brother, Duke Aurel. She says the name and the duke
 * leaves the city (pole a), or she asks the king a question and the duke stays at court
 * (pole b).
 *
 * - Named him: `a_second_answer` (the king, who has not sat a council since, asks her
 *   what to do about his brother), then `the_dukes_letter` (the duke writes to her and
 *   not to the king).
 * - Asked a question: `the_dukes_question` (the duke finds her alone and asks what she
 *   told his brother), then `asked_again` (a fort is lost, and the king asks her again
 *   with the duke in the room).
 *
 * The half-measure (she said there was a seller and would not name him) goes the second
 * way, so those scenes never say where the duke sits. Shape: `first-thread-shared.ts`.
 *
 * A season after either close: `the_princes_question` (named him: the king's son, Prince
 * Osmund, asks her why his uncle left, and the king has forbidden the subject) and
 * `at_the_river_fort` (asked a question: she is sent to the burial ground at the river
 * crossing, where a sergeant who lived, Mabyn Rook, asks who knew).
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

export const COUNSELOR_A_SECOND_ANSWER_ID = 'first.counselor.a_second_answer';
export const COUNSELOR_THE_DUKES_LETTER_ID = 'first.counselor.the_dukes_letter';
export const COUNSELOR_THE_DUKES_QUESTION_ID = 'first.counselor.the_dukes_question';
export const COUNSELOR_ASKED_AGAIN_ID = 'first.counselor.asked_again';
export const COUNSELOR_THE_PRINCES_QUESTION_ID = 'first.counselor.the_princes_question';
export const COUNSELOR_AT_THE_RIVER_FORT_ID = 'first.counselor.at_the_river_fort';

/** Giving advice she will be held to, about a man the king loves. */
const A_SECOND_ANSWER_DIFFICULTY = 0.5;
/** Handing over a letter that would have made her indispensable. */
const THE_DUKES_LETTER_DIFFICULTY = 0.55;
/** Plain speech to a duke, alone, in a corridor. */
const THE_DUKES_QUESTION_DIFFICULTY = 0.6;
/** Saying the name with the man standing there. */
const ASKED_AGAIN_DIFFICULTY = 0.6;
/** Answering a child plainly, against the king's wish and her own habit. */
const PRINCES_QUESTION_DIFFICULTY = 0.5;
/** Saying "a season" to people who are counting graves. */
const AT_THE_RIVER_FORT_DIFFICULTY = 0.6;

const edric = threadPerson('edric', 'King Edric', 'noble', 'the_king');
const aurel = threadPerson('aurel', 'Duke Aurel', 'noble', 'the_kings_brother');
const osmund = threadPerson('osmund', 'Prince Osmund', 'noble', 'the_kings_son');
const mabyn = threadPerson('mabyn', 'Mabyn Rook', 'soldier', 'sergeant_of_the_river_fort');

export const COUNSELOR_A_SECOND_ANSWER: UnifiedActionTemplate = threadScene({
  id: COUNSELOR_A_SECOND_ANSWER_ID,
  name: 'A Second Answer',
  reach: 'heart',
  difficulty: A_SECOND_ANSWER_DIFFICULTY,
  stakes: {
    goal: 'tell the king plainly what she would do',
    risk: 'hand the question back to him',
    won: 'told the king plainly what she would do',
    lost: 'handed the question back to him',
  },
  description: 'The king has not sat a council since {name} named his brother. He has sent for her alone, and he wants to know what to do about the duke.',
  purposeLine: 'Answer him again',
  cast: [edric],
  scene:
    '{cast:edric} has not sat a council since {name} said his brother\'s name. He has sent for her, alone, to a room with the shutters closed. ' +
    'His brother is three days\' ride away, in a border castle, with the plans in his head and friends on the far side. Half the court wants riders sent after him. The other half wants him written to and forgiven. ' +
    'The king asks her which. He does not ask what she thinks he ought to consider. He asks what she would do. ' +
    'She gave him one answer, and it cost him his brother. Every counsellor she ever admired would turn this one back into a question.',
  won: '{name} told him: send no riders, write no pardon, change every plan the duke ever saw, and let him sit in his castle knowing things that are no longer true. {cast:edric} was silent, and then asked for a pen.',
  lost: '{name} asked him what he thought his brother expected him to do. {cast:edric} looked at her for a long moment. He said that he had councillors enough to ask him questions.',
  dealTags: ['insight', 'presence'],
  cards: [
    {
      id: 'counselor.open_the_shutters',
      name: 'Open The Shutters',
      sphere: 'energy',
      cost: 1,
      picture: 'generic.light',
      effect: 'Push one shutter open, so that she is talking to a tired man in daylight and not to a throne in the dark.',
      won: 'In the light he was a man who had not slept, and she found she could tell him a plain thing.',
      lost: 'In the light he looked worse, and she was afraid to add to it.',
    },
    {
      id: 'counselor.the_first_answer',
      name: 'The First Answer',
      sphere: 'time',
      cost: 2,
      picture: 'generic.memory',
      effect: 'Bring back the moment after she said the name: the worst had happened, and she was still standing.',
      won: 'She remembered that she had answered once and lived, and so she answered twice.',
      lost: 'She remembered the look he gave her when she answered, and would not earn it twice.',
    },
  ],
  told: {
    initiation: 'The king has asked {name} what she would do about his brother the duke.',
    success: '{name} told the king plainly what to do about his brother, and he did it.',
    failure: '{name} answered the king\'s plain question about his brother with a question of her own.',
  },
  onWon: [
    threadBond('edric', true),
    { kind: 'reputation_tally', key: 'heart.positive', delta: 1 },
    threadSeed(COUNSELOR_THE_DUKES_LETTER_ID, THREAD_CLOSE_DELAY_TICKS, 'The king changed every plan his brother had seen. The duke, in his border castle, has worked out whose advice that was.'),
    threadEvent('{cast:edric} sat his council again and changed every plan on the table. The advice was {name}\'s.'),
  ],
  onLost: [
    threadBond('edric', false),
    threadMark('reputation_note', 'Named the king\'s brother, and then would not say what to do about him'),
    threadSeed(COUNSELOR_THE_DUKES_LETTER_ID, THREAD_CLOSE_DELAY_TICKS, 'The king sent riders after his brother on another man\'s advice. The duke, in his border castle, remembers who named him.'),
    threadEvent('{cast:edric} asked {name} for an answer about his brother and was given a question. He took the marshal\'s advice.'),
  ],
  wonEnding: {
    overview:
      '{cast:edric} sat a council the next morning for the first time, and changed everything on the table. He did not say whose advice it was. Everybody knew. ' +
      'He has not forgiven her for the name. He told her so. He said that he would rather have beside him somebody he had not forgiven than somebody who would not tell him. ' +
      'She is asked for answers now. It is a different trade, and she is learning it late.',
    changes: [
      personChange(
        'counselor_second_won_edric', 'edric', 'rather have beside him',
        '{cast:edric} would rather have beside him somebody he has not forgiven than somebody who would not tell him.',
        'gain',
      ),
      hookChange(
        'counselor_second_won_plans', 'Things No Longer True', 'changed everything on the table',
        'The king changed everything on the table. What the duke carried away with him is worth nothing now.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:edric} took the marshal\'s advice, since the marshal gave some. Riders went to the border. The duke was gone across it before they arrived, with everything he knew still true. ' +
      'She is still called to the council. She is asked what a thing might mean, and never what to do. ' +
      'She had one answer in her. The king has understood that, and is kind about it.',
    changes: [
      personChange(
        'counselor_second_lost_edric', 'edric', 'never what to do',
        '{cast:edric} asks her what a thing might mean, and never what to do. He has stopped expecting more.',
        'loss',
      ),
      hookChange(
        'counselor_second_lost_border', 'Across The Border', 'everything he knew still true',
        'The duke is across the border with everything he knew still true. The riders were the marshal\'s idea.',
        'loss',
      ),
    ],
  },
});

export const COUNSELOR_THE_DUKES_LETTER: UnifiedActionTemplate = threadScene({
  id: COUNSELOR_THE_DUKES_LETTER_ID,
  name: 'The Duke\'s Letter',
  reach: 'heart',
  difficulty: THE_DUKES_LETTER_DIFFICULTY,
  stakes: {
    goal: 'put the duke\'s letter in the king\'s hand',
    risk: 'keep the letter and answer it herself',
    won: 'put the duke\'s letter in the king\'s hand',
    lost: 'kept the letter and answered it herself',
  },
  description: 'The duke has written from the border, to {name} and not to the king. He is offering names, and he wants it kept between the two of them.',
  purposeLine: 'Give the king the letter',
  cast: [edric, aurel],
  scene:
    'A rider has brought {name} a letter, sealed with a plain seal, and waited to see it into her own hand. It is from {cast:aurel}. ' +
    'He writes that he was not the only seller on the council, only the one she caught. He will give her the other two names. In return she is to work on his brother, gently, with her questions, until a pardon seems like the king\'s own idea. ' +
    'He writes that she and he are the same kind of creature, and that it would be a waste for either of them to be honest about it. ' +
    'Two names. She could find them out quietly, and present them to {cast:edric} when the time was ripe, and be thought very wise.',
  won: '{name} carried the letter to {cast:edric} with the seal broken and nothing held back, and stood there while he read what his brother thought of them both.',
  lost: '{name} locked the letter in her desk and wrote a careful reply. It promised nothing and it asked, among other things, for the names.',
  dealTags: ['insight', 'social'],
  cards: [
    {
      id: 'counselor.the_same_kind',
      name: 'The Same Kind',
      sphere: 'mind',
      cost: 1,
      picture: 'generic.focus',
      effect: 'Make one line of the letter stand out from the page: the same kind of creature.',
      won: 'She read the line again, and wanted very much for it not to be true.',
      lost: 'She read the line again, and could not find the place where it was wrong.',
    },
    {
      id: 'counselor.wax_on_her_fingers',
      name: 'Wax On Her Fingers',
      sphere: 'matter',
      cost: 2,
      picture: 'generic.matter',
      effect: 'Leave the red of his seal on her fingers, so that it will not rub off until somebody has seen it.',
      won: 'The wax would not come off her fingers, and she went to the king while it still showed.',
      lost: 'The wax would not come off her fingers. She wore gloves to the council.',
    },
  ],
  told: {
    initiation: 'The duke has written to {name} in secret, offering the names of two more sellers on the council in return for her help.',
    success: '{name} gave the king his brother\'s secret letter, whole.',
    failure: '{name} kept the duke\'s secret letter and wrote back to him.',
  },
  onWon: [
    threadSeed(COUNSELOR_THE_PRINCES_QUESTION_ID, THREAD_AFTER_DELAY_TICKS, "The king's son is fourteen. Nobody will tell him why his uncle left the city."),
    threadBond('edric', true),
    threadBond('aurel', false),
    { kind: 'reputation_tally', key: 'heart.positive', delta: 1 },
    threadEvent('{name} put a secret letter from {cast:aurel} into {cast:edric}\'s hand. The king read it through twice.'),
  ],
  onLost: [
    threadSeed(COUNSELOR_THE_PRINCES_QUESTION_ID, THREAD_AFTER_DELAY_TICKS, "The king's son is fourteen. Nobody will tell him why his uncle left the city."),
    threadBond('aurel', true),
    threadMark('forbidden_contact', 'Writes in secret to the king\'s exiled brother'),
    threadEvent('A rider left the city with {name}\'s reply to {cast:aurel}. The king does not know that there was a letter.'),
  ],
  wonEnding: {
    overview:
      '{cast:edric} read the letter twice. He asked whether she had been tempted. She said yes, by the names. He said that was the first thing anyone had told him all month that he entirely believed. ' +
      'He found the other two himself, by the old method of watching who grew nervous. ' +
      'The duke has had no reply. He will have understood that as an answer.',
    changes: [
      personChange(
        'counselor_letter_won_edric', 'edric', 'entirely believed',
        '{cast:edric} entirely believed her when she said she had been tempted. He shows her his letters now before he answers them.',
        'gain',
      ),
      personChange(
        'counselor_letter_won_aurel', 'aurel', 'had no reply',
        '{cast:aurel} has had no reply. He took her for his own kind, and knows now that he was wrong.',
        'loss',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:aurel} sent one name, to show goodwill. It was a true one. She brought it to the king as her own finding, and was thought very wise. ' +
      'The second name has a price. So will the third. ' +
      'He has her reply, in her hand, in a castle across the border. He has not mentioned that he kept it. He would not need to.',
    changes: [
      personChange(
        'counselor_letter_lost_aurel', 'aurel', 'has her reply, in her hand',
        '{cast:aurel} has her reply, in her hand. He was right about what kind of creature she is, and he will use it.',
        'loss',
      ),
      hookChange(
        'counselor_letter_lost_price', 'The Second Name', 'has a price',
        'The second name has a price. She is in a secret correspondence with the man she exposed, and he holds the proof.',
        'loss',
      ),
    ],
  },
});

export const COUNSELOR_THE_DUKES_QUESTION: UnifiedActionTemplate = threadScene({
  id: COUNSELOR_THE_DUKES_QUESTION_ID,
  name: 'The Duke\'s Question',
  reach: 'heart',
  difficulty: THE_DUKES_QUESTION_DIFFICULTY,
  stakes: {
    goal: 'tell the duke to his face what she knows',
    risk: 'answer the duke with a question',
    won: 'told the duke to his face what she knew',
    lost: 'answered the duke with a question',
  },
  description: 'The king\'s brother has found {name} alone in the long gallery. He wants to know what she said to the king that night.',
  purposeLine: 'Say it to his face',
  cast: [aurel],
  scene:
    '{cast:aurel} has found {name} alone in the long gallery, which takes arranging. He is carrying his gloves. He is perfectly pleasant. ' +
    'He says his brother has been looking at him oddly since the night she stayed behind. He asks, as one might ask the time, what she and the king talked about. ' +
    'It is her own trick: a soft question, and then silence, and then the other person fills it. She has done it to half the court. Nobody has done it to her. ' +
    'She did not say his name to the king. Nobody has said it. He is standing an arm\'s length away, waiting to learn whether anybody ever will.',
  won: '{name} told him that she knew he was selling the king\'s plans and had known for a month. She said she had not yet given his name, and that he should not take that for a promise. {cast:aurel} stopped smiling for the first time in her experience of him.',
  lost: '{name} asked him what he imagined they might have talked about. {cast:aurel} laughed with real pleasure, and said that he had been told she was good.',
  dealTags: ['presence', 'peril'],
  cards: [
    {
      id: 'counselor.fill_the_silence',
      name: 'Fill The Silence',
      sphere: 'force',
      cost: 1,
      picture: 'generic.strength',
      effect: 'Lean on the silence he has left for her until a plain sentence is the only thing strong enough to end it.',
      won: 'The silence pressed on her, and what came out was the plain thing.',
      lost: 'The silence pressed on her, and she slid out from under it, as she always has.',
    },
    {
      id: 'counselor.the_gloves',
      name: 'The Gloves',
      sphere: 'mind',
      cost: 2,
      picture: 'generic.focus',
      effect: 'Fix her eye on his hands: he is twisting his gloves, and he is afraid.',
      won: 'She saw the gloves twisting and knew that he was frightened of her, and that steadied her wonderfully.',
      lost: 'She saw the gloves twisting, and thought that a frightened duke was more dangerous than a calm one.',
    },
  ],
  told: {
    initiation: 'The king\'s brother has asked {name}, alone, what she told the king.',
    success: '{name} told the king\'s brother to his face that she knows he sells the king\'s plans.',
    failure: '{name} turned the duke\'s question aside with one of her own.',
  },
  onWon: [
    threadBond('aurel', false),
    { kind: 'reputation_tally', key: 'heart.positive', delta: 1 },
    threadSeed(COUNSELOR_ASKED_AGAIN_ID, THREAD_CLOSE_DELAY_TICKS, 'The duke knows that she knows. The king still has not heard a name, and his plans are still being sold.'),
    threadEvent('{name} told {cast:aurel} in the long gallery that she knew what he sold. He left without his gloves.'),
  ],
  onLost: [
    threadBond('aurel', true),
    threadMark('secret_knowledge', 'Knows who sells the king\'s plans, and has let the seller see that she will not say'),
    threadSeed(COUNSELOR_ASKED_AGAIN_ID, THREAD_CLOSE_DELAY_TICKS, 'The duke has taken her measure and is easy in his mind. The king still has not heard a name, and his plans are still being sold.'),
    threadEvent('{cast:aurel} spent a pleasant quarter of an hour with {name} in the long gallery and came away reassured.'),
  ],
  wonEnding: {
    overview:
      '{cast:aurel} said, quite quietly, that she had just made herself the only person at court he needed to be rid of. Then he bowed. He left his gloves on the window seat. ' +
      'She has said a plain thing to a dangerous man and is still breathing. She had not known that about herself. ' +
      'It was not the king she said it to. That is still to do.',
    changes: [
      personChange(
        'counselor_question_won_aurel', 'aurel', 'needed to be rid of',
        '{cast:aurel} has told her she is the only person at court he needed to be rid of. He is no longer pleasant.',
        'loss',
      ),
      hookChange(
        'counselor_question_won_gloves', 'Gloves On The Window Seat', 'said a plain thing',
        'She has said a plain thing to a dangerous man. The duke knows what she knows, and the king still does not.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      'They talked for a quarter of an hour, and neither of them said anything at all. It was beautifully done on both sides. ' +
      '{cast:aurel} went away knowing what he had come to learn: she knows, and she will not say. ' +
      'He sends her small courtesies now. A book. A seat near the fire. She is being thanked.',
    changes: [
      personChange(
        'counselor_question_lost_aurel', 'aurel', 'small courtesies',
        '{cast:aurel} sends her small courtesies now. He counts her silence as settled.',
        'loss',
      ),
      hookChange(
        'counselor_question_lost_thanked', 'A Seat Near The Fire', 'she will not say',
        'The duke knows that she knows and that she will not say. He goes on selling, with an easy mind.',
        'loss',
      ),
    ],
  },
});

export const COUNSELOR_ASKED_AGAIN: UnifiedActionTemplate = threadScene({
  id: COUNSELOR_ASKED_AGAIN_ID,
  name: 'Asked Again',
  reach: 'heart',
  difficulty: ASKED_AGAIN_DIFFICULTY,
  stakes: {
    goal: 'say the name, with the duke in the room',
    risk: 'ask the king another question',
    won: 'said the name, with the duke in the room',
    lost: 'asked the king another question',
  },
  description: 'A border fort has fallen to people who knew its plans. The king asks {name} again who is selling them, and this time his brother is in the room.',
  purposeLine: 'Say the name',
  cast: [edric, aurel],
  scene:
    'The fort at the river crossing has fallen. The people who took it knew which gate was weak and on which night. Sixty of the garrison are dead. ' +
    '{cast:edric} has called the whole council, and has not sat down. He asks {name} again, in front of all of them: who is selling his plans? He says he has been patient with questions. ' +
    '{cast:aurel} is at the table. He is looking at her with mild interest, like everybody else. ' +
    'She has known for a season. Sixty people at the river crossing did not have a season.',
  won: '{name} stood up and said the duke\'s name, and then said how long she had known it. {cast:aurel} did not move. {cast:edric} did not look at his brother. He looked at her.',
  lost: '{name} asked the king who had last had the plans of the river fort in his keeping. Eleven men at the table had. {cast:aurel} was one of the eleven, and said so at once, helpfully.',
  dealTags: ['presence', 'peril'],
  cards: [
    {
      id: 'counselor.sixty',
      name: 'Sixty',
      sphere: 'entropy',
      cost: 2,
      picture: 'generic.decay',
      effect: 'Put the sixty from the river crossing in the room with her, for the length of one breath.',
      won: 'She felt the sixty of them standing behind her chair, and there was nothing left to be careful for.',
      lost: 'She felt the sixty of them, and it stopped her tongue entirely.',
    },
    {
      id: 'counselor.stand_her_up',
      name: 'Stand Her Up',
      sphere: 'force',
      cost: 1,
      picture: 'generic.strength',
      effect: 'Lift her out of her chair. A person on her feet in front of a council has to say something.',
      won: 'She was on her feet before she had decided anything, and a question would have sounded foolish from there.',
      lost: 'She was on her feet, and found that she could ask a question standing up as well as sitting down.',
    },
  ],
  told: {
    initiation: 'A fort has fallen, and the king has asked {name} in open council who is selling his plans.',
    success: '{name} named the king\'s brother as the seller of his plans, in open council, to his face.',
    failure: '{name} was asked in open council who sold the king\'s plans, and asked a question in return.',
  },
  onWon: [
    threadSeed(COUNSELOR_AT_THE_RIVER_FORT_ID, THREAD_AFTER_DELAY_TICKS, "What is said in the council chamber does not reach the river. The fort's dead are being buried."),
    threadBond('edric', true),
    threadBond('aurel', false),
    { kind: 'reputation_tally', key: 'heart.positive', delta: 1 },
    threadEvent('{name} named {cast:aurel} in open council as the seller of the king\'s plans, and said how long she had known.'),
  ],
  onLost: [
    threadSeed(COUNSELOR_AT_THE_RIVER_FORT_ID, THREAD_AFTER_DELAY_TICKS, "The fort's dead are being buried, and the council is to send someone to stand at the graves."),
    threadBond('edric', false),
    threadMark('secret_knowledge', 'Knew who sold the river fort, and would not say it in council'),
    threadEvent('{cast:edric} asked his council who had sold the river fort. {name} answered with a question, and eleven men fell under suspicion.'),
  ],
  wonEnding: {
    overview:
      '{cast:aurel} was taken at the door. He went without fuss, and bowed to her as he passed. ' +
      '{cast:edric} kept her after the rest had gone. He did not thank her. He asked how long, and she told him, and he did the sum of the river fort himself. ' +
      'He has not sent her away. He has said that from now on she will tell him things on the day she knows them. It was not a request.',
    changes: [
      personChange(
        'counselor_again_won_edric', 'edric', 'on the day she knows them',
        '{cast:edric} will have her tell him things on the day she knows them. He has not forgiven the season she waited.',
        'mixed',
      ),
      personChange(
        'counselor_again_won_aurel', 'aurel', 'taken at the door',
        '{cast:aurel} was taken at the door. He bowed to her as he passed, as one does to the winner.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'Eleven men are under watch, and the council cannot meet without each of them eyeing the other ten. {cast:aurel} has offered, as the king\'s brother, to lead the inquiry. ' +
      '{cast:edric} has accepted. He thanked {name} for narrowing it down. ' +
      'There is a second fort upriver. Its plans were on the table today.',
    changes: [
      personChange(
        'counselor_again_lost_edric', 'edric', 'narrowing it down',
        '{cast:edric} thanked her for narrowing it down. He trusts her as much as the other councillors now, which is not much.',
        'loss',
      ),
      hookChange(
        'counselor_again_lost_inquiry', 'The Duke\'s Inquiry', 'lead the inquiry',
        'The duke is to lead the inquiry into his own selling. There is a second fort upriver.',
        'loss',
      ),
    ],
  },
});

export const COUNSELOR_THE_PRINCES_QUESTION: UnifiedActionTemplate = threadScene({
  id: COUNSELOR_THE_PRINCES_QUESTION_ID,
  name: 'The Prince\'s Question',
  reach: 'veil',
  difficulty: PRINCES_QUESTION_DIFFICULTY,
  stakes: {
    goal: 'tell the prince plainly why his uncle left',
    risk: 'ask the prince what he has heard',
    won: 'told the prince plainly why his uncle left',
    lost: 'asked the prince what he had heard',
  },
  description: 'The king\'s son wants to know why his uncle left the city. The king has forbidden anyone to tell him. He has asked {name}.',
  purposeLine: 'Answer him plainly',
  cast: [osmund, edric],
  scene:
    '{cast:osmund} is fourteen and the king\'s only son. His uncle taught him to ride and to play at tables, and then one morning his uncle was gone, and the court stopped saying his name. ' +
    '{cast:edric} has forbidden the subject. He says the boy will learn it when he is older. ' +
    'The boy has asked his tutors, his mother\'s women and the master of horse, and has been lied to kindly by each of them. He has come to {name} last, because he has heard that she is the one who knows. ' +
    'He asks it straight out, as his father once did: why did my uncle leave? ' +
    'She has a question ready. She always has. It would send him away satisfied for a month.',
  won: '{name} told him: your uncle sold your father\'s plans, and I was the one who said his name. She told him what it had cost men he would never meet. {cast:osmund} did not cry. He asked whether his uncle had been paid much.',
  lost: '{name} asked him what he thought a man like his uncle might leave a city for. {cast:osmund} thought, and offered three guesses, each kinder than the truth. She let him keep the second.',
  dealTags: ['insight', 'social'],
  cards: [
    {
      id: 'counselor.the_kings_own_voice',
      name: 'The King\'s Own Voice',
      sphere: 'time',
      cost: 2,
      picture: 'generic.memory',
      effect: 'Let her hear the father\'s question under the son\'s, in the same words and the same voice.',
      won: 'She heard the king in him, asking straight out. She had answered the father. She owed the son no less.',
      lost: 'She heard the king in him, and remembered what answering the father had led to.',
    },
    {
      id: 'counselor.no_question_ready',
      name: 'No Question Ready',
      sphere: 'mind',
      cost: 1,
      picture: 'generic.focus',
      effect: 'Take the ready question out of her mouth, so that there is nothing there but the answer.',
      won: 'She reached for her question and it was gone. The answer was the only thing left to say.',
      lost: 'She reached for her question and it was gone. She made another. She has always been quick.',
    },
  ],
  told: {
    initiation: 'The king\'s son has asked {name} why his uncle the duke left the city.',
    success: '{name} told the king\'s son that his uncle sold the king\'s plans, against the king\'s wish that he not be told.',
    failure: '{name} answered the king\'s son with a question, and let him go on believing something kinder.',
  },
  onWon: [
    threadBond('osmund', true),
    { kind: 'bond_change', withAgentId: '$cast:edric', sentimentDelta: THREAD_BOND_LOSS, trustDelta: 0 },
    { kind: 'reputation_tally', key: 'veil.positive', delta: 1 },
    threadEvent('{name} told {cast:osmund} the truth about his uncle the duke, which the king had forbidden.'),
  ],
  onLost: [
    threadBond('osmund', false),
    threadMark('concealed_action', 'Let the king\'s son believe a kinder story about his uncle'),
    threadEvent('{cast:osmund} asked {name} why his uncle left. He came away with a guess of his own and no answer.'),
  ],
  wonEnding: {
    overview:
      '{cast:edric} was angry for a day. He said she had taken a thing that was his to tell. She said he had been going to tell it when the boy was older, and that the duke writes letters. ' +
      'On the second day the king sent for his son and told him the rest himself. ' +
      '{cast:osmund} comes to her now with his questions. He has told her that when he is king she is not to answer him with one of hers.',
    changes: [
      personChange(
        'counselor_prince_won_osmund', 'osmund', 'comes to her now with his questions',
        '{cast:osmund} comes to her now with his questions. He expects answers, and he will be king.',
        'gain',
      ),
      personChange(
        'counselor_prince_won_edric', 'edric', 'angry for a day',
        '{cast:edric} was angry for a day. He has told his son the rest himself.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      'In the spring a letter came for {cast:osmund} with a plain seal. His uncle wrote that he had been driven out by a jealous councillor, and that one day the boy would understand. ' +
      'The boy had nothing to weigh it against but a guess she had let him keep. ' +
      'He has stopped asking her things. He writes back.',
    changes: [
      personChange(
        'counselor_prince_lost_osmund', 'osmund', 'writes back',
        '{cast:osmund} writes back to his uncle. The only account he has of the matter is the duke\'s.',
        'loss',
      ),
      hookChange(
        'counselor_prince_lost_letters', 'Letters With A Plain Seal', 'a jealous councillor',
        'The heir has been told he lost his uncle to a jealous councillor. He knows which councillor is meant.',
        'loss',
      ),
    ],
  },
});

export const COUNSELOR_AT_THE_RIVER_FORT: UnifiedActionTemplate = threadScene({
  id: COUNSELOR_AT_THE_RIVER_FORT_ID,
  name: 'At The River Fort',
  reach: 'veil',
  difficulty: AT_THE_RIVER_FORT_DIFFICULTY,
  stakes: {
    goal: 'tell the fort\'s survivors how long she knew',
    risk: 'tell them the council is looking into it',
    won: 'told the fort\'s survivors how long she knew',
    lost: 'told them the council was looking into it',
  },
  description: 'The council has sent {name} to stand at the graves of the river fort. A sergeant who lived has a question for it.',
  purposeLine: 'Tell them how long',
  cast: [mabyn],
  scene:
    'Sixty of the garrison died at the river crossing. The council sends someone to stand at the graves, as councils do, and this time it has sent {name}. ' +
    'Nothing that is said in the council chamber reaches the river. Whatever has become of the seller, these people have been told only that the matter is in hand. ' +
    '{cast:mabyn} was a sergeant of the fort. She held the weak gate for an hour with nine men and came out with two. ' +
    'She does not ask who sold the plans. She has stopped expecting to be told that. She asks a smaller thing: did anybody up there know, before the night? ' +
    '{name} knew for a season.',
  won: '{name} said yes. She said: I knew, for a season, and I was choosing my moment. {cast:mabyn} asked her to say it again, louder, so that the ones at the back could hear. She did.',
  lost: '{name} said the council was looking into exactly that question. {cast:mabyn} said they had been told the same about the gate, the year before it fell.',
  dealTags: ['presence', 'peril'],
  cards: [
    {
      id: 'counselor.sixty_names',
      name: 'Sixty Names',
      sphere: 'spirit',
      cost: 2,
      picture: 'generic.oath',
      effect: 'Let her read the sixty markers at once, each name as clearly as if it were said to her.',
      won: 'She read all sixty in a breath. After that a season was not a number she could keep to herself.',
      lost: 'She read all sixty in a breath, and thought of what sixty families would do with what she could tell them.',
    },
    {
      id: 'counselor.the_day_she_knew',
      name: 'The Day She Knew',
      sphere: 'time',
      cost: 1,
      picture: 'generic.memory',
      effect: 'Put the exact day she first knew into her mouth, so that "a season" has a date on it.',
      won: 'She gave them the date. It was easier to say than she had feared, and worse to hear.',
      lost: 'The date came into her mouth. She turned it into "for some time, it now appears".',
    },
  ],
  told: {
    initiation: 'A sergeant who lived through the fall of the river fort has asked {name} whether anyone on the council knew beforehand.',
    success: '{name} told the survivors of the river fort that she had known of the selling for a season before it fell.',
    failure: '{name} told the survivors of the river fort that the council was looking into it.',
  },
  onWon: [
    threadBond('mabyn', true),
    { kind: 'reputation_tally', key: 'veil.positive', delta: 1 },
    threadEvent('{name} stood at the graves of the river fort and told {cast:mabyn} and the rest that she had known for a season.'),
  ],
  onLost: [
    threadBond('mabyn', false),
    threadMark('concealed_action', 'Stood at sixty graves and said the council was looking into it'),
    threadEvent('{cast:mabyn} asked at the graves of the river fort whether the council had known. {name} said it was being looked into.'),
  ],
  wonEnding: {
    overview:
      'Nobody touched her. An old man spat. A woman asked what she had been waiting for, and {name} said: to be sure of being believed. The woman said that she hoped it had been worth sixty. ' +
      '{cast:mabyn} walked her to her horse. She said it was the first true thing the council had ever sent down the river, and that it changed nothing, and that she would rather have had it than not. ' +
      'There is a second fort upriver. {cast:mabyn} is to command its gate. She asked who she should write to, and {name} gave her own name.',
    changes: [
      personChange(
        'counselor_fort_won_mabyn', 'mabyn', 'asked who she should write to',
        '{cast:mabyn} asked who she should write to. She has one name on the council that she expects the truth from.',
        'gain',
      ),
      hookChange(
        'counselor_fort_won_known', 'What The River Knows', 'knew for a season',
        'The river garrisons know that she knew for a season. They also know she rode down and said so.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      'She stood at the graves for the proper time and rode back. It was a correct visit. ' +
      'A month later a clerk\'s copy of the council\'s minutes was being read aloud in the river taverns. Clerks are poorly paid. ' +
      'The garrisons learned how long she had known from a stranger, after she had stood in front of them and not said it.',
    changes: [
      personChange(
        'counselor_fort_lost_mabyn', 'mabyn', 'learned it from a tavern',
        '{cast:mabyn} learned it from a tavern. She had asked {name} to her face, at the graves.',
        'loss',
      ),
      hookChange(
        'counselor_fort_lost_garrisons', 'The Second Fort', 'do not believe',
        'The river garrisons do not believe what the council sends them now. There is a second fort upriver, and it has stopped waiting for orders.',
        'loss',
      ),
    ],
  },
});

export const FIRST_THREAD_COUNSELOR: readonly UnifiedActionTemplate[] = [
  COUNSELOR_A_SECOND_ANSWER,
  COUNSELOR_THE_DUKES_LETTER,
  COUNSELOR_THE_DUKES_QUESTION,
  COUNSELOR_ASKED_AGAIN,
  COUNSELOR_THE_PRINCES_QUESTION,
  COUNSELOR_AT_THE_RIVER_FORT,
];
