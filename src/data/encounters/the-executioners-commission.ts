/**
 * The Executioner's Commission — reputation-gated encounter, Iron reach, required-negative.
 *
 * Gate: requiredTargetTraits: ['trait.reputation.iron.negative'] — the magistrate seeks
 *       a hand already stained. A clean name would be caught on inspection.
 * Pattern: required-negative — encounter surfaces only when iron.negative is held.
 *
 * THR-147: Final tranche of reputation-gated content.
 *
 * ─── The mortal decides (THR-2160, THR-866 pattern) ──────────────────
 *
 * The god no longer clicks an ending. Step 0 was two cards whose ids were the
 * aftermath keys ("Carry out the commission." / "Refuse. Warn the condemned
 * instead."), so the click picked the ending. Now the fork decides on
 * `mercy_ruthlessness`: a Protector (+1) refuses and warns the condemned, a
 * Conqueror (−1) carries out the sentence. The god argues with a composed hand —
 * two pole-leaning specials plus a Repertoire fill — and the mortal answers.
 *
 * - Fork axis: `mercy_ruthlessness`. `positive` = Refuse and Warn the Condemned,
 *   `negative` = Carry Out the Commission. Variants, aftermath and `stakes.arms`
 *   are keyed to the pole, because pole mode writes the bare pole key
 *   (`branchDecision.ts` → `recordDecidedChoice`). The fallback and the base
 *   stakes moved to the warning (the positive pole); the commission is now the
 *   `negative` arm.
 * - `aftermathConfig.branchOnStep` stays 0, the deciding step (THR-979).
 * - The step-1 prose is re-voiced so the mortal does it, not the god.
 */

import { EXECUTION_LOST, WARNING_LOST } from './reputation-loss-endings';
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

const magistrateSpec: EncounterSupportActorSpec = {
  kind: 'actor',
  key: 'magistrate',
  delivery: 'lazy-materialize-on-trigger',
  persistence: 'must-persist',
  reuseNpcRoles: ['magistrate', 'official', 'judge', 'noble'],
  supportRole: 'petitioner',
  spawnNpcRole: 'civilian',
  spawnName: 'the Magistrate',
};

const cloistersSpec: EncounterSupportLocationSpec = {
  kind: 'location',
  key: 'courthouse_cloister',
  delivery: 'pre-seeded',
  persistence: 'must-persist',
  sublocationTypeId: 'cloister',
  fallbackName: 'The Courthouse Cloister',
};

const SUPPORT_BUNDLE: EncounterSupportBundle = [magistrateSpec, cloistersSpec];

// ─── Steps ───────────────────────────────────────────────────────

