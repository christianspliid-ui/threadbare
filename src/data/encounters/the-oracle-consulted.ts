/**
 * The Oracle Consulted — reputation-gated encounter, Eye reach, required-positive (standalone).
 *
 * Gate: requiredTargetTraits: ['trait.reputation.eye.positive']
 * Pattern: required-positive — Eye+ standalone (first tranche only used Eye in AND with Veil).
 *
 * THR-146: Middle tranche of reputation-gated content.
 *
 * ─── The mortal decides (THR-2159, THR-866 pattern) ──────────────────
 *
 * The god no longer clicks an ending. Step 0 was two cards whose ids were the
 * aftermath keys, so the click picked the ending. Now the fork decides on
 * `revelation_discretion`: a Seeker (+1) reads the lost script aloud, a Sentinel (−1) gives the scholars a riddle and lets them earn the answer. The god argues with a composed hand — two
 * pole-leaning specials plus a Repertoire fill — and the mortal answers.
 *
 * - Fork axis: `revelation_discretion`. `positive` = Read It Openly,
 *   `negative` = Give the Truth as a Riddle. Variants, aftermath and `stakes.arms` are keyed
 *   to the pole, because pole mode writes the bare pole key
 *   (`branchDecision.ts` → `recordDecidedChoice`).
 * - `aftermathConfig.branchOnStep` stays 0, the deciding step (THR-979).
 * - The step-1 prose is re-voiced so the mortal does it, not the god.
 */

import type { UnifiedActionTemplate, ActionStep, ActionStepBranch } from '../../types/unifiedAction';
import { SEED_THE_THIRD_SCHOLAR } from './promised-sequels';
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

const scholarOneSpec: EncounterSupportActorSpec = {
  kind: 'actor',
  key: 'scholar_one',
  delivery: 'lazy-materialize-on-trigger',
  persistence: 'must-persist',
  reuseNpcRoles: ['scholar', 'priest', 'archivist', 'traveler'],
  supportRole: 'first_scholar',
  spawnNpcRole: 'civilian',
  spawnName: 'the First Scholar',
};

const scholarTwoSpec: EncounterSupportActorSpec = {
  kind: 'actor',
  key: 'scholar_two',
  delivery: 'lazy-materialize-on-trigger',
  persistence: 'scene-only',
  reuseNpcRoles: ['scholar', 'archivist', 'scribe'],
  supportRole: 'second_scholar',
  spawnNpcRole: 'civilian',
  spawnName: 'the Second Scholar',
};

const librarySpec: EncounterSupportLocationSpec = {
  kind: 'location',
  key: 'library',
  delivery: 'pre-seeded',
  persistence: 'must-persist',
  sublocationTypeId: 'library',
  fallbackName: 'The Archive Hall',
};

const SUPPORT_BUNDLE: EncounterSupportBundle = [scholarOneSpec, scholarTwoSpec, librarySpec];

// ─── Steps ───────────────────────────────────────────────────────

