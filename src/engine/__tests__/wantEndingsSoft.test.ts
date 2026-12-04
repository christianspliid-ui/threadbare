/**
 * Event-born wants cool and end — THR-2284, slice 2 of the THR-2281 design.
 *
 * The five soft templates close by named endings: a watch kept or a home fallen, a
 * land left or stayed in, a ruin rebuilt, a town founded, a wonder followed. Every such
 * want opens warm and cools; it does not cool while its holder is at work on it; and
 * when many go cold from one event on one pass they share a line. Each refusal is
 * paired with the arm that fires on the same fixture with one field changed.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { WorldGraph } from '../graph';
import type { GameState } from '../../types/gameState';
import { coolWant, describeWantEnding, evaluateWantEndings, groupCoolingLines } from '../wantEndings';
import { evaluateGraphCondition } from '../graphConditions';
import {
  phaseAmbitionProgress,
  resetAmbitionEventCounter,
  openingWantHeat,
  MILESTONE_CHECK_INTERVAL,
} from '../ambitionTick';
import { getAgentInfoCard, getCompletedAmbitions } from '../agentDetail';
import { HARM_MAGNITUDE_BY_CLASS } from '../../data/ambition-minting-rules';
import {
  GRIEVANCE_COOL_THRESHOLD,
  WANT_ENDING_GROUP_MIN,
  WANT_HEAT_BY_MINT_CLASS,
  WANT_HEAT_WITNESS_SCALE,
} from '../../data/grievance-constants';
import { findAmbitionTemplateById } from '../../data/ambition-templates';
import { SETTLED_DWELL_TICKS } from '../agentResidence';

const MARA = 'actor.mara';
const THORN = 'loc.thornhaven';
const DUNMAR = 'loc.dunmar';
const NEWHAVEN = 'loc.newhaven';
const MILL = 'loc.saltway_mill';
const BLOODSHED = 'evt_enc_bloodshed';
const FIRE = 'evt_und_fire';
const PROTECT = 'ambition_protect_the_home';
const FLEE = 'ambition_flee_the_ravaged_land';
const REBUILD = 'ambition_rebuild_from_ashes';
const FOUND = 'ambition_found_anew';
const CHASE = 'ambition_chase_the_wonder';
const ASSIGNED = 30;

function addActor(graph: WorldGraph, id: string, name: string, props: Record<string, unknown> = {}): void {
  graph.addNode({
    id, name, type: 'actor',
    properties: {
      actorType: 'individual',
      spotlightTier: 'spotlight',
      gender: 'female',
      domainCapabilities: { iron: 20, shadow: 20, eye: 20, gold: 20, heart: 20, stone: 20, star: 20, veil: 20 },
      ...props,
    },
  });
}

/** Thornhaven and Dunmar, the bloodshed at Thornhaven and the fire at Dunmar. */
function baseWorld(): WorldGraph {
  const graph = new WorldGraph();
  graph.addNode({ id: THORN, name: 'Thornhaven', type: 'location', properties: { locationSubtype: 'town' } });
  graph.addNode({ id: DUNMAR, name: 'Dunmar', type: 'location', properties: { locationSubtype: 'town' } });
  graph.addNode({
    id: BLOODSHED, name: 'Ambush', type: 'event',
    properties: { eventType: 'encounter_outcome', reachTested: 'iron', tick: 20 },
  });
  graph.addEdge({ id: `${BLOODSHED}_at`, source: BLOODSHED, target: THORN, type: 'occurred_at', properties: {} });
  graph.addNode({
    id: FIRE, name: 'Raze', type: 'event',
    properties: { eventType: 'undertaking_outcome', harmClass: 'property_destroyed', tick: 20, harmMagnitude: 0.8 },
  });
  graph.addEdge({ id: `${FIRE}_at`, source: FIRE, target: DUNMAR, type: 'occurred_at', properties: {} });
  return graph;
}

