/**
 * One watched story at a time (build twenty-three).
 *
 * Spliid, 2026-12-09: "the core of the game is actually having scenes all the
 * time, yet not having the game have too many parallel scenes, interspersing
 * chapters of scenes between each other, since that is hard to follow".
 *
 * A *watched story* is an unresolved story chapter (a non-routine encounter) of
 * a mortal on an "Asks you" (pause-mode) thread, at a tier that posts beats.
 * While one is open, no other paused mortal starts a new story chapter by her
 * own choice: she lives her daily life until it ends. The story she walked to
 * (`journeyGoal`) and the one the god paid to compel survive, as they survive
 * the story breath. Seeded pressure bypasses agent decision, as it bypasses the
 * breath.
 *
 * So the stories queue rather than weave: when the open one ends, the paused
 * mortal who has waited longest for a story decides first
 * (`orderPausedActorsByDrought`).
 *
 * ─── Constants ───────────────────────────────────────────────────
 * | ONE_WATCHED_STORY_AT_A_TIME | true | false restores parallel stories |
 *
 * ─── Fail-soft ───────────────────────────────────────────────────
 * Any throw reads as "no watched story open": the gate opens, never strands.
 *
 * ─── PRNG ────────────────────────────────────────────────────────
 * None.
 */

import type { WorldGraph } from './graph';
import type { UnifiedAction } from '../types/unifiedAction';
import { isPausedThreadActor, isRoutineTemplate, storyDroughtTicks } from './attentionCadence';
import { isEncounterAction } from './chapterArchive';
import { emitTrace } from './traceBuffer';
import { WATCHED_STORY_RESULT_HOLD_TICKS } from '../data/loop-shape';

/** Kill switch. `false` lets every paused mortal start a story while another is open. */
export const ONE_WATCHED_STORY_AT_A_TIME = true;

/**
 * A story open longer than this no longer holds the others back. Unattended, the
 * longest story stayed open 11 ticks (census:story-overlap, seed 42); a story the
 * player set aside can wait for them forever, and without this cap it starved
 * every other mortal (a played age went quiet for its last year).
 */
export const WATCHED_STORY_MAX_HOLD_TICKS = 14;

/**
 * A story of a mortal on "Asks you" is never a background story: its tier rises
 * to `shaping`, as The First's always did, so it posts its scenes and stops for
 * the god. Measured on build twenty-two: about a third of a retinue mortal's
 * stories on "Asks you" were background-tier and played out unseen.
 * `false` keeps the court position's tier alone.
 */
export const PAUSED_MORTAL_STORIES_SURFACE = true;

/** The tier a new story of `actorId` plays at: background rises to shaping for a paused mortal. */
export function surfaceForPausedMortal<T extends string>(graph: WorldGraph, actorId: string, tier: T): T | 'shaping' {
  if (!PAUSED_MORTAL_STORIES_SURFACE || tier !== 'background') return tier;
  try {
    return isPausedThreadActor(graph, actorId) ? 'shaping' : tier;
  } catch {
    return tier;
  }
}

/** Is this action a watched story: an open story chapter the player sees and is stopped for? */
export function isWatchedStory(graph: WorldGraph, action: UnifiedAction): boolean {
  if (action.resolved) return false;
  if (action.effectiveTier === 'background' || action.effectiveTier === 'invisible') return false;
  if (isRoutineTemplate(action.templateId)) return false;
  if (!isEncounterAction(action.templateId)) return false;
  return isPausedThreadActor(graph, action.actorId);
}

/** The actor whose watched story is open (and, given `tick`, not past the hold cap), or null. The earliest-started one when several are. */
export function watchedStoryOwner(graph: WorldGraph, actions: readonly UnifiedAction[], tick?: number): string | null {
  try {
    let best: UnifiedAction | null = null;
    for (const a of actions) {
      if (!isWatchedStory(graph, a)) continue;
      if (tick !== undefined && tick - a.startTick > WATCHED_STORY_MAX_HOLD_TICKS) continue;
      if (!best || a.startTick < best.startTick) best = a;
    }
    if (best) return best.actorId;
    return tick === undefined ? null : justEndedStoryOwner(graph, tick);
  } catch {
    return null;
  }
}

