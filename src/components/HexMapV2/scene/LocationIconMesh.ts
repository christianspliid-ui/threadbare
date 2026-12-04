/**
 * LocationIconMesh.ts — Three.js scene module for location icon sprites.
 *
 * Places one THREE.Sprite per location using the location icon registry.
 * Large locations (full/medium size class) are centered on the hex.
 * Smaller locations distribute on fixed vertex slots around the hex center,
 * using getFixedSlotOffset with VERTEX_ANGLES_DEG (0°/60°/120°/…).
 *
 * Capital locations additionally receive a red ring sprite overlay.
 *
 * Follows the SignifierMesh.ts pattern: factory function returns THREE.Group,
 * all tunable values are named constants.
 *
 * NFP #1 (tunability): LOCATION_ICON_Z, LOCATION_ICON_THRESHOLD, ring constants are named.
 * NFP #3 (determinism): ring slots sorted by name for stable assignment.
 * NFP #4 (fail-soft): An unknown location type draws the fallback mark at small (THR-1903);
 *   a missing texture skips — never crash.
 */

import * as THREE from 'three';
import { hexKey as hexKeyFn } from '../../../lib/hexKey';
import { hexToWorld } from '../../../lib/worldPosition';
import { getFixedSlotOffset } from '../../../lib/movementPath';
import { RENDER_ORDER, LAYER_Z } from './RenderLayers';
import { HEX_CONSTANTS } from './HexFillMesh';
import {
  LOCATION_ICON_REGISTRY,
  LOCATION_SIZE_SCALE,
  CENTERED_SIZE_CLASSES,
  resolvePlaceIconDef,
} from '../locations/locationIconRegistry';
import type { LocationSizeClass } from '../locations/locationIconRegistry';
import {
  buildLocationIconTexture,
  buildLocationIconTextureCache,
  notePlaceIconFallback,
  beginPlaceIconPass,
  LAIR_SPHERE_FILL_COLORS,
  CLEARED_LAIR_FILL_COLOR,
  PLACE_FALLBACK_TEXTURE_KEY,
} from '../locations/locationIconTextures';
import { getActivePalette } from '../palette/activePalette';
import { ANOMALY_SPHERE_MAP, ANOMALY_LOCATION_TYPES } from './anomalyConstants';
import {
  LANDMARK_CONSTANTS,
  LANDMARK_SPECS,
  landmarkCanvas,
  landmarkKindFor,
  landmarkVariant,
  pennantCanvas,
  type LandmarkCanvasCache,
} from './LandmarkMarks';
import {
  SLOT_RING_RADIUS,
  VERTEX_ANGLES_DEG,
  LOCATION_RING_SCALE_FACTOR,
  MAX_RING_LOCATIONS,
} from '../../../data/agent-visual-content';

// ── NFP #1: Tunable constants ─────────────────────────────────────────────────

/** Z offset for location icon sprites — from centralized LAYER_Z */
export const LOCATION_ICON_Z = LAYER_Z.LOCATIONS;

/**
 * Minimum zoom level (d3-zoom k) at which location icons are visible.
 * Matches SIGNIFIER_ZOOM_THRESHOLD: show at regional (k>=5) and hero-local (k>=15).
 */
export const LOCATION_ICON_THRESHOLD = 5;

/** Red color for capital location ring markers (hex string for canvas). */
const CAPITAL_RING_COLOR_DEFAULT = '#cc3333';

/** Canvas size for the capital ring texture. */
const CAPITAL_RING_SIZE = 128;

/** Gold color for the home-seat (throne) marker — THR-502. */
const SEAT_MARKER_COLOR = '#d4af37';

/** Canvas size for the seat marker texture. */
const SEAT_MARKER_SIZE = 128;

/**
 * Scale of the seat marker relative to its location icon sprite. The marker
 * (gold ring + crown) sits slightly larger than the icon so it reads as a halo.
 */
const SEAT_MARKER_SCALE = 1.15;

