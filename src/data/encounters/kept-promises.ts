/**
 * Sequels that the most-met endings promised and nobody had written (2026-12-09).
 *
 * `npm run census:promises` listed the held-open rows that plant nothing. These scenes
 * keep the promises of four scenes met in almost every played age, each with the same
 * people the first scene cast:
 *
 * - Soul Ferryman. Broken bargain: `sequel.ferryman.what_the_river_kept`, the people
 *   who paid the toll come for what they paid. Paid toll: `sequel.ferryman.the_courier_
 *   without_certainty`, the courier who paid his certainty cannot decide an order.
 * - Road Ambush: `sequel.road.the_captain_without_a_company`, the bandit captain comes
 *   looking for whatever turned the fight.
 * - The Brink Rescue. Led out: `sequel.brink.the_man_who_was_led`, the survivor has
 *   started telling it as a god's work. Pushed through: `sequel.brink.the_second_
 *   threshold`, the bystander means to go in again, alone.
 * - Flawed Steel. The truth told: `sequel.forge.the_audit_reaches_the_forge`, the
 *   guild's audit finds an old flaw in the forge-master's own work. The truth hidden:
 *   `sequel.forge.the_captain_brings_a_blade`, the mercenary captain comes back with a
 *   broken blade and a dead man's name.
 *
 * **Seed-only** (`drawable: false`). Each is planted by the reaction that keeps the
 * thread, with `inheritContext`, so the ferryman who comes is the ferryman the player
 * met. Each declares the planter's cast keys and specs, so a cast member who died in
 * between is replaced by someone of the same role rather than printed blank. Every
 * scene fires where the mortal stands, so the visitors have travelled and the prose
 * never names the place. The prose uses no pronoun for `{name}`, who can be anyone.
 */

import type { UnifiedActionTemplate } from '../../types/unifiedAction';
import type { EncounterSupportActorSpec } from '../../types/encounter';

export const WHAT_THE_RIVER_KEPT_ID = 'sequel.ferryman.what_the_river_kept';
export const COURIER_WITHOUT_CERTAINTY_ID = 'sequel.ferryman.the_courier_without_certainty';
export const CAPTAIN_WITHOUT_A_COMPANY_ID = 'sequel.road.the_captain_without_a_company';
export const MAN_WHO_WAS_LED_ID = 'sequel.brink.the_man_who_was_led';
export const SECOND_THRESHOLD_ID = 'sequel.brink.the_second_threshold';
export const AUDIT_REACHES_THE_FORGE_ID = 'sequel.forge.the_audit_reaches_the_forge';
export const CAPTAIN_BRINGS_A_BLADE_ID = 'sequel.forge.the_captain_brings_a_blade';

/** Telling people who paid with their souls that nothing is coming back. */
const RIVER_KEPT_DIFFICULTY = 0.5;
/** Getting a man with no certainty left to make one decision himself. */
const COURIER_DIFFICULTY = 0.45;
/** Turning a beaten bandit captain toward honest work. */
const CAPTAIN_DIFFICULTY = 0.5;
/** Saying what happened in a fire without starting a cult or calling a man a liar. */
const LED_DIFFICULTY = 0.45;
/** Sending a frightened woman into a collapsed shaft knowing what nerve is her own. */
const THRESHOLD_DIFFICULTY = 0.5;
/** Getting a guild hearing to hear the whole of an old flaw. */
const AUDIT_DIFFICULTY = 0.5;
/** Giving an angry mercenary the true count before he takes it out of the forge. */
const BLADE_DIFFICULTY = 0.55;

/**
 * From the ending to the visit. A season is 90 ticks; these land inside the same year,
 * while the player still remembers the people, and are spread so two promises planted
 * close together do not arrive together.
 */
const RIVER_KEPT_DELAY_TICKS = 70;
const COURIER_DELAY_TICKS = 55;
const CAPTAIN_DELAY_TICKS = 65;
const LED_DELAY_TICKS = 60;
const THRESHOLD_DELAY_TICKS = 50;
const AUDIT_DELAY_TICKS = 60;
const BLADE_DELAY_TICKS = 75;
/** How strongly a kept promise is preferred when several seeds are due. */
const KEPT_PROMISE_PRIORITY = 0.9;

/** How much a won or lost visit moves the visitor's regard for the mortal. */
const VISITOR_TRUST_GAIN = 0.15;
const VISITOR_TRUST_LOSS = -0.2;
/** How long a loss's lean away from a kind of work lasts: two seasons. */
const LOSS_COMPULSION_TICKS = 180;

// ─── Cast specs: the planters' own keys, so inherited bindings line up ──────────

const vesik: EncounterSupportActorSpec = {
  kind: 'actor', key: 'vesik', delivery: 'lazy-materialize-on-trigger', persistence: 'must-persist',
  reuseNpcRoles: ['boatman', 'ferryman', 'laborer'], supportRole: 'ferryman', spawnNpcRole: 'laborer', spawnName: 'Vesik',
};
const diehl: EncounterSupportActorSpec = {
  kind: 'actor', key: 'diehl', delivery: 'lazy-materialize-on-trigger', persistence: 'must-persist',
  reuseNpcRoles: ['courier', 'wanderer', 'clerk'], supportRole: 'courier', spawnNpcRole: 'wanderer', spawnName: 'Diehl',
};
const dragan: EncounterSupportActorSpec = {
  kind: 'actor', key: 'dragan', delivery: 'lazy-materialize-on-trigger', persistence: 'must-persist',
  reuseNpcRoles: ['soldier', 'guard', 'bandit'], supportRole: 'bandit_captain', spawnNpcRole: 'soldier', spawnName: 'Dragan Halfmast',
};
const soraya: EncounterSupportActorSpec = {
  kind: 'actor', key: 'soraya', delivery: 'lazy-materialize-on-trigger', persistence: 'must-persist',
  reuseNpcRoles: ['merchant', 'trader', 'vendor'], supportRole: 'merchant', spawnNpcRole: 'wanderer', spawnName: 'Soraya Kelk',
};
const survivor: EncounterSupportActorSpec = {
  kind: 'actor', key: 'survivor', delivery: 'lazy-materialize-on-trigger', persistence: 'must-persist',
  reuseNpcRoles: ['laborer', 'farmer', 'dockworker', 'villager'], supportRole: 'person_in_danger', spawnNpcRole: 'laborer', spawnName: 'Pell Osran',
};
const bystander: EncounterSupportActorSpec = {
  kind: 'actor', key: 'bystander', delivery: 'lazy-materialize-on-trigger', persistence: 'must-persist',
  reuseNpcRoles: ['neighbor', 'guard', 'merchant', 'villager'], supportRole: 'witness', spawnNpcRole: 'laborer', spawnName: 'Nessa Vert',
};
const maren: EncounterSupportActorSpec = {
  kind: 'actor', key: 'maren_ironhewn', delivery: 'lazy-materialize-on-trigger', persistence: 'must-persist',
  reuseNpcRoles: ['smith', 'artisan', 'crafter', 'weaponsmith'], supportRole: 'forge-master', spawnNpcRole: 'smith', spawnName: 'Maren Ironhewn',
};
const torve: EncounterSupportActorSpec = {
  kind: 'actor', key: 'torve_ashgrip', delivery: 'lazy-materialize-on-trigger', persistence: 'must-persist',
  reuseNpcRoles: ['mercenary', 'captain', 'soldier'], supportRole: 'mercenary captain', spawnNpcRole: 'mercenary', spawnName: 'Torve Ashgrip',
};

// ─── Seeds: what each planter plants ───────────────────────────────────────────

