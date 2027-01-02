/**
 * Edge Schema Registry — runtime schema for graph edge types.
 *
 * Defines source/target node type constraints, directionality, cardinality,
 * required properties, and human-readable descriptions for every EdgeType.
 *
 * Used by:
 * - dev-mode validated addEdge (warns on constraint violations)
 * - validateAgentIntegrity (checks edge source/target types)
 * - documentation (single source of truth for edge semantics)
 */

import type { EdgeType, NodeType } from './graph';

// ─── Constants ────────────────────────────────────────────────────

/** Enable/disable dev-mode schema validation in addEdge */
export const GRAPH_SCHEMA_VALIDATION_ENABLED = true;

/** If true, throw on unknown edge types; if false, warn only */
export const GRAPH_SCHEMA_THROW_ON_UNKNOWN = false;

// ─── Types ────────────────────────────────────────────────────────

export interface EdgeSchema {
  type: EdgeType;
  /** Node type(s) allowed as edge source */
  sourceNodeType: NodeType | NodeType[];
  /** Node type(s) allowed as edge target */
  targetNodeType: NodeType | NodeType[];
  /** Directed = source→target has semantic meaning; bidirectional = both directions equivalent */
  direction: 'directed' | 'bidirectional';
  /** Cardinality constraint (documentation, not enforced at runtime) */
  cardinality: 'one-to-one' | 'one-to-many' | 'many-to-one' | 'many-to-many';
  /** Properties that must be present on the edge */
  requiredProperties: string[];
  /** Human-readable description of the edge's purpose and direction */
  description: string;
}

// ─── Schema Registry ──────────────────────────────────────────────

