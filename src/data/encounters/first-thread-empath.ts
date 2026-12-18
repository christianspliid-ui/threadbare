/**
 * The Empath's own thread: who carries the fever.
 *
 * Her opening scene (`CO-EMPATH`) has the tenth sick child of the month at her door
 * while she is still running the ninth one's fever. She pulls the girl's fever into her
 * own blood (pole a), or the girl goes to the herbwife two villages over and lives
 * (pole b).
 *
 * - Took it: `the_door` (the girl's father, Joss Tanner, wants to keep her door shut
 *   for three days), then `a_little_of_it` (the girl, Pia, has started to feel other
 *   people's fevers and reaches for {name}'s).
 * - Did not: `the_slow_way` (the herbwife, Agnes Rowe, offers to teach her nursing that
 *   costs no blood), then `the_father_again` (Joss Tanner is back at the door with his
 *   second child).
 *
 * The half-measure (half the fever, and both of them sick in one room) goes the first
 * way: the fever went through her, which is what those scenes turn on.
 * Shape: `first-thread-shared.ts`.
 *
 * A season after either close: `five_in_one_house` (took it: a whole household is down at
 * once, more than one body can carry) and `sitting_with_agnes` (did not: the herbwife is
 * dying of nothing that can be taken, and asks only to be sat with).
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

export const EMPATH_THE_DOOR_ID = 'first.empath.the_door';
export const EMPATH_A_LITTLE_OF_IT_ID = 'first.empath.a_little_of_it';
export const EMPATH_THE_SLOW_WAY_ID = 'first.empath.the_slow_way';
export const EMPATH_THE_FATHER_AGAIN_ID = 'first.empath.the_father_again';
export const EMPATH_FIVE_IN_ONE_HOUSE_ID = 'first.empath.five_in_one_house';
export const EMPATH_SITTING_WITH_AGNES_ID = 'first.empath.sitting_with_agnes';

/** Letting somebody else say no for her. */
const THE_DOOR_DIFFICULTY = 0.55;
/** Being the one who is helped. */
const A_LITTLE_OF_IT_DIFFICULTY = 0.55;
/** Learning a second trade when the first is a gift. */
const THE_SLOW_WAY_DIFFICULTY = 0.5;
/** A night of cloths and water with the quick way in her hands. */
const THE_FATHER_AGAIN_DIFFICULTY = 0.6;
/** Doing a fifth of it herself and trusting frightened people with the rest. */
const FIVE_IN_ONE_HOUSE_DIFFICULTY = 0.55;
/** Keeping her hands in her lap beside someone she could give a month to. */
const SITTING_WITH_AGNES_DIFFICULTY = 0.5;

const joss = threadPerson('joss', 'Joss Tanner', 'laborer', 'father_of_the_tenth_child');
const pia = threadPerson('pia', 'Pia Tanner', 'civilian', 'the_tenth_child');
const agnes = threadPerson('agnes', 'Agnes Rowe', 'elder', 'herbwife_two_villages_over');

