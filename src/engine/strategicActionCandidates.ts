// src/engine/strategicActionCandidates.ts
//
// Generate ambition-driven strategic candidates from active ambitions + world state.
// Pure function: returns candidates and rejections, never mutates the graph.
//
// NFP #2 (Inspectability): Returns rejection reasons alongside valid candidates.
// NFP #3 (Determinism): Uses the provided seeded RNG for all tie-breaking.
// NFP #4 (Fail-soft): Missing targets → rejection, not crash.

import type { WorldGraph } from './graph';
import type { GraphNode } from '../types/graph';
import type {
  StrategicActionCandidate,
  StrategicActionTemplate,
  StrategicCandidateRejection,
  StrategicGenerationReason,
  StrategicRuntimeState,
} from '../types/strategicAction';
import type { AmbitionStrategicProfile } from '../types/strategicAction';
import type { AmbitionTemplate } from '../types/ambition';
import { AMBITION_TEMPLATES } from '../data/ambition-templates';
import { GRIEVANCE_AMBITION_TEMPLATES } from '../data/ambition-templates';
import { MERCHANT_STRATEGIC_TEMPLATES } from '../data/strategic-packs/merchantStrategicPack';
import { BUILDER_STRATEGIC_TEMPLATES } from '../data/strategic-packs/builderStrategicPack';
import { SCHOLAR_STRATEGIC_TEMPLATES } from '../data/strategic-packs/scholarStrategicPack';
import { ZEALOT_STRATEGIC_TEMPLATES } from '../data/strategic-packs/zealotStrategicPack';
import { COURT_STRATEGIC_TEMPLATES } from '../data/strategic-packs/courtStrategicPack';
import { WARLORD_STRATEGIC_TEMPLATES } from '../data/strategic-packs/warlordStrategicPack';
import { WANDERER_STRATEGIC_TEMPLATES } from '../data/strategic-packs/wandererStrategicPack';
import { FACTORY_STRATEGIC_TEMPLATES } from '../data/strategic-packs/factory/index';
import {
  STRATEGIC_MAX_CANDIDATES_PER_ACTOR,
  STRATEGIC_MAX_CANDIDATES_PER_AMBITION,
  UNDERTAKING_MAX_ACTIVE_PER_ACTOR,
  CONTROL_STANCES_MAX_PER_ACTOR,
  STRATEGIC_VERB_IMPACT,
  STRATEGIC_VERB_IMPACT_DEFAULT,
  STRATEGIC_TARGET_SCAN_CAPS,
  STRATEGIC_TARGET_UNRESOLVED_HEX_DISTANCE,
  STRATEGIC_RECENT_DUPLICATE_WINDOW_TICKS,
} from '../data/strategic-action-constants';
import { emitTrace } from './traceBuffer';
import { getAgentLocationId, getFactionMembershipEdges } from './graphQueries';
import { resolveLocationToHex } from './encounterAwareness';
import { hexDistance } from '../lib/hexMath';
import { scoreRoutePairBalance, ROUTE_FORMATION_BALANCE_BIAS } from './tradeRoute';
import { resolveDurableActorLocation } from './tradeRouteOps';
import { getPlaceNodes } from './sublocationShape';
import { getGroupKind } from './groupShape';
import { getGroupPosition } from './groups/groupQueries';
import type { ReachDomain } from '../types/traits';
import { findEligibleApprentices, MENTORSHIP_TEMPLATE_ID } from './mentorshipUndertaking';
import { evaluateRemoteAnchorGate, ANCHOR_CAST_KEY } from './binding/remoteAnchor';
import type { UndertakingObjectHandle, UndertakingObjectTypeId } from '../types/strategicAction';
import {
  getUndertakingObjectType,
  eligibilityRefusal,
  enumerateObjectHandles,
  resolveObjectOwners,
  objectPlaceNodeId,
} from '../data/undertaking-objects';
import { ownershipOf, ownershipSatisfies, readObjectTier } from './undertakingResolver';
import { getCellTemplate, isCellTemplateId } from '../data/undertaking-cells';
import { UNDERTAKING_MODEL, UNDERTAKING_DEFAULT_TIER, UNDERTAKING_MAX_CANDIDATES_PER_CELL, MENTORSHIP_AMBITION_CATEGORIES, type UndertakingModel } from '../data/strategic-action-constants';
import { deriveDivisionCells, rotateForTick } from './divisionRule';
import type { AmbitionStrategicProfile as StrategicProfileForCells } from '../types/strategicAction';
import { evaluateMotiveGate, activeGrievanceCulprit, resolveTargetOwners } from './undertakingMotive';
import { computeReachShare } from './domainCapability';
import { isAutonomousDecisionActor } from './decisionTier';
import { CLUE_LEAD_SURVEY_CANDIDATES_MAX, CLUE_LEAD_SURVEY_PULL_MULT } from './ruins/constants';
import { hasFoundPlace, isLeadSpent } from './ruins/delveRoad';

// ─── Template Registry ──────────────────────────────────────────────
// All strategic templates by ID. Scales as new packs are added.

const TEMPLATE_REGISTRY = new Map<string, StrategicActionTemplate>();
const ALL_PACKS: readonly (readonly StrategicActionTemplate[])[] = [
  MERCHANT_STRATEGIC_TEMPLATES,
  BUILDER_STRATEGIC_TEMPLATES,
  SCHOLAR_STRATEGIC_TEMPLATES,
  ZEALOT_STRATEGIC_TEMPLATES,
  COURT_STRATEGIC_TEMPLATES,
  WARLORD_STRATEGIC_TEMPLATES,
  WANDERER_STRATEGIC_TEMPLATES,
  // The undertaking factory's output (THR-1300 slice 3) — compiled packages, never a
  // hand-written pack. Joined last so a factory template cannot shadow an authored id.
  FACTORY_STRATEGIC_TEMPLATES,
];
for (const pack of ALL_PACKS) {
  for (const t of pack) {
    TEMPLATE_REGISTRY.set(t.id, t);
  }
}

export function getStrategicTemplate(id: string): StrategicActionTemplate | undefined {
  // Cells are resolvable by id at all times (a project started under the cells model
  // must always find its template); they are walked only under that model.
  return TEMPLATE_REGISTRY.get(id) ?? getCellTemplate(id);
}

/**
 * The work ids an ambition profile offers under a model (THR-1392 slice 2) — the one
 * reader every consumer of `strategicProfile.templateIds` goes through. Under `cells`
 * (THR-1403, the flip) a profile offers its hand-listed cells and nothing else: the
 * authored templates are absorbed by cells, and the rest of a mortal's spread is
 * derived by the division rule at the board (`deriveDivisionCells`), which needs the
 * actor and so cannot live in this static read.
 */
export function profileWorkIds(profile: StrategicProfileForCells, model: UndertakingModel = UNDERTAKING_MODEL): readonly string[] {
  if (model !== 'cells') return profile.templateIds;
  return profile.cells ?? [];
}

