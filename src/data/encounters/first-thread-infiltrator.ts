/**
 * The Spy's own thread: being someone.
 *
 * Her opening scene (`CO-INFILTRATOR`) has her a month in a lord's house as a servant,
 * with a letter in his study ordering poison for his brother's cup. She warns the
 * brother and is finished there (pole a), or copies the letter and serves the feast
 * (pole b). She keeps her real name on a scrap in her boot.
 *
 * - He lived: `a_servants_hand` (the brother, Emeric Vane, has found the servant who
 *   kept the cup from his mouth, and asks who she is), then `a_place_laid` (he lays a
 *   place for her at the high table).
 * - He drank: `what_the_servants_saw` (his widow, Odile Vane, asks everyone who served
 *   that night what they saw), then `her_own_name` (a magistrate needs a witness with
 *   a real name).
 *
 * The half-measure (she spilled the cup and stayed) goes the first way, so those
 * scenes never say she left the house. Shape: `first-thread-shared.ts`.
 *
 * A season after either close: `no_more_names` (he lived: the paymaster who placed her,
 * Josse Kell, has the next house and the next name ready) and `what_the_lord_pays` (he
 * drank: the lord's steward, Aubrey Finch, comes to buy the servant who read the letter).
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

export const INFILTRATOR_A_SERVANTS_HAND_ID = 'first.infiltrator.a_servants_hand';
export const INFILTRATOR_A_PLACE_LAID_ID = 'first.infiltrator.a_place_laid';
export const INFILTRATOR_WHAT_THE_SERVANTS_SAW_ID = 'first.infiltrator.what_the_servants_saw';
export const INFILTRATOR_HER_OWN_NAME_ID = 'first.infiltrator.her_own_name';
export const INFILTRATOR_NO_MORE_NAMES_ID = 'first.infiltrator.no_more_names';
export const INFILTRATOR_WHAT_THE_LORD_PAYS_ID = 'first.infiltrator.what_the_lord_pays';

/** Giving a true name after years of giving none. */
const SERVANTS_HAND_DIFFICULTY = 0.5;
/** Sitting in a room as herself. */
const PLACE_LAID_DIFFICULTY = 0.5;
/** Telling a widow what she let happen. */
const SERVANTS_SAW_DIFFICULTY = 0.55;
/** Standing up in a court with nothing to hide behind. */
const HER_OWN_NAME_DIFFICULTY = 0.55;
/** Turning down the only work she has ever been good at. */
const NO_MORE_NAMES_DIFFICULTY = 0.5;
/** Carrying a bribe to the one person it was meant to be kept from. */
const WHAT_THE_LORD_PAYS_DIFFICULTY = 0.55;

const emeric = threadPerson('emeric', 'Emeric Vane', 'noble', 'brother_of_the_lord');
const odile = threadPerson('odile', 'Odile Vane', 'noble', 'widow_of_the_brother');
const josse = threadPerson('josse', 'Josse Kell', 'broker', 'her_paymaster');
const aubrey = threadPerson('aubrey', 'Aubrey Finch', 'clerk', 'steward_of_the_lord');

