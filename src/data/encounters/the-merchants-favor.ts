/**
 * The Merchant's Favor — reputation-gated encounter, Gold reach, required-positive.
 *
 * Gate: requiredTargetTraits: ['trait.reputation.gold.positive']
 * Pattern: required-positive — encounter surfaces only for agents with Gold positive reputation.
 *
 * THR-146: Middle tranche of reputation-gated content.
 *
 * ─── The mortal decides (THR-2159, THR-866 pattern) ──────────────────
 *
 * The god no longer clicks an ending. Step 0 was two cards whose ids were the
 * aftermath keys, so the click picked the ending. Now the fork decides on
 * `asceticism_extravagance`: a Mender (+1) spends their own standing at the guildhall for the merchant, a Magnate (−1) declines and maps the robbery for their own profit. The god argues with a composed hand — two
 * pole-leaning specials plus a Repertoire fill — and the mortal answers.
 *
 * - Fork axis: `asceticism_extravagance`. `positive` = Intercede Personally,
 *   `negative` = Mark the Robbers. Variants, aftermath and `stakes.arms` are keyed
 *   to the pole, because pole mode writes the bare pole key
 *   (`branchDecision.ts` → `recordDecidedChoice`).
 * - `aftermathConfig.branchOnStep` stays 0, the deciding step (THR-979).
 * - The step-1 prose is re-voiced so the mortal does it, not the god.
 */

import { EVERY_DEBT_BUT_ONE_ID } from './name-sequels';
import { INTERCEDE_LOST, MARK_LOST } from './reputation-loss-endings';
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

const merchantSpec: EncounterSupportActorSpec = {
  kind: 'actor',
  key: 'merchant',
  delivery: 'lazy-materialize-on-trigger',
  persistence: 'must-persist',
  reuseNpcRoles: ['merchant', 'trader', 'guild-member', 'civilian'],
  supportRole: 'merchant',
  spawnNpcRole: 'merchant',
  spawnName: 'the Merchant',
};

const guildhallSpec: EncounterSupportLocationSpec = {
  kind: 'location',
  key: 'guildhall',
  delivery: 'pre-seeded',
  persistence: 'must-persist',
  sublocationTypeId: 'guildhall',
  fallbackName: 'The Merchant\'s Guildhall',
};

const SUPPORT_BUNDLE: EncounterSupportBundle = [merchantSpec, guildhallSpec];

// ─── Steps ───────────────────────────────────────────────────────

const step0TheKneeling: ActionStep = {
  reach: 'gold',
  duration: { min: 1, max: 2 },
  difficulty: 0,
  onSuccess: [],
  onFailure: [],
  failBehavior: 'continue_weakened',
  narrativeTemplate:
    '{cast:merchant} had lost a caravan. It had been robbed three days out, down to the harness, ' +
    'and the driver was left on the road with a broken wrist. The guildhall was not discussing ' +
    'the robbery. It was discussing whether {cast:merchant} could still pay.\n\n' +
    'The merchant had borrowed the fare here from a sister, and turned out an empty purse on the ' +
    'table to show that it was true. A button fell out.\n\n' +
    '"I am not asking for coin," the merchant said. "I asked who in {location} the guild listens ' +
    'to, and six people said {title}. I need somebody to say my name in there before they strike ' +
    'it off."',
  successAfterimage:
    '{actor} had the whole story: the road, the day, the driver, and what the guild meant to do ' +
    'on the last day of the month.',
  failureAfterimage:
    'The merchant told it out of order and twice, and {actor} was not sure what was being asked ' +
    'for.',
  successAtCostAfterimage: 'The merchant told all of it, went red, and could not look at {actor} afterward.',
  criticalSuccessAfterimage:
    '{actor} saw how the robbery had been done, and what the guild would do about it, before the ' +
    'merchant had finished.',
  criticalFailureAfterimage: 'The merchant\'s story turned into a list of sums, and {actor} lost the thread.',
  purposeLine: 'Hear the merchant',
  // THR-2159 — the fork's argument. Two specials, one per pole of
  // `asceticism_extravagance`; the Repertoire fills the rest of the hand.
  nudges: [
    {
      id: 'merchant.see_his_empty_pouch',
      name: 'Empty Pouch',
      essenceCost: 1,
      forecastDelta: 0.06,
      poleLean: { axis: 'asceticism_extravagance', toward: 'positive' },
      effectLine: 'Turn their eyes to what the merchant lost. A ruined man argues for spending your standing.',
      bandProse: {
        success: '{actor} looked at the button on the table, and could not leave it at that.',
        failure: '{actor} looked at the empty purse, and thought of other empty purses.',
      },
    },
    {
      id: 'merchant.trace_the_robbery',
      name: 'Pattern of the Robbery',
      essenceCost: 1,
      forecastDelta: 0.06,
      poleLean: { axis: 'asceticism_extravagance', toward: 'negative' },
      effectLine: 'Let them see that the robbers knew the day. A pattern argues for profit, not pity.',
      bandProse: {
        success: '{actor} noticed that the robbers had known the day.',
        failure: '{actor} looked for a pattern in it, and found only bad luck.',
      },
    },
  ],
  deal: { count: 3, tags: ['social', 'insight'] },
};

