/**
 * THR-1747 Done-when 1 — thread upkeep a god can keep.
 *
 * A deterministic 1,080-tick ledger through the tick loop's own economy order —
 * phaseEssenceSources → phaseEssence → phaseInfluenceMaintenance → tier promotion —
 * with no casts. The four arms pin the plan's ledger (plan § E1):
 *
 *   A: one thread, no ground           → never unpaid, reaches tier 4 (+0.235 at Aspect)
 *   B: two threads + a consecrated source → nothing unpaid, pool > 0 every 120 ticks, both tier 4 (+0.12)
 *   C: B without the source             → THR-2216 restated (below): two tier-4 threads outrun base and
 *                                         seat income on Foreign ground; Hostile ground drains faster
 *   D: two threads capped at tier 3     → pool > 0 every 120 ticks, nothing unpaid (+0.07, the ticket's predicate)
 *
 * Arm C originally pinned "once both reach tier 4, one goes unpaid — ground is needed"
 * (THR-1747, flat 0.1 a thread). THR-1748 ships THR-1761's Model B yields (0.15 / 0.30 /
 * 0.45 / 0.60 by tier, × the mortal's Dominion band), so a tier-4 thread out-earns its
 * 0.5 upkeep on Foreign ground and the old predicate no longer holds. Ground now matters
 * through the band: the arm pins that Hostile ground costs the god income against
 * Foreign ground, so a later retune that makes the band pointless still fails loudly.
 * (Recorded as a finding on THR-1748, § Decided 6.)
 *
 * THR-2216 (the purse tuning: base and seat income 1.0 → 0.5, cap 50 → 35) moved it
 * back: two Enthralled threads cost 1.0 a tick from the primary, more than the primary
 * receives with no ground and no source, so the arm now pins that one goes unpaid, and
 * keeps the band guard by comparing what each arm holds across the run.
 */
import { describe, it, expect } from 'vitest';
import { WorldGraph } from '../graph';
import { createEmptyEssencePool } from '../influence';
import { phaseEssence, phaseInfluenceTierPromotion } from '../orchestrator';
import { phaseEssenceSources } from '../phaseEssenceSources';
import { phaseInfluenceMaintenance } from '../phaseInfluenceMaintenance';
import { TIER_PROMOTION_THRESHOLDS } from '../../types/influence';
import type { GameState } from '../../types/gameState';
import type { SphereAlignment } from '../../types/influence';
import type { EssenceSource } from '../../types/essenceSource';
import { SPHERE_NAMES } from '../../types/index';
import { createDefaultSphereAffinity } from '../../types/sphereAffinity';
import { dominionOf } from '../dominion';
import { computeEssenceIncomeBreakdown } from '../essenceIncome';

const ASC = 'asc.player';
const SEAT = 'loc.seat';
const PRIMARY = 'life' as const;
const RUN_TICKS = 1080;
const SNAPSHOT_EVERY = 120;

interface ArmOpts {
  threads: number;
  source: boolean;
  /** Hold every thread below tier 4 for the whole run (Arm D). */
  capAtTier3?: boolean;
  /** THR-1748: the mortals stand on spheres opposed to the god's (Hostile band). */
  hostileMortals?: boolean;
}

interface ArmResult {
  snapshots: number[];
  everUnpaidThread: boolean;
  everUnpaidSource: boolean;
  finalTiers: number[];
  /** First tick on which every thread sat at tier 4 (null if never). */
  allTier4At: number | null;
  /** True when a thread went unpaid on or after `allTier4At`. */
  unpaidAfterAllTier4: boolean;
  /** The god's gross income per tick at the end of the run (`computeEssenceIncomeBreakdown`). */
  finalGross: number;
}

function hostileBag() {
  const a = createDefaultSphereAffinity();
  a.scores.entropy = 5;
  a.scores.energy = 5;
  return a;
}

function buildState(opts: ArmOpts): GameState {
  const graph = new WorldGraph();
  graph.addNode({
    id: ASC,
    type: 'actor',
    name: 'The Verdant One',
    properties: {
      actorType: 'ascendant',
      sphereAlignment: { primary: PRIMARY, secondary: 'spirit' } as SphereAlignment,
      homeSeatLocationId: SEAT,
    },
  });
  graph.addNode({ id: SEAT, type: 'location', name: 'Seat', properties: { locationType: 'location' } });
  graph.addEdge({ id: 'edge.controls.seat', source: ASC, target: SEAT, type: 'controls', properties: {} });

  for (let i = 0; i < opts.threads; i++) {
    const id = `agent.${i}`;
    graph.addNode({
      id, type: 'actor', name: `Mortal ${i}`,
      properties: {
        actorType: 'individual',
        // THR-1748: life's and spirit's opposites, so the mortal reads Hostile.
        ...(opts.hostileMortals ? { sphereAffinity: hostileBag() } : {}),
      },
    });
    // Bound at tick 0 at tier 1 (bind_thread_agent's starting tier).
    graph.addEdge({
      id: `edge.thread.${i}`,
      source: ASC,
      target: id,
      type: 'thread',
      properties: {
        tier: 1,
        ticksAtCurrentTier: 0,
        establishedTick: 0,
        totalEssenceSpent: 0,
        maintenanceCurrent: true,
      },
    });
  }

  if (opts.source) {
    // A source consecrated to the god's primary sphere (what consecrate_source does).
    const src: EssenceSource = { kind: 'placeOfPower', sphereAffinity: PRIMARY, sanctity: 0, tier: 'dormant' };
    graph.addNode({ id: 'loc.src', type: 'location', name: 'Thornwick Spring', properties: { locationType: 'location', essenceSource: src } });
    graph.addEdge({ id: 'edge.controls.src', source: ASC, target: 'loc.src', type: 'controls', properties: {} });
  }

  const pool = createEmptyEssencePool();
  for (const s of SPHERE_NAMES) pool[s] = 50; // the god's starting pool
  return {
    graph,
    ascendantId: ASC,
    essencePool: pool,
    controlEffects: [],
    tick: 0,
    tickEvents: [],
  } as unknown as GameState;
}

