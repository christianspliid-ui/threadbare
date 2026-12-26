/**
 * How the reputation scenes end when the mortal loses.
 *
 * Ten of the fourteen scenes had no ending of their own for a loss: the arm's one ending told the
 * scene going well, so a lost scene either showed nothing or claimed the win. Each ending here
 * follows from the failure line of its arm's last step ("nobody had said how much rent"), costs
 * something the world can see, and gives the god two pushes, each with a price. The label is what
 * the god does (a dream, a sign, luck); the message is what the mortal made of it.
 *
 * `lossEnding` holds the shape: one change in what people say of the mortal, one thing that is
 * now coming, a choice between acting on it and letting it lie. A reaction with a `grudge` plants
 * a retribution, which `rival-strikes.ts` answers.
 */

import type { ReputationTallyKey } from '../../types/agent';
import type { AftermathOutcomeOverride, EncounterAftermathReactionEffect } from '../../types/unifiedAction';

/** What a lost scene moves the name it tested, or the name it earned instead. */
const LOSS_TALLY_STEP = 1;
/** How loudly the world tells a lost scene, beside 0.5 to 0.65 for the won endings. */
const LOSS_EVENT_SIGNIFICANCE = 0.6;
/** A grudge from a lost scene comes back inside the season. */
const LOSS_GRUDGE_DELAY_TICKS = 30;
const LOSS_GRUDGE_PRIORITY = 0.8;
const LOSS_MARK_SEVERITY = 0.5;

interface LossReaction {
  readonly id: string;
  readonly label: string;
  readonly intent: string;
  /** The line the chronicle keeps. */
  readonly message: string;
  /** The names this choice moves, up or down by one step. */
  readonly gains?: readonly ReputationTallyKey[];
  readonly loses?: readonly ReputationTallyKey[];
  /** Who comes for the mortal, told as the line above that scene. */
  readonly grudge?: string;
  /** What stays known about the mortal. */
  readonly knownFor?: string;
}

interface LossEnding {
  readonly id: string;
  readonly overview: string;
  readonly said: { readonly title: string; readonly detail: string };
  readonly coming: { readonly title: string; readonly detail: string };
  readonly prompt: string;
  readonly reactions: readonly [LossReaction, LossReaction];
}

function reactionEffects(reaction: LossReaction): EncounterAftermathReactionEffect[] {
  return [
    ...(reaction.gains ?? []).map(key => ({ kind: 'reputation_tally' as const, key, delta: LOSS_TALLY_STEP })),
    ...(reaction.loses ?? []).map(key => ({ kind: 'reputation_tally' as const, key, delta: -LOSS_TALLY_STEP })),
    ...(reaction.knownFor ? [{
      kind: 'hidden_mark' as const,
      category: 'reputation_note' as const,
      severity: LOSS_MARK_SEVERITY,
      label: reaction.knownFor,
      revealFamilies: ['reputation'],
    }] : []),
    ...(reaction.grudge ? [{
      kind: 'encounter_seed' as const,
      encounterFamily: 'shadow.rival_strike',
      labelFitsFamily: true,
      delayTicks: LOSS_GRUDGE_DELAY_TICKS,
      priority: LOSS_GRUDGE_PRIORITY,
      seedLabel: reaction.grudge,
    }] : []),
    { kind: 'recent_event' as const, eventType: 'narrative' as const, message: reaction.message, significance: LOSS_EVENT_SIGNIFICANCE },
  ];
}

/** What each row's tag and hover name: the standing that was lost, and what is still to come. */
const LOST_STANDING = { text: 'reputation', tooltipId: 'ui.reputation_with' } as const;
const STILL_TO_COME = { text: 'seed', tooltipId: 'ui.aftermath_seed' } as const;

/** Links the mortal's name in a row to their page. */
function namedMortal(detail: string) {
  return detail.includes('{actor}')
    ? { concepts: [{ text: '{actor}', entityId: '$actor', visualKind: 'agent' as const }] }
    : {};
}

function lossEnding(ending: LossEnding): { readonly failure: AftermathOutcomeOverride } {
  // Only an ending that can send somebody after the mortal may promise a scene to come.
  const sendsSomeone = ending.reactions.some(reaction => reaction.grudge !== undefined);
  return {
    failure: {
      overview: ending.overview,
      changes: [
        {
          id: `${ending.id}_said`, kind: 'reputation', polarity: 'loss',
          ...ending.said, stateNoun: LOST_STANDING, ...namedMortal(ending.said.detail),
        },
        {
          id: `${ending.id}_coming`, kind: 'future_hook', polarity: 'loss',
          ...ending.coming, ...(sendsSomeone ? { stateNoun: STILL_TO_COME } : {}), ...namedMortal(ending.coming.detail),
        },
      ],
      reactionPrompt: ending.prompt,
      reactions: ending.reactions.map(reaction => ({
        id: `${ending.id}_react_${reaction.id}`,
        label: reaction.label,
        intent: reaction.intent,
        effects: reactionEffects(reaction),
      })),
    },
  };
}

