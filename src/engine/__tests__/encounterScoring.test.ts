import { describe, it, expect } from 'vitest';
import { WorldGraph } from '../graph';
import { MIN_PROBABILITY_BY_SCALE } from '../resolutionScaleAdjust';
import type { DistanceMatrix } from '../distanceMatrix';
import type { EncounterCacheEntry } from '../encounterCache';
import type { AxiologicalProfile, ValuePair } from '../../types/agent';
import { VALUE_PAIRS } from '../../types/agent';
import type { ReachDomain } from '../../types/traits';
import {
  estimateStepProbability,
  estimateCompletionProb,
  computeDesireScore,
  scoreAndSelect,
  computeEncounterResonance,
  computeWorldSoulValueDrift,
  computeFamiliarityPenalty,
  computeExplorationBonus,
  MINIMUM_DESIRE,
  IDLE_SCORE_THRESHOLD,
  AMBITION_REACH_BOOST,
  PERSONALITY_SELECTION_WEIGHT,
  STEP_PROBABILITY_OFFSET,
  FAMILIARITY_DECAY_PER_ATTEMPT,
  FAMILIARITY_MAX_PENALTY,
  EXPLORATION_NOVELTY_BONUS,
  EXPLORATION_BONUS_DECAY_TICKS,
  ENCOUNTER_RESONANCE_SCALE,
  ENCOUNTER_RESONANCE_FLOOR,
  AXIOLOGICAL_DRIFT_SCALE,
  AXIOLOGICAL_DRIFT_MAX,
  DRIFT_ACTIVATION_THRESHOLD,
  SPHERE_DRIFT_MAP,
  WANDERLUST_MAX_DISCOUNT,
  computeRoleAffinityMultiplier,
} from '../encounterScoring';
import type { FamiliarityRecord, ExplorationRecord } from '../encounterScoring';
import type { FundamentState } from '../../types/worldSoul';
import { ROLE_PRIMARY_AFFINITY_BONUS, ROLE_SECONDARY_AFFINITY_BONUS } from '../../data/agent-behavior-constants';
import type { GraphNode } from '../graph';
import { SPHERE_NAMES } from '../../types/index';

// ─── Helpers ────────────────────────────────────────────────────

function zeroProfile(): AxiologicalProfile {
  return Object.fromEntries(VALUE_PAIRS.map((p) => [p, 0])) as AxiologicalProfile;
}

function makeProfile(overrides: Partial<Record<ValuePair, number>> = {}): AxiologicalProfile {
  const profile = zeroProfile();
  for (const [key, val] of Object.entries(overrides)) {
    profile[key as ValuePair] = val;
  }
  return profile;
}

function makeEntry(overrides: Partial<EncounterCacheEntry> = {}): EncounterCacheEntry {
  return {
    templateId: 'tmpl_default',
    locationId: 'loc_a',
    sublocationId: null,
    sublocationTypeId: null,
    reachPrimary: 'iron' as ReachDomain,
    reachSecondary: 'gold' as ReachDomain,
    threatRating: 'moderate' as any,
    encounterType: 'combat' as any,
    motivations: ['mercy_ruthlessness'] as ValuePair[],
    requiresPresence: true,
    remotePenalty: 0,
    questPriority: 1.0,
    isQuestEncounter: false,
    totalTickCost: 3,
    successRewardEstimate: 2.0,
    stepCount: 1,
    stepDifficulties: [0.5],
    stepReaches: ['iron'] as ReachDomain[],
    ...overrides,
  };
}

function makeDistanceMatrix(
  entries: Array<[string, string, number]>,
): DistanceMatrix {
  const distances = new Map<string, Map<string, number>>();
  for (const [from, to, dist] of entries) {
    if (!distances.has(from)) distances.set(from, new Map());
    distances.get(from)!.set(to, dist);
    // Self-distance
    if (!distances.has(from)) distances.set(from, new Map());
    distances.get(from)!.set(from, 0);
    if (!distances.has(to)) distances.set(to, new Map());
    distances.get(to)!.set(to, 0);
  }
  return { distances, builtAtTick: 0, locationCount: distances.size };
}

/**
 * Build a graph with an agent at a location, with trait edges for capability.
 * traitLevel controls the domain contribution → higher = higher capability.
 */
function buildTestGraph(opts: {
  agentId?: string;
  agentLocationId?: string;
  profile?: AxiologicalProfile;
  traitLevel?: number;
  traitDomain?: ReachDomain;
  withAmbition?: { reachAffinity: Partial<Record<ReachDomain, number>> };
}): WorldGraph {
  const graph = new WorldGraph();
  const agentId = opts.agentId ?? 'agent_1';
  const locId = opts.agentLocationId ?? 'loc_a';

  graph.addNode({
    id: locId,
    type: 'location',
    name: 'Test Location A',
    properties: { locationType: 'settlement', hexCol: 0, hexRow: 0 },
  });

  graph.addNode({
    id: 'loc_b',
    type: 'location',
    name: 'Test Location B',
    properties: { locationType: 'settlement', hexCol: 3, hexRow: 0 },
  });

  graph.addNode({
    id: agentId,
    type: 'actor',
    name: 'Test Agent',
    properties: {
      actorType: 'individual',
      axiologicalProfile: opts.profile ?? zeroProfile(),
      locationId: locId,
    },
  });

  // Add trait for capability if requested
  if (opts.traitLevel !== undefined) {
    const domain = opts.traitDomain ?? 'iron';
    graph.addNode({
      id: 'trait_combat',
      type: 'trait',
      name: 'Combat Trait',
      properties: {
        subcategory: 'mastery',
        domainContributions: { [domain]: 5 },
      },
    });
    graph.addEdge({
      id: 'edge_trait',
      source: agentId,
      target: 'trait_combat',
      type: 'has_trait',
      properties: { level: opts.traitLevel },
    });
  }

  // Add ambition if requested
  if (opts.withAmbition) {
    graph.addNode({
      id: 'ambition_1',
      type: 'ambition',
      name: 'Test Ambition',
      properties: {
        reachAffinity: opts.withAmbition.reachAffinity,
      },
    });
    graph.addEdge({
      id: 'edge_pursues',
      source: agentId,
      target: 'ambition_1',
      type: 'pursues',
      properties: { priority: 'primary', status: 'active' },
    });
  }

  return graph;
}

// ─── estimateStepProbability ────────────────────────────────────

describe('estimateStepProbability', () => {
  it('returns ODDS_AT_PAR when capability matches difficulty (Phase 2: no planner offset)', () => {
    // THR-1581: P = 0.40 + 1.25 × (cap − diff); an even match reads the par odds, and
    // the retired scale floors no longer lift it.
    // Phase 2: capability=0.5, difficulty=0.5 → 0.5 - 0.5 + 0 = 0.0. THR-1579: the
    // planner forecasts what the core rolls, so an unscaled step reads the regional
    // floor (0.20) and a cosmic one the global floor (0.05) — never the bare clamp.
    // (Old: had +STEP_PROBABILITY_OFFSET → 0.7. That planner-only offset is removed.)
    expect(estimateStepProbability(0.5, 0.5)).toBeCloseTo(0.40, 10);
    // Cosmic adds +0.10 demanded proficiency: 0.40 − 1.25 × 0.10 = 0.275.
    expect(estimateStepProbability(0.5, 0.5, undefined, 'cosmic')).toBeCloseTo(0.275, 10);
  });

  it('returns higher probability for high capability vs low difficulty', () => {
    // THR-1581: 0.40 + 1.25 × (0.6 − 0.4) = 0.65
    const p = estimateStepProbability(0.6, 0.4);
    expect(p).toBeCloseTo(0.65, 2);
  });

  it('returns lower probability for low capability vs high difficulty', () => {
    const p = estimateStepProbability(0.1, 0.9, undefined, 'cosmic');
    expect(p).toBeLessThan(0.2);
  });

  it('clamps to [0.05, 0.95]', () => {
    // Very high capability, very low difficulty
    const high = estimateStepProbability(1.0, 0);
    expect(high).toBe(0.95);

    // Very low capability, very high difficulty — the global floor at cosmic scale,
    // the scale's own floor elsewhere (THR-1579: what the core rolls).
    expect(estimateStepProbability(0.0, 1.0, undefined, 'cosmic')).toBe(0.05);
    expect(estimateStepProbability(0.0, 1.0, undefined, 'local')).toBe(MIN_PROBABILITY_BY_SCALE.local);
  });

  it('uses same math as shared resolver (Phase 2 parity)', () => {
    // Verify planner and live use the same formula
    const p = estimateStepProbability(0.7, 0.3); // THR-1581: 0.40 + 1.25 × 0.4 = 0.90
    expect(p).toBeCloseTo(0.9, 2);
  });
});

