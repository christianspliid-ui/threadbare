/**
 * A want has an aim — THR-2291, slice 1 of the THR-2280 design.
 *
 * The reader finds the person a fresh vow is aimed at, the post-pass pulls scenes with
 * them in proportion to heat and fit, setting out is refused while a work in the want's
 * name is chosen or under way, a journey's row stands alone (or joins a group of three),
 * and a want that ends mid-journey steers nothing further.
 */
import { describe, it, expect } from 'vitest';
import { WorldGraph } from '../graph';
import {
  aimSetOutBlockedBy,
  applyWantAimPull,
  buildAimSetOutEvent,
  groupWantAimSetOuts,
  readAimJourney,
  readWantAim,
  readWantAimCached,
  readWantAimForTemplate,
  planAimJourney,
  scoreAimJourney,
  settleAimJourneyMemo,
  wantAimPullFor,
  wantAimReachFit,
  wantAimSheetLine,
  writeAimJourney,
  type AimSetOutGate,
} from '../wantAim';
import { buildMotiveReceipt } from '../foreshadowing/motiveReceipt';
import { composeReceiptForeshadowing } from '../foreshadowing/composeReceipt';
import {
  WANT_AIMS,
  WANT_AIM_LEAN_GRIP,
  WANT_AIM_OFF_REACH_FIT,
  WANT_AIM_PERSON_PULL,
  WANT_AIM_PULL_MAX,
  WANT_AIM_SET_OUT_COOLDOWN_TICKS,
  WANT_AIM_MAX_JOURNEY_HEXES,
} from '../../data/want-aims';
import { findAmbitionTemplateById } from '../../data/ambition-templates';
import type { ScoredCandidate } from '../encounterScoring';
import type { TickEvent } from '../../types/gameState';

const HOLDER = 'actor.lirik';
const CULPRIT = 'actor.captain';
const OTHER = 'actor.orsk';
const HALL = 'loc.rangers_hall';
const FAR = 'loc.grey_cathedral';
const NEAR = 'loc.ford';
const MINT_EVENT = 'evt_und_raze_1';
const REVENGE = 'ambition_seek_revenge';
const FALLEN = 'ambition_avenge_fallen';
const EDGE = 'pursues_lirik';

function addActor(graph: WorldGraph, id: string, name: string, at: string, props: Record<string, unknown> = {}): void {
  graph.addNode({ id, name, type: 'actor', properties: { actorType: 'individual', spotlightTier: 'spotlight', ...props } });
  graph.addEdge({ id: `at_${id}`, source: id, target: at, type: 'located_at', properties: {} });
}

/** Lirik, at the Hall, holds a vow against the Captain, at Grey Cathedral twelve hexes off. */
function world(edge: Record<string, unknown> = {}, templateId = REVENGE): WorldGraph {
  const graph = new WorldGraph();
  graph.addNode({ id: HALL, name: "the Rangers' Hall", type: 'location', properties: { hexCol: 2, hexRow: 2 } });
  graph.addNode({ id: FAR, name: 'Grey Cathedral', type: 'location', properties: { hexCol: 14, hexRow: 2 } });
  graph.addNode({ id: NEAR, name: 'the Ford', type: 'location', properties: { hexCol: 3, hexRow: 2 } });
  addActor(graph, HOLDER, 'Lirik', HALL);
  addActor(graph, CULPRIT, 'the Captain of The Shattered Sanctum', FAR);
  addActor(graph, OTHER, 'Orsk the Flayer', NEAR);
  graph.addNode({ id: MINT_EVENT, name: 'Raze', type: 'event', properties: { culpritAgentId: CULPRIT, victimAgentId: HOLDER } });
  graph.addNode({ id: `ambition.${templateId}`, name: templateId, type: 'ambition', properties: { templateId } });
  graph.addEdge({
    id: EDGE, source: HOLDER, target: `ambition.${templateId}`, type: 'pursues',
    properties: {
      priority: 'primary', status: 'active', assignedTick: 5, completedMilestones: [],
      grievance: true, culpritAgentId: CULPRIT, harmMagnitude: 1, chainDepth: 0, heat: 1,
      mintedByEventId: MINT_EVENT, mintedByLabel: 'the razing of the Hall',
      ...edge,
    },
  });
  return graph;
}

