/**
 * The Renowned Duel — reputation-gated encounter, Iron reach, power.renown gate (novel trait gate).
 *
 * Gate: requiredTargetTraits: ['trait.reputation.power.renown']
 * Pattern: required-positive — first encounter gated on power.renown (non-reach reputation trait).
 *          Reach is iron (action domain), gate is renown (access condition).
 *
 * THR-146: Middle tranche of reputation-gated content.
 *
 * ─── The mortal decides (THR-2160, THR-866 pattern) ──────────────────
 *
 * The god no longer clicks an ending. Step 0 was two cards whose ids were the
 * aftermath keys, so the click picked the ending. Now the fork decides on
 * `courage_prudence`: a Vanguard (+1) takes the bout and fights it clean, a
 * Watcher (−1) declines the blade and names the flaw they have seen instead.
 * The god argues with a composed hand — two pole-leaning specials plus a
 * Repertoire fill — and the mortal answers.
 *
 * - Fork axis: `courage_prudence`. `positive` = Grant the Duel Honorably,
 *   `negative` = Decline with Dignity. Variants, aftermath and `stakes.arms` are
 *   keyed to the pole (`branchDecision.ts` → `recordDecidedChoice`).
 * - `aftermathConfig.branchOnStep` stays 0, the deciding step (THR-979).
 * - The step-1 prose is re-voiced so the mortal does it, not the god.
 */

import { THE_OTHER_SHOULDER_ID } from './name-sequels';
import { DUEL_LOST, DECLINE_LOST } from './reputation-loss-endings';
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

const contenderSpec: EncounterSupportActorSpec = {
  kind: 'actor',
  key: 'contender',
  delivery: 'lazy-materialize-on-trigger',
  persistence: 'must-persist',
  reuseNpcRoles: ['guard', 'mercenary', 'soldier', 'civilian'],
  supportRole: 'challenger',
  spawnNpcRole: 'civilian',
  spawnName: 'the Contender',
};

const courtyardSpec: EncounterSupportLocationSpec = {
  kind: 'location',
  key: 'courtyard',
  delivery: 'pre-seeded',
  persistence: 'must-persist',
  sublocationTypeId: 'courtyard',
  fallbackName: 'The Training Yard',
};

const SUPPORT_BUNDLE: EncounterSupportBundle = [contenderSpec, courtyardSpec];

// ─── Steps ───────────────────────────────────────────────────────

const step0ThePlant: ActionStep = {
  reach: 'iron',
  duration: { min: 1, max: 2 },
  difficulty: 0,
  onSuccess: [],
  onFailure: [],
  failBehavior: 'continue_weakened',
  narrativeTemplate:
    '{cast:contender} was standing in the middle of the road with a wooden sword and had clearly ' +
    'been there since morning. There was a blanket, and there was half a loaf.\n\n' +
    '"You\'re {title}," the challenger said. "You come this way. I asked." The voice was steady, ' +
    'and it had been practiced. "I want a bout. I don\'t have to win it. I\'ve beaten everyone in ' +
    'my village and nobody there can tell me if I\'m any good."\n\n' +
    'Behind the challenger, a carter had pulled up his mule so as not to miss anything. The ' +
    'stance was correct. The left shoulder sat a little too high.',
  successAfterimage:
    '{actor} looked the challenger over, feet first. There was years of work in that stance, and ' +
    'one bad habit.',
  failureAfterimage: '{actor} saw a child with a stick, and the challenger saw {them} think it.',
  successAtCostAfterimage: 'There was years of work in that stance. By now two more carts had stopped to watch.',
  criticalSuccessAfterimage:
    '{actor} saw it all from the stance: who had taught this one, how long ago, and what they ' +
    'had got wrong.',
  criticalFailureAfterimage:
    'The carter shouted a bet, and by the time {actor} looked back the challenger had seen ' +
    '{them} laugh.',
  purposeLine: 'Size up the challenger',
  // THR-2160 — the fork's argument. Two specials, one per pole of
  // `courage_prudence`; the Repertoire fills the rest of the hand.
  nudges: [
    {
      id: 'duel.feel_the_crowd',
      name: 'Silent Roadside',
      essenceCost: 1,
      forecastDelta: 0.06,
      poleLean: { axis: 'courage_prudence', toward: 'positive' },
      effectLine: 'Let the road go quiet around them. A watching crowd argues for the bout.',
      bandProse: {
        success: 'The mule stopped chewing. {actor} noticed how quiet it was, and stepped in.',
        failure: '{actor} noticed the crowd, and did not care to be a show.',
      },
    },
    {
      id: 'duel.mark_the_left_shoulder',
      name: 'The Left Shoulder',
      essenceCost: 1,
      forecastDelta: 0.06,
      poleLean: { axis: 'courage_prudence', toward: 'negative' },
      effectLine: 'Show them the left shoulder. A fault that can be named argues against fighting.',
      bandProse: {
        success: '{actor} saw the left shoulder, and no longer needed a weapon.',
        failure: '{actor} saw that the stance was wrong, and could not say where.',
      },
    },
  ],
  deal: { count: 3, tags: ['presence', 'might'] },
};

