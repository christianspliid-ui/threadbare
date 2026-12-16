/**
 * The Oracle's own thread: who gets to read it.
 *
 * Her opening scene (`CO-ORACLE`) has the child of her vision, the one who will be
 * crowned, asleep in a doorway across the street while the regent's men ask at every
 * door for boys his age. She crosses the street and tells his mother (pole a), or she
 * writes it in cipher and sets the page aside (pole b).
 *
 * - Told her: `the_rest_of_it` (the mother, Mara Dunn, sends to ask what else the
 *   vision showed, and the rest is hard), then `the_key` (the mother wants the boy,
 *   Kit, taught to read the cipher pages that are about him).
 * - Wrote it down: `why_she_watches` (the boy has noticed the woman at the window and
 *   comes up to ask), then `read_it_to_me` (the regent's man, Oswin Thrale, has her
 *   pages on his table and cannot read them).
 *
 * The half-measure (a coin and a note with no reason) goes the second way: the boy is
 * still in the doorway, and nobody has been told. Shape: `first-thread-shared.ts`.
 *
 * A season after either close: `the_empty_place` (told her: the mother asks what the empty
 * place at the crowning means, and the honest answer is that she does not know) and
 * `the_bridge` (wrote it down: one of her pages says a bridge will fall on a market day,
 * and the bridge warden, Tobias Wren, is a short walk away).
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

export const ORACLE_THE_REST_OF_IT_ID = 'first.oracle.the_rest_of_it';
export const ORACLE_THE_KEY_ID = 'first.oracle.the_key';
export const ORACLE_WHY_SHE_WATCHES_ID = 'first.oracle.why_she_watches';
export const ORACLE_READ_IT_TO_ME_ID = 'first.oracle.read_it_to_me';
export const ORACLE_THE_EMPTY_PLACE_ID = 'first.oracle.the_empty_place';
export const ORACLE_THE_BRIDGE_ID = 'first.oracle.the_bridge';

/** Telling a mother the half she left out. */
const THE_REST_OF_IT_DIFFICULTY = 0.55;
/** Giving away the one thing that makes her pages hers. */
const THE_KEY_DIFFICULTY = 0.5;
/** Saying a vision to the child it is about. */
const WHY_SHE_WATCHES_DIFFICULTY = 0.55;
/** Reading true pages aloud to a soldier, and not that one. */
const READ_IT_TO_ME_DIFFICULTY = 0.65;
/** Saying "I do not know" when she is the one person who is supposed to. */
const THE_EMPTY_PLACE_DIFFICULTY = 0.5;
/** Walking up to a stranger in daylight to tell him something she has no way to prove. */
const THE_BRIDGE_DIFFICULTY = 0.55;

const mara = threadPerson('mara', 'Mara Dunn', 'laborer', 'mother_of_the_boy');
const kit = threadPerson('kit', 'Kit Dunn', 'civilian', 'boy_from_the_doorway');
const thrale = threadPerson('thrale', 'Oswin Thrale', 'guard_captain', 'the_regents_man');
const wren = threadPerson('wren', 'Tobias Wren', 'guard', 'warden_of_the_bridge');

