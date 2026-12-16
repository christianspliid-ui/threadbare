/**
 * The Pit Fighter's own thread: whose stake he carries.
 *
 * His opening scene (`CO-CHAMPION`) has Maren in the third row with everything she owns
 * on him, and the pit boss's man offering three purses to go down in the fourth. He
 * fights on (pole a) or goes down (pole b).
 *
 * - Fought on: `the_third_row` (the pit's owner, Osk Bellard, calls that fight crooked
 *   and wants her stake; she needs him to swear it was straight, Bellard needs him to
 *   lose his temper). Sworn, `his_own_name` (Maren asks for his name on a bid, and
 *   not his fists). Goaded, `one_more_bout` (against Tobin Reed, with her dray on it).
 * - Went down: `three_purses` (he meets Maren hauling by handcart), then
 *   `the_fourth_round_again` (Bellard wants it done a second time, with a drover's
 *   boy, Jem Callow, in the third row).
 *
 * The half-measure (a draw, her stake returned) goes the first way, so `the_third_row`
 * says she drove her dray home and never that she won. Shape: `first-thread-shared.ts`.
 *
 * A season after `the_fourth_round_again`, whichever way it went: `in_harness` (went down:
 * Maren has a hauling contract too heavy for one, and wants his back, in the street, where
 * the pit can watch its champion pull a cart).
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

export const CHAMPION_THE_THIRD_ROW_ID = 'first.champion.the_third_row';
export const CHAMPION_THREE_PURSES_ID = 'first.champion.three_purses';
export const CHAMPION_THE_FOURTH_ROUND_AGAIN_ID = 'first.champion.the_fourth_round_again';
export const CHAMPION_ONE_MORE_BOUT_ID = 'first.champion.one_more_bout';
export const CHAMPION_HIS_OWN_NAME_ID = 'first.champion.his_own_name';
export const CHAMPION_IN_HARNESS_ID = 'first.champion.in_harness';

/** Keeping his hands open on a table while a man who knows him works on his temper. */
const THIRD_ROW_DIFFICULTY = 0.5;
/** Saying aloud what he was paid for, to the person it cost. */
const THREE_PURSES_DIFFICULTY = 0.5;
/** Turning down the one kind of work the pit still has for him. */
const FOURTH_ROUND_AGAIN_DIFFICULTY = 0.55;
/** A bout on ribs that never set right, against a man ten years younger. */
const ONE_MORE_BOUT_DIFFICULTY = 0.6;
/** Risking the one thing that is his. */
const HIS_OWN_NAME_DIFFICULTY = 0.45;
/** Being seen, by everyone who ever cheered him, pulling a handcart. */
const IN_HARNESS_DIFFICULTY = 0.5;

const maren = threadPerson('maren', 'Maren Tarrow', 'merchant', 'carter_from_the_third_row');
const bellard = threadPerson('bellard', 'Osk Bellard', 'broker', 'owner_of_the_pit');
const tobin = threadPerson('tobin', 'Tobin Reed', 'mercenary', 'pit_fighter');
const jem = threadPerson('jem', 'Jem Callow', 'laborer', 'boy_in_the_third_row');

