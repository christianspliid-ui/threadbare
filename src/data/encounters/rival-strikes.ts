/**
 * Three more answers to a grudge (`#rival_strike`), so a second grudge is played and
 * not told out of sight (2026-12-09).
 *
 * Every retribution an ending plants (`shadow.rival_strike`: the executed man's family,
 * the smuggler's people, the betrayed master, a rival god who noticed) resolved to The
 * Hired Knives, the family's only member. A told story is not staged twice, so the second
 * grudge in an age was always "Out of sight, it went on". With four members the seed
 * offers one the mortal has not been told yet (`resolveSeedByQuery`).
 *
 * - `rival.strike.the_story_got_here_first` (Eye, then Heart): someone has spread the
 *   worst version of the mortal's last deed ahead of them. Find the teller, then answer it.
 * - `rival.strike.the_writ` (Stone, then Heart): a sealed complaint before the local
 *   elders, bought by the person crossed. Find its flaw, then answer at the hearing.
 * - `rival.strike.smoke_under_the_door` (Iron, then Heart): the place the mortal
 *   sleeps is set alight in the night. Get out, then get the others out.
 *
 * Seed-only (`drawable: false`). Each fires wherever the mortal stands, so the prose names
 * no place and no sender: the "Follows from" line above the scene already says who it is.
 * The prose uses no pronoun for `{name}`. Losses leave a mark the world can see: a shamed
 * name, a fine and a watch, a wound and a burned bystander.
 */

import type { UnifiedActionTemplate } from '../../types/unifiedAction';
import type { EncounterSupportActorSpec } from '../../types/encounter';
import { expandSettings } from '../settingClasses';

export const STORY_GOT_HERE_FIRST_ID = 'rival.strike.the_story_got_here_first';
export const THE_WRIT_ID = 'rival.strike.the_writ';
export const SMOKE_UNDER_THE_DOOR_ID = 'rival.strike.smoke_under_the_door';
export const THE_CARVED_PEG_ID = 'rival.strike.the_carved_peg';

/** Ticks from the fire to the morning the peg can be followed: two days. A held mortal's
 *  sequel is brought forward to her next chapter (`HELD_SEQUEL_NEXT_CHAPTER`). */
export const CARVED_PEG_DELAY_TICKS = 24;

/**
 * Where a strike can land: places with houses, a common room and elders, the same
 * settings The Hired Knives answers in. A mortal at a shrine or in the wilds is not
 * struck there; the seed waits or the strike is held back (`encounterFamilyAnswersAt`).
 */
const STRIKE_SETTINGS = expandSettings(['rural', 'urban', 'wayside']);

/** The family tag every grudge seed resolves through. */
const RIVAL_STRIKE_TAG = '#rival_strike';

/** Finding one paid storyteller in a crowd that has already heard the story. */
const STORY_FIND_DIFFICULTY = 0.4;
/** Answering a story people have already decided they like. */
const STORY_ANSWER_DIFFICULTY = 0.5;
/** Finding the false line in a complaint written by someone who does this for money. */
const WRIT_READ_DIFFICULTY = 0.45;
/** Answering elders who have been paid to listen to the other side first. */
const WRIT_HEARING_DIFFICULTY = 0.5;
/** Getting out of a burning room at night. */
const SMOKE_OUT_DIFFICULTY = 0.4;
/** Going back in for the others. */
const SMOKE_BACK_DIFFICULTY = 0.5;

/** How much a lost answer costs the mortal's standing where it happened. */
const SHAMED_REPUTATION_DELTA = -0.08;
/** How much a won answer restores it. */
const ANSWERED_REPUTATION_DELTA = 0.05;
/** How long a lost strike leans the mortal away from some kinds of work: two seasons. */
const STRIKE_COMPULSION_TICKS = 180;
/** Trust moved with the local who stood with the mortal, won or lost. */
const LOCAL_TRUST_GAIN = 0.15;
const LOCAL_TRUST_LOSS = -0.15;

/** The line above The Carved Peg when it comes: what the fire left. */
const PEG_SEED_LABEL = 'The peg that wedged the door on the night of the fire was carved for the job.';

/** One local person at the mortal's feet who is caught up in the strike. */
const neighbour: EncounterSupportActorSpec = {
  kind: 'actor', key: 'neighbour', delivery: 'lazy-materialize-on-trigger', persistence: 'must-persist',
  reuseNpcRoles: ['innkeeper', 'neighbor', 'villager', 'merchant', 'laborer'],
  supportRole: 'host', spawnNpcRole: 'laborer', spawnName: 'Hesk Morrow',
};

// ─── The Story Got Here First ─────────────────────────────────────────────────