// ─── The Stone's Judgement ───────────────────────────────────────

export const OLDER_CLAIM_LOST = lossEnding({
  id: 'older_claim_lost',
  overview:
    'The grain-sellers offered one sack a year, for the lot, and said that the ruling had not named a figure. It had not.\n\n' +
    'The grandmother would not take the sack. By the end of the week somebody had cut the granary\'s ' +
    'door ropes in the night, and somebody else had driven goats over the family\'s beans. The elder ' +
    'has a fourth hearing to hold. This time the elder has not sent for {actor}.',
  said: { title: 'A Ruling With a Hole in It', detail: '{actor} ruled for the deed and forgot to say how much rent. Both sides are quoting it.' },
  coming: { title: 'Ropes and Goats', detail: 'The family and the grain-sellers have begun to hurt each other at night.' },
  prompt: 'The ruling fell apart on one missing number. The two sides are at each other\'s throats.',
  reactions: [
    {
      id: 'return', label: 'Wake {them} with the missing number.',
      intent: 'It is embarrassing to finish a ruling a week late. It is worse to leave it.',
      message: '{actor} went back to {location} a week late and named the rent. It was one sack in twenty, and it was too late for the beans.',
      loses: ['stone.positive'], gains: ['heart.positive'],
    },
    {
      id: 'leave', label: 'Let the elder sort it out.',
      intent: 'There will be a fourth hearing. {actor} has done enough to it.',
      message: 'Beans and door ropes are being ruined by night in {location}. People blame a ruling {actor} gave.',
      loses: ['stone.positive'], grudge: 'The family with the old deed blames {actor} for the ropes and the goats',
    },
  ],
});

export const TRANSFORMING_CLAIM_LOST = lossEnding({
  id: 'transforming_claim_lost',
  overview:
    'The grandmother asked her question again at the well, and at the baker\'s, and outside the granary: ' +
    'who fed this town before? By the third day people had started to answer. Her husband had.\n\n' +
    'The grain-sellers have not paid the first sum. They say they will, once people stop looking at them ' +
    'like that. The ruling stands in the ledger with {actor}\'s name under it, and somebody has spilled ink on the page.',
  said: { title: 'Who Fed the Town Before?', detail: '{actor} ruled for the granary, and a grandmother took the ruling apart with one question.' },
  coming: { title: 'Bread From the Next Town', detail: 'Some families have stopped buying from the granary. The grain-sellers know whose ruling did it.' },
  prompt: 'The grandmother lost the ruling and won the town. {actor}\'s name is on the page.',
  reactions: [
    {
      id: 'visit', label: 'Turn {their} feet toward her door.',
      intent: 'She asked a fair question. Somebody should answer it to her face.',
      message: '{actor} sat in a grandmother\'s kitchen in {location} for an afternoon and came out with a jar of beans.',
      gains: ['heart.positive'], loses: ['stone.negative'], grudge: 'The grain-sellers have heard whose kitchen {actor} was sitting in',
    },
    {
      id: 'stand', label: 'Let the ruling stand.',
      intent: 'It was not popular. It was not meant to be.',
      message: 'The granary in {location} stays where it is. So does the ink on {actor}\'s ruling.',
      gains: ['stone.negative'], grudge: 'The grain-sellers have lost half their trade over {actor}\'s ruling, and want it paid for',
    },
  ],
});

// ─── The Blinded Oracle ──────────────────────────────────────────

export const PROPHECY_LOST = lossEnding({
  id: 'prophecy_lost',
  overview:
    'The well nearest the grove turned bitter within the month, and that was the first thing. A man with a ' +
    'burned hand is the second. {actor} knows there was a third and does not know what it was.\n\n' +
    'It had to do with a door. {They} {have} started to look at doors. The seer sent a boy with a message: ' +
    'she was sorry, she was tired that day, and it is too late now to say it again.',
  said: { title: 'Two Parts of Three', detail: '{actor} was trusted with a prophecy and lost the end of it. The seer has told one friend.' },
  coming: { title: 'The Third Thing', detail: 'It has to do with a door. {actor} stops in front of every one.' },
  prompt: 'The prophecy has begun to come true, and {actor} is missing the last part.',
  reactions: [
    {
      id: 'write', label: 'Keep the two lines clear in {their} mind.',
      intent: 'Two parts are better than none. Get those right, at least.',
      message: '{actor} keeps a page with two lines on it and a space under them.',
      gains: ['eye.positive'], knownFor: 'keeps a page with two lines of a prophecy on it',
    },
    {
      id: 'forget', label: 'Let {them} stop thinking about doors.',
      intent: 'Nobody can live like that. It will come when it comes.',
      message: 'A seer near {location} gave {actor} a prophecy, and {actor} dropped the end of it. It is being told as a joke.',
      gains: ['eye.negative'], knownFor: 'was given a prophecy in three parts and remembers two',
    },
  ],
});

