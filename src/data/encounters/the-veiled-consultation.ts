/**
 * The Veiled Consultation — reputation-gated encounter, Veil + Eye reach, multi-trait AND.
 *
 * Gate: requiredTargetTraits: ['trait.reputation.veil.positive', 'trait.reputation.eye.positive']
 *       Both must be present (AND logic). Min level 2 on Veil, 1 on Eye.
 * Pattern: multi-trait AND — the encounter only surfaces for agents recognized as BOTH
 *          Arcane Sage and Oracle. Neither reputation alone is sufficient.
 *
 * THR-32: First tranche of reputation-gated content.
 *
 * ─── The mortal decides (THR-2159, THR-866 pattern) ──────────────────
 *
 * The god no longer clicks an ending. Step 0 was three cards whose ids were the
 * aftermath keys, so the click picked the ending. Now the fork is a three-way
 * route decision (`decidedBy.routes`, THR-898): the reader takes the course
 * they are good at and inclined to, and the god argues with a composed hand.
 *
 * - Fork: route mode, three courses with the sealed text.
 *   - `interpret_plainly` — Eye, `revelation_discretion` +: read both layers out.
 *   - `withhold_half_as_leverage` — Shadow, `honesty_cunning` −: give the
 *     structure, keep the consequence.
 *   - `refuse_the_reading` — Veil, `revelation_discretion` −: keep the text shut.
 * - One special argues `revelation_discretion` +, which pulls toward the plain
 *   reading and away from the refusal at once; the other names the withholding
 *   route directly.
 * - Route keys are the old variant keys, so aftermath and `stakes.arms` keep
 *   their keys; only the choosing moved.
 * - `aftermathConfig.branchOnStep` stays 0, the deciding step (THR-979).
 * - The step-1 prose is re-voiced so the reader does it, not the god.
 */

import { THE_STOPPED_RIVER_ID } from './name-sequels';
import { PLAIN_READING_LOST, WITHHELD_LOST, REFUSAL_LOST } from './reputation-loss-endings';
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

const sageSpec: EncounterSupportActorSpec = {
  kind: 'actor',
  key: 'sage',
  delivery: 'lazy-materialize-on-trigger',
  persistence: 'must-persist',
  reuseNpcRoles: ['scholar', 'mage', 'sage', 'arcanist', 'lorekeeper'],
  supportRole: 'mage-scholar',
  spawnNpcRole: 'scholar',
  spawnName: 'the Sage',
};

const librarySpec: EncounterSupportLocationSpec = {
  kind: 'location',
  key: 'study',
  delivery: 'pre-seeded',
  persistence: 'must-persist',
  sublocationTypeId: 'library',
  fallbackName: 'The Scholar\'s Study',
};

const SUPPORT_BUNDLE: EncounterSupportBundle = [sageSpec, librarySpec];

// ─── Steps ───────────────────────────────────────────────────────

