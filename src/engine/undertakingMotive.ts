// src/engine/undertakingMotive.ts
//
// The destroy motive gate (THR-1297 §2; grammar verdict THR-1281 §4).
//
// A destroy verb that names a `motiveGate` is refused unless the actor holds one of
// the named motives toward whoever owns the target. No motiveless demolition; every
// destroy narratable, which is what doc 4's grievance minting consumes downstream.
//
// This module introduces no relation of its own. Each of the four motives reads a
// mechanism the world already writes:
//
//   grudge            — a `hostile_to` edge minted by a past injury, or an active
//                       grievance naming the owner as its culprit (THR-2279)
//   rivalry           — any other standing `hostile_to` from actor toward owner
//   contested_ambition— actor and owner both actively `pursues` the same ambition node
//   faction_war       — the two factions are declared rivals (`relates_to.isRival`)
//
// NFP #2 (Inspectability): the result names *which* motive licensed the verb, so the
//   trace can say why a razing was allowed rather than only that it was.
// NFP #3 (Determinism): pure reads, no RNG, stable iteration over graph edge order.
// NFP #4 (Fail-soft): a missing node, a malformed edge, or an unowned target all
//   resolve to a refusal reason — never a throw.

import type { WorldGraph } from './graph';
import type { MotiveKind, StrategicActionTemplate, UndertakingObjectHandle } from '../types/strategicAction';
import { getUndertakingObjectType, resolveObjectOwners } from '../data/undertaking-objects';
import { getAgentFaction } from './graphQueries';
import { areFactionsHostile } from './factionNetwork';

/**
 * The `hostile_to` provenance values that mean "a specific past injury" rather than a
 * standing rivalry.
 *
 * `writeGrudge` (band opposition) stamps `cause: 'group_engagement'`. The other two
 * `hostile_to` writers stamp their provenance under *different* keys — excommunication
 * uses `reason`, mentorship severance uses `basis` — so this reader checks all three
 * rather than assuming one. That key divergence is a real inconsistency in the edge's
 * writers; it is read around here rather than migrated, because renaming a live edge
 * property is a destructive change and this gate only needs to classify.
 */
const GRUDGE_PROVENANCE = new Set([
  'group_engagement', 'mentorship_break', 'grievance_cooled',
  // THR-1430: a plot that failed is the plainest injury there is, and the survivor's
  // hostility must read as a grudge — so the target may one day plot back. Reading it
  // as mere rivalry would leave the person who was nearly murdered without a licence.
  'attempted_killing',
  // THR-1438: being deposed by one of your own, and being reached for by someone who
  // wanted your seat. Both are injuries with a name on them — unlike `old_quarrel`,
  // which is history nobody watched — so both license the plot in return. The whole
  // point of a mutiny is that the deposed commander now has a reason.
  'command_seized',
  'usurpation_failed',
  // THR-1548: a fight that drew blood (the mauled face). Without it here the gate
  // would read the edge as a rivalry and the one who was struck down would hold no
  // licence to answer it.
  'blood_drawn',
  // 2026-12-09: a threaded mortal lost a scene to a named opponent (`lossMark.ts`).
  // Either of them may answer it.
  'scene_lost',
]);

const HOSTILE_PROVENANCE_KEYS = ['cause', 'reason', 'basis'] as const;

/** Why a destroy candidate was allowed, or why it was not. */
export interface MotiveGateResult {
  readonly allowed: boolean;
  /** The motive that licensed the verb — set only when `allowed`. */
  readonly motive?: MotiveKind;
  /** The owner the motive is held toward — set only when `allowed`. */
  readonly ownerId?: string;
  /**
   * How many owners the target had. `0` means the refusal is "nobody owns this", which
   * reads very differently from "the actor has no quarrel with the owner" and is worth
   * separating in the trace.
   */
  readonly ownerCount: number;
  /**
   * The object type un-gated this verb for the actor's relation to the holder
   * (THR-1436 — the cure for an ally). Set only when `allowed` through that door; the
   * board records it as `gate_exempt:<reason>` so a skipped gate is as visible as a
   * refused one.
   */
  readonly exempt?: string;
}

