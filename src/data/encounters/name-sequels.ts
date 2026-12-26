/**
 * What the reputation scenes set going, coming back (2026-12-26).
 *
 * Eight of the scenes that call a mortal by a name used to end on a line such as "The
 * grain-sellers have stopped paying rent" and then draw any errand to stand under it. Each
 * of these is the scene that line promised: it opens on what the player chose, and the
 * people of the first scene come back with it.
 *
 * **Seed-only** (`drawable: false`), planted by the reaction that keeps the thread, with
 * `inheritContext`, so the merchant who returns is the merchant who was helped. Each scene
 * fires where the mortal stands, so the visitors have travelled and the prose never names
 * the place. The planters import only the ids below.
 */

import type { EncounterSupportActorSpec } from '../../types/encounter';
import type { ReputationTallyKey } from '../../types/agent';
import type { ReachDomain } from '../../types/traits';
import type {
  DealContextTag, EncounterAftermathChange, EncounterAftermathReactionEffect, StepNudge, UnifiedActionTemplate,
} from '../../types/unifiedAction';

export const UNPAID_RENT_ID = 'sequel.name.the_unpaid_rent';
export const BURNED_HAND_ID = 'sequel.name.the_burned_hand';
export const EVERY_DEBT_BUT_ONE_ID = 'sequel.name.every_debt_but_one';
export const THE_OTHER_SHOULDER_ID = 'sequel.name.the_other_shoulder';
export const THE_KITCHEN_BOOK_ID = 'sequel.name.the_kitchen_book';
export const THE_STOPPED_RIVER_ID = 'sequel.name.the_stopped_river';
export const SOMEBODY_KNOCKS_ID = 'sequel.name.somebody_knocks';
export const SALT_FISH_ID = 'sequel.name.salt_fish';

/** Between a coin's toss and hard: the mortal has met these people before. */
const NAME_SEQUEL_DIFFICULTY = 0.5;
/** Fighting somebody who has spent two months preparing for exactly this mortal. */
const OTHER_SHOULDER_DIFFICULTY = 0.58;
/** Stopping a war that has already been sent for. */
const SOMEBODY_KNOCKS_DIFFICULTY = 0.55;
/** How much the visit moves a returning person's regard for the mortal. */
const RETURN_TRUST_GAIN = 0.15;
const RETURN_TRUST_LOSS = -0.2;
/** A won or lost follow-up is told as loudly as the scene it follows. */
const RETURN_EVENT_SIGNIFICANCE = 0.6;
const RETURN_MARK_SEVERITY = 0.5;
const SMALL_NUDGE = { essenceCost: 1, forecastDelta: 0.08 } as const;
const LARGE_NUDGE = { essenceCost: 2, forecastDelta: 0.12 } as const;

// ─── Cast: the planters' own keys, so the same people come back ─────────────────

type CastDetails = Pick<EncounterSupportActorSpec, 'key' | 'reuseNpcRoles' | 'supportRole' | 'spawnNpcRole' | 'spawnName'>;

function returning(details: CastDetails): EncounterSupportActorSpec {
  return { kind: 'actor', delivery: 'lazy-materialize-on-trigger', persistence: 'must-persist', ...details };
}

const elder = returning({
  key: 'elder', reuseNpcRoles: ['elder', 'mayor', 'arbitrator', 'judge'],
  supportRole: 'settlement elder', spawnNpcRole: 'elder', spawnName: 'the Elder',
});
const merchant = returning({
  key: 'merchant', reuseNpcRoles: ['merchant', 'trader', 'guild-member', 'civilian'],
  supportRole: 'merchant', spawnNpcRole: 'merchant', spawnName: 'the Merchant',
});
const contender = returning({
  key: 'contender', reuseNpcRoles: ['guard', 'mercenary', 'soldier', 'civilian'],
  supportRole: 'challenger', spawnNpcRole: 'civilian', spawnName: 'the Contender',
});
const sage = returning({
  key: 'sage', reuseNpcRoles: ['scholar', 'mage', 'sage', 'arcanist', 'lorekeeper'],
  supportRole: 'mage-scholar', spawnNpcRole: 'scholar', spawnName: 'the Sage',
});
const warlord = returning({
  key: 'warlord', reuseNpcRoles: ['warlord', 'captain', 'commander', 'mercenary'],
  supportRole: 'warlord', spawnNpcRole: 'mercenary', spawnName: 'the Warlord',
});

// ─── The shape all eight share ──────────────────────────────────────────────────

interface Ending {
  readonly overview: string;
  /** What is now said of the mortal, or known about {them}. */
  readonly row: { readonly title: string; readonly detail: string };
  /** The line the Chronicle keeps. */
  readonly message: string;
  readonly tallies: ReadonlyArray<readonly [ReputationTallyKey, number]>;
}

interface NameSequel {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly reach: ReachDomain;
  readonly motivations: UnifiedActionTemplate['motivations'];
  readonly cast?: EncounterSupportActorSpec;
  readonly difficulty?: number;
  readonly dealTags: readonly DealContextTag[];
  readonly purposeLine: string;
  readonly stakes: UnifiedActionTemplate['stakes'];
  readonly opening: string;
  readonly held: string;
  readonly slipped: string;
  readonly nudges: readonly [StepNudge, StepNudge];
  readonly won: Ending;
  readonly lost: Ending & {
    /** What somebody now holds against the mortal, and the scenes it can surface in. */
    readonly mark: { readonly label: string; readonly revealFamilies: readonly string[] };
  };
}

