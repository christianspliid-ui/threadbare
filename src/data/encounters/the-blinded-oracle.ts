/**
 * The Blinded Oracle — reputation-gated encounter, Eye reach, required-negative + iron.positive blocked.
 *
 * Gate: requiredTargetTraits: ['trait.reputation.eye.negative'] AND
 *       iron.positive has encounterGates.blocks: ['reputation.eye.the_blinded_oracle']
 *
 * Pattern: mixed-polarity — requires eye.negative AND rejects iron.positive holders.
 * The seer speaks only to those whose sight is already discredited, and refuses those
 * who come armed in martial renown. The proud cannot enter.
 *
 * THR-147: Final tranche of reputation-gated content (NOVEL gate pattern).
 *
 * ─── The mortal decides (THR-2160, THR-866 pattern) ──────────────────
 *
 * The god no longer clicks an ending. Step 0 was two cards whose ids were the
 * aftermath keys, so the click picked the ending. Now the fork decides on
 * `revelation_discretion`: a Seeker (+1) sits and takes the long-kept prophecy,
 * a Sentinel (−1) refuses it and asks the older question — how she lost her
 * sight. The god argues with a composed hand — two pole-leaning specials plus a
 * Repertoire fill — and the mortal answers.
 *
 * - Fork axis: `revelation_discretion`. `positive` = Take the Prophecy,
 *   `negative` = Ask How She Lost Her Sight. Variants, aftermath and
 *   `stakes.arms` are keyed to the pole (`branchDecision.ts` →
 *   `recordDecidedChoice`).
 * - `aftermathConfig.branchOnStep` stays 0, the deciding step (THR-979).
 * - The step-1 prose is re-voiced so the mortal does it, not the god.
 */

import { BURNED_HAND_ID } from './name-sequels';
import { PROPHECY_LOST, STORY_LOST } from './reputation-loss-endings';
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

const seerSpec: EncounterSupportActorSpec = {
  kind: 'actor',
  key: 'blinded_seer',
  delivery: 'lazy-materialize-on-trigger',
  persistence: 'must-persist',
  reuseNpcRoles: ['oracle', 'hermit', 'seer', 'civilian'],
  supportRole: 'petitioner',
  spawnNpcRole: 'civilian',
  spawnName: 'the Blinded Seer',
};

const dyingGroveSpec: EncounterSupportLocationSpec = {
  kind: 'location',
  key: 'dying_grove',
  delivery: 'pre-seeded',
  persistence: 'must-persist',
  sublocationTypeId: 'wilderness',
  fallbackName: 'The Dying Grove',
};

const hermitHutSpec: EncounterSupportLocationSpec = {
  kind: 'location',
  key: 'hermit_hut',
  delivery: 'pre-seeded',
  persistence: 'must-persist',
  sublocationTypeId: 'hut',
  fallbackName: 'The Hermit\'s Hut',
};

const SUPPORT_BUNDLE: EncounterSupportBundle = [seerSpec, dyingGroveSpec, hermitHutSpec];

// ─── Steps ───────────────────────────────────────────────────────