/**
 * Cells already traced unreachable in this world — once per world per cell (NFP #2:
 * a cell nobody can ever take is the new "variant that never fires", and one line
 * says it). Keyed weakly on the graph so a new world starts clean and nothing leaks.
 */
const CELLS_TRACED_UNREACHABLE = new WeakMap<WorldGraph, Set<string>>();

function traceCellUnreachableOnce(
  graph: WorldGraph,
  template: StrategicActionTemplate,
  reason: 'no_object_exists' | 'no_owned_object',
  tick: number,
): void {
  if (!template.undertakingVerb || !template.objectTypeId) return;
  let seen = CELLS_TRACED_UNREACHABLE.get(graph);
  if (!seen) { seen = new Set(); CELLS_TRACED_UNREACHABLE.set(graph, seen); }
  const key = `${template.id}:${reason}`;
  if (seen.has(key)) return;
  seen.add(key);
  emitTrace({
    category: 'undertaking_cell_unreachable',
    tick,
    verb: template.undertakingVerb,
    objectTypeId: template.objectTypeId,
    reason,
    summary: `${template.id}: ${reason === 'no_object_exists' ? 'no object of the type exists' : 'no object under the ownership rule'}`,
  });
}

export function getAllStrategicTemplates(): StrategicActionTemplate[] {
  return Array.from(TEMPLATE_REGISTRY.values());
}

// ─── Candidate Generation ───────────────────────────────────────────

export interface StrategicCandidateGenerationResult {
  candidates: StrategicActionCandidate[];
  rejections: StrategicCandidateRejection[];
}

/**
 * Generate strategic action candidates for an actor based on their active ambitions.
 *
 * @param graph - World graph
 * @param actorId - The actor to generate candidates for
 * @param activeAmbitionTemplateIds - Template IDs of the actor's active ambitions
 * @param strategicState - Current runtime state (projects, controls, history)
 * @param tick - Current game tick
 * @param rng - Seeded PRNG for deterministic tie-breaking
 */
/**
 * The generation gates a review start may skip (THR-1300 slice 2) — a closed list.
 * `ambition_profile` is satisfied by the caller passing the ambitions whose profiles
 * name the template; `active_cap` and `motive_gate` are skipped inside the walk.
 */
export type ReviewBypassableGate = 'ambition_profile' | 'active_cap' | 'motive_gate';

/**
 * A review start's narrowing of the ordinary walk (THR-1300 slice 2). The walk is
 * the same — same helpers, same refusals, same candidate shape — restricted to one
 * template, with the named gates skipped and, for a destroy, the targets ordered so
 * one with an owner comes first: a destroy with no victim is the vacuous proof the
 * live-proof stage must not launder.
 */
export interface ReviewCandidateOptions {
  readonly templateId: string;
  readonly targetId?: string;
  readonly bypass: ReadonlySet<ReviewBypassableGate>;
  readonly preferOwnedTarget: boolean;
}

/** Ambition template ids whose strategic profile names `templateId` — the third registration, read back. */
export function profiledAmbitionIdsFor(templateId: string, model: UndertakingModel = UNDERTAKING_MODEL): string[] {
  return [...AMBITION_TEMPLATES, ...GRIEVANCE_AMBITION_TEMPLATES]
    .filter(a => a.strategicProfile && profileWorkIds(a.strategicProfile, model).includes(templateId))
    .map(a => a.id);
}

/** How many places this actor holds by a live control stance (`CONTROL_STANCES_MAX_PER_ACTOR`). */
export function controlStancesHeld(strategicState: StrategicRuntimeState | undefined, actorId: string): number {
  return strategicState?.controls.filter(c => c.actorId === actorId && c.active).length ?? 0;
}

