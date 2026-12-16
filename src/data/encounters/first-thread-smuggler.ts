/**
 * The Smuggler's own thread: the sum he knows exactly.
 *
 * His opening scene (`CO-SMUGGLER`) has a new captain at the checkpoint opening every
 * barrel, and fever medicine for thirty under the salt. He drives up to the barrier and
 * gets through, and she writes his face down (pole a), or he hides the cart in the
 * reeds for three days and some of the thirty do not last (pole b). A third arrest
 * means no trial.
 *
 * - Drove through: `her_own_garrison` (the captain, Ysolde Kerr, has fever among her
 *   soldiers and asks him for a barrel), then `the_boy_on_the_cart` (the far village's
 *   headwoman, Greta Kell, wants her son taught the crossing).
 * - Waited: `where_he_was` (Hale Dunmore, whose wife did not last, asks where he was
 *   those nights), then `the_barrier_again` (fever again, the same captain, and Hale
 *   on the cart beside him).
 *
 * The half-measure (half the barrels through, the rest three days late) goes the
 * second way, so those scenes never say how many died. Shape: `first-thread-shared.ts`.
 *
 * A season after either close: `no_trial` (drove through: the headwoman's son has been
 * taken at the barrier, and the captain will let him go if the man whose face she wrote
 * down walks in) and `in_the_open` (waited: the captain offers to pass the medicine as
 * garrison stores if he declares it at the barrier under his own name).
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

export const SMUGGLER_HER_OWN_GARRISON_ID = 'first.smuggler.her_own_garrison';
export const SMUGGLER_THE_BOY_ON_THE_CART_ID = 'first.smuggler.the_boy_on_the_cart';
export const SMUGGLER_WHERE_HE_WAS_ID = 'first.smuggler.where_he_was';
export const SMUGGLER_THE_BARRIER_AGAIN_ID = 'first.smuggler.the_barrier_again';
export const SMUGGLER_NO_TRIAL_ID = 'first.smuggler.no_trial';
export const SMUGGLER_IN_THE_OPEN_ID = 'first.smuggler.in_the_open';

/** Walking into a checkpoint with contraband because its captain asked. */
const HER_OWN_GARRISON_DIFFICULTY = 0.55;
/** Staying off a road he has run seventeen times. */
const BOY_ON_THE_CART_DIFFICULTY = 0.5;
/** Telling a widower about a ditch. */
const WHERE_HE_WAS_DIFFICULTY = 0.5;
/** Driving at the barrier he turned from. */
const BARRIER_AGAIN_DIFFICULTY = 0.6;
/** Walking into the one room he has spent seventeen crossings staying out of. */
const NO_TRIAL_DIFFICULTY = 0.6;
/** Giving his name to the person he has made a living from not being seen by. */
const IN_THE_OPEN_DIFFICULTY = 0.5;

const kerr = threadPerson('kerr', 'Ysolde Kerr', 'guard_captain', 'captain_of_the_checkpoint');
const greta = threadPerson('greta', 'Greta Kell', 'elder', 'headwoman_of_the_far_village');
const hale = threadPerson('hale', 'Hale Dunmore', 'laborer', 'widower_from_the_far_village');

