/**
 * The Jury of the Ruined — reputation-gated encounter, Stone reach, required-negative.
 *
 * Gate: requiredTargetTraits: ['trait.reputation.stone.negative'] — the circle of the
 *       dispossessed will only hear testimony from a judge whose own name is broken.
 * Pattern: required-negative — encounter surfaces only when stone.negative is held.
 *
 * THR-147: Final tranche of reputation-gated content.
 *
 * ─── The mortal decides (THR-2160, THR-866 pattern) ──────────────────
 *
 * The god no longer clicks an ending. Step 0 was two cards whose ids were the
 * aftermath keys, so the click picked the ending. Now the fork decides on
 * `loyalty_ambition`: a Sworn (+1) stands with the circle of the ruined and gives
 * the verdict they called for, a Renegade (−1) breaks with the circle and rules
 * on the evidence against its grief. The god argues with a composed hand — two
 * pole-leaning specials plus a Repertoire fill — and the mortal answers.
 *
 * - Fork axis: `loyalty_ambition`. `positive` = Deliver the Verdict the Circle
 *   Expects, `negative` = Rule Against the Circle. Variants, aftermath and
 *   `stakes.arms` are keyed to the pole (`branchDecision.ts` →
 *   `recordDecidedChoice`).
 * - `aftermathConfig.branchOnStep` stays 0, the deciding step (THR-979).
 * - The step-1 prose is re-voiced so the mortal does it, not the god.
 */

import { VERDICT_LOST, CENSURE_LOST } from './reputation-loss-endings';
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

const circleSpec: EncounterSupportActorSpec = {
  kind: 'actor',
  key: 'circle_of_dispossessed',
  delivery: 'lazy-materialize-on-trigger',
  persistence: 'must-persist',
  reuseNpcRoles: ['civilian', 'farmer', 'laborer', 'refugee'],
  supportRole: 'petitioner',
  spawnNpcRole: 'civilian',
  spawnName: 'the Circle',
};

const ruinedGrangeSpec: EncounterSupportLocationSpec = {
  kind: 'location',
  key: 'ruined_grange',
  delivery: 'pre-seeded',
  persistence: 'must-persist',
  sublocationTypeId: 'ruin',
  fallbackName: 'The Ruined Grange',
};

const SUPPORT_BUNDLE: EncounterSupportBundle = [circleSpec, ruinedGrangeSpec];

// ─── Steps ───────────────────────────────────────────────────────

const step0TheCircle: ActionStep = {
  reach: 'stone',
  duration: { min: 1, max: 2 },
  difficulty: 0,
  onSuccess: [],
  onFailure: [],
  failBehavior: 'continue_weakened',
  narrativeTemplate:
    'The grange had burned two winters ago. Eight people sat in what was left of it, on stones ' +
    'they had pulled out of the walls. There was no roof, and a thin rain was coming in.\n\n' +
    'Two of their neighbors stood in the middle. They were accused of selling the stream: a ' +
    'miller upriver had paid them for the water, and since then the lower fields had been dust.\n\n' +
    '"We don\'t want a proper judge," said the woman who spoke for the eight. "A proper judge ' +
    'burned us out. We asked for the {title}, because whatever else they say about you, they say ' +
    'you never took back a word." Nobody was writing anything down.',
  successAfterimage: 'The eight told it in turn, and the two accused did not deny the money.',
  failureAfterimage: 'Everyone talked at once. {actor} could not get a straight account of who had sold what.',
  successAtCostAfterimage:
    'The eight told it in turn. By the end the families of the accused were at the broken ' +
    'doorway, listening.',
  criticalSuccessAfterimage: '{actor} had it straight at once: who was paid, how much, and what for.',
  criticalFailureAfterimage:
    'Two of the eight came to blows about the order of speaking. {actor} heard very little about ' +
    'the stream.',
  purposeLine: 'Hear the eight',
  // THR-2160 — the fork's argument. Two specials, one per pole of
  // `loyalty_ambition`; the Repertoire fills the rest of the hand.
  nudges: [
    {
      id: 'jury.share_the_broken_name',
      name: 'One of Their Own',
      essenceCost: 1,
      forecastDelta: 0.06,
      poleLean: { axis: 'loyalty_ambition', toward: 'positive' },
      effectLine: 'Remind them what these eight have lost. A loss this big argues for standing with them.',
      bandProse: {
        success: '{actor} looked at the burned walls, and thought of who had lived there.',
        failure: '{actor} looked at the burned walls, and wondered what they had to do with a stream.',
      },
    },
    {
      id: 'jury.read_the_water_deed',
      name: 'The Water Deed',
      essenceCost: 1,
      forecastDelta: 0.06,
      poleLean: { axis: 'loyalty_ambition', toward: 'negative' },
      effectLine:
        'Show them there is a paper nobody has asked to see. Evidence this thin argues against the ' +
        'eight.',
      bandProse: {
        success: '{actor} noticed that nobody had said what the miller\'s money was for.',
        failure: '{actor} wondered about the miller\'s money, and did not get an answer.',
      },
    },
  ],
  deal: { count: 3, tags: ['lore', 'social'] },
};

