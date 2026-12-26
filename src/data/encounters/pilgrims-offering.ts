/**
 * Pilgrim's Offering — reputation-gated encounter, Heart reach, required + blocked.
 *
 * Gate: requiredTargetTraits: ['trait.reputation.heart.positive'] at level 1+
 *       AND blocked when target has 'trait.reputation.heart.negative'.
 * Pattern: required + blocked — encounter surfaces only when Beloved reputation is held
 *          and disappears entirely when Manipulator reputation is present.
 *
 * The blocking (heart.negative) is enforced via encounterGates.blocks in the trait definition.
 * THR-32: First tranche of reputation-gated content.
 *
 * ─── The mortal decides (THR-2159, THR-866 pattern) ──────────────────
 *
 * The god no longer clicks an ending. Step 0 was two cards whose ids were the
 * aftermath keys, so the click picked the ending. Now the fork decides on
 * `tradition_novelty`: an Archivist (+1) receives the offering in the shrine's old form, a Heretic (−1) breaks the form and turns the blessing back to the giver. The god argues with a composed hand — two
 * pole-leaning specials plus a Repertoire fill — and the mortal answers.
 *
 * - Fork axis: `tradition_novelty`. `positive` = Accept Graciously,
 *   `negative` = Bless Them Instead. Variants, aftermath and `stakes.arms` are keyed
 *   to the pole, because pole mode writes the bare pole key
 *   (`branchDecision.ts` → `recordDecidedChoice`).
 * - `aftermathConfig.branchOnStep` stays 0, the deciding step (THR-979).
 * - The step-1 prose is re-voiced so the mortal does it, not the god.
 */

import type { UnifiedActionTemplate, ActionStep, ActionStepBranch } from '../../types/unifiedAction';
import { SEED_THE_GRANDMOTHERS_ROAD } from './promised-sequels';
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

const pilgrimSpec: EncounterSupportActorSpec = {
  kind: 'actor',
  key: 'pilgrim',
  delivery: 'lazy-materialize-on-trigger',
  persistence: 'must-persist',
  reuseNpcRoles: ['pilgrim', 'devotee', 'traveler', 'civilian'],
  supportRole: 'pilgrim',
  spawnNpcRole: 'civilian',
  spawnName: 'the Pilgrim',
};

const shrineSpec: EncounterSupportLocationSpec = {
  kind: 'location',
  key: 'shrine',
  delivery: 'pre-seeded',
  persistence: 'must-persist',
  sublocationTypeId: 'shrine',
  fallbackName: 'The Roadside Shrine',
};

const SUPPORT_BUNDLE: EncounterSupportBundle = [pilgrimSpec, shrineSpec];

// ─── Steps ───────────────────────────────────────────────────────

const step0ThePilgrim: ActionStep = {
  reach: 'heart',
  duration: { min: 1, max: 2 },
  difficulty: 0,
  onSuccess: [],
  onFailure: [],
  failBehavior: 'continue_weakened',
  narrativeTemplate:
    'A cairn of white stones stood beside the road, with strips of cloth tied to the branches ' +
    'above it. The ground in front was worn smooth by knees.\n\n' +
    '{cast:pilgrim} was kneeling there with both hands held out, palms up, and a bundle of dried ' +
    'herbs across them. The bundle was tied with honey-colored thread. It was worth perhaps two ' +
    'coppers at a market.\n\n' +
    'The pilgrim heard footsteps and looked round, and went still. "{title}," the pilgrim said. ' +
    '"They told me at the last three shrines that you were on this road." The hands stayed out. ' +
    'The herbs were no longer pointed at the cairn.',
  successAfterimage: 'The pilgrim held the herbs out to {actor} and waited.',
  failureAfterimage: 'The pilgrim looked again, less sure, and half lowered the herbs.',
  successAtCostAfterimage: 'The pilgrim held the herbs out for so long that both hands had begun to shake.',
  criticalSuccessAfterimage:
    'Before the pilgrim had finished, {actor} knew what was tied up in the bundle, and what the ' +
    'pilgrim did not dare to ask.',
  criticalFailureAfterimage: 'The pilgrim\'s voice was too low to follow. {actor} nodded in the wrong places.',
  purposeLine: 'Meet the pilgrim',
  // THR-2159 — the fork's argument. Two specials, one per pole of
  // `tradition_novelty`; the Repertoire fills the rest of the hand.
  nudges: [
    {
      id: 'pilgrim.honor_the_rite',
      name: 'The Old Rite',
      essenceCost: 1,
      forecastDelta: 0.06,
      poleLean: { axis: 'tradition_novelty', toward: 'positive' },
      effectLine: 'Show them the shrine\'s old form of receiving. A rite this old argues for keeping it.',
      bandProse: {
        success: '{actor} remembered the old form, and held out both hands.',
        failure: '{actor} reached for the rite, and the words came out wrong.',
      },
    },
    {
      id: 'pilgrim.see_the_question',
      name: 'The Unasked Question',
      essenceCost: 1,
      forecastDelta: 0.06,
      poleLean: { axis: 'tradition_novelty', toward: 'negative' },
      effectLine: 'Let them notice what the pilgrim came here to ask. An unspoken need argues for giving back.',
      bandProse: {
        success: '{actor} saw the question under the offering.',
        failure: '{actor} looked for the question, and the pilgrim hid it.',
      },
    },
  ],
  deal: { count: 3, tags: ['presence', 'lore'] },
};