// ─── estimateCompletionProb ─────────────────────────────────────

describe('estimateCompletionProb', () => {
  it('returns product of per-step probabilities', () => {
    const graph = buildTestGraph({});
    const entry = makeEntry({
      stepCount: 2,
      stepDifficulties: [0.5, 0.5],
      stepReaches: ['iron', 'iron'],
    });

    const prob = estimateCompletionProb(entry, 'agent_1', graph);
    // Phase 2: Each step: computeCapability(no traits) → sigmoid(0) ≈ 0.018
    // Step prob = 0.018 - 0.5 + 0 = -0.482 → the regional scale floor the core
    // rolls at (THR-1579): 0.20. Product of 2 steps: 0.20 * 0.20 = 0.04
    expect(prob).toBeCloseTo(MIN_PROBABILITY_BY_SCALE.regional ** 2, 10);
    // At cosmic scale the global floor: 0.05 * 0.05 = 0.0025.
    expect(estimateCompletionProb({ ...entry, scale: 'cosmic' }, 'agent_1', graph)).toBeLessThan(0.01);
  });

  it('high-capability agent has higher completion probability', () => {
    const lowGraph = buildTestGraph({});
    const highGraph = buildTestGraph({ traitLevel: 5, traitDomain: 'iron' });

    const entry = makeEntry({
      stepCount: 1,
      stepDifficulties: [0.5],
      stepReaches: ['iron'],
    });

    const lowProb = estimateCompletionProb(entry, 'agent_1', lowGraph);
    const highProb = estimateCompletionProb(entry, 'agent_1', highGraph);

    expect(highProb).toBeGreaterThan(lowProb);
  });
});

// ─── computeDesireScore ─────────────────────────────────────────

describe('computeDesireScore', () => {
  // THR-1525: `motivations` names what a scene is about; an unpinned axis reads
  // |v|, so a flaw-leaner is drawn as strongly as a virtue-leaner. Pre-THR-1525 this
  // case summed signed (0.8 + −0.3 = 0.5); that reading lives on behind
  // DESIRE_SCORE_POLE_MODE = 'signed' (desirePoleMode.signed.test.ts).
  it('sums conviction (absolute value) over unpinned motivations', () => {
    const profile = makeProfile({
      mercy_ruthlessness: 0.8,
      honesty_cunning: -0.3,
    });

    const score = computeDesireScore(
      ['mercy_ruthlessness', 'honesty_cunning'],
      profile,
    );
    expect(score).toBeCloseTo(1.1, 5);
  });

  it('a pinned positive axis reads signed toward the virtue pole', () => {
    const profile = makeProfile({ honesty_cunning: -0.3 });
    expect(computeDesireScore(['honesty_cunning'], profile, { honesty_cunning: 'positive' }))
      .toBeCloseTo(-0.3, 10);
  });

  it('a pinned negative axis reads signed toward the flaw pole', () => {
    const flaw = makeProfile({ honesty_cunning: -0.3 });
    const virtue = makeProfile({ honesty_cunning: 0.3 });
    expect(computeDesireScore(['honesty_cunning'], flaw, { honesty_cunning: 'negative' })).toBeCloseTo(0.3, 10);
    expect(computeDesireScore(['honesty_cunning'], virtue, { honesty_cunning: 'negative' })).toBeCloseTo(-0.3, 10);
  });

  it('a malformed pin reads as unpinned (fail-soft), and a pin off the motivations is ignored', () => {
    const profile = makeProfile({ honesty_cunning: -0.3, mercy_ruthlessness: -0.5 });
    expect(computeDesireScore(['honesty_cunning'], profile, { honesty_cunning: 'sideways' as never }))
      .toBeCloseTo(0.3, 10);
    expect(computeDesireScore(['honesty_cunning'], profile, { mercy_ruthlessness: 'positive' }))
      .toBeCloseTo(0.3, 10);
  });

  it('returns 0 for empty motivations', () => {
    const profile = makeProfile({ mercy_ruthlessness: 0.8 });
    expect(computeDesireScore([], profile)).toBe(0);
  });

  it('returns 0 for zero profile', () => {
    const profile = zeroProfile();
    expect(computeDesireScore(['mercy_ruthlessness'], profile)).toBe(0);
  });
});

// ─── scoreAndSelect ─────────────────────────────────────────────