/** One holder of one soft want, at home in `home`, born of `eventId`. */
function holdWant(
  graph: WorldGraph,
  holderId: string,
  name: string,
  templateId: string,
  eventId: string,
  extra: Record<string, unknown> = {},
  home = THORN,
): string {
  addActor(graph, holderId, name, { originLocationId: home, residencePositionId: home, residenceArrivedTick: 0 });
  graph.addEdge({ id: `${holderId}_at`, source: holderId, target: home, type: 'located_at', properties: {} });
  const ambitionId = `ambition.${templateId}`;
  if (!graph.getNode(ambitionId)) {
    graph.addNode({ id: ambitionId, name: templateId, type: 'ambition', properties: { templateId } });
  }
  const edgeId = `pursues_${holderId}`;
  graph.addEdge({
    id: edgeId, source: holderId, target: ambitionId, type: 'pursues',
    properties: {
      priority: 'primary', status: 'active', assignedTick: ASSIGNED, completedMilestones: [],
      heat: 0.6, mintedByEventId: eventId,
      mintedByLabel: eventId === BLOODSHED ? 'the bloodshed at Thornhaven' : 'the razing of Dunmar',
      ...extra,
    },
  });
  return edgeId;
}

const props = (graph: WorldGraph, edgeId: string) => graph.getEdge(edgeId)!.properties;

/** A harm on a settlement, written the way `createUndertakingOutcomeNode` writes one. */
function strike(graph: WorldGraph, id: string, siteId: string, harmClass: string, tick: number): void {
  graph.addNode({ id, name: 'Raze', type: 'event', properties: { eventType: 'undertaking_outcome', harmClass, tick, harmMagnitude: 0.8 } });
  graph.addEdge({ id: `${id}_at`, source: id, target: siteId, type: 'occurred_at', properties: {} });
}

/** A minimal GameState for the pass. */
function stateAt(graph: WorldGraph, tick: number, projects: unknown[] = []): GameState {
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
    strategicState: { projects },
  } as unknown as GameState;
}

const cold = { heat: GRIEVANCE_COOL_THRESHOLD };

beforeEach(() => resetAmbitionEventCounter());

