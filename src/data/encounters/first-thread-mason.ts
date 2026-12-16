/**
 * The Mason's own thread: what he is sure of.
 *
 * His opening scene (`CO-MASON`) has the lord's steward at the wall with an order for
 * six courses a day and a quick-setting mortar from the south. His grandfather's wall
 * has stood ninety years on four. He keeps to his own mortar and the wall is late
 * (pole a), or he lays six with the new mortar and is not sure of it (pole b).
 *
 * - Kept to the old way: `the_southerner` (the steward sends him a young mason trained
 *   in the south, Lodd Brenner, to work beside him), then `a_trial_pier` (the young
 *   man asks him to test the quick mortar fairly, a pier of each, through a winter).
 * - Laid six: `not_sure` (the steward has come to pay him and wants to hear the wall is
 *   sound), then `his_own_courses` (a crack has run, and it can be cramped with iron
 *   out of sight or taken down in front of everyone).
 *
 * The half-measure (five courses with his own mortar, late, docked a quarter) goes the
 * first way. Shape: `first-thread-shared.ts`.
 *
 * A season after either close: `the_southerners_wall` (kept to the old way: the steward
 * asks him to pass or condemn a granary wall Lodd has built with a new sand, and he does
 * not know) and `the_bridge_contract` (laid six: the lord's bridge is offered to him on
 * the steward's timetable, with his own warranty on it).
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

export const MASON_THE_SOUTHERNER_ID = 'first.mason.the_southerner';
export const MASON_A_TRIAL_PIER_ID = 'first.mason.a_trial_pier';
export const MASON_NOT_SURE_ID = 'first.mason.not_sure';
export const MASON_HIS_OWN_COURSES_ID = 'first.mason.his_own_courses';
export const MASON_THE_SOUTHERNERS_WALL_ID = 'first.mason.the_southerners_wall';
export const MASON_THE_BRIDGE_CONTRACT_ID = 'first.mason.the_bridge_contract';

/** Teaching somebody who thinks he already knows. */
const THE_SOUTHERNER_DIFFICULTY = 0.5;
/** Letting the thing he refused onto his own ground. */
const A_TRIAL_PIER_DIFFICULTY = 0.55;
/** Saying "I do not know" with a purse held out. */
const NOT_SURE_DIFFICULTY = 0.55;
/** Pulling down his own work with the town watching. */
const HIS_OWN_COURSES_DIFFICULTY = 0.6;
/** Saying "I do not know" with his grandfather's mark behind him. */
const SOUTHERNERS_WALL_DIFFICULTY = 0.5;
/** Turning down the best work in the district over two courses a day. */
const BRIDGE_CONTRACT_DIFFICULTY = 0.55;

const lodd = threadPerson('lodd', 'Lodd Brenner', 'laborer', 'young_mason_from_the_south');
const hamon = threadPerson('hamon', 'Hamon Vale', 'clerk', 'steward_to_the_lord');

