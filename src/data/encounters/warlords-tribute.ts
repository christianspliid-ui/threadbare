/**
 * Warlord's Tribute — reputation-gated encounter, Iron reach, required-positive.
 *
 * Gate: requiredTargetTraits: ['trait.reputation.iron.positive'].
 * Pattern: required-positive — encounter surfaces only for agents with recognized martial honor.
 *
 * THR-32: First tranche of reputation-gated content.
 *
 * ─── The mortal decides (THR-2159, THR-866 pattern) ──────────────────
 *
 * The god no longer clicks an ending. Step 0 was three cards whose ids were the
 * aftermath keys ("Accept the tribute." / "Demand their oath instead."), so the
 * click picked the ending. Now the fork is a three-way route decision
 * (`decidedBy.routes`, THR-898): the mortal takes the course they are good at
 * and inclined to, and the god argues with a composed hand.
 *
 * - Fork: route mode, three courses toward one door (the tribute changes hands).
 *   - `accept_the_tribute` — Heart, `loyalty_ambition` +: take the gift and the
 *     alliance it implies.
 *   - `demand_the_oath` — Iron, `mercy_ruthlessness` −: press past the gift for
 *     a binding.
 *   - `withdraw_your_hand` — Stone, `courage_prudence` −: let the exchange stay
 *     a clean courtesy.
 * - Route keys are the old variant keys, so aftermath and `stakes.arms` keep
 *   their keys; only the choosing moved.
 * - `aftermathConfig.branchOnStep` stays 0, the deciding step (THR-979).
 * - The step-1 prose is re-voiced so the mortal does it, not the god.
 */

import { SOMEBODY_KNOCKS_ID } from './name-sequels';
import { ACCEPT_LOST, OATH_LOST, WITHDRAWN_LOST } from './reputation-loss-endings';
import type { UnifiedActionTemplate, ActionStep, ActionStepBranch } from '../../types/unifiedAction';
import type {
  EncounterSupportBundle,
  EncounterSupportActorSpec,
  EncounterSupportLocationSpec,
} from '../../types/encounter';
import { parseEncounterContract } from '../encounter-contract-validators';
import type {
  EncounterChoiceReach,
  EncounterContract,
} from '../../types/encounter-contract';
import { MORAL_AXIS_POLES_BY_REACH, QUINTESSENCE_POLES } from '../../types/encounter-contract';
import { MEANS_STEP, MEANS_STEP_BIG } from '../mortal-means-constants';
import { W_PROSPERITY } from '../economy-shift-constants';

// ─── Support Bundle ──────────────────────────────────────────────

const warlordSpec: EncounterSupportActorSpec = {
  kind: 'actor',
  key: 'warlord',
  delivery: 'lazy-materialize-on-trigger',
  persistence: 'must-persist',
  reuseNpcRoles: ['warlord', 'captain', 'commander', 'mercenary'],
  supportRole: 'warlord',
  spawnNpcRole: 'mercenary',
  spawnName: 'the Warlord',
  // THR-1944 — a minted Warlord leads the free company, so the oath the mortal demands
  // has a company to swear (`faction_broker_fealty` reads the Warlord's `member_of`).
  factionDefId: 'mercenary_company',
};

const hallSpec: EncounterSupportLocationSpec = {
  kind: 'location',
  key: 'hall',
  delivery: 'pre-seeded',
  persistence: 'must-persist',
  sublocationTypeId: 'great-hall',
  fallbackName: 'The Warlord\'s Hall',
};

const SUPPORT_BUNDLE: EncounterSupportBundle = [warlordSpec, hallSpec];

// ─── Steps ───────────────────────────────────────────────────────

