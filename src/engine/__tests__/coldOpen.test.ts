/**
 * The cold open (2026-12-11): the game opens on three mortals, the one chosen decides
 * the god's hunger, and the god's past comes back in pieces after the bond.
 */
import { describe, it, expect } from 'vitest';
import {
  applyRemembering,
  coldOpenHand,
  coldOpenQuietTicksLeft,
  createColdOpenState,
  drawColdOpenOffers,
  dueRemembering,
  godFaceUnremembered,
  identityFromColdOpen,
  noteColdOpenBond,
  rememberingHeldByChapter,
  type ColdOpenState,
} from '../coldOpen';
import { emptyAccount } from '../accountRecord';
import { WorldGraph } from '../graph';
import { ORIGIN_FRAGMENTS } from '../../data/remembrance-fragments';
import type { GameState } from '../../types/gameState';
import { HUNGER_CATALOG } from '../../data/hunger-catalog';
import { toStoredHungerId } from '../../types/hunger';
import {
  COLD_OPEN_CANDIDATE_COUNT,
  COLD_OPEN_HAND_SIZE,
  COLD_OPEN_QUIET_TICKS,
  COLD_OPEN_UNNAMED,
  REMEMBERING_CHAPTER_HOLD_MAX_TICKS,
  REMEMBERING_DUE_AFTER_BOND_TICKS,
  REMEMBERING_ORDER,
} from '../../data/cold-open-content';

const SEED = 4242;

describe('drawColdOpenOffers', () => {
  it('offers distinct mortals, each for a different hunger, the same for the same seed', () => {
    const account = emptyAccount(SEED);
    const offers = drawColdOpenOffers(account, SEED);
    expect(offers.length).toBeGreaterThan(0);
    expect(offers.length).toBeLessThanOrEqual(COLD_OPEN_CANDIDATE_COUNT);
    expect(new Set(offers.map(o => o.hunger.id)).size).toBe(offers.length);
    expect(new Set(offers.map(o => o.candidate.name)).size).toBe(offers.length);
    expect(new Set(offers.map(o => o.candidate.tempId)).size).toBe(offers.length);
    const again = drawColdOpenOffers(account, SEED);
    expect(again.map(o => [o.hunger.id, o.candidate.name])).toEqual(offers.map(o => [o.hunger.id, o.candidate.name]));
  });

  it('leads with a hunger woken this run', () => {
    const account = emptyAccount(SEED);
    const offers = drawColdOpenOffers(account, SEED);
    const last = offers[offers.length - 1].hunger;
    const led = drawColdOpenOffers(account, SEED, last.id);
    expect(led[0].hunger.id).toBe(last.id);
  });
});

describe('identityFromColdOpen', () => {
  it('builds an unnamed god for the hunger, the same for the same seed', () => {
    const hunger = HUNGER_CATALOG[0];
    const account = emptyAccount(SEED);
    const identity = identityFromColdOpen(hunger, account, null, SEED, COLD_OPEN_UNNAMED);
    expect(identity.divineName).toBe(COLD_OPEN_UNNAMED);
    expect(identity.hungerId).toBe(toStoredHungerId(hunger.id));
    expect(identity.originFragmentId).toBeTruthy();
    expect(identity.driveFragmentId).toBeTruthy();
    expect(identityFromColdOpen(hunger, account, null, SEED, COLD_OPEN_UNNAMED)).toEqual(identity);
  });
});

describe('coldOpenHand', () => {
  const nudge = (id: string, essenceCost: number, poleLean?: 'a' | 'b') => ({ id, essenceCost, poleLean });

  it('keeps one card for each way she may go and one that leans neither way', () => {
    const hand = coldOpenHand([
      nudge('a-dear', 9, 'a'), nudge('a-cheap', 3, 'a'), nudge('b-cheap', 2, 'b'),
      nudge('b-dear', 8, 'b'), nudge('steady-dear', 7), nudge('steady-cheap', 1), nudge('extra', 4),
    ]);
    expect(hand.map(n => n.id)).toEqual(['a-cheap', 'b-cheap', 'steady-cheap']);
  });

  it('fills up from what is there when a kind is missing, and never exceeds the hand size', () => {
    const hand = coldOpenHand([nudge('a1', 5, 'a'), nudge('a2', 2, 'a'), nudge('a3', 4, 'a'), nudge('a4', 1, 'a')]);
    expect(hand).toHaveLength(COLD_OPEN_HAND_SIZE);
    expect(hand.map(n => n.id)).toContain('a4');
    expect(coldOpenHand([])).toEqual([]);
  });
});

