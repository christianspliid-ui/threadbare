// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { FateNeedle } from '../FateNeedle';
import { FATE_NEEDLE_TOOLTIP_LINES } from '../fateNeedlePlan';

function reducedMotion(matches: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('prefers-reduced-motion') ? matches : false,
    media: query, onchange: null,
    addListener: () => {}, removeListener: () => {},
    addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
  }));
}

describe('FateNeedle', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('under reduced motion shows where fate landed at once, and says it in words', () => {
    reducedMotion(true);
    render(<FateNeedle fate={{ roll: 60, probability: 0.67, cardFreeProbability: 0.55, outcome: 'success', cardSwing: 'turned' }} />);
    const needle = screen.getByTestId('fate-needle');
    expect(needle.getAttribute('data-fate-done')).toBe('true');
    expect(needle.getAttribute('data-fate-kind')).toBe('turned');
    expect(needle.getAttribute('aria-label')).toBe(FATE_NEEDLE_TOOLTIP_LINES.turned);
    expect(screen.getByTestId('fate-needle-slice')).toBeInTheDocument();
  });

  it('a click skips the spin to where it lands', () => {
    reducedMotion(false);
    render(<FateNeedle fate={{ roll: 84, probability: 0.55, outcome: 'failure' }} />);
    const needle = screen.getByTestId('fate-needle');
    expect(needle.getAttribute('data-fate-done')).toBe('false');
    fireEvent.click(needle);
    expect(needle.getAttribute('data-fate-done')).toBe('true');
    expect(needle.getAttribute('data-fate-kind')).toBe('broke');
  });
});
