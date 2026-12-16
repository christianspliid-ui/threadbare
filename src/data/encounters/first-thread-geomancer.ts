/**
 * The Geomancer's own thread: what is under the temple.
 *
 * His opening scene (`CO-GEOMANCER`) has three hundred people inside the old temple on
 * festival night and the footings shifting under his palm. The priests have twice told
 * him to keep away. He stops the festival at the door (pole a), or he runs for the
 * mason Bertil and they prop the cellar arches while the hymns go on (pole b).
 *
 * - Stopped it: `a_date_for_midsummer` (the priests send for him and want to hear the
 *   temple will be safe to open by midsummer), then `the_old_chamber` (digging out the
 *   footings uncovers what the temple was built on, and the priests want it filled).
 * - Shored it quietly: `what_the_timber_will_bear` (Bertil says the props are good for
 *   a season, and the priests still do not know), then `the_next_festival` (three
 *   hundred people again, and the same door).
 *
 * The half-measure (one priest told quietly, and a wall that cracked in front of
 * everyone) goes the first way: the town knows. Shape: `first-thread-shared.ts`.
 *
 * A season after either close: `nothing_but_footings` (stopped it: a woman from the hills,
 * Ysane Thorn, asks the priests about the spring under the temple, and the priest calls on
 * him to say there is none) and `bertils_bank` (shored it quietly: the river bank under the
 * mason's own house is going).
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

export const GEOMANCER_A_DATE_FOR_MIDSUMMER_ID = 'first.geomancer.a_date_for_midsummer';
export const GEOMANCER_THE_OLD_CHAMBER_ID = 'first.geomancer.the_old_chamber';
export const GEOMANCER_WHAT_THE_TIMBER_WILL_BEAR_ID = 'first.geomancer.what_the_timber_will_bear';
export const GEOMANCER_THE_NEXT_FESTIVAL_ID = 'first.geomancer.the_next_festival';
export const GEOMANCER_NOTHING_BUT_FOOTINGS_ID = 'first.geomancer.nothing_but_footings';
export const GEOMANCER_BERTILS_BANK_ID = 'first.geomancer.bertils_bank';

/** Refusing the priests the one word they sent for him to say. */
const A_DATE_FOR_MIDSUMMER_DIFFICULTY = 0.55;
/** Keeping open a thing the temple wants forgotten. */
const THE_OLD_CHAMBER_DIFFICULTY = 0.55;
/** Going to the priests who told him twice to keep away. */
const WHAT_THE_TIMBER_WILL_BEAR_DIFFICULTY = 0.6;
/** The same door, with nothing changed but him. */
const THE_NEXT_FESTIVAL_DIFFICULTY = 0.65;
/** Contradicting a priest, in his own temple, in front of the town. */
const NOTHING_BUT_FOOTINGS_DIFFICULTY = 0.55;
/** Telling a proud mason, to his face, that he has built on the wrong ground. */
const BERTILS_BANK_DIFFICULTY = 0.5;

const sorrel = threadPerson('sorrel', 'Aldwin Sorrel', 'priest', 'priest_who_warned_him_off');
const bertil = threadPerson('bertil', 'Bertil', 'laborer', 'the_mason');
const ysane = threadPerson('ysane', 'Ysane Thorn', 'elder', 'woman_from_the_hill_farms');

