/**
 * @vitest-environment jsdom
 *
 * The quiet first map (2026-12-16): on a staged opening a pool is a full row only
 * once it is in use, the rest wait as small marks, and a pool that runs low says so.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, act, cleanup } from '@testing-library/react';
import { EssenceBlock } from '../EssenceBlock';
import type { EssenceRowView } from '../selectors';
import {
  ESSENCE_LOW_FRACTION,
  announcePricedSphere,
  announceSpentSphere,
  essenceRunsLow,
  resetEssencePreview,
} from '../essenceDisplay';
import { FIRST_USE_CAPTIONS, FIRST_USE_CAPTION_SPOT, getFirstUseCaptionText } from '../../../../data/first-use-captions';
import type { SphereName } from '../../../../types';

const SPHERES: SphereName[] = ['force', 'time', 'matter', 'energy', 'life', 'mind', 'spirit', 'entropy'];

function row(sphere: SphereName, level = 35, over: Partial<EssenceRowView> = {}): EssenceRowView {
  return {
    sphere, level, cap: 40, trend: 'rising', isPrimary: sphere === 'force', isSecondary: false, isElder: false,
    refill: { band: 'steady', upkeep: false },
    ...over,
  } as unknown as EssenceRowView;
}
const rows = (levels: Partial<Record<SphereName, number>> = {}) => SPHERES.map(s => row(s, levels[s] ?? 35));
const fullRows = () => SPHERES.filter(s => screen.queryByTestId(`essence-row-${s}`));
const marks = () => SPHERES.filter(s => screen.queryByTestId(`essence-asleep-${s}`));

afterEach(() => {
  cleanup();
  resetEssencePreview();
});

describe('the quiet first map: pools wake on use', () => {
  it('without the switch every pool is a row; the refill key is in the hovers, not on a line', () => {
    render(<EssenceBlock rows={rows()} />);
    expect(fullRows()).toEqual(SPHERES);
    expect(screen.queryByTestId('essence-asleep')).toBeNull();
    expect(screen.queryByTestId('essence-refill-key')).toBeNull();
  });

  it('opens on the god\'s own pool; the other seven are marks that keep their balance in the hover', () => {
    render(<EssenceBlock rows={rows()} wakeOnUse />);
    expect(fullRows()).toEqual(['force']);
    expect(marks()).toEqual(SPHERES.filter(s => s !== 'force'));
    expect(screen.getByTestId('essence-asleep-mind').getAttribute('aria-label')).toContain('35');
    // Nothing spent yet, so nothing to watch refill.
    expect(screen.queryByTestId('essence-refill-key')).toBeNull();
  });

  it('a spend makes a pool a row for good; a price on a card does not (it moved with the fullest pool)', () => {
    render(<EssenceBlock rows={rows()} wakeOnUse />);
    act(() => announcePricedSphere('mind'));
    expect(fullRows()).toEqual(['force']);
    act(() => announceSpentSphere('time'));
    expect(fullRows()).toEqual(['force', 'time']);
  });

  it('elder powers stay out of sight until one is spent from, and the fold stays closed', () => {
    const elder = { ...row('order' as SphereName), isElder: true, isPrimary: false } as EssenceRowView;
    render(<EssenceBlock rows={[...rows(), elder]} wakeOnUse />);
    act(() => announcePricedSphere('order' as SphereName));
    expect(screen.queryByTestId('essence-elder-fold')).toBeNull();
    act(() => announceSpentSphere('order' as SphereName));
    expect(screen.getByTestId('essence-elder-fold').getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByTestId('essence-row-order')).toBeNull();
  });

  it('the god\'s own pool says so in its hover data, not on a line', () => {
    render(<EssenceBlock rows={rows()} wakeOnUse />);
    expect(screen.queryByText(/Your primary sphere is/)).toBeNull();
  });

  it('a pool that runs low is a row whatever else, and its balance is marked', () => {
    const low = Math.floor(40 * ESSENCE_LOW_FRACTION) - 1;
    render(<EssenceBlock rows={rows({ spirit: low })} wakeOnUse />);
    expect(fullRows()).toEqual(['force', 'spirit']);
    expect(screen.getByTestId('essence-row-spirit').getAttribute('data-low')).toBe('true');
    expect(screen.getByTestId('essence-balance-spirit').getAttribute('aria-label')).toContain('running low');
    expect(screen.getByTestId('essence-row-force').getAttribute('data-low')).toBeNull();
  });

  it('low is a share of the pool\'s own limit', () => {
    expect(essenceRunsLow(13, 40)).toBe(true);
    expect(essenceRunsLow(14, 40)).toBe(false);
    expect(essenceRunsLow(14, 60)).toBe(true);
  });

  it('the low line names the pool and takes the essence spot ahead of the standing line', () => {
    expect(getFirstUseCaptionText('essence_low', 'Mind')).toBe('Mind is running low. It refills by itself; your other pools still pay.');
    const ids = FIRST_USE_CAPTIONS.map(c => c.id);
    expect(ids.indexOf('essence_low')).toBeLessThan(ids.indexOf('essence'));
    expect(FIRST_USE_CAPTION_SPOT.essence_low).toBe(FIRST_USE_CAPTION_SPOT.essence);
  });
});
