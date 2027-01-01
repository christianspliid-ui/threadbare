/**
 * NPC Graduation — importance tracking and spotlight tier promotion.
 *
 * When an NPC's importance score crosses a threshold, they are promoted
 * to a higher tier with richer properties. This enables emergent narrative
 * significance: background characters rise to prominence through play.
 *
 * Design doc: NPC Framework v1
 * NFP: Tunability (thresholds from NPC_CONSTANTS), Determinism (seeded PRNG per actor),
 *      Fail-soft (no-op on missing nodes/legacy nodes), Inspectability (NpcGraduatedEvent).
 */

import { genderForArchetype } from '../data/portrait-assets';
import type { WorldGraph } from './graph';
import type { GameState } from '../types/gameState';
import { NPC_CONSTANTS, NPC_ROLE_REACH_MAP } from '../types/npc';
import type { SpotlightTier, NpcRole } from '../types/npc';
import { REACH_DOMAINS } from '../types/traits';
import type { ReachDomain } from '../types/traits';
import { VALUE_PAIRS } from '../types/agent';
import type { AxiologicalProfile } from '../types/agent';
import { NARRATIVE_ARCHETYPES } from '../data/archetype-content';
import { DEFAULT_REPUTATION } from '../types/disposition';
import { isMonster } from './monsters/isMonster';
// A call-time cycle (spotlightPull imports hydrateToTier / demoteToTier from here); neither
// module touches the other's exports at load, so the ring is inert.
import { admitToSpotlight, collectBusyActorIds } from './spotlightPull';
import { NOTABLE_GRADUATION_BUDGETED } from '../data/agent-behavior-constants';
import { NOTABLE_ORIGIN_WORLDGEN } from '../data/worldgen-living-constants';

// ─── Seeded PRNG ──────────────────────────────────────────────────────────────

function mulberry32(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Simple string hash for deterministic per-actor PRNG seeding */
function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  }
  return h;
}

// ─── Types ────────────────────────────────────────────────────────────────────

/** Emitted when an NPC is promoted to a higher spotlight tier. */
export interface NpcGraduatedEvent {
  type: 'npc_graduated';
  id: string;
  tick: number;
  message: string;
  significance: number;
  actorId: string;
  fromTier: 'ambient' | 'notable' | 'spotlight';
  toTier: 'notable' | 'spotlight';
  trigger: 'threshold' | 'player_action' | 'story_event';
  reason: string;
  importance: number;
}

// ─── Importance source delta table (NFP #1: all numbers named) ───────────────

type ImportanceSource =
  | 'player_action'
  | 'encounter_reference'
  | 'edge_created'
  | 'trait_gained'
  | 'location_contested';

const IMPORTANCE_DELTAS: Record<ImportanceSource, number> = {
  player_action:       NPC_CONSTANTS.IMPORTANCE_PLAYER_ACTION,
  encounter_reference: NPC_CONSTANTS.IMPORTANCE_ENCOUNTER_REFERENCE,
  edge_created:        NPC_CONSTANTS.IMPORTANCE_EDGE_CREATED,
  trait_gained:        NPC_CONSTANTS.IMPORTANCE_TRAIT_GAINED,
  location_contested:  NPC_CONSTANTS.IMPORTANCE_LOCATION_CONTESTED,
};

// ─── Role → wealth lookup (NFP #1) ───────────────────────────────────────────

/**
 * Exported for the binder's mint path (THR-1296 §5): a minted inhabitant is born at
 * `notable` fidelity, and the plan's contract is that it reuses the graduation
 * generators rather than inventing a parallel wealth table.
 */
export const ROLE_WEALTH: Record<string, number> = {
  merchant:       60,
  trader:         55,
  noble:          70,
  innkeeper:      40,
  smith:          45,
  guard:          25,
  guard_captain:  35,
  healer:         30,
  priest:         20,
  // New roles
  mercenary:      40,
  spellsword:     35,
  paladin:        30,
  alchemist:      50,
  assassin:       45,
  burglar:        30,
  hexer:          15,
  warmage:        35,
  enchanter:      55,
  illusionist:    30,
  bard:           35,
  marshal:        40,
  sage:           25,
  monk:           10,
  hunter:         20,
  warrior_priest: 20,
  chaplain:       25,
  exorcist:       20,
  oracle:         15,
};
/** Wealth for a role the table does not name. Exported alongside `ROLE_WEALTH`. */
export const DEFAULT_WEALTH = 20;

