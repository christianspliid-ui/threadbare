/**
 * The Infiltrator's Approach — reputation-gated encounter, Shadow reach, required-positive.
 *
 * Gate: requiredTargetTraits: ['trait.reputation.shadow.positive']
 * Pattern: required-positive — Shadow+ (first tranche only used Shadow as a block, not a gate).
 *
 * THR-146: Middle tranche of reputation-gated content.
 *
 * ─── The mortal decides (THR-2160, THR-866 pattern) ──────────────────
 *
 * The god no longer clicks an ending. Step 0 was two cards whose ids were the
 * aftermath keys, so the click picked the ending. Now the fork decides on
 * `honesty_cunning`: a Confessor (+1) keeps the bargain as offered and shelters
 * the stranger, a Puppeteer (−1) takes the names and sells the stranger back to
 * their master through cut-outs. The god argues with a composed hand — two
 * pole-leaning specials plus a Repertoire fill — and the mortal answers.
 *
 * - Fork axis: `honesty_cunning`. `positive` = Accept the Deal, `negative` =
 *   Reveal to Master. Variants, aftermath and `stakes.arms` are keyed to the
 *   pole (`branchDecision.ts` → `recordDecidedChoice`).
 * - `aftermathConfig.branchOnStep` stays 0, the deciding step (THR-979).
 * - The step-1 prose is re-voiced so the mortal does it, not the god.
 */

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

// ─── Support Bundle ──────────────────────────────────────────────

const strangerSpec: EncounterSupportActorSpec = {
  kind: 'actor',
  key: 'hooded_stranger',
  delivery: 'lazy-materialize-on-trigger',
  persistence: 'must-persist',
  reuseNpcRoles: ['spy', 'thief', 'assassin', 'rogue', 'civilian'],
  supportRole: 'petitioner',
  spawnNpcRole: 'civilian',
  spawnName: 'the Stranger',
};

const tavernBackRoomSpec: EncounterSupportLocationSpec = {
  kind: 'location',
  key: 'tavern_back_room',
  delivery: 'pre-seeded',
  persistence: 'must-persist',
  sublocationTypeId: 'sublocation-type.tavern',
  fallbackName: 'The Tavern\'s Back Room',
};

const SUPPORT_BUNDLE: EncounterSupportBundle = [strangerSpec, tavernBackRoomSpec];

// ─── Steps ───────────────────────────────────────────────────────

const step0TheProposal: ActionStep = {
  reach: 'shadow',
  duration: { min: 1, max: 2 },
  difficulty: 0,
  onSuccess: [],
  onFailure: [],
  failBehavior: 'continue_weakened',
  narrativeTemplate:
    'The back room of the tavern had two lamps and one door. {actor} had the chair that faced ' +
    'it. The stranger came in with the hood up, sat down in the other chair and did not order.\n\n' +
    '"I work for somebody you would like to know more about," the stranger said, and gave four ' +
    'names, quietly, one after another. {actor} knew two of them. They were right.\n\n' +
    '"I have thirty more on paper. I want to stop working for him and still be alive at ' +
    'midsummer. People say nobody has ever found out where {title} sleeps. I would like to sleep ' +
    'there."',
  successAfterimage: 'The stranger\'s hands were on the table and shaking a little. That part was not an act.',
  failureAfterimage: '{actor} could not tell whether the fear was real or rehearsed.',
  successAtCostAfterimage:
    'The fear was real. So was the man at the bar who had been watching the door since the ' +
    'stranger came in.',
  criticalSuccessAfterimage:
    '{actor} had it all inside a minute: who the stranger was, who the master was, and what each ' +
    'was afraid of.',
  criticalFailureAfterimage: 'The tavern was loud and the stranger whispered. {actor} missed the part that mattered.',
  purposeLine: 'Hear the proposal',
  // THR-2160 — the fork's argument. Two specials, one per pole of
  // `honesty_cunning`; the Repertoire fills the rest of the hand.
  nudges: [
    {
      id: 'infiltrator.read_the_fear',
      name: 'Plain Fear',
      essenceCost: 1,
      forecastDelta: 0.06,
      poleLean: { axis: 'honesty_cunning', toward: 'positive' },
      effectLine: 'Show them how much the stranger is risking to sit here. Fear this plain argues for keeping faith.',
      bandProse: {
        success: '{actor} saw the stranger\'s fear, and laid a flat hand on the table.',
        failure: '{actor} looked for the fear, and the hood hid it.',
      },
    },
    {
      id: 'infiltrator.trace_the_cut_outs',
      name: 'Three Hands',
      essenceCost: 1,
      forecastDelta: 0.06,
      poleLean: { axis: 'honesty_cunning', toward: 'negative' },
      effectLine: 'Lay out the three hands a message could pass through tonight. A clean chain argues for selling the seller.',
      bandProse: {
        success: '{actor} thought of three people who could carry a message and never know what it was.',
        failure: '{actor} thought of three people who could carry a message, and did not trust the third.',
      },
    },
  ],
  deal: { count: 3, tags: ['social', 'shadow'] },
};

