/**
 * The deciding hour of a big work (2026-12-09, `src/engine/undertakingClimax.ts`).
 *
 * A mortal the god holds a thread to spends most of an age on works: seizing a road,
 * razing a hold, breaking an army's host, tracking a beast to its den. A played age
 * showed every one of them reaching the player as a notice card with a verb for a
 * title. These scenes are the checkpoint that finishes such a work, played: a won
 * scene finishes the work, a lost one halts it, and the work's own completion then
 * changes the world as it always did.
 *
 * **Seed-only** (`drawable: false`): each is staged by `undertakingClimax.ts` and by
 * nothing else. `{target}` is the work's object (the road, the hold, the host, the
 * beast); `{actor}` is the mortal. The prose never uses a pronoun for the mortal and
 * never names the place, because the work's object may stand anywhere.
 *
 * The scene changes nothing itself: the work's completion is the change, and a lost
 * scene is marked by `lossMark.ts` and halts the work.
 */

import type { DealContextTag, UnifiedActionTemplate } from '../../types/unifiedAction';
import { HELD_STORY_WORST_STEP_FLOOR } from '../loop-shape';

/** The approach. A work at its last checkpoint is well along: the first step is the easier one. */
const CLIMAX_APPROACH_DIFFICULTY = 0.4;
/** The deciding step: as hard as the work's own checkpoints at their middle tier. */
const CLIMAX_DECIDING_DIFFICULTY = 0.55;
/**
 * A work scene is lifted towards the chance any other held story must offer to be taken
 * up (`HELD_STORY_WORST_STEP_FLOOR`), as far as its difficulty can fall. The scenes are staged from the work's own schedule,
 * on fixed reaches, so a mortal sent to build with no hand for stone met "The First Stone"
 * at 5 in 100: in one played age 10 of 19 work scene steps were lost. Fairness, not
 * balance: twelve played ages lost 14 of 36 held mortals at 0.3 and at 0.5 alike, 15
 * without it; thirty-six mortals cannot tell those apart. 0 turns it off.
 */
export const WORK_SCENE_BARE_FLOOR: number = HELD_STORY_WORST_STEP_FLOOR;

interface ClimaxProse {
  readonly id: string;
  readonly name: string;
  readonly reach: UnifiedActionTemplate['reach'];
  readonly secondReach: UnifiedActionTemplate['reach'];
  readonly crudType: UnifiedActionTemplate['crudType'];
  readonly motivation: UnifiedActionTemplate['motivations'][number];
  /** The stakes line on the veil: no tokens (the validator forbids them). */
  readonly stakes: { goal: string; risk: string; won: string; lost: string };
  /** The same outcome with the work named, for chronicles and the ending. */
  readonly told: { won: string; lost: string };
  readonly description: string;
  readonly approach: { purpose: string; text: string; won: string; lost: string; tags: readonly DealContextTag[] };
  readonly deciding: { purpose: string; text: string; won: string; lost: string; tags: readonly DealContextTag[] };
  readonly ending: { won: string; lost: string };
}

export type SeedSceneProse = ClimaxProse;

/** Build a two-step, seed-only scene (also used by `enemy-returns.ts`). */
export function climax(p: ClimaxProse): UnifiedActionTemplate {
  return {
    id: p.id,
    stakes: p.stakes,
    drawable: false,
    aboutElsewhere: true,
    name: p.name,
    description: p.description,
    rarityTier: 2,
    intrinsicTier: 'shaping',
    reach: p.reach,
    crudType: p.crudType,
    scale: 'local',
    apCost: 1,
    actorAffinities: ['individual'],
    motivations: [p.motivation],
    steps: [
      {
        reach: p.reach,
        duration: { min: 1, max: 2 },
        difficulty: CLIMAX_APPROACH_DIFFICULTY,
        ...(WORK_SCENE_BARE_FLOOR > 0 ? { bareFloor: WORK_SCENE_BARE_FLOOR } : {}),
        failBehavior: 'continue_weakened',
        onSuccess: [],
        onFailure: [],
        purposeLine: p.approach.purpose,
        narrativeTemplate: p.approach.text,
        successAfterimage: p.approach.won,
        failureAfterimage: p.approach.lost,
        deal: { count: 3, tags: [...p.approach.tags] },
      },
      {
        reach: p.secondReach,
        duration: { min: 1, max: 2 },
        difficulty: CLIMAX_DECIDING_DIFFICULTY,
        ...(WORK_SCENE_BARE_FLOOR > 0 ? { bareFloor: WORK_SCENE_BARE_FLOOR } : {}),
        failBehavior: 'fail_action',
        onSuccess: [],
        onFailure: [],
        purposeLine: p.deciding.purpose,
        narrativeTemplate: p.deciding.text,
        successAfterimage: p.deciding.won,
        failureAfterimage: p.deciding.lost,
        deal: { count: 3, tags: [...p.deciding.tags] },
      },
    ],
    narrativeTemplates: {
      initiation: p.description,
      success: `{actor} ${p.told.won}.`,
      failure: `{actor} ${p.told.lost}.`,
    },
    aftermathConfig: {
      branchOnStep: 1,
      variants: {},
      fallback: {
        byOutcome: { failure: { overview: p.ending.lost, changes: [] } },
        overview: p.ending.won,
        changes: [],
      },
    },
  } as unknown as UnifiedActionTemplate;
}

