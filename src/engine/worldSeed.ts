// src/engine/worldSeed.ts

/**
 * World Seeding — procedural world population.
 *
 * Creates actors, locations, artifacts, and relationships from
 * cosmology profile + seed + echo injections.
 */
import { genderForArchetype } from '../data/portrait-assets';
import { WorldGraph } from './graph';
import { seedEncounterTraitDefinitions } from './traitDefinitionSeeding';
import { seedFirstMarkTraits } from './firstMark';
import { generateRoadEdges } from './roadNetwork';
import type { CosmologyProfile, SphereName, HexTile, TerrainType, LocationSubtype } from '../types/index';
import { SPHERE_NAMES } from '../types/index';
import type { AxiologicalProfile } from '../types/agent';
import { VALUE_PAIRS } from '../types/agent';
import type { ReachDomain } from '../types/traits';
import type { PossessionSubcategory } from '../types/attachments';
import type { EchoDefinition } from '../types/echo';
import type { ActiveInjection } from './echo';
import { NARRATIVE_ARCHETYPES } from '../data/archetype-content';
import { assignCooperationStrategy } from './disposition';
import { DEFAULT_REPUTATION } from '../types/disposition';
import type { FundamentState } from '../types/worldSoul';
import { generateCultures, assignCulturesToActors, registerPregenCultures, assignCultureToLocation, assignCultureToActor, stampCultureCustomVariants, pickNearestHeartland } from './cultureGenerator';
import type { PregenCulture } from './cultureGenerator';
import type { Province } from './worldgen/types';
import {
  PROVINCE_ROLE_CAPITAL,
  PROVINCE_ROLE_HEARTLAND,
  PROVINCE_ROLE_BORDERLAND,
} from './worldgen/types';
import {
  instantiateFormativeTraits,
  instantiateBehavioralTraits,
  grantFormativeTraits,
  grantBehavioralTraits,
} from './culturalTraits';
import type { CultureIdentity, CulturePhoneticSignature } from '../types/culture';
import { CULTURE_SETTLEMENT_QUOTA } from '../types/culture';
import { generatePhoneticName } from './culturePhonetics';
import { detectRegionsBorderCost, TERRAIN_TO_FEATURE, type RegionCluster } from './regionDetection';
import { emitTrace } from './traceBuffer';
import { hexDistance } from '../lib/hexMath';
import { generateHistoricalCultures, assignHistoricalTerritories } from './historicalCulture';
import { generateRegionName } from './regionNaming';
import { stampRealmSeat } from './realmSeat';
import { runSettlingRun } from './phases/settlementEconomy';
import type { DomainRegion } from './regionTypes';
import type { FactionDefinition } from '../types/faction';
import {
  buildRealmDefinition,
  generateRealmName,
  REALM_FACTION_CLASS,
} from '../data/realm-content';
import { seedLocationResources } from './resourceSeeding';
import { seedAttachments, seedSpellKnowing } from './seedAttachments';
import { buildSpellLibrary, measureSoulDrainShare } from './spellGenerator/spellLibrary';
import { SPELL_GEN_ENABLED } from '../data/spell-generator-tables';
import { seedGuilds } from './guildSeeding';
import { seedAllFactions } from './factionSeeding';
import { FACTION_DEFINITIONS } from '../data/faction-definitions';
import { AGENT_COUNT_BY_MAP_SIZE, AGENT_COUNT_FALLBACK } from '../data/agent-behavior-constants';
// The one capability ceiling (THR-1440) — shared with the completion rider so the
// seeder and the undertaking lifecycle cannot drift to two different 100s.
import { CAPABILITY_MAX, SEEDED_PROTAGONIST_MEMBERSHIP_REPUTATION } from '../data/strategic-action-constants';
import { computeRankFromReputation } from '../types/faction';
import type { MemberOfEdgeProperties } from '../types/disposition';
import { MC_COMPANY_NAMES } from '../data/mercenary-company-definition';
import { pickCulturalName, GENERIC_NAMES, buildSettlementCultureRoots, getSettlementCultureSuffixes } from '../data/culture-name-pools';
import { spawnArmy } from './armySpawning';
import { assignFactionsToExistingNpcs, seedNpcsAtLocations, seedGenomeNpcsAtSettlements } from './npcSeeding';
import type { GameState } from '../types/gameState';
import { ensureSublocations } from './sublocation';
import { runSettlementGenome } from './settlementGenome';
import { materializeGenome } from './settlementGenome/materialize';
import { assignInitialAmbitions, assignAmbitionToActor } from './ambitionAssignment';
import { getTerrainSphereScores } from '../types/sphereAffinity';
import type { SphereName as SphereNameType } from '../types/index';
import { AMBITION_TEMPLATES } from '../data/ambition-templates';
import type { AmbitionAgentSnapshot } from './ambitionSelection';
import { collectGrantedTraits } from './effects/effectQueries';
import { AMBITION_KIND_FACTION, AMBITION_KIND_KEY } from './ambitionShape';
import { seedLivingWorld, formatLivingWorldSummary } from './seedLivingWorld';
import {
  WORLDGEN_RANDOM_PROTAGONIST_TIES_ENABLED,
  WORLDGEN_RANDOM_TIE_CHANCE,
  WORLDGEN_RANDOM_TIE_STRENGTH_MIN,
  WORLDGEN_RANDOM_TIE_STRENGTH_SPAN,
  WORLDGEN_TIE_TRUST_FROM_SENTIMENT,
} from '../data/worldgen-living-constants';
import { computeReachShares } from './domainCapability';
import {
  resolveWorldScenario,
  formatCongregationName,
  CULTURE_FRINGE_SUBTYPES,
  CULTURE_FRINGE_STRENGTH,
  HOLY_PLACE_SPHERE_BIAS,
  HOLY_PLACE_TOPUP_FIRST_TEMPLE,
  HOLY_PLACE_TOPUP_SEED_OFFSET,
  CONGREGATION_CULTURE_STRENGTH,
  TEMPLE_OF_SPHERES_DEF_ID,
  type WorldScenario,
} from '../data/world-scenario';

// ─── Seeded PRNG ──────────────────────────────────────────────────