/**
 * The held mortal whose story ended inside the result hold (`WATCHED_STORY_RESULT_HOLD_TICKS`),
 * the latest when several did, or null. Read off the thread's `lastStoryChapterEndTick`, which
 * the orchestrator writes before agent decision on the tick the story resolves.
 */
function justEndedStoryOwner(graph: WorldGraph, tick: number): string | null {
  if (WATCHED_STORY_RESULT_HOLD_TICKS <= 0) return null;
  let owner: string | null = null;
  let latest = -Infinity;
  for (const edge of graph.getEdgesByType('thread')) {
    const ended = (edge.properties as { lastStoryChapterEndTick?: unknown }).lastStoryChapterEndTick;
    if (typeof ended !== 'number' || ended > tick || tick - ended >= WATCHED_STORY_RESULT_HOLD_TICKS) continue;
    if (ended <= latest || !isPausedThreadActor(graph, edge.target)) continue;
    owner = edge.target;
    latest = ended;
  }
  return owner;
}

/**
 * Drop a paused mortal's story candidates while another mortal's watched story
 * is open. Routine candidates, her journey goal and a compelled story survive.
 * Pass-through (same array) when the gate does not apply.
 */
export function filterForWatchedStory<T extends { templateId: string; journeyGoal?: boolean; compelledTarget?: boolean }>(
  entries: T[],
  agentId: string,
  graph: WorldGraph,
  owner: string | null,
  tick: number,
): T[] {
  if (!ONE_WATCHED_STORY_AT_A_TIME || owner === null || owner === agentId) return entries;
  try {
    if (!isPausedThreadActor(graph, agentId)) return entries;
    const kept = entries.filter(e => e.journeyGoal === true || e.compelledTarget === true || isRoutineTemplate(e.templateId));
    if (kept.length === entries.length) return entries;
    emitTrace({
      category: 'attention.story_waits_its_turn',
      tick,
      agentId,
      waitingFor: owner,
      heldBack: entries.length - kept.length,
      summary: `${agentId}: ${entries.length - kept.length} story candidate(s) wait while ${owner}'s story is open`,
    });
    return kept;
  } catch {
    return entries;
  }
}

/**
 * Reorder the paused mortals among their own places in `actors`, longest story
 * drought first, so the one who has waited longest takes the next turn. Every
 * other actor keeps its index. Stable on ties. Returns the input when there are
 * fewer than two paused mortals.
 */
export function orderPausedActorsByDrought<T extends { id: string }>(actors: readonly T[], graph: WorldGraph, tick: number): readonly T[] {
  if (!ONE_WATCHED_STORY_AT_A_TIME) return actors;
  try {
    const slots: number[] = [];
    actors.forEach((a, i) => { if (isPausedThreadActor(graph, a.id)) slots.push(i); });
    if (slots.length < 2) return actors;
    const paused = slots.map(i => ({ actor: actors[i], drought: storyDroughtTicks(graph, actors[i].id, tick), i }));
    paused.sort((x, y) => (y.drought - x.drought) || (x.i - y.i));
    const out = [...actors];
    slots.forEach((slot, k) => { out[slot] = paused[k].actor; });
    return out;
  } catch {
    return actors;
  }
}

/**
 * Should a seeded story for `targetId` wait? Yes when the gate is on, the target is a
 * paused mortal, the template is a story (not routine), and another mortal's watched
 * story is open and inside the hold cap. Fail-soft `false`.
 */
export function seedWaitsForWatchedStory(
  graph: WorldGraph,
  actions: readonly UnifiedAction[],
  targetId: string,
  templateId: string,
  tick: number,
): boolean {
  if (!ONE_WATCHED_STORY_AT_A_TIME) return false;
  try {
    if (isRoutineTemplate(templateId) || !isPausedThreadActor(graph, targetId)) return false;
    const owner = watchedStoryOwner(graph, actions, tick);
    return owner !== null && owner !== targetId;
  } catch {
    return false;
  }
}
