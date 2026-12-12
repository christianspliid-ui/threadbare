---
name: hexmap
description: Traps already paid for in the Three.js hex map (src/components/HexMapV2). Load before changing the map's camera, colors, coastline, instanced meshes or map tests, and before checking the map by screenshot.
---

# Hex map: what the code will not tell you

The code is the reference for how the map is built (`src/components/HexMapV2/`, `src/lib/hexMath.ts`, `src/engine/coastline.ts`). This page only lists mistakes that were made once and cost time. For how the map should look, use the steering views in `CLAUDE.md`, never an old document.

## Camera and zoom

- d3-zoom owns all camera state. Set the camera only through `syncCameraToZoom()` (`camera/D3ZoomCamera.ts`).
- Never use d3-zoom's default wheel handler. The camera maps `cx = -tx/k`, `cy = ty/k` with a Y flip, and the default zoom-toward-cursor math is silently wrong with it.
- `resizeHexScene` may only change the renderer size. If a resize touches the camera frustum the grid snaps to a corner. Re-sync from d3-zoom after a resize.
- The secondary listener `zoom.on('zoom.labels')` must be removed with `null` by name in cleanup. `zoom.on('zoom', null)` removes only the primary one.

## Coordinates

- The grid is flat-top, odd-q offset. Three.js is y-up and `hexToPixel` is y-down: world position is `(x, -y, 0)`. The flip applies to contour loops, label positions and raycasting (`interaction/HexRaycaster.ts`), and it reverses winding order.
- Neighbors depend on column parity. Dedup anything on a hex edge by the pair of hex coordinates, not by vertex position.

## Color

- `renderer.toneMapping = THREE.NoToneMapping` and `outputColorSpace = THREE.SRGBColorSpace` in `scene/HexSceneSetup.ts` are load-bearing. With default tone mapping all terrain colors wash into one shade.
- Always pass `THREE.SRGBColorSpace` to `color.setRGB()`, or the color is gamma-corrected twice.

## Meshes

- Never share one geometry between InstancedMeshes that set per-instance attributes (`aUvRect`): the last mesh's buffer wins. Clone the geometry per mesh and set `frustumCulled = false`.
- `LineBasicMaterial` linewidth above 1 does nothing in WebGL. Draw quad strips.
- Build canvas textures once. Do not rebuild them on each props change or frame.

## Coastline: approaches that failed, do not retry

| Approach | Why it failed |
|---|---|
| Ocean mask with dozens of land-contour holes | earcut triangulation fails silently at that complexity |
| Filled land contour drawn above the terrain | Covers the per-hex colors; stencil clipping replaced it |
| Depth-band fills with land holes | earcut again |
| depthTest tricks | Differ between graphics cards |
| Shrinking coastal hexes | Leaves gaps between hexes |

The scalar field needs a margin at least as wide as the blob radius, or contours at the map edge come out as triangles.

## Tests (jsdom)

- There is no WebGL in tests. Assert on geometry, instance counts, matrices and colors, not pixels.
- jsdom has no `Image` and no `OffscreenCanvas`. Stub them with `vi.stubGlobal`; for `Image`, fire `onerror` from a microtask in the `src` setter.

## Looking at the map

- A DOM snapshot sees an empty `<canvas>`. Only a real screenshot shows the map.
- Use `/?view=game&seeded&size=medium`. Without `size=medium` the seeded world is the large map and the tick loop stalls. `&nofog` turns the fog off.
- Advance time with `await window.__DEBUG.tick(n)`. An automated tab counts as hidden and the normal loop is throttled.
- Measure `innerWidth` and `innerHeight` when you capture and report those; do not assume 1920×1080.

## When something looks wrong

| Symptom | Look at |
|---|---|
| Blank map, canvas present | Scene setup, camera position, stencil state |
| All terrain one color | Tone mapping, or an opaque layer above the fills |
| Zoom does not converge on the cursor | The default wheel handler crept back in |
| Grid jumps on resize | Resize touched the camera |
| Mortals not visible | Zoom tier in `scene/ZoomVisibilityMatrix.ts` |
