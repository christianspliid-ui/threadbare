/**
 * THR-2279 — revenge strikes the culprit first.
 *
 * On a generated world: an avenger holds an active grievance against one mortal (the
 * culprit) and an ordinary quarrel with another (the rival). Each of the two holds a
 * secret about a third party, so the board has a motive-gated theft to offer against
 * either. Before THR-2279 an active grievance licensed nothing against its culprit
 * (no `hostile_to` is written until it cools), so revenge only ever fell on the rival.
 * Now the culprit's holding is licensed, walked first, and ranked ahead on the board;
 * the rival stays possible.
 */
import { describe, it, expect } from 'vitest';
import { initializeGameState, MAP_SIZE_PRESETS } from '../gameInit';
import { runTick, resetEventCounter } from '../orchestrator';
import { createBalancedCosmology } from '../cosmology';
import { generateArchetypes } from '../ascendant';
import { createSimulationRuntime } from '../simulationRuntime';
import { generateStrategicCandidates } from '../strategicActionCandidates';
import { scoreStrategicCandidates } from '../strategicActionScoring';
import { scoreUnifiedBoard, capOtherQuarrelsBelowCulprit, type BoardEntry } from '../decisionBoard';
import { writeGrudge } from '../grievance/grudgeEdge';
import { assignAmbitionToActor } from '../ambitionAssignment';
import { holdsMotive, holdsActiveGrievanceAgainst } from '../undertakingMotive';
import { isPlaceNode, resolveToParentLocation } from '../sublocationShape';
import { resolveLocationToHex } from '../encounterAwareness';
import { hexDistance } from '../../lib/hexMath';
import { isAgentGone } from '../groups/groupQueries';
import { mulberry32 } from '../../lib/prng';
import { GRIEVANCE_OTHER_QUARREL_SHARE } from '../../data/grievance-constants';
import type { GameState } from '../../types/gameState';
import type { GraphNode } from '../../types/graph';

// A world whose biggest crowd has an avenger, a culprit, a rival and two items in reach.
// The test needs that shape and most seeds do not have it (42 did until names changed
// the world's draws on 2026-12-17).
const SEED = 11;
const TICKS = 10;
const ROTATION_CYCLE_TICKS = 24;
const REVENGE = 'ambition_seek_revenge';
const CAPABLE_RAW = 30;

function world(): GameState {
  resetEventCounter();
  const runtime = createSimulationRuntime();
  const preset = MAP_SIZE_PRESETS.small;
  const archetype = generateArchetypes(4, SEED)[0];
  let { state } = initializeGameState(archetype, 'Aim', createBalancedCosmology(), SEED, preset.cols, preset.rows);
  for (let i = 0; i < TICKS; i++) state = runTick(state, [], runtime);
  return state;
}

function standsAt(s: GameState, actorId: string): string | undefined {
  const at = s.graph.getOutgoingEdges(actorId, 'located_at')[0]?.target;
  const node = at ? s.graph.getNode(at) : undefined;
  if (!node) return undefined;
  return isPlaceNode(node) ? (resolveToParentLocation(s.graph, node)?.id ?? undefined) : node.id;
}

function biggestCrowd(s: GameState): GraphNode[] {
  const byPlace = new Map<string, GraphNode[]>();
  for (const m of s.graph.getNodesByType('actor')) {
    if (m.properties.actorType !== 'individual' || isAgentGone(m)) continue;
    const at = standsAt(s, m.id);
    if (!at) continue;
    const list = byPlace.get(at);
    if (list) list.push(m); else byPlace.set(at, [m]);
  }
  return [...byPlace.values()].sort((a, b) => b.length - a.length)[0] ?? [];
}

/** Make `holderId` the item's only holder. */
function handOver(s: GameState, itemId: string, holderId: string): void {
  for (const e of s.graph.getIncomingEdges(itemId, 'possesses')) s.graph.removeEdge(e.id);
  s.graph.addEdge({ id: `test_possesses_${holderId}_${itemId}`, source: holderId, target: itemId, type: 'possesses', properties: {} });
}

