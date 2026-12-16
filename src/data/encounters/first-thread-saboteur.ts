/**
 * The Saboteur's own thread: the people behind the wall.
 *
 * The opening shows him (`vignette.shadow.saboteur`) pocketing the third bolt of a gate
 * mechanism. "He has never once thought about the people behind this wall." These
 * scenes make him:
 *
 * - `first.saboteur.the_third_bolt`: the gatewright's daughter, Ilse Varn, walked out
 *   of the fallen town. Her father was hanged for bad work. She asks a man with a
 *   mechanic's hands whether a bolt that size shears. The bolt is in his pocket.
 * - `first.saboteur.the_gatewrights_name`, the **told** branch: she wants him to say
 *   it in front of the forty who got out.
 * - `first.saboteur.the_men_who_paid`, the **lied** branch: the paymaster, Corvin
 *   Asch, has another gate for him. Ilse is building it.
 * - `first.saboteur.the_gate_that_holds`, the close on either branch: Ilse brings him
 *   the drawing of her new gate and tells him to show her how he would open it.
 *
 * Shape and rules: `first-thread-shared.ts`.
 */

import type { UnifiedActionTemplate } from '../../types/unifiedAction';
import {
  THREAD_ANSWER_DELAY_TICKS,
  THREAD_BOND_LOSS,
  THREAD_CLOSE_DELAY_TICKS,
  THREAD_LOSS_MARK_SEVERITY,
  hookChange,
  personChange,
  threadBond,
  threadEvent,
  threadPerson,
  threadScene,
  threadSeed,
} from './first-thread-shared';

export const SABOTEUR_THE_THIRD_BOLT_ID = 'first.saboteur.the_third_bolt';
export const SABOTEUR_THE_GATEWRIGHTS_NAME_ID = 'first.saboteur.the_gatewrights_name';
export const SABOTEUR_THE_MEN_WHO_PAID_ID = 'first.saboteur.the_men_who_paid';
export const SABOTEUR_THE_GATE_THAT_HOLDS_ID = 'first.saboteur.the_gate_that_holds';

/** Telling a stranger the truth that hanged her father, with the proof in his pocket. */
const THIRD_BOLT_DIFFICULTY = 0.5;
/** Saying it again, in front of forty people who lost a town to it. */
const GATEWRIGHTS_NAME_DIFFICULTY = 0.55;
/** Turning down the trade he is good at, to the man who pays for it. */
const MEN_WHO_PAID_DIFFICULTY = 0.5;
/** Reading a gate honestly for the first time. */
const GATE_THAT_HOLDS_DIFFICULTY = 0.45;

const ilse = threadPerson('ilse', 'Ilse Varn', 'smith');
const corvin = threadPerson('corvin', 'Corvin Asch', 'merchant');

const SEED_THE_GATE_THAT_HOLDS = (seedLabel: string) =>
  threadSeed(SABOTEUR_THE_GATE_THAT_HOLDS_ID, THREAD_CLOSE_DELAY_TICKS, seedLabel);

