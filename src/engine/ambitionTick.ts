/**
 * Ambition Tick Processor — periodic milestone checking and re-evaluation.
 *
 * Runs every MILESTONE_CHECK_INTERVAL ticks to check active ambitions for
 * milestone completion, full completion, and abandonment. Runs re-evaluation
 * of empty ambition slots every AMBITION_REEVAL_INTERVAL ticks.
 */
import { bondBasisMatches } from '../data/bond-basis';
import { resolveAmbitionProseFor } from './ambitionProse';
import type { GameState, TickEvent } from '../types/gameState';
import type { ActiveAmbition, AmbitionPriority } from '../types/ambition';
import type { ReachDomain } from '../types/traits';
import type { SphereName } from '../types/index';
import type { AxiologicalProfile } from '../types/agent';
import type { WorldGraph } from './graph';
import { evaluateAmbitionProgress, checkMilestones } from './ambitionLifecycle';
import {
  canBeMood, closeWant, closeWantsOfTheDead, coolWant, evaluateWantEndings, groupCoolingLines, isMoodEdge,
  kindleMood, kindleToast, markWantAsMood, type CoolingClosure,
} from './wantEndings';
import { hasWantEndings } from '../data/want-endings';
import { computeReachShare, computeReachShares } from './domainCapability';
import { assignInitialAmbitions, assignAmbitionToActor, spentSpotlightPull, MAX_ACTIVE_AMBITIONS } from './ambitionAssignment';
import { collectBusyActorIds, flushSpotlightPullTrace } from './spotlightPull';
import {
  AMBITION_TEMPLATES,
  EVENT_MINTED_AMBITION_TEMPLATES,
  GRIEVANCE_AMBITION_TEMPLATES,
  findAmbitionTemplateById,
} from '../data/ambition-templates';
import {
  AMBITION_MINTING_RULES,
  UNDERTAKING_MINTING_RULES,
  MINT_CLASS_LABELS,
  HARM_CLASS_LABELS,
  classifyMintEvent,
  type MintEventClass,
  type MintRelation,
} from '../data/ambition-minting-rules';
import type { UndertakingHarmClass } from '../types/strategicAction';
// Opening heat is no longer computed here: `resolveGrievanceDisposition` owns it, so
// that the re-ignition boost and the one-slot rules cannot be applied by one caller and
// skipped by another (THR-1298 slice 5).
import {
  decayGrievance,
  noteGrievanceSatisfied,
  resolveGrievanceDisposition,
  type GrievanceEdgeProperties,
} from './grievance/grievanceLifecycle';
import {
  GRIEVANCE_OVERSHOOT_RATIO,
  GRIEVANCE_DISPLACE_MIN_MAGNITUDE,
  GRIEVANCE_DISPLACE_EVENT_SIGNIFICANCE,
  WANT_HEAT_BY_MINT_CLASS,
  WANT_HEAT_WITNESS_SCALE,
} from '../data/grievance-constants';
import { emitTrace } from './traceBuffer';
import type { AmbitionMintedTrace, AmbitionDisplacedTrace, GrievanceTransitionTrace, WantMoodTrace } from '../types/trace';
import { selectAmbitions, type AmbitionAgentSnapshot } from './ambitionSelection';
import { collectGrantedTraits, GRANTED_TRAIT_EFFECTIVE_LEVEL } from './effects/effectQueries';
import { collectBearerTraitRefs } from './traitRefIndex';
import { observeResidence, type ResidenceObservation } from './agentResidence';
import { isAgentGone } from './groups/groupQueries';
import type { AgentResidenceTrace } from '../types/trace';
import {
  AMBITION_KIND_TEMPLATE,
  getAmbitionKind,
  getAmbitionTemplateId,
  traceUnevaluableAmbition,
} from './ambitionShape';
import { recomputeCalling } from './calling';
import { getDescentCultureIds } from './descent';
import { isAutonomousDecisionActor } from './decisionTier';
import { empireWords } from './worldPastWords';
import { OLD_BANNER_LABEL_STEM } from '../data/descent-constants';

// ─── Tunable Constants ───────────────────────────────────────────

/** Check milestones every N ticks */
export const MILESTONE_CHECK_INTERVAL = 15;

/** Re-evaluate empty ambition slots every N ticks */
export const AMBITION_REEVAL_INTERVAL = 25;

// ─── World-Minted Ambition Constants (THR-726) ───────────────────

/** Least common multiple — the tick period on which two cadences coincide. */
function lcm(a: number, b: number): number {
  const gcd = (x: number, y: number): number => (y === 0 ? x : gcd(y, x % y));
  return a === 0 || b === 0 ? 0 : Math.abs(a * b) / gcd(a, b);
}

/**
 * Event window scanned at each mint pass — **derived**, never a literal (THR-1383).
 *
 * The mint pass runs inside the milestone pass, so it fires only on ticks divisible by
 * both `MILESTONE_CHECK_INTERVAL` and `AMBITION_REEVAL_INTERVAL`: every 75 ticks at the
 * shipped values, not every 25. The window used to be 25 (`AMBITION_REEVAL_INTERVAL`,
 * copied), so two harms in three fell between passes and were never offered to anyone —
 * the THR-1298 observation run's zero-mint baseline was mostly this. The lcm makes the
 * windows tile the timeline: every event node is inside exactly one pass's window,
 * whatever either interval is retuned to. `MINT_MAX_PER_EVENT` and the one-mint-per-agent
 * rule are unchanged, so a wider window means more candidates per pass, not more mints.
 */
export const MINT_LOOKBACK_TICKS = lcm(MILESTONE_CHECK_INTERVAL, AMBITION_REEVAL_INTERVAL);

/** Cap on agents minting from one event — a razed town makes a handful, not fifty. */
export const MINT_MAX_PER_EVENT = 4;

/**
 * Chance a qualifying *soft* candidate set is offered into the personality funnel.
 *
 * Not applied when the offer carries a grave harm (a grievance-class candidate at or
 * above `GRIEVANCE_DISPLACE_MIN_MAGNITUDE`, THR-1383): a razing is offered exactly once
 * and must reach the funnel every time, or the seed decides whether a vendetta exists.
 */
export const MINT_BASE_CHANCE = 0.6;

/**
 * THR-1630: which of the actor's bonds a template's `bondModifiers` scored — the S1 gate's
 * read that seeded ties reach ambition selection.
 */
function bondsScoredFor(
  template: { bondModifiers: ReadonlyArray<{ bondType: string }> } | undefined,
  snapshot: AmbitionAgentSnapshot,
): { bondsMatched: number; bondBases: string[] } {
  const matched = template
    ? snapshot.bonds.filter(b => template.bondModifiers.some(bm => bondBasisMatches(b.bondType, bm.bondType)))
    : [];
  return { bondsMatched: matched.length, bondBases: matched.map(b => b.bondType) };
}

/** Distinct PRNG stream offset so minting rolls don't shadow spontaneous re-eval. */
export const MINT_SEED_OFFSET = 7919;

/** Cap on sampled agent ids carried in the aggregate mint trace. */
export const MINT_TRACE_SAMPLE_CAP = 8;

// ─── ID Generation ───────────────────────────────────────────────

let ambitionEventCounter = 0;

/**
 * Mint a TickEvent id for an ambition event.
 *
 * **The tick is load-bearing, not decoration (THR-853).** The counter is reset
 * every tick by `orchestrator.resetEventCounters()` so the same seed replays the
 * same ids (NFP #3), which means the counter alone is only unique *within* a
 * tick. Events outlive their tick — `recentEvents` is a 100-entry rolling buffer
 * spanning many — so a tick-less `amb_evt_N` collides with the previous tick's
 * Nth ambition event, and React renders duplicate keys ("children may be
 * duplicated and/or omitted"). Measured: `amb_evt_17` minted 9× in one 260-tick
 * run. Every sibling minter that gets this right encodes the tick the same way
 * (`evt_${tick}_${n}` in the orchestrator, `faction_join_${tick}_${n}` in
 * factionOutcome); these three were the ones that did not.
 */
