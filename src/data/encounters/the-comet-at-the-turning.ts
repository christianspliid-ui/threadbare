/**
 * The Comet at the Turning — cosmic-scale branching encounter (THR-466).
 *
 * A threaded prophet stands at the turning of an age. A comet crosses the sky,
 * and the whole world looks up at once, waiting to be told what it means. The
 * god can pour the vastness through the prophet — open them until they read the
 * omen as the end of the old order, and proclaim the turning — or stay its hand
 * and let the frightened, faithful human read the human meaning: hold fast, the
 * sky is only the sky, the age endures.
 *
 * Reach: star (Wanderer ↔ Anchor). Scale: cosmic — the proclamation reshapes the
 * fate of nations, not one settlement.
 *
 * Player-as-god framing: both choices are god-actions. "Open the vastness" is
 * active intervention (coercive amplification). "Let them read it" is divine
 * restraint — the always-valid "let them handle it," which tilts Anchor because
 * an un-amplified mortal, reading the sky alone, reaches for reassurance.
 *
 * TODO(THR-498): repeatability: 'unique' — bespoke cosmic marquee, fire ≤1×/playthrough.
 * Field does not exist on UnifiedActionTemplate until THR-498 lands.
 *
 * Authored directly to the exemplar quality bar (rival-shrine-betrayal 10/10,
 * flawed-steel 9/10) rather than via the 4-pass encounter-pipeline, which is not
 * supervisable inside an automated single-issue run. Held to the editorial REVISE
 * triggers: approach prose at every step, scene-specific god-verbs, cool failure
 * at every branch, human consequences over mechanical labels.
 *
 * ─── The mortal decides (THR-2157, THR-866 pattern) ──────────────────
 *
 * The god no longer clicks an ending. Step 0 was two cards whose ids were the
 * aftermath keys, so the click picked the ending. Now the fork decides on
 * `tradition_novelty`: a Traditionalist (+1) reads the comet as the heavens
 * keeping their old appointments and tells the world to hold fast; an
 * Innovator (−1) reads it as the end of the old order and proclaims the
 * turning. The god argues with a composed hand — two pole-leaning specials plus
 * a Repertoire fill — and the prophet answers.
 *
 * - Fork axis: `tradition_novelty` — the endings disagree on whether the age
 *   should hold or move on. `positive` = Let Them Read It (hold fast),
 *   `negative` = Proclaim the Turning. Variants, aftermath and `stakes.arms`
 *   are keyed to the pole, because pole mode writes the bare key.
 * - `aftermathConfig.branchOnStep` stays 0, the deciding step (THR-979).
 */

import type { UnifiedActionTemplate, ActionStep, ActionStepBranch, AftermathVariant, EncounterAftermathChange } from '../../types/unifiedAction';
import { withEncounterContract } from '../encounter-contract-builder';
import { DEAL_DEFAULT_COUNT } from '../nudge-constants';

// ─── Steps ───────────────────────────────────────────────────────────

/**
 * Step 0 — The Sky Opens. The comet crosses; the prophet looks up; the world
 * waits for a reading. Difficulty 0 — the choice is the point, not a roll.
 */