const step1Intercede: ActionStep = {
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
    '{actor} went to the guildhall. The guildmaster was having an argument about a tariff and ' +
    'broke it off when he saw who had come in, since the last three people to be snubbed by him ' +
    'had not paid for the new roof.\n\n' +
    '{actor} asked for one thing. The merchant should be heard as a man who had been robbed, ' +
    'before he was written down as a man who had not paid.\n\n' +
    'The guildmaster turned a pen over. A favor like that is spent once. He was deciding whether ' +
    'this was really what {actor} wanted to spend it on.',
  successMetadata: { reputationDelta: 0.05 },
  failureMetadata: { reputationDelta: 0.00 },
  successAfterimage:
    '"Tomorrow morning," the guildmaster said, to his clerk. The clerk wrote down the merchant\'s ' +
    'name.',
  failureAfterimage: '"I will look into it," the guildmaster said, and picked up the tariff again.',
};

const step1MarkRobbers: ActionStep = {
  reach: 'gold',
  duration: { min: 2, max: 3 },
  difficulty: 0.35,
  difficultyContext: 'intel_sensitive',
  onSuccess: [
    { op: 'update_node', nodeId: '$target', changes: { reputationDelta: -0.05 } },
  ],
  onFailure: [
    { op: 'update_node', nodeId: '$target', changes: { reputationDelta: 0.00 } },
  ],
  failBehavior: 'continue_weakened',
  narrativeTemplate:
    '{actor} did not offer to go to the guildhall. {They} asked about the robbery instead: which ' +
    'bend in the road, what time of day, what they had left behind.\n\n' +
    'They had left the driver alive and the lamp oil on the cart. Only somebody with oil of ' +
    'their own nearby does that. And robbers who knew the day a caravan passed had been told it ' +
    'by someone.\n\n' +
    '"What is the driver called?" {actor} asked. The merchant had to think. It was the first ' +
    'useful question anybody had put to the merchant since it happened, and it was not the help ' +
    'that had been asked for.',
  successMetadata: { reputationDelta: -0.05 },
  failureMetadata: { reputationDelta: 0.00 },
  successAfterimage: 'Ossian. The driver was called Ossian, and he had seen a face.',
  failureAfterimage:
    'The merchant did not know the driver\'s name, and left thinking {actor} had been amusing ' +
    '{themselves}.',
};

const step1Branch: ActionStepBranch = {
  branchOnStep: 0,
  // THR-2159 — the mortal decides; the fallback is the positive pole.
  decidedBy: { axis: 'asceticism_extravagance' },
  variants: {
    positive: step1Intercede,
    negative: step1MarkRobbers,
  },
  fallback: { ...step1Intercede },
};