export const THE_STORY_GOT_HERE_FIRST: UnifiedActionTemplate = {
  id: STORY_GOT_HERE_FIRST_ID,
  stakes: {
    goal: 'find who spread the story and answer it in public',
    risk: 'be known here by the worst version of the last thing done',
    won: 'found the paid storyteller and answered the story in public',
    lost: 'was known by the worst version of the story',
    lostBadly: 'was run out by a story bought to do exactly that',
  },
  tags: [RIVAL_STRIKE_TAG],
  locationSubtypes: STRIKE_SETTINGS,
  drawable: false,
  name: 'The Story Got Here First',
  description: 'Someone {name} crossed has sent a story ahead: the worst telling of the last thing {name} did. Doors are already closing.',
  rarityTier: 2,
  intrinsicTier: 'background',
  reach: 'eye',
  crudType: 'read',
  scale: 'local',
  apCost: 1,
  actorAffinities: ['individual'],
  motivations: ['honesty_cunning', 'courage_prudence'],
  supportBundle: [neighbour],
  steps: [
    {
      reach: 'eye',
      duration: { min: 1, max: 2 },
      difficulty: STORY_FIND_DIFFICULTY,
      failBehavior: 'continue_weakened',
      onSuccess: [],
      onFailure: [],
      purposeLine: 'Find who told it',
      narrativeTemplate:
        'The bread seller will not take {name}\'s coin. The well goes quiet when {name} comes to it. ' +
        '{cast:neighbour}, who rents out the back room, says it straight: a traveller came through two days ago and told the whole common room about {name}. ' +
        'The story was mostly true. It had been turned so that every true part pointed the wrong way. ' +
        'The traveller bought a round and asked for nothing. Nobody does that for free. Someone {name} crossed has paid for a story to get here first. ' +
        '{cast:neighbour} thinks the teller has not left yet.',
      successAfterimage: '{name} found the teller at the far table, a thin man with good boots and a purse heavier than his trade.',
      failureAfterimage: 'The teller had gone at dawn. What was left was the story, and everyone who had heard it.',
      criticalSuccessAfterimage: '{name} found the teller, and the letter in his pack saying who paid and how much.',
      successAtCostAfterimage: '{name} found the teller, by asking loudly enough that the whole room watched {name} do it.',
      criticalFailureAfterimage: 'The teller had gone at dawn, and had left a second story behind about {name} asking after him.',
      deal: { count: 3, tags: ['insight', 'social'] },
      nudges: [
        {
          id: 'story.who_bought_the_round',
          name: 'The Sober Cup',
          sphere: 'mind',
          essenceCost: 1,
          forecastDelta: 0.08,
          imageTag: 'generic.rumor',
          effectLine: 'Have {name} remember who in the room paid for drinks they did not drink. A paid teller stays sober.',
          bandProse: {
            success: 'There was one cup at the far table, still full.',
            failure: 'Every cup in the room was empty. It had been a long night.',
          },
        },
        {
          id: 'story.ask_the_children',
          name: 'What Children Notice',
          sphere: 'life',
          essenceCost: 1,
          forecastDelta: 0.06,
          imageTag: 'generic.crowd',
          effectLine: 'Children notice strangers who give out sweets. Somebody gave out a great many.',
          bandProse: {
            success: 'A girl pointed at once, and asked whether there would be more sweets.',
            failure: 'The children had been given sweets to forget, and had.',
          },
        },
      ],
    },
    {
      reach: 'heart',
      duration: { min: 1, max: 2 },
      difficulty: STORY_ANSWER_DIFFICULTY,
      failBehavior: 'fail_action',
      onSuccess: [],
      onFailure: [],
      purposeLine: 'Answer it in public',
      narrativeTemplate:
        'There is one way to beat a story, which is a better one, told in the same room. ' +
        '{cast:neighbour} has opened the common room early. Half the settlement is there, because they want to see what {name} will say, and because nobody ever opens early. ' +
        'They have already heard one version. They liked it. It had a villain in it.',
      successAfterimage: '{name} told it with the bad parts left in. That was what did it: the paid version had no bad parts for {name}, only for everyone else.',
      failureAfterimage: '{name} told it, and it sounded like what a person would say if the first story were true.',
      criticalFailureAfterimage: '{name} told it, and someone at the back started repeating the paid version over it, word for word, and the room laughed.',
      successAtCostAfterimage: '{name} won the room by telling the worst of it, and some of the worst will be repeated now as well.',
      criticalSuccessAfterimage: '{name} told it so plainly that the bread seller stood up and said she had always thought the first one smelled bought.',
      deal: { count: 3, tags: ['presence', 'social'] },
      nudges: [
        {
          id: 'story.leave_the_bad_parts_in',
          name: 'Every Mistake Told',
          sphere: 'spirit',
          essenceCost: 2,
          forecastDelta: 0.12,
          imageTag: 'generic.oath',
          effectLine: 'Have {name} tell it with every mistake in it. A story that flatters nobody sounds true.',
          bandProse: {
            success: 'The room went quiet at the bad parts, and believed the rest because of them.',
            failure: 'The room heard the bad parts and kept those, and let the rest go.',
          },
        },
        {
          id: 'story.the_teller_in_the_room',
          name: 'The Bought Teller',
          sphere: 'light',
          essenceCost: 2,
          forecastDelta: 0.1,
          imageTag: 'generic.light',
          effectLine: 'If the teller was found, put him in the room. A bought story does not survive its seller being asked who paid.',
          bandProse: {
            success: 'The thin man was asked who paid him, in front of everyone, and had no good answer.',
            failure: 'The thin man was asked who paid him, and said "nobody" so calmly that half the room believed him.',
          },
        },
      ],
      successMetadata: {
        effects: [
          { kind: 'reputation_score', delta: ANSWERED_REPUTATION_DELTA },
          { kind: 'bond_change', withAgentId: '$cast:neighbour', sentimentDelta: LOCAL_TRUST_GAIN, trustDelta: LOCAL_TRUST_GAIN },
          {
            kind: 'recent_event', eventType: 'narrative',
            message: 'Two stories about {name} went round the common room. The second one won, and the bread seller is taking {name}\'s coin again.',
            significance: 0.55,
          },
        ],
      },
      failureMetadata: {
        effects: [
          { kind: 'reputation_score', delta: SHAMED_REPUTATION_DELTA },
          { kind: 'bond_change', withAgentId: '$cast:neighbour', sentimentDelta: LOCAL_TRUST_LOSS, trustDelta: LOCAL_TRUST_LOSS },
          {
            kind: 'plant_compulsion', targetAgentId: '$actor',
            encounterBias: { trade: -0.3, lead: -0.3 },
            durationTicks: STRIKE_COMPULSION_TICKS,
            narrativeHook: 'Known here by a bought story, and keeping away from markets and crowds.',
          },
          {
            kind: 'recent_event', eventType: 'narrative',
            message: 'The common room has decided which story about {name} it likes. It is not the true one.',
            significance: 0.6,
          },
        ],
      },
    },
  ],
  narrativeTemplates: {
    initiation: 'Someone {name} crossed has sent a story ahead, and the doors are closing.',
    success: '{name} found who carried the bought story and beat it with a truer one.',
    failure: 'The bought story about {name} won, and the doors stayed shut.',
  },
  aftermathConfig: {
    branchOnStep: 1,
    variants: {},
    fallback: {
      byOutcome: {
        failure: {
          overview:
            'Nobody threw anything. They just stopped. The bread seller sells out before {name} reaches the stall. {cast:neighbour} has found that the back room is wanted by a cousin. ' +
            'The story will be told in the next place too, a little bigger, by people who were not paid at all. Whoever bought it got good value.',
          changes: [
            {
              id: 'story_lost_name',
              kind: 'reputation',
              title: 'The Bought Story',
              detail: 'Here, {name} is the villain of a story someone paid for. It is spreading on its own now.',
              polarity: 'loss',
              concepts: [{ text: 'a story someone paid for', tooltipId: 'ui.knowledge' }],
            },
            {
              id: 'story_lost_neighbour',
              kind: 'shell_state',
              title: '{cast:neighbour}',
              detail: 'Opened the common room early for {name}, and lost the trade of half the settlement for it.',
              polarity: 'loss',
              concepts: [{ text: 'lost the trade', entityId: '$cast:neighbour', visualKind: 'agent' }],
            },
            {
              id: 'story_lost_sender',
              kind: 'future_hook',
              title: 'Whoever Paid',
              detail: 'Someone spent good coin to make {name} unwelcome, and saw it work. They will spend more.',
              polarity: 'loss',
              concepts: [{ text: 'Someone', tooltipId: 'ui.knowledge' }],
            },
          ],
        },
      },
      overview:
        'The thin man with the good boots left before noon, owing {cast:neighbour} for the room. The bread seller gave {name} an extra loaf and did not say why. ' +
        'People here now tell both stories, which is the best anyone can hope for. Whoever paid for the first one has lost their coin and learned that {name} answers.',
      changes: [
        {
          id: 'story_won_name',
          kind: 'reputation',
          title: 'Two Stories',
          detail: 'The bought story is still told here, and the true one is told after it. The true one is winning.',
          polarity: 'gain',
          concepts: [{ text: 'the true one', tooltipId: 'ui.knowledge' }],
        },
        {
          id: 'story_won_neighbour',
          kind: 'shell_state',
          title: '{cast:neighbour}',
          detail: 'Opened the common room early and was proved right. Tells everyone so.',
          polarity: 'gain',
          concepts: [{ text: 'proved right', entityId: '$cast:neighbour', visualKind: 'agent' }],
        },
      ],
    },
  },
};