const step0TheSeer: ActionStep = {
  reach: 'eye',
  duration: { min: 1, max: 2 },
  difficulty: 0,
  onSuccess: [],
  onFailure: [],
  failBehavior: 'continue_weakened',
  narrativeTemplate:
    'The grove was dying from the ground up. The bark had gone gray to the height of a child, ' +
    'and the leaves above it were coming down green. The hut at its edge had one door and no ' +
    'window, since the woman inside had no use for one.\n\n' +
    'She sat facing the door. Somebody had put her eyes out years ago and had been neat about ' +
    'it. "Two steps, and then you stopped to listen," she said. "So you are the {title}. Sit."\n\n' +
    '"I had a prophecy the week before they did this to me. I have not told a priest and I have ' +
    'not told a lord. They would shout it. You make your living by hearing things and keeping ' +
    'your mouth shut. I would like it to go to somebody like that."',
  successAfterimage: '{actor} sat down on the bench. The seer moved her own chair closer.',
  failureAfterimage: '{actor} hesitated at the door. The seer heard it, and folded her hands.',
  successAtCostAfterimage:
    '{actor} sat down. Out among the gray trees a branch snapped, and the seer tilted her head ' +
    'at it.',
  criticalSuccessAfterimage:
    '{actor} knew before she spoke again that she had two things to tell, and that she wanted to ' +
    'be asked about the second.',
  criticalFailureAfterimage: 'She spoke too low and {actor} asked her to repeat it. She did not like that.',
  purposeLine: 'Sit with the seer',
  // THR-2160 — the fork's argument. Two specials, one per pole of
  // `revelation_discretion`; the Repertoire fills the rest of the hand.
  nudges: [
    {
      id: 'oracle.hear_the_held_words',
      name: 'Words Long Carried',
      essenceCost: 1,
      forecastDelta: 0.06,
      poleLean: { axis: 'revelation_discretion', toward: 'positive' },
      effectLine: 'Let them feel how long she has carried this prophecy. Words this heavy argue for taking them.',
      bandProse: {
        success: '{actor} felt the weight of the held words, and leaned in.',
        failure: '{actor} listened for the prophecy, and heard only the grove.',
      },
    },
    {
      id: 'oracle.see_the_empty_eyes',
      name: 'Empty Eyes',
      essenceCost: 1,
      forecastDelta: 0.06,
      poleLean: { axis: 'revelation_discretion', toward: 'negative' },
      effectLine: 'Show them the face that grew around her missing sight. A wound like this argues for the older question.',
      bandProse: {
        success: '{actor} saw what had been taken from her, and set the prophecy aside.',
        failure: '{actor} looked at her face, and found no question in it.',
      },
    },
  ],
  deal: { count: 3, tags: ['lore', 'insight'] },
};

const step1TakeProphecy: ActionStep = {
  reach: 'eye',
  duration: { min: 2, max: 4 },
  difficulty: 0.40,
  onSuccess: [
    { op: 'update_node', nodeId: '$target', changes: { reputationDelta: 0.05 } },
  ],
  onFailure: [
    { op: 'update_node', nodeId: '$target', changes: { reputationDelta: 0.00 } },
  ],
  failBehavior: 'continue_weakened',
  narrativeTemplate:
    '{actor} asked for the prophecy.\n\n' +
    '"Three things," said the seer. "First the water under this grove turns bitter. Then a man ' +
    'with a burned hand asks you for shelter. Then you are given a door to open or to leave ' +
    'shut, and you will want very much to open it." She said it flatly, like someone reading out ' +
    'a debt.\n\n' +
    'Then she said it again with every word in its place, and told {actor} to say it back. A ' +
    'prophecy carried out of here with one word wrong would be worse than none.',
  successMetadata: { reputationDelta: 0.05 },
  failureMetadata: { reputationDelta: 0.00 },
  successAfterimage: '{actor} said it back without a slip. The seer leaned back and breathed out.',
  failureAfterimage:
    '{actor} got two of the three. On the third the seer shook her head, and would not say it ' +
    'again.',
};

const step1AskAboutSight: ActionStep = {
  reach: 'eye',
  duration: { min: 2, max: 3 },
  difficulty: 0.30,
  onSuccess: [
    { op: 'update_node', nodeId: '$target', changes: { reputationDelta: 0.05 } },
  ],
  onFailure: [
    { op: 'update_node', nodeId: '$target', changes: { reputationDelta: 0.00 } },
  ],
  failBehavior: 'continue_weakened',
  narrativeTemplate:
    '{actor} left the prophecy where it was and asked who had done this to her.\n\n' +
    'Nobody had asked her that since it happened. She was quiet long enough for the fire to need ' +
    'wood. "They call themselves the Lamplit Order," she said. "They keep a list of people who ' +
    'see true. I was the ninth."\n\n' +
    'She stopped there. She was working out whether {actor} was asking for her sake or for a ' +
    'buyer\'s.',
  successMetadata: { reputationDelta: 0.05 },
  failureMetadata: { reputationDelta: 0.00 },
  successAfterimage: 'She gave three names and the town where the list is kept.',
  failureAfterimage: 'She gave the order\'s name and nothing else. "The rest when I know who pays you," she said.',
};

