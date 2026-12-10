/**
 * THR-2277 — the WorldGraph type indexes must answer exactly what a full scan would,
 * in the same order. Order matters: seeded runs replay identically only if every
 * reader that iterates "all nodes of type T" sees the same sequence as before.
 *
 * The reference answers are computed from the base collections (`getAllNodes`,
 * `getAllEdges`, the untyped adjacency), which the indexes do not serve.
 */
import { describe, it, expect } from 'vitest';
import { WorldGraph } from '../graph';
import type { EdgeType, NodeType } from '../../types/graph';

const NODE_TYPES = ['actor', 'location', 'artifact'] as NodeType[];
const EDGE_TYPES = ['located_at', 'has_trait', 'relates_to', 'trades_with'] as EdgeType[];

/** Small deterministic PRNG so the mutation sequence is fixed (NFP #3). */
function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function ids<T extends { id: string }>(xs: T[]): string[] {
  return xs.map(x => x.id);
}

function assertIndexesMatchScan(graph: WorldGraph): void {
  const allNodes = graph.getAllNodes();
  const allEdges = graph.getAllEdges();
  for (const t of NODE_TYPES) {
    expect(ids(graph.getNodesByType(t))).toEqual(ids(allNodes.filter(n => n.type === t)));
  }
  for (const t of EDGE_TYPES) {
    expect(ids(graph.getEdgesByType(t))).toEqual(ids(allEdges.filter(e => e.type === t)));
  }
  for (const node of allNodes) {
    const out = graph.getOutgoingEdges(node.id);
    const inc = graph.getIncomingEdges(node.id);
    for (const t of EDGE_TYPES) {
      expect(ids(graph.getOutgoingEdges(node.id, t))).toEqual(ids(out.filter(e => e.type === t)));
      expect(ids(graph.getIncomingEdges(node.id, t))).toEqual(ids(inc.filter(e => e.type === t)));
    }
  }
}

describe('WorldGraph type indexes (THR-2277)', () => {
  it('match a full scan, in order, through a long random mix of writes', () => {
    const rand = lcg(42);
    const pick = <T>(xs: T[]): T => xs[Math.floor(rand() * xs.length)];
    const graph = new WorldGraph();
    let nextNode = 0;
    let nextEdge = 0;

    for (let step = 0; step < 1500; step++) {
      const nodes = graph.getAllNodes();
      const edges = graph.getAllEdges();
      const r = rand();
      if (nodes.length < 4 || r < 0.25) {
        const id = `n${nextNode++}`;
        graph.addNode({ id, type: pick(NODE_TYPES), name: id, properties: {} });
      } else if (r < 0.55) {
        const id = `e${nextEdge++}`;
        graph.addEdge({ id, source: pick(nodes).id, target: pick(nodes).id, type: pick(EDGE_TYPES), properties: {} });
      } else if (r < 0.65 && edges.length > 0) {
        graph.removeEdge(pick(edges).id);
      } else if (r < 0.72) {
        graph.removeNode(pick(nodes).id);
      } else if (r < 0.80 && edges.length > 0) {
        graph.retargetEdgeSource(pick(edges).id, pick(nodes).id);
      } else if (r < 0.86) {
        graph.updateNode(pick(nodes).id, { type: pick(NODE_TYPES) });
      } else if (r < 0.92 && edges.length > 0) {
        graph.updateEdge(pick(edges).id, { type: pick(EDGE_TYPES) });
      } else if (edges.length > 0) {
        graph.updateEdge(pick(edges).id, { properties: { touched: step } });
      }
      if (step % 50 === 0) assertIndexesMatchScan(graph);
    }
    assertIndexesMatchScan(graph);
  });

  it('a re-added node goes to the end of its type, as it does in the node map', () => {
    const graph = new WorldGraph();
    for (const id of ['a', 'b', 'c']) graph.addNode({ id, type: 'actor', name: id, properties: {} });
    graph.removeNode('a');
    graph.addNode({ id: 'a', type: 'actor', name: 'a', properties: {} });
    expect(ids(graph.getNodesByType('actor'))).toEqual(['b', 'c', 'a']);
  });

  it('a node whose type changes keeps its place in the new type', () => {
    const graph = new WorldGraph();
    graph.addNode({ id: 'x', type: 'location', name: 'x', properties: {} });
    graph.addNode({ id: 'y', type: 'actor', name: 'y', properties: {} });
    graph.updateNode('x', { type: 'actor' });
    expect(ids(graph.getNodesByType('actor'))).toEqual(['x', 'y']);
    expect(graph.getNodesByType('location')).toEqual([]);
  });

  it('returns the current node record after a property update', () => {
    const graph = new WorldGraph();
    graph.addNode({ id: 'x', type: 'actor', name: 'x', properties: { a: 1 } });
    graph.updateNode('x', { properties: { a: 2 } });
    expect(graph.getNodesByType('actor')[0].properties.a).toBe(2);
  });
});

describe('effect-bearer index and insertion order', () => {
  const item = (id: string, effects?: unknown[]) => ({
    id, type: 'artifact' as const, name: id, properties: effects ? { effects } : {},
  });

  it('tracks nodes that carry effects through add, update and remove', () => {
    const g = new WorldGraph();
    g.addNode(item('plain'));
    g.addNode(item('charm', [{ type: 'aura' }]));
    expect([...g.getEffectBearerIds()]).toEqual(['charm']);

    g.updateNode('plain', { properties: { effects: [] } });
    expect(new Set(g.getEffectBearerIds())).toEqual(new Set(['charm', 'plain']));

    g.updateNode('charm', { properties: { effects: undefined } });
    expect([...g.getEffectBearerIds()]).toEqual(['plain']);

    g.removeNode('plain');
    expect([...g.getEffectBearerIds()]).toEqual([]);
  });

  it('recomputes an effects memo only when effects change', () => {
    const g = new WorldGraph();
    g.addNode(item('charm', [{ type: 'aura' }]));
    let runs = 0;
    const read = () => g.memoizeOnEffects('test', () => ++runs);
    read(); read();
    expect(runs).toBe(1);

    g.updateNode('charm', { properties: { name: 'renamed' } as never });
    read();
    expect(runs).toBe(1);

    g.updateNode('charm', { properties: { effects: [] } });
    read();
    expect(runs).toBe(2);
  });

  it('orders nodes as a type scan meets them', () => {
    const g = new WorldGraph();
    for (const id of ['c', 'a', 'b']) g.addNode(item(id));
    const order = g.getNodesByType('artifact').map(n => n.id);
    const sorted = ['a', 'b', 'c'].sort((x, y) => g.getNodeInsertionOrder(x) - g.getNodeInsertionOrder(y));
    expect(sorted).toEqual(order);
    expect(g.getNodeInsertionOrder('missing')).toBe(Infinity);
  });
});