function endingEffects(ending: Ending, cast: EncounterSupportActorSpec | undefined, trust: number): EncounterAftermathReactionEffect[] {
  return [
    ...(cast ? [{ kind: 'bond_change' as const, withAgentId: `$cast:${cast.key}`, sentimentDelta: trust, trustDelta: trust }] : []),
    ...ending.tallies.map(([key, delta]) => ({ kind: 'reputation_tally' as const, key, delta })),
    { kind: 'recent_event' as const, eventType: 'narrative' as const, message: ending.message, significance: RETURN_EVENT_SIGNIFICANCE },
  ];
}

/** Links whoever a row names, the mortal or the returning person, to their page. */
function namedIn(detail: string, cast: EncounterSupportActorSpec | undefined) {
  const named = [
    { text: '{actor}', entityId: '$actor', visualKind: 'agent' as const },
    ...(cast ? [{ text: `{cast:${cast.key}}`, entityId: `$cast:${cast.key}`, visualKind: 'agent' as const }] : []),
  ];
  return named.filter(ref => detail.includes(ref.text));
}

function nameSequel(scene: NameSequel): UnifiedActionTemplate {
  const wonRow: EncounterAftermathChange = {
    id: `${scene.id}_won`, kind: 'reputation', polarity: 'gain', ...scene.won.row,
    stateNoun: { text: 'reputation', tooltipId: 'ui.reputation_with' },
    concepts: namedIn(scene.won.row.detail, scene.cast),
  };
  const lostRow: EncounterAftermathChange = {
    id: `${scene.id}_lost`, kind: 'future_hook', polarity: 'loss', ...scene.lost.row,
    stateNoun: { text: 'hidden mark', tooltipId: 'ui.hidden_mark' },
    concepts: namedIn(scene.lost.row.detail, scene.cast),
  };
  return {
    id: scene.id,
    stakes: scene.stakes,
    drawable: false,
    aboutElsewhere: true,
    name: scene.name,
    description: scene.description,
    rarityTier: 2,
    intrinsicTier: 'shaping',
    reach: scene.reach,
    crudType: 'update',
    scale: 'local',
    apCost: 1,
    actorAffinities: ['individual'],
    motivations: scene.motivations,
    supportBundle: scene.cast ? [scene.cast] : [],
    steps: [{
      reach: scene.reach,
      duration: { min: 1, max: 2 },
      difficulty: scene.difficulty ?? NAME_SEQUEL_DIFFICULTY,
      failBehavior: 'fail_action',
      onSuccess: [],
      onFailure: [],
      purposeLine: scene.purposeLine,
      narrativeTemplate: scene.opening,
      successAfterimage: scene.held,
      failureAfterimage: scene.slipped,
      deal: { count: 3, tags: scene.dealTags },
      nudges: scene.nudges,
      successMetadata: { effects: endingEffects(scene.won, scene.cast, RETURN_TRUST_GAIN) },
      failureMetadata: {
        effects: [
          ...endingEffects(scene.lost, scene.cast, RETURN_TRUST_LOSS),
          { kind: 'hidden_mark', category: 'debt', severity: RETURN_MARK_SEVERITY, ...scene.lost.mark },
        ],
      },
    }],
    narrativeTemplates: {
      initiation: scene.description,
      success: scene.won.message,
      failure: scene.lost.message,
    },
    aftermathConfig: {
      branchOnStep: 0,
      variants: {},
      fallback: {
        overview: scene.won.overview,
        changes: [wonRow],
        byOutcome: { failure: { overview: scene.lost.overview, changes: [lostRow] } },
      },
    },
  };
}

// ─── The Stone's Judgement: the ruling for the old deed ─────────────────────────