// ─── Aftermath ───────────────────────────────────────────────────

const INTERCEDE_AFTERMATH = {
  // THR-1952 S2 — the Means half of this row of the money-encounter outcome table (THR-1872).
  outcomeEffects: {
    critical_success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP, targetAgentId: '$cast:merchant' }],
    success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP, targetAgentId: '$cast:merchant' }],
  },
  overview:
    'The merchant stood in front of the full committee the next morning, and by noon was written ' +
    'down as robbed and no longer as a defaulter. That meant credit. Six weeks later there was a ' +
    'supply contract, and the sister had her money back.\n\n' +
    'A bolt of good blue cloth came for {actor} by carrier. There was no note with it. Folded ' +
    'into the middle was a button.',
  changes: [
    {
      id: 'intercede_guild_standing',
      kind: 'reputation' as const,
      title: 'The Guildhall Door',
      detail: '{actor} spoke for the merchant and the guild listened. The merchant is trading again.',
      polarity: 'gain' as const,
    },
    {
      id: 'intercede_merchant_thread',
      kind: 'future_hook' as const,
      title: 'Blue Cloth and a Button',
      detail: 'The merchant has begun to pay {actor} back, and does not seem to think that cloth covers it.',
      polarity: 'gain' as const,
    },
  ],
  reactionPrompt: 'The merchant is back on the guild\'s books and knows whom to thank.',
  reactions: [
    {
      id: 'intercede_react_hold',
      label: 'Stay in touch.',
      intent: 'A merchant who owes {actor} a living hears things on every road. Keep the door open.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'gold.positive', delta: 1 },
        {
          // Choosing to keep a merchant thread open with prior trade_route intel —
          // the ascendant reads this debt against caravans they already know.
          kind: 'intel_referenced_prose' as const,
          category: 'trade_route' as const,
          prose: {
            reliable: '{name} read the merchant\'s ruin against the caravans {they} already understood — the loss pattern fit a route the ledgers had marked, and the favor would compound in the directions the trade ran.',
            uncertain: '{name} weighed the merchant\'s prospects against half-remembered routes — most aligned with where the cloth could be sold again, some required reading the road fresh.',
            dubious: '{name} reached for the trade arithmetic the rumor had supplied, and the rumor had aged — the merchant\'s recovery would not travel along the route {name} had been told to expect.',
          },
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message:
            '{actor} got a ruined merchant back on the guild\'s books at {location}. The merchant has ' +
            'sent cloth.',
          significance: 0.6,
        },
        {
          kind: 'encounter_seed' as const,
          templateId: EVERY_DEBT_BUT_ONE_ID,
          targetAgentId: '$actor',
          inheritContext: true,
          delayTicks: 30,
          priority: 0.8,
          seedLabel: 'The merchant {actor} spoke for is rich again, and has paid every debt but one',
        },
      ],
    },
    {
      id: 'intercede_react_close',
      label: 'Call it even.',
      intent: 'It was one word in one room. Keep the cloth and close the account.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'gold.positive', delta: 1 },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message:
            '{actor} spoke for a ruined merchant at the guildhall and wanted nothing for it. People are ' +
            'repeating that part.',
          significance: 0.5,
        },
      ],
    },
  ],
  byOutcome: INTERCEDE_LOST,
} as const;