export const STORY_LOST = lossEnding({
  id: 'story_lost',
  overview:
    '{actor} asked about the Lamplit Order in the next two towns, with only the name to go on. It turned out ' +
    'to be the wrong way to ask. Nobody had heard of it, and everybody wanted to know who was asking.\n\n' +
    'When {actor} went back to the grove the hut was empty. The kettle was still on its hook. A woodcutter ' +
    'said that two polite men had come with a cart and helped the old woman into it.',
  said: { title: 'Asking Too Loudly', detail: '{actor} asked after the people who blinded the seer, and the people who blinded her heard.' },
  coming: { title: 'The Empty Hut', detail: 'The Lamplit Order has taken the seer away, and knows {actor}\'s name.' },
  prompt: 'The seer is gone, because somebody asked about her. The order knows who.',
  reactions: [
    {
      id: 'follow', label: 'Show {them} the marks of the cart.',
      intent: 'A cart leaves tracks. She was the ninth on a list, and there is a tenth.',
      message: '{actor} is asking in every inn about two polite men with a cart.',
      gains: ['heart.positive'], grudge: 'The Lamplit Order has had enough of {actor}\'s questions',
    },
    {
      id: 'stop', label: 'Put a bad feeling on the road.',
      intent: 'It has cost one person already. Do not make it two.',
      message: 'The blind seer near {location} is gone from her hut. {actor} does not want to talk about it.',
      gains: ['eye.negative'], knownFor: 'asked about the Lamplit Order, and the seer who told was taken',
    },
  ],
});

// ─── The Executioner's Commission ────────────────────────────────

export const WARNING_LOST = lossEnding({
  id: 'warning_lost',
  overview:
    'The prisoner had not understood. When the bell rang the prisoner stood in the middle of the cell and ' +
    'called out, to ask what the message had meant.\n\n' +
    'The magistrate found somebody else for the other half of the work, and the court recorded a fever. The ' +
    'night guard has been dismissed. He knows exactly what was said through the grating, and by whom, and he has six children.',
  said: { title: 'A Warning Too Late', detail: '{actor} tried to save a prisoner and did not. The magistrate knows it was tried.' },
  coming: { title: 'The Guard With Six Children', detail: 'He lost his post over {actor}\'s message. The magistrate has offered him a new one, for a statement.' },
  prompt: 'The prisoner is dead anyway. The guard who helped has lost his living and knows what he knows.',
  reactions: [
    {
      id: 'guard', label: 'Bring the guard and a farmer to one table.',
      intent: 'He did {actor} a favor and it cost him everything. That can still be put right.',
      message: 'A dismissed night guard from {location} has found work on a farm. He met the farmer by chance, and he tells everyone what {actor} tried to do.',
      gains: ['heart.positive'], loses: ['iron.negative'], grudge: 'The magistrate has heard the guard\'s story, and knows who it is about',
    },
    {
      id: 'vanish', label: 'Send a coach that is leaving tonight.',
      intent: 'A statement needs somebody to serve it on. Do not be there.',
      message: 'A prisoner died of fever in {location}. The guard says it was no fever, and says who tried to stop it.',
      gains: ['shadow.positive'], grudge: 'The magistrate has a sworn statement, and somebody to deliver it to {actor}',
    },
  ],
});

export const EXECUTION_LOST = lossEnding({
  id: 'execution_lost',
  overview:
    'Everyone in the cells heard it. The court wrote down a fever, but eleven prisoners know what a fever ' +
    'does not sound like, and four of the eleven were let out the next morning.\n\n' +
    'The magistrate called it a poor piece of work and put half the debt back on the page. The prisoner\'s ' +
    'sister came for the body. She looked at it for a long time, and then she asked to speak to somebody who had been in the next cell.',
  said: { title: 'Eleven Witnesses', detail: '{actor} killed a prisoner for the magistrate, and the whole row of cells heard it done.' },
  coming: { title: 'The Prisoner\'s Sister', detail: 'She has spoken to a man who was in the next cell. She has a name now.' },
  prompt: 'The prisoner is dead, half the town knows how, and the sister has {actor}\'s name.',
  reactions: [
    {
      id: 'face', label: 'Let the sister find {them}.',
      intent: 'She has a right to it. Do not help {actor} hide.',
      message: 'A woman from {location} is asking the way to {actor}. She is not asking loudly.',
      gains: ['iron.negative'], grudge: 'The prisoner\'s sister has found out who was in the cells that night',
    },
    {
      id: 'regret', label: 'Keep {them} awake with it.',
      intent: '"Is it morning?" Let {actor} hear that until it means something.',
      message: '{actor} has paid for a gravestone in {location}, and would not give the mason a name.',
      loses: ['iron.negative'], knownFor: 'killed a prisoner in the dark for a magistrate, and did it badly',
    },
  ],
});

// ─── The Jury of the Ruined ──────────────────────────────────────