// ─── Tier ordering (for comparison) ──────────────────────────────────────────

const TIER_ORDER: Record<SpotlightTier, number> = {
  ambient:   0,
  notable:   1,
  spotlight: 2,
};

function pickNarrativeArchetypeId(rng: () => number): string {
  const archetype = NARRATIVE_ARCHETYPES[Math.floor(rng() * NARRATIVE_ARCHETYPES.length)];
  return archetype?.id ?? 'wanderer';
}

// ─── bumpImportance ───────────────────────────────────────────────────────────

/**
 * Increment the importance property on an NPC node.
 * No-op for spotlight agents or legacy nodes (no spotlightTier property).
 */
export function bumpImportance(
  graph: WorldGraph,
  actorId: string,
  source: ImportanceSource,
): void {
  const node = graph.getNode(actorId);
  if (!node) return;

  const tier = node.properties.spotlightTier as SpotlightTier | undefined;
  // No-op for legacy nodes (no spotlightTier) or already-spotlight agents
  if (tier === undefined || tier === 'spotlight') return;

  const current = (node.properties.importance as number | undefined) ?? 0;
  const delta = IMPORTANCE_DELTAS[source];
  graph.updateNode(actorId, {
    properties: { importance: current + delta },
  });
}

// ─── Role-aware capability generation ─────────────────────────────────────────

/**
 * Generate domainCapabilities weighted by role reach affinity.
 * Primary reach gets the highest scores, secondary gets moderate, others get low.
 *
 * Exported for the binder's mint path (THR-1296 §5). This is the scale
 * `computeCapability`'s sigmoid expects — a mint generated on any other scale fails
 * every reach floor silently, which is exactly what today's support mints do.
 */
export function generateRoleCapabilities(
  rng: () => number,
  affinity: { primary: ReachDomain; secondary: ReachDomain } | undefined,
  tier: 'notable' | 'spotlight',
): Record<string, number> {
  const caps: Record<string, number> = {};

  if (tier === 'notable') {
    for (const domain of REACH_DOMAINS) {
      if (affinity && domain === affinity.primary) {
        caps[domain] = NPC_CONSTANTS.NOTABLE_PRIMARY_BASE +
          Math.floor(rng() * NPC_CONSTANTS.NOTABLE_PRIMARY_RANGE);
      } else if (affinity && domain === affinity.secondary) {
        caps[domain] = NPC_CONSTANTS.NOTABLE_SECONDARY_BASE +
          Math.floor(rng() * NPC_CONSTANTS.NOTABLE_SECONDARY_RANGE);
      } else {
        caps[domain] = NPC_CONSTANTS.NOTABLE_OTHER_BASE +
          Math.floor(rng() * NPC_CONSTANTS.NOTABLE_OTHER_RANGE);
      }
    }
  } else {
    // Direct spotlight (no notable step): combine notable + spotlight ranges
    for (const domain of REACH_DOMAINS) {
      if (affinity && domain === affinity.primary) {
        caps[domain] = NPC_CONSTANTS.NOTABLE_PRIMARY_BASE +
          Math.floor(rng() * NPC_CONSTANTS.NOTABLE_PRIMARY_RANGE) +
          NPC_CONSTANTS.SPOTLIGHT_PRIMARY_BOOST +
          Math.floor(rng() * NPC_CONSTANTS.SPOTLIGHT_PRIMARY_RANGE);
      } else if (affinity && domain === affinity.secondary) {
        caps[domain] = NPC_CONSTANTS.NOTABLE_SECONDARY_BASE +
          Math.floor(rng() * NPC_CONSTANTS.NOTABLE_SECONDARY_RANGE) +
          NPC_CONSTANTS.SPOTLIGHT_SECONDARY_BOOST +
          Math.floor(rng() * NPC_CONSTANTS.SPOTLIGHT_SECONDARY_RANGE);
      } else {
        caps[domain] = NPC_CONSTANTS.NOTABLE_OTHER_BASE +
          Math.floor(rng() * NPC_CONSTANTS.NOTABLE_OTHER_RANGE) +
          NPC_CONSTANTS.SPOTLIGHT_OTHER_BOOST +
          Math.floor(rng() * NPC_CONSTANTS.SPOTLIGHT_OTHER_RANGE);
      }
    }
  }

  return caps;
}