const step1Branch: ActionStepBranch = {
  branchOnStep: 0,
  // THR-2160 — the mortal decides; the fallback is the positive pole.
  decidedBy: { axis: 'revelation_discretion' },
  variants: {
    positive: step1TakeProphecy,
    negative: step1AskAboutSight,
  },
  fallback: { ...step1TakeProphecy },
};

// ─── Aftermath ───────────────────────────────────────────────────

const PROPHECY_AFTERMATH = {
  overview:
    'The water went first. Within the month the well nearest the grove turned bitter, and a ' +
    'farmer who had drunk from it all his life could not keep it down.\n\n' +
    'So the other two are coming as well: the man with the burned hand, and the door. The ' +
    'Lamplit Order, who blinded the seer, pay a woodcutter to tell them who visits her. He has ' +
    'told them about {actor}.',
  changes: [
    {
      id: 'prophecy_received',
      kind: 'reputation' as const,
      title: 'The Blinded Oracle\'s Prophecy',
      detail:
        '{actor} carries a prophecy in three parts. The first, the bitter water, has already come ' +
        'true.',
      polarity: 'mixed' as const,
    },
    {
      id: 'prophecy_order_notices',
      kind: 'future_hook' as const,
      title: 'The Lamplit Order',
      detail: 'The people who put out the seer\'s eyes know that {actor} sat with her.',
      polarity: 'loss' as const,
    },
  ],
  reactionPrompt:
    'One part of the prophecy has come true and two have not. The order that blinded the seer ' +
    'has {actor}\'s description.',
  reactions: [
    {
      id: 'prophecy_react_hold',
      label: 'Keep quiet and wait for the burned hand.',
      intent: '{actor} was chosen for keeping a secret. Let {them} keep it.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'eye.negative',
          delta: 1,
        },
        {
          kind: 'hidden_mark' as const,
          category: 'divine_favor' as const,
          severity: 0.55,
          label: 'carries the blind seer\'s prophecy: the bitter water, the burned hand, the door',
          revealFamilies: ['eye.prophecy', 'oracle', 'seer'],
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: 'The well by the dying grove has turned bitter. {actor} was told that it would.',
          significance: 0.75,
        },
        {
          kind: 'encounter_seed' as const,
          templateId: BURNED_HAND_ID,
          targetAgentId: '$actor',
          inheritContext: true,
          delayTicks: 45,
          priority: 0.85,
          seedLabel: 'A man with a burned hand is asking for shelter, as the blind seer said he would',
        },
      ],
    },
    {
      id: 'prophecy_react_investigate_order',
      label: 'Look into the order that blinded her.',
      intent: 'They will come asking sooner or later. Better that {actor} knows who they are first.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'eye.negative',
          delta: 1,
        },
        {
          kind: 'reputation_tally' as const,
          key: 'shadow.positive',
          delta: 1,
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message:
            '{actor} has begun asking about the Lamplit Order, who put out a seer\'s eyes. The order has ' +
            'noticed.',
          significance: 0.7,
        },
        {
          kind: 'spawn_clue' as const,
          source: 'encounter_outcome' as const,
          precision: 'vague' as const,
          targetRuinId: '$nearest_ruin',
        },
      ],
    },
  ],
  byOutcome: PROPHECY_LOST,
} as const;

