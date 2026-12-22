/**
 * Essence Source engine logic (THR-611 — Divine Economy).
 *
 * Graph-reading derivations for the essence-source substrate: the typed
 * per-sphere income term, forward-migration of legacy places of power, and
 * per-tick tier recomputation. Pure over graph state except the explicit
 * in-place migrations / tier writes (documented below); no PRNG (NFP #3).
 *
 * Scope is deliberately O(controlled hosts): sources are "few and player-owned"
 * (plan §Performance), so every walk here iterates the ascendant's `controls`
 * edges, never all nodes.
 */

import type { SphereName } from '../types';
import type { EssenceSource } from '../types/essenceSource';
import type { WorldGraph } from './graph';
import { hexDistance } from './delivery';
import { resolveLocationToHex } from './encounterAwareness';
import { computeSanctitySustenance, type SanctitySustenance } from './essenceEconomyBridge';
import {
  BASE_SOURCE_INCOME,
  deriveSourceTier,
  sourceTierMultiplier,
  sourceDepthMultiplier,
  SANCTITY_DRAIN_PER_TICK_CONTESTED,
  sourceUpkeepAtRank,
} from '../data/essence-sources';
import { sourceIncomeMultiplier } from './dominion';
import { upkeepSphere } from './upkeepSphere';

/** Read the `essenceSource` bag from a node's properties (or undefined). */
export function readEssenceSource(
  properties: Record<string, unknown> | undefined,
): EssenceSource | undefined {
  const src = properties?.essenceSource;
  return src && typeof src === 'object' ? (src as EssenceSource) : undefined;
}

/**
 * Find latent (undiscovered) essence sources within `rangeHops` hexes of a
 * center hex. "Latent" = carries an `essenceSource` bag whose `discoveredBy` is
 * undefined (fog-consistent: hidden until a Find reveals it). Walks all location
 * nodes — acceptable because a Find is a rare, deliberate player action and
 * sources are few; not a per-tick path. Returns the matching host location ids.
 */
export function findLatentSourcesInRange(
  graph: WorldGraph,
  center: { col: number; row: number },
  rangeHops: number,
): string[] {
  const found: string[] = [];
  for (const loc of graph.getNodesByType('location')) {
    const src = readEssenceSource(loc.properties);
    if (!src || src.discoveredBy) continue; // not a source, or already discovered
    const hex = resolveLocationToHex(graph, loc.id);
    if (!hex) continue; // fail-soft: unplaceable host is skipped
    if (hexDistance(center, hex) <= rangeHops) found.push(loc.id);
  }
  return found;
}

/**
 * A **typed** source routes its income to its own `sphereAffinity` (not the
 * ascendant's alignment). Untyped sources (no `sphereAffinity` — e.g. a migrated,
 * unbuilt place of power) fall back to the legacy alignment-distributed path in
 * `computeEssenceGeneration`, which is what preserves existing income exactly.
 */
function isTypedSource(src: EssenceSource | undefined): src is EssenceSource & { sphereAffinity: SphereName } {
  return !!src && !!src.sphereAffinity;
}

interface TypedSourceEntry {
  sphere: SphereName;
  /** Base × tier multiplier, before diminishing returns. */
  preDrIncome: number;
  hostId: string;
}

/**
 * Compute typed per-sphere source income for an ascendant. Only **typed**
 * controlled sources contribute here; untyped (legacy / migrated-but-unbuilt)
 * places of power stay on the legacy alignment-distributed term. Diminishing
 * returns apply across portfolio depth within each sphere (richest first).
 *
 * Returns a sparse per-sphere map (spheres with no typed source are absent).
 */
export function computeSourceIncome(
  graph: WorldGraph,
  ascendantId: string,
): Partial<Record<SphereName, number>> {
  const income: Partial<Record<SphereName, number>> = {};
  for (const line of sourceIncomeLines(graph, ascendantId)) {
    income[line.sphere] = (income[line.sphere] ?? 0) + line.income;
  }
  return income;
}

/** What one typed source pays the god each tick, after tier, Dominion band and diminishing returns. */
export interface SourceIncomeLine {
  hostId: string;
  sphere: SphereName;
  /** Essence per tick this source pays (0 or more). */
  income: number;
}

