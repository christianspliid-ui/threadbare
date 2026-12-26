/**
 * The Stone's Judgement — reputation-gated encounter, Stone reach, tier-sensitive L3.
 *
 * Gate: requiredTargetTraits: ['trait.reputation.stone.positive'] — Steadfast Builder.
 * Pattern: tier-sensitive — intended for L3 (Legendary) standing. The rarity and
 *          encounter weight reflect the prestige threshold; engine-level tier checking
 *          is a future enhancement (THR-32a onwards).
 *
 * THR-32: First tranche of reputation-gated content.
 *
 * ─── The mortal decides (THR-2159, THR-866 pattern) ──────────────────
 *
 * The god no longer clicks an ending. Step 0 was two cards whose ids were the
 * aftermath keys, so the click picked the ending. Now the fork decides on
 * `preservation_transformation`: a Guardian (+1) rules for the older claim, a Shaper (−1) rules for the claim that is changing the settlement. The god argues with a composed hand — two
 * pole-leaning specials plus a Repertoire fill — and the mortal answers.
 *
 * - Fork axis: `preservation_transformation`. `positive` = Rule for the Older Claim,
 *   `negative` = Rule for the Transforming Claim. Variants, aftermath and `stakes.arms` are keyed
 *   to the pole, because pole mode writes the bare pole key
 *   (`branchDecision.ts` → `recordDecidedChoice`).
 * - `aftermathConfig.branchOnStep` stays 0, the deciding step (THR-979).
 * - The step-1 prose is re-voiced so the mortal does it, not the god.
 */

import { UNPAID_RENT_ID } from './name-sequels';
import { OLDER_CLAIM_LOST, TRANSFORMING_CLAIM_LOST } from './reputation-loss-endings';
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

const elderSpec: EncounterSupportActorSpec = {
  kind: 'actor',
  key: 'elder',
  delivery: 'lazy-materialize-on-trigger',
  persistence: 'must-persist',
  reuseNpcRoles: ['elder', 'mayor', 'arbitrator', 'judge'],
  supportRole: 'settlement elder',
  spawnNpcRole: 'elder',
  spawnName: 'the Elder',
};

const marketSquareSpec: EncounterSupportLocationSpec = {
  kind: 'location',
  key: 'market_square',
  delivery: 'pre-seeded',
  persistence: 'must-persist',
  sublocationTypeId: 'market',
  fallbackName: 'The Market Square',
};

const SUPPORT_BUNDLE: EncounterSupportBundle = [elderSpec, marketSquareSpec];

// ─── Steps ───────────────────────────────────────────────────────

const step0TheDispute: ActionStep = {
  reach: 'stone',
  duration: { min: 2, max: 3 },
  difficulty: 0,
  onSuccess: [],
  onFailure: [],
  failBehavior: 'continue_weakened',
  narrativeTemplate:
    'The market stalls had been cleared off the stone slab in the square, and half of {location} ' +
    'stood around it to watch. On one side stood the family who held the old deed. On the other ' +
    'stood the grain-sellers who had built a granary on the family\'s field.\n\n' +
    '{cast:elder} had judged the case three times, and three times one side had refused the ' +
    'ruling. "The {title}," the elder said when {actor} came through the crowd. "I sent for you ' +
    'because half the walls in this valley are still up on your word. They will take a ruling ' +
    'from you."\n\n' +
    'The deed was older than the town\'s second wall, and nobody doubted it. Nobody doubted the ' +
    'granary either. It had fed the town through last winter.',
  successAfterimage: 'Both sides had their say without a fight. The elder nodded to {actor} to rule.',
  failureAfterimage: 'The two sides shouted over each other, and {actor} heard half of the case.',
  successAtCostAfterimage: 'Both sides had their say, and by the end the two families had stopped looking at each other.',
  criticalSuccessAfterimage: '{actor} got both sides to say what they would settle for, in front of everyone.',
  criticalFailureAfterimage:
    'The hearing broke up in shouting, and the deed was torn at one corner before the elder got ' +
    'it back.',
  purposeLine: 'Hear the dispute',
  // THR-2159 — the fork's argument. Two specials, one per pole of
  // `preservation_transformation`; the Repertoire fills the rest of the hand.
  nudges: [
    {
      id: 'stone.read_the_first_deed',
      name: 'The First Deed',
      essenceCost: 1,
      forecastDelta: 0.06,
      poleLean: { axis: 'preservation_transformation', toward: 'positive' },
      effectLine: 'Lay the old deed before them, seal and all. A claim this old argues for holding it.',
      bandProse: {
        success: '{actor} read the old deed, and thought of the people who had kept it.',
        failure: '{actor} read the old deed, and half of it was too faded to read.',
      },
    },
    {
      id: 'stone.walk_the_new_wall',
      name: 'The New Wall',
      essenceCost: 1,
      forecastDelta: 0.06,
      poleLean: { axis: 'preservation_transformation', toward: 'negative' },
      effectLine: 'Show them what the settlement has built since the deed. New stone argues for the changing claim.',
      bandProse: {
        success: '{actor} looked at the granary, and thought of last winter.',
        failure: '{actor} looked at the granary, and saw a building on somebody\'s field.',
      },
    },
  ],
  deal: { count: 3, tags: ['lore', 'craft'] },
};

