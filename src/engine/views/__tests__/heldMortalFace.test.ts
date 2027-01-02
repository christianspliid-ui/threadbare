/**
 * A mortal the god holds shows their face (`HELD_MORTALS_SHOW_THEIR_FACE`): the knowledge
 * gate is for strangers. Agent rounds 18 and 19: a newly bound mortal had a portrait in
 * the binding rite and was a grey letter on every card after it.
 */
import { describe, it, expect } from 'vitest';
import { mortalFace } from '../entityVisualResolver';
import { rowVisual } from '../rowVisual';
import type { WorldGraph } from '../../graph';

function graphWith(held: boolean): WorldGraph {
  const node = { id: 'a1', type: 'actor', name: 'Gerrit', properties: { actorType: 'individual', narrativeArchetype: 'wanderer' } };
  return {
    getNode: (id: string) => (id === 'a1' ? node : undefined),
    getIncomingEdges: (_id: string, type: string) => (held && type === 'thread' ? [{ id: 't', source: 'god', target: 'a1', type: 'thread', properties: {} }] : []),
    getOutgoingEdges: () => [],
  } as unknown as WorldGraph;
}

describe('a held mortal shows their face', () => {
  it('a stranger with no familiarity gets no portrait', () => {
    const face = mortalFace(graphWith(false), 'a1', new Map() as never);
    expect(face?.src ?? null).toBeNull();
  });

  it('the same mortal, once held by a thread, gets their portrait', () => {
    const face = mortalFace(graphWith(true), 'a1', new Map() as never);
    expect(face?.src).toBe('/portraits/wanderer.png');
  });

  // Agent round 26: the Threads list draws through `rowVisual`, which still showed the letter.
  it('a list row follows the same rule', () => {
    const row = (held: boolean) => rowVisual({ graph: graphWith(held), familiarityMap: new Map() as never }, { kind: 'agent', id: 'a1' });
    expect(row(false)?.src ?? null).toBeNull();
    expect(row(true)?.src).toBe('/portraits/wanderer.png');
  });
});
