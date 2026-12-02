/**
 * A want has an end — THR-2283, slice 1 of the THR-2281 design.
 *
 * A vendetta closes by one named ending: kept by the holder's own hand, kept by an
 * answer that weighs as much as the wrong, outlived when someone else killed the
 * culprit, forgiven, or gone cold. Each refusal is paired with the arm that does fire
 * on the same fixture with one field changed.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { WorldGraph } from '../graph';
import type { GameState } from '../../types/gameState';
import { closeWant, coolWant, describeWantEnding, evaluateWantEndings } from '../wantEndings';
import { phaseAmbitionProgress, resetAmbitionEventCounter, MILESTONE_CHECK_INTERVAL } from '../ambitionTick';
import { resolveGrievanceDisposition } from '../grievance/grievanceLifecycle';
import { hasGrudge } from '../grievance/grudgeEdge';
import { HARM_MAGNITUDE_BY_CLASS } from '../../data/ambition-minting-rules';
import { GRIEVANCE_COOL_THRESHOLD, WANT_HEAT_WHEN_UNSET } from '../../data/grievance-constants';
import {
  SYSTEM_WANT_ENDINGS,
  WANT_ENDINGS,
  WANT_ENDING_DEED_CLAUSES,
  WANT_ENDING_TOKEN_FALLBACKS,
} from '../../data/want-endings';
import { findAmbitionTemplateById } from '../../data/ambition-templates';

const HOLDER = 'actor.lirik';
const CULPRIT = 'actor.captain';
const OTHER = 'actor.orsk';
const HALL = 'loc.rangers_hall';
const GREY = 'loc.grey_cathedral';
const MINT_EVENT = 'evt_und_proj_founding_1';
const REVENGE = 'ambition_seek_revenge';
const RECLAIM = 'ambition_reclaim_homeland';
const EDGE = 'pursues_lirik';

function addActor(graph: WorldGraph, id: string, name: string, props: Record<string, unknown> = {}): void {
  graph.addNode({
    id, name, type: 'actor',
    properties: {
      actorType: 'individual',
      spotlightTier: 'spotlight',
      domainCapabilities: { iron: 40, shadow: 40, eye: 40, gold: 10, heart: 10, stone: 10, star: 10, veil: 10 },
      ...props,
    },
  });
}

/** Lirik holds a vow against the Captain, founded on a harm of `magnitude`. */
function world(templateId = REVENGE, magnitude = HARM_MAGNITUDE_BY_CLASS.property_destroyed, extra: Record<string, unknown> = {}): WorldGraph {
  const graph = new WorldGraph();
  addActor(graph, HOLDER, 'Lirik');
  addActor(graph, CULPRIT, 'the Captain of The Shattered Sanctum');
  addActor(graph, OTHER, 'Orsk the Flayer');
  graph.addNode({ id: HALL, name: "the Rangers' Hall", type: 'location', properties: { locationSubtype: 'town' } });
  graph.addNode({ id: GREY, name: 'Grey Cathedral', type: 'location', properties: { locationSubtype: 'town' } });
  graph.addNode({
    id: MINT_EVENT, name: 'Seize', type: 'event',
    properties: { eventType: 'undertaking_outcome', harmClass: 'holding_seized', culpritAgentId: CULPRIT, victimAgentId: HOLDER, targetNodeId: GREY, tick: 1, harmMagnitude: magnitude },
  });
  graph.addNode({ id: `ambition.${templateId}`, name: templateId, type: 'ambition', properties: { templateId } });
  graph.addEdge({
    id: EDGE, source: HOLDER, target: `ambition.${templateId}`, type: 'pursues',
    properties: {
      priority: 'primary', status: 'active', assignedTick: 5, completedMilestones: [],
      grievance: true, culpritAgentId: CULPRIT, harmMagnitude: magnitude, chainDepth: 0, heat: 1,
      mintedByEventId: MINT_EVENT, mintedByLabel: 'the seizure of Grey Cathedral',
      ...extra,
    },
  });
  return graph;
}

