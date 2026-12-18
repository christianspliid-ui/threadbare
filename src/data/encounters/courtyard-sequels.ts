/**
 * What The Courtyard Duel promised (2026-12-16).
 *
 * `npm run census:promises` listed the duel's "The Witnessed Outcome" row ("what it
 * meant, whether skill or something else decided it, is now a question in
 * circulation") as a promise nothing kept, and a lost duel had no ending of its own.
 * These two scenes answer both, with the duel's own people:
 *
 * - **Won on skill**: `sequel.courtyard.the_garrison_ledger`. The beaten challenger
 *   has found the garrison clerk's ledger and a reason to call the bout bought. He
 *   wants {name}, who was in the courtyard, to say what was seen.
 * - **Lost**, either arm: `sequel.courtyard.the_second_bout`. The disarmed duelist
 *   will not let the judgment stand. She means to fight again with no arbiter, and
 *   asks {name} to stand second.
 *
 * **Seed-only** (`drawable: false`), planted with `inheritContext`, so the two
 * duelists who come back are the two the player watched. Each declares the planter's
 * cast keys and specs, so a duelist who died in between is replaced by someone of the
 * same role rather than printed blank. Both fire where the mortal stands, so the
 * visitors have travelled and the prose never names the place. The prose uses no
 * pronoun for `{name}`, who can be anyone.
 *
 * Text inside an effect (a chronicle line, a mark's label) is stored unfilled, so it
 * names nobody by token.
 */

import type { UnifiedActionTemplate } from '../../types/unifiedAction';
import type { EncounterSupportActorSpec } from '../../types/encounter';

export const GARRISON_LEDGER_ID = 'sequel.courtyard.the_garrison_ledger';
export const SECOND_BOUT_ID = 'sequel.courtyard.the_second_bout';

/** Saying what was seen in the courtyard without calling it a miracle or a fraud. */
const LEDGER_DIFFICULTY = 0.5;
/** Keeping a bout with no arbiter a duel and not a killing. */
const SECOND_BOUT_DIFFICULTY = 0.55;

/** From the duel to the visit: inside the same year, while the player remembers the two. */
const LEDGER_DELAY_TICKS = 60;
const SECOND_BOUT_DELAY_TICKS = 45;
/** How strongly a kept promise is preferred when several seeds are due. */
const COURTYARD_PROMISE_PRIORITY = 0.9;

/** How much a won or lost visit moves the visitor's regard for the mortal. */
const VISITOR_TRUST_GAIN = 0.15;
const VISITOR_TRUST_LOSS = -0.2;
/** How far the duelist's standing moves on the sequel's outcome. */
const DUELIST_STANDING_SHIFT = 0.1;
/** How heavily a mark from these scenes weighs when a later scene looks for it. */
const COURTYARD_MARK_SEVERITY = 0.45;

// ─── Cast: the duel's own keys, so inherited bindings line up ─────────────────

const vaera: EncounterSupportActorSpec = {
  kind: 'actor', key: 'vaera', delivery: 'lazy-materialize-on-trigger', persistence: 'must-persist',
  reuseNpcRoles: ['soldier', 'guard', 'champion'], supportRole: 'challenged_duelist', spawnNpcRole: 'soldier', spawnName: 'Vaera Olt',
};
const challenger: EncounterSupportActorSpec = {
  kind: 'actor', key: 'challenger', delivery: 'lazy-materialize-on-trigger', persistence: 'must-persist',
  reuseNpcRoles: ['mercenary', 'soldier', 'duelist'], supportRole: 'challenger', spawnNpcRole: 'mercenary', spawnName: 'Breck Thornise',
};

// ─── Seeds ────────────────────────────────────────────────────────────────────

/** The duel won on skill: the beaten challenger comes back with a ledger. */
export const SEED_GARRISON_LEDGER = {
  kind: 'encounter_seed',
  templateId: GARRISON_LEDGER_ID,
  targetAgentId: '$actor',
  delayTicks: LEDGER_DELAY_TICKS,
  priority: COURTYARD_PROMISE_PRIORITY,
  inheritContext: true,
  seedLabel: 'The man who lost the courtyard duel has been telling everyone it was not won by skill, and now he has a ledger.',
} as const;

