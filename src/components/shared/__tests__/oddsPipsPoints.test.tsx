// @vitest-environment jsdom
/** A card says how much it adds: the push as a number beside its wedge. */
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { OddsPips } from '../OddsPips';

describe('OddsPips — the push as a number', () => {
  it('writes the push in wins per 100 beside the wedge', () => {
    render(<OddsPips value={0.12} base={0.5} showPoints data-testid="odds" />);
    expect(screen.getByTestId('odds').querySelector('[data-odds-points]')?.textContent).toBe('+12');
  });

  it('never claims more than the step can still gain', () => {
    // The roll is clamped at 95 in 100, so a +33 card at 74 gives 21.
    render(<OddsPips value={0.33} base={0.74} showPoints data-testid="odds" />);
    expect(screen.getByTestId('odds').querySelector('[data-odds-points]')?.textContent).toBe('+21');
  });

  it('writes no number at the ceiling, where the card adds nothing', () => {
    render(<OddsPips value={0.2} base={0.95} showPoints data-testid="odds" />);
    expect(screen.getByTestId('odds').querySelector('[data-odds-points]')).toBeNull();
  });

  it('stays a bare wedge where no number is asked for', () => {
    render(<OddsPips value={0.12} base={0.5} data-testid="odds" />);
    expect(screen.getByTestId('odds').querySelector('[data-odds-points]')).toBeNull();
  });
});
