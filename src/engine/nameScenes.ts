/**
 * A name gets around: earning a reputation brings the scene written for it.
 *
 * Each reputation trait lists the scenes it opens (`encounterGates.unlocks`). Since a scene is only
 * drawn for a mortal who has the name it calls them by (`reputationFit.ts`), those scenes had to be
 * found by luck among seven hundred others inside the weeks a mortal carried the name: in six played
 * ages three of the fourteen were met. Now the name itself brings the scene: somebody has heard of
 * the Steadfast Builder and comes to ask. What the player made of a mortal comes back to them.
 *
 * One scene at a time and `NAME_SCENE_MIN_TICKS_APART` between two of them over all the god's
 * mortals, the one who has waited longest first, so a summer is not spent being recognised. Only
 * mortals the god holds: nobody would see the others. A few names open no scene yet (Infamous,
 * Manipulator, Zealot).
 *
 * Two mortals who earn the same name are not called to the same scene: the player has read it.
 *
 * A name fades when nothing feeds it, often before the visitor arrives; people still remember it, so
 * the scene plays. It is dropped only when the mortal has earned the opposite name by then.
 *
 * What was called is kept on the mortal's thread edge, so a reload does not start over.
 *
 * ─── PRNG ─── None: the names are read in the order the trait table lists them.
 * ─── Fail-soft ─── No god, no thread, no scene, any throw: nothing is planted.
 */

import {
  NAME_SCENE_DELAY_TICKS,
  NAME_SCENE_MIN_TICKS_APART,
  NAME_SCENE_PRIORITY,
  NAME_SCENE_SEED_PREFIX,
  NAME_SCENE_TRIES,
  NAME_SCENES_ENABLED,
  nameSceneLabel,
} from '../data/name-scene-content';
import { REPUTATION_TRAIT_DEFINITIONS } from '../data/reputation-trait-content';
import { getUnifiedTemplateById } from '../data/unified-action-templates';
import type { GameState } from '../types/gameState';
import type { GraphEdge } from '../types/graph';
import type { PendingEncounterSeed } from '../types/unifiedAction';
import { sequelAlreadyTold } from './encounterSeeding';
import { sceneFitsMortal } from './reputationFit';
import { emitTrace } from './traceBuffer';

const NAME_SCENE_SOURCE = 'earned_name';
const NEVER_CALLED = Number.NEGATIVE_INFINITY;

interface NameScene {
  readonly traitId: string;
  readonly traitName: string;
  readonly templateId: string;
}

/** The first scene one of the mortal's names opens that they may still be called to, and no other held mortal has been. */
function nextNameScene(
  state: GameState, mortalId: string, called: readonly string[], calledByOthers: ReadonlySet<string>,
): NameScene | undefined {
  const names = new Set(state.graph.getOutgoingEdges(mortalId, 'has_trait').map(edge => edge.target));
  const gatesHeld = REPUTATION_TRAIT_DEFINITIONS.filter(trait => names.has(trait.id));
  const blocked = new Set(gatesHeld.flatMap(trait => trait.properties.reputationEffects?.encounterGates?.blocks ?? []));
  for (const trait of gatesHeld) {
    for (const templateId of trait.properties.reputationEffects?.encounterGates?.unlocks ?? []) {
      if (blocked.has(templateId) || calledByOthers.has(templateId) || called.filter(id => id === templateId).length >= NAME_SCENE_TRIES) continue;
      if (state.pendingEncounterSeeds?.some(seed => seed.targetAgentId === mortalId && seed.templateId === templateId)) continue;
      const template = getUnifiedTemplateById(templateId);
      if (!template || !sceneFitsMortal(state.graph, mortalId, template)) continue;
      if (sequelAlreadyTold(state.graph, mortalId, template)) continue;
      return { traitId: trait.id, traitName: trait.name, templateId };
    }
  }
  return undefined;
}

/** Plant the scene a held mortal's name has earned, if one is due. Mutates `state` in place; true when it planted one. */
export function noteEarnedNames(state: GameState): boolean {
  if (!NAME_SCENES_ENABLED || !state.ascendantId) return false;
  try {
    const lastCalled = (thread: GraphEdge): number => (thread.properties.nameSceneTick as number | undefined) ?? NEVER_CALLED;
    const scenesCalled = (thread: GraphEdge): readonly string[] => (thread.properties.nameScenesCalled as readonly string[] | undefined) ?? [];
    const threads = [...state.graph.getOutgoingEdges(state.ascendantId, 'thread')].sort((a, b) => lastCalled(a) - lastCalled(b));
    if (threads.some(thread => state.tick - lastCalled(thread) < NAME_SCENE_MIN_TICKS_APART)) return false;
    for (const thread of threads) {
      const mortal = state.graph.getNode(thread.target);
      if (mortal?.type !== 'actor') continue;
      const called = scenesCalled(thread);
      const calledByOthers = new Set(threads.filter(other => other !== thread).flatMap(scenesCalled));
      const scene = nextNameScene(state, mortal.id, called, calledByOthers);
      if (!scene) continue;

      const seed: PendingEncounterSeed = {
        seedId: `${NAME_SCENE_SEED_PREFIX}${mortal.id}_${scene.templateId}_${state.tick}`,
        sourceEncounterId: NAME_SCENE_SOURCE,
        sourceReactionId: NAME_SCENE_SOURCE,
        templateId: scene.templateId,
        targetAgentId: mortal.id,
        eligibleAfterTick: state.tick + NAME_SCENE_DELAY_TICKS,
        priority: NAME_SCENE_PRIORITY,
        seedLabel: nameSceneLabel(mortal.name, scene.traitName),
        plantedTick: state.tick,
      };
      state.pendingEncounterSeeds = [...(state.pendingEncounterSeeds ?? []), seed];
      state.graph.updateEdge(thread.id, {
        properties: { nameScenesCalled: [...called, scene.templateId], nameSceneTick: state.tick },
      });
      emitTrace({
        tick: state.tick,
        category: 'encounter_seed_planted',
        agentId: mortal.id,
        seedId: seed.seedId,
        targetAgentId: mortal.id,
        sourceEncounterId: NAME_SCENE_SOURCE,
        sourceReactionId: NAME_SCENE_SOURCE,
        templateId: seed.templateId,
        delayTicks: NAME_SCENE_DELAY_TICKS,
        eligibleAfterTick: seed.eligibleAfterTick,
        seedLabel: seed.seedLabel,
        priority: seed.priority,
        reason: `earned the name ${scene.traitName} (${scene.traitId})`,
        summary: `Seed planted: "${seed.seedLabel}" for ${mortal.id} (eligible tick ${seed.eligibleAfterTick})`,
      });
      return true;
    }
  } catch {
    return false;
  }
  return false;
}
