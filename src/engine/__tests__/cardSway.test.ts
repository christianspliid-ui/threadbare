/**
 * A choice the mortal makes themselves says what the god's cards did to it:
 * the same decision, asked again without the cards.
 */
import { describe, expect, it } from 'vitest';
import { lastStepAnswer } from '../../data/nudge-stage-content';
import { CARD_SWAY_LINES, CARD_SWING_LINES } from '../../data/nudge-constants';
import { decideBranchPole } from '../encounters/branchDecision';

describe('the pole decision, with and without the cards', () => {
  it('cards that reverse a conviction have swayed it', () => {
    const played = decideBranchPole(0.3, -0.6, () => 0);
    const alone = decideBranchPole(0.3, 0, () => 0);
    expect(played.pole).toBe('negative');
    expect(alone.pole).toBe('positive');
    expect(alone.decidedBy).toBe('conviction');
  });
  it('a mortal with no lean is undecided alone', () => {
    expect(decideBranchPole(0, 0, () => 0).decidedBy).toBe('coin');
    expect(decideBranchPole(0, 0.4, () => 0).decidedBy).toBe('conviction');
  });
});

describe('the next step opens on what the cards did', () => {
  it('shows the sway line for a choice the mortal made', () => {
    const answer = lastStepAnswer([
      { status: 'resolved', outcomeWord: 'held', choiceDecided: true, cardSwayLine: CARD_SWAY_LINES.unmoved },
      { status: 'current' },
    ]);
    expect(answer?.swing).toBe(CARD_SWAY_LINES.unmoved);
  });
  it('a roll the cards turned outranks it', () => {
    const answer = lastStepAnswer([
      { status: 'resolved', outcomeWord: 'held', cardLines: [CARD_SWING_LINES.turned], cardSwayLine: CARD_SWAY_LINES.swayed },
      { status: 'current' },
    ]);
    expect(answer?.swing).toBe(CARD_SWING_LINES.turned);
  });
});
