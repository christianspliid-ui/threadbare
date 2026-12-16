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

export const MASON_THE_SOUTHERNER_ID = 'first.mason.the_southerner';
export const MASON_A_TRIAL_PIER_ID = 'first.mason.a_trial_pier';
export const MASON_NOT_SURE_ID = 'first.mason.not_sure';
export const MASON_HIS_OWN_COURSES_ID = 'first.mason.his_own_courses';

/** Teaching somebody who thinks he already knows. */
const THE_SOUTHERNER_DIFFICULTY = 0.5;
/** Letting the thing he refused onto his own ground. */
const A_TRIAL_PIER_DIFFICULTY = 0.55;
/** Saying "I do not know" with a purse held out. */
const NOT_SURE_DIFFICULTY = 0.55;
/** Pulling down his own work with the town watching. */
const HIS_OWN_COURSES_DIFFICULTY = 0.6;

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
    threadBond('lodd', true),
    { kind: 'reputation_tally', key: 'stone.positive', delta: 1 },
    threadEvent('Two piers stand behind {name}\'s yard, one of each mortar, with the same date chalked on both.'),
  ],
  onLost: [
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
    threadBond('lodd', true),
    threadBond('hamon', false),
    { kind: 'reputation_tally', key: 'stone.positive', delta: 1 },
    threadEvent('{name} took down the top of his own wall, at his own cost, and stacked the stones in the road.'),
  ],
  onLost: [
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

export const FIRST_THREAD_MASON: readonly UnifiedActionTemplate[] = [
  MASON_THE_SOUTHERNER,
  MASON_A_TRIAL_PIER,
  MASON_NOT_SURE,
  MASON_HIS_OWN_COURSES,
];
