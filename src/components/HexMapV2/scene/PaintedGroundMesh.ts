/**
 * PaintedGroundMesh.ts — LOOK-TARGET PROTOTYPE (not wired by default).
 *
 * One world-space plane that draws the whole map's ground per pixel instead of
 * one flat colour per hex: terrain colours blend across hex edges along a
 * noise-warped boundary, elevation is lit by a low directional light, and a
 * procedural brush layer breaks the surface up. It takes the flat fill's slot;
 * HexMapV2 hides the fill, coastline overlay, terrain symbols and elevation
 * ticks while it draws, and nothing else in the renderer changes.
 *
 * Switched on by `?ground=<variant>` (see PAINTED_GROUND_VARIANTS). Absent or
 * unknown → null → the map draws exactly as before (NFP #4).
 *
 * NFP #1: every tunable lives in PAINTED_GROUND_CONSTANTS, DARK_TERRAIN,
 *         TERRAIN_FEATURES or a variant row.
 * NFP #3: deterministic — the only inputs are tiles, seed and world position.
 */

import * as THREE from 'three';
import type { HexTile } from '../../../types';
import { HEX_SCALE_X, HEX_SCALE_Y } from '../../../lib/hexMath';
import { isWaterTerrain } from '../../../engine/coastline';
import { SEA_LEVEL } from '../../../engine/worldgen/constants';
import { hexToThreeColor } from '../palette/colorUtils';
import { HEX_CONSTANTS } from './HexFillMesh';
import { LAYER_Z, RENDER_ORDER } from './RenderLayers';

// ── Variants ─────────────────────────────────────────────────────────────────

export interface PaintedGroundVariant {
  readonly id: string;
  readonly displayName: string;
  /** Multiplies every ground colour (1 = the DARK_TERRAIN table as authored). */
  readonly exposure: number;
  /** 0 = grey, 1 = as authored, >1 = richer. */
  readonly saturation: number;
  /** Per-channel tint applied after exposure. */
  readonly tint: readonly [number, number, number];
  /** Strength of the relief light (0 = flat). */
  readonly relief: number;
  /** Colour the lit slopes lean toward. */
  readonly lightColor: readonly [number, number, number];
  /** Colour the shaded slopes lean toward. */
  readonly shadowColor: readonly [number, number, number];
  /** Strength of the brush / impasto layer (0 = smooth). */
  readonly brush: number;
  /** Width of the blend between neighbouring terrains: lower = wider, softer. */
  readonly blendSharpness: number;
  /** Opacity the hex grid lines are drawn at over this ground. */
  readonly gridOpacity: number;
}

/** Grid line colour over the painted ground: pale ink, so a faint line still reads on dark land. */
export const PAINTED_GROUND_GRID_COLOR = 0xd8ccb0;

export const PAINTED_GROUND_VARIANTS: Record<string, PaintedGroundVariant> = {
  dusk: {
    id: 'dusk',
    displayName: 'Dusk',
    exposure: 0.95,
    saturation: 0.95,
    tint: [1.06, 1.0, 0.9],
    relief: 1.0,
    lightColor: [1.25, 1.1, 0.85],
    shadowColor: [0.55, 0.55, 0.66],
    brush: 0.55,
    blendSharpness: 5.0,
    gridOpacity: 0.13,
  },
  moon: {
    id: 'moon',
    displayName: 'Moonlight',
    exposure: 0.86,
    saturation: 0.62,
    tint: [0.86, 0.97, 1.12],
    relief: 1.35,
    lightColor: [0.95, 1.08, 1.3],
    shadowColor: [0.45, 0.5, 0.62],
    brush: 0.4,
    blendSharpness: 4.0,
    gridOpacity: 0.07,
  },
  oil: {
    id: 'oil',
    displayName: 'Deep oil',
    exposure: 0.74,
    saturation: 1.18,
    tint: [1.04, 0.98, 0.92],
    relief: 1.7,
    lightColor: [1.45, 1.2, 0.8],
    shadowColor: [0.34, 0.36, 0.46],
    brush: 1.0,
    blendSharpness: 3.2,
    gridOpacity: 0.05,
  },
};

