/**
 * Ascendant Expression Cards — resolution helpers (THR-508).
 *
 * Generic divine verbs the player-god unlocks early via Ascendant Beats. The
 * verb is universal; the magic it produces is flavored by the ascendant's
 * primary domain + sphere (two-domain lock, THR-503).
 *
 * This module ships `imbue` — the one card from the §4.4 toolkit that composes
 * the already-shipped THR-509 primitives (`pickSphereFlavoredEffect`) and the
 * existing effect-walker (`collectAttachmentEffects` reads `properties.effects`
 * off possessed artifacts) end-to-end, with no new consumer subsystem.
 *
 * `consecrate` / `bestow` / `anoint` are split into their own issues — each
 * needs genuinely-new consumer wiring (location-sustained spawn bridge / agent
 * casting / a `chosen`-status power consumer) that nothing currently provides.
 *
 * Design doc: Docs/plans/2026-06-26-ascendant-beats-divine-cadence.md §4.4
 *
 * NFP compliance:
 *   #1 Tunability: magnitudes live in src/data/ascendant-expression-constants.ts
 *      and the THR-509 SPHERE_EFFECT_TABLE.
 *   #2 Inspectability: emits a structured `ascendant_expression` trace.
 *   #3 Determinism: the only randomness is `pickSphereFlavoredEffect`, fed an
 *      injected seeded PRNG by the caller.
 *   #4 Fail-soft: unknown ascendant / artifact / sphere → no-op + warn, never throw.
 */

import type { WorldGraph } from './graph';
import type { GameState } from '../types/gameState';
import { markImbued } from './anchors';
import type { GraphNode } from '../types/graph';
import type { PendingEncounterSeed, HiddenMark } from '../types/unifiedAction';
import type { SphereName } from '../types/index';
import type { ReachDomain } from '../types/traits';
import type { AttachmentEffect } from '../types/effects';
import type { AscendantProperties } from '../types/influence';
import { pickSphereFlavoredEffect, applyChosenStatusGrant, isArtifactNode } from './ascendantPrimitives';
import type { ChosenPower } from './ascendantPrimitives';
import { resolveLocationToHex } from './encounterAwareness';
import { getAgentsAtLocation } from './graphQueries';
import {
  BESTOW_REACH_BONUS,
  BESTOW_QUINTESSENCE_REGEN,
  BESTOW_MIN_AWARENESS,
  TRAP_SPRUNG_TEMPLATE_ID,
  TRAP_SEED_PRIORITY,
  TRAP_SEED_DELAY_TICKS,
  CURSE_MARK_SEVERITY,
  CURSE_MARK_REVEAL_FAMILIES,
} from '../data/ascendant-expression-constants';
import { emitTrace } from './traceBuffer';
import { accelerateDoomClock } from './doomClock';
import { writeAgentDetection, type DetectionCrossingRecorder } from './agentDetection';
import { grantSpell, isDarkSpell, pickDivineSpell, pickTraditionSpell } from './spellGrant';
import {
  SPELL_GRANT_ENABLED_DIVINE,
  DIVINE_TEACH_MAX_TIER,
  DIVINE_TEACH_DARK_DOOM,
  DIVINE_TEACH_DARK_DETECTION,
} from '../data/spell-grant-constants';

/**
 * Thread `awareness` tiers in ascending order (the thread-edge field
 * `awareness?: 'unaware' | 'intuition' | 'faith' | 'communion'`). A missing
 * value is treated as `unaware` (rank 0).
 */
const AWARENESS_ORDER = ['unaware', 'intuition', 'faith', 'communion'] as const;
type AwarenessTier = (typeof AWARENESS_ORDER)[number];

function awarenessRank(tier: string | undefined): number {
  const i = AWARENESS_ORDER.indexOf(tier as AwarenessTier);
  return i < 0 ? 0 : i;
}

/** Trace category for expression-card resolution. Registered in TRACE_CATEGORIES. */
export const ASCENDANT_EXPRESSION_TRACE_CATEGORY = 'ascendant_expression' as const;

/**
 * Read the ascendant's primary sphere from its persisted sphere alignment.
 * Fail-soft: returns undefined when the node is missing or carries no alignment.
 */
export function getAscendantPrimarySphere(
  graph: WorldGraph,
  ascendantId: string,
): SphereName | undefined {
  const node = graph.getNode(ascendantId);
  const props = node?.properties as Partial<AscendantProperties> | undefined;
  return props?.sphereAlignment?.primary;
}