const step0TheOffer: ActionStep = {
  reach: 'iron',
  duration: { min: 1, max: 2 },
  difficulty: 0,
  onSuccess: [],
  onFailure: [],
  failBehavior: 'continue_weakened',
  narrativeTemplate:
    'The courthouse at {location} was locked for the night, except for the side door to the ' +
    'cloister. A lamp stood on a writing desk under the last arch, where nobody could see it ' +
    'from the street.\n\n' +
    '{cast:magistrate} sat behind it. "The {title}," the magistrate said. "Good. I was afraid ' +
    'they would send me somebody nice."\n\n' +
    'There was a prisoner in the cells who would be freed tomorrow for want of a witness. The ' +
    'magistrate was sure of the guilt and could prove none of it. {actor} had debts on the ' +
    'court\'s books. By morning there could be no debt and no prisoner, and nobody would write ' +
    'down why. The magistrate turned a slip of paper around on the desk. It had a name on it.',
  successAfterimage: '{actor} read the name. The magistrate\'s hands stayed flat on the desk.',
  failureAfterimage: '{actor} asked one question too many, and the magistrate began to look careful.',
  successAtCostAfterimage:
    '{actor} read the name. The magistrate had a good long look at {actor}\'s face while {they} ' +
    'did it.',
  criticalSuccessAfterimage:
    '{actor} understood all of it: the name, the price, and why the magistrate would not do it ' +
    'in court.',
  criticalFailureAfterimage: 'The magistrate talked round it for so long that {actor} was not sure who was meant to die.',
  purposeLine: 'Weigh the offer',
  // THR-2160 — the fork's argument. Two specials, one per pole of
  // `mercy_ruthlessness`; the Repertoire fills the rest of the hand.
  nudges: [
    {
      id: 'commission.speak_the_name',
      name: 'A Name Aloud',
      essenceCost: 1,
      forecastDelta: 0.06,
      poleLean: { axis: 'mercy_ruthlessness', toward: 'positive' },
      effectLine: 'Let the condemned\'s name ring in the cloister. A name heard aloud argues for warning them.',
      bandProse: {
        success: '{actor} heard the name said aloud, and thought of the person who had it.',
        failure: '{actor} heard the name, and it stayed only a name.',
      },
    },
    {
      id: 'commission.count_the_debt',
      name: 'Coin by Coin',
      essenceCost: 1,
      forecastDelta: 0.06,
      poleLean: { axis: 'mercy_ruthlessness', toward: 'negative' },
      effectLine: 'Lay the debt out coin by coin. A debt this heavy argues for doing the work.',
      bandProse: {
        success: '{actor} counted the debt twice, and it was still too much to pay any other way.',
        failure: '{actor} counted the debt, and found it could be paid with time.',
      },
    },
  ],
  deal: { count: 3, tags: ['might', 'shadow'] },
};

const step1CarryOut: ActionStep = {
  reach: 'iron',
  duration: { min: 2, max: 4 },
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
    '{actor} put the slip of paper in the lamp and watched it burn. "The debt first," {they} ' +
    'said. The magistrate opened the ledger and drew one line through one page.\n\n' +
    'The cells were down a stair and along a passage. The guard had been told to be somewhere ' +
    'else. The prisoner was awake and sat up when the door opened, and said, "Is it morning?"\n\n' +
    'It had to be quick, and it had to be quiet, and it had to look like something else.',
  successMetadata: { reputationDelta: 0.05 },
  failureMetadata: { reputationDelta: 0.00 },
  successAfterimage: 'It was quick. The magistrate did not look up when {actor} went past the desk.',
  failureAfterimage:
    'It was not quick, and it was not quiet. The magistrate was standing when {actor} came back ' +
    'up.',
};

const step1WarnTheCondemned: ActionStep = {
  reach: 'shadow',
  duration: { min: 2, max: 3 },
  difficulty: 0.25,
  difficultyContext: 'intel_sensitive',
  onSuccess: [
    { op: 'update_node', nodeId: '$target', changes: { reputationDelta: 0.05 } },
  ],
  onFailure: [
    { op: 'update_node', nodeId: '$target', changes: { reputationDelta: 0.00 } },
  ],
  failBehavior: 'continue_weakened',
  narrativeTemplate:
    '{actor} said "tomorrow" and let the magistrate take it for a yes. Then {they} went round to ' +
    'the back of the cells, where the night guard owed {them} a favor.\n\n' +
    'The warning had to be short enough to pass through a grating: the magistrate wants you dead ' +
    'tonight, go when the bell rings, do not go home.\n\n' +
    'The bell was a quarter of an hour off. The guard counted it out on his fingers and ' +
    'swallowed.',
  successMetadata: { reputationDelta: 0.05 },
  failureMetadata: { reputationDelta: 0.00 },
  successAfterimage: 'The bell rang. The cell was empty before it stopped.',
  failureAfterimage: 'The bell rang early. {actor} could not tell whether the prisoner had understood.',
};

const step1Branch: ActionStepBranch = {
  branchOnStep: 0,
  // THR-2160 — the mortal decides; the fallback is the positive pole.
  decidedBy: { axis: 'mercy_ruthlessness' },
  variants: {
    positive: step1WarnTheCondemned,
    negative: step1CarryOut,
  },
  fallback: { ...step1WarnTheCondemned },
};

