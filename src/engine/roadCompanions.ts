/**
 * The people on the First's road: who a god might bind next, and why.
 *
 * Christian, 2026-12-06: "how are we making it interesting to onboard other agents
 * in the game after having spent some time with the first. and what would be the
 * choices here? why pick one agent over another?" His answer to where they come
 * from was "Both": people met in the First's scenes are offered a few at a time,
 * and the free pick with the Mortal Thread card stays.
 *
 * This module answers "who" and "why". It reads the chapter archive for the people
 * the First's scenes cast, keeps the ones still alive, still unbound and named, and
 * says four things about each: what they want, what they are good at, how they are
 * tied to the First, and the trouble they carry. Pure reads; nothing here writes.
 *
 * Fail-soft (priority 4): every read is guarded and a bad row is skipped.
 */

import type { GameState } from '../types/gameState';
import type { WorldGraph } from './graph';
import type { ReachDomain } from '../types/traits';
import { REACH_DOMAINS } from '../types/traits';
import type { ChapterRecord } from '../types/chapterRecord';
import { computeFullProfile } from './domainCapability';
import { getCapabilityTier, getCapabilityWord } from '../data/domain-words';
import { getOriginVignetteById } from '../data/origin-vignettes';
import { resolveAgentHex } from './relocationIntent';
import { hexDistance } from './delivery';
import { executeGraphOps } from './graphOpExecutor';
import { isRoutineChapter } from './chapterArchive';
import { SPHERE_NAMES, type SphereName } from '../types/index';
import { upkeepSphere } from './upkeepSphere';
import type { BeatDefinition } from '../types/ascendantBeat';
import {
  COMPANION_OFFER_SIZE,
  COMPANION_SHARED_SCENE_WEIGHT,
  COMPANION_RECENCY_WEIGHT,
  COMPANION_RECENCY_SPAN_TICKS,
  COMPANION_LOSS_OUTCOMES,
  COMPANION_NEIGHBOUR_SCAN,
  COMPANION_NEAR_HEXES,
  COMPANION_NEIGHBOUR_TIER_WEIGHT,
  COMPANION_SCENE_BASE,
  COMPANION_BEAT_ID,
  COMPANION_COURT_MAX,
  COMPANION_COST_PER_BOUND,
  BIND_PAYS_FROM_FULLEST_POOL,
  COMPANION_FIRST_OFFER_MIN_SCENES,
  COMPANION_FIRST_OFFER_MIN_BOND_TICKS,
  COMPANION_OFFER_GAP_TICKS,
  COMPANION_OFFER_MIN,
  COMPANION_DESCRIBE_SCAN,
} from '../data/road-companion-constants';
import { BINDING_OFFERS_END_AT_DOOM } from '../data/loop-shape';

/** How the candidate is tied to the First: the latest scene they shared. */
export interface CompanionTie {
  /**
   * `first_scene`: one of the First's scenes cast them. `their_scene`: the First was
   * cast in a scene of theirs. `same_place`: they are within sight of the First, and
   * `templateName` is the name of the place they stand in.
   */
  readonly kind: 'first_scene' | 'their_scene' | 'same_place';
  readonly templateName: string;
  /** The First lost that scene. */
  readonly lost: boolean;
  readonly tick: number;
  /** How many of the First's scenes cast this person. */
  readonly sharedScenes: number;
}

export interface CompanionStrength {
  readonly reach: ReachDomain;
  readonly tier: number;
  /** The standing word the sheet shows for that reach and tier. */
  readonly label: string;
  /** Where that word sits on the reach's five words, 0 to 4. */
  readonly rung: number;
}

export type CompanionTroubleKind = 'enemy' | 'debt' | 'shared_loss';

export interface CompanionTrouble {
  readonly kind: CompanionTroubleKind;
  /** The other person, for `enemy` and `debt`. */
  readonly otherName?: string;
}