export interface ImbueItemResult {
  readonly success: boolean;
  /** The sphere-flavored effect appended to the artifact (null on no-op). */
  readonly effect: AttachmentEffect | null;
  /** Why the action no-opped, when it did. */
  readonly failSoft?: 'missing_artifact' | 'not_artifact' | 'missing_sphere' | 'no_effect_for_sphere';
}

/**
 * Imbue an artifact with a sphere-flavored power.
 *
 * Reads the ascendant's primary sphere, picks a sphere-flavored effect via the
 * THR-509 `pickSphereFlavoredEffect` primitive, and appends it to the target
 * artifact node's `effects` array. The effect is read by `collectAttachmentEffects`
 * for whichever agent holds the artifact (`possesses` edge), so the imbued power
 * actually applies — no new consumer needed.
 *
 * @param graph        World graph (mutated in place).
 * @param ascendantId  The player-god firing the verb (sphere source).
 * @param artifactId   Target artifact node.
 * @param rng          Injected seeded PRNG (`() => number` in [0,1)) for the pick.
 * @param tick         Current tick (for the trace).
 */
export function applyImbueItem(
  graph: WorldGraph,
  ascendantId: string,
  artifactId: string,
  rng: () => number,
  tick: number,
): ImbueItemResult {
  const artifact = graph.getNode(artifactId);
  if (!artifact) {
    emitNoOp(ascendantId, artifactId, 'missing_artifact', tick);
    return { success: false, effect: null, failSoft: 'missing_artifact' };
  }
  if (!isArtifactNode(artifact)) {
    emitNoOp(ascendantId, artifactId, 'not_artifact', tick);
    return { success: false, effect: null, failSoft: 'not_artifact' };
  }

  const sphere = getAscendantPrimarySphere(graph, ascendantId);
  if (!sphere) {
    emitNoOp(ascendantId, artifactId, 'missing_sphere', tick);
    return { success: false, effect: null, failSoft: 'missing_sphere' };
  }

  const effect = pickSphereFlavoredEffect(sphere, rng, tick);
  if (!effect) {
    emitNoOp(ascendantId, artifactId, 'no_effect_for_sphere', tick);
    return { success: false, effect: null, failSoft: 'no_effect_for_sphere' };
  }

  const existing = (artifact.properties.effects as AttachmentEffect[] | undefined) ?? [];
  graph.updateNode(artifactId, {
    properties: { ...artifact.properties, effects: [...existing, effect] },
  });
  // From now it sees and reaches for the god wherever it is carried (`anchors.ts`).
  markImbued(graph, ascendantId, artifactId, tick);

  emitTrace({
    tick,
    category: ASCENDANT_EXPRESSION_TRACE_CATEGORY,
    type: 'imbue_item',
    summary: `imbue: ${artifact.name ?? artifactId} gains ${sphere}-flavored power (${describeEffect(effect)})`,
    ascendantId,
    artifactId,
    sphere,
    effect,
  } as never);

  return { success: true, effect };
}

function describeEffect(effect: AttachmentEffect): string {
  if (effect.type === 'passive' && 'reach' in effect) {
    return `+${(effect as { value: number }).value} ${(effect as { reach: string }).reach}`;
  }
  return effect.type;
}

function emitNoOp(
  ascendantId: string,
  artifactId: string,
  reason: NonNullable<ImbueItemResult['failSoft']>,
  tick: number,
): void {
  emitTrace({
    tick,
    category: ASCENDANT_EXPRESSION_TRACE_CATEGORY,
    type: 'imbue_item',
    summary: `imbue no-op: ${reason} (artifact ${artifactId})`,
    ascendantId,
    artifactId,
    failSoft: reason,
  } as never);
}

// ═══════════════════════════════════════════════════════════════════════════
// THR-512: Bestow Power
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Read the ascendant's primary reach (domain) — the highest-affinity entry in
 * the persisted `domainAffinities` (THR-503). Fail-soft: returns undefined when
 * the node is missing or carries no affinities. Ties resolve to the first reach
 * encountered (deterministic over a stable affinities object).
 */
export function getAscendantPrimaryReach(
  graph: WorldGraph,
  ascendantId: string,
): ReachDomain | undefined {
  const node = graph.getNode(ascendantId);
  const props = node?.properties as Partial<AscendantProperties> | undefined;
  const affinities = props?.domainAffinities;
  if (!affinities) return undefined;
  let best: ReachDomain | undefined;
  let bestVal = -Infinity;
  for (const [reach, val] of Object.entries(affinities)) {
    if (typeof val === 'number' && val > bestVal) {
      bestVal = val;
      best = reach as ReachDomain;
    }
  }
  return best;
}

