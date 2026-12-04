/**
 * The painted ground (THR-2282).
 *
 * WebGL cannot run here, so these tests pin what can be checked without it: the per-hex
 * data the shader reads, the fail-soft paths, the mesh's slot in the scene, and that the
 * shader encodes its output (the bug that once drew the uncharted cover near-black).
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as THREE from 'three';
import type { HexTile, TerrainType } from '../../../../types';
import {
  PAINTED_GROUND_CONSTANTS,
  TERRAIN_FEATURES,
  bakePaintedGround,
  createGrainTexture,
  buildPaintedGroundData,
  paintedGroundBakeSize,
  createPaintedGroundMesh,
} from '../PaintedGroundMesh';
import { createRiverFieldMesh } from '../RiverMesh';
import { DUSK } from '../../palette/paletteTheme';
import { setActivePalette } from '../../palette/activePalette';
import { hexToThreeColor } from '../../palette/colorUtils';
import { SEA_LEVEL } from '../../../../engine/worldgen/constants';

function tile(col: number, row: number, terrain: string, elevation = 0.6): HexTile {
  return { coord: { col, row }, geoParams: { elevation, temperature: 0.5, moisture: 0.5 }, terrain: terrain as TerrainType } as HexTile;
}
const at = (cols: number, col: number, row: number): number => (row * cols + col) * 4;
const look = DUSK.paintedGround!;

beforeEach(() => setActivePalette('dusk'));
afterEach(() => setActivePalette('dusk'));

describe('buildPaintedGroundData', () => {
  it('packs the theme colour and the elevation of each land hex', () => {
    const data = buildPaintedGroundData([tile(1, 0, 'grassland', 0.6)], 2, 1);
    const [r, g, b] = hexToThreeColor(DUSK.terrainOverrides['grassland']);
    const o = at(2, 1, 0);
    expect([...data.colorElev.slice(o, o + 3)]).toEqual([r, g, b].map(v => Math.round(v * 255)));
    expect(data.colorElev[o + 3]).toBe(Math.round(0.6 * 255));
    expect(data.features[o]).toBe(0);
  });

  it('follows the active theme, so a palette switch recolours the ground', () => {
    const dusk = buildPaintedGroundData([tile(0, 0, 'grassland')], 1, 1);
    setActivePalette('dark-parchment');
    const cool = buildPaintedGroundData([tile(0, 0, 'grassland')], 1, 1);
    expect([...cool.colorElev.slice(0, 3)]).not.toEqual([...dusk.colorElev.slice(0, 3)]);
  });

  it('flags sea and lake hexes, and draws a lake below sea level', () => {
    const tiles = [tile(0, 0, 'ocean', 0.1), tile(1, 0, 'grassland', 0.7)];
    const data = buildPaintedGroundData(tiles, 2, 1, Int16Array.from([-1, 0]));
    expect(data.features[at(2, 0, 0)]).toBe(PAINTED_GROUND_CONSTANTS.WATER_FLAG_SEA);
    expect(data.features[at(2, 1, 0)]).toBe(PAINTED_GROUND_CONSTANTS.WATER_FLAG_LAKE);
    expect(data.colorElev[at(2, 1, 0) + 3] / 255).toBeLessThan(SEA_LEVEL);
  });

  it('carries each terrain surface character', () => {
    const data = buildPaintedGroundData([tile(0, 0, 'mountains'), tile(1, 0, 'dense_forest')], 2, 1);
    expect(data.features[at(2, 0, 0) + 1]).toBe(Math.round(TERRAIN_FEATURES['mountains'][0] * 255));
    expect(data.features[at(2, 1, 0) + 2]).toBe(Math.round(TERRAIN_FEATURES['dense_forest'][1] * 255));
  });

  it('is deterministic', () => {
    const tiles = [tile(0, 0, 'hills'), tile(1, 1, 'ocean', 0.2), tile(2, 0, 'sand_dunes')];
    const a = buildPaintedGroundData(tiles, 3, 2);
    const b = buildPaintedGroundData(tiles, 3, 2);
    expect([...a.colorElev]).toEqual([...b.colorElev]);
    expect([...a.features]).toEqual([...b.features]);
  });

  it('fails soft: unknown terrain, missing geoParams, off-grid tiles and an empty grid', () => {
    const odd = { coord: { col: 0, row: 0 }, terrain: 'not_a_terrain' } as unknown as HexTile;
    const data = buildPaintedGroundData([odd, tile(9, 9, 'grassland'), tile(-1, 0, 'grassland')], 1, 1);
    const [r] = hexToThreeColor(DUSK.fallbackTerrainColor);
    expect(data.colorElev[0]).toBe(Math.round(r * 255));
    expect(data.colorElev[3]).toBe(Math.round(SEA_LEVEL * 255));
    expect([...data.features.slice(0, 4)]).toEqual([0, 0, 0, 0]);
    const empty = buildPaintedGroundData([], 0, 0);
    expect(empty.cols).toBe(1);
    expect(empty.rows).toBe(1);
  });
});

describe('createPaintedGroundMesh', () => {
  it('takes the flat fill slot and covers the grid', () => {
    const { mesh, dispose } = createPaintedGroundMesh([tile(0, 0, 'grassland'), tile(3, 2, 'hills')], 4, 3, 42, look);
    expect(mesh.name).toBe('PaintedGround');
    expect(mesh.visible).toBe(true);
    expect(mesh.renderOrder).toBe(PAINTED_GROUND_CONSTANTS.RENDER_ORDER);
    expect(mesh.position.z).toBe(PAINTED_GROUND_CONSTANTS.Z);
    mesh.geometry.computeBoundingBox();
    expect(mesh.geometry.boundingBox!.max.x - mesh.geometry.boundingBox!.min.x).toBeGreaterThan(0);
    dispose();
  });

  it('passes the look and the theme water colours to the shader', () => {
    const { mesh, dispose } = createPaintedGroundMesh([tile(0, 0, 'grassland')], 1, 1, 42, look);
    const u = (mesh.material as THREE.ShaderMaterial).uniforms;
    expect(u.uExposure.value).toBe(look.exposure);
    expect(u.uRelief.value).toBe(look.relief);
    expect(u.uLandBlendSharp.value).toBe(look.landBlendSharpness);
    const [dr] = hexToThreeColor(DUSK.waterOverrides['deep_ocean']);
    expect((u.uWaterDeep.value as THREE.Vector3).x).toBeCloseTo(dr, 6);
    dispose();
  });

  it('the grain tile is deterministic and tiles', () => {
    const a = createGrainTexture();
    const b = createGrainTexture();
    expect([...(a.image.data as Uint8Array).slice(0, 64)]).toEqual([...(b.image.data as Uint8Array).slice(0, 64)]);
    expect(a.wrapS).toBe(THREE.RepeatWrapping);
    expect(a.image.width).toBe(PAINTED_GROUND_CONSTANTS.GRAIN_TEXTURE_SIZE);
    a.dispose();
    b.dispose();
  });

  it('encodes its output for the screen', () => {
    const { mesh, dispose } = createPaintedGroundMesh([tile(0, 0, 'grassland')], 1, 1, 42, look);
    expect((mesh.material as THREE.ShaderMaterial).fragmentShader).toContain('#include <colorspace_fragment>');
    dispose();
  });

  it('an empty world builds an invisible mesh', () => {
    const { mesh, dispose } = createPaintedGroundMesh([], 0, 0, 1, look);
    expect(mesh.visible).toBe(false);
    dispose();
  });
});

describe('the one-time bake', () => {
  it('sizes the picture by density, capped by the constant and by the card', () => {
    const K = PAINTED_GROUND_CONSTANTS;
    expect(paintedGroundBakeSize(100, 50, 16384)).toEqual({ width: 100 * K.BAKE_TEXELS_PER_UNIT, height: 50 * K.BAKE_TEXELS_PER_UNIT });
    const big = paintedGroundBakeSize(2000, 1000, 16384);
    expect(big).toEqual({ width: K.BAKE_MAX_SIZE, height: K.BAKE_MAX_SIZE / 2 });
    const weakCard = paintedGroundBakeSize(2000, 1000, 2048);
    expect(weakCard).toEqual({ width: 2048, height: 1024 });
  });

  it('never returns an empty picture', () => {
    expect(paintedGroundBakeSize(0, 0, 0)).toEqual({ width: 1, height: 1 });
  });

  it('a renderer that throws leaves the ground on the live shader (fail-soft)', () => {
    const ground = createPaintedGroundMesh([tile(0, 0, 'grassland')], 1, 1, 42, look);
    const shader = ground.mesh.material;
    const brokenRenderer = {
      capabilities: { maxTextureSize: 4096, getMaxAnisotropy: () => 1 },
      getRenderTarget: () => null,
      getClearColor: () => undefined,
      getClearAlpha: () => 1,
      setRenderTarget: () => { throw new Error('context lost'); },
      setClearColor: () => undefined,
    } as unknown as THREE.WebGLRenderer;
    const warn = console.warn;
    console.warn = () => undefined;
    let baked = true;
    let threw = false;
    try { baked = bakePaintedGround(ground, brokenRenderer); } catch { threw = true; } finally { console.warn = warn; }
    expect(baked).toBe(false);
    expect(ground.baked).toBe(false);
    expect(ground.mesh.material).toBe(shader);
    void threw;
    ground.dispose();
  });

  it('a scene rebuild reuses the kept picture instead of painting again', () => {
    const tiles = [tile(0, 0, 'grassland'), tile(1, 0, 'forest')];
    let renders = 0;
    let readbacks = 0;
    const renderer = {
      capabilities: { maxTextureSize: 4096, getMaxAnisotropy: () => 1 },
      getRenderTarget: () => null,
      getClearColor: () => undefined,
      getClearAlpha: () => 1,
      setRenderTarget: () => undefined,
      setClearColor: () => undefined,
      clear: () => undefined,
      render: () => { renders++; },
      readRenderTargetPixels: (_t: unknown, _x: number, _y: number, _w: number, _h: number, buf: Uint8Array) => {
        readbacks++;
        buf.fill(7);
      },
      getContext: () => ({ isContextLost: () => false }),
    } as unknown as THREE.WebGLRenderer;
    const cache = { current: null as null | { key: string; width: number; height: number; pixels: Uint8Array } };

    const first = createPaintedGroundMesh(tiles, 2, 1, 42, look);
    expect(bakePaintedGround(first, renderer, cache)).toBe(true);
    expect(renders).toBe(1);
    expect(cache.current?.key).toBe(first.key);
    first.dispose();

    // Same land, new scene (a road or border changed): no second paint.
    const second = createPaintedGroundMesh(tiles, 2, 1, 42, look);
    expect(second.key).toBe(first.key);
    expect(bakePaintedGround(second, renderer, cache)).toBe(true);
    expect(renders).toBe(1);
    expect(readbacks).toBe(1);
    const uniforms = (second.mesh.material as THREE.ShaderMaterial).uniforms;
    expect((uniforms.uPicture.value as THREE.DataTexture).image.data).toBe(cache.current?.pixels);
    second.dispose();

    // Different land: painted again.
    const third = createPaintedGroundMesh([tile(0, 0, 'desert'), tile(1, 0, 'forest')], 2, 1, 42, look);
    expect(third.key).not.toBe(first.key);
    expect(bakePaintedGround(third, renderer, cache)).toBe(true);
    expect(renders).toBe(2);
    third.dispose();
  });

  it('rivers painted into the ground are part of the picture, and a changed river paints again', () => {
    const tiles = [tile(0, 0, 'grassland'), tile(1, 0, 'grassland'), tile(2, 0, 'ocean', 0.1)];
    let renders = 0;
    const renderer = {
      capabilities: { maxTextureSize: 4096, getMaxAnisotropy: () => 1 },
      getRenderTarget: () => null,
      getClearColor: () => undefined,
      getClearAlpha: () => 1,
      setRenderTarget: () => undefined,
      setClearColor: () => undefined,
      clear: () => undefined,
      render: () => { renders++; },
      readRenderTargetPixels: (_t: unknown, _x: number, _y: number, _w: number, _h: number, buf: Uint8Array) => { buf.fill(7); },
      getContext: () => ({ isContextLost: () => false }),
    } as unknown as THREE.WebGLRenderer;
    const cache = { current: null as null | { key: string; width: number; height: number; pixels: Uint8Array } };
    const river = (hexes: Array<{ col: number; row: number }>) =>
      createRiverFieldMesh([{ id: 'r', hexes }], tiles, 42)!;

    const first = createPaintedGroundMesh(tiles, 3, 1, 42, look);
    expect(first.riversPainted).toBe(false);
    const fieldA = river([{ col: 0, row: 0 }, { col: 1, row: 0 }, { col: 2, row: 0 }]);
    expect(bakePaintedGround(first, renderer, cache, fieldA)).toBe(true);
    expect(first.riversPainted).toBe(true);
    expect(renders).toBe(2); // the river field, then the ground
    expect(cache.current?.key).not.toBe(first.key);
    first.dispose();

    // Same land and same river in a new scene: the kept picture is reused.
    const second = createPaintedGroundMesh(tiles, 3, 1, 42, look);
    expect(bakePaintedGround(second, renderer, cache, river([{ col: 0, row: 0 }, { col: 1, row: 0 }, { col: 2, row: 0 }]))).toBe(true);
    expect(renders).toBe(2);
    expect(second.riversPainted).toBe(true);
    second.dispose();

    // A different river: painted again.
    const third = createPaintedGroundMesh(tiles, 3, 1, 42, look);
    expect(bakePaintedGround(third, renderer, cache, river([{ col: 1, row: 0 }, { col: 2, row: 0 }]))).toBe(true);
    expect(renders).toBe(4);
    third.dispose();

    // No river field: the ground alone, and the caller keeps the overlay.
    const fourth = createPaintedGroundMesh(tiles, 3, 1, 42, look);
    expect(bakePaintedGround(fourth, renderer, cache)).toBe(true);
    expect(fourth.riversPainted).toBe(false);
    fourth.dispose();
  });

  it('a context lost during the bake is not kept as the picture (fail-soft)', () => {
    const ground = createPaintedGroundMesh([tile(0, 0, 'grassland')], 1, 1, 42, look);
    const shader = ground.mesh.material;
    const renderer = {
      capabilities: { maxTextureSize: 4096, getMaxAnisotropy: () => 1 },
      getRenderTarget: () => null,
      getClearColor: () => undefined,
      getClearAlpha: () => 1,
      setRenderTarget: () => undefined,
      setClearColor: () => undefined,
      clear: () => undefined,
      render: () => undefined,
      readRenderTargetPixels: () => undefined,
      getContext: () => ({ isContextLost: () => true }),
    } as unknown as THREE.WebGLRenderer;
    const cache = { current: null };
    const warn = console.warn;
    console.warn = () => undefined;
    try { expect(bakePaintedGround(ground, renderer, cache)).toBe(false); } finally { console.warn = warn; }
    expect(cache.current).toBeNull();
    expect(ground.mesh.material).toBe(shader);
    ground.dispose();
  });

  it('the seed and the look are part of the picture key', () => {
    const tiles = [tile(0, 0, 'grassland')];
    const a = createPaintedGroundMesh(tiles, 1, 1, 42, look);
    const b = createPaintedGroundMesh(tiles, 1, 1, 43, look);
    const c = createPaintedGroundMesh(tiles, 1, 1, 42, { ...look, brush: look.brush + 0.1 });
    expect(b.key).not.toBe(a.key);
    expect(c.key).not.toBe(a.key);
    a.dispose(); b.dispose(); c.dispose();
  });

  it('an empty world is not baked', () => {
    const ground = createPaintedGroundMesh([], 0, 0, 1, look);
    expect(bakePaintedGround(ground, {} as THREE.WebGLRenderer)).toBe(false);
    ground.dispose();
  });
});