function scene(templateId: string, reachPrimary: string, finalScore: number, targetAgentId?: string): ScoredCandidate {
  return {
    entry: { templateId, locationId: HALL, reachPrimary, ...(targetAgentId ? { targetAgentId } : {}) },
    finalScore,
  } as unknown as ScoredCandidate;
}

const FREE: AimSetOutGate = {
  travelling: false, workChosenForWant: false, workInProgressForWant: false, appointmentHolds: false, playerSteers: false,
};

describe('the aim reader (THR-2291)', () => {
  it('reads the culprit of a fresh vow as its person, gripping with the heat', () => {
    const aim = readWantAim(world({ heat: 0.8 }), HOLDER);
    expect(aim?.person?.id).toBe(CULPRIT);
    expect(aim?.person?.locationId).toBe(FAR);
    expect(aim?.grip).toBeCloseTo(0.8);
    expect(aim?.sense).toBe('toward');
  });

  it('a vow with no heat yet only leans', () => {
    expect(readWantAim(world({ heat: undefined }), HOLDER)?.grip).toBe(WANT_AIM_LEAN_GRIP);
  });

  it('no aim for a mood, an everyday want, an ended want, a dead culprit, or a template with no row', () => {
    expect(readWantAim(world({ mood: true }), HOLDER)).toBeNull();
    expect(readWantAim(world({ mintedByEventId: undefined }), HOLDER)).toBeNull();
    expect(readWantAim(world({ status: 'abandoned' }), HOLDER)).toBeNull();
    const dead = world();
    dead.getNode(CULPRIT)!.properties.deceased = true;
    expect(readWantAim(dead, HOLDER)).toBeNull();
    expect(readWantAim(world({}, 'ambition_found_anew'), HOLDER)).toBeNull();
    // and the paired arm that does read
    expect(readWantAim(world(), HOLDER)).not.toBeNull();
  });

  it('one aim at a time: the hottest of two', () => {
    const graph = world({ heat: 0.5 });
    graph.addNode({ id: `ambition.${FALLEN}`, name: FALLEN, type: 'ambition', properties: { templateId: FALLEN } });
    graph.addEdge({
      id: 'pursues_lirik_2', source: HOLDER, target: `ambition.${FALLEN}`, type: 'pursues',
      properties: { priority: 'secondary', status: 'active', culpritAgentId: OTHER, heat: 0.9, mintedByEventId: MINT_EVENT },
    });
    expect(readWantAim(graph, HOLDER)?.person?.id).toBe(OTHER);
    // The board's culprit-first rule reads each template's own aim through the same reader.
    expect(readWantAimForTemplate(graph, HOLDER, REVENGE)?.person?.id).toBe(CULPRIT);
  });
});

