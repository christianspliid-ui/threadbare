/**
 * The Templar's own thread: who was listening.
 *
 * His opening scene (`CO-TEMPLAR`) has a shepherd girl running out of the treeline:
 * twenty bandits, not five. He stands at the ruined shrine and is found alive among
 * three dead (pole a), or leads the village up the goat track while the shrine burns
 * (pole b). He prays to a god who has never answered.
 *
 * - Stood: `three_dead_men` (the village wants him to say the shrine's god saved him),
 *   then `sanctuary` (one of the bandits, Rusk Varrow, claims the shrine's protection).
 * - Led them: `ash` (the village asks him to lay the first stone of a new shrine), then
 *   `the_treeline_again` (the riders come back, and the village will not run twice).
 *
 * The half-measure (he held, then broke and ran, and it cost the miller's family) goes
 * the second way, so those scenes never say that nobody died. Shape:
 * `first-thread-shared.ts`.
 *
 * A season after either close: `the_next_one_to_run` (stood: a deserter from the levy, Coll
 * Harrow, claims the shrine ground, and this time the men at the gate have the law with
 * them) and `the_words` (led them: Edda's grandmother is dying and wants the shrine's
 * words said, and there is no priest).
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

export const TEMPLAR_THREE_DEAD_MEN_ID = 'first.templar.three_dead_men';
export const TEMPLAR_SANCTUARY_ID = 'first.templar.sanctuary';
export const TEMPLAR_ASH_ID = 'first.templar.ash';
export const TEMPLAR_THE_TREELINE_AGAIN_ID = 'first.templar.the_treeline_again';
export const TEMPLAR_THE_NEXT_ONE_TO_RUN_ID = 'first.templar.the_next_one_to_run';
export const TEMPLAR_THE_WORDS_ID = 'first.templar.the_words';

/** Refusing a village the miracle it wants. */
const THREE_DEAD_MEN_DIFFICULTY = 0.5;
/** Holding the gate against his own people. */
const SANCTUARY_DIFFICULTY = 0.55;
/** Building on ground he ran from. */
const ASH_DIFFICULTY = 0.5;
/** Standing where his legs once would not. */
const TREELINE_AGAIN_DIFFICULTY = 0.6;
/** Holding a gate against men who are in the right by every law but the shrine's. */
const NEXT_ONE_TO_RUN_DIFFICULTY = 0.55;
/** Praying aloud for someone else, to a silence he knows well. */
const THE_WORDS_DIFFICULTY = 0.5;

const edda = threadPerson('edda', 'Edda Thorn', 'civilian', 'shepherd_girl');
const rusk = threadPerson('rusk', 'Rusk Varrow', 'mercenary', 'wounded_bandit');
const coll = threadPerson('coll', 'Coll Harrow', 'soldier', 'deserter_from_the_levy');

