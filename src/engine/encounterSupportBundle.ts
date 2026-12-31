import type { GameState } from '../types/gameState';
import type {
  EncounterSupportActorSpec,
  EncounterSupportBinding,
  EncounterSupportLocationSpec,
  EncounterSupportSpec,
} from '../types/encounter';
import type { UnifiedActionTemplate } from '../types/unifiedAction';
import type { SublocationPersistence } from '../types/sublocation';
import type { UndertakingBindingRecord } from '../types/strategicAction';
import { DEFAULT_REPUTATION } from '../types/disposition';
import { getAgentLocationId, getAllActorsAtLocation, getSublocationsAt } from './graphQueries';
import { resolveBinding } from './binding/binder';
import { applyModifications } from './binding/applyBinding';
import {
  getLiveBindingsForNode,
  registerBinding,
  type BindingIndex,
} from './binding/bindingRegistry';
import type { RoleCensus } from './binding/roleCensus';
import { isAgentGone } from './groups/groupQueries';
import { isMonster } from './monsters/isMonster';
import { hexDistance, type HexPosition } from './delivery';
import { resolveToParentLocation } from './sublocationShape';
import { pickCulturalName } from '../data/culture-name-pools';
import type { CultureIdentity, CulturePhoneticSignature } from '../types/culture';

const PERMANENT_SUBLOCATION_PERSISTENCE: SublocationPersistence = { type: 'permanent' };

function makeSupportNodeId(templateId: string, locationId: string, key: string): string {
  return `enc_support_${templateId}_${locationId}_${key}`;
}

function normalizeAnchorLocationId(state: GameState, locationId: string): string {
  const locationNode = state.graph.getNode(locationId);
  if (locationNode?.type === 'location') {
    const parentLocationId = locationNode.properties.parentLocationId as string | undefined;
    return parentLocationId ?? locationId;
  }
  return locationId;
}

function resolveAnchorLocationId(
  state: GameState,
  targetId: string,
  fallbackLocationId?: string,
): string {
  const targetNode = state.graph.getNode(targetId);
  if (targetNode?.type === 'location') {
    return normalizeAnchorLocationId(state, targetId);
  }
  if (targetNode?.type === 'actor') {
    const actorLocationId = getAgentLocationId(state.graph, targetId);
    if (actorLocationId) {
      return normalizeAnchorLocationId(state, actorLocationId);
    }
  }
  if (fallbackLocationId) {
    return normalizeAnchorLocationId(state, fallbackLocationId);
  }
  return targetId;
}

function getLocationCultureId(state: GameState, locationId: string): string | null {
  const cultureEdges = state.graph.getOutgoingEdges(locationId, 'belongs_to');
  for (const edge of cultureEdges) {
    if ((edge.properties.cultureLayer as string | undefined) === 'current') {
      return edge.target;
    }
  }
  return cultureEdges[0]?.target ?? null;
}

/** The hex a place sits on, read from the place or its parent location; null when unplaced. */
function placeHex(state: GameState, placeId: string | null | undefined): HexPosition | null {
  const node = placeId ? state.graph.getNode(placeId) : null;
  const place = node && typeof node.properties.hexCol !== 'number'
    ? resolveToParentLocation(state.graph, node) ?? node
    : node;
  const col = place?.properties.hexCol;
  const row = place?.properties.hexRow;
  return typeof col === 'number' && typeof row === 'number' ? { col, row } : null;
}

/**
 * The faction node a minted actor joins for `factionDefId`. Several nodes can share one
 * def (worldSeed mints a mercenary company per commander), so a walk-on joins the live
 * one whose nearest member stands closest to `anchorLocationId` (THR-1944: the Warlord
 * joins the company camped by the hall, not the first company ever seeded). Dissolved
 * factions are skipped; ties and an unplaced anchor keep graph order.
 */
function findFactionNodeId(state: GameState, factionDefId: string | undefined, anchorLocationId?: string): string | null {
  if (!factionDefId) return null;
  const anchor = placeHex(state, anchorLocationId ?? null);
  let best: { id: string; distance: number } | null = null;
  for (const node of state.graph.getNodesByType('actor')) {
    if (
      node.properties.actorType !== 'faction'
      || node.properties.factionDefId !== factionDefId
      || node.properties.dissolved
    ) continue;
    let distance = Infinity;
    if (anchor) {
      for (const edge of state.graph.getIncomingEdges(node.id, 'member_of')) {
        const hex = placeHex(state, getAgentLocationId(state.graph, edge.source));
        if (hex) distance = Math.min(distance, hexDistance(anchor, hex));
      }
    }
    if (!best || distance < best.distance) best = { id: node.id, distance };
  }
  return best?.id ?? null;
}