export const VERDICT_LOST = lossEnding({
  id: 'verdict_lost',
  overview:
    'Until midsummer, {actor} had said the second time. So the younger of the two worked until midsummer, to ' +
    'the day, and put down his spade in the middle of a row.\n\n' +
    'By then the stream was running and the miller had his money. But the eight had asked for the one person ' +
    'who never took back a word, and had stood there in the rain and heard a word taken back. The woman who had spoken for them does not tell the story. The others do.',
  said: { title: 'The Word That Was Taken Back', detail: '{actor} gave a verdict and softened it a minute later. The farmers heard both.' },
  coming: { title: 'Half a Harvest', detail: 'The lower fields were left half worked at midsummer. The farmers are counting sacks, and they blame {actor}.' },
  prompt: 'The stream is back and the verdict was not kept. The farmers will be short this winter.',
  reactions: [
    {
      id: 'dig', label: 'Leave the spade where {they} will see it.',
      intent: 'It was {their} word. It may as well be {their} spade.',
      message: '{actor} worked the lower fields near {location} until harvest, and did not say why. Nobody asked.',
      gains: ['heart.positive'], loses: ['stone.negative'], knownFor: 'worked off half a verdict with a spade',
    },
    {
      id: 'shrug', label: 'Let them talk.',
      intent: 'It was a kinder verdict the second time. Not everybody likes kindness.',
      message: 'The burned-out farmers near {location} say that {actor} can be talked round. They say it as a warning.',
      loses: ['stone.negative'], knownFor: 'softened a verdict in front of the farmers who had asked for a hard one',
    },
  ],
});

export const CENSURE_LOST = lossEnding({
  id: 'censure_lost',
  overview:
    'The paper got so wet that the ink ran, and after that it could have said anything. That evening four of ' +
    'the eight went to the house where the two accused lived and broke the well-head.\n\n' +
    'The accused have left for a cousin\'s farm over the hill. The miller still has the stream. He sent {actor} ' +
    'a sack of flour, with his compliments, and it was left at the door where everybody could see it.',
  said: { title: 'The Miller\'s Flour', detail: '{actor} found for the accused and could not make anybody listen. Now it looks as if the miller paid for it.' },
  coming: { title: 'The Broken Well', detail: 'Two innocent people have been driven out, and the eight think {actor} was bought.' },
  prompt: 'The right verdict did nobody any good, and the miller has sent {actor} a present.',
  reactions: [
    {
      id: 'return', label: 'Give {them} a loud sort of anger.',
      intent: 'Do it in daylight, slowly, past every house in the village.',
      message: '{actor} carried a sack of flour through the whole village near {location} and put it down at the miller\'s feet.',
      gains: ['stone.positive'], grudge: 'The miller did not care to have his flour brought back in front of everybody',
    },
    {
      id: 'eat', label: 'Leave it at the door.',
      intent: 'Whatever {actor} does with it will be wrong. Let it get wet.',
      message: 'There is a sack of flour rotting on a doorstep near {location}. People point at it, and say {actor}\'s name.',
      gains: ['gold.negative'], knownFor: 'is thought to have been bought by a miller for a sack of flour',
    },
  ],
});

// ─── The Merchant's Favor ────────────────────────────────────────

export const INTERCEDE_LOST = lossEnding({
  id: 'intercede_lost',
  overview:
    'The guildmaster did look into it. He looked into it on the last day of the month, after the committee had ' +
    'met, and was very sorry.\n\n' +
    'The merchant had stopped looking for other help, since {title} had said it was in hand. The stock was ' +
    'sold on a Tuesday, off a cart. The sister who had lent the fare bought the button back for a copper and sent it to {actor}, without a note.',
  said: { title: 'In Hand', detail: '{actor} promised a ruined merchant a hearing. The guildmaster forgot, and the merchant was struck off.' },
  coming: { title: 'What a Word Is Worth', detail: 'The guildmaster has found out that he can put {actor} off and nothing happens.' },
  prompt: 'The merchant was struck off while waiting for {actor}\'s favor to work.',
  reactions: [
    {
      id: 'lend', label: 'Put a cart for hire in {their} way.',
      intent: 'A cart, a mule and one load. It is less than was promised and more than anybody else has done.',
      message: 'A merchant who was struck off in {location} is selling needles from a hired cart. {actor} is said to own half the mule, and the guild has noticed.',
      gains: ['heart.positive'], loses: ['gold.positive'], grudge: 'The guild does not like {actor} setting up a trader it has struck off',
    },
    {
      id: 'shame', label: 'Seat {them} beside the guildmaster.',
      intent: 'He would like to forget the whole thing. Let him be reminded in company.',
      message: '{actor} told the story of the button at the guildmaster\'s own table in {location}. The soup went cold.',
      loses: ['gold.positive'], grudge: 'The guildmaster was laughed at over a button, and has not forgiven {actor} for it',
    },
  ],
});