describe('revenge strikes the culprit first (THR-2279)', { timeout: 60_000 }, () => {
  it('the top-ranked revenge candidate targets the culprit, and the rival stays possible without one', () => {
    const s = world();
    const crowd = biggestCrowd(s);
    expect(crowd.length, 'an avenger, a culprit and a rival').toBeGreaterThanOrEqual(3);
    const [avenger, culprit, rival] = crowd;

    // A clean slate of wants, then the grievance — as the mint lane writes it.
    for (const e of s.graph.getOutgoingEdges(avenger.id, 'pursues')) {
      (e.properties as Record<string, unknown>).status = 'abandoned';
    }
    const assigned = assignAmbitionToActor(s.graph, avenger.id, REVENGE, s.tick, {
      priority: 'primary',
      skipSpotlightPull: true,
      extraProperties: { grievance: true, culpritAgentId: culprit.id, harmMagnitude: 1, heat: 1, chainDepth: 0 },
    });
    expect(assigned.assigned).toBe(true);
    expect(holdsActiveGrievanceAgainst(s.graph, avenger.id, culprit.id)).toBe(true);

    // Each holds an item within the avenger's reach: something the board can take or
    // break from either of them. Chosen from the items the revenge walk already sees
    // in range (refused today for want of a motive), then handed over.
    const inRange = [...new Set(generateStrategicCandidates(
      s.graph, avenger.id, [REVENGE], undefined, s.tick, mulberry32(7), undefined, 'cells',
    ).rejections
      .filter(r => r.templateId === 'cell.control_seize.item' && r.reason.startsWith('no_motive:'))
      .map(r => r.reason.slice('no_motive:'.length)))];
    expect(inRange.length, 'two items in range').toBeGreaterThanOrEqual(2);
    handOver(s, inRange[0], culprit.id);
    handOver(s, inRange[1], rival.id);
    // Able enough that the board's forecast window does not refuse every undertaking
    // (a refused row scores 0 and the ordering would be a tie-break, not a ranking).
    avenger.properties.domainCapabilities = Object.fromEntries(
      ['iron', 'gold', 'eye', 'shadow', 'heart', 'veil', 'stone', 'star'].map(r => [r, CAPABLE_RAW]),
    );
    // The ordinary quarrel — a rivalry, not the injury.
    writeGrudge(s.graph, avenger.id, rival.id, s.tick, 'old_quarrel');

    let boardsWithVictims = 0;
    for (let t = s.tick; t < s.tick + ROTATION_CYCLE_TICKS; t++) {
      const gen = generateStrategicCandidates(s.graph, avenger.id, [REVENGE], undefined, t, mulberry32(7), undefined, 'cells');
      const scored = scoreStrategicCandidates(gen.candidates, undefined, t, mulberry32(11));
      if (!scored.some(c => c.victimAgentId === culprit.id)) continue;

      const board = scoreUnifiedBoard({
        graph: s.graph, agentId: avenger.id, tick: t, encounterCandidates: [], strategicCandidates: scored,
      });
      const aimed = board.entries
        .filter(e => e.family === 'strategic_action')
        .map(e => ({ entry: e, candidate: scored[e.candidateIndex] }))
        .filter(x => x.candidate?.ambitionId === REVENGE && x.candidate.victimAgentId !== undefined);
      if (aimed.length === 0) continue;
      boardsWithVictims++;
      expect(aimed[0].candidate.victimAgentId, `tick ${t}: top revenge candidate's victim`).toBe(culprit.id);
      expect(aimed[0].entry.aimedAtCulprit).toBe(true);
      // Every other quarrel under the grievance sits at most the share below it.
      for (const x of aimed.filter(a => a.candidate.victimAgentId !== culprit.id)) {
        expect(x.entry.score).toBeLessThanOrEqual(aimed[0].entry.score * GRIEVANCE_OTHER_QUARREL_SHARE + 1e-12);
      }
    }
    expect(boardsWithVictims, 'the culprit was offered on at least one board').toBeGreaterThan(0);

    // Other targets stay possible when the culprit offers none: take the culprit's
    // item away and the rival's is offered under the same grievance.
    for (const e of s.graph.getOutgoingEdges(culprit.id, 'possesses')) s.graph.removeEdge(e.id);
    let rivalOffered = false;
    for (let t = s.tick; t < s.tick + ROTATION_CYCLE_TICKS && !rivalOffered; t++) {
      const gen = generateStrategicCandidates(s.graph, avenger.id, [REVENGE], undefined, t, mulberry32(7), undefined, 'cells');
      rivalOffered = gen.candidates.some(c => c.victimAgentId === rival.id);
    }
    expect(rivalOffered).toBe(true);
  });

  it('an active grievance licenses the grudge motive toward its culprit only, and stops when it ends', () => {
    const s = world();
    const [avenger, culprit, bystander] = biggestCrowd(s);
    assignAmbitionToActor(s.graph, avenger.id, REVENGE, s.tick, {
      priority: 'primary',
      skipSpotlightPull: true,
      extraProperties: { grievance: true, culpritAgentId: culprit.id, harmMagnitude: 1, heat: 1 },
    });
    expect(holdsMotive(s.graph, avenger.id, culprit.id, 'grudge')).toBe(true);
    expect(holdsMotive(s.graph, avenger.id, bystander.id, 'grudge')).toBe(false);
    const edge = s.graph.getOutgoingEdges(avenger.id, 'pursues').find(e => e.properties.grievance === true)!;
    (edge.properties as Record<string, unknown>).status = 'completed';
    expect(holdsActiveGrievanceAgainst(s.graph, avenger.id, culprit.id)).toBe(false);
  });

  it('a refused culprit row caps nothing; a live one caps the other quarrels', () => {
    const row = (score: number): BoardEntry => ({ family: 'strategic_action', id: 'x', score, candidateIndex: 0 } as unknown as BoardEntry);
    const refused = [row(0), row(0.3)];
    capOtherQuarrelsBelowCulprit(refused, [
      { at: 0, ambitionId: REVENGE, aimed: true },
      { at: 1, ambitionId: REVENGE, aimed: false },
    ]);
    expect(refused[1].score).toBe(0.3);
    expect(refused[1].cappedBelowCulprit).toBeUndefined();

    const live = [row(0.2), row(0.3)];
    capOtherQuarrelsBelowCulprit(live, [
      { at: 0, ambitionId: REVENGE, aimed: true },
      { at: 1, ambitionId: REVENGE, aimed: false },
    ]);
    expect(live[1].score).toBeCloseTo(0.2 * GRIEVANCE_OTHER_QUARREL_SHARE);
    expect(live[1].cappedBelowCulprit).toBe(true);
  });

  it('a culprit far away is still offered: their holdings ride ahead of the proximity cap', () => {
    const s = world();
    const crowd = biggestCrowd(s);
    const avenger = crowd[0];
    // The culprit is the living mortal who stands farthest from the avenger.
    const hexOf = (id: string) => {
      const at = standsAt(s, id);
      return at ? resolveLocationToHex(s.graph, at) : null;
    };
    const avengerHex = hexOf(avenger.id)!;
    const culprit = s.graph.getNodesByType('actor')
      .filter(m => m.properties.actorType === 'individual' && !isAgentGone(m) && m.id !== avenger.id && hexOf(m.id))
      .sort((a, b) => hexDistance(avengerHex, hexOf(b.id)!) - hexDistance(avengerHex, hexOf(a.id)!))[0];
    expect(culprit).toBeDefined();
    for (const e of s.graph.getOutgoingEdges(avenger.id, 'pursues')) {
      (e.properties as Record<string, unknown>).status = 'abandoned';
    }
    assignAmbitionToActor(s.graph, avenger.id, REVENGE, s.tick, {
      priority: 'primary', skipSpotlightPull: true,
      extraProperties: { grievance: true, culpritAgentId: culprit.id, harmMagnitude: 1, heat: 1 },
    });
    // Whatever item lies farthest from the avenger's crowd, handed to the culprit.
    const items = [...new Set(s.graph.getEdgesByType('possesses').map(e => e.target))]
      .filter(id => s.graph.getNode(id)?.type === 'artifact');
    let offered = false;
    for (const itemId of items.slice(-5)) {
      handOver(s, itemId, culprit.id);
      for (let t = s.tick; t < s.tick + ROTATION_CYCLE_TICKS && !offered; t++) {
        const gen = generateStrategicCandidates(s.graph, avenger.id, [REVENGE], undefined, t, mulberry32(7), undefined, 'cells');
        offered = gen.candidates.some(c => c.victimAgentId === culprit.id);
      }
      if (offered) break;
    }
    expect(offered).toBe(true);
  });

  it("the cap reads scores before the god's lean, so a lean toward another quarrel still wins", () => {
    const row = (score: number, crossroadsLean?: number): BoardEntry =>
      ({ family: 'strategic_action', id: 'x', score, candidateIndex: 0, ...(crossroadsLean ? { crossroadsLean } : {}) } as unknown as BoardEntry);
    const rows = [
      { at: 0, ambitionId: REVENGE, aimed: true },
      { at: 1, ambitionId: REVENGE, aimed: false },
    ];
    const toward = [row(1.0), row(0.7 * 2, 2)];
    capOtherQuarrelsBelowCulprit(toward, rows);
    expect(toward[1].score).toBeCloseTo(1.4);
    expect(toward[1].score).toBeGreaterThan(toward[0].score);

    const towardStrong = [row(1.0), row(0.95 * 2, 2)];
    capOtherQuarrelsBelowCulprit(towardStrong, rows);
    expect(towardStrong[1].score).toBeCloseTo(1.0 * GRIEVANCE_OTHER_QUARREL_SHARE * 2);
    expect(towardStrong[1].score).toBeGreaterThan(towardStrong[0].score);

    const away = [row(1.0 * 0.5, 0.5), row(0.7)];
    capOtherQuarrelsBelowCulprit(away, rows);
    expect(away[1].score).toBeCloseTo(0.7);
    expect(away[1].score).toBeGreaterThan(away[0].score);
  });
});