export const GEOMANCER_A_DATE_FOR_MIDSUMMER: UnifiedActionTemplate = threadScene({
  id: GEOMANCER_A_DATE_FOR_MIDSUMMER_ID,
  name: 'A Date For Midsummer',
  reach: 'stone',
  difficulty: A_DATE_FOR_MIDSUMMER_DIFFICULTY,
  stakes: {
    goal: 'tell the priests it stays shut until dug out',
    risk: 'give the priests the date they want',
    won: 'told the priests it stays shut until dug out',
    lost: 'gave the priests the date they wanted',
  },
  description: 'The priests have sent for {name} at last. They want to hear that the temple can open again by midsummer.',
  purposeLine: 'No date',
  cast: [sorrel],
  scene:
    'The priests have sent for {name}. It is {cast:sorrel} who receives him, the same priest who twice told him to keep away, and he has had a chair brought. ' +
    'He does not mention the festival night. He says the temple has been shut since then, and that midsummer is the great feast, and that the town expects it. A mason has pointed the crack. He would like {name} to walk the floor and say that it will serve. ' +
    '{name} has walked the square every night since. The footings have not stopped. A finger\'s width has become a finger and a half. ' +
    'The priests have never asked him for anything before. He has waited eleven years to be sent for. This is what he has been sent for to say.',
  won: '{name} told him that there would be no date. He said the footings were still moving, that pointing a crack was paint, and that nobody should stand on that floor until the cellar had been dug out and he had seen what was under it. {cast:sorrel} put down his cup.',
  lost: '{name} walked the floor with the priest watching, and felt it move, and said that with care it might serve for one feast. {cast:sorrel} thanked him, and had it written down that the geomancer had passed it.',
  dealTags: ['lore', 'presence'],
  cards: [
    {
      id: 'geomancer.a_finger_and_a_half',
      name: 'A Finger And A Half',
      sphere: 'matter',
      cost: 1,
      picture: 'generic.matter',
      effect: 'Let the floor shift under his boot, plainly, at the moment the priest asks.',
      won: 'The floor moved under him while the priest was still speaking, and there was nothing to weigh.',
      lost: 'The floor moved under him, and he told himself it was no worse than last night.',
    },
    {
      id: 'geomancer.eleven_years',
      name: 'Eleven Years',
      sphere: 'spirit',
      cost: 2,
      picture: 'generic.blessing',
      effect: 'Take the hunger to be wanted out of him for the length of one answer.',
      won: 'For one answer he did not care whether they ever sent for him again.',
      lost: 'He cared very much whether they sent for him again, and answered accordingly.',
    },
  ],
  told: {
    initiation: 'The priests have sent for {name} and asked him to say the temple can open by midsummer.',
    success: '{name} told the priests the temple must stay shut until its footings are dug out.',
    failure: '{name} told the priests the cracked temple might serve for the midsummer feast.',
  },
  onWon: [
    threadBond('sorrel', false),
    { kind: 'reputation_tally', key: 'stone.positive', delta: 1 },
    threadSeed(GEOMANCER_THE_OLD_CHAMBER_ID, THREAD_CLOSE_DELAY_TICKS, 'The temple is shut and the cellar is being dug out. The mason Bertil has broken through into something under the footings.'),
    threadEvent('{name} refused the priests a date. Midsummer will be kept in the square, and the temple cellar is to be dug out.'),
  ],
  onLost: [
    threadBond('sorrel', true),
    threadMark('concealed_action', 'Passed a floor for the midsummer feast that he felt move under him'),
    threadSeed(GEOMANCER_THE_OLD_CHAMBER_ID, THREAD_CLOSE_DELAY_TICKS, 'The temple is to open for midsummer on his word. The mason Bertil, pointing the crack, has broken through into something under the footings.'),
    threadEvent('It is written in the temple book that {name} passed the floor for midsummer.'),
  ],
  wonEnding: {
    overview:
      '{cast:sorrel} said that he would be blamed for it by the whole town, and that he hoped {name} was pleased. Midsummer will be kept in the square, under awnings. ' +
      'The priests have agreed to the digging, since they could hardly do otherwise with the crack in plain sight. They have agreed with bad grace. ' +
      '{name} was sent for, and said the thing they did not want. He finds that he would rather be right in the cellar than welcome upstairs.',
    changes: [
      personChange(
        'geomancer_date_won_sorrel', 'sorrel', 'blamed for it by the whole town',
        '{cast:sorrel} will be blamed for it by the whole town, and holds {name} to account for that. He has let the digging start.',
        'mixed',
      ),
      hookChange(
        'geomancer_date_won_square', 'Midsummer In The Square', 'kept in the square',
        'Midsummer will be kept in the square, under awnings. Nobody will stand on that floor until he has seen what is under it.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The temple opens for midsummer. It is written in the book that the geomancer walked the floor and passed it, with the date and the priest\'s hand as witness. ' +
      '{cast:sorrel} is cordial now. He nods to {name} in the street. ' +
      '{name} goes on walking the square at night with his palm on the paving. If the floor goes at the feast, it goes on his word.',
    changes: [
      personChange(
        'geomancer_date_lost_sorrel', 'sorrel', 'cordial now',
        '{cast:sorrel} is cordial now, and nods to him in the street. He has the geomancer\'s word in the temple book.',
        'mixed',
      ),
      hookChange(
        'geomancer_date_lost_word', 'On His Word', 'it goes on his word',
        'If the floor goes at the feast, it goes on his word. He felt it move and passed it.',
        'loss',
      ),
    ],
  },
});

export const GEOMANCER_THE_OLD_CHAMBER: UnifiedActionTemplate = threadScene({
  id: GEOMANCER_THE_OLD_CHAMBER_ID,
  name: 'The Old Chamber',
  reach: 'stone',
  difficulty: THE_OLD_CHAMBER_DIFFICULTY,
  stakes: {
    goal: 'shore the old chamber and leave it open',
    risk: 'fill it with rubble, as the priests ask',
    won: 'shored the old chamber and left it open',
    lost: 'filled it with rubble, as the priests asked',
  },
  description: 'Under the temple footings there is an older room, with a spring in it. The priests want it filled in and not spoken of.',
  purposeLine: 'Leave it open',
  cast: [bertil, sorrel],
  scene:
    '{cast:bertil} the mason has broken through under the north footing, into a room nobody knew was there. It is older than the temple by a long way. There is a basin cut in the floor, and a spring still running into it. ' +
    'That is why the footings move. The temple was set down on top of somebody else\'s holy place, and the water has been working at it for three hundred years. ' +
    '{cast:sorrel} has come down the ladder with a lamp, and looked, and gone very quiet. He wants it filled. Rubble and lime, by the end of the week, and the breach bricked, and nothing said. ' +
    'Rubble on a running spring will hold for a while. {name} can feel exactly how long. The right work is slower: lead the water out, shore the old vault, and leave a way down so that it can be watched.',
  won: '{name} told the priest that the spring would not be buried, since it could not be. He and {cast:bertil} cut a drain, and turned an arch under the footing, and left the old room standing with a stair down to it. It took until the frosts.',
  lost: '{name} had the rubble tipped. It was what the priests asked, and it stopped the floor moving within the week. {cast:bertil} bricked the breach and scratched the date in the mortar, as masons do.',
  dealTags: ['craft', 'lore'],
  cards: [
    {
      id: 'geomancer.follow_the_water',
      name: 'Follow The Water',
      sphere: 'matter',
      cost: 1,
      picture: 'generic.matter',
      effect: 'Show him, through his palm, the whole course of the spring: where it rises, and where it wants to go.',
      won: 'He felt where the water wanted to go, and it was easier to lead it there than to stop it.',
      lost: 'He felt where the water wanted to go, and that it would get there in the end through anything.',
    },
    {
      id: 'geomancer.older_than_the_hymns',
      name: 'Older Than The Hymns',
      sphere: 'time',
      cost: 2,
      picture: 'generic.memory',
      effect: 'Let him feel the age of the basin: the hands that cut it, and how long they came here.',
      won: 'He felt how long people had come down to that basin, and could not tip rubble on it.',
      lost: 'He felt the age of it, and it seemed to him no business of a man who reads footings.',
    },
  ],
  told: {
    initiation: 'An older holy place with a running spring has been found under the temple, and the priests want it filled in.',
    success: '{name} drained and shored the old chamber under the temple and left it open, against the priests\' wishes.',
    failure: '{name} filled the old chamber under the temple with rubble, as the priests asked.',
  },
  onWon: [
    threadSeed(GEOMANCER_NOTHING_BUT_FOOTINGS_ID, THREAD_AFTER_DELAY_TICKS, 'In the hill farms they still tell of a spring the temple was built over. Somebody there heard that the priests have been digging.'),
    threadBond('bertil', true),
    threadBond('sorrel', false),
    { kind: 'reputation_tally', key: 'stone.positive', delta: 1 },
    threadEvent('{name} and {cast:bertil} left the old chamber under the temple standing, with a drain and a stair. The footings have stopped moving.'),
  ],
  onLost: [
    threadSeed(GEOMANCER_NOTHING_BUT_FOOTINGS_ID, THREAD_AFTER_DELAY_TICKS, 'In the hill farms they still tell of a spring the temple was built over. Somebody there heard that the priests have been digging.'),
    threadBond('sorrel', true),
    threadMark('secret_knowledge', 'Knows there is a buried spring under the temple, still running into the rubble'),
    threadEvent('The room under the temple has been filled and bricked up. {cast:bertil} scratched the date in the mortar.'),
  ],
  wonEnding: {
    overview:
      'The footings have not moved since the drain was cut. {name} goes down the stair once a month and puts his palm on the old basin. It is quiet under his hand. ' +
      '{cast:sorrel} has not forgiven the stair. Somebody has been leaving flowers at the bottom of it, and it is not any of the priests. ' +
      '{cast:bertil} says it is the best arch he has turned. He says that he would not have known where to put it.',
    changes: [
      personChange(
        'geomancer_chamber_won_bertil', 'bertil', 'the best arch he has turned',
        '{cast:bertil} says it is the best arch he has turned. He will build wherever {name} puts his palm.',
        'gain',
      ),
      personChange(
        'geomancer_chamber_won_sorrel', 'sorrel', 'not forgiven the stair',
        '{cast:sorrel} has not forgiven the stair. His temple stands, on a thing he would rather nobody could visit.',
        'loss',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The floor is still. The priests are satisfied, and have paid. Nobody in the town knows that there was ever a room. ' +
      '{name} knows where the water is going. It is finding its way round the rubble, a little further each season, toward the south footing this time. ' +
      'He gives it twenty years. He has not told anybody the number. Nobody has asked him.',
    changes: [
      personChange(
        'geomancer_chamber_lost_sorrel', 'sorrel', 'satisfied, and have paid',
        '{cast:sorrel} and the priests are satisfied, and have paid. They think the matter is buried.',
        'mixed',
      ),
      hookChange(
        'geomancer_chamber_lost_twenty', 'Twenty Years', 'gives it twenty years',
        'He gives it twenty years before the south footing goes. The spring is still running, under the rubble, and only he knows.',
        'loss',
      ),
    ],
  },
});

export const GEOMANCER_WHAT_THE_TIMBER_WILL_BEAR: UnifiedActionTemplate = threadScene({
  id: GEOMANCER_WHAT_THE_TIMBER_WILL_BEAR_ID,
  name: 'What The Timber Will Bear',
  reach: 'stone',
  difficulty: WHAT_THE_TIMBER_WILL_BEAR_DIFFICULTY,
  stakes: {
    goal: 'go to the priests and say what is in the cellar',
    risk: 'wedge the props again by night',
    won: 'went to the priests and said what was in the cellar',
    lost: 'wedged the props again by night',
  },
  description: 'The timber that {name} and the mason set under the temple is only timber. The priests still do not know that it is there.',
  purposeLine: 'Tell them',
  cast: [bertil, sorrel],
  scene:
    '{cast:bertil} the mason has been down to the temple cellar again, by the coal hatch, with a lamp. He has come straight to {name} with sawdust on his sleeves. ' +
    'The props are holding. They are also green timber, cut in a hurry, and two of them have started to check. He gives them a season. It wants stone piers, and that is a month\'s work with the floor up. ' +
    'Nobody can take a temple floor up by night. The priests have to be told what was done on festival night under their feet, and what is still under their feet now. ' +
    'It would be {cast:sorrel} he had to tell: the priest who warned him off twice. Or there are wedges. Wedges can be driven by lamplight, and buy another month, and nobody need know.',
  won: '{name} went up the temple steps in daylight and asked for {cast:sorrel} by name. He told him all of it: the festival night, the timber, the two props that are checking. He said he had been wrong to do it in secret and right to do it.',
  lost: '{name} went down the coal hatch that night with {cast:bertil} and a bag of wedges. They drove them by lamplight, between the hymns of the evening office. The props stopped creaking.',
  dealTags: ['presence', 'craft'],
  cards: [
    {
      id: 'geomancer.a_prop_checks',
      name: 'A Prop Checks',
      sphere: 'entropy',
      cost: 1,
      picture: 'generic.decay',
      effect: 'Let him feel one of the props split along its grain, through the paving, as it happens.',
      won: 'He felt the timber split, far below, and knew that wedges were only a way of not being there when it went.',
      lost: 'He felt the timber split, and wanted a mallet in his hand more than he wanted a priest\'s ear.',
    },
    {
      id: 'geomancer.up_the_steps',
      name: 'Up The Steps',
      sphere: 'force',
      cost: 2,
      picture: 'generic.strength',
      effect: 'Carry him up the temple steps at a walk he cannot easily turn from.',
      won: 'His legs took the steps before his nerve could object, and at the top there was only the door.',
      lost: 'His legs took him to the foot of the steps and no further. The coal hatch is round the side.',
    },
  ],
  told: {
    initiation: 'The secret props under the temple are good for a season, and the priests still do not know of them.',
    success: '{name} told the priests what he and the mason did under their temple on festival night.',
    failure: '{name} wedged the secret props under the temple again by night and told nobody.',
  },
  onWon: [
    threadBond('sorrel', true),
    threadBond('bertil', true),
    { kind: 'reputation_tally', key: 'stone.positive', delta: 1 },
    threadSeed(GEOMANCER_THE_NEXT_FESTIVAL_ID, THREAD_CLOSE_DELAY_TICKS, 'The priests know what is in their cellar, and are arguing about what to do. The harvest festival will not wait for them.'),
    threadEvent('{name} told {cast:sorrel} about the timber under the temple floor. The priests have been down to look.'),
  ],
  onLost: [
    threadBond('bertil', false),
    threadMark('concealed_action', 'Keeps a temple standing on secret timber and has told nobody'),
    threadSeed(GEOMANCER_THE_NEXT_FESTIVAL_ID, THREAD_CLOSE_DELAY_TICKS, 'The props under the temple have been wedged a second time. The harvest festival will fill the floor above them.'),
    threadEvent('{name} and {cast:bertil} wedged the props under the temple by lamplight. Nobody upstairs knows.'),
  ],
  wonEnding: {
    overview:
      '{cast:sorrel} heard him out, and then went down the coal hatch himself in his robes to look. He came up grey with dust. ' +
      'He said that he had taken {name} for a coward or a crank, and that he was neither, and that he had been in the wrong twice. He said it stiffly. ' +
      'The priests are arguing about the cost of stone piers. They argue slowly. The timber goes on checking while they do.',
    changes: [
      personChange(
        'geomancer_timber_won_sorrel', 'sorrel', 'in the wrong twice',
        '{cast:sorrel} says he had been in the wrong twice. He listens now when {name} puts a hand on the paving.',
        'gain',
      ),
      hookChange(
        'geomancer_timber_won_piers', 'The Cost Of Stone Piers', 'arguing about the cost',
        'The priests are arguing about the cost of stone piers. They know what is under them, and the timber is still green.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The wedges bought a month, as wedges do. {cast:bertil} said, climbing out, that he would not go down there a third time. He has a wife. ' +
      'Nobody upstairs knows. The priests still do not send for {name}. ' +
      'He is the only person in the town who knows what the temple is standing on. He has arranged things so that he must go on being the only one.',
    changes: [
      personChange(
        'geomancer_timber_lost_bertil', 'bertil', 'would not go down there a third time',
        '{cast:bertil} would not go down there a third time. The next wedges, {name} drives alone.',
        'loss',
      ),
      hookChange(
        'geomancer_timber_lost_only', 'The Only One Who Knows', 'the only person in the town who knows',
        'He is the only person in the town who knows what the temple is standing on. The wedges bought a month.',
        'loss',
      ),
    ],
  },
});

export const GEOMANCER_THE_NEXT_FESTIVAL: UnifiedActionTemplate = threadScene({
  id: GEOMANCER_THE_NEXT_FESTIVAL_ID,
  name: 'The Next Festival',
  reach: 'stone',
  difficulty: THE_NEXT_FESTIVAL_DIFFICULTY,
  stakes: {
    goal: 'stand in the temple door and turn them back',
    risk: 'go under the floor and hope it holds again',
    won: 'stood in the temple door and turned them back',
    lost: 'went under the floor and hoped it held again',
  },
  description: 'It is the harvest festival. Three hundred people are walking up to the temple door, and the timber under the floor is still only timber.',
  purposeLine: 'The door, this time',
  cast: [sorrel, bertil],
  scene:
    'It is the night of the harvest festival, and the town is walking up to the old temple with lanterns. Three hundred, as before. ' +
    '{name} has his palm on the paving of the square. The timber is still down there. Tonight it is carrying it badly. He can feel one prop bowing. ' +
    '{cast:sorrel} is in the doorway in his festival robes, receiving people. {cast:bertil} is at {name}\'s elbow with a lamp and a mallet, looking at the coal hatch. ' +
    'It is the same night, come round again. In the spring he ran for the mason. He has thought about that door for half a year.',
  won: '{name} walked up the steps and stood in the temple door with his arms out. He said, to the whole square, that the floor was held up by timber he had put there himself in secret, and that it would not bear them tonight. He did not move until the square believed him.',
  lost: '{name} took the lamp and went down the coal hatch. He and {cast:bertil} drove wedges under the bowing prop while three hundred people sang over their heads, and he counted the verses.',
  dealTags: ['presence', 'peril'],
  cards: [
    {
      id: 'geomancer.a_voice_for_the_square',
      name: 'A Voice For The Square',
      sphere: 'force',
      cost: 1,
      picture: 'generic.crowd',
      effect: 'Carry his voice across the square, so that the back of the crowd hears what the front does.',
      won: 'His voice reached the last lantern, and the whole square stopped at once.',
      lost: 'His voice would have carried. He was already under the floor.',
    },
    {
      id: 'geomancer.let_them_feel_it',
      name: 'Let Them Feel It',
      sphere: 'matter',
      cost: 2,
      picture: 'generic.matter',
      effect: 'Send one shiver up through the temple steps, enough for a crowd to feel in its feet.',
      won: 'The steps shivered under the first families, and after that nobody needed persuading.',
      lost: 'The steps shivered, and the crowd took it for the drums.',
    },
  ],
  told: {
    initiation: 'The harvest festival is filling the temple, and one of the secret props under its floor is bowing.',
    success: '{name} stood in the temple door at the harvest festival and turned three hundred people back.',
    failure: '{name} went under the temple floor again while the harvest festival sang above him.',
  },
  onWon: [
    threadSeed(GEOMANCER_BERTILS_BANK_ID, THREAD_AFTER_DELAY_TICKS, 'The mason has been building himself a house by the river, on his own time. The bank there is clay over sand.'),
    threadBond('sorrel', true),
    threadBond('bertil', true),
    { kind: 'reputation_tally', key: 'stone.positive', delta: 1 },
    threadEvent('{name} stopped the harvest festival at the temple door and told the square what the floor stood on.'),
  ],
  onLost: [
    threadSeed(GEOMANCER_BERTILS_BANK_ID, THREAD_AFTER_DELAY_TICKS, 'The mason has been building himself a house by the river, on his own time. The bank there is clay over sand.'),
    threadBond('bertil', false),
    threadMark('debt', 'Let three hundred people sing on a floor he was wedging from below'),
    threadEvent('The harvest festival was kept in the temple. {name} and {cast:bertil} were under the floor with wedges throughout.'),
  ],
  wonEnding: {
    overview:
      'The festival was kept in the square, in the cold, and it was a poor one. The prop went a little before midnight. Everybody heard it go, from outside. ' +
      '{cast:sorrel} stood beside him on the steps for that. Afterwards he asked, in front of the other priests, what the temple needed and what it would cost. ' +
      'It was the same door. He had half a year to think about it, and that turned out to be long enough.',
    changes: [
      personChange(
        'geomancer_festival_won_sorrel', 'sorrel', 'what the temple needed',
        '{cast:sorrel} asked him, in front of the other priests, what the temple needed. The priests send for him now.',
        'gain',
      ),
      personChange(
        'geomancer_festival_won_bertil', 'bertil', 'Everybody heard it go',
        '{cast:bertil} was on the steps when the prop went. Everybody heard it go, and he was not under it.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'It held. He counted eleven hymns, and it held through all of them. Three hundred people went home pleased. ' +
      '{cast:bertil} threw his mallet into the corner of the cellar when the last of them had gone. He said that he had a wife and two children, and that this was the last time he would stand under that floor to spare {name} a conversation. ' +
      'There is a winter feast in ten weeks. The timber is a festival older.',
    changes: [
      personChange(
        'geomancer_festival_lost_bertil', 'bertil', 'the last time',
        '{cast:bertil} says this was the last time he will stand under that floor to spare him a conversation.',
        'loss',
      ),
      hookChange(
        'geomancer_festival_lost_winter', 'A Winter Feast In Ten Weeks', 'a festival older',
        'The timber is a festival older, and there is a winter feast in ten weeks. He has chosen the cellar twice.',
        'loss',
      ),
    ],
  },
});

export const GEOMANCER_NOTHING_BUT_FOOTINGS: UnifiedActionTemplate = threadScene({
  id: GEOMANCER_NOTHING_BUT_FOOTINGS_ID,
  name: 'Nothing But Footings',
  reach: 'stone',
  difficulty: NOTHING_BUT_FOOTINGS_DIFFICULTY,
  stakes: {
    goal: 'say before the town that the spring is there',
    risk: 'say there is nothing under the temple but footings',
    won: 'said before the town that the spring was there',
    lost: 'said there was nothing under the temple but footings',
  },
  description: 'A woman from the hills has asked the priests about the old spring under the temple. The priest has called on {name} to say there is none.',
  purposeLine: 'Say it is there',
  cast: [ysane, sorrel],
  scene:
    '{cast:ysane} has walked down from the hill farms with a jar. She is very old. Her people have a story of a spring in a stone basin, where children were brought to be named, before there was a temple on top of it. ' +
    'She has heard that the priests have been digging under the north footing. She has come to the temple steps, on a market day, to ask whether the water is still running, and whether she may fill her jar. ' +
    '{cast:sorrel} has answered her kindly, in front of a good many people. He says it is a pretty story. He says there is nothing under the temple but footings, and that the town\'s own geomancer, who has had his palm on every stone of the cellar, will tell her so. ' +
    'He has turned to {name}. So has the market. ' +
    '{name} knows exactly what is under the north footing. He can feel it from here.',
  won: '{name} said that there was a spring, and a basin, older than the temple by a long way, and that the water was running now. {cast:sorrel} closed his eyes. {cast:ysane} nodded, as if she had been told the time.',
  lost: '{name} said that he had found footings, and old workings, and damp, as one does. Every word was true. {cast:ysane} looked at him for a while, and then at the jar, and thanked the priest for his trouble.',
  dealTags: ['presence', 'lore'],
  cards: [
    {
      id: 'geomancer.water_under_the_steps',
      name: 'Water Under The Steps',
      sphere: 'matter',
      cost: 1,
      picture: 'generic.matter',
      effect: 'Bring the sound of the spring up through the temple steps, loud enough for him alone.',
      won: 'He could hear it under the steps, plain as a tap. It was absurd to stand on it and say it was not there.',
      lost: 'He could hear it under the steps, plain as a tap. Nobody else could. That made it easy.',
    },
    {
      id: 'geomancer.older_hands',
      name: 'Older Hands',
      sphere: 'time',
      cost: 2,
      picture: 'generic.memory',
      effect: 'Let him feel through his palm the hands that cut the basin, and how carefully.',
      won: 'He felt the cutting of the basin: slow, exact, done by someone who loved the place. He could not call that damp.',
      lost: 'He felt the cutting of the basin. They were three hundred years dead, he told himself, and the priest was standing next to him.',
    },
  ],
  told: {
    initiation: 'A woman from the hill farms has asked on the temple steps whether the old spring still runs, and the priest has called {name} to answer.',
    success: '{name} told the town, on the temple steps, that an older holy spring runs under the north footing.',
    failure: '{name} told a woman from the hills that he had found footings and damp under the temple, and no more.',
  },
  onWon: [
    threadBond('ysane', true),
    { kind: 'bond_change', withAgentId: '$cast:sorrel', sentimentDelta: THREAD_BOND_LOSS, trustDelta: THREAD_BOND_LOSS },
    { kind: 'reputation_tally', key: 'stone.positive', delta: 1 },
    threadEvent('{name} said on the temple steps that the temple stands on an older spring. {cast:ysane} of the hill farms had asked.'),
  ],
  onLost: [
    threadBond('ysane', false),
    threadMark('concealed_action', 'Told the town there was only damp under the temple'),
    threadEvent('{cast:ysane} walked down from the hill farms to ask after a spring. {name} told her there was damp under the temple, as one finds.'),
  ],
  wonEnding: {
    overview:
      'The priests held a chapter about it that lasted two days. In the end they could not unsay what the town had heard, and {cast:sorrel}, of all of them, argued that a temple which stands on a spring had better be on good terms with it. ' +
      'The hill people may come down on the first day of each month and fill their jars. They are civil to the priests and the priests are civil back. ' +
      '{cast:ysane} filled hers first. She told {name} the water tasted as her grandmother had said it would, which was of nothing at all.',
    changes: [
      personChange(
        'geomancer_footings_won_ysane', 'ysane', 'filled hers first',
        '{cast:ysane} filled hers first. The hill farms have their spring back one day a month, on his word.',
        'gain',
      ),
      personChange(
        'geomancer_footings_won_sorrel', 'sorrel', 'on good terms with it',
        '{cast:sorrel} argued that the temple had better be on good terms with it. He has not forgiven {name}, and he has changed his mind.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:ysane} went home with an empty jar. She was too old to make the walk a second time, and she did not. ' +
      '{cast:sorrel} thanked {name} afterwards, privately, for his discretion. He said the town was not ready. ' +
      'The water is still running. He can feel it under the square whenever he crosses. It is the one thing in the town that he knows for certain, and he has said in public that it is damp.',
    changes: [
      personChange(
        'geomancer_footings_lost_sorrel', 'sorrel', 'thanked him for his discretion',
        '{cast:sorrel} thanked him for his discretion. The priests know now that the geomancer will keep a thing quiet if he is asked in front of people.',
        'loss',
      ),
      hookChange(
        'geomancer_footings_lost_jar', 'An Empty Jar', 'an empty jar',
        'An old woman went home to the hills with an empty jar. Her people\'s story of the spring now ends with the town saying it was never there.',
        'loss',
      ),
    ],
  },
});

export const GEOMANCER_BERTILS_BANK: UnifiedActionTemplate = threadScene({
  id: GEOMANCER_BERTILS_BANK_ID,
  name: 'Bertil\'s Bank',
  reach: 'stone',
  difficulty: BERTILS_BANK_DIFFICULTY,
  stakes: {
    goal: 'tell the mason to his face that his bank is going',
    risk: 'shore the mason\'s bank quietly, at night',
    won: 'told the mason to his face that his bank was going',
    lost: 'shored the mason\'s bank quietly, at night',
  },
  description: 'The mason who propped the temple with {name} has built himself a house by the river. The bank under it is moving.',
  purposeLine: 'Tell him to his face',
  cast: [bertil],
  scene:
    '{cast:bertil} has built himself a house, at last, on a plot by the river that he got cheaply. It is good work. He laid every stone of it in the evenings, and his wife has hung the door. ' +
    '{name} walked past it this morning and stopped. The bank is clay over running sand. It has begun to go, a finger\'s width, at the upstream corner. One wet spring will take the corner, and then the wall. ' +
    'He knows what {cast:bertil} is like about his own work. He knows what the two of them have already been through under a floor. The man will not want to hear from him, of all people, that he chose bad ground. ' +
    'There is another way, and it is one {name} is practised at. A dozen stakes and a bag of wedges, driven at night from the river side, would hold that corner for a year or two. Nobody would have to be told anything.',
  won: '{name} knocked on the new door and said it straight: the upstream corner, clay over sand, a finger gone already. {cast:bertil} went red, and then went out with him in his shirtsleeves to look.',
  lost: '{name} came back after dark with stakes and a mallet wrapped in sacking. He drove them from the river side, between the hours when the dog barks. The corner stopped moving.',
  dealTags: ['insight', 'social'],
  cards: [
    {
      id: 'geomancer.the_door_she_hung',
      name: 'The Door She Hung',
      sphere: 'life',
      cost: 1,
      picture: 'generic.warmth',
      effect: 'Let him hear the children inside the house, through the new door, as he stands deciding.',
      won: 'He heard the two children laughing behind the door. He was not going to leave them over a thing only he knew about.',
      lost: 'He heard the two children laughing behind the door. He could not be the one to stop that.',
    },
    {
      id: 'geomancer.sand_running',
      name: 'Sand Running',
      sphere: 'entropy',
      cost: 2,
      picture: 'generic.decay',
      effect: 'Let him feel the sand under the clay move a whole spring\'s worth in one breath.',
      won: 'He felt a whole wet spring go through the bank at once, and where the corner ended up. Stakes would not have held it. He knocked.',
      lost: 'He felt a whole wet spring go through the bank at once. He thought: stakes, and more of them.',
    },
  ],
  told: {
    initiation: '{name} has felt the river bank moving under the house the mason built for himself.',
    success: '{name} told the mason to his face that the bank under his new house was going.',
    failure: '{name} staked the bank under the mason\'s house at night and told him nothing.',
  },
  onWon: [
    threadBond('bertil', true),
    { kind: 'reputation_tally', key: 'stone.positive', delta: 1 },
    threadEvent('{name} told {cast:bertil} the mason that his own house stood on a failing bank, and the two of them dug it out.'),
  ],
  onLost: [
    threadMark('concealed_action', 'Staked a friend\'s river bank at night and said nothing'),
    threadEvent('Somebody drove a dozen stakes into the river bank under {cast:bertil}\'s house at night. {name} has not mentioned it.'),
  ],
  wonEnding: {
    overview:
      '{cast:bertil} swore for a quarter of an hour, mostly at the man who sold him the plot. Then he asked what it wanted. ' +
      'They took the upstream corner down between them and carried the footing through the sand to gravel, on a pier, which {name} placed and {cast:bertil} built. It took a month of evenings. ' +
      '{cast:bertil} said that he would rather be told a hard thing at his own door than find a stranger\'s wedges under his floor. He said he had had enough of the second for one lifetime.',
    changes: [
      personChange(
        'geomancer_bank_won_bertil', 'bertil', 'rather be told a hard thing',
        '{cast:bertil} would rather be told a hard thing at his own door. His house stands on gravel, and he knows why.',
        'gain',
      ),
      hookChange(
        'geomancer_bank_won_knock', 'He Knocked', 'placed and',
        'A pier he placed and the mason built holds the corner. He has told someone to their face, once, before it was a matter of minutes.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The stakes held through the spring. In the summer {cast:bertil} found them, when the river dropped: a dozen, driven by someone who knew exactly where. ' +
      'He knew whose work it was. He did not come to say thank you. He came to ask how long {name} had known, and whether there was anything else under his family that he had not been told. ' +
      'There is a second weak place, further down the bank. {name} had been meaning to see to it.',
    changes: [
      personChange(
        'geomancer_bank_lost_bertil', 'bertil', 'found them',
        '{cast:bertil} found them when the river dropped. He does not want his house held up by a man who will not knock.',
        'loss',
      ),
      hookChange(
        'geomancer_bank_lost_second', 'A Second Weak Place', 'further down the bank',
        'There is a second weak place, further down the bank. He props things for people and does not tell them, and he cannot stop.',
        'loss',
      ),
    ],
  },
});

export const FIRST_THREAD_GEOMANCER: readonly UnifiedActionTemplate[] = [
  GEOMANCER_A_DATE_FOR_MIDSUMMER,
  GEOMANCER_THE_OLD_CHAMBER,
  GEOMANCER_WHAT_THE_TIMBER_WILL_BEAR,
  GEOMANCER_THE_NEXT_FESTIVAL,
  GEOMANCER_NOTHING_BUT_FOOTINGS,
  GEOMANCER_BERTILS_BANK,
];