/**
 * Tint laid over a painted landmark so its pale stone sits inside the dusk world's
 * brightness instead of glowing on top of it. White leaves the paint as drawn.
 */
export const LANDMARK_TINT = '#d9cdb8';

/** Room under a landmark's ground line before its name, as a share of its size. */
export const LANDMARK_LABEL_CLEARANCE = 0.05;

/** How far below the hex centre a landmark's ground line sits, as a share of its size. */
export const LANDMARK_GROUND_DROP = 0.24;

/**
 * Painted landmarks for the places that have one (see LandmarkMarks.ts). `cache` keeps
 * the painted canvases across scene rebuilds. `farGroup` receives the marks that are
 * also drawn from far away, so the caller can show them at a wider zoom than the rest.
 */
export interface LandmarkOptions {
  cache: LandmarkCanvasCache;
  farGroup: THREE.Group;
}

// ── Types ─────────────────────────────────────────────────────────────────────

/**
 * Minimal node data needed to render a location icon.
 * Comes from the world graph — populated by game data, not hardcoded.
 */
export interface LocationNode {
  /** THR-1911 — the Location node id (a label click opens it). Optional: fixtures omit it. */
  id?: string;
  locationType: string;
  hexCol: number;
  hexRow: number;
  name: string;
  rarityTier?: number;
  isCapital?: boolean;
  /** Dominant sphere for lair nodes — drives sphere-tinted fill color */
  dominantSphere?: string;
  /** Lair escalation tier — drives sizeClass override (minor=small, major=medium, legendary=full) */
  lairTier?: string;
  /** True if this location is a natural anomaly (hidden treasure). */
  isAnomalyLocation?: boolean;
  /** True if the anomaly has been discovered through exploration. */
  discoveredByExploration?: boolean;
  /** True if this location is the ascendant's home seat (throne) — THR-502. */
  isHomeSeat?: boolean;
}

/**
 * Lair sizeClass override by tier.
 * Minor lairs render at 'small', major at 'medium', legendary at 'full'.
 * NFP #1: constants here — change game feel by changing tier mapping.
 */
const LAIR_TIER_SIZE_CLASS: Record<string, LocationSizeClass> = {
  minor:     'small',
  major:     'medium',
  legendary: 'full',
};

// ── Capital ring texture (built once) ────────────────────────────────────────

/**
 * Builds a white circle stroke texture for capital location ring markers. Each ring
 * sprite tints it with its Realm holder's ink (THR-1902), so one texture serves every
 * Realm; with no ink the sprite tints it the palette's `capitalRingColor`.
 *
 * NFP #4: If canvas context unavailable, returns a plain CanvasTexture.
 */
function buildCapitalRingTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = CAPITAL_RING_SIZE;
  canvas.height = CAPITAL_RING_SIZE;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.beginPath();
    ctx.arc(
      CAPITAL_RING_SIZE / 2,
      CAPITAL_RING_SIZE / 2,
      CAPITAL_RING_SIZE / 2 - 6,
      0,
      Math.PI * 2,
    );
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

// ── Home-seat marker texture (built once) ─────────────────────────────────────

/**
 * Builds the home-seat (throne) marker texture — THR-502: a gold ring with a
 * small crown above, on a transparent background. Distinct from the red capital
 * ring so a seat reads unambiguously as the player's throne.
 *
 * NFP #4: If canvas context unavailable (jsdom), returns a plain CanvasTexture.
 */
function buildSeatMarkerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = SEAT_MARKER_SIZE;
  canvas.height = SEAT_MARKER_SIZE;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = SEAT_MARKER_SIZE / 2;
    // Gold ring
    ctx.beginPath();
    ctx.arc(c, c, c - 8, 0, Math.PI * 2);
    ctx.strokeStyle = SEAT_MARKER_COLOR;
    ctx.lineWidth = 6;
    ctx.stroke();
    // Crown above the ring — three points on a base bar
    ctx.fillStyle = SEAT_MARKER_COLOR;
    const cw = SEAT_MARKER_SIZE * 0.30; // crown width
    const ch = SEAT_MARKER_SIZE * 0.16; // crown height
    const left = c - cw / 2;
    const right = c + cw / 2;
    const baseY = SEAT_MARKER_SIZE * 0.18;
    const topY = baseY - ch;
    ctx.beginPath();
    ctx.moveTo(left, baseY);
    ctx.lineTo(left, topY);
    ctx.lineTo(left + cw * 0.25, baseY - ch * 0.4);
    ctx.lineTo(c, topY - ch * 0.25);
    ctx.lineTo(right - cw * 0.25, baseY - ch * 0.4);
    ctx.lineTo(right, topY);
    ctx.lineTo(right, baseY);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

// ── Scene Module Factory ──────────────────────────────────────────────────────

/**
 * Creates a THREE.Group containing icon sprites for all provided locations.
 *
 * Large locations (full/medium size class) are centered on their hex.
 * Smaller locations (small/tiny) distribute in a ring with a rotation offset
 * from the agent ring to avoid overlap.
 *
 * @param locations  Array of location nodes to render
 * @returns          THREE.Group at RENDER_ORDER.LOCATIONS (8)
 *
 * NFP #3: Ring slots sorted by name for deterministic assignment.
 * NFP #4: Returns empty Group if locations is empty.
 *         Silently skips unknown locationType or missing textures — never crashes.
 */
/**
 * @param locations - Every place drawn on the map
 * @param capitalInkAt - THR-1902: the ink (#RRGGBB) of the Realm claiming a hex, or null
 *   for unclaimed ground — a capital's ring takes it. Absent → the palette's ring colour.
 */
