/**
 * Encounter Filter Pipeline — 5-stage reduction from ~1000 cache entries
 * to ~40 scored candidates per agent.
 *
 * Stages:
 *   1. Awareness + Faction — distance-limited visibility + faction network intel
 *   2. Visibility — visibleTo filter (faction/agent/archetype/culture gating)
 *   3. Prerequisites — chains, traits, faction joins, and actor eligibility
 *      (group-exclusive `minGroupMembers`, confrontation `requiresOpposingBand`,
 *      the lair-monster hunt's `requiresLiveMonster`)
 *   3b. Story breath (THR-1715) — a pause-mode mortal inside her breath starts
 *      daily life only (`PAUSED_STORY_BREATH_TICKS`); pass-through for all others
 *   3c. Protagonist role fit (THR-1982) — a job-cast template (`protagonistRoles`)
 *      waits for a mortal whose `npcRole` fits; roleless actors pass
 *   4. Threat — courage/capability vs threat-rating tolerance check
 *   5. Performance Cap — cap at MAX_SCORED_CANDIDATES with diversity floor
 *
 * ─── Constants ──────────────────────────────────────────────────
 * | Name                   | Default | Purpose                                       |
 * |------------------------|---------|-----------------------------------------------|
 * | MAX_SCORED_CANDIDATES  | 40      | Hard cap on candidates forwarded to scoring    |
 * | MIN_DIVERSITY_SLOTS    | 1       | Minimum entries preserved per encounter type   |
 * | THREAT_FLOOR_FILTER    | true    | Whether threat stage is active                 |
 *
 * ─── Tracing ────────────────────────────────────────────────────
 * Emits FilterPipelineTrace with counts after each stage.
 *
 * ─── Fail-soft ──────────────────────────────────────────────────
 * | Failure case                    | Fallback                              |
 * |---------------------------------|---------------------------------------|
 * | Missing agent node              | Return empty candidates + trace zeros |
 * | Any individual stage throws     | Catch, skip stage, use previous input |
 * | Empty input                     | Fast-path return empty                |
 *
 * ─── PRNG ───────────────────────────────────────────────────────
 * None — deterministic pipeline, no randomness.
 */

import { WANT_AIM_CAP_RESERVE } from '../data/want-aims';
import type { EncounterCacheEntry } from './encounterCache';
import type { WorldGraph } from './graph';
import type { FilterPipelineTrace } from '../types/trace';
import type { ThreatRating } from '../types/encounter';
import { filterByAwareness, resolveLocationToHex } from './encounterAwareness';
import { hexDistance } from '../lib/hexMath';
import { brokenGateActive } from './brokenState';
import { getFactionAwarenessEntries } from './factionAwareness';
import { isEncounterVisibleToAgent } from './questVisibility';
import { computeCapability, computeReachShare } from './domainCapability';
import {
  THREAT_CAPABILITY_BANDS,
  THREAT_COURAGE_THRESHOLD,
  THREAT_PRUDENCE_THRESHOLD,
} from '../types/encounter';
import type { ReachDomain, TraitDefinitionProperties } from '../types/traits';
import { getChainProgress, isChainStageUnlocked } from './encounterChains';
import { livingGroupMemberCount } from './groups/groupQueries';
import { hasOpposingBand } from './groups/bandOpposition';
import { hasLiveLairMonsterAt } from './monsters/liveMonster';
import { factionBindingAllows } from './factionEncounterBinding';
import { liveHuntFavourAtLocation } from './monsters/hunts';
import { collectGrantedTraits, GRANTED_TRAIT_EFFECTIVE_LEVEL } from './effects/effectQueries';
import { collectBearerTraitRefs, bearerMatchesPredicate } from './traitRefIndex';
import type { BearerTraitRefs } from './traitRefIndex';
import { GROUP_MIN_MEMBERS } from '../data/group-constants';
import { getUnifiedTemplateById } from '../data/unified-action-templates';
import { FACTION_ENCOUNTER_META } from '../data/faction-encounter-content';
import { resolveMetaFactionDefId } from './factionMetaScope';
import { getFactionDefinition } from '../data/faction-definition-lookup';
import type { FactionEncounterMeta } from '../types/faction';
import { meetsFactionRankRequirement } from './factionReputation';
import { meetsReputationWithRequirement } from './reputation';
import { missingRequiredReputation } from './reputationFit';
import type { HoldReader } from './holdStanding';
import type { EligibilityFunnelCounters } from './kpi/gameplayKpi';
import { KPI_FUNNEL_MAX_TEMPLATES } from './kpi/kpiConstants';
import { BRANCHING_QUEST_SKIP_OUTGROWTH, BRANCHING_CAP_RESERVE } from './encounter/branchingConstants';

// ─── Constants (re-exported from central tuning file) ───────────
export {
  MAX_SCORED_CANDIDATES,
  MIN_DIVERSITY_SLOTS,
  THREAT_FLOOR_FILTER,
  OUTGROWTH_CAP_THRESHOLD,
  OUTGROWTH_FILTER_ENABLED,
  PERSONAL_OFFER_CAP_RESERVE,
  SOCIAL_OFFER_CAP_RESERVE,
  JOURNEY_GOAL_CAP_RESERVE,
} from '../data/agent-behavior-constants';

import {
  MAX_SCORED_CANDIDATES,
  MIN_DIVERSITY_SLOTS,
  THREAT_FLOOR_FILTER,
  OUTGROWTH_CAP_THRESHOLD,
  OUTGROWTH_FILTER_ENABLED,
  PERSONAL_OFFER_CAP_RESERVE,
  SOCIAL_OFFER_CAP_RESERVE,
  JOURNEY_GOAL_CAP_RESERVE,
  ANOMALY_SITE_CAP_RESERVE,
  ANOMALY_SITE_TEMPLATE_PREFIX,
  ANOMALY_SITE_MAX_HEX_DISTANCE,
  CAP_FILL_DISTINCT_FIRST,
  CAP_FILL_ROTATE,
  CAP_FILL_LOCAL_SLOTS,
  CAP_FILL_LOCAL_ORDER,
  type CapFillLocalOrder,
} from '../data/agent-behavior-constants';
import { hashString } from './factionAmbitions';
import { isRoutineTemplate, storyBreathRemaining } from './attentionCadence';
import { emitTrace } from './traceBuffer';
import { PROTAGONIST_ROLE_FIT_ENABLED } from '../data/npc-role-words';

/** Ordered threat tiers for index-based comparison */
const THREAT_ORDER: ThreatRating[] = ['trivial', 'easy', 'moderate', 'hard', 'deadly'];

/**
 * Which `FactionEncounterMeta.questType` tiers the THR-805 rank gate applies to.
 *
 * `'standard'` is deliberately absent: those 123 templates are the quest/social tier
 * that must stay reachable to any member and non-member alike. Adding a tier here
 * closes that tier behind its authored `minRank` — a reachability change, so it is a
 * tuning decision rather than an implementation detail (NFP #1).
 *
 * Of the 60 rank-gated metas, exactly 12 are cache-reachable today (measured tick 150,
 * seed 42, medium); the other 48 are THR-779 DELETE-verdict orphans awaiting THR-778's
 * kill batch, so this gate's live blast radius is those 12. Six of them require a
 * reputation floor of 0.85, which the reputation economy does not currently reach past
 * ~tick 100 — THR-810.
 */
const RANK_GATED_QUEST_TYPES: ReadonlySet<FactionEncounterMeta['questType']> = new Set([
  'senior',
  'elite',
  'leadership',
]);

// ─── Funnel counter helpers ──────────────────────────────────────