const MARK_AFTERMATH = {
  overview:
    '{actor} found Ossian in the next town with his wrist tied to somebody\'s chair leg. He had ' +
    'seen the face of the man who counted the crates, and he had seen it before, behind the ' +
    'counter of the guild\'s own warehouse.\n\n' +
    'The merchant was struck off at the end of the month and never knew that {actor} had done ' +
    'anything at all. But {actor} knew which bend in the road, and which clerk.',
  changes: [
    {
      id: 'mark_shadow_trace',
      kind: 'reputation' as const,
      title: 'The Road Note',
      detail: '{actor} knows how the caravan was robbed, and that a guild clerk sold them the day.',
      polarity: 'mixed' as const,
    },
    {
      id: 'mark_bandit_thread',
      kind: 'future_hook' as const,
      title: 'The Pattern',
      detail:
        'The robbers have a camp near the bend, and a friend in the guild warehouse. {actor} knows ' +
        'both.',
      polarity: 'loss' as const,
    },
  ],
  reactionPrompt: 'The merchant is ruined. {actor} knows who did it and who helped them.',
  reactions: [
    {
      id: 'mark_react_pursue',
      label: 'Go after the robbers.',
      intent: 'A camp, a clerk and a road they will use again. Do not let {actor} sit on it.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'shadow.positive', delta: 1 },
        {
          kind: 'hidden_mark' as const,
          category: 'secret_knowledge' as const,
          severity: 0.35,
          label: 'knows which road the robbers use and which guild clerk sells them the days',
          revealFamilies: ['gold.betrayal', 'shadow.retribution'],
        },
        {
          kind: 'encounter_seed' as const,
          encounterFamily: 'shadow.rival_strike',
          delayTicks: 20,
          priority: 0.75,
          labelFitsFamily: true,
          seedLabel: 'The caravan robbers have learned that {actor} knows about them',
        },
      ],
    },
    {
      id: 'mark_react_release',
      label: 'Let it get about.',
      intent: 'Tell a carter or two which bend to avoid. That is worth something to everybody.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'gold.positive', delta: -1 },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message:
            'Carters out of {location} have stopped using a certain bend in the road. {actor} told them ' +
            'why.',
          significance: 0.4,
        },
      ],
    },
  ],
  byOutcome: MARK_LOST,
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

export const THE_MERCHANTS_FAVOR_TEMPLATE: UnifiedActionTemplate = withEncounterContract({
  id: 'reputation.gold.the_merchants_favor',
  stakes: {
    goal: 'turn the merchant\'s robbery to somebody\'s good',
    risk: 'leave the merchant on the books as a defaulter',
    won: 'got the robbed merchant before the guild committee',
    lost: 'got the guildmaster to listen but not to help',
    arms: {
      negative: {
        won: 'learned how the robbers work and what the driver saw',
        lost: 'sent the merchant off with nothing in hand',
      },
    },
  },
  rarityTier: 1,
  intrinsicTier: 'shaping',
  name: 'The Merchant\'s Favor',
  reach: 'gold',
  crudType: 'read',
  scale: 'local',

  steps: [step0TheKneeling, step1Branch],

  apCost: 1,
  essenceCost: 1,

  actorAffinities: ['individual'],
  // THR-1515: `settlement` dropped — no location carries that subtype, so it gated nothing.
  locationSubtypes: ['town', 'city'],
  motivations: ['loyalty_ambition', 'mercy_ruthlessness'],

  targetCategories: ['actor'],

  requiredTargetTraits: ['trait.reputation.gold.positive'],

  narrativeTemplates: {
    initiation:
      'A merchant who has been robbed of everything needs one word said at the guildhall, and has ' +
      'come to {title} to ask for it.',
    success:
      'The merchant left with more than an empty purse.',
    failure:
      'The merchant left with the button, the purse, and a promise that did not sound like one.',
  },

  supportBundle: SUPPORT_BUNDLE,

  illustrationUrl: '/concept-art/encounters/the-merchants-favor.webp',
  illustrationAlt: 'Wide shot: a merchant on a counting-house floor, empty pouch upended on the boards before him, threadbare palette.',

  aftermathConfig: {
    branchOnStep: 0,
    variants: {
      positive: INTERCEDE_AFTERMATH,
      negative: MARK_AFTERMATH,
    },
    fallback: { ...INTERCEDE_AFTERMATH },
  },
});

export const THE_MERCHANTS_FAVOR_TEMPLATE_CONTRACT: EncounterContract = buildLiteEncounterContract(THE_MERCHANTS_FAVOR_TEMPLATE);