export interface BestowPowerResult {
  readonly success: boolean;
  /** Id of the created "divine gift" artifact (null on no-op). */
  readonly artifactId: string | null;
  /** The effects placed on the gift (empty on no-op). */
  readonly effects: readonly AttachmentEffect[];
  /** Why the action no-opped, when it did. */
  readonly failSoft?:
    | 'missing_agent'
    | 'not_agent'
    | 'no_thread'
    | 'insufficient_awareness'
    | 'missing_reach';
}

/**
 * Bestow divine power on a threaded agent.
 *
 * Resolution path (option (a), plan §4.4 — "cheapest, keeps it wired"): mint a
 * "divine gift" artifact carrying two `AttachmentEffect`s and bind it to the
 * agent with a `possesses` edge. Both effects are read by systems that already
 * ship, so the bestowed power genuinely applies — no new consumer subsystem:
 *   1. a `passive` reach bonus in the ascendant's primary domain — summed by
 *      `collectAttachmentEffects` / `effectResolver` into the holder's reach
 *      modifiers;
 *   2. a per-tick `resource_manipulate` quintessence restore — applied each tick
 *      by `tickResourceManipulate` (effectTick.ts), clamped to `quintessenceMax`.
 *
 * Gated at resolution against the thread edge's `awareness`: the mortal must
 * perceive the connection at least as `BESTOW_MIN_AWARENESS` (faith). Fail-soft:
 * a missing agent / thread / reach, or insufficient awareness, no-ops + warns,
 * never throws.
 *
 * @param graph        World graph (mutated in place).
 * @param ascendantId  The player-god firing the verb (reach + thread source).
 * @param agentId      Target threaded agent node.
 * @param tick         Current tick (artifact id + trace).
 */
export function applyBestowPower(
  graph: WorldGraph,
  ascendantId: string,
  agentId: string,
  tick: number,
): BestowPowerResult {
  const agent = graph.getNode(agentId);
  if (!agent) {
    emitBestowNoOp(ascendantId, agentId, 'missing_agent', tick);
    return { success: false, artifactId: null, effects: [], failSoft: 'missing_agent' };
  }
  if (agent.type !== 'actor') {
    emitBestowNoOp(ascendantId, agentId, 'not_agent', tick);
    return { success: false, artifactId: null, effects: [], failSoft: 'not_agent' };
  }

  // Awareness lives on the thread edge (ascendant → mortal), not a node property.
  const threadEdge = graph
    .getOutgoingEdges(ascendantId, 'thread')
    .find((e) => e.target === agentId);
  if (!threadEdge) {
    emitBestowNoOp(ascendantId, agentId, 'no_thread', tick);
    return { success: false, artifactId: null, effects: [], failSoft: 'no_thread' };
  }
  const awareness = threadEdge.properties.awareness as string | undefined;
  if (awarenessRank(awareness) < awarenessRank(BESTOW_MIN_AWARENESS)) {
    emitBestowNoOp(ascendantId, agentId, 'insufficient_awareness', tick);
    return { success: false, artifactId: null, effects: [], failSoft: 'insufficient_awareness' };
  }

  const reach = getAscendantPrimaryReach(graph, ascendantId);
  if (!reach) {
    emitBestowNoOp(ascendantId, agentId, 'missing_reach', tick);
    return { success: false, artifactId: null, effects: [], failSoft: 'missing_reach' };
  }

  const effects: AttachmentEffect[] = [
    { type: 'passive', reach, value: BESTOW_REACH_BONUS },
    {
      type: 'resource_manipulate',
      resource: 'quintessence',
      target: 'self',
      amount: BESTOW_QUINTESSENCE_REGEN,
      mode: 'per_tick',
    },
  ];

  const artifactId = `bestow_${ascendantId}_${agentId}_${tick}`;
  graph.addNode({
    id: artifactId,
    type: 'artifact',
    name: 'Divine Gift',
    properties: {
      attachmentCategory: 'possession',
      effects,
      source: 'bestow_power',
      bestowedBy: ascendantId,
      acquiredTick: tick,
    },
  });
  graph.addEdge({
    id: `${artifactId}_edge`,
    source: agentId,
    target: artifactId,
    type: 'possesses',
    properties: { modifiers: {}, tags: ['divine_gift'] },
  });

  emitTrace({
    tick,
    category: ASCENDANT_EXPRESSION_TRACE_CATEGORY,
    type: 'bestow_power',
    summary: `bestow: ${agent.name ?? agentId} receives a divine gift (+${BESTOW_REACH_BONUS} ${reach}, +${BESTOW_QUINTESSENCE_REGEN}/tick quintessence)`,
    ascendantId,
    agentId,
    artifactId,
    reach,
  } as never);

  return { success: true, artifactId, effects };
}