/** URL switch: `?ground=dusk|moon|oil`. Anything else → null (flat fill, as before). */
export function getPaintedGroundVariant(): PaintedGroundVariant | null {
  if (typeof window === 'undefined') return null;
  const raw = new URLSearchParams(window.location.search).get('ground');
  if (!raw) return null;
  return PAINTED_GROUND_VARIANTS[raw] ?? null;
}

// ── Tunables ─────────────────────────────────────────────────────────────────

export const PAINTED_GROUND_CONSTANTS = {
  /** Takes the flat fill's slot: the fill and coastline overlay are hidden while this draws. */
  Z: LAYER_Z.HEX_FILL,
  RENDER_ORDER: RENDER_ORDER.HEX_FILL,
  /** World units of plane beyond the outermost hex centres. */
  PADDING: HEX_CONSTANTS.HEX_SIZE * 1.2,
  /** How far (in hex radii) the terrain boundary is pushed around by noise. */
  WARP_AMOUNT: 0.42,
  /** Light direction on the map plane (points toward the light), before normalising. */
  LIGHT_DIR: [-0.62, 0.55, 0.56] as const,
} as const;

/**
 * Ground colours for the dark painted world (STYLE.md: environment at 10–40%
 * brightness; cold wastes are the deliberate exception so terrain stays readable).
 */
export const DARK_TERRAIN: Record<string, string> = {
  grassland: '#4a5230', farmland: '#55532f', savanna: '#5c5230', steppe: '#5a5a3a', floodplain: '#3f4a2c',
  temperate_forest: '#26371f', dense_forest: '#1c2c1a', boreal_forest: '#1f3026', jungle: '#1b3320',
  tropical_forest: '#1d3424', evergreen_forest: '#1f3026', light_forest: '#35442a', woodland: '#35442a',
  dead_forest: '#3a3832',
  swamp: '#2a3324', marsh: '#36402c', moor_bog: '#33443a',
  hills: '#52482f', forested_hills: '#2e3b24', mountains: '#4a433c', high_mountains: '#5b5a5e',
  plateau: '#524733', badlands: '#573c2c', mountain_pass: '#4f4638',
  great_home_trees: '#1f3a22', broken_lands: '#3b3634', oasis: '#3f5a34',
  desert: '#5f5440', sand_desert: '#5f5440', rocky_desert: '#574838', sand_dunes: '#655840',
  hardened_clay: '#644a3e', tundra: '#6a6c66', glacier: '#7d8a94', volcano: '#3a2420',
  volcanic: '#2e2a2a', lava: '#8a3a1c', arctic: '#848c92', snow_fields: '#8a8e90',
};
export const DARK_TERRAIN_FALLBACK = '#444038';