const step0TheTablet: ActionStep = {
  reach: 'eye',
  duration: { min: 1, max: 2 },
  difficulty: 0,
  onSuccess: [],
  onFailure: [],
  failBehavior: 'continue_weakened',
  narrativeTemplate:
    'They had carried it wrapped in oilcloth for three days, which was visible in the ' +
    'careful way they unwrapped it — slowly, with the corners first, the cloth folded ' +
    'back rather than peeled. A clay tablet, palm-sized, the kind made when something ' +
    'needs to last. The inscription was old enough that the scholars had not been able ' +
    'to find anyone who recognized the script, until enough people pointed them at {title}.\n\n' +
    'The glyphs were not magic. They were an ancestor script — a writing system the guild ' +
    'that trained these scholars had lost two hundred years ago, which meant the scholars ' +
    'knew the guild had once had it, and knew what its loss implied about what else had ' +
    'been lost in the same period. The tablet sat on the trestle table between them. ' +
    'Candlelight moved across it. The two scholars did not speak. They had said what ' +
    'they needed to say before the unwrapping.',
  successAfterimage: 'The tablet on the trestle table. The oilcloth folded back. The scholars waiting.',
  failureAfterimage: 'The tablet unwrapped, but the recognition it required arrived at an oblique angle.',
  successAtCostAfterimage: 'The tablet gave up its script, and the scholars crowded too close.',
  criticalSuccessAfterimage: 'The whole inscription, and the grammar beneath it, stood clear at once.',
  criticalFailureAfterimage: 'The script swam on the stone, and {actor} chose half-blind.',
  purposeLine: 'Read the tablet',
  // THR-2159 — the fork's argument. Two specials, one per pole of
  // `revelation_discretion`; the Repertoire fills the rest of the hand.
  nudges: [
    {
      id: 'oracle.hear_the_name',
      name: 'Hear The Name Repeated',
      essenceCost: 1,
      forecastDelta: 0.06,
      poleLean: { axis: 'revelation_discretion', toward: 'positive' },
      effectLine: 'Let them catch the name the tablet repeats three times. A name argues for reading aloud.',
      bandProse: {
        success: '{actor} heard the repeated name and wanted it spoken.',
        failure: '{actor} caught the name, and lost it again in the script.',
      },
    },
    {
      id: 'oracle.watch_the_scholars',
      name: 'Watch The Eager Scholars',
      essenceCost: 1,
      forecastDelta: 0.06,
      poleLean: { axis: 'revelation_discretion', toward: 'negative' },
      effectLine: 'Show them how hungry the scholars are to be told. That hunger argues for a riddle.',
      bandProse: {
        success: '{actor} saw the scholars would learn more by working.',
        failure: '{actor} watched the scholars, and misread their hurry.',
      },
    },
  ],
  deal: { count: 3, tags: ['lore', 'insight'] },
};

const step1ReadOpenly: ActionStep = {
  reach: 'eye',
  duration: { min: 2, max: 3 },
  difficulty: 0.25,
  onSuccess: [
    { op: 'update_node', nodeId: '$target', changes: { reputationDelta: 0.05 } },
  ],
  onFailure: [
    { op: 'update_node', nodeId: '$target', changes: { reputationDelta: 0.00 } },
  ],
  failBehavior: 'continue_weakened',
  narrativeTemplate:
    '{actor} leaned their whole attention into the inscription and let it speak. The ' +
    'script was a survival-system — designed to be read under duress, by someone who ' +
    'knew the underlying grammar but not the surface forms. {actor} read it aloud: ' +
    'a land-grant, a disputed border, and a name repeated three times that the scholars ' +
    'would spend the next year understanding the significance of.\n\n' +
    'The first scholar\'s hands moved to their satchel and back without reaching into it. ' +
    'The second scholar sat down, which they had not done before. The reading took twelve ' +
    'minutes. The silence after it took longer. The {title} had given them not an ' +
    'interpretation but the actual text, which was worse and better than an interpretation ' +
    'in all the ways that actual texts are worse and better.',
  successMetadata: { reputationDelta: 0.05 },
  failureMetadata: { reputationDelta: 0.00 },
  successAfterimage: 'The reading completed. The second scholar sat down. The name repeated three times.',
  failureAfterimage: 'The reading reached most of the text but not all — something in the resolution lost its edge.',
  criticalSuccessAfterimage: 'The reading does not just complete — it opens a door the scholars did not know was there. The name repeated three times turns out to unlock a second inscription they had shelved as unreadable. They will build a decade of work on this morning, and they will remember who read it first.',
  criticalFailureAfterimage: 'The reading runs off the rails at the crucial line, and the {title} does not notice, and the scholars do not either. They copy it down as gospel — a border, a name, a claim — all subtly wrong. A year from now a dispute will be settled on the strength of a mistranslation no one thought to question.',
};