let deedCounter = 0;
/** A deed by `by` on `victim`, written the way `createUndertakingOutcomeNode` writes one. */
function deed(graph: WorldGraph, by: string, victim: string, harmClass: keyof typeof HARM_MAGNITUDE_BY_CLASS, tick: number, targetNodeId?: string): string {
  const id = `evt_und_deed_${++deedCounter}`;
  graph.addNode({
    id, name: 'Raze', type: 'event',
    properties: {
      eventType: 'undertaking_outcome', harmClass, culpritAgentId: by, victimAgentId: victim,
      ...(targetNodeId ? { targetNodeId } : {}), tick, harmMagnitude: HARM_MAGNITUDE_BY_CLASS[harmClass],
    },
  });
  graph.addEdge({ id: `${by}_pi_${id}`, source: by, target: id, type: 'participated_in', properties: { role: 'primary', outcome: 'success', harmClass, tick } });
  return id;
}

function kill(graph: WorldGraph, id: string, slainBy?: string): void {
  graph.updateNode(id, { properties: { ...graph.getNode(id)!.properties, deceased: true, ...(slainBy ? { slainBy } : {}) } });
}

const edgeProps = (graph: WorldGraph) => graph.getEdge(EDGE)!.properties;
const passAt = (graph: WorldGraph, tick: number) => evaluateWantEndings(graph, EDGE, HOLDER, tick, { door: 'milestone_pass' });

describe('the answered ending — an answer must weigh as much as the wrong', () => {
  beforeEach(() => resetAmbitionEventCounter());

  it('keeps the vow when the holder razes what the culprit holds', () => {
    const graph = world();
    const hall = deed(graph, HOLDER, CULPRIT, 'property_destroyed', 10, HALL);
    const ended = passAt(graph, 15);
    expect(ended.closed).toBe(true);
    expect(edgeProps(graph).status).toBe('completed');
    expect(edgeProps(graph).endedBy).toBe('answered');
    expect(edgeProps(graph).endedByEventId).toBe(hall);
    expect(ended.event?.message).toBe(
      "With that, Lirik's vow against the Captain of The Shattered Sanctum is kept. The Rangers' Hall lies razed.",
    );
  });

  it('a first blow lighter than the wrong does not keep a blood vow', () => {
    const graph = world(REVENGE, HARM_MAGNITUDE_BY_CLASS.named_death);
    deed(graph, HOLDER, CULPRIT, 'network_severed', 10);
    expect(passAt(graph, 15).closed).toBe(false);
    expect(edgeProps(graph).status).toBe('active');
    // A second blow brings the sum to the wrong's weight.
    deed(graph, HOLDER, CULPRIT, 'network_severed', 12);
    expect(passAt(graph, 15).closed).toBe(true);
    expect(edgeProps(graph).endedBy).toBe('answered');
  });

  it('harm on a bystander counts for nothing — one field changed: the victim', () => {
    const graph = world();
    deed(graph, HOLDER, OTHER, 'property_destroyed', 10, HALL);
    expect(passAt(graph, 15).closed).toBe(false);
  });

  it('a deed done before the vow was sworn counts for nothing — one field changed: the tick', () => {
    const graph = world();
    deed(graph, HOLDER, CULPRIT, 'property_destroyed', 2, HALL);
    expect(passAt(graph, 15).closed).toBe(false);
  });

  it('a deed by someone else on the culprit is not the holder\'s answer', () => {
    const graph = world();
    deed(graph, OTHER, CULPRIT, 'property_destroyed', 10, HALL);
    expect(passAt(graph, 15).closed).toBe(false);
  });
});

describe('who struck matters — by_own_hand against outlived', () => {
  it('the holder\'s own killing closes the vow as kept', () => {
    const graph = world(REVENGE, HARM_MAGNITUDE_BY_CLASS.named_death);
    deed(graph, HOLDER, CULPRIT, 'named_death', 10);
    kill(graph, CULPRIT, HOLDER);
    const ended = passAt(graph, 15);
    expect(edgeProps(graph).endedBy).toBe('by_own_hand');
    expect(edgeProps(graph).status).toBe('completed');
    expect(ended.event?.message).toBe(
      "With that, Lirik's vow against the Captain of The Shattered Sanctum is kept. Nothing is lighter for it.",
    );
  });

  it('a beast felled by the holder (slainBy, no outcome node) is the holder\'s own hand', () => {
    const graph = world();
    kill(graph, CULPRIT, HOLDER);
    passAt(graph, 15);
    expect(edgeProps(graph).endedBy).toBe('by_own_hand');
  });

  it('a culprit dead by another\'s hand ends the vow outlived, abandoned, with no grudge', () => {
    const graph = world();
    kill(graph, CULPRIT, OTHER);
    const ended = passAt(graph, 15);
    expect(edgeProps(graph).endedBy).toBe('outlived');
    expect(edgeProps(graph).status).toBe('abandoned');
    expect(hasGrudge(graph, HOLDER, CULPRIT)).toBe(false);
    expect(ended.event?.message).toBe(
      "It was not Lirik's hand. The vow against the Captain of The Shattered Sanctum has no one left to fall on.",
    );
  });
});