function resolveLocationSupport(
  state: GameState,
  templateId: string,
  locationId: string,
  spec: EncounterSupportLocationSpec,
  options: { allowMaterializePreseeded?: boolean } = {},
): EncounterSupportBinding | null {
  const sublocation = getSublocationsAt(state.graph, locationId).find(
    loc => loc.properties.sublocationTypeId === spec.sublocationTypeId,
  );
  if (sublocation) {
    return {
      key: spec.key,
      nodeId: sublocation.id,
      kind: spec.kind,
      delivery: spec.delivery,
      persistence: spec.persistence,
      reused: true,
    };
  }

  if (spec.delivery !== 'lazy-materialize-on-trigger' && !(options.allowMaterializePreseeded && spec.delivery === 'pre-seeded')) {
    return null;
  }

  const supportId = makeSupportNodeId(templateId, locationId, spec.key);
  const existing = state.graph.getNode(supportId);
  if (existing) {
    return {
      key: spec.key,
      nodeId: existing.id,
      kind: spec.kind,
      delivery: spec.delivery,
      persistence: spec.persistence,
      reused: true,
    };
  }

  state.graph.addNode({
    id: supportId,
    type: 'location',
    name: spec.fallbackName ?? spec.sublocationTypeId,
    properties: {
      // A support node is a Place — `parentLocationId` is the tier, `sublocationTypeId`
      // its kind. It used to stamp `locationSubtype: 'encounter_support'` as well, the
      // outer tier's discriminator with a value no Location class registers, which the
      // world-object drift census refused the first time a run reached this writer
      // (THR-1403). `generatedBy` below is what says where it came from.
      sublocationTypeId: spec.sublocationTypeId,
      parentLocationId: locationId,
      persistence: PERMANENT_SUBLOCATION_PERSISTENCE,
      generatedBy: 'encounter_support_bundle',
      encounterSupportKey: spec.key,
      encounterTemplateId: templateId,
    },
  });
  state.graph.addEdge({
    id: `${supportId}_contained_by_${locationId}`,
    source: locationId,
    target: supportId,
    type: 'contains',
    properties: {},
  });

  return {
    key: spec.key,
    nodeId: supportId,
    kind: spec.kind,
    delivery: spec.delivery,
    persistence: spec.persistence,
    reused: false,
  };
}

/**
 * Actor node ids already cast in this bundle (THR-2170). Two slots that accept the
 * same roles ("scholar_one" / "scholar_two") must bind two people: without this set
 * both matchers returned the first scholar at the placement twice — "Cast: Shiaru Shiaru".
 */
function boundActorIds(bindings: ReadonlyMap<string, EncounterSupportBinding>): ReadonlySet<string> {
  const ids = new Set<string>();
  for (const binding of bindings.values()) {
    if (binding.kind === 'actor') ids.add(binding.nodeId);
  }
  return ids;
}

/**
 * A held mortal is a protagonist: she is never picked to fill a scene's role by her job
 * or standing. Agent players, round twelve: a bound mortal was the host whose house
 * burned, then a militia leader, a star-reader and the culprit of his own fire. A spec
 * that names one creature by property still finds them. `false` restores the old casting.
 */
export const HELD_MORTALS_FILL_NO_ROLES: boolean = true;

function heldMortalIds(state: GameState): ReadonlySet<string> {
  const ids = new Set<string>();
  if (!HELD_MORTALS_FILL_NO_ROLES || !state.ascendantId) return ids;
  try {
    for (const e of state.graph.getOutgoingEdges(state.ascendantId, 'thread')) ids.add(e.target);
  } catch {
    // Fail-soft: nobody is held back.
  }
  return ids;
}

function findExistingActorSupport(
  state: GameState,
  placementId: string,
  spec: EncounterSupportActorSpec,
  alreadyCast: ReadonlySet<string> = new Set(),
): string | null {
  // THR-1545: the dead are never cast. A retained death keeps its `located_at` edge
  // ("Edges are left standing", `agentLifecycle.ts`), so without this filter a band
  // casualty could be cast as a scene's guard, and a felled monster's body would bind
  // as the beast a hunt goes to fight. `isAgentGone` is the dual test the seed
  // inheritance drop uses, so both sides of a scene agree on who is dead.
  const candidates = getAllActorsAtLocation(state.graph, placementId)
    .filter(node => node.properties.actorType === 'individual' && !isAgentGone(node))
    // THR-2170: nobody fills two slots of the same scene.
    .filter(node => !alreadyCast.has(node.id));

  // THR-1545: a property match names the one creature the scene is about, and it
  // wins before any role match. It never falls through to the role branches: a spec
  // that asked for the lair's beast must not settle for whoever holds a role.
  if (spec.matchProperty) {
    const { key, value } = spec.matchProperty;
    return candidates.find(node => node.properties[key] === value)?.id ?? null;
  }

  const held = heldMortalIds(state);
  const supportMatch = candidates.find(
    node => !isMonster(node) && !held.has(node.id) && node.properties.encounterSupportRole === spec.supportRole && !walkedAway(state, node.id),
  );
  if (supportMatch) return supportMatch.id;

  const reusableRoles = new Set(spec.reuseNpcRoles ?? []);
  if (reusableRoles.size === 0) return null;

  const roleMatch = candidates.find(node => {
    // THR-1545: the role branches cast people, never a lair's monster.
    if (isMonster(node) || held.has(node.id)) return false;
    if (node.properties.encounterSupportRole !== undefined) return false;
    const npcRole = node.properties.npcRole as string | undefined;
    return npcRole !== undefined && reusableRoles.has(npcRole);
  });
  return roleMatch?.id ?? null;
}