const step0TheApproach: ActionStep = {
  reach: 'veil',
  duration: { min: 2, max: 3 },
  difficulty: 0,
  onSuccess: [],
  onFailure: [],
  failBehavior: 'continue_weakened',
  narrativeTemplate:
    'Every shelf in the study was full, and the overflow stood in stacks on the floor with paths ' +
    'between them. {cast:sage} had cleared one table and laid one parchment on it, and had ' +
    'weighted the corners with inkpots.\n\n' +
    '"The {title}," said the sage. "And they tell me you see true as well. I have waited a long ' +
    'time for somebody who does both. I can read what this says. I cannot tell what it does."\n\n' +
    'It was a working for a dry valley: how to call water up. A second line of writing ran ' +
    'through the first, as thin as a hair. The sage had taken it for decoration.',
  successAfterimage:
    '{actor} followed the thin line with a fingertip. It was writing, and it had been put there ' +
    'to be missed.',
  failureAfterimage:
    '{actor} could see that the thin line was writing. The harder {they} looked, the more it ' +
    'looked like decoration.',
  successAtCostAfterimage:
    '{actor} followed the thin line with a fingertip. The sage watched the finger and forgot to ' +
    'pretend otherwise.',
  criticalSuccessAfterimage: '{actor} could read both lines before {they} had sat down.',
  criticalFailureAfterimage: 'The thin line swam in the lamplight. {actor} decided not to say so.',
  purposeLine: 'Read the parchment',
  // THR-2159 — the fork's argument. One special argues `revelation_discretion` +
  // (toward the plain reading, away from refusal); one names the withholding route.
  nudges: [
    {
      id: 'consultation.trace_the_third_line',
      name: 'The Third Line',
      essenceCost: 1,
      forecastDelta: 0.06,
      poleLean: { axis: 'revelation_discretion', toward: 'positive' },
      effectLine:
        'Draw their eye along the thin line the sage took for decoration. A hidden warning argues ' +
        'for saying it.',
      bandProse: {
        success: '{actor} followed the thin line to its end, and wanted to say it aloud.',
        failure: '{actor} followed the thin line, and lost it where the parchment was rubbed.',
      },
    },
    {
      id: 'consultation.count_the_leverage',
      name: 'What the Sage Owes',
      essenceCost: 1,
      forecastDelta: 0.06,
      poleLean: { route: 'withhold_half_as_leverage' },
      effectLine: 'Let them see what the sage would owe for the second half. A debt argues for keeping it.',
      bandProse: {
        success: '{actor} saw what the second line would be worth to the sage.',
        failure: '{actor} wondered what the second line was worth, and the sage was watching.',
      },
    },
  ],
  deal: { count: 3, tags: ['lore', 'insight'] },
};

const step1InterpretPlainly: ActionStep = {
  reach: 'veil',
  duration: { min: 3, max: 5 },
  difficulty: 0.45,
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
    '{actor} read both lines aloud, one after the other. The first called the water up. The ' +
    'second said where it would come from.\n\n' +
    '"It moves," {actor} said. "This valley gets a river. The next one loses it, and it doesn\'t ' +
    'come back." The sage had gone gray. There was a village waiting on this. The sage had told ' +
    'them a date.\n\n' +
    'There was more of the thin writing, close to the edge, where the parchment had rubbed. It ' +
    'might be a way to do it safely. {actor} bent down until {their} nose was nearly on the page.',
  successMetadata: { reputationDelta: 0.05 },
  failureMetadata: { reputationDelta: -0.05 },
  successAfterimage:
    '"A third of it," {actor} read. "Take a third, and both valleys live." The sage wrote it ' +
    'down twice.',
  failureAfterimage:
    'The end of the line was rubbed away. {actor} could say what the danger was, and not how to ' +
    'get round it.',
};

const step1WithholdHalf: ActionStep = {
  reach: 'shadow',
  duration: { min: 3, max: 5 },
  difficulty: 0.50,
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
    '{actor} read the first line aloud, and explained it well. Then {they} said that the second ' +
    'was a warning, and that {they} would want to think about it before saying more.\n\n' +
    'All of that was true. The second line said the water would be taken from the next valley ' +
    'and would not come back. {actor} knew people who would pay to hear that, and one of them ' +
    'was the sage.\n\n' +
    'The sage had been listening to clever people for forty years. The pen had stopped moving. ' +
    '"What sort of warning?" the sage asked, very pleasantly.',
  successMetadata: { reputationDelta: -0.05 },
  failureMetadata: { reputationDelta: -0.15 },
  successAfterimage:
    '"An expensive one," said {actor}. The sage laughed in spite of everything and put the pen ' +
    'down.',
  failureAfterimage:
    '{actor} answered a little too fast. The sage thanked {them} and began to roll up the ' +
    'parchment.',
};