const step1AcceptDeal: ActionStep = {
  reach: 'shadow',
  duration: { min: 2, max: 3 },
  difficulty: 0.30,
  difficultyContext: 'intel_sensitive',
  onSuccess: [
    { op: 'update_node', nodeId: '$target', changes: { reputationDelta: 0.05 } },
  ],
  onFailure: [
    { op: 'update_node', nodeId: '$target', changes: { reputationDelta: 0.00 } },
  ],
  failBehavior: 'continue_weakened',
  narrativeTemplate:
    '{actor} named the price: the whole list, half tonight and half when the stranger had slept ' +
    'a week in safety and could say so.\n\n' +
    'The stranger slid a folded paper across the table. Eleven names, each with a street and a ' +
    'trade. {actor} read it twice and asked about the sixth, because the sixth was a baker ' +
    '{they} bought bread from.\n\n' +
    '"She carries his letters," the stranger said, a little too quickly. It was either the best ' +
    'thing on the list or the reason not to trust it.',
  successMetadata: { reputationDelta: 0.05 },
  failureMetadata: { reputationDelta: 0.00 },
  successAfterimage: 'The baker had flour on the seal of a letter that was not hers. The list was good.',
  failureAfterimage:
    'The baker had no letters, and had never had any. {actor} had already given the stranger the ' +
    'key.',
};

const step1RevealToMaster: ActionStep = {
  reach: 'shadow',
  duration: { min: 2, max: 3 },
  difficulty: 0.35,
  difficultyContext: 'intel_sensitive',
  onSuccess: [
    { op: 'update_node', nodeId: '$target', changes: { reputationDelta: 0.05 } },
  ],
  onFailure: [
    { op: 'update_node', nodeId: '$target', changes: { reputationDelta: 0.00 } },
  ],
  failBehavior: 'continue_weakened',
  narrativeTemplate:
    '{actor} listened to all of it, thanked the stranger, and said to come back tomorrow for an ' +
    'answer.\n\n' +
    'Then {they} sold the stranger. A master who has just been told about a traitor owes ' +
    'somebody a favor, and {actor} meant to be owed. The message went by a potboy, a ferryman ' +
    'and a widow who takes in washing. None of them knew more than the next door to knock on.\n\n' +
    'The stranger was still finishing a drink in the front room, looking happier than an hour ' +
    'ago.',
  successMetadata: { reputationDelta: 0.05 },
  failureMetadata: { reputationDelta: 0.00 },
  successAfterimage: 'The stranger walked home whistling. Two men were already waiting on the stair.',
  failureAfterimage:
    'The widow talked to her sister. {actor} heard about it from the ferryman, too late to stop ' +
    'it.',
};

const step1Branch: ActionStepBranch = {
  branchOnStep: 0,
  // THR-2160 — the mortal decides; the fallback is the positive pole.
  decidedBy: { axis: 'honesty_cunning' },
  variants: {
    positive: step1AcceptDeal,
    negative: step1RevealToMaster,
  },
  fallback: { ...step1AcceptDeal },
};

// ─── Aftermath ───────────────────────────────────────────────────

/**
 * 2026-12-06 — the endings for a list that was bait and a betrayal that traced back.
 * Before these, a lost Infiltrator's Approach showed an accurate list and a clean
 * table. A loss here leaves the rival master knowing who sat in the back room.
 */