const step1GiveRiddle: ActionStep = {
  reach: 'eye',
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
    '{actor} read the tablet and gave back something true but not literal — a frame that ' +
    'pointed at the meaning without delivering it, so the scholars would have to close the ' +
    'remaining distance themselves. This was not cruelty. It was the difference between ' +
    'being told where the water is and learning to read the land for it.\n\n' +
    'The first scholar heard the frame and reached for paper. The second heard the same ' +
    'frame and said: that\'s a border claim, isn\'t it, and the first said: it is, but ' +
    'which border, and then they were talking to each other faster than they had been ' +
    'talking to the {title}, which meant the answer was arriving through them rather ' +
    'than at them. After three minutes of this the first scholar looked up and said: ' +
    'the name. What about the name. {actor} left them with that.',
  successMetadata: { reputationDelta: 0.05 },
  failureMetadata: { reputationDelta: 0.00 },
  successAfterimage: 'The scholars talking faster than they had been. The name, hanging. {actor} left.',
  failureAfterimage: 'The frame was offered but did not catch — the scholars looked at each other and then at their hands.',
  criticalSuccessAfterimage: 'The frame lands like a struck flint. The scholars race past the answer the {title} withheld and arrive somewhere better — a whole reading the tablet only hinted at — and when they publish it, the credit runs backward to the oracle who would not simply tell them.',
  criticalFailureAfterimage: 'The frame points the scholars at exactly the wrong meaning, and being clever, they follow it a long way. Months from now they will still be defending a reading built on a wrong turn, and the {title} who meant to teach them the land has taught them to trust a false map.',
};

const step1Branch: ActionStepBranch = {
  branchOnStep: 0,
  // THR-2159 — the mortal decides; the fallback is the positive pole.
  decidedBy: { axis: 'revelation_discretion' },
  variants: {
    positive: step1ReadOpenly,
    negative: step1GiveRiddle,
  },
  fallback: { ...step1ReadOpenly },
};

// ─── Aftermath ───────────────────────────────────────────────────

/**
 * 2026-12-06 — the endings for a tablet misread and a riddle that set the scholars
 * wrong. Before these, a lost reading showed the scholars publishing a true one.
 * A loss here puts a wrong reading into the world with {title}'s name on it.
 */
const READ_LOST = {
  overview:
    '{actor} read the tablet aloud and the last lines would not come clear, and rather than ' +
    'say so, {actor} read them anyway. The scholars wrote down every word. The name repeated ' +
    'three times went into their transcript as a man\'s name, with a grant of land attached to ' +
    'him. Within the month a family in one of the three settlements had found that name among ' +
    'its own dead and begun to speak of what was owed them. The scholars cite their source at ' +
    'the top of the first page.',
  changes: [
    {
      id: 'read_lost_wrong_reading',
      kind: 'reputation' as const,
      title: 'The Wrong Reading',
      detail: 'The scholars published what {actor} read, and the key line is wrong. When someone reads the script properly, it is {title}\'s name on the error.',
      polarity: 'loss' as const,
      stateNoun: {
        text: 'reputation with {target}',
        entityId: '$cast:scholar_one',
        visualKind: 'agent' as const,
        tooltipId: 'ui.reputation_with',
      },
    },
    {
      id: 'read_lost_family_claim',
      kind: 'future_hook' as const,
      title: 'A Claim On Three Settlements',
      detail: 'A family is pressing a land claim that rests on the misread name. It will go as far as the reading lets it.',
      polarity: 'loss' as const,
      concepts: [{ text: 'a land claim', tooltipId: 'ui.knowledge' }],
    },
  ],
  reactionPrompt: 'A wrong reading is in print under your mortal\'s name. Choose what you do before the claim is heard.',
  reactions: [
    {
      id: 'read_lost_react_correct',
      label: 'Send {actor} back to correct it.',
      intent: 'It costs standing to say the reading was wrong. It costs more to let a family build on it.',
      effects: [
        {
          kind: 'encounter_seed' as const,
          query: { kind: 'encounter_template', tags: ['#circle_errand'] },
          delayTicks: 30,
          priority: 0.8,
          seedLabel: 'The tablet read a second time, with the family\'s claim already filed',
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: '{name} has written to the scholars that the reading of the tablet was wrong, and asked to see it again.',
          significance: 0.6,
        },
      ],
    },
    {
      id: 'read_lost_react_let_stand',
      label: 'Let the reading stand.',
      intent: 'No one else alive reads the script. The error is safe for as long as that is true.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'eye.negative', delta: 1 },
        {
          kind: 'hidden_mark' as const,
          category: 'concealed_action' as const,
          severity: 0.5,
          label: 'gave scholars a false reading of an ancestor tablet and let it stand',
          revealFamilies: ['eye.revelation', 'scholar', 'archive'],
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: 'A family has filed a claim on the land under three settlements, on the strength of a tablet {name} read.',
          significance: 0.55,
        },
      ],
    },
  ],
} as const;