describe('Protect the Home — a watch kept is a want fulfilled', () => {
  it('kept_watch: the fear cools with the home standing, and the want is completed', () => {
    const graph = baseWorld();
    const edge = holdWant(graph, MARA, 'Mara', PROTECT, BLOODSHED, cold);
    const ended = coolWant(graph, graph.getEdge(edge)!, MARA, 60);
    expect(ended.closed).toBe(true);
    expect(props(graph, edge).status).toBe('completed');
    expect(props(graph, edge).endedBy).toBe('kept_watch');
    expect(ended.event?.message).toBe('The fear has passed and Thornhaven still stands. Mara stands the watch down.');
    expect(describeWantEnding(graph, graph.getEdge(edge)!, MARA)).toBe('Kept watch over Thornhaven until the fear passed.');
  });

  it('fell: a razing at home after the want was born ends it, before any cooling', () => {
    const graph = baseWorld();
    const edge = holdWant(graph, MARA, 'Mara', PROTECT, BLOODSHED);
    strike(graph, 'evt_raze_thorn', THORN, 'property_destroyed', 40);
    const ended = evaluateWantEndings(graph, edge, MARA, 45, { door: 'milestone_pass' });
    expect(ended.endingId).toBe('fell');
    expect(props(graph, edge).status).toBe('abandoned');
    expect(ended.event?.message).toBe('Thornhaven fell while Mara kept watch over it.');
    expect(describeWantEnding(graph, graph.getEdge(edge)!, MARA)).toBe('Thornhaven fell on her watch.');
  });

  it('fell: a seizure of a Place inside the home counts too', () => {
    const graph = baseWorld();
    graph.addNode({ id: 'loc.thorn_market', name: 'the market', type: 'location', properties: { parentLocationId: THORN, sublocationTypeId: 'sublocation-type.market' } });
    graph.addEdge({ id: 'thorn_contains_market', source: THORN, target: 'loc.thorn_market', type: 'contains', properties: {} });
    const edge = holdWant(graph, MARA, 'Mara', PROTECT, BLOODSHED);
    strike(graph, 'evt_seize_market', 'loc.thorn_market', 'holding_seized', 40);
    expect(evaluateWantEndings(graph, edge, MARA, 45, { door: 'milestone_pass' }).endingId).toBe('fell');
  });

  it('a strike before the want was born, or the want\'s own harm, is not news — one field changed: the tick', () => {
    const graph = baseWorld();
    const edge = holdWant(graph, MARA, 'Mara', PROTECT, 'evt_raze_old');
    strike(graph, 'evt_raze_old', THORN, 'property_destroyed', 40); // the minting harm itself
    strike(graph, 'evt_raze_older', THORN, 'property_destroyed', ASSIGNED - 1);
    const context = { currentTick: 45, windowStartTick: ASSIGNED, pursuesProperties: props(graph, edge) };
    expect(evaluateGraphCondition({ type: 'agent_home_struck' }, graph, MARA, context)).toBe(false);
    strike(graph, 'evt_raze_new', THORN, 'property_destroyed', ASSIGNED);
    expect(evaluateGraphCondition({ type: 'agent_home_struck' }, graph, MARA, context)).toBe(true);
  });

  it('the holder\'s own seizure in town is not their home falling — one field changed: the culprit', () => {
    const graph = baseWorld();
    const edge = holdWant(graph, MARA, 'Mara', PROTECT, BLOODSHED);
    strike(graph, 'evt_seize_own', THORN, 'holding_seized', 40);
    graph.updateNode('evt_seize_own', { properties: { ...graph.getNode('evt_seize_own')!.properties, culpritAgentId: MARA } });
    expect(evaluateWantEndings(graph, edge, MARA, 45, { door: 'milestone_pass' }).closed).toBe(false);
  });

  it('a strike on another town is not a strike on home — one field changed: the site', () => {
    const graph = baseWorld();
    const edge = holdWant(graph, MARA, 'Mara', PROTECT, BLOODSHED);
    strike(graph, 'evt_raze_dunmar', DUNMAR, 'property_destroyed', 40);
    expect(evaluateWantEndings(graph, edge, MARA, 45, { door: 'milestone_pass' }).closed).toBe(false);
  });

  it('warded: walls raised at home answer the watch', () => {
    const graph = baseWorld();
    graph.addNode({ id: 'loc.thorn_walls', name: 'the walls', type: 'location', properties: { parentLocationId: THORN, sublocationTypeId: 'sublocation-type.city-walls' } });
    graph.addEdge({ id: 'thorn_contains_walls', source: THORN, target: 'loc.thorn_walls', type: 'contains', properties: {} });
    const edge = holdWant(graph, MARA, 'Mara', PROTECT, BLOODSHED);
    const ended = evaluateWantEndings(graph, edge, MARA, 45, { door: 'milestone_pass' });
    expect(ended.endingId).toBe('warded');
    expect(ended.event?.message).toBe("Thornhaven has its walls. Mara's watch is answered in stone.");
  });
});