export const EMPATH_THE_DOOR: UnifiedActionTemplate = threadScene({
  id: EMPATH_THE_DOOR_ID,
  name: 'The Door',
  reach: 'veil',
  difficulty: THE_DOOR_DIFFICULTY,
  stakes: {
    goal: 'let him keep her door shut for three days',
    risk: 'get up and open the door herself',
    won: 'let him keep her door shut for three days',
    lost: 'got up and opened the door herself',
  },
  description: '{name} took the girl\'s fever and can barely stand. The girl\'s father has sat down on her doorstep and means to turn the next families away.',
  purposeLine: 'Let him keep the door',
  cast: [joss],
  scene:
    '{cast:joss} carried his daughter home well. Then he came back. He has sat down on {name}\'s doorstep with a blanket and a loaf, and he has not moved since. ' +
    'There are families on the path. He is telling them, one at a time, quite gently, that she is ill, and to come back in three days. Some of them have walked a long way. Some of them are crying. ' +
    '{name} can hear every word through the door. Her hands shake too much to lift a cup. There is white in her hair that was not there last week. ' +
    'She has never turned anyone away. Somebody is doing it for her, eight feet from her bed, in a carter\'s voice.',
  won: '{name} lay still and let him do it. She listened to three days of footsteps going back down the path. It was the hardest thing she had done all year, and she did it lying down.',
  lost: '{name} got up on the second morning, holding the wall, and opened the door past him. She said that he meant well. There was a boy on the path with a rattle in his chest, and she held out her hands.',
  dealTags: ['insight', 'presence'],
  cards: [
    {
      id: 'empath.heavy_blankets',
      name: 'Heavy Blankets',
      sphere: 'matter',
      cost: 1,
      picture: 'generic.matter',
      effect: 'Lay the weight of her own tiredness on her like wet wool, so that getting up is a labour.',
      won: 'The blankets were too heavy to lift, and for once she let that decide.',
      lost: 'The blankets were heavy. She has got out from under worse.',
    },
    {
      id: 'empath.his_voice_at_the_door',
      name: 'His Voice Outside',
      sphere: 'spirit',
      cost: 2,
      picture: 'generic.warmth',
      effect: 'Let her hear in his voice what he says to each of them: she will be here next month if you let her be.',
      won: 'She heard him say it, and understood that he was not turning them away. He was asking them to wait.',
      lost: 'She heard him say it, and heard only a child coughing behind his words.',
    },
  ],
  told: {
    initiation: 'The father of a girl {name} healed is turning families away from her door while she recovers.',
    success: '{name} let her door stay shut for three days while she mended.',
    failure: '{name} got up from her sickbed to take another child\'s fever.',
  },
  onWon: [
    threadBond('joss', true),
    { kind: 'reputation_tally', key: 'veil.positive', delta: 1 },
    threadSeed(EMPATH_A_LITTLE_OF_IT_ID, THREAD_CLOSE_DELAY_TICKS, 'She rested three days behind a shut door and nobody died of it. The girl she healed has been saying odd things.'),
    threadEvent('{cast:joss} kept {name}\'s door for three days. Every family he turned away came back, and found her on her feet.'),
  ],
  onLost: [
    threadBond('joss', false),
    threadMark('soul_diminishment', 'Took a fever on top of two others, when she could not hold a cup'),
    threadSeed(EMPATH_A_LITTLE_OF_IT_ID, THREAD_CLOSE_DELAY_TICKS, 'She is carrying three fevers and will not close her door. The girl she healed has been saying odd things.'),
    threadEvent('{name} opened her door from her sickbed. {cast:joss} picked up his blanket and went home.'),
  ],
  wonEnding: {
    overview:
      'On the fourth morning she opened the door herself, and could hold a cup, and there were five families on the path. None of the children had died of waiting. ' +
      '{cast:joss} said that he carts three days a week and is idle the rest. He said he would as soon be idle on her step. ' +
      'She did not say yes. He has brought a stool.',
    changes: [
      personChange(
        'empath_door_won_joss', 'joss', 'brought a stool',
        '{cast:joss} has brought a stool to her doorstep. When she is spent, he tells them when to come back.',
        'gain',
      ),
      hookChange(
        'empath_door_won_waiting', 'None Died Of Waiting', 'died of waiting',
        'None of the children died of waiting. She has learned that her door can be shut for three days.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The boy with the rattle went home breathing clear. {name} did not get up again for nine days, and for two of them the midwife was sent for. ' +
      '{cast:joss} came once, and stood at the foot of the bed. He said that he had tried to give her three days and she had spent them in an hour. ' +
      'The white in her hair has reached the other temple.',
    changes: [
      personChange(
        'empath_door_lost_joss', 'joss', 'tried to give her three days',
        '{cast:joss} tried to give her three days. He will not sit on her step again to watch her do that.',
        'loss',
      ),
      hookChange(
        'empath_door_lost_white', 'The Other Temple', 'did not get up again for nine days',
        'She did not get up again for nine days. Each fever takes longer to leave her than the last.',
        'loss',
      ),
    ],
  },
});

export const EMPATH_A_LITTLE_OF_IT: UnifiedActionTemplate = threadScene({
  id: EMPATH_A_LITTLE_OF_IT_ID,
  name: 'A Little Of It',
  reach: 'veil',
  difficulty: A_LITTLE_OF_IT_DIFFICULTY,
  stakes: {
    goal: 'let the girl take a little, and show her how',
    risk: 'pull her hands away and carry it alone',
    won: 'let the girl take a little, and showed her how',
    lost: 'pulled her hands away and carried it alone',
  },
  description: 'The girl whose fever {name} took can feel other people\'s sickness now. She has put her hands on {name}\'s and is reaching for it.',
  purposeLine: 'Let her help',
  cast: [pia, joss],
  scene:
    '{cast:pia} has been different since the fever went out of her. She knows which of the hens is sick. She knew about her grandfather\'s chest before he did. ' +
    '{cast:joss} has brought her, not knowing what else to do. He looks frightened, in the way of a man whose child has been given something he cannot carry for her. ' +
    'The girl has walked straight up to {name} and taken her hands. She says: you have got some of mine left in you. She says: I can feel where it is. ' +
    'It is true. The fever never wholly went. And the girl is reaching for it, clumsily, with nobody to tell her when to let go.',
  won: '{name} let her take it: a thimbleful, no more. Then she showed her how to close her hands. They did it four times, until the girl could stop by herself. {name}\'s chest was easier than it had been in a month.',
  lost: '{name} pulled her hands away and held them behind her back. She told the girl that it was not a thing for children, and never to try it again. {cast:pia} looked at her own hands as if they had done something wrong.',
  dealTags: ['insight', 'social'],
  cards: [
    {
      id: 'empath.small_hands',
      name: 'Small Hands',
      sphere: 'life',
      cost: 1,
      picture: 'generic.mercy',
      effect: 'Steady the girl\'s reaching, so that what she draws comes slowly enough to be measured.',
      won: 'The girl drew slowly, a thread at a time, and it was possible to say: enough.',
      lost: 'The girl drew slowly, and even that little was more than {name} could bear to give a child.',
    },
    {
      id: 'empath.nobody_told_her',
      name: 'Nobody Told Her',
      sphere: 'time',
      cost: 2,
      picture: 'generic.memory',
      effect: 'Bring back her own first fever, taken at nine, with nobody there to tell her when to let go.',
      won: 'She remembered being nine and alone with it, and would not leave another child there.',
      lost: 'She remembered being nine and alone with it, and wanted only to keep this one out of it.',
    },
  ],
  told: {
    initiation: 'The girl {name} healed can feel sickness now, and has tried to take {name}\'s own.',
    success: '{name} let the girl she healed take a little of her fever, and taught her how to stop.',
    failure: '{name} forbade the girl she healed ever to take a fever.',
  },
  onWon: [
    threadSeed(EMPATH_FIVE_IN_ONE_HOUSE_ID, THREAD_AFTER_DELAY_TICKS, "The fever has gone through the Tanners' lane. One house has five down at once."),
    threadBond('pia', true),
    threadBond('joss', true),
    { kind: 'reputation_tally', key: 'veil.positive', delta: 1 },
    threadEvent('{cast:pia} took a thimbleful of fever out of {name} and closed her hands on it. There are two in the village who can do it now.'),
  ],
  onLost: [
    threadSeed(EMPATH_FIVE_IN_ONE_HOUSE_ID, THREAD_AFTER_DELAY_TICKS, "The fever has gone through the Tanners' lane. One house has five down at once."),
    threadBond('pia', false),
    threadMark('secret_knowledge', 'Knows the girl has the gift, and has left her to find its limits alone'),
    threadEvent('{name} forbade {cast:pia} to use what the fever left in her. The girl has not stopped feeling it.'),
  ],
  wonEnding: {
    overview:
      '{cast:pia} comes on the days her father carts. She is allowed one thimbleful, from one person, and then her hands are closed for her if she forgets. She does not often forget. ' +
      '{cast:joss} asked whether it would turn his daughter\'s hair white. {name} told him the truth: not if somebody teaches her to stop, which nobody taught her. ' +
      'She had not thought she could be helped. She had certainly not thought it would be by a child of seven.',
    changes: [
      personChange(
        'empath_little_won_pia', 'pia', 'one thimbleful',
        '{cast:pia} is allowed one thimbleful, from one person, and knows how to stop. She is learning what {name} was never taught.',
        'gain',
      ),
      personChange(
        'empath_little_won_joss', 'joss', 'told the truth',
        '{cast:joss} was told the truth about what his daughter has. He is afraid of it, and trusts the one who is teaching her.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:pia} did as she was told for almost a month. Then her grandfather\'s chest got worse, and nobody was watching. ' +
      'She took all of it at once, as a child would. She lived. {name} was sent for at midnight and found her grey, with her hands still open, since nobody had ever shown her how to shut them. ' +
      'The girl is seven years old and has a streak of white over her left ear.',
    changes: [
      personChange(
        'empath_little_lost_pia', 'pia', 'a streak of white',
        '{cast:pia} is seven years old and has a streak of white over her left ear. She took a whole fever alone.',
        'loss',
      ),
      hookChange(
        'empath_little_lost_hands', 'Hands Still Open', 'shown her how to shut them',
        'Nobody had ever shown her how to shut them. Forbidding it did not stop the girl. It left her untaught.',
        'loss',
      ),
    ],
  },
});

export const EMPATH_THE_SLOW_WAY: UnifiedActionTemplate = threadScene({
  id: EMPATH_THE_SLOW_WAY_ID,
  name: 'The Slow Way',
  reach: 'veil',
  difficulty: THE_SLOW_WAY_DIFFICULTY,
  stakes: {
    goal: 'learn the herbwife\'s nursing, badly at first',
    risk: 'send the herbwife home with thanks',
    won: 'learned the herbwife\'s nursing, badly at first',
    lost: 'sent the herbwife home with thanks',
  },
  description: 'The herbwife who treated the tenth child has walked two villages to see {name}. She is offering to teach her a way of nursing that costs no blood.',
  purposeLine: 'Learn it from her',
  cast: [agnes],
  scene:
    '{cast:agnes} is the herbwife two villages over, the one who saw the tenth child through. She has walked the whole way with a basket, and she has looked at {name}\'s hands and at her sleeve before saying a word. ' +
    'She says she has buried two women with that gift. Both of them were under forty. Neither of them ever learned to do anything else for a fever. ' +
    'She has willow bark, and cloths, and a way of sitting up all night that is very dull and works two times in three. She will teach it, starting today. ' +
    '{name} can end a fever in an hour by taking it. This would take four nights, and sometimes fail, and feel like doing nothing.',
  won: '{name} put on an apron and spent the afternoon boiling willow bark wrong. {cast:agnes} corrected her eleven times and did not once say what a pity it was, with a gift like hers.',
  lost: '{name} thanked her, sincerely, and said that her own way was quicker and that children ought not to wait. {cast:agnes} said she had heard exactly that twice before. She left the willow bark on the table.',
  dealTags: ['craft', 'labor'],
  cards: [
    {
      id: 'empath.blood_on_her_sleeve',
      name: 'Blood on Her Sleeve',
      sphere: 'entropy',
      cost: 1,
      picture: 'generic.decay',
      effect: 'Bring the taste of blood back into her mouth for a moment, as it was that morning.',
      won: 'She tasted it, and counted for the first time how many more mornings like that she had.',
      lost: 'She tasted it, and swallowed, as she has before.',
    },
    {
      id: 'empath.patient_hands',
      name: 'Patient Hands',
      sphere: 'life',
      cost: 2,
      picture: 'generic.vigor',
      effect: 'Give her hands a little of the dull patience the work wants: wringing, cooling, waiting.',
      won: 'Her hands found that they could wring a cloth forty times and not reach for the quick way.',
      lost: 'Her hands wrung the cloth, and itched the whole time to do the other thing.',
    },
  ],
  told: {
    initiation: 'The herbwife from two villages over has offered to teach {name} to nurse a fever without taking it.',
    success: '{name} began to learn the herbwife\'s slow way of nursing a fever.',
    failure: '{name} thanked the herbwife and kept to taking fevers into her own blood.',
  },
  onWon: [
    threadBond('agnes', true),
    { kind: 'reputation_tally', key: 'veil.positive', delta: 1 },
    threadSeed(EMPATH_THE_FATHER_AGAIN_ID, THREAD_CLOSE_DELAY_TICKS, 'She has willow bark on her shelf and knows how to use it. The tenth child\'s father has a second child, and the fever is still about.'),
    threadEvent('{cast:agnes} is teaching {name} to nurse a fever the slow way. The first night of it worked.'),
  ],
  onLost: [
    threadBond('agnes', false),
    threadMark('soul_diminishment', 'Was offered another way to heal and kept to the one that is killing her'),
    threadSeed(EMPATH_THE_FATHER_AGAIN_ID, THREAD_CLOSE_DELAY_TICKS, 'The herbwife\'s willow bark sits unused on her table. The tenth child\'s father has a second child, and the fever is still about.'),
    threadEvent('{cast:agnes} offered to teach {name} her trade and was thanked and sent home.'),
  ],
  wonEnding: {
    overview:
      'The first child she nursed the slow way took four nights, and lived. {name} cried afterwards. She was tired, and it was the first fever in years that she had ended and not carried home in her own chest. ' +
      '{cast:agnes} comes on market days. She says {name} is the worst pupil she has had, because she keeps looking at her own hands. ' +
      'She still takes one, now and then, when there is no time. She chooses which.',
    changes: [
      personChange(
        'empath_slow_won_agnes', 'agnes', 'comes on market days',
        '{cast:agnes} comes on market days to teach her. She calls her the worst pupil she has had, and keeps coming.',
        'gain',
      ),
      hookChange(
        'empath_slow_won_choice', 'She Chooses Which', 'not carried it home in her own chest',
        'She has ended a fever and not carried it home in her own chest. The gift is one of two things she can do now.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The willow bark is still on the table. {name} moves it when she wipes the table, and puts it back. ' +
      '{cast:agnes} has let it be known in both villages that she is to be sent for when the day comes, which will not be long. ' +
      'She did not say what day. {name} coughed for an hour that night, and understood her perfectly.',
    changes: [
      personChange(
        'empath_slow_lost_agnes', 'agnes', 'sent for when the day comes',
        '{cast:agnes} is to be sent for when the day comes. She has buried two with the gift and expects to bury a third.',
        'loss',
      ),
      hookChange(
        'empath_slow_lost_bark', 'Willow Bark On The Table', 'still on the table',
        'The willow bark is still on the table. She has one way to heal, and it is using her up.',
        'loss',
      ),
    ],
  },
});

export const EMPATH_THE_FATHER_AGAIN: UnifiedActionTemplate = threadScene({
  id: EMPATH_THE_FATHER_AGAIN_ID,
  name: 'The Father Again',
  reach: 'veil',
  difficulty: THE_FATHER_AGAIN_DIFFICULTY,
  stakes: {
    goal: 'nurse the boy all night, the slow way',
    risk: 'take the fever at once, to be forgiven',
    won: 'nursed the boy all night, the slow way',
    lost: 'took the fever at once, to be forgiven',
  },
  description: 'The father who once carried his daughter away from {name}\'s door is back with his son. He has not forgotten the last time.',
  purposeLine: 'Stay up with him',
  cast: [joss, agnes],
  scene:
    '{cast:joss} is at the door again, with his son this time. The boy is five and burning. ' +
    'He has not forgotten the last time: the long road to the herbwife with his daughter in his arms. He does not ask. He stands there and holds the boy out a little, and waits to see what she will do. ' +
    'She could take it. The boy would be well by supper, and this man would forgive her. She can feel how much she wants that. ' +
    'Or she can bring them both in and boil water. It will take all night. He will have to sit and watch her do very little, for hours, and trust it.',
  won: '{name} brought them in and set him to wringing cloths. She did not touch the fever. They sat up until it broke, near dawn, by itself. Somewhere after midnight he told her about the road to the herbwife, and she listened to the whole of it.',
  lost: '{name} saw his face and could not bear it. Her hands were on the boy before the door was shut. The boy sat up within the hour. She went down on the floor, and {cast:joss} stood over her with his well son in his arms.',
  dealTags: ['craft', 'social'],
  cards: [
    {
      id: 'empath.cool_water',
      name: 'Cool Water',
      sphere: 'matter',
      cost: 1,
      picture: 'generic.matter',
      effect: 'Keep the water in the basin cold all night, so that every cloth does its work.',
      won: 'The cloths came out cold every time, and the boy\'s skin answered them.',
      lost: 'The water was cold in the basin. She never reached for it.',
    },
    {
      id: 'empath.bear_his_look',
      name: "The Father's Stare",
      sphere: 'spirit',
      cost: 2,
      picture: 'generic.blessing',
      effect: 'Take the sting out of the father\'s stare, so that she can work under it and not for it.',
      won: 'She found that she could be looked at like that and go on wringing the cloth.',
      lost: 'She could not be looked at like that. She would have done anything to change his face.',
    },
  ],
  told: {
    initiation: 'The father who once took his daughter to the herbwife is back at {name}\'s door with his fevered son.',
    success: '{name} nursed a boy through his fever all night with cloths and water, beside his father.',
    failure: '{name} took a boy\'s fever into her own blood so that his father would forgive her.',
  },
  onWon: [
    threadSeed(EMPATH_SITTING_WITH_AGNES_ID, THREAD_AFTER_DELAY_TICKS, 'The herbwife two villages over has taken to her bed. She has asked for her last pupil.'),
    threadBond('joss', true),
    { kind: 'reputation_tally', key: 'veil.positive', delta: 1 },
    threadEvent('{name} and {cast:joss} sat up all night with his son. The fever broke at dawn, and nobody carried it away.'),
  ],
  onLost: [
    threadSeed(EMPATH_SITTING_WITH_AGNES_ID, THREAD_AFTER_DELAY_TICKS, 'The herbwife two villages over has taken to her bed. She has asked for the healer who would not learn.'),
    threadBond('joss', false),
    threadMark('soul_diminishment', 'Took a fever she could have nursed, to buy a father\'s good opinion'),
    threadEvent('{name} took the fever out of {cast:joss}\'s son in an hour, and was carried to her own bed.'),
  ],
  wonEnding: {
    overview:
      'The boy slept through the morning with his father\'s coat over him. {cast:joss} said he had thought she was doing nothing, until about the third hour. ' +
      'He said that the herbwife had done just the same for his girl, and he had not understood it then either. ' +
      'He did not thank her. He asked to be shown the willow bark, and how long to boil it, so that the next time he need not walk at all.',
    changes: [
      personChange(
        'empath_father_won_joss', 'joss', 'asked to be shown the willow bark',
        '{cast:joss} asked to be shown the willow bark. He can nurse a fever himself now, and has told his street how.',
        'gain',
      ),
      personChange(
        'empath_father_won_agnes', 'agnes', 'did just the same',
        '{cast:agnes} hears that her pupil did just the same as she would have. She has stopped counting the days.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:joss} carried her to her bed, since somebody had to. He was not grateful. He was frightened, and then he was angry. ' +
      'He said that if she could do that, then the last time she had simply chosen not to. She had no breath to explain the difference. ' +
      'She was eleven days in bed. The father\'s forgiveness, which she paid for, did not come.',
    changes: [
      personChange(
        'empath_father_lost_joss', 'joss', 'simply chosen not to',
        '{cast:joss} believes that the last time she had simply chosen not to. She proved it to him herself.',
        'loss',
      ),
      hookChange(
        'empath_father_lost_days', 'Eleven Days', 'eleven days in bed',
        'She was eleven days in bed for a fever that cloths and water would have broken. She cannot refuse a face.',
        'loss',
      ),
    ],
  },
});

export const EMPATH_FIVE_IN_ONE_HOUSE: UnifiedActionTemplate = threadScene({
  id: EMPATH_FIVE_IN_ONE_HOUSE_ID,
  name: 'Five In One House',
  reach: 'heart',
  difficulty: FIVE_IN_ONE_HOUSE_DIFFICULTY,
  stakes: {
    goal: 'take one fever and set the lane to nurse the rest',
    risk: 'take all five fevers into her own blood',
    won: 'took one fever and set the lane to nurse the rest',
    lost: 'took all five fevers into her own blood',
  },
  description: 'A whole household is down with the fever at once. It is more than {name} can carry, and she has never carried less than all of it.',
  purposeLine: 'Take only one',
  cast: [joss, pia],
  scene:
    'The cooper\'s house at the end of the lane has five down at once: the cooper, his wife, her mother and both boys. {cast:joss} has come running, since he knows the way. ' +
    '{name} has stood in the doorway and counted. One fever she can take and be on her feet in three days. Two would put her in bed for a month. Nobody has taken five. ' +
    'The grandmother is the worst and will not last the night without it. The other four might be nursed through, with cloths and water and somebody awake in every room. ' +
    'There are neighbours in the lane, standing well back, who would do it if they were told how. {cast:pia} is at her elbow and must not be let near any of them. ' +
    'Every one of the five has a face. She would have to walk past four of them with her hands down.',
  won: '{name} took the grandmother\'s fever and nothing else. Then she sat on the stairs, grey, and gave orders: who boils, who wrings, who wakes whom. {cast:joss} ran the lane like a foreman. All five saw the morning.',
  lost: '{name} took the grandmother\'s, and then the smaller boy\'s, because he was crying. She was reaching for the third when she went down. The neighbours stood in the lane, having been told nothing.',
  dealTags: ['presence', 'peril'],
  cards: [
    {
      id: 'empath.hands_in_the_lane',
      name: 'Hands in the Lane',
      sphere: 'life',
      cost: 1,
      picture: 'generic.crowd',
      effect: 'Turn her head toward the neighbours standing in the lane, and let her count their hands.',
      won: 'She counted eleven pairs of hands in the lane doing nothing. She had never once thought to use them.',
      lost: 'She saw the neighbours in the lane. They looked frightened. She did not want to ask it of them.',
    },
    {
      id: 'empath.the_sum_of_five',
      name: 'The Sum of Five',
      sphere: 'mind',
      cost: 2,
      picture: 'generic.focus',
      effect: 'Make her feel all five fevers at once for a single heartbeat, so that her body knows the sum.',
      won: 'For one heartbeat she had all five. Her knees went. When it passed she knew exactly what she could carry, and it was one.',
      lost: 'For one heartbeat she had all five, and came through it, and thought that perhaps it could be done.',
    },
  ],
  told: {
    initiation: 'Five in one house on the lane are down with fever, and {name} has been sent for.',
    success: '{name} took one fever of five and set the neighbours to nurse the other four through the night.',
    failure: '{name} tried to take five fevers into herself, and fell at the third.',
  },
  onWon: [
    threadBond('joss', true),
    { kind: 'reputation_tally', key: 'heart.positive', delta: 1 },
    threadEvent('{name} took one fever in the cooper\'s house and taught the lane to nurse the rest. {cast:joss} kept the cloths going till dawn.'),
  ],
  onLost: [
    threadBond('joss', false),
    threadMark('soul_diminishment', 'Tried to carry five fevers alone and told the neighbours nothing'),
    threadEvent('{name} fell in the cooper\'s house with two fevers in her and three untouched. {cast:joss} carried her out.'),
  ],
  wonEnding: {
    overview:
      'She was on her feet in three days, as she had reckoned. The cooper\'s wife is weak yet, and the bigger boy has a cough that will last the winter. They are all alive. ' +
      'The lane knows how to do it now. Eleven households have boiled willow bark and sat up with a stranger\'s child. ' +
      '{cast:joss} said he had never seen her leave anything for anyone else. He said it as if she had given the lane a present, and perhaps she had.',
    changes: [
      personChange(
        'empath_five_won_joss', 'joss', 'ran the lane like a foreman',
        '{cast:joss} ran the lane like a foreman that night. He knows what she can carry now, and will not let her be asked for more.',
        'gain',
      ),
      hookChange(
        'empath_five_won_lane', 'A Lane That Can Nurse', 'knows how to do it now',
        'The lane knows how to do it now. The next fever does not have to come to one door.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The grandmother lived, and the smaller boy. The cooper died on the second night, with nobody in the room who knew what to do for him. ' +
      '{name} was a month in bed and her hair came in white at the front. ' +
      'Eleven households had stood in the lane ready to be told. {cast:joss} said so at the burial. He was not unkind about it. He only said that she had never asked.',
    changes: [
      personChange(
        'empath_five_lost_joss', 'joss', 'she had never asked',
        '{cast:joss} says she had never asked. He would have boiled water all night, and so would the lane.',
        'loss',
      ),
      hookChange(
        'empath_five_lost_cooper', 'The Cooper', 'nobody in the room',
        'The cooper died with nobody in the room who knew what to do. She was on the floor below, carrying two fevers and no use to the third.',
        'loss',
      ),
    ],
  },
});

export const EMPATH_SITTING_WITH_AGNES: UnifiedActionTemplate = threadScene({
  id: EMPATH_SITTING_WITH_AGNES_ID,
  name: 'Sitting With Agnes',
  reach: 'heart',
  difficulty: SITTING_WITH_AGNES_DIFFICULTY,
  stakes: {
    goal: 'sit with the herbwife and take nothing from her',
    risk: 'pull the herbwife\'s sickness into herself',
    won: 'sat with the herbwife and took nothing from her',
    lost: 'pulled the herbwife\'s sickness into herself',
  },
  description: 'The herbwife who offered to teach {name} the slow way is dying, and has asked for her.',
  purposeLine: 'Only sit with her',
  cast: [agnes],
  scene:
    '{cast:agnes} is in her bed with the shutters open, two villages over. She is eighty and it is not a fever. She is simply stopping, a little each day, like a clock. ' +
    'She has sent for {name}, and she has been plain about why. She has buried two pupils who had the gift and spent it. She does not want anything taken. She wants somebody in the chair who knows what she is looking at. ' +
    '{name} can feel it from the door. It is not a sickness that could be cured. But it could be carried, some of it. A month of it. Perhaps two. ' +
    'The old woman\'s hand is on the blanket, palm up. It would be the easiest thing in the world. ' +
    '{cast:agnes} is watching her hands, and has said that she will know.',
  won: '{name} sat down and put her hands in her lap. She stayed four days. She changed the cloths and read the labels on the jars aloud when asked, and took nothing. {cast:agnes} died on the fourth evening, in the middle of correcting her.',
  lost: '{name} took the old hand, and took a month with it, before she had decided to. {cast:agnes} drew one easy breath, and then opened her eyes and said: you stupid girl.',
  dealTags: ['presence', 'social'],
  cards: [
    {
      id: 'empath.willow_bark',
      name: 'Willow Bark',
      sphere: 'life',
      cost: 1,
      picture: 'generic.warmth',
      effect: 'Fill the room with the smell of willow bark boiling, so that her hands remember the other thing they know.',
      won: 'The room smelled of willow bark. Her hands went looking for a cloth to wring.',
      lost: 'The room smelled of willow bark. It was a slow smell, and the old woman had so little time.',
    },
    {
      id: 'empath.the_two_before_her',
      name: 'The Two Before Her',
      sphere: 'spirit',
      cost: 2,
      picture: 'generic.memory',
      effect: 'Let her see the two pupils the herbwife buried, as the old woman last saw them.',
      won: 'She saw two young women with white hair, laid out. The old woman had sat with each of them. She could sit with her.',
      lost: 'She saw two young women with white hair, laid out, and thought that they had at least not sat on their hands.',
    },
  ],
  told: {
    initiation: 'The herbwife two villages over is dying, and has asked {name} to sit with her and take nothing.',
    success: '{name} sat four days with the dying herbwife and took nothing from her.',
    failure: '{name} took a month of the herbwife\'s dying into herself, against the old woman\'s wish.',
  },
  onWon: [
    threadBond('agnes', true),
    { kind: 'reputation_tally', key: 'heart.positive', delta: 1 },
    threadEvent('{name} sat with {cast:agnes}, the herbwife, until she died, and did not use her gift.'),
  ],
  onLost: [
    threadBond('agnes', false),
    threadMark('soul_diminishment', 'Took a dying woman\'s sickness after being asked not to'),
    threadEvent('{cast:agnes}, the herbwife, was given another month by {name}. She had asked not to be.'),
  ],
  wonEnding: {
    overview:
      '{cast:agnes} left her the jars, the drying racks and a book of receipts in a hand like barbed wire. ' +
      'Two villages have no herbwife now. They have started sending to {name} for things that are not fevers: a bad tooth, a slow birth, an old man who will not eat. ' +
      'She cannot take any of those into her blood. She has to look them up. It is slower, and she is still standing at the end of the day.',
    changes: [
      personChange(
        'empath_agnes_won_agnes', 'agnes', 'left her the jars',
        '{cast:agnes} left her the jars and the book. She died with somebody in the chair who took nothing.',
        'gain',
      ),
      hookChange(
        'empath_agnes_won_book', 'A Book Of Receipts', 'has to look them up',
        'She has to look them up now, in a dead woman\'s book. She is the herbwife for three villages, and has all her own blood.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:agnes} lived five more weeks and was angry for all of them. She said she had been ready, and that {name} had made her do it twice. ' +
      'She left the jars and the book to the miller\'s girl, who cannot read yet. ' +
      '{name} was in her own bed when the old woman died the second time. The month she took is still in her, in her knees and her breath, and it will not come out.',
    changes: [
      personChange(
        'empath_agnes_lost_agnes', 'agnes', 'made her do it twice',
        '{cast:agnes} said {name} had made her do it twice. She left her book to someone else.',
        'loss',
      ),
      hookChange(
        'empath_agnes_lost_month', 'A Month Of Dying', 'still in her',
        'A month of an old woman\'s dying is still in her. It cured nobody. She could not leave a hand lying open.',
        'loss',
      ),
    ],
  },
});

export const FIRST_THREAD_EMPATH: readonly UnifiedActionTemplate[] = [
  EMPATH_THE_DOOR,
  EMPATH_A_LITTLE_OF_IT,
  EMPATH_THE_SLOW_WAY,
  EMPATH_THE_FATHER_AGAIN,
  EMPATH_FIVE_IN_ONE_HOUSE,
  EMPATH_SITTING_WITH_AGNES,
];
