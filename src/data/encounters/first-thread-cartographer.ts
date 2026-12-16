/**
 * The Cartographer's own thread: what a true line costs.
 *
 * His opening scene (`CO-CARTOGRAPHER`) has a pass no map shows, and at the bottom of it
 * a village of forty people who have never paid a tax. Their headwoman, Ilse, fed him
 * for three days. He draws the pass (pole a), or he leaves the corner blank and writes
 * "impassable" beside it (pole b).
 *
 * - Drew it: `the_second_commission` (the king's surveyor wants the rest of the corner,
 *   and Ilse's grandson has walked the pass to find him), then `a_map_for_ilse` (the
 *   village wants its own bounds drawn, to hold at court).
 * - Left it blank: `black_hands` (the king's surveyor has been thinking about that
 *   corner), then `the_paces` (Ilse asks him to burn his field notes, the only true
 *   record there is).
 *
 * The half-measure (the pass drawn, the village left off) goes the first way, so those
 * scenes speak of the road and never say the village is already on the map.
 * Shape: `first-thread-shared.ts`.
 *
 * A season after either close: `the_hill_survey` (drew it: the king's surveyor offers him
 * every hill pass in the west, where there will be more villages like Ilse's) and
 * `below_the_rockfall` (left it blank: the surveyor went up to test the word "impassable"
 * and is lying under the pass with a broken leg).
 */