function runArm(opts: ArmOpts): ArmResult {
  let s = buildState(opts);
  const result: ArmResult = {
    snapshots: [],
    everUnpaidThread: false,
    everUnpaidSource: false,
    finalTiers: [],
    allTier4At: null,
    unpaidAfterAllTier4: false,
    finalGross: 0,
  };
  for (let tick = 1; tick <= RUN_TICKS; tick++) {
    s = { ...s, tick, tickEvents: [] } as GameState;
    s = { ...s, ...phaseEssenceSources(s) } as GameState;
    s = { ...s, ...phaseEssence(s) } as GameState;
    s = { ...s, ...phaseInfluenceMaintenance(s) } as GameState;
    if (opts.capAtTier3) {
      // Held below the tier-4 threshold before promotion reads it.
      for (const e of s.graph.getOutgoingEdges(ASC, 'thread')) {
        if (e.properties.tier === 3) {
          const held = Math.min(e.properties.ticksAtCurrentTier as number, TIER_PROMOTION_THRESHOLDS[4] - 1);
          s.graph.updateEdge(e.id, { properties: { ...e.properties, ticksAtCurrentTier: held } });
        }
      }
    }
    s = { ...s, ...phaseInfluenceTierPromotion(s) } as GameState;

    const threads = s.graph.getOutgoingEdges(ASC, 'thread');
    const unpaid = threads.some(e => e.properties.maintenanceCurrent === false);
    if (unpaid) result.everUnpaidThread = true;
    const src = s.graph.getNode('loc.src')?.properties.essenceSource as EssenceSource | undefined;
    if (src && src.upkeepCurrent === false) result.everUnpaidSource = true;

    if (result.allTier4At === null && threads.length > 0 && threads.every(e => e.properties.tier === 4)) {
      result.allTier4At = tick;
    }
    if (result.allTier4At !== null && unpaid) result.unpaidAfterAllTier4 = true;

    // 2026-12-10: upkeep is drawn from the fullest pool (upkeepSphere.ts), so what the god
    // holds is the whole pool, not the primary alone.
    if (tick % SNAPSHOT_EVERY === 0) result.snapshots.push(SPHERE_NAMES.reduce((a, sp) => a + (s.essencePool[sp] ?? 0), 0));
  }
  result.finalTiers = s.graph.getOutgoingEdges(ASC, 'thread').map(e => e.properties.tier as number);
  result.finalGross = computeEssenceIncomeBreakdown(s.graph, ASC, []).grossTotal;
  return result;
}

describe('THR-1747 divine economy ledger (1,080 ticks, no casts)', () => {
  it('Arm A — one thread, no ground: never unpaid, reaches tier 4', () => {
    const r = runArm({ threads: 1, source: false });
    expect(r.everUnpaidThread).toBe(false);
    expect(r.finalTiers).toEqual([4]);
    for (const v of r.snapshots) expect(v).toBeGreaterThan(0);
  });

  it('Arm B — two threads + one consecrated source: nothing unpaid, pool above zero, both tier 4', () => {
    const r = runArm({ threads: 2, source: true });
    expect(r.snapshots).toHaveLength(RUN_TICKS / SNAPSHOT_EVERY);
    for (const v of r.snapshots) expect(v).toBeGreaterThan(0);
    expect(r.everUnpaidThread).toBe(false);
    expect(r.everUnpaidSource).toBe(false);
    expect(r.finalTiers).toEqual([4, 4]);
  });

  it('Arm C — Arm B without the source (THR-2216 purse): two tier-4 threads stay paid on Foreign ground; Hostile ground drains faster', () => {
    const foreign = runArm({ threads: 2, source: false });
    expect(foreign.allTier4At).not.toBeNull();
    // 2026-12-08: a game holds three to six mortals, so each thread after the dearest
    // pays a quarter (`ADDITIONAL_THREAD_UPKEEP_SHARE`). Two Enthralled threads now
    // cost 0.625 a tick, which base and seat income covers without held ground.
    // Before, they cost 1.0 and one went unpaid near tick 600 (THR-2216, THR-1747).
    expect(foreign.unpaidAfterAllTier4).toBe(false);
    const hostileState = buildState({ threads: 2, source: false, hostileMortals: true });
    expect(dominionOf(hostileState.graph, ASC, 'agent.0').band).toBe('hostile');
    const hostile = runArm({ threads: 2, source: false, hostileMortals: true });
    // The band still matters: Hostile threads earn the god less than Foreign ones.
    // 2026-12-10: upkeep is now drawn from the fullest pool, so both arms hold their pools
    // near the cap and holdings cannot tell them apart; the income they earn still does.
    expect(hostile.finalGross).toBeLessThan(foreign.finalGross);
  });

  it('Arm D — two threads held at tier 3, no ground: pool above zero at every snapshot, nothing unpaid', () => {
    const r = runArm({ threads: 2, source: false, capAtTier3: true });
    expect(r.finalTiers).toEqual([3, 3]);
    expect(r.snapshots).toHaveLength(RUN_TICKS / SNAPSHOT_EVERY);
    for (const v of r.snapshots) expect(v).toBeGreaterThan(0);
    expect(r.everUnpaidThread).toBe(false);
  });
});
