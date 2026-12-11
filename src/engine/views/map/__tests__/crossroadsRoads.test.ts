/**
 * The Crossroads on the map: the mortal's page row, with each road's hex and distance.
 */
import { describe, it, expect, vi } from 'vitest';

vi.mock('../../../intentionReading', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return { ...actual, canReadIntention: () => ({ readable: true, secret: false }) };
});

import { WorldGraph } from '../../../graph';
import type { GameState } from '../../../../types/gameState';
import type { CrossroadsSnapshot } from '../../../crossroads';
import { buildCrossroadsSection } from '../../subjects/crossroadsRow';
import { buildMapCrossroads, mapCrossroadsSignature, roadDistanceWords } from '../crossroadsRoads';

const GOD = 'god';
const KAEL = 'ind_kael';

const TORN: CrossroadsSnapshot = {
  tick: 9,
  options: [
    { family: 'encounter', templateId: 'duel', targetId: 'greyford', score: 1, reach: 'iron' },
    { family: 'encounter', templateId: 'feast', targetId: 'home', score: 0.9, reach: 'gold' },
    { family: 'strategic_action', templateId: 'survey', targetId: 'nowhere', score: 0.5, reach: 'eye' },
  ],
};

function makeState(opts: { threaded?: boolean; snapshot?: CrossroadsSnapshot | null } = {}): GameState {
  const g = new WorldGraph();
  g.addNode({ id: GOD, type: 'actor', name: 'The God', properties: { actorType: 'ascendant' } });
  g.addNode({ id: 'home', type: 'location', name: 'Hawk-crest', properties: { hexCol: 2, hexRow: 2 } });
  g.addNode({ id: 'greyford', type: 'location', name: 'Greyford', properties: { hexCol: 5, hexRow: 2 } });
  g.addNode({ id: 'nowhere', type: 'location', name: 'The Sunken Chapel', properties: {} });
  g.addNode({
    id: KAEL, type: 'actor', name: 'Kael',
    properties: { actorType: 'individual', ...(opts.snapshot === null ? {} : { crossroads: opts.snapshot ?? TORN }) },
  });
  g.addEdge({ id: 'at', source: KAEL, target: 'home', type: 'located_at', properties: {} });
  if (opts.threaded !== false) {
    g.addEdge({ id: 'thr', source: GOD, target: KAEL, type: 'thread', properties: { bondReception: 'devotion' } });
  }
  return {
    tick: 10,
    graph: g,
    ascendantId: GOD,
    essencePool: { force: 10, life: 10, energy: 10, matter: 10, mind: 10, spirit: 10, time: 10, entropy: 10 },
  } as unknown as GameState;
}

describe('buildMapCrossroads', () => {
  it('is closed wherever the page row is closed', () => {
    expect(buildMapCrossroads(makeState({ threaded: false }), KAEL)).toBeNull();
    expect(buildMapCrossroads(makeState({ snapshot: null }), KAEL)).toBeNull();
    expect(buildMapCrossroads(makeState(), null)).toBeNull();
    expect(buildMapCrossroads(makeState(), 'no_such_mortal')).toBeNull();
  });

  it('carries the page row\'s own tiles, in the mortal\'s order', () => {
    const state = makeState();
    const vm = buildMapCrossroads(state, KAEL)!;
    const row = buildCrossroadsSection(state, KAEL)!;
    expect(vm.roads.map(r => r.tile)).toEqual(row.tiles);
    expect(vm.roads.map(r => r.rank)).toEqual([0, 1, 2]);
    expect(vm.act).toEqual(row.act);
    expect(vm.agentName).toBe('Kael');
  });

  it('places each road on its hex and counts the hexes from the mortal', () => {
    const vm = buildMapCrossroads(makeState(), KAEL)!;
    expect(vm.mortalHex).toEqual({ col: 2, row: 2 });
    expect(vm.roads[0]).toMatchObject({ hex: { col: 5, row: 2 }, hexesAway: 3 });
    expect(vm.roads[1]).toMatchObject({ hex: { col: 2, row: 2 }, hexesAway: 0 });
  });

  it('keeps a road whose place has no hex, without a mark', () => {
    const vm = buildMapCrossroads(makeState(), KAEL)!;
    expect(vm.roads[2]).toMatchObject({ hex: null, hexesAway: null });
  });
});

describe('roadDistanceWords', () => {
  it('says here, one hex, many hexes, or nothing', () => {
    expect(roadDistanceWords(0)).toBe('here');
    expect(roadDistanceWords(1)).toBe('1 hex away');
    expect(roadDistanceWords(4)).toBe('4 hexes away');
    expect(roadDistanceWords(null)).toBeNull();
  });
});

describe('mapCrossroadsSignature', () => {
  it('holds still for the same reading and moves when the mortal does', () => {
    const state = makeState();
    const before = mapCrossroadsSignature(buildMapCrossroads(state, KAEL));
    expect(mapCrossroadsSignature(buildMapCrossroads(state, KAEL))).toBe(before);
    state.graph.getNode('home')!.properties.hexCol = 3;
    expect(mapCrossroadsSignature(buildMapCrossroads(state, KAEL))).not.toBe(before);
    expect(mapCrossroadsSignature(null)).toBe('');
  });
});