export function generateStrategicCandidates(
  graph: WorldGraph,
  actorId: string,
  activeAmbitionTemplateIds: string[],
  strategicState: StrategicRuntimeState | undefined,
  tick: number,
  rng: () => number,
  review?: ReviewCandidateOptions,
  /** The undertaking model to walk under; defaults to the flag. A test may pass `cells`. */
  model: UndertakingModel = UNDERTAKING_MODEL,
): StrategicCandidateGenerationResult {
  const candidates: StrategicActionCandidate[] = [];
  const rejections: StrategicCandidateRejection[] = [];

  const actor = graph.getNode(actorId);
  if (!actor) return { candidates, rejections };

  const locationId = getAgentLocationId(graph, actorId);
  if (!locationId) return { candidates, rejections };

  const actorHex = resolveLocationToHex(graph, locationId);

  // Source endpoint for route-formation balance scoring. getAgentLocationId returns
  // the same `located_at` target that createTradeRoute uses as the route's source,
  // so the bias reads the exact node the route would form from (fail-soft: undefined
  // → zero bias). Fetched once per actor since it is constant across candidates.
  const sourceLocationNode = graph.getNode(locationId);

  // A mortal's hands: how many undertakings they already have running (THR-1387).
  // Counted once per actor, before the template walk, so every template this pass
  // sees the same number. Read from the accumulated strategic state the caller
  // passes — the same source `project_already_active` reads — so a start earlier in
  // the same tick counts.
  const activeCount = strategicState?.projects.filter(
    p => p.actorId === actorId && p.status === 'active',
  ).length ?? 0;
  const stanceCount = controlStancesHeld(strategicState, actorId);

  // A held lead is a reason to look (THR-1663, seeded things stay alive S2). The
  // ruins of the actor's live leads, freshest first, ride ahead of the survey cell's
  // proximity cap; a survey of one scores `CLUE_LEAD_SURVEY_PULL_MULT` on the board.
  const leadRuinIds = heldLeadRuinIds(graph, actorId, tick);
  const leadRuinSet = new Set(leadRuinIds);
  /** Lead ruins some walk already proposed a survey of. */
  const leadRuinsProposed = new Set<string>();

  // Collect active ambitions with strategic profiles. `leadOnly` is the one extra pass
  // below: the survey cell walked for the lead ruins alone, under an ambition that
  // did not list it.
  const walkAmbition = (ambitionTemplateId: string, leadOnly: boolean): void => {
    const ambitionTemplate = findAmbitionTemplate(ambitionTemplateId);
    if (!ambitionTemplate?.strategicProfile) return;
    // The lead pass may add one candidate per lead beyond the per-actor cap — that is
    // its point: a lead is a reason on top of the ordinary spread, not inside it.
    const actorCap = STRATEGIC_MAX_CANDIDATES_PER_ACTOR + (leadOnly ? CLUE_LEAD_SURVEY_CANDIDATES_MAX : 0);

    const profile = ambitionTemplate.strategicProfile;
    let ambitionCandidateCount = 0;
    // THR-2279 — revenge strikes the culprit first. Walking a grievance with a living
    // culprit, targets the culprit holds or commands ride ahead of the rest (so the
    // per-template cap keeps them) and the motive gate names the culprit as the victim.
    const culpritId = leadOnly ? undefined : activeGrievanceCulprit(graph, actorId, ambitionTemplateId);

    // THR-1403: under `cells` the mortal's spread is the division rule's derivation
    // (category × leading Reaches) with the profile's hand list added on top; rotated
    // by tick and actor so the per-actor cap starves no cell by list position. The
    // per-ambition cap below is a template-model lever — cells enumerate by object.
    const workIds = leadOnly
      ? [LEAD_SURVEY_CELL_ID]
      : model === 'cells'
      ? rotateForTick([...new Set([...deriveDivisionCells(actor, ambitionTemplate.category), ...profileWorkIds(profile, model)])], tick, actorId)
      : [...profileWorkIds(profile, model)];
    // Mentorship is its own initiative, not a cell: it rides ahead of the spread for the
    // ambition categories that used to list it (first, so the per-actor cap never
    // starves it behind a dozen cells), and keeps its apprentice gate.
    if (!leadOnly && model === 'cells' && MENTORSHIP_AMBITION_CATEGORIES.includes(ambitionTemplate.category)) workIds.unshift(MENTORSHIP_TEMPLATE_ID);
    for (const templateId of workIds) {
      const isCell = isCellTemplateId(templateId);
      if (!isCell && ambitionCandidateCount >= STRATEGIC_MAX_CANDIDATES_PER_AMBITION) break;
      if (candidates.length >= actorCap) break;

      const template = getStrategicTemplate(templateId);
      if (!template) {
        rejections.push({ templateId, reason: 'template_not_found' });
        continue;
      }

      // At the cap, no undertaking is offered at all — refused here, at proposal,
      // never by marking the mortal busy (the substrate plan's addendum: an
      // undertaking runs beside encounters, and the busy-gate would stop those too).
      // Checked before every other gate so the refusal names the real reason: a
      // mortal at the cap with a valid target is refused for the cap, not for the
      // target. Same shape as `no_eligible_apprentice` — a decision nobody can act
      // on is not a decision (THR-1292 §3).
      if (review && templateId !== review.templateId) continue;
      if (activeCount >= UNDERTAKING_MAX_ACTIVE_PER_ACTOR && !review?.bypass.has('active_cap')) {
        rejections.push({ templateId, reason: `active_cap:${activeCount}` });
        continue;
      }

      // One actor holds only so many places by a stance (`CONTROL_STANCES_MAX_PER_ACTOR`).
      if (template.executionMode === 'claim_control' && stanceCount >= CONTROL_STANCES_MAX_PER_ACTOR && !review?.bypass.has('active_cap')) {
        rejections.push({ templateId, reason: `stance_cap:${stanceCount}` });
        continue;
      }

      // Check resource affordability
      if (template.resourceHint?.reachFloor) {
        const unmet = checkReachFloors(graph, actor, template.resourceHint.reachFloor);
        if (unmet) {
          rejections.push({ templateId, reason: `reach_floor_unmet:${unmet}` });
          continue;
        }
      }

      // Check if actor already has an active project for this template
      if (strategicState?.projects.some(
        p => p.actorId === actorId && p.templateId === templateId && p.status === 'active',
      )) {
        rejections.push({ templateId, reason: 'project_already_active' });
        continue;
      }

      // A mentorship with nobody to teach is not a decision (THR-1292 §3).
      // Mirrors the THR-1286 control gate: refuse at proposal time rather than
      // starting an undertaking the bootstrap must immediately fail. The retired
      // pipeline checked eligibility here *and* again in the phase, from two
      // copies that had already drifted — this is the single copy.
      if (template.id === MENTORSHIP_TEMPLATE_ID
        && findEligibleApprentices(graph, actorId).length === 0) {
        rejections.push({ templateId, reason: 'no_eligible_apprentice' });
        continue;
      }

      // Find valid targets. For the `object` rule (THR-1392) the handle each target
      // stands for rides beside the node — an edge object has no node of its own.
      const objectHandles = new Map<string, UndertakingObjectHandle>();
      const objectSweep = { enumerated: 0 };
      const leadSurvey = templateId === LEAD_SURVEY_CELL_ID && leadRuinIds.length > 0;
      let targets = leadOnly
        ? leadSurveyTargets(graph, actorId, template, leadRuinIds.filter(id => !leadRuinsProposed.has(id)), objectHandles)
        : findValidTargets(graph, actorId, template, locationId, actorHex, objectHandles, objectSweep, tick,
          leadSurvey ? leadRuinIds : undefined, template.motiveGate?.length ? culpritId : undefined);
      if (review?.targetId) targets = targets.filter(t => t.id === review.targetId);
      if (culpritId && template.motiveGate?.length) {
        const culpritHeld = new Map(targets.map(t => [t.id, targetHeldBy(graph, template, t.id, objectHandles.get(t.id), culpritId)]));
        targets = [...targets].sort((a, b) => Number(culpritHeld.get(b.id)) - Number(culpritHeld.get(a.id)));
      }
      if (review?.preferOwnedTarget) {
        // Owned first, stable otherwise: the motive gate already knows how to count
        // owners, so the ordering reads the same answer it would refuse on.
        const owned = new Map(targets.map(t => [t.id, evaluateMotiveGate(graph, actorId, t.id, template).ownerCount > 0]));
        targets = [...targets].sort((a, b) => Number(owned.get(b.id)) - Number(owned.get(a.id)));
      }
      if (targets.length === 0) {
        if (template.targetRule.type === 'object') {
          // The cell's own refusal (THR-1392): distinguishes a world with no such
          // object from one where every object of the type fails the ownership rule.
          traceCellUnreachableOnce(graph, template, objectSweep.enumerated === 0 ? 'no_object_exists' : 'no_owned_object', tick);
          rejections.push({ templateId, reason: `no_object_in_range:${template.targetRule.objectTypeId}` });
        } else {
          rejections.push({ templateId, reason: 'no_valid_targets' });
        }
        continue;
      }

      // Generate a candidate for the best targets (cap per-template to ensure variety).
      // A cell takes its own per-cell cap and ignores the per-ambition one (THR-1403).
      const maxPerTemplate = isCell
        ? UNDERTAKING_MAX_CANDIDATES_PER_CELL
        : Math.min(2, Math.max(1, Math.floor(STRATEGIC_MAX_CANDIDATES_PER_AMBITION / Math.max(1, workIds.length))));
      let templateCandidateCount = 0;
      for (const target of targets) {
        if (templateCandidateCount >= maxPerTemplate) break;
        if (!isCell && ambitionCandidateCount >= STRATEGIC_MAX_CANDIDATES_PER_AMBITION) break;
        if (candidates.length >= actorCap) break;

        // Check variety: skip if recent history has this template+target combo.
        //
        // THR-1442: this is also the control re-claim cooldown. `retireControl` writes a
        // collapse into history under the stance's own actor/template/target, so a
        // collapsed stance matches here and is refused for the window — the protection
        // THR-1286's dedicated `evaluateControlClaimGate` duplicated at 30 ticks before
        // THR-1303 deleted it as unreachable. Measured across three seeds: zero
        // re-claims inside the window in 102 collapses, and one seed's minimum gap is
        // exactly the window. See `STRATEGIC_RECENT_DUPLICATE_WINDOW_TICKS`.
        const recentDuplicate = strategicState?.history.some(
          h => h.actorId === actorId
            && h.templateId === templateId
            && h.targetNodeId === target.id
            && (tick - h.tick) < STRATEGIC_RECENT_DUPLICATE_WINDOW_TICKS,
        );
        if (recentDuplicate) {
          rejections.push({ templateId, reason: `recent_duplicate:${target.id}` });
          continue;
        }


        // A destroy verb needs a reason (THR-1297 §2). Refused at proposal time, for
        // the same reason as the two gates below it: an undertaking nobody can justify
        // is not a decision, and a razing with no quarrel behind it teaches the player
        // that the world's violence is weather. The gate is opt-in — a template with
        // no `motiveGate` passes untouched, which is every template but the raid.
        //
        // The refusal reaches a trace through the board trace's `refusals` field
        // rather than a trace of its own — the same route `no_eligible_apprentice`
        // takes, and one the plan's "no new trace categories" rule already assumes.
        // A second synthetic board trace per refused target would double-report the
        // same fact and describe a board (`candidatesGenerated: 0`) that never existed.
        //
        // Two reasons, not one: "nobody holds this" and "the actor has no quarrel with
        // whoever does" are different worlds and want different fixes. Both share the
        // `no_motive` prefix so a sweep can match either.
        const objectHandle = objectHandles.get(target.id);

        // THR-1438: eligibility, after the ownership rule and before the motive gate.
        // Ownership answers "whose is it"; this answers "is this actor in a position to
        // do this at all" — a mutineer needs a company already coming apart, a coup
        // needs the claimant inside the army's faction. Refused on the board by name,
        // never silently, so a cell nobody can start is a measurement rather than a
        // hole (`ineligible:cohesion_holds:...` reads very differently from a cell that
        // found no target).
        //
        // THR-1617: a `create` cell has no object yet — its target is the *site*
        // (`CREATE_SITE_RULE`), so no object handle rides beside it and, before this,
        // no create hook was ever consulted. The site stands in as the handle, the same
        // node the resolver's `ctx.handle` names at completion, so a precondition about
        // the maker (a non-caster cannot learn a spell) refuses here rather than after
        // ~40 ticks of work.
        const eligibilityHandle: UndertakingObjectHandle | undefined = objectHandle
          ?? (template.cellVariant === 'create' ? { kind: 'node', nodeId: target.id } : undefined);
        if (eligibilityHandle && template.cellVariant && template.objectTypeId) {
          const type = getUndertakingObjectType(template.objectTypeId);
          const refusal = type
            ? eligibilityRefusal(graph, type, template.cellVariant, actorId, eligibilityHandle, tick)
            : null;
          if (refusal) {
            rejections.push({ templateId, reason: `ineligible:${refusal}:${target.id}` });
            continue;
          }
        }

        const motiveGate = evaluateMotiveGate(graph, actorId, target.id, template, objectHandle, culpritId);
        // THR-1436: a gate the object type waived (the cure for an ally) is recorded on
        // the board beside the refusals, so a skipped gate is as inspectable as a
        // refused one. The candidate is kept — this entry is a note, not a rejection.
        if (motiveGate.exempt) rejections.push({ templateId, reason: `gate_exempt:${motiveGate.exempt}` });
        if (!motiveGate.allowed && !review?.bypass.has('motive_gate')) {
          const reason = motiveGate.ownerCount === 0
            ? `no_motive_unowned:${target.id}`
            : `no_motive:${target.id}`;
          rejections.push({ templateId, reason });
          continue;
        }

        // THR-2031 — an artifact carries no hex of its own; read it through its bearer or
        // `lies_at` so a far relic is priced by travel and shows on the project overlay.
        const targetHex = target.type === 'artifact'
          ? resolveTargetHex(graph, target)
          : resolveLocationToHex(graph, target.id);
        const travelDist = actorHex && targetHex
          ? hexDistance(actorHex, targetHex)
          : 0;

        // A remote undertaking must reach through something the agent commands
        // (THR-1296 §6). Refused at proposal time, exactly like `no_eligible_apprentice`
        // above and for the same reason: an undertaking nobody can foot is not a
        // decision, and starting one only to stall it at the first checkpoint teaches
        // the player that their armies are decorative.
        const anchorGate = evaluateRemoteAnchorGate(
          graph, actorId, targetHex, travelDist, template.remote === true,
        );
        if (!anchorGate.allowed) {
          rejections.push({ templateId, reason: `no_remote_anchor:${target.id}` });
          emitTrace({
            category: 'binding_decision',
            tick,
            agentId: actorId,
            projectId: `candidate_${templateId}_${target.id}`,
            castKey: ANCHOR_CAST_KEY,
            stepIndex: 0,
            mode: 'refused',
            refusedReason: 'no_remote_anchor',
            rows: [],
            rowsConsidered: 0,
            summary:
              `${templateId} → ${target.id} refused: ${travelDist} hexes from ${actorId}, ` +
              'no commanded entity within anchor range of the site',
          });
          continue;
        }

        const generationReason = determineGenerationReason(
          template, profile, strategicState, actorId, target.id,
        );

        const candidate: StrategicActionCandidate = {
          candidateId: `strat_${templateId}_${target.id}_${tick}`,
          templateId,
          ambitionId: ambitionTemplateId,
          actorId,
          verb: template.verb,
          executionMode: template.executionMode,
          behaviorFamily: template.behaviorFamily,
          displayName: template.displayName,
          targetNodeId: target.id,
          targetHex: targetHex ?? undefined,
          // The object the cell acts on (THR-1392); absent on every legacy rule. A
          // `found` cell's handle is its site — the object does not exist yet.
          objectHandle: objectHandle ?? (template.undertakingVerb === 'create' && template.objectTypeId ? { kind: 'node', nodeId: target.id } : undefined),
          objectTypeId: template.objectTypeId ?? (objectHandle && template.targetRule.type === 'object'
            ? template.targetRule.objectTypeId as UndertakingObjectTypeId
            : undefined),
          // The object's tier at proposal (slice 2): difficulty and payoff scale on it.
          // A found cell's object has no tier yet; it takes the default without a trace.
          objectTier: objectHandle && template.targetRule.type === 'object'
            ? readObjectTier(graph, getUndertakingObjectType(template.targetRule.objectTypeId)!, objectHandle, tick)
            : template.undertakingVerb === 'create' && template.objectTypeId ? UNDERTAKING_DEFAULT_TIER : undefined,
          anchorNodeId: anchorGate.anchorNodeId,
          // The victim the motive gate already named (THR-1298). Stamped here because
          // this is the one point where the gate's answer is still in scope — by
          // completion time the undertaking has mutated the very ownership this was
          // read from, so re-deriving it there reads the world after the harm.
          victimAgentId: motiveGate.ownerId,
          ...(leadSurvey && leadRuinSet.has(target.id) ? { leadPull: CLUE_LEAD_SURVEY_PULL_MULT } : {}),
          scoreComponents: {
            ambitionAlignment: computeAmbitionAlignment(template, profile),
            blockerRelief: 0, // Computed in scoring phase with full context
            worldImpact: Math.min(1, computeWorldImpact(template)
              + computeRouteFormationBias(template, sourceLocationNode, target)),
            catalystValue: template.catalystEncounterIds?.length ? 0.5 : 0,
            roleFit: computeRoleFit(graph, actor, template),
            travelPenalty: Math.min(1, travelDist / 10),
            varietyPenalty: 0, // Computed in scoring phase with board context
          },
          finalScore: 0, // Computed by strategicActionScoring
          generationReason,
        };

        candidates.push(candidate);
        if (candidate.leadPull !== undefined) leadRuinsProposed.add(target.id);
        ambitionCandidateCount++;
        templateCandidateCount++;
      }
    }
  };

  for (const ambitionTemplateId of activeAmbitionTemplateIds) walkAmbition(ambitionTemplateId, false);

  // The lead pass (THR-1663): a deciding mortal holding a lead walks the survey cell
  // for that lead's ruin even when no active ambition lists the cell — one extra
  // candidate per unproposed lead, never the whole Location sweep. It rides under the
  // first ambition with a strategic profile, the one the board will credit it to.
  if (!review && leadRuinIds.some(id => !leadRuinsProposed.has(id)) && isAutonomousDecisionActor(actor)) {
    const host = activeAmbitionTemplateIds.find(id => findAmbitionTemplate(id)?.strategicProfile);
    if (host) walkAmbition(host, true);
  }

  return { candidates, rejections };
}

