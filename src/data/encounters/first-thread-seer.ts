/**
 * The Seer's own thread: who hears it, and when.
 *
 * Her opening scene (`CO-SEER`) has the stars saying frost in three nights with the
 * harvest half in, and the headman Gerrit asking her to keep her readings to herself
 * until after the feast. She stands up at the feast and says it (pole a), or she does
 * not say it there (pole b).
 *
 * - Said it: `tell_me_first` (Gerrit offers her a place at his table if her readings
 *   come to him before anyone), then `the_low_field` (the stars say the spring flood
 *   will take the field where the village means to build).
 * - Kept it from the feast: `whose_barley` (Hanne Brock, whose late barley the frost
 *   took, asks whether she knew), then `the_spring_fair` (another reading, and Gerrit
 *   asking again that she keep it until the fair is over).
 *
 * The half-measure (three trusted families told, and the rest caught by the frost) goes
 * the second way, so those scenes never say whom she told, only that the village was
 * not. Shape: `first-thread-shared.ts`.
 *
 * A season after either close: `not_sure` (said it: the stars half-say a hard winter, and
 * she can speak now, unsure, or wait until she is certain) and `the_pole_on_the_hill`
 * (kept it from the feast: Hanne Brock wants a signal pole on the hill that every roof can
 * read at once, with no headman in between).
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

export const SEER_TELL_ME_FIRST_ID = 'first.seer.tell_me_first';
export const SEER_THE_LOW_FIELD_ID = 'first.seer.the_low_field';
export const SEER_WHOSE_BARLEY_ID = 'first.seer.whose_barley';
export const SEER_THE_SPRING_FAIR_ID = 'first.seer.the_spring_fair';
export const SEER_NOT_SURE_ID = 'first.seer.not_sure';
export const SEER_THE_POLE_ON_THE_HILL_ID = 'first.seer.the_pole_on_the_hill';

/** Turning down the only friendly offer the village has made her. */
const TELL_ME_FIRST_DIFFICULTY = 0.5;
/** Saying a hard thing well, for once. */
const THE_LOW_FIELD_DIFFICULTY = 0.55;
/** Telling a woman what three nights' warning would have saved. */
const WHOSE_BARLEY_DIFFICULTY = 0.55;
/** Standing up where she sat down before. */
const THE_SPRING_FAIR_DIFFICULTY = 0.6;
/** Standing up to say "perhaps" when she has only ever been believed, late, for "certainly". */
const SEER_NOT_SURE_DIFFICULTY = 0.5;
/** Putting every reading where the whole valley will see it, including the wrong ones. */
const POLE_ON_THE_HILL_DIFFICULTY = 0.5;

const gerrit = threadPerson('gerrit', 'Gerrit', 'elder', 'the_headman');
const hanne = threadPerson('hanne', 'Hanne Brock', 'laborer', 'farmer_of_the_late_barley');