function mulberry32(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ─── Constants ────────────────────────────────────────────────────

/** @deprecated Use AGENT_COUNT_BY_MAP_SIZE from agent-behavior-constants.ts instead */
export const INDIVIDUAL_COUNT = { min: 8, max: 12 };
// THR-1155: `FACTION_COUNT` retired. The number of Realms is the number of culture
// domains worldgen seated (2–4), not a roll — a nation exists because a people does.
/** Location count is now proportional to habitable hexes — see LOCATION_DENSITY */
export const LOCATION_COUNT = { min: 4, max: 6 }; // legacy fallback only
/** Fraction of habitable (non-ocean/coastal) hexes that should contain a location */
export const LOCATION_DENSITY = { min: 0.30, max: 0.50 };
export const ARTIFACT_COUNT = { min: 1, max: 2 };

/**
 * Minimum hex distance between settlements by subtype.
 * Prevents clusters of large settlements. The rule is bidirectional:
 * when placing a new settlement, the enforced gap is the MAX of the
 * new settlement's spacing and each existing settlement's spacing.
 */
export const SETTLEMENT_MIN_SPACING: Partial<Record<LocationSubtype, number>> = {
  capital: 4,
  city:    4,
  town:    2,
  hamlet:  1,
};

/** Initial prosperity by settlement subtype — larger settlements start wealthier */
export const INITIAL_PROSPERITY: Partial<Record<LocationSubtype, number>> = {
  capital: 65,
  city: 55,
  town: 40,
  hamlet: 20,
  fort: 30,
  castle: 35,
  tower: 15,
  camp: 10,
  mining: 30,
  farmland: 25,
  shrine: 10,
  temple: 20,
  oasis: 15,
  ruins: 0,
  battleground: 0,
  // Sphere-resonant — low material prosperity, high narrative value
  healing_spring: 5,
  master_forge: 20,
  living_archive: 10,
  fey_crossing: 0,
  sacrifice_site: 0,
  convergence: 0,
  time_scar: 0,
  standing_stones: 0,
  shadow_hollow: 0,
  ley_nexus: 5,
  // Wilderness interest — minimal prosperity
  cavern: 0,
  grove: 0,
  hot_spring: 5,
  shipwreck: 10,
  monument: 0,
  ancient_road: 0,
  // Natural anomalies — economic value (discoverable treasure)
  gem_deposit: 35,
  golden_grove: 25,
  crystal_cavern: 30,
  ancient_vault: 40,
  sunken_treasury: 35,
  herb_garden: 15,
  fossil_bed: 10,
  iron_seep: 25,
  pearl_shoal: 30,
  glowcap_hollow: 15,
  // Monster/danger — no starting prosperity
  nest: 0,
  haunted_ground: 0,
  corruption_zone: 0,
  unexplored_poi: 0,
};

// VALUE_PAIRS imported from types/agent.ts

const REACH_DOMAINS: ReachDomain[] = [
  'iron', 'gold', 'shadow', 'veil', 'heart', 'eye', 'stone', 'star',
];

// THR-1155: `FACTION_NAMES` retired with the generic-faction mint it named. A Realm
// carries its domain's name — the same string the map's border label draws — through
// `generateRealmName` in `src/data/realm-content.ts`.

const ARTIFACT_NAMES = [
  'The Crown of Echoes', 'Griefender', 'The Aegis of Dawn',
  'The Soulweaver', 'Voidthorn', 'The Lantern of Stars',
] as const;

/**
 * Canonical possession subcategory for each seeded world artifact (THR-857).
 *
 * These nodes shipped with no `subcategory` at all, which is worse than a stray
 * value: the art registry has nothing to key on, so a world-legendary rendered
 * blank, and `resolveSlotTag` returned `undefined`, so it sat in `uncategorized`
 * and counted against no slot cap. Typing the record against the name tuple makes
 * the pairing exhaustive — a seventh artifact name fails to compile until it is
 * given a category, which is the property that stops this recurring.
 */
const ARTIFACT_SUBCATEGORY: Record<(typeof ARTIFACT_NAMES)[number], PossessionSubcategory> = {
  'The Crown of Echoes': 'vestments',
  Griefender: 'arms',
  'The Aegis of Dawn': 'arms',
  'The Soulweaver': 'relics_talismans',
  Voidthorn: 'arms',
  'The Lantern of Stars': 'tools_instruments',
};

export const LOCATION_NAMES = [
  'Ardenmor Keep', 'Harrowgate', 'Thornhaven', 'Lowmere',
  'Blackwood', 'Smithford', 'Stonebridge', 'Whitestrand',
];

// ─── Procedural Location Naming ──────────────────────────────────

/** Prefixes by location subtype for procedural names */
export const LOCATION_PREFIXES: Partial<Record<LocationSubtype, string[]>> = {
  hamlet:   ['Little', 'Old', 'Lower', 'Upper', 'East', 'West', 'New'],
  town:     ['Greater', 'Market', 'Fair', 'High', 'Free'],
  city:     ['Old', 'King\'s', 'Great', 'New'],
  capital:  ['King\'s', 'Crown', 'Old', 'High'],
  camp:     ['Wanderer\'s', 'Ranger\'s', 'Exile\'s', 'Hunter\'s', 'Drifter\'s'],
  fort:     ['Iron', 'Stone', 'Grey', 'Black', 'Red', 'Shield'],
  tower:    ['Lone', 'Tall', 'Dark', 'Pale', 'Silver', 'Broken'],
  shrine:   ['Sacred', 'Silent', 'Hidden', 'Blessed', 'Ancient'],
  temple:   ['Holy', 'Old', 'White', 'High', 'Hallowed'],
  mining:   ['Deep', 'Dark', 'Rich', 'Copper', 'Iron', 'Silver'],
  ruins:    ['Fallen', 'Shattered', 'Crumbled', 'Forgotten', 'Lost'],
  oasis:    ['Green', 'Cool', 'Hidden', 'Bright', 'Sweet'],
  castle:   ['Storm', 'Raven', 'Wolf', 'Bear', 'Eagle'],
  farmland: ['Golden', 'Green', 'Rich', 'Harvest', 'Sunny'],
  // Sphere-resonant
  healing_spring:  ['Gentle', 'Blessed', 'Radiant', 'Whispering', 'Warm'],
  master_forge:    ['Ancient', 'Singing', 'Blazing', 'Tireless', 'Eternal'],
  living_archive:  ['Whispering', 'Breathing', 'Turning', 'Endless', 'Deep'],
  fey_crossing:    ['Shimmering', 'Twilight', 'Dancing', 'Waning', 'Silver'],
  sacrifice_site:  ['Blood', 'Dark', 'Hallowed', 'Ashen', 'Silent'],
  convergence:     ['Great', 'Terrible', 'Roaring', 'Blazing', 'World'],
  time_scar:       ['Fractured', 'Echoing', 'Bleeding', 'Frozen', 'Thinning'],
  standing_stones: ['Ancient', 'Nameless', 'Grey', 'Towering', 'Weathered'],
  shadow_hollow:   ['Dim', 'Sunken', 'Quiet', 'Hungry', 'Pale'],
  ley_nexus:       ['Bright', 'Crackling', 'Surging', 'Pulsing', 'Singing'],
  // Wilderness interest
  cavern:          ['Deep', 'Dark', 'Echoing', 'Hidden', 'Dripping'],
  grove:           ['Old', 'Quiet', 'Verdant', 'Mossy', 'Gnarled'],
  hot_spring:      ['Steaming', 'Bubbling', 'Warm', 'Sulphur', 'Mist'],
  shipwreck:       ['Storm-Broken', 'Lost', 'Barnacled', 'Sunken', 'Rotting'],
  monument:        ['Forgotten', 'Weathered', 'Crumbling', 'Moss-Covered', 'Ancient'],
  ancient_road:    ['Worn', 'Cracked', 'Overgrown', 'Wide', 'Paved'],
  // Anomalies (economy/treasure)
  gem_deposit:     ['Gleaming', 'Rich', 'Hidden', 'Bright', 'Precious'],
  golden_grove:    ['Amber', 'Gilded', 'Dripping', 'Rich', 'Honeyed'],
  crystal_cavern:  ['Resonant', 'Singing', 'Bright', 'Prismatic', 'Deep'],
  ancient_vault:   ['Sealed', 'Forgotten', 'Buried', 'Lost', 'Warded'],
  sunken_treasury: ['Drowned', 'Silted', 'Barnacled', 'Deep', 'Lost'],
  herb_garden:     ['Wild', 'Fragrant', 'Lush', 'Hidden', 'Rare'],
  fossil_bed:      ['Ancient', 'Petrified', 'Exposed', 'Weathered', 'Bone'],
  iron_seep:       ['Red', 'Bleeding', 'Rich', 'Dark', 'Heavy'],
  pearl_shoal:     ['Moonlit', 'Quiet', 'Shallow', 'Lustrous', 'Pale'],
  glowcap_hollow:  ['Luminous', 'Eerie', 'Soft', 'Pulsing', 'Dim'],
  // Monster/danger
  nest:            ['Writhing', 'Teeming', 'Buzzing', 'Dark', 'Pulsing'],
  haunted_ground:  ['Weeping', 'Cold', 'Restless', 'Grey', 'Hollow'],
  corruption_zone: ['Blighted', 'Rotting', 'Seeping', 'Festering', 'Broken'],
};

/** Core name roots by terrain type */
export const TERRAIN_NAME_ROOTS: Partial<Record<TerrainType, string[]>> = {
  grassland:   ['Meadow', 'Field', 'Green', 'Lea', 'Downs'],
  farmland:    ['Grange', 'Stead', 'Furrow', 'Acre', 'Tilth'],
  savanna:     ['Reach', 'Flat', 'Grass', 'Plain', 'Dry'],
  steppe:      ['Wind', 'Dust', 'Wide', 'Vast', 'Horse'],
  forest:      ['Wood', 'Thorn', 'Oak', 'Elm', 'Briar'],
  dense_forest:['Deep', 'Pine', 'Dark', 'Old', 'Moss'],
  ancient_forest: ['Elder', 'Root', 'Bark', 'Hollow', 'Verdant'],
  hills:       ['Hill', 'Crest', 'Ridge', 'Knoll', 'Barrow'],
  mountains:   ['Peak', 'Crag', 'Stone', 'Rock', 'Granite'],
  desert:      ['Sand', 'Dust', 'Dry', 'Sun', 'Salt'],
  swamp:       ['Mire', 'Bog', 'Alder', 'Marsh', 'Reed'],
  marsh:       ['Reed', 'Fen', 'Sedge', 'Pool', 'Rush'],
  tundra:      ['Frost', 'Ice', 'Snow', 'Pale', 'Winter'],
  volcano:     ['Ash', 'Cinder', 'Flame', 'Ember', 'Slag'],
  jungle:      ['Vine', 'Fern', 'Tangle', 'Canopy', 'Orchid'],
  broken_lands:['Scar', 'Crag', 'Flint', 'Gully', 'Shale'],
  glacier:     ['Rime', 'Frost', 'Snow', 'Ice', 'Pale'],
};

/** Suffix by location subtype */
export const LOCATION_SUFFIXES: Partial<Record<LocationSubtype, string[]>> = {
  hamlet:   ['bury', 'ton', 'wick', 'stead', 'ford', 'ham', 'vale'],
  town:     ['town', 'borough', 'gate', 'bridge', 'cross', 'market'],
  city:     ['minster', 'chester', 'haven', 'port', 'hold'],
  capital:  ['hall', 'mark', 'mont', 'holm', 'spire'],
  camp:     [' Camp', ' Rest', ' Halt', ' Clearing', ' Hollow'],
  fort:     ['guard', 'wall', 'hold', 'keep', 'watch'],
  tower:    [' Tower', ' Spire', ' Pinnacle', ' Watch'],
  shrine:   [' Shrine', ' Altar', ' Sanctum', ' Circle'],
  temple:   [' Temple', ' Cathedral', ' Basilica', ' Monastery'],
  mining:   [' Mine', ' Delve', ' Quarry', ' Shaft', ' Dig'],
  ruins:    [' Ruins', ' Remnant', ' Hollow', ' Cairn'],
  oasis:    [' Oasis', ' Spring', ' Pool', ' Wells'],
  castle:   [' Castle', ' Citadel', ' Fortress', ' Keep'],
  farmland: [' Fields', ' Farms', ' Pastures', ' Commons'],
  battleground: [' Field', ' Crossing', ' Stand', ' Pass'],
  unexplored_poi: [' Rise', ' Hollow', ' Mound', ' Stones'],
  // Sphere-resonant
  healing_spring:  [' Spring', ' Waters', ' Pool', ' Font', ' Wellspring'],
  master_forge:    [' Forge', ' Anvil', ' Crucible', ' Hearth'],
  living_archive:  [' Archive', ' Library', ' Codex', ' Scriptorium'],
  fey_crossing:    [' Crossing', ' Gate', ' Threshold', ' Glade'],
  sacrifice_site:  [' Altar', ' Circle', ' Ground', ' Pit'],
  convergence:     [' Convergence', ' Nexus', ' Crucible', ' Vortex'],
  time_scar:       [' Scar', ' Rift', ' Wound', ' Fracture'],
  standing_stones: [' Stones', ' Circle', ' Henge', ' Dolmen'],
  shadow_hollow:   [' Hollow', ' Shade', ' Murk', ' Gloom'],
  ley_nexus:       [' Nexus', ' Wellspring', ' Conduit', ' Beacon'],
  // Wilderness interest
  cavern:          [' Cavern', ' Grotto', ' Cave', ' Depths'],
  grove:           [' Grove', ' Copse', ' Glade', ' Stand'],
  hot_spring:      [' Springs', ' Pools', ' Vents', ' Baths'],
  shipwreck:       [' Wreck', ' Hulk', ' Bones', ' Keel'],
  monument:        [' Tomb', ' Barrow', ' Cairn', ' Monolith'],
  ancient_road:    [' Road', ' Way', ' Path', ' Causeway'],
  // Anomalies (economy/treasure)
  gem_deposit:     [' Seam', ' Deposit', ' Vein', ' Pocket'],
  golden_grove:    [' Grove', ' Arbor', ' Copse', ' Stand'],
  crystal_cavern:  [' Cavern', ' Geode', ' Chamber', ' Gallery'],
  ancient_vault:   [' Vault', ' Hoard', ' Cache', ' Strongroom'],
  sunken_treasury: [' Treasury', ' Wreck', ' Cache', ' Hoard'],
  herb_garden:     [' Garden', ' Meadow', ' Patch', ' Dell'],
  fossil_bed:      [' Beds', ' Fields', ' Flats', ' Basin'],
  iron_seep:       [' Seep', ' Vein', ' Lode', ' Flow'],
  pearl_shoal:     [' Shoal', ' Beds', ' Shallows', ' Banks'],
  glowcap_hollow:  [' Hollow', ' Dell', ' Grotto', ' Bower'],
  // Monster/danger
  nest:            [' Nest', ' Hive', ' Warren', ' Brood'],
  haunted_ground:  [' Ground', ' Fields', ' Mound', ' Barrow'],
  corruption_zone: [' Blight', ' Mire', ' Waste', ' Taint'],
};

export const DEFAULT_ROOTS = ['Stone', 'Grey', 'Iron', 'Silver', 'Raven', 'Wolf', 'Thorn', 'Hawk'];

/**
 * Generate a procedural location name from terrain + subtype.
 * Deterministic for a given rng state.
 *
 * THR-15: When a phonetic signature is provided, it is used as a second-pass
 * generator after the curated root attempts, replacing the numbered fallback.
 */
function generateLocationName(
  rng: () => number,
  terrain: TerrainType,
  subtype: LocationSubtype,
  usedNames: Set<string>,
  foundationBias?: string,
  primarySphere?: string,
  phoneticSignature?: CulturePhoneticSignature,
  cultureId?: string,
): string {
  const maxAttempts = 5;

  // Culture-specific roots and suffixes mixed in when available
  const cultureRoots = (foundationBias || primarySphere)
    ? buildSettlementCultureRoots(foundationBias ?? '', primarySphere ?? '')
    : [];
  const cultureSuffixes = foundationBias
    ? getSettlementCultureSuffixes(foundationBias)
    : [];

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const prefixes = LOCATION_PREFIXES[subtype] ?? ['Old', 'New', 'Far'];
    const terrainRoots = TERRAIN_NAME_ROOTS[terrain] ?? DEFAULT_ROOTS;
    const subtypeSuffixes = LOCATION_SUFFIXES[subtype] ?? ['ton', 'bury', 'vale'];

    // ~40% chance to use a culture root when available, otherwise terrain root
    const useCultureRoot = cultureRoots.length > 0 && rng() < 0.4;
    const roots = useCultureRoot ? cultureRoots : terrainRoots;

    // ~30% chance to use a culture suffix when available, otherwise subtype suffix
    const useCultureSuffix = cultureSuffixes.length > 0 && rng() < 0.3;
    const suffixes = useCultureSuffix ? cultureSuffixes : subtypeSuffixes;

    const usePrefix = rng() < 0.35;
    const root = roots[Math.floor(rng() * roots.length)];
    const suffix = suffixes[Math.floor(rng() * suffixes.length)];

    // No `suffix.startsWith(' ')` branch here, deliberately (THR-1313): the separator
    // is carried by the suffix data itself. Settlement-tier suffixes are agglutinative
    // ('ton', 'bury', 'town'), place-tier ones lead with a space (' Camp', ' Tower',
    // ' Shrine'), so plain concatenation is already correct for both — `Wolfton` and
    // `Wolf Pastures` from the same expression. Both arms of the old ternary were
    // byte-identical in both branches, which is why removing it changes no name.
    // "Meadow Meadow", "Shade Shade": the root and the ending are the same word.
    if (suffix.trim().toLowerCase() === root.toLowerCase()) continue;

    let name: string;
    if (usePrefix) {
      const prefix = prefixes[Math.floor(rng() * prefixes.length)];
      name = `${prefix} ${root}${suffix}`;
    } else {
      name = `${root}${suffix}`;
    }

    if (!usedNames.has(name)) {
      return name;
    }
  }

  // Second pass: phonetic generator (THR-15) — fires when all curated attempts collided
  if (phoneticSignature && cultureId) {
    const phonetic = generatePhoneticName(phoneticSignature, 'settlement', rng, usedNames, cultureId, 0);
    if (phonetic !== null) return phonetic;
  }

  // Final fallback — append a number
  return `Settlement ${usedNames.size + 1}`;
}

// ─── Generators ───────────────────────────────────────────────────

