/**
 * The opening of a big work (2026-12-10, `src/engine/undertakingClimax.ts`).
 *
 * Christian: a work "should have a cool dialogue, like encounters", not a pop-up. The
 * deciding hour was already a scene (`work-climaxes.ts`); this is the other end: the
 * day a mortal the god holds sets out on a big work. The first step is why, and who
 * comes along; the second is the first move. Its outcome is the work's first
 * checkpoint: a won opening starts the work well, a lost one starts it halting.
 *
 * **Seed-only** (`drawable: false`), staged by `undertakingClimax.ts` and nothing else.
 * `{target}` is the work's object; `{actor}` is the mortal. No pronouns for the mortal.
 */

import type { UnifiedActionTemplate } from '../../types/unifiedAction';
import { climax } from './work-climaxes';

export const WORK_OPENING_DESTROY = climax({
  id: 'work.opening.destroy',
  told: { won: 'set out to break {target} and struck the first blow well', lost: 'set out to break {target} and stumbled at the start' },
  name: 'The First Blow',
  reach: 'heart',
  secondReach: 'iron',
  crudType: 'delete',
  motivation: 'mercy_ruthlessness',
  stakes: {
    goal: 'gather people and strike a first blow that lands',
    risk: 'start a long war with a blow that misses',
    won: 'gathered people and struck a first blow that landed',
    lost: 'started a long war with a blow that missed',
  },
  description: '{actor} has decided that {target} has to go. That is easy to say in a tavern. Now it has to be begun.',
  approach: {
    purpose: 'Say why {target} has to go',
    text:
      '{actor} stands up in front of the people who might come along and says it plainly: {target} has to go. ' +
      'Some of them nod. Some look at the door. Nobody will follow a grudge; they will follow a reason, if {actor} can give them one.',
    won: 'The reason was a good one. By the end of the night there were more hands than {actor} had counted on.',
    lost: 'The reason came out as a grudge. A few stayed, mostly the ones who would have come anyway.',
    tags: ['presence', 'social'],
  },
  deciding: {
    purpose: 'Strike the first blow at {target}',
    text:
      'The first blow will not break {target}. It is meant to show that {target} can be hurt at all. ' +
      '{actor} picks the place: a store, a messenger, a bridge, something {target} leans on without thinking about it.',
    won: 'It went down quickly, and when the news got back, {target} for the first time looked worried.',
    lost: 'It went wrong, loudly. {target} knows now who is coming, and has time to get ready.',
    tags: ['might', 'shadow'],
  },
  ending: {
    won:
      'The work has begun, and begun well. There is a long way still to go, but the people who came along have seen that it can be done, and that matters more than the damage.',
    lost:
      'The work has begun badly. {target} is warned, the people who came along are fewer than they were, and {actor} will have to win them back one at a time.',
  },
});

export const WORK_OPENING_CONTROL = climax({
  id: 'work.opening.control',
  told: { won: 'set out to take {target} and made a strong start', lost: 'set out to take {target} and showed the plan too soon' },
  name: 'The Claim Laid Down',
  reach: 'gold',
  secondReach: 'heart',
  crudType: 'update',
  motivation: 'mercy_ruthlessness',
  stakes: {
    goal: 'lay down a claim that others take seriously',
    risk: 'lay down a claim that only gets laughed at',
    won: 'laid down a claim that others took seriously',
    lost: 'laid down a claim that only got laughed at',
  },
  description: '{actor} has decided that {target} should change hands. The people who hold it have not been told.',
  approach: {
    purpose: 'Find who really holds {target}',
    text:
      'Whoever holds {target} on paper is rarely the one who holds it in fact. {actor} spends days finding out who collects, who decides, who would have to agree. ' +
      'The answer is a short list of names, and none of them will like the question.',
    won: '{actor} found the one name that matters, and a reason that person might listen.',
    lost: '{actor} asked the wrong person, and the right ones heard about it.',
    tags: ['insight', 'social'],
  },
  deciding: {
    purpose: 'Lay the claim on {target}',
    text:
      'There is no taking it all at once. {actor} lays down the first piece of a claim: a debt bought, a favour called in, a word in the right ear. ' +
      'If it holds, everything after this is easier. If it does not, everyone knows what {actor} wants.',
    won: 'The claim held. Nobody has handed {target} over, but people have started to speak of it as an open question.',
    lost: 'The claim was turned aside, politely, in front of the people {actor} most needed to impress.',
    tags: ['presence', 'shadow'],
  },
  ending: {
    won:
      'The work has begun. {target} is not yet in {actor}\'s hands, but it is no longer quite in anyone else\'s, and that is how these things always start.',
    lost:
      'The work has begun with everyone watching it fail. {actor} can still go on, but it will be against people who now know exactly what is coming.',
  },
});

