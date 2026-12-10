/**
 * WorldGraph — the runtime simulation graph.
 *
 * Typed property graph with O(1) node/edge access via Maps,
 * and adjacency index for fast neighborhood queries.
 */
import type { GraphNode, GraphEdge, GraphMutation, NodeType, EdgeType } from '../types/graph';
import { EDGE_SCHEMA, matchesNodeType, GRAPH_SCHEMA_VALIDATION_ENABLED } from '../types/edgeSchema';
import { WORLD_OBJECT_VALIDATION_ENABLED, validateNodeAgainstRegistry, reportNodeSchemaViolation } from '../types/nodeSchema';

export class WorldGraph {
  private nodes = new Map<string, GraphNode>();
  private edges = new Map<string, GraphEdge>();

  // Adjacency indices for O(1) neighborhood queries
  private outgoing = new Map<string, Set<string>>(); // nodeId → Set<edgeId>
  private incoming = new Map<string, Set<string>>(); // nodeId → Set<edgeId>

  /**
   * Type indexes (THR-2277). Every per-tick reader that asks "all nodes of type T",
   * "all edges of type T" or "node N's outgoing/incoming edges of type T" used to walk
   * the whole world (or the node's whole adjacency) and filter; with ~5k nodes and
   * ~12k edges, repeated per actor, that was the largest single cost of a tick.
   *
   * **Order contract (NFP #3 — determinism).** Each index is a subsequence of the
   * collection it narrows, in the same order: a JS `Set` iterates in insertion order,
   * and every insert/delete here mirrors the insert/delete on `nodes` / `edges` /
   * `outgoing` / `incoming`. The one write that would reorder — a type change through
   * `updateNode` / `updateEdge`, which keeps the record's position in the base map —
   * rebuilds the affected type sets from the base collection rather than appending.
   * So every reader sees exactly the sequence the old full-scan-and-filter produced,
   * and seeded runs replay identically.
   */
  private nodesByType = new Map<string, Set<string>>(); // NodeType → Set<nodeId>
  private edgesByType = new Map<string, Set<string>>(); // EdgeType → Set<edgeId>
  private outgoingByType = new Map<string, Map<string, Set<string>>>(); // nodeId → EdgeType → Set<edgeId>
  private incomingByType = new Map<string, Map<string, Set<string>>>(); // nodeId → EdgeType → Set<edgeId>

  /**
   * Insertion order of each live node (the order `nodes`, and so every type index,
   * iterates in). Lets a reader that found a handful of nodes another way put them
   * back in the order a full `getNodesByType` scan would have met them (NFP #3)
   * without walking every node of the type.
   */
  private nodeSeq = new Map<string, number>();
  private nextNodeSeq = 0;

  /**
   * Ids of nodes that carry an `effects` property (items, traits, bonds), kept in step
   * by `addNode`, `updateNode` and `removeNode`. First reader: the aura search in
   * effectAura.ts, which used to resolve every person's position to find the few aura
   * carriers. A write that sets `node.properties.effects` in place, bypassing
   * `updateNode`, is invisible here; nothing in the engine does that today.
   */
  private effectBearers = new Set<string>();
  /** Moves whenever the effect-bearer set or any node's `effects` changes. */
  private _effectsVersion = 0;
  private memo = new Map<string, { key: number; value: unknown }>();

  private static addToIndex(index: Map<string, Set<string>>, key: string, id: string): void {
    let set = index.get(key);
    if (!set) {
      set = new Set();
      index.set(key, set);
    }
    set.add(id);
  }

  private static addToAdjacencyIndex(
    index: Map<string, Map<string, Set<string>>>,
    nodeId: string,
    edgeType: string,
    edgeId: string,
  ): void {
    let byType = index.get(nodeId);
    if (!byType) {
      byType = new Map();
      index.set(nodeId, byType);
    }
    WorldGraph.addToIndex(byType, edgeType, edgeId);
  }

