/**
 * `fight.duel.grudge` — "Old Blood", the systemic duel (THR-1556, duels plan doc
 * `Docs/plans/2026-09-23-mortal-duels.md` § Content pillar).
 *
 * An **agent-mode** fight block alone: both sides are mortals and both roll (plan
 * doc §1–4). The opponent is the action's target (the block carries no
 * `opponentRef`).
 *
 * **Spawn-only.** No `locationSubtypes` and no cache registration, so the draw
 * pipeline never offers it. It arrives through plan doc 5's grudge trigger (E3,
 * colocation), and the `spawnDuel` debug lever and CLI `spawn duel`.
 *
 * The opening line is the **nerve step's prose**, not a step of its own: a
 * separate non-fight step can roll a critical failure, which `advanceStep` turns
 * into the action's end, so about one duel in a hundred would abort before
 * `fightState` exists and fall into no calibration class.
 *
 * Why the opening does not name the grudge's cause: enrichment has no grudge-clause
 * token, and the cause is already named where it lives — the sheet's Blood section
 * and the chronicle line. The faces (spared, slain, mauled) reach the player
 * through plan doc 1's chronicle lines and plan doc 4's chips, keyed on
 * `fightState.ending` / `opponentEnding`; this aftermath keys only on the result.
 */

import type { UnifiedActionTemplate } from '../../types/unifiedAction';
import type { FightResult } from '../../types/fight';
import { ENCOUNTER_TYPE_MOTIVATIONS } from '../../types/encounter';
import { fightBlock, fightResultIndex } from '../fights/fightBlock';
import {
  FIGHT_LOSS_GRAVE_SIGNIFICANCE, FIGHT_LOSS_MARK_SEVERITY, FIGHT_LOSS_URGE_AWAY, FIGHT_LOSS_URGE_SLIGHT,
  FIGHT_LOSS_URGE_TICKS, FIGHT_LOSS_URGE_TOWARD, FIGHT_LOSS_WORD_SIGNIFICANCE,
  fightFallback, fightResultVariants,
} from '../fights/fightLosses';
import type { FightLossEndings } from '../fights/fightLosses';

export const FIGHT_DUEL_GRUDGE_ID = 'fight.duel.grudge';

const STEPS = fightBlock({
  mode: 'agent',
  // Fights inherit the hand (charter rule 7): an attended duel deals the god's own
  // cards to the god's own mortal, who is always the duel's actor.
  deal: { count: 4, tags: ['might', 'peril'] },
  nerve: {
    narrativeTemplate: '{name} sees {target} across the square, and the old wound opens.',
    purposeLine: 'Stand your ground',
  },
  clashes: [
    { narrativeTemplate: 'Neither of them walks away. The first exchange begins.', purposeLine: 'Land a blow' },
    { narrativeTemplate: 'Both of them are bleeding now. {name} goes at {target} again.', purposeLine: 'Land a blow' },
    { narrativeTemplate: 'One of them has to give. {name} goes in for the last exchange.', purposeLine: 'Land a blow' },
  ],
});

/**
 * One short line per fight result, read from the actor's side (plan doc §3's
 * matrix). `bargained` and `driven_off` are NPC-mode results a duel never reaches;
 * they carry a line so every result key resolves.
 */
const RESULT_LINES: Readonly<Record<FightResult, string>> = {
  overcome: '{name} beat {target}. The old wound between them is paid for, for now.',
  struck_down: '{target} cut {name} down. The feud has a new wound to remember.',
  yielded: '{name} gave way to {target}, in front of everyone who saw.',
  routed: '{name} ran from {target}. Nobody who saw it will forget.',
  broke_off: 'The fight ended with neither of them beaten. The feud is not over.',
  bargained: '{name} and {target} came to terms. Neither will say what was agreed.',
  driven_off: '{target} backed away from {name}, and did not come back.',
};

/**
 * What a lost grudge duel leaves (2026-12-16): the square remembers, and the feud
 * moves on rather than ending. See `fightLosses.ts`.
 */