export const WORK_CLIMAX_DESTROY = climax({
  id: 'work.climax.destroy',
  told: { won: 'broke {target} for good', lost: 'was thrown back from {target}' },
  name: 'The Breaking',
  reach: 'iron',
  secondReach: 'iron',
  crudType: 'delete',
  motivation: 'mercy_ruthlessness',
  stakes: {
    goal: 'break it for good',
    risk: 'be thrown back, with everyone watching',
    won: 'broke it for good',
    lost: 'was thrown back, with everyone watching',
  },
  description: 'Seasons of work have brought {actor} to {target}. One push is left, and it has to be the one that breaks it.',
  approach: {
    purpose: 'Find where {target} is weakest',
    text:
      '{actor} has been at this a long while: a word here, a blade there, a cart that never arrived. Now {target} stands in front of {actor} with nothing left between them. ' +
      'It is smaller than it looked from far off, and it is still standing. Somewhere it has a weak joint, a tired captain, a gate kept by one man. Nobody will point to it.',
    won: '{actor} found the joint: the side nobody had thought worth guarding.',
    lost: '{actor} looked too long, and {target} saw who was looking.',
    tags: ['insight', 'lore'],
  },
  deciding: {
    purpose: 'Break {target}',
    text:
      'There is no more waiting. {actor} goes in at the place chosen, and the people who came along go in behind. ' +
      'What happens in the next hour will be the only part of all this work anybody tells.',
    won: '{target} gave way all at once, the way old things do. Nobody stood up again.',
    lost: '{target} held. It held badly, and at a cost, but it held, and {actor} was the one who had to call the others back.',
    tags: ['might', 'peril'],
  },
  ending: {
    won:
      'There is less of {target} now than there was this morning, and by tomorrow there will be nothing that can be put back together. ' +
      'The people who came with {actor} do not cheer. They look at what they did for a long time, and then they go to see to their wounded.',
    lost:
      '{target} still stands, and everyone who watched knows who came at it and failed. ' +
      'The work is not over, but it will not be done the same way twice, and {actor} will have to decide whether to come back to it.',
  },
});

export const WORK_CLIMAX_SEIZE = climax({
  id: 'work.climax.seize',
  told: { won: 'took {target} from the hands that held it', lost: 'was caught with a hand on {target}' },
  name: 'The Taking',
  reach: 'shadow',
  secondReach: 'heart',
  crudType: 'update',
  motivation: 'mercy_ruthlessness',
  stakes: {
    goal: 'take it from the hands that hold it',
    risk: 'be caught with a hand on it',
    won: 'took it from the hands that held it',
    lost: 'was caught with a hand on it',
  },
  description: '{target} belongs to someone else. {actor} has spent a long while arranging for that to stop being true, and tonight it either does or it does not.',
  approach: {
    purpose: 'Get close to {target} unseen',
    text:
      'Everything has been arranged: who will be asleep, who has been paid, who has been told a story about a sick mother. ' +
      'What is left is for {actor} to walk in as if it were already done. The people who hold {target} have not been told. Some of them suspect anyway.',
    won: '{actor} walked in like someone who belonged there, and nobody asked.',
    lost: 'Somebody asked {actor} a question, and the answer came a breath too late.',
    tags: ['shadow', 'presence'],
  },
  deciding: {
    purpose: 'Make {target} answer to {actor}',
    text:
      'Holding a thing is easy. Making the people around it accept who holds it now is the work. ' +
      '{actor} has to say it out loud, in front of the ones who held {target} yesterday, and make it stick.',
    won: 'They looked at each other, and then at {actor}, and nobody spoke against it.',
    lost: 'One of them laughed. Then the others did, and {actor} had to leave without {target}.',
    tags: ['presence', 'shadow'],
  },
  ending: {
    won:
      '{target} answers to {actor} now. The ones who held it before have not gone far; they are counting what they lost, and some of them are counting who took it. ' +
      'For tonight, the keys are on {actor}\'s belt.',
    lost:
      '{target} stays where it was, and the hands that hold it hold it tighter. Everyone involved knows a name now. ' +
      'The work stalls, and {actor} will have to find another way in, or let it go.',
  },
});

