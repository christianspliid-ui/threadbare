/**
 * The lessons arrive quietly (Christian, 2026-12-26: "Sure let's go with that"): a lesson
 * opens without a pop-up, its cards come straight to the hand, the Chronicle notes it.
 */
import { describe, it, expect } from 'vitest';
import { WorldGraph } from '../graph';
import { phaseAscendantProgression } from '../phaseAscendantProgression';
import { createInitialAscendantBeatState } from '../ascendantBeat';
import { lessonOpen } from '../lessons';
import {
  LESSONS_ARRIVE_QUIETLY, LESSON_MOVE_NOTICE, LESSON_MOVE_IDLE_TICKS, LESSON_CLAIM_IDLE_TICKS, LESSON_TABLE, isLessonBeatId,
} from '../../data/lessons-content';
import type { GameState } from '../../types/gameState';
import type { SphereAlignment } from '../../types/influence';

const ASC = 'asc-1';

function makeState(tick: number): GameState {
  const graph = new WorldGraph();
  graph.addNode({
    id: ASC, type: 'actor', name: 'The God',
    properties: {
      actorType: 'ascendant',
      domainAffinities: { iron: 5, gold: 3 },
      reachTierSnapshot: { iron: 1, gold: 1 },
      sphereAlignment: { primary: 'life', secondary: 'spirit' } as SphereAlignment,
      milestoneBeatsFired: ['beat.milestone.the_wellspring_flows'],
    },
  });
  return {
    tick, seed: 42, ascendantId: ASC, graph,
    doomClock: { wokeAtTick: 0 },
    unlockedActionIds: [],
    chapterArchive: [],
    ascendantBeats: { ...createInitialAscendantBeatState(), spineCursor: 2 },
  } as unknown as GameState;
}

function step(s: GameState, tick: number) {
  const at = { ...s, tick } as GameState;
  const patch = phaseAscendantProgression(at);
  return { patch, state: { ...at, ...patch, unlockedActionIds: patch.unlockedActionIds ?? at.unlockedActionIds } as GameState };
}

describe('the lessons arrive quietly', () => {
  it('is the way that ships', () => {
    expect(LESSONS_ARRIVE_QUIETLY).toBe(true);
  });

  it('Move opens with no pop-up, and the claim card comes straight to the hand', () => {
    let r = step(makeState(1), 1);
    r = step(r.state, LESSON_MOVE_IDLE_TICKS);
    expect(lessonOpen(r.state, 'move')).toBe(true);
    expect(r.patch.ascendantBeats?.pending ?? null).toBeNull();
    // Move brings no card, so its own notice says it arrived.
    expect((r.patch.tickEvents ?? []).some(e => e.message === LESSON_MOVE_NOTICE)).toBe(true);
    r = step(r.state, LESSON_MOVE_IDLE_TICKS + LESSON_CLAIM_IDLE_TICKS);
    expect(lessonOpen(r.state, 'claim')).toBe(true);
    expect(r.patch.ascendantBeats?.pending ?? null).toBeNull();
    expect(r.state.unlockedActionIds).toContain('loc.consecrate_source');
    expect((r.patch.tickEvents ?? []).some(e => /^New cards?: .*First Devotion/.test(e.message))).toBe(true);
    expect((r.patch.chronicleEntries ?? []).some(e => e.title === 'First Ground')).toBe(true);
  });

  it('never offers a lesson pop-up across a long idle game', () => {
    let s = step(makeState(1), 1).state;
    for (let tick = 2; tick <= 200; tick++) {
      const r = step(s, tick);
      const offered = r.patch.ascendantBeats?.pending?.beatId;
      if (offered) expect(isLessonBeatId(offered), `${offered} at ${tick}`).toBe(false);
      s = { ...r.state, ascendantBeats: { ...r.state.ascendantBeats!, pending: null } } as GameState;
    }
    // Every card a lesson brings without needing a held place is in the hand.
    const claim = LESSON_TABLE.find(row => row.id === 'claim')!;
    const seek = LESSON_TABLE.find(row => row.id === 'seek')!;
    expect(s.unlockedActionIds).toEqual(expect.arrayContaining([...claim.grants, ...seek.grants]));
  });
});