const step0TheHall: ActionStep = {
  reach: 'iron',
  duration: { min: 2, max: 3 },
  difficulty: 0,
  onSuccess: [],
  onFailure: [],
  failBehavior: 'continue_weakened',
  narrativeTemplate:
    'Forty men were eating in the warlord\'s hall when {actor} walked in, and then forty men were ' +
    'not eating. The guards at the door had stepped aside without being told to.\n\n' +
    '{cast:warlord} sat at the far end on a big oak chair and looked {actor} over, the way a ' +
    'butcher looks at a bull that is not tied up. "The {title}," the warlord said. "I had a ' +
    'brother-in-law at the ford. He said you were taller."\n\n' +
    'A wave of the hand cleared the nearest benches. On the table lay a purse, a short sword in ' +
    'a new sheath, and a third place set for supper. The warlord would sooner buy {actor} than ' +
    'fight {them}, and was not embarrassed about it.',
  successAfterimage: '{actor} sat down. The hall began to eat again, quietly.',
  failureAfterimage: '{actor} stayed on {their} feet too long. A few of the men started to look at the odds.',
  successAtCostAfterimage: '{actor} sat down. One lieutenant did not go back to his food, and kept a hand on his hilt.',
  criticalSuccessAfterimage:
    '{actor} sat down and had already seen which of the forty would get up, and which would only ' +
    'shout.',
  criticalFailureAfterimage: '{actor} knocked over a cup sitting down. Somebody laughed, and it was not a friendly laugh.',
  purposeLine: 'Read the hall',
  // THR-2159 — the fork's argument. Two specials naming two of the three routes;
  // the restraint route is argued by its axis (`courage_prudence`) through the
  // Repertoire fill and by the mortal's own Stone capability.
  nudges: [
    {
      id: 'tribute.weigh_the_blade',
      name: 'The Captain\'s Sword',
      essenceCost: 1,
      forecastDelta: 0.06,
      poleLean: { route: 'accept_the_tribute' },
      effectLine: 'Let them feel what the sword means. A gift this plain argues for taking it.',
      bandProse: {
        success: '{actor} saw what the sword was for, and reached for it.',
        failure: '{actor} looked at the sword, and wondered who had worn it last.',
      },
    },
    {
      id: 'tribute.mark_the_weakness',
      name: 'A Cornered Man',
      essenceCost: 1,
      forecastDelta: 0.06,
      poleLean: { route: 'demand_the_oath' },
      effectLine: 'Show them how few of the forty would get up. A captain in doubt argues for an oath.',
      bandProse: {
        success: '{actor} counted the men who would really get up, and it was not many.',
        failure: '{actor} counted the men who would really get up, and lost count.',
      },
    },
  ],
  deal: { count: 3, tags: ['presence', 'might'] },
};

const step1AcceptTribute: ActionStep = {
  reach: 'iron',
  duration: { min: 3, max: 4 },
  difficulty: 0.40,
  difficultyContext: 'intel_sensitive',
  onSuccess: [
    {
      op: 'update_node',
      nodeId: '$target',
      changes: { reputationDelta: 0.05 },
    },
  ],
  onFailure: [
    {
      op: 'update_node',
      nodeId: '$target',
      changes: { reputationDelta: -0.05 },
    },
  ],
  failBehavior: 'continue_weakened',
  narrativeTemplate:
    '{actor} picked up the sword and left the purse where it was for the moment.\n\n' +
    'In this hall a purse makes you hired. The sword is different. A captain gives one to ' +
    'somebody he wants beside him, and everybody on the benches knew it, and they had all ' +
    'stopped chewing again.\n\n' +
    '"If I wear this," {actor} said, "and somebody comes for you, I come too. And the same for ' +
    'me." The warlord had only meant to be polite. Now it had to be answered in front of forty ' +
    'people.',
  successMetadata: { reputationDelta: 0.05 },
  failureMetadata: { reputationDelta: -0.05 },
  successAfterimage: '"Done," said the warlord, and filled {actor}\'s cup personally.',
  failureAfterimage: '"Let\'s say so," said the warlord, a moment late, and looked at the purse.',
};

const step1DemandOath: ActionStep = {
  reach: 'iron',
  duration: { min: 3, max: 4 },
  difficulty: 0.55,
  difficultyContext: 'intel_sensitive',
  onSuccess: [
    {
      op: 'update_node',
      nodeId: '$target',
      changes: { reputationDelta: -0.05 },
    },
  ],
  onFailure: [
    {
      op: 'update_node',
      nodeId: '$target',
      changes: { reputationDelta: -0.15 },
    },
  ],
  failBehavior: 'fail_action',
  narrativeTemplate:
    '{actor} pushed the purse and the sword back across the table. "I don\'t want a present," ' +
    '{they} said. "I want your oath. Out loud. Here."\n\n' +
    'Somebody dropped a knife. The warlord did not move at all. There were forty men in the ' +
    'hall, and {actor} was one person sitting down, and both of them were working out how many ' +
    'of the forty would really get up.\n\n' +
    '"I\'d have three conditions," the warlord said at last. "You can have one," said {actor}.',
  successMetadata: { reputationDelta: -0.05 },
  failureMetadata: { reputationDelta: -0.15 },
  successAfterimage:
    'The warlord stood up, put a fist to the chest and swore it. None of the lieutenants looked ' +
    'at each other.',
  failureAfterimage: '"No," the warlord said, and all over the hall benches scraped back.',
};