function emitBestowNoOp(
  ascendantId: string,
  agentId: string,
  reason: NonNullable<BestowPowerResult['failSoft']>,
  tick: number,
): void {
  emitTrace({
    tick,
    category: ASCENDANT_EXPRESSION_TRACE_CATEGORY,
    type: 'bestow_power',
    summary: `bestow no-op: ${reason} (agent ${agentId})`,
    ascendantId,
    agentId,
    failSoft: reason,
  } as never);
}

// ═══════════════════════════════════════════════════════════════════════════
// THR-1672: Teach a Spell — acquisition channel 1, the divine grant
// ═══════════════════════════════════════════════════════════════════════════

/** The state a teaching reads and writes: the graph, and the god's two prices. */
export type TeachSpellSink = Pick<GameState, 'graph' | 'regionalDetectionPressure'>
  & Partial<Pick<GameState, 'doomClock' | 'seed' | 'pendingEncounterSeeds'>>;

export interface TeachSpellOptions {
  /** Debug lever: skip the switch and the thread/awareness gates (the `applySpellStamp` pattern). */
  readonly bypassGates?: boolean;
  /**
   * Whether the thread/awareness gate applies (default true). The `spell_grant` nudge
   * path passes false: the card was already played on this mortal's own scene.
   */
  readonly requireThread?: boolean;
  /** Teach this spell rather than picking one (debug). */
  readonly spellId?: string;
  /** `'god'` (default): the god's spheres, then the mortal's tradition. `'tradition'`: the tradition only. */
  readonly selector?: 'god' | 'tradition';
  readonly maxTier?: number;
  /** The detection crossing recorder (traces + the rival strike); see `agentDetection.ts`. */
  readonly recordCrossings?: DetectionCrossingRecorder;
}

export interface TeachSpellResult {
  readonly success: boolean;
  readonly spellId?: string;
  readonly spellName?: string;
  /** A transgression — the god paid doom and detection for it. */
  readonly dark?: boolean;
  /** Carried at once (false when the slots were full: known, not carried). */
  readonly wielded?: boolean;
  readonly failSoft?:
    | 'disabled'
    | 'missing_agent'
    | 'not_agent'
    | 'no_thread'
    | 'insufficient_awareness'
    | 'empty_pool'
    | 'grant_refused';
}

/**
 * A god teaches a threaded mortal a spell (THR-1672, Lane decisions 2–4).
 *
 * Gated exactly as Bestow Power is: a `thread` edge from the god with awareness at
 * least `BESTOW_MIN_AWARENESS`. The spell comes from `pickDivineSpell` (the god's own
 * spheres, then the mortal's tradition; never elder magic) and is written through the
 * one grant seam with `source: 'divine'` and `grantedBy`, so the sheet can say who.
 *
 * Teaching a transgression costs the god (Lane decision 4): doom
 * (`DIVINE_TEACH_DARK_DOOM`) and detection in the mortal's region
 * (`DIVINE_TEACH_DARK_DETECTION`), written in place on `sink`. Gentler magic costs
 * only the card's essence. Never throws.
 */
export function applyTeachSpell(
  sink: TeachSpellSink,
  ascendantId: string,
  agentId: string,
  tick: number,
  opts: TeachSpellOptions = {},
): TeachSpellResult {
  const skip = (failSoft: NonNullable<TeachSpellResult['failSoft']>, reason: 'empty_pool' | 'already_known' | 'disabled' | 'gate'): TeachSpellResult => {
    traceTeach({
      category: 'spell.grant_skipped', tick, agentId, source: 'divine', reason,
      summary: `teach a spell no-op: ${failSoft} (agent ${agentId})`,
    });
    return { success: false, failSoft };
  };
  try {
    const graph = sink.graph;
    if (!opts.bypassGates && !SPELL_GRANT_ENABLED_DIVINE) return skip('disabled', 'disabled');
    const agent = graph.getNode(agentId);
    if (!agent) return skip('missing_agent', 'gate');
    if (agent.type !== 'actor') return skip('not_agent', 'gate');
    if (!opts.bypassGates && opts.requireThread !== false) {
      const threadEdge = graph.getOutgoingEdges(ascendantId, 'thread').find((e) => e.target === agentId);
      if (!threadEdge) return skip('no_thread', 'gate');
      if (awarenessRank(threadEdge.properties.awareness as string | undefined) < awarenessRank(BESTOW_MIN_AWARENESS)) {
        return skip('insufficient_awareness', 'gate');
      }
    }

    const worldSeed = Number(sink.seed ?? 0);
    const maxTier = opts.maxTier ?? DIVINE_TEACH_MAX_TIER;
    const pick = opts.spellId
      ? { spellId: opts.spellId, dark: isDarkSpell(graph, opts.spellId) }
      : opts.selector === 'tradition'
        ? pickTraditionSpell(graph, agentId, worldSeed, maxTier)
        : pickDivineSpell(graph, ascendantId, agentId, worldSeed, maxTier);
    if (!pick) return skip('empty_pool', 'empty_pool');

    const granted = grantSpell(graph, agentId, pick.spellId, { source: 'divine', tick, grantedBy: ascendantId });
    if (!granted.granted || !granted.spellId) {
      return skip('grant_refused', granted.refused === 'already_known' ? 'already_known' : 'gate');
    }
    const dark = isDarkSpell(graph, granted.spellId);
    if (dark) priceDarkTeaching(sink, ascendantId, agentId, granted.spellId, tick, opts.recordCrossings);
    return { success: true, spellId: granted.spellId, spellName: granted.spellName, dark, wielded: granted.wielded };
  } catch {
    return { success: false, failSoft: 'grant_refused' };
  }
}