export const MARK_LOST = lossEnding({
  id: 'mark_lost',
  overview:
    'The merchant went from {actor}\'s table to the next one, and told it there: that {title} had been ' +
    'asked for help, and had asked in return which way the robbers went and what they had left behind.\n\n' +
    'It does not sound good, told like that. The driver died of his wrist in a hayloft two towns away before ' +
    'anybody thought to ask him what he had seen. Last week the same bend in the road took another caravan.',
  said: { title: 'Asking the Wrong Things', detail: 'A ruined merchant asked {actor} for help and got questions. It is being told as greed.' },
  coming: { title: 'The Same Bend', detail: 'The robbers are still there. The one person who saw a face is dead.' },
  prompt: 'The merchant is ruined, the witness is dead, and the robbers have taken another caravan.',
  reactions: [
    {
      id: 'warn', label: 'Trouble {them} with that road.',
      intent: 'Somebody has to tell the carters. It may as well be the one who worked it out.',
      message: '{actor} stood at a bend in the road out of {location} for three days and turned the carts back.',
      gains: ['gold.positive'], grudge: 'The robbers at the bend have had a poor month, and know whom to thank for it',
    },
    {
      id: 'quiet', label: 'Say nothing more about it.',
      intent: 'Every word so far has made it worse.',
      message: 'They say in {location} that a robbed merchant went to {actor} for help and was asked for directions.',
      loses: ['gold.positive'], knownFor: 'asked a ruined merchant for the robbers\' road and offered nothing',
    },
  ],
});

// ─── The Renowned Duel ───────────────────────────────────────────

export const DUEL_LOST = lossEnding({
  id: 'duel_lost',
  overview:
    '"Did you mean that?" the challenger had asked, and {actor} had been too slow to answer.\n\n' +
    'The carter told it in three towns. In his version a child with a wooden sword fought {title} to a ' +
    'standstill, and by the third town the child was younger. The challenger went home, was carried round the ' +
    'village on a door, and believes it now. There is talk of joining a company of real soldiers in the spring, with that shoulder.',
  said: { title: 'A Draw With a Child', detail: 'Three towns have heard that {actor} could not beat a youngster with a wooden sword.' },
  coming: { title: 'That Shoulder', detail: 'The challenger thinks {actor} meant yes, and practices with that shoulder every day.' },
  prompt: 'The challenger went home believing the wrong thing. It will matter in the spring.',
  reactions: [
    {
      id: 'tell', label: 'Send {them} a dream about the shoulder.',
      intent: 'Four days there, to say one true and unwelcome thing. It might save a life.',
      message: '{actor} walked four days to tell a young fighter about a left shoulder. The village did not want to hear it, and said so.',
      gains: ['heart.positive'], loses: ['iron.positive'], knownFor: 'walked four days to tell a village that its champion was no good',
    },
    {
      id: 'laugh', label: 'Let the carter have his story.',
      intent: 'It is a good story. {actor} can stand to be laughed at.',
      message: 'The carters out of {location} have a new song. {actor} is in it, and does not win.',
      loses: ['iron.positive'], knownFor: 'fought a draw with a youngster holding a wooden sword',
    },
  ],
});

export const DECLINE_LOST = lossEnding({
  id: 'decline_lost',
  overview:
    'The challenger rolled up the blanket and said thank you, which was worse than if {actor} had been sworn at.\n\n' +
    'There is a man in the next town who will fight anyone for a fee and does not use a wooden sword. The ' +
    'challenger found him inside a week. The left shoulder was late, as it always was. It has been set, and it may heal straight.',
  said: { title: 'Too Good to Fight', detail: '{actor} turned a young challenger away with nothing. The next person said yes.' },
  coming: { title: 'The Broken Shoulder', detail: 'The challenger is lying in a rented bed in the next town and has stopped asking questions.' },
  prompt: 'The challenger found somebody else to ask, and has a broken shoulder.',
  reactions: [
    {
      id: 'sit', label: 'Let {them} hear about the shoulder.',
      intent: 'The answer is a little late. It would still be worth hearing.',
      message: '{actor} spent a week beside a hurt youngster\'s bed near {location}, explaining the third position with a spoon.',
      gains: ['heart.positive'], loses: ['iron.positive'],
    },
    {
      id: 'man', label: 'Turn {them} toward the man who did it.',
      intent: 'He takes money to hurt children. Somebody famous ought to pay him a visit.',
      message: 'A prizefighter near {location} has had a visit from {actor}, and has given up the trade for the present.',
      gains: ['iron.positive'], grudge: 'The prizefighter {actor} put out of work has friends who bet on him',
    },
  ],
});

// ─── The Silent Chamber ──────────────────────────────────────────

