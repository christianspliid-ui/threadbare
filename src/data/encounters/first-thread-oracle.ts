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

export const ORACLE_THE_REST_OF_IT_ID = 'first.oracle.the_rest_of_it';
export const ORACLE_THE_KEY_ID = 'first.oracle.the_key';
export const ORACLE_WHY_SHE_WATCHES_ID = 'first.oracle.why_she_watches';
export const ORACLE_READ_IT_TO_ME_ID = 'first.oracle.read_it_to_me';

/** Telling a mother the half she left out. */
const THE_REST_OF_IT_DIFFICULTY = 0.55;
/** Giving away the one thing that makes her pages hers. */
const THE_KEY_DIFFICULTY = 0.5;
/** Saying a vision to the child it is about. */
const WHY_SHE_WATCHES_DIFFICULTY = 0.55;
/** Reading true pages aloud to a soldier, and not that one. */
const READ_IT_TO_ME_DIFFICULTY = 0.65;

const mara = threadPerson('mara', 'Mara Dunn', 'laborer', 'mother_of_the_boy');
const kit = threadPerson('kit', 'Kit Dunn', 'civilian', 'boy_from_the_doorway');
const thrale = threadPerson('thrale', 'Oswin Thrale', 'guard_captain', 'the_regents_man');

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
    threadBond('kit', true),
    threadBond('mara', true),
    { kind: 'reputation_tally', key: 'eye.positive', delta: 1 },
    threadEvent('{name} is teaching {cast:kit} her cipher. He can read six signs, and one line about himself.'),
  ],
  onLost: [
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
    threadBond('thrale', true),
    { kind: 'reputation_tally', key: 'eye.positive', delta: 1 },
    threadEvent('{name} read her visions aloud to {cast:thrale} for an afternoon. He sent her home with her pages and a warning about lamp oil.'),
  ],
  onLost: [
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

export const FIRST_THREAD_ORACLE: readonly UnifiedActionTemplate[] = [
  ORACLE_THE_REST_OF_IT,
  ORACLE_THE_KEY,
  ORACLE_WHY_SHE_WATCHES,
  ORACLE_READ_IT_TO_ME,
];