describe('Flee the Ravaged Land — gone, or stayed', () => {
  it('gone: settled away from the site long enough', () => {
    const graph = baseWorld();
    const edge = holdWant(graph, MARA, 'Mara', FLEE, FIRE, {}, DUNMAR);
    graph.updateNode(MARA, { properties: { ...graph.getNode(MARA)!.properties, residencePositionId: THORN, residenceArrivedTick: ASSIGNED + 5 } });
    const tick = ASSIGNED + 5 + SETTLED_DWELL_TICKS;
    const ended = evaluateWantEndings(graph, edge, MARA, tick, { door: 'milestone_pass' });
    expect(ended.endingId).toBe('gone');
    expect(ended.event?.message).toBe('Mara has made a life far from Dunmar.');
  });

  it('not yet gone one tick short of the dwell — one field changed: the tick', () => {
    const graph = baseWorld();
    const edge = holdWant(graph, MARA, 'Mara', FLEE, FIRE, {}, DUNMAR);
    graph.updateNode(MARA, { properties: { ...graph.getNode(MARA)!.properties, residencePositionId: THORN, residenceArrivedTick: ASSIGNED + 5 } });
    expect(evaluateWantEndings(graph, edge, MARA, ASSIGNED + 4 + SETTLED_DWELL_TICKS, { door: 'milestone_pass' }).closed).toBe(false);
  });

  it('a mortal who never lived at the site has not fled it, however they move about town', () => {
    const graph = baseWorld();
    graph.addNode({ id: 'loc.thorn_market', name: 'the market', type: 'location', properties: { parentLocationId: THORN, sublocationTypeId: 'sublocation-type.market' } });
    // Mara is from Thornhaven, far from the fire at Dunmar; after the want she crosses to the market.
    const edge = holdWant(graph, MARA, 'Mara', FLEE, FIRE, {}, THORN);
    graph.updateNode(MARA, { properties: { ...graph.getNode(MARA)!.properties, residencePositionId: 'loc.thorn_market', residenceArrivedTick: ASSIGNED + 5 } });
    const tick = ASSIGNED + 5 + SETTLED_DWELL_TICKS + 30;
    expect(evaluateWantEndings(graph, edge, MARA, tick, { door: 'milestone_pass' }).endingId).not.toBe('gone');
  });

  it('stayed: settled at the site itself is the template\'s own abandonment', () => {
    const graph = baseWorld();
    const edge = holdWant(graph, MARA, 'Mara', FLEE, FIRE, {}, DUNMAR);
    const ended = evaluateWantEndings(graph, edge, MARA, ASSIGNED + SETTLED_DWELL_TICKS, { door: 'milestone_pass' });
    expect(ended.endingId).toBe('stayed');
    expect(ended.event?.message).toBe('Mara meant to leave Dunmar, and stayed.');
  });

  it('stayed: cooling ends it the same way', () => {
    const graph = baseWorld();
    const edge = holdWant(graph, MARA, 'Mara', FLEE, FIRE, cold, DUNMAR);
    expect(coolWant(graph, graph.getEdge(edge)!, MARA, 45).endingId).toBe('stayed');
    expect(describeWantEnding(graph, graph.getEdge(edge)!, MARA)).toBe('Meant to leave Dunmar, and stayed.');
  });
});

describe('Rebuild and Chase — a completed work in the want\'s name', () => {
  it('rebuilt: the work door names what was raised', () => {
    const graph = baseWorld();
    graph.addNode({ id: MILL, name: 'the Saltway Mill', type: 'location', properties: { parentLocationId: DUNMAR } });
    const edge = holdWant(graph, MARA, 'Hesk', REBUILD, FIRE, {}, DUNMAR);
    const ended = evaluateWantEndings(graph, edge, MARA, 45, { door: 'work_completion', workNodeId: MILL });
    expect(ended.endingId).toBe('rebuilt');
    expect(props(graph, edge).endedByNodeId).toBe(MILL);
    expect(ended.event?.message).toBe('Where Dunmar lay in ruin, Hesk has raised the Saltway Mill.');
    expect(describeWantEnding(graph, graph.getEdge(edge)!, MARA)).toBe('Raised the Saltway Mill where Dunmar lay in ruin.');
  });

  it('a work whose every op failed rebuilt nothing — one field changed: workDone', () => {
    const graph = baseWorld();
    const edge = holdWant(graph, MARA, 'Hesk', REBUILD, FIRE, {}, DUNMAR);
    expect(evaluateWantEndings(graph, edge, MARA, 45, { door: 'work_completion', workDone: false }).closed).toBe(false);
  });

  it('the milestone pass never reads a work ending', () => {
    const graph = baseWorld();
    const edge = holdWant(graph, MARA, 'Hesk', REBUILD, FIRE, {}, DUNMAR);
    expect(evaluateWantEndings(graph, edge, MARA, 45, { door: 'milestone_pass' }).closed).toBe(false);
  });

  it('found_it: the wonder followed as far as the work reached; words when nothing is named', () => {
    const graph = baseWorld();
    graph.addNode({ id: 'loc.glass_tor', name: 'the Glass Tor', type: 'location', properties: { locationSubtype: 'tower' } });
    const edge = holdWant(graph, MARA, 'Sella', CHASE, BLOODSHED);
    expect(evaluateWantEndings(graph, edge, MARA, 45, { door: 'work_completion', workNodeId: 'loc.glass_tor' }).event?.message)
      .toBe('Sella followed the wonder as far as the Glass Tor.');
    const graph2 = baseWorld();
    const edge2 = holdWant(graph2, MARA, 'Sella', CHASE, BLOODSHED);
    expect(evaluateWantEndings(graph2, edge2, MARA, 45, { door: 'work_completion' }).event?.message)
      .toBe('Sella followed the wonder as far as it would go.');
  });
});

