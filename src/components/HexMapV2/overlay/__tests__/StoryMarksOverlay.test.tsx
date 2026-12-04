// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { createRef } from 'react';
import { fireEvent, render } from '@testing-library/react';
import type * as THREE from 'three';
import type { MapStorySceneVM } from '../../../../engine/views/map/storyMarkers';
import type { AgentSpriteGroup } from '../../scene/AgentSpriteMesh';
import { STORY_MARKS, StoryMarksOverlay, firstRingDiameter, sceneStackIndex } from '../StoryMarksOverlay';
import { MAP_TEXT_BANDS } from '../mapTextBands';

function scene(over: Partial<MapStorySceneVM>): MapStorySceneVM {
  return {
    id: 'kael|star', state: 'open', hexCol: 3, hexRow: 3, title: 'The Star Pilgrim', caption: 'waits for you',
    notificationId: 'n1', agentId: 'kael', agentName: 'Kael', ...over,
  };
}

function mount(scenes: MapStorySceneVM[], zoomK: number, onSceneClick = vi.fn()) {
  const view = render(
    <StoryMarksOverlay
      first={{ agentId: 'kael', name: 'Kael Thornweaver' }}
      firstHex={{ col: 3, row: 3 }}
      scenes={scenes}
      onSceneClick={onSceneClick}
      agentSpriteGroupRef={createRef<AgentSpriteGroup | null>()}
      cameraRef={createRef<THREE.OrthographicCamera | null>()}
      canvasWidth={800}
      canvasHeight={600}
      zoomK={zoomK}
    />,
  );
  return { ...view, onSceneClick };
}

describe('StoryMarksOverlay', () => {
  it('names the First and tags an open scene with its name and wait word', () => {
    const { container } = mount([scene({})], MAP_TEXT_BANDS.REALM_MIN_ZOOM);
    expect(container.querySelector('[data-story-first-name]')!.textContent).toBe('Kael Thornweaver');
    expect(container.querySelector('[data-story-scene-title]')!.textContent).toBe('The Star Pilgrim');
    expect(container.querySelector('[data-story-scene-caption]')!.textContent).toBe('waits for you');
  });

  it('opens an open scene on click and on Enter', () => {
    const { container, onSceneClick } = mount([scene({})], MAP_TEXT_BANDS.REALM_MIN_ZOOM);
    const tag = container.querySelector('[role="button"]')!;
    fireEvent.click(tag);
    fireEvent.keyDown(tag, { key: 'Enter' });
    expect(onSceneClick.mock.calls).toEqual([['n1'], ['n1']]);
  });

  it('draws a resolved scene dimmed, with how it went, and not as a button', () => {
    const { container } = mount([scene({ state: 'resolved', caption: 'held', notificationId: null })], MAP_TEXT_BANDS.REALM_MIN_ZOOM);
    expect(container.querySelector('[role="button"]')).toBeNull();
    expect(container.querySelector('[data-story-scene-caption]')!.textContent).toBe('held');
    expect(container.querySelector('[data-story-scene-state="resolved"]')).not.toBeNull();
  });

  it('keeps the widest view small: an open scene loses its caption, a resolved one is a bare diamond', () => {
    const { container } = mount(
      [scene({}), scene({ id: 'kael|oath', state: 'resolved', caption: 'held', notificationId: null, title: "The Healer's Oath" })],
      MAP_TEXT_BANDS.REALM_MIN_ZOOM - 0.5,
    );
    const titles = [...container.querySelectorAll('[data-story-scene-title]')].map(e => e.textContent);
    expect(titles).toEqual(['The Star Pilgrim']);
    expect(container.querySelector('[data-story-scene-caption]')).toBeNull();
  });

  it('lights only a scene that waits: a sheen on the open tag, none on a resolved one', () => {
    const { container } = mount(
      [scene({}), scene({ id: 'kael|oath', state: 'resolved', caption: 'held', notificationId: null })],
      MAP_TEXT_BANDS.REALM_MIN_ZOOM,
    );
    expect(container.querySelectorAll('[data-story-scene-sheen]')).toHaveLength(1);
    expect(container.querySelector('[data-story-scene-state="resolved"] .story-mark-light')).toBeNull();
    expect(container.querySelectorAll('[data-story-scene-state="open"] .story-mark-light').length).toBeGreaterThan(1);
  });

  it('renders nothing with no First and no scenes', () => {
    const { container } = render(
      <StoryMarksOverlay
        first={null} firstHex={null} scenes={[]}
        agentSpriteGroupRef={createRef<AgentSpriteGroup | null>()}
        cameraRef={createRef<THREE.OrthographicCamera | null>()}
        canvasWidth={800} canvasHeight={600} zoomK={3}
      />,
    );
    expect(container.firstChild).toBeNull();
  });
});

describe('story mark helpers', () => {
  it('stacks scenes that share a hex and leaves others on the ground', () => {
    expect(sceneStackIndex([scene({}), scene({ id: 'b' }), scene({ id: 'c', hexCol: 9 })])).toEqual([0, 1, 0]);
  });

  it('keeps the ring between its smallest and largest size', () => {
    expect(firstRingDiameter(4)).toBe(STORY_MARKS.FIRST_RING_MIN_PX);
    expect(firstRingDiameter(40)).toBe(40 + 2 * STORY_MARKS.FIRST_RING_PAD_PX);
    expect(firstRingDiameter(900)).toBe(STORY_MARKS.FIRST_RING_MAX_PX);
  });
});
