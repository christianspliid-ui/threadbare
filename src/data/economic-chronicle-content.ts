/**
 * Economic Chronicle Content — templates for permanent chronicle entries
 * triggered by significant economic state changes.
 *
 * Each trigger type has multiple template variants for PRNG selection.
 * Placeholders: {settlement}, {oldType}, {newType}, {actor}, {target},
 * {goodsType}, {guildName}, {resource}, {tierLabel}, {flavor}, {ticksAgo}
 *
 * Fail-soft: resolvers substitute generic descriptors when names are missing.
 */

import {
  FACTION_PURSE_CHRONICLE_TEMPLATES,
  FACTION_PURSE_CHRONICLE_SIGNIFICANCE,
} from './faction-purse-chronicle-content';
import {
  CROWN_CHRONICLE_TEMPLATES,
  CROWN_CHRONICLE_SIGNIFICANCE,
} from './crown-chronicle-content';
import {
  UNREST_CHRONICLE_TEMPLATES,
  UNREST_CHRONICLE_SIGNIFICANCE,
} from './unrest-chronicle-content';
import {
  EMBARGO_CHRONICLE_TEMPLATES,
  EMBARGO_CHRONICLE_SIGNIFICANCE,
} from './embargo-chronicle-content';
import {
  SETTLEMENT_ECONOMY_CHRONICLE_TEMPLATES,
  SETTLEMENT_ECONOMY_CHRONICLE_SIGNIFICANCE,
} from './settlement-economy-chronicle-content';

// ─── Trigger Types ──────────────────────────────────────────────────────────

export type EconomicChronicleTrigger =
  | 'settlement_promotion'
  | 'settlement_demotion'
  | 'trade_route_established'
  | 'trade_route_died'
  | 'guild_founded'
  | 'monopoly_established'
  | 'monopoly_broken'
  | 'mercenary_hire'
  | 'assassination_commissioned'
  | 'agreement_broken'
  | 'wealth_tier_up'
  | 'wealth_tier_down'
  // Mortal economy — resource stock crossings (THR-615)
  | 'resource_scarcity'
  | 'resource_glut'
  // What a mortal holds yields (THR-1428)
  | 'holding_income'
  // The faction purse (THR-1931) — content in faction-purse-chronicle-content.ts
  | 'purse_broke'
  | 'purse_broke_bare'
  | 'army_unpaid_desertion'
  | 'purse_recovered'
  // The crown (THR-1932) — content in crown-chronicle-content.ts
  | 'crown_formed'
  | 'crown_lost'
  | 'oath_sworn'
  | 'oath_broken'
  | 'rebellion'
  // A liege pays its vassal's soldiers (THR-1974) — content in crown-chronicle-content.ts
  | 'wages_taken_up'
  | 'wages_stopped'
  // Hunger and unrest S2 (THR-1957) — content in unrest-chronicle-content.ts
  | 'town_on_the_edge'
  | 'town_defects'
  | 'town_rises'
  | 'town_empties'
  // Regional monopolies and embargo (THR-1955) — content in embargo-chronicle-content.ts
  | 'embargo_laid'
  | 'embargo_lifted'
  // The settlement economy (THR-1923) — content in settlement-economy-chronicle-content.ts
  | 'building_raised'
  | 'building_lost'
  | 'surplus_route_born'
  | 'surplus_route_ended'
  | 'settlement_starving'
  | 'seat_lost_shrinking';

// ─── Significance defaults per trigger ──────────────────────────────────────

export const ECONOMIC_CHRONICLE_SIGNIFICANCE: Record<EconomicChronicleTrigger, number> = {
  settlement_promotion: 0.9,
  settlement_demotion: 0.8,
  trade_route_established: 0.5,
  trade_route_died: 0.6,
  guild_founded: 0.7,
  monopoly_established: 0.9,
  monopoly_broken: 0.8,
  mercenary_hire: 0.6,
  assassination_commissioned: 0.8,
  agreement_broken: 0.7,
  wealth_tier_up: 0.5,
  wealth_tier_down: 0.6,
  resource_scarcity: 0.7,
  resource_glut: 0.5,
  // Quiet by design: a day's tolls is the world ticking over, not a turning point.
  holding_income: 0.3,
  ...FACTION_PURSE_CHRONICLE_SIGNIFICANCE,
  ...CROWN_CHRONICLE_SIGNIFICANCE,
  ...UNREST_CHRONICLE_SIGNIFICANCE,
  ...EMBARGO_CHRONICLE_SIGNIFICANCE,
  ...SETTLEMENT_ECONOMY_CHRONICLE_SIGNIFICANCE,
};