/** What a walk-on is made of — the parameters {@link materializeWalkOnActor} needs. */
export interface WalkOnSpec {
  /** The node id to write. The caller owns the naming scheme, and thus idempotency. */
  readonly nodeId: string;
  readonly name?: string;
  readonly npcRole?: string;
  /** Stamped as `encounterSupportRole`; also the faction membership role. */
  readonly supportRole?: string;
  readonly factionDefId?: string;
  /** Provenance — which system made this person, for the debug surfaces. */
  readonly generatedBy: string;
  /** Extra provenance properties, merged last. */
  readonly extraProperties?: Record<string, unknown>;
}

/**
 * Write one walk-on: a body at a place, with a culture and maybe a faction.
 *
 * This is the **legacy find-or-mint path's writer**, extracted (THR-1296 slice 5) so
 * the undertaking creation effects can spawn a `scene-only` face through the same
 * code rather than a second copy of this node shape. It deliberately stays thin —
 * no capabilities, no axiological profile, no ambitions. A walk-on is cardboard by
 * design; {@link import('./binding/mintInhabitant').mintInhabitant} is the born-real
 * path, and the split is what keeps the 1/tick birth budget spent on people the world
 * will keep.
 *
 * Idempotent on `nodeId` — a second call returns the existing node untouched.
 */
export function materializeWalkOnActor(
  state: GameState,
  anchorLocationId: string,
  placementId: string,
  spec: WalkOnSpec,
): string {
  const existing = state.graph.getNode(spec.nodeId);
  if (existing) return existing.id;

  state.graph.addNode({
    id: spec.nodeId,
    type: 'actor',
    // `GraphNode.name` is required. The encounter path always supplies one, so this
    // fallback never fires there and the extraction stays behaviour-identical; a
    // creation effect with no authored name falls back to its role rather than to
    // `undefined`, which would have written a nameless person into the world.
    name: spec.name ?? spec.npcRole ?? spec.nodeId,
    properties: {
      actorType: 'individual',
      spotlightTier: 'ambient',
      npcRole: spec.npcRole,
      encounterSupportRole: spec.supportRole,
      generatedBy: spec.generatedBy,
      importance: 0,
      sphereAffinity: null,
      reputationScore: DEFAULT_REPUTATION,
      ...(spec.extraProperties ?? {}),
    },
  });

  state.graph.addEdge({
    id: `${spec.nodeId}_located_at_${placementId}`,
    source: spec.nodeId,
    target: placementId,
    type: 'located_at',
    properties: {},
  });

  const cultureId = getLocationCultureId(state, anchorLocationId);
  if (cultureId) {
    state.graph.addEdge({
      id: `edge_culture_${spec.nodeId}_${cultureId}`,
      source: spec.nodeId,
      target: cultureId,
      type: 'belongs_to',
      properties: { culturalStrength: 1.0 },
    });
  }

  const factionId = findFactionNodeId(state, spec.factionDefId, anchorLocationId);
  if (factionId) {
    state.graph.addEdge({
      id: `${spec.nodeId}_member_of_${factionId}`,
      source: spec.nodeId,
      target: factionId,
      type: 'member_of',
      properties: {
        role: spec.supportRole,
        rank: 0.05,
        joinedTick: state.tick,
      },
    });
  }

  return spec.nodeId;
}

// ─── The people of a held mortal's scenes (agent round 19, goal 1 of NEXT.md) ─────────────
//
// One played age cast 14 people into the held mortals' scenes and none was seen twice,
// though 10 of 15 scenes were in a place she had already had one and the same roles were
// asked for again (elder, neighbour, bystander four times each). Two causes: a `pre-seeded`
// role that found nobody stayed empty, and a walk-on was one per template, so each scene
// in a village minted its own elder. For a scene whose actor is held by a thread, a role
// is now one person per place: found anywhere in the place, else made once and kept, with
// a name from the place's culture instead of "the Elder".

/** A held mortal's scenes share one person per role per place, and an empty role is filled. */
export const HELD_SCENES_SHARE_THEIR_PEOPLE: boolean = true;
/** How many holders of one role a place keeps for held mortals' scenes (a second slot, a successor to the dead). */
export const PLACE_ROLE_HOLDERS_MAX = 4;

/**
 * Roles that are the same standing in a town under different scene authors' words. A town
 * has one elder whichever scene asks; a role not listed is its own family.
 */
export const PLACE_ROLE_FAMILIES: Readonly<Record<string, string>> = {
  'settlement elder': 'village_elder',
  harvest_elder: 'village_elder',
  market_trader: 'merchant',
  'grain merchant': 'merchant',
  healer: 'town_healer',
  watch_sergeant: 'town_watch',
  watch_officer: 'town_watch',
  gate_sentry: 'town_watch',
  night_clerk: 'town_clerk',
  record_keeper: 'town_clerk',
  'manor steward': 'steward',
  house_steward: 'steward',
  ts_celebrant: 'shrine_celebrant',
  ts_acolyte: 'shrine_attendant',
};

