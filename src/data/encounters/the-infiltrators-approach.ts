/**
 * The Infiltrator's Approach — reputation-gated encounter, Shadow reach, required-positive.
 *
 * Gate: requiredTargetTraits: ['trait.reputation.shadow.positive']
 * Pattern: required-positive — Shadow+ (first tranche only used Shadow as a block, not a gate).
 *
 * THR-146: Middle tranche of reputation-gated content.
 *
 * ─── The mortal decides (THR-2160, THR-866 pattern) ──────────────────
 *
 * The god no longer clicks an ending. Step 0 was two cards whose ids were the
 * aftermath keys, so the click picked the ending. Now the fork decides on
 * `honesty_cunning`: a Confessor (+1) keeps the bargain as offered and shelters
 * the stranger, a Puppeteer (−1) takes the names and sells the stranger back to
 * their master through cut-outs. The god argues with a composed hand — two
 * pole-leaning specials plus a Repertoire fill — and the mortal answers.
 *
 * - Fork axis: `honesty_cunning`. `positive` = Accept the Deal, `negative` =
 *   Reveal to Master. Variants, aftermath and `stakes.arms` are keyed to the
 *   pole (`branchDecision.ts` → `recordDecidedChoice`).
 * - `aftermathConfig.branchOnStep` stays 0, the deciding step (THR-979).
 * - The step-1 prose is re-voiced so the mortal does it, not the god.
 */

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

const strangerSpec: EncounterSupportActorSpec = {
  kind: 'actor',
  key: 'hooded_stranger',
  delivery: 'lazy-materialize-on-trigger',
  persistence: 'must-persist',
  reuseNpcRoles: ['spy', 'thief', 'assassin', 'rogue', 'civilian'],
  supportRole: 'petitioner',
  spawnNpcRole: 'civilian',
  spawnName: 'the Stranger',
};

const tavernBackRoomSpec: EncounterSupportLocationSpec = {
  kind: 'location',
  key: 'tavern_back_room',
  delivery: 'pre-seeded',
  persistence: 'must-persist',
  sublocationTypeId: 'sublocation-type.tavern',
  fallbackName: 'The Tavern\'s Back Room',
};

const SUPPORT_BUNDLE: EncounterSupportBundle = [strangerSpec, tavernBackRoomSpec];

// ─── Steps ───────────────────────────────────────────────────────

const step0TheProposal: ActionStep = {
  reach: 'shadow',
  duration: { min: 1, max: 2 },
  difficulty: 0,
  onSuccess: [],
  onFailure: [],
  failBehavior: 'continue_weakened',
  narrativeTemplate:
    'The back room had the quality of a space that had heard things before and was ' +
    'not surprised to hear them again. Two lamps. A table that leaned slightly toward ' +
    'the window. Someone had left a cup that no one had removed.\n\n' +
    'The hood stayed up. The stranger slid into the seat across from {actor} the ' +
    'way someone slides into a seat when they have been watching the room long enough ' +
    'to know which approach goes unnoticed. They spoke low — names, specific names, ' +
    'the kind of names that do not travel as far as the stranger was implying unless ' +
    'the person saying them has actually been where the names come from. A rival master. ' +
    'A list of contacts. An offer: shelter under the {title}\'s reach, in exchange for ' +
    'the complete contents of the list.\n\n' +
    'The stranger had done their research. They knew what kind of shelter the {title} ' +
    'represents. That was the tell that mattered most.',
  successAfterimage: 'The hood stayed up. The names were specific. The tell was in the research.',
  failureAfterimage: 'The stranger laid out the proposal, but something in the room did not settle into the shape they had expected.',
  successAtCostAfterimage: 'The names were laid out, and someone at the bar had seen the booth.',
  criticalSuccessAfterimage: 'The stranger, the master and every name between them stood clear at once.',
  criticalFailureAfterimage: 'The booth blurred into lamp-smoke and whispers, and {actor} chose half-blind.',
  purposeLine: 'Hear the proposal',
  // THR-2160 — the fork's argument. Two specials, one per pole of
  // `honesty_cunning`; the Repertoire fills the rest of the hand.
  nudges: [
    {
      id: 'infiltrator.read_the_fear',
      name: 'Read The Fear',
      essenceCost: 1,
      forecastDelta: 0.06,
      poleLean: { axis: 'honesty_cunning', toward: 'positive' },
      effectLine: 'Show them how much the stranger is risking to sit here. Fear this plain argues for keeping faith.',
      bandProse: {
        success: '{actor} saw the stranger\'s fear, and laid a flat hand on the table.',
        failure: '{actor} looked for the fear, and the hood hid it.',
      },
    },
    {
      id: 'infiltrator.trace_the_cut_outs',
      name: 'Trace The Cut-Outs',
      essenceCost: 1,
      forecastDelta: 0.06,
      poleLean: { axis: 'honesty_cunning', toward: 'negative' },
      effectLine: 'Lay out the three hands a message could pass through tonight. A clean chain argues for selling the seller.',
      bandProse: {
        success: '{actor} saw the chain run clean to the master, and smiled.',
        failure: '{actor} traced the cut-outs, and one link looked weak.',
      },
    },
  ],
  deal: { count: 3, tags: ['social', 'shadow'] },
};