const ALLOWED_UNGATED: MotiveGateResult = { allowed: true, ownerCount: 0 };

/**
 * Who has a claim on this node today.
 *
 * Reads the three claim edges: `controls` (faction territory and strategic control),
 * `commanded_by` (group-family leadership), and `owns` (personal holdings). This is the
 * single place that knows about them — every caller asks through here rather than
 * walking edges itself.
 *
 * The `owns` arm landed with THR-1298, closing the gap this docblock had promised since
 * slice 2. Without it an agent-owned holding was invisible to the motive gate *and* to
 * grievance attribution: a razing of someone's own workshop resolved to "nobody owns
 * this", which both refused the destroy and left the harm with no victim to mint from.
 * `owns` runs actor → node (single writer, `holdings.ts`), so owners are the sources of
 * the *incoming* edges — the opposite direction from `commanded_by` below it.
 *
 * Returns actor ids in graph edge order, deduplicated.
 */
export function resolveTargetOwners(graph: WorldGraph, targetNodeId: string): readonly string[] {
  const owners = new Set<string>();
  try {
    for (const edge of graph.getIncomingEdges(targetNodeId, 'controls')) {
      if (edge.source !== targetNodeId) owners.add(edge.source);
    }
    for (const edge of graph.getOutgoingEdges(targetNodeId, 'commanded_by')) {
      if (edge.target !== targetNodeId) owners.add(edge.target);
    }
    for (const edge of graph.getIncomingEdges(targetNodeId, 'owns')) {
      if (edge.source !== targetNodeId) owners.add(edge.source);
    }
    // THR-1392: an attachment is held by `possesses`, not `owns` — without this arm
    // every attachment read as unowned and `undo × attachment` was refused by
    // construction. Holder → object, like `owns`.
    for (const edge of graph.getIncomingEdges(targetNodeId, 'possesses')) {
      if (edge.source !== targetNodeId) owners.add(edge.source);
    }
  } catch {
    // Fail-soft: an unreadable graph answers "unowned", which refuses the destroy.
    // Refusing a razing we cannot justify is the safe direction of this failure.
  }
  return [...owners];
}

/**
 * Whether `actorId` holds `motive` toward `ownerId`.
 *
 * Order matters for the two `hostile_to` motives: grudge is the more specific reading
 * of the same edge, so a caller that accepts both gets `grudge` named when the edge
 * carries an injury provenance and `rivalry` when it does not.
 */
export function holdsMotive(
  graph: WorldGraph,
  actorId: string,
  ownerId: string,
  motive: MotiveKind,
): boolean {
  if (actorId === ownerId) return false;

  switch (motive) {
    case 'grudge':
      // THR-2279: an active grievance against the owner is the plainest injury there
      // is. It writes no `hostile_to` until it cools (`grievance_cooled`), so without
      // this arm the vendetta could not license a move against the one person it is
      // about — measured, 0 of 14 revenge undertakings struck the culprit.
      return hostileEdges(graph, actorId, ownerId).some(isInjuryProvenance)
        || holdsActiveGrievanceAgainst(graph, actorId, ownerId);

    case 'rivalry':
      return hostileEdges(graph, actorId, ownerId).some(props => !isInjuryProvenance(props));

    case 'contested_ambition':
      return sharesActiveAmbition(graph, actorId, ownerId);

    case 'faction_war': {
      const actorFaction = getAgentFaction(graph, actorId)?.faction.id;
      const ownerFaction = getAgentFaction(graph, ownerId)?.faction.id;
      // The owner may *be* a faction rather than belong to one — territory is held by
      // faction nodes, so this is the common case, not an edge case.
      return areFactionsHostile(graph, actorFaction ?? actorId, ownerFaction ?? ownerId);
    }

    default:
      // An unknown motive licenses nothing. The registry's schema gate rejects one at
      // build time; this arm is the runtime half of the same refusal.
      return false;
  }
}

