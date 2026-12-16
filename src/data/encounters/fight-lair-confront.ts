/**
 * `fight.lair.confront` — "The Beast in Its Den", the first standalone fight
 * template (THR-1543, plan doc `Docs/plans/2026-09-23-fight-block.md` § Content
 * pillar).
 *
 * **Spawn-only.** No `locationSubtypes` and no cache registration, so the draw
 * pipeline never offers it. It arrives through plan doc 3's lair trigger, plan doc
 * 6's hunt (by query — the `#lair_confront` tag, THR-1560: `actorAffinities` is declared because `eligibleAt` drops a
 * template without it), and the `spawnFight` debug lever.
 *
 * The opponent is the action's target (the block carries no `opponentRef`). The
 * opening line is the **nerve step's prose**, not a separate step: `advanceStep`
 * ends an action on any critical failure, so a non-fight opening step would abort
 * about one fight in a hundred before `fightState` exists.
 *
 * The aftermath keys on the fight's result memory at `fightResultIndex(steps)` —
 * one short line per result. The fight's consequence chips are plan doc 4's.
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

export const FIGHT_LAIR_CONFRONT_ID = 'fight.lair.confront';

const STEPS = fightBlock({
  // Fights inherit the hand (charter rule 7): an attended fight deals the god's
  // own cards into every exchange, scored for a scene of strength and danger.
  deal: { count: 4, tags: ['might', 'peril'] },
  nerve: {
    // THR-1545: the family-keyed opening. `{target:family}` names what kind of creature
    // waits inside (the family's card line), and the whole sentence drops out for a
    // target that is not a monster.
    narrativeTemplate:
      '{name} stands at the mouth of the den near {location}. Inside, {target} has heard them, '
      + 'and is waiting.{?target_has_family} It is {target:family}.{/target_has_family}',
    purposeLine: 'Stand your ground',
  },
  clashes: [
    { narrativeTemplate: '{target} comes out of the dark, and the first exchange begins.', purposeLine: 'Land a blow' },
    { narrativeTemplate: 'Both of them are bleeding now. {name} closes again.', purposeLine: 'Land a blow' },
    { narrativeTemplate: 'One of them has to give. {name} goes in for the last exchange.', purposeLine: 'Land a blow' },
  ],
});

/** One short line per fight result (plan doc § Content pillar). */
const RESULT_LINES: Readonly<Record<FightResult, string>> = {
  overcome: '{name} overcame {target} in its den. Whatever lived there is broken.',
  driven_off: '{target} fled its den with {name}\'s marks on it. It will not come back soon.',
  bargained: '{name} and {target} came to terms in the dark. Neither will say what was agreed.',
  broke_off: 'The fight ended with neither side beaten. {target} still holds its den.',
  yielded: '{name} gave ground and backed out of the den. {target} let them go.',
  routed: '{name} broke and ran from {target}\'s den.',
  struck_down: '{target} struck {name} down in the mouth of its den.',
};

/**
 * What a lost fight at the den leaves (2026-12-16): the beast learns, the country
 * hears, and the mortal carries it. See `fightLosses.ts`.
 */