// ─── Chronicle Templates ────────────────────────────────────────────────────

/**
 * Stock crossings for a strategic good — stone, timber, ore, peat (THR-2070). A town
 * short of stone is not starving: its builders and smiths wait. No hunger or famine
 * word belongs here, and nothing rots.
 */
export const RESOURCE_WANT_CHRONICLE_TEMPLATES: Record<'resource_scarcity' | 'resource_glut', string[]> = {
  resource_scarcity: [
    'Builders at {settlement} wait for {resource} that does not come.',
    'The {resource} at {settlement} has run short. Work stands half-done, and the price of what is left climbs.',
    '{settlement} counts its {resource} now, and finds too little. Whatever it meant to build will have to wait.',
    'Word from {settlement}: the {resource} is scarce. The yards are quiet, and those who hold any name their price.',
  ],
  resource_glut: [
    'A glut of {resource} has swamped {settlement}. It sells for almost nothing, and those who traded in it are ruined.',
    '{settlement} has more {resource} than it can use. It piles in the yards while its worth collapses.',
    'The {resource} floods {settlement}\'s markets. Cheap plenty for the builder, quiet ruin for the seller.',
    'So much {resource} has come to {settlement} that no one will pay for it. The abundance is its own kind of trouble.',
  ],
};

/**
 * Stock crossings for a good whose class pool tells the wrong story (THR-2069). Salt is
 * strategic, but a town short of it does not wait on builders: its meat goes uncured.
 * Keyed by resource id; read before the class pool.
 */
export const RESOURCE_OWN_CHRONICLE_TEMPLATES: Readonly<Record<string, Record<'resource_scarcity' | 'resource_glut', string[]>>> = {
  salt: {
    resource_scarcity: [
      'Salt has run short at {settlement}. The butchers sell before the meat turns, and the winter stores stay thin.',
      'Word from {settlement}: salt is weighed out like silver now. What cannot be cured will not keep.',
      '{settlement} has too little salt for the curing sheds. The meat goes uncured, and the winter will be lean.',
    ],
    resource_glut: [
      'Salt piles up at {settlement} faster than the carters can take it. It sells for almost nothing.',
      '{settlement} has more salt than it can use. The pans give and give, and the price falls with every load.',
      'So much salt has come to {settlement} that no one will pay for it. The salters curse the plenty.',
    ],
  },
};

/**
 * Multiple template variants per trigger. The resolver picks one via PRNG.
 * Templates use {placeholder} syntax resolved from EconomicChronicleContext.
 */