describe('scoreAndSelect', () => {
  it('local encounter scores higher than distant equivalent', () => {
    const graph = buildTestGraph({ agentLocationId: 'loc_a' });
    const dm = makeDistanceMatrix([
      ['loc_a', 'loc_a', 0],
      ['loc_a', 'loc_b', 10],
    ]);

    const local = makeEntry({ templateId: 'local', locationId: 'loc_a' });
    const distant = makeEntry({ templateId: 'distant', locationId: 'loc_b' });

    const result = scoreAndSelect(
      [local, distant],
      'agent_1',
      'loc_a',
      graph,
      1,
    );

    const localCandidate = result.topCandidates.find(
      (c) => c.entry.templateId === 'local',
    );
    const distantCandidate = result.topCandidates.find(
      (c) => c.entry.templateId === 'distant',
    );

    expect(localCandidate!.finalScore).toBeGreaterThan(
      distantCandidate!.finalScore,
    );
  });

  it('high-capability agent estimates higher completion probability', () => {
    const graph = buildTestGraph({ traitLevel: 5, traitDomain: 'iron' });
    const dm = makeDistanceMatrix([['loc_a', 'loc_a', 0]]);

    const entry = makeEntry({ locationId: 'loc_a' });
    const result = scoreAndSelect([entry], 'agent_1', 'loc_a', graph,1);

    expect(result.topCandidates[0].completionProb).toBeGreaterThan(0.05);
  });

  it('remote encounter has zero travel cost', () => {
    const graph = buildTestGraph({ agentLocationId: 'loc_a' });
    const dm = makeDistanceMatrix([
      ['loc_a', 'loc_a', 0],
      ['loc_a', 'loc_b', 5],
    ]);

    const remote = makeEntry({
      templateId: 'remote',
      locationId: 'loc_b',
      requiresPresence: false,
    });

    const result = scoreAndSelect(
      [remote],
      'agent_1',
      'loc_a',
      graph,
      1,
    );

    expect(result.topCandidates[0].travelCost).toBe(0);
    expect(result.topCandidates[0].action).toBe('attempt_remote');
  });

  it('desire multiplier amplifies axiologically aligned encounters', () => {
    const alignedProfile = makeProfile({ mercy_ruthlessness: 0.9 });
    const neutralProfile = zeroProfile();

    const graphAligned = buildTestGraph({ profile: alignedProfile });
    const graphNeutral = buildTestGraph({
      agentId: 'agent_1',
      profile: neutralProfile,
    });
    const dm = makeDistanceMatrix([['loc_a', 'loc_a', 0]]);

    const entry = makeEntry({
      locationId: 'loc_a',
      motivations: ['mercy_ruthlessness'],
    });

    const alignedResult = scoreAndSelect(
      [entry],
      'agent_1',
      'loc_a',
      graphAligned,
      1,
    );
    const neutralResult = scoreAndSelect(
      [entry],
      'agent_1',
      'loc_a',
      graphNeutral,
      1,
    );

    expect(alignedResult.topCandidates[0].desireMultiplier).toBeGreaterThan(
      neutralResult.topCandidates[0].desireMultiplier,
    );
    expect(alignedResult.topCandidates[0].finalScore).toBeGreaterThan(
      neutralResult.topCandidates[0].finalScore,
    );
  });

  it('personalityBias equals axiologicalScore × PERSONALITY_SELECTION_WEIGHT (THR-531)', () => {
    const alignedProfile = makeProfile({ mercy_ruthlessness: 0.9 });
    const graph = buildTestGraph({ profile: alignedProfile });

    const entry = makeEntry({
      locationId: 'loc_a',
      motivations: ['mercy_ruthlessness'],
    });

    const result = scoreAndSelect([entry], 'agent_1', 'loc_a', graph, 1);
    const candidate = result.topCandidates[0];

    // The labeled signal is surfaced and is the amplified alignment term.
    expect(candidate.personalityBias).toBeCloseTo(
      candidate.axiologicalScore * PERSONALITY_SELECTION_WEIGHT,
      6,
    );
    // Strong & legible: the weight amplifies a positively-aligned agent's signal.
    expect(PERSONALITY_SELECTION_WEIGHT).toBeGreaterThan(1.0);
    expect(candidate.personalityBias).toBeGreaterThan(candidate.axiologicalScore);
  });

  it('personalityBias is surfaced on the ScoringTrace top candidate (THR-531)', () => {
    const alignedProfile = makeProfile({ mercy_ruthlessness: 0.9 });
    const graph = buildTestGraph({ profile: alignedProfile });

    const entry = makeEntry({
      locationId: 'loc_a',
      motivations: ['mercy_ruthlessness'],
    });

    const result = scoreAndSelect([entry], 'agent_1', 'loc_a', graph, 1);
    const traced = result.trace.topCandidates[0];

    expect(traced.personalityBias).toBeDefined();
    expect(traced.personalityBias).toBeCloseTo(
      result.topCandidates[0].personalityBias,
      6,
    );
  });

  it('MINIMUM_DESIRE prevents zero scores for neutral encounters', () => {
    const graph = buildTestGraph({ profile: zeroProfile() });
    const dm = makeDistanceMatrix([['loc_a', 'loc_a', 0]]);

    const entry = makeEntry({ locationId: 'loc_a' });
    const result = scoreAndSelect([entry], 'agent_1', 'loc_a', graph,1);

    // D.1: desireMultiplier is exponentiated — min desire^PERSONALITY_SCORE_EXPONENT
    expect(result.topCandidates[0].desireMultiplier).toBeGreaterThan(0);
    expect(result.topCandidates[0].finalScore).toBeGreaterThan(0);
  });

  it('IDLE_SCORE_THRESHOLD: all low scores → selected is null', () => {
    const graph = buildTestGraph({ profile: zeroProfile() });
    // Mark location as visited long ago so exploration bonus = 0
    graph.updateNode('agent_1', {
      properties: {
        ...graph.getNode('agent_1')!.properties,
        explorationRecord: { visitedLocations: { loc_a: 0 } },
      },
    });
    const dm = makeDistanceMatrix([['loc_a', 'loc_a', 0]]);

    // Very low reward, high cost → tiny valuePerTick → tiny finalScore
    const entry = makeEntry({
      locationId: 'loc_a',
      successRewardEstimate: 0.001,
      totalTickCost: 100,
    });

    // Use tick far enough past visit to ensure exploration bonus fully decayed
    const result = scoreAndSelect([entry], 'agent_1', 'loc_a', graph,200);

    expect(result.selected).toBeNull();
    expect(result.trace.action).toBe('idle');
  });

  it('deterministic: same inputs produce same selection', () => {
    const graph = buildTestGraph({
      profile: makeProfile({ mercy_ruthlessness: 0.5 }),
    });
    const dm = makeDistanceMatrix([
      ['loc_a', 'loc_a', 0],
      ['loc_a', 'loc_b', 3],
    ]);

    const candidates = [
      makeEntry({ templateId: 'a', locationId: 'loc_a' }),
      makeEntry({ templateId: 'b', locationId: 'loc_b' }),
    ];

    const r1 = scoreAndSelect(candidates, 'agent_1', 'loc_a', graph,1);
    const r2 = scoreAndSelect(candidates, 'agent_1', 'loc_a', graph,1);

    expect(r1.selected?.entry.templateId).toBe(r2.selected?.entry.templateId);
    expect(r1.selected?.finalScore).toBe(r2.selected?.finalScore);
  });

  it('action classification: local, remote, queue_movement', () => {
    const graph = buildTestGraph({ agentLocationId: 'loc_a' });
    const dm = makeDistanceMatrix([
      ['loc_a', 'loc_a', 0],
      ['loc_a', 'loc_b', 5],
    ]);

    const localEntry = makeEntry({
      templateId: 'local',
      locationId: 'loc_a',
      requiresPresence: true,
    });
    const remoteEntry = makeEntry({
      templateId: 'remote',
      locationId: 'loc_b',
      requiresPresence: false,
    });
    const movementEntry = makeEntry({
      templateId: 'movement',
      locationId: 'loc_b',
      requiresPresence: true,
    });

    const result = scoreAndSelect(
      [localEntry, remoteEntry, movementEntry],
      'agent_1',
      'loc_a',
      graph,
      1,
    );

    const byTemplate = new Map(
      result.topCandidates.map((c) => [c.entry.templateId, c]),
    );

    expect(byTemplate.get('local')!.action).toBe('start_local');
    expect(byTemplate.get('remote')!.action).toBe('attempt_remote');
    expect(byTemplate.get('movement')!.action).toBe('queue_movement');
  });

  it('missing agent returns null selected with empty candidates', () => {
    const graph = new WorldGraph();
    const dm = makeDistanceMatrix([]);
    const entry = makeEntry();

    const result = scoreAndSelect(
      [entry],
      'nonexistent',
      'loc_a',
      graph,
      1,
    );

    expect(result.selected).toBeNull();
    expect(result.topCandidates).toHaveLength(0);
  });

  it('empty candidates returns null selected immediately', () => {
    const graph = buildTestGraph({});
    const dm = makeDistanceMatrix([]);

    const result = scoreAndSelect([], 'agent_1', 'loc_a', graph,1);

    expect(result.selected).toBeNull();
    expect(result.topCandidates).toHaveLength(0);
  });

  it('ambition boost increases score for matching reach', () => {
    const graph = buildTestGraph({
      profile: zeroProfile(),
      withAmbition: { reachAffinity: { iron: 0.8 } },
    });
    const dm = makeDistanceMatrix([['loc_a', 'loc_a', 0]]);

    const matchingEntry = makeEntry({
      templateId: 'iron_encounter',
      locationId: 'loc_a',
      reachPrimary: 'iron',
    });

    const result = scoreAndSelect(
      [matchingEntry],
      'agent_1',
      'loc_a',
      graph,
      1,
    );

    // THR-2279: scaled by pull — a primary want at 0.8 pays 0.8 of the full boost.
    expect(result.topCandidates[0].ambitionBoost).toBeCloseTo(AMBITION_REACH_BOOST * 0.8);
    // D.1: desireMultiplier is exponentiated, so compare score with/without ambition
    expect(result.topCandidates[0].desireMultiplier).toBeGreaterThan(0);
    expect(result.topCandidates[0].finalScore).toBeGreaterThan(0);
  });

  it('trace contains top candidates and selected info', () => {
    const graph = buildTestGraph({
      profile: makeProfile({ mercy_ruthlessness: 0.5 }),
    });
    const dm = makeDistanceMatrix([['loc_a', 'loc_a', 0]]);
    const entry = makeEntry({ locationId: 'loc_a' });

    const result = scoreAndSelect([entry], 'agent_1', 'loc_a', graph,10);

    expect(result.trace.category).toBe('encounter_scoring');
    expect(result.trace.agentId).toBe('agent_1');
    expect(result.trace.tick).toBe(10);
    expect(result.trace.topCandidates).toHaveLength(1);
    expect(result.trace.topCandidates[0].templateId).toBe('tmpl_default');
    if (result.selected) {
      expect(result.trace.selectedTemplateId).toBe('tmpl_default');
      expect(result.trace.action).not.toBe('idle');
    }
  });

  it('remote penalty reduces completion probability', () => {
    const graph = buildTestGraph({
      profile: makeProfile({ mercy_ruthlessness: 0.5 }),
    });
    const dm = makeDistanceMatrix([
      ['loc_a', 'loc_a', 0],
      ['loc_a', 'loc_b', 5],
    ]);

    const noPenalty = makeEntry({
      templateId: 'no_penalty',
      locationId: 'loc_b',
      requiresPresence: false,
      remotePenalty: 0,
    });
    const withPenalty = makeEntry({
      templateId: 'with_penalty',
      locationId: 'loc_b',
      requiresPresence: false,
      remotePenalty: 0.5,
    });

    const result = scoreAndSelect(
      [noPenalty, withPenalty],
      'agent_1',
      'loc_a',
      graph,
      1,
    );

    const noPen = result.topCandidates.find(
      (c) => c.entry.templateId === 'no_penalty',
    );
    const withPen = result.topCandidates.find(
      (c) => c.entry.templateId === 'with_penalty',
    );

    expect(withPen!.completionProb).toBeLessThan(noPen!.completionProb);
  });
});