export function createLocationIconMesh(
  locations: LocationNode[],
  capitalInkAt?: (col: number, row: number) => string | null,
  landmarks?: LandmarkOptions,
): THREE.Group {
  const group = new THREE.Group();
  group.renderOrder = RENDER_ORDER.LOCATIONS;
  if (landmarks) landmarks.farGroup.renderOrder = RENDER_ORDER.LOCATIONS;
  const landmarkTextures = new Map<string, THREE.CanvasTexture>();
  beginPlaceIconPass();

  if (locations.length === 0) return group;

  // Build texture cache for standard (non-lair) location types once (no per-frame cost)
  const textureCache = buildLocationIconTextureCache(LOCATION_ICON_REGISTRY);

  // Build sphere-tinted lair textures keyed as "lair:{sphere}" and "cleared_lair"
  for (const [sphere, fillColor] of Object.entries(LAIR_SPHERE_FILL_COLORS)) {
    const key = `lair:${sphere}`;
    if (!textureCache.has(key)) {
      textureCache.set(key, buildLocationIconTexture('lair', undefined, fillColor));
    }
  }
  // Fallback for unknown sphere — use default near-black fill
  if (!textureCache.has('lair:unknown')) {
    textureCache.set('lair:unknown', buildLocationIconTexture('lair'));
  }
  // The cleared lair keeps its muted fill (replaces the plain cleared_lair texture)
  textureCache.set('cleared_lair', buildLocationIconTexture('cleared_lair', undefined, CLEARED_LAIR_FILL_COLOR));

  // Build sphere-tinted anomaly textures keyed as "anomaly:{locationType}:{sphere}"
  for (const [anomalyType, sphere] of Object.entries(ANOMALY_SPHERE_MAP)) {
    const fillColor = LAIR_SPHERE_FILL_COLORS[sphere];
    if (!fillColor) continue;
    if (!(anomalyType in LOCATION_ICON_REGISTRY)) continue;
    const key = `anomaly:${anomalyType}`;
    if (!textureCache.has(key)) {
      textureCache.set(key, buildLocationIconTexture(anomalyType, undefined, fillColor));
    }
  }

  // Build capital ring texture lazily (shared across all capitals)
  let capitalRingTexture: THREE.CanvasTexture | null = null;
  // Build seat marker texture lazily (shared across seats — usually exactly one)
  let seatMarkerTexture: THREE.CanvasTexture | null = null;

  // Group locations by hex key for ring layout computation
  const hexGroups = new Map<string, LocationNode[]>();
  for (const loc of locations) {
    const key = hexKeyFn(loc.hexCol, loc.hexRow);
    if (!hexGroups.has(key)) hexGroups.set(key, []);
    hexGroups.get(key)!.push(loc);
  }

  // Sort each group by name for deterministic ring slot assignment (NFP #3)
  for (const hexLocs of hexGroups.values()) {
    hexLocs.sort((a, b) => a.name.localeCompare(b.name));
  }

  for (const hexLocs of hexGroups.values()) {
    // Partition into centered vs ring-eligible locations
    const centered: LocationNode[] = [];
    const ringEligible: LocationNode[] = [];

    for (const loc of hexLocs) {
      // NFP #4 / Law 58: an unknown type draws the fallback mark at small, warning once;
      // a subtype the map leaves off on purpose (UNDRAWN_PLACE_TYPES) draws nothing
      const placeIcon = resolvePlaceIconDef(loc.locationType);
      if (placeIcon.status === 'undrawn') continue;
      if (placeIcon.status === 'unknown') notePlaceIconFallback(loc.locationType);
      const iconDef = placeIcon.def;

      // Lair sizeClass override: use tier-based size, not registry default
      const effectiveSizeClass: LocationSizeClass =
        loc.locationType === 'lair' && loc.lairTier
          ? (LAIR_TIER_SIZE_CLASS[loc.lairTier] ?? iconDef.sizeClass)
          : iconDef.sizeClass;

      if (CENTERED_SIZE_CLASSES.has(effectiveSizeClass)) {
        centered.push(loc);
      } else {
        ringEligible.push(loc);
      }
    }

    // ── Render centered locations (at hex center, full registry scale) ──
    for (const loc of centered) {
      if (landmarks && addLandmarkSprite(group, loc, landmarks, landmarkTextures, 0, 0, capitalInkAt)) {
        if (loc.isHomeSeat) {
          if (!seatMarkerTexture) seatMarkerTexture = buildSeatMarkerTexture();
          addSeatMarker(landmarks.farGroup, loc, seatMarkerTexture, 0, 0, 1.0);
        }
        continue;
      }
      addLocationSprite(group, loc, textureCache, 0, 0, 1.0);

      if (loc.isCapital) {
        if (!capitalRingTexture) capitalRingTexture = buildCapitalRingTexture();
        addCapitalRing(group, loc, textureCache, capitalRingTexture, 0, 0, capitalInkAt);
      }
      if (loc.isHomeSeat) {
        if (!seatMarkerTexture) seatMarkerTexture = buildSeatMarkerTexture();
        addSeatMarker(group, loc, seatMarkerTexture, 0, 0, 1.0);
      }
    }

    // ── Render ring locations (distributed around hex center, downscaled) ──
    const visible = ringEligible.slice(0, MAX_RING_LOCATIONS);
    for (let i = 0; i < visible.length; i++) {
      const loc = visible[i];
      const offset = getFixedSlotOffset(i, visible.length, VERTEX_ANGLES_DEG, SLOT_RING_RADIUS);

      if (landmarks && addLandmarkSprite(group, loc, landmarks, landmarkTextures, offset.x, offset.y, capitalInkAt)) {
        if (loc.isHomeSeat) {
          if (!seatMarkerTexture) seatMarkerTexture = buildSeatMarkerTexture();
          addSeatMarker(group, loc, seatMarkerTexture, offset.x, offset.y, LOCATION_RING_SCALE_FACTOR);
        }
        continue;
      }
      addLocationSprite(group, loc, textureCache, offset.x, offset.y, LOCATION_RING_SCALE_FACTOR);

      if (loc.isCapital) {
        if (!capitalRingTexture) capitalRingTexture = buildCapitalRingTexture();
        addCapitalRing(group, loc, textureCache, capitalRingTexture, offset.x, offset.y, capitalInkAt);
      }
      if (loc.isHomeSeat) {
        if (!seatMarkerTexture) seatMarkerTexture = buildSeatMarkerTexture();
        addSeatMarker(group, loc, seatMarkerTexture, offset.x, offset.y, LOCATION_RING_SCALE_FACTOR);
      }
    }
  }

  return group;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Draws a place as its painted landmark, when its type has one and a canvas can be
 * painted. Returns false when the place keeps its carved icon (no landmark for the type,
 * an anomaly, or no 2D canvas), so the caller draws that instead.
 *
 * A mark at the hex centre whose kind is drawn from far away goes into
 * `landmarks.farGroup`; every other mark goes into `group`.
 */
function addLandmarkSprite(
  group: THREE.Group,
  loc: LocationNode,
  landmarks: LandmarkOptions,
  textures: Map<string, THREE.CanvasTexture>,
  offsetX: number,
  offsetY: number,
  capitalInkAt?: (col: number, row: number) => string | null,
): boolean {
  // Anomalies keep their own hidden, shimmer and sphere-tint rules.
  if (loc.isAnomalyLocation) return false;
  const kind = landmarkKindFor(loc.isCapital && loc.locationType === 'city' ? 'capital' : loc.locationType);
  if (!kind) return false;
  const variant = landmarkVariant(loc.name);
  const key = `${kind}:${variant}`;
  let texture = textures.get(key);
  if (!texture) {
    const canvas = landmarkCanvas(kind, variant, landmarks.cache);
    if (!canvas) return false;
    texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;
    textures.set(key, texture);
  }

  const spec = LANDMARK_SPECS[kind];
  const size = HEX_CONSTANTS.HEX_SIZE * 2 * spec.span;
  const { x: wx, y: wy } = hexToWorld({ col: loc.hexCol, row: loc.hexRow }, HEX_CONSTANTS.HEX_SIZE);
  const centred = offsetX === 0 && offsetY === 0;
  const target = spec.far && centred ? landmarks.farGroup : group;
  // The sprite hangs from its ground line, so growing it at far zoom keeps its feet in place.
  const anchorX = wx + offsetX;
  const anchorY = wy - offsetY - size * LANDMARK_GROUND_DROP;

  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: texture,
    color: new THREE.Color(LANDMARK_TINT),
    transparent: true,
    depthWrite: false,
  }));
  sprite.center.set(0.5, LANDMARK_CONSTANTS.ANCHOR_Y);
  sprite.position.set(anchorX, anchorY, LOCATION_ICON_Z);
  sprite.scale.set(size, size, 1);
  sprite.userData = { landmarkKind: kind, baseSize: size, hexKey: hexKeyFn(loc.hexCol, loc.hexRow) };
  target.add(sprite);

  if (kind === 'capital') {
    const pennant = pennantCanvas(landmarks.cache);
    if (pennant) {
      let pennantTexture = textures.get('pennant');
      if (!pennantTexture) {
        pennantTexture = new THREE.CanvasTexture(pennant);
        pennantTexture.needsUpdate = true;
        textures.set('pennant', pennantTexture);
      }
      const ink = capitalInkAt?.(loc.hexCol, loc.hexRow) ?? getActivePalette().capitalRingColor;
      const flag = new THREE.Sprite(new THREE.SpriteMaterial({
        map: pennantTexture,
        color: new THREE.Color(ink),
        transparent: true,
        depthWrite: false,
      }));
      // The pennant flies from the pole top: its own anchor is the hoist, and it is placed
      // relative to the mark's ground line so both grow together.
      const pole = LANDMARK_CONSTANTS.PENNANT_POLE_TOP;
      const poleUp = (1 - pole.y) - LANDMARK_CONSTANTS.ANCHOR_Y;
      flag.center.set(0.1, 0.65);
      const flagSize = size * LANDMARK_CONSTANTS.PENNANT_SIZE;
      flag.scale.set(flagSize, flagSize, 1);
      flag.userData = {
        landmarkKind: 'pennant', baseSize: flagSize,
        anchor: { x: anchorX, y: anchorY }, rise: { x: (pole.x - 0.5) * size, y: poleUp * size },
        hexKey: hexKeyFn(loc.hexCol, loc.hexRow),
      };
      flag.position.set(anchorX + (pole.x - 0.5) * size, anchorY + poleUp * size, LOCATION_ICON_Z + 0.001);
      target.add(flag);
    }
  }
  return true;
}