const step1RefuseReading: ActionStep = {
  reach: 'veil',
  duration: { min: 2, max: 3 },
  difficulty: 0.20,
  onSuccess: [
    {
      op: 'update_node',
      nodeId: '$target',
      changes: { reputationDelta: -0.10 },
    },
  ],
  onFailure: [
    {
      op: 'update_node',
      nodeId: '$target',
      changes: { reputationDelta: -0.20 },
    },
  ],
  failBehavior: 'fail_action',
  narrativeTemplate:
    '{actor} read it to the end in silence, and took {their} hand off the page.\n\n' +
    '"I know what it does," {they} said. "I won\'t tell you. If I tell you how it works, you will ' +
    'want to try it." The sage\'s mouth opened. "You would mean well," said {actor}. "That would ' +
    'not help the next valley."\n\n' +
    'There was a village waiting on this. The sage had told them a date. The two of them looked ' +
    'at each other across the parchment, and it was so quiet that a stack of books could be ' +
    'heard settling.',
  successMetadata: { reputationDelta: -0.10 },
  failureMetadata: { reputationDelta: -0.20 },
  successAfterimage:
    '"The next valley," the sage said slowly. "I see." The parchment went back into its case, ' +
    'and the case went on a high shelf.',
  failureAfterimage:
    '"I asked you for a reading," the sage said, "and you have given me a sermon." The parchment ' +
    'stayed on the table.',
};

/**
 * The fork. Route mode (THR-898): three courses with the sealed text. Fallback
 * reads it plainly, the course the encounter's base stakes describe.
 */
const step1Branch: ActionStepBranch = {
  branchOnStep: 0,
  // THR-2159 — the reader decides which course to take.
  decidedBy: {
    routes: [
      { key: 'interpret_plainly', reach: 'eye', axis: 'revelation_discretion', toward: 'positive' },
      { key: 'withhold_half_as_leverage', reach: 'shadow', axis: 'honesty_cunning', toward: 'negative' },
      { key: 'refuse_the_reading', reach: 'veil', axis: 'revelation_discretion', toward: 'negative' },
    ],
  },
  variants: {
    interpret_plainly: step1InterpretPlainly,
    withhold_half_as_leverage: step1WithholdHalf,
    refuse_the_reading: step1RefuseReading,
  },
  fallback: { ...step1InterpretPlainly },
};

// ─── Aftermath ───────────────────────────────────────────────────

const PLAIN_AFTERMATH = {
  overview:
    'The sage did it at the new moon with a third of the strength. There is a stream in the dry ' +
    'valley now. It is a small one, and the children there have never seen one and will not get ' +
    'out of it.\n\n' +
    'A friend of the sage in another city has had a copy of {actor}\'s reading, under seal. ' +
    'Nobody asked {actor} about that. The friend has a valley as well.',
  changes: [
    {
      id: 'plain_sage_moved',
      kind: 'reputation' as const,
      title: 'The Sage',
      detail: 'The working was done safely, because {actor} read the line that the sage had missed.',
      polarity: 'gain' as const,
    },
    {
      id: 'plain_second_scholar',
      kind: 'future_hook' as const,
      title: 'The Copied Reading',
      detail: 'The sage has sent {actor}\'s reading on to a friend who is less careful.',
      polarity: 'mixed' as const,
    },
  ],
  reactionPrompt:
    'One dry valley has a stream. A copy of the working is on its way to somebody else.',
  reactions: [
    {
      id: 'plain_react_follow_consequence',
      label: 'Watch where the copy goes.',
      intent: '{actor} explained how to move a river. Somebody ought to know who has read it.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'veil.positive',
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
            'There is a stream in a valley that never had one. {actor} read the sage the part that made ' +
            'it safe.',
          significance: 0.7,
        },
        {
          kind: 'encounter_seed' as const,
          templateId: THE_STOPPED_RIVER_ID,
          targetAgentId: '$actor',
          inheritContext: true,
          delayTicks: 30,
          priority: 1.0,
          seedLabel: 'The sage\'s friend has tried the water working at full strength, and a river has stopped',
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
      id: 'plain_react_copy_text',
      label: 'Have {actor} make a copy too.',
      intent: 'If it is going to be about in the world, {actor} should have it word for word.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'eye.positive',
          delta: 1,
        },
        {
          kind: 'hidden_mark' as const,
          category: 'secret_knowledge' as const,
          severity: 0.4,
          label: 'has a copy of the sage\'s water working, both lines of it',
          revealFamilies: ['veil.knowledge', 'investigation', 'arcane'],
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: '{actor} has made a copy of the sage\'s water working. The sage does not know.',
          significance: 0.6,
        },
      ],
    },
  ],
  byOutcome: PLAIN_READING_LOST,
} as const;