const step1AcceptDeal: ActionStep = {
  reach: 'shadow',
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
    '{actor} said yes — not out loud, because the right answer in this kind of room ' +
    'is a gesture, not a word. A hand placed flat on the table for a moment, then ' +
    'lifted. The intelligence would come first; shelter would follow when it arrived ' +
    'and was verified as what the stranger said it was.\n\n' +
    'The stranger understood the structure of the agreement. They slid a folded paper ' +
    'across the table — not the full list, a sample, the names on top — and {actor} ' +
    'read it with the quality of attention that tells a room the reader knows what ' +
    'they are looking at. The stranger watched the reader read and came to some ' +
    'conclusion about their own safety in the arrangement. Their posture changed in ' +
    'the way postures change when someone decides they are going to survive a decision.',
  successMetadata: { reputationDelta: 0.05 },
  failureMetadata: { reputationDelta: 0.00 },
  successAfterimage: 'The paper across the table. The quality of reading. The stranger\'s posture decided.',
  failureAfterimage: 'The agreement structure was clear, but something in the reading suggested the names were not quite what had been promised.',
};

const step1RevealToMaster: ActionStep = {
  reach: 'shadow',
  duration: { min: 2, max: 3 },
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
    '{actor} did not take the deal. They took the information — which is a different thing. ' +
    'The stranger was offering betrayal. The {title} accepted the betrayal and then ran it ' +
    'one layer deeper: through three cut-outs, before the stranger had left the building, ' +
    'word went to the rival master that their operative was in this room, had come to this ' +
    'table, had offered exactly this.\n\n' +
    'The stranger did not know. They finished speaking, received {actor}\'s considered ' +
    'silence, and left the way they came in. They had told themselves the meeting had ' +
    'gone well. The rival master would have a different opinion by morning, and the ' +
    'operative would have to resolve the gap between those two versions of events.',
  successMetadata: { reputationDelta: 0.05 },
  failureMetadata: { reputationDelta: 0.00 },
  successAfterimage: 'The stranger left thinking the meeting had gone well. The cut-outs were already moving.',
  failureAfterimage: 'The information moved, but the cut-outs weren\'t clean — something in the chain may trace back.',
};

const step1Branch: ActionStepBranch = {
  branchOnStep: 0,
  // THR-2160 — the mortal decides; the fallback is the positive pole.
  decidedBy: { axis: 'honesty_cunning' },
  variants: {
    positive: step1AcceptDeal,
    negative: step1RevealToMaster,
  },
  fallback: { ...step1AcceptDeal },
};

// ─── Aftermath ───────────────────────────────────────────────────

/**
 * 2026-12-06 — the endings for a list that was bait and a betrayal that traced back.
 * Before these, a lost Infiltrator's Approach showed an accurate list and a clean
 * table. A loss here leaves the rival master knowing who sat in the back room.
 */