export const DARK_WATER = {
  deep: '#0d1722',
  shallow: '#1f3d4a',
  lake: '#17303c',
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

// ── Shaders ──────────────────────────────────────────────────────────────────

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xy;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D uColorElev;   // rgb = ground colour (sRGB), a = elevation
  uniform sampler2D uFeatures;    // r = water, g = roughness, b = canopy, a = drift
  uniform vec2  uGrid;            // cols, rows
  uniform float uHexSize;
  uniform float uSeed;
  uniform float uSeaLevel;
  uniform float uWarp;
  uniform vec3  uLightDir;
  uniform float uExposure;
  uniform float uSaturation;
  uniform vec3  uTint;
  uniform float uRelief;
  uniform vec3  uLightColor;
  uniform vec3  uShadowColor;
  uniform float uBrush;
  uniform float uBlendSharp;
  uniform vec3  uWaterDeep;
  uniform vec3  uWaterShallow;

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

  void main() {
    vec2 p = vWorld;
    float S = uHexSize;
    float pxWorld = max(fwidth(p.x), fwidth(p.y));          // world units per screen pixel
    float fade = 1.0 - smoothstep(0.35, 1.4, pxWorld);       // fine detail fades when zoomed far out

    // Noise-warped position → organic terrain boundaries instead of hex edges.
    vec2 w = vec2(fbm(p * 0.085 + uSeed * 0.01), fbm(p * 0.085 + 41.7 + uSeed * 0.01)) - 0.5;
    w += (vec2(fbm(p * 0.27 + 7.0), fbm(p * 0.27 + 19.0)) - 0.5) * 0.45;
    vec2 q = p + w * S * uWarp * 2.0;

    // Pixel space is y-down (hexToPixel); world is y-up.
    vec2 px = vec2(q.x, -q.y);
    float colF = px.x / (S * 1.5);
    float c0 = floor(colF + 0.5);

    vec3  landCol = vec3(0.0);  float landW = 0.0;
    float waterW = 0.0;         float lakeish = 0.0;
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
        float d = distance(px, centre) / (S * 1.75);
        float k = max(0.0, 1.0 - d);
        float wSharp = pow(k, uBlendSharp);
        float wSoft  = k * k;
        vec2 uv = (vec2(c, r) + 0.5) / uGrid;
        vec4 ce = texture2D(uColorElev, uv);
        vec4 ft = texture2D(uFeatures, uv);
        if (ft.r > 0.5) {
          waterW += wSharp;
          lakeish += wSharp * step(0.75, ft.r) ;
        } else {
          landCol += wSharp * ce.rgb;
          landW += wSharp;
          feat += wSharp * ft.gba;
        }
        elev += wSoft * ce.a;
        elevW += wSoft;
      }
    }
    float total = landW + waterW;
    if (total <= 0.0) discard;

    float waterFrac = waterW / total;
    elev /= max(elevW, 1e-5);
    vec3 land = landW > 0.0 ? landCol / landW : vec3(0.0);
    feat = landW > 0.0 ? feat / landW : vec3(0.0);
    float shore = smoothstep(0.44, 0.56, waterFrac);          // 0 land → 1 water

    // ── Relief: macro slope from elevation + analytic detail height ──────────
    float landness = 1.0 - shore;
    float e = max(elev - uSeaLevel, 0.0);
    // Ortho, axis-aligned camera: dFdx(p.y) = dFdy(p.x) = 0, so each screen derivative maps to one world axis.
    vec2 macroGrad = vec2(dFdx(e) / (abs(dFdx(p.x)) > 1e-5 ? dFdx(p.x) : 1e-5), dFdy(e) / (abs(dFdy(p.y)) > 1e-5 ? dFdy(p.y) : 1e-5));
    float eps = max(pxWorld, 0.12);
    float h0 = detailHeight(p, feat.x, feat.y, feat.z, fade);
    float hx = detailHeight(p + vec2(eps, 0.0), feat.x, feat.y, feat.z, fade);
    float hy = detailHeight(p + vec2(0.0, eps), feat.x, feat.y, feat.z, fade);
    vec2 detailGrad = vec2(hx - h0, hy - h0) / eps;
    vec2 grad = (macroGrad * 30.0 + detailGrad * 1.5) * uRelief * landness;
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
    float ang = broad * 6.2831;
    vec2 dragUv = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * p;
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
    water = mix(water, uWaterShallow * 1.25, smoothstep(0.75, 0.52, waterFrac) * 0.7);

    // ── Compose ──────────────────────────────────────────────────────────────
    // Relief light on land.
    vec3 litCol = col * mix(vec3(1.0), uLightColor, clamp(shade, 0.0, 1.0));
    litCol = mix(litCol, col * uShadowColor, clamp(-shade, 0.0, 1.0));
    vec3 outCol = mix(litCol, water, shore);
    // Wet dark strip on the land side, thin pale line at the waterline.
    float wetStrip = smoothstep(0.30, 0.47, waterFrac) * (1.0 - shore);
    outCol *= 1.0 - wetStrip * 0.35;
    float foam = 1.0 - smoothstep(0.0, 0.035, abs(waterFrac - 0.535));
    outCol += vec3(0.16, 0.18, 0.17) * foam * (0.5 + 0.5 * vnoise(p * 0.9)) * 0.55;

    // Grade.
    float luma = dot(outCol, vec3(0.299, 0.587, 0.114));
    outCol = mix(vec3(luma), outCol, uSaturation);
    outCol *= uTint * uExposure;
    // Fine paper / canvas tooth.
    outCol *= 1.0 + (hash21(floor(gl_FragCoord.xy)) - 0.5) * 0.035;

    gl_FragColor = vec4(toLinear(clamp(outCol, 0.0, 1.0)), 1.0);
    #include <colorspace_fragment>
  }