// ─── Aftermath ───────────────────────────────────────────────────

const CARRY_AFTERMATH = {
  overview:
    'The court recorded a fever. The magistrate signed for it, and {actor}\'s page in the ledger ' +
    'had a line through it that nobody asked about.\n\n' +
    'Then the family came for the body. The prisoner\'s sister washed it herself, and she had ' +
    'nursed people through fevers. She did not say anything to the guard. She asked him, ' +
    'politely, who had been on duty.',
  changes: [
    {
      id: 'carry_commission_done',
      kind: 'reputation' as const,
      title: 'Paid in Full',
      detail: '{actor} killed a prisoner for the magistrate, and {their} debt to the court is gone.',
      polarity: 'mixed' as const,
    },
    {
      id: 'carry_kin_of_condemned',
      kind: 'future_hook' as const,
      title: 'The Prisoner\'s Sister',
      detail:
        'She has seen the body and does not believe in the fever. She is asking who was there that ' +
        'night.',
      polarity: 'loss' as const,
    },
  ],
  reactionPrompt:
    'The debt is gone and so is the prisoner. The sister is asking questions at the courthouse ' +
    'door.',
  reactions: [
    {
      id: 'carry_react_let_it_stand',
      label: 'Let it lie.',
      intent: '{actor} took the work and did it. Do not dress it up.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'iron.negative',
          delta: 1,
        },
        {
          kind: 'hidden_mark' as const,
          category: 'reputation_note' as const,
          severity: 0.5,
          label: 'killed a prisoner in the cells for a magistrate, off the record',
          revealFamilies: ['iron.inquest', 'magistrate', 'courthouse'],
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message:
            'A prisoner has died in the courthouse cells at {location}. The court calls it a fever. The ' +
            'family does not.',
          significance: 0.65,
        },
        {
          kind: 'encounter_seed' as const,
          encounterFamily: 'shadow.rival_strike',
          delayTicks: 30,
          priority: 0.8,
          labelFitsFamily: true,
          seedLabel: 'The prisoner\'s sister has found out who was in the cells that night',
        },
        {
          // THR-529: carrying an unnamed execution for coin is a defining moment — it marks the
          // hand that fell. A permanent shift toward the Iron vice (Conqueror/ruthlessness), moving
          // the baseline itself, not the decaying drift layer. Author-gated, rare by design.
          kind: 'axiological_mark_apply' as const,
          reach: 'iron' as const,
          signedMagnitude: -0.15,
        },
      ],
    },
    {
      id: 'carry_react_distance',
      label: 'Get {actor} out of town.',
      intent: 'The sister is asking who was there. Let the answer be a long way off.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'iron.negative',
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
          message: '{actor} left {location} in a hurry, the week a prisoner died in its cells.',
          significance: 0.55,
        },
      ],
    },
  ],
  byOutcome: EXECUTION_LOST,
} as const;

