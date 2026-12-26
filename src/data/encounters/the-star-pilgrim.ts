/**
 * The Star Pilgrim — reputation-gated encounter, Star reach, required-positive + blocked-by-negative.
 *
 * Gate: requiredTargetTraits: ['trait.reputation.star.positive']
 *       AND blocked when target has 'trait.reputation.star.negative'.
 * Pattern: required + blocked — the encounter requires genuine star-touched standing;
 *          those with tainted divine reputation cannot access it.
 *
 * THR-146: Middle tranche of reputation-gated content.
 *
 * ─── The mortal decides (THR-2160, THR-866 pattern) ──────────────────
 *
 * The god no longer clicks an ending. Step 0 was two cards whose ids were the
 * aftermath keys, so the click picked the ending. Now the fork decides on
 * `sacrifice_survival`: a Martyr (+1) pours out the full star-channel for the
 * child, a Survivor (−1) keeps their reserve, blesses, and points the father to
 * the sister shrine. The god argues with a composed hand — two pole-leaning
 * specials plus a Repertoire fill — and the mortal answers.
 *
 * - Fork axis: `sacrifice_survival`. `positive` = Channel the Radiance,
 *   `negative` = Bless and Send Onward. Variants, aftermath and `stakes.arms` are
 *   keyed to the pole (`branchDecision.ts` → `recordDecidedChoice`). The
 *   fallback stays the blessing (`negative`), as before: the radiance aftermath
 *   seeds `star.wider_pilgrimage`, which has no candidates yet, and a fallback
 *   copy would add a dead seed site (`encounterSeedLiveness.test.ts` ceiling).
 * - The two retired cards carried THR-528 per-choice moral marks (Star virtue);
 *   they leave with the cards, as in THR-2159.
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

const fatherSpec: EncounterSupportActorSpec = {
  kind: 'actor',
  key: 'father',
  delivery: 'lazy-materialize-on-trigger',
  persistence: 'must-persist',
  reuseNpcRoles: ['civilian', 'traveler', 'pilgrim'],
  supportRole: 'pilgrim_father',
  spawnNpcRole: 'civilian',
  spawnName: 'the Father',
};

const childSpec: EncounterSupportActorSpec = {
  kind: 'actor',
  key: 'child',
  delivery: 'lazy-materialize-on-trigger',
  persistence: 'scene-only',
  reuseNpcRoles: ['civilian'],
  supportRole: 'pilgrim_child',
  spawnNpcRole: 'civilian',
  spawnName: 'the Child',
};

const shrineSpec: EncounterSupportLocationSpec = {
  kind: 'location',
  key: 'shrine',
  delivery: 'pre-seeded',
  persistence: 'must-persist',
  sublocationTypeId: 'shrine',
  fallbackName: 'The Roadside Shrine',
};

const SUPPORT_BUNDLE: EncounterSupportBundle = [fatherSpec, childSpec, shrineSpec];

// ─── Steps ───────────────────────────────────────────────────────

const step0TheChild: ActionStep = {
  reach: 'star',
  duration: { min: 1, max: 2 },
  difficulty: 0,
  onSuccess: [],
  onFailure: [],
  failBehavior: 'continue_weakened',
  narrativeTemplate:
    'A man was coming up the road with a child on his shoulders. He had been walking for seven ' +
    'days, and he had stopped lifting his feet some time ago. The child\'s breath could be heard ' +
    'from ten paces: short, wet and very fast.\n\n' +
    'He had been told what to look for, and he stopped when he saw {actor}. He set the child ' +
    'down on his folded coat and opened the blanket so that {actor} could see the ribs working.\n\n' +
    '"Our healer said there was nothing to do," he said. "Then a peddler said there was the ' +
    '{title}." He did not say please. He looked as if he had used it up on the way.',
  successAfterimage: '{actor} knelt and put an ear to the child\'s chest. The left side was hardly moving.',
  failureAfterimage: '{actor} knelt. The child coughed and twisted away, and there was not much to be learned.',
  successAtCostAfterimage: 'The left side was hardly moving. The father\'s knees gave, and he sat down in the road.',
  criticalSuccessAfterimage: '{actor} put an ear to the child\'s chest and knew at once what it was and how long there was.',
  criticalFailureAfterimage:
    'The child screamed at being touched. {actor} learned nothing, and the father held the ' +
    'blanket shut.',
  purposeLine: 'Meet the child',
  // THR-2160 — the fork's argument. Two specials, one per pole of
  // `sacrifice_survival`; the Repertoire fills the rest of the hand.
  nudges: [
    {
      id: 'pilgrim.count_the_seven_days',
      name: "Seven Days' Walk",
      essenceCost: 1,
      forecastDelta: 0.06,
      poleLean: { axis: 'sacrifice_survival', toward: 'positive' },
      effectLine:
        'Show them what seven days of walking did to the father. A walk this long argues for giving ' +
        'all of it.',
      bandProse: {
        success: '{actor} looked at the father\'s boots, and did not think about the cost.',
        failure: '{actor} looked at the father\'s boots, and did think about the cost.',
      },
    },
    {
      id: 'pilgrim.point_to_the_shrine',
      name: 'The Sister Shrine',
      essenceCost: 1,
      forecastDelta: 0.06,
      poleLean: { axis: 'sacrifice_survival', toward: 'negative' },
      effectLine: 'Remind them the sister shrine is three hours away. A near keeper argues for a blessing.',
      bandProse: {
        success: '{actor} remembered the keeper at the sister shrine, and that the road there was flat.',
        failure: '{actor} thought of the sister shrine, and three hours seemed a long way for that child.',
      },
    },
  ],
  deal: { count: 3, tags: ['presence', 'lore'] },
};

const step1ChannelRadiance: ActionStep = {
  reach: 'star',
  duration: { min: 2, max: 4 },
  difficulty: 0.40,
  onSuccess: [
    { op: 'update_node', nodeId: '$target', changes: { reputationDelta: 0.08 } },
  ],
  onFailure: [
    { op: 'update_node', nodeId: '$target', changes: { reputationDelta: 0.00 } },
  ],
  failBehavior: 'continue_weakened',
  narrativeTemplate:
    '{actor} put a hand flat on the child\'s chest and opened {themselves} to whatever it is that ' +
    'comes.\n\n' +
    'It does not come free. The cold went up {actor}\'s arm to the elbow and then to the ' +
    'shoulder. Under {their} palm the small ribs fluttered, and stopped, and the father made a ' +
    'sound.\n\n' +
    'People call it a gift. It is closer to holding a door open in a wind. {actor} held it.',
  successMetadata: { reputationDelta: 0.08 },
  failureMetadata: { reputationDelta: 0.00 },
  successAfterimage: 'The child took one long breath, all the way down, and said, "I\'m hungry."',
  failureAfterimage: 'The ribs began to move again. They moved as they had before, short and fast.',
};

const step1BlessAndSend: ActionStep = {
  reach: 'star',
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
    '{actor} took the hand away. There was a woman at the sister shrine, three hours northeast ' +
    'on a flat road, who had been curing lungs for thirty years, and she did not have to guess.\n\n' +
    '{They} blessed the child with a thumb on the forehead, the old way, and the father\'s face ' +
    'changed. His grandmother had done that.\n\n' +
    '"Three hours," {actor} said. "Keep the child upright. Do not stop to rest." The father had ' +
    'walked for seven days to reach {actor}, and now he was being told to walk on. Everything ' +
    'hung on whether he believed it.',
  successMetadata: { reputationDelta: 0.05 },
  failureMetadata: { reputationDelta: 0.00 },
  successAfterimage: 'The father picked up the child, turned northeast and lifted his feet.',
  failureAfterimage: 'The father went, because there was nothing else to do. He did not look as if he believed it.',
};

const step1Branch: ActionStepBranch = {
  branchOnStep: 0,
  // THR-2160 — the mortal decides. The fallback stays the blessing, as before the
  // conversion: the radiance aftermath seeds `star.wider_pilgrimage`, a family with no
  // candidates yet, and a fallback copy of it counts as a new dead seed site.
  decidedBy: { axis: 'sacrifice_survival' },
  variants: {
    positive: step1ChannelRadiance,
    negative: step1BlessAndSend,
  },
  fallback: { ...step1BlessAndSend },
};

// ─── Aftermath ───────────────────────────────────────────────────

/**
 * 2026-12-06 — the endings for a touch that did nothing and a direction that led
 * to a barred door. Before these, a lost Star Pilgrim showed the healed child.
 * A loss here costs standing and sets the father on the road with a grievance,
 * so it opens the same errand thread a win does, from the other side.
 */
