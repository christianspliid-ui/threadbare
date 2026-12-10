/**
 * Essence refill band — how fast a pool refills, as a word (THR-1985, plan E1/E2).
 *
 * Pure view. A sphere's band is its **net** income as a **share** of the god's
 * total **gross** income, never an absolute rate: the Seat and thread yield raise
 * the total, and an absolute band would re-word every row when they arrive. The
 * split is proportional (`distributeBySpherePoints`), so a sphere's share depends
 * only on the pour — except the deepest sphere, which pays the upkeep.
 */

import { SPHERE_NAMES } from '../../types';
import type { SphereName } from '../../types';
import type { ControlEffect } from '../../types/controlEffect';
import type { WorldGraph } from '../graph';
import { computeEssenceIncomeBreakdown } from '../essenceIncome';
import { getUpkeepStatus } from '../ascendantPrimitives';
import { BASE_ESSENCE_PER_TICK } from '../../types/influence';
import { deriveAlignmentFromPoints, distributeBySpherePoints, type SpherePoints } from '../spherePoints';
import {
  ESSENCE_REFILL_FAST_SHARE,
  ESSENCE_REFILL_STEADY_SHARE,
  type EssenceRefillBand,
} from '../../data/essence-refill-content';

export type { EssenceRefillBand } from '../../data/essence-refill-content';

/**
 * One sphere's net income as a share of the god's total gross income → its band.
 * `grossTotalPerTick ≤ 0` (or a non-finite input) → `null`: no band, the row
 * shows none (fail-soft, NFP #4).
 */
export function essenceRefillBand(netPerTick: number, grossTotalPerTick: number): EssenceRefillBand | null {
  if (!Number.isFinite(netPerTick) || !Number.isFinite(grossTotalPerTick) || grossTotalPerTick <= 0) return null;
  const share = netPerTick / grossTotalPerTick;
  if (share >= ESSENCE_REFILL_FAST_SHARE) return 'fast';
  if (share >= ESSENCE_REFILL_STEADY_SHARE) return 'steady';
  if (share > 0) return 'slow';
  return 'drains';
}

export interface EssenceRefillSphere {
  netPerTick: number;
  share: number;
  band: EssenceRefillBand;
  /**
   * THR-2061 — what upkeep and sustained controls take from this pool each tick
   * after the essence phase clamps it to its cap. A pool refilled to the cap
   * every tick settles this far below it, and still reads full. Absent ⇒ 0.
   */
  drawnPerTick?: number;
}

export interface EssenceRefillReading {
  grossTotalPerTick: number;
  spheres: Partial<Record<SphereName, EssenceRefillSphere>>;
}

/**
 * Every sphere's refill band for the god, read from the essence ledger's own
 * mirror (`computeEssenceIncomeBreakdown`). A throw inside the ledger read
 * returns an empty reading — rows then show no refill word (today's row).
 */
export function readEssenceRefill(
  graph: WorldGraph,
  ascendantId: string,
  controlEffects?: readonly ControlEffect[],
  pool?: Partial<Record<SphereName, number>>,
): EssenceRefillReading {
  try {
    const { net: ledgerNet, grossTotal, drawnPerTick } = computeEssenceIncomeBreakdown(graph, ascendantId, controlEffects, pool as never);
    const drawn: Partial<Record<SphereName, number>> = { ...drawnPerTick };
    // A sustained control's per-tick cost is charged from the pool by
    // phaseControlEffects (Step 3b) but is not part of the income mirror; the
    // band nets it out so a pool a control is draining reads "Drains". A cost a
    // sustaining relic waives is not charged, so it is not netted here either.
    const net = { ...ledgerNet };
    for (const effect of controlEffects ?? []) {
      if (!effect.active || getUpkeepStatus(effect, graph) !== 'no_relic') continue;
      for (const [sphere, cost] of Object.entries(effect.perTickCost)) {
        const s = sphere as SphereName;
        if (typeof cost === 'number' && cost > 0 && s in net) {
          net[s] -= cost;
          drawn[s] = (drawn[s] ?? 0) + cost;
        }
      }
    }
    const spheres: Partial<Record<SphereName, EssenceRefillSphere>> = {};
    for (const sphere of SPHERE_NAMES) {
      const netPerTick = net[sphere] ?? 0;
      const band = essenceRefillBand(netPerTick, grossTotal);
      const drawnHere = drawn[sphere] ?? 0;
      if (band) {
        spheres[sphere] = {
          netPerTick, share: netPerTick / grossTotal, band,
          ...(drawnHere > 0 && Number.isFinite(drawnHere) ? { drawnPerTick: drawnHere } : {}),
        };
      }
    }
    return { grossTotalPerTick: grossTotal, spheres };
  } catch {
    return { grossTotalPerTick: 0, spheres: {} };
  }
}

export type EssenceDirection = 'rising' | 'steady' | 'ebbing';

/** Float slack when comparing a pool to its full mark. */
const ESSENCE_FULL_EPSILON = 1e-6;

/**
 * THR-2061 (plan E3) — which way the pool is moving **now**, read from the same
 * refill band as the row's word, so the arrow and the word cannot disagree.
 * `drains` → ebbing; any other band below its full mark → rising; a full pool,
 * or no band at all (fail-soft) → steady. The two-window movement history no
 * longer drives the arrow: it stays in the hover's "fed by / drawn by".
 *
 * The full mark is `cap − drawnPerTick`: the essence phase clamps the pool to
 * the cap, then upkeep (and a sustained control) takes its share in the same
 * tick, so a pool that is refilled to the cap every tick is read between ticks
 * that far below it — full, not rising.
 */
export function essenceDirection(
  refill: { band: EssenceRefillBand; drawnPerTick?: number } | undefined,
  level: number,
  cap: number,
): EssenceDirection {
  if (!refill) return 'steady';
  if (refill.band === 'drains') return 'ebbing';
  if (!Number.isFinite(level) || !Number.isFinite(cap)) return 'steady';
  const drawn = Number.isFinite(refill.drawnPerTick) ? Math.max(0, refill.drawnPerTick ?? 0) : 0;
  return level < cap - drawn - ESSENCE_FULL_EPSILON ? 'rising' : 'steady';
}

export interface PourRefillPreview {
  /** Each sphere's band for this pour, from the base income alone. */
  bands: Record<SphereName, EssenceRefillBand>;
  /** The deepest sphere — the one that will pay upkeep — or null while the pour names fewer than two. */
  deepest: SphereName | null;
}

/**
 * THR-1985 (plan E2) — the pour screen's live preview. Splits the base income by
 * the points poured so far and bands each sphere's share. Because bands are
 * shares, the word matches the row the player reads after the bond for every
 * sphere but the deepest (which pays upkeep) and any a source feeds directly.
 */
export function previewPourRefill(points: SpherePoints): PourRefillPreview {
  const income = distributeBySpherePoints(BASE_ESSENCE_PER_TICK, points);
  const bands = {} as Record<SphereName, EssenceRefillBand>;
  for (const sphere of SPHERE_NAMES) {
    bands[sphere] = essenceRefillBand(income[sphere], BASE_ESSENCE_PER_TICK) ?? 'slow';
  }
  return { bands, deepest: deriveAlignmentFromPoints(points)?.primary ?? null };
}