const step1AcceptGraciously: ActionStep = {
  reach: 'heart',
  duration: { min: 2, max: 3 },
  difficulty: 0.30,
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
      changes: { reputationDelta: 0.00 },
    },
  ],
  failBehavior: 'continue_weakened',
  narrativeTemplate:
    '{actor} knelt down on the road and reached for the bundle with both hands. That is how an ' +
    'offering is taken in this country. One hand is for change at a market stall.\n\n' +
    'Close to, the thread had been knotted and picked out and knotted again by somebody who ' +
    'wanted it to look right. The pilgrim watched {actor}\'s hands and did not breathe.\n\n' +
    '"I will carry it," {actor} said. Now it had to sound like a promise.',
  successMetadata: { reputationDelta: 0.05 },
  failureMetadata: { reputationDelta: 0.00 },
  successAfterimage: 'The pilgrim let go of the herbs and laughed, and then had to sit down.',
  failureAfterimage: '{actor} fumbled the bundle and caught it one-handed. The pilgrim saw it happen.',
  criticalSuccessAfterimage:
    '{actor} took the bundle in both hands and said the old words without a mistake. The pilgrim ' +
    'went down the hill almost running, to tell somebody.',
  criticalFailureAfterimage:
    '{actor} dropped the bundle. The pilgrim picked it up, handed it over again, and left ' +
    'without a word. People will hear about it.',
};

const step1BlessInstead: ActionStep = {
  reach: 'heart',
  duration: { min: 2, max: 3 },
  difficulty: 0.35,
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
      changes: { reputationDelta: 0.00 },
    },
  ],
  failBehavior: 'continue_weakened',
  narrativeTemplate:
    '{actor} did not take the herbs. {They} closed the pilgrim\'s fingers around the bundle and ' +
    'held them shut.\n\n' +
    '"You have carried this a long way to give to somebody," {actor} said. "What did you want to ' +
    'ask them?"\n\n' +
    'Six years of shrines, and no one had asked that. The pilgrim\'s mouth opened and shut. A ' +
    'blessing given back can look very much like a refusal, and {actor} could feel the pilgrim ' +
    'deciding which one this was.',
  successMetadata: { reputationDelta: 0.05 },
  failureMetadata: { reputationDelta: 0.00 },
  successAfterimage: 'The pilgrim held the herbs close and said the question out loud, for the first time.',
  failureAfterimage: 'The pilgrim pulled both hands back, and the herbs with them.',
  criticalSuccessAfterimage:
    'The pilgrim stood up straighter than before. By spring three of the neighbors had walked to ' +
    'the shrine as well.',
  criticalFailureAfterimage:
    '{actor} got the blessing wrong, and it came out as the one for the dead. The pilgrim knew ' +
    'the difference, and walked past the next shrine.',
};

const step1Branch: ActionStepBranch = {
  branchOnStep: 0,
  // THR-2159 — the mortal decides; the fallback is the positive pole.
  decidedBy: { axis: 'tradition_novelty' },
  variants: {
    positive: step1AcceptGraciously,
    negative: step1BlessInstead,
  },
  fallback: { ...step1AcceptGraciously },
};

// ─── Aftermath ───────────────────────────────────────────────────

/**
 * 2026-12-06 — the endings for an offering taken badly and a blessing that did not
 * land. Before these, a lost Pilgrim's Offering showed the herbs carried and the
 * family glad. A loss here cools the pilgrim's faith and leaves the bundle or the
 * doubt somewhere it can be met again.
 */
