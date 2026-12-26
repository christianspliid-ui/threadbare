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
    'Two scholars had carried a clay tablet for three days, wrapped in oilcloth, taking turns. ' +
    '{cast:scholar_one} unwrapped it on the table, one corner at a time. {cast:scholar_two} ' +
    'stood by with both hands out in case it rolled.\n\n' +
    'It was the size of a palm and covered in small wedge-shaped marks. Their own guild had once ' +
    'been able to read that script. The last person who could had died two hundred years ago, ' +
    'and nobody had thought to ask before the funeral.\n\n' +
    '"We tried eleven people," said {cast:scholar_one}. "The last four all said to go and find ' +
    '{title}." One mark, near the bottom, had been cut three times, deeper each time.',
  successAfterimage: '{actor} turned the tablet to the light, and the marks began to come apart into words.',
  failureAfterimage: '{actor} turned the tablet to the light. About half of it looked like words.',
  successAtCostAfterimage:
    'The marks began to come apart into words. The scholars leaned in so far that they were in ' +
    'the light.',
  criticalSuccessAfterimage:
    '{actor} turned the tablet to the light and could simply read it, from the first line to the ' +
    'last.',
  criticalFailureAfterimage: 'The marks would not hold still. {actor} was guessing, and knew it.',
  purposeLine: 'Read the tablet',
  // THR-2159 — the fork's argument. Two specials, one per pole of
  // `revelation_discretion`; the Repertoire fills the rest of the hand.
  nudges: [
    {
      id: 'oracle.hear_the_name',
      name: 'A Name Thrice Cut',
      essenceCost: 1,
      forecastDelta: 0.06,
      poleLean: { axis: 'revelation_discretion', toward: 'positive' },
      effectLine: 'Let them notice the word that is cut three times. A name argues for reading aloud.',
      bandProse: {
        success: '{actor} found the word that was cut three times, and wanted to say it aloud.',
        failure: '{actor} found the word that was cut three times, and lost the line it was on.',
      },
    },
    {
      id: 'oracle.watch_the_scholars',
      name: 'Eager Scholars',
      essenceCost: 1,
      forecastDelta: 0.06,
      poleLean: { axis: 'revelation_discretion', toward: 'negative' },
      effectLine: 'Show them how much the scholars want to do it themselves. That hunger argues for a riddle.',
      bandProse: {
        success: '{actor} saw that the scholars would sooner learn it than be told it.',
        failure: '{actor} watched the scholars, and took their hurry for impatience.',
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
    '{actor} read it out loud, a line at a time, and {cast:scholar_two} wrote it down.\n\n' +
    'It was a grant of land, from a river to a hill, to be held for as long as the hill stood. ' +
    'The hill had a town on it now. So did the river. There was a third town in between.\n\n' +
    'Then came the mark that had been cut three times. It could be a man\'s name, and it could be ' +
    'the word for an office that many men had held. If it was a name, somebody\'s ' +
    'great-grandchildren owned three towns. Both scholars had stopped writing and were looking ' +
    'at {actor}.',
  successMetadata: { reputationDelta: 0.05 },
  failureMetadata: { reputationDelta: 0.00 },
  successAfterimage:
    '"It is an office," {actor} said. "Steward. It belonged to whoever held the job." ' +
    '{cast:scholar_two} sat down on the floor.',
  failureAfterimage: '{actor} took it for a name and said so, and was less sure of it a moment later.',
  criticalSuccessAfterimage:
    '"Steward," {actor} said, "and it is the same word that is on your broken bowl." The ' +
    'scholars had not mentioned a bowl. They had one at home that nobody could read either.',
  criticalFailureAfterimage:
    '{actor} read the key line wrong and did not notice. The scholars wrote it down and ' +
    'underlined it.',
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
    '{actor} read it through once without a word and put it down. {They} could have told them. ' +
    'But the scholars would go home with one answer, and their guild would still not be able to ' +
    'read.\n\n' +
    '"It gives something away," {actor} said. "Look for what, and where it stops. Then ask ' +
    'yourselves why anyone would cut one word three times."\n\n' +
    'The scholars looked at the tablet, and at each other. One of them reached for paper. A ' +
    'riddle like that either starts two people talking or sends them home feeling stupid.',
  successMetadata: { reputationDelta: 0.05 },
  failureMetadata: { reputationDelta: 0.00 },
  successAfterimage:
    '"It\'s a border," said one. "Which border?" said the other. They did not notice when {actor} ' +
    'left.',
  failureAfterimage: 'They thanked {actor} politely and wrapped the tablet up again, one corner at a time.',
  criticalSuccessAfterimage:
    'By nightfall the scholars had the answer, and had found a second one that {actor} had ' +
    'missed. They will say in print who made them look.',
  criticalFailureAfterimage:
    'The riddle pointed the wrong way, and the scholars are clever. They will follow it a long ' +
    'way before they find out.',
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
    'The scholars spent two weeks deciding whether to publish a paper that says who first owned ' +
    'three towns. Then they published it. Two town councils wrote angry letters, and the third ' +
    'asked for a copy to hang on the wall.\n\n' +
    'A scholar in another city wrote as well, to {actor}. She did not care about the land. She ' +
    'had nine more tablets, and she wanted to know if {actor} could teach her to read them.',
  changes: [
    {
      id: 'read_openly_transcript',
      kind: 'reputation' as const,
      title: 'The Lost Script',
      detail:
        '{actor} read a script that had been lost for two hundred years, and got it right in front ' +
        'of witnesses.',
      polarity: 'gain' as const,
    },
    {
      id: 'read_third_scholar',
      kind: 'future_hook' as const,
      title: 'The Letter',
      detail: 'A scholar in another city has nine more tablets, and would like to be taught.',
      polarity: 'gain' as const,
    },
  ],
  reactionPrompt:
    'The reading is out and three towns are arguing about it. A letter about nine more tablets ' +
    'is waiting.',
  reactions: [
    {
      id: 'read_react_answer',
      label: 'Answer the letter.',
      intent: 'One person alive can read this. Two would be better.',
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
          label: 'can read the lost wedge script, and has been asked to teach it',
          revealFamilies: ['eye.revelation', 'scholar', 'archive'],
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message:
            '{actor} has read a tablet nobody could read for two hundred years. Three towns are arguing ' +
            'about what it says.',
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
      label: 'Leave the towns to argue.',
      intent: '{actor} read what was there. What they do about it is for the towns to settle.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'eye.positive', delta: 1 },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: '{actor} read an old land grant for two scholars and left before the shouting started.',
          significance: 0.45,
        },
      ],
    },
  ],
} as const;