describe('the pull on scenes with the aimed person', () => {
  it('a confrontation of the vow\'s own kind earns the full pull, a scene of another kind and a stranger none', () => {
    const aim = readWantAim(world(), HOLDER)!;
    const revenge = findAmbitionTemplateById(REVENGE)!;
    const topReach = Object.entries(revenge.reachAffinity).sort((a, b) => b[1] - a[1])[0][0];
    expect(wantAimPullFor(aim, { targetAgentId: CULPRIT, reachPrimary: topReach })).toBeCloseTo(
      Math.min(WANT_AIM_PULL_MAX, 1 + WANT_AIM_PERSON_PULL),
    );
    expect(wantAimReachFit(aim, 'heart')).toBe(WANT_AIM_OFF_REACH_FIT);
    expect(wantAimPullFor(aim, { targetAgentId: CULPRIT, reachPrimary: 'heart' }))
      .toBeCloseTo(Math.max(1, 1 + WANT_AIM_PERSON_PULL * WANT_AIM_OFF_REACH_FIT));
    // a scene of a lesser Reach of the vow earns part of the pull
    expect(wantAimPullFor(aim, { targetAgentId: CULPRIT, reachPrimary: 'eye' })).toBeGreaterThan(1);
    expect(wantAimPullFor(aim, { targetAgentId: OTHER, reachPrimary: topReach })).toBe(1);
  });

  it('fades as the vow cools', () => {
    const hot = readWantAim(world({ heat: 1 }), HOLDER)!;
    const cool = readWantAim(world({ heat: 0.2 }), HOLDER)!;
    const s = { targetAgentId: CULPRIT, reachPrimary: 'shadow' };
    expect(wantAimPullFor(cool, s)).toBeLessThan(wantAimPullFor(hot, s));
    expect(wantAimPullFor(cool, s)).toBeGreaterThan(1);
  });

  it('the post-pass stamps aimPull, re-ranks, and the selection follows the new leader', () => {
    const aim = readWantAim(world(), HOLDER)!;
    const withCulprit = scene('soc_confront', 'shadow', 1, CULPRIT);
    const other = scene('market_day', 'gold', 2);
    const decision = { rankedCandidates: [other, withCulprit], topCandidates: [other], selected: other };
    expect(applyWantAimPull(decision, aim, 0.0001)).toBe(1);
    expect(decision.rankedCandidates[0].entry.templateId).toBe('soc_confront');
    expect(decision.rankedCandidates[0].aimPull).toBeGreaterThan(2);
    expect(decision.rankedCandidates[0].aimEventId).toBe(MINT_EVENT);
    expect(decision.topCandidates).toHaveLength(1);
    expect(decision.topCandidates[0].entry.templateId).toBe('soc_confront');
    expect(decision.selected?.entry.templateId).toBe('soc_confront');
    // no aim → untouched
    const plain = { rankedCandidates: [other], topCandidates: [other], selected: other };
    expect(applyWantAimPull(plain, null, 0.0001)).toBe(0);
    expect(plain.rankedCandidates[0].aimPull).toBeUndefined();
  });

  it('the receipt names the person and traces to the wrong', () => {
    const aim = readWantAim(world(), HOLDER)!;
    const decision = { rankedCandidates: [scene('soc_confront', 'shadow', 1, CULPRIT)], topCandidates: [] as ScoredCandidate[], selected: null };
    applyWantAimPull(decision, aim, 0.0001);
    const pulled = { ...decision.rankedCandidates[0], ambitionBoost: 0.1, personalityBias: 0.1, intelBonus: 0, markRevealBonus: 0, divineOverlayBonus: 0, bondBonus: 0, reputationBonus: 0, resonance: 0, globalResonance: 0, hunchBonus: 0, identityBiasBonus: 0, chainBonus: 0, explorationBonus: 0, rarityMultiplier: 1, hexDistanceToEntry: 0, completionProb: 0.5 } as unknown as ScoredCandidate;
    const receipt = buildMotiveReceipt(pulled, null, null, 10);
    const term = receipt.contributions.find(c => c.kind === 'aim');
    expect(term?.provenance?.nodeId).toBe(MINT_EVENT);
    const prose = composeReceiptForeshadowing(
      { agentId: HOLDER, encounterId: 'soc_confront', agentName: 'Lirik', subjectPronoun: 'he' }, receipt,
    );
    expect(prose.tooltipProse).toContain('the Captain of The Shattered Sanctum');
    expect(prose.tooltipProse).not.toMatch(/[{}]/);
  });
});

describe('the per-tick aim cache', () => {
  it('a different graph at the same tick reads afresh', () => {
    const runtime = {} as Parameters<typeof readWantAimCached>[0];
    const first = world();
    expect(readWantAimCached(runtime, first, HOLDER, 7)?.person?.id).toBe(CULPRIT);
    const second = world({ culpritAgentId: OTHER });
    second.getNode(MINT_EVENT)!.properties.culpritAgentId = OTHER;
    expect(readWantAimCached(runtime, second, HOLDER, 7)?.person?.id).toBe(OTHER);
  });
});