export const INFILTRATOR_A_SERVANTS_HAND: UnifiedActionTemplate = threadScene({
  id: INFILTRATOR_A_SERVANTS_HAND_ID,
  name: 'A Servant\'s Hand',
  reach: 'shadow',
  difficulty: SERVANTS_HAND_DIFFICULTY,
  stakes: {
    goal: 'give him her true name and who sent her',
    risk: 'give him one more face',
    won: 'gave him her true name and who sent her',
    lost: 'gave him one more face',
  },
  description: 'The man {name} kept from a poisoned cup has found the servant who did it. He wants to know who she is.',
  purposeLine: 'Tell him who she is',
  cast: [emeric],
  scene:
    'The lord\'s brother did not drink. {cast:emeric} has been looking, since the feast, for the servant who kept the cup from his mouth, and he has found her. ' +
    'He has not come to thank her. Somebody paid to have eyes in his brother\'s house, and he needs to know whether that somebody knew about the poison. ' +
    'So he asks two things: who sent her, and who she is. ' +
    '{name} has a name for every room. The real one is on a scrap in her boot. She has not said it aloud in years.',
  won: '{name} gave him her name, the real one. Then she gave him the paymaster\'s. {cast:emeric} wrote neither down. He said he would remember them.',
  lost: '{name} gave him a kitchen girl called Tess, who had only been frightened for him. {cast:emeric} thanked Tess and paid her, and looked for a while at her hands.',
  dealTags: ['insight', 'social'],
  cards: [
    {
      id: 'infiltrator.the_scrap_in_her_boot',
      name: 'The Scrap In Her Boot',
      sphere: 'matter',
      cost: 1,
      picture: 'generic.matter',
      effect: 'Make the scrap in her boot press against her heel, so that she cannot stand there and forget it.',
      won: 'The scrap pressed into her heel until she shifted her weight and said what was written on it.',
      lost: 'The scrap pressed into her heel, and she stood on it harder.',
    },
    {
      id: 'infiltrator.still_her_faces',
      name: 'Still Her Faces',
      sphere: 'mind',
      cost: 2,
      picture: 'generic.focus',
      effect: 'Quiet the faces she keeps ready, all of them at once, so that the only one left is her own.',
      won: 'She reached for a face and none came, and she answered him without one.',
      lost: 'She reached for a face and for a breath none came. Then Tess did, as she always does.',
    },
  ],
  told: {
    initiation: 'The lord\'s brother has found the servant who kept a poisoned cup from him, and asked who she is.',
    success: '{name} told the lord\'s brother her true name and who paid her to be in that house.',
    failure: '{name} gave the lord\'s brother a servant\'s name that was not hers.',
  },
  onWon: [
    threadBond('emeric', true),
    threadSeed(INFILTRATOR_A_PLACE_LAID_ID, THREAD_CLOSE_DELAY_TICKS, 'One man knows the spy\'s true name. He has a use for someone who knows how servants move.'),
    threadEvent('{cast:emeric}, who was meant to be poisoned at a feast, has the true name of the servant who stopped it.'),
  ],
  onLost: [
    threadMark('concealed_action', 'Gave the man she saved a name that was not hers'),
    threadSeed(INFILTRATOR_A_PLACE_LAID_ID, THREAD_CLOSE_DELAY_TICKS, 'The lord\'s brother paid a kitchen girl called Tess and did not believe in her. He has a use for whoever she is.'),
    threadEvent('{cast:emeric} thanked a kitchen girl called Tess for his life. He does not think that is her name.'),
  ],
  wonEnding: {
    overview:
      '{cast:emeric} said her name back to her once, to be sure of it. It was strange to hear it in someone else\'s mouth. ' +
      'He said the paymaster would have to be dealt with, and that it was his to do and not hers. ' +
      'Then he said that his brother\'s house still has poison in it somewhere, and that he would send for her.',
    changes: [
      personChange(
        'infiltrator_hand_won_emeric', 'emeric', 'knows her true name',
        '{cast:emeric} knows her true name. He is the only person living who does.',
        'mixed',
      ),
      hookChange(
        'infiltrator_hand_won_paymaster', 'The Paymaster Named', 'the paymaster\'s name',
        'She gave up the paymaster\'s name. Paymasters hear about that sooner or later.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:emeric} did not call her a liar. He said that Tess had very clean hands for a kitchen girl, and that he hoped she would keep the money. ' +
      'He owes his life to someone he has now met and still cannot find. ' +
      'The scrap is still in her boot.',
    changes: [
      personChange(
        'infiltrator_hand_lost_emeric', 'emeric', 'still cannot find',
        '{cast:emeric} has met the woman who saved him and still cannot find her. He knows he was handed a face.',
        'loss',
      ),
      hookChange(
        'infiltrator_hand_lost_tess', 'Tess', 'kitchen girl called Tess',
        'A kitchen girl called Tess has been thanked and paid for what {name} did. Tess does not exist.',
        'loss',
      ),
    ],
  },
});

export const INFILTRATOR_A_PLACE_LAID: UnifiedActionTemplate = threadScene({
  id: INFILTRATOR_A_PLACE_LAID_ID,
  name: 'A Place Laid',
  reach: 'heart',
  difficulty: PLACE_LAID_DIFFICULTY,
  stakes: {
    goal: 'sit at his table as herself',
    risk: 'come in through the kitchen in another face',
    won: 'sat at his table as herself',
    lost: 'came in through the kitchen in another face',
  },
  description: 'The man {name} kept from a poisoned cup has laid a place for her at the high table.',
  purposeLine: 'Sit down',
  cast: [emeric],
  scene:
    '{cast:emeric} is giving a feast, in the hall where he was meant to die at one. He has sent for {name} by the only name he has for her. ' +
    'He does not want a servant. There is a chair for her at the high table, and a cup. ' +
    'He says a house that once had poison in it needs someone at the table who knows how a tray is carried by a person with something to hide. ' +
    '{name} has stood in that hall before, at the wall, with a steady tray. Nobody has ever asked her to sit in a room where everyone can see her.',
  won: '{name} sat. She did not know what to do with her hands. Halfway through the second course she touched {cast:emeric}\'s sleeve and nodded at a cupbearer she had never seen before.',
  lost: '{name} sent her regrets and came anyway, in an apron, through the kitchen. She watched the hall all night from behind a tray. {cast:emeric} looked at her empty chair more than once.',
  dealTags: ['presence', 'insight'],
  cards: [
    {
      id: 'infiltrator.take_the_tray',
      name: 'Take The Tray',
      sphere: 'force',
      cost: 1,
      picture: 'generic.strength',
      effect: 'Make every tray in the kitchen too heavy for her to lift tonight.',
      won: 'She tried a tray in passing, out of habit, and it would not come up off the board.',
      lost: 'The tray was heavy as a millstone. She carried it anyway, on her hip, as tired servants do.',
    },
    {
      id: 'infiltrator.light_her_chair',
      name: 'Light Her Chair',
      sphere: 'spirit',
      cost: 2,
      picture: 'generic.light',
      effect: 'Let her see the empty chair from the doorway the way he sees it: as a place somebody is missing from.',
      won: 'She saw the chair, and saw that it was the only empty thing in the hall.',
      lost: 'She saw the chair, and thought how well a servant could watch it from the wall.',
    },
  ],
  told: {
    initiation: 'The lord\'s brother has laid a place at his high table for the servant who saved his life.',
    success: '{name} sat at the high table under her own face, and caught a cupbearer who did not belong there.',
    failure: '{name} watched the feast from behind a tray, with her chair at the high table empty.',
  },
  onWon: [
    threadSeed(INFILTRATOR_NO_MORE_NAMES_ID, THREAD_AFTER_DELAY_TICKS, "The paymaster who placed her in the lord's house has heard that she was seen at a high table."),
    threadBond('emeric', true),
    { kind: 'reputation_tally', key: 'heart.positive', delta: 1 },
    threadEvent('{name} sat at {cast:emeric}\'s table as his guest. A cupbearer nobody knew was taken out before the third course.'),
  ],
  onLost: [
    threadSeed(INFILTRATOR_NO_MORE_NAMES_ID, THREAD_AFTER_DELAY_TICKS, "The paymaster who placed her in the lord's house has another house, and another name ready."),
    threadBond('emeric', false),
    threadMark('reputation_note', 'Left her chair empty and watched the feast from behind a tray'),
    threadEvent('{cast:emeric} laid a place at his table for a guest who did not come. A servant nobody had hired was seen in the hall.'),
  ],
  wonEnding: {
    overview:
      'The cupbearer had a paper of grey powder sewn into his cuff. {cast:emeric} did not make a speech about it. ' +
      'He said only, to the table, that this was his guest, and he said her name. ' +
      'Forty people have now seen her face with a name on it. She will never work that county again. She stayed for the sweet course.',
    changes: [
      personChange(
        'infiltrator_place_won_emeric', 'emeric', 'said her name',
        '{cast:emeric} said her name to his whole table. There is a chair in that hall that is hers.',
        'gain',
      ),
      hookChange(
        'infiltrator_place_won_face', 'A Face With A Name On It', 'seen her face',
        'Forty people have seen her face and heard her name with it. She cannot be nobody in that county again.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      'Nothing happened at the feast, or nothing she could reach from the wall. ' +
      '{cast:emeric} found her afterwards in the scullery. He said he had not needed another servant. He has forty. ' +
      'He said he had wanted one person in that hall he did not have to wonder about, and that she had come as someone he had to wonder about.',
    changes: [
      personChange(
        'infiltrator_place_lost_emeric', 'emeric', 'has to wonder about',
        '{cast:emeric} counts her among the people he has to wonder about. He will not lay the place again.',
        'loss',
      ),
      hookChange(
        'infiltrator_place_lost_chair', 'An Empty Chair', 'chair',
        'There was a chair for her at a high table, once. She watched it all night from the wall.',
        'loss',
      ),
    ],
  },
});

export const INFILTRATOR_WHAT_THE_SERVANTS_SAW: UnifiedActionTemplate = threadScene({
  id: INFILTRATOR_WHAT_THE_SERVANTS_SAW_ID,
  name: 'What The Servants Saw',
  reach: 'shadow',
  difficulty: SERVANTS_SAW_DIFFICULTY,
  stakes: {
    goal: 'tell the widow about the letter',
    risk: 'tell the widow she carried trays and saw nothing',
    won: 'told the widow about the letter',
    lost: 'told the widow she carried trays and saw nothing',
  },
  description: 'The lord\'s brother drank at the feast and died. His widow is asking every servant who was there what they saw.',
  purposeLine: 'Tell her what she saw',
  cast: [odile],
  scene:
    'The lord\'s brother drank at the feast and was dead before morning. {cast:odile} is his widow, and she does not believe in a bad oyster. ' +
    'She has gone through everyone who served that night, one at a time. She has come to the last of them: a servant who was a month in the house and then was not. ' +
    'She asks {name} what she asked the others. What did you see? ' +
    '{name} saw the letter, the day before, in the lord\'s study. She served the feast with a steady tray.',
  won: '{name} told her about the letter: where it lay, what it ordered, and that she read it the day before and poured the wine anyway. {cast:odile} did not move for some time.',
  lost: '{name} said she had carried trays and seen nothing. {cast:odile} said that every one of them had said so, in those words, and that it was a strange thing for twenty people to see.',
  dealTags: ['insight', 'social'],
  cards: [
    {
      id: 'infiltrator.cold_hands',
      name: 'Cold Hands',
      sphere: 'entropy',
      cost: 1,
      picture: 'generic.dark',
      effect: 'Make her hands as cold as they were when she took her pay that night.',
      won: 'Her hands went cold, and she put them on the table where the widow could see them, and began.',
      lost: 'Her hands went cold, and she folded them in her apron as a servant does.',
    },
    {
      id: 'infiltrator.the_letter_again',
      name: 'The Letter Again',
      sphere: 'time',
      cost: 2,
      picture: 'generic.memory',
      effect: 'Put the letter in front of her eyes again, every line of it, as it lay in the study.',
      won: 'She saw the letter again and read it out to the widow, line by line.',
      lost: 'She saw the letter again, and put it back exactly as it lay.',
    },
  ],
  told: {
    initiation: 'The widow of the lord\'s brother has asked {name} what she saw on the night of the feast.',
    success: '{name} told the widow that she read the order for the poison and served the feast anyway.',
    failure: '{name} told the widow of the lord\'s brother that she saw nothing.',
  },
  onWon: [
    threadBond('odile', true),
    threadSeed(INFILTRATOR_HER_OWN_NAME_ID, THREAD_CLOSE_DELAY_TICKS, 'The widow knows there was a letter. She means to put it in front of a magistrate.'),
    threadEvent('{cast:odile} has learned from {name} that her husband\'s death was ordered in writing, and read beforehand.'),
  ],
  onLost: [
    threadMark('concealed_action', 'Told a widow she saw nothing on the night her husband was poisoned'),
    threadSeed(INFILTRATOR_HER_OWN_NAME_ID, THREAD_CLOSE_DELAY_TICKS, 'The widow has heard "nothing" from twenty servants. A paymaster sells everything twice.'),
    threadEvent('{cast:odile} asked twenty servants what they saw at the feast. All twenty saw nothing, {name} among them.'),
  ],
  wonEnding: {
    overview:
      '{cast:odile} asked what she had been paid. {name} told her: double. ' +
      '{cast:odile} said that she would not waste hatred on a servant when there was a lord to spend it on, but that {name} should not mistake that for anything else. ' +
      'She said a letter is no use to her without someone who read it. She would be back.',
    changes: [
      personChange(
        'infiltrator_saw_won_odile', 'odile', 'knows there was a letter',
        '{cast:odile} knows there was a letter, and who read it and poured the wine.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:odile} thanked her, as she had thanked the other nineteen. ' +
      'At the door she said that the others had been afraid of the lord, which she understood. She said {name} had not looked afraid. She had looked practised. ' +
      'She has written something beside the last name on her list.',
    changes: [
      personChange(
        'infiltrator_saw_lost_odile', 'odile', 'looked practised',
        '{cast:odile} thinks the last servant on her list looked practised. She has not finished with her.',
        'loss',
      ),
      hookChange(
        'infiltrator_saw_lost_list', 'The Last Name On The List', 'beside the last name',
        'A widow has written something beside the last name on her list of servants. The name is one of {name}\'s.',
        'loss',
      ),
    ],
  },
});

export const INFILTRATOR_HER_OWN_NAME: UnifiedActionTemplate = threadScene({
  id: INFILTRATOR_HER_OWN_NAME_ID,
  name: 'Her Own Name',
  reach: 'heart',
  difficulty: HER_OWN_NAME_DIFFICULTY,
  stakes: {
    goal: 'testify to the letter under her true name',
    risk: 'send a statement signed by a servant who never lived',
    won: 'testified to the letter under her true name',
    lost: 'sent a statement signed by a servant who never lived',
  },
  description: 'The widow has brought the poisoning before a magistrate. She needs a witness who read the letter, with a name a clerk can find.',
  purposeLine: 'Say her name in court',
  cast: [odile],
  scene:
    '{cast:odile} knows about the letter now: from {name}, or from the paymaster, who sells everything twice. ' +
    'She has brought it before a magistrate. The lord calls it a widow\'s grief. ' +
    'She needs a witness who stood in the study and read the order, and a witness needs a name that a clerk can find a birth for. ' +
    '{name} knows what the letter said, word for word. She has a scrap in her boot with a name on it that she has not used since she was a girl. ' +
    '{cast:odile} says she can have a day to think, and that the court sits tomorrow.',
  won: '{name} stood up before the magistrate and said her name. It came out hoarse. Then she said the letter, word for word, and the lord\'s advocate stopped writing.',
  lost: '{name} sent a statement, well written and signed Tess Arden, kitchen servant. The lord\'s advocate asked the court to produce Tess Arden. Nobody could.',
  dealTags: ['presence', 'lore'],
  cards: [
    {
      id: 'infiltrator.her_first_voice',
      name: 'Her First Voice',
      sphere: 'time',
      cost: 2,
      picture: 'generic.memory',
      effect: 'Give her back the voice she had before she learned any of the others.',
      won: 'The voice that came was a girl\'s, and rough from lying unused, and hers.',
      lost: 'The voice came, and she did not know it, and wrote instead.',
    },
    {
      id: 'infiltrator.hold_her_in_the_light',
      name: 'Hold Her In The Light',
      sphere: 'spirit',
      cost: 1,
      picture: 'generic.light',
      effect: 'Keep her standing where the courtroom window falls, a breath longer than she can bear.',
      won: 'She stood in the light until standing there stopped being the hard part.',
      lost: 'She stood in the light for a breath, and stepped back to the wall, where servants wait.',
    },
  ],
  told: {
    initiation: 'A magistrate will hear the poisoning of the lord\'s brother if {name} will testify under her own name.',
    success: '{name} testified under her true name that she read the lord\'s order for his brother\'s poison.',
    failure: '{name} sent the court a statement from a servant who does not exist, and the lord was not charged.',
  },
  onWon: [
    threadSeed(INFILTRATOR_WHAT_THE_LORD_PAYS_ID, THREAD_AFTER_DELAY_TICKS, 'The lord knows which servant read his letter. He would rather buy her than fight her.'),
    threadBond('odile', true),
    { kind: 'reputation_tally', key: 'heart.positive', delta: 1 },
    threadEvent('{name} told a magistrate her true name and what the lord\'s letter said. The lord has been summoned to answer it.'),
  ],
  onLost: [
    threadSeed(INFILTRATOR_WHAT_THE_LORD_PAYS_ID, THREAD_AFTER_DELAY_TICKS, 'The lord has heard there was a servant who read his letters. He has a use for one.'),
    threadBond('odile', false),
    threadMark('betrayal', 'Sent a widow\'s court a witness who does not exist'),
    threadEvent('The court asked for Tess Arden, kitchen servant, and nobody came. {cast:odile}\'s case was set aside.'),
  ],
  wonEnding: {
    overview:
      'The lord was summoned. He may yet buy his way out; lords do. ' +
      'The clerk found the birth: a tanner\'s daughter, in a town {name} has not seen since. It is written into the court roll beside what she said. ' +
      '{cast:odile} did not thank her. She said the name suited her better than the others had, and that she had heard four of the others.',
    changes: [
      personChange(
        'infiltrator_name_won_odile', 'odile', 'has her witness',
        '{cast:odile} has her witness, on the roll, under a name that can be found.',
        'gain',
      ),
      hookChange(
        'infiltrator_name_won_roll', 'On The Court Roll', 'written into the court roll',
        'Her true name is written into the court roll. Anyone she has ever worked against can read it there.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The case was set aside for want of a witness. The lord gave a dinner. ' +
      '{cast:odile} came to find {name} once more. She said she had been wrong about one thing. ' +
      'She had thought the letter was the worst of it. But a person who could have been anyone, and chose that night and this one to be nobody, was worse.',
    changes: [
      personChange(
        'infiltrator_name_lost_odile', 'odile', 'for want of a witness',
        '{cast:odile} lost her case for want of a witness. She knows exactly who the witness was.',
        'loss',
      ),
      hookChange(
        'infiltrator_name_lost_lord', 'A Lord Who Was Not Charged', 'gave a dinner',
        'The lord gave a dinner the night the case was set aside. He has heard there was a servant who read his letters.',
        'loss',
      ),
    ],
  },
});

export const INFILTRATOR_NO_MORE_NAMES: UnifiedActionTemplate = threadScene({
  id: INFILTRATOR_NO_MORE_NAMES_ID,
  name: 'No More Names',
  reach: 'shadow',
  difficulty: NO_MORE_NAMES_DIFFICULTY,
  stakes: {
    goal: 'tell the paymaster she is done being other people',
    risk: 'take the next name the paymaster has ready',
    won: 'told the paymaster she was done being other people',
    lost: 'took the next name the paymaster had ready',
  },
  description: 'The man who placed {name} in the lord\'s house has the next house ready, and the next name.',
  purposeLine: 'Refuse the name',
  cast: [josse, emeric],
  scene:
    '{cast:josse} is the paymaster who put {name} in the lord\'s house. He is not angry about how that ended. A servant who spoils one job is still a servant who was never caught. ' +
    'He has the next house: a wool factor on the coast, a month as a laundress, double again. He has the name ready too, and slides it across on a slip of paper. ' +
    'It is a good name. It would fit her by the end of a week, as they all have. ' +
    '{cast:emeric} has seen her face now and will not forget it, whatever name he was given with it. ' +
    'The real one is still on the scrap in her boot. {cast:josse} is waiting for her to pick up the slip.',
  won: '{name} pushed the slip back across the table and said she had a name. {cast:josse} asked which one. She told him, and it did not come out hoarse.',
  lost: '{name} picked up the slip and read it twice, to learn it. {cast:josse} said he had never doubted her.',
  dealTags: ['insight', 'social'],
  cards: [
    {
      id: 'infiltrator.the_scrap_in_her_boot',
      name: 'The Scrap In Her Boot',
      sphere: 'spirit',
      cost: 1,
      picture: 'generic.oath',
      effect: 'Make the scrap in her boot press against her heel until she has to stand differently.',
      won: 'She shifted her weight, and felt the scrap, and remembered what was written on it.',
      lost: 'She shifted her weight and the scrap stopped pressing.',
    },
    {
      id: 'infiltrator.every_face_at_once',
      name: 'Every Face At Once',
      sphere: 'mind',
      cost: 2,
      picture: 'generic.memory',
      effect: 'Show her all of them in a row: every laundress, cupbearer and kitchen girl she has been.',
      won: 'She saw them all in a row and could not find herself among them. That decided it.',
      lost: 'She saw them all in a row. They looked like company.',
    },
  ],
  told: {
    initiation: 'The paymaster who placed {name} in the lord\'s house has brought her the next house and the next name.',
    success: '{name} gave the paymaster his slip of paper back and told him her own name.',
    failure: '{name} took the next name the paymaster had ready for her.',
  },
  onWon: [
    { kind: 'bond_change', withAgentId: '$cast:josse', sentimentDelta: THREAD_BOND_LOSS, trustDelta: THREAD_BOND_LOSS },
    { kind: 'reputation_tally', key: 'heart.positive', delta: 1 },
    threadEvent('{name} told {cast:josse}, who has paid her for years to be other people, that she was finished with it.'),
  ],
  onLost: [
    threadBond('josse', true),
    threadMark('concealed_action', 'Took another name from the paymaster'),
    threadEvent('{cast:josse} has a laundress on the coast now. Her name was written for her on a slip of paper.'),
  ],
  wonEnding: {
    overview:
      '{cast:josse} folded the slip away. He said a spy who uses her own name is only a woman who listens at doors, and nobody pays for that. ' +
      'He said he would not be back, and then, at the door, that he had liked the work she did. ' +
      'She has no trade now. She took the scrap out of her boot that night, read it, and put it in her pocket.',
    changes: [
      personChange(
        'infiltrator_names_won_josse', 'josse', 'will not be back',
        '{cast:josse} will not be back. He knows her true name and has no use for it.',
        'mixed',
      ),
      hookChange(
        'infiltrator_names_won_name', 'One Name', 'has one name',
        '{name} has one name and no trade. It is in her pocket, where she can reach it.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The wool factor\'s house is a month\'s work and she will do it well. {cast:josse} paid half in advance. ' +
      '{cast:emeric} was the one person who ever went looking for who she was. ' +
      'By the time the month is out she will answer to the name on the slip without thinking, and the scrap will still be in her boot.',
    changes: [
      personChange(
        'infiltrator_names_lost_josse', 'josse', 'has her for another house',
        '{cast:josse} has her for another house, and expects to have her for the one after.',
        'loss',
      ),
      hookChange(
        'infiltrator_names_lost_slip', 'The Name On The Slip', 'a laundress on the coast',
        'There is a laundress on the coast for a month. She has clean hands, and nobody will find her afterwards.',
        'loss',
      ),
    ],
  },
});

export const INFILTRATOR_WHAT_THE_LORD_PAYS: UnifiedActionTemplate = threadScene({
  id: INFILTRATOR_WHAT_THE_LORD_PAYS_ID,
  name: 'What The Lord Pays',
  reach: 'shadow',
  difficulty: WHAT_THE_LORD_PAYS_DIFFICULTY,
  stakes: {
    goal: 'take the lord\'s offer to the widow, purse and all',
    risk: 'take the lord\'s purse and a post far away',
    won: 'took the lord\'s offer to the widow, purse and all',
    lost: 'took the lord\'s purse and a post far away',
  },
  description: 'The lord whose letter {name} read has sent his steward to buy her.',
  purposeLine: 'Take it to the widow',
  cast: [aubrey, odile],
  scene:
    'The lord has not finished with his brother\'s death. The court has, or it has not; lords are slow to hang either way. ' +
    'What he knows for certain is that a servant read a letter in his study, and he would rather own her than wonder about her. ' +
    '{cast:aubrey} is his steward. He puts a purse on the table and says it is four years of a servant\'s wage. ' +
    'There is a post with it, in a cousin\'s house six days north, under any name she likes. All that is asked is that she is not here. ' +
    '{cast:odile} would give a great deal to hold that purse in front of a magistrate and say where it came from.',
  won: '{name} took the purse, thanked him, and carried it straight to {cast:odile} with the steward\'s words still fresh. {cast:odile} weighed it in her hand and smiled for the first time.',
  lost: '{name} took the purse, and the road north. {cast:aubrey} wrote one line to his lord: the matter of the servant is closed.',
  dealTags: ['insight', 'presence'],
  cards: [
    {
      id: 'infiltrator.a_steady_tray',
      name: 'A Steady Tray',
      sphere: 'mind',
      cost: 1,
      picture: 'generic.focus',
      effect: 'Give her back the steady hands she served the feast with, and put the purse in them.',
      won: 'She carried the purse across the town as she once carried the wine, and this time she knew what was in it.',
      lost: 'Her hands were steady. They have always been steady. It has never yet made them hers.',
    },
    {
      id: 'infiltrator.the_wine_she_poured',
      name: 'The Wine She Poured',
      sphere: 'entropy',
      cost: 2,
      picture: 'generic.decay',
      effect: 'Put the smell of that night\'s wine in the steward\'s purse when she opens it.',
      won: 'The coins smelled of the wine she poured. She could not have spent one of them.',
      lost: 'The coins smelled of the wine she poured. She tied the purse shut and the smell went away.',
    },
  ],
  told: {
    initiation: 'The lord\'s steward has offered {name} four years\' wages and a post far away, to be gone.',
    success: '{name} carried the lord\'s purse to his brother\'s widow and told her what it was for.',
    failure: '{name} took the lord\'s purse and a post six days north.',
  },
  onWon: [
    threadBond('odile', true),
    { kind: 'bond_change', withAgentId: '$cast:aubrey', sentimentDelta: THREAD_BOND_LOSS, trustDelta: THREAD_BOND_LOSS },
    { kind: 'reputation_tally', key: 'shadow.positive', delta: 1 },
    threadEvent('{name} brought {cast:odile} a purse the lord had paid to make a witness disappear.'),
  ],
  onLost: [
    threadBond('odile', false),
    threadMark('betrayal', 'Took the lord\'s money to be gone'),
    threadEvent('{cast:aubrey} paid a servant four years\' wages to leave the county. She left.'),
  ],
  wonEnding: {
    overview:
      '{cast:odile} has the purse under seal, with the steward\'s name and the day written on the wax. ' +
      'A lord may explain a letter as a widow\'s grief. It is harder to explain four years\' wages paid to a kitchen servant to go north. ' +
      '{cast:odile} said that for once {name} had carried something into a house and told the mistress what it was. She said it was an improvement.',
    changes: [
      personChange(
        'infiltrator_pays_won_odile', 'odile', 'has the purse under seal',
        '{cast:odile} has the purse under seal, and a second thing to put in front of a magistrate.',
        'gain',
      ),
      personChange(
        'infiltrator_pays_won_aubrey', 'aubrey', 'has to tell his lord',
        '{cast:aubrey} has to tell his lord where the money went. The lord knows her face and that she cannot be bought.',
        'mixed',
      ),
    ],
  },
  lostEnding: {
    overview:
      'The cousin\'s house is comfortable and nobody in it asks her anything. She chose a name for it on the road. ' +
      '{cast:odile} heard within the week, as widows hear things. She sent no message. ' +
      'The lord has stopped wondering about the servant who read his letter. He was the only one of them she put at ease.',
    changes: [
      personChange(
        'infiltrator_pays_lost_odile', 'odile', 'heard within the week',
        '{cast:odile} heard within the week what the servant was paid, and by whom. She has stopped looking for her.',
        'loss',
      ),
      hookChange(
        'infiltrator_pays_lost_post', 'A Post Six Days North', 'the lord\'s money',
        '{name} is living on the lord\'s money, six days north, under a name she chose on the road.',
        'loss',
      ),
    ],
  },
});

export const FIRST_THREAD_INFILTRATOR: readonly UnifiedActionTemplate[] = [
  INFILTRATOR_A_SERVANTS_HAND,
  INFILTRATOR_A_PLACE_LAID,
  INFILTRATOR_WHAT_THE_SERVANTS_SAW,
  INFILTRATOR_HER_OWN_NAME,
  INFILTRATOR_NO_MORE_NAMES,
  INFILTRATOR_WHAT_THE_LORD_PAYS,
];