// ─── The Writ ─────────────────────────────────────────────────────────────────

export const THE_WRIT: UnifiedActionTemplate = {
  id: THE_WRIT_ID,
  stakes: {
    goal: 'break a bought complaint before the elders',
    risk: 'be fined and put under watch on a lie',
    won: 'broke the bought complaint before the elders',
    lost: 'was fined and put under watch on a bought complaint',
  },
  tags: [RIVAL_STRIKE_TAG],
  locationSubtypes: STRIKE_SETTINGS,
  drawable: false,
  name: 'The Writ',
  description: 'A sealed complaint has been laid against {name} before the elders here, written by someone who does this for money. The hearing is tomorrow.',
  rarityTier: 2,
  intrinsicTier: 'background',
  reach: 'stone',
  crudType: 'read',
  scale: 'local',
  apCost: 1,
  actorAffinities: ['individual'],
  motivations: ['honesty_cunning', 'tradition_novelty'],
  supportBundle: [neighbour],
  steps: [
    {
      reach: 'stone',
      duration: { min: 1, max: 2 },
      difficulty: WRIT_READ_DIFFICULTY,
      failBehavior: 'continue_weakened',
      onSuccess: [],
      onFailure: [],
      purposeLine: 'Find the false line',
      narrativeTemplate:
        'The writ is three pages in a clerk\'s hand, sealed with a seal nobody here knows. It says {name} took goods without paying, struck a man on the road, and owes a debt of eleven silver to a person {name} has never heard of. ' +
        'It is a good writ. Whoever wrote it has written many. The dates are right. The road is a real road. ' +
        'The elders read it out in the square, as the custom is, and set the hearing for tomorrow. {cast:neighbour} has a copy, and a lamp, and says every bought writ has one line in it that could not be true. Somebody has to find it tonight.',
      successAfterimage: '{name} found it on the third page: the man struck on the road was struck on a day the writ itself puts {name} forty miles away.',
      failureAfterimage: 'The lamp burned down. Every line held. Whoever wrote it was better than {name} at this.',
      successAtCostAfterimage: '{name} found the false line near dawn, and went to the hearing without sleep.',
      criticalSuccessAfterimage: '{name} found the false line, and a second one, and the name of the shop that cut the seal.',
      criticalFailureAfterimage: 'The lamp burned down, and in the dark {name} knocked the copy into the fire.',
      deal: { count: 3, tags: ['lore', 'insight'] },
      nudges: [
        {
          id: 'writ.count_the_days',
          name: 'Dates Against the Road',
          sphere: 'time',
          essenceCost: 2,
          forecastDelta: 0.12,
          imageTag: 'generic.time-slow',
          effectLine: 'Lay the writ\'s dates out against {name}\'s own road, one day at a time. A forger works from a story, not a calendar.',
          bandProse: {
            success: 'On the ninth day the writ and the road came apart by forty miles.',
            failure: 'Every day matched. Someone had followed {name}\'s road closely to write this.',
          },
        },
        {
          id: 'writ.the_seal',
          name: 'Strange Wax',
          sphere: 'matter',
          essenceCost: 1,
          forecastDelta: 0.06,
          imageTag: 'generic.matter',
          effectLine: 'Look closely at the wax. A seal nobody here knows was cut somewhere.',
          bandProse: {
            success: 'The wax had a carver\'s mark under it, from a shop two towns over that cuts seals for anyone.',
            failure: 'The wax was only wax.',
          },
        },
      ],
    },
    {
      reach: 'heart',
      duration: { min: 1, max: 2 },
      difficulty: WRIT_HEARING_DIFFICULTY,
      failBehavior: 'fail_action',
      onSuccess: [],
      onFailure: [],
      purposeLine: 'Answer at the hearing',
      narrativeTemplate:
        'Three elders on a bench in the square. One of them is new and has a new coat. The complainant has sent a speaker, a pleasant woman with the writ by heart. ' +
        'The custom is that the accused speaks last. The elders have already heard the writ read twice. Most of the square has decided. ' +
        '{cast:neighbour} stands beside {name}, which has cost {cast:neighbour} something already.',
      successAfterimage: 'The eldest elder asked the speaker one question about the ninth day, and she did not have the answer by heart.',
      failureAfterimage: 'The elders listened politely and then fined {name} eleven silver and the costs of the hearing.',
      criticalFailureAfterimage: 'The elder in the new coat added a charge of slandering the court for saying the writ was bought.',
      successAtCostAfterimage: 'The writ was thrown out, and the elder in the new coat will remember who made him look foolish.',
      criticalSuccessAfterimage: 'The speaker could not answer about the ninth day, and then could not answer who had paid her, and the square answered for her.',
      deal: { count: 3, tags: ['presence', 'social'] },
      nudges: [
        {
          id: 'writ.the_new_coat',
          name: "The Elder's New Coat",
          sphere: 'light',
          essenceCost: 2,
          forecastDelta: 0.1,
          imageTag: 'generic.light',
          effectLine: 'Let the square notice the new elder\'s new coat, and wonder aloud who paid for it.',
          bandProse: {
            success: 'Somebody in the square asked about the coat. The elder in it stopped speaking for the rest of the hearing.',
            failure: 'Somebody asked about the coat. The elder said it was a gift from his daughter, and his daughter nodded.',
          },
        },
        {
          id: 'writ.plain_words',
          name: 'Plain Facts',
          sphere: 'mind',
          essenceCost: 1,
          forecastDelta: 0.08,
          imageTag: 'generic.focus',
          effectLine: 'Keep {name} to what can be checked. Dates, roads, names. No anger, which is what the writ was written to provoke.',
          bandProse: {
            success: '{name} stayed dull and exact, and the dullness won.',
            failure: '{name} stayed exact, and the speaker made exactness sound like a rehearsed lie.',
          },
        },
      ],
      successMetadata: {
        effects: [
          { kind: 'reputation_score', delta: ANSWERED_REPUTATION_DELTA },
          { kind: 'bond_change', withAgentId: '$cast:neighbour', sentimentDelta: LOCAL_TRUST_GAIN, trustDelta: LOCAL_TRUST_GAIN },
          {
            kind: 'recent_event', eventType: 'narrative',
            message: 'The elders threw out a bought writ against {name}, and the seal-cutter two towns over has had a visit from the watch.',
            significance: 0.55,
          },
        ],
      },
      failureMetadata: {
        effects: [
          { kind: 'reputation_score', delta: SHAMED_REPUTATION_DELTA },
          { kind: 'apply_condition', conditionTraitId: 'trait.condition.shaken', targetAgentId: '$actor' },
          {
            kind: 'plant_compulsion', targetAgentId: '$actor',
            encounterBias: { steal: -0.4, trade: -0.2 },
            durationTicks: STRIKE_COMPULSION_TICKS,
            narrativeHook: 'Under the elders\' watch for a bought writ, and careful of every coin and contract.',
          },
          {
            kind: 'recent_event', eventType: 'narrative',
            message: 'The elders fined {name} on a writ nobody here had seen sealed before, and set a watch until it is paid.',
            significance: 0.6,
          },
        ],
      },
    },
  ],
  narrativeTemplates: {
    initiation: 'A bought complaint has been laid against {name} before the elders. The hearing is tomorrow.',
    success: '{name} broke the bought writ before the elders.',
    failure: '{name} was fined on a bought writ and put under the elders\' watch.',
  },
  aftermathConfig: {
    branchOnStep: 1,
    variants: {},
    fallback: {
      byOutcome: {
        failure: {
          overview:
            'Eleven silver and the costs, which came to nine more. The watch walks past {cast:neighbour}\'s door twice a day now, and nods. ' +
            'A writ that wins once is a writ that can be laid again in the next town, with the fine as proof. Whoever paid for it knows that. So, now, does {name}.',
          changes: [
            {
              id: 'writ_lost_fine',
              kind: 'shell_state',
              title: 'Fined and Watched',
              detail: 'In debt for twenty silver on a writ that was bought, and watched by the elders until it is paid.',
              polarity: 'loss',
              concepts: [{ text: 'twenty silver', entityId: '$actor', visualKind: 'agent' }],
            },
            {
              id: 'writ_lost_record',
              kind: 'future_hook',
              title: 'A Writ That Won',
              detail: 'The judgment is on record now, and it travels. The next bought complaint will cite it.',
              polarity: 'loss',
              concepts: [{ text: 'the next bought complaint', tooltipId: 'ui.knowledge' }],
            },
          ],
        },
      },
      overview:
        'The writ was torn on the bench, which the custom allows when a writ is shown false. The speaker left by the south road before the pieces stopped falling. ' +
        'The elder in the new coat has said he always had doubts. {cast:neighbour} has framed one of the pieces.',
      changes: [
        {
          id: 'writ_won_torn',
          kind: 'reputation',
          title: 'The Torn Writ',
          detail: 'Shown false before the elders and torn on the bench. The square saw it, and the square talks.',
          polarity: 'gain',
          concepts: [{ text: 'torn on the bench', tooltipId: 'ui.knowledge' }],
        },
        {
          id: 'writ_won_neighbour',
          kind: 'shell_state',
          title: '{cast:neighbour}',
          detail: 'Stood beside {name} at the hearing and has a framed piece of the writ to show for it.',
          polarity: 'gain',
          concepts: [{ text: 'a framed piece', entityId: '$cast:neighbour', visualKind: 'agent' }],
        },
      ],
    },
  },
};

