/**
 * The Scout's own thread: watching, and what it leaves undone.
 *
 * Her opening scene (`CO-SCOUT`) has her on a ridge above a warband on the fourth
 * night, both drinkers on watch and the horse lines unguarded. The general told her to
 * watch, count and come home. She cuts the lines alone (pole a), or rides back with
 * the count and his riders find the camp gone (pole b).
 *
 * - Cut the lines: `thank_her_or_hang_her` (the general's provost, Ivo Marrant, is sent
 *   to write down her account), then `watched` (a rider from that warband, Garrick
 *   Sloe, has lain on the ridge above her for three days).
 * - Rode back: `who_saw_them` (Brenna Ashdown, from the village the warband reached
 *   next, asks who saw it beforehand), then `the_fifth_night` (she finds the warband
 *   again, with nobody's orders).
 *
 * The half-measure (a dozen horses, and the warband knows it is watched) goes the
 * first way, so those scenes never say how many horses. Shape: `first-thread-shared.ts`.
 *
 * A season after either close: `the_valley_after` (cut the lines: she goes to the valley
 * the warband ate on foot, where Garrick Sloe's sister, Hild, is short of hands before the
 * snow) and `a_scout_of_her_own` (rode back: Brenna asks to be taught).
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

export const SCOUT_THANK_HER_OR_HANG_HER_ID = 'first.scout.thank_her_or_hang_her';
export const SCOUT_WATCHED_ID = 'first.scout.watched';
export const SCOUT_WHO_SAW_THEM_ID = 'first.scout.who_saw_them';
export const SCOUT_THE_FIFTH_NIGHT_ID = 'first.scout.the_fifth_night';
export const SCOUT_THE_VALLEY_AFTER_ID = 'first.scout.the_valley_after';
export const SCOUT_A_SCOUT_OF_HER_OWN_ID = 'first.scout.a_scout_of_her_own';

/** Saying a whole night aloud, in order, for a man with a pen. */
const THANK_OR_HANG_DIFFICULTY = 0.5;
/** Walking toward someone who has had her in bowshot for three days. */
const WATCHED_DIFFICULTY = 0.55;
/** Telling a survivor what she saw and rode away from. */
const WHO_SAW_THEM_DIFFICULTY = 0.5;
/** Going down a ridge alone toward sixty riders. */
const FIFTH_NIGHT_DIFFICULTY = 0.6;
/** Staying where she is seen, for weeks, with a rake in her hands. */
const VALLEY_AFTER_DIFFICULTY = 0.5;
/** Teaching someone the part the general told her never to do. */
const SCOUT_OF_HER_OWN_DIFFICULTY = 0.5;

const ivo = threadPerson('ivo', 'Ivo Marrant', 'commander', 'provost_of_the_general');
const garrick = threadPerson('garrick', 'Garrick Sloe', 'mercenary', 'rider_from_the_warband');
const brenna = threadPerson('brenna', 'Brenna Ashdown', 'civilian', 'survivor_of_the_village');
const hild = threadPerson('hild', 'Hild Sloe', 'civilian', 'farmer_in_the_valley');