/**
 * How far below a place's anchor its name hangs when the place is drawn as a landmark,
 * in world units, or null when the place keeps its carved icon. `boost` is the far-zoom
 * growth of a centred, far-drawn mark (1 elsewhere).
 */
export function landmarkLabelDrop(locationType: string, centred: boolean, boost: number): number | null {
  const kind = landmarkKindFor(locationType);
  if (!kind) return null;
  const spec = LANDMARK_SPECS[kind];
  const size = HEX_CONSTANTS.HEX_SIZE * 2 * spec.span;
  const grown = spec.far && centred ? boost : 1;
  // Ground line, plus the little the contact shadow reaches below it.
  return size * LANDMARK_GROUND_DROP + size * grown * LANDMARK_LABEL_CLEARANCE;
}

/**
 * Sizes the far-drawn landmarks for the current zoom: `boost` multiplies each mark's
 * painted size around its ground line (1 = as painted). Called on zoom changes only.
 */
export function scaleFarLandmarks(farGroup: THREE.Group, boost: number): void {
  for (const child of farGroup.children) {
    const data = child.userData as {
      baseSize?: number; anchor?: { x: number; y: number }; rise?: { x: number; y: number };
    };
    if (typeof data.baseSize !== 'number') continue;
    child.scale.set(data.baseSize * boost, data.baseSize * boost, 1);
    if (data.anchor && data.rise) {
      child.position.x = data.anchor.x + data.rise.x * boost;
      child.position.y = data.anchor.y + data.rise.y * boost;
    }
  }
}

