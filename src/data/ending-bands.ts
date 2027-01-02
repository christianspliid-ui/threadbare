/**
 * One ending for every way a story can be lost.
 *
 * Agent round 17 (2026-12-31): a player paid to win a story and read "Thorne is either
 * a recruit of the Civic Guard or not". The shared ending had been written to fit a win
 * and a loss, so it told neither. An ending now says what happened: the shared one
 * tells the win, and `lossBands` tells the loss (`endingsSayWhatHappened.test.ts`).
 */

import type {
  AftermathOutcomeOverride, AftermathVariant, EncounterAftermathChange, EncounterAftermathReactionEffect, OutcomeEffectsTable,
} from '../types/unifiedAction';

/**
 * The same override on each loss the roll produces. Fields left out keep the shared
 * ending's. `contested_lost` borrows it (`resolveAftermathVariant`): a row on that band
 * would have no write behind it, because an effects table may not key on it.
 */
export function lossBands(band: AftermathOutcomeOverride): NonNullable<AftermathVariant['byOutcome']> {
  return { failure: band, critical_failure: band };
}

/** How heavily a lost story's mark weighs when a later scene looks for it. */
export const LOST_STORY_MARK_SEVERITY = 0.3;

/**
 * What a lost story leaves: a mark later scenes can find. `families` are the template
 * prefixes that find it. Write a `lostRow` beside it, so the player is told.
 */
export function lossMark(label: string, families: readonly string[]): OutcomeEffectsTable {
  const mark: readonly EncounterAftermathReactionEffect[] = [{
    kind: 'hidden_mark', category: 'reputation_note', severity: LOST_STORY_MARK_SEVERITY, label, revealFamilies: [...families],
  }];
  // The roll never lands on `contested_lost`, so a table may not key on it (`outcomeEffects.test.ts`).
  return { failure: mark, critical_failure: mark };
}

/** The row that tells a {@link lossMark}. `marked` is the phrase in `detail` that carries the hover. */
export function lostRow(id: string, title: string, detail: string, marked: string): EncounterAftermathChange {
  return { id, endsIn: 'lost', kind: 'reputation', title, detail, polarity: 'loss', concepts: [{ text: marked, tooltipId: 'ui.hidden_mark' }] };
}