const RIDDLE_LOST = {
  overview:
    '{actor} gave the scholars a frame instead of an answer, and the frame pointed the wrong ' +
    'way. They took it gladly. Four days later they had two interpretations, both built on it, ' +
    'and a week after that one reconciled version that was wrong with great care. The rival at ' +
    'the other institution read it in an afternoon and found the fault in the method, and ' +
    'this time the criticism was simply correct. The two scholars are known now, as the pair ' +
    'who were led astray, and they have said by whom.',
  changes: [
    {
      id: 'riddle_lost_led_astray',
      kind: 'reputation' as const,
      title: 'Led Astray',
      detail: 'The riddle set the scholars on the wrong meaning, and they spent their names proving it. They no longer speak well of {title}.',
      polarity: 'loss' as const,
      stateNoun: {
        text: 'reputation with {target}',
        entityId: '$cast:scholar_one',
        visualKind: 'agent' as const,
        tooltipId: 'ui.reputation_with',
      },
    },
    {
      id: 'riddle_lost_rival_right',
      kind: 'future_hook' as const,
      title: 'The Rival Was Right',
      detail: 'A rival scholar took the method apart in public, and now wants the tablet for a reading of their own.',
      polarity: 'loss' as const,
      concepts: [{ text: 'the tablet', tooltipId: 'ui.knowledge' }],
    },
  ],
  reactionPrompt: 'The riddle misled them and a rival has the floor. Choose who reads the tablet next.',
  reactions: [
    {
      id: 'riddle_lost_react_plain',
      label: 'Have {actor} give the plain reading now.',
      intent: 'Late and humbling. The scholars get the truth, and the rival gets nothing to correct.',
      effects: [
        {
          kind: 'encounter_seed' as const,
          query: { kind: 'encounter_template', tags: ['#circle_errand'] },
          delayTicks: 30,
          priority: 0.8,
          seedLabel: 'The plain reading, offered to two scholars who were made fools of',
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: '{name} has offered the two scholars a plain reading of the tablet, after the riddle sent them wrong.',
          significance: 0.6,
        },
      ],
    },
    {
      id: 'riddle_lost_react_leave_rival',
      label: 'Leave the tablet to the rival.',
      intent: 'Someone will read it. It need not be the one who failed to.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'eye.negative', delta: 1 },
        {
          kind: 'hidden_mark' as const,
          category: 'reputation_note' as const,
          severity: 0.4,
          label: 'known among scholars for a riddle that cost two of them their standing',
          revealFamilies: ['eye.revelation', 'scholar', 'archive'],
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: 'A rival scholar has taken up the ancestor tablet. The two who brought it to {name} first have left the field.',
          significance: 0.5,
        },
      ],
    },
  ],
} as const;