/**
 * Roles anyone in town can stand in: the crowd, the neighbour, the one waiting. In a held
 * mortal's scene they are filled by a face she has already met here when there is one,
 * so the smith she bargained with is the bystander at the next scene.
 */
export const ANYONE_ROLES: ReadonlySet<string> = new Set([
  'village_bystander', 'village_neighbor', 'witness', 'first_witness', 'social_onlooker',
  'waiting_supplicant', 'tavern_regular',
]);

/**
 * The standings a town keeps: one named person each, whichever scene asks. Everything not
 * listed (kin such as the pilgrim's father, travellers, challengers, a person in danger,
 * a bandit captain, a part written for one scene) is cast as before: sharing those by place
 * would give two mortals one father and bring the same stranger to town each time.
 */
export const PLACE_STANDINGS: ReadonlySet<string> = new Set([
  'village_elder', 'town_watch', 'town_clerk', 'assize_clerk', 'town_healer', 'steward', 'merchant',
  'forge-master', 'reeve', 'tavern_keeper', 'store_keeper', 'shrine_celebrant', 'shrine_attendant',
  'hedge_priest', 'ferryman', 'bridge_toll_keeper', 'wayside_keeper', 'guild_warden', 'lodge_master',
  'toll_master', 'mint_master', 'works_foreman', 'head_herdsman', 'rite_keeper', 'roof_keeper',
]);

/** A role a held mortal's scene shares by place: a standing (by family) or a crowd role. */
/** She walks with a held mortal (`walksWithHer.ts`, the `walks_as` edge) and is not at her place to be cast. */
function walkedAway(state: Pick<GameState, 'graph'>, nodeId: string): boolean {
  try {
    return state.graph.getIncomingEdges(nodeId, 'walks_as').length > 0;
  } catch {
    return false;
  }
}

export function isPlaceSharedRole(supportRole: string): boolean {
  return ANYONE_ROLES.has(supportRole) || PLACE_STANDINGS.has(placeRoleFamily(supportRole) ?? '');
}

export function placeRoleFamily(supportRole: string | undefined): string | undefined {
  if (supportRole === undefined) return undefined;
  return PLACE_ROLE_FAMILIES[supportRole] ?? supportRole;
}

/** Held by the player's god: the same test as {@link heldMortalIds}, so a rival's mortal makes no place people. */
function isHeldByThread(state: GameState, actorId: string | undefined): boolean {
  if (!actorId || !state.ascendantId) return false;
  try {
    return state.graph.getOutgoingEdges(state.ascendantId, 'thread').some(e => e.target === actorId);
  } catch {
    return false;
  }
}

