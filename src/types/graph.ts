/**
 * World Graph type definitions.
 *
 * The world graph is the central data structure. All entities are nodes,
 * all relationships are typed directed edges with properties.
 */

/** Every node in the world graph has these fields */
export interface GraphNode {
  id: string;
  type: NodeType;
  name: string;
  properties: Record<string, unknown>;
}

/** Typed node categories */
export type NodeType =
  | 'actor'              // individuals, groups, factions, cultures, gods
  | 'location'           // both place tiers: settlements/wilds AND sublocations (parentLocationId, THR-1183). Hexes are NOT nodes — GameState.tiles[]
  | 'trait'              // trait definitions (category: innate/mastery/scar/etc.)
  | 'artifact'           // common artifacts
  | 'artifact_legendary' // legendary artifacts (have own trait graph)
  // `resource` retired (THR-1394 slice 2) — no writer ever minted one, resources are stocks on a Location
  // (`properties.resources`) and Deposit is a Location class. `relationship` retired the same way,
  // a relationship is the `relates_to` edge. Kinds in game words: src/data/world-objects.ts.
  | 'action_template'    // CRUD action definitions
  | 'event'              // resolved action records
  | 'cosmology'          // sphere/foundation nodes (imported from taxonomy)
  | 'region'             // geographic region clusters (terrain gen Phase 2)
  // THR-1177 registered this member after it had been written and read in production
  // while off-union. THR-1183 then unified the mint: every producer now writes
  // sublocations as `location` nodes carrying `parentLocationId` (ask via
  // `src/engine/sublocationShape.ts`), and `'sublocation'` remains registered so
  // readers stay legal for saved worlds that still carry the bare type. No writer
  // mints it — do not add one.
  | 'sublocation'        // reader-accepted legacy shape (THR-1177); no producer writes it since THR-1183
  | 'ambition'           // ambition template instances assigned to actors
  | 'encounter_template' // encounter template graph node (design plan §3.8, B5)
  | 'companion';         // a named person who walks with a mortal (THR-1096) — NOT an actor

/** Actor subtypes stored in properties.actorType */
export type ActorType = 'god' | 'ascendant' | 'faction' | 'culture' | 'group' | 'individual' | 'place_spirit';

/**
 * Typed properties for actor nodes (actorType: 'individual').
 * Properties bag is Record<string, unknown> at runtime; this interface documents known fields.
 */
export interface AgentNodeProperties {
  actorType: ActorType;
  /** True when the player has explicitly marked this agent as part of their protagonist portfolio. */
  isPortfolioPinned?: boolean;
  /**
   * THR-1815: the last Reach domain whose tier this agent crossed, and the tick it
   * happened. Written at both growth sites (`recordTierCross`), read by
   * `getAgentInfoCard` so the card lists a domain the aftermath just named.
   * A fact about the agent, not a relationship, so a property, not an edge.
   */
  lastTierCross?: { domain: string; tick: number };
}

/** Every edge in the world graph */
export interface GraphEdge {
  id: string;
  source: string;     // source node ID
  target: string;     // target node ID
  type: EdgeType;
  properties: Record<string, unknown>;
}

