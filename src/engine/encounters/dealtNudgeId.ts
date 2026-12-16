/**
 * The id prefix of a card dealt from the god's repertoire, in its own module so the
 * card-line picker (nudges.ts) can ask it without importing the dealer.
 */
export const DEALT_NUDGE_ID_PREFIX = 'dealt.';

/** Was this card dealt from the repertoire (and not authored on the step)? */
export function isDealtNudgeId(id: string): boolean {
  return id.startsWith(DEALT_NUDGE_ID_PREFIX);
}