function circleRng(seed: number, key: string): () => number {
  let h = seed | 0;
  for (let i = 0; i < key.length; i++) h = (Math.imul(31, h) + key.charCodeAt(i)) | 0;
  let x = h | 0;
  return () => {
    x = (x + 0x6d2b79f5) | 0;
    let t = Math.imul(x ^ (x >>> 15), 1 | x);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** "the Elder", "Village Elder", "Town Watch": a job, not a name. It shares a word with the role or starts with "the". */
export function isRoleTitle(name: string, spec: Pick<EncounterSupportActorSpec, 'supportRole' | 'spawnNpcRole'>): boolean {
  if (/^(the|a|an)\s/i.test(name)) return true;
  const roleWords = new Set(`${spec.supportRole} ${spec.spawnNpcRole ?? ''}`.toLowerCase().split(/[^a-z]+/).filter(w => w.length > 2));
  return name.toLowerCase().split(/[^a-z]+/).some(w => roleWords.has(w));
}

/** A proper name for a person of this place; an authored proper name is kept while nobody else in the world bears it. */
function placePersonName(state: GameState, placeId: string, nodeId: string, spec: EncounterSupportActorSpec): string {
  const used = new Set<string>();
  for (const node of state.graph.getNodesByType('actor')) used.add(node.name);
  const authored = spec.spawnName;
  if (authored && !isRoleTitle(authored, spec) && !used.has(authored)) return authored;
  const cultureId = getLocationCultureId(state, placeId);
  const culture = cultureId ? state.graph.getNode(cultureId) : undefined;
  const identity = culture?.properties?.cultureIdentity as CultureIdentity | undefined;
  const signature = culture?.properties?.culturePhoneticSignature as CulturePhoneticSignature | undefined;
  return pickCulturalName(
    identity?.foundationBias ?? '',
    identity?.veneratedSpheres?.[0] ?? '',
    circleRng(state.seed, nodeId),
    used,
    signature,
    cultureId ?? undefined,
    state.tick,
  );
}

/**
 * The holder of `spec.supportRole` in this place for a held mortal's scene: someone living
 * anywhere in the place who already holds the role, else the place's own holder, made once.
 * Null leaves the caller on its usual path.
 */
function resolvePlaceRoleHolder(
  state: GameState,
  templateId: string,
  anchorLocationId: string,
  placementId: string,
  spec: EncounterSupportActorSpec,
  alreadyCast: ReadonlySet<string>,
  /** The families the scene's other roles ask for: a crowd role never takes the scene's own clerk. */
  wantedElsewhere: ReadonlySet<string> = new Set(),
): { nodeId: string; reused: boolean } | null {
  if (!isPlaceSharedRole(spec.supportRole)) return null;
  const placeId = normalizeAnchorLocationId(state, anchorLocationId);
  const held = heldMortalIds(state);
  const usable = (node: { id: string; properties: Record<string, unknown> } | undefined): boolean =>
    !!node && node.properties.actorType === 'individual' && !isAgentGone(node as never) && !isMonster(node as never)
    && !held.has(node.id) && !alreadyCast.has(node.id) && !walkedAway(state, node.id);

  const family = placeRoleFamily(spec.supportRole)!;
  // The caller searched the placement for the exact role; the family may still be there.
  const nodes = [...new Set([placementId, placeId, ...getSublocationsAt(state.graph, placeId).map(n => n.id)])];
  for (const at of nodes) {
    const found = getAllActorsAtLocation(state.graph, at)
      .find(node => usable(node) && placeRoleFamily(node.properties.encounterSupportRole as string | undefined) === family);
    if (found) return { nodeId: found.id, reused: true };
  }

  if (ANYONE_ROLES.has(spec.supportRole)) {
    const known = nodes
      .flatMap(at => getAllActorsAtLocation(state.graph, at))
      .filter(node => usable(node) && node.properties.placeRoleHolder === true
        && !wantedElsewhere.has(String(node.properties.encounterSupportRole)))
      .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    if (known.length > 0) {
      // Which familiar face: fixed by the scene and the role, so a replay casts the same one.
      const pick = Math.floor(circleRng(state.seed, `${templateId}|${placeId}|${spec.key}`)() * known.length);
      return { nodeId: known[pick].id, reused: true };
    }
  }

  for (let n = 0; n < PLACE_ROLE_HOLDERS_MAX; n++) {
    const nodeId = `enc_place_role_${placeId}_${family}_${n}`;
    const existing = state.graph.getNode(nodeId);
    if (existing) {
      if (usable(existing)) return { nodeId, reused: true };
      continue; // dead, gone or already in this scene: the next holder
    }
    materializeWalkOnActor(state, anchorLocationId, placementId, {
      nodeId,
      name: placePersonName(state, placeId, nodeId, spec),
      npcRole: spec.spawnNpcRole,
      supportRole: family,
      factionDefId: spec.factionDefId,
      generatedBy: 'encounter_support_bundle',
      extraProperties: { encounterSupportKey: spec.key, encounterTemplateId: templateId, placeRoleHolder: true, ...(spec.spawnName && isRoleTitle(spec.spawnName, spec) ? { roleTitle: spec.spawnName } : {}) },
    });
    return { nodeId, reused: false };
  }
  return null;
}

function materializeActorSupport(
  state: GameState,
  templateId: string,
  anchorLocationId: string,
  placementId: string,
  spec: EncounterSupportActorSpec,
): string {
  return materializeWalkOnActor(state, anchorLocationId, placementId, {
    nodeId: makeSupportNodeId(templateId, anchorLocationId, spec.key),
    name: spec.spawnName,
    npcRole: spec.spawnNpcRole,
    supportRole: spec.supportRole,
    factionDefId: spec.factionDefId,
    generatedBy: 'encounter_support_bundle',
    extraProperties: {
      encounterSupportKey: spec.key,
      encounterTemplateId: templateId,
    },
  });
}

function resolveActorSupport(
  state: GameState,
  templateId: string,
  anchorLocationId: string,
  bindings: Map<string, EncounterSupportBinding>,
  spec: EncounterSupportActorSpec,
  options: { allowMaterializePreseeded?: boolean; forActorId?: string; bundleFamilies?: ReadonlySet<string> } = {},
): EncounterSupportBinding | null {
  const placementId = spec.preferredLocationKey
    ? bindings.get(spec.preferredLocationKey)?.nodeId
    : anchorLocationId;

  if (!placementId) return null;

  const existingId = findExistingActorSupport(state, placementId, spec, boundActorIds(bindings));
  if (existingId) {
    return {
      key: spec.key,
      nodeId: existingId,
      kind: spec.kind,
      delivery: spec.delivery,
      persistence: spec.persistence,
      reused: true,
    };
  }

  // THR-1545: a property-matched spec is never materialized. The cast system does
  // not mint a monster (`createNamedElite` owns creation); an unmatched key stays
  // unbound, and the fight that names it ends `no_opponent`.
  if (spec.matchProperty) return null;

  if (HELD_SCENES_SHARE_THEIR_PEOPLE && spec.persistence !== 'scene-only' && isHeldByThread(state, options.forActorId)) {
    try {
      const holder = resolvePlaceRoleHolder(state, templateId, anchorLocationId, placementId, spec, boundActorIds(bindings), options.bundleFamilies);
      if (holder) {
        return { key: spec.key, nodeId: holder.nodeId, kind: spec.kind, delivery: spec.delivery, persistence: spec.persistence, reused: holder.reused };
      }
    } catch {
      // Fail-soft: the usual path below.
    }
  }

  if (spec.delivery !== 'lazy-materialize-on-trigger' && !(options.allowMaterializePreseeded && spec.delivery === 'pre-seeded')) {
    return null;
  }

  const supportId = materializeActorSupport(state, templateId, anchorLocationId, placementId, spec);
  return {
    key: spec.key,
    nodeId: supportId,
    kind: spec.kind,
    delivery: spec.delivery,
    persistence: spec.persistence,
    reused: false,
  };
}

// ─── The scored-binder route (THR-1296 §7, slice 6) ──────────────────

/**
 * What the opt-in route needs, and nothing more.
 *
 * Deliberately a narrow struct rather than `SimulationRuntime`: the census and the
 * index both live on the runtime, but importing it here would drag the whole engine
 * session type into a module the content layer's tests construct by hand — and would
 * put `encounterSupportBundle` one edge away from an import cycle through
 * `binding/creationEffects`, which imports {@link materializeWalkOnActor} from here.
 *
 * The caller assembles it (`phaseAgentDecision` has all three to hand). Absent, every
 * template takes the legacy path regardless of its flag — see
 * {@link prepareEncounterSupportBundle}.
 */
export interface EncounterBinderContext {
  /** `npcRole` → holders, for the scarcity term. Null is legal; scarcity reads neutral. */
  readonly census: RoleCensus | null;
  /** The reverse index over `bindings`, so registration stays O(1) on the node. */
  readonly index: BindingIndex;
  /** The durable ledger — `state.strategicState.bindings`. */
  readonly bindings: UndertakingBindingRecord[];
  /**
   * The agent walking into this encounter — the far end of every story tie.
   *
   * Optional because two of the three call sites are debug tools with no agent in
   * hand. When absent the tie term reads 0 for every candidate, which does not skew
   * the board: it removes a term uniformly rather than favouring anyone.
   */
  readonly actorId?: string;
}

/**
 * What the scored route did with one spec — three outcomes, not two.
 *
 * The distinction that matters is between the two failures. `no_answer` means the
 * board could not run (nothing to score, or it threw), so the legacy resolver should
 * try; `unresolved` means the board ran and its answer was "make a new one", which
 * this spec's `delivery` forbids. Collapsing them into a nullable return makes the
 * second one fall through to the legacy matcher — which then binds the very candidate
 * the board declined, with no ledger row, and reads as a successful bind.
 */
type BinderRouteResult =
  | { readonly outcome: 'bound'; readonly binding: EncounterSupportBinding }
  | { readonly outcome: 'unresolved' }
  | { readonly outcome: 'no_answer' };

const UNRESOLVED: BinderRouteResult = { outcome: 'unresolved' };
const NO_ANSWER: BinderRouteResult = { outcome: 'no_answer' };

/**
 * The ledger's `projectId` for an encounter binding.
 *
 * Encounters are not undertakings and have no project, but the ledger is keyed by one.
 * Rather than widen the record, encounters synthesize a stable id from the template and
 * the anchor — stable being the load-bearing word: `prepareEncounterSupportBundle` runs
 * again every time the encounter is offered, so a per-call id would append a fresh
 * ledger row per offer and grow `strategicState.bindings` without bound over a long run.
 */
function encounterBindingProjectId(templateId: string, anchorLocationId: string): string {
  return `enc_${templateId}_${anchorLocationId}`;
}

/**
 * Write the ledger row for a `must-persist` encounter binding, at most once.
 *
 * `scene-only` specs are not registered at all — that is precisely what declaring
 * scene-only *means*, and a ledger row would make a walk-on defer housekeeping.
 *
 * Idempotency is checked through the node's own bucket rather than by scanning the
 * ledger, so re-offering an encounter a hundred times costs a hundred Map lookups
 * instead of a hundred scans of every binding in the world.
 */
function registerEncounterBinding(
  ctx: EncounterBinderContext,
  projectId: string,
  spec: EncounterSupportActorSpec,
  nodeId: string,
  boundRole: string | undefined,
  tick: number,
): void {
  if (spec.persistence !== 'must-persist') return;

  const already = getLiveBindingsForNode(ctx.index, ctx.bindings, nodeId).some(
    record => record.projectId === projectId && record.castKey === spec.key,
  );
  if (already) return;

  registerBinding(ctx.index, ctx.bindings, {
    projectId,
    castKey: spec.key,
    nodeId,
    kind: 'actor',
    persistence: spec.persistence,
    boundRole,
    boundAtTick: tick,
    stepIndex: 0,
    status: 'live',
  });
}

/**
 * Resolve one actor spec through the scored board.
 *
 * Mirrors the legacy resolver's contract exactly where the contract is not what this
 * slice is changing — same placement resolution, same `delivery` gate, same
 * `EncounterSupportBinding` shape — and differs only in *who gets chosen* and in the
 * ledger row that follows.
 *
 * Two deliberate limits:
 *
 * - **Location specs are not routed.** They stay on `resolveLocationSupport`, matching
 *   slice 4's undertaking rule that a stage is *resolved* rather than scored: the
 *   encounter already chose where it plays, so there is no board to score.
 * - **A mint decision materializes a walk-on synchronously**, not through the 1/tick
 *   mint valve. An encounter is being offered *now* and cannot defer a tick for a
 *   birth; the valve exists so undertakings can wait, and undertakings are the thing
 *   that can. So the binder decides *who*, while *what a new one is made of* is
 *   unchanged from today. Registering that walk-on as must-persist is the status quo
 *   plus enforcement, which is the whole claim of this slice — not born-real cast.
 *
 * The three outcomes are kept distinct on purpose — see {@link BinderRouteResult}. A
 * single nullable return conflated "the board had no answer" with "the board's answer
 * was no", and the second one silently became a fallback to the cruder legacy matcher,
 * overriding a decision that had already been made.
 *
 * @param options.allowMaterializePreseeded Mirrors the legacy resolver's flag; it feeds
 *   the binder's `mintAvailable` rather than being re-checked after the decision.
 */
function resolveActorSupportViaBinder(
  state: GameState,
  templateId: string,
  anchorLocationId: string,
  bindings: Map<string, EncounterSupportBinding>,
  spec: EncounterSupportActorSpec,
  binderCtx: EncounterBinderContext,
  options: { allowMaterializePreseeded?: boolean } = {},
): BinderRouteResult {
  const placementId = spec.preferredLocationKey
    ? bindings.get(spec.preferredLocationKey)?.nodeId
    : anchorLocationId;
  // Not the binder's rule to enforce — let the legacy resolver own it, in one place.
  if (!placementId) return NO_ANSWER;

  const projectId = encounterBindingProjectId(templateId, anchorLocationId);

  // The same gate the legacy resolver applies, computed *before* the board runs so it
  // can be handed to the binder rather than second-guessed after.
  const mayMaterialize = spec.delivery === 'lazy-materialize-on-trigger'
    || (options.allowMaterializePreseeded === true && spec.delivery === 'pre-seeded');

  const decision = resolveBinding(
    {
      projectId,
      castKey: spec.key,
      stepIndex: 0,
      actorId: binderCtx.actorId ?? anchorLocationId,
      acceptedRoles: spec.reuseNpcRoles,
      mintRole: spec.spawnNpcRole,
      stageNodeId: placementId,
      excludeNodeIds: new Set([...boundActorIds(bindings), ...heldMortalIds(state)]),
    },
    {
      graph: state.graph,
      census: binderCtx.census,
      tick: state.tick,
      // This is what `mintAvailable` is for, and using it is what keeps the decision
      // in one place. A spec whose `delivery` forbids materializing must not merely
      // have its mint *rejected* after the fact — that would throw away a board that
      // held perfectly good reuse rows, because preferring the mint row is a
      // preference, not a veto (slice 4 measured commodity roles preferring mint
      // ~99.8% of the time even with a role-matched local standing at the stage).
      // Withholding the row instead makes the board return the best real candidate.
      mintAvailable: mayMaterialize,
    },
  );

  if (decision.mode === 'refused') {
    // Only a *broken* board falls back. A board that ran and answered "nobody" is
    // honored: `all_vetoed` means every candidate was rejected, and the legacy matcher
    // would bind one of exactly those, un-ledgered. `no_candidates` means the
    // enumeration — a superset of the legacy scan at this placement — was empty, so a
    // fallback would find nothing anyway.
    return decision.reason === 'binder_error' ? NO_ANSWER : UNRESOLVED;
  }

  if (decision.mode === 'mint') {
    // Unreachable while `mintAvailable` is honored; kept because the binder owns that
    // contract and a silent materialize past the delivery gate is the expensive way to
    // discover it changed.
    if (!mayMaterialize) return UNRESOLVED;

    const supportId = materializeActorSupport(state, templateId, anchorLocationId, placementId, spec);
    registerEncounterBinding(binderCtx, projectId, spec, supportId, spec.spawnNpcRole, state.tick);
    return {
      outcome: 'bound',
      binding: {
        key: spec.key,
        nodeId: supportId,
        kind: spec.kind,
        delivery: spec.delivery,
        persistence: spec.persistence,
        reused: false,
      },
    };
  }

  if (decision.mode === 'modify') {
    applyModifications(state.graph, decision.nodeId, decision.modifications);
  }

  const boundRole = state.graph.getNode(decision.nodeId)?.properties.npcRole as string | undefined;
  registerEncounterBinding(binderCtx, projectId, spec, decision.nodeId, boundRole, state.tick);

  return {
    outcome: 'bound',
    binding: {
      key: spec.key,
      nodeId: decision.nodeId,
      kind: spec.kind,
      delivery: spec.delivery,
      persistence: spec.persistence,
      // `reuse` and `modify` both hand back somebody the world already had. That is
      // what `reused` has always reported, and a modify does not make a new person —
      // it fills a blank on an existing one.
      reused: true,
    },
  };
}

export interface PreparedEncounterSupportBundleResult {
  anchorLocationId: string;
  bindings: EncounterSupportBinding[];
  blocked: EncounterSupportSpec[];
  unresolved: EncounterSupportSpec[];
}

function prepareEncounterSupportBundleInternal(
  state: GameState,
  template: UnifiedActionTemplate,
  targetId: string,
  fallbackLocationId?: string,
  options: { allowMaterializePreseeded?: boolean; binder?: EncounterBinderContext; forActorId?: string } = {},
): PreparedEncounterSupportBundleResult {
  if (!template.supportBundle || template.supportBundle.length === 0) {
    const anchorLocationId = resolveAnchorLocationId(state, targetId, fallbackLocationId);
    return {
      anchorLocationId,
      bindings: [],
      blocked: [],
      unresolved: [],
    };
  }

  const anchorLocationId = resolveAnchorLocationId(state, targetId, fallbackLocationId);
  const bindings = new Map<string, EncounterSupportBinding>();
  const unresolved: EncounterSupportSpec[] = [];
  const blocked: EncounterSupportSpec[] = [];

  for (const spec of template.supportBundle) {
    if (spec.delivery === 'blocked-primitive') {
      blocked.push(spec);
      continue;
    }
    if (spec.kind !== 'location') continue;
    const binding = resolveLocationSupport(state, template.id, anchorLocationId, spec, options);
    if (binding) bindings.set(spec.key, binding);
    else unresolved.push(spec);
  }

  // The opt-in gate. Both halves must hold: the template asks for the board, and the
  // caller supplied one. A template flagged in a context that has no binder (the debug
  // tools, a unit test constructing state by hand) takes the legacy path silently —
  // fail-soft, and the reason the golden test can assert byte-identity by simply
  // omitting the context.
  const useBinder = template.useScoredBinder === true && options.binder !== undefined;
  const legacyOptions = {
    ...options,
    bundleFamilies: new Set(template.supportBundle
      .filter(spec => spec.kind === 'actor' && !ANYONE_ROLES.has(spec.supportRole))
      .map(spec => placeRoleFamily((spec as EncounterSupportActorSpec).supportRole)!)),
  };

  for (const spec of template.supportBundle) {
    if (spec.delivery === 'blocked-primitive') continue;
    if (spec.kind !== 'actor') continue;
    let binding: EncounterSupportBinding | null = null;
    // THR-1545: a `matchProperty` spec is the one shape the scored binder cannot
    // answer — it reads no property match, and its `unresolved` is honoured, so it
    // would refuse the beast. Such a spec always takes the legacy route.
    if (useBinder && !spec.matchProperty) {
      const routed = resolveActorSupportViaBinder(
        state, template.id, anchorLocationId, bindings, spec, options.binder!, options,
      );
      if (routed.outcome === 'bound') binding = routed.binding;
      // `unresolved` is an answer and is honored as one. Only `no_answer` retries on
      // the legacy path, so an opted-in template never resolves *worse* than an
      // un-migrated one (NFP #4) without letting the fallback overrule a real verdict.
      else if (routed.outcome === 'no_answer') {
        binding = resolveActorSupport(state, template.id, anchorLocationId, bindings, spec, legacyOptions);
      }
    } else {
      binding = resolveActorSupport(state, template.id, anchorLocationId, bindings, spec, legacyOptions);
    }
    if (binding) bindings.set(spec.key, binding);
    else unresolved.push(spec);
  }

  return {
    anchorLocationId,
    bindings: template.supportBundle
      .map(spec => bindings.get(spec.key))
      .filter((binding): binding is EncounterSupportBinding => binding != null),
    blocked,
    unresolved,
  };
}

/**
 * @param binder Supply to enable the scored-binder route for templates that opt in
 *   with `useScoredBinder` (THR-1296 §7). Omitted, every template takes the legacy
 *   find-or-mint path regardless of its flag — which is what makes omission the
 *   golden test's control arm.
 */
export function prepareEncounterSupportBundle(
  state: GameState,
  template: UnifiedActionTemplate,
  targetId: string,
  fallbackLocationId?: string,
  binder?: EncounterBinderContext,
  /** Whose scene this is. A held mortal's scene shares its people by place (`HELD_SCENES_SHARE_THEIR_PEOPLE`). */
  forActorId?: string,
): EncounterSupportBinding[] {
  return prepareEncounterSupportBundleInternal(
    state, template, targetId, fallbackLocationId, { binder, forActorId: forActorId ?? binder?.actorId },
  ).bindings;
}

/** @param binder See {@link prepareEncounterSupportBundle}. */
export function prepareEncounterSupportBundleForContext(
  state: GameState,
  template: UnifiedActionTemplate,
  targetId: string,
  fallbackLocationId?: string,
  binder?: EncounterBinderContext,
): PreparedEncounterSupportBundleResult {
  return prepareEncounterSupportBundleInternal(state, template, targetId, fallbackLocationId, {
    allowMaterializePreseeded: true,
    binder,
    forActorId: binder?.actorId,
  });
}
