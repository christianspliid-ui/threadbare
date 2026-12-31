/**
 * A card's job: the one thing it does for the player, as the hand should offer it.
 *
 * Christian, 2026-12-18, on a scene hand of seven cards of which five only moved the
 * odds at one price: "the encounter choice design can deliver many choices like here,
 * but they all need to be distinct." The card *type* (Boost, Stumble, Whisper) is the
 * fiction's word; the job is what the player weighs. Two types can do one job (a Boost
 * and a Stumble both only move the odds), so the dealer and the card face read the job.
 *
 * Read off the card's own rules (rider, price channels, grants, odds shift), never off
 * its name or type, so an authored one-off card is classed like a library card.
 * Pure, total: an unreadable card is `'odds'` when it moves the odds, else `'other'`.
 */

import type { StepNudge } from '../../types/unifiedAction';

export type CardJob =
  /** Better odds, nothing else. */
  | 'odds'
  /** Better odds for free, from who the mortal is. */
  | 'character'
  /** The step cannot end worse than a win at a price. */
  | 'floor'
  /** The worst ending is off the table. */
  | 'spare'
  /** No middle endings: very well or very badly. */
  | 'swing'
  /** Much better odds, and the god is seen. */
  | 'loud'
  /** Better odds, and the god is seen less. */
  | 'quiet'
  /** Better odds for no essence; the doom comes sooner. */
  | 'doom'
  /** Much better odds; it wears on the mortal. */
  | 'wear'
  /** Help now, a debt owed later. */
  | 'debt'
  /** The mortal learns something that stays known. */
  | 'knowledge'
  /** The mortal is left a thing or a working to keep. */
  | 'gift'
  /** A hurt or weariness the mortal carries is lifted. */
  | 'heal'
  /** What the mortal wants or does next changes. */
  | 'drive'
  /** What the world offers next changes. */
  | 'omen'
  /** Something hidden is set to come out later. */
  | 'mark'
  | 'other';

type JobCard = Pick<StepNudge, 'essenceCost' | 'forecastDelta' | 'rider' | 'costs' | 'grants'>;

const GRANT_JOBS: Readonly<Record<string, CardJob>> = {
  favor_creation: 'debt',
  intelligence: 'knowledge',
  spawn_artifact: 'gift',
  spell_grant: 'gift',
  remove_condition: 'heal',
  plant_compulsion: 'drive',
  assign_ambition: 'drive',
  emit_omen: 'omen',
  hidden_mark: 'mark',
};

/** The job a card does. See {@link CardJob}. */
export function cardJob(card: JobCard | undefined): CardJob {
  if (!card) return 'other';
  if (card.rider === 'floor_at_cost') return 'floor';
  if (card.rider === 'no_crit_fail') return 'spare';
  if (card.rider === 'all_or_nothing') return 'swing';
  const detection = card.costs?.detectionDelta ?? 0;
  if (detection > 0) return 'loud';
  if (detection < 0) return 'quiet';
  if ((card.costs?.doomDelta ?? 0) > 0) return 'doom';
  if ((card.costs?.wear ?? 0) > 0) return 'wear';
  for (const grant of card.grants ?? []) {
    const g = grant as { kind?: string; delta?: number };
    if (g.kind === 'quintessence_shift' && (g.delta ?? 0) < 0) return 'wear';
    const job = g.kind ? GRANT_JOBS[g.kind] : undefined;
    if (job) return job;
  }
  const delta = Number.isFinite(card.forecastDelta) ? card.forecastDelta : 0;
  if (delta > 0) return (card.essenceCost ?? 0) > 0 ? 'odds' : 'character';
  return 'other';
}