/** Typed edge categories */
export type EdgeType =
  // Structural
  | 'contains'        // region contains location, location contains sub-location
  | 'adjacent'        // hex adjacency, region adjacency
  // Trait
  | 'has_trait'        // actor/location has trait (with level, tick, decay, etc.)
  // Possession
  | 'possesses'        // actor possesses common artifact
  | 'bonded_to'        // actor bonded to legendary artifact
  | 'accompanies'      // bearer (actor) → companion (THR-1096, AccompaniesEdgeProperties)
  | 'walks_as'         // companion → the place person they are while they walk with a mortal (walksWithHer.ts; sinceTick)
  | 'stands_with'      // the god's presence → the held mortal it stands with and follows (godsCircle.ts; sinceTick)
  | 'met_in_scene'     // held mortal → place person she has stood in scenes with (walksWithHer.ts; scenes, sinceTick, lastTick)
  | 'controls'         // faction/actor controls resource
  | 'owns'             // actor → the location/resource they hold as a holding (THR-1297; OwnsEdgeProperties)
  // Social
  | 'relates_to'       // inter-actor relationship (sentiment, strength, basis)
  | 'hostile_to'       // inter-actor hostility relation (e.g. excommunicated/rival targets)
  | 'member_of'        // individual is member of group/faction
  | 'belongs_to'       // actor/location belongs to culture (culturalStrength, cultureLayer)
  | 'thread'           // ascendant → mortal divine thread (god reaches down)
  | 'aspect_of'        // ascendant → mortal apex milestone (THR-479, AspectEdgeProperties; never GC'd)
  | 'mentors'          // mentor → apprentice training relationship (THR-75, MentorsEdgeProperties)
  // Enchantment — RESERVED: not yet implemented
  | 'enchanted'        // caster → target enchantment
  | 'warded'           // ritual site → location ward
  | 'cursed'           // source → target curse
  | 'blessed'          // source → target blessing
  // Location
  | 'located_at'       // actor is at location
  | 'lies_at'          // unborne artifact → the place it lies at (THR-2030; sinceTick)
  | 'avatar_of'        // avatar ↔ ascendant link
  // Action
  | 'performing'       // actor → action_template (in-progress action)
  // Cosmology
  | 'aligned_with'     // actor/location → sphere alignment
  | 'sphere_influence' // location/actor → sphere influence (weight/dominance tracking)
  // Ambition
  | 'pursues'          // actor → ambition (priority, status, milestones)
  // Infrastructure
  | 'road'             // location ↔ location road/trail (roadType, routeKind, hexPath, totalCost, pathLength)
  // Encounter
  | 'encounter_at'     // encounter_template → location (encounter available at location)
  // Encounter template graph (THR-327, design plan §3.8)
  | 'gates_to'         // encounter_template → encounter_template: completing source unlocks target
  | 'spawns_from'      // encounter_template → location|actor: encounter is sourced from this node
  | 'enables'          // encounter_template → encounter_template: soft prereq (completion scores target higher)
  // Economic
  | 'trades_with'      // location ↔ location trade route (volume, goodsType, controlledBy, threatened) — THR-830
  // Encounter History (TB-077)
  | 'participated_in'  // actor → event (encounter outcome participation)
  | 'occurred_at'      // event → location (encounter happened here)
  // Construction
  | 'constructed_by'   // location/sublocation → actor (who built/constructed this structure)
  // Military (TB-073)
  | 'commanded_by'     // army → commander agent (army leadership)
  | 'participates_in'  // army/agent → battle node (battle participation)
  // Spell System
  | 'knows_spell'      // actor → spell_template (learned spell)
  // Causation (THR-116)
  | 'caused_by'        // event → event/seed (this encounter was set up by that one)
  // Social leverage (THR-30)
  | 'knows_secret_of'  // discoverer → secret subject (KnowsSecretOfEdgeProperties)
  | 'owes_favor'       // debtor → creditor (OwesFavorEdgeProperties)
  // Ruins layer (THR-149, THR-150)
  | 'knows_clue_of'    // knower → target ruin (KnowsClueOfEdgeProperties in src/types/knowledge.ts)
  | 'knows_of'         // knower → location; familiarity edge created when a clue is consumed at convergence
  // Ruins layer — PoP holder (THR-153)
  | 'holds_place_of_power' // actor | faction | ascendant → place_of_power location (HoldsPlaceOfPowerEdgeProperties)
  // Place-spirit (THR-401): place_spirit actor → location it embodies
  | 'embodies_spirit_of'
  // Faction succession (THR-432)
  | 'will_succeed'         // agent → faction: anointed to inherit faction leadership on next leader exit
  | 'leads'                // agent → faction: the seated leader of this faction (authoritative when present)
  // Faction work orders (THR-1177) — live writers in phaseFactionActions since before
  // this union knew about them, so every edge they minted was unvalidatable by
  // construction: `EDGE_SCHEMA[type]` returned undefined and the dev-mode warn skipped
  // straight past. Endpoints below match the writers, not an intention.
  | 'commissions'      // faction → event(faction_quest): faction posts a quest (phaseFactionActions:302)
  | 'took_up'          // actor → event(faction_quest): a decider member took up a commission (THR-2042, factionCommissions)
  | 'issues'           // faction → event(bounty): faction issues a bounty (phaseFactionActions:649)
  | 'collected'        // actor → event(bounty): a hunter beat the bounty's target in a duel and collected it (THR-2072, factionBounties)
  // Pilgrimage routes (THR-1177) — content-minted by zealotStrategicPack via
  // `createRelationEdge`, which accepted any string as an edge type. Registered rather
  // than rejected: see the EDGE_SCHEMA row for the reasoning.
  | 'sacred_route'     // actor → location: a consecrated pilgrimage route
  // Reputation (THR-1206) — the pairwise social score between any two parties.
  // Fills the two pairs no existing store covers: agent↔location, and agent↔faction
  // *without* membership (`member_of.reputation` no-ops for non-members). Sparse by
  // construction: minted on first write, pruned by phase 6.6 once it decays to neutral.
  | 'reputation_with' // actor → actor|location: A's standing with B (score 0–1, lastChangedTick)
  // Fealty (THR-1932) — vassal faction → liege realm. One per vassal, one layer only.
  // Written ONLY by src/engine/crown.ts (SwornToEdgeProperties in src/engine/crown/types.ts).
  | 'sworn_to'
  // Rival schemes (THR-66)
  | 'sponsors_scheme';     // rival/notable actor → materialized target node (location it is scheming against; THR-66 rivals, THR-630 notable agendas — edge properties carry family + sponsorKind)

