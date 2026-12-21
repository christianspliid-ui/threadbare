/**
 * View-layer utility: compute per-sphere net essence income per tick.
 *
 * Pure function — reads graph state, no mutations. Mirrors the logic in
 * influence.ts (computeEssenceGeneration + processInfluenceMaintenance) but
 * returns a net income record without touching the pool.
 */

import { SPHERE_NAMES } from '../types';
import type { SphereName } from '../types';
import type { EssencePool, SphereAlignment, InfluenceTier } from '../types/influence';
import {
  BASE_ESSENCE_PER_TICK,
  ESSENCE_PER_PLACE_OF_POWER,
  ESSENCE_PER_SEAT,
  TIER_MAINTENANCE,
} from '../types/influence';
import { ASPECT_ESSENCE_PER_TICK } from '../data/aspect-content';
import { threadUpkeepCosts } from '../data/influence-content';
import type { WorldGraph } from './graph';
import type { ControlEffect } from '../types/controlEffect';
import { computeSourceIncome, readEssenceSource, upkeepChargedSources } from './essenceSources';
import { sourceUpkeepCosts } from '../data/essence-sources';
import { distributeBySpherePoints, getSpherePoints } from './spherePoints';
import { computeThreadYield } from './dominion';
import { spreadUpkeep, UPKEEP_FROM_FULLEST_POOL } from './upkeepSphere';

function emptyPool(): EssencePool {
  return Object.fromEntries(SPHERE_NAMES.map(s => [s, 0])) as EssencePool;
}

/**
 * Compute net per-sphere essence income per tick (gross generation minus maintenance).
 * Maintenance is charged against the primary sphere.
 */
export function computeEssenceIncome(
  graph: WorldGraph,
  ascendantId: string,
  controlEffects?: readonly ControlEffect[],
  pool?: Partial<EssencePool>,
): EssencePool {
  return computeEssenceIncomeBreakdown(graph, ascendantId, controlEffects, pool).net;
}

/**
 * THR-2148 (plan E2) — who pays the god's upkeep: threads whose tier carries a
 * maintenance charge, and the sources `upkeepChargedSources` charges. The same
 * walk {@link computeEssenceIncomeBreakdown} charges, so the row's words and the
 * charge cannot disagree (THR-1652). Pure; counts only, never an amount.
 */
export function upkeepPayers(graph: WorldGraph, ascendantId: string): { threads: number; sources: number } {
  let threads = 0;
  for (const edge of graph.getOutgoingEdges(ascendantId, 'thread')) {
    const tier = edge.properties.tier as InfluenceTier | undefined;
    if (tier !== undefined && (TIER_MAINTENANCE[tier] ?? 0) > 0) threads++;
  }
  return { threads, sources: upkeepChargedSources(graph, ascendantId).length };
}

/**
 * THR-1985 — the same ledger read, plus the god's total **gross** income per tick
 * (every sphere's share of the base, thread, seat, place and aspect income, plus
 * typed-source and control-effect income, before upkeep). The refill band reads a
 * sphere's net as a share of this total (`essenceRefillBand`).
 */