export const EDGE_SCHEMA: Record<EdgeType, EdgeSchema> = {
  // ── Structural ──────────────────────────────────────────────
  contains: {
    type: 'contains',
    sourceNodeType: ['region', 'location'],
    targetNodeType: ['location', 'sublocation'],
    direction: 'directed',
    cardinality: 'one-to-many',
    requiredProperties: [],
    description: 'Spatial containment. Region→locations, location→sub-locations. NOT for actors — use located_at.',
  },
  adjacent: {
    type: 'adjacent',
    sourceNodeType: ['location', 'region'],
    targetNodeType: ['location', 'region'],
    direction: 'bidirectional',
    cardinality: 'many-to-many',
    requiredProperties: [],
    description: 'Hex/region adjacency for pathfinding and spatial queries.',
  },

  // ── Trait ───────────────────────────────────────────────────
  has_trait: {
    type: 'has_trait',
    // THR-1521 — artifacts of either tier are bearers. A holding face (`type: 'artifact'`,
    // `attachmentCategory: 'holding'`, minted by `holdings.ts`) is type-legal here but
    // never a bearer: the schema is per node *type*, so that carve-out lives in the one
    // writer, `artifactTraits.assignArtifactTrait`, not in this row.
    sourceNodeType: ['actor', 'location', 'sublocation', 'artifact', 'artifact_legendary'],
    targetNodeType: 'trait',
    direction: 'directed',
    cardinality: 'many-to-many',
    requiredProperties: [],
    description: 'Actor, location, sublocation, or artifact has a trait (artifacts since THR-1521 — `trait.artifact.*` definitions only, written by `artifactTraits.ts`; a holding face is refused there). Edge properties: level, tick, decay, appliedAt, ticksRemaining, durationTicks, intensity, sourceEncounterId. ticksRemaining is the live countdown decayConditions decrements (absent = never expires); durationTicks is the authored total kept as provenance (THR-761).',
  },

  // ── Companions (THR-1096) ──────────────────────────────────
  accompanies: {
    type: 'accompanies',
    sourceNodeType: 'actor',
    targetNodeType: 'companion',
    direction: 'directed',
    // One-to-many from the bearer's side; a companion has exactly one bearer,
    // enforced at mint by `mintCompanion` rather than by the schema.
    cardinality: 'one-to-many',
    requiredProperties: ['sinceTick', 'source'],
    description: 'Bearer (actor) is accompanied by a companion. Edge properties: sinceTick, source, and — for contracted companions only — ticksRemaining/totalTicks, which expireCompanions counts down (absent = stays until a story removes them).',
  },

  walks_as: {
    type: 'walks_as',
    sourceNodeType: 'companion',
    targetNodeType: 'actor',
    direction: 'directed',
    cardinality: 'one-to-one',
    requiredProperties: ['sinceTick'],
    description: 'A companion who came out of a held mortal\'s scenes is this place person (walksWithHer.ts). While the edge stands the person is away from her place and is not cast there; it goes when the companion node goes.',
  },
  stands_with: {
    type: 'stands_with',
    sourceNodeType: 'actor',
    targetNodeType: 'actor',
    direction: 'directed',
    cardinality: 'one-to-one',
    requiredProperties: ['sinceTick'],
    description: 'The god\'s presence stands with this held mortal and goes where she goes, so her stories fall inside the circle (godsCircle.ts). It goes when the player walks the presence elsewhere or she is no longer held.',
  },
  met_in_scene: {
    type: 'met_in_scene',
    sourceNodeType: 'actor',
    targetNodeType: 'actor',
    direction: 'directed',
    cardinality: 'many-to-many',
    requiredProperties: ['scenes', 'sinceTick', 'lastTick'],
    description: 'A held mortal has stood in scenes with this place person (walksWithHer.ts). Edge properties: scenes (count), sinceTick, lastTick. It starts no dealings and carries no sentiment: it only counts.',
  },

  // ── Possession ─────────────────────────────────────────────
  possesses: {
    type: 'possesses',
    sourceNodeType: 'actor',
    targetNodeType: 'artifact',
    direction: 'directed',
    cardinality: 'many-to-many',
    requiredProperties: [],
    description: 'Actor possesses a common artifact.',
  },
  bonded_to: {
    type: 'bonded_to',
    sourceNodeType: 'actor',
    targetNodeType: 'artifact_legendary',
    direction: 'directed',
    cardinality: 'one-to-one',
    requiredProperties: [],
    description: 'Actor is bonded to a legendary artifact (exclusive bond).',
  },
  controls: {
    type: 'controls',
    sourceNodeType: 'actor',
    targetNodeType: ['location'],
    direction: 'directed',
    cardinality: 'many-to-many',
    requiredProperties: [],
    description: 'Faction/actor controls a location (jurisdiction). A resource is a stock on a Location, never a node (THR-1394).',
  },
  owns: {
    type: 'owns',
    sourceNodeType: 'actor',
    targetNodeType: ['location'],
    direction: 'directed',
    cardinality: 'many-to-many',
    requiredProperties: ['acquiredTick', 'via'],
    description: 'Actor owns a location or resource as a holding — the thing is theirs, not merely under their jurisdiction (THR-1297). Deliberately NOT a reuse of `controls`: ~13 faction-territory consumers (army supply, sieges, threat, route events, economic power, prose, retinue) read every incoming `controls` edge as political control of territory, and five of them take `[0]?.source`, so widening `controls` would have made those reads nondeterministic (NFP #3) and let a power vacuum delete an agent\'s holdings. `holds_place_of_power` is the repo\'s own precedent for a narrow ownership edge coexisting with `controls`. Written ONLY by src/engine/holdings.ts. Properties: acquiredTick, via (grant|transfer|conquest|creation|migration).',
  },

  // ── Social ─────────────────────────────────────────────────
  relates_to: {
    type: 'relates_to',
    sourceNodeType: 'actor',
    targetNodeType: 'actor',
    direction: 'directed',
    cardinality: 'many-to-many',
    requiredProperties: [],
    description: 'Inter-actor relationship bond. Edge properties: sentiment, trust, strength, basis.',
  },
  sworn_to: {
    type: 'sworn_to',
    sourceNodeType: 'actor',
    targetNodeType: 'actor',
    direction: 'directed',
    cardinality: 'many-to-one',
    requiredProperties: ['kind', 'taxShare', 'loyalty', 'swornTick'],
    description: 'Fealty (THR-1932): a vassal faction owes fealty and a share of its day income '
      + 'to a liege realm. Source = the vassal (actorType faction); target = the liege '
      + '(actorType faction, factionClass realm). A vassal holds at most one; one layer only '
      + '(a liege never swears, a vassal never courts). A realm with CROWN_MIN_OATHS incoming '
      + 'is a Crown (derived, never stored). Written ONLY by src/engine/crown.ts: created by '
      + 'executeSeekFealty, loyalty edited and removed by the daily `crown` phase. Properties: '
      + 'kind (persuaded|bought|coerced), taxShare, loyalty (0–1, the reputation ladder), '
      + 'swornTick, giftPaid, lastLoyaltyDay, loyaltyTrend (THR-2170: the smoothed daily change the trend word reads), recentLosses, taxPaidTotal.',
  },
  hostile_to: {
    type: 'hostile_to',
    sourceNodeType: 'actor',
    targetNodeType: 'actor',
    direction: 'directed',
    cardinality: 'many-to-many',
    requiredProperties: [],
    description: 'Faction/actor is hostile toward an excommunicated or rival actor. Created by excommunicate action.',
  },
  member_of: {
    type: 'member_of',
    sourceNodeType: 'actor',
    targetNodeType: 'actor',
    direction: 'directed',
    cardinality: 'many-to-many',
    requiredProperties: ['role', 'rank', 'joinedTick'],
    description: 'Individual/group is member of a faction OR of a group-family node (company, network). Source = member, target = faction-or-group. Read the target kind through engine/groupShape.ts (THR-1297) — code that treats every outgoing member_of target as the faction must filter with getFactionMembershipEdges first.',
  },
  belongs_to: {
    type: 'belongs_to',
    // THR-1177: `region` added. This is the one family with measured runtime violations
    // — 18 of 315 in a seed-42/medium/120-tick world, every one of them region→culture
    // from `historicalCulture.ts:206-213`, which is deliberate and documented. The
    // defect was schema drift, not the writer: enforcing the old row would have refused
    // valid worldgen edges on day one.
    sourceNodeType: ['actor', 'location', 'region'],
    targetNodeType: 'actor',
    direction: 'directed',
    cardinality: 'many-to-many',
    requiredProperties: [],
    description: 'Actor/location/region belongs to a culture. Edge properties: culturalStrength, cultureLayer.',
  },
  thread: {
    type: 'thread',
    sourceNodeType: 'actor',
    targetNodeType: ['actor', 'location', 'artifact', 'artifact_legendary'],
    direction: 'directed',
    cardinality: 'one-to-many',
    requiredProperties: [],
    description: 'Divine thread from ascendant to any invested node. Source = ascendant, target = mortal agent, location, faction, army, or artifact. The god reaches down and invests divine attention.',
  },
  aspect_of: {
    type: 'aspect_of',
    sourceNodeType: 'actor',
    targetNodeType: 'actor',
    direction: 'directed',
    cardinality: 'one-to-many',
    requiredProperties: ['attainedTick', 'originEncounterId', 'sourceTier', 'survivesDeath'],
    description: 'Apex milestone from ascendant to mortal (THR-479). The mortal has become a partial aspect of the god — beyond the five Influence tiers, not a sixth rung. Permanent and never garbage-collected; survives the mortal\'s death as a mythic echo (mythicEcho=true). Properties: attainedTick, originEncounterId, sourceTier, survivesDeath, mythicEcho?, echoedTick?.',
  },
  mentors: {
    type: 'mentors',
    sourceNodeType: 'actor',
    targetNodeType: 'actor',
    direction: 'directed',
    cardinality: 'many-to-many',
    requiredProperties: ['domain', 'progress', 'phase', 'startedTick', 'lessonsCompleted', 'bondQuality'],
    description: 'Mentor → apprentice training relationship (THR-75). One active mentor↔apprentice pairing at a time per agent, but graduated/estranged historical edges persist. Properties: domain (ReachDomain), progress (0-1), phase (offered|training|graduated|estranged), startedTick, lessonsCompleted, bondQuality (-1..1), undertakingId, severedByDivineWill.',
  },

  // ── Enchantment (RESERVED — not yet implemented) ───────────
  enchanted: {
    type: 'enchanted',
    sourceNodeType: 'actor',
    targetNodeType: ['actor', 'location', 'artifact', 'artifact_legendary'],
    direction: 'directed',
    cardinality: 'many-to-many',
    requiredProperties: [],
    description: 'RESERVED: Caster → target enchantment. Not yet implemented.',
  },
  warded: {
    type: 'warded',
    sourceNodeType: 'location',
    targetNodeType: 'location',
    direction: 'directed',
    cardinality: 'many-to-many',
    requiredProperties: [],
    description: 'RESERVED: Ritual site → location ward. Not yet implemented.',
  },
  cursed: {
    type: 'cursed',
    sourceNodeType: 'actor',
    targetNodeType: ['actor', 'location', 'artifact', 'artifact_legendary'],
    direction: 'directed',
    cardinality: 'many-to-many',
    requiredProperties: [],
    description: 'RESERVED: Source → target curse. Not yet implemented.',
  },
  blessed: {
    type: 'blessed',
    sourceNodeType: 'actor',
    targetNodeType: ['actor', 'location', 'artifact', 'artifact_legendary'],
    direction: 'directed',
    cardinality: 'many-to-many',
    requiredProperties: [],
    description: 'A god\'s lasting favour on a thing, told apart by `kind`: `holding_yield` on a held place (`godsStake.ts`), `imbued_anchor` on an artifact the god has imbued, which then sees and reaches for it (`anchors.ts`; `sinceTick` decides which count).',
  },

  // ── Location ───────────────────────────────────────────────
  located_at: {
    type: 'located_at',
    sourceNodeType: 'actor',
    // THR-1177: `sublocation` added. The three-tier position model (hex → location →
    // sublocation) makes a sublocation target contract-legal, but the row declared
    // location-only. It produced zero violations in the 120-tick measurement because
    // the canonical writer (`sublocation.ts`) mints sublocations as `location` nodes —
    // the latent half is `strategicGraphOps.createSublocation`, which mints
    // `type: 'sublocation'` and simply did not fire in that run. Left unwidened, the
    // chokepoint below would refuse a legal position edge the first time it did.
    targetNodeType: ['location', 'sublocation'],
    direction: 'directed',
    cardinality: 'many-to-many',
    requiredProperties: [],
    description: 'Actor is physically at this location or sublocation. Source = actor, target = the most specific node they occupy.',
  },
  lies_at: {
    type: 'lies_at',
    sourceNodeType: ['artifact', 'artifact_legendary'],
    targetNodeType: ['location', 'sublocation'],
    direction: 'directed',
    cardinality: 'many-to-one',
    requiredProperties: ['sinceTick'],
    description: 'An artifact no one bears lies at this place (THR-2030; first writer: the seeded echo relic, `seedEchoes.ts`). Deliberately NOT a widening of `located_at`: ~39 readers take incoming `located_at` as the place\'s residents, and about 15 of them count or act on every source with no type filter (crowd bonus, threat, co-resident counts, sublocation dissolve-on-visit, the god\'s-mortal check), so an artifact there would read as a person. `contains` is no better: pathfinding walks it as a route. Invariant: an artifact with a bearer (`possesses` / `bonded_to`) has no `lies_at`; whatever takes it up removes the edge. An artifact lies in one place. Properties: sinceTick.',
  },
  avatar_of: {
    type: 'avatar_of',
    sourceNodeType: 'actor',
    targetNodeType: 'actor',
    direction: 'directed',
    cardinality: 'many-to-one',
    requiredProperties: [],
    description: 'Avatar → ascendant link. Source = avatar, target = ascendant.',
  },

  // ── Action ─────────────────────────────────────────────────
  performing: {
    type: 'performing',
    sourceNodeType: 'actor',
    targetNodeType: 'action_template',
    direction: 'directed',
    cardinality: 'one-to-one',
    requiredProperties: [],
    description: 'Actor is currently performing this action.',
  },

  // ── Cosmology ──────────────────────────────────────────────
  aligned_with: {
    type: 'aligned_with',
    sourceNodeType: ['actor', 'location'],
    targetNodeType: 'cosmology',
    direction: 'directed',
    cardinality: 'many-to-many',
    requiredProperties: [],
    description: 'Actor or location is aligned with a cosmological sphere.',
  },
  sphere_influence: {
    type: 'sphere_influence',
    sourceNodeType: ['actor', 'location'],
    targetNodeType: 'cosmology',
    direction: 'directed',
    cardinality: 'many-to-many',
    requiredProperties: [],
    description: 'Sphere influence tracking on location/actor (weight/dominance).',
  },

  // ── Ambition ───────────────────────────────────────────────
  pursues: {
    type: 'pursues',
    sourceNodeType: 'actor',
    targetNodeType: 'ambition',
    direction: 'directed',
    cardinality: 'many-to-many',
    requiredProperties: [],
    description: 'Actor is pursuing this ambition. Edge properties: priority, status, milestones.',
  },

  // ── Infrastructure ─────────────────────────────────────────
  road: {
    type: 'road',
    sourceNodeType: 'location',
    targetNodeType: 'location',
    direction: 'directed',
    cardinality: 'many-to-many',
    requiredProperties: [],
    description: 'Road/trail between locations. Edge properties: roadType, routeKind, hexPath, totalCost, pathLength.',
  },

  // ── Encounter ──────────────────────────────────────────────
  encounter_at: {
    type: 'encounter_at',
    sourceNodeType: 'action_template',
    targetNodeType: 'location',
    direction: 'directed',
    cardinality: 'many-to-many',
    requiredProperties: [],
    description: 'Encounter template is available at this location.',
  },

  // ── Encounter Template Graph (THR-327, design plan §3.8) ──
  gates_to: {
    type: 'gates_to',
    sourceNodeType: 'encounter_template',
    targetNodeType: 'encounter_template',
    direction: 'directed',
    cardinality: 'many-to-many',
    requiredProperties: [],
    description: 'Completing source encounter_template hard-unlocks target. Target is gated until source is done.',
  },
  spawns_from: {
    type: 'spawns_from',
    sourceNodeType: 'encounter_template',
    targetNodeType: ['location', 'actor'],
    direction: 'directed',
    cardinality: 'many-to-many',
    requiredProperties: [],
    description: 'Encounter template is sourced from this location or actor. Used in candidate generation to match context.',
  },
  enables: {
    type: 'enables',
    sourceNodeType: 'encounter_template',
    targetNodeType: 'encounter_template',
    direction: 'directed',
    cardinality: 'many-to-many',
    requiredProperties: [],
    description: 'Completing source encounter_template is a soft prerequisite for target (boosts eligibility score, does not hard-gate).',
  },

  // ── Encounter History (TB-077) ─────────────────────────────
  participated_in: {
    type: 'participated_in',
    sourceNodeType: 'actor',
    targetNodeType: 'event',
    direction: 'directed',
    cardinality: 'many-to-many',
    requiredProperties: ['role', 'outcome', 'tick'],
    description: 'Actor participated in an encounter or undertaking outcome event. Properties: role (primary/target), outcome, tick; viaFactionId when a faction victim\'s harm is routed to its leader (THR-1383); viaBondOf when a slain individual\'s harm is routed to one of their living bonds (THR-1536).',
  },
  occurred_at: {
    type: 'occurred_at',
    sourceNodeType: 'event',
    targetNodeType: 'location',
    direction: 'directed',
    cardinality: 'many-to-one',
    requiredProperties: ['tick'],
    description: 'Encounter event occurred at this location. Properties: tick, sublocationId (optional).',
  },

  // ── Causation (THR-116, THR-143) ────────────────────────────
  // caused_by edges connect encounter event nodes (evt_${actorId}_${tick}_${stepIndex}).
  // Emitted in unifiedActionResolution.ts when a seed-spawned action resolves its first step.
  // Family-only fires do NOT produce caused_by edges (v1 scope).
  caused_by: {
    type: 'caused_by',
    sourceNodeType: 'event',
    targetNodeType: 'event',
    direction: 'directed',
    cardinality: 'many-to-one',
    requiredProperties: ['seedId', 'seedLabel', 'firedTick'],
    description: 'Seeded encounter action was caused by a prior encounter event. Properties: seedId, seedLabel, firedTick.',
  },

  // ── Economic ───────────────────────────────────────────────
  trades_with: {
    type: 'trades_with',
    // Location-anchored, not actor-anchored (THR-830). The row said `actor` on both
    // ends from the start and no shipped producer ever agreed: `createTradeRoute`
    // (`strategicGraphOps.ts`) takes two location ids, and a 120-tick seeded run lands
    // its routes location -> location, 100% of them, warning twice per route the whole
    // time. Every actor -> actor site in the tree is a test fixture.
    //
    // Narrowed rather than widened to the `['actor','location']` union deliberately.
    // The union would have silenced the warning while proving nothing, and it would
    // additionally have *unblocked* `action.gold.establish-trade`, whose op writes
    // `$actor -> $target` and whose `$target` is always the location
    // (`unifiedCandidates.ts` — "target is always the location"). That op therefore
    // writes a third shape, `actor -> location`, which neither candidate row permits;
    // it is refused at the THR-1177 chokepoint today and stays refused here, which is
    // correct. It is a separate content defect, tracked as THR-1188.
    sourceNodeType: 'location',
    targetNodeType: 'location',
    direction: 'bidirectional',
    cardinality: 'many-to-many',
    requiredProperties: [],
    description: 'Trade route between two locations. Edge properties: volume, goodsType, manifest (cargo — THR-616), controlledBy, threatened.',
  },
  // ── Construction ──────────────────────────────────────────
  constructed_by: {
    type: 'constructed_by',
    sourceNodeType: ['location', 'sublocation'],
    targetNodeType: 'actor',
    direction: 'directed',
    cardinality: 'many-to-many',
    requiredProperties: [],
    description: 'Structure or sublocation was built by this actor. Source is the thing built; target is the builder. Edge properties: structureType (worldgen), tick (runtime builds — read by mandate `edge_count` `sinceMandateStart`, THR-1618).',
  },

  // ── Military (TB-073) ──
  commanded_by: {
    type: 'commanded_by',
    sourceNodeType: 'actor',
    targetNodeType: 'actor',
    direction: 'directed',
    cardinality: 'many-to-one',
    requiredProperties: [],
    description: 'Commanded entity (army, company, network) → its commander. Direction is entity→commander; co-location is NOT implied — companies derive position from the leader, armies and networks may stand elsewhere (the remote-anchor rule reaches through them). Properties: assignedTick, and since THR-1438 `via` (formation | promotion | claim | mutiny | coup) on every edge a command *change* writes — `setCommander` is that one writer.',
  },
  participates_in: {
    type: 'participates_in',
    sourceNodeType: 'actor',
    targetNodeType: 'actor',
    direction: 'directed',
    cardinality: 'many-to-many',
    requiredProperties: [],
    description: 'Army or agent participates in a battle node.',
  },

  // ── Social Leverage (THR-30) ──────────────────────────────────────
  knows_secret_of: {
    type: 'knows_secret_of',
    sourceNodeType: 'actor',
    targetNodeType: 'actor',
    direction: 'directed',
    cardinality: 'many-to-many',
    requiredProperties: ['secretType', 'magnitude', 'discoveredTick', 'source', 'revealed'],
    description: 'Discoverer holds a secret about the subject. Properties: secretType, magnitude, discoveredTick, source, revealed, revealedTick?, revealedTo?, detail?.',
  },
  owes_favor: {
    type: 'owes_favor',
    sourceNodeType: 'actor',
    // `location` since THR-1632 surfaced it: an appointment with no counterparty makes the
    // place itself the creditor — "a favour to a crossroads" (`appointments.ts`,
    // `plantAppointmentPromise`, THR-1479). The writer always did this; the registry had
    // only never seen a seeded run reach it.
    targetNodeType: ['actor', 'location'],
    direction: 'directed',
    cardinality: 'many-to-many',
    requiredProperties: ['magnitude', 'context', 'grantedTick', 'redeemed', 'broken'],
    description: 'Debtor owes a social favor to the creditor. Properties: magnitude, context, grantedTick, redeemed, broken.',
  },
  // ── Faction work orders (THR-1177) ────────────────────────────────────────
  // Both had live writers and no registry entry at all, so `EDGE_SCHEMA[type]` was
  // undefined and every edge they minted skipped validation silently. Endpoints read
  // off the writers: the quest and bounty nodes are `event` nodes carrying a
  // `eventType` discriminator (the one event kind key, THR-1394), not node types of their own.
  commissions: {
    type: 'commissions',
    sourceNodeType: 'actor',
    targetNodeType: 'event',
    direction: 'directed',
    cardinality: 'one-to-many',
    requiredProperties: ['expiryTick'],
    description: 'Faction commissions a quest. Source = faction actor, target = event node with eventType "faction_quest" (phaseFactionActions).',
  },
  took_up: {
    type: 'took_up',
    sourceNodeType: 'actor',
    targetNodeType: 'event',
    direction: 'directed',
    cardinality: 'one-to-many',
    requiredProperties: ['tick'],
    description: 'THR-2042 — a decider member took up their faction\'s commission and was paid from its escrow. Source = individual actor, target = event node with eventType "faction_quest"; at most one per posting (factionCommissions).',
  },
  issues: {
    type: 'issues',
    sourceNodeType: 'actor',
    targetNodeType: 'event',
    direction: 'directed',
    cardinality: 'one-to-many',
    requiredProperties: ['expiryTick'],
    description: 'Faction issues a bounty. Source = faction actor, target = event node with eventType "bounty" (phaseFactionActions).',
  },
  collected: {
    type: 'collected',
    sourceNodeType: 'actor',
    targetNodeType: 'event',
    direction: 'directed',
    cardinality: 'one-to-many',
    requiredProperties: ['tick'],
    description: 'THR-2072 — a member of the issuing faction beat the bounty\'s target in a duel and collected it. Source = individual actor (the hunter), target = event node with eventType "bounty"; at most one per bounty (factionBounties).',
  },

  // ── Pilgrimage routes (THR-1177) ──────────────────────────────────────────
  sacred_route: {
    type: 'sacred_route',
    sourceNodeType: 'actor',
    targetNodeType: 'location',
    direction: 'directed',
    cardinality: 'one-to-many',
    requiredProperties: ['establishedTick'],
    // Register-or-reject decision (THR-1177 asked for one sentence; this is the
    // reasoning): registered, because rejecting would silently void an eight-tick
    // strategic project that shipped content already performs — four live edges in the
    // seeded world — and no existing edge type carries "this actor consecrated a
    // pilgrimage route to this place", so the rewrite would have had to destroy the
    // fiction to satisfy the registry (NFP #5 and #6 both point the other way).
    // Consumed since THR-1184: a location carrying an incoming `sacred_route` pools the
    // pilgrimage encounters in SACRED_ROUTE_DESTINATION_ENCOUNTER_IDS regardless of its
    // subtype, so consecrating a route to a town buys that town the pilgrimage its
    // completion prose promises. Widen a route's payoff by editing that list.
    description: 'Actor established a consecrated pilgrimage route to a location. Written by zealotStrategicPack via createRelationEdge; read by encounterCache to pool pilgrimage encounters at the destination (THR-1184).',
  },

  // ── Reputation (THR-1206) ─────────────────────────────────────────────────
  reputation_with: {
    type: 'reputation_with',
    // Faction nodes are `actor` + actorType 'faction', so non-member faction
    // standing needs no special case here — it is the same row as agent↔agent.
    sourceNodeType: 'actor',
    targetNodeType: ['actor', 'location'],
    direction: 'directed',
    cardinality: 'many-to-many',
    requiredProperties: ['score', 'lastChangedTick'],
    description: 'Source actor\'s standing WITH the target — the social score that modifies interactions between a and b (THR-1206). Properties: score (0–1, neutral REPUTATION_WITH_DEFAULT), lastChangedTick. Written only by applyReputationWithDelta; read through getReputationWith, which also dispatches to member_of.reputation (membership leg) and relates_to.trust (personal leg). Sparse: minted on first write, deleted by phase 6.6 once decay returns it to neutral.',
  },

  // ── Ruins Layer (THR-149, THR-150) ────────────────────────────────────────
  knows_clue_of: {
    type: 'knows_clue_of',
    sourceNodeType: 'actor',
    targetNodeType: 'location',
    direction: 'directed',
    cardinality: 'many-to-many',
    requiredProperties: ['magnitude', 'precision', 'source', 'discoveredTick', 'consumed'],
    description: 'Knower holds a transient clue about a ruin location. Properties: magnitude, precision, source, discoveredTick, consumed, consumedTick?, detail?, composedByGodId?.',
  },
  knows_of: {
    type: 'knows_of',
    sourceNodeType: 'actor',
    targetNodeType: 'location',
    direction: 'directed',
    cardinality: 'many-to-many',
    requiredProperties: [],
    description: 'Familiarity edge created when a knows_clue_of clue is consumed at convergence. Properties: fromClue?, fromSurvey?, convergedTick?, foundTick? (THR-1702: tick a spent lead on a never-delvable site became this known place; sheet reads "found it").',
  },
  // ── Ruins Layer (THR-153) ──────────────────────────────────────────────────
  holds_place_of_power: {
    type: 'holds_place_of_power',
    sourceNodeType: 'actor',
    targetNodeType: 'location',
    direction: 'directed',
    cardinality: 'many-to-one',
    requiredProperties: ['holderType', 'heldSinceTick'],
    description: 'Holder bond between an actor/faction/god and a place_of_power location. Properties: holderType (actor|god|faction), heldSinceTick, corruptMark, bargainFavor, sphere.',
  },

  // ── Faction Succession (THR-432) ───────────────────────────────────────────
  // ── Dormant declared families (THR-1177) ──────────────────────────────────
  // Both are in `EdgeType` and were missing from this `Record<EdgeType, …>` — holes
  // parked in the typecheck baseline. Neither has a producer anywhere in `src/`, so
  // these rows document intent rather than observed writers: the endpoints are the
  // honest reading of each type's declaration comment. The first real producer either
  // matches, or trips the chokepoint loudly and gets the row corrected — which is what
  // the enforcement is for. Do not treat either row as measured.
  knows_spell: {
    type: 'knows_spell',
    sourceNodeType: 'actor',
    // THR-1429 is the writer this row was waiting for, and it corrected the endpoint
    // exactly as the comment above asked. A spell IS a graph node now — a `trait` node
    // whose `subcategory` is `spell`, one shared definition per spell (THR-1395) — so
    // the old `action_template` guess is retired. It named nothing: the row had no
    // producer and no instances, so nothing migrated.
    //
    // `knows_spell` and `has_trait` point at the SAME node and mean different things:
    // known is the biography (unlimited, THR-1231), wielded is what the mortal is
    // carrying now (capped by `SLOT_CAPS.spell`).
    targetNodeType: 'trait',
    direction: 'directed',
    cardinality: 'many-to-many',
    requiredProperties: [],
    description: 'Actor has learned a spell: actor → the shared `spell`-subcategory trait definition node. Written by `learn_spell` (create × Power, THR-1429). Unlimited — the wielded half is a `has_trait` edge to the same node, under the spell slot cap.',
  },
  embodies_spirit_of: {
    type: 'embodies_spirit_of',
    sourceNodeType: 'actor',
    targetNodeType: 'location',
    direction: 'directed',
    cardinality: 'one-to-one',
    requiredProperties: [],
    description: 'DORMANT (no producers): place_spirit actor embodies the spirit of a location (THR-401). Source = actor with actorType "place_spirit".',
  },

  will_succeed: {
    type: 'will_succeed',
    sourceNodeType: 'actor',
    targetNodeType: 'actor',
    direction: 'directed',
    cardinality: 'many-to-one',
    requiredProperties: ['anointedTick'],
    description: 'Agent anointed to inherit faction leadership on the next leader exit. '
      + 'Source = the successor agent; target = the faction (actorType: faction). Survives '
      + 'the current leader\'s death (which removes the leader node + its edges). Consumed '
      + 'on inheritance. Optional properties: anointedBy (ascendant id), priority.',
  },
  leads: {
    type: 'leads',
    sourceNodeType: 'actor',
    targetNodeType: 'actor',
    direction: 'directed',
    cardinality: 'one-to-one',
    requiredProperties: ['seatedTick'],
    description: 'Agent is the seated leader of this faction. Source = the leader; target = '
      + 'the faction (actorType: faction). Authoritative when present; absent for factions '
      + 'whose leadership has never been explicitly conferred (those fall back to '
      + 'score-derived leadership). Set/cleared by `seatLeader` — called by '
      + 'phaseFactionSuccession on an exit, and by `forceSuccession` when a mortal '
      + 'usurps (THR-1438). Properties: seatedTick, conferredVia (anointment | natural '
      + '| usurpation).',
  },

  // ── Rival schemes (THR-66) ──────────────────────────────────
  sponsors_scheme: {
    type: 'sponsors_scheme',
    sourceNodeType: 'actor',
    targetNodeType: 'location',
    direction: 'directed',
    cardinality: 'many-to-many',
    requiredProperties: [],
    description: 'Rival actor sponsors a scheme against a target location. Bound at the '
      + 'materialization phase by phaseRivalActions; removed when the scheme fails. Drives '
      + 'the RivalPanel attribution and the HexMapV2 rival-influence overlay. Properties: '
      + 'compositionId, family, establishedTick.',
  },
};

