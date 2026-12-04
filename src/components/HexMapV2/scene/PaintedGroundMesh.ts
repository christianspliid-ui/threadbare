/**
 * PaintedGroundMesh.ts — the map's ground as one painted, lit surface (THR-2282).
 *
 * One world-space plane draws the whole map's ground per pixel instead of one flat
 * colour per hex: terrain colours blend across hex edges along a noise-warped boundary,
 * elevation is lit by a low directional light, and a procedural brush layer breaks the
 * surface up. It takes the flat fill's slot; HexMapV2 hides the fill, coastline overlay,
 * terrain symbols and elevation ticks while it draws.
 *
 * Drawn when the active palette theme carries a `paintedGround` look (the default Dusk
 * theme does). A theme without one keeps the flat fill (NFP #6).
 *
 * NFP #1: the look's tunables live in PAINTED_GROUND_CONSTANTS, TERRAIN_FEATURES and the
 *         theme (`PaintedGroundLook`, terrain and water colours). The noise scales and
 *         brush weights inside the shader are its texture recipe, not look tunables.
 * NFP #3: deterministic — the only inputs are tiles, seed and world position.
 * NFP #4: an empty grid builds an invisible mesh; an unknown terrain takes the theme's
 *         fallback colour and no surface character.
 */

import * as THREE from 'three';
import type { HexTile } from '../../../types';
import { HEX_SCALE_X, HEX_SCALE_Y } from '../../../lib/hexMath';
import { isWaterTerrain } from '../../../engine/coastline';
import { SEA_LEVEL } from '../../../engine/worldgen/constants';
import { hexToThreeColor, resolveTerrainColorHex } from '../palette/colorUtils';
import { getActivePalette } from '../palette/activePalette';
import type { PaintedGroundLook } from '../palette/paletteTheme';
import { WATER_PALETTE } from '../palette/waterPalette';
import { HEX_CONSTANTS } from './HexFillMesh';
import { LAYER_Z, RENDER_ORDER } from './RenderLayers';

// ── Tunables ─────────────────────────────────────────────────────────────────

export const PAINTED_GROUND_CONSTANTS = {
  /** Takes the flat fill's slot: the fill and coastline overlay are hidden while this draws. */
  Z: LAYER_Z.HEX_FILL,
  RENDER_ORDER: RENDER_ORDER.HEX_FILL,
  /** World units of plane beyond the outermost hex centres. */
  PADDING: HEX_CONSTANTS.HEX_SIZE * 1.2,
  /** How far (in hex radii) fine noise pushes a terrain boundary around. */
  WARP_AMOUNT: 0.42,
  /**
   * How far (in hex radii) a broad, slow noise pushes a terrain boundary around. Its
   * wavelength spans several hexes, so at whole-world zoom an edge wanders instead of
   * stepping along hex sides.
   */
  BROAD_WARP_AMOUNT: 0.5,
  /** Falloff of the soft field whose half-way contour is the waterline: lower = rounder coast. */
  SHORE_SHARPNESS: 2.2,
  /** How far noise shifts that contour (as a share of the field), so straight coasts wander. */
  SHORE_WANDER: 0.3,
  /** How strongly the world's elevation, and the fine surface detail, tilt the lit surface. */
  MACRO_RELIEF_GAIN: 30.0,
  DETAIL_RELIEF_GAIN: 1.5,
  /** World units between the height samples the elevation slope is measured across. */
  MACRO_SLOPE_STEP: 0.6,
  /**
   * The canvas tooth drawn live over the baked picture: its strength, how many world
   * units one tile of the grain spans, and the grain tile's size in pixels. It keeps a
   * close zoom crisp where the picture itself is magnified.
   */
  GRAIN_STRENGTH: 0.07,
  GRAIN_WORLD_SPAN: 6.0,
  GRAIN_TEXTURE_SIZE: 128,
  /** Reach of one hex's colour, in hex radii: beyond it the hex adds nothing to a pixel. */
  BLEND_REACH: 1.75,
  /** The water share at which land gives way to water, and half the width of that band. */
  SHORE_LEVEL: 0.5,
  SHORE_HALF_BAND: 0.06,
  /** How much the wet strip on the land side of the waterline darkens the ground. */
  WET_STRIP_DARKEN: 0.35,
  /** Where the wet strip starts and ends on the land side, as distances below SHORE_LEVEL. */
  WET_STRIP_START: 0.2,
  WET_STRIP_END: 0.03,
  /** Where the shallows' lightening starts and fades out, as distances above SHORE_LEVEL. */
  SHALLOWS_START: 0.02,
  SHALLOWS_END: 0.25,
  /** The pale line at the waterline: offset into the water, half-width, strength. */
  FOAM_OFFSET: 0.035,
  FOAM_HALF_WIDTH: 0.035,
  FOAM_STRENGTH: 0.55,
  /**
   * The ground is painted once into a picture when the map is built (`bakePaintedGround`),
   * then drawn as that picture: this many picture pixels per world unit, at most...
   */
  BAKE_TEXELS_PER_UNIT: 8,
  /** ...and never wider or taller than this (or the graphics card's own limit, if lower). */
  BAKE_MAX_SIZE: 4096,
  /** How far (in hex radii) the paint runs past the outermost hexes' outline, so no seam shows under the cover. */
  WORLD_EDGE_OVERLAP: 0.02,
  /** Light direction on the map plane (points toward the light), before normalising. */
  LIGHT_DIR: [-0.62, 0.55, 0.56] as const,
  /** Water-flag bytes in the feature texture: sea, and lake (drawn shallower). */
  WATER_FLAG_SEA: 160,
  WATER_FLAG_LAKE: 255,
  /** Lakes sit above sea level in the world's data; they draw at this fraction of it. */
  LAKE_DEPTH_FRACTION: 0.8,
} as const;

