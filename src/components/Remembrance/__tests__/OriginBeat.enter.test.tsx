// @vitest-environment jsdom
/**
 * THR-1604 — Enter in the name field submits the name. The cold playtest's
 * testers typed a name, pressed Enter, and nothing happened.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { OriginBeat } from '../OriginBeat';
import type { RemembranceFragment } from '../../../types/remembrance';

const fragment = {
  id: 'origin.test',
  beat: 'origin',
  prose: 'You kept the lighthouse.',
  imageAssetPath: '',
  stirringClusters: [],
  tags: [],
  domainLeanings: [],
  sphereDirection: [],
  hungerWeights: {},
} as RemembranceFragment;

describe('OriginBeat name field (THR-1604)', () => {
  it('submits on Enter once an origin is chosen', () => {
    const onSelect = vi.fn();
    vi.useFakeTimers();
    render(<OriginBeat fragments={[fragment]} onSelect={onSelect} />);
    // The row fades in and takes no clicks until visible (THR-1804).
    act(() => { vi.advanceTimersByTime(1000); });
    vi.useRealTimers();
    // One click chooses the fragment (THR-1716).
    fireEvent.click(screen.getByTestId('origin-origin.test'));
    const input = screen.getByTestId('mortal-name-input');
    fireEvent.change(input, { target: { value: 'Maren' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSelect).toHaveBeenCalledWith(fragment, 'Maren');
  });

  it('does nothing on Enter before an origin is chosen', () => {
    const onSelect = vi.fn();
    render(<OriginBeat fragments={[fragment]} onSelect={onSelect} />);
    fireEvent.keyDown(screen.getByTestId('mortal-name-input'), { key: 'Enter' });
    expect(onSelect).not.toHaveBeenCalled();
  });

  // Agent round 23: two players typed a name that went nowhere, because the field had no focus.
  it('takes the cursor when the naming appears', () => {
    vi.useFakeTimers();
    render(<OriginBeat fragments={[fragment]} onSelect={vi.fn()} />);
    act(() => { vi.advanceTimersByTime(1000); });
    const input = screen.getByTestId('mortal-name-input');
    expect(document.activeElement).not.toBe(input);
    fireEvent.click(screen.getByTestId('origin-origin.test'));
    act(() => { vi.advanceTimersByTime(10_000); });
    vi.useRealTimers();
    expect(document.activeElement).toBe(input);
  });
});
