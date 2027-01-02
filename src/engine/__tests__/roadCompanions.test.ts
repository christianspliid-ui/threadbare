/**
 * The people on the First's road: who is offered, what binding one costs, and that
 * the bind writes one thread into the retinue with the mortal's scenes asking.
 */

import { beforeEach, describe, expect, it } from 'vitest';
import { WorldGraph } from '../graph';
import { resetOpCounter } from '../graphOpExecutor';
import {
  bindPayingSphere,
  bindRoadCompanion,
  boundMortalCount,
  companionOfferDue,
  companionPrice,
  describeCompanions,
  roadCompanionCandidates,
} from '../roadCompanions';
import {
  COMPANION_BEAT_ID,
  COMPANION_COST_PER_BOUND,
  COMPANION_FIRST_OFFER_MIN_SCENES,
  COMPANION_FIRST_OFFER_MIN_BOND_TICKS,
  COMPANION_OFFER_GAP_TICKS,
  COMPANION_OFFER_SIZE,
} from '../../data/road-companion-constants';
import { companionLines } from '../../data/road-companion-content';
import { phaseAscendantBeatDirector, resolvePendingBeat } from '../ascendantBeat';
import { getCapabilityTier, getCapabilityWord, REACH_RUNG_PHRASES } from '../../data/domain-words';
import { computeFullProfile } from '../domainCapability';
import type { GameState } from '../../types/gameState';
import type { ChapterRecord } from '../../types/chapterRecord';

const ASC = 'asc';
const FIRST = 'kael';

function person(g: WorldGraph, id: string, name: string, caps: Record<string, number>, extra: Record<string, unknown> = {}) {
  g.addNode({ id, type: 'actor', name, properties: { actorType: 'individual', domainCapabilities: caps, ...extra } });
}

function makeGraph(): WorldGraph {
  const g = new WorldGraph();
  g.addNode({ id: ASC, type: 'actor', name: 'Vara', properties: { actorType: 'ascendant', sphereAlignment: { primary: 'mind' } } });
  person(g, FIRST, 'Kael Thornweaver', { eye: 30 });
  g.addEdge({ id: 't1', source: ASC, target: FIRST, type: 'thread', properties: { courtPosition: 'the_first', tier: 1 } });
  person(g, 'corvin', 'Corvin Aldmere', { gold: 40 }, { npcRole: 'claimant_heir' });
  person(g, 'bram', 'Bram Hollis', { iron: 40 });
  person(g, 'edric', 'Edric Marrow', { iron: 35 });
  person(g, 'mira', 'Mira Vale', { heart: 40 });
  person(g, 'father', 'the Father', { heart: 10 });
  person(g, 'dead', 'Old Tam', { star: 40 }, { deceased: true });
  return g;
}

function chapter(n: number, actorId: string, cast: readonly [string, string][], outcome: ChapterRecord['outcome'] = 'success'): ChapterRecord {
  return {
    actionId: `a${n}`,
    templateId: `scene.${n}`,
    templateName: `Scene ${n}`,
    routine: false,
    actorId,
    actorName: actorId,
    targetId: '',
    targetName: '',
    scale: 'personal',
    startTick: n * 10,
    resolvedTick: n * 10 + 5,
    resolved: true,
    outcome,
    threaded: actorId === FIRST,
    participants: cast.map(([id, name]) => ({ id, name, kind: 'actor' as const })),
  } as unknown as ChapterRecord;
}

function makeState(g: WorldGraph, chapters: ChapterRecord[], tick = 200): GameState {
  return {
    tick,
    graph: g,
    ascendantId: ASC,
    chapterArchive: chapters,
    essencePool: { mind: 30 },
    ascendantBeats: { spineCursor: -1, pending: null, history: [], lastBeatTurn: 0 },
  } as unknown as GameState;
}