export const ORACLE_THE_REST_OF_IT: UnifiedActionTemplate = threadScene({
  id: ORACLE_THE_REST_OF_IT_ID,
  name: 'The Rest Of It',
  reach: 'eye',
  difficulty: THE_REST_OF_IT_DIFFICULTY,
  stakes: {
    goal: 'tell the mother the part she left out',
    risk: 'send back only the crown',
    won: 'told the mother the part she left out',
    lost: 'sent back only the crown',
  },
  description: 'The mother {name} warned has come back by night. She wants to hear the whole of the vision, and {name} told her only the half that would make her run.',
  purposeLine: 'Tell her all of it',
  cast: [mara],
  scene:
    '{cast:mara} left the city by noon that day, with the boy, on a stranger\'s word. She has come back alone, by night, to the stranger\'s door. ' +
    'She says that she believed it, more fool her, and has been living in a barn on the strength of it. Now she wants the rest. Crowned how? When? By whom? ' +
    '{name} told her that her son would be crowned and that the regent was looking for him. She did not tell her what stands between the doorway and the crown. It is on the page, in cipher. ' +
    'In the vision the boy is crowned alone. There is no woman beside him. {name} has read that line many times, and it reads the same.',
  won: '{name} fetched the page and read it to her, line by line, out of the cipher: the crown, the years before it, and the empty place where a mother would stand. {cast:mara} heard it out. She asked to hear the last line twice.',
  lost: '{name} told her about the crown again, with more detail this time: the hall, the banners. She said the rest was unclear. {cast:mara} went back to the barn with a head full of banners.',
  dealTags: ['insight', 'social'],
  cards: [
    {
      id: 'oracle.the_empty_place',
      name: 'The Empty Place',
      sphere: 'mind',
      cost: 1,
      picture: 'generic.focus',
      effect: 'Hold the vision still for her at its last moment: the boy, the crown, and the space beside him.',
      won: 'She saw the empty place as clearly as the crown, and could not report one without the other.',
      lost: 'She saw the empty place, and looked at the banners.',
    },
    {
      id: 'oracle.a_plain_tongue',
      name: 'A Plain Tongue',
      sphere: 'spirit',
      cost: 2,
      picture: 'generic.light',
      effect: 'Take the cipher out of her mouth, so that what she has written comes out in a mother\'s words.',
      won: 'It came out plainly, in words a woman from a doorway would use, and that made it bearable to say.',
      lost: 'It would have come out plainly, and that was exactly what she could not face.',
    },
  ],
  told: {
    initiation: 'The mother of the boy in {name}\'s vision has come back to ask what else she saw.',
    success: '{name} read the boy\'s mother the whole vision, including that he is crowned alone.',
    failure: '{name} told the boy\'s mother only about the crown, and kept back the rest.',
  },
  onWon: [
    threadBond('mara', true),
    { kind: 'reputation_tally', key: 'eye.positive', delta: 1 },
    threadSeed(ORACLE_THE_KEY_ID, THREAD_CLOSE_DELAY_TICKS, 'The boy\'s mother knows the whole of the vision. She has been thinking about what she would want him to have, if she is not there.'),
    threadEvent('{name} read a page of cipher aloud to {cast:mara}. It is the first time anybody but her has heard one.'),
  ],
  onLost: [
    threadBond('mara', false),
    threadMark('secret_knowledge', 'Knows the boy is crowned alone, and told his mother only of the crown'),
    threadSeed(ORACLE_THE_KEY_ID, THREAD_CLOSE_DELAY_TICKS, 'The boy\'s mother has been told of a crown and nothing of its price. She means to come back to that door.'),
    threadEvent('{cast:mara} asked {name} for the rest of the vision and was given banners.'),
  ],
  wonEnding: {
    overview:
      '{cast:mara} did not cry. She said that she had not expected to be standing beside a king, a woman like her, and that it was as well to know. ' +
      'She said it meant she had only so long to teach him things. She began counting them on her fingers, there at the table. ' +
      '{name} has always thought of a vision as a thing to be kept safe. She had not thought of it as something a person could use.',
    changes: [
      personChange(
        'oracle_rest_won_mara', 'mara', 'only so long to teach him things',
        '{cast:mara} knows she has only so long to teach him things. She trusts the woman who told her so.',
        'gain',
      ),
      hookChange(
        'oracle_rest_won_use', 'Something A Person Can Use', 'something a person could use',
        'A vision turned out to be something a person could use. Somebody else has heard a whole page now.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:mara} has started telling the boy he will be a king. She tells him in the barn, at night, as a comfort. She has described the banners. ' +
      'Boys repeat things. ' +
      '{name} kept the hard line safe in cipher. The soft half is loose in the countryside, in a child\'s mouth, with the regent\'s men still asking.',
    changes: [
      personChange(
        'oracle_rest_lost_mara', 'mara', 'telling the boy he will be a king',
        '{cast:mara} has started telling the boy he will be a king. She was given the crown and none of the caution.',
        'loss',
      ),
      hookChange(
        'oracle_rest_lost_loose', 'In A Child\'s Mouth', 'loose in the countryside',
        'The soft half of the vision is loose in the countryside. Half a truth has done what she feared a whole one would.',
        'loss',
      ),
    ],
  },
});

export const ORACLE_THE_KEY: UnifiedActionTemplate = threadScene({
  id: ORACLE_THE_KEY_ID,
  name: 'The Key',
  reach: 'eye',
  difficulty: THE_KEY_DIFFICULTY,
  stakes: {
    goal: 'teach the boy to read her cipher',
    risk: 'keep the cipher hers alone',
    won: 'taught the boy to read her cipher',
    lost: 'kept the cipher hers alone',
  },
  description: 'The boy\'s mother has brought him to {name}\'s door. She wants him taught to read the pages that are about him.',
  purposeLine: 'Give him the key',
  cast: [mara, kit],
  scene:
    '{cast:mara} has brought the boy this time, under a sack, after dark. {cast:kit} is nine. He is looking at the shelves of dated pages as another child would look at a sweetshop. ' +
    'His mother says it straight. There are pages here about her son. One day she may not be there to tell him what is on them. She wants him able to read them for himself. ' +
    'Nobody has ever read {name}\'s cipher. She made it at fourteen, so that nobody could. Every vision she has had is in it, and not only his. ' +
    'The boy has found the page with last night\'s date and is holding it upside down, frowning, trying.',
  won: '{name} turned the page the right way up in his hands and showed him the first sign: the one that means I saw. By midnight he had six of them. He read her one line back, slowly, and it was the first time she had ever heard her own writing in another voice.',
  lost: '{name} took the page gently out of his hands. She said that she would read to him whatever he needed, whenever he came. {cast:mara} asked what happened on the day that {name} was not there either.',
  dealTags: ['lore', 'social'],
  cards: [
    {
      id: 'oracle.fourteen',
      name: 'Fourteen',
      sphere: 'time',
      cost: 1,
      picture: 'generic.memory',
      effect: 'Bring back the girl who made the cipher, and what she was hiding from.',
      won: 'She remembered what she had been afraid of at fourteen, and it was not a boy of nine.',
      lost: 'She remembered what she had been afraid of at fourteen, and was afraid of it again.',
    },
    {
      id: 'oracle.quick_eyes',
      name: 'Quick Eyes',
      sphere: 'mind',
      cost: 2,
      picture: 'generic.focus',
      effect: 'Sharpen the boy\'s guessing, so that he works out one sign by himself while she hesitates.',
      won: 'He guessed a sign by himself and looked up for her to say yes, and she said it.',
      lost: 'He guessed a sign by himself, and it alarmed her how fast.',
    },
  ],
  told: {
    initiation: 'The boy\'s mother has asked {name} to teach him the cipher her visions are written in.',
    success: '{name} began teaching the boy of her vision to read her cipher.',
    failure: '{name} would not teach anyone her cipher, even the boy her pages are about.',
  },
  onWon: [
    threadSeed(ORACLE_THE_EMPTY_PLACE_ID, THREAD_AFTER_DELAY_TICKS, 'The mother has been thinking about the last line of the page: the empty place where she ought to stand.'),
    threadBond('kit', true),
    threadBond('mara', true),
    { kind: 'reputation_tally', key: 'eye.positive', delta: 1 },
    threadEvent('{name} is teaching {cast:kit} her cipher. He can read six signs, and one line about himself.'),
  ],
  onLost: [
    threadSeed(ORACLE_THE_EMPTY_PLACE_ID, THREAD_AFTER_DELAY_TICKS, 'The mother has been thinking about the last line of the page: the empty place where she ought to stand.'),
    threadBond('mara', false),
    threadMark('reputation_note', 'Will read a vision aloud, and will not let another person read one'),
    threadEvent('{name} refused to teach {cast:kit} the cipher. His future is on her shelf, and only she can read it.'),
  ],
  wonEnding: {
    overview:
      '{cast:kit} comes on dark nights and learns four signs at a time. He is not much interested in his own pages. He likes the one about the bridge. ' +
      '{cast:mara} sits by the door and does not ask what they say. She has got what she came for: it does not depend on one woman any more. ' +
      'She writes everything down. Somebody is going to read it.',
    changes: [
      personChange(
        'oracle_key_won_kit', 'kit', 'learns four signs at a time',
        '{cast:kit} learns four signs at a time. One day he will read every page she has written, and she has agreed to that.',
        'gain',
      ),
      personChange(
        'oracle_key_won_mara', 'mara', 'got what she came for',
        '{cast:mara} has got what she came for. Her son\'s future no longer sits in one woman\'s head.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:mara} did not argue. She took the boy back under the sack. At the door she said that a thing only one person can read is a thing that dies with her. ' +
      '{name} dated a page that night and set it aside, as always. She looked at the shelves for some time. ' +
      'She writes everything down. Nobody has ever read it, and she has now made sure.',
    changes: [
      personChange(
        'oracle_key_lost_mara', 'mara', 'dies with her',
        '{cast:mara} says a thing only one person can read is a thing that dies with her. She will not bring the boy again.',
        'loss',
      ),
      hookChange(
        'oracle_key_lost_shelves', 'Nobody Has Ever Read It', 'she has now made sure',
        'Nobody has ever read her pages, and she has now made sure. The boy\'s own future is shut on a shelf.',
        'loss',
      ),
    ],
  },
});

export const ORACLE_WHY_SHE_WATCHES: UnifiedActionTemplate = threadScene({
  id: ORACLE_WHY_SHE_WATCHES_ID,
  name: 'Why She Watches',
  reach: 'eye',
  difficulty: WHY_SHE_WATCHES_DIFFICULTY,
  stakes: {
    goal: 'tell the boy what she saw about him',
    risk: 'give him bread and say she likes the view',
    won: 'told the boy what she saw about him',
    lost: 'gave him bread and said she liked the view',
  },
  description: 'The boy from the doorway has noticed the woman at the window. He has climbed her stairs to ask why she is always looking at him.',
  purposeLine: 'Tell him',
  cast: [kit],
  scene:
    '{cast:kit} is still in the doorway across the street. He is eight or nine, and a street boy notices who looks at him. He has noticed the window. ' +
    'Today he has come up the stairs, uninvited, and is standing in her room with his chin up. He asks whether she is one of the regent\'s lot. He asks why else she would watch a doorway. ' +
    'The page is on the shelf behind her, dated, in cipher. She has never told anyone a vision. ' +
    'He is not a page. He has a scab on his knee and he is ready to run. The regent\'s men were on this street again this morning.',
  won: '{name} told him. She said that she saw things before they happened and wrote them down, and that she had seen him, grown, with a crown on. She said that the men asking at doors were asking for him, and that he must not sleep in that doorway again.',
  lost: '{name} said that she liked the view. She gave him the heel of a loaf. {cast:kit} took it, since he is not a fool, and looked once at the shelf of pages on his way out.',
  dealTags: ['insight', 'social'],
  cards: [
    {
      id: 'oracle.a_scab_on_his_knee',
      name: 'A Scab On His Knee',
      sphere: 'life',
      cost: 1,
      picture: 'generic.mercy',
      effect: 'Fix her eye on the boy as he stands there: the knee, the chin, the readiness to run.',
      won: 'She looked at the knee and not the page, and found that she could talk to a boy.',
      lost: 'She looked at the knee, and it made the crown seem a cruel thing to say aloud.',
    },
    {
      id: 'oracle.boots_on_the_street',
      name: 'Boots On The Street',
      sphere: 'force',
      cost: 2,
      picture: 'generic.blade',
      effect: 'Carry the sound of the regent\'s men up from the street, two doors nearer than they are.',
      won: 'She heard the boots and understood that the page would keep and the boy would not.',
      lost: 'She heard the boots, and it seemed safest of all to have said nothing to anybody.',
    },
  ],
  told: {
    initiation: 'The street boy from {name}\'s vision has climbed her stairs to ask why she watches him.',
    success: '{name} told the street boy her vision of him, and that the regent\'s men are looking for him.',
    failure: '{name} gave the street boy bread and told him nothing.',
  },
  onWon: [
    threadBond('kit', true),
    { kind: 'reputation_tally', key: 'eye.positive', delta: 1 },
    threadSeed(ORACLE_READ_IT_TO_ME_ID, THREAD_CLOSE_DELAY_TICKS, 'The boy has left the doorway. A neighbour has told the regent\'s man about a woman who writes all night in a hand nobody can read.'),
    threadEvent('{name} told {cast:kit} what she saw. The doorway across the street is empty.'),
  ],
  onLost: [
    threadBond('kit', false),
    threadMark('secret_knowledge', 'Knows why the regent wants the boy in the doorway, and has not told him'),
    threadSeed(ORACLE_READ_IT_TO_ME_ID, THREAD_CLOSE_DELAY_TICKS, 'The boy is still in the doorway. A neighbour has told the regent\'s man about a woman who writes all night in a hand nobody can read.'),
    threadEvent('{cast:kit} went back to his doorway with a heel of bread and no warning.'),
  ],
  wonEnding: {
    overview:
      '{cast:kit} did not believe the crown. He believed the part about the men at once, since that part matched what he already knew. ' +
      'He was gone from the doorway by dark, and his mother with him. He came back once, to the stairs, to say where a message would find them. ' +
      'She has told a vision. Nothing fell on her. A boy is sleeping somewhere the regent has not looked.',
    changes: [
      personChange(
        'oracle_watch_won_kit', 'kit', 'where a message would find them',
        '{cast:kit} told her where a message would find them. He does not believe in the crown, and he believes her.',
        'gain',
      ),
      hookChange(
        'oracle_watch_won_told', 'A Vision, Told', 'She has told a vision',
        'She has told a vision, to the one it was about. The boy is somewhere the regent has not looked.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:kit} is still in the doorway. He looks up at the window now, when she looks down, and neither of them waves. ' +
      'He has told the other street children that the woman up there writes about people. ' +
      'The regent\'s men have been down the street twice more. She watches them pass him each time, with the pen in her hand.',
    changes: [
      personChange(
        'oracle_watch_lost_kit', 'kit', 'still in the doorway',
        '{cast:kit} is still in the doorway. He knows she watches him, and thinks she is keeping a list for somebody.',
        'loss',
      ),
      hookChange(
        'oracle_watch_lost_children', 'The Woman Who Writes About People', 'writes about people',
        'The street children say the woman up there writes about people. That is the kind of thing that reaches a sergeant.',
        'loss',
      ),
    ],
  },
});

export const ORACLE_READ_IT_TO_ME: UnifiedActionTemplate = threadScene({
  id: ORACLE_READ_IT_TO_ME_ID,
  name: 'Read It To Me',
  reach: 'eye',
  difficulty: READ_IT_TO_ME_DIFFICULTY,
  stakes: {
    goal: 'read him true pages, and never that one',
    risk: 'read the boy\'s page aloud under his eye',
    won: 'read him true pages, and never that one',
    lost: 'read the boy\'s page aloud under his eye',
  },
  description: 'The regent\'s man has {name}\'s pages spread on his table. He cannot read the cipher, and he has sent for her to read it to him.',
  purposeLine: 'Not that page',
  cast: [thrale],
  scene:
    '{cast:thrale} is the regent\'s man, and he is thorough. A neighbour told him about a woman who writes all night in signs. He has had her shelves carried to the guardroom, and every page is on his table. ' +
    'He cannot read one of them. He is not angry about it. He has pulled out a chair for her. He picks up pages one at a time, and says: this one. Read. ' +
    'He will know a liar. It is his trade. What he does not know is which page matters. ' +
    'The boy\'s page is in the pile, eleven from the top. She can see its date from here. She has never read a vision aloud to a soul, and now she must read ten of them truly, and steadily, and then one more.',
  won: '{name} read him the bridge that would fall, the wet summer, the death of a bishop he had never heard of. Every word of it was true, and he could hear that it was. When he held up the eleventh she read him the page beneath it, in the same voice, and laid the two down together.',
  lost: '{name} read ten pages steadily. On the eleventh her voice changed. {cast:thrale} looked up. He said: again, that one, slower. She read it slower.',
  dealTags: ['finesse', 'peril'],
  cards: [
    {
      id: 'oracle.an_even_voice',
      name: 'An Even Voice',
      sphere: 'spirit',
      cost: 1,
      picture: 'generic.blessing',
      effect: 'Level her voice, so that a bishop\'s death and a child\'s crown would sound the same in it.',
      won: 'Her voice did not rise or fall for any of them, and he had nothing to hear.',
      lost: 'Her voice held level for ten pages. It was the breath before the eleventh that gave her away.',
    },
    {
      id: 'oracle.two_pages_as_one',
      name: 'Two Pages As One',
      sphere: 'matter',
      cost: 2,
      picture: 'generic.matter',
      effect: 'Make the eleventh page cling to the twelfth, as damp paper does, so that they lift together.',
      won: 'Two pages came up as one in his fingers, and she read him the one that showed.',
      lost: 'The pages clung, and he peeled them apart with a thumbnail. He is thorough.',
    },
  ],
  told: {
    initiation: 'The regent\'s man has seized {name}\'s pages and ordered her to read them to him.',
    success: '{name} read the regent\'s man ten true visions and kept the boy\'s page from him.',
    failure: '{name} read the regent\'s man the page about the boy who will be crowned.',
  },
  onWon: [
    threadSeed(ORACLE_THE_BRIDGE_ID, THREAD_AFTER_DELAY_TICKS, 'One of her pages is about a bridge. The date on it is close.'),
    threadBond('thrale', true),
    { kind: 'reputation_tally', key: 'eye.positive', delta: 1 },
    threadEvent('{name} read her visions aloud to {cast:thrale} for an afternoon. He sent her home with her pages and a warning about lamp oil.'),
  ],
  onLost: [
    threadSeed(ORACLE_THE_BRIDGE_ID, THREAD_AFTER_DELAY_TICKS, 'One of her pages is about a bridge. The date on it is close.'),
    threadBond('thrale', false),
    threadMark('betrayal', 'Read the regent\'s man the page about the crowned child'),
    threadEvent('{cast:thrale} has heard a page that describes a street boy of eight or nine, and a crown. He has asked which street.'),
  ],
  wonEnding: {
    overview:
      '{cast:thrale} gave her the pages back in a sack. He said that she was a harmless sort of madwoman and that the bishop was in excellent health. ' +
      'The bishop died nine days later. He has not sent for her again. He has, she hears, stopped asking about boys on her street. ' +
      'She read ten visions aloud to a stranger and the roof stayed on. The eleventh is back on her shelf, and she knows now that she can keep a thing by speaking as well as by silence.',
    changes: [
      personChange(
        'oracle_read_won_thrale', 'thrale', 'a harmless sort of madwoman',
        '{cast:thrale} took her for a harmless sort of madwoman, until the bishop died. He leaves her street alone.',
        'gain',
      ),
      hookChange(
        'oracle_read_won_shelf', 'Back On Her Shelf', 'back on her shelf',
        'The eleventh page is back on her shelf, unread. She kept it under a soldier\'s eye by reading everything else.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:thrale} was very civil. He thanked her. He kept that page and gave back the rest. ' +
      'He did not need the street. A boy of that age, who slept in a doorway opposite the window of a woman who writes: the street remembers him, and streets can be asked. ' +
      'She wrote it down so that it would be safe. It was the writing down that found him.',
    changes: [
      personChange(
        'oracle_read_lost_thrale', 'thrale', 'kept that page',
        '{cast:thrale} kept that page. He has what the regent wanted, in her own voice.',
        'loss',
      ),
      hookChange(
        'oracle_read_lost_doorway', 'Found By The Page', 'the writing down that found him',
        'It was the writing down that found him. The regent\'s men know which boy to ask after.',
        'loss',
      ),
    ],
  },
});

export const ORACLE_THE_EMPTY_PLACE: UnifiedActionTemplate = threadScene({
  id: ORACLE_THE_EMPTY_PLACE_ID,
  name: 'The Empty Place',
  reach: 'eye',
  difficulty: THE_EMPTY_PLACE_DIFFICULTY,
  stakes: {
    goal: 'tell the mother she does not know what it means',
    risk: 'tell the mother what she wants to hear',
    won: 'told the mother she did not know what it meant',
    lost: 'told the mother what she wanted to hear',
  },
  description: 'The vision showed the boy crowned and an empty place where his mother should stand. She has come to ask what that means.',
  purposeLine: 'Say she does not know',
  cast: [mara, kit],
  scene:
    '{cast:mara} has come alone this time, and in daylight, which she has never risked before. ' +
    'She has been carrying one line of the page for a season: the hall, the crown, and the empty place where a mother would stand. ' +
    'She asks what she has been working up to. Is the place empty because she is dead? If she took {cast:kit} away tonight, north, to her cousin\'s, would the place still be empty? Can it be changed? ' +
    '{name} saw what she saw: a hall, a boy grown, a gap in a row of people. She did not see why. She has never once seen why. ' +
    'People come to an oracle for certainty. This one wants it so badly that her hands are shaking, and {name} could give it to her in a sentence, either way.',
  won: '{name} told her: I saw a gap. I do not know what made it. I do not know if it can be changed, because I have never tried to change one. {cast:mara} stared at her, and then, slowly, sat down.',
  lost: '{name} said that the vision was fixed, and that the place was empty because a queen mother stands elsewhere, on the dais. It was a kind guess. {cast:mara} wept with relief and kissed her hands.',
  dealTags: ['insight', 'social'],
  cards: [
    {
      id: 'oracle.only_what_she_saw',
      name: 'Only What She Saw',
      sphere: 'mind',
      cost: 1,
      picture: 'generic.focus',
      effect: 'Show her the vision again exactly as it came, with nothing she has added since.',
      won: 'She saw it again, bare: a hall, a boy, a gap. Everything else had been hers. She said only that.',
      lost: 'She saw it again, bare. It was so little to hand a frightened woman.',
    },
    {
      id: 'oracle.a_page_with_a_blank',
      name: 'A Page With A Blank',
      sphere: 'time',
      cost: 2,
      picture: 'generic.light',
      effect: 'Let her feel, for a moment, that the days ahead are not yet written all the way across.',
      won: 'For a moment the days ahead felt unwritten at the edges. She could say "I do not know" and mean it as good news.',
      lost: 'For a moment the days ahead felt unwritten at the edges. It frightened her more than the vision had.',
    },
  ],
  told: {
    initiation: 'The mother of the boy who will be crowned has asked {name} why her own place at the crowning is empty.',
    success: '{name} told the boy\'s mother that she saw an empty place and does not know what it means.',
    failure: '{name} told the boy\'s mother that her place was empty for a happy reason, which she did not see.',
  },
  onWon: [
    threadBond('mara', true),
    { kind: 'reputation_tally', key: 'eye.positive', delta: 1 },
    threadEvent('{name} told {cast:mara} where her sight stops: at what she saw, and not at why.'),
  ],
  onLost: [
    threadBond('mara', true),
    threadMark('concealed_action', 'Told a mother a comforting thing the vision did not show'),
    threadEvent('{cast:mara} has been told by {name} that she will stand on the dais at her son\'s crowning. The vision did not show a dais.'),
  ],
  wonEnding: {
    overview:
      '{cast:mara} was angry first. She said that she had come to the one person who knew. Then she said that if nobody knew, it was hers to decide, and that this was the first time in a year anything had been. ' +
      'She has not said whether she will go north. She will choose it herself, with what is actually known. ' +
      '{name} wrote the conversation down that night. For the first time she added a line under a vision, in plain letters: seen, not understood.',
    changes: [
      personChange(
        'oracle_empty_won_mara', 'mara', 'hers to decide',
        '{cast:mara} knows it is hers to decide. She trusts {name} more for having been told where the sight stops.',
        'gain',
      ),
      hookChange(
        'oracle_empty_won_line', 'Seen, Not Understood', 'in plain letters',
        'She has begun writing, in plain letters, what she does not know under what she saw. The pages are less certain and more true.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      '{cast:mara} has stopped being careful. She believes she is promised a dais. She lets the boy play in the street again and walks home in daylight. ' +
      'The regent\'s men are still asking at doors for boys his age. ' +
      '{name} saw a gap in a row of people. She has now told the one person who could have filled it with caution that there is nothing to fear.',
    changes: [
      personChange(
        'oracle_empty_lost_mara', 'mara', 'stopped being careful',
        '{cast:mara} has stopped being careful. She was told she would live to see it, by someone who did not know.',
        'loss',
      ),
      hookChange(
        'oracle_empty_lost_gap', 'The Gap', 'a gap in a row of people',
        '{name} saw a gap in a row of people. She may have just told the mother the thing that makes it.',
        'loss',
      ),
    ],
  },
});

export const ORACLE_THE_BRIDGE: UnifiedActionTemplate = threadScene({
  id: ORACLE_THE_BRIDGE_ID,
  name: 'The Bridge',
  reach: 'eye',
  difficulty: THE_BRIDGE_DIFFICULTY,
  stakes: {
    goal: 'tell the bridge warden what she saw, to his face',
    risk: 'leave the bridge on its page on the shelf',
    won: 'told the bridge warden what she saw, to his face',
    lost: 'left the bridge on its page on the shelf',
  },
  description: 'One of {name}\'s pages says the town bridge will fall on a market day. The day is close, and the warden is a short walk away.',
  purposeLine: 'Tell him aloud',
  cast: [wren],
  scene:
    'There is a page on {name}\'s shelf about the bridge. She has read it aloud exactly once, in a guardroom, to a man who was listening for something else. ' +
    'It says the middle pier goes on a market day, in the wet, with carts on it. She has learned to read her own dates. It is this market day or the next. ' +
    '{cast:wren} is the bridge warden. He sits in a hut at the town end and takes the toll. She has paid him a farthing twice a week for eleven years and never said a word beyond good morning. ' +
    'She has no proof. She has a page in signs nobody can read and a reputation, lately, as the woman who writes all night. ' +
    'She has always believed that writing a thing down was the same as doing something about it.',
  won: '{name} walked to the hut and told him: the middle pier, market day, in the wet. He laughed. She stood there and said it again. He stopped laughing and went, grumbling, to look at the pier from a boat.',
  lost: '{name} took the page down, read it, dated the margin again and put it back. On market day she did not cross the bridge. She watched it from her window, like everything else.',
  dealTags: ['presence', 'social'],
  cards: [
    {
      id: 'oracle.said_once_already',
      name: 'Said Once Already',
      sphere: 'time',
      cost: 1,
      picture: 'generic.memory',
      effect: 'Give her back the sound of her own voice reading that page in the guardroom, steady, with the roof still on.',
      won: 'She heard herself reading it aloud, steady. She had done it once for the wrong man. She could do it for the right one.',
      lost: 'She heard herself reading it aloud. She had been made to, that time.',
    },
    {
      id: 'oracle.carts_on_the_pier',
      name: 'Carts On The Pier',
      sphere: 'entropy',
      cost: 2,
      picture: 'generic.decay',
      effect: 'Show her the vision again from the bridge itself, among the carts, with faces on the drivers.',
      won: 'She saw it from the roadway this time, with the egg-woman beside her. She had her shawl on before it faded.',
      lost: 'She saw it from the roadway this time, with the egg-woman beside her. She wrote that down too.',
    },
  ],
  told: {
    initiation: '{name} has a page that says the town bridge will fall on a market day, and the market day is near.',
    success: '{name} went to the bridge warden and told him aloud that the middle pier would go.',
    failure: '{name} left her vision of the bridge on its page and watched the bridge from her window.',
  },
  onWon: [
    threadBond('wren', true),
    { kind: 'reputation_tally', key: 'eye.positive', delta: 1 },
    threadEvent('{name} warned {cast:wren}, the bridge warden, that the middle pier would fail. He went out in a boat to look.'),
  ],
  onLost: [
    threadMark('secret_knowledge', 'Knew the bridge would fall and told only her shelf'),
    threadEvent('The town bridge lost its middle pier on a wet market day. {name} had the date written down.'),
  ],
  wonEnding: {
    overview:
      'The pier was scoured hollow at the waterline. {cast:wren} shut the bridge to carts that afternoon and was cursed for it by every trader in the town. The pier went four days later, at night, with nobody on it. ' +
      'He has asked her nothing about how she knew. He waves her through without the farthing. ' +
      'She has a page on the shelf now with a second line under the vision, in plain letters: told the warden. It did not happen as seen. She did not know a page could say that.',
    changes: [
      personChange(
        'oracle_bridge_won_wren', 'wren', 'waves her through',
        '{cast:wren} waves her through without the farthing, and asks no questions. He would listen a second time.',
        'gain',
      ),
      hookChange(
        'oracle_bridge_won_page', 'It Did Not Happen As Seen', 'did not happen as seen',
        'A thing she saw did not happen as seen, because she said it aloud. Every page on the shelf is a different kind of page now.',
        'gain',
      ),
    ],
  },
  lostEnding: {
    overview:
      'It went on the second market day, in the wet, with three carts on it. Two carters and the egg-woman drowned. {cast:wren} got a boy out by his collar. ' +
      'It was exactly as written. She checked the page against it that night, line by line, and it was the most accurate thing she has ever set down. ' +
      'The page is back on the shelf with the others. She has started to wonder what the shelf is for.',
    changes: [
      personChange(
        'oracle_bridge_lost_wren', 'wren', 'got a boy out by his collar',
        '{cast:wren} got a boy out by his collar and could do nothing for the rest. He still says good morning to her.',
        'loss',
      ),
      hookChange(
        'oracle_bridge_lost_shelf', 'What The Shelf Is For', 'exactly as written',
        'The bridge fell exactly as written. She has a shelf of true pages, and three people drowned beside one of them.',
        'loss',
      ),
    ],
  },
});

export const FIRST_THREAD_ORACLE: readonly UnifiedActionTemplate[] = [
  ORACLE_THE_REST_OF_IT,
  ORACLE_THE_KEY,
  ORACLE_WHY_SHE_WATCHES,
  ORACLE_READ_IT_TO_ME,
  ORACLE_THE_EMPTY_PLACE,
  ORACLE_THE_BRIDGE,
];