const step1RuleForOlderClaim: ActionStep = {
  reach: 'stone',
  duration: { min: 3, max: 4 },
  difficulty: 0.45,
  onSuccess: [
    {
      op: 'update_node',
      nodeId: '$target',
      changes: { reputationDelta: 0.10 },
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
    '{actor} ruled for the deed. The field belonged to the family, and it had belonged to them ' +
    'on the day the first granary post went in.\n\n' +
    'The grain-sellers could keep the building and pay rent on the ground, every harvest, for as ' +
    'long as it stood. One of them laughed out loud. The family\'s grandmother asked {actor} to ' +
    'say it again, slower, so that the clerk could write it down.\n\n' +
    'A ruling like that holds only if both sides leave the square with it. {actor} stood on the ' +
    'slab and waited to see who would walk off first.',
  successMetadata: { reputationDelta: 0.10 },
  failureMetadata: { reputationDelta: -0.05 },
  successAfterimage: 'Both sides put their marks to it. The grain-sellers did it last and without a word.',
  failureAfterimage:
    'The grain-sellers found the gap in the ruling before the clerk had finished writing: nobody ' +
    'had said how much rent.',
};

const step1RuleForTransformingClaim: ActionStep = {
  reach: 'stone',
  duration: { min: 3, max: 4 },
  difficulty: 0.50,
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
    '{actor} ruled for the granary. The town had eaten out of it all winter, and pulling it down ' +
    'over an old field would starve people who had no part in the quarrel.\n\n' +
    'The grain-sellers would own the ground, and they would pay the family for it in ten yearly ' +
    'sums. The family\'s grandmother folded the deed along its old creases and put it back inside ' +
    'her coat. She did not say she agreed.\n\n' +
    'A ruling like that holds only if both sides leave the square with it. {actor} stood on the ' +
    'slab and waited to see what she would do.',
  successMetadata: { reputationDelta: 0.05 },
  failureMetadata: { reputationDelta: -0.05 },
  successAfterimage:
    'The grain-sellers paid the first sum on the slab. The grandmother counted it twice and took ' +
    'it.',
  failureAfterimage:
    'The grandmother asked who had fed the town before the granary. Nobody answered, and the ' +
    'ruling sounded weaker for it.',
};

const step1Branch: ActionStepBranch = {
  branchOnStep: 0,
  // THR-2159 — the mortal decides; the fallback is the positive pole.
  decidedBy: { axis: 'preservation_transformation' },
  variants: {
    positive: step1RuleForOlderClaim,
    negative: step1RuleForTransformingClaim,
  },
  fallback: { ...step1RuleForOlderClaim },
};

// ─── Aftermath ───────────────────────────────────────────────────

const OLDER_CLAIM_AFTERMATH = {
  overview:
    'The elder had the ruling copied into the town ledger the next morning, with {actor}\'s name ' +
    'under it and three witnesses. The first rent was set at one sack in twenty.\n\n' +
    'Three days later the grandmother came to the elder\'s house with a jar of honey for the ' +
    '{title}. The elder said the {title} might already be on the road. She left the jar on the ' +
    'table anyway.\n\n' +
    'The grain-sellers paid nothing yet. On the twelfth day they wrote to their partners in the ' +
    'next town.',
  changes: [
    {
      id: 'older_ruling_recorded',
      kind: 'reputation' as const,
      title: 'The Stone\'s Judgement',
      detail: 'The family owns the field again, and the ruling stands in the ledger under {actor}\'s name.',
      polarity: 'gain' as const,
    },
    {
      id: 'older_losing_party_waits',
      kind: 'future_hook' as const,
      title: 'The Grain-Sellers\' Letter',
      detail:
        'The grain-sellers have written to their partners in the next town. They do not mean to pay ' +
        'rent.',
      polarity: 'loss' as const,
    },
  ],
  reactionPrompt:
    'The family has its field. The grain-sellers owe rent and are looking for a way out of it.',
  reactions: [
    {
      id: 'older_react_record',
      label: 'Have the ruling cut into the slab.',
      intent: 'Ink can be lost. Let the town walk past the words every market day.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'stone.positive',
          delta: 2,
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: '{actor}\'s ruling on the granary field has been cut into the market slab at {location}.',
          significance: 0.8,
        },
        {
          kind: 'hidden_mark' as const,
          category: 'secret_knowledge' as const,
          severity: 0.5,
          label: 'The grain-sellers of a granary dispute mean to get out of the rent {actor} set',
          revealFamilies: ['stone.legacy', 'settlement', 'conflict'],
        },
        {
          kind: 'encounter_seed' as const,
          templateId: UNPAID_RENT_ID,
          targetAgentId: '$actor',
          inheritContext: true,
          delayTicks: 50,
          priority: 1.2,
          seedLabel: 'The grain-sellers have stopped paying rent on the granary field',
        },
      ],
    },
    {
      id: 'older_react_let_fade',
      label: 'Leave it in the ledger.',
      intent: 'The ruling is written down and witnessed. Let the town get on with it.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'stone.positive',
          delta: 2,
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message:
            'The granary field at {location} went back to the family with the old deed, on {actor}\'s ' +
            'ruling.',
          significance: 0.65,
        },
        {
          kind: 'encounter_seed' as const,
          templateId: UNPAID_RENT_ID,
          targetAgentId: '$actor',
          inheritContext: true,
          delayTicks: 50,
          priority: 1.0,
          seedLabel: 'The grain-sellers have stopped paying rent on the granary field',
        },
      ],
    },
  ],
  byOutcome: OLDER_CLAIM_LOST,
} as const;