const step1WithdrawHand: ActionStep = {
  reach: 'iron',
  duration: { min: 2, max: 3 },
  difficulty: 0.20,
  onSuccess: [],
  onFailure: [],
  failBehavior: 'continue_weakened',
  narrativeTemplate:
    '{actor} took the purse, thanked the warlord for it, and left the sword on the table.\n\n' +
    'It was a careful thing to do. The purse said there was no quarrel. The sword said there was ' +
    'no friendship either. The warlord looked at it lying there and understood it perfectly ' +
    'well.\n\n' +
    'What mattered now was getting from the table to the door. It was a long hall. {actor} ' +
    'walked down it at the pace of somebody with nothing to hurry for.',
  successMetadata: { reputationDelta: 0 },
  failureMetadata: { reputationDelta: 0 },
  successAfterimage: 'Nobody got up. Behind {actor} somebody laughed, and the dice came out again.',
  failureAfterimage:
    '"You forgot something," the warlord called after {actor}, not loudly. The sword was still ' +
    'on the table.',
};

/**
 * The fork. Route mode (THR-898): three courses, one door. Fallback accepts the
 * tribute, the course the encounter's base stakes describe.
 */
const step1Branch: ActionStepBranch = {
  branchOnStep: 0,
  // THR-2159 — the mortal decides which course to take.
  decidedBy: {
    routes: [
      { key: 'accept_the_tribute', reach: 'heart', axis: 'loyalty_ambition', toward: 'positive' },
      { key: 'demand_the_oath', reach: 'iron', axis: 'mercy_ruthlessness', toward: 'negative' },
      { key: 'withdraw_your_hand', reach: 'stone', axis: 'courage_prudence', toward: 'negative' },
    ],
  },
  variants: {
    accept_the_tribute: step1AcceptTribute,
    demand_the_oath: step1DemandOath,
    withdraw_your_hand: step1WithdrawHand,
  },
  fallback: { ...step1AcceptTribute },
};

// ─── Aftermath ───────────────────────────────────────────────────

/** THR-1944 — the oath the mortal demanded, sworn by the warlord's company. */
const WARLORD_DEMANDED_OATH = {
  kind: 'faction_broker_fealty',
  brokerAgentId: '$actor',
  vassalAgentId: '$cast:warlord',
  // A reused local commander may rank higher elsewhere; the free company swears first.
  vassalFactionDefId: 'mercenary_company',
  oathKind: 'coerced',
  forcedBy: 'demand',
} as const;

const ACCEPT_AFTERMATH = {
  // THR-1952 S2 — the Means half of this row of the money-encounter outcome table (THR-1872).
  outcomeEffects: {
    critical_success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP_BIG }],
    success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP_BIG }],
    success_at_cost: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP }],
  },
  overview:
    '{actor} was given a room with a door that locked and three men to stand outside it, who ' +
    'said that they were there for {their} comfort.\n\n' +
    'By morning the hall was calling {them} "ours". It means that nobody in this valley will rob ' +
    '{actor} or refuse {them} a horse. It also means that when the warlord goes to war, somebody ' +
    'will knock on that door and expect {actor} to be dressed.',
  changes: [
    {
      id: 'accept_tribute_alliance',
      kind: 'reputation' as const,
      title: 'The Warlord',
      detail: '{actor} and the warlord have promised to come when the other one calls.',
      polarity: 'gain' as const,
    },
    {
      id: 'accept_tribute_blade',
      kind: 'future_hook' as const,
      title: 'The Captain\'s Sword',
      detail:
        '{actor} wears the warlord\'s sword. The warlord\'s men know it on sight, and so do the ' +
        'warlord\'s enemies.',
      polarity: 'gain' as const,
    },
  ],
  reactionPrompt:
    '{actor} has a warlord for an ally. Sooner or later the warlord will need one as well.',
  reactions: [
    {
      id: 'accept_react_hold_alliance',
      label: 'Keep the alliance warm.',
      intent: 'Forty men are worth a few suppers. Have {actor} stay on good terms.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'iron.positive',
          delta: 1,
        },
        {
          // Holding a warlord's alliance with prior military_position intel —
          // the agent reads the war-band's shape against columns they already know.
          kind: 'intel_referenced_prose' as const,
          category: 'military_position' as const,
          prose: {
            reliable: 'The garrison at {location} ran on the schedule {name} had memorized — sergeants where sergeants were said to be, the same blind angles where they were said.',
            uncertain: '{name} approached the garrison with most of the schedule remembered — the rotation had drifted by an hour or so, but the structural gaps remained.',
            dubious: '{name} reached for the patrol pattern the rumor had described and met a different garrison — different rotation, different captains, the dossier already a season behind.',
          },
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: '{actor} wears a sword from the warlord\'s own table. The warlord\'s men call {them} "ours".',
          significance: 0.65,
        },
        {
          kind: 'encounter_seed' as const,
          templateId: SOMEBODY_KNOCKS_ID,
          targetAgentId: '$actor',
          inheritContext: true,
          delayTicks: 20,
          priority: 1.0,
          seedLabel: 'The warlord has gone to war with the next valley',
        },
      ],
    },
    {
      id: 'accept_react_redistribute',
      label: 'Give the purse to the town.',
      intent: 'Most of that coin came from here. Send it back.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'heart.positive',
          delta: 1,
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message:
            'The warlord\'s purse has turned up in the common chest at {location}. {actor} says it fell ' +
            'in.',
          significance: 0.55,
        },
        // THR-1953 (S3): the common stores the line names now fill (THR-1872 defect 11).
        { kind: 'economy_shift' as const, quantity: 'prosperity' as const, amount: W_PROSPERITY.step },
      ],
    },
  ],
  byOutcome: ACCEPT_LOST,
} as const;

