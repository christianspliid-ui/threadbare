/**
 * The Apostle's own thread: the cart at the village's edge.
 *
 * His opening scene (`CO-APOSTLE`) has him coughing in a plague village, where only the
 * boy Edric has noticed, and a carter who will take one person out at dawn. He stays
 * with the dying (pole a), or he leaves on the cart (pole b).
 *
 * - Stayed: `proof` (he lived, and the village has decided that faith is why, and has
 *   stopped keeping the sick apart), then `edrics_cough` (the boy is coughing now, and
 *   the cart comes at dawn).
 * - Left: `why_he_went` (Edric has walked out of the village to find him, and asks),
 *   then `the_road_back` (the carter is going back in with lime and food, and there is
 *   room on the seat).
 *
 * The half-measure (he sent Edric out on the cart and stayed, sick) goes the first way,
 * so those scenes say only that the boy is beside him now, and never that the boy was
 * there throughout. Shape: `first-thread-shared.ts`.
 */

import type { UnifiedActionTemplate } from '../../types/unifiedAction';
import {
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

export const APOSTLE_PROOF_ID = 'first.apostle.proof';
export const APOSTLE_EDRICS_COUGH_ID = 'first.apostle.edrics_cough';
export const APOSTLE_WHY_HE_WENT_ID = 'first.apostle.why_he_went';
export const APOSTLE_THE_ROAD_BACK_ID = 'first.apostle.the_road_back';

/** Taking a comfort away from the dying. */
const PROOF_DIFFICULTY = 0.55;
/** Sending away the one person he has. */
const EDRICS_COUGH_DIFFICULTY = 0.6;
/** Saying "I was afraid" to a boy who was not. */
const WHY_HE_WENT_DIFFICULTY = 0.55;
/** Walking back into the place he was carried out of. */
const THE_ROAD_BACK_DIFFICULTY = 0.6;

const edric = threadPerson('edric', 'Edric', 'civilian', 'boy_from_the_plague_village');
const berta = threadPerson('berta', 'Berta Lund', 'elder', 'eldest_of_the_plague_village');
const garth = threadPerson('garth', 'Garth Wooler', 'laborer', 'the_carter');

export const APOSTLE_PROOF: UnifiedActionTemplate = threadScene({
  id: APOSTLE_PROOF_ID,
  name: 'Proof',
  reach: 'star',
  difficulty: PROOF_DIFFICULTY,
  stakes: {
    goal: 'tell them he lived by luck, and to keep apart',
    risk: 'let them believe that faith kept him alive',
    won: 'told them he lived by luck, and to keep apart',
    lost: 'let them believe that faith kept him alive',
  },
  description: '{name} caught the sickness and did not die. The village has decided what that proves, and has stopped keeping its sick apart.',
  purposeLine: 'Say it was luck',
  cast: [berta, edric],
  scene:
    '{name} was sick for a month in the plague village, and did not die. Nobody expected that, himself least of all. ' +
    'The village has decided what it means. {cast:berta}, who is the eldest left, says it to everyone: the preacher stayed, and believed, and was spared. So belief spares. ' +
    'They have stopped keeping the sick in the sick-house. They are bringing them to him, to sit close, to touch his sleeve. Families are sleeping in one room again, the well and the fevered together. ' +
    '{cast:edric} is beside him with the water jug. He has said nothing, as usual. He has counted, though. There were four new coughs this week. Last week there were none.',
  won: '{name} stood on the well-head and told them the truth: he did not know why he had lived, and it was not his faith, since better people than him had believed and died in that sick-house. He told them to keep the sick apart, as before, and to touch nobody\'s sleeve.',
  lost: '{name} looked at their faces, and could not take it from them. He said that such things were not for him to explain. {cast:berta} said: you see, he does not deny it.',
  dealTags: ['presence', 'social'],
  cards: [
    {
      id: 'apostle.four_new_coughs',
      name: 'Four New Coughs',
      sphere: 'entropy',
      cost: 1,
      picture: 'generic.decay',
      effect: 'Carry the sound of the four new coughs to him across the village, one after another.',
      won: 'He heard each of the four, and knew whose comfort had paid for them.',
      lost: 'He heard each of the four, and prayed for them, and that felt like doing something.',
    },
    {
      id: 'apostle.a_plain_sermon',
      name: 'A Plain Sermon',
      sphere: 'spirit',
      cost: 2,
      picture: 'generic.light',
      effect: 'Strip his preaching voice down to the one he uses at a bedside, where nothing is promised.',
      won: 'He spoke as he does to one dying person, and the whole village heard that it was true.',
      lost: 'He reached for the bedside voice, and the pulpit one came out, as it does in front of a crowd.',
    },
  ],
  told: {
    initiation: 'The plague village believes {name}\'s faith spared him, and has stopped keeping its sick apart.',
    success: '{name} told the plague village that he lived by luck, and to keep its sick apart.',
    failure: '{name} let the plague village go on believing that faith had spared him.',
  },
  onWon: [
    threadBond('edric', true),
    threadBond('berta', false),
    { kind: 'reputation_tally', key: 'star.positive', delta: 1 },
    threadSeed(APOSTLE_EDRICS_COUGH_ID, THREAD_CLOSE_DELAY_TICKS, 'The sick-house is in use again and the new coughs have slowed. The boy who carries his water has been quiet, even for him.'),
    threadEvent('{name} told the plague village from the well-head that it was luck and not faith that spared him.'),
  ],
  onLost: [
    threadBond('berta', true),
    threadMark('soul_diminishment', 'Let the dying believe his faith had spared him, when he knew it had not'),
    threadSeed(APOSTLE_EDRICS_COUGH_ID, THREAD_CLOSE_DELAY_TICKS, 'The sick are brought to touch his sleeve. The boy who carries his water has been quiet, even for him.'),
    threadEvent('{cast:berta} tells the plague village that the preacher does not deny it. The sick-house stands empty.'),
  ],
  wonEnding: {
    overview:
      'Some of them wept. {cast:berta} called him a poor sort of preacher, to take hope from the dying, and she was not wholly wrong. ' +
      'The sick-house filled again. The new coughs slowed, and then for nine days there were none. ' +
      '{cast:edric} said, that night, the longest thing he has said: that he had been afraid {name} would let them. He did not say what he would have done then.',
    changes: [
      personChange(
        'apostle_proof_won_edric', 'edric', 'started to talk',
        '{cast:edric} had been afraid {name} would let them believe it. He stays, and he has started to talk.',
        'gain',
      ),
      personChange(
        'apostle_proof_won_berta', 'berta', 'a poor sort of preacher',
        '{cast:berta} calls him a poor sort of preacher. She keeps the sick apart all the same.',
        'loss',
      ),
    ],
  },
  lostEnding: {
    overview:
      'They went on bringing the sick to him. He sat with every one. He did not catch it again, and that seemed to them to settle the matter. ' +
      'There were eleven new coughs the week after. {cast:berta} said that those ones had not believed hard enough. ' +
      '{cast:edric} has stopped bringing the water himself. He leaves the jug at the door.',
    changes: [
      personChange(
        'apostle_proof_lost_edric', 'edric', 'leaves the jug at the door',
        '{cast:edric} leaves the jug at the door now. He counted the coughs, and knows what the silence cost.',
        'loss',
      ),
      hookChange(
        'apostle_proof_lost_coughs', 'Eleven New Coughs', 'eleven new coughs',
        'There were eleven new coughs the week after. He is their proof, and the proof is killing them.',
        'loss',
      ),
    ],
  },
});

export const APOSTLE_EDRICS_COUGH: UnifiedActionTemplate = threadScene({
  id: APOSTLE_EDRICS_COUGH_ID,
  name: 'Edric\'s Cough',
  reach: 'star',
  difficulty: EDRICS_COUGH_DIFFICULTY,
  stakes: {
    goal: 'carry the boy to the cart and send him out',
    risk: 'keep the boy beside him and nurse him there',
    won: 'carried the boy to the cart and sent him out',
    lost: 'kept the boy beside him and nursed him there',
  },
  description: 'The boy who brings {name} water has started to cough. The carter will be at the village\'s edge at dawn, for one person who can walk.',
  purposeLine: 'Put him on the cart',
  cast: [edric, garth],
  scene:
    '{cast:edric} has started to cough. He hid it for two days, the way {name} once hid his own, and {name} knew the sound through a wall. ' +
    'It is early yet. He can still walk. The carter, {cast:garth}, comes to the edge of the village at dawn, as he does once a week, and will take one person out who can get to him on their own feet. Two valleys over there is clean water and a dry barn. ' +
    'The boy says that he is not going. He says that {name} did not go. He says it as though it settled things. ' +
    'He is the only person in this village who has ever brought {name} anything. If he goes, there is nobody.',
  won: '{name} did not argue with him. He picked the boy up before dawn, coughing and furious, and carried him to the village\'s edge himself, and set him on his feet in front of the carter so that it would count. He told {cast:garth} where to take him.',
  lost: '{name} said that he would nurse the boy himself, here, as he had nursed the others. He made up a bed beside his own. At dawn they both heard the cart wait, and then go.',
  dealTags: ['might', 'presence'],
  cards: [
    {
      id: 'apostle.light_as_a_child',
      name: 'Light As A Child',
      sphere: 'force',
      cost: 1,
      picture: 'generic.strength',
      effect: 'Take the boy\'s weight out of his arms, so that a man a month out of his own sickbed can carry him that far.',
      won: 'The boy weighed nothing, and there was no excuse to set him down short of the cart.',
      lost: 'The boy weighed nothing. He held him, and did not move toward the door.',
    },
    {
      id: 'apostle.an_empty_room',
      name: 'An Empty Room',
      sphere: 'spirit',
      cost: 2,
      picture: 'generic.blessing',
      effect: 'Let him feel now what the room will be like without the boy, so that it cannot ambush him at the cart.',
      won: 'He had already felt the empty room, and found that he could stand in it.',
      lost: 'He felt the empty room, and it decided him the wrong way.',
    },
  ],
  told: {
    initiation: 'The boy who tends {name} in the plague village has started to cough, and the cart comes at dawn.',
    success: '{name} carried the coughing boy to the carter and sent him out of the plague village.',
    failure: '{name} kept the coughing boy beside him in the plague village, and the cart left without him.',
  },
  onWon: [
    threadBond('edric', true),
    threadBond('garth', true),
    { kind: 'reputation_tally', key: 'heart.positive', delta: 1 },
    threadEvent('{name} carried {cast:edric} to the cart at dawn. {cast:garth} took him two valleys over, to clean water.'),
  ],
  onLost: [
    threadBond('edric', false),
    threadMark('debt', 'Kept a sick boy in the plague village because he could not bear to be alone there'),
    threadEvent('{cast:garth}\'s cart waited at the village\'s edge at dawn and left empty. {cast:edric} is in the bed beside {name}\'s.'),
  ],
  wonEnding: {
    overview:
      '{cast:edric} did not look back from the cart. He was too angry. {cast:garth} said, taking up the reins, that he had carried a good many out of that village and never one who was put on by somebody staying. ' +
      'Word came in three weeks, with the lime: the boy is mending, and eats like two. ' +
      '{name} fetches his own water now. He stayed, once, because he could not leave. He has learned that it is possible to stay and still send somebody away.',
    changes: [
      personChange(
        'apostle_cough_won_edric', 'edric', 'the boy is mending',
        '{cast:edric} is two valleys over, and the boy is mending. He is angry, and alive to be.',
        'gain',
      ),
      personChange(
        'apostle_cough_won_garth', 'garth', 'put on by somebody staying',
        '{cast:garth} never before carried one who was put on by somebody staying. He brings {name} word with the lime.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'He nursed the boy as well as anybody could, in that place. He did not sleep for nine days. ' +
      '{cast:edric} is alive. He will not run again as he used to. His chest whistles on the stairs, and he is eleven. ' +
      'He has never said that there was a cart. {name} hears it every week, at dawn, waiting at the village\'s edge, and then going.',
    changes: [
      personChange(
        'apostle_cough_lost_edric', 'edric', 'chest whistles on the stairs',
        '{cast:edric} lived, and his chest whistles on the stairs. He has never said that there was a cart.',
        'loss',
      ),
      hookChange(
        'apostle_cough_lost_cart', 'The Cart At Dawn', 'hears it every week',
        'He hears it every week: the cart that would have taken the boy to clean water. He kept him for his own sake.',
        'loss',
      ),
    ],
  },
});

export const APOSTLE_WHY_HE_WENT: UnifiedActionTemplate = threadScene({
  id: APOSTLE_WHY_HE_WENT_ID,
  name: 'Why He Went',
  reach: 'star',
  difficulty: WHY_HE_WENT_DIFFICULTY,
  stakes: {
    goal: 'tell the boy he was afraid to die there',
    risk: 'tell the boy he went out to fetch help',
    won: 'told the boy he was afraid to die there',
    lost: 'told the boy he went out to fetch help',
  },
  description: '{name} is mending in a barn two valleys from the plague village. The boy who brought him water there has walked out to find him.',
  purposeLine: 'Say he was afraid',
  cast: [edric],
  scene:
    '{name} is mending in a barn two valleys over. He has not preached since the cart. He has not known what he would say. ' +
    '{cast:edric} is standing in the barn door. He has walked out of the plague village by himself, which is not allowed, and two valleys, which is far for a boy. He is thinner. ' +
    'He does not ask how {name} is. He says that the people in the sick-house keep asking where the preacher went, and nobody knows what to tell them. He has come to find out what to tell them. ' +
    'He is the one who brought the water and said nothing. He is saying nothing now, and waiting.',
  won: '{name} told him to say this: that the preacher was sick, and was afraid, and wanted to live more than he wanted to stay. He said it had not felt like a choice at the time, and that it had been one. {cast:edric} repeated it back, to be sure he had it right.',
  lost: '{name} said to tell them that he had gone out to find help, and medicine, and would send it. {cast:edric} looked round the barn: the straw, the blanket, the bowl. He said he would tell them that.',
  dealTags: ['presence', 'insight'],
  cards: [
    {
      id: 'apostle.the_boy_in_the_doorway',
      name: 'The Boy In The Doorway',
      sphere: 'time',
      cost: 1,
      picture: 'generic.memory',
      effect: 'Put the two doorways together for him: this one, and the one he looked back at from the trees.',
      won: 'He saw the boy in both doorways at once, and knew that the boy had seen everything the first time.',
      lost: 'He saw the boy in both doorways, and could not meet his eye in either.',
    },
    {
      id: 'apostle.no_pulpit',
      name: 'No Pulpit',
      sphere: 'mind',
      cost: 2,
      picture: 'generic.focus',
      effect: 'Take every fine phrase out of his head, so that he has only short words to answer with.',
      won: 'He had no phrases, only the short words, and the short words were: I was afraid.',
      lost: 'The phrases went, and he found a short lie, since short lies exist too.',
    },
  ],
  told: {
    initiation: 'The boy from the plague village has walked two valleys to ask {name} what to tell the dying about where he went.',
    success: '{name} told the boy to say that the preacher was afraid, and wanted to live.',
    failure: '{name} told the boy to say that the preacher had gone out to fetch help.',
  },
  onWon: [
    threadBond('edric', true),
    { kind: 'reputation_tally', key: 'star.positive', delta: 1 },
    threadSeed(APOSTLE_THE_ROAD_BACK_ID, THREAD_CLOSE_DELAY_TICKS, 'The plague village has been told plainly why its preacher left. The carter goes back in at the week\'s end, and the preacher is on his feet.'),
    threadEvent('{name} sent word to the plague village by {cast:edric}: he left because he was afraid.'),
  ],
  onLost: [
    threadBond('edric', false),
    threadMark('concealed_action', 'Sent word to the dying that he had left them to fetch help'),
    threadSeed(APOSTLE_THE_ROAD_BACK_ID, THREAD_CLOSE_DELAY_TICKS, 'The plague village has been told that its preacher went for help, and is waiting for it. The carter goes back in at the week\'s end.'),
    threadEvent('{cast:edric} carried word back to the plague village: the preacher has gone for help and will send it.'),
  ],
  wonEnding: {
    overview:
      '{cast:edric} said that the people in the sick-house would understand afraid. He said they were all afraid. He said that what they would not have understood was a lie. ' +
      'He stayed the night in the barn and ate what there was. He asked whether {name} would preach again. {name} said he did not know what a man who ran could preach. ' +
      'The boy said: that. He said it as though it were obvious.',
    changes: [
      personChange(
        'apostle_went_won_edric', 'edric', 'would understand afraid',
        '{cast:edric} says the sick-house would understand afraid. He has not written {name} off, and has told him what to preach.',
        'gain',
      ),
      hookChange(
        'apostle_went_won_that', 'What A Man Who Ran Could Preach', 'what a man who ran could preach',
        'He did not know what a man who ran could preach. The boy told him: that.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:edric} carried the message back, word for word, since he is an honest boy. The sick-house took heart from it. They have set a watch on the road for the help that is coming. ' +
      'There is no help. There is a man in a barn with a blanket. ' +
      'He has given the dying something to wait for. He will now have to find it, or be the second thing that left them.',
    changes: [
      personChange(
        'apostle_went_lost_edric', 'edric', 'carried the message back',
        '{cast:edric} carried the message back, word for word. He saw the barn, and knows there is no help in it.',
        'loss',
      ),
      hookChange(
        'apostle_went_lost_watch', 'A Watch On The Road', 'set a watch on the road',
        'The sick-house has set a watch on the road for help that he invented. He has made a promise he had no means to keep.',
        'loss',
      ),
    ],
  },
});

export const APOSTLE_THE_ROAD_BACK: UnifiedActionTemplate = threadScene({
  id: APOSTLE_THE_ROAD_BACK_ID,
  name: 'The Road Back',
  reach: 'star',
  difficulty: THE_ROAD_BACK_DIFFICULTY,
  stakes: {
    goal: 'ride back into the village on the cart',
    risk: 'send the cart in with a blessing',
    won: 'rode back into the village on the cart',
    lost: 'sent the cart in with a blessing',
  },
  description: 'The carter is going back to the plague village with lime and food. {name} is well again, and there is room on the seat.',
  purposeLine: 'Get up on the seat',
  cast: [garth, edric],
  scene:
    '{cast:garth} the carter is loading for the plague village: lime, flour, a cask of clean water. He goes as far as the edge and no further, as always. ' +
    '{name} is on his feet. The cough is gone. A man who has had it and lived does not often take it twice. {cast:garth} has said so, looking at the sky and not at him. ' +
    '{cast:edric} is already sitting on the tailboard. He is going back whatever happens. That is where his people are. ' +
    'There is room on the seat. The village would see him come down the road on the same cart that took him out. Or he could bless the load, and the boy, and stand in the barn door and watch them go.',
  won: '{name} got up on the seat. At the village\'s edge he got down, took the flour sack on his own shoulder, and walked in past the last house in daylight, where everybody could see who it was.',
  lost: '{name} laid his hand on the flour and the lime and said the words over them. He said them well. {cast:edric} did not bow his head for it. The cart went up the road with the boy on the tailboard, looking back.',
  dealTags: ['journey', 'presence'],
  cards: [
    {
      id: 'apostle.a_hand_up',
      name: 'A Hand Up',
      sphere: 'force',
      cost: 1,
      picture: 'generic.strength',
      effect: 'Put the strength back in his legs for the one step from the road to the cart seat.',
      won: 'His leg took the step before the rest of him had finished deciding.',
      lost: 'His legs were strong enough. He used them to stand where he was.',
    },
    {
      id: 'apostle.the_same_road',
      name: 'The Same Road',
      sphere: 'spirit',
      cost: 2,
      picture: 'generic.oath',
      effect: 'Ease the shame of being seen to come back, which is heavier than the fear of the sickness.',
      won: 'For the length of the road he did not mind who saw him on it.',
      lost: 'He could have faced the sickness. He could not face the faces.',
    },
  ],
  told: {
    initiation: 'The carter is going back to the plague village with supplies, and {name} is well enough to ride with him.',
    success: '{name} rode back to the plague village on the cart that took him out, and walked in by daylight.',
    failure: '{name} blessed the cart for the plague village and stayed in the barn.',
  },
  onWon: [
    threadBond('edric', true),
    threadBond('garth', true),
    { kind: 'reputation_tally', key: 'star.positive', delta: 1 },
    threadEvent('{name} walked back into the plague village in daylight with a flour sack on his shoulder. {cast:edric} walked in beside him.'),
  ],
  onLost: [
    threadBond('edric', false),
    threadMark('reputation_note', 'Blessed a cart for the plague village from the safe end of the road'),
    threadEvent('{cast:garth}\'s cart went back to the plague village with lime, flour, and a blessing. {cast:edric} went with it.'),
  ],
  wonEnding: {
    overview:
      'Nobody cheered. A woman in the last house shut her door on him. Another asked what he had come back for, and he showed her the flour. ' +
      'He did not take the sickness a second time. He sat in the sick-house as before, and this time he had nothing to hide in his sleeve. ' +
      '{cast:edric} brought him water that evening and said nothing, in the old way. It was not the old silence.',
    changes: [
      personChange(
        'apostle_road_won_edric', 'edric', 'brought him water that evening',
        '{cast:edric} brought him water that evening. He walked in beside him, and that is the boy\'s answer.',
        'gain',
      ),
      personChange(
        'apostle_road_won_garth', 'garth', 'the edge and no further',
        '{cast:garth} goes as far as the edge and no further. He has carried one man out and the same man back.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The flour and the lime were welcome. The blessing was reported, and received in silence. ' +
      '{cast:edric} went back into the sick-house and has not walked out again. Word came with the carter that he has the cough. ' +
      '{name} has begun to preach again, in the valley towns, on courage. He is said to be very moving. He has not asked {cast:garth} for news this week.',
    changes: [
      personChange(
        'apostle_road_lost_edric', 'edric', 'he has the cough',
        '{cast:edric} went back alone, and now he has the cough. He looked back from the tailboard the whole way.',
        'loss',
      ),
      hookChange(
        'apostle_road_lost_courage', 'A Sermon On Courage', 'on courage',
        'He preaches in the valley towns, on courage, and is said to be very moving. The village he left has stopped asking where he went.',
        'loss',
      ),
    ],
  },
});

export const FIRST_THREAD_APOSTLE: readonly UnifiedActionTemplate[] = [
  APOSTLE_PROOF,
  APOSTLE_EDRICS_COUGH,
  APOSTLE_WHY_HE_WENT,
  APOSTLE_THE_ROAD_BACK,
];