// ─── M1.2: Global Sphere Resonance ──────────────────────────────

describe('computeEncounterResonance (World-Soul global)', () => {
  function makeFundament(overrides: Partial<FundamentState> = {}): FundamentState {
    const balanced = 1 / SPHERE_NAMES.length;
    const sphereWeights = Object.fromEntries(
      SPHERE_NAMES.map((s) => [s, balanced])
    ) as Record<string, number>;
    return {
      sphereWeights,
      cycleCount: 0,
      ...overrides,
    };
  }

  it('returns 0 when fundament is undefined', () => {
    const result = computeEncounterResonance('force', undefined);
    expect(result).toBe(0);
  });

  it('returns 0 when encounterSphere is undefined', () => {
    const fundament = makeFundament();
    const result = computeEncounterResonance(undefined, fundament);
    expect(result).toBe(0);
  });

  it('returns positive bonus when sphere is dominant', () => {
    const balanced = 1 / SPHERE_NAMES.length;
    const weights = Object.fromEntries(
      SPHERE_NAMES.map(s => [s, balanced])
    ) as Record<string, number>;
    weights.force = balanced + 0.125; // dominant (+0.125 deviation)
    const fundament = makeFundament({ sphereWeights: weights });
    const result = computeEncounterResonance('force', fundament);
    const expected = 0.125 * ENCOUNTER_RESONANCE_SCALE;
    expect(result).toBeCloseTo(expected, 5);
  });

  it('returns negative bonus when sphere is recessive', () => {
    const balanced = 1 / SPHERE_NAMES.length;
    const weights = Object.fromEntries(
      SPHERE_NAMES.map(s => [s, balanced])
    ) as Record<string, number>;
    weights.force = 0.0; // recessive (-balanced deviation)
    const fundament = makeFundament({ sphereWeights: weights });
    const result = computeEncounterResonance('force', fundament);
    const expected = Math.max(
      ENCOUNTER_RESONANCE_FLOOR,
      -balanced * ENCOUNTER_RESONANCE_SCALE
    );
    expect(result).toBeCloseTo(expected, 5);
  });

  it('returns ~0 when sphere is balanced', () => {
    const fundament = makeFundament(); // All spheres at 1/12
    const result = computeEncounterResonance('force', fundament);
    expect(result).toBeCloseTo(0, 5);
  });

  it('applies floor to prevent extreme negative scores', () => {
    const weights = Object.fromEntries(SPHERE_NAMES.map(s => [s, 1/12])) as Record<string, number>;
    weights.force = 0.0; // heavily suppressed
    weights.matter = 0.25;
    weights.life = 0.25;
    const fundament = makeFundament({ sphereWeights: weights });
    const result = computeEncounterResonance('force', fundament);
    expect(result).toBeGreaterThanOrEqual(ENCOUNTER_RESONANCE_FLOOR);
  });
});

// ─── M1.2: Axiological Drift ────────────────────────────────────