const READ_AFTERMATH = {
  byOutcome: { failure: READ_LOST },
  overview:
    'The scholars transcribed the reading that same evening. The land-grant it described ' +
    'was for territory that three current settlements were built on, which the scholars ' +
    'spent two weeks deciding whether to publish. They published it. The reaction was, ' +
    'as the scholars had expected, complicated. A third scholar at a different institution ' +
    'heard about the reading and wrote a letter asking about the lost script — not the ' +
    'tablet\'s content but the script itself, how much of it remained readable, where ' +
    'else examples might be found. The letter was addressed to {title}.',
  changes: [
    {
      id: 'read_openly_transcript',
      kind: 'reputation' as const,
      title: 'The Lost Script',
      detail: 'The reading was given plain. The scholars published it. The complication followed.',
      polarity: 'gain' as const,
    },
    {
      id: 'read_third_scholar',
      kind: 'future_hook' as const,
      title: 'The Letter',
      detail: 'A third scholar wrote to ask about the script itself — not the content, the system.',
      polarity: 'gain' as const,
    },
  ],
  reactionPrompt: 'The reading is out. The complication is live. The third scholar\'s letter is waiting.',
  reactions: [
    {
      id: 'read_react_answer',
      label: 'Answer the third scholar\'s letter.',
      intent: 'The lost script has a reader. Let that thread continue.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'eye.positive', delta: 1 },
        {
          // Reading a lost script in the oracle's chamber against prior
          // cultural_knowledge intel — the script settles into a tradition known.
          kind: 'intel_referenced_prose' as const,
          category: 'cultural_knowledge' as const,
          prose: {
            reliable: 'What {name} knew of the rite at {location} proved exact — gestures in the right order, the silences kept where the silences belonged.',
            uncertain: 'What {name} recalled of the old practice met the present — fragments lined up where they could, and the working took a familiar enough shape.',
            dubious: 'The lore {name} had been so sure of had drifted — every other gesture met the air with the surety of practice, and every other gesture met nothing.',
          },
        },
        {
          kind: 'hidden_mark' as const,
          category: 'secret_knowledge' as const,
          severity: 0.4,
          label: 'holds the tablet\'s true reading — the lost script is partially recovered through this encounter',
          revealFamilies: ['eye.revelation', 'scholar', 'archive'],
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: 'The {title} read the lost script aloud. The scholars published it. A third scholar wrote.',
          significance: 0.55,
        },
        // The held-open row above ("The Letter") is kept here.
        SEED_THE_THIRD_SCHOLAR,
        {
          kind: 'spawn_clue' as const,
          source: 'library_research' as const,
          precision: 'vague' as const,
          targetRuinId: '$nearest_ruin',
        },
      ],
    },
    {
      id: 'read_react_leave',
      label: 'Leave the scholars to the complication.',
      intent: 'The reading was given. What it sets in motion is theirs to manage.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'eye.positive', delta: 1 },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: 'The {title} read the lost script and left. The scholars are managing the complication.',
          significance: 0.45,
        },
      ],
    },
  ],
} as const;

