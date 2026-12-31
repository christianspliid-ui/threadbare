/**
 * A held mortal's scenes share one person per role per place (agent round 19, goal 1):
 * the elder of a town is one person whichever scene asks, an empty role is filled, and
 * a job title is not a name.
 */
import { describe, expect, it } from 'vitest';
import { isPlaceSharedRole, isRoleTitle, placeRoleFamily, PLACE_ROLE_FAMILIES } from '../encounterSupportBundle';

describe('place role holders', () => {
  it('a job title is not a name; an authored proper name is', () => {
    expect(isRoleTitle('the Elder', { supportRole: 'village_elder', spawnNpcRole: 'elder' })).toBe(true);
    expect(isRoleTitle('Village Elder', { supportRole: 'village_elder', spawnNpcRole: 'elder' })).toBe(true);
    expect(isRoleTitle('Town Watch', { supportRole: 'town_watch', spawnNpcRole: 'guard' })).toBe(true);
    expect(isRoleTitle('Wenna Loy', { supportRole: 'assize_clerk', spawnNpcRole: 'clerk' })).toBe(false);
    expect(isRoleTitle('Maren Ironhewn', { supportRole: 'forge-master', spawnNpcRole: 'smith' })).toBe(false);
  });

  it('a town has one elder under either scene author\'s word', () => {
    expect(placeRoleFamily('settlement elder')).toBe('village_elder');
    expect(placeRoleFamily('village_elder')).toBe('village_elder');
    expect(placeRoleFamily('ferryman')).toBe('ferryman');
    // A family never points at another alias: one hop resolves it.
    for (const target of Object.values(PLACE_ROLE_FAMILIES)) expect(PLACE_ROLE_FAMILIES[target]).toBeUndefined();
  });
});

// ─── On a graph ───────────────────────────────────────────────────────────────────────
import type { GameState } from '../../types/gameState';
import type { UnifiedActionTemplate } from '../../types/unifiedAction';
import { WorldGraph } from '../graph';
import { prepareEncounterSupportBundle } from '../encounterSupportBundle';

function world(): { state: GameState; graph: WorldGraph } {
  const graph = new WorldGraph();
  graph.addNode({ id: 'god', type: 'actor', name: 'God', properties: { actorType: 'ascendant' } });
  graph.addNode({ id: 'town', type: 'location', name: 'Blackwood', properties: {} });
  for (const id of ['first', 'stranger']) {
    graph.addNode({ id, type: 'actor', name: id, properties: { actorType: 'individual' } });
    graph.addEdge({ id: `${id}_at`, source: id, target: 'town', type: 'located_at', properties: {} });
  }
  graph.addEdge({ id: 'thread_first', source: 'god', target: 'first', type: 'thread', properties: {} });
  const state = { tick: 5, seed: 42, graph, ascendantId: 'god', unifiedActions: [] } as unknown as GameState;
  return { state, graph };
}

const scene = (id: string, supportRole: string, spawnName: string, delivery: 'pre-seeded' | 'lazy-materialize-on-trigger'): UnifiedActionTemplate => ({
  id,
  supportBundle: [{ kind: 'actor', key: 'who', delivery, persistence: 'must-persist', supportRole, spawnNpcRole: 'elder', spawnName }],
} as unknown as UnifiedActionTemplate);

describe('a held mortal\'s scenes share their people', () => {
  it('two scenes in one town meet the same elder, under a proper name', () => {
    const { state, graph } = world();
    const a = prepareEncounterSupportBundle(state, scene('a', 'village_elder', 'the Elder', 'pre-seeded'), 'town', undefined, undefined, 'first');
    const b = prepareEncounterSupportBundle(state, scene('b', 'settlement elder', 'Village Elder', 'lazy-materialize-on-trigger'), 'town', undefined, undefined, 'first');
    expect(a).toHaveLength(1);
    expect(b).toHaveLength(1);
    expect(b[0].nodeId).toBe(a[0].nodeId);
    expect(a[0].reused).toBe(false);
    expect(b[0].reused).toBe(true);
    const elder = graph.getNode(a[0].nodeId)!;
    expect(elder.name).not.toMatch(/elder/i);
    expect(elder.properties.roleTitle).toBe('the Elder');
  });

  it('the same world gives the same person the same name', () => {
    const one = world();
    const two = world();
    const id1 = prepareEncounterSupportBundle(one.state, scene('a', 'village_elder', 'the Elder', 'pre-seeded'), 'town', undefined, undefined, 'first')[0].nodeId;
    const id2 = prepareEncounterSupportBundle(two.state, scene('a', 'village_elder', 'the Elder', 'pre-seeded'), 'town', undefined, undefined, 'first')[0].nodeId;
    expect(id2).toBe(id1);
    expect(two.graph.getNode(id2)!.name).toBe(one.graph.getNode(id1)!.name);
  });

  it('a dead elder is followed by another, not cast again', () => {
    const { state, graph } = world();
    const first = prepareEncounterSupportBundle(state, scene('a', 'village_elder', 'the Elder', 'pre-seeded'), 'town', undefined, undefined, 'first')[0].nodeId;
    graph.getNode(first)!.properties.status = 'dead';
    const next = prepareEncounterSupportBundle(state, scene('b', 'village_elder', 'the Elder', 'pre-seeded'), 'town', undefined, undefined, 'first')[0]?.nodeId;
    expect(next).toBeDefined();
    expect(next).not.toBe(first);
  });

  it('a scene of a mortal nobody holds is cast as before: an empty pre-seeded role stays empty', () => {
    const { state } = world();
    expect(prepareEncounterSupportBundle(state, scene('a', 'village_elder', 'the Elder', 'pre-seeded'), 'town', undefined, undefined, 'stranger')).toHaveLength(0);
    const lazy = prepareEncounterSupportBundle(state, scene('b', 'village_elder', 'the Elder', 'lazy-materialize-on-trigger'), 'town', undefined, undefined, 'stranger');
    expect(lazy[0].nodeId).toBe('enc_support_b_town_who');
  });
});