describe('the other endings', () => {
  it('went_cold: the vow cools to the floor with nothing done, and the grudge stays', () => {
    const graph = world(REVENGE, 0.8, { heat: GRIEVANCE_COOL_THRESHOLD + 0.01 });
    const ended = coolWant(graph, graph.getEdge(EDGE)!, HOLDER, 30);
    expect(ended.closed).toBe(true);
    expect(edgeProps(graph).endedBy).toBe('went_cold');
    expect(edgeProps(graph).status).toBe('abandoned');
    expect(hasGrudge(graph, HOLDER, CULPRIT)).toBe(true);
    expect(ended.event?.message).toBe(
      "Lirik's vow against the Captain of The Shattered Sanctum has gone cold with nothing done. The grudge stays.",
    );
  });

  it('a want minted without heat is seeded warm, never closed on first sight', () => {
    const graph = world(REVENGE, 0.8, { heat: undefined, grievance: undefined });
    expect(coolWant(graph, graph.getEdge(EDGE)!, HOLDER, 15).closed).toBe(false);
    expect(edgeProps(graph).heat).toBe(WANT_HEAT_WHEN_UNSET);
    expect(edgeProps(graph).status).toBe('active');
    expect(coolWant(graph, graph.getEdge(EDGE)!, HOLDER, 30).closed).toBe(false);
  });

  it('a warm vow only cools — one field changed: the heat', () => {
    const graph = world(REVENGE, 0.8, { heat: 0.9 });
    expect(coolWant(graph, graph.getEdge(EDGE)!, HOLDER, 30).closed).toBe(false);
    expect(edgeProps(graph).heat).toBeLessThan(0.9);
  });

  it('forgave: the template\'s own forgiveness trigger ends it with no grudge', () => {
    const graph = world();
    graph.addNode({ id: 'trait.core.core_forgiveness.virtue', name: 'Forgiving', type: 'trait', properties: {} });
    graph.addEdge({ id: 'has_forgive', source: HOLDER, target: 'trait.core.core_forgiveness.virtue', type: 'has_trait', properties: {} });
    const ended = passAt(graph, 15);
    expect(ended.event?.message).toBe(
      'Lirik has let go of what the Captain of The Shattered Sanctum did. There is no vow now, and no grudge.',
    );
    expect(edgeProps(graph).endedBy).toBe('forgave');
    expect(hasGrudge(graph, HOLDER, CULPRIT)).toBe(false);
  });

  it('retaken: the holding seized is the holder\'s again', () => {
    const graph = world(RECLAIM, 0.6);
    expect(passAt(graph, 15).closed).toBe(false);
    graph.addEdge({ id: 'owns_grey', source: HOLDER, target: GREY, type: 'owns', properties: {} });
    const ended = passAt(graph, 30);
    expect(edgeProps(graph).endedBy).toBe('retaken');
    expect(edgeProps(graph).status).toBe('completed');
    expect(ended.event?.message).toBe('Lirik has taken Grey Cathedral back from the Captain of The Shattered Sanctum.');
  });

  it('retaken: an item held again by possesses counts too', () => {
    const graph = world(RECLAIM, 0.6);
    expect(passAt(graph, 15).closed).toBe(false);
    graph.addEdge({ id: 'possesses_grey', source: HOLDER, target: GREY, type: 'possesses', properties: {} });
    passAt(graph, 30);
    expect(edgeProps(graph).endedBy).toBe('retaken');
  });

  it('closeWant on an edge already closed writes nothing', () => {
    const graph = world();
    closeWant(graph, EDGE, HOLDER, 15, 'outlived', { door: 'milestone_pass' });
    const again = closeWant(graph, EDGE, HOLDER, 30, 'answered', { door: 'milestone_pass' });
    expect(again.closed).toBe(false);
    expect(edgeProps(graph).endedBy).toBe('outlived');
    expect(edgeProps(graph).resolvedTick).toBe(15);
  });
});