export interface CompanionCandidate {
  readonly agentId: string;
  readonly name: string;
  readonly tie: CompanionTie;
  /** Their trade as the world files it ("alchemist"), or null. */
  readonly trade: string | null;
  /** The faction they belong to, or null. */
  readonly factionName: string | null;
  /** The place they stand in. */
  readonly placeName: string | null;
  readonly strength: CompanionStrength | null;
  /** A deed from their past that speaks well of them (an origin vignette), or null. */
  readonly knownFor: string | null;
  /** A deed from their past that does not, or null. */
  readonly shadow: string | null;
  /** The name of the ambition they pursue hardest, or null. */
  readonly want: string | null;
  readonly trouble: CompanionTrouble | null;
  /** Why they ranked where they did (inspectable). */
  readonly score: number;
}

/** The mortal the god holds as the First, or null. */
export function firstAgentIdOf(graph: WorldGraph, ascendantId: string): string | null {
  try {
    const edge = graph.getOutgoingEdges(ascendantId, 'thread')
      .find(e => e.properties?.courtPosition === 'the_first');
    return edge?.target ?? null;
  } catch {
    return null;
  }
}

function isGone(props: Record<string, unknown>): boolean {
  return props.deceased === true || props.status === 'dead' || props.deceasedTick != null;
}

/** "the Father", "a pilgrim": a role, not a person a player could choose between. */
function isRoleName(name: string): boolean {
  return name.length === 0 || /^(the|a|an)\s/i.test(name) || name[0] !== name[0].toUpperCase();
}

/** The place-tier location a person stands in (a sublocation resolves to its parent). */
function placeOf(graph: WorldGraph, agentId: string): { id: string; name: string } | null {
  let id = graph.getOutgoingEdges(agentId, 'located_at')[0]?.target;
  for (let i = 0; i < 4 && id; i++) {
    const parent = graph.getNode(id)?.properties?.parentLocationId;
    if (typeof parent !== 'string' || !graph.getNode(parent)) break;
    id = parent;
  }
  const node = id ? graph.getNode(id) : undefined;
  return node ? { id: node.id, name: node.name } : null;
}

function strengthOf(graph: WorldGraph, agentId: string): CompanionStrength | null {
  try {
    const profile = computeFullProfile(graph, agentId);
    let best: CompanionStrength | null = null;
    let bestCapability = -1;
    for (const reach of REACH_DOMAINS) {
      const row = profile[reach];
      if (!row || !(row.capability > bestCapability)) continue;
      bestCapability = row.capability;
      best = { reach, tier: row.tier, label: getCapabilityWord(reach, row.capability), rung: getCapabilityTier(row.capability) };
    }
    return best;
  } catch {
    return null;
  }
}

/** The weightiest virtue and vice among the deeds the world seeded this person with. */
function deedsOf(props: Record<string, unknown>, told?: ReadonlySet<string>): { knownFor: string | null; shadow: string | null } {
  let virtue: { text: string; magnitude: number } | null = null;
  let vice: { text: string; magnitude: number } | null = null;
  const ids = Array.isArray(props.originVignettes) ? props.originVignettes : [];
  for (const id of ids) {
    const v = typeof id === 'string' ? getOriginVignetteById(id) : undefined;
    if (!v || told?.has(v.text)) continue;
    if (v.pole === 'virtue' && (!virtue || v.magnitude > virtue.magnitude)) virtue = v;
    if (v.pole === 'vice' && (!vice || v.magnitude > vice.magnitude)) vice = v;
  }
  return { knownFor: virtue?.text ?? null, shadow: vice?.text ?? null };
}

function factionOf(graph: WorldGraph, agentId: string): string | null {
  try {
    return graph.getOutgoingEdges(agentId, 'member_of')
      .map(e => graph.getNode(e.target)?.name)
      .find((n): n is string => !!n) ?? null;
  } catch {
    return null;
  }
}

function wantOf(graph: WorldGraph, agentId: string): string | null {
  try {
    const edges = graph.getOutgoingEdges(agentId, 'pursues')
      .filter(e => e.properties?.status === 'active' || e.properties?.status === undefined);
    edges.sort((a, b) => {
      const pa = a.properties?.priority === 'primary' ? 0 : 1;
      const pb = b.properties?.priority === 'primary' ? 0 : 1;
      return pa - pb || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    });
    for (const e of edges) {
      const name = graph.getNode(e.target)?.name;
      if (name) return name;
    }
    return null;
  } catch {
    return null;
  }
}

