/**
 * `fight.duel.bounty` and `fight.duel.bounty_defence` — a bounty collected in a duel
 * (THR-2072, plan doc `Docs/plans/2026-10-26-thr-2072-bounty-collected-in-a-duel.md`
 * § Encounter templates).
 *
 * The same agent-mode fight block as `fight.duel.grudge` ("Old Blood"), with its own
 * lines. Both are **spawn-only**: no `locationSubtypes`, no cache registration. They
 * arrive through the bounty licence in `grudgeDuelTrigger.ts` and the CLI
 * `spawn duel <hunter> --with <target> --bounty`.
 *
 * - `fight.duel.bounty` — the hunter is the actor (the usual case).
 * - `fight.duel.bounty_defence` — the hunted is the actor, used only when the hunted is
 *   threaded and the hunter is not: the god's hand reaches only the actor.
 *
 * No result line claims a collection its result cannot guarantee (a double knockout
 * collects nothing; a bounty can lapse mid-duel). From the hunter's
 * side a beaten target and a fled target both read `overcome`, and only the first
 * collects, so the hunter's `overcome` line does not say whether the price was paid —
 * the chronicle line (`BOUNTY_CHRONICLE_LINE`) or the escaped line says it.
 * `bargained` and `driven_off` are NPC-mode results a duel never reaches; they carry a
 * line so every key resolves.
 */

import type { ActionStep, UnifiedActionTemplate } from '../../types/unifiedAction';
import type { FightResult } from '../../types/fight';
import { ENCOUNTER_TYPE_MOTIVATIONS } from '../../types/encounter';
import { fightBlock, fightResultIndex } from '../fights/fightBlock';
import {
  FIGHT_LOSS_GRAVE_SIGNIFICANCE, FIGHT_LOSS_MARK_SEVERITY, FIGHT_LOSS_URGE_AWAY, FIGHT_LOSS_URGE_SLIGHT,
  FIGHT_LOSS_URGE_TICKS, FIGHT_LOSS_URGE_TOWARD, FIGHT_LOSS_WORD_SIGNIFICANCE,
  fightFallback, fightResultVariants,
} from '../fights/fightLosses';
import type { FightLossEndings } from '../fights/fightLosses';

export const FIGHT_DUEL_BOUNTY_ID = 'fight.duel.bounty';
export const FIGHT_DUEL_BOUNTY_DEFENCE_ID = 'fight.duel.bounty_defence';

/** The two bounty-duel template ids (the fight-end branch acts on these only). */
export const FIGHT_DUEL_BOUNTY_IDS: readonly string[] = [FIGHT_DUEL_BOUNTY_ID, FIGHT_DUEL_BOUNTY_DEFENCE_ID];

const CLASHES = [
  { narrativeTemplate: 'Neither of them walks away. The first exchange begins.', purposeLine: 'Land a blow' },
  { narrativeTemplate: 'Both of them are bleeding now. {name} goes at {target} again.', purposeLine: 'Land a blow' },
  { narrativeTemplate: 'One of them has to give. {name} goes in for the last exchange.', purposeLine: 'Land a blow' },
];

function bountySteps(nerve: string): ActionStep[] {
  return fightBlock({
    mode: 'agent',
    // Fights inherit the hand (charter rule 7), as the grudge duel does.
    deal: { count: 4, tags: ['might', 'peril'] },
    nerve: { narrativeTemplate: nerve, purposeLine: 'Stand your ground' },
    clashes: CLASHES,
  });
}

const HUNTER_STEPS = bountySteps(
  '{name} finds {target} near {location}. There is a price on that head, and {name} has come to collect it.',
);
const HUNTED_STEPS = bountySteps(
  '{target} has come for {name} near {location}, for the price on {name}\'s head.',
);

/** The hunter's side (actor = hunter). */
const HUNTER_RESULT_LINES: Readonly<Record<FightResult, string>> = {
  overcome: '{name} got the better of {target}.',
  struck_down: '{target} cut {name} down. The price on {target}\'s head still stands.',
  yielded: '{name} gave way to {target}. The price on {target}\'s head still stands.',
  routed: '{name} ran from {target}. The price on {target}\'s head still stands.',
  broke_off: 'Neither of them was beaten. The price on {target}\'s head still stands.',
  bargained: '{name} and {target} came to terms. The price still stands.',
  driven_off: '{target} backed away from {name}. The price still stands.',
};

