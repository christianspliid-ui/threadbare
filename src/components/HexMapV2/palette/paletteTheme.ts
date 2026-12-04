/**
 * PaletteTheme — Feature-flagged color scheme system for HexMapV2.
 *
 * Every hardcoded color in the hex renderer is consolidated into themed palettes.
 * Three shipped themes: "dusk" (the dark painted world — the default, THR-2282),
 * "golden-hour" (the earlier warm flat map) and "dark-parchment" (cool/dark flat alt).
 *
 * NFP #1: Every color is named and tunable per-theme.
 * NFP #3: Theme selection is deterministic — URL param or explicit set, never random.
 * NFP #4: Unknown theme IDs fall back to the default theme.
 */

// ─── Theme Type ──────────────────────────────────────────────────────────────

export type PaletteThemeId = 'dusk' | 'golden-hour' | 'dark-parchment';

/** How the stamped terrain symbols are inked over the ground (THR-2282). */
export interface TerrainSymbolStyle {
  /** Ink colour (#RRGGBB) the symbol art leans toward. */
  readonly ink: string;
  /** 0 = the art's own colours, 1 = a pure ink silhouette. */
  readonly inkMix: number;
  /** Opacity of the whole symbol. */
  readonly opacity: number;
}

/**
 * Review styles for the terrain symbols on the painted ground, reachable by
 * `?symbols=<id>` until Christian picks one (THR-2282). `none` is the shipped default.
 */
export const TERRAIN_SYMBOL_STYLES: Record<string, TerrainSymbolStyle | null> = {
  none: null,
  'pale-ink': { ink: '#d8ccb0', inkMix: 1, opacity: 0.38 },
  'shadow-ink': { ink: '#0c0a08', inkMix: 1, opacity: 0.5 },
};

/**
 * How the painted ground is graded and lit (THR-2282). A theme that carries one draws
 * the ground as a single painted, lit surface (`scene/PaintedGroundMesh.ts`); a theme
 * without one draws the flat per-hex fill.
 */
export interface PaintedGroundLook {
  /** Multiplies every ground colour (1 = the theme's terrain colours as authored). */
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
  /** Width of the blend at the waterline and between hexes: lower = wider, softer. */
  readonly blendSharpness: number;
  /** Width of the blend between neighbouring land terrains: lower = wider, softer. */
  readonly landBlendSharpness: number;
  /** Opacity the hex grid lines are drawn at over this ground. */
  readonly gridOpacity: number;
}

/**
 * Complete color vocabulary for the hex renderer.
 * Every color used by scene meshes, overlays, and fog must come from here.
 */
export interface PaletteTheme {
  readonly id: PaletteThemeId;
  readonly displayName: string;

  // ── Scene ────────────────────────────────────────────────────────────────
  /** Canvas/scene background (THREE.Color hex int) */
  readonly sceneBackground: number;

  // ── Roads ────────────────────────────────────────────────────────────────
  /** Major road color (#RRGGBB) */
  readonly roadMajor: string;
  /** Trail/minor road color (#RRGGBB) */
  readonly roadTrail: string;

  // ── Borders & Capitals ───────────────────────────────────────────────────
  /** Political border color (THREE.Color hex int) */
  readonly borderColor: number;
  /** Capital marker color (THREE.Color hex int) — usually matches borderColor */
  readonly capitalColor: number;
  /** Capital ring overlay color (#RRGGBB) for canvas texture */
  readonly capitalRingColor: string;
  /** Geographic region border color (THREE.Color hex int) — dim, historical */
  readonly geoBorderColor: number;
  /**
   * Border ink for a Realm with no resolvable holder (#RRGGBB) — THR-1902. Every other
   * Realm's border takes its holder's heraldic ink (`scene/borderInk.ts`); `borderColor`
   * is no longer drawn by the realm border.
   */
  readonly borderInkUnheld: string;

  // ── Grid ─────────────────────────────────────────────────────────────────
  /** Hex grid line color (THREE.Color hex int) */
  readonly gridLineColor: number;

  // ── Elevation ────────────────────────────────────────────────────────────
  /** Elevation tick mark color (THREE.Color hex int) */
  readonly elevationTickColor: number;

  // ── Fog ──────────────────────────────────────────────────────────────────
  /** Unexplored hex fill color (#RRGGBB) — should match sceneBackground visually */
  readonly fogUnexploredColor: string;
  /**
   * What an unexplored in-grid hex shows — uncharted land as parchment (THR-1902,
   * THR-1878 plan § D12). With `texture` set and loaded, the texture (multiplied by
   * `textureTint`, white when absent); otherwise the flat `tint`. Never the scene
   * background: off-grid space keeps `sceneBackground` (Law 32).
   */
  readonly fogUnexploredFill: FogUnexploredFill;

  // ── Labels (CSS) ─────────────────────────────────────────────────────────
  /** Land label text color */
  readonly labelLandColor: string;
  /** River label text color */
  readonly labelRiverColor: string;
  /** Location label text color */
  readonly labelLocationColor: string;
  /** Label halo/outline color (rgba string for text-shadow) */
  readonly labelHaloColor: string;
  /** Label halo opacity (primary — 1px offset) */
  readonly labelHaloOpacity: number;
  /** Label halo opacity (secondary — 2px offset) */
  readonly labelHaloOpacityOuter: number;

