/**
 * The Pit Fighter's own thread: whose stake he carries.
 *
 * The opening shows him (`vignette.iron.champion`) raising his fists on cracked ribs
 * for a woman in the third row "who put up everything she owned on him tonight". His
 * epithet is "always carrying another's stake". These scenes ask what that costs her:
 *
 * - `first.champion.the_third_row`: the woman, Maud Tarrow, won that night. The pit's
 *   owner, Osk Bellard, wants it back and calls the fight fixed. She needs him to
 *   swear it was straight, and Bellard needs him to lose his temper.
 * - `first.champion.how_to_stop`, the **sworn** branch: Bellard's new fighter, Tobin
 *   Reed, has walked out of the pit to ask how he stopped.
 * - `first.champion.one_more_bout`, the **goaded** branch: the bout, against Tobin,
 *   with Maud's dray on it again.
 * - `first.champion.his_own_name`, the close on either branch: Maud asks him to put
 *   his own name on a bid beside hers, and not his fists.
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

export const CHAMPION_THE_THIRD_ROW_ID = 'first.champion.the_third_row';
export const CHAMPION_HOW_TO_STOP_ID = 'first.champion.how_to_stop';
export const CHAMPION_ONE_MORE_BOUT_ID = 'first.champion.one_more_bout';
export const CHAMPION_HIS_OWN_NAME_ID = 'first.champion.his_own_name';

/** Keeping his hands open on a table while a man who knows him works on his temper. */
const THIRD_ROW_DIFFICULTY = 0.5;
/** Telling a younger fighter the truth instead of a trick. */
const HOW_TO_STOP_DIFFICULTY = 0.45;
/** A bout on ribs that never set right, against a man ten years younger. */
const ONE_MORE_BOUT_DIFFICULTY = 0.6;
/** Risking the one thing that is his. */
const HIS_OWN_NAME_DIFFICULTY = 0.45;

const maud = threadPerson('maud', 'Maud Tarrow', 'merchant');
const bellard = threadPerson('bellard', 'Osk Bellard', 'broker');
const tobin = threadPerson('tobin', 'Tobin Reed', 'mercenary');