/** The hunted's side (actor = hunted). */
const HUNTED_RESULT_LINES: Readonly<Record<FightResult, string>> = {
  overcome: '{name} beat {target} and sent the hunter away unpaid.',
  // Neither line says the price was paid: a double knockout also ends `struck_down` and
  // collects nothing, and a bounty can lapse mid-duel. The chronicle line says it when it is.
  struck_down: '{target} cut {name} down.',
  yielded: '{name} gave way to {target}.',
  routed: '{name} ran from {target}, and got away. The price on {name}\'s head still stands.',
  broke_off: 'Neither of them was beaten. The price on {name}\'s head still stands.',
  bargained: '{name} and {target} came to terms. The price still stands.',
  driven_off: '{target} backed away from {name}. The price still stands.',
};

/**
 * What a lost bounty duel leaves, from the hunter's side (2026-12-16). None claims the
 * price changed hands: a lost duel never collects. See `fightLosses.ts`.
 */
const HUNTER_LOSSES: FightLossEndings = {
  yielded: {
    overview:
      '{name} gave way to {target}, and the price on {target}\'s head still stands. '
      + 'Worse, {target} now knows the face of the one who came to collect it, and knows that face can be beaten.',
    changes: [{
      id: 'bounty_lost_yielded_known',
      kind: 'shell_state',
      title: 'Known to the hunted',
      detail: '{target} knows {name}\'s face now, and why {name} came. The next meeting will not be of {name}\'s choosing.',
      polarity: 'loss',
      concepts: [{ text: 'The next meeting', tooltipId: 'ui.knowledge' }],
    }],
    effects: [
      {
        kind: 'hidden_mark', category: 'reputation_note', severity: FIGHT_LOSS_MARK_SEVERITY,
        label: 'Came to collect a price on an old comrade\'s head and gave way; the hunted knows the hunter\'s face',
        revealFamilies: ['shadow.retribution', 'iron'],
      },
      {
        kind: 'plant_compulsion', targetAgentId: '$actor',
        encounterBias: { duel: FIGHT_LOSS_URGE_TOWARD },
        durationTicks: FIGHT_LOSS_URGE_TICKS,
        narrativeHook: 'Gave way to the one with a price on their head, and wants another try at it.',
      },
      {
        kind: 'recent_event', eventType: 'ripple_consequence', significance: FIGHT_LOSS_WORD_SIGNIFICANCE,
        message: 'A hunter came for a price and went away without it. The price still stands.',
      },
    ],
  },
  routed: {
    overview:
      '{name} ran from {target}, and the price on {target}\'s head still stands. '
      + 'Whoever posted it will hear who failed to collect. Hunters who run do not get offered the next name.',
    changes: [{
      id: 'bounty_lost_routed_posters',
      kind: 'shell_state',
      title: 'The ones who posted it will hear',
      detail: 'Word that {name} ran will reach whoever put up the price, and {name}\'s standing has fallen.',
      polarity: 'loss',
      concepts: [{ text: 'standing', tooltipId: 'ui.standing' }],
    }],
    effects: [
      { kind: 'reputation_tally', key: 'iron.negative', delta: 1 },
      {
        kind: 'plant_compulsion', targetAgentId: '$actor',
        encounterBias: { duel: FIGHT_LOSS_URGE_AWAY },
        durationTicks: FIGHT_LOSS_URGE_TICKS,
        narrativeHook: 'Ran from a price they came to collect, and has kept away from fights since.',
      },
      {
        kind: 'recent_event', eventType: 'ripple_consequence', significance: FIGHT_LOSS_WORD_SIGNIFICANCE,
        message: 'A hunter ran from the one they came to collect. The price still stands, and fewer will take it up.',
      },
    ],
  },
  struck_down: {
    overview:
      '{target} cut {name} down. The price on {target}\'s head still stands, '
      + 'and whoever takes it up next will know exactly what it cost the last one.',
    changes: [{
      id: 'bounty_lost_struck_cost',
      kind: 'shell_state',
      title: 'What the price cost',
      detail: 'A hunter fell trying to collect it. {target} is harder to hunt now, and knows it.',
      polarity: 'loss',
      concepts: [{ text: 'harder to hunt', tooltipId: 'ui.knowledge' }],
    }],
    effects: [
      {
        kind: 'hidden_mark', targetAgentId: '$target', category: 'reputation_note', severity: FIGHT_LOSS_MARK_SEVERITY,
        label: 'Cut down a hunter who came for the price on their head',
        revealFamilies: ['shadow.retribution', 'iron'],
      },
      {
        kind: 'recent_event', eventType: 'ripple_consequence', significance: FIGHT_LOSS_GRAVE_SIGNIFICANCE,
        message: 'A hunter was cut down by the one they came to collect. The price still stands.',
      },
    ],
  },
};