export const THE_UNPAID_RENT = nameSequel({
  id: UNPAID_RENT_ID,
  name: 'The Unpaid Rent',
  description: 'The grain-sellers have paid no rent on the granary field. The elder has brought {name} the ruling to look at again.',
  reach: 'stone',
  motivations: ['courage_prudence', 'mercy_ruthlessness'],
  cast: elder,
  dealTags: ['social', 'insight'],
  purposeLine: 'Make the ruling hold',
  stakes: {
    goal: 'get the rent paid before the granary is locked',
    risk: 'a hungry town, and a ruling nobody obeys',
    won: 'got the rent paid, and the granary stayed open',
    lost: 'could not make the ruling hold',
  },
  opening:
    '{cast:elder} had walked for two days with the town ledger wrapped in an oilcloth. It was opened on the nearest flat thing, at the page with {actor}\'s name on it.\n\n' +
    'One sack in twenty, the ruling said. No sack had come. The grain-sellers had written a letter instead: the deed spoke of soil, and their granary stood on stone, so they owed nothing for it.\n\n' +
    '"The grandmother hasn\'t written anything," the elder said. "She has bought a lock." If she shut the granary, the town would go hungry. If she did not, nobody there would obey a ruling again. ' +
    '"It was your ruling. Tell me what to do with it."',
  held: '{actor} read the grain-sellers\' letter twice and asked for a pen.',
  slipped: '{actor} explained the ruling for an hour. At the end of it the elder asked again what to do.',
  nudges: [
    {
      id: 'unpaid_rent.signed_as_tenants', name: 'The Small Print', sphere: 'mind', ...SMALL_NUDGE, imageTag: 'generic.focus',
      effectLine: 'Draw {actor}\'s eye to the bottom of the letter. The grain-sellers signed it as "tenants of the field".',
      bandProse: {
        success: '{actor} put a finger on one word at the bottom of the letter. The elder read it and began to smile.',
        failure: '{actor} saw the word, and the elder said that the grain-sellers would only write another letter.',
      },
    },
    {
      id: 'unpaid_rent.early_frost', name: 'Early Frost', sphere: 'entropy', ...LARGE_NUDGE, imageTag: 'generic.decay',
      effectLine: 'Send one cold night over the valley. People with full sacks begin to think about roofs, and who owns them.',
      bandProse: {
        success: 'Word came that there had been frost on the fields. The grain-sellers would want their roof more than their argument.',
        failure: 'Word came of frost on the fields. The grandmother had taken it as a sign to buy a second lock.',
      },
    },
  ],
  won: {
    overview:
      '{actor} wrote one line under the first. Tenants who do not pay have until the next market day to take their building with them.\n\n' +
      'The first sack came on a handcart, pushed by the youngest of the grain-sellers, who had drawn the short straw. The grandmother weighed it. It was two handfuls over, and she gave two handfuls back.\n\n' +
      'The lock is still in its paper. She keeps it on the shelf beside the deed, where visitors can see it.',
    row: { title: 'One Sack in Twenty', detail: 'The rent on the granary field is paid. Towns nearby have heard that {actor}\'s rulings get obeyed.' },
    message: 'The grain-sellers have begun to pay rent on the granary field, as {actor} ruled.',
    tallies: [['stone.positive', 1]],
  },
  lost: {
    overview:
      'The grandmother used her lock. For nine days there was a full granary in the middle of a hungry town, and on the tenth somebody came with an axe.\n\n' +
      'The grain-sellers mended the door and kept the key. The deed is still good. Nobody has asked to see it since. The slab in the square has market stalls on it again, and the elder goes round by the other street.',
    row: { title: 'A Ruling Nobody Kept', detail: 'The granary was broken open with an axe. The town remembers whose ruling came first, and that {actor} could not mend it.' },
    message: 'The granary was broken open by the town it fed. The ruling on the field was {actor}\'s.',
    tallies: [['stone.positive', -1]],
    mark: { label: 'Gave a ruling on a granary that ended with an axe', revealFamilies: ['stone.legacy', 'settlement', 'conflict'] },
  },
});

// ─── The Blinded Oracle: the prophecy kept quiet ────────────────────────────────

export const THE_BURNED_HAND = nameSequel({
  id: BURNED_HAND_ID,
  name: 'The Burned Hand',
  description: 'The second thing in the seer\'s prophecy has come true. A man with a burned hand is asking {name} for shelter.',
  reach: 'shadow',
  motivations: ['mercy_ruthlessness', 'revelation_discretion'],
  dealTags: ['social', 'shadow'],
  purposeLine: 'Hide him until morning',
  stakes: {
    goal: 'hide the man until the Lamplit Order has gone by',
    risk: 'the order finds him, and learns who hid him',
    won: 'hid the man with the burned hand, and got the list',
    lost: 'lost the man with the burned hand to the order',
  },
  opening:
    'First the water would turn bitter, the blind seer had said. Then a man with a burned hand would ask {actor} for shelter. The water had turned.\n\n' +
    'He came after dark, with his right hand wrapped in a wet shirt, and he asked before he had his breath back. "Only until morning. I can sleep standing up."\n\n' +
    'He had been one of the Lamplit Order. He had held the lamp when they put the seer\'s eyes out. That was a year of bad nights ago. This week he had pulled the order\'s list of names out of the fire they keep it by, and the list was inside his coat. ' +
    'Two riders with lanterns were an hour behind him.',
  held: '{actor} moved the woodpile, and the man got in behind it without being asked.',
  slipped: '{actor} stood in the doorway a little too long, thinking about the lamp.',
  nudges: [
    {
      id: 'burned_hand.fog_on_the_road', name: 'Fog on the Road', sphere: 'darkness', ...SMALL_NUDGE, imageTag: 'generic.dark',
      effectLine: 'Lay a fog on the road. Two men with lanterns will see two lanterns and nothing else.',
      bandProse: {
        success: 'The riders came through the fog at a walk, arguing about whether they had passed the turning.',
        failure: 'The fog slowed the riders so much that they got down and looked at the ground, where there were footprints.',
      },
    },
    {
      id: 'burned_hand.steady_breath', name: 'A Quiet Hour', sphere: 'spirit', ...LARGE_NUDGE, imageTag: 'generic.ward',
      effectLine: 'Take the pain out of his hand for one hour. A man in that much pain cannot keep silent.',
      bandProse: {
        success: 'Behind the woodpile the man stopped shaking. He looked at his hand as if it were somebody else\'s.',
        failure: 'The pain went out of the hand, and the man fell asleep at once. He snored.',
      },
    },
  ],
  won: {
    overview:
      'The riders drank a cup of water each, thanked {actor} for it, and rode on. They had looked at everything except the woodpile, which was in plain sight.\n\n' +
      'In the morning the man left the list on the table. It had thirty-one names on it. Eight were crossed out, and the ninth was the seer\'s. The others can now be warned. ' +
      'He asked {actor} to tell the seer that he was sorry, and then he asked {actor} not to. The third thing in the prophecy was a door.',
    row: { title: 'Twenty-Two Warnings', detail: 'The people on the order\'s list are being told to move house. They are told that {actor} sent the warning.' },
    message: '{actor} hid a man who had left the Lamplit Order, and has the list of everyone the order meant to blind.',
    tallies: [['shadow.positive', 1], ['heart.positive', 1]],
  },
  lost: {
    overview:
      'They found him in the time it takes to drink a cup of water. He did not say who had let him in. He did not have to, since he was behind {actor}\'s woodpile.\n\n' +
      'One of the riders apologized for the trouble. He put the list back inside his own coat and patted it. "You will be wanting to know if you\'re on here," he said, and got on his horse.',
    row: { title: 'The One Who Apologized', detail: 'The Lamplit Order has its list back, and knows that {actor} hid the man who took it.' },
    message: 'The Lamplit Order found the man with the burned hand under {actor}\'s roof, and took him away.',
    tallies: [['shadow.positive', -1]],
    mark: { label: 'Hid a man from the Lamplit Order', revealFamilies: ['shadow', 'veil', 'eye'] },
  },
});