// ─── Smoke Under the Door ─────────────────────────────────────────────────────

export const SMOKE_UNDER_THE_DOOR: UnifiedActionTemplate = {
  id: SMOKE_UNDER_THE_DOOR_ID,
  stakes: {
    goal: 'get out of the fire, and get the others out',
    risk: 'get out alone, and leave someone in the smoke',
    won: 'got out of the fire and brought the others out',
    lost: 'got out of the fire and could not bring everyone',
    lostBadly: 'was burned, and the house went with a child in it',
  },
  tags: [RIVAL_STRIKE_TAG],
  locationSubtypes: STRIKE_SETTINGS,
  drawable: false,
  name: 'Smoke Under the Door',
  description: 'Someone {name} crossed has set fire to the house where {name} sleeps. There are other people asleep in it.',
  rarityTier: 2,
  intrinsicTier: 'background',
  reach: 'iron',
  crudType: 'delete',
  scale: 'local',
  apCost: 1,
  actorAffinities: ['individual'],
  motivations: ['sacrifice_survival', 'courage_prudence'],
  supportBundle: [neighbour],
  steps: [
    {
      reach: 'iron',
      duration: { min: 1, max: 1 },
      difficulty: SMOKE_OUT_DIFFICULTY,
      failBehavior: 'continue_weakened',
      onSuccess: [],
      onFailure: [],
      purposeLine: 'Get out alive',
      narrativeTemplate:
        '{name} wakes because the dark has a smell. There is smoke coming under the door, low and fast, and a light in the gap that is not a lamp. ' +
        'The door is warm. Somebody wedged it from outside: there is a wooden peg in the frame that was not there at supper. ' +
        'This is not an accident and it is not meant to look like one. Someone {name} crossed wants {name} to know who did it, afterward, if there is an afterward. ' +
        'Through the wall, {cast:neighbour} is coughing. {cast:neighbour}\'s children sleep in the loft: Tam, who is twelve and pretends not to like {name}, and Wenna, who is six and last week gave {name} a bird she carved herself.',
      successAfterimage: '{name} put a shoulder through the shutter and dropped into the yard with the skin of both hands still on.',
      failureAfterimage: '{name} got the door open by burning both hands on it, and came out through the smoke half-blind.',
      successAtCostAfterimage: '{name} got the shutter open and dropped into the yard on a turned ankle.',
      criticalSuccessAfterimage: '{name} was through the shutter before the smoke reached the bed, with a blanket, the peg, and time to think.',
      criticalFailureAfterimage: '{name} fell in the smoke, and got out on hands and knees, burned and coughing blood.',
      deal: { count: 3, tags: ['might', 'peril'] },
      nudges: [
        {
          id: 'smoke.the_shutter',
          name: 'Rusted Shutter',
          sphere: 'force',
          essenceCost: 1,
          forecastDelta: 0.08,
          imageTag: 'generic.strength',
          effectLine: 'Forget the door. The shutter is old wood on a rusted hinge, and it is two steps away.',
          bandProse: {
            success: 'The shutter went at the first blow, hinge and all.',
            failure: 'The shutter held at the first blow, and the second, and the smoke came down to meet it.',
          },
        },
        {
          id: 'smoke.breathe_low',
          name: 'Under the Smoke',
          sphere: 'life',
          essenceCost: 1,
          forecastDelta: 0.06,
          imageTag: 'generic.vigor',
          effectLine: 'Keep {name} on the floor, under the smoke, where there is still air.',
          bandProse: {
            success: 'There was a hand\'s width of clean air along the floor, and it was enough.',
            failure: 'There was a hand\'s width of air, and then there was not.',
          },
        },
      ],
    },
    {
      reach: 'heart',
      duration: { min: 1, max: 2 },
      difficulty: SMOKE_BACK_DIFFICULTY,
      failBehavior: 'fail_action',
      onSuccess: [],
      onFailure: [],
      purposeLine: 'Go back for the others',
      narrativeTemplate:
        'The yard is full of people in their nightclothes and nobody is going in. {cast:neighbour} is out, on the ground, coughing. The children are not. Someone says Tam went back up the ladder for Wenna. ' +
        'The loft ladder is inside the main door, and the main door is the part of the house that is burning best. ' +
        'Whoever set this is somewhere in the dark watching, because that is the point of a fire like this. ' +
        'There is a well, a bucket chain that has not started, and a loft window that someone could reach from the woodpile.',
      successAfterimage: '{name} went up the woodpile and in at the loft window, and came back down it with two children and the roof still on.',
      failureAfterimage: '{name} got Tam down from the loft window. The roof came in before Wenna.',
      criticalFailureAfterimage: '{name} could not get past the woodpile, and stood in the yard with everyone else while the roof came in.',
      successAtCostAfterimage: '{name} brought both children down the woodpile and came down last, through the edge of the fire.',
      criticalSuccessAfterimage: '{name} brought both children out, and the bucket chain saved half the house.',
      deal: { count: 3, tags: ['presence', 'peril'] },
      nudges: [
        {
          id: 'smoke.start_the_chain',
          name: 'Bucket Chain',
          sphere: 'spirit',
          essenceCost: 2,
          forecastDelta: 0.1,
          imageTag: 'generic.crowd',
          effectLine: 'Have {name} shout the yard into a bucket chain before going up. Water on the loft wall buys a minute.',
          bandProse: {
            success: 'The chain started on the second shout, and the loft wall steamed instead of burning.',
            failure: 'The chain started, and the well was low, and the buckets came up half full.',
          },
        },
        {
          id: 'smoke.hold_the_roof',
          name: 'Held Beams',
          sphere: 'matter',
          essenceCost: 3,
          forecastDelta: 0.14,
          imageTag: 'generic.ward',
          effectLine: 'Hold the loft beams up a little longer than burning beams should hold. A god can lean on timber.',
          bandProse: {
            success: 'The beams held well past the point where they should have gone, and went the moment the window was empty.',
            failure: 'The beams held, and held, and then held no longer.',
          },
        },
      ],
      successMetadata: {
        effects: [
          { kind: 'bond_change', withAgentId: '$cast:neighbour', sentimentDelta: LOCAL_TRUST_GAIN * 2, trustDelta: LOCAL_TRUST_GAIN * 2 },
          {
            kind: 'encounter_seed', templateId: THE_CARVED_PEG_ID, targetAgentId: '$actor',
            delayTicks: CARVED_PEG_DELAY_TICKS, seedLabel: PEG_SEED_LABEL, inheritContext: true,
          },
          { kind: 'reputation_score', delta: ANSWERED_REPUTATION_DELTA },
          {
            kind: 'recent_event', eventType: 'narrative',
            message: 'A house burned in the night with a peg in {name}\'s door. Everyone inside came out. The settlement wants to know who carved the peg.',
            significance: 0.65,
          },
        ],
      },
      failureMetadata: {
        effects: [
          {
            kind: 'encounter_seed', templateId: THE_CARVED_PEG_ID, targetAgentId: '$actor',
            delayTicks: CARVED_PEG_DELAY_TICKS, seedLabel: PEG_SEED_LABEL, inheritContext: true,
          },
          { kind: 'apply_condition', conditionTraitId: 'trait.condition.wounded', targetAgentId: '$actor' },
          { kind: 'apply_condition', conditionTraitId: 'trait.condition.grieving', targetAgentId: '$cast:neighbour' },
          { kind: 'bond_change', withAgentId: '$cast:neighbour', sentimentDelta: LOCAL_TRUST_LOSS, trustDelta: 0 },
          {
            kind: 'hidden_mark', category: 'debt', severity: 0.55,
            label: 'A fire meant for {name} took Wenna, the youngest of {cast:neighbour}\'s children',
            revealFamilies: ['shadow.retribution', 'investigation', 'iron'],
          },
          {
            kind: 'recent_event', eventType: 'narrative',
            message: 'A house burned in the night with a peg in {name}\'s door. Wenna, the youngest of {cast:neighbour}\'s children, did not come out.',
            significance: 0.75,
          },
        ],
      },
    },
  ],
  narrativeTemplates: {
    initiation: 'Someone {name} crossed has set fire to the house where {name} sleeps.',
    success: '{name} got out of the fire meant for {name}, and brought everyone else out too.',
    failure: '{name} got out of the fire meant for {name}. Not everyone did.',
  },
  aftermathConfig: {
    branchOnStep: 1,
    variants: {},
    fallback: {
      byOutcome: {
        failure: {
          overview:
            'They found Wenna in the morning. {cast:neighbour} sat by the well with Tam and did not speak to anyone, and when {name} came near, {cast:neighbour} got up and walked away. {name} still has the carved bird. ' +
            'The peg is still in what is left of the door frame. Somebody carved it for the job. Whoever paid for it wanted {name}, and got a child instead, and probably counts that as a message delivered.',
          changes: [
            {
              id: 'smoke_lost_child',
              kind: 'shell_state',
              title: '{cast:neighbour}',
              detail: 'Lost a child to a fire meant for {name}. Will not speak to {name}, and has every right.',
              polarity: 'loss',
              concepts: [{ text: 'Lost a child', entityId: '$cast:neighbour', visualKind: 'agent' }],
            },
            {
              id: 'smoke_lost_hands',
              kind: 'shell_state',
              title: '{name}\'s Hands',
              detail: 'Burned on the door. They will heal. It will take a season.',
              polarity: 'loss',
              concepts: [{ text: 'Burned', entityId: '$actor', visualKind: 'agent' }],
            },
            {
              id: 'smoke_lost_sender',
              kind: 'future_hook',
              title: 'The Carved Peg',
              detail: 'Someone {name} crossed was willing to burn a house of strangers to reach {name}. The peg was carved for the job, and pegs can be traced.',
              polarity: 'loss',
              concepts: [{ text: 'traced', tooltipId: 'ui.knowledge' }],
            },
          ],
        },
      },
      overview:
        'The house is gone. Everyone who slept in it is sitting in the yard of the house next door, alive, in borrowed blankets, being given soup. ' +
        '{cast:neighbour} has not let go of either child since, and has said, several times and to everyone, what {name} did on the woodpile. ' +
        'The peg is in {name}\'s pocket. It was carved for the job. Pegs can be traced.',
      changes: [
        {
          id: 'smoke_won_neighbour',
          kind: 'shell_state',
          title: '{cast:neighbour}',
          detail: 'Lost a house and kept both children. Tells everyone who went up the woodpile.',
          polarity: 'mixed',
          concepts: [{ text: 'kept both children', entityId: '$cast:neighbour', visualKind: 'agent' }],
        },
        {
          id: 'smoke_won_peg',
          kind: 'future_hook',
          title: 'The Carved Peg',
          detail: 'The peg that wedged the door was carved for the job. Someone carved it, and someone paid them.',
          polarity: 'mixed',
          concepts: [{ text: 'someone paid them', tooltipId: 'ui.knowledge' }],
        },
      ],
    },
  },
};

