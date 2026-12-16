/**
 * The Street Orator's own thread: what a crowd does with his words, and what he does
 * with a seat.
 *
 * His opening scene (`CO-DEMAGOGUE`) has guildmaster Orsolo offering a council seat, a
 * house and a wage through a man in a good coat. He tells the square about the offer
 * (pole a) or takes the coat (pole b).
 *
 * - Told the square: `without_a_crowd` (a dismissed guard, Bram Holt, needs the speech
 *   said again for a hearing). Said, `pay_for_the_door` (a baker, Sela Marsh, wants
 *   him to raise money). Not said, `the_other_crate` (Dace Orrin is giving the speech
 *   with a worse ending). Either way `the_painted_square` closes it: Orsolo's second
 *   offer, a licence.
 * - Took the coat: `his_old_crate` (an apprentice, Hob Farrow, stands on the crate and
 *   talks about him), then `forty_marks` (Sela brings the bakers' petition to the
 *   chamber door, and Orsolo's man would rather it went through the guild).
 *
 * The half-measure ("he will think about it") goes the first way, so those scenes say
 * he last spoke in the square and never that he was moved along. Shape:
 * `first-thread-shared.ts`.
 *
 * A season after `forty_marks`, whichever way it went: `the_licence` (took the coat: the
 * council is to vote on licensing speakers in the square, which would take Hob Farrow off
 * the crate, and he still has a vote and a voice).
 */