// ─── The Merchant's Favor: the good word at the guildhall ───────────────────────

export const EVERY_DEBT_BUT_ONE = nameSequel({
  id: EVERY_DEBT_BUT_ONE_ID,
  name: 'Every Debt but One',
  description: 'The merchant {name} once spoke for is rich, and has come to pay the last debt. There is another trader about to be struck off.',
  reach: 'gold',
  motivations: ['mercy_ruthlessness', 'loyalty_ambition'],
  cast: merchant,
  dealTags: ['social', 'insight'],
  purposeLine: 'Turn down the purse',
  stakes: {
    goal: 'get the merchant to speak for somebody else',
    risk: 'a paid debt, and a ruined trader',
    won: 'had the favor passed on to another trader',
    lost: 'was paid off, and the other trader was ruined',
  },
  opening:
    '{cast:merchant} came in a carriage. The purse that went down on the table was full this time, and there was no button in it.\n\n' +
    '"That is every debt but one," the merchant said. "I would like to be done." It was more than one word in one room had ever been worth, and it was put down a little too quickly.\n\n' +
    'The merchant has a chair on the guild\'s committee now. On the last day of the month the committee will strike off a salt trader called Ilse Marrow. She was robbed at the same bend in the road, and she has asked four people to say her name. ' +
    'Her warehouse is next to the merchant\'s, and it will be cheap.',
  held: '{actor} did not touch the purse. "Who is speaking for the salt trader?" {they} asked.',
  slipped: '{actor} picked up the purse to feel the weight, and the merchant\'s shoulders came down.',
  nudges: [
    {
      id: 'every_debt.the_button', name: 'A Loose Button', sphere: 'matter', ...SMALL_NUDGE, imageTag: 'generic.matter',
      effectLine: 'Let a thread give way on the merchant\'s fine coat. The last button that fell on a table between these two meant something.',
      bandProse: {
        success: 'A button dropped off the fine coat and rolled across the table. The merchant watched it all the way.',
        failure: 'A button dropped off the fine coat. The merchant had it picked up by a servant.',
      },
    },
    {
      id: 'every_debt.the_empty_purse', name: 'The Empty Purse', sphere: 'time', ...LARGE_NUDGE, imageTag: 'generic.memory',
      effectLine: 'Bring back the day in the guildhall, for one breath: the smell of the bench and what it was like to wait on it.',
      bandProse: {
        success: 'The merchant stopped in the middle of a sentence and sat down like somebody who has been told to wait.',
        failure: 'The merchant remembered it exactly, and pushed the purse further across the table.',
      },
    },
  ],
  won: {
    overview:
      'The merchant took the purse back and was angry about it for two days.\n\n' +
      'On the last day of the month a chair scraped in the committee room, and somebody said Ilse Marrow\'s name. She was written down as robbed. ' +
      'She has sent {actor} a small bag of very good salt. The merchant has sent a note that says "We are not even", and seems pleased.',
    row: { title: 'Say Somebody Else\'s Name', detail: 'Two traders are still in business because of {actor}, and the second one was helped by the first.' },
    message: '{actor} would not take a merchant\'s purse, and had the favor passed on to a ruined salt trader.',
    tallies: [['gold.positive', 1], ['heart.positive', 1]],
  },
  lost: {
    overview:
      'The purse was accepted, or at least it was not given back, and the merchant left lighter in every way.\n\n' +
      'Ilse Marrow was struck off between a complaint about drains and the date of the next supper. Nobody said her name except the clerk. ' +
      'The wall between the two warehouses came down in a week. She has been told that {actor} knew, and was sitting next to a full purse at the time.',
    row: { title: 'Nobody Said Her Name', detail: 'Ilse Marrow has lost her trade, and has heard that {actor} was paid that same week.' },
    message: 'The salt trader Ilse Marrow was struck off the guild\'s books. {actor} could have said something.',
    tallies: [['gold.positive', -1]],
    mark: { label: 'Took a purse in the week Ilse Marrow was ruined', revealFamilies: ['gold', 'heart'] },
  },
});