const ACCEPT_LOST = {
  overview:
    'The first half of the list arrived on time and the second half never did. {actor} sent ' +
    'someone to the first three names and found a cooper, a dead man, and a house that had ' +
    'been empty since spring. The names were real enough to be checked and useless once they ' +
    'were. The stranger had the shelter by then, and had used it for nine days, which was how ' +
    'long it took the rival master to learn whose roof they were under. The stranger was gone ' +
    'on the tenth. What they had learned from inside went with them.',
  changes: [
    {
      id: 'accept_lost_false_list',
      kind: 'reputation' as const,
      title: 'The List Was Bait',
      detail: '{actor} sheltered an operative for a list of dead names. The stranger left knowing the house from the inside.',
      polarity: 'loss' as const,
      stateNoun: {
        text: 'reputation with {target}',
        entityId: '$cast:hooded_stranger',
        visualKind: 'agent' as const,
        tooltipId: 'ui.reputation_with',
      },
    },
    {
      id: 'accept_lost_master_knows',
      kind: 'future_hook' as const,
      title: 'The Rival Master Knows The House',
      detail: 'Nine days under {title}\'s roof have been reported to a rival master, room by room.',
      polarity: 'loss' as const,
      concepts: [{ text: 'a rival master', tooltipId: 'ui.knowledge' }],
    },
  ],
  reactionPrompt: 'The deal was a way in, and it worked. Choose what you do about what the stranger saw.',
  reactions: [
    {
      id: 'accept_lost_react_hunt',
      label: 'Send {actor} after the stranger.',
      intent: 'What they carried out is only worth something once it is delivered. There may still be time.',
      effects: [
        {
          kind: 'encounter_seed' as const,
          encounterFamily: 'shadow.rival_strike',
          delayTicks: 20,
          priority: 0.85,
          seedLabel: 'The hooded stranger, on the road back to their master with what they saw',
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: '{name} gave shelter to a rival master\'s operative for a worthless list, and has gone after them.',
          significance: 0.65,
        },
      ],
    },
    {
      id: 'accept_lost_react_change_locks',
      label: 'Change what they saw.',
      intent: 'Let the report be true on the day it was made and false by the time it is used.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'shadow.negative', delta: 1 },
        {
          kind: 'hidden_mark' as const,
          category: 'secret_knowledge' as const,
          severity: 0.5,
          label: 'a rival master holds a nine-day account of this house from the inside',
          revealFamilies: ['shadow.betrayal', 'spy', 'faction'],
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: '{name} was taken in by a rival master\'s operative. The house has been rearranged since.',
          significance: 0.55,
        },
      ],
    },
  ],
} as const;

const REVEAL_LOST = {
  overview:
    'The word reached the rival master through three hands, and the third hand talked. The ' +
    'master recalled the operative, as expected, and then did the thing that had not been ' +
    'expected, which was to ask where the warning had come from and keep asking until the ' +
    'chain gave up its first link. The operative was not punished. The operative was shown ' +
    'the name of the one who had sold them, and sent back out with it. A master who is ' +
    'warned once about a traitor is grateful. One who learns the warner sat down with the ' +
    'traitor first is something else.',
  changes: [
    {
      id: 'reveal_lost_traced_back',
      kind: 'reputation' as const,
      title: 'The Chain Gave A Name',
      detail: 'The betrayal was traced back to {title}\'s table. The stranger knows who sold them.',
      polarity: 'loss' as const,
      stateNoun: {
        text: 'reputation with {target}',
        entityId: '$cast:hooded_stranger',
        visualKind: 'agent' as const,
        tooltipId: 'ui.reputation_with',
      },
    },
    {
      id: 'reveal_lost_operative_loosed',
      kind: 'future_hook' as const,
      title: 'An Operative With A Grievance',
      detail: 'The stranger was sent back out with {actor}\'s name and a master\'s leave to use it.',
      polarity: 'loss' as const,
      concepts: [{ text: 'a master\'s leave', tooltipId: 'ui.knowledge' }],
    },
  ],
  reactionPrompt: 'The one you sold knows it was you. Choose how {actor} meets them.',
  reactions: [
    {
      id: 'reveal_lost_react_ready',
      label: 'Have {actor} wait for them, ready.',
      intent: 'They will come. Better it is at a time and a door of {actor}\'s choosing.',
      effects: [
        {
          kind: 'encounter_seed' as const,
          encounterFamily: 'shadow.rival_strike',
          delayTicks: 20,
          priority: 0.85,
          labelFitsFamily: true,
          seedLabel: 'The hooded stranger returns, knowing who sold them',
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: '{name} sold an operative back to their master, and the sale was traced. {name} is watching the door.',
          significance: 0.65,
        },
      ],
    },
    {
      id: 'reveal_lost_react_deny',
      label: 'Deny the chain.',
      intent: 'Three hands touched the message. Any of them could have started it.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'shadow.negative', delta: 1 },
        {
          kind: 'hidden_mark' as const,
          category: 'betrayal' as const,
          severity: 0.55,
          label: 'sold an operative to their master after hearing their offer, and was named for it',
          revealFamilies: ['shadow.loyalty', 'faction', 'spy'],
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: 'A rival master\'s operative is asking after {name} in the back rooms, and is not asking kindly.',
          significance: 0.55,
        },
      ],
    },
  ],
} as const;