const SCENES = [
  chapter(1, FIRST, [['corvin', 'Corvin Aldmere'], ['father', 'the Father']]),
  chapter(2, FIRST, [['bram', 'Bram Hollis'], ['edric', 'Edric Marrow'], ['dead', 'Old Tam']], 'failure'),
  chapter(3, 'mira', [[FIRST, 'Kael Thornweaver']]),
  chapter(4, FIRST, [['corvin', 'Corvin Aldmere']]),
];

beforeEach(() => resetOpCounter());

describe('who is offered', () => {
  it('offers named, living, unbound people from scenes shared with the First', () => {
    const picked = roadCompanionCandidates(makeState(makeGraph(), SCENES));
    const ids = picked.map(c => c.agentId);
    expect(ids).toHaveLength(COMPANION_OFFER_SIZE);
    expect(ids).not.toContain('father'); // a role, not a person
    expect(ids).not.toContain('dead');
    expect(ids).not.toContain(FIRST);
    expect(ids[0]).toBe('corvin'); // two shared scenes, the latest most recent
  });

  it('prefers people whose strongest reach differs, so the offer is a choice', () => {
    const picked = roadCompanionCandidates(makeState(makeGraph(), SCENES));
    const reaches = picked.map(c => c.strength?.reach);
    expect(new Set(reaches).size).toBe(reaches.length);
    // Bram and Edric are both Iron: only one of them is offered while Mira (Heart) is free.
    expect(picked.filter(c => c.agentId === 'bram' || c.agentId === 'edric')).toHaveLength(1);
  });

  it('says how each is tied to the First', () => {
    const state = makeState(makeGraph(), SCENES);
    const all = roadCompanionCandidates(state, 10);
    const by = (id: string) => all.find(c => c.agentId === id)!;
    expect(by('corvin').tie).toMatchObject({ kind: 'first_scene', sharedScenes: 2, lost: false });
    expect(by('bram').tie).toMatchObject({ kind: 'first_scene', lost: true });
    expect(by('mira').tie).toMatchObject({ kind: 'their_scene', templateName: 'Scene 3' });
    expect(companionLines(by('bram'), 'Kael').tie).toBe('Was there when Kael lost Scene 2.');
    expect(companionLines(by('mira'), 'Kael').tie).toBe('Drew Kael into Scene 3.');
    expect(companionLines(by('corvin'), 'Kael').who).toBe('Claimant heir');
  });

  it('names the best reach with the word and rung the character sheet uses', () => {
    const graph = makeGraph();
    for (const c of roadCompanionCandidates(makeState(graph, SCENES), 10)) {
      const { reach } = c.strength!;
      const capability = computeFullProfile(graph, c.agentId)[reach].capability;
      expect(c.strength!.label).toBe(getCapabilityWord(reach, capability));
      expect(companionLines(c, 'Kael').strength).toContain(REACH_RUNG_PHRASES[getCapabilityTier(capability)]);
    }
  });

  it('never offers someone already bound', () => {
    const g = makeGraph();
    g.addEdge({ id: 't2', source: ASC, target: 'corvin', type: 'thread', properties: { courtPosition: 'watched', tier: 1 } });
    expect(roadCompanionCandidates(makeState(g, SCENES), 10).map(c => c.agentId)).not.toContain('corvin');
  });
});

describe('when the offer is due', () => {
  it('waits for the First to have finished enough scenes', () => {
    const few = SCENES.filter(r => r.actorId === FIRST).slice(0, COMPANION_FIRST_OFFER_MIN_SCENES - 1);
    expect(companionOfferDue(makeState(makeGraph(), few))).toBeNull();
    expect(companionOfferDue(makeState(makeGraph(), SCENES))).not.toBeNull();
  });

  it('waits a season after the First was bound', () => {
    expect(companionOfferDue(makeState(makeGraph(), SCENES, COMPANION_FIRST_OFFER_MIN_BOND_TICKS - 1))).toBeNull();
    expect(companionOfferDue(makeState(makeGraph(), SCENES, COMPANION_FIRST_OFFER_MIN_BOND_TICKS))).not.toBeNull();
  });

  it('does not come again until the gap has passed', () => {
    const state = makeState(makeGraph(), SCENES, 300);
    const answered = {
      ...state,
      ascendantBeats: { ...state.ascendantBeats!, history: [{ beatId: COMPANION_BEAT_ID, kind: 'companions', resolvedTurn: 290, outcome: 'passed', grantedActionIds: [], seededNodeIds: [] }] },
    } as GameState;
    expect(companionOfferDue(answered)).toBeNull();
    expect(companionOfferDue({ ...answered, tick: 290 + COMPANION_OFFER_GAP_TICKS })).not.toBeNull();
  });
});

