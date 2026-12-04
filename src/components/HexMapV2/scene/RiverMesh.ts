import * as THREE from 'three';
import type { HexTile } from '../../../types';
import type { RiverPath } from '../../../engine/worldGenData';
import { hexToWorld, worldToHex } from '../../../lib/worldPosition';
import { SimplexNoise } from '../../../lib/simplexNoise';
import { WATER_PALETTE } from '../palette/waterPalette';
import { getActivePalette } from '../palette/activePalette';
import { RENDER_ORDER, LAYER_Z } from './RenderLayers';
import { HEX_CONSTANTS } from './HexFillMesh';
import { isWaterTerrain } from '../../../engine/coastline';
import { hexToThreeColor } from '../palette/colorUtils';

// ─── River rendering constants (NFP #1: all named, all tunable) ──────────────

/** Half-width of river at source (thin mountain stream), in world units */
const RIVER_WIDTH_SOURCE = 0.3;
/** Half-width of river at mouth (wide lowland river), in world units */
const RIVER_WIDTH_MOUTH = 1.9;
/** Intermediate waypoints inserted between each pair of hex centers */
const RIVER_MEANDER_SUBDIVISIONS = 4;
/** Noise frequency — lower = wider bends, higher = tighter wiggles */
const RIVER_MEANDER_NOISE_SCALE = 0.035;
/** Max perpendicular displacement as fraction of HEX_SIZE */
const RIVER_MEANDER_AMPLITUDE = 0.35;
/** Chaikin corner-cutting passes after noise displacement */
const RIVER_SMOOTH_PASSES = 3;
/** Added to seed so river noise differs from coastline noise */
const RIVER_SEED_OFFSET = 5501;
/** Z position — from centralized LAYER_Z (monotonic with renderOrder) */
const RIVER_Z_OFFSET = LAYER_Z.RIVERS;
/** Bias from hex center toward the exit/entry edge for terminus points */
const RIVER_TERMINUS_EDGE_BIAS = 0.6;

// ─── Painted look (the river is water with banks, not a flat ribbon) ─────────

/** How far the ribbon reaches past the water's edge, in water half-widths: room for the bank shadow. */
const RIVER_BANK_REACH = 2.1;
/** The bank shadow never gets thinner than this many world units, so thin streams still read. */
const RIVER_BANK_MIN_WIDTH = 0.35;
/** Strength of the dark bank shadow beside the water (0 = none). */
const RIVER_BANK_ALPHA = 0.5;
/** Colour of the bank shadow (wet earth). */
const RIVER_BANK_COLOR = '#0c1214';
/** How much the width wobbles along the river, as a fraction (brush pressure). */
const RIVER_WIDTH_WOBBLE = 0.18;
/** Noise frequency of the width wobble, per world unit. */
const RIVER_WIDTH_WOBBLE_SCALE = 0.09;
/** Share of the river's length over which a stream fades in at its source. */
const RIVER_SOURCE_FADE = 0.12;
/** Share of the river's length over which it dissolves into the sea or lake at its mouth. */
const RIVER_MOUTH_FADE = 0.07;
/** How much of the theme's river colour is mixed into the sea's shallows for the water body. */
const RIVER_BODY_TINT = 0.7;
/** How far the middle of the channel leans toward the deep-water colour (0 = same as the edges). */
const RIVER_CHANNEL_DEPTH = 0.6;
/** Strength of the streaks that run with the flow. */
const RIVER_FLOW_STREAKS = 0.16;
/** Strength of the thin pale line at the water's edge. */
const RIVER_EDGE_LIGHT = 0.22;
/** Corner-cutting passes on the hex-to-hex route before meanders are added: rounds the sharp turns. */
const RIVER_ROUTE_SMOOTH_PASSES = 1;
/** Length, in world units, over which a river fades as it slips under the sea or a lake. */
const RIVER_WATER_FADE_LENGTH = 9;
/** How much wider a river gets where it opens into the sea or a lake (0 = no flare). */
const RIVER_MOUTH_FLARE = 0.9;
/** Share of the river's length over which the mouth flares open. */
const RIVER_MOUTH_FLARE_SPAN = 0.1;
/** Share of the length over which a river that ends on land tapers away. */
const RIVER_LAND_END_FADE = 0.06;
/** Width growth along the river: below 1 the river widens early, above 1 it widens late. */
const RIVER_WIDTH_CURVE = 0.8;