const ACCEPT_AFTERMATH = {
  byOutcome: { failure: ACCEPT_LOST },
  overview:
    'The second half of the list came on the eighth day, as agreed. {actor} had six of the names ' +
    'checked. All six were where the stranger had said they would be.\n\n' +
    'The rival master had the river dragged for the stranger and found somebody else. He has ' +
    'told his people the traitor is dead. He is going to be very angry when he learns otherwise, ' +
    'and he will want to know whose house it was.',
  changes: [
    {
      id: 'accept_list_delivered',
      kind: 'reputation' as const,
      title: 'The Traitor\'s List',
      detail:
        '{actor} has thirty-four names, with streets and trades: everyone who carries messages for a ' +
        'rival master.',
      polarity: 'gain' as const,
    },
    {
      id: 'accept_rival_searching',
      kind: 'future_hook' as const,
      title: 'The Rival Master',
      detail:
        'He thinks the stranger drowned. When he learns who hid the stranger, he will come for ' +
        '{actor}.',
      polarity: 'mixed' as const,
    },
  ],
  reactionPrompt: '{actor} has the list and the stranger is safe. The rival master is looking in the river.',
  reactions: [
    {
      id: 'accept_react_act',
      label: 'Move on the names.',
      intent: 'Thirty-four people do not stay in the same place for long. Use the list while it is good.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'shadow.positive', delta: 1 },
        { kind: 'reputation_tally' as const, key: 'eye.positive', delta: 1 },
        {
          kind: 'hidden_mark' as const,
          category: 'secret_knowledge' as const,
          severity: 0.45,
          label: 'holds a list of everyone who carries messages for a rival master',
          revealFamilies: ['shadow.betrayal', 'spy', 'faction'],
        },
        {
          kind: 'encounter_seed' as const,
          encounterFamily: 'shadow.rival_strike',
          delayTicks: 30,
          priority: 0.85,
          labelFitsFamily: true,
          seedLabel: 'The rival master has learned who hid his traitor',
        },
        {
          kind: 'spawn_clue' as const,
          source: 'spy_debrief' as const,
          precision: 'vague' as const,
          targetRuinId: '$nearest_ruin',
        },
      ],
    },
    {
      id: 'accept_react_hold',
      label: 'Hold the list in reserve.',
      intent: 'The day {actor} uses it, the rival master knows. Wait for a day that is worth it.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'shadow.positive', delta: 1 },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: 'A rival master is dragging the river for a traitor who is asleep under {actor}\'s roof.',
          significance: 0.6,
        },
      ],
    },
  ],
} as const;