// ─── Helpers ──────────────────────────────────────────────────────

/** Check if a node type matches a schema's allowed types */
export function matchesNodeType(
  actualType: string,
  allowedTypes: NodeType | NodeType[],
): boolean {
  if (Array.isArray(allowedTypes)) {
    return allowedTypes.includes(actualType as NodeType);
  }
  return actualType === allowedTypes;
}

// ─── Chokepoint validation (THR-1177) ─────────────────────────────

/**
 * Why a proposed edge is not schema-legal, or `null` when it is.
 *
 * Shared by the two generic writer chokepoints — `graphOpExecutor.executeAddEdge`
 * (content-authored `add_edge` ops, whose endpoints come from sentinel resolution and
 * so can bind scenery) and `strategicGraphOps.createRelationEdge` (which accepted any
 * string at all as an edge type). Those two are the only paths through which an
 * arbitrary family can be written with unchecked endpoints, which is why one check
 * here covers every family at once rather than needing thirty per-family guards
 * (THR-1176 audit).
 *
 * Deliberately a pure function over *type strings*, not over nodes or a graph: it has
 * to be callable from both chokepoints and from tests without a world, and keeping the
 * graph out of it means it cannot develop opinions about anything but the schema.
 *
 * `null` for a legal edge, so callers read as `const violation = validateEdgeEndpoints(...)`.
 */
