/**
 * THR-2052 — the next step's veil opens on the answer to the last one, so a
 * step committed on a running clock is never learned only by re-reading it.
 */

import { describe, expect, it } from 'vitest';
import { lastStepAnswer, PRICED_ENDING_LINE, type LastStepAnswerSource } from '../nudge-stage-content';
import { CARD_SWING_LINES } from '../nudge-constants';

const resolved = (over: Partial<LastStepAnswerSource> = {}): LastStepAnswerSource => ({
  status: 'resolved',
  outcomeWord: 'held',
  afterimage: 'The ledger closed on her terms.',
  ...over,
});

describe('THR-2052 — lastStepAnswer', () => {
  it('says once that the story can now only be won at a price', () => {
    const broke = resolved({ outcomeWord: 'broke', outcome: 'failure' });
    const first = lastStepAnswer([broke, { status: 'current' }]);
    expect(first?.line).toBe(`Step 1 broke. ${PRICED_ENDING_LINE}`);
    // The step after an already priced one does not repeat it.
    const later = lastStepAnswer([broke, resolved({ outcome: 'success_at_cost' }), { status: 'current' }]);
    expect(later?.line).toBe('Step 2 held.');
    // The god's own cast reads a priced ending as won.
    expect(lastStepAnswer([{ ...broke, godsOwnCast: true }, { status: 'current' }])?.line).toBe('Step 1 broke.');
    // A clean step says nothing.
    expect(lastStepAnswer([resolved({ outcome: 'success' }), { status: 'current' }])?.line).toBe('Step 1 held.');
  });

  it('says why a step played out without the player', () => {
    const answer = lastStepAnswer([
      resolved({ outcomeWord: 'triumphed', playedAloneLine: 'It was Fated, so it played out without stopping you.' }),
      { status: 'current' },
    ]);
    expect(answer?.line).toBe('Step 1 triumphed. It was Fated, so it played out without stopping you.');
  });

  it('names the step before the current one, its band word and what the player played', () => {
    const answer = lastStepAnswer([
      resolved({ choiceText: 'Severed Tie' }),
      { status: 'current' },
    ]);
    expect(answer).toEqual({
      line: 'Step 1 held. You: Severed Tie.',
      prose: 'The ledger closed on her terms.',
      swing: null,
      cards: [],
      fate: null,
    });
  });

  it('carries where fate landed, for the fate needle', () => {
    const fate = { roll: 40, probability: 0.6, outcome: 'success' as const };
    const answer = lastStepAnswer([resolved({ fate }), { status: 'current' }]);
    expect(answer?.fate).toEqual(fate);
  });

  it('says when the played cards decided the step', () => {
    const answer = lastStepAnswer([
      resolved({ cardLines: [CARD_SWING_LINES.turned, 'Severed Tie — The knot gave.'] }),
      { status: 'current' },
    ]);
    expect(answer?.swing).toBe(CARD_SWING_LINES.turned);
    // What the card did reads here too, without the name the line above already gives.
    expect(answer?.cards).toEqual(['The knot gave.']);
  });

  it('reads the immediately previous step, not the first', () => {
    const answer = lastStepAnswer([
      resolved({ outcomeWord: 'triumphed' }),
      resolved({ outcomeWord: 'broke', afterimage: undefined, replayNarrative: 'It went badly.' }),
      { status: 'current' },
    ]);
    expect(answer).toEqual({ line: 'Step 2 broke.', prose: 'It went badly.', swing: null, cards: [], fate: null });
  });

  it('reads the frozen narrative over the stage model’s bare status fallback', () => {
    const answer = lastStepAnswer([
      resolved({ outcomeWord: 'held, at a cost', afterimage: 'Succeeded', replayNarrative: 'The ford gave way behind them.' }),
      { status: 'current' },
    ]);
    expect(answer?.prose).toBe('The ford gave way behind them.');
    expect(lastStepAnswer([resolved({ afterimage: 'Failed' }), { status: 'current' }])?.prose).toBeNull();
  });

  it('does not double a choice that already ends in a stop', () => {
    const answer = lastStepAnswer([resolved({ choiceText: 'Stay your hand.' }), { status: 'current' }]);
    expect(answer?.line).toBe('Step 1 held. You: Stay your hand.');
  });

  it('never credits the player with the mortal’s own branch decision', () => {
    const answer = lastStepAnswer([
      resolved({ choiceText: 'They chose as they are.', choiceDecided: true }),
      { status: 'current' },
    ]);
    expect(answer?.line).toBe('Step 1 held.');
  });

  it('says nothing on the first step, after the end, or without a band word', () => {
    expect(lastStepAnswer([{ status: 'current' }, { status: 'future' }])).toBeNull();
    expect(lastStepAnswer([resolved(), resolved()])).toBeNull();
    expect(lastStepAnswer([resolved({ outcomeWord: undefined }), { status: 'current' }])).toBeNull();
    expect(lastStepAnswer(undefined)).toBeNull();
  });
});