export const SCOUT_THANK_HER_OR_HANG_HER: UnifiedActionTemplate = threadScene({
  id: SCOUT_THANK_HER_OR_HANG_HER_ID,
  name: 'Thank Her Or Hang Her',
  reach: 'iron',
  difficulty: THANK_OR_HANG_DIFFICULTY,
  stakes: {
    goal: 'account for the raid in her own words',
    risk: 'shrug and let the provost write it his way',
    won: 'accounted for the raid in her own words',
    lost: 'shrugged and let the provost write it his way',
  },
  description: 'The general told {name} to watch, count and come home. She cut the horse lines. His provost has come for her account.',
  purposeLine: 'Tell it in order',
  cast: [ivo],
  scene:
    'The general told {name} to watch, count and come home. She went down the ridge and cut the warband\'s horse lines. ' +
    'He has not decided what that was. If it was judgment, there is a commendation in it. If it was disobedience, there is a flogging and the loss of her horse. ' +
    '{cast:ivo} is his provost. He has been sent to hear her account and write it down, and the general will go by what is written. ' +
    'He wets his pen and waits. {name} has never explained herself to anyone. When people ask how she knows a thing, she shrugs.',
  won: '{name} told it in order: the fourth night, both drinkers on watch, the lines unguarded, what she weighed and why she went. It was the most {cast:ivo} had ever heard her say. He wrote for an hour.',
  lost: '{name} shrugged, and said the horses were loose and the general could see that for himself. {cast:ivo} wrote "declines to account for herself" and read it back to her.',
  dealTags: ['presence', 'insight'],
  cards: [
    {
      id: 'scout.the_fourth_night',
      name: 'The Fourth Night',
      sphere: 'time',
      cost: 2,
      picture: 'generic.memory',
      effect: 'Lay the fourth night out in her head hour by hour, so that she has only to read it off.',
      won: 'She had the night in front of her like a track in snow, and followed it aloud.',
      lost: 'She had the night in front of her, and it seemed too plain to need saying.',
    },
    {
      id: 'scout.still_her_shoulders',
      name: 'Still Her Shoulders',
      sphere: 'force',
      cost: 1,
      picture: 'generic.strength',
      effect: 'Hold her shoulders down, so that the shrug cannot come before the words do.',
      won: 'The shrug did not come, and something had to, so she spoke.',
      lost: 'Her shoulders stayed down. She looked out of the window in place of the shrug.',
    },
  ],
  told: {
    initiation: 'The general\'s provost has come to write down why {name} cut the horse lines against her orders.',
    success: '{name} gave the provost a full account of the night she cut the horse lines.',
    failure: '{name} would not account for herself, and the provost wrote that down.',
  },
  onWon: [
    threadBond('ivo', true),
    { kind: 'reputation_tally', key: 'iron.positive', delta: 1 },
    threadSeed(SCOUT_WATCHED_ID, THREAD_CLOSE_DELAY_TICKS, 'The warband whose horses she loosed knows it was watched. One of its riders is good at lying still.'),
    threadEvent('{cast:ivo} carried the general an hour\'s account of a night raid, in {name}\'s own words.'),
  ],
  onLost: [
    threadMark('reputation_note', 'Declined to account for herself to the general\'s provost'),
    threadSeed(SCOUT_WATCHED_ID, THREAD_CLOSE_DELAY_TICKS, 'The warband whose horses she loosed knows it was watched. One of its riders is good at lying still.'),
    threadEvent('{cast:ivo} wrote that {name} declined to account for the raid on the horse lines.'),
  ],
  wonEnding: {
    overview:
      '{cast:ivo} read it all back. He said it was the clearest account he had taken in ten years, and that it would annoy the general, who had hoped for something he could simply punish. ' +
      'There was no commendation and no flogging. The general sent one line: next time, send the count first. ' +
      '{cast:ivo} said that from that man it was nearly affection.',
    changes: [
      personChange(
        'scout_account_won_ivo', 'ivo', 'the clearest account',
        '{cast:ivo} has the clearest account he has taken in ten years. He knows now that she can talk when it matters.',
        'gain',
      ),
      hookChange(
        'scout_account_won_general', 'Next Time, The Count First', 'send the count first',
        'The general\'s only word was to send the count first next time. He expects a next time.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The general went by what was written. It was not a flogging. He took her horse, and put her to counting sacks in the baggage train for a month. ' +
      '{cast:ivo} said, not unkindly, that he had seen what she did to that warband and could not get one sentence of it onto the page. ' +
      'He said the army is run on what is on the page.',
    changes: [
      personChange(
        'scout_account_lost_ivo', 'ivo', 'could not get one sentence',
        '{cast:ivo} could not get one sentence of it onto the page. He wrote what he was given.',
        'loss',
      ),
      hookChange(
        'scout_account_lost_horse', 'A Scout Without A Horse', 'took her horse',
        'The general took her horse. On the roll she is a scout who disobeyed and would not say why.',
        'loss',
      ),
    ],
  },
});

export const SCOUT_WATCHED: UnifiedActionTemplate = threadScene({
  id: SCOUT_WATCHED_ID,
  name: 'Watched',
  reach: 'eye',
  difficulty: WATCHED_DIFFICULTY,
  stakes: {
    goal: 'climb the ridge and hear the man who watched her',
    risk: 'slip away before he can say it',
    won: 'climbed the ridge and heard the man who watched her',
    lost: 'slipped away before he could say it',
  },
  description: 'Someone has been lying on the high ground above {name} for three days, the way she would do it.',
  purposeLine: 'Go up to him',
  cast: [garrick],
  scene:
    'Somebody has been on the high ground above {name} for three days. She knows because it is how she would do it: no fire, nothing on the skyline, one place where the grass lies wrong. ' +
    'He is from the warband whose horses she cut loose. He has had her in bowshot the whole time and has not loosed. ' +
    'On the fourth morning {cast:garrick} stands up where she can see him, with his hands empty, and waits. ' +
    '{name} has never been the one looked at. Every part of her knows how to be gone before he takes a step.',
  won: '{name} walked up with her hands in sight. {cast:garrick} told her what a warband does when it has to go on foot: it eats where it stands. He named the valley, and the farm that was his sister\'s.',
  lost: '{name} was gone before he had finished standing. She is very good at it. {cast:garrick} called something down the slope after her, and she did not stay to hear what.',
  dealTags: ['insight', 'peril'],
  cards: [
    {
      id: 'scout.root_her_feet',
      name: 'Root Her Feet',
      sphere: 'matter',
      cost: 1,
      picture: 'generic.matter',
      effect: 'Hold her boots to the ground for the three breaths in which she would otherwise be gone.',
      won: 'Her feet stayed where they were for three breaths, and by then she had looked at his face.',
      lost: 'Her feet held for three breaths. On the fourth she went.',
    },
    {
      id: 'scout.his_three_days',
      name: 'His Three Days',
      sphere: 'mind',
      cost: 2,
      picture: 'generic.focus',
      effect: 'Let her feel his three days on the ridge as she felt her own: the cold, the stillness, and the reason for it.',
      won: 'She knew what three days of lying still cost, and that nobody pays it to say something small.',
      lost: 'She knew what three days of lying still cost, and that she herself had paid it to do harm.',
    },
  ],
  told: {
    initiation: 'A rider from the warband whose horses {name} cut loose has watched her for three days, and has stood up.',
    success: '{name} climbed the ridge to a rider of the warband, and heard what her raid cost a valley.',
    failure: '{name} slipped away from a rider of the warband before he could say what he had come to say.',
  },
  onWon: [
    threadSeed(SCOUT_THE_VALLEY_AFTER_ID, THREAD_AFTER_DELAY_TICKS, 'She knows which valley the warband ate when it had to walk. She has not seen it.'),
    threadBond('garrick', true),
    { kind: 'reputation_tally', key: 'eye.positive', delta: 1 },
    threadEvent('{name} let {cast:garrick} of the warband tell her to her face what loosing its horses did to the valley it was camped in.'),
  ],
  onLost: [
    threadSeed(SCOUT_THE_VALLEY_AFTER_ID, THREAD_AFTER_DELAY_TICKS, "A strip of a child's cloth came from somewhere. She can find anything."),
    threadBond('garrick', false),
    threadMark('debt', 'Would not hear what her raid cost from the man who came to tell her'),
    threadEvent('{cast:garrick} lay three days on a ridge to speak to {name}. She was gone before he opened his mouth.'),
  ],
  wonEnding: {
    overview:
      '{cast:garrick} was one of the two who drank through the watch that night. He said so. He has not had a drink since. ' +
      'He did not want anything from her. He said he had wanted the person who watched them to know what happened after she stopped watching. ' +
      'Then he went back down the far side of the ridge. {name} noticed that she could have followed him without being seen, and that she did not want to.',
    changes: [
      personChange(
        'scout_watched_won_garrick', 'garrick', 'drank through the watch',
        '{cast:garrick} drank through the watch on the night she came down the ridge. He has told her what followed.',
        'mixed',
      ),
      hookChange(
        'scout_watched_won_valley', 'What Happened After', 'after she stopped watching',
        '{name} knows what happened after she stopped watching. She has started to stay and see what follows a thing.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'She circled wide and came back at dusk to the place where he had lain. He was good. There was almost nothing: flattened grass, and a strip of cloth tied to a thorn where she would find it. ' +
      'It was a child\'s. She does not know whose, or what it means, and there is nobody left on the ridge to ask.',
    changes: [
      personChange(
        'scout_watched_lost_garrick', 'garrick', 'tied to a thorn',
        '{cast:garrick} left a strip of a child\'s cloth tied to a thorn. He will not lie three days on a ridge for her again.',
        'loss',
      ),
      hookChange(
        'scout_watched_lost_cloth', 'A Strip Of Cloth', 'does not know',
        'She carries a strip of cloth and does not know what it means. It is the first thing she has seen and could not read.',
        'loss',
      ),
    ],
  },
});

export const SCOUT_WHO_SAW_THEM: UnifiedActionTemplate = threadScene({
  id: SCOUT_WHO_SAW_THEM_ID,
  name: 'Who Saw Them',
  reach: 'heart',
  difficulty: WHO_SAW_THEM_DIFFICULTY,
  stakes: {
    goal: 'tell her what she saw and what she left',
    risk: 'tell her that a scout counts and does not decide',
    won: 'told her what she saw and what she left',
    lost: 'told her that a scout counts and does not decide',
  },
  description: 'The warband {name} counted reached a village before the general\'s riders reached it. A woman from that village wants to know who saw it first.',
  purposeLine: 'Tell her what she saw',
  cast: [brenna],
  scene:
    'The warband {name} counted from the ridge was gone when the general\'s riders got there. Nine days later it came down on a village at a river ford. ' +
    '{cast:brenna} lived there. She has walked to the army to find out one thing: whether anybody saw that warband beforehand, close enough to count it. ' +
    'The sergeants have sent her to {name}. ' +
    'She does not shout. She asks who saw them, and how close, and for how long.',
  won: '{name} told her: sixty horses, two drunk sentries, the lines unguarded on the fourth night, and that she rode away to report it, as ordered. {cast:brenna} asked how long it would have taken. {name} said until dawn.',
  lost: '{name} said that a scout counts and the general decides. {cast:brenna} said she had not asked who decided. She had asked who saw.',
  dealTags: ['presence', 'social'],
  cards: [
    {
      id: 'scout.the_unguarded_lines',
      name: 'The Unguarded Lines',
      sphere: 'time',
      cost: 2,
      picture: 'generic.memory',
      effect: 'Show her the horse lines again as they were below the ridge that night, with nobody near them.',
      won: 'She saw the lines again, and the knife on her own belt, and said so.',
      lost: 'She saw the lines again, and the general\'s face, and spoke of orders.',
    },
    {
      id: 'scout.hold_her_gaze',
      name: 'Hold Her Gaze',
      sphere: 'spirit',
      cost: 1,
      picture: 'generic.oath',
      effect: 'Keep her eyes on the woman in front of her, and off the middle distance where she usually looks.',
      won: 'She looked at the woman and not past her, and it was harder to give half an answer.',
      lost: 'She looked at the woman for a breath, and then at the hills, as she always has.',
    },
  ],
  told: {
    initiation: 'A woman from a village the warband destroyed has asked {name} who saw it coming.',
    success: '{name} told a survivor that she saw the warband\'s horses unguarded and rode away to report them.',
    failure: '{name} told a survivor that a scout counts and does not decide.',
  },
  onWon: [
    threadBond('brenna', true),
    threadSeed(SCOUT_THE_FIFTH_NIGHT_ID, THREAD_CLOSE_DELAY_TICKS, 'A woman from the ford knows who watched the warband for three days. She has asked where it went next.'),
    threadEvent('{cast:brenna}, whose village the warband burned, has heard from {name} what could have been done about it in one night.'),
  ],
  onLost: [
    threadMark('debt', 'Told a survivor that scouts count and do not decide'),
    threadSeed(SCOUT_THE_FIFTH_NIGHT_ID, THREAD_CLOSE_DELAY_TICKS, 'A woman from the ford was told that scouts do not decide. She has not gone home. There is no home.'),
    threadEvent('{cast:brenna} walked to the army to ask who saw the warband. {name} told her that scouts only count.'),
  ],
  wonEnding: {
    overview:
      '{cast:brenna} was quiet for a while. Then she said that she did not know what she would have done either, alone, against sixty. ' +
      'She said she had needed it to be a person who chose, and not nobody. ' +
      'She asked whether {name} could find that warband again. {name} said she could find anything.',
    changes: [
      personChange(
        'scout_saw_won_brenna', 'brenna', 'a person who chose',
        '{cast:brenna} knows it was a person who chose, and which person. She has asked where the warband went.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:brenna} did not go home. There is nothing at the ford to go home to. She has taken work with the army\'s washerwomen, where she can see the scouts ride in. ' +
      'She watches {name} come and go. She does it openly, without any skill, and {name} cannot make herself stop noticing.',
    changes: [
      personChange(
        'scout_saw_lost_brenna', 'brenna', 'watches',
        '{cast:brenna} watches {name} come and go from the washing lines. She was given no answer and has not left.',
        'loss',
      ),
      hookChange(
        'scout_saw_lost_ford', 'The Ford', 'nothing at the ford',
        'There is nothing at the ford now. The count {name} carried home was right to the horse.',
        'loss',
      ),
    ],
  },
});

export const SCOUT_THE_FIFTH_NIGHT: UnifiedActionTemplate = threadScene({
  id: SCOUT_THE_FIFTH_NIGHT_ID,
  name: 'The Fifth Night',
  reach: 'eye',
  difficulty: FIFTH_NIGHT_DIFFICULTY,
  stakes: {
    goal: 'go down and cut the horse lines this time',
    risk: 'count them exactly and ride for the general',
    won: 'went down and cut the horse lines this time',
    lost: 'counted them exactly and rode for the general',
  },
  description: '{name} has found the warband again, with nobody\'s orders. The horse lines are below her, and the woman from the ford is beside her.',
  purposeLine: 'Go down the ridge',
  cast: [brenna],
  scene:
    '{name} has found the warband again. Nobody sent her. It is camped in a dry valley, and she has lain above it for four nights. ' +
    'The watch is kept the way it was kept before, and tonight it is kept badly. The horse lines are below her. The general is two days\' ride away. ' +
    '{cast:brenna} is lying in the grass beside her. She would not be left behind, and she has learned in four days to keep still. ' +
    'She has not asked {name} for anything. She is looking at the horse lines.',
  won: '{name} went down on her belly and cut the lines from the far end. By dawn the horses were across two valleys. She came back up and found that {cast:brenna} had not moved, and was crying without any sound.',
  lost: '{name} counted them again, exactly, and rode. Two days there, two days back with the general\'s riders. The valley was empty. {cast:brenna} had stayed to see which way they went, and she pointed.',
  dealTags: ['finesse', 'peril'],
  cards: [
    {
      id: 'scout.deepen_their_sleep',
      name: 'Deepen Their Sleep',
      sphere: 'entropy',
      cost: 2,
      picture: 'generic.dark',
      effect: 'Lay a heavier sleep over the camp, so that one turned stone does not wake sixty riders.',
      won: 'A stone turned under her hand and rolled, and nobody in the camp so much as shifted.',
      lost: 'The camp slept like the dead. She lay and listened to it, and stayed where she was.',
    },
    {
      id: 'scout.move_her_hand',
      name: 'Move Her Hand',
      sphere: 'force',
      cost: 1,
      picture: 'generic.blade',
      effect: 'Put her hand on her knife before she has finished counting.',
      won: 'Her hand was on the knife at forty-one, and she never got to forty-two.',
      lost: 'Her hand was on the knife. She finished the count with it there.',
    },
  ],
  told: {
    initiation: '{name} has found the warband again by herself, with its horse lines unguarded below her.',
    success: '{name} went down the ridge alone and scattered the warband\'s horses.',
    failure: '{name} counted the warband a second time and rode for the general, and it was gone when he came.',
  },
  onWon: [
    threadSeed(SCOUT_A_SCOUT_OF_HER_OWN_ID, THREAD_AFTER_DELAY_TICKS, 'The woman from the ford has learned to lie still. She wants the rest of it.'),
    threadBond('brenna', true),
    { kind: 'reputation_tally', key: 'iron.positive', delta: 1 },
    threadEvent('{name} cut a warband\'s horse lines alone, at night, with nobody\'s orders. {cast:brenna} of the ford watched from the ridge.'),
  ],
  onLost: [
    threadSeed(SCOUT_A_SCOUT_OF_HER_OWN_ID, THREAD_AFTER_DELAY_TICKS, 'The woman from the ford has learned to lie still. She wants the rest of it.'),
    threadBond('brenna', false),
    threadMark('debt', 'Counted the warband a second time and let it go a second time'),
    threadEvent('{name} brought the general an exact count of a warband that was gone when his riders arrived, for the second time.'),
  ],
  wonEnding: {
    overview:
      'A warband on foot is slow and loud, and the general\'s riders found this one inside the week. ' +
      '{name} has no orders that cover what she did. She has not been thanked and has not been hanged. ' +
      '{cast:brenna} said one thing on the way back: that it took until dawn, as {name} had said it would.',
    changes: [
      personChange(
        'scout_fifth_won_brenna', 'brenna', 'watched from the ridge',
        '{cast:brenna} watched from the ridge while it was done. She has stopped looking at {name} the way she did.',
        'gain',
      ),
      hookChange(
        'scout_fifth_won_scout', 'A Scout Who Went Down', 'no orders that cover',
        '{name} has no orders that cover what she did. The army has a scout who does more than count, and does not know what to do with her.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The count was right, to the horse. The general said so. He said she was the best eyes he had. ' +
      '{cast:brenna} heard him say it. She told {name} afterwards that there is a village in the direction she pointed, and that it has a ford too. ' +
      'Then she went back to the washing lines.',
    changes: [
      personChange(
        'scout_fifth_lost_brenna', 'brenna', 'went back to the washing lines',
        '{cast:brenna} went back to the washing lines. She lay four nights on a ridge to see the same thing happen twice.',
        'loss',
      ),
      hookChange(
        'scout_fifth_lost_village', 'Another Ford', 'a village in the direction',
        'There is a village in the direction the warband went. {name} knows its number and its watch, and which way it is walking.',
        'loss',
      ),
    ],
  },
});

export const SCOUT_THE_VALLEY_AFTER: UnifiedActionTemplate = threadScene({
  id: SCOUT_THE_VALLEY_AFTER_ID,
  name: 'The Valley After',
  reach: 'heart',
  difficulty: VALLEY_AFTER_DIFFICULTY,
  stakes: {
    goal: 'stay in the valley until the roots are in',
    risk: 'count what the valley lost and ride on',
    won: 'stayed in the valley until the roots were in',
    lost: 'counted what the valley lost and rode on',
  },
  description: '{name} has gone to see the valley a warband ate when she left it without horses.',
  purposeLine: 'Stay and work',
  cast: [hild, garrick],
  scene:
    '{name} knows which valley it was now. The rider from the warband told her, or she found it the slow way, from a strip of cloth and a month of asking. ' +
    'A warband with no horses cannot ride to its food, so it stayed and ate this place to the fences. ' +
    '{cast:hild} farms the top of the valley. She is {cast:garrick}\'s sister. She has two children, one cow that was hidden in a gully, and a field of late roots that must be lifted before the ground freezes. ' +
    'She takes {name} for a traveller and asks whether she can dig. ' +
    '{name} could have the whole valley counted by noon: the burned ricks, the empty byres, the graves. She has never stayed anywhere long enough to be asked a second question.',
  won: '{name} got down, hobbled her horse and took the fork. She was bad at it for two days. On the third {cast:hild} stopped telling her how.',
  lost: '{name} rode the valley end to end and had it exact by noon. She left the count with {cast:hild}, written fair, and was over the ridge by dark.',
  dealTags: ['presence', 'social'],
  cards: [
    {
      id: 'scout.frost_by_morning',
      name: 'Frost By Morning',
      sphere: 'entropy',
      cost: 1,
      picture: 'generic.decay',
      effect: 'Let her feel in the ground under her boots how few days the roots have left.',
      won: 'She felt the cold coming up through her soles and knew to the day how long the field had.',
      lost: 'She felt the cold coming up through her soles. It was one more thing she noted.',
    },
    {
      id: 'scout.eyes_that_stay',
      name: 'Eyes That Stay',
      sphere: 'life',
      cost: 2,
      picture: 'generic.warmth',
      effect: 'Hold her eyes on the smaller child for as long as she would hold them on a sentry.',
      won: 'She watched the child for a full minute, the way she watches a sentry, and saw how thin her wrists were.',
      lost: 'She watched the child for a full minute and learned her height, her gait and which leg she favoured.',
    },
  ],
  told: {
    initiation: '{name} has ridden into the valley a warband ate after she cut its horses loose.',
    success: '{name} stayed in the valley and dug roots until the field was in.',
    failure: '{name} counted what the valley had lost, to the last byre, and rode on.',
  },
  onWon: [
    threadBond('hild', true),
    threadBond('garrick', true),
    { kind: 'reputation_tally', key: 'heart.positive', delta: 1 },
    threadEvent('{name} spent three weeks lifting roots on {cast:hild}\'s farm, in the valley her raid left a warband to eat.'),
  ],
  onLost: [
    threadBond('hild', false),
    threadMark('debt', 'Counted a ruined valley exactly and left it as she found it'),
    threadEvent('{name} left {cast:hild} an exact count of everything her valley lost, and nothing else.'),
  ],
  wonEnding: {
    overview:
      'The roots were in the clamp two days before the frost. {name} told {cast:hild} on the last evening who had cut the horse lines. ' +
      '{cast:hild} said she had worked that out in the first week, from the way {name} never once had her back to the ridge. ' +
      'She said her brother had spoken of the watcher. She gave {name} a sack of roots for the road and told her to come back for the lambing.',
    changes: [
      personChange(
        'scout_valley_won_hild', 'hild', 'told her to come back for the lambing',
        '{cast:hild} told her to come back for the lambing. She knew who {name} was before she was told.',
        'gain',
      ),
      hookChange(
        'scout_valley_won_stayed', 'Somewhere She Stayed', 'stayed three weeks',
        '{name} stayed three weeks in one place, in plain sight. There is a farm now that expects her.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'It is a very good count. Eleven ricks, four byres, nine graves, two of them short. {cast:hild} cannot read. ' +
      'She had the smith\'s boy read it to her, and then she used the paper to start the fire, because it was dry. ' +
      'Half the roots froze in the ground. {name} saw exactly what her night on the ridge had cost and it did not occur to her to pick up a fork.',
    changes: [
      personChange(
        'scout_valley_lost_hild', 'hild', 'lost half her roots',
        '{cast:hild} lost half her roots to the frost. A rider counted her farm for her and rode away.',
        'loss',
      ),
      hookChange(
        'scout_valley_lost_count', 'Nine Graves, Two Short', 'two of them short',
        '{name} knows the valley has nine graves, two of them short. It is in her head with every other count, and will not come out.',
        'loss',
      ),
    ],
  },
});

export const SCOUT_A_SCOUT_OF_HER_OWN: UnifiedActionTemplate = threadScene({
  id: SCOUT_A_SCOUT_OF_HER_OWN_ID,
  name: 'A Scout Of Her Own',
  reach: 'eye',
  difficulty: SCOUT_OF_HER_OWN_DIFFICULTY,
  stakes: {
    goal: 'teach the woman from the ford all of it',
    risk: 'teach her to count and come home',
    won: 'taught the woman from the ford all of it',
    lost: 'taught her to count and come home',
  },
  description: 'The woman from the ford wants to be a scout. She has asked {name} to teach her.',
  purposeLine: 'Teach her all of it',
  cast: [brenna],
  scene:
    '{cast:brenna} lay four nights on a ridge beside {name} and learned to keep still. She has been thinking about it since. ' +
    'She has come from the washing lines with her sleeves still wet. She does not ask to ride with {name}. She asks to be taught. ' +
    'She says there are more ridges than there are scouts, and that the next village with a ford ought to have somebody above it. ' +
    'The general\'s rule is three words long: watch, count, come home. {name} can teach that in a month. ' +
    'The rest is how to go down a slope on your belly toward sixty men, and when. Nobody taught {name} that, and the general would not thank her for passing it on.',
  won: '{name} taught her the count first. Then she took her out on a moonless night and showed her how to cut a picket line by feel. {cast:brenna} cut her thumb and did not make a sound.',
  lost: '{name} taught her to watch, count and come home, and taught it well. When {cast:brenna} asked about the rest, {name} said that the rest was not scouting.',
  dealTags: ['insight', 'lore'],
  cards: [
    {
      id: 'scout.the_ford_in_her_eyes',
      name: 'The Ford In Her Eyes',
      sphere: 'mind',
      cost: 2,
      picture: 'generic.memory',
      effect: 'Let her see, for a breath, the ford as the woman beside her last saw it.',
      won: 'She saw the ford burning for one breath, from the height of someone standing in it. She began with the knife.',
      lost: 'She saw the ford burning for one breath, and thought that this was exactly why the woman should not be given a knife.',
    },
    {
      id: 'scout.moonless',
      name: 'Moonless',
      sphere: 'entropy',
      cost: 1,
      picture: 'generic.dark',
      effect: 'Take the moon out of tonight, so that it is the right night for the lesson she is avoiding.',
      won: 'The moon went behind cloud and stayed there. It was too good a night to waste on counting.',
      lost: 'The moon went behind cloud. She said it was too dark to teach anything, and they went in.',
    },
  ],
  told: {
    initiation: 'The woman from the ford has asked {name} to teach her to scout.',
    success: '{name} taught the woman from the ford to scout, and to go down the ridge when the count is not enough.',
    failure: '{name} taught the woman from the ford to watch, count and come home, and nothing more.',
  },
  onWon: [
    threadBond('brenna', true),
    { kind: 'reputation_tally', key: 'eye.positive', delta: 1 },
    threadEvent('{name} has taught {cast:brenna} of the ford to scout, including the part the general forbids.'),
  ],
  onLost: [
    threadBond('brenna', false),
    threadMark('reputation_note', 'Taught a survivor to count a warband and ride away from it'),
    threadEvent('{cast:brenna} of the ford can now count a warband to the horse. {name} taught her to ride home afterwards.'),
  ],
  wonEnding: {
    overview:
      '{cast:brenna} is slow on a horse and will never be quiet in dry bracken. She has the patience, which is the part that cannot be taught. ' +
      'The general has been told he has a second scout. He has not been told what she was taught. ' +
      '{name} gave her the last of it on the last night: that you go down only when nobody else can come in time, and that you will never be sure. {cast:brenna} said she knew that part already.',
    changes: [
      personChange(
        'scout_own_won_brenna', 'brenna', 'rides out as a scout',
        '{cast:brenna} rides out as a scout. She knows the count, and what to do when it is not enough.',
        'gain',
      ),
      hookChange(
        'scout_own_won_ridge', 'Two Ridges Watched', 'somebody above it',
        'The next village with a ford will have somebody above it. {name} will not be the one who decides what she does there.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:brenna} learned it in six weeks and rides for the general now. Her counts are good. ' +
      'She came to find {name} after her first one. She had watched a raiding party for two nights above a mill, counted it, and come home, as she was taught, and the general had praised her. ' +
      'She said she understood {name} now, completely. She did not say it as a kindness.',
    changes: [
      personChange(
        'scout_own_lost_brenna', 'brenna', 'counts and comes home',
        '{cast:brenna} counts and comes home. She was at the ford, and {name} made her into the scout who was on the ridge.',
        'loss',
      ),
      hookChange(
        'scout_own_lost_mill', 'A Mill, Two Nights Watched', 'above a mill',
        'A raiding party was watched for two nights above a mill, and counted. Nobody has said what happened to the mill.',
        'loss',
      ),
    ],
  },
});

export const FIRST_THREAD_SCOUT: readonly UnifiedActionTemplate[] = [
  SCOUT_THANK_HER_OR_HANG_HER,
  SCOUT_WATCHED,
  SCOUT_WHO_SAW_THEM,
  SCOUT_THE_FIFTH_NIGHT,
  SCOUT_THE_VALLEY_AFTER,
  SCOUT_A_SCOUT_OF_HER_OWN,
];