/**
 * Typed properties for encounter_template nodes (design plan §3.8).
 * Properties bag is Record<string, unknown> at runtime; this interface documents known fields.
 * Callers must call touchWorld(runtime) after mutating these nodes.
 */
export interface EncounterTemplateNodeProperties {
  template_id: string;               // reference to EncounterContract id
  category: string;                  // EncounterCategory
  rarity_tier: 1 | 2 | 3 | 4;
  intrinsic_tier: 'background' | 'shaping' | 'story_beat';
}

/**
 * Typed properties for relationship nodes (design plan §3.9).
 * Symmetric between two actors; cast tile reads from this when present,
 * falls back to relates_to edge sentiment when absent.
 * Callers must call touchWorld(runtime) after mutating these nodes.
 */

/**
 * Typed properties for `mentors` edges (THR-75).
 * Directed mentor → apprentice. Persists past the active training phase
 * as historical edges in `graduated` / `estranged` phase.
 * Callers must call touchWorld(runtime) after creating or mutating these edges.
 */
export interface MentorsEdgeProperties {
  /** Which of the 8 Reaches is being / was taught. ReachDomain from '../types/traits'. */
  domain: string;
  /** Training completion 0.0–1.0; a projection of the backing undertaking's progress. */
  progress: number;
  /** Lifecycle state. */
  phase: 'offered' | 'training' | 'graduated' | 'estranged';
  /** Tick the apprenticeship was offered. */
  startedTick: number;
  /** Count of milestone checkpoints crossed (0–4, includes terminal). */
  lessonsCompleted: number;
  /** Narrative-derived health of the bond (−1.0–+1.0). Seeds the terminal arc. */
  bondQuality: number;
  /** The backing `strategic_train_apprentice` undertaking; undefined once graduated/estranged. */
  undertakingId?: string;
  /** Set to true by the Sever the Bond divine action so the next tick runs Falling Out. */
  severedByDivineWill?: boolean;
}

/**
 * Typed properties for `accompanies` edges (THR-1096).
 * Directed bearer (actor) → companion. A companion has exactly one bearer:
 * `mintCompanion` refuses a second incoming edge, and `getCompanions` reads
 * this direction only.
 *
 * Callers must call touchWorld(runtime) after creating or mutating these edges.
 */
export interface AccompaniesEdgeProperties {
  /** Tick the companion joined — inspectability, and the age shown on the card. */
  sinceTick: number;
  /**
   * Remaining ticks for a hired/contracted companion, decremented by the
   * condition-expiry phase. `null`/absent means they stay until a story event
   * removes them — the common case.
   */
  ticksRemaining?: number | null;
  /** Total contracted ticks, for the duration progress bar. */
  totalTicks?: number | null;
  /** Encounter or action id that brought them — every companion has a why. */
  source: string;
}

/** Result type for graph mutations */
export interface GraphMutation {
  type: 'add_node' | 'remove_node' | 'update_node' | 'add_edge' | 'remove_edge' | 'update_edge';
  nodeId?: string;
  edgeId?: string;
  data?: Partial<GraphNode> | Partial<GraphEdge>;
}