/**
 * Boost existing capabilities when promoting to spotlight tier.
 * Applies role-weighted boosts: primary reach gets the biggest bump.
 */
function boostCapabilities(
  rng: () => number,
  existing: Record<ReachDomain, number>,
  affinity: { primary: ReachDomain; secondary: ReachDomain } | undefined,
): Record<string, number> {
  const caps: Record<string, number> = {};

  for (const domain of REACH_DOMAINS) {
    const base = existing[domain] ?? 0;
    if (affinity && domain === affinity.primary) {
      caps[domain] = Math.min(100, base +
        NPC_CONSTANTS.SPOTLIGHT_PRIMARY_BOOST +
        Math.floor(rng() * NPC_CONSTANTS.SPOTLIGHT_PRIMARY_RANGE));
    } else if (affinity && domain === affinity.secondary) {
      caps[domain] = Math.min(100, base +
        NPC_CONSTANTS.SPOTLIGHT_SECONDARY_BOOST +
        Math.floor(rng() * NPC_CONSTANTS.SPOTLIGHT_SECONDARY_RANGE));
    } else {
      caps[domain] = Math.min(100, base +
        NPC_CONSTANTS.SPOTLIGHT_OTHER_BOOST +
        Math.floor(rng() * NPC_CONSTANTS.SPOTLIGHT_OTHER_RANGE));
    }
  }

  return caps;
}

// ─── hydrateToTier ────────────────────────────────────────────────────────────

/**
 * Promote an NPC by adding missing properties for the target tier.
 * Does not downgrade — if current tier >= target tier, this is a no-op.
 */
export function hydrateToTier(
  graph: WorldGraph,
  actorId: string,
  targetTier: 'notable' | 'spotlight',
  rng: () => number,
): void {
  const node = graph.getNode(actorId);
  if (!node) return;

  const currentTier = (node.properties.spotlightTier as SpotlightTier | undefined) ?? 'ambient';

  // No-op if already at or above the target tier
  if (TIER_ORDER[currentTier] >= TIER_ORDER[targetTier]) return;

  const updates: Record<string, unknown> = {
    spotlightTier: targetTier,
  };

  const role = (node.properties.npcRole as NpcRole | undefined) ?? undefined;
  const affinity = role ? NPC_ROLE_REACH_MAP[role] : undefined;

  // For notable or spotlight: generate axiological profile if missing
  if (targetTier === 'notable' || targetTier === 'spotlight') {
    if (typeof node.properties.narrativeArchetype !== 'string') {
      updates.narrativeArchetype = pickNarrativeArchetypeId(rng);
      if (typeof node.properties.gender !== 'string') Object.assign(updates, genderForArchetype(updates.narrativeArchetype as string));
    }

    if (!node.properties.axiologicalProfile) {
      const profile: Partial<AxiologicalProfile> = {};
      for (const pair of VALUE_PAIRS) {
        // Random float in [-1, 1]
        profile[pair] = rng() * 2 - 1;
      }
      updates.axiologicalProfile = profile as AxiologicalProfile;
    }

    // Set wealth based on role if missing
    if (node.properties.wealth === undefined) {
      const roleStr = (node.properties.npcRole as string | undefined) ?? '';
      updates.wealth = ROLE_WEALTH[roleStr] ?? DEFAULT_WEALTH;
    }

    // Seed reputationScore if missing (THR-1304 #4).
    //
    // `DEFAULT_REPUTATION`, not 0. Every other writer in the engine seeds this field to
    // `DEFAULT_REPUTATION`, and every reader defaults a missing value to the same — so
    // stamping 0 here made graduation *worse* than leaving the field absent. Concretely:
    // 0 is below `LOW_REP_THRESHOLD` (0.1), which is the deaths loop's own predicate, so
    // promoting a walk-on to notable handed it a `DEATH_CHANCE_LOW_REP` roll every tick
    // from that moment on. Nothing in the graduation path intends to mark an NPC for death.
    if (node.properties.reputationScore === undefined) {
      updates.reputationScore = DEFAULT_REPUTATION;
    }

    // Generate role-aware domainCapabilities at notable tier
    if (!node.properties.domainCapabilities) {
      updates.domainCapabilities = generateRoleCapabilities(rng, affinity, 'notable');
    }
  }

  // For spotlight: boost existing domainCapabilities and set cooperationStrategy
  if (targetTier === 'spotlight') {
    // Boost existing capabilities (from notable tier or freshly generated above)
    const existing = (node.properties.domainCapabilities ?? updates.domainCapabilities) as
      Record<ReachDomain, number> | undefined;
    if (existing) {
      updates.domainCapabilities = boostCapabilities(rng, existing, affinity);
    } else {
      // Edge case: direct promotion to spotlight without notable step
      updates.domainCapabilities = generateRoleCapabilities(rng, affinity, 'spotlight');
    }

    // THR-1304 #3: `'tit-for-tat'` is the canonical spelling — it is the `CooperationStrategy`
    // union member, the key in `COOPERATION_STRATEGIES`, `VALID_COOPERATION_STRATEGIES`, the
    // game-theory weight tables and the backstory pools, and the label the UI looks up. The
    // underscore spelling matched none of them, so a graduated NPC's strategy fell through
    // every one of those lookups and read as unknown.
    if (!node.properties.cooperationStrategy) {
      updates.cooperationStrategy = 'tit-for-tat';
    }
  }

  graph.updateNode(actorId, { properties: updates });
}