const ACCEPT_LOST = {
  overview:
    '{actor} took the bundle one-handed, the way a person takes change at a market stall, ' +
    'and knew it was wrong before the pilgrim\'s hands had finished emptying. The form asks ' +
    'for both hands. The pilgrim had walked six years of shrines to make this offering once, ' +
    'and watched it go into a belt pouch beside a whetstone. They stood, thanked the {title} ' +
    'in the voice people use for officials, and went back down the road they had come by. ' +
    'At the next cairn they did not stop. A carter saw them pass it, and asked why, and was told.',
  changes: [
    {
      id: 'accept_lost_faith_cooled',
      kind: 'reputation' as const,
      title: 'Taken Like Change',
      detail: 'The pilgrim gave six years of walking and saw it pocketed. They are saying so on the road south.',
      polarity: 'loss' as const,
      stateNoun: {
        text: 'reputation with {target}',
        entityId: '$cast:pilgrim',
        visualKind: 'agent' as const,
        tooltipId: 'ui.reputation_with',
      },
    },
    {
      id: 'accept_lost_bundle_unanswered',
      kind: 'future_hook' as const,
      title: 'The Bundle Still Carried',
      detail: '{actor} still has the herbs, and the question tied into them was never heard. The family that made the bundle will know it by its smell.',
      polarity: 'loss' as const,
      concepts: [{ text: 'the herbs', tooltipId: 'ui.knowledge' }],
    },
  ],
  reactionPrompt: 'The offering was taken badly and the pilgrim has gone. Choose what becomes of the herbs.',
  reactions: [
    {
      id: 'accept_lost_react_carry_back',
      label: 'Carry the herbs after the pilgrim.',
      intent: 'The offering was owed two hands. Let {actor} find the pilgrim and receive it again, properly.',
      effects: [
        {
          kind: 'encounter_seed' as const,
          query: { kind: 'encounter_template', tags: ['#temple_errand'] },
          delayTicks: 25,
          priority: 0.8,
          seedLabel: 'The pilgrim, found again on the road south, with the herbs still owed a proper receiving',
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: '{name} took a pilgrim\'s offering carelessly, and has gone after the pilgrim to take it again with both hands.',
          significance: 0.6,
        },
      ],
    },
    {
      id: 'accept_lost_react_keep_quiet',
      label: 'Leave the herbs in the pouch.',
      intent: 'A small thing, clumsily done. Let it lie, and let the road say what it will.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'heart.negative', delta: 1 },
        {
          kind: 'hidden_mark' as const,
          category: 'debt' as const,
          severity: 0.35,
          label: 'carries a pilgrim\'s offering that was never properly received',
          revealFamilies: ['heart.devotion', 'pilgrim', 'shrine'],
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: 'A pilgrim who walked six years of shrines passed the last cairn without stopping. They say {name} took their offering like change.',
          significance: 0.5,
        },
      ],
    },
  ],
} as const;

