/**
 * The Unmarked Crossing — reputation-gated encounter, Gold reach, required-negative.
 *
 * Gate: requiredTargetTraits: ['trait.reputation.gold.negative'] — the smuggler needs
 *       a seal already discredited. A clean name would be caught on inspection.
 * Pattern: required-negative — encounter surfaces only when gold.negative is held.
 *
 * THR-147: Final tranche of reputation-gated content.
 *
 * ─── The mortal decides (THR-2160, THR-866 pattern) ──────────────────
 *
 * The god no longer clicks an ending. Step 0 was two cards whose ids were the
 * aftermath keys, so the click picked the ending. Now the fork decides on
 * `asceticism_extravagance`: a Mender (+1) carries the blank manifests to the
 * merchant they were meant to defraud, a Magnate (−1) presses the seal and takes
 * the cut. The god argues with a composed hand — two pole-leaning specials plus
 * a Repertoire fill — and the mortal answers.
 *
 * - Fork axis: `asceticism_extravagance`. `positive` = Take the Manifest to its
 *   Rightful Owner, `negative` = Sign the Papers. Variants, aftermath and
 *   `stakes.arms` are keyed to the pole (`branchDecision.ts` →
 *   `recordDecidedChoice`). The fallback and the base stakes moved to the
 *   warning (the positive pole); signing is now the `negative` arm.
 * - `aftermathConfig.branchOnStep` stays 0, the deciding step (THR-979).
 * - The step-1 prose is re-voiced so the mortal does it, not the god.
 */

import { SALT_FISH_ID } from './name-sequels';
import { SEALING_LOST, TURNING_LOST } from './reputation-loss-endings';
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
import { MEANS_STEP } from '../mortal-means-constants';

// ─── Support Bundle ──────────────────────────────────────────────

const smugglerSpec: EncounterSupportActorSpec = {
  kind: 'actor',
  key: 'smuggler',
  delivery: 'lazy-materialize-on-trigger',
  persistence: 'must-persist',
  reuseNpcRoles: ['smuggler', 'criminal', 'merchant', 'sailor'],
  supportRole: 'petitioner',
  spawnNpcRole: 'civilian',
  spawnName: 'the Smuggler',
};

const wharfSpec: EncounterSupportLocationSpec = {
  kind: 'location',
  key: 'wharf',
  delivery: 'pre-seeded',
  persistence: 'must-persist',
  sublocationTypeId: 'wharf',
  fallbackName: 'The River Wharf',
};

const SUPPORT_BUNDLE: EncounterSupportBundle = [smugglerSpec, wharfSpec];

// ─── Steps ───────────────────────────────────────────────────────

const step0TheManifests: ActionStep = {
  reach: 'gold',
  duration: { min: 1, max: 2 },
  difficulty: 0,
  onSuccess: [],
  onFailure: [],
  failBehavior: 'continue_weakened',
  narrativeTemplate:
    'The barge was loaded and low in the water. Across the river the customs house had its lamps ' +
    'lit, and all of them were on the side facing the road.\n\n' +
    'The smuggler put a stack of papers and a stick of red wax down on a barrel. The papers were ' +
    'blank where the cargo should have been written. "Twelve crates," the smuggler said. "You ' +
    'don\'t need to know."\n\n' +
    '"An honest seal would get those opened. Yours won\'t. When they see the {title} on a paper ' +
    'they assume somebody has already been paid." It was offered as a compliment. A tenth of the ' +
    'cargo\'s price was in the bag next to the wax. The name of the merchant who thought he owned ' +
    'the crates was on the bottom sheet, half scraped off.',
  successAfterimage: '{actor} read the scraped-off name, and it was one {they} knew.',
  failureAfterimage: '{actor} asked what was in the crates. The smuggler began to pick up the papers.',
  successAtCostAfterimage: '{actor} read the scraped-off name. The smuggler saw {them} read it.',
  criticalSuccessAfterimage:
    '{actor} read the scraped-off name, and guessed from the weight of the crates what was in ' +
    'them.',
  criticalFailureAfterimage: '{actor} asked one question too many, loudly. A lamp moved in the customs house.',
  purposeLine: 'Look at the papers',
  // THR-2160 — the fork's argument. Two specials, one per pole of
  // `asceticism_extravagance`; the Repertoire fills the rest of the hand.
  nudges: [
    {
      id: 'crossing.name_the_merchant',
      name: 'A Named Victim',
      essenceCost: 1,
      forecastDelta: 0.06,
      poleLean: { axis: 'asceticism_extravagance', toward: 'positive' },
      effectLine: 'Show them whose name was scraped off the paper. A named victim argues for telling his agent.',
      bandProse: {
        success: '{actor} looked at the scraped-off name, and put the wax down.',
        failure: '{actor} looked at the scraped-off name, and it stayed only a name.',
      },
    },
    {
      id: 'crossing.weigh_the_cut',
      name: 'A Rich Cut',
      essenceCost: 1,
      forecastDelta: 0.06,
      poleLean: { axis: 'asceticism_extravagance', toward: 'negative' },
      effectLine: 'Let them feel how heavy the bag is. A tenth this rich argues for sealing the papers.',
      bandProse: {
        success: '{actor} lifted the bag, and reached for the wax.',
        failure: '{actor} lifted the bag, and it was lighter than it looked.',
      },
    },
  ],
  deal: { count: 3, tags: ['social', 'shadow'] },
};