/**
 * Whether `ownerId` holds or commands the target (THR-2279). Asks the motive gate's own
 * owner reader (with only that owner preferred and the gate forced), so the ordering
 * reads the same answer the gate would license on. Fail-soft: `false`.
 */
function targetHeldBy(
  graph: WorldGraph,
  template: StrategicActionTemplate,
  targetId: string,
  objectHandle: UndertakingObjectHandle | undefined,
  ownerId: string,
): boolean {
  try {
    if (objectHandle) {
      const type = template.targetRule.type === 'object' ? getUndertakingObjectType(template.targetRule.objectTypeId) : undefined;
      if (type) return resolveObjectOwners(graph, type, objectHandle).includes(ownerId);
      if (objectHandle.kind !== 'node') return false;
      return resolveTargetOwners(graph, objectHandle.nodeId).includes(ownerId);
    }
    return resolveTargetOwners(graph, targetId).includes(ownerId);
  } catch {
    return false;
  }
}

/** The survey cell a held lead draws its holder to (THR-1663). */
export const LEAD_SURVEY_CELL_ID = 'cell.observe.location';

/**
 * The ruins of an actor's live leads (unconsumed `knows_clue_of`), freshest first —
 * ties broken on edge id (NFP #3) — capped at `CLUE_LEAD_SURVEY_CANDIDATES_MAX`. A
 * lead whose ruin is gone is skipped and left for decay (fail-soft). A *spent* lead
 * (THR-1702: `located` on a site no delve can ever enter), or any lead on such a site the
 * holder has already found (`knows_of.foundTick`), is left out too: its climb is over, so
 * it pulls nobody back. Exported for tests.
 */