const step0TheSkyOpens: ActionStep = {
  reach: 'star',
  duration: { min: 2, max: 3 },
  difficulty: 0,
  onSuccess: [],
  onFailure: [],
  failBehavior: 'continue_weakened',
  narrativeTemplate:
    'For three nights the comet had hung in the western sky like a wound that would not close, and on the ' +
    'third night the prophet climbed above the rooftops to read it. Below, the whole settlement had gone ' +
    'quiet in the way of people who have stopped pretending the sky is ordinary. Couriers waited ' +
    'at the foot of the hill with horses already saddled; whatever the prophet said by morning would be ' +
    'carried to the capitals before the comet rose again, and the capitals would carry it to the nations, ' +
    'and the nations would decide — on the strength of one mortal\'s upturned face — whether this was the ' +
    'hinge of the age or merely a light in the dark. The prophet did not yet know which. They knew only ' +
    'that they were the one looking, and that the world had agreed to believe them. The god stood with ' +
    'them at the top of the hill, in the cold, where the comet\'s light fell on both alike.',
  successAfterimage: 'The prophet stood beneath the comet, and a waiting world held its breath.',
  failureAfterimage: 'The prophet faltered at the threshold of the reading, and the cold crept in.',
  // THR-1667 S3: the missing afterimages.
  successAtCostAfterimage:
    'The prophet held the reading through the night, but the cold took two fingers\' feeling and did not give ' +
    'it back.',
  criticalSuccessAfterimage:
    'Before the comet set, the prophet saw it split in two. No one else on the hill saw it, and no one else ' +
    'would have known what it meant.',
  criticalFailureAfterimage:
    'The prophet slipped on the frosted tiles and came down the hill with a gashed head, the reading still ' +
    'unmade. The couriers waited at the foot of the hill until dawn.',
  purposeLine: 'Read the comet',
  // THR-2157 — the fork's argument. Two specials, one per pole of
  // `tradition_novelty`; the Repertoire fills the rest of the hand.
  nudges: [
    {
      id: 'comet.the_old_star_charts',
      name: 'The Old Star Charts',
      sphere: 'time',
      essenceCost: 1,
      forecastDelta: 0.06,
      poleLean: { axis: 'tradition_novelty', toward: 'positive' },
      effectLine: 'Bring the old star charts to mind, where comets came and went before. An old pattern argues for holding fast.',
      bandProse: {
        success: '{actor} remembered the old charts, and the comet looked less strange.',
        failure: '{actor} reached for the old charts, and could not find this comet in them.',
      },
    },
    {
      id: 'comet.the_cracked_throne',
      name: 'Show The Cracked Throne',
      essenceCost: 1,
      forecastDelta: 0.06,
      poleLean: { axis: 'tradition_novelty', toward: 'negative' },
      effectLine: 'Show them how tired the old order already is. A crumbling throne argues for proclaiming the turning.',
      bandProse: {
        success: '{actor} thought of the tired courts below, and the comet looked like an ending.',
        failure: '{actor} thought of the courts below, and the cold drove the thought away.',
      },
    },
  ],
  deal: { count: 3, tags: ['lore', 'insight'] },
};

/**
 * Step 1 — Proclaim the Turning (Wanderer). The god opens the prophet to the
 * vastness until the omen reads as an ending; they proclaim the age must move on.
 * The proclamation can land or fumble — carrying a world-shaking prophecy is hard.
 */
const step1ProclaimTheTurning: ActionStep = {
  reach: 'star',
  duration: { min: 3, max: 4 },
  difficulty: 0.5,
  onSuccess: [],
  onFailure: [],
  failBehavior: 'continue_weakened',
  narrativeTemplate:
    'The god opened the prophet the way one opens a window onto a height — and the prophet felt the age ' +
    'beneath them go suddenly small, one breath among uncountable breaths, a candle the cosmos had lit and ' +
    'would, in its own time, set down. There was no fear in it, only a terrible spaciousness: the certainty ' +
    'that everything held to be permanent was a guest in a house that had stood before it and would stand ' +
    'after. When the prophet came down at dawn they did not soften it. They told the couriers the truth they ' +
    'had been given — that the old order had reached the end of its turning, that thrones and borders and ' +
    'the long sleep of custom were ending, and that the only sin left was to cling. The couriers rode. The ' +
    'words went out to reshape the fate of nations, and a god had set them loose.',
  successAfterimage: 'The prophet proclaimed the turning, and the comet\'s reading rode out to the nations.',
  failureAfterimage:
    'The vastness came too fast; the prophet spoke the turning in a voice that shook, and half the couriers ' +
    'rode out carrying a prophecy and half carrying a rumor that the seer had lost their nerve.',
  criticalSuccessAfterimage:
    'The prophet did not merely speak the turning — they became it. The words landed in the couriers like a ' +
    'struck bell, and the couriers carried that certainty into every hall they entered. Thrones that had ' +
    'stood for generations began, quietly, to plan for their own endings. An age did not just get announced. ' +
    'It turned.',
  criticalFailureAfterimage:
    'The height took more of the prophet than it gave back. They came down speaking of an ending in a voice ' +
    'stripped of all comfort, and named ruins that were never in the reading — a war here, a drowned city ' +
    'there. The couriers rode with it anyway. Somewhere a peace that would have held is unravelling now on ' +
    'the strength of a word the god let slip too far.',
  // THR-1667 S3: the missing at-cost line and a dealt hand.
  successAtCostAfterimage:
    'The prophet proclaimed the turning, and the couriers rode, but the reading cost the prophet their voice. ' +
    'They spoke the last of it in a whisper.',
  deal: { count: DEAL_DEFAULT_COUNT, tags: ['presence', 'lore'] },
  successMetadata: { reputationDelta: 0.18 },
  failureMetadata: { reputationDelta: -0.12 },
};

