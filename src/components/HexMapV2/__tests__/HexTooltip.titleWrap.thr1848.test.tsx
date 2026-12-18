// @vitest-environment jsdom
/**
 * THR-1848 — the tooltip box is `white-space: nowrap` with a width cap, so a
 * long place name used to inherit `nowrap` and run past the border (Law 33).
 * The title line now wraps inside the box, and the height estimate counts the
 * extra line so the tooltip still clears the hovered hex.
 */
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { HexTooltip, placeHexTooltip, TOOLTIP_TOP_INSET_PX } from '../interaction/HexTooltip';
import { INTERACTION_CONSTANTS } from '../interaction/HexRaycaster';
import type { LocationActivitySummary } from '../../../types/locationActivity';

const base = {
  coord: { col: 4, row: 7 },
  terrainName: 'grassland',
  screenX: 600, screenY: 600, canvasWidth: 1920, canvasHeight: 1080,
};

function activity(locationName: string): LocationActivitySummary {
  return {
    locationName,
    murmurs: ['Carts creak along the ruts.'],
    agentThreads: [],
  } as unknown as LocationActivitySummary;
}

const LONG_NAME = 'The Shattered Sanctum–Hawkgate Road';

describe('HexTooltip title line (THR-1848)', () => {
  it('wraps the place name instead of inheriting the box nowrap', () => {
    render(<HexTooltip {...base} locationActivity={activity(LONG_NAME)} />);
    const title = screen.getByTestId('hex-tooltip-title');
    expect(title.textContent).toBe(LONG_NAME);
    expect(title.style.whiteSpace).toBe('normal');
    expect(title.style.overflowWrap).toBe('anywhere');
  });

  it('wraps a terrain-only title too', () => {
    render(<HexTooltip {...base} terrainKey="grassland" />);
    expect(screen.getByTestId('hex-tooltip-title').style.whiteSpace).toBe('normal');
  });

  it('sits beside the hovered hex, never on it (2026-12-16)', () => {
    const { container } = render(<HexTooltip {...base} hexRadiusPx={30} locationActivity={activity(LONG_NAME)} />);
    const box = container.firstElementChild as HTMLElement;
    expect(parseFloat(box.style.left)).toBeGreaterThanOrEqual(base.screenX + 30);
  });
});

describe('placeHexTooltip (2026-12-16)', () => {
  const at = { hexRadius: 30, width: 240, height: 120, canvasWidth: 1600, canvasHeight: 1000 };

  it('goes right of the hex, level with it', () => {
    const p = placeHexTooltip({ ...at, x: 600, y: 500 });
    expect(p.side).toBe('right');
    expect(p.left).toBe(600 + 30 + INTERACTION_CONSTANTS.TOOLTIP_OFFSET_Y);
    expect(p.top).toBe(500 - 60);
  });

  it('goes left near the right edge, and never overlaps the hex', () => {
    const p = placeHexTooltip({ ...at, x: 1500, y: 500 });
    expect(p.side).toBe('left');
    expect(p.left + at.width).toBeLessThanOrEqual(1500 - 30);
  });

  it('stays below the lens bar at the top of the map', () => {
    const p = placeHexTooltip({ ...at, x: 600, y: 20 });
    expect(p.top).toBe(TOOLTIP_TOP_INSET_PX);
  });

  it('stays inside the map at the bottom', () => {
    const p = placeHexTooltip({ ...at, x: 600, y: 990 });
    expect(p.top + at.height).toBeLessThanOrEqual(at.canvasHeight);
  });
});

describe('the place kind line (2026-12-16)', () => {
  it('says what the place is and the ground it stands on', () => {
    render(<HexTooltip {...base} terrainKey="plateau" placeKind="Shrine" locationActivity={activity('Sacred Grove')} />);
    expect(screen.getByTestId('hex-tooltip-kind').textContent).toBe('Shrine · Plateau');
  });

  it('draws no kind line on open land', () => {
    render(<HexTooltip {...base} terrainKey="plateau" />);
    expect(screen.queryByTestId('hex-tooltip-kind')).toBeNull();
  });
});

describe('people on the hex (2026-12-16)', () => {
  it('says a repeated line once and counts the rest', () => {
    const t = (id: string, line: string) => ({ agentId: id, visibleActivity: line, movementPhase: 'present' });
    const busy = { locationName: 'Hawkgate', murmurs: [], agentThreads: [
      t('a', 'Someone, going about their business.'), t('b', 'Someone, going about their business.'),
      t('c', 'Kael Thornweaver tends the sick.'), t('d', 'Someone, going about their business.'),
    ] } as unknown as LocationActivitySummary;
    render(<HexTooltip {...base} locationActivity={busy} />);
    expect(screen.getAllByTestId('hex-tooltip-person').map(n => n.textContent)).toEqual([
      'Someone, going about their business.', 'Kael Thornweaver tends the sick.',
    ]);
    expect(screen.getByText(/2 others/)).toBeTruthy();
  });
});