describe('setting out', () => {
  it('a holder whose board choice is a work in the want\'s name does not set out; the paired arm may', () => {
    const graph = world();
    const aim = readWantAim(graph, HOLDER);
    expect(aimSetOutBlockedBy(graph, aim, { ...FREE, workChosenForWant: true }, null, 50)).toBe('work_chosen');
    expect(aimSetOutBlockedBy(graph, aim, { ...FREE, workInProgressForWant: true }, null, 50)).toBe('work_in_progress');
    expect(aimSetOutBlockedBy(graph, aim, { ...FREE, appointmentHolds: true }, null, 50)).toBe('appointment');
    expect(aimSetOutBlockedBy(graph, aim, FREE, null, 50)).toBeNull();
  });

  it('a cooling vow, a person already near, and a fresh arrival do not set out', () => {
    expect(aimSetOutBlockedBy(world({ heat: 0.3 }), readWantAim(world({ heat: 0.3 }), HOLDER), FREE, null, 50)).toBe('grip');
    const near = world();
    near.removeEdge(`at_${CULPRIT}`);
    near.addEdge({ id: 'at_c2', source: CULPRIT, target: NEAR, type: 'located_at', properties: {} });
    expect(aimSetOutBlockedBy(near, readWantAim(near, HOLDER), FREE, null, 50)).toBe('near');
    const graph = world();
    const memo = { edgeId: EDGE, destinationId: FAR, personId: CULPRIT, startedTick: 10, arrivedTick: 40 };
    expect(aimSetOutBlockedBy(graph, readWantAim(graph, HOLDER), FREE, memo, 40 + WANT_AIM_SET_OUT_COOLDOWN_TICKS - 1)).toBe('cooldown');
    expect(aimSetOutBlockedBy(graph, readWantAim(graph, HOLDER), FREE, memo, 40 + WANT_AIM_SET_OUT_COOLDOWN_TICKS)).toBeNull();
    // the person has since left the place they were found: the rest is waived
    const moved = { ...memo, destinationId: NEAR };
    expect(aimSetOutBlockedBy(graph, readWantAim(graph, HOLDER), FREE, moved, 41)).toBeNull();
  });

  it('a far, dangerous journey is worth less than a near, safe one', () => {
    expect(scoreAimJourney(1, 40, 1)).toBeLessThan(scoreAimJourney(1, 10, 1));
    expect(scoreAimJourney(1, 10, 0.3)).toBeLessThan(scoreAimJourney(1, 10, 1));
    expect(scoreAimJourney(0.5, 10, 1)).toBeLessThan(scoreAimJourney(1, 10, 1));
  });

  it('an enemy past the longest journey is not chased at all', () => {
    const near = world();
    near.updateNode(FAR, { properties: { hexCol: 2 + WANT_AIM_MAX_JOURNEY_HEXES, hexRow: 2 } });
    expect(planAimJourney(near, readWantAim(near, HOLDER)!, HALL, 0)?.travelTicks).toBe(WANT_AIM_MAX_JOURNEY_HEXES);
    const far = world();
    far.updateNode(FAR, { properties: { hexCol: 2 + WANT_AIM_MAX_JOURNEY_HEXES + 1, hexRow: 2 } });
    expect(planAimJourney(far, readWantAim(far, HOLDER)!, HALL, 0)).toBeNull();
  });
});