const RADIANCE_LOST = {
  overview:
    '{name} laid a hand on the child\'s chest and asked, and nothing answered. The father ' +
    'watched the hand, then the child\'s face, then the hand again, for longer than was kind ' +
    'to anyone. When the hand came away the breathing was as it had been: shallow, busy, ' +
    'private. The father wrapped the blanket back around the small shoulders with the care ' +
    'of a man folding a flag. He said nothing on the road. He said it at the next well, and ' +
    'the one after: that he had carried the child seven days to someone the valleys called ' +
    'blessed, and had carried the child away again.',
  changes: [
    {
      id: 'radiance_lost_hand_that_did_nothing',
      kind: 'reputation' as const,
      title: 'The Hand That Did Nothing',
      detail: 'A father walked seven days to {name} and left with the child still sick. He is telling it at every well on the road.',
      polarity: 'loss' as const,
      stateNoun: {
        text: 'reputation with {target}',
        entityId: '$cast:father',
        visualKind: 'agent' as const,
        tooltipId: 'ui.reputation_with',
      },
    },
    {
      id: 'radiance_lost_child_still_sick',
      kind: 'future_hook' as const,
      title: 'The Child Still Sick',
      detail: 'The father is walking on toward the sister shrine with less time than he had. If the child dies on that road, the valley will know whose door it left from.',
      polarity: 'loss' as const,
      concepts: [{ text: 'the sister shrine', tooltipId: 'ui.knowledge' }],
    },
  ],
  reactionPrompt: 'The touch failed and the father has gone. Choose what you do about the road he is on.',
  reactions: [
    {
      id: 'radiance_lost_react_send_word',
      label: 'Send word ahead to the shrine keeper.',
      intent: 'The touch failed. The keeper may still have what the child needs, if she is ready when they arrive.',
      effects: [
        {
          kind: 'encounter_seed' as const,
          query: { kind: 'encounter_template', tags: ['#temple_errand'] },
          delayTicks: 25,
          priority: 0.7,
          seedLabel: 'The father\'s road to the sister shrine, the child still sick',
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: '{name} could not ease the pilgrim child\'s breathing. Word went ahead of the father to the sister shrine.',
          significance: 0.6,
        },
      ],
    },
    {
      id: 'radiance_lost_react_let_road_decide',
      label: 'Let the road decide.',
      intent: 'It failed. What the father says about it at the wells is his to say.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'star.negative', delta: 1 },
        {
          kind: 'hidden_mark' as const,
          category: 'reputation_note' as const,
          severity: 0.5,
          label: 'the pilgrim child the blessed hand could not help, told by the father at every well',
          revealFamilies: ['star.miracle', 'pilgrim', 'divine'],
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: '{name} could not ease the pilgrim child\'s breathing. The father is telling it on the road.',
          significance: 0.6,
        },
      ],
    },
  ],
} as const;

