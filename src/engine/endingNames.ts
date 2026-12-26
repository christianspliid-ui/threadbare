/**
 * The names in what a scene leaves behind.
 *
 * A scene's ending writes Chronicle lines, planted follow-ups, things learned and reasons, and
 * they are authored with the same name slots as its prose ("{actor} got a ruined merchant back
 * on the books at {location}"). The prose was filled when it was read; these were not, so the
 * Chronicle showed the slots themselves (read 2026-12-26 in a played age).
 *
 * They are filled once, when the ending is applied, so a line keeps the name and the place it
 * was true of. `intel_referenced_prose` is left alone: it fills its own slots.
 *
 * Fail-soft: with no mortal, no slot or a broken context the ending is returned as authored.
 */

import { getUnifiedTemplateById } from '../data/unified-action-templates';
import type { GameState } from '../types/gameState';
import type { EncounterAftermathReaction, UnifiedAction } from '../types/unifiedAction';
import { enrichProse, gatherNarrativeContext } from './proseEnrichment';
import type { SimulationRuntime } from './simulationRuntime';

type Effect = EncounterAftermathReaction['effects'][number];

const hasSlot = (text: string): boolean => text.includes('{');

/** The same value with every string that holds a slot put through `fill`. */
function filled(value: unknown, fill: (text: string) => string): unknown {
  if (typeof value === 'string') return hasSlot(value) ? fill(value) : value;
  if (Array.isArray(value)) return value.map(item => filled(item, fill));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, filled(item, fill)]));
  }
  return value;
}

/** A scene's ending with the mortal, the place and the scene's people named in it. */
export function nameThoseInTheEnding(
  state: GameState,
  action: UnifiedAction | undefined,
  reaction: EncounterAftermathReaction,
  tick: number,
  runtime: SimulationRuntime,
): EncounterAftermathReaction {
  if (!action || !state.graph.getNode(action.actorId)) return reaction;
  const needsNames = (effect: Effect): boolean =>
    effect.kind !== 'intel_referenced_prose' && hasSlot(JSON.stringify(effect).replace(/(^|[[:,])\{/gu, '$1'));
  if (!reaction.effects.some(needsNames)) return reaction;
  try {
    const template = getUnifiedTemplateById(action.templateId);
    const context = gatherNarrativeContext(
      state.graph, action.actorId, undefined, undefined, state.doomIdentityMatrix, state, tick,
      {
        targetId: action.targetId,
        supportBundle: template?.supportBundle,
        supportBindings: action.supportBindings,
        contextFragments: template?.contextFragments,
        contextFragmentTemplateId: template?.id,
        bindsFaction: template?.bindsFaction,
        requiredTargetTraits: template?.requiredTargetTraits,
        templateId: template?.id,
      },
    );
    const fill = (text: string): string => enrichProse(text, context, { runtime }) || text;
    return { ...reaction, effects: reaction.effects.map(effect => (needsNames(effect) ? filled(effect, fill) as Effect : effect)) };
  } catch {
    return reaction;
  }
}