export const WORK_OPENING_LOWER = climax({
  id: 'work.opening.lower',
  told: { won: 'set out to bring {target} low and began unseen', lost: 'set out to bring {target} low and was noticed from the start' },
  name: 'The Loose Thread',
  reach: 'shadow',
  secondReach: 'eye',
  crudType: 'update',
  motivation: 'mercy_ruthlessness',
  stakes: {
    goal: 'begin the undoing without being seen',
    risk: 'be noticed before anything has even begun',
    won: 'began the undoing without being seen',
    lost: 'was noticed before anything had even begun',
  },
  description: '{actor} has decided to bring {target} low, slowly, from the inside, so that nobody can say who did it.',
  approach: {
    purpose: 'Find the loose thread in {target}',
    text:
      'Everything that stands has something it should not lean on: a debt, a lie, a quarrel kept quiet. ' +
      '{actor} listens a great deal and says very little, waiting for someone to mention it without knowing they have.',
    won: 'Somebody mentioned it over a drink, and {actor} did not even look up.',
    lost: '{actor} asked one question too many, and somebody remembered the face.',
    tags: ['insight', 'shadow'],
  },
  deciding: {
    purpose: 'Pull the thread',
    text:
      'Pulling it gently is the whole art. Too hard and {target} feels it; too soft and nothing moves. ' +
      '{actor} gives it one small, careful tug, and waits to see what comes loose.',
    won: 'Something came loose that nobody will connect with {actor} for a long time.',
    lost: 'Something came loose, and with it a rumour with {actor}\'s name in it.',
    tags: ['shadow', 'lore'],
  },
  ending: {
    won: 'The work has begun, quietly. {target} looks exactly as it did yesterday. It is not.',
    lost: 'The work has begun under watching eyes. {actor} will have to be twice as careful from here, and may be already too late.',
  },
});

export const WORK_OPENING_OBSERVE = climax({
  id: 'work.opening.observe',
  told: { won: 'set out after the truth of {target} and found a good trail', lost: 'set out after the truth of {target} and lost the trail at once' },
  name: 'The First Sign',
  reach: 'eye',
  secondReach: 'veil',
  crudType: 'read',
  motivation: 'mercy_ruthlessness',
  stakes: {
    goal: 'find a trail worth following',
    risk: 'chase a story that leads nowhere',
    won: 'found a trail worth following',
    lost: 'chased a story that led nowhere',
  },
  description: '{actor} has decided to learn the truth of {target}. Everyone has a story about it. Most of them are wrong.',
  approach: {
    purpose: 'Sort the stories about {target}',
    text:
      'Three people tell {actor} three different things about {target}, and each of them is sure. ' +
      'One saw it. One heard it from someone who saw it. One is lying, and is the most convincing of the three.',
    won: '{actor} sorted out which story was the true one, and it was not the most interesting.',
    lost: '{actor} believed the liar, and set off in the wrong direction with great confidence.',
    tags: ['insight', 'social'],
  },
  deciding: {
    purpose: 'Find the first real sign of {target}',
    text:
      'Somewhere out there is the first thing {target} left behind that nobody has explained away: a mark, a gap, a silence where there should be noise. ' +
      '{actor} goes looking for it.',
    won: '{actor} found it, and knew it the moment it came into sight.',
    lost: '{actor} found something, and only later understood it meant nothing at all.',
    tags: ['wild', 'lore'],
  },
  ending: {
    won: 'The work has begun with a real trail. It is long, and it goes somewhere nobody else has bothered to look.',
    lost: 'The work has begun with a false start and a week lost. {actor} will have to go back to where the stories began.',
  },
});

export const WORK_OPENING_CREATE = climax({
  id: 'work.opening.create',
  told: { won: 'set out to build at {target} and broke good ground', lost: 'set out to build at {target} and broke the wrong ground' },
  name: 'The First Stone',
  reach: 'heart',
  secondReach: 'stone',
  crudType: 'create',
  motivation: 'mercy_ruthlessness',
  stakes: {
    goal: 'find willing hands and lay a first stone that holds',
    risk: 'lay a first stone on ground that will not hold',
    won: 'found willing hands and laid a first stone that held',
    lost: 'laid a first stone on ground that would not hold',
  },
  description: '{actor} has decided to build something new at {target}. All there is so far is the idea and an empty patch of ground.',
  approach: {
    purpose: 'Find hands willing to build at {target}',
    text:
      'Building is not something one person does. {actor} goes from door to door at {target} explaining what it will be, why it matters, and what it will cost them. ' +
      'Some like the idea. Fewer like the cost.',
    won: 'Enough of them said yes, and two said they would bring their brothers.',
    lost: 'Most of them said maybe, and meant no.',
    tags: ['social', 'labor'],
  },
  deciding: {
    purpose: 'Lay the first stone',
    text:
      'The first stone matters more than any other: it says where everything else goes. ' +
      '{actor} walks the ground at {target} for a whole morning before choosing the spot.',
    won: 'The ground was good. The stone sat as if it had always been there.',
    lost: 'By the next rain the stone had shifted, and everyone who saw it said nothing, loudly.',
    tags: ['craft', 'labor'],
  },
  ending: {
    won: 'The work has begun. There is nothing to see yet but a stone and some string, but people slow down when they pass it now.',
    lost: 'The work has begun on bad ground, and the people who came to help are already asking whether this is wise. {actor} will have to start the hard part with doubters.',
  },
});

export const WORK_OPENINGS: readonly UnifiedActionTemplate[] = [
  WORK_OPENING_DESTROY,
  WORK_OPENING_CONTROL,
  WORK_OPENING_LOWER,
  WORK_OPENING_OBSERVE,
  WORK_OPENING_CREATE,
];
