/**
 * The opening scene for each mortal the front door can show (2026-12-16).
 *
 * "Open on the wall" shows three mortals in the middle of something. Until this file,
 * the one the player reached for then played an unrelated first dilemma from the
 * meeting library: the saboteur loosening a gate bolt was handed a water-council
 * thief. Each scene here picks up the mortal's own moment a few minutes on, and asks
 * the question that moment was already asking.
 *
 * One scene per vignette in `candidate-vignettes.ts`, keyed by its id. The hand is
 * the cold open's three cards: one leaning each way and one that only steadies.
 * The leaning cards are free; their sphere is flavour, because the god's primary
 * pays for every meeting card (`buildMeetingNudgePhaseModel`).
 *
 * Pole `a` is always the first-named pole of the scene's value pair, `cleanA` and
 * `brokenIntoA` narrate it, and the card with `lean: 'a'` argues for it. The later
 * scenes that bring each premise back (`first-thread-stories.ts`) may read which
 * pole this scene wrote from `meetingChoiceRecord.formativeOutcomes[0]`.
 *
 * Register: plain, present tense in the setup, past or present in the endings, every
 * sentence picturable; a failure is a cool failure that changes something.
 */

import type { EnrichedDilemmaTemplate, MeetingStepNudge } from '../types/meetingEncounter';
import type { ValuePair } from '../types/agent';
import type { SphereName } from '../types';
import type { ResonanceTag } from '../types/hunger';

/** Odds a free leaning card adds. */
export const COLD_OPEN_LEAN_DELTA = 0.08;
/** Odds the steadying card adds. */
export const COLD_OPEN_STEADY_DELTA = 0.14;
/** Price of the steadying card, paid from the god's primary sphere. */
export const COLD_OPEN_STEADY_COST = 2;
/** How far a clean opening moves the mortal along the scene's value pair, for the legacy choice shape. */
const COLD_OPEN_CHOICE_SHIFT = 0.3;

interface CardSpec {
  name: string;
  sphere: SphereName;
  imageTag: string;
  effectLine: string;
}

interface SceneSpec {
  /** The vignette this scene opens, from `candidate-vignettes.ts`. */
  vignetteId: string;
  /** Short and stable: `CO-<ARCHETYPE>`. */
  id: string;
  valuePair: ValuePair;
  purposeLine: string;
  difficulty: number;
  setup: string;
  godVoice: string;
  factors: ReadonlyArray<readonly [string, 'for' | 'against']>;
  /** The card that leans toward pole `a`, the one toward `b`, and the one that steadies. */
  cards: readonly [CardSpec, CardSpec, CardSpec];
  prose: { cleanA: string; cleanB: string; tempered: string; brokenIntoA: string; brokenIntoB: string };
  /** Emotional register, for scene art and resonance. */
  register: ResonanceTag[];
}

function scene(spec: SceneSpec): EnrichedDilemmaTemplate {
  const slug = spec.id.toLowerCase();
  const [a, b, steady] = spec.cards;
  const nudges: MeetingStepNudge[] = [
    { id: `${slug}-a`, name: a.name, sphere: a.sphere, essenceCost: 0, forecastDelta: COLD_OPEN_LEAN_DELTA, poleLean: 'a', imageTag: a.imageTag, effectLine: a.effectLine },
    { id: `${slug}-b`, name: b.name, sphere: b.sphere, essenceCost: 0, forecastDelta: COLD_OPEN_LEAN_DELTA, poleLean: 'b', imageTag: b.imageTag, effectLine: b.effectLine },
    {
      id: `${slug}-steady`,
      name: steady.name,
      sphere: steady.sphere,
      essenceCost: COLD_OPEN_STEADY_COST,
      forecastDelta: COLD_OPEN_STEADY_DELTA,
      rider: 'floor_at_cost',
      imageTag: steady.imageTag,
      effectLine: steady.effectLine,
    },
  ];
  return {
    id: spec.id,
    category: 'general',
    setup: spec.setup,
    godVoice: spec.godVoice,
    choices: [
      { id: `${slug}-choice-a`, text: spec.prose.cleanA, godAction: '', axiologicalShifts: { [spec.valuePair]: COLD_OPEN_CHOICE_SHIFT }, gateTags: ['cold_open_scene'] },
      { id: `${slug}-choice-b`, text: spec.prose.cleanB, godAction: '', axiologicalShifts: { [spec.valuePair]: -COLD_OPEN_CHOICE_SHIFT }, gateTags: ['cold_open_scene'] },
    ],
    resonance: { emotionalRegister: spec.register, driveResonance: [], incompatibleWith: [] },
    artTags: [],
    test: {
      valuePair: spec.valuePair,
      purposeLine: spec.purposeLine,
      difficulty: spec.difficulty,
      factorLines: spec.factors.map(([text, polarity]) => ({ text, polarity })),
      nudges,
      bandProse: spec.prose,
    },
  };
}

const STEADY_EFFECT = 'Steadies the moment. It will not break badly.';