export function heldLeadRuinIds(graph: WorldGraph, actorId: string, tick: number): string[] {
  try {
    const seen = new Set<string>();
    return graph.getOutgoingEdges(actorId, 'knows_clue_of')
      .filter(e => e.properties?.consumed !== true && graph.getNode(e.target)?.type === 'location'
        && !isLeadSpent(graph, e, tick) && !hasFoundPlace(graph, actorId, e.target, tick))
      .sort((a, b) =>
        (Number(b.properties?.discoveredTick ?? 0) - Number(a.properties?.discoveredTick ?? 0))
        || a.id.localeCompare(b.id))
      .map(e => e.target)
      .filter(id => (seen.has(id) ? false : (seen.add(id), true)))
      .slice(0, CLUE_LEAD_SURVEY_CANDIDATES_MAX);
  } catch {
    return [];
  }
}

/**
 * The lead pass's targets: the lead ruins themselves, under the cell's own object type
 * and ownership rule, without enumerating every Location (THR-1663).
 */
function leadSurveyTargets(
  graph: WorldGraph,
  actorId: string,
  template: StrategicActionTemplate,
  ruinIds: readonly string[],
  objectHandles: Map<string, UndertakingObjectHandle>,
): GraphNode[] {
  const rule = template.targetRule;
  if (rule.type !== 'object') return [];
  const type = getUndertakingObjectType(rule.objectTypeId);
  if (!type) return [];
  const out: GraphNode[] = [];
  for (const id of ruinIds) {
    const node = graph.getNode(id);
    if (!node || (type.shape.nodeType && node.type !== type.shape.nodeType)) continue;
    if (type.shape.discriminator && !type.shape.discriminator(node, graph)) continue;
    const handle: UndertakingObjectHandle = { kind: 'node', nodeId: id };
    if (!ownershipSatisfies(rule.ownership, ownershipOf(graph, actorId, type, handle))) continue;
    objectHandles.set(id, handle);
    out.push(node);
  }
  return out;
}

// ─── Target Finding ─────────────────────────────────────────────────

/**
 * Resolve any target node to the hex it stands on (NFP #4, fail-soft → null).
 *
 * Locations and sublocations resolve directly; `resolveLocationToHex` already walks
 * `parentLocationId` upward. An **actor** carries no `hexCol`/`hexRow` of its own, so it
 * resolves through its `located_at` target first — without that hop every actor-valued
 * target would read as unresolvable and the ordering would degrade to insertion order,
 * which is the defect this exists to fix.
 *
 * Exported for focused tests (NFP #2), as `orderTargetsByProximity` is.
 */
export function resolveTargetHex(graph: WorldGraph, node: GraphNode): { col: number; row: number } | null {
  if (node.type === 'actor') {
    // A group-family node carries no `located_at` of its own — the groups system
    // derives a company's position from its leader, and failing that from any living
    // member (`groupQueries.ts` header). Without this branch every company resolved to
    // `null` here and sorted last under `STRATEGIC_TARGET_UNRESOLVED_HEX_DISTANCE`, so
    // the `group_node` rule's proximity ordering would silently degrade to insertion
    // order — reintroducing the exact defect THR-1310 fixed, for the one target shape
    // that arrived after it (THR-1309).
    const locId = getGroupKind(node) !== undefined
      ? getGroupPosition(graph, node.id)
      : getAgentLocationId(graph, node.id);
    return locId ? resolveLocationToHex(graph, locId) : null;
  }
  if (node.type === 'artifact') {
    // THR-2031 — an artifact has no hex of its own: a borne one stands where its bearer
    // stands, an unborne one where it lies (`lies_at`). Without this every item target
    // sorted last, so `claim × Item` and `seize × Item` never ordered by distance.
    const bearer = graph.getIncomingEdges(node.id, 'possesses')[0] ?? graph.getIncomingEdges(node.id, 'bonded_to')[0];
    if (bearer) {
      const holder = graph.getNode(bearer.source);
      return holder ? resolveTargetHex(graph, holder) : null;
    }
    const lies = graph.getOutgoingEdges(node.id, 'lies_at')[0];
    return lies ? resolveLocationToHex(graph, lies.target) : null;
  }
  return resolveLocationToHex(graph, node.id);
}