const BLESS_LOST = {
  overview:
    'The father took the road {name} pointed to, because there was no other road to take. ' +
    'The sister shrine was three hours on. The keeper was away at a burial in the hill ' +
    'villages, and the door was barred, and the father sat down on the step with the child ' +
    'across his knees to wait for a woman who would not be back before the new moon. A ' +
    'carter found them at dusk and took them on to the next town, where there was a healer ' +
    'of the ordinary kind and a slow, costly, uncertain mending. The father did not write ' +
    'to anyone.',
  changes: [
    {
      id: 'bless_lost_barred_door',
      kind: 'reputation' as const,
      title: 'The Barred Door',
      detail: '{name} sent a sick child three hours down the road to a shrine with no one in it. The father knows who gave the direction.',
      polarity: 'loss' as const,
      stateNoun: {
        text: 'reputation with {target}',
        entityId: '$cast:father',
        visualKind: 'agent' as const,
        tooltipId: 'ui.reputation_with',
      },
    },
    {
      id: 'bless_lost_debt_in_next_town',
      kind: 'future_hook' as const,
      title: 'A Debt In The Next Town',
      detail: 'The healer in the next town is mending the child for coin the father does not have. He will remember who could have spared him that.',
      polarity: 'loss' as const,
      concepts: [{ text: 'The healer in the next town', tooltipId: 'ui.knowledge' }],
    },
  ],
  reactionPrompt: 'The direction led to a barred door. Choose what you do about the father\'s debt.',
  reactions: [
    {
      id: 'bless_lost_react_ease_debt',
      label: 'See that the healer is paid.',
      intent: 'The direction was wrong. The cost of it should not fall on the father.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'heart.positive', delta: 1 },
        {
          kind: 'encounter_seed' as const,
          query: { kind: 'encounter_template', tags: ['#temple_errand'] },
          delayTicks: 25,
          priority: 0.7,
          seedLabel: 'The father\'s road after the barred shrine',
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: '{name} sent a father to a barred shrine. Someone has since paid the healer who took the child in.',
          significance: 0.55,
        },
      ],
    },
    {
      id: 'bless_lost_react_leave',
      label: 'Leave it where it fell.',
      intent: 'The direction was given in good faith. What came of it is the road\'s doing.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'star.negative', delta: 1 },
        {
          kind: 'hidden_mark' as const,
          category: 'debt' as const,
          severity: 0.45,
          label: 'a father in debt to a town healer after being sent to a barred shrine',
          revealFamilies: ['pilgrim', 'divine'],
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: '{name} sent a father and a sick child to a barred shrine. The father is in debt to a town healer.',
          significance: 0.5,
        },
      ],
    },
  ],
} as const;