/**
 * Step 1 — Let Them Read It (Anchor / divine restraint = "let them handle it").
 * The god stays its hand and steadies only the prophet's footing; the human reads
 * the human meaning — reassurance, continuity, hold fast.
 */
const step1LetThemReadIt: ActionStep = {
  reach: 'star',
  duration: { min: 2, max: 3 },
  difficulty: 0.35,
  onSuccess: [],
  onFailure: [],
  failBehavior: 'continue_weakened',
  narrativeTemplate:
    'The god did not pour. It only steadied the prophet\'s footing on the cold hill, the way you might ' +
    'put a hand to the back of someone leaning too far over an edge, and let them read the sky as the ' +
    'mortal they were. And a mortal, alone under a comet, with a settlement of frightened people praying ' +
    'at the foot of the hill, reaches for the meaning that lets everyone sleep. By dawn the prophet had ' +
    'found it: the comet was a sign, yes, but a sign of constancy — that the heavens still kept their ' +
    'old appointments, that the age was being watched over, not ended, that the people should hold to ' +
    'what they knew and not be moved. The couriers carried reassurance to the capitals. The nations ' +
    'exhaled. Something that had wanted to be born under that light went quietly back to sleep, unmade ' +
    'and unmourned, and only the god knew it had ever stirred.',
  successAfterimage: 'The prophet read continuity in the comet, and a frightened world was told to hold fast.',
  failureAfterimage:
    'The prophet reached for reassurance and could not quite close their hand on it; the reading came out ' +
    'hedged, and the nations were left to argue over what the hedging meant.',
  criticalSuccessAfterimage:
    'The prophet found the meaning that lets everyone sleep, and found it so true that it outlived the comet. ' +
    'Priests would recite the reading for a generation as proof the heavens keep their old appointments. The ' +
    'world did not merely hold fast. It settled, deep and sure, into the version of itself the prophet had ' +
    'blessed.',
  criticalFailureAfterimage:
    'Reaching for comfort, the prophet closed their hand on exactly the wrong meaning and spoke it with a ' +
    'mortal\'s full conviction. Hold fast, they told a world that should have been running. The nations ' +
    'obeyed. What is coming will find them where they stood, reassured, and the prophet\'s name will be ' +
    'fixed to the stillness that cost them.',
  // THR-1667 S3: the missing at-cost line and a dealt hand.
  successAtCostAfterimage:
    'The prophet read continuity in the comet and the world was told to hold fast, but the prophet had to ' +
    'leave out what they had half-seen. They wrote it down that night and burned the page before dawn.',
  deal: { count: DEAL_DEFAULT_COUNT, tags: ['presence', 'insight'] },
  successMetadata: { reputationDelta: 0.1 },
  failureMetadata: { reputationDelta: -0.08 },
};

const step1Branch: ActionStepBranch = {
  branchOnStep: 0,
  // THR-2157 — the mortal decides; the fallback lets them read it, as it always did.
  decidedBy: { axis: 'tradition_novelty' },
  variants: {
    positive: step1LetThemReadIt,
    negative: step1ProclaimTheTurning,
  },
  fallback: { ...step1LetThemReadIt },
};

// ─── Aftermath ─────────────────────────────────────────────────────────