describe('what the player reads', () => {
  it('the sheet line follows the holder: far, on the road, near; and only on their one live aim', () => {
    const graph = world();
    expect(wantAimSheetLine(graph, HOLDER, EDGE)).toBe(WANT_AIMS[REVENGE].sheetLines.far);
    graph.getNode(HOLDER)!.properties.movementState = { destinationId: FAR, movementQueue: [FAR] };
    writeAimJourney(graph, HOLDER, { edgeId: EDGE, destinationId: FAR, personId: CULPRIT, startedTick: 3 });
    expect(wantAimSheetLine(graph, HOLDER, EDGE)).toBe('On the road after them.');
    expect(wantAimSheetLine(graph, HOLDER, 'some_other_edge')).toBeNull();
    expect(wantAimSheetLine(world({ mood: true }), HOLDER, EDGE)).toBeNull();
  });

  it('a journey is one row; three after the same person on one tick share one, two stand alone', () => {
    const graph = world();
    const aim = readWantAim(graph, HOLDER)!;
    const row = buildAimSetOutEvent(graph, aim, 'Lirik', 12);
    expect(row.message).toBe('Lirik sets out after the Captain of The Shattered Sanctum.');
    expect(row.type).toBe('agent_movement');
    expect(row.hexCoords).toEqual({ col: 2, row: 2 });
    const named = (id: string, holderName: string): TickEvent => ({ ...row, id, aimSetOut: { ...row.aimSetOut!, holderName } });
    const two = [named('a', 'Lirik'), named('b', 'Mara')];
    expect(groupWantAimSetOuts(two)).toBe(two);
    const four = [named('a', 'Lirik'), { id: 'x', tick: 12, type: 'narrative', message: 'm', significance: 0.1 } as TickEvent, named('b', 'Mara'), named('c', 'Hesk'), named('d', 'Sella')];
    const grouped = groupWantAimSetOuts(four);
    expect(grouped).toHaveLength(2);
    expect(grouped[0].message).toBe('Lirik, Mara and two others set out after the Captain of The Shattered Sanctum.');
    expect(grouped[0].aggregatedFromIds).toEqual(['a', 'b', 'c', 'd']);
  });

  it('a missing name reads as words, never an id or a token', () => {
    const graph = world();
    graph.getNode(CULPRIT)!.name = '';
    const row = buildAimSetOutEvent(graph, readWantAim(graph, HOLDER)!, '', 1);
    expect(row.message).toBe('Someone sets out after the one who wronged them.');
  });
});

describe('a want that ends mid-journey steers nothing further', () => {
  it('the memo is cleared at the next standing decision, the reader has no aim, the sheet no line', () => {
    const graph = world();
    writeAimJourney(graph, HOLDER, { edgeId: EDGE, destinationId: FAR, personId: CULPRIT, startedTick: 3 });
    graph.getEdge(EDGE)!.properties.status = 'abandoned';
    expect(readWantAim(graph, HOLDER)).toBeNull();
    expect(wantAimSheetLine(graph, HOLDER, EDGE)).toBeNull();
    expect(settleAimJourneyMemo(graph, HOLDER, 50)).toBeNull();
    expect(readAimJourney(graph.getNode(HOLDER))).toBeNull();
  });

  it('a live want\'s finished journey records its arrival instead', () => {
    const graph = world();
    writeAimJourney(graph, HOLDER, { edgeId: EDGE, destinationId: FAR, personId: CULPRIT, startedTick: 3 });
    expect(settleAimJourneyMemo(graph, HOLDER, 50)?.arrivedTick).toBe(50);
  });

  it('arrival is recorded although the finished walk left an empty movementState behind', () => {
    const graph = world();
    const node = graph.getNode(HOLDER)!;
    // What phaseMovement leaves on arrival: the state stays, its queue empty.
    graph.updateNode(HOLDER, {
      properties: { ...node.properties, movementState: { movementQueue: [], destinationId: FAR } },
    });
    writeAimJourney(graph, HOLDER, { edgeId: EDGE, destinationId: FAR, personId: CULPRIT, startedTick: 3 });
    expect(settleAimJourneyMemo(graph, HOLDER, 50)?.arrivedTick).toBe(50);
  });

  it('a holder still on the road has no arrival yet', () => {
    const graph = world();
    const node = graph.getNode(HOLDER)!;
    graph.updateNode(HOLDER, {
      properties: { ...node.properties, movementState: { movementQueue: [FAR], destinationId: FAR } },
    });
    writeAimJourney(graph, HOLDER, { edgeId: EDGE, destinationId: FAR, personId: CULPRIT, startedTick: 3 });
    expect(settleAimJourneyMemo(graph, HOLDER, 50)?.arrivedTick).toBeUndefined();
  });
});