describe('Found Something New — a town founded since the want was born', () => {
  function found(graph: WorldGraph, tick: number): void {
    graph.addNode({ id: NEWHAVEN, name: 'Newhaven', type: 'location', properties: { locationSubtype: 'hamlet' } });
    graph.addEdge({ id: 'owns_newhaven', source: MARA, target: NEWHAVEN, type: 'owns', properties: { via: 'founding' } });
    graph.addEdge({ id: 'built_newhaven', source: NEWHAVEN, target: MARA, type: 'constructed_by', properties: { tick } });
  }

  it('founded: names the town', () => {
    const graph = baseWorld();
    const edge = holdWant(graph, MARA, 'Hesk', FOUND, FIRE);
    found(graph, ASSIGNED + 10);
    const ended = evaluateWantEndings(graph, edge, MARA, 60, { door: 'milestone_pass' });
    expect(ended.endingId).toBe('founded');
    expect(ended.event?.message).toBe('Hesk has founded Newhaven.');
    expect(describeWantEnding(graph, graph.getEdge(edge)!, MARA)).toBe('Founded Newhaven.');
  });

  it('names the town, never a hall raised inside it afterwards nor a road', () => {
    const graph = baseWorld();
    const edge = holdWant(graph, MARA, 'Hesk', FOUND, FIRE);
    found(graph, ASSIGNED + 10);
    graph.addNode({ id: MILL, name: 'the Saltway Mill', type: 'location', properties: { parentLocationId: NEWHAVEN, sublocationTypeId: 'sublocation-type.mill' } });
    graph.addEdge({ id: 'built_mill', source: MILL, target: MARA, type: 'constructed_by', properties: { tick: ASSIGNED + 20 } });
    graph.addNode({ id: 'loc.route_id', name: 'the Salt Road', type: 'location', properties: { locationSubtype: 'trade_route' } });
    graph.addEdge({ id: 'built_route', source: 'loc.route_id', target: MARA, type: 'constructed_by', properties: { tick: ASSIGNED + 25 } });
    expect(evaluateWantEndings(graph, edge, MARA, 60, { door: 'milestone_pass' }).event?.message).toBe('Hesk has founded Newhaven.');
  });

  it('a town founded before the want was born does not answer it — one field changed: the tick', () => {
    const graph = baseWorld();
    const edge = holdWant(graph, MARA, 'Hesk', FOUND, FIRE);
    found(graph, ASSIGNED - 1);
    expect(evaluateWantEndings(graph, edge, MARA, 60, { door: 'milestone_pass' }).closed).toBe(false);
  });
});