/**
 * Evaluate a template's motive gate against a concrete target.
 *
 * An ungated template is allowed unconditionally — the gate is opt-in, which is what
 * keeps this additive over the 42 templates that never needed it.
 */
export function evaluateMotiveGate(
  graph: WorldGraph,
  actorId: string,
  targetNodeId: string,
  template: StrategicActionTemplate,
  /**
   * The object the undertaking acts on (THR-1392). When set, owners are read through
   * the object type's own `ownedVia` — an edge object (a mark) is held by its source,
   * which no node walk can answer.
   */
  objectHandle?: UndertakingObjectHandle,
  /**
   * An owner to test first (THR-2279): the culprit of the grievance the actor is
   * walking. A target held by several owners then names the culprit as the victim
   * rather than whichever owner comes first in edge order. Ignored when it is not
   * among the owners.
   */
  preferredOwnerId?: string,
): MotiveGateResult {
  const gate = template.motiveGate;
  if (!gate || gate.length === 0) return ALLOWED_UNGATED;

  // THR-1436: a type may un-gate one verb for a relation the actor holds toward the
  // holder — curing an ally's wound needs no quarrel. Consulted before the owner walk
  // and fails closed: a reader that throws or answers nothing leaves the gate standing.
  if (objectHandle) {
    const exempt = resolveGateExemption(graph, actorId, template, objectHandle);
    if (exempt) {
      return { allowed: true, ownerCount: resolveHandleOwners(graph, objectHandle, template).length, exempt };
    }
  }

  const owners = objectHandle
    ? resolveHandleOwners(graph, objectHandle, template)
    : resolveTargetOwners(graph, targetNodeId);
  if (owners.length === 0) {
    // Nobody holds this, so there is nobody the destruction is aimed at. A gated verb
    // asked for a reason and the world supplied none, so it is refused — a destroy
    // that should have fired costs a candidate, one that fires unaimed costs the
    // chronicle its "why".
    return { allowed: false, ownerCount: 0 };
  }

  const ordered = preferredOwnerId && owners.includes(preferredOwnerId)
    ? [preferredOwnerId, ...owners.filter(o => o !== preferredOwnerId)]
    : owners;
  for (const ownerId of ordered) {
    for (const motive of gate) {
      if (holdsMotive(graph, actorId, ownerId, motive)) {
        return { allowed: true, motive, ownerId, ownerCount: owners.length };
      }
    }
  }

  return { allowed: false, ownerCount: owners.length };
}

/**
 * Owners of an object handle, through its type when the template names one and
 * through the node walk otherwise (a node handle on a legacy template).
 */
function resolveHandleOwners(
  graph: WorldGraph,
  handle: UndertakingObjectHandle,
  template: StrategicActionTemplate,
): readonly string[] {
  const rule = template.targetRule;
  const type = rule.type === 'object' ? getUndertakingObjectType(rule.objectTypeId) : undefined;
  if (type) return resolveObjectOwners(graph, type, handle);
  return handle.kind === 'node' ? resolveTargetOwners(graph, handle.nodeId) : [];
}

/**
 * The reason a type's per-verb exemption gives for skipping the gate, or `null`.
 * Only a cell (a template carrying its `cellVariant`) can be exempted, and only by
 * the type it acts on; a legacy template has no door here.
 */
function resolveGateExemption(
  graph: WorldGraph,
  actorId: string,
  template: StrategicActionTemplate,
  handle: UndertakingObjectHandle,
): string | null {
  const rule = template.targetRule;
  const variant = template.cellVariant;
  if (!variant || rule.type !== 'object') return null;
  const test = getUndertakingObjectType(rule.objectTypeId)?.gateExemption?.[variant];
  if (!test) return null;
  try {
    return test(graph, actorId, handle);
  } catch {
    return null;
  }
}

