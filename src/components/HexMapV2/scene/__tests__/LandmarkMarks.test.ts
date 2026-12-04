/**
 * The painted landmarks. No canvas exists here, so the painters run against a recording
 * context: every kind must paint, paint the same thing twice, and stay inside its box.
 */
import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import {
  LANDMARK_CONSTANTS,
  LANDMARK_KIND_BY_TYPE,
  LANDMARK_SPECS,
  createLandmarkCanvasCache,
  farLandmarkBoost,
  landmarkCanvas,
  landmarkKindFor,
  landmarkVariant,
  paintLandmark,
  type LandmarkKind,
} from '../LandmarkMarks';
import {
  createLocationIconMesh,
  landmarkLabelDrop,
  scaleFarLandmarks,
  type LocationNode,
} from '../LocationIconMesh';

// A canvas with no 2D context, as in a headless test: the carved icons build blank
// textures on it, and no landmark can be painted unless the cache already holds it.
vi.stubGlobal('document', {
  createElement: () => ({ width: 0, height: 0, getContext: () => null }),
});

/** A 2D context that records every call and every x coordinate passed to a path. */
function recordingContext(): { ctx: CanvasRenderingContext2D; calls: string[] } {
  const calls: string[] = [];
  const gradient = { addColorStop: () => undefined };
  const ctx = new Proxy({} as Record<string, unknown>, {
    get(target, prop: string) {
      if (prop === 'createRadialGradient') return () => gradient;
      if (prop in target) return target[prop];
      return (...args: unknown[]) => { calls.push(`${prop}(${args.map(a => (typeof a === 'number' ? a.toFixed(3) : '')).join(',')})`); };
    },
    set(target, prop: string, value) { target[prop] = value; return true; },
  });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls };
}

const KINDS = Object.keys(LANDMARK_SPECS) as LandmarkKind[];

describe('landmark kinds', () => {
  it('every mapped location type points at a kind that has a size and a painter', () => {
    for (const kind of Object.values(LANDMARK_KIND_BY_TYPE)) {
      expect(LANDMARK_SPECS[kind]).toBeDefined();
    }
  });

  it('a type with no landmark keeps its carved icon', () => {
    expect(landmarkKindFor('city')).toBe('city');
    expect(landmarkKindFor('place_of_power')).toBe('wonder');
    expect(landmarkKindFor('cavern')).toBeNull();
    expect(landmarkKindFor('toString')).toBeNull();
  });

  it('a place keeps the same drawing every time', () => {
    expect(landmarkVariant('Ardenmor Keep')).toBe(landmarkVariant('Ardenmor Keep'));
    expect(landmarkVariant('Ardenmor Keep')).toBeLessThan(LANDMARK_CONSTANTS.VARIANTS);
    const seen = new Set(['Ardenmor Keep', 'Wraithwood', 'Thornhaven', 'Silverborough', 'Meadowcity', 'Hawk-crest'].map(landmarkVariant));
    expect(seen.size).toBeGreaterThan(1);
  });
});

describe('paintLandmark', () => {
  it('paints every kind, the same way each time', () => {
    for (const kind of KINDS) {
      const a = recordingContext();
      const b = recordingContext();
      paintLandmark(a.ctx, kind, 1, 384);
      paintLandmark(b.ctx, kind, 1, 384);
      expect(a.calls.length, kind).toBeGreaterThan(10);
      expect(a.calls, kind).toEqual(b.calls);
    }
  });

  it('gives a kind more than one drawing', () => {
    const a = recordingContext();
    const b = recordingContext();
    paintLandmark(a.ctx, 'city', 0, 384);
    paintLandmark(b.ctx, 'city', 1, 384);
    expect(a.calls).not.toEqual(b.calls);
  });
});

describe('landmarkCanvas', () => {
  it('gives nothing where no canvas can be drawn, so the carved icon is kept (fail-soft)', () => {
    expect(landmarkCanvas('city', 0, createLandmarkCanvasCache())).toBeNull();
  });

  it('hands back the kept canvas instead of painting again', () => {
    const cache = createLandmarkCanvasCache();
    const kept = {} as HTMLCanvasElement;
    cache.canvases.set('city:0', kept);
    expect(landmarkCanvas('city', 0, cache)).toBe(kept);
  });
});