/** Soul Ferryman, the bargain broken: someone stays near the freed ferryman. */
export const SEED_WHAT_THE_RIVER_KEPT = {
  kind: 'encounter_seed',
  templateId: WHAT_THE_RIVER_KEPT_ID,
  targetAgentId: '$actor',
  delayTicks: RIVER_KEPT_DELAY_TICKS,
  priority: KEPT_PROMISE_PRIORITY,
  inheritContext: true,
  seedLabel: 'The people who paid the ferryman\'s toll have heard the contract is broken, and want back what they paid.',
} as const;

/** Soul Ferryman, the toll paid: someone keeps an eye on the courier who paid it. */
export const SEED_COURIER_WITHOUT_CERTAINTY = {
  kind: 'encounter_seed',
  templateId: COURIER_WITHOUT_CERTAINTY_ID,
  targetAgentId: '$actor',
  delayTicks: COURIER_DELAY_TICKS,
  priority: KEPT_PROMISE_PRIORITY,
  inheritContext: true,
  seedLabel: 'The courier who paid his certainty at the crossing has been handed an order he cannot decide about.',
} as const;

/** Road Ambush: the bandit captain wants to know what turned the fight. */
export const SEED_CAPTAIN_WITHOUT_A_COMPANY = {
  kind: 'encounter_seed',
  templateId: CAPTAIN_WITHOUT_A_COMPANY_ID,
  targetAgentId: '$actor',
  delayTicks: CAPTAIN_DELAY_TICKS,
  priority: KEPT_PROMISE_PRIORITY,
  inheritContext: true,
  seedLabel: 'The bandit captain from the trade road has lost his men, and has been asking who stood near when the fight turned.',
} as const;

/** The Brink Rescue, led out: someone watches what the survivor does with his morning. */
export const SEED_MAN_WHO_WAS_LED = {
  kind: 'encounter_seed',
  templateId: MAN_WHO_WAS_LED_ID,
  targetAgentId: '$actor',
  delayTicks: LED_DELAY_TICKS,
  priority: KEPT_PROMISE_PRIORITY,
  inheritContext: true,
  seedLabel: 'The man led out of the fire has started telling people a god did it, and people have started listening.',
} as const;

/** The Brink Rescue, pushed through: a thread is kept to the bystander. */
export const SEED_SECOND_THRESHOLD = {
  kind: 'encounter_seed',
  templateId: SECOND_THRESHOLD_ID,
  targetAgentId: '$actor',
  delayTicks: THRESHOLD_DELAY_TICKS,
  priority: KEPT_PROMISE_PRIORITY,
  inheritContext: true,
  seedLabel: 'The woman who went into the fire with a rope has offered to go into the next one alone.',
} as const;

/** Flawed Steel, the truth told: the audit reaches the forge-master's own racks. */
export const SEED_AUDIT_REACHES_THE_FORGE = {
  kind: 'encounter_seed',
  templateId: AUDIT_REACHES_THE_FORGE_ID,
  targetAgentId: '$actor',
  delayTicks: AUDIT_DELAY_TICKS,
  priority: KEPT_PROMISE_PRIORITY,
  inheritContext: true,
  seedLabel: 'The guild\'s audit has reached the forge-master\'s own old work, and found something.',
} as const;

/** Flawed Steel, the truth hidden: the captain comes back with one of the bad blades. */
export const SEED_CAPTAIN_BRINGS_A_BLADE = {
  kind: 'encounter_seed',
  templateId: CAPTAIN_BRINGS_A_BLADE_ID,
  targetAgentId: '$actor',
  delayTicks: BLADE_DELAY_TICKS,
  priority: KEPT_PROMISE_PRIORITY,
  inheritContext: true,
  seedLabel: 'One of the apprentice\'s hidden bad blades broke in a fight, and the mercenary captain wants the true count.',
} as const;

// ─── The Soul Ferryman: what the river kept ───────────────────────────────────

export const WHAT_THE_RIVER_KEPT: UnifiedActionTemplate = {
  id: WHAT_THE_RIVER_KEPT_ID,
  stakes: {
    goal: 'tell the toll-payers that the river keeps what it took',
    risk: 'leave the freed ferryman to answer for it alone',
    won: 'told the toll-payers the truth, and they took it',
    lost: 'left the freed ferryman to the people he had ferried',
  },
  drawable: false,
  aboutElsewhere: true,
  name: 'What the River Kept',
  description: '{cast:vesik}, the freed ferryman, has brought three of the people who paid his toll to {name}. They want back what they paid.',
  rarityTier: 2,
  intrinsicTier: 'shaping',
  reach: 'heart',
  crudType: 'read',
  scale: 'local',
  apCost: 1,
  actorAffinities: ['individual'],
  motivations: ['mercy_ruthlessness', 'honesty_cunning'],
  supportBundle: [vesik, diehl],
  steps: [
    {
      reach: 'heart',
      duration: { min: 1, max: 2 },
      difficulty: RIVER_KEPT_DIFFICULTY,
      failBehavior: 'fail_action',
      onSuccess: [],
      onFailure: [],
      purposeLine: 'Tell them nothing is coming back',
      narrativeTemplate:
        '{cast:vesik} looks older out of the fog. He has a coat now, too big, and three people behind him who walked with him for a week. ' +
        'A woman who paid her singing voice. A man who paid the memory of his wife\'s face, and has her portrait in his pack to prove he had one. A boy who paid something he will not name and keeps touching his chest. ' +
        'Word went up and down the river that the contract was broken, and they came to the crossing for what they paid. The river gave nothing back. ' +
        '{cast:vesik} cannot tell them so. He tried, and the man with the portrait hit him. They have been told that {name} was there when it broke. ' +
        'They want {name} to say where their things went.',
      successAfterimage:
        '{name} told them plainly: the river took it and the river keeps it. The woman hummed one flat note and said it was a start. The man put the portrait away.',
      failureAfterimage:
        '{name} tried, and it came out as a promise. The three heard the promise and not the rest. They turned on the one person who had stood on the punt.',
      deal: { count: 3, tags: ['presence', 'social'] },
      nudges: [
        {
          id: 'river_kept.name_what_was_taken',
          name: 'Name What Was Taken',
          sphere: 'mind',
          essenceCost: 1,
          forecastDelta: 0.08,
          imageTag: 'generic.focus',
          effectLine: 'Have each of them say aloud exactly what they paid. A thing named is easier to grieve than a thing missing.',
          bandProse: {
            success: 'They each said it aloud. Said aloud, it was a loss and not a theft.',
            failure: 'They named it, and naming it only made them angrier that it was gone.',
          },
        },
        {
          id: 'river_kept.what_grows_back',
          name: 'Show What Grows Back',
          sphere: 'life',
          essenceCost: 2,
          forecastDelta: 0.12,
          imageTag: 'generic.warmth',
          effectLine: 'Show them what grew in the space the toll left. The woman cannot sing, but she still whistles.',
          bandProse: {
            success: 'The woman whistled without meaning to, and stopped, and laughed at herself.',
            failure: 'Nothing grew where they looked. Thirty-one years is a long time to look at a hole.',
          },
        },
      ],
      successMetadata: {
        effects: [
          { kind: 'bond_change', withAgentId: '$cast:vesik', sentimentDelta: VISITOR_TRUST_GAIN, trustDelta: VISITOR_TRUST_GAIN },
          { kind: 'reputation_tally', key: 'heart.positive', delta: 1 },
          {
            kind: 'recent_event', eventType: 'narrative',
            message: 'Three people who paid the soul ferryman\'s toll went home without what they paid, and with {cast:vesik} walking beside them.',
            significance: 0.6,
          },
        ],
      },
      failureMetadata: {
        effects: [
          { kind: 'bond_change', withAgentId: '$cast:vesik', sentimentDelta: VISITOR_TRUST_LOSS, trustDelta: VISITOR_TRUST_LOSS },
          {
            kind: 'hidden_mark', category: 'debt', severity: 0.45,
            label: 'Broke the ferryman\'s contract and left him to answer the people he ferried',
            revealFamilies: ['liminal.quest', 'heart', 'star'],
          },
          {
            kind: 'recent_event', eventType: 'narrative',
            message: 'The freed ferryman {cast:vesik} was driven off by the people who paid his toll. Nobody knows which road he took.',
            significance: 0.6,
          },
        ],
      },
    },
  ],
  narrativeTemplates: {
    initiation: '{cast:vesik} has brought three of the people who paid his toll to {name}. They want back what they paid.',
    success: '{name} told the toll-payers the river keeps what it took, and they went home with {cast:vesik}.',
    failure: '{name} could not make the toll-payers hear it, and they turned on {cast:vesik}.',
  },
  aftermathConfig: {
    branchOnStep: 0,
    variants: {},
    fallback: {
      byOutcome: {
        failure: {
          overview:
            'The man with the portrait did not hit {cast:vesik} a second time. He did not need to. The three of them stood between the ferryman and the road and told him what he was, ' +
            'and {cast:vesik} agreed with each word, which was worse. He left before dark without the coat. ' +
            'The three went home with nothing, and a story about a god who broke a bargain and would not say where the payment went.',
          changes: [
            {
              id: 'river_kept_lost_vesik_gone',
              kind: 'shell_state',
              title: '{cast:vesik}',
              detail: 'Driven off by the people he ferried for thirty-one years. Gone up some road alone, without his coat.',
              polarity: 'loss',
              concepts: [{ text: 'Driven off', entityId: '$cast:vesik', visualKind: 'agent' }],
            },
            {
              id: 'river_kept_lost_story',
              kind: 'future_hook',
              title: 'A Bargain Broken and Not Explained',
              detail: 'Up and down the river they tell it now: a god broke the ferryman\'s contract and kept quiet about the price. The god is owed for that.',
              polarity: 'loss',
              concepts: [{ text: 'owed', tooltipId: 'ui.knowledge' }],
            },
          ],
        },
      },
      overview:
        'They stayed the night. In the morning the man with the portrait asked {cast:vesik} if he knew the ford road, and {cast:vesik} said he knew every road to that river, ' +
        'and the four of them left together. Nobody got anything back. The woman was whistling at the bend.',
      changes: [
        {
          id: 'river_kept_won_vesik',
          kind: 'shell_state',
          title: '{cast:vesik}',
          detail: 'Walking the ford road with three of the people he once ferried. For the first time in thirty-one years he has company that is not the river.',
          polarity: 'gain',
          concepts: [{ text: 'company', entityId: '$cast:vesik', visualKind: 'agent' }],
        },
        {
          id: 'river_kept_won_truth',
          kind: 'reputation',
          title: 'The Toll-Payers',
          detail: 'Told the truth, and not comforted with a lie. They will say a god was honest with them.',
          polarity: 'gain',
          concepts: [{ text: 'honest', tooltipId: 'ui.knowledge' }],
        },
      ],
    },
  },
};

