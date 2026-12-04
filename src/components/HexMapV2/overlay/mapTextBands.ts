/**
 * mapTextBands.ts: what the map's text is for at each zoom (Christian, 2026-12-04).
 *
 * Each zoom level names one kind of thing, so the map never talks about everything at once:
 *
 * - **world** (furthest out): the land itself. Biome and area names, and the great
 *   landmarks (wonders, temples, the ruined cities of the elder age).
 * - **realm** (the middle): who holds the land. Kingdom names, capitals and cities.
 * - **local** (close in): what is here. Every settlement, the small places of interest
 *   and the rivers.
 *
 * Both label overlays read the band from here, so they cannot disagree.
 */

export type MapTextBand = 'world' | 'realm' | 'local';

/** The zoom (d3 scale) where each band starts. Below REALM_MIN_ZOOM is the world band. */
export const MAP_TEXT_BANDS = {
  REALM_MIN_ZOOM: 2.5,
  LOCAL_MIN_ZOOM: 7,
} as const;

/** The band a zoom falls in. A zoom that is not a number reads as the world band. */
export function mapTextBand(zoomLevel: number): MapTextBand {
  if (zoomLevel >= MAP_TEXT_BANDS.LOCAL_MIN_ZOOM) return 'local';
  if (zoomLevel >= MAP_TEXT_BANDS.REALM_MIN_ZOOM) return 'realm';
  return 'world';
}

/**
 * Location types that are great landmarks: named in the world band, beside the biomes.
 * Wonders, temples and the ruined cities, the places an atlas marks before any town.
 */
export const GREAT_LANDMARK_TYPES: ReadonlySet<string> = new Set([
  'place_of_power',
  'convergence',
  'ley_nexus',
  'temple',
  'ruined_city',
]);

export function isGreatLandmark(locationType: string | undefined): boolean {
  return locationType !== undefined && GREAT_LANDMARK_TYPES.has(locationType);
}