function randomInRange(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function pickRandom<T>(rng: () => number, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}

function pushLocationFaction(map: Map<string, string[]>, locationId: string, factionId: string): void {
  const existing = map.get(locationId) ?? [];
  if (!existing.includes(factionId)) {
    existing.push(factionId);
    map.set(locationId, existing);
  }
}

function buildDataDrivenFactionLocationMap(
  graph: WorldGraph,
  factionIds: readonly string[],
): Map<string, string[]> {
  const map = new Map<string, string[]>();

  for (const factionId of factionIds) {
    for (const edge of graph.getOutgoingEdges(factionId, 'located_at')) {
      if ((edge.properties.role as string | undefined) !== 'guild_hall') continue;
      const locationNode = graph.getNode(edge.target);
      if (locationNode?.type === 'location') {
        pushLocationFaction(map, locationNode.id, factionId);
      }
    }

    for (const edge of graph.getOutgoingEdges(factionId, 'controls')) {
      const locationNode = graph.getNode(edge.target);
      if (locationNode?.type === 'location') {
        pushLocationFaction(map, locationNode.id, factionId);
      }
    }
  }

  return map;
}

function ensureFactionControlAtHomeLocations(
  graph: WorldGraph,
  factionIds: readonly string[],
): void {
  let controlEdgeSeq = 0;

  for (const factionId of factionIds) {
    const factionNode = graph.getNode(factionId);
    if (!factionNode) continue;
    const homeLocationId = factionNode.properties.homeLocationId as string | undefined;
    if (!homeLocationId) continue;

    const alreadyControls = graph.getOutgoingEdges(factionId, 'controls')
      .some(edge => edge.target === homeLocationId);
    if (alreadyControls) continue;

    const homeNode = graph.getNode(homeLocationId);
    const subtype = (homeNode?.properties.locationSubtype as string | undefined) ?? '';
    const influence =
      subtype === 'capital' ? 0.92
      : subtype === 'castle' || subtype === 'fort' ? 0.84
      : 0.72;

    graph.addEdge({
      id: `edge_faction_home_control_${controlEdgeSeq++}`,
      source: factionId,
      target: homeLocationId,
      type: 'controls',
      properties: { influence },
    });
  }
}

function generateAxiologicalProfile(rng: () => number, cosmology: CosmologyProfile): AxiologicalProfile {
  const profile = {} as AxiologicalProfile;
  const chaosBias = cosmology.entropy > 0.15 ? 0.2 : -0.1;

  for (const pair of VALUE_PAIRS) {
    const base = (rng() * 1.6) - 0.8;
    const bias = pair === 'tradition_novelty' ? chaosBias : 0;
    profile[pair] = Math.max(-1, Math.min(1, base + bias));
  }
  return profile;
}

function generateDomainCapabilities(
  rng: () => number,
): Record<ReachDomain, number> {
  const caps = {} as Record<ReachDomain, number>;
  for (const domain of REACH_DOMAINS) {
    caps[domain] = 10 + Math.floor(rng() * 31);
  }
  const boostCount = 1 + Math.floor(rng() * 2);
  for (let i = 0; i < boostCount; i++) {
    const domain = pickRandom(rng, REACH_DOMAINS);
    caps[domain] = Math.min(CAPABILITY_MAX, caps[domain] + 20 + Math.floor(rng() * 20));
  }
  return caps;
}

// ─── Main Seeder ──────────────────────────────────────────────────

export interface SeedResult {
  graph: WorldGraph;
  individualIds: string[];
  factionIds: string[];
  guildIds: string[];
  factionDefIds: string[];
  locationIds: string[];
  artifactIds: string[];
  cultureIds: string[];
  regionIds: string[];
  historicalCultureIds: string[];
  /**
   * The faction definitions this world minted for its Realms (THR-1155), keyed by
   * `factionDefId`. The caller merges them into `GameState.dynamicFactionDefinitions`
   * before `publishDynamicFactionDefinitions`, which is the same door
   * `strategic_found_order` uses for a run-founded order — so `getFactionDefinition`
   * resolves a Realm exactly as it resolves an authored guild. Never written into the
   * static `FACTION_DEFINITIONS` catalogue: that map is what the game ships with.
   */
  realmDefinitions: Record<string, FactionDefinition>;
  /**
   * What the world scenario block did to this world (THR-1632) — the payload of the
   * `worldgen_scenario_applied` trace, kept on the result so tests and the census can
   * read it without tracing enabled.
   */
  worldScenarioReport: WorldgenScenarioReport;
}

/** The `worldgen_scenario_applied` payload (THR-1632 § Tracing). */
export interface WorldgenScenarioReport {
  scenario: WorldScenario;
  congregations: Array<{ id: string; cultureId: string; veneratedSphere: string | null; seatId: string | null; hallCount: number }>;
  holyPlaces: Record<string, { before: number; added: number; shortBy: number }>;
  fringe: { linked: number; outOfRange: number };
  settlementGuildsLabelled: number;
  pilgrimRoutes: number;
  skipped: Array<{ step: 'congregation' | 'holy' | 'fringe' | 'guild' | 'route'; id: string; reason: string }>;
}

// ─── Location Subtype Selection ──────────────────────────────────────

/** Terrain → eligible settlement subtypes (weighted) */
export const TERRAIN_SETTLEMENT_WEIGHTS: Partial<Record<TerrainType, Array<[LocationSubtype, number]>>> = {
  desert:     [['oasis', 3], ['camp', 4], ['ruins', 2], ['hamlet', 1]],
  mountains:  [['mining', 3], ['fort', 2], ['shrine', 2], ['tower', 1], ['ruins', 1]],
  hills:      [['hamlet', 3], ['town', 2], ['mining', 2], ['fort', 1], ['ruins', 1]],
  volcano:    [['mining', 2], ['ruins', 3], ['camp', 2], ['shrine', 1]],
  broken_lands: [['ruins', 4], ['camp', 2], ['battleground', 2]],
  jungle:     [['ruins', 3], ['shrine', 2], ['camp', 2], ['hamlet', 1]],
  swamp:      [['ruins', 2], ['camp', 2], ['shrine', 1], ['hamlet', 1]],
  marsh:      [['ruins', 2], ['camp', 2], ['shrine', 1]],
  glacier:    [['ruins', 1], ['shrine', 1]],
  tundra:     [['camp', 3], ['hamlet', 1], ['ruins', 1]],
};

/** Default weights for most terrain types */
const DEFAULT_SETTLEMENT_WEIGHTS: Array<[LocationSubtype, number]> = [
  ['hamlet', 5], ['town', 3], ['city', 1],
  ['camp', 2], ['fort', 1], ['tower', 1],
  ['shrine', 1], ['temple', 1], ['farmland', 2],
  ['ruins', 1],
];

function pickLocationSubtype(
  rng: () => number,
  terrain: TerrainType,
  locationIndex: number,
  totalLocations: number,
): LocationSubtype {
  // First location is always a capital (player's starting area)
  if (locationIndex === 0) return 'capital';

  // Some locations are unexplored POIs (~5%)
  if (rng() < 0.05) return 'unexplored_poi';

  // Pick from terrain-weighted distribution
  const weights = TERRAIN_SETTLEMENT_WEIGHTS[terrain] ?? DEFAULT_SETTLEMENT_WEIGHTS;
  const totalWeight = weights.reduce((sum, [, w]) => sum + w, 0);
  let roll = rng() * totalWeight;
  for (const [subtype, weight] of weights) {
    roll -= weight;
    if (roll <= 0) return subtype;
  }
  return 'wilderness';
}

/** The holy subtypes a top-up may place (THR-1632 S1c). */
const HOLY_SUBTYPES: readonly LocationSubtype[] = ['shrine', 'temple'];

/**
 * A shrine or a temple, weighted by the terrain's own settlement table restricted to the
 * holy subtypes (THR-1632 S1c). A terrain whose table lists neither falls back to the
 * default table's holy weights. One draw.
 */
function pickHolySubtype(rng: () => number, terrain: TerrainType): LocationSubtype {
  const table = TERRAIN_SETTLEMENT_WEIGHTS[terrain] ?? DEFAULT_SETTLEMENT_WEIGHTS;
  let weights = table.filter(([st]) => HOLY_SUBTYPES.includes(st));
  if (weights.length === 0) weights = DEFAULT_SETTLEMENT_WEIGHTS.filter(([st]) => HOLY_SUBTYPES.includes(st));
  const total = weights.reduce((sum, [, w]) => sum + w, 0);
  let roll = rng() * total;
  for (const [subtype, weight] of weights) {
    roll -= weight;
    if (roll <= 0) return subtype;
  }
  return weights[weights.length - 1][0];
}

export function seedWorld(
  cosmology: CosmologyProfile,
  tiles: HexTile[],
  seed: number,
  injections?: ActiveInjection[],
  fundament?: FundamentState,
  pregenCultures?: PregenCulture[],
  provinceIds?: Int16Array,
  provinces?: Province[],
  provinceRoles?: Uint8Array,
  /**
   * The Area partition, from the one detector (THR-1155). `gameInit` hands in the
   * clusters `generateWorld` already computed, so the graph's Areas and the map's
   * geography are the same partition by construction rather than by a join. A caller
   * that has none — every direct-`seedWorld` test — gets an unseeded watershed run
   * here; the detector auto-places seeds, so the world is still partitioned, just
   * without province capitals to anchor the clusters.
   */
  areaClusters?: RegionCluster[],
  /**
   * The culture domains `generateWorld` already grouped (THR-1155). One Realm is minted
   * per domain, carrying the domain's own name, so the nation in the graph and the
   * border label on the map are one object rather than two that agree by coincidence.
   * A caller that has none — every direct-`seedWorld` test — gets the domains derived
   * here from `provinces` by the same grouping rule, which is where they came from.
   */
  domains?: DomainRegion[],
  /**
   * Faith and politics at game start (THR-1632). `gameInit` resolves the block once and
   * hands it in; a direct-`seedWorld` caller that passes nothing gets the default world.
   */
  scenarioInput?: WorldScenario,
): SeedResult {
  const scenario: WorldScenario = scenarioInput ?? resolveWorldScenario();
  const rng = mulberry32(seed + 7919);
  const graph = new WorldGraph();

  // THR-809: encounter-owned trait *definition* nodes (mastery + condition) are an
  // invariant of every world graph, seeded before anything can reference them.
  // Their only previous insertion path hung off the legacy `encounterProgress`
  // loop, which the unified-action pipeline never populates — so a lost tavern
  // brawl hit `template_missing` and wounded nobody.
  seedEncounterTraitDefinitions(graph);
  // THR-1755: the eight god-given marks (one per reach) The First receives at the bond.
  seedFirstMarkTraits(graph);

  const individualIds: string[] = [];
  const factionIds: string[] = [];
  const locationIds: string[] = [];
  const artifactIds: string[] = [];
  const cultureIds: string[] = [];

  // ── Regions & Historical Cultures (before locations) ──────
  const regionIds: string[] = [];
  const historicalCultureIds: string[] = [];

  // ── The Area mint — one geography (THR-1155) ─────────────
  //
  // Areas come from the watershed detector, the one the player has been looking at:
  // its clusters are what `GeoBorderMesh` draws and what the labels name. Before this
  // the graph minted its Areas from a second, flood-fill partition and `gameInit`
  // joined the two by list position (`region_${geo.id}`), so the name a player read
  // over a mountain range belonged to whichever unrelated cluster shared its index.
  // One detector, one partition, one set of nodes; the renderer reads a projection of
  // these nodes rather than a private pipeline of its own.
  //
  // The stamp is total over land — see the detector's nearest-cluster fill. The
  // `area_coverage` trace below reports what is left over, and it must be zero.
  //
  // NFP #4: the fallback detector run is guarded the way `hexGrid`'s is. Detection
  // failing must not take worldgen with it — a world with no Areas is degraded (no
  // borders, no region line, an `'region'` scope that resolves to nothing) and still a
  // world, which is the trade `generateWorld` already makes on the same call.
  const areaGridCols = tiles.reduce((max, t) => Math.max(max, t.coord.col), 0) + 1;
  let clusters: RegionCluster[] = areaClusters ?? [];
  if (!areaClusters) {
    try {
      clusters = detectRegionsBorderCost(tiles, [], areaGridCols, []).regions;
    } catch (err) {
      console.warn('[seedWorld] Area detection failed; seeding a world with no Areas', err);
    }
  }

  const tileByAreaHex = new Map<string, HexTile>();
  for (const t of tiles) tileByAreaHex.set(`${t.coord.col},${t.coord.row}`, t);

  // Create region nodes (unnamed for now)
  for (let i = 0; i < clusters.length; i++) {
    const id = `region_${i}`;
    graph.addNode({
      id,
      type: 'region',
      name: '', // will be named after territory assignment
      properties: {
        featureType: clusters[i].featureType,
        hexCount: clusters[i].hexes.length,
        centerCol: clusters[i].centerCol,
        centerRow: clusters[i].centerRow,
      },
    });
    regionIds.push(id);

    // Set regionId on each hex tile
    for (const h of clusters[i].hexes) {
      const tile = tileByAreaHex.get(`${h.col},${h.row}`);
      if (tile) tile.regionId = id;
    }
  }

  {
    let landHexes = 0;
    let unstamped = 0;
    for (const t of tiles) {
      const feature = TERRAIN_TO_FEATURE[t.terrain];
      if (feature === undefined || feature === 'sea') continue;
      landHexes++;
      if (!t.regionId) unstamped++;
    }
    emitTrace({
      tick: 0,
      category: 'area_coverage',
      summary: `Areas minted: ${clusters.length} over ${landHexes} land hexes, ${unstamped} unstamped`,
      areas: clusters.length,
      hexes: landHexes,
      unstamped,
    });
  }

  // Generate historical cultures
  const histCultureRng = mulberry32(seed + 13331); // separate PRNG stream
  const histIds = generateHistoricalCultures(graph, cosmology, histCultureRng);
  historicalCultureIds.push(...histIds);

  // Assign historical territories
  assignHistoricalTerritories(graph, histIds, clusters, histCultureRng);

  // Name regions based on historical culture ownership
  const usedRegionNames = new Set<string>();
  for (let i = 0; i < clusters.length; i++) {
    const regionId = regionIds[i];
    const ownerEdge = graph.getEdgesByType('belongs_to')
      .find(e => e.source === regionId && e.properties.cultureLayer === 'historical');
    const ownerCultureId = ownerEdge?.target;

    const name = generateRegionName(
      clusters[i].featureType,
      ownerCultureId,
      graph,
      histCultureRng,
      usedRegionNames,
    );
    usedRegionNames.add(name);
    graph.updateNode(regionId, { name });
  }

  // ── Locations ────────────────────────────────────────────
  // Density-based: spawn locations on 30-50% of habitable hexes
  const habitableTiles = tiles.filter(t =>
    t.terrain !== 'ocean' && t.terrain !== 'deep_ocean'
    && t.terrain !== 'coastal_shallows' && t.terrain !== 'lake'
  );
  const densityFraction = LOCATION_DENSITY.min + rng() * (LOCATION_DENSITY.max - LOCATION_DENSITY.min);
  const locCount = Math.max(
    LOCATION_COUNT.min,
    Math.round(habitableTiles.length * densityFraction),
  );

  // Build hex → culture identity/signature lookup for culture-aware settlement naming
  const gridCols = tiles.reduce((max, t) => Math.max(max, t.coord.col), 0) + 1;
  const pregenCultureMap = new Map<string, CultureIdentity>();
  const pregenCultureSignatureMap = new Map<string, CulturePhoneticSignature>();
  if (pregenCultures) {
    for (const pc of pregenCultures) {
      pregenCultureMap.set(pc.id, pc.identity);
      if (pc.phoneticSignature) pregenCultureSignatureMap.set(pc.id, pc.phoneticSignature);
    }
  }
  // The living culture whose heartland a hex lies on (its province's `cultureId`) — the
  // same ground `belongs_to` is written on below (THR-1632 counts holy places on it).
  const getHexCultureId = (col: number, row: number): string | undefined => {
    if (!provinceIds || !provinces) return undefined;
    const provId = provinceIds[row * gridCols + col];
    if (provId === undefined || provId < 0 || provId >= provinces.length) return undefined;
    const cId = provinces[provId].cultureId;
    return cId && pregenCultureMap.has(cId) ? cId : undefined;
  };
  const getHexCultureIdentity = (col: number, row: number): CultureIdentity | undefined => {
    if (!provinceIds || !provinces) return undefined;
    const hexIdx = row * gridCols + col;
    const provId = provinceIds[hexIdx];
    if (provId === undefined || provId < 0 || provId >= provinces.length) return undefined;
    const cId = provinces[provId].cultureId;
    if (!cId) return undefined;
    return pregenCultureMap.get(cId);
  };
  const getHexCultureSignature = (col: number, row: number): { sig: CulturePhoneticSignature; cultureId: string } | undefined => {
    if (!provinceIds || !provinces) return undefined;
    const hexIdx = row * gridCols + col;
    const provId = provinceIds[hexIdx];
    if (provId === undefined || provId < 0 || provId >= provinces.length) return undefined;
    const cId = provinces[provId].cultureId;
    if (!cId) return undefined;
    const sig = pregenCultureSignatureMap.get(cId);
    return sig ? { sig, cultureId: cId } : undefined;
  };

  // Shuffle habitable tiles for unique hex placement (Fisher-Yates)
  const shuffledTiles = [...habitableTiles];
  for (let i = shuffledTiles.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffledTiles[i], shuffledTiles[j]] = [shuffledTiles[j], shuffledTiles[i]];
  }

  // Pre-roll subtypes for each candidate tile so we can sort by placement tier.
  // Placement order: capital/city → town → hamlet → everything else.
  // This ensures large settlements claim space first, preventing small settlements
  // from blocking prime locations.
  const candidates: Array<{ tile: HexTile; subtype: LocationSubtype; sortOrder: number }> = [];
  for (let i = 0; i < Math.min(locCount * 2, shuffledTiles.length); i++) {
    const subtype = pickLocationSubtype(rng, shuffledTiles[i].terrain, i, locCount);
    let sortOrder: number;
    if (subtype === 'capital' || subtype === 'city') sortOrder = 0;
    else if (subtype === 'town') sortOrder = 1;
    else if (subtype === 'hamlet') sortOrder = 2;
    else sortOrder = 3;
    candidates.push({ tile: shuffledTiles[i], subtype, sortOrder });
  }
  // Stable sort by tier (preserves shuffled order within each tier)
  candidates.sort((a, b) => a.sortOrder - b.sortOrder);

  const usedLocationNames = new Set<string>();
  const usedHexes = new Set<string>();

  // Track placed settlements for minimum-spacing enforcement
  const placedSettlements: Array<{ col: number; row: number; subtype: LocationSubtype }> = [];

  let locIndex = 0;

  // ── Settlement spacing enforcement ──────────────────────
  // The required gap is the MAX of the new settlement's spacing
  // and each existing settlement's spacing (bidirectional rule).
  const tooCloseToSettlements = (tile: HexTile, subtype: LocationSubtype): boolean => {
    const newSpacing = SETTLEMENT_MIN_SPACING[subtype] ?? 0;
    return placedSettlements.some(placed => {
      const requiredGap = Math.max(newSpacing, SETTLEMENT_MIN_SPACING[placed.subtype] ?? 0);
      if (requiredGap === 0) return false;
      const dist = hexDistance(tile.coord, { col: placed.col, row: placed.row });
      return dist <= requiredGap;
    });
  };

  // One node shape for every settlement-tier placement (THR-1632 extracted it so the
  // holy-place top-up creates exactly the node the loop does). `drawRng` is the stream
  // the name and sphere-influence draws come from — the loop's shared `rng`, or the
  // top-up's own stream — and the draws happen in the same order either way.
  const placeLocation = (tile: HexTile, locationSubtype: LocationSubtype, drawRng: () => number): string => {
    const hexKey = `${tile.coord.col},${tile.coord.row}`;
    // THR-1843: echoes are placed by `seedEchoes` (gameInit), not through these global hooks.
    const locInjection = injections?.find(inj => inj.injection.injectionType === 'location_feature');
    const sphereBiases = locInjection ? { ...locInjection.injection.sphereBiases } : {};

    const id = `loc_${locIndex}`;

    // Use handcrafted names first, then procedural generation (THR-15: pass phonetic sig)
    const hexCulture = getHexCultureIdentity(tile.coord.col, tile.coord.row);
    const hexCultureSig = getHexCultureSignature(tile.coord.col, tile.coord.row);
    let name: string;
    if (locIndex < LOCATION_NAMES.length) {
      name = LOCATION_NAMES[locIndex];
    } else {
      name = generateLocationName(drawRng, tile.terrain, locationSubtype, usedLocationNames,
        hexCulture?.foundationBias, hexCulture?.veneratedSpheres[0],
        hexCultureSig?.sig, hexCultureSig?.cultureId);
    }
    usedLocationNames.add(name);

    // Initialize sphereInfluence on each location (used by mandate evaluation)
    const sphereInfluence: Record<string, number> = {};
    for (const sp of SPHERE_NAMES) {
      sphereInfluence[sp] = (sphereBiases as Record<string, number>)[sp] ?? (drawRng() * 0.1);
    }

    usedHexes.add(hexKey);
    placedSettlements.push({ col: tile.coord.col, row: tile.coord.row, subtype: locationSubtype });

    graph.addNode({
      id,
      type: 'location',
      name,
      properties: {
        locationType: locationSubtype,
        locationSubtype,
        hexCol: tile.coord.col,
        hexRow: tile.coord.row,
        terrain: tile.terrain,
        sphereBiases,
        sphereInfluence,
        prosperity: INITIAL_PROSPERITY[locationSubtype] ?? 0,
      },
    });
    locationIds.push(id);
    locIndex++;
    return id;
  };

  for (const { tile, subtype: locationSubtype } of candidates) {
    if (locIndex >= locCount) break;

    // No two locations on the same hex
    const hexKey = `${tile.coord.col},${tile.coord.row}`;
    if (usedHexes.has(hexKey)) continue;

    if (tooCloseToSettlements(tile, locationSubtype)) continue; // skip this tile, try next candidate

    placeLocation(tile, locationSubtype, rng);
  }

  // ── Holy places on every culture's ground (THR-1632 S1c) ─────────────
  // Worldgen cuts holy places first (tier 3 of the placement sort), so on seed 42 no
  // culture had a single shrine or temple on its own ground. The floor tops each living
  // culture up to `holyPlacesMinPerCulture` on its heartland — never off it — on its own
  // PRNG stream, so the loop's draws above and every later stream are untouched.
  const holyPlaceStats: Record<string, { before: number; added: number; shortBy: number }> = {};
  if (scenario.holyPlacesMinPerCulture > 0 && pregenCultures && provinceIds && provinces) {
    const topUpRng = mulberry32(seed + HOLY_PLACE_TOPUP_SEED_OFFSET);
    const livingCultureIds = pregenCultures.map(c => c.id).sort();
    const holyCount = new Map<string, number>();
    const hasTemple = new Set<string>();
    for (const locId of locationIds) {
      const node = graph.getNode(locId);
      if (!node) continue;
      const subtype = node.properties.locationSubtype as string;
      if (subtype !== 'shrine' && subtype !== 'temple') continue;
      const cId = getHexCultureId(node.properties.hexCol as number, node.properties.hexRow as number);
      if (!cId) continue;
      holyCount.set(cId, (holyCount.get(cId) ?? 0) + 1);
      if (subtype === 'temple') hasTemple.add(cId);
    }

    for (const cultureId of livingCultureIds) {
      const before = holyCount.get(cultureId) ?? 0;
      let need = scenario.holyPlacesMinPerCulture - before;
      let added = 0;
      if (need > 0) {
        const identity = pregenCultureMap.get(cultureId);
        const bias = scenario.templeCongregationsPerCulture > 0
          ? identity?.veneratedSpheres[0] : undefined;
        // Pre-rolled candidates are the head of `shuffledTiles`, so walking it in order
        // takes unused candidates on this ground first, then the rest of the ground.
        for (const tile of shuffledTiles) {
          if (need <= 0) break;
          if (getHexCultureId(tile.coord.col, tile.coord.row) !== cultureId) continue;
          if (usedHexes.has(`${tile.coord.col},${tile.coord.row}`)) continue;
          const subtype: LocationSubtype = HOLY_PLACE_TOPUP_FIRST_TEMPLE && !hasTemple.has(cultureId)
            ? 'temple'
            : pickHolySubtype(topUpRng, tile.terrain);
          if (tooCloseToSettlements(tile, subtype)) continue;
          const id = placeLocation(tile, subtype, topUpRng);
          if (bias) {
            const node = graph.getNode(id);
            const influence = node?.properties.sphereInfluence as Record<string, number> | undefined;
            if (influence) influence[bias] = HOLY_PLACE_SPHERE_BIAS;
          }
          if (subtype === 'temple') hasTemple.add(cultureId);
          need--;
          added++;
        }
      }
      holyPlaceStats[cultureId] = { before, added, shortBy: Math.max(0, need) };
    }
  }

  // ── Pass 2: Sphere-Resonant Wonder Locations ────────────────────
  // Scan empty habitable hexes. If dominant sphere score >= threshold, roll for
  // a sphere-themed wonder location. Higher scores = higher chance.
  // These are the "magic seeping through the terrain" locations from Place Archetypes.

  const wonderRng = mulberry32(seed + 23017); // separate PRNG stream

  /** Minimum sphere score on a hex to be eligible for a wonder location */
  const WONDER_SPHERE_THRESHOLD = 2;
  /** Base chance for a hex meeting threshold to spawn a wonder (scaled by score) */
  const WONDER_BASE_CHANCE = 0.12;
  /** Max fraction of empty habitable hexes that can become wonders */
  const WONDER_MAX_FRACTION = 0.06;

  /** Maps dominant sphere → eligible wonder location subtypes */
  const SPHERE_WONDER_TABLE: Partial<Record<SphereNameType, LocationSubtype[]>> = {
    life:     ['healing_spring', 'grove'],
    matter:   ['master_forge', 'crystal_cavern'],
    energy:   ['ley_nexus'],
    spirit:   ['fey_crossing', 'living_archive'],
    mind:     ['living_archive', 'standing_stones'],
    force:    ['convergence', 'master_forge'],
    time:     ['time_scar', 'standing_stones'],
    entropy:  ['sacrifice_site', 'shadow_hollow', 'corruption_zone'],
    chaos:    ['fey_crossing', 'corruption_zone'],
    order:    ['standing_stones', 'living_archive'],
    light:    ['ley_nexus', 'healing_spring'],
    darkness: ['shadow_hollow', 'sacrifice_site', 'haunted_ground'],
  };

  // Helper: check if placing a non-settlement location violates existing settlement spacing.
  // Non-settlement locations have no spacing of their own, but must respect existing settlements'.
  const violatesSettlementSpacing = (tile: HexTile): boolean => {
    return placedSettlements.some(placed => {
      const gap = SETTLEMENT_MIN_SPACING[placed.subtype] ?? 0;
      if (gap === 0) return false;
      const dist = hexDistance(tile.coord, { col: placed.col, row: placed.row });
      return dist <= gap;
    });
  };

  const emptyHabitableTiles = habitableTiles.filter(t => {
    const hk = `${t.coord.col},${t.coord.row}`;
    return !usedHexes.has(hk);
  });

  const maxWonders = Math.floor(emptyHabitableTiles.length * WONDER_MAX_FRACTION);
  let wonderCount = 0;

  // Shuffle empty tiles for fair distribution
  const shuffledEmpty = [...emptyHabitableTiles];
  for (let i = shuffledEmpty.length - 1; i > 0; i--) {
    const j = Math.floor(wonderRng() * (i + 1));
    [shuffledEmpty[i], shuffledEmpty[j]] = [shuffledEmpty[j], shuffledEmpty[i]];
  }

  for (const tile of shuffledEmpty) {
    if (wonderCount >= maxWonders) break;

    const sphereScores = getTerrainSphereScores(tile.terrain);
    // Find the dominant sphere (highest score)
    let dominantSphere: SphereNameType | null = null;
    let maxScore = 0;
    for (const [sphere, score] of Object.entries(sphereScores)) {
      if ((score as number) > maxScore) {
        maxScore = score as number;
        dominantSphere = sphere as SphereNameType;
      }
    }

    if (maxScore < WONDER_SPHERE_THRESHOLD || !dominantSphere) continue;

    // Don't place too close to an existing settlement
    if (violatesSettlementSpacing(tile)) continue;

    // Chance scales with sphere strength
    const chance = WONDER_BASE_CHANCE * (maxScore / WONDER_SPHERE_THRESHOLD);
    if (wonderRng() > chance) continue;

    // Pick a wonder subtype from the sphere's eligible list
    const eligible = SPHERE_WONDER_TABLE[dominantSphere];
    if (!eligible || eligible.length === 0) continue;
    const subtype = eligible[Math.floor(wonderRng() * eligible.length)];

    const hexKey = `${tile.coord.col},${tile.coord.row}`;
    const id = `loc_${locIndex}`;
    const wonderCulture = getHexCultureIdentity(tile.coord.col, tile.coord.row);
    const wonderCultureSig = getHexCultureSignature(tile.coord.col, tile.coord.row);
    const name = generateLocationName(wonderRng, tile.terrain, subtype, usedLocationNames,
      wonderCulture?.foundationBias, wonderCulture?.veneratedSpheres[0],
      wonderCultureSig?.sig, wonderCultureSig?.cultureId);
    usedLocationNames.add(name);

    const sphereInfluence: Record<string, number> = {};
    for (const sp of SPHERE_NAMES) {
      sphereInfluence[sp] = wonderRng() * 0.1;
    }

    usedHexes.add(hexKey);
    graph.addNode({
      id,
      type: 'location',
      name,
      properties: {
        locationType: subtype,
        locationSubtype: subtype,
        hexCol: tile.coord.col,
        hexRow: tile.coord.row,
        terrain: tile.terrain,
        sphereBiases: {},
        sphereInfluence,
        prosperity: INITIAL_PROSPERITY[subtype] ?? 0,
        isWonderLocation: true,
      },
    });
    locationIds.push(id);
    locIndex++;
    wonderCount++;
  }

  // ── Pass 3: Wilderness Interest Points ──────────────────────────
  // Scatter non-magical points of interest in empty hexes based on terrain.
  // These make the wilderness feel alive — caves, groves, hot springs, etc.

  const wildRng = mulberry32(seed + 31337);

  /** Fraction of remaining empty hexes that get a wilderness interest point */
  const WILDERNESS_INTEREST_FRACTION = 0.10;

  /** Terrain → eligible wilderness subtypes (weighted) */
  const TERRAIN_WILDERNESS_TABLE: Partial<Record<TerrainType, Array<[LocationSubtype, number]>>> = {
    mountains:       [['cavern', 4], ['hot_spring', 1], ['monument', 1]],
    high_mountains:  [['cavern', 3], ['monument', 1]],
    hills:           [['cavern', 2], ['monument', 2], ['ancient_road', 1]],
    forested_hills:  [['cavern', 2], ['grove', 2]],
    forest:          [['grove', 3], ['ancient_road', 1]],
    temperate_forest:[['grove', 3], ['ancient_road', 1]],
    dense_forest:    [['grove', 4]],
    boreal_forest:   [['grove', 2], ['hot_spring', 1]],
    jungle:          [['grove', 2], ['monument', 2]],
    volcano:         [['hot_spring', 3], ['cavern', 2]],
    coast:           [['shipwreck', 3], ['monument', 1]],
    desert:          [['monument', 2], ['ancient_road', 2]],
    rocky_desert:    [['cavern', 2], ['monument', 2]],
    tundra:          [['hot_spring', 1], ['monument', 1]],
    glacier:         [['cavern', 1]],
    swamp:           [['monument', 1]],
    broken_lands:    [['ancient_road', 2], ['monument', 1]],
    grassland:       [['ancient_road', 2], ['monument', 1], ['grove', 1]],
    plains:          [['ancient_road', 2], ['monument', 1]],
    savanna:         [['monument', 1], ['ancient_road', 1]],
    steppe:          [['monument', 1], ['ancient_road', 1]],
    plateau:         [['monument', 1], ['cavern', 1], ['ancient_road', 1]],
    badlands:        [['cavern', 2], ['monument', 1]],
  };

  // Refresh empty hex list (wonders may have claimed some)
  const emptyAfterWonders = habitableTiles.filter(t => {
    const hk = `${t.coord.col},${t.coord.row}`;
    return !usedHexes.has(hk);
  });
  const shuffledWild = [...emptyAfterWonders];
  for (let i = shuffledWild.length - 1; i > 0; i--) {
    const j = Math.floor(wildRng() * (i + 1));
    [shuffledWild[i], shuffledWild[j]] = [shuffledWild[j], shuffledWild[i]];
  }

  const maxWild = Math.floor(emptyAfterWonders.length * WILDERNESS_INTEREST_FRACTION);
  let wildCount = 0;

  for (const tile of shuffledWild) {
    if (wildCount >= maxWild) break;

    // Don't place too close to an existing settlement
    if (violatesSettlementSpacing(tile)) continue;

    // Look up terrain-specific table, fallback to null (skip this hex)
    const weights = TERRAIN_WILDERNESS_TABLE[tile.terrain];
    if (!weights || weights.length === 0) continue;

    const totalWeight = weights.reduce((sum, [, w]) => sum + w, 0);
    let roll = wildRng() * totalWeight;
    let subtype: LocationSubtype = 'wilderness';
    for (const [st, weight] of weights) {
      roll -= weight;
      if (roll <= 0) { subtype = st; break; }
    }
    if (subtype === 'wilderness') continue;

    const hexKey = `${tile.coord.col},${tile.coord.row}`;
    const id = `loc_${locIndex}`;
    const wildCulture = getHexCultureIdentity(tile.coord.col, tile.coord.row);
    const wildCultureSig = getHexCultureSignature(tile.coord.col, tile.coord.row);
    const name = generateLocationName(wildRng, tile.terrain, subtype, usedLocationNames,
      wildCulture?.foundationBias, wildCulture?.veneratedSpheres[0],
      wildCultureSig?.sig, wildCultureSig?.cultureId);
    usedLocationNames.add(name);

    const sphereInfluence: Record<string, number> = {};
    for (const sp of SPHERE_NAMES) {
      sphereInfluence[sp] = wildRng() * 0.05;
    }

    usedHexes.add(hexKey);
    graph.addNode({
      id,
      type: 'location',
      name,
      properties: {
        locationType: subtype,
        locationSubtype: subtype,
        hexCol: tile.coord.col,
        hexRow: tile.coord.row,
        terrain: tile.terrain,
        sphereBiases: {},
        sphereInfluence,
        prosperity: INITIAL_PROSPERITY[subtype] ?? 0,
      },
    });
    locationIds.push(id);
    locIndex++;
    wildCount++;
  }

  // ── Pass 4: Natural Anomalies (Economy/Treasure) ────────────────
  // Resource-bearing locations discoverable via Eye reach exploration.
  // Seeded as hidden by default — agents must explore to find them.
  // These are Endless Legend-style anomalies providing economic bonuses.

  const anomalyRng = mulberry32(seed + 41953);

  /** Fraction of remaining empty hexes that get an anomaly */
  const ANOMALY_FRACTION = 0.03;

  /** Terrain → eligible anomaly subtypes (weighted) */
  const TERRAIN_ANOMALY_TABLE: Partial<Record<TerrainType, Array<[LocationSubtype, number]>>> = {
    mountains:       [['gem_deposit', 3], ['iron_seep', 2], ['crystal_cavern', 2]],
    high_mountains:  [['gem_deposit', 2], ['crystal_cavern', 3]],
    hills:           [['gem_deposit', 2], ['iron_seep', 2], ['fossil_bed', 1]],
    volcano:         [['iron_seep', 3], ['crystal_cavern', 2], ['gem_deposit', 1]],
    forest:          [['golden_grove', 2], ['herb_garden', 3], ['glowcap_hollow', 1]],
    temperate_forest:[['herb_garden', 3], ['golden_grove', 2]],
    dense_forest:    [['glowcap_hollow', 3], ['herb_garden', 2], ['golden_grove', 1]],
    jungle:          [['herb_garden', 3], ['glowcap_hollow', 2], ['golden_grove', 1]],
    coast:           [['pearl_shoal', 3], ['sunken_treasury', 2]],
    swamp:           [['glowcap_hollow', 3], ['herb_garden', 1]],
    marsh:           [['glowcap_hollow', 2], ['herb_garden', 1]],
    desert:          [['fossil_bed', 3], ['gem_deposit', 1]],
    rocky_desert:    [['fossil_bed', 3], ['gem_deposit', 2]],
    badlands:        [['fossil_bed', 3], ['iron_seep', 1]],
    broken_lands:    [['ancient_vault', 3], ['fossil_bed', 2]],
    grassland:       [['herb_garden', 2], ['fossil_bed', 1]],
    plains:          [['herb_garden', 2], ['fossil_bed', 1]],
    tundra:          [['fossil_bed', 1], ['crystal_cavern', 1]],
    glacier:         [['crystal_cavern', 1]],
    plateau:         [['gem_deposit', 1], ['iron_seep', 1], ['fossil_bed', 1]],
    boreal_forest:   [['herb_garden', 2], ['golden_grove', 1]],
  };

  // Refresh empty hex list
  const emptyAfterWild = habitableTiles.filter(t => {
    const hk = `${t.coord.col},${t.coord.row}`;
    return !usedHexes.has(hk);
  });
  const shuffledAnomaly = [...emptyAfterWild];
  for (let i = shuffledAnomaly.length - 1; i > 0; i--) {
    const j = Math.floor(anomalyRng() * (i + 1));
    [shuffledAnomaly[i], shuffledAnomaly[j]] = [shuffledAnomaly[j], shuffledAnomaly[i]];
  }

  const maxAnomalies = Math.floor(emptyAfterWild.length * ANOMALY_FRACTION);
  let anomalyCount = 0;

  for (const tile of shuffledAnomaly) {
    if (anomalyCount >= maxAnomalies) break;

    // Anomalies can spawn near settlements — they're hidden natural resources.
    // Only skip if hex is already occupied (checked via usedHexes filter above).

    const weights = TERRAIN_ANOMALY_TABLE[tile.terrain];
    if (!weights || weights.length === 0) continue;

    const totalWeight = weights.reduce((sum, [, w]) => sum + w, 0);
    let roll = anomalyRng() * totalWeight;
    let subtype: LocationSubtype = 'wilderness';
    for (const [st, weight] of weights) {
      roll -= weight;
      if (roll <= 0) { subtype = st; break; }
    }
    if (subtype === 'wilderness') continue;

    const hexKey = `${tile.coord.col},${tile.coord.row}`;
    const id = `loc_${locIndex}`;
    const anomalyCulture = getHexCultureIdentity(tile.coord.col, tile.coord.row);
    const anomalyCultureSig = getHexCultureSignature(tile.coord.col, tile.coord.row);
    const name = generateLocationName(anomalyRng, tile.terrain, subtype, usedLocationNames,
      anomalyCulture?.foundationBias, anomalyCulture?.veneratedSpheres[0],
      anomalyCultureSig?.sig, anomalyCultureSig?.cultureId);
    usedLocationNames.add(name);

    const sphereInfluence: Record<string, number> = {};
    for (const sp of SPHERE_NAMES) {
      sphereInfluence[sp] = anomalyRng() * 0.05;
    }

    usedHexes.add(hexKey);
    graph.addNode({
      id,
      type: 'location',
      name,
      properties: {
        locationType: subtype,
        locationSubtype: subtype,
        hexCol: tile.coord.col,
        hexRow: tile.coord.row,
        terrain: tile.terrain,
        sphereBiases: {},
        sphereInfluence,
        prosperity: INITIAL_PROSPERITY[subtype] ?? 0,
        isAnomalyLocation: true,
        discoveredByExploration: false, // requires Eye reach to find
      },
    });
    locationIds.push(id);
    locIndex++;
    anomalyCount++;
  }

  // Add bidirectional adjacency edges between locations that are hex-neighbors.
  // Two locations are adjacent if their hex distance is exactly 1.
  let adjEdgeIdx = 0;
  for (let i = 0; i < locationIds.length; i++) {
    const nodeA = graph.getNode(locationIds[i]);
    if (!nodeA) continue;
    const colA = nodeA.properties.hexCol as number;
    const rowA = nodeA.properties.hexRow as number;
    for (let j = i + 1; j < locationIds.length; j++) {
      const nodeB = graph.getNode(locationIds[j]);
      if (!nodeB) continue;
      const colB = nodeB.properties.hexCol as number;
      const rowB = nodeB.properties.hexRow as number;
      if (hexDistance({ col: colA, row: rowA }, { col: colB, row: rowB }) === 1) {
        graph.addEdge({
          id: `edge_adj_${adjEdgeIdx}_fwd`,
          source: locationIds[i],
          target: locationIds[j],
          type: 'adjacent',
          properties: {},
        });
        graph.addEdge({
          id: `edge_adj_${adjEdgeIdx}_rev`,
          source: locationIds[j],
          target: locationIds[i],
          type: 'adjacent',
          properties: {},
        });
        adjEdgeIdx++;
      }
    }
  }

  // ── Region → Location contains edges ────────────────────
  //
  // This edge is the *only* location→region linkage that exists. The condition
  // evaluator reads it (`graphConditions.ts`, THR-841), having previously read a
  // `properties.regionId` that no code anywhere has ever written.
  //
  // Two changes here, neither of which moved coverage — measured 97 of 112 top-level
  // locations linked on a seed-42 medium run, before and after:
  //
  // - Walking `getNodesByType('location')` rather than the `locationIds` array. The
  //   array happens to hold every location existing at this point, so this is
  //   robustness against a future pass that adds one without appending, not a fix.
  // - Indexing tiles by hex key. The `tiles.find` it replaces made this pass
  //   O(locations × tiles) — ~557k comparisons on a medium map, ~2.9M on an epic one —
  //   for what is a plain key lookup.
  //
  // The 15 unlinked locations were on tiles outside every flood-filled region cluster
  // — 115 of 768 tiles carried no `regionId` at all. THR-1155 closed that: the Area
  // partition is total over land, so a top-level location on a land hex always has an
  // Area to be contained by. Locations seeded *after* worldSeed — lairs, elder ruins,
  // transient nodes — are still unlinked here; a sublocation resolves through its
  // parent instead, and anything still unresolved fails soft to `false`.
  const tileByHex = new Map<string, HexTile>();
  for (const t of tiles) tileByHex.set(`${t.coord.col},${t.coord.row}`, t);

  for (const locNode of graph.getNodesByType('location')) {
    const hexCol = locNode.properties.hexCol as number | undefined;
    const hexRow = locNode.properties.hexRow as number | undefined;
    if (hexCol === undefined || hexRow === undefined) continue; // sublocations resolve via their parent
    const tile = tileByHex.get(`${hexCol},${hexRow}`);
    if (!tile?.regionId) continue; // tiles outside every flood-filled cluster carry none
    graph.addEdge({
      id: `edge_region_contains_${tile.regionId}_${locNode.id}`,
      source: tile.regionId,
      target: locNode.id,
      type: 'contains',
      properties: {},
    });
  }

  // ── Eager Base Sublocations ──────────────────────────────
  const GENOME_SUBTYPES = new Set(['hamlet', 'town', 'city', 'capital']);

  /**
   * Run the genome for one settlement and materialize the result.
   *
   * Extracted in THR-1344 because worldgen now runs the genome twice — once here,
   * where only infrastructure and sphere inputs exist, and once at the tail of the
   * seeder, where culture edges and definition factions finally do. Two call sites
   * reading the same inputs by two hand-copied expressions is how the passes drift
   * apart; one function is how they cannot.
   *
   * `materializeGenome` is idempotent on `sublocationTypeId`, so the second call
   * adds only what the first could not see and re-stores the fuller `genomeResult`.
   */
  const runGenomeForSettlement = (locId: string, tier: string, genomeSeed: number) => {
    const loc = graph.getNode(locId);
    if (!loc) return;
    const cultureEdge = graph.getOutgoingEdges(locId, 'belongs_to')
      .find(e => (e.properties as any)?.cultureLayer === 'current');
    const sphereInfluence = (loc.properties.sphereInfluence ?? {}) as Record<string, number>;
    const position = (loc.properties.position ?? 'heartland') as 'heartland' | 'borderland';

    const genomeResult = runSettlementGenome(graph, locId, {
      tier: tier as any,
      sphereInfluence,
      position,
      cultureId: cultureEdge?.target ?? null,
      seed: genomeSeed,
    });
    materializeGenome(graph, locId, genomeResult, genomeSeed);
  };

  for (let i = 0; i < locationIds.length; i++) {
    const loc = graph.getNode(locationIds[i]);
    const subtype = loc?.properties.locationSubtype as string;
    if (loc && GENOME_SUBTYPES.has(subtype)) {
      // Settlement genome pipeline for hamlet/town/city/capital
      runGenomeForSettlement(locationIds[i], subtype, seed + i * 7717);
    } else {
      // Non-settlement locations use legacy ensureSublocations
      ensureSublocations(graph, locationIds[i], seed + i * 7717);
    }
  }

  // ── Resources ────────────────────────────────────────────
  const resourceRng = mulberry32(seed + 22091); // separate PRNG stream
  seedLocationResources(graph, locationIds, cosmology, resourceRng);

  // ── Road Network ──────────────────────────────────────────
  const roadCols = tiles.reduce((max, t) => Math.max(max, t.coord.col), 0) + 1;
  const roadRows = tiles.reduce((max, t) => Math.max(max, t.coord.row), 0) + 1;
  generateRoadEdges(graph, tiles, roadCols, roadRows);

  // ── Cultures ──────────────────────────────────────────────
  // Build location → culture map from province data for territory-aware assignment
  const locationCultureMap = new Map<string, { cultureId: string; role: number }>();

  if (pregenCultures && provinceIds && provinces) {
    // Territory-aware path: register pre-generated cultures as graph nodes
    const registeredIds = registerPregenCultures(graph, pregenCultures);
    cultureIds.push(...registeredIds);

    // Assign cultures to locations based on their province membership
    for (const locId of locationIds) {
      const node = graph.getNode(locId);
      if (!node) continue;
      const hexCol = node.properties.hexCol as number;
      const hexRow = node.properties.hexRow as number;
      const hexIdx = hexRow * gridCols + hexCol;
      const provId = provinceIds[hexIdx];
      if (provId < 0 || provId >= provinces.length) continue;

      const province = provinces[provId];
      if (!province.cultureId || !cultureIds.includes(province.cultureId)) continue;

      // Assign current culture from province
      assignCultureToLocation(graph, locId, province.cultureId, 'current');
      // Historical layer: same culture for now (future: could differ for lost provinces)
      assignCultureToLocation(graph, locId, province.cultureId, 'historical');

      // Track for actor assignment — use province role from worldgen typed array
      const role = provinceRoles ? provinceRoles[hexIdx] ?? PROVINCE_ROLE_BORDERLAND : PROVINCE_ROLE_BORDERLAND;
      locationCultureMap.set(locId, { cultureId: province.cultureId, role });
    }
    // ── Settlement promotion pass ──────────────────────────────
    // Enforce culture settlement hierarchy: 1 capital, 1 city, 3 towns, rest hamlets.
    // Only affects "promotable" settlement types — special locations keep their identity.
    const PROMOTABLE_SUBTYPES = new Set([
      'capital', 'city', 'town', 'hamlet', 'camp', 'farmland', 'fort',
    ]);

    // Group cultured locations by culture
    const cultureLocations = new Map<string, string[]>();
    for (const [locId, { cultureId }] of locationCultureMap) {
      const arr = cultureLocations.get(cultureId) ?? [];
      arr.push(locId);
      cultureLocations.set(cultureId, arr);
    }

    for (const [cultureId, locIds] of cultureLocations) {
      // Find the province for this culture to get the capital hex
      const province = provinces.find(p => p.cultureId === cultureId && !p.isLost);
      if (!province) continue;
      const capHex = province.capitalHex;

      // Gather promotable locations with distance to province capital
      const promotable: Array<{ id: string; dist: number }> = [];
      for (const locId of locIds) {
        const node = graph.getNode(locId);
        if (!node) continue;
        const subtype = node.properties.locationSubtype as string;
        if (!PROMOTABLE_SUBTYPES.has(subtype)) continue;
        const col = node.properties.hexCol as number;
        const row = node.properties.hexRow as number;
        const dist = hexDistance({ col, row }, capHex);
        promotable.push({ id: locId, dist });
      }

      // Sort by distance to province center (closest first)
      promotable.sort((a, b) => a.dist - b.dist);

      // Apply quota: capital(1), city(1), town(3), hamlet(rest)
      let idx = 0;
      const promote = (locId: string, subtype: LocationSubtype) => {
        const node = graph.getNode(locId);
        if (!node) return;
        node.properties.locationType = subtype;
        node.properties.locationSubtype = subtype;
        node.properties.prosperity = INITIAL_PROSPERITY[subtype] ?? node.properties.prosperity;
      };

      for (let q = 0; q < CULTURE_SETTLEMENT_QUOTA.capital && idx < promotable.length; q++, idx++) {
        promote(promotable[idx].id, 'capital');
      }
      for (let q = 0; q < CULTURE_SETTLEMENT_QUOTA.city && idx < promotable.length; q++, idx++) {
        promote(promotable[idx].id, 'city');
      }
      for (let q = 0; q < CULTURE_SETTLEMENT_QUOTA.town && idx < promotable.length; q++, idx++) {
        promote(promotable[idx].id, 'town');
      }
      for (; idx < promotable.length; idx++) {
        // Cap at hamlet quota; excess keep current subtype
        if (idx < CULTURE_SETTLEMENT_QUOTA.capital + CULTURE_SETTLEMENT_QUOTA.city +
            CULTURE_SETTLEMENT_QUOTA.town + CULTURE_SETTLEMENT_QUOTA.hamlet) {
          promote(promotable[idx].id, 'hamlet');
        }
        // Beyond the quota: leave as-is (natural wilderness settlements)
      }
    }
  } else {
    // Legacy fallback: generate cultures internally with round-robin assignment
    const generatedCultureIds = generateCultures(graph, cosmology, locationIds, rng, fundament);
    cultureIds.push(...generatedCultureIds);
  }

  // THR-1635 — one custom variant per same-foundation culture, so two light cultures
  // never read the same opening custom. An ordinal, not a roll: no rng stream is consumed.
  stampCultureCustomVariants(graph);

  // ── Realms — a nation is the faction that holds the ground (THR-1155) ────────
  //
  // One Realm per culture domain, replacing the two-or-three generically-named
  // factions this mint used to roll. A Realm is not a new kind of thing: it is an
  // `actor · actorType: 'faction'` node like any other, distinguished by
  // `factionClass: 'realm'` and by carrying a *dynamic* faction definition
  // (`realm.<cultureId>`) minted through the THR-1322 door. That definition is what
  // makes it act — ambitions, quests, a rank ladder, encounter gates — where the
  // generic factions were skipped by every one of those systems for having no
  // `factionDefId` at all.
  //
  // **The rng stream shifts here, once, deliberately** (THR-1155 § PRNG callouts): the
  // count roll and the name roll are gone and the number of Realms is the number of
  // domains. NFP #3 is *same seed + same inputs → same outputs across runs*, which
  // holds; stability across code versions is a promise worldgen never made, and a shim
  // that burned legacy draws to fake it would be a permanent wart with no game meaning.
  // The seed-42 tick-0 pin is re-taken in the same commit as this change.
  const realmDefinitions: Record<string, FactionDefinition> = {};

  // Domains come from `generateWorld` when the caller has them, so the Realm and the
  // map's border label are one object. A direct-`seedWorld` caller has none; derive
  // them by the same rule `assignPoliticalRegions` uses — provinces sharing a non-null
  // `cultureId`, in province order — so both paths mint the same Realms.
  const effectiveDomains: Array<{ cultureId: string; capitalHex: { col: number; row: number }; name: string }> = [];
  if (domains && domains.length > 0) {
    for (const d of domains) {
      if (!d.cultureId) continue;
      effectiveDomains.push({ cultureId: d.cultureId, capitalHex: d.capitalHex, name: d.name });
    }
  } else if (provinces && provinces.length > 0) {
    const seen = new Map<string, { capitalHex: { col: number; row: number } }>();
    for (const province of provinces) {
      if (!province.cultureId || seen.has(province.cultureId)) continue;
      seen.set(province.cultureId, { capitalHex: province.capitalHex });
    }
    let domainIdx = 0;
    for (const [cultureId, { capitalHex }] of seen) {
      const cultureName = pregenCultures?.find(c => c.id === cultureId)?.name;
      effectiveDomains.push({
        cultureId,
        capitalHex,
        name: generateRealmName(cultureId, seed, domainIdx, cultureName),
      });
      domainIdx++;
    }
  }

  // A domain whose culture worldgen never registered has no people to be a Realm of.
  const realmByCulture = new Map<string, string>();
  for (let i = 0; i < effectiveDomains.length; i++) {
    const domain = effectiveDomains[i];
    if (!cultureIds.includes(domain.cultureId)) continue;
    if (realmByCulture.has(domain.cultureId)) continue;

    const id = `faction_${i}`;
    const definition = buildRealmDefinition({
      cultureId: domain.cultureId,
      name: domain.name,
      reachPreferences: pregenCultures?.find(c => c.id === domain.cultureId)?.identity.reachPreferences,
    });
    realmDefinitions[definition.id] = definition;

    // Two draws per Realm, the same two every faction has always taken — the count and
    // name draws are what left.
    const profile = generateAxiologicalProfile(rng, cosmology);

    graph.addNode({
      id,
      type: 'actor',
      name: domain.name,
      properties: {
        actorType: 'faction',
        factionDefId: definition.id,
        factionClass: REALM_FACTION_CLASS,
        // Stamped on the node as well as declared on the definition, because the
        // readers split: `factionNetwork.ts:268` falls back to the definition, but
        // `pickFactionForNpc`'s type bracket reads the *node* property, as does
        // `factionSeeding.ts:252`'s own mint. A Realm with no node-level type was
        // invisible to the bracket that routes a guard to a political faction — which
        // is why no Realm had a single member, and therefore no commander to field an
        // army with (the finding slice 2 part 2 recorded).
        factionType: definition.factionType,
        cultureId: domain.cultureId,
        seatHexCol: domain.capitalHex.col,
        seatHexRow: domain.capitalHex.row,
        axiologicalProfile: profile,
        domainCapabilities: generateDomainCapabilities(rng),
      },
    });
    factionIds.push(id);
    realmByCulture.set(domain.cultureId, id);
  }

  // Legacy fallback: a world seeded with no provinces at all (a bare-`seedWorld` test)
  // has no domains and therefore no Realms. It is a world with no nations, which is a
  // degraded world and still a world — locations simply go unheld, which is the same
  // thing `retargetTerritoryByProvince` already produced for an uncultured Location.

  // ── Seed graph structures for mandate evaluation ──────────
  // Territory: a Realm holds every Location whose hex its domain covers — written once,
  // here, by culture rather than by the round-robin this replaced (which handed the
  // first faction the first location and meant nothing). Locations outside every domain
  // are held by nobody, and that is the point: wilderness is real.
  const heldByRealm = new Map<string, string[]>();
  for (let li = 0; li < locationIds.length; li++) {
    const locId = locationIds[li];
    // Drawn per location whichever way the lookup goes, so the stream does not depend
    // on how much of the map happened to fall inside a domain.
    const influence = 0.5 + rng() * 0.3;
    const holdingRealm = realmByCulture.get(locationCultureMap.get(locId)?.cultureId ?? '');
    if (holdingRealm) {
      graph.addEdge({
        id: `edge_controls_${li}`,
        source: holdingRealm,
        target: locId,
        type: 'controls',
        properties: { influence },
      });
      const held = heldByRealm.get(holdingRealm) ?? [];
      held.push(locId);
      heldByRealm.set(holdingRealm, held);
    }
    // Constructed_by: 1-2 structures per location (constructed by factions)
    const structureCount = 1 + Math.floor(rng() * 2);
    for (let si = 0; si < structureCount; si++) {
      if (factionIds.length > 0) {
        const builder = factionIds[Math.floor(rng() * factionIds.length)];
        graph.addEdge({
          id: `edge_built_${li}_${si}`,
          source: locId,
          target: builder,
          type: 'constructed_by',
          properties: { structureType: si === 0 ? 'settlement' : 'fortification' },
        });
      }
    }
  }

  // ── The seat, and the record that a Realm was founded ────────────────────────
  //
  // A Realm's seat is the settlement on its domain's capital hex; where the domain
  // seated no settlement there, the seat is the most town-like Location it holds
  // (NFP #4 — a court with nowhere to sit is still a court). `stampRealmSeat` owns
  // that rule for both callers: this mint, and the guild-hall reconciliation pass in
  // `seedLivingWorld`, which may drop the very edge chosen here.
  for (const [realmId, heldIds] of heldByRealm) {
    const realmNode = graph.getNode(realmId);
    const seatLocationId = stampRealmSeat(graph, realmId);

    emitTrace({
      category: 'realm_founded',
      tick: 0,
      summary: `${realmNode?.name ?? realmId} founded — ${heldIds.length} towns held`,
      realmId,
      cultureId: (realmNode?.properties.cultureId as string) ?? 'unknown',
      seatLocationId,
      heldLocations: heldIds.length,
    });
  }

  // ── Fringe culture outside every heartland (THR-1632 S1d) ────────────
  // Half the mortals on seed 42 had no culture because only Locations inside a culture
  // province got `belongs_to`. A settlement within `cultureFringeMaxHexes` of a heartland
  // now takes the nearest culture as its fringe: a current link at half strength, no
  // historical link. It runs *after* promotion and Realm holding and is never added to
  // `locationCultureMap`, so a fringe town is neither promoted nor annexed — nothing
  // political changes. Draw-free: nearest by hex distance, ties by culture id, then id.
  const fringeStats = { linked: 0, outOfRange: 0 };
  if (scenario.cultureFringeMaxHexes > 0 && locationCultureMap.size > 0) {
    const heartland: Array<{ id: string; cultureId: string; col: number; row: number }> = [];
    for (const [locId, { cultureId }] of locationCultureMap) {
      const node = graph.getNode(locId);
      if (!node) continue;
      heartland.push({ id: locId, cultureId, col: node.properties.hexCol as number, row: node.properties.hexRow as number });
    }
    for (const locId of locationIds) {
      if (locationCultureMap.has(locId)) continue;
      const node = graph.getNode(locId);
      if (!node) continue;
      if (!CULTURE_FRINGE_SUBTYPES.has(node.properties.locationSubtype as string)) continue;
      if (graph.getOutgoingEdges(locId, 'belongs_to').length > 0) continue;
      const here = { col: node.properties.hexCol as number, row: node.properties.hexRow as number };
      // THR-1839: the same picker the runtime pass uses for places founded during play.
      const best = pickNearestHeartland(here, heartland);
      if (!best || best.dist > scenario.cultureFringeMaxHexes) {
        fringeStats.outOfRange++;
        continue;
      }
      assignCultureToLocation(graph, locId, best.cultureId, 'current', {
        strength: CULTURE_FRINGE_STRENGTH,
        fringe: true,
      });
      fringeStats.linked++;
    }
  }

  // ── Individuals ──────────────────────────────────────────
  // Derive map size category from tile count to scale agent population
  const tileCount = tiles.length;
  const mapSizeKey = tileCount <= 400 ? 'small'
    : tileCount <= 1000 ? 'medium'
    : tileCount <= 2000 ? 'large'
    : 'epic';
  const agentRange = AGENT_COUNT_BY_MAP_SIZE[mapSizeKey] ?? AGENT_COUNT_FALLBACK;
  const indCount = randomInRange(rng, agentRange.min, agentRange.max);
  const usedIndNames = new Set<string>();

  // Build a lookup from cultureId → identity for culture-aware naming
  const cultureIdentityMap = new Map<string, CultureIdentity>();
  if (pregenCultures) {
    for (const pc of pregenCultures) {
      cultureIdentityMap.set(pc.id, pc.identity);
    }
  }

  const culturalInjection = injections?.find(
    inj => inj.injection.injectionType === 'cultural_template'
  );

  for (let i = 0; i < indCount; i++) {
    const id = `ind_${i}`;
    const profile = generateAxiologicalProfile(rng, cosmology);

    if (culturalInjection?.injection.traitTendencies) {
      for (const tendency of culturalInjection.injection.traitTendencies) {
        const pair = tendency as ValuePair;
        if (profile[pair] !== undefined) {
          profile[pair] = Math.max(-1, Math.min(1,
            profile[pair] + culturalInjection.strength * 0.3
          ));
        }
      }
    }

    const locationId = pickRandom(rng, locationIds);

    // Pick a culture-aware name based on the location's culture province
    const locCulture = locationCultureMap.get(locationId);
    const cultureIdentity = locCulture ? cultureIdentityMap.get(locCulture.cultureId) : undefined;
    const cultureSig = locCulture ? pregenCultureSignatureMap.get(locCulture.cultureId) : undefined;
    let agentName: string;
    if (cultureIdentity) {
      agentName = pickCulturalName(
        cultureIdentity.foundationBias,
        cultureIdentity.veneratedSpheres[0],
        rng,
        usedIndNames,
        cultureSig,
        locCulture?.cultureId,
        0,
      );
    } else {
      // No culture for this location — pick from generic pool
      agentName = pickCulturalName('', '', rng, usedIndNames);
    }

    const narrativeArchetypeId = NARRATIVE_ARCHETYPES[Math.floor(rng() * NARRATIVE_ARCHETYPES.length)].id;
    const cooperationStrategy = assignCooperationStrategy(narrativeArchetypeId, profile, rng);

    graph.addNode({
      id,
      type: 'actor',
      name: agentName,
      properties: {
        actorType: 'individual',
        spotlightTier: 'spotlight' as const,
        axiologicalProfile: profile,
        domainCapabilities: generateDomainCapabilities(rng),
        locationId,
        narrativeArchetype: narrativeArchetypeId,
        ...genderForArchetype(narrativeArchetypeId),
        cooperationStrategy,
        reputationScore: DEFAULT_REPUTATION,
      },
    });
    individualIds.push(id);

    if (rng() < 0.7 && factionIds.length > 0) {
      const factionId = pickRandom(rng, factionIds);
      // THR-1620: the membership carries the Realm's `factionDefId` and a seeded
      // `reputation`, the two fields every standing reader keys on (quest supply,
      // rank gates). Before this, protagonists — the deciders — were the only
      // members in the world with no working standing. `rank` is not hand-written:
      // it is the tier the seeded reputation lands in on the Realm's own ladder,
      // the same value `getDerivedMembershipRank` would derive. No rng draw.
      const factionDefId = graph.getNode(factionId)?.properties.factionDefId as string | undefined;
      const definition = factionDefId ? realmDefinitions[factionDefId] : undefined;
      const reputation = SEEDED_PROTAGONIST_MEMBERSHIP_REPUTATION;
      const rank = definition
        ? definition.rankTiers.indexOf(computeRankFromReputation(reputation, definition))
          / Math.max(definition.rankTiers.length - 1, 1)
        : 0;
      graph.addEdge({
        id: `edge_member_${id}`,
        source: id,
        target: factionId,
        type: 'member_of',
        properties: {
          role: 'member',
          rank,
          joinedTick: 0,    // World creation tick
          reputation,
          factionDefId,
          lastFactionActivityTick: 0,
        } satisfies MemberOfEdgeProperties,
      });
    }

    graph.addEdge({
      id: `${id}_located_at_${locationId}`,
      source: id,
      target: locationId,
      type: 'located_at',
      properties: {},
    });
  }

  // ── Culture assignment to actors ──────────────────────────
  assignCulturesToActors(graph, individualIds, factionIds, cultureIds, rng,
    locationCultureMap.size > 0 ? locationCultureMap : undefined);

  // ── NPC seeding at locations ──────────────────────────────
  const npcResult = seedNpcsAtLocations(graph, locationIds, rng);

  // ── Cultural trait instantiation + granting ──────────────────
  for (const cultureId of cultureIds) {
    const cultureNode = graph.getNode(cultureId);
    if (!cultureNode) continue;
    const identity = cultureNode.properties.cultureIdentity as CultureIdentity | undefined;
    if (!identity) continue;

    const formativeIds = instantiateFormativeTraits(graph, identity.formativeTraitSeedIds);
    const behavioralIds = instantiateBehavioralTraits(graph, identity.behavioralTraitSeedIds);

    // Find all actors belonging to this culture
    const belongEdges = graph.getEdgesByType('belongs_to')
      .filter(e => e.target === cultureId);

    for (const edge of belongEdges) {
      const actorNode = graph.getNode(edge.source);
      if (!actorNode || actorNode.type !== 'actor') continue;
      const actorType = actorNode.properties.actorType as string;
      if (actorType !== 'individual' && actorType !== 'faction') continue;

      grantFormativeTraits(graph, edge.source, formativeIds, 0);
      grantBehavioralTraits(graph, edge.source, behavioralIds, 0);
    }
  }

  // ── Initial Ambitions ──────────────────────────────────────
  for (const indId of individualIds) {
    const actorNode = graph.getNode(indId);
    if (!actorNode) continue;

    // THR-1562: initial assignment reads reach *shares* (0–1), the scale ambition
    // floors are authored on — the same conversion `buildAmbitionAgentSnapshot` does.
    const caps = computeReachShares(graph, indId);
    // Include node ID, name, and tags so culture traits match by ID as well as name
    const traitEdges = graph.getOutgoingEdges(indId, 'has_trait');
    const traits: string[] = [];
    for (const e of traitEdges) {
      traits.push(e.target); // canonical: trait node ID (e.g. trait.culture.culture_0)
      const traitNode = graph.getNode(e.target);
      if (traitNode) {
        traits.push(traitNode.name); // backward-compat: trait name
        const tags = traitNode.properties.tags as string[] | undefined;
        if (tags) traits.push(...tags);
      }
    }
    // Item-granted traits (THR-737) count toward initial ambition eligibility too,
    // so a seeded starter attachment reads the same as an owned trait.
    traits.push(...collectGrantedTraits(graph, indId));

    const snapshot: AmbitionAgentSnapshot = {
      domainCapabilities: caps,
      traits,
      culturalSpheres: [],
      bonds: [],
    };

    // Derive a stable per-agent seed from the agent's index
    const agentIndex = parseInt(indId.replace('ind_', ''), 10) || 0;
    const assignments = assignInitialAmbitions(AMBITION_TEMPLATES, snapshot, seed + 29173 + agentIndex * 97);

    // THR-1348: the worldgen writer routes through the one funnel — same node, same
    // edge, byte for byte. Protagonists are stamped `spotlight` above, so the pull is
    // a no-op here; routing is so no assignment path sits outside the hook. The
    // worldgen stream is not handed over (see the births site in `agentLifecycle`):
    // a pull draws from its own derived stream, never from a phase's.
    for (const assignment of assignments) {
      assignAmbitionToActor(graph, indId, assignment.templateId, 0, {
        priority: assignment.priority,
        seed,
      });
    }
  }

  // ── Artifacts ────────────────────────────────────────────
  const artCount = randomInRange(rng, ARTIFACT_COUNT.min, ARTIFACT_COUNT.max);
  const usedArtNames = new Set<number>();

  for (let i = 0; i < artCount; i++) {
    let nameIdx: number;
    do { nameIdx = Math.floor(rng() * ARTIFACT_NAMES.length); }
    while (usedArtNames.has(nameIdx) && usedArtNames.size < ARTIFACT_NAMES.length);
    usedArtNames.add(nameIdx);

    const id = `artifact_${i}`;
    const sphereAffinity = pickRandom(rng, SPHERE_NAMES);

    const questInjection = injections?.find(
      inj => inj.injection.injectionType === 'quest_seed'
    );

    graph.addNode({
      id,
      type: 'artifact',
      name: ARTIFACT_NAMES[nameIdx],
      properties: {
        attachmentCategory: 'possession',
        subcategory: ARTIFACT_SUBCATEGORY[ARTIFACT_NAMES[nameIdx]],
        sphereAffinity,
        locationId: pickRandom(rng, locationIds),
        echoOrigin: questInjection ? true : false,
      },
    });
    artifactIds.push(id);
  }

  // ── Inter-actor relationships (legacy random worldwide pass) ──
  // THR-1630: replaced by `seedLivingWorld`'s `seedTies` (kin, friend and rival among
  // co-residents). The dice are still rolled, in the same order, on the shared worldgen
  // stream — deleting them would shift every later draw and turn a ties change into a
  // whole-world change. Only the write is gated.
  for (let i = 0; i < individualIds.length; i++) {
    for (let j = i + 1; j < individualIds.length; j++) {
      if (rng() < WORLDGEN_RANDOM_TIE_CHANCE) {
        const sentiment = (rng() * 2) - 1;
        const strength = WORLDGEN_RANDOM_TIE_STRENGTH_MIN + rng() * WORLDGEN_RANDOM_TIE_STRENGTH_SPAN;
        if (!WORLDGEN_RANDOM_PROTAGONIST_TIES_ENABLED) continue;
        graph.addEdge({
          id: `edge_rel_${i}_${j}`,
          source: individualIds[i],
          target: individualIds[j],
          type: 'relates_to',
          properties: {
            sentiment,
            strength,
            basis: sentiment > 0 ? 'friendship' : 'rivalry',
            trust: sentiment * WORLDGEN_TIE_TRUST_FROM_SENTIMENT, // Initialize trust from sentiment (Phase 0e)
          },
        });
      }
    }
  }

  // ── Starter attachments ──────────────────────────────────
  seedAttachments(graph);

  // ── Guilds (System 3) ────────────────────────────────────
  // Separate PRNG stream (seed + 31337) — avoids collision with other streams.
  // Guilds are spawned after resources are seeded (guild type depends on resources)
  // and after factions/individuals exist (for graph integrity).
  const guildIds = seedGuilds(graph, locationIds, seed + 31337, {
    labelGuilds: scenario.labelSettlementGuilds,
  });
  const scenarioSkipped: WorldgenScenarioReport['skipped'] = [];

  // ── Temple congregations — one per living culture (THR-1632 S1b) ────────
  // Every world used to start with one world-wide Temple whose halls fell anywhere on the
  // map. With `templeCongregationsPerCulture = 1` the Temple definition is seeded once per
  // living culture instead: each congregation is seated at its culture's capital, draws
  // its other halls only from that culture's heartland (never a wild town, never another
  // culture's), and keeps the numeric-suffix id every `factionDefId` reader parses.
  // Living cultures only — `hist_culture_*` nodes are cultures too, and are not in
  // `cultureIds`.
  const congregationCultures: Array<{ cultureId: string; seatId: string }> = [];
  if (scenario.templeCongregationsPerCulture > 0 && locationCultureMap.size > 0) {
    const templeDef = FACTION_DEFINITIONS.get(TEMPLE_OF_SPHERES_DEF_ID);
    const eligible = new Set((templeDef?.locationTypes ?? []).map(String));
    const heartlandByCulture = new Map<string, string[]>();
    for (const locId of locationIds) {
      const cId = locationCultureMap.get(locId)?.cultureId;
      if (!cId) continue;
      const arr = heartlandByCulture.get(cId) ?? [];
      arr.push(locId);
      heartlandByCulture.set(cId, arr);
    }
    for (const cultureId of [...cultureIds].sort()) {
      const heart = heartlandByCulture.get(cultureId) ?? [];
      const seat = heart.find(id => graph.getNode(id)?.properties.locationSubtype === 'capital')
        ?? heart.find(id => eligible.has(graph.getNode(id)?.properties.locationSubtype as string));
      if (!seat) {
        scenarioSkipped.push({ step: 'congregation', id: cultureId, reason: 'no capital or Temple-eligible Location on the heartland' });
        continue;
      }
      congregationCultures.push({ cultureId, seatId: seat });
    }
  }
  const instancePlans = new Map<string, Array<{ locationIds: string[]; primaryLocationId: string }>>();
  if (congregationCultures.length > 0) {
    instancePlans.set(TEMPLE_OF_SPHERES_DEF_ID, congregationCultures.map(({ cultureId, seatId }) => ({
      locationIds: locationIds.filter(id => locationCultureMap.get(id)?.cultureId === cultureId),
      primaryLocationId: seatId,
    })));
  } else if (scenario.templeCongregationsPerCulture > 0) {
    scenarioSkipped.push({ step: 'congregation', id: TEMPLE_OF_SPHERES_DEF_ID, reason: 'no living culture with a seat; one world-wide Temple seeded' });
  }

  // ── Faction Definitions (TB-058) ────────────────────────────
  // Separate PRNG stream (seed + 41449) — avoids collision with other streams.
  // Seeds data-driven factions (Adventuring Guild, etc.) with guild hall sublocations.
  const factionDefResults = seedAllFactions(graph, FACTION_DEFINITIONS, locationIds, seed + 41449, {
    instancePlans,
  });
  const factionDefIds = factionDefResults.map(r => r.factionId);

  // Congregation identity (THR-1632 S1b): its culture by `belongs_to` — the edge every
  // actor's culture already is — the sphere its people venerated at worldgen (a founding
  // fact; it stays put if the culture later drifts), and its own name.
  const congregations: WorldgenScenarioReport['congregations'] = [];
  for (let i = 0; i < congregationCultures.length; i++) {
    const { cultureId, seatId } = congregationCultures[i];
    const result = factionDefResults.find(r => r.factionId === `faction_def_${TEMPLE_OF_SPHERES_DEF_ID}_${i}`);
    if (!result || !graph.getNode(result.factionId)) {
      scenarioSkipped.push({ step: 'congregation', id: cultureId, reason: 'Temple seeding found no qualifying Location' });
      continue;
    }
    const cultureNode = graph.getNode(cultureId);
    const identity = cultureNode?.properties.cultureIdentity as CultureIdentity | undefined;
    const veneratedSphere = identity?.veneratedSpheres?.[0] ?? null;
    graph.updateNode(result.factionId, {
      name: formatCongregationName(cultureNode?.name ?? cultureId),
      properties: { veneratedSphere },
    });
    assignCultureToActor(graph, result.factionId, cultureId, CONGREGATION_CULTURE_STRENGTH);
    congregations.push({
      id: result.factionId,
      cultureId,
      veneratedSphere,
      seatId,
      hallCount: result.guildHallIds.length,
    });
  }

  // ── Mercenary Company Post-Seeding Wiring (TB-073 Phase 0 / Phase 18) ──
  // After generic seedAllFactions creates the two merc company faction nodes,
  // this block adds per-company: distinctive name, static ambition, placeholder
  // commander (with located_at), and an army at the primary hall location.
  // CRITICAL: does NOT remove anything created by seedAllFactions.

  // Constants (NFP #1 — all magic numbers named)
  const MC_SEED_OFFSET = 51929;       // Distinct PRNG stream for merc post-processing
  const MC_COMMANDER_IRON_CAP = 60;   // Iron capability for placeholder commanders
  const MC_COMMANDER_GOLD_CAP = 40;   // Gold capability for placeholder commanders (drives army size)

  const mercResults = factionDefResults.filter(r =>
    r.factionId.startsWith('faction_def_mercenary_company_'),
  );

  for (let i = 0; i < mercResults.length; i++) {
    const result = mercResults[i];
    const companyName = MC_COMPANY_NAMES[i] ?? `Mercenary Company ${i}`;

    // 1. Rename the faction instance to its distinctive company name
    graph.updateNode(result.factionId, { name: companyName });

    // 2. Seed static resource_acquisition ambition
    const ambitionId = `amb_${result.factionId}_seed`;
    graph.addNode({
      id: ambitionId,
      type: 'ambition',
      name: `${companyName} — resource acquisition`,
      properties: {
        [AMBITION_KIND_KEY]: AMBITION_KIND_FACTION,
        ambitionType: 'resource_acquisition',
        priority: 0.5,
        targetNodeId: null,
        grievanceDecay: 0,
        createdTick: 0,
      },
    });
    graph.addEdge({
      id: `e_pursues_${result.factionId}_seed`,
      source: result.factionId,
      target: ambitionId,
      type: 'pursues',
      properties: { priority: 0.5, status: 'active', milestones: [] },
    });

    // 3. Create placeholder commander agent
    // Capabilities: high Iron (combat) and moderate Gold (logistics)
    const commanderId = `agent_mc_cmdr_${i}`;
    graph.addNode({
      id: commanderId,
      type: 'actor',
      name: `${companyName} Commander`,
      properties: {
        actorType: 'individual',
        // THR-1348: a decider on purpose. Commanders ran the decision loop by the
        // unset-means-spotlight default and THR-1437 counted on their undertakings;
        // the explicit stamp records what was measured. Do not stamp `'ambient'` to
        // "clean up" — that removes two deciders the census baseline includes.
        spotlightTier: 'spotlight' as const,
        domainCapabilities: {
          iron: MC_COMMANDER_IRON_CAP,
          gold: MC_COMMANDER_GOLD_CAP,
          shadow: 20,
          veil: 10,
          heart: 15,
          eye: 15,
          stone: 20,
          star: 10,
        },
        displaced: false,
      },
    });

    // Get primary hall location from the first guild hall
    // Hall nodes store parentLocationId in properties
    const primaryHallId = result.guildHallIds[0];
    const primaryHallNode = primaryHallId ? graph.getNode(primaryHallId) : null;
    const primaryLocationId = (primaryHallNode?.properties?.parentLocationId as string | undefined)
      ?? result.guildHallIds[0]; // Fallback: point directly to hall if no parent

    if (primaryLocationId) {
      // located_at edge: commander → primary hall location
      // This is required by spawnArmy — it reads commander's located_at to find spawn point
      graph.addEdge({
        id: `e_located_at_${commanderId}`,
        source: commanderId,
        target: primaryLocationId,
        type: 'located_at',
        properties: {},
      });
    }

    // member_of edge: commander → faction (role: commander, rank: war_chief)
    graph.addEdge({
      id: `e_member_of_${commanderId}`,
      source: commanderId,
      target: result.factionId,
      type: 'member_of',
      properties: {
        role: 'commander',
        rank: 1.0,
        reputation: 0.9,
        factionDefId: 'mercenary_company',
        joinedTick: 0,
        lastFactionActivityTick: 0,
      },
    });

    // 4. Spawn army at commander's location
    // spawnArmy only accesses state.graph and state.tick — verified in armySpawning.ts
    // A partial cast is safe here; no other fields are read.
    const _mcSeedOffset = MC_SEED_OFFSET + i; // keep constant referenced (NFP #1)
    if (primaryLocationId) {
      const seedTimeState = { graph, tick: 0 } as GameState;
      spawnArmy(seedTimeState, result.factionId, commanderId, ambitionId);
    }
  }

  // ── Faction territory + NPC institutional wiring ─────────────────────
  // Data-driven factions should visibly command the places where they operate.
  ensureFactionControlAtHomeLocations(graph, factionDefIds);

  // ── Pilgrim routes restored by seeding (THR-1632 S1f) ────────────────────
  // `sacred_route`'s only writer is a legacy template never offered under the cells
  // undertaking model, so its live reader (the encounter cache pools the pilgrimage at a
  // route's destination) had nothing to read. Each congregation consecrates one route to
  // its seat at game start. Draw-free. Mid-game consecration is THR-1660.
  let pilgrimRoutes = 0;
  if (scenario.seedCongregationPilgrimRoutes) {
    for (const c of congregations) {
      if (!c.seatId || !graph.getNode(c.seatId)) {
        scenarioSkipped.push({ step: 'route', id: c.id, reason: 'no seat' });
        continue;
      }
      try {
        graph.addEdge({
          id: `edge_sacred_route_${c.id}_${c.seatId}`,
          source: c.id,
          target: c.seatId,
          type: 'sacred_route',
          properties: { establishedTick: 0, origin: 'worldgen' },
        });
        pilgrimRoutes++;
      } catch (err) {
        scenarioSkipped.push({ step: 'route', id: c.id, reason: String(err) });
      }
    }
  }
  // Realms join the recruiting map, guilds and orders do not change (THR-1155).
  //
  // Nobody was a subject of a nation: this map was built from `factionDefIds` alone —
  // the *static*-definition roster — so a Realm, whose definition is dynamic, could not
  // appear in it at any Location, and `assignFactionsToExistingNpcs` had nothing to
  // route to it. A Realm with no `member_of` edge cannot field an army, because
  // `selectCommander` picks the highest-Iron *member*, so the whole army path was
  // closed by construction rather than by any check failing.
  //
  // `ensureFactionControlAtHomeLocations` above keeps the static roster only — a Realm
  // has no `homeLocationId`; its ground is the territory the mint wrote.
  const factionLocationMap = buildDataDrivenFactionLocationMap(
    graph,
    [...factionDefIds, ...realmByCulture.values()],
  );

  // ── Settlement genome — second pass (THR-1344) ───────────────────────
  // The eager pass above runs at the only point in this seeder where settlements
  // exist, and that point is upstream of two of the genome's own five inputs:
  //
  //   genome (eager pass)     here
  //   Cultures                 ~35 lines later   → Pass 2 read `belongs_to` before any existed
  //   Faction Definitions      ~450 lines later  → Pass 4 read faction `reachWeights` before any existed
  //
  // So Passes 2 and 4 evaluated against an empty graph and contributed nothing to any
  // world this seeder has ever built. Measured on seed 42 / medium before this pass:
  // 440 sublocations, of which `culture` 0 and `reach` 0 — the whole of
  // REACH_SUBLOCATION_MENU and CULTURE_BASELINE_MAP's additions, authored and unreachable.
  //
  // This is the additive arm of THR-1344 (NFP #6) rather than the reorder arm. Moving the
  // eager pass down here was the cheaper-looking fix and is the riskier one: the settlement
  // promotion pass rewrites `locationSubtype`, `seedGuilds` and `seedAllFactions` both write
  // sublocations of their own, and `seedNpcsAtLocations` places NPCs into what exists at the
  // time — so relocating the eager pass changes what four unrelated systems observe. Running
  // the genome a second time changes what only the genome observes.
  //
  // Cost is bounded and paid once at worldgen: one `runSettlementGenome` per genome-tier
  // settlement (32 on seed 42 / medium), no ticks involved. `materializeGenome` is idempotent
  // on `sublocationTypeId`, so this adds the delta and re-stores the fuller `genomeResult` —
  // which is also what finally gives `settlementReachProfile` a non-empty value in a
  // generated world, and what `proseResolvers` reads for its sublocation tag profile.
  for (let i = 0; i < locationIds.length; i++) {
    const loc = graph.getNode(locationIds[i]);
    const subtype = loc?.properties.locationSubtype as string;
    if (!loc || !GENOME_SUBTYPES.has(subtype)) continue;
    // Same PRNG derivation as the eager pass — the genome consumes no randomness today
    // (`seed` is destructured as `_seed`), so this is stream hygiene, not a live draw.
    runGenomeForSettlement(locationIds[i], subtype, seed + i * 7717);
  }

  // ── Genome NPC top-up (THR-1347) ─────────────────────────────────────
  // `GenomeResult.npcs` had no consumer: four of the genome's five passes built an NPC
  // roster, `NPC_BUDGET` sliced it, `materializeGenome` stored it on the location, and
  // nothing ever read it. So `INFRASTRUCTURE_NPCS`, every sphere and reach menu's
  // `npcRoles`, every culture baseline's `npcRoles` and every archetype's `capstoneNpcs`
  // were authored content that could not reach a world. Measured on seed 42 / medium:
  // 38 settlements authored 417 distinct roles between them, 232 of which had no
  // matching NPC standing at their own settlement.
  //
  // It runs *here*, at the tail, for the same reason the second genome pass does: this
  // is the first point where the stored roster is complete. `seedNpcsAtLocations` fires
  // ~300 lines upstream, where only the eager genome exists — a roster missing its
  // `culture` and `reach` contributions, 286 of 497 authored slots on seed 42. Consuming
  // the field there would have discharged the ticket while leaving most of the content
  // it names exactly as unreachable as before.
  //
  // Its own PRNG stream, not the shared `rng`: the top-up draws only for names, and an
  // independent stream keeps `seedNpcsAtLocations`' draw bit-identical to what it was
  // before this call existed. What changes in a generated world is the added NPCs and
  // nothing else.
  const genomeNpcResult = seedGenomeNpcsAtSettlements(
    graph, locationIds, mulberry32(seed + 51043),
  );

  // Moved below the top-up (was directly after `buildDataDrivenFactionLocationMap`) so
  // genome NPCs are routed to factions on the same merit-scored path as roster NPCs
  // rather than being born faction-less. Safe to move past the genome pass: that pass
  // reads faction `reachWeights` over `located_at` edges only, and this writes
  // `member_of` — so nothing between the old and new positions observes the difference.
  assignFactionsToExistingNpcs(graph, factionLocationMap);

  // ── Living world — seeded objects and relationships (THR-1437) ────────
  // Placed *here*, at the very tail, for the same reason the second genome pass is:
  // this is the first point where every input exists. The passes read cultures
  // (~500 lines up), the settlement promotion pass's capitals, faction definitions and
  // their home Locations (~180 lines up), the reward catalog nodes `seedAttachments`
  // adds, and the `controls` edges `ensureFactionControlAtHomeLocations` completes.
  // Anywhere earlier and one of those is empty.
  const livingWorld = seedLivingWorld(graph, {
    seed,
    locationIds,
    individualIds,
    factionIds,
    factionDefIds,
    cultureIds,
    locationCultureMap,
  });
  // A garrison captain is a protagonist by construction — capabilities, spotlight tier,
  // a name and a command. Folded in before the return so every consumer of
  // `individualIds` (ambitions, the roster, the census) sees them as what they are.
  individualIds.push(...livingWorld.captainIds);
  console.log(formatLivingWorldSummary(livingWorld));

  // ── Seeded knowing — the world's casters start with a spell (THR-1571) ──────
  // Here, after the living world, because this is the first point every mortal a
  // caster role can land on exists (roster NPCs, the genome top-up, the captains).
  // No draws — sorted picks only — so it shifts no stream above or below it.
  //
  // THR-1572 — first, the spell libraries: each caster's tradition, one library per
  // tradition in use, minted as shared definition nodes. Every generator draw is a hashed
  // table of its own (`drawFromTable`), so this too consumes no worldgen stream.
  let spellLibrary: ReturnType<typeof buildSpellLibrary> | null = null;
  if (SPELL_GEN_ENABLED) {
    try {
      spellLibrary = buildSpellLibrary(graph, seed);
    } catch (err) {
      console.warn('[WorldGen] Spell libraries could not be built; casters keep the authored shelf', err);
    }
  }
  const spellSeeding = seedSpellKnowing(graph, spellLibrary ? { index: spellLibrary.index, worldSeed: seed } : undefined);
  console.log(`[WorldGen] Seeded knowing: ${spellSeeding.seeded}/${spellSeeding.casters} casters wield a spell (${spellSeeding.fromLibrary} from a tradition library, ${spellSeeding.fallbackCantrip} via the fallback)`);
  if (spellLibrary) {
    const soulDrainShare = measureSoulDrainShare(graph);
    try {
      emitTrace({
        category: 'spell.library_built',
        tick: 0,
        traditions: spellLibrary.report.traditions,
        spells: spellLibrary.report.spells,
        byTradition: spellLibrary.report.byTradition,
        emptySlots: spellLibrary.report.emptySlots,
        soulDrainShare,
        summary: `Spell libraries: ${spellLibrary.report.spells} spells across ${spellLibrary.report.traditions} traditions (${spellLibrary.report.emptySlots} empty slots)`,
      });
    } catch { /* NFP #4 */ }
    console.log(`[WorldGen] Spell libraries: ${spellLibrary.report.spells} spells across ${spellLibrary.report.traditions} traditions, ${spellLibrary.report.emptySlots} empty slots`);
  }

  if (genomeNpcResult.npcIds.length > 0) {
    console.log(
      `[WorldGen] Genome NPC top-up: +${genomeNpcResult.npcIds.length} settlement-authored NPCs`,
    );
  }

  // ── The world scenario's one trace (THR-1632 § Tracing) ─────────────────
  for (const [cId, stat] of Object.entries(holyPlaceStats)) {
    if (stat.shortBy > 0) {
      scenarioSkipped.push({ step: 'holy', id: cId, reason: `heartland had room for ${stat.added} of ${stat.added + stat.shortBy}` });
    }
  }
  const worldScenarioReport: WorldgenScenarioReport = {
    scenario,
    congregations,
    holyPlaces: holyPlaceStats,
    fringe: fringeStats,
    settlementGuildsLabelled: scenario.labelSettlementGuilds ? guildIds.length : 0,
    pilgrimRoutes,
    skipped: scenarioSkipped,
  };
  emitTrace({
    tick: 0,
    category: 'worldgen_scenario_applied',
    summary: `World scenario: ${congregations.length} congregations, `
      + `${Object.values(holyPlaceStats).reduce((n, h) => n + h.added, 0)} holy places added, `
      + `${fringeStats.linked} fringe settlements, ${worldScenarioReport.settlementGuildsLabelled} town guilds labelled, `
      + `${pilgrimRoutes} pilgrim routes`,
    ...worldScenarioReport,
  });

  // ── The settlement economy's settling run (THR-1923) ─────────────────
  // Last of all, because it reads everything above: the tiles, every settlement and its
  // Places, the realms' seats and `controls`, the factions' homes and the deposits. It
  // runs the economy SETTLEMENT_SETTLING_DAYS days, muted, so each settlement starts at
  // what its land and its holder can hold rather than at a size drawn before either
  // existed. Deterministic: no draw from `rng` (the building choice hashes its own).
  try {
    const settling = runSettlingRun(graph, tiles, seed);
    if (settling.days > 0) {
      console.log(`[WorldGen] Settlement economy: ${settling.days}-day settling run over ${settling.settlements} settlements in ${settling.ms} ms`);
    }
  } catch (err) {
    console.warn('[WorldGen] Settlement economy settling run failed; settlements start unsettled', err);
  }

  return { graph, individualIds, factionIds, guildIds, factionDefIds, locationIds, artifactIds, cultureIds, regionIds, historicalCultureIds, realmDefinitions, worldScenarioReport };
}