const step1GrantDuel: ActionStep = {
  reach: 'iron',
  duration: { min: 3, max: 4 },
  difficulty: 0.35,
  onSuccess: [
    { op: 'update_node', nodeId: '$target', changes: { reputationDelta: 0.05 } },
  ],
  onFailure: [
    { op: 'update_node', nodeId: '$target', changes: { reputationDelta: 0.00 } },
  ],
  failBehavior: 'continue_weakened',
  narrativeTemplate:
    '{actor} borrowed a stave from the carter and stepped into the road.\n\n' +
    'The first exchange was quick, and it took the grin off the carter\'s face. The challenger ' +
    'was good. The third blow came at {actor}\'s head in earnest and would have hurt.\n\n' +
    'The easy thing now would be to end it with a trick, or to be kind and let it run. The ' +
    'challenger would know either one at once. {actor} stopped holding back.',
  successMetadata: { reputationDelta: 0.05 },
  failureMetadata: { reputationDelta: 0.00 },
  successAfterimage:
    'The wooden sword landed in the ditch. The challenger looked at an empty hand and began to ' +
    'smile.',
  failureAfterimage:
    'It ended, more or less, when they were both out of breath. "Did you mean that?" the ' +
    'challenger asked.',
};

const step1DeclineWithDignity: ActionStep = {
  reach: 'iron',
  duration: { min: 2, max: 3 },
  difficulty: 0.20,
  onSuccess: [
    { op: 'update_node', nodeId: '$target', changes: { reputationDelta: 0.00 } },
  ],
  onFailure: [
    { op: 'update_node', nodeId: '$target', changes: { reputationDelta: 0.00 } },
  ],
  failBehavior: 'continue_weakened',
  narrativeTemplate:
    '"No," said {actor}. {They} walked once around the challenger, slowly, and stopped on the ' +
    'left.\n\n' +
    '"Somebody told you that you drop this shoulder. So now you hold it up, and you hold it up ' +
    'all the time, and it makes you late in the third position." {actor} put two fingers on it. ' +
    'It came down an inch. "Who told you?"\n\n' +
    'The challenger had walked for four days to be hit by somebody famous. It was hard to say ' +
    'yet whether this was better or worse.',
  successMetadata: { reputationDelta: 0.00 },
  failureMetadata: { reputationDelta: 0.00 },
  successAfterimage: 'The challenger tried the third position again, right there in the road, and it was not late.',
  failureAfterimage: '"So you won\'t," the challenger said, and went to roll up the blanket.',
};

const step1Branch: ActionStepBranch = {
  branchOnStep: 0,
  // THR-2160 — the mortal decides; the fallback is the positive pole.
  decidedBy: { axis: 'courage_prudence' },
  variants: {
    positive: step1GrantDuel,
    negative: step1DeclineWithDignity,
  },
  fallback: { ...step1GrantDuel },
};

// ─── Aftermath ───────────────────────────────────────────────────

const DUEL_AFTERMATH = {
  overview:
    'The carter told it in three towns, and in his version it lasted an hour.\n\n' +
    'The challenger went back to the beginning and found a teacher, an old soldier who lived ' +
    'over a stable and charged in firewood. Two months later a letter came for {actor}. It said: ' +
    '"I am coming back. I have fixed the shoulder. I have some other things now that I think you ' +
    'will not like."',
  changes: [
    {
      id: 'duel_challenger_named',
      kind: 'reputation' as const,
      title: 'The Contender',
      detail: '{actor} fought the challenger honestly and won. The challenger went to find a teacher.',
      polarity: 'gain' as const,
    },
    {
      id: 'duel_rivalry_forming',
      kind: 'future_hook' as const,
      title: 'The Return',
      detail: 'The challenger is coming back, and says so in writing.',
      polarity: 'mixed' as const,
    },
  ],
  reactionPrompt: 'The challenger has found a teacher and means to come back better.',
  reactions: [
    {
      id: 'duel_react_watch',
      label: 'Watch what they become.',
      intent: 'In a year this one could be somebody. Let {actor} have a rival worth the name.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'iron.positive', delta: 1 },
        {
          kind: 'hidden_mark' as const,
          category: 'secret_knowledge' as const,
          severity: 0.3,
          label: 'has a young challenger who has sworn to come back better',
          revealFamilies: ['power.rivalry', 'iron.alliance', 'martial'],
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message:
            '{actor} fought a bout in the open road with a young unknown, and did not hold back. Carters ' +
            'are telling it.',
          significance: 0.65,
        },
        {
          kind: 'encounter_seed' as const,
          templateId: THE_OTHER_SHOULDER_ID,
          targetAgentId: '$actor',
          inheritContext: true,
          delayTicks: 40,
          priority: 0.8,
          seedLabel: 'The young challenger has won a first real bout, and told everyone whose advice it was',
        },
      ],
    },
    {
      id: 'duel_react_close',
      label: 'One bout was enough.',
      intent: 'The question was asked and answered. Wish the challenger well.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'iron.positive', delta: 1 },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: '{actor} gave a young fighter a bout on the road, and the wooden sword back afterward.',
          significance: 0.5,
        },
      ],
    },
  ],
  byOutcome: DUEL_LOST,
} as const;

