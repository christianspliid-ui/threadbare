import type { SphereName, TerrainType } from '../types';

export interface HistoricalCultureTemplate {
  id: string;
  /** The empire's name as a player reads it: a plain proper name ("the Korrash Empire"), never a kenning. */
  name: string;
  /** The short name its old lands still carry on the map: "Korrash Wastes". */
  landName: string;
  foundationBias?: string;
  sphereAffinities?: SphereName[];
  biomePreference?: TerrainType;   // kept for backward compatibility
  preferredBiomes: TerrainType[];  // 3 core biomes for province generation
  toleratedBiomes: TerrainType[];  // up to 5 additional biomes for heartland
  ruinDescriptors: string[];
  legacyFlavor: string;
}

// ─── Tunable Constants (NFP #1) ──────────────────────────────────

export const HISTORICAL_CULTURE_COUNT = { min: 2, max: 4 };
export const HISTORICAL_TERRITORY_COVERAGE = 0.85;

// ─── Templates ───────────────────────────────────────────────────

export const HISTORICAL_CULTURE_TEMPLATES: HistoricalCultureTemplate[] = [
  {
    id: 'pale_builders',
    name: 'Old Halvar',
    landName: 'Halvar',
    foundationBias: 'order',
    sphereAffinities: ['matter', 'time'],
    preferredBiomes: ['plateau', 'grassland', 'hills'],
    toleratedBiomes: ['temperate_forest', 'steppe', 'badlands', 'farmland', 'river'],
    ruinDescriptors: ['white stone walls', 'geometric foundations', 'precise arches', 'dust-filled cisterns'],
    legacyFlavor: 'It ruled the plains from white stone cities and broke apart in a war of succession.',
  },
  {
    id: 'root_speakers',
    name: 'The Kingdom of Wenn',
    landName: 'Wenn',
    foundationBias: 'light',
    sphereAffinities: ['life', 'spirit'],
    biomePreference: 'dense_forest',
    preferredBiomes: ['dense_forest', 'temperate_forest', 'great_home_trees'],
    toleratedBiomes: ['forested_hills', 'swamp', 'marsh', 'boreal_forest', 'hills'],
    ruinDescriptors: ['tree-grown walls', 'living stone altars', 'vine-choked doorways', 'root-carved glyphs'],
    legacyFlavor: 'A forest kingdom. Its towns were abandoned within one generation.',
  },
  {
    id: 'ash_crowned',
    name: 'The Korrash Empire',
    landName: 'Korrash',
    foundationBias: 'darkness',
    sphereAffinities: ['entropy', 'force'],
    preferredBiomes: ['badlands', 'volcano', 'rocky_desert'],
    toleratedBiomes: ['dead_forest', 'broken_lands', 'steppe', 'hills', 'desert'],
    ruinDescriptors: ['scorched battlements', 'obsidian pillars', 'ash-filled halls', 'iron-bound gates'],
    legacyFlavor: 'It conquered its neighbours one by one and fell when the last of them rose together.',
  },
  {
    id: 'tide_callers',
    name: 'The Thalan League',
    landName: 'Thalan',
    foundationBias: 'chaos',
    sphereAffinities: ['energy', 'mind'],
    biomePreference: 'coast',
    preferredBiomes: ['coast', 'coastal_shallows', 'ocean'],
    toleratedBiomes: ['reef', 'marsh', 'grassland', 'hills', 'floodplain'],
    ruinDescriptors: ['salt-eaten towers', 'tidal channels', 'coral-crusted docks', 'wave-carved cellars'],
    legacyFlavor: 'A league of harbour cities. A run of storm years drowned most of them.',
  },
  {
    id: 'iron_reclaimers',
    name: 'The Kingdom of Durn',
    landName: 'Durn',
    foundationBias: 'order',
    sphereAffinities: ['force', 'matter'],
    biomePreference: 'mountains',
    preferredBiomes: ['mountains', 'hills', 'high_mountains'],
    toleratedBiomes: ['badlands', 'plateau', 'tundra', 'glacier', 'mountain_pass'],
    ruinDescriptors: ['deep mine shafts', 'iron-riveted gates', 'forge-scarred stone', 'collapsed tunnels'],
    legacyFlavor: 'A mountain kingdom that lived on iron. Its deepest mines were sealed from the outside.',
  },
  {
    id: 'dream_weavers',
    name: 'The Ilessan Empire',
    landName: 'Ilessa',
    foundationBias: 'light',
    sphereAffinities: ['mind', 'spirit'],
    preferredBiomes: ['plateau', 'hills', 'grassland'],
    toleratedBiomes: ['desert', 'temperate_forest', 'steppe', 'badlands', 'oasis'],
    ruinDescriptors: ['crystal spires', 'shimmering murals', 'echo chambers', 'meditation alcoves'],
    legacyFlavor: 'It was ruled by its priests. No one knows why its cities emptied.',
  },
  {
    id: 'bone_keepers',
    name: 'The Morrine Dynasty',
    landName: 'Morrin',
    foundationBias: 'darkness',
    sphereAffinities: ['entropy', 'life'],
    biomePreference: 'swamp',
    preferredBiomes: ['swamp', 'marsh', 'moor_bog'],
    toleratedBiomes: ['dense_forest', 'river', 'lake', 'jungle', 'floodplain'],
    ruinDescriptors: ['ossuary walls', 'bone-inlaid paths', 'preserved burial mounds', 'peat-stained crypts'],
    legacyFlavor: 'It buried its dead in the fens for nine hundred years. A plague ended the line.',
  },
  {
    id: 'star_readers',
    name: 'The Sarkand Khanate',
    landName: 'Sarkand',
    foundationBias: 'chaos',
    sphereAffinities: ['time', 'energy'],
    biomePreference: 'plateau',
    preferredBiomes: ['plateau', 'steppe', 'grassland'],
    toleratedBiomes: ['desert', 'hills', 'badlands', 'tundra', 'broken_lands'],
    ruinDescriptors: ['observatory domes', 'astral charts etched in stone', 'collapsed orreries', 'sky-aligned corridors'],
    legacyFlavor: 'Riders who kept star charts. They split into warring clans and scattered.',
  },
  {
    id: 'sand_kings',
    name: 'The Azhari Dynasty',
    landName: 'Azhar',
    foundationBias: 'darkness',
    sphereAffinities: ['force', 'time'],
    biomePreference: 'desert',
    preferredBiomes: ['desert', 'rocky_desert', 'sand_dunes'],
    toleratedBiomes: ['badlands', 'steppe', 'savanna', 'plateau', 'oasis'],
    ruinDescriptors: ['wind-scoured obelisks', 'buried step-pyramids', 'sand-choked colonnades', 'sun-bleached bastions'],
    legacyFlavor: 'Desert kings who built in stone. Their wells failed.',
  },
  {
    id: 'frost_wardens',
    name: 'Old Skaldmark',
    landName: 'Skald',
    foundationBias: 'order',
    sphereAffinities: ['matter', 'spirit'],
    biomePreference: 'tundra',
    preferredBiomes: ['tundra', 'glacier', 'snow_fields'],
    toleratedBiomes: ['arctic', 'high_mountains', 'boreal_forest', 'mountains', 'mountain_pass'],
    ruinDescriptors: ['ice-sheathed ramparts', 'frost-cracked longhalls', 'cairns lost under snow', 'wind-honed watchtowers'],
    legacyFlavor: 'A northern kingdom of forts and longhalls. A run of hard winters starved it.',
  },
  {
    id: 'green_below',
    name: 'The Kingdom of Oquan',
    landName: 'Oquan',
    foundationBias: 'chaos',
    sphereAffinities: ['life', 'entropy'],
    biomePreference: 'jungle',
    preferredBiomes: ['jungle', 'tropical_forest', 'swamp'],
    toleratedBiomes: ['dense_forest', 'marsh', 'floodplain', 'coast', 'reef'],
    ruinDescriptors: ['vine-swallowed ziggurats', 'root-split causeways', 'moss-blind idols', 'flooded step-wells'],
    legacyFlavor: 'A jungle kingdom of stepped temples. The forest has covered most of it.',
  },
  {
    id: 'salt_factors',
    name: 'The Verrin League',
    landName: 'Verrin',
    foundationBias: 'light',
    sphereAffinities: ['mind', 'energy'],
    biomePreference: 'floodplain',
    preferredBiomes: ['floodplain', 'river', 'lake'],
    toleratedBiomes: ['grassland', 'marsh', 'coast', 'hills', 'farmland'],
    ruinDescriptors: ['silted counting-houses', 'stone wharves gone dry', 'ledger-vaults picked clean', 'toll-bridge footings'],
    legacyFlavor: 'River merchants who taxed half the known roads. Their debts brought them down.',
  },
];