  /**
   * Rebuild one node's per-type adjacency from its full adjacency set, preserving that
   * set's order. Only called on the rare edge type change (see the order contract).
   */
  private rebuildAdjacencyIndex(
    full: Map<string, Set<string>>,
    index: Map<string, Map<string, Set<string>>>,
    nodeId: string,
  ): void {
    const edgeIds = full.get(nodeId);
    if (!edgeIds) {
      index.delete(nodeId);
      return;
    }
    const byType = new Map<string, Set<string>>();
    for (const eid of edgeIds) {
      const edge = this.edges.get(eid);
      if (edge) WorldGraph.addToIndex(byType, edge.type, eid);
    }
    index.set(nodeId, byType);
  }

  /**
   * Removal notification (THR-1296 §4). Registered per session; unset by default.
   *
   * `removeNode` is the sole funnel all ~25 deleting call sites already pass
   * through, and it was entirely silent — so a reaper could take a node an
   * undertaking had bound as must-persist and nothing would ever notice. One seam
   * covers every reaper, including those that bypass the lifecycle entirely
   * (`battleAftermath` sublocation destruction — its commander kill has gone through
   * the death funnel since THR-1566) and any reaper
   * not yet written; per-reaper enforcement would have been routed around by the
   * unguarded generic `remove_node` GraphOp.
   *
   * Cost is one callback invocation on a rare event — removals are not per-tick
   * work. Fail-soft in both directions: unset, the binder's lazy dual gone-test
   * catches the breakage one checkpoint later; and a throwing callback must never
   * take the tick loop down with it (NFP #4), so the invocation is guarded.
   */
  onNodeRemoved?: (nodeId: string) => void;

  // --- Node operations ---

  addNode(node: GraphNode): void {
    if (this.nodes.has(node.id)) {
      throw new Error(`Duplicate node ID: ${node.id}`);
    }
    // THR-1394: the write-time half of the world-object model. Dev-mode only, warn-once,
    // never blocks the write (see src/types/nodeSchema.ts for the posture).
    if (WORLD_OBJECT_VALIDATION_ENABLED && import.meta.env?.DEV) {
      const violation = validateNodeAgainstRegistry(node);
      if (violation) reportNodeSchemaViolation(violation);
    }
    this.nodes.set(node.id, { ...node, properties: { ...node.properties } });
    this.outgoing.set(node.id, new Set());
    this.incoming.set(node.id, new Set());
    this.outgoingByType.set(node.id, new Map());
    this.incomingByType.set(node.id, new Map());
    WorldGraph.addToIndex(this.nodesByType, node.type, node.id);
    this.nodeSeq.set(node.id, this.nextNodeSeq++);
    if (node.properties.effects !== undefined) {
      this.effectBearers.add(node.id);
      this._effectsVersion++;
    }
  }

  getNode(id: string): GraphNode | undefined {
    return this.nodes.get(id);
  }

  removeNode(id: string): void {
    // Only notify for a node that was actually here — removing an absent id is a
    // no-op today and must stay one, or every speculative delete fires a severance.
    const existed = this.nodes.has(id);

    // Remove all connected edges first
    const allEdges = this.getAllEdgesForNode(id);
    for (const edge of allEdges) {
      this.removeEdge(edge.id);
    }
    const removed = this.nodes.get(id);
    if (removed) this.nodesByType.get(removed.type)?.delete(id);
    this.nodes.delete(id);
    this.outgoing.delete(id);
    this.incoming.delete(id);
    this.outgoingByType.delete(id);
    this.incomingByType.delete(id);
    this.nodeSeq.delete(id);
    if (this.effectBearers.delete(id)) this._effectsVersion++;

    // Notify AFTER the removal completes, so an observer that re-reads the graph
    // sees the world the removal produced rather than a half-torn-down one.
    if (existed && this.onNodeRemoved) {
      try {
        this.onNodeRemoved(id);
      } catch {
        // NFP #4: the tick loop must never crash. A broken observer degrades to
        // the unset case — lazy validation catches the breakage at the next bind.
      }
    }
  }