const WITHHELD_AFTERMATH = {
  overview:
    'A letter came three days later, on good paper. The sage would be grateful for another ' +
    'conversation and would be happy to discuss "terms". The village had been told that there ' +
    'was a delay.\n\n' +
    'There was a second sheet. On it the sage had copied out the thin line, very neatly, and had ' +
    'got two of its words right alone.',
  changes: [
    {
      id: 'withheld_sage_formal',
      kind: 'reputation' as const,
      title: 'The Sage',
      detail:
        'The sage knows that {actor} is keeping half of the reading back, and has offered to pay for ' +
        'it.',
      polarity: 'mixed' as const,
    },
    {
      id: 'withheld_leverage_held',
      kind: 'future_hook' as const,
      title: 'The Half {actor} Kept',
      detail:
        'Only {actor} knows that the working would dry out the next valley. The sage is working it ' +
        'out, slowly.',
      polarity: 'loss' as const,
    },
  ],
  reactionPrompt:
    'The sage is ready to pay for the other half. The village is waiting, and so is the next ' +
    'valley.',
  reactions: [
    {
      id: 'withheld_react_respond',
      label: 'Go and name a price.',
      intent: 'The sage already has two of the words. It will not be worth more later.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'shadow.positive',
          delta: 1,
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: '{actor} has gone back to the sage to talk about the other half of a reading.',
          significance: 0.6,
        },
        {
          kind: 'encounter_seed' as const,
          query: { kind: 'encounter_template', tags: ['#circle_errand'] },
          delayTicks: 40,
          priority: 1.1,
          seedLabel:
            'The sage has worked out the rest of the line without {actor}, and it was not pleasant to ' +
            'learn that way',
        },
      ],
    },
    {
      id: 'withheld_react_hold',
      label: 'Leave the letter unanswered.',
      intent: 'As long as nobody has the second half, nobody does the working.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'veil.negative',
          delta: 1,
        },
        {
          kind: 'hidden_mark' as const,
          category: 'betrayal' as const,
          severity: 0.3,
          label: 'Kept back half of a reading from the sage and did not answer the letter',
          revealFamilies: ['veil.knowledge', 'arcane', 'scholar'],
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: 'The sage\'s letter to {actor} lies unanswered. A village is still waiting for its water.',
          significance: 0.5,
        },
      ],
    },
  ],
  byOutcome: WITHHELD_LOST,
} as const;