/** The duel lost: the disarmed duelist wants to fight again, with no arbiter. */
export const SEED_SECOND_BOUT = {
  kind: 'encounter_seed',
  templateId: SECOND_BOUT_ID,
  targetAgentId: '$actor',
  delayTicks: SECOND_BOUT_DELAY_TICKS,
  priority: COURTYARD_PROMISE_PRIORITY,
  inheritContext: true,
  seedLabel: 'The duelist who lost in the courtyard has asked for a second bout at dawn, with no arbiter, and needs a second.',
} as const;

// ─── The garrison ledger ──────────────────────────────────────────────────────

export const THE_GARRISON_LEDGER: UnifiedActionTemplate = {
  id: GARRISON_LEDGER_ID,
  stakes: {
    goal: 'say plainly what was seen in the courtyard',
    risk: 'see the duel called bought, and the accusation open again',
    won: 'said what was seen, and the bout stood',
    lost: 'let the bout be called bought',
  },
  drawable: false,
  aboutElsewhere: true,
  name: 'The Garrison Ledger',
  description: '{cast:challenger}, beaten in the courtyard duel, has a garrison clerk\'s ledger and a story about how he lost. He wants {name}, who was there, to say what was seen.',
  rarityTier: 2,
  intrinsicTier: 'shaping',
  reach: 'eye',
  crudType: 'read',
  scale: 'local',
  apCost: 1,
  actorAffinities: ['individual'],
  motivations: ['honesty_cunning', 'courage_prudence'],
  supportBundle: [challenger, vaera],
  steps: [
    {
      reach: 'eye',
      duration: { min: 1, max: 2 },
      difficulty: LEDGER_DIFFICULTY,
      failBehavior: 'fail_action',
      onSuccess: [],
      onFailure: [],
      purposeLine: 'Say what was seen',
      narrativeTemplate:
        '{cast:challenger} puts a ledger on the table and opens it at a page he has clearly opened many times. ' +
        'The garrison clerk who stood by the north wall wrote down every pass of the bout. In the last exchange she wrote one word and then crossed it out. He cannot read what it was. He is sure it was not "skill". ' +
        'He has told the story in every tavern since. Some laugh. More of them listen than he expected. ' +
        'He says {cast:vaera} has stopped coming to the garrison yard, which he takes as proof. ' +
        '{name} was in the courtyard that day. He wants {name} to stand before the arbiter and say what was seen.',
      successAfterimage:
        '{name} told it as it was: a better fighter beat a bigger one, and something steadied her hand that nobody in the courtyard could name. {cast:challenger} closed the ledger.',
      failureAfterimage:
        '{name} said too little, and then too much. {cast:challenger} heard the part about something steadying her hand, and wrote it in the margin.',
      successAtCostAfterimage:
        '{cast:challenger} closed the ledger, and asked {name} who else had been watching that day. {name} did not answer quickly enough.',
      criticalSuccessAfterimage:
        '{name} told it so plainly that {cast:challenger} laughed at himself, for the first time since the courtyard.',
      criticalFailureAfterimage:
        '{name} said a god had been in the courtyard. {cast:challenger} wrote it down word for word, and thanked {name} for it.',
      deal: { count: 3, tags: ['insight', 'social'] },
      nudges: [
        {
          id: 'ledger.read_the_crossing_out',
          name: 'The Crossed-Out Word',
          sphere: 'mind',
          essenceCost: 1,
          forecastDelta: 0.08,
          imageTag: 'generic.focus',
          effectLine: 'Let {name} see the word the clerk crossed out. It was "beautiful", and she was embarrassed to have written it.',
          bandProse: {
            success: 'The word was "beautiful". {cast:challenger} read it twice and stopped arguing.',
            failure: 'The word was "beautiful", and {cast:challenger} said a clerk does not cross out the truth.',
          },
        },
        {
          id: 'ledger.the_fourth_pass',
          name: 'The Fourth Pass',
          sphere: 'force',
          essenceCost: 2,
          forecastDelta: 0.12,
          imageTag: 'generic.oath',
          effectLine: 'Bring back his own footwork in the fourth pass. He set up a disarm he did not have the speed to finish, and he knows it.',
          bandProse: {
            success: 'He remembered his own feet, and looked at the table instead of at {name}.',
            failure: 'He remembered it, and said that was exactly when it stopped being a fair fight.',
          },
        },
      ],
      successMetadata: {
        effects: [
          { kind: 'bond_change', withAgentId: '$cast:challenger', sentimentDelta: VISITOR_TRUST_GAIN, trustDelta: VISITOR_TRUST_GAIN },
          { kind: 'reputation_with', targetAgentId: '$cast:vaera', delta: DUELIST_STANDING_SHIFT },
          {
            kind: 'recent_event', eventType: 'ripple_consequence',
            message: 'The man who lost the courtyard duel has stopped telling the story in taverns. He was seen back in the garrison yard, practising his footwork.',
            significance: 0.55,
          },
        ],
      },
      failureMetadata: {
        effects: [
          { kind: 'bond_change', withAgentId: '$cast:challenger', sentimentDelta: VISITOR_TRUST_LOSS, trustDelta: VISITOR_TRUST_LOSS },
          { kind: 'reputation_with', targetAgentId: '$cast:vaera', delta: -DUELIST_STANDING_SHIFT },
          {
            kind: 'hidden_mark', category: 'reputation_note', severity: COURTYARD_MARK_SEVERITY,
            label: 'Said in front of the arbiter that something unseen steadied a duelist\'s hand',
            revealFamilies: ['iron', 'star', 'social'],
          },
          {
            kind: 'recent_event', eventType: 'ripple_consequence',
            message: 'The arbiter has reopened the accusation from the courtyard duel. A witness said the winning hand was steadied by something nobody could name.',
            significance: 0.6,
          },
        ],
      },
    },
  ],
  narrativeTemplates: {
    initiation: '{cast:challenger} has found {name} with a garrison ledger and a story about how he lost the courtyard duel.',
    success: '{name} said what was seen in the courtyard, and {cast:challenger} closed the ledger.',
    failure: '{name} let the courtyard duel be called bought, and the accusation against {cast:vaera} is open again.',
  },
  aftermathConfig: {
    branchOnStep: 0,
    variants: {},
    fallback: {
      byOutcome: {
        failure: {
          overview:
            'The arbiter read the ledger and the margin note together, and said a bout decided by something nobody could name was not a finding he could sign. ' +
            'The accusation against {cast:vaera} is open again. {cast:challenger} has what he wanted and does not look pleased with it. ' +
            '{cast:vaera} has not been seen in the garrison yard since. People say she is practising somewhere with no audience.',
          changes: [
            {
              id: 'ledger_lost_reopened',
              kind: 'shell_state',
              title: '{cast:vaera}',
              detail: 'The accusation she beat in the courtyard is open again, because of what {name} said.',
              polarity: 'loss',
              concepts: [{ text: 'open again', entityId: '$cast:vaera', visualKind: 'agent' }],
            },
            {
              id: 'ledger_lost_whisper',
              kind: 'shell_state',
              title: 'Talk of an unseen hand',
              detail: 'The garrison is telling a story about a duel won by something nobody could name, and about who said so.',
              polarity: 'mixed',
              concepts: [{ text: 'who said so', tooltipId: 'ui.hidden_mark' }],
            },
          ],
        },
      },
      overview:
        '{cast:challenger} gave the ledger back to the garrison clerk and told her the word she crossed out was a good one. ' +
        'He has not stopped hating the loss. He has stopped calling it a theft, which in a garrison town is most of the way to an apology. ' +
        '{cast:vaera} was back in the yard the next week.',
      changes: [
        {
          id: 'ledger_won_challenger',
          kind: 'shell_state',
          title: '{cast:challenger}',
          detail: 'Still beaten, and no longer saying he was cheated. He trusts {name} more than he did.',
          polarity: 'gain',
          concepts: [{ text: 'trusts', entityId: '$cast:challenger', visualKind: 'agent' }],
        },
        {
          id: 'ledger_won_vaera',
          kind: 'shell_state',
          title: '{cast:vaera}',
          detail: 'The bout she won stands. Her standing in the garrison has risen.',
          polarity: 'gain',
          concepts: [{ text: 'standing', entityId: '$cast:vaera', visualKind: 'agent' }],
        },
      ],
    },
  },
};