  updateNode(id: string, updates: Partial<GraphNode>): void {
    const existing = this.nodes.get(id);
    if (!existing) throw new Error(`Node not found: ${id}`);
    const next = {
      ...existing,
      ...updates,
      id: existing.id, // ID is immutable
      properties: updates.properties
        ? { ...existing.properties, ...updates.properties }
        : existing.properties,
    };
    this.nodes.set(id, next);
    if (updates.properties && 'effects' in updates.properties) {
      if (next.properties.effects !== undefined) this.effectBearers.add(id);
      else this.effectBearers.delete(id);
      this._effectsVersion++;
    }
    if (next.type !== existing.type) {
      // Keeps its position in `nodes`, so rebuild both type sets in that order.
      this.rebuildNodeTypeIndex(existing.type);
      this.rebuildNodeTypeIndex(next.type);
    }
  }

  private rebuildNodeTypeIndex(type: string): void {
    const ids = new Set<string>();
    for (const node of this.nodes.values()) {
      if (node.type === type) ids.add(node.id);
    }
    this.nodesByType.set(type, ids);
  }

  /** Where `id` sits in node insertion order; `Infinity` for a node not in the graph. */
  getNodeInsertionOrder(id: string): number {
    return this.nodeSeq.get(id) ?? Infinity;
  }

  /** Ids of nodes that carry an `effects` property, in no promised order. */
  getEffectBearerIds(): ReadonlySet<string> {
    return this.effectBearers;
  }

  /**
   * A value derived from the effect bearers alone, recomputed only when one of them
   * is added, removed or has its `effects` rewritten. Lives on the graph instance, so
   * it is per session by construction.
   */
  memoizeOnEffects<T>(slot: string, compute: () => T): T {
    const hit = this.memo.get(slot);
    if (hit && hit.key === this._effectsVersion) return hit.value as T;
    const value = compute();
    this.memo.set(slot, { key: this._effectsVersion, value });
    return value;
  }

  getNodesByType(type: NodeType): GraphNode[] {
    const ids = this.nodesByType.get(type);
    if (!ids) return [];
    const result: GraphNode[] = [];
    for (const id of ids) result.push(this.nodes.get(id)!);
    return result;
  }

  /**
   * Every node, regardless of type — the node-side counterpart of `getAllEdges()`.
   *
   * THR-1032: three call sites already assumed this existed and threw
   * `getAllNodes is not a function` on every invocation — the CLI's documented
   * `graph` command (which crashed the whole REPL process, not fail-soft), and
   * `__DEBUG.consequencesFor`. The omission was the defect, not the callers: the
   * edge side has had `getAllEdges()` since the class was written.
   *
   * Prefer `getNodesByType()` when you know the type — this is a full scan.
   */
  getAllNodes(): GraphNode[] {
    return Array.from(this.nodes.values());
  }

  // --- Edge operations ---

  addEdge(edge: GraphEdge): void {
    if (this.edges.has(edge.id)) {
      throw new Error(`Duplicate edge ID: ${edge.id}`);
    }
    if (!this.nodes.has(edge.source)) {
      throw new Error(`Source node not found: ${edge.source}`);
    }
    if (!this.nodes.has(edge.target)) {
      throw new Error(`Target node not found: ${edge.target}`);
    }

    // Dev-mode schema validation — warn on constraint violations, never throw
    if (import.meta.env?.DEV && GRAPH_SCHEMA_VALIDATION_ENABLED) {
      const schema = EDGE_SCHEMA[edge.type as EdgeType];
      if (!schema) {
        console.warn(`[GraphSchema] Unknown edge type: "${edge.type}". Not in EDGE_SCHEMA.`);
      } else {
        const sourceNode = this.nodes.get(edge.source);
        const targetNode = this.nodes.get(edge.target);
        if (sourceNode && !matchesNodeType(sourceNode.type, schema.sourceNodeType)) {
          console.warn(
            `[GraphSchema] Edge "${edge.type}" source should be ${JSON.stringify(schema.sourceNodeType)}, got "${sourceNode.type}" (edge ${edge.id})`,
          );
        }
        if (targetNode && !matchesNodeType(targetNode.type, schema.targetNodeType)) {
          console.warn(
            `[GraphSchema] Edge "${edge.type}" target should be ${JSON.stringify(schema.targetNodeType)}, got "${targetNode.type}" (edge ${edge.id})`,
          );
        }
        for (const prop of schema.requiredProperties) {
          if (!(prop in edge.properties)) {
            console.warn(
              `[GraphSchema] Edge "${edge.type}" missing required property: "${prop}" (edge ${edge.id})`,
            );
          }
        }
      }
    }

    this.edges.set(edge.id, { ...edge, properties: { ...edge.properties } });
    this.outgoing.get(edge.source)!.add(edge.id);
    this.incoming.get(edge.target)!.add(edge.id);
    WorldGraph.addToIndex(this.edgesByType, edge.type, edge.id);
    WorldGraph.addToAdjacencyIndex(this.outgoingByType, edge.source, edge.type, edge.id);
    WorldGraph.addToAdjacencyIndex(this.incomingByType, edge.target, edge.type, edge.id);
  }

