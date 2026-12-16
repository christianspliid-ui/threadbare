/**
 * The First's own thread: the opening's premise comes back.
 *
 * The opening shows a mortal in the middle of something (a wall-watcher listening to
 * movement nobody believed). A played age never returned to it, so The First stopped
 * being that person the moment the map appeared. `noteFirstThread` runs once per tick
 * and, once per bond, plants a seed for the scene authored for her vignette and for the
 * way her opening scene ended (`firstThreadOpener` in `src/data/first-thread-stories.ts`). The seed substrate fires it when it comes due;
 * that scene plants its own sequel.
 *
 * It marks the god's `the_first` thread edge (`firstThreadSeedId`), so a save, a
 * reload and a later tick never plant it twice.
 *
 * ─── PRNG ────────────────────────────────────────────────────────
 * None.
 *
 * ─── Fail-soft ───────────────────────────────────────────────────
 * | No bond / no record / record without a vignette | no seed |
 * | Vignette with no authored thread                | no seed |
 * | No opening scene on record                      | the story's `unknown` return |
 * | Any throw                                       | false   |
 */

import type { GameState } from '../types/gameState';
import type { MeetingChoiceRecord } from '../types/meetingEncounter';
import type { PendingEncounterSeed } from '../types/unifiedAction';
import {
  FIRST_THREAD_DELAY_TICKS,
  FIRST_THREAD_SEED_PRIORITY,
  firstThreadOpener,
} from '../data/first-thread-stories';
import { emitTrace } from './traceBuffer';

const FIRST_THREAD_SOURCE = 'first_thread';

/** Plant The First's thread seed if it is owed. Mutates `state` in place; true when it planted. */
export function noteFirstThread(state: GameState): boolean {
  try {
    if (!state.ascendantId) return false;
    const thread = state.graph.getOutgoingEdges(state.ascendantId, 'thread').find(
      e => (e.properties.courtPosition as string) === 'the_first',
    );
    if (!thread || thread.properties.firstThreadSeedId) return false;
    const record = thread.properties.meetingChoiceRecord as MeetingChoiceRecord | undefined;
    const story = firstThreadOpener(record);
    if (!story) return false;

    const firstId = thread.target;
    const seed: PendingEncounterSeed = {
      seedId: `seed_${FIRST_THREAD_SOURCE}_${firstId}`,
      sourceEncounterId: FIRST_THREAD_SOURCE,
      sourceReactionId: FIRST_THREAD_SOURCE,
      templateId: story.templateId,
      targetAgentId: firstId,
      eligibleAfterTick: state.tick + FIRST_THREAD_DELAY_TICKS,
      priority: FIRST_THREAD_SEED_PRIORITY,
      seedLabel: story.seedLabel,
      plantedTick: state.tick,
    };
    state.pendingEncounterSeeds = [...(state.pendingEncounterSeeds ?? []), seed];
    state.graph.updateEdge(thread.id, { properties: { firstThreadSeedId: seed.seedId } });
    emitTrace({
      tick: state.tick,
      category: 'encounter_seed_planted',
      agentId: firstId,
      seedId: seed.seedId,
      targetAgentId: firstId,
      sourceEncounterId: FIRST_THREAD_SOURCE,
      sourceReactionId: FIRST_THREAD_SOURCE,
      templateId: seed.templateId,
      delayTicks: FIRST_THREAD_DELAY_TICKS,
      eligibleAfterTick: seed.eligibleAfterTick,
      seedLabel: seed.seedLabel,
      priority: seed.priority,
      reason: `the First's own thread (${record?.vignetteId})`,
      summary: `Seed planted: "${seed.seedLabel}" for ${firstId} (eligible tick ${seed.eligibleAfterTick})`,
    });
    return true;
  } catch {
    return false;
  }
}