export const WORK_CLIMAX_CLAIM = climax({
  id: 'work.climax.claim',
  told: { won: 'had {target} recognised as theirs', lost: 'had the claim on {target} laughed out of the room' },
  name: 'The Claim Made Good',
  reach: 'heart',
  secondReach: 'gold',
  crudType: 'update',
  motivation: 'mercy_ruthlessness',
  stakes: {
    goal: 'have the claim recognised',
    risk: 'have the claim laughed out of the room',
    won: 'had the claim recognised',
    lost: 'had the claim laughed out of the room',
  },
  description: 'Nobody holds {target}, or nobody holds it well. {actor} has been making a case for a season. Now the people who matter have to hear it.',
  approach: {
    purpose: 'Gather the people who will vouch',
    text:
      'A claim on {target} is only as good as the people who will stand next to it. {actor} has spent a long while being useful to the right ones, and now it is time to ask them to say so in public. ' +
      'Some of them will. Some of them have been offered something better by somebody else.',
    won: 'Enough of them came, and they stood where they could be seen.',
    lost: 'Fewer came than promised, and the empty places were noticed.',
    tags: ['presence', 'lore'],
  },
  deciding: {
    purpose: 'Make the claim on {target}',
    text:
      'The case is made in front of everyone: what {actor} has done for {target}, what it would be without {actor}, why nobody else should have it. ' +
      'It is not a speech anyone will remember. It only has to be the one nobody answers.',
    won: 'Nobody answered it. The silence went on long enough to become agreement.',
    lost: 'Somebody answered it, calmly, with a better claim, and the room turned to listen.',
    tags: ['presence', 'social'],
  },
  ending: {
    won:
      '{target} is {actor}\'s now, in the way that matters: people say so without being asked. ' +
      'It comes with the work of keeping it, and with the people who wanted it and did not get it.',
    lost:
      'The claim on {target} was heard and set aside. It can be made again, but not soon, and not by someone everyone has just watched lose it.',
  },
});

export const WORK_CLIMAX_LOWER = climax({
  id: 'work.climax.lower',
  told: { won: 'brought {target} low without being seen to do it', lost: 'was seen with a hand in the ruin of {target}' },
  name: 'The Bringing Low',
  reach: 'shadow',
  secondReach: 'gold',
  crudType: 'update',
  motivation: 'mercy_ruthlessness',
  stakes: {
    goal: 'bring it low without being seen to do it',
    risk: 'be seen with a hand in the ruin',
    won: 'brought it low without being seen to do it',
    lost: 'was seen with a hand in the ruin',
  },
  description: '{actor} has been loosening {target} for a long while, one thread at a time. One pull is left.',
  approach: {
    purpose: 'Find the last thread holding {target}',
    text:
      'It is rarely one thing that keeps something like {target} standing. It is a debt somebody forgot to call in, a friend who still answers letters, a road that still has traffic on it. ' +
      '{actor} has cut most of them. The last one is the hardest to find, because whoever keeps it does not know it matters.',
    won: '{actor} found it: one person, one habit, one reason things still hold.',
    lost: '{actor} pulled the wrong thread, and someone noticed it go.',
    tags: ['shadow', 'lore'],
  },
  deciding: {
    purpose: 'Pull it',
    text:
      'Done right, nobody will be able to say what happened to {target}, only that it was not what it had been. ' +
      'Done wrong, everybody will know whose hand it was.',
    won: 'It went quietly. By the time anyone looked, {target} was already less than it had been.',
    lost: 'It went loudly, and the first question anybody asked had {actor}\'s name in it.',
    tags: ['shadow', 'social'],
  },
  ending: {
    won:
      '{target} is smaller now, and still telling itself it is not. ' +
      'Nobody can point to the day it happened. {actor} can, and says nothing.',
    lost:
      '{target} is hurt but standing, and it knows who hurt it. ' +
      'The work halts, and the next move belongs to the ones {actor} tried to bring low.',
  },
});