// ─── The Soul Ferryman: the courier without certainty ─────────────────────────

export const THE_COURIER_WITHOUT_CERTAINTY: UnifiedActionTemplate = {
  id: COURIER_WITHOUT_CERTAINTY_ID,
  stakes: {
    goal: 'get the courier to decide his own order',
    risk: 'decide it for him, and own what the order does',
    won: 'got the courier to decide his own order',
    lost: 'decided the courier\'s order for him',
  },
  drawable: false,
  aboutElsewhere: true,
  name: 'The Courier Without Certainty',
  description: '{cast:diehl}, who paid the ferryman with his certainty, carries an order he cannot decide whether to deliver. He has come to {name} to decide it for him.',
  rarityTier: 2,
  intrinsicTier: 'shaping',
  reach: 'heart',
  crudType: 'update',
  scale: 'local',
  apCost: 1,
  actorAffinities: ['individual'],
  motivations: ['courage_prudence', 'mercy_ruthlessness'],
  supportBundle: [diehl, vesik],
  steps: [
    {
      reach: 'heart',
      duration: { min: 1, max: 2 },
      difficulty: COURIER_DIFFICULTY,
      failBehavior: 'fail_action',
      onSuccess: [],
      onFailure: [],
      purposeLine: 'Make him decide it himself',
      narrativeTemplate:
        '{cast:diehl} still delivers letters. He does it well. He has stopped knowing why, and until this week that did not matter. ' +
        'This week the garrison gave him a sealed order for a village two days east, and the sergeant who sealed it laughed while he did. ' +
        '{cast:diehl} held it to a candle and read enough: the garrison will take the village\'s seed grain for the winter stores. ' +
        'Before the crossing he would have known at once what to do with that, one way or the other. Now he holds it and nothing happens inside him. ' +
        'He has found {name}, who was at the crossing, and he holds out the order and asks {name} to tell him.',
      successAfterimage:
        '{name} would not tell him. {cast:diehl} stood with the order a long time, and then said, slowly, that he would deliver it a day late and stop at the village first. It was his own idea.',
      failureAfterimage:
        '{name} told him what to do. {cast:diehl} did it at once and with relief, and thanked {name}, and asked what he should do about his horse.',
      deal: { count: 3, tags: ['presence', 'insight'] },
      nudges: [
        {
          id: 'courier.the_old_reason',
          name: 'Remember The Old Reason',
          sphere: 'time',
          essenceCost: 2,
          forecastDelta: 0.12,
          imageTag: 'generic.memory',
          effectLine: 'Give him back one morning from before the crossing, when he knew why letters mattered. Not the certainty. Just the memory of having it.',
          bandProse: {
            success: 'He remembered the morning, and something in him leaned toward the village.',
            failure: 'He remembered the morning as if it had happened to someone he used to deliver letters for.',
          },
        },
        {
          id: 'courier.hold_your_tongue',
          name: 'Hold Your Tongue',
          sphere: 'mind',
          essenceCost: 1,
          forecastDelta: 0.08,
          imageTag: 'generic.focus',
          effectLine: 'Keep {name} from answering for him. The silence has to last long enough for him to fill it.',
          bandProse: {
            success: 'The silence went on, and he filled it.',
            failure: 'The silence went on, and he only waited it out.',
          },
        },
      ],
      successMetadata: {
        effects: [
          { kind: 'bond_change', withAgentId: '$cast:diehl', sentimentDelta: VISITOR_TRUST_GAIN, trustDelta: VISITOR_TRUST_GAIN },
          { kind: 'reputation_tally', key: 'heart.positive', delta: 1 },
          {
            kind: 'recent_event', eventType: 'narrative',
            message: 'A village two days east hid half its seed grain the night before the garrison\'s order came. The courier who carried the order was a day late.',
            significance: 0.6,
          },
        ],
      },
      failureMetadata: {
        effects: [
          {
            kind: 'hidden_mark', category: 'debt', severity: 0.4,
            label: 'Decided a garrison order for a courier who could no longer decide; he will come back for the next one',
            revealFamilies: ['liminal.quest', 'heart', 'iron'],
          },
          {
            kind: 'recent_event', eventType: 'narrative',
            message: 'The courier {cast:diehl} now asks {name} before every road he takes.',
            significance: 0.55,
          },
        ],
      },
    },
  ],
  narrativeTemplates: {
    initiation: '{cast:diehl} has brought {name} a garrison order he can no longer decide about.',
    success: '{name} made {cast:diehl} decide the order himself, and he did.',
    failure: '{name} decided {cast:diehl}\'s order for him, and now he will not decide anything alone.',
  },
  aftermathConfig: {
    branchOnStep: 0,
    variants: {},
    fallback: {
      byOutcome: {
        failure: {
          overview:
            '{cast:diehl} rode east with the order and {name}\'s answer, and delivered both exactly. He came back four days later with another letter and the same face, and asked again. ' +
            'He is a very good courier. He has found something to carry his certainty for him, and he is not going to put it down.',
          changes: [
            {
              id: 'courier_lost_leaning',
              kind: 'shell_state',
              title: '{cast:diehl}',
              detail: 'Brings every choice to {name} now. The toll at the crossing took his certainty, and {name} took its place.',
              polarity: 'loss',
              concepts: [{ text: 'every choice', entityId: '$cast:diehl', visualKind: 'agent' }],
            },
            {
              id: 'courier_lost_village',
              kind: 'future_hook',
              title: 'The Order Delivered',
              detail: 'The village two days east lost its seed grain on an order {name} chose to send. It knows who carried it, and it may learn who decided.',
              polarity: 'loss',
              concepts: [{ text: 'who decided', tooltipId: 'ui.knowledge' }],
            },
          ],
        },
      },
      overview:
        '{cast:diehl} stopped at the village first and told the reeve what the order said, then rode on and delivered it a day late with an apology nobody believed. ' +
        'The garrison got half the grain it expected. {cast:diehl} does not feel sure he did right. He did it anyway, which he says is new, and not bad.',
      changes: [
        {
          id: 'courier_won_choice',
          kind: 'shell_state',
          title: '{cast:diehl}',
          detail: 'Made one decision of his own since the crossing. It did not feel like certainty. It held anyway.',
          polarity: 'gain',
          concepts: [{ text: 'one decision', entityId: '$cast:diehl', visualKind: 'agent' }],
        },
        {
          id: 'courier_won_village',
          kind: 'reputation',
          title: 'The Village Two Days East',
          detail: 'Kept half its seed grain because a courier stopped there first. They do not know why he did.',
          polarity: 'gain',
          concepts: [{ text: 'seed grain', tooltipId: 'ui.knowledge' }],
        },
      ],
    },
  },
};