const LOSSES: FightLossEndings = {
  yielded: {
    overview:
      '{name} gave ground and backed out of the den, and {target} let them go. '
      + 'It followed as far as the mouth of the den and stood there in daylight to watch them down the path. '
      + 'It had never come out by day before.',
    changes: [{
      id: 'lair_lost_yielded_bolder',
      kind: 'shell_state',
      title: 'It comes out by day now',
      detail: '{target} watched {name} back away and learned something from it. People near {location} will meet it on the paths.',
      polarity: 'loss',
      concepts: [{ text: 'learned something', tooltipId: 'ui.knowledge' }],
    }],
    effects: [
      {
        kind: 'recent_event', eventType: 'ripple_consequence', significance: FIGHT_LOSS_WORD_SIGNIFICANCE,
        message: 'Herders have seen the beast from the den out in daylight. They take their flocks the long way round now.',
      },
      {
        kind: 'plant_compulsion', targetAgentId: '$actor',
        encounterBias: { duel: FIGHT_LOSS_URGE_TOWARD },
        durationTicks: FIGHT_LOSS_URGE_TICKS,
        narrativeHook: 'Backed out of a beast\'s den once, and means to go back in.',
      },
      {
        kind: 'hidden_mark', category: 'reputation_note', severity: FIGHT_LOSS_MARK_SEVERITY,
        label: 'Backed out of a beast\'s den, and was let go',
        revealFamilies: ['monster', 'iron'],
      },
    ],
  },
  routed: {
    overview:
      '{name} broke and ran from {target}\'s den, and did not stop until the trees thinned. '
      + 'It did not give chase. It did not need to. '
      + 'By evening everyone in {location} had heard about the hunter who came down the hill running.',
    changes: [{
      id: 'lair_lost_routed_seen',
      kind: 'shell_state',
      title: 'Seen running',
      detail: 'Word of the run down the hill has reached {location}, and {name}\'s standing there has fallen.',
      polarity: 'loss',
      concepts: [{ text: 'standing', tooltipId: 'ui.standing' }],
    }],
    effects: [
      { kind: 'reputation_tally', key: 'iron.negative', delta: 1 },
      {
        kind: 'plant_compulsion', targetAgentId: '$actor',
        encounterBias: { duel: FIGHT_LOSS_URGE_AWAY, explore: -FIGHT_LOSS_URGE_SLIGHT },
        durationTicks: FIGHT_LOSS_URGE_TICKS,
        narrativeHook: 'Ran from a beast\'s den, and has kept clear of fights and wild places since.',
      },
      {
        kind: 'recent_event', eventType: 'ripple_consequence', significance: FIGHT_LOSS_WORD_SIGNIFICANCE,
        message: 'A hunter came down from a beast\'s den at a run, and the den behind them is still held.',
      },
    ],
  },
  struck_down: {
    overview:
      '{target} struck {name} down in the mouth of its den. '
      + 'Whoever found them carried them back the long way, past trees the beast had marked. '
      + 'The den near {location} has a name now, and people say it quietly.',
    changes: [{
      id: 'lair_lost_struck_named',
      kind: 'shell_state',
      title: 'A den with a name',
      detail: '{target} struck down a hunter, and the country near {location} knows it. The next to go in will go in afraid.',
      polarity: 'loss',
      concepts: [{ text: 'knows it', tooltipId: 'ui.knowledge' }],
    }],
    effects: [
      {
        kind: 'hidden_mark', targetAgentId: '$target', category: 'reputation_note', severity: FIGHT_LOSS_MARK_SEVERITY,
        label: 'Struck down a hunter at the mouth of its den, and the country knows it',
        revealFamilies: ['monster', 'iron'],
      },
      {
        kind: 'recent_event', eventType: 'ripple_consequence', significance: FIGHT_LOSS_GRAVE_SIGNIFICANCE,
        message: 'A hunter was struck down at the mouth of a beast\'s den. People nearby say the den\'s name quietly now.',
      },
    ],
  },
};

export const FIGHT_LAIR_CONFRONT: UnifiedActionTemplate = {
  id: FIGHT_LAIR_CONFRONT_ID,
  stakes: {
    goal: 'face the beast in its den',
    risk: 'be struck down at the mouth of the den',
    won: 'overcame the beast in its den',
    lost: 'came out of the den beaten',
    // critical_failure is `routed` or `struck_down` (FIGHT_RESULT_ACTION_OUTCOME): this holds for both.
    lostBadly: 'came out of the den broken',
  },
  name: 'The Beast in Its Den',
  description: '{name} goes into the den to face {target}.',
  rarityTier: 3,
  intrinsicTier: 'story_beat',
  reach: 'iron',
  crudType: 'delete',
  scale: 'regional',
  apCost: 1,
  actorAffinities: ['individual'],
  // THR-1560 — the hunt's kept branch finds the confront by this tag, and this is its
  // one bearer (the runtime-reader rule: `cell.destroy.monster`'s meeting query reads it).
  tags: ['#lair_confront'],
  sphereAffinity: 'matter',
  motivations: ENCOUNTER_TYPE_MOTIVATIONS.duel,
  steps: STEPS,
  narrativeTemplates: {
    initiation: '{name} goes into the den near {location} to face {target}.',
    success: '{name} came out of the den the winner.',
    failure: '{name} came out of the den beaten.',
  },
  aftermathConfig: {
    branchOnStep: fightResultIndex(STEPS),
    variants: fightResultVariants(RESULT_LINES, LOSSES),
    fallback: fightFallback('The fight in the den near {location} is over.', LOSSES),
  },
};