/**
 * The typed-source income, one line per source: the walk {@link computeSourceIncome}
 * sums, so a screen that shows what each place pays cannot disagree with the ledger.
 * A source that pays nothing (desecrated, or on Hostile ground) has no line.
 */
export function sourceIncomeLines(graph: WorldGraph, ascendantId: string): SourceIncomeLine[] {
  const node = graph.getNode(ascendantId);
  if (!node) return [];

  const homeSeatLocationId = node.properties.homeSeatLocationId as string | undefined;

  // Collect typed sources grouped by sphere.
  const bySphere = new Map<SphereName, TypedSourceEntry[]>();
  for (const edge of graph.getOutgoingEdges(ascendantId, 'controls')) {
    if (edge.target === homeSeatLocationId) continue; // seat is a distinct income term
    const host = graph.getNode(edge.target);
    const src = readEssenceSource(host?.properties);
    if (!isTypedSource(src)) continue;

    const base = BASE_SOURCE_INCOME[src.kind] ?? 0;
    // THR-1748: × the Dominion band of the host place, before diminishing returns
    // (a Hostile host yields nothing; the seat's own term is not band-scaled).
    const preDrIncome = base * sourceTierMultiplier(src.tier) * sourceIncomeMultiplier(graph, ascendantId, edge.target);
    if (preDrIncome <= 0) continue; // desecrated / zero-yield sources contribute nothing

    const list = bySphere.get(src.sphereAffinity) ?? [];
    list.push({ sphere: src.sphereAffinity, preDrIncome, hostId: edge.target });
    bySphere.set(src.sphereAffinity, list);
  }

  // Apply diminishing returns per sphere, richest first.
  const lines: SourceIncomeLine[] = [];
  for (const [sphere, entries] of bySphere) {
    entries.sort((a, b) => b.preDrIncome - a.preDrIncome);
    entries.forEach((entry, rank) => {
      lines.push({ hostId: entry.hostId, sphere, income: entry.preDrIncome * sourceDepthMultiplier(rank) });
    });
  }
  return lines;
}

/**
 * Forward-migrate controlled legacy places of power into the source model
 * (in-place, idempotent). A controlled `isPlaceOfPower` location that lacks an
 * `essenceSource` bag gains a **dormant, untyped** `placeOfPower` source — which
 * keeps its income identical (it stays on the legacy alignment-distributed term
 * until built / consecrated). Returns the number migrated this call.
 */
export function migrateControlledPlacesOfPower(
  graph: WorldGraph,
  ascendantId: string,
  tick: number,
): number {
  const node = graph.getNode(ascendantId);
  if (!node) return 0;

  let migrated = 0;
  for (const edge of graph.getOutgoingEdges(ascendantId, 'controls')) {
    const host = graph.getNode(edge.target);
    if (!host) continue;
    if (host.properties.isPlaceOfPower !== true) continue;
    if (readEssenceSource(host.properties)) continue; // already migrated

    const source: EssenceSource = {
      kind: 'placeOfPower',
      sanctity: 0,
      tier: 'dormant',
      originTick: tick,
      // sphereAffinity intentionally undefined → untyped → legacy income preserved.
    };
    graph.updateNode(host.id, { properties: { ...host.properties, essenceSource: source } });
    migrated++;
  }
  return migrated;
}

/** Aggregate read of the god's essence-source holdings (THR-613 §4.2). */
export interface ControlledSourceCount {
  /** Every source the ascendant `controls`, whatever its tier. */
  total: number;
  /** Of those, the ones currently at the `flowering` tier. */
  flowering: number;
}

/**
 * Count the ascendant's controlled essence sources, split out by flowering tier
 * (THR-613 §4.2). A pure read — it never writes tiers; the per-tick recompute in
 * {@link recomputeControlledSourceTiers} owns that, and runs in `phaseEssenceSources`
 * earlier in the tick, so the tiers this reads are already fresh.
 *
 * Exists so the progression phase can detect the essence-source *milestone* without
 * reaching into the source model's internals or duplicating the `controls`-edge walk.
 * Fail-soft (NFP #4): missing ascendant / hosts without a source bag → not counted.
 */
