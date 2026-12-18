/**
 * HeldGroundLayer — the ground held for the god, drawn as a thin line around the hexes
 * within reach of every held place (`engine/heldGround.ts`).
 *
 * One outline around the union of those hexes, so two held places side by side read as
 * one piece of ground. Thinner and dimmer than the god's circle (`GodsCircleLayer`):
 * the circle moves with the presence, held ground stays where it is. Quad strips; fog
 * covers it and it is not pickable.
 *
 * NFP #1: ink, width and opacity are `HELD_GROUND_INK`.
 */
import * as THREE from 'three';
import type { HexCoord } from '../../../types';
import { hexNeighbors } from '../../../lib/hexMath';
import { hexToWorld } from '../../../lib/worldPosition';
import { HEX_CONSTANTS } from './HexFillMesh';
import { buildThickEdge, getEdgePoints } from './BorderMesh';
import { RENDER_ORDER, LAYER_Z } from './RenderLayers';
import { hexesInCircle } from './GodsCircleLayer';

/** The scene-graph name — what `snapshotScene().layersActive` lists. */
export const HELD_GROUND_LAYER_NAME = 'held_ground';

export const HELD_GROUND_INK = {
  /** Fired clay: warm like the circle's gold, plainly not the same line. */
  COLOR: '#c9774a',
  /** Line width in world units (a hex is 20 across). */
  WIDTH: 0.45,
  OPACITY: 0.7,
} as const;

/** What the map needs to draw held ground. */
export interface HeldGroundMapVM {
  /** The hex of each held place. */
  places: readonly HexCoord[];
  /** Hexes around each place that count as held ground. */
  reach: number;
}

export interface HeldGroundLayer {
  group: THREE.Group;
  /** Boundary edges drawn; 0 when nothing is held. */
  edges: number;
  dispose(): void;
}

const keyOf = (h: HexCoord): string => `${h.col},${h.row}`;

/** Every hex on held ground, once each. Exported for tests. */
export function heldGroundHexes(vm: HeldGroundMapVM, cols: number, rows: number): HexCoord[] {
  const seen = new Map<string, HexCoord>();
  for (const place of vm.places) {
    for (const hex of hexesInCircle(place, vm.reach, cols, rows)) seen.set(keyOf(hex), hex);
  }
  return [...seen.values()];
}

export function createHeldGroundLayer(vm: HeldGroundMapVM, cols: number, rows: number): HeldGroundLayer {
  const group = new THREE.Group();
  group.name = HELD_GROUND_LAYER_NAME;
  const size = HEX_CONSTANTS.HEX_SIZE;
  const positions: number[] = [];
  let edges = 0;
  const ground = heldGroundHexes(vm, cols, rows);
  const inside = new Set(ground.map(keyOf));
  for (const hex of ground) {
    const centre = hexToWorld(hex, size);
    hexNeighbors(hex).forEach((n, dir) => {
      if (inside.has(keyOf(n))) return;
      const { start, end } = getEdgePoints(centre, dir, size);
      buildThickEdge(start.x, start.y, end.x, end.y, HELD_GROUND_INK.WIDTH / 2, LAYER_Z.HELD_GROUND, positions);
      edges++;
    });
  }
  const geometry = new THREE.BufferGeometry();
  if (positions.length > 0) geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const material = new THREE.MeshBasicMaterial({
    color: new THREE.Color(HELD_GROUND_INK.COLOR),
    transparent: true,
    opacity: HELD_GROUND_INK.OPACITY,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = RENDER_ORDER.HELD_GROUND;
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  group.add(mesh);
  return {
    group,
    edges,
    dispose() {
      geometry.dispose();
      material.dispose();
      group.clear();
    },
  };
}
