/**
 * The Patron's own thread: giving, and keeping it given.
 *
 * His opening scene (`CO-PATRON`) has the moneylender Halbrecht offer him the debts on
 * the lower street for the last of his fortune. He gives the purse away on the steps
 * and the debts go to someone else (pole a), or he buys the street and the children go
 * cold that night (pole b).
 *
 * - Gave it away: `nothing_left_to_give` (the bailiffs come for Ilse Brandt's house and
 *   he has only the street itself to bring), then `the_streets_purse` (the street has
 *   saved a purse of its own and wants him to hold it).
 * - Bought the street: `rent_day` (the roofs need mending and he has never taken a coin
 *   from anyone), then `his_doors` (Halbrecht wants the street back, at a price that
 *   would feed every child in the district).
 *
 * The half-measure (half the debts bought) goes the second way, so those scenes say
 * "his doors" and never how many. Shape: `first-thread-shared.ts`.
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

export const PATRON_NOTHING_LEFT_TO_GIVE_ID = 'first.patron.nothing_left_to_give';
export const PATRON_THE_STREETS_PURSE_ID = 'first.patron.the_streets_purse';
export const PATRON_RENT_DAY_ID = 'first.patron.rent_day';
export const PATRON_HIS_DOORS_ID = 'first.patron.his_doors';

/** Asking, for a man who has only ever given. */
const NOTHING_LEFT_TO_GIVE_DIFFICULTY = 0.55;
/** Keeping something, for a man who never has. */
const THE_STREETS_PURSE_DIFFICULTY = 0.5;
/** Taking a coin from a poor hand. */
const RENT_DAY_DIFFICULTY = 0.55;
/** Refusing a sum that would feed a district. */
const HIS_DOORS_DIFFICULTY = 0.6;

const ilse = threadPerson('ilse', 'Ilse Brandt', 'laborer', 'mother_on_the_third_step');
const halbrecht = threadPerson('halbrecht', 'Halbrecht', 'broker', 'moneylender');

