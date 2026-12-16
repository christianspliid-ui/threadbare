/**
 * The Runecaster's own thread: the sign nobody taught her.
 *
 * Her opening scene (`CO-RUNECASTER`) has a stone humming under her palm and her own
 * twelfth sign half-cut on the next one. Her grandmother's rule was never to cut a sign
 * she was not taught. She cuts the old closing sign and turfs the twelfth over (pole a),
 * or the twelfth is finished and the stone stays awake (pole b).
 *
 * - Closed it: `under_the_turf` (a valley girl, Tilly Orme, has found the half-cut sign
 *   and wants to be taught), then `off_the_stone` (her grandmother's oldest friend,
 *   Brida Holloway, wants the half-cut sign chiselled away).
 * - Left it awake: `what_she_cut` (the valley's headman, Aldric Fenn, climbs the hill
 *   to ask whether it was her), then `a_sign_of_her_own` (Brida has brought the old
 *   closing chisel, and {name} thinks the stone can be answered instead).
 *
 * The half-measure (half a closing sign, the humming lower but still there) goes the
 * second way, so those scenes speak only of the humming and never of what it did in the
 * valley. Shape: `first-thread-shared.ts`.
 *
 * A season after either close: `the_girls_stone` (closed it: Tilly Orme has cut the
 * twelfth sign on a boulder by the stream, from what she saw under the turf, and it is
 * humming wrong) and `the_other_hill` (left it awake: another valley's stone has woken and
 * the old closing sign does nothing to it).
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

export const RUNECASTER_UNDER_THE_TURF_ID = 'first.runecaster.under_the_turf';
export const RUNECASTER_OFF_THE_STONE_ID = 'first.runecaster.off_the_stone';
export const RUNECASTER_WHAT_SHE_CUT_ID = 'first.runecaster.what_she_cut';
export const RUNECASTER_A_SIGN_OF_HER_OWN_ID = 'first.runecaster.a_sign_of_her_own';
export const RUNECASTER_THE_GIRLS_STONE_ID = 'first.runecaster.the_girls_stone';
export const RUNECASTER_THE_OTHER_HILL_ID = 'first.runecaster.the_other_hill';

/** Admitting to a child what she hid. */
const UNDER_THE_TURF_DIFFICULTY = 0.5;
/** Refusing the last person who knew her grandmother. */
const OFF_THE_STONE_DIFFICULTY = 0.55;
/** Owning a thing a whole valley is afraid of. */
const WHAT_SHE_CUT_DIFFICULTY = 0.55;
/** Cutting a second untaught sign with the first still humming. */
const A_SIGN_OF_HER_OWN_DIFFICULTY = 0.65;
/** Finishing her own sign at last, on somebody else's stone, with a child watching. */
const GIRLS_STONE_DIFFICULTY = 0.55;
/** Listening to a stone that is not hers, with nothing she was taught to fall back on. */
const OTHER_HILL_DIFFICULTY = 0.55;

const tilly = threadPerson('tilly', 'Tilly Orme', 'civilian', 'girl_from_the_valley');
const brida = threadPerson('brida', 'Brida Holloway', 'elder', 'her_grandmothers_oldest_friend');
const aldric = threadPerson('aldric', 'Aldric Fenn', 'elder', 'headman_of_the_valley');