export interface EdgeSchemaViolation {
  /** `unknown_type` = not in EDGE_SCHEMA at all; the others name the offending endpoint. */
  reason: 'unknown_type' | 'source_type' | 'target_type';
  /** Human-readable, safe to put straight into a trace summary or an op's `error`. */
  message: string;
}

export function validateEdgeEndpoints(
  edgeType: string,
  sourceNodeType: string | undefined,
  targetNodeType: string | undefined,
): EdgeSchemaViolation | null {
  const schema = EDGE_SCHEMA[edgeType as EdgeType];
  if (!schema) {
    return {
      reason: 'unknown_type',
      message: `Edge type "${edgeType}" is not registered in EDGE_SCHEMA`,
    };
  }

  // An endpoint we cannot resolve is not a schema violation — the caller's own
  // node-existence check owns that case, and reporting it here would produce two
  // errors for one cause.
  if (sourceNodeType !== undefined && !matchesNodeType(sourceNodeType, schema.sourceNodeType)) {
    return {
      reason: 'source_type',
      message: `Edge "${edgeType}" source must be ${JSON.stringify(schema.sourceNodeType)}, got "${sourceNodeType}"`,
    };
  }
  if (targetNodeType !== undefined && !matchesNodeType(targetNodeType, schema.targetNodeType)) {
    return {
      reason: 'target_type',
      message: `Edge "${edgeType}" target must be ${JSON.stringify(schema.targetNodeType)}, got "${targetNodeType}"`,
    };
  }
  return null;
}