function troubleOf(graph: WorldGraph, agentId: string, tie: CompanionTie): CompanionTrouble | null {
  try {
    const foe = [...graph.getOutgoingEdges(agentId, 'hostile_to'), ...graph.getIncomingEdges(agentId, 'hostile_to')]
      .map(e => (e.source === agentId ? e.target : e.source))
      .map(id => graph.getNode(id))
      .find(n => n?.type === 'actor' && n.name);
    if (foe) return { kind: 'enemy', otherName: foe.name };
    const creditor = graph.getOutgoingEdges(agentId, 'owes_favor')
      .map(e => graph.getNode(e.target))
      .find(n => n?.name);
    if (creditor) return { kind: 'debt', otherName: creditor.name };
  } catch {
    // fall through to the shared loss
  }
  return tie.lost ? { kind: 'shared_loss' } : null;
}

function buildCandidate(graph: WorldGraph, agentId: string, tie: CompanionTie, now: number): CompanionCandidate | null {
  const node = graph.getNode(agentId);
  if (!node) return null;
  const strength = strengthOf(graph, agentId);
  const age = Math.max(0, now - tie.tick);
  const recency = Math.max(0, 1 - age / COMPANION_RECENCY_SPAN_TICKS);
  // A neighbour ranks below anyone from a scene, and among neighbours the ablest first.
  const score = tie.kind === 'same_place'
    ? (strength?.tier ?? 0) * COMPANION_NEIGHBOUR_TIER_WEIGHT
    : COMPANION_SCENE_BASE + tie.sharedScenes * COMPANION_SHARED_SCENE_WEIGHT + recency * COMPANION_RECENCY_WEIGHT;
  return {
    agentId,
    name: node.name,
    tie,
    trade: typeof node.properties.npcRole === 'string' ? node.properties.npcRole.replace(/_/g, ' ') : null,
    factionName: factionOf(graph, agentId),
    placeName: placeOf(graph, agentId)?.name ?? null,
    ...deedsOf(node.properties),
    strength,
    want: wantOf(graph, agentId),
    trouble: troubleOf(graph, agentId, tie),
    score,
  };
}

/**
 * The people an open offer named, in the order offered, as they stand now. Someone
 * who died or was bound since the offer is left out; someone who walked out of sight
 * is still shown, since the offer was made.
 */
export function describeCompanions(
  state: Pick<GameState, 'graph' | 'ascendantId' | 'chapterArchive' | 'tick'>,
  agentIds: readonly string[],
): CompanionCandidate[] {
  try {
    const known = new Map(roadCompanionCandidates(state, COMPANION_DESCRIBE_SCAN).map(c => [c.agentId, c]));
    const bound = new Set(state.graph.getOutgoingEdges(state.ascendantId, 'thread').map(e => e.target));
    const out: CompanionCandidate[] = [];
    const told = new Set<string>();
    for (const id of agentIds) {
      const node = state.graph.getNode(id);
      if (!node || bound.has(id) || isGone(node.properties)) continue;
      const c = known.get(id) ?? buildCandidate(state.graph, id, {
        kind: 'same_place', templateName: placeOf(state.graph, id)?.name ?? '', lost: false, tick: state.tick ?? 0, sharedScenes: 0,
      }, state.tick ?? 0);
      if (!c) continue;
      // Two people offered side by side never carry the same deed: the second tells their next
      // one, or none (agent round 26: two candidates, one sentence of trouble).
      const deeds = deedsOf(node.properties, told);
      for (const text of [deeds.knownFor, deeds.shadow]) if (text) told.add(text);
      out.push({ ...c, knownFor: deeds.knownFor, shadow: deeds.shadow });
    }
    return out;
  } catch {
    return [];
  }
}

/**
 * The people the First's scenes cast who could still be bound, best first.
 *
 * Ranked by how many scenes they shared and how recent the last one was. The pick
 * then prefers people whose strongest reach differs, so the offer is a real choice
 * between kinds of mortal and not three of the same.
 */