import type { UnifiedActionTemplate } from '../../types/unifiedAction';
import {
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

export const CARTOGRAPHER_THE_SECOND_COMMISSION_ID = 'first.cartographer.the_second_commission';
export const CARTOGRAPHER_A_MAP_FOR_ILSE_ID = 'first.cartographer.a_map_for_ilse';
export const CARTOGRAPHER_BLACK_HANDS_ID = 'first.cartographer.black_hands';
export const CARTOGRAPHER_THE_PACES_ID = 'first.cartographer.the_paces';
export const CARTOGRAPHER_THE_HILL_SURVEY_ID = 'first.cartographer.the_hill_survey';
export const CARTOGRAPHER_BELOW_THE_ROCKFALL_ID = 'first.cartographer.below_the_rockfall';

/** Refusing the best commission he has ever been offered. */
const THE_SECOND_COMMISSION_DIFFICULTY = 0.55;
/** Standing in a court with his name on somebody else's claim. */
const A_MAP_FOR_ILSE_DIFFICULTY = 0.55;
/** Telling the king's man no, and that it is a no. */
const BLACK_HANDS_DIFFICULTY = 0.6;
/** Burning the truest thing he has made. */
const THE_PACES_DIFFICULTY = 0.6;
/** Putting a condition on the best commission he will ever be offered. */
const HILL_SURVEY_DIFFICULTY = 0.5;
/** Three days carrying a man the long way, with warm fires an hour off in the other direction. */
const BELOW_THE_ROCKFALL_DIFFICULTY = 0.6;

const ilse = threadPerson('ilse', 'Ilse Varga', 'elder', 'headwoman_of_the_hidden_village');
const tam = threadPerson('tam', 'Tam Varga', 'civilian', 'grandson_of_the_headwoman');
const pym = threadPerson('pym', 'Renward Pym', 'clerk', 'surveyor_to_the_king');

export const CARTOGRAPHER_THE_SECOND_COMMISSION: UnifiedActionTemplate = threadScene({
  id: CARTOGRAPHER_THE_SECOND_COMMISSION_ID,
  name: 'The Second Commission',
  reach: 'eye',
  difficulty: THE_SECOND_COMMISSION_DIFFICULTY,
  stakes: {
    goal: 'refuse the commission and go warn the village',
    risk: 'take the commission for the high pastures',
    won: 'refused the commission and went to warn the village',
    lost: 'took the commission for the high pastures',
  },
  description: 'The king\'s surveyor wants the rest of the eastern corner drawn. The headwoman\'s grandson has walked the pass alone to find {name}.',
  purposeLine: 'Put the charcoal down',
  cast: [pym, tam],
  scene:
    '{cast:pym} is surveyor to the king, and he is pleased. The pass is the best line on the eastern sheet. A road is going through it by autumn. ' +
    'Now the king wants the rest of that corner: the high pastures, the springs, the summer tracks. Three crowns a sheet, and {name}\'s name in the margin. He has never had his name in a margin. ' +
    '{cast:tam} is sitting on the step outside. He is nine, he watched {name} draw, and he has walked the pass by himself with a message from his grandmother. ' +
    'The message is short. The high pastures are where the village means to take its flocks when the soldiers come. She asks whether he is going to draw those too.',
  won: '{name} told {cast:pym} that he had drawn the last thing he would draw in that corner. Then he took the boy by the hand and walked him back up the pass. He told the village, standing in front of all of them, exactly what was on the king\'s sheet and where the road would run.',
  lost: '{name} told the boy to say that maps only show what is there. He took the commission. {cast:tam} looked at the charcoal, and at him, and went home by himself.',
  dealTags: ['insight', 'journey'],
  cards: [
    {
      id: 'cartographer.the_boy_watching',
      name: 'The Boy Watching',
      sphere: 'life',
      cost: 1,
      picture: 'generic.mercy',
      effect: 'Bring back the weight of the boy leaning on his shoulder to watch the line go down.',
      won: 'He felt the boy at his shoulder again, and could not draw with that weight there.',
      lost: 'He felt the boy at his shoulder, and remembered that the boy had been delighted.',
    },
    {
      id: 'cartographer.a_line_is_a_road',
      name: 'A Line Is A Road',
      sphere: 'mind',
      cost: 2,
      picture: 'generic.focus',
      effect: 'Let him see his own best line as the king\'s men see it: a way in.',
      won: 'He saw the line with soldiers walking on it, and put the charcoal down.',
      lost: 'He saw the line, and it was still the truest he had ever made.',
    },
  ],
  told: {
    initiation: 'The king wants the rest of the eastern corner drawn, and a boy from the hidden village has come to ask {name} whether he will.',
    success: '{name} refused the king\'s second commission and warned the hidden village what his map had shown.',
    failure: '{name} took the king\'s commission to draw the village\'s high pastures.',
  },
  onWon: [
    threadBond('tam', true),
    threadBond('pym', false),
    { kind: 'reputation_tally', key: 'eye.positive', delta: 1 },
    threadSeed(CARTOGRAPHER_A_MAP_FOR_ILSE_ID, THREAD_CLOSE_DELAY_TICKS, 'The village knows what is on the king\'s sheet. Its headwoman has been thinking about what a map can be made to do.'),
    threadEvent('{name} turned down three crowns a sheet and walked {cast:tam} home up the pass he drew.'),
  ],
  onLost: [
    threadBond('tam', false),
    threadMark('betrayal', 'Drew the high pastures where the village meant to hide its flocks'),
    threadSeed(CARTOGRAPHER_A_MAP_FOR_ILSE_ID, THREAD_CLOSE_DELAY_TICKS, 'The high pastures are on the king\'s sheet, in {name}\'s hand. The headwoman has been thinking about what a map can be made to do.'),
    threadEvent('{name} is drawing the high pastures for the king. {cast:tam} carried the answer home.'),
  ],
  wonEnding: {
    overview:
      'The village did not thank him. It listened, and then it moved the flocks to a valley he had never seen, and nobody offered to show him. ' +
      'Ilse fed him, since he had walked a long way. She did not sit with him while he ate. ' +
      '{cast:tam} walked him to the top of the pass. He asked whether a map could be made that told lies. {name} said he was beginning to wonder about that himself.',
    changes: [
      personChange(
        'cartographer_second_won_tam', 'tam', 'walked him to the top of the pass',
        '{cast:tam} walked him to the top of the pass. The boy has not forgiven the line, and has not given up on him.',
        'gain',
      ),
      hookChange(
        'cartographer_second_won_valley', 'A Valley He Has Never Seen', 'moved the flocks',
        'The village moved the flocks before the road came. There is a valley in that corner that he has chosen not to look for.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The pastures took him a month. They are good sheets. His name is in the margin, in a clerk\'s hand, spelt wrong. ' +
      'The soldiers found the flocks in the first week of the road. There was nowhere to take them that was not on a sheet. ' +
      '{cast:pym} says he has a real gift for it. He means finding things.',
    changes: [
      personChange(
        'cartographer_second_lost_pym', 'pym', 'a real gift for it',
        '{cast:pym} says he has a real gift for it, and has more corners for him. He is the king\'s man now.',
        'mixed',
      ),
      hookChange(
        'cartographer_second_lost_flocks', 'Nowhere That Was Not On A Sheet', 'found the flocks',
        'The soldiers found the flocks in the first week. Everything the village had to hide with, he drew.',
        'loss',
      ),
    ],
  },
});

export const CARTOGRAPHER_A_MAP_FOR_ILSE: UnifiedActionTemplate = threadScene({
  id: CARTOGRAPHER_A_MAP_FOR_ILSE_ID,
  name: 'A Map For Ilse',
  reach: 'eye',
  difficulty: A_MAP_FOR_ILSE_DIFFICULTY,
  stakes: {
    goal: 'draw the village\'s bounds and swear to them',
    risk: 'tell her his maps have done enough',
    won: 'drew the village\'s bounds and swore to them',
    lost: 'told her his maps had done enough',
  },
  description: 'The headwoman of the village {name} put a road to has come down the pass herself. She wants a map of her own, to hold up in the king\'s court.',
  purposeLine: 'Draw it for them',
  cast: [ilse, tam],
  scene:
    '{cast:ilse} has come down the pass herself, on the king\'s new road, with {cast:tam} carrying her bundle. She has never been this far from home. ' +
    'She has learned something on the way. The king\'s court will hear a claim to land, if the claim comes with a map, drawn true and sworn by the one who paced it. The lord who has been granted her valley has no such map. Nobody has. ' +
    'She says it without warmth: he found them for the king. He can find them for themselves. Every field, every spring, every wall, with the names the village calls them. ' +
    'It would mean standing in a court, against a lord, with his hand on his own line.',
  won: '{name} paced the whole valley again, with {cast:tam} carrying the chain, and drew every field under the name its owner gave it. Then he stood up in the king\'s court and swore to it, pace by pace, while the lord\'s lawyer looked for an error and could not find one.',
  lost: '{name} said that his maps had done that valley enough harm, and that he would not draw it again for anyone. {cast:ilse} said that was a fine thing to discover now. She picked up her bundle herself.',
  dealTags: ['craft', 'presence'],
  cards: [
    {
      id: 'cartographer.the_names_they_use',
      name: 'The Names They Use',
      sphere: 'time',
      cost: 1,
      picture: 'generic.memory',
      effect: 'Bring back the three days he was fed there, and every field name he heard at that table.',
      won: 'The names came back to him one by one, and a map with those on it was a different thing.',
      lost: 'The names came back to him, and each one was a face he did not want to look at.',
    },
    {
      id: 'cartographer.a_steady_oath',
      name: 'A Steady Oath',
      sphere: 'spirit',
      cost: 2,
      picture: 'generic.oath',
      effect: 'Give his voice the plainness of a man reading his own measurements.',
      won: 'He swore to the paces as he would read them from his book, and nobody in the court doubted a figure.',
      lost: 'He practised the oath in his head and heard his voice shake on the first line.',
    },
  ],
  told: {
    initiation: 'The headwoman of the hidden village wants {name} to draw her people\'s land and swear to it in the king\'s court.',
    success: '{name} drew the village\'s own bounds and swore to them in the king\'s court.',
    failure: '{name} refused to draw a map for the village his first map had exposed.',
  },
  onWon: [
    threadSeed(CARTOGRAPHER_THE_HILL_SURVEY_ID, THREAD_AFTER_DELAY_TICKS, 'The king liked his new road. He wants the rest of the western hills drawn by the same hand.'),
    threadBond('ilse', true),
    threadBond('tam', true),
    { kind: 'reputation_tally', key: 'eye.positive', delta: 1 },
    threadEvent('{name} swore in the king\'s court to a map of {cast:ilse}\'s valley, drawn under the village\'s own names.'),
  ],
  onLost: [
    threadSeed(CARTOGRAPHER_THE_HILL_SURVEY_ID, THREAD_AFTER_DELAY_TICKS, 'The king liked his new road. He wants the rest of the western hills drawn by the same hand.'),
    threadBond('ilse', false),
    threadMark('debt', 'Would not draw the one map that could have helped the village he exposed'),
    threadEvent('{cast:ilse} walked back up the pass without a map. The lord\'s grant to her valley stands unchallenged.'),
  ],
  wonEnding: {
    overview:
      'The court found for the village. It pays a tax now, like everybody, and it holds its fields by a sheet with his name on it, spelt right. ' +
      '{cast:ilse} said that it was not forgiveness. She said it was more useful than forgiveness. She sent bread. ' +
      '{cast:tam} has kept the chain. He has started pacing the lane outside his grandmother\'s door and writing the numbers on a slate.',
    changes: [
      personChange(
        'cartographer_map_won_ilse', 'ilse', 'She sent bread',
        '{cast:ilse} says it is not forgiveness. She sent bread. Her village holds its fields by his map.',
        'gain',
      ),
      personChange(
        'cartographer_map_won_tam', 'tam', 'kept the chain',
        '{cast:tam} has kept the chain, and is pacing the lane outside his grandmother\'s door.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:ilse} found a clerk in the town to draw it. He had never seen the valley. The lord\'s lawyer took the sheet apart in a morning. ' +
      'The grant stands. The village pays rent on fields it cleared. ' +
      '{name} has not drawn anything since that he is proud of. He had one honest use for a true line, and it frightened him.',
    changes: [
      personChange(
        'cartographer_map_lost_ilse', 'ilse', 'found a clerk in the town',
        '{cast:ilse} found a clerk in the town to draw it, and lost. She asked {name} first.',
        'loss',
      ),
      hookChange(
        'cartographer_map_lost_rent', 'Rent On Their Own Fields', 'pays rent on fields it cleared',
        'The village pays rent on fields it cleared. His first map found them, and he would not draw the second.',
        'loss',
      ),
    ],
  },
});

export const CARTOGRAPHER_BLACK_HANDS: UnifiedActionTemplate = threadScene({
  id: CARTOGRAPHER_BLACK_HANDS_ID,
  name: 'Black Hands',
  reach: 'eye',
  difficulty: BLACK_HANDS_DIFFICULTY,
  stakes: {
    goal: 'tell the surveyor he will not draw that corner',
    risk: 'swear again that the corner is impassable',
    won: 'told the surveyor he would not draw that corner',
    lost: 'swore again that the corner was impassable',
  },
  description: 'The king\'s surveyor has been looking at the blank corner of {name}\'s map. He has come to ask about it a second time.',
  purposeLine: 'Say that it is a no',
  cast: [pym],
  scene:
    '{cast:pym} is surveyor to the king, and he is a careful man. He has {name}\'s eastern sheet unrolled on the table, with a weight on each corner. ' +
    'Every other inch of it is paced twice. One corner is blank, with one word beside it, in a hand that pressed too hard. ' +
    'He says that he has known {name}\'s work for ten years and has never seen him write a word where a line would go. He says he is not accusing anybody. He would simply like to hear it again. ' +
    'It is the only lie on the hide. {name} knows it every time the sheet is unrolled, and it is unrolled now.',
  won: '{name} told him that the corner was not impassable. He said that there was something in it, that he had chosen not to draw it, and that he would not draw it for the king or for anyone. {cast:pym} took the weights off the sheet one at a time.',
  lost: '{name} swore to it again: rockfall, no footing, impassable. He added a second word to the sheet to make it look considered. {cast:pym} watched him write it, and made a small note of his own.',
  dealTags: ['presence', 'insight'],
  cards: [
    {
      id: 'cartographer.the_word_on_the_hide',
      name: 'The Word On The Hide',
      sphere: 'entropy',
      cost: 1,
      picture: 'generic.decay',
      effect: 'Make the one false word on the sheet ugly to him, like a blot on a clean line.',
      won: 'He could not look at the word and say it again aloud.',
      lost: 'He looked at the word, and found it easier to defend than to take back.',
    },
    {
      id: 'cartographer.forty_at_table',
      name: 'Forty At Table',
      sphere: 'life',
      cost: 2,
      picture: 'generic.warmth',
      effect: 'Bring him the smell of the headwoman\'s bread, and the count of those who ate it with him.',
      won: 'He thought of them at table, and found that a refusal protected them better than a lie.',
      lost: 'He thought of them at table, and lied harder for their sake.',
    },
  ],
  told: {
    initiation: 'The king\'s surveyor has asked {name} a second time about the blank corner of his map.',
    success: '{name} told the king\'s surveyor that the corner is not impassable and that he will not draw it.',
    failure: '{name} swore again to the king\'s surveyor that the eastern corner is impassable.',
  },
  onWon: [
    threadBond('pym', true),
    { kind: 'reputation_tally', key: 'eye.positive', delta: 1 },
    threadSeed(CARTOGRAPHER_THE_PACES_ID, THREAD_CLOSE_DELAY_TICKS, 'The king\'s surveyor knows the corner is a refusal and not a rockfall. The headwoman has heard that questions were asked.'),
    threadEvent('{name} told {cast:pym} that the blank corner is blank by his own choice.'),
  ],
  onLost: [
    threadBond('pym', false),
    threadMark('concealed_action', 'Swore twice to the king\'s surveyor that an open pass is impassable'),
    threadSeed(CARTOGRAPHER_THE_PACES_ID, THREAD_CLOSE_DELAY_TICKS, 'The king\'s surveyor has made a note about the eastern corner. The headwoman has heard that questions were asked.'),
    threadEvent('{name} swore a second time that the eastern corner cannot be crossed. {cast:pym} wrote something down.'),
  ],
  wonEnding: {
    overview:
      '{cast:pym} was quiet for some time. Then he said that a surveyor who lies is finished, and that a surveyor who refuses is only expensive. ' +
      'He rolled the sheet up. He said the king has a great many corners, and that he personally was in no hurry over this one. ' +
      'The word is still on the hide. It is no longer a lie between the two of them.',
    changes: [
      personChange(
        'cartographer_black_won_pym', 'pym', 'in no hurry',
        '{cast:pym} is in no hurry over that corner. He can work with a man who refuses, and could not with one who lies.',
        'gain',
      ),
      hookChange(
        'cartographer_black_won_word', 'No Longer A Lie', 'still on the hide',
        'The word is still on the hide, and the surveyor knows what it means. The corner is blank by agreement.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:pym} thanked him and paid for the sheet. He has since asked two shepherds and a tinker about the eastern rockfall. None of them had heard of one. ' +
      'He is a careful man. He is sending a boy with a chain in the spring, to look. ' +
      '{name} lied twice to keep that village off the map, and the second lie is what has pointed at it.',
    changes: [
      personChange(
        'cartographer_black_lost_pym', 'pym', 'sending a boy with a chain',
        '{cast:pym} is sending a boy with a chain in the spring. He no longer trusts a word on any sheet of {name}\'s.',
        'loss',
      ),
      hookChange(
        'cartographer_black_lost_spring', 'A Boy With A Chain', 'the second lie',
        'He lied twice, and the second lie is what has pointed at the village. Somebody is coming in the spring to look.',
        'loss',
      ),
    ],
  },
});

export const CARTOGRAPHER_THE_PACES: UnifiedActionTemplate = threadScene({
  id: CARTOGRAPHER_THE_PACES_ID,
  name: 'The Paces',
  reach: 'eye',
  difficulty: THE_PACES_DIFFICULTY,
  stakes: {
    goal: 'burn his field notes of the pass',
    risk: 'hide the notes and say they are burned',
    won: 'burned his field notes of the pass',
    lost: 'hid the notes and said they were burned',
  },
  description: 'The sheet is blank, but {name}\'s field book is not. The headwoman has come to ask him to burn the only true record of the pass.',
  purposeLine: 'Burn the book',
  cast: [ilse, tam],
  scene:
    '{cast:ilse} has come down from the village, with {cast:tam} beside her. She has heard that the king\'s surveyor has been asking questions. ' +
    'She knows what a surveyor is, now. She knows that {name} left the corner blank. She also watched him for three days, and she knows that he wrote every pace of that pass in a small book before he ever touched the hide. ' +
    'She asks him to burn it. She will stay and watch it burn. ' +
    'It is the truest thing he has ever paced: twice counted, every bearing checked. Nobody will ever make it again. A blank corner he can live with. This is asking him to not know.',
  won: '{name} fetched the field book, found the pages, and put the whole book on the fire, since he did not trust himself to tear out only those. He watched the bearings go. {cast:tam} watched him.',
  lost: '{name} burned a book in front of her. It was last year\'s. The true one is inside the lining of his map case, and he has told himself that it is safe there.',
  dealTags: ['lore', 'presence'],
  cards: [
    {
      id: 'cartographer.a_hot_fire',
      name: 'A Hot Fire',
      sphere: 'energy',
      cost: 1,
      picture: 'generic.energy',
      effect: 'Build the fire up, so that paper put on it is gone before a hand can change its mind.',
      won: 'The fire took the book in one breath, and there was nothing to snatch back.',
      lost: 'The fire was hot, and he fed it the wrong book.',
    },
    {
      id: 'cartographer.loosen_his_grip',
      name: 'Loosen His Grip',
      sphere: 'spirit',
      cost: 2,
      picture: 'generic.blessing',
      effect: 'Ease the thing in him that cannot bear a true figure to be lost.',
      won: 'For a moment it did not matter to him that it was true, only who it would find.',
      lost: 'It eased, and came back twice as strong when he had the book in his hand.',
    },
  ],
  told: {
    initiation: 'The headwoman of the hidden village has asked {name} to burn his field notes of the pass.',
    success: '{name} burned the only true record of the hidden pass.',
    failure: '{name} burned the wrong book in front of the headwoman and kept his notes of the pass.',
  },
  onWon: [
    threadSeed(CARTOGRAPHER_BELOW_THE_ROCKFALL_ID, THREAD_AFTER_DELAY_TICKS, 'The king\'s surveyor does not like the word "impassable". He has gone to look at it himself.'),
    threadBond('ilse', true),
    threadBond('tam', true),
    { kind: 'reputation_tally', key: 'heart.positive', delta: 1 },
    threadEvent('{name} burned his field book in front of {cast:ilse}. No record of the eastern pass exists.'),
  ],
  onLost: [
    threadSeed(CARTOGRAPHER_BELOW_THE_ROCKFALL_ID, THREAD_AFTER_DELAY_TICKS, 'The king\'s surveyor does not like the word "impassable". He has gone to look at it himself.'),
    threadBond('ilse', false),
    threadMark('secret_knowledge', 'Keeps the paced notes of the hidden pass in the lining of his map case'),
    threadEvent('{name} burned a field book in front of {cast:ilse}. It was not the one she asked for.'),
  ],
  wonEnding: {
    overview:
      'There is no true map of that corner anywhere now, and no way to make one without walking it. He has tried, some nights, to recall the bearings, and finds with relief that he cannot. ' +
      '{cast:ilse} said that he could come in the summer, if he came without a chain. ' +
      '{cast:tam} asked whether it hurt. {name} said yes. The boy nodded, as though that were the right answer.',
    changes: [
      personChange(
        'cartographer_paces_won_ilse', 'ilse', 'come in the summer',
        '{cast:ilse} says he can come in the summer, if he comes without a chain. He is welcome at her table again.',
        'gain',
      ),
      personChange(
        'cartographer_paces_won_tam', 'tam', 'asked whether it hurt',
        '{cast:tam} asked whether it hurt, and was told yes. He trusts a man who says so.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:ilse} went home satisfied. She had no way to know one small book from another. ' +
      '{cast:tam} did. He watched {name} draw for three days and knows the true book has a red cord. He said nothing in front of his grandmother. ' +
      'The notes are in the lining of the map case. The case goes wherever the king\'s surveyor sends it.',
    changes: [
      personChange(
        'cartographer_paces_lost_tam', 'tam', 'has a red cord',
        '{cast:tam} knows the true book has a red cord, and that it was not the one burned. He has not told his grandmother yet.',
        'loss',
      ),
      hookChange(
        'cartographer_paces_lost_lining', 'In The Lining', 'lining of the map case',
        'The notes are in the lining of the map case. The village thinks it is safe, and is one search away from found.',
        'loss',
      ),
    ],
  },
});

export const CARTOGRAPHER_THE_HILL_SURVEY: UnifiedActionTemplate = threadScene({
  id: CARTOGRAPHER_THE_HILL_SURVEY_ID,
  name: 'The Hill Survey',
  reach: 'eye',
  difficulty: HILL_SURVEY_DIFFICULTY,
  stakes: {
    goal: 'make the king wait while each village is told first',
    risk: 'draw the western hills and tell nobody in them',
    won: 'made the king wait while each village was told first',
    lost: 'drew the western hills and told nobody in them',
  },
  description: 'The king wants every pass in the western hills drawn, by the hand that found the last one. There will be other villages.',
  purposeLine: 'Set his condition',
  cast: [pym, ilse],
  scene:
    '{cast:pym} has unrolled a sheet as long as the table. It is the western hills, and most of it is white. The king was pleased with his new road. He wants the rest, and he wants it from the same hand. ' +
    'It is four years\' work at a royal wage, with a chain crew and his name in the corner of every sheet. Nobody will offer {name} better in his life. ' +
    'There will be more valleys like {cast:ilse}\'s up there. He knows what a true line does to such a place. He also knows what a sworn map can do for one, in a court, if its people have it before the lord does. ' +
    'So there is a condition he could set: that each village he finds is told first, and has its own bounds drawn and sworn, before its sheet goes to the king. ' +
    '{cast:pym} is a decent man and will think it mad. It would double the time. The king may simply send someone else.',
  won: '{name} wrote the condition on the commission in his own hand before he signed it. {cast:pym} read it twice, sighed, and said that he would carry it up, and that he would not call it mad until the king did.',
  lost: '{name} signed. He told himself he would see what could be done for each place when he came to it. {cast:pym} shook his hand and gave him the chain crew\'s names.',
  dealTags: ['insight', 'social'],
  cards: [
    {
      id: 'cartographer.the_white_of_the_sheet',
      name: 'The White Of The Sheet',
      sphere: 'mind',
      cost: 1,
      picture: 'generic.focus',
      effect: 'Put smoke from a few chimneys into the white of the sheet, where only he can see it.',
      won: 'He saw chimney smoke in the white, here and here and here. He could not sign over it.',
      lost: 'He saw chimney smoke in the white. He told himself they were not there until he had paced them.',
    },
    {
      id: 'cartographer.three_days_at_her_table',
      name: 'Three Days At Her Table',
      sphere: 'time',
      cost: 2,
      picture: 'generic.warmth',
      effect: 'Give him back the taste of the food he was given for three days before he drew the pass.',
      won: 'He tasted her bread and remembered whose it was. He picked up the pen and wrote the condition.',
      lost: 'He tasted her bread. He had eaten it and drawn the pass all the same. He knew that about himself.',
    },
  ],
  told: {
    initiation: 'The king\'s surveyor has offered {name} the whole of the western hills to draw.',
    success: '{name} took the survey of the western hills on condition that every village in them is told and mapped for itself first.',
    failure: '{name} took the survey of the western hills with no condition on it.',
  },
  onWon: [
    threadBond('ilse', true),
    threadBond('pym', true),
    { kind: 'reputation_tally', key: 'eye.positive', delta: 1 },
    threadEvent('{name} would only draw the western hills for the king if each village in them was told first and given its own sworn bounds.'),
  ],
  onLost: [
    threadBond('ilse', false),
    threadMark('debt', 'Signed for the western hills with nothing in it for the people who live there'),
    threadEvent('{name} has signed to draw the western hills for the king. The commission says nothing about who lives in them.'),
  ],
  wonEnding: {
    overview:
      'The king did not send someone else. He struck out "sworn" and left "told", and {cast:pym} says that from the king this is a great deal. ' +
      'So {name} walks into each valley a season ahead of his own chain, and says what is coming, and draws the people their fields before he draws the king his road. It is slow. Two villages have thrown stones. ' +
      '{cast:ilse} heard of it on the new road. She sent word that he should say her name in the next valley, and that it might spare him a stone.',
    changes: [
      personChange(
        'cartographer_survey_won_ilse', 'ilse', 'say her name in the next valley',
        '{cast:ilse} told him to say her name in the next valley. It is the nearest thing to her blessing he will get.',
        'gain',
      ),
      hookChange(
        'cartographer_survey_won_ahead', 'A Season Ahead Of The Chain', 'a season ahead of his own chain',
        'He walks a season ahead of his own chain. The western hills will be found, and they will know it first.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The first sheet went up in the spring: two passes, a tarn, and a hamlet of nine houses that had not known it was in a kingdom. It is beautifully drawn. ' +
      'He meant to do something for them. The chain crew moves on the day a sheet is done, and there was the next valley. ' +
      '{cast:ilse} heard of it on the new road. She has told every carter who comes through what the mapmaker\'s name is, and what follows him.',
    changes: [
      personChange(
        'cartographer_survey_lost_ilse', 'ilse', 'what follows him',
        '{cast:ilse} tells every carter the mapmaker\'s name and what follows him. The hills will hear it before he arrives.',
        'loss',
      ),
      hookChange(
        'cartographer_survey_lost_hamlet', 'Nine Houses', 'had not known it was in a kingdom',
        'A hamlet of nine houses had not known it was in a kingdom. It is on a sheet now with his name in the corner.',
        'loss',
      ),
    ],
  },
});

export const CARTOGRAPHER_BELOW_THE_ROCKFALL: UnifiedActionTemplate = threadScene({
  id: CARTOGRAPHER_BELOW_THE_ROCKFALL_ID,
  name: 'Below The Rockfall',
  reach: 'eye',
  difficulty: BELOW_THE_ROCKFALL_DIFFICULTY,
  stakes: {
    goal: 'carry the surveyor out by the long way round',
    risk: 'carry the surveyor to the village\'s fires',
    won: 'carried the surveyor out by the long way round',
    lost: 'carried the surveyor to the village\'s fires',
  },
  description: 'The king\'s surveyor went up to look at the corner {name} marked impassable. He is lying under it with a broken leg.',
  purposeLine: 'Take the long way',
  cast: [pym, tam, ilse],
  scene:
    '{cast:pym} did not like the word "impassable". He went up alone to look at it, as a thorough man would, and a slab turned under him. ' +
    '{cast:tam} found him. The boy has run down the outer side to fetch {name}, since he could think of nobody else who knew both the pass and the man. ' +
    'The surveyor is lying under the rockfall with a leg broken below the knee. He has not seen the village. It is an hour above him, with fires, and a woman who can set a bone. ' +
    'The other way is three days down the outer side on a hurdle, in the cold, with a boy to help. He may not last it. ' +
    '{cast:ilse} has sent one sentence down with her grandson: that it is his word on the sheet, and so it is his to keep.',
  won: '{name} splinted the leg with his own chain staves and took the long way. It was three days. {cast:tam} carried the foot of the hurdle and did not complain once. {cast:pym} was out of his head for most of it, and saw nothing but sky.',
  lost: '{name} looked at the man\'s colour and turned the hurdle uphill. They were at the fires in an hour. {cast:pym} woke in a house that was on no map, with forty people looking at him.',
  dealTags: ['presence', 'journey'],
  cards: [
    {
      id: 'cartographer.the_feet_remember',
      name: 'The Feet Remember',
      sphere: 'matter',
      cost: 1,
      picture: 'generic.matter',
      effect: 'Put the outer path back under his feet, pace for pace, whatever became of the book.',
      won: 'His feet knew the outer path, turn by turn. He did not need to look at anything but the man on the hurdle.',
      lost: 'His feet knew the outer path, and knew how long it was.',
    },
    {
      id: 'cartographer.hold_the_cold_off',
      name: 'Hold The Cold Off',
      sphere: 'energy',
      cost: 2,
      picture: 'generic.warmth',
      effect: 'Keep a little warmth in the injured man through the first night, so that three days is possible.',
      won: 'The surveyor was warm to the touch at dawn. It could be done. He lifted the hurdle.',
      lost: 'The surveyor was warm at dawn, and still grey. He did not trust a warmth he could not account for.',
    },
  ],
  told: {
    initiation: 'The king\'s surveyor has broken his leg under the pass {name} marked impassable, an hour below the hidden village.',
    success: '{name} carried the king\'s surveyor three days down the outer side, and the village above was never seen.',
    failure: '{name} carried the king\'s surveyor up to the hidden village to save his leg.',
  },
  onWon: [
    threadBond('tam', true),
    threadBond('ilse', true),
    { kind: 'reputation_tally', key: 'eye.positive', delta: 1 },
    threadEvent('{name} and {cast:tam} carried {cast:pym} three days down a mountain on a hurdle, the long way.'),
  ],
  onLost: [
    threadBond('ilse', false),
    threadMark('betrayal', 'Carried the king\'s surveyor into the village he had kept off the map'),
    threadEvent('{cast:pym}, surveyor to the king, woke by a fire in a village that is on no map. {name} carried him there.'),
  ],
  wonEnding: {
    overview:
      '{cast:pym} kept the leg, by a little. He will limp. He remembers a slab turning and then a great deal of sky. ' +
      'When he could sit up he asked for the sheet and wrote a second word beside "impassable", in his own hand: "confirmed". He said that he had tested it personally. ' +
      '{cast:ilse} has sent no message. {cast:tam} came down in the spring with a cheese, which he said was from nobody.',
    changes: [
      personChange(
        'cartographer_rockfall_won_pym', 'pym', 'wrote a second word',
        '{cast:pym} wrote a second word beside "impassable" in his own hand. He owes {name} a leg and does not know what else.',
        'gain',
      ),
      personChange(
        'cartographer_rockfall_won_tam', 'tam', 'a cheese, which he said was from nobody',
        '{cast:tam} brought a cheese, which he said was from nobody. He carried the foot of the hurdle for three days.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:ilse} set the leg herself, and set it well. She did not look at {name} while she did it. ' +
      '{cast:pym} is a decent man. He lay by their fire for a month and ate their food, and he has promised to say nothing. He means it. ' +
      'He is also a surveyor to the king, and he has seen a pass, a spring and forty people, and he will be asked on oath what is in that corner.',
    changes: [
      personChange(
        'cartographer_rockfall_lost_pym', 'pym', 'promised to say nothing',
        '{cast:pym} has promised to say nothing, and means it. He has never yet lied on oath.',
        'loss',
      ),
      hookChange(
        'cartographer_rockfall_lost_seen', 'Seen', 'has seen a pass',
        'A king\'s surveyor has seen a pass, a spring and forty people. The blank corner is only as safe as one honest man\'s silence.',
        'loss',
      ),
    ],
  },
});

export const FIRST_THREAD_CARTOGRAPHER: readonly UnifiedActionTemplate[] = [
  CARTOGRAPHER_THE_SECOND_COMMISSION,
  CARTOGRAPHER_A_MAP_FOR_ILSE,
  CARTOGRAPHER_BLACK_HANDS,
  CARTOGRAPHER_THE_PACES,
  CARTOGRAPHER_THE_HILL_SURVEY,
  CARTOGRAPHER_BELOW_THE_ROCKFALL,
];