/**
 * Order a scanned target set by hex distance from the acting agent, then cap it.
 *
 * **This is the THR-1310 fix.** Every scanning rule used to `.slice(0, N)` a set in
 * worldgen insertion order — the same order for every agent on the map — so the cap
 * kept the *oldest* N candidates rather than the *nearest* N, and near sites were
 * discarded before `travelPenalty` could ever score them. Sorting first makes the cap
 * keep what is close.
 *
 * Distance only *orders*; it is never a score and never an exclusion. `travelPenalty`
 * remains the sole place distance is priced (THR-1310 scope: "honouring the existing
 * `travelPenalty` rather than duplicating it"), so a far target that is the only target
 * still gets proposed — and still gets penalised downstream exactly as before.
 *
 * NFP #3 (Determinism): ties break on node id, so the same world yields the same order
 * regardless of engine sort stability. NFP #4 (Fail-soft): an unresolvable hex sorts
 * last rather than being dropped, and an unresolvable *actor* hex disables ordering
 * altogether rather than scrambling it.
 *
 * Exported for focused tests (NFP #2), matching `computeRouteFormationBias`'s precedent.
 */
export function orderTargetsByProximity(
  graph: WorldGraph,
  targets: GraphNode[],
  actorHex: { col: number; row: number } | null,
  cap: number,
): GraphNode[] {
  if (!actorHex) return targets.slice(0, cap);

  const withDistance = targets.map(node => {
    const hex = resolveTargetHex(graph, node);
    return {
      node,
      distance: hex
        ? hexDistance(actorHex, hex)
        : STRATEGIC_TARGET_UNRESOLVED_HEX_DISTANCE,
    };
  });

  withDistance.sort((a, b) =>
    a.distance !== b.distance
      ? a.distance - b.distance
      : a.node.id.localeCompare(b.node.id));

  return withDistance.slice(0, cap).map(entry => entry.node);
}

/**
 * Does this template open a route to its target? Both shapes: the legacy
 * `create_trade_route` hint and the `create × route` cell (and any override compiled
 * from it, which keeps the cell's verb and kind). THR-1619.
 */
export function createsRoute(template: StrategicActionTemplate): boolean {
  return template.mutationHint?.type === 'create_trade_route'
    || (template.undertakingVerb === 'create' && template.objectTypeId === 'route');
}

/**
 * The settlements a route from this actor would start at — so none of them can be its
 * far end (THR-1619). Every id either writer may pick as the near end: where the actor
 * stands, that place's parent Location, and the durable Location (which is also what
 * the project records as its origin at start).
 */
export function actorOwnSettlementIds(
  graph: WorldGraph,
  actorId: string,
  currentLocationId: string,
): Set<string> {
  const ids = new Set<string>([currentLocationId]);
  const parent = graph.getNode(currentLocationId)?.properties.parentLocationId;
  if (typeof parent === 'string') ids.add(parent);
  const durable = resolveDurableActorLocation(graph, actorId);
  if (durable) ids.add(durable);
  return ids;
}

