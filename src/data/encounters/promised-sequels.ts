/**
 * Sequels that an ending promised and nobody had written.
 *
 * `npm run census:promises` (2026-12-08) counted 43 endings that show a held-open row
 * ("The Grandmother's Recognition", "The Letter") and plant nothing, so the row was a
 * promise the game never kept. Three agent players named it: "promises that never
 * return". These scenes keep two of the most-met ones:
 *
 * - `sequel.pilgrim.the_grandmothers_road` — after Pilgrim's Offering is carried, the
 *   pilgrim's family has learned who carries it. The grandmother comes herself.
 * - `sequel.oracle.the_third_scholar` — after The Oracle Consulted is read openly and
 *   the letter is answered, the scholar who wrote comes with a second tablet.
 *
 * **Seed-only** (`drawable: false`): each is planted by the one ending that promised
 * it. Both fire wherever the mortal stands, so the prose never names the place and no
 * effect targets `$here`. The visitor has travelled to find the mortal, so there is no
 * cast: nothing binds a bystander at the mortal's feet into somebody else's family.
 * The prose never uses a pronoun for `{name}`, because any mortal can carry these.
 */

import type { UnifiedActionTemplate } from '../../types/unifiedAction';

export const GRANDMOTHERS_ROAD_ID = 'sequel.pilgrim.the_grandmothers_road';
export const THIRD_SCHOLAR_ID = 'sequel.oracle.the_third_scholar';

/** Telling an old woman the truth about a grandchild without making it worse. */
const GRANDMOTHERS_ROAD_DIFFICULTY = 0.45;
/** Reading a second tablet in a script read once, with its owner watching. */
const THIRD_SCHOLAR_DIFFICULTY = 0.5;
/**
 * From the ending to the visit. A season is 90 ticks: 60 lets the ending settle and
 * still lands inside the same year, while the player remembers the pilgrim.
 */
const GRANDMOTHERS_ROAD_DELAY_TICKS = 60;
/** A letter answered, and then a journey: a little longer than the grandmother's walk. */
const THIRD_SCHOLAR_DELAY_TICKS = 75;
/** How strongly a sequel seed is preferred when several are due. */
const PROMISED_SEQUEL_PRIORITY = 0.9;

/** Planted by Pilgrim's Offering when the offering was carried. */
export const SEED_THE_GRANDMOTHERS_ROAD = {
  kind: 'encounter_seed',
  templateId: GRANDMOTHERS_ROAD_ID,
  targetAgentId: '$actor',
  delayTicks: GRANDMOTHERS_ROAD_DELAY_TICKS,
  priority: PROMISED_SEQUEL_PRIORITY,
  seedLabel: 'The pilgrim\'s grandmother has learned who carried the herbs, and she has started walking.',
} as const;

/** Planted by The Oracle Consulted when the third scholar's letter was answered. */
export const SEED_THE_THIRD_SCHOLAR = {
  kind: 'encounter_seed',
  templateId: THIRD_SCHOLAR_ID,
  targetAgentId: '$actor',
  delayTicks: THIRD_SCHOLAR_DELAY_TICKS,
  priority: PROMISED_SEQUEL_PRIORITY,
  seedLabel: 'The scholar who wrote about the lost script did not wait for a second letter.',
} as const;