describe('every event-born want carries heat, and does not cool while its holder is at work', () => {
  it('a harm-born want opens at its harm; an encounter-born one by class; a witness cooler', () => {
    expect(openingWantHeat({ eventClass: 'property_destroyed', relation: 'victim', harmMagnitude: HARM_MAGNITUDE_BY_CLASS.property_destroyed }))
      .toBe(HARM_MAGNITUDE_BY_CLASS.property_destroyed);
    expect(openingWantHeat({ eventClass: 'property_destroyed', relation: 'witness', harmMagnitude: HARM_MAGNITUDE_BY_CLASS.property_destroyed }))
      .toBeCloseTo(HARM_MAGNITUDE_BY_CLASS.property_destroyed * WANT_HEAT_WITNESS_SCALE);
    for (const cls of ['violence', 'severance', 'upheaval', 'hardship', 'wonder']) {
      expect(openingWantHeat({ eventClass: cls, relation: 'participant' }), cls).toBe(WANT_HEAT_BY_MINT_CLASS[cls]);
    }
  });

  it('every soft event-born template has an ending row and a cooling ending', async () => {
    const { WANT_ENDINGS } = await import('../../data/want-endings');
    for (const id of [PROTECT, FLEE, REBUILD, FOUND, CHASE]) {
      expect(findAmbitionTemplateById(id), id).toBeDefined();
      expect(WANT_ENDINGS[id]?.endings.some(e => e.trigger.kind === 'cooling'), id).toBe(true);
    }
  });

  it('a soft want whose holder is at work on it does not cool; another work does not shelter it', () => {
    const graph = baseWorld();
    const edge = holdWant(graph, MARA, 'Hesk', REBUILD, FIRE, cold, DUNMAR);
    const atWork = [{ actorId: MARA, ambitionId: REBUILD, status: 'active' as const }];
    expect(coolWant(graph, graph.getEdge(edge)!, MARA, 45, atWork).closed).toBe(false);
    expect(props(graph, edge).heat).toBe(GRIEVANCE_COOL_THRESHOLD);
    const stalled = [{ actorId: MARA, ambitionId: REBUILD, status: 'stalled' as const }];
    expect(coolWant(graph, graph.getEdge(edge)!, MARA, 45, stalled).endingId).toBe('left_in_ruins');
  });

  it('the pass leaves a soft want open and cooler while warm, and never closes it on skill', () => {
    const graph = baseWorld();
    const edge = holdWant(graph, MARA, 'Mara', PROTECT, BLOODSHED, { heat: 0.6 });
    // Every reach share is high enough for the iron milestone.
    graph.updateNode(MARA, { properties: { ...graph.getNode(MARA)!.properties, domainCapabilities: { iron: 90, heart: 90, stone: 10, gold: 10, shadow: 10, eye: 10, star: 10, veil: 10 } } });
    phaseAmbitionProgress(stateAt(graph, MILESTONE_CHECK_INTERVAL * 4));
    expect(props(graph, edge).status).toBe('active');
    expect(props(graph, edge).heat as number).toBeLessThan(0.6);
  });
});