/** Build a set of unique templateIds from a list of cache entries. */
function templateIdSet(entries: readonly EncounterCacheEntry[]): Set<string> {
  const s = new Set<string>();
  for (const e of entries) s.add(e.templateId);
  return s;
}

/**
 * Update eligibility funnel counters from a completed pipeline run.
 * For each template that entered the pipeline, records which stage first gated it out.
 * Templates that survived all stages are counted as considered but not gated here;
 * scored/selected counts are added by encounterScoring hooks.
 */
function updateFunnelCounters(
  funnel: EligibilityFunnelCounters,
  s0: Set<string>,
  s1: Set<string>,
  s2: Set<string>,
  s3: Set<string>,
  s4: Set<string>,
  s5: Set<string>,
): void {
  for (const id of s0) {
    // Bounds check
    if (!funnel.byTemplate[id]) {
      if (Object.keys(funnel.byTemplate).length >= KPI_FUNNEL_MAX_TEMPLATES) {
        if (!funnel.truncated) {
          funnel.truncated = true;
          console.warn('[EligibilityFunnel] KPI_FUNNEL_MAX_TEMPLATES exceeded, stopping new key additions');
        }
        continue;
      }
      funnel.byTemplate[id] = { considered: 0, gatedBy: {}, scored: 0, selected: 0 };
    }
    const rec = funnel.byTemplate[id];
    rec.considered++;

    // Record first failing gate
    if (!s1.has(id)) { rec.gatedBy['awareness'] = (rec.gatedBy['awareness'] ?? 0) + 1; continue; }
    if (!s2.has(id)) { rec.gatedBy['visibility'] = (rec.gatedBy['visibility'] ?? 0) + 1; continue; }
    if (!s3.has(id)) { rec.gatedBy['prerequisites'] = (rec.gatedBy['prerequisites'] ?? 0) + 1; continue; }
    if (!s4.has(id)) { rec.gatedBy['threat'] = (rec.gatedBy['threat'] ?? 0) + 1; continue; }
    if (!s5.has(id)) { rec.gatedBy['cap'] = (rec.gatedBy['cap'] ?? 0) + 1; }
    // Survived all stages — scored/selected tracked in encounterScoring
  }
}

// ─── Types ──────────────────────────────────────────────────────

export interface FilterResult {
  candidates: EncounterCacheEntry[];
  trace: FilterPipelineTrace;
  /**
   * THR-1930: set when the entry flagged `journeyGoal` entered a stage that must
   * keep it — the story breath or the cap — and did not leave it. That is the
   * THR-1639 defect. An eligibility stage dropping the goal is a fair drop and
   * leaves this unset.
   */
  journeyGoalCutBy?: 'story_breath' | 'cap';
}

/** THR-1930: did a stage that guarantees the journey goal let it through? */
function journeyGoalLost(
  before: readonly EncounterCacheEntry[],
  after: readonly EncounterCacheEntry[],
): boolean {
  return before.some(e => e.journeyGoal === true) && !after.some(e => e.journeyGoal === true);
}

// ─── Stage 1: Awareness + Faction ───────────────────────────────

function stageAwareness(
  allEntries: readonly EncounterCacheEntry[],
  agentId: string,
  agentLocationId: string,
  graph: WorldGraph,
  mapCols?: number,
  mapRows?: number,
): EncounterCacheEntry[] {
  // Base awareness from hex-distance-limited per-reach visibility
  const awarenessResults = filterByAwareness(
    allEntries,
    agentId,
    agentLocationId,
    graph,
    mapCols,
    mapRows,
  );

  // Build dedup set from awareness results
  const seen = new Set<string>();
  for (const entry of awarenessResults) {
    seen.add(`${entry.templateId}:${entry.locationId}`);
  }

  // Add faction network entries (deduped internally, but we also dedup here)
  const factionEntries = getFactionAwarenessEntries(allEntries, agentId, graph, seen);

  // Combine
  return [...awarenessResults, ...factionEntries];
}

// ─── Stage 2: Visibility ────────────────────────────────────────

/**
 * Filter entries by visibleTo restrictions.
 * Entries with no visibleTo or empty visibleTo pass through.
 */
export function filterByVisibility(
  entries: readonly EncounterCacheEntry[],
  agentId: string,
  graph: WorldGraph,
): EncounterCacheEntry[] {
  const result: EncounterCacheEntry[] = [];
  for (const entry of entries) {
    if (!entry.visibleTo || entry.visibleTo.length === 0) {
      result.push(entry);
      continue;
    }
    if (isEncounterVisibleToAgent(graph, agentId, entry.visibleTo)) {
      result.push(entry);
    }
  }
  return result;
}

// ─── Stage 3: Prerequisites (chains + traits) ──────────────────

/**
 * Filter entries by chain prerequisites and trait requirements.
 *
 * Chain prerequisites: later stages in an encounter chain are only visible
 * to agents who have completed the previous stage.
 *
 * Trait prerequisites: templates with `requiredTraits` are only visible to
 * agents who have the required `has_trait` edges with sufficient level.
 *
 * Fail-soft: missing chainProgress → treat as empty (all first stages visible).
 * Fail-soft: missing trait edges → agent lacks trait → entry filtered out.
 */