const step1SignThePapers: ActionStep = {
  reach: 'gold',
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
    '{actor} counted the bag first. Then {they} wrote "salt fish" on the top sheet in a clear ' +
    'hand, and held the wax to the smuggler\'s lantern.\n\n' +
    'Twelve crates of salt fish. The crates did not smell of fish. The smuggler watched the wax ' +
    'drip and kept glancing across the river, where somebody was carrying a lamp from one window ' +
    'to the next.\n\n' +
    '{actor} pressed the seal down and held it there. It had to be clean. A smudged seal gets ' +
    'looked at twice.',
  successMetadata: { reputationDelta: 0.05 },
  failureMetadata: { reputationDelta: 0.00 },
  successAfterimage: 'It came up clean. The barge was round the bend before the lamp reached the river side.',
  failureAfterimage: 'The wax slid. The smuggler took the papers anyway, because there was no time to do it again.',
};

const step1TakeToOwner: ActionStep = {
  reach: 'gold',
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
    '{actor} said the seal was at {their} lodgings, took the papers "to have them ready", and ' +
    'walked round the corner.\n\n' +
    'Then {they} ran. The merchant\'s agent lived over a chandler\'s shop on the far side of the ' +
    'market and did not like being woken. He held the papers up to a candle and saw the scraped ' +
    'line, and he stopped complaining.\n\n' +
    'The barge needed the tide, and the tide was turning now. The agent was looking for his ' +
    'boots.',
  successMetadata: { reputationDelta: 0.05 },
  failureMetadata: { reputationDelta: 0.00 },
  successAfterimage: 'The customs men got a hook on the barge when it was ten feet off the wharf.',
  failureAfterimage:
    'The wharf was empty when they got there. The agent looked at {actor} and began to wonder ' +
    'how {they} had come by the papers.',
};

const step1Branch: ActionStepBranch = {
  branchOnStep: 0,
  // THR-2160 — the mortal decides; the fallback is the positive pole.
  decidedBy: { axis: 'asceticism_extravagance' },
  variants: {
    positive: step1TakeToOwner,
    negative: step1SignThePapers,
  },
  fallback: { ...step1TakeToOwner },
};

// ─── Aftermath ───────────────────────────────────────────────────

const SIGN_AFTERMATH = {
  // THR-1952 S2 — the Means half of this row of the money-encounter outcome table (THR-1872).
  outcomeEffects: {
    critical_success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP }],
    success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP }],
  },
  overview:
    'The bag was the right weight, and it did not last the month.\n\n' +
    'Down the river a merchant was told that his silk had been lost at sea. He had not sent it ' +
    'by sea. He asked the customs house whether any barge had gone down that night, and a young ' +
    'officer went to look. She found one: twelve crates of salt fish, sealed by the {title}. ' +
    'Nobody in that town had ever known {actor} to sell a fish.',
  changes: [
    {
      id: 'sign_cargo_crossed',
      kind: 'reputation' as const,
      title: 'Twelve Crates of Salt Fish',
      detail: '{actor} sealed a smuggler\'s cargo and was paid a tenth of it. It was somebody\'s silk.',
      polarity: 'mixed' as const,
    },
    {
      id: 'sign_customs_attention',
      kind: 'future_hook' as const,
      title: 'The Young Customs Officer',
      detail: 'A customs officer has the paper with {actor}\'s seal on it, and has begun asking about fish.',
      polarity: 'loss' as const,
    },
  ],
  reactionPrompt:
    'The silk is gone and {actor} has been paid. A customs officer has found the paper.',
  reactions: [
    {
      id: 'sign_react_let_it_move',
      label: 'Let the officer ask.',
      intent: 'A seal on a paper is not proof. {actor} has been asked worse.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'gold.negative',
          delta: 1,
        },
        {
          kind: 'hidden_mark' as const,
          category: 'concealed_action' as const,
          severity: 0.45,
          label: 'put a seal on twelve crates of stolen silk and called it salt fish',
          revealFamilies: ['gold.customs', 'merchant', 'river'],
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message:
            'Twelve crates of salt fish went down the river from {location} under {actor}\'s seal. They ' +
            'did not smell of fish.',
          significance: 0.55,
        },
        {
          kind: 'encounter_seed' as const,
          templateId: SALT_FISH_ID,
          targetAgentId: '$actor',
          inheritContext: true,
          delayTicks: 30,
          priority: 0.75,
          seedLabel: 'A customs officer has been asking about {actor} and some salt fish',
        },
      ],
    },
    {
      id: 'sign_react_trace_the_cargo',
      label: 'Find out where the silk went.',
      intent: '{actor}\'s name is on it. {They} may as well know who has it.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'gold.negative',
          delta: 1,
        },
        {
          kind: 'reputation_tally' as const,
          key: 'eye.positive',
          delta: 1,
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message:
            '{actor} has found out who bought twelve crates of stolen silk, and has not yet said what ' +
            'the information costs.',
          significance: 0.6,
        },
      ],
    },
  ],
  byOutcome: SEALING_LOST,
} as const;

