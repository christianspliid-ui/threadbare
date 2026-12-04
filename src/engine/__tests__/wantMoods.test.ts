/**
 * A background mortal carries a mood — THR-2285, slice 3 of the THR-2281 design.
 *
 * A minted want on a mortal who does not decide is a mood: it cools and ends like a
 * want, writes its Story row, and raises no chronicle line and no milestone toast. If
 * the holder comes to decide while it is warm, it kindles into a want with one toast.
 * Each refusal is paired with the arm that fires on the same fixture with one field
 * changed.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { WorldGraph } from '../graph';
import type { GameState } from '../../types/gameState';
import type { WantMoodTrace } from '../../types/trace';
import { closeWant, closeWantsOfTheDead, kindleMood } from '../wantEndings';
import {
  phaseAmbitionProgress,
  resetAmbitionEventCounter,
  MILESTONE_CHECK_INTERVAL,
  AMBITION_REEVAL_INTERVAL,
} from '../ambitionTick';
import { getAgentInfoCard, getCompletedAmbitions } from '../agentDetail';
import { isAutonomousDecisionActor } from '../decisionTier';
import { enableTracing, clearTraces, getTraces } from '../traceBuffer';
import { GRIEVANCE_COOL_THRESHOLD, WANT_KINDLE_HEAT_FLOOR } from '../../data/grievance-constants';
import { PERSON_FACT_WORDS } from '../../data/person-sheet-words';

const MARA = 'actor.mara';
const THORN = 'loc.thornhaven';
const BLOODSHED = 'evt_enc_bloodshed';
const PROTECT = 'ambition_protect_the_home';
const CHASE = 'ambition_chase_the_wonder';
const ASSIGNED = 30;
const PASS = MILESTONE_CHECK_INTERVAL * 4;

function baseWorld(): WorldGraph {
  const graph = new WorldGraph();
  graph.addNode({ id: THORN, name: 'Thornhaven', type: 'location', properties: { locationSubtype: 'town' } });
  graph.addNode({
    id: BLOODSHED, name: 'Ambush', type: 'event',
    properties: { eventType: 'encounter_outcome', reachTested: 'iron', tick: 20 },
  });
  graph.addEdge({ id: `${BLOODSHED}_at`, source: BLOODSHED, target: THORN, type: 'occurred_at', properties: {} });
  return graph;
}

function addMara(graph: WorldGraph, tier: 'spotlight' | 'notable', extra: Record<string, unknown> = {}): void {
  graph.addNode({
    id: MARA, name: 'Mara', type: 'actor',
    properties: {
      actorType: 'individual', spotlightTier: tier, gender: 'female',
      domainCapabilities: { iron: 20, shadow: 20, eye: 20, gold: 20, heart: 20, stone: 20, star: 20, veil: 20 },
      originLocationId: THORN, residencePositionId: THORN, residenceArrivedTick: 0,
      ...extra,
    },
  });
  graph.addEdge({ id: `${MARA}_at`, source: MARA, target: THORN, type: 'located_at', properties: {} });
}

/** One minted want on Mara, born of the bloodshed at Thornhaven. */
function holdWant(graph: WorldGraph, templateId: string, extra: Record<string, unknown> = {}, priority = 'primary'): string {
  const ambitionId = `ambition.${templateId}`;
  if (!graph.getNode(ambitionId)) {
    graph.addNode({ id: ambitionId, name: templateId, type: 'ambition', properties: { templateId } });
  }
  const edgeId = `pursues_${MARA}_${ambitionId}`;
  graph.addEdge({
    id: edgeId, source: MARA, target: ambitionId, type: 'pursues',
    properties: {
      priority, status: 'active', assignedTick: ASSIGNED, completedMilestones: [],
      heat: 0.6, mintedByEventId: BLOODSHED, mintedByLabel: 'the bloodshed at Thornhaven',
      ...extra,
    },
  });
  return edgeId;
}

const props = (graph: WorldGraph, edgeId: string) => graph.getEdge(edgeId)!.properties;

