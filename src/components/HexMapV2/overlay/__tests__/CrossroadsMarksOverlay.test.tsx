// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { createRef } from 'react';
import { fireEvent, render } from '@testing-library/react';
import type * as THREE from 'three';
import type { AgentSpriteGroup } from '../../scene/AgentSpriteMesh';
import { CrossroadsMarksOverlay, roadSpreadIndex, type CrossroadsMapMarks } from '../CrossroadsMarksOverlay';

const marks: CrossroadsMapMarks = {
  agentId: 'kael',
  mortalHex: { col: 2, row: 2 },
  roads: [
    { rank: 0, hex: { col: 5, row: 2 }, title: 'The Harvest Bounty', marked: false },
    { rank: 2, hex: { col: 3, row: 3 }, title: 'Shore Up Shelter', marked: true },
  ],
};

function mount(onPressRank = vi.fn(), onHoverRank = vi.fn()) {
  return render(
    <CrossroadsMarksOverlay
      marks={marks}
      hoveredRank={null}
      onHoverRank={onHoverRank}
      onPressRank={onPressRank}
      agentSpriteGroupRef={createRef<AgentSpriteGroup | null>()}
      cameraRef={createRef<THREE.OrthographicCamera | null>()}
      canvasWidth={800}
      canvasHeight={600}
      zoomK={1}
    />,
  );
}

describe('CrossroadsMarksOverlay', () => {
  it('numbers each road as the panel does (rank + 1)', () => {
    const { container } = mount();
    const discs = [...container.querySelectorAll('[data-crossroads-mark]')];
    expect(discs.map(d => d.getAttribute('data-crossroads-mark'))).toEqual(['0', '2']);
    expect(discs.map(d => d.textContent)).toEqual(['1', '3']);
  });

  it('pressing a mark asks for that road', () => {
    const press = vi.fn();
    const { container } = mount(press);
    fireEvent.click(container.querySelector('[data-crossroads-mark="2"] button')!);
    expect(press).toHaveBeenCalledWith(2);
  });
});

describe('roadSpreadIndex', () => {
  it('stands roads that share a hex side by side', () => {
    const a = { hex: { col: 1, row: 1 } };
    const b = { hex: { col: 4, row: 1 } };
    expect(roadSpreadIndex([a, b, a])).toEqual([
      { index: 0, count: 2 },
      { index: 0, count: 1 },
      { index: 1, count: 2 },
    ]);
  });
});
