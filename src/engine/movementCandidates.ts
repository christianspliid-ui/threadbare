/**
 * Generate and score movement candidates for an agent.
 *
 * Scans reachable locations in the movement graph, scores each by
 * motivationPull × distanceDecay, returns sorted candidates for the
 * selection pipeline.
 */

import type { WorldGraph } from './graph';
import type { AxiologicalProfile } from '../types/agent';
import type { MovementCandidate } from '../types/movement';
import { findAllShortestPaths } from './pathfinding';
import { getLocationNodes } from './sublocationShape';
import {
  DISTANCE_DECAY_FACTOR,
  P0_BASE_MOTIVATION_PULL,
  P0_AMBITION_WEIGHT,
  MAX_CANDIDATE_DISTANCE,
  DEFAULT_QUEST_PRIORITY,
  THREAT_MODIFIER_FLOOR,
} from '../data/movement-content';
import { isEncounterVisibleToAgent } from './questVisibility';
import { computeHexThreatRating } from './threatRating';

/**
 * Score a movement candidate: motivationPull × distanceDecay.
 *
 * `decayFactor` defaults to `DISTANCE_DECAY_FACTOR`, so every existing caller prices
 * travel as before; a want's aim journey (THR-2291) passes its own, gentler decay.
 */
export function scoreMovementCandidate(
  motivationPull: number,
  tickDistance: number,
  decayFactor: number = DISTANCE_DECAY_FACTOR,
): number {
  const distanceDecay = 1 / (1 + decayFactor * tickDistance);
  return motivationPull * distanceDecay;
}

/**
 * Compute threat modifier for movement scoring.
 *
 * threatModifier = 1.0 - (hexThreatRating × (1.0 - courageFactor))
 * where courageFactor maps courage_prudence [-1, 1] to [0, 1].
 * High courage → threat matters less. Low courage → threat reduces score.
 * Floored at THREAT_MODIFIER_FLOOR to prevent zero scores.
 */
export function computeThreatModifier(threatRating: number, couragePrudence: number): number {
  const courageFactor = (couragePrudence + 1) / 2;
  const modifier = 1.0 - (threatRating * (1.0 - courageFactor));
  return Math.max(THREAT_MODIFIER_FLOOR, modifier);
}

/**
 * Generate movement candidates for an agent at a given location.
 *
 * Finds all reachable location nodes within MAX_CANDIDATE_DISTANCE,
 * computes a motivation score for each based on the agent's axiological profile
 * and any quest encounters present, returns scored MovementCandidate entries.
 */
export function generateMovementCandidates(
  graph: WorldGraph,
  agentId: string,
  currentLocationId: string,
  profile: AxiologicalProfile,
): MovementCandidate[] {
  const candidates: MovementCandidate[] = [];

  // THR-1389: price every reachable destination in ONE single-source run, and only
  // the place tier — a company does not travel to a tavern in another town, and the
  // per-destination sweep that priced 812 nodes (80% unreachable) per member is the
  // 2.5-second tick THR-1385 measured. Pull is read before the price so a destination
  // with nothing to offer never costs a path lookup either.
  const paths = findAllShortestPaths(graph, agentId, currentLocationId);
  for (const loc of getLocationNodes(graph)) {
    if (loc.id === currentLocationId) continue;
    const { pull: basePull, bestTemplateId } = computeBasePull(graph, loc.id, agentId, profile);
    if (basePull <= 0) continue;
    const pathResult = paths.get(loc.id);
    if (!pathResult || pathResult.totalCost > MAX_CANDIDATE_DISTANCE) continue;
    if (pathResult.path.length === 0) continue;
    const threat = computeHexThreatRating(graph, loc.id);
    const threatMod = computeThreatModifier(threat, profile.courage_prudence);
    const score = scoreMovementCandidate(basePull * threatMod, pathResult.totalCost);
    candidates.push({
      destinationId: loc.id,
      bestTemplateId,
      motivationPull: basePull,
      distanceDecay: 1 / (1 + DISTANCE_DECAY_FACTOR * pathResult.totalCost),
      score,
      tickDistance: pathResult.totalCost,
      path: pathResult.path,
    });
  }
  candidates.sort((a, b) => b.score - a.score);
  return candidates;
}

/**
 * Compute motivation pull for a destination based on encounter templates there.
 * Uses the best-matching encounter's questPriority as a multiplier.
 * P1: reads encounter templates at the destination and scores by visibility + quest priority.
 */
function computeBasePull(
  graph: WorldGraph,
  locationId: string,
  agentId: string,
  profile: AxiologicalProfile,
): { pull: number; bestTemplateId: string } {
  const node = graph.getNode(locationId);
  if (!node) return { pull: 0, bestTemplateId: '' };

  // Only consider location nodes (skip sublocations, regions, etc.)
  const locType = node.properties?.locationType;
  if (!locType || locType === 'sublocation') return { pull: 0, bestTemplateId: '' };

  // Base pull from P0 heuristic (always computed)
  const ambitionBonus = Math.max(0, profile.loyalty_ambition) * P0_AMBITION_WEIGHT;
  const baseHeuristicPull = P0_BASE_MOTIVATION_PULL + ambitionBonus;

  // Check for encounter templates at this location
  const encounterEdges = graph.getIncomingEdges(locationId, 'encounter_at');
  let bestPull = 0;
  let bestTemplateId = '';

  for (const edge of encounterEdges) {
    const encNode = graph.getNode(edge.source);
    if (!encNode) continue;

    // Check visibility
    const visibleTo = encNode.properties?.visibleTo as string[] | undefined;
    if (!isEncounterVisibleToAgent(graph, agentId, visibleTo)) continue;

    // Quest priority multiplier
    const questPriority = (encNode.properties?.questPriority as number) ?? DEFAULT_QUEST_PRIORITY;

    // Apply quest priority to base pull
    const pull = baseHeuristicPull * questPriority;

    if (pull > bestPull) {
      bestPull = pull;
      bestTemplateId = encNode.id;
    }
  }

  // Fallback: if no encounters, use P0 heuristic for hex centers
  if (bestPull === 0) {
    return { pull: baseHeuristicPull, bestTemplateId: '' };
  }

  return { pull: bestPull, bestTemplateId };
}