// ─── Road Ambush: the captain without a company ───────────────────────────────

export const THE_CAPTAIN_WITHOUT_A_COMPANY: UnifiedActionTemplate = {
  id: CAPTAIN_WITHOUT_A_COMPANY_ID,
  stakes: {
    goal: 'put the bandit captain on an honest road',
    risk: 'send him back to the ditch with a bigger band',
    won: 'put the bandit captain on an honest road',
    lost: 'sent the bandit captain back to the ditch angrier',
  },
  drawable: false,
  aboutElsewhere: true,
  name: 'The Captain Without a Company',
  description: '{cast:dragan}, the bandit captain from the trade road, has lost his men and found {name}. He wants to know what turned the fight.',
  rarityTier: 2,
  intrinsicTier: 'shaping',
  reach: 'iron',
  crudType: 'update',
  scale: 'local',
  apCost: 1,
  actorAffinities: ['individual'],
  motivations: ['mercy_ruthlessness', 'courage_prudence'],
  supportBundle: [dragan, soraya],
  steps: [
    {
      reach: 'iron',
      duration: { min: 1, max: 2 },
      difficulty: CAPTAIN_DIFFICULTY,
      failBehavior: 'fail_action',
      onSuccess: [],
      onFailure: [],
      purposeLine: 'Give him somewhere to go',
      narrativeTemplate:
        '{cast:dragan} sits down across from {name} without asking and puts his sword on the table, hilt toward himself. ' +
        'His men left a week after the road. Not angry, he says. Just done. Six soldiers who stopped being soldiers, and then stopped being bandits, and now he does not know what they are. ' +
        'He has spent a season asking who was standing near the waymarker stones when the fight went wrong, and every answer led here. ' +
        'He does not know whether he has come to thank {name} or to settle it. He would like {name} to tell him which. ' +
        'He mentions, as if it does not matter, that {cast:soraya}\'s caravans are hiring guards.',
      successAfterimage:
        '{name} told him about the caravans. {cast:dragan} laughed at the idea of guarding the road he had blocked, and then stopped laughing, and asked where they were hiring.',
      failureAfterimage:
        '{name} said the wrong thing, or the right thing too hard. {cast:dragan} picked up the sword and left the money for his drink, exactly, to the copper.',
      deal: { count: 3, tags: ['might', 'social'] },
      nudges: [
        {
          id: 'captain.a_soldiers_word',
          name: 'Call The Soldier',
          sphere: 'force',
          essenceCost: 1,
          forecastDelta: 0.08,
          imageTag: 'generic.oath',
          effectLine: 'Speak to the soldier he was before the oak went across the road. He still answers to that.',
          bandProse: {
            success: 'He sat up straighter, the way a man does when someone uses his old rank.',
            failure: 'He heard the soldier spoken to, and told {name} that man was dead.',
          },
        },
        {
          id: 'captain.the_young_one',
          name: 'Name The Young One',
          sphere: 'spirit',
          essenceCost: 2,
          forecastDelta: 0.12,
          imageTag: 'generic.mercy',
          effectLine: 'Remind him of the youngest of his band, the one he could not hold back on the road. That one is somewhere now, on his own.',
          bandProse: {
            success: 'He said the boy\'s name, and that the boy would follow him to honest work if he asked.',
            failure: 'He said the boy\'s name, and that the boy had already found a worse captain.',
          },
        },
      ],
      successMetadata: {
        effects: [
          { kind: 'bond_change', withAgentId: '$cast:dragan', sentimentDelta: VISITOR_TRUST_GAIN, trustDelta: VISITOR_TRUST_GAIN },
          { kind: 'reputation_with', targetAgentId: '$cast:soraya', delta: 0.05 },
          {
            kind: 'recent_event', eventType: 'ripple_consequence',
            message: 'A caravan on the trade road has a new guard captain who knows exactly where an ambush would be laid.',
            significance: 0.6,
          },
        ],
      },
      failureMetadata: {
        effects: [
          { kind: 'bond_change', withAgentId: '$cast:dragan', sentimentDelta: VISITOR_TRUST_LOSS, trustDelta: VISITOR_TRUST_LOSS },
          {
            kind: 'hidden_mark', category: 'reputation_note', severity: 0.5,
            label: '{cast:dragan} came looking for honest work and left with a grudge and a new band',
            revealFamilies: ['liminal.quest', 'road', 'iron', 'shadow.retribution'],
          },
          {
            kind: 'recent_event', eventType: 'ripple_consequence',
            message: 'There is a new band on the trade road, bigger than the last, and its captain asks travellers about gods.',
            significance: 0.65,
          },
        ],
      },
    },
  ],
  narrativeTemplates: {
    initiation: '{cast:dragan} has found {name}, and wants to know what turned the fight on the trade road.',
    success: '{name} turned {cast:dragan} toward the caravans, and he went to guard the road he once blocked.',
    failure: '{cast:dragan} left {name}\'s table with his sword and a grudge, and went back to the road.',
  },
  aftermathConfig: {
    branchOnStep: 0,
    variants: {},
    fallback: {
      byOutcome: {
        failure: {
          overview:
            'He did not go far. By the next new moon there were nine of them in the birch stand above the waymarker stones, and the oak they felled this time was bigger. ' +
            '{cast:dragan} lets the merchants go now, mostly, after he has asked each one whether a god travels with them. He is waiting for a different answer than the one {name} gave.',
          changes: [
            {
              id: 'captain_lost_band',
              kind: 'future_hook',
              title: 'Nine in the Birches',
              detail: '{cast:dragan} has a new band on the trade road, bigger than the last, and a question for every traveller about gods. One day it will be {name} on that road.',
              polarity: 'loss',
              concepts: [{ text: 'a question', tooltipId: 'ui.knowledge' }],
            },
            {
              id: 'captain_lost_dragan',
              kind: 'shell_state',
              title: '{cast:dragan}',
              detail: 'Came for an answer and took a grudge instead. He knows {name}\'s face now.',
              polarity: 'loss',
              concepts: [{ text: 'a grudge', entityId: '$cast:dragan', visualKind: 'agent' }],
            },
          ],
        },
      },
      overview:
        '{cast:soraya} hired him on the second day, after he told her exactly where he would have laid the ambush on each stretch of her route and she checked two of them. ' +
        'He rides at the back of the caravan, where he can see the whole road. He has not said thank you to anyone, and does not plan to.',
      changes: [
        {
          id: 'captain_won_guard',
          kind: 'shell_state',
          title: '{cast:dragan}',
          detail: 'Guard captain on {cast:soraya}\'s caravans. Paid, sober, and still not sure what he was saved from.',
          polarity: 'gain',
          concepts: [{ text: 'Guard captain', entityId: '$cast:dragan', visualKind: 'agent' }],
        },
        {
          id: 'captain_won_road',
          kind: 'reputation',
          title: 'The Trade Road',
          detail: 'One fewer band in the birches, and a caravan that knows where the next one would wait.',
          polarity: 'gain',
          concepts: [{ text: 'One fewer band', tooltipId: 'ui.knowledge' }],
        },
      ],
    },
  },
};