export function countControlledSources(
  graph: WorldGraph,
  ascendantId: string,
): ControlledSourceCount {
  const node = graph.getNode(ascendantId);
  if (!node) return { total: 0, flowering: 0 };

  let total = 0;
  let flowering = 0;
  for (const edge of graph.getOutgoingEdges(ascendantId, 'controls')) {
    const host = graph.getNode(edge.target);
    const src = readEssenceSource(host?.properties);
    if (!host || !src) continue;
    total++;
    if (src.tier === 'flowering') flowering++;
  }
  return { total, flowering };
}

export interface SourceTierRecompute {
  sourceCount: number;
  tierChanges: number;
  contestedCount: number;
  /** Sources the land pushed upward this tick (essence bridge, THR-618). */
  econNurtured: number;
  /** Sources the land pulled downward this tick. */
  econWithered: number;
}

/**
 * Recompute the derived tier for every controlled source, apply the essence
 * bridge's economic sanctity drift (THR-618) and the contested-sanctity drain
 * (in-place). Returns aggregate counts for the phase trace.
 *
 * Order matters: the land's drift lands first, then the rival's drain — so a
 * contested source standing in a starving valley loses on both counts in the same
 * tick, which is the intended worst case.
 *
 * Fail-soft: a host with no source bag is skipped; a malformed sanctity resolves
 * to `dormant` via `deriveSourceTier`; the bridge returns zero drift for every
 * structural miss rather than throwing.
 */
export function recomputeControlledSourceTiers(
  graph: WorldGraph,
  ascendantId: string,
): SourceTierRecompute {
  const node = graph.getNode(ascendantId);
  if (!node) {
    return { sourceCount: 0, tierChanges: 0, contestedCount: 0, econNurtured: 0, econWithered: 0 };
  }

  let sourceCount = 0;
  let tierChanges = 0;
  let contestedCount = 0;
  let econNurtured = 0;
  let econWithered = 0;

  for (const edge of graph.getOutgoingEdges(ascendantId, 'controls')) {
    const host = graph.getNode(edge.target);
    const src = readEssenceSource(host?.properties);
    if (!host || !src) continue;
    sourceCount++;

    const contested = !!src.contestedBy;
    const desecrated = !!src.desecrated;
    if (contested) contestedCount++;

    let sanctity = Number.isFinite(src.sanctity) ? src.sanctity : 0;

    // The essence bridge: the land the source stands on nurtures or withers it.
    // A desecrated source is inert — the land's gift redirects with the income.
    // THR-1747: a source whose upkeep went unpaid last tick (`upkeepCurrent: false`,
    // written by `chargeSourceUpkeep` after this recompute) gets none of the land's
    // upward drift this tick — unpaid ground stalls, it never lapses. Withering still lands.
    if (!desecrated) {
      const { drift: rawDrift } = computeSanctitySustenance(graph, host.id, src);
      const drift = rawDrift > 0 && src.upkeepCurrent === false ? 0 : rawDrift;
      if (drift > 0) econNurtured++;
      else if (drift < 0) econWithered++;
      sanctity = Math.min(1, Math.max(0, sanctity + drift));
    }

    // Contested + undefended sources bleed sanctity toward desecration.
    if (contested && !desecrated) {
      sanctity = Math.max(0, sanctity - SANCTITY_DRAIN_PER_TICK_CONTESTED);
    }

    const nextTier = deriveSourceTier(sanctity, { contested, desecrated });
    if (nextTier !== src.tier || sanctity !== src.sanctity) {
      if (nextTier !== src.tier) tierChanges++;
      graph.updateNode(host.id, {
        properties: { ...host.properties, essenceSource: { ...src, sanctity, tier: nextTier } },
      });
    }
  }

  return { sourceCount, tierChanges, contestedCount, econNurtured, econWithered };
}

type HeldSource = { host: NonNullable<ReturnType<WorldGraph['getNode']>>; src: EssenceSource };

/**
 * The controlled sources the god holds as ground (THR-1747): every `controls` edge into
 * a host carrying a source bag, **except the home seat**. The seat is a distinct income
 * term (`ESSENCE_PER_SEAT`, paid whether or not it is consecrated) and
 * `computeSourceIncome` skips it. This is what the Covenants list shows.
 */