export const WORK_CLIMAX_OBSERVE = climax({
  id: 'work.climax.observe',
  told: { won: 'learned the truth of {target} at last', lost: 'came too close to {target} and was seen first' },
  name: 'The Trail Ends',
  reach: 'eye',
  secondReach: 'iron',
  crudType: 'read',
  motivation: 'mercy_ruthlessness',
  stakes: {
    goal: 'learn the truth of it at last',
    risk: 'come too close and be seen first',
    won: 'learned the truth of it at last',
    lost: 'came too close and was seen first',
  },
  description: '{actor} has followed the signs of {target} for a long while: tracks, rumours, a thing left behind. The trail ends here.',
  approach: {
    purpose: 'Read the last of the trail',
    text:
      'The signs of {target} have got fresher every day: a broken branch with sap still wet on it, a word from a ferryman, a smell. ' +
      '{actor} knows that the last part of a trail is where people make their mistakes, because they want it to be over.',
    won: '{actor} slowed down when every part of the body said to hurry, and saw it in time.',
    lost: '{actor} hurried the last stretch, and the trail went cold for an hour that mattered.',
    tags: ['insight', 'wild'],
  },
  deciding: {
    purpose: 'Face {target}',
    text:
      'And then there it is. {target}, close enough to touch, or close enough to be touched by. ' +
      'Everything {actor} has heard about it was true and also not enough.',
    won: '{actor} stood still and looked, and {target} gave up what it was.',
    lost: '{target} looked back first, and {actor} learned what it is like to be the one followed.',
    tags: ['peril', 'insight'],
  },
  ending: {
    won:
      '{actor} knows {target} now: its ways, its hours, where it is weak. That knowing is worth more than the long trail cost. ' +
      'What to do with it is the next question.',
    lost:
      '{actor} came back with less than went out: a scare, a scrape, and the knowledge that {target} knows the face that follows it. ' +
      'The trail is still there. It will be harder to walk.',
  },
});

export const WORK_CLIMAX_CREATE = climax({
  id: 'work.climax.create',
  told: { won: 'saw the new work at {target} stand on its own', lost: 'watched the new work at {target} fail on its first day' },
  name: 'The Raising',
  reach: 'stone',
  secondReach: 'heart',
  crudType: 'create',
  motivation: 'mercy_ruthlessness',
  stakes: {
    goal: 'see the new work stand on its own',
    risk: 'watch the new work fail on its first day',
    won: 'saw the new work stand on its own',
    lost: 'watched the new work fail on its first day',
  },
  description: '{actor} has been building something new at {target} out of very little. Today it has to stand without {actor} holding it up.',
  approach: {
    purpose: 'Finish what still needs finishing',
    text:
      'At {target} there is always one more thing: a beam that is not quite true, a promise not yet kept to the people who came, a name nobody has agreed on. ' +
      '{actor} goes round it all one last time, knowing that something will be missed.',
    won: 'Something was missed, but not anything that mattered.',
    lost: 'The thing that was missed was the one that mattered, and it showed.',
    tags: ['craft', 'labor'],
  },
  deciding: {
    purpose: 'Let it stand',
    text:
      'The people who will keep it going are all here, the ones from {target} and the ones who came for the work. They are looking at {actor}, and then, slowly, at each other. ' +
      'Whatever this is going to be, it starts being it now, without being told.',
    won: 'Somebody took a step forward without being asked, and then everybody did. It was theirs.',
    lost: 'Nobody moved. They were waiting to be told, and the new work could not stand on a waiting crowd.',
    tags: ['presence', 'craft'],
  },
  ending: {
    won:
      'The new work at {target} stands, and it will go on standing after {actor} has gone somewhere else. ' +
      'That was the point. It is still strange to watch.',
    lost:
      'The new work at {target} is not finished, and everyone who came to see it finished went home and said so. ' +
      'It can still be finished. It will take longer than anyone has patience for.',
  },
});


