// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { HeldPlacesLine } from '../HeldPlacesLine';
import { HELD_PLACES_RAIL_MAX } from '../../../../data/held-places-content';
import type { HeldPlaceChipVM } from '../../../../engine/views/heldPlacesLine';

const chip = (over: Partial<HeldPlaceChipVM>): HeldPlaceChipVM => ({
  hostId: 'a', locationId: 'a', name: 'Stonebridge', icon: null, state: 'new', pay: '5', payPerDay: 4.8, sphere: 'mind', hover: 'Held. Pays 5 Mind essence a day.', ...over,
});

describe('HeldPlacesLine', () => {
  it('renders nothing while no place is held', () => {
    const { container } = render(<HeldPlacesLine line={{ places: [], hover: '' }} />);
    expect(container.firstChild).toBeNull();
  });

  it('shows one chip per place with what it pays, and centres the map on a press', () => {
    const onCenter = vi.fn();
    const { container } = render(<HeldPlacesLine onCenter={onCenter} line={{ hover: 'x', places: [
      chip({ hostId: 'c', locationId: 'c_town', name: 'Pinedale', state: 'contested', pay: '1' }),
      chip({}),
    ] }} />);
    const chips = [...container.querySelectorAll('[data-held-place]')];
    expect(chips.map(n => `${n.getAttribute('data-held-place-state')}:${n.textContent}`)).toEqual(['contested:◆+1!', 'new:◆+5']);
    expect(chips[0].getAttribute('aria-label')).toContain('Pinedale');
    fireEvent.click(chips[0]);
    expect(onCenter).toHaveBeenCalledWith('c_town');
  });

  it('folds the places past the limit into one count', () => {
    const places = Array.from({ length: HELD_PLACES_RAIL_MAX + 3 }, (_, i) => chip({ hostId: `p${i}`, locationId: `p${i}` }));
    const { container, getByTestId } = render(<HeldPlacesLine line={{ hover: 'x', places }} />);
    expect(container.querySelectorAll('[data-held-place]')).toHaveLength(HELD_PLACES_RAIL_MAX);
    expect(getByTestId('ascendant-bar-held-places-more').textContent).toBe('+3');
  });
});