const ACCEPT_LOST = {
  overview:
    'The first half of the list arrived on time and the second half never did. {actor} sent ' +
    'someone to the first three names and found a cooper, a dead man, and a house that had ' +
    'been empty since spring. The names were real enough to be checked and useless once they ' +
    'were. The stranger had the shelter by then, and had used it for nine days, which was how ' +
    'long it took the rival master to learn whose roof they were under. The stranger was gone ' +
    'on the tenth. What they had learned from inside went with them.',
  changes: [
    {
      id: 'accept_lost_false_list',
      kind: 'reputation' as const,
      title: 'The List Was Bait',
      detail: '{actor} sheltered an operative for a list of dead names. The stranger left knowing the house from the inside.',
      polarity: 'loss' as const,
      stateNoun: {
        text: 'reputation with {target}',
        entityId: '$cast:hooded_stranger',
        visualKind: 'agent' as const,
        tooltipId: 'ui.reputation_with',
      },
    },
    {
      id: 'accept_lost_master_knows',
      kind: 'future_hook' as const,
      title: 'The Rival Master Knows The House',
      detail: 'Nine days under {title}\'s roof have been reported to a rival master, room by room.',
      polarity: 'loss' as const,
      concepts: [{ text: 'a rival master', tooltipId: 'ui.knowledge' }],
    },
  ],
  reactionPrompt: 'The deal was a way in, and it worked. Choose what you do about what the stranger saw.',
  reactions: [
    {
      id: 'accept_lost_react_hunt',
      label: 'Send {actor} after the stranger.',
      intent: 'What they carried out is only worth something once it is delivered. There may still be time.',
      effects: [
        {
          kind: 'encounter_seed' as const,
          encounterFamily: 'shadow.rival_strike',
          delayTicks: 20,
          priority: 0.85,
          seedLabel: 'The hooded stranger, on the road back to their master with what they saw',
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: '{name} gave shelter to a rival master\'s operative for a worthless list, and has gone after them.',
          significance: 0.65,
        },
      ],
    },
    {
      id: 'accept_lost_react_change_locks',
      label: 'Change what they saw.',
      intent: 'Let the report be true on the day it was made and false by the time it is used.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'shadow.negative', delta: 1 },
        {
          kind: 'hidden_mark' as const,
          category: 'secret_knowledge' as const,
          severity: 0.5,
          label: 'a rival master holds a nine-day account of this house from the inside',
          revealFamilies: ['shadow.betrayal', 'spy', 'faction'],
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: '{name} was taken in by a rival master\'s operative. The house has been rearranged since.',
          significance: 0.55,
        },
      ],
    },
  ],
} as const;

const REVEAL_LOST = {
  overview:
    'The word reached the rival master through three hands, and the third hand talked. The ' +
    'master recalled the operative, as expected, and then did the thing that had not been ' +
    'expected, which was to ask where the warning had come from and keep asking until the ' +
    'chain gave up its first link. The operative was not punished. The operative was shown ' +
    'the name of the one who had sold them, and sent back out with it. A master who is ' +
    'warned once about a traitor is grateful. One who learns the warner sat down with the ' +
    'traitor first is something else.',
  changes: [
    {
      id: 'reveal_lost_traced_back',
      kind: 'reputation' as const,
      title: 'The Chain Gave A Name',
      detail: 'The betrayal was traced back to {title}\'s table. The stranger knows who sold them.',
      polarity: 'loss' as const,
      stateNoun: {
        text: 'reputation with {target}',
        entityId: '$cast:hooded_stranger',
        visualKind: 'agent' as const,
        tooltipId: 'ui.reputation_with',
      },
    },
    {
      id: 'reveal_lost_operative_loosed',
      kind: 'future_hook' as const,
      title: 'An Operative With A Grievance',
      detail: 'The stranger was sent back out with {actor}\'s name and a master\'s leave to use it.',
      polarity: 'loss' as const,
      concepts: [{ text: 'a master\'s leave', tooltipId: 'ui.knowledge' }],
    },
  ],
  reactionPrompt: 'The one you sold knows it was you. Choose how {actor} meets them.',
  reactions: [
    {
      id: 'reveal_lost_react_ready',
      label: 'Have {actor} wait for them, ready.',
      intent: 'They will come. Better it is at a time and a door of {actor}\'s choosing.',
      effects: [
        {
          kind: 'encounter_seed' as const,
          encounterFamily: 'shadow.rival_strike',
          delayTicks: 20,
          priority: 0.85,
          seedLabel: 'The hooded stranger returns, knowing who sold them',
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: '{name} sold an operative back to their master, and the sale was traced. {name} is watching the door.',
          significance: 0.65,
        },
      ],
    },
    {
      id: 'reveal_lost_react_deny',
      label: 'Deny the chain.',
      intent: 'Three hands touched the message. Any of them could have started it.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'shadow.negative', delta: 1 },
        {
          kind: 'hidden_mark' as const,
          category: 'betrayal' as const,
          severity: 0.55,
          label: 'sold an operative to their master after hearing their offer, and was named for it',
          revealFamilies: ['shadow.loyalty', 'faction', 'spy'],
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: 'A rival master\'s operative is asking after {name} in the back rooms, and is not asking kindly.',
          significance: 0.55,
        },
      ],
    },
  ],
} as const;