// ─── The second bout ──────────────────────────────────────────────────────────

export const THE_SECOND_BOUT: UnifiedActionTemplate = {
  id: SECOND_BOUT_ID,
  stakes: {
    goal: 'keep a bout with no arbiter a duel and not a killing',
    risk: 'see the second bout end in blood',
    won: 'kept the second bout a duel',
    lost: 'saw the second bout end in blood',
  },
  drawable: false,
  aboutElsewhere: true,
  name: 'The Second Bout',
  description: '{cast:vaera}, judged in the courtyard on a clean disarm, will fight {cast:challenger} again at dawn with no arbiter. She has asked {name} to stand second.',
  rarityTier: 2,
  intrinsicTier: 'shaping',
  reach: 'iron',
  crudType: 'update',
  scale: 'local',
  apCost: 1,
  actorAffinities: ['individual'],
  motivations: ['mercy_ruthlessness', 'courage_prudence'],
  supportBundle: [vaera, challenger],
  steps: [
    {
      reach: 'iron',
      duration: { min: 1, max: 2 },
      difficulty: SECOND_BOUT_DIFFICULTY,
      failBehavior: 'fail_action',
      onSuccess: [],
      onFailure: [],
      purposeLine: 'Keep it a duel',
      narrativeTemplate:
        'It is barely light. There is no swept courtyard this time, only a field behind a tannery and the smell that comes with it. ' +
        '{cast:vaera} has been practising alone since the judgment. She is faster than she was. ' +
        '{cast:challenger} came, which surprised everyone, and brought two friends, which surprised nobody. ' +
        'Without an arbiter there is no white sash and no clean disarm, only the point where one of them stops. ' +
        '{name} is her second. A second\'s job is to say when it is over, and to be listened to.',
      successAfterimage:
        '{name} called it at first blood, loud enough for the tannery. {cast:challenger} lowered his blade. His friends looked relieved.',
      failureAfterimage:
        '{name} called it, and nobody heard, or nobody wanted to. It went past first blood.',
      successAtCostAfterimage:
        '{name} called it at first blood, and stepped between them to make it stick. One of the friends took that badly.',
      criticalSuccessAfterimage:
        '{name} called it before either of them bled, and both of them were glad of the excuse.',
      criticalFailureAfterimage:
        '{name} called it, and one of the friends drew too. After that it was not a duel.',
      deal: { count: 3, tags: ['might', 'peril'] },
      nudges: [
        {
          id: 'second_bout.call_first_blood',
          name: "The Arbiter's Voice",
          sphere: 'order',
          essenceCost: 1,
          forecastDelta: 0.08,
          imageTag: 'generic.oath',
          effectLine: 'Give {name}\'s voice the arbiter\'s weight for one word. Even without a sash, people stop when a fight is called.',
          bandProse: {
            success: 'The word carried across the field, and both blades came down.',
            failure: 'The word carried, and {cast:challenger}\'s friends shouted over it.',
          },
        },
        {
          id: 'second_bout.her_own_terms',
          name: 'What She Came for',
          sphere: 'spirit',
          essenceCost: 2,
          forecastDelta: 0.12,
          imageTag: 'generic.mercy',
          effectLine: 'Remind {cast:vaera} what she came here for. Not his blood. Her name.',
          bandProse: {
            success: '{cast:vaera} disarmed him the way he had disarmed her, and stepped back.',
            failure: '{cast:vaera} remembered, and it made her angrier, not calmer.',
          },
        },
      ],
      successMetadata: {
        effects: [
          { kind: 'bond_change', withAgentId: '$cast:vaera', sentimentDelta: VISITOR_TRUST_GAIN, trustDelta: VISITOR_TRUST_GAIN },
          { kind: 'reputation_with', targetAgentId: '$cast:vaera', delta: DUELIST_STANDING_SHIFT },
          {
            kind: 'recent_event', eventType: 'ripple_consequence',
            message: 'The duelist judged in the courtyard disarmed her accuser behind the tannery at dawn and let him walk away. The garrison talks of little else.',
            significance: 0.6,
          },
        ],
      },
      failureMetadata: {
        effects: [
          { kind: 'bond_change', withAgentId: '$cast:vaera', sentimentDelta: VISITOR_TRUST_LOSS, trustDelta: VISITOR_TRUST_LOSS },
          { kind: 'reputation_with', targetAgentId: '$cast:vaera', delta: -DUELIST_STANDING_SHIFT },
          {
            kind: 'hidden_mark', category: 'concealed_action', severity: COURTYARD_MARK_SEVERITY,
            label: 'Stood second at a dawn bout with no arbiter that ended past first blood',
            revealFamilies: ['iron', 'shadow.retribution'],
          },
          {
            kind: 'recent_event', eventType: 'ripple_consequence',
            message: 'A bout behind the tannery went past first blood. The garrison is asking who stood second, and why nobody stopped it.',
            significance: 0.65,
          },
        ],
      },
    },
  ],
  narrativeTemplates: {
    initiation: '{cast:vaera} will fight {cast:challenger} again at dawn with no arbiter, and has asked {name} to stand second.',
    success: '{name} kept the second bout a duel, and {cast:vaera} walked away with her name.',
    failure: 'The second bout went past first blood, and {name} was standing second.',
  },
  aftermathConfig: {
    branchOnStep: 0,
    variants: {},
    fallback: {
      byOutcome: {
        failure: {
          overview:
            'It ended when {cast:challenger} could not lift his arm, which was too late. He will live, and he will not hold a sword properly again. ' +
            '{cast:vaera} cleaned her blade on the grass and left the town before the garrison was awake. ' +
            'His two friends know exactly who stood second, and they have stopped talking about the courtyard. They talk about {name} now.',
          changes: [
            {
              id: 'second_bout_lost_vaera',
              kind: 'shell_state',
              title: '{cast:vaera}',
              detail: 'Won the bout she wanted and lost the town. Gone before the garrison woke.',
              polarity: 'loss',
              concepts: [{ text: 'lost the town', entityId: '$cast:vaera', visualKind: 'agent' }],
            },
            {
              id: 'second_bout_lost_friends',
              kind: 'shell_state',
              title: 'Two friends who saw it',
              detail: '{cast:challenger}\'s friends know who stood second. What they say about {name} now is not kind.',
              polarity: 'loss',
              concepts: [{ text: 'who stood second', tooltipId: 'ui.hidden_mark' }],
            },
          ],
        },
      },
      overview:
        '{cast:challenger} picked up his sword and held it out hilt first, which nobody had expected, least of all him. ' +
        'The accusation from the courtyard still stands on the arbiter\'s page. Nobody in the garrison believes it any more. ' +
        '{cast:vaera} is back in the yard, teaching the young ones to fight bigger people.',
      changes: [
        {
          id: 'second_bout_won_vaera',
          kind: 'shell_state',
          title: '{cast:vaera}',
          detail: 'Her name is her own again, whatever the arbiter wrote. She owes {name} for the word at first blood.',
          polarity: 'gain',
          concepts: [{ text: 'owes', entityId: '$cast:vaera', visualKind: 'agent' }],
        },
        {
          id: 'second_bout_won_challenger',
          kind: 'shell_state',
          title: '{cast:challenger}',
          detail: 'Disarmed and let go, in front of his friends. He has dropped the accusation in everything but writing.',
          polarity: 'mixed',
          concepts: [{ text: 'dropped the accusation', entityId: '$cast:challenger', visualKind: 'agent' }],
        },
      ],
    },
  },
};

export const COURTYARD_SEQUELS: readonly UnifiedActionTemplate[] = [THE_GARRISON_LEDGER, THE_SECOND_BOUT];