  getEdge(id: string): GraphEdge | undefined {
    return this.edges.get(id);
  }

  removeEdge(id: string): void {
    const edge = this.edges.get(id);
    if (!edge) return;
    this.outgoing.get(edge.source)?.delete(id);
    this.incoming.get(edge.target)?.delete(id);
    this.outgoingByType.get(edge.source)?.get(edge.type)?.delete(id);
    this.incomingByType.get(edge.target)?.get(edge.type)?.delete(id);
    this.edgesByType.get(edge.type)?.delete(id);
    this.edges.delete(id);
  }

  /**
   * Move an edge to a new source, reindexing atomically (THR-1297).
   *
   * **Why this is not `updateEdge({ source })`.** `updateEdge` rewrites the edge
   * record but never touches the `outgoing`/`incoming` adjacency maps, so passing a
   * new `source` there leaves the index pointing at the old node — the edge would
   * still answer `getOutgoingEdges(oldSource)` and never answer for the new one, with
   * no error. Measured at the time of writing, every one of the ~30 `updateEdge`
   * callers passes `properties` only, so nothing depended on that behaviour; this
   * method exists so the first caller that needs a retarget does not discover the
   * trap the hard way.
   *
   * The atomicity matters to holdings specifically: a seize implemented as
   * remove-then-add leaves an instant where nobody owns the place, and
   * add-then-remove leaves an instant where two actors do — and `[0]?.source` readers
   * would sample either. One reindexing call has no such instant.
   *
   * No-ops on a missing edge (NFP #4 — fail-soft, never throws into a tick phase).
   */
  retargetEdgeSource(id: string, newSource: string): void {
    const existing = this.edges.get(id);
    if (!existing) return;
    if (existing.source === newSource) return;

    this.outgoing.get(existing.source)?.delete(id);
    if (!this.outgoing.has(newSource)) this.outgoing.set(newSource, new Set());
    this.outgoing.get(newSource)!.add(id);
    this.outgoingByType.get(existing.source)?.get(existing.type)?.delete(id);
    WorldGraph.addToAdjacencyIndex(this.outgoingByType, newSource, existing.type, id);
    this.edges.set(id, { ...existing, source: newSource });
  }

  updateEdge(id: string, updates: Partial<GraphEdge>): void {
    const existing = this.edges.get(id);
    if (!existing) throw new Error(`Edge not found: ${id}`);
    const next = {
      ...existing,
      ...updates,
      id: existing.id,
      properties: updates.properties
        ? { ...existing.properties, ...updates.properties }
        : existing.properties,
    };
    this.edges.set(id, next);
    if (next.type !== existing.type) {
      // No caller does this today (every updateEdge passes properties only). If one
      // ever does, rebuild the touched indexes in base-collection order so readers
      // see the same sequence a full scan would. The adjacency sets are the ones the
      // edge is filed under — `updateEdge` never reindexes source/target (see
      // `retargetEdgeSource`), so look it up where it actually sits.
      this.rebuildEdgeTypeIndex(existing.type);
      this.rebuildEdgeTypeIndex(next.type);
      for (const [nodeId, set] of this.outgoing) {
        if (set.has(id)) this.rebuildAdjacencyIndex(this.outgoing, this.outgoingByType, nodeId);
      }
      for (const [nodeId, set] of this.incoming) {
        if (set.has(id)) this.rebuildAdjacencyIndex(this.incoming, this.incomingByType, nodeId);
      }
    }
  }