export const THE_GRANDMOTHERS_ROAD: UnifiedActionTemplate = {
  id: GRANDMOTHERS_ROAD_ID,
  stakes: {
    goal: 'tell the grandmother where the pilgrim was walking, and why',
    risk: 'send an old woman down the wrong road after her grandchild',
    won: 'told the grandmother where the pilgrim was walking, and why',
    lost: 'sent an old woman down the wrong road after her grandchild',
  },
  // Seed-only: Pilgrim's Offering (the offering carried) is its only planter.
  drawable: false,
  aboutElsewhere: true,
  name: 'The Grandmother\'s Road',
  description: 'The pilgrim\'s grandmother has walked a long way to find {name}. She wants to know what the pilgrim said at the shrine.',
  rarityTier: 2,
  intrinsicTier: 'shaping',
  reach: 'heart',
  crudType: 'read',
  scale: 'local',
  apCost: 1,
  actorAffinities: ['individual'],
  motivations: ['mercy_ruthlessness'],
  steps: [
    {
      reach: 'heart',
      duration: { min: 1, max: 2 },
      difficulty: GRANDMOTHERS_ROAD_DIFFICULTY,
      failBehavior: 'fail_action',
      onSuccess: [],
      onFailure: [],
      purposeLine: 'Tell her what the pilgrim said',
      narrativeTemplate:
        'An old woman has been asking for {name} by description for nine days. She has a stick, a boy to carry her water, and a bundle of herbs tied the same way as the one from the shrine. ' +
        'She says the pilgrim is her brother\'s youngest, six years gone, and that nobody in the family has heard the pilgrim\'s voice in that time. {name} has. ' +
        'She does not ask for the herbs back. She asks what the pilgrim said, word for word, and which way the pilgrim went after. ' +
        'She is too old to walk down more than one road.',
      successAfterimage:
        '{name} gave her the pilgrim\'s words as they were said, and the south road. The old woman repeated them once, thanked nobody, and set off south with the boy.',
      failureAfterimage:
        '{name} gave her the words as well as memory allowed, and a road. The old woman heard the doubt in it. She set off anyway, because it was the only road she had been given.',
      deal: {
        count: 3,
        tags: ['presence', 'lore'],
      },
      nudges: [
        {
          id: 'sequel.grandmother.the_shrine_as_it_was',
          name: 'Recall The Shrine',
          sphere: 'time',
          essenceCost: 2,
          forecastDelta: 0.12,
          imageTag: 'generic.memory',
          effectLine: 'Give back the hour at the shrine as it was: the pilgrim kneeling, the exact words, and the road the pilgrim took.',
          bandProse: {
            success: 'The shrine came back whole for a breath, and the pilgrim\'s words with it, in the pilgrim\'s own voice.',
            failure: 'The shrine came back for a breath, but the pilgrim\'s mouth moved and no words came with it.',
          },
        },
        {
          id: 'sequel.grandmother.plain_speech',
          name: 'Plain Speech',
          sphere: 'mind',
          essenceCost: 1,
          forecastDelta: 0.08,
          imageTag: 'generic.focus',
          effectLine: 'Take away the wish to comfort her, so that she is told what was said and not what would be kind.',
          bandProse: {
            success: 'The kind version fell away, and what was left was short and true.',
            failure: 'The kind version stayed, and the old woman narrowed her eyes at it.',
          },
        },
      ],
      successMetadata: {
        effects: [
          {
            kind: 'intelligence',
            category: 'cultural_knowledge',
            label: 'The pilgrim\'s family',
            detail: 'The pilgrim who gave the herbs has a family that has looked for them for six years. The grandmother has gone south after them, on a true road.',
            reliability: 0.85,
            targetAgentId: '$actor',
          },
          {
            kind: 'recent_event',
            eventType: 'narrative',
            message: 'An old woman walks south with a boy and a stick, on the road {name} gave her, repeating a pilgrim\'s words.',
            significance: 0.6,
          },
        ],
      },
      failureMetadata: {
        effects: [
          {
            kind: 'hidden_mark',
            category: 'secret_knowledge',
            severity: 0.4,
            label: 'Sent the pilgrim\'s grandmother down a road without being sure of it — the family will learn whether it was the right one',
            revealFamilies: ['heart.devotion', 'pilgrim', 'shrine'],
          },
          {
            kind: 'recent_event',
            eventType: 'narrative',
            message: 'An old woman walks a road {name} was not sure of, after a grandchild six years gone.',
            significance: 0.6,
          },
        ],
      },
    },
  ],
  narrativeTemplates: {
    initiation: 'The pilgrim\'s grandmother has found {name}. She wants the pilgrim\'s words, and the road.',
    success: '{name} gave the pilgrim\'s grandmother the words and the true road, and she took it.',
    failure: '{name} gave the pilgrim\'s grandmother a road without being sure of it, and she took it.',
  },
  aftermathConfig: {
    branchOnStep: 0,
    variants: {},
    fallback: {
      byOutcome: {
        failure: {
          overview:
            'The old woman went south on a road {name} was not sure of. At the first fork she stopped a long time, and the boy waited with the water. ' +
            'She took the left way because it was the one she had been told. Nobody has told her yet that the pilgrim was seen on the right.',
          changes: [
            {
              id: 'grandmother_lost_wrong_road',
              kind: 'reputation',
              title: 'The Wrong Road',
              detail: 'An old woman is walking after her grandchild on the road {name} gave her without being sure. The family will learn which way it led.',
              polarity: 'loss',
              concepts: [{ text: 'the road', tooltipId: 'ui.knowledge' }],
            },
          ],
        },
      },
      overview:
        'The old woman went south with the pilgrim\'s words in her mouth and the boy carrying her water. ' +
        'She did not say what she would do when she found the pilgrim. At the first fork she did not stop.',
      changes: [
        {
          id: 'grandmother_won_true_road',
          kind: 'reputation',
          title: 'The True Road',
          detail: 'A family that searched for six years has the pilgrim\'s own words and the road, and knows who gave them.',
          polarity: 'gain',
          concepts: [{ text: 'the road', tooltipId: 'ui.knowledge' }],
        },
      ],
    },
  },
};

