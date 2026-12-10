/**
 * An enemy made by a loss comes back (2026-12-09, `src/engine/enemyReturns.ts`).
 *
 * When a mortal the god holds loses a scene to a named person, `lossMark.ts` makes the
 * two of them enemies. Before this file the grudge sat on the graph and nothing a
 * player could see came of it. Now, some seasons later, the score is settled in a
 * scene of its own: either the enemy comes for the mortal, or the mortal goes after
 * the enemy, by which of the two is the harder heart.
 *
 * **Seed-only** (`drawable: false`): staged by `enemyReturns.ts` and nothing else.
 * `{target}` is the enemy, a person; `{actor}` is the mortal. No pronouns for either.
 *
 * A won scene settles the grudge (the enemy's side of it is dropped); a lost scene is
 * marked again by `lossMark.ts`, which, with the grudge already standing, leaves the
 * mortal shaken instead.
 */

import type { UnifiedActionTemplate } from '../../types/unifiedAction';
import { climax } from './work-climaxes';

export const ENEMY_RETURNS_COMES_FOR = climax({
  id: 'enemy.returns.comes_for',
  told: { won: 'faced {target} a second time and did not lose', lost: 'lost to {target} a second time' },
  name: 'The Debt Called In',
  reach: 'veil',
  secondReach: 'iron',
  crudType: 'update',
  motivation: 'mercy_ruthlessness',
  stakes: {
    goal: 'meet an old enemy and walk away the stronger',
    risk: 'lose to the same enemy twice',
    won: 'met an old enemy and walked away the stronger',
    lost: 'lost to the same enemy twice',
  },
  description: '{target} has not forgotten the day {actor} lost. Now {target} has come to collect.',
  approach: {
    purpose: 'See {target} coming',
    text:
      'It starts with small things: a face seen twice in one market, a door that was shut and is now open, a friend who will not quite meet {actor}\'s eye. ' +
      '{target} is close, and has been asking after {actor}. Whatever {target} means to do, it will be done soon.',
    won: '{actor} saw it in time, and chose where they would meet.',
    lost: '{actor} saw it late. {target} chose the place.',
    tags: ['insight', 'shadow'],
  },
  deciding: {
    purpose: 'Face {target}',
    text:
      '{target} is there, as {actor} knew they would be, and this time there is nobody between them. ' +
      'The last time ended badly for {actor}. Everyone who matters knows how it ended. What happens now is what they will tell next.',
    won: '{target} gave ground first, and in front of witnesses. It will not be forgotten either.',
    lost: '{target} won again, and did not bother to hide it.',
    tags: ['might', 'presence'],
  },
  ending: {
    won:
      'The old score is settled. {target} goes away smaller than they came, and the story people tell about {actor} has a second chapter now, a better one. ' +
      'Some debts are paid in coin. This one was paid in front of everyone.',
    lost:
      '{target} has beaten {actor} twice, and the second time was worse, because it was expected. ' +
      'People who used to wait to hear what {actor} thought now wait to hear what {target} thinks of it.',
  },
});

export const ENEMY_RETURNS_VOW = climax({
  id: 'enemy.returns.vow',
  told: { won: 'went after {target} and settled the score', lost: 'went after {target} and came back with nothing' },
  name: 'The Vow Kept',
  reach: 'eye',
  secondReach: 'heart',
  crudType: 'update',
  motivation: 'mercy_ruthlessness',
  stakes: {
    goal: 'settle the score with an old enemy',
    risk: 'chase an old enemy and come back with nothing',
    won: 'settled the score with an old enemy',
    lost: 'chased an old enemy and came back with nothing',
  },
  description: '{actor} has carried the loss to {target} for a long while. Now {actor} has gone to find them.',
  approach: {
    purpose: 'Find {target}',
    text:
      '{actor} has not said much about it, but has asked a great many questions: where {target} sleeps, who {target} drinks with, who owes {target} money. ' +
      'The answers lead somewhere. Whether they lead there before {target} hears who is asking is another matter.',
    won: '{actor} found {target} before {target} heard anyone was looking.',
    lost: 'Word of the questions reached {target} first.',
    tags: ['insight', 'social'],
  },
  deciding: {
    purpose: 'Settle it with {target}',
    text:
      '{actor} stands in front of {target} at last, and finds there is no speech ready, only the old loss, still heavy. ' +
      '{target} remembers it too. What happens now decides which of them has to carry it.',
    won: '{target} looked at {actor} for a long time, and then put the loss down where both could see it.',
    lost: '{target} laughed, and the old loss got heavier.',
    tags: ['presence', 'peril'],
  },
  ending: {
    won:
      'It is over. {actor} went looking for {target} and came back lighter, and anyone who asks hears the whole of it, the first loss and the second meeting both. ' +
      'The vow is kept. There is room now for something else.',
    lost:
      '{actor} went looking for {target} and came back with nothing, and the long road home was quieter than the road out. ' +
      'The vow is not kept. It is only older.',
  },
});

export const ENEMY_RETURNS: readonly UnifiedActionTemplate[] = [ENEMY_RETURNS_COMES_FOR, ENEMY_RETURNS_VOW];