const OATH_AFTERMATH = {
  // THR-1944 — the demanded oath is real: a win swears the warlord's company to the realm
  // the mortal serves, coerced (it starts disloyal, as the lieutenants' long memories say).
  outcomeEffects: {
    critical_success: [WARLORD_DEMANDED_OATH],
    success: [WARLORD_DEMANDED_OATH],
    success_at_cost: [WARLORD_DEMANDED_OATH],
  },
  overview:
    'The warlord has not mentioned it since. The warlord\'s lieutenants have noticed that.\n\n' +
    'A captain who is made to swear at the supper table by one person sitting down has a problem ' +
    'with everyone who watched. Two of them have been heard to say they would have got up, if ' +
    'only somebody had got up first. The oath is good. The warlord will keep it, and would very ' +
    'much like not to have to.',
  changes: [
    {
      id: 'oath_alliance_strained',
      kind: 'reputation' as const,
      title: 'The Warlord',
      detail: 'The warlord is sworn to {actor}, in front of forty witnesses, and hates it.',
      polarity: 'mixed' as const,
    },
    {
      id: 'oath_lieutenants_watching',
      kind: 'future_hook' as const,
      title: 'The Lieutenants',
      detail: 'The warlord\'s own lieutenants saw it. Two of them think the hall needs a stronger captain.',
      polarity: 'loss' as const,
    },
  ],
  reactionPrompt:
    '{actor} has the warlord\'s oath. The warlord\'s lieutenants have begun to talk.',
  reactions: [
    {
      id: 'oath_react_let_it_harden',
      label: 'Let them talk.',
      intent: 'An oath is an oath. What it does to the warlord\'s sleep is the warlord\'s trouble.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'iron.negative',
          delta: 1,
        },
        {
          kind: 'hidden_mark' as const,
          category: 'betrayal' as const,
          severity: 0.4,
          label: 'Made a warlord swear an oath in front of the hall, and the lieutenants have not forgotten',
          revealFamilies: ['iron.alliance', 'mercenary', 'military'],
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message:
            '{actor} made a warlord swear an oath over supper, in front of forty men. None of them got ' +
            'up.',
          significance: 0.6,
        },
      ],
    },
    {
      id: 'oath_react_acknowledge_price',
      label: 'Send the warlord a gift.',
      intent: '{actor} got what {they} asked for. Let the warlord have something to show the lieutenants.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'iron.positive',
          delta: 1,
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message:
            'A good horse has come to the warlord\'s hall from {actor}, with a respectful message. The ' +
            'lieutenants have been shown it.',
          significance: 0.6,
        },
        {
          kind: 'encounter_seed' as const,
          query: { kind: 'encounter_template', tags: ['#company_errand'] },
          delayTicks: 15,
          priority: 1.1,
          seedLabel:
            'The warlord\'s lieutenants have moved against the warlord, and the oath to {actor} is the ' +
            'reason',
        },
      ],
    },
  ],
  byOutcome: OATH_LOST,
} as const;

