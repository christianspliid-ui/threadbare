/**
 * The Street Orator's own thread: what the words were for.
 *
 * The opening shows him (`vignette.heart.demagogue`) on a crate in the market square,
 * talking about bread and dignity while the guards stop to listen. "He knows they will
 * move him along tomorrow." These scenes are what the words did after he left:
 *
 * - `first.orator.without_a_crowd`: one of the guards who listened, Bram Holt, lost his
 *   post for not drawing on the bakers' street. Forty people are locked up over the
 *   speech. Bram needs it said again, exactly, to write it down for the hearing.
 * - `first.orator.pay_for_the_door`, the **said** branch: a baker, Sela Marsh, is out,
 *   six are not, and the square has to pay for the granary door.
 * - `first.orator.the_other_crate`, the **garbled** branch: a man called Dace Orrin is
 *   on a crate with the orator's words, and a new ending.
 * - `first.orator.the_painted_square`, the close on either branch: the town offers him
 *   a licence to speak, in a painted square, at set hours.
 *
 * Shape and rules: `first-thread-shared.ts`.
 */

import type { UnifiedActionTemplate } from '../../types/unifiedAction';
import {
  THREAD_ANSWER_DELAY_TICKS,
  THREAD_CLOSE_DELAY_TICKS,
  THREAD_LOSS_MARK_SEVERITY,
  hookChange,
  personChange,
  threadBond,
  threadEvent,
  threadPerson,
  threadScene,
  threadSeed,
} from './first-thread-shared';

export const ORATOR_WITHOUT_A_CROWD_ID = 'first.orator.without_a_crowd';
export const ORATOR_PAY_FOR_THE_DOOR_ID = 'first.orator.pay_for_the_door';
export const ORATOR_THE_OTHER_CRATE_ID = 'first.orator.the_other_crate';
export const ORATOR_THE_PAINTED_SQUARE_ID = 'first.orator.the_painted_square';

/** Saying a speech again, exactly, to one man in a quiet room. */
const WITHOUT_A_CROWD_DIFFICULTY = 0.5;
/** Asking a crowd for money instead of anger. */
const PAY_FOR_THE_DOOR_DIFFICULTY = 0.55;
/** Taking a warm crowd back from his own words. */
const OTHER_CRATE_DIFFICULTY = 0.55;
/** Turning down the first comfortable thing anyone has offered him. */
const PAINTED_SQUARE_DIFFICULTY = 0.45;

const bram = threadPerson('bram', 'Bram Holt', 'guard');
const sela = threadPerson('sela', 'Sela Marsh', 'civilian');
const dace = threadPerson('dace', 'Dace Orrin', 'wanderer');

const SEED_THE_PAINTED_SQUARE = (seedLabel: string) =>
  threadSeed(ORATOR_THE_PAINTED_SQUARE_ID, THREAD_CLOSE_DELAY_TICKS, seedLabel);