/** Words for a teaching card that cannot teach this mortal (Law 13: a reason, never a number). */
export const TEACH_SPELL_NOT_THREADED_REASON = 'They do not yet hold your connection deeply enough';
export const TEACH_SPELL_DISABLED_REASON = 'You cannot teach a spell now';

/**
 * What the Teach a Spell card would do on this target now, for its drawer line
 * (THR-1672 § UI): the spell it would teach, or why it cannot — the same gates
 * `applyTeachSpell` applies, so the card is never castable for a no-op that still
 * charges its essence. `null` when there is nothing left to teach; `undefined` when
 * the target is not a mortal (the card does not apply, so no gate).
 */
export function teachSpellPreview(
  graph: WorldGraph,
  ascendantId: string,
  targetId: string,
  worldSeed: number,
): { spellName: string; dark: boolean } | { lockedReason: string } | null | undefined {
  try {
    if (graph.getNode(targetId)?.type !== 'actor') return undefined;
    if (!SPELL_GRANT_ENABLED_DIVINE) return { lockedReason: TEACH_SPELL_DISABLED_REASON };
    const threadEdge = graph.getOutgoingEdges(ascendantId, 'thread').find((e) => e.target === targetId);
    if (!threadEdge || awarenessRank(threadEdge.properties.awareness as string | undefined) < awarenessRank(BESTOW_MIN_AWARENESS)) {
      return { lockedReason: TEACH_SPELL_NOT_THREADED_REASON };
    }
    const pick = pickDivineSpell(graph, ascendantId, targetId, worldSeed);
    return pick ? { spellName: pick.spellName, dark: pick.dark } : null;
  } catch {
    return undefined;
  }
}

/** The god pays for teaching dark magic: doom, and being seen where the mortal stands. */
function priceDarkTeaching(
  sink: TeachSpellSink,
  ascendantId: string,
  agentId: string,
  spellId: string,
  tick: number,
  recordCrossings?: DetectionCrossingRecorder,
): void {
  let doomDelta = 0;
  if (sink.doomClock) {
    sink.doomClock = accelerateDoomClock(sink.doomClock, DIVINE_TEACH_DARK_DOOM);
    doomDelta = DIVINE_TEACH_DARK_DOOM;
  }
  const write = writeAgentDetection(sink, agentId, DIVINE_TEACH_DARK_DETECTION, tick, recordCrossings);
  traceTeach({
    category: 'spell.divine_teaching_priced', tick, agentId, ascendantId, spellId,
    doomDelta, regionId: write?.regionId ?? '', detectionDelta: write ? DIVINE_TEACH_DARK_DETECTION : 0,
    summary: `teaching ${spellId} was dark magic: the god pays ${doomDelta > 0 ? 'doom and ' : ''}being seen in ${write?.regionId ?? 'nowhere'}`,
  });
}