function stateAt(graph: WorldGraph, tick: number, seed = 42): GameState {
  return {
    cycle: 1, tick, phase: 'playing', seed, graph,
    cosmology: {} as never, tiles: [], clock: {} as never, ascendantId: 'asc',
    essencePool: {} as never, mandateDefinition: null, mandateState: null,
    rivalDefinitions: [], rivalStates: [], doomDefinition: {} as never, doomClock: {} as never,
    tickEvents: [], recentEvents: [], chronicleEntries: [], stealthExposure: 0,
    visibilityMap: new Map() as never, familiarityMap: new Map() as never,
    culturalInsightMap: new Map(), agentKnowledge: new Map(),
    encounterProgress: [], actionsInProgress: [], unifiedActions: [],
    worldSoul: {} as never, echoDefinitions: [], echoStates: [], chronicle: {} as never,
    strategicState: { projects: [] },
  } as unknown as GameState;
}

const eventsOf = (result: Partial<GameState>) => result.tickEvents ?? [];
const moodTraces = () => getTraces().filter(t => t.category === 'want_mood') as WantMoodTrace[];

beforeEach(() => {
  resetAmbitionEventCounter();
  clearTraces();
  enableTracing();
});

describe('a mood ends with its Story row and no line', () => {
  it('a cooled mood closes by its cooling ending, writes the sheet row, and raises no chronicle line', () => {
    const graph = baseWorld();
    addMara(graph, 'notable');
    const edge = holdWant(graph, PROTECT, { mood: true, heat: GRIEVANCE_COOL_THRESHOLD });
    const result = phaseAmbitionProgress(stateAt(graph, PASS));
    expect(props(graph, edge).status).toBe('completed');
    expect(props(graph, edge).endedBy).toBe('kept_watch');
    expect(eventsOf(result).filter(e => e.type.startsWith('ambition_'))).toEqual([]);
    const rows = getCompletedAmbitions(graph, MARA);
    expect(rows).toHaveLength(1);
    expect(rows[0].storyRow).toBe('Kept watch over Thornhaven until the fear passed.');
    const ended = getTraces().find(t => t.category === 'want_ended');
    expect((ended as { mood?: boolean } | undefined)?.mood).toBe(true);
  });

  it('the same want, not a mood, raises its line — one field changed: mood', () => {
    const graph = baseWorld();
    addMara(graph, 'spotlight');
    holdWant(graph, PROTECT, { heat: GRIEVANCE_COOL_THRESHOLD });
    const result = phaseAmbitionProgress(stateAt(graph, PASS));
    expect(eventsOf(result).filter(e => e.type === 'ambition_completed')).toHaveLength(1);
  });

  it('closeWant on a mood returns no event, whatever the ending', () => {
    const graph = baseWorld();
    addMara(graph, 'notable');
    const edge = holdWant(graph, PROTECT, { mood: true });
    const result = closeWant(graph, edge, MARA, 60, 'fell', { door: 'milestone_pass' });
    expect(result.closed).toBe(true);
    expect(result.event).toBeUndefined();
    expect(props(graph, edge).endedBy).toBe('fell');
  });

  it('a mood reaching a milestone records it and raises no toast', () => {
    const graph = baseWorld();
    addMara(graph, 'notable', {
      domainCapabilities: { iron: 90, heart: 90, stone: 10, gold: 10, shadow: 10, eye: 10, star: 10, veil: 10 },
    });
    const edge = holdWant(graph, PROTECT, { mood: true, heat: 0.9 });
    const result = phaseAmbitionProgress(stateAt(graph, PASS));
    expect(props(graph, edge).status).toBe('active');
    expect((props(graph, edge).completedMilestones as string[]).length).toBeGreaterThan(0);
    expect(eventsOf(result).filter(e => e.type === 'ambition_milestone')).toEqual([]);
  });

  it('a dead holder of moods alone raises no line; a told want beside one is named, the mood not counted', () => {
    const graph = baseWorld();
    addMara(graph, 'notable', { status: 'dead' });
    const edge = holdWant(graph, PROTECT, { mood: true });
    expect(closeWantsOfTheDead(graph, MARA, 60)).toBeUndefined();
    expect(props(graph, edge).endedBy).toBe('died');

    const g2 = baseWorld();
    addMara(g2, 'spotlight', { status: 'dead' });
    holdWant(g2, PROTECT, { mood: true, heat: 0.9 });
    holdWant(g2, CHASE, { heat: 0.3 }, 'secondary');
    const line = closeWantsOfTheDead(g2, MARA, 60);
    expect(line?.message).toBeDefined();
    expect(line?.message).not.toMatch(/one thing more/);
  });
});