const RADIANCE_AFTERMATH = {
  byOutcome: { failure: RADIANCE_LOST },
  overview:
    'The child slept all the way to the next town, for the first time in eleven days, and woke ' +
    'up wanting an egg. The healer there listened to both lungs and asked the father what he had ' +
    'done. "I walked," he said.\n\n' +
    'The peddler is telling it now. In his version the child was dead. There are nine people on ' +
    'the road to {actor} already, and one of them is carrying his mother.',
  changes: [
    {
      id: 'radiance_miracle_witnessed',
      kind: 'reputation' as const,
      title: 'The Miracle',
      detail: 'The child is breathing and eating. {actor}\'s arm was numb for two days.',
      polarity: 'gain' as const,
    },
    {
      id: 'radiance_pilgrimage_starting',
      kind: 'future_hook' as const,
      title: 'The Next Valley',
      detail: 'The story is ahead of {actor} on the road. Sick people are setting out to find {them}.',
      polarity: 'gain' as const,
    },
  ],
  reactionPrompt: 'The child lived. People have heard, and more of them are coming.',
  reactions: [
    {
      id: 'radiance_react_let_spread',
      label: 'Let them come.',
      intent: '{actor} cannot help all of them. Let {them} help the ones {they} can.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'star.positive', delta: 1 },
        {
          kind: 'hidden_mark' as const,
          category: 'secret_knowledge' as const,
          severity: 0.5,
          label: 'cured a dying child on the road, in front of the father',
          revealFamilies: ['star.miracle', 'pilgrim', 'divine'],
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message:
            '{actor} put a hand on a dying child on the road, and the child asked for food. Sick people ' +
            'are setting out to find {them}.',
          significance: 0.8,
        },
        {
          kind: 'encounter_seed' as const,
          query: { kind: 'encounter_template', tags: ['#temple_errand'] },
          delayTicks: 40,
          priority: 0.85,
          seedLabel: 'The sick of the next valley have set out after {actor}',
        },
      ],
    },
    {
      id: 'radiance_react_quiet',
      label: 'Ask the father to keep quiet.',
      intent: 'Each one costs {actor} something. Try to keep it to one.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'star.positive', delta: 1 },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: 'A father near {location} says his child got better by itself. He is a very bad liar.',
          significance: 0.6,
        },
      ],
    },
  ],
} as const;