export const READING_LOST = lossEnding({
  id: 'reading_lost',
  overview:
    '{actor} has the names and about a third of the rest. It is the wrong third. {They} know{s} how to begin ' +
    'to put a thing out of the world, and not how to stop.\n\n' +
    'The third stair in the house where {actor} sleeps is gone. There are eleven now, and everyone else there ' +
    'says that there were always eleven. {actor} is sure that there were twelve, and goes up carefully.',
  said: { title: 'The Missing Stair', detail: '{actor} talks about a stair that nobody else remembers. People have begun to be careful around {them}.' },
  coming: { title: 'A Third of the Book', detail: '{actor} knows how the guild\'s working starts. It has begun to happen in {their} sleep.' },
  prompt: '{actor} came away with the dangerous part of the book, and something in the house is already missing.',
  reactions: [
    {
      id: 'guild', label: 'Point the dreams toward the guild.',
      intent: 'They know how it stops. They will want something for it.',
      message: '{actor} has gone looking for the last people of a closed guild, and is counting stairs on the way.',
      gains: ['veil.positive'], loses: ['veil.negative'], knownFor: 'counts the stairs before going up them',
    },
    {
      id: 'names', label: 'Keep the two names on {their} tongue.',
      intent: 'Two of the judges were customers. {actor} did bring that out whole.',
      message: '{actor} has said aloud which judges once paid the guild that they closed. One of the judges has denied it twice.',
      gains: ['veil.negative'], grudge: 'One of the judges on the guild\'s list has learned who read it',
    },
  ],
});

export const BURNING_LOST = lossEnding({
  id: 'burning_lost',
  overview:
    'Half the book was left, the second half, and when {actor} went back for it with a lamp of {their} own the door would not open.\n\n' +
    'It opened for somebody. The guild\'s last members came that same night and found the stone stand, the ash, ' +
    'and forty pages that say how a thing is finished and not how it is begun. They have been in a kitchen with those pages ever since, trying to work out the beginning.',
  said: { title: 'Half a Book', detail: '{actor} tried to burn the guild\'s book and left the worse half for the guild to find.' },
  coming: { title: 'The Kitchen', detail: 'The guild\'s last members are guessing at the part that burned. They have already lost a table.' },
  prompt: 'The guild has half its book back, and is guessing at the rest.',
  reactions: [
    {
      id: 'warn', label: 'Show {them} the kitchen in a dream.',
      intent: 'It is that, or let them find it out by trying. Neither is good.',
      message: '{actor} sat in a kitchen with the last of a closed guild and told them the one page {they} had read, so that they would stop.',
      gains: ['veil.positive'], loses: ['veil.negative'], knownFor: 'told the closed guild one page of its own book',
    },
    {
      id: 'fire', label: 'Give the kitchen a dry wind.',
      intent: 'It was the right thing to do. Do it properly this time.',
      message: 'A kitchen near {location} burned in the night. Nobody was hurt, and nobody will say what was in it.',
      gains: ['iron.negative'], grudge: 'The guild\'s last members know who burned the kitchen',
    },
  ],
});

// ─── The Unmarked Crossing ───────────────────────────────────────

export const SEALING_LOST = lossEnding({
  id: 'sealing_lost',
  overview:
    'The barge was stopped at the second bridge. A customs man held the papers up to the light and saw a seal that ' +
    'had been put on crooked, in a hurry, over the words "salt fish".\n\n' +
    'He opened one crate. It was silk. The smuggler was over the side before he had got the lid down, and took the ' +
    'bag along. So {actor} has not been paid, and the customs house has twelve crates, a crooked seal and a name.',
  said: { title: 'The Crooked Seal', detail: 'The customs house has {actor}\'s seal on a box of stolen silk marked as fish.' },
  coming: { title: 'An Invitation to Explain', detail: 'The customs house would like {actor} to come in. The merchant has asked to be there.' },
  prompt: 'The silk was found under {actor}\'s seal, and the smuggler kept the money.',
  reactions: [
    {
      id: 'explain', label: 'Loosen {their} tongue.',
      intent: 'There is no friendship to spoil. The smuggler took the bag.',
      message: '{actor} spent a morning in the customs house near {location} and came out by the front door.',
      gains: ['gold.positive'], loses: ['gold.negative'], grudge: 'The smuggler has heard who talked to the customs house',
    },
    {
      id: 'stolen', label: 'Give {them} a good straight face.',
      intent: 'Nobody will believe it. Nobody will be able to prove otherwise.',
      message: '{actor} says that {their} seal was stolen. The customs house near {location} has written that down, and underlined it.',
      gains: ['gold.negative'], knownFor: 'had a seal on twelve crates of stolen silk, and said it was stolen',
    },
  ],
});

export const TURNING_LOST = lossEnding({
  id: 'turning_lost',
  overview:
    'The agent did not shout. He walked up and down the empty wharf, and then he asked {actor} to explain again how {they} had come by the papers.\n\n' +
    'Told a second time it sounded worse. Somebody with that name had been offered a tenth, had gone off with the ' +
    'papers, and had come back when the barge was gone. The merchant has lost twelve crates of silk and has been given one person to be angry with.',
  said: { title: 'How Did You Come by These?', detail: '{actor} did an honest thing, too late, and is taken for part of the theft.' },
  coming: { title: 'The Merchant\'s Lawyer', detail: 'The merchant has lost a season\'s silk. He has {actor}\'s name on the papers and no other.' },
  prompt: 'The one time {actor} did the honest thing, nobody believed it.',
  reactions: [
    {
      id: 'find', label: 'Let a boatman remember the barge.',
      intent: 'It went downriver in twelve crates. Somebody has seen it.',
      message: '{actor} has been asking all along the river about a barge that sat low in the water.',
      gains: ['gold.positive'], grudge: 'The smuggler from the wharf would like {actor} to stop asking about the barge',
    },
    {
      id: 'learn', label: 'Let {them} draw the usual conclusion.',
      intent: 'If {actor} is to be blamed for it either way, next time there might as well be money in it.',
      message: 'Twelve crates of silk were stolen from the wharf. The merchant names {actor}, and {actor} only laughs.',
      gains: ['gold.negative'], knownFor: 'is blamed for a theft {they} tried to stop',
    },
  ],
});