export const SABOTEUR_THE_THIRD_BOLT: UnifiedActionTemplate = threadScene({
  id: SABOTEUR_THE_THIRD_BOLT_ID,
  name: 'The Third Bolt',
  reach: 'shadow',
  difficulty: THIRD_BOLT_DIFFICULTY,
  stakes: {
    goal: "tell the gatewright's daughter what happened to the bolt",
    risk: "send her home believing her father's work failed",
    won: "told the gatewright's daughter what happened to the bolt",
    lost: "sent her home believing her father's work failed",
  },
  description: 'Someone from behind the wall {name} opened has walked out of it, and she is asking about a bolt.',
  purposeLine: 'Tell her about the bolt',
  cast: [ilse],
  scene:
    'The town whose gate {name} opened fell in one night. {cast:ilse} walked out of it. ' +
    'She is the gatewright\'s daughter, and the town hanged her father from his own gate for bad work before the siege was over. ' +
    'For six weeks she has carried the bolt housing from that gate, asking every man with a mechanic\'s hands the same question: does a bolt that size shear, or does it have to be taken out? ' +
    'She does not know who {name} is. She puts the housing on the table in front of him. ' +
    'The third bolt is in his pocket, where it has been since that night.',
  won: '{name} took the bolt out of his pocket and set it in the housing. It fitted. {cast:ilse} looked at it for a long time before she looked at him.',
  lost: '{name} turned the housing over twice and said a bolt that size shears under load. {cast:ilse} thanked him and wrapped the housing up again, and he let her.',
  dealTags: ['insight', 'social'],
  cards: [
    {
      id: 'saboteur.weigh_the_bolt',
      name: 'Weigh The Bolt',
      sphere: 'matter',
      cost: 1,
      picture: 'generic.matter',
      effect: 'Make the bolt in his pocket as heavy as the gate it came from, so he cannot sit there and forget it.',
      won: 'The bolt dragged at his coat until he put his hand on it.',
      lost: 'The bolt dragged at his coat, and he shifted in his seat and bore it.',
    },
    {
      id: 'saboteur.show_him_the_wall',
      name: 'Show Him The Wall',
      sphere: 'mind',
      cost: 2,
      picture: 'generic.memory',
      effect: 'Give him the one thing he never thought about: the people behind the wall on the night it opened.',
      won: 'He saw the street behind the gate for a breath, and a man with a rope round his neck saying it was good work.',
      lost: 'He saw the street behind the gate for a breath and looked away from it, as he had the first time.',
    },
  ],
  told: {
    initiation: 'The daughter of the gatewright whose gate {name} opened has found him, and she does not know who he is.',
    success: "{name} put the missing bolt in front of the gatewright's daughter and told her who took it.",
    failure: "{name} told the gatewright's daughter the bolt sheared, and kept it in his pocket.",
  },
  onWon: [
    threadBond('ilse', true),
    threadSeed(
      SABOTEUR_THE_GATEWRIGHTS_NAME_ID,
      THREAD_ANSWER_DELAY_TICKS,
      "The gatewright's daughter knows who took the third bolt, and she has not decided what he owes.",
    ),
    threadEvent('{cast:ilse}, whose father was hanged for a gate that failed, has learned from {name} that it did not fail.'),
  ],
  onLost: [
    {
      kind: 'hidden_mark',
      category: 'concealed_action',
      severity: THREAD_LOSS_MARK_SEVERITY,
      label: "Let a hanged man's daughter believe his work failed",
      revealFamilies: ['investigation'],
    },
    threadSeed(
      SABOTEUR_THE_MEN_WHO_PAID_ID,
      THREAD_ANSWER_DELAY_TICKS,
      "The gatewright's daughter went home believing her father's work failed. The men who paid for that gate have heard where the saboteur is.",
    ),
    threadEvent('{cast:ilse} was told by a man who knew mechanisms that her father\'s bolt sheared. She has stopped asking.'),
  ],
  wonEnding: {
    overview:
      '{cast:ilse} did not shout. She asked how much he was paid, and he told her, and she said her father was paid less than that for building it. ' +
      'She took the housing and the bolt with her. At the door she said she would be back when she had decided what he owed.',
    changes: [
      personChange(
        'saboteur_bolt_won_ilse', 'ilse', 'knows who took the third bolt',
        '{cast:ilse} knows who took the third bolt from her father\'s gate. She has gone away to decide what that is worth.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:ilse} went back up the road with the housing under her arm. She will tell what is left of the town that a man who knew mechanisms looked at it and said the bolt sheared, and her father\'s name will stay where the town left it. ' +
      'The bolt is still in {name}\'s pocket. It is the only thing he owns that he has kept for longer than a season.',
    changes: [
      personChange(
        'saboteur_bolt_lost_ilse', 'ilse', 'believes her father\'s work failed',
        '{cast:ilse} believes her father\'s work failed, because {name} told her so.',
        'loss',
      ),
      hookChange(
        'saboteur_bolt_lost_paymasters', 'The Men Who Paid', 'have heard',
        'The men who paid for the gate have heard that a woman is asking about a bolt, and where the man who took it is sitting.',
        'loss',
      ),
    ],
  },
});

export const SABOTEUR_THE_GATEWRIGHTS_NAME: UnifiedActionTemplate = threadScene({
  id: SABOTEUR_THE_GATEWRIGHTS_NAME_ID,
  name: "The Gatewright's Name",
  reach: 'heart',
  difficulty: GATEWRIGHTS_NAME_DIFFICULTY,
  stakes: {
    goal: 'tell the survivors what he did to their gate',
    risk: 'leave the gatewright\'s daughter to say it for him',
    won: 'told the survivors what he did to their gate',
    lost: 'left the gatewright\'s daughter to say it for him',
  },
  description: 'The gatewright\'s daughter has decided what {name} owes. She wants it said aloud, by him, to the survivors.',
  purposeLine: 'Say it in front of them',
  cast: [ilse],
  scene:
    '{cast:ilse} is back, and she has decided. ' +
    'Forty people who got out of the town are camped a day\'s walk from here, and they still say her father\'s name as a curse. ' +
    'She wants {name} to walk there with her, stand in front of them, and say what he did to the gate. She does not promise that he will walk away again. ' +
    'She has brought the bolt. She holds it out and says he should be the one to carry it.',
  won: '{name} stood in front of the forty, said it in one sentence, and held up the bolt. Nobody moved. Then an old man said the gatewright\'s name the way it used to be said.',
  lost: '{name} got as far as the edge of the camp. He gave {cast:ilse} the bolt and the sentence, for her to say, and went back down the road before the first fire.',
  dealTags: ['presence', 'social'],
  cards: [
    {
      id: 'saboteur.hold_him_there',
      name: 'Hold Him There',
      sphere: 'force',
      cost: 1,
      picture: 'generic.strength',
      effect: 'Put weight in his legs at the edge of the camp, so that walking away is the harder thing.',
      won: 'His legs would not take him back down the road, so he went forward.',
      lost: 'His legs were heavy, and he walked away on them anyway, slowly.',
    },
    {
      id: 'saboteur.quiet_the_camp',
      name: 'Quiet The Camp',
      sphere: 'spirit',
      cost: 2,
      picture: 'generic.crowd',
      effect: 'Still the forty for the length of one sentence, so that he is heard before he is judged.',
      won: 'The camp went quiet for exactly as long as he needed.',
      lost: 'The camp went quiet, and he stood in the quiet and could not start.',
    },
  ],
  told: {
    initiation: 'The gatewright\'s daughter wants {name} to tell the people of the fallen town what he did to their gate.',
    success: '{name} told the people of the fallen town that he opened their gate, and the gatewright\'s name was cleared.',
    failure: '{name} left the gatewright\'s daughter to tell the fallen town what he did, and half of them did not believe her.',
  },
  onWon: [
    threadBond('ilse', true),
    { kind: 'reputation_tally', key: 'heart.positive', delta: 1 },
    SEED_THE_GATE_THAT_HOLDS('The gatewright\'s daughter is building a gate again. She has not asked the saboteur for anything yet.'),
    threadEvent('The people of a fallen town heard from {name} himself who opened their gate. They say the gatewright\'s name without spitting now.'),
  ],
  onLost: [
    threadBond('ilse', false),
    {
      kind: 'hidden_mark',
      category: 'debt',
      severity: THREAD_LOSS_MARK_SEVERITY,
      label: 'Left the gatewright\'s daughter to make his confession for him',
      revealFamilies: ['investigation'],
    },
    SEED_THE_GATE_THAT_HOLDS('The gatewright\'s daughter said the saboteur\'s words for him. She is building a gate again.'),
    threadEvent('{cast:ilse} told the people of a fallen town who opened their gate. The man himself was seen at the edge of the camp, leaving.'),
  ],
  wonEnding: {
    overview:
      'They did not hang him. Two of them wanted to, and {cast:ilse} said her father would have asked what good a second rope did. ' +
      'They took down the board they had nailed up with the gatewright\'s name on it and burned it. ' +
      '{name} was told not to come within a day\'s walk of them again, and to be glad of the distance.',
    changes: [
      personChange(
        'saboteur_name_won_ilse', 'ilse', 'has her father\'s name back',
        '{cast:ilse} has her father\'s name back. She has not said what she thinks of the man who returned it.',
        'gain',
      ),
      hookChange(
        'saboteur_name_won_forty', 'Forty Who Know His Face', 'a day\'s walk',
        'Forty people know {name}\'s face and what he did. They have agreed to leave it at a day\'s walk.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:ilse} said it for him. Some of the forty believed her. Some said a daughter would say anything, and that a man she could not produce was no proof. ' +
      'She kept the bolt. She told the ones who doubted her that he had been there, at the edge of the camp, and that they could ask themselves why he came no closer.',
    changes: [
      personChange(
        'saboteur_name_lost_ilse', 'ilse', 'half believed',
        '{cast:ilse} told the camp the truth without him. She was half believed.',
        'loss',
      ),
      hookChange(
        'saboteur_name_lost_story', 'A Confession By Another Mouth', 'left the saying of it to her',
        'The fallen town tells it two ways now. In both, the saboteur came as far as the edge of the camp and left the saying of it to her.',
        'loss',
      ),
    ],
  },
});

export const SABOTEUR_THE_MEN_WHO_PAID: UnifiedActionTemplate = threadScene({
  id: SABOTEUR_THE_MEN_WHO_PAID_ID,
  name: 'The Men Who Paid',
  reach: 'shadow',
  difficulty: MEN_WHO_PAID_DIFFICULTY,
  stakes: {
    goal: 'refuse the paymaster\'s next gate',
    risk: 'take the purse for the daughter\'s new gate',
    won: 'refused the paymaster\'s next gate',
    lost: 'took the purse for the daughter\'s new gate',
  },
  description: 'The man who paid {name} for the last gate has another one. The gatewright\'s daughter is building it.',
  purposeLine: 'Refuse the work',
  cast: [corvin, ilse],
  scene:
    '{cast:corvin} pays for gates to open. He paid {name} for the last one, and he has found him again, pleased, with a purse and a drawing. ' +
    'A hill town two valleys over has hired a new gatewright to rebuild its mechanism: a young woman who lost her own town and is very careful now. ' +
    'He taps her name where it is written on the drawing. It is {cast:ilse}. ' +
    'He wants the third bolt out of her gate before the autumn fairs, and he does not see why {name} has stopped talking.',
  won: '{name} pushed the purse back across the table and told {cast:corvin} the gate would hold, and that he would know if it did not. {cast:corvin} stopped smiling.',
  lost: '{name} said he would look at the drawing. {cast:corvin} left it with him, and the purse on top of it.',
  dealTags: ['insight', 'social'],
  cards: [
    {
      id: 'saboteur.close_his_hand',
      name: 'Close His Hand',
      sphere: 'force',
      cost: 1,
      picture: 'generic.strength',
      effect: 'Shut his hand before it reaches the purse.',
      won: 'His hand closed on nothing and stayed closed.',
      lost: 'His hand closed, and then opened again on the purse strings.',
    },
    {
      id: 'saboteur.her_name_in_his_mouth',
      name: 'Put Her Name In His Mouth',
      sphere: 'mind',
      cost: 2,
      picture: 'generic.focus',
      effect: 'Make him read the gatewright\'s name off the drawing aloud, so that he hears whose gate it is.',
      won: 'He read her name aloud, and after that he could not hear the rest of the offer.',
      lost: 'He read her name aloud, and it was only a name on a drawing.',
    },
  ],
  told: {
    initiation: 'The man who paid {name} to open a gate has found him with another, and the gatewright\'s daughter is building it.',
    success: '{name} sent the paymaster away, and sent a warning to the gatewright\'s daughter.',
    failure: '{name} kept the paymaster\'s purse and the drawing of the gate the gatewright\'s daughter is building.',
  },
  onWon: [
    { kind: 'bond_change', withAgentId: '$cast:corvin', sentimentDelta: THREAD_BOND_LOSS, trustDelta: THREAD_BOND_LOSS },
    SEED_THE_GATE_THAT_HOLDS('The paymaster does not forgive a returned purse. The gatewright in the hill town counts her bolts every night.'),
    threadEvent('{name} turned down {cast:corvin}\'s purse. Somebody has warned the gatewright of a hill town to count her bolts.'),
  ],
  onLost: [
    {
      kind: 'hidden_mark',
      category: 'betrayal',
      severity: THREAD_LOSS_MARK_SEVERITY,
      label: 'Kept the paymaster\'s purse for the gate the gatewright\'s daughter is building',
      revealFamilies: ['investigation'],
    },
    SEED_THE_GATE_THAT_HOLDS('The saboteur holds a drawing of the gate the gatewright\'s daughter is building, and a purse for opening it.'),
    threadEvent('{cast:corvin} left a purse and a drawing with {name}, and went away satisfied.'),
  ],
  wonEnding: {
    overview:
      '{cast:corvin} took his purse and his drawing and said there were other men with quiet hands. There are. ' +
      '{name} spent the next day finding someone on the road to the hill town, and paid them out of his own pocket to carry one sentence to the gatewright there: count your bolts every night.',
    changes: [
      personChange(
        'saboteur_paid_won_corvin', 'corvin', 'remembers who turned him down',
        '{cast:corvin} has gone to find other men for the hill town\'s gate. He remembers who turned him down.',
        'mixed',
      ),
      personChange(
        'saboteur_paid_won_ilse', 'ilse', 'count her bolts',
        '{cast:ilse} has been told to count her bolts every night. She does not know who sent the warning.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The drawing is good. It shows a mechanism built by someone who has thought hard about how the last one failed: the third bolt sits behind a plate now, and the plate has its own lock. ' +
      '{name} has been looking at it for two days. He has not spent the purse and he has not sent it back.',
    changes: [
      hookChange(
        'saboteur_paid_lost_purse', 'A Purse Not Sent Back', 'the paymaster\'s purse',
        '{name} holds the paymaster\'s purse and a drawing of the hill town\'s gate. He has done nothing with either.',
        'loss',
      ),
      personChange(
        'saboteur_paid_lost_ilse', 'ilse', 'a price on its third bolt',
        '{cast:ilse} is building her gate in the hill town. She does not know there is a price on its third bolt.',
        'loss',
      ),
    ],
  },
});

export const SABOTEUR_THE_GATE_THAT_HOLDS: UnifiedActionTemplate = threadScene({
  id: SABOTEUR_THE_GATE_THAT_HOLDS_ID,
  name: 'The Gate That Holds',
  reach: 'shadow',
  difficulty: GATE_THAT_HOLDS_DIFFICULTY,
  stakes: {
    goal: 'show the gatewright where her new gate is weak',
    risk: 'tell the gatewright her gate is sound when it is not',
    won: 'showed the gatewright where her new gate was weak',
    lost: 'told the gatewright her gate was sound when it was not',
  },
  description: 'The gatewright\'s daughter has built a gate of her own. She wants {name} to show her how he would open it.',
  purposeLine: 'Show her where it is weak',
  cast: [ilse],
  scene:
    '{cast:ilse} has finished a gate. It hangs in a hill town two valleys from the one that fell, and it has stood through its first season. ' +
    'She has come to find {name} herself, with road dust to the knee and a mechanic\'s rule in her belt. ' +
    'She knows what he is. By now she has heard it from enough mouths, his own or other people\'s. She has not come about her father. ' +
    'She puts a drawing on the table, turns it to face him, and tells him to show her how he would open it.',
  won: '{name} looked for an hour and put his finger on the hinge pin, not the bolts. {cast:ilse} swore, wrote it down, and asked him what else.',
  lost: '{name} looked for an hour and said it was sound. {cast:ilse} rolled the drawing up. She found the weak hinge pin herself a month ago.',
  dealTags: ['insight', 'lore'],
  cards: [
    {
      id: 'saboteur.his_old_eyes',
      name: 'Lend Him His Old Eyes',
      sphere: 'entropy',
      cost: 2,
      picture: 'generic.decay',
      effect: 'Let him see the gate the way he used to see gates: as a list of the ways it comes apart.',
      won: 'He saw the gate come apart in his head, hinge first.',
      lost: 'He saw it come apart in his head six ways, and could not tell her which was the true one.',
    },
    {
      id: 'saboteur.steady_his_finger',
      name: 'Steady His Finger',
      sphere: 'mind',
      cost: 1,
      picture: 'generic.focus',
      effect: 'Keep his hand from going to the bolts out of habit.',
      won: 'His finger passed over the bolts and went on.',
      lost: 'His finger stopped at the third bolt and stayed there.',
    },
  ],
  told: {
    initiation: 'The gatewright\'s daughter has brought {name} the drawing of her own gate, and asked how he would open it.',
    success: '{name} showed the gatewright\'s daughter the weak places in her gate, and she paid him for it.',
    failure: '{name} told the gatewright\'s daughter her gate was sound. She already knew it was not.',
  },
  onWon: [
    threadBond('ilse', true),
    { kind: 'reputation_tally', key: 'shadow.positive', delta: 1 },
    threadEvent('A gate in the hill country was made stronger on the advice of {name}, who opened the last one.'),
  ],
  onLost: [
    threadBond('ilse', false),
    {
      kind: 'hidden_mark',
      category: 'reputation_note',
      severity: THREAD_LOSS_MARK_SEVERITY,
      label: 'Told a gatewright her gate was sound when it was not',
      revealFamilies: ['investigation'],
    },
    threadEvent('{cast:ilse} tested {name} with a gate she knew was flawed. He told her it was sound.'),
  ],
  wonEnding: {
    overview:
      '{cast:ilse} stayed until dark and left with nine corrections in the margin. She did not thank him. ' +
      'She said that when the gate was done she would stamp its third bolt with her father\'s mark, and that if it ever went missing she would know exactly where to walk. ' +
      'Then she paid him, at the rate her father used to get.',
    changes: [
      personChange(
        'saboteur_gate_won_ilse', 'ilse', 'paid him a gatewright\'s rate',
        '{cast:ilse} paid him a gatewright\'s rate for finding the weak places in her gate. She may be back with the next one.',
        'gain',
      ),
      hookChange(
        'saboteur_gate_won_gate', 'A Gate With His Corrections In It', 'holds partly because of',
        'A gate in a hill town holds partly because of {name}. He has never built anything before.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:ilse} told him about the hinge pin on her way out, so that he would know she had tested him and not the gate. ' +
      'She said her father used to say that a man who only knows how to open things cannot tell you when one is shut. ' +
      'The gate will hold. It will hold without him.',
    changes: [
      personChange(
        'saboteur_gate_lost_ilse', 'ilse', 'tested him',
        '{cast:ilse} tested him and has her answer. She will not ask him again.',
        'loss',
      ),
      hookChange(
        'saboteur_gate_lost_word', 'What His Word Is Worth', 'Gatewrights talk to each other',
        'Gatewrights talk to each other. In the hill country they now say the man with quiet hands can open a gate and cannot read one.',
        'loss',
      ),
    ],
  },
});

export const FIRST_THREAD_SABOTEUR: readonly UnifiedActionTemplate[] = [
  SABOTEUR_THE_THIRD_BOLT,
  SABOTEUR_THE_GATEWRIGHTS_NAME,
  SABOTEUR_THE_MEN_WHO_PAID,
  SABOTEUR_THE_GATE_THAT_HOLDS,
];