/** Surface character per terrain: [roughness (crags), canopy (tree cover), drift (dunes / snow drifts)]. */
export const TERRAIN_FEATURES: Record<string, readonly [number, number, number]> = {
  mountains: [1, 0, 0], high_mountains: [1, 0, 0.2], hills: [0.5, 0, 0], forested_hills: [0.45, 0.8, 0],
  badlands: [0.7, 0, 0.1], plateau: [0.3, 0, 0], mountain_pass: [0.6, 0, 0], broken_lands: [0.7, 0, 0],
  rocky_desert: [0.5, 0, 0.2], volcano: [0.9, 0, 0], volcanic: [0.6, 0, 0], glacier: [0.4, 0, 0.3],
  temperate_forest: [0, 1, 0], dense_forest: [0, 1, 0], boreal_forest: [0, 1, 0], jungle: [0, 1, 0],
  tropical_forest: [0, 1, 0], evergreen_forest: [0, 1, 0], great_home_trees: [0, 1, 0],
  light_forest: [0, 0.6, 0], woodland: [0, 0.6, 0], dead_forest: [0.1, 0.4, 0], swamp: [0, 0.5, 0],
  oasis: [0, 0.4, 0.3],
  sand_dunes: [0, 0, 1], desert: [0, 0, 0.6], sand_desert: [0, 0, 0.6], savanna: [0, 0.08, 0.15],
  steppe: [0, 0, 0.1], tundra: [0.1, 0, 0.3], snow_fields: [0, 0, 0.4], arctic: [0.1, 0, 0.4],
};
const NO_FEATURES: readonly [number, number, number] = [0, 0, 0];

// ── Per-hex data (pure — unit-tested without WebGL) ──────────────────────────

export interface PaintedGroundData {
  readonly cols: number;
  readonly rows: number;
  /** RGBA8 per hex: rgb = the theme's ground colour (sRGB), a = elevation. */
  readonly colorElev: Uint8Array;
  /** RGBA8 per hex: r = water flag, g = roughness, b = canopy, a = drift. */
  readonly features: Uint8Array;
}

/**
 * Packs what the shader needs to know about each hex into two cols×rows byte grids.
 * A tile outside the grid is skipped; a hex no tile covers stays zero (drawn as the
 * fallback-free black the uncharted cover sits over).
 */
export function buildPaintedGroundData(
  tiles: readonly HexTile[],
  cols: number,
  rows: number,
  lakeIds?: Int16Array,
): PaintedGroundData {
  const safeCols = Math.max(1, Math.floor(cols));
  const safeRows = Math.max(1, Math.floor(rows));
  const colorElev = new Uint8Array(safeCols * safeRows * 4);
  const features = new Uint8Array(safeCols * safeRows * 4);
  const byte = (v: number): number => Math.round(Math.min(1, Math.max(0, v)) * 255);

  for (let i = 0; i < tiles.length; i++) {
    const tile = tiles[i];
    const { col, row } = tile.coord;
    if (col < 0 || row < 0 || col >= safeCols || row >= safeRows) continue;
    const o = (row * safeCols + col) * 4;
    const isLake = lakeIds !== undefined && lakeIds[i] >= 0;
    const isWater = isLake || isWaterTerrain(tile.terrain);
    const [r, g, b] = hexToThreeColor(resolveTerrainColorHex(tile.terrain, isLake ? lakeIds[i] : undefined));
    colorElev[o] = byte(r);
    colorElev[o + 1] = byte(g);
    colorElev[o + 2] = byte(b);
    const elevation = isLake
      ? SEA_LEVEL * PAINTED_GROUND_CONSTANTS.LAKE_DEPTH_FRACTION
      : (tile.geoParams?.elevation ?? SEA_LEVEL);
    colorElev[o + 3] = byte(elevation);
    const f = TERRAIN_FEATURES[tile.terrain] ?? NO_FEATURES;
    features[o] = isWater
      ? (isLake ? PAINTED_GROUND_CONSTANTS.WATER_FLAG_LAKE : PAINTED_GROUND_CONSTANTS.WATER_FLAG_SEA)
      : 0;
    features[o + 1] = byte(f[0]);
    features[o + 2] = byte(f[1]);
    features[o + 3] = byte(f[2]);
  }
  return { cols: safeCols, rows: safeRows, colorElev, features };
}

// ── Shaders ──────────────────────────────────────────────────────────────────

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xy;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

/** A number as a GLSL float literal. */
const glsl = (n: number): string => (Number.isInteger(n) ? n.toFixed(1) : String(n));
const K = PAINTED_GROUND_CONSTANTS;

const FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  const float MACRO_RELIEF_GAIN  = ${glsl(K.MACRO_RELIEF_GAIN)};
  const float DETAIL_RELIEF_GAIN = ${glsl(K.DETAIL_RELIEF_GAIN)};
  const float BLEND_REACH        = ${glsl(K.BLEND_REACH)};
  const float SHORE_LEVEL        = ${glsl(K.SHORE_LEVEL)};
  const float SHORE_HALF_BAND    = ${glsl(K.SHORE_HALF_BAND)};
  const float WET_STRIP_DARKEN   = ${glsl(K.WET_STRIP_DARKEN)};
  const float WET_STRIP_START    = ${glsl(K.WET_STRIP_START)};
  const float WET_STRIP_END      = ${glsl(K.WET_STRIP_END)};
  const float SHALLOWS_START     = ${glsl(K.SHALLOWS_START)};
  const float SHALLOWS_END       = ${glsl(K.SHALLOWS_END)};
  const float FOAM_OFFSET        = ${glsl(K.FOAM_OFFSET)};
  const float FOAM_HALF_WIDTH    = ${glsl(K.FOAM_HALF_WIDTH)};
  const float FOAM_STRENGTH      = ${glsl(K.FOAM_STRENGTH)};
  const float MACRO_SLOPE_STEP   = ${glsl(K.MACRO_SLOPE_STEP)};

  uniform sampler2D uColorElev;   // rgb = ground colour (sRGB), a = elevation
  uniform sampler2D uFeatures;    // r = water, g = roughness, b = canopy, a = drift
  uniform vec2  uGrid;            // cols, rows
  uniform float uHexSize;
  uniform float uSeed;
  uniform float uSeaLevel;
  uniform float uWarp;
  uniform float uBroadWarp;
  uniform vec3  uLightDir;
  uniform float uExposure;
  uniform float uSaturation;
  uniform vec3  uTint;
  uniform float uRelief;
  uniform vec3  uLightColor;
  uniform vec3  uShadowColor;
  uniform float uBrush;
  uniform float uBlendSharp;
  uniform float uLandBlendSharp;
  uniform float uShoreSharp;
  uniform float uShoreWander;
  uniform vec3  uWaterDeep;
  uniform vec3  uWaterShallow;
  uniform sampler2D uRiver;       // r = river field: 0.5 at a river's edge, 1 in mid-channel
  uniform vec2  uGroundOrigin;    // world position of the plane's lower-left corner
  uniform vec2  uGroundSize;      // world size of the plane

  varying vec2 vWorld;

  const float SQRT3 = 1.7320508;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  vec2 hash22(vec2 p) {
    float n = hash21(p);
    return fract(vec2(n, hash21(p + n + 3.1)));
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
               mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = p * 2.03 + vec2(17.1, 9.2);
      a *= 0.52;
    }
    return v;
  }
  float ridged(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      float n = 1.0 - abs(vnoise(p) * 2.0 - 1.0);
      v += a * n * n;
      p = p * 2.08 + vec2(8.3, 2.8);
      a *= 0.55;
    }
    return v;
  }
  float cellular(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    float d = 10.0;
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 nb = vec2(float(x), float(y));
        vec2 diff = nb + hash22(i + nb) - f;
        d = min(d, dot(diff, diff));
      }
    }
    return sqrt(d);
  }

  vec3 toLinear(vec3 c) { return pow(c, vec3(2.2)); }

  // Fine surface height (crags, canopy, drifts) for the given blended character.
  float detailHeight(vec2 p, float rough, float canopy, float drift, float fade) {
    float s = uSeed * 0.013;
    float h = 0.0;
    h += rough  * (ridged(p * 0.11 + s) * 1.0 + ridged(p * 0.31 + s) * 0.35 * fade);
    h += canopy * (1.0 - cellular(p * 0.55 + s)) * 0.22 * fade;
    vec2 dp = p + (fbm(p * 0.05 + s) - 0.5) * 22.0;
    h += drift  * (0.5 + 0.5 * sin(dp.x * 0.55 + dp.y * 0.95)) * 0.16 * fade;
    h += (fbm(p * 0.22 + 31.0) - 0.5) * 0.10 * fade;
    return h;
  }

  // Softly blended height above the sea at a (warped) world position. Sampled three times
  // for the relief slope: screen-space derivatives would step in 2x2 blocks in the bake.
  float landHeightAt(vec2 q) {
    float S = uHexSize;
    vec2 px = vec2(q.x, -q.y);
    float c0 = floor(px.x / (S * 1.5) + 0.5);
    float elev = 0.0;
    float elevW = 0.0;
    for (int dc = -1; dc <= 1; dc++) {
      float c = c0 + float(dc);
      float off = mod(c, 2.0) > 0.5 ? SQRT3 * S * 0.5 : 0.0;
      float r0 = floor((px.y - off) / (SQRT3 * S) + 0.5);
      for (int dr = -1; dr <= 1; dr++) {
        float r = r0 + float(dr);
        if (c < 0.0 || r < 0.0 || c > uGrid.x - 0.5 || r > uGrid.y - 0.5) continue;
        vec2 centre = vec2(c * S * 1.5, r * SQRT3 * S + off);
        float k = max(0.0, 1.0 - distance(px, centre) / (S * BLEND_REACH));
        float w = k * k;
        elev += w * texture2D(uColorElev, (vec2(c, r) + 0.5) / uGrid).a;
        elevW += w;
      }
    }
    return max(elev / max(elevW, 1e-5) - uSeaLevel, 0.0);
  }

  // True when the (unwarped) point lies inside a hex of the grid. The uncharted cover is
  // exact hexes, so paint past the outermost hexes would show outside it.
  bool insideWorld(vec2 px) {
    float S = uHexSize;
    float c0 = floor(px.x / (S * 1.5) + 0.5);
    for (int dc = -1; dc <= 1; dc++) {
      float c = c0 + float(dc);
      float off = mod(c, 2.0) > 0.5 ? SQRT3 * S * 0.5 : 0.0;
      float r0 = floor((px.y - off) / (SQRT3 * S) + 0.5);
      for (int dr = -1; dr <= 1; dr++) {
        float r = r0 + float(dr);
        if (c < 0.0 || r < 0.0 || c > uGrid.x - 0.5 || r > uGrid.y - 0.5) continue;
        vec2 d = abs(px - vec2(c * S * 1.5, r * SQRT3 * S + off));
        float edge = S * ${glsl(K.WORLD_EDGE_OVERLAP)};
        if (d.y <= SQRT3 * 0.5 * S + edge && SQRT3 * d.x + d.y <= SQRT3 * S + edge * 2.0) return true;
      }
    }
    return false;
  }

  void main() {
    vec2 p = vWorld;
    float S = uHexSize;
    if (!insideWorld(vec2(p.x, -p.y))) discard;
    float pxWorld = max(fwidth(p.x), fwidth(p.y));          // world units per screen pixel
    float fade = 1.0 - smoothstep(0.35, 1.4, pxWorld);       // fine detail fades when zoomed far out

    // Noise-warped position → organic terrain boundaries instead of hex edges.
    vec2 w = vec2(fbm(p * 0.085 + uSeed * 0.01), fbm(p * 0.085 + 41.7 + uSeed * 0.01)) - 0.5;
    w += (vec2(fbm(p * 0.27 + 7.0), fbm(p * 0.27 + 19.0)) - 0.5) * 0.45;
    // A slow, broad push (wavelength of several hexes) so edges wander at whole-world zoom.
    vec2 wb = vec2(fbm(p * 0.021 + 71.3 + uSeed * 0.01), fbm(p * 0.021 + 113.9 + uSeed * 0.01)) - 0.5;
    vec2 q = p + w * S * uWarp * 2.0 + wb * S * uBroadWarp * 2.0;

    // Pixel space is y-down (hexToPixel); world is y-up.
    vec2 px = vec2(q.x, -q.y);
    float colF = px.x / (S * 1.5);
    float c0 = floor(colF + 0.5);

    vec3  landCol = vec3(0.0);  float landW = 0.0;  float landColW = 0.0;
    float waterW = 0.0;         float lakeish = 0.0;
    float shoreWater = 0.0;     float shoreW = 0.0;
    float elev = 0.0;           float elevW = 0.0;
    vec3  feat = vec3(0.0);

    for (int dc = -1; dc <= 1; dc++) {
      float c = c0 + float(dc);
      float off = mod(c, 2.0) > 0.5 ? SQRT3 * S * 0.5 : 0.0;
      float r0 = floor((px.y - off) / (SQRT3 * S) + 0.5);
      for (int dr = -1; dr <= 1; dr++) {
        float r = r0 + float(dr);
        if (c < 0.0 || r < 0.0 || c > uGrid.x - 0.5 || r > uGrid.y - 0.5) continue;
        vec2 centre = vec2(c * S * 1.5, r * SQRT3 * S + off);
        float d = distance(px, centre) / (S * BLEND_REACH);
        float k = max(0.0, 1.0 - d);
        float wSharp = pow(k, uBlendSharp);
        float wLand  = pow(k, uLandBlendSharp);
        float wShore = pow(k, uShoreSharp);
        float wSoft  = k * k;
        vec2 uv = (vec2(c, r) + 0.5) / uGrid;
        vec4 ce = texture2D(uColorElev, uv);
        vec4 ft = texture2D(uFeatures, uv);
        // The waterline is the half-way contour of a soft field, so it rounds hex corners.
        shoreW += wShore;
        if (ft.r > 0.5) {
          shoreWater += wShore;
          waterW += wSharp;
          lakeish += wSharp * step(0.75, ft.r) ;
        } else {
          landCol += wLand * ce.rgb;
          landColW += wLand;
          landW += wSharp;
          feat += wLand * ft.gba;
        }
        elev += wSoft * ce.a;
        elevW += wSoft;
      }
    }
    float total = landW + waterW;
    if (total <= 0.0) discard;

    // Soft water share, nudged by noise so a straight run of coast still wanders.
    float waterFrac = shoreWater / max(shoreW, 1e-5);
    waterFrac += (fbm(p * 0.045 + 201.7 + uSeed * 0.01) - 0.5) * uShoreWander * step(0.001, waterFrac) * step(waterFrac, 0.999);
    // A river is the same water as the sea: it joins the field, so its banks get the same
    // shore and the two meet without a seam.
    waterFrac = max(waterFrac, texture2D(uRiver, (p - uGroundOrigin) / uGroundSize).r);
    elev /= max(elevW, 1e-5);
    vec3 land = landColW > 0.0 ? landCol / landColW : vec3(0.0);
    feat = landColW > 0.0 ? feat / landColW : vec3(0.0);
    float shore = smoothstep(SHORE_LEVEL - SHORE_HALF_BAND, SHORE_LEVEL + SHORE_HALF_BAND, waterFrac);          // 0 land → 1 water

    // ── Relief: macro slope from elevation + analytic detail height ──────────
    float landness = 1.0 - shore;
    float e = max(elev - uSeaLevel, 0.0);
    // Ortho, axis-aligned camera: dFdx(p.y) = dFdy(p.x) = 0, so each screen derivative maps to one world axis.
    vec2 macroGrad = vec2(landHeightAt(q + vec2(MACRO_SLOPE_STEP, 0.0)) - e, landHeightAt(q + vec2(0.0, MACRO_SLOPE_STEP)) - e) / MACRO_SLOPE_STEP;
    float eps = max(pxWorld, 0.12);
    float h0 = detailHeight(p, feat.x, feat.y, feat.z, fade);
    float hx = detailHeight(p + vec2(eps, 0.0), feat.x, feat.y, feat.z, fade);
    float hy = detailHeight(p + vec2(0.0, eps), feat.x, feat.y, feat.z, fade);
    vec2 detailGrad = vec2(hx - h0, hy - h0) / eps;
    vec2 grad = (macroGrad * MACRO_RELIEF_GAIN + detailGrad * DETAIL_RELIEF_GAIN) * uRelief * landness;
    vec3 n = normalize(vec3(-grad, 1.0));
    float lit = dot(n, normalize(uLightDir));
    float flatLit = normalize(uLightDir).z;
    float shade = (lit - flatLit) / max(flatLit, 1e-3);            // 0 on flat ground, ± on slopes

    // ── Land colour ──────────────────────────────────────────────────────────
    vec3 col = land;
    // Height tint: crags catch a little pale rock, canopy tops a little warmth.
    col = mix(col, col * 1.35 + 0.03, clamp(h0 * feat.x * 0.9, 0.0, 1.0));
    col *= 1.0 - feat.y * 0.28 * smoothstep(0.25, 0.6, cellular(p * 0.55 + uSeed * 0.013)) * fade;

    // Brush layer: broad value patches, mid-size strokes, a directional drag.
    float broad = fbm(q * 0.045 + 3.0);
    float stroke = fbm(q * 0.16 + broad * 3.0);
    // One drag direction for the whole sheet: a turning angle draws contour-like moire.
    const float ang = 0.5;
    vec2 dragUv = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * (p + (broad - 0.5) * 14.0);
    float drag = vnoise(dragUv * vec2(1.6, 0.16)) - 0.5;
    float brush = (broad - 0.5) * 0.55 + (stroke - 0.5) * 0.5 * mix(0.35, 1.0, fade) + drag * 0.22 * fade;
    col *= 1.0 + brush * uBrush;
    // Hue drift so large areas are not one colour.
    float hue = fbm(q * 0.03 + 57.0) - 0.5;
    col *= vec3(1.0 + hue * 0.16, 1.0, 1.0 - hue * 0.2);

    // ── Water colour ─────────────────────────────────────────────────────────
    // Depth from the softly blended elevation, so the sea bed has no hex-shaped steps.
    float depth = clamp((uSeaLevel - elev) / uSeaLevel, 0.0, 1.0);
    vec3 water = mix(uWaterShallow, uWaterDeep, 0.35 + 0.65 * smoothstep(0.0, 0.8, depth + (fbm(q * 0.06 + 23.0) - 0.5) * 0.3));
    water = mix(water, uWaterShallow * 0.8, clamp(lakeish / max(waterW, 1e-5), 0.0, 1.0) * 0.6);
    float ripple = fbm(vec2(q.x * 0.12, q.y * 0.5) + 11.0) - 0.5;
    water *= 1.0 + ripple * 0.35 * mix(0.4, 1.0, fade);
    // Shallows lighten toward the shore.
    water = mix(water, uWaterShallow * 1.25, (1.0 - smoothstep(SHORE_LEVEL + SHALLOWS_START, SHORE_LEVEL + SHALLOWS_END, waterFrac)) * 0.7);

    // ── Compose ──────────────────────────────────────────────────────────────
    // Relief light on land.
    vec3 litCol = col * mix(vec3(1.0), uLightColor, clamp(shade, 0.0, 1.0));
    litCol = mix(litCol, col * uShadowColor, clamp(-shade, 0.0, 1.0));
    vec3 outCol = mix(litCol, water, shore);
    // Wet dark strip on the land side, thin pale line at the waterline.
    float wetStrip = smoothstep(SHORE_LEVEL - WET_STRIP_START, SHORE_LEVEL - WET_STRIP_END, waterFrac) * (1.0 - shore);
    outCol *= 1.0 - wetStrip * WET_STRIP_DARKEN;
    float foam = 1.0 - smoothstep(0.0, FOAM_HALF_WIDTH, abs(waterFrac - (SHORE_LEVEL + FOAM_OFFSET)));
    outCol += vec3(0.16, 0.18, 0.17) * foam * (0.5 + 0.5 * vnoise(p * 0.9)) * FOAM_STRENGTH;

    // Grade.
    float luma = dot(outCol, vec3(0.299, 0.587, 0.114));
    outCol = mix(vec3(luma), outCol, uSaturation);
    outCol *= uTint * uExposure;
    // No per-pixel grain: the picture is baked once, and magnified grain reads as blocks.

    gl_FragColor = vec4(toLinear(clamp(outCol, 0.0, 1.0)), 1.0);
    #include <colorspace_fragment>
  }