const TURNING_AFTERMATH = {
  overview:
    'A prophecy of endings does not arrive like weather; it arrives like a crack running through ice. In ' +
    'the first season nothing visibly broke. Then a border lord, reading the comet as license, let fall a ' +
    'claim his grandfather had only ever whispered. A guild that had governed a craft for two centuries ' +
    'found its apprentices suddenly unwilling to wait their turn. Pilgrims left their fields and walked ' +
    'toward the horizon for no reason they could name except that a prophet had told them the world was ' +
    'allowed to move. Not all of it was ruin and not all of it was freedom; it was simply the turning, ' +
    'and the god had been the one to whisper *now*. The old order would not end in a year. But it had ' +
    'been told, on the authority of heaven, that it was permitted to.',
  changes: [
    {
      id: 'turning_age_proclaimed',
      kind: 'future_hook' as const,
      title: 'The Age Was Told to Turn',
      detail:
        'The comet was proclaimed an ending. Across the nations, what was settled has begun to come ' +
        'unsettled — claims reopened, customs questioned, the long sleep of permanence disturbed. The ' +
        'turning is slow and irreversible.',
      polarity: 'mixed' as const,
    },
    {
      id: 'turning_prophet_renown',
      kind: 'reputation' as const,
      title: 'The Seer Who Named the Hinge',
      detail:
        'The prophet is now the one who read the turning of the age. Their word carries the weight of ' +
        'a fulfilled omen — and the resentment of everyone the turning unseats.',
      polarity: 'mixed' as const,
    },
    {
      id: 'turning_displaced',
      kind: 'future_hook' as const,
      title: 'Those the Turning Unseats',
      detail:
        'Every ending makes refugees of those who built their lives on the thing that ended. The ' +
        'dispossessed of the old order will look for a god — to curse, or to follow.',
      polarity: 'loss' as const,
    },
  ],
  reactionPrompt:
    'The age has been told to turn. The nations are coming unsettled, and the displaced are looking for ' +
    'somewhere to put their faith or their grief. What does the god do with a world it has set loose?',
  reactions: [
    {
      id: 'turning_react_fan_the_wandering',
      label: 'Fan the wandering. Send the freed toward the horizon.',
      intent:
        'Lean into the turning. Steady the pilgrims who have left their fields, bless the roads that lead ' +
        'away from the old certainties, and let the age dissolve toward whatever comes next — Wanderer to ' +
        'the bone.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'star.positive',
          delta: 2,
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message:
            'The god who named the turning now blesses the roads that lead away from it — pilgrims and ' +
            'the dispossessed alike walk toward a horizon no map yet covers.',
          significance: 0.85,
        },
        {
          kind: 'encounter_seed' as const,
          query: { kind: 'encounter_template', tags: ['#temple_errand'] },
          delayTicks: 16,
          priority: 1.2,
          seedLabel: 'The wandering after the turning',
        },
      ],
    },
    {
      id: 'turning_react_walk_among_displaced',
      label: 'Walk among the displaced. Catch what the turning throws down.',
      intent:
        'Take responsibility for the cost. Move the god\'s attention to those the ending has unhoused — ' +
        'the unseated lord, the apprentice with no guild, the farmer who walked away from a field that ' +
        'was feeding them. An age that turns leaves casualties; a god can choose to be present for them.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'star.positive',
          delta: 1,
        },
        {
          kind: 'recent_event' as const,
          eventType: 'ripple_consequence' as const,
          message:
            'The god turns toward the wreckage of the old order — not to mourn it, but to be there for ' +
            'the ones it falls on. The turning has a shepherd as well as a herald.',
          significance: 0.75,
        },
        {
          kind: 'encounter_seed' as const,
          query: { kind: 'encounter_template', tags: ['#temple_errand'] },
          delayTicks: 12,
          priority: 1.1,
          seedLabel: 'A casualty of the turning seeks the god',
        },
      ],
    },
  ],
} as const;