// ─── The Carved Peg ───────────────────────────────────────────────────────────

/**
 * What the fire's peg promised (2026-12-26). Both endings of Smoke Under the Door showed
 * "The Carved Peg" as a story to come and planted nothing, so a player who took the hook
 * got unrelated scenes (agent players: "nothing followed the peg"). Planted by the fire's
 * last step; not in the grudge family, so no other grudge resolves to it.
 */
/** Reading whose knife cut a peg. */
const PEG_TRACE_DIFFICULTY = 0.4;
/** Getting a paid man to say who paid him. */
const PEG_NAME_DIFFICULTY = 0.5;

/** Whoever carved it. The prose uses no pronoun: the cast can be any local. */
const carver: EncounterSupportActorSpec = {
  kind: 'actor', key: 'carver', delivery: 'lazy-materialize-on-trigger', persistence: 'must-persist',
  reuseNpcRoles: ['laborer', 'merchant', 'villager'],
  supportRole: 'host', spawnNpcRole: 'laborer', spawnName: 'Oswin Pell',
};

export const THE_CARVED_PEG: UnifiedActionTemplate = {
  id: THE_CARVED_PEG_ID,
  stakes: {
    goal: 'find who carved the peg, and who paid for it',
    risk: 'warn the one who paid that someone is looking',
    won: 'found the carver and got the name of who paid',
    lost: 'found the carver, who sold the news that someone was asking',
  },
  locationSubtypes: STRIKE_SETTINGS,
  drawable: false,
  name: 'The Carved Peg',
  description: 'The peg that wedged {name}\'s door on the night of the fire was carved for the job. Someone here carved it.',
  rarityTier: 2,
  intrinsicTier: 'background',
  reach: 'eye',
  crudType: 'read',
  scale: 'local',
  apCost: 1,
  actorAffinities: ['individual'],
  motivations: ['honesty_cunning', 'courage_prudence'],
  supportBundle: [carver],
  steps: [
    {
      reach: 'eye',
      duration: { min: 1, max: 2 },
      difficulty: PEG_TRACE_DIFFICULTY,
      failBehavior: 'continue_weakened',
      onSuccess: [],
      onFailure: [],
      purposeLine: 'Find whose knife cut it',
      narrativeTemplate:
        'The peg is ash wood, a hand long, cut to a wedge on one side and left square on the other so a mallet could drive it. ' +
        'It was made with a hooked knife, the kind a spoon carver uses, and the blade has a nick in it that left the same thin ridge on every cut. ' +
        'Three people here work wood for money: a cooper, a wheelwright, and someone who sells spoons and bowls from a blanket on market days. ' +
        'None of them has said a word about the fire, and all of them have heard about the peg.',
      successAfterimage: '{name} found the same thin ridge on a row of spoons, on a blanket, on market day.',
      failureAfterimage: '{name} asked the cooper and the wheelwright first, and by the time {name} reached the spoon seller, the spoon seller had been told.',
      successAtCostAfterimage: '{name} found the ridge on a spoon, and bought the spoon, and the seller watched {name} look at it.',
      criticalSuccessAfterimage: '{name} found the ridge on a spoon and the offcut of the peg itself in the seller\'s kindling.',
      criticalFailureAfterimage: '{name} showed the peg to all three, loudly, and the blanket was empty by noon.',
      deal: { count: 3, tags: ['insight', 'social'] },
      nudges: [
        {
          id: 'peg.morning_light',
          name: 'Low Sun',
          sphere: 'light',
          essenceCost: 1,
          forecastDelta: 0.08,
          imageTag: 'generic.light',
          effectLine: 'Put the morning sun across the blanket, low and from the side, so every tool mark on it stands up.',
          bandProse: {
            success: 'The sun came along the blanket sideways, and the ridge showed on every spoon in the row.',
            failure: 'The sun came along the blanket, and the seller turned the spoons over.',
          },
        },
        {
          id: 'peg.loose_talk',
          name: 'Loose Tongue',
          sphere: 'mind',
          essenceCost: 1,
          forecastDelta: 0.06,
          imageTag: 'generic.rumor',
          effectLine: 'Let the cooper say more than the cooper meant to about who has been spending new coin.',
          bandProse: {
            success: 'The cooper said the spoon seller had paid a debt in full last week, and then looked sorry to have said it.',
            failure: 'The cooper started to say it, and thought better.',
          },
        },
      ],
    },
    {
      reach: 'heart',
      duration: { min: 1, max: 2 },
      difficulty: PEG_NAME_DIFFICULTY,
      failBehavior: 'fail_action',
      onSuccess: [],
      onFailure: [],
      purposeLine: 'Get the name of who paid',
      narrativeTemplate:
        '{cast:carver} carved it. {cast:carver} does not deny it for long: a stranger paid eight silver for a wedge and a mallet and said it was for a stuck gate. ' +
        '{cast:carver} knew by the price it was not for a gate. {cast:carver} has a mother who has been ill since the winter, and eight silver is a month of the physician. ' +
        'The stranger was not the one who wanted the fire. The stranger carried the coin for someone, and said the name once, by mistake, counting it out. ' +
        '{cast:carver} remembers the name. {cast:carver} is also afraid of whoever owns it, and is working out which of the two people in front of the blanket to be more afraid of.',
      successAfterimage: '{cast:carver} said the name, quietly, and then said it again so it could not be taken back.',
      failureAfterimage: '{cast:carver} said nothing, packed the blanket, and was seen that evening on the road the stranger had come by.',
      criticalFailureAfterimage: '{cast:carver} shouted that {name} was making threats, and the market took the side of the face it knew.',
      successAtCostAfterimage: '{cast:carver} gave the name for the price of the physician, and {name} paid it.',
      criticalSuccessAfterimage: '{cast:carver} gave the name, and the stranger\'s face, and the inn the stranger is still sleeping at.',
      deal: { count: 3, tags: ['presence', 'social'] },
      nudges: [
        {
          id: 'peg.the_sick_room',
          name: 'Easier Night',
          sphere: 'life',
          essenceCost: 2,
          forecastDelta: 0.1,
          imageTag: 'generic.vigor',
          effectLine: 'Give the carver\'s mother one night without the cough. People who have slept are less afraid.',
          bandProse: {
            success: 'She slept through, the first time since winter, and {cast:carver} came to the blanket late and already decided.',
            failure: 'She slept through, and {cast:carver} took it as a sign to leave things as they were.',
          },
        },
        {
          id: 'peg.weight_of_it',
          name: 'Smell of Smoke',
          sphere: 'spirit',
          essenceCost: 2,
          forecastDelta: 0.12,
          imageTag: 'generic.oath',
          effectLine: 'Let the smoke of that house stay in the carver\'s coat and bread and bed until it is spoken of.',
          bandProse: {
            success: 'Everything {cast:carver} owned smelled of the fire, and it stopped when the name was said.',
            failure: 'Everything {cast:carver} owned smelled of the fire, and {cast:carver} left it all behind.',
          },
        },
      ],
      successMetadata: {
        effects: [
          { kind: 'bond_change', withAgentId: '$cast:carver', sentimentDelta: LOCAL_TRUST_GAIN, trustDelta: LOCAL_TRUST_GAIN },
          { kind: 'reputation_score', delta: ANSWERED_REPUTATION_DELTA },
          {
            kind: 'recent_event', eventType: 'narrative',
            message: 'Whoever carved the peg for the fire has said who paid for it. {name} has the name.',
            significance: 0.6,
          },
        ],
      },
      failureMetadata: {
        effects: [
          { kind: 'bond_change', withAgentId: '$cast:carver', sentimentDelta: LOCAL_TRUST_LOSS, trustDelta: LOCAL_TRUST_LOSS },
          {
            kind: 'hidden_mark', category: 'debt', severity: 0.45,
            label: 'Whoever paid for the fire has been told that {name} is asking',
            revealFamilies: ['shadow.retribution', 'investigation', 'iron'],
          },
          {
            kind: 'recent_event', eventType: 'narrative',
            message: 'Whoever carved the peg for the fire left by the road the buyer came by. Whoever paid now knows {name} is looking.',
            significance: 0.6,
          },
        ],
      },
    },
  ],
  narrativeTemplates: {
    initiation: '{name} has the peg from the fire, and it was carved by someone here.',
    success: '{name} found who carved the peg and learned who paid for the fire.',
    failure: '{name} found who carved the peg. The carver went to the one who paid.',
  },
  aftermathConfig: {
    branchOnStep: 1,
    variants: {},
    fallback: {
      byOutcome: {
        failure: {
          overview:
            'The blanket is gone from the market and the house behind the cooper\'s is shut. {cast:carver} took the sick mother and the tools and went up the road the stranger came by. ' +
            'Eight silver bought a peg. The news that {name} is asking will have bought more. {name} still has the peg, and now also a spoon with the same ridge on it.',
          changes: [
            {
              id: 'peg_lost_carver',
              kind: 'shell_state',
              title: '{cast:carver}',
              detail: 'Carved the peg, would not name the buyer, and has gone to the buyer with the news.',
              polarity: 'loss',
              concepts: [{ text: 'gone to the buyer', entityId: '$cast:carver', visualKind: 'agent' }],
            },
            {
              id: 'peg_lost_warned',
              kind: 'reputation',
              title: 'They Know',
              detail: 'Whoever paid for the fire knows {name} lived and is asking questions.',
              polarity: 'loss',
              concepts: [{ text: 'is asking questions', entityId: '$actor', visualKind: 'agent' }],
            },
          ],
        },
      },
      overview:
        '{cast:carver} said the name twice and then asked what happens to a carver now. Nobody had an answer. The eight silver is still under the floor at home, and {cast:carver} says it cannot be spent and cannot be thrown away. ' +
        '{name} has the peg and the name of the one who paid.',
      changes: [
        {
          id: 'peg_won_name',
          kind: 'shell_state',
          title: 'A Name',
          detail: '{name} knows who paid for the fire, and has a witness who carved the proof.',
          polarity: 'gain',
          concepts: [{ text: 'knows who paid', entityId: '$actor', visualKind: 'agent' }],
        },
        {
          id: 'peg_won_carver',
          kind: 'shell_state',
          title: '{cast:carver}',
          detail: 'Told the truth and is frightened of it. Has not spent the silver.',
          polarity: 'mixed',
          concepts: [{ text: 'Told the truth', entityId: '$cast:carver', visualKind: 'agent' }],
        },
      ],
    },
  },
};

/** Scenes a strike's ending plants. Registered, seed-only, and outside the grudge family. */
export const STRIKE_SEQUELS: readonly UnifiedActionTemplate[] = [THE_CARVED_PEG];

export const RIVAL_STRIKES: readonly UnifiedActionTemplate[] = [
  THE_STORY_GOT_HERE_FIRST,
  THE_WRIT,
  SMOKE_UNDER_THE_DOOR,
];