export const CHAMPION_THE_THIRD_ROW: UnifiedActionTemplate = threadScene({
  id: CHAMPION_THE_THIRD_ROW_ID,
  name: 'The Third Row',
  reach: 'iron',
  difficulty: THIRD_ROW_DIFFICULTY,
  stakes: {
    goal: 'swear the fight was straight and keep his fists down',
    risk: 'be goaded back into the pit with her stake on him',
    won: 'swore the fight was straight and kept his fists down',
    lost: 'was goaded back into the pit with her stake on him',
  },
  description: 'The woman who put up everything she owned on {name} has found him. The pit wants her stake.',
  purposeLine: 'Keep his fists down',
  cast: [maren, bellard],
  scene:
    '{cast:maren} sat in the third row the night {name} would not go down in the fourth. She had put up everything she owned on him: her dead husband\'s dray and its team. She drove them home that night. ' +
    'Now {cast:bellard}, who owns the pit, says that fight was crooked and her stake is forfeit to the house. ' +
    'Both of them have come: she with the pit\'s two stewards to hear {name} swear it was straight, he to hear it too, from close by. ' +
    '{cast:maren} says three sentences will do. {cast:bellard} leans on the table and asks, kindly, how the ribs are. ' +
    'He says a man with nothing to hide would be glad to prove it, in the pit, any night this month.',
  won: '{name} kept his hands flat on the table and said it in three sentences. The stewards wrote them down. {cast:bellard} was still talking when they stood up.',
  lost: '{name} was on his feet before the second sentence. {cast:bellard} smiled and named the night. Then he named the stake, and it was the dray.',
  dealTags: ['presence', 'might'],
  cards: [
    {
      id: 'champion.hands_on_the_table',
      name: 'Weight His Hands',
      sphere: 'matter',
      cost: 1,
      picture: 'generic.matter',
      effect: 'Make his hands heavy on the table, so that a fist is a thing he has to decide to lift.',
      won: 'His hands stayed where they were, and he looked at them as if they were someone else\'s.',
      lost: 'His hands were heavy, and he made fists of them anyway.',
    },
    {
      id: 'champion.her_face_that_night',
      name: 'Show Him The Third Row',
      sphere: 'mind',
      cost: 2,
      picture: 'generic.memory',
      effect: 'Give him her face as it was that night, in the third row, when she had nothing left to put up.',
      won: 'He saw her in the third row, and understood that she had not enjoyed it.',
      lost: 'He saw her in the third row, and it made him want to win for her again.',
    },
  ],
  told: {
    initiation: 'The woman who bet everything on {name} has found him. The pit says the fight was crooked and wants her stake.',
    success: '{name} swore the fight was straight and kept his fists down, and the woman in the third row kept her dray.',
    failure: '{name} let the pit\'s owner goad him into one more bout, with the woman\'s dray staked on it.',
  },
  onWon: [
    threadBond('maren', true),
    threadBond('bellard', false),
    threadSeed(CHAMPION_HIS_OWN_NAME_ID, THREAD_CLOSE_DELAY_TICKS, 'The carter from the third row kept her dray. She has a plan, and has not decided whether he is in it.'),
    threadEvent('{name} swore before the pit\'s stewards that his last fight was straight, and {cast:maren} kept the dray she had staked on it.'),
  ],
  onLost: [
    threadBond('maren', false),
    threadMark('debt', 'Put Maren Tarrow\'s dray on a fight she did not ask for'),
    threadSeed(
      CHAMPION_ONE_MORE_BOUT_ID,
      THREAD_CLOSE_DELAY_TICKS,
      'The pit fighter owes the pit one more bout, and a widow\'s dray is staked on it.',
    ),
    threadEvent('{cast:bellard} has a bout to sell: {name}, on bad ribs, with a carter\'s dray staked on him.'),
  ],
  wonEnding: {
    overview:
      'The stewards found for {cast:maren}. {cast:bellard} took it well, as a man does who has other ways to make money. ' +
      'Outside, {cast:maren} said she had not put the dray up because she believed in him. She had put it up because she had nothing else and the odds were long. ' +
      'She said she was glad he won, and gladder that he sat still.',
    changes: [
      personChange(
        'champion_row_won_maren', 'maren', 'kept her dray',
        '{cast:maren} kept her dray. She has no wish to see another fight.',
        'gain',
      ),
      personChange(
        'champion_row_won_bellard', 'bellard', 'other ways to make money',
        '{cast:bellard} lost the claim. He has other ways to make money, and a new fighter to make it with.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:maren} did not offer the dray. {cast:bellard} named it, and {name} had already said yes to the bout, and the stewards wrote both down together. ' +
      'She said nothing until they were outside. Then she said that the first time she had chosen to put it on him. ' +
      'She asked whether he had noticed the difference.',
    changes: [
      personChange(
        'champion_row_lost_maren', 'maren', 'did not offer the dray',
        '{cast:maren} did not offer the dray. It is staked on him all the same.',
        'loss',
      ),
      hookChange(
        'champion_row_lost_bout', 'One More Bout', 'owes the pit',
        '{name} owes the pit a bout this month. His ribs never set right.',
        'loss',
      ),
    ],
  },
});

export const CHAMPION_ONE_MORE_BOUT: UnifiedActionTemplate = threadScene({
  id: CHAMPION_ONE_MORE_BOUT_ID,
  name: 'One More Bout',
  reach: 'iron',
  difficulty: ONE_MORE_BOUT_DIFFICULTY,
  stakes: {
    goal: 'win the bout he was goaded into',
    risk: 'lose her dray on a fight she never asked for',
    won: 'won the bout he was goaded into',
    lost: 'lost her dray on a fight she never asked for',
  },
  description: 'The bout {name} was goaded into has come due. Maren Tarrow\'s dray is staked on it.',
  purposeLine: 'Win it',
  cast: [tobin, maren, bellard],
  scene:
    'The pit is full. {cast:bellard} has sold the bout as a grudge, and put up his new man: {cast:tobin}, nineteen, quick, with someone\'s rent riding on him too. ' +
    '{name}\'s ribs never set right, and {cast:tobin} has been told which side. ' +
    '{cast:maren} is in the third row. She did not want to come. She said that if her dray was going to be lost, she would watch it go. ' +
    'The crowd is shouting his name, and this time he can hear it.',
  won: '{name} took the bad side for four rounds to make the boy careless, and put him down in the fifth. He looked at the third row. {cast:maren} was already leaving.',
  lost: '{cast:tobin} found the ribs in the second round and kept finding them. {name} got up three times. The fourth time {cast:maren} stood in the third row and shook her head.',
  dealTags: ['might', 'peril'],
  cards: [
    {
      id: 'champion.bind_the_ribs',
      name: 'Bind The Ribs',
      sphere: 'life',
      cost: 2,
      picture: 'generic.vigor',
      effect: 'Knit the cracked ribs for one night, well enough to take what is coming.',
      won: 'The ribs held when the boy found them, and the boy\'s face changed.',
      lost: 'The ribs held for a round. The boy kept hitting them until they did not.',
    },
    {
      id: 'champion.slow_the_boy',
      name: 'Tire The Boy',
      sphere: 'entropy',
      cost: 1,
      picture: 'generic.decay',
      effect: 'Put a long day into the boy\'s legs, so that being quick costs him.',
      won: 'The boy was half a step late by the fourth round.',
      lost: 'The boy slowed, and at nineteen slow was still quick enough.',
    },
  ],
  told: {
    initiation: 'The bout {name} was goaded into has come due, with a widow\'s dray staked on him.',
    success: '{name} won the bout he was goaded into, and the woman in the third row kept her dray and stopped watching.',
    failure: '{name} lost the bout he was goaded into, and the woman in the third row lost her dray.',
  },
  onWon: [
    threadBond('tobin', false),
    { kind: 'reputation_tally', key: 'iron.positive', delta: 1 },
    threadEvent('{name} won a grudge bout on bad ribs. {cast:maren}, whose dray was staked on it, left before the count.'),
  ],
  onLost: [
    threadBond('maren', false),
    threadMark('debt', 'Lost Maren Tarrow\'s dray and team on a bout she never asked for'),
    threadEvent('{name} lost a grudge bout to {cast:tobin}. {cast:maren}\'s dray and team went to the pit.'),
  ],
  wonEnding: {
    overview:
      '{cast:maren} kept the dray. She came to the back afterwards, where he was being strapped up, and said so, and said thank you, because she is fair. ' +
      'Then she said she would never watch him again. A win did not make it his to stake. ' +
      '{cast:tobin} was carried out past them. Someone in the crowd had lost their rent on him.',
    changes: [
      personChange(
        'champion_bout_won_maren', 'maren', 'will not watch him again',
        '{cast:maren} kept her dray and will not watch him again.',
        'mixed',
      ),
      personChange(
        'champion_bout_won_tobin', 'tobin', 'lost their rent',
        '{cast:tobin} was carried out. Someone lost their rent on him, and he knows which face it was.',
        'loss',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:bellard}\'s men took the dray and the team the same night. {cast:maren} watched them harness up. ' +
      'She told {name} she was not angry about the dray. She had lost it once already, the night she put it on him, and got it back by luck. ' +
      'What she minded was that this time nobody had asked her. She has a handcart. She says the road is the same road.',
    changes: [
      personChange(
        'champion_bout_lost_maren', 'maren', 'hauls by handcart',
        '{cast:maren} hauls by handcart now. She says nobody asked her, and she is right.',
        'loss',
      ),
      hookChange(
        'champion_bout_lost_dray', 'A Dray In The Pit\'s Yard', 'stands in the pit\'s yard',
        'A widow\'s dray stands in the pit\'s yard. {name} put it there.',
        'loss',
      ),
    ],
  },
});

export const CHAMPION_HIS_OWN_NAME: UnifiedActionTemplate = threadScene({
  id: CHAMPION_HIS_OWN_NAME_ID,
  name: 'His Own Name',
  reach: 'heart',
  difficulty: HIS_OWN_NAME_DIFFICULTY,
  stakes: {
    goal: 'put his own name beside hers on the bid',
    risk: 'offer to fight for the money and be turned down',
    won: 'put his own name beside hers on the bid',
    lost: 'offered to fight for the money and was turned down',
  },
  description: 'Maren Tarrow is bidding for a carting contract. She wants {name}\'s name on it beside hers, and nothing staked on his fists.',
  purposeLine: 'Stake something of his own',
  cast: [maren],
  scene:
    '{cast:maren} hauls freight, and she has come on her own business, by road. ' +
    'The quarry is letting its carting for three years to whoever the quarrymen will trust with a loaded wagon on a hill. She means to bid. ' +
    'The quarrymen do not know her. They know {name}: half of them have shouted his name. ' +
    'She wants that name written on the bid beside hers, as a partner, answerable with her if a load goes over the edge. ' +
    'She says he has spent his life carrying other people\'s stakes, and asks whether he has ever put up anything of his own.',
  won: '{name} made his mark beside hers. His hand shook more than it ever had in the pit. {cast:maren} blotted it and said that was the first thing she had seen him risk.',
  lost: '{name} said he could raise the bond faster in a ring, in one night. {cast:maren} folded the bid and said that was the one thing she had not asked him for.',
  dealTags: ['presence', 'social'],
  cards: [
    {
      id: 'champion.quiet_the_crowd_in_him',
      name: 'Quiet The Crowd In Him',
      sphere: 'spirit',
      cost: 2,
      picture: 'generic.crowd',
      effect: 'Still the crowd he carries in his head, the one that only ever shouts for a fight.',
      won: 'It went quiet in him, and in the quiet a pen did not seem a small thing.',
      lost: 'It went quiet in him, and he missed the noise, and reached for it.',
    },
    {
      id: 'champion.steady_the_pen',
      name: 'Steady The Pen',
      sphere: 'force',
      cost: 1,
      picture: 'generic.strength',
      effect: 'Close his hand on the pen the way it closes on a wrist-wrap.',
      won: 'He held the pen as if it might get away, and made his mark.',
      lost: 'He held the pen too hard, and put it down to flex his fingers, and did not pick it up.',
    },
  ],
  told: {
    initiation: 'The woman from the third row wants {name}\'s name on a carting bid beside hers.',
    success: '{name} put his own name on a carting bid beside the woman from the third row.',
    failure: '{name} offered to fight for the bond money, and the woman from the third row bid without him.',
  },
  onWon: [
    threadBond('maren', true),
    { kind: 'reputation_tally', key: 'gold.positive', delta: 1 },
    threadEvent('{name} is named as partner on {cast:maren}\'s bid for the quarry\'s carting. It is the first paper he has put his mark on.'),
  ],
  onLost: [
    threadBond('maren', false),
    threadMark('reputation_note', 'Offered his fists when he was asked for his name'),
    threadEvent('{cast:maren} bid for the quarry\'s carting alone. {name} had offered to fight for the bond.'),
  ],
  wonEnding: {
    overview:
      'The quarrymen gave them the carting. One of them said he had lost a week\'s wage on {name} once and would like to see him work it off. ' +
      '{cast:maren} runs the wagons. {name} is answerable for them, which so far has meant walking the hill road in the rain to look at a wheel. ' +
      'Nobody shouted his name. He found he could hear the wheel better.',
    changes: [
      personChange(
        'champion_name_won_maren', 'maren', 'partner',
        '{cast:maren} has a partner on the quarry road. She says he is slow with a tally and good on a hill.',
        'gain',
      ),
      hookChange(
        'champion_name_won_bid', 'Answerable For The Wagons', 'his name',
        'The quarry\'s carting runs under his name and hers for three years. If a load goes over the edge, it is his to answer for.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:maren} bid alone. The quarrymen did not know her, and gave the carting to a man from the valley with worse wagons. ' +
      'She was not surprised, and she did not say it was his doing. ' +
      'She said that he would fight for anyone and stand beside no one, and that she had needed to find out which she was to him.',
    changes: [
      personChange(
        'champion_name_lost_maren', 'maren', 'bid alone',
        '{cast:maren} bid alone and lost. She knows now what he will do for her and what he will not.',
        'loss',
      ),
      hookChange(
        'champion_name_lost_fists', 'Fists For Hire', 'fight for anyone',
        'It is said on the quarry road that the pit fighter will fight for anyone and sign for no one.',
        'loss',
      ),
    ],
  },
});

export const CHAMPION_THREE_PURSES: UnifiedActionTemplate = threadScene({
  id: CHAMPION_THREE_PURSES_ID,
  name: 'Three Purses',
  reach: 'heart',
  difficulty: THREE_PURSES_DIFFICULTY,
  stakes: {
    goal: 'tell her the fourth round as it was',
    risk: 'push the house\'s money at her and say nothing',
    won: 'told her the fourth round as it was',
    lost: 'pushed the house\'s money at her and said nothing',
  },
  description: 'The woman who lost everything on {name} in the fourth round is hauling by handcart, and she has seen him.',
  purposeLine: 'Tell her how it went',
  cast: [maren],
  scene:
    '{name} went down in the fourth round, and the house paid him three purses in the back room. ' +
    '{cast:maren} had put up everything she owned on him that night: her dead husband\'s dray and its team. She was gone from the third row before he got up. ' +
    'He has come on her by accident. She is hauling other people\'s grain on a hired handcart, and she has seen him. ' +
    'She sets the shafts down and waits to hear what he has to say.',
  won: '{name} told her the fourth round as it was: who came to his corner, what was offered, and how he went down. Then he put the three purses on the cart. {cast:maren} heard all of it before she looked at the money.',
  lost: '{name} put the three purses on the handcart and said that should cover it. {cast:maren} asked what it was covering, and he could not say.',
  dealTags: ['presence', 'social'],
  cards: [
    {
      id: 'champion.loosen_his_jaw',
      name: 'Loosen His Jaw',
      sphere: 'spirit',
      cost: 1,
      picture: 'generic.oath',
      effect: 'Unclench the jaw he keeps shut after a fight, so that words can get out of it.',
      won: 'His jaw came loose, and the first thing out of it was the name of the pit boss\'s man.',
      lost: 'His jaw came loose, and he used it to say the money was all there.',
    },
    {
      id: 'champion.the_count',
      name: 'The Count',
      sphere: 'time',
      cost: 2,
      picture: 'generic.memory',
      effect: 'Put the count from that night back in his ears, all ten of it, so that he cannot pretend it was quick.',
      won: 'He heard the count again, and told it to her number by number.',
      lost: 'He heard the count again, and talked over it.',
    },
  ],
  told: {
    initiation: '{name} has met the woman who lost everything on him the night he went down in the fourth.',
    success: '{name} told the woman from the third row how the fourth round went, and what the house paid.',
    failure: '{name} tried to pay the woman from the third row without telling her what for.',
  },
  onWon: [
    threadBond('maren', true),
    threadSeed(CHAMPION_THE_FOURTH_ROUND_AGAIN_ID, THREAD_CLOSE_DELAY_TICKS, 'The pit remembers a man who goes down when he is asked.'),
    threadEvent('{name} told {cast:maren} how he came to go down in the fourth round, with her dray staked on him.'),
  ],
  onLost: [
    threadBond('maren', false),
    threadMark('debt', 'Tried to pay Maren Tarrow for her dray without saying what he had done'),
    threadSeed(CHAMPION_THE_FOURTH_ROUND_AGAIN_ID, THREAD_CLOSE_DELAY_TICKS, 'The pit remembers a man who goes down when he is asked.'),
    threadEvent('{cast:maren} was offered three purses by {name} and no reason. She left them on the rim of a well.'),
  ],
  wonEnding: {
    overview:
      '{cast:maren} took one purse, which is what a dray and team cost, and pushed the other two back. ' +
      'She said she had known the odds when she put it up. What she had not known was that the fight was for sale. ' +
      'She said that knowing was worth more to her than the purse and less than the dray, and picked up the shafts.',
    changes: [
      personChange(
        'champion_purses_won_maren', 'maren', 'knows how the fourth round went',
        '{cast:maren} knows how the fourth round went, from him. She took what she was owed and no more.',
        'mixed',
      ),
      hookChange(
        'champion_purses_won_two', 'Two Purses', 'two purses',
        '{name} still carries two purses of the house\'s money. She would not take them and he has not spent them.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:maren} said that a man who pays without saying what for is paying to be left alone, and that he could have that for nothing. ' +
      'She did not touch the money. It rode on her cart as far as the next well, and she left it on the rim.',
    changes: [
      personChange(
        'champion_purses_lost_maren', 'maren', 'believes he sold her',
        '{cast:maren} believes he sold her for three purses and then tried to buy her quiet.',
        'loss',
      ),
      hookChange(
        'champion_purses_lost_well', 'Three Purses On A Well', 'left the money',
        'She left the money on the rim of a well. Whoever finds it will hear where it came from.',
        'loss',
      ),
    ],
  },
});

export const CHAMPION_THE_FOURTH_ROUND_AGAIN: UnifiedActionTemplate = threadScene({
  id: CHAMPION_THE_FOURTH_ROUND_AGAIN_ID,
  name: 'The Fourth Round Again',
  reach: 'iron',
  difficulty: FOURTH_ROUND_AGAIN_DIFFICULTY,
  stakes: {
    goal: 'refuse to go down a second time',
    risk: 'take the purse and go down in the fourth again',
    won: 'refused to go down a second time',
    lost: 'took the purse and went down in the fourth again',
  },
  description: 'The pit\'s owner has another bout for {name}, on the same terms. There is someone new in the third row.',
  purposeLine: 'Tell him no',
  cast: [bellard, jem],
  scene:
    '{cast:bellard} owns the pit, and he remembers a man who goes down when he is asked. ' +
    'He has found {name} with a bout, a good purse and the same request: the fourth round. ' +
    'While he is still talking, a drover\'s boy pushes in to shake {name}\'s hand. ' +
    '{cast:jem} has put his father\'s six bullocks on {name} to win, because the odds are long and nobody has told him why. ' +
    'He says he will be in the third row. {cast:bellard} smiles at him and says that is the best place to see it from.',
  won: '{name} told {cast:bellard} no, with the boy standing there, and then told the boy to take his bullocks home. {cast:jem} did not understand until {cast:bellard} stopped smiling.',
  lost: '{name} shook the boy\'s hand and wished him luck. {cast:bellard} tucked the purse inside {name}\'s coat himself.',
  dealTags: ['presence', 'might'],
  cards: [
    {
      id: 'champion.the_empty_seat',
      name: 'The Empty Seat',
      sphere: 'mind',
      cost: 2,
      picture: 'generic.memory',
      effect: 'Give him the third row as it was the night he went down: one seat, empty before the count was over.',
      won: 'He saw the empty seat, and then the boy standing where she had sat.',
      lost: 'He saw the empty seat, and told himself the boy was young and would earn it back.',
    },
    {
      id: 'champion.lock_his_knees',
      name: 'Lock His Knees',
      sphere: 'force',
      cost: 1,
      picture: 'generic.strength',
      effect: 'Lock the knees that folded in the fourth round.',
      won: 'His knees would not bend for {cast:bellard}, not even to sit down with him.',
      lost: 'His knees locked, and he said yes standing up.',
    },
  ],
  told: {
    initiation: 'The pit\'s owner wants {name} to go down in the fourth round again, and a drover\'s boy has bet six bullocks on him.',
    success: '{name} refused to go down a second time, and sent a drover\'s boy home with his father\'s bullocks.',
    failure: '{name} went down in the fourth round a second time, with a drover\'s boy in the third row.',
  },
  onWon: [
    threadSeed(CHAMPION_IN_HARNESS_ID, THREAD_AFTER_DELAY_TICKS, 'The carter who lost her dray on him has a hauling contract she cannot pull alone.'),
    threadBond('jem', true),
    threadBond('bellard', false),
    { kind: 'reputation_tally', key: 'iron.positive', delta: 1 },
    threadEvent('{name} turned down {cast:bellard}\'s purse and told {cast:jem} to take his father\'s bullocks home.'),
  ],
  onLost: [
    threadSeed(CHAMPION_IN_HARNESS_ID, THREAD_AFTER_DELAY_TICKS, 'The carter who lost her dray on him has a hauling contract she cannot pull alone.'),
    threadBond('jem', false),
    threadMark('betrayal', 'Went down in the fourth a second time, with a boy\'s bullocks staked on him'),
    threadEvent('{cast:jem} lost his father\'s six bullocks on {name}, who went down in the fourth round.'),
  ],
  wonEnding: {
    overview:
      '{cast:bellard} said there were other fighters and other fourth rounds, which is true. ' +
      '{cast:jem} drove the bullocks home. He will be beaten for taking them, and he will never know how lightly he got off. ' +
      '{name} has no bout, no purse and no pit that will have him. It is the first fight he has turned down.',
    changes: [
      personChange(
        'champion_again_won_jem', 'jem', 'drove his father\'s bullocks home',
        '{cast:jem} drove his father\'s bullocks home. Nobody has told him what he was standing next to.',
        'gain',
      ),
      personChange(
        'champion_again_won_bellard', 'bellard', 'will not offer him a bout again',
        '{cast:bellard} will not offer him a bout again, straight or crooked.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{name} went down in the fourth. He is good at it now, and nobody in the crowd saw it done. ' +
      '{cast:jem} stood in the third row for a long time after the count, working out what to tell his father. ' +
      '{cast:bellard} paid in the back room. He says there is always a fourth round for a man like {name}.',
    changes: [
      personChange(
        'champion_again_lost_jem', 'jem', 'lost his father\'s six bullocks',
        '{cast:jem} lost his father\'s six bullocks on a fight that was sold before the bell.',
        'loss',
      ),
      hookChange(
        'champion_again_lost_bellard', 'The Pit\'s Man', 'always a fourth round',
        'The pit\'s owner says there is always a fourth round for him. He is the house\'s man now, whenever it sends for him.',
        'loss',
      ),
    ],
  },
});

export const CHAMPION_IN_HARNESS: UnifiedActionTemplate = threadScene({
  id: CHAMPION_IN_HARNESS_ID,
  name: 'In Harness',
  reach: 'iron',
  difficulty: IN_HARNESS_DIFFICULTY,
  stakes: {
    goal: 'pull the carter\'s load himself, past the pit',
    risk: 'send the carter a purse and stay away',
    won: 'pulled the carter\'s load himself, past the pit',
    lost: 'sent the carter a purse and stayed away',
  },
  description: 'The carter who lost everything on {name} has a contract too heavy to haul alone. She wants his back, not his money.',
  purposeLine: 'Get in the harness',
  cast: [maren, bellard],
  scene:
    '{cast:maren} lost her dray the night {name} went down, and has hauled by handcart since. She has won a contract at last: quarry stone for the new granary, forty loads, up the hill. It is too heavy for one. ' +
    'She has not come for an apology. She had that, or did not, and it moved no stone either way. She wants a second pair of shoulders for six weeks, at a hauler\'s wage. ' +
    'He still has something left of the three purses. He could hire her a mule with it and never be seen. She has said that she does not want a mule bought with that money. ' +
    'The road up the hill goes past the pit door. {cast:bellard} sits outside it most afternoons. So does everyone who ever put a coin on the champion. ' +
    'She is holding out the second trace.',
  won: '{name} put the trace over his shoulder and leaned. They took the first load past the pit at noon. Somebody laughed. He kept his eyes on the hill and found that his legs were good for this.',
  lost: '{name} said his ribs would not stand it, and sent a purse round to her lodging that evening. {cast:maren} sent it back in the morning, unopened, with the boy who sweeps her yard.',
  dealTags: ['presence', 'labor'],
  cards: [
    {
      id: 'champion.the_weight_of_a_dray',
      name: 'The Weight Of A Dray',
      sphere: 'matter',
      cost: 1,
      picture: 'generic.matter',
      effect: 'Lay across his shoulders, for a breath, the weight of everything she has pulled by hand since that night.',
      won: 'He felt a year of her loads settle on his shoulders, and knew he could carry six weeks of it.',
      lost: 'He felt a year of her loads settle on his shoulders. His ribs spoke up at once.',
    },
    {
      id: 'champion.deaf_to_the_row',
      name: 'Deaf To The Rows',
      sphere: 'force',
      cost: 2,
      picture: 'generic.strength',
      effect: 'Stop his ears to the pit door for as long as it takes to pass it.',
      won: 'He went past the pit door in a great quiet, hearing only the axle. By the third load he did not need the quiet.',
      lost: 'He could not hear them. He could still see them, and that was enough.',
    },
  ],
  told: {
    initiation: 'The carter who lost her dray on {name} has asked him to haul quarry stone beside her, past the pit.',
    success: '{name} hauled forty loads of stone in harness beside the carter he once cost a dray.',
    failure: '{name} sent the carter a purse instead of his back, and she sent it home.',
  },
  onWon: [
    threadBond('maren', true),
    { kind: 'reputation_tally', key: 'iron.positive', delta: 1 },
    threadEvent('{name}, once champion of the pit, pulled a stone cart up the hill beside {cast:maren} for six weeks.'),
  ],
  onLost: [
    threadBond('maren', false),
    threadMark('debt', 'Offered the carter pit money in place of his own back'),
    threadEvent('{cast:maren} sent back a purse from {name} unopened, and hauled the granary stone alone.'),
  ],
  wonEnding: {
    overview:
      'Forty loads. By the tenth, the laughing at the pit door had stopped, since there is not much sport in a man who does not look round. By the thirtieth, a few of them nodded. ' +
      '{cast:maren} paid him a hauler\'s wage, counted out, and he took it. It is the first money in a year that he has not had to think about. ' +
      'She has put a deposit on a dray. She says a dray wants two, and that she is not asking, only saying.',
    changes: [
      personChange(
        'champion_harness_won_maren', 'maren', 'a dray wants two',
        '{cast:maren} says a dray wants two. She has not forgiven the fourth round. She has found a use for him.',
        'gain',
      ),
      hookChange(
        'champion_harness_won_wage', 'A Hauler\'s Wage', 'has not had to think about',
        'He earned a wage that he has not had to think about. The pit watched its champion pull a cart and ran out of things to say.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:maren} hauled thirty-one of the forty loads before her knee went. The contract passed to a man with a mule. ' +
      'She is mending nets by the river now, sitting down. She does not speak of him. ' +
      '{cast:bellard} heard about the purse and found it very funny. He said that the champion had finally met somebody who would not be paid to lie down.',
    changes: [
      personChange(
        'champion_harness_lost_maren', 'maren', 'before her knee went',
        '{cast:maren} hauled thirty-one loads alone before her knee went. She would not take his money, and he would not give anything else.',
        'loss',
      ),
      hookChange(
        'champion_harness_lost_purse', 'A Purse Sent Back', 'would not be paid',
        'She would not be paid. What is left of the three purses is still in his chest, and there is nobody it can be given to.',
        'loss',
      ),
    ],
  },
});

export const FIRST_THREAD_CHAMPION: readonly UnifiedActionTemplate[] = [
  CHAMPION_THE_THIRD_ROW,
  CHAMPION_ONE_MORE_BOUT,
  CHAMPION_HIS_OWN_NAME,
  CHAMPION_THREE_PURSES,
  CHAMPION_THE_FOURTH_ROUND_AGAIN,
  CHAMPION_IN_HARNESS,
];
