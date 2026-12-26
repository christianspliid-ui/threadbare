/**
 * Does the mortal have the name a scene calls them by?
 *
 * A scene can be written for a reputation: the elder sends for "the Steadfast Builder", the
 * smuggler asks for the profiteer they have heard about. The template says so in
 * `requiredTargetTraits`. Until 2026-12-26 only the action drawer read that field, so a mortal
 * drew the scene whether or not anybody knew them for it: a saboteur's first chapter greeted him
 * as a famous builder (agent players, round 7).
 *
 * One reader for every way a scene reaches a mortal: the draw (`filterByReputationGates`) and a
 * returning story (`encounterSeeding.ts`).
 *
 * Fail-soft: a template that names no reputation fits everybody.
 */

import { PROTAGONIST_ROLE_FIT_ENABLED, RENOWNED_SCENE_NAME_LEVEL, REPUTATION_FIT_ENABLED } from '../data/npc-role-words';
import type { UnifiedActionTemplate } from '../types/unifiedAction';
import type { WorldGraph } from './graph';

/** A scene's requirement that is about the mortal's name. Other required traits belong to a card's target. */
const REPUTATION_TRAIT_PREFIX = 'trait.reputation.';
/** The one reputation that comes from strength instead of deeds. */
const RENOWN_TRAIT_ID = 'trait.reputation.power.renown';

type ReputationCast = Pick<UnifiedActionTemplate, 'requiredTargetTraits'>;

/** The reputations a scene is written for, in the order the template lists them. */
export function requiredReputations(template: ReputationCast | undefined): readonly string[] {
  return (template?.requiredTargetTraits ?? []).filter(id => id.startsWith(REPUTATION_TRAIT_PREFIX));
}

/** The reputations a scene is written for that this mortal does not have. Empty: the scene fits. */
export function missingRequiredReputation(
  graph: WorldGraph,
  agentId: string,
  template: ReputationCast | undefined,
): readonly string[] {
  const required = requiredReputations(template);
  if (required.length === 0 || !REPUTATION_FIT_ENABLED) return [];
  const names = graph.getOutgoingEdges(agentId, 'has_trait').filter(edge => edge.target.startsWith(REPUTATION_TRAIT_PREFIX));
  const knownForADeed = names.some(
    edge => edge.target !== RENOWN_TRAIT_ID && Number(edge.properties?.level ?? 1) >= RENOWNED_SCENE_NAME_LEVEL,
  );
  const held = new Set(names.map(edge => edge.target));
  if (!knownForADeed) held.delete(RENOWN_TRAIT_ID);
  return required.filter(id => !held.has(id));
}

/** Whether the mortal is by now known for the opposite of what a scene calls them ("the Beloved", a Manipulator). */
export function knownForTheOpposite(graph: WorldGraph, agentId: string, template: ReputationCast | undefined): boolean {
  const names = new Set(graph.getOutgoingEdges(agentId, 'has_trait').map(edge => edge.target));
  return requiredReputations(template).some(id => names.has(
    id.endsWith('.positive') ? id.replace(/positive$/u, 'negative') : id.replace(/negative$/u, 'positive'),
  ) && !names.has(id));
}

/**
 * Whether a returning story may cast this mortal: the reputation and the trade the scene is
 * written for are both theirs. A mortal with no trade fits every trade, as in the draw
 * (`filterByProtagonistRole`).
 */
export function sceneFitsMortal(
  graph: WorldGraph,
  agentId: string,
  template: ReputationCast & Pick<UnifiedActionTemplate, 'protagonistRoles'>,
): boolean {
  if (missingRequiredReputation(graph, agentId, template).length > 0) return false;
  const roles = template.protagonistRoles;
  const role = graph.getNode(agentId)?.properties.npcRole;
  if (!PROTAGONIST_ROLE_FIT_ENABLED || !roles?.length || typeof role !== 'string' || !role) return true;
  return (roles as readonly string[]).includes(role);
}
