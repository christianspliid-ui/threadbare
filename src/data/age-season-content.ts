/**
 * Words for the god's seasons (`src/engine/ageSeason.ts`). One line when a season turns,
 * in the Chronicle. Tone is Spliid's call.
 */

/** How loud a season's turn is in the Chronicle. */
export const AGE_SEASON_TURN_SIGNIFICANCE = 0.85;

export const AGE_SEASON_WORDS = {
  name: ['Spring', 'Summer', 'Autumn', 'Winter'] as const,
  /** Indexed by the season that begins; spring begins with the age and has no line. */
  turnLine: [
    null,
    'Summer comes to you. You are young no longer; your hand is felt.',
    'Autumn comes to you: the height of your power, and the wisdom to spend it.',
    'Winter comes to you. The age settles toward its end, and you toward your next.',
  ] as const,
} as const;
