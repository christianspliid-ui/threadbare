/**
 * Region Naming — generates culture-driven or wilderness names for geographic regions.
 *
 * A region a dead empire once held is named after that empire's land ("Korrash Wastes")
 * or by plain geography. Unclaimed regions get plain geographic names.
 */

import type { WorldGraph } from './graph';
import type { RegionFeatureType } from './regionDetection';
import {
  REGION_NAME_FRAGMENTS,
  CLAIMED_NAME_PATTERNS,
  UNCLAIMED_NAME_PATTERNS,
} from '../data/region-name-content';

/** Pick a random element */
function pick<T>(rng: () => number, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}

/** Human-readable feature type label for patterns */
const FEATURE_LABELS: Record<RegionFeatureType, string> = {
  mountain_range: 'Mountains',
  hill_country: 'Hills',
  forest: 'Forest',
  plains: 'Plains',
  desert: 'Desert',
  wetland: 'Marshes',
  tundra: 'Wastes',
  river: 'River',
  lake: 'Lake',
  sea: 'Sea',
};

/**
 * Generate a name for a geographic region.
 *
 * @param featureType - The geographic feature category
 * @param historicalCultureId - The historical culture that claimed this region (undefined = wilderness)
 * @param graph - The world graph (to look up culture identity)
 * @param rng - Seeded PRNG
 * @param usedNames - Set of already-used names for collision avoidance
 * @returns A generated region name
 */
export function generateRegionName(
  featureType: RegionFeatureType,
  historicalCultureId: string | undefined,
  graph: WorldGraph,
  rng: () => number,
  usedNames: Set<string>,
): string {
  const maxRetries = 3;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const name = historicalCultureId
      ? generateClaimedName(featureType, historicalCultureId, graph, rng)
      : generateWildernessName(featureType, rng);

    if (!usedNames.has(name) || attempt === maxRetries) {
      return name;
    }
  }

  // Fallback — should not reach here
  return generateWildernessName(featureType, rng);
}

/** Numbers the older claimed-name generator took after the pattern; kept so later draws do not move. */
const CLAIMED_NAME_RNG_DRAWS = 4;

function generateClaimedName(
  featureType: RegionFeatureType,
  cultureId: string,
  graph: WorldGraph,
  rng: () => number,
): string {
  const cultureNode = graph.getNode(cultureId);
  const land = typeof cultureNode?.properties.landName === 'string' ? cultureNode.properties.landName : '';

  const geoKey = featureType === 'sea' ? 'lake' : featureType;
  const geo = REGION_NAME_FRAGMENTS[geoKey as Exclude<RegionFeatureType, 'sea'>];

  // A culture with no land name (an old save, a test fixture) gets the plain patterns only.
  const patterns = land ? CLAIMED_NAME_PATTERNS : CLAIMED_NAME_PATTERNS.filter(p => !p.includes('{land}'));
  const pattern = pick(rng, patterns.length > 0 ? patterns : UNCLAIMED_NAME_PATTERNS);
  const draws: number[] = [];
  for (let i = 0; i < CLAIMED_NAME_RNG_DRAWS; i++) draws.push(rng());
  const at = <T,>(arr: readonly T[], n: number): T => arr[Math.floor(n * arr.length)];

  return pattern
    .replace('{land}', land)
    .replace('{geo_adj}', at(geo.adjectives, draws[0]))
    .replace('{geo_noun}', at(geo.nouns, draws[2]))
    .replace('{feature_type}', FEATURE_LABELS[featureType]);
}

function generateWildernessName(
  featureType: RegionFeatureType,
  rng: () => number,
): string {
  const geoKey = featureType === 'sea' ? 'lake' : featureType;
  const geo = REGION_NAME_FRAGMENTS[geoKey as Exclude<RegionFeatureType, 'sea'>];

  const pattern = pick(rng, UNCLAIMED_NAME_PATTERNS);

  return pattern
    .replace('{geo_adj}', pick(rng, geo.adjectives))
    .replace('{geo_noun}', pick(rng, geo.nouns))
    .replace('{feature_type}', FEATURE_LABELS[featureType]);
}