const BLESS_LOST = {
  overview:
    '{actor} turned the offering back and laid both hands over the pilgrim\'s, and nothing ' +
    'moved through the contact. The pilgrim waited, palms up, for the length of time a person ' +
    'waits before understanding they have been refused. From where they knelt it looked like ' +
    'exactly that: the herbs pushed back at them, a stranger\'s hands, a silence. They tied the ' +
    'bundle to the lowest branch above the cairn, because it had to be left somewhere, and ' +
    'walked on without the thing they came to ask. By evening the story in the settlement was ' +
    'that the {title} does not take offerings from people like them.',
  changes: [
    {
      id: 'bless_lost_read_as_refusal',
      kind: 'reputation' as const,
      title: 'Read As Refusal',
      detail: 'The blessing did not land, and what the pilgrim saw was an offering pushed back. The settlement has the story that way.',
      polarity: 'loss' as const,
      stateNoun: {
        text: 'reputation with {target}',
        entityId: '$cast:pilgrim',
        visualKind: 'agent' as const,
        tooltipId: 'ui.reputation_with',
      },
    },
    {
      id: 'bless_lost_question_unasked',
      kind: 'future_hook' as const,
      title: 'The Question Still Unasked',
      detail: 'The pilgrim left the herbs on a branch and took the question with them. Six years of shrines, and the one that answered seemed to say no.',
      polarity: 'loss' as const,
      concepts: [{ text: 'the herbs', tooltipId: 'ui.knowledge' }],
    },
  ],
  reactionPrompt: 'The blessing read as a refusal. Choose whether the pilgrim hears otherwise.',
  reactions: [
    {
      id: 'bless_lost_react_send_after',
      label: 'Send {actor} after them to say it plainly.',
      intent: 'A blessing that needs explaining has failed, but the explanation may still be worth the walk.',
      effects: [
        {
          kind: 'encounter_seed' as const,
          query: { kind: 'encounter_template', tags: ['#temple_errand'] },
          delayTicks: 25,
          priority: 0.8,
          seedLabel: 'The pilgrim who thinks they were refused, met again before the next shrine',
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: '{name} meant to bless a pilgrim and was taken to have refused them. {name} has gone after them to say what was meant.',
          significance: 0.6,
        },
      ],
    },
    {
      id: 'bless_lost_react_let_stand',
      label: 'Let the story stand.',
      intent: 'What the pilgrim believes is theirs to believe. The herbs stay on the branch.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'heart.negative', delta: 1 },
        {
          kind: 'hidden_mark' as const,
          category: 'reputation_note' as const,
          severity: 0.4,
          label: 'said to refuse the offerings of ordinary pilgrims',
          revealFamilies: ['heart.devotion', 'pilgrim', 'shrine'],
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: 'A bundle of herbs hangs from the branch above a roadside cairn. The settlement says {name} would not take it.',
          significance: 0.5,
        },
      ],
    },
  ],
} as const;

const ACCEPT_AFTERMATH = {
  byOutcome: { failure: ACCEPT_LOST },
  overview:
    '{actor} carried the herbs in a belt pouch. Three days later a girl in the next town smelled ' +
    'them and asked where they came from, because her grandmother tied herbs the same way.\n\n' +
    'The grandmother sat down when she heard. The pilgrim was her brother\'s youngest, who had ' +
    'left home six years ago to walk to every shrine on the south road and had never told the ' +
    'family why. "Then somebody has seen them," she said. "And they were well?"',
  changes: [
    {
      id: 'accept_offering_carried',
      kind: 'reputation' as const,
      title: 'The Pilgrim\'s Offering',
      detail: '{actor} carries the herbs, as promised. The pilgrim will hear of it at the next shrine.',
      polarity: 'gain' as const,
    },
    {
      id: 'accept_recognition_spreading',
      kind: 'future_hook' as const,
      title: 'The Family Has News',
      detail:
        'A family has heard of its missing pilgrim for the first time in six years, because {actor} ' +
        'carried the herbs.',
      polarity: 'gain' as const,
    },
  ],
  reactionPrompt:
    'The herbs are in {actor}\'s pouch, and a family has learned whose they were.',
  reactions: [
    {
      id: 'accept_react_keep',
      label: 'Keep carrying the offering.',
      intent: '{actor} promised to carry it. Let the promise run a while longer.',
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
            '{actor} is still carrying a pilgrim\'s herbs. The pilgrim\'s family has heard, and the ' +
            'pilgrim is still walking south.',
          significance: 0.65,
        },
        {
          kind: 'hidden_mark' as const,
          category: 'secret_knowledge' as const,
          severity: 0.3,
          label: 'Carries a pilgrim\'s herbs, and the pilgrim\'s family knows it',
          revealFamilies: ['heart.devotion', 'pilgrim', 'shrine'],
        },
        // The held-open row above ("The Grandmother's Recognition") is kept here.
        SEED_THE_GRANDMOTHERS_ROAD,
      ],
    },
    {
      id: 'accept_react_leave_shrine',
      label: 'Leave it at the next shrine.',
      intent: 'The herbs were meant for a shrine. Let them get there.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'heart.positive',
          delta: 1,
        },
        {
          kind: 'reputation_tally' as const,
          key: 'star.positive',
          delta: 1,
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message:
            '{actor} left a pilgrim\'s herbs at the next shrine on the south road, where they were meant ' +
            'to go.',
          significance: 0.6,
        },
        // The family has still learned who carried it, wherever it was left.
        SEED_THE_GRANDMOTHERS_ROAD,
      ],
    },
  ],
} as const;

