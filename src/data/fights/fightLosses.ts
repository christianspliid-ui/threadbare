/**
 * Written loss endings for the fight templates (2026-12-16).
 *
 * Christian: "Losses should be interesting and consequential in moving the story
 * forward. just failing with no consequence is boring." The four fight templates
 * (the den, the grudge duel and both sides of the bounty duel) ended a lost fight
 * on one short line and no change, the most-met empty losses in
 * `npm run census:losses`.
 *
 * Each lost result (`yielded`, `routed`, `struck_down`) now has its own ending: a
 * few plain sentences, a row saying what the world kept, and an outcome table that
 * makes it so (word that travels, standing lost, an urge the mortal carries, a mark
 * on whoever won). The table is keyed on the result's own action outcome
 * (`FIGHT_RESULT_ACTION_OUTCOME`), which is the outcome the engine reads.
 *
 * Because the rows name a loss, the engine's generic loss mark (`lossMark.ts`) stands
 * down for these fights: the fight already wounds through its own harm track, and the
 * written ending says the rest.
 *
 * Text inside an effect (a chronicle line, a mark's label, an urge's hook) is stored
 * as written and never filled, so it carries no `{name}` or `{location}` token. The
 * overview and the rows are filled, and may.
 *
 * The result memory can be missing (fail-soft), so the fallback carries the
 * `yielded` ending as its `failure` band and the `struck_down` ending as its
 * `critical_failure` band.
 */

import type {
  AftermathVariant,
  EncounterAftermathChange,
  EncounterAftermathReactionEffect,
  UnifiedActionOutcome,
} from '../../types/unifiedAction';
import type { FightResult } from '../../types/fight';
import { FIGHT_RESULT_ACTION_OUTCOME, FIGHT_RESULT_CHOICE_PREFIX } from '../fight-constants';

/** How long the urge a lost fight leaves lasts: two seasons. */
export const FIGHT_LOSS_URGE_TICKS = 180;
/** How strongly a lost fight pulls a mortal back toward the quarrel, or away from fights. */
export const FIGHT_LOSS_URGE_TOWARD = 0.3;
export const FIGHT_LOSS_URGE_AWAY = -0.3;
/** A smaller lean, for the second thing a loss changes in how they choose. */
export const FIGHT_LOSS_URGE_SLIGHT = 0.15;
/** How loud the word of a lost fight is in the chronicle. */
export const FIGHT_LOSS_WORD_SIGNIFICANCE = 0.55;
/** A mortal struck down is louder news. */
export const FIGHT_LOSS_GRAVE_SIGNIFICANCE = 0.7;
/** How much a hidden mark from a lost fight weighs when a later scene looks for it. */
export const FIGHT_LOSS_MARK_SEVERITY = 0.4;

/** The results that lose the fight (their action outcome is a loss). */
export const FIGHT_LOSS_RESULTS = ['yielded', 'routed', 'struck_down'] as const satisfies readonly FightResult[];
export type FightLossResult = typeof FIGHT_LOSS_RESULTS[number];

export interface FightLossEnding {
  readonly overview: string;
  readonly changes: readonly EncounterAftermathChange[];
  /** Applied once, at the result's own outcome. */
  readonly effects: readonly EncounterAftermathReactionEffect[];
}

export type FightLossEndings = Readonly<Record<FightLossResult, FightLossEnding>>;

function lossVariant(result: FightLossResult, ending: FightLossEnding): AftermathVariant {
  const outcome: UnifiedActionOutcome = FIGHT_RESULT_ACTION_OUTCOME[result];
  return {
    overview: ending.overview,
    changes: ending.changes,
    outcomeEffects: { [outcome]: ending.effects },
  };
}

/**
 * The variants for a fight template: one short line per result, and the written
 * ending for every lost result.
 */
export function fightResultVariants(
  lines: Readonly<Record<FightResult, string>>,
  losses: FightLossEndings,
): Record<string, AftermathVariant> {
  return Object.fromEntries(
    (Object.keys(lines) as FightResult[]).map((result) => {
      const loss = (FIGHT_LOSS_RESULTS as readonly FightResult[]).includes(result)
        ? losses[result as FightLossResult]
        : undefined;
      const variant: AftermathVariant = loss
        ? lossVariant(result as FightLossResult, loss)
        : { overview: lines[result], changes: [] };
      return [`${FIGHT_RESULT_CHOICE_PREFIX}${result}`, variant];
    }),
  );
}

/** The fallback, for a fight whose result memory is missing: the plain and the grave loss. */
export function fightFallback(overview: string, losses: FightLossEndings): AftermathVariant {
  return {
    overview,
    changes: [],
    outcomeEffects: {
      failure: losses.yielded.effects,
      critical_failure: losses.struck_down.effects,
    },
    byOutcome: {
      failure: { overview: losses.yielded.overview, changes: losses.yielded.changes },
      critical_failure: { overview: losses.struck_down.overview, changes: losses.struck_down.changes },
    },
  };
}