const STORY_AFTERMATH = {
  overview:
    'She had told it once before, to a peddler who did not want to hear it. This time she told ' +
    'it in order: the men at the door, the one who apologized, the one who held the lamp.\n\n' +
    '{actor} left with an order\'s name and what it does to people who see true. The prophecy ' +
    'stayed with the seer. "It will keep," she said. "I have."\n\n' +
    'A woodcutter who is paid to watch the hut had already gone to tell somebody.',
  changes: [
    {
      id: 'story_told',
      kind: 'reputation' as const,
      title: 'What Was Done to Her',
      detail: '{actor} knows who blinded the seer and why. They keep a list of people who see true.',
      polarity: 'gain' as const,
    },
    {
      id: 'story_order_movement',
      kind: 'future_hook' as const,
      title: 'The Lamplit Order',
      detail: 'The order that blinded the seer has heard that a stranger was asking about it.',
      polarity: 'mixed' as const,
    },
  ],
  reactionPrompt:
    '{actor} has the name of the order that blinded the seer, and they have heard that somebody ' +
    'asked.',
  reactions: [
    {
      id: 'story_react_investigate',
      label: 'Investigate the order.',
      intent: 'She gave a name. Use it before they move their list somewhere else.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'eye.positive',
          delta: 1,
        },
        {
          kind: 'reputation_tally' as const,
          key: 'eye.negative',
          delta: -1,
        },
        {
          kind: 'encounter_seed' as const,
          encounterFamily: 'shadow.rival_strike',
          delayTicks: 30,
          priority: 0.7,
          labelFitsFamily: true,
          seedLabel: 'The Lamplit Order has learned that {actor} was asking about it',
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: '{actor} knows who put out a seer\'s eyes, and is asking about them.',
          significance: 0.6,
        },
      ],
    },
    {
      id: 'story_react_hold',
      label: 'Keep the name and do nothing yet.',
      intent: 'She trusted {actor} with it because {they} can keep a secret. Keep it.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'eye.positive',
          delta: 1,
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message:
            '{actor} sat with a blind seer in a dying grove and learned who took her eyes. She still has ' +
            'a prophecy nobody has heard.',
          significance: 0.55,
        },
      ],
    },
  ],
  byOutcome: STORY_LOST,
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

export const THE_BLINDED_ORACLE_TEMPLATE: UnifiedActionTemplate = withEncounterContract({
  id: 'reputation.eye.the_blinded_oracle',
  stakes: {
    goal: 'leave the blind seer\'s hut with what she knows',
    risk: 'come away with only half of what she had to tell',
    won: 'received the blind seer\'s prophecy whole',
    lost: 'took in only part of the seer\'s prophecy',
    arms: {
      negative: {
        won: 'heard from the seer how she lost her sight',
        lost: 'heard only part of how the seer lost her sight',
      },
    },
  },
  rarityTier: 3,
  intrinsicTier: 'shaping',
  name: 'The Blinded Oracle',
  reach: 'eye',
  crudType: 'read',
  scale: 'local',

  steps: [step0TheSeer, step1Branch],

  apCost: 1,
  essenceCost: 2,

  actorAffinities: ['individual'],
  // THR-1515: `settlement` was a subtype no location carries; read as the author's "any
  // settlement" and spelled as town / city / capital, which is what the world writes.
  locationSubtypes: ['wilderness', 'ruin', 'town', 'city', 'capital'],
  motivations: ['loyalty_ambition', 'mercy_ruthlessness'],

  targetCategories: ['actor'],

  requiredTargetTraits: ['trait.reputation.eye.negative'],

  narrativeTemplates: {
    initiation:
      'A blind seer in a dying grove has kept a prophecy to herself for years. She wants to tell ' +
      'it to somebody who can keep a secret, and she has heard of the {title}.',
    success:
      '{actor} left the hut knowing what no one else alive had been told.',
    failure:
      '{actor} left the hut with half of it. The seer shut the door and could be heard dragging a ' +
      'chair against it.',
  },

  supportBundle: SUPPORT_BUNDLE,

  illustrationUrl: '/concept-art/encounters/the-blinded-oracle.png',
  illustrationAlt: 'Wide shot: low hut interior, seated blinded figure in grey, visitor on a low bench, thin light from a single high window, a dying tree visible outside.',

  aftermathConfig: {
    branchOnStep: 0,
    variants: {
      positive: PROPHECY_AFTERMATH,
      negative: STORY_AFTERMATH,
    },
    fallback: { ...PROPHECY_AFTERMATH },
  },
});

export const THE_BLINDED_ORACLE_TEMPLATE_CONTRACT: EncounterContract = buildLiteEncounterContract(THE_BLINDED_ORACLE_TEMPLATE);