`;

// ── Factory ──────────────────────────────────────────────────────────────────

export interface PaintedGroundResult {
  mesh: THREE.Mesh;
  dispose: () => void;
}

/**
 * Builds the painted ground plane for the given world.
 * Fail-soft: an empty grid returns an empty, invisible mesh.
 */
export function createPaintedGroundMesh(
  tiles: HexTile[],
  cols: number,
  rows: number,
  seed: number,
  variant: PaintedGroundVariant,
  lakeIds?: Int16Array,
): PaintedGroundResult {
  const safeCols = Math.max(1, cols);
  const safeRows = Math.max(1, rows);
  const colorElev = new Uint8Array(safeCols * safeRows * 4);
  const features = new Uint8Array(safeCols * safeRows * 4);

  for (let i = 0; i < tiles.length; i++) {
    const tile = tiles[i];
    const { col, row } = tile.coord;
    if (col < 0 || row < 0 || col >= safeCols || row >= safeRows) continue;
    const o = (row * safeCols + col) * 4;
    const isLake = lakeIds !== undefined && lakeIds[i] >= 0;
    const isWater = isLake || isWaterTerrain(tile.terrain);
    const [r, g, b] = hexToThreeColor(DARK_TERRAIN[tile.terrain] ?? DARK_TERRAIN_FALLBACK);
    colorElev[o] = Math.round(r * 255);
    colorElev[o + 1] = Math.round(g * 255);
    colorElev[o + 2] = Math.round(b * 255);
    // Lakes sit above sea level in the world's data; draw them as shallow water.
    const elevation = isLake ? SEA_LEVEL * 0.8 : tile.geoParams.elevation;
    colorElev[o + 3] = Math.round(Math.min(1, Math.max(0, elevation)) * 255);
    const f = TERRAIN_FEATURES[tile.terrain] ?? [0, 0, 0];
    features[o] = isWater ? (isLake ? 255 : 160) : 0;
    features[o + 1] = Math.round(f[0] * 255);
    features[o + 2] = Math.round(f[1] * 255);
    features[o + 3] = Math.round(f[2] * 255);
  }

  const makeTexture = (data: Uint8Array): THREE.DataTexture => {
    const tex = new THREE.DataTexture(data, safeCols, safeRows, THREE.RGBAFormat, THREE.UnsignedByteType);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.colorSpace = THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  };
  const colorElevTex = makeTexture(colorElev);
  const featuresTex = makeTexture(features);

  const S = HEX_CONSTANTS.HEX_SIZE;
  const pad = PAINTED_GROUND_CONSTANTS.PADDING;
  const minX = -pad;
  const maxX = (safeCols - 1) * S * HEX_SCALE_X + pad;
  const minPy = -pad;
  const maxPy = (safeRows - 0.5) * S * HEX_SCALE_Y + pad;
  const width = maxX - minX;
  const height = maxPy - minPy;

  const geometry = new THREE.PlaneGeometry(width, height);
  const [dr, dg, db] = hexToThreeColor(DARK_WATER.deep);
  const [sr, sg, sb] = hexToThreeColor(DARK_WATER.shallow);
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
      uLightDir: { value: new THREE.Vector3(...PAINTED_GROUND_CONSTANTS.LIGHT_DIR).normalize() },
      uExposure: { value: variant.exposure },
      uSaturation: { value: variant.saturation },
      uTint: { value: new THREE.Vector3(...variant.tint) },
      uRelief: { value: variant.relief },
      uLightColor: { value: new THREE.Vector3(...variant.lightColor) },
      uShadowColor: { value: new THREE.Vector3(...variant.shadowColor) },
      uBrush: { value: variant.brush },
      uBlendSharp: { value: variant.blendSharpness },
      uWaterDeep: { value: new THREE.Vector3(dr, dg, db) },
      uWaterShallow: { value: new THREE.Vector3(sr, sg, sb) },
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
    dispose: () => {
      geometry.dispose();
      material.dispose();
      colorElevTex.dispose();
      featuresTex.dispose();
    },
  };
}