const ACCEPT_AFTERMATH = {
  byOutcome: { failure: ACCEPT_LOST },
  overview:
    'The list was complete when it arrived, which it did in two pieces, three days apart. ' +
    'The delay was deliberate — the stranger was verifying that the shelter they had been ' +
    'promised was real before they delivered the second half. It was real. The stranger ' +
    'disappeared into the reach of the {title} and the rival master spent two weeks ' +
    'trying to find them before concluding they were probably dead, which was a ' +
    'misreading of the situation that the rival master would eventually correct at ' +
    'cost. The list was accurate. Every name on it was where the stranger had said they were.',
  changes: [
    {
      id: 'accept_list_delivered',
      kind: 'reputation' as const,
      title: 'The Traitor\'s List',
      detail: 'The list arrived in two pieces. Every name was accurate. The stranger is now sheltered.',
      polarity: 'gain' as const,
    },
    {
      id: 'accept_rival_searching',
      kind: 'future_hook' as const,
      title: 'The Rival Master',
      detail: 'The rival master thinks the stranger is dead. When they discover otherwise, the correction will have consequences.',
      polarity: 'mixed' as const,
    },
  ],
  reactionPrompt: 'The list is held. The stranger is sheltered. The rival master is looking in the wrong direction. Choose what moves next.',
  reactions: [
    {
      id: 'accept_react_act',
      label: 'Move on the names.',
      intent: 'The list was not obtained to sit. Set it in motion through whatever networks the {title} operates.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'shadow.positive', delta: 1 },
        { kind: 'reputation_tally' as const, key: 'eye.positive', delta: 1 },
        {
          kind: 'hidden_mark' as const,
          category: 'secret_knowledge' as const,
          severity: 0.45,
          label: 'holds the traitor\'s list — full contact network of the rival master\'s operation',
          revealFamilies: ['shadow.betrayal', 'spy', 'faction'],
        },
        {
          kind: 'encounter_seed' as const,
          encounterFamily: 'shadow.rival_strike',
          delayTicks: 30,
          priority: 0.85,
          seedLabel: 'The betrayed master moves first',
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
      id: 'accept_react_hold',
      label: 'Hold the list in reserve.',
      intent: 'The intelligence is most valuable kept — not spent. Let it age.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'shadow.positive', delta: 1 },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: 'The {title} accepted the traitor\'s offer and holds the complete list. The stranger is sheltered. The rival master does not know where.',
          significance: 0.6,
        },
      ],
    },
  ],
} as const;