export const RUNECASTER_UNDER_THE_TURF: UnifiedActionTemplate = threadScene({
  id: RUNECASTER_UNDER_THE_TURF_ID,
  name: 'Under The Turf',
  reach: 'veil',
  difficulty: UNDER_THE_TURF_DIFFICULTY,
  stakes: {
    goal: 'tell the girl what the half-cut sign is',
    risk: 'turf it over and send the girl home',
    won: 'told the girl what the half-cut sign was',
    lost: 'turfed it over and sent the girl home',
  },
  description: 'A girl from the valley has pulled the turf off the sign {name} hid. She wants to know what it is, and she wants to be taught.',
  purposeLine: 'Tell her what it is',
  cast: [tilly],
  scene:
    '{cast:tilly} is eleven and comes up from the valley to look for a lost goat. She has found something else. The turf is rolled back from the second stone, and she is tracing the half-cut sign with one finger. ' +
    'She says the other eleven are on every gatepost in the valley, and this one is on none. She asks whose it is. ' +
    '{name} closed the stone that night with the first sign she was ever taught, and has not slept well since. ' +
    'The girl has a good hand. It shows in the way she follows the cut. She asks whether {name} would teach her, the way somebody must have taught {name}.',
  won: '{name} told her that the sign was her own, that it was not finished, and that she had been afraid of it. Then she put a chisel in the girl\'s hand and began with the first sign, the closing one.',
  lost: '{name} said it was an old mistake by some cutter long dead. She laid the turf back and trod it down. {cast:tilly} watched her do it, and looked at her boots.',
  dealTags: ['lore', 'social'],
  cards: [
    {
      id: 'runecaster.a_good_hand',
      name: 'A Good Hand',
      sphere: 'mind',
      cost: 1,
      picture: 'generic.focus',
      effect: 'Let {name} see in the girl\'s tracing finger the hand she had herself at eleven.',
      won: 'She saw her own hand at eleven, and remembered who had not turned her away.',
      lost: 'She saw her own hand at eleven, and thought what that hand had nearly done.',
    },
    {
      id: 'runecaster.warm_stone',
      name: 'Warm Stone',
      sphere: 'energy',
      cost: 2,
      picture: 'generic.energy',
      effect: 'Put a little warmth back in the closed stone, enough to feel through a palm, so that she cannot call it dead.',
      won: 'The stone was warm under her hand again, and she could not stand on it and lie.',
      lost: 'The stone was warm under her hand again, and it frightened her into the old answer.',
    },
  ],
  told: {
    initiation: 'A valley girl has uncovered the half-cut sign that {name} hid under turf.',
    success: '{name} told a valley girl the truth about her unfinished sign and began to teach her.',
    failure: '{name} called her own unfinished sign an old mistake and covered it again.',
  },
  onWon: [
    threadBond('tilly', true),
    { kind: 'reputation_tally', key: 'veil.positive', delta: 1 },
    threadSeed(RUNECASTER_OFF_THE_STONE_ID, THREAD_CLOSE_DELAY_TICKS, 'She has a pupil, and the pupil has seen the half-cut sign. Her grandmother\'s oldest friend has heard of it.'),
    threadEvent('{name} has taken {cast:tilly} as a pupil. The first sign she taught her was the closing one.'),
  ],
  onLost: [
    threadBond('tilly', false),
    threadMark('concealed_action', 'Told a child that her own half-cut sign was a dead cutter\'s mistake'),
    threadSeed(RUNECASTER_OFF_THE_STONE_ID, THREAD_CLOSE_DELAY_TICKS, 'A valley girl has seen the half-cut sign and been lied to about it. Her grandmother\'s oldest friend has heard of it.'),
    threadEvent('{cast:tilly} came down from the stones and told the valley there is a twelfth sign up there that nobody will own.'),
  ],
  wonEnding: {
    overview:
      '{cast:tilly} comes up twice a week now, with the goat. She cut the closing sign crooked for a month and then, one morning, straight. ' +
      'She has not asked again about the twelfth. She looks at it. ' +
      'Her grandmother\'s rule was never to cut a sign you were not taught. {name} has noticed that she is now somebody who teaches.',
    changes: [
      personChange(
        'runecaster_turf_won_tilly', 'tilly', 'comes up twice a week',
        '{cast:tilly} comes up twice a week to learn the signs. She knows the twelfth is {name}\'s, and unfinished.',
        'gain',
      ),
      hookChange(
        'runecaster_turf_won_rule', 'Somebody Who Teaches', 'never to cut a sign you were not taught',
        'The rule was never to cut a sign you were not taught. A sign she teaches would be a taught sign.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:tilly} did not come up the hill again. A child knows when a grown woman is lying about something under her feet. ' +
      'The valley has the story now, improved: a sign nobody will own, under turf, on the humming hill. ' +
      'The turf has not taken. It lies brown over the stone in the shape of what it hides.',
    changes: [
      personChange(
        'runecaster_turf_lost_tilly', 'tilly', 'did not come up the hill again',
        '{cast:tilly} did not come up the hill again. She had a good hand, and nobody is teaching it.',
        'loss',
      ),
      hookChange(
        'runecaster_turf_lost_story', 'A Sign Nobody Will Own', 'The valley has the story now',
        'The valley has the story now: a sign nobody will own. They have started to wonder what else she has cut.',
        'loss',
      ),
    ],
  },
});

export const RUNECASTER_OFF_THE_STONE: UnifiedActionTemplate = threadScene({
  id: RUNECASTER_OFF_THE_STONE_ID,
  name: 'Off The Stone',
  reach: 'veil',
  difficulty: OFF_THE_STONE_DIFFICULTY,
  stakes: {
    goal: 'keep the half-cut sign and answer for it',
    risk: 'chisel her own sign off the stone',
    won: 'kept the half-cut sign and answered for it',
    lost: 'chiselled her own sign off the stone',
  },
  description: 'Her grandmother\'s oldest friend has climbed the hill with a flat chisel. She wants the half-cut sign taken off the stone for good.',
  purposeLine: 'Keep what she began',
  cast: [brida],
  scene:
    '{cast:brida} cut stone beside {name}\'s grandmother for fifty years. She has climbed the hill with a stick in one hand and a flat chisel in the other. ' +
    'She has heard about the twelfth sign. She says turf is no answer. A half-cut sign is a door left on the latch, and the next fool to find it will finish it without knowing the closing sign at all. ' +
    'She holds out the flat chisel. Take it off the stone, she says. Down to clean rock. She will stand and watch, as a kindness, the way one sits with somebody at a burial. ' +
    'It is the only sign {name} ever began that was not somebody else\'s.',
  won: '{name} did not take the chisel. She said that the sign was hers, that she would keep the closing sign cut fresh beside it every year of her life, and that she would answer for both. {cast:brida} leaned on her stick and looked at her for a long time.',
  lost: '{name} took the flat chisel and cut her own sign off the stone, down to clean rock. It took the afternoon. {cast:brida} stood by the whole time, and said at the end that her grandmother would have been relieved.',
  dealTags: ['lore', 'presence'],
  cards: [
    {
      id: 'runecaster.fifty_years_of_dust',
      name: 'Fifty Years Of Dust',
      sphere: 'time',
      cost: 1,
      picture: 'generic.memory',
      effect: 'Show {name} the old woman\'s hands as they were: quick, and itching to try something, and held back.',
      won: 'She saw that the old woman had once had a sign of her own, and had cut it off, and still missed it.',
      lost: 'She saw the old woman\'s fifty careful years, and they looked like wisdom.',
    },
    {
      id: 'runecaster.her_hand_knows_it',
      name: 'Her Hand Knows It',
      sphere: 'spirit',
      cost: 2,
      picture: 'generic.blessing',
      effect: 'Let her fingers find the half-cut line in the dark of her pocket, where they have been drawing it for months.',
      won: 'Her fingers were drawing it against her palm, and she would not cut off a thing her own hand was still saying.',
      lost: 'Her fingers were drawing it against her palm, and she made a fist until they stopped.',
    },
  ],
  told: {
    initiation: 'Her grandmother\'s oldest friend wants {name} to chisel her unfinished sign off the stone.',
    success: '{name} refused to cut her own sign off the stone and swore to keep the closing sign fresh beside it.',
    failure: '{name} chiselled her own unfinished sign off the stone, down to clean rock.',
  },
  onWon: [
    threadSeed(RUNECASTER_THE_GIRLS_STONE_ID, THREAD_AFTER_DELAY_TICKS, 'The valley girl saw the half-cut sign once, under the turf. She has a good eye and a borrowed chisel.'),
    threadBond('brida', true),
    { kind: 'reputation_tally', key: 'veil.positive', delta: 1 },
    threadEvent('{name} kept her half-cut sign on the stone, against {cast:brida}\'s advice, and cut the closing sign fresh beside it.'),
  ],
  onLost: [
    threadSeed(RUNECASTER_THE_GIRLS_STONE_ID, THREAD_AFTER_DELAY_TICKS, 'The valley girl saw the half-cut sign once, under the turf. She has a good eye and a borrowed chisel.'),
    threadBond('brida', true),
    threadMark('soul_diminishment', 'Cut the only sign of her own off the stone'),
    threadEvent('{name} cut the twelfth sign off the stone. There are eleven signs in the valley, as there have always been.'),
  ],
  wonEnding: {
    overview:
      '{cast:brida} said at last that it was the wrong answer and that she had been waiting fifty years to hear somebody give it. ' +
      'She put the flat chisel back in her apron. She said that she would come up once a year, while she could, and look at the closing sign, and that it had better be sharp. ' +
      'The twelfth sign is still half-cut. It is not hidden any more. Somebody is watching it who knows what it is.',
    changes: [
      personChange(
        'runecaster_stone_won_brida', 'brida', 'come up once a year',
        '{cast:brida} will come up once a year to look at the closing sign. She disapproves, and she is on her side.',
        'gain',
      ),
      hookChange(
        'runecaster_stone_won_sign', 'Half-Cut, In The Open', 'not hidden any more',
        'The twelfth sign is not hidden any more. It waits, with the closing sign cut fresh beside it.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The stone is clean. There is a pale place on it the size of two hands, which will weather in. ' +
      '{cast:brida} is pleased with her, and has said so in the valley. {name} is her grandmother\'s granddaughter after all. ' +
      'Her hand still draws it, against her palm, in her sleep. There is nowhere left for it to go.',
    changes: [
      personChange(
        'runecaster_stone_lost_brida', 'brida', 'pleased with her',
        '{cast:brida} is pleased with her, and says she is her grandmother\'s granddaughter. It is meant as praise.',
        'mixed',
      ),
      hookChange(
        'runecaster_stone_lost_pale', 'A Pale Place On The Stone', 'nowhere left for it to go',
        'Her hand still draws the sign, and there is nowhere left for it to go. She will cut the eleven for the rest of her life.',
        'loss',
      ),
    ],
  },
});

export const RUNECASTER_WHAT_SHE_CUT: UnifiedActionTemplate = threadScene({
  id: RUNECASTER_WHAT_SHE_CUT_ID,
  name: 'What She Cut',
  reach: 'veil',
  difficulty: WHAT_SHE_CUT_DIFFICULTY,
  stakes: {
    goal: 'show the headman the stone and say it was her',
    risk: 'tell him the hill has always hummed',
    won: 'showed the headman the stone and said it was her',
    lost: 'told him the hill had always hummed',
  },
  description: 'The stone still hums, and the valley can hear it. The headman has climbed the hill to ask {name} whether it was her doing.',
  purposeLine: 'Say it was her',
  cast: [aldric],
  scene:
    'The stone still hums. On a quiet night it can be heard from the valley, and the valley has had some quiet nights to think about it. ' +
    '{cast:aldric} has been headman there for twenty years. He has climbed the hill on a bad knee, alone, having told the others to stay where they were. ' +
    'He is not a man for signs. He asks his question plainly: the hill never made that sound in his father\'s time, and did she do something to it? ' +
    'Her grandmother never gave the valley a single thing to be afraid of. He is waiting, and he would clearly like to be told no.',
  won: '{name} took him to the stone and put his hand flat on it. She told him what she had cut, that nobody had taught it to her, and that she did not yet know everything it did. {cast:aldric} kept his hand there longer than she expected.',
  lost: '{name} said that the hill had always hummed, for those with the ears for it. {cast:aldric} nodded, and thanked her, and went down the hill slowly. He had known her grandmother, and he knew that it had not.',
  dealTags: ['presence', 'lore'],
  cards: [
    {
      id: 'runecaster.a_steady_note',
      name: 'A Steady Note',
      sphere: 'energy',
      cost: 1,
      picture: 'generic.energy',
      effect: 'Even out the humming for as long as he stands there, so that it sounds like a thing that is being kept.',
      won: 'The note held steady under his palm, and he could believe that she had hold of it.',
      lost: 'The note held steady, and she let him think it had always been so.',
    },
    {
      id: 'runecaster.her_grandmothers_name',
      name: 'Her Grandmother\'s Name',
      sphere: 'spirit',
      cost: 2,
      picture: 'generic.oath',
      effect: 'Put her grandmother\'s plain way of speaking in her mouth, the voice the valley trusted for sixty years.',
      won: 'She spoke as plainly as the old woman would have, and found the truth was short.',
      lost: 'She reached for the old woman\'s voice, and it would not carry a thing the old woman would never have done.',
    },
  ],
  told: {
    initiation: 'The valley\'s headman has climbed the hill to ask {name} whether she woke the humming stone.',
    success: '{name} showed the valley\'s headman the sign she cut and told him it was her doing.',
    failure: '{name} told the valley\'s headman that the hill had always hummed.',
  },
  onWon: [
    threadBond('aldric', true),
    { kind: 'reputation_tally', key: 'veil.positive', delta: 1 },
    threadSeed(RUNECASTER_A_SIGN_OF_HER_OWN_ID, THREAD_CLOSE_DELAY_TICKS, 'The valley knows who cut the humming stone. Her grandmother\'s oldest friend is on her way up with the closing chisel.'),
    threadEvent('{name} put {cast:aldric}\'s hand on the humming stone and told him it was her work.'),
  ],
  onLost: [
    threadBond('aldric', false),
    threadMark('concealed_action', 'Told the valley the hill had always hummed'),
    threadSeed(RUNECASTER_A_SIGN_OF_HER_OWN_ID, THREAD_CLOSE_DELAY_TICKS, 'The valley has been told that the hill always hummed, and does not believe it. Her grandmother\'s oldest friend is on her way up with the closing chisel.'),
    threadEvent('{cast:aldric} asked {name} about the humming and was told it had always been there. He remembers the hill before it.'),
  ],
  wonEnding: {
    overview:
      '{cast:aldric} said he did not like it. He said he liked less not knowing whose it was, and that he would sooner be afraid of a neighbour than of a hill. ' +
      'He asked one thing of her: that if it changed, the valley should hear it from her before they heard it from the dogs. ' +
      'She agreed. It is the first promise she has made that her grandmother did not make before her.',
    changes: [
      personChange(
        'runecaster_cut_won_aldric', 'aldric', 'sooner be afraid of a neighbour',
        '{cast:aldric} would sooner be afraid of a neighbour than of a hill. He has her promise that the valley hears first.',
        'gain',
      ),
      hookChange(
        'runecaster_cut_won_promise', 'Before The Dogs', 'hear it from her before',
        'If the stone changes, the valley is to hear it from her before they hear it from the dogs.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The valley has taken its own measures. There is rowan nailed over doors that never had it. Children are kept off the hill. ' +
      'Nobody is unkind to her. They have stopped sending for her to cut the gatepost signs, since nobody is sure any longer what a sign of hers does. ' +
      'The stone hums on. She is the only one who knows why, and she has said that there is nothing to know.',
    changes: [
      personChange(
        'runecaster_cut_lost_aldric', 'aldric', 'knew that it had not',
        '{cast:aldric} knew her grandmother, and knew that it had not always hummed. He has told the valley to keep off the hill.',
        'loss',
      ),
      hookChange(
        'runecaster_cut_lost_rowan', 'Rowan Over The Doors', 'stopped sending for her',
        'The valley has stopped sending for her to cut its signs. They do not know what her hand does any more.',
        'loss',
      ),
    ],
  },
});

export const RUNECASTER_A_SIGN_OF_HER_OWN: UnifiedActionTemplate = threadScene({
  id: RUNECASTER_A_SIGN_OF_HER_OWN_ID,
  name: 'A Sign Of Her Own',
  reach: 'veil',
  difficulty: A_SIGN_OF_HER_OWN_DIFFICULTY,
  stakes: {
    goal: 'cut a new sign that settles the stone',
    risk: 'let the old chisel close it for good',
    won: 'cut a new sign that settled the stone',
    lost: 'let the old chisel close it for good',
  },
  description: 'Her grandmother\'s oldest friend has come to close the humming stone the old way. {name} thinks it can be answered, with a sign nobody has cut before.',
  purposeLine: 'Answer it, do not close it',
  cast: [brida, aldric],
  scene:
    '{cast:brida} cut stone beside {name}\'s grandmother for fifty years, and she has brought the old closing chisel up the hill wrapped in a cloth. {cast:aldric} has come with her, to see it done. ' +
    'She says it plainly: the stone has hummed long enough. Close it properly, the old way, all the way across, and let that be the end of untaught signs on this hill. ' +
    '{name} has sat with that humming every night since. It is not a wound. It is a question, and she has begun to hear how it wants answering. ' +
    'There is a thirteenth shape in her hand. Nobody taught her that one either.',
  won: '{name} asked them for one hour. She cut the new sign under the humming one, slowly, listening between each stroke. The note dropped, and steadied, and settled into the hill like a kettle taken off the boil.',
  lost: '{name} lifted her chisel, looked at the old woman\'s face, and could not begin. She took the old closing chisel out of its cloth herself and cut straight across. The humming stopped as if a door had been shut on it.',
  dealTags: ['lore', 'craft'],
  cards: [
    {
      id: 'runecaster.listen_between_strokes',
      name: 'Listen Between Strokes',
      sphere: 'mind',
      cost: 1,
      picture: 'generic.focus',
      effect: 'Sharpen her ear, so that after each stroke she hears exactly how the note has shifted.',
      won: 'She heard the note answer every stroke, and followed it down.',
      lost: 'She heard the note more clearly than ever, and it sounded too large for one chisel.',
    },
    {
      id: 'runecaster.hold_the_stone_still',
      name: 'Hold The Stone Still',
      sphere: 'matter',
      cost: 2,
      picture: 'generic.ward',
      effect: 'Quiet the grain of the rock while she works, so that no cut runs where she did not send it.',
      won: 'The rock took each cut exactly where she put it, and nowhere else.',
      lost: 'The rock was quiet and ready, and she did not trust her own hand with it.',
    },
  ],
  told: {
    initiation: 'Her grandmother\'s oldest friend has come to close the humming stone, and {name} believes she can answer it with a new sign.',
    success: '{name} cut a sign of her own making that settled the humming stone.',
    failure: '{name} closed the humming stone for good with her grandmother\'s sign.',
  },
  onWon: [
    threadSeed(RUNECASTER_THE_OTHER_HILL_ID, THREAD_AFTER_DELAY_TICKS, 'Two valleys over, a standing stone has started to hum. Nobody there cut anything.'),
    threadBond('brida', false),
    threadBond('aldric', true),
    { kind: 'reputation_tally', key: 'veil.positive', delta: 1 },
    threadEvent('{name} settled the humming stone with a sign that is on no gatepost in the valley. {cast:aldric} saw it done.'),
  ],
  onLost: [
    threadSeed(RUNECASTER_THE_OTHER_HILL_ID, THREAD_AFTER_DELAY_TICKS, 'Two valleys over, a standing stone has started to hum. Nobody there cut anything.'),
    threadBond('brida', true),
    threadMark('soul_diminishment', 'Closed with her grandmother\'s sign the stone she had begun to understand'),
    threadEvent('{name} closed the humming stone with the old sign, all the way across. The hill is silent.'),
  ],
  wonEnding: {
    overview:
      'The hill does not hum now. On a still night it can be felt through the soles of the feet, steady, like a mill a long way off. The dogs sleep. ' +
      '{cast:brida} wrapped the old chisel up again without a word and went down the hill ahead of the headman. She will not forgive it, and she did not stop it. ' +
      '{cast:aldric} asked what the new sign was called. {name} said she would have to think of something.',
    changes: [
      personChange(
        'runecaster_own_won_aldric', 'aldric', 'asked what the new sign was called',
        '{cast:aldric} asked what the new sign was called. The valley sleeps, and he knows who to thank and who to watch.',
        'gain',
      ),
      personChange(
        'runecaster_own_won_brida', 'brida', 'will not forgive it',
        '{cast:brida} will not forgive it, and did not stop it. There are thirteen signs now, and two are {name}\'s.',
        'loss',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The hill is silent, as it was in the headman\'s father\'s time. {cast:aldric} shook her hand. The valley will send for her again to cut its gateposts. ' +
      '{cast:brida} said she had done right in the end, and that it takes most cutters one bad fright. ' +
      'The thirteenth shape was gone from her hand by morning. She had it for one season. She knows only that it was an answer, and not what it said.',
    changes: [
      personChange(
        'runecaster_own_lost_brida', 'brida', 'done right in the end',
        '{cast:brida} says she has done right in the end. She will see to it that {name} cuts only the eleven.',
        'mixed',
      ),
      hookChange(
        'runecaster_own_lost_shape', 'An Answer She Has Lost', 'gone from her hand by morning',
        'The thirteenth shape was gone from her hand by morning. The stone asked something, and nobody will ever answer it now.',
        'loss',
      ),
    ],
  },
});

export const RUNECASTER_THE_GIRLS_STONE: UnifiedActionTemplate = threadScene({
  id: RUNECASTER_THE_GIRLS_STONE_ID,
  name: 'The Girl\'s Stone',
  reach: 'stone',
  difficulty: GIRLS_STONE_DIFFICULTY,
  stakes: {
    goal: 'finish the sign properly and show the girl how',
    risk: 'cut it off the boulder and forbid her the chisel',
    won: 'finished the sign properly and showed the girl how',
    lost: 'cut it off the boulder and forbade her the chisel',
  },
  description: 'The valley girl has cut {name}\'s unfinished sign on a boulder of her own, from memory. It is humming wrong.',
  purposeLine: 'Finish it with her',
  cast: [tilly],
  scene:
    '{cast:tilly} saw the twelfth sign once, half-cut, when the turf was off it. She has a good eye. ' +
    'She has cut it on a boulder down by the stream with a chisel from her father\'s shed: the half she saw, and then the half she guessed. ' +
    'The guessed half is wrong. The boulder has a note in it like a wet finger on a cup, and the stream runs oddly past it, and the girl has not slept. ' +
    'She did not cut a closing sign, because whatever {name} did or did not teach her, nobody showed her this. ' +
    'There are two ways to stop it. {name} can take it off, down to clean rock. Or she can cut the true second half over the false one, which she has never once cut all the way through, on any stone.',
  won: '{name} put the girl\'s hand on the chisel under her own and cut the true line over the guessed one, stroke by stroke, saying why. The note cleared. Then she made her cut the closing sign beside it, twice.',
  lost: '{name} cut the boulder clean in an hour and took the chisel back to the girl\'s father herself. {cast:tilly} stood in the stream to her ankles and watched it go.',
  dealTags: ['insight', 'craft'],
  cards: [
    {
      id: 'runecaster.the_line_she_never_cut',
      name: 'The Line She Never Cut',
      sphere: 'mind',
      cost: 2,
      picture: 'generic.focus',
      effect: 'Lay the whole finished sign in front of her eyes for a breath, as clear as a thing already cut.',
      won: 'She saw it finished. Her hand had known it for years. She had only never let it.',
      lost: 'She saw it finished, and it frightened her as much as it had the first night.',
    },
    {
      id: 'runecaster.steady_the_small_hand',
      name: 'Steady The Small Hand',
      sphere: 'force',
      cost: 1,
      picture: 'generic.strength',
      effect: 'Take the shake out of the girl\'s hand, so that it can be guided.',
      won: 'The girl\'s hand went steady under hers. It was a hand that could be taught.',
      lost: 'The girl\'s hand went steady. She took the chisel out of it all the same.',
    },
  ],
  told: {
    initiation: 'A valley girl has cut {name}\'s unfinished sign on a boulder, half from memory and half by guess.',
    success: '{name} cut her own sign whole for the first time, over a child\'s mistake, and taught the child the closing sign.',
    failure: '{name} cut the girl\'s sign off the boulder and took her chisel away.',
  },
  onWon: [
    threadBond('tilly', true),
    { kind: 'reputation_tally', key: 'stone.positive', delta: 1 },
    threadEvent('{name} finished the twelfth sign on a boulder by the stream, with {cast:tilly}\'s hand under hers.'),
  ],
  onLost: [
    threadBond('tilly', false),
    threadMark('secret_knowledge', 'Took a sign off a child\'s stone and did not say what it was'),
    threadEvent('{name} cut a boulder by the stream clean, and told {cast:tilly} she was not to hold a chisel again.'),
  ],
  wonEnding: {
    overview:
      'The boulder sits in the stream with two signs on it, one deep and one fresh. The water runs straight. On a warm evening it gives off a low, easy note, and the valley children sit on it. ' +
      '{name} has cut her own sign whole now, once, and nothing ended. ' +
      '{cast:tilly} comes up the hill twice a week. She is not allowed past the fourth sign yet, and complains about it.',
    changes: [
      personChange(
        'runecaster_girl_won_tilly', 'tilly', 'comes up the hill twice a week',
        '{cast:tilly} comes up the hill twice a week to learn the signs in their order. She already knows there is a twelfth.',
        'gain',
      ),
      hookChange(
        'runecaster_girl_won_sign', 'The Twelfth, Whole', 'cut her own sign whole',
        '{name} has cut her own sign whole, on a boulder in a stream. Somebody after her will know how it goes.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The boulder is clean and the stream runs straight. The girl\'s father thanked {name} and clipped the girl\'s ear. ' +
      'It was her grandmother\'s rule, kept exactly: never a sign you were not taught. ' +
      '{cast:tilly} has the half she saw and the half she guessed in her head, and she is eleven, and there are a great many stones in the valley.',
    changes: [
      personChange(
        'runecaster_girl_lost_tilly', 'tilly', 'still has the shape in her head',
        '{cast:tilly} still has the shape in her head. Nobody has taught her the closing sign.',
        'loss',
      ),
      hookChange(
        'runecaster_girl_lost_stones', 'A Great Many Stones', 'a borrowed chisel',
        'The next time it will be a borrowed chisel, and a stone further from the hill, and nobody to hear it.',
        'loss',
      ),
    ],
  },
});

export const RUNECASTER_THE_OTHER_HILL: UnifiedActionTemplate = threadScene({
  id: RUNECASTER_THE_OTHER_HILL_ID,
  name: 'The Other Hill',
  reach: 'stone',
  difficulty: OTHER_HILL_DIFFICULTY,
  stakes: {
    goal: 'listen to the strange stone and cut what it asks',
    risk: 'cut the old closing sign deeper and go home',
    won: 'listened to the strange stone and cut what it asked',
    lost: 'cut the old closing sign deeper and went home',
  },
  description: 'A stone has woken on a hill two valleys over. The old closing sign does nothing to it. They have sent for {name}.',
  purposeLine: 'Listen first',
  cast: [aldric, brida],
  scene:
    'Two valleys over there is a standing stone that nobody has cut in living memory, and it has begun to hum. ' +
    '{cast:aldric} has brought the message himself: they have sent for the cutter whose own hill went quiet. ' +
    '{cast:brida} went first, being the eldest. She cut the old closing sign across it, clean and deep, and it did nothing at all. She has come back grey, and will not say more than that it is not one of ours. ' +
    'So there is no rule for it. Not her grandmother\'s, and not her own. ' +
    '{name} can cut the closing sign again, deeper, and say she did what is done. Or she can sit down with her back against a stranger\'s stone for as many nights as it takes, and find out what it is asking.',
  won: '{name} sat four nights against the stone before she lifted a chisel. On the fifth morning she cut one short line, low down, that was no sign anybody had a name for. The note steadied.',
  lost: '{name} cut the closing sign beside the old woman\'s, a finger deeper. It did nothing. She told the valley it would settle by midsummer, and went home.',
  dealTags: ['insight', 'lore'],
  cards: [
    {
      id: 'runecaster.four_nights',
      name: 'Four Nights',
      sphere: 'time',
      cost: 2,
      picture: 'generic.focus',
      effect: 'Give her the patience of the stone for as long as she sits against it.',
      won: 'The nights went by like one long breath. On the fourth she heard where the note wanted to go.',
      lost: 'The first night went by like one long breath. On the second she began to think about her own hill.',
    },
    {
      id: 'runecaster.a_humming_in_her_palm',
      name: 'A Humming In Her Palm',
      sphere: 'matter',
      cost: 1,
      picture: 'generic.matter',
      effect: 'Bring the stone\'s note up through her hand, the way her own stone first spoke to her.',
      won: 'It came up through her palm as the first one had. She knew the feeling, and this time she did not pull away.',
      lost: 'It came up through her palm as the first one had. She took her hand off the stone.',
    },
  ],
  told: {
    initiation: 'A stone has woken two valleys from {name}\'s hill, and the old closing sign has failed on it.',
    success: '{name} sat four nights with a strange stone and cut the one line it wanted.',
    failure: '{name} cut the old closing sign deeper into a strange stone, and it went on humming.',
  },
  onWon: [
    threadBond('aldric', true),
    { kind: 'reputation_tally', key: 'stone.positive', delta: 1 },
    threadEvent('{name} quieted a standing stone two valleys from her own with a line nobody had taught her.'),
  ],
  onLost: [
    threadBond('aldric', false),
    threadMark('reputation_note', 'Told a valley its stone would settle, and went home'),
    threadEvent('{name} cut the closing sign into a strange stone, as {cast:brida} had. The stone went on humming.'),
  ],
  wonEnding: {
    overview:
      'The stone still sounds, but it sounds like weather now, and the valley\'s sheep have come back to that side of the hill. ' +
      '{name} does not know why it woke. She has begun a tally of the things she does not know, cut small on a slate, and it is longer than the list of signs. ' +
      '{cast:brida} asked to be shown the line. She looked at it for some time and said only that her friend\'s granddaughter had a good ear. From her that was a great deal.',
    changes: [
      personChange(
        'runecaster_hill_won_brida', 'brida', 'has a good ear',
        '{cast:brida} says she has a good ear. It is the first thing {name} ever cut untaught that the old woman asked to see.',
        'gain',
      ),
      hookChange(
        'runecaster_hill_won_stones', 'Stones That Wake', 'does not know why it woke',
        '{name} does not know why it woke. Valleys with a humming stone now know who to send for.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'It had not settled by midsummer. The valley two over has moved its flock off that hill and stopped sending word. ' +
      '{cast:aldric} did not reproach her. He said that he had told them she was the one who would know, and that he supposed nobody did. ' +
      'There are two closing signs on that stone, the old woman\'s and hers, and it hums through both.',
    changes: [
      personChange(
        'runecaster_hill_lost_aldric', 'aldric', 'told them she was the one who would know',
        '{cast:aldric} told them she was the one who would know. He will not send her name over the hill again.',
        'loss',
      ),
      hookChange(
        'runecaster_hill_lost_hum', 'Still Humming', 'hums through both',
        'A stone two valleys over hums through both closing signs. What is done did not work, and nobody has tried anything else.',
        'loss',
      ),
    ],
  },
});

export const FIRST_THREAD_RUNECASTER: readonly UnifiedActionTemplate[] = [
  RUNECASTER_UNDER_THE_TURF,
  RUNECASTER_OFF_THE_STONE,
  RUNECASTER_WHAT_SHE_CUT,
  RUNECASTER_A_SIGN_OF_HER_OWN,
  RUNECASTER_THE_GIRLS_STONE,
  RUNECASTER_THE_OTHER_HILL,
];