  // ── Terrain & Water Overrides ──────────────────────────────────────────
  /**
   * Per-terrain color overrides (#RRGGBB). Keys match terrainPalette.ts.
   * Missing keys fall through to the base TERRAIN_PALETTE.
   */
  readonly terrainOverrides: Readonly<Record<string, string>>;
  /**
   * Per-water-type color overrides (#RRGGBB). Keys match waterPalette.ts.
   * Missing keys fall through to the base WATER_PALETTE.
   */
  readonly waterOverrides: Readonly<Record<string, string>>;
  /** Fallback color for unknown terrain types (#RRGGBB). */
  readonly fallbackTerrainColor: string;

  // ── Ground & rivers (THR-2282) ───────────────────────────────────────────
  /** The painted ground's look, or absent for the flat per-hex fill. */
  readonly paintedGround?: PaintedGroundLook;
  /** River line colour (#RRGGBB). Absent → the theme's deep-ocean colour, as before. */
  readonly riverColor?: string;
  /**
   * How the stamped terrain symbols are drawn. Absent → the art as authored. On a theme
   * with a painted ground, `null` draws no symbols: the paint carries the terrain.
   */
  readonly terrainSymbols?: TerrainSymbolStyle | null;
  /** Multiplies settlement and city model colours (#RRGGBB). Absent → as authored. */
  readonly settlementModelTint?: string;
}

/** The uncharted-land fill token (THR-1902). */
export interface FogUnexploredFill {
  /** Public path of the parchment texture, or null for a flat tint. */
  readonly texture: string | null;
  /** Flat fill (#RRGGBB) — used when `texture` is null or fails to load. */
  readonly tint: string;
  /** Multiplies the texture (#RRGGBB); white (as authored) when absent. */
  readonly textureTint?: string;
}

// ─── Theme Definitions ───────────────────────────────────────────────────────

/**
 * Dusk — the dark painted world (STYLE.md: environment at 10–40% brightness, only magic
 * is bright). Warm umber land under a low evening light. The default theme: Christian
 * picked it from three rendered candidates on 2026-12-02 (THR-2282).
 */
export const DUSK: PaletteTheme = {
  id: 'dusk',
  displayName: 'Dusk',

  sceneBackground:      0x08080a,
  roadMajor:            '#a8946a',  // pale dust — a road is lighter than the land it crosses
  roadTrail:            '#7c6c50',
  borderColor:          0xC83030,
  capitalColor:         0xC83030,
  capitalRingColor:     '#cc3333',
  geoBorderColor:       0x0a0806,
  borderInkUnheld:      '#9a8f7c',  // pale umber — reads on the dark ground
  gridLineColor:        0xd8ccb0,   // pale ink, drawn faint (paintedGround.gridOpacity)
  elevationTickColor:   0x0e0a06,
  fogUnexploredColor:   '#08080a',
  // The same paper, in evening light; a dark umber tint when it cannot load.
  fogUnexploredFill:    { texture: '/textures/parchment-512.png', tint: '#3a3026', textureTint: '#9c8c72' },
  labelLandColor:       '#e6dcc2',
  labelRiverColor:      '#9cc4d4',
  labelLocationColor:   '#e0d6bc',
  labelHaloColor:       '10,9,8',  // RGB triplet for rgba()
  labelHaloOpacity:     0.9,
  labelHaloOpacityOuter: 0.55,
  // Cold wastes are the deliberate exception to the brightness band, so terrain stays readable.
  terrainOverrides: {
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
  },
  waterOverrides: {
    shallows:   '#1f3d4a',
    ocean:      '#132736',
    deep_ocean: '#0d1722',
    lake:       '#17303c',
    river:      '#1f3d4a',
  },
  fallbackTerrainColor: '#444038',
  paintedGround: {
    exposure: 0.95,
    saturation: 0.95,
    tint: [1.06, 1.0, 0.9],
    relief: 1.0,
    lightColor: [1.25, 1.1, 0.85],
    shadowColor: [0.55, 0.55, 0.66],
    brush: 0.55,
    blendSharpness: 5.0,
    landBlendSharpness: 2.6,
    gridOpacity: 0.13,
  },
  riverColor: '#4d8496',
  settlementModelTint: '#8c8372',
  terrainSymbols: null,
} as const;

/**
 * Golden Hour — warm, sunlit parchment. The earlier default; the flat-fill fallback.
 * Warm-shifted greens, ivory halos, earth-tone roads, red political borders.
 */
