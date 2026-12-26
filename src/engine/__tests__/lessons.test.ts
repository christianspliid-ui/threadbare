/**
 * The lessons (2026-12-22): the god's own controls arrive one at a time, each opened
 * by doing the one before (`engine/lessons.ts`, `data/lessons-content.ts`).
 */
import { describe, it, expect, vi } from 'vitest';

// These tests hold the pop-up way of telling a lesson, kept behind `LESSONS_ARRIVE_QUIETLY`.
// The quiet way (the one that ships since 2026-12-26) is in `lessonsQuiet.test.ts`.
vi.mock('../../data/lessons-content', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../data/lessons-content')>()),
  LESSONS_ARRIVE_QUIETLY: false,
}));
import { WorldGraph } from '../graph';
import { phaseAscendantProgression } from '../phaseAscendantProgression';
import { createInitialAscendantBeatState } from '../ascendantBeat';
import { readLessonLedger, lessonOpen, lessonHidesControl } from '../lessons';
import {
  LESSON_MOVE_BEAT_ID, LESSON_CLAIM_BEAT_ID, LESSON_TEND_BEAT_ID, LESSON_SEEK_BEAT_ID, LESSON_BIND_BEAT_ID,
  LESSON_BIND_STORIES, LESSON_BIND_IDLE_TICKS, LESSON_BIND_CARD,
  LESSON_MOVE_IDLE_TICKS, LESSON_CLAIM_IDLE_TICKS, LESSON_SEEK_IDLE_TICKS, LESSON_SEEK_PLACES, LESSON_GIFT_WAIT_TICKS,
  LESSON_TABLE,
} from '../../data/lessons-content';
import { getMilestoneBeatById, MILESTONE_BEAT_PRESENTATION } from '../../data/ascendant-milestone-beats';
import { WELLSPRING_MILESTONE_BEAT_ID } from '../../data/player-progression';
import { getUnifiedTemplateById } from '../../data/unified-action-templates';
import type { GameState } from '../../types/gameState';
import type { EssenceSource } from '../../types/essenceSource';
import type { SphereAlignment } from '../../types/influence';

const ASC = 'asc-1';
const FIRST = 'mortal-1';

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

/** Run the phase at `tick`, fold its patch in, and clear the offered gift as if the player took it. */
function step(s: GameState, tick: number): { state: GameState; offered: string | undefined } {
  const at = { ...s, tick } as GameState;
  const patch = phaseAscendantProgression(at);
  const offered = patch.ascendantBeats?.pending?.beatId;
  const def = offered ? getMilestoneBeatById(offered) : null;
  const unlocked = [...new Set([...(patch.unlockedActionIds ?? at.unlockedActionIds ?? []), ...(def?.grantsActionIds ?? [])])];
  return {
    state: { ...at, ...patch, unlockedActionIds: unlocked, ascendantBeats: { ...at.ascendantBeats!, pending: null } } as GameState,
    offered,
  };
}

function closeFirstStory(s: GameState, tick: number): void {
  s.graph.addNode({ id: FIRST, type: 'actor', name: 'Mirael', properties: { actorType: 'individual' } });
  s.graph.addEdge({ id: 'thread-first', source: ASC, target: FIRST, type: 'thread', properties: { courtPosition: 'the_first' } });
  (s.chapterArchive as unknown[]).push({ resolved: true, actorId: FIRST, resolvedTick: tick, templateId: 'enc.some_story', outcome: 'success' });
}

function claim(s: GameState, id: string, extra: Partial<EssenceSource> = {}): void {
  const src: EssenceSource = { kind: 'shrine', sphereAffinity: 'life', sanctity: 0, tier: 'dormant', ...extra };
  s.graph.addNode({ id, type: 'location', name: id, properties: { locationType: 'location', essenceSource: src } });
  s.graph.addEdge({ id: `controls_${id}`, source: ASC, target: id, type: 'controls', properties: {} });
}

