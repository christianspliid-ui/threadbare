/**
 * Ambition Boost — scores action candidates higher when they align
 * with the actor's active ambitions' reach affinities.
 */
import type { ActionCandidate } from '../types/agent';
import type { ReachDomain } from '../types/traits';
import type { AmbitionPriority } from '../types/ambition';
import type { WorldGraph } from './graph';

export const PRIMARY_AMBITION_WEIGHT = 0.6;
export const SECONDARY_AMBITION_WEIGHT = 0.2;

export interface ActiveAmbitionForScoring {
  reachAffinity: Partial<Record<ReachDomain, number>>;
  priority: AmbitionPriority;
}

/**
 * The actor's **active** ambitions, read off their `pursues` edges (THR-2279: the one
 * reader both scoring paths share). A completed or abandoned edge is skipped — a
 * finished want stops pulling. A missing priority reads as secondary; a missing node
 * or `reachAffinity` is skipped or empty (fail-soft).
 */
export function readActiveAmbitionsForScoring(
  graph: WorldGraph,
  actorId: string,
): ActiveAmbitionForScoring[] {
  const ambitions: ActiveAmbitionForScoring[] = [];
  for (const edge of graph.getOutgoingEdges(actorId, 'pursues')) {
    if (edge.properties?.status !== 'active') continue;
    const ambitionNode = graph.getNode(edge.target);
    if (!ambitionNode) continue;
    ambitions.push({
      reachAffinity: (ambitionNode.properties?.reachAffinity ?? {}) as Partial<Record<ReachDomain, number>>,
      priority: edge.properties?.priority === 'primary' ? 'primary' : 'secondary',
    });
  }
  return ambitions;
}

/**
 * The pull a pursued reach gets when the actor's ambition wants it the most: a
 * primary want at affinity 1.0 (THR-2279). The encounter path pays its full
 * `AMBITION_REACH_BOOST` at this pull and proportionally less below it.
 */
export const AMBITION_FULL_PULL = PRIMARY_AMBITION_WEIGHT;

/**
 * The one ambition-to-reach rule (THR-2279): how hard an actor's active ambitions
 * pull toward `reach`. Sums `weight(priority) × reachAffinity[reach]`, so the main
 * want outweighs the side want and a strong affinity outweighs a weak one. Both the
 * unified-action selection boost and the encounter scorer read it.
 *
 * Callers pass **active** ambitions only — a completed or abandoned want pulls
 * nothing. Non-positive and non-finite affinities contribute nothing (fail-soft).
 */
export function ambitionReachPull(
  ambitions: readonly ActiveAmbitionForScoring[],
  reach: ReachDomain,
): number {
  let pull = 0;
  for (const ambition of ambitions) {
    const weight =
      ambition.priority === 'primary'
        ? PRIMARY_AMBITION_WEIGHT
        : SECONDARY_AMBITION_WEIGHT;
    const affinity = ambition.reachAffinity?.[reach] ?? 0;
    if (Number.isFinite(affinity) && affinity > 0) pull += weight * affinity;
  }
  return pull;
}

/**
 * Compute the total ambition boost for a single candidate: the shared
 * `ambitionReachPull` on the candidate's domain.
 */
export function computeAmbitionBoost(
  candidate: ActionCandidate,
  ambitions: readonly ActiveAmbitionForScoring[],
): number {
  if (ambitions.length === 0) return 0;
  return ambitionReachPull(ambitions, candidate.domain);
}

/**
 * Apply ambition boost to all candidates, returning a new array
 * with adjusted scores.
 */
export function applyAmbitionBoost(
  candidates: ActionCandidate[],
  ambitions: readonly ActiveAmbitionForScoring[],
): ActionCandidate[] {
  if (ambitions.length === 0) return candidates;

  return candidates.map((candidate) => ({
    ...candidate,
    score: candidate.score + computeAmbitionBoost(candidate, ambitions),
  }));
}