// ─── The Brink Rescue: the man who was led ────────────────────────────────────

export const THE_MAN_WHO_WAS_LED: UnifiedActionTemplate = {
  id: MAN_WHO_WAS_LED_ID,
  stakes: {
    goal: 'tell the fire as it happened, without a shrine or a lie',
    risk: 'see the survivor called a liar by his own settlement',
    won: 'told the fire as it happened, and it was believed',
    lost: 'saw the survivor shamed as a liar',
  },
  drawable: false,
  aboutElsewhere: true,
  name: 'The Man Who Was Led',
  description: '{cast:survivor} tells everyone a god led him out of the fire. The shrine-keeper wants it stopped. Both want {name}, who was there, to say what happened.',
  rarityTier: 2,
  intrinsicTier: 'shaping',
  reach: 'star',
  crudType: 'read',
  scale: 'local',
  apCost: 1,
  actorAffinities: ['individual'],
  motivations: ['honesty_cunning', 'tradition_novelty'],
  supportBundle: [survivor, bystander],
  steps: [
    {
      reach: 'star',
      duration: { min: 1, max: 2 },
      difficulty: LED_DIFFICULTY,
      failBehavior: 'fail_action',
      onSuccess: [],
      onFailure: [],
      purposeLine: 'Say what happened in the fire',
      narrativeTemplate:
        '{cast:survivor} has told the story of the fire forty times. Every telling the door is clearer and the hand that showed it to him is bigger. ' +
        'People come from two villages over to hear it. Some leave bread. One left a candle in the shape of a hand, which {cast:survivor} thinks is too much and keeps anyway. ' +
        'The shrine-keeper says a man who was lucky in a fire is calling himself chosen, and that this is how false gods start. ' +
        '{cast:bystander} held the rope that day and says nothing to anyone. ' +
        'They have sent for {name}, who was there, to say in front of everyone what happened.',
      successAfterimage:
        '{name} told it small and exact: the smoke, the beam, the door that was there when it should not have been. No hand. People believed it more for that.',
      failureAfterimage:
        '{name} told it, and the shrine-keeper found the one place where it did not match {cast:survivor}\'s fortieth telling, and stood on it.',
      deal: { count: 3, tags: ['lore', 'presence'] },
      nudges: [
        {
          id: 'led.the_smoke_as_it_was',
          name: 'Show The Smoke',
          sphere: 'time',
          essenceCost: 2,
          forecastDelta: 0.12,
          imageTag: 'generic.memory',
          effectLine: 'Give back the minute in the fire exactly as it went, before forty tellings wore it smooth.',
          bandProse: {
            success: 'The minute came back with all its ugly details, and the details are what convinced them.',
            failure: 'The minute came back, and it was smaller than the story, and the crowd heard the difference.',
          },
        },
        {
          id: 'led.a_small_sign',
          name: 'Light The Candle',
          sphere: 'light',
          essenceCost: 2,
          forecastDelta: 0.1,
          imageTag: 'generic.light',
          effectLine: 'While {name} speaks, let the candle shaped like a hand catch light by itself. Just once.',
          bandProse: {
            success: 'The candle caught. Nobody said anything. The shrine-keeper sat down.',
            failure: 'The candle caught, and the shrine-keeper said that was exactly how the false ones did it.',
          },
        },
      ],
      successMetadata: {
        effects: [
          { kind: 'reputation_tally', key: 'star.positive', delta: 1 },
          { kind: 'bond_change', withAgentId: '$cast:survivor', sentimentDelta: VISITOR_TRUST_GAIN, trustDelta: VISITOR_TRUST_GAIN },
          {
            kind: 'recent_event', eventType: 'narrative',
            message: 'People still come to hear how {cast:survivor} was led out of the fire. The story is shorter now, and they leave bread at the shrine as well.',
            significance: 0.6,
          },
        ],
      },
      failureMetadata: {
        effects: [
          { kind: 'reputation_tally', key: 'star.negative', delta: 1 },
          {
            kind: 'hidden_mark', category: 'debt', severity: 0.4,
            label: 'Was called to back {cast:survivor}\'s story of being led from the fire, and the story broke in public',
            revealFamilies: ['liminal.quest', 'star', 'shrine'],
          },
          {
            kind: 'recent_event', eventType: 'narrative',
            message: 'The settlement has stopped asking {cast:survivor} about the fire. The candle shaped like a hand is in the midden.',
            significance: 0.55,
          },
        ],
      },
    },
  ],
  narrativeTemplates: {
    initiation: '{cast:survivor} says a god led him out of the fire. {name} has been asked to say what happened.',
    success: '{name} told the fire as it happened, and the settlement believed {cast:survivor}.',
    failure: '{name} could not hold the story up, and {cast:survivor} was shamed as a liar.',
  },
  aftermathConfig: {
    branchOnStep: 0,
    variants: {},
    fallback: {
      byOutcome: {
        failure: {
          overview:
            'The shrine-keeper did not gloat. That was the worst of it. He said a frightened man had made a story bigger than it was, and that it was forgivable, and everyone forgave {cast:survivor} at once. ' +
            '{cast:survivor} stopped telling it. {cast:bystander}, who had held the rope, went to the shrine-keeper afterward and said it had happened the way {cast:survivor} said. He did not write that down.',
          changes: [
            {
              id: 'led_lost_survivor',
              kind: 'shell_state',
              title: '{cast:survivor}',
              detail: 'Forgiven in public for a story he still believes. He has stopped telling it, and has not stopped believing it.',
              polarity: 'loss',
              concepts: [{ text: 'Forgiven in public', entityId: '$cast:survivor', visualKind: 'agent' }],
            },
            {
              id: 'led_lost_shrine',
              kind: 'future_hook',
              title: 'The Shrine-Keeper\'s Account',
              detail: 'The settlement\'s shrine now teaches that a god in a fire is a frightened man\'s story. The next sign there will have to work harder.',
              polarity: 'loss',
              concepts: [{ text: 'a sign', tooltipId: 'ui.knowledge' }],
            },
          ],
        },
      },
      overview:
        'The shrine-keeper asked {name} three questions and got three short answers, and then said that he had heard many stories of gods and that this was the first one that had sounded like a fire. ' +
        'He let {cast:survivor} tell it at the shrine on feast days, once, and not longer than the time a candle takes to catch. ' +
        '{cast:survivor} keeps to that. People come anyway.',
      changes: [
        {
          id: 'led_won_story',
          kind: 'reputation',
          title: 'The Story of the Fire',
          detail: 'Told at the shrine on feast days, short and exact. A few people in the settlement now leave something for a god who did not need a big story.',
          polarity: 'gain',
          concepts: [{ text: 'feast days', tooltipId: 'ui.knowledge' }],
        },
        {
          id: 'led_won_survivor',
          kind: 'shell_state',
          title: '{cast:survivor}',
          detail: 'Believed. He tells it once a feast day, and spends the rest of the extra morning like anyone else.',
          polarity: 'gain',
          concepts: [{ text: 'Believed', entityId: '$cast:survivor', visualKind: 'agent' }],
        },
      ],
    },
  },
};