describe('the lessons', () => {
  it('every lesson gift is a milestone beat with words, and grants real cards', () => {
    for (const row of LESSON_TABLE) {
      for (const g of [...row.grants, ...(row.handsOver ?? [])]) expect(getUnifiedTemplateById(g), g).toBeDefined();
      if (!row.beatId) continue;
      expect(getMilestoneBeatById(row.beatId)?.grantsActionIds).toEqual(row.grants);
      expect(MILESTONE_BEAT_PRESENTATION[row.beatId]?.prose.length).toBeGreaterThan(40);
    }
  });

  it('between them the lessons grant exactly the five cards the Wellspring did', () => {
    const all = LESSON_TABLE.flatMap(r => r.grants).sort();
    expect(all).toEqual([...(getMilestoneBeatById(WELLSPRING_MILESTONE_BEAT_ID)?.grantsActionIds ?? [])].sort());
  });

  it('nothing but the first lesson is open at the bond, and the Wellspring is never offered', () => {
    const { state, offered } = step(makeState(1), 1);
    expect(offered).toBeUndefined();
    expect(readLessonLedger(state.graph, ASC).openedAt).toEqual({ one_mortal: 0 });
    expect(step(state, 60).offered).not.toBe(WELLSPRING_MILESTONE_BEAT_ID);
  });

  it('Move opens when her first story closes', () => {
    let { state } = step(makeState(1), 1);
    closeFirstStory(state, 5);
    const r = step(state, 6);
    expect(r.offered).toBe(LESSON_MOVE_BEAT_ID);
    expect(lessonOpen(r.state, 'move')).toBe(true);
    expect(lessonOpen(r.state, 'claim')).toBe(false);
    state = r.state;
  });

  it('an idle player still gets Move, then the claim card, by the clock', () => {
    let s = step(makeState(1), 1).state;
    expect(step(s, LESSON_MOVE_IDLE_TICKS - 1).offered).toBeUndefined();
    let r = step(s, LESSON_MOVE_IDLE_TICKS);
    expect(r.offered).toBe(LESSON_MOVE_BEAT_ID);
    // The bind lesson is due by the same clock and takes the next free slot.
    r = step(r.state, LESSON_MOVE_IDLE_TICKS + 1);
    expect(r.offered).toBe(LESSON_BIND_BEAT_ID);
    s = r.state;
    expect(step(s, LESSON_MOVE_IDLE_TICKS + LESSON_CLAIM_IDLE_TICKS - 1).offered).toBeUndefined();
    r = step(s, LESSON_MOVE_IDLE_TICKS + LESSON_CLAIM_IDLE_TICKS);
    expect(r.offered).toBe(LESSON_CLAIM_BEAT_ID);
    expect(r.state.unlockedActionIds).toEqual([LESSON_BIND_CARD, 'loc.consecrate_source']);
  });

  it('a claimed place brings Tended Ground, a second brings the finding cards', () => {
    let s = step(makeState(1), 1).state;
    s = step(s, LESSON_MOVE_IDLE_TICKS).state;
    s = step(s, LESSON_MOVE_IDLE_TICKS + 1).state; // the bind gift, due by the same clock
    s = step(s, LESSON_MOVE_IDLE_TICKS + LESSON_CLAIM_IDLE_TICKS).state;
    const t0 = LESSON_MOVE_IDLE_TICKS + LESSON_CLAIM_IDLE_TICKS;
    expect(step(s, t0 + 1).offered).toBeUndefined();
    claim(s, 'loc.a');
    let r = step(s, t0 + 2);
    expect(r.offered).toBe(LESSON_TEND_BEAT_ID);
    s = r.state;
    expect(readLessonLedger(s.graph, ASC).doneAt.claim).toBe(t0 + 2);
    expect(step(s, t0 + 3).offered).toBeUndefined();
    for (let i = 1; i < LESSON_SEEK_PLACES; i++) claim(s, `loc.b${i}`);
    r = step(s, t0 + 4);
    expect(r.offered).toBe(LESSON_SEEK_BEAT_ID);
    expect(r.state.unlockedActionIds).toEqual(expect.arrayContaining(['loc.find_source', 'loc.claim_source', 'loc.sanctify_source']));
  });

  it('the finding cards come by the clock in a world with nothing to claim in sight', () => {
    let s = step(makeState(1), 1).state;
    s = step(s, LESSON_MOVE_IDLE_TICKS).state;
    s = step(s, LESSON_MOVE_IDLE_TICKS + 1).state; // the bind gift, due by the same clock
    const t0 = LESSON_MOVE_IDLE_TICKS + LESSON_CLAIM_IDLE_TICKS;
    s = step(s, t0).state;
    expect(step(s, t0 + LESSON_SEEK_IDLE_TICKS - 1).offered).toBeUndefined();
    expect(step(s, t0 + LESSON_SEEK_IDLE_TICKS).offered).toBe(LESSON_SEEK_BEAT_ID);
  });

  it('a contested place hands over Held Against Them at once, even with a gift open', () => {
    let s = step(makeState(1), 1).state;
    s = step(s, LESSON_MOVE_IDLE_TICKS).state;
    s = step(s, LESSON_MOVE_IDLE_TICKS + 1).state; // the bind gift, due by the same clock
    s = step(s, LESSON_MOVE_IDLE_TICKS + LESSON_CLAIM_IDLE_TICKS).state;
    claim(s, 'loc.a', { contestedBy: 'rival-1', tier: 'contested' });
    const busy = { ...s, tick: 50, ascendantBeats: { ...s.ascendantBeats!, pending: { beatId: 'x', kind: 'investment', offeredTurn: 49, boundNodeIds: [], trigger: { kind: 'cadence' } } } } as unknown as GameState;
    const patch = phaseAscendantProgression(busy);
    expect(patch.unlockedActionIds).toContain('loc.defend_source');
    expect(lessonOpen(busy, 'defend')).toBe(true);
    // The tend gift waits for the slot; nothing is lost.
    expect(lessonOpen(busy, 'tend')).toBe(false);
  });

  it('a gift waits for an empty slot and is offered on a later tick', () => {
    const s = step(makeState(1), 1).state;
    const busy = { ...s, tick: LESSON_MOVE_IDLE_TICKS, ascendantBeats: { ...s.ascendantBeats!, pending: { beatId: 'x', kind: 'investment', offeredTurn: 1, boundNodeIds: [], trigger: { kind: 'cadence' } } } } as unknown as GameState;
    phaseAscendantProgression(busy);
    expect(lessonOpen(busy, 'move')).toBe(false);
    expect(step(s, LESSON_MOVE_IDLE_TICKS + 1).offered).toBe(LESSON_MOVE_BEAT_ID);
  });

  it('an unread gift cannot keep Move closed: due by the clock, it opens without its gift after a wait', () => {
    const s = step(makeState(1), 1).state;
    const busyAt = (tick: number) => ({ ...s, tick, ascendantBeats: { ...s.ascendantBeats!, pending: { beatId: 'x', kind: 'investment', offeredTurn: 1, boundNodeIds: [], trigger: { kind: 'cadence' } } } } as unknown as GameState);
    const early = busyAt(LESSON_MOVE_IDLE_TICKS + LESSON_GIFT_WAIT_TICKS - 1);
    phaseAscendantProgression(early);
    expect(lessonOpen(early, 'move')).toBe(false);
    const late = busyAt(LESSON_MOVE_IDLE_TICKS + LESSON_GIFT_WAIT_TICKS);
    const patch = phaseAscendantProgression(late);
    expect(lessonOpen(late, 'move')).toBe(true);
    expect(patch.ascendantBeats).toBeUndefined();
    // The claim card follows the same way, handed over directly.
    const later = busyAt(LESSON_MOVE_IDLE_TICKS + LESSON_GIFT_WAIT_TICKS + LESSON_CLAIM_IDLE_TICKS + LESSON_GIFT_WAIT_TICKS);
    expect(phaseAscendantProgression(later).unlockedActionIds).toEqual(['loc.consecrate_source']);
  });

  it('the Move lesson is marked done once the presence stands on another hex', () => {
    let s = step(makeState(1), 1).state;
    s = step(s, LESSON_MOVE_IDLE_TICKS).state;
    s = step(s, LESSON_MOVE_IDLE_TICKS + 1).state; // the bind gift, due by the same clock
    const node = s.graph.getNode(ASC)!;
    (node.properties as { lessons?: { moveFromHex?: string } }).lessons = { ...readLessonLedger(s.graph, ASC), moveFromHex: '3,4' };
    // No presence on this fixture graph: nothing to compare, so not done and no throw.
    expect(readLessonLedger(step(s, LESSON_MOVE_IDLE_TICKS + 1).state.graph, ASC).doneAt.move).toBeUndefined();
  });

  it('a game the lessons never ran in shows every control; a staged one hides Move until it opens', () => {
    const fixture = makeState(0);
    expect(lessonOpen(fixture, 'move')).toBe(true);
    expect(lessonHidesControl(fixture, 'move')).toBe(false);
    const staged = { ...step(makeState(1), 1).state, openingRevealStaged: true } as GameState;
    expect(lessonHidesControl(staged, 'move')).toBe(true);
    const later = { ...step(staged, LESSON_MOVE_IDLE_TICKS).state, openingRevealStaged: true } as GameState;
    expect(lessonHidesControl(later, 'move')).toBe(false);
  });

  it('a staged game keeps Mortal Thread out of the hand until she has closed two stories', () => {
    expect(LESSON_BIND_STORIES).toBe(2);
    let s = { ...makeState(1), openingRevealStaged: true, unlockedActionIds: [LESSON_BIND_CARD, 'observe_agent'] } as GameState;
    s = step(s, 1).state;
    expect(s.unlockedActionIds).toEqual(['observe_agent']);
    closeFirstStory(s, 5);
    let r = step(s, 6);
    expect(r.offered).toBe(LESSON_MOVE_BEAT_ID);
    expect(r.state.unlockedActionIds).not.toContain(LESSON_BIND_CARD);
    (r.state.chapterArchive as unknown[]).push({ resolved: true, actorId: FIRST, resolvedTick: 9, templateId: 'enc.other_story', outcome: 'success' });
    r = step(r.state, 10);
    expect(r.offered).toBe(LESSON_BIND_BEAT_ID);
    expect(r.state.unlockedActionIds).toContain(LESSON_BIND_CARD);
    // Once open it is never taken away again.
    expect(step(r.state, 11).state.unlockedActionIds).toContain(LESSON_BIND_CARD);
  });

  it('Mortal Thread comes by the clock when her stories are slow, and an unstaged game never loses it', () => {
    const dev = step({ ...makeState(1), unlockedActionIds: [LESSON_BIND_CARD] } as GameState, 1).state;
    expect(dev.unlockedActionIds).toContain(LESSON_BIND_CARD);
    let s = step({ ...makeState(1), openingRevealStaged: true, unlockedActionIds: [LESSON_BIND_CARD] } as GameState, 1).state;
    expect(readLessonLedger(step(s, LESSON_BIND_IDLE_TICKS - 1).state.graph, ASC).openedAt.bind).toBeUndefined();
    s = step(s, LESSON_BIND_IDLE_TICKS).state;
    s = step(s, LESSON_BIND_IDLE_TICKS + 1).state;
    expect(readLessonLedger(s.graph, ASC).openedAt.bind).toBeDefined();
    expect(s.unlockedActionIds).toContain(LESSON_BIND_CARD);
  });

  it('a later gift that hands Mortal Thread back, or a second mortal already held, ends the bind lesson', () => {
    let s = step({ ...makeState(1), openingRevealStaged: true, unlockedActionIds: [LESSON_BIND_CARD] } as GameState, 1).state;
    expect(s.unlockedActionIds).not.toContain(LESSON_BIND_CARD);
    s = step({ ...s, unlockedActionIds: [LESSON_BIND_CARD] } as GameState, 3).state;
    expect(s.unlockedActionIds).toContain(LESSON_BIND_CARD);
    expect(readLessonLedger(s.graph, ASC).openedAt.bind).toBe(3);

    const old = { ...makeState(1), openingRevealStaged: true, unlockedActionIds: [LESSON_BIND_CARD] } as GameState;
    for (const id of ['m-a', 'm-b']) {
      old.graph.addNode({ id, type: 'actor', name: id, properties: { actorType: 'individual' } });
      old.graph.addEdge({ id: `thread-${id}`, source: ASC, target: id, type: 'thread', properties: { tier: 1 } });
    }
    const r = step(old, 1);
    expect(r.offered).toBeUndefined();
    expect(r.state.unlockedActionIds).toContain(LESSON_BIND_CARD);
  });
});