export function filterByPrerequisites(
  entries: readonly EncounterCacheEntry[],
  agentId: string,
  graph: WorldGraph,
  /**
   * The hold reader for the `requiresHold` gate (THR-1448). Optional for the same
   * reason `template` is guarded below: a caller built without one (tests, the codex)
   * skips that gate rather than hiding everything.
   */
  holdReader?: HoldReader,
): EncounterCacheEntry[] {
  const agentNode = graph.getNode(agentId);
  if (!agentNode) return [...entries];

  const progress = getChainProgress(agentNode.properties as Record<string, unknown>);

  // Company-scale gates (THR-731 PR 3). Both are resolved lazily and at most once
  // per agent, because most agents belong to no company and this pipeline runs for
  // every agent every tick.
  //
  // These live here because this is the *second* path group-exclusive content
  // travels. `generateUnifiedCandidates` has gated on `minGroupMembers` since
  // THR-74, but the location-cache path (getEncountersByLocationType → cache →
  // this pipeline) had no actor-affinity stage at all, so party-exclusive delves
  // were reachable by solo agents in contradiction of their own authoring
  // contract, and a band-gated confrontation would have surfaced with nobody to
  // confront. Stage 3 is where the pipeline documents prerequisites, so it is
  // where the eligibility the content already declares gets enforced.
  let cachedMemberCount: number | undefined;
  const memberCount = (): number => {
    if (cachedMemberCount === undefined) cachedMemberCount = livingGroupMemberCount(graph, agentId);
    return cachedMemberCount;
  };
  let cachedBandPresent: boolean | undefined;
  const bandPresent = (): boolean => {
    if (cachedBandPresent === undefined) cachedBandPresent = hasOpposingBand(graph, agentId);
    return cachedBandPresent;
  };
  // Trait refs for this agent (THR-786): every ref form of every trait held, unioned
  // with item-granted keys (THR-737), mapped to the highest level backing each ref.
  //
  // Resolved lazily and at most once per agent for the same reason the company gates
  // are: most templates declare no trait gate, so neither the edge walk nor the
  // attachment walk should run unconditionally every tick. The per-template cost stays
  // a single map lookup, as it was when this gate compared `e.target` inline.
  let cachedTraitRefs: BearerTraitRefs | undefined;
  const traitRefs = (): BearerTraitRefs => {
    if (cachedTraitRefs === undefined) {
      cachedTraitRefs = collectBearerTraitRefs(graph, agentId, {
        grantedTraits: collectGrantedTraits(graph, agentId),
        grantedLevel: GRANTED_TRAIT_EFFECTIVE_LEVEL,
      });
    }
    return cachedTraitRefs;
  };

  // Broken gate (THR-773). A mortal worn past `BROKEN_ENTER_STATE` is out of the
  // story: they draw nothing except the templates that opt into
  // `drawableWhileBroken` — WS5's rebuild encounters, the road back out.
  //
  // Resolved once per agent (not per entry) because the predicate is a property
  // read on the agent, and this pipeline runs for every agent every tick.
  //
  // `brokenGateActive` folds in `BROKEN_GATE_ENABLED`, which ships **false**, so
  // this is inert until WS5 flips it — deliberately: excluding an agent from all
  // candidacy before the rebuild content exists is stun-lock, not story.
  const gateBroken = brokenGateActive(agentNode);

  const result: EncounterCacheEntry[] = [];
  for (const entry of entries) {
    // Chain gate
    if (!isChainStageUnlocked(entry.templateId, progress)) continue;

    // Resolve the template every gate below reads its authoring off.
    //
    // THR-811: this was `getAnyEncounterById`, which covers only the encounter pools
    // and returned `undefined` for 39 of the 204 template ids the live cache actually
    // holds (measured at tick 150, seed 42 / medium) — every guild template reaching
    // the cache via `CACHE_REGISTERED_REGIONAL_TEMPLATES`, plus the `enc.*`,
    // `reputation.*`, `fa.*` and sphere-themed families, all of which resolve through
    // `UNIFIED_ACTION_TEMPLATES` instead. Each `template?.` gate below silently passed
    // those ids unchecked, so a `requiredTraits` or `minGroupMembers` declaration on
    // any of them was dead on arrival.
    //
    // `getUnifiedTemplateById` is a superset — its own last fallback *is*
    // `getAnyEncounterById` — so nothing that resolved before stops resolving. For 39
    // ids present in both it now returns the `withGroupAffinity`-swept copy rather
    // than the pre-sweep original from the raw pool; that is the canonical object and
    // the copies differ only by an appended `'group'` affinity, which cannot make a
    // template group-exclusive (the gate below needs `'group'` *without*
    // `'individual'`). Both properties are pinned by test.
    const template = getUnifiedTemplateById(entry.templateId);

    // Broken gate (THR-773): only opt-in rebuild content reaches a broken mortal.
    if (gateBroken && !template?.drawableWhileBroken) continue;

    // Group-exclusive gate: `['group']` with no `'individual'` is an authored
    // claim that only a company may take this. Templates carrying both affinities
    // (the swept ones) are unaffected.
    const affinities = template?.actorAffinities;
    if (affinities && affinities.includes('group') && !affinities.includes('individual')) {
      if (memberCount() < (template!.minGroupMembers ?? GROUP_MIN_MEMBERS)) continue;
    }

    // Confrontation gate: an encounter about fighting a specific band is not
    // offered when no band is standing here.
    if (template?.requiresOpposingBand && !bandPresent()) continue;
    // Monster gate (THR-1545): a hunt that fights a lair's named beast is offered
    // only where a living one stands. Keyed on the entry's location, not the agent,
    // so it covers the Adventurers' Guild's quest entries too (built at the member's
    // own location): the Guild's offer is the hunt in front of you.
    if (template?.requiresLiveMonster && !hasLiveLairMonsterAt(graph, entry.locationId)) continue;
    // THR-1560: nor to a hunter waiting at the den with a live hunt appointment — the
    // appointment's confront is the fight they came for, and it is the only one.
    if (template?.requiresLiveMonster && liveHuntFavourAtLocation(graph, agentId, entry.locationId)) continue;
    // Faction gate (THR-2096): a scene about a named faction is not offered where none binds.
    if (template?.bindsFaction && !factionBindingAllows(graph, template.bindsFaction, agentId, entry.locationId)) continue;
    if (template?.requiredTraits && template.requiredTraits.length > 0) {
      // THR-786: one shared resolver, ANY-match on trait refs (node id, short id,
      // display name, tag). `every()` across the declared predicates is unchanged —
      // all required traits must be held. Item grants (THR-737) enter the ref map at
      // GRANTED_TRAIT_EFFECTIVE_LEVEL.
      if (!template.requiredTraits.every(req => bearerMatchesPredicate(traitRefs(), req))) continue;
    }

    // Blocked-by-traits gate — agent must NOT have any of these traits.
    // Granted traits block symmetrically: an item that confers `scarred` must
    // not unlock scarred-gated content while leaving scarred-blocked content open.
    //
    // Declared as bare ref strings rather than predicates (no `minLevel` — holding a
    // blocking trait at any level blocks), so each is lifted to a level-free
    // TraitPredicate before matching.
    if (template?.blockedByTraits && template.blockedByTraits.length > 0) {
      const isBlocked = template.blockedByTraits.some(blockedRef =>
        bearerMatchesPredicate(traitRefs(), { traitId: blockedRef }),
      );
      if (isBlocked) continue;
    }

    // Faction join prerequisites gate — check domain capability minimums.
    //
    // No longer guarded on `template` (THR-811): this gate reads only the id and its
    // meta, so requiring a resolvable template was a dependency it never had — and
    // while the lookup above was pool-only, that guard was the difference between
    // gating a guild `.join` and skipping it. Now consistent with the rank gate below.
    if (entry.templateId.endsWith('.join')) {
      const meta = FACTION_ENCOUNTER_META.get(entry.templateId);
      if (meta) {
        // THR-1155: a class-scoped row names no definition until an agent and a place
        // are in hand. `entry.locationId` is where the join is offered, which for a
        // Realm is the court whose ground it is — the agent is not a member yet.
        const def = getFactionDefinition(
          resolveMetaFactionDefId(graph, agentId, meta, entry.locationId),
        );
        if (def?.joinPrerequisites && !meetsJoinPrerequisites(graph, agentId, def.joinPrerequisites)) {
          continue;
        }
      }
    }

    // Reputation gate (THR-1206) — the general form of "you have to be known here
    // first". Sibling of the faction-rank gate below: rank asks about standing
    // *inside* a group the agent belongs to, this asks about standing *with* the
    // counterparty this encounter is about — the place it happens at, or the person
    // it is with. A return-visit encounter that only makes sense once a town keeps a
    // door open gates here rather than on a bespoke condition trait.
    //
    // Guarded on `template` because the field lives on the template and nowhere else,
    // unlike the two meta-driven gates around it. An unresolvable template therefore
    // passes: this gate can only ever *hide* content, so failing open on a missing
    // lookup is the direction that cannot silently empty a pool.
    if (template?.requiredReputationWith) {
      const counterpartyId = entry.targetAgentId ?? entry.locationId;
      if (counterpartyId
        && !meetsReputationWithRequirement(
          graph, agentId, counterpartyId, template.requiredReputationWith.atLeast)) {
        continue;
      }
    }

    // Hold gate (THR-1448) — the town-keeper's own content. A template carrying
    // `requiresHold` is offered only to a mortal whose hold standing names the Realm
    // whose ground this encounter sits on. Same convention as the reputation gate
    // above, and for the same reason: guarded on `template` (the field lives there
    // and nowhere else) and guarded on the reader, so an unresolvable template or a
    // caller with no reader passes — this gate can only ever *hide* content, and
    // failing open on a lookup miss is the direction that cannot silently empty a
    // pool. The ground the encounter sits on is asked of the same reader; a
    // location the map cannot place falls back to the keeper's own Realm, so the
    // location side fails open too while the keeper test itself never does.
    if (template?.requiresHold && holdReader) {
      const standing = holdReader.standingFor(agentId);
      if (!standing?.realmNodeId) continue;
      const encounterRealm = holdReader.groundRealmOf(entry.locationId) ?? standing.realmNodeId;
      if (encounterRealm !== standing.realmNodeId) continue;
    }

    // Faction rank gate (THR-805) — the senior/elite tail of guild progression.
    //
    // A template whose meta carries `minRank` is authored as tier-restricted work:
    // `rb.senior.deep_scout` wants a Ranger Captain, `ts.elite.found_cathedral` a
    // Pontifex. That requirement was authored on ~150 metas and read by nobody, so
    // every tier-restricted template was drawable by any passer-by at the right
    // location. This is the read side.
    //
    // Keyed on the per-template `minRank` rather than the tier's `encounterAccess`
    // prefix list, because a prefix gate is only as correct as its spelling.
    // merchant_consortium proved the point: it declared `mc_trade.*` while its
    // templates were `mct.*`, so all 15 matched nothing at any tier — repaired in
    // THR-814 and pinned by test, but the class of failure is why this gate does not
    // read prefixes. `minRank` names the tier directly, so it cannot drift out of
    // alignment with the id it sits on.
    //
    // Scoped by authored `questType`, not by the presence of `minRank`: `minRank` is a
    // *required* field, so every one of the ~150 metas carries one — including the 123
    // `standard` quest/social templates, whose entry-tier `minRank` (`apprentice`,
    // minReputation 0) would still newly gate them on *membership*. The quest/social
    // tier must stay reachable, so only the tier-restricted `questType`s gate here.
    //
    // `.join` templates are exempt — joining is how you *acquire* standing, and the
    // gate above already enforces their own `joinPrerequisites`.
    //
    // Deliberately NOT guarded on `template` being resolvable — the gate needs only
    // the id and its meta, so it asks for neither. When this shipped, that was also
    // load-bearing: `getAnyEncounterById` returned undefined for every one of these
    // guild templates, so a `template &&` guard would have silently skipped the gate
    // on exactly the content it exists to gate. THR-811 has since closed that lookup
    // gap at the top of the loop, so the guard would now be harmless here — but
    // depending on a template this gate never reads would still be wrong.
    if (!entry.templateId.endsWith('.join')) {
      const rankMeta = FACTION_ENCOUNTER_META.get(entry.templateId);
      if (rankMeta && RANK_GATED_QUEST_TYPES.has(rankMeta.questType)) {
        const rankDefId = resolveMetaFactionDefId(graph, agentId, rankMeta, entry.locationId);
        if (!rankDefId) continue;
        if (!meetsFactionRankRequirement(graph, agentId, rankDefId, rankMeta.minRank)) continue;
      }
    }

    result.push(entry);
  }
  return result;
}