export const MASON_THE_SOUTHERNER: UnifiedActionTemplate = threadScene({
  id: MASON_THE_SOUTHERNER_ID,
  name: 'The Southerner',
  reach: 'stone',
  difficulty: THE_SOUTHERNER_DIFFICULTY,
  stakes: {
    goal: 'keep the young mason and teach him four courses',
    risk: 'send the young mason off his wall',
    won: 'kept the young mason and taught him four courses',
    lost: 'sent the young mason off his wall',
  },
  description: 'The steward has sent a young mason trained in the south to work beside {name}. He lays fast, and he has opinions about lime.',
  purposeLine: 'Teach him the wall',
  cast: [lodd, hamon],
  scene:
    '{cast:hamon}, the steward, has not forgiven the lateness. He has sent {name} a second pair of hands, as he puts it, to bring the pace up. ' +
    '{cast:lodd} is twenty and learned his trade in the south. He lays a clean, fast course, and he talks the whole time: about quick lime, about ash in the mix, about a harbour wall he worked on that went up in a season. ' +
    'By noon he has asked, quite politely, why they stop at four. ' +
    '{name} has never had to say why. His grandfather did not say. The wall behind them has stood ninety years, and that has always been the whole of the answer.',
  won: '{name} did not send him away. He took him to his grandfather\'s wall, found the one place where a fifth course was once laid in a day, and put the young man\'s hand on the bulge. Then he gave him the trowel back and they laid four, together, and he talked while they did it.',
  lost: '{name} told the steward that he would have no southern hands on his wall, and to dock him for it. {cast:lodd} packed his trowels without rancour. He said that he had hoped to learn why.',
  dealTags: ['craft', 'social'],
  cards: [
    {
      id: 'mason.the_bulge_in_the_old_wall',
      name: 'The Bulge In The Old Wall',
      sphere: 'matter',
      cost: 1,
      picture: 'generic.matter',
      effect: 'Bring to his mind the one flaw in his grandfather\'s wall, which he has known since he was a boy and never shown anybody.',
      won: 'He remembered the bulge, and saw that it was the answer the young man was asking for.',
      lost: 'He remembered the bulge, and did not care to show a stranger his grandfather\'s one mistake.',
    },
    {
      id: 'mason.words_for_it',
      name: 'Words For It',
      sphere: 'mind',
      cost: 2,
      picture: 'generic.focus',
      effect: 'Put into words for him the thing his hands know: how a course settles overnight, and what the next one weighs.',
      won: 'The words came, clumsily, and it surprised him that there were any.',
      lost: 'The words would not come, and he took that for proof the thing could not be taught.',
    },
  ],
  told: {
    initiation: 'The steward has put a young mason from the south to work beside {name} on the wall.',
    success: '{name} kept the young southern mason on his wall and showed him why four courses is the rule.',
    failure: '{name} sent the young southern mason off his wall.',
  },
  onWon: [
    threadBond('lodd', true),
    { kind: 'reputation_tally', key: 'stone.positive', delta: 1 },
    threadSeed(MASON_A_TRIAL_PIER_ID, THREAD_CLOSE_DELAY_TICKS, 'The young mason from the south lays four courses a day beside him now, and has a question he is saving.'),
    threadEvent('{name} showed {cast:lodd} the bulge in his grandfather\'s wall. They lay four courses a day, side by side.'),
  ],
  onLost: [
    threadBond('lodd', false),
    threadBond('hamon', false),
    threadMark('reputation_note', 'Would not have a southern-trained mason on his wall, or say why'),
    threadSeed(MASON_A_TRIAL_PIER_ID, THREAD_CLOSE_DELAY_TICKS, 'The young mason from the south has been put on the far end by himself, and has a question he is saving.'),
    threadEvent('{name} had {cast:lodd} taken off his wall. {cast:hamon} has set the young man to work at the far end.'),
  ],
  wonEnding: {
    overview:
      '{cast:lodd} lays four a day now and complains about it constantly, which {name} finds he does not mind. The young man\'s joints are tighter than his own. He has not said so. ' +
      '{cast:hamon} came to count courses, and counted eight in the day between the two of them, and went away without docking anybody. ' +
      'It turns out that the answer could be said. His grandfather might have tried it.',
    changes: [
      personChange(
        'mason_southerner_won_lodd', 'lodd', 'lays four a day now',
        '{cast:lodd} lays four a day now, beside him, and knows the reason. He is the first person {name} has ever taught.',
        'gain',
      ),
      hookChange(
        'mason_southerner_won_eight', 'Eight Between Two', 'counted eight in the day',
        'The steward counted eight in the day between the two of them. The wall goes up at his grandfather\'s pace, twice over.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:hamon} docked him, as invited. He has put {cast:lodd} on the far end, alone, with the quick mortar, laying six. ' +
      'The far end is going up fast. It looks right. {name} walks down to look at it most evenings, and cannot fault a joint. ' +
      'Nobody has told the young man why four. The one who knows would not say.',
    changes: [
      personChange(
        'mason_southerner_lost_lodd', 'lodd', 'on the far end, alone',
        '{cast:lodd} is on the far end, alone, laying six with the quick mortar. He asked why four and was sent away.',
        'loss',
      ),
      hookChange(
        'mason_southerner_lost_far_end', 'The Far End', 'cannot fault a joint',
        'He cannot fault a joint at the far end. It is being built fast by somebody he refused to teach.',
        'loss',
      ),
    ],
  },
});

export const MASON_A_TRIAL_PIER: UnifiedActionTemplate = threadScene({
  id: MASON_A_TRIAL_PIER_ID,
  name: 'A Trial Pier',
  reach: 'stone',
  difficulty: A_TRIAL_PIER_DIFFICULTY,
  stakes: {
    goal: 'build a pier of each mortar and watch a winter',
    risk: 'refuse to have the quick mortar tried',
    won: 'built a pier of each mortar and watched a winter',
    lost: 'refused to have the quick mortar tried',
  },
  description: 'The young mason from the south wants the quick mortar tested fairly: two piers side by side, one of each, left through a winter.',
  purposeLine: 'Find out',
  cast: [lodd],
  scene:
    '{cast:lodd} has been saving this. He has a sack of the southern lime, kept dry, and he sets it down between them like a wager. ' +
    'He says that he does not know either. He has seen it stand a season on a harbour wall. He has never seen it through a hard frost. He says that the old man by his side has never seen it at all. ' +
    'Two piers, he says. Waist high, side by side, behind the yard where nobody need look. One of each mortar. Load them the same. Leave them a winter, and then put a bar to them. ' +
    '{name}\'s grandfather would have tipped the sack in the river. He was sure. {name} has always thought that being sure was the trade.',
  won: '{name} built the old-mortar pier himself, and stood over the young man while he built the other, to see that it was done as well as it could be done. They loaded them with the same stones. He chalked the date on both.',
  lost: '{name} said that he did not need a winter to tell him what ninety years already had. He would not have the stuff mixed in his yard. {cast:lodd} picked the sack up again and said that ninety years had not been asked this question.',
  dealTags: ['craft', 'insight'],
  cards: [
    {
      id: 'mason.grit_between_his_fingers',
      name: 'Grit Between His Fingers',
      sphere: 'matter',
      cost: 1,
      picture: 'generic.matter',
      effect: 'Let him feel the southern lime between finger and thumb: finer than his own, and not foolish.',
      won: 'He rubbed it between his fingers, and a mason\'s curiosity got the better of a grandson\'s loyalty.',
      lost: 'He rubbed it between his fingers, and wiped his hand on his apron.',
    },
    {
      id: 'mason.a_long_winter',
      name: 'A Long Winter',
      sphere: 'time',
      cost: 2,
      picture: 'generic.luck',
      effect: 'Show him himself in spring, with a bar in his hands and a thing he does not yet know about to be known.',
      won: 'He saw himself in spring with the bar, and wanted to be that man.',
      lost: 'He saw himself in spring with the bar, and was afraid of which pier would move.',
    },
  ],
  told: {
    initiation: 'The young southern mason has asked {name} to test the quick mortar against his own, a pier of each, through a winter.',
    success: '{name} built two trial piers, one of each mortar, to stand a winter.',
    failure: '{name} refused to let the quick mortar be tried in his yard.',
  },
  onWon: [
    threadSeed(MASON_THE_SOUTHERNERS_WALL_ID, THREAD_AFTER_DELAY_TICKS, 'The young southerner has found a different sand. The steward has let him build a granary wall with it.'),
    threadBond('lodd', true),
    { kind: 'reputation_tally', key: 'stone.positive', delta: 1 },
    threadEvent('Two piers stand behind {name}\'s yard, one of each mortar, with the same date chalked on both.'),
  ],
  onLost: [
    threadSeed(MASON_THE_SOUTHERNERS_WALL_ID, THREAD_AFTER_DELAY_TICKS, 'The young southerner has found a different sand. The steward has let him build a granary wall with it.'),
    threadBond('lodd', false),
    threadMark('reputation_note', 'Would not test what he was already sure of'),
    threadEvent('{name} would not have the southern lime mixed in his yard. {cast:lodd} has built his trial pier elsewhere, alone.'),
  ],
  wonEnding: {
    overview:
      'In spring they put a bar to both. The old pier did not move. The quick one held too, to the eye, and then shed its face in one sheet where the frost had got behind it. ' +
      '{cast:lodd} looked at that for a long while. Then he said: so it wants a dry season, or a different sand. He was not downcast. He was already thinking. ' +
      '{name} was right, and he now knows why. That is a different thing from being sure, and it is worth more to hand on.',
    changes: [
      personChange(
        'mason_pier_won_lodd', 'lodd', 'already thinking',
        '{cast:lodd} was already thinking about a different sand. He will stay, and they will try a third pier.',
        'gain',
      ),
      hookChange(
        'mason_pier_won_why', 'Right, And Knows Why', 'he now knows why',
        'He was right about the quick mortar, and he now knows why. He can say what frost does to it, to a steward or to anyone.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:lodd} built his pier anyway, behind the steward\'s barn, by himself. In spring it shed its face in one sheet. He learned what he needed from it. ' +
      'He told the steward what he had found. The steward was grateful to him. ' +
      '{name} had the right answer all along and would not let it be shown. The credit for knowing has gone to a boy of twenty.',
    changes: [
      personChange(
        'mason_pier_lost_lodd', 'lodd', 'built his pier anyway',
        '{cast:lodd} built his pier anyway, and learned from it alone. He no longer asks {name} anything.',
        'loss',
      ),
      hookChange(
        'mason_pier_lost_credit', 'A Boy Of Twenty', 'would not let it be shown',
        'He had the right answer and would not let it be shown. The steward now takes his advice on mortar from the southerner.',
        'loss',
      ),
    ],
  },
});

export const MASON_NOT_SURE: UnifiedActionTemplate = threadScene({
  id: MASON_NOT_SURE_ID,
  name: 'Not Sure',
  reach: 'stone',
  difficulty: NOT_SURE_DIFFICULTY,
  stakes: {
    goal: 'tell the steward he is not sure of the wall',
    risk: 'take the purse and call the wall sound',
    won: 'told the steward he was not sure of the wall',
    lost: 'took the purse and called the wall sound',
  },
  description: 'The wall was finished by the thaw. The steward has come to pay {name} and to hear him say that it is sound.',
  purposeLine: 'Say he is not sure',
  cast: [hamon],
  scene:
    'The wall was finished by the thaw, six courses a day, and it looks right. {cast:hamon}, the steward, is delighted with it. He has come with the purse, and a paper. ' +
    'The paper says the wall is sound, and wants a mason\'s mark at the bottom. The lord means to build on top of it: a walk, and a gallery, for the summer. ' +
    '{name} has been going to put his hand on his grandfather\'s wall every evening, and then on this one. They do not feel the same. He could not tell anybody what the difference is. ' +
    'He has never in his life put his mark to a thing he was not sure of. He has also never before built one.',
  won: '{name} did not take the pen. He told the steward that he had laid it as ordered and that he did not know whether it had settled. He said nothing should go on top of it until it had stood a winter and he had put a line on it.',
  lost: '{name} made his mark. It was his grandfather\'s mark too, the same three cuts. {cast:hamon} sanded the ink, and said that he had never doubted it.',
  dealTags: ['craft', 'presence'],
  cards: [
    {
      id: 'mason.two_walls_under_his_palm',
      name: 'Two Walls Under His Palm',
      sphere: 'matter',
      cost: 1,
      picture: 'generic.matter',
      effect: 'Put the feel of both walls into his hand at once: the old one dense and quiet, the new one faintly hollow.',
      won: 'He felt the difference in his palm as he reached for the pen, and his hand would not close on it.',
      lost: 'He felt the difference in his palm, and told himself that new work always feels so.',
    },
    {
      id: 'mason.three_cuts',
      name: 'Three Cuts',
      sphere: 'spirit',
      cost: 2,
      picture: 'generic.oath',
      effect: 'Remind him whose mark it is: three cuts that have meant "this will stand" for ninety years.',
      won: 'He thought of every stone that carries those three cuts, and would not add one he doubted.',
      lost: 'He thought of the three cuts, and of how it would look if the grandson would not sign.',
    },
  ],
  told: {
    initiation: 'The steward has asked {name} to put his mark to a paper saying the new wall is sound.',
    success: '{name} refused to sign that his wall was sound and asked for a winter to watch it.',
    failure: '{name} put his family mark to a wall he was not sure of.',
  },
  onWon: [
    threadBond('hamon', false),
    { kind: 'reputation_tally', key: 'stone.positive', delta: 1 },
    threadSeed(MASON_HIS_OWN_COURSES_ID, THREAD_CLOSE_DELAY_TICKS, 'Nothing has been built on the new wall. He has stretched a line along its top, and goes to look at it.'),
    threadEvent('{name} would not put his mark to the new wall. {cast:hamon} paid him three quarters and held the rest.'),
  ],
  onLost: [
    threadBond('hamon', true),
    threadMark('concealed_action', 'Put his grandfather\'s mark to a wall he doubted'),
    threadSeed(MASON_HIS_OWN_COURSES_ID, THREAD_CLOSE_DELAY_TICKS, 'The lord\'s carpenters have started on the gallery above the new wall. He still goes to put his hand on it.'),
    threadEvent('{name} signed that the new wall is sound. The lord\'s carpenters start on the gallery this month.'),
  ],
  wonEnding: {
    overview:
      '{cast:hamon} was put out. He said that he had been promised a wall and not a question. He held back a quarter of the purse against the winter. ' +
      'The lord\'s gallery has been put off a year. The steward has had to tell him so, and has made it clear whose doing that is. ' +
      '{name} has stretched a chalked line along the top course. He looks at it every evening. A man who says he is not sure has to go and find out.',
    changes: [
      personChange(
        'mason_sure_won_hamon', 'hamon', 'held back a quarter',
        '{cast:hamon} held back a quarter of the purse and is put out. He also knows now that this mason\'s mark means something.',
        'mixed',
      ),
      hookChange(
        'mason_sure_won_line', 'A Chalked Line', 'put off a year',
        'The gallery has been put off a year, and nothing stands on a wall he doubts. There is a chalked line along its top.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'He has the whole purse. The carpenters are setting posts for the gallery, and the lord\'s children have been promised it for midsummer. ' +
      '{cast:hamon} tells people that he had the old mason\'s grandson build it, and shows them the mark. ' +
      '{name} still goes to put his hand on it. He goes after dark now. He cannot look at the three cuts.',
    changes: [
      personChange(
        'mason_sure_lost_hamon', 'hamon', 'shows people the mark',
        '{cast:hamon} shows people the mark. He has a paper, and whatever happens it is the mason\'s name on it.',
        'loss',
      ),
      hookChange(
        'mason_sure_lost_gallery', 'A Gallery For Midsummer', 'promised it for midsummer',
        'The lord\'s children have been promised it for midsummer: a gallery, on a wall he signed and does not trust.',
        'loss',
      ),
    ],
  },
});

export const MASON_HIS_OWN_COURSES: UnifiedActionTemplate = threadScene({
  id: MASON_HIS_OWN_COURSES_ID,
  name: 'His Own Courses',
  reach: 'stone',
  difficulty: HIS_OWN_COURSES_DIFFICULTY,
  stakes: {
    goal: 'take his own courses down and lay them again',
    risk: 'cramp the crack with iron and render over it',
    won: 'took his own courses down and laid them again',
    lost: 'cramped the crack with iron and rendered over it',
  },
  description: 'A crack has run through the top of the wall {name} built. It can be cramped with iron where nobody will see, or it can come down.',
  purposeLine: 'Take it down',
  cast: [hamon, lodd],
  scene:
    'There is a crack. It starts under the fifth course and runs up through the sixth, a hair wide, and it was not there a month ago. {name} found it with his palm before his eye. ' +
    '{cast:hamon} has seen it too, and has brought a man with him: {cast:lodd}, a young mason from the south, who knows the quick mortar. ' +
    'The young man is reasonable about it. Iron cramps across the crack, set in lead, and a coat of render over the lot. A day\'s work. It would hold a good while, and nobody need ever know. ' +
    'Or the top courses come down, in the open, with the whole town walking past, and go up again at four a day. The steward says, quite gently, that the second way would be at the mason\'s own cost.',
  won: '{name} took a bar to his own wall that afternoon. He brought the top courses down stone by stone, cleaned every one, and stacked them in the road where everybody could count them. He began again the next morning, with his grandfather\'s mortar, and laid four.',
  lost: '{name} let the young man set the cramps. He rendered over them himself, since his render is the best in the district. By evening the wall looked right again.',
  dealTags: ['craft', 'labor'],
  cards: [
    {
      id: 'mason.widen_it_a_hair',
      name: 'Widen It A Hair',
      sphere: 'entropy',
      cost: 1,
      picture: 'generic.decay',
      effect: 'Open the crack by the width of one more hair while he stands looking at it.',
      won: 'He saw it move, and knew that iron would only teach it patience.',
      lost: 'He saw it move, and wanted it covered before anybody else did.',
    },
    {
      id: 'mason.strength_for_the_bar',
      name: 'Strength For The Bar',
      sphere: 'force',
      cost: 2,
      picture: 'generic.strength',
      effect: 'Put ten years back into his shoulders for one afternoon, so that pulling it down is only labour and not ruin.',
      won: 'The first stone came out easily, and after the first it was only work.',
      lost: 'He had the strength in his shoulders, and no heart for where to put it.',
    },
  ],
  told: {
    initiation: 'A crack has run through the wall {name} laid at six courses a day, and he is offered a hidden repair.',
    success: '{name} pulled down his own cracked courses in front of the town and began laying them again at four a day.',
    failure: '{name} had the crack in his wall cramped with iron and rendered over it.',
  },
  onWon: [
    threadSeed(MASON_THE_BRIDGE_CONTRACT_ID, THREAD_AFTER_DELAY_TICKS, 'The lord wants a bridge over the mill race before the spring floods. The steward has drawn up the terms.'),
    threadBond('lodd', true),
    threadBond('hamon', false),
    { kind: 'reputation_tally', key: 'stone.positive', delta: 1 },
    threadEvent('{name} took down the top of his own wall, at his own cost, and stacked the stones in the road.'),
  ],
  onLost: [
    threadSeed(MASON_THE_BRIDGE_CONTRACT_ID, THREAD_AFTER_DELAY_TICKS, 'The lord wants a bridge over the mill race before the spring floods. The steward has drawn up the terms.'),
    threadBond('hamon', true),
    threadMark('concealed_action', 'Hid a crack in his own wall under iron cramps and render'),
    threadEvent('The crack in the lord\'s new wall has been cramped and rendered over. Three people know that it is there.'),
  ],
  wonEnding: {
    overview:
      'It cost him the purse and most of the summer. The town watched him do it, and the town talked. By the end of the first week the talk had changed its tune. ' +
      '{cast:lodd} came down on the third day and began cleaning stones without being asked. He said that he had never seen a mason do that. He said that in the south they would have used the cramps. ' +
      'The wall will stand a hundred years now. Everybody knows that the grandson once got it wrong, and what he did then.',
    changes: [
      personChange(
        'mason_courses_won_lodd', 'lodd', 'began cleaning stones',
        '{cast:lodd} began cleaning stones without being asked. He means to stay and learn four courses.',
        'gain',
      ),
      hookChange(
        'mason_courses_won_talk', 'What He Did Then', 'the talk had changed its tune',
        'By the end of the first week the talk had changed its tune. His mark means more for having been taken off a wall.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'It looks right. The render is beautiful work. The lord has his wall, and {cast:hamon} is content. ' +
      '{cast:lodd} said, packing his tools, that cramps were a fair fix. He said he had thought, from what people told him of the grandfather, that the grandson would choose the other. ' +
      '{name} does not go to put his hand on that wall any more. He knows what he would feel.',
    changes: [
      personChange(
        'mason_courses_lost_lodd', 'lodd', 'would choose the other',
        '{cast:lodd} had thought the grandson would choose the other. He has learned something about northern masons, and it is not what he came for.',
        'loss',
      ),
      hookChange(
        'mason_courses_lost_render', 'Under The Render', 'knows what he would feel',
        'He does not touch that wall any more, since he knows what he would feel. There is a crack under his best render, and the lord means to build on it.',
        'loss',
      ),
    ],
  },
});

export const MASON_THE_SOUTHERNERS_WALL: UnifiedActionTemplate = threadScene({
  id: MASON_THE_SOUTHERNERS_WALL_ID,
  name: 'The Southerner\'s Wall',
  reach: 'stone',
  difficulty: SOUTHERNERS_WALL_DIFFICULTY,
  stakes: {
    goal: 'tell the steward he cannot judge it before a winter',
    risk: 'condemn the southerner\'s wall on his own say-so',
    won: 'told the steward he could not judge it before a winter',
    lost: 'condemned the southerner\'s wall on his own say-so',
  },
  description: 'The steward wants {name} to pass or condemn a wall the young southerner built with a mortar nobody here has seen.',
  purposeLine: 'Say he does not know',
  cast: [hamon, lodd],
  scene:
    '{cast:lodd} has not given up on the quick mortar. He has found a sharper sand, up the river, and the steward has let him build the lord\'s new granary wall with it. Six courses a day. It is up already. ' +
    '{cast:hamon} has brought {name} to look at it. He wants one word, from the man whose family has built here for ninety years: sound or not. If it is not, it comes down and the southerner goes home. ' +
    '{name} has put his palm on it. It is not his grandfather\'s mortar. It is not the stuff that sheds its face in a frost, either. It is a third thing, and he has never seen it through a winter. Nobody has. ' +
    'His grandfather would have had a word ready. The steward is waiting for it. {cast:lodd} is standing a little way off, not looking at either of them.',
  won: '{name} said that he did not know. He said it was not the mortar that failed, and not his own, and that anyone who gave a word on it before the thaw was guessing. He told the steward to load nothing on it until then, and to ask him again.',
  lost: '{name} said it was southern work and would go the way southern work goes. {cast:hamon} nodded, since that was a word he could act on. {cast:lodd} began, quite calmly, to ask what he had felt under his palm, and got no answer.',
  dealTags: ['insight', 'craft'],
  cards: [
    {
      id: 'mason.an_honest_palm',
      name: 'An Honest Palm',
      sphere: 'matter',
      cost: 1,
      picture: 'generic.matter',
      effect: 'Let his palm tell him only what is in the wall, and nothing about who built it.',
      won: 'His palm told him it was a mortar he had never met. That was all it told him, and he said so.',
      lost: 'His palm told him it was a mortar he had never met. He took that for a fault.',
    },
    {
      id: 'mason.grandfather_silent',
      name: 'His Grandfather, Silent',
      sphere: 'spirit',
      cost: 2,
      picture: 'generic.memory',
      effect: 'Take the old man\'s voice out of his head for as long as his hand is on the stone.',
      won: 'For once the old man had nothing to say. In the quiet he found he had an opinion of his own, and it was that he did not know.',
      lost: 'The old man went quiet, and he felt the lack of him, and said what the old man would have said.',
    },
  ],
  told: {
    initiation: 'The steward has asked {name} to pass or condemn a granary wall the young southerner built with a new mortar.',
    success: '{name} told the steward he could not judge the southerner\'s wall until it had stood a winter.',
    failure: '{name} condemned the southerner\'s granary wall without knowing what was in it.',
  },
  onWon: [
    threadBond('lodd', true),
    { kind: 'reputation_tally', key: 'stone.positive', delta: 1 },
    threadEvent('{name} would not pass or condemn {cast:lodd}\'s granary wall. He said nobody could know before the thaw.'),
  ],
  onLost: [
    threadBond('lodd', false),
    threadMark('reputation_note', 'Condemned a wall on whose hands had built it'),
    threadEvent('{cast:lodd}\'s granary wall was pulled down on {name}\'s word, before it had stood a single frost.'),
  ],
  wonEnding: {
    overview:
      'The wall stood the winter empty, with {name}\'s chalk marks on it at every course. In the thaw he went over it with a bar and a line. Four courses in the middle had moved a hair. The rest had not moved at all. ' +
      'He told the steward exactly that: good, with a fault he could point to, and worth building again with the fault left out. ' +
      '{cast:lodd} said that it was the first time anyone in the north had told him what was wrong and not merely that something was. They are mixing the next batch together.',
    changes: [
      personChange(
        'mason_wall_won_lodd', 'lodd', 'mixing the next batch together',
        '{cast:lodd} and he are mixing the next batch together. There will be a mortar in this district that neither of their grandfathers knew.',
        'gain',
      ),
      hookChange(
        'mason_wall_won_word', 'A Word That Waits', 'ask him again',
        'The steward has learned to ask him again after a winter. His "I do not know" is worth more to the lord than another man\'s "sound".',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The granary wall came down in a week. The stones were clean and the mortar had to be chiselled off them, which is not what bad mortar does. The labourers remarked on it. ' +
      '{cast:lodd} went south before the frost. He took a bag of the upriver sand with him. ' +
      '{name} rebuilt the wall at four courses a day. It is sound. He will never find out whether the other one was.',
    changes: [
      personChange(
        'mason_wall_lost_lodd', 'lodd', 'went south before the frost',
        '{cast:lodd} went south before the frost, with a bag of upriver sand. What he had found went with him.',
        'loss',
      ),
      hookChange(
        'mason_wall_lost_chisel', 'Chiselled Off The Stones', 'had to be chiselled off',
        'The condemned mortar had to be chiselled off the stones. The labourers noticed, and so did the steward.',
        'loss',
      ),
    ],
  },
});

export const MASON_THE_BRIDGE_CONTRACT: UnifiedActionTemplate = threadScene({
  id: MASON_THE_BRIDGE_CONTRACT_ID,
  name: 'The Bridge Contract',
  reach: 'stone',
  difficulty: BRIDGE_CONTRACT_DIFFICULTY,
  stakes: {
    goal: 'refuse the bridge unless it goes up at his own pace',
    risk: 'sign for the bridge on the steward\'s timetable',
    won: 'refused the bridge unless it went up at his own pace',
    lost: 'signed for the bridge on the steward\'s timetable',
  },
  description: 'The lord wants a bridge before the spring floods. The steward has offered it to {name}, with a date on it.',
  purposeLine: 'Name his own pace',
  cast: [hamon, lodd],
  scene:
    '{cast:hamon} has brought the best piece of work the district will see in twenty years: a stone bridge over the mill race, two arches, the lord\'s arms on the keystone. ' +
    'It is to be open before the spring floods. He has worked out what that means in courses a day, and the number is six, and there is quick lime ordered. ' +
    'There is a clause. The mason warrants it for ten years at his own cost. {cast:hamon} says pleasantly that after the business with the wall the lord would like the mason\'s purse to stand behind the mason\'s word. ' +
    '{name} knows what he knows about six courses. He has had his palm on a crack that came of them. ' +
    'If he says four, the bridge will not be open by the floods, and {cast:lodd} is in the next room with a clean apron.',
  won: '{name} said four courses, his own mortar, and open by midsummer, or the lord could find another mason. He said he would warrant that for twenty years and not ten. {cast:hamon} stopped being pleasant and started doing sums.',
  lost: '{name} signed. He told himself that a bridge is not a wall, that he would watch it closely, that he knew the fault now and could lay around it. {cast:hamon} sanded the ink.',
  dealTags: ['presence', 'craft'],
  cards: [
    {
      id: 'mason.the_crack_in_his_palm',
      name: 'The Crack In His Palm',
      sphere: 'matter',
      cost: 1,
      picture: 'generic.matter',
      effect: 'Put the feel of that hairline crack back under his palm as he reaches for the pen.',
      won: 'He felt the crack under his palm again, a hair wide. He put the pen down to rub his hand.',
      lost: 'He felt the crack under his palm again. He signed with the other hand.',
    },
    {
      id: 'mason.flood_water',
      name: 'Flood Water',
      sphere: 'force',
      cost: 2,
      picture: 'generic.strength',
      effect: 'Show him the mill race in spate, brown and fast, leaning on two green arches.',
      won: 'He saw the race in spate against arches a month old. He knew what he would be warranting, and it was not a bridge.',
      lost: 'He saw the race in spate against arches a month old. They held, in the picture. He let himself believe the picture.',
    },
  ],
  told: {
    initiation: 'The steward has offered {name} the lord\'s bridge, to be built at six courses a day and warranted from his own purse.',
    success: '{name} told the steward he would build the lord\'s bridge at four courses a day or not at all.',
    failure: '{name} signed to build the lord\'s bridge at six courses a day, under his own warranty.',
  },
  onWon: [
    { kind: 'bond_change', withAgentId: '$cast:hamon', sentimentDelta: THREAD_BOND_LOSS, trustDelta: 0.2 },
    { kind: 'reputation_tally', key: 'stone.positive', delta: 1 },
    threadEvent('{name} named his own pace for the lord\'s bridge and offered {cast:hamon} twenty years\' warranty on it.'),
  ],
  onLost: [
    threadBond('hamon', true),
    threadMark('debt', 'Warranted a bridge built faster than he trusts'),
    threadEvent('{name} has signed {cast:hamon}\'s contract for the lord\'s bridge: six courses a day, and his own purse behind it.'),
  ],
  wonEnding: {
    overview:
      'The lord was angry for a fortnight and then did his own sums. A bridge that is late is cheaper than a bridge twice. {name} has the work, at four, to midsummer. ' +
      '{cast:lodd} has been sent to labour on it. He asked, on the first morning, why twenty years and not ten. ' +
      '{name} said that he was only sure of things he had been given time to be sure of, and that he had learned to charge for the time.',
    changes: [
      personChange(
        'mason_bridge_won_hamon', 'hamon', 'did his own sums',
        '{cast:hamon} did his own sums and gave way. He does not like the mason, and has stopped setting his pace.',
        'mixed',
      ),
      hookChange(
        'mason_bridge_won_pace', 'Four Courses, By Contract', 'charge for the time',
        'He has learned to charge for the time. Four courses a day is written into a lord\'s contract, where the next steward will find it.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The bridge was open a week before the floods, and the lord rode over it with his arms on the keystone. It is handsome. ' +
      'The floods came and it stood. {name} was down at the race every night of them with a lantern, with his hand on the upstream pier. ' +
      'It has nine more springs to stand before the warranty runs out. He will be at the race for every one. He is not sure. He has signed that he is.',
    changes: [
      personChange(
        'mason_bridge_lost_hamon', 'hamon', 'has his bridge',
        '{cast:hamon} has his bridge on his date. He knows now that the mason will sign for six if the work is good enough.',
        'loss',
      ),
      hookChange(
        'mason_bridge_lost_springs', 'Nine More Springs', 'nine more springs',
        'The bridge has nine more springs to stand under his warranty. He goes down to it with a lantern whenever the water rises.',
        'loss',
      ),
    ],
  },
});

export const FIRST_THREAD_MASON: readonly UnifiedActionTemplate[] = [
  MASON_THE_SOUTHERNER,
  MASON_A_TRIAL_PIER,
  MASON_NOT_SURE,
  MASON_HIS_OWN_COURSES,
  MASON_THE_SOUTHERNERS_WALL,
  MASON_THE_BRIDGE_CONTRACT,
];