const WITHDRAWN_AFTERMATH = {
  // The purse is taken home on this road, so it is worth something.
  outcomeEffects: {
    critical_success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP }],
    success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP }],
    success_at_cost: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP }],
  },
  overview:
    'The warlord had the sword put back in the chest. "Polite," the warlord said to the nearest ' +
    'lieutenant. "I hate polite."\n\n' +
    '{actor} left the valley with a heavy purse and no promises. Nobody followed {them}. The ' +
    'warlord has not decided whether {actor} is a friend, and has told the men on the road to be ' +
    'civil until that is settled.',
  changes: [
    {
      id: 'withdrawn_clean_exchange',
      kind: 'reputation' as const,
      title: 'The Warlord',
      detail: '{actor} took the coin and refused the sword. The warlord is neither a friend nor an enemy.',
      polarity: 'mixed' as const,
    },
  ],
  reactionPrompt:
    '{actor} walked out with the purse. The sword is back in the warlord\'s chest.',
  reactions: [
    {
      id: 'withdrawn_react_leave',
      label: 'Leave it there.',
      intent: 'Nobody owes anybody anything. That is rarer than it sounds.',
      effects: [
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: '{actor} had supper with a warlord and left on civil terms, which is not usual.',
          significance: 0.4,
        },
      ],
    },
    {
      id: 'withdrawn_react_plant_seed',
      label: 'Put {actor} in the warlord\'s mind.',
      intent: 'The offer is still in that chest. Let the warlord think of it when things go badly.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'iron.positive',
          delta: 1,
        },
        {
          kind: 'encounter_seed' as const,
          query: { kind: 'encounter_template', tags: ['#company_errand'] },
          delayTicks: 25,
          priority: 0.9,
          seedLabel: 'The warlord has sent the sword after {actor}, with a message this time',
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: 'A warlord keeps taking a sword out of a chest and looking at it. It was meant for {actor}.',
          significance: 0.5,
        },
      ],
    },
  ],
  byOutcome: WITHDRAWN_LOST,
} as const;



const ENCOUNTER_CONTRACT_METADATA_KEY = '__encounter_contract_v1';
// THR-1725 — a beat with no authored factor lines carries none, never filler.
const DEFAULT_FORECAST_FACTORS = [] as const;
const DEFAULT_STATE_DESCRIPTOR = 'no descriptor';
const DEFAULT_TILTS_TOWARD = 'uncertain';

function toStepFallbackReach(template: UnifiedActionTemplate, stepIndex: number): EncounterChoiceReach {
  const step = template.steps[stepIndex] as UnifiedActionTemplate['steps'][number] | undefined;
  if (step && 'reach' in step && typeof step.reach === 'string') {
    return step.reach;
  }

  if (step && 'fallback' in step && step.fallback && typeof step.fallback.reach === 'string') {
    return step.fallback.reach;
  }

  return template.reach;
}

function encodeEncounterContractMetadata(contract: EncounterContract): string {
  return `${ENCOUNTER_CONTRACT_METADATA_KEY}:${JSON.stringify(contract)}`;
}

function buildFallbackEncounterChoice(template: UnifiedActionTemplate, stepIndex: number, reach: EncounterChoiceReach) {
  const poles = reach === 'quintessence' ? QUINTESSENCE_POLES : MORAL_AXIS_POLES_BY_REACH[reach];
  const step = template.steps[stepIndex] as UnifiedActionTemplate['steps'][number] | undefined;
  return {
    reach,
    cost: 'small_breath' as const,
    god_verb: `choice-${stepIndex + 1}`,
    agent_reaction: (step && 'successAfterimage' in step ? step.successAfterimage : undefined) || template.narrativeTemplates.success,
    tilts_toward: DEFAULT_TILTS_TOWARD,
    moral_axis_pole: poles[0],
    fail_forward: (step && 'failureAfterimage' in step ? step.failureAfterimage : undefined) || template.narrativeTemplates.failure,
  };
}