import type { UnifiedActionTemplate } from '../../types/unifiedAction';
import {
  THREAD_ANSWER_DELAY_TICKS,
  THREAD_AFTER_DELAY_TICKS,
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

export const ORATOR_WITHOUT_A_CROWD_ID = 'first.orator.without_a_crowd';
export const ORATOR_PAY_FOR_THE_DOOR_ID = 'first.orator.pay_for_the_door';
export const ORATOR_THE_OTHER_CRATE_ID = 'first.orator.the_other_crate';
export const ORATOR_THE_PAINTED_SQUARE_ID = 'first.orator.the_painted_square';
export const ORATOR_HIS_OLD_CRATE_ID = 'first.orator.his_old_crate';
export const ORATOR_FORTY_MARKS_ID = 'first.orator.forty_marks';
export const ORATOR_THE_LICENCE_ID = 'first.orator.the_licence';

/** Saying a speech again, exactly, to one man in a quiet room. */
const WITHOUT_A_CROWD_DIFFICULTY = 0.5;
/** Asking a crowd for money instead of anger. */
const PAY_FOR_THE_DOOR_DIFFICULTY = 0.55;
/** Taking a warm crowd back from his own words. */
const OTHER_CRATE_DIFFICULTY = 0.55;
/** Turning down the first comfortable thing anyone has offered him. */
const PAINTED_SQUARE_DIFFICULTY = 0.45;
/** Climbing back onto the crate in the coat he was bought with. */
const HIS_OLD_CRATE_DIFFICULTY = 0.55;
/** Spending the seat on the first thing it was ever asked for. */
const FORTY_MARKS_DIFFICULTY = 0.5;
/** Defending, from a council seat, the right of a boy to stand on a crate and insult him. */
const THE_LICENCE_DIFFICULTY = 0.55;

const bram = threadPerson('bram', 'Bram Holt', 'guard', 'dismissed_guard');
const sela = threadPerson('sela', 'Sela Marsh', 'civilian', 'baker');
const dace = threadPerson('dace', 'Dace Orrin', 'wanderer', 'man_on_a_crate');
const hob = threadPerson('hob', 'Hob Farrow', 'laborer', 'apprentice_on_the_crate');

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
    '{cast:bram} was one of the guards who stopped to listen. The morning after {name} last spoke in the market square, the bakers\' street marched on the granary with his words in their mouths. ' +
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
    threadMark('debt', 'Forty people are held for a speech he could not repeat'),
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
    SEED_THE_PAINTED_SQUARE('Guildmaster Orsolo has noticed that the street orator can fill a hat as well as a square.'),
    threadEvent('{name} raised the price of a granary door from a market crowd, and six people came out of a lock-house.'),
  ],
  onLost: [
    threadBond('sela', false),
    threadMark('debt', 'Six people are held through the winter for his speech'),
    SEED_THE_PAINTED_SQUARE('The street orator could not raise the price of a door. Guildmaster Orsolo has noticed that too.'),
    threadEvent('{cast:sela} took a hat of coppers back to the bakers\' street. Six people will winter in the lock-house.'),
  ],
  wonEnding: {
    overview:
      'With the bakers\' four it came to thirteen. {cast:sela} said the extra two would buy the six a meal on the way out, and that she was keeping the button. ' +
      '{cast:bram} carried the money, since a magistrate would rather take silver from a man who used to be a guard. ' +
      '{name} was hoarse for two days. Nobody had told him to stop.',
    changes: [
      personChange(
        'orator_door_won_sela', 'sela', 'paid for the door',
        '{cast:sela} paid for the door and brought the last six home. The bakers\' street knows whose voice filled the hat.',
        'gain',
      ),
      hookChange(
        'orator_door_won_town', 'A Voice That Fills A Hat', 'has noticed',
        'The town has noticed that the man on the crate can raise money as well as noise. It is deciding what to do about that.',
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
      lost: 'The crowd opened, and he stopped halfway, as a man does who has been told to stop too often.',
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
    SEED_THE_PAINTED_SQUARE('The street orator talked a crowd out of a granary. Guildmaster Orsolo has heard.'),
    threadEvent('{name} climbed onto a crate beside a man giving his speech, and finished it differently. A granary stood through the night.'),
  ],
  onLost: [
    threadBond('bram', false),
    threadMark('reputation_note', 'A granary burned on his words'),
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
  description: 'Guildmaster Orsolo has a second offer for {name}: a licence to speak, in a painted square, at set hours.',
  purposeLine: 'Answer the town',
  cast: [bram],
  scene:
    '{cast:bram} has work again. He is warden of the market, with a stick and a ledger, and he has come on the town\'s business and is not proud of it. ' +
    'The town has painted a square on the flagstones by the fountain. On market days, from noon until the second bell, {name} may stand in it and speak, and no guard will move him along. ' +
    'There is a small fee to the town. There is a list of things the square is not for, and the price of bread is first on it. ' +
    '{cast:bram} holds out the licence. It has guildmaster Orsolo\'s seal on it. He says it is the second thing that man has offered {name}, and waits to hear what he makes of this one.',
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
    initiation: 'Guildmaster Orsolo has had a square painted for {name} to speak in, with hours and a list.',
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
    threadMark('mystical_contract', 'Licensed by the town to speak at noon, about what the town allows'),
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

export const ORATOR_HIS_OLD_CRATE: UnifiedActionTemplate = threadScene({
  id: ORATOR_HIS_OLD_CRATE_ID,
  name: 'His Old Crate',
  reach: 'heart',
  difficulty: HIS_OLD_CRATE_DIFFICULTY,
  stakes: {
    goal: 'tell the square what is said in the council chamber',
    risk: 'walk past his old crate in the good coat',
    won: 'told the square what is said in the council chamber',
    lost: 'walked past his old crate in the good coat',
  },
  description: 'There is a new man on the crate {name} used to stand on, and what he talks about is {name}.',
  purposeLine: 'Climb up beside him',
  cast: [hob],
  scene:
    '{name} took what guildmaster Orsolo offered. He has sat in the council chamber through a season of meetings, and the price of bread has not come up. ' +
    'There is a new man on the crate in the market square. {cast:hob} is a cooper\'s apprentice with a thin voice, and his subject is {name}: the coat, the house, the wage, and what the bakers\' street got for them. ' +
    'People stop for him. {name} is crossing the square in the good coat. {cast:hob} has seen him, and is pointing.',
  won: '{name} climbed onto the crate beside him and told the square what is said in the chamber when bread comes up: nothing, and who says it. {cast:hob} moved over to make room.',
  lost: '{name} kept walking. {cast:hob} described the coat to the square until it was out of sight, and the square laughed.',
  dealTags: ['presence', 'social'],
  cards: [
    {
      id: 'orator.turn_his_feet',
      name: 'Turn His Feet',
      sphere: 'force',
      cost: 1,
      picture: 'generic.strength',
      effect: 'Turn his feet toward the crate, the way they turned every morning for years.',
      won: 'His feet knew the way and took it.',
      lost: 'His feet turned, and he stood at the foot of the crate and did not climb.',
    },
    {
      id: 'orator.weigh_the_coat',
      name: 'Weigh The Coat',
      sphere: 'matter',
      cost: 2,
      picture: 'generic.matter',
      effect: 'Make the good coat hang on him like a wet sack, so that he feels what he is carrying.',
      won: 'The coat hung on him like a debt, and he took it off to speak.',
      lost: 'The coat hung heavy, and he pulled it closer against the wind.',
    },
  ],
  told: {
    initiation: 'A new man stands on {name}\'s old crate and tells the square what {name} was bought for.',
    success: '{name} climbed back onto his old crate and told the square what the council says about bread.',
    failure: '{name} walked past his old crate in the guildmaster\'s coat while the square laughed.',
  },
  onWon: [
    threadBond('hob', true),
    threadSeed(ORATOR_FORTY_MARKS_ID, THREAD_CLOSE_DELAY_TICKS, 'The bakers\' street has heard that the man in the good coat still has a voice. It is writing something down.'),
    threadEvent('{name} stood on a crate beside {cast:hob} and told the market what is said about bread in the council chamber.'),
  ],
  onLost: [
    threadBond('hob', false),
    threadMark('reputation_note', 'Walked past his old crate in the guildmaster\'s coat'),
    threadSeed(ORATOR_FORTY_MARKS_ID, THREAD_CLOSE_DELAY_TICKS, 'The bakers\' street has one councillor it knows by name. It is writing something down.'),
    threadEvent('{cast:hob} speaks in the market square most mornings. His subject is {name}, and a coat.'),
  ],
  wonEnding: {
    overview:
      'Orsolo\'s man was at the back of the crowd by the end, writing. {name} still has the seat, until somebody takes it from him, and the square knows what is said there. ' +
      '{cast:hob} asked him afterwards how he made his voice carry. {name} showed him.',
    changes: [
      personChange(
        'orator_crate_b_won_hob', 'hob', 'made room on the crate',
        '{cast:hob} made room on the crate. He has been shown how to make a thin voice carry.',
        'gain',
      ),
      hookChange(
        'orator_crate_b_won_seat', 'A Seat That Talks', 'what is said in the chamber',
        'The square has heard what is said in the chamber from a man who sits there. Guildmaster Orsolo knows who told it.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The house is warm and the wage comes every month. {cast:hob} is on the crate most mornings. He is not good, but he is getting better, and he has a subject. ' +
      'The children of the bakers\' street have a game now. One of them wears a sack for a coat, and the others walk behind him and ask the price of bread.',
    changes: [
      personChange(
        'orator_crate_b_lost_hob', 'hob', 'has a subject',
        '{cast:hob} has a subject, and it is {name}. He is getting better at it.',
        'loss',
      ),
      hookChange(
        'orator_crate_b_lost_game', 'The Coat', 'have a game',
        'The children of the bakers\' street have a game about a man in a good coat. It will outlast the coat.',
        'loss',
      ),
    ],
  },
});

export const ORATOR_FORTY_MARKS: UnifiedActionTemplate = threadScene({
  id: ORATOR_FORTY_MARKS_ID,
  name: 'Forty Marks',
  reach: 'heart',
  difficulty: FORTY_MARKS_DIFFICULTY,
  stakes: {
    goal: 'carry the bakers\' petition in and read it aloud',
    risk: 'send the bakers\' petition through the guild',
    won: 'carried the bakers\' petition in and read it aloud',
    lost: 'sent the bakers\' petition through the guild',
  },
  description: 'A baker has waited since morning at the door of the council chamber. She needs a councillor to carry a petition in.',
  purposeLine: 'Carry it in',
  cast: [sela],
  scene:
    '{cast:sela} is a baker. When {name} spoke in the square she used to bring him a heel of bread. ' +
    'She has waited at the door of the council chamber since morning with a petition: forty marks and thumbprints from the bakers\' street, asking the council to fix the price of a loaf. ' +
    'It is not heard unless a councillor carries it in. ' +
    'Guildmaster Orsolo\'s man is standing behind her in his good coat. He says, pleasantly, that petitions go through the guild, and that the guild will give it every attention. ' +
    '{cast:sela} holds it out to {name}.',
  won: '{name} took the petition into the chamber and read it aloud, all forty names, in the voice he used on the crate. Nobody had told the council he still had it.',
  lost: '{name} said the guild was the proper way. Orsolo\'s man took the petition from {cast:sela} himself, and thanked her.',
  dealTags: ['presence', 'social'],
  cards: [
    {
      id: 'orator.his_old_voice',
      name: 'His Old Voice',
      sphere: 'spirit',
      cost: 2,
      picture: 'generic.crowd',
      effect: 'Give him back the voice that carried across the square, for the length of forty names.',
      won: 'The old voice came, and the chamber had no crate to move him off.',
      lost: 'The old voice came up as far as his throat, and he cleared it and spoke softly.',
    },
    {
      id: 'orator.warm_the_paper',
      name: 'Warm The Paper',
      sphere: 'life',
      cost: 1,
      picture: 'generic.warmth',
      effect: 'Make the petition warm in his hands like a loaf, so that he cannot hold it as a piece of paper.',
      won: 'The paper was warm as bread, and he carried it in with both hands.',
      lost: 'The paper was warm, and he handed it on before it could burn him.',
    },
  ],
  told: {
    initiation: 'The bakers\' street has brought a petition on the price of bread to the one councillor it knows.',
    success: '{name} read the bakers\' petition aloud in the council chamber, all forty names.',
    failure: '{name} sent the bakers\' petition through the guild, and it has not been heard of since.',
  },
  onWon: [
    threadSeed(ORATOR_THE_LICENCE_ID, THREAD_AFTER_DELAY_TICKS, 'Guildmaster Orsolo has had enough of crates. He has a by-law drafted.'),
    threadBond('sela', true),
    { kind: 'reputation_tally', key: 'heart.positive', delta: 1 },
    threadEvent('{name} read a petition from the bakers\' street in the council chamber. It was the first time the price of bread was put to a vote.'),
  ],
  onLost: [
    threadSeed(ORATOR_THE_LICENCE_ID, THREAD_AFTER_DELAY_TICKS, 'Guildmaster Orsolo has had enough of crates. He has a by-law drafted.'),
    threadBond('sela', false),
    threadMark('betrayal', 'Sent the bakers\' petition through the guild'),
    threadEvent('{cast:sela} gave a petition with forty marks on it to guildmaster Orsolo\'s man, because {name} would not carry it.'),
  ],
  wonEnding: {
    overview:
      'The council did not fix the price. It voted to consider it, eleven to four, which is the first time bread has been voted on at all. ' +
      'Guildmaster Orsolo did not look at him. The seat will be gone at the next election, and the man in the good coat has already said so. ' +
      '{cast:sela} heard the reading from the door. She said it was the same voice, and that it was about time.',
    changes: [
      personChange(
        'orator_marks_won_sela', 'sela', 'heard the reading from the door',
        '{cast:sela} heard the reading from the door. The bakers\' street has a councillor, for as long as he lasts.',
        'gain',
      ),
      hookChange(
        'orator_marks_won_seat', 'A Seat He Will Lose', 'at the next election',
        'Guildmaster Orsolo will have the seat back at the next election. Until then it votes on bread.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The petition went through the guild. It has not come out. ' +
      '{cast:sela} did not argue. She said she had told the street he would carry it, and that she would go and tell them something else now. ' +
      'The bakers\' street sends nothing to the council any more. It sends people to the square, to listen to whoever is on the crate.',
    changes: [
      personChange(
        'orator_marks_lost_sela', 'sela', 'tell them something else',
        '{cast:sela} has gone to tell them something else about him. She will not wait at that door again.',
        'loss',
      ),
      hookChange(
        'orator_marks_lost_drawer', 'Forty Marks In A Drawer', 'has not come out',
        'A petition with forty marks on it went into the guild and has not come out. The bakers\' street knows who let it go there.',
        'loss',
      ),
    ],
  },
});

export const ORATOR_THE_LICENCE: UnifiedActionTemplate = threadScene({
  id: ORATOR_THE_LICENCE_ID,
  name: 'The Licence',
  reach: 'heart',
  difficulty: THE_LICENCE_DIFFICULTY,
  stakes: {
    goal: 'speak against the licence, from his old crate',
    risk: 'vote for the licence with the guild',
    won: 'spoke against the licence, from his old crate',
    lost: 'voted for the licence with the guild',
  },
  description: 'The council is to vote on licensing speakers in the square. It would silence the apprentice who stands on {name}\'s old crate.',
  purposeLine: 'Speak against it',
  cast: [hob, sela],
  scene:
    'Guildmaster Orsolo has a by-law before the council: no person to address a crowd in the market square without a licence from the guild, on pain of the stocks. It will pass by two votes if {name} votes with his coat. ' +
    'Everybody knows whom it is for. {cast:hob} is on the crate every market day now, and half of what he says is about a man who sold his voice for a seat. He is not kind, and he is not wholly wrong, and the crowd is growing. ' +
    'It would be pleasant not to hear it any more. Orsolo\'s man has pointed that out. ' +
    '{name} began on that crate. Nobody licensed him. ' +
    'The vote is at noon. The crate is in the square, and it is market day, and {cast:hob} has not arrived yet.',
  won: '{name} walked out of the chamber before the vote, in the coat, and got up on the crate. He told the square what was being voted on upstairs, and by whom. When {cast:hob} arrived he found his place taken, and stood and listened.',
  lost: '{name} voted with the guild. It passed by two. He told himself the boy would get a licence if he asked civilly. Orsolo\'s man shook his hand in the corridor.',
  dealTags: ['presence', 'social'],
  cards: [
    {
      id: 'orator.the_first_morning',
      name: 'The First Morning',
      sphere: 'time',
      cost: 1,
      picture: 'generic.memory',
      effect: 'Give him back his own first morning on the crate: the splinters, and nobody stopping him.',
      won: 'He remembered the first morning, with his knees shaking and no one\'s leave. He owed that to whoever came next.',
      lost: 'He remembered the first morning. He had been saying something worth hearing, he thought. This boy only sneers.',
    },
    {
      id: 'orator.the_coat_is_only_a_coat',
      name: 'Only A Coat',
      sphere: 'spirit',
      cost: 2,
      picture: 'generic.oath',
      effect: 'Take the weight out of the good coat, so that it sits on him like any other.',
      won: 'The coat was only cloth. A man could climb onto a crate in it.',
      lost: 'The coat was only cloth. It was also warm, and he had got used to it.',
    },
  ],
  told: {
    initiation: 'The council is to vote on a licence for speakers in the square, and {name} has the deciding voice.',
    success: '{name} left the council chamber and spoke against the speakers\' licence from his old crate.',
    failure: '{name} voted with the guild to license speakers in the market square.',
  },
  onWon: [
    threadBond('hob', true),
    threadBond('sela', true),
    { kind: 'reputation_tally', key: 'heart.positive', delta: 1 },
    threadEvent('{name} spoke from his old crate against the guild\'s licence for speakers. {cast:hob}, who was its target, stood in the crowd.'),
  ],
  onLost: [
    threadBond('hob', false),
    threadMark('betrayal', 'Voted to license the crate he started on'),
    threadEvent('The council licensed speaking in the square by two votes. {name}\'s was one of them, and {cast:hob} was in the stocks within the month.'),
  ],
  wonEnding: {
    overview:
      'The by-law failed, since half the council could hear the square from the chamber windows and lost its nerve. Orsolo has let it be known that the seat is finished, if it was not before. ' +
      '{cast:hob} got up after him and said that it changed nothing about the coat. Then he said that it changed something. He is not a graceful speaker yet. ' +
      '{cast:sela} sent a heel of bread up to the crate by a child. He ate it standing there, in front of everyone, as he used to.',
    changes: [
      personChange(
        'orator_licence_won_hob', 'hob', 'changed something',
        '{cast:hob} said from the crate that it changed something. He still talks about the coat, and now about the day its owner climbed up in it.',
        'gain',
      ),
      hookChange(
        'orator_licence_won_crate', 'An Unlicensed Crate', 'failed',
        'The by-law failed. Anybody may stand on a crate in that square and say what they like about him, and he saw to it.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:hob} did not ask civilly for a licence. He spoke on the next market day, without one, and was put in the stocks for it, which drew a larger crowd than he had ever had on the crate. ' +
      'The square is quiet on market days now. The bakers\' street says what it has to say indoors. ' +
      '{name} passes the stocks on his way to the chamber. The crate has been taken away for firewood. He did not see who took it.',
    changes: [
      personChange(
        'orator_licence_lost_hob', 'hob', 'put in the stocks',
        '{cast:hob} was put in the stocks for speaking without a licence. He has a great deal more to say about the man in the coat.',
        'loss',
      ),
      hookChange(
        'orator_licence_lost_square', 'A Quiet Square', 'taken away for firewood',
        'The crate has been taken away for firewood, and the square is quiet. He began there, and he voted it shut.',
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
  ORATOR_HIS_OLD_CRATE,
  ORATOR_FORTY_MARKS,
  ORATOR_THE_LICENCE,
];
