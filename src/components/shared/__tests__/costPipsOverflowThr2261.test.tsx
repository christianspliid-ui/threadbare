// @vitest-environment jsdom
/**
 * The price on a card face is a numeral (2026-12-11, Spliid: "since we use numbers for
 * essence, we should go with essence cost also being numbers"). Was pips (THR-2261).
 */
import { describe, expect, it, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { CostPips } from '../OddsPips';

afterEach(cleanup);

describe('CostPips — the price is a number', () => {
  it('a 9-cost card reads 9', () => {
    render(<CostPips cost={9} data-testid="cost" />);
    const el = screen.getByTestId('cost');
    expect(el.textContent).toBe('9');
    expect(el.getAttribute('aria-label')).toBe('9 essence');
  });

  it('a free card still reads Free', () => {
    render(<CostPips cost={0} data-testid="cost" />);
    expect(screen.getByTestId('cost').textContent).not.toMatch(/\d/);
  });

  it('a price dearer than par is marked, and a cheaper one shows the par struck through', () => {
    render(<CostPips cost={8} dearFrom={6} data-testid="dear" />);
    expect(screen.getByTestId('dear').getAttribute('data-cost-dear')).toBe('2');
    cleanup();
    render(<CostPips cost={4} ghostFrom={6} data-testid="cheap" />);
    expect(screen.getByTestId('cheap').textContent).toBe('64');
    expect(screen.getByTestId('cheap').querySelector('[data-cost-ghost]')?.textContent).toBe('6');
  });
});
