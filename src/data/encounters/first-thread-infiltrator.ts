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

export const INFILTRATOR_A_SERVANTS_HAND_ID = 'first.infiltrator.a_servants_hand';
export const INFILTRATOR_A_PLACE_LAID_ID = 'first.infiltrator.a_place_laid';
export const INFILTRATOR_WHAT_THE_SERVANTS_SAW_ID = 'first.infiltrator.what_the_servants_saw';
export const INFILTRATOR_HER_OWN_NAME_ID = 'first.infiltrator.her_own_name';

/** Giving a true name after years of giving none. */
const SERVANTS_HAND_DIFFICULTY = 0.5;
/** Sitting in a room as herself. */
const PLACE_LAID_DIFFICULTY = 0.5;
/** Telling a widow what she let happen. */
const SERVANTS_SAW_DIFFICULTY = 0.55;
/** Standing up in a court with nothing to hide behind. */
const HER_OWN_NAME_DIFFICULTY = 0.55;

const emeric = threadPerson('emeric', 'Emeric Vane', 'noble', 'brother_of_the_lord');
const odile = threadPerson('odile', 'Odile Vane', 'noble', 'widow_of_the_brother');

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
        'infiltrator_hand_lost_tess', 'Tess', 'a kitchen girl called Tess',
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
    threadBond('emeric', true),
    { kind: 'reputation_tally', key: 'heart.positive', delta: 1 },
    threadEvent('{name} sat at {cast:emeric}\'s table as his guest. A cupbearer nobody knew was taken out before the third course.'),
  ],
  onLost: [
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
    threadBond('odile', true),
    { kind: 'reputation_tally', key: 'heart.positive', delta: 1 },
    threadEvent('{name} told a magistrate her true name and what the lord\'s letter said. The lord has been summoned to answer it.'),
  ],
  onLost: [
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

export const FIRST_THREAD_INFILTRATOR: readonly UnifiedActionTemplate[] = [
  INFILTRATOR_A_SERVANTS_HAND,
  INFILTRATOR_A_PLACE_LAID,
  INFILTRATOR_WHAT_THE_SERVANTS_SAW,
  INFILTRATOR_HER_OWN_NAME,
];