// ─── demoteToTier ─────────────────────────────────────────────────────────────

/**
 * Step a mortal back to a lower tier — the sibling `hydrateToTier` never had (THR-1348).
 *
 * Writes `spotlightTier` **only**. Everything hydration minted on the way up — profile,
 * capabilities, wealth, reputation, cooperation strategy — stays on the node (NFP #6):
 * a demoted mortal's capabilities are theirs, and a later re-promotion is a no-op on
 * those fields. Fail-soft: a missing node, a non-individual, or a mortal already at or
 * below the target is a no-op and returns false.
 */
export function demoteToTier(
  graph: WorldGraph,
  actorId: string,
  targetTier: 'ambient' | 'notable',
): boolean {
  const node = graph.getNode(actorId);
  if (!node || node.properties.actorType !== 'individual') return false;

  const currentTier = (node.properties.spotlightTier as SpotlightTier | undefined) ?? 'spotlight';
  if (TIER_ORDER[currentTier] <= TIER_ORDER[targetTier]) return false;

  graph.updateNode(actorId, { properties: { spotlightTier: targetTier } });
  return true;
}

/**
 * True when a `relates_to` edge was earned in play and counts toward
 * SPOTLIGHT_MIN_EDGES. THR-1630: ties seeded at world creation (`origin: 'worldgen'`)
 * never count. THR-2029: an echo heir's kin tie is one of those.
 */
export function isEarnedTie(edge: { properties: Record<string, unknown> }): boolean {
  return edge.properties.origin !== NOTABLE_ORIGIN_WORLDGEN;
}

// ─── phaseNpcGraduation ───────────────────────────────────────────────────────

/**
 * Scan all NPC actor nodes and promote those whose importance crosses tier thresholds.
 *
 * Phase 2.38 in the orchestrator tick loop.
 * Returns NpcGraduatedEvent[] for each promotion that occurred this tick.
 * Newly promoted actors are not re-evaluated in the same tick.
 */