// ─── The Brink Rescue: the second threshold ───────────────────────────────────

export const THE_SECOND_THRESHOLD: UnifiedActionTemplate = {
  id: SECOND_THRESHOLD_ID,
  stakes: {
    goal: 'send her into the shaft knowing which nerve is her own',
    risk: 'send her down on borrowed nerve that runs out halfway',
    won: 'sent her down on her own nerve, and she came back up',
    lost: 'sent her down on borrowed nerve, and it ran out halfway',
  },
  drawable: false,
  aboutElsewhere: true,
  name: 'The Second Threshold',
  description: '{cast:bystander}, who went into the fire with a rope, has offered to go down a collapsed shaft for two trapped children. First she wants {name} to tell her whether the courage was hers.',
  rarityTier: 2,
  intrinsicTier: 'shaping',
  reach: 'heart',
  crudType: 'update',
  scale: 'local',
  apCost: 1,
  actorAffinities: ['individual'],
  motivations: ['courage_prudence', 'sacrifice_survival'],
  supportBundle: [bystander, survivor],
  steps: [
    {
      reach: 'heart',
      duration: { min: 1, max: 2 },
      difficulty: THRESHOLD_DIFFICULTY,
      failBehavior: 'fail_action',
      onSuccess: [],
      onFailure: [],
      purposeLine: 'Tell her what was hers',
      narrativeTemplate:
        'Two children went into an old shaft after a dog and the shaft came down behind them. They can be heard. The opening is too narrow for anyone who has done a day\'s digging, and {cast:bystander} is small. ' +
        'She said yes before anyone finished asking. Then she walked a day to find {name}, because she has a question and she will not go down without the answer. ' +
        '"At the fire, something pushed me through the door. I felt it. Will it be there in the shaft?" ' +
        'She is not asking for a promise. She is asking how much of what she did was hers, so she knows how much she has to bring.',
      successAfterimage:
        '{name} told her the truth: the push got her to the door, and she was the one who went through it. She nodded, tied the rope herself and went down.',
      failureAfterimage:
        '{name} told her it would be there. She went down sure of it, and forty feet in, in the dark, she stopped being sure.',
      deal: { count: 3, tags: ['presence', 'peril'] },
      nudges: [
        {
          id: 'threshold.what_was_yours',
          name: 'Show Her Own Courage',
          sphere: 'mind',
          essenceCost: 1,
          forecastDelta: 0.08,
          imageTag: 'generic.focus',
          effectLine: 'Show her the fire again, with the push taken out. She still crossed the room with the rope.',
          bandProse: {
            success: 'She saw herself cross the room, and that was all she needed.',
            failure: 'She saw herself at the door, and only remembered standing there.',
          },
        },
        {
          id: 'threshold.a_steady_hand',
          name: 'Steady Her Hands',
          sphere: 'force',
          essenceCost: 2,
          forecastDelta: 0.12,
          imageTag: 'generic.strength',
          effectLine: 'Put a little weight behind her hands on the rope. Not courage, only grip.',
          bandProse: {
            success: 'Her hands held the rope as if they had been doing it for years.',
            failure: 'Her hands held. It was not her hands that gave out.',
          },
        },
      ],
      successMetadata: {
        effects: [
          { kind: 'bond_change', withAgentId: '$cast:bystander', sentimentDelta: VISITOR_TRUST_GAIN, trustDelta: VISITOR_TRUST_GAIN },
          { kind: 'reputation_tally', key: 'heart.positive', delta: 1 },
          {
            kind: 'recent_event', eventType: 'narrative',
            message: '{cast:bystander} came up out of the collapsed shaft with two children and a dog. She says she did it herself, and she is right.',
            significance: 0.65,
          },
        ],
      },
      failureMetadata: {
        effects: [
          { kind: 'bond_change', withAgentId: '$cast:bystander', sentimentDelta: VISITOR_TRUST_LOSS, trustDelta: VISITOR_TRUST_LOSS },
          { kind: 'apply_condition', conditionTraitId: 'trait.condition.shaken', targetAgentId: '$cast:bystander' },
          {
            kind: 'hidden_mark', category: 'debt', severity: 0.5,
            label: 'Promised {cast:bystander} a push in the dark that was not there',
            revealFamilies: ['liminal.quest', 'iron', 'star'],
          },
          {
            kind: 'recent_event', eventType: 'narrative',
            message: 'The miners dug the two children out of the old shaft after three days, and {cast:bystander} with them. She will not say what happened forty feet down.',
            significance: 0.6,
          },
        ],
      },
    },
  ],
  narrativeTemplates: {
    initiation: '{cast:bystander} will go down a collapsed shaft for two children, once {name} tells her whether the courage at the fire was hers.',
    success: '{cast:bystander} went into the shaft on her own nerve and came back with both children.',
    failure: '{cast:bystander} went down on a promise from {name}, and the promise ran out in the dark.',
  },
  aftermathConfig: {
    branchOnStep: 0,
    variants: {},
    fallback: {
      byOutcome: {
        failure: {
          overview:
            'She froze forty feet down, at the place where the shaft turns. The children could hear her and she could hear them and none of them could move. ' +
            'The miners dug for three days and brought all three out grey and alive. One of the children lost two fingers to the cold. ' +
            '{cast:bystander} has gone back to the well. She does not speak to anyone about gods.',
          changes: [
            {
              id: 'threshold_lost_bystander',
              kind: 'shell_state',
              title: '{cast:bystander}',
              detail: 'Froze in the dark, waiting for a push {name} said would come. She knows now how much was hers, and it was less than she hoped.',
              polarity: 'loss',
              concepts: [{ text: 'Froze in the dark', entityId: '$cast:bystander', visualKind: 'agent' }],
            },
            {
              id: 'threshold_lost_children',
              kind: 'future_hook',
              title: 'Three Days Under',
              detail: 'Two children came out alive and one of them less whole. Their families know who went down and stopped, and who told her she would not stop.',
              polarity: 'loss',
              concepts: [{ text: 'who told her', tooltipId: 'ui.knowledge' }],
            },
          ],
        },
      },
      overview:
        'She came up first with the smaller child tied to her back, and went down again for the other, and the second time she did not ask anyone anything. ' +
        'The dog came up on its own an hour later, offended. The miners have asked {cast:bystander} to join them. She has said she will think about it, which in that settlement means yes.',
      changes: [
        {
          id: 'threshold_won_bystander',
          kind: 'shell_state',
          title: '{cast:bystander}',
          detail: 'Went down twice, the second time without asking. The courage at the fire was borrowed. This was hers.',
          polarity: 'gain',
          concepts: [{ text: 'Went down twice', entityId: '$cast:bystander', visualKind: 'agent' }],
        },
        {
          id: 'threshold_won_children',
          kind: 'reputation',
          title: 'The Two Children',
          detail: 'Brought up whole, and the dog. Two families who will remember who went down.',
          polarity: 'gain',
          concepts: [{ text: 'Brought up whole', tooltipId: 'ui.knowledge' }],
        },
      ],
    },
  },
};

// ─── Flawed Steel: the audit reaches the forge ────────────────────────────────