describe('a want follows who decides', () => {
  it('a full want on a mortal who does not decide becomes a mood, silently, with one aggregate trace', () => {
    const graph = baseWorld();
    addMara(graph, 'notable');
    const edge = holdWant(graph, PROTECT, { heat: 0.9 });
    const result = phaseAmbitionProgress(stateAt(graph, PASS));
    expect(props(graph, edge).mood).toBe(true);
    expect(props(graph, edge).status).toBe('active');
    expect(eventsOf(result)).toEqual([]);
    const traces = moodTraces();
    expect(traces).toHaveLength(1);
    expect(traces[0]).toMatchObject({ quieted: 1, kindled: 0, mintedAsMood: 0, sampleAgentIds: [MARA] });
  });

  it('on a deciding mortal it stays a want — one field changed: the tier', () => {
    const graph = baseWorld();
    addMara(graph, 'spotlight');
    const edge = holdWant(graph, PROTECT, { heat: 0.9 });
    phaseAmbitionProgress(stateAt(graph, PASS));
    expect(props(graph, edge).mood).toBeUndefined();
    expect(moodTraces()).toEqual([]);
  });

  it('an everyday want is never a mood', () => {
    const graph = baseWorld();
    addMara(graph, 'notable');
    const edge = holdWant(graph, PROTECT, { heat: 0.9, mintedByEventId: undefined });
    phaseAmbitionProgress(stateAt(graph, PASS));
    expect(props(graph, edge).mood).toBeUndefined();
  });
});

describe('kindling', () => {
  it('a warm mood whose holder now decides becomes a want and raises one toast', () => {
    const graph = baseWorld();
    addMara(graph, 'spotlight');
    const edge = holdWant(graph, PROTECT, { mood: true, heat: 0.3 });
    const result = phaseAmbitionProgress(stateAt(graph, PASS));
    const p = props(graph, edge);
    expect(p.mood).toBeUndefined();
    expect(p.kindledTick).toBe(PASS);
    // Raised to the floor, then the same pass cools it once.
    expect(p.heat as number).toBeGreaterThan(GRIEVANCE_COOL_THRESHOLD);
    expect(p.heat as number).toBeLessThanOrEqual(WANT_KINDLE_HEAT_FLOOR);
    const toasts = eventsOf(result).filter(e => e.type === 'ambition_assigned');
    expect(toasts).toHaveLength(1);
    expect(toasts[0].message).toBe('Mara takes up what she had only carried: Protect the Home.');
    expect(toasts[0].notification).toEqual({ channel: 'toast' });
    expect(moodTraces()[0]).toMatchObject({ kindled: 1 });
  });

  it('two moods kindled at once raise one toast naming the hotter', () => {
    const graph = baseWorld();
    addMara(graph, 'spotlight');
    holdWant(graph, PROTECT, { mood: true, heat: 0.3 });
    holdWant(graph, CHASE, { mood: true, heat: 0.7 }, 'secondary');
    const result = phaseAmbitionProgress(stateAt(graph, PASS));
    const toasts = eventsOf(result).filter(e => e.type === 'ambition_assigned');
    expect(toasts).toHaveLength(1);
    expect(toasts[0].message).toBe('Mara takes up what she had only carried: Chase the Wonder, and one thing more.');
  });

  it('a cold mood does not kindle: it ends as a mood, with no toast and no line', () => {
    const graph = baseWorld();
    addMara(graph, 'spotlight');
    const edge = holdWant(graph, PROTECT, { mood: true, heat: GRIEVANCE_COOL_THRESHOLD });
    expect(kindleMood(graph, edge, PASS)).toBe(false);
    const result = phaseAmbitionProgress(stateAt(graph, PASS));
    expect(props(graph, edge).status).toBe('completed');
    expect(props(graph, edge).kindledTick).toBeUndefined();
    expect(eventsOf(result)).toEqual([]);
  });

  it('a mood held by a mortal who still does not decide stays a mood — one field changed: the tier', () => {
    const graph = baseWorld();
    addMara(graph, 'notable');
    const edge = holdWant(graph, PROTECT, { mood: true, heat: 0.3 });
    const result = phaseAmbitionProgress(stateAt(graph, PASS));
    expect(props(graph, edge).mood).toBe(true);
    expect(eventsOf(result)).toEqual([]);
  });
});

