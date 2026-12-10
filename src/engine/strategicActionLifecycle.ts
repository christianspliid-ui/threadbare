// src/engine/strategicActionLifecycle.ts
//
// Start, advance, complete, fail, and manage multi-tick strategic projects
// and control stances. Handles instant execution and catalyst seeding.
//
// NFP #3 (Determinism): Uses seeded PRNG for catalyst seeding.
// NFP #4 (Fail-soft): Invalid targets → failure trace, no crash.

import type { GameState } from '../types/gameState';
import type { WorldGraph } from './graph';
import type {
  StrategicActionCandidate,
  StrategicProjectRuntime,
  StrategicControlState,
  StrategicHistoryEntry,
  UndertakingDeed,
  UndertakingCapabilityGrowth,
  StrategicRuntimeState,
  UndertakingMomentRecord,
  UndertakingVerbVariant,
} from '../types/strategicAction';
import type { PendingEncounterSeed } from '../types/unifiedAction';
import { STEP_OUTCOMES } from '../types/unifiedAction';
import {
  LOCATION_BOOST_EXPIRY_SUFFIX,
  UNDERTAKING_TIMEOUT_TICKS,
  STRATEGIC_DEFAULT_PROJECT_WORK_TICKS,
  STRATEGIC_CATALYST_SEED_CHANCE,
  STRATEGIC_CATALYST_SEED_DELAY_TICKS,
  STRATEGIC_CATALYST_SEED_PRIORITY,
  STRATEGIC_CATALYST_REACTION_ID,
  UNDERTAKING_APPOINTMENT_DELAY_TICKS,
  UNDERTAKING_APPOINTMENT_SEED_PRIORITY,
  UNDERTAKING_APPOINTMENT_REACTION_ID,
  STRATEGIC_CONTROL_NEGLECT_GRACE_TICKS,
  STRATEGIC_CONTROL_DEGRADATION_RATE,
  CONTROL_RENEWING_VARIANTS,
  STRATEGIC_CONTROL_RENEWAL_MIN_BAND,
  STRATEGIC_CONTROL_RENEWAL_RECOVERY,
  CONTROL_RENEWAL_EVENT_SIGNIFICANCE,
  controlRenewalMessage,
  STRATEGIC_HISTORY_WINDOW_TICKS,
  ENCOUNTER_POOL_INVALIDATING_EDGE_TYPES,
  WARBAND_RECRUIT_CAST_KEY,
  FOUNDED_SETTLEMENT_INITIAL_PROSPERITY,
  MOMENT_INTERRUPT_SIGNIFICANCE,
  MOMENT_COMPLETION_SIGNIFICANCE,
  HARM_ON_AFFLICT,
  INSTANT_COMPLETION_BAND,
  HOLD_STANDING_REPUTATION_SEED,
  HOLD_STANDING_EVENT_SIGNIFICANCE,
  holdStandingOpenedMessage,
} from '../data/strategic-action-constants';
import { joinFaction, findMembershipEdge } from './factionMembership';
import { groundRealmNodeId, type HoldStandingLedgerEntry } from './holdStanding';
import type { RealmProjection } from './realmProjection';
import {
  createTradeRoute,
  createLocation,
  blockadeRoute,
  createSublocation,
  claimControl,
  releaseControl,
  recordIntelligence,
  modifyLocationProperty,
  createRelationEdge,
  spawnClue,
  seedKnowsOf,
  mintTreasureMap,
  mintLeverageMark,
  pressTheMark,
  mintMasterwork,
  raiseWarband,
  reinforceWarband,
  disbandGroup,
  foundFaction,
  type GraphOpResult,
} from './strategicGraphOps';
import { resolveDurableActorLocation, mintRouteIdentity } from './tradeRouteOps';
import { resolveUndertakingCompletion } from './undertakingResolver';
import { catalystAnchorLocationId } from './undertakingCatalystAnchor';
import { isAgentGone } from './groups/groupQueries';
import { isMonster } from './monsters/isMonster';
import { monsterLairId } from './monsters/hunts';
import { plantAppointmentPromise } from './appointments';
import { claimLeadVisit, releaseLeadVisit, siteClassAdmits } from './ruins/leadVisit';
import { APPOINTMENT_WINDOW_TICKS } from '../data/movement-content';
import { cellCompletionProse } from './undertakingProse';
import { getUndertakingObjectType } from '../data/undertaking-objects';
import { OBJECT_TYPE_NOUNS, OBJECT_TYPE_NAMING_KIND } from '../data/work-name-content';
import { resolveLocationToHex } from './encounterAwareness';
import { getAgentLocationId } from './graphQueries';
import { isPlaceNode, resolveToParentLocation } from './sublocationShape';
import { getStrategicTemplate } from './strategicActionCandidates';
import { createUndertakingOutcomeNode } from './grievance/undertakingOutcomeNode';
import { evaluateWantEndings, findWantWithEndingsForTemplate } from './wantEndings';
import { describeDeed } from './undertakingDeed';
import { growCapabilityOnCompletion } from './undertakingCapabilityGrowth';
import {
  findGrievanceForAmbitionTemplate,
  satisfyGrievance,
  grievanceClosesOnCompletion,
} from './grievance/grievanceLifecycle';
import { buildClimaxSeed, buildOpeningSeed, climaxTargetFor, shouldStageClimax, shouldStageOpening } from './undertakingClimax';
import { getUnifiedTemplateById } from '../data/unified-action-templates';
import {
  resolveUndertakingCheckpoint,
  buildResidueEvent,
  buildAbandonMintEvent,
  buildMoment,
  classifyFailureResidue,
  resolveMomentPresentation,
  type CheckpointBindingInput,
} from './undertakingCheckpoints';
import { runBindPass } from './binding/undertakingBindPass';
import { recomputeCalling } from './calling';
import { applyCreationEffects } from './binding/creationEffects';
import { getBindings, releaseBindingsForProject } from './binding/bindingRegistry';
import { ensureRoleCensus, type SimulationRuntime } from './simulationRuntime';
import {
  MENTORSHIP_TEMPLATE_ID,
  isMentorshipEnabled,
  applyPendingMentorshipSevers,
  bootstrapMentorship,
  advanceMentorshipCheckpoint,
  resolveMentorshipUndertaking,
} from './mentorshipUndertaking';
import { emitTrace } from './traceBuffer';
import { applyMeansShift, meansCellCost } from './mortalMeans';
import { chargeFoundingPatron } from './foundingPatron';
import { readWealth } from './wealth';
import { FOUNDING_PATRON_ENABLED } from '../data/mortal-means-constants';
import type { TraceEntry } from '../types/trace';
import { possessive, generateWorkName, generateFailureScarName } from './naming/workNames';
import { getUndertakingKindForTemplate } from '../data/undertaking-kinds';
import { REACH_DOMAINS, type ReachDomain } from '../types/traits';
import { refreshHoldingFaceNames } from './holdings';

// ─── Naming (THR-1297 §5) ───────────────────────────────────────────

/**
 * The shape both legacy hand-rolled name strings had. Kept as one constant so the
 * two arms that used to spell it out separately cannot drift apart again.
 */
const LEGACY_NAME_TEMPLATE = "{actor}'s {thing} at {location}";

/** What an unresolvable actor or location renders as. Never blank, never an id. */
const NAME_TEMPLATE_UNKNOWN = 'Unknown';

/**
 * Render a `mutationHint.nameTemplate`.
 *
 * **The possessive is resolved, not string-substituted.** Every authored template
 * spells the possessive inline (`"{actor}'s Workshop at {location}"`), and the old
 * renderer replaced `{actor}` with the raw name — so an actor named Silas got
 * "Silas's Workshop" where English wants "Silas' Workshop". Matching `{actor}'s` as
 * a *unit* and routing it through the one `possessive()` fixes every such template
 * at once, including ones not yet written, and needs no edit to the content files.
 *
 * Order matters: the possessive form is consumed before the bare `{actor}` pass, or
 * the bare pass would eat the token and leave a stray `'s`.
 */