const ANCHORED_AFTERMATH = {
  overview:
    'Reassurance, given from a height, is a kind of architecture: it holds things up. The prophet\'s reading ' +
    'of continuity travelled the same roads a prophecy of endings would have, and where the one would have ' +
    'cracked the ice, this one thickened it. Border lords let their grandfathers\' claims keep sleeping. ' +
    'Apprentices went back to waiting their turn. The pilgrims who had begun to drift toward the horizon ' +
    'turned around at the news that heaven, after all, kept its old appointments, and went home to fields ' +
    'that were glad to have them. It was not nothing. A great deal of grief was prevented. And somewhere ' +
    'beneath the steadied surface, the thing that had wanted to be born under that comet lay still, and ' +
    'the god — who had felt it stir, and chosen restraint — was the only one who would ever grieve it.',
  changes: [
    {
      id: 'anchored_age_held',
      kind: 'future_hook' as const,
      title: 'The Age Was Told to Hold',
      detail:
        'The comet was read as constancy. The old order is reassured, intact, and a little more certain ' +
        'of its own permanence than it was before — for good and for ill. What was settled stays settled.',
      polarity: 'mixed' as const,
    },
    {
      id: 'anchored_grief_prevented',
      kind: 'reputation' as const,
      title: 'The Grief That Did Not Come',
      detail:
        'The displacements, the unseatings, the long sad roads of an ending age — none of them happened. ' +
        'No one will ever know they were spared, least of all the people who were spared them.',
      polarity: 'gain' as const,
    },
    {
      id: 'anchored_unborn',
      kind: 'future_hook' as const,
      title: 'The Thing Left Unborn',
      detail:
        'Something wanted to come into the world under that light and was, by the god\'s restraint, ' +
        'denied. It will not stir again soon. Only the god knows what was not allowed to begin.',
      polarity: 'loss' as const,
    },
  ],
  reactionPrompt:
    'The age has been told to hold. The people are reassured and the grief was prevented, but a god knows ' +
    'the cost of constancy. What does the god do with a world it has steadied?',
  reactions: [
    {
      id: 'anchored_react_deepen_the_anchor',
      label: 'Deepen the anchor. Make the constancy a covenant.',
      intent:
        'Commit to the holding. Where the prophet gave reassurance, give permanence — bless the customs ' +
        'that endured, steady the thrones that kept their seats, and make of this comet a founding sign ' +
        'that the age was meant to last. Anchor to the bone.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'star.positive',
          delta: 2,
        },
        {
          kind: 'recent_event' as const,
          eventType: 'narrative' as const,
          message:
            'The god who steadied the prophet now blesses the things that held — the old customs become ' +
            'covenants, and the comet is remembered as the sign that the age was meant to endure.',
          significance: 0.8,
        },
        {
          kind: 'encounter_seed' as const,
          query: { kind: 'encounter_template', tags: ['#temple_errand'] },
          delayTicks: 16,
          priority: 1.1,
          seedLabel: 'A keeper of the anchored age seeks the god',
        },
      ],
    },
    {
      id: 'anchored_react_grieve_the_unborn',
      label: 'Grieve the unborn. Keep watch for when it stirs again.',
      intent:
        'Honor what was not allowed to begin. The god alone felt the thing that wanted to be born under ' +
        'the comet; the god alone can keep faith with it — watching the threads for the next thin place ' +
        'where the turning might come around again, and choosing, next time, with open eyes.',
      effects: [
        {
          kind: 'reputation_tally' as const,
          key: 'star.positive',
          delta: 1,
        },
        {
          kind: 'recent_event' as const,
          eventType: 'ripple_consequence' as const,
          message:
            'The god keeps a private grief for the age that was not allowed to turn, and watches the ' +
            'threads for the next time the sky thins and the choice comes around again.',
          significance: 0.7,
        },
        {
          kind: 'encounter_seed' as const,
          query: { kind: 'encounter_template', tags: ['#temple_errand'] },
          delayTicks: 24,
          priority: 1.0,
          seedLabel: 'The turning comes around again',
        },
      ],
    },
  ],
} as const;

// ─── Band endings (THR-1667 S3) ───────────────────────────────────────
//
// Every step on both paths continues weakened, so a critical failure is the one
// losing band each path owes (THR-1509 per-path coverage). A band ending retells
// how the existing change landed and keeps only the base chips still true; it
// never adds one (UI Law 56).

/** The subset of a variant's own chips, by id — never a new chip. */
function keepChanges(
  variant: { readonly changes: readonly EncounterAftermathChange[] },
  ids: readonly string[],
): readonly EncounterAftermathChange[] {
  return variant.changes.filter((change) => ids.includes(change.id));
}