const RIDDLE_AFTERMATH = {
  byOutcome: { failure: RIDDLE_LOST },
  overview:
    'The scholars worked out the answer themselves, which took four days and produced two ' +
    'competing interpretations that they then spent a week reconciling into one. The ' +
    'reconciled version was more accurate than either interpretation alone, which was the ' +
    'point. The name they had been stuck on turned out to be a title, not a person, which ' +
    'changed the nature of the land-grant substantially. A rival scholar at a different ' +
    'institution heard about the process and was bothered by the method — not the answer, ' +
    'the method — and wrote a document criticizing it that circulated in circles the ' +
    'two scholars had not previously been part of. The criticism made them known.',
  changes: [
    {
      id: 'riddle_scholars_arrived',
      kind: 'reputation' as const,
      title: 'The Earned Answer',
      detail: 'The scholars worked it out. The method became the story as much as the answer.',
      polarity: 'gain' as const,
    },
    {
      id: 'riddle_rival_attention',
      kind: 'future_hook' as const,
      title: 'The Rival\'s Notice',
      detail: 'A rival scholar is bothered by the method. Criticism that makes you known is not entirely loss.',
      polarity: 'mixed' as const,
    },
  ],
  reactionPrompt: 'The scholars earned their answer. A rival is now paying attention. Choose how to hold that.',
  reactions: [
    {
      id: 'riddle_react_let_echo',
      label: 'Let the riddle\'s echo reach where it will.',
      intent: 'The method was deliberate. What it attracted — including the rival — is part of the design.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'eye.positive', delta: 1 },
        { kind: 'reputation_tally' as const, key: 'shadow.positive', delta: 1 },
        {
          kind: 'encounter_seed' as const,
          encounterFamily: 'eye.riddle_pursued',
          delayTicks: 35,
          priority: 0.7,
          seedLabel: 'The rival scholar follows the method\'s trail',
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: 'The {title} gave the truth as a riddle. The scholars arrived. The rival noticed the method.',
          significance: 0.5,
        },
      ],
    },
    {
      id: 'riddle_react_quiet',
      label: 'Let the scholars have their answer quietly.',
      intent: 'The rival\'s attention is not invited. Let the work stand without amplification.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'eye.positive', delta: 1 },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: 'The {title} spoke in riddle. The scholars worked it out themselves. The answer arrived earned.',
          significance: 0.45,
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

export const THE_ORACLE_CONSULTED_TEMPLATE: UnifiedActionTemplate = withEncounterContract({
  id: 'reputation.eye.the_oracle_consulted',
  stakes: {
    goal: 'read the scholars\' sealed clay tablet aloud',
    risk: 'send the scholars off with a wrong reading',
    won: 'read the tablet\'s land-grant aloud in full',
    lost: 'read most of the tablet but lost the last lines',
    lostBadly: 'misread the key line and the scholars wrote it down',
    arms: {
      negative: {
        won: 'gave the scholars a riddle that led them to the answer',
        lost: 'gave the scholars a riddle that did not catch',
        lostBadly: 'set the scholars on the wrong meaning of the tablet',
      },
    },
  },
  rarityTier: 1,
  intrinsicTier: 'shaping',
  name: 'The Oracle Consulted',
  reach: 'eye',
  crudType: 'read',
  scale: 'local',

  steps: [step0TheTablet, step1Branch],

  apCost: 1,
  essenceCost: 1,

  actorAffinities: ['individual'],
  // THR-1515: `settlement` was a subtype no location carries; read as the author's "any
  // settlement" and spelled as town / city / capital, which is what the world writes.
  locationSubtypes: ['hamlet', 'ruins', 'wilderness', 'town', 'city', 'capital'],
  motivations: ['loyalty_ambition', 'mercy_ruthlessness'],

  targetCategories: ['actor'],

  requiredTargetTraits: ['trait.reputation.eye.positive'],

  narrativeTemplates: {
    initiation:
      'Two scholars arrive with a sealed clay tablet whose inscription they cannot decipher. ' +
      'Word of {title} brought them across three days of road.',
    success:
      'The tablet gave up its meaning — either plainly, or in a form the scholars had to ' +
      'close the distance to themselves. Either way, what was sealed is not sealed anymore.',
    failure:
      'The reading reached most of the text but something in the resolution lost its edge — ' +
      'the scholars left with more than they arrived with, but not as much as the tablet held.',
  },

  supportBundle: SUPPORT_BUNDLE,

  illustrationUrl: '/concept-art/encounters/the-oracle-consulted.webp',
  illustrationAlt: 'Wide shot: trestle table, candlelight, clay tablet centered between two scholars with oilcloth folded back, painterly, Threadbare palette.',

  aftermathConfig: {
    branchOnStep: 0,
    variants: {
      positive: READ_AFTERMATH,
      negative: RIDDLE_AFTERMATH,
    },
    fallback: { ...READ_AFTERMATH },
  },
});

export const THE_ORACLE_CONSULTED_TEMPLATE_CONTRACT: EncounterContract = buildLiteEncounterContract(THE_ORACLE_CONSULTED_TEMPLATE);