export function roadCompanionCandidates(
  state: Pick<GameState, 'graph' | 'ascendantId' | 'chapterArchive' | 'tick'>,
  max: number = COMPANION_OFFER_SIZE,
): CompanionCandidate[] {
  try {
    const { graph, ascendantId } = state;
    if (!graph || !ascendantId) return [];
    const firstId = firstAgentIdOf(graph, ascendantId);
    if (!firstId) return [];
    const bound = new Set(graph.getOutgoingEdges(ascendantId, 'thread').map(e => e.target));
    const avatars = new Set(graph.getIncomingEdges(ascendantId, 'avatar_of').map(e => e.source));

    const ties = new Map<string, CompanionTie>();
    const note = (id: string, kind: CompanionTie['kind'], rec: ChapterRecord) => {
      if (id === firstId) return;
      const lost = rec.outcome !== undefined && COMPANION_LOSS_OUTCOMES.includes(rec.outcome);
      const prev = ties.get(id);
      const latest = !prev || rec.resolvedTick >= prev.tick;
      ties.set(id, {
        kind: latest ? kind : prev!.kind,
        templateName: latest ? rec.templateName : prev!.templateName,
        // A scene of theirs that went badly is their loss, not the First's.
        lost: latest ? (kind === 'first_scene' && lost) : prev!.lost,
        tick: latest ? rec.resolvedTick : prev!.tick,
        sharedScenes: (prev?.sharedScenes ?? 0) + 1,
      });
    };
    for (const rec of (state.chapterArchive ?? []) as readonly ChapterRecord[]) {
      const cast = (rec.participants ?? []).filter(p => p.kind === 'actor');
      if (rec.actorId === firstId) {
        for (const p of cast) note(p.id, 'first_scene', rec);
      } else if (cast.some(p => p.id === firstId)) {
        note(rec.actorId, 'their_scene', rec);
      }
    }

    const usable = (id: string): boolean => {
      if (id === firstId || bound.has(id) || avatars.has(id)) return false;
      const node = graph.getNode(id);
      return !!node && node.type === 'actor' && node.properties.actorType === 'individual'
        && !isGone(node.properties) && !isRoleName(node.name ?? '');
    };
    // Too few people from scenes: the people within sight of where the First stands.
    if ([...ties.keys()].filter(usable).length < max) {
      const here = resolveAgentHex(graph, firstId);
      const place = placeOf(graph, firstId);
      if (here) {
        const near: { id: string; d: number }[] = [];
        for (const node of graph.getNodesByType('actor')) {
          if (ties.has(node.id) || !usable(node.id)) continue;
          const hex = resolveAgentHex(graph, node.id);
          if (!hex) continue;
          const d = hexDistance(here, hex);
          if (d <= COMPANION_NEAR_HEXES) near.push({ id: node.id, d });
        }
        near.sort((x, y) => x.d - y.d || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
        for (const { id } of near.slice(0, COMPANION_NEIGHBOUR_SCAN)) {
          const theirPlace = placeOf(graph, id) ?? place;
          ties.set(id, {
            kind: 'same_place', templateName: theirPlace?.name ?? '', lost: false, tick: state.tick ?? 0, sharedScenes: 0,
          });
        }
      }
    }

    const ranked: CompanionCandidate[] = [];
    for (const [agentId, tie] of ties) {
      if (!usable(agentId)) continue;
      const built = buildCandidate(graph, agentId, tie, state.tick ?? tie.tick);
      if (built) ranked.push(built);
    }
    ranked.sort((a, b) => b.score - a.score || (a.agentId < b.agentId ? -1 : a.agentId > b.agentId ? 1 : 0));

    // Different strengths first, then fill with whoever ranks next.
    const picked: CompanionCandidate[] = [];
    const seenReach = new Set<string>();
    for (const c of ranked) {
      if (picked.length >= max) break;
      const reach = c.strength?.reach ?? '';
      if (seenReach.has(reach)) continue;
      seenReach.add(reach);
      picked.push(c);
    }
    for (const c of ranked) {
      if (picked.length >= max) break;
      if (!picked.includes(c)) picked.push(c);
    }
    return picked;
  } catch {
    return [];
  }
}

// ─── The offer ──────────────────────────────────────────────────────

/** The catalogue entry the Director offers. It never rides the pool draw. */
export const COMPANION_BEAT_DEFINITION: BeatDefinition = {
  beatId: COMPANION_BEAT_ID,
  kind: 'companions',
  trigger: { kind: 'first_bonded' },
};

/** The living mortals the god has bound (the First among them), avatars left out. */
export function boundMortalCount(graph: WorldGraph, ascendantId: string): number {
  try {
    const avatars = new Set(graph.getIncomingEdges(ascendantId, 'avatar_of').map(e => e.source));
    let n = 0;
    for (const e of graph.getOutgoingEdges(ascendantId, 'thread')) {
      const node = graph.getNode(e.target);
      if (!node || node.type !== 'actor' || avatars.has(node.id)) continue;
      if (node.properties.actorType !== 'individual' || isGone(node.properties)) continue;
      n += 1;
    }
    return n;
  } catch {
    return 0;
  }
}

export interface CompanionPrice {
  readonly sphere: SphereName;
  readonly amount: number;
  readonly affordable: boolean;
}

/**
 * The pool a binding is paid from: the fullest pool outside the god's own spheres when it
 * holds the price, so story cards keep their essence; else the fullest of all. Pure.
 */
export function bindPayingSphere(
  pool: Partial<Record<SphereName, number>> | undefined,
  primary: SphereName,
  secondary: SphereName | undefined,
  amount: number,
): SphereName {
  if (!BIND_PAYS_FROM_FULLEST_POOL || !pool) return primary;
  let outside: SphereName | null = null;
  let outsideValue = -Infinity;
  for (const s of SPHERE_NAMES) {
    if (s === primary || s === secondary) continue;
    const v = Number(pool[s]);
    if (Number.isFinite(v) && v > outsideValue) { outside = s; outsideValue = v; }
  }
  if (outside && outsideValue >= amount) return outside;
  return upkeepSphere(pool, primary);
}

/** What binding one more mortal costs the god now, and whether the pool holds it. */
export function companionPrice(
  state: Pick<GameState, 'graph' | 'ascendantId' | 'essencePool'>,
  /** Bound mortals to leave out of the count (the one being bound, on a repeated write). */
  discount = 0,
): CompanionPrice | null {
  try {
    const props = state.graph.getNode(state.ascendantId)?.properties as
      { sphereAlignment?: { primary?: SphereName; secondary?: SphereName } } | undefined;
    const primary = props?.sphereAlignment?.primary;
    if (!primary) return null;
    const amount = Math.max(1, boundMortalCount(state.graph, state.ascendantId) - discount) * COMPANION_COST_PER_BOUND;
    const sphere = bindPayingSphere(state.essencePool, primary, props?.sphereAlignment?.secondary, amount);
    return { sphere, amount, affordable: (Number(state.essencePool?.[sphere]) || 0) >= amount };
  } catch {
    return null;
  }
}

/** Why the offer is or is not due (inspectable: `__DEBUG.getCompanionOfferStatus()`). */
export interface CompanionOfferStatus {
  readonly due: boolean;
  /** The first rule that said no, or null when due. */
  readonly blockedBy: 'no_first' | 'court_full' | 'age_too_late' | 'too_soon_after_last' | 'too_few_scenes' | 'too_soon_after_bond' | 'too_few_people' | 'error' | null;
  readonly boundMortals: number;
  readonly firstScenes: number;
  readonly ticksSinceLastOffer: number | null;
  readonly candidates: readonly CompanionCandidate[];
}

/** The offer's rules, read in order, with what each one saw. */
export function companionOfferStatus(state: GameState): CompanionOfferStatus {
  const base = { boundMortals: 0, firstScenes: 0, ticksSinceLastOffer: null as number | null, candidates: [] as CompanionCandidate[] };
  try {
    const { graph, ascendantId } = state;
    const firstId = firstAgentIdOf(graph, ascendantId);
    if (!firstId) return { ...base, due: false, blockedBy: 'no_first' };
    const boundMortals = boundMortalCount(graph, ascendantId);
    const history = state.ascendantBeats?.history ?? [];
    let last = -Infinity;
    for (const h of history) if (h.beatId === COMPANION_BEAT_ID && h.resolvedTurn > last) last = h.resolvedTurn;
    const ticksSinceLastOffer = Number.isFinite(last) ? state.tick - last : null;
    const firstScenes = (state.chapterArchive ?? [])
      .filter(r => r.actorId === firstId && !isRoutineChapter(r)).length;
    const seen = { boundMortals, firstScenes, ticksSinceLastOffer, candidates: base.candidates };
    if (boundMortals >= COMPANION_COURT_MAX) return { ...seen, due: false, blockedBy: 'court_full' };
    // Autumn has begun: a mortal bound now has too little of the age left for an arc.
    if ((Number(state.doomClock?.progress) || 0) >= BINDING_OFFERS_END_AT_DOOM) return { ...seen, due: false, blockedBy: 'age_too_late' };
    if (ticksSinceLastOffer !== null && ticksSinceLastOffer < COMPANION_OFFER_GAP_TICKS) return { ...seen, due: false, blockedBy: 'too_soon_after_last' };
    if (firstScenes < COMPANION_FIRST_OFFER_MIN_SCENES) return { ...seen, due: false, blockedBy: 'too_few_scenes' };
    const firstThread = graph.getOutgoingEdges(ascendantId, 'thread').find(e => e.target === firstId);
    const boundAt = Number(firstThread?.properties?.establishedTick) || 0;
    if (state.tick - boundAt < COMPANION_FIRST_OFFER_MIN_BOND_TICKS) return { ...seen, due: false, blockedBy: 'too_soon_after_bond' };
    const candidates = roadCompanionCandidates(state);
    if (candidates.length < COMPANION_OFFER_MIN) return { ...seen, candidates, due: false, blockedBy: 'too_few_people' };
    return { ...seen, candidates, due: true, blockedBy: null };
  } catch {
    return { ...base, due: false, blockedBy: 'error' };
  }
}

/** Whether the Director should offer the people on the First's road now, and who. */
export function companionOfferDue(state: GameState): CompanionCandidate[] | null {
  const status = companionOfferStatus(state);
  return status.due ? [...status.candidates] : null;
}

export type CompanionBindRefusal = 'not_offered' | 'unaffordable' | 'gone' | 'write_failed';

export interface CompanionBindResult {
  readonly state: GameState;
  readonly bound: boolean;
  readonly refusal?: CompanionBindRefusal;
  readonly name?: string;
  readonly price?: CompanionPrice;
}

/**
 * Bind one offered person: pay the price, write the thread and leave the rite owed.
 *
 * The thread goes through the same executor the Mortal Thread card uses, so the rite,
 * the hydration and the thread count all follow. It differs from the card in one way:
 * this mortal joins the retinue and their story scenes stop the world for the player,
 * where the card's mortal is only watched. That is the reason to take the offer.
 */
export function bindRoadCompanion(
  state: GameState,
  offeredIds: readonly string[],
  agentId: string,
): CompanionBindResult {
  const refuse = (refusal: CompanionBindRefusal): CompanionBindResult => ({ state, bound: false, refusal });
  try {
    if (!offeredIds.includes(agentId)) return refuse('not_offered');
    const node = state.graph.getNode(agentId);
    if (!node || isGone(node.properties)) return refuse('gone');
    // A state updater may run twice over one graph. The second run finds the thread
    // already written: it must charge the same price and write nothing more.
    const already = state.graph.getOutgoingEdges(state.ascendantId, 'thread').some(e => e.target === agentId);
    const price = companionPrice(state, already ? 1 : 0);
    if (!price || !price.affordable) return refuse('unaffordable');
    if (!already) {
      const result = executeGraphOps(
      state.graph,
      [{
        op: 'add_edge',
        edgeType: 'thread',
        source: '$actor',
        target: '$target',
        properties: {
          tier: 1,
          ticksAtCurrentTier: 0,
          establishedTick: state.tick,
          totalEssenceSpent: price.amount,
          maintenanceCurrent: true,
          readBackstoryTier: 0,
          devotion: 0,
          courtPosition: 'retinue',
          attentionMode: 'pause',
        },
      }],
      { actorId: state.ascendantId, targetId: agentId, locationId: '', tick: state.tick },
    );
      if (!result.allSucceeded) return refuse('write_failed');
    }
    return {
      state: {
        ...state,
        essencePool: { ...state.essencePool, [price.sphere]: state.essencePool[price.sphere] - price.amount },
      },
      bound: true,
      name: node.name,
      price,
    };
  } catch {
    return refuse('write_failed');
  }
}