// ─── The Veiled Consultation ─────────────────────────────────────

export const PLAIN_READING_LOST = lossEnding({
  id: 'plain_reading_lost',
  overview:
    'The sage waited a week for {actor} to work out the rubbed line. Then a man came from the village to say that the last well had gone to mud, and there were children.\n\n' +
    'So the sage did it, carefully, and hoped. There is a river in the dry valley. It came in one night and took two ' +
    'barns. In the next valley a miller got up in the morning and found his wheel standing still, and walked upstream to see why, and went on walking.',
  said: { title: 'A River in the Wrong Valley', detail: '{actor} read the danger and could not read the way round it. The sage tried it anyway.' },
  coming: { title: 'The Valley Without Water', detail: 'A valley has lost its river. Its people are finding out why.' },
  prompt: 'One valley has a river, and another has lost it. {actor} knew that could happen, and said so.',
  reactions: [
    {
      id: 'again', label: 'Bring the rubbed line back to {them}.',
      intent: 'There was a way to do it safely. It may still be possible to give some of it back.',
      message: '{actor} and a sage near {location} have not left a parchment alone for nine days. A river depends on it.',
      gains: ['eye.positive'], loses: ['heart.positive'], grudge: 'The valley that lost its river wants it back sooner than {actor} can read',
    },
    {
      id: 'blame', label: 'Remember who was warned.',
      intent: '{actor} said what it would do. It was the sage who did it.',
      message: 'A river has moved. The sage says that {actor} read the working aloud. {actor} says that is not all {they} said.',
      loses: ['veil.positive'], grudge: 'The valley that lost its river has been told who read the working',
    },
  ],
});

export const WITHHELD_LOST = lossEnding({
  id: 'withheld_lost',
  overview:
    'The sage was charming about it. {actor} was thanked, was given a very good dinner, and was not asked again.\n\n' +
    'Two days later the sage had found another reader, one who takes a fee and shows all of it at once. This one read ' +
    'the second line without trouble. The sage has written to nine colleagues since. The letters are polite. They say that {actor} is gifted, and ought to be paid in advance.',
  said: { title: 'Paid in Advance', detail: 'Nine scholars have been told that {actor} sells readings by the half.' },
  coming: { title: 'Closed Studies', detail: 'The people with the interesting parchments have stopped sending for {actor}.' },
  prompt: 'The sage saw through it and has told everybody, politely.',
  reactions: [
    {
      id: 'honest', label: 'Make {them} ashamed of it.',
      intent: 'Send it to all nine, free. It is the only answer they would respect.',
      message: 'Nine scholars have had a full reading from {actor}, unasked and unpaid for. Two of the nine have written back.',
      gains: ['eye.positive'], loses: ['shadow.positive'], knownFor: 'gives readings away free since the sage\'s letters',
    },
    {
      id: 'reader', label: 'Let slip that there is another reader.',
      intent: 'Anybody who does that for a fee can be hired away, or worse.',
      message: '{actor} has been asking who else can read the old hands, and what it would take to make them stop.',
      gains: ['shadow.negative'], grudge: 'The sage\'s new reader has noticed {actor} asking around, and struck first',
    },
  ],
});

export const REFUSAL_LOST = lossEnding({
  id: 'refusal_lost',
  overview:
    'The parchment stayed on the table for four days. On the fifth the sage tried the first line of it, only the first, in a washbasin.\n\n' +
    'The basin filled. It filled very nicely, and the sage was delighted, and wrote down what had been done. It took a ' +
    'while to notice that the house next door had no water. The sage has gone up a size since then, from basins to ponds, and thinks of {actor} as somebody who was frightened of a washbasin.',
  said: { title: 'Frightened of a Washbasin', detail: '{actor} refused to say what the working did, and the sage has stopped listening.' },
  coming: { title: 'From Basins to Ponds', detail: 'The sage is trying the working on larger and larger things. A valley is next.' },
  prompt: 'The sage was not told why, and so the sage is trying it.',
  reactions: [
    {
      id: 'tell', label: 'Send {them} a dry riverbed.',
      intent: 'The next valley will lose its river. That is a short sentence. Say it.',
      message: '{actor} came back to a sage\'s house near {location} and said one sentence. The sage has stopped, and has not forgiven being told so late.',
      gains: ['veil.positive'], loses: ['eye.negative'], grudge: 'The sage has told the story of the washbasin to somebody with a temper',
    },
    {
      id: 'steal', label: 'Have the sage sleep soundly tonight.',
      intent: 'It lies under four inkpots, in a room with too many books to notice.',
      message: 'A sage near {location} has lost a parchment and found four inkpots standing in a row on the bare table.',
      gains: ['shadow.positive'], grudge: 'The sage wants the parchment back, and knows who had it last',
    },
  ],
});

