> **title:** `The painted Dusk ground is the default map — THR-2282`
> **linear_issue:** THR-2282
> **author:** `Claude Code`
> **created:** 2026-12-02
> **three_pillars:** Engine `N/A — the renderer reads tiles and writes nothing` · Content `N/A — no authored content` · UI `done`

# The painted Dusk ground is the default map — THR-2282

*The map stops being a flat colour per hex and becomes the dark painted world the style guide describes.*

## Why this is load-bearing

The 2026-12-02 map fidelity assessment found that the map's look is capped by its drawing model, not by three.js: one flat colour per hex, one stamped symbol, no light, no relief, no surface. Christian chose the dark direction in chat ("lets go with dark") and picked **A, Dusk** from three rendered candidates on a decision card the same day. Every later step of the sequence (seamless uncharted paper and water, magic threads with glow, landmarks) is painted on top of this ground, and magic can only be "the only bright thing" once the land is dark. This plan turns the prototype's Dusk row into the shipped default.

## Substrate inventory

N/A — no Engine pillar. The renderer-side systems it extends are the HexMapV2 palette themes and the `HEX_FILL` render slot (see `Docs/canon/hex-map.md`).

| Existing subsystem (inventory name) | Status | This plan |
|---|---|---|
| none (render-only change) | n/a | n/a |

## Engine pillar

Engine: N/A — the renderer reads `tile.terrain`, `tile.geoParams.elevation` and the lake ids it already receives. No tick phase, graph node, edge or PRNG call changes.

## Content pillar

Content: N/A — no encounter, prose, attachment or data-table content.

## UI pillar

*Screenshot tool: headless Chromium with SwiftShader (it renders the WebGL canvas; Playwright DOM snapshots cannot).*

### Player-facing display