// ─── The Renowned Duel: the bout that was fought in earnest ─────────────────────

export const THE_OTHER_SHOULDER = nameSequel({
  id: THE_OTHER_SHOULDER_ID,
  name: 'The Other Shoulder',
  description: 'The young challenger from the road has come back for a second bout, with a mended shoulder and a crowd.',
  reach: 'iron',
  motivations: ['courage_prudence', 'loyalty_ambition'],
  cast: contender,
  difficulty: OTHER_SHOULDER_DIFFICULTY,
  dealTags: ['might', 'peril'],
  purposeLine: 'Fight the second bout',
  stakes: {
    goal: 'beat somebody who has trained for this one bout',
    risk: 'lose in front of sixty people',
    won: 'won the second bout, and had to work for it',
    lost: 'lost the second bout to a former beginner',
  },
  opening:
    'The first time there had been a carter and a mule to watch. This time there were sixty people, and somebody was selling nuts.\n\n' +
    '{cast:contender} had walked in at noon with an old soldier, two wooden swords and a reputation. There had been a real bout since the last one, against a grown man, and it had been short. The left shoulder sat where it should.\n\n' +
    '"You didn\'t go easy on me," the challenger said. "So I won\'t either." The old soldier would not meet {actor}\'s eye. He had spent two months teaching one thing, and it was how {actor} fights.',
  held: '{actor} let the first blow go by and saw what the old soldier had been teaching.',
  slipped: '{actor} opened the way {they} always open{s}. The challenger was already standing there.',
  nudges: [
    {
      id: 'other_shoulder.dust', name: 'Dust in the Wind', sphere: 'chaos', ...SMALL_NUDGE, imageTag: 'generic.luck',
      effectLine: 'Raise some dust between them. Two months of practice was all done in a clean yard.',
      bandProse: {
        success: 'Dust blew across the road. The challenger blinked, and for one blow had to guess.',
        failure: 'Dust blew across the road and into the eyes of both, and the younger eyes cleared first.',
      },
    },
    {
      id: 'other_shoulder.half_a_step', name: 'Half a Step Slower', sphere: 'time', ...LARGE_NUDGE, imageTag: 'generic.time-slow',
      effectLine: 'Stretch one moment for {actor}, long enough to see where the blow is meant to land.',
      bandProse: {
        success: 'For one moment the wooden sword seemed to hang in the air, and {actor} was not under it when it came down.',
        failure: '{actor} saw the blow coming for what felt like a long time, and still could not get out of the way.',
      },
    },
  ],
  won: {
    overview:
      'It took a quarter of an hour, and at the end of it both of them were sitting down.\n\n' +
      '{actor} had won by fighting badly on purpose, in a way that nobody had thought to teach against. The old soldier laughed until he had to hold on to the fence. ' +
      'The challenger asked to be shown it again, slowly. Half the crowd stayed for that as well.',
    row: { title: 'A Quarter of an Hour', detail: '{actor} beat a fighter who had trained for nothing else. {cast:contender} is telling people how it was done.' },
    message: '{actor} won a second bout against the young challenger from the road, in front of sixty people.',
    tallies: [['iron.positive', 1]],
  },
  lost: {
    overview:
      'The stave went one way and {actor} went the other. It was a clean hit, on the left shoulder.\n\n' +
      'Nobody cheered at first. Then somebody did. The challenger held out a hand and looked frightened, like a person who has knocked down a wall and is not sure what it was holding up. ' +
      'By evening there was a song about it. {actor} is in the first verse only.',
    row: { title: 'The First Verse Only', detail: 'Sixty people saw {actor} beaten. Others who would like to be in a song have asked where {they} can be found.' },
    message: 'A young fighter with a wooden sword has beaten {actor} in the open road. There is a song.',
    tallies: [['iron.positive', -1]],
    mark: { label: 'Was beaten in the road by somebody with a wooden sword', revealFamilies: ['iron', 'conflict'] },
  },
});

// ─── The Silent Chamber: the burned book ────────────────────────────────────────

