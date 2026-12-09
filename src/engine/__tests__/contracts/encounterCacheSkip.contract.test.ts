/**
 * Contract: `ensureEncounterCache` keeps its cache across a structural touch that
 * changed none of the cache's inputs, and rebuilds when one did change.
 *
 * Keeping it is only safe if a full build would have produced the same cache, so
 * every case compares the kept cache with a fresh build of the same world.
 */
import { describe, it, expect } from 'vitest';
import { WorldGraph } from '../../graph';
import {
  createSimulationRuntime,
  ensureEncounterCache,
  touchStructure,
  applyEncounterCacheUpdate,
} from '../../simulationRuntime';
import { EncounterCacheManager, buildDangerMap } from '../../encounterCache';
import type { GraphNode } from '../../../types/graph';
import type { HexTile } from '../../../types';

function place(id: string, subtype: string, col: number, row: number): GraphNode {
  return { id, type: 'location', name: id, properties: { locationSubtype: subtype, hexCol: col, hexRow: row } };
}

function world(): WorldGraph {
  const graph = new WorldGraph();
  graph.addNode(place('loc_a', 'hamlet', 0, 0));
  graph.addNode(place('loc_b', 'town', 3, 2));
  graph.addNode({ id: 'mortal_1', type: 'actor', name: 'Ama', properties: { actorType: 'individual' } });
  graph.addNode({ id: 'mortal_2', type: 'actor', name: 'Bel', properties: { actorType: 'individual' } });
  return graph;
}

const tiles: HexTile[] = [];

function fresh(graph: WorldGraph, tick: number): readonly unknown[] {
  const cache = new EncounterCacheManager();
  cache.buildFullCache(graph, tick, buildDangerMap(tiles));
  return cache.getAllEntries();
}

describe('encounter cache — skip a rebuild whose inputs did not change', () => {
  it('keeps the cache when the touch changed nothing about places', () => {
    const graph = world();
    const runtime = createSimulationRuntime();
    const first = ensureEncounterCache(runtime, graph, 10, tiles);
    const rebuilds = runtime.encounterCacheRebuildCount;

    // A scene outcome: two mortals now know each other.
    graph.addEdge({ id: 'e_knows', type: 'relates_to', source: 'mortal_1', target: 'mortal_2', properties: {} });
    touchStructure(runtime);

    const kept = ensureEncounterCache(runtime, graph, 11, tiles);
    expect(kept).toBe(first);
    expect(runtime.encounterCacheRebuildCount).toBe(rebuilds);
    expect(runtime.encounterCacheBuiltAt).toBe(runtime.structuralCacheVersion);
    expect(kept.getAllEntries()).toEqual(fresh(graph, 11));
  });

  it('rebuilds when a place changes what it is', () => {
    const graph = world();
    const runtime = createSimulationRuntime();
    ensureEncounterCache(runtime, graph, 10, tiles);
    const rebuilds = runtime.encounterCacheRebuildCount;

    graph.updateNode('loc_a', { properties: { locationSubtype: 'town' } });
    touchStructure(runtime);

    const rebuilt = ensureEncounterCache(runtime, graph, 10, tiles);
    expect(runtime.encounterCacheRebuildCount).toBe(rebuilds + 1);
    expect(rebuilt.getAllEntries()).toEqual(fresh(graph, 10));
  });

  it('rebuilds when a place is added', () => {
    const graph = world();
    const runtime = createSimulationRuntime();
    ensureEncounterCache(runtime, graph, 10, tiles);
    const rebuilds = runtime.encounterCacheRebuildCount;

    graph.addNode(place('loc_c', 'city', 6, 6));
    touchStructure(runtime);

    ensureEncounterCache(runtime, graph, 10, tiles);
    expect(runtime.encounterCacheRebuildCount).toBe(rebuilds + 1);
  });

  it('always rebuilds for real after an incremental update', () => {
    const graph = world();
    const runtime = createSimulationRuntime();
    ensureEncounterCache(runtime, graph, 10, tiles);
    applyEncounterCacheUpdate(runtime, () => { /* an incremental change, contents irrelevant */ });
    const rebuilds = runtime.encounterCacheRebuildCount;

    touchStructure(runtime);
    ensureEncounterCache(runtime, graph, 10, tiles);
    expect(runtime.encounterCacheRebuildCount).toBe(rebuilds + 1);
  });
});