const SEED_HIS_OWN_NAME = (seedLabel: string) =>
  threadSeed(CHAMPION_HIS_OWN_NAME_ID, THREAD_CLOSE_DELAY_TICKS, seedLabel);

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
  description: 'The woman who put up everything she owned on {name} has found him. The pit wants her winnings back.',
  purposeLine: 'Keep his fists down',
  cast: [maud, bellard],
  scene:
    '{cast:maud} sat in the third row the night {name} fought on cracked ribs. She had put up her dead husband\'s dray and team, and she won. ' +
    'She bought a second team with it. Now {cast:bellard}, who owns the pit, says the fight was fixed in her favour and wants all of it back. ' +
    'Both of them have come: she with the pit\'s two stewards to hear {name} swear it was straight, he to hear it too, from close by. ' +
    '{cast:maud} says three sentences will do. {cast:bellard} leans on the table and asks, kindly, how the ribs are. ' +
    'He says a man who was not paid to win would be glad to prove it, in the pit, any night this month.',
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
    initiation: 'The woman who bet everything on {name} has found him. The pit says the fight was fixed and wants her winnings.',
    success: '{name} swore the fight was straight and kept his fists down, and the woman in the third row kept her winnings.',
    failure: '{name} let the pit\'s owner goad him into one more bout, with the woman\'s dray staked on it.',
  },
  onWon: [
    threadBond('maud', true),
    threadBond('bellard', false),
    threadSeed(
      CHAMPION_HOW_TO_STOP_ID,
      THREAD_ANSWER_DELAY_TICKS,
      'The pit fighter kept his fists down in front of the pit\'s owner. Somebody in the pit heard about it.',
    ),
    threadEvent('{name} swore before the pit\'s stewards that his last fight was straight, and {cast:maud} kept what she won on it.'),
  ],
  onLost: [
    threadBond('maud', false),
    {
      kind: 'hidden_mark',
      category: 'debt',
      severity: THREAD_LOSS_MARK_SEVERITY,
      label: 'Put Maud Tarrow\'s dray on a fight she did not ask for',
      revealFamilies: ['investigation'],
    },
    threadSeed(
      CHAMPION_ONE_MORE_BOUT_ID,
      THREAD_ANSWER_DELAY_TICKS,
      'The pit fighter owes the pit one more bout, and a widow\'s dray is staked on it.',
    ),
    threadEvent('{cast:bellard} has a bout to sell: {name}, on bad ribs, with a carter\'s dray staked on him.'),
  ],
  wonEnding: {
    overview:
      'The stewards found for {cast:maud}. {cast:bellard} took it well, as a man does who has other ways to make money. ' +
      'Outside, {cast:maud} said she had not put the dray up because she believed in him. She had put it up because she had nothing else and the odds were long. ' +
      'She said she was glad he won, and gladder that he sat still.',
    changes: [
      personChange(
        'champion_row_won_maud', 'maud', 'kept what she won',
        '{cast:maud} kept what she won. She has two teams now, and no wish to see another fight.',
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
      '{cast:maud} did not offer the dray. {cast:bellard} named it, and {name} had already said yes to the bout, and the stewards wrote both down together. ' +
      'She said nothing until they were outside. Then she said that the first time she had chosen to put it on him. ' +
      'She asked whether he had noticed the difference.',
    changes: [
      personChange(
        'champion_row_lost_maud', 'maud', 'did not offer the dray',
        '{cast:maud} did not offer the dray. It is staked on him all the same.',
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

export const CHAMPION_HOW_TO_STOP: UnifiedActionTemplate = threadScene({
  id: CHAMPION_HOW_TO_STOP_ID,
  name: 'How To Stop',
  reach: 'heart',
  difficulty: HOW_TO_STOP_DIFFICULTY,
  stakes: {
    goal: 'tell the pit\'s new fighter how he stopped',
    risk: 'teach the boy to guard his ribs and send him back',
    won: 'told the pit\'s new fighter how he stopped',
    lost: 'taught the boy to guard his ribs and sent him back',
  },
  description: 'The pit\'s new fighter has walked out to find {name}. He wants to know how to stop.',
  purposeLine: 'Tell him the truth',
  cast: [tobin, maud],
  scene:
    '{cast:tobin} is nineteen and fights for the pit {name} left. He has cracked ribs of his own. ' +
    'Every night there is somebody in the third row with their rent on him, and he says he can pick them out by now. ' +
    'He heard that {name} sat in front of the pit\'s owner with his hands flat on the table. He has walked two days to ask how it is done. ' +
    'He does not want to hear that it is simple. He would like a trick: a way of standing, something to do with the breath.',
  won: '{name} told him there was no trick. Somebody asked him to talk and not fight, once, and he did it badly, and it held. {cast:tobin} was quiet, and then asked who asks.',
  lost: '{name} showed him how to turn so the ribs take less. {cast:tobin} tried it twice, thanked him, and said that would get him through the month.',
  dealTags: ['presence', 'insight'],
  cards: [
    {
      id: 'champion.the_plain_answer',
      name: 'Hold Back The Trick',
      sphere: 'mind',
      cost: 1,
      picture: 'generic.focus',
      effect: 'Stop his body answering first. He knows forty ways to stand, and none of them is what the boy asked.',
      won: 'His feet did not move, and so he had to use words.',
      lost: 'His feet were already showing the boy how to turn.',
    },
    {
      id: 'champion.the_boys_third_row',
      name: 'Show Him The Boy\'s Third Row',
      sphere: 'spirit',
      cost: 2,
      picture: 'generic.crowd',
      effect: 'Let him see the faces the boy sees from the pit each night, each one with a month\'s rent in its eyes.',
      won: 'He saw the boy\'s third row, and knew every face in it.',
      lost: 'He saw the boy\'s third row, and thought that someone had to fight for them.',
    },
  ],
  told: {
    initiation: 'The pit\'s new fighter has walked two days to ask {name} how he stopped.',
    success: '{name} told the pit\'s young fighter the truth about stopping, and the boy did not go back.',
    failure: '{name} taught the pit\'s young fighter to guard his ribs, and the boy went back to the pit.',
  },
  onWon: [
    threadBond('tobin', true),
    { kind: 'reputation_tally', key: 'heart.positive', delta: 1 },
    SEED_HIS_OWN_NAME('The carter in the third row has a second driver now, and a plan that needs a name the road knows.'),
    threadEvent('{cast:tobin}, the pit\'s new fighter, did not go back to the pit. {cast:maud} needed a driver for her second team.'),
  ],
  onLost: [
    {
      kind: 'hidden_mark',
      category: 'debt',
      severity: THREAD_LOSS_MARK_SEVERITY,
      label: 'Sent a boy back to the pit better at being hit',
      revealFamilies: ['investigation'],
    },
    SEED_HIS_OWN_NAME('The carter in the third row has a plan that needs a name the road knows.'),
    threadEvent('{cast:tobin} went back to the pit with a new way of standing. He is expected to last the season.'),
  ],
  wonEnding: {
    overview:
      '{name} said {cast:maud} asked. So they went to ask her, and she looked {cast:tobin} over the way she would a horse and said she had a second team and nobody to drive it. ' +
      'The pay was poor. Nobody would bet on him. He took it before she finished the sentence.',
    changes: [
      personChange(
        'champion_stop_won_tobin', 'tobin', 'drives her second team',
        '{cast:tobin} drives her second team now. The pit is short a fighter, and knows who to thank.',
        'gain',
      ),
      personChange(
        'champion_stop_won_maud', 'maud', 'a second driver',
        '{cast:maud} has a second driver. She says that is two men she has got out of that pit, and she only paid for one.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'It is a good way of standing. {name} worked it out himself, over years, and it does spare the ribs. ' +
      '{cast:tobin} will fight another season on it, and maybe two. ' +
      '{cast:maud} heard of it, and said only that she had hoped the boy would ask a different question, or get a different answer.',
    changes: [
      personChange(
        'champion_stop_lost_tobin', 'tobin', 'another season',
        '{cast:tobin} is back in the pit, standing the way {name} taught him. It will get him another season.',
        'loss',
      ),
      hookChange(
        'champion_stop_lost_row', 'Somebody Else\'s Third Row', 'their rent on him',
        'Every night someone in the third row has their rent on him. {name} sent him back to them.',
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
  description: 'The bout {name} was goaded into has come due. Maud Tarrow\'s dray is staked on it.',
  purposeLine: 'Win it',
  cast: [tobin, maud, bellard],
  scene:
    'The pit is full. {cast:bellard} has sold the bout as a grudge, and put up his new man: {cast:tobin}, nineteen, quick, with someone\'s rent riding on him too. ' +
    '{name}\'s ribs never set right, and {cast:tobin} has been told which side. ' +
    '{cast:maud} is in the third row. She did not want to come. She said that if her dray was going to be lost, she would watch it go. ' +
    'The crowd is shouting his name, and this time he can hear it.',
  won: '{name} took the bad side for four rounds to make the boy careless, and put him down in the fifth. He looked at the third row. {cast:maud} was already leaving.',
  lost: '{cast:tobin} found the ribs in the second round and kept finding them. {name} got up three times. The fourth time {cast:maud} stood in the third row and shook her head.',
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
    SEED_HIS_OWN_NAME('The carter in the third row kept her dray. She has a plan, and has not decided whether he is in it.'),
    threadEvent('{name} won a grudge bout on bad ribs. {cast:maud}, whose dray was staked on it, left before the count.'),
  ],
  onLost: [
    threadBond('maud', false),
    {
      kind: 'hidden_mark',
      category: 'debt',
      severity: THREAD_LOSS_MARK_SEVERITY,
      label: 'Lost Maud Tarrow\'s dray and team on a bout she never asked for',
      revealFamilies: ['investigation'],
    },
    SEED_HIS_OWN_NAME('The carter in the third row lost her dray. She hauls by handcart now, and she has a plan.'),
    threadEvent('{name} lost a grudge bout to {cast:tobin}. {cast:maud}\'s dray and team went to the pit.'),
  ],
  wonEnding: {
    overview:
      '{cast:maud} kept the dray. She came to the back afterwards, where he was being strapped up, and said so, and said thank you, because she is fair. ' +
      'Then she said she would never watch him again. A win did not make it his to stake. ' +
      '{cast:tobin} was carried out past them. Someone in the crowd had lost their rent on him.',
    changes: [
      personChange(
        'champion_bout_won_maud', 'maud', 'will not watch him again',
        '{cast:maud} kept her dray and will not watch him again.',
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
      '{cast:bellard}\'s men took the dray and both teams the same night. {cast:maud} watched them harness up. ' +
      'She told {name} she was not angry about the dray. She had lost it once already, the night she put it on him, and got it back by luck. ' +
      'What she minded was that this time nobody had asked her. She has a handcart. She says the road is the same road.',
    changes: [
      personChange(
        'champion_bout_lost_maud', 'maud', 'hauls by handcart',
        '{cast:maud} hauls by handcart now. She says nobody asked her, and she is right.',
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
  description: 'Maud Tarrow is bidding for a carting contract. She wants {name}\'s name on it beside hers, and nothing staked on his fists.',
  purposeLine: 'Stake something of his own',
  cast: [maud],
  scene:
    '{cast:maud} hauls freight, and she has come on her own business, by road. ' +
    'The quarry is letting its carting for three years to whoever the quarrymen will trust with a loaded wagon on a hill. She means to bid. ' +
    'The quarrymen do not know her. They know {name}: half of them have shouted his name. ' +
    'She wants that name written on the bid beside hers, as a partner, answerable with her if a load goes over the edge. ' +
    'She says he has spent his life carrying other people\'s stakes, and asks whether he has ever put up anything of his own.',
  won: '{name} made his mark beside hers. His hand shook more than it ever had in the pit. {cast:maud} blotted it and said that was the first thing she had seen him risk.',
  lost: '{name} said he could raise the bond faster in a ring, in one night. {cast:maud} folded the bid and said that was the one thing she had not asked him for.',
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
    threadBond('maud', true),
    { kind: 'reputation_tally', key: 'gold.positive', delta: 1 },
    threadEvent('{name} is named as partner on {cast:maud}\'s bid for the quarry\'s carting. It is the first paper he has put his mark on.'),
  ],
  onLost: [
    threadBond('maud', false),
    {
      kind: 'hidden_mark',
      category: 'reputation_note',
      severity: THREAD_LOSS_MARK_SEVERITY,
      label: 'Offered his fists when he was asked for his name',
      revealFamilies: ['investigation'],
    },
    threadEvent('{cast:maud} bid for the quarry\'s carting alone. {name} had offered to fight for the bond.'),
  ],
  wonEnding: {
    overview:
      'The quarrymen gave them the carting. One of them said he had lost a week\'s wage on {name} once and would like to see him work it off. ' +
      '{cast:maud} runs the wagons. {name} is answerable for them, which so far has meant walking the hill road in the rain to look at a wheel. ' +
      'Nobody shouted his name. He found he could hear the wheel better.',
    changes: [
      personChange(
        'champion_name_won_maud', 'maud', 'partner',
        '{cast:maud} has a partner on the quarry road. She says he is slow with a tally and good on a hill.',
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
      '{cast:maud} bid alone. The quarrymen did not know her, and gave the carting to a man from the valley with worse wagons. ' +
      'She was not surprised, and she did not say it was his doing. ' +
      'She said that he would fight for anyone and stand beside no one, and that she had needed to find out which she was to him.',
    changes: [
      personChange(
        'champion_name_lost_maud', 'maud', 'bid alone',
        '{cast:maud} bid alone and lost. She knows now what he will do for her and what he will not.',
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

export const FIRST_THREAD_CHAMPION: readonly UnifiedActionTemplate[] = [
  CHAMPION_THE_THIRD_ROW,
  CHAMPION_HOW_TO_STOP,
  CHAMPION_ONE_MORE_BOUT,
  CHAMPION_HIS_OWN_NAME,
];
