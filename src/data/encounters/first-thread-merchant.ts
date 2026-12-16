/**
 * The Merchant's own thread: what her count is worth.
 *
 * Her opening scene (`CO-MERCHANT`) has old Corwen, who shorted her all year, add the
 * count wrong in her favour. She shows him his mistake before the seal (pole a), or she
 * lets the seal come down and locks the crowns in her case (pole b).
 *
 * - Pointed it out: `her_name_on_it` (Corwen wants her honest name on a count of his
 *   that is not honest), then `the_clerks_column` (the youngest clerk, Nell Garrow, has
 *   found the guild's own books wrong and comes to the one who corrected Corwen).
 * - Kept it: `what_was_left_in_it` (Corwen has gone over the old count alone), then
 *   `the_same_mistake` (the youngest clerk adds a count wrong against herself).
 *
 * The half-measure (a recount that fixed half) goes the second way, so those scenes
 * never name the sum. Shape: `first-thread-shared.ts`.
 *
 * A season after either close: `the_dyers_weigher` (pointed it out: the dyers want a
 * weigher of their own at the guild's scale, and their spokeswoman, Hester Pryce, asks her
 * to put it to the table) and `the_seal` (kept it: Corwen is giving up the seal and offers
 * it to her, with the custom that a new holder opens her own books first).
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

export const MERCHANT_HER_NAME_ON_IT_ID = 'first.merchant.her_name_on_it';
export const MERCHANT_THE_CLERKS_COLUMN_ID = 'first.merchant.the_clerks_column';
export const MERCHANT_WHAT_WAS_LEFT_IN_IT_ID = 'first.merchant.what_was_left_in_it';
export const MERCHANT_THE_SAME_MISTAKE_ID = 'first.merchant.the_same_mistake';
export const MERCHANT_THE_DYERS_WEIGHER_ID = 'first.merchant.the_dyers_weigher';
export const MERCHANT_THE_SEAL_ID = 'first.merchant.the_seal';

/** Refusing the first man at the table to treat her as an equal. */
const HER_NAME_ON_IT_DIFFICULTY = 0.5;
/** Standing against the whole table for a clerk. */
const THE_CLERKS_COLUMN_DIFFICULTY = 0.6;
/** Handing back money nobody has asked for. */
const WHAT_WAS_LEFT_IN_IT_DIFFICULTY = 0.5;
/** Doing the hard thing the second time, with nobody to blame. */
const THE_SAME_MISTAKE_DIFFICULTY = 0.55;
/** Putting her name to something the whole table will vote against. */
const DYERS_WEIGHER_DIFFICULTY = 0.5;
/** Opening a locked case in front of people who have always believed her count. */
const THE_SEAL_DIFFICULTY = 0.55;

const corwen = threadPerson('corwen', 'Corwen Vash', 'merchant', 'eldest_trader_at_the_table');
const nell = threadPerson('nell', 'Nell Garrow', 'clerk', 'youngest_clerk_at_the_table');
const hester = threadPerson('hester', 'Hester Pryce', 'laborer', 'spokeswoman_of_the_dyers');