describe('the mint lane', () => {
  const ACTOR = 'actor.mint';
  const EVENT = 'evt_raid_1';
  const REEVAL_TICK = 75; // a re-eval tick that also passes the milestone guard (LCM of 15 and 25)

  function mintWorld(tier: 'spotlight' | 'notable'): WorldGraph {
    const graph = new WorldGraph();
    graph.addNode({
      id: ACTOR, type: 'actor', name: 'Bereaved',
      properties: { actorType: 'individual', spotlightTier: tier, domainCapabilities: { iron: 12, shadow: 12, heart: 8 } },
    });
    graph.addNode({ id: THORN, type: 'location', name: 'Thornhaven', properties: {} });
    graph.addNode({
      id: EVENT, type: 'event', name: 'Raid (Step 1)',
      properties: { eventType: 'encounter_outcome', reachTested: 'iron', outcome: 'failure', tick: 70 },
    });
    graph.addEdge({ id: `${EVENT}_occ`, source: EVENT, target: THORN, type: 'occurred_at', properties: { tick: 70 } });
    graph.addEdge({ id: `${ACTOR}_part`, source: ACTOR, target: EVENT, type: 'participated_in', properties: { role: 'target', outcome: 'failure', tick: 70 } });
    return graph;
  }

  function mintOnce(tier: 'spotlight' | 'notable') {
    expect(REEVAL_TICK % MILESTONE_CHECK_INTERVAL).toBe(0);
    expect(REEVAL_TICK % AMBITION_REEVAL_INTERVAL).toBe(0);
    for (let seed = 0; seed < 60; seed++) {
      const graph = mintWorld(tier);
      clearTraces();
      phaseAmbitionProgress(stateAt(graph, REEVAL_TICK, seed));
      const edge = graph.getOutgoingEdges(ACTOR, 'pursues').find(e => typeof e.properties.mintedByEventId === 'string');
      if (edge) return { graph, edge };
    }
    return undefined;
  }

  it('a want minted on a mortal who does not decide is held as a mood', () => {
    const minted = mintOnce('notable');
    expect(minted).toBeDefined();
    const holder = minted!.graph.getNode(ACTOR)!;
    // The assignment may pull the holder into the spotlight; the flag reads the tier after it.
    expect(minted!.edge.properties.mood === true).toBe(!isAutonomousDecisionActor(holder));
    if (!isAutonomousDecisionActor(holder)) {
      expect(moodTraces()[0]).toMatchObject({ mintedAsMood: 1 });
    }
  });

  it('a want minted on a deciding mortal is a want — one field changed: the tier', () => {
    const minted = mintOnce('spotlight');
    expect(minted).toBeDefined();
    expect(minted!.edge.properties.mood).toBeUndefined();
  });
});

describe('the sheet', () => {
  const ASC = 'asc.test';
  function intent(mood: boolean) {
    const graph = baseWorld();
    addMara(graph, 'notable');
    holdWant(graph, PROTECT, mood ? { mood: true } : {});
    graph.addNode({ id: ASC, type: 'actor', name: 'Ascendant', properties: { actorType: 'individual' } });
    graph.addEdge({ id: 'thread_mara', source: ASC, target: MARA, type: 'thread', properties: { tier: 2 } });
    return getAgentInfoCard(graph, MARA, ASC, 'known', 0, 10)?.intents?.[0];
  }

  it('a mood is marked on the card; a want is not — one field changed: mood', () => {
    expect(intent(true)?.mood).toBe(true);
    expect(intent(false)?.mood).toBeUndefined();
  });

  it('the kind word is the sheet\'s own', () => {
    expect(PERSON_FACT_WORDS.moodAmbition).toBe('Carried, not pursued');
  });
});