export const THE_KITCHEN_BOOK = nameSequel({
  id: THE_KITCHEN_BOOK_ID,
  name: 'The Kitchen Book',
  description: 'The closed guild is writing its burned book again from memory. One of its members has come to tell {name}.',
  reach: 'veil',
  motivations: ['revelation_discretion', 'courage_prudence'],
  dealTags: ['lore', 'insight'],
  purposeLine: 'Stop the second book',
  stakes: {
    goal: 'talk the last of the guild out of writing it again',
    risk: 'the book exists again, with mistakes in it',
    won: 'got the guild to put down the pen',
    lost: 'could not stop the book being written again',
  },
  opening:
    'She was the one who had walked all night and found ash on the stand. Her name was Teodora Quill, and she had lit a candle for whoever did it. She had not decided what kind of candle.\n\n' +
    '"There are five of us left," she told {actor}. "We each remember a part. We meet in my kitchen on market days, and we are writing it down." ' +
    'It was a book about how to put a thing out of the world, so that nobody remembers there was one. {actor} had read one page of it and burned the rest.\n\n' +
    '"We were four chairs last week," said Teodora Quill. "I own five chairs. I think I own five. I would like you to come and talk to them."',
  held: '{actor} went with her, and counted the chairs before sitting down.',
  slipped: '{actor} went with her. The others would not stop writing while {they} talked.',
  nudges: [
    {
      id: 'kitchen_book.fifth_chair', name: 'The Fifth Chair', sphere: 'spirit', ...LARGE_NUDGE, imageTag: 'generic.memory',
      effectLine: 'Give them back the memory of the fifth chair for one moment, and of who used to sit in it.',
      bandProse: {
        success: 'All of them looked at the same empty place by the stove. One of them said a name, and put her hand over her mouth.',
        failure: 'They looked at the empty place by the stove. One of them wrote down, with interest, that it had worked.',
      },
    },
    {
      id: 'kitchen_book.running_ink', name: 'Running Ink', sphere: 'matter', ...SMALL_NUDGE, imageTag: 'generic.matter',
      effectLine: 'Let the steam from the kettle get at the pages. It is hard to argue for a book while blotting it.',
      bandProse: {
        success: 'The kettle boiled over the first chapter. In the time it took to mop up, people began to talk to one another.',
        failure: 'The kettle boiled over the first chapter. They wrote it out again at once, from memory, and it was shorter.',
      },
    },
  ],
  won: {
    overview:
      'There had been five of them round that table on the first market day, and six chairs. Once somebody had said so, nobody wanted to hold the pen.\n\n' +
      'They burned it themselves this time, in the stove, a chapter each. Teodora Quill has lit a second candle, for a person whose name they have worked out begins with an H. ' +
      'They still meet on market days. They have started to write down recipes.',
    row: { title: 'Forgiven, on Market Days', detail: 'The last of the closed guild has made {actor} a place at the table. It is a real chair.' },
    message: 'The last of the closed guild has burned its own book in a kitchen stove, after a talk with {actor}.',
    tallies: [['veil.positive', 1]],
  },
  lost: {
    overview:
      'They finished it at midsummer. It is a thin book in five hands, and one of the chapters has been guessed.\n\n' +
      'Teodora Quill moved out of the house. She says that it has a room missing, and cannot say which. ' +
      'The first book was locked behind a door that opened to only a few people. This one is kept in a drawer with the spoons.',
    row: { title: 'In With the Spoons', detail: 'There is a second book, with mistakes in it, because {actor} burned the first and could not stop the next.' },
    message: 'The closed guild has written its burned book again, in a kitchen, and part of it is wrong.',
    tallies: [['veil.positive', -1]],
    mark: { label: 'Burned a good copy of a terrible book, and left a bad one', revealFamilies: ['veil', 'eye'] },
  },
});

// ─── The Veiled Consultation: the reading that was given plainly ────────────────

export const THE_STOPPED_RIVER = nameSequel({
  id: THE_STOPPED_RIVER_ID,
  name: 'The Stopped River',
  description: 'The sage\'s friend has done the water working at full strength. Three villages have lost their river, and the sage has come to {name}.',
  reach: 'veil',
  motivations: ['revelation_discretion', 'mercy_ruthlessness'],
  cast: sage,
  dealTags: ['lore', 'insight'],
  purposeLine: 'Read the working backward',
  stakes: {
    goal: 'find the way to send the river home',
    risk: 'three villages without water for good',
    won: 'sent the river back where it came from',
    lost: 'could not give three villages their river back',
  },
  opening:
    '{cast:sage} had not slept, and had brought the parchment rolled up in a boot.\n\n' +
    '"I sent my friend a copy of your reading," the sage said. "Under seal. I told him a third of the strength. He has a large valley and he used all of it."\n\n' +
    'The friend has a river now. Three villages on the other side of the hills had one until last week. There are fish lying in the bed of it, and two mill wheels that do not turn. ' +
    'The working goes one way. It would have to be read from the end to the beginning, both lines at once, by somebody who could see the thin one. The sage held out the parchment and did not look at {actor}.',
  held: '{actor} put a finger on the last word of each line and began to go left.',
  slipped: '{actor} lost the thin line halfway, and had to start again from the end.',
  nudges: [
    {
      id: 'stopped_river.thin_line', name: 'Light Through the Page', sphere: 'light', ...SMALL_NUDGE, imageTag: 'generic.light',
      effectLine: 'Put the lamp behind the parchment. The thin line was written with a different ink, and it will show.',
      bandProse: {
        success: 'With the light behind it the thin line stood out as dark as the other one, all the way to the rubbed corner.',
        failure: 'With the light behind it both lines showed, and so did the writing on the back.',
      },
    },
    {
      id: 'stopped_river.water_remembers', name: 'The Old Bed', sphere: 'life', ...LARGE_NUDGE, imageTag: 'generic.vigor',
      effectLine: 'Wake the springs in the dry bed. The river will come more easily if some of it is already there.',
      bandProse: {
        success: 'A messenger said that there was a wet patch under the first mill, and that the children were guarding it.',
        failure: 'A messenger said that the old bed was wet. It was a hand deep, and by evening the sun had taken it.',
      },
    },
  ],
  won: {
    overview:
      'It came back at night, all at once, and took a fence and a rowing boat with it. In the morning there was a river, very brown, and people standing beside it in their nightshirts.\n\n' +
      'The friend has a muddy valley and has written an angry letter. The sage has burned the parchment and the letter in the same fire, and now asks {actor} before sending anything to anybody.',
    row: { title: 'The River Came Home', detail: 'Three villages know that {actor} read the working backward. {cast:sage} knows what it took.' },
    message: 'A river that had left three villages came back in the night. {actor} had read the working backward.',
    tallies: [['veil.positive', 1], ['eye.positive', 1]],
  },
  lost: {
    overview:
      '{actor} got within four words of the beginning. The thin line had been rubbed away there, and guessing at it would have been worse than stopping.\n\n' +
      'The three villages have loaded their carts. One of the millers has taken his wheel with him, though he has nowhere to put it. ' +
      'They know there was a scholar in it, and that somebody else had explained to the scholar how it was done.',
    row: { title: 'Four Words Short', detail: 'Three villages are on the road with their mill wheels. They have begun to ask who read the page out, and it was {actor}.' },
    message: 'Three villages have been left without a river. The working that took it was read out by {actor}.',
    tallies: [['veil.positive', -1]],
    mark: { label: 'Read out the working that emptied a river', revealFamilies: ['veil', 'stone.legacy', 'settlement'] },
  },
});