describe('the rememberings', () => {
  const cold = (over: Partial<ColdOpenState> = {}): ColdOpenState =>
    ({ ...createColdOpenState(drawColdOpenOffers(emptyAccount(SEED), SEED)[0].candidate), ...over });

  it('nothing is due before the bond, and the bond tick is noted once', () => {
    const state = { coldOpen: cold(), tick: 500 };
    expect(dueRemembering(state)).toBeNull();
    expect(godFaceUnremembered(state)).toBe(true);
    const bonded = { ...state, ...noteColdOpenBond(state) };
    expect(bonded.coldOpen?.bondTick).toBe(500);
    expect(noteColdOpenBond({ ...bonded, tick: 900 })).toEqual({});
    expect(noteColdOpenBond({ tick: 3 })).toEqual({});
  });

  it('come due in order, each after its wait', () => {
    const bondTick = 10;
    const [first, second] = REMEMBERING_ORDER;
    const at = (tick: number, remembered = {}) =>
      dueRemembering({ tick, coldOpen: cold({ bondTick, remembered: { origin: false, drive: false, name: false, ...remembered } }) });
    expect(at(bondTick + REMEMBERING_DUE_AFTER_BOND_TICKS[first] - 1)).toBeNull();
    expect(at(bondTick + REMEMBERING_DUE_AFTER_BOND_TICKS[first])).toBe(first);
    // A late first piece still comes before the second.
    expect(at(bondTick + REMEMBERING_DUE_AFTER_BOND_TICKS[second])).toBe(first);
    expect(at(bondTick + REMEMBERING_DUE_AFTER_BOND_TICKS[first], { [first]: true })).toBeNull();
    expect(at(bondTick + REMEMBERING_DUE_AFTER_BOND_TICKS[second], { [first]: true })).toBe(second);
    expect(at(99_999, { origin: true, drive: true, name: true })).toBeNull();
    expect(dueRemembering({ tick: 99_999 })).toBeNull();
  });

  it('wait while a chapter is open, but not for ever', () => {
    expect(rememberingHeldByChapter(null, 50)).toBe(false);
    expect(rememberingHeldByChapter(50, 50)).toBe(true);
    expect(rememberingHeldByChapter(50, 50 + REMEMBERING_CHAPTER_HOLD_MAX_TICKS)).toBe(true);
    expect(rememberingHeldByChapter(50, 51 + REMEMBERING_CHAPTER_HOLD_MAX_TICKS)).toBe(false);
  });
});

describe('coldOpenQuietTicksLeft', () => {
  it('runs one clear stretch of map after the bond and none outside a cold open', () => {
    const candidate = drawColdOpenOffers(emptyAccount(SEED), SEED)[0].candidate;
    const coldOpen = { ...createColdOpenState(candidate), bondTick: 20 };
    expect(coldOpenQuietTicksLeft({ tick: 20, coldOpen })).toBe(COLD_OPEN_QUIET_TICKS);
    expect(coldOpenQuietTicksLeft({ tick: 20 + COLD_OPEN_QUIET_TICKS, coldOpen })).toBe(0);
    expect(coldOpenQuietTicksLeft({ tick: 9_999, coldOpen })).toBe(0);
    expect(coldOpenQuietTicksLeft({ tick: 20, coldOpen: createColdOpenState(candidate) })).toBe(0);
    expect(coldOpenQuietTicksLeft({ tick: 20 })).toBe(0);
  });
});

describe('the name a god remembers (2026-12-26)', () => {
  const stateFor = (divineName = COLD_OPEN_UNNAMED): GameState => {
    const hunger = HUNGER_CATALOG[0];
    const identity = { ...identityFromColdOpen(hunger, emptyAccount(SEED), null, SEED, COLD_OPEN_UNNAMED), divineName };
    const graph = new WorldGraph();
    graph.addNode({ id: 'god', type: 'actor', name: divineName, properties: { actorType: 'god' } });
    return {
      tick: 30, graph, ascendantId: 'god', ascendantIdentity: identity, recentEvents: [],
      coldOpen: { ...createColdOpenState(drawColdOpenOffers(emptyAccount(SEED), SEED)[0].candidate), bondTick: 1 },
    } as unknown as GameState;
  };

  it('an unnamed god goes by the name typed in its first memory, on the rail and in the world', () => {
    const state = stateFor();
    const patch = applyRemembering(state, { piece: 'origin', fragment: ORIGIN_FRAGMENTS[0], mortalName: 'Ina' }, SEED);
    expect(patch.ascendantIdentity?.divineName).toBe('Ina');
    expect(state.graph.getNode('god')?.name).toBe('Ina');
  });

  it('a blank name leaves the god unnamed, and a god that has a name keeps it', () => {
    const blank = stateFor();
    expect(applyRemembering(blank, { piece: 'origin', fragment: ORIGIN_FRAGMENTS[0], mortalName: '  ' }, SEED).ascendantIdentity?.divineName)
      .toBe(COLD_OPEN_UNNAMED);
    const named = stateFor('Vara');
    expect(applyRemembering(named, { piece: 'origin', fragment: ORIGIN_FRAGMENTS[0], mortalName: 'Ina' }, SEED).ascendantIdentity?.divineName)
      .toBe('Vara');
  });

  it('the name memory still renames the god', () => {
    const state = stateFor();
    const first = applyRemembering(state, { piece: 'origin', fragment: ORIGIN_FRAGMENTS[0], mortalName: 'Ina' }, SEED);
    const next = { ...state, ...first } as GameState;
    expect(applyRemembering(next, { piece: 'name', divineName: 'Ashen Scale' }, SEED).ascendantIdentity?.divineName).toBe('Ashen Scale');
    expect(next.graph.getNode('god')?.name).toBe('Ashen Scale');
  });
});