export function heldSources(graph: WorldGraph, ascendantId: string): HeldSource[] {
  const node = graph.getNode(ascendantId);
  if (!node) return [];
  const homeSeatLocationId = node.properties.homeSeatLocationId as string | undefined;
  const out: HeldSource[] = [];
  for (const edge of graph.getOutgoingEdges(ascendantId, 'controls')) {
    if (edge.target === homeSeatLocationId) continue;
    const host = graph.getNode(edge.target);
    const src = readEssenceSource(host?.properties);
    if (!host || !src) continue;
    out.push({ host, src });
  }
  return out;
}

/**
 * The held sources that owe upkeep (THR-1747): {@link heldSources} minus desecrated ones.
 * A desecrated source pays nothing (`sourceTierMultiplier` 0) and has no Release, so
 * charging it would be a pure drain the player cannot shed. The one walk the charge and
 * the income readout share, so the two agree.
 */
export function upkeepChargedSources(graph: WorldGraph, ascendantId: string): HeldSource[] {
  return heldSources(graph, ascendantId).filter(({ src }) => !src.desecrated);
}

/** Result of {@link chargeSourceUpkeep} (THR-1747). */
export interface SourceUpkeepCharge {
  /** Controlled sources considered this tick. */
  sources: number;
  paid: number;
  unpaid: number;
  /** Essence taken from the primary sphere. */
  charged: number;
  /** Hosts that went paid → unpaid this tick. */
  lapsedIds: string[];
  /** Hosts that went unpaid → paid this tick. */
  restoredIds: string[];
}

/**
 * Charge each controlled source's upkeep, `sourceUpkeepAtRank` (each further place costs more), from the god's
 * primary sphere (THR-1747 — the constant was declared with no consumer, so holding
 * ground was free and never a choice). Sources are charged in `controls`-edge graph
 * order; one the pool cannot cover is charged nothing and marked `upkeepCurrent: false`
 * (it stalls — no upward drift next tick — but is never lapsed, and its income, tier
 * and control are untouched: the thread rule's analogue). Mutates `pool` in place and
 * writes `upkeepCurrent` onto each source bag whose state changed.
 *
 * Walks the same hosts {@link countControlledSources} counts, so the income readout
 * (`computeEssenceIncome`) can subtract the same per-place costs and agree
 * with the ledger. Fail-soft: no ascendant / primary / pool → zeros, nothing charged.
 */
export function chargeSourceUpkeep(
  graph: WorldGraph,
  ascendantId: string,
  primary: SphereName | undefined,
  pool: Partial<Record<SphereName, number>> | undefined,
): SourceUpkeepCharge {
  const out: SourceUpkeepCharge = {
    sources: 0, paid: 0, unpaid: 0, charged: 0, lapsedIds: [], restoredIds: [],
  };
  if (!graph.getNode(ascendantId) || !primary || !pool) return out;

  for (const { host, src } of upkeepChargedSources(graph, ascendantId)) {
    out.sources++;

    const wasCurrent = src.upkeepCurrent !== false;
    // Dashboards 2026-12-10 — drawn from the fullest pool, not always the first sphere.
    const payFrom = upkeepSphere(pool, primary);
    const available = pool[payFrom] ?? 0;
    // Each further place costs more (`SOURCE_UPKEEP_RISE_PER_PLACE`, 2026-12-21).
    const cost = sourceUpkeepAtRank(out.sources - 1);
    const canPay = available >= cost;
    if (canPay) {
      pool[payFrom] = available - cost;
      out.charged += cost;
      out.paid++;
      if (!wasCurrent) out.restoredIds.push(host.id);
    } else {
      out.unpaid++;
      if (wasCurrent) out.lapsedIds.push(host.id);
    }
    if (canPay !== wasCurrent || src.upkeepCurrent === undefined) {
      graph.updateNode(host.id, {
        properties: { ...host.properties, essenceSource: { ...src, upkeepCurrent: canPay } },
      });
    }
  }
  return out;
}