/**
 * The hunted's side. `yielded` and `struck_down` may have paid the price (the chronicle
 * line says when), so neither ending claims it either way.
 */
const HUNTED_LOSSES: FightLossEndings = {
  yielded: {
    overview:
      '{name} gave way to {target}. '
      + 'Whatever {target} came away with, {name} is alive to remember who took it, and which road they left by.',
    changes: [{
      id: 'hunted_lost_yielded_remembers',
      kind: 'shell_state',
      title: 'Alive, and remembering',
      detail: '{name} knows the hunter\'s face now. {target} has made an enemy who saw everything.',
      polarity: 'loss',
      concepts: [{ text: 'an enemy', tooltipId: 'ui.reputation_with' }],
    }],
    effects: [
      {
        kind: 'plant_compulsion', targetAgentId: '$actor',
        encounterBias: { duel: FIGHT_LOSS_URGE_TOWARD },
        durationTicks: FIGHT_LOSS_URGE_TICKS,
        narrativeHook: 'Was run down by a hunter, and thinks about the hunter more than is good for them.',
      },
      {
        kind: 'recent_event', eventType: 'ripple_consequence', significance: FIGHT_LOSS_WORD_SIGNIFICANCE,
        message: 'A hunter caught up with the one they were hunting, and the hunted gave way.',
      },
    ],
  },
  routed: {
    overview:
      '{name} ran from {target}, and got away. The price on {name}\'s head still stands. '
      + '{name} sleeps lighter now, and somewhere other than where they slept before.',
    changes: [{
      id: 'hunted_lost_routed_on_the_run',
      kind: 'shell_state',
      title: 'On the run',
      detail: 'The price on {name}\'s head still stands. {name} keeps off known roads and away from familiar faces.',
      polarity: 'loss',
      concepts: [{ text: 'known roads', tooltipId: 'ui.knowledge' }],
    }],
    effects: [
      {
        kind: 'plant_compulsion', targetAgentId: '$actor',
        encounterBias: { trade: -FIGHT_LOSS_URGE_SLIGHT, lead: -FIGHT_LOSS_URGE_SLIGHT, explore: FIGHT_LOSS_URGE_SLIGHT },
        durationTicks: FIGHT_LOSS_URGE_TICKS,
        narrativeHook: 'Ran from a hunter with a price to collect, and keeps moving since.',
      },
      {
        kind: 'recent_event', eventType: 'ripple_consequence', significance: FIGHT_LOSS_WORD_SIGNIFICANCE,
        message: 'Someone with a price on their head ran from the hunter and got away. The hunter is still asking.',
      },
    ],
  },
  struck_down: {
    overview:
      '{target} cut {name} down, and went away with what they came for. '
      + 'The people near {location} saw who did it, and they will know that face again.',
    changes: [{
      id: 'hunted_lost_struck_hunter_known',
      kind: 'shell_state',
      title: 'The hunter is known',
      detail: 'Those near {location} saw who came for {name}. {target} will not be welcome there again.',
      polarity: 'loss',
      concepts: [{ text: 'not be welcome', tooltipId: 'ui.reputation_with' }],
    }],
    effects: [
      {
        kind: 'hidden_mark', targetAgentId: '$target', category: 'reputation_note', severity: FIGHT_LOSS_MARK_SEVERITY,
        label: 'Ran down a mortal for the price on their head, in front of witnesses',
        revealFamilies: ['shadow.retribution', 'iron'],
      },
      {
        kind: 'recent_event', eventType: 'ripple_consequence', significance: FIGHT_LOSS_GRAVE_SIGNIFICANCE,
        message: 'A hunter cut down the one they came for, and was seen doing it.',
      },
    ],
  },
};