describe('farLandmarkBoost', () => {
  it('is 1 at the regional zoom and closer, grows when zoomed out, and is capped', () => {
    expect(farLandmarkBoost(LANDMARK_CONSTANTS.FAR_BOOST_FULL_ZOOM)).toBe(1);
    expect(farLandmarkBoost(20)).toBe(1);
    expect(farLandmarkBoost(3)).toBeGreaterThan(1);
    expect(farLandmarkBoost(0.2)).toBe(LANDMARK_CONSTANTS.FAR_BOOST_MAX);
    expect(farLandmarkBoost(0)).toBe(1);
    expect(farLandmarkBoost(Number.NaN)).toBe(1);
  });
});

describe('landmarks on the map', () => {
  /** A cache that already holds every canvas, standing in for the browser's painting. */
  function fullCache() {
    const cache = createLandmarkCanvasCache();
    for (const kind of KINDS) {
      for (let v = 0; v < LANDMARK_CONSTANTS.VARIANTS; v++) cache.canvases.set(`${kind}:${v}`, {} as HTMLCanvasElement);
    }
    cache.canvases.set('pennant', {} as HTMLCanvasElement);
    return cache;
  }
  const places: LocationNode[] = [
    { locationType: 'capital', hexCol: 1, hexRow: 1, name: 'Wraithwood', isCapital: true },
    { locationType: 'city', hexCol: 4, hexRow: 2, name: 'Horsepolis' },
    { locationType: 'hamlet', hexCol: 6, hexRow: 2, name: 'Long Den' },
    { locationType: 'cavern', hexCol: 8, hexRow: 2, name: 'The Deep' },
    { locationType: 'standing_stones', hexCol: 9, hexRow: 4, name: 'Old Ring', isAnomalyLocation: true, discoveredByExploration: true },
  ];
  const kindsIn = (group: THREE.Group): string[] =>
    group.children.map(c => (c.userData as { landmarkKind?: string }).landmarkKind ?? 'icon');

  it('big places go to the far group, small ones stay with the icons, a capital flies a pennant', () => {
    const farGroup = new THREE.Group();
    const group = createLocationIconMesh(places, () => '#3366cc', { cache: fullCache(), farGroup });
    expect(kindsIn(farGroup).sort()).toEqual(['capital', 'city', 'pennant']);
    // The hamlet is painted; the cavern and the anomaly keep their carved icons.
    expect(kindsIn(group).sort()).toEqual(['hamlet', 'icon', 'icon']);
    const pennant = farGroup.children.find(c => c.userData.landmarkKind === 'pennant') as THREE.Sprite;
    expect((pennant.material as THREE.SpriteMaterial).color.getHexString()).toBe('3366cc');
  });

  it('with no canvas to paint on, every place keeps its carved icon', () => {
    const farGroup = new THREE.Group();
    const group = createLocationIconMesh(places, undefined, { cache: createLandmarkCanvasCache(), farGroup });
    expect(farGroup.children).toHaveLength(0);
    expect(kindsIn(group).every(k => k === 'icon')).toBe(true);
  });

  it('without the landmark option nothing changes', () => {
    const group = createLocationIconMesh(places);
    expect(kindsIn(group).every(k => k === 'icon')).toBe(true);
  });

  it('a far mark grows around its ground line, and its pennant stays on the pole', () => {
    const farGroup = new THREE.Group();
    createLocationIconMesh(places, undefined, { cache: fullCache(), farGroup });
    const capital = farGroup.children.find(c => c.userData.landmarkKind === 'capital') as THREE.Sprite;
    const pennant = farGroup.children.find(c => c.userData.landmarkKind === 'pennant') as THREE.Sprite;
    const groundY = capital.position.y;
    const riseBefore = pennant.position.y - groundY;
    scaleFarLandmarks(farGroup, 1.5);
    expect(capital.position.y).toBe(groundY);
    expect(capital.scale.x).toBeCloseTo((capital.userData.baseSize as number) * 1.5);
    expect(pennant.position.y - groundY).toBeCloseTo(riseBefore * 1.5);
    scaleFarLandmarks(farGroup, 1);
    expect(pennant.position.y - groundY).toBeCloseTo(riseBefore);
  });

  it('a name hangs lower under a landmark that has grown', () => {
    expect(landmarkLabelDrop('cavern', true, 1)).toBeNull();
    const near = landmarkLabelDrop('city', true, 1)!;
    expect(near).toBeGreaterThan(0);
    expect(landmarkLabelDrop('city', true, 1.5)!).toBeGreaterThan(near);
    expect(landmarkLabelDrop('hamlet', false, 1.5)).toBe(landmarkLabelDrop('hamlet', false, 1));
  });
});