function findValidTargets(
  graph: WorldGraph,
  actorId: string,
  template: StrategicActionTemplate,
  currentLocationId: string,
  // THR-1310: the caller already resolved this once per actor; threading it through
  // keeps one source for where the agent stands rather than re-deriving it per template.
  actorHex: { col: number; row: number } | null,
  /** Out: the object handle behind each returned node, for the `object` rule (THR-1392). */
  objectHandles?: Map<string, UndertakingObjectHandle>,
  /** Out: how many objects of the type existed before the ownership rule (slice 2's unreachable reason). */
  objectSweep?: { enumerated: number },
  /** The board's tick, for the eligibility hook consulted when two objects share a place (THR-1630). */
  tick = 0,
  /**
   * THR-1663: the ruins of the actor's held leads — for the survey cell only. Those the
   * ownership rule admits ride ahead of the proximity cap, in the order given.
   */
  leadRuinIds?: readonly string[],
  /**
   * THR-2279: the culprit of the grievance being walked. Objects the culprit holds or
   * commands ride ahead of the proximity cap — a culprit three towns away is exactly
   * the far, reasoned target the lead ruins are (THR-1663).
   */
  culpritId?: string,
): GraphNode[] {
  const rule = template.targetRule;

  switch (rule.type) {
    case 'object': {
      // Every object of the type in the world under the cell's ownership rule
      // (THR-1392). The registry's shape enumerates, the resolver's one ownership
      // read classifies, and the place node carries the handle out. An edge object
      // (a mark) is placed at its target; two marks on one subject collapse to the
      // first by edge id — deterministic, and the case is rare enough that slice 2's
      // cell enumeration can widen it if the census asks.
      const type = getUndertakingObjectType(rule.objectTypeId);
      if (!type) return [];
      const nodes: GraphNode[] = [];
      const seen = new Set<string>();
      const handles = enumerateObjectHandles(graph, type);
      if (objectSweep) objectSweep.enumerated = handles.length;
      // THR-1630: two edge objects placed on one node (a favour owed *to* the actor and a
      // secret somebody holds *about* them both sit at the actor) used to collapse to the
      // first by edge id, so a mortal who was the subject of any mark could never redeem
      // a favour owed to them. When the place is shared, keep the handle this actor may
      // act on; the first by edge id still wins when neither or both are eligible.
      const kept = new Map<string, UndertakingObjectHandle>();
      const eligible = (h: UndertakingObjectHandle): boolean =>
        !template.cellVariant || eligibilityRefusal(graph, type, template.cellVariant, actorId, h, tick) === null;
      for (const handle of handles) {
        const ownership = ownershipOf(graph, actorId, type, handle);
        if (!ownershipSatisfies(rule.ownership, ownership)) continue;
        // A `control` cell under `any` never targets what the actor already holds —
        // the resolver would refuse it at completion, so refuse it here, at proposal.
        //
        // THR-1442: this line, plus `control:claim`'s own `unowned` ownership rule, is
        // why THR-1286's `already_held` guard must NOT come back. `claimControl` writes
        // a `controls` edge and `LOCATION.ownedVia` includes `controls`, so a stance the
        // actor holds reads `own` here and is excluded before any gate could see it.
        // Measured: 3425 live-stance ownership readings across seeds 42/99/7 at 300
        // ticks, every one `own`. Re-adding the guard would add a branch nothing can
        // reach — the exact defect that made the original gate dead.
        if (template.undertakingVerb === 'control' && ownership === 'own') continue;
        const placeId = objectPlaceNodeId(graph, handle);
        const node = placeId ? graph.getNode(placeId) : undefined;
        if (!node) continue;
        if (seen.has(node.id)) {
          const prior = kept.get(node.id);
          if (prior && !eligible(prior) && eligible(handle)) {
            kept.set(node.id, handle);
            objectHandles?.set(node.id, handle);
          }
          continue;
        }
        seen.add(node.id);
        nodes.push(node);
        kept.set(node.id, handle);
        objectHandles?.set(node.id, handle);
      }
      // THR-1560: a type may keep its own cap (the monster scan), else the object one.
      // The cut runs before every gate, so a far, reasoned object needs the headroom.
      const nearest = orderTargetsByProximity(
        graph, nodes, actorHex,
        STRATEGIC_TARGET_SCAN_CAPS[rule.objectTypeId] ?? STRATEGIC_TARGET_SCAN_CAPS.object,
      );
      // THR-1663: a held lead's ruin is exactly that far, reasoned object — it rides
      // ahead of the cap rather than competing with every nearer Location for a slot.
      // THR-2279: so does whatever the grievance's culprit holds, in proximity order.
      const ahead: GraphNode[] = [];
      for (const id of leadRuinIds ?? []) {
        const n = seen.has(id) ? graph.getNode(id) : undefined;
        if (n) ahead.push(n);
      }
      if (culpritId) {
        const held = nodes.filter(n => {
          const h = kept.get(n.id);
          try {
            return h !== undefined && resolveObjectOwners(graph, type, h).includes(culpritId);
          } catch {
            return false;
          }
        });
        ahead.push(...orderTargetsByProximity(
          graph, held, actorHex,
          STRATEGIC_TARGET_SCAN_CAPS[rule.objectTypeId] ?? STRATEGIC_TARGET_SCAN_CAPS.object,
        ));
      }
      if (ahead.length === 0) return nearest;
      const aheadIds = new Set(ahead.map(n => n.id));
      return [...new Map(ahead.map(n => [n.id, n])).values(), ...nearest.filter(n => !aheadIds.has(n.id))];
    }

    case 'self':
      return [graph.getNode(actorId)].filter(Boolean) as GraphNode[];

    case 'any_location':
      return orderTargetsByProximity(
        graph,
        graph.getNodesByType('location'),
        actorHex,
        STRATEGIC_TARGET_SCAN_CAPS.any_location,
      );

    case 'location_subtype': {
      const allLocations = graph.getNodesByType('location');
      // THR-1619: a route's far end is never the actor's own settlement. Proximity
      // ordering put it first (distance 0), and both route writers then found no near
      // end distinct from it — the cell failed `no_endpoints` at completion, the legacy
      // arm silently wrote nothing. Excluded here, before the cap, so it cannot also
      // spend one of the scan's slots.
      const ownSettlements = createsRoute(template)
        ? actorOwnSettlementIds(graph, actorId, currentLocationId)
        : null;
      const matching = allLocations.filter(loc => {
        if (ownSettlements?.has(loc.id)) return false;
        const subtype = (loc.properties.locationSubtype ?? loc.properties.locationType) as string | undefined;
        return subtype && rule.subtypes.includes(subtype);
      });
      // THR-1310: the cap keeps the nearest, not the first-minted. Shared by all seven
      // packs (53 templates), so this ordering is the whole sweep's blast radius.
      return orderTargetsByProximity(
        graph, matching, actorHex, STRATEGIC_TARGET_SCAN_CAPS.location_subtype,
      );
    }

    case 'faction': {
      // Find factions the actor is a member of.
      //
      // THR-1297 slice 1 fixed a live defect here: this read every outgoing `member_of`
      // edge raw, so an agent travelling in a company had that *company* returned as a
      // faction target — every faction-targeted undertaking could then be aimed at a
      // band of three wanderers. The wrapper filters the group family out.
      const memberEdges = getFactionMembershipEdges(graph, actorId);
      return memberEdges
        .map(e => graph.getNode(e.target))
        .filter(Boolean) as GraphNode[];
    }

    case 'trade_route': {
      // Find existing trade routes connected to actor's location
      const tradeEdges = [
        ...graph.getOutgoingEdges(currentLocationId, 'trades_with'),
        ...graph.getIncomingEdges(currentLocationId, 'trades_with'),
      ];
      return tradeEdges
        .map(e => graph.getNode(e.target === currentLocationId ? e.source : e.target))
        .filter(Boolean) as GraphNode[];
    }

    case 'sublocation_type': {
      // Find sublocations of the specified types.
      // THR-1183: was `getNodesByType('sublocation')`, which saw only the strategic mint
      // shape — every worldgen-minted sublocation (the overwhelming majority) was
      // invisible here, so this rule matched almost nothing on a normal map.
      const allSublocations = getPlaceNodes(graph);
      const matching = allSublocations.filter(sub => {
        const typeId = sub.properties.sublocationTypeId as string | undefined;
        return typeId && rule.subtypeIds.includes(typeId);
      });
      // THR-1310: same unbounded-scan shape as `location_subtype`. No shipped template
      // names this rule today, so the ordering is prophylactic — it stops the next pack
      // that reaches for it from re-inheriting the defect.
      return orderTargetsByProximity(
        graph, matching, actorHex, STRATEGIC_TARGET_SCAN_CAPS.sublocation_type,
      );
    }

    case 'actor_with_trait': {
      const matching = graph.getNodesByType('actor').filter(a => {
        const traits = a.properties.traits as string[] | undefined;
        return traits?.includes(rule.trait);
      });
      // THR-1310: actors resolve through `located_at` before their hex is known — see
      // `resolveTargetHex`. Also prophylactic; no shipped template names this rule.
      return orderTargetsByProximity(
        graph, matching, actorHex, STRATEGIC_TARGET_SCAN_CAPS.actor_with_trait,
      );
    }

    case 'colocated_actor': {
      // People standing where the actor stands. Deliberately *not* a graph-wide scan
      // sliced to five (`actor_with_trait`'s shape): a secret is held about someone
      // you have met, so the target set has to be the room rather than the world.
      const here = graph.getIncomingEdges(currentLocationId, 'located_at')
        .map(e => graph.getNode(e.source))
        .filter((n): n is GraphNode => !!n && n.type === 'actor' && n.id !== actorId);

      const roleFiltered = rule.roles && rule.roles.length > 0
        ? here.filter(n => {
            const role = n.properties.npcRole as string | undefined;
            return role !== undefined && rule.roles!.includes(role);
          })
        : here;

      // Narrow to people the actor already holds the named edge toward. Without this
      // a verb whose *resolution* requires a prior relationship gets offered against
      // whoever happens to be standing there, and refuses every time — selection and
      // resolution disagreeing silently, which reads as a dead verb rather than a
      // mis-targeted one.
      const edgeFiltered = rule.withEdgeFromActor
        ? roleFiltered.filter(n =>
            graph.getOutgoingEdges(actorId, rule.withEdgeFromActor!).some(e => e.target === n.id))
        : roleFiltered;

      // THR-1310: capped by the named constant, but deliberately *not* reordered —
      // every candidate here stands at `currentLocationId`, so all distances are 0 and
      // sorting would only churn the order for no gain.
      return edgeFiltered.slice(0, STRATEGIC_TARGET_SCAN_CAPS.colocated_actor);
    }

    case 'group_node': {
      // Group-family nodes, split by who commands them (THR-1309).
      //
      // No existing rule can see a company: it is an `actor` node with no `located_at`
      // edge of its own — position derives from its leader — so `colocated_actor` finds
      // nothing, `actor_with_trait` wants a trait companies never carry, and `self`
      // returns the commander rather than the band. Authoring the warband's update and
      // destroy against any of those would offer both verbs against targets that can
      // never satisfy them: `press_the_mark`'s failure exactly.
      //
      // `commanded_by` runs group → leader, so a commander's own bands are the sources
      // of that edge type *incoming* to them.
      const commandedIds = new Set(
        graph.getIncomingEdges(actorId, 'commanded_by').map(e => e.source),
      );

      const candidates = graph.getNodesByType('actor').filter(n => {
        if (getGroupKind(n) !== rule.groupKind) return false;
        // An inert node is not a target — neither to reinforce nor to break.
        if ((n.properties as Record<string, unknown>).groupStatus === 'disbanded') return false;
        return rule.ownership === 'commanded_by_actor'
          ? commandedIds.has(n.id)
          : !commandedIds.has(n.id);
      });

      // Proximity ordering matters chiefly for the `other_commander` arm — a commander
      // holds very few bands and all of them are equally theirs, while a rival needs
      // the *nearest* warband to be reachable at all. `resolveTargetHex` resolves a
      // group through `getGroupPosition` (leader, then any living member) precisely so
      // this rule inherits the THR-1310 fix rather than silently falling back to
      // insertion order.
      return orderTargetsByProximity(
        graph, candidates, actorHex, STRATEGIC_TARGET_SCAN_CAPS.group_node,
      );
    }

    case 'hex_region':
      // For now, just return the current location
      return [graph.getNode(currentLocationId)].filter(Boolean) as GraphNode[];

    default:
      return [];
  }
}