describe('a familiar face in the crowd', () => {
  it('a bystander role is filled by someone she already met in this town', () => {
    const { state } = world();
    const smith = prepareEncounterSupportBundle(state, scene('a', 'forge-master', 'Maren Ironhewn', 'pre-seeded'), 'town', undefined, undefined, 'first')[0].nodeId;
    const crowd = prepareEncounterSupportBundle(state, scene('b', 'village_bystander', 'Passing Bystander', 'pre-seeded'), 'town', undefined, undefined, 'first')[0];
    expect(crowd.nodeId).toBe(smith);
    expect(crowd.reused).toBe(true);
  });

  it('with nobody met yet, the bystander is a new named person', () => {
    const { state, graph } = world();
    const crowd = prepareEncounterSupportBundle(state, scene('b', 'village_bystander', 'Passing Bystander', 'pre-seeded'), 'town', undefined, undefined, 'first')[0];
    expect(crowd.reused).toBe(false);
    expect(graph.getNode(crowd.nodeId)!.name).not.toMatch(/bystander/i);
  });
});

describe('only the standings of a town and its crowd are shared', () => {
  it('kin, travellers and adversaries are not residents', () => {
    for (const role of ['pilgrim_father', 'challenger', 'person_in_danger', 'bandit_captain', 'fellow_traveler', 'petitioner', 'rival_claimant']) {
      expect(isPlaceSharedRole(role), role).toBe(false);
    }
    for (const role of ['village_elder', 'settlement elder', 'town_watch', 'gate_sentry', 'village_bystander']) {
      expect(isPlaceSharedRole(role), role).toBe(true);
    }
  });

  it('the pilgrim\'s father stays an empty pre-seeded role, and a lazy one keeps its scene-keyed walk-on', () => {
    const { state } = world();
    expect(prepareEncounterSupportBundle(state, scene('a', 'pilgrim_father', 'the Father', 'pre-seeded'), 'town', undefined, undefined, 'first')).toHaveLength(0);
    const lazy = prepareEncounterSupportBundle(state, scene('b', 'pilgrim_father', 'the Father', 'lazy-materialize-on-trigger'), 'town', undefined, undefined, 'first');
    expect(lazy[0].nodeId).toBe('enc_support_b_town_who');
  });

  it('a crowd role never takes the clerk the same scene asks for', () => {
    const { state } = world();
    const clerk = prepareEncounterSupportBundle(state, scene('a', 'town_clerk', 'Town Clerk', 'pre-seeded'), 'town', undefined, undefined, 'first')[0].nodeId;
    const both = prepareEncounterSupportBundle(state, {
      id: 'c',
      supportBundle: [
        { kind: 'actor', key: 'crowd', delivery: 'pre-seeded', persistence: 'must-persist', supportRole: 'village_bystander', spawnNpcRole: 'commoner', spawnName: 'Passing Bystander' },
        { kind: 'actor', key: 'clerk', delivery: 'pre-seeded', persistence: 'must-persist', supportRole: 'town_clerk', spawnNpcRole: 'clerk', spawnName: 'Town Clerk' },
      ],
    } as never, 'town', undefined, undefined, 'first');
    expect(both.find(b => b.key === 'clerk')!.nodeId).toBe(clerk);
    expect(both.find(b => b.key === 'crowd')!.nodeId).not.toBe(clerk);
  });

  it('a rival god\'s mortal makes no place people', () => {
    const { state, graph } = world();
    graph.addNode({ id: 'rival', type: 'actor', name: 'Rival', properties: { actorType: 'ascendant' } });
    graph.addEdge({ id: 'thread_rival', source: 'rival', target: 'stranger', type: 'thread', properties: {} });
    expect(prepareEncounterSupportBundle(state, scene('a', 'village_elder', 'the Elder', 'pre-seeded'), 'town', undefined, undefined, 'stranger')).toHaveLength(0);
  });
});