/**
 * Adds a location icon sprite to the group at the given offset from hex center.
 *
 * @param group         Target THREE.Group
 * @param loc           Location node data
 * @param textureCache  Pre-built texture cache
 * @param offsetX       X offset from hex center (0 for centered locations)
 * @param offsetY       Y offset from hex center (0 for centered locations)
 * @param scaleFactor   Additional scale multiplier (1.0 for centered, <1 for ring)
 */
function addLocationSprite(
  group: THREE.Group,
  loc: LocationNode,
  textureCache: Map<string, THREE.CanvasTexture>,
  offsetX: number,
  offsetY: number,
  scaleFactor: number,
): void {
  // Skip undiscovered anomalies — they render via shimmer layer, not as icons
  if (loc.isAnomalyLocation && !loc.discoveredByExploration) return;

  const placeIcon = resolvePlaceIconDef(loc.locationType);
  if (placeIcon.status === 'undrawn') return;
  const iconDef = placeIcon.def;

  // Lair-specific texture key: "lair:{sphere}" for tinted active lairs
  let textureKey = placeIcon.status === 'drawn' ? loc.locationType : PLACE_FALLBACK_TEXTURE_KEY;
  if (loc.locationType === 'lair') {
    const sphere = loc.dominantSphere ?? 'unknown';
    textureKey = `lair:${LAIR_SPHERE_FILL_COLORS[sphere] !== undefined ? sphere : 'unknown'}`;
  }
  // Anomaly-specific texture key: sphere-tinted fill for discovered anomalies
  if (loc.isAnomalyLocation && loc.discoveredByExploration && ANOMALY_LOCATION_TYPES.has(loc.locationType)) {
    textureKey = `anomaly:${loc.locationType}`;
  }

  const texture = textureCache.get(textureKey);
  if (!texture) return; // NFP #4: skip missing texture

  // Lair sizeClass override by tier; cleared_lair stays at registry default
  const effectiveSizeClass: LocationSizeClass =
    loc.locationType === 'lair' && loc.lairTier
      ? (LAIR_TIER_SIZE_CLASS[loc.lairTier] ?? iconDef.sizeClass)
      : iconDef.sizeClass;

  const spriteSize = HEX_CONSTANTS.HEX_SIZE * LOCATION_SIZE_SCALE[effectiveSizeClass] * scaleFactor;
  const { x: wx, y: wy } = hexToWorld({ col: loc.hexCol, row: loc.hexRow }, HEX_CONSTANTS.HEX_SIZE);

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(material);
  // Ring offset Y is flipped (SVG offset convention)
  sprite.position.set(wx + offsetX, wy - offsetY, LOCATION_ICON_Z);
  sprite.scale.set(spriteSize, spriteSize, 1);
  group.add(sprite);
}