export const ECONOMIC_CHRONICLE_TEMPLATES: Record<EconomicChronicleTrigger, string[]> = {

  settlement_promotion: [
    '{settlement} is a {newType} now. The people who called it a {oldType} have been asked to stop.',
    'So many people have moved to {settlement} that the {oldType} is counted as a {newType}.',
    '{settlement} has grown from a {oldType} into a {newType}. The rents have grown as well.',
    'New houses have gone up all over the {oldType} of {settlement}, and it is a {newType} now. The last arrivals are living in a barn.',
    '{settlement} has outgrown its walls. It was a {oldType}, and it is a {newType}.',
    '{settlement} used to be a {oldType}. It is a {newType} now, with a market that opens every day.',
  ],

  settlement_demotion: [
    '{settlement} was a {oldType}. So many people have left that it is only a {newType} now.',
    'Half of the houses in {settlement} stand empty, and the {oldType} is counted as a {newType}.',
    '{settlement} has shrunk from a {oldType} to a {newType}. The people who stayed are taking the doors off the empty houses for firewood.',
    'Families are leaving {settlement} with what fits on a cart. It is no more than a {newType} now.',
    'The market at {settlement} has closed most of its stalls. What was a {oldType} is a {newType}.',
    '{settlement} can no longer feed a {oldType}. Those who are left live in a {newType}.',
  ],

  trade_route_established: [
    'Carts have begun to run between {actor} and {target}, loaded with {goodsType}.',
    '{actor} and {target} have opened a trade road. The first load was {goodsType}.',
    'A merchant has made money taking {goodsType} from {actor} to {target}, and five others are copying the idea.',
    '{actor} and {target} now trade in {goodsType}. The innkeepers on the way are pleased.',
    'There is a track beaten flat between {actor} and {target}. It was made by carts of {goodsType}.',
    '{target} has begun to buy its {goodsType} from {actor}.',
  ],

  trade_route_died: [
    'No carts run between {actor} and {target} any more.',
    'The last carter who worked the road from {actor} to {target} has sold the mules.',
    '{actor} and {target} no longer trade. Grass is growing in the ruts.',
    'Merchants have stopped using the road between {actor} and {target}. The inns on the way are for sale.',
    '{target} waits for goods from {actor} that nobody is sending.',
    'The trade between {actor} and {target} has stopped, and each blames the other.',
  ],

  guild_founded: [
    'The {guildName} establishes itself in {settlement}, raising their hall where {flavor}.',
    'A new power takes root in {settlement}: the {guildName} opens its doors, and {flavor}.',
    'The {guildName} of {settlement} is born. {flavor} — and the balance of power shifts accordingly.',
    'In {settlement}, the {guildName} hangs their charter. {flavor}, and a new order begins.',
    'The {guildName} claims its place in {settlement}. Where {flavor}, a guild hall now stands.',
    'With the founding of the {guildName}, {settlement} gains a new centre of gravity. {flavor}.',
  ],

  // THR-1955 — regional: a holder holds *most* of a good around a town, never all of it.
  // {settlement} is the region's anchor town; {resource} the good's name, lower case.
  monopoly_established: [
    '{actor} now holds most of the {resource} around {settlement}. Those who need it must pay its price.',
    'The {resource} trade around {settlement} answers to {actor} now. Rivals sell what little is left.',
    '{actor} has gathered most of the {resource} around {settlement} into its hands. Prices climb.',
    'Most of the {resource} around {settlement} flows through {actor} now, and it sets the price.',
    'Around {settlement}, the {resource} belongs mostly to {actor}. Buyers grumble and pay.',
    '{actor} holds the {resource} of the country around {settlement}. The other sellers are few and small.',
  ],

  monopoly_broken: [
    'The hold of {actor} on the {resource} around {settlement} is broken. Prices begin to fall.',
    '{actor} no longer holds most of the {resource} around {settlement}. Other sellers return.',
    'The {resource} around {settlement} slips out of the hands of {actor}. The markets breathe again.',
    'Competition returns around {settlement}. {actor} has lost its grip on the {resource}.',
    'The {resource} around {settlement} has more than one master again. The price of {actor} no longer holds.',
    'Prices fall around {settlement} as the {resource} trade escapes {actor}.',
  ],

  mercenary_hire: [
    '{actor} has hired mercenaries, and says that they are for protection.',
    'Armed strangers have come to {settlement} on the pay of {actor}. They call themselves guards.',
    '{actor} has paid for a band of mercenaries. They have taken all the beds at the inn.',
    '{actor} has hired soldiers. The neighbors have begun to count them.',
    'Hired soldiers stand at every door that {actor} owns.',
    '{actor} pays a band of mercenaries by the month. They will stay as long as the money does.',
  ],

  assassination_commissioned: [
    'Somebody in {settlement} has paid to have {target} killed.',
    'A killer in {settlement} has been given the name of {target}, and half of the money.',
    '{actor} has met a killer in {settlement} and paid in advance.',
    'Somebody at {settlement} wants {target} dead, and has found a person who does that.',
    'A stranger in {settlement} has been asking where {target} sleeps.',
    'There is a price on {target} in {settlement}. It is a good price.',
  ],

  agreement_broken: [
    '{actor} has broken the agreement with {target}.',
    '{actor} promised {target} something, and has not done it. {target} is telling everybody.',
    'The agreement between {actor} and {target} is finished. {actor} walked out of it.',
    '{actor} has gone back on a promise to {target}. Others who have a promise from {actor} are reading it again.',
    '{target} held to the agreement. {actor} did not.',
    '{actor} has torn up the agreement with {target}, and kept what it had already brought in.',
  ],

  wealth_tier_up: [
    '{actor} has risen to {tierLabel}. {flavor}',
    'Fortune favors {actor} — they have ascended to {tierLabel}. {flavor}',
    'The ledgers tell the story: {actor} has climbed to {tierLabel}. {flavor}',
    '{actor}\'s wealth grows. They stand now among the {tierLabel}. {flavor}',
    'Coin accumulates. {actor} has reached {tierLabel}. {flavor}',
    'The rise of {actor} continues — {tierLabel} now. {flavor}',
  ],

  wealth_tier_down: [
    '{actor} has fallen to {tierLabel}. {flavor}',
    'Misfortune dogs {actor} — they have sunk to {tierLabel}. {flavor}',
    'The ledgers do not lie: {actor} has fallen to {tierLabel}. {flavor}',
    '{actor}\'s fortunes crumble. They count themselves among the {tierLabel} now. {flavor}',
    'The decline is measured in coin. {actor} is {tierLabel} now. {flavor}',
    '{actor} has less than they did. The new station: {tierLabel}. {flavor}',
  ],

  // Mortal economy — resource stock crossings (THR-615). Baseline register.
  // These are the food lines, for staples; strategic goods draw
  // RESOURCE_WANT_CHRONICLE_TEMPLATES instead (THR-2070).
  resource_scarcity: [
    'Famine has come to {settlement}. The {resource} has run short, and the people go hungry.',
    'The {resource} at {settlement} has failed. Prices climb, tempers fray, and the poor go without.',
    '{settlement} counts its {resource} now, and finds too little. A hard season is coming.',
    'Word from {settlement}: the {resource} is scarce. Those who can hoard it do, and the rest make do.',
  ],
  resource_glut: [
    'A glut of {resource} has swamped {settlement}. It sells for almost nothing, and those who traded in it are ruined.',
    '{settlement} has more {resource} than it can use. The surplus rots in the yards while its worth collapses.',
    'The {resource} floods {settlement}\'s markets. Cheap plenty for the buyer, quiet ruin for the seller.',
    'So much {resource} has come to {settlement} that no one will pay for it. The abundance is its own kind of trouble.',
  ],

  // What a mortal holds yields (THR-1428). Rate-limited per holder by
  // `HOLDING_INCOME_CHRONICLE_INTERVAL_TICKS`, because a daily toll retold every day
  // is not a chronicle, it is an accounts ledger. Numbers never appear here; the wealth
  // *tier word* does, and only when it moves. A `controls`-edge Location is *controlled*
  // and an `owns`-edge holding is a *freehold* — the UL keeps those apart.
  holding_income: [
    'The tolls of {target} fill {actor}\'s purse, as they have each day since the road changed hands.',
    '{target} pays its tithe to {actor}. Whatever the town thinks of the arrangement, it pays.',
    'What {actor} holds is paying for itself. {target} sends its due, and the ledger closes even.',
    'The freehold at {target} yields to {actor} again — quiet money, the kind that accumulates without anyone remarking on it.',
    '{actor} collects from {target}. Holding a thing and being paid by it turn out to be the same act.',
  ],
  purse_broke: [...FACTION_PURSE_CHRONICLE_TEMPLATES.purse_broke],
  purse_broke_bare: [...FACTION_PURSE_CHRONICLE_TEMPLATES.purse_broke_bare],
  army_unpaid_desertion: [...FACTION_PURSE_CHRONICLE_TEMPLATES.army_unpaid_desertion],
  purse_recovered: [...FACTION_PURSE_CHRONICLE_TEMPLATES.purse_recovered],
  crown_formed: [...CROWN_CHRONICLE_TEMPLATES.crown_formed],
  crown_lost: [...CROWN_CHRONICLE_TEMPLATES.crown_lost],
  oath_sworn: [...CROWN_CHRONICLE_TEMPLATES.oath_sworn],
  oath_broken: [...CROWN_CHRONICLE_TEMPLATES.oath_broken],
  rebellion: [...CROWN_CHRONICLE_TEMPLATES.rebellion],
  wages_taken_up: [...CROWN_CHRONICLE_TEMPLATES.wages_taken_up],
  wages_stopped: [...CROWN_CHRONICLE_TEMPLATES.wages_stopped],
  town_on_the_edge: [...UNREST_CHRONICLE_TEMPLATES.town_on_the_edge],
  town_defects: [...UNREST_CHRONICLE_TEMPLATES.town_defects],
  town_rises: [...UNREST_CHRONICLE_TEMPLATES.town_rises],
  town_empties: [...UNREST_CHRONICLE_TEMPLATES.town_empties],
  embargo_laid: [...EMBARGO_CHRONICLE_TEMPLATES.embargo_laid],
  embargo_lifted: [...EMBARGO_CHRONICLE_TEMPLATES.embargo_lifted],
  building_raised: [...SETTLEMENT_ECONOMY_CHRONICLE_TEMPLATES.building_raised],
  building_lost: [...SETTLEMENT_ECONOMY_CHRONICLE_TEMPLATES.building_lost],
  surplus_route_born: [...SETTLEMENT_ECONOMY_CHRONICLE_TEMPLATES.surplus_route_born],
  surplus_route_ended: [...SETTLEMENT_ECONOMY_CHRONICLE_TEMPLATES.surplus_route_ended],
  settlement_starving: [...SETTLEMENT_ECONOMY_CHRONICLE_TEMPLATES.settlement_starving],
  seat_lost_shrinking: [...SETTLEMENT_ECONOMY_CHRONICLE_TEMPLATES.seat_lost_shrinking],
};