const WARN_AFTERMATH = {
  overview:
    'The magistrate waited in the cloister for two hours before going down to look. The cell was ' +
    'open and the blanket was still warm.\n\n' +
    'A magistrate who hires the {title} and gets a jailbreak has a problem. It cannot be ' +
    'reported, because then somebody would ask what {actor} was doing in the courthouse at ' +
    'midnight. So the debt stayed on the books, and the magistrate began to think ' +
    'about other ways.\n\n' +
    'The prisoner was seen two valleys away, walking fast.',
  changes: [
    {
      id: 'warn_commission_refused',
      kind: 'reputation' as const,
      title: 'The Empty Cell',
      detail: '{actor} was hired to kill a prisoner and warned them instead. The prisoner is alive.',
      polarity: 'gain' as const,
    },
    {
      id: 'warn_magistrate_vengeance',
      kind: 'future_hook' as const,
      title: 'The Magistrate\'s Grudge',
      detail: 'The magistrate cannot accuse {actor} out loud, and is looking for a quieter way.',
      polarity: 'loss' as const,
    },
  ],
  reactionPrompt:
    'The prisoner got away. The magistrate knows who to blame and cannot say so.',
  reactions: [
    {
      id: 'warn_react_hold',
      label: 'Let the magistrate stew.',
      intent: 'Neither of them can speak of it without hanging. Leave it at that.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'iron.positive',
          delta: 1,
        },
        {
          kind: 'reputation_tally' as const,
          key: 'iron.negative',
          delta: -1,
        },
        {
          kind: 'encounter_seed' as const,
          encounterFamily: 'shadow.rival_strike',
          delayTicks: 25,
          priority: 0.75,
          labelFitsFamily: true,
          seedLabel: 'The magistrate has found a quieter way to be rid of {actor}',
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: 'A prisoner has vanished from the courthouse at {location}. The magistrate is not saying how.',
          significance: 0.6,
        },
        {
          // THR-529: turning from the clean exit to save a condemned life, at cost, is a defining
          // moment — a permanent shift toward the Iron virtue (Protector/mercy). Moves the baseline,
          // the opposite pole from the carry-out branch's mark. Author-gated, rare by design.
          kind: 'axiological_mark_apply' as const,
          reach: 'iron' as const,
          signedMagnitude: 0.15,
        },
      ],
    },
    {
      id: 'warn_react_expose',
      label: 'Tell the magistrate\'s rival what was offered.',
      intent: 'There is another judge on that bench who would dearly like to know. Get in first.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'shadow.positive',
          delta: 1,
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: 'A rival judge has learned what the magistrate at {location} tried to buy from {actor}.',
          significance: 0.65,
        },
      ],
    },
  ],
  byOutcome: WARNING_LOST,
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

export const THE_EXECUTIONERS_COMMISSION_TEMPLATE: UnifiedActionTemplate = withEncounterContract({
  id: 'reputation.iron.the_executioners_commission',
  stakes: {
    goal: 'decide who walks away from the magistrate\'s offer',
    risk: 'send a warning that comes too late',
    won: 'warned the condemned in time to run',
    lost: 'sent a warning that may have come too late',
    arms: {
      negative: {
        won: 'carried out the sentence and had the debt erased',
        lost: 'botched the sentence and left the magistrate wary',
      },
    },
  },
  rarityTier: 2,
  intrinsicTier: 'shaping',
  name: 'The Executioner\'s Commission',
  reach: 'iron',
  crudType: 'write',
  scale: 'local',

  steps: [step0TheOffer, step1Branch],

  apCost: 1,
  essenceCost: 1,

  actorAffinities: ['individual'],
  // THR-1515: `settlement` dropped — no location carries that subtype, so it gated nothing.
  locationSubtypes: ['town', 'city'],
  motivations: ['mercy_ruthlessness', 'loyalty_ambition'],

  targetCategories: ['actor'],

  requiredTargetTraits: ['trait.reputation.iron.negative'],

  narrativeTemplates: {
    initiation:
      'A magistrate wants a prisoner dead before the court frees them in the morning, and has sent ' +
      'for somebody known for that kind of work: the {title}.',
    success:
      'By morning the cell was empty and the court had nothing on paper.',
    failure:
      'The night did not go the way {actor} meant it to, and the magistrate knows it.',
  },

  supportBundle: SUPPORT_BUNDLE,

  illustrationUrl: '/concept-art/encounters/the-executioners-commission.png',
  illustrationAlt: 'Wide shot: two figures in a vaulted stone cloister at night, lamplight pooled on flagstones, one seated at a writing desk, the other standing in shadow.',

  aftermathConfig: {
    branchOnStep: 0,
    variants: {
      positive: WARN_AFTERMATH,
      negative: CARRY_AFTERMATH,
    },
    fallback: { ...WARN_AFTERMATH },
  },
});

export const THE_EXECUTIONERS_COMMISSION_TEMPLATE_CONTRACT: EncounterContract = buildLiteEncounterContract(THE_EXECUTIONERS_COMMISSION_TEMPLATE);