// ─── Score Component Helpers ────────────────────────────────────────

function computeAmbitionAlignment(
  template: StrategicActionTemplate,
  profile: AmbitionStrategicProfile,
): number {
  // Higher if the template's verb is earlier in the preferred verbs list
  const verbIndex = profile.preferredVerbs.indexOf(template.verb);
  if (verbIndex === -1) return 0.2;
  return 1.0 - (verbIndex * 0.15);
}

/**
 * Route-formation balance bias ∈ [0, ROUTE_FORMATION_BALANCE_BIAS] (Mortal Economy P2, THR-616).
 *
 * Rewards a candidate route between a surplus endpoint and a scarce one — a route
 * that wants to exist — so merchants prefer complementary partners over arbitrary
 * ones. Folded into the target-specific `worldImpact` component (a complementary
 * route reshapes the economy more). Returns 0 for non-route templates (neither the
 * legacy `create_trade_route` hint nor a `create × route` cell — `createsRoute`,
 * THR-1862) and when the source node is missing (fail-soft).
 * Exported for focused scoring tests (NFP #2 inspectability).
 */
export function computeRouteFormationBias(
  template: StrategicActionTemplate,
  sourceLocation: GraphNode | undefined,
  target: GraphNode,
): number {
  if (!createsRoute(template)) return 0;
  if (!sourceLocation) return 0;
  return ROUTE_FORMATION_BALANCE_BIAS
    * scoreRoutePairBalance(sourceLocation.properties, target.properties);
}

// The verb-impact table moved to `strategic-action-constants` when the board
// began reading it as an undertaking's `payoffValue` fallback (THR-1292 §4). One
// table, two readers — a copy here would let the board and the scorer it is being
// measured against disagree about the same verb, invisibly in both files.
function computeWorldImpact(template: StrategicActionTemplate): number {
  return STRATEGIC_VERB_IMPACT[template.verb] ?? STRATEGIC_VERB_IMPACT_DEFAULT;
}

/** Role fit for an actor with no capability bag or a template with no reach profile. */
export const ROLE_FIT_UNKNOWN = 0.3;

/**
 * How well the actor's reaches fit a template's `reachProfile` ∈ [0, 1] (THR-1576).
 *
 * The weighted mean of the actor's **reach shares** (`computeReachShare`, 0–1) over
 * the profile's weights. It used to multiply the raw stored capability (≈ 10–40) by
 * the weights, so `min(1, …)` saturated at 1 for every capable mortal and the term
 * ranked nobody. Dividing by the weight sum (not the reach count) keeps a full-share
 * specialist at 1 whatever the profile's shape. An actor with no capability bag, or
 * an empty profile, reads ROLE_FIT_UNKNOWN. Dormant while `UNDERTAKING_MODEL = 'cells'`.
 */
export function computeRoleFit(
  graph: WorldGraph,
  actor: GraphNode,
  template: Pick<StrategicActionTemplate, 'reachProfile'>,
): number {
  if (!actor.properties.domainCapabilities) return ROLE_FIT_UNKNOWN;

  let fitSum = 0;
  let weightSum = 0;
  for (const [reach, weight] of Object.entries(template.reachProfile)) {
    if (typeof weight !== 'number' || weight <= 0) continue;
    fitSum += computeReachShare(graph, actor.id, reach as ReachDomain) * weight;
    weightSum += weight;
  }

  return weightSum > 0 ? Math.min(1, fitSum / weightSum) : ROLE_FIT_UNKNOWN;
}

/**
 * THR-1562: reach floors read the reach share (0–1), the scale they are authored on —
 * not the raw stored capability, against which every floor always passed. Dormant
 * while `UNDERTAKING_MODEL = 'cells'`; kept consistent with every other requirement.
 */
function checkReachFloors(
  graph: WorldGraph,
  actor: GraphNode,
  floors: Partial<Record<ReachDomain, number>>,
): string | null {
  for (const [reach, min] of Object.entries(floors)) {
    if (computeReachShare(graph, actor.id, reach as ReachDomain) < (min as number)) return reach;
  }
  return null;
}

function determineGenerationReason(
  template: StrategicActionTemplate,
  _profile: AmbitionStrategicProfile,
  strategicState: StrategicRuntimeState | undefined,
  actorId: string,
  _targetNodeId: string,
): StrategicGenerationReason {
  // Unfinished project check
  if (strategicState?.projects.some(
    p => p.actorId === actorId && p.templateId === template.id && p.status === 'stalled',
  )) {
    return 'unfinished_work';
  }

  return 'ambition_progression';
}

export function findAmbitionTemplate(templateId: string): AmbitionTemplate | undefined {
  return AMBITION_TEMPLATES.find(t => t.id === templateId)
    ?? GRIEVANCE_AMBITION_TEMPLATES.find(t => t.id === templateId);
}