// ─── Readers ────────────────────────────────────────────────────────

/**
 * The culprit of the active grievance `actorId` pursues through `ambitionTemplateId`,
 * when that culprit is still in the world (THR-2279). `undefined` for an ordinary
 * ambition, a grievance with no named hand, or a culprit who is gone — the avenger's
 * other quarrels then stand as before. Reads the edge directly rather than through
 * `grievanceLifecycle` to keep the candidate walk free of that module's imports.
 */
export function activeGrievanceCulprit(
  graph: WorldGraph,
  actorId: string,
  ambitionTemplateId: string,
): string | undefined {
  try {
    for (const e of graph.getOutgoingEdges(actorId, 'pursues')) {
      if (e.properties?.grievance !== true || e.properties.status !== 'active') continue;
      if (graph.getNode(e.target)?.properties?.templateId !== ambitionTemplateId) continue;
      const culpritId = e.properties.culpritAgentId;
      if (typeof culpritId !== 'string') return undefined;
      const culprit = graph.getNode(culpritId);
      const props = culprit?.properties as Record<string, unknown> | undefined;
      if (!culprit || props?.deceased === true || props?.status === 'dead') return undefined;
      return culpritId;
    }
  } catch {
    // Fail-soft: no preference.
  }
  return undefined;
}

/**
 * Whether `actorId` holds an active grievance naming `culpritId` (THR-2279). Reads the
 * actor's `pursues` edges directly — the grievance state lives on the edge. Fail-soft:
 * an unreadable graph answers `false`.
 */
export function holdsActiveGrievanceAgainst(
  graph: WorldGraph,
  actorId: string,
  culpritId: string,
): boolean {
  try {
    return graph.getOutgoingEdges(actorId, 'pursues').some(
      e => e.properties?.grievance === true
        && e.properties.status === 'active'
        && e.properties.culpritAgentId === culpritId,
    );
  } catch {
    return false;
  }
}

function hostileEdges(
  graph: WorldGraph,
  actorId: string,
  ownerId: string,
): readonly Record<string, unknown>[] {
  try {
    return graph.getOutgoingEdges(actorId, 'hostile_to')
      .filter(e => e.target === ownerId)
      .map(e => e.properties as Record<string, unknown>);
  } catch {
    return [];
  }
}

/**
 * Whether a `hostile_to` edge's provenance names an injury (a grudge) rather than
 * friction. Exported for the fight block's Old wound advantage (THR-1543), which
 * reads "an injury-class grudge" by this same set rather than a second copy of it.
 */
export function isInjuryProvenance(properties: Record<string, unknown>): boolean {
  return HOSTILE_PROVENANCE_KEYS.some(key => {
    const value = properties[key];
    return typeof value === 'string' && GRUDGE_PROVENANCE.has(value);
  });
}

/**
 * Two actors actively pursuing the same ambition node.
 *
 * `pursues` targets an ambition node, so "overlapping" is node identity rather than a
 * milestone-name comparison: two agents on the same ambition node are competing for
 * the same thing by construction. Both sides must be `active` — a resolved ambition is
 * a memory, not a contest.
 */
function sharesActiveAmbition(graph: WorldGraph, actorId: string, ownerId: string): boolean {
  const activeTargets = (id: string): Set<string> => {
    const set = new Set<string>();
    try {
      for (const edge of graph.getOutgoingEdges(id, 'pursues')) {
        if (edge.properties.status === 'active') set.add(edge.target);
      }
    } catch {
      // Fail-soft: unreadable ambitions contest nothing.
    }
    return set;
  };

  const mine = activeTargets(actorId);
  if (mine.size === 0) return false;
  for (const target of activeTargets(ownerId)) {
    if (mine.has(target)) return true;
  }
  return false;
}
