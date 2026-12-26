import { describe, it, expect } from 'vitest';
import { WorldGraph } from '../graph';
import { nameThoseInTheEnding } from '../endingNames';
import type { GameState } from '../../types/gameState';
import type { EncounterAftermathReaction, UnifiedAction } from '../../types/unifiedAction';

const graph = new WorldGraph();
graph.addNode({ id: 'mara', type: 'actor', name: 'Mara', properties: { actorType: 'individual', gender: 'female' } } as never);
graph.addNode({ id: 'low', type: 'location', name: 'Lowmere', properties: { locationType: 'town' } } as never);
graph.addEdge({ id: 'at', type: 'located_at', source: 'mara', target: 'low', properties: {} } as never);
const state = { graph, tick: 5, seed: 1, recentEvents: [], tickEvents: [] } as unknown as GameState;
const action = { actionId: 'a', templateId: 'none', actorId: 'mara' } as unknown as UnifiedAction;

const ending = (...effects: unknown[]): EncounterAftermathReaction => ({ id: 'r', label: 'R', effects }) as unknown as EncounterAftermathReaction;
const named = (reaction: EncounterAftermathReaction): EncounterAftermathReaction => nameThoseInTheEnding(state, action, reaction, 5, {} as never);

describe('the names in what a scene leaves behind', () => {
  it('names the mortal and the place in every line an ending writes', () => {
    const { effects } = named(ending(
      { kind: 'recent_event', message: '{actor} got a ruined merchant back on the books at {location}.' },
      { kind: 'encounter_seed', seedLabel: 'The guild does not like {actor}', delayTicks: 3 },
    ));
    expect(effects[0]).toMatchObject({ message: 'Mara got a ruined merchant back on the books at Lowmere.' });
    expect(effects[1]).toMatchObject({ seedLabel: 'The guild does not like Mara', delayTicks: 3 });
  });

  it('leaves an ending with no slots, and one with no mortal, as authored', () => {
    const plain = ending({ kind: 'recent_event', message: 'It rained.' });
    expect(named(plain)).toBe(plain);
    const slots = ending({ kind: 'recent_event', message: '{actor} left.' });
    expect(nameThoseInTheEnding(state, undefined, slots, 5, {} as never)).toBe(slots);
  });

  it('leaves the prose that fills its own slots alone', () => {
    const own = ending({ kind: 'intel_referenced_prose', prose: 'It was {intel:threat}.' });
    expect(named(own)).toBe(own);
  });
});