  private rebuildEdgeTypeIndex(type: string): void {
    const ids = new Set<string>();
    for (const edge of this.edges.values()) {
      if (edge.type === type) ids.add(edge.id);
    }
    this.edgesByType.set(type, ids);
  }

  getOutgoingEdges(nodeId: string, edgeType?: EdgeType): GraphEdge[] {
    const edgeIds = edgeType
      ? this.outgoingByType.get(nodeId)?.get(edgeType)
      : this.outgoing.get(nodeId);
    if (!edgeIds) return [];
    const result: GraphEdge[] = [];
    for (const eid of edgeIds) result.push(this.edges.get(eid)!);
    return result;
  }

  getIncomingEdges(nodeId: string, edgeType?: EdgeType): GraphEdge[] {
    const edgeIds = edgeType
      ? this.incomingByType.get(nodeId)?.get(edgeType)
      : this.incoming.get(nodeId);
    if (!edgeIds) return [];
    const result: GraphEdge[] = [];
    for (const eid of edgeIds) result.push(this.edges.get(eid)!);
    return result;
  }

  getAllEdgesForNode(nodeId: string): GraphEdge[] {
    return [
      ...this.getOutgoingEdges(nodeId),
      ...this.getIncomingEdges(nodeId),
    ];
  }

  getEdgesByType(type: EdgeType): GraphEdge[] {
    const ids = this.edgesByType.get(type);
    if (!ids) return [];
    const result: GraphEdge[] = [];
    for (const id of ids) result.push(this.edges.get(id)!);
    return result;
  }

  getAllEdges(): GraphEdge[] {
    return Array.from(this.edges.values());
  }

  getNeighborIds(nodeId: string): string[] {
    const neighbors = new Set<string>();
    for (const edge of this.getOutgoingEdges(nodeId)) {
      neighbors.add(edge.target);
    }
    for (const edge of this.getIncomingEdges(nodeId)) {
      neighbors.add(edge.source);
    }
    return [...neighbors];
  }

  /**
   * Find all nodes whose `properties.tags` array includes ALL of the specified tags.
   * Optionally filter by node type. Returns empty array if no matches.
   */
  getByTag(tags: string[], nodeType?: NodeType): GraphNode[] {
    const candidates = nodeType
      ? this.getNodesByType(nodeType)
      : Array.from(this.nodes.values());

    return candidates.filter(node => {
      const nodeTags = node.properties.tags as string[] | undefined;
      if (!nodeTags || !Array.isArray(nodeTags)) return false;
      return tags.every(tag => nodeTags.includes(tag));
    });
  }

  // --- Batch mutations ---

  applyMutations(mutations: GraphMutation[]): void {
    for (const mut of mutations) {
      switch (mut.type) {
        case 'add_node':
          this.addNode(mut.data as GraphNode);
          break;
        case 'remove_node':
          this.removeNode(mut.nodeId!);
          break;
        case 'update_node':
          this.updateNode(mut.nodeId!, mut.data as Partial<GraphNode>);
          break;
        case 'add_edge':
          this.addEdge(mut.data as GraphEdge);
          break;
        case 'remove_edge':
          this.removeEdge(mut.edgeId!);
          break;
        case 'update_edge':
          this.updateEdge(mut.edgeId!, mut.data as Partial<GraphEdge>);
          break;
      }
    }
  }

  // --- Stats ---

  getStats(): { nodeCount: number; edgeCount: number } {
    return {
      nodeCount: this.nodes.size,
      edgeCount: this.edges.size,
    };
  }
}
