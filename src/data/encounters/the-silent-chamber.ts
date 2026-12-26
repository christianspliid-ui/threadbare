/**
 * The Silent Chamber — reputation-gated encounter, Veil reach, required-negative.
 *
 * Gate: requiredTargetTraits: ['trait.reputation.veil.negative'] — a locked chamber
 *       in a censured guild's ruins opens only to those the guild has already silenced.
 * Pattern: required-negative — encounter surfaces only when veil.negative is held.
 *
 * THR-147: Final tranche of reputation-gated content.
 *
 * ─── The mortal decides (THR-2160, THR-866 pattern) ──────────────────
 *
 * The god no longer clicks an ending. Step 0 was two cards whose ids were the
 * aftermath keys, so the click picked the ending. Now the fork decides on
 * `revelation_discretion`: a Seeker (+1) reads the forbidden manuscript and lets
 * the knowledge in, a Sentinel (−1) burns it unread. The god argues with a
 * composed hand — two pole-leaning specials plus a Repertoire fill — and the
 * mortal answers.
 *
 * - Fork axis: `revelation_discretion`. `positive` = Read the Forbidden Lore,
 *   `negative` = Destroy the Manuscript Unread. Variants, aftermath and
 *   `stakes.arms` are keyed to the pole (`branchDecision.ts` →
 *   `recordDecidedChoice`).
 * - `aftermathConfig.branchOnStep` stays 0, the deciding step (THR-979).
 * - The step-1 prose is re-voiced so the mortal does it, not the god.
 */

import { THE_KITCHEN_BOOK_ID } from './name-sequels';
import { READING_LOST, BURNING_LOST } from './reputation-loss-endings';
import type { UnifiedActionTemplate, ActionStep, ActionStepBranch } from '../../types/unifiedAction';
import type {
  EncounterSupportBundle,
  EncounterSupportLocationSpec,
} from '../../types/encounter';
import { parseEncounterContract } from '../encounter-contract-validators';
import type {
  EncounterChoiceReach,
  EncounterContract,
} from '../../types/encounter-contract';
import { MORAL_AXIS_POLES_BY_REACH, QUINTESSENCE_POLES } from '../../types/encounter-contract';

// ─── Support Bundle ──────────────────────────────────────────────

const guildRuinSpec: EncounterSupportLocationSpec = {
  kind: 'location',
  key: 'guild_ruin',
  delivery: 'pre-seeded',
  persistence: 'must-persist',
  sublocationTypeId: 'ruin',
  fallbackName: 'The Censured Guild\'s Ruin',
};

const chamberSpec: EncounterSupportLocationSpec = {
  kind: 'location',
  key: 'silent_chamber',
  delivery: 'pre-seeded',
  persistence: 'must-persist',
  sublocationTypeId: 'vault',
  fallbackName: 'The Silent Chamber',
};

const SUPPORT_BUNDLE: EncounterSupportBundle = [guildRuinSpec, chamberSpec];

// ─── Steps ───────────────────────────────────────────────────────

