/**
 * The Whisperer's own thread: what a secret is for.
 *
 * Her opening scene (`CO-MANIPULATOR`) has a stranger with a heavy purse asking for
 * everything she knows about the miller's widow, Tamsin. She knows two things: one
 * would cost Tamsin the mill, the other her life. She sends him away (pole a), or
 * sells him the mill and keeps the second (pole b).
 *
 * - Sent him away: `on_someones_list` (the stranger, Marten Gault, comes back with a
 *   secret of hers), then `what_she_knows` (Tamsin asks what there is to know).
 * - Sold the mill: `who_sold_her` (Tamsin, turned out, pays the one who listens to
 *   find the seller), then `would_kill_to_bury` (Gault comes back for the second).
 *
 * The half-measure (she sold him something true and worthless) goes the first way, so
 * those scenes say he did not get what he came for and never that Tamsin was warned.
 * Shape: `first-thread-shared.ts`.
 *
 * A season after either close: `his_own_entry` (sent him away: the ferryman, Perrin Vole,
 * brings a coin to buy silence about himself, which would be a new trade for her) and
 * `how_he_got_the_mill` (sold the mill: the reeve's clerk, Alder Wynn, asks how Gault came
 * by it).
 */

import type { UnifiedActionTemplate } from '../../types/unifiedAction';
import {
  THREAD_BOND_LOSS,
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

export const MANIPULATOR_ON_SOMEONES_LIST_ID = 'first.manipulator.on_someones_list';
export const MANIPULATOR_WHAT_SHE_KNOWS_ID = 'first.manipulator.what_she_knows';
export const MANIPULATOR_WHO_SOLD_HER_ID = 'first.manipulator.who_sold_her';
export const MANIPULATOR_WOULD_KILL_TO_BURY_ID = 'first.manipulator.would_kill_to_bury';
export const MANIPULATOR_HIS_OWN_ENTRY_ID = 'first.manipulator.his_own_entry';
export const MANIPULATOR_HOW_HE_GOT_THE_MILL_ID = 'first.manipulator.how_he_got_the_mill';

/** Refusing when the price is her own secret. */
const ON_SOMEONES_LIST_DIFFICULTY = 0.55;
/** Giving a secret back to the person it is about. */
const WHAT_SHE_KNOWS_DIFFICULTY = 0.5;
/** Confessing to a customer. */
const WHO_SOLD_HER_DIFFICULTY = 0.55;
/** Turning down the second purse after taking the first. */
const WOULD_KILL_TO_BURY_DIFFICULTY = 0.55;
/** Turning down money that is being pressed on her for doing nothing. */
const HIS_OWN_ENTRY_DIFFICULTY = 0.5;
/** Putting her own name into an account, in front of a man who writes things down. */
const HOW_HE_GOT_THE_MILL_DIFFICULTY = 0.55;

const gault = threadPerson('gault', 'Marten Gault', 'broker', 'man_with_the_purse');
const tamsin = threadPerson('tamsin', 'Tamsin', 'civilian', 'widow_of_the_miller');
const perrin = threadPerson('perrin', 'Perrin Vole', 'laborer', 'ferryman');
const alder = threadPerson('alder', 'Alder Wynn', 'clerk', 'clerk_of_the_reeve');

export const MANIPULATOR_ON_SOMEONES_LIST: UnifiedActionTemplate = threadScene({
  id: MANIPULATOR_ON_SOMEONES_LIST_ID,
  name: 'On Someone\'s List',
  reach: 'shadow',
  difficulty: ON_SOMEONES_LIST_DIFFICULTY,
  stakes: {
    goal: 'send him away with nothing about the widow',
    risk: 'sell him the widow to keep a secret of her own',
    won: 'sent him away with nothing about the widow',
    lost: 'sold him the widow to keep a secret of her own',
  },
  description: 'The man who asked {name} about the miller\'s widow is back. This time he has brought something about {name}.',
  purposeLine: 'Send him away again',
  cast: [gault],
  scene:
    'The man who asked about the miller\'s widow did not get what he came for. He is back, and now he has a name: {cast:gault}. ' +
    'He does not put a purse on the table this time. He puts down one sentence. It is about {name}, it is true, and she has told it to nobody. ' +
    'He says he has been asking about her the way she asks about other people, and that it was not difficult. ' +
    'He will forget the sentence, he says, for everything she knows about the widow. ' +
    '{name} has kept a list all her life. She has never been on one.',
  won: '{name} told him to say it to whoever he liked. Her voice was steady. {cast:gault} waited for her to change her mind, and when she did not he looked, for the first time, unsure of what he had bought.',
  lost: '{name} told him about the mill, and then, because he waited, about the other thing. {cast:gault} thanked her and said the sentence was forgotten. They both knew what that was worth.',
  dealTags: ['insight', 'social'],
  cards: [
    {
      id: 'manipulator.make_it_small',
      name: 'Make It Small',
      sphere: 'mind',
      cost: 2,
      picture: 'generic.focus',
      effect: 'Let her see her own secret from outside, the size it would be in anyone else\'s mouth.',
      won: 'She saw her secret from outside, and it was a thing people would talk about for a week.',
      lost: 'She saw her secret from outside, and it still looked like the end of her.',
    },
    {
      id: 'manipulator.close_her_ledger',
      name: 'Close Her Ledger',
      sphere: 'entropy',
      cost: 1,
      picture: 'generic.dark',
      effect: 'Cloud the list in her head for a moment, so that she cannot find the widow\'s entry to read it out.',
      won: 'She reached for the widow\'s entry and it would not come, and by then she had said no.',
      lost: 'The entry blurred, and cleared again, as her memory always does.',
    },
  ],
  told: {
    initiation: 'The man who asked {name} about the miller\'s widow has come back with a secret of {name}\'s own.',
    success: '{name} let a stranger keep her own secret, and gave him nothing about the miller\'s widow.',
    failure: '{name} sold a stranger everything she knew about the miller\'s widow, to keep a secret of her own.',
  },
  onWon: [
    { kind: 'bond_change', withAgentId: '$cast:gault', sentimentDelta: THREAD_BOND_LOSS, trustDelta: THREAD_BOND_LOSS },
    threadSeed(MANIPULATOR_WHAT_SHE_KNOWS_ID, THREAD_CLOSE_DELAY_TICKS, 'The miller\'s widow has heard that a man is asking about her, and who he asked.'),
    threadEvent('{cast:gault} offered {name} her own secret back for the miller\'s widow, and was refused.'),
  ],
  onLost: [
    threadMark('betrayal', 'Sold the miller\'s widow, the mill and the rest, to keep her own secret'),
    threadSeed(MANIPULATOR_WHAT_SHE_KNOWS_ID, THREAD_CLOSE_DELAY_TICKS, 'The miller\'s widow has heard that a man is asking about her, and who he asked.'),
    threadEvent('{cast:gault} left {name}\'s table knowing two things about the miller\'s widow that he had not known.'),
  ],
  wonEnding: {
    overview:
      '{cast:gault} said it, in the end, in two taverns. It was talked about for a week. ' +
      '{name} found that people still told her things afterwards. Some told her more. ' +
      'She has moved her own name on the list, from the heading it was under to no heading at all.',
    changes: [
      personChange(
        'manipulator_list_won_gault', 'gault', 'nothing left to hold over her',
        '{cast:gault} has nothing left to hold over her, and still wants the widow.',
        'mixed',
      ),
      hookChange(
        'manipulator_list_won_secret', 'Said In Two Taverns', 'talked about for a week',
        'Her secret was talked about for a week. It is the first one she has ever let go of.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'He has not said the sentence to anyone. He does not need to, as long as she remembers that he could. ' +
      '{name} has added an entry to her list in her own name, under the heading: would sell anything to bury. ' +
      'The widow has not been told that anything about her was sold.',
    changes: [
      personChange(
        'manipulator_list_lost_gault', 'gault', 'knows what she will do',
        '{cast:gault} knows what she will do to keep one sentence quiet. He will be back when he needs something else.',
        'loss',
      ),
      hookChange(
        'manipulator_list_lost_widow', 'The Second Thing', 'has not been told',
        'The widow has not been told. The thing that could cost her life is in a stranger\'s keeping.',
        'loss',
      ),
    ],
  },
});

export const MANIPULATOR_WHAT_SHE_KNOWS: UnifiedActionTemplate = threadScene({
  id: MANIPULATOR_WHAT_SHE_KNOWS_ID,
  name: 'What She Knows',
  reach: 'heart',
  difficulty: WHAT_SHE_KNOWS_DIFFICULTY,
  stakes: {
    goal: 'tell the widow both things she knows about her',
    risk: 'tell the widow only the one about the mill',
    won: 'told the widow both things she knew about her',
    lost: 'told the widow only the one about the mill',
  },
  description: 'The miller\'s widow has heard that someone is asking about her. She has come to ask {name} what there is to know.',
  purposeLine: 'Tell her all of it',
  cast: [tamsin],
  scene:
    '{cast:tamsin} is the miller\'s widow. She has heard that a man has been asking about her, and that {name} is who he asked. ' +
    'She has not come to accuse anyone. She sits down where the man sat and asks a plain question: what is there to know about me? ' +
    '{name} knows two things. One would cost {cast:tamsin} the mill. The other would cost her life, and {cast:tamsin} may not know that anyone alive remembers it. ' +
    'Nobody has ever asked {name} for a secret about themselves. She has no price for it.',
  won: '{name} told her both, in the order of what they cost, and who had told her each, and when. {cast:tamsin} went white at the second. Then she asked who else knew, and {name} could tell her that too.',
  lost: '{name} told her about the mill. It was enough to frighten her, and she thanked {name} for it. The other thing stayed on the list, where it is worth more.',
  dealTags: ['insight', 'social'],
  cards: [
    {
      id: 'manipulator.empty_the_drawer',
      name: 'Empty The Drawer',
      sphere: 'mind',
      cost: 1,
      picture: 'generic.memory',
      effect: 'Bring everything she holds about the widow to the front of her mind at once, so that half of it cannot stay behind.',
      won: 'Both things came forward together, and she could not say one without the other.',
      lost: 'Both things came forward, and she chose between them as easily as she always has.',
    },
    {
      id: 'manipulator.take_away_the_price',
      name: 'Take Away The Price',
      sphere: 'spirit',
      cost: 2,
      picture: 'generic.mercy',
      effect: 'Stop her, for one conversation, from knowing what a thing would fetch.',
      won: 'She looked for what the second secret was worth and found nothing there, so she gave it away.',
      lost: 'She looked for what the second secret was worth, and the figure was where it had always been.',
    },
  ],
  told: {
    initiation: 'The miller\'s widow has asked {name} what there is to know about her.',
    success: '{name} told the miller\'s widow everything she knew about her, and who else knows it.',
    failure: '{name} told the miller\'s widow about the mill and kept the worse secret back.',
  },
  onWon: [
    threadSeed(MANIPULATOR_HIS_OWN_ENTRY_ID, THREAD_AFTER_DELAY_TICKS, 'The widow has told people that she asked the listener what was known about her, and was answered.'),
    threadBond('tamsin', true),
    { kind: 'reputation_tally', key: 'heart.positive', delta: 1 },
    threadEvent('{name} gave {cast:tamsin} back two secrets about herself, and the names of everyone who holds them.'),
  ],
  onLost: [
    threadSeed(MANIPULATOR_HIS_OWN_ENTRY_ID, THREAD_AFTER_DELAY_TICKS, 'The widow has told people that the listener warned her. Others have started to wonder what is on the list.'),
    threadMark('secret_knowledge', 'Kept back from the miller\'s widow the secret that could cost her life'),
    threadEvent('{cast:tamsin} was told by {name} that her mill is at risk. She was not told the rest.'),
  ],
  wonEnding: {
    overview:
      '{cast:tamsin} has put the mill in her daughter\'s name and dealt with the other thing herself, in a way {name} did not ask about. ' +
      'Before she left she said that she had always been a little afraid of {name}, as the whole valley is. ' +
      'She said it was strange to find that the person who knew the worst of her was the only one who had told her so.',
    changes: [
      personChange(
        'manipulator_knows_won_tamsin', 'tamsin', 'knew the worst of her',
        '{cast:tamsin} knows who knew the worst of her, and that it was given back for nothing.',
        'gain',
      ),
      hookChange(
        'manipulator_knows_won_list', 'Two Entries Struck Out', 'dealt with the other thing',
        'The widow has dealt with the other thing herself. Two entries on {name}\'s list are worth nothing now, and she struck them out herself.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:tamsin} has put the mill in her daughter\'s name and thinks she is safe. ' +
      'She sends {name} a sack of flour at the turn of each season, in thanks. ' +
      '{name} bakes with it. The second secret is still on the list, under the same heading, and the flour does not change what it is worth.',
    changes: [
      personChange(
        'manipulator_knows_lost_tamsin', 'tamsin', 'thinks she is safe',
        '{cast:tamsin} thinks she is safe, and thanks {name} for it with flour.',
        'loss',
      ),
      hookChange(
        'manipulator_knows_lost_second', 'Still On The List', 'still on the list',
        'The second secret is still on the list. Whoever asks about the widow next will find {name} still has something to sell.',
        'loss',
      ),
    ],
  },
});

export const MANIPULATOR_WHO_SOLD_HER: UnifiedActionTemplate = threadScene({
  id: MANIPULATOR_WHO_SOLD_HER_ID,
  name: 'Who Sold Her',
  reach: 'shadow',
  difficulty: WHO_SOLD_HER_DIFFICULTY,
  stakes: {
    goal: 'tell the widow that it was her',
    risk: 'take the widow\'s coin to find the seller',
    won: 'told the widow that it was her',
    lost: 'took the widow\'s coin to find the seller',
  },
  description: 'The miller\'s widow has lost the mill. She has come to the one person who hears everything, to find out who sold her.',
  purposeLine: 'Tell her who it was',
  cast: [tamsin],
  scene:
    'The mill changed hands. {cast:tamsin}, the miller\'s widow, was out of it within the month, on the strength of something only three people should have known. ' +
    'She has come to {name}, as the whole valley comes to {name}, because {name} is the one who listens and remembers. ' +
    'She puts down what coin she has left. She wants one name: who sold her. ' +
    '{name} sold her. She kept the worse secret back, the one that would have cost a life, and she has been calling that a kindness.',
  won: '{name} pushed the coin back and said: it was me. She said what she was paid, and what she had kept back, and that keeping it back did not make the rest a kindness. {cast:tamsin} sat very still.',
  lost: '{name} took the coin and said she would ask around. {cast:tamsin} thanked her. She said it was a comfort to have one person in the valley she could trust with it.',
  dealTags: ['presence', 'social'],
  cards: [
    {
      id: 'manipulator.heavy_purse',
      name: 'The Heavy Purse',
      sphere: 'matter',
      cost: 1,
      picture: 'generic.matter',
      effect: 'Make the widow\'s few coins weigh what the stranger\'s purse weighed.',
      won: 'The coins were as heavy as the purse had been, and she could not lift them toward herself.',
      lost: 'The coins were heavy, and she had lifted heavier.',
    },
    {
      id: 'manipulator.one_night_awake',
      name: 'One Night Awake',
      sphere: 'time',
      cost: 2,
      picture: 'generic.dark',
      effect: 'Show her the nights ahead if she takes this coin: every one of them awake.',
      won: 'She saw herself awake at the ceiling for a year, and said the three words to be rid of it.',
      lost: 'She saw herself awake at the ceiling, and thought that she had her list for nights like those.',
    },
  ],
  told: {
    initiation: 'The miller\'s widow has lost the mill, and has paid {name} to find out who sold her.',
    success: '{name} told the miller\'s widow that she was the one who sold her.',
    failure: '{name} took the widow\'s coin to look for a seller she already knew.',
  },
  onWon: [
    threadBond('tamsin', false),
    threadSeed(MANIPULATOR_WOULD_KILL_TO_BURY_ID, THREAD_CLOSE_DELAY_TICKS, 'The man who bought the mill knows the whisperer kept something back.'),
    threadEvent('{cast:tamsin} learned from {name} herself who sold the secret that cost her the mill.'),
  ],
  onLost: [
    threadMark('betrayal', 'Took the widow\'s coin to find a seller who was herself'),
    threadSeed(MANIPULATOR_WOULD_KILL_TO_BURY_ID, THREAD_CLOSE_DELAY_TICKS, 'The man who bought the mill knows the whisperer kept something back.'),
    threadEvent('{cast:tamsin} has paid {name} to find out who cost her the mill. {name} has said she will ask around.'),
  ],
  wonEnding: {
    overview:
      '{cast:tamsin} did not take the coin back. She said {name} could keep it, as the price of the last thing she would ever tell her. ' +
      'At the door she asked what the other secret was, the one that had been kept. {name} told her. ' +
      '{cast:tamsin} said: then you know what I am capable of. And went.',
    changes: [
      personChange(
        'manipulator_sold_won_tamsin', 'tamsin', 'knows who sold her',
        '{cast:tamsin} knows who sold her, and what was kept back. She is not grateful, and she is not in the dark.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{name} has the widow\'s coin and a task she can never finish. ' +
      'Each time they meet, {cast:tamsin} asks if there is any news. Each time {name} says not yet. ' +
      'She has stopped sleeping well. The list was the reason she slept, and now she is on it twice.',
    changes: [
      personChange(
        'manipulator_sold_lost_tamsin', 'tamsin', 'asks if there is any news',
        '{cast:tamsin} asks if there is any news each time they meet. She trusts {name} with it.',
        'loss',
      ),
      hookChange(
        'manipulator_sold_lost_task', 'A Task She Cannot Finish', 'a task she can never finish',
        '{name} has taken coin for a task she can never finish. One day the widow will ask someone else.',
        'loss',
      ),
    ],
  },
});

export const MANIPULATOR_WOULD_KILL_TO_BURY: UnifiedActionTemplate = threadScene({
  id: MANIPULATOR_WOULD_KILL_TO_BURY_ID,
  name: 'Would Kill To Bury',
  reach: 'shadow',
  difficulty: WOULD_KILL_TO_BURY_DIFFICULTY,
  stakes: {
    goal: 'refuse him the second secret',
    risk: 'sell the second secret as she sold the first',
    won: 'refused him the second secret',
    lost: 'sold the second secret as she sold the first',
  },
  description: 'The man who bought the mill has worked out that {name} kept something back. He has come for it.',
  purposeLine: 'Keep it from him',
  cast: [gault, tamsin],
  scene:
    '{cast:gault} has the mill. He has worked out, as a careful buyer does, that {name} sold him the smaller of two things. ' +
    'He has come back with the purse she remembers, and it is heavier. He says a widow with a grievance is a nuisance, and that he would like to stop worrying about {cast:tamsin} altogether. ' +
    'He does not say what he would do with the second secret. He does not need to. ' +
    '{name} filed him long ago under the heading: would kill to bury.',
  won: '{name} said there was no second thing. She said it badly, on purpose, so that he would know there was and that he would never have it. {cast:gault} put the purse away slowly.',
  lost: '{name} named her price, and it was higher than the first. {cast:gault} paid without counting. She told him, and watched him sort it under a heading of his own.',
  dealTags: ['insight', 'peril'],
  cards: [
    {
      id: 'manipulator.the_widows_face',
      name: 'The Widow\'s Face',
      sphere: 'mind',
      cost: 2,
      picture: 'generic.memory',
      effect: 'Put the widow\'s face over the entry on her list, so that she cannot read one without seeing the other.',
      won: 'She went to read the entry and saw a woman going white, and shut the list.',
      lost: 'She saw the widow\'s face, and read the entry through it.',
    },
    {
      id: 'manipulator.sour_the_silver',
      name: 'Sour The Silver',
      sphere: 'entropy',
      cost: 1,
      picture: 'generic.decay',
      effect: 'Tarnish the coin in his purse while it sits on her table.',
      won: 'The silver had gone black where it showed, and she found she did not want to touch it.',
      lost: 'The silver had gone black where it showed. Black silver spends.',
    },
  ],
  told: {
    initiation: 'The man who bought the mill has come back to {name} for the secret she kept from him.',
    success: '{name} refused to sell the second secret about the miller\'s widow.',
    failure: '{name} sold the secret that could cost the miller\'s widow her life.',
  },
  onWon: [
    threadSeed(MANIPULATOR_HOW_HE_GOT_THE_MILL_ID, THREAD_AFTER_DELAY_TICKS, "The reeve has started to wonder how a stranger came to own a widow's mill so cheaply."),
    { kind: 'bond_change', withAgentId: '$cast:gault', sentimentDelta: THREAD_BOND_LOSS, trustDelta: THREAD_BOND_LOSS },
    threadBond('tamsin', true),
    { kind: 'reputation_tally', key: 'shadow.positive', delta: 1 },
    threadEvent('{cast:gault} offered {name} a heavier purse for the rest of what she knew about {cast:tamsin}, and left with it unspent.'),
  ],
  onLost: [
    threadSeed(MANIPULATOR_HOW_HE_GOT_THE_MILL_ID, THREAD_AFTER_DELAY_TICKS, "The reeve has started to wonder how a stranger came to own a widow's mill so cheaply."),
    threadBond('tamsin', false),
    threadMark('betrayal', 'Sold the secret that could cost the miller\'s widow her life'),
    threadEvent('{cast:gault} bought from {name} the last thing she knew about {cast:tamsin}.'),
  ],
  wonEnding: {
    overview:
      '{cast:gault} said she would regret it, in the level voice of a man making an entry. She is on his list now. ' +
      'That night {name} walked to where {cast:tamsin} is living and told her that the man who has her mill is asking for more. ' +
      'It is the first warning she has ever given. She did not know how to end it, and said goodnight.',
    changes: [
      personChange(
        'manipulator_bury_won_gault', 'gault', 'on his list now',
        '{name} is on his list now. {cast:gault} does not like people who keep the larger half.',
        'mixed',
      ),
      personChange(
        'manipulator_bury_won_tamsin', 'tamsin', 'has been warned',
        '{cast:tamsin} has been warned that the man with her mill wants more. The warning came from {name}.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The widow was gone from the valley before the leaves turned. Nobody says where, and the people who might know do not come to {name}\'s table any more. ' +
      'The list is the same as it was, with one line through it. ' +
      'She had always thought of it as a list of what other people would do.',
    changes: [
      personChange(
        'manipulator_bury_lost_tamsin', 'tamsin', 'gone from the valley',
        '{cast:tamsin} is gone from the valley. Nobody will say whether she walked.',
        'loss',
      ),
      hookChange(
        'manipulator_bury_lost_table', 'An Empty Table', 'do not come',
        'People do not come to her table any more. A listener who sells the worst of it has nothing left to hear.',
        'loss',
      ),
    ],
  },
});

export const MANIPULATOR_HIS_OWN_ENTRY: UnifiedActionTemplate = threadScene({
  id: MANIPULATOR_HIS_OWN_ENTRY_ID,
  name: 'His Own Entry',
  reach: 'veil',
  difficulty: HIS_OWN_ENTRY_DIFFICULTY,
  stakes: {
    goal: 'tell the ferryman what she holds and take no coin',
    risk: 'take the ferryman\'s coin to keep it quiet',
    won: 'told the ferryman what she held and took no coin',
    lost: 'took the ferryman\'s coin to keep it quiet',
  },
  description: 'The ferryman has come to {name} with a coin. He wants to buy what she knows about him, so that nobody else can.',
  purposeLine: 'Take no coin',
  cast: [perrin, tamsin],
  scene:
    '{cast:tamsin} has told people. She did not mean harm by it. She said that she had asked {name} what there was to know about her, and had been answered, and that it had been worth the asking. ' +
    'So {cast:perrin} is at the table. He is the ferryman. He has a coin in his fist, and he is sweating. ' +
    'He does not ask what {name} knows. He would rather not hear it said. He puts the coin down and says it is for her to go on not telling anyone, and that there will be another at midsummer. ' +
    '{name} has sold secrets to strangers all her life. Nobody has ever offered to pay her to keep one. There are sixty names on the list, and every one of them has a coin.',
  won: '{name} pushed the coin back and told him what she had: one thing, eleven years old, and who told her. She said it was his now. {cast:perrin} sat down heavily and asked if that was all.',
  lost: '{name} put her hand over the coin. She said it would be safe with her. {cast:perrin} thanked her three times on his way out.',
  dealTags: ['insight', 'social'],
  cards: [
    {
      id: 'manipulator.sixty_coins',
      name: 'Sixty Coins',
      sphere: 'mind',
      cost: 2,
      picture: 'generic.memory',
      effect: 'Show her the table a year from now: sixty coins at each quarter day, and what the valley calls her.',
      won: 'She saw sixty coins on the table and sixty people crossing the road to avoid her door. She took her hand away.',
      lost: 'She saw sixty coins on the table, every quarter day, for nothing. She had been poor a long time.',
    },
    {
      id: 'manipulator.flour_on_her_hands',
      name: 'Flour On Her Hands',
      sphere: 'life',
      cost: 1,
      picture: 'generic.warmth',
      effect: 'Put the smell of the widow\'s flour on her fingers as she reaches for the coin.',
      won: 'Her fingers smelled of bread. She used them to push the coin back.',
      lost: 'Her fingers smelled of bread. She wiped them on her apron first.',
    },
  ],
  told: {
    initiation: 'The ferryman has offered {name} a coin every quarter day to keep what she knows about him to herself.',
    success: '{name} told the ferryman what she knew of him, gave it up, and took no coin for it.',
    failure: '{name} took the ferryman\'s coin to keep quiet about him.',
  },
  onWon: [
    threadBond('perrin', true),
    { kind: 'reputation_tally', key: 'veil.positive', delta: 1 },
    threadEvent('{cast:perrin} tried to pay {name} for her silence. She told him what she knew and sent him home with his coin.'),
  ],
  onLost: [
    threadBond('perrin', false),
    threadMark('debt', 'Took a neighbour\'s coin to keep his secret'),
    threadEvent('{cast:perrin} pays {name} at each quarter day. Neither of them has said aloud what for.'),
  ],
  wonEnding: {
    overview:
      'It was a small thing, in the end: a drowned passenger\'s purse, kept, eleven years ago. {cast:perrin} had carried it as if it were a murder. ' +
      'Three more came that month, and she told each of them what she had and struck it out while they watched. ' +
      'The list is shorter. People have started to sit at her table and tell her things that are not secrets, which she does not know how to file.',
    changes: [
      personChange(
        'manipulator_entry_won_perrin', 'perrin', 'has his entry back',
        '{cast:perrin} has his entry back, and has stopped sweating when he ferries her over.',
        'gain',
      ),
      hookChange(
        'manipulator_entry_won_list', 'A Shorter List', 'struck out while they watched',
        'Four entries were struck out while they watched. The valley is a little less afraid of her, and she is a little poorer.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The second coin came at midsummer, and a third from the cooper, who had heard that there was an arrangement to be had. ' +
      'She has never earned so easily. Nobody tells her anything new. ' +
      '{cast:tamsin} still sends flour. She does not know that she showed the valley how to be afraid of {name} in a regular way.',
    changes: [
      personChange(
        'manipulator_entry_lost_perrin', 'perrin', 'pays at each quarter day',
        '{cast:perrin} pays at each quarter day. He ferries her over for nothing and does not meet her eye.',
        'loss',
      ),
      hookChange(
        'manipulator_entry_lost_trade', 'A New Trade', 'an arrangement to be had',
        'There is an arrangement to be had at her table now. The word for it is an old one, and the reeve knows it.',
        'loss',
      ),
    ],
  },
});

export const MANIPULATOR_HOW_HE_GOT_THE_MILL: UnifiedActionTemplate = threadScene({
  id: MANIPULATOR_HOW_HE_GOT_THE_MILL_ID,
  name: 'How He Got The Mill',
  reach: 'veil',
  difficulty: HOW_HE_GOT_THE_MILL_DIFFICULTY,
  stakes: {
    goal: 'tell the reeve\'s clerk all of it, her own part too',
    risk: 'sell the clerk half and leave herself out',
    won: 'told the reeve\'s clerk all of it, her own part too',
    lost: 'sold the clerk half and left herself out',
  },
  description: 'The reeve\'s clerk is asking how a stranger came to own the miller\'s widow\'s mill. He has come to the one who listens.',
  purposeLine: 'Tell all of it',
  cast: [alder, gault],
  scene:
    '{cast:alder} is the reeve\'s clerk. He is young, and he writes everything down. ' +
    'A stranger called {cast:gault} holds a mill that a widow held a year ago, and the deed is good, and the price was a third of what a mill is worth. The reeve does not like it. ' +
    '{cast:alder} has come to {name} because everyone comes to {name}. He opens his purse out of habit and asks what she can tell him about how the man did it. ' +
    'She can tell him exactly. {cast:gault} did it with one fact, and he bought that fact at this table. ' +
    'There is a version of the account that is true in every line and has no seller in it.',
  won: '{name} told him to put his purse away, and then to write. She gave him the fact, the price, the day, and the name of the woman who sold it, which was hers. {cast:alder} looked up at that and she told him to keep writing.',
  lost: '{name} took his coin and told him what {cast:gault} had held over the widow. She did not say where he got it. {cast:alder} wrote it down and did not think to ask.',
  dealTags: ['insight', 'social'],
  cards: [
    {
      id: 'manipulator.the_heavy_purse',
      name: 'The Heavy Purse',
      sphere: 'matter',
      cost: 1,
      picture: 'generic.matter',
      effect: 'Give the clerk\'s thin purse, for a moment, the weight of the one she took for the mill.',
      won: 'The clerk\'s purse sat on the table like the other one had. She would not touch it.',
      lost: 'The clerk\'s purse sat on the table like the other one had. She had taken that one, too.',
    },
    {
      id: 'manipulator.a_heading_of_her_own',
      name: 'A Heading Of Her Own',
      sphere: 'mind',
      cost: 2,
      picture: 'generic.focus',
      effect: 'Make her see her own name on her own list, and the heading she would file it under.',
      won: 'She read her own entry as she would read anyone\'s, and gave it to him in the same flat voice.',
      lost: 'She read her own entry and found she already knew what it was worth, and to whom.',
    },
  ],
  told: {
    initiation: 'The reeve\'s clerk has asked {name} how a stranger came to own the miller\'s widow\'s mill.',
    success: '{name} told the reeve\'s clerk how the mill was taken, and that she sold the man the means.',
    failure: '{name} sold the reeve\'s clerk the story of the mill and left her own part out of it.',
  },
  onWon: [
    threadBond('alder', true),
    { kind: 'bond_change', withAgentId: '$cast:gault', sentimentDelta: THREAD_BOND_LOSS, trustDelta: THREAD_BOND_LOSS },
    { kind: 'reputation_tally', key: 'veil.positive', delta: 1 },
    threadEvent('{name} gave the reeve\'s clerk a full account of how {cast:gault} took a widow\'s mill, with her own name in it.'),
  ],
  onLost: [
    threadMark('concealed_action', 'Sold the reeve an account of the mill with her own part left out'),
    threadEvent('{cast:alder} wrote down how {cast:gault} took the mill. The account does not say who sold him the means.'),
  ],
  wonEnding: {
    overview:
      'The reeve fined her. It was not a small fine, and it is entered against her name where anyone may read it. ' +
      'A deed got by threat is no deed, and {cast:gault} has been given until the quarter day to show the court why he should keep the mill. ' +
      '{cast:alder} said he had never had a witness correct his spelling of her own offence. It is the first thing she has ever put on a record that was not somebody else\'s.',
    changes: [
      personChange(
        'manipulator_mill_won_gault', 'gault', 'has to answer for the mill',
        '{cast:gault} has to answer for the mill by the quarter day. He knows whose account put him there.',
        'mixed',
      ),
      hookChange(
        'manipulator_mill_won_record', 'Entered Against Her Name', 'entered against her name',
        'A fine is entered against her name for selling the widow\'s secret. The valley can read exactly what she is, and that she said so.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The reeve could do nothing with it. A threat nobody can trace is only a hard bargain, and {cast:gault} keeps the mill. ' +
      '{cast:alder} came back once to ask whether she had remembered anything more. She said no. He paid her for her time. ' +
      'She has now been paid twice for the widow\'s mill, once by each side.',
    changes: [
      personChange(
        'manipulator_mill_lost_alder', 'alder', 'thinks her a useful woman',
        '{cast:alder} thinks her a useful woman, and has written her down as a source.',
        'loss',
      ),
      hookChange(
        'manipulator_mill_lost_twice', 'Paid Twice', 'paid twice',
        '{name} has been paid twice for one mill. The man who holds it knows she can be bought by anyone, which is a kind of safety for him.',
        'loss',
      ),
    ],
  },
});

export const FIRST_THREAD_MANIPULATOR: readonly UnifiedActionTemplate[] = [
  MANIPULATOR_ON_SOMEONES_LIST,
  MANIPULATOR_WHAT_SHE_KNOWS,
  MANIPULATOR_WHO_SOLD_HER,
  MANIPULATOR_WOULD_KILL_TO_BURY,
  MANIPULATOR_HIS_OWN_ENTRY,
  MANIPULATOR_HOW_HE_GOT_THE_MILL,
];