describe('the Story row and the chronicle line come from the same row', () => {
  it('every ending of every row reads in words, with no raw token and no id', () => {
    for (const [templateId, row] of Object.entries(WANT_ENDINGS)) {
      expect(findAmbitionTemplateById(templateId), templateId).toBeDefined();
      for (const ending of row.endings) {
        for (const kind of ['chronicle', 'storyRow'] as const) {
          const graph = world(templateId);
          const deedId = deed(graph, HOLDER, CULPRIT, 'property_destroyed', 10, HALL);
          const ended = closeWant(graph, EDGE, HOLDER, 15, ending.id, { door: 'milestone_pass', endedByEventId: deedId });
          const line = kind === 'chronicle' ? ended.event?.message : describeWantEnding(graph, graph.getEdge(EDGE)!, HOLDER);
          expect(line, `${templateId}/${ending.id}/${kind}`).toBeTruthy();
          expect(line, `${templateId}/${ending.id}/${kind}`).not.toMatch(/[{}]|actor\.|loc\.|evt_|ambition_/);
        }
      }
    }
  });

  it('a missing culprit reads as words, never as an id', () => {
    const graph = world();
    graph.removeNode(CULPRIT);
    closeWant(graph, EDGE, HOLDER, 15, 'went_cold', { door: 'cooling' });
    expect(describeWantEnding(graph, graph.getEdge(EDGE)!, HOLDER)).toBe(
      `Let the vow against ${WANT_ENDING_TOKEN_FALLBACKS.culprit} go cold. The grudge stays.`,
    );
  });

  it('the answered row names the deed', () => {
    const graph = world();
    deed(graph, HOLDER, CULPRIT, 'property_destroyed', 10, HALL);
    passAt(graph, 15);
    expect(describeWantEnding(graph, graph.getEdge(EDGE)!, HOLDER)).toBe(
      "Kept the vow against the Captain of The Shattered Sanctum: razed the Rangers' Hall.",
    );
  });

  it('every deed clause and system ending uses only known tokens', () => {
    const known = new Set([...Object.keys(WANT_ENDING_TOKEN_FALLBACKS), 'Want', 'want', 'target', 'them', 'they', 'their']);
    const lines = [
      ...Object.values(WANT_ENDING_DEED_CLAUSES).flatMap(c => [c.chronicle, c.storyRow]),
      ...Object.values(SYSTEM_WANT_ENDINGS).flatMap(e => [e.chronicle, e.storyRow, e.chronicleMany ?? '']),
    ];
    for (const line of lines) {
      for (const [, token] of line.matchAll(/\{(\w+)\}/g)) expect(known.has(token), `${token} in "${line}"`).toBe(true);
    }
  });
});

describe('the system endings', () => {
  it('replaced: a heavier harm takes the slot, the old vow closes with its line and its grudge', () => {
    const graph = world(REVENGE, HARM_MAGNITUDE_BY_CLASS.holding_seized);
    const heavier = deed(graph, OTHER, HOLDER, 'named_death', 20);
    const disposition = resolveGrievanceDisposition(graph, HOLDER, {
      culpritAgentId: OTHER, harmMagnitude: HARM_MAGNITUDE_BY_CLASS.named_death, chainDepth: 0, sourceEventId: heavier,
    }, 20);
    expect(disposition.write).toBe(true);
    expect(edgeProps(graph).endedBy).toBe('replaced');
    expect(hasGrudge(graph, HOLDER, CULPRIT)).toBe(true);
    expect(disposition.write && disposition.endedEvent?.message).toBe(
      "A worse wrong has taken the place of Lirik's vow against the Captain of The Shattered Sanctum: it is Orsk the Flayer that Lirik means to answer now. The grudge against the Captain of The Shattered Sanctum stays.",
    );
  });
});

/** A minimal GameState for the pass. */
function stateAt(graph: WorldGraph, tick: number): GameState {
  return {
    cycle: 1, tick, phase: 'playing', seed: 42, graph,
    cosmology: {} as never, tiles: [], clock: {} as never, ascendantId: 'asc',
    essencePool: {} as never, mandateDefinition: null, mandateState: null,
    rivalDefinitions: [], rivalStates: [], doomDefinition: {} as never, doomClock: {} as never,
    tickEvents: [], recentEvents: [], chronicleEntries: [], stealthExposure: 0,
    visibilityMap: new Map() as never, familiarityMap: new Map() as never,
    culturalInsightMap: new Map(), agentKnowledge: new Map(),
    encounterProgress: [], actionsInProgress: [], unifiedActions: [],
    worldSoul: {} as never, echoDefinitions: [], echoStates: [], chronicle: {} as never,
  } as unknown as GameState;
}