// ─── Warlord's Tribute: the sword that was accepted ─────────────────────────────

export const SOMEBODY_KNOCKS = nameSequel({
  id: SOMEBODY_KNOCKS_ID,
  name: 'Somebody Knocks',
  description: 'The warlord has gone to war with the next valley and has sent for {name}, who took the sword.',
  reach: 'iron',
  motivations: ['mercy_ruthlessness', 'loyalty_ambition'],
  cast: warlord,
  difficulty: SOMEBODY_KNOCKS_DIFFICULTY,
  dealTags: ['might', 'social'],
  purposeLine: 'End it without fighting',
  stakes: {
    goal: 'settle the war before anybody draws',
    risk: 'be seen killing farmers for a warlord',
    won: 'ended the warlord\'s war over breakfast',
    lost: 'stood in the front row of the warlord\'s war',
  },
  opening:
    'Somebody knocked before it was light. {actor} had taken the sword at supper, and this was what it was for.\n\n' +
    'The next valley had stopped paying the warlord\'s toll at the bridge. {cast:warlord} had brought forty men to discuss it. ' +
    'On the other bank stood about a hundred farmers with hay forks and one good helmet, which they seemed to be taking in turns.\n\n' +
    '"Stand in front," the warlord told {actor}. "You don\'t have to do anything. They only have to see you." The farmers had seen {them}. The one who was wearing the helmet took it off and gave it to somebody younger.',
  held: '{actor} walked to the front, as {they} had been asked to. Then {they} kept walking, onto the bridge.',
  slipped: '{actor} stood in front, and somebody on the far bank threw a stone.',
  nudges: [
    {
      id: 'somebody_knocks.high_water', name: 'High Water', sphere: 'energy', ...LARGE_NUDGE, imageTag: 'generic.energy',
      effectLine: 'Bring the river up until it covers the ford. Then there is only the bridge, and it is two men wide.',
      bandProse: {
        success: 'The river came up over the ford. Forty men looked at a narrow bridge and did the sum.',
        failure: 'The river came up over the ford, and the only way across was through the farmers.',
      },
    },
    {
      id: 'somebody_knocks.smell_of_bread', name: 'The Smell of Bread', sphere: 'life', ...SMALL_NUDGE, imageTag: 'generic.warmth',
      effectLine: 'Turn the wind so that it blows from the village ovens. Nobody on either side has had breakfast.',
      bandProse: {
        success: 'The wind turned and brought the smell of bread. Somebody\'s stomach made a noise, and both banks heard it.',
        failure: 'The wind turned and brought the smell of bread. The forty men looked at the village in a new way.',
      },
    },
  ],
  won: {
    overview:
      'They settled it on the bridge, sitting down. The toll will be a cart of hay at midsummer and a cart of apples in autumn, and the warlord\'s men will mend the bridge that they charge for.\n\n' +
      'The warlord was not pleased, and then worked out how much forty men eat in a week of war, and was. {actor} still has the sword. It has not been out of the sheath.',
    row: { title: 'A Cart of Apples', detail: '{actor} stood between {cast:warlord} and a hundred farmers, and everybody went home.' },
    message: '{actor} ended the warlord\'s war with the next valley on a bridge, for a cart of hay and a cart of apples.',
    tallies: [['iron.positive', 1], ['heart.positive', 1]],
  },
  lost: {
    overview:
      'It was over before the sun was up. The farmers had never done it before.\n\n' +
      'The warlord sent {actor} a second purse, and called {them} "ours" in front of everybody. ' +
      'Seven people were carried back across the bridge. The helmet went with the last of them. The next valley pays the toll again, in coin, and the children there are told what {actor} looks like.',
    row: { title: 'What They Tell the Children', detail: 'The next valley will not forget who stood in front. {cast:warlord} means to use {actor} the same way again.' },
    message: 'The warlord beat the next valley at the bridge, with {actor} in the front row. Seven farmers are dead.',
    tallies: [['iron.negative', 1], ['heart.positive', -1]],
    mark: { label: 'Stood in the front row when the warlord took the bridge', revealFamilies: ['iron', 'conflict', 'settlement'] },
  },
});

