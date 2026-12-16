/**
 * The Saboteur's own thread: the people behind the wall.
 *
 * His opening scene (`CO-SABOTEUR`) ends with the third bolt back in the gate (pole a)
 * or in his pocket on the road east (pole b). Liss, the gatekeeper's daughter, brought
 * him bread there. The men who paid know where his sister lives.
 *
 * - Bolt put back: `the_men_who_paid` (the paymaster, Corvin Asch, wants his gate
 *   opened after all), then `what_he_put_back` (the town hears what the mender was
 *   paid for, and Liss asks him).
 * - Bolt taken: `the_third_bolt` (the town fell, her father hanged for it, and Liss
 *   asks the mender whether a bolt comes loose by itself), then `the_gate_that_holds`
 *   (Liss keeps a gate of her own and tells him to show her how he would open it).
 *
 * A season after either close: `behind_his_wall` (bolt put back: his sister, Nessa, has
 * left her street and asks whether his gate is a safe one to live behind) and
 * `the_next_gate` (bolt taken: the paymaster wants Liss's gate, and he has to walk up
 * and tell her so).
 *
 * The half-measure (bolt back finger-loose, money taken) goes the second way, so
 * neither of those scenes says where the bolt is now. Shape: `first-thread-shared.ts`.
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

export const SABOTEUR_THE_MEN_WHO_PAID_ID = 'first.saboteur.the_men_who_paid';
export const SABOTEUR_WHAT_HE_PUT_BACK_ID = 'first.saboteur.what_he_put_back';
export const SABOTEUR_THE_THIRD_BOLT_ID = 'first.saboteur.the_third_bolt';
export const SABOTEUR_THE_GATE_THAT_HOLDS_ID = 'first.saboteur.the_gate_that_holds';
export const SABOTEUR_BEHIND_HIS_WALL_ID = 'first.saboteur.behind_his_wall';
export const SABOTEUR_THE_NEXT_GATE_ID = 'first.saboteur.the_next_gate';

/** Turning down the trade he is good at, to the man who knows where his sister lives. */
const MEN_WHO_PAID_DIFFICULTY = 0.5;
/** Telling a child who thanked him what he was there to do. */
const WHAT_HE_PUT_BACK_DIFFICULTY = 0.5;
/** Telling her the truth that hanged her father. */
const THIRD_BOLT_DIFFICULTY = 0.55;
/** Reading a gate honestly for the first time. */
const GATE_THAT_HOLDS_DIFFICULTY = 0.45;
/** Asking someone to stay, with nothing to offer her but a gate. */
const BEHIND_HIS_WALL_DIFFICULTY = 0.5;
/** Walking up to a gatekeeper to say her gate has a buyer, and that he was the man asked. */
const NEXT_GATE_DIFFICULTY = 0.55;

const liss = threadPerson('liss', 'Liss', 'civilian', 'daughter_of_the_gatekeeper');
const corvin = threadPerson('corvin', 'Corvin Asch', 'merchant', 'paymaster');
const nessa = threadPerson('nessa', 'Nessa', 'civilian', 'his_sister');

