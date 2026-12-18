// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';

vi.mock('../../../../engine/intentionReading', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return { ...actual, canReadIntention: () => ({ readable: true, secret: false }) };
});

import { WorldGraph } from '../../../../engine/graph';
import type { GameState } from '../../../../types/gameState';
import { buildMapCrossroads } from '../../../../engine/views/map/crossroadsRoads';
import type { CardActHandlers } from '../../../shared/CardActStrip';
import { CROSSROADS_MAP_PANEL } from '../../../../data/crossroads-content';
import { CrossroadsMapPanel } from '../CrossroadsMapPanel';

function makeVm(withGod = false) {
  const g = new WorldGraph();
  g.addNode({ id: 'god', type: 'actor', name: 'The God', properties: { actorType: 'ascendant' } });
  g.addNode({ id: 'home', type: 'location', name: 'Hawk-crest', properties: { hexCol: 2, hexRow: 2 } });
  g.addNode({ id: 'greyford', type: 'location', name: 'Greyford', properties: { hexCol: 5, hexRow: 2 } });
  g.addNode({
    id: 'kael', type: 'actor', name: 'Kael',
    properties: {
      actorType: 'individual',
      crossroads: {
        tick: 9,
        options: [
          { family: 'encounter', templateId: 'duel', targetId: 'greyford', score: 1, reach: 'iron' },
          { family: 'encounter', templateId: 'feast', targetId: 'home', score: 0.9, reach: 'gold' },
        ],
      },
    },
  });
  g.addEdge({ id: 'at', source: 'kael', target: 'home', type: 'located_at', properties: {} });
  g.addEdge({ id: 'thr', source: 'god', target: 'kael', type: 'thread', properties: { bondReception: 'devotion' } });
  if (withGod) {
    // The god's presence stands at Hawk-crest and the god holds Greyford.
    g.addNode({ id: 'presence', type: 'actor', name: 'Presence', properties: { actorType: 'individual' } });
    g.addEdge({ id: 'av', source: 'presence', target: 'god', type: 'avatar_of', properties: {} });
    g.addEdge({ id: 'pat', source: 'presence', target: 'home', type: 'located_at', properties: {} });
    g.addEdge({ id: 'ctl', source: 'god', target: 'greyford', type: 'controls', properties: {} });
  }
  const state = {
    tick: 10, graph: g, ascendantId: 'god',
    essencePool: { force: 10, life: 10, energy: 10, matter: 10, mind: 10, spirit: 10, time: 10, entropy: 10 },
  } as unknown as GameState;
  return buildMapCrossroads(state, 'kael')!;
}

const handlers: CardActHandlers = { fire: vi.fn(() => ({ ok: true })) as never, lift: vi.fn(() => ({ ok: true })) as never };

function mount(armRequest: { rank: number; seq: number } | null = null) {
  return render(<CrossroadsMapPanel vm={makeVm()} handlers={handlers} hoveredRank={null} onHoverRank={() => {}} armRequest={armRequest} />);
}

describe('CrossroadsMapPanel', () => {
  it('lists each road on one line with where it leads and how far, and says the mortal cannot be walked', () => {
    const { container, getByTestId } = mount();
    const where = [...container.querySelectorAll('[data-crossroads-road-where]')].map(n => n.textContent);
    expect(where[0]).toContain('Greyford · 3 hexes away');
    expect(where[1]).toContain('Hawk-crest · here');
    expect(getByTestId('crossroads-map-panel-hint').textContent).toBe(CROSSROADS_MAP_PANEL.hint);
    expect(container.querySelector('[data-crossroads-road-open]')).toBeNull();
  });

  it('opens one road at a time', () => {
    const { container } = mount();
    fireEvent.click(container.querySelector('[data-crossroads-road-toggle="0"]')!);
    expect(container.querySelector('[data-crossroads-road-open]')!.getAttribute('data-crossroads-road')).toBe('0');
    fireEvent.click(container.querySelector('[data-crossroads-road-toggle="1"]')!);
    const open = [...container.querySelectorAll('[data-crossroads-road-open]')];
    expect(open.map(n => n.getAttribute('data-crossroads-road'))).toEqual(['1']);
  });

  it('a mark pressed on the map opens that road', () => {
    const { container } = mount({ rank: 1, seq: 1 });
    expect(container.querySelector('[data-crossroads-road-open]')!.getAttribute('data-crossroads-road')).toBe('1');
  });

  it('folds to its heading', () => {
    const { container, getByTestId } = mount();
    fireEvent.click(getByTestId('crossroads-map-panel-fold'));
    expect(container.querySelector('[data-crossroads-road]')).toBeNull();
  });

  it('marks each road with the circle, gold inside and dim outside, and the keep on held ground', () => {
    const { container } = render(<CrossroadsMapPanel vm={makeVm(true)} handlers={handlers} hoveredRank={null} onHoverRank={() => {}} armRequest={null} />);
    const circles = [...container.querySelectorAll('[data-crossroads-road-circle]')];
    expect(circles.map(n => n.getAttribute('data-crossroads-road-circle'))).toEqual(['outside', 'inside']);
    expect(circles[0].getAttribute('aria-label')).toContain('2 hexes outside it');
    const keeps = [...container.querySelectorAll('[data-crossroads-road-held-ground]')];
    expect(keeps).toHaveLength(1);
    expect(keeps[0].getAttribute('aria-label')).toContain('by Greyford');
  });

  it('shows neither mark when the god has no presence and holds nothing', () => {
    const { container } = mount();
    expect(container.querySelector('[data-crossroads-road-circle]')).toBeNull();
    expect(container.querySelector('[data-crossroads-road-held-ground]')).toBeNull();
  });
});