function traceTeach(entry: Record<string, unknown>): void {
  try {
    emitTrace(entry as never);
  } catch {
    /* NFP #4 */
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// THR-513: Anoint Faction
// ═══════════════════════════════════════════════════════════════════════════

export interface AnointFactionResult {
  readonly success: boolean;
  /** The chosen power recorded on the faction (null when the (actor × domain)
   *  lookup had no entry — the faction is still flagged chosen). */
  readonly power: ChosenPower | null;
  /** True when the faction already carried a chosen status (latest patron wins). */
  readonly alreadyChosen: boolean;
  /** Why the action no-opped, when it did. */
  readonly failSoft?: 'missing_faction' | 'not_faction' | 'missing_reach';
}

/**
 * Anoint a threaded faction as the ascendant's **chosen faction**.
 *
 * Reads the ascendant's primary reach (two-domain lock, THR-503) and stamps a
 * `chosen` status on the faction node via the shipped THR-509 primitive
 * (`applyChosenStatusGrant`), which records the (nodeType × domain) power from
 * `CHOSEN_POWER_TABLE`. The recorded power is no longer dead content: the
 * per-tick consumer `phaseChosenFactionPowers` (chosenFactionPowers.ts) reads
 * `faction.properties.chosen.power` and grants the faction's members a
 * power-keyed reputation gain each tick — so anointing genuinely strengthens the
 * faction through the existing reputation system.
 *
 * Fail-soft: a missing faction, a non-faction target, or a missing ascendant
 * reach no-ops + warns, never throws.
 *
 * @param graph        World graph (mutated in place).
 * @param ascendantId  The player-god firing the verb (reach source + patron).
 * @param factionId    Target faction node (`actor` with `actorType: 'faction'`).
 * @param tick         Current tick (status stamp + trace).
 */
export function applyAnointFaction(
  graph: WorldGraph,
  ascendantId: string,
  factionId: string,
  tick: number,
): AnointFactionResult {
  const faction = graph.getNode(factionId);
  if (!faction) {
    emitAnointNoOp(ascendantId, factionId, 'missing_faction', tick);
    return { success: false, power: null, alreadyChosen: false, failSoft: 'missing_faction' };
  }
  if (faction.type !== 'actor' || faction.properties.actorType !== 'faction') {
    emitAnointNoOp(ascendantId, factionId, 'not_faction', tick);
    return { success: false, power: null, alreadyChosen: false, failSoft: 'not_faction' };
  }

  const reach = getAscendantPrimaryReach(graph, ascendantId);
  if (!reach) {
    emitAnointNoOp(ascendantId, factionId, 'missing_reach', tick);
    return { success: false, power: null, alreadyChosen: false, failSoft: 'missing_reach' };
  }

  const grant = applyChosenStatusGrant(graph, factionId, reach, ascendantId, tick);

  emitTrace({
    tick,
    category: ASCENDANT_EXPRESSION_TRACE_CATEGORY,
    type: 'anoint_faction',
    summary: `anoint: ${faction.name ?? factionId} becomes a chosen faction (${reach} → ${grant.power?.label ?? 'no-power'})`,
    ascendantId,
    factionId,
    reach,
    powerId: grant.power?.id ?? null,
    alreadyChosen: grant.alreadyChosen,
  } as never);

  return { success: true, power: grant.power, alreadyChosen: grant.alreadyChosen };
}

function emitAnointNoOp(
  ascendantId: string,
  factionId: string,
  reason: NonNullable<AnointFactionResult['failSoft']>,
  tick: number,
): void {
  emitTrace({
    tick,
    category: ASCENDANT_EXPRESSION_TRACE_CATEGORY,
    type: 'anoint_faction',
    summary: `anoint no-op: ${reason} (faction ${factionId})`,
    ascendantId,
    factionId,
    failSoft: reason,
  } as never);
}

// ═══════════════════════════════════════════════════════════════════════════
// THR-605 Slice 4: Plant Trap
// ═══════════════════════════════════════════════════════════════════════════

export interface PlantTrapResult {
  readonly success: boolean;
  /** The seed planted (null on no-op). */
  readonly seedId: string | null;
  /** The victim the trap was seeded against (null on no-op). */
  readonly victimId: string | null;
  /** Why the plant no-opped, when it did. */
  readonly failSoft?: 'missing_sublocation' | 'no_target_present';
}

/**
 * Pick the intended victim of a trap planted in `sublocationId`, deterministically.
 * Prefers an individual actor located directly at the sublocation; failing that,
 * broadens to any individual actor standing on the sublocation's hex (hex-granular
 * awareness, the load-bearing rule). Excludes the acting ascendant so a god never
 * springs its own snare. Ties resolve by ascending node id — deterministic (NFP #3).
 */
function selectTrapVictim(
  graph: WorldGraph,
  ascendantId: string,
  sublocationId: string,
): GraphNode | undefined {
  const isVictim = (n: GraphNode): boolean =>
    n.id !== ascendantId && n.properties.actorType === 'individual';

  // Tier 1: agents standing directly in the trapped sublocation.
  const direct = getAgentsAtLocation(graph, sublocationId).filter(isVictim);
  if (direct.length > 0) {
    return direct.sort((a, b) => a.id.localeCompare(b.id))[0];
  }

  // Tier 2: broaden to the sublocation's hex.
  const hex = resolveLocationToHex(graph, sublocationId);
  if (!hex) return undefined;
  const onHex: GraphNode[] = [];
  for (const actor of graph.getNodesByType('actor')) {
    if (!isVictim(actor)) continue;
    const locEdges = graph.getOutgoingEdges(actor.id, 'located_at');
    if (!locEdges.length) continue;
    const actorHex = resolveLocationToHex(graph, locEdges[0].target);
    if (actorHex && actorHex.col === hex.col && actorHex.row === hex.row) {
      onHex.push(actor);
    }
  }
  if (onHex.length === 0) return undefined;
  return onHex.sort((a, b) => a.id.localeCompare(b.id))[0];
}

/**
 * Plant a concealed snare in a sublocation (THR-605 Slice 4).
 *
 * The encounter-seed substrate has no hex-arrival gate — `evaluateEncounterSeeds`
 * spawns a seed's template for its `targetAgentId` as soon as it is eligible,
 * wherever that agent stands. So rather than the (unreachable) "fires on the next
 * agent to arrive", this seeds the authored `encounter.trap.sprung` beat against
 * the intended victim already present at the sublocation (or its hex) at plant
 * time. That seed is genuinely consumed: `evaluateEncounterSeeds` pulls the victim
 * into a real, failable negative encounter whose harm lands via its `condition`-
 * weighted reward pools — the same seed → spawn path the faction governance verbs
 * use. `state.pendingEncounterSeeds` is mutated in place (mirrors `plantSeed` in
 * factionGovernanceVerbs.ts).
 *
 * Fail-soft (NFP #4): a missing sublocation or an empty room plants nothing and
 * still resolves as success — a god may set a snare where no prey yet walks.
 *
 * @param state         Live GameState (mutated: pendingEncounterSeeds).
 * @param ascendantId   The player-god planting the trap (never the victim).
 * @param sublocationId Target sublocation node.
 * @param tick          Current tick (eligibility base + trace + seed id).
 */
export function applyPlantTrap(
  state: GameState,
  ascendantId: string,
  sublocationId: string,
  tick: number,
): PlantTrapResult {
  const sublocation = state.graph.getNode(sublocationId);
  if (!sublocation) {
    emitPlantTrapNoOp(ascendantId, sublocationId, 'missing_sublocation', tick);
    return { success: false, seedId: null, victimId: null, failSoft: 'missing_sublocation' };
  }

  const victim = selectTrapVictim(state.graph, ascendantId, sublocationId);
  if (!victim) {
    emitPlantTrapNoOp(ascendantId, sublocationId, 'no_target_present', tick);
    return { success: true, seedId: null, victimId: null, failSoft: 'no_target_present' };
  }

  const seedId = `trap_${sublocationId}_${victim.id}_${tick}`;
  const seed: PendingEncounterSeed = {
    seedId,
    sourceEncounterId: `plant_trap_${sublocationId}_${tick}`,
    sourceReactionId: 'plant_trap',
    templateId: TRAP_SPRUNG_TEMPLATE_ID,
    targetAgentId: victim.id,
    eligibleAfterTick: tick + TRAP_SEED_DELAY_TICKS,
    priority: TRAP_SEED_PRIORITY,
    seedLabel: 'a hidden snare',
    plantedTick: tick,
  };
  state.pendingEncounterSeeds = [...(state.pendingEncounterSeeds ?? []), seed];

  emitTrace({
    tick,
    category: ASCENDANT_EXPRESSION_TRACE_CATEGORY,
    type: 'plant_trap',
    summary: `plant_trap: snare set in ${sublocation.name ?? sublocationId} → springs on ${victim.name ?? victim.id}`,
    ascendantId,
    sublocationId,
    victimId: victim.id,
    seedId,
  } as never);

  return { success: true, seedId, victimId: victim.id };
}

function emitPlantTrapNoOp(
  ascendantId: string,
  sublocationId: string,
  reason: NonNullable<PlantTrapResult['failSoft']>,
  tick: number,
): void {
  emitTrace({
    tick,
    category: ASCENDANT_EXPRESSION_TRACE_CATEGORY,
    type: 'plant_trap',
    summary: `plant_trap no-op: ${reason} (sublocation ${sublocationId})`,
    ascendantId,
    sublocationId,
    failSoft: reason,
  } as never);
}

// ─── THR-661: curse_artifact — the bearer's hidden mark ───────────────────────

export interface CurseMarkResult {
  readonly success: boolean;
  readonly markId: string | null;
  readonly holderId: string | null;
  readonly failSoft?: 'missing_artifact' | 'not_an_artifact' | 'unpossessed';
}

/**
 * Resolve the mortal currently carrying an artifact: the source of an incoming
 * `possesses` or `bonded_to` edge. `possesses` wins when both exist (a bonded
 * artifact that is also carried is still *carried* by the same agent; the pair is
 * checked in that order everywhere else in the engine — see `domainCapability.ts`).
 * Returns null for an artifact sitting in the world with no bearer.
 */
function resolveArtifactHolderId(graph: WorldGraph, artifactId: string): string | null {
  for (const edgeType of ['possesses', 'bonded_to'] as const) {
    const edge = graph.getIncomingEdges(artifactId, edgeType)[0];
    if (edge) return edge.source;
  }
  return null;
}

/**
 * THR-661 — the deferred half of THR-605 Slice 2's `curse_artifact`.
 *
 * The graph-executor op (`executeCurseArtifact`) binds the concealed per-tick
 * quintessence drain into the artifact and is untouched by this function. What it
 * could not do is leave a trace on the *person*: hidden marks live on
 * `GameState.hiddenMarks`, not on graph nodes, so placing one needs the resolution-
 * intercept path's GameState. This adds exactly that — if the cursed object is in
 * someone's hands, the curse leaves a findable residue on its bearer, surfaced later
 * through the shipped reveal loop (`evaluateMarkReveals` at scoring time,
 * `consumeMatchingMarks` at resolution).
 *
 * Fail-soft in every direction (NFP #4): a missing artifact, a non-artifact target,
 * or an unpossessed object all no-op and leave the drain — which the executor has
 * already applied — entirely intact. Cursing an object nobody carries is still a
 * successful curse; it simply has no one to mark yet.
 *
 * Deterministic (NFP #3): the mark id is derived from (artifact, holder, tick), so
 * the same cast in the same world produces the same id. No PRNG draw.
 */
export function applyCurseMark(
  state: GameState,
  ascendantId: string,
  artifactId: string,
  tick: number,
): CurseMarkResult {
  const artifact = state.graph.getNode(artifactId);
  if (!artifact) {
    emitCurseMarkNoOp(ascendantId, artifactId, 'missing_artifact', tick);
    return { success: false, markId: null, holderId: null, failSoft: 'missing_artifact' };
  }
  if (!isArtifactNode(artifact)) {
    emitCurseMarkNoOp(ascendantId, artifactId, 'not_an_artifact', tick);
    return { success: false, markId: null, holderId: null, failSoft: 'not_an_artifact' };
  }

  const holderId = resolveArtifactHolderId(state.graph, artifactId);
  if (!holderId) {
    // The curse still stands — it is bound to the object, and will drain whoever
    // picks it up. There is simply nobody to mark yet.
    emitCurseMarkNoOp(ascendantId, artifactId, 'unpossessed', tick);
    return { success: true, markId: null, holderId: null, failSoft: 'unpossessed' };
  }

  const markId = `curse_mark_${artifactId}_${holderId}_${tick}`;
  // GraphNode carries the display name on `name`; `properties.name` is a fallback
  // for nodes minted by content paths that only fill the property bag.
  const artifactName = artifact.name
    ?? (artifact.properties?.name as string | undefined)
    ?? 'an object';
  const mark: HiddenMark = {
    markId,
    category: 'concealed_action',
    severity: CURSE_MARK_SEVERITY,
    label: `A malediction bound into ${artifactName}, carried without knowing`,
    sourceEncounterId: `curse_artifact_${artifactId}_${tick}`,
    placedTick: tick,
    targetAgentId: holderId,
    revealFamilies: CURSE_MARK_REVEAL_FAMILIES,
  };
  state.hiddenMarks = [...(state.hiddenMarks ?? []), mark];

  emitTrace({
    tick,
    category: ASCENDANT_EXPRESSION_TRACE_CATEGORY,
    type: 'curse_mark',
    summary: `curse_artifact marked bearer ${holderId} (artifact ${artifactId}, severity ${CURSE_MARK_SEVERITY})`,
    ascendantId,
    artifactId,
    holderId,
    markId,
    severity: CURSE_MARK_SEVERITY,
  } as never);

  return { success: true, markId, holderId };
}

function emitCurseMarkNoOp(
  ascendantId: string,
  artifactId: string,
  reason: NonNullable<CurseMarkResult['failSoft']>,
  tick: number,
): void {
  emitTrace({
    tick,
    category: ASCENDANT_EXPRESSION_TRACE_CATEGORY,
    type: 'curse_mark',
    summary: `curse_mark no-op: ${reason} (artifact ${artifactId})`,
    ascendantId,
    artifactId,
    failSoft: reason,
  } as never);
}
