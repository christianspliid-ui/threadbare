/**
 * Map-overlay z-bands (THR-1665, UI Law 35).
 *
 * Every HTML element positioned over the HexMapV2 canvas takes its z-index
 * from here — never a literal. The values are the sub-bands of the
 * "Map overlays" row (10–19) in `Docs/design-system/layout-zones.md`
 * § Z-Index Stacking Order; change them together with that table.
 *
 * The HexMapV2 container isolates its own stacking context
 * (`isolation: isolate`), so these values order the overlays among
 * themselves and can never outrank the HUD (20) or anything above it.
 *
 * Order, bottom to top: the canvas (0), the agent spotlight pulse, region
 * names, location names, and the hex hover tooltip on top — the tooltip is
 * what the player is reading right now, so no label may paint over it.
 */
export const MAP_OVERLAY_Z = {
  AGENT_PULSE: 11,
  REGION_LABELS: 12,
  LOCATION_LABELS: 13,
  /** THR-1878 — Threads lens name tags: above place names (a place name yields), below the tooltip. */
  LENS_NAME_TAGS: 14,
  /** Story marks (the First's ring, scene tags): the lens tags' band — above place names, below the tooltip. */
  STORY_MARKS: 14,
  /** Held mortals' rings, names and the roads ahead of them: the story marks' band. */
  MORTAL_ROADS: 14,
  /** The numbered roads a held mortal weighs: the story marks' band (they are pressed, so they sit with the scene tags). */
  CROSSROADS_MARKS: 14,
  /** The god's open moves (small card marks): pressed, so they sit with the numbered roads. */
  GOD_MOVES: 14,
  HEX_TOOLTIP: 15,
} as const;