describe('many wants going cold together share a line (PC-5)', () => {
  const NAMES = ['Lirik', 'Mara', 'Hesk', 'Sella', 'Orla', 'Tam', 'Bryn', 'Coll', 'Dara', 'Esk'];

  it('ten wants cooling on one pass from two events raise two lines, and each holder keeps their own row', () => {
    const graph = baseWorld();
    const edges: string[] = [];
    NAMES.forEach((name, i) => {
      const fromFire = i >= 5;
      edges.push(holdWant(graph, `actor.${name.toLowerCase()}`, name, fromFire ? REBUILD : PROTECT, fromFire ? FIRE : BLOODSHED, cold, fromFire ? DUNMAR : THORN));
    });
    const result = phaseAmbitionProgress(stateAt(graph, MILESTONE_CHECK_INTERVAL * 4));
    const lines = (result.tickEvents ?? []).filter(e => e.type === 'ambition_completed' || e.type === 'ambition_abandoned');
    expect(lines.map(e => e.message)).toEqual([
      'The bloodshed at Thornhaven has gone quiet. Lirik, Mara and three others have let it lie.',
      'The razing of Dunmar is behind them now. Tam, Bryn and three others have let it go.',
    ]);
    // A watch kept is a completion; a ruin left is not.
    expect(lines.map(e => e.type)).toEqual(['ambition_completed', 'ambition_abandoned']);
    edges.forEach((edgeId, i) => {
      const holder = `actor.${NAMES[i].toLowerCase()}`;
      expect(props(graph, edgeId).endedBy, NAMES[i]).toBe(i >= 5 ? 'left_in_ruins' : 'kept_watch');
      expect(getCompletedAmbitions(graph, holder)).toHaveLength(1);
    });
  });

  it(`fewer than ${WANT_ENDING_GROUP_MIN} from one event keep their own lines — one field changed: the count`, () => {
    const graph = baseWorld();
    holdWant(graph, 'actor.lirik', 'Lirik', PROTECT, BLOODSHED, cold);
    holdWant(graph, MARA, 'Mara', PROTECT, BLOODSHED, cold);
    const result = phaseAmbitionProgress(stateAt(graph, MILESTONE_CHECK_INTERVAL * 4));
    expect((result.tickEvents ?? []).map(e => e.message)).toEqual([
      'The fear has passed and Thornhaven still stands. Lirik stands the watch down.',
      'The fear has passed and Thornhaven still stands. Mara stands the watch down.',
    ]);
  });

  it('vendettas cooling together keep their own lines, which say the grudge stays', () => {
    const graph = baseWorld();
    addActor(graph, 'actor.hesk', 'Hesk');
    const closures = ['Lirik', 'Mara', 'Orla'].map(name => {
      const holderId = `actor.${name.toLowerCase()}`;
      const edgeId = holdWant(graph, holderId, name, 'ambition_avenge_fallen', FIRE,
        { ...cold, grievance: true, culpritAgentId: 'actor.hesk', harmMagnitude: 1, chainDepth: 0 }, DUNMAR);
      return { edgeId, holderId, event: coolWant(graph, graph.getEdge(edgeId)!, holderId, 60).event! };
    });
    const lines = groupCoolingLines(graph, closures, 60).map(e => e.message);
    expect(lines).toHaveLength(3);
    for (const line of lines) expect(line).toContain('The grudge stays.');
  });

  it('exactly three are named in full', () => {
    const graph = baseWorld();
    const closures = ['Lirik', 'Mara', 'Hesk'].map(name => {
      const holderId = `actor.${name.toLowerCase()}`;
      const edgeId = holdWant(graph, holderId, name, PROTECT, BLOODSHED, cold);
      return { edgeId, holderId, event: coolWant(graph, graph.getEdge(edgeId)!, holderId, 60).event! };
    });
    expect(groupCoolingLines(graph, closures, 60).map(e => e.message)).toEqual([
      'The bloodshed at Thornhaven has gone quiet. Lirik, Mara and Hesk have let it lie.',
    ]);
  });
});

describe('the heat word on a soft want\'s card', () => {
  const ASC = 'asc.test';
  function card(heat: number | undefined) {
    const graph = baseWorld();
    holdWant(graph, MARA, 'Mara', PROTECT, BLOODSHED, heat === undefined ? { heat: undefined } : { heat });
    graph.addNode({ id: ASC, type: 'actor', name: 'Ascendant', properties: { actorType: 'individual' } });
    graph.addEdge({ id: 'thread_mara', source: ASC, target: MARA, type: 'thread', properties: { tier: 2 } });
    return getAgentInfoCard(graph, MARA, ASC, 'known', 0, 10)?.intents?.[0];
  }

  it('carries the heat as a word, never a numeral', () => {
    expect(card(0.9)?.heatWord).toBe('burning');
    expect(card(0.2)?.heatWord).toBe('cooling');
  });

  it('a want with no heat carries no word — one field changed: the heat', () => {
    expect(card(undefined)?.heatWord).toBeUndefined();
  });
});