export function phaseNpcGraduation(
  state: GameState,
  options: { budgeted?: boolean } = {},
): NpcGraduatedEvent[] {
  const events: NpcGraduatedEvent[] = [];
  const budgeted = options.budgeted ?? NOTABLE_GRADUATION_BUDGETED;

  const actorNodes = state.graph.getNodesByType('actor');
  // THR-1653: built once, only if some notable qualifies — graduation is rare.
  let busyActorIds: Set<string> | null = null;
  // A mortal stepped back by this tick's admissions is not re-tested this tick: the
  // snapshot above would otherwise read them as notable and swap them straight back.
  const steppedBack = new Set<string>();

  for (const actor of actorNodes) {
    if (steppedBack.has(actor.id)) continue;
    const tier = actor.properties.spotlightTier as SpotlightTier | undefined;
    // Skip spotlight agents and legacy nodes
    if (tier === undefined || tier === 'spotlight') continue;
    // THR-1544 — a lair's monster is never promoted into the mortal tiers.
    if (isMonster(actor)) continue;

    const importance = (actor.properties.importance as number | undefined) ?? 0;

    // Seeded PRNG for this actor (deterministic, per-actor)
    const rng = mulberry32(state.seed + hashString(actor.id) * 71);

    if (tier === 'ambient' && importance >= NPC_CONSTANTS.NOTABLE_THRESHOLD) {
      // Promote ambient → notable
      hydrateToTier(state.graph, actor.id, 'notable', rng);

      events.push({
        type: 'npc_graduated',
        id: `npc_grad_${state.tick}_${actor.id}`,
        tick: state.tick,
        message: `${actor.name} has risen to prominence as a notable figure.`,
        significance: 0.5,
        actorId: actor.id,
        fromTier: 'ambient',
        toTier: 'notable',
        trigger: 'threshold',
        reason: `importance ${importance} >= ${NPC_CONSTANTS.NOTABLE_THRESHOLD}`,
        importance,
      });
    } else if (tier === 'notable' && importance >= NPC_CONSTANTS.SPOTLIGHT_THRESHOLD) {
      // Check edge count: outgoing + incoming relates_to edges *earned in play*.
      // THR-1630: ties seeded at worldgen (`origin: 'worldgen'`) never count — the
      // people web gives every hero's kin, friend and rival three edges at t0, and
      // letting those cross SPOTLIGHT_MIN_EDGES would make deciders out of seeding
      // (THR-1592 measured +87–115% tick cost that way).
      const outEdges = state.graph.getOutgoingEdges(actor.id, 'relates_to').filter(isEarnedTie);
      const inEdges = state.graph.getIncomingEdges(actor.id, 'relates_to').filter(isEarnedTie);
      const edgeCount = outEdges.length + inEdges.length;

      if (edgeCount >= NPC_CONSTANTS.SPOTLIGHT_MIN_EDGES) {
        // Promote notable → spotlight. THR-1653: through the one attention budget
        // (THR-1348) — swap, else overflow, else refused `budget` and left notable to be
        // re-tested next tick. Nothing is lost by a refusal.
        let demotedNote = '';
        if (budgeted) {
          busyActorIds ??= collectBusyActorIds(state);
          const admit = admitToSpotlight(state.graph, actor.id, state.tick, 'graduation', {
            rng,
            busyActorIds,
            followedAgentIds: state.followedAgentIds ?? [],
            projects: state.strategicState?.projects ?? [],
          });
          if (!admit.admitted) continue;
          if (admit.demotedId !== null) {
            steppedBack.add(admit.demotedId);
            demotedNote = `; ${admit.demotedId} stepped back (${admit.demotedReason ?? 'swap'})`;
          } else {
            demotedNote = '; overflow';
          }
        } else {
          hydrateToTier(state.graph, actor.id, 'spotlight', rng);
        }

        events.push({
          type: 'npc_graduated',
          id: `npc_grad_${state.tick}_${actor.id}`,
          tick: state.tick,
          message: `${actor.name} has become a fully realized spotlight agent.`,
          significance: 0.7,
          actorId: actor.id,
          fromTier: 'notable',
          toTier: 'spotlight',
          trigger: 'threshold',
          reason: `importance ${importance} >= ${NPC_CONSTANTS.SPOTLIGHT_THRESHOLD}, edges ${edgeCount} >= ${NPC_CONSTANTS.SPOTLIGHT_MIN_EDGES}${demotedNote}`,
          importance,
        });
      }
    }
  }

  return events;
}