const REFUSED_AFTERMATH = {
  overview:
    'The sage told the story at dinners, and did not mind looking foolish in it. "I asked the ' +
    'wisest reader in the country what it did, and I was told to put it back on the shelf." ' +
    'People liked it, and it traveled.\n\n' +
    'The village did not get its water by magic. The sage went there in person to say so, saw ' +
    'the state of the old well, and stayed for a month to help dig it deeper.',
  changes: [
    {
      id: 'refused_sage_redirected',
      kind: 'reputation' as const,
      title: 'The Sage',
      detail: 'The sage has put the working away and is digging a well.',
      polarity: 'mixed' as const,
    },
    {
      id: 'refused_word_traveling',
      kind: 'future_hook' as const,
      title: 'A Good Story at Dinners',
      detail:
        'Everybody has heard that {actor} refused to read it. Some of them are now very curious ' +
        'about the parchment.',
      polarity: 'mixed' as const,
    },
  ],
  reactionPrompt:
    'The working is on a high shelf. The story of why is all over the country.',
  reactions: [
    {
      id: 'refused_react_let_travel',
      label: 'Let them tell it.',
      intent: 'It is a good story and mostly true.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'eye.negative',
          delta: 1,
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message:
            'It is being told at dinners that {actor} was shown a great working and said to put it back ' +
            'on the shelf.',
          significance: 0.6,
        },
      ],
    },
    {
      id: 'refused_react_send_word',
      label: 'Tell the sage the safe part.',
      intent: 'There was a third line about how to do it gently. The village could use a little water.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'veil.positive',
          delta: 1,
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: '{actor} has sent the sage one line, on a slip of paper: "A third of it, and no more."',
          significance: 0.65,
        },
        {
          kind: 'encounter_seed' as const,
          query: { kind: 'encounter_template', tags: ['#circle_errand'] },
          delayTicks: 25,
          priority: 0.9,
          seedLabel: 'The sage has done the water working with a third of the strength, and there is a stream',
        },
      ],
    },
  ],
  byOutcome: REFUSAL_LOST,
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

export const VEILED_CONSULTATION_TEMPLATE: UnifiedActionTemplate = withEncounterContract({
  id: 'reputation.veil.the_veiled_consultation',
  stakes: {
    goal: 'deal with the sage\'s sealed text and what it would do',
    risk: 'lose the sage\'s trust over the reading',
    won: 'read the sage the whole text, danger and all',
    lost: 'told the sage the danger but not the way round it',
    arms: {
      withhold_half_as_leverage: {
        won: 'kept half of the reading back and got away with it',
        lost: 'kept half of the reading back, and the sage could tell',
      },
      refuse_the_reading: {
        won: 'refused to read it, and the sage saw why',
        lost: 'refused to read it, and offended the sage',
      },
    },
  },
  rarityTier: 3,
  intrinsicTier: 'shaping',
  name: 'The Veiled Consultation',
  reach: 'veil',
  crudType: 'read',
  scale: 'local',

  steps: [step0TheApproach, step1Branch],

  apCost: 1,
  essenceCost: 3,

  actorAffinities: ['individual'],
  // THR-1515: `settlement` dropped — no location carries that subtype, so it gated nothing.
  locationSubtypes: ['town', 'city', 'tower', 'academy'],
  motivations: ['tradition_novelty', 'revelation_discretion'],

  targetCategories: ['actor'],

  requiredTargetTraits: ['trait.reputation.veil.positive', 'trait.reputation.eye.positive'],

  narrativeTemplates: {
    initiation:
      'A sage has a working that would bring water to a dry valley, and is afraid of one line in ' +
      'it. It takes somebody known both for magic and for seeing true to read it.',
    success:
      'The sage knew more than before, and so did {actor}, and it was not the same thing.',
    failure:
      'The reading went wrong, and the sage\'s village is still waiting.',
  },

  supportBundle: SUPPORT_BUNDLE,

  illustrationUrl: '/concept-art/encounters/the-veiled-consultation.jpg',
  illustrationAlt: 'A narrow lamp-lit room. An elder sage unrolls a parchment across a low table; the agent\'s hand rests at the scroll\'s edge. Ink traceries glow faintly. Deep indigo, lamp-amber, scroll-cream.',

  aftermathConfig: {
    branchOnStep: 0,
    variants: {
      interpret_plainly: PLAIN_AFTERMATH,
      withhold_half_as_leverage: WITHHELD_AFTERMATH,
      refuse_the_reading: REFUSED_AFTERMATH,
    },
    fallback: { ...PLAIN_AFTERMATH },
  },
});

export const VEILED_CONSULTATION_TEMPLATE_CONTRACT: EncounterContract = buildLiteEncounterContract(VEILED_CONSULTATION_TEMPLATE);