// ─── Warlord's Tribute ───────────────────────────────────────────

export const ACCEPT_LOST = lossEnding({
  id: 'accept_lost',
  overview:
    '"Let\'s say so," the warlord had said, and had looked at the purse. By morning the whole hall had settled what that meant.\n\n' +
    'They call {actor} the hired one. They say it cheerfully and pass the bread. The sword is a good sword, but nobody ' +
    'stood up when it was put on. The warlord has sent a message about a village that is behind with its grain, and it is not written as a request.',
  said: { title: 'The Hired One', detail: '{actor} asked for an alliance and got wages. Forty men saw the difference.' },
  coming: { title: 'A Village Behind With Its Grain', detail: 'The warlord expects {actor} to go and collect it.' },
  prompt: 'The warlord thinks {actor} is for hire, and has the first job ready.',
  reactions: [
    {
      id: 'refuse', label: 'Make the sword feel heavy.',
      intent: 'It was offered to a friend. If there is no friend here, there is no sword.',
      message: 'A short sword has gone back to the warlord\'s hall near {location} by the slowest carter {actor} could find.',
      gains: ['iron.positive'], grudge: 'The warlord\'s sword came back by carter, and the warlord has taken it as an answer',
    },
    {
      id: 'collect', label: 'Let the message find {them}.',
      intent: 'Somebody will be sent. Better {actor} than the lieutenant with his hand on his hilt.',
      message: '{actor} collected the warlord\'s grain near {location}. Nobody was hurt, and nobody waved.',
      gains: ['iron.negative'], knownFor: 'collects grain for a warlord, and wears the sword to do it',
    },
  ],
});

export const OATH_LOST = lossEnding({
  id: 'oath_lost',
  overview:
    'More of the forty got up than {actor} had counted on. {They} left by a window that was not a large one, with a cut over ' +
    'one eye and most of a tablecloth.\n\n' +
    'The warlord had the bench set straight and finished supper. A captain who says no to the {title}, and is still sitting ' +
    'there afterward, is worth following. Eleven new men have come to the hall this week to say so.',
  said: { title: 'Out by the Window', detail: '{actor} demanded an oath from a warlord, was refused, and left without the door.' },
  coming: { title: 'Eleven New Men', detail: 'The warlord has grown stronger on the story, and would like to hear the end of it.' },
  prompt: 'The warlord said no and got away with it. Men are joining the hall because of it.',
  reactions: [
    {
      id: 'heal', label: 'Slow the healing of the eye.',
      intent: 'It was a bad count. Let {actor} learn to count, and live.',
      message: '{actor} has a new scar over one eye and says it was a window. That is true.',
      loses: ['iron.positive'], knownFor: 'left a warlord\'s hall through the window, wearing a tablecloth',
    },
    {
      id: 'again', label: 'Give the tablecloth a good wind.',
      intent: 'A story like that only ends when one of the two stops telling it.',
      message: 'A tablecloth has blown across half a valley and wrapped itself round the door of the warlord\'s hall near {location}. Everyone knows whose it is.',
      gains: ['iron.positive'], grudge: 'The warlord got the tablecloth back, and has sent men to return the visit',
    },
  ],
});

export const WITHDRAWN_LOST = lossEnding({
  id: 'withdrawn_lost',
  overview:
    '"You forgot something," the warlord had said, and {actor} had kept walking. It was the only thing to do and it was the wrong one.\n\n' +
    'In that hall a sword left on the table means one of two things, and the warlord has chosen which. The purse turned ' +
    'out to be full of nails. Somebody must have changed it between the table and the door. {actor} did not find out until the next inn.',
  said: { title: 'A Purse Full of Nails', detail: '{actor} left the warlord\'s sword on the table, and it was taken as an insult.' },
  coming: { title: 'The Sword Is Still There', detail: 'The warlord has left it lying on the table, for everyone to see, until the matter is settled.' },
  prompt: 'The warlord has been insulted in public, and {actor} has a purse full of nails.',
  reactions: [
    {
      id: 'fetch', label: 'Turn {their} horse around.',
      intent: 'It is a long walk back up that hall. It will not get shorter.',
      message: '{actor} went back up the warlord\'s hall near {location}, picked up a sword, bowed, and was let go.',
      gains: ['iron.positive'], knownFor: 'went back for a warlord\'s sword and bowed to get it',
    },
    {
      id: 'ride', label: 'Give {them} an empty road out.',
      intent: 'Nails today. Let us not wait to see what comes tomorrow.',
      message: 'There is a sword lying on a table in a warlord\'s hall near {location}. It is waiting for {actor}.',
      loses: ['iron.positive'], grudge: 'The warlord is tired of looking at the sword {actor} left on the table',
    },
  ],
});