export const TEMPLAR_THREE_DEAD_MEN: UnifiedActionTemplate = threadScene({
  id: TEMPLAR_THREE_DEAD_MEN_ID,
  name: 'Three Dead Men',
  reach: 'star',
  difficulty: THREE_DEAD_MEN_DIFFICULTY,
  stakes: {
    goal: 'tell the village he does not know why he lived',
    risk: 'tell the village the shrine answered him',
    won: 'told the village he did not know why he lived',
    lost: 'told the village the shrine answered him',
  },
  description: 'The village {name} stood for wants to hear that the god of the ruined shrine saved him.',
  purposeLine: 'Tell them the truth',
  cast: [edda],
  scene:
    '{name} stood at the ruined shrine against twenty riders, and he is alive. The village has decided why. ' +
    '{cast:edda} is the shepherd girl who ran out of the treeline that morning. She has been sent to fetch him, because he listens to her. ' +
    'The village means to rebuild the shrine, and it wants him to stand in front of it and say that its god answered him. ' +
    '{name} prayed to that god for twenty years and heard nothing. Something held him up at the gate. He does not think it was the one he was praying to.',
  won: '{name} told them he did not know why he was alive. He said something had been listening, and that he could not give it the shrine\'s name. The village was quiet. {cast:edda} was not surprised.',
  lost: '{name} said what they wanted: that he prayed, and was answered. They cheered. {cast:edda} looked at him the way she had looked at the treeline.',
  dealTags: ['presence', 'lore'],
  cards: [
    {
      id: 'templar.let_him_feel_you',
      name: 'Let Him Feel You',
      sphere: 'spirit',
      cost: 2,
      picture: 'generic.blessing',
      effect: 'Stand behind him as you stood at the gate, so that he knows again what it was like and what it was not.',
      won: 'He felt it at his back again, and knew it had never come from the altar.',
      lost: 'He felt it at his back again, and it was easier to call it by the name they knew.',
    },
    {
      id: 'templar.twenty_years_of_silence',
      name: 'Twenty Years Of Silence',
      sphere: 'time',
      cost: 1,
      picture: 'generic.memory',
      effect: 'Give him back every unanswered morning at the shrine, all at once.',
      won: 'He remembered the silence, and would not thank it for a thing it had not done.',
      lost: 'He remembered the silence, and wanted so badly for it to have ended.',
    },
  ],
  told: {
    initiation: 'The village wants {name} to say that the god of the ruined shrine saved him at the gate.',
    success: '{name} told the village he did not know what kept him alive, and that it was not the god he prayed to.',
    failure: '{name} told the village that the shrine\'s god answered his prayer.',
  },
  onWon: [
    threadBond('edda', true),
    threadSeed(TEMPLAR_SANCTUARY_ID, THREAD_CLOSE_DELAY_TICKS, 'Seventeen riders got away from the shrine. One of them did not get far.'),
    threadEvent('{name} told a village that something kept him alive at its shrine, and that he could not name it.'),
  ],
  onLost: [
    threadMark('concealed_action', 'Gave the shrine\'s god the credit for a thing it did not do'),
    threadSeed(TEMPLAR_SANCTUARY_ID, THREAD_CLOSE_DELAY_TICKS, 'Seventeen riders got away from the shrine. One of them did not get far.'),
    threadEvent('A village is rebuilding its shrine on {name}\'s word that its god answered him.'),
  ],
  wonEnding: {
    overview:
      'They are rebuilding the shrine anyway. A village wants a shrine. But they have left the altar bare until somebody knows what to put on it. ' +
      '{cast:edda} asked him afterwards whether the thing that listened had a name. He said not yet. ' +
      'She said he had better find out, since it had gone to some trouble.',
    changes: [
      personChange(
        'templar_dead_won_edda', 'edda', 'whether the thing that listened had a name',
        '{cast:edda} asked whether the thing that listened had a name. She expects him to find out.',
        'gain',
      ),
      hookChange(
        'templar_dead_won_altar', 'A Bare Altar', 'left the altar bare',
        'The village has left the altar bare. It is waiting for him to say whose it is.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The shrine is going up fast, with the old god\'s sign over the door and his name told to the children as the man it answered. ' +
      'He kneels there in the mornings, as he always did. It is as silent as it ever was. ' +
      'Whatever stood behind him at the gate has been thanked under another name.',
    changes: [
      personChange(
        'templar_dead_lost_edda', 'edda', 'does not believe',
        '{cast:edda} does not believe what he told them. She was there before anyone, and she saw his face.',
        'loss',
      ),
      hookChange(
        'templar_dead_lost_sign', 'The Old Sign Over The Door', 'the man it answered',
        'A village teaches its children that he is the man it answered. He knows it never did.',
        'loss',
      ),
    ],
  },
});

export const TEMPLAR_SANCTUARY: UnifiedActionTemplate = threadScene({
  id: TEMPLAR_SANCTUARY_ID,
  name: 'Sanctuary',
  reach: 'star',
  difficulty: SANCTUARY_DIFFICULTY,
  stakes: {
    goal: 'hold the shrine gate for the bandit too',
    risk: 'step aside and let the village take him',
    won: 'held the shrine gate for the bandit too',
    lost: 'stepped aside and let the village take him',
  },
  description: 'One of the riders {name} fought has crawled onto the shrine ground and claimed its protection. The village is coming for him.',
  purposeLine: 'Stand in the gate again',
  cast: [rusk, edda],
  scene:
    '{cast:rusk} rode with the twenty. He took a wound at the shrine gate and has been living in the woods on it since. ' +
    'This morning he crawled onto the shrine ground, put his hand on the stones, and said the old words that claim sanctuary. ' +
    'The village is coming up the path with rope. {cast:edda} got here first. She says {cast:rusk} is the one who burned her uncle\'s byre, and she wants to know what {name} is going to do. ' +
    'He is the only man there with a sword. The gate is the same gate.',
  won: '{name} stood in the gate with his sword point down and told the village that the ground holds for everyone or for no one. They stopped. It took an hour, and nobody thanked him.',
  lost: '{name} looked at the rope, and at {cast:edda}, and stepped out of the gate. {cast:rusk} was still saying the old words when they reached him.',
  dealTags: ['presence', 'peril'],
  cards: [
    {
      id: 'templar.the_same_gate',
      name: 'The Same Gate',
      sphere: 'force',
      cost: 1,
      picture: 'generic.ward',
      effect: 'Set his feet where they stood against the riders, and make it as hard to move them.',
      won: 'His feet found the places they had worn in the ground, and stayed in them.',
      lost: 'His feet found the places they had worn, and then found the path.',
    },
    {
      id: 'templar.the_old_words',
      name: 'The Old Words',
      sphere: 'spirit',
      cost: 2,
      picture: 'generic.oath',
      effect: 'Make the words of sanctuary sound in the village\'s ears the way they sounded to their grandparents.',
      won: 'The village heard the words and remembered being afraid of breaking them.',
      lost: 'The village heard the words, and the man with the rope said they were only words.',
    },
  ],
  told: {
    initiation: 'A wounded rider has claimed sanctuary at the shrine {name} held, and the village has come with rope.',
    success: '{name} held the shrine gate for a bandit who claimed sanctuary, against the village he had saved.',
    failure: '{name} stepped out of the shrine gate and let the village take a man who had claimed sanctuary.',
  },
  onWon: [
    threadSeed(TEMPLAR_THE_NEXT_ONE_TO_RUN_ID, THREAD_AFTER_DELAY_TICKS, 'Word has gone down the valley that the shrine ground held for a bandit. Somebody else needs it.'),
    threadBond('rusk', true),
    threadBond('edda', false),
    { kind: 'reputation_tally', key: 'star.positive', delta: 1 },
    threadEvent('{name} held a shrine gate for {cast:rusk}, a bandit, against the village the bandit had raided.'),
  ],
  onLost: [
    threadSeed(TEMPLAR_THE_NEXT_ONE_TO_RUN_ID, THREAD_AFTER_DELAY_TICKS, 'Somebody is running for the shrine ground who has not heard what happened at its gate.'),
    threadBond('edda', false),
    threadMark('betrayal', 'Let a man be taken off shrine ground with the words of sanctuary in his mouth'),
    threadEvent('{cast:rusk} claimed sanctuary at a shrine. {name} stepped aside, and the village hanged him from its gate.'),
  ],
  wonEnding: {
    overview:
      '{cast:rusk} will be given to the reeve\'s court when he can walk, which is the law and not a kindness. ' +
      '{cast:edda} did not speak to {name} for a week. Then she said that her uncle had asked who would have stood in the gate for him, and that she had not had an answer, and now she did. ' +
      'She is still angry. She said so.',
    changes: [
      personChange(
        'templar_sanct_won_rusk', 'rusk', 'given to the reeve\'s court',
        '{cast:rusk} will be given to the reeve\'s court. He is alive because the ground held for him too.',
        'mixed',
      ),
      personChange(
        'templar_sanct_won_edda', 'edda', 'still angry',
        '{cast:edda} is still angry. She knows now that he would stand in that gate for anyone, her included.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      'They hanged him from the shrine gate, which was the nearest timber. ' +
      'Nobody blamed {name}. Several people thanked him. ' +
      'The ground he held against twenty riders did not hold against forty neighbours, and every traveller who passes that gate can see it did not.',
    changes: [
      personChange(
        'templar_sanct_lost_edda', 'edda', 'got what she asked for',
        '{cast:edda} got what she asked for. She has not come up to the shrine since.',
        'loss',
      ),
      hookChange(
        'templar_sanct_lost_gate', 'A Gate That Did Not Hold', 'did not hold',
        'The shrine\'s sanctuary did not hold. Anyone who ever needs it will know that before they run there.',
        'loss',
      ),
    ],
  },
});

export const TEMPLAR_ASH: UnifiedActionTemplate = threadScene({
  id: TEMPLAR_ASH_ID,
  name: 'Ash',
  reach: 'star',
  difficulty: ASH_DIFFICULTY,
  stakes: {
    goal: 'lay the first stone of the shrine he left to burn',
    risk: 'tell the village to find a worthier man',
    won: 'laid the first stone of the shrine he left to burn',
    lost: 'told the village to find a worthier man',
  },
  description: 'The village {name} led into the hills is rebuilding the shrine he left to the riders. It wants him to lay the first stone.',
  purposeLine: 'Lay the stone',
  cast: [edda],
  scene:
    '{name} meant to be standing on the shrine ground when the riders came. He was on the goat track with the village, and the shrine burned behind him. ' +
    '{cast:edda} is the shepherd girl who brought the warning. She has come to fetch him back to the ash. ' +
    'The village is going to build the shrine again, and by custom the first stone is laid by whoever kept it. They say that is him. ' +
    '{name} has not been able to look at his sword since. He does not think a man who ran should set a holy stone.',
  won: '{name} carried the stone himself, up from the stream, and set it in the ash where the altar had been. He said he was not worthy to. {cast:edda} said nobody had asked him to be.',
  lost: '{name} said they should find a man who had stood. {cast:edda} said there was no such man. There was a man who knew the goat track. He did not come.',
  dealTags: ['presence', 'labor'],
  cards: [
    {
      id: 'templar.weight_of_the_stone',
      name: 'Weight Of The Stone',
      sphere: 'matter',
      cost: 1,
      picture: 'generic.matter',
      effect: 'Make the stone heavy enough that carrying it feels like paying for something.',
      won: 'The stone was heavier than it looked, and he was glad of every step of it.',
      lost: 'The stone was heavier than it looked, and he took that for a sign and set it down.',
    },
    {
      id: 'templar.the_people_on_the_track',
      name: 'The People On The Track',
      sphere: 'life',
      cost: 2,
      picture: 'generic.crowd',
      effect: 'Show him the goat track as it was that morning: every one of them climbing, and breathing.',
      won: 'He saw them on the track again, breathing, and for once it weighed something against the smoke.',
      lost: 'He saw them on the track again, and behind them the smoke, and the smoke was all he could look at.',
    },
  ],
  told: {
    initiation: 'The village {name} led into the hills has asked him to lay the first stone of a new shrine.',
    success: '{name} laid the first stone of the shrine he had left to burn.',
    failure: '{name} would not lay the first stone of the shrine, and told the village to find a worthier man.',
  },
  onWon: [
    threadBond('edda', true),
    threadSeed(TEMPLAR_THE_TREELINE_AGAIN_ID, THREAD_CLOSE_DELAY_TICKS, 'The riders who burned the shrine have heard that the village is building again.'),
    threadEvent('{name} set the first stone of a new shrine in the ash of the one he did not die for.'),
  ],
  onLost: [
    threadMark('soul_diminishment', 'Would not set a stone on ground he had run from'),
    threadSeed(TEMPLAR_THE_TREELINE_AGAIN_ID, THREAD_CLOSE_DELAY_TICKS, 'The riders who burned the shrine have heard that the village is building again.'),
    threadEvent('A village laid the first stone of its new shrine without {name}, who had been asked.'),
  ],
  wonEnding: {
    overview:
      'The walls are knee high. {name} works on them most days, badly, with the men he led up the track. ' +
      'He still prays to nobody. But on the day he set the stone he felt, for the length of a breath, that somebody had watched him do it. ' +
      '{cast:edda} says he looked over his shoulder. He says he did not.',
    changes: [
      personChange(
        'templar_ash_won_edda', 'edda', 'looked over his shoulder',
        '{cast:edda} says he looked over his shoulder when he set the stone. She thinks something is there.',
        'gain',
      ),
      hookChange(
        'templar_ash_won_walls', 'Walls Knee High', 'knee high',
        'The new shrine\'s walls are knee high, and his stone is under them. He has a reason to stand on that ground now.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The miller\'s boy laid the stone, because somebody had to. He is nine. ' +
      '{name} watched from the treeline, where the riders had come from. ' +
      '{cast:edda} saw him there. She did not wave, and she did not tell anyone.',
    changes: [
      personChange(
        'templar_ash_lost_edda', 'edda', 'saw him there',
        '{cast:edda} saw him there at the treeline and told no one. She has stopped coming to fetch him.',
        'loss',
      ),
      hookChange(
        'templar_ash_lost_stone', 'Another Hand\'s Stone', 'laid the stone',
        'A boy of nine laid the stone that custom gave to him. The shrine will stand without anything of his in it.',
        'loss',
      ),
    ],
  },
});

export const TEMPLAR_THE_TREELINE_AGAIN: UnifiedActionTemplate = threadScene({
  id: TEMPLAR_THE_TREELINE_AGAIN_ID,
  name: 'The Treeline Again',
  reach: 'iron',
  difficulty: TREELINE_AGAIN_DIFFICULTY,
  stakes: {
    goal: 'stand at the gate with the village behind him',
    risk: 'lead them up the goat track a second time',
    won: 'stood at the gate with the village behind him',
    lost: 'led them up the goat track a second time',
  },
  description: 'The riders who burned the shrine are coming back for what the village has built. This time the village does not want to run.',
  purposeLine: 'Stand this time',
  cast: [edda],
  scene:
    '{cast:edda} comes out of the treeline before dawn, running, as she did the first time. The riders are back. Fewer than twenty now, and hungrier. ' +
    'The village has a shrine half built and a harvest in. It has had enough of the hills. The men have brought scythes and a boar spear to the gate and are looking at {name}. ' +
    'There is still time to reach the goat track. He knows the way better than anyone. ' +
    'His sword is across his knees, where it was the first morning.',
  won: '{name} stood up with the sword and put the men with scythes where the wall was highest. The riders came out of the trees, saw a gate with people in it, and stopped. Two tried it. The rest went looking for an easier village.',
  lost: '{name} had them on the goat track before the first rider showed. Nobody argued for long. From the hill they watched the new walls pulled down with ropes and horses.',
  dealTags: ['might', 'peril'],
  cards: [
    {
      id: 'templar.stand_behind_him',
      name: 'Stand Behind Him',
      sphere: 'spirit',
      cost: 2,
      picture: 'generic.blessing',
      effect: 'Stand at his back in the gate, close enough that for once he knows he is not praying to nobody.',
      won: 'He felt something at his back that was not the wall, and his legs stayed under him.',
      lost: 'He felt something at his back, and did not trust it, having been answered by nothing for so long.',
    },
    {
      id: 'templar.root_his_legs',
      name: 'Root His Legs',
      sphere: 'force',
      cost: 1,
      picture: 'generic.strength',
      effect: 'Hold the legs that carried him away the first time.',
      won: 'His legs wanted the goat track, and could not have it.',
      lost: 'His legs were held, and he used his voice, and sent the others running first.',
    },
  ],
  told: {
    initiation: 'The riders who burned the shrine have come back, and the village is looking at {name}.',
    success: '{name} stood at the shrine gate with the village behind him, and the riders went elsewhere.',
    failure: '{name} led the village up the goat track a second time, and the riders pulled down what it had built.',
  },
  onWon: [
    threadSeed(TEMPLAR_THE_WORDS_ID, THREAD_AFTER_DELAY_TICKS, 'An old woman in the village is dying, and the shrine has no priest.'),
    threadBond('edda', true),
    { kind: 'reputation_tally', key: 'iron.positive', delta: 1 },
    threadEvent('{name} held a half-built shrine with a sword and a dozen men with scythes. The riders did not press it.'),
  ],
  onLost: [
    threadSeed(TEMPLAR_THE_WORDS_ID, THREAD_AFTER_DELAY_TICKS, 'An old woman in the village is dying, and the shrine has no priest.'),
    threadBond('edda', false),
    threadMark('reputation_note', 'Led the village to the hills a second time'),
    threadEvent('The village followed {name} to the hills a second time. The riders pulled down the new shrine with ropes.'),
  ],
  wonEnding: {
    overview:
      'One of the scythe men has a cut that will scar. Nobody died. ' +
      '{name} can look at his sword. He cleaned it that night and found he was talking while he did it, quietly, to no altar in particular. ' +
      '{cast:edda} says the village has started calling the place by his name. He has asked them not to.',
    changes: [
      personChange(
        'templar_tree_won_edda', 'edda', 'calling the place by his name',
        '{cast:edda} says the village is calling the place by his name. She ran out of the treeline twice, and the second time he stayed.',
        'gain',
      ),
      hookChange(
        'templar_tree_won_gate', 'A Gate With People In It', 'talking',
        'He was talking while he cleaned the sword, to no altar in particular. Something may have been listening.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'Nobody died, the second time either. He is very good at the goat track. ' +
      'The village will not build a third shrine. The men took their scythes home and did not look at him. ' +
      '{cast:edda} said that the first time he had saved them, and the second time he had only moved them.',
    changes: [
      personChange(
        'templar_tree_lost_edda', 'edda', 'only moved them',
        '{cast:edda} says that the second time he only moved them. She will not run to him a third time.',
        'loss',
      ),
      hookChange(
        'templar_tree_lost_shrine', 'No Third Shrine', 'will not build a third shrine',
        'The village will not build a third shrine. The riders know now that it empties when they come.',
        'loss',
      ),
    ],
  },
});

export const TEMPLAR_THE_NEXT_ONE_TO_RUN: UnifiedActionTemplate = threadScene({
  id: TEMPLAR_THE_NEXT_ONE_TO_RUN_ID,
  name: 'The Next One To Run',
  reach: 'iron',
  difficulty: NEXT_ONE_TO_RUN_DIFFICULTY,
  stakes: {
    goal: 'hold the shrine gate against the reeve\'s men',
    risk: 'hand the deserter over to the reeve\'s men',
    won: 'held the shrine gate against the reeve\'s men',
    lost: 'handed the deserter over to the reeve\'s men',
  },
  description: 'A deserter has claimed the shrine ground {name} once stood on, and the reeve\'s men have come for him.',
  purposeLine: 'Hold the gate',
  cast: [coll, edda],
  scene:
    '{cast:coll} is nineteen. He walked away from the lord\'s levy with a spear that was not his, and he has run two days to put his hand on the shrine stones and say the old words. ' +
    'He says them wrong. He does not know what happened to the last man who said them here. ' +
    'Four of the reeve\'s men are at the gate. They are not a mob. They have a warrant with a seal on it, they are polite, and the law is on their side in every court but this one. ' +
    '{cast:edda} has come up the path behind them. She does not say anything. She wants to see whether the ground is the same for a boy she has no quarrel with. ' +
    '{name} is in the gate. It is the same gate.',
  won: '{name} read the warrant, handed it back, and said the ground did not answer to seals. He did not draw. The reeve\'s men looked at the three old graves by the wall and decided to wait outside it.',
  lost: '{name} read the warrant and found nothing wrong with it. He stepped aside. {cast:coll} was still holding on to the stones when they took him by the collar.',
  dealTags: ['presence', 'peril'],
  cards: [
    {
      id: 'templar.the_same_gate',
      name: 'The Same Gate',
      sphere: 'time',
      cost: 2,
      picture: 'generic.memory',
      effect: 'Lay the morning of the twenty riders over this one, so that he is standing in both.',
      won: 'For a breath there were twenty riders in the road, not four men with a paper. Four men with a paper were nothing.',
      lost: 'For a breath there were twenty riders in the road. Then there were four decent men doing their work, and he had no quarrel with them.',
    },
    {
      id: 'templar.root_his_heels',
      name: 'Root His Heels',
      sphere: 'matter',
      cost: 1,
      picture: 'generic.matter',
      effect: 'Make the threshold stone hold his boots the way it holds the gateposts.',
      won: 'His heels would not lift. By the time they would, he had already said no.',
      lost: 'His heels held for a moment. Then he found that a man can step aside without lifting them much.',
    },
  ],
  told: {
    initiation: 'A deserter has claimed sanctuary at the shrine {name} once held, and the reeve\'s men are at its gate with a warrant.',
    success: '{name} held the shrine gate against the reeve\'s warrant, without drawing his sword.',
    failure: '{name} read the reeve\'s warrant and stepped out of the shrine gate.',
  },
  onWon: [
    threadBond('coll', true),
    threadBond('edda', true),
    { kind: 'reputation_tally', key: 'iron.positive', delta: 1 },
    threadEvent('{name} kept the reeve\'s men out of a shrine for {cast:coll}, a deserter he had never seen before.'),
  ],
  onLost: [
    threadBond('edda', false),
    threadMark('reputation_note', 'Let the reeve\'s men take a boy off the shrine ground'),
    threadEvent('{cast:coll} claimed sanctuary at the old shrine and was taken from it by the reeve\'s men. {name} let them pass.'),
  ],
  wonEnding: {
    overview:
      'The reeve came himself on the third day, annoyed, and agreed that the boy would give back the spear and serve out his term digging the lord\'s ditches and not in his line. ' +
      'It is not mercy. It is what a reeve does when a gate will not open and he has a harvest to see to. ' +
      '{cast:edda} said that she had thought it was only bandits he was stubborn about. She brought {cast:coll} bread. She said somebody once did that for a stranger on a wall.',
    changes: [
      personChange(
        'templar_next_won_coll', 'coll', 'digging the lord\'s ditches',
        '{cast:coll} is digging the lord\'s ditches and not hanging from his gallows. He still says the old words wrong.',
        'gain',
      ),
      hookChange(
        'templar_next_won_ground', 'Ground That Holds', 'holds against a warrant',
        'The shrine ground holds against a warrant now, as well as against riders. The reeve has made a note of who stands in its gate.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      'A deserter with a stolen spear is hanged; that is the law, and it was done properly, in the market town, a week later. ' +
      'Nobody could say {name} did wrong. The warrant was good. ' +
      '{cast:edda} said the shrine was a wall with a gate in it now, and that the village already had one of those.',
    changes: [
      personChange(
        'templar_next_lost_edda', 'edda', 'a wall with a gate in it',
        '{cast:edda} says the shrine is a wall with a gate in it. She watched it open for a seal.',
        'loss',
      ),
      hookChange(
        'templar_next_lost_words', 'The Old Words', 'old words bought him nothing',
        'A boy ran two days to that shrine, and the old words bought him nothing. People will stop teaching them.',
        'loss',
      ),
    ],
  },
});

export const TEMPLAR_THE_WORDS: UnifiedActionTemplate = threadScene({
  id: TEMPLAR_THE_WORDS_ID,
  name: 'The Words',
  reach: 'star',
  difficulty: THE_WORDS_DIFFICULTY,
  stakes: {
    goal: 'say the shrine\'s words over a dying woman',
    risk: 'tell her he is not the one to say them',
    won: 'said the shrine\'s words over a dying woman',
    lost: 'told her he was not the one to say them',
  },
  description: 'An old woman of the village is dying and wants the shrine\'s words. There is no priest. They have sent for {name}.',
  purposeLine: 'Say the words',
  cast: [edda],
  scene:
    '{cast:edda} has not run this time. She walked, and she knocked. ' +
    'Her grandmother is dying, slowly and in her right mind, and wants the shrine\'s words said over her before she goes. The shrine has not had a priest since before the first fire. ' +
    '{name} is the only one left who kept its hours. He knows the words. He has said them every dawn for years, to a god who has never once answered, and he has never said them for anyone but himself. ' +
    '{cast:edda} says her grandmother does not need him to be sure. She needs him to be loud enough to hear.',
  won: '{name} knelt by the bed and said them, all of them, in the voice he uses for giving orders. Halfway through, the old woman began saying them with him.',
  lost: '{name} said the words should come from someone they would be true from. {cast:edda} said her grandmother had asked for him by name, and went home to say them herself, as much as she knew.',
  dealTags: ['presence', 'lore'],
  cards: [
    {
      id: 'templar.the_dawn_hours',
      name: 'The Dawn Hours',
      sphere: 'time',
      cost: 1,
      picture: 'generic.memory',
      effect: 'Stack every dawn he has said them alone behind his voice, so that the words come without his deciding.',
      won: 'The words came the way they come at dawn, before he was awake enough to doubt them.',
      lost: 'The words rose as they do at dawn, and he was awake, and he stopped them.',
    },
    {
      id: 'templar.an_answer_this_once',
      name: 'An Answer, This Once',
      sphere: 'spirit',
      cost: 2,
      picture: 'generic.blessing',
      effect: 'Let the room go still around him for a moment, as a room does when something is listening.',
      won: 'The room went still. He had waited years for that and it frightened him badly. He kept going.',
      lost: 'The room went still. He told himself it was the wind dropping, and that he would not lie to a dying woman about it.',
    },
  ],
  told: {
    initiation: 'A dying woman has asked for the shrine\'s words, and {name} is the only one left who knows them all.',
    success: '{name} said the shrine\'s words over a dying woman, aloud, to the end.',
    failure: '{name} would not say the shrine\'s words over a dying woman, because he did not know that anyone heard them.',
  },
  onWon: [
    threadBond('edda', true),
    { kind: 'reputation_tally', key: 'star.positive', delta: 1 },
    threadEvent('{name} said the shrine\'s rites at a deathbed in the village. He is not a priest. Nobody else knew the words.'),
  ],
  onLost: [
    threadBond('edda', false),
    threadMark('soul_diminishment', 'Kept his prayers to himself when a dying woman asked for them'),
    threadEvent('{cast:edda} said what she knew of the shrine\'s words over her grandmother. {name}, who knows them all, was not there.'),
  ],
  wonEnding: {
    overview:
      'She died two nights later, easily. The village has asked him since for a naming and for a blessing on the seed corn, and he has done both, badly at first. ' +
      'He still does not know that anything hears him. He has found that this is not the question people are asking. ' +
      '{cast:edda} said her grandmother\'s last sensible remark was that he gabbled the middle part.',
    changes: [
      personChange(
        'templar_words_won_edda', 'edda', 'sends people to him',
        '{cast:edda} sends people to him now when they want the words said. She tells them he gabbles the middle.',
        'gain',
      ),
      hookChange(
        'templar_words_won_hours', 'The Hours, Kept Aloud', 'for other people',
        'He says the shrine\'s words for other people now. It has had no priest in a generation, and it has him.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:edda} knew the first part and the last line. Her grandmother died between them, patiently. ' +
      '{name} said the whole of it at dawn, as he always does, alone, facing the hill. ' +
      'He has kept faith for years with a god who does not answer, and when someone asked him for a little of it he would not answer either.',
    changes: [
      personChange(
        'templar_words_lost_edda', 'edda', 'said them herself',
        '{cast:edda} said them herself, the part she knew. She will not knock on his door again.',
        'loss',
      ),
      hookChange(
        'templar_words_lost_dawn', 'Said To Nobody', 'alone, at dawn',
        'He still says the words alone, at dawn. When he is gone nobody in the village will know the middle part.',
        'loss',
      ),
    ],
  },
});

export const FIRST_THREAD_TEMPLAR: readonly UnifiedActionTemplate[] = [
  TEMPLAR_THREE_DEAD_MEN,
  TEMPLAR_SANCTUARY,
  TEMPLAR_ASH,
  TEMPLAR_THE_TREELINE_AGAIN,
  TEMPLAR_THE_NEXT_ONE_TO_RUN,
  TEMPLAR_THE_WORDS,
];