const BLESS_AFTERMATH = {
  byOutcome: { failure: BLESS_LOST },
  overview:
    'They reached the sister shrine before dark. The keeper took one look and said, "Sit. Not ' +
    'you, the child," and put a kettle on. It was three days of steam and bitter leaves. On the ' +
    'fourth the child ate, and on the seventh the child ran away from her down the hill, ' +
    'laughing.\n\n' +
    'The father cannot write. He had the keeper write it for him, to whoever it was that had ' +
    'said to go there. It said: "You could have tried it yourself and been wrong. Thank you."',
  changes: [
    {
      id: 'bless_referred_healing',
      kind: 'reputation' as const,
      title: 'The Shrine Keeper',
      detail: 'The keeper of the sister shrine cured the child, because {actor} sent them to her in time.',
      polarity: 'gain' as const,
    },
    {
      id: 'bless_letter_sent',
      kind: 'future_hook' as const,
      title: 'The Father\'s Letter',
      detail: 'A letter for {actor} is waiting at the shrine. It has two lines and a cross for a signature.',
      polarity: 'gain' as const,
    },
  ],
  reactionPrompt: 'The child is running about. A letter from the father is waiting at the shrine.',
  reactions: [
    {
      id: 'bless_react_acknowledge',
      label: 'Have {actor} read the letter.',
      intent: '{actor} sent away a man who had walked for seven days. Let {them} know that it was right.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'star.positive', delta: 1 },
        { kind: 'reputation_tally' as const, key: 'heart.positive', delta: 1 },
        {
          kind: 'encounter_seed' as const,
          query: { kind: 'encounter_template', tags: ['#temple_errand'] },
          delayTicks: 25,
          priority: 0.7,
          seedLabel: 'The father and the child {actor} sent to the shrine have gone home, both walking',
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message: 'The child {actor} sent to the sister shrine is well. The father has written to say so.',
          significance: 0.55,
        },
      ],
    },
    {
      id: 'bless_react_leave',
      label: 'Let the letter wait.',
      intent: 'It will still be true next month.',
      effects: [
        { kind: 'reputation_tally' as const, key: 'star.positive', delta: 1 },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message:
            'A child who came to {actor} to be cured was cured by somebody else, on {actor}\'s advice. ' +
            'There is a letter.',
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

export const THE_STAR_PILGRIM_TEMPLATE: UnifiedActionTemplate = withEncounterContract({
  id: 'reputation.star.the_star_pilgrim',
  stakes: {
    goal: 'get the sick child to where help is',
    risk: 'send the father off with the child still sick',
    won: 'eased the child\'s breathing and heard them speak',
    lost: 'laid a hand on the child and nothing happened',
    arms: {
      negative: {
        won: 'blessed the child and sent the father to the shrine',
        lost: 'sent the father on to a shrine with nobody in it',
      },
    },
  },
  rarityTier: 1,
  intrinsicTier: 'shaping',
  name: 'The Star Pilgrim',
  reach: 'star',
  crudType: 'read',
  scale: 'local',

  steps: [step0TheChild, step1Branch],

  apCost: 1,
  essenceCost: 2,

  actorAffinities: ['individual'],
  // THR-1515: `settlement` was a subtype no location carries; read as the author's "any
  // settlement" and spelled as town / city / capital, which is what the world writes.
  locationSubtypes: ['hamlet', 'road', 'wilderness', 'town', 'city', 'capital'],
  motivations: ['mercy_ruthlessness', 'loyalty_ambition'],

  targetCategories: ['actor'],

  requiredTargetTraits: ['trait.reputation.star.positive'],

  narrativeTemplates: {
    initiation:
      'A father has carried his sick child for seven days, because a peddler told him about the ' +
      '{title}.',
    success:
      'The father walked on with a child who was going to live.',
    failure:
      'The father walked on with the child still sick.',
  },

  supportBundle: SUPPORT_BUNDLE,

  illustrationUrl: '/concept-art/encounters/the-star-pilgrim.webp',
  illustrationAlt: 'Wide shot: father holding cloth-wrapped child, shrine lintel behind them, dawn light, Threadbare palette.',

  aftermathConfig: {
    branchOnStep: 0,
    variants: {
      positive: RADIANCE_AFTERMATH,
      negative: BLESS_AFTERMATH,
    },
    fallback: { ...BLESS_AFTERMATH },
  },
});

export const THE_STAR_PILGRIM_TEMPLATE_CONTRACT: EncounterContract = buildLiteEncounterContract(THE_STAR_PILGRIM_TEMPLATE);