export const THE_AUDIT_REACHES_THE_FORGE: UnifiedActionTemplate = {
  id: AUDIT_REACHES_THE_FORGE_ID,
  stakes: {
    goal: 'make the guild hear the whole of the forge-master\'s old flaw',
    risk: 'see the forge-master lose the stamp',
    won: 'made the guild hear the whole of it, and the stamp was kept',
    lost: 'watched the guild break the forge-master\'s stamp',
  },
  drawable: false,
  aboutElsewhere: true,
  name: 'The Audit Reaches the Forge',
  description: 'The guild audit that the forge-master asked for has found a flaw in a blade {cast:maren_ironhewn} made twenty years ago. {cast:maren_ironhewn} has come to ask {name} to stand witness.',
  rarityTier: 2,
  intrinsicTier: 'shaping',
  reach: 'stone',
  crudType: 'read',
  scale: 'local',
  apCost: 1,
  actorAffinities: ['individual'],
  motivations: ['honesty_cunning', 'tradition_novelty'],
  supportBundle: [maren, torve],
  steps: [
    {
      reach: 'stone',
      duration: { min: 1, max: 2 },
      difficulty: AUDIT_DIFFICULTY,
      failBehavior: 'fail_action',
      onSuccess: [],
      onFailure: [],
      purposeLine: 'Make the elders hear all of it',
      narrativeTemplate:
        'The audit was {cast:maren_ironhewn}\'s own idea, after the apprentice\'s bad blades. Every apprentice\'s work, checked. The elders liked it so much that they checked the masters\' work too. ' +
        'In a farmer\'s loft they found a sword with {cast:maren_ironhewn}\'s stamp on it and the same flaw in the steel: cooled too fast, brittle at the hilt. It is twenty years old. ' +
        '{cast:maren_ironhewn} remembers making it. Remembers the winter, and the fuel running short, and deciding it would do. ' +
        'The hearing is in three days. The elders can break a stamp. {cast:maren_ironhewn} does not want {name} to lie for the forge. {cast:maren_ironhewn} wants someone in the room who will make the elders hear the whole of it, the winter included.',
      successAfterimage:
        '{name} made them hear the winter, the fuel and the choice. The eldest elder said that he had cooled a blade too fast that same winter, and that nobody had audited him.',
      failureAfterimage:
        '{name} told the elders about the winter. They wrote it down as an excuse.',
      deal: { count: 3, tags: ['lore', 'social'] },
      nudges: [
        {
          id: 'audit.that_winter',
          name: 'Remember That Winter',
          sphere: 'time',
          essenceCost: 2,
          forecastDelta: 0.12,
          imageTag: 'generic.memory',
          effectLine: 'Bring that winter into the room: the cold, the empty fuel store, every smith in the district short. The elders were there too.',
          bandProse: {
            success: 'Two of the elders went quiet, remembering their own empty fuel stores.',
            failure: 'The elders remembered the winter, and remembered that they had made do without cutting corners.',
          },
        },
        {
          id: 'audit.the_steel_itself',
          name: 'Test The Old Steel',
          sphere: 'matter',
          essenceCost: 1,
          forecastDelta: 0.08,
          imageTag: 'generic.matter',
          effectLine: 'Let the old sword show what it is: one bad blade among four hundred good ones, all stamped the same.',
          bandProse: {
            success: 'Somebody fetched three more of the forge\'s old blades. They rang true.',
            failure: 'The old sword cracked when they tested it, in front of everyone.',
          },
        },
      ],
      successMetadata: {
        effects: [
          { kind: 'bond_change', withAgentId: '$cast:maren_ironhewn', sentimentDelta: VISITOR_TRUST_GAIN, trustDelta: VISITOR_TRUST_GAIN },
          { kind: 'reputation_tally', key: 'stone.positive', delta: 1 },
          {
            kind: 'recent_event', eventType: 'narrative',
            message: 'The guild kept {cast:maren_ironhewn}\'s stamp, and added a rule that every master\'s work is audited once in ten years. The elders\' own work first.',
            significance: 0.6,
          },
        ],
      },
      failureMetadata: {
        effects: [
          { kind: 'bond_change', withAgentId: '$cast:maren_ironhewn', sentimentDelta: VISITOR_TRUST_LOSS, trustDelta: 0 },
          {
            kind: 'hidden_mark', category: 'debt', severity: 0.45,
            label: 'Stood witness for {cast:maren_ironhewn} at the guild hearing, and the stamp was broken anyway',
            revealFamilies: ['crafting', 'stone', 'investigation'],
          },
          {
            kind: 'recent_event', eventType: 'narrative',
            message: 'The guild broke {cast:maren_ironhewn}\'s stamp. The forge still works. Its blades now go out unmarked, and cheaper.',
            significance: 0.6,
          },
        ],
      },
    },
  ],
  narrativeTemplates: {
    initiation: 'The guild audit has found a twenty-year-old flaw in {cast:maren_ironhewn}\'s own work. {name} is asked to stand witness.',
    success: '{name} made the guild hear the whole of {cast:maren_ironhewn}\'s old flaw, and the stamp was kept.',
    failure: 'The guild broke {cast:maren_ironhewn}\'s stamp, with {name} standing witness.',
  },
  aftermathConfig: {
    branchOnStep: 0,
    variants: {},
    fallback: {
      byOutcome: {
        failure: {
          overview:
            'They broke the stamp with a hammer in the guild hall, which is the custom, and gave {cast:maren_ironhewn} the two halves, which is also the custom. ' +
            '{cast:maren_ironhewn} hung them over the forge door. The blades go out unmarked now and sell for a third less. ' +
            'The audit {cast:maren_ironhewn} asked for has found two more masters since. Nobody has thanked {cast:maren_ironhewn} for it.',
          changes: [
            {
              id: 'audit_lost_stamp',
              kind: 'shell_state',
              title: '{cast:maren_ironhewn}',
              detail: 'Stamp broken by the guild for a blade made twenty years ago. Still the best smith in the district, and now the cheapest.',
              polarity: 'loss',
              concepts: [{ text: 'Stamp broken', entityId: '$cast:maren_ironhewn', visualKind: 'agent' }],
            },
            {
              id: 'audit_lost_guild',
              kind: 'future_hook',
              title: 'The Audit Rolls On',
              detail: 'The guild\'s audit has found two more masters since, and the district is learning to fear honesty. Somebody will want it stopped.',
              polarity: 'mixed',
              concepts: [{ text: 'stopped', tooltipId: 'ui.knowledge' }],
            },
          ],
        },
      },
      overview:
        'The elders kept the stamp. They made {cast:maren_ironhewn} buy back the old sword from the farmer at the price of a new one, and hang it in the guild hall with a card that says what it is. ' +
        '{cast:maren_ironhewn} says the card is the worst punishment a smith has ever been given and seems pleased about it.',
      changes: [
        {
          id: 'audit_won_stamp',
          kind: 'shell_state',
          title: '{cast:maren_ironhewn}',
          detail: 'Stamp kept. One bad blade, twenty years old, hangs in the guild hall with an honest card under it.',
          polarity: 'gain',
          concepts: [{ text: 'Stamp kept', entityId: '$cast:maren_ironhewn', visualKind: 'agent' }],
        },
        {
          id: 'audit_won_guild',
          kind: 'reputation',
          title: 'The Craft Guild',
          detail: 'Audits every master once in ten years now, the elders first. The district\'s steel is better for it.',
          polarity: 'gain',
          concepts: [{ text: 'once in ten years', tooltipId: 'ui.knowledge' }],
        },
      ],
    },
  },
};

// ─── Flawed Steel: the captain brings a blade ─────────────────────────────────