describe('computeWorldSoulValueDrift (World-Soul)', () => {
  function makeFundament(overrides: Partial<FundamentState> = {}): FundamentState {
    const balanced = 1 / SPHERE_NAMES.length;
    const sphereWeights = Object.fromEntries(
      SPHERE_NAMES.map((s) => [s, balanced])
    ) as Record<string, number>;
    return {
      sphereWeights,
      cycleCount: 0,
      ...overrides,
    };
  }

  it('returns empty drift when fundament is undefined', () => {
    const result = computeWorldSoulValueDrift(undefined);
    expect(result).toEqual({});
  });

  it('returns empty drift when all spheres are balanced', () => {
    const fundament = makeFundament();
    const result = computeWorldSoulValueDrift(fundament);
    expect(Object.keys(result).length).toBe(0);
  });

  it('applies drift toward ambition when force is dominant', () => {
    const balanced = 1 / SPHERE_NAMES.length;
    const weights = Object.fromEntries(SPHERE_NAMES.map(s => [s, balanced])) as Record<string, number>;
    weights.force = balanced + 0.125; // +0.125 deviation, above threshold
    const fundament = makeFundament({ sphereWeights: weights });
    const result = computeWorldSoulValueDrift(fundament);
    // THR-1292: force maps to the canonical `loyalty_ambition` at direction -1.
    // Dominant force = positive deviation × -1 = NEGATIVE drift = toward the
    // ambition pole, which is what the row has always said it meant. Asserted on
    // the literal pair, not `SPHERE_DRIFT_MAP.force.pair`, so that a future
    // re-point of the row fails here loudly instead of following itself.
    expect(result.loyalty_ambition).toBeLessThan(0);
  });

  it('skips drift when deviation is below threshold', () => {
    const balanced = 1 / SPHERE_NAMES.length;
    const weights = Object.fromEntries(SPHERE_NAMES.map(s => [s, balanced])) as Record<string, number>;
    weights.force = balanced + 0.02; // small deviation, below threshold
    const fundament = makeFundament({ sphereWeights: weights });
    const result = computeWorldSoulValueDrift(fundament);
    expect(result[SPHERE_DRIFT_MAP.force.pair] ?? 0).toBeLessThan(0.001);
  });

  it('clamps drift to AXIOLOGICAL_DRIFT_MAX', () => {
    const weights = Object.fromEntries(SPHERE_NAMES.map(s => [s, 0.01])) as Record<string, number>;
    weights.force = 0.89; // extreme dominance
    const fundament = makeFundament({ sphereWeights: weights });
    const result = computeWorldSoulValueDrift(fundament);
    expect(Math.abs(result[SPHERE_DRIFT_MAP.force.pair] ?? 0)).toBeLessThanOrEqual(
      AXIOLOGICAL_DRIFT_MAX
    );
  });

  it('drifts toward ruthlessness when life is recessive', () => {
    const balanced = 1 / SPHERE_NAMES.length;
    const weights = Object.fromEntries(SPHERE_NAMES.map(s => [s, balanced])) as Record<string, number>;
    weights.life = 0.01; // very recessive, negative deviation
    const fundament = makeFundament({ sphereWeights: weights });
    const result = computeWorldSoulValueDrift(fundament);
    // THR-1292: life maps to `mercy_ruthlessness` at direction +1, so a world
    // starved of life drifts NEGATIVE — away from mercy, toward ruthlessness.
    // Before the repair this row wrote the non-member key `mercy_ambition`, and
    // the assertion here was `toBeDefined()` on that key: it passed only because
    // the junk key existed, and would have passed at any magnitude or sign.
    expect(result.mercy_ruthlessness).toBeLessThan(0);
  });

  it('accumulates drift from two spheres sharing one pair', () => {
    const weights = Object.fromEntries(SPHERE_NAMES.map(s => [s, 1/12])) as Record<string, number>;
    weights.entropy = 0.25; // dominant — mercy_ruthlessness direction -1 → negative drift
    weights.life = 0.01;    // recessive — mercy_ruthlessness direction +1 → negative drift
    const fundament = makeFundament({ sphereWeights: weights });
    const result = computeWorldSoulValueDrift(fundament);
    // Both rows push the same way: a world of decay and no life reads as ruthless.
    expect(result.mercy_ruthlessness ?? 0).toBeLessThan(0);
  });

  it('only ever writes canonical VALUE_PAIRS keys', () => {
    // The defect class this whole block exists to prevent: a drift row naming a
    // pair that is not a member of `VALUE_PAIRS` writes a key no consumer reads
    // (`profile[pair] ?? 0`), so the row is silently inert rather than wrong.
    const weights = Object.fromEntries(SPHERE_NAMES.map(s => [s, 0.01])) as Record<string, number>;
    for (const sphere of SPHERE_NAMES) {
      const skewed = { ...weights, [sphere]: 0.89 };
      const result = computeWorldSoulValueDrift(makeFundament({ sphereWeights: skewed }));
      for (const key of Object.keys(result)) {
        expect(VALUE_PAIRS).toContain(key);
      }
    }
    // And the table itself, independent of any one run.
    for (const { pair } of Object.values(SPHERE_DRIFT_MAP)) {
      expect(VALUE_PAIRS).toContain(pair);
    }
  });
});

// ═══════════════════════════════════════════════════════════════════
// B.1: Familiarity Discount
// ═══════════════════════════════════════════════════════════════════

describe('computeFamiliarityPenalty', () => {
  it('returns 0 for undefined record', () => {
    expect(computeFamiliarityPenalty(undefined, 'tmpl_a')).toBe(0);
  });

  it('returns 0 for unseen template', () => {
    const record: FamiliarityRecord = { attemptCount: {} };
    expect(computeFamiliarityPenalty(record, 'tmpl_a')).toBe(0);
  });

  it('returns linear penalty per attempt', () => {
    const record: FamiliarityRecord = { attemptCount: { tmpl_a: 3 } };
    const penalty = computeFamiliarityPenalty(record, 'tmpl_a');
    expect(penalty).toBeCloseTo(3 * FAMILIARITY_DECAY_PER_ATTEMPT, 5);
  });

  it('caps at FAMILIARITY_MAX_PENALTY', () => {
    const record: FamiliarityRecord = { attemptCount: { tmpl_a: 100 } };
    const penalty = computeFamiliarityPenalty(record, 'tmpl_a');
    expect(penalty).toBe(FAMILIARITY_MAX_PENALTY);
  });
});

// ═══════════════════════════════════════════════════════════════════
// B.2: Exploration Bonus
// ═══════════════════════════════════════════════════════════════════

describe('computeExplorationBonus', () => {
  it('returns full bonus for undefined record', () => {
    expect(computeExplorationBonus(undefined, 'loc_a', 10)).toBe(EXPLORATION_NOVELTY_BONUS);
  });

  it('returns full bonus for unvisited location', () => {
    const record: ExplorationRecord = { visitedLocations: {} };
    expect(computeExplorationBonus(record, 'loc_a', 10)).toBe(EXPLORATION_NOVELTY_BONUS);
  });

  it('returns decayed bonus for recently visited location', () => {
    const record: ExplorationRecord = { visitedLocations: { loc_a: 10 } };
    const halfLife = EXPLORATION_BONUS_DECAY_TICKS / 2;
    const bonus = computeExplorationBonus(record, 'loc_a', 10 + halfLife);
    expect(bonus).toBeCloseTo(EXPLORATION_NOVELTY_BONUS * 0.5, 5);
  });

  it('returns 0 after full decay period', () => {
    const record: ExplorationRecord = { visitedLocations: { loc_a: 10 } };
    const bonus = computeExplorationBonus(record, 'loc_a', 10 + EXPLORATION_BONUS_DECAY_TICKS);
    expect(bonus).toBe(0);
  });

  it('returns 0 long after decay period', () => {
    const record: ExplorationRecord = { visitedLocations: { loc_a: 10 } };
    const bonus = computeExplorationBonus(record, 'loc_a', 10 + EXPLORATION_BONUS_DECAY_TICKS + 100);
    expect(bonus).toBe(0);
  });
});

// ═══════════════════════════════════════════════════════════════════
// B.3 + D.1: Travel Cost Dampening & Personality in scoreAndSelect
// ═══════════════════════════════════════════════════════════════════