const RIDDLE_AFTERMATH = {
  byOutcome: { failure: RIDDLE_LOST },
  overview:
    'It took them four days. By then they had two answers and were barely speaking, and it took ' +
    'another week to see that both were half right. The word that was cut three times was an ' +
    'office and no man\'s name.\n\n' +
    'They can read it now. It is slow, and they fight over every line, but there are two people ' +
    'in the world who can do it who could not a month ago. A rival has written eleven pages on ' +
    'why their method is a disgrace. Everyone in their trade has read it, and so everyone knows ' +
    'who they are.',
  changes: [
    {
      id: 'riddle_scholars_arrived',
      kind: 'reputation' as const,
      title: 'The Earned Answer',
      detail: 'The two scholars worked the tablet out for themselves. They can read the script now.',
      polarity: 'gain' as const,
    },
    {
      id: 'riddle_rival_attention',
      kind: 'future_hook' as const,
      title: 'The Rival\'s Notice',
      detail:
        'A rival scholar has written eleven angry pages about the riddle, and wants to meet whoever ' +
        'set it.',
      polarity: 'mixed' as const,
    },
  ],
  reactionPrompt: 'Two more people can read the lost script. A rival is furious about how they learned.',
  reactions: [
    {
      id: 'riddle_react_let_echo',
      label: 'Let the rival come.',
      intent: 'Anybody that angry about a method is worth an evening\'s talk.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'eye.positive', delta: 1 },
        { kind: 'reputation_tally' as const, key: 'shadow.positive', delta: 1 },
        {
          kind: 'encounter_seed' as const,
          encounterFamily: 'eye.riddle_pursued',
          delayTicks: 35,
          priority: 0.7,
          seedLabel: 'The rival scholar has come to argue with {actor} in person',
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message:
            '{actor} answered two scholars with a riddle, and they learned to read a lost script by ' +
            'solving it.',
          significance: 0.5,
        },
      ],
    },
    {
      id: 'riddle_react_quiet',
      label: 'Give the scholars the credit.',
      intent: 'They did the work. Keep {actor}\'s name out of it.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'eye.positive', delta: 1 },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message:
            'Two scholars have learned to read a script lost for two hundred years. They will not say ' +
            'who helped them.',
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
    goal: 'send the two scholars home with the truth about the tablet',
    risk: 'send the scholars off with a wrong reading',
    won: 'read the whole tablet aloud, and read it right',
    lost: 'read most of the tablet and guessed the last lines',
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
      'Two scholars have a clay tablet that nobody alive can read, and everyone they asked sent ' +
      'them to {title}.',
    success:
      'The scholars went home with the tablet and something to argue about for the rest of their ' +
      'lives.',
    failure:
      'The scholars went home with part of an answer and were not sure which part.',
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