/** One location's speaking sustenance source — what the Livelihood clause renders (THR-840). */
export interface LocationSustenanceVoice {
  /** Node carrying the source: the location itself, or one of its sublocations. */
  hostId: string;
  /** The source's sphere — selects the prose table. */
  sphere: SphereName;
  /** The engine's own verdict for this source, this tick. Never carries a `reason`. */
  sustenance: SanctitySustenance;
  /** True when the speaking source stands on a sublocation rather than the location itself. */
  borrowed: boolean;
}

/**
 * Guarded read of one host's sustenance, or `undefined` when it has nothing to say.
 *
 * Three guards the engine's own `computeSanctitySustenance` deliberately does not
 * apply, because they are about what the *player* may be told rather than what the
 * land is doing: an undiscovered source stays silent (fog-consistent), a desecrated
 * one is the `SourceDrainLine`'s sentence and not this one, and an untyped one has
 * no sphere to speak in. Everything else defers to the engine — including `reason`,
 * which is what keeps the clause from ever claiming a bargain the drift is not making
 * (`ceiling` included: at the nurture ceiling the land has stopped giving, so the
 * line says nothing rather than describing a generosity that is no longer flowing).
 */
function readSustenanceVoice(
  graph: WorldGraph,
  hostId: string,
  economicLocationId: string,
  borrowed: boolean,
): LocationSustenanceVoice | undefined {
  const src = readEssenceSource(graph.getNode(hostId)?.properties);
  if (!src?.discoveredBy || !src.sphereAffinity || src.desecrated) return undefined;
  // A faithful town's faith rides its staples, not its sphere's goods: the place page's
  // faith line speaks for it, and a sphere sentence here would blame the wrong larder.
  if (src.kind === 'faithfulCommunity') return undefined;

  const sustenance = computeSanctitySustenance(graph, hostId, src);
  if (sustenance.reason) return undefined;
  // The clause belongs to the larder it is actually drawn from. A host that resolves
  // somewhere else is somebody else's sentence.
  if (sustenance.economicHostId !== economicLocationId) return undefined;

  return { hostId, sphere: src.sphereAffinity, sustenance, borrowed };
}

/**
 * Choose the single source whose sustenance sentence a location speaks (THR-840).
 *
 * Every source here — the location's own and every sublocation-borne one — eats from
 * the *same larder*, because `resolveEconomicHost` walks a sublocation up to its
 * parent's resource bag. They are not independent bargains; they are one bargain read
 * through different spheres, which is why the line stays one sentence rather than
 * becoming a list.
 *
 * The composition rule, authored rather than incidental:
 *
 *   1. **The place's own holy ground speaks first.** A location that carries a source
 *      is describing its own sanctity, and that is its sentence by right — so this
 *      never changes a line that already rendered (NFP #6, strictly additive).
 *   2. **Otherwise the loudest borrowed source speaks for it.** A shrine standing in
 *      the courtyard draws on the town's larder without owning the town's voice; it
 *      gets the sentence only when the place itself has no holy ground. Among several,
 *      the largest `|affinityScore|` wins — whichever direction it pulls — because the
 *      clause exists to make the drift visible and the loudest drift is the one worth
 *      seeing.
 *   3. **Ties break on host id, ascending.** Determinism over presentation: the same
 *      world must render the same sentence every tick (NFP #3).
 *
 * Pure over graph state — no mutation, no PRNG, no traces. `sublocationIds` is the
 * caller's already fog-filtered list, so an unseen sublocation cannot speak.
 */
export function selectLocationSustenanceVoice(
  graph: WorldGraph,
  locationId: string,
  sublocationIds: readonly string[] = [],
): LocationSustenanceVoice | undefined {
  const own = readSustenanceVoice(graph, locationId, locationId, false);
  if (own) return own;

  let loudest: LocationSustenanceVoice | undefined;
  for (const hostId of [...sublocationIds].sort()) {
    const candidate = readSustenanceVoice(graph, hostId, locationId, true);
    if (!candidate) continue;
    if (
      !loudest ||
      Math.abs(candidate.sustenance.affinityScore) > Math.abs(loudest.sustenance.affinityScore)
    ) {
      loudest = candidate;
    }
  }
  return loudest;
}