const TURN_AFTERMATH = {
  overview:
    'There was dyed silk in the crates, under a layer of straw. The merchant had been told that ' +
    'it was lost at sea.\n\n' +
    'The agent wrote a careful report that did not mention {actor} at all, and he said that he ' +
    'thought this was a kindness. The smuggler got off the barge on the dark side and swam for ' +
    'it. The smuggler has had time since then to think about who took the papers round the ' +
    'corner and did not come back.',
  changes: [
    {
      id: 'turn_merchant_protected',
      kind: 'reputation' as const,
      title: 'The Protected Merchant',
      detail:
        '{actor} saved a merchant twelve crates of silk. The merchant\'s agent knows it, and nobody ' +
        'else does.',
      polarity: 'gain' as const,
    },
    {
      id: 'turn_smuggler_reprisal',
      kind: 'future_hook' as const,
      title: 'The Smuggler\'s Grievance',
      detail: 'The smuggler got away, lost everything, and knows exactly whose fault it was.',
      polarity: 'loss' as const,
    },
  ],
  reactionPrompt:
    'The silk is back with its owner. The smuggler is wet, ruined and at large.',
  reactions: [
    {
      id: 'turn_react_let_stand',
      label: 'Leave it out of the record.',
      intent: 'An honest act would ruin {actor}\'s name on that river. Keep it quiet.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'gold.positive',
          delta: 1,
        },
        {
          kind: 'reputation_tally' as const,
          key: 'gold.negative',
          delta: -1,
        },
        {
          kind: 'encounter_seed' as const,
          encounterFamily: 'shadow.rival_strike',
          delayTicks: 20,
          priority: 0.7,
          labelFitsFamily: true,
          seedLabel: 'The smuggler from the wharf has come looking for {actor}',
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message:
            'Twelve crates of stolen silk were stopped at the wharf. Nobody will say who tipped off the ' +
            'customs men.',
          significance: 0.55,
        },
      ],
    },
    {
      id: 'turn_react_shelter_merchant',
      label: 'Stay near the merchant\'s agent.',
      intent: 'The smuggler may go for him first. He is easier to find.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'gold.positive',
          delta: 1,
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message:
            '{actor} has been seen drinking with a silk merchant\'s agent, which has surprised everyone ' +
            'who knows either of them.',
          significance: 0.5,
        },
      ],
    },
  ],
  byOutcome: TURNING_LOST,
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

export const THE_UNMARKED_CROSSING_TEMPLATE: UnifiedActionTemplate = withEncounterContract({
  id: 'reputation.gold.the_unmarked_crossing',
  stakes: {
    goal: 'come out ahead of the smuggler\'s bargain at the wharf',
    risk: 'be left holding papers that cannot be explained',
    won: 'took the papers to the merchant\'s agent in time',
    lost: 'fetched the merchant\'s agent to an empty wharf',
    arms: {
      negative: {
        won: 'sealed the papers and saw the barge get away',
        lost: 'put a bad seal on papers that will be looked at',
      },
    },
  },
  rarityTier: 1,
  intrinsicTier: 'shaping',
  name: 'The Unmarked Crossing',
  reach: 'gold',
  crudType: 'write',
  scale: 'local',

  steps: [step0TheManifests, step1Branch],

  apCost: 1,
  essenceCost: 1,

  actorAffinities: ['individual'],
  // THR-1515: `settlement` dropped — no location carries that subtype, so it gated nothing.
  locationSubtypes: ['town', 'city', 'road'],
  motivations: ['mercy_ruthlessness', 'loyalty_ambition'],

  targetCategories: ['actor'],

  requiredTargetTraits: ['trait.reputation.gold.negative'],

  narrativeTemplates: {
    initiation:
      'A smuggler wants a seal on some blank papers tonight, and wants it from somebody the ' +
      'customs men already think is crooked: the {title}.',
    success:
      'By morning the barge was somebody else\'s trouble.',
    failure:
      'The night at the wharf ended badly, and there are papers about with {actor}\'s name near ' +
      'them.',
  },

  supportBundle: SUPPORT_BUNDLE,

  illustrationUrl: '/concept-art/encounters/the-unmarked-crossing.png',
  illustrationAlt: 'Wide shot: river wharf at dusk, barge at dock, two figures at a barrel with blank papers, distant customs house lit, Threadbare palette.',

  aftermathConfig: {
    branchOnStep: 0,
    variants: {
      positive: TURN_AFTERMATH,
      negative: SIGN_AFTERMATH,
    },
    fallback: { ...TURN_AFTERMATH },
  },
});

export const THE_UNMARKED_CROSSING_TEMPLATE_CONTRACT: EncounterContract = buildLiteEncounterContract(THE_UNMARKED_CROSSING_TEMPLATE);