// The age was still told to turn, and the turning still unseats people. The
// prophet's renown as the one who read the hinge is what a false reading loses.
const TURNING_ENDINGS: AftermathVariant = {
  ...TURNING_AFTERMATH,
  byOutcome: {
    critical_failure: {
      overview:
        'The prophecy went out wrong. The prophet named ruins that were never in the reading, and the couriers ' +
        'carried every one of them. A border lord mustered for a war the comet never promised, and his ' +
        'neighbour mustered to meet him. Pilgrims left their fields for a drowned city that does not exist. The ' +
        'old order is coming apart, as the god whispered it could, but along lines the god never drew.',
      changes: keepChanges(TURNING_AFTERMATH, ['turning_age_proclaimed', 'turning_displaced']),
    },
  },
};

// The age was still told to hold, and what wanted to be born still sleeps. The
// grief it prevented is what a wrong reassurance does not prevent.
const ANCHORED_ENDINGS: AftermathVariant = {
  ...ANCHORED_AFTERMATH,
  byOutcome: {
    critical_failure: {
      overview:
        'The prophet told the nations to hold fast, and the nations held. Border lords stayed behind walls that ' +
        'were already failing. The pilgrims turned home to fields that could not feed them through the hard ' +
        'years ahead. The grief the god meant to spare them has only been put off, and when it comes ' +
        'it will find a whole world standing still, reassured.',
      changes: keepChanges(ANCHORED_AFTERMATH, ['anchored_age_held', 'anchored_unborn']),
      reactionPrompt:
        'The age has been told to hold, and the grief has only been put off. What does the god do with a world ' +
        'it has steadied in the wrong place?',
    },
  },
};

// ─── Template ──────────────────────────────────────────────────────────

export const COMET_AT_THE_TURNING_TEMPLATE: UnifiedActionTemplate = withEncounterContract({
  id: 'star.turning.comet_omen',
  stakes: {
    goal: 'read the comet as the turning of the age',
    risk: 'send false ruins out to the nations as prophecy',
    won: 'proclaimed the turning to the nations',
    lost: 'spoke the turning in a shaking voice',
    lostBadly: 'named false ruins and sent them out as prophecy',
    arms: {
      positive: {
        won: 'told a frightened world to hold fast',
        lost: 'gave a hedged reading that left nations arguing',
        lostBadly: 'told the nations to hold fast against ruin',
      },
    },
  },
  rarityTier: 4,
  intrinsicTier: 'story_beat',
  // THR-1982 — the premise casts a fixed job; a mortal whose trade is outside
  // this list does not draw it (a roleless mortal still does).
  protagonistRoles: ['oracle', 'priest', 'acolyte', 'pilgrim', 'hermit', 'herald', 'chaplain', 'warrior_priest'],
  name: 'The Comet at the Turning',
  reach: 'star',
  crudType: 'update',
  scale: 'cosmic',

  steps: [step0TheSkyOpens, step1Branch],

  apCost: 1,
  essenceCost: 3,

  actorAffinities: ['individual'],
  motivations: ['tradition_novelty', 'revelation_discretion'],

  // THR-1515: `settlement` dropped — no location carries that subtype, so it gated nothing.

  locationSubtypes: ['town', 'city', 'capital'],

  narrativeTemplates: {
    initiation:
      'A comet hangs in the western sky, and a threaded prophet has climbed above the rooftops to read it ' +
      'while the nations wait. Whatever they proclaim by morning will be carried to the capitals — the end ' +
      'of the age, or the proof that it endures. A god can sway what the prophet sees in the sky.',
    success:
      'The prophet reads the comet — as an ending or as a constancy — and the reading rides out to reshape ' +
      'the fate of nations, for good and for ill, on the strength of one upturned face and one god\'s choice.',
    failure:
      'The reading comes out shaken and hedged, and the nations are left to quarrel over what the prophet ' +
      'meant; the omen turns the age all the same, only messier, and no one quite in command of it.',
  },



  aftermathConfig: {
    branchOnStep: 0,
    variants: {
      negative: TURNING_ENDINGS,
      positive: ANCHORED_ENDINGS,
    },
    fallback: { ...ANCHORED_ENDINGS },
  },

  description:
    'A comet crosses a sky the whole world is watching, and a prophet must say whether it marks '
    + 'an ending or an enduring. A god can sway what the prophet sees.',
});

export default COMET_AT_THE_TURNING_TEMPLATE;