describe('scoring integration (B.3/D.1)', () => {
  it('distant encounters score higher with travel cost dampening', () => {
    // With TRAVEL_COST_WEIGHT=0.5, a 4-hop journey costs only 2 in the denominator
    const graph = buildTestGraph({ traitLevel: 3, traitDomain: 'iron' });
    const dm = makeDistanceMatrix([
      ['loc_a', 'loc_b', 4],
    ]);
    const localEntry = makeEntry({ locationId: 'loc_a', templateId: 'tmpl_local' });
    const distantEntry = makeEntry({ locationId: 'loc_b', templateId: 'tmpl_distant' });

    const result = scoreAndSelect(
      [localEntry, distantEntry],
      'agent_1',
      'loc_a',
      graph,
      10,
    );

    // Both should score — distant should not be eliminated
    expect(result.topCandidates.length).toBe(2);
    const distantScore = result.topCandidates.find(c => c.entry.templateId === 'tmpl_distant')!.finalScore;
    expect(distantScore).toBeGreaterThan(0);
  });

  it('familiarity penalty reduces repeated encounter scores', () => {
    const graph = buildTestGraph({ traitLevel: 3, traitDomain: 'iron' });
    // Set familiarity record on agent
    const agentNode = graph.getNode('agent_1')!;
    graph.updateNode('agent_1', {
      properties: {
        ...agentNode.properties,
        familiarityRecord: { attemptCount: { tmpl_default: 5 } },
      },
    });

    const dm = makeDistanceMatrix([]);
    const entry = makeEntry({ locationId: 'loc_a' });

    const result = scoreAndSelect([entry], 'agent_1', 'loc_a', graph,10);
    const candidate = result.topCandidates[0];
    expect(candidate.familiarityPenalty).toBeGreaterThan(0);
    expect(candidate.familiarityPenalty).toBeCloseTo(Math.min(5 * FAMILIARITY_DECAY_PER_ATTEMPT, FAMILIARITY_MAX_PENALTY), 5);
  });

  it('exploration bonus increases scores for unvisited locations', () => {
    const graph = buildTestGraph({ traitLevel: 3, traitDomain: 'iron' });
    const dm = makeDistanceMatrix([['loc_a', 'loc_b', 1]]);
    const entry = makeEntry({ locationId: 'loc_b', templateId: 'tmpl_far' });

    const result = scoreAndSelect([entry], 'agent_1', 'loc_a', graph,10);
    const candidate = result.topCandidates[0];
    expect(candidate.explorationBonus).toBe(EXPLORATION_NOVELTY_BONUS);
  });

  it('personality exponent amplifies high-desire encounters', () => {
    // Agent with strong mercy_ruthlessness preference
    const profile = makeProfile({ mercy_ruthlessness: 1.5 });
    const graph = buildTestGraph({ profile, traitLevel: 3, traitDomain: 'iron' });
    const dm = makeDistanceMatrix([]);

    const highDesireEntry = makeEntry({
      templateId: 'tmpl_high',
      locationId: 'loc_a',
      motivations: ['mercy_ruthlessness'] as ValuePair[],
    });
    const lowDesireEntry = makeEntry({
      templateId: 'tmpl_low',
      locationId: 'loc_a',
      motivations: ['loyalty_ambition'] as ValuePair[],
    });

    const result = scoreAndSelect(
      [highDesireEntry, lowDesireEntry],
      'agent_1',
      'loc_a',
      graph,
      10,
    );

    // High desire encounter should be selected
    expect(result.selected?.entry.templateId).toBe('tmpl_high');
    // The desire multiplier gap should be significant thanks to the exponent
    const highCandidate = result.topCandidates.find(c => c.entry.templateId === 'tmpl_high')!;
    const lowCandidate = result.topCandidates.find(c => c.entry.templateId === 'tmpl_low')!;
    expect(highCandidate.desireMultiplier).toBeGreaterThan(lowCandidate.desireMultiplier);
  });
});

// ═══════════════════════════════════════════════════════════════════
// B.3 wanderlust: Personality-driven travel cost modifier
// ═══════════════════════════════════════════════════════════════════

describe('wanderlust travel cost modifier', () => {
  it('wanderlust: progressive agent (tradition_novelty=-0.8) has lower travel cost than traditional agent', () => {
    // tradition_novelty negative = novelty pole = more curious/wandering
    const progressiveProfile = makeProfile({ tradition_novelty: -0.8 });
    const traditionalProfile = makeProfile({ tradition_novelty: 0.8 });

    const progressiveGraph = buildTestGraph({ agentId: 'agent_1', profile: progressiveProfile });
    const traditionalGraph = buildTestGraph({ agentId: 'agent_1', profile: traditionalProfile });

    const dm = makeDistanceMatrix([
      ['loc_a', 'loc_a', 0],
      ['loc_a', 'loc_b', 3],
    ]);

    const distantEntry = makeEntry({
      templateId: 'distant',
      locationId: 'loc_b',
      requiresPresence: true,
    });

    const progressiveResult = scoreAndSelect([distantEntry], 'agent_1', 'loc_a', progressiveGraph, 1);
    const traditionalResult = scoreAndSelect([distantEntry], 'agent_1', 'loc_a', traditionalGraph, 1);

    const progressiveCost = progressiveResult.topCandidates[0].travelCost;
    const traditionalCost = traditionalResult.topCandidates[0].travelCost;

    expect(progressiveCost).toBeLessThan(traditionalCost);
  });

  it('wanderlust: neutral agent (tradition_novelty=0) uses standard TRAVEL_COST_WEIGHT', () => {
    const neutralProfile = makeProfile({ tradition_novelty: 0 });
    const graph = buildTestGraph({ agentId: 'agent_1', profile: neutralProfile });
    const dm = makeDistanceMatrix([
      ['loc_a', 'loc_a', 0],
      ['loc_a', 'loc_b', 3],
    ]);

    const distantEntry = makeEntry({
      templateId: 'distant',
      locationId: 'loc_b',
      requiresPresence: true,
    });

    const result = scoreAndSelect([distantEntry], 'agent_1', 'loc_a', graph,1);
    const travelCost = result.topCandidates[0].travelCost;

    // With tradition_novelty=0, wanderlust=0, personalTravelCostWeight = TRAVEL_COST_WEIGHT * 1.0
    // travelCost = 3 * TRAVEL_COST_WEIGHT
    // We import TRAVEL_COST_WEIGHT from constants — use a range check instead of exact constant
    // The cost should be 3 * 0.12 = 0.36 (no discount)
    expect(travelCost).toBeCloseTo(3 * 0.12, 5);
  });

  it('wanderlust: discount does not exceed WANDERLUST_MAX_DISCOUNT (capped at 40%)', () => {
    // Extreme progressive value (-2.0) — clamped to -1.0 by implementation
    // wanderlust = clamp(0, -(-2.0), 1) = 1.0 (maximum wanderlust)
    const extremeProfile = makeProfile({ tradition_novelty: -2.0 });
    const graph = buildTestGraph({ agentId: 'agent_1', profile: extremeProfile });
    const dm = makeDistanceMatrix([
      ['loc_a', 'loc_a', 0],
      ['loc_a', 'loc_b', 3],
    ]);

    const distantEntry = makeEntry({
      templateId: 'distant',
      locationId: 'loc_b',
      requiresPresence: true,
    });

    const result = scoreAndSelect([distantEntry], 'agent_1', 'loc_a', graph,1);
    const travelCost = result.topCandidates[0].travelCost;

    // With wanderlust clamped at 1.0: personalTravelCostWeight = 0.12 * (1 - 1.0 * 0.4) = 0.072
    // travelCost = 3 * 0.072 = 0.216
    // Cannot be lower than this (cap enforced)
    const maxDiscountedCost = 3 * 0.12 * (1 - WANDERLUST_MAX_DISCOUNT);
    expect(travelCost).toBeCloseTo(maxDiscountedCost, 5);

    // Also verify a normal -1.0 profile gives same result (confirming clamp is working)
    const exactProfile = makeProfile({ tradition_novelty: -1.0 });
    const exactGraph = buildTestGraph({ agentId: 'agent_1', profile: exactProfile });
    const exactResult = scoreAndSelect([distantEntry], 'agent_1', 'loc_a', exactGraph, 1);
    expect(exactResult.topCandidates[0].travelCost).toBeCloseTo(maxDiscountedCost, 5);
  });

  it('wanderlust: travelCost is 0 when distance=0 regardless of wanderlust', () => {
    // Even the most progressive agent should have zero travel cost for local encounters
    const progressiveProfile = makeProfile({ tradition_novelty: -1.0 });
    const graph = buildTestGraph({ agentId: 'agent_1', profile: progressiveProfile });
    const dm = makeDistanceMatrix([['loc_a', 'loc_a', 0]]);

    const localEntry = makeEntry({
      templateId: 'local',
      locationId: 'loc_a',
      requiresPresence: true,
    });

    const result = scoreAndSelect([localEntry], 'agent_1', 'loc_a', graph,1);
    expect(result.topCandidates[0].travelCost).toBe(0);
  });
});