export function renderNameTemplate(
  template: string,
  actorName: string | undefined,
  locationName: string | undefined,
  thing?: string,
): string {
  const actor = actorName ?? NAME_TEMPLATE_UNKNOWN;
  const location = locationName ?? NAME_TEMPLATE_UNKNOWN;
  return template
    .replace(/\{actor\}'s/g, possessive(actor))
    .replace(/\{actor\}/g, actor)
    .replace(/\{location\}/g, location)
    .replace(/\{thing\}/g, thing ?? '')
    .replace(/\s+/g, ' ')
    .trim();
}

// Moved to `foundingSite.ts` (THR-1937) so the `create × location` cell can call it
// without importing the lifecycle; re-exported for the callers that import it from here.
export { findUnclaimedSite } from './foundingSite';
import { barePlaceTypeId } from '../data/world-objects';
import { findUnclaimedSite } from './foundingSite';
import { plannedBuildingFor, stampLegacyPlace } from './undertakingEconomy';

/**
 * The founder's leading reach, read off the *template's* reach profile rather than
 * off the actor's capability sheet.
 *
 * Deliberate: a work is named for the manner of the thing that was done, and the
 * template is what knows that. It is also ~8 full capability walks cheaper than
 * `computeFullProfile` at a seam that fires on every completion. Ties break on
 * `REACH_DOMAINS` order so the choice is deterministic (NFP #3).
 */
function leadingReachOfTemplate(templateId: string): ReachDomain | undefined {
  const profile = getStrategicTemplate(templateId)?.reachProfile;
  if (!profile) return undefined;
  let best: ReachDomain | undefined;
  let bestValue = -Infinity;
  for (const domain of REACH_DOMAINS) {
    const value = profile[domain];
    if (typeof value === 'number' && value > bestValue) {
      bestValue = value;
      best = domain;
    }
  }
  return best;
}

/**
 * The created thing's own noun, humanised from its subtype — `research_circle`
 * becomes "Research Circle".
 *
 * Christening replaces the working name, so without this a specific place takes a
 * generic family noun and the player loses what it *is*: measured on seed 42,
 * "Rill's Research Circle at Ardenmor Keep" became "The Ardenmor Keep House".
 * Returns undefined when there is no subtype to read, in which case the family noun
 * is the right answer anyway.
 */
export function nounForCreatedNode(created: { properties?: Record<string, unknown> }): string | undefined {
  // `sublocationTypeId` first: it is what `createSublocation` actually stamps, and
  // reading only the settlement-shaped `locationSubtype` silently returned undefined
  // for every strategic sublocation — the exact nodes this seam christens.
  const subtype = created.properties?.sublocationTypeId
    ?? created.properties?.locationSubtype
    ?? created.properties?.locationType;
  if (typeof subtype !== 'string' || subtype.trim().length === 0) return undefined;
  // The stamped id carries its registry prefix; left on, a smithy was christened
  // "The Sublocation Type.smithy of Set Hamlet".
  return barePlaceTypeId(subtype)
    .split(/[_\-\s]+/)
    .filter(Boolean)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

/**
 * THR-1779 — node property stamped on a work when it is christened (the tick it was
 * named). Read by {@link resolveAnchorName}: a christened work is never a naming anchor.
 */
export const CHRISTENED_AT_TICK_PROPERTY = 'christenedAtTick';

/** The founder's culture foundation, for the "people" half of a work's name. */
function foundationOfActor(graph: WorldGraph, actorId: string): string | undefined {
  const belongsTo = graph.getOutgoingEdges(actorId, 'belongs_to')[0];
  const culture = belongsTo ? graph.getNode(belongsTo.target) : undefined;
  const bias = culture?.properties?.foundationBias;
  return typeof bias === 'string' && bias.length > 0 ? bias : undefined;
}

/**
 * The name of the ground this undertaking was done on — the anchor a work is named
 * after. Prefers a *bound* location (the binder knows what the undertaking actually
 * touched), then the target, then the origin.
 */
export function resolveAnchorName(
  state: GameState,
  graph: WorldGraph,
  project: StrategicProjectRuntime,
): string | undefined {
  const bound = (state.strategicState?.bindings ?? [])
    .find(b => b.projectId === project.projectId && b.kind === 'location');
  const candidateIds = [bound?.nodeId, project.targetNodeId, project.originLocationId];
  for (const id of candidateIds) {
    if (!id) continue;
    const raw = graph.getNode(id);
    // THR-1779 — a christened *place* (a quarter, a hall — a sublocation) is a work,
    // not ground. Anchoring a new quarter on one named "The Quarter of Heart of the
    // Barrow" produced "The Quarter of Quarter of Heart of the Barrow"; name the work
    // for the location that contains it instead. A christened settlement stays ground:
    // a quarter raised in a founded Newhold is still "of Newhold".
    const node = raw && typeof raw.properties?.[CHRISTENED_AT_TICK_PROPERTY] === 'number' && isPlaceNode(raw)
      ? resolveToParentLocation(graph, raw)
      : raw;
    const name = node?.name;
    if (typeof name === 'string' && name.trim().length > 0) return name;
  }
  return undefined;
}

/** Ops whose `createdId` is a pre-existing node changing hands, never a made one (THR-2031). */
const TAKES_AN_EXISTING_NODE_OPS: ReadonlySet<string> = new Set(['claim_item', 'seize_item']);

/**
 * Christen a completed work, returning the name given — or undefined when this
 * undertaking produced nothing nameable.
 *
 * **Only nodes the undertaking *created* are renamed.** §5 says "renames the
 * created/target node", but renaming the *target* would rename a pre-existing
 * settlement because someone built a warehouse in it — a catastrophic, irreversible
 * edit to shared world state on a path that fires every completion. For every T1
 * kind the work IS the created node, so restricting to `createdId` loses nothing
 * real and cannot corrupt a town. A kind whose work is genuinely a pre-existing node
 * needs its own deliberate rule, not this one by default.
 *
 * Fail-soft (NFP #4): every failure to resolve leaves the created node's minted name
 * untouched and returns undefined. A christening that cannot happen is not an error.
 */
function christenCompletedWork(
  state: GameState,
  graph: WorldGraph,
  project: StrategicProjectRuntime,
  ops: readonly GraphOpResult[],
  tick: number,
): { nodeId: string; name: string } | undefined {
  // The created *node* — an edge op (a route, a mark) can precede the node op that
  // christening names, so the pick must skip ids the graph has no node for (THR-1300).
  //
  // A `trait` node is skipped too (THR-1429). Christening names **works**: a founded
  // settlement, a masterwork, a company someone raised. A power and a condition are
  // catalog content with authored names — "Crystal Gate", "Null-Touched" — and the
  // catalog is the authority on what they are called (Law 14). Renaming one to a
  // work-name does not decorate it, it destroys the authored word and makes the sheet
  // say something untrue; and for a *shared* definition node it does so for every
  // mortal in the world at once. Powers and conditions only began reaching this site
  // with THR-1429's create cells, so nothing shipped changes behaviour here.
  const createdOp = ops.find(o => {
    if (!o.success || !o.createdId) return false;
    const node = graph.getNode(o.createdId);
    return node !== undefined && node.type !== 'trait';
  });
  const createdId = createdOp?.createdId;
  if (!createdId) return undefined;
  const created = graph.getNode(createdId);
  if (!created) return undefined;

  // THR-2031 — an op that hands over a thing that already existed (a relic taken up, an
  // item seized) made nothing: the thing keeps its own name. Renaming the Hollow Bell to
  // a work-name would make its page, its Remembrance card and its trace disagree.
  if (createdOp && TAKES_AN_EXISTING_NODE_OPS.has(createdOp.op) && created.name) {
    return { nodeId: createdId, name: created.name };
  }

  // A generated item is already christened (THR-1570): the item generator named it from
  // its core, its maker and its story — "The Unquiet Blade" — and that name is what its
  // trace, its sheet and its catch all speak of. Same precedent as the trait skip above:
  // the producer is the authority on the name. The completion still reports the name, so
  // the trace's `christenedName`, the cell's deed and the chronicle carry it.
  if (created.properties?.origin === 'generated' && created.name) {
    return { nodeId: createdId, name: created.name };
  }

  // A cell has no kind row; its object type maps to the kind whose naming family
  // fits (THR-1392 slice 2, `OBJECT_TYPE_NAMING_KIND`).
  const objectType = project.objectTypeId ? getUndertakingObjectType(project.objectTypeId) : undefined;
  const name = generateWorkName({
    workId: createdId,
    kindId: getUndertakingKindForTemplate(project.templateId)
      ?? (objectType ? OBJECT_TYPE_NAMING_KIND[objectType.id] : undefined),
    reach: leadingReachOfTemplate(project.templateId),
    foundation: foundationOfActor(graph, project.actorId),
    anchorName: resolveAnchorName(state, graph, project),
    actorName: graph.getNode(project.actorId)?.name,
    nounOverride: nounForCreatedNode(created)
      ?? (objectType ? OBJECT_TYPE_NOUNS[objectType.id]?.[0] : undefined),
    tick,
  });

  try {
    // THR-1779 — stamp the christening so a later undertaking never anchors its own
    // name on this work (`resolveAnchorName`).
    graph.updateNode(createdId, { name, properties: { [CHRISTENED_AT_TICK_PROPERTY]: tick } });
  } catch {
    // `updateNode` throws on a missing node. The op said it created one, so this is
    // a race we do not expect — but a naming failure must never take down the tick.
    return undefined;
  }

  // If the mutation already granted this work as a holding, its bearer-side face was
  // minted from the pre-christening name a few lines ago. Refresh it here rather than
  // waiting for the next reconcile, so the character sheet and the world never
  // disagree about what a thing is called even for one tick.
  refreshHoldingFaceNames(graph, createdId);

  return { nodeId: createdId, name };
}

/**
 * Write a failure-name register entry onto the site of a *visible* failure.
 *
 * A register, not a name: the work earned nothing, but the ground remembers that
 * someone tried here and it went badly ("Corran's Folly"). Clean failures write
 * nothing — the caller gates on the residue class, per review ruling 2.2.
 *
 * Additive by construction: `failureScars` is a property array on an existing
 * location node, so nothing is minted and no reader that does not know about scars
 * is affected.
 */
export function recordFailureScar(
  graph: WorldGraph,
  project: StrategicProjectRuntime,
  tick: number,
): string | undefined {
  const siteId = project.targetNodeId ?? project.originLocationId;
  if (!siteId) return undefined;
  const site = graph.getNode(siteId);
  if (!site) return undefined;

  const scarId = `scar_${project.projectId}_${tick}`;
  const name = generateFailureScarName(scarId, graph.getNode(project.actorId)?.name);
  const existing = Array.isArray(site.properties?.failureScars)
    ? site.properties.failureScars as unknown[]
    : [];

  try {
    graph.updateNode(siteId, {
      properties: {
        failureScars: [...existing, {
          name,
          tick,
          actorId: project.actorId,
          templateId: project.templateId,
        }],
      },
    });
  } catch {
    return undefined;
  }
  return name;
}

// ─── Execute a Chosen Strategic Action ──────────────────────────────

export interface StrategicExecutionResult {
  strategicState: StrategicRuntimeState;
  graphOps: GraphOpResult[];
  catalystSeeded: boolean;
  /**
   * Locations whose encounter pool changed because this execution minted a
   * pool-invalidating edge (THR-1184). The caller owns the refresh — it holds the
   * `SimulationRuntime`, which this module deliberately does not.
   *
   * Optional and absent on every path that mints no such edge, so existing callers
   * are unaffected.
   */
  poolInvalidatedLocationIds?: string[];
  /**
   * Moment records this execution produced (THR-1299 slice 2) — today only the
   * `started` founding of a multi-tick project, at badge tier. The caller queues
   * them through `enqueueUndertakingMoments`; this module returns patches and does
   * not write GameState. Optional and absent on every other execution mode.
   */
  moments?: UndertakingMomentRecord[];
  /**
   * Tick events this execution produced (THR-1287) — today only the recovery
   * chronicle line when working a hold pulled it back from degradation. Same
   * patches-not-writes contract as `moments`: the caller pushes them onto its own
   * accumulator. Optional and absent on every path that renews nothing.
   */
  events?: import('../types/gameState').TickEvent[];
}

/**
 * Result of a hint-driven mutation: the graph ops, plus any location whose encounter
 * pool the mutation changed (THR-1184).
 */
interface InstantMutationResult {
  ops: GraphOpResult[];
  poolInvalidatedLocationIds: string[];
  /**
   * The completed cell, when it ran through the one resolver and at least one of its
   * ops succeeded (THR-1287). The caller folds it through `applyControlRenewal`
   * against whichever controls accumulator it owns — this function is handed no
   * strategic state and must not grow one.
   *
   * Absent on the template model's hint path and on any cell that refused, which is
   * what keeps a renewal from ever running for work that did not happen.
   */
  renewalRequest?: {
    actorId: string;
    targetNodeId?: string;
    variant?: UndertakingVerbVariant;
    outcome?: string;
    /**
     * Whether the completed cell rolled a checkpoint. An instant cell did not: it
     * carries `INSTANT_COMPLETION_BAND` because nothing could have gone wrong, not a
     * band that went missing (THR-1450) — see `renewControlStance`, which skips the
     * rank test entirely when this is `false`.
     */
    checkpointed: boolean;
  };
  /**
   * A `control:seize` that landed (THR-1287). The caller retires any stance the
   * previous holder still carried on the seized target, so THR-1286's invariant —
   * *live `controls` edges equal active stances* — survives a change of hands.
   */
  seizeRetirement?: { targetNodeId: string; seizedById: string };
}

/**
 * THR-1952 (mortal wealth S2) — bank a founding's cost on the mortal who starts it,
 * through the one funnel (`applyMeansShift` → `bankWealth`, `reason: 'founding'`). A
 * no-op while `MEANS_CELL_COST_ENABLED` is off, for a free cell, and for a non-mortal.
 * Fail-soft: a missing actor writes nothing.
 *
 * THR-2008 — a founder who cannot pay is charged nothing: their patron (the faction
 * the board found for them) pays the whole cost from its treasury, traced as
 * `economy.founding.patron`. No patron by now (the purse emptied since the board) →
 * nobody pays.
 */
export function chargeFoundingCost(graph: WorldGraph, candidate: StrategicActionCandidate, tick: number): void {
  const cost = meansCellCost(getStrategicTemplate(candidate.templateId));
  if (cost <= 0) return;
  const actor = graph.getNode(candidate.actorId);
  if (!actor || actor.type !== 'actor' || actor.properties.actorType !== 'individual') return;
  if (FOUNDING_PATRON_ENABLED && readWealth(actor.properties as Record<string, unknown>) < cost) {
    const paid = chargeFoundingPatron(graph, actor.id, cost);
    if (!paid) return;
    emitTrace({
      tick,
      category: 'economy.founding.patron',
      agentId: actor.id,
      patronId: paid.patronId,
      cost: paid.cost,
      templateId: candidate.templateId,
      treasuryBefore: paid.treasuryBefore,
      treasuryAfter: paid.treasuryAfter,
      summary: `${graph.getNode(paid.patronId)?.name ?? paid.patronId} pays ${paid.cost} for ${actor.name}'s founding (${candidate.templateId})`,
    });
    return;
  }
  const shift = applyMeansShift(actor.properties as Record<string, unknown>, -cost, 'founding');
  if (!shift) return;
  emitTrace({
    tick,
    category: 'economy.means.shift',
    agentId: actor.id,
    sourceTemplateId: null,
    band: null,
    amount: shift.amount,
    wealthBefore: shift.wealthBefore,
    wealthAfter: shift.wealthAfter,
    bandBefore: shift.bandBefore,
    bandAfter: shift.bandAfter,
    reason: shift.reason,
    summary: `${actor.name}'s Means ${shift.wealthBefore} → ${shift.wealthAfter} (founding ${candidate.templateId})`,
  });
}

/**
 * Execute a strategic action candidate chosen by the unified decision pipeline.
 * Handles instant mutations, project starts, and control claims.
 */
export function executeStrategicAction(
  state: GameState,
  graph: WorldGraph,
  candidate: StrategicActionCandidate,
  tick: number,
  rng: () => number,
): StrategicExecutionResult {
  const currentState = state.strategicState ?? { projects: [], controls: [], history: [] };
  const graphOps: GraphOpResult[] = [];
  let catalystSeeded = false;

  // THR-1952 — what founding costs is paid when the work starts (founding costs on only;
  // the board already dropped a founding the mortal could not afford).
  chargeFoundingCost(graph, candidate, tick);

  switch (candidate.executionMode) {
    case 'instant': {
      // Execute the graph mutation immediately.
      //
      // THR-1450: the band is stamped here, at the one boundary the bandless path
      // enters, rather than left for each reader to infer from `undefined`. An instant
      // cell has no checkpoint and so cannot have failed, and `INSTANT_COMPLETION_BAND`
      // is where that convention is stated. Leaving it absent is what made
      // `use × Location`'s harvest pay zero in every live run — `yieldBandScale`
      // scaled the absent band to 0 while the town still paid the prosperity cost —
      // and made a survey's clue unspawnable for the same reason. Readers are handed a
      // real band; none of them re-derives the rule, so none of them can drift out of
      // it. The multi-tick arm below deliberately still passes a possibly-absent
      // `lastCheckpoint?.band`: there the absence is a lost reading, not a terminal
      // nothing could miss, and the failure arm is correct.
      const {
        ops, poolInvalidatedLocationIds, renewalRequest, seizeRetirement,
      } = executeInstantMutation(state, graph, candidate, tick, INSTANT_COMPLETION_BAND);
      graphOps.push(...ops);

      // ── A hold is kept by working it (THR-1287) ──
      // `use × Location` — the harvest — is an instant cell, so this is the arm most
      // renewals arrive through. The events and history accumulators are returned to
      // the caller rather than written here: this module returns patches and does not
      // write GameState.
      const controlEvents: import('../types/gameState').TickEvent[] = [];
      const controlHistory: StrategicHistoryEntry[] = [];
      let controlsAfterCell: readonly StrategicControlState[] = currentState.controls;
      if (renewalRequest) {
        controlsAfterCell = applyControlRenewal(
          graph, controlsAfterCell,
          renewalRequest.actorId, renewalRequest.targetNodeId,
          renewalRequest.variant, renewalRequest.outcome, renewalRequest.checkpointed,
          tick, controlEvents,
        );
      }
      if (seizeRetirement) {
        controlsAfterCell = applySeizeRetirement(
          graph, controlsAfterCell,
          seizeRetirement.targetNodeId, seizeRetirement.seizedById,
          tick, controlHistory, controlEvents,
        );
      }

      // Check for catalyst seeding — anchored on what this mutation created (THR-1511).
      catalystSeeded = maybeSeedCatalyst(state, candidate, tick, rng, ops);
      // The meeting the work arranged, when its template names one (THR-1519).
      maybePlantAppointmentPayoff(state, candidate, tick, ops);

      // ── The capability rider is NOT paid here (THR-1440) ──
      //
      // An instant cell — a `use`, an `observe` — completes by construction: it has no
      // checkpoints, so it cannot fail, so there is no price to have paid. The rider's
      // own clause is "only a completed outcome grows; a failed or abandoned work grows
      // nothing", and that clause has no meaning for a terminal nothing can miss.
      //
      // This is not a style preference; paying it here is measurably a capability farm.
      // The starvation contract (`threaded-agent-balance.contract.test.ts`) strands a
      // hero with all eight Reaches zeroed on a barren hex and expects it to idle into
      // forced travel. With the rider on the instant path it **never idles at all**,
      // even at 60 ticks (measured: `idleReasons {}`, Eye 0 → 3): `observe × area` acts
      // on the actor's own hex, so it is always available, and the first free watch
      // lifts Eye off zero, which widens awareness, which supplies the next watch. A
      // mortal could climb out of nothing by repeatedly looking around, and the
      // idle → forced-travel safety net stopped being reachable. Growth is the reward
      // for finishing something that could have gone wrong; it is paid at the project
      // terminal in `advanceStrategicProjects` and nowhere else.

      // Record history — with the deed by verb and object for a cell (THR-1434).
      const historyEntry = createHistoryEntry(
        candidate, tick, ops, catalystSeeded,
        describeDeed(graph, candidate, undefined, ops.find(o => o.success && o.createdId && graph.getNode(o.createdId))?.createdId),
      );
      const updatedHistory = pruneHistory(
        [...currentState.history, historyEntry, ...controlHistory], tick,
      );

      return {
        strategicState: { ...currentState, controls: [...controlsAfterCell], history: updatedHistory },
        graphOps,
        catalystSeeded,
        poolInvalidatedLocationIds,
        ...(controlEvents.length > 0 && { events: controlEvents }),
      };
    }

    case 'multi_tick_project': {
      const template = getStrategicTemplate(candidate.templateId);
      const duration = template?.projectDuration ?? STRATEGIC_DEFAULT_PROJECT_WORK_TICKS;

      const project: StrategicProjectRuntime = {
        projectId: `proj_${candidate.templateId}_${candidate.actorId}_${tick}`,
        originLocationId: resolveDurableActorLocation(graph, candidate.actorId),
        actorId: candidate.actorId,
        templateId: candidate.templateId,
        ambitionId: candidate.ambitionId,
        verb: candidate.verb,
        behaviorFamily: candidate.behaviorFamily,
        targetNodeId: candidate.targetNodeId,
        targetHex: candidate.targetHex,
        // The object the cell acts on (THR-1392), carried to completion.
        objectHandle: candidate.objectHandle,
        objectTypeId: candidate.objectTypeId,
        objectTier: candidate.objectTier,
        // Carried from the gate that approved this candidate (THR-1296 §6). Absent on
        // every local undertaking; the bind pass binds it as `$anchor` when set.
        anchorNodeId: candidate.anchorNodeId,
        // Who the undertaking is aimed at, carried from the motive gate (THR-1298).
        // Read at the terminal paths to attribute the harm to a victim.
        victimAgentId: candidate.victimAgentId,
        // THR-1966: a building raised in a settlement is picked now, so the work names it.
        ...plannedBuildingOf(graph, candidate, template?.cellVariant),
        progress: 0,
        progressRequired: duration,
        startedTick: tick,
        lastProgressTick: tick,
        status: 'active',
      };

      // The founding moment (THR-1299 slice 2). `'started'` sat in the class union
      // with a presentation branch and no emitter — the dead branch the plan names.
      // Badge tier by ruling 2.1 ("foundings badge until nudge cards ship, so no
      // interrupt is ever card-less"); the decision phase's own TickEvent already
      // says it began, so only the record is minted here — no second chronicle line.
      const founding = buildMoment({
        graph, project, momentClass: 'started', tick,
        presentation: resolveMomentPresentation(state, graph, project.actorId, 'started', project),
        displayName: template?.displayName,
      });

      return {
        strategicState: {
          ...currentState,
          projects: [...currentState.projects, project],
        },
        graphOps,
        catalystSeeded: false,
        moments: [founding.record],
      };
    }

    case 'claim_control': {
      if (!candidate.targetNodeId) {
        return { strategicState: currentState, graphOps, catalystSeeded: false };
      }

      const controlResult = claimControl(graph, candidate.actorId, candidate.targetNodeId, tick);
      graphOps.push(controlResult);

      if (controlResult.success) {
        const control: StrategicControlState = {
          controlId: `ctrl_${candidate.templateId}_${candidate.actorId}_${tick}`,
          actorId: candidate.actorId,
          templateId: candidate.templateId,
          ambitionId: candidate.ambitionId,
          targetNodeId: candidate.targetNodeId,
          verb: 'control',
          behaviorFamily: candidate.behaviorFamily,
          establishedTick: tick,
          neglectTicks: 0,
          active: true,
          degradation: 0,
        };

        return {
          strategicState: {
            ...currentState,
            controls: [...currentState.controls, control],
          },
          graphOps,
          catalystSeeded: false,
        };
      }

      return { strategicState: currentState, graphOps, catalystSeeded: false };
    }

    case 'seed_encounter': {
      catalystSeeded = maybeSeedCatalyst(state, candidate, tick, rng);
      maybePlantAppointmentPayoff(state, candidate, tick);
      const historyEntry = createHistoryEntry(candidate, tick, [], catalystSeeded);
      const updatedHistory = pruneHistory([...currentState.history, historyEntry], tick);

      return {
        strategicState: { ...currentState, history: updatedHistory },
        graphOps,
        catalystSeeded,
      };
    }

    case 'contest_control': {
      // v1: contest simply degrades existing control
      // Full contest mechanics can be expanded later
      return { strategicState: currentState, graphOps, catalystSeeded: false };
    }

    default:
      return { strategicState: currentState, graphOps, catalystSeeded: false };
  }
}

/**
 * Let go of every node an undertaking held (THR-1296 §4).
 *
 * Released, never broken: nothing went wrong, the undertaking is simply over. The
 * distinction is load-bearing — `broken` triggers a re-bind and a complication, and
 * a completing undertaking that marked its cast broken would fire a "loses X" moment
 * on the way out of the world.
 *
 * Called on every exit from `active`, which is what stops a bound stage from being
 * held against housekeeping forever by an undertaking that ended twenty ticks ago.
 */
function releaseUndertakingBindings(state: GameState, projectId: string, tick: number): void {
  const bindings = state.strategicState?.bindings;
  if (!bindings || bindings.length === 0) return;
  releaseBindingsForProject(bindings, projectId, tick);
}

// ─── Advance Active Projects ────────────────────────────────────────

/**
 * Advance all active strategic projects by one tick.
 * Called from phaseStrategicProjects in the orchestrator.
 */
export function advanceStrategicProjects(
  state: GameState,
  graph: WorldGraph,
  tick: number,
  rng: () => number,
  /**
   * Session-owned caches the bind pass needs (THR-1296 §3): the reverse binding
   * index and the role census. Optional — absent, the bind pass is skipped entirely
   * and undertakings resolve uncast exactly as they do today, which is what keeps
   * every existing caller and test unchanged.
   */
  runtime?: SimulationRuntime,
): {
  strategicState: StrategicRuntimeState;
  events: import('../types/gameState').TickEvent[];
  /** Locations whose encounter pool a completing project changed (THR-1184). */
  poolInvalidatedLocationIds: string[];
  /**
   * Encounter seeds planted by an undertaking's own arc (THR-1292 §3). Today the
   * mentorship fold is the only producer — its offer, three milestones and terminal
   * seeds used to be planted by the retired phase 2.33.
   */
  pendingEncounterSeeds: PendingEncounterSeed[];
  /**
   * Moment records the checkpoints produced this tick (THR-1299 slice 2), in
   * emission order. The phase queues them; this module returns patches.
   */
  moments: UndertakingMomentRecord[];
} {
  const currentState = state.strategicState ?? { projects: [], controls: [], history: [] };
  const updatedProjects: StrategicProjectRuntime[] = [];
  const completedOps: GraphOpResult[] = [];
  const poolInvalidatedLocationIds: string[] = [];
  const newHistory: StrategicHistoryEntry[] = [];
  const events: import('../types/gameState').TickEvent[] = [];
  const pendingEncounterSeeds: PendingEncounterSeed[] = [];
  const moments: UndertakingMomentRecord[] = [];
  // The controls array this pass works over (THR-1287). A completion below may renew
  // a hold; the neglect loop at the tail then ticks *that* array, so a hold renewed
  // this tick is neglected from 0 rather than from wherever it stood. Reassigned, not
  // mutated — `renewControlStance` is pure and returns a fresh array.
  let workingControls: readonly StrategicControlState[] = currentState.controls;

  // Divine `Sever the Bond` sets a flag on an agent; translating it onto the edge is
  // a once-per-tick sweep, not per-project work (rehomed from phase 2.33).
  if (isMentorshipEnabled()) applyPendingMentorshipSevers(graph);

  for (const project of currentState.projects) {
    if (project.status !== 'active') {
      updatedProjects.push(project);
      continue;
    }

    // ─── Mentorship bootstrap (THR-1292 §3) ───────────────────────────
    // Lazy rather than at start: the edge needs an apprentice who is present *now*,
    // and the pairing gate already refused the proposal when nobody was.
    const isMentorship = project.templateId === MENTORSHIP_TEMPLATE_ID;
    if (isMentorship && isMentorshipEnabled() && !hasMentorshipEdge(graph, project)) {
      const boot = bootstrapMentorship(graph, project, tick, rng);
      if (!boot) {
        // Nobody left to teach. End it cleanly — no status limbo, which is the
        // deadlock the retired `markInitiativeFailed` created (THR-1292 §3).
        releaseUndertakingBindings(state, project.projectId, tick);
        updatedProjects.push({ ...project, status: 'failed', failureReason: 'actor_lost' });
        newHistory.push(buildFailureHistory(project, tick, 'failed'));
        continue;
      }
      events.push(...boot.events);
      pendingEncounterSeeds.push(...boot.seeds);
    }

    // Timeout check — a fail-safe backstop only (THR-1292 §2). Halts now legitimately
    // extend an undertaking and the ratchet is the designed exit, so this catches
    // only the shapes the ratchet never reaches (a permanently absent actor, a
    // deferral loop). Tuned to `UNDERTAKING_TIMEOUT_TICKS`, not the old passive cadence.
    if (tick - project.startedTick > UNDERTAKING_TIMEOUT_TICKS) {
      releaseUndertakingBindings(state, project.projectId, tick);
      updatedProjects.push({ ...project, status: 'failed', failureReason: 'timeout' });
      newHistory.push({
        tick,
        actorId: project.actorId,
        templateId: project.templateId,
        ambitionId: project.ambitionId,
        verb: project.verb,
        behaviorFamily: project.behaviorFamily,
        displayName: getStrategicTemplate(project.templateId)?.displayName ?? project.templateId,
        targetNodeId: project.targetNodeId,
        outcome: 'failed',
        graphOps: [],
        catalystSeeded: false,
      });

      emitTrace({
        category: 'strategic_project_progress',
        tick,
        actorId: project.actorId,
        projectId: project.projectId,
        progress: project.progress,
        progressRequired: project.progressRequired,
        status: 'failed',
        summary: `Project ${project.templateId} timed out after ${tick - project.startedTick} ticks`,
      } as TraceEntry);

      continue;
    }

    // ─── The bind pass (THR-1296 §3) ──────────────────────────────────
    // Runs immediately before the checkpoint, in the same slot and shape as the
    // mentorship bootstrap above: decide in the binder, apply here. It returns the
    // project with `rebindRequested` consumed plus what the checkpoint needs to know
    // about the cast — a must-persist loss to name, or a mint still in the queue.
    //
    // Costs nothing on a template with no `cast` (every shipped template in v1): the
    // pass returns before it touches the registry, the census or the graph.
    let bindingInput: CheckpointBindingInput | undefined;
    let boundProject = project;
    if (runtime && state.strategicState) {
      const pass = runBindPass({
        graph,
        strategicState: state.strategicState,
        index: runtime.bindingIndex,
        census: ensureRoleCensus(runtime, graph),
        project,
        template: getStrategicTemplate(project.templateId),
        tick,
      });
      boundProject = pass.project;
      if (pass.loss || pass.awaitingMint) {
        bindingInput = { loss: pass.loss, awaitingMint: pass.awaitingMint };
      }
    }

    // ─── Checkpoint (THR-1292 §2) ─────────────────────────────────────
    // Progress is no longer a function of elapsed ticks. The checkpoint decides
    // whether this undertaking advances at all, and the record it returns carries
    // the halts, the deferrals and the fork state.
    // ─── A big work's deciding checkpoint is a scene (2026-12-09) ─────
    // For a threaded mortal, the checkpoint that would finish a big work is staged
    // as a `work.climax.*` scene; the checkpoint waits for it and takes its outcome.
    // 2026-12-10 — and its first checkpoint is staged as an opening scene.
    const openingTemplateId = shouldStageOpening(
      state, graph, boundProject, getStrategicTemplate(boundProject.templateId), tick,
    );
    if (openingTemplateId && getUnifiedTemplateById(openingTemplateId)) {
      const objectId = climaxTargetFor(boundProject);
      const seed = buildOpeningSeed({
        project: boundProject,
        openingTemplateId,
        actorName: graph.getNode(boundProject.actorId)?.name ?? 'They',
        workName: (objectId ? graph.getNode(objectId)?.name : undefined)
          ?? getStrategicTemplate(boundProject.templateId)?.displayName
          ?? 'the work',
        tick,
      });
      pendingEncounterSeeds.push(seed);
      updatedProjects.push({
        ...boundProject, climaxSeedId: seed.seedId, climaxStagedTick: tick, openingStaged: true, nextCheckpointTick: tick + 1,
      });
      continue;
    }
    const climaxTemplateId = shouldStageClimax(
      state, graph, boundProject, getStrategicTemplate(boundProject.templateId), tick,
    );
    if (climaxTemplateId && getUnifiedTemplateById(climaxTemplateId)) {
      const objectId = climaxTargetFor(boundProject);
      const seed = buildClimaxSeed({
        project: boundProject,
        climaxTemplateId,
        actorName: graph.getNode(boundProject.actorId)?.name ?? 'They',
        workName: (objectId ? graph.getNode(objectId)?.name : undefined)
          ?? getStrategicTemplate(boundProject.templateId)?.displayName
          ?? 'the work',
        tick,
      });
      pendingEncounterSeeds.push(seed);
      updatedProjects.push({ ...boundProject, climaxSeedId: seed.seedId, climaxStagedTick: tick, nextCheckpointTick: tick + 1 });
      continue;
    }

    const checkpoint = resolveUndertakingCheckpoint(state, graph, boundProject, tick, bindingInput);
    events.push(...checkpoint.events);
    const checked = checkpoint.project;
    // Every moment but the completion queues as the checkpoint built it. The
    // completion record is held back until the christening below has named the
    // work, so the card and the chronicle line agree on what got finished.
    const completionMoment = checkpoint.moments?.find(m => m.momentClass === 'completion');
    for (const moment of checkpoint.moments ?? []) {
      if (moment.momentClass !== 'completion') moments.push(moment);
    }

    // ─── Mentorship arc, driven by the band this checkpoint produced ──
    // The retired phase read a checkpoint array for a record stamped with the
    // current tick — a same-tick ordering contract between two phases. The effect
    // is read straight off the record here instead.
    // ─── Banded creation effects (THR-1296 §3, slice 5) ───────────────
    // What this checkpoint *made*. Fires on the band the checkpoint actually landed
    // on, once, only when the checkpoint resolved this tick — so a `not_due` pass and
    // a re-read of `lastCheckpoint` on a later tick both create nothing. Costs nothing
    // on a template with no `creationEffects`, which is every shipped template in v1.
    if (checked.lastCheckpoint?.tick === tick) {
      applyCreationEffects({
        state,
        graph,
        project: checked,
        template: getStrategicTemplate(checked.templateId),
        band: checked.lastCheckpoint.band,
        effect: checked.lastCheckpoint.effect,
        tick,
      });
    }

    let mentorshipForcedFailure = false;
    if (isMentorship && isMentorshipEnabled()) {
      const resolvedThisTick = checked.lastCheckpoint?.tick === tick;
      if (resolvedThisTick && checked.lastCheckpoint) {
        const arc = advanceMentorshipCheckpoint(graph, checked, checked.lastCheckpoint.effect, tick);
        events.push(...arc.events);
        pendingEncounterSeeds.push(...arc.seeds);
        if (arc.forceFailReason) {
          // Separation, a divine sever or a lost participant ends the undertaking.
          // The terminal arc runs on this *explicit* signal — never on absence.
          const terminal = resolveMentorshipUndertaking(graph, checked, 'failed', tick);
          events.push(...terminal.events);
          pendingEncounterSeeds.push(...terminal.seeds);
          releaseUndertakingBindings(state, checked.projectId, tick);
          updatedProjects.push({ ...checked, status: 'failed', failureReason: 'actor_lost' });
          newHistory.push(buildFailureHistory(checked, tick, 'failed'));
          mentorshipForcedFailure = true;
        }
      }
      if (!mentorshipForcedFailure
        && (checkpoint.verdict === 'ended' || checkpoint.verdict === 'completed')) {
        const terminal = resolveMentorshipUndertaking(
          graph, checked, checkpoint.verdict === 'completed' ? 'completed' : 'failed', tick,
        );
        events.push(...terminal.events);
        pendingEncounterSeeds.push(...terminal.seeds);
      }
    }
    if (mentorshipForcedFailure) continue;

    if (checkpoint.verdict === 'not_due' || checkpoint.verdict === 'deferred' || checkpoint.verdict === 'continues') {
      updatedProjects.push(checked);
      continue;
    }

    if (checkpoint.verdict === 'ended') {
      releaseUndertakingBindings(state, checked.projectId, tick);
      // Abandoned at the ratchet, or the actor is gone. The residue class follows
      // visibility (§2.2): what the player watched leaves something behind, what
      // they never saw leaves a chronicle line.
      const displayName = getStrategicTemplate(checked.templateId)?.displayName ?? checked.templateId;
      updatedProjects.push(checked);
      events.push(buildResidueEvent(graph, checked, tick, displayName));
      // The failure-name register (THR-1297 §5). Gated on the *visible* residue
      // class, which doc 1 already classifies: what the player watched leaves
      // something on the ground, what nobody saw leaves only a chronicle line.
      if (classifyFailureResidue(checked) === 'undertaking_failed_visible') {
        recordFailureScar(graph, checked, tick);
      }
      if (checked.failureReason === 'abandoned_after_halts') {
        // The THR-726 lane's candidate mint. Doc 4 authors the minting rule; this
        // doc guarantees only that the event fires with owner + undertaking identity.
        events.push(buildAbandonMintEvent(graph, checked, tick, displayName));
        // …and the graph node the mint lane can actually read (THR-1298). The
        // TickEvent above stays for the chronicle; a flat TickEvent is invisible to
        // `gatherMintTuples`, which walks event *nodes*. Self-facing: the owner is
        // both actor and victim, so `createUndertakingOutcomeNode` writes no culprit
        // edge opposite them and the drives this mints are all soft ones.
        createUndertakingOutcomeNode({
          graph,
          project: checked,
          harmClass: 'undertaking_abandoned',
          tick,
          victimAgentId: checked.actorId,
          ascendantId: state.ascendantId,
          selfFacing: true,
        });
      }
      newHistory.push({
        tick,
        actorId: checked.actorId,
        templateId: checked.templateId,
        ambitionId: checked.ambitionId,
        verb: checked.verb,
        behaviorFamily: checked.behaviorFamily,
        displayName,
        targetNodeId: checked.targetNodeId,
        outcome: 'failed',
        graphOps: [],
        catalystSeeded: false,
      });
      continue;
    }

    // verdict === 'completed'
    const newProgress = checked.progress;

    {
      // Project complete — execute the world mutation
      const candidate: StrategicActionCandidate = {
        candidateId: project.projectId,
        templateId: project.templateId,
        ambitionId: project.ambitionId,
        actorId: project.actorId,
        verb: project.verb,
        executionMode: 'multi_tick_project',
        behaviorFamily: project.behaviorFamily,
        displayName: getStrategicTemplate(project.templateId)?.displayName ?? project.templateId,
        originLocationId: project.originLocationId,
        targetNodeId: project.targetNodeId,
        targetHex: project.targetHex,
        objectHandle: project.objectHandle,
        objectTypeId: project.objectTypeId,
        objectTier: project.objectTier,
        plannedBuildingId: project.plannedBuildingId,
        scoreComponents: {
          ambitionAlignment: 0, blockerRelief: 0, worldImpact: 0,
          catalystValue: 0, roleFit: 0,
          travelPenalty: 0, varietyPenalty: 0,
        },
        finalScore: 0,
        generationReason: 'ambition_progression',
      };

      // The band this work actually landed on — the readers a cell owes are graded by
      // it (THR-1428). It is already resolved on the checkpoint record, so no second
      // resolution is needed to grade a survey.
      const mutation = executeInstantMutation(state, graph, candidate, tick, checked.lastCheckpoint?.band, runtime);
      const ops = mutation.ops;
      completedOps.push(...ops);
      poolInvalidatedLocationIds.push(...mutation.poolInvalidatedLocationIds);

      // ── A hold is kept by working it (THR-1287) ──
      // The multi-tick arm of the same rule the instant path applies: `change:raise`
      // — improving the place — is a checkpointed cell, so its band is the one the
      // resolver was handed, and it renews only at `success_at_cost` or better.
      if (mutation.renewalRequest) {
        workingControls = applyControlRenewal(
          graph, workingControls,
          mutation.renewalRequest.actorId, mutation.renewalRequest.targetNodeId,
          mutation.renewalRequest.variant, mutation.renewalRequest.outcome,
          mutation.renewalRequest.checkpointed,
          tick, events,
        );
      }
      // A place that changed hands takes the loser's stance with it (THR-1287).
      if (mutation.seizeRetirement) {
        workingControls = applySeizeRetirement(
          graph, workingControls,
          mutation.seizeRetirement.targetNodeId, mutation.seizeRetirement.seizedById,
          tick, newHistory, events,
        );
      }

      // Anchored on what this completion created (THR-1511): the wake of a road is
      // offered in the town the road reaches, not at the fort it was laid from.
      const catalystSeeded = maybeSeedCatalyst(state, candidate, tick, rng, ops);
      // The meeting the work arranged, when its template names one (THR-1519) —
      // deterministic, no roll: a promise is the work's product, not its wake.
      maybePlantAppointmentPayoff(state, candidate, tick, ops);

      // Christening (THR-1291 §2): the work earns its proper name here, between the
      // mutation and the history write, because this is the one point where every
      // input is in scope — what was created, what was bound, who did it. Read the
      // bindings BEFORE releasing them: the ledger is what knows the ground this
      // undertaking actually stood on, and release is what forgets it.
      const christened = christenCompletedWork(state, graph, project, ops, tick);

      // The harm this completion did, if it did one (THR-1298). Emitted after the
      // mutation so the outcome node describes a world that has already changed, and
      // read from the template rather than the verb: `harmClass` is authored, so a
      // destroy that severs a network and one that razes a settlement mint different
      // drives instead of both reading as generic violence.
      //
      // The victim rides the runtime from the motive gate that licensed the verb —
      // re-deriving ownership here would read the graph *after* the razing, where the
      // owner's claim no longer exists.
      // ── Satisfaction door (THR-1298 slice 6) ──
      //
      // The first of the two: an undertaking pursued *under* a grievance completing is
      // the victim getting what they wanted. Read before the outcome node is written,
      // because the answer's own node has to carry the fact — that stamp is the whole
      // message the mint lane reads to suppress the counter-vendetta.
      //
      // Matched on `ambitionId`, not on the target: an agent who avenges themselves by
      // burning the culprit's charts rather than their hall has still answered the
      // grievance, and demanding the harm land on the original target would close only
      // the vendettas that happened to pick the symmetrical verb.
      // THR-1560: a work whose harm lands later (a hunt only plants the confront)
      // writes no outcome node and satisfies no grievance — the beast's death, if it
      // comes, closes the account through its own milestone. And a grievance against a
      // beast is never closed by some other project's completion.
      const payoffDeferred = getStrategicTemplate(project.templateId)?.deferredPayoff === true;
      const grievanceMatched = payoffDeferred ? undefined : findGrievanceForAmbitionTemplate(
        graph, checked.actorId, checked.ambitionId,
      );
      // THR-2283 — the tightened door. Only harm that lands on the grievance's culprit
      // answers it: a harm on a bystander no longer stamps `answersGrievance` (and so
      // no longer suppresses that bystander's own grievance), and no longer closes
      // anything. Whether the vow is *kept* is the ending rule's to say, below, once
      // the deed's node exists to be summed.
      const grievanceCulpritId = grievanceMatched?.properties.culpritAgentId;
      const signedVictimId = ops.find(o => o.success && o.harmClass)?.victimAgentId ?? checked.victimAgentId;
      const harmOnCulprit = typeof grievanceCulpritId === 'string'
        && (signedVictimId === grievanceCulpritId || checked.targetNodeId === grievanceCulpritId);
      const grievanceAnswered = harmOnCulprit && grievanceClosesOnCompletion(graph, grievanceMatched)
        ? grievanceMatched
        : undefined;
      const answeredMagnitude = grievanceAnswered
        ? (grievanceAnswered.properties.harmMagnitude as number | undefined)
        : undefined;
      const answeredChainDepth = grievanceAnswered
        ? ((grievanceAnswered.properties.chainDepth as number | undefined) ?? 0)
        : 0;

      const completedTemplate = getStrategicTemplate(project.templateId);

      // A **signed** cell decides its harm per completion, not per template (THR-1429).
      // `create × Condition` is one cell that blesses an ally and curses an enemy: only
      // the resolved sign knows which happened, and `harmClass` on the template is read
      // once for every completion of it. So an op may name the harm it actually did,
      // and that overrides the template's. Every other cell sets neither field and is
      // untouched — the template's authored class still wins by default.
      const signedHarm = ops.find(o => o.success && o.harmClass);
      const harmClass = payoffDeferred ? undefined : signedHarm?.harmClass ?? completedTemplate?.harmClass;
      // The victim normally rides the motive gate that licensed the verb. An ungated
      // cell — the curse rides `create` — has no gate to read one off, so the op names
      // the mortal it acted on.
      const harmVictimId = signedHarm?.victimAgentId ?? checked.victimAgentId;

      if (harmClass) {
        createUndertakingOutcomeNode({
          graph,
          project: checked,
          harmClass,
          tick,
          victimAgentId: harmVictimId,
          ascendantId: state.ascendantId,
          // An answer sits one link further down the chain than the harm it answers,
          // so an overshoot that *does* re-open the account opens it at the right
          // depth and the cap can eventually stop it.
          ...(grievanceAnswered && {
            answersGrievance: true,
            answeredMagnitude,
            chainDepth: answeredChainDepth + 1,
          }),
        });
      }

      // Closed after the node is written: the node describes the world at the moment
      // the harm landed, and the grievance was still standing then.
      //
      // THR-2283: a want with an ending row (every vendetta) is closed by the ending
      // rule, on this tick, so the deed and the ending it earns share a tick. A want
      // without one keeps the old door.
      const endingEdge = payoffDeferred ? undefined : findWantWithEndingsForTemplate(graph, checked.actorId, checked.ambitionId);
      if (endingEdge) {
        // THR-2284: a soft want's "work" ending names what the work raised or reached —
        // the christened work, else a node an op created, else the work's target.
        const createdNodeId = ops.find(o => o.success && o.createdId && graph.getNode(o.createdId))?.createdId;
        const workNodeId = christened?.nodeId ?? createdNodeId
          ?? (checked.targetNodeId && graph.getNode(checked.targetNodeId) ? checked.targetNodeId : undefined);
        const ended = evaluateWantEndings(graph, endingEdge, checked.actorId, tick, {
          door: 'work_completion',
          workDone: !(ops.length > 0 && ops.every(o => !o.success)),
          ...(workNodeId ? { workNodeId } : {}),
        });
        if (ended.event) events.push(ended.event);
      } else if (grievanceAnswered) {
        satisfyGrievance(
          graph, grievanceAnswered, checked.actorId, tick,
          `answered by ${checked.templateId}`,
        );
      }

      releaseUndertakingBindings(state, checked.projectId, tick);
      updatedProjects.push({ ...checked, progress: newProgress, status: 'completed', lastProgressTick: tick });
      // The deed by verb and object (THR-1434), named once here and carried on the
      // history entry and the completion event — the ledger and the chronicle read
      // the same reference.
      // A completion whose every op failed did nothing (THR-2031 review: a relic someone
      // else carried off first, no free ground, no room) — the ledger names no deed for it.
      const nothingDone = ops.length > 0 && ops.every(o => !o.success);
      const deed = nothingDone ? undefined : describeDeed(graph, candidate, checked, christened?.nodeId);

      // ── The capability rider (THR-1440) ──
      //
      // Grown BEFORE the calling recompute below, deliberately: a Reach that crosses a
      // tier on this completion should rename the mortal's calling on the same tick,
      // which is the whole point of the rider. Paid here and nowhere else on this path,
      // so the failure and abandonment terminals — which build their history through
      // `buildFailureHistory` — grow nothing, as the story's price for not finishing.
      const capabilityGrowth = growCapabilityOnCompletion(
        graph, project.actorId, completedTemplate, project.objectTier,
      );

      newHistory.push(createHistoryEntry(candidate, tick, ops, catalystSeeded, deed, capabilityGrowth, payoffDeferred));

      // A finished work is a deed the calling reads (THR-1299 slice 5) — the
      // second of its three event sites.
      {
        const callingChange = recomputeCalling(graph, project.actorId, tick, 'undertaking_complete');
        if (callingChange?.event) events.push(callingChange.event);
      }

      const actorNode = graph.getNode(project.actorId);
      // The completion moment carries the christened name instead of the template's
      // display name — "Kael completes The Saltway Ring", not "…completes Establish
      // Trade Network". The name is the payoff; the template id never reaches a player.
      //
      // THR-1299 slice 2: this is the completion moment's one TickEvent. It takes the
      // record's id, so the card is reachable from the chronicle line, and its
      // significance follows the record's presentation — an interrupt-tier completion
      // is the chronicle moment the plan names, a badge-tier one keeps the old value.
      const finishedName = christened?.name ?? candidate.displayName;
      // A cell's completion line is composed from the world — the object's name, its
      // holder, the place — never the template's display name (THR-1392 slice 2).
      const completedCell = getStrategicTemplate(project.templateId);
      // THR-1937: the op may say how the work came out (no free ground; a ruler's banner).
      const outcomeOp = ops.find(o => o.completionLine);
      const completionMessage = completedCell?.cellVariant && project.objectTypeId
        ? cellCompletionProse(graph, project, completedCell.cellVariant, outcomeOp && {
          line: outcomeOp.completionLine, objectId: outcomeOp.proseObjectId, ownerId: outcomeOp.proseOwnerId,
        }).text
        : `${actorNode?.name ?? project.actorId} completes: ${finishedName}`;
      if (completionMoment) {
        moments.push({ ...completionMoment, label: completionMessage, undertakingName: finishedName });
      }

      // ── The target's badge (THR-1429) ──
      //
      // The one moment record whose `actorId` is not the undertaking's actor. A mortal
      // who was cursed, or whose art was sealed, gets a badge on their own thread row —
      // because the affliction is a fact about *them*, and the actor's completion card
      // is on the wrong sheet to say so.
      //
      // Never an interrupt: `resolveMomentPresentation` fixes this class at `badge`,
      // and the record is built here rather than through `buildMoment` precisely
      // because that helper is `project.actorId`-shaped all the way down.
      if (harmClass === HARM_ON_AFFLICT && harmVictimId && harmVictimId !== project.actorId) {
        const victimName = graph.getNode(harmVictimId)?.name ?? harmVictimId;
        moments.push({
          id: `undertaking_afflicted_${project.projectId}_${tick}`,
          projectId: project.projectId,
          actorId: harmVictimId,
          templateId: project.templateId,
          momentClass: 'afflicted',
          presentation: 'badge',
          tick,
          label: `Something is on ${victimName} — ${actorNode?.name ?? project.actorId}'s doing`,
          undertakingName: finishedName,
          acknowledged: false,
        });
      }
      events.push({
        id: completionMoment?.id ?? `strategic_complete_${project.projectId}_${tick}`,
        tick,
        type: 'agent_action',
        message: completionMessage,
        significance: completionMoment?.presentation === 'interrupt'
          ? MOMENT_INTERRUPT_SIGNIFICANCE
          : MOMENT_COMPLETION_SIGNIFICANCE,
        actorId: project.actorId,
        // The same structured reference the ledger carries (THR-1434), so a chronicle
        // surface can link the object without parsing the line.
        ...(deed?.objectRef ? { refs: [deed.objectRef] } : {}),
      });

      // The christened name rides the completion trace that already fires here,
      // rather than an emission of its own (THR-1297 § Tracing: "additive payload
      // extensions on an existing interface", "no new trace categories").
      //
      // This is not only style. `decisionBoardLiveness` drains the trace ring buffer
      // per tick precisely because a multi-tick run overflows it (impediment #822),
      // so every extra emission per tick can evict another category's entries from
      // the sample. A separate christening trace did exactly that: it reddened that
      // test's frozen-desire pin intermittently, on a diff that authored no
      // `motivations` at all — a real defect wearing a flake's clothes.
      emitTrace({
        category: 'strategic_project_progress',
        tick,
        actorId: project.actorId,
        projectId: project.projectId,
        progress: newProgress,
        progressRequired: project.progressRequired,
        status: 'completed',
        christenedName: christened?.name,
        christenedNodeId: christened?.nodeId,
        // The rider rides the completion trace that already fires, for the same reason
        // the christened name does — no new category, no extra emission per tick.
        capabilityGrowth,
        ...(payoffDeferred ? { payoffDeferred: true } : {}),
        summary: christened
          ? `Project ${project.templateId} completed — christened "${christened.name}"`
          : `Project ${project.templateId} completed`,
      } as TraceEntry);
    }
  }

  // Update controls — tick neglect and degradation.
  //
  // Walks `workingControls`, not `currentState.controls` (THR-1287): a hold renewed by
  // a completion earlier in this same pass has `neglectTicks: 0`, and reading the
  // tick-start snapshot here would tick the pre-renewal record and discard the reset.
  const updatedControls: StrategicControlState[] = [];
  for (const control of workingControls) {
    // A collapsed stance is retired, never carried (THR-1286). Records used to
    // accumulate here forever at `active: false, degradation: 1`, and a dead record
    // was not inert: the control-pressure score read its frozen `neglectTicks` and
    // pinned the re-claim score at maximum. That scorer is gone with the ambition-
    // driven control family (THR-1303), but the retirement stays load-bearing — the
    // grid's `control:claim` cell still mints stances through this same loop. This
    // branch also drains dead records loaded from a world saved before the fix.
    if (!control.active) {
      retireControl(graph, control, tick, newHistory, events);
      continue;
    }

    // A stance cannot outlive what it controls. Removing a node takes its edges with
    // it, so a deleted target leaves a live record with no edge — the one shape that
    // still broke "live `controls` edges equal active stances" after the retirement
    // work above (seed 99 at tick 150: one stance on `loc_2`, a location deleted after
    // the stance was established). Retiring it now rather than waiting out ~30 ticks of
    // neglect keeps the invariant exact and costs one lookup per live stance.
    if (!graph.getNode(control.targetNodeId)) {
      retireControl(graph, control, tick, newHistory, events);
      continue;
    }

    const newNeglect = control.neglectTicks + 1;

    if (newNeglect > STRATEGIC_CONTROL_NEGLECT_GRACE_TICKS) {
      const newDegradation = Math.min(1, control.degradation + STRATEGIC_CONTROL_DEGRADATION_RATE);
      if (newDegradation >= 1) {
        // Control collapses — retired rather than kept as a dead record
        retireControl(graph, { ...control, neglectTicks: newNeglect, degradation: 1 }, tick, newHistory, events);
      } else {
        updatedControls.push({ ...control, neglectTicks: newNeglect, degradation: newDegradation });
      }
    } else {
      updatedControls.push({ ...control, neglectTicks: newNeglect });
    }
  }

  const updatedHistoryFull = pruneHistory([...currentState.history, ...newHistory], tick);

  return {
    strategicState: {
      // `...currentState` first, and it is load-bearing (THR-1321). This was a literal
      // naming only the three fields below, which silently dropped every *other* field
      // on `StrategicRuntimeState` once per tick — `bindings` and `mintQueue`, the two
      // the binder owns. Every sibling return in this module already spreads; this was
      // the one drifted writer.
      //
      // What that cost: the bind pass enqueues a mint in the `strategic_projects`
      // phase, and `phaseAgentLifecycle` drains it later in the same tick — but the
      // queue it pushed to was discarded with the old object before the valve ever saw
      // it. So a slot that needed a mint deferred on `awaiting_mint` forever, never
      // rolled, and timed out: `strategic_recruit_warband` measured 0 completions
      // against a no-cast baseline of 15. The dropped `bindings` is why the two
      // persistence modes measured identically — the ledger was wiped every tick, so
      // `must-persist` and `scene-only` were the same thing.
      //
      // A template whose slot binds to somebody already standing there was unaffected
      // and hid this: it binds within the pass and rolls the same tick, so it never
      // needs either field to survive the boundary.
      ...currentState,
      projects: updatedProjects,
      controls: updatedControls,
      history: updatedHistoryFull,
    },
    events,
    poolInvalidatedLocationIds,
    pendingEncounterSeeds,
    moments,
  };
}

// ─── Mentorship fold helpers (THR-1292 §3) ──────────────────────────

/** Whether this mentorship undertaking has already minted its `mentors` edge. */
function hasMentorshipEdge(graph: WorldGraph, project: StrategicProjectRuntime): boolean {
  return graph.getOutgoingEdges(project.actorId, 'mentors')
    .some(e => (e.properties.undertakingId as string | undefined) === project.projectId);
}

/** History row for an undertaking that ended without completing. */
function buildFailureHistory(
  project: StrategicProjectRuntime,
  tick: number,
  outcome: 'failed',
): StrategicHistoryEntry {
  return {
    tick,
    actorId: project.actorId,
    templateId: project.templateId,
    ambitionId: project.ambitionId,
    verb: project.verb,
    behaviorFamily: project.behaviorFamily,
    displayName: getStrategicTemplate(project.templateId)?.displayName ?? project.templateId,
    targetNodeId: project.targetNodeId,
    outcome,
    graphOps: [],
    catalystSeeded: false,
  };
}

// ─── Control Retirement ─────────────────────────────────────────────

/**
 * Retire a collapsed control stance (THR-1286): drop its `controls` edge, write the
 * collapse into history, announce it, and trace it.
 *
 * The history entry is the load-bearing part — it is what the re-claim cooldown in
 * `strategicActionCandidates` reads once the record itself is gone. `claim_control` is
 * the one strategic verb that never wrote history, which is why the existing
 * recent-duplicate variety guard was blind to control claims and the same target could
 * be re-proposed every tick (0 control history entries across a 150-tick seed-42 run).
 *
 * Mutates `history` and `events` in place — both are the caller's accumulators for this
 * tick, and the caller owns merging and pruning them.
 */
function retireControl(
  graph: WorldGraph,
  control: StrategicControlState,
  tick: number,
  history: StrategicHistoryEntry[],
  events: import('../types/gameState').TickEvent[],
  /**
   * Set when the stance ended because someone else took the place (THR-1287), rather
   * than because its holder let it go. Same retirement either way — the record and its
   * edge go — but the world hears a different sentence and the trace a different event.
   */
  seizedById?: string,
): void {
  const released = releaseControl(graph, control.actorId, control.targetNodeId);
  const displayName = getStrategicTemplate(control.templateId)?.displayName ?? control.templateId;

  history.push({
    tick,
    actorId: control.actorId,
    templateId: control.templateId,
    ambitionId: control.ambitionId,
    verb: 'control',
    behaviorFamily: control.behaviorFamily,
    displayName,
    targetNodeId: control.targetNodeId,
    outcome: 'failed',
    graphOps: ['release_control'],
    catalystSeeded: false,
  });

  const actorNode = graph.getNode(control.actorId);
  const seizerName = seizedById ? (graph.getNode(seizedById)?.name ?? seizedById) : undefined;
  events.push({
    id: `strategic_control_${seizedById ? 'seized' : 'lost'}_${control.controlId}_${tick}`,
    tick,
    type: 'agent_action',
    message: seizerName
      ? `${actorNode?.name ?? control.actorId} loses ${graph.getNode(control.targetNodeId)?.name ?? control.targetNodeId} to ${seizerName}`
      : `${actorNode?.name ?? control.actorId} loses control: ${displayName}`,
    significance: 0.5,
    actorId: control.actorId,
  });

  emitTrace({
    category: 'strategic_control_lifecycle',
    tick,
    actorId: control.actorId,
    targetNodeId: control.targetNodeId,
    event: seizedById ? 'seized' : 'collapsed',
    ...(seizedById && { seizedById }),
    edgeReleased: released.success && released.createdId !== undefined,
    summary: seizedById
      ? `Control seized: ${displayName} (${control.actorId} → ${control.targetNodeId}, taken by ${seizedById})`
      : `Control collapsed: ${displayName} (${control.actorId} → ${control.targetNodeId})`,
  } as TraceEntry);
}

/**
 * Retire every stance another mortal still holds on a place that has just changed
 * hands (THR-1287).
 *
 * `transferHolding` reads and writes `owns` edges only, so a Location held through a
 * `controls` stance reads as unowned to it and a seize becomes a grant: the seizer
 * gets a Freehold and the incumbent keeps a live record *and* a live `controls` edge
 * over somewhere that is no longer theirs. The stance would then sit out its full
 * grace-plus-degradation window before collapsing on a place the world had already
 * handed on. Retiring it here keeps THR-1286's invariant — *live `controls` edges
 * equal active stances* — exact across a change of hands, and it is the pin's repair.
 *
 * The seizer gets no stance: a seized place is a Freehold, not a hold (THR-1280).
 */
function applySeizeRetirement(
  graph: WorldGraph,
  controls: readonly StrategicControlState[],
  targetNodeId: string,
  seizedById: string,
  tick: number,
  history: StrategicHistoryEntry[],
  events: import('../types/gameState').TickEvent[],
): StrategicControlState[] {
  const kept: StrategicControlState[] = [];
  for (const control of controls) {
    if (control.active && control.targetNodeId === targetNodeId && control.actorId !== seizedById) {
      retireControl(graph, control, tick, history, events, seizedById);
      continue;
    }
    kept.push(control);
  }
  return kept;
}

// ─── A held town is a faction position (THR-1448) ────────────────────

/**
 * Open the standing each active stance holds with the Realm whose ground its town
 * sits on, once, and close it when the stance is gone.
 *
 * **The standing is a reading** (`holdStanding.ts`); this is its one write. When a
 * stance names a town on a Realm's ground and the ledger has not seen that stance,
 * the keeper joins the Realm through `joinFaction` — the same edge shape every other
 * membership path writes — and the membership is seeded with
 * `HOLD_STANDING_REPUTATION_SEED`, inside *subject* on the court ladder, so
 * `meetsFactionRankRequirement` opens (it answers `false` for a non-member) and the
 * court's own content reaches the keeper through `encounterAccess`. **`rank` is never
 * written**: it is a derived cache with disagreeing writers (THR-1211). A keeper who
 * is already a member gets `membershipMinted: false` and no seed — the standing
 * opens on the membership they earned.
 *
 * **Why one reconciliation and not a write at the claim arm.** A stance is minted in
 * the decision phase (`2a`), the `control:claim` completion arm of
 * `executeStrategicAction`, which the review lever also calls — neither has the
 * runtime, and the political map is the runtime's to own. Running here in `2a.55`,
 * one idempotent pass over every active stance keyed on the session ledger, is what
 * makes a fresh claim, a saved world and a world seeded with stances all take the
 * same path: the standing opens on the next `2a.55` pass after the stance exists.
 * One tick of lag against a ten-tick grace is invisible; two write sites that could
 * drift is not.
 *
 * **What ends it (Q5).** The standing ends exactly where the stance does — collapse
 * or seize, both of which retire the record before this runs — and the ledger entry
 * is traced closed. **The membership survives** at whatever reputation it earned; a
 * court remembers its keeper, and `REALM_REPUTATION_DECAY_MULTIPLIER` is the existing
 * mechanism that lets that memory fade. Retiring the edge here would be a second,
 * bespoke expulsion path.
 *
 * Fail-soft (NFP #4): a town in the wilds opens nothing and is ledgered `null` so it
 * is not re-asked every tick; `faction_not_found` traces the reason and opens the
 * standing on the ground alone; a projection that could not be built (`null`) means
 * every unledgered stance waits for the next pass rather than being ledgered wrong.
 *
 * `events` is the caller's accumulator for this tick, mutated in place — the same
 * contract `retireControl` and `applyControlRenewal` use.
 */
export function reconcileHoldStandings(
  graph: WorldGraph,
  controls: readonly StrategicControlState[],
  projection: RealmProjection | null,
  tick: number,
  ledger: Map<string, HoldStandingLedgerEntry>,
  events: import('../types/gameState').TickEvent[],
): void {
  const live = new Set<string>();

  for (const control of controls) {
    if (!control.active) continue;
    live.add(control.controlId);
    if (ledger.has(control.controlId)) continue;
    // No map this tick: leave the stance unledgered so the next pass asks again,
    // rather than recording a standing the ground could not be read for.
    if (!projection) continue;

    const realmNodeId = groundRealmNodeId(graph, projection, control.targetNodeId);
    if (!realmNodeId) {
      // A hold in the wilds is just a hold — nothing traced beyond the stance's own.
      ledger.set(control.controlId, { actorId: control.actorId, targetNodeId: control.targetNodeId, realmNodeId: null });
      continue;
    }

    const joined = joinFaction(graph, control.actorId, realmNodeId, tick);
    const membershipMinted = joined.changed;
    if (membershipMinted) {
      // Seed `reputation` — never `rank`. `joinFaction` wrote the guild-hall floor;
      // a keeper starts as a *subject*, the ladder's own second rung.
      const edge = findMembershipEdge(graph, control.actorId, realmNodeId);
      if (edge) {
        graph.updateEdge(edge.id, {
          properties: { ...edge.properties, reputation: HOLD_STANDING_REPUTATION_SEED },
        });
      }
    }

    ledger.set(control.controlId, { actorId: control.actorId, targetNodeId: control.targetNodeId, realmNodeId });

    const actorName = graph.getNode(control.actorId)?.name ?? control.actorId;
    const townName = graph.getNode(control.targetNodeId)?.name ?? control.targetNodeId;
    const realmName = graph.getNode(realmNodeId)?.name ?? realmNodeId;

    emitTrace({
      category: 'strategic_control_lifecycle',
      tick,
      actorId: control.actorId,
      targetNodeId: control.targetNodeId,
      event: 'position_opened',
      realmNodeId,
      membershipMinted,
      ...(joined.reason && joined.reason !== 'already_member' ? { membershipRefused: joined.reason } : {}),
      summary: `Standing opened: ${actorName} keeps ${townName} for ${realmName}${membershipMinted ? ' (membership minted)' : ''}`,
    } as TraceEntry);

    events.push({
      id: `hold_standing_opened_${control.controlId}_${tick}`,
      tick,
      type: 'agent_action',
      message: holdStandingOpenedMessage(actorName, townName, realmName),
      significance: HOLD_STANDING_EVENT_SIGNIFICANCE,
      actorId: control.actorId,
    });
  }

  // Standings whose stance is gone — collapsed or seized this tick, or drained on a
  // saved world's first pass. The membership stays; only the reading closes.
  for (const [controlId, entry] of [...ledger.entries()]) {
    if (live.has(controlId)) continue;
    ledger.delete(controlId);
    if (!entry.realmNodeId) continue;
    emitTrace({
      category: 'strategic_control_lifecycle',
      tick,
      actorId: entry.actorId,
      targetNodeId: entry.targetNodeId,
      event: 'position_closed',
      realmNodeId: entry.realmNodeId,
      summary: `Standing closed: ${graph.getNode(entry.actorId)?.name ?? entry.actorId} no longer keeps ${graph.getNode(entry.targetNodeId)?.name ?? entry.targetNodeId} for ${graph.getNode(entry.realmNodeId)?.name ?? entry.realmNodeId}`,
    } as TraceEntry);
  }
}

// ─── Control Upkeep — a hold is kept by working it (THR-1287) ───────

/** A hold that was renewed, before and after, for the trace and the chronicle line. */
export interface ControlRenewal {
  before: StrategicControlState;
  after: StrategicControlState;
}

/**
 * Renew a hold when its holder completes work on the very thing they hold.
 *
 * Pure over the controls array — it reads no graph and writes no state, so both the
 * instant and the multi-tick completion arms can fold its result into whichever
 * accumulator they own. The caller emits the trace and the chronicle line.
 *
 * **Renews when** the completed cell's variant is in `CONTROL_RENEWING_VARIANTS` and
 * the work cleared the band bar. For a **checkpointed** cell that is a rank test on
 * the exported `STEP_OUTCOMES` ladder (lower index is better) against
 * `STRATEGIC_CONTROL_RENEWAL_MIN_BAND` — deliberately **not** `isStepSuccess`, which
 * admits `near_miss` and would leave the constant decorative. An unknown or absent
 * band on a checkpointed cell ranks `-1` and renews nothing (fail-soft).
 *
 * **An instant cell's band is not a missing one.** `use × Location` — the harvest, and
 * the primary way a hold is worked — carries `UNDERTAKING_VERB_DURATION.use = [0,0,0]`,
 * so it synthesises as `instant`: no checkpoints, hence nothing it could have failed,
 * and the caller has already gated on at least one op succeeding. Reading a bandless
 * completion as a failure would make the plan's named primary path unreachable by
 * construction, which is the exact class of defect this ticket exists to remove: a
 * lever that cannot fire. THR-1450 found that class again in `yieldBandScale` and
 * closed it at the source — the instant arm now stamps `INSTANT_COMPLETION_BAND`, so
 * such a cell arrives here carrying the plain-success row rather than `undefined`.
 * Either way `checkpointed: false` renews on the completion alone and never consults
 * the band, which is why that fix did not move this function's behaviour.
 *
 * A holder can hold a target at most once — the claim arm refuses `already_controls`
 * and the grid's `control:claim` cell is offered only on `unowned` targets — so the
 * first active match is the match. Two would mean the claim path regressed, which is
 * a `console.warn` here and a red test there, never a silent double-renewal.
 *
 * **Most completions renew nothing** and take the empty-array early return: a mortal
 * holding a Location through `owns` (a founded settlement, a seized freehold) has no
 * `StrategicControlState` at all.
 */
export function renewControlStance(
  controls: readonly StrategicControlState[],
  actorId: string,
  targetNodeId: string | undefined,
  variant: UndertakingVerbVariant | undefined,
  outcome: string | undefined,
  checkpointed: boolean,
): { controls: StrategicControlState[]; renewed?: ControlRenewal } {
  const unchanged = () => ({ controls: [...controls] });

  if (controls.length === 0) return unchanged();
  if (!targetNodeId || !variant) return unchanged();
  if (!CONTROL_RENEWING_VARIANTS.includes(variant)) return unchanged();

  if (checkpointed) {
    // Rank on the ladder the type is derived from, so a seventh band cannot drift a
    // hand-written table out of sync. `indexOf` on an absent band is -1, which fails
    // the `>= 0` guard rather than passing the `<= minRank` comparison by accident.
    const rank = STEP_OUTCOMES.indexOf(outcome as typeof STEP_OUTCOMES[number]);
    const minRank = STEP_OUTCOMES.indexOf(STRATEGIC_CONTROL_RENEWAL_MIN_BAND);
    if (rank < 0 || rank > minRank) return unchanged();
  }

  const matches = controls.filter(
    c => c.active && c.actorId === actorId && c.targetNodeId === targetNodeId,
  );
  if (matches.length === 0) return unchanged();
  if (matches.length > 1) {
    console.warn(
      `[THR-1287] ${matches.length} active stances for ${actorId} on ${targetNodeId} — renewing the first; the claim path's guard has regressed.`,
    );
  }

  const before = matches[0];
  const after: StrategicControlState = {
    ...before,
    neglectTicks: 0,
    degradation: Math.max(0, before.degradation - STRATEGIC_CONTROL_RENEWAL_RECOVERY),
  };

  return {
    controls: controls.map(c => (c === before ? after : c)),
    renewed: { before, after },
  };
}

/**
 * `renewControlStance` plus the two things the world hears about it: the `renewed`
 * trace (always) and the recovery chronicle line (only when there was degradation to
 * recover — a healthy hold being worked is silent).
 *
 * `events` is the caller's accumulator for this tick and is mutated in place, matching
 * `retireControl`'s contract so the collapse and the recovery read as a pair.
 */
function applyControlRenewal(
  graph: WorldGraph,
  controls: readonly StrategicControlState[],
  actorId: string,
  targetNodeId: string | undefined,
  variant: UndertakingVerbVariant | undefined,
  outcome: string | undefined,
  checkpointed: boolean,
  tick: number,
  events: import('../types/gameState').TickEvent[],
): StrategicControlState[] {
  const result = renewControlStance(controls, actorId, targetNodeId, variant, outcome, checkpointed);
  if (!result.renewed) return result.controls;

  const { before, after } = result.renewed;
  const displayName = getStrategicTemplate(before.templateId)?.displayName ?? before.templateId;

  emitTrace({
    category: 'strategic_control_lifecycle',
    tick,
    actorId,
    targetNodeId: before.targetNodeId,
    event: 'renewed',
    variant,
    degradationBefore: before.degradation,
    degradationAfter: after.degradation,
    summary: `Control renewed by ${variant}: ${displayName} (${actorId} → ${before.targetNodeId})`,
  } as TraceEntry);

  if (before.degradation > 0) {
    const actorName = graph.getNode(actorId)?.name ?? actorId;
    const targetName = graph.getNode(before.targetNodeId)?.name ?? before.targetNodeId;
    events.push({
      id: `strategic_control_renewed_${before.controlId}_${tick}`,
      tick,
      type: 'agent_action',
      message: controlRenewalMessage(actorName, targetName),
      significance: CONTROL_RENEWAL_EVENT_SIGNIFICANCE,
      actorId,
    });
  }

  return result.controls;
}

/**
 * THR-1966 — the building a `create × place` sets out to raise: the site's town's next
 * building, picked when the work starts. Empty for any other cell or a site outside a
 * settlement (spread into the project, so the key is absent rather than undefined).
 */
function plannedBuildingOf(
  graph: WorldGraph,
  candidate: StrategicActionCandidate,
  variant: string | undefined,
): { plannedBuildingId?: string } {
  if (variant !== 'create' || candidate.objectTypeId !== 'place') return {};
  const siteId = candidate.targetNodeId
    ?? (candidate.objectHandle?.kind === 'node' ? candidate.objectHandle.nodeId : undefined);
  const site = siteId ? graph.getNode(siteId) : undefined;
  const parent = site && isPlaceNode(site) ? resolveToParentLocation(graph, site) : site;
  const def = plannedBuildingFor(graph, parent?.id);
  return def ? { plannedBuildingId: def.id } : {};
}

/** THR-1966 — a pack-raised Place of a type the building table knows becomes that building. */
function stampLegacyPlaceOp(graph: WorldGraph, op: GraphOpResult, actorId: string, typeId: string, tick: number): void {
  if (op.success && op.createdId) stampLegacyPlace(graph, actorId, op.createdId, typeId, tick);
}

// ─── Instant Mutation Dispatch ──────────────────────────────────────

// `resolveDurableActorLocation` moved to `tradeRouteOps.ts` (THR-1188) so the
// catalog trade verbs and this strategic pack cannot drift apart on what counts
// as a durable route endpoint. Behaviour is unchanged.

function executeInstantMutation(
  state: GameState,
  graph: WorldGraph,
  candidate: StrategicActionCandidate,
  tick: number,
  /**
   * The band the work's final checkpoint landed on (THR-1428).
   *
   * The multi-tick completion path reads it off `lastCheckpoint`. The instant path has
   * no checkpoint, so its caller stamps `INSTANT_COMPLETION_BAND` — the plain-success
   * row — before this runs (THR-1450). That used to be a contract this comment stated
   * and each reader was trusted to keep; two of them did not, so it is now supplied at
   * the call site and every reader is simply handed a band.
   *
   * Still optional, and still meaningfully absent in one case: a **checkpointed** cell
   * whose `lastCheckpoint` is missing. There the absence is a lost reading rather than
   * a terminal nothing could miss, and readers correctly take their failure arm.
   */
  outcome?: string,
  /**
   * The session runtime, when the caller owns one (THR-1937): a cell that moves a
   * faction's `controls` edge bumps the structural cache through it. The instant
   * path has none; the realm projection's fingerprint belt covers that one.
   */
  runtime?: SimulationRuntime,
): InstantMutationResult {
  const ops: GraphOpResult[] = [];
  const poolInvalidatedLocationIds: string[] = [];
  const targetId = candidate.targetNodeId;

  // ── The one resolver (THR-1392) ──
  // A candidate that names an object acts through its object type's declared verb
  // semantic; the per-template switch below is the template model and is deleted
  // when the flag flips. `UNDERTAKING_MODEL` gates *enumeration* (which cells the
  // board walks), not completion: a cell that is running — the review lever starts
  // one under `templates` to prove it — must resolve as a cell, or the proof
  // measures nothing (slice 3's live run found exactly that).
  const template = getStrategicTemplate(candidate.templateId);
  if (candidate.objectTypeId && candidate.objectHandle && template?.undertakingVerb) {
    const resolution = resolveUndertakingCompletion({
      state, graph,
      actorId: candidate.actorId,
      verb: template.undertakingVerb,
      // THR-1438: the cell the board actually proposed. Without it a candidacy
      // (`claim × Faction`, ownership `any`) would re-derive to `control:seize` at
      // completion and run the usurpation the mortal never attempted.
      variant: template.cellVariant,
      objectTypeId: candidate.objectTypeId,
      handle: candidate.objectHandle,
      tick,
      projectId: candidate.candidateId,
      originLocationId: candidate.originLocationId,
      targetNodeId: candidate.targetNodeId,
      outcome,
      runtime,
      // THR-1966: the building picked at the start, re-checked by the cell at completion.
      ...(candidate.plannedBuildingId && { params: { plannedBuildingId: candidate.plannedBuildingId } }),
    });
    ops.push(...resolution.ops);
    const succeeded = resolution.ops.some(o => o.success);
    if (targetId && succeeded) poolInvalidatedLocationIds.push(targetId);
    return {
      ops,
      poolInvalidatedLocationIds,
      // THR-1287: a hold is kept by working it. Reported only for a cell that actually
      // did something — a refused harvest renews nothing, and the clock keeps running.
      ...(succeeded && {
        renewalRequest: {
          actorId: candidate.actorId,
          targetNodeId: candidate.targetNodeId,
          variant: template.cellVariant,
          outcome,
          checkpointed: template.executionMode === 'multi_tick_project',
        },
      }),
      // THR-1287: a place that changed hands takes the loser's stance with it.
      ...(succeeded && template.cellVariant === 'control:seize' && candidate.targetNodeId && {
        seizeRetirement: { targetNodeId: candidate.targetNodeId, seizedById: candidate.actorId },
      }),
    };
  }

  // ── Hint-driven dispatch: templates declare their mutation via mutationHint ──
  const hint = template?.mutationHint;

  if (hint) {
    switch (hint.type) {
      case 'record_intelligence': {
        if (targetId) {
          ops.push(recordIntelligence(graph, candidate.actorId, targetId, hint.intelligenceType, tick));
        }
        break;
      }

      case 'create_sublocation': {
        if (targetId) {
          const actorNode = graph.getNode(candidate.actorId);
          const locNode = graph.getNode(targetId);
          const name = renderNameTemplate(hint.nameTemplate, actorNode?.name, locNode?.name);
          const op = createSublocation(graph, targetId, candidate.actorId, name, hint.sublocationTypeId, tick);
          stampLegacyPlaceOp(graph, op, candidate.actorId, hint.sublocationTypeId, tick);
          ops.push(op);
        }
        break;
      }

      case 'create_trade_route': {
        if (targetId) {
          // Anchor at the project's origin settlement when we have one — the
          // actor's completion-time location is often a transient transit hex
          // whose GC evaporates the route (THR-669).
          const sourceLocId =
            candidate.originLocationId ?? resolveDurableActorLocation(graph, candidate.actorId);
          if (!sourceLocId) {
            ops.push({ success: false, op: 'create_trade_route', error: 'no_durable_source_location' });
          } else if (sourceLocId !== targetId) {
            const routeResult = createTradeRoute(graph, sourceLocId, targetId, candidate.actorId, tick);
            ops.push(routeResult);

            // THR-1308: the route gains an identity face — the node the Route object
            // *is*. One writer since THR-1436 (`mintRouteIdentity`, shared with the
            // `create × Route` cell and THR-1437's seeded routes); minted only when
            // the edge actually landed, and a failure to mint leaves the edge standing.
            if (routeResult.success) {
              ops.push(mintRouteIdentity(graph, sourceLocId, targetId, routeResult.createdId, candidate.actorId, tick));
            }
          }
        }
        break;
      }

      // ── The T2 tier: places, and taking them back (THR-1308) ────

      case 'create_location': {
        const anchorLocId =
          hint.anchor === 'target_hex'
            ? targetId
            : (candidate.originLocationId ?? getAgentLocationId(graph, candidate.actorId));
        const anchorHex = anchorLocId ? resolveLocationToHex(graph, anchorLocId) : null;

        if (!anchorHex) {
          ops.push({ success: false, op: 'create_location', error: 'no_anchor_hex' });
          break;
        }

        const site = findUnclaimedSite(graph, anchorHex);
        if (!site) {
          // Every hex in range is built up. A refusal, not a fallback — see
          // `findUnclaimedSite`.
          ops.push({ success: false, op: 'create_location', error: 'no_unclaimed_site' });
          break;
        }

        const actorNode = graph.getNode(candidate.actorId);
        const anchorNode = anchorLocId ? graph.getNode(anchorLocId) : undefined;
        ops.push(
          createLocation(
            graph,
            site,
            candidate.actorId,
            renderNameTemplate(hint.nameTemplate, actorNode?.name, anchorNode?.name),
            hint.locationSubtype,
            tick,
            { prosperity: hint.prosperity ?? FOUNDED_SETTLEMENT_INITIAL_PROSPERITY },
          ),
        );
        break;
      }

      case 'blockade_route': {
        if (targetId) {
          ops.push(blockadeRoute(graph, candidate.actorId, targetId, tick));
        }
        break;
      }

      case 'create_relation_edge': {
        if (targetId) {
          const [source, target] = hint.direction === 'actor_to_target'
            ? [candidate.actorId, targetId]
            : [targetId, candidate.actorId];
          const result = createRelationEdge(graph, source, target, hint.edgeType, tick, hint.properties);
          ops.push(result);
          // THR-1184: a minted `sacred_route` changes what its destination can host, and
          // the encounter cache is only rebuilt on structural invalidation — so without
          // this the new pool waits for an unrelated system to notice. Report the
          // location; the caller (which owns the runtime) does the refresh.
          if (result.success && ENCOUNTER_POOL_INVALIDATING_EDGE_TYPES.has(hint.edgeType)) {
            const destination = graph.getNode(target);
            if (destination?.type === 'location') poolInvalidatedLocationIds.push(target);
          }
        }
        break;
      }

      case 'modify_location_property': {
        if (targetId) {
          ops.push(modifyLocationProperty(graph, targetId, hint.property, hint.delta, hint.clamp));
          // A timed boost stamps its own expiry; `phaseStrategicProjects` sweeps it
          // (THR-1292 §3 — rehomed from the retired `phaseInitiativeProgress`).
          if (hint.expiresAfterTicks != null) {
            const locNode = graph.getNode(targetId);
            if (locNode) {
              locNode.properties[`${hint.property}${LOCATION_BOOST_EXPIRY_SUFFIX}`] =
                tick + hint.expiresAfterTicks;
            }
          }
        }
        break;
      }

      // ── The explorer economy (THR-1297 §7) ──────────────────────
      // Each writes into a system that already has consumers, so a chart verb's
      // find becomes a lead the world acts on rather than a private score.

      case 'spawn_clue': {
        if (targetId) {
          ops.push(spawnClue(
            graph, candidate.actorId, targetId, tick,
            hint.magnitude, hint.precision, hint.detail,
          ));
        }
        break;
      }

      case 'seed_knows_of': {
        if (targetId) {
          ops.push(seedKnowsOf(graph, candidate.actorId, targetId, tick));
        }
        break;
      }

      case 'mint_treasure_map': {
        if (targetId) {
          ops.push(mintTreasureMap(graph, candidate.actorId, targetId, tick, hint.consumeOnEvent));
        }
        break;
      }

      case 'mint_leverage_mark': {
        if (targetId) {
          ops.push(mintLeverageMark(
            graph, candidate.actorId, targetId, hint.secretType, hint.magnitude, tick,
          ));
        }
        break;
      }

      case 'press_the_mark': {
        if (targetId) {
          ops.push(pressTheMark(
            graph, candidate.actorId, targetId, hint.favorMagnitude, hint.context, tick,
          ));
        }
        break;
      }

      // No `targetId` guard: a masterwork is made *by* someone, not *to* something.
      // Gating it on a target would make the one kind whose object belongs to its
      // maker silently unbuildable wherever the target rule came up empty.
      case 'mint_masterwork': {
        // THR-1570: the world seed switches the item generator on; the band the work
        // landed on decides how remarkable the thing is.
        ops.push(mintMasterwork(graph, candidate.actorId, hint.craftTag, tick, hint.tier, {
          worldSeed: state.seed,
          outcomeBand: outcome,
        }));
        break;
      }

      // ── The T3 tier: organisations, and breaking them (THR-1309) ──

      case 'create_group': {
        if (hint.groupKind === 'company') {
          // The bound `recruit` cast — the people this undertaking actually engaged,
          // minted by the bind pass when nobody suitable stood there. At completion
          // `candidate.candidateId` IS the projectId (see the synthesized candidate
          // above), which is what makes this ledger read possible at all.
          const boundRecruitIds = getBindings(state.strategicState)
            .filter(b =>
              b.projectId === candidate.candidateId &&
              b.castKey === WARBAND_RECRUIT_CAST_KEY &&
              b.kind === 'actor' &&
              b.status === 'live')
            .map(b => b.nodeId);
          const raised = raiseWarband(state, candidate.actorId, boundRecruitIds);
          ops.push(raised);
          // A raised band changes what the place can host — the same reason
          // `create_sublocation` invalidates (THR-1184). Anchor on the commander's
          // own location: the company node carries no `located_at` of its own.
          if (raised.success) {
            const locId = getAgentLocationId(graph, candidate.actorId);
            if (locId) poolInvalidatedLocationIds.push(locId);
          }
          break;
        }

        // ── faction ──
        if (!hint.factionSeed) {
          // Authoring error rather than a world state: a faction with no seed has no
          // content ids, and the op would mint an order whose encounters resolve to
          // nothing. Refuse loudly rather than found something inert.
          ops.push({ success: false, op: 'create_group', error: 'faction_seed_missing' });
          break;
        }
        if (!targetId) {
          ops.push({ success: false, op: 'create_group', error: 'no_target_location' });
          break;
        }

        const actorNode = graph.getNode(candidate.actorId);
        const locNode = graph.getNode(targetId);
        const orderName = renderNameTemplate(
          hint.nameTemplate ?? hint.factionSeed.nameTemplate,
          actorNode?.name,
          locNode?.name,
        );
        const founded = foundFaction(
          state,
          candidate.actorId,
          targetId,
          hint.factionSeed,
          // The order inherits the shape of the work that chartered it — see
          // `foundFaction`'s note on why this is the template's profile and not a
          // capability bag read off the founder.
          template?.reachProfile ?? {},
          orderName,
          tick,
        );
        ops.push(founded);
        if (founded.success) poolInvalidatedLocationIds.push(targetId);
        break;
      }

      case 'reinforce_group': {
        if (targetId) {
          const boundRecruitIds = getBindings(state.strategicState)
            .filter(b =>
              b.projectId === candidate.candidateId &&
              b.castKey === WARBAND_RECRUIT_CAST_KEY &&
              b.kind === 'actor' &&
              b.status === 'live')
            .map(b => b.nodeId);
          ops.push(reinforceWarband(state, candidate.actorId, targetId, boundRecruitIds));
        } else {
          ops.push({ success: false, op: 'reinforce_group', error: 'no_target_group' });
        }
        break;
      }

      case 'disband_group': {
        if (targetId) {
          ops.push(disbandGroup(state, targetId));
        } else {
          ops.push({ success: false, op: 'disband_group', error: 'no_target_group' });
        }
        break;
      }

      case 'no_mutation':
        // Intentional no-op (control stances, seed_encounter modes)
        break;
    }
  } else {
    // ── Legacy fallback for templates without mutationHint ──
    // (Kept temporarily for backward compatibility — remove once all templates have hints)
    switch (candidate.templateId) {
      case 'strategic_survey_market':
        if (targetId) ops.push(recordIntelligence(graph, candidate.actorId, targetId, 'market_survey', tick));
        break;
      case 'strategic_negotiate_storage':
        if (targetId) ops.push(recordIntelligence(graph, candidate.actorId, targetId, 'storage_rights', tick));
        break;
      case 'strategic_establish_trade_route': {
        if (targetId) {
          const actorEdges = graph.getOutgoingEdges(candidate.actorId, 'located_at');
          const actorLocId = actorEdges[0]?.target;
          if (actorLocId && actorLocId !== targetId) {
            ops.push(createTradeRoute(graph, actorLocId, targetId, candidate.actorId, tick));
          }
        }
        break;
      }
      // These two legacy arms predate `mutationHint` and duplicated the hint path's
      // name string by hand — including its trailing-s bug (THR-1297 §5 "fixes in
      // passing"). They now render through the same one renderer, so the possessive
      // rule cannot be right in one place and wrong in the other.
      case 'strategic_build_warehouse': {
        if (targetId) {
          const op = createSublocation(
            graph, targetId, candidate.actorId,
            renderNameTemplate(LEGACY_NAME_TEMPLATE, graph.getNode(candidate.actorId)?.name, graph.getNode(targetId)?.name, 'Warehouse'),
            'warehouse', tick,
          );
          stampLegacyPlaceOp(graph, op, candidate.actorId, 'warehouse', tick);
          ops.push(op);
        }
        break;
      }
      case 'strategic_found_guild_chapter': {
        if (targetId) {
          const op = createSublocation(
            graph, targetId, candidate.actorId,
            renderNameTemplate(LEGACY_NAME_TEMPLATE, graph.getNode(candidate.actorId)?.name, graph.getNode(targetId)?.name, 'Guild Chapter'),
            'guild_chapter', tick,
          );
          stampLegacyPlaceOp(graph, op, candidate.actorId, 'guild_chapter', tick);
          ops.push(op);
        }
        break;
      }
      default:
        break;
    }
  }

  if (ops.length > 0) {
    emitTrace({
      category: 'strategic_world_change',
      tick,
      actorId: candidate.actorId,
      verb: candidate.verb,
      graphOps: ops.map(o => `${o.op}:${o.success ? 'ok' : o.error}`),
      catalystSeeded: false,
      affectedNodeIds: ops.filter(o => o.createdId).map(o => o.createdId!),
      summary: `Strategic world change: ${ops.length} ops (${ops.filter(o => o.success).length} succeeded)`,
    } as TraceEntry);
  }

  return { ops, poolInvalidatedLocationIds };
}

// ─── Catalyst Seeding ───────────────────────────────────────────────

function maybeSeedCatalyst(
  state: GameState,
  candidate: StrategicActionCandidate,
  tick: number,
  rng: () => number,
  /**
   * The completion's own ops (THR-1511), read for what the work *created* so the
   * wake can be anchored where the object stands. The `seed_encounter` arm has no
   * mutation and passes nothing; the anchor then falls back to the object handle
   * and the target, and past those to the actor's feet at fire time.
   */
  ops: readonly GraphOpResult[] = [],
): boolean {
  const template = getStrategicTemplate(candidate.templateId);
  const catalystQuery = template?.catalystQuery;
  const catalystIds = template?.catalystEncounterIds ?? [];
  if (!catalystQuery && catalystIds.length === 0) return false;

  if (rng() > STRATEGIC_CATALYST_SEED_CHANCE) return false;

  // THR-1511: the wake is offered where the work stands, not where the actor does.
  // Every catalyst family is gated to settlements and an undertaking completes
  // wherever its actor happens to be — a route laid from a fort, an army raised in
  // the field — so a seed judged at the feet withered 8 times in 14 on seed 42.
  // Resolved here, at the one point the created object is in scope, and honoured
  // by `resolveSeedByQuery` ahead of the target's current location. `undefined`
  // when the work made nothing that stands anywhere (a masterwork), and the seed
  // then takes exactly the pre-THR-1511 path.
  const resolutionLocationId = catalystAnchorLocationId(state.graph, candidate, ops);

  // THR-1488 — a query names the catalyst by kind and tags, and is resolved at *fire*
  // time by `evaluateEncounterSeeds` rather than here, so the catalyst path and the
  // aftermath path share one resolution site. This is the migration direction and the
  // query wins where both are authored.
  //
  // The literal-id path below is kept for one release for packs that have not
  // migrated, and it has never once worked: every id the packs spell is
  // `encounter_<name>` while the corpus spells encounters `encounter.<name>`, so all
  // thirty-three resolve to nothing and the seed they plant withers on arrival. That
  // is why `catalystQuery` is not merely nicer — it is the first version of this
  // feature that can fire. `check:undertaking` fails an unresolvable literal, which is
  // what empties the field.
  //
  // PRNG note (NFP #3): the id path still makes its two calls (chance, then pick) so
  // an un-migrated pack's stream is unchanged; the query path makes only the chance
  // call here and spends its draw at the seeding site.
  const catalystId = catalystQuery
    ? undefined
    : catalystIds[Math.floor(rng() * catalystIds.length)];

  // Seed it through the existing pending encounter seed mechanism.
  //
  // THR-992: this literal used to write `id` / `sourceActionId` and omit five
  // required fields — a shape that is not a `PendingEncounterSeed` at all, and
  // which the red typecheck baseline (THR-489) hid. It reached the shared pool
  // live: seed 42 / medium held two such entries at tick 132. Every consumer
  // that reads `.seedId` inherited the hazard (`phaseRouteEvents` threw its
  // whole phase on one), and the seeds that did spawn carried `undefined` into
  // every trace and player-facing label. The actor is part of the id because
  // two agents can complete the same strategic template on the same tick.
  const seed: PendingEncounterSeed = {
    seedId: `catalyst_${candidate.templateId}_${candidate.actorId}_${tick}`,
    // The candidate id is what `sourceActionId` was carrying — kept, in the
    // field the shared shape actually defines for provenance.
    sourceEncounterId: candidate.candidateId,
    // The provenance the seeding site reads to trace the query at `undertaking_catalyst`
    // (THR-1497) — a literal here and a literal there is how the site went unemitted.
    sourceReactionId: STRATEGIC_CATALYST_REACTION_ID,
    templateId: catalystId,
    query: catalystQuery,
    targetAgentId: candidate.actorId,
    ...(resolutionLocationId ? { resolutionLocationId } : {}),
    eligibleAfterTick: tick + STRATEGIC_CATALYST_SEED_DELAY_TICKS,
    priority: STRATEGIC_CATALYST_SEED_PRIORITY,
    seedLabel: `the wake of ${candidate.displayName}`,
    plantedTick: tick,
  };

  // Append to pending seeds (mutable state update — consistent with existing pattern)
  const existingSeeds = state.pendingEncounterSeeds ?? [];
  state.pendingEncounterSeeds = [...existingSeeds, seed];

  return true;
}

// ─── Appointment payoff (THR-1519) ──────────────────────────────────

/**
 * A work whose payoff is a meeting: on completion, plant an appointment seed on the
 * actor through slice 1's one planter (`plantAppointmentPromise`).
 *
 * - **Place** — where the work stands, resolved exactly as the catalyst anchor is
 *   (`catalystAnchorLocationId`): for `create × Agreement` the site is the mortal the
 *   secret was dug up about, so the place is the Location they stand at when the
 *   work finishes. A site with no place (a faction, a trait) refuses
 *   `place_unresolved` and the seed plants placeless — today's fail-soft.
 * - **Counterparty** — the site when it is a non-faction mortal other than the
 *   actor; the promise is then owed to them. Otherwise the place is the creditor.
 * - **Due** — completion + the payoff's `delayTicks`
 *   (`UNDERTAKING_APPOINTMENT_DELAY_TICKS`).
 * - **Branches** — the kept branch is the seed's own `query`; the missed branch rides
 *   the `appointment` block and the seeding site rewrites the seed to it when the
 *   window closes. Both are queries; the contract's `catalysts` block refuses a
 *   dead one.
 *
 * No PRNG (NFP #3): unlike the catalyst there is no chance roll, so the rng stream
 * of every pre-THR-1519 run is unchanged. Returns whether a seed was planted at all
 * (placed or placeless); a template without a payoff returns `false` and touches
 * nothing. Exported for the unit test.
 */
export function maybePlantAppointmentPayoff(
  state: GameState,
  candidate: StrategicActionCandidate,
  tick: number,
  ops: readonly GraphOpResult[] = [],
): boolean {
  const template = getStrategicTemplate(candidate.templateId);
  const payoff = template?.appointmentPayoff;
  if (!payoff) return false;

  const seedId = `appointment_${candidate.templateId}_${candidate.actorId}_${tick}`;
  const site = candidate.targetNodeId ? state.graph.getNode(candidate.targetNodeId) : undefined;
  // THR-1560: a meeting aimed at its site needs a site to aim at. A beast that died
  // while the hunt was prepared is no one's to face — no promise, no seed.
  if (payoff.inheritSiteAsTarget && (!site || isAgentGone(site))) return false;
  // THR-1664: a survey of a town arranges nothing — only the site classes the row names.
  if (!siteClassAdmits(site, payoff.siteClasses)) return false;
  const dueTick = tick + (payoff.delayTicks ?? UNDERTAKING_APPOINTMENT_DELAY_TICKS);
  // THR-1664: the visit is to a lead the survey left `narrowed`, and one pending visit
  // per holder per ruin — the seed id below is tick-keyed, so a repeat survey would
  // otherwise plant a duplicate. The gate stamps `pendingVisitDueTick` on the lead.
  let claimedLeadId: string | undefined;
  if (payoff.leadVisit) {
    const claim = site ? claimLeadVisit(state.graph, candidate.actorId, site.id, tick, dueTick, seedId) : undefined;
    if (!claim?.admitted) {
      const reason = claim?.reason ?? 'no_lead';
      emitTrace({
        tick, category: 'appointment_planted', agentId: candidate.actorId,
        seedId, locationId: site?.id ?? '', dueTick,
        windowTicks: payoff.windowTicks ?? APPOINTMENT_WINDOW_TICKS,
        templateId: candidate.templateId, source: 'undertaking',
        refused: `lead_visit_${reason}`, seedWithheld: true,
        summary: `No visit arranged to ${site?.name ?? candidate.targetNodeId ?? 'the site'} for ${candidate.actorId}: ${reason}`,
      });
      return false;
    }
    claimedLeadId = claim.leadId;
  }
  // A beast's meeting is at its den (the lair it belongs to), the place the one-confront
  // refusal and the draw gate both read; every other site is where the work stands.
  const siteIsMonster = isMonster(site);
  const placeId = (siteIsMonster && site ? monsterLairId(state.graph, site.id) : undefined)
    ?? catalystAnchorLocationId(state.graph, candidate, ops);
  // The creditor: a non-faction mortal site other than the actor — never a monster
  // (THR-1560), so a hunter owes the lair, not the beast, their word.
  const counterpartyId = site && site.type === 'actor' && site.properties.actorType !== 'faction'
    && site.id !== candidate.actorId && !siteIsMonster
    ? site.id
    : undefined;

  const result = plantAppointmentPromise({
    graph: state.graph,
    pendingSeeds: state.pendingEncounterSeeds ?? [],
    seedId,
    targetAgentId: candidate.actorId,
    placeId,
    counterpartyId,
    tick,
    dueTick,
    windowTicks: payoff.windowTicks,
    missed: payoff.missed,
    seedLabel: payoff.seedLabel,
    templateId: candidate.templateId,
    authoredPlaceRef: candidate.targetNodeId,
    source: 'undertaking',
    inheritSiteAsTarget: payoff.inheritSiteAsTarget,
    pullMult: payoff.pullMult,
    requirePlace: payoff.requirePlace,
    pricedByHex: payoff.pricedByHex,
  });

  // THR-1560: a meeting that must have a place is never planted placeless — a refused
  // promise pushes no seed (the planter traced the refusal with `seedWithheld`).
  // THR-1696: the lead gate stamped before the planter could refuse; no appointment
  // means no visit, so the stamp goes too (else the lead is spared decay and every
  // repeat survey is refused `visit_pending` for a visit nobody arranged).
  if (claimedLeadId && !result.planted) releaseLeadVisit(state.graph, claimedLeadId, dueTick);
  if (payoff.requirePlace && !result.planted) return false;

  const seed: PendingEncounterSeed = {
    seedId,
    sourceEncounterId: candidate.candidateId,
    // Read back by `seedQuerySite` so the resolution traces at `undertaking_appointment`.
    sourceReactionId: UNDERTAKING_APPOINTMENT_REACTION_ID,
    query: payoff.meeting,
    targetAgentId: candidate.actorId,
    eligibleAfterTick: dueTick,
    priority: UNDERTAKING_APPOINTMENT_SEED_PRIORITY,
    seedLabel: payoff.seedLabel,
    plantedTick: tick,
    ...(result.planted ? { appointment: result.planted } : {}),
    // The kept branch is aimed at the site (THR-1560): the confront fights the beast.
    // The missed rewrite drops it, because the planted appointment carries the flag.
    ...(payoff.inheritSiteAsTarget && site ? { inheritedTargetId: site.id } : {}),
  };
  state.pendingEncounterSeeds = [...(state.pendingEncounterSeeds ?? []), seed];
  return true;
}

// ─── History Helpers ────────────────────────────────────────────────

function createHistoryEntry(
  candidate: StrategicActionCandidate,
  tick: number,
  ops: GraphOpResult[],
  catalystSeeded: boolean,
  deed?: UndertakingDeed,
  capabilityGrowth?: UndertakingCapabilityGrowth,
  payoffDeferred = false,
): StrategicHistoryEntry {
  return {
    tick,
    actorId: candidate.actorId,
    templateId: candidate.templateId,
    ambitionId: candidate.ambitionId,
    verb: candidate.verb,
    behaviorFamily: candidate.behaviorFamily,
    displayName: candidate.displayName,
    targetNodeId: candidate.targetNodeId,
    outcome: 'completed',
    graphOps: ops.map(o => `${o.op}:${o.success ? 'ok' : o.error}`),
    catalystSeeded,
    ...(deed ? { deed } : {}),
    ...(capabilityGrowth ? { capabilityGrowth } : {}),
    ...(payoffDeferred ? { payoffDeferred: true } : {}),
  };
}

function pruneHistory(
  history: StrategicHistoryEntry[],
  tick: number,
): StrategicHistoryEntry[] {
  const windowStart = tick - STRATEGIC_HISTORY_WINDOW_TICKS;
  return history.filter(h => h.tick >= windowStart);
}