export const GOLDEN_HOUR: PaletteTheme = {
  id: 'golden-hour',
  displayName: 'Golden Hour',

  sceneBackground:      0x0a0a0c,
  roadMajor:            '#6b5a40',
  roadTrail:            '#4a3d2c',
  borderColor:          0xC83030,
  capitalColor:         0xC83030,
  capitalRingColor:     '#cc3333',
  geoBorderColor:       0x000000,   // black — crisp historical borders
  borderInkUnheld:      '#3a3028',  // dark umber — a Realm whose holder cannot be read
  gridLineColor:        0x5D5E66,
  elevationTickColor:   0x2a1a0a,
  fogUnexploredColor:   '#0a0a0c',
  fogUnexploredFill:    { texture: '/textures/parchment-512.png', tint: '#3d3025' },
  labelLandColor:       '#1a1410',
  labelRiverColor:      '#1a4070',
  labelLocationColor:   '#1a1a1a',
  labelHaloColor:       '240,235,220',  // RGB triplet for rgba()
  labelHaloOpacity:     0.9,
  labelHaloOpacityOuter: 0.6,
  terrainOverrides:     {},  // Golden Hour uses base terrainPalette as-is
  waterOverrides:       {},  // Golden Hour uses base waterPalette as-is
  fallbackTerrainColor: '#888888',
} as const;

/**
 * Dark Parchment — cool, moonlit cartography. Alternate theme.
 * Desaturated blues, silver halos, slate roads, teal political borders.
 */
export const DARK_PARCHMENT: PaletteTheme = {
  id: 'dark-parchment',
  displayName: 'Dark Parchment',

  sceneBackground:      0x08080a,
  roadMajor:            '#4a5060',
  roadTrail:            '#333a48',
  borderColor:          0x3088A0,
  capitalColor:         0x3088A0,
  capitalRingColor:     '#3090a8',
  geoBorderColor:       0x000000,   // black — crisp historical borders
  borderInkUnheld:      '#8a8c96',  // pale slate — reads on the dark map
  gridLineColor:        0x484a52,
  elevationTickColor:   0x1a1a2a,
  fogUnexploredColor:   '#08080a',
  // Moonlit parchment: the same paper, cooled; a slate tint when it cannot load.
  fogUnexploredFill:    { texture: '/textures/parchment-512.png', tint: '#2a2d36', textureTint: '#a8b4c8' },
  labelLandColor:       '#c8c4b8',
  labelRiverColor:      '#70a0c0',
  labelLocationColor:   '#b8b4a8',
  labelHaloColor:       '12,12,16',  // RGB triplet for rgba()
  labelHaloOpacity:     0.85,
  labelHaloOpacityOuter: 0.5,
  // Dark Parchment: cool-shifted, desaturated moonlit terrain
  terrainOverrides: {
    // Lowland — muted sage/steel greens
    grassland:       '#6A7A58',
    savanna:         '#7A7854',
    steppe:          '#8A9068',
    floodplain:      '#5E6E50',
    // Forest — deep blue-greens
    light_forest:    '#5A7048',
    woodland:        '#4C6240',
    temperate_forest:'#3E5436',
    dense_forest:    '#344A30',
    boreal_forest:   '#3E5436',
    tropical_forest: '#2E4A38',
    // Wet — dark olive/slate
    marsh:           '#5E6450',
    swamp:           '#4E5A3C',
    moor_bog:        '#5A7A64',
    // Highland — cool stone/slate
    hills:           '#8A7A58',
    forested_hills:  '#4A5C3C',
    mountains:       '#6A5A40',
    high_mountains:  '#686468',
    plateau:         '#7A6A48',
    mountain_pass:   '#6E6448',
    // Desert — dusty lavender/grey
    sand_desert:     '#A0906A',
    sand_dunes:      '#968858',
    rocky_desert:    '#8A7050',
    hardened_clay:   '#907060',
    badlands:        '#7A5844',
    // Cold — blue-grey ice
    tundra:          '#B0B4B8',
    snow_fields:     '#A8ACB0',
    glacier:         '#909CA8',
    // Volcanic — charcoal/ember
    volcanic:        '#585458',
    volcano:         '#5C3430',
    lava:            '#8A4830',
    // Special
    broken_lands:    '#6A6460',
    dead_forest:     '#606060',
  },
  waterOverrides: {
    shallows:   '#4A7A90',
    ocean:      '#305878',
    deep_ocean: '#1E4060',
    lake:       '#2A5878',
    river:      '#4A7A90',
  },
  fallbackTerrainColor: '#606060',
} as const;

/** Why the Organic Shore switch is off on a painted-ground theme (Settings, WebGL debug tab). */
export const ORGANIC_SHORE_PAINTED_REASON = 'The painted ground draws its own shore. Pick Golden Hour or Dark Parchment to use this.';

// ─── Registry ────────────────────────────────────────────────────────────────

export const PALETTE_THEMES: Record<PaletteThemeId, PaletteTheme> = {
  'dusk': DUSK,
  'golden-hour': GOLDEN_HOUR,
  'dark-parchment': DARK_PARCHMENT,
} as const;

export const DEFAULT_PALETTE_THEME_ID: PaletteThemeId = 'dusk';

/**
 * Resolves a string to a valid PaletteThemeId, falling back to the default.
 * NFP #4: Never throws — unknown IDs silently resolve to the default theme.
 */
export function resolvePaletteThemeId(raw: string | null | undefined): PaletteThemeId {
  if (raw && raw in PALETTE_THEMES) {
    return raw as PaletteThemeId;
  }
  return DEFAULT_PALETTE_THEME_ID;
}