// ─── Stage 3a: Reputation Gate Filter ────────────────────────────

/**
 * Keep only the scenes that fit the name the agent goes by.
 *
 * - A scene written for a reputation (`requiredTargetTraits`, see `reputationFit.ts`) is dropped
 *   for an agent who does not have it, so no scene greets a mortal as someone they are not.
 * - A scene that a held reputation blocks (`encounterGates.blocks`) is dropped. A block beats the
 *   requirement: an agent known for both is still turned away.
 *
 * Each scene dropped for a missing reputation is traced once.
 * Fail-soft: missing agent → pass through all entries unchanged.
 */
export function filterByReputationGates(
  entries: readonly EncounterCacheEntry[],
  agentId: string,
  graph: WorldGraph,
  tick = 0,
): EncounterCacheEntry[] {
  if (!graph.getNode(agentId)) return [...entries];

  const blocked = new Set<string>();
  for (const edge of graph.getOutgoingEdges(agentId, 'has_trait')) {
    const props = graph.getNode(edge.target)?.properties as unknown as TraitDefinitionProperties | undefined;
    if (props?.subcategory !== 'reputation') continue;
    for (const id of props.reputationEffects?.encounterGates?.blocks ?? []) blocked.add(id);
  }

  // One template stands at many places, so its fit is read once.
  const fits = new Map<string, boolean>();
  return entries.filter(entry => {
    if (blocked.has(entry.templateId)) return false;
    let fit = fits.get(entry.templateId);
    if (fit === undefined) {
      const missing = missingRequiredReputation(graph, agentId, getUnifiedTemplateById(entry.templateId));
      fit = missing.length === 0;
      fits.set(entry.templateId, fit);
      if (!fit) {
        emitTrace({
          category: 'encounter.filter.reputation_fit',
          tick,
          agentId,
          templateId: entry.templateId,
          missing: [...missing],
          summary: `${entry.templateId} waits for a mortal known for it: ${agentId} has no ${missing.join(', ')}`,
        });
      }
    }
    return fit;
  });
}

// ─── Stage 3b: Outgrowth Lock ────────────────────────────────────

/**
 * Filter out encounters whose average difficulty the agent has far surpassed.
 * When (capScaled - avgDifficulty) >= OUTGROWTH_CAP_THRESHOLD the encounter is
 * considered trivially beneath the agent and retired from their candidate pool.
 *
 * Accepts an optional enabledOverride for testing the toggle without mutating
 * the module-level constant.
 *
 * Fail-soft: missing agent node → pass through all entries unchanged.
 * Fail-soft: computeCapability throws → treat as cap=0.5 (neutral).
 */
export function filterByOutgrowth(
  entries: readonly EncounterCacheEntry[],
  agentId: string,
  graph: WorldGraph,
  enabledOverride?: boolean,
): EncounterCacheEntry[] {
  const enabled = enabledOverride !== undefined ? enabledOverride : OUTGROWTH_FILTER_ENABLED;
  if (!enabled) return [...entries];

  // Fail-soft: missing agent node → no filtering
  if (!graph.getNode(agentId)) return [...entries];

  // THR-581: agentId is fixed, so capability per reach is invariant across entries.
  // Memoize the expensive graph-walking computeCapability per reach (≤9) instead of
  // recomputing it per entry — a dominant slice of the large-map agent_decision stall.
  const capCache = new Map<ReachDomain, number>();

  const result: EncounterCacheEntry[] = [];
  for (const entry of entries) {
    const avgDifficulty =
      entry.stepDifficulties.reduce((s, d) => s + d, 0) / Math.max(entry.stepCount, 1);

    let cap: number;
    try {
      const cached = capCache.get(entry.reachPrimary);
      if (cached !== undefined) {
        cap = cached;
      } else {
        cap = computeCapability(graph, agentId, entry.reachPrimary);
        capCache.set(entry.reachPrimary, cap);
      }
    } catch {
      cap = 0.5; // Fail-soft: unknown capability → neutral
    }

    const capScaled = cap * 100; // Scale 0–1 to 0–100 for comparison with OUTGROWTH_CAP_THRESHOLD
    const avgDifficultyScaled = avgDifficulty * 100; // Scale 0–1 difficulty to 0–100
    if (capScaled - avgDifficultyScaled < OUTGROWTH_CAP_THRESHOLD) {
      result.push(entry);
    } else if (BRANCHING_QUEST_SKIP_OUTGROWTH && entry.isQuestEncounter) {
      // Branching quests exempt from outgrowth (THR-452): they mature narrative threads,
      // not just test skill, so they remain accessible regardless of capability gap.
      result.push(entry);
    }
  }
  return result;
}

// ─── Stage 3b: Story breath (THR-1715) ─────────────────────────