export const WORK_CLIMAX_SEIZE_NIGHT_ROAD = climax({
  id: 'work.climax.seize.night_road',
  told: { won: 'had {target} change hands before morning', lost: 'was still bargaining for {target} when the sun came up' },
  name: 'The Night It Changed Hands',
  reach: 'heart',
  secondReach: 'shadow',
  crudType: 'update',
  motivation: 'mercy_ruthlessness',
  stakes: {
    goal: 'have it change hands before morning',
    risk: 'still be bargaining when the sun comes up',
    won: 'had it change hands before morning',
    lost: 'was still bargaining when the sun came up',
  },
  description: 'This time {actor} has not come to steal {target}. The people who hold it have been offered a way to give it up, and tonight they decide.',
  approach: {
    purpose: 'Sit down with the ones who hold {target}',
    text:
      'The table is in a back room, because nobody who holds {target} wants to be seen at it. There are four of them and one of {actor}, and a jug nobody is drinking from. ' +
      'Every one of them has already been spoken to alone. Each of them thinks the others are the ones who need persuading.',
    won: 'By the second hour they had stopped arguing with {actor} and started arguing with each other, which is how these things go.',
    lost: 'The oldest of them asked who else {actor} had spoken to, and the table went quiet in the wrong way.',
    tags: ['social', 'presence'],
  },
  deciding: {
    purpose: 'Get the last of them to give way',
    text:
      'Three have agreed. The fourth has not, and without the fourth it is not a bargain, it is a quarrel. ' +
      'The fourth has a reason, and {actor} has until the candle burns down to find out what it is.',
    won: 'It was a small thing in the end, a debt and a name, and {actor} paid it. The fourth put a hand on the table, and {target} changed hands.',
    lost: 'The fourth stood up before the candle was out. The others looked at {actor}, and then they stood up too.',
    tags: ['shadow', 'social'],
  },
  ending: {
    won:
      'By morning {target} answers to {actor}, and nobody had to be hurt for it. The four who gave it up will tell four different stories about why. ' +
      'One of them is already sorry.',
    lost:
      'The sun came up on a bargain nobody made. {target} stays where it was, and four people now know exactly what {actor} wanted and what {actor} offered for it.',
  },
});

export const WORK_CLIMAX_CREATE_FIRST_WINTER = climax({
  id: 'work.climax.create.first_winter',
  told: { won: 'carried the new work at {target} through its first winter', lost: 'watched the new work at {target} come apart in the first frost' },
  name: 'The First Winter',
  reach: 'stone',
  secondReach: 'heart',
  crudType: 'create',
  motivation: 'mercy_ruthlessness',
  stakes: {
    goal: 'carry the new work through its first winter',
    risk: 'watch the new work come apart in the first frost',
    won: 'carried the new work through its first winter',
    lost: 'watched the new work come apart in the first frost',
  },
  description: 'What {actor} built at {target} is new, and new things are tested by the first hard season. That season has come early.',
  approach: {
    purpose: 'Find what will not last the cold',
    text:
      'The frost came to {target} three weeks before anybody said it would. Wood that was green when it went up is splitting. Stores that looked like plenty in autumn look like a month now. ' +
      'The people who came for the work are watching {actor} to see whether this was a mistake.',
    won: '{actor} walked every wall and counted every sack, and wrote down the three things that would fail first.',
    lost: '{actor} counted the sacks and not the walls, and a roof went in the night.',
    tags: ['craft', 'labor'],
  },
  deciding: {
    purpose: 'Hold the people to it',
    text:
      'A new thing does not fail when the roof goes. It fails when the people inside decide to leave. ' +
      'Some of them are packing already, quietly, not looking at anyone. {actor} has one evening to give them a reason to unpack.',
    won: 'Nobody left. Somebody started a fire in the middle of the yard, and everybody sat round it, and it was decided without anyone saying so.',
    lost: 'Two families left at first light. Then a third. The ones who stayed did not look at {actor} when they passed.',
    tags: ['presence', 'social'],
  },
  ending: {
    won:
      'The new work at {target} came through its first winter thinner and tougher. The people who stayed will tell their children they were there for it. ' +
      '{actor} was too.',
    lost:
      'The new work at {target} is half-empty by spring. It can be filled again, but the people who left will tell everyone why they left.',
  },
});

export const WORK_CLIMAXES: readonly UnifiedActionTemplate[] = [
  WORK_CLIMAX_DESTROY,
  WORK_CLIMAX_SEIZE,
  WORK_CLIMAX_CLAIM,
  WORK_CLIMAX_LOWER,
  WORK_CLIMAX_OBSERVE,
  WORK_CLIMAX_CREATE,
  WORK_CLIMAX_SEIZE_NIGHT_ROAD,
  WORK_CLIMAX_CREATE_FIRST_WINTER,
];