export const SEER_TELL_ME_FIRST: UnifiedActionTemplate = threadScene({
  id: SEER_TELL_ME_FIRST_ID,
  name: 'Tell Me First',
  reach: 'star',
  difficulty: TELL_ME_FIRST_DIFFICULTY,
  stakes: {
    goal: 'refuse to bring him her readings first',
    risk: 'agree to tell the headman before anyone',
    won: 'refused to bring him her readings first',
    lost: 'agreed to tell the headman before anyone',
  },
  description: 'The harvest is in, the frost came as {name} said, and nobody has thanked her. The headman has come with an offer.',
  purposeLine: 'The stars are everybody\'s',
  cast: [gerrit],
  scene:
    'The frost came on the third night, as {name} said at the feast. The harvest was in. Nobody has thanked her. She stopped the music, and villages remember that longer than they remember barley. ' +
    '{cast:gerrit}, the headman, has come up to her hut with a jug, which he has never done. He says that she was right and that he was wrong to ask her to wait. ' +
    'Then he says what he came to say. From now on she should bring her readings to him first. He will choose the moment, and the words. He is good at that, and she is not. In return there is a place for her at his table, and at the feasts, and nobody will mutter. ' +
    'She has eaten alone for nine years. It is, as far as she can tell, kindly meant.',
  won: '{name} poured him a cup from his own jug and told him no. She said that the stars were over every roof at once, and she would not be the one to make them arrive at his first. She said he was welcome to stand beside her when she spoke.',
  lost: '{name} said that it would be a relief to have somebody else choose the words. {cast:gerrit} clasped her hand. He said she would not regret it, and that she must come to dinner on Sunday.',
  dealTags: ['insight', 'social'],
  cards: [
    {
      id: 'seer.every_roof_at_once',
      name: 'Every Roof At Once',
      sphere: 'energy',
      cost: 1,
      picture: 'generic.light',
      effect: 'Clear the sky over the village as they talk, so that she can see the stars standing over every roof alike.',
      won: 'She looked out of the door at the stars over all the roofs, and the answer was up there.',
      lost: 'She looked out at the stars, and then at the one lit window that was his.',
    },
    {
      id: 'seer.nine_years_of_suppers',
      name: 'Nine Years Of Suppers',
      sphere: 'spirit',
      cost: 2,
      picture: 'generic.warmth',
      effect: 'Take the ache out of eating alone, for one evening, so that a seat at a table is only a seat.',
      won: 'For one evening she did not mind her own table, and could hear what his would cost.',
      lost: 'The ache eased, and came back at the word Sunday.',
    },
  ],
  told: {
    initiation: 'The headman has offered {name} a place at his table if she brings her star readings to him first.',
    success: '{name} refused to bring her readings to the headman before the rest of the village.',
    failure: '{name} agreed to tell the headman her readings before anyone else.',
  },
  onWon: [
    threadBond('gerrit', false),
    { kind: 'reputation_tally', key: 'star.positive', delta: 1 },
    threadSeed(SEER_THE_LOW_FIELD_ID, THREAD_CLOSE_DELAY_TICKS, 'Her readings still belong to the whole village at once. The village has voted to build its new barn in the low field.'),
    threadEvent('{name} turned down a place at {cast:gerrit}\'s table. Her readings go to the whole village or to nobody.'),
  ],
  onLost: [
    threadBond('gerrit', true),
    threadMark('mystical_contract', 'Has promised the headman her readings before anyone else hears them'),
    threadSeed(SEER_THE_LOW_FIELD_ID, THREAD_CLOSE_DELAY_TICKS, 'Her readings go to the headman first now. The village has voted to build its new barn in the low field, which is his.'),
    threadEvent('{name} dines at {cast:gerrit}\'s table on Sundays. He hears what the stars say before the village does.'),
  ],
  wonEnding: {
    overview:
      '{cast:gerrit} finished his cup. He said that she was a hard woman to do a kindness to. He left the jug, which she takes as a sign of something. ' +
      'She still eats alone. A few people have started nodding to her at the well, since the frost. Nobody has said why. ' +
      'The readings are still hers to give, to everybody, badly. She would like to learn to do it better. That is a different thing from letting him do it.',
    changes: [
      personChange(
        'seer_first_won_gerrit', 'gerrit', 'left the jug',
        '{cast:gerrit} left the jug. He was refused, and he has not stopped her speaking.',
        'mixed',
      ),
      hookChange(
        'seer_first_won_hers', 'Hers To Give', 'still hers to give',
        'The readings are still hers to give, to everybody at once. Nobody chooses the moment but her.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The dinners are pleasant. His wife is kind to her. People have stopped muttering. ' +
      'She has brought him two readings since. One he announced the next morning, well, as his own good sense. The other he has not mentioned to anyone. It concerned his cousin\'s mill. ' +
      'She does not know which readings the village is hearing. She is no longer the one who decides.',
    changes: [
      personChange(
        'seer_first_lost_gerrit', 'gerrit', 'has not mentioned to anyone',
        '{cast:gerrit} has one of her readings that he has not mentioned to anyone. He decides what the village hears.',
        'loss',
      ),
      hookChange(
        'seer_first_lost_mill', 'The Reading About The Mill', 'no longer the one who decides',
        'She is no longer the one who decides what the village hears. One reading has already stopped at his table.',
        'loss',
      ),
    ],
  },
});

export const SEER_THE_LOW_FIELD: UnifiedActionTemplate = threadScene({
  id: SEER_THE_LOW_FIELD_ID,
  name: 'The Low Field',
  reach: 'star',
  difficulty: THE_LOW_FIELD_DIFFICULTY,
  stakes: {
    goal: 'tell the village, and say it so they can hear it',
    risk: 'let the barn be built in the low field',
    won: 'told the village, and said it so they could hear it',
    lost: 'let the barn be built in the low field',
  },
  description: 'The village is about to build its new barn in the headman\'s low field. The stars say the spring flood will stand a man deep there.',
  purposeLine: 'Say it better this time',
  cast: [gerrit, hanne],
  scene:
    'The whole village has put money into a new barn. It is to stand in the low field, which is {cast:gerrit}\'s, and which he has given for it handsomely. The posts are cut. They raise it tomorrow, with a supper. ' +
    'The stars tonight say a wet spring, and a flood, and water standing a man deep in the low field by the equinox. ' +
    '{cast:hanne}, who farms the next strip, is setting out the supper tables and has seen {name} looking up. She says: not again. She says it quite kindly. ' +
    'The last time, {name} was right and nobody thanked her, and it was the way she said it. She has until morning to find another way of saying a thing that nobody wants.',
  won: '{name} went to {cast:gerrit} first, to his face, and told him she would say it at the supper and why, so that he should not hear it from the floor. Then she stood up when the tables were full and said it plainly, and said what the gift of the field had been worth, and where else a barn might stand dry.',
  lost: '{name} looked at the supper tables and at the cut posts. She thought of the music stopping. She went home. They raised the barn the next day, and it is a handsome one.',
  dealTags: ['presence', 'social'],
  cards: [
    {
      id: 'seer.a_softer_voice',
      name: 'A Softer Voice',
      sphere: 'spirit',
      cost: 1,
      picture: 'generic.blessing',
      effect: 'Take the edge out of her voice, the one that gets in when she has been right alone for too long.',
      won: 'It came out without the edge, and for once they heard the reading and not the seer.',
      lost: 'She could hear the edge coming, and would not risk it.',
    },
    {
      id: 'seer.high_ground',
      name: 'High Ground',
      sphere: 'mind',
      cost: 2,
      picture: 'generic.focus',
      effect: 'Show her the dry shoulder of ground above the lane, so that she has something to offer and not only something to take away.',
      won: 'She had a place to point to as well as a warning, and that changed how the warning landed.',
      lost: 'She saw the dry ground, and thought that somebody else would surely think of it.',
    },
  ],
  told: {
    initiation: 'The stars say the spring flood will take the low field where the village is about to raise its barn.',
    success: '{name} warned the village off the low field, told the headman first to his face, and offered dry ground.',
    failure: '{name} said nothing, and the village raised its barn in the low field.',
  },
  onWon: [
    threadSeed(SEER_NOT_SURE_ID, THREAD_AFTER_DELAY_TICKS, 'The autumn stars are not clear this year. They might be saying a long winter.'),
    threadBond('gerrit', true),
    threadBond('hanne', true),
    { kind: 'reputation_tally', key: 'star.positive', delta: 1 },
    threadEvent('{name} told the barn supper that the low field will flood. The posts have been carried up to the dry ground above the lane.'),
  ],
  onLost: [
    threadSeed(SEER_NOT_SURE_ID, THREAD_AFTER_DELAY_TICKS, 'The autumn stars are not clear this year. They might be saying a long winter.'),
    threadBond('hanne', false),
    threadMark('secret_knowledge', 'Knows the spring flood will take the new barn, and let it be raised'),
    threadEvent('The village raised its new barn in the low field. {name} was not at the supper.'),
  ],
  wonEnding: {
    overview:
      'There was a silence, as before. {cast:gerrit} broke it. He said that she had told him an hour ago, and that he had been thinking, and that the shoulder above the lane was his too. ' +
      'They moved the posts in the morning. The supper went ahead. Somebody kept a place for her at it. ' +
      '{cast:hanne} said afterwards that it was the first time she had heard {name} say a thing as though she were on the village\'s side. {name} said that she always had been. {cast:hanne} said: well, now it shows.',
    changes: [
      personChange(
        'seer_field_won_gerrit', 'gerrit', 'told him an hour ago',
        '{cast:gerrit} said in front of everyone that she had told him an hour ago. He stood up with her.',
        'gain',
      ),
      personChange(
        'seer_field_won_hanne', 'hanne', 'now shows',
        '{cast:hanne} says it now shows that she is on the village\'s side. Somebody kept a place for her at the supper.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The barn went up in a day. Everybody says it is the finest between here and the river. ' +
      'The water was in it by the equinox, a man deep, as the stars had said. The seed grain was on the lower floor. ' +
      '{cast:hanne} came up to the hut when the flood was at its height. She did not shout. She asked whether {name} had known, and {name} could not find a way to say no.',
    changes: [
      personChange(
        'seer_field_lost_hanne', 'hanne', 'got no answer',
        '{cast:hanne} asked whether {name} had known, and got no answer. She has told the village what that means.',
        'loss',
      ),
      hookChange(
        'seer_field_lost_grain', 'Seed Grain On The Lower Floor', 'a man deep',
        'The water was in the barn a man deep, with the seed grain on the lower floor. She was right once aloud and once in silence.',
        'loss',
      ),
    ],
  },
});

export const SEER_WHOSE_BARLEY: UnifiedActionTemplate = threadScene({
  id: SEER_WHOSE_BARLEY_ID,
  name: 'Whose Barley',
  reach: 'star',
  difficulty: WHOSE_BARLEY_DIFFICULTY,
  stakes: {
    goal: 'tell her she knew three nights before',
    risk: 'say the stars were not clear',
    won: 'told her she knew three nights before',
    lost: 'said the stars were not clear',
  },
  description: 'The frost took the late barley. One of the women who lost hers has come to ask {name} whether she saw it coming.',
  purposeLine: 'Tell her she knew',
  cast: [hanne],
  scene:
    'The frost came on the third night, as the stars had said, and the village had not been told at the feast. Some of the barley was in by then. {cast:hanne}\'s was not. ' +
    'She farms the late strip by the stream, alone since her husband, and it was a year\'s bread. She has walked up to {name}\'s hut with her hands still black from the spoiled ears. ' +
    'She does not accuse. She says that people are saying things: that the seer was at the feast, and looked up a good deal, and said nothing. She asks whether there was anything to say. ' +
    'There was. {name} had it three nights before. She had reasons for keeping it from the feast, and they seemed good ones under the lanterns.',
  won: '{name} told her: three nights. She had read it, and had been asked to keep it from the feast, and had kept it from the feast. She did not give the headman\'s name as an excuse. {cast:hanne} sat down on the step.',
  lost: '{name} said that the stars had been unsettled that week and nothing was certain. {cast:hanne} looked at her blackened hands. She said that the stars had seemed certain enough on the third night.',
  dealTags: ['presence', 'social'],
  cards: [
    {
      id: 'seer.black_ears',
      name: 'Black Ears',
      sphere: 'entropy',
      cost: 1,
      picture: 'generic.decay',
      effect: 'Put the smell of frosted barley in the hut, so that it cannot be talked round.',
      won: 'The hut smelled of the spoiled crop, and a careful answer would have been obscene in it.',
      lost: 'The hut smelled of the spoiled crop, and she wanted the woman gone.',
    },
    {
      id: 'seer.a_clear_night',
      name: 'A Clear Night',
      sphere: 'time',
      cost: 2,
      picture: 'generic.memory',
      effect: 'Bring back the night of the reading exactly: how sharp it was, and how sure she had been.',
      won: 'She remembered how plain it had been in the sky, and could not call it unsettled.',
      lost: 'She remembered how plain it had been, and that made it worse to admit.',
    },
  ],
  told: {
    initiation: 'A woman whose barley the frost took has asked {name} whether she saw it coming.',
    success: '{name} told a woman who lost her barley that she had known of the frost three nights before.',
    failure: '{name} told a woman who lost her barley that the stars had not been clear.',
  },
  onWon: [
    threadBond('hanne', true),
    { kind: 'reputation_tally', key: 'star.positive', delta: 1 },
    threadSeed(SEER_THE_SPRING_FAIR_ID, THREAD_CLOSE_DELAY_TICKS, 'One woman knows that the seer had the frost three nights early. The spring fair is coming, and the stars have something to say about it.'),
    threadEvent('{name} told {cast:hanne} that she read the frost three nights before it came.'),
  ],
  onLost: [
    threadBond('hanne', false),
    threadMark('concealed_action', 'Told a woman who lost her barley that the stars were unclear'),
    threadSeed(SEER_THE_SPRING_FAIR_ID, THREAD_CLOSE_DELAY_TICKS, 'The seer has said that the stars were unclear, and one woman does not believe her. The spring fair is coming, and the stars have something to say about it.'),
    threadEvent('{name} told {cast:hanne} that the frost could not have been read. {cast:hanne} has seen her read plainer things.'),
  ],
  wonEnding: {
    overview:
      '{cast:hanne} said nothing for a time. Then she said that she would rather have been made angry at a feast than polite at a burial, and a year\'s bread was a burial. ' +
      '{name} gave her what was in her own store, which was not much. {cast:hanne} took half and left half. ' +
      'She said: next time, say it. She said: I will stand next to you, if that is what it wants.',
    changes: [
      personChange(
        'seer_barley_won_hanne', 'hanne', 'I will stand next to you',
        '{cast:hanne} said: I will stand next to you. She lost a year\'s bread and was told the truth about it.',
        'gain',
      ),
      hookChange(
        'seer_barley_won_next', 'Next Time, Say It', 'next time, say it',
        'She said: next time, say it. One person in the village has asked to hear the readings, whatever they are.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:hanne} went down the hill. She will get through the winter on her sister\'s charity. ' +
      'She has told the village what the seer said: unsettled, nothing certain. The village has drawn its conclusion. Either she cannot read the stars, or she can and will not say. ' +
      'Neither is a reason to climb the hill and ask her anything.',
    changes: [
      personChange(
        'seer_barley_lost_hanne', 'hanne', 'on her sister\'s charity',
        '{cast:hanne} will get through the winter on her sister\'s charity. She was lied to on top of it, and knows.',
        'loss',
      ),
      hookChange(
        'seer_barley_lost_hill', 'No Reason To Climb The Hill', 'cannot read the stars',
        'The village thinks that either she cannot read the stars, or she can and will not say. Nobody asks her now.',
        'loss',
      ),
    ],
  },
});

export const SEER_THE_SPRING_FAIR: UnifiedActionTemplate = threadScene({
  id: SEER_THE_SPRING_FAIR_ID,
  name: 'The Spring Fair',
  reach: 'star',
  difficulty: THE_SPRING_FAIR_DIFFICULTY,
  stakes: {
    goal: 'stand up at the fair and say it aloud',
    risk: 'tell the headman and leave it with him',
    won: 'stood up at the fair and said it aloud',
    lost: 'told the headman and left it with him',
  },
  description: 'The stars say the river will be over the fairground in two nights. The headman has asked {name}, again, to keep it until the fair is done.',
  purposeLine: 'Stand up this time',
  cast: [gerrit, hanne],
  scene:
    'It is the spring fair, on the river meadow. Three villages have come, with stock. Tonight the stars say that the thaw is breaking in the hills, and that the river will be over the meadow in two nights. ' +
    '{cast:gerrit}, the headman, has seen her face. He has taken her aside, behind the ale tent. He asks her, as he asked in the autumn, to keep it until the fair is done. One more day. There is a great deal of money on that meadow. ' +
    '{cast:hanne} is at the edge of the crowd, watching the two of them talk. ' +
    'The fiddlers are tuning up. It is the autumn feast over again: the same request, the same man, and everybody in one place.',
  won: '{name} walked past him, climbed onto the auctioneer\'s block, and waited for the fiddles to stop. She said it once, plainly: two nights, the whole meadow. She said the stock should be on the high road by tomorrow dark.',
  lost: '{name} said that she would leave it with him, since he knew the fair. {cast:gerrit} thanked her, and squeezed her arm. He said he would see to it at the right moment.',
  dealTags: ['presence', 'peril'],
  cards: [
    {
      id: 'seer.still_the_fiddles',
      name: 'Still The Fiddles',
      sphere: 'force',
      cost: 1,
      picture: 'generic.crowd',
      effect: 'Snap a fiddle string at the moment she stands, so that the music stops without her having stopped it.',
      won: 'A string went, the tune fell apart, and there was a silence that was nobody\'s fault for her to speak into.',
      lost: 'A string went, and in the silence she heard how many people there were.',
    },
    {
      id: 'seer.water_in_the_grass',
      name: 'Water In The Grass',
      sphere: 'matter',
      cost: 2,
      picture: 'generic.matter',
      effect: 'Bring the river up through the turf at the meadow\'s low corner, enough to wet a boot.',
      won: 'Somebody\'s child came running with wet feet, and after that her words had a witness.',
      lost: 'The low corner was wet, and the stallholders there laid down planks and went on trading.',
    },
  ],
  told: {
    initiation: 'The stars say the river will flood the spring fair in two nights, and the headman has asked {name} to wait.',
    success: '{name} stood on the auctioneer\'s block at the spring fair and warned three villages of the flood.',
    failure: '{name} left the flood warning with the headman, to give when he judged best.',
  },
  onWon: [
    threadSeed(SEER_THE_POLE_ON_THE_HILL_ID, THREAD_AFTER_DELAY_TICKS, 'The farmer of the late barley has been thinking about how a reading gets from the hill to the roofs.'),
    threadBond('hanne', true),
    threadBond('gerrit', false),
    { kind: 'reputation_tally', key: 'star.positive', delta: 1 },
    threadEvent('{name} warned the spring fair from the auctioneer\'s block. The stock was on the high road before the river came over.'),
  ],
  onLost: [
    threadSeed(SEER_THE_POLE_ON_THE_HILL_ID, THREAD_AFTER_DELAY_TICKS, 'The farmer of the late barley has been thinking about how a reading gets from the hill to the roofs.'),
    threadBond('hanne', false),
    threadMark('debt', 'Left a flood warning with the headman, and he kept it until the fair was done'),
    threadEvent('{name} told {cast:gerrit} about the flood and nobody else. He kept it until the last day of the fair.'),
  ],
  wonEnding: {
    overview:
      'The fair broke up a day early, in a bad temper. {cast:gerrit} lost money, and so did a great many people, and they said so. ' +
      'The river came over the meadow on the second night, the whole of it, to the depth of a cart axle. There was nothing on it but trampled grass. ' +
      '{cast:hanne} was beside the block before {name} had finished speaking. Three villages now know that there is a woman on this hill who says it aloud.',
    changes: [
      personChange(
        'seer_fair_won_hanne', 'hanne', 'beside the block',
        '{cast:hanne} was beside the block before she had finished. She stood next to her, in front of three villages.',
        'gain',
      ),
      personChange(
        'seer_fair_won_gerrit', 'gerrit', 'lost money',
        '{cast:gerrit} lost money, and said so. He also has no drowned stock to answer for.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:gerrit} chose his moment. It was the evening of the last day, when the takings were in. He announced it very well. ' +
      'It was not quite enough time. Most of the stock got up to the high road. A drover from the far village lost eleven head in the dark, and a boy with them. ' +
      'The headman is thanked for his warning. {name} knows what a day was worth, and she was the one who handed it over.',
    changes: [
      personChange(
        'seer_fair_lost_gerrit', 'gerrit', 'thanked for his warning',
        '{cast:gerrit} is thanked for his warning. He chose the moment, and she let him.',
        'loss',
      ),
      hookChange(
        'seer_fair_lost_drover', 'Eleven Head, And A Boy', 'lost eleven head',
        'A drover lost eleven head in the dark, and a boy with them. She had the reading a day before anyone moved.',
        'loss',
      ),
    ],
  },
});

export const SEER_NOT_SURE: UnifiedActionTemplate = threadScene({
  id: SEER_NOT_SURE_ID,
  name: 'Not Sure',
  reach: 'star',
  difficulty: SEER_NOT_SURE_DIFFICULTY,
  stakes: {
    goal: 'tell the village now, and say she is not sure',
    risk: 'wait to speak until the stars are certain',
    won: 'told the village early, and said she was not sure',
    lost: 'waited to speak until the stars were certain',
  },
  description: 'The stars half-say a long winter. {name} has never told the village a reading she was not sure of.',
  purposeLine: 'Say it, unsure',
  cast: [gerrit, hanne],
  scene:
    'The stars are not clear this autumn. Three nights running they have half-said a long winter: snow before the solstice, and lying until the lambs. Half-said. On the fourth night there was cloud. ' +
    'If it is true, the village should be cutting bracken for bedding now, and salting down more than it likes to, and it has a fortnight to do it in. ' +
    'If she waits for a clear night she will be sure. That might be a week. It might be three. ' +
    '{name} has only ever stood up with a certainty. The village has seen what her certainties are worth, one way or the other. It has never heard her say perhaps. ' +
    '{cast:gerrit} and {cast:hanne} are both at the well. Either of them would do to begin with.',
  won: '{name} went down to the well and told them both: a long winter, perhaps. Three nights in four. She said she would not swear to it, and that a wasted week of cutting bracken was cheaper than the other thing. {cast:hanne} asked how many nights in four she usually had.',
  lost: '{name} waited for a clear sky. It came sixteen days later, and it said snow before the solstice, plainly. She went down and told them at once. The bracken was already black with frost.',
  dealTags: ['insight', 'social'],
  cards: [
    {
      id: 'seer.three_nights_in_four',
      name: 'Three Nights In Four',
      sphere: 'mind',
      cost: 1,
      picture: 'generic.focus',
      effect: 'Give her the plain odds in a form she can say aloud.',
      won: 'She found she could put it as a number: three in four. A number can be told to a farmer.',
      lost: 'She found she could put it as a number, and that the number was not four in four.',
    },
    {
      id: 'seer.lambs_in_snow',
      name: 'Lambs In Snow',
      sphere: 'time',
      cost: 2,
      picture: 'generic.decay',
      effect: 'Show her the lambing as it would be if the reading is true and nobody was told.',
      won: 'She saw lambs dropped onto snow with no bedding under them. She would sooner be laughed at.',
      lost: 'She saw lambs dropped onto snow, and told herself that she would know for certain long before then.',
    },
  ],
  told: {
    initiation: 'The stars have half-said a long winter, and {name} is not sure of it.',
    success: '{name} told the village that a long winter was likely, and that she was not certain.',
    failure: '{name} kept a likely long winter to herself until she was certain, and by then the frost had come.',
  },
  onWon: [
    threadBond('hanne', true),
    { kind: 'reputation_tally', key: 'star.positive', delta: 1 },
    threadEvent('{name} told the village a reading she was only three parts sure of. {cast:hanne} started cutting bracken that afternoon.'),
  ],
  onLost: [
    threadBond('hanne', false),
    threadMark('secret_knowledge', 'Sat on a likely hard winter for sixteen days, waiting to be sure'),
    threadEvent('{name} waited sixteen days for a clear sky before she told the village the winter would be long.'),
  ],
  wonEnding: {
    overview:
      'About half the village cut bracken on a perhaps, and half said they would wait and see. The snow came nine days before the solstice. ' +
      'The half that cut lent bedding to the half that had not, and were smug about it until the thaw. ' +
      '{cast:gerrit} has asked whether she could give the odds every time, since a man can plan on three in four. Nobody had told her that a reading could be useful before it was certain.',
    changes: [
      personChange(
        'seer_unsure_won_gerrit', 'gerrit', 'give the odds every time',
        '{cast:gerrit} has asked her to give the odds every time. He can plan on three in four.',
        'gain',
      ),
      hookChange(
        'seer_unsure_won_perhaps', 'Perhaps', 'cut bracken on a perhaps',
        'Half the village cut bracken on a perhaps, and was right to. She can say what she half-knows now, and be heard.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'She was certain, and she was right, and she said it the hour she knew. Nobody could fault any of that. ' +
      'The snow lay until the lambs. There was not enough bedding, and they lost one lamb in three. ' +
      '{cast:hanne} worked out the dates. She asked what the stars had looked like a fortnight earlier, and {name} told her. {cast:hanne} said she would have cut bracken on that.',
    changes: [
      personChange(
        'seer_unsure_lost_hanne', 'hanne', 'would have cut bracken on that',
        '{cast:hanne} would have cut bracken on that. She knows now that the seer holds a reading back until it is no use.',
        'loss',
      ),
      hookChange(
        'seer_unsure_lost_lambs', 'One Lamb In Three', 'one lamb in three',
        'The village lost one lamb in three for want of a fortnight\'s warning. She had the fortnight, and wanted to be sure.',
        'loss',
      ),
    ],
  },
});

export const SEER_THE_POLE_ON_THE_HILL: UnifiedActionTemplate = threadScene({
  id: SEER_THE_POLE_ON_THE_HILL_ID,
  name: 'The Pole On The Hill',
  reach: 'star',
  difficulty: POLE_ON_THE_HILL_DIFFICULTY,
  stakes: {
    goal: 'raise a signal on the hill that every roof can read',
    risk: 'go on carrying her readings down to the headman',
    won: 'raised a signal on the hill that every roof could read',
    lost: 'went on carrying her readings down to the headman',
  },
  description: 'A farmer wants {name} to fly her readings from a pole on the hill, where the whole valley sees them at once.',
  purposeLine: 'Raise the pole',
  cast: [hanne, gerrit],
  scene:
    '{cast:hanne} has carried a larch pole up the hill on her shoulder, and three rags: white, red and black. ' +
    'She has thought it out. White for frost within three nights. Red for the river. Black for wind. Run up at dusk, where all three villages can see it from their doors. ' +
    'No feast to interrupt. No headman to ask. Nobody choosing the moment. She says a reading ought to get to a roof the way weather does, all at once and to everyone. ' +
    '{cast:gerrit} has followed her up, out of breath. He says it will frighten people. He says there will be a white rag one night and no frost, and then where will they be. ' +
    'He is right about that. {name} has been wrong before. It has always been in private.',
  won: '{name} held the pole while {cast:hanne} tamped the earth. She ran up no rag that night, since the sky said nothing, and told {cast:gerrit} that an empty pole was a reading too.',
  lost: '{name} said that a rag could not explain itself, and that a reading wanted a person to carry it. {cast:hanne} said that the person had carried the last two to the wrong door. She took the pole back down.',
  dealTags: ['presence', 'craft'],
  cards: [
    {
      id: 'seer.every_door_at_dusk',
      name: 'Every Door At Dusk',
      sphere: 'energy',
      cost: 1,
      picture: 'generic.light',
      effect: 'Let her see the valley from the hill at dusk, with a face in every doorway looking up.',
      won: 'She saw every door in the valley with someone in it, looking at her hill. That was who the readings were for.',
      lost: 'She saw every door in the valley with someone in it, looking at her hill, and wanted to go indoors.',
    },
    {
      id: 'seer.the_wrong_rag',
      name: 'The Wrong Rag',
      sphere: 'time',
      cost: 2,
      picture: 'generic.luck',
      effect: 'Show her the morning after a white rag and no frost, and let her live through it once.',
      won: 'She saw the morning after a wrong rag. People grumbled, and brought their washing in, and looked up again the next dusk.',
      lost: 'She saw the morning after a wrong rag, and every face that would be turned up at her.',
    },
  ],
  told: {
    initiation: 'A farmer has carried a signal pole up to {name}\'s hill, so that her readings can be seen from every roof.',
    success: '{name} raised a signal pole on her hill, for frost, flood and wind, where three villages can see it.',
    failure: '{name} would not fly her readings from a pole, and went on taking them down to the headman.',
  },
  onWon: [
    threadBond('hanne', true),
    { kind: 'bond_change', withAgentId: '$cast:gerrit', sentimentDelta: THREAD_BOND_LOSS, trustDelta: 0 },
    { kind: 'reputation_tally', key: 'star.positive', delta: 1 },
    threadEvent('{name} and {cast:hanne} set a signal pole on the seer\'s hill. A white rag means frost within three nights.'),
  ],
  onLost: [
    threadBond('hanne', false),
    threadMark('reputation_note', 'Kept her readings for the headman\'s door'),
    threadEvent('{cast:hanne} carried a signal pole up the seer\'s hill and carried it down again.'),
  ],
  wonEnding: {
    overview:
      'The white rag has gone up four times and been wrong once. The morning after the wrong one, somebody left a cabbage at her door with a rude note, and looked up again at dusk all the same. ' +
      'Children in three villages know the colours. A reading reaches the furthest roof in the time it takes to look up. ' +
      '{cast:gerrit} was asked at the well what he thought of it. He said that it had taken a weight off him that he had not known he was carrying, and then looked annoyed at having said so.',
    changes: [
      personChange(
        'seer_pole_won_hanne', 'hanne', 'know the colours',
        '{cast:hanne} taught the valley children so that they know the colours. Her barley will not be caught a second time.',
        'gain',
      ),
      hookChange(
        'seer_pole_won_rag', 'A Rag At Dusk', 'wrong once',
        'The rag has been wrong once, in front of everyone, and the valley still looks up. Nobody stands between the stars and a roof now.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:hanne} put the pole up on her own strip. She runs up a white rag when her knee aches, which is right rather more than half the time. ' +
      'The far villages have started to watch the farmer\'s knee. ' +
      '{name} reads better than a knee. She takes it down the hill to {cast:gerrit}, as before, and he tells whom he thinks fit, when he thinks fit.',
    changes: [
      personChange(
        'seer_pole_lost_gerrit', 'gerrit', 'when he thinks fit',
        '{cast:gerrit} tells whom he thinks fit, when he thinks fit. He has her readings first, as he always wanted.',
        'loss',
      ),
      hookChange(
        'seer_pole_lost_knee', 'The Farmer\'s Knee', 'watch the farmer\'s knee',
        'Two villages watch the farmer\'s knee for frost. It is worse than the stars, and it is where they can see it.',
        'loss',
      ),
    ],
  },
});

export const FIRST_THREAD_SEER: readonly UnifiedActionTemplate[] = [
  SEER_TELL_ME_FIRST,
  SEER_THE_LOW_FIELD,
  SEER_WHOSE_BARLEY,
  SEER_THE_SPRING_FAIR,
  SEER_NOT_SURE,
  SEER_THE_POLE_ON_THE_HILL,
];