export const SABOTEUR_THE_MEN_WHO_PAID: UnifiedActionTemplate = threadScene({
  id: SABOTEUR_THE_MEN_WHO_PAID_ID,
  name: 'The Men Who Paid',
  reach: 'shadow',
  difficulty: MEN_WHO_PAID_DIFFICULTY,
  stakes: {
    goal: 'refuse the paymaster and leave the gate shut',
    risk: 'ask the paymaster for one more week',
    won: 'refused the paymaster and left the gate shut',
    lost: 'asked the paymaster for one more week',
  },
  description: 'The gate {name} was paid to open has held, and the man who paid for it has come to ask why.',
  purposeLine: 'Refuse him',
  cast: [corvin],
  scene:
    '{name} put the third bolt back, and the gate he was paid to open held. {cast:corvin} has come about that. ' +
    'He is the man who counted out the money two towns east, and he is polite. He does not ask for it back. ' +
    'He says the gate still has a third bolt and {name} still has hands, and that he will wait one more week. ' +
    'Then he says the name of the street where {name}\'s sister lives, the way a man mentions the weather.',
  won: '{name} put the purse on the table, every coin of it, and said the gate stays shut. {cast:corvin} counted it before he answered.',
  lost: '{name} said he would need the week. {cast:corvin} said a week was what he had offered, and left the purse where it was.',
  dealTags: ['insight', 'social'],
  cards: [
    {
      id: 'saboteur.close_his_hand',
      name: 'Close His Hand',
      sphere: 'force',
      cost: 1,
      picture: 'generic.strength',
      effect: 'Shut his hand before it can reach for his tools.',
      won: 'His hand closed on nothing and stayed closed.',
      lost: 'His hand closed, and then opened again and lay flat on the table.',
    },
    {
      id: 'saboteur.the_heel_of_bread',
      name: 'The Heel Of Bread',
      sphere: 'mind',
      cost: 2,
      picture: 'generic.memory',
      effect: 'Give him the taste of the bread the gatekeeper\'s girl brought him, the day he put the bolt back.',
      won: 'He tasted the bread again and could not say yes with it in his mouth.',
      lost: 'He tasted the bread again, and swallowed.',
    },
  ],
  told: {
    initiation: 'The man who paid {name} to open a gate has found him, and the gate is still shut.',
    success: '{name} gave the paymaster his money back and told him the gate stays shut.',
    failure: '{name} asked the paymaster for a week, with the gate still shut and the purse still on the table.',
  },
  onWon: [
    { kind: 'bond_change', withAgentId: '$cast:corvin', sentimentDelta: THREAD_BOND_LOSS, trustDelta: THREAD_BOND_LOSS },
    threadSeed(SABOTEUR_WHAT_HE_PUT_BACK_ID, THREAD_CLOSE_DELAY_TICKS, 'The paymaster does not forgive a returned purse. He has other ways to be paid back.'),
    threadEvent('{name} handed {cast:corvin} his money back and kept a gate shut that he had been paid to open.'),
  ],
  onLost: [
    threadMark('debt', 'Asked the paymaster for a week instead of refusing him'),
    threadSeed(SABOTEUR_WHAT_HE_PUT_BACK_ID, THREAD_CLOSE_DELAY_TICKS, 'The paymaster gave the saboteur a week. The gate still has three bolts.'),
    threadEvent('{cast:corvin} gave {name} one more week to open a gate, and went away satisfied.'),
  ],
  wonEnding: {
    overview:
      '{cast:corvin} took the purse and said the name of the sister\'s street once more on his way out, more slowly. ' +
      '{name} paid a carter that night to take one line east: move, and do not write to say where. ' +
      'The gate has all three of its bolts.',
    changes: [
      personChange(
        'saboteur_paid_won_corvin', 'corvin', 'has his money back',
        '{cast:corvin} has his money back and no open gate. He remembers who did that to him.',
        'mixed',
      ),
      hookChange(
        'saboteur_paid_won_sister', 'His Sister\'s Street', 'told to move',
        'His sister has been told to move. He does not know whether the carter reached her before the paymaster\'s men.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The purse is still on the table. {name} has a week, and a gate he mended with his own hands, and a girl who thanks him for it. ' +
      'He has not written to his sister. There is nothing yet that he could tell her.',
    changes: [
      hookChange(
        'saboteur_paid_lost_week', 'One More Week', 'one more week',
        '{name} has one more week to take the third bolt out for good. He did not say no.',
        'loss',
      ),
      personChange(
        'saboteur_paid_lost_corvin', 'corvin', 'thinks the gate is as good as open',
        '{cast:corvin} thinks the gate is as good as open, and that the sister\'s street is all it takes.',
        'loss',
      ),
    ],
  },
});

export const SABOTEUR_WHAT_HE_PUT_BACK: UnifiedActionTemplate = threadScene({
  id: SABOTEUR_WHAT_HE_PUT_BACK_ID,
  name: 'What He Put Back',
  reach: 'heart',
  difficulty: WHAT_HE_PUT_BACK_DIFFICULTY,
  stakes: {
    goal: 'tell the gatekeeper\'s daughter what he was paid to do',
    risk: 'tell the gatekeeper\'s daughter that men lie',
    won: 'told the gatekeeper\'s daughter what he was paid to do',
    lost: 'told the gatekeeper\'s daughter that men lie',
  },
  description: 'The town has heard what {name} was paid for. The gatekeeper\'s daughter has come to ask him herself.',
  purposeLine: 'Tell her the truth',
  cast: [liss],
  scene:
    'The gate still has its three bolts, so the men who paid have found a cheaper way to be paid back. ' +
    'A man in a good coat stood in the market and said that the mender at the gatehouse was hired to open the gate, and that the third bolt once spent a night in his pocket. ' +
    '{cast:liss} is the gatekeeper\'s daughter. She brought {name} a heel of bread the day he put that bolt back. ' +
    'She has come to find him with another one. She is holding it and not giving it to him, and she asks whether it is true.',
  won: '{name} said yes. Then he told her the rest: which night, how much, and that it was her bread that put the bolt back. {cast:liss} gave him the heel of bread.',
  lost: '{name} said that men in good coats say all sorts of things. {cast:liss} nodded, and took the bread home with her.',
  dealTags: ['presence', 'social'],
  cards: [
    {
      id: 'saboteur.the_first_word',
      name: 'The First Word',
      sphere: 'spirit',
      cost: 1,
      picture: 'generic.oath',
      effect: 'Make the first word out of his mouth the true one, before he can choose another.',
      won: 'The word was out before he had picked it, and it was yes.',
      lost: 'The word rose, and he coughed and said a different one.',
    },
    {
      id: 'saboteur.bright_scratches',
      name: 'Bright Scratches',
      sphere: 'matter',
      cost: 2,
      picture: 'generic.matter',
      effect: 'Put in front of her the fresh tool marks on the third bolt, where it came out and went back in.',
      won: 'She had seen the bright scratches on the bolt already. Now she knew what they were.',
      lost: 'She had seen the bright scratches on the bolt. He told her that was the mending.',
    },
  ],
  told: {
    initiation: 'The town has been told what {name} was paid to do to its gate, and the gatekeeper\'s daughter has asked him if it is true.',
    success: '{name} told the gatekeeper\'s daughter that he was paid to open the gate, and that he put the bolt back.',
    failure: '{name} told the gatekeeper\'s daughter that the story about the bolt was a lie.',
  },
  onWon: [
    threadBond('liss', true),
    { kind: 'reputation_tally', key: 'heart.positive', delta: 1 },
    threadSeed(SABOTEUR_BEHIND_HIS_WALL_ID, THREAD_AFTER_DELAY_TICKS, 'Men have been asking for his sister by name on her own street. She has packed.'),
    threadEvent('{name} told {cast:liss} what he was paid to do to her father\'s gate, and what stopped him.'),
  ],
  onLost: [
    threadBond('liss', false),
    threadMark('concealed_action', 'Told the gatekeeper\'s daughter the story about the bolt was a lie'),
    threadSeed(SABOTEUR_BEHIND_HIS_WALL_ID, THREAD_AFTER_DELAY_TICKS, 'Men have been asking for his sister by name on her own street. She has packed.'),
    threadEvent('{cast:liss} asked {name} whether he was paid to open her father\'s gate. He said men will say anything.'),
  ],
  wonEnding: {
    overview:
      '{cast:liss} asked whether the men would come back. He said yes. ' +
      'She said that in that case he had better show her father how the bolt comes out, so that somebody at the gate knows what to look for. ' +
      'Her mother will sleep worse for a while. The gatekeeper has asked him to stay on, at a mender\'s wage.',
    changes: [
      personChange(
        'saboteur_back_won_liss', 'liss', 'knows what he was paid to do',
        '{cast:liss} knows what he was paid to do, and that he did not do it.',
        'gain',
      ),
      hookChange(
        'saboteur_back_won_gate', 'A Gate He Keeps', 'asked him to stay on',
        'The gatekeeper has asked him to stay on. It is the first gate {name} has been paid to keep shut.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The town more than half believes the man in the good coat. Nobody has told {name} to leave. Nobody has asked him to look at a lock either. ' +
      '{cast:liss} still says good morning. She has stopped bringing bread.',
    changes: [
      personChange(
        'saboteur_back_lost_liss', 'liss', 'stopped bringing bread',
        '{cast:liss} has stopped bringing bread. She asked him once and will not ask again.',
        'loss',
      ),
      hookChange(
        'saboteur_back_lost_town', 'What The Town Half Believes', 'more than half believes',
        'The town more than half believes he was paid to open its gate. He did the right thing there and lied about it.',
        'loss',
      ),
    ],
  },
});

export const SABOTEUR_THE_THIRD_BOLT: UnifiedActionTemplate = threadScene({
  id: SABOTEUR_THE_THIRD_BOLT_ID,
  name: 'The Third Bolt',
  reach: 'shadow',
  difficulty: THIRD_BOLT_DIFFICULTY,
  stakes: {
    goal: 'tell the gatekeeper\'s daughter who loosened the bolt',
    risk: 'tell her that bolts work loose in old gates',
    won: 'told the gatekeeper\'s daughter who loosened the bolt',
    lost: 'told her that bolts work loose in old gates',
  },
  description: 'Someone from behind the gate {name} was paid to open has walked out of the town, and she is asking about a bolt.',
  purposeLine: 'Tell her about the bolt',
  cast: [liss],
  scene:
    'The town whose gate {name} was paid to open fell in one night. {cast:liss} walked out of it. ' +
    'She is the gatekeeper\'s daughter, the one who brought him a heel of bread and thanked him for the mending. ' +
    'The town hanged her father from that gate before the siege was over, for letting it rot. ' +
    'For six weeks she has carried the bolt housing, looking for the one man who would know. ' +
    'She puts it on the table in front of {name} and asks whether a bolt that size comes loose by itself, or whether somebody has to loosen it.',
  won: '{name} told her that somebody has to loosen it, and that it was him. {cast:liss} looked at the housing for a long time before she looked at him.',
  lost: '{name} turned the housing over twice and said bolts work loose when a gate is old. {cast:liss} thanked him, as she had the first time, and wrapped it up again.',
  dealTags: ['insight', 'social'],
  cards: [
    {
      id: 'saboteur.weigh_the_housing',
      name: 'Weigh The Housing',
      sphere: 'matter',
      cost: 1,
      picture: 'generic.matter',
      effect: 'Make the housing in his hands as heavy as the gate it came from, so that he cannot hand it back lightly.',
      won: 'The housing dragged his hands down to the table and held them there until he spoke.',
      lost: 'The housing dragged at his hands, and he set it down and rubbed his wrists.',
    },
    {
      id: 'saboteur.show_him_the_wall',
      name: 'Show Him The Wall',
      sphere: 'mind',
      cost: 2,
      picture: 'generic.memory',
      effect: 'Give him the one thing he never thought about: the people behind the wall on the night it opened.',
      won: 'He saw the street behind the gate for a breath, and a man with a rope round his neck saying he had kept it well.',
      lost: 'He saw the street behind the gate for a breath and looked away from it, as he had the first time.',
    },
  ],
  told: {
    initiation: 'The daughter of the gatekeeper whose gate {name} was paid to open has found him, with a question about a bolt.',
    success: '{name} told the gatekeeper\'s daughter that he loosened the bolt her father was hanged for.',
    failure: '{name} told the gatekeeper\'s daughter that bolts work loose in old gates.',
  },
  onWon: [
    threadBond('liss', true),
    threadSeed(SABOTEUR_THE_GATE_THAT_HOLDS_ID, THREAD_CLOSE_DELAY_TICKS, 'The gatekeeper\'s daughter knows who loosened the bolt, and she has not decided what he owes.'),
    threadEvent('{cast:liss}, whose father was hanged for a gate that failed, has learned from {name} that he kept it well.'),
  ],
  onLost: [
    threadMark('concealed_action', 'Let a hanged man\'s daughter believe he let his gate rot'),
    threadSeed(SABOTEUR_THE_GATE_THAT_HOLDS_ID, THREAD_CLOSE_DELAY_TICKS, 'The gatekeeper\'s daughter was told that bolts work loose. She has gone on asking other people.'),
    threadEvent('{cast:liss} was told by the man who mended her father\'s gate that the bolt worked loose by itself.'),
  ],
  wonEnding: {
    overview:
      '{cast:liss} did not shout. She asked how much he was paid, and he told her, and she said her father kept that gate for twenty years for less. ' +
      'She took the housing with her. At the door she said she would be back when she had decided what he owed.',
    changes: [
      personChange(
        'saboteur_bolt_won_liss', 'liss', 'knows who loosened the bolt',
        '{cast:liss} knows who loosened the bolt in her father\'s gate. She has gone away to decide what that is worth.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:liss} went back up the road with the housing under her arm. The mender himself said the bolt worked loose, so her father\'s name stays where the town left it. ' +
      'She thanked him twice in his life, and both times he had it coming the other way.',
    changes: [
      personChange(
        'saboteur_bolt_lost_liss', 'liss', 'believes her father let the gate rot',
        '{cast:liss} believes her father let the gate rot, because the man who mended it told her so.',
        'loss',
      ),
      hookChange(
        'saboteur_bolt_lost_asking', 'Still Asking', 'has not stopped asking',
        'She has not stopped asking. The next man with a mechanic\'s hands may tell her that a bolt that size does not work loose.',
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
    goal: 'show the gatekeeper\'s daughter where her gate is weak',
    risk: 'tell her that her gate is sound when it is not',
    won: 'showed the gatekeeper\'s daughter where her gate was weak',
    lost: 'told her that her gate was sound when it was not',
  },
  description: 'The gatekeeper\'s daughter keeps a gate of her own now. She wants {name} to show her how he would open it.',
  purposeLine: 'Show her where it is weak',
  cast: [liss],
  scene:
    '{cast:liss} keeps a gate now. A hill town two valleys from the one that fell took her on, because she knows what a gate looks like the night before it fails. ' +
    'She has come to find {name} herself, with road dust to the knee. ' +
    'She knows what he is. By now she has heard it from enough mouths, his own or other people\'s. She has not come about her father. ' +
    'She puts a drawing of her gate\'s mechanism on the table, turns it to face him, and tells him to show her how he would open it.',
  won: '{name} looked for an hour and put his finger on the hinge pin, not the bolts. {cast:liss} swore, wrote it down, and asked him what else.',
  lost: '{name} looked for an hour and said it was sound. {cast:liss} rolled the drawing up. She found the weak hinge pin herself a month ago.',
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
    initiation: 'The gatekeeper\'s daughter has brought {name} the drawing of her own gate, and asked how he would open it.',
    success: '{name} showed the gatekeeper\'s daughter the weak places in her gate, and she paid him for it.',
    failure: '{name} told the gatekeeper\'s daughter her gate was sound. She already knew it was not.',
  },
  onWon: [
    threadBond('liss', true),
    { kind: 'reputation_tally', key: 'shadow.positive', delta: 1 },
    threadSeed(SABOTEUR_THE_NEXT_GATE_ID, THREAD_AFTER_DELAY_TICKS, 'The men who paid for the last gate have heard which hill town took on the gatekeeper\'s daughter.'),
    threadEvent('A gate in the hill country was made stronger on the advice of {name}, who opened the last one.'),
  ],
  onLost: [
    threadBond('liss', false),
    threadMark('reputation_note', 'Told a gatekeeper her gate was sound when it was not'),
    threadSeed(SABOTEUR_THE_NEXT_GATE_ID, THREAD_AFTER_DELAY_TICKS, 'The men who paid for the last gate have heard which hill town took on the gatekeeper\'s daughter.'),
    threadEvent('{cast:liss} tested {name} with a gate she knew was flawed. He told her it was sound.'),
  ],
  wonEnding: {
    overview:
      '{cast:liss} stayed until dark and left with nine corrections in the margin. She did not thank him. She has done that twice and will not do it again. ' +
      'She said that if the third bolt of her gate ever went missing she would know exactly where to walk. ' +
      'Then she paid him, at the rate her father was paid to keep one.',
    changes: [
      personChange(
        'saboteur_gate_won_liss', 'liss', 'paid him a gatekeeper\'s rate',
        '{cast:liss} paid him a gatekeeper\'s rate for finding the weak places in her gate. She may be back with the next one.',
        'gain',
      ),
      hookChange(
        'saboteur_gate_won_gate', 'A Gate With His Corrections In It', 'holds partly because of',
        'A gate in a hill town holds partly because of {name}. He has never made anything stronger before.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:liss} told him about the hinge pin on her way out, so that he would know she had tested him and not the gate. ' +
      'She said her father used to say that a man who only knows how to open things cannot tell you when one is shut. ' +
      'The gate will hold. It will hold without him.',
    changes: [
      personChange(
        'saboteur_gate_lost_liss', 'liss', 'tested him',
        '{cast:liss} tested him and has her answer. She will not ask him again.',
        'loss',
      ),
      hookChange(
        'saboteur_gate_lost_word', 'What His Word Is Worth', 'Gatekeepers talk to each other',
        'Gatekeepers talk to each other. In the hill country they now say the man with quiet hands can open a gate and cannot read one.',
        'loss',
      ),
    ],
  },
});

export const SABOTEUR_BEHIND_HIS_WALL: UnifiedActionTemplate = threadScene({
  id: SABOTEUR_BEHIND_HIS_WALL_ID,
  name: 'Behind His Wall',
  reach: 'heart',
  difficulty: BEHIND_HIS_WALL_DIFFICULTY,
  stakes: {
    goal: 'ask his sister to stay behind the gate he kept shut',
    risk: 'give his sister money for the road',
    won: 'asked his sister to stay behind the gate he kept shut',
    lost: 'gave his sister money for the road',
  },
  description: 'Men asked for {name}\'s sister by name on her own street. She has come to the town whose gate he kept shut.',
  purposeLine: 'Ask her to stay',
  cast: [nessa],
  scene:
    '{cast:nessa} is {name}\'s sister. She is older than he is and has a bundle on her back and a second one in her arms. ' +
    'Two men in good boots asked for her by name on her own street, and the baker told them she had gone to the coast. She had not. ' +
    'She does not ask {name} who they were. She has always known roughly what her brother does, the way a family knows. ' +
    'She looks up at the gate over his shoulder, the one with three bolts in it, and asks him one thing: is this a town a person can sleep in, or should she keep walking.',
  won: '{name} said the gate was good, because he knew every way it could fail and had shut each one. Then he took the bundle out of her arms. {cast:nessa} let him.',
  lost: '{name} said no town was safe with him in it, and counted coins into her hand for the coast road. {cast:nessa} closed her fingers on them and said nothing.',
  dealTags: ['presence', 'social'],
  cards: [
    {
      id: 'saboteur.three_bolts_ring',
      name: 'Three Bolts Ring',
      sphere: 'matter',
      cost: 1,
      picture: 'generic.matter',
      effect: 'Let the evening gate close behind them just then, all three bolts going home one after another.',
      won: 'The bolts went home, one, two, three. He counted them aloud without meaning to, and she heard him do it.',
      lost: 'The bolts went home, one, two, three. He flinched at the third.',
    },
    {
      id: 'saboteur.the_weight_she_carries',
      name: 'The Weight She Carries',
      sphere: 'life',
      cost: 2,
      picture: 'generic.warmth',
      effect: 'Let him feel in his own arms how far she has carried that bundle.',
      won: 'His arms ached with four days of road that were not his. He reached for the bundle before he had decided to.',
      lost: 'His arms ached with four days of road. He thought that a few more would not kill her.',
    },
  ],
  told: {
    initiation: '{name}\'s sister has come to the town whose gate he kept shut, with everything she owns on her back.',
    success: '{name} asked his sister to stay behind the gate he kept shut.',
    failure: '{name} gave his sister money and sent her on down the coast road.',
  },
  onWon: [
    threadBond('nessa', true),
    { kind: 'reputation_tally', key: 'heart.positive', delta: 1 },
    threadEvent('{cast:nessa} has taken a room inside the gate her brother, {name}, was once paid to open.'),
  ],
  onLost: [
    threadBond('nessa', false),
    threadMark('debt', 'Sent his sister on down the road when she asked whether she could stay'),
    threadEvent('{cast:nessa} walked four days to her brother, {name}, and was sent on with a handful of coins.'),
  ],
  wonEnding: {
    overview:
      '{cast:nessa} has the room over the chandler\'s, forty paces inside the gate. On her first evening she walked down to look at it and asked which bolt was the one. ' +
      'He showed her. She put her hand flat on it and said it was cold, and that she had expected it to be bigger. ' +
      'There is now somebody behind that wall whose name he has known all his life.',
    changes: [
      personChange(
        'saboteur_wall_won_nessa', 'nessa', 'sleeps forty paces inside the gate',
        '{cast:nessa} sleeps forty paces inside the gate he kept shut. She knows which bolt it was.',
        'gain',
      ),
      hookChange(
        'saboteur_wall_won_gate', 'Someone Behind It', 'has his sister behind it',
        'The gate has his sister behind it now. The men who paid for it once know that too.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:nessa} slept one night on his floor and left at first light, through the gate, which was opened for her in the ordinary way. ' +
      'She said the coast would do. She said he had always been good at knowing where a thing was weak. ' +
      'He has kept a town of strangers safe and could not tell his sister that it was.',
    changes: [
      personChange(
        'saboteur_wall_lost_nessa', 'nessa', 'gone on to the coast',
        '{cast:nessa} has gone on to the coast with his money. She did not say which town.',
        'loss',
      ),
      hookChange(
        'saboteur_wall_lost_road', 'The Coast Road', 'somewhere on the coast road',
        'His sister is somewhere on the coast road, and two men in good boots are still asking for her by name.',
        'loss',
      ),
    ],
  },
});

export const SABOTEUR_THE_NEXT_GATE: UnifiedActionTemplate = threadScene({
  id: SABOTEUR_THE_NEXT_GATE_ID,
  name: 'The Next Gate',
  reach: 'shadow',
  difficulty: NEXT_GATE_DIFFICULTY,
  stakes: {
    goal: 'walk up and tell the gatekeeper her gate has a buyer',
    risk: 'turn the job down and tell her nothing',
    won: 'walked up and told the gatekeeper her gate had a buyer',
    lost: 'turned the job down and told her nothing',
  },
  description: 'The men who paid {name} for the last gate want the next one. It is the gate the gatekeeper\'s daughter keeps.',
  purposeLine: 'Warn her',
  cast: [corvin, liss],
  scene:
    '{cast:corvin} is the man who counted out the money for the gate that fell. He has found {name} again, and he is pleased with him. ' +
    'There is a hill town two valleys on, he says, with a new keeper on its gate, a young woman, and he hears {name} has already had a look at the drawing. ' +
    'He names a sum twice the last one. He does not mention anybody\'s sister this time. He does not think he needs to. ' +
    'It is {cast:liss}\'s gate. {name} can say no to him here and be done with it by supper. ' +
    'Or he can walk two valleys and tell her, to her face, that her gate has a buyer and that he was the man they came to.',
  won: '{name} said no, and then walked two valleys and said the rest at her gate with the whole watch listening. {cast:liss} heard him out and sent for the hinge-smith.',
  lost: '{name} said no, and was pleased with himself, and stayed where he was. {cast:corvin} shrugged and said there were other men with quiet hands.',
  dealTags: ['insight', 'presence'],
  cards: [
    {
      id: 'saboteur.the_other_hands',
      name: 'The Other Hands',
      sphere: 'entropy',
      cost: 2,
      picture: 'generic.decay',
      effect: 'Show him another man\'s hands on her hinge pin, a month from now, doing the work he turned down.',
      won: 'He saw a stranger\'s hands on her gate and was on the road before the picture faded.',
      lost: 'He saw a stranger\'s hands on her gate. He told himself she would catch the man. She had caught him.',
    },
    {
      id: 'saboteur.road_under_him',
      name: 'Put The Road Under Him',
      sphere: 'force',
      cost: 1,
      picture: 'generic.strength',
      effect: 'Start his feet toward the hills before he has finished deciding.',
      won: 'He was past the first milestone before he asked himself where he was going.',
      lost: 'He was past the first milestone when he stopped, and stood, and turned round.',
    },
  ],
  told: {
    initiation: 'The paymaster has offered {name} twice the money to open the gate the gatekeeper\'s daughter keeps.',
    success: '{name} refused the paymaster, walked to the hill town and told its gatekeeper her gate had a buyer.',
    failure: '{name} refused the paymaster and never told the gatekeeper\'s daughter that her gate had a buyer.',
  },
  onWon: [
    threadBond('liss', true),
    { kind: 'bond_change', withAgentId: '$cast:corvin', sentimentDelta: THREAD_BOND_LOSS, trustDelta: THREAD_BOND_LOSS },
    { kind: 'reputation_tally', key: 'shadow.positive', delta: 1 },
    threadEvent('{name} walked two valleys to tell {cast:liss} that the men who bought her father\'s gate were buying hers.'),
  ],
  onLost: [
    threadMark('concealed_action', 'Knew a gate had a buyer and did not warn its keeper'),
    threadEvent('{cast:corvin} offered {name} a second gate. He turned it down and warned nobody.'),
  ],
  wonEnding: {
    overview:
      '{cast:liss} doubled the night watch and had the hinge pin drawn and reforged while {name} stood there. ' +
      'She asked him the paymaster\'s name and wrote it on the gatehouse wall in chalk, where every keeper after her will read it. ' +
      'Then she said her father would have wanted to know a thing like that the day before, and that this time somebody had told the keeper. ' +
      'It was not thanks. He walked home lighter than he came.',
    changes: [
      personChange(
        'saboteur_next_won_liss', 'liss', 'was told the day before',
        '{cast:liss} was told the day before, by the man who was not there to tell her father.',
        'gain',
      ),
      personChange(
        'saboteur_next_won_corvin', 'corvin', 'name is chalked on a gatehouse wall',
        '{cast:corvin}\'s name is chalked on a gatehouse wall in the hill country. He knows who gave it.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{name} turned down more money than he had ever been offered, and for a week that felt like enough. ' +
      'Then a carter mentioned that a quiet man from the east had taken lodgings in a hill town two valleys on, and was mending locks there cheaply. ' +
      'Saying no kept his own hands clean. It did nothing at all for her gate.',
    changes: [
      hookChange(
        'saboteur_next_lost_mender', 'A Mender In The Hill Town', 'mending locks there cheaply',
        'A quiet man from the east is mending locks there cheaply, in the town whose gate she keeps. Nobody has told her why.',
        'loss',
      ),
      personChange(
        'saboteur_next_lost_corvin', 'corvin', 'found other hands',
        '{cast:corvin} found other hands. He bears {name} no grudge, which is the worst of it.',
        'loss',
      ),
    ],
  },
});

export const FIRST_THREAD_SABOTEUR: readonly UnifiedActionTemplate[] = [
  SABOTEUR_THE_MEN_WHO_PAID,
  SABOTEUR_WHAT_HE_PUT_BACK,
  SABOTEUR_THE_THIRD_BOLT,
  SABOTEUR_THE_GATE_THAT_HOLDS,
  SABOTEUR_BEHIND_HIS_WALL,
  SABOTEUR_THE_NEXT_GATE,
];