const step0TheDoor: ActionStep = {
  reach: 'veil',
  duration: { min: 1, max: 2 },
  difficulty: 0,
  onSuccess: [],
  onFailure: [],
  failBehavior: 'continue_weakened',
  narrativeTemplate:
    'The guild had been closed by decree three years ago. Its sign still hung over the arch, ' +
    'because taking it down had been nobody\'s job. The walls were sound and half the roof was ' +
    'in.\n\n' +
    'At the end of the inner passage was a door that the inspectors had written down as ' +
    '"jammed". It had no handle and no keyhole. It opened when {actor} put a hand on it.\n\n' +
    'The guild had made that lock for one kind of person: the kind it had been closed for ' +
    'teaching. People like the {title}. Inside there was a lamp, lit, and a stone stand with a ' +
    'book on it. Nobody had been in here for three years. The lamp was full.',
  successAfterimage: '{actor} went in. The door stayed open behind {them}.',
  failureAfterimage: '{actor} went in. The door swung half shut, and the lamp dipped.',
  successAtCostAfterimage: '{actor} went in. The lamp flame leaned toward {them} and stayed that way.',
  criticalSuccessAfterimage:
    '{actor} knew the hand on the cover. The guild\'s last master had written this, and had meant ' +
    'it to be found.',
  criticalFailureAfterimage: '{actor} went in and the door shut. It took an hour to find out that it would open again.',
  purposeLine: 'Enter the hidden room',
  // THR-2160 — the fork's argument. Two specials, one per pole of
  // `revelation_discretion`; the Repertoire fills the rest of the hand.
  nudges: [
    {
      id: 'chamber.trace_the_binding',
      name: 'Careful Binding',
      essenceCost: 1,
      forecastDelta: 0.06,
      poleLean: { axis: 'revelation_discretion', toward: 'positive' },
      effectLine: 'Show them how carefully the book was bound. Work this careful argues for reading it.',
      bandProse: {
        success: '{actor} ran a thumb along the stitching. Somebody had wanted this to last.',
        failure: '{actor} touched the cover, and the leather was cold.',
      },
    },
    {
      id: 'chamber.read_the_censure',
      name: 'The Censure',
      essenceCost: 1,
      forecastDelta: 0.06,
      poleLean: { axis: 'revelation_discretion', toward: 'negative' },
      effectLine: 'Remind them why the guild was closed. A danger this old argues for burning it.',
      bandProse: {
        success: '{actor} remembered what the guild had been closed for, and looked at the lamp.',
        failure: '{actor} remembered what the guild had been closed for, and wanted to read about it.',
      },
    },
  ],
  deal: { count: 3, tags: ['lore', 'insight'] },
};

const step1ReadTheLore: ActionStep = {
  reach: 'veil',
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
    '{actor} opened the book. It was in several hands, and it was very plain. It explained how ' +
    'to put a thing out of the world: a door, a sound, a person\'s name. It explained how to do ' +
    'it so that nobody would remember there had been one.\n\n' +
    'On the last page was a list of what the guild had put out, and who had paid for it. The ' +
    'decree that closed the guild had been signed by four people. Two of them were on the list.\n\n' +
    'The words did not want to stay read. They slid. {actor} went back to the first page and ' +
    'began to learn it by heart.',
  successMetadata: { reputationDelta: 0.05 },
  failureMetadata: { reputationDelta: 0.00 },
  successAfterimage: '{actor} closed the book and still had it, every page.',
  failureAfterimage: '{actor} closed the book and had the list of names, and scraps of the rest.',
};

const step1DestroyUnread: ActionStep = {
  reach: 'veil',
  duration: { min: 1, max: 2 },
  difficulty: 0.20,
  onSuccess: [
    { op: 'update_node', nodeId: '$target', changes: { reputationDelta: 0.05 } },
  ],
  onFailure: [
    { op: 'update_node', nodeId: '$target', changes: { reputationDelta: 0.00 } },
  ],
  failBehavior: 'continue_weakened',
  narrativeTemplate:
    '{actor} read one page, which was enough to know what the rest was. It explained how to put ' +
    'a thing out of the world so that nobody would remember there had been one.\n\n' +
    '{They} lifted the lamp off its hook. The people who hid this had thought that burning it ' +
    'would be a crime. They might have been right. They had also left it lit and waiting, for ' +
    'the next person the door would open to.\n\n' +
    'The leather caught slowly. The pages did not catch at all at first, and the lamp began to ' +
    'gutter as if somebody were breathing on it.',
  successMetadata: { reputationDelta: 0.05 },
  failureMetadata: { reputationDelta: 0.00 },
  successAfterimage: 'It burned to the boards. The lamp went out by itself when the last page did.',
  failureAfterimage: 'The lamp went out first. Half the book was left, and it was the second half.',
};