/**
 * The story breath: after a pause-mode mortal's story chapter ends, she starts
 * no new story chapter for `PAUSED_STORY_BREATH_TICKS`. Inside the breath only
 * routine (daily-life) candidates survive; she lives her ordinary life, silently.
 *
 * Why a hard filter, not a weight: a weight would still let a high-scoring
 * scene through every few turns and re-create the drumbeat the breath exists
 * to prevent (plan § Resolution logic). Encounter *seeding* bypasses this
 * pipeline by design, so authored pressure still lands during a breath.
 *
 * One thread lookup per agent; pass-through (same array) for every agent not
 * inside a breath.
 */
export function filterByStoryBreath(
  entries: EncounterCacheEntry[],
  agentId: string,
  graph: WorldGraph,
  tick: number,
): EncounterCacheEntry[] {
  if (storyBreathRemaining(graph, agentId, tick) <= 0) return entries;
  // The encounter she walked to (`journeyGoal`, THR-1639) survives the breath. A
  // journey chosen on the tick her last chapter resolved predates the anchor
  // (agent decision runs before the archive write), and cutting its goal on
  // arrival sent The First 12 turns back the way she came — seed 42 went quiet
  // for 37 turns, past FIRST_ENCOUNTER_MAX_GAP_TICKS. The breath governs new
  // choices, not a walk already made.
  // THR-1781: so does the encounter the god paid to compel — a will, not a whim.
  return entries.filter(entry => entry.journeyGoal === true || entry.compelledTarget === true
    || isRoutineTemplate(entry.templateId));
}

// ─── Stage 3c: Protagonist role fit (THR-1982) ─────────────────

/**
 * A template whose premise casts a fixed job (`protagonistRoles`) is drawn only by a
 * mortal whose `npcRole` is in the list. Fail-open both ways: a template with no
 * (or an empty) list passes, and an actor with no `npcRole` passes, so no roleless
 * worldgen mortal loses a draw. Each rejection is traced.
 *
 * Pass-through (same array) for a roleless actor or with the switch off.
 */
export function filterByProtagonistRole(
  entries: EncounterCacheEntry[],
  agentId: string,
  graph: WorldGraph,
  tick: number,
): EncounterCacheEntry[] {
  if (!PROTAGONIST_ROLE_FIT_ENABLED) return entries;
  const role = graph.getNode(agentId)?.properties.npcRole;
  if (typeof role !== 'string' || !role) return entries;
  const rejected = new Set<string>();
  const kept = entries.filter(entry => {
    const allowed = getUnifiedTemplateById(entry.templateId)?.protagonistRoles;
    if (!allowed || allowed.length === 0) return true;
    if ((allowed as readonly string[]).includes(role)) return true;
    if (!rejected.has(entry.templateId)) {
      rejected.add(entry.templateId);
      emitTrace({
        category: 'encounter.filter.role_fit',
        tick,
        agentId,
        templateId: entry.templateId,
        actorRole: role,
        allowedRoles: [...allowed],
        summary: `${entry.templateId} waits for another trade: ${role} is not one of ${allowed.join(', ')}`,
      });
    }
    return false;
  });
  return rejected.size === 0 ? entries : kept;
}

// ─── Stage 4: Threat tolerance ──────────────────────────────────

/**
 * Check whether an encounter's threat rating is within an agent's
 * capability-based tolerance range, modulated by courage/prudence.
 */
function isWithinThreatTolerance(
  capability: number,
  threat: ThreatRating,
  courageValue: number,
): boolean {
  const tierIndex = THREAT_ORDER.indexOf(threat);
  if (tierIndex < 0) return false;

  let minTier = Math.max(0, tierIndex - 1);
  let maxTier = Math.min(THREAT_ORDER.length - 1, tierIndex + 1);

  // Courageous agents stretch upward
  if (courageValue > THREAT_COURAGE_THRESHOLD) {
    maxTier = Math.min(THREAT_ORDER.length - 1, maxTier + 1);
  }

  // Prudent agents restrict upward
  if (courageValue < THREAT_PRUDENCE_THRESHOLD) {
    minTier = Math.max(0, minTier + 1);
  }

  // Check if capability falls within any band in the range
  for (let i = minTier; i <= maxTier; i++) {
    const tierName = THREAT_ORDER[i];
    const [lo, hi] = THREAT_CAPABILITY_BANDS[tierName];
    if (capability >= lo && capability <= hi) {
      return true;
    }
  }

  return false;
}

/**
 * Filter entries by threat tolerance — agents only pursue encounters
 * whose threat rating aligns with their capability and courage.
 */
export function filterByThreat(
  entries: readonly EncounterCacheEntry[],
  agentId: string,
  graph: WorldGraph,
): EncounterCacheEntry[] {
  if (!THREAT_FLOOR_FILTER) return [...entries];

  const agentNode = graph.getNode(agentId);
  if (!agentNode) return [];

  const axiologicalProfile = agentNode.properties.axiologicalProfile as
    | Record<string, number>
    | undefined;
  const courageValue = axiologicalProfile?.courage_prudence ?? 0;

  // THR-581: memoize capability per reach (fixed agentId) — see filterByOutgrowth.
  const capCache = new Map<ReachDomain, number>();

  const result: EncounterCacheEntry[] = [];
  for (const entry of entries) {
    let capabilityNorm = capCache.get(entry.reachPrimary);
    if (capabilityNorm === undefined) {
      capabilityNorm = computeCapability(graph, agentId, entry.reachPrimary);
      capCache.set(entry.reachPrimary, capabilityNorm);
    }
    const capability = capabilityNorm * 100;

    if (isWithinThreatTolerance(capability, entry.threatRating, courageValue)) {
      result.push(entry);
    }
  }

  return result;
}

// ─── Stage 5: Performance Cap with Diversity ────────────────────

/**
 * murmur3's 32-bit finalizer (THR-1687). `hashString` is a polynomial hash: for ids of
 * equal length, a shared `agent:tick:` prefix only adds the same constant to every key,
 * so ids that differ in a suffix (`…_01`, `…_02`) sort in suffix order on every tick.
 * Mixing the bits makes the order a fresh shuffle per (agent, tick). Pure, no PRNG draw.
 */