/**
 * Adds a capital ring overlay sprite at the same position as the location icon.
 */
function addCapitalRing(
  group: THREE.Group,
  loc: LocationNode,
  textureCache: Map<string, THREE.CanvasTexture>,
  capitalRingTexture: THREE.CanvasTexture,
  offsetX: number,
  offsetY: number,
  capitalInkAt?: (col: number, row: number) => string | null,
): void {
  const { def: iconDef } = resolvePlaceIconDef(loc.locationType);
  if (!iconDef) return;
  const ringInk = capitalInkAt?.(loc.hexCol, loc.hexRow) ?? getActivePalette().capitalRingColor;

  const spriteSize = HEX_CONSTANTS.HEX_SIZE * LOCATION_SIZE_SCALE[iconDef.sizeClass];
  const { x: wx, y: wy } = hexToWorld({ col: loc.hexCol, row: loc.hexRow }, HEX_CONSTANTS.HEX_SIZE);

  const ringMaterial = new THREE.SpriteMaterial({
    map: capitalRingTexture,
    color: new THREE.Color(ringInk),
    transparent: true,
    depthWrite: false,
  });
  const ringSprite = new THREE.Sprite(ringMaterial);
  ringSprite.position.set(wx + offsetX, wy - offsetY, LOCATION_ICON_Z + 0.001);
  ringSprite.scale.set(spriteSize, spriteSize, 1);
  group.add(ringSprite);
}

/**
 * Adds a home-seat (throne) marker overlay sprite at the same position as the
 * location icon — THR-502. Rendered above the base icon (and above the capital
 * ring) so the gold ring + crown reads as the player's throne.
 */
function addSeatMarker(
  group: THREE.Group,
  loc: LocationNode,
  seatMarkerTexture: THREE.CanvasTexture,
  offsetX: number,
  offsetY: number,
  scaleFactor: number,
): void {
  const { def: iconDef } = resolvePlaceIconDef(loc.locationType);
  if (!iconDef) return;

  const spriteSize =
    HEX_CONSTANTS.HEX_SIZE * LOCATION_SIZE_SCALE[iconDef.sizeClass] * scaleFactor * SEAT_MARKER_SCALE;
  const { x: wx, y: wy } = hexToWorld({ col: loc.hexCol, row: loc.hexRow }, HEX_CONSTANTS.HEX_SIZE);

  const markerMaterial = new THREE.SpriteMaterial({
    map: seatMarkerTexture,
    transparent: true,
    depthWrite: false,
  });
  const markerSprite = new THREE.Sprite(markerMaterial);
  // Above base icon and capital ring (which sits at +0.001).
  markerSprite.position.set(wx + offsetX, wy - offsetY, LOCATION_ICON_Z + 0.002);
  markerSprite.scale.set(spriteSize, spriteSize, 1);
  group.add(markerSprite);
}