const step1DeliverVerdict: ActionStep = {
  reach: 'stone',
  duration: { min: 2, max: 3 },
  difficulty: 0.35,
  onSuccess: [
    { op: 'update_node', nodeId: '$target', changes: { reputationDelta: 0.05 } },
  ],
  onFailure: [
    { op: 'update_node', nodeId: '$target', changes: { reputationDelta: 0.00 } },
  ],
  failBehavior: 'continue_weakened',
  narrativeTemplate:
    '{actor} found against them. The two would give the miller his money back, open the stream, ' +
    'and work the lower fields without pay until harvest.\n\n' +
    'The younger one started to beg. His mother shouted from the doorway. Then one of the eight ' +
    'stood up and asked whether that was too hard, and another stood up beside her.\n\n' +
    'There was no guard here and no court above this one. The verdict was worth exactly as much ' +
    'as {actor}\'s willingness to stand in the rain and say it again.',
  successMetadata: { reputationDelta: 0.05 },
  failureMetadata: { reputationDelta: 0.00 },
  successAfterimage: '{actor} said it again, word for word. The eight sat down. The mother stopped shouting.',
  failureAfterimage:
    '{actor} said it again, and it came out softer: until midsummer, not harvest. Everybody ' +
    'noticed.',
};

const step1RuleAgainstCircle: ActionStep = {
  reach: 'stone',
  duration: { min: 2, max: 3 },
  difficulty: 0.45,
  onSuccess: [
    { op: 'update_node', nodeId: '$target', changes: { reputationDelta: 0.05 } },
  ],
  onFailure: [
    { op: 'update_node', nodeId: '$target', changes: { reputationDelta: 0.00 } },
  ],
  failBehavior: 'continue_weakened',
  narrativeTemplate:
    '{actor} asked to see what the miller had paid for. One of the accused had the paper in his ' +
    'boot. It sold him the water of the east ditch. The stream was not in it.\n\n' +
    '"They sold what was theirs," {actor} said. "The miller took the rest. You have the wrong ' +
    'two people."\n\n' +
    'Eight people had walked here in the rain to hear something else. They stood up one after ' +
    'another and told {actor} what they thought of that, and the paper went from hand to hand ' +
    'and got wet.',
  successMetadata: { reputationDelta: 0.05 },
  failureMetadata: { reputationDelta: 0.00 },
  successAfterimage:
    '{actor} did not take back a word. The woman who spoke for them read the paper last, and ' +
    'swore, and sat down.',
  failureAfterimage:
    '{actor} had to shout to be heard, and gave up before the end. Nobody had looked properly at ' +
    'the paper.',
};

const step1Branch: ActionStepBranch = {
  branchOnStep: 0,
  // THR-2160 — the mortal decides; the fallback is the positive pole.
  decidedBy: { axis: 'loyalty_ambition' },
  variants: {
    positive: step1DeliverVerdict,
    negative: step1RuleAgainstCircle,
  },
  fallback: { ...step1DeliverVerdict },
};

// ─── Aftermath ───────────────────────────────────────────────────

const VERDICT_AFTERMATH = {
  overview:
    'The stream was running again within the week. The older of the two accused came to the ' +
    'lower fields every morning and worked without talking to anyone.\n\n' +
    'The younger one went over the hill to his cousins and told them that eight beggars and the ' +
    '{title} had made a slave of his brother. His cousins have horses.',
  changes: [
    {
      id: 'verdict_ruling_made',
      kind: 'reputation' as const,
      title: 'The Stream Runs Again',
      detail: 'The lower fields have water, on {actor}\'s word and nothing else.',
      polarity: 'mixed' as const,
    },
    {
      id: 'verdict_accused_moves',
      kind: 'future_hook' as const,
      title: 'The Cousins Over the Hill',
      detail:
        'One of the two went to his cousins with {actor}\'s name. They have horses, and time before ' +
        'harvest.',
      polarity: 'loss' as const,
    },
  ],
  reactionPrompt:
    'The farmers have their water. One of the two they judged has gone to fetch his cousins.',
  reactions: [
    {
      id: 'verdict_react_hold',
      label: 'Let the verdict stand.',
      intent: '{actor} said it twice in the rain. There is nothing to add.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'stone.negative',
          delta: 1,
        },
        {
          kind: 'hidden_mark' as const,
          category: 'reputation_note' as const,
          severity: 0.4,
          label: 'judged a stolen stream for the burned-out farmers, with no court behind it',
          revealFamilies: ['stone.dispossessed', 'grange', 'water_rights'],
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: 'The burned-out farmers near {location} have their stream back. {actor} was their judge.',
          significance: 0.6,
        },
        {
          kind: 'encounter_seed' as const,
          encounterFamily: 'shadow.rival_strike',
          delayTicks: 30,
          priority: 0.75,
          labelFitsFamily: true,
          seedLabel: 'The cousins from over the hill have come about the verdict at the grange',
        },
      ],
    },
    {
      id: 'verdict_react_stay_visible',
      label: 'Have {actor} stay until harvest.',
      intent: 'The verdict is only as good as the one who gave it. Let {them} be seen there.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'stone.negative',
          delta: 1,
        },
        {
          kind: 'reputation_tally' as const,
          key: 'heart.positive',
          delta: 1,
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message:
            '{actor} judged a stolen stream at the burned grange, and has been seen in the lower fields ' +
            'since.',
          significance: 0.55,
        },
      ],
    },
  ],
  byOutcome: VERDICT_LOST,
} as const;