const LOSSES: FightLossEndings = {
  yielded: {
    overview:
      '{name} gave way to {target}, in front of everyone who saw. '
      + '{target} did not strike the last blow, and made sure the square saw that too. '
      + 'The feud is not settled. It has changed hands.',
    changes: [{
      id: 'grudge_lost_yielded_spared',
      kind: 'shell_state',
      title: 'Spared in front of the square',
      detail: '{target} let {name} live where everyone could see it. {name}\'s standing has fallen, and {name} will not be able to leave it there.',
      polarity: 'loss',
      concepts: [{ text: 'standing', tooltipId: 'ui.standing' }],
    }],
    effects: [
      { kind: 'reputation_tally', key: 'iron.negative', delta: 1 },
      {
        kind: 'plant_compulsion', targetAgentId: '$actor',
        encounterBias: { duel: FIGHT_LOSS_URGE_TOWARD },
        durationTicks: FIGHT_LOSS_URGE_TICKS,
        narrativeHook: 'Was spared by an old enemy in front of the square, and cannot leave it there.',
      },
      {
        kind: 'recent_event', eventType: 'ripple_consequence', significance: FIGHT_LOSS_WORD_SIGNIFICANCE,
        message: 'An old feud came to blades in the square, and the one who lost was let walk away. The square has not stopped talking.',
      },
    ],
  },
  routed: {
    overview:
      '{name} ran from {target}, and the square watched them go. '
      + '{target} let the story do the rest. '
      + 'By nightfall it had three versions, and {name} came off worst in all of them.',
    changes: [{
      id: 'grudge_lost_routed_story',
      kind: 'shell_state',
      title: 'Three versions of the story',
      detail: 'The square is telling how {name} ran from {target}, and {name}\'s standing there has fallen.',
      polarity: 'loss',
      concepts: [{ text: 'standing', tooltipId: 'ui.standing' }],
    }],
    effects: [
      { kind: 'reputation_tally', key: 'iron.negative', delta: 1 },
      {
        kind: 'plant_compulsion', targetAgentId: '$actor',
        encounterBias: { duel: FIGHT_LOSS_URGE_AWAY, lead: -FIGHT_LOSS_URGE_SLIGHT },
        durationTicks: FIGHT_LOSS_URGE_TICKS,
        narrativeHook: 'Ran from an old enemy in front of the square, and has kept out of sight since.',
      },
      {
        kind: 'recent_event', eventType: 'ripple_consequence', significance: FIGHT_LOSS_WORD_SIGNIFICANCE,
        message: 'An old feud came to blades in the square, and one of them ran. Everyone there has a version of it.',
      },
    ],
  },
  struck_down: {
    overview:
      '{target} cut {name} down in the square. Nobody stepped in. It was their quarrel, and everyone knew it. '
      + 'But the people who knew {name} saw it done, and now the quarrel is theirs.',
    changes: [{
      id: 'grudge_lost_struck_passed_on',
      kind: 'shell_state',
      title: 'A quarrel passed on',
      detail: 'The people who stood with {name} saw {target} do it. {target} has new enemies near {location}.',
      polarity: 'loss',
      concepts: [{ text: 'new enemies', tooltipId: 'ui.reputation_with' }],
    }],
    effects: [
      {
        kind: 'hidden_mark', targetAgentId: '$target', category: 'reputation_note', severity: FIGHT_LOSS_MARK_SEVERITY,
        label: 'Cut down an old enemy in the square, and the dead one\'s people remember',
        revealFamilies: ['iron', 'shadow.retribution'],
      },
      {
        kind: 'recent_event', eventType: 'ripple_consequence', significance: FIGHT_LOSS_GRAVE_SIGNIFICANCE,
        message: 'An old feud ended in blood in the square. The dead had friends, and the friends were watching.',
      },
    ],
  },
};

export const FIGHT_DUEL_GRUDGE: UnifiedActionTemplate = {
  id: FIGHT_DUEL_GRUDGE_ID,
  stakes: {
    goal: 'settle an old grudge with blades',
    risk: 'be cut down by an old enemy in the square',
    won: 'beat an old enemy in front of the square',
    lost: 'was beaten by an old enemy in the square',
    lostBadly: 'was broken by an old enemy in front of the square',
  },
  name: 'Old Blood',
  description: '{name} and {target} settle an old grudge with blades.',
  rarityTier: 3,
  intrinsicTier: 'story_beat',
  reach: 'iron',
  crudType: 'delete',
  scale: 'local',
  apCost: 1,
  actorAffinities: ['individual'],
  sphereAffinity: 'matter',
  motivations: ENCOUNTER_TYPE_MOTIVATIONS.duel,
  steps: STEPS,
  narrativeTemplates: {
    initiation: '{name} sees {target} across the square near {location}, and the old wound opens.',
    // THR-1741: read from the actor's side, like RESULT_LINES and the stakes —
    // success is {name} winning. These two lines were swapped until then.
    success: '{name} walked away from the fight the winner, and {target} did not.',
    failure: '{name} walked away from the fight beaten, and {target} saw it done.',
  },
  aftermathConfig: {
    branchOnStep: fightResultIndex(STEPS),
    variants: fightResultVariants(RESULT_LINES, LOSSES),
    fallback: fightFallback('The fight between {name} and {target} near {location} is over.', LOSSES),
  },
};