describe('binding one', () => {
  it('costs more for each mortal already held', () => {
    const g = makeGraph();
    const state = makeState(g, SCENES);
    expect(companionPrice(state)).toMatchObject({ sphere: 'mind', amount: COMPANION_COST_PER_BOUND, affordable: true });
    g.addEdge({ id: 't2', source: ASC, target: 'mira', type: 'thread', properties: { courtPosition: 'watched', tier: 1 } });
    expect(boundMortalCount(g, ASC)).toBe(2);
    expect(companionPrice(state)!.amount).toBe(2 * COMPANION_COST_PER_BOUND);
  });

  it('pays, writes one thread into the retinue and leaves their scenes asking', () => {
    const g = makeGraph();
    const state = makeState(g, SCENES);
    const result = bindRoadCompanion(state, ['corvin', 'bram'], 'corvin');
    expect(result.bound).toBe(true);
    expect(result.state.essencePool.mind).toBe(30 - COMPANION_COST_PER_BOUND);
    const threads = g.getOutgoingEdges(ASC, 'thread').filter(e => e.target === 'corvin');
    expect(threads).toHaveLength(1);
    expect(threads[0].properties).toMatchObject({ courtPosition: 'retinue', attentionMode: 'pause', establishedTick: 200 });
    expect(threads[0].properties.ritePending).toBeTruthy(); // the rite is owed
    expect(describeCompanions(result.state, ['corvin', 'bram']).map(c => c.agentId)).toEqual(['bram']);
  });

  it('run twice over one graph, charges once and writes one thread', () => {
    const g = makeGraph();
    const state = makeState(g, SCENES);
    const first = bindRoadCompanion(state, ['corvin'], 'corvin');
    const again = bindRoadCompanion(state, ['corvin'], 'corvin');
    expect(again.bound).toBe(true);
    expect(again.state.essencePool.mind).toBe(first.state.essencePool.mind);
    expect(g.getOutgoingEdges(ASC, 'thread').filter(e => e.target === 'corvin')).toHaveLength(1);
  });

  it('refuses someone not offered, and a price the god cannot pay, and writes nothing', () => {
    const g = makeGraph();
    const state = makeState(g, SCENES);
    expect(bindRoadCompanion(state, ['bram'], 'corvin')).toMatchObject({ bound: false, refusal: 'not_offered' });
    const poor = { ...state, essencePool: { mind: 3 } } as unknown as GameState;
    expect(bindRoadCompanion(poor, ['corvin'], 'corvin')).toMatchObject({ bound: false, refusal: 'unaffordable' });
    expect(g.getOutgoingEdges(ASC, 'thread')).toHaveLength(1);
  });
});