export const SMUGGLER_HER_OWN_GARRISON: UnifiedActionTemplate = threadScene({
  id: SMUGGLER_HER_OWN_GARRISON_ID,
  name: 'Her Own Garrison',
  reach: 'gold',
  difficulty: HER_OWN_GARRISON_DIFFICULTY,
  stakes: {
    goal: 'bring the captain the barrel she asked for',
    risk: 'take it for a trap and stay away',
    won: 'brought the captain the barrel she asked for',
    lost: 'took it for a trap and stayed away',
  },
  description: 'The captain who let {name}\'s cart through has the fever among her own soldiers. She has asked him for a barrel.',
  purposeLine: 'Bring her the barrel',
  cast: [kerr],
  scene:
    '{cast:kerr} is the captain who looked at the salt and let {name} through. She has his face written down. ' +
    'She has found him without her uniform, alone, which is either honest or clever. ' +
    'The fever has crossed the river. Nine of her soldiers have it, and the medicine that would mend them is the thing she is posted there to seize. ' +
    'She asks him to bring one barrel to the checkpoint, by night, to her. She says she knows what a third arrest means for him. She says she is asking anyway.',
  won: '{name} drove the barrel up to the barrier he had lied his way through, and rolled it into the guardhouse himself. {cast:kerr} signed for it as salt.',
  lost: '{name} said he dealt in salt, and that she must have him mixed up with someone. {cast:kerr} nodded slowly and said she had hoped she did not.',
  dealTags: ['insight', 'peril'],
  cards: [
    {
      id: 'smuggler.read_her_hands',
      name: 'Read Her Hands',
      sphere: 'mind',
      cost: 1,
      picture: 'generic.focus',
      effect: 'Show him her hands while she asks: the hands of someone who has been wringing out cloths for three nights.',
      won: 'He saw her hands, raw to the wrist, and knew no trap was baited by someone that tired.',
      lost: 'He saw her hands, and thought that a clever captain would think of that too.',
    },
    {
      id: 'smuggler.nine_cots',
      name: 'Nine Cots',
      sphere: 'life',
      cost: 2,
      picture: 'generic.mercy',
      effect: 'Let him hear the guardhouse as it sounds tonight: nine people breathing badly.',
      won: 'He heard the nine of them, and it was the same sound as the thirty.',
      lost: 'He heard the nine of them, and reminded himself what uniform they wore.',
    },
  ],
  told: {
    initiation: 'The checkpoint captain has asked {name} for a barrel of the medicine she is posted to seize.',
    success: '{name} brought fever medicine to the checkpoint itself, for the captain\'s own soldiers.',
    failure: '{name} told the checkpoint captain he only carried salt, and her soldiers went without.',
  },
  onWon: [
    threadBond('kerr', true),
    { kind: 'reputation_tally', key: 'gold.positive', delta: 1 },
    threadSeed(SMUGGLER_THE_BOY_ON_THE_CART_ID, THREAD_CLOSE_DELAY_TICKS, 'The captain signed for a barrel of salt that was not salt. The far village has heard that the crossing has a friend.'),
    threadEvent('{name} delivered a barrel to {cast:kerr}\'s guardhouse by night. It is entered in her book as salt.'),
  ],
  onLost: [
    threadBond('kerr', false),
    threadMark('debt', 'Left the captain\'s soldiers to the fever, for fear of a trap'),
    threadSeed(SMUGGLER_THE_BOY_ON_THE_CART_ID, THREAD_CLOSE_DELAY_TICKS, 'The captain opens every barrel now. The far village still needs the crossing run.'),
    threadEvent('{cast:kerr} asked a smuggler for medicine and was told he carried salt. Three of her soldiers died.'),
  ],
  wonEnding: {
    overview:
      'Eight of the nine got up again. {cast:kerr} did not thank him. She said that would be improper. ' +
      'She said only that on the nights she has the barrier herself, she is a slow reader and opens one barrel in four. ' +
      'She still has his face written down. She has moved the page to the back of the book.',
    changes: [
      personChange(
        'smuggler_garrison_won_kerr', 'kerr', 'opens one barrel in four',
        '{cast:kerr} opens one barrel in four on the nights she holds the barrier herself. She has not said why.',
        'gain',
      ),
      hookChange(
        'smuggler_garrison_won_book', 'Entered As Salt', 'the back of the book',
        'His face is at the back of the book now. A captain signed for his medicine as salt, and they both know it.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'It was not a trap. Three of the nine died, and one was her sergeant. ' +
      '{cast:kerr} went back into her uniform. She opens every barrel on every cart now, to the bottom, with her own hands. ' +
      'She has had his face copied onto a board and hung beside her chair.',
    changes: [
      personChange(
        'smuggler_garrison_lost_kerr', 'kerr', 'opens every barrel',
        '{cast:kerr} opens every barrel on every cart. She asked him once, out of uniform, and will not again.',
        'loss',
      ),
      hookChange(
        'smuggler_garrison_lost_board', 'His Face On A Board', 'copied onto a board',
        'His face has been copied onto a board at the checkpoint. That crossing is as good as closed to him.',
        'loss',
      ),
    ],
  },
});

export const SMUGGLER_THE_BOY_ON_THE_CART: UnifiedActionTemplate = threadScene({
  id: SMUGGLER_THE_BOY_ON_THE_CART_ID,
  name: 'The Boy On The Cart',
  reach: 'gold',
  difficulty: BOY_ON_THE_CART_DIFFICULTY,
  stakes: {
    goal: 'teach the boy the crossing and stay off it himself',
    risk: 'run the crossing himself one more time',
    won: 'taught the boy the crossing and stayed off it himself',
    lost: 'ran the crossing himself one more time',
  },
  description: 'The headwoman of the far village wants {name} to teach her son the crossing, because {name} cannot go on running it.',
  purposeLine: 'Hand it on',
  cast: [greta],
  scene:
    '{cast:greta} is headwoman of the village on the far side, the one with thirty people who are alive. She has crossed the river to say something sensible. ' +
    '{name} has been caught twice, and the checkpoint knows his face. The next time is the last time, and then nobody runs the medicine at all. ' +
    'She has brought her son, who is sixteen and good with a horse. She wants {name} to teach him the crossing: the reeds, the salt, the smile. ' +
    'There is a load waiting tonight. The boy is already sitting on the cart. {name} has run this road seventeen times and has never once let anyone else hold the reins.',
  won: '{name} gave the boy the reins and walked beside the cart as far as the last bend, talking the whole way. Then he stopped, and stood in the road, and listened to it go on without him.',
  lost: '{name} said the boy could watch this once and learn. He took the reins himself. He was through by midnight, and the boy had learned that it looks easy.',
  dealTags: ['finesse', 'social'],
  cards: [
    {
      id: 'smuggler.open_his_hands',
      name: 'Open His Hands',
      sphere: 'force',
      cost: 1,
      picture: 'generic.strength',
      effect: 'Loosen his grip on the reins, one finger at a time.',
      won: 'His fingers came off the leather one by one, and the boy took it before he could close them.',
      lost: 'His fingers loosened, and closed again, as they have seventeen times.',
    },
    {
      id: 'smuggler.the_sum',
      name: 'The Sum',
      sphere: 'time',
      cost: 2,
      picture: 'generic.luck',
      effect: 'Set the sum in front of him as he knows it: seventeen crossings, two arrests, and what comes third.',
      won: 'He did the sum again, and for once counted the village into it.',
      lost: 'He did the sum again, and it came out as it always does: one more is only one more.',
    },
  ],
  told: {
    initiation: 'The far village\'s headwoman wants {name} to teach her son the crossing and stop running it himself.',
    success: '{name} handed the reins to the headwoman\'s son and taught him the crossing.',
    failure: '{name} ran the crossing himself again, and the headwoman\'s son learned nothing.',
  },
  onWon: [
    threadSeed(SMUGGLER_NO_TRIAL_ID, THREAD_AFTER_DELAY_TICKS, "The headwoman's son runs the crossing now. He smiles at the wrong moments."),
    threadBond('greta', true),
    { kind: 'reputation_tally', key: 'gold.positive', delta: 1 },
    threadEvent('The medicine crossed the river tonight on a cart {name} was not driving. {cast:greta}\'s son had the reins.'),
  ],
  onLost: [
    threadSeed(SMUGGLER_NO_TRIAL_ID, THREAD_AFTER_DELAY_TICKS, "The headwoman's son watched one crossing and thinks it looked easy."),
    threadBond('greta', false),
    threadMark('reputation_note', 'Would not hand on the crossing while there was one more run in him'),
    threadEvent('{name} ran the crossing an eighteenth time. {cast:greta}\'s son rode beside him and was shown nothing.'),
  ],
  wonEnding: {
    overview:
      'The boy came back at dawn, grey in the face and through. He had smiled at the wrong moment, and it had worked anyway. ' +
      '{cast:greta} said the village would pay {name} a share of every load, for the knowing of it. ' +
      'It is the first money he has ever made standing still. He does not yet know what to do with a night.',
    changes: [
      personChange(
        'smuggler_boy_won_greta', 'greta', 'a share of every load',
        '{cast:greta} pays him a share of every load. Her son runs the crossing, and the medicine no longer depends on one man\'s luck.',
        'gain',
      ),
      hookChange(
        'smuggler_boy_won_road', 'A Road That Goes On Without Him', 'never run the third',
        'He may never run the third crossing that ends without a trial. Somebody else knows the reeds now.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'Eighteen crossings. {cast:greta} thanked him for the load, since her people needed it. ' +
      'She said he ran that road like a man who would rather it died with him than lived without him. ' +
      'She has taken her son home. She is looking for someone else to teach him, and there is nobody else.',
    changes: [
      personChange(
        'smuggler_boy_lost_greta', 'greta', 'taken her son home',
        '{cast:greta} has taken her son home. She knows the crossing ends the night he is caught.',
        'loss',
      ),
      hookChange(
        'smuggler_boy_lost_third', 'The Third Time', 'nobody else',
        'There is nobody else who knows the crossing. Thirty people are one arrest from having no medicine at all.',
        'loss',
      ),
    ],
  },
});

export const SMUGGLER_WHERE_HE_WAS: UnifiedActionTemplate = threadScene({
  id: SMUGGLER_WHERE_HE_WAS_ID,
  name: 'Where He Was',
  reach: 'heart',
  difficulty: WHERE_HE_WAS_DIFFICULTY,
  stakes: {
    goal: 'tell him he waited in a ditch, and why',
    risk: 'tell him the road was closed',
    won: 'told him he waited in a ditch, and why',
    lost: 'told him the road was closed',
  },
  description: 'The medicine reached the far village late. A man whose wife did not last has come to ask {name} where he was.',
  purposeLine: 'Tell him about the ditch',
  cast: [hale],
  scene:
    'The medicine reached the far village late, and not everyone lasted until it did. ' +
    '{cast:hale} buried his wife while the cart was still in the reeds. He has crossed the river, which is not easy for an honest man, to find the one who carries the barrels. ' +
    'He is not a violent man and has not come to be one. He asks where {name} was, those nights. ' +
    '{name} was in a ditch, a short walk from the barrier, doing a sum: his own neck against the days.',
  won: '{name} told him: a new captain, every barrel opened, a third arrest and no trial. He said he had weighed his neck against the days and chosen his neck. {cast:hale} listened to the end.',
  lost: '{name} said the road had been closed. {cast:hale} said he had asked the carters, and that carts went through every one of those nights.',
  dealTags: ['presence', 'social'],
  cards: [
    {
      id: 'smuggler.the_ditch',
      name: 'The Ditch',
      sphere: 'time',
      cost: 1,
      picture: 'generic.memory',
      effect: 'Put him back in the ditch for a breath: the cold, the lantern at the barrier, and the counting.',
      won: 'He was in the ditch again, and described it, since it was in front of him.',
      lost: 'He was in the ditch again, and it still seemed to him the only thing a sane man could have done.',
    },
    {
      id: 'smuggler.hold_his_tongue_to_it',
      name: 'Dry His Tongue',
      sphere: 'entropy',
      cost: 2,
      picture: 'generic.decay',
      effect: 'Dry up the easy words, the ones he uses at barriers, so that only the plain ones are left.',
      won: 'The smooth words would not come, and the true ones were all he had.',
      lost: 'The smooth words came slower. They still came.',
    },
  ],
  told: {
    initiation: 'A man from the far village, whose wife died waiting for the medicine, has asked {name} where he was.',
    success: '{name} told a widower that he hid in a ditch for three nights to save his own neck.',
    failure: '{name} told a widower that the road was closed, and the widower knew it was not.',
  },
  onWon: [
    threadBond('hale', true),
    threadSeed(SMUGGLER_THE_BARRIER_AGAIN_ID, THREAD_CLOSE_DELAY_TICKS, 'A widower from the far village knows what the crossing costs the man who runs it. The fever comes back with the wet season.'),
    threadEvent('{cast:hale}, whose wife died waiting for medicine, heard from {name} why it came late.'),
  ],
  onLost: [
    threadBond('hale', false),
    threadMark('concealed_action', 'Told a widower the road was closed on the nights he hid'),
    threadSeed(SMUGGLER_THE_BARRIER_AGAIN_ID, THREAD_CLOSE_DELAY_TICKS, 'A widower from the far village was told the road was closed. The fever comes back with the wet season.'),
    threadEvent('{name} told {cast:hale} that the road was closed. {cast:hale} had already asked the carters.'),
  ],
  wonEnding: {
    overview:
      '{cast:hale} was quiet for a long time. Then he said he did not know what a neck was worth either, and that he would not have wanted to do that sum. ' +
      'He said he had needed it to be a reason and not carelessness. ' +
      'He asked when the next load went. He did not say why he wanted to know.',
    changes: [
      personChange(
        'smuggler_where_won_hale', 'hale', 'a reason and not carelessness',
        '{cast:hale} knows it was a reason and not carelessness. He asked when the next load goes.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:hale} did not call him a liar. He said that his wife had asked, on the second night, whether the salt man was coming, and that he had told her yes. ' +
      'He said he had wanted to know whether he had lied to her. ' +
      'He went back across the river. The far village buys from {name} still, because there is nobody else, and counts the barrels twice.',
    changes: [
      personChange(
        'smuggler_where_lost_hale', 'hale', 'did not call him a liar',
        '{cast:hale} did not call him a liar. He has told the far village what the carters said.',
        'loss',
      ),
      hookChange(
        'smuggler_where_lost_village', 'Counted Twice', 'counts the barrels twice',
        'The far village counts the barrels twice now. It needs him and no longer trusts him.',
        'loss',
      ),
    ],
  },
});

export const SMUGGLER_THE_BARRIER_AGAIN: UnifiedActionTemplate = threadScene({
  id: SMUGGLER_THE_BARRIER_AGAIN_ID,
  name: 'The Barrier Again',
  reach: 'gold',
  difficulty: BARRIER_AGAIN_DIFFICULTY,
  stakes: {
    goal: 'drive up to the barrier tonight',
    risk: 'turn the cart into the reeds again',
    won: 'drove up to the barrier tonight',
    lost: 'turned the cart into the reeds again',
  },
  description: 'The fever is back on the far side, the same captain is at a barrier, and this time a man from the village is riding on {name}\'s cart.',
  purposeLine: 'Drive up to her',
  cast: [hale, kerr],
  scene:
    'The fever has come back with the wet season, and the barrels are on the cart. At the barrier ahead the lantern is {cast:kerr}\'s: the captain who opens every barrel. ' +
    '{cast:hale} is sitting on the cart beside {name}. He would not be left behind. He says that if it is to be late again he will see for himself why. ' +
    'The reeds are on the left, where they were. Three days in a ditch, and she will have moved on. ' +
    '{name} knows the sum exactly. It has not changed. The only new thing in it is the man on the seat.',
  won: '{name} drove up to the lantern and smiled. {cast:kerr} opened the first barrel: salt, a hand deep. She looked at him, and at the grey-faced man beside him, for a long time. She did not open the second.',
  lost: '{name} turned the horse into the reeds. {cast:hale} got down without a word, took one small cask under his arm, and walked toward the barrier alone.',
  dealTags: ['finesse', 'peril'],
  cards: [
    {
      id: 'smuggler.deepen_the_salt',
      name: 'Deepen The Salt',
      sphere: 'matter',
      cost: 2,
      picture: 'generic.matter',
      effect: 'Thicken the salt at the top of each barrel by another hand, so that a spear goes in and comes out white.',
      won: 'Her probe came out white to the hilt, and she let the lid drop.',
      lost: 'The salt was deep, and he never found out, because he never reached her.',
    },
    {
      id: 'smuggler.steady_the_horse',
      name: 'Steady The Horse',
      sphere: 'life',
      cost: 1,
      picture: 'generic.vigor',
      effect: 'Calm the horse, which has learned to turn left at this bend.',
      won: 'The horse wanted the reeds and was talked out of it, and after that it was easier to go on.',
      lost: 'The horse went calm, and turned left anyway when he asked it to.',
    },
  ],
  told: {
    initiation: 'The fever is back, the captain who opens every barrel is at the barrier, and a widower is riding on {name}\'s cart.',
    success: '{name} drove the medicine up to the barrier and through it, with a man from the far village beside him.',
    failure: '{name} turned into the reeds a second time, and the widower walked to the barrier with a cask under his arm.',
  },
  onWon: [
    threadSeed(SMUGGLER_IN_THE_OPEN_ID, THREAD_AFTER_DELAY_TICKS, 'The captain at the barrier knows what is under the salt. She has fever in her own barracks again.'),
    threadBond('hale', true),
    { kind: 'reputation_tally', key: 'gold.positive', delta: 1 },
    threadEvent('{name} drove fever medicine through {cast:kerr}\'s barrier with {cast:hale} on the seat. Nobody on the far side waited this time.'),
  ],
  onLost: [
    threadSeed(SMUGGLER_IN_THE_OPEN_ID, THREAD_AFTER_DELAY_TICKS, 'The captain at the barrier kept one cask and has smelled what was in it.'),
    threadBond('hale', false),
    threadMark('debt', 'Turned into the reeds a second time and let a widower carry the cask'),
    threadEvent('{cast:hale} walked up to a checkpoint with a cask of contraband medicine. {name} watched from the reeds.'),
  ],
  wonEnding: {
    overview:
      'They were across by midnight. The far village drank the medicine at dawn, all of it, on time. ' +
      '{cast:kerr} has written his face down, with a second face beside it. That is the price, and he knew it when he picked up the reins. ' +
      '{cast:hale} did not say anything on the far bank. He unloaded the first barrel himself and carried it to the house next to his own.',
    changes: [
      personChange(
        'smuggler_barrier_won_hale', 'hale', 'unloaded the first barrel himself',
        '{cast:hale} unloaded the first barrel himself. He has seen what the crossing asks, from the seat.',
        'gain',
      ),
      personChange(
        'smuggler_barrier_won_kerr', 'kerr', 'written his face down',
        '{cast:kerr} has written his face down. She let him through, and she will not do it twice.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:kerr} took the cask from {cast:hale}, opened it, and smelled it. She kept the cask. She let the man go, since a first arrest is only a fine and he had nothing to pay it with. ' +
      'The rest crossed three days late, as before. ' +
      '{cast:hale} carried one cask further toward that village than {name} carried twelve.',
    changes: [
      personChange(
        'smuggler_barrier_lost_hale', 'hale', 'carried one cask',
        '{cast:hale} carried one cask to the barrier himself and lost it. He will not ride with {name} again.',
        'loss',
      ),
      hookChange(
        'smuggler_barrier_lost_reeds', 'The Reeds, Twice', 'three days late',
        'The medicine crossed three days late a second time. The far village has begun asking other river men what they would charge.',
        'loss',
      ),
    ],
  },
});

export const SMUGGLER_NO_TRIAL: UnifiedActionTemplate = threadScene({
  id: SMUGGLER_NO_TRIAL_ID,
  name: 'No Trial',
  reach: 'gold',
  difficulty: NO_TRIAL_DIFFICULTY,
  stakes: {
    goal: 'walk into the guardhouse and answer for the boy',
    risk: 'send the boy\'s fine by another hand',
    won: 'walked into the guardhouse and answered for the boy',
    lost: 'sent the boy\'s fine by another hand',
  },
  description: 'The headwoman\'s son has been taken at the barrier with a load. The captain will let him go if {name} comes in himself.',
  purposeLine: 'Walk in',
  cast: [kerr, greta],
  scene:
    '{cast:greta}\'s son took a load across by himself and smiled at the wrong moment. He learned the crossing from {name}, or learned from watching {name} that it looks easy. ' +
    '{cast:kerr} has him in the guardhouse with twelve barrels. A first arrest is a fine. But she has opened the barrels, and she has asked him whose road it is, and he is sixteen. ' +
    'She has sent word across the river, and {cast:greta} has brought it herself: the boy and the load go free the hour the man whose face she wrote down walks through her door. ' +
    'It would be {name}\'s third time in that room. There is no trial after a third. ' +
    '{cast:greta} has the fine in her apron. She does not ask him for anything. She only says how old the boy is.',
  won: '{name} walked up to the barrier in daylight with his hands open and gave the sentry his name. {cast:kerr} looked at him for a while and then told the boy to get his cart off her road.',
  lost: '{name} added his own silver to the fine and sent it up with a carter. {cast:kerr} took the fine, kept the barrels, and kept the boy another night to ask him the question again.',
  dealTags: ['presence', 'peril'],
  cards: [
    {
      id: 'smuggler.a_boy_at_sixteen',
      name: 'A Boy At Sixteen',
      sphere: 'time',
      cost: 2,
      picture: 'generic.memory',
      effect: 'Give him back his own first crossing: how old he was, and who would have come for him.',
      won: 'He remembered being sixteen on that road, and that nobody would have come. He went.',
      lost: 'He remembered being sixteen on that road, and that nobody would have come, and that he had managed.',
    },
    {
      id: 'smuggler.daylight',
      name: 'Daylight',
      sphere: 'energy',
      cost: 1,
      picture: 'generic.light',
      effect: 'Burn the mist off the river road, so that there is no way to walk it unseen.',
      won: 'The mist lifted and he was already on the road. He kept walking, since everyone had seen him anyway.',
      lost: 'The mist lifted. He stood in the last of the reeds and found he could not step out of them.',
    },
  ],
  told: {
    initiation: 'The captain at the barrier holds the headwoman\'s son, and will trade him for the smuggler who taught him the road.',
    success: '{name} walked into the guardhouse a third time, of his own will, to get the boy out of it.',
    failure: '{name} sent money to the barrier for the boy and did not go himself.',
  },
  onWon: [
    threadBond('greta', true),
    threadBond('kerr', true),
    { kind: 'reputation_tally', key: 'gold.positive', delta: 1 },
    threadEvent('{name} gave himself up at the barrier so that {cast:greta}\'s son and twelve barrels of medicine could cross.'),
  ],
  onLost: [
    threadBond('greta', false),
    threadMark('debt', 'Sent silver to the barrier in place of himself'),
    threadEvent('{cast:greta}\'s son was held at the barrier a second night. {name} paid toward the fine and stayed in the reeds.'),
  ],
  wonEnding: {
    overview:
      '{cast:kerr} did not hang him. She said the law gave her no trial to hold, which meant it gave her no sentence to pass either, and that she had fever in her own barracks. ' +
      'He is to bring the medicine through her barrier, by day, under his name, and a tenth of it stays on her side. If he misses a month she will remember the rest of the law. ' +
      'The boy drove home with all twelve barrels. {cast:greta} has not thanked him. She has put his name in the village book, with the thirty.',
    changes: [
      personChange(
        'smuggler_trial_won_kerr', 'kerr', 'has his name',
        '{cast:kerr} has his name and his word. She chose to have a use for him.',
        'mixed',
      ),
      personChange(
        'smuggler_trial_won_greta', 'greta', 'put his name in the village book',
        '{cast:greta} put his name in the village book. Her son is home, and the road no longer runs at night.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'On the second night the boy told her what she asked. He is sixteen. She let him go in the morning with a fine paid and no barrels. ' +
      '{cast:kerr} has the reeds, the salt trick and the hour now, in a boy\'s words. The crossing is finished for anyone. ' +
      '{name} was not caught a third time. There is nothing left on that road to be caught doing.',
    changes: [
      personChange(
        'smuggler_trial_lost_greta', 'greta', 'has her son back',
        '{cast:greta} has her son back and no medicine. She knows who was sent for, and what he sent.',
        'loss',
      ),
      hookChange(
        'smuggler_trial_lost_road', 'A Road The Captain Knows', 'in a boy\'s words',
        'The captain has the whole crossing in a boy\'s words. The far village will meet the next fever with nothing coming.',
        'loss',
      ),
    ],
  },
});

export const SMUGGLER_IN_THE_OPEN: UnifiedActionTemplate = threadScene({
  id: SMUGGLER_IN_THE_OPEN_ID,
  name: 'In The Open',
  reach: 'gold',
  difficulty: IN_THE_OPEN_DIFFICULTY,
  stakes: {
    goal: 'declare the medicine at the barrier by name',
    risk: 'keep to the reeds and the night road',
    won: 'declared the medicine at the barrier by name',
    lost: 'kept to the reeds and the night road',
  },
  description: 'The captain who opens every barrel knows what {name} carries under the salt. She has come to him with an offer.',
  purposeLine: 'Give her his name',
  cast: [kerr, hale],
  scene:
    '{cast:kerr} has come without her soldiers. She knows what is under the salt. She has known since the night of the grey-faced man on the far-village road, and {cast:hale} has told half the river what that road is for. ' +
    'She says she is tired of it. There is fever in her barracks too, and she is paid to stop contraband, not physic. ' +
    'She will pass his loads as garrison stores, in daylight, every time. In return he declares each one at the barrier under his own name, and a tenth of it stays on her side. ' +
    'No reeds. No three days. Also no night road, no smile, and his name in her book for as long as she keeps one. ' +
    'He has been two people on that road for seventeen years. She is asking him to be one of them.',
  won: '{name} told her his name. It was not the one on either of his arrest sheets. {cast:kerr} wrote it down and asked him to spell it.',
  lost: '{name} said he dealt in salt. {cast:kerr} said that was a pity, because salt she would have to go on opening.',
  dealTags: ['insight', 'social'],
  cards: [
    {
      id: 'smuggler.the_sum_again',
      name: 'The Sum Again',
      sphere: 'mind',
      cost: 1,
      picture: 'generic.focus',
      effect: 'Make him do the sum he knows so well with the three days taken out of it.',
      won: 'He did the sum without the three days in it. It came out to a number of people, and he knew some of their names.',
      lost: 'He did the sum without the three days in it. It came out right, and he did not trust a sum that easy.',
    },
    {
      id: 'smuggler.the_seat_beside_him',
      name: 'The Seat Beside Him',
      sphere: 'spirit',
      cost: 2,
      picture: 'generic.oath',
      effect: 'Let him feel the weight on the cart seat beside him, where the widower sat.',
      won: 'The seat beside him was heavy with someone who was not there. He answered her for both of them.',
      lost: 'The seat beside him was heavy. He shifted along it, away, until it was not.',
    },
  ],
  told: {
    initiation: 'The captain at the barrier has offered to pass {name}\'s medicine openly if he declares it under his own name.',
    success: '{name} gave the captain at the barrier his true name, and runs the medicine through it by day.',
    failure: '{name} told the captain at the barrier that he dealt in salt, and kept to the night road.',
  },
  onWon: [
    threadBond('kerr', true),
    threadBond('hale', true),
    { kind: 'reputation_tally', key: 'gold.positive', delta: 1 },
    threadEvent('{name} runs fever medicine through {cast:kerr}\'s barrier in daylight, declared, under his own name.'),
  ],
  onLost: [
    threadBond('kerr', false),
    threadMark('reputation_note', 'Turned down an open road for the medicine to keep his night one'),
    threadEvent('{cast:kerr} offered {name} an open road for the medicine. He told her he dealt in salt.'),
  ],
  wonEnding: {
    overview:
      'The first declared load went through at noon. A sentry helped him with the tailboard. It took a quarter of an hour and he did not know where to look. ' +
      'The far village gets its medicine the day it is sent for. Nobody over there counts days now. ' +
      '{cast:hale} met the cart on the far bank and asked what it had cost. {name} said a tenth, and a name. {cast:hale} said he had heard of worse prices.',
    changes: [
      personChange(
        'smuggler_open_won_kerr', 'kerr', 'has his name in her book',
        '{cast:kerr} has his name in her book, and a tenth of every load. She has stopped opening his barrels.',
        'gain',
      ),
      hookChange(
        'smuggler_open_won_road', 'A Road By Daylight', 'the day it is sent for',
        'The medicine arrives the day it is sent for. The road is only as safe as one captain\'s posting, and captains are moved.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      'He ran the next load at night, through the reeds, and it was three days late, and he was not caught. ' +
      '{cast:kerr} made the same offer to a river man from downstream, who took it before she had finished speaking. ' +
      'The far village buys from him now. {cast:hale} told {name} so himself. He said the new man is a worse driver, and has never been late.',
    changes: [
      personChange(
        'smuggler_open_lost_hale', 'hale', 'buys from the new man',
        '{cast:hale}\'s village buys from the new man. He came to say so to {name}\'s face.',
        'loss',
      ),
      hookChange(
        'smuggler_open_lost_reeds', 'Nobody Waiting', 'nobody on the far side',
        'He still knows the reeds better than any man alive. There is nobody on the far side waiting for what he brings through them.',
        'loss',
      ),
    ],
  },
});

export const FIRST_THREAD_SMUGGLER: readonly UnifiedActionTemplate[] = [
  SMUGGLER_HER_OWN_GARRISON,
  SMUGGLER_THE_BOY_ON_THE_CART,
  SMUGGLER_WHERE_HE_WAS,
  SMUGGLER_THE_BARRIER_AGAIN,
  SMUGGLER_NO_TRIAL,
  SMUGGLER_IN_THE_OPEN,
];
