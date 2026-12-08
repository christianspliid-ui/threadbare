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
    'The shrine was nothing elaborate: a cairn of white stones beside the road, cloth ' +
    'strips tied to the branches above them — faded saffron, rain-washed blue — and the ' +
    'quality of a place that people had been stopping at for long enough that ' +
    'stopping there had become something different from simply stopping. The ground ' +
    'around the cairn was worn smooth by knees and feet, which meant the stopping was ' +
    'regular and had been regular for some time.\n\n' +
    'The pilgrim was kneeling when {actor} arrived, head down, both hands extended in ' +
    'the old form — palms up, fingers together, something balanced in the cup of the hands. ' +
    'A bundle of dried herbs tied with thread the color of old honey. Not a valuable thing. ' +
    'Very much a personal one.\n\n' +
    'The pilgrim heard the footsteps and looked up. The look that crossed their face was ' +
    'not fear, not surprise — it was the expression of someone who has prayed for something ' +
    'for a long time and is now uncertain whether what has arrived is the answer or coincidence. ' +
    'They remained kneeling. The bundle was still in their hands. "{title}," they said, ' +
    'which was all they said, and the word held more weight than most words of that length.',
  successAfterimage: 'The pilgrim looked up. Recognition. The offering still in their hands.',
  failureAfterimage: 'The pilgrim looked up, uncertain — as though the recognition they had hoped for was arriving at the wrong angle.',
  successAtCostAfterimage: 'The pilgrim knelt on, and their hands had begun to shake.',
  criticalSuccessAfterimage: 'Every year the pilgrim had carried showed in the bundle at once.',
  criticalFailureAfterimage: 'The shrine blurred into dust and herb-smell, and {actor} chose half-blind.',
  purposeLine: 'Meet the pilgrim',
  // THR-2159 — the fork's argument. Two specials, one per pole of
  // `tradition_novelty`; the Repertoire fills the rest of the hand.
  nudges: [
    {
      id: 'pilgrim.honor_the_rite',
      name: 'Honor The Old Rite',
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
      name: 'See The Unasked Question',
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
    '{actor} bent toward the offering — not the gesture of someone receiving ' +
    'tribute, but the gesture of someone who understands what the bundle in the pilgrim\'s ' +
    'hands has cost them. The herbs had been carried a long distance. The thread had been ' +
    'tied by someone who did not have easy access to nice thread. These were not observations. ' +
    'They were weight, and {actor} let that weight arrive in their own bearing ' +
    'without language.\n\n' +
    '{actor} accepted the bundle with both hands — the correct form, the one that says: ' +
    'I am receiving what you are giving, which is not the herbs but the intention behind them. ' +
    'The pilgrim\'s breath released in stages. Their hands did not shake exactly, but something ' +
    'that had been held very tight in them let go.\n\n' +
    '"I will carry this," {actor} said. It was the right thing to say. The pilgrim heard ' +
    'the fullness of it and looked at the cairn and looked back at the {title} and did ' +
    'not say anything else, because there was nothing else that needed to be said.',
  successMetadata: { reputationDelta: 0.05 },
  failureMetadata: { reputationDelta: 0.00 },
  successAfterimage: 'The offering accepted. The pilgrim\'s hands were empty and their face was not.',
  failureAfterimage: 'The acceptance was real but something in the moment slipped — the pilgrim felt it too.',
  criticalSuccessAfterimage: 'The pilgrim will tell this at their own hearth for years — the day the offering was taken as if it mattered, because it did. They walk down from the cairn lighter than they climbed, carrying nothing and everything.',
  criticalFailureAfterimage: 'The bundle changes hands and something in the pilgrim closes instead of opening. They climbed for grace and carry back a small cold certainty that no one was really listening. That certainty travels home with them, and it speaks.',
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
    '{actor} did something gentle: they turned the offering back toward the giver, ' +
    'not as refusal but as amplification. {actor}\'s hands rested for a moment on the ' +
    'pilgrim\'s still-extended palms — not taking, but touching — and the bundle of herbs ' +
    'remained where it was while something else moved through the contact.\n\n' +
    'It was the kind of blessing that does not announce itself. No light, no formality, ' +
    'no declaration of what was being given. Just the quality of attention that makes a person ' +
    'feel that what they have done has been seen, not by someone passing through who happens ' +
    'to be important, but by something that has been watching for a long time and found ' +
    'what they were looking at worth watching.\n\n' +
    'The pilgrim went very still. Then they closed their hands around the herbs and held ' +
    'them against their chest instead of offering them outward. A different gesture: ' +
    'keeping rather than giving. As though what they had brought to leave at the shrine ' +
    'was now something to carry with them. {actor} moved on. At the shrine behind them, ' +
    'a cloth strip tied to the branches above the cairn had loosened in the still air and ' +
    'wrapped itself once around the topmost stone.',
  successMetadata: { reputationDelta: 0.05 },
  failureMetadata: { reputationDelta: 0.00 },
  successAfterimage: 'A blessing returned. The pilgrim kept the herbs — carried what they had meant to leave.',
  failureAfterimage: 'The gesture was real but diffuse — the pilgrim felt something pass through them without fully landing.',
  criticalSuccessAfterimage: 'The blessing does not just land — it takes root. The pilgrim goes home carrying the herbs and something steadier under them, and by spring three neighbors have made the climb to a cairn no one used to visit.',
  criticalFailureAfterimage: 'The blessing goes sideways — gentle turning to strange as it reaches the pilgrim. They keep the herbs, but they keep a question too, and at the next shrine they pass they do not stop. Something that had been simple faith is complicated now.',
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
    'The herbs were small enough to carry in a belt pouch. {actor} carried them. Three ' +
    'days later, a child in a settlement {actor} passed through recognized the bundle by ' +
    'its smell — her grandmother had made the same preparation, had tied it the same way — ' +
    'and asked, with the complete lack of social filtration that children have, where ' +
    '{actor} had gotten it. {actor} told the truth. The child went to find her grandmother. ' +
    'The grandmother, when the story was relayed to her, sat down heavily in her chair and ' +
    'was quiet for a time and then said: that pilgrim is my brother\'s youngest, who has ' +
    'been walking to every shrine on the road south for six years, looking for the answer ' +
    'to a question they have never told any of us. She did not say what the question was. ' +
    'She did not need to. Some questions announce themselves in the length of the search.',
  changes: [
    {
      id: 'accept_offering_carried',
      kind: 'reputation' as const,
      title: 'The Pilgrim\'s Offering',
      detail: 'Carried. Not set down. The pilgrim will hear of it.',
      polarity: 'gain' as const,
    },
    {
      id: 'accept_recognition_spreading',
      kind: 'future_hook' as const,
      title: 'The Grandmother\'s Recognition',
      detail: 'A family has learned that {title} carries something that belongs to one of theirs.',
      polarity: 'gain' as const,
    },
  ],
  reactionPrompt:
    'The offering is carried. Something it touched is moving through the world. Choose how to hold it.',
  reactions: [
    {
      id: 'accept_react_keep',
      label: 'Keep carrying the offering.',
      intent: 'Let the bundle remain in {actor}\'s keeping — what the pilgrim gave is not finished yet.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'heart.positive',
          delta: 1,
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: 'The {title} carries the pilgrim\'s offering. The family has heard. The pilgrim is still walking south.',
          significance: 0.65,
        },
        {
          kind: 'hidden_mark' as const,
          category: 'secret_knowledge' as const,
          severity: 0.3,
          label: 'Carries a pilgrim\'s offering — the family knows, and the pilgrim will eventually learn',
          revealFamilies: ['heart.devotion', 'pilgrim', 'shrine'],
        },
        // The held-open row above ("The Grandmother's Recognition") is kept here.
        SEED_THE_GRANDMOTHERS_ROAD,
      ],
    },
    {
      id: 'accept_react_leave_shrine',
      label: 'Leave it at the next shrine.',
      intent: 'The offering was meant for a shrine. Let it complete its journey.',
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
          message: 'The pilgrim\'s herbs reach a shrine at last. The offering completes its arc — carried by the {title} to its destination.',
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
    'The pilgrim carried the herbs all the way to the next settlement and did not leave ' +
    'them at any shrine. They went instead to the elder\'s house and asked to speak privately, ' +
    'which was unusual for a pilgrim, and the elder, who had been doing this long enough to ' +
    'recognize when something has shifted in a person\'s posture, agreed. What was said in ' +
    'that room was not recorded. But the pilgrim\'s face afterward had the quality ' +
    'of someone who has resolved a question they had been carrying for a long time — not by ' +
    'finding the answer, but by finally saying the question aloud to someone who listened.',
  changes: [
    {
      id: 'bless_pilgrim_changed',
      kind: 'reputation' as const,
      title: 'The Pilgrim',
      detail: 'Something shifted in the pilgrim after the blessing. The search is different now.',
      polarity: 'gain' as const,
    },
    {
      id: 'bless_elder_consultation',
      kind: 'future_hook' as const,
      title: 'The Elder\'s Door',
      detail: 'A private conversation happened. Something that was carried for years is being spoken aloud.',
      polarity: 'gain' as const,
    },
  ],
  reactionPrompt:
    'The pilgrim has changed direction. The blessing moved something that was stuck. Choose what remains.',
  reactions: [
    {
      id: 'bless_react_follow',
      label: 'Keep a thread with the pilgrim.',
      intent: 'The blessing was not a transaction. Let the god stay loosely aware of where the pilgrim walks now.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'heart.positive',
          delta: 1,
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: 'The {title}\'s blessing travels with the pilgrim. The god watches where the changed walk leads.',
          significance: 0.6,
        },
        {
          kind: 'encounter_seed' as const,
          query: { kind: 'encounter_template', tags: ['#temple_errand'] },
          delayTicks: 25,
          priority: 0.9,
          seedLabel: 'The pilgrim arrives somewhere with the blessing still in their hands',
        },
      ],
    },
    {
      id: 'bless_react_release',
      label: 'Release the thread.',
      intent: 'What was given was freely given. Let the pilgrim walk their changed road without the god behind them.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'heart.positive',
          delta: 1,
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: 'The blessing is given and released. What the pilgrim does with it is entirely their own.',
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
    goal: 'accept the pilgrim\'s offering of herbs with grace',
    risk: 'send the pilgrim home with their faith cooled',
    won: 'accepted the pilgrim\'s herbs and sent them home glad',
    lost: 'took the herbs in a moment that slipped',
    lostBadly: 'took the herbs and sent the pilgrim home doubting',
    arms: {
      negative: {
        won: 'blessed the pilgrim and let them keep their herbs',
        lost: 'blessed the pilgrim, but it did not land',
        lostBadly: 'blessed the pilgrim and left them doubting the shrines',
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
      'A pilgrim at a roadside shrine sees {title} approaching and rises with something ' +
      'carried for a long time now in their hands, meant for this. The offering is small. ' +
      'The intention behind it is not.',
    success:
      'The offering changed hands, or the blessing moved from the shrine back to the giver. ' +
      'Either way, neither the pilgrim nor {actor} is exactly the same person who arrived at this cairn.',
    failure:
      'The moment was real but did not land cleanly. The pilgrim left without the full ' +
      'weight of their intention finding its target.',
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