export const MERCHANT_HER_NAME_ON_IT: UnifiedActionTemplate = threadScene({
  id: MERCHANT_HER_NAME_ON_IT_ID,
  name: 'Her Name On It',
  reach: 'gold',
  difficulty: HER_NAME_ON_IT_DIFFICULTY,
  stakes: {
    goal: 'keep her name off a count that is wrong',
    risk: 'sign it, for a place beside him',
    won: 'kept her name off a count that was wrong',
    lost: 'signed it, for a place beside him',
  },
  description: 'Old Corwen, whose mistake {name} corrected, wants her name on a count of his. The table believes her counts now.',
  purposeLine: 'Keep her name off it',
  cast: [corwen],
  scene:
    '{cast:corwen} sent wine after {name} showed him his own mistake, and a note that said: once. Now he has come himself, with a count under his arm. ' +
    'It is for the upriver wool, and it is long by a little in every column, the way his counts have always been. ' +
    'He says the upriver people will not take his seal alone any more. They will take hers. The whole table watched her give back two hundred crowns. ' +
    'He offers her a third of the wool, and the chair beside his. He has never offered anyone the chair.',
  won: '{name} read the count to the bottom and pushed it back across the table. She said she would sign it when it was right, and not before. {cast:corwen} looked at her for a while and rolled it up.',
  lost: '{name} read the count to the bottom, saw every place it was long, and signed. {cast:corwen} blotted her name with great care, as if it were worth something.',
  dealTags: ['insight', 'social'],
  cards: [
    {
      id: 'merchant.every_column',
      name: 'Every Column',
      sphere: 'mind',
      cost: 1,
      picture: 'generic.focus',
      effect: 'Sharpen the figures on the page until each long column stands out like a bent nail.',
      won: 'She saw each place it was long, and could not pretend that she had not.',
      lost: 'She saw each place it was long, and thought how little each one was.',
    },
    {
      id: 'merchant.the_quiet_table',
      name: 'The Quiet Table',
      sphere: 'time',
      cost: 2,
      picture: 'generic.memory',
      effect: 'Bring back the quiet at the table on the day she put her finger on his column.',
      won: 'She remembered the quiet, and what it had cost, and would not sell it for a third of the wool.',
      lost: 'She remembered the quiet, and thought it had been very lonely.',
    },
  ],
  told: {
    initiation: 'Old Corwen wants {name}\'s name on a count of his, since the table trusts her counts now.',
    success: '{name} would not sign Corwen\'s count until it was right.',
    failure: '{name} put her name on a count of Corwen\'s that she knew was long.',
  },
  onWon: [
    threadBond('corwen', true),
    { kind: 'reputation_tally', key: 'gold.positive', delta: 1 },
    threadSeed(MERCHANT_THE_CLERKS_COLUMN_ID, THREAD_CLOSE_DELAY_TICKS, 'The table knows that her name cannot be bought for a count. The youngest clerk has been watching.'),
    threadEvent('{cast:corwen} brought {name} a long count to sign, and took it away unsigned.'),
  ],
  onLost: [
    threadBond('corwen', false),
    threadMark('concealed_action', 'Signed a count of Corwen\'s that she knew was long'),
    threadSeed(MERCHANT_THE_CLERKS_COLUMN_ID, THREAD_CLOSE_DELAY_TICKS, 'Her name is on a long count beside Corwen\'s. The youngest clerk has been watching.'),
    threadEvent('The upriver wool was sold on a count with two names on it: {cast:corwen}\'s, and {name}\'s.'),
  ],
  wonEnding: {
    overview:
      '{cast:corwen} came back four days later with the count done again. It was right in every column. He said it was the first honest count he had drawn in thirty years and that it had made him feel ill. ' +
      'She signed it. The upriver people took it without opening it. ' +
      'He has not offered the chair again. He has started sending his counts to her before the table sees them.',
    changes: [
      personChange(
        'merchant_name_won_corwen', 'corwen', 'sending his counts to her',
        '{cast:corwen} has started sending his counts to her before the table sees them. He does not call it checking.',
        'gain',
      ),
      hookChange(
        'merchant_name_won_seal', 'Taken Without Opening', 'without opening it',
        'The upriver people took her count without opening it. Her name is worth more than a third of the wool.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The upriver people took the count because her name was on it. They found the long columns in the spring, as people do. ' +
      'They did not blame {cast:corwen}. They had never expected better of him. ' +
      'She has the chair beside his. He is pleasant to her now, in the way he is pleasant to anyone he has the measure of.',
    changes: [
      personChange(
        'merchant_name_lost_corwen', 'corwen', 'has the measure of',
        '{cast:corwen} is pleasant to her, as he is to anyone he has the measure of. He knows what her name costs.',
        'loss',
      ),
      hookChange(
        'merchant_name_lost_upriver', 'What The Upriver People Found', 'found the long columns',
        'The upriver people found the long columns under her name. The two hundred crowns she gave back bought her one season of trust.',
        'loss',
      ),
    ],
  },
});

export const MERCHANT_THE_CLERKS_COLUMN: UnifiedActionTemplate = threadScene({
  id: MERCHANT_THE_CLERKS_COLUMN_ID,
  name: 'The Clerk\'s Column',
  reach: 'gold',
  difficulty: THE_CLERKS_COLUMN_DIFFICULTY,
  stakes: {
    goal: 'put the clerk\'s finding in front of the table',
    risk: 'tell the clerk to leave it alone',
    won: 'put the clerk\'s finding in front of the table',
    lost: 'told the clerk to leave it alone',
  },
  description: 'The youngest clerk has found the guild\'s own books wrong, in the guild\'s favour. She has brought it to {name} and nobody else.',
  purposeLine: 'Stand up with her',
  cast: [nell, corwen],
  scene:
    '{cast:nell} is the youngest clerk at the table, the one who reads the totals aloud. She has come after hours with a ledger held against her chest. ' +
    'The guild has been weighing the dyers\' cloth on a short weight for six years. It is in the guild\'s own books, in a column nobody adds. Every trader at the table has had a share of it, {name} included. ' +
    'She says she brought it here because of the day with {cast:corwen}\'s count. She says she thought there was one person who would know what to do. ' +
    'A clerk who says this to the table alone will be let go by the end of the week.',
  won: '{name} carried the ledger into the next count herself and read the column aloud, with {cast:nell} standing beside her. She put her own share of six years on the table first, in coin.',
  lost: '{name} told her that some columns are left alone because everybody sits on them. {cast:nell} said she understood. She did not look as if she had expected to.',
  dealTags: ['presence', 'social'],
  cards: [
    {
      id: 'merchant.weight_of_the_ledger',
      name: 'Weight Of The Ledger',
      sphere: 'matter',
      cost: 1,
      picture: 'generic.matter',
      effect: 'Make the ledger heavy in the girl\'s arms, so that {name} must take it from her or watch her drop it.',
      won: 'She took the ledger out of the girl\'s arms, and after that it was hers to carry.',
      lost: 'She took the ledger out of the girl\'s arms, and set it down on a shelf.',
    },
    {
      id: 'merchant.her_own_share',
      name: 'Her Own Share',
      sphere: 'entropy',
      cost: 2,
      picture: 'generic.decay',
      effect: 'Turn the taste of six years of short weight sour in her mouth, all at once.',
      won: 'Her own share sickened her, and she wanted it out of her case more than she wanted the table\'s good opinion.',
      lost: 'Her own share sickened her, and she thought of how many others it would sicken to be told.',
    },
  ],
  told: {
    initiation: 'The youngest clerk has shown {name} that the guild has weighed the dyers short for six years.',
    success: '{name} read the guild\'s short weight aloud to the table and paid her own share back first.',
    failure: '{name} told the youngest clerk to leave the guild\'s short weight alone.',
  },
  onWon: [
    threadSeed(MERCHANT_THE_DYERS_WEIGHER_ID, THREAD_AFTER_DELAY_TICKS, 'The dyers have been paid for six years of short weight. They do not mean to be weighed by the buyers again.'),
    threadBond('nell', true),
    { kind: 'reputation_tally', key: 'gold.positive', delta: 1 },
    threadEvent('{name} read six years of short weight to the guild table, with {cast:nell} beside her, and paid back her own share in coin.'),
  ],
  onLost: [
    threadSeed(MERCHANT_THE_DYERS_WEIGHER_ID, THREAD_AFTER_DELAY_TICKS, "The dyers have suspected the guild's scale for years. They have decided to stop suspecting and ask."),
    threadBond('nell', false),
    threadMark('secret_knowledge', 'Knows the guild weighs the dyers short and chose to leave it'),
    threadEvent('{cast:nell} took a ledger to {name} after hours and carried it away again.'),
  ],
  wonEnding: {
    overview:
      'The table shouted for an hour. {cast:corwen} did not shout. When it was quiet he said that he had been waiting six years for somebody to add that column, and he paid his share second. ' +
      'After that the rest could not very well refuse. The dyers have been paid, and the weight has been filed true. ' +
      'Half the table will not sit near {name} now. {cast:nell} keeps her books.',
    changes: [
      personChange(
        'merchant_column_won_nell', 'nell', 'keeps her books',
        '{cast:nell} keeps her books now, and brings her anything that does not add.',
        'gain',
      ),
      personChange(
        'merchant_column_won_corwen', 'corwen', 'paid his share second',
        '{cast:corwen} paid his share second. He says she has cost him more in one year than every thief he ever met.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:nell} read the total aloud at the next count, in the same clear voice as always. She has not spoken to {name} since, outside the reading of totals. ' +
      'The dyers are still weighed short. ' +
      'The wine {cast:corwen} sent is still in the jar. {name} has found she does not want to open it.',
    changes: [
      personChange(
        'merchant_column_lost_nell', 'nell', 'has not spoken to',
        '{cast:nell} has not spoken to her since. She thought there was one person at the table who would know what to do.',
        'loss',
      ),
      hookChange(
        'merchant_column_lost_weight', 'The Short Weight', 'still weighed short',
        'The dyers are still weighed short, and now she knows it. One clerk knows that she knows.',
        'loss',
      ),
    ],
  },
});

export const MERCHANT_WHAT_WAS_LEFT_IN_IT: UnifiedActionTemplate = threadScene({
  id: MERCHANT_WHAT_WAS_LEFT_IN_IT_ID,
  name: 'What Was Left In It',
  reach: 'gold',
  difficulty: WHAT_WAS_LEFT_IN_IT_DIFFICULTY,
  stakes: {
    goal: 'put his crowns on the table before he asks',
    risk: 'wait to hear what he wants for them',
    won: 'put his crowns on the table before he asked',
    lost: 'waited to hear what he wanted for them',
  },
  description: 'Old Corwen has gone over the old count alone and found what was left in it. He has come to see {name} and has not yet said why.',
  purposeLine: 'Give it back unasked',
  cast: [corwen],
  scene:
    '{cast:corwen} has gone over the old count again, alone, as old men do, and found what was left in it. He knows who saw it first. ' +
    'He has come to {name}\'s counting room and sat down without being asked. He has not mentioned the count. He is talking about the weather upriver. ' +
    'The crowns are in the locked case behind her, where she checks them. ' +
    'He cheated her every quarter of the year. He is waiting, quite comfortably, to see what sort of person he has been dealing with.',
  won: '{name} got up while he was still talking, unlocked the case, and counted his crowns onto the table in front of him. She said the count had been long and she had known it. {cast:corwen} stopped talking about the weather.',
  lost: '{name} talked about the weather upriver. After a while {cast:corwen} smiled and said that he thought they understood one another, and named what he would like.',
  dealTags: ['presence', 'insight'],
  cards: [
    {
      id: 'merchant.the_key_in_her_pocket',
      name: 'The Key In Her Pocket',
      sphere: 'matter',
      cost: 1,
      picture: 'generic.matter',
      effect: 'Warm the key to the case in her pocket until she cannot forget it is there.',
      won: 'The key was warm against her, and it was a relief to take it out.',
      lost: 'The key was warm against her, and she kept her hand closed over it.',
    },
    {
      id: 'merchant.three_checks_a_night',
      name: 'Three Checks A Night',
      sphere: 'spirit',
      cost: 2,
      picture: 'generic.blessing',
      effect: 'Lay every night she has got up to check the case on her at once, as tiredness.',
      won: 'She was very tired of the case, and saw that she could be rid of it.',
      lost: 'She was very tired of the case, and too tired to do anything new.',
    },
  ],
  told: {
    initiation: 'Old Corwen has found the error in the old count and has come to sit in {name}\'s counting room.',
    success: '{name} gave Corwen back his crowns before he asked for them.',
    failure: '{name} let Corwen name a price for his silence about the old count.',
  },
  onWon: [
    threadBond('corwen', true),
    { kind: 'reputation_tally', key: 'gold.positive', delta: 1 },
    threadSeed(MERCHANT_THE_SAME_MISTAKE_ID, THREAD_CLOSE_DELAY_TICKS, 'Corwen has his crowns back and has told nobody. The youngest clerk has bought her first stake at the table.'),
    threadEvent('{name} counted {cast:corwen}\'s crowns back onto her own table. He had not asked for them.'),
  ],
  onLost: [
    threadBond('corwen', false),
    threadMark('debt', 'Owes old Corwen her vote, for his silence about a long count'),
    threadSeed(MERCHANT_THE_SAME_MISTAKE_ID, THREAD_CLOSE_DELAY_TICKS, 'Corwen holds the old count over her. The youngest clerk has bought her first stake at the table.'),
    threadEvent('{cast:corwen} left {name}\'s counting room with a promise of her vote, and left his crowns where they were.'),
  ],
  wonEnding: {
    overview:
      '{cast:corwen} counted the crowns himself, twice, and put them away. He said he had come to see whether she would squirm, and that he was a little sorry she had not. ' +
      'He said he would not have given them back himself. ' +
      'He has stopped shorting her. He told her so plainly, as one tells a rival that a siege is lifted. She sleeps past the second check now.',
    changes: [
      personChange(
        'merchant_left_won_corwen', 'corwen', 'stopped shorting her',
        '{cast:corwen} has stopped shorting her. He says it is not worth the trouble with somebody who gives money back.',
        'gain',
      ),
      hookChange(
        'merchant_left_won_case', 'An Empty Case', 'past the second check',
        'She sleeps past the second check now. There is less in the case, and nothing in it that is not hers.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'What {cast:corwen} wanted was her vote, at the spring count, on a matter he did not describe. He was very civil about it. ' +
      'He never mentioned the crowns at all, and that was the worst of it. They are still in the case. ' +
      'She checks it four times a night now. He greets her at the table as a partner.',
    changes: [
      personChange(
        'merchant_left_lost_corwen', 'corwen', 'as a partner',
        '{cast:corwen} greets her as a partner. He holds the old count, and her vote with it.',
        'loss',
      ),
      hookChange(
        'merchant_left_lost_vote', 'A Vote In The Spring', 'her vote, at the spring count',
        'He wants her vote, at the spring count, on a matter he has not described. She has already agreed to it.',
        'loss',
      ),
    ],
  },
});

export const MERCHANT_THE_SAME_MISTAKE: UnifiedActionTemplate = threadScene({
  id: MERCHANT_THE_SAME_MISTAKE_ID,
  name: 'The Same Mistake',
  reach: 'gold',
  difficulty: THE_SAME_MISTAKE_DIFFICULTY,
  stakes: {
    goal: 'show the clerk her error before the seal',
    risk: 'let the seal come down again',
    won: 'showed the clerk her error before the seal',
    lost: 'let the seal come down again',
  },
  description: 'The youngest clerk has put her savings into her first stake and added the count wrong, in {name}\'s favour. Nobody else has seen it.',
  purposeLine: 'A finger on the column',
  cast: [nell, corwen],
  scene:
    '{cast:nell} has read other people\'s totals aloud for three years. Today she has a stake of her own at the table, bought with everything she has saved. ' +
    'She has added it wrong. The mistake is in {name}\'s favour, it is most of the girl\'s stake, and nobody else has seen it. ' +
    '{cast:nell} has never shorted anyone. She is reaching for the seal with a hand that is not quite steady, because it is her first. ' +
    '{cast:corwen} is at the head of the table. He is not looking at the count. He is looking at {name}.',
  won: '{name} put a finger on the column before the seal came down. {cast:nell} went white, then red, and added it again with her lips moving. It came out right.',
  lost: '{name} watched the seal come down. It was easier than the first time. {cast:corwen} looked away, as a man does who has seen what he came for.',
  dealTags: ['insight', 'presence'],
  cards: [
    {
      id: 'merchant.her_unsteady_hand',
      name: 'Her Unsteady Hand',
      sphere: 'life',
      cost: 1,
      picture: 'generic.mercy',
      effect: 'Slow the girl\'s hand on its way to the seal, and let {name} see it shake.',
      won: 'The hand shook, and she could not watch it reach the wax.',
      lost: 'The hand shook, and she thought that everybody\'s does, the first time.',
    },
    {
      id: 'merchant.no_year_of_tricks',
      name: 'No Year Of Tricks',
      sphere: 'mind',
      cost: 2,
      picture: 'generic.light',
      effect: 'Take away the reason she had the last time, and leave her looking for another.',
      won: 'She looked for the reason she had with the old man, and there was none, and so she spoke.',
      lost: 'She looked for a reason, and found that she no longer needed one.',
    },
  ],
  told: {
    initiation: 'The youngest clerk has added her first count wrong, in {name}\'s favour, and is reaching for the seal.',
    success: '{name} showed the youngest clerk her error before she sealed it.',
    failure: '{name} let the youngest clerk seal a count that cost the girl most of her stake.',
  },
  onWon: [
    threadSeed(MERCHANT_THE_SEAL_ID, THREAD_AFTER_DELAY_TICKS, "Corwen's eyes are going. He has been revising his sums about who should hold the seal after him."),
    threadBond('nell', true),
    { kind: 'reputation_tally', key: 'gold.positive', delta: 1 },
    threadEvent('{name} stopped {cast:nell}\'s seal over a count that was wrong in her own favour. The whole table saw it.'),
  ],
  onLost: [
    threadSeed(MERCHANT_THE_SEAL_ID, THREAD_AFTER_DELAY_TICKS, "Corwen's eyes are going. He has settled who at the table is most like him."),
    threadBond('nell', false),
    threadMark('concealed_action', 'Kept a clerk\'s first stake, by an error she saw and did not name'),
    threadEvent('{cast:nell} sealed her first count at the guild table. It was wrong, and {name} profited by it.'),
  ],
  wonEnding: {
    overview:
      '{cast:nell} thanked her in front of the whole table, which made it worse. She has no idea what else is in the locked case. ' +
      '{cast:corwen} said nothing at the table. At the door he said that he had been sure she would keep it, and that he was not often wrong. ' +
      'She is known for it now, as she might have been the first time. It does not go back and mend the first time.',
    changes: [
      personChange(
        'merchant_same_won_nell', 'nell', 'thanked her in front of the whole table',
        '{cast:nell} thanked her in front of the whole table. She would back her against anyone there.',
        'gain',
      ),
      personChange(
        'merchant_same_won_corwen', 'corwen', 'not often wrong',
        '{cast:corwen} was sure she would keep it, and he is not often wrong. He is revising a number of his sums.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:nell} found it within the week. She did not come to {name}. She went back to reading other people\'s totals, having nothing left to stake. ' +
      'She reads {name}\'s totals in exactly the same voice as everyone else\'s. ' +
      '{cast:corwen} sent a jar of wine that night, with a note. It said: twice.',
    changes: [
      personChange(
        'merchant_same_lost_nell', 'nell', 'nothing left to stake',
        '{cast:nell} has nothing left to stake. She knows who saw the error, and she reads that name aloud every quarter.',
        'loss',
      ),
      hookChange(
        'merchant_same_lost_twice', 'Twice', 'a note. It said: twice',
        'Corwen sent wine, with a note. It said: twice. She is the first thing he said she would be known for.',
        'loss',
      ),
    ],
  },
});

export const MERCHANT_THE_DYERS_WEIGHER: UnifiedActionTemplate = threadScene({
  id: MERCHANT_THE_DYERS_WEIGHER_ID,
  name: 'The Dyers\' Weigher',
  reach: 'gold',
  difficulty: DYERS_WEIGHER_DIFFICULTY,
  stakes: {
    goal: 'put the dyers\' weigher to the table in her own name',
    risk: 'tell the dyers the table would never have it',
    won: 'put the dyers\' weigher to the table in her own name',
    lost: 'told the dyers the table would never have it',
  },
  description: 'The dyers want one of their own standing at the guild\'s scale. They have asked {name} to propose it.',
  purposeLine: 'Propose it herself',
  cast: [hester, nell, corwen],
  scene:
    '{cast:hester} speaks for the dyers. Her arms are blue to the elbow and she has not sat down. ' +
    'The dyers have had enough of being weighed by the people who buy from them. Whether the old short weight was ever put right or not, they mean it to have been the last. ' +
    'They want a weigher of their own beside the guild\'s scale at every count, with the right to stop the seal. ' +
    'It has to be proposed by somebody with a seat. {cast:hester} says they asked which trader corrected {cast:corwen}\'s count against herself, and were given one name. ' +
    'The table will hate it. {cast:nell} will have to read the proposal aloud, with {name}\'s name at the bottom, and then read the votes.',
  won: '{name} wrote the proposal in her own hand and signed it large. {cast:nell} read it out without a tremor. It lost, eleven to three. The three were more than anyone had expected.',
  lost: '{name} told her the table would never pass it, which was true, and that there was no use in asking. {cast:hester} said that was what the dyers had been told for six years.',
  dealTags: ['presence', 'social'],
  cards: [
    {
      id: 'merchant.blue_to_the_elbow',
      name: 'Blue To The Elbow',
      sphere: 'matter',
      cost: 1,
      picture: 'generic.matter',
      effect: 'Leave a thumbprint of dye on the paper in front of her, where she will see it each time she looks down.',
      won: 'There was a blue thumbprint on the page. She signed beside it.',
      lost: 'There was a blue thumbprint on the page. She folded the page so that it did not show.',
    },
    {
      id: 'merchant.the_day_of_the_count',
      name: 'The Day Of The Count',
      sphere: 'time',
      cost: 2,
      picture: 'generic.memory',
      effect: 'Give her back the moment she put her finger on the old man\'s column, and how it felt afterwards.',
      won: 'She remembered how light she had felt walking home that day. She wanted it again, and it was for sale.',
      lost: 'She remembered that day, and also everything it had cost her since.',
    },
  ],
  told: {
    initiation: 'The dyers have asked {name} to propose that one of their own stand at the guild\'s scale.',
    success: '{name} proposed a dyers\' weigher to the table under her own name, and lost the vote eleven to three.',
    failure: '{name} told the dyers their weigher would never pass, and did not propose it.',
  },
  onWon: [
    threadBond('hester', true),
    threadBond('nell', true),
    { kind: 'reputation_tally', key: 'gold.positive', delta: 1 },
    threadEvent('{name} put her name to the dyers\' demand for a weigher at the guild\'s scale. Three traders voted with her.'),
  ],
  onLost: [
    threadBond('hester', false),
    threadMark('reputation_note', 'Told the dyers there was no use in asking for a fair weight'),
    threadEvent('{cast:hester} of the dyers asked {name} to speak for them at the table. She said there was no use.'),
  ],
  wonEnding: {
    overview:
      'A proposal that loses is still written in the guild book, and it can be brought again each quarter. {cast:hester} means to bring it until it passes. ' +
      'One of the three votes was {cast:corwen}\'s. He said he was too old to be on the wrong side of a thing twice. ' +
      'The dyers have started bringing {name} their best cloth first. It is not a favour. They say hers is the only count they do not weigh again at home.',
    changes: [
      personChange(
        'merchant_weigher_won_hester', 'hester', 'bring it until it passes',
        '{cast:hester} means to bring it until it passes. She has one name at the table to bring it under.',
        'gain',
      ),
      hookChange(
        'merchant_weigher_won_cloth', 'First Pick Of The Cloth', 'the only count they do not weigh again',
        'Hers is the only count they do not weigh again at home. The dyers bring her their best cloth first.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The dyers took it to the magistrate without the guild, which takes longer and makes enemies of everyone. ' +
      '{cast:hester} told them which trader she had asked, and what she was told. ' +
      '{name} was right that the table would not pass it. She had been right about the table for years. It was the only thing they ever asked her to do about it.',
    changes: [
      personChange(
        'merchant_weigher_lost_hester', 'hester', 'what she was told',
        '{cast:hester} has told the dyers what she was told. They had one name at the table, and they have crossed it out.',
        'loss',
      ),
      hookChange(
        'merchant_weigher_lost_magistrate', 'Before The Magistrate', 'to the magistrate',
        'The dyers have gone to the magistrate. Every trader with a seat will be asked what she knew about the weight, and when.',
        'loss',
      ),
    ],
  },
});

export const MERCHANT_THE_SEAL: UnifiedActionTemplate = threadScene({
  id: MERCHANT_THE_SEAL_ID,
  name: 'The Seal',
  reach: 'gold',
  difficulty: THE_SEAL_DIFFICULTY,
  stakes: {
    goal: 'open her own books to the table before the seal',
    risk: 'take the seal and keep her books shut',
    won: 'opened her own books to the table before the seal',
    lost: 'took the seal and kept her books shut',
  },
  description: 'Old Corwen is giving up the table\'s seal, and he has offered it to {name}.',
  purposeLine: 'Open her books first',
  cast: [corwen, nell],
  scene:
    '{cast:corwen} cannot read a column any more without holding it to the window. He is giving up the seal, and he has told the table that he wants {name} to have it. ' +
    'He says it to her privately first. He says a table needs a seal-holder who knows how a count goes wrong, from the inside, and that he has watched her know it. ' +
    'There is a custom. Whoever takes the seal opens her own books to the table first, every page, back to the day she was seated. Nobody has insisted on it in thirty years. {cast:corwen} did not do it himself, and he says he will see that nobody asks. ' +
    'Her books go back past the day his count ran long in her favour and she let the seal come down. ' +
    '{cast:nell} would be the one to read them out.',
  won: '{name} carried her books in herself and put them in front of {cast:nell}, open at that day. She said the table should hear the worst page first. {cast:nell} read it in her clear voice.',
  lost: '{name} thanked him and said the old custom could stay asleep. {cast:corwen} pressed the seal into her hand and closed her fingers on it, quite gently.',
  dealTags: ['presence', 'social'],
  cards: [
    {
      id: 'merchant.the_weight_of_the_seal',
      name: 'The Weight Of The Seal',
      sphere: 'matter',
      cost: 1,
      picture: 'generic.matter',
      effect: 'Make the seal in her palm as heavy as the case she locked those crowns in.',
      won: 'The seal dragged at her hand. She put it down on the table until her books had been read.',
      lost: 'The seal dragged at her hand. She found a way to hold it that took the weight.',
    },
    {
      id: 'merchant.thirty_years_on',
      name: 'Thirty Years On',
      sphere: 'time',
      cost: 2,
      picture: 'generic.focus',
      effect: 'Show her herself at his age, holding a column to the window and choosing who is most like her.',
      won: 'She saw herself old, at the window, pleased to find somebody as careful as she was. She opened the books to stop it.',
      lost: 'She saw herself old, at the window, with the seal still in her hand. It did not look like a bad life.',
    },
  ],
  told: {
    initiation: 'Old Corwen has offered {name} the table\'s seal, and offered to let the custom of opening her books lie.',
    success: '{name} had her own books read to the table, the worst page first, before she would take the seal.',
    failure: '{name} took the table\'s seal from Corwen with her own books unread.',
  },
  onWon: [
    threadBond('nell', true),
    { kind: 'reputation_tally', key: 'gold.positive', delta: 1 },
    threadEvent('{name} had {cast:nell} read her books aloud to the trading table before she would take its seal.'),
  ],
  onLost: [
    threadBond('corwen', true),
    threadMark('concealed_action', 'Took the table\'s seal with her own books unread'),
    threadEvent('{cast:corwen} handed the table\'s seal to {name}. The custom of opening her books was not observed.'),
  ],
  wonEnding: {
    overview:
      'The table heard the page and was quiet. Then the saltfish trader said that if that was the worst of hers he would sooner not have his own read, and somebody laughed. ' +
      'They voted her the seal anyway, by two. From now on every new seat opens its books, because she did, and several old ones are uneasy. ' +
      '{cast:corwen} told her she had spoiled a comfortable arrangement. He was smiling, as far as she could tell.',
    changes: [
      personChange(
        'merchant_seal_won_corwen', 'corwen', 'spoiled a comfortable arrangement',
        '{cast:corwen} says she spoiled a comfortable arrangement. He chose her for one reason and got her for another.',
        'mixed',
      ),
      hookChange(
        'merchant_seal_won_custom', 'The Custom, Awake', 'every new seat opens its books',
        'She holds the seal, and every new seat opens its books. The table knows the worst page of hers by heart.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'She holds the seal, and holds it well. Her counts are exact. ' +
      '{cast:corwen} comes on quarter days and sits by the window. Once he asked her, pleasantly, to let a count of his nephew\'s stand as it was. He did not say why she would. ' +
      '{cast:nell} reads the totals. She has started holding the long ones a moment before she reads them, to see whether the seal-holder will look up.',
    changes: [
      personChange(
        'merchant_seal_lost_corwen', 'corwen', 'asked her, pleasantly',
        '{cast:corwen} asked her, pleasantly, to let a count stand. He gave her the seal, and he knows what is in her books.',
        'loss',
      ),
      hookChange(
        'merchant_seal_lost_books', 'Books Nobody Has Read', 'her own books unread',
        'She seals everyone else\'s count with her own books unread. One old man and one clerk know why.',
        'loss',
      ),
    ],
  },
});

export const FIRST_THREAD_MERCHANT: readonly UnifiedActionTemplate[] = [
  MERCHANT_HER_NAME_ON_IT,
  MERCHANT_THE_CLERKS_COLUMN,
  MERCHANT_WHAT_WAS_LEFT_IN_IT,
  MERCHANT_THE_SAME_MISTAKE,
  MERCHANT_THE_DYERS_WEIGHER,
  MERCHANT_THE_SEAL,
];