// ─── Rarity Multiplier ──────────────────────────────────────────

describe('scoreAndSelect: rarity multiplier', () => {
  it('Mundane location (tier 1) has rarityMultiplier of 1.0', () => {
    const graph = buildTestGraph({ traitLevel: 5, traitDomain: 'iron' });
    // loc_a has no rarityTier — defaults to tier 1 (Mundane)
    const entry = makeEntry({ locationId: 'loc_a' });

    const result = scoreAndSelect([entry], 'agent_1', 'loc_a', graph, 1);
    expect(result.topCandidates[0].rarityMultiplier).toBe(1.0);
  });

  it('Storied location (tier 2) has rarityMultiplier of 1.3 and scores higher than Mundane', () => {
    const graph = buildTestGraph({ traitLevel: 5, traitDomain: 'iron' });
    // Add a Storied location
    graph.addNode({
      id: 'loc_storied',
      type: 'location',
      name: 'Storied Location',
      properties: { locationType: 'settlement', hexCol: 0, hexRow: 0, rarityTier: 2 },
    });

    const mundaneEntry = makeEntry({ templateId: 'mundane', locationId: 'loc_a' });
    const storiedEntry = makeEntry({ templateId: 'storied', locationId: 'loc_storied' });

    const result = scoreAndSelect([mundaneEntry, storiedEntry], 'agent_1', 'loc_a', graph, 1);
    const mundaneCand = result.topCandidates.find(c => c.entry.templateId === 'mundane')!;
    const storiedCand = result.topCandidates.find(c => c.entry.templateId === 'storied')!;

    expect(storiedCand.rarityMultiplier).toBe(1.3);
    expect(storiedCand.finalScore).toBeGreaterThan(mundaneCand.finalScore);
  });

  it('Mythic location (tier 3) scores higher than Mundane for the same encounter', () => {
    const graph = buildTestGraph({ traitLevel: 5, traitDomain: 'iron' });
    graph.addNode({
      id: 'loc_mythic',
      type: 'location',
      name: 'Mythic Location',
      properties: { locationType: 'settlement', hexCol: 0, hexRow: 0, rarityTier: 3 },
    });

    const mundaneEntry = makeEntry({ templateId: 'mundane', locationId: 'loc_a' });
    const mythicEntry = makeEntry({ templateId: 'mythic', locationId: 'loc_mythic' });

    const result = scoreAndSelect([mundaneEntry, mythicEntry], 'agent_1', 'loc_a', graph, 1);
    const mundaneCand = result.topCandidates.find(c => c.entry.templateId === 'mundane')!;
    const mythicCand = result.topCandidates.find(c => c.entry.templateId === 'mythic')!;

    expect(mythicCand.rarityMultiplier).toBe(1.7);
    expect(mythicCand.finalScore).toBeGreaterThan(mundaneCand.finalScore);
  });

  it('Legendary location (tier 4) has rarityMultiplier of 2.5 and scores higher than Mundane', () => {
    const graph = buildTestGraph({ traitLevel: 5, traitDomain: 'iron' });
    graph.addNode({
      id: 'loc_legendary',
      type: 'location',
      name: 'Legendary Location',
      properties: { locationType: 'settlement', hexCol: 0, hexRow: 0, rarityTier: 4 },
    });

    const mundaneEntry = makeEntry({ templateId: 'mundane', locationId: 'loc_a' });
    const legendaryEntry = makeEntry({ templateId: 'legendary', locationId: 'loc_legendary' });

    const result = scoreAndSelect([mundaneEntry, legendaryEntry], 'agent_1', 'loc_a', graph, 1);
    const mundaneCand = result.topCandidates.find(c => c.entry.templateId === 'mundane')!;
    const legendaryCand = result.topCandidates.find(c => c.entry.templateId === 'legendary')!;

    expect(legendaryCand.rarityMultiplier).toBe(2.5);
    expect(legendaryCand.finalScore).toBeGreaterThan(mundaneCand.finalScore);
  });

  it('fail-soft: missing location node defaults to multiplier 1.0', () => {
    const graph = buildTestGraph({ traitLevel: 5, traitDomain: 'iron' });
    // Use an entry pointing to a non-existent location
    const entry = makeEntry({ locationId: 'loc_nonexistent', requiresPresence: false });

    const result = scoreAndSelect([entry], 'agent_1', 'loc_a', graph, 1);
    // Should not throw; should produce a candidate with rarityMultiplier 1.0
    if (result.topCandidates.length > 0) {
      expect(result.topCandidates[0].rarityMultiplier).toBe(1.0);
    }
  });
});

// ─── computeRoleAffinityMultiplier ─────────────────────────────

describe('computeRoleAffinityMultiplier', () => {
  function makeAgentNode(npcRole?: string): GraphNode {
    return {
      id: 'test-agent',
      type: 'actor',
      name: 'Test Agent',
      properties: npcRole ? { npcRole } : {},
    } as GraphNode;
  }

  it('returns 1.0 + PRIMARY bonus when encounter reach matches role primary', () => {
    // guard has primary: 'iron'
    const agent = makeAgentNode('guard');
    const result = computeRoleAffinityMultiplier(agent, 'iron');
    expect(result).toBeCloseTo(1.0 + ROLE_PRIMARY_AFFINITY_BONUS);
  });

  it('returns 1.0 + SECONDARY bonus when encounter reach matches role secondary', () => {
    // guard has secondary: 'stone'
    const agent = makeAgentNode('guard');
    const result = computeRoleAffinityMultiplier(agent, 'stone');
    expect(result).toBeCloseTo(1.0 + ROLE_SECONDARY_AFFINITY_BONUS);
  });

  it('returns 1.0 when encounter reach matches neither primary nor secondary', () => {
    const agent = makeAgentNode('guard');
    const result = computeRoleAffinityMultiplier(agent, 'veil');
    expect(result).toBe(1.0);
  });

  it('returns 1.0 when agent has no npcRole (fail-soft)', () => {
    const agent = makeAgentNode();
    const result = computeRoleAffinityMultiplier(agent, 'iron');
    expect(result).toBe(1.0);
  });

  it('returns 1.0 for unmapped role (fail-soft)', () => {
    const agent = makeAgentNode('nonexistent_role_xyz');
    const result = computeRoleAffinityMultiplier(agent, 'iron');
    expect(result).toBe(1.0);
  });
});

// ─── agentPursuesReach ─────────────────────────────────────────

import { agentPursuesReach } from '../encounterScoring';

function makePursuesGraph(
  agentId: string,
  ambitions: Array<{
    reachAffinity: Partial<Record<ReachDomain, number>>;
    priority?: 'primary' | 'secondary';
    status?: 'active' | 'completed' | 'abandoned';
  }>,
) {
  const graph = new WorldGraph();
  graph.addNode({
    id: agentId,
    type: 'agent',
    name: 'Test Agent',
    properties: {},
  });
  ambitions.forEach((amb, i) => {
    const ambId = `ambition_${i}`;
    graph.addNode({
      id: ambId,
      type: 'ambition',
      name: `Ambition ${i}`,
      properties: { reachAffinity: amb.reachAffinity },
    });
    graph.addEdge({
      id: `edge_pursues_${i}`,
      source: agentId,
      target: ambId,
      type: 'pursues',
      properties: { priority: amb.priority ?? 'primary', status: amb.status ?? 'active' },
    });
  });
  return graph;
}