function nextAmbitionEventId(tick: number): string {
  return `amb_evt_${tick}_${++ambitionEventCounter}`;
}

/** Reset per-tick ambition event counter. Called by orchestrator.resetEventCounters(). */
export function resetAmbitionEventCounter(): void {
  ambitionEventCounter = 0;
}

// ─── Shared Agent-Snapshot Helpers ───────────────────────────────

/**
 * Build the read-only agent snapshot the selection funnel consumes. Shared by
 * spontaneous re-eval and world-event minting so both funnel identically.
 */
export function buildAmbitionAgentSnapshot(
  graph: WorldGraph,
  actorId: string,
): AmbitionAgentSnapshot {
  const actor = graph.getNode(actorId);
  // THR-1562: the snapshot carries reach *shares* (0–1, the scale ambition floors and
  // reach affinities are authored on), not the raw stored capability (10–40+), so
  // `passesEligibility` and `scoreDesirability` read shares with no edit of their own.
  // The share reads the effective score — traits, items and companions count.
  const caps = computeReachShares(graph, actorId);

  // Traits (THR-786): every ref form of every trait held — canonical node id, short
  // id, display name, tags — so culture-trait ids match too. Item-granted traits
  // (THR-737) are unioned in: an artifact granting `master_smith` makes its bearer
  // eligible for the master_smith-gated ambition, the same as owning the trait.
  //
  // Stays a `string[]` because `AmbitionAgentSnapshot.traits` is a serializable
  // membership list that `passesEligibility` tests with `includes()`; only its
  // contents are now produced by the shared walk rather than an inline copy of it.
  const traits: string[] = [
    ...collectBearerTraitRefs(graph, actorId, {
      grantedTraits: collectGrantedTraits(graph, actorId),
      grantedLevel: GRANTED_TRAIT_EFFECTIVE_LEVEL,
    }).keys(),
  ];

  const culturalSpheres: SphereName[] = [];
  for (const ce of graph.getOutgoingEdges(actorId, 'belongs_to')) {
    const spheres = graph.getNode(ce.target)?.properties.spheres as SphereName[] | undefined;
    if (spheres) culturalSpheres.push(...spheres);
  }

  const bonds = graph.getOutgoingEdges(actorId, 'relates_to').map(e => ({
    bondType: (e.properties.basis as string) ?? 'unknown',
  }));

  // Value standings for the pole term (THR-1298). Read once, here, because this is the
  // single funnel all three selection callers pass through — the mint lane, the
  // spontaneous re-eval, and initial assignment. Adding it at any one call site would
  // have given the other two a scorer running with the term silently disabled.
  const axiologicalProfile = actor?.properties.axiologicalProfile as
    | AxiologicalProfile
    | undefined;

  // Descent (THR-1658): read here for the same single-funnel reason — the descent gate
  // in `passesEligibility` fails closed on a snapshot without it.
  const descentCultureIds = getDescentCultureIds(actor);

  return { domainCapabilities: caps, traits, culturalSpheres, bonds, axiologicalProfile, descentCultureIds };
}

/** True when the pool template carries the descent gate (THR-1658). */
function templateRequiresDescent(templateId: string): boolean {
  return AMBITION_TEMPLATES.find(t => t.id === templateId)?.requiresDescent === true;
}

/**
 * The provenance stem a descent drive carries (THR-1658): "the old blood of the
 * Ash-Crowned", worded exactly as the chronicle words the empire. No descent culture
 * (cannot happen behind the gate, but fail soft) → the chronicle's fallback words.
 */
export function oldBannerLabel(graph: WorldGraph, descentCultureIds: readonly string[] | undefined): string {
  const cultureId = descentCultureIds?.[0];
  return `${OLD_BANNER_LABEL_STEM} ${cultureId ? empireWords(graph, cultureId) : 'a people long gone'}`;
}

/** Template ids the agent already pursues (active or resolved) — never re-mint. */
function getPursuedTemplateIds(graph: WorldGraph, actorId: string): Set<string> {
  const ids = new Set<string>();
  for (const e of graph.getOutgoingEdges(actorId, 'pursues')) {
    const node = graph.getNode(e.target);
    const tid = node?.properties.templateId as string | undefined;
    if (tid) ids.add(tid);
  }
  return ids;
}

// ─── World-Minted Ambitions (THR-726) ────────────────────────────