const TRANSFORMING_CLAIM_AFTERMATH = {
  overview:
    'The elder had the ruling witnessed before sunset. Most rulings wait three days in case ' +
    'somebody objects, and the elder did not want to give anybody three days.\n\n' +
    'The grandmother and her sons left {location} before their copy reached the door. They took ' +
    'the deed with them, and the first of the ten sums. A neighbor heard them ask the carter ' +
    'which towns had a court that could read an old hand.',
  changes: [
    {
      id: 'transform_ruling_recorded',
      kind: 'reputation' as const,
      title: 'The Stone\'s Judgement',
      detail: 'The granary stays, and the grain-sellers own the ground under it. The family has left town.',
      polarity: 'mixed' as const,
    },
    {
      id: 'transform_older_party_departed',
      kind: 'future_hook' as const,
      title: 'The Deed Goes to Court',
      detail: 'The family has taken the deed on the road to find a court that will hear them.',
      polarity: 'loss' as const,
    },
  ],
  reactionPrompt:
    'The town keeps its granary. The family has gone looking for another judge.',
  reactions: [
    {
      id: 'transform_react_record',
      label: 'Have the ruling cut into the slab.',
      intent:
        '{actor} ruled against an honest deed. Let the reason stand where anybody who comes to ' +
        'contest it can read it.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'stone.negative',
          delta: 1,
        },
        {
          kind: 'reputation_tally' as const,
          key: 'stone.positive',
          delta: -1,
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message:
            '{actor}\'s ruling for the granary has been cut into the market slab at {location}, with the ' +
            'reason under it.',
          significance: 0.75,
        },
        {
          kind: 'hidden_mark' as const,
          category: 'debt' as const,
          severity: 0.6,
          label: 'Took a family\'s field from them for the town\'s granary, and they have not forgiven it',
          revealFamilies: ['stone.legacy', 'settlement', 'conflict'],
        },
        {
          kind: 'encounter_seed' as const,
          query: { kind: 'encounter_template', tags: ['#fellowship_errand'] },
          delayTicks: 50,
          priority: 1.2,
          seedLabel: 'The family with the old deed has found a court that will hear them',
        },
      ],
    },
    {
      id: 'transform_react_let_fade',
      label: 'Leave it in the ledger.',
      intent: 'The town has its bread. Making a monument of the ruling would only rub it in.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'stone.negative',
          delta: 1,
        },
        {
          kind: 'reputation_tally' as const,
          key: 'stone.positive',
          delta: -1,
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: '{location} kept its granary on {actor}\'s ruling. The family that owned the field has left.',
          significance: 0.6,
        },
        {
          kind: 'encounter_seed' as const,
          query: { kind: 'encounter_template', tags: ['#fellowship_errand'] },
          delayTicks: 50,
          priority: 1.0,
          seedLabel: 'The family with the old deed has found a court that will hear them',
        },
      ],
    },
  ],
  byOutcome: TRANSFORMING_CLAIM_LOST,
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

