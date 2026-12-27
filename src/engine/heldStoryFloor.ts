/**
 * A story a held mortal would have almost no chance in is not one she takes up
 * (`HELD_STORY_WORST_STEP_FLOOR`, `src/data/loop-shape.ts`).
 *
 * Read on the odds the dice use for a held story: her capability against the step's
 * difficulty plus the held-story rise, before any card. A chore (`routine`) is not a
 * story and is left alone. Fail-soft: anything unreadable is not too hard.
 */
import { HELD_STORY_WORST_STEP_FLOOR } from '../data/loop-shape';
import { getUnifiedTemplateById } from '../data/unified-action-templates';
import type { EncounterCacheEntry } from './encounterCache';
import { computeCapability } from './domainCapability';
import { HELD_STORY_DIFFICULTY_RISE, heldOnAsksYou } from './godsHandWeight';
import type { WorldGraph } from './graph';
import { heldGroundEaseFor } from './heldGround';
import { forecastStepProbabilities, type StandingModifierReader } from './plannerForecast';

/** The lowest chance of success on any step of this story for this mortal, with the held rise. */
export function heldStoryWorstStep(
  graph: WorldGraph,
  agentId: string,
  entry: EncounterCacheEntry,
  standing?: StandingModifierReader,
): number {
  const rise = Math.max(0, HELD_STORY_DIFFICULTY_RISE - heldGroundEaseFor(graph, agentId));
  let worst = 1;
  for (let i = 0; i < entry.stepCount; i++) {
    const capability = computeCapability(graph, agentId, entry.stepReaches[i]);
    const modifiers = standing ? standing(entry.stepReaches[i], entry.sphereAffinity) : undefined;
    const p = forecastStepProbabilities(capability, entry.stepDifficulties[i] + rise, modifiers, entry.scale).successProbability;
    if (Number.isFinite(p)) worst = Math.min(worst, p);
  }
  return worst;
}

/** True when a held mortal on "Asks you" should pass this story by. */
export function heldStoryTooHard(
  graph: WorldGraph,
  agentId: string,
  entry: EncounterCacheEntry,
  standing?: StandingModifierReader,
): boolean {
  if (HELD_STORY_WORST_STEP_FLOOR <= 0) return false;
  try {
    if (!heldOnAsksYou(graph, agentId)) return false;
    if (getUnifiedTemplateById(entry.templateId)?.routine === true) return false;
    return heldStoryWorstStep(graph, agentId, entry, standing) < HELD_STORY_WORST_STEP_FLOOR;
  } catch {
    return false;
  }
}
