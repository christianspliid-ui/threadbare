/**
 * A claimed place gives a card, once, and the card fits the place.
 */
import { describe, it, expect } from 'vitest';
import { WorldGraph } from '../graph';
import type { GameState } from '../../types/gameState';
import { phasePlaceCards, pickPlaceCard, placeCardCandidates } from '../placeCards';
import {
  PLACE_CARDS_SITE,
  PLACE_CARDS_TOWN,
  PLACE_CARD_FOR_POOR,
  PLACE_CARD_FOR_UNREST,
} from '../../data/place-cards-content';
import { getUnifiedTemplateById } from '../../data/unified-action-templates';

const GOD = 'god';
const SRC = { kind: 'shrine', sphereAffinity: 'mind', sanctity: 0.3, tier: 'dormant', discoveredBy: GOD };

function makeState(places: Array<{ id: string; name: string; props?: Record<string, unknown> }>, unlocked: string[] = []): GameState {
  const g = new WorldGraph();
  g.addNode({ id: GOD, type: 'actor', name: 'The God', properties: { actorType: 'ascendant', homeSeatLocationId: 'seat' } });
  g.addNode({ id: 'seat', type: 'location', name: 'Hawkgate', properties: { locationSubtype: 'town', essenceSource: SRC } });
  g.addEdge({ id: 'c_seat', source: GOD, target: 'seat', type: 'controls', properties: {} });
  for (const p of places) {
    g.addNode({ id: p.id, type: 'location', name: p.name, properties: { locationSubtype: 'town', essenceSource: SRC, ...(p.props ?? {}) } });
    g.addEdge({ id: `c_${p.id}`, source: GOD, target: p.id, type: 'controls', properties: {} });
  }
  return { tick: 12, graph: g, ascendantId: GOD, unlockedActionIds: unlocked, tickEvents: [] } as unknown as GameState;
}

describe('place card lists', () => {
  it('name only cards that exist and that a god can cast on a place', () => {
    for (const id of [...PLACE_CARDS_TOWN, ...PLACE_CARDS_SITE, PLACE_CARD_FOR_POOR, PLACE_CARD_FOR_UNREST]) {
      const t = getUnifiedTemplateById(id);
      expect(t, id).toBeTruthy();
      expect(t!.actorAffinities, id).toContain('ascendant');
    }
  });
});

describe('placeCardCandidates', () => {
  it('puts the calming card first for a restless town and the trade card first for a poor one', () => {
    const state = makeState([
      { id: 'a', name: 'Stonebridge', props: { unrest: 0.7, prosperity: 0.8 } },
      { id: 'b', name: 'Blackwood', props: { unrest: 0.1, prosperity: 0.2 } },
    ]);
    expect(placeCardCandidates(state.graph.getNode('a')!)[0]).toBe(PLACE_CARD_FOR_UNREST);
    expect(placeCardCandidates(state.graph.getNode('b')!)[0]).toBe(PLACE_CARD_FOR_POOR);
  });

  it('gives a holy site its own cards', () => {
    const state = makeState([{ id: 's', name: 'The Old Stones', props: { locationSubtype: 'shrine' } }]);
    expect(placeCardCandidates(state.graph.getNode('s')!)).toEqual([...PLACE_CARDS_SITE]);
  });

  it('skips a card the god already holds', () => {
    const state = makeState([{ id: 's', name: 'The Old Stones', props: { locationSubtype: 'shrine' } }]);
    expect(pickPlaceCard(state.graph.getNode('s')!, new Set([PLACE_CARDS_SITE[0]]))).toBe(PLACE_CARDS_SITE[1]);
  });
});

describe('phasePlaceCards', () => {
  it('gives nothing for the seat alone', () => {
    expect(phasePlaceCards(makeState([]))).toEqual({});
  });

  it('gives one card per newly claimed place, with a notice that names both', () => {
    const state = makeState([{ id: 'a', name: 'Stonebridge' }, { id: 'b', name: 'Blackwood' }]);
    const out = phasePlaceCards(state);
    const given = out.placeCardsGiven!;
    expect(Object.keys(given).sort()).toEqual(['a', 'b']);
    expect(given.a).not.toBe(given.b);
    expect(out.unlockedActionIds).toEqual(expect.arrayContaining([given.a, given.b]));
    expect(out.tickEvents).toHaveLength(2);
    expect(out.tickEvents![0].message).toMatch(/^New card from (Stonebridge|Blackwood): .+\.$/);
    expect(out.tickEvents![0].notification).toEqual({ channel: 'toast' });
  });

  it('gives a place its card only once', () => {
    const state = makeState([{ id: 'a', name: 'Stonebridge' }]);
    const first = phasePlaceCards(state);
    const again = phasePlaceCards({ ...state, ...first } as GameState);
    expect(again).toEqual({});
  });

  it('gives nothing when every card is already open (dev games)', () => {
    const state = { ...makeState([{ id: 'a', name: 'Stonebridge' }]), unlockedActionIds: undefined } as GameState;
    expect(phasePlaceCards(state)).toEqual({});
  });

  it('is the same for the same world', () => {
    const a = phasePlaceCards(makeState([{ id: 'a', name: 'Stonebridge' }]));
    const b = phasePlaceCards(makeState([{ id: 'a', name: 'Stonebridge' }]));
    expect(a.placeCardsGiven).toEqual(b.placeCardsGiven);
  });
});