export const THE_STONES_JUDGEMENT_TEMPLATE: UnifiedActionTemplate = withEncounterContract({
  id: 'reputation.stone.the_stones_judgement',
  stakes: {
    goal: 'settle the land dispute so that it stays settled',
    risk: 'leave the two families worse enemies than before',
    won: 'upheld the older claim before the square',
    lost: 'gave a ruling that one side picked apart on the spot',
    arms: {
      negative: {
        won: 'upheld the grain-sellers and the granary they had built',
        lost: 'ruled for the grain-sellers and convinced nobody',
      },
    },
  },
  rarityTier: 3,
  intrinsicTier: 'shaping',
  name: 'The Stone\'s Judgement',
  reach: 'stone',
  crudType: 'read',
  scale: 'local',

  steps: [step0TheDispute, step1Branch],

  apCost: 2,
  essenceCost: 2,

  actorAffinities: ['individual'],
  locationSubtypes: ['town', 'city', 'capital'],
  motivations: ['loyalty_ambition', 'honesty_cunning'],

  targetCategories: ['actor'],

  requiredTargetTraits: ['trait.reputation.stone.positive'],

  narrativeTemplates: {
    initiation:
      'The elder of {location} has a land dispute nobody will let rest: an old family deed against ' +
      'the granary built on top of it. Both sides will take a ruling from the {title}.',
    success:
      'The ruling was written down and both sides left the square with it.',
    failure:
      'The ruling did not close the dispute. Both sides left with a new thing to argue about, and ' +
      'the elder went home without saying goodbye.',
  },

  supportBundle: SUPPORT_BUNDLE,

  illustrationUrl: '/concept-art/encounters/the-stones-judgement.jpg',
  illustrationAlt: 'Open market square, a rough stone slab between two crowds. The agent stands on the slab, elder behind them, the two disputing parties flanking. Wind-whipped banners in the background.',

  aftermathConfig: {
    branchOnStep: 0,
    variants: {
      positive: OLDER_CLAIM_AFTERMATH,
      negative: TRANSFORMING_CLAIM_AFTERMATH,
    },
    fallback: { ...OLDER_CLAIM_AFTERMATH },
  },
});

export const THE_STONES_JUDGEMENT_TEMPLATE_CONTRACT: EncounterContract = buildLiteEncounterContract(THE_STONES_JUDGEMENT_TEMPLATE);