const step1Branch: ActionStepBranch = {
  branchOnStep: 0,
  // THR-2160 — the mortal decides; the fallback is the positive pole.
  decidedBy: { axis: 'revelation_discretion' },
  variants: {
    positive: step1ReadTheLore,
    negative: step1DestroyUnread,
  },
  fallback: { ...step1ReadTheLore },
};

// ─── Aftermath ───────────────────────────────────────────────────

const READ_AFTERMATH = {
  overview:
    '{actor} carries a banned book in {their} head and cannot put it down. {They} woke one night ' +
    'sure that there had been a fourth chair at the table.\n\n' +
    'The guild\'s people still meet, in kitchens, a few at a time. The door had been made to tell ' +
    'them if it opened. They know somebody has read the book. They would like to know if it was ' +
    'the right person.',
  changes: [
    {
      id: 'read_knowledge_structural',
      kind: 'reputation' as const,
      title: 'The Guild\'s Hidden Book',
      detail:
        '{actor} knows it by heart: how to put a thing out of the world, and who paid the guild to ' +
        'do it.',
      polarity: 'mixed' as const,
    },
    {
      id: 'read_guild_investigation',
      kind: 'future_hook' as const,
      title: 'What Is Left of the Guild',
      detail:
        'The guild\'s last members know that the door has opened, and are looking for whoever went ' +
        'through it.',
      polarity: 'loss' as const,
    },
  ],
  reactionPrompt:
    '{actor} has the book by heart, with two powerful names in it. What is left of the guild is ' +
    'looking for {them}.',
  reactions: [
    {
      id: 'read_react_hold',
      label: 'Say nothing about it yet.',
      intent:
        'Two of the people who closed the guild are on that list. Let {actor} think before {they} ' +
        'speak{s}.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'veil.negative',
          delta: 1,
        },
        {
          kind: 'hidden_mark' as const,
          category: 'forbidden_contact' as const,
          severity: 0.55,
          label: 'knows the closed guild\'s hidden book by heart, and the names in it',
          revealFamilies: ['veil.inquisition', 'guild', 'forbidden_knowledge'],
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: '{actor} has been inside the closed guild\'s ruin, and came out quiet.',
          significance: 0.7,
        },
        {
          kind: 'encounter_seed' as const,
          encounterFamily: 'shadow.rival_strike',
          delayTicks: 35,
          priority: 0.8,
          labelFitsFamily: true,
          seedLabel: 'What is left of the closed guild has found out who opened the door',
        },
      ],
    },
    {
      id: 'read_react_share',
      label: 'Tell people what is on the last page.',
      intent: 'Two of the judges had been customers. People should know that.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'veil.negative',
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
            '{actor} has said aloud who paid the closed guild, and two of the names had signed the ' +
            'decree against it.',
          significance: 0.75,
        },
        {
          kind: 'spawn_clue' as const,
          source: 'library_research' as const,
          precision: 'narrowed' as const,
          targetRuinId: '$nearest_ruin',
        },
      ],
    },
  ],
  byOutcome: READING_LOST,
} as const;