const CIRCLE_CENSURE_AFTERMATH = {
  overview:
    'The eight went home without thanking anyone. For a week nobody in the lower fields would ' +
    'sell {actor} an egg.\n\n' +
    'The paper made the rounds, though. On the eighth day two of the eight walked upriver with ' +
    'the two they had accused, to have a look at the miller\'s sluice. It was wider than it had ' +
    'any right to be.',
  changes: [
    {
      id: 'ruled_against_law_held',
      kind: 'reputation' as const,
      title: 'The East Ditch',
      detail: 'The two accused went free. They had sold a ditch, and the miller had taken a stream.',
      polarity: 'mixed' as const,
    },
    {
      id: 'ruled_against_censure',
      kind: 'future_hook' as const,
      title: 'Nobody Sells {title} an Egg',
      detail:
        'The farmers wanted a verdict against their neighbors and did not get one. They have not ' +
        'forgiven {actor} for it.',
      polarity: 'loss' as const,
    },
  ],
  reactionPrompt:
    '{actor} was right and nobody thanked {them}. The farmers have begun to look at the miller.',
  reactions: [
    {
      id: 'ruled_react_hold',
      label: 'Let them be angry.',
      intent: 'They will work it out at the sluice. {actor} need not be there to hear it said.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'stone.positive',
          delta: 1,
        },
        {
          kind: 'reputation_tally' as const,
          key: 'stone.negative',
          delta: -1,
        },
        {
          kind: 'encounter_seed' as const,
          encounterFamily: 'shadow.rival_strike',
          delayTicks: 25,
          priority: 0.75,
          labelFitsFamily: true,
          seedLabel: 'The burned-out farmers have made up their minds about {actor}',
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message:
            '{actor} was asked to judge two farmers at the burned grange and found for them. The rest ' +
            'are furious.',
          significance: 0.6,
        },
      ],
    },
    {
      id: 'ruled_react_explain',
      label: 'Send {actor} back to explain.',
      intent: 'Eight people heard "you are wrong" and nothing after it. Let them hear the rest.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'stone.positive',
          delta: 1,
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message:
            '{actor} went back to the burned grange with the miller\'s paper and read it to anyone who ' +
            'would stand still.',
          significance: 0.55,
        },
      ],
    },
  ],
  byOutcome: CENSURE_LOST,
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

export const THE_JURY_OF_THE_RUINED_TEMPLATE: UnifiedActionTemplate = withEncounterContract({
  id: 'reputation.stone.the_jury_of_the_ruined',
  stakes: {
    goal: 'give a verdict that the burned-out farmers will live with',
    risk: 'leave the farmers without a verdict they believe in',
    won: 'found against the two accused and made it hold',
    lost: 'found against the two accused and then gave ground',
    arms: {
      negative: {
        won: 'found for the two accused, on the evidence',
        lost: 'found for the two accused and was shouted down',
      },
    },
  },
  rarityTier: 1,
  intrinsicTier: 'shaping',
  name: 'The Jury of the Ruined',
  reach: 'stone',
  crudType: 'write',
  scale: 'local',

  steps: [step0TheCircle, step1Branch],

  apCost: 1,
  essenceCost: 1,

  actorAffinities: ['individual'],
  // THR-1515: `settlement` was a subtype no location carries; read as the author's "any
  // settlement" and spelled as town / city / capital, which is what the world writes.
  locationSubtypes: ['ruin', 'hamlet', 'wilderness', 'town', 'city', 'capital'],
  motivations: ['loyalty_ambition', 'mercy_ruthlessness'],

  targetCategories: ['actor'],

  requiredTargetTraits: ['trait.reputation.stone.negative'],

  narrativeTemplates: {
    initiation:
      'Eight burned-out farmers are holding their own trial in a grange with no roof, and they ' +
      'want the {title} to judge it.',
    success:
      'The verdict held. The eight walked home in the rain.',
    failure:
      'The trial broke up with nobody sure what had been decided.',
  },

  supportBundle: SUPPORT_BUNDLE,

  illustrationUrl: '/concept-art/encounters/the-jury-of-the-ruined.png',
  illustrationAlt: 'Wide shot: roofless burned-out grange, circle of seated figures on salvaged stones, two figures standing in the center, overcast sky above open walls.',

  aftermathConfig: {
    branchOnStep: 0,
    variants: {
      positive: VERDICT_AFTERMATH,
      negative: CIRCLE_CENSURE_AFTERMATH,
    },
    fallback: { ...VERDICT_AFTERMATH },
  },
});

export const THE_JURY_OF_THE_RUINED_TEMPLATE_CONTRACT: EncounterContract = buildLiteEncounterContract(THE_JURY_OF_THE_RUINED_TEMPLATE);