function buildLiteEncounterContract(template: UnifiedActionTemplate): EncounterContract {
  const stepIndexes = template.steps.map((_, index) => index);
  const capabilityAxisReach = template.reach === 'quintessence' ? 'star' : template.reach;

  const beats = stepIndexes.map((stepIndex) => {
    const stepReach = toStepFallbackReach(template, stepIndex);
    const step = template.steps[stepIndex] as UnifiedActionTemplate['steps'][number] | undefined;

    return {
      title: `Beat ${stepIndex + 1}`,
      forecast_factors: DEFAULT_FORECAST_FACTORS,
      prose: step && 'narrativeTemplate' in step ? (step.narrativeTemplate ?? template.narrativeTemplates.initiation) : template.narrativeTemplates.initiation,
      prose_tooltips: {},
      encounter_choices: [buildFallbackEncounterChoice(template, stepIndex, stepReach)],
    };
  });

  return parseEncounterContract({
    encounter: {
      id: template.id,
      protagonist: 'actor.placeholder',
      category: 'branching',
      rarity_tier: template.rarityTier,
      intrinsic_tier: template.intrinsicTier,
      place: {
        location: 'location.placeholder',
        ambient_state: {},
        painting: template.illustrationUrl ?? '/concept-art/encounters/placeholder.jpg',
      },
      cast: [],
      scene_state: {
        threads_in_play: [],
        factions_here: [],
        place_conditions: [],
        conditions_on_protagonist: [],
      },
      protagonist_view: {
        capability_axes: [capabilityAxisReach, capabilityAxisReach, capabilityAxisReach],
        items_relevant: [],
        vows_active_per_beat: {},
        callback_candidates: [],
        state_descriptor: template.description ?? DEFAULT_STATE_DESCRIPTOR,
      },
      beats,
      aftermath: {
        receipt: template.narrativeTemplates.success,
        changes: [],
      },
      ascendant_hand_filter: {
        eligible: [],
        rare_pulse: [],
      },
    },
  });
}

function withEncounterContract(template: UnifiedActionTemplate): UnifiedActionTemplate {
  const contract = buildLiteEncounterContract(template);
  return {
    ...template,
    illustrationAlt: encodeEncounterContractMetadata(contract),
  };
}

// ─── Template ────────────────────────────────────────────────────

export const WARLORDS_TRIBUTE_TEMPLATE: UnifiedActionTemplate = withEncounterContract({
  id: 'reputation.iron.warlords_tribute',
  stakes: {
    goal: 'leave the warlord\'s hall with the upper hand',
    risk: 'leave the hall with an enemy at the head of it',
    won: 'took the sword and an ally with it',
    lost: 'took the sword, and the warlord was sorry to have offered it',
    arms: {
      demand_the_oath: {
        won: 'made the warlord swear an oath in front of the hall',
        lost: 'was refused an oath in front of the hall',
      },
      withdraw_your_hand: {
        won: 'took the coin, refused the sword and walked out',
        lost: 'refused the sword, and the warlord took it badly',
      },
    },
  },
  rarityTier: 2,
  intrinsicTier: 'shaping',
  name: 'Warlord\'s Tribute',
  reach: 'iron',
  crudType: 'update',
  scale: 'local',

  steps: [step0TheHall, step1Branch],

  apCost: 1,
  essenceCost: 2,

  actorAffinities: ['individual'],
  // THR-1515: `settlement` dropped — no location carries that subtype, so it gated nothing.
  locationSubtypes: ['town', 'city', 'fortress'],
  motivations: ['mercy_ruthlessness', 'loyalty_ambition'],

  targetCategories: ['actor'],

  requiredTargetTraits: ['trait.reputation.iron.positive'],

  narrativeTemplates: {
    initiation:
      'A warlord has heard of the {title} and would sooner make a friend than an enemy. There is a ' +
      'purse on the table, and a sword.',
    success:
      '{actor} walked out of the hall, and forty men had seen how it went.',
    failure:
      '{actor} walked out of the hall, and forty men had seen it go wrong.',
  },

  supportBundle: SUPPORT_BUNDLE,

  illustrationUrl: '/concept-art/encounters/warlords-tribute.jpg',
  illustrationAlt: 'A smoke-dimmed hall: war-band banners overhead, an armored warlord at a raised dais, a tribute blade laid across a table between them.',

  aftermathConfig: {
    branchOnStep: 0,
    variants: {
      accept_the_tribute: ACCEPT_AFTERMATH,
      demand_the_oath: OATH_AFTERMATH,
      withdraw_your_hand: WITHDRAWN_AFTERMATH,
    },
    fallback: { ...ACCEPT_AFTERMATH },
  },
});

export const WARLORDS_TRIBUTE_TEMPLATE_CONTRACT: EncounterContract = buildLiteEncounterContract(WARLORDS_TRIBUTE_TEMPLATE);