const DESTROY_AFTERMATH = {
  overview:
    'The guild\'s people still meet, in kitchens, a few at a time. The door had been made to tell ' +
    'them if it opened, and one of them walked all night to see. She found a stone stand with ' +
    'ash on it.\n\n' +
    'They had lost their hall, their sign and their trade, and they had told each other that at ' +
    'least there was still the book. Now some of them are weeping and one or two are sleeping ' +
    'better. They have not agreed on what to say to {actor}.',
  changes: [
    {
      id: 'destroy_clean_hands',
      kind: 'reputation' as const,
      title: 'The Burned Book',
      detail: 'Nobody will learn to put a thing out of the world from that book again. {actor} burned it.',
      polarity: 'mixed' as const,
    },
    {
      id: 'destroy_rehabilitation_opening',
      kind: 'future_hook' as const,
      title: 'What Is Left of the Guild',
      detail:
        'The guild\'s last members know who burned their book. They are split over whether to thank ' +
        '{actor}.',
      polarity: 'gain' as const,
    },
  ],
  reactionPrompt:
    'The book is ash. The guild\'s last members know who did it and cannot agree on how they feel.',
  reactions: [
    {
      id: 'destroy_react_step_back',
      label: 'Leave them to mourn it.',
      intent: '{actor} is the last person they want to see this month.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'veil.positive',
          delta: 1,
        },
        {
          kind: 'reputation_tally' as const,
          key: 'veil.negative',
          delta: -1,
        },
        {
          kind: 'encounter_seed' as const,
          templateId: THE_KITCHEN_BOOK_ID,
          targetAgentId: '$actor',
          inheritContext: true,
          delayTicks: 40,
          priority: 0.7,
          seedLabel: 'One of the guild\'s last members has lit a candle for whoever burned the book',
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: 'The closed guild\'s hidden book has been burned. {actor} smelled of smoke for a week.',
          significance: 0.65,
        },
      ],
    },
    {
      id: 'destroy_react_approach_guild',
      label: 'Go and tell them why.',
      intent: 'It was theirs. They should hear it from the one who did it.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'veil.positive',
          delta: 1,
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message:
            '{actor} sat in a kitchen with the last of a closed guild and told them why {they} burned ' +
            'their book. Nobody threw anything.',
          significance: 0.6,
        },
      ],
    },
  ],
  byOutcome: BURNING_LOST,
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

export const THE_SILENT_CHAMBER_TEMPLATE: UnifiedActionTemplate = withEncounterContract({
  id: 'reputation.veil.the_silent_chamber',
  stakes: {
    goal: 'settle what becomes of the guild\'s hidden book',
    risk: 'come out with only scraps of the hidden book',
    won: 'learned the guild\'s hidden book by heart',
    lost: 'kept only scraps of the guild\'s hidden book',
    arms: {
      negative: {
        won: 'burned the guild\'s hidden book',
        lost: 'left the guild\'s hidden book half burned',
      },
    },
  },
  rarityTier: 2,
  intrinsicTier: 'shaping',
  name: 'The Silent Chamber',
  reach: 'veil',
  crudType: 'read',
  scale: 'local',

  steps: [step0TheDoor, step1Branch],

  apCost: 1,
  essenceCost: 2,

  actorAffinities: ['individual'],
  // THR-1515: `settlement` was a subtype no location carries; read as the author's "any
  // settlement" and spelled as town / city / capital, which is what the world writes.
  locationSubtypes: ['ruin', 'wilderness', 'town', 'city', 'capital'],
  motivations: ['loyalty_ambition', 'mercy_ruthlessness'],

  targetCategories: ['actor'],

  requiredTargetTraits: ['trait.reputation.veil.negative'],

  narrativeTemplates: {
    initiation:
      'In the ruins of a guild that was closed by decree there is a door that will not open. It ' +
      'opens for the {title}.',
    success:
      '{actor} came out of the ruin, and the door behind {them} was a wall again.',
    failure:
      '{actor} came out of the ruin with the thing half done.',
  },

  supportBundle: SUPPORT_BUNDLE,

  illustrationUrl: '/concept-art/encounters/the-silent-chamber.png',
  illustrationAlt: 'Wide shot: vaulted stone chamber, single guttering lantern, manuscript on a low stone plinth, dust motes suspended in the light, deep shadow at the edges.',

  aftermathConfig: {
    branchOnStep: 0,
    variants: {
      positive: READ_AFTERMATH,
      negative: DESTROY_AFTERMATH,
    },
    fallback: { ...READ_AFTERMATH },
  },
});

export const THE_SILENT_CHAMBER_TEMPLATE_CONTRACT: EncounterContract = buildLiteEncounterContract(THE_SILENT_CHAMBER_TEMPLATE);