const DECLINE_AFTERMATH = {
  overview:
    'The challenger worked on the shoulder all that afternoon beside the road, and slept there, ' +
    'and started again in the morning.\n\n' +
    'It took a teacher in the end, an old soldier who lived over a stable. "Who spotted that?" ' +
    'he asked at the first lesson. When he heard, he whistled. "And they wouldn\'t fight you? ' +
    'Good. You would have learned to be hit."',
  changes: [
    {
      id: 'decline_specific_seeing',
      kind: 'reputation' as const,
      title: 'The Named Shoulder',
      detail:
        '{actor} would not fight, and named the one thing that was wrong. The challenger is fixing ' +
        'it.',
      polarity: 'gain' as const,
    },
    {
      id: 'decline_mentor_thread',
      kind: 'future_hook' as const,
      title: 'The Teacher Found',
      detail: 'The challenger has found somebody to train with, thanks to two fingers on a shoulder.',
      polarity: 'gain' as const,
    },
  ],
  reactionPrompt: 'The challenger never got the bout, and got something more useful.',
  reactions: [
    {
      id: 'decline_react_follow',
      label: 'Keep an eye on this one.',
      intent: '{actor} has had half a pupil for one afternoon. There may be another afternoon.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'heart.positive', delta: 1 },
        { kind: 'reputation_tally' as const, key: 'star.positive', delta: 1 },
        {
          kind: 'encounter_seed' as const,
          encounterFamily: 'heart.mentor_bond',
          delayTicks: 25,
          priority: 0.75,
          seedLabel: 'The young challenger has begun to teach the third position to others',
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: '{actor} turned down a young challenger on the road and gave a lesson instead.',
          significance: 0.6,
        },
      ],
    },
    {
      id: 'decline_react_release',
      label: 'Leave it to the teacher.',
      intent: 'The old soldier knows his business. Let {actor} get on with {their} own.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'heart.positive', delta: 1 },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message:
            'A young fighter near {location} tells everyone that {title} would not fight, and is oddly ' +
            'proud of it.',
          significance: 0.5,
        },
      ],
    },
  ],
  byOutcome: DECLINE_LOST,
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

export const THE_RENOWNED_DUEL_TEMPLATE: UnifiedActionTemplate = withEncounterContract({
  id: 'reputation.power.the_renowned_duel',
  stakes: {
    goal: 'give the young challenger an answer worth the wait',
    risk: 'send the challenger home still not knowing',
    won: 'fought the challenger honestly and won',
    lost: 'fought the challenger with half a heart',
    arms: {
      negative: {
        won: 'refused the bout and named the fault in the stance',
        lost: 'refused the bout and gave the challenger nothing',
      },
    },
  },
  rarityTier: 2,
  intrinsicTier: 'shaping',
  name: 'The Renowned Duel',
  reach: 'iron',
  crudType: 'read',
  scale: 'local',

  steps: [step0ThePlant, step1Branch],

  apCost: 1,
  essenceCost: 1,

  actorAffinities: ['individual'],
  // THR-1515: `settlement` dropped — no location carries that subtype, so it gated nothing.
  locationSubtypes: ['town', 'city', 'fortress'],
  motivations: ['loyalty_ambition', 'mercy_ruthlessness'],

  targetCategories: ['actor'],

  requiredTargetTraits: ['trait.reputation.power.renown'],

  narrativeTemplates: {
    initiation:
      'A young fighter with a wooden sword has waited all day in the road for {title}, to ask for ' +
      'a bout.',
    success:
      'The challenger went home knowing how good they were, and what to fix.',
    failure:
      'The challenger went home with the same question, and a longer walk.',
  },

  supportBundle: SUPPORT_BUNDLE,

  illustrationUrl: '/concept-art/encounters/the-renowned-duel.webp',
  illustrationAlt: 'Wide shot: young duelist planted in road, practice blade visible, the agent approaching, distant spectators, Threadbare palette.',

  aftermathConfig: {
    branchOnStep: 0,
    variants: {
      positive: DUEL_AFTERMATH,
      negative: DECLINE_AFTERMATH,
    },
    fallback: { ...DUEL_AFTERMATH },
  },
});

export const THE_RENOWNED_DUEL_TEMPLATE_CONTRACT: EncounterContract = buildLiteEncounterContract(THE_RENOWNED_DUEL_TEMPLATE);