export const PATRON_NOTHING_LEFT_TO_GIVE: UnifiedActionTemplate = threadScene({
  id: PATRON_NOTHING_LEFT_TO_GIVE_ID,
  name: 'Nothing Left To Give',
  reach: 'heart',
  difficulty: NOTHING_LEFT_TO_GIVE_DIFFICULTY,
  stakes: {
    goal: 'knock on every door and ask the street to come',
    risk: 'stand in her doorway by himself',
    won: 'knocked on every door and asked the street to come',
    lost: 'stood in her doorway by himself',
  },
  description: 'The street\'s debts were sold on, and the bailiffs are coming for the first house. {name} gave his last coin away on these steps.',
  purposeLine: 'Ask them, for once',
  cast: [ilse],
  scene:
    'Halbrecht sold the debts within the month, as {name} knew he would, to a man who does not come to the street himself. The bailiffs are coming in the morning for the first house. ' +
    'It belongs to {cast:ilse}, whose daughter sits on the third step and once asked {name} whether he was cold. ' +
    'His purse has been empty since that night. He has a cloak, and the name the street knows him by. ' +
    'There are forty doors. Behind every one is somebody he has given to and never asked for anything. He does not know how to knock on a door with empty hands.',
  won: '{name} knocked on every door on the street before dawn and said the same thing at each: he had nothing, and he needed them. By morning the steps of {cast:ilse}\'s house were full.',
  lost: '{name} could not make himself knock. He stood in {cast:ilse}\'s doorway alone at dawn, in his cloak, and the bailiffs moved him gently to one side.',
  dealTags: ['presence', 'social'],
  cards: [
    {
      id: 'patron.empty_hands',
      name: 'Empty Hands',
      sphere: 'spirit',
      cost: 1,
      picture: 'generic.blessing',
      effect: 'Take the shame out of his empty hands for as long as it takes to knock.',
      won: 'His hands were empty, and he found that a door opens to them all the same.',
      lost: 'His hands were empty, and he put them back under his cloak.',
    },
    {
      id: 'patron.what_they_remember',
      name: 'What They Remember',
      sphere: 'time',
      cost: 2,
      picture: 'generic.memory',
      effect: 'Behind each door, bring back the night he stood on that step with something in his hand.',
      won: 'Each of them remembered a night, and came out for the sake of it.',
      lost: 'Each of them remembered a night. Nobody had come to remind them.',
    },
  ],
  told: {
    initiation: 'Bailiffs are coming for a house on the street where {name} gave away his last coin.',
    success: '{name} asked the whole street to stand on the steps of one house, and it came.',
    failure: '{name} stood alone in a doorway against the bailiffs and was moved aside.',
  },
  onWon: [
    threadBond('ilse', true),
    { kind: 'reputation_tally', key: 'heart.positive', delta: 1 },
    threadSeed(PATRON_THE_STREETS_PURSE_ID, THREAD_CLOSE_DELAY_TICKS, 'The street stood on the steps and the bailiffs went away. It has started saving, a coin at a time.'),
    threadEvent('Forty households stood on the steps of {cast:ilse}\'s house because {name} asked them to. The bailiffs did not go in.'),
  ],
  onLost: [
    threadBond('ilse', false),
    threadMark('reputation_note', 'Could give to a whole street and could not ask it for one morning'),
    threadSeed(PATRON_THE_STREETS_PURSE_ID, THREAD_CLOSE_DELAY_TICKS, 'One house on the street is empty. The rest have started saving, a coin at a time.'),
    threadEvent('{cast:ilse} and her daughter were put out of their house at dawn. {name} was the only one in the doorway.'),
  ],
  wonEnding: {
    overview:
      'The bailiffs looked at the steps and went away to ask for instructions. They have not been back. A man who owns debts from a distance does not like a street that stands up. ' +
      '{cast:ilse} said he should have asked years ago. She said it was no kindness to let people take and take and never once be needed. ' +
      'He had not thought of it as something he was keeping from them.',
    changes: [
      personChange(
        'patron_nothing_won_ilse', 'ilse', 'should have asked years ago',
        '{cast:ilse} says he should have asked years ago. Her house is still hers, and her door is open to him.',
        'gain',
      ),
      hookChange(
        'patron_nothing_won_street', 'A Street That Stands Up', 'have not been back',
        'The bailiffs have not been back. The street has learned that it can be asked, and what it can do.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:ilse} and the girl are sleeping in a neighbour\'s back room. The neighbours came out afterwards, when they heard. Several of them asked him why he had not knocked. ' +
      'He had no answer that did not sound like pride. ' +
      'The girl asked him again whether he was cold. He had already given the cloak to her mother.',
    changes: [
      personChange(
        'patron_nothing_lost_ilse', 'ilse', 'a neighbour\'s back room',
        '{cast:ilse} and her daughter sleep in a neighbour\'s back room. She does not blame him, and that is hard to bear.',
        'loss',
      ),
      hookChange(
        'patron_nothing_lost_house', 'The First House', 'why he had not knocked',
        'The street asks why he had not knocked. One house is empty, and the bailiffs have thirty-nine more on their list.',
        'loss',
      ),
    ],
  },
});

export const PATRON_THE_STREETS_PURSE: UnifiedActionTemplate = threadScene({
  id: PATRON_THE_STREETS_PURSE_ID,
  name: 'The Street\'s Purse',
  reach: 'gold',
  difficulty: THE_STREETS_PURSE_DIFFICULTY,
  stakes: {
    goal: 'keep the street\'s purse whole until it is enough',
    risk: 'give it away to the first cold child',
    won: 'kept the street\'s purse whole until it was enough',
    lost: 'gave it away to the first cold child',
  },
  description: 'The street has saved a purse to buy back its own debts, and wants {name} to hold it. He has never kept a coin overnight.',
  purposeLine: 'Hold it for them',
  cast: [ilse, halbrecht],
  scene:
    'The street has been saving: a coin from each door, each week, in a purse. It means to buy its own debts back. {cast:halbrecht} has said that he can arrange it, for the right sum. ' +
    '{cast:ilse} has brought the purse to {name}. The street voted. They want him to hold it, because he is the only person they know who has never kept a coin. ' +
    'It is not enough yet. It will be by spring, if nobody touches it. ' +
    'It is a hard winter, and he will walk past the steps every day with their purse under his cloak. He has never in his life held money and not given it to the first person who needed it.',
  won: '{name} carried the purse past the steps every day until spring and did not open it. He begged bread for the children with his own mouth instead. In spring he counted it out in front of {cast:halbrecht}, and it was enough.',
  lost: '{name} opened the purse in the second week of the frost, for a child with a cough. Then for another. By spring he had given the street\'s savings back to the street, a coin at a time.',
  dealTags: ['insight', 'labor'],
  cards: [
    {
      id: 'patron.a_knot_in_the_string',
      name: 'A Knot In The String',
      sphere: 'matter',
      cost: 1,
      picture: 'generic.matter',
      effect: 'Pull the purse string into a knot his cold fingers cannot open in a hurry.',
      won: 'The knot held long enough, each time, for him to think of spring.',
      lost: 'The knot held for a while. He had a great deal of practice with purse strings.',
    },
    {
      id: 'patron.next_winter',
      name: 'Next Winter',
      sphere: 'time',
      cost: 2,
      picture: 'generic.luck',
      effect: 'Show him the steps a year from now, both ways: with the debts paid, and with them sold again.',
      won: 'He saw next winter on the steps, and for once it weighed as much as tonight.',
      lost: 'He saw next winter, and it was far away, and the cough was in front of him.',
    },
  ],
  told: {
    initiation: 'The street has saved a purse to buy its own debts, and has asked {name} to keep it until spring.',
    success: '{name} kept the street\'s purse unopened all winter, and it bought back the street\'s debts.',
    failure: '{name} gave the street\'s savings away over the winter, a coin at a time.',
  },
  onWon: [
    threadBond('ilse', true),
    threadBond('halbrecht', true),
    { kind: 'reputation_tally', key: 'gold.positive', delta: 1 },
    threadEvent('The lower street bought back its own debts from a purse {name} kept all winter. {cast:halbrecht} counted it twice.'),
  ],
  onLost: [
    threadBond('ilse', false),
    threadMark('debt', 'Gave away a purse that was the street\'s, not his'),
    threadEvent('The lower street\'s savings were gone by spring. {name} had given them to the street\'s own children, a coin at a time.'),
  ],
  wonEnding: {
    overview:
      '{cast:halbrecht} counted it twice and handed over the debts tied with string. He said he had not thought the man had it in him. ' +
      'The street burned the papers on the steps, one house at a time. Nobody on it can be thrown out now, and nobody owns it but the people in it. ' +
      '{name} has kept something given. It was harder than giving it.',
    changes: [
      personChange(
        'patron_purse_won_ilse', 'ilse', 'burned the papers on the steps',
        '{cast:ilse} burned the papers on the steps with the rest. The street would trust him with anything it has.',
        'gain',
      ),
      personChange(
        'patron_purse_won_halbrecht', 'halbrecht', 'had not thought the man had it in him',
        '{cast:halbrecht} had not thought the man had it in him. He will deal with him again, and more carefully.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      'Nobody on the street went hungry that winter. In spring {cast:ilse} came for the purse and he showed her what was in it. ' +
      'She was not angry. She said they had asked a river to be a jar. She said it was their own fault as much as his. ' +
      '{cast:halbrecht} has found another buyer. The street is saving again, and somebody else is holding it.',
    changes: [
      personChange(
        'patron_purse_lost_ilse', 'ilse', 'asked a river to be a jar',
        '{cast:ilse} says they asked a river to be a jar. The street still loves him, and will not hand him a purse again.',
        'loss',
      ),
      hookChange(
        'patron_purse_lost_buyer', 'Another Buyer', 'found another buyer',
        'Halbrecht has found another buyer for the street\'s debts. A winter of savings is gone, kindly.',
        'loss',
      ),
    ],
  },
});

export const PATRON_RENT_DAY: UnifiedActionTemplate = threadScene({
  id: PATRON_RENT_DAY_ID,
  name: 'Rent Day',
  reach: 'gold',
  difficulty: RENT_DAY_DIFFICULTY,
  stakes: {
    goal: 'take a fair rent and mend the roofs with it',
    risk: 'forgive every rent and let the roofs go',
    won: 'took a fair rent and mended the roofs with it',
    lost: 'forgave every rent and let the roofs go',
  },
  description: '{name} owns doors on the lower street now, and their roofs leak. It is the first rent day, and he has never taken a coin from anyone.',
  purposeLine: 'Take what the roofs need',
  cast: [ilse],
  scene:
    '{name} owns doors on the lower street now. Nobody behind them can be thrown out. That was the whole of his plan. ' +
    'The roofs leak. The well rope is rotten. His purse went to Halbrecht, and a landlord with no rents is only a man with a great many roofs. ' +
    'It is the first rent day. {cast:ilse}, from the house by the third step, has come with a few coins in a cloth, since she always pays. She is holding them out. ' +
    'He has put coins into that hand. He has never once taken one out of it.',
  won: '{name} took a third of what {cast:ilse} held out and closed her fingers over the rest. He took the same from every door that could pay it. He wrote each coin down where the whole street could read it, and beside it the roof it was for.',
  lost: '{name} folded the cloth back over her coins and told her that there was no rent on his street. He said it at every door. They blessed him for it, and it rained that night.',
  dealTags: ['craft', 'social'],
  cards: [
    {
      id: 'patron.rain_on_the_slates',
      name: 'Rain On The Slates',
      sphere: 'entropy',
      cost: 1,
      picture: 'generic.decay',
      effect: 'Let him hear the rain getting into every one of his roofs at once.',
      won: 'He heard the rain in the rafters, and it was louder than his shame.',
      lost: 'He heard the rain, and told himself that roofs can wait and people cannot.',
    },
    {
      id: 'patron.an_open_ledger',
      name: 'An Open Ledger',
      sphere: 'mind',
      cost: 2,
      picture: 'generic.oath',
      effect: 'Put it into his head that a coin written down in the open is held, not kept.',
      won: 'He saw that he could take a coin and still not keep it, and his hand opened.',
      lost: 'He saw the ledger in his mind, and it looked like Halbrecht\'s.',
    },
  ],
  told: {
    initiation: 'It is the first rent day on the street {name} bought, and its roofs are leaking.',
    success: '{name} took a small rent from the street he owns and wrote down the roof each coin was for.',
    failure: '{name} forgave every rent on the street he owns, and has nothing to mend it with.',
  },
  onWon: [
    threadBond('ilse', true),
    { kind: 'reputation_tally', key: 'gold.positive', delta: 1 },
    threadSeed(PATRON_HIS_DOORS_ID, THREAD_CLOSE_DELAY_TICKS, 'The roofs on his street are being mended out of its own rents. Halbrecht has noticed what the ground is worth.'),
    threadEvent('{name} collected his first rents, a third of what was offered, and nailed the account to the well.'),
  ],
  onLost: [
    threadBond('ilse', false),
    threadMark('reputation_note', 'Owns a street and will not take a coin to keep it standing'),
    threadSeed(PATRON_HIS_DOORS_ID, THREAD_CLOSE_DELAY_TICKS, 'The roofs on his street are leaking and there is no rent to mend them. Halbrecht has noticed what the ground is worth.'),
    threadEvent('{name} forgave every rent on the lower street. A roof at the far end came in before the month was out.'),
  ],
  wonEnding: {
    overview:
      'The first roof was mended within the week, and the street came out to watch the slates go on. ' +
      '{cast:ilse} said that she liked it better this way. She said a gift is a thing you say thank you for, and a rent is a thing you can complain about, and she had been wanting to complain about that roof for nine years. ' +
      'He is a landlord. He had thought the word would taste worse.',
    changes: [
      personChange(
        'patron_rent_won_ilse', 'ilse', 'liked it better this way',
        '{cast:ilse} liked it better this way. She pays her third, and tells him exactly what is wrong with the roof.',
        'gain',
      ),
      hookChange(
        'patron_rent_won_roofs', 'The Account On The Well', 'mended within the week',
        'The first roof was mended within the week. The street can read where every coin went.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'A roof at the far end came in before the month was out, onto a bed, with nobody in it by luck. ' +
      '{cast:ilse} came with her coins again, and this time she was sharp with him. She said she was a tenant and not a beggar, and that he might let her be one. ' +
      'He owns the street and cannot keep the rain off it. Nobody can be thrown out. Some of them may have to leave.',
    changes: [
      personChange(
        'patron_rent_lost_ilse', 'ilse', 'a tenant and not a beggar',
        '{cast:ilse} says she is a tenant and not a beggar. He would not let her pay, and she has not forgiven the roof.',
        'loss',
      ),
      hookChange(
        'patron_rent_lost_roof', 'A Roof At The Far End', 'cannot keep the rain off it',
        'He owns the street and cannot keep the rain off it. There is no rent to mend anything with.',
        'loss',
      ),
    ],
  },
});

export const PATRON_HIS_DOORS: UnifiedActionTemplate = threadScene({
  id: PATRON_HIS_DOORS_ID,
  name: 'His Doors',
  reach: 'gold',
  difficulty: HIS_DOORS_DIFFICULTY,
  stakes: {
    goal: 'keep the street, and refuse the purse',
    risk: 'sell the street and give the purse away',
    won: 'kept the street, and refused the purse',
    lost: 'sold the street and gave the purse away',
  },
  description: 'Halbrecht wants to buy {name}\'s doors back for a river merchant. The price would feed every child in the lower district for years.',
  purposeLine: 'Keep it given',
  cast: [halbrecht, ilse],
  scene:
    '{cast:halbrecht} is waiting at the end of the street, as before. He has a buyer: a river merchant who wants the ground for warehouses and will pay four times what {name} gave. ' +
    'He has brought the purse so that it can be seen. It is heavier than any {name} has ever held. ' +
    'It would feed every child in the lower district, not only this street, for years. {cast:halbrecht} says so himself. He has learned which argument works. ' +
    '{cast:ilse} is on her step, watching the two of them. Nobody on that street can be thrown out, for exactly as long as he goes on owning it.',
  won: '{name} did not take the purse into his hands. He said the street was not his to sell. He said he only held it. {cast:halbrecht} weighed the purse once more in front of him and put it away.',
  lost: '{name} took the purse. He told himself the sum of it all the way up the street: so many children, so many winters. He had begun giving it away before he reached the third step.',
  dealTags: ['insight', 'presence'],
  cards: [
    {
      id: 'patron.the_smell_of_the_steps',
      name: 'The Smell Of The Steps',
      sphere: 'life',
      cost: 1,
      picture: 'generic.warmth',
      effect: 'Bring him the street as it smells at this hour: suppers cooking, behind doors that are his to keep shut.',
      won: 'He smelled the suppers, and the purse smelled of nothing at all.',
      lost: 'He smelled the suppers, and thought of all the streets where there were none.',
    },
    {
      id: 'patron.weigh_the_purse_true',
      name: 'Weigh The Purse True',
      sphere: 'matter',
      cost: 2,
      picture: 'generic.matter',
      effect: 'Let the purse weigh in his mind what it weighs: years of bread, and then nothing, and warehouses.',
      won: 'He felt where the purse ended, and the street did not end.',
      lost: 'He felt the weight of it, and a weight like that had never stayed in his hands for long.',
    },
  ],
  told: {
    initiation: 'Halbrecht has offered {name} four times its price for the street he owns, on behalf of a river merchant.',
    success: '{name} refused to sell the street he owns, though the price would have fed the district.',
    failure: '{name} sold the street he owned and gave the money away to the lower district.',
  },
  onWon: [
    threadBond('ilse', true),
    threadBond('halbrecht', false),
    { kind: 'reputation_tally', key: 'heart.positive', delta: 1 },
    threadEvent('{cast:halbrecht} offered {name} four times the price of his street, and carried the purse away again.'),
  ],
  onLost: [
    threadBond('ilse', false),
    threadMark('betrayal', 'Sold the street he had bought so that nobody on it could be thrown out'),
    threadEvent('{name} sold the lower street to a river merchant and gave away the price. The notices to quit went up within the month.'),
  ],
  wonEnding: {
    overview:
      '{cast:halbrecht} said it was the first time in his life he had seen a man refuse to be generous. He did not mean it kindly. ' +
      'The children of the other streets are still hungry, and {name} knows the number of them. He has kept one street. ' +
      '{cast:ilse} did not ask what the man with the purse had wanted. She sent her daughter down with a bowl of supper.',
    changes: [
      personChange(
        'patron_doors_won_ilse', 'ilse', 'a bowl of supper',
        '{cast:ilse} sent her daughter down with a bowl of supper. She has guessed what he was offered and what he said.',
        'gain',
      ),
      personChange(
        'patron_doors_won_halbrecht', 'halbrecht', 'refuse to be generous',
        '{cast:halbrecht} has seen him refuse to be generous. He has no argument left that works, and he resents it.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The lower district ate well for a season, and blessed him. The purse was empty by midsummer. ' +
      'The notices to quit went up on his old doors within the month. The river merchant is not a cruel man. He wants warehouses. ' +
      '{cast:ilse} did not bless him. She asked where he thought the children he had fed were going to sleep.',
    changes: [
      personChange(
        'patron_doors_lost_ilse', 'ilse', 'did not bless him',
        '{cast:ilse} did not bless him. She has a notice to quit on the door he once bought to keep her in.',
        'loss',
      ),
      hookChange(
        'patron_doors_lost_notices', 'Notices To Quit', 'empty by midsummer',
        'The purse was empty by midsummer, and the street is going to be warehouses. He gave away the one thing he had kept.',
        'loss',
      ),
    ],
  },
});

export const FIRST_THREAD_PATRON: readonly UnifiedActionTemplate[] = [
  PATRON_NOTHING_LEFT_TO_GIVE,
  PATRON_THE_STREETS_PURSE,
  PATRON_RENT_DAY,
  PATRON_HIS_DOORS,
];