export function computeEssenceIncomeBreakdown(
  graph: WorldGraph,
  ascendantId: string,
  controlEffects?: readonly ControlEffect[],
  /** The god's pool now. Given, upkeep is read from the pools it will be drawn from (`upkeepSphere.ts`). */
  pool?: Partial<EssencePool>,
): { net: EssencePool; grossTotal: number; drawnPerTick?: Partial<EssencePool> } {
  const node = graph.getNode(ascendantId);
  if (!node) return { net: emptyPool(), grossTotal: 0 };

  const alignment = node.properties.sphereAlignment as SphereAlignment | undefined;
  if (!alignment) return { net: emptyPool(), grossTotal: 0 };

  // Gross generation
  let totalRate = BASE_ESSENCE_PER_TICK;
  const threadEdges = graph.getOutgoingEdges(ascendantId, 'thread');
  // THR-1748: thread yield by tier and band — the ledger's own helper (PC-6).
  totalRate += computeThreadYield(graph, ascendantId).total;

  // Home seat is a named higher-yield place of power — excluded from the
  // place-of-power loop and added once as ESSENCE_PER_SEAT (mirrors
  // computeEssenceGeneration in influence.ts, THR-502).
  const homeSeatLocationId = node.properties.homeSeatLocationId as string | undefined;
  const controlEdges = graph.getOutgoingEdges(ascendantId, 'controls');
  for (const edge of controlEdges) {
    if (edge.target === homeSeatLocationId) continue;
    const loc = graph.getNode(edge.target);
    if (!loc) continue;
    // Typed essence sources (THR-611) are counted in the source term below.
    if (readEssenceSource(loc.properties)?.sphereAffinity) continue;
    if (loc.properties.isPlaceOfPower) {
      totalRate += ESSENCE_PER_PLACE_OF_POWER;
    }
  }
  if (homeSeatLocationId && graph.getNode(homeSeatLocationId)) {
    totalRate += ESSENCE_PER_SEAT;
  }

  // Aspect conduit bonus (THR-479) — mirrors computeEssenceGeneration. Living
  // aspects only; mythic echoes no longer channel.
  const aspectEdges = graph.getOutgoingEdges(ascendantId, 'aspect_of');
  for (const edge of aspectEdges) {
    if (edge.properties.mythicEcho !== true) {
      totalRate += ASPECT_ESSENCE_PER_TICK;
    }
  }

  // THR-1749: the same split the ledger uses (influence.ts computeEssenceGeneration).
  const gross: EssencePool = distributeBySpherePoints(totalRate, getSpherePoints(node.properties));

  // Maintenance cost (deducted from primary sphere)
  // The same per-thread costs the maintenance phase charges, so readout and ledger agree.
  const threadCosts = threadUpkeepCosts(
    threadEdges.map(edge => (edge.properties.tier as InfluenceTier | undefined) ?? 0),
  );
  let totalMaintenance = threadCosts.reduce((sum, cost) => sum + cost, 0);
  // THR-1747: source upkeep, charged by phaseEssenceSources from the primary sphere
  // (the same upkeepChargedSources walk chargeSourceUpkeep uses — the home seat excluded) — so the
  // readout and the ledger agree (THR-1652 lesson). Assumes every source is paid; an
  // unpaid source is charged nothing, which the Covenants row says in words.
  const sourceCount = upkeepChargedSources(graph, ascendantId).length;
  const sourceCosts = sourceUpkeepCosts(sourceCount);
  totalMaintenance += sourceCosts.reduce((sum, cost) => sum + cost, 0);

  const net = { ...gross };
  // Sources are charged first (phaseEssenceSources), then threads (phaseInfluenceMaintenance).
  const drawn: Partial<EssencePool> = UPKEEP_FROM_FULLEST_POOL && pool
    ? spreadUpkeep(pool, alignment.primary, [
      ...sourceCosts, ...threadCosts,
    ])
    : (totalMaintenance > 0 ? { [alignment.primary]: totalMaintenance } : {});
  for (const [s, amount] of Object.entries(drawn)) {
    net[s as SphereName] = (net[s as SphereName] ?? 0) - (amount ?? 0);
  }
  let grossTotal = totalRate;

  // Typed essence-source income (THR-611) — per-sphere, tier/DR scaled. Mirrors
  // the term in computeEssenceGeneration; untyped sources stay on the legacy path.
  const sourceIncome = computeSourceIncome(graph, ascendantId);
  for (const [sphere, amount] of Object.entries(sourceIncome)) {
    const s = sphere as SphereName;
    if (amount && SPHERE_NAMES.includes(s)) {
      net[s] = (net[s] ?? 0) + amount;
      grossTotal += amount;
    }
  }

  // Control effect income (per-sphere, not distributed by alignment)
  if (controlEffects) {
    for (const effect of controlEffects) {
      if (!effect.active || !effect.perTickIncome) continue;
      for (const [sphere, income] of Object.entries(effect.perTickIncome)) {
        const s = sphere as SphereName;
        if (SPHERE_NAMES.includes(s)) {
          net[s] = (net[s] ?? 0) + (income as number);
          grossTotal += income as number;
        }
      }
    }
  }

  // THR-2061 — what upkeep draws from the primary each tick, after the essence
  // phase has clamped the pool to its cap: a pool held there reads full.
  return { net, grossTotal, drawnPerTick: UPKEEP_FROM_FULLEST_POOL && pool ? drawn : { [alignment.primary]: totalMaintenance } };
}