/** What both templates share with the grudge duel. */
const DUEL_SHAPE = {
  rarityTier: 3,
  intrinsicTier: 'story_beat',
  reach: 'iron',
  crudType: 'delete',
  scale: 'local',
  apCost: 1,
  actorAffinities: ['individual'],
  sphereAffinity: 'matter',
  motivations: ENCOUNTER_TYPE_MOTIVATIONS.duel,
} as const satisfies Partial<UnifiedActionTemplate>;

export const FIGHT_DUEL_BOUNTY: UnifiedActionTemplate = {
  ...DUEL_SHAPE,
  actorAffinities: [...DUEL_SHAPE.actorAffinities],
  motivations: [...DUEL_SHAPE.motivations],
  id: FIGHT_DUEL_BOUNTY_ID,
  name: 'The Price on Their Head',
  description: '{name} has come to collect the price on {target}\'s head.',
  stakes: {
    goal: 'collect a price on an old comrade\'s head',
    risk: 'be cut down by the one they came to collect',
    // The stakes builder fills only {actor}/{won}/{lost}, never a token inside them, so
    // these name the price without the target's name (the plan's `{target}` would leak).
    // Each ending must hold for every result in its band (FIGHT_RESULT_ACTION_OUTCOME):
    // `won` covers overcome (collected, or the target fled) and broke_off/bargained, so it
    // never claims the price was paid — the chronicle line says that; `lost` covers
    // yielded, routed and struck_down (a double knockout included), none of which collect.
    won: 'came for an old comrade with a price on their head',
    lost: 'let the price on an old comrade\'s head go unpaid',
    // `routed` or `struck_down`: neither collects.
    lostBadly: 'was broken by the old comrade they came to collect',
  },
  steps: HUNTER_STEPS,
  narrativeTemplates: {
    initiation: '{name} finds {target} near {location}. There is a price on that head, and {name} has come to collect it.',
    success: '{name} walked away from the fight the winner, and {target} did not.',
    failure: '{name} walked away from the fight beaten, and the price on {target}\'s head still stands.',
  },
  aftermathConfig: {
    branchOnStep: fightResultIndex(HUNTER_STEPS),
    variants: fightResultVariants(HUNTER_RESULT_LINES, HUNTER_LOSSES),
    fallback: fightFallback('The fight between {name} and {target} near {location} is over.', HUNTER_LOSSES),
  },
};

export const FIGHT_DUEL_BOUNTY_DEFENCE: UnifiedActionTemplate = {
  ...DUEL_SHAPE,
  actorAffinities: [...DUEL_SHAPE.actorAffinities],
  motivations: [...DUEL_SHAPE.motivations],
  id: FIGHT_DUEL_BOUNTY_DEFENCE_ID,
  name: 'Hunted',
  description: '{target} has come for {name}, for the price on {name}\'s head.',
  stakes: {
    goal: 'send the hunter away unpaid',
    risk: 'be run down by the hunter who came for them',
    // `won` covers overcome and broke_off/bargained, all unpaid; `lost` covers yielded and
    // struck_down (collected) and routed (got away), so it says only who came off worse.
    won: 'sent the hunter away unpaid',
    lost: 'came off worse against the hunter who came for them',
    lostBadly: 'came off far worse against the hunter who came for them',
  },
  steps: HUNTED_STEPS,
  narrativeTemplates: {
    initiation: '{target} has come for {name} near {location}, for the price on {name}\'s head.',
    success: '{name} walked away from the fight the winner, and the hunter went away unpaid.',
    failure: '{name} walked away from the fight beaten, and {target} saw it done.',
  },
  aftermathConfig: {
    branchOnStep: fightResultIndex(HUNTED_STEPS),
    variants: fightResultVariants(HUNTED_RESULT_LINES, HUNTED_LOSSES),
    fallback: fightFallback('The fight between {name} and {target} near {location} is over.', HUNTED_LOSSES),
  },
};
