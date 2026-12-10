// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { createRef } from 'react';
import { render } from '@testing-library/react';
import type * as THREE from 'three';
import type { MapHeldMortalVM } from '../../../../engine/views/map/heldMortals';
import type { AgentSpriteGroup } from '../../scene/AgentSpriteMesh';
import { MORTAL_ROADS, MortalRoadsOverlay, destinationRingDiameter, roadPath } from '../MortalRoadsOverlay';
import { MAP_TEXT_BANDS } from '../mapTextBands';

function held(over: Partial<MapHeldMortalVM>): MapHeldMortalVM {
  return { agentId: 'kael', name: 'Kael Thornweaver', isFirst: false, hex: { col: 3, row: 3 }, journey: null, lean: null, ...over };
}

const road = { destHex: { col: 6, row: 3 }, destName: 'Hawkgate', purpose: 'The Healer\'s Oath', hexesLeft: 3, route: [{ col: 4, row: 3 }, { col: 6, row: 3 }] };

function mount(mortals: MapHeldMortalVM[], zoomK: number = MAP_TEXT_BANDS.REALM_MIN_ZOOM, showNames = true) {
  return render(
    <MortalRoadsOverlay
      mortals={mortals}
      showNames={showNames}
      agentSpriteGroupRef={createRef<AgentSpriteGroup | null>()}
      cameraRef={createRef<THREE.OrthographicCamera | null>()}
      canvasWidth={800}
      canvasHeight={600}
      zoomK={zoomK}
    />,
  );
}

describe('MortalRoadsOverlay', () => {
  it('names a held mortal who is not the First, and leaves the First\'s name to the story marks', () => {
    const { container } = mount([held({ agentId: 'kael', isFirst: true }), held({ agentId: 'wuhaa', name: 'Wuhaa' })]);
    const names = [...container.querySelectorAll('[data-held-mortal-name]')].map(n => n.textContent);
    expect(names).toEqual(['Wuhaa']);
  });

  it('says where a walking mortal is going, how far, and for which story', () => {
    const { container } = mount([held({ isFirst: true, journey: road })]);
    expect(container.querySelector('[data-held-mortal-caption]')!.textContent).toBe('to Hawkgate · 3 hexes');
    expect(container.querySelector('[data-held-mortal-purpose]')!.textContent).toBe('for The Healer\'s Oath');
    expect(container.querySelector('[data-mortal-road-kind]')!.getAttribute('data-mortal-road-kind')).toBe('journey');
  });

  it('drops the story line at the widest zoom and keeps where they are going', () => {
    const { container } = mount([held({ journey: road })], MAP_TEXT_BANDS.REALM_MIN_ZOOM / 2);
    expect(container.querySelector('[data-held-mortal-caption]')).not.toBeNull();
    expect(container.querySelector('[data-held-mortal-purpose]')).toBeNull();
  });

  it('marks a lean as a lean', () => {
    const { container } = mount([held({ lean: { destHex: { col: 6, row: 3 }, destName: 'Hawkgate' } })]);
    expect(container.querySelector('[data-held-mortal-caption]')!.textContent).toBe('drawn toward Hawkgate');
    expect(container.querySelector('[data-mortal-road-kind]')!.getAttribute('data-mortal-road-kind')).toBe('lean');
  });

  it('rests the names while a lens names the mortals, and keeps the roads', () => {
    const { container } = mount([held({ journey: road })], MAP_TEXT_BANDS.REALM_MIN_ZOOM, false);
    expect(container.querySelector('[data-held-mortal-name]')).toBeNull();
    expect(container.querySelector('[data-held-mortal-caption]')).not.toBeNull();
  });

  it('renders nothing with no held mortals', () => {
    expect(mount([]).container.querySelector('[data-testid="mortal-roads"]')).toBeNull();
  });

  it('sizes the destination ring to the hex within its floor and ceiling, and draws a path through points', () => {
    expect(destinationRingDiameter(1)).toBe(MORTAL_ROADS.DEST_MIN_PX);
    expect(destinationRingDiameter(10_000)).toBe(MORTAL_ROADS.DEST_MAX_PX);
    expect(roadPath([{ x: 1, y: 2 }, { x: 3.25, y: 4 }])).toBe('M1.0 2.0 L3.3 4.0');
  });
});