const REVEAL_AFTERMATH = {
  byOutcome: { failure: REVEAL_LOST },
  overview:
    'The rival master had the stranger back by midnight. Nobody at the tavern saw it happen, and ' +
    'nobody there was asked.\n\n' +
    'By the end of the week he had stopped trusting the rest of them as well. Two of his people ' +
    'left in the night. A third was found in the river. He never learned who had sent the ' +
    'warning, but he said to several people that he would like to thank them.',
  changes: [
    {
      id: 'reveal_master_purge',
      kind: 'reputation' as const,
      title: 'The Sold Traitor',
      detail:
        '{actor} heard the stranger\'s offer and sold them back to their master. The stranger has not ' +
        'been seen since.',
      polarity: 'gain' as const,
    },
    {
      id: 'reveal_faction_instability',
      kind: 'future_hook' as const,
      title: 'The Purge Begins',
      detail: 'The rival master suspects everyone now. His own people are running from him.',
      polarity: 'mixed' as const,
    },
  ],
  reactionPrompt:
    'The stranger is gone, and the rival master is tearing his own house down looking for the ' +
    'next one.',
  reactions: [
    {
      id: 'reveal_react_watch',
      label: 'Watch who runs.',
      intent: 'Frightened people sell things cheaply. Have {actor} note who leaves and where they go.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'shadow.positive', delta: 1 },
        { kind: 'reputation_tally' as const, key: 'iron.positive', delta: 1 },
        {
          kind: 'hidden_mark' as const,
          category: 'concealed_action' as const,
          severity: 0.4,
          label: 'sold a traitor back to their own master by three messengers, and was not caught',
          revealFamilies: ['shadow.loyalty', 'faction', 'spy'],
        },
        {
          kind: 'encounter_seed' as const,
          encounterFamily: 'shadow.rival_strike',
          delayTicks: 20,
          priority: 0.8,
          seedLabel: 'The rival master\'s people are turning on each other',
        },
      ],
    },
    {
      id: 'reveal_react_leave',
      label: 'Leave them to it.',
      intent:
        '{actor} is owed a favor by a man who does not know whom he owes. That is enough for one ' +
        'week.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'shadow.positive', delta: 1 },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: 'A rival master is turning on his own people, and nobody knows who warned him.',
          significance: 0.55,
        },
      ],
    },
  ],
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

export const THE_INFILTRATORS_APPROACH_TEMPLATE: UnifiedActionTemplate = withEncounterContract({
  id: 'reputation.shadow.the_infiltrators_approach',
  stakes: {
    goal: 'come out of the back room ahead of the stranger',
    risk: 'buy a list that is not what was promised',
    won: 'took the stranger\'s deal and their list of names',
    lost: 'took a list whose names did not match the promise',
    arms: {
      negative: {
        won: 'sold the stranger out to their master unseen',
        lost: 'sold the stranger out through a chain that may trace back',
      },
    },
  },
  rarityTier: 1,
  intrinsicTier: 'shaping',
  name: 'The Infiltrator\'s Approach',
  reach: 'shadow',
  crudType: 'read',
  scale: 'local',

  steps: [step0TheProposal, step1Branch],

  apCost: 1,
  essenceCost: 1,

  actorAffinities: ['individual'],
  // THR-1515: `settlement` dropped — no location carries that subtype, so it gated nothing.
  locationSubtypes: ['town', 'city'],
  motivations: ['loyalty_ambition', 'mercy_ruthlessness'],

  targetCategories: ['actor'],

  requiredTargetTraits: ['trait.reputation.shadow.positive'],

  narrativeTemplates: {
    initiation:
      'A stranger in a hood wants to sell out a rival master, and wants {title} to hide them in ' +
      'exchange.',
    success:
      'One of the two people in that back room had been outplayed, and it was not {actor}.',
    failure:
      'The meeting ended with {actor} knowing less than {they} thought.',
  },

  supportBundle: SUPPORT_BUNDLE,

  illustrationUrl: '/concept-art/encounters/the-infiltrators-approach.webp',
  illustrationAlt: 'Wide shot: two figures across a tavern table, single lamp, deep shadow, Threadbare palette.',

  aftermathConfig: {
    branchOnStep: 0,
    variants: {
      positive: ACCEPT_AFTERMATH,
      negative: REVEAL_AFTERMATH,
    },
    fallback: { ...ACCEPT_AFTERMATH },
  },
});

export const THE_INFILTRATORS_APPROACH_TEMPLATE_CONTRACT: EncounterContract = buildLiteEncounterContract(THE_INFILTRATORS_APPROACH_TEMPLATE);