describe('agentPursuesReach', () => {
  it('returns false when agent has no pursues edges', () => {
    const graph = makePursuesGraph('agent1', []);
    expect(agentPursuesReach(graph, 'agent1', 'iron')).toBe(false);
  });

  it('returns false when ambition reachAffinity has zero value for target reach', () => {
    const graph = makePursuesGraph('agent1', [{ reachAffinity: { iron: 0 } }]);
    expect(agentPursuesReach(graph, 'agent1', 'iron')).toBe(false);
  });

  it('returns true when ambition has positive affinity for target reach', () => {
    const graph = makePursuesGraph('agent1', [{ reachAffinity: { iron: 0.8 } }]);
    expect(agentPursuesReach(graph, 'agent1', 'iron')).toBe(true);
  });

  it('returns false when ambition has affinity for a different reach', () => {
    const graph = makePursuesGraph('agent1', [{ reachAffinity: { gold: 0.8 } }]);
    expect(agentPursuesReach(graph, 'agent1', 'iron')).toBe(false);
  });

  it('returns true when any ambition (among multiple) has positive affinity', () => {
    const graph = makePursuesGraph('agent1', [
      { reachAffinity: { gold: 0.5 } },
      { reachAffinity: { iron: 0.3 } },
    ]);
    expect(agentPursuesReach(graph, 'agent1', 'iron')).toBe(true);
  });

  it('returns false for missing agent id (fail-soft via empty edge set)', () => {
    const graph = makePursuesGraph('agent1', [{ reachAffinity: { iron: 0.8 } }]);
    expect(agentPursuesReach(graph, 'nonexistent', 'iron')).toBe(false);
  });
});

// ─── THR-2279: a finished want stops pulling; the main want outweighs the side want ──

import { computeEncounterAmbitionBoost } from '../encounterScoring';
import { readActiveAmbitionsForScoring } from '../ambitionBoost';

describe('ambition boost repairs (THR-2279)', () => {
  const boostFor = (graph: WorldGraph, reach: ReachDomain) =>
    computeEncounterAmbitionBoost(readActiveAmbitionsForScoring(graph, 'agent1'), reach);

  it('a mortal whose only pursues edges are completed or abandoned gets no boost', () => {
    const graph = makePursuesGraph('agent1', [
      { reachAffinity: { iron: 0.9 }, status: 'completed' },
      { reachAffinity: { iron: 0.7 }, status: 'abandoned', priority: 'secondary' },
    ]);
    expect(agentPursuesReach(graph, 'agent1', 'iron')).toBe(false);
    expect(boostFor(graph, 'iron')).toBe(0);
  });

  it("the primary's strongest reach outweighs the secondary's weakest reach", () => {
    const graph = makePursuesGraph('agent1', [
      { reachAffinity: { iron: 0.8, heart: 0.3 }, priority: 'primary' },
      { reachAffinity: { gold: 0.7, shadow: 0.2 }, priority: 'secondary' },
    ]);
    const primaryStrongest = boostFor(graph, 'iron');
    const secondaryWeakest = boostFor(graph, 'shadow');
    expect(primaryStrongest).toBeGreaterThan(secondaryWeakest);
    expect(secondaryWeakest).toBeGreaterThan(0);
    // The same reach weighs more under the main want than under the side want.
    expect(boostFor(graph, 'iron')).toBeGreaterThan(boostFor(graph, 'gold'));
  });

  it('scales with affinity and pays the full boost only at full pull', () => {
    const graph = makePursuesGraph('agent1', [{ reachAffinity: { iron: 1.0, heart: 0.5 } }]);
    expect(boostFor(graph, 'iron')).toBeCloseTo(AMBITION_REACH_BOOST);
    expect(boostFor(graph, 'heart')).toBeCloseTo(AMBITION_REACH_BOOST * 0.5);
  });

  it('a missing priority reads as secondary and a missing status as not active (fail-soft)', () => {
    const graph = new WorldGraph();
    graph.addNode({ id: 'agent1', type: 'agent' as never, name: 'A', properties: {} });
    graph.addNode({ id: 'amb', type: 'ambition', name: 'Amb', properties: { reachAffinity: { iron: 0.6 } } });
    graph.addEdge({ id: 'e1', source: 'agent1', target: 'amb', type: 'pursues', properties: {} });
    expect(boostFor(graph, 'iron')).toBe(0);
  });
});

// ─── encounterTypeBias (THR-81) ──────────────────────────────────

describe('encounterTypeBias', () => {
  it('boosts score for matching encounter type by the bias amount', () => {
    const graph = buildTestGraph({});
    const duelEntry = makeEntry({ templateId: 'duel_tmpl', encounterType: 'duel' as any });
    const tradeEntry = makeEntry({ templateId: 'trade_tmpl', encounterType: 'trade' as any });

    const noBias = scoreAndSelect([duelEntry, tradeEntry], 'agent_1', 'loc_a', graph, 1);
    const withBias = scoreAndSelect(
      [duelEntry, tradeEntry], 'agent_1', 'loc_a', graph, 1,
      undefined, undefined, undefined, { duel: 0.3 },
    );

    const noBiasDuel = noBias.rankedCandidates.find(c => c.entry.templateId === 'duel_tmpl')!;
    const withBiasDuel = withBias.rankedCandidates.find(c => c.entry.templateId === 'duel_tmpl')!;
    const noBiasTrade = noBias.rankedCandidates.find(c => c.entry.templateId === 'trade_tmpl')!;
    const withBiasTrade = withBias.rankedCandidates.find(c => c.entry.templateId === 'trade_tmpl')!;

    // THR-1582: the forecast window multiplies the whole score, so an additive term lifts
    // finalScore by term × engagementFit (the fit is the same with and without the term).
    expect(withBiasDuel.finalScore - noBiasDuel.finalScore).toBeCloseTo(0.3 * withBiasDuel.engagementFit);
    expect(withBiasDuel.identityBiasBonus).toBe(0.3);
    expect(withBiasTrade.finalScore).toBeCloseTo(noBiasTrade.finalScore);
    expect(withBiasTrade.identityBiasBonus).toBe(0);
  });

  it('negative bias reduces score for matching type', () => {
    const graph = buildTestGraph({});
    const entry = makeEntry({ templateId: 'duel_tmpl', encounterType: 'duel' as any });

    const noBias = scoreAndSelect([entry], 'agent_1', 'loc_a', graph, 1);
    const withBias = scoreAndSelect(
      [entry], 'agent_1', 'loc_a', graph, 1,
      undefined, undefined, undefined, { duel: -0.2 },
    );

    expect(withBias.rankedCandidates[0].finalScore).toBeLessThan(noBias.rankedCandidates[0].finalScore);
    expect(withBias.rankedCandidates[0].identityBiasBonus).toBe(-0.2);
  });

  it('empty bias record applies no effect', () => {
    const graph = buildTestGraph({});
    const entry = makeEntry({ templateId: 'explore_tmpl', encounterType: 'explore' as any });

    const noBias = scoreAndSelect([entry], 'agent_1', 'loc_a', graph, 1);
    const emptyBias = scoreAndSelect(
      [entry], 'agent_1', 'loc_a', graph, 1,
      undefined, undefined, undefined, {},
    );

    expect(emptyBias.rankedCandidates[0].finalScore).toBeCloseTo(noBias.rankedCandidates[0].finalScore);
    expect(emptyBias.rankedCandidates[0].identityBiasBonus).toBe(0);
  });
});
