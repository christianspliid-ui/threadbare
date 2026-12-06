import { describe, it, expect } from 'vitest';
import { cardsSharingAPicture, sharedHandHint } from '../shells/NudgePhaseShell';
import type { NudgeHandCard } from '../useNudgeHand';

/** A hand card with only the fields the two readings look at. */
function card(id: string, over: Partial<NudgeHandCard> = {}): NudgeHandCard {
  return { id, name: id, ...over } as NudgeHandCard;
}

describe('reading a hand (2026-12-06)', () => {
  it('marks every card whose picture another card also wears', () => {
    const hand = [card('a'), card('b'), card('c')];
    expect([...cardsSharingAPicture(hand)].sort()).toEqual(['a', 'b', 'c']);
  });

  it('marks nothing in a hand of one', () => {
    expect(cardsSharingAPicture([card('a')]).size).toBe(0);
  });

  it('lifts the Mandate line to the bar only when every card carries the same one', () => {
    const line = 'Counts toward your Mandate.';
    expect(sharedHandHint([card('a', { mandateHint: line }), card('b', { mandateHint: line })])).toBe(line);
    expect(sharedHandHint([card('a', { mandateHint: line }), card('b')])).toBeNull();
    expect(sharedHandHint([card('a', { mandateHint: line })])).toBeNull();
    expect(sharedHandHint([])).toBeNull();
  });
});