export const THE_CAPTAIN_BRINGS_A_BLADE: UnifiedActionTemplate = {
  id: CAPTAIN_BRINGS_A_BLADE_ID,
  stakes: {
    goal: 'give the captain the true count of the bad blades',
    risk: 'watch the Greycloaks take it out of the forge',
    won: 'gave the captain the true count, and the forge stood',
    lost: 'watched the Greycloaks take the count out of the forge',
  },
  drawable: false,
  aboutElsewhere: true,
  name: 'The Captain Brings a Blade',
  description: '{cast:torve_ashgrip} has come back with a broken sword from the apprentice\'s hidden batch and the name of the man who died holding it.',
  rarityTier: 2,
  intrinsicTier: 'shaping',
  reach: 'iron',
  crudType: 'update',
  scale: 'local',
  apCost: 1,
  actorAffinities: ['individual'],
  motivations: ['honesty_cunning', 'courage_prudence'],
  supportBundle: [torve, maren],
  steps: [
    {
      reach: 'iron',
      duration: { min: 1, max: 2 },
      difficulty: BLADE_DIFFICULTY,
      failBehavior: 'fail_action',
      onSuccess: [],
      onFailure: [],
      purposeLine: 'Give him the true count',
      narrativeTemplate:
        '{cast:torve_ashgrip} puts the sword on the table in two pieces. It broke at the hilt, which is where the apprentice\'s blades break. ' +
        'The man holding it was called Ost. He had been with the Greycloaks eleven years. He died at a river crossing with a hilt in his hand and nothing on the end of it. ' +
        '{cast:torve_ashgrip} has worked out that the forge lied about how many bad blades went out. {cast:torve_ashgrip} does not know the number, and has twenty Greycloaks outside who would like to find it by counting the forge\'s racks with their boots. ' +
        '{cast:maren_ironhewn} has sent for {name}. Someone has to give the captain the true count, and make it the end of the matter and not the start.',
      successAfterimage:
        '{name} gave him the number, all of it, and the names of the other men carrying those blades. {cast:torve_ashgrip} wrote the names down and went to find them before anyone else died.',
      failureAfterimage:
        '{name} gave him a number. {cast:torve_ashgrip} heard that it was a number and not the number, and went outside to his twenty men.',
      deal: { count: 3, tags: ['might', 'social'] },
      nudges: [
        {
          id: 'blade.the_ledger',
          name: 'Find The Ledger',
          sphere: 'mind',
          essenceCost: 2,
          forecastDelta: 0.12,
          imageTag: 'generic.focus',
          effectLine: 'Find the apprentice\'s own tally, scratched inside a drawer at the forge. Every bad blade, and who bought it.',
          bandProse: {
            success: 'The tally was there, in the apprentice\'s small hand, and it ended the argument.',
            failure: 'The tally was there, and half of it had been sanded off.',
          },
        },
        {
          id: 'blade.stand_between',
          name: 'Stand Between',
          sphere: 'force',
          essenceCost: 1,
          forecastDelta: 0.08,
          imageTag: 'generic.ward',
          effectLine: 'Stand {name} in the forge door, where the Greycloaks would have to go through. They will listen longer to someone in their way.',
          bandProse: {
            success: 'The Greycloaks stopped at the door, and stayed stopped long enough to hear the number.',
            failure: 'The Greycloaks stopped at the door, and then remembered there were twenty of them.',
          },
        },
      ],
      successMetadata: {
        effects: [
          { kind: 'reputation_with', targetAgentId: '$cast:torve_ashgrip', delta: 0.08 },
          { kind: 'reputation_tally', key: 'iron.positive', delta: 1 },
          {
            kind: 'recent_event', eventType: 'narrative',
            message: 'The Greycloaks are recalling every blade from {cast:maren_ironhewn}\'s forge by name, and the forge is reforging them at its own cost.',
            significance: 0.6,
          },
        ],
      },
      failureMetadata: {
        effects: [
          { kind: 'reputation_with', targetAgentId: '$cast:torve_ashgrip', delta: -0.1 },
          { kind: 'bond_change', withAgentId: '$cast:maren_ironhewn', sentimentDelta: VISITOR_TRUST_LOSS, trustDelta: VISITOR_TRUST_LOSS },
          {
            kind: 'plant_compulsion', targetAgentId: '$actor',
            encounterBias: { trade: -0.3, duel: -0.2 },
            durationTicks: LOSS_COMPULSION_TICKS,
            narrativeHook: 'Saw a forge emptied by mercenaries over a lie, and wary of deals and fights since.',
          },
          {
            kind: 'recent_event', eventType: 'ripple_consequence',
            message: 'The Greycloaks counted {cast:maren_ironhewn}\'s racks with their boots. Nothing was burned. Nothing was left either.',
            significance: 0.65,
          },
        ],
      },
    },
  ],
  narrativeTemplates: {
    initiation: '{cast:torve_ashgrip} has come back with a broken blade and a dead man\'s name, and wants the true count.',
    success: '{name} gave {cast:torve_ashgrip} the true count, and the forge stood.',
    failure: '{name} could not give {cast:torve_ashgrip} a count he believed, and the Greycloaks took it out of the forge.',
  },
  aftermathConfig: {
    branchOnStep: 0,
    variants: {},
    fallback: {
      byOutcome: {
        failure: {
          overview:
            'They did not burn it. {cast:torve_ashgrip} was careful about that. They took every blade on the racks, every bar of steel in the store, both anvils and the good tongs, and counted each piece out loud in the yard. ' +
            'Then {cast:torve_ashgrip} told the street why. {cast:maren_ironhewn} stood in the empty forge afterward and asked {name} what the god had wanted to happen, and did not wait for an answer.',
          changes: [
            {
              id: 'blade_lost_forge',
              kind: 'shell_state',
              title: '{cast:maren_ironhewn}',
              detail: 'The forge is standing and empty: no stock, no steel, no anvils. The secret is out, and told by the man whose friend it killed.',
              polarity: 'loss',
              concepts: [{ text: 'standing and empty', entityId: '$cast:maren_ironhewn', visualKind: 'agent' }],
            },
            {
              id: 'blade_lost_greycloaks',
              kind: 'future_hook',
              title: 'Ost\'s Name',
              detail: 'The Greycloaks tell the story of Ost and the hidden blades in every town on their road, and {name} is in it.',
              polarity: 'loss',
              concepts: [{ text: 'the story', tooltipId: 'ui.knowledge' }],
            },
          ],
        },
      },
      overview:
        '{cast:torve_ashgrip} found four of the other men carrying the apprentice\'s blades before they needed them. The fifth had already sold his. ' +
        '{cast:maren_ironhewn} is reforging every one at the forge\'s own cost, which will take most of a year and most of the forge\'s savings. ' +
        '{cast:torve_ashgrip} came back once to collect a blade, looked at it a long time, and said Ost would have liked it.',
      changes: [
        {
          id: 'blade_won_torve',
          kind: 'reputation',
          title: '{cast:torve_ashgrip}',
          detail: 'Got the true count and the names, and went to save the men still carrying bad steel. He does not forgive the lie. He respects the count.',
          polarity: 'mixed',
          concepts: [{ text: 'the true count', entityId: '$cast:torve_ashgrip', visualKind: 'agent' }],
        },
        {
          id: 'blade_won_forge',
          kind: 'shell_state',
          title: '{cast:maren_ironhewn}',
          detail: 'Reforging every hidden bad blade at the forge\'s own cost. Poorer for a year, and finished with secrets.',
          polarity: 'mixed',
          concepts: [{ text: 'at the forge\'s own cost', entityId: '$cast:maren_ironhewn', visualKind: 'agent' }],
        },
      ],
    },
  },
};

export const KEPT_PROMISES: readonly UnifiedActionTemplate[] = [
  WHAT_THE_RIVER_KEPT,
  THE_COURIER_WITHOUT_CERTAINTY,
  THE_CAPTAIN_WITHOUT_A_COMPANY,
  THE_MAN_WHO_WAS_LED,
  THE_SECOND_THRESHOLD,
  THE_AUDIT_REACHES_THE_FORGE,
  THE_CAPTAIN_BRINGS_A_BLADE,
];