function mixKey(h: number): number {
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** How the cap stage fills its free slots (THR-1633 S1). */
export interface CapFillOptions {
  /** One entry per template before any repeats. */
  distinctFirst: boolean;
  /** Start at a per-(agent, tick) hash offset instead of index 0. */
  rotate: boolean;
  /**
   * Free slots offered first to entries on the agent's own hex (THR-1633). Absent
   * or 0 → no local pass. Needs `agentLocationId`; without it the pass is skipped.
   */
  localSlots?: number;
  /**
   * Order of the own-hex pass (THR-1687). `'template_hash'` gives every own-hex template
   * the same chance of a slot; absent, `'walk'` or any other value runs the THR-1633 walk.
   */
  localOrder?: CapFillLocalOrder;
}

/** The shipped fill: the tuning constants. */
const DEFAULT_CAP_FILL: CapFillOptions = {
  distinctFirst: CAP_FILL_DISTINCT_FIRST,
  rotate: CAP_FILL_ROTATE,
  localSlots: CAP_FILL_LOCAL_SLOTS,
  localOrder: CAP_FILL_LOCAL_ORDER,
};

/**
 * Cap entries at MAX_SCORED_CANDIDATES while preserving at least
 * MIN_DIVERSITY_SLOTS per encounter type.
 *
 * `tick` seeds the free-slot fill's rotating start (THR-1633 S1); omitted → the
 * fill starts at index 0, the old behaviour. `fill` defaults to the tuning constants;
 * tests pass it explicitly to pin the mechanism whatever the shipped switch says.
 * `agentLocationId` lets the fill offer the agent's own hex first (`fill.localSlots`).
 */
export function capWithDiversity(
  entries: readonly EncounterCacheEntry[],
  agentId: string,
  graph: WorldGraph,
  tick?: number,
  fill: CapFillOptions = DEFAULT_CAP_FILL,
  agentLocationId?: string,
  /** Out-param (THR-1687): set to the own-hex order only when the local pass actually ran. */
  report?: { localOrder?: CapFillLocalOrder; leanReserved?: boolean },
): EncounterCacheEntry[] {
  if (entries.length <= MAX_SCORED_CANDIDATES) {
    return [...entries];
  }

  // Group entries by encounterType
  const byType = new Map<string, EncounterCacheEntry[]>();
  for (const entry of entries) {
    const group = byType.get(entry.encounterType) ?? [];
    group.push(entry);
    byType.set(entry.encounterType, group);
  }

  // Phase 1: ensure MIN_DIVERSITY_SLOTS per type
  const reserved: EncounterCacheEntry[] = [];
  const reservedKeys = new Set<string>();

  for (const [, group] of byType) {
    const toTake = Math.min(MIN_DIVERSITY_SLOTS, group.length);
    for (let i = 0; i < toTake; i++) {
      const key = `${group[i].templateId}:${group[i].locationId}`;
      if (!reservedKeys.has(key)) {
        reserved.push(group[i]);
        reservedKeys.add(key);
      }
    }
  }

  // Phase 1b: preserve at least BRANCHING_CAP_RESERVE branching quest entries (THR-452).
  // Ensures branching templates survive the cap stage and reach scoring.
  const branchingAlreadyReserved = reserved.filter(e => e.isQuestEncounter).length;
  if (branchingAlreadyReserved < BRANCHING_CAP_RESERVE) {
    const needed = BRANCHING_CAP_RESERVE - branchingAlreadyReserved;
    let added = 0;
    for (const entry of entries) {
      if (!entry.isQuestEncounter) continue;
      const key = `${entry.templateId}:${entry.locationId}`;
      if (!reservedKeys.has(key)) {
        reserved.push(entry);
        reservedKeys.add(key);
        added++;
        if (added >= needed) break;
      }
    }
  }

  // Phase 1c: preserve up to PERSONAL_OFFER_CAP_RESERVE personally-offered entries (THR-814).
  //
  // Same shape as Phase 1b and for the same reason, one step more severe. A branching
  // entry that loses the cap was at least *considered*; a personally-offered entry never
  // is, because it cannot reach the fill loop at all. `phaseAgentDecision` appends the
  // per-agent generators after the location cache, and Phase 2 below fills from the head
  // of a list that runs to ~4,650 entries on a medium map — so the tail is unreachable by
  // construction. Measured on seed 42 / medium: 0 of 1,263 faction quest and lifecycle
  // entries survived this stage, which is the whole of why guild reputation gain was zero
  // (THR-810 read the resulting flat decay as a mis-tuned apex tier; it was an unfed one).
  //
  // Ordered after diversity and branching so neither existing guarantee is weakened: this
  // phase only claims slots that Phase 2 would otherwise have spent on more of the head.
  const personallyOfferedReserved = reserved.filter(e => e.personallyOffered).length;
  if (personallyOfferedReserved < PERSONAL_OFFER_CAP_RESERVE) {
    const needed = PERSONAL_OFFER_CAP_RESERVE - personallyOfferedReserved;
    let added = 0;
    for (const entry of entries) {
      if (!entry.personallyOffered) continue;
      const key = `${entry.templateId}:${entry.locationId}`;
      if (!reservedKeys.has(key)) {
        reserved.push(entry);
        reservedKeys.add(key);
        added++;
        if (added >= needed) break;
      }
    }
  }

  // Phase 1d: preserve up to SOCIAL_OFFER_CAP_RESERVE social-path entries (THR-1614).
  //
  // The same positional cut Phase 1c closed for faction quests: `generateSocialCandidates`
  // entries also ride the dynamic tail, and measured on seeds 42 and 99 / medium 0 of
  // ~1,000 offered social entries survived this stage — the whole social, tavern, scene and
  // secret pool was unreachable. A sibling reserve rather than a share of Phase 1c: social
  // entries are merged ahead of faction quests and run ~16 per decider, so one pooled
  // reserve would hand the guild slots to whoever talked first.
  //
  // Ordered after 1a–1c so none of their guarantees is weakened. The first pass takes
  // distinct templates so one talkative crowd cannot fill every slot with the same scene.
  const socialReserved = reserved.filter(e => e.socialOffer).length;
  if (socialReserved < SOCIAL_OFFER_CAP_RESERVE) {
    const needed = SOCIAL_OFFER_CAP_RESERVE - socialReserved;
    const seenTemplates = new Set(reserved.filter(e => e.socialOffer).map(e => e.templateId));
    let added = 0;
    for (const distinctOnly of [true, false]) {
      for (const entry of entries) {
        if (added >= needed) break;
        if (!entry.socialOffer) continue;
        if (distinctOnly && seenTemplates.has(entry.templateId)) continue;
        const key = `${entry.templateId}:${entry.locationId}`;
        if (reservedKeys.has(key)) continue;
        reserved.push(entry);
        reservedKeys.add(key);
        seenTemplates.add(entry.templateId);
        added++;
      }
    }
  }

  // Phase 1e: preserve the encounter a mortal just walked to (THR-1639).
  //
  // `phaseAgentDecision` flags the arrival goal with `journeyGoal`; without this slot the
  // cap cut it on ~1 arrival in 3 (seed 42 / medium), so a journey ended with its reason
  // gone and the mortal re-decided from a board that did not contain it. Ordered last so
  // no earlier guarantee is weakened; scoring still decides whether the goal wins.
  const journeyReserved = reserved.filter(e => e.journeyGoal).length;
  if (journeyReserved < JOURNEY_GOAL_CAP_RESERVE) {
    let needed = JOURNEY_GOAL_CAP_RESERVE - journeyReserved;
    for (const entry of entries) {
      if (needed <= 0) break;
      if (!entry.journeyGoal) continue;
      const key = `${entry.templateId}:${entry.locationId}`;
      if (reservedKeys.has(key)) continue;
      reserved.push(entry);
      reservedKeys.add(key);
      needed--;
    }
  }

  // Phase 1e-bis: preserve the encounter a paid compulsion names (THR-1781).
  //
  // The popup is built from a board ten ticks old and the steer is spent at the next
  // full decision, often after a chapter and a walk; the cap re-cuts ~1,700 eligible
  // entries to 40 by position, and cut the paid target on the first measured run, so
  // the steer lapsed as "unavailable" with the encounter still there. At most one
  // entry is flagged. Scoring still runs; the compulsion override picks it.
  for (const entry of entries) {
    if (!entry.compelledTarget) continue;
    const key = `${entry.templateId}:${entry.locationId}`;
    if (reservedKeys.has(key)) break;
    reserved.push(entry);
    reservedKeys.add(key);
    break;
  }

  // Phase 1e-ter: preserve the encounter a held Crossroads lean names (THR-2188).
  //
  // The census found 855 of 890 lapsed leans were roads the cap cut at the mortal's
  // next decision (a median of four ticks later), not roads gone from the world, so
  // "likely" was followed on 22% of all leans. Same shape as 1e-bis: at most one
  // flagged entry, walked in list order. Scoring still decides (the board's ×2 / ×0.5
  // is unchanged). `report.leanReserved` records that this phase took the slot.
  for (const entry of entries) {
    if (!entry.leanedRoad) continue;
    const key = `${entry.templateId}:${entry.locationId}`;
    if (reservedKeys.has(key)) break;
    reserved.push(entry);
    reservedKeys.add(key);
    if (report) report.leanReserved = true;
    break;
  }

  // Phase 1e-quater: preserve the scenes with the person a fresh want is aimed at
  // (THR-2291). A scene with the culprit was generated whenever the avenger stood
  // within reach, and the cap cut it by position on every board measured (0 of 148
  // near boards on seed 99), so the aim's pull had nothing to pull. At most
  // WANT_AIM_CAP_RESERVE entries, walked in list order; scoring still decides.
  {
    let needed = WANT_AIM_CAP_RESERVE;
    for (const entry of entries) {
      if (needed <= 0) break;
      if (!entry.aimedPerson) continue;
      // By identity, not by `template:location`: a social scene with the person shares
      // that key with the same scene offered with anyone else at the same place, which
      // an earlier phase may already hold.
      if (reserved.includes(entry)) continue;
      reserved.push(entry);
      reservedKeys.add(`${entry.templateId}:${entry.locationId}`);
      needed--;
    }
  }

  // Phase 1f: preserve up to ANOMALY_SITE_CAP_RESERVE anomaly-place entries (THR-1641).
  //
  // An anomaly place stands on an otherwise-empty wilderness hex, so its encounter is
  // never on the deciding mortal's own hex and the own-hex-first fill below never reaches
  // it — measured, the cap cut the ten anomaly templates on ~99% of the boards that could
  // see one. Only a wonder within ANOMALY_SITE_MAX_HEX_DISTANCE earns the slot: with no
  // distance bound, mortals walked to far wonders and never arrived, and total firings on
  // seeds 42 + 99 fell 11% (1,857 → 1,621) for 14 anomaly firings. Walked in list order;
  // ordered after 1a–1e so none of their guarantees is weakened; scoring still decides.
  // Fail-soft: no agent location → no reserve (the old behaviour).
  const anomalyAgentHex = ANOMALY_SITE_CAP_RESERVE > 0 && agentLocationId
    ? resolveLocationToHex(graph, agentLocationId)
    : null;
  if (anomalyAgentHex) {
    let needed = ANOMALY_SITE_CAP_RESERVE
      - reserved.filter(e => e.templateId.startsWith(ANOMALY_SITE_TEMPLATE_PREFIX)).length;
    for (const entry of entries) {
      if (needed <= 0) break;
      if (!entry.templateId.startsWith(ANOMALY_SITE_TEMPLATE_PREFIX)) continue;
      const siteHex = resolveLocationToHex(graph, entry.locationId);
      if (!siteHex || hexDistance(siteHex, anomalyAgentHex) > ANOMALY_SITE_MAX_HEX_DISTANCE) continue;
      const key = `${entry.templateId}:${entry.locationId}`;
      if (reservedKeys.has(key)) continue;
      reserved.push(entry);
      reservedKeys.add(key);
      needed--;
    }
  }

  // Phase 2: fill remaining slots from all entries
  const remaining = MAX_SCORED_CANDIDATES - reserved.length;
  if (remaining <= 0) {
    // THR-2291: the reserves above can outrun the cap, and a plain slice cuts the last
    // phase's slots first. The aimed-person scenes (Phase 1e-quater, at most
    // WANT_AIM_CAP_RESERVE) are kept whole; the earlier phases share the rest in order.
    const aimKept = reserved.filter(e => e.aimedPerson);
    if (aimKept.length === 0) return reserved.slice(0, MAX_SCORED_CANDIDATES);
    return [...reserved.filter(e => !e.aimedPerson).slice(0, MAX_SCORED_CANDIDATES - aimKept.length), ...aimKept];
  }

  // THR-1633 S1: the fill used to walk from index 0, and the list arrives in cache
  // insertion order — so a template late in both the hex order and the registration
  // order was never looked at (67 · 68 templates per seed cut unscored). The walk now
  // starts at a per-(agent, tick) offset and wraps, and its first pass takes one entry
  // per template. Reserves above are untouched; scoring still decides the pick.
  const n = entries.length;
  const start = fill.rotate && tick !== undefined && agentId
    ? (hashString(`${agentId}:${tick}`) >>> 0) % n
    : 0;
  const seenTemplates = new Set(reserved.map(e => e.templateId));
  const filled: EncounterCacheEntry[] = [];
  const passes = fill.distinctFirst ? [true, false] : [false];
  const walk = (
    limit: number,
    accept: (entry: EncounterCacheEntry) => boolean,
    walkPasses: readonly boolean[] = passes,
  ): void => {
    for (const distinctOnly of walkPasses) {
      for (let step = 0; step < n && filled.length < limit; step++) {
        const entry = entries[(start + step) % n];
        if (distinctOnly && seenTemplates.has(entry.templateId)) continue;
        if (!accept(entry)) continue;
        const key = `${entry.templateId}:${entry.locationId}`;
        if (reservedKeys.has(key)) continue;
        filled.push(entry);
        reservedKeys.add(key);
        seenTemplates.add(entry.templateId);
      }
    }
  };

  // THR-1633: what a mortal can start where it stands comes first. A rotating fill
  // over a list of ~thousands spent nearly every free slot on other hexes, so a
  // stationary mortal lost the encounters it could begin in place: measured on seed
  // 42 / medium, start_local decisions fell 549 → 225 and firings 717 → 286 with
  // rotation alone. The local pass rotates too, so local variety is not head-first.
  const localSlots = Math.min(remaining, Math.max(0, fill.localSlots ?? 0));
  const agentHex = localSlots > 0 && agentLocationId ? resolveLocationToHex(graph, agentLocationId) : null;
  if (agentHex) {
    const onHex = new Map<string, boolean>();
    const isLocal = (entry: EncounterCacheEntry): boolean => {
      let local = onHex.get(entry.locationId);
      if (local === undefined) {
        const hex = resolveLocationToHex(graph, entry.locationId);
        local = !!hex && hexDistance(hex, agentHex) === 0;
        onHex.set(entry.locationId, local);
      }
      return local;
    };
    if (report) report.localOrder = fill.localOrder === 'template_hash' ? 'template_hash' : 'walk';
    if (fill.localOrder !== 'template_hash') {
      walk(localSlots, isLocal, [true]);
    } else {
      // THR-1687: the walk enters the mortal's block at its head, so the slots went to the
      // templates registered first and the newest (the harder bands) were never scored.
      // Collect one entry per own-hex template, then let a per-(agent, tick, template) hash
      // pick which get a slot. The representative entry is still the first met from the
      // rotated start, as in the walk.
      const firstByTemplate = new Map<string, EncounterCacheEntry>();
      for (let step = 0; step < n; step++) {
        const entry = entries[(start + step) % n];
        if (seenTemplates.has(entry.templateId) || firstByTemplate.has(entry.templateId)) continue;
        if (reservedKeys.has(`${entry.templateId}:${entry.locationId}`)) continue;
        if (!isLocal(entry)) continue;
        firstByTemplate.set(entry.templateId, entry);
      }
      const salt = `${agentId}:${tick ?? 0}:`;
      const keyed = [...firstByTemplate.keys()].map(templateId => ({
        templateId,
        key: mixKey(hashString(salt + templateId)),
      }));
      keyed.sort((a, b) => a.key - b.key || (a.templateId < b.templateId ? -1 : a.templateId > b.templateId ? 1 : 0));
      for (const { templateId } of keyed) {
        if (filled.length >= localSlots) break;
        const entry = firstByTemplate.get(templateId)!;
        filled.push(entry);
        reservedKeys.add(`${entry.templateId}:${entry.locationId}`);
        seenTemplates.add(entry.templateId);
      }
    }
  }
  walk(remaining, () => true);

  return [...reserved, ...filled];
}

// ─── Main Pipeline ──────────────────────────────────────────────

/** Minimal runtime view needed by the filter pipeline for funnel counters. */
interface FilterPipelineRuntime {
  eligibilityFunnel: EligibilityFunnelCounters | null;
}

/**
 * Run the 5-stage filter pipeline to reduce encounter cache entries
 * to a manageable set of scored candidates for a single agent.
 */
export function runFilterPipeline(
  allEntries: readonly EncounterCacheEntry[],
  agentId: string,
  agentLocationId: string,
  graph: WorldGraph,
  tick: number,
  mapCols?: number,
  mapRows?: number,
  runtime?: FilterPipelineRuntime,
  /** The hold reader for the `requiresHold` gate (THR-1448); absent → that gate fails open. */
  holdReader?: HoldReader,
  /** The cap's fill (THR-1687); absent → the tuning constants. Measurement readers pass it to A/B the own-hex order. */
  capFill: CapFillOptions = DEFAULT_CAP_FILL,
): FilterResult {
  // Fast path: empty input
  if (allEntries.length === 0) {
    return {
      candidates: [],
      trace: buildTrace(agentId, tick, allEntries.length, 0, 0, 0, 0, 0),
    };
  }

  // Fail-soft: agent must exist
  if (!graph.getNode(agentId)) {
    return {
      candidates: [],
      trace: buildTrace(agentId, tick, allEntries.length, 0, 0, 0, 0, 0),
    };
  }

  // Capture initial template set for funnel (lazy — only when funnel is active)
  const funnel = runtime?.eligibilityFunnel ?? null;
  const s0 = funnel ? templateIdSet(allEntries) : null;

  // Stage 1: Awareness + Faction
  let current: EncounterCacheEntry[];
  try {
    current = stageAwareness(allEntries, agentId, agentLocationId, graph, mapCols, mapRows);
  } catch {
    current = [];
  }
  const afterAwareness = current.length;
  const s1 = (funnel && s0) ? templateIdSet(current) : null;

  // Stage 2: Visibility
  try {
    current = filterByVisibility(current, agentId, graph);
  } catch {
    // Keep previous stage's output
  }
  const afterVisibility = current.length;
  const s2 = (funnel && s0) ? templateIdSet(current) : null;

  // Stage 3: Prerequisites + Reputation Gates + Outgrowth Lock
  try {
    current = filterByPrerequisites(current, agentId, graph, holdReader);
  } catch {
    // Keep previous stage's output
  }
  try {
    current = filterByReputationGates(current, agentId, graph, tick);
  } catch {
    // Keep previous stage's output
  }
  try {
    current = filterByOutgrowth(current, agentId, graph);
  } catch {
    // Keep previous stage's output
  }
  const afterPrerequisites = current.length;

  // Stage 3b: Story breath (THR-1715). Counted inside the prerequisites funnel
  // bucket — it is an eligibility gate, and the funnel's gate set is fixed.
  let journeyGoalCutBy: FilterResult['journeyGoalCutBy'];
  const beforeStoryBreath = current;
  try {
    current = filterByStoryBreath(current, agentId, graph, tick);
  } catch {
    // Keep previous stage's output
  }
  if (journeyGoalLost(beforeStoryBreath, current)) journeyGoalCutBy = 'story_breath';

  // Stage 3c: Protagonist role fit (THR-1982). Same funnel bucket as story breath.
  try {
    current = filterByProtagonistRole(current, agentId, graph, tick);
  } catch {
    // Keep previous stage's output
  }
  const afterStoryBreath = current.length;
  const s3 = (funnel && s0) ? templateIdSet(current) : null;

  // Stage 4: Threat
  try {
    current = filterByThreat(current, agentId, graph);
  } catch {
    // Keep previous stage's output
  }
  const afterThreat = current.length;
  const s4 = (funnel && s0) ? templateIdSet(current) : null;

  // Stage 5: Performance Cap
  const beforeCap = current;
  const capReport: { localOrder?: CapFillLocalOrder; leanReserved?: boolean } = {};
  try {
    current = capWithDiversity(current, agentId, graph, tick, capFill, agentLocationId, capReport);
  } catch {
    // Keep previous stage's output
  }
  if (journeyGoalLost(beforeCap, current)) journeyGoalCutBy = 'cap';
  const afterCap = current.length;
  // THR-1633 S1 / impediment #239: a positional cut is otherwise an absence, not a count.
  const capCutTemplates = afterThreat > MAX_SCORED_CANDIDATES
    ? Math.max(0, distinctTemplateCount(beforeCap) - distinctTemplateCount(current))
    : 0;
  const s5 = (funnel && s0) ? templateIdSet(current) : null;

  // Update funnel counters (only when all snapshots are available)
  if (funnel && s0 && s1 && s2 && s3 && s4 && s5) {
    updateFunnelCounters(funnel, s0, s1, s2, s3, s4, s5);
  }

  return {
    candidates: current,
    trace: buildTrace(
      agentId,
      tick,
      allEntries.length,
      afterAwareness,
      afterVisibility,
      afterPrerequisites,
      afterThreat,
      afterCap,
      capCutTemplates,
      capReport.localOrder,
      afterStoryBreath,
      capReport.leanReserved === true,
    ),
    ...(journeyGoalCutBy ? { journeyGoalCutBy } : {}),
  };
}

function distinctTemplateCount(entries: readonly EncounterCacheEntry[]): number {
  const ids = new Set<string>();
  for (const e of entries) ids.add(e.templateId);
  return ids.size;
}

// ─── Trace Builder ──────────────────────────────────────────────

function buildTrace(
  agentId: string,
  tick: number,
  cacheSize: number,
  afterAwareness: number,
  afterVisibility: number,
  afterPrerequisites: number,
  afterThreat: number,
  afterCap: number,
  capCutTemplates = 0,
  capLocalOrder?: CapFillLocalOrder,
  storyBreath?: number,
  leanReserved = false,
): FilterPipelineTrace {
  return {
    id: 0,
    tick,
    timestamp: tick,
    category: 'encounter_filter',
    agentId,
    cacheSize,
    afterAwareness,
    afterVisibility,
    afterPrerequisites,
    afterThreat,
    afterCap,
    capCutTemplates,
    ...(capLocalOrder ? { capLocalOrder } : {}),
    storyBreath: storyBreath ?? afterPrerequisites,
    ...(leanReserved ? { leanReserved: true } : {}),
    summary: `Agent ${agentId}: ${cacheSize} → ${afterCap} candidates`,
  };
}

/**
 * Guild join gate (THR-1562): does the agent meet every `joinPrerequisites` entry?
 * Reads the reach share (0–1), the scale the requirements are authored on. This used
 * to read the dice curve (0–1) against requirements authored raw (15–25), so every
 * guild join with requirements was never offered. Fail-soft: a throwing walk → not met.
 */
export function meetsJoinPrerequisites(
  graph: WorldGraph,
  agentId: string,
  prerequisites: Partial<Record<ReachDomain, number>>,
): boolean {
  for (const [reach, minShare] of Object.entries(prerequisites)) {
    try {
      if (computeReachShare(graph, agentId, reach as ReachDomain) < (minShare as number)) return false;
    } catch {
      return false;
    }
  }
  return true;
}
