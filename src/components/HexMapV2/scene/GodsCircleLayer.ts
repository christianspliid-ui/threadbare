/**
 * GodsCircleLayer — the god's circle of influence, drawn as one line around the hexes
 * within reach of the presence (`engine/godsCircle.ts`).
 *
 * An edge is drawn where a hex inside the circle meets one outside it, so the circle
 * reads as a single outline that follows the hex grid. Quad strips, because a WebGL
 * line is one pixel wide whatever its linewidth. Fog covers it (below FOG) and it is
 * not pickable: a click reaches the hex.
 *
 * NFP #1: ink, width and opacity are `GODS_CIRCLE_INK`.
 */
import * as THREE from 'three';
import type { HexCoord } from '../../../types';
import { hexDistance, hexNeighbors } from '../../../lib/hexMath';
import { hexToWorld } from '../../../lib/worldPosition';
import { HEX_CONSTANTS } from './HexFillMesh';
import { buildThickEdge, getEdgePoints } from './BorderMesh';
import { RENDER_ORDER, LAYER_Z } from './RenderLayers';

/** The scene-graph name — what `snapshotScene().layersActive` lists. */
export const GODS_CIRCLE_LAYER_NAME = 'gods_circle';

export const GODS_CIRCLE_INK = {
  /** Pale gold: the god's own colour on the map, lighter than the frontier line. */
  COLOR: '#f2dc9a',
  /** Line width in world units (a hex is 20 across). */
  WIDTH: 0.9,
  OPACITY: 0.6,
} as const;

/** What the map needs to draw the circle. */
export interface GodsCircleMapVM {
  centre: HexCoord;
  radius: number;
}

export interface GodsCircleLayer {
  group: THREE.Group;
  /** Boundary edges drawn; 0 when the circle is empty. */
  edges: number;
  dispose(): void;
}

/** Every hex within `radius` of `centre` that lies on the grid. Exported for tests. */
export function hexesInCircle(centre: HexCoord, radius: number, cols: number, rows: number): HexCoord[] {
  const out: HexCoord[] = [];
  const r = Math.max(0, Math.floor(radius));
  for (let col = centre.col - r; col <= centre.col + r; col++) {
    for (let row = centre.row - r - 1; row <= centre.row + r + 1; row++) {
      if (col < 0 || row < 0 || col >= cols || row >= rows) continue;
      if (hexDistance(centre, { col, row }) <= r) out.push({ col, row });
    }
  }
  return out;
}

export function createGodsCircleLayer(vm: GodsCircleMapVM, cols: number, rows: number): GodsCircleLayer {
  const group = new THREE.Group();
  group.name = GODS_CIRCLE_LAYER_NAME;
  const size = HEX_CONSTANTS.HEX_SIZE;
  const positions: number[] = [];
  let edges = 0;
  for (const hex of hexesInCircle(vm.centre, vm.radius, cols, rows)) {
    const centre = hexToWorld(hex, size);
    hexNeighbors(hex).forEach((n, dir) => {
      if (hexDistance(vm.centre, n) <= vm.radius) return;
      const { start, end } = getEdgePoints(centre, dir, size);
      buildThickEdge(start.x, start.y, end.x, end.y, GODS_CIRCLE_INK.WIDTH / 2, LAYER_Z.GODS_CIRCLE, positions);
      edges++;
    });
  }
  const geometry = new THREE.BufferGeometry();
  if (positions.length > 0) geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const material = new THREE.MeshBasicMaterial({
    color: new THREE.Color(GODS_CIRCLE_INK.COLOR),
    transparent: true,
    opacity: GODS_CIRCLE_INK.OPACITY,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = RENDER_ORDER.GODS_CIRCLE;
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