export const THE_THIRD_SCHOLAR: UnifiedActionTemplate = {
  id: THIRD_SCHOLAR_ID,
  stakes: {
    goal: 'read the second tablet in the lost script',
    risk: 'be shown as someone who read the first by luck',
    won: 'read the second tablet in the lost script',
    lost: 'was shown as someone who read the first by luck',
  },
  // Seed-only: The Oracle Consulted (read openly, letter answered) is its only planter.
  drawable: false,
  aboutElsewhere: true,
  name: 'The Third Scholar',
  description: 'The scholar who wrote about the lost script has come in person, with a second tablet nobody has read.',
  rarityTier: 2,
  intrinsicTier: 'shaping',
  reach: 'eye',
  crudType: 'read',
  scale: 'local',
  apCost: 1,
  actorAffinities: ['individual'],
  motivations: ['loyalty_ambition'],
  steps: [
    {
      reach: 'eye',
      duration: { min: 1, max: 2 },
      difficulty: THIRD_SCHOLAR_DIFFICULTY,
      failBehavior: 'fail_action',
      onSuccess: [],
      onFailure: [],
      purposeLine: 'Read the second tablet',
      narrativeTemplate:
        'The scholar who wrote the letter has come instead of writing again. She is younger than the letter sounded, and she has not slept well on the road. ' +
        'She unwraps a tablet the size of a hand, in the same script as the one from the oracle\'s chamber, and says it has sat in a drawer for forty years because nobody could read a line of it. ' +
        'She has told her own house that {name} can. She has staked her place there on it. ' +
        'She puts the tablet down between them and does not say what she hopes it says.',
      successAfterimage:
        '{name} read the tablet through, slowly, and it was a list: names of the dead, and what each was owed. The scholar wrote it down with a hand that shook, and said the names were her own people\'s.',
      failureAfterimage:
        '{name} read three lines and lost the fourth. The signs were the same and the sense would not come. The scholar wrapped the tablet again, carefully, and said she would have to tell her house something.',
      deal: {
        count: 3,
        tags: ['lore', 'insight'],
      },
      nudges: [
        {
          id: 'sequel.scholar.the_first_reading',
          name: 'Recall The First Reading',
          sphere: 'time',
          essenceCost: 2,
          forecastDelta: 0.12,
          imageTag: 'generic.memory',
          effectLine: 'Give back the oracle\'s chamber and the first tablet, sign by sign, so the second can be read against it.',
          bandProse: {
            success: 'The first tablet stood in memory beside the second, and the signs answered each other.',
            failure: 'The first tablet came back blurred, as if seen through the chamber\'s smoke.',
          },
        },
        {
          id: 'sequel.scholar.lamp_on_the_signs',
          name: 'Light The Signs',
          sphere: 'light',
          essenceCost: 1,
          forecastDelta: 0.1,
          imageTag: 'generic.light',
          effectLine: 'Bring the light low across the tablet, so the worn strokes throw a shadow and can be told apart.',
          bandProse: {
            success: 'The light came low, and two signs that had looked the same were not.',
            failure: 'The light came low and showed only how worn the tablet was.',
          },
        },
      ],
      successMetadata: {
        effects: [
          {
            kind: 'intelligence',
            category: 'cultural_knowledge',
            label: 'The lost script, read twice',
            detail: 'A second tablet in the lost script is a list of the dead and what each was owed. The scholar who brought it took the reading home to her house.',
            reliability: 0.85,
            targetAgentId: '$actor',
          },
          {
            kind: 'recent_event',
            eventType: 'narrative',
            message: 'A scholar rides home with a tablet read for the first time in forty years, and {name}\'s name on the reading.',
            significance: 0.6,
          },
        ],
      },
      failureMetadata: {
        effects: [
          {
            kind: 'hidden_mark',
            category: 'secret_knowledge',
            severity: 0.4,
            label: 'Could not read the second tablet — a scholar\'s house now doubts the first reading too',
            revealFamilies: ['eye.revelation', 'scholar', 'archive'],
          },
          {
            kind: 'recent_event',
            eventType: 'narrative',
            message: 'A scholar rides home with a tablet still unread, and has to tell her house that {name} could not read it.',
            significance: 0.6,
          },
        ],
      },
    },
  ],
  narrativeTemplates: {
    initiation: 'The scholar who wrote about the lost script has come to {name} with a second tablet.',
    success: '{name} read the second tablet, and the scholar carried the reading home.',
    failure: '{name} could not read the second tablet, and the scholar carried it home unread.',
  },
  aftermathConfig: {
    branchOnStep: 0,
    variants: {},
    fallback: {
      byOutcome: {
        failure: {
          overview:
            'The scholar wrapped the tablet in the same cloth and put it back in her bag. She had told her house {name} could read it. ' +
            'She said she would tell them the truth, which was that three lines came and the fourth did not. ' +
            'Then she asked, quite politely, whether the first reading had been as sure as it was published.',
          changes: [
            {
              id: 'scholar_lost_first_reading_doubted',
              kind: 'reputation',
              title: 'The First Reading, Doubted',
              detail: 'A scholar staked her place on {name} and went home with a tablet in the lost script still unread. Her house is asking about the first reading now.',
              polarity: 'loss',
              concepts: [{ text: 'the lost script', tooltipId: 'ui.knowledge' }],
            },
          ],
        },
      },
      overview:
        'The tablet was a list of the dead and what each was owed, and the names were the scholar\'s own people\'s. ' +
        'She wrote every line down. She said forty years in a drawer was long enough, and that her house would hear who read it.',
      changes: [
        {
          id: 'scholar_won_script_read_twice',
          kind: 'reputation',
          title: 'The Script, Read Twice',
          detail: 'Somebody has read the lost script a second time, and a scholar\'s house knows {name} can read it.',
          polarity: 'gain',
          concepts: [{ text: 'the lost script', tooltipId: 'ui.knowledge' }],
        },
      ],
    },
  },
};

export const PROMISED_SEQUELS: readonly UnifiedActionTemplate[] = [
  THE_GRANDMOTHERS_ROAD,
  THE_THIRD_SCHOLAR,
];