// ─── Internal types ──────────────────────────────────────────────────────────

type Point2D = { x: number; y: number };

// ─── Geometry helpers ────────────────────────────────────────────────────────

function mid(a: Point2D, b: Point2D): Point2D {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function lerp2D(a: Point2D, b: Point2D, t: number): Point2D {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/**
 * Convert hex center path to edge-midpoint waypoints.
 * Routes through midpoints of shared hex edges rather than hex centers,
 * keeping the river away from hex center icons.
 */
function hexPathToEdgeMidpoints(centers: Point2D[], endsInWater = false): Point2D[] {
  if (centers.length < 2) return centers;

  const edgeMids: Point2D[] = [];

  // Start: offset from first center toward first shared edge
  const firstEdge = mid(centers[0], centers[1]);
  edgeMids.push(lerp2D(centers[0], firstEdge, RIVER_TERMINUS_EDGE_BIAS));

  // Interior: shared edge midpoints
  for (let i = 0; i < centers.length - 1; i++) {
    edgeMids.push(mid(centers[i], centers[i + 1]));
  }

  // End: offset from last center toward last shared edge
  // A river that ends in the sea or a lake runs on to that hex's centre, so it joins the
  // water instead of stopping short of the (wandering) painted shore.
  const lastEdge = mid(centers[centers.length - 2], centers[centers.length - 1]);
  edgeMids.push(endsInWater
    ? centers[centers.length - 1]
    : lerp2D(centers[centers.length - 1], lastEdge, RIVER_TERMINUS_EDGE_BIAS));

  return edgeMids;
}

/**
 * Insert evenly-spaced intermediate points between each pair of waypoints.
 * Provides more points for noise displacement, creating finer-grained meanders.
 */
function subdividePoints(points: Point2D[], subdivisions: number): Point2D[] {
  if (points.length < 2) return points;
  const result: Point2D[] = [points[0]];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    for (let s = 1; s <= subdivisions; s++) {
      const t = s / (subdivisions + 1);
      result.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
    result.push(b);
  }
  return result;
}

/**
 * Displace each interior point perpendicular to the local flow direction
 * using seeded simplex noise. Endpoints are pinned (no displacement) so
 * rivers start/end precisely at their terminus positions.
 *
 * NFP #3: Deterministic — same seed + same path = same meander.
 * NFP #4: Fail-soft — amplitude < 0.001 or < 3 points returns unchanged.
 */
function displaceRiverPath(
  points: Point2D[],
  seed: number,
  noiseScale: number,
  amplitude: number,
  hexSize: number,
): Point2D[] {
  if (amplitude < 0.001 || points.length < 3) return points;

  const noise = new SimplexNoise(seed + RIVER_SEED_OFFSET);
  const n = points.length;
  const displaced: Point2D[] = [];

  for (let i = 0; i < n; i++) {
    // Pin endpoints — no displacement at source or mouth
    if (i === 0 || i === n - 1) {
      displaced.push(points[i]);
      continue;
    }

    const prev = points[i - 1];
    const curr = points[i];
    const next = points[i + 1];

    // Tangent direction (prev → next)
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    const tLen = Math.sqrt(tx * tx + ty * ty) || 1;

    // Perpendicular normal (rotated 90°)
    const nx = ty / tLen;
    const ny = -tx / tLen;

    // Sample noise at current position
    const n1 = noise.noise2D(curr.x * noiseScale, curr.y * noiseScale);

    // Ramp: ease in over first 15% of path, ease out over last 10%
    // Prevents wild wiggles at headwaters and mouths
    const progress = i / (n - 1);
    const rampIn  = Math.min(1, progress / 0.15);
    const rampOut = Math.min(1, (1 - progress) / 0.10);
    const ramp = rampIn * rampOut;

    const disp = n1 * amplitude * hexSize * ramp;
    displaced.push({ x: curr.x + nx * disp, y: curr.y + ny * disp });
  }

  return displaced;
}

/**
 * Smooth an open path using Chaikin's corner-cutting algorithm.
 * Preserves first and last points exactly (endpoints stay pinned).
 */
function chaikinSmoothOpen(points: Point2D[], passes: number): Point2D[] {
  let pts = points;
  for (let pass = 0; pass < passes; pass++) {
    const n = pts.length;
    if (n < 3) break;
    const smoothed: Point2D[] = [pts[0]]; // pin start
    for (let i = 0; i < n - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      // Skip doubling first/last segment endpoints
      if (i > 0) {
        smoothed.push({ x: 0.75 * p0.x + 0.25 * p1.x, y: 0.75 * p0.y + 0.25 * p1.y });
      }
      if (i < n - 2) {
        smoothed.push({ x: 0.25 * p0.x + 0.75 * p1.x, y: 0.25 * p0.y + 0.75 * p1.y });
      }
    }
    smoothed.push(pts[n - 1]); // pin end
    pts = smoothed;
  }
  return pts;
}

/**
 * Convert a RiverPath's hex coords to a smoothed, meandering list of 3D world points.
 * All Y coordinates are negated (SVG y-down → Three.js y-up).
 *
 * NFP #3: Deterministic — pipeline is seeded.
 * NFP #4: Fail-soft — paths with < 2 hexes return empty array.
 */
function riverPathToWorldPoints(
  hexes: Array<{ col: number; row: number }>,
  seed: number,
  endsInWater = false,
): Point2D[] {
  if (hexes.length < 2) return [];

  // 1. Convert hex coords to world-space centers (Y-flipped for Three.js)
  const centers: Point2D[] = hexes.map(h => hexToWorld(h, HEX_CONSTANTS.HEX_SIZE));

  // 3. Route through edge midpoints (avoids hex center icons)
  let points = hexPathToEdgeMidpoints(centers, endsInWater);
  // Round the route's sharp hex-to-hex turns before the fine work.
  if (hexes.length > 3) points = chaikinSmoothOpen(points, RIVER_ROUTE_SMOOTH_PASSES);

  // 4. Subdivide for finer meander resolution
  points = subdividePoints(points, RIVER_MEANDER_SUBDIVISIONS);

  // 5. Displace perpendicular to flow using seeded noise
  const amplitudeScale = hexes.length === 2 ? 0.5 : 1.0;
  points = displaceRiverPath(
    points,
    seed,
    RIVER_MEANDER_NOISE_SCALE,
    RIVER_MEANDER_AMPLITUDE * amplitudeScale,
    HEX_CONSTANTS.HEX_SIZE,
  );

  // 6. Chaikin smoothing (fewer passes for 2-hex paths)
  const smoothPasses = hexes.length === 2 ? 1 : RIVER_SMOOTH_PASSES;
  points = chaikinSmoothOpen(points, smoothPasses);

  return points;
}

/**
 * Averages `values` along the path over a window of `length` world units (twice, so the
 * result eases in and out). Points are unevenly spaced, so the window is measured in distance.
 */
function fadeAlongPath(points: Point2D[], values: number[], length: number): number[] {
  const n = points.length;
  const travelled: number[] = [0];
  for (let i = 1; i < n; i++) {
    travelled.push(travelled[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  }
  const half = length / 4; // two passes of half the window each
  let current = values;
  for (let pass = 0; pass < 2; pass++) {
    const prefix: number[] = [0];
    for (let i = 0; i < n; i++) prefix.push(prefix[i] + current[i]);
    const next: number[] = [];
    let lo = 0;
    let hi = 0;
    for (let i = 0; i < n; i++) {
      while (travelled[i] - travelled[lo] > half) lo++;
      while (hi < n - 1 && travelled[hi + 1] - travelled[i] <= half) hi++;
      next.push((prefix[hi + 1] - prefix[lo]) / (hi - lo + 1));
    }
    current = next;
  }
  return current;
}

/**
 * Build the river ribbon from a list of centreline points. At each point two vertices are
 * emitted, offset perpendicular to the flow. The ribbon is wider than the water by
 * RIVER_BANK_REACH so the shader has room for the bank shadow; `across` runs from
 * -reach to +reach with ±1 at the water's edge.
 *
 * Vertex layout (per cross-section i): left = 2*i, right = 2*i + 1.
 */
function buildRibbon(
  points: Point2D[],
  sourceHalfWidth: number,
  mouthHalfWidth: number,
  noise: SimplexNoise,
  isWaterAt: (p: Point2D) => boolean = () => false,
  endsInWater = false,
): { positions: number[]; across: number[]; along: number[]; dist: number[]; land: number[]; indices: number[] } {
  const n = points.length;
  const positions: number[] = [];
  const across: number[] = [];
  const along: number[] = [];
  const dist: number[] = [];
  const land: number[] = [];
  const indices: number[] = [];
  let travelled = 0;

  // 1 where the river runs over land, 0 where it is under the sea or a lake, softened along
  // its length so it slips under the shore instead of being cut at a hex edge.
  const onLand = fadeAlongPath(points, points.map(p => (isWaterAt(p) ? 0 : 1)), RIVER_WATER_FADE_LENGTH);

  for (let i = 0; i < n; i++) {
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(n - 1, i + 1)];
    if (i > 0) travelled += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);

    // Tangent direction, and the normal perpendicular to it (rotated 90° CCW)
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    const tLen = Math.sqrt(tx * tx + ty * ty) || 1;
    const nx = -ty / tLen;
    const ny =  tx / tLen;

    // Width grows from source to mouth, with a slow wobble (brush pressure).
    const t = n > 1 ? i / (n - 1) : 0;
    const grown = sourceHalfWidth + (mouthHalfWidth - sourceHalfWidth) * Math.pow(t, RIVER_WIDTH_CURVE);
    const wobble = 1 + noise.noise2D(points[i].x * RIVER_WIDTH_WOBBLE_SCALE + 31.7, points[i].y * RIVER_WIDTH_WOBBLE_SCALE) * RIVER_WIDTH_WOBBLE;
    // An estuary: the river opens out where it meets the sea or a lake.
    const flareT = Math.min(1, Math.max(0, (t - (1 - RIVER_MOUTH_FLARE_SPAN)) / RIVER_MOUTH_FLARE_SPAN));
    const flare = endsInWater ? 1 + RIVER_MOUTH_FLARE * flareT * flareT * (3 - 2 * flareT) : 1;
    const halfWidth = grown * wobble * flare;
    // The ribbon reaches past the water for the bank; thin streams keep a minimum bank.
    const reach = Math.max(RIVER_BANK_REACH, (halfWidth + RIVER_BANK_MIN_WIDTH) / Math.max(halfWidth, 1e-4));
    const ribbonHalf = halfWidth * reach;

    const px = points[i].x;
    const py = points[i].y;
    positions.push(px + nx * ribbonHalf, py + ny * ribbonHalf, RIVER_Z_OFFSET);
    positions.push(px - nx * ribbonHalf, py - ny * ribbonHalf, RIVER_Z_OFFSET);
    across.push(reach, -reach);
    along.push(t, t);
    dist.push(travelled, travelled);
    land.push(onLand[i], onLand[i]);

    if (i > 0) {
      const a = 2 * (i - 1);      // prev left
      const b = 2 * (i - 1) + 1;  // prev right
      const c = 2 * i;             // curr left
      const d = 2 * i + 1;        // curr right
      indices.push(a, b, c);
      indices.push(b, d, c);
    }
  }
  return { positions, across, along, dist, land, indices };
}

// ─── Shader ──────────────────────────────────────────────────────────────────

const glsl = (v: number): string => (Number.isInteger(v) ? v.toFixed(1) : String(v));

const RIVER_VERTEX_SHADER = /* glsl */ `
  attribute float aAcross;
  attribute float aAlong;
  attribute float aDist;
  attribute float aMouth;
  attribute float aLand;
  varying float vLand;
  varying float vAcross;
  varying float vAlong;
  varying float vDist;
  varying float vMouth;
  void main() {
    vAcross = aAcross;
    vAlong = aAlong;
    vDist = aDist;
    vMouth = aMouth;
    vLand = aLand;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/**
 * Colours are worked in display (sRGB) values and written as they are, like the other
 * ink layers; there is no colour-space step at the end.
 */
const RIVER_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;
  uniform vec3 uWaterEdge;
  uniform vec3 uWaterMid;
  uniform vec3 uBank;
  varying float vAcross;
  varying float vAlong;
  varying float vDist;
  varying float vMouth;
  varying float vLand;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }

  void main() {
    float a = abs(vAcross);                       // 1.0 = the water's edge
    float aa = max(fwidth(a), 1e-4);
    float water = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, a);

    // A stream fades in at its source; at a mouth in the sea it dissolves into the water.
    float sourceFade = smoothstep(0.0, ${glsl(RIVER_SOURCE_FADE)}, vAlong);
    float mouthFade = mix(1.0, 1.0 - smoothstep(1.0 - ${glsl(RIVER_MOUTH_FADE)}, 1.0, vAlong), vMouth);
    // Under the sea or a lake the river is the same water: it is not drawn there.
    mouthFade *= smoothstep(0.08, 0.92, vLand);

    // Water: lighter at the edges, deeper in the channel, streaked along the flow.
    vec3 col = mix(uWaterEdge, uWaterMid, clamp(1.0 - a * a, 0.0, 1.0) * ${glsl(RIVER_CHANNEL_DEPTH)});
    float streak = vnoise(vec2(vDist * 0.22, vAcross * 2.6)) - 0.5;
    col *= 1.0 + streak * ${glsl(RIVER_FLOW_STREAKS)} * 2.0;
    float edgeLight = smoothstep(0.55, 0.95, a) * water;
    col += vec3(0.5, 0.56, 0.52) * edgeLight * ${glsl(RIVER_EDGE_LIGHT)} * (0.6 + 0.4 * vnoise(vec2(vDist * 0.5, 3.0)));

    // Bank: a soft dark strip of wet earth outside the water.
    float bank = (1.0 - water) * (1.0 - smoothstep(1.0, ${glsl(RIVER_BANK_REACH)}, a));
    bank *= bank;

    float waterAlpha = water * sourceFade * mouthFade;
    float bankAlpha = bank * ${glsl(RIVER_BANK_ALPHA)} * sourceFade * mouthFade * mouthFade;
    float alpha = waterAlpha + bankAlpha * (1.0 - waterAlpha);
    if (alpha < 0.004) discard;
    vec3 outCol = (col * waterAlpha + uBank * bankAlpha * (1.0 - waterAlpha)) / alpha;
    gl_FragColor = vec4(outCol, alpha);
  }
`;

// ─── Scene Module Factory ────────────────────────────────────────────────────

/**
 * Creates a THREE.Group containing a single merged mesh for all river paths.
 * Rivers render as curved blue overlay lines using quad strip geometry.
 * Width scales from thin mountain streams to wide lowland rivers.
 *
 * NFP #1: All constants named above.
 * NFP #3: Deterministic — seed drives meander noise.
 * NFP #4: Fail-soft — empty paths return empty group, short paths skipped.
 * NFP #7: All river paths merged into one BufferGeometry (minimal draw calls).
 *
 * @param riverPaths - River paths from worldgen (RiverPath[])
 * @param tiles - Tile array: tells the river where the sea and lakes are
 * @param lakeIds - Lake id per tile (-1 = none), so a river joins a lake as it joins the sea
 * @param seed - World seed for deterministic meander noise
 */
function buildRiverGeometry(
  riverPaths: RiverPath[],
  tiles: HexTile[],
  seed: number,
  lakeIds?: Int16Array,
): THREE.BufferGeometry | null {
  // Fail-soft: empty paths array
  if (!riverPaths || riverPaths.length === 0) return null;

  // Which hexes are water, so a river knows whether it ends in the sea or a lake.
  const waterHexes = new Set<string>();
  // A lake hex keeps its land terrain; `lakeIds` (one entry per tile, -1 = no lake) marks it.
  (tiles ?? []).forEach((tile, i) => {
    if (!tile?.coord) return;
    const isLake = lakeIds !== undefined && i < lakeIds.length && lakeIds[i] >= 0;
    if (isLake || isWaterTerrain(tile.terrain)) waterHexes.add(`${tile.coord.col},${tile.coord.row}`);
  });
  const noise = new SimplexNoise(seed + RIVER_SEED_OFFSET);

  // Accumulate all river ribbons into merged arrays (one draw call)
  const allPositions: number[] = [];
  const allAcross: number[] = [];
  const allAlong: number[] = [];
  const allDist: number[] = [];
  const allMouth: number[] = [];
  const allLand: number[] = [];
  const isWaterAt = (p: Point2D): boolean => {
    const h = worldToHex(p.x, p.y, HEX_CONSTANTS.HEX_SIZE);
    return waterHexes.has(`${h.col},${h.row}`);
  };
  const allIndices: number[] = [];
  let vertexOffset = 0;

  for (const riverPath of riverPaths) {
    // Fail-soft: skip rivers with < 2 hexes
    if (!riverPath.hexes || riverPath.hexes.length < 2) continue;

    const last = riverPath.hexes[riverPath.hexes.length - 1];
    const endsInWater = waterHexes.has(`${last.col},${last.row}`);

    // Generate smoothed world-space centerline
    const points = riverPathToWorldPoints(riverPath.hexes, seed, endsInWater);
    if (points.length < 2) continue;

    const ribbon = buildRibbon(points, RIVER_WIDTH_SOURCE, RIVER_WIDTH_MOUTH, noise, isWaterAt, endsInWater);
    const count = ribbon.positions.length / 3;
    for (const v of ribbon.positions) allPositions.push(v);
    for (const v of ribbon.across) allAcross.push(v);
    for (const v of ribbon.along) allAlong.push(v);
    for (const v of ribbon.dist) allDist.push(v);
    for (const v of ribbon.land) allLand.push(v);
    for (let i = 0; i < count; i++) allMouth.push(endsInWater ? 1 : 0);
    for (const v of ribbon.indices) allIndices.push(v + vertexOffset);
    vertexOffset += count;
  }

  // If no valid paths produced geometry, return empty group
  if (allPositions.length === 0) return null;

  const mergedGeo = new THREE.BufferGeometry();
  mergedGeo.setAttribute('position', new THREE.Float32BufferAttribute(allPositions, 3));
  mergedGeo.setAttribute('aAcross', new THREE.Float32BufferAttribute(allAcross, 1));
  mergedGeo.setAttribute('aAlong', new THREE.Float32BufferAttribute(allAlong, 1));
  mergedGeo.setAttribute('aDist', new THREE.Float32BufferAttribute(allDist, 1));
  mergedGeo.setAttribute('aMouth', new THREE.Float32BufferAttribute(allMouth, 1));
  mergedGeo.setAttribute('aLand', new THREE.Float32BufferAttribute(allLand, 1));
  mergedGeo.setIndex(allIndices);
  return mergedGeo;
}

// ─── The river as part of the painted ground ────────────────────────────────

/**
 * Writes how much "river" each pixel is: 1 on the centreline, 0.5 at the water's edge,
 * 0 one more half-width out. The painted ground reads this as water, so a river gets the
 * same shore as the sea and the two join without a seam.
 */
const RIVER_FIELD_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;
  varying float vAcross;
  varying float vAlong;
  varying float vDist;
  varying float vMouth;
  varying float vLand;
  void main() {
    float field = clamp(1.0 - abs(vAcross) * 0.5, 0.0, 1.0);
    // A stream grows out of nothing at its source; a river that ends on land tapers away.
    field *= smoothstep(0.0, ${glsl(RIVER_SOURCE_FADE)}, vAlong);
    field *= mix(1.0 - smoothstep(1.0 - ${glsl(RIVER_LAND_END_FADE)}, 1.0, vAlong), 1.0, vMouth);
    gl_FragColor = vec4(field, field, field, 1.0);
  }
`;

/**
 * The rivers as a mesh that draws their water field (see RIVER_FIELD_FRAGMENT_SHADER), for
 * the painted ground to bake in. Overlapping rivers keep the larger value. Returns null
 * when there is no river. The caller disposes `geometry` and `material`.
 */
export function createRiverFieldMesh(
  riverPaths: RiverPath[],
  tiles: HexTile[],
  seed: number,
  lakeIds?: Int16Array,
): THREE.Mesh | null {
  const geometry = buildRiverGeometry(riverPaths, tiles, seed, lakeIds);
  if (!geometry) return null;
  const material = new THREE.ShaderMaterial({
    vertexShader: RIVER_VERTEX_SHADER,
    fragmentShader: RIVER_FIELD_FRAGMENT_SHADER,
    side: THREE.DoubleSide,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendEquation: THREE.MaxEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * Creates a THREE.Group containing a single merged mesh for all river paths: the river as
 * an overlay. Used where the ground is not painted (the flat themes, or a failed bake);
 * on the painted ground the river is baked into the ground instead (createRiverFieldMesh).
 */
export function createRiverMesh(
  riverPaths: RiverPath[],
  tiles: HexTile[],
  seed: number,
  lakeIds?: Int16Array,
): THREE.Group {
  const group = new THREE.Group();
  group.renderOrder = RENDER_ORDER.RIVERS;
  const mergedGeo = buildRiverGeometry(riverPaths, tiles, seed, lakeIds);
  if (!mergedGeo) return group;

  // The river is the same water as the sea it runs to, lifted a little so it reads on land.
  const palette = getActivePalette();
  const shallows = palette.waterOverrides['shallows'] ?? WATER_PALETTE['shallows'];
  const deep = palette.waterOverrides['deep_ocean'] ?? WATER_PALETTE['deep_ocean'];
  const tint = palette.riverColor ?? shallows;
  const edge = new THREE.Vector3(...hexToThreeColor(shallows)).lerp(new THREE.Vector3(...hexToThreeColor(tint)), RIVER_BODY_TINT);
  const midChannel = edge.clone().lerp(new THREE.Vector3(...hexToThreeColor(deep)), 0.5);

  const mat = new THREE.ShaderMaterial({
    vertexShader: RIVER_VERTEX_SHADER,
    fragmentShader: RIVER_FRAGMENT_SHADER,
    uniforms: {
      uWaterEdge: { value: edge },
      uWaterMid: { value: midChannel },
      uBank: { value: new THREE.Vector3(...hexToThreeColor(RIVER_BANK_COLOR)) },
    },
    side: THREE.DoubleSide,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });

  const mesh = new THREE.Mesh(mergedGeo, mat);
  mesh.renderOrder = RENDER_ORDER.RIVERS;
  group.add(mesh);

  return group;
}