export const ORATOR_WITHOUT_A_CROWD: UnifiedActionTemplate = threadScene({
  id: ORATOR_WITHOUT_A_CROWD_ID,
  name: 'Without A Crowd',
  reach: 'heart',
  difficulty: WITHOUT_A_CROWD_DIFFICULTY,
  stakes: {
    goal: 'say the speech again as it was said',
    risk: 'hand the hearing the captain\'s version of it',
    won: 'said the speech again as it was said',
    lost: 'handed the hearing the captain\'s version of it',
  },
  description: 'A guard who stopped to listen to {name} in the market square has found him. Forty people are locked up over what he said.',
  purposeLine: 'Say it again, exactly',
  cast: [bram],
  scene:
    '{cast:bram} was one of the guards who stopped to listen. The morning after they moved {name} along, the bakers\' street marched on the granary with his words in their mouths. ' +
    'The captain ordered the line to draw. {cast:bram} did not draw, and he is not a guard any more. ' +
    'Forty people from that market are in the lock-house. At the hearing the captain will say the speech told them to break the granary door. ' +
    '{cast:bram} has ink and a board. He wants the speech said again, exactly, so that it can be read out as it was. ' +
    '{name} has never said it to one man in a quiet room. He has never said it the same way twice.',
  won: '{name} said it again, quietly, and it was the same speech. {cast:bram} wrote without stopping, and when it was done he said that was it, that was the one he heard.',
  lost: '{name} said it again, and without the square it came out as slogans. {cast:bram} wrote them down anyway. On the board they read like what the captain says they were.',
  dealTags: ['presence', 'lore'],
  cards: [
    {
      id: 'orator.give_him_the_square',
      name: 'Give Him The Square',
      sphere: 'time',
      cost: 2,
      picture: 'generic.memory',
      effect: 'Put the market square back around him for a breath: the crate under his boots, the smell of the bakers\' street, the guards at the edge.',
      won: 'He was on the crate again, and the words came in the order they came that day.',
      lost: 'He was on the crate again, and he played to a crowd that was not there.',
    },
    {
      id: 'orator.slow_his_tongue',
      name: 'Slow His Tongue',
      sphere: 'mind',
      cost: 1,
      picture: 'generic.focus',
      effect: 'Slow him to the speed of a man writing, so that he hears each sentence before he gives it.',
      won: 'He heard each sentence before he said it, and left out the ones he had only shouted.',
      lost: 'He slowed down, and lost the thread, and filled the gap with the loud parts.',
    },
  ],
  told: {
    initiation: 'A guard who lost his post over {name}\'s speech has found him, and needs it said again for a hearing.',
    success: '{name} said his speech again, word for word, and a dismissed guard wrote it down for the hearing.',
    failure: '{name} could not say his speech the same way twice, and what was written down will not help the people locked up for it.',
  },
  onWon: [
    threadBond('bram', true),
    threadSeed(
      ORATOR_PAY_FOR_THE_DOOR_ID,
      THREAD_ANSWER_DELAY_TICKS,
      'The street orator\'s speech will be read out at the hearing as he said it.',
    ),
    threadEvent('{cast:bram}, a guard dismissed for not drawing on a bread march, carries {name}\'s speech to the hearing in his own handwriting.'),
  ],
  onLost: [
    {
      kind: 'hidden_mark',
      category: 'debt',
      severity: THREAD_LOSS_MARK_SEVERITY,
      label: 'Forty people are held for a speech he could not repeat',
      revealFamilies: ['investigation'],
    },
    threadSeed(
      ORATOR_THE_OTHER_CRATE_ID,
      THREAD_ANSWER_DELAY_TICKS,
      'The captain\'s account of the street orator\'s speech is the one on record. Somebody else has started giving it.',
    ),
    threadEvent('The hearing over the bread march heard {name}\'s speech as the guard captain tells it.'),
  ],
  wonEnding: {
    overview:
      '{cast:bram} blew on the ink and read it back, badly, in a guard\'s flat voice. It still worked. ' +
      'He said he would stand up at the hearing and read it the same way, and that a magistrate hearing it flat would see there was no granary door in it. ' +
      'Then he asked, as a man with no post, whether {name} knew of any work.',
    changes: [
      personChange(
        'orator_crowd_won_bram', 'bram', 'in his own handwriting',
        '{cast:bram} has the speech in his own handwriting and means to read it at the hearing. He has no post and nowhere else to be.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:bram} looked at the board for a while and did not read it back. He said he would take it to the hearing anyway, since it was all there was. ' +
      'At the door he said the odd thing was that he remembered the speech better than that, and he had only heard it once. ' +
      'The forty are still in the lock-house. One of them is a baker called Sela Marsh, who gave {name} a heel of bread that morning.',
    changes: [
      personChange(
        'orator_crowd_lost_bram', 'bram', 'remembers the speech better',
        '{cast:bram} remembers the speech better than the man who made it. He is taking the wrong words to the hearing.',
        'loss',
      ),
      hookChange(
        'orator_crowd_lost_record', 'The Captain\'s Version', 'on record',
        'The speech is on record now as the captain tells it: bread, dignity, and the granary door. Anyone can pick that version up.',
        'loss',
      ),
    ],
  },
});

export const ORATOR_PAY_FOR_THE_DOOR: UnifiedActionTemplate = threadScene({
  id: ORATOR_PAY_FOR_THE_DOOR_ID,
  name: 'Pay For The Door',
  reach: 'heart',
  difficulty: PAY_FOR_THE_DOOR_DIFFICULTY,
  stakes: {
    goal: 'get a crowd to pay for the granary door',
    risk: 'find his crowd will shout for him and not pay',
    won: 'got a crowd to pay for the granary door',
    lost: 'found his crowd would shout for him and not pay',
  },
  description: 'The hearing let most of them go. Six are held until someone pays for the granary door, and a baker has come to ask {name} to raise it.',
  purposeLine: 'Ask them to pay',
  cast: [bram, sela],
  scene:
    '{cast:bram} read the speech at the hearing, flat, and the magistrate let thirty-four people go. {cast:sela} was one of them. She is a baker, and she has walked here with {cast:bram} to say the rest. ' +
    'Six are still held. The magistrate does not call it a riot any more. He calls it a door, and somebody owes the granary for it: eleven silver, or the six stay through winter. ' +
    'The bakers\' street has four. {cast:sela} has found a market day and a crate. ' +
    'She wants {name} to stand on it and ask strangers for seven silver. She points out that he has only ever asked a crowd to be angry, and that it is cheaper.',
  won: '{name} talked about a door for as long as he once talked about bread. The hat went round twice. {cast:sela} counted it on the crate: nine silver, and a button.',
  lost: '{name} gave them the old speech, and they cheered it and drifted off. The hat came back with coppers in it. He put his boots in the hat, and {cast:sela} took them out again.',
  dealTags: ['presence', 'social'],
  cards: [
    {
      id: 'orator.open_their_purses',
      name: 'Loosen The Purses',
      sphere: 'spirit',
      cost: 2,
      picture: 'generic.warmth',
      effect: 'Warm the crowd toward six strangers in a lock-house, so that a coin feels like something they are doing and not something they are losing.',
      won: 'People who had come to listen found a coin already in their hand.',
      lost: 'The crowd felt warmly about the six, and kept feeling warmly all the way home.',
    },
    {
      id: 'orator.keep_him_small',
      name: 'Keep Him Small',
      sphere: 'mind',
      cost: 1,
      picture: 'generic.focus',
      effect: 'Hold him to the plain sum, eleven silver for a door, each time he reaches for something grander.',
      won: 'He said eleven silver four times and dignity not once.',
      lost: 'He said eleven silver once, and then he was off on dignity again.',
    },
  ],
  told: {
    initiation: 'Six people are still held over {name}\'s speech until the granary door is paid for, and a baker wants him to raise the money.',
    success: '{name} raised the price of the granary door from a market crowd, and the last six came out.',
    failure: '{name} could not get a crowd to pay for the granary door, and six people stay locked up through the winter.',
  },
  onWon: [
    threadBond('sela', true),
    threadBond('bram', true),
    { kind: 'reputation_tally', key: 'heart.positive', delta: 1 },
    SEED_THE_PAINTED_SQUARE('The town that moved the street orator along has noticed that he can fill a hat as well as a square.'),
    threadEvent('{name} raised the price of a granary door from a market crowd, and six people came out of a lock-house.'),
  ],
  onLost: [
    threadBond('sela', false),
    {
      kind: 'hidden_mark',
      category: 'debt',
      severity: THREAD_LOSS_MARK_SEVERITY,
      label: 'Six people are held through the winter for his speech',
      revealFamilies: ['investigation'],
    },
    SEED_THE_PAINTED_SQUARE('The street orator could not raise the price of a door. The town that moved him along has noticed that too.'),
    threadEvent('{cast:sela} took a hat of coppers back to the bakers\' street. Six people will winter in the lock-house.'),
  ],
  wonEnding: {
    overview:
      'With the bakers\' four it came to thirteen. {cast:sela} said the extra two would buy the six a meal on the way out, and that she was keeping the button. ' +
      '{cast:bram} carried the money, since a magistrate would rather take silver from a man who used to be a guard. ' +
      '{name} was hoarse for two days. Nobody had moved him along.',
    changes: [
      personChange(
        'orator_door_won_sela', 'sela', 'paid for the door',
        '{cast:sela} paid for the door and brought the last six home. The bakers\' street knows whose voice filled the hat.',
        'gain',
      ),
      hookChange(
        'orator_door_won_town', 'A Voice That Fills A Hat', 'has noticed',
        'The town has noticed that the man it moved along can raise money as well as noise. It is deciding what to do about that.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:sela} did not blame him. She said a crowd is like dough, it will do one thing well, and his did shouting. ' +
      'She took the coppers back to the bakers\' street, which will go on putting by what it can. It will not be eleven silver before the cold. ' +
      'She said the six would know he tried, and then, because she is honest, that she was not sure that was better.',
    changes: [
      personChange(
        'orator_door_lost_sela', 'sela', 'does not blame him',
        '{cast:sela} does not blame him. She has stopped expecting anything of him, which is different.',
        'loss',
      ),
      hookChange(
        'orator_door_lost_six', 'Six Through The Winter', 'until the door is paid for',
        'Six people from the bread march are held until the door is paid for. The bakers\' street is saving. It will take until spring.',
        'loss',
      ),
    ],
  },
});

export const ORATOR_THE_OTHER_CRATE: UnifiedActionTemplate = threadScene({
  id: ORATOR_THE_OTHER_CRATE_ID,
  name: 'The Other Crate',
  reach: 'heart',
  difficulty: OTHER_CRATE_DIFFICULTY,
  stakes: {
    goal: 'take a crowd back from a man using his words',
    risk: 'watch his own words send a crowd to a granary',
    won: 'took a crowd back from a man using his words',
    lost: 'watched his own words send a crowd to a granary',
  },
  description: 'A stranger is on a crate in the market, giving {name}\'s speech the way the captain told it.',
  purposeLine: 'Take the crate back',
  cast: [dace, bram],
  scene:
    'There is a man on a crate in the market, and he is giving {name}\'s speech. ' +
    'He has it from the hearing, where the captain\'s account went on record: bread, dignity, and then the granary door. He gives the first two parts well. He calls himself {cast:dace}. ' +
    '{cast:bram} is at the edge of the crowd, where he stood the first time, and he has seen {name}. ' +
    'The crowd is warm. {cast:dace} is coming to the end, and the end he has is not the one {name} wrote. It has a time in it, and the time is tonight.',
  won: '{name} climbed up beside him and finished the speech the way it ends. The crowd looked from one to the other, and went home hungry, and nothing burned.',
  lost: '{name} shouted from the ground that those were his words. {cast:dace} thanked him for them, from the crate, and the crowd cheered them both and went to the granary.',
  dealTags: ['presence', 'peril'],
  cards: [
    {
      id: 'orator.crack_his_voice',
      name: 'Crack The Borrowed Voice',
      sphere: 'entropy',
      cost: 2,
      picture: 'generic.decay',
      effect: 'Let the other man\'s voice break on the one line that is not his, so the crowd hears the join.',
      won: 'The stranger\'s voice cracked on the word tonight, and a few heads turned.',
      lost: 'The stranger\'s voice cracked, and the crowd took it for feeling.',
    },
    {
      id: 'orator.lift_him_up',
      name: 'Lift Him Up',
      sphere: 'force',
      cost: 1,
      picture: 'generic.strength',
      effect: 'Clear him a way through the crowd and put him on the crate before the last line.',
      won: 'The crowd opened without knowing why, and he was up there in six steps.',
      lost: 'The crowd opened, and he stopped halfway, as a man does who has been moved along too often.',
    },
  ],
  told: {
    initiation: 'A stranger is giving {name}\'s speech in the market, with a new ending that sends the crowd to the granary.',
    success: '{name} took the crate from the man using his words, and the crowd went home.',
    failure: '{name} could not stop a crowd going to the granary on his own words.',
  },
  onWon: [
    threadBond('bram', true),
    threadBond('dace', false),
    SEED_THE_PAINTED_SQUARE('The street orator talked a crowd out of a granary. The town that moved him along has heard.'),
    threadEvent('{name} climbed onto a crate beside a man giving his speech, and finished it differently. A granary stood through the night.'),
  ],
  onLost: [
    threadBond('bram', false),
    {
      kind: 'hidden_mark',
      category: 'reputation_note',
      severity: THREAD_LOSS_MARK_SEVERITY,
      label: 'A granary burned on his words',
      revealFamilies: ['investigation'],
    },
    SEED_THE_PAINTED_SQUARE('A granary burned on the street orator\'s words. The town has thought of a way to keep him where it can see him.'),
    threadEvent('A granary burned after a speech in the market. The speech was {name}\'s. The man who gave it was {cast:dace}.'),
  ],
  wonEnding: {
    overview:
      '{cast:dace} got down first. He said, without heat, that he had only been saying what was on record, and that there was a living in it. Then he went to find another market. ' +
      '{cast:bram} came through the thinning crowd and said that was the second time he had heard the speech, and that it was better with the right ending.',
    changes: [
      personChange(
        'orator_crate_won_dace', 'dace', 'another market',
        '{cast:dace} has gone to find another market. He still has the captain\'s version by heart.',
        'mixed',
      ),
      personChange(
        'orator_crate_won_bram', 'bram', 'heard the speech',
        '{cast:bram} has heard the speech twice now and knows which ending is the true one.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The granary burned until morning. Nobody was killed, which {cast:bram} said twice, as if it helped. ' +
      '{cast:dace} was gone before the roof fell. What the town has is a burned granary and a speech, and it knows whose speech it is. ' +
      'The words still work. That is the part {name} has to carry about.',
    changes: [
      hookChange(
        'orator_crate_lost_granary', 'His Words, Another Man\'s Fire', 'knows whose speech',
        'A town has a burned granary and knows whose speech lit it. It does not much care who was standing on the crate.',
        'loss',
      ),
      personChange(
        'orator_crate_lost_dace', 'dace', 'still giving the speech',
        '{cast:dace} is still giving the speech, a market ahead of anyone who would stop him.',
        'loss',
      ),
    ],
  },
});

export const ORATOR_THE_PAINTED_SQUARE: UnifiedActionTemplate = threadScene({
  id: ORATOR_THE_PAINTED_SQUARE_ID,
  name: 'The Painted Square',
  reach: 'heart',
  difficulty: PAINTED_SQUARE_DIFFICULTY,
  stakes: {
    goal: 'turn down the square the town has painted for him',
    risk: 'take the licence and the hours that come with it',
    won: 'turned down the square the town painted for him',
    lost: 'took the licence and the hours that came with it',
  },
  description: 'The town that moved {name} along has offered him a licence to speak: a painted square, at set hours.',
  purposeLine: 'Answer the town',
  cast: [bram],
  scene:
    '{cast:bram} has work again. He is warden of the market, with a stick and a ledger, and he has come on the town\'s business and is not proud of it. ' +
    'The town has painted a square on the flagstones by the fountain. On market days, from noon until the second bell, {name} may stand in it and speak, and no guard will move him along. ' +
    'There is a small fee to the town. There is a list of things the square is not for, and the price of bread is first on it. ' +
    '{cast:bram} holds out the licence. He says it is more than the town has ever offered anyone, and waits to hear what {name} makes of that.',
  won: '{name} had {cast:bram} read him the list, to the end. Then he asked whether the paint came off in the rain, and said he would stand wherever bread was dear.',
  lost: '{name} said it was a fair offer. At noon on market day he stood in the square. The guards did not stop to listen, because there was no longer any need to.',
  dealTags: ['presence', 'insight'],
  cards: [
    {
      id: 'orator.show_him_the_crate',
      name: 'Show Him The Crate',
      sphere: 'time',
      cost: 1,
      picture: 'generic.memory',
      effect: 'Remind him of the crate: borrowed, splintered, and anywhere he chose to put it down.',
      won: 'He remembered that the crate had never belonged to the town either.',
      lost: 'He remembered the crate, and how cold it was to stand on in winter.',
    },
    {
      id: 'orator.read_the_small_lines',
      name: 'Light The Small Lines',
      sphere: 'mind',
      cost: 2,
      picture: 'generic.light',
      effect: 'Make the list of things the square is not for the only part of the page he can attend to.',
      won: 'He heard the list and nothing else, and it was a long list.',
      lost: 'He heard the list, and thought there was still a good deal left to talk about.',
    },
  ],
  told: {
    initiation: 'The town that moved {name} along has painted him a square to speak in, with hours and a list.',
    success: '{name} turned down the town\'s painted square, and went on speaking where he chose.',
    failure: '{name} took the town\'s licence, and speaks at noon in a painted square about what the town allows.',
  },
  onWon: [
    threadBond('bram', true),
    { kind: 'reputation_tally', key: 'heart.positive', delta: 1 },
    threadEvent('{name} was offered a licence to speak in a painted square, and asked whether the paint came off in the rain.'),
  ],
  onLost: [
    threadBond('bram', false),
    {
      kind: 'hidden_mark',
      category: 'mystical_contract',
      severity: THREAD_LOSS_MARK_SEVERITY,
      label: 'Licensed by the town to speak at noon, about what the town allows',
      revealFamilies: ['investigation'],
    },
    threadEvent('{name} speaks from a painted square now, from noon until the second bell. The price of bread is not mentioned.'),
  ],
  wonEnding: {
    overview:
      '{cast:bram} laughed, for the first time since the granary. He folded the licence and said he would tell the town the square was declined, and that he would word it more politely than that. ' +
      'He also said, as warden, that he could not promise to be looking the other way every market day. He could promise most of them. ' +
      'The square is still painted by the fountain. A woman sells eels from it.',
    changes: [
      personChange(
        'orator_square_won_bram', 'bram', 'looking the other way',
        '{cast:bram} is warden of the market, and has promised to be looking the other way on most market days.',
        'gain',
      ),
      hookChange(
        'orator_square_won_town', 'Still Unlicensed', 'wherever bread is dear',
        'The town knows {name} will stand wherever bread is dear, and that it made him an offer he heard to the end before refusing.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'It is a good square. It is by the fountain, out of the wind, and people do stop. {name} is fed more regularly than he has ever been. ' +
      '{cast:bram} collects the fee himself, so that nobody else has to watch, and does not stay for the speech. ' +
      'He heard the real one once. He says he would rather keep it.',
    changes: [
      personChange(
        'orator_square_lost_bram', 'bram', 'does not stay for the speech',
        '{cast:bram} collects the town\'s fee and does not stay for the speech.',
        'loss',
      ),
      hookChange(
        'orator_square_lost_licence', 'Licensed', 'what the town allows',
        '{name} holds the town\'s licence. He may speak at noon, in the square, about what the town allows. Bread is not on the list.',
        'loss',
      ),
    ],
  },
});

export const FIRST_THREAD_ORATOR: readonly UnifiedActionTemplate[] = [
  ORATOR_WITHOUT_A_CROWD,
  ORATOR_PAY_FOR_THE_DOOR,
  ORATOR_THE_OTHER_CRATE,
  ORATOR_THE_PAINTED_SQUARE,
];