const SCENES: readonly SceneSpec[] = [
  // ─── Iron ───
  {
    vignetteId: 'vignette.iron.sentinel',
    id: 'CO-SENTINEL',
    valuePair: 'courage_prudence', // a = go down alone, b = wait for daylight and a witness
    purposeLine: 'Go down, or wait',
    difficulty: 0.5,
    setup: 'The scraping comes again, under the wall, at the old drain a spear-length left of the third post. It is closer than last night. The sergeant told {agent.name} it was rats, and told her not to ring the bell for rats again. There is a rope coiled at the post, and no one else on the wall.',
    godVoice: 'She is the only one listening. You are listening with her.',
    factors: [
      ['One more false bell and she loses the post.', 'against'],
      ['She has heard it three nights running.', 'for'],
      ['The rope is tied and the drain is close.', 'for'],
    ],
    cards: [
      { name: 'The tied rope', sphere: 'force', imageTag: 'generic.strength', effectLine: 'Makes going down to look feel like the only honest thing.' },
      { name: "The sergeant's warning", sphere: 'order', imageTag: 'generic.oath', effectLine: 'Makes waiting for daylight and a witness the sensible course.' },
      { name: 'Eyes in the dark', sphere: 'light', imageTag: 'generic.light', effectLine: STEADY_EFFECT },
    ],
    prose: {
      cleanA: '{agent.name} ties off the rope and goes down the wall in the dark. At the old drain the grate is loose, the mortar scraped out in long grooves, too deep for rats. Something below goes quiet when her boots land. She does not go in. She climbs back up with a fistful of scraped mortar for the sergeant.',
      cleanB: '{agent.name} does not go down. She lies flat on the walkway and listens until the scraping stops, and counts the posts twice so she can name the place at dawn: the old drain, a spear-length left of the third post. The sergeant laughs at her again. She says it twice, so that others hear.',
      tempered: '{agent.name} gets halfway down the rope and the scraping stops. She hangs there in the cold, listening to nothing, until her arms give out and she climbs back. At dawn she has no proof, and the sergeant has a new story about the girl hanging off the wall.',
      brokenIntoA: '{agent.name} means to wait for daylight. Then a stone drops away somewhere below, loud, and she is on the rope before she has decided. At the drain the grate is bent outward, from the inside. Her hands shake for an hour afterwards, and she tells no one why.',
      brokenIntoB: '{agent.name} has the rope in her hands when the scraping turns to something like breathing, right under her feet. She lets go of the rope and backs away from the edge. In the morning she cannot say what she heard, only that she will not hear it alone again.',
    },
    register: ['duty', 'protection', 'solitude'],
  },
  {
    vignetteId: 'vignette.iron.champion',
    id: 'CO-CHAMPION',
    valuePair: 'loyalty_ambition', // a = fight for Maren's stake, b = take the house's money
    purposeLine: 'Her stake or the purse',
    difficulty: 0.55,
    setup: "Between rounds the pit boss's man leans over the rope. Go down in the fourth, and the house pays {agent.name} three times the purse and a place on next month's card. If he goes down, Maren loses everything she put on him. She is still in the third row, and she has not sat down.",
    godVoice: 'He is choosing who he fights for. He thinks it is only himself.',
    factors: [
      ['His ribs are cracked, and the other man knows which side.', 'against'],
      ['Maren has not looked away once.', 'for'],
      ['Three purses would clear every debt he has.', 'against'],
    ],
    cards: [
      { name: 'Her face, watching', sphere: 'life', imageTag: 'generic.warmth', effectLine: 'Makes her stake the only thing he can see.' },
      { name: 'Three purses', sphere: 'matter', imageTag: 'generic.matter', effectLine: 'Makes the money sound like sense.' },
      { name: 'Breath through cracked ribs', sphere: 'force', imageTag: 'generic.vigor', effectLine: STEADY_EFFECT },
    ],
    prose: {
      cleanA: "{agent.name} shakes his head at the house's man and walks out for the fourth. He takes two to the ribs to land one clean, and the one is enough. The crowd roars his name. He hears only Maren, who is laughing and crying at once. The pit boss does not clap.",
      cleanB: '{agent.name} goes down in the fourth, cleanly, the way he was asked. The purse is paid three times over in a back room. When he comes out, the third row is empty. Maren\'s stake is gone, and so is she, and the pit boss pours him a drink.',
      tempered: "{agent.name} does not take the fall and cannot win either. The fight goes the distance and the judges call it even. The house pays nothing, Maren gets her stake back, and the pit boss writes {agent.name}'s name in a different book.",
      brokenIntoA: '{agent.name} means to go down. In the fourth his knee hits the sand, he sees Maren stand up, and he is up again before he has decided anything. He wins ugly. The house\'s man is waiting at the gate, and he is not smiling.',
      brokenIntoB: '{agent.name} goes out meaning to win. His ribs give in the fourth and he goes down for real. The house pays him anyway, as if he had agreed. Maren believes he sold her, and he cannot prove he did not.',
    },
    register: ['loyalty', 'sacrifice', 'debt'],
  },
  {
    vignetteId: 'vignette.iron.tactician',
    id: 'CO-TACTICIAN',
    valuePair: 'loyalty_ambition', // a = obey her commander, b = go over his head
    purposeLine: 'Obey, or go over him',
    difficulty: 0.5,
    setup: "The commander has chosen the east gate. On {agent.name}'s sand table that gate costs three hundred men; the north gate costs forty. The general's tent is lit across the camp, and an officer who goes over her commander's head does not come back to her company. She has the tally folded in her hand.",
    godVoice: 'She has counted everyone but herself.',
    factors: [
      ['Her commander gave her the company when no one else would.', 'against'],
      ['Three hundred against forty is not a close sum.', 'for'],
    ],
    cards: [
      { name: "The commander's trust", sphere: 'order', imageTag: 'generic.oath', effectLine: 'Makes her owe him the dawn, whatever the count says.' },
      { name: 'Three hundred names', sphere: 'mind', imageTag: 'generic.memory', effectLine: 'Puts the men behind the number in front of her.' },
      { name: 'The sand table', sphere: 'time', imageTag: 'generic.focus', effectLine: STEADY_EFFECT },
    ],
    prose: {
      cleanA: '{agent.name} burns the tally in the lamp and takes her company to the east gate at dawn, as ordered. She puts herself in the first rank. The gate costs fewer than three hundred, because she is there, and more than forty. Her commander finds her afterwards and does not laugh.',
      cleanB: '{agent.name} crosses the camp and puts the tally in front of the general. He reads it twice. The attack goes in at the north gate, and forty men die instead of three hundred. Her commander loses his company the next day, and he knows exactly who to thank.',
      tempered: "{agent.name} sends the tally to the general's tent with a runner and no name on it. Someone reads it. The attack is split between both gates, and the dead fall somewhere between her two numbers. Nobody knows the sheet was hers.",
      brokenIntoA: "{agent.name} is halfway to the general's tent when her commander steps out of the dark and asks for her count. She gives it to him instead. He laughs, then stops laughing, and does nothing with it. At dawn she leads her company to the east gate.",
      brokenIntoB: "{agent.name} folds the tally away and means to follow orders. Then a quartermaster asks her, in front of the general's aides, what her table said. She tells the truth. By morning the whole camp says she went over her commander's head, whether she meant to or not.",
    },
    register: ['duty', 'loss', 'obligation'],
  },
  // ─── Gold ───
  {
    vignetteId: 'vignette.gold.merchant',
    id: 'CO-MERCHANT',
    valuePair: 'honesty_cunning', // a = point out Corwen's error, b = keep it
    purposeLine: 'Two hundred crowns',
    difficulty: 0.45,
    setup: "The count is done, and the eldest trader at the table, old Corwen, has added it wrong. The mistake is two hundred crowns in {agent.name}'s favour, and nobody else has seen it. Corwen has tried harder than anyone to short her all year. He is already reaching for his seal.",
    godVoice: 'A small sum, and the first thing she will be known for.',
    factors: [
      ['Corwen has cheated her every quarter this year.', 'against'],
      ['Nobody else at the table has seen it.', 'for'],
    ],
    cards: [
      { name: "The ledger's honest line", sphere: 'order', imageTag: 'generic.oath', effectLine: 'Makes the true count matter more than who it helps.' },
      { name: "Corwen's year of tricks", sphere: 'darkness', imageTag: 'generic.dark', effectLine: 'Makes keeping quiet feel like fair payment.' },
      { name: 'A second look', sphere: 'mind', imageTag: 'generic.focus', effectLine: STEADY_EFFECT },
    ],
    prose: {
      cleanA: '{agent.name} puts a finger on the column before the seal comes down and shows Corwen his own mistake. The table goes quiet. He corrects it, two hundred crowns poorer, and seals. Afterwards he sends her a jar of good wine and a note that says only: once.',
      cleanB: '{agent.name} watches the seal come down and says nothing. Two hundred crowns go into her locked case. Corwen will find the error in a month, alone, and he will know who saw it first. She checks the case three times that night instead of two.',
      tempered: '{agent.name} says the count looks long and asks for it to be done again, without saying why. Corwen recounts, finds half the error, and fixes that half. She keeps a hundred crowns she should not have, and he owes her a favour he does not know about.',
      brokenIntoA: '{agent.name} has decided to keep quiet when the youngest clerk reads the total aloud, and she hears herself correct him. It is out before she can stop it. Corwen fixes the count and looks at her for a long time, as if she were someone else.',
      brokenIntoB: "{agent.name} opens her mouth to point out the error, and Corwen speaks first, to the whole table: the girl's count was short last quarter. It was not. She closes her mouth and lets his mistake pay for his lie. The two hundred crowns feel like a debt.",
    },
    register: ['ambition', 'truth', 'debt'],
  },
  {
    vignetteId: 'vignette.gold.patron',
    id: 'CO-PATRON',
    valuePair: 'asceticism_extravagance', // a = give the purse away, b = buy the street
    purposeLine: 'Give it, or own it',
    difficulty: 0.5,
    setup: "At the end of the street a moneylender named Halbrecht is waiting, as arranged. He holds the debts on every house in the lower district and will sell them tonight for the last of {agent.name}'s fortune. Own the street, and nobody on it can be thrown out. Or give the purse away tonight, child by child, the way he always has.",
    godVoice: 'He has given everything away but the power to keep it given.',
    factors: [
      ['The children on the steps are cold tonight.', 'against'],
      ['Halbrecht will sell the debts to someone worse.', 'against'],
    ],
    cards: [
      { name: 'Children on the steps', sphere: 'life', imageTag: 'generic.mercy', effectLine: 'Makes tonight matter more than next year.' },
      { name: "Halbrecht's ledger", sphere: 'order', imageTag: 'generic.blade', effectLine: 'Makes owning the street look like the kinder act.' },
      { name: 'Cold night air', sphere: 'spirit', imageTag: 'generic.blessing', effectLine: STEADY_EFFECT },
    ],
    prose: {
      cleanA: '{agent.name} tells Halbrecht no and walks back up the street with the purse open. By the last step it is empty. The children will eat for a week. In a month Halbrecht will sell the debts to someone else, and {agent.name} will be back on this street with nothing left to give.',
      cleanB: '{agent.name} buys the street. Halbrecht counts the coins twice and hands over the debts tied with string. In the morning every house on it belongs to {agent.name}, and nobody can be thrown out of any of them. The children on the steps do not know it yet. They are still cold tonight.',
      tempered: '{agent.name} buys half the debts and gives the rest of the purse away. Half the street is safe and half the children eat. Halbrecht keeps the other half and raises the rents on it, and {agent.name} is now landlord of the better end of a poor street.',
      brokenIntoA: '{agent.name} reaches for the purse to pay Halbrecht, and a girl on the step asks if he is cold without his cloak. He gives her the purse instead, without counting it. Halbrecht walks away with the debts. {agent.name} has never been this poor, and he sleeps that night.',
      brokenIntoB: "{agent.name} means to give it away, and Halbrecht says one name: the mother of the girl on the third step, who owes him most. {agent.name} buys the street to save one house. The purse is gone, the children get nothing tonight, and he owns forty doors he never wanted.",
    },
    register: ['compassion', 'sacrifice', 'power'],
  },
  {
    vignetteId: 'vignette.gold.smuggler',
    id: 'CO-SMUGGLER',
    valuePair: 'sacrifice_survival', // a = run the checkpoint tonight, b = hide the barrels and wait
    purposeLine: 'Through, or wait',
    difficulty: 0.55,
    setup: 'The checkpoint has a new captain tonight, and she is opening every barrel on every cart. {agent.name} can drive up to the barrier and trust the salt on top. Or he can hide the cart in the reeds and wait three days for her to move on, while the fever on the far side takes some of the thirty.',
    godVoice: 'A third time means no trial. He knows the sum exactly.',
    factors: [
      ['The new captain opens every barrel.', 'against'],
      ['Fog is coming up off the river.', 'for'],
      ['Thirty people will not all last three days.', 'for'],
    ],
    cards: [
      { name: 'Thirty fevers', sphere: 'life', imageTag: 'generic.mercy', effectLine: 'Makes tonight the only night that counts.' },
      { name: 'No third trial', sphere: 'darkness', imageTag: 'generic.dark', effectLine: 'Makes the reeds and three days look like sense.' },
      { name: 'Fog on the river', sphere: 'chaos', imageTag: 'generic.luck', effectLine: STEADY_EFFECT },
    ],
    prose: {
      cleanA: '{agent.name} drives the cart up to the barrier and smiles at the new captain. She opens the first barrel: salt, a hand deep. She does not open the second. He is through by midnight, and thirty people drink fever medicine by dawn. The captain has written his face down.',
      cleanB: '{agent.name} turns the cart off the road and hides the barrels in the reeds. He sleeps in a ditch for three nights while the captain searches every cart. On the fourth night he crosses. Twenty-four of the thirty are still alive to drink it.',
      tempered: '{agent.name} takes half the barrels through and leaves half in the reeds. The captain opens one of the four. It is salt. Half the village gets medicine that night and the rest three days late. Two of them do not last that long.',
      brokenIntoA: '{agent.name} turns the cart toward the reeds. The horse balks, a wheel catches, and the captain\'s lantern finds him on the road. There is nowhere to go but forward. She waves him through after a long look, and says: next time, I open them all.',
      brokenIntoB: "{agent.name} drives up meaning to brazen it out, and sees his own face drawn on a board beside the captain's chair. He turns the cart before anyone looks up. The barrels go into the reeds. The medicine arrives late, and this crossing is closed to him for good.",
    },
    register: ['desperation', 'sacrifice', 'escape'],
  },
  // ─── Shadow ───
  {
    vignetteId: 'vignette.shadow.infiltrator',
    id: 'CO-INFILTRATOR',
    valuePair: 'revelation_discretion', // a = warn the brother, b = copy the letter and stay hidden
    purposeLine: 'Warn him, or stay hidden',
    difficulty: 0.5,
    setup: "In the lord's study {agent.name} finds what she was paid to find, and one thing she was not: a letter ordering poison for his brother's cup at tomorrow's feast. Her paymaster wants the first and never mentioned the second. Warn the brother, and the servant she has been for a month is finished.",
    godVoice: 'She has been everyone in this house. Now she has to be someone.',
    factors: [
      ['The steward already watches the new servants.', 'against'],
      ['The feast is tomorrow night, and she serves it.', 'for'],
    ],
    cards: [
      { name: "The brother's cup", sphere: 'life', imageTag: 'generic.mercy', effectLine: 'Makes the poison her business after all.' },
      { name: "The paymaster's terms", sphere: 'darkness', imageTag: 'generic.dark', effectLine: 'Makes a clean job feel like the whole of her duty.' },
      { name: 'A servant\'s steady tray', sphere: 'mind', imageTag: 'generic.focus', effectLine: STEADY_EFFECT },
    ],
    prose: {
      cleanA: "{agent.name} leaves the brother a note under his plate, three words long, in a servant's hand. He does not drink. By midnight the lord's men are searching the servants' hall for whoever wrote it, and {agent.name} is over the wall in her boots, the paymaster's job half done.",
      cleanB: '{agent.name} copies the letter, puts it back exactly as it lay, and serves the feast with a steady tray. The brother drinks. The paymaster gets everything he paid for and one page he did not, and he pays her double without asking why her hands are cold.',
      tempered: "{agent.name} cannot leave a note without being caught, so she spills the brother's cup herself, a clumsy servant, and is beaten for it in the kitchen. He lives the night. The poison is still in the house, and so is she.",
      brokenIntoA: "{agent.name} means to say nothing. At the feast she pours the brother's cup and her hand stops over the rim by itself. The steward sees it. She has to run before the second course, the job undone and the brother alive.",
      brokenIntoB: "{agent.name} writes the warning and goes to leave it, and the brother's own guard is in the corridor. She folds the note into her boot beside her real name and walks on. The brother drinks. Now she carries two scraps she never wants back.",
    },
    register: ['secrets', 'truth', 'obligation'],
  },
  {
    vignetteId: 'vignette.shadow.saboteur',
    id: 'CO-SABOTEUR',
    valuePair: 'mercy_ruthlessness', // a = put the bolt back, b = keep it and go east
    purposeLine: 'The bolt in his pocket',
    difficulty: 0.5,
    setup: "{agent.name} has the bolt in his pocket when the gatekeeper's daughter, Liss, climbs up with a heel of bread for him. She thanks him for mending the gate. Her mother sleeps easier, she says, knowing it holds. The men who paid him are waiting two towns east, and they know where his sister lives.",
    godVoice: 'He has never once thought about the people behind this wall. One of them is holding out bread.',
    factors: [
      ['The men two towns east know where his sister lives.', 'against'],
      ['Liss waits to see him eat it.', 'for'],
    ],
    cards: [
      { name: "Liss's bread", sphere: 'life', imageTag: 'generic.warmth', effectLine: 'Puts a face behind the wall.' },
      { name: 'The men who paid', sphere: 'darkness', imageTag: 'generic.blade', effectLine: 'Makes the job feel already done.' },
      { name: 'Grease and patience', sphere: 'matter', imageTag: 'generic.matter', effectLine: STEADY_EFFECT },
    ],
    prose: {
      cleanA: '{agent.name} eats the bread and, when Liss has gone, puts the third bolt back and tightens it until his wrist aches. He does not go east. The men who paid him will come looking, and he knows it, and he sleeps in the gatehouse anyway.',
      cleanB: '{agent.name} thanks Liss for the bread and eats it on the road east. The bolt is in his pocket. That night he drinks with the men who paid him and laughs in the right places. He finds he remembers her face, which has never happened before.',
      tempered: '{agent.name} puts the bolt back but leaves it finger-loose. The gate will hold a while under the siege engines, and then it will not. He goes east and takes the money, and he cannot say which side he has betrayed.',
      brokenIntoA: "{agent.name} starts down the ladder with the bolt, and his hand will not open to drop it in the river. He walks back. He puts it in. He sits in the gatehouse until dawn, angry at himself, and at the girl, and at the bread.",
      brokenIntoB: '{agent.name} turns back to put the bolt in and finds the gatekeeper on the ladder, asking what he is doing up there at night. He says he is finished. He leaves with the bolt, and now someone in this town has seen his face.',
    },
    register: ['corruption', 'compassion', 'debt'],
  },
  {
    vignetteId: 'vignette.shadow.manipulator',
    id: 'CO-MANIPULATOR',
    valuePair: 'honesty_cunning', // a = refuse and warn Tamsin, b = sell
    purposeLine: 'What she will sell',
    difficulty: 0.5,
    setup: '{agent.name} knows two things about the miller\'s widow, Tamsin. One would cost her the mill. The other would cost her life. A man {agent.name} has never seen sits down across from her and names a price for everything she knows about Tamsin. He has not said which secret he wants, and his purse is heavy.',
    godVoice: 'She sorts secrets by what they cost. This one costs a life.',
    factors: [
      ['The purse is heavier than a year of her work.', 'against'],
      ['Tamsin once kept a secret of hers.', 'for'],
    ],
    cards: [
      { name: "Tamsin's kindness", sphere: 'life', imageTag: 'generic.warmth', effectLine: 'Makes the widow a person, not an entry.' },
      { name: 'The heavy purse', sphere: 'matter', imageTag: 'generic.matter', effectLine: 'Makes selling the mill and not the life sound clever.' },
      { name: 'A long silence', sphere: 'time', imageTag: 'generic.memory', effectLine: STEADY_EFFECT },
    ],
    prose: {
      cleanA: '{agent.name} pushes the purse back across the table and says she knows nothing about any widow. The man leaves. Before dark she walks to the mill and tells Tamsin, plainly, that someone is asking. Tamsin goes white, thanks her, and is gone from the valley within the week.',
      cleanB: '{agent.name} sells him the first secret and keeps the second. The mill changes hands by midsummer. Tamsin lives and never learns who sold her, and {agent.name} adds the man to her list, under the heading: would kill to bury.',
      tempered: '{agent.name} sells him a third thing instead, true and worthless. He pays a quarter of the purse for it and leaves unsatisfied. He will be back, and next time he will know she has more.',
      brokenIntoA: '{agent.name} reaches for the purse, and the man says the name of Tamsin\'s daughter, too lightly. She stops. She tells him nothing, and he leaves smiling, as if he learned something anyway. Now she is on someone\'s list.',
      brokenIntoB: '{agent.name} means to send him away. He puts down a second purse and a secret of her own, one she told no one. She sells him the mill to keep it. She sleeps badly, which has never happened to her before.',
    },
    register: ['secrets', 'power', 'compassion'],
  },
  // ─── Veil ───
  {
    vignetteId: 'vignette.veil.diviner',
    id: 'CO-DIVINER',
    valuePair: 'mercy_ruthlessness', // a = tell the reeve for nothing, b = hold to her price
    purposeLine: 'Her price, or nothing',
    difficulty: 0.5,
    setup: 'A rider comes up to the crossroads at dusk. It is the reeve of the village that drove {agent.name} out, the man who threw the first stone. He wants to know if the river will rise this spring. She already knows: on the ninth night, higher than last time. He has brought one copper.',
    godVoice: 'She is still right. The question is what being right is for.',
    factors: [
      ['He threw the first stone.', 'against'],
      ['There are children in the low houses.', 'for'],
    ],
    cards: [
      { name: 'The low houses', sphere: 'life', imageTag: 'generic.mercy', effectLine: 'Makes the village bigger than the man who came.' },
      { name: 'The first stone', sphere: 'entropy', imageTag: 'generic.decay', effectLine: 'Makes her price feel like justice.' },
      { name: 'The ninth night', sphere: 'spirit', imageTag: 'generic.blessing', effectLine: STEADY_EFFECT },
    ],
    prose: {
      cleanA: '{agent.name} tells him the ninth night, the high barn, and to move the children first. She does not take his copper. He stares at her as if she had struck him. Weeks later a cart comes up to the crossroads with grain and no note.',
      cleanB: '{agent.name} tells him the price is the same as for anyone: one silver. He has one copper. He rides away. On the ninth night the river rises and the village loses the low barn again, and the next rider who comes has silver.',
      tempered: '{agent.name} takes the copper and tells him the river will rise, but not when. He rides back with half an answer. The village moves the grain and leaves the sheep in the low field, and loses the sheep.',
      brokenIntoA: '{agent.name} names her price and he turns to go, and she sees the ninth night on him like water. She calls after him. She tells him all of it, angrily, for nothing. She hates that she did, and hates more that he believes her now.',
      brokenIntoB: '{agent.name} opens her mouth to tell him for nothing, and the old stone-cut on her forehead pulls as she frowns. She says: one silver. He goes. She is right about the river again, and this time it is on her.',
    },
    register: ['vision', 'vengeance', 'compassion'],
  },
  {
    vignetteId: 'vignette.veil.runecaster',
    id: 'CO-RUNECASTER',
    valuePair: 'tradition_novelty', // a = cut her grandmother's closing sign, b = finish her own twelfth sign
    purposeLine: 'Close it, or finish it',
    difficulty: 0.55,
    setup: 'The rock is still warm under {agent.name}\'s palm, and now it is humming, low, the way a hive hums. Down in the valley every dog has started barking at once. Her grandmother had one rule: never cut a sign you were not taught. The twelfth sign, her own, is half-cut on the next stone.',
    godVoice: 'Something old has noticed her. So have you.',
    factors: [
      ['Her grandmother never broke the rule once.', 'against'],
      ['The twelfth sign is half-cut and her hand knows the rest.', 'for'],
    ],
    cards: [
      { name: "Her grandmother's rule", sphere: 'order', imageTag: 'generic.ward', effectLine: 'Makes the old closing sign the only safe cut.' },
      { name: 'The twelfth sign', sphere: 'chaos', imageTag: 'generic.energy', effectLine: 'Makes finishing it feel like hers to do.' },
      { name: 'A sure chisel', sphere: 'matter', imageTag: 'generic.matter', effectLine: STEADY_EFFECT },
    ],
    prose: {
      cleanA: "{agent.name} cuts her grandmother's closing sign across the warm stone, the first sign she was ever taught. The humming stops. The dogs go quiet one by one down the valley. She covers the half-cut twelfth sign with turf, and does not sleep.",
      cleanB: '{agent.name} finishes the twelfth sign. The second stone goes warm, then hot, and the humming changes key. The dogs stop barking all at once. Far down the valley a well that has been dry for a generation fills overnight, and nobody knows why but her.',
      tempered: '{agent.name} cuts half the closing sign and stops, unsure. The humming drops to a murmur and does not stop. It is still there in the morning. The valley\'s dogs sleep badly for a month, and so does she.',
      brokenIntoA: "{agent.name} lifts the chisel to the twelfth sign and her grandmother's hands come into hers. She cuts the closing sign instead, crooked. The stone goes cold. She has lost the twelfth sign; she cannot remember how it ended.",
      brokenIntoB: '{agent.name} sets the chisel to close the stone, and slips. The cut runs into the twelfth sign and finishes it for her. The stone goes hot. Something under the valley wakes that her grandmother spent a life keeping asleep.',
    },
    register: ['tradition', 'discovery', 'wonder'],
  },
  {
    vignetteId: 'vignette.veil.empath',
    id: 'CO-EMPATH',
    valuePair: 'sacrifice_survival', // a = take the fever, b = send them to the herbwife
    purposeLine: 'The tenth fever',
    difficulty: 0.55,
    setup: "The tenth child this month is at {agent.name}'s door, in her father's arms. {agent.name} is still running the ninth one's fever; her hands shake and she coughed blood this morning. The herbwife two villages over could treat the girl, slowly, if the girl can last the walk.",
    godVoice: 'She has never turned anyone away. She has never been this tired.',
    factors: [
      ['She coughed blood this morning.', 'against'],
      ['The girl is small and burning.', 'for'],
    ],
    cards: [
      { name: 'The girl is burning', sphere: 'life', imageTag: 'generic.warmth', effectLine: 'Makes the door impossible to close.' },
      { name: 'Blood on her sleeve', sphere: 'entropy', imageTag: 'generic.decay', effectLine: 'Makes her own life count in the sum.' },
      { name: 'A slow breath', sphere: 'spirit', imageTag: 'generic.blessing', effectLine: STEADY_EFFECT },
    ],
    prose: {
      cleanA: "{agent.name} takes the girl's hands and pulls the fever into her own blood. The girl sits up by evening. {agent.name} does not get up for four days. When she does, there is a streak of white in her hair, and two more families are waiting at the door.",
      cleanB: '{agent.name} tells the father, for the first time, no. She draws him the way to the herbwife and gives him the last of her honey for the road. She sleeps fourteen hours. The girl lives, the herbwife sends word, and the father never comes back to thank her.',
      tempered: '{agent.name} takes half the fever and can take no more. The girl lives, and so does she, and the two of them are sick for a fortnight in the same room. The door stays shut to everyone else until they are well.',
      brokenIntoA: "{agent.name} is drawing the way to the herbwife when the girl stops breathing for a moment. Her hands are on her before she decides. The fever goes in. {agent.name} falls where she kneels, and the father has to carry them both.",
      brokenIntoB: '{agent.name} reaches for the girl and the fever will not come. Her own blood refuses it, for the first time. The father carries his daughter to the herbwife, and {agent.name} sits alone, wondering whether that door has closed for good.',
    },
    register: ['compassion', 'sacrifice', 'endurance'],
  },
  // ─── Heart ───
  {
    vignetteId: 'vignette.heart.demagogue',
    id: 'CO-DEMAGOGUE',
    valuePair: 'loyalty_ambition', // a = stay with the square, b = take Orsolo's seat
    purposeLine: 'The square or the seat',
    difficulty: 0.5,
    setup: "When {agent.name} steps off the crate, a man in a good coat is waiting with an offer from the guildmaster Orsolo: a seat as the guild's speaker on the council, a house, a wage. He would talk about bread in the council chamber instead of the square. The crowd is still standing round the crate, watching where he goes.",
    godVoice: 'He owns his voice. Someone has just offered to buy it.',
    factors: [
      ['He owns a voice and a pair of boots, nothing else.', 'against'],
      ['The crowd has not gone home.', 'for'],
    ],
    cards: [
      { name: 'The crowd that stayed', sphere: 'spirit', imageTag: 'generic.crowd', effectLine: 'Makes the square feel like the only place he is anyone.' },
      { name: "Orsolo's good coat", sphere: 'order', imageTag: 'generic.oath', effectLine: 'Makes a seat at the table sound like winning.' },
      { name: 'A clear voice', sphere: 'mind', imageTag: 'generic.rumor', effectLine: STEADY_EFFECT },
    ],
    prose: {
      cleanA: "{agent.name} laughs, climbs back on the crate and tells the square, word for word, what Orsolo offered. The crowd roars. The guards move him along the next day, as he knew they would, and the day after that Orsolo's men start asking where he sleeps.",
      cleanB: '{agent.name} takes the coat and the seat. On the council he talks about bread, and the guildmasters nod, and nothing changes. The square has a new man on the crate by the end of the month, and that man talks about {agent.name}.',
      tempered: '{agent.name} says he will think about it and keeps speaking in the square. Orsolo keeps the offer open, and the crowd notices the good coat waiting at the back every night. Half of them stop believing him.',
      brokenIntoA: "{agent.name} reaches out to shake on it, and a baker's boy in the crowd calls his name. He drops the hand. He tells the man to go home. He could not say why, and the boy's mother brings him bread the next day.",
      brokenIntoB: '{agent.name} turns the offer down loudly, for the crowd. The guards take him that night, not along but in. Orsolo\'s man visits the cell in the morning with the same offer, smaller now, and {agent.name} takes it.',
    },
    register: ['ambition', 'loyalty', 'rebellion'],
  },
  {
    vignetteId: 'vignette.heart.counselor',
    id: 'CO-COUNSELOR',
    valuePair: 'revelation_discretion', // a = name the duke, b = steer the king with a question
    purposeLine: 'An answer, for once',
    difficulty: 0.5,
    setup: 'The king asks {agent.name} straight out, after the others have gone: who on his council is selling his plans? She knows. It is his brother, Duke Aurel, who sat at his right hand tonight. She does not give answers; she asks questions. The king is waiting, and he has never asked her for an answer before.',
    godVoice: 'She has only ever asked. Tonight she is asked.',
    factors: [
      ['The king loves his brother.', 'against'],
      ['She is sure, and has been for a month.', 'for'],
    ],
    cards: [
      { name: 'Say the name', sphere: 'light', imageTag: 'generic.light', effectLine: 'Makes the plain answer the only loyal one.' },
      { name: 'A better question', sphere: 'mind', imageTag: 'generic.focus', effectLine: 'Makes leading him there the safer way.' },
      { name: 'The quiet room', sphere: 'time', imageTag: 'generic.memory', effectLine: STEADY_EFFECT },
    ],
    prose: {
      cleanA: "{agent.name} says the duke's name. The king does not move for a long time. Then he thanks her and asks her to leave. By morning Duke Aurel has left the city, and the king does not sit a council for a week, with or without her.",
      cleanB: "{agent.name} asks the king a question instead: who sits at his right hand, and why? He sits with it all night. By morning he has moved his brother to the far end of the table, and Duke Aurel knows exactly who to blame.",
      tempered: '{agent.name} tells him there is a seller and that she will not name a guess. The king trusts her a little less and his council a good deal less. Every man at the table is watched now, the duke no more than the rest.',
      brokenIntoA: '{agent.name} begins a question, and the king cuts her off: an answer, for once. It comes out of her before she can turn it: the duke. She has never seen the king look at her like that, and she will not see it again.',
      brokenIntoB: '{agent.name} opens her mouth to name the duke and sees him in the doorway behind the king, come back for his gloves. She asks the king a question about the weather. Duke Aurel smiles at her on his way out.',
    },
    register: ['secrets', 'truth', 'loyalty'],
  },
  {
    vignetteId: 'vignette.heart.martyr',
    id: 'CO-MARTYR',
    valuePair: 'sacrifice_survival', // a = go back in a fourth time, b = stay out
    purposeLine: 'One more voice',
    difficulty: 0.6,
    setup: '{agent.name} has brought two people out of the burning shrine\'s upper floor. There is one voice left, faint, at the top of stairs that are already burning. Her apprentice, Dov, has both hands on her sleeve and is crying. The roof beams are starting to sag.',
    godVoice: 'Three times she has gone back. Every time, the door was smaller.',
    factors: [
      ['The stairs are already burning.', 'against'],
      ['Dov will not let go of her sleeve.', 'against'],
      ['The voice upstairs is still calling.', 'for'],
    ],
    cards: [
      { name: 'The voice upstairs', sphere: 'spirit', imageTag: 'generic.blessing', effectLine: 'Makes the last voice louder than the fire.' },
      { name: "Dov's hands", sphere: 'life', imageTag: 'generic.warmth', effectLine: 'Makes staying alive something she owes him.' },
      { name: 'Breath held', sphere: 'force', imageTag: 'generic.strength', effectLine: STEADY_EFFECT },
    ],
    prose: {
      cleanA: '{agent.name} pulls her sleeve free and goes in a fourth time. She comes out with an old man over her shoulder and her hair alight. The roof comes down a breath later. Dov puts out her hair with his hands. The old man lives; nobody in town knows his name.',
      cleanB: '{agent.name} stops at the doorway. She stays with Dov and the two she saved, and listens until the voice upstairs stops. The roof comes down. She is alive, the town calls it sense, and she rebuilds the shrine with her own hands and never speaks of it.',
      tempered: '{agent.name} gets as far as the stairs and cannot climb them. She shouts up until the voice answers, and talks the old man down through the smoke, step by step. He comes down burned. So does she, on her hands, from the banister.',
      brokenIntoA: '{agent.name} has turned away from the door, and Dov lets go of her sleeve in relief, and that is when she goes back in. She brings nobody out. She comes out alone and burned, the voice upstairs has stopped, and Dov will not look at her.',
      brokenIntoB: '{agent.name} steps toward the doorway and the stairs fall in front of her. There is no way up. She stands in the heat until Dov drags her out. For the first time she could not go back in, and she does not know what she is now.',
    },
    register: ['sacrifice', 'devotion', 'grief'],
  },
  // ─── Eye ───
  {
    vignetteId: 'vignette.eye.cartographer',
    id: 'CO-CARTOGRAPHER',
    valuePair: 'revelation_discretion', // a = draw the pass and the village, b = leave the corner blank
    purposeLine: 'Draw it true',
    difficulty: 0.5,
    setup: "In the eastern blank corner {agent.name} has found what no map shows: a pass through the mountains, and at the bottom of it a village of forty people who have never paid a tax. Their headwoman, Ilse, has fed him for three days. The king pays a gold crown for every pass marked true. The charcoal is in his hand.",
    godVoice: 'His map is more accurate than the king\'s. It is about to be more dangerous.',
    factors: [
      ['A true map is the only thing he has ever wanted.', 'against'],
      ["Ilse's grandson watches him draw.", 'for'],
    ],
    cards: [
      { name: 'Mark it true', sphere: 'light', imageTag: 'generic.light', effectLine: 'Makes a blank on the hide feel like a lie.' },
      { name: "Ilse's bread", sphere: 'life', imageTag: 'generic.warmth', effectLine: 'Makes forty people heavier than a gold crown.' },
      { name: 'Paces counted twice', sphere: 'mind', imageTag: 'generic.focus', effectLine: STEADY_EFFECT },
    ],
    prose: {
      cleanA: "{agent.name} draws the pass, true to the pace, and the village with it. It is the best line he has ever made. The king pays a gold crown. By autumn there is a tax collector in Ilse's village, and a road, and soldiers on the road.",
      cleanB: '{agent.name} leaves the corner blank and writes beside it: impassable. It is the only lie on the hide. Ilse\'s village stays off every map. His map is less true than the king\'s now, and he knows it every time he unrolls it.',
      tempered: '{agent.name} marks the pass but not the village. The king\'s road goes through by autumn and passes forty people who will be found by spring. Ilse sends him no more bread.',
      brokenIntoA: '{agent.name} writes "impassable", the charcoal snaps, and the stub has drawn the pass anyway. He cannot rub it out without spoiling the hide. He sells the map. He tells himself the village is well hidden.',
      brokenIntoB: "{agent.name} starts the line of the pass and Ilse's grandson leans over his shoulder, delighted, to watch. He stops. He smears the line with his thumb. The corner stays blank, and the king's surveyor wonders aloud why his hands are black.",
    },
    register: ['discovery', 'exploration', 'protection'],
  },
  {
    vignetteId: 'vignette.eye.oracle',
    id: 'CO-ORACLE',
    valuePair: 'revelation_discretion', // a = tell the boy's mother, b = write it down and set it aside
    purposeLine: 'The crowned child',
    difficulty: 0.5,
    setup: "The child from last night's vision, the one who will be crowned, is asleep in the doorway across the street from {agent.name}'s window: a street boy of eight or nine. This morning the regent's men began asking at every door for boys about that age. She could tell his mother what she saw. Or write it in cipher, date it, and set it aside.",
    godVoice: 'She writes everything down. Nobody has ever read it.',
    factors: [
      ["The regent's men are three streets away.", 'against'],
      ['She has never told anyone a vision.', 'against'],
    ],
    cards: [
      { name: 'The sleeping boy', sphere: 'life', imageTag: 'generic.mercy', effectLine: 'Makes the vision a child, not a page.' },
      { name: 'The cipher', sphere: 'darkness', imageTag: 'generic.memory', effectLine: 'Makes silence feel like the only safe keeping.' },
      { name: 'A clear sight', sphere: 'light', imageTag: 'generic.light', effectLine: STEADY_EFFECT },
    ],
    prose: {
      cleanA: "{agent.name} crosses the street and tells the boy's mother, plainly, what she saw and who is asking. The mother looks at her as if she were mad, then at the soldiers at the end of the street, and is gone by noon with the boy. {agent.name} has never told a vision before.",
      cleanB: '{agent.name} writes it in cipher, dates it, and sets the page aside. At noon the soldiers pass the doorway without looking twice at a street boy. He is still there in the evening. She watches him from the window for a long time.',
      tempered: "{agent.name} leaves a coin and a note for the mother: leave the city. No reason. The mother keeps the coin and stays. The boy is still in the doorway, and now someone has noticed a stranger leaving money there.",
      brokenIntoA: '{agent.name} has the pen ready, and the boy wakes and looks straight up at her window. She is across the street before she knows it, telling his mother everything, too fast. A soldier at the corner watches the madwoman talking.',
      brokenIntoB: '{agent.name} goes down to tell the mother, and the regent\'s men are already at the doorway. She walks past them with her basket. That night she writes it in cipher, and her hand shakes so that the date cannot be read.',
    },
    register: ['vision', 'secrets', 'protection'],
  },
  {
    vignetteId: 'vignette.eye.scout',
    id: 'CO-SCOUT',
    valuePair: 'courage_prudence', // a = cut the horse lines alone, b = ride back with the count
    purposeLine: 'Strike, or report',
    difficulty: 0.55,
    setup: "On the fourth night both drinkers have the watch at once, and the warband's horse lines are unguarded below {agent.name}'s ridge. Alone, she could cut them loose before dawn, and the warband would walk for a week. The general is a day's ride back. He told her to watch, count and come home.",
    godVoice: 'She has lain still for three days. Tonight she could move.',
    factors: [
      ['Both drinkers have the watch tonight.', 'for'],
      ['One shout and sixty riders wake.', 'against'],
    ],
    cards: [
      { name: 'Unguarded lines', sphere: 'chaos', imageTag: 'generic.luck', effectLine: 'Makes the chance too good to leave.' },
      { name: "The general's order", sphere: 'order', imageTag: 'generic.oath', effectLine: 'Makes the count she carries worth more than a raid.' },
      { name: 'Lying still', sphere: 'darkness', imageTag: 'generic.dark', effectLine: STEADY_EFFECT },
    ],
    prose: {
      cleanA: '{agent.name} goes down the ridge on her belly and cuts the horse lines one by one. By dawn sixty horses are scattered across the valley and the warband is shouting at itself. She is back on the ridge before anyone looks up. The general will not know whether to thank her or hang her.',
      cleanB: '{agent.name} counts the horses once more and rides for the general. She gives him the number, the watch, and the two drinkers. He sends forty riders. They find the camp gone; the warband moved at dawn. Her numbers were right, and the chance went with it.',
      tempered: '{agent.name} goes down and cuts a dozen horses loose before a drinker stumbles out to piss. She is back on the ridge with an arrow in her pack. The warband is slowed, and now it knows it is watched.',
      brokenIntoA: "{agent.name} turns her horse for home and sees a boy of twelve tied among the horse lines, the warband's prize. She goes down for him. She cuts him loose, and some of the horses too, and rides back to the general with a child and no count.",
      brokenIntoB: '{agent.name} starts down the ridge and a stone turns under her hand and rolls. One of the drinkers looks up. She lies still for an hour, then rides for the general with her numbers and a camp that is now awake.',
    },
    register: ['observation', 'duty', 'freedom'],
  },
  // ─── Stone ───
  {
    vignetteId: 'vignette.stone.mason',
    id: 'CO-MASON',
    valuePair: 'preservation_transformation', // a = four courses his grandfather's way, b = six with the new mortar
    purposeLine: 'Four courses, or six',
    difficulty: 0.5,
    setup: "The lord's steward has come to the wall with an order: finish by the thaw, which means six courses a day, and a new quick-setting mortar from the south. {agent.name} has never laid a fifth course in a day. His grandfather's wall has stood ninety years on four. The steward has brought the mortar and a purse.",
    godVoice: 'He builds for a hundred years. He is being asked for one winter.',
    factors: [
      ["His grandfather's wall still stands.", 'for'],
      ['The steward pays, and can hire other hands.', 'against'],
    ],
    cards: [
      { name: "Grandfather's wall", sphere: 'time', imageTag: 'generic.memory', effectLine: 'Makes the old pace feel like the only true one.' },
      { name: 'The southern mortar', sphere: 'energy', imageTag: 'generic.energy', effectLine: 'Makes the new way look worth one try.' },
      { name: 'A plumb line', sphere: 'matter', imageTag: 'generic.matter', effectLine: STEADY_EFFECT },
    ],
    prose: {
      cleanA: "{agent.name} sends the quick mortar back unopened and lays four courses that day, and every day. The wall will not be ready by the thaw. The steward hires two masons for the far end, who lay six a day. In a hundred years only {agent.name}'s end will be standing.",
      cleanB: "{agent.name} opens the new mortar, tests it in a bucket, and lays six courses that day. The wall is finished by the thaw, and it looks right. He tells no one he is not sure, and goes to put his hand on his grandfather's wall.",
      tempered: '{agent.name} lays five courses a day with his own mortar. The wall is late, but not very late, and the steward docks him a quarter. Five courses should settle, he thinks. He has never tried it.',
      brokenIntoA: '{agent.name} mixes the new mortar meaning to try it, and it sets wrong in the bucket, grey and too fast. He throws it out and lays four. The steward hears that he refused, and nobody believes the bucket.',
      brokenIntoB: '{agent.name} starts his fourth course and does not stop, because the steward is watching. A fifth. A sixth. His hands know it is wrong before his head does. The wall is finished on time, and he cannot look at it.',
    },
    register: ['tradition', 'legacy', 'structure'],
  },
  {
    vignetteId: 'vignette.stone.elder',
    id: 'CO-ELDER',
    valuePair: 'tradition_novelty', // a = the old rule (who dug it), b = a new rule (who needs it)
    purposeLine: 'Who drinks',
    difficulty: 0.5,
    setup: "Today's fight at {agent.name}'s bench is not about who dug the well. Everyone knows the Harrow family dug it. It is about the twelve families from the burned valley downriver, who need water and dug nothing. The Harrows want the old rule: who dug it, drinks. Everyone is waiting for {agent.name} to say it.",
    godVoice: 'She settles things by naming what is owed. Today nobody owes anything.',
    factors: [
      ['Old Harrow died digging that well.', 'against'],
      ['The river below the burned valley is foul.', 'for'],
    ],
    cards: [
      { name: 'Who dug the well', sphere: 'order', imageTag: 'generic.oath', effectLine: 'Makes the old answer the fair one.' },
      { name: 'A thirsty child', sphere: 'life', imageTag: 'generic.mercy', effectLine: 'Makes need louder than history.' },
      { name: 'Seventy years of benches', sphere: 'time', imageTag: 'generic.memory', effectLine: STEADY_EFFECT },
    ],
    prose: {
      cleanA: "{agent.name} names who dug the well, as she always does: the Harrows. Then she names what the Harrows asked, three generations ago, of the families who came then: a day's work a week. The newcomers can pay it. They do, grumbling. The old rule holds, and nobody goes thirsty.",
      cleanB: '{agent.name} says something she has never said: the well belongs to whoever needs it now. The Harrows walk away from her bench. The newcomers drink. By autumn the Harrows have dug a second well behind a fence, and they do not come to her bench any more.',
      tempered: '{agent.name} sends them all away to think until the new moon. The newcomers draw water at night, the Harrows set a watch, and a boy is hurt in the dark. Now she has to settle it with blood on the stones.',
      brokenIntoA: '{agent.name} means to say a new thing, and old Harrow\'s widow says, quietly, that her husband died digging it. {agent.name} names the Harrows. The newcomers leave her bench and carry their buckets to the river, which is not clean.',
      brokenIntoB: "{agent.name} opens her mouth for the old rule, and a newcomer's child is drinking from the trough with the horses. She hears herself give them the well. The Harrows call her a traitor to her own dead, and they are not wrong.",
    },
    register: ['justice', 'community', 'tradition'],
  },
  {
    vignetteId: 'vignette.stone.geomancer',
    id: 'CO-GEOMANCER',
    valuePair: 'courage_prudence', // a = stop the festival at the door, b = fetch Bertil and shore it quietly
    purposeLine: 'Before it falls',
    difficulty: 0.55,
    setup: "It is the night of the spring festival, and three hundred people are inside the old temple. {agent.name} has his palm on the paving of the square and can feel the footings shift, a finger's width, under the weight. The priests have twice told him to keep away. He could stop the festival at the door, or run for the mason Bertil and hope the footings hold an hour.",
    godVoice: 'He hears the ground. Nobody hears him.',
    factors: [
      ['The priests have warned him off twice.', 'against'],
      ['The footings move again as he listens.', 'for'],
    ],
    cards: [
      { name: 'The ground is moving', sphere: 'force', imageTag: 'generic.strength', effectLine: 'Makes shouting now the only answer.' },
      { name: "Bertil's timbers", sphere: 'matter', imageTag: 'generic.matter', effectLine: 'Makes a quiet fix in the cellar look surer.' },
      { name: 'Listening hands', sphere: 'mind', imageTag: 'generic.focus', effectLine: STEADY_EFFECT },
    ],
    prose: {
      cleanA: '{agent.name} walks into the temple in the middle of the hymn and shouts that the floor is going. Nobody moves. Then he lifts a paving stone by the altar and shows them the crack. They leave in a rush; two are hurt on the steps. The temple stands that night, and in the morning the priests send for him.',
      cleanB: '{agent.name} runs for Bertil, and the two of them prop the cellar arches with timber by lamplight while the hymns go on overhead. By the last hymn the footings have stopped moving. Nobody upstairs ever knows. The priests still do not send for him.',
      tempered: '{agent.name} tells one priest at the door, quietly. The priest moves the crowd away from the north wall and nothing more. The festival goes on. At the last hymn a crack opens in the north wall from floor to roof, and everyone sees it.',
      brokenIntoA: '{agent.name} sets off to find Bertil, and the ground under the square shivers. He turns back and is shouting at the temple door before he knows it. The crowd laughs at the madman. The north wall cracks, and the laughing stops.',
      brokenIntoB: "{agent.name} is on the temple steps to shout, and the priest who warned him twice is in the doorway. He turns and runs for Bertil instead. They prop the arches in time. The priest saw him go, and takes him for a coward.",
    },
    register: ['observation', 'protection', 'truth'],
  },
  // ─── Star ───
  {
    vignetteId: 'vignette.star.templar',
    id: 'CO-TEMPLAR',
    valuePair: 'sacrifice_survival', // a = stand at the shrine, b = lead the village to the hills
    purposeLine: 'Stand, or lead them',
    difficulty: 0.6,
    setup: 'A shepherd girl comes running out of the treeline before dawn: the bandits are not five, as {agent.name} was told, but twenty, with horses. He is one man with a sword at a ruined shrine. The village behind him could still reach the hills, if he goes with them now and shows them the goat track.',
    godVoice: 'He has prayed to a god who never answered. He does not know you are listening.',
    factors: [
      ['Twenty riders, not five.', 'against'],
      ['The broken gate is narrow enough for one man to hold.', 'for'],
    ],
    cards: [
      { name: 'His sworn ground', sphere: 'force', imageTag: 'generic.strength', effectLine: 'Makes standing here the vow he already made.' },
      { name: 'The goat track', sphere: 'life', imageTag: 'generic.vigor', effectLine: 'Makes the living village worth more than the ground.' },
      { name: 'A prayer, answered', sphere: 'spirit', imageTag: 'generic.blessing', effectLine: STEADY_EFFECT },
    ],
    prose: {
      cleanA: '{agent.name} sends the girl to get the village moving and stands up on the shrine ground with his sword. He holds the broken gate for as long as he can. Then longer. The village reaches the hills. He is found at noon, alive among three dead bandits, with no idea why he is not the fourth.',
      cleanB: "{agent.name} sheathes the sword and runs with the girl to the village. He leads them up the goat track into the hills. Behind them the bandits loot the shrine and burn it. Nobody in the village dies. He watches the smoke from the hill and prays, as always, to nobody.",
      tempered: "{agent.name} holds the shrine until the first rider comes through the trees, then breaks and runs. It buys the village half an hour, which is enough for most of them. Not for the miller's family, who went back for their flour.",
      brokenIntoA: '{agent.name} turns to run for the village, and the shrine bell, which has not rung in his lifetime, rings once in the wind. He turns back. He stands. He does not know if he is a fool or answered, and the riders are in the trees.',
      brokenIntoB: '{agent.name} means to stand. The first rider comes out of the trees, and his legs take him to the village before his head can stop them. He gets everyone to the hills. He cannot look at his sword, and he does not pray that night.',
    },
    register: ['devotion', 'sacrifice', 'protection'],
  },
  {
    vignetteId: 'vignette.star.seer',
    id: 'CO-SEER',
    valuePair: 'revelation_discretion', // a = say it at the feast, b = tell Gerrit quietly after
    purposeLine: 'Frost in three nights',
    difficulty: 0.5,
    setup: "Tonight the stars say the frost comes in three nights, not at the month's end. The harvest is half in. The headman, Gerrit, has asked {agent.name} to keep her readings to herself until after tomorrow's harvest feast, because the last time she spoke the village nearly came to blows. The feast is where everyone will be.",
    godVoice: 'Two of her three came true. Nobody asks her to dinner.',
    factors: [
      ['Gerrit asked her, kindly, to wait.', 'against'],
      ['Half the harvest is still in the fields.', 'for'],
    ],
    cards: [
      { name: 'Say it aloud', sphere: 'light', imageTag: 'generic.light', effectLine: 'Makes the whole village her business.' },
      { name: "Gerrit's request", sphere: 'order', imageTag: 'generic.oath', effectLine: 'Makes a quiet word to one man look wiser.' },
      { name: 'The stars hold still', sphere: 'time', imageTag: 'generic.focus', effectLine: STEADY_EFFECT },
    ],
    prose: {
      cleanA: '{agent.name} stands up at the feast and says it aloud: frost in three nights. The music stops. Gerrit does not look at her. The next morning the whole village is in the fields, and by the third night the harvest is in. Nobody thanks her. The frost comes, as she said.',
      cleanB: '{agent.name} says nothing at the feast and tells Gerrit quietly afterwards. He thanks her and does nothing until the second day, and the village brings in two thirds before the frost. He says it was his idea, and asks her to dinner.',
      tempered: '{agent.name} tells three families she trusts. They bring their own fields in and tell nobody. The frost takes the rest of the village\'s late barley, and someone notices whose fields were empty in time.',
      brokenIntoA: '{agent.name} means to keep quiet, and then Gerrit toasts a fine harvest and a long autumn. She is on her feet before she knows it, and it comes out angry. The village gets the harvest in, and remembers how she said it.',
      brokenIntoB: '{agent.name} stands up to speak, and a cup of ale goes over her, an accident, maybe. The feast laughs. She sits down and says nothing. The frost comes on the third night and takes half the field, and she said nothing.',
    },
    register: ['vision', 'truth', 'solitude'],
  },
  {
    vignetteId: 'vignette.star.apostle',
    id: 'CO-APOSTLE',
    valuePair: 'sacrifice_survival', // a = stay with the dying, b = leave on the cart
    purposeLine: 'Stay, or go',
    difficulty: 0.55,
    setup: "{agent.name} has started to cough. Nobody in the plague village has noticed except the boy Edric, who brings him water and says nothing. The carter who comes once a week to the village's edge will take one person out at dawn, if they are well enough to walk to him. The half of the village that will not let {agent.name} leave is asleep.",
    godVoice: 'He came so no one would die alone. He did not think about himself.',
    factors: [
      ['He is coughing, and it is getting worse.', 'against'],
      ['Edric has not told anyone.', 'for'],
    ],
    cards: [
      { name: 'No one dies alone', sphere: 'spirit', imageTag: 'generic.blessing', effectLine: 'Makes the sick-house the only place he belongs.' },
      { name: "The carter's cart", sphere: 'life', imageTag: 'generic.vigor', effectLine: 'Makes his own life one worth saving.' },
      { name: 'Water from Edric', sphere: 'life', imageTag: 'generic.warmth', effectLine: STEADY_EFFECT },
    ],
    prose: {
      cleanA: '{agent.name} lets the carter go without him. He keeps sitting with the dying, coughing into his sleeve, and tells Edric not to tell. He is sick for a month. He does not die, which surprises everyone, him most. The village builds him a bench beside the well.',
      cleanB: '{agent.name} goes to the carter at dawn and walks out beside him. Nobody stops him; nobody is awake. At the trees he looks back and sees Edric in the doorway of the sick-house, watching. He recovers in a barn two valleys over, and does not preach for a month.',
      tempered: '{agent.name} sends Edric out on the cart instead. He stays, sick, with half a village that will not let him go and does not yet know he is ill. He does not die. Edric is the one who comes back for him.',
      brokenIntoA: '{agent.name} is walking to the carter when a woman in the last house calls for someone, anyone. He goes in. The cart leaves. He sits with her until morning, coughing, and that is that.',
      brokenIntoB: '{agent.name} means to stay, and coughs blood into his hand in front of the village elders. They put him on the cart themselves, for their own sake. He is carried out of the village he walked into, and does not know if he was saved or thrown out.',
    },
    register: ['compassion', 'sacrifice', 'devotion'],
  },
];

/** The opening scene for each vignette, by vignette id. */
export const COLD_OPEN_SCENES: ReadonlyMap<string, EnrichedDilemmaTemplate> = new Map(
  SCENES.map(spec => [spec.vignetteId, scene(spec)]),
);