// ─── The Unmarked Crossing: the seal on the crates ──────────────────────────────

export const SALT_FISH = nameSequel({
  id: SALT_FISH_ID,
  name: 'Salt Fish',
  description: 'A customs officer has found twelve crates of salt fish under {name}\'s seal, and has come to ask about the fish.',
  reach: 'gold',
  motivations: ['honesty_cunning', 'courage_prudence'],
  dealTags: ['social', 'shadow'],
  purposeLine: 'Get out from under',
  stakes: {
    goal: 'give the officer somebody better to arrest',
    risk: 'be charged with the whole theft',
    won: 'gave the officer the smuggler\'s road, and walked free',
    lost: 'was written down as the thief',
  },
  opening:
    'The officer was young, and she had brought a crate. She set it down in front of {actor} and turned it so that the seal was on top. It was a good clean seal.\n\n' +
    '"Salt fish," she said. "That is what it says. Can you tell me what you paid for it? By the barrel, roughly." She waited with her pen ready. {actor} had no idea what salt fish cost.\n\n' +
    'She had smelled the crate. She had also found a thread of blue silk in the straw, and she laid it on the lid. Her name was Bettany Rusk, and it was her first real case. ' +
    '"My captain wants whoever sealed it," she said. "I would rather have whoever packed it. But he will take what he gets."',
  held: '{actor} looked at the thread, and then asked what the officer would do with a barge and a tide table.',
  slipped: '{actor} named a price for salt fish. The officer wrote it down, and underlined it.',
  nudges: [
    {
      id: 'salt_fish.straw_from_upriver', name: 'A Head of Barley', sphere: 'mind', ...SMALL_NUDGE, imageTag: 'generic.focus',
      effectLine: 'Let her notice what is mixed in the straw. Barley grows on only one farm along that river, and it has a landing.',
      bandProse: {
        success: 'The officer picked something out of the straw and turned it over. "Who grows barley on a river?" she said.',
        failure: 'The officer found barley in the straw and wrote it down as fish food.',
      },
    },
    {
      id: 'salt_fish.first_case', name: 'Benefit of the Doubt', sphere: 'order', ...LARGE_NUDGE, imageTag: 'generic.oath',
      effectLine: 'Strengthen what she already believes: that the law is for catching the right person.',
      bandProse: {
        success: 'She put her pen down. "Tell it to me as if I had not started writing," she said.',
        failure: 'She thought about the law for a while. It was quite clear on the matter of seals.',
      },
    },
  ],
  won: {
    overview:
      'Officer Rusk took the smuggler\'s landing two nights later, with eight men and a borrowed dog. There were forty crates in the barn, and none of them held fish.\n\n' +
      'In her report the seal on the first twelve was "obtained from a person who has since been helpful". She came by to read that line aloud to {actor}. Then she told {them} the price of salt fish, by the barrel, in case it ever came up again.',
    row: { title: 'A Person Who Has Been Helpful', detail: 'The customs house has a landing, forty crates and a promotion to hand out, and has {actor} to thank for them.' },
    message: 'The customs house has taken a smuggler\'s landing with forty crates in it. Somebody told them where to look.',
    tallies: [['gold.positive', 1]],
  },
  lost: {
    overview:
      'The captain did not need to know who packed it. He had a seal, a name, and a price for salt fish that was wrong by a factor of nine.\n\n' +
      '{actor} was let go with a fine, since nobody could find the silk. The merchant who lost it was given a copy of the papers. ' +
      'Every customs house on the river now has a sketch of that seal pinned to the wall, and opens whatever is under it.',
    row: { title: 'Pinned to the Wall', detail: 'Every customs house on the river opens what {actor} has sealed. The smugglers have noticed, and are not grateful.' },
    message: '{actor} was fined for twelve crates of stolen silk marked as salt fish, and could not say what fish costs.',
    tallies: [['gold.negative', 1]],
    mark: { label: 'Fined over a seal on stolen silk', revealFamilies: ['gold', 'shadow'] },
  },
});

export const NAME_SEQUELS: readonly UnifiedActionTemplate[] = [
  THE_UNPAID_RENT,
  THE_BURNED_HAND,
  EVERY_DEBT_BUT_ONE,
  THE_OTHER_SHOULDER,
  THE_KITCHEN_BOOK,
  THE_STOPPED_RIVER,
  SOMEBODY_KNOCKS,
  SALT_FISH,
];