/** Small seeded PRNG (mulberry32) — determinism per NFP #3. */
function mintRng(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * One event the agent can mint a want from, already classified.
 *
 * Two shapes, discriminated by `kind` (THR-1298). They share a lane but never a
 * vocabulary: an encounter is classified by the Reach it tested, an undertaking by the
 * harm its template authored. Collapsing them into one `eventClass` field is what would
 * let a razing get routed through the encounter rules table by whichever Reach the verb
 * happened to test.
 */
type MintTuple =
  | {
      kind: 'encounter';
      eventId: string;
      eventClass: MintEventClass;
      relation: MintRelation;
      locationName?: string;
    }
  | {
      kind: 'undertaking';
      eventId: string;
      harmClass: UndertakingHarmClass;
      relation: MintRelation;
      locationName?: string;
      culpritAgentId?: string;
      culpritName?: string;
      /** Set when the harm was done to a faction and reached this agent as its leader (THR-1383). */
      viaFactionName?: string;
      /** Set when the harm killed someone this agent loved and reached them as grief (THR-1536). */
      viaBondOfName?: string;
      harmMagnitude: number;
      chainDepth: number;
    };

/** The grievance a harm-minted drive carries — absent on soft drives. */
export interface MintedGrievance {
  culpritAgentId: string;
  harmMagnitude: number;
  chainDepth: number;
}

/** The single ambition a minting pass produced for one agent. */
export interface MintedAmbition {
  templateId: string;
  mintedByEventId: string;
  mintedByLabel: string;
  /** Class of the source event, for the aggregate trace — a Reach class or a harm class. */
  eventClass: string;
  /** THR-2284: how the holder stood to the source event — a witness's want opens cooler. */
  relation?: MintRelation;
  /** THR-2284: the source harm's magnitude, for a harm-born want's opening heat. */
  harmMagnitude?: number;
  /**
   * Set when the winning candidate was flagged `grievance` in the rules table AND the
   * source harm named a culprit. A drive with this block gets a vendetta; one without
   * gets provenance only.
   */
  grievance?: MintedGrievance;
}

/** Name of the location an event occurred at, for provenance prose. */
function eventLocationName(graph: WorldGraph, eventId: string): string | undefined {
  const occ = graph.getOutgoingEdges(eventId, 'occurred_at');
  const locId = occ[0]?.target;
  return locId ? graph.getNode(locId)?.name : undefined;
}

/** Compose the receipt-facing provenance label — no digits, reads aloud. */
function composeMintLabel(eventClass: MintEventClass, locationName?: string): string {
  const stem = MINT_CLASS_LABELS[eventClass];
  return locationName ? `${stem} at ${locationName}` : stem;
}

/**
 * Provenance label for a harm — names the place and, when known, the hand behind it.
 *
 * "the razing of Dunmar — Hesk's work". Naming the culprit is the point: it is what
 * turns a minted drive from weather into a grudge the chronicle can follow, and it is
 * what the arc line reads back as *"Seek revenge · because of the razing of Dunmar"*.
 */
function composeHarmLabel(
  harmClass: UndertakingHarmClass,
  locationName?: string,
  culpritName?: string,
  viaFactionName?: string,
  viaBondOfName?: string,
): string {
  const stem = HARM_CLASS_LABELS[harmClass];
  const placed = locationName ? `${stem} of ${locationName}` : stem;
  // "the razing of Thornhall, done to the Ironwrights — Hesk's work": a leader carrying
  // their guild's wound reads whose it was, or the drive looks like a personal loss.
  // A bond grieving reads whose death it was: "the killing of Dunmar, done to Mara — Hesk's work".
  const doneTo = viaFactionName ?? viaBondOfName;
  const owned = doneTo ? `${placed}, done to ${doneTo}` : placed;
  return culpritName ? `${owned} — ${culpritName}'s work` : owned;
}

/**
 * Collect qualifying `event` nodes within the lookback window: ones the agent
 * participated in (victim / participant) and ones that merely occurred at their
 * location (witness). Only `encounter_outcome` nodes are graph-durable and
 * classifiable; everything else is inert (fail-soft).
 */
function gatherMintTuples(
  graph: WorldGraph,
  actorId: string,
  tick: number,
): MintTuple[] {
  const out: MintTuple[] = [];
  const seen = new Set<string>();
  const minTick = tick - MINT_LOOKBACK_TICKS;

  // Half-open on the far side: `(tick − window, tick]`. With the window equal to the
  // pass cadence (THR-1383) the passes tile the timeline, and an inclusive lower bound
  // would hand the event that landed exactly on a pass tick to the next pass as well.
  const inWindow = (ev: { properties: Record<string, unknown> }): boolean => {
    const evTick = ev.properties.tick;
    return typeof evTick === 'number' && evTick > minTick && evTick <= tick;
  };

  /**
   * Build the undertaking-side tuple, or null when the node is not a usable harm.
   *
   * Reads `harmClass` straight off the node. `classifyMintEvent` is deliberately never
   * called here — it maps a *Reach* to a class, and an undertaking node carries no
   * meaningful `reachTested`.
   */
  const undertakingTuple = (
    ev: { id: string; properties: Record<string, unknown> },
    relation: MintRelation,
    viaFactionId?: string,
    viaBondOf?: string,
  ): MintTuple | null => {
    const harmClass = ev.properties.harmClass as UndertakingHarmClass | undefined;
    if (!harmClass || !UNDERTAKING_MINTING_RULES[harmClass]) return null;
    const culpritAgentId = ev.properties.culpritAgentId as string | undefined;

    // ── Counter-mint suppression (THR-1298 slice 6) ──
    //
    // Answered is not the same as wronged. When this harm was the *answer* to a
    // grievance, the party it landed on is the one who started it, and minting them a
    // fresh vendetta would make every revenge the first link of an endless chain — the
    // world where one razed village ends with a region of avengers.
    //
    // So a proportionate answer mints nothing back, and only an overshoot re-opens the
    // account. That is why most chains end at one round *by construction* rather than
    // by a depth cap: the cap (`GRIEVANCE_CHAIN_DEPTH_MAX`) is the backstop for the
    // ones that do overshoot, not the ordinary terminator.
    //
    // Scoped to the victim relation on purpose. A witness to a reprisal was answered
    // for nothing and still gets their bystander drives; only the answered party is
    // suppressed.
    if (relation === 'victim' && ev.properties.answersGrievance === true) {
      const answered = ev.properties.answeredMagnitude;
      const magnitude = (ev.properties.harmMagnitude as number | undefined) ?? 0;
      const overshot = typeof answered === 'number'
        && magnitude > answered * GRIEVANCE_OVERSHOOT_RATIO;
      if (!overshot) {
        emitTrace({
          tick,
          category: 'grievance_transition',
          summary: `${actorId} counter-mint suppressed — the answer was proportionate`,
          agentId: actorId,
          transition: 'suppressed_countermint',
          culpritAgentId,
          detail: `answered ${typeof answered === 'number' ? answered.toFixed(2) : 'unknown'}`
            + ` with ${magnitude.toFixed(2)}`,
        } satisfies Omit<GrievanceTransitionTrace, 'id' | 'timestamp'>);
        return null;
      }
    }

    // A victim never becomes their own culprit — the self-facing `undertaking_abandoned`
    // node names its owner as the actor, and a drive to avenge yourself on yourself is
    // the one grievance the world must not mint.
    const culpritIsSelf = culpritAgentId === actorId;
    return {
      kind: 'undertaking',
      eventId: ev.id,
      harmClass,
      relation,
      locationName: eventLocationName(graph, ev.id),
      culpritAgentId: culpritIsSelf ? undefined : culpritAgentId,
      culpritName: culpritIsSelf || !culpritAgentId
        ? undefined
        : graph.getNode(culpritAgentId)?.name,
      viaFactionName: viaFactionId ? graph.getNode(viaFactionId)?.name : undefined,
      viaBondOfName: viaBondOf ? graph.getNode(viaBondOf)?.name : undefined,
      harmMagnitude: (ev.properties.harmMagnitude as number | undefined) ?? 0,
      chainDepth: (ev.properties.chainDepth as number | undefined) ?? 0,
    };
  };

  // Direct participation — role decides victim vs participant.
  for (const e of graph.getOutgoingEdges(actorId, 'participated_in')) {
    const ev = graph.getNode(e.target);
    if (!ev || !inWindow(ev)) continue;
    const relation: MintRelation = (e.properties.role as string) === 'target' ? 'victim' : 'participant';
    if (ev.properties.eventType === 'encounter_outcome') {
      const cls = classifyMintEvent(ev.properties.reachTested as string | undefined);
      if (!cls) continue;
      out.push({ kind: 'encounter', eventId: ev.id, eventClass: cls, relation, locationName: eventLocationName(graph, ev.id) });
      seen.add(ev.id);
    } else if (ev.properties.eventType === 'undertaking_outcome') {
      // The culprit is the `primary` on their own harm. They participated, but a harm
      // does not mint a want in the hand that dealt it — only the self-facing
      // abandonment node mints for its actor, and that node carries no victim edge, so
      // it reaches this lane as the owner's own `victim` relation instead.
      if (relation !== 'victim') continue;
      // Marked seen before the tuple is examined, not after: the victim's relation to
      // an event is decided *here*, and a `null` is a decision — "this harm offers
      // this agent nothing" — not an absence. Without the early mark, a victim
      // standing at the site of their own harm falls through to the witness walk below
      // and is re-offered the same event as a bystander, which both re-classifies the
      // wronged party and lets a suppressed counter-mint (slice 6) come back through
      // the side door.
      seen.add(ev.id);
      const tuple = undertakingTuple(
        ev, relation,
        e.properties.viaFactionId as string | undefined,
        e.properties.viaBondOf as string | undefined,
      );
      if (!tuple) continue;
      out.push(tuple);
    }
  }

  // Witnessed at the agent's current location (not already counted).
  const locId = graph.getOutgoingEdges(actorId, 'located_at')[0]?.target;
  if (locId) {
    for (const oe of graph.getIncomingEdges(locId, 'occurred_at')) {
      const ev = graph.getNode(oe.source);
      if (!ev || seen.has(ev.id) || !inWindow(ev)) continue;
      if (ev.properties.eventType === 'encounter_outcome') {
        const cls = classifyMintEvent(ev.properties.reachTested as string | undefined);
        if (!cls) continue;
        out.push({ kind: 'encounter', eventId: ev.id, eventClass: cls, relation: 'witness', locationName: eventLocationName(graph, ev.id) });
        seen.add(ev.id);
      } else if (ev.properties.eventType === 'undertaking_outcome') {
        // The hand that did it is standing at the site too. Without this the culprit
        // witnesses their own razing and is offered a drive to guard the home they
        // just burned.
        if ((ev.properties.culpritAgentId as string | undefined) === actorId) continue;
        const tuple = undertakingTuple(ev, 'witness');
        if (!tuple) continue;
        out.push(tuple);
        seen.add(ev.id);
      }
    }
  }

  return out;
}

/**
 * Mint at most one ambition for an agent from recent world events (THR-726).
 * Supplies candidates from `AMBITION_MINTING_RULES`; the existing `selectAmbitions`
 * personality funnel decides which (a craven agent flees where a proud one avenges).
 * Pure — reads graph + snapshot, returns the winning assignment or null. The caller
 * writes the edge and records the per-event cap.
 */
export function mintAmbitionsFromEvents(
  graph: WorldGraph,
  actorId: string,
  tick: number,
  seed: number,
  snapshot: AmbitionAgentSnapshot,
  existingTemplateIds: ReadonlySet<string>,
  perEventMintCount: ReadonlyMap<string, number>,
  /**
   * `false` when the agent's want slots are full (THR-1383). A full mortal is offered
   * only grievance-class candidates whose harm clears `GRIEVANCE_DISPLACE_MIN_MAGNITUDE`
   * — a vendetta may take a want's slot; a drive to rebuild or to guard may not.
   */
  slotsFree = true,
): MintedAmbition | null {
  const tuples = gatherMintTuples(graph, actorId, tick);
  if (tuples.length === 0) return null;

  // Expand (class × relation) rules into candidates, dropping already-pursued
  // templates and events already at their per-event cap.
  interface Candidate {
    templateId: string;
    weight: number;
    eventId: string;
    eventClass: string;
    label: string;
    relation: MintRelation;
    harmMagnitude?: number;
    grievance?: MintedGrievance;
  }
  const candidates: Candidate[] = [];
  for (const t of tuples) {
    if ((perEventMintCount.get(t.eventId) ?? 0) >= MINT_MAX_PER_EVENT) continue;

    if (t.kind === 'encounter') {
      const entries = AMBITION_MINTING_RULES[t.eventClass][t.relation];
      if (!entries) continue;
      for (const entry of entries) {
        if (existingTemplateIds.has(entry.templateId)) continue;
        candidates.push({
          templateId: entry.templateId,
          weight: entry.weight,
          eventId: t.eventId,
          eventClass: t.eventClass,
          label: composeMintLabel(t.eventClass, t.locationName),
          relation: t.relation,
        });
      }
      continue;
    }

    const entries = UNDERTAKING_MINTING_RULES[t.harmClass][t.relation];
    if (!entries) continue;
    const label = composeHarmLabel(t.harmClass, t.locationName, t.culpritName, t.viaFactionName, t.viaBondOfName);
    for (const entry of entries) {
      if (existingTemplateIds.has(entry.templateId)) continue;
      candidates.push({
        templateId: entry.templateId,
        weight: entry.weight,
        eventId: t.eventId,
        eventClass: t.harmClass,
        label,
        relation: t.relation,
        harmMagnitude: t.harmMagnitude,
        // A grievance needs both halves: the rules row must flag it AND the harm must
        // have named a hand. An unattributed razing still mints the drive to rebuild;
        // it cannot mint the drive to avenge, because there is nobody to avenge it on
        // (fail-soft row 1 — the drive degrades, the mint does not fail).
        grievance: entry.grievance && t.culpritAgentId
          ? {
              culpritAgentId: t.culpritAgentId,
              harmMagnitude: t.harmMagnitude,
              chainDepth: t.chainDepth,
            }
          : undefined,
      });
    }
  }
  // A full mortal is never offered a rebuild or a guard drive into a slot they do not
  // have — only a heavy enough vendetta earns eviction (THR-1383). Filtered *before*
  // the base-chance roll so a full mortal's stream consumes the same draw a free one
  // would: the filter changes what is on offer, not the dice.
  const offered = slotsFree
    ? candidates
    : candidates.filter(c => c.grievance && c.grievance.harmMagnitude >= GRIEVANCE_DISPLACE_MIN_MAGNITUDE);
  if (offered.length === 0) return null;

  // Base-chance gate (seeded, deterministic) — for soft drives only. A grave harm is
  // never a coin flip (THR-1383): with the passes tiling the timeline a harm is offered
  // exactly once, and a 40% chance of it minting nothing at all would lose two razings
  // in five forever. The disposition already decides whether the vendetta is *carried*
  // (tier, chain depth, the one-slot rule); the temperament funnel below still decides
  // whether revenge is what this mortal takes from it. Measured on seed 123: one full
  // mortal, three harms in one window, the pass's own seed on the miss — zero mints.
  const graveHarm = offered.some(
    c => c.grievance !== undefined && c.grievance.harmMagnitude >= GRIEVANCE_DISPLACE_MIN_MAGNITUDE,
  );
  if (!graveHarm) {
    const rng = mintRng(seed);
    if (rng() >= MINT_BASE_CHANCE) return null;
  }

  // Personality funnel over the unique candidate templates. Both minted pools are
  // searched: the grievance templates arrived here when the reactive pool retired
  // (THR-1298), and a table row naming one would resolve to nothing if only the
  // event-minted pool were consulted — a weight that fires zero times.
  const candidateTemplateIds = new Set(offered.map(c => c.templateId));
  const candidateTemplates = [
    ...EVENT_MINTED_AMBITION_TEMPLATES,
    ...GRIEVANCE_AMBITION_TEMPLATES,
  ].filter(t => candidateTemplateIds.has(t.id));
  const selections = selectAmbitions(candidateTemplates, snapshot, {
    maxAmbitions: candidateTemplates.length,
    threshold: 0,
    seed: seed + 1,
  });
  if (selections.length === 0) return null;

  const winnerId = selections[0].templateId;
  // Attach provenance from the highest-weight source event for the winning theme.
  const source = offered
    .filter(c => c.templateId === winnerId)
    .sort((a, b) => b.weight - a.weight)[0];
  if (!source) return null;

  return {
    templateId: winnerId,
    mintedByEventId: source.eventId,
    mintedByLabel: source.label,
    eventClass: source.eventClass,
    relation: source.relation,
    ...(source.harmMagnitude !== undefined ? { harmMagnitude: source.harmMagnitude } : {}),
    grievance: source.grievance,
  };
}

/**
 * The heat a soft event-born want opens at (THR-2284): its harm's magnitude for a
 * harm-born want, as a grievance's always was; `WANT_HEAT_BY_MINT_CLASS` for an
 * encounter-born one; times `WANT_HEAT_WITNESS_SCALE` for a witness. Undefined when the
 * class has no value — the cooling pass then seeds `WANT_HEAT_WHEN_UNSET`.
 */
export function openingWantHeat(minted: Pick<MintedAmbition, 'eventClass' | 'relation' | 'harmMagnitude'>): number | undefined {
  const base = typeof minted.harmMagnitude === 'number' && Number.isFinite(minted.harmMagnitude) && minted.harmMagnitude > 0
    ? minted.harmMagnitude
    : WANT_HEAT_BY_MINT_CLASS[minted.eventClass];
  if (base === undefined) return undefined;
  return minted.relation === 'witness' ? base * WANT_HEAT_WITNESS_SCALE : base;
}

// ─── Wants with an ending row (THR-2283) ─────────────────────────

/**
 * One milestone pass over a want whose template has an ending row.
 *
 * The milestones stay as beats on the way — newly met ones are recorded and keep their
 * toasts — but only `evaluateWantEndings` can close the want. An ending that holds this
 * pass takes the newly met milestones with it and raises no toast for them: its own
 * line is the news.
 */
function progressWantWithEndings(
  graph: WorldGraph,
  edgeId: string,
  actorId: string,
  actorLabel: string,
  tick: number,
  templateId: string,
  reachShare: (agentId: string, reach: ReachDomain) => number,
  newEvents: TickEvent[],
): ReturnType<typeof evaluateWantEndings> {
  const edge = graph.getEdge(edgeId);
  const template = findAmbitionTemplateById(templateId);
  if (!edge || !template) return { closed: false };
  const already = (edge.properties.completedMilestones as string[] | undefined) ?? [];
  const context = {
    currentTick: tick,
    windowStartTick: (edge.properties.assignedTick as number | undefined) ?? 0,
    pursuesProperties: edge.properties,
    reachShare,
  };
  const fresh = checkMilestones(template, graph, actorId, already, context);
  const all = [...already, ...fresh];

  const ended = evaluateWantEndings(graph, edgeId, actorId, tick, {
    door: 'milestone_pass',
    reachShare,
    extraProperties: { completedMilestones: all },
  });
  if (ended.closed || fresh.length === 0) return ended;

  graph.updateEdge(edgeId, { properties: { ...edge.properties, completedMilestones: all } });
  // THR-2285: a mood's beats are recorded and traced, never toasted — the world was
  // never told of it.
  const mood = isMoodEdge(edge);
  for (const milestoneId of fresh) {
    const milestone = template.milestones.find(m => m.id === milestoneId);
    if (!mood) newEvents.push({
      id: nextAmbitionEventId(tick),
      tick,
      type: 'ambition_milestone',
      message: resolveAmbitionProseFor(milestone?.prose[0]
        ?? `${actorLabel} progressed toward: ${template.displayName}`, graph, actorId),
      significance: 0.6,
      actorId,
      notification: { channel: 'toast' },
    });
    emitTrace({
      tick,
      category: 'ambition_progress',
      summary: `${actorLabel} reached milestone ${milestoneId} for ${template.displayName}`,
      actorId,
      templateId,
      result: 'milestone',
    });
  }
  return ended;
}

// ─── Main Phase Function ─────────────────────────────────────────

export function phaseAmbitionProgress(state: GameState): Partial<GameState> {
  // A spotlight pull from an earlier tick's off-phase assignment (aftermath card,
  // binder mint) still has its aggregate pending — flush it before this tick's work
  // so the trace lands on the tick it belongs to (THR-1348).
  flushSpotlightPullTrace();

  // Only run on milestone check intervals
  if (state.tick % MILESTONE_CHECK_INTERVAL !== 0) {
    return {};
  }

  const { graph, tick } = state;
  const newEvents: TickEvent[] = [];
  // Mortals mid-act — never demoted by a spotlight pull this pass (THR-1348). Built
  // once per phase, not per assignment: O(actions + projects), not O(actors × …).
  const busyActorIds = collectBusyActorIds(state);
  // THR-1523: the unwatched-builder rule reads who the player follows and when each
  // mortal's work last advanced. `?? []` — an absent field is an empty list; only an
  // omitted option fails closed.
  const followedAgentIds = state.followedAgentIds ?? [];
  const strategicProjects = state.strategicState?.projects ?? [];
  // THR-1562: milestones and abandonment triggers read the effective reach share.
  const reachShareReader = (agentId: string, reach: ReachDomain): number =>
    computeReachShare(graph, agentId, reach);

  // World-minted ambition accumulators — ONE aggregate trace per tick (THR-726).
  let mintedCount = 0;
  const mintedByEventClass: Record<string, number> = {};
  const mintedSampleAgentIds: string[] = [];
  // Grievance mints are a subset of the above (THR-1298): how many of this tick's
  // drives are vendettas, and against whom. Sampled to the same cap so a raid that
  // wrongs a whole village cannot grow the trace unboundedly.
  let grievanceMintCount = 0;
  const grievanceCulpritIds: string[] = [];
  /** Grievance mints that took a full mortal's secondary want this pass (THR-1383). */
  let displacedCount = 0;
  // Cross-agent per-event cap: one razed town mints for a handful, not everyone.
  const perEventMintCount = new Map<string, number>();

  // Residence accumulators — ONE aggregate trace per tick, never per-agent (THR-822).
  const residenceCounts: Record<ResidenceObservation, number> = {
    'first-sighting': 0, moved: 0, unchanged: 0, 'no-position': 0,
  };

  // Get all living individual actors. The retained dead (THR-1430 keeps a slain
  // mortal's node as a record) do not pursue: skipped before residence observation and
  // minting, so a corpse is never minted a vendetta against its own killer (THR-1536).
  // Their grief is routed to their living bonds at write time instead.
  const actors = graph.getNodesByType('actor').filter(
    n => n.properties.actorType === 'individual' && !isAgentGone(n),
  );

  // Wants that went cold this pass, for the grouped cooling line (THR-2284).
  const coolingClosures: CoolingClosure[] = [];

  // Mood accumulators — ONE aggregate `want_mood` trace per pass (THR-2285).
  let mintedAsMoodCount = 0;
  let quietedCount = 0;
  let kindledCount = 0;
  const moodSampleAgentIds: string[] = [];
  const noteMoodAgent = (id: string): void => {
    if (moodSampleAgentIds.length < MINT_TRACE_SAMPLE_CAP && !moodSampleAgentIds.includes(id)) moodSampleAgentIds.push(id);
  };

  // ── The dead end their wants (THR-2283, decision 8) ──
  //
  // The walk below skips the gone, which left a dead holder's vendetta `active` for
  // ever. Their wants with an ending row close here as **died** — one chronicle line
  // per holder — and nothing else runs for them.
  for (const n of graph.getNodesByType('actor')) {
    if (n.properties.actorType !== 'individual' || !isAgentGone(n)) continue;
    const diedEvent = closeWantsOfTheDead(graph, n.id, tick);
    if (diedEvent) newEvents.push(diedEvent);
  }

  for (const actor of actors) {
    const actorLabel = actor.name || actor.id;

    // ── Observe residence (THR-822) ──
    //
    // Rides this existing all-actor walk rather than adding a phase: one indexed
    // adjacency lookup per actor per interval, no new traversal (NFP #7). Runs *before*
    // the ambition evaluation below so a settledness condition reads this tick's
    // position, not last interval's. `actor` is a stale handle afterwards — the loop
    // re-reads through `graph`/`actor.id`, never through `actor.properties`.
    residenceCounts[observeResidence(graph, actor.id, tick)]++;

    // ── Moods follow who decides (THR-2285) ──
    //
    // A minted want is a promise only to a mortal who makes their own choices. Before
    // the edges are read: a mood whose holder now decides is kindled (one toast per
    // mortal per pass); a want whose holder no longer decides is carried as a mood from
    // here on, silently. Rides this walk — no new traversal (NFP #7).
    {
      const liveNode = graph.getNode(actor.id);
      const decides = !!liveNode && isAutonomousDecisionActor(liveNode);
      const kindled: Array<{ edgeId: string; heatBefore: number }> = [];
      for (const e of graph.getOutgoingEdges(actor.id, 'pursues')) {
        if (!canBeMood(graph, e)) continue;
        if (decides && isMoodEdge(e)) {
          const heatBefore = typeof e.properties.heat === 'number' ? e.properties.heat : 0;
          if (kindleMood(graph, e.id, tick)) kindled.push({ edgeId: e.id, heatBefore });
        } else if (!decides && !isMoodEdge(e) && markWantAsMood(graph, e.id)) {
          quietedCount++;
          noteMoodAgent(actor.id);
        }
      }
      if (kindled.length > 0) {
        kindledCount += kindled.length;
        noteMoodAgent(actor.id);
        const toast = kindleToast(graph, actor.id, tick, kindled);
        if (toast) newEvents.push(toast);
      }
    }

    // Get active pursues edges
    const pursuesEdges = graph.getOutgoingEdges(actor.id, 'pursues');
    const activeEdges = pursuesEdges.filter(
      e => (e.properties.status as string) === 'active',
    );

    // ── Evaluate each active ambition ──
    for (const edge of activeEdges) {
      // ── A want with an ending row (THR-2283) ──
      //
      // Closes by a named ending through the one writer, never by N-of-M. Cooling runs
      // first, as for every grievance before it, so a want that goes cold this pass
      // ends cold rather than being scored for an ending it is no longer pursuing.
      const tabledTemplateId = getAmbitionTemplateId(graph.getNode(edge.target));
      if (tabledTemplateId && hasWantEndings(tabledTemplateId)) {
        const cooled = coolWant(graph, edge, actor.id, tick, strategicProjects);
        const ended = cooled.closed ? cooled : progressWantWithEndings(
          graph, edge.id, actor.id, actorLabel, tick, tabledTemplateId, reachShareReader, newEvents,
        );
        if (ended.closed) {
          // A cooling line waits for the end of the walk, where wants that went cold
          // together from one event share a line (THR-2284); any other line goes now.
          if (cooled.closed && ended.event) coolingClosures.push({ edgeId: edge.id, holderId: actor.id, event: ended.event });
          else if (ended.event) newEvents.push(ended.event);
          const callingChange = recomputeCalling(graph, actor.id, tick, 'ambition_change');
          if (callingChange?.event) newEvents.push(callingChange.event);
          emitTrace({
            tick,
            category: 'ambition_progress',
            summary: `${actorLabel} ${ended.outcome} ambition ${tabledTemplateId} (${ended.endingId})`,
            actorId: actor.id,
            templateId: tabledTemplateId,
            result: ended.outcome ?? 'abandoned',
            milestones: (graph.getEdge(edge.id)?.properties.completedMilestones as string[] | undefined) ?? [],
          });
        }
        continue;
      }

      // ── Cool any grievance first (THR-1298 slice 5) ──
      //
      // Before evaluation, so a vendetta that goes cold this pass closes as a grudge
      // rather than being scored for milestones it is no longer pursuing. Rides this
      // existing walk — no new phase, no second traversal (NFP #7).
      if (decayGrievance(graph, edge, actor.id, tick)) continue;

      const ambitionNode = graph.getNode(edge.target);
      // No tripwire on this branch: `addEdge` refuses a dangling target and
      // `removeNode` cascades its incident edges, so a `pursues` edge pointing at a
      // node that is not in the graph is unreachable through the graph API. A trace
      // here could never fire, and an instrument that cannot fire is not evidence.
      if (!ambitionNode) continue; // fail-soft

      // THR-1285: ask the shape module, not `properties.templateId` directly. A
      // faction-vocabulary ambition has no template and never should — reaching one
      // from an *individual* actor means the wrong vocabulary crossed over, which is
      // a different fault from a corrupt template ambition. The skip stays fail-soft
      // either way (NFP #4); the trace is what makes the class visible (NFP #2).
      const kind = getAmbitionKind(ambitionNode);
      if (kind !== AMBITION_KIND_TEMPLATE) {
        traceUnevaluableAmbition(
          tick, actor.id, actorLabel, ambitionNode.id,
          kind === 'unknown' ? 'unclassifiable_ambition' : 'faction_kind_ambition',
        );
        continue; // fail-soft
      }

      const templateId = getAmbitionTemplateId(ambitionNode);
      if (!templateId) {
        traceUnevaluableAmbition(tick, actor.id, actorLabel, ambitionNode.id, 'missing_template_id');
        continue; // fail-soft
      }

      // Resolve across all pools so minted-ambition milestones are evaluated too.
      const template = findAmbitionTemplateById(templateId);
      if (!template) {
        traceUnevaluableAmbition(
          tick, actor.id, actorLabel, ambitionNode.id, 'template_not_found', templateId,
        );
        continue; // fail-soft
      }

      // Build ActiveAmbition from edge properties
      const active: ActiveAmbition = {
        templateId,
        priority: (edge.properties.priority as ActiveAmbition['priority']) ?? 'secondary',
        status: 'active',
        assignedTick: (edge.properties.assignedTick as number) ?? 0,
        completedMilestones: (edge.properties.completedMilestones as string[]) ?? [],
      };

      // `tick` supplies the clock durational conditions need; `active.assignedTick`
      // becomes their measurement window inside `evaluateAmbitionProgress` (THR-822).
      // The edge's own properties come along so edge-reading conditions can bind —
      // `grievance_culprit_eliminated` reads the `culpritAgentId` written at mint time
      // (THR-1298 slice 6). This walk is the only place both are in scope at once.
      const result = evaluateAmbitionProgress(
        template, active, graph, actor.id, tick, edge.properties, reachShareReader,
      );

      // ── Status changed: completion or abandonment ──
      if (result.status !== 'active') {
        graph.updateEdge(edge.id, {
          properties: {
            ...edge.properties,
            status: result.status,
            completedMilestones: [...result.allCompletedMilestones],
            resolvedTick: tick,
          },
        });

        // A vendetta that completed was *satisfied* — today only by the culprit's
        // death, which is the one grievance milestone (THR-1298 slice 6). Traced as
        // its own transition rather than left to `ambition_progress`, because "the
        // account closed and how" is the question the reactive loop's read path is
        // built around; a completion trace alone cannot tell satisfaction from an
        // ordinary ambition finishing.
        if (edge.properties.grievance === true && result.status === 'completed') {
          noteGrievanceSatisfied(edge, actor.id, tick, 'culprit eliminated');
        }

        const eventType = result.status === 'completed'
          ? 'ambition_completed'
          : 'ambition_abandoned';

        // The calling recomputes on the ambition change (THR-1299 slice 5) — one
        // of its three event sites, never per tick.
        {
          const callingChange = recomputeCalling(graph, actor.id, tick, 'ambition_change');
          if (callingChange?.event) newEvents.push(callingChange.event);
        }

        // THR-1779 — ambition prose authors pronoun tokens; fill them for this actor.
        const prose = resolveAmbitionProseFor(result.status === 'completed'
          ? template.completionProse[0] ?? `${actor.name} completed: ${template.displayName}`
          : template.abandonmentProse[0] ?? `${actor.name} abandoned: ${template.displayName}`,
          graph, actor.id);

        // alert-chronicle: ambition_completed, ambition_abandoned
        newEvents.push({
          id: nextAmbitionEventId(tick),
          tick,
          type: eventType,
          message: prose,
          significance: result.status === 'completed' ? 0.8 : 0.5,
          actorId: actor.id,
          notification: result.status === 'completed'
            ? { channel: 'alert', icon: 'discovery' }
            : { channel: 'alert', icon: 'dilemma' },
        });

        emitTrace({
          tick,
          category: 'ambition_progress',
          summary: `${actorLabel} ${result.status} ambition ${template.displayName}`,
          actorId: actor.id,
          templateId,
          result: result.status,
          milestones: result.allCompletedMilestones,
        });

        continue; // Don't check milestones for resolved ambitions
      }

      // ── New milestones completed (still active) ──
      if (result.newMilestones.length > 0) {
        graph.updateEdge(edge.id, {
          properties: {
            ...edge.properties,
            completedMilestones: [...result.allCompletedMilestones],
          },
        });

        for (const milestoneId of result.newMilestones) {
          const milestone = template.milestones.find(m => m.id === milestoneId);
          const prose = resolveAmbitionProseFor(milestone?.prose[0]
            ?? `${actor.name} progressed toward: ${template.displayName}`, graph, actor.id);

          newEvents.push({
            id: nextAmbitionEventId(tick),
            tick,
            type: 'ambition_milestone',
            message: prose,
            significance: 0.6,
            actorId: actor.id,
            notification: { channel: 'toast' },
          });

          emitTrace({
            tick,
            category: 'ambition_progress',
            summary: `${actorLabel} reached milestone ${milestoneId} for ${template.displayName}`,
            actorId: actor.id,
            templateId,
            result: 'milestone',
            milestoneId,
          });
        }
      }
    }

    // ── Re-evaluation of empty slots ──
    if (tick % AMBITION_REEVAL_INTERVAL === 0) {
      // Shared inputs for both minting and spontaneous re-eval.
      const agentSnapshot = buildAmbitionAgentSnapshot(graph, actor.id);
      const existingTemplateIds = getPursuedTemplateIds(graph, actor.id);

      let currentActiveCount = graph.getOutgoingEdges(actor.id, 'pursues')
        .filter(e => (e.properties.status as string) === 'active')
        .length;
      // THR-1523 §5: one spotlight pull per holder per pass — the first strategic want
      // this actor takes up (minted or re-evaluated) spends it; a refusal is recorded
      // once, not once per want.
      let actorPullSpent = false;

      // ── World-minted ambitions (THR-726): events write desire into free slots
      //    BEFORE spontaneous drift, so a razed hometown mints avengers/refugees. ──
      //
      // The mint pass runs for a *full* mortal too (THR-1383) — this is the one gate of
      // the two that opens. `slotsFree: false` narrows what they are offered to a
      // heavy enough vendetta, which then takes the secondary want's slot below. The
      // spontaneous re-evaluation gate further down stays closed for a full mortal.
      const slotsFree = currentActiveCount < MAX_ACTIVE_AMBITIONS;
      {
        const mintSeed = state.seed + tick + actor.id.length + MINT_SEED_OFFSET;
        const minted = mintAmbitionsFromEvents(
          graph, actor.id, tick, mintSeed, agentSnapshot, existingTemplateIds, perEventMintCount, slotsFree,
        );
        // Belt and braces: a full mortal's only route in is a grievance. The filter in
        // `mintAmbitionsFromEvents` already guarantees it; this keeps the write below
        // honest if that filter is ever loosened.
        if (minted && !slotsFree && !minted.grievance) continue;
        if (minted) {
          // The shared ambition node is created by `assignAmbitionToActor` below
          // (THR-1348) — the same find-or-create this block carried inline until the
          // mint-to-holder write was routed through the one funnel.
          // ── Grievance routing (THR-1298 slice 5) ──
          //
          // A harm does not become a drive unconditionally. The lifecycle decides —
          // one slot per agent, ambient victims get grudges rather than drives they
          // could never act on, dead victims pass the vendetta to their closest bond,
          // and deep chains stop. It applies the grudge writes and heat feeds itself;
          // what comes back is only whether a `pursues` edge is still owed, and to whom.
          let holderId = actor.id;
          let grievanceProperties: GrievanceEdgeProperties | undefined;
          if (minted.grievance) {
            const disposition = resolveGrievanceDisposition(
              graph,
              actor.id,
              { ...minted.grievance, sourceEventId: minted.mintedByEventId },
              tick,
            );
            if (!disposition.write) {
              // Settled without a drive. The source event still counts against its cap:
              // one razing must not re-offer itself to the same agent every pass just
              // because the first answer was a grudge.
              perEventMintCount.set(
                minted.mintedByEventId,
                (perEventMintCount.get(minted.mintedByEventId) ?? 0) + 1,
              );
              continue;
            }
            holderId = disposition.holderId;
            grievanceProperties = disposition.properties;
            if (disposition.endedEvent) newEvents.push(disposition.endedEvent);
            grievanceMintCount++;
            if (grievanceCulpritIds.length < MINT_TRACE_SAMPLE_CAP) {
              grievanceCulpritIds.push(disposition.properties.culpritAgentId);
            }
          }

          // ── Displacement (THR-1383) ──
          //
          // A vendetta may take a full mortal's secondary want. Read the holder's slots
          // fresh here rather than trusting `currentActiveCount`: the disposition above
          // may have *replaced* a standing grievance (freeing a slot on its own), and
          // succession may have moved the drive onto an heir whose slots this loop has
          // never counted. Only a grievance displaces; only the secondary yields; the
          // primary — the identity drive the calling reads — is never touched. A full
          // holder with no displaceable secondary (both slots vendettas cannot happen,
          // but a lone primary can) mints nothing and the event still counts against
          // its cap, so it does not re-offer itself every pass.
          if (grievanceProperties) {
            const holderActive = graph.getOutgoingEdges(holderId, 'pursues')
              .filter(e => (e.properties.status as string) === 'active');
            if (holderActive.length >= MAX_ACTIVE_AMBITIONS) {
              const yielding = holderActive.find(
                e => e.properties.priority === 'secondary' && e.properties.grievance !== true,
              );
              if (!yielding) {
                perEventMintCount.set(
                  minted.mintedByEventId,
                  (perEventMintCount.get(minted.mintedByEventId) ?? 0) + 1,
                );
                continue;
              }
              // A want with an ending row closes through the one writer, as **displaced**,
              // and its line names the new hand (THR-2283); any other keeps today's line.
              const displacedTabled = hasWantEndings(getAmbitionTemplateId(graph.getNode(yielding.target)));
              const displacedEnd = displacedTabled
                ? closeWant(graph, yielding, holderId, tick, 'displaced', {
                    door: 'displacement',
                    endedByEventId: minted.mintedByEventId,
                    extraProperties: { abandonedReason: 'displaced_by_grievance' },
                  })
                : undefined;
              if (!displacedTabled) {
                graph.updateEdge(yielding.id, {
                  properties: {
                    ...yielding.properties,
                    status: 'abandoned',
                    resolvedTick: tick,
                    abandonedReason: 'displaced_by_grievance',
                  },
                });
              }
              const displacedTemplateId = getAmbitionTemplateId(graph.getNode(yielding.target)) ?? yielding.target;
              const displacedName = (graph.getNode(yielding.target)?.properties.displayName as string | undefined)
                ?? displacedTemplateId;
              const holderName = graph.getNode(holderId)?.name ?? holderId;
              const culpritName = graph.getNode(grievanceProperties.culpritAgentId)?.name
                ?? grievanceProperties.culpritAgentId;
              const displacedTrace: Omit<AmbitionDisplacedTrace, 'id' | 'timestamp'> = {
                tick,
                category: 'ambition_displaced',
                summary: `${holderName} sets aside ${displacedName} for a vendetta against ${culpritName}`,
                agentId: holderId,
                displacedTemplateId,
                grievanceTemplateId: minted.templateId,
                culpritAgentId: grievanceProperties.culpritAgentId,
                harmMagnitude: grievanceProperties.harmMagnitude,
              };
              emitTrace(displacedTrace);
              // The one line the chronicle gets: the harm's own line carries the news;
              // this one names what it cost.
              if (displacedEnd?.event) {
                newEvents.push(displacedEnd.event);
              } else if (!displacedTabled) {
                newEvents.push({
                  id: nextAmbitionEventId(tick),
                  tick,
                  type: 'ambition_abandoned',
                  // alert-chronicle: ambition_abandoned
                  message: `${holderName} sets aside ${displacedName} — a vendetta against ${culpritName} takes its place.`,
                  significance: GRIEVANCE_DISPLACE_EVENT_SIGNIFICANCE,
                  actorId: holderId,
                  notification: { channel: 'alert', icon: 'dilemma' },
                });
              }
              displacedCount++;
              if (holderId === actor.id) currentActiveCount--;
            }
          }

          // Succession can move the drive onto a different agent, so priority is read
          // from whoever actually ends up holding it — not from the loop's own actor.
          const holderActiveCount = holderId === actor.id
            ? currentActiveCount
            : graph.getOutgoingEdges(holderId, 'pursues')
                .filter(e => (e.properties.status as string) === 'active').length;
          const priority: AmbitionPriority = holderActiveCount === 0 ? 'primary' : 'secondary';
          // THR-1348: the mint-to-holder write goes through the one funnel so a
          // world-minted drive reaches the spotlight pull. The edge it writes is
          // byte-identical to the inline write this replaced (`extraProperties` is
          // spread last, in the inline order) — pinned by
          // `ambitionAssignment-routing.test.ts`. A refusal here is fail-soft where
          // the inline `addEdge` would have thrown on a duplicate id.
          const softHeat = grievanceProperties || !hasWantEndings(minted.templateId)
            ? undefined
            : openingWantHeat(minted);
          const mintAssignment = assignAmbitionToActor(graph, holderId, minted.templateId, tick, {
            priority,
            extraProperties: {
              mintedByEventId: minted.mintedByEventId,
              mintedByLabel: minted.mintedByLabel,
              // Grievance state is edge-side, never node-side: ambition nodes are
              // shared per `templateId`, so two agents avenging different harms would
              // otherwise overwrite each other's culprit. This is the same reason
              // `mintedByEventId` lives here (THR-726).
              ...(grievanceProperties ?? {}),
              // A soft want with an ending row opens warm, so it can go cold (THR-2283,
              // widened to every event-born want by THR-2284): its N-of-M close is gone,
              // and cooling is now how it ends unanswered.
              ...(softHeat !== undefined ? { heat: softHeat } : {}),
            },
            seed: state.seed,
            busyActorIds,
            followedAgentIds,
            projects: strategicProjects,
            skipSpotlightPull: holderId === actor.id && actorPullSpent,
          });
          if (!mintAssignment.assigned) continue;
          if (mintAssignment.pull?.pulled) newEvents.push(mintAssignment.pull.event);
          // THR-2285: read after the assignment, which may have pulled the holder into
          // the spotlight. A holder who still does not decide carries it as a mood.
          {
            const holderNode = graph.getNode(holderId);
            if (!holderNode || !isAutonomousDecisionActor(holderNode)) {
              const ambitionNodeId = mintAssignment.ambitionNodeId ?? `ambition.${minted.templateId}`;
              const mintedEdge = graph.getOutgoingEdges(holderId, 'pursues').find(e => e.target === ambitionNodeId);
              if (mintedEdge && markWantAsMood(graph, mintedEdge.id)) {
                mintedAsMoodCount++;
                noteMoodAgent(holderId);
              }
            }
          }
          if (holderId === actor.id && spentSpotlightPull(mintAssignment)) actorPullSpent = true;

          // Minting is silent (desire is interior) — no tickEvent; aggregate trace only.
          mintedCount++;
          mintedByEventClass[minted.eventClass] = (mintedByEventClass[minted.eventClass] ?? 0) + 1;
          if (mintedSampleAgentIds.length < MINT_TRACE_SAMPLE_CAP) mintedSampleAgentIds.push(actor.id);
          perEventMintCount.set(minted.mintedByEventId, (perEventMintCount.get(minted.mintedByEventId) ?? 0) + 1);
          // Only the loop's own actor advances its bookkeeping. An heir's slot count is
          // re-read when the walk reaches them, and their pursued-template set is built
          // fresh there — crediting this actor for an edge somebody else holds would let
          // them mint a second drive this pass.
          if (holderId === actor.id) {
            existingTemplateIds.add(minted.templateId);
            currentActiveCount++;
          }
        }
      }

      if (currentActiveCount < MAX_ACTIVE_AMBITIONS) {
        // THR-1658 D4: a descent drive goes only to a mortal who already decides — it
        // must never be the want that spotlight-pulls someone into the deciding tier.
        // Filtered before selection, so no other template's draw moves.
        const liveActor = graph.getNode(actor.id);
        const isDecider = !!liveActor && isAutonomousDecisionActor(liveActor);
        const availableTemplates = AMBITION_TEMPLATES.filter(
          t => !existingTemplateIds.has(t.id) && (!t.requiresDescent || isDecider),
        );

        if (availableTemplates.length > 0) {
          const slotsNeeded = MAX_ACTIVE_AMBITIONS - currentActiveCount;
          const seed = state.seed + tick + actor.id.length;
          const assignments = assignInitialAmbitions(availableTemplates, agentSnapshot, seed);

          for (const assignment of assignments.slice(0, slotsNeeded)) {
            // THR-1348: the re-evaluation write goes through the one funnel — node
            // find-or-create and `pursues` edge, byte-identical to the inline write
            // this replaced (the explicit `priority` keeps the selection's own
            // primary/secondary, exactly as before). The spotlight pull runs inside.
            const reevalAssignment = assignAmbitionToActor(graph, actor.id, assignment.templateId, tick, {
              priority: assignment.priority,
              seed: state.seed,
              busyActorIds,
              followedAgentIds,
              projects: strategicProjects,
              skipSpotlightPull: actorPullSpent,
              // THR-1658: a descent drive names the blood it comes from on its edge,
              // which the intent line reads as "Because of the old blood of …".
              ...(templateRequiresDescent(assignment.templateId)
                ? { mintedByLabel: oldBannerLabel(graph, agentSnapshot.descentCultureIds) }
                : {}),
            });
            if (!reevalAssignment.assigned) continue;
            if (reevalAssignment.pull?.pulled) newEvents.push(reevalAssignment.pull.event);
            if (spentSpotlightPull(reevalAssignment)) actorPullSpent = true;

            const template = AMBITION_TEMPLATES.find(t => t.id === assignment.templateId);
            const prose = resolveAmbitionProseFor(template?.selectionProse[0]
              ?? `${actor.name} takes up a new ambition: ${assignment.templateId}`, graph, actor.id);

            // A new drive is the calling's most volatile input (THR-1299 slice 5).
            {
              const callingChange = recomputeCalling(graph, actor.id, tick, 'ambition_change');
              if (callingChange?.event) newEvents.push(callingChange.event);
            }

            newEvents.push({
              id: nextAmbitionEventId(tick),
              tick,
              type: 'ambition_assigned',
              message: prose,
              significance: 0.5,
              actorId: actor.id,
              notification: { channel: 'toast' },
            });

            emitTrace({
              tick,
              category: 'ambition_progress',
              summary: `${actorLabel} assigned ambition ${assignment.templateId} (${assignment.priority})`,
              actorId: actor.id,
              templateId: assignment.templateId,
              result: 'assigned',
              priority: assignment.priority,
              ...bondsScoredFor(template, agentSnapshot),
            });
          }
        }
      }
    }
  }

  // ── Cooling lines, thinned (THR-2284) ──
  if (coolingClosures.length > 0) newEvents.push(...groupCoolingLines(graph, coolingClosures, tick));

  // ── Aggregate residence trace — ONE per tick, never per-agent (THR-822) ──
  // Same typed-const discipline as the mint trace below: an inline literal hits the
  // emitTrace Omit-collapse trap and silently drops the union-member fields.
  if (actors.length > 0) {
    const residenceTrace: Omit<AgentResidenceTrace, 'id' | 'timestamp'> = {
      tick,
      category: 'agent_residence',
      summary:
        `Residence observed for ${actors.length} agent(s): ` +
        `${residenceCounts.moved} moved, ${residenceCounts['first-sighting']} first-seen, ` +
        `${residenceCounts.unchanged} settled, ${residenceCounts['no-position']} unplaced`,
      observed: actors.length,
      moved: residenceCounts.moved,
      firstSightings: residenceCounts['first-sighting'],
      unchanged: residenceCounts.unchanged,
      noPosition: residenceCounts['no-position'],
    };
    emitTrace(residenceTrace);
  }

  // ── Aggregate mint trace — ONE per tick, never per-agent (THR-726) ──
  // Typed const (not an inline literal) sidesteps the emitTrace Omit-collapse trap,
  // which strips union-member-specific fields — same pattern as encounterEventNode.
  if (mintedCount > 0) {
    const mintTrace: Omit<AmbitionMintedTrace, 'id' | 'timestamp'> = {
      tick,
      category: 'ambition_minted',
      summary: `World minted ${mintedCount} ambition(s) from events this tick`,
      mintedCount,
      byEventClass: mintedByEventClass,
      sampleAgentIds: mintedSampleAgentIds,
      grievanceCount: grievanceMintCount,
      sampleCulpritAgentIds: grievanceCulpritIds,
      displacedCount,
    };
    emitTrace(mintTrace);
  }

  // ── Aggregate mood trace — ONE per pass, never per agent (THR-2285) ──
  if (mintedAsMoodCount + quietedCount + kindledCount > 0) {
    const moodTrace: Omit<WantMoodTrace, 'id' | 'timestamp'> = {
      tick,
      category: 'want_mood',
      summary: `Moods this pass: ${mintedAsMoodCount} minted as moods, ${quietedCount} quieted, ${kindledCount} kindled`,
      mintedAsMood: mintedAsMoodCount,
      quieted: quietedCount,
      kindled: kindledCount,
      sampleAgentIds: moodSampleAgentIds,
    };
    emitTrace(moodTrace);
  }

  // ── Aggregate spotlight-pull trace — ONE per tick (THR-1348) ──
  flushSpotlightPullTrace();

  if (newEvents.length === 0) return {};

  return {
    tickEvents: [...state.tickEvents, ...newEvents],
  };
}