const BLESS_AFTERMATH = {
  byOutcome: { failure: BLESS_LOST },
  overview:
    'The pilgrim walked to the next town with the herbs and did not stop at its shrine. The ' +
    'pilgrim knocked at the elder\'s door instead and asked to talk in private.\n\n' +
    'They were in there until the lamp needed oil. A boy who carried in the wood said the ' +
    'pilgrim was crying and the elder was making soup. In the morning the pilgrim asked which ' +
    'road went north, toward home.',
  changes: [
    {
      id: 'bless_pilgrim_changed',
      kind: 'reputation' as const,
      title: 'The Pilgrim',
      detail: 'The pilgrim has stopped walking from shrine to shrine and has turned for home.',
      polarity: 'gain' as const,
    },
    {
      id: 'bless_elder_consultation',
      kind: 'future_hook' as const,
      title: 'The Elder\'s Door',
      detail: 'The pilgrim told the elder of the next town what six years of walking had been about.',
      polarity: 'gain' as const,
    },
  ],
  reactionPrompt:
    'The pilgrim has turned around. Six years of road lie between here and home.',
  reactions: [
    {
      id: 'bless_react_follow',
      label: 'Keep an eye on the pilgrim.',
      intent: 'Going home may be harder than walking away was. Watch the road north.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'heart.positive',
          delta: 1,
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: 'A pilgrim {actor} blessed on the south road has turned for home after six years.',
          significance: 0.6,
        },
        {
          kind: 'encounter_seed' as const,
          query: { kind: 'encounter_template', tags: ['#temple_errand'] },
          delayTicks: 25,
          priority: 0.9,
          seedLabel: 'The pilgrim has come home after six years, still carrying the herbs',
        },
      ],
    },
    {
      id: 'bless_react_release',
      label: 'Let the pilgrim go.',
      intent: 'The pilgrim has an answer. The rest is a family matter.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'heart.positive',
          delta: 1,
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: 'A pilgrim {actor} met at a cairn has stopped visiting shrines and gone home.',
          significance: 0.5,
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

export const PILGRIMS_OFFERING_TEMPLATE: UnifiedActionTemplate = withEncounterContract({
  id: 'reputation.heart.pilgrims_offering',
  stakes: {
    goal: 'do right by a pilgrim with six years behind them',
    risk: 'send the pilgrim home with their faith cooled',
    won: 'accepted the pilgrim\'s herbs and sent them home glad',
    lost: 'took the herbs carelessly, and the pilgrim saw it',
    lostBadly: 'took the herbs and sent the pilgrim home doubting',
    arms: {
      negative: {
        won: 'blessed the pilgrim and let them keep their herbs',
        lost: 'gave a blessing that looked like a refusal',
        lostBadly: 'gave a blessing that left the pilgrim doubting the shrines',
      },
    },
  },
  rarityTier: 1,
  intrinsicTier: 'shaping',
  name: 'Pilgrim\'s Offering',
  reach: 'heart',
  crudType: 'read',
  scale: 'local',

  steps: [step0ThePilgrim, step1Branch],

  apCost: 1,
  essenceCost: 1,

  actorAffinities: ['individual'],
  // THR-1515: `settlement` was a subtype no location carries; read as the author's "any
  // settlement" and spelled as town / city / capital, which is what the world writes.
  locationSubtypes: ['hamlet', 'road', 'wilderness', 'town', 'city', 'capital'],
  motivations: ['loyalty_ambition', 'mercy_ruthlessness'],

  targetCategories: ['actor'],

  requiredTargetTraits: ['trait.reputation.heart.positive'],

  narrativeTemplates: {
    initiation:
      'A pilgrim at a roadside cairn has heard the {title} is on this road, and has a bundle of ' +
      'herbs to give.',
    success:
      'The pilgrim got up from the cairn lighter than they had knelt down.',
    failure:
      'It went wrong in the last moment, and the pilgrim left with the question still unasked.',
  },

  supportBundle: SUPPORT_BUNDLE,

  illustrationUrl: '/concept-art/encounters/pilgrims-offering.jpg',
  illustrationAlt: 'A roadside shrine: white stone cairn, faded cloth in branches. A kneeling pilgrim offers a bundle in cupped hands; the agent\'s shadow falls across the cairn.',

  aftermathConfig: {
    branchOnStep: 0,
    variants: {
      positive: ACCEPT_AFTERMATH,
      negative: BLESS_AFTERMATH,
    },
    fallback: { ...ACCEPT_AFTERMATH },
  },
});

export const PILGRIMS_OFFERING_TEMPLATE_CONTRACT: EncounterContract = buildLiteEncounterContract(PILGRIMS_OFFERING_TEMPLATE);