const REVEAL_AFTERMATH = {
  byOutcome: { failure: REVEAL_LOST },
  overview:
    'The rival master\'s response was faster than the cut-outs had expected — which meant ' +
    'the master had contingencies for this exact scenario, which said something about how ' +
    'often their operatives were turned. The operative was recalled before they could act ' +
    'further. The manner of the recall was not friendly. By the time the operative understood ' +
    'what had happened, the rival master had already concluded that the meeting in the back ' +
    'room had been a test — a test the operative had failed. The operative was not given ' +
    'an opportunity to dispute this reading. None of this traced back to the {title}\'s table.',
  changes: [
    {
      id: 'reveal_master_purge',
      kind: 'reputation' as const,
      title: 'The Sold Traitor',
      detail: 'A betrayal was sold back to the betrayed. The master recalled the operative. The nature of the recall was final.',
      polarity: 'gain' as const,
    },
    {
      id: 'reveal_faction_instability',
      kind: 'future_hook' as const,
      title: 'The Purge Begins',
      detail: 'The master is now suspecting everyone. The faction\'s internal stability has a new shape.',
      polarity: 'mixed' as const,
    },
  ],
  reactionPrompt: 'The betrayal was returned to its source. The master is purging. Choose what the god does with that instability.',
  reactions: [
    {
      id: 'reveal_react_watch',
      label: 'Watch the purge. Note what surfaces.',
      intent: 'Instability reveals structure. Let the purge run and observe what it dislodges.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'shadow.positive', delta: 1 },
        { kind: 'reputation_tally' as const, key: 'iron.positive', delta: 1 },
        {
          kind: 'hidden_mark' as const,
          category: 'concealed_action' as const,
          severity: 0.4,
          label: 'sold a traitor back to their own master through three cut-outs — untraceable',
          revealFamilies: ['shadow.loyalty', 'faction', 'spy'],
        },
        {
          kind: 'encounter_seed' as const,
          encounterFamily: 'shadow.faction_turmoil',
          delayTicks: 20,
          priority: 0.8,
          seedLabel: 'The rival faction\'s purge begins',
        },
      ],
    },
    {
      id: 'reveal_react_leave',
      label: 'Leave the faction to its own accounting.',
      intent: 'The correction has been delivered. What it does to the faction is not the god\'s ongoing concern.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'shadow.positive', delta: 1 },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: 'The {title} sold a traitor back to their own master. The rival faction is in the early stages of a purge. No thread leads to the back room.',
          significance: 0.55,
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

export const THE_INFILTRATORS_APPROACH_TEMPLATE: UnifiedActionTemplate = withEncounterContract({
  id: 'reputation.shadow.the_infiltrators_approach',
  stakes: {
    goal: 'take the hooded stranger\'s list of names',
    risk: 'buy a list that is not what was promised',
    won: 'took the stranger\'s deal and their list of names',
    lost: 'took a list whose names did not match the promise',
    arms: {
      negative: {
        won: 'sold the stranger out to their master unseen',
        lost: 'sold the stranger out through a chain that may trace back',
      },
    },
  },
  rarityTier: 1,
  intrinsicTier: 'shaping',
  name: 'The Infiltrator\'s Approach',
  reach: 'shadow',
  crudType: 'read',
  scale: 'local',

  steps: [step0TheProposal, step1Branch],

  apCost: 1,
  essenceCost: 1,

  actorAffinities: ['individual'],
  // THR-1515: `settlement` dropped — no location carries that subtype, so it gated nothing.
  locationSubtypes: ['town', 'city'],
  motivations: ['loyalty_ambition', 'mercy_ruthlessness'],

  targetCategories: ['actor'],

  requiredTargetTraits: ['trait.reputation.shadow.positive'],

  narrativeTemplates: {
    initiation:
      'A hooded stranger slides into the seat across from {title} in a tavern\'s back booth. ' +
      'They propose a betrayal — selling out their own rival master in exchange for shelter ' +
      'under the {title}\'s reputation.',
    success:
      'The meeting ended with something moving — either the deal was accepted and the list ' +
      'is coming, or the betrayal was sold back to the one being betrayed. Either way, ' +
      'the stranger left the room without knowing which.',
    failure:
      'The proposal was heard, but something in the room\'s resolution left the outcome ' +
      'ambiguous — the deal half-made or the cut-outs incomplete.',
  },

  supportBundle: SUPPORT_BUNDLE,

  illustrationUrl: '/concept-art/encounters/the-infiltrators-approach.webp',
  illustrationAlt: 'Wide shot: two figures across a tavern table, single lamp, deep shadow, Threadbare palette.',

  aftermathConfig: {
    branchOnStep: 0,
    variants: {
      positive: ACCEPT_AFTERMATH,
      negative: REVEAL_AFTERMATH,
    },
    fallback: { ...ACCEPT_AFTERMATH },
  },
});

export const THE_INFILTRATORS_APPROACH_TEMPLATE_CONTRACT: EncounterContract = buildLiteEncounterContract(THE_INFILTRATORS_APPROACH_TEMPLATE);