`;

// ── Drawing the baked picture ────────────────────────────────────────────────

const VERTEX_SHADER_UV = /* glsl */ `
  varying vec2 vUv;
  varying vec2 vWorld;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xy;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

/**
 * The frame loop's whole cost for the ground: one read of the picture and two of a small
 * tiling grain. Pixels no hex reached are transparent in the picture and are not drawn.
 */
const DISPLAY_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;
  uniform sampler2D uPicture;
  uniform sampler2D uGrain;
  uniform float uGrainStrength;
  uniform float uGrainSpan;
  varying vec2 vUv;
  varying vec2 vWorld;
  void main() {
    vec4 picture = texture2D(uPicture, vUv);
    if (picture.a < 0.5) discard;
    float tooth = texture2D(uGrain, vWorld / uGrainSpan).r * 0.65
                + texture2D(uGrain, vWorld.yx / (uGrainSpan * 0.37) + 0.31).r * 0.35;
    gl_FragColor = vec4(picture.rgb * (1.0 + (tooth - 0.5) * uGrainStrength), 1.0);
    #include <colorspace_fragment>
  }
`;

/** A small tiling grey noise tile, built from a fixed seed (NFP #3). */
export function createGrainTexture(): THREE.DataTexture {
  const size = PAINTED_GROUND_CONSTANTS.GRAIN_TEXTURE_SIZE;
  const data = new Uint8Array(size * size * 4);
  let state = 0x9e3779b9;
  for (let i = 0; i < size * size; i++) {
    // xorshift32 — deterministic, no Math.random.
    state ^= state << 13; state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5; state >>>= 0;
    const v = state & 255;
    data[i * 4] = v; data[i * 4 + 1] = v; data[i * 4 + 2] = v; data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ── Factory ──────────────────────────────────────────────────────────────────

/**
 * A painted ground kept as bytes, so a scene rebuild (roads, borders and settlements rebuild
 * the scene during play) reuses it instead of painting again, and so the picture survives a
 * lost graphics context (three re-uploads a data texture; a render target comes back empty).
 */
export interface PaintedGroundPicture {
  /** What was painted: the per-hex data, the seed, the look and the water colours. */
  readonly key: string;
  readonly width: number;
  readonly height: number;
  /** RGBA8, sRGB-encoded, rows bottom-up (as the bake target stores them). */
  readonly pixels: Uint8Array;
}

/** Holder for the last painted picture; owned by the map component, one per mounted map. */
export interface PaintedGroundPictureCache {
  current: PaintedGroundPicture | null;
}

/** FNV-1a over the inputs the painter reads; equal keys paint equal pictures. */
export function paintedGroundKey(
  data: PaintedGroundData,
  seed: number,
  look: PaintedGroundLook,
  waterColors: readonly string[],
): string {
  let h = 0x811c9dc5;
  const mix = (byte: number): void => {
    h ^= byte;
    h = Math.imul(h, 0x01000193);
  };
  for (let i = 0; i < data.colorElev.length; i++) mix(data.colorElev[i]);
  for (let i = 0; i < data.features.length; i++) mix(data.features[i]);
  const rest = JSON.stringify([data.cols, data.rows, seed, look, waterColors]);
  for (let i = 0; i < rest.length; i++) mix(rest.charCodeAt(i) & 0xff);
  return `${data.cols}x${data.rows}:${(h >>> 0).toString(16)}`;
}

/** Identifies a set of rivers by their ribbon's vertices (FNV-1a over rounded positions). */
function riverFieldKey(riverField: THREE.Mesh): string {
  const pos = riverField.geometry.getAttribute('position');
  let h = 0x811c9dc5;
  if (pos) {
    const values = pos.array as ArrayLike<number>;
    for (let i = 0; i < values.length; i++) {
      h ^= Math.round(values[i] * 100) & 0xffff;
      h = Math.imul(h, 0x01000193);
    }
  }
  return `r${pos ? pos.count : 0}-${(h >>> 0).toString(16)}`;
}

export interface PaintedGroundResult {
  mesh: THREE.Mesh;
  /** Identifies the picture this ground paints (see `paintedGroundKey`). */
  key: string;
  /** True once `bakePaintedGround` has replaced the per-pixel shader with a painted picture. */
  baked: boolean;
  /** True when the rivers were painted into the picture, so no river overlay is needed. */
  riversPainted: boolean;
  dispose: () => void;
}

/** Picture size for a ground `width` × `height` world units, on a card that allows `maxTextureSize`. */
export function paintedGroundBakeSize(
  width: number,
  height: number,
  maxTextureSize: number,
): { width: number; height: number } {
  const limit = Math.max(1, Math.min(PAINTED_GROUND_CONSTANTS.BAKE_MAX_SIZE, Math.floor(maxTextureSize) || 1));
  const density = Math.min(
    PAINTED_GROUND_CONSTANTS.BAKE_TEXELS_PER_UNIT,
    limit / Math.max(width, 1e-6),
    limit / Math.max(height, 1e-6),
  );
  return {
    width: Math.max(1, Math.min(limit, Math.round(width * density))),
    height: Math.max(1, Math.min(limit, Math.round(height * density))),
  };
}

/**
 * Paints the ground once into a picture and swaps the mesh over to drawing that picture.
 *
 * The per-pixel shader is the painter, and it is costly: run every frame it made panning
 * and zooming sluggish on a real graphics card (Christian, 2026-12-02). The ground only
 * changes when the land itself changes, so it is painted once here and the frame loop draws
 * one textured quad. Mipmaps take over the far-zoom softening.
 *
 * The picture is read back into bytes and held in `cache`: the scene is rebuilt during play
 * (a new road, border or settlement), and a rebuild with the same `key` reuses the bytes
 * instead of running the painter again. Drawing from bytes also survives a lost context.
 *
 * Fail-soft: any failure leaves the mesh on the live shader (slower, same picture).
 * Returns whether the bake happened.
 */
export function bakePaintedGround(
  result: PaintedGroundResult,
  renderer: THREE.WebGLRenderer,
  cache?: PaintedGroundPictureCache,
  riverField?: THREE.Mesh | null,
): boolean {
  const { mesh } = result;
  if (result.baked || !mesh.visible) return false;
  // The rivers are part of what is painted, so they are part of the picture's identity.
  const pictureKey = riverField ? `${result.key}:${riverFieldKey(riverField)}` : result.key;
  let riverTarget: THREE.WebGLRenderTarget | null = null;
  const shaderMaterial = mesh.material as THREE.ShaderMaterial;
  const noRiverTex = shaderMaterial.uniforms.uRiver?.value as THREE.Texture | undefined;
  let target: THREE.WebGLRenderTarget | null = null;
  let pictureTex: THREE.DataTexture | null = null;
  const previousTarget = renderer.getRenderTarget();
  const previousClear = new THREE.Color();
  renderer.getClearColor(previousClear);
  const previousAlpha = renderer.getClearAlpha();
  try {
    mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox;
    if (!box) return false;
    const width = box.max.x - box.min.x;
    const height = box.max.y - box.min.y;
    const size = paintedGroundBakeSize(width, height, renderer.capabilities.maxTextureSize);
    let picture = cache?.current ?? null;
    if (!picture || picture.key !== pictureKey || picture.width !== size.width || picture.height !== size.height) {
      target = new THREE.WebGLRenderTarget(size.width, size.height, { depthBuffer: false, stencilBuffer: false });
      // Stored sRGB-encoded: a dark world kept as 8-bit linear values would band.
      target.texture.colorSpace = THREE.SRGBColorSpace;

      const bakeScene = new THREE.Scene();
      const bakeCamera = new THREE.OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, 0.1, 10);
      bakeCamera.position.set(mesh.position.x, mesh.position.y, mesh.position.z + 5);
      bakeCamera.lookAt(mesh.position.x, mesh.position.y, mesh.position.z);
      // Rivers first, into their own field; the ground painter then reads it as water.
      if (riverField) {
        riverTarget = new THREE.WebGLRenderTarget(size.width, size.height, { depthBuffer: false, stencilBuffer: false });
        const riverScene = new THREE.Scene();
        riverScene.add(riverField);
        renderer.setRenderTarget(riverTarget);
        renderer.setClearColor(0x000000, 1);
        renderer.clear();
        renderer.render(riverScene, bakeCamera);
        riverScene.remove(riverField);
        shaderMaterial.uniforms.uRiver.value = riverTarget.texture;
      }
      const parent = mesh.parent;
      bakeScene.add(mesh);
      renderer.setRenderTarget(target);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.render(bakeScene, bakeCamera);
      bakeScene.remove(mesh);
      if (parent) parent.add(mesh);

      const pixels = new Uint8Array(size.width * size.height * 4);
      renderer.readRenderTargetPixels(target, 0, 0, size.width, size.height, pixels);
      // A context lost mid-bake reads back zeros; never keep those as the picture.
      if (renderer.getContext().isContextLost()) throw new Error('graphics context lost during the bake');
      target.dispose();
      target = null;
      picture = { key: pictureKey, width: size.width, height: size.height, pixels };
      if (cache) cache.current = picture;
    }
    pictureTex = new THREE.DataTexture(
      picture.pixels, picture.width, picture.height, THREE.RGBAFormat, THREE.UnsignedByteType,
    );
    pictureTex.colorSpace = THREE.SRGBColorSpace;
    pictureTex.generateMipmaps = true;
    pictureTex.minFilter = THREE.LinearMipmapLinearFilter;
    pictureTex.magFilter = THREE.LinearFilter;
    pictureTex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    pictureTex.needsUpdate = true;

    // Pixels no hex reaches stay transparent in the picture; alphaTest keeps them undrawn
    // while the ground stays in the opaque pass (its slot in the draw order is unchanged).
    const grain = createGrainTexture();
    mesh.material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER_UV,
      fragmentShader: DISPLAY_FRAGMENT_SHADER,
      uniforms: {
        uPicture: { value: pictureTex },
        uGrain: { value: grain },
        uGrainStrength: { value: PAINTED_GROUND_CONSTANTS.GRAIN_STRENGTH },
        uGrainSpan: { value: PAINTED_GROUND_CONSTANTS.GRAIN_WORLD_SPAN },
      },
    });
    const uniforms = shaderMaterial.uniforms;
    (uniforms.uColorElev.value as THREE.Texture).dispose();
    (uniforms.uFeatures.value as THREE.Texture).dispose();
    noRiverTex?.dispose();
    shaderMaterial.dispose();
    const bakedPicture = pictureTex;
    result.baked = true;
    result.riversPainted = !!riverField;
    result.dispose = () => {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
      bakedPicture.dispose();
      grain.dispose();
    };
    return true;
  } catch (err) {
    console.warn('[PaintedGround] bake failed; drawing with the live shader', err);
    target?.dispose();
    pictureTex?.dispose();
    mesh.material = shaderMaterial;
    // The river field is thrown away below; the live shader must not keep reading it.
    if (noRiverTex) shaderMaterial.uniforms.uRiver.value = noRiverTex;
    return false;
  } finally {
    riverTarget?.dispose();
    // Restoring must not throw either: a lost context fails here too.
    try {
      renderer.setRenderTarget(previousTarget);
      renderer.setClearColor(previousClear, previousAlpha);
    } catch { /* the renderer is gone; nothing to restore */ }
  }
}

/**
 * Builds the painted ground plane for the given world, graded by `look`.
 * Fail-soft: an empty grid returns an empty, invisible mesh.
 */
export function createPaintedGroundMesh(
  tiles: HexTile[],
  cols: number,
  rows: number,
  seed: number,
  look: PaintedGroundLook,
  lakeIds?: Int16Array,
): PaintedGroundResult {
  const data = buildPaintedGroundData(tiles, cols, rows, lakeIds);
  const safeCols = data.cols;
  const safeRows = data.rows;

  const makeTexture = (bytes: Uint8Array): THREE.DataTexture => {
    const tex = new THREE.DataTexture(bytes, safeCols, safeRows, THREE.RGBAFormat, THREE.UnsignedByteType);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.colorSpace = THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  };
  const colorElevTex = makeTexture(data.colorElev);
  const featuresTex = makeTexture(data.features);

  const S = HEX_CONSTANTS.HEX_SIZE;
  const pad = PAINTED_GROUND_CONSTANTS.PADDING;
  const minX = -pad;
  const maxX = (safeCols - 1) * S * HEX_SCALE_X + pad;
  const minPy = -pad;
  const maxPy = (safeRows - 0.5) * S * HEX_SCALE_Y + pad;
  const width = maxX - minX;
  const height = maxPy - minPy;

  const geometry = new THREE.PlaneGeometry(width, height);
  // Until rivers are baked in, the river field is empty.
  const noRiverTex = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat, THREE.UnsignedByteType);
  noRiverTex.needsUpdate = true;
  const water = getActivePalette().waterOverrides;
  const [dr, dg, db] = hexToThreeColor(water['deep_ocean'] ?? WATER_PALETTE['deep_ocean']);
  const [sr, sg, sb] = hexToThreeColor(water['shallows'] ?? WATER_PALETTE['shallows']);
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms: {
      uColorElev: { value: colorElevTex },
      uFeatures: { value: featuresTex },
      uGrid: { value: new THREE.Vector2(safeCols, safeRows) },
      uHexSize: { value: S },
      uSeed: { value: seed % 1000 },
      uSeaLevel: { value: SEA_LEVEL },
      uWarp: { value: PAINTED_GROUND_CONSTANTS.WARP_AMOUNT },
      uBroadWarp: { value: PAINTED_GROUND_CONSTANTS.BROAD_WARP_AMOUNT },
      uLightDir: { value: new THREE.Vector3(...PAINTED_GROUND_CONSTANTS.LIGHT_DIR).normalize() },
      uExposure: { value: look.exposure },
      uSaturation: { value: look.saturation },
      uTint: { value: new THREE.Vector3(...look.tint) },
      uRelief: { value: look.relief },
      uLightColor: { value: new THREE.Vector3(...look.lightColor) },
      uShadowColor: { value: new THREE.Vector3(...look.shadowColor) },
      uBrush: { value: look.brush },
      uBlendSharp: { value: look.blendSharpness },
      uLandBlendSharp: { value: look.landBlendSharpness },
      uShoreSharp: { value: PAINTED_GROUND_CONSTANTS.SHORE_SHARPNESS },
      uShoreWander: { value: PAINTED_GROUND_CONSTANTS.SHORE_WANDER },
      uWaterDeep: { value: new THREE.Vector3(dr, dg, db) },
      uWaterShallow: { value: new THREE.Vector3(sr, sg, sb) },
      uRiver: { value: noRiverTex },
      uGroundOrigin: { value: new THREE.Vector2(minX, -(minPy + height)) },
      uGroundSize: { value: new THREE.Vector2(width, height) },
    },
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'PaintedGround';
  // Plane is centred on its own origin; world y is -pixelY.
  mesh.position.set(minX + width / 2, -(minPy + height / 2), PAINTED_GROUND_CONSTANTS.Z);
  mesh.renderOrder = PAINTED_GROUND_CONSTANTS.RENDER_ORDER;
  mesh.frustumCulled = false;
  mesh.visible = tiles.length > 0;

  return {
    mesh,
    key: paintedGroundKey(data, seed, look, [
      water['deep_ocean'] ?? WATER_PALETTE['deep_ocean'],
      water['shallows'] ?? WATER_PALETTE['shallows'],
    ]),
    baked: false,
    riversPainted: false,
    dispose: () => {
      noRiverTex.dispose();
      geometry.dispose();
      material.dispose();
      colorElevTex.dispose();
      featuresTex.dispose();
    },
  };
}