- **Ground.** With the default `dusk` theme the ground is one painted, lit surface: terrain colours blend across hex edges, the waterline is the half-way contour of a soft field (so coasts round hex corners and wander), a low evening light picks out mountains and hills from the world's own elevation, and a brush layer breaks up large areas.
- **Inks.** Labels, roads, the river line, the grid, the uncharted paper and the settlement models take `dusk` theme values so they read on dark land with no URL switch.
- **Fallback.** `?palette=golden-hour` (or Settings → Map Palette) still draws the earlier flat map. It stays until Christian has lived with the new one (NFP #6).
- **Terrain symbols.** Off on the painted ground by default: the paint carries the terrain. What replaces them was **Christian's call**: three options were rendered and put to him on a decision card (paint only / pale ink / dark shadow), and he picked **A, paint only** on 2026-12-02. The two ink styles stay reachable by `?symbols=<id>`.
- **Not changed, on purpose:** remembered land is not dimmed. Christian had the sepia wash on remembered hexes removed (THR-635), so this plan does not reintroduce a tint.

### Player-facing text

| Surface | Exact text the player reads | Complaint class touched | How the player understands it |
|---|---|---|---|
| `SettingsPanel` → Map Palette select | "Dusk" (new first option), "Golden Hour", "Dark Parchment" | none | The select's existing label, "Map Palette", names what it changes; picking one reloads the map in that look. |

No other text is added or changed.

### Playtest signal

A tester asked to describe the map says it is dark, or painted, or names the light on the mountains, and can still tell forest, mountain, plain and water apart without hovering.

### Event notifications

None.

### Debug inspection (DebugPanel)

`await window.__DEBUG.getMapChrome()` gains `ground: { mode: 'painted' | 'flat', palette: string, baked: boolean }`.

### Visual presence (HexMapV2)

`scene/PaintedGroundMesh.ts` takes the `HEX_FILL` slot. While it draws: the flat fill meshes are hidden but stay built (fog routing reads them), the coastline overlay and elevation ticks are hidden and their refs released, the grid draws at the look's `gridOpacity`, and the signifier group follows `resolveTerrainSymbolStyle()`.

## Wiring

> See checklist: Docs/plans/wiring-checklist.md

| Module | Orchestrator phase | UI component | GameState field | Trace emitted | Debug visibility |
|--------|-------------------|-------------|-----------------|---------------|-----------------|
| `scene/PaintedGroundMesh.ts` | none (render only) | `HexMapV2` | reads `tiles` | none | `getMapChrome().ground` |
| `palette/paletteTheme.ts` (`DUSK`) | none | `HexMapV2`, `Minimap`, `SettingsPanel` | none | none | `getMapChrome().ground.palette` |

## Interface impact

None. No cross-system read or write changes: the map already reads `tiles`, lake ids and the seed, and this plan adds no new reader or writer of engine state. `Docs/canon/interface-map.md` needs no row.

## Constants table

| Constant | Default | Purpose |
|----------|---------|---------|
| `DUSK.paintedGround.exposure` / `saturation` / `tint` | 0.95 / 0.95 / [1.06, 1.0, 0.9] | Overall grade of the ground |
| `DUSK.paintedGround.relief` | 1.0 | Strength of the relief light |
| `DUSK.paintedGround.lightColor` / `shadowColor` | [1.25, 1.1, 0.85] / [0.55, 0.55, 0.66] | What lit and shaded slopes lean toward |
| `DUSK.paintedGround.brush` | 0.55 | Strength of the brush layer |
| `DUSK.paintedGround.blendSharpness` / `landBlendSharpness` | 5.0 / 2.6 | Width of the blend between hexes, and between land terrains |
| `DUSK.paintedGround.gridOpacity` | 0.13 | Grid line opacity over the painted ground |
| `PAINTED_GROUND_CONSTANTS.WARP_AMOUNT` / `BROAD_WARP_AMOUNT` | 0.42 / 0.5 | How far fine and broad noise push a terrain edge (hex radii) |
| `PAINTED_GROUND_CONSTANTS.SHORE_SHARPNESS` / `SHORE_WANDER` | 2.2 / 0.3 | Roundness of the coast, and how far noise shifts it |
| `PAINTED_GROUND_CONSTANTS.LIGHT_DIR` | [-0.62, 0.55, 0.56] | Direction of the evening light |
| `PAINTED_GROUND_CONSTANTS.LAKE_DEPTH_FRACTION` | 0.8 | Depth a lake draws at, as a share of sea level |
| `PAINTED_GROUND_CONSTANTS.BAKE_TEXELS_PER_UNIT` / `BAKE_MAX_SIZE` | 8 / 4096 | Resolution of the one-time painted picture |
| `PAINTED_GROUND_CONSTANTS.WORLD_EDGE_OVERLAP` | 0.02 | How far the paint runs past the outermost hexes (the paint is clipped to the world's hexes so none shows outside the uncharted cover) |
| `TERRAIN_FEATURES` | per terrain | Crag, canopy and drift character |
| `DUSK.terrainOverrides` / `waterOverrides` | per terrain | Ground colours |
| `DUSK.riverColor` / `settlementModelTint` | `#4d8496` / `#8c8372` | River line; multiplier that keeps pale models in the brightness band |
| `TERRAIN_SYMBOL_STYLES` | `none`, `pale-ink`, `shadow-ink` | Review styles for the terrain symbols |

## Tracing

N/A — rendering emits no trace; the state is read through `getMapChrome().ground`.

## Fail-soft table

| Failure case | Fallback |
|--------------|----------|
| Theme has no `paintedGround` | Flat fill, coastline and ticks draw as before |
| Unknown `?palette=` | Default theme |
| Unknown `?symbols=` | Ignored; the theme's `terrainSymbols` applies |
| Unknown terrain | Theme fallback colour, no surface character |
| Tile without `geoParams` | Sea-level elevation (flat) |
| Tile outside the grid | Skipped |
| Empty world | Invisible mesh |
| The one-time bake fails (lost context, no render target) | The live shader draws the same picture, slower; a console warning |
| The scene is rebuilt during play (a road, border or settlement changed) | The kept picture is reused when the land, seed and look are unchanged (`paintedGroundKey`); the painter does not run again |
| The graphics context is lost and restored | The picture is drawn from kept bytes, which three uploads again; the ground does not go black |

## Three-pillar check

- [x] Engine pillar present (or N/A with rationale)
- [x] Content pillar present (or N/A with rationale)
- [x] UI pillar present (or N/A with rationale)
- [x] Wiring section connects them

## Vision audit

- [x] This plan does not contradict any Vision premise
- [ ] If it does, the Vision edit is part of this ticket's scope

## Rulebook impact

- [x] This plan does not change a rule of play (turn structure, action verb, prerequisite, resource, encounter, clock, win/loss)
- [ ] If it does, `Docs/canon/rulebook.md` is updated in the same PR

## NFP-compliance table

| NFP | Verdict | Note |
|-----|---------|------|
| 1. Tunability | PASS | Every number is a theme field or a named constant (table above) |
| 2. Inspectability | PASS | `getMapChrome().ground` reports mode and theme; no trace needed for a render path |
| 3. Determinism | PASS | Inputs are tiles, seed and world position; no random call |
| 4. Fail-soft | PASS | See the fail-soft table; unit-tested |
| 5. Narrative over mechanical perfection | PASS | The dark land is what lets magic read as the bright thing |
| 6. Additive over destructive | PASS | New theme and mesh; the flat fill and both older themes stay |
| 7. Performance budget | PASS | Profiled after Christian found the preview sluggish (2026-12-02): the shader run every frame cost 1117 ms/frame on the software renderer against 83 ms for the flat map. The ground is now painted once into a picture at build (`bakePaintedGround`) and drawn as one textured quad: 100 ms/frame on the same machine. The relief slope is computed from the height field itself (`landHeightAt`, `MACRO_SLOPE_STEP`) and the canvas grain is a small tiling texture drawn live over the picture, so the baked ground stays smooth at close zoom. A read on Christian's GPU confirms it |

## Done when

- [x] `?view=game&seeded&size=medium` shows the Dusk painted ground with no query parameter
- [x] `?palette=golden-hour` still shows the flat map
- [x] Coasts and forest edges no longer step along hex sides at whole-world zoom
- [x] Labels, roads, rivers and settlements read on the dark ground
- [x] Christian has picked what replaces the terrain symbols (A, paint only, 2026-12-02), and that pick is the theme default
- [x] The dark decision is in `STYLE.md` and `Docs/canon/hex-map.md`
- [ ] `npm test` and `npx vite build` pass; typecheck ratchet holds
- [ ] Closing commit body includes `Fixes THR-2282`
- [ ] Browser evidence at 1920×1080 and 2560×1440

## Coordination block

**Suggested model:** the strongest available — shader work judged by eye.

**Parallel-safe with:** engine and content tickets — it touches only `src/components/HexMapV2/`, two lines of `SettingsPanel.tsx`, the debug bridge type and docs.

**Mutex with:** any ticket editing the scene build block of `HexMapV2.tsx` or `palette/paletteTheme.ts` — both would rewrite the same lines.

**Files to touch:**
- Edit: `src/components/HexMapV2/scene/PaintedGroundMesh.ts` (prototype → theme-driven, rounded coast, tests)
- Edit: `src/components/HexMapV2/palette/paletteTheme.ts`, `palette/activePalette.ts` (the `dusk` theme, symbol styles)
- Edit: `src/components/HexMapV2/HexMapV2.tsx` (wiring, `getMapChrome().ground`)
- Edit: `scene/RiverMesh.ts`, `scene/SignifierMesh.ts`, `scene/SettlementModelMesh.ts`, `scene/CityModelMesh.ts` (theme inks)
- Edit: `STYLE.md`, `Docs/canon/hex-map.md`, `.claude/skills/hexmap-core/SKILL.md`

## Notes for the executor

- Do not dim remembered hexes (THR-635).
- Do not add a gate, probe or CI job for the look (pipeline freeze). Review is by before and after pictures in chat.
- Later steps of the sequence (seamless uncharted paper, water linework, magic threads, landmarks) are separate tickets.

## Forked-audit verdicts

Not run: the look was chosen by Christian from rendered pictures, and the plan was written alongside the build in an attended thread.