describe('the offer as a moment', () => {
  it('the director offers it ahead of the pool, and a pick binds through the beat', () => {
    const g = makeGraph();
    const base = makeState(g, SCENES);
    const state = { ...base, ascendantBeats: { ...base.ascendantBeats!, lastBeatTurn: -1000 } } as GameState;
    const offered = phaseAscendantBeatDirector(state, () => 0.5).ascendantBeats;
    expect(offered?.pending).toMatchObject({ beatId: COMPANION_BEAT_ID, kind: 'companions' });
    const ids = offered!.pending!.boundNodeIds;
    expect(ids).toHaveLength(COMPANION_OFFER_SIZE);

    const resolved = resolvePendingBeat({ ...state, ascendantBeats: offered! }, { chosenActionId: ids[0] });
    expect(resolved).toMatchObject({ resolved: true, outcome: 'bound' });
    expect(resolved.state.ascendantBeats?.pending).toBeNull();
    expect(resolved.state.essencePool.mind).toBe(30 - COMPANION_COST_PER_BOUND);
    expect(g.getOutgoingEdges(ASC, 'thread').some(e => e.target === ids[0])).toBe(true);
    expect((resolved.state.chronicleEntries ?? []).at(-1)?.prose).toContain('You bound');
  });

  it('letting them go resolves the moment and binds no one', () => {
    const g = makeGraph();
    const base = makeState(g, SCENES);
    const state = { ...base, ascendantBeats: { ...base.ascendantBeats!, lastBeatTurn: -1000 } } as GameState;
    const offered = phaseAscendantBeatDirector(state, () => 0.5).ascendantBeats!;
    const resolved = resolvePendingBeat({ ...state, ascendantBeats: offered }, {});
    expect(resolved).toMatchObject({ resolved: true, outcome: 'passed' });
    expect(g.getOutgoingEdges(ASC, 'thread')).toHaveLength(1);
    expect(resolved.state.essencePool.mind).toBe(30);
  });
});

describe('while opening gifts are still owed', () => {
  it('the offer does not wait for the spine to run out', () => {
    const g = makeGraph();
    const base = makeState(g, SCENES);
    // Spine cursor on a gift whose turn has not come: the pool is closed, the offer is not.
    const state = { ...base, ascendantBeats: { ...base.ascendantBeats!, spineCursor: 1, lastBeatTurn: -1000 } } as GameState;
    const next = phaseAscendantBeatDirector(state, () => 0.5).ascendantBeats;
    if (next?.pending) expect(['spine', 'companions']).toContain(next.pending.kind);
    // Either the spine gift was due (and wins), or the offer took the slot. Never nothing while both wait.
    expect(next?.pending).toBeTruthy();
  });
});

describe('when the First is gone before the offer is answered', () => {
  it('the open offer is withdrawn and binds no one', () => {
    const g = makeGraph();
    const base = makeState(g, SCENES);
    const state = { ...base, ascendantBeats: { ...base.ascendantBeats!, lastBeatTurn: -1000 } } as GameState;
    const offered = phaseAscendantBeatDirector(state, () => 0.5).ascendantBeats!;
    g.removeEdge('t1'); // the First ascends
    const after = phaseAscendantBeatDirector({ ...state, ascendantBeats: offered }, () => 0.5).ascendantBeats!;
    expect(after.pending).toBeNull();
    expect(after.history.at(-1)).toMatchObject({ beatId: COMPANION_BEAT_ID, outcome: 'withdrawn' });
    expect(g.getOutgoingEdges(ASC, 'thread')).toHaveLength(0);
  });
});

describe('bindPayingSphere', () => {
  it('pays from the fullest pool outside the god\'s own spheres when it holds the price', () => {
    expect(bindPayingSphere({ mind: 24, spirit: 43, time: 39, force: 12 }, 'mind', 'spirit', 20)).toBe('time');
  });

  it('falls back to the fullest pool of all when no outside pool holds the price', () => {
    expect(bindPayingSphere({ mind: 24, spirit: 43, time: 9 }, 'mind', 'spirit', 20)).toBe('spirit');
  });

  it('stays on the primary with no pool to read', () => {
    expect(bindPayingSphere(undefined, 'mind', 'spirit', 20)).toBe('mind');
  });
});

describe('the deeds of people offered side by side', () => {
  it('never tells one deed of two people', () => {
    const g = makeGraph();
    const deed = 'origin.eye.vice.over-a-trifle';
    for (const id of ['bram', 'corvin']) g.getNode(id)!.properties.originVignettes = [deed];
    const shadows = describeCompanions(makeState(g, []), ['bram', 'corvin']).map(c => c.shadow);
    expect(shadows).toHaveLength(2);
    expect(shadows[0]).toMatch(/missing trifle/);
    expect(shadows[1]).toBeNull();
  });
});