describe('the milestone pass', () => {
  beforeEach(() => resetAmbitionEventCounter());

  it('a capable avenger no longer keeps the vow on skill alone — N-of-M closes nothing', () => {
    const graph = world();
    const tick = MILESTONE_CHECK_INTERVAL * 2;
    phaseAmbitionProgress(stateAt(graph, tick));
    // The reach milestones are met (every reach share is high), and they stay beats.
    expect(edgeProps(graph).status).toBe('active');
    expect((edgeProps(graph).completedMilestones as string[]).length).toBeGreaterThanOrEqual(2);
    const template = findAmbitionTemplateById(REVENGE)!;
    expect(template.completion.requires).toBeLessThanOrEqual((edgeProps(graph).completedMilestones as string[]).length);
  });

  it('closes the vow on a deed found on the pass, with one chronicle line', () => {
    const graph = world();
    deed(graph, HOLDER, CULPRIT, 'property_destroyed', 10, HALL);
    const result = phaseAmbitionProgress(stateAt(graph, MILESTONE_CHECK_INTERVAL * 2));
    expect(edgeProps(graph).endedBy).toBe('answered');
    const lines = (result.tickEvents ?? []).filter(e => e.type === 'ambition_completed');
    expect(lines).toHaveLength(1);
    expect(lines[0]!.message).toContain("Lirik's vow against");
  });

  it('a dead holder\'s vow closes as died, with one line', () => {
    const graph = world();
    kill(graph, HOLDER);
    const result = phaseAmbitionProgress(stateAt(graph, MILESTONE_CHECK_INTERVAL * 2));
    expect(edgeProps(graph).endedBy).toBe('died');
    expect(edgeProps(graph).status).toBe('abandoned');
    const lines = (result.tickEvents ?? []).filter(e => e.type === 'ambition_abandoned');
    expect(lines.map(e => e.message)).toEqual([
      "Lirik's vow against the Captain of The Shattered Sanctum died with them, unkept.",
    ]);
  });
});

describe('a vow does not cool while its holder is at work on it (decision 5)', () => {
  it('skips the decay on a pass where a work in its name is in progress', () => {
    const graph = world(REVENGE, 0.8, { heat: GRIEVANCE_COOL_THRESHOLD + 0.01 });
    const atWork = [{ actorId: HOLDER, ambitionId: REVENGE, status: 'active' as const }];
    expect(coolWant(graph, graph.getEdge(EDGE)!, HOLDER, 30, atWork).closed).toBe(false);
    expect(edgeProps(graph).heat).toBe(GRIEVANCE_COOL_THRESHOLD + 0.01);
    // One field changed: the work is for another want.
    const otherWork = [{ actorId: HOLDER, ambitionId: 'ambition_dominate_trade', status: 'active' as const }];
    expect(coolWant(graph, graph.getEdge(EDGE)!, HOLDER, 30, otherWork).closed).toBe(true);
  });
});

describe('the sheet and the arc strip read the same Story row', () => {
  it('an unkept vow shows on the sheet and the arc, in the ending\'s own words', async () => {
    const { getCompletedAmbitions } = await import('../agentDetail');
    const { getAgentArc } = await import('../agentArc');
    const graph = world();
    kill(graph, CULPRIT, OTHER);
    passAt(graph, 15);
    const rows = getCompletedAmbitions(graph, HOLDER);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.storyRow).toBe('Outlived the Captain of The Shattered Sanctum. The vow was never kept.');
    const arc = getAgentArc({ tick: 20, strategicState: undefined, pendingUndertakingMoments: [] } as never, graph, HOLDER);
    expect(arc.map(e => e.line)).toEqual(['Outlived the Captain of The Shattered Sanctum. The vow was never kept.']);
  });

  it('an everyday abandoned want stays off the list — one field changed: no ending', async () => {
    const { getCompletedAmbitions } = await import('../agentDetail');
    const graph = world();
    graph.updateEdge(EDGE, { properties: { ...edgeProps(graph), status: 'abandoned', resolvedTick: 15 } });
    expect(getCompletedAmbitions(graph, HOLDER)).toHaveLength(0);
  });

  it('an unkept ending is never drawn as a dilemma', () => {
    const graph = world();
    const ended = coolWant(graph, { ...graph.getEdge(EDGE)!, properties: { ...edgeProps(graph), heat: 0 } }, HOLDER, 30);
    expect(ended.event?.notification).toEqual({ channel: 'alert', icon: 'unkept' });
  });
});