// ─── Wealth Tier Flavor ─────────────────────────────────────────────────────

/**
 * Tier-appropriate flavor text appended to wealth change chronicles.
 * Multiple variants per tier for PRNG selection.
 */
export const WEALTH_TIER_FLAVOR: Record<string, string[]> = {
  Magnate: [
    'Their vaults overflow, and the powerful come calling.',
    'Kings and merchants alike seek their counsel — and their coin.',
    'Wealth beyond measure, and the influence to match.',
  ],
  Wealthy: [
    'Comfort surrounds them, and opportunity beckons at every turn.',
    'They eat well, dress well, and sleep without worry.',
    'The good life has found them, though keeping it is another matter.',
  ],
  Comfortable: [
    'Enough to plan ahead. Enough to breathe easy, most days.',
    'Not rich, but secure — a rarer thing than most realize.',
    'The ledger balances. For now, that is enough.',
  ],
  'Getting by': [
    'Every coin is counted twice before it is spent.',
    'They make do. They always have. But the margin grows thinner.',
    'Survival, not prosperity, is the measure of each day.',
  ],
  Destitute: [
    'The cupboard is bare, and the future holds nothing certain.',
    'They own nothing but what they carry and what they owe.',
    'Rock bottom — or close enough to feel the stone beneath their knees.',
  ],
};

// ─── Guild Founding Flavor ──────────────────────────────────────────────────

/**
 * Flavor fragments for guild founding chronicles, keyed by guild type.
 */
export const GUILD_FOUNDING_FLAVOR: Record<string, string[]> = {
  miners: [
    'the sound of picks echoes beneath the stone',
    'dust and determination fill their ranks',
    'they know every vein and every shadow below',
  ],
  artisans: [
    'every surface bears the mark of careful hands',
    'the smell of lacquer and sawdust hangs in the air',
    'they shape raw material into something greater',
  ],
  traders: [
    'the hall buzzes with negotiation and rumor',
    'coin changes hands faster than conversation',
    'they know the price of everything and the value of most',
  ],
  bankers: [
    'the counting house keeps its own quiet counsel',
    'ledgers outnumber people behind these walls',
    'trust is measured in interest rates and collateral',
  ],
  merchants: [
    'the guild sits at the crossroads of commerce',
    'their networks stretch further than any road',
    'they traffic in goods, gossip, and goodwill alike',
  ],
};
