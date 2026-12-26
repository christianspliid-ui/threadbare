/**
 * Dynamic Prose Enrichment — TB-035 Phase 5.
 *
 * System 8 from the Meet The First design doc. Makes every vignette
 * feel specific to THIS person in THIS world by querying the graph
 * at vignette generation time and injecting real world elements.
 *
 * Placeholder syntax:
 *   {name}              → agent name
 *   {artifact:weapon}   → notable weapon name, or fallback
 *   {ally:strongest}    → strongest ally name, or fallback
 *   {them}/{they}/{s}   → gendered pronouns (default: they/them)
 *   {is}/{are}          → copula agreeing with {they} ("is" / "are") (THR-1810)
 *   {location}          → current location name
 *   {target:family}     → a monster target's family card line (THR-1545); strips
 *                         for any other target
 *   {target:place}      → the place the scene is about (seeded: the inherited
 *                         target; organic: the place the scene stands in), or
 *                         the current location when the target is not a place
 *   {place.founded_ago} → how long ago the scene's place was founded, in words (THR-1656)
 *   {place.founder}     → the place's named founder, or "its first settlers"
 *   {ruin.empire}       → the dead empire an elder ruin belonged to, or "a people long gone"
 *   {ruin.fall}         → the past war the place fell in — strips when the engine holds
 *                         none; guard with {?has_ruin_fall}...{/has_ruin_fall}
 *   {trade}             → the actor's trade word, lower-cased (THR-1982), or "person";
 *                         guard with {?has_trade}...{/has_trade}
 *   {?has_X}...{/has_X} → conditional block (rendered if condition true)
 *   {?no_X}...{/no_X}   → inverse conditional block
 */

import { requiredReputations } from './reputationFit';
import { mulberry32, hashString } from '../lib/prng';
import { substituteFactionName } from './factionNameSubstitution';
import { displayTradeWord } from './firstTrade';
import { TRADE_TOKEN_FALLBACK_WORD } from '../data/npc-role-words';
import type { WorldGraph } from './graph';
import type { CampbellianPhase } from '../types/influence';
import type { MeetingChoiceRecord } from '../types/meetingEncounter';
import type { BeatOutcome } from '../types/journeyEngine';
import type { ReachDomain } from '../types/traits';
import type { DoomIdentityMatrix } from '../types/doomIdentity';
import type { GameState } from '../types/gameState';
import type { OutcomeBand } from './outcomeConsequences';
import type { SimulationRuntime } from './simulationRuntime';
import {
  getActorTraits,
  getAgentBonds,
  getAgentMemberships,
  getAgentLocation,
} from './graphQueries';
import type { EncounterSupportBinding, EncounterSupportBundle } from '../types/encounter';
import type { ContextFragmentSet, FactionBindingMode } from '../types/unifiedAction';
import { FACTION_LOYALTY_HIGH_STANDING, resolveFactionEncounterBinding } from './factionEncounterBinding';
import {
  COLORATION_FRAGMENT_SLOT,
  resolveFragment,
  resolveOpeningColoration,
  type BoundFragmentAxes,
} from './fragmentResolution';
import { gatherAgentPlaceColoration, type PlaceColoration } from './openingColoration';
import { settingClassForSubtype } from '../data/settingClasses';
import { locationTypeFromProperties } from './encounterCache';
import { monsterCardLine } from '../data/monster-families';
import { ALLY_SENTIMENT_THRESHOLD, ENEMY_SENTIMENT_THRESHOLD } from '../data/effect-constants';
import { FACTION_RANK_SENIOR } from '../data/agent-behavior-constants';
import {
  buildIntelligenceView,
  emitIntelligenceReferenced,
  reliabilityDescriptor,
  INTEL_CATEGORIES,
  type IntelligenceView,
} from './intelligence';
import { TICKS_PER_DAY } from '../data/attention-constants';
import { placePastEnrichment } from './worldPastWords';
import { resolveToParentLocation } from './sublocationShape';
import {
  OUTCOME_BAND_PROSE,
  OUTCOME_BAND_Q_FLAVOR,
  OUTCOME_BAND_PHRASE_HISTORY_WINDOW,
} from '../data/outcome-band-content';
import {
  resolveWordPoolTokens,
  hashWordSeed,
  DEFAULT_ENCOUNTER_TONE_TIER,
  type EncounterToneTier,
} from '../data/encounter-words';
import { pickWithRepetitionGuard } from './proseSelection';
import { emitTrace } from './traceBuffer';
import { resolveEconomicMood } from './economicContext';
import type { SphereName } from '../types/index';
import type { SphereAlignment } from '../types/influence';
import { getDominantSphere, getNodeSphereAffinity } from './sphereAffinity';
import { bindNameSubjectVerbs } from './subjectVerbAgreement';
import {
  getSocialApproachForTemplate,
  getSphereFlavorPhrase,
  type SocialApproach,
} from '../data/social-scene-sphere-coloring';

// ─── Constants ─────────────────────────────────────────────────────

/** Minimum artifact tier for mention in enrichment */
export const ENRICHMENT_ARTIFACT_MIN_TIER = 'storied';

/** Minimum trust for named ally */
export const ENRICHMENT_ALLY_MIN_TRUST = 0.5;

/** Maximum named allies per vignette */
export const ENRICHMENT_MAX_NAMED_ALLIES = 2;

/** Maximum cast entries injected into NarrativeContext (THR-696 — enrichment perf) */
export const CAST_CONTEXT_MAX_MEMBERS = 6;

// ─── `{sphere_flavor}` (THR-1516) ─────────────────────────────────

/** Presence test for the social-scene sphere token (non-global — safe for `.test`). */
const SPHERE_FLAVOR_TOKEN = /\{sphere_flavor\}/;
/** Substitution form. */
const SPHERE_FLAVOR_TOKEN_G = /\{sphere_flavor\}/g;
/**
 * Fail-soft strip form. The corpus writes the token as its own sentence —
 * `… larger. {sphere_flavor}.` — so a bare token strip would leave `. .` behind.
 * Eats the leading whitespace and the sentence-ending period with the token.
 */
const SPHERE_FLAVOR_STRIP_G = /\s*\{sphere_flavor\}\.?/g;

/**
 * Warn once per template (never per render) when `{sphere_flavor}` had to strip —
 * the `{frag:*}` bookkeeping shape. Keyed by template id when one is known, else by
 * agent, so a non-social template that authored the token still gets one line.
 */
const warnedSphereFlavor = new Set<string>();

/** Test seam: clears the `{sphere_flavor}` warn-once memo. */
export function resetSphereFlavorWarnings(): void {
  warnedSphereFlavor.clear();
}

function warnSphereFlavorOnce(ctx: NarrativeContext): void {
  const key = ctx.contextFragmentTemplateId ?? ctx.agentId;
  if (warnedSphereFlavor.has(key)) return;
  warnedSphereFlavor.add(key);
  if (import.meta.env?.DEV) {
    const why = !ctx.socialApproach
      ? `template ${ctx.contextFragmentTemplateId ?? '(unknown)'} is not in SOCIAL_SCENE_APPROACHES`
      : `actor ${ctx.agentId} has no sphere`;
    console.warn(`[proseEnrichment] {sphere_flavor} stripped — ${why}`);
  }
}

// ─── Narrative Context ─────────────────────────────────────────────

/**
 * Scene target context (THR-694) — the entity an encounter action is *with*: the
 * resolved `action.targetId`, which is another agent or a location. Populated only on
 * the encounter-prose paths; absent for self-targeted actions, missing/deleted targets,
 * and all non-encounter prose — so `{target}` reads as "the other party" and never
 * infers a referent. Enables the `{target}` / `{target:they|them|their|s}` /
 * `{target:faction}` placeholders and the `{?target_is_ally|rival|stranger}` /
 * `{?has_target}` / `{?no_target}` conditionals in `enrichProse`.
 */
export interface SceneTargetContext {
  id: string;
  kind: 'agent' | 'location';
  name: string;
  /** Agent-kind targets only; location-kind targets omit this. */
  pronouns?: { they: string; them: string; their: string; s: string };
  /** Agent-kind targets only. */
  factionName?: string;
  /** Actor→target relation from the outgoing `relates_to` sentiment; agent-kind only. */
  relation?: 'ally' | 'rival' | 'stranger';
  /**
   * THR-1545 — a monster target's family card line (`MONSTER_FAMILIES[family].cardLine`),
   * read by `{target:family}`. Agent-kind targets carrying a `monsterState` only.
   */
  family?: string;
}

/**
 * One member of the encounter's support cast (THR-696) — a `supportBundle` spec key
 * resolved for prose. `name` is the *bound* entity's live graph name when the bundle
 * bound one (so reuse-first NPCs are named correctly), and the spec's authored
 * `spawnName`/`fallbackName` when the key is declared but unbound. `reused` mirrors the
 * binding's own flag (false when the key is unbound).
 */
export interface SceneCastMember {
  name: string;
  /** `supportRole` for actor specs, `sublocationTypeId` for location specs. */
  role: string;
  reused: boolean;
}

/**
 * Full narrative context for prose enrichment.
 * Gathered from the graph at vignette generation time.
 */
export interface NarrativeContext {
  agentName: string;
  agentId: string;
  archetypeId: string;
  cultureName: string;
  primaryReach: ReachDomain;

  factionRank?: { factionName: string; rank: string };
  /**
   * THR-2096 — what `{faction}` names: the faction a `bindsFaction` template bound,
   * else the actor's own faction at any rank (not only senior, as `factionRank` is).
   * Absent → `{faction}` falls back to `factionRank`, then "their people".
   */
  factionName?: string;
  /** THR-2096 — the rival a `bindsFaction: 'rival'` scene bound; fills `{rival_faction}`. */
  rivalFactionName?: string;
  /** THR-2096 — the actor belongs to the bound faction (`{?has_faction_membership}`). */
  boundFactionMember?: boolean;
  /** THR-2096 — the actor's standing with the bound faction, 0–1 (`{?loyalty_high}`). */
  boundFactionStanding?: number;
  rulerOf?: { locationName: string };
  titles: string[];

  notableArtifacts: Array<{ name: string; tier: string; reach?: ReachDomain }>;
  strongAllies: Array<{ name: string; trust: number }>;
  rivals: Array<{ name: string; trust: number }>;

  currentLocationName: string;
  currentHexTerrain?: string;

  completedPhases: CampbellianPhase[];
  meetingChoiceRecord?: MeetingChoiceRecord;
  beatHistory: BeatOutcome[];

  /** Omen vocabulary injected from active omen tracks (THR-19) */
  omenAdj?: string;
  omenVerb?: string;
  omenNoun?: string;
  omenAtmosphere?: string;

  /** Doom identity vocabulary injected from the active doom archetype matrix (THR-21) */
  doomVerb?: string;
  doomAdj?: string;
  doomAtmosphere?: string;

  /** Gendered pronouns. Default: they/them/their.
   * `themselves` is optional (THR-1036) — absent falls back to the they/them reflexive,
   * so existing callers need no change. */
  pronouns: { they: string; them: string; their: string; s: string; themselves?: string };

  /** Intelligence records held by the agent (THR-113).
   * When present, enables `{intel:*}` placeholders and `{?knows_*}` / `{?no_*}`
   * conditional blocks. Omitted when caller doesn't have access to GameState. */
  intelligence?: IntelligenceView;

  /** Current tick — populated alongside `intelligence` for trace emission during
   * `enrichProse`. Silent fallback to 0 if not provided. */
  tick?: number;

  /** Causal predecessor — populated when this encounter was seeded by another (THR-116).
   * Enables `{cause:label}` and `{cause:ticksAgo}` placeholders. */
  cause?: { label: string; ticksAgo: number };

  /** Tone tier for the `{adj}` word pool (THR-1036). Callers holding an encounter
   * template derive it from `threatRating` via `encounterToneTierForThreat()`, so a
   * deadly trial reads "harrowed" where a trivial one reads "tentative". Absent →
   * the neutral `mid` tier, which is grammatical for every sentence in the corpus. */
  encounterToneTier?: EncounterToneTier;

  /** Outcome band for band-flavored phrase injection (THR-460).
   * Enables `{outcome_phrase}` and `{q_flavor}` placeholders.
   * Populated by callers that have a resolved step outcome (UI adapters, engine resolvers). */
  outcomeBand?: OutcomeBand;

  /** Name of a bound subject group injected by the caller (THR-522). Enables the `{group}`
   * placeholder so an Ascendant introduction beat can name the specific generated
   * culture/faction the Director bound at offer time, instead of generic phrasing. Absent →
   * `{group}` resolves to a neutral fallback. Distinct from `{culture}`/`{faction}`, which
   * resolve the *anchor agent's* own culture/faction, not an arbitrary bound group. */
  boundGroupName?: string;

  /** Scene target (THR-694) — the entity the encounter is *with*. Absent → the
   * `{target:*}` placeholders and `{?*_target}` conditionals fall back to "no other
   * party". See {@link SceneTargetContext}. Populated by encounter-path callers that
   * pass `opts.targetId`. */
  target?: SceneTargetContext;

  /** Scene cast (THR-696) — the encounter's support-bundle keys, keyed by spec key.
   * Every key the template *declares* appears here (bound or not), so `{cast:<key>}`
   * always resolves for a declared key. Absent → `{cast:*}` tokens strip and
   * `{?has_cast:<key>}` blocks resolve false. See {@link SceneCastMember}. */
  cast?: Record<string, SceneCastMember>;

  /** Context-fragment tables of the template being rendered (THR-573). Absent →
   * `{frag:*}` tokens strip silently, exactly as `{intel:*}` does without a view.
   * Threaded by encounter-path callers via `opts.contextFragments`. */
  contextFragments?: readonly ContextFragmentSet[];

  /** Template id for fragment warn-once attribution (THR-573). Diagnostics only. */
  contextFragmentTemplateId?: string;

  /** `place` identity axis (THR-573) — the `sublocationTypeId` the scene plays out in.
   * Derived at context build from the agent's location resolution. Absent → `'*'` path. */
  sublocationTypeId?: string;

  /** `counterpartRole` identity axis (THR-573) — the scene target's `npcRole`.
   * Derived at context build from the target node. Absent → `'*'` path. */
  targetRole?: string;

  /** `setting` identity axis (THR-884) — the `SettingClass` of the location the scene
   * plays out in. Derived at context build from the same location this builder already
   * resolved. Absent (a worldgen overlay subtype outside the authorable set) → `'*'` path. */
  settingClass?: string;

  /** Economic mood vocabulary (THR-725) — boom/bust coloration for the settlement the scene
   * plays out in, enabling `{econ_adj}` / `{econ_noun}` / `{econ_atmosphere}`. Derived at
   * context build from the location this builder already resolved, so no caller threads a
   * new parameter. Absent inside the neutral prosperity band → the tokens strip silently,
   * exactly as `{intel:*}` does without a view. Coloration, not an identity axis: it varies
   * how a scene reads without making it a different surface, so it stays out of
   * `computeSurfaceKey`. */
  econAdj?: string;
  econNoun?: string;
  econAtmosphere?: string;

  /** The scene place's past (THR-1656) — what `{place.founded_ago}`, `{place.founder}`,
   * `{ruin.empire}` and `{ruin.fall}` read. Derived at context build through
   * `worldPastWords.placePastEnrichment` (itself `getPlacePast`, never re-derived) from the
   * location this builder already resolved, walking up from a sublocation. Each key is
   * absent when the engine holds no such fact, and its token falls back. */
  placePast?: {
    foundedAgo?: string;
    founder?: string;
    ruinEmpire?: string;
    ruinFall?: string;
  };

  /** The actor's own sphere (THR-1516) — `sphereAlignment.primary` on an ascendant,
   * else the dominant score of a mortal's `sphereAffinity`. Enables `{sphere_flavor}`
   * together with `socialApproach`. Derived at context build via
   * {@link resolveActorSphere}; absent when the node carries neither → the token strips. */
  actorSphere?: SphereName;

  /** The actor's trade word, lower-cased (THR-1982) — `tradeWord`, else the word for
   * its `npcRole`. Absent when it has neither: `{trade}` renders the fallback word and
   * `{?has_trade}` blocks drop. */
  trade?: string;

  /** The social approach the rendering template speaks in (THR-1516) — looked up from
   * `SOCIAL_SCENE_APPROACHES` by the template id the caller threads (`opts.templateId`,
   * falling back to `contextFragmentTemplateId`). Absent for every non-social template,
   * so `{sphere_flavor}` strips there exactly as `{intel:*}` does without a view. */
  socialApproach?: SocialApproach;

  /** The rendering template's reach (THR-1635) — the column of the culture/sphere tables
   * the reserved `{frag:place_fact}` slot reads. Threaded by encounter-path callers via
   * `opts.templateReach`; absent → the slot resolves to nothing (reason `no_reach`). */
  templateReach?: string;

  /** The scene's place facts for the coloration line (THR-1635): the town (Location tier)
   * the agent stands in, the culture holding it (`belongs_to`, `cultureLayer: 'current'`)
   * with its foundation and variant stamp, and the place's dominant sphere and share.
   * Gathered only when `templateReach` is — nothing else reads it. Keyed on the *town*,
   * never the actor's own culture. */
  placeColoration?: PlaceColoration;
}

/**
 * Resolve the actor's own sphere for prose coloring (THR-1516).
 *
 * Two shapes carry a sphere on an actor node and neither is written by the other's
 * path: the ascendant's `sphereAlignment` (`{primary, secondary}`, `gameInit`) and a
 * mortal's `sphereAffinity` (`{scores, progress}`, seeded on every generated agent by
 * `gameInit` — 540 of 542 actors in a seed-42 medium world at tick 0). The alignment
 * wins when both exist because it is the *chosen* sphere; the affinity's dominant
 * score is what the world has pressed onto the mortal. Fail-soft: a node with neither,
 * or an all-zero affinity, resolves to undefined and the placeholder strips.
 */
export function resolveActorSphere(graph: WorldGraph, agentId: string): SphereName | undefined {
  const node = graph.getNode(agentId);
  if (!node) return undefined;
  const alignment = node.properties?.sphereAlignment as Partial<SphereAlignment> | undefined;
  if (alignment?.primary) return alignment.primary;
  const affinity = getNodeSphereAffinity(node);
  if (affinity?.scores) return getDominantSphere(affinity) ?? undefined;
  return undefined;
}

/**
 * Resolve the scene-cast block (THR-696) from a template's support bundle and the
 * action's resolved bindings.
 *
 * Every declared spec key enters the map — bound keys carry the *bound* node's live
 * name (so a reuse-first binding names the real NPC rather than the authored
 * placeholder), unbound keys fall back to the spec's own authored name. That
 * invariant is what lets `{cast:<key>}` always resolve for a key the template
 * declares, so authored prose never has to guard a reference to its own cast.
 * Capped at {@link CAST_CONTEXT_MAX_MEMBERS}. Returns undefined for an empty bundle.
 *
 * THR-1726 — the cap admits by priority, not by bundle position. A slice template
 * composes inherited setting defaults *ahead of* its own subject (`[...wayside,
 * ...rural, BRIDGE_KEEPER_SPEC]`), and two classes of defaults are exactly six
 * keys, so a positional cap cut the one person the prose names and
 * `{cast:bridge_keeper}` stripped to "The keeper, , takes two coppers". Admission
 * order is {@link castAdmissionRank}; the map still comes out in bundle order.
 */
export function resolveSceneCastContext(
  graph: WorldGraph,
  supportBundle: EncounterSupportBundle | undefined,
  bindings: readonly EncounterSupportBinding[] | undefined,
): Record<string, SceneCastMember> | undefined {
  if (!supportBundle || supportBundle.length === 0) return undefined;

  const eligible = supportBundle
    .map((spec, index) => ({ spec, index, binding: bindings?.find(b => b.key === spec.key) }))
    .filter(entry => entry.spec.delivery !== 'blocked-primitive');
  const admitted = new Set(
    [...eligible]
      .sort((a, b) =>
        castAdmissionRank(a.spec, a.binding) - castAdmissionRank(b.spec, b.binding) || a.index - b.index)
      .slice(0, CAST_CONTEXT_MAX_MEMBERS)
      .map(entry => entry.index),
  );

  const cast: Record<string, SceneCastMember> = {};
  for (const { spec, index, binding } of eligible) {
    if (!admitted.has(index)) continue;

    const authoredName = spec.kind === 'actor' ? spec.spawnName : spec.fallbackName;
    const role = spec.kind === 'actor' ? spec.supportRole : spec.sublocationTypeId;

    // `||`, not `??`: a bound node with an empty name is no name (Law 43).
    const boundName = binding ? graph.getNode(binding.nodeId)?.name : undefined;

    cast[spec.key] = {
      name: boundName || authoredName || spec.key,
      role,
      reused: binding?.reused ?? false,
    };
  }

  return Object.keys(cast).length > 0 ? cast : undefined;
}

/**
 * THR-1726 — who the cast cap keeps first (lower ranks first, ties in bundle order):
 * a scene's own bound member (0), then any bound member (1), then the scene's own
 * unbound spec (2), then unbound setting defaults (3). "Scene's own" is any delivery
 * other than `pre-seeded` — every inherited setting default is `pre-seeded`
 * (`default-support-bundles.ts`), and a template's subject is the spec it authored
 * to materialize.
 */
function castAdmissionRank(
  spec: EncounterSupportBundle[number],
  binding: EncounterSupportBinding | undefined,
): number {
  const sceneOwn = spec.delivery !== 'pre-seeded';
  if (binding) return sceneOwn ? 0 : 1;
  return sceneOwn ? 2 : 3;
}

/**
 * Resolve the scene-target block (THR-694) for an actor→target pair.
 *
 * Returns undefined when there is no distinct other party — a missing or self target
 * (`targetId === actorId`), or a target whose node has been deleted — so `{target}`
 * reads as absence and never invents a referent. Agent-kind targets carry pronouns, a
 * faction name, and an actor→target `relation` classified via the shared
 * ALLY/ENEMY sentiment thresholds (no edge → 'stranger'); location-kind targets carry
 * name only.
 */
export function resolveSceneTargetContext(
  graph: WorldGraph,
  actorId: string,
  targetId: string | undefined,
): SceneTargetContext | undefined {
  if (!targetId || targetId === actorId) return undefined;
  const node = graph.getNode(targetId);
  if (!node) return undefined;

  const kind: 'agent' | 'location' = node.type === 'location' ? 'location' : 'agent';
  if (kind === 'location') {
    return { id: targetId, kind, name: node.name ?? 'that place' };
  }

  const pronouns = getPronouns((node.properties?.gender as string) ?? '');
  const factionName = getAgentMemberships(graph, targetId)[0]?.group.name;

  // Actor→target relation from the outgoing relates_to edge sentiment. Reuses the same
  // ±0.35 thresholds as the alone/outnumbered co-location classifier (no new tunable).
  // Absence of an edge is a neutral acquaintance → 'stranger'.
  const bond = getAgentBonds(graph, actorId).find(b => b.agent.id === targetId);
  let relation: 'ally' | 'rival' | 'stranger' = 'stranger';
  if (bond) {
    if (bond.sentiment >= ALLY_SENTIMENT_THRESHOLD) relation = 'ally';
    else if (bond.sentiment <= ENEMY_SENTIMENT_THRESHOLD) relation = 'rival';
  }

  // THR-1545: a lair's monster carries its family card line for `{target:family}`.
  // THR-1682: an apex (a legendary golem or behemoth) reads its own apex line.
  const family = monsterCardLine(node.properties?.monsterState as { family?: string; apex?: string } | undefined);

  return {
    id: targetId, kind, name: node.name ?? 'the other party', pronouns, factionName, relation,
    ...(family ? { family } : {}),
  };
}

/**
 * Gather narrative context from the graph for a given agent.
 *
 * `opts.targetId` (THR-694) populates the scene `target` block when it resolves to a
 * distinct node — omitted for self-targeted actions. `opts.supportBundle` +
 * `opts.supportBindings` (THR-696) populate the scene `cast` block. Callers on the
 * encounter path (`buildUnifiedEncounterStageModel`, `unifiedActionResolution`) pass the
 * active action's `targetId` and its template's bundle plus the action's resolved
 * bindings; all other callers leave them absent and get today's behavior.
 */
export function gatherNarrativeContext(
  graph: WorldGraph,
  agentId: string,
  meetingRecord?: MeetingChoiceRecord,
  beatHistory?: BeatOutcome[],
  doomIdentityMatrix?: DoomIdentityMatrix | null,
  state?: GameState,
  tick?: number,
  opts?: {
    targetId?: string;
    supportBundle?: EncounterSupportBundle;
    supportBindings?: readonly EncounterSupportBinding[];
    /** THR-573 — the rendering template's fragment tables and id, for `{frag:*}`. */
    contextFragments?: readonly ContextFragmentSet[];
    contextFragmentTemplateId?: string;
    /** THR-1516 — the rendering template's id, for `{sphere_flavor}`'s approach lookup.
     * Falls back to `contextFragmentTemplateId`, which every encounter-path caller
     * already threads, so no existing caller needs to change to get the token. */
    templateId?: string;
    /** THR-1635 — the rendering template's reach, for the `{frag:place_fact}` line. */
    templateReach?: string;
    /** THR-2096 — the rendering template's `bindsFaction`, for `{faction}` / `{rival_faction}`. */
    bindsFaction?: FactionBindingMode;
    /** The rendering template's `requiredTargetTraits`: the name `{title}` reads in a scene written for one. */
    requiredTargetTraits?: readonly string[];
  },
): NarrativeContext {
  const agentNode = graph.getNode(agentId);
  const props = agentNode?.properties ?? {};

  // Culture
  const cultureEdges = graph.getOutgoingEdges(agentId, 'belongs_to');
  const cultureNode = cultureEdges.length > 0 ? graph.getNode(cultureEdges[0].target) : null;
  const cultureName = cultureNode?.name ?? 'unknown culture';

  // Location
  const location = getAgentLocation(graph, agentId);
  const currentLocationName = location?.name ?? 'the wilderness';

  // Artifacts (possesses edges, storied+ tier)
  const tierRanks: Record<string, number> = { common: 0, notable: 1, storied: 2, legendary: 3, mythic: 4 };
  const minTierRank = tierRanks[ENRICHMENT_ARTIFACT_MIN_TIER] ?? 2;
  const possessesEdges = graph.getOutgoingEdges(agentId, 'possesses');
  const notableArtifacts = possessesEdges
    .map(e => graph.getNode(e.target))
    .filter(n => n != null && (tierRanks[(n.properties.tier as string) ?? 'common'] ?? 0) >= minTierRank)
    .map(n => ({
      name: n!.name,
      tier: (n!.properties.tier as string) ?? 'storied',
      reach: n!.properties.reach as ReachDomain | undefined,
    }));

  // Bonds
  const bonds = getAgentBonds(graph, agentId);
  const strongAllies = bonds
    .filter(b => b.sentiment >= ENRICHMENT_ALLY_MIN_TRUST)
    .sort((a, b) => b.sentiment - a.sentiment)
    .slice(0, ENRICHMENT_MAX_NAMED_ALLIES)
    .map(b => ({ name: b.agent.name, trust: b.sentiment }));

  const rivals = bonds
    .filter(b => b.sentiment < -0.3)
    .sort((a, b) => a.sentiment - b.sentiment)
    .slice(0, ENRICHMENT_MAX_NAMED_ALLIES)
    .map(b => ({ name: b.agent.name, trust: b.sentiment }));

  // Faction rank
  const memberships = getAgentMemberships(graph, agentId);
  // `rank` is on the declared 0–1 scale, so the old literal `>= 3` never fired and
  // `{faction_rank}` only ever enriched for an explicit `role: 'leader'` — a senior
  // member one slot below the title enriched as nobody (THR-1151).
  const leaderMembership = memberships.find(
    m => (m.edge.properties.role as string) === 'leader'
      || (m.edge.properties.rank as number) >= FACTION_RANK_SENIOR,
  );
  const factionRank = leaderMembership
    ? { factionName: leaderMembership.group.name, rank: (leaderMembership.edge.properties.role as string) ?? 'member' }
    : undefined;

  // THR-2096 — the faction a `bindsFaction` scene is about, from the same resolver the
  // draw gate used; else the actor's own faction at any rank.
  const factionBinding = resolveFactionEncounterBinding(graph, opts?.bindsFaction, agentId, location?.id);
  const factionName = factionBinding?.factionName ?? leaderMembership?.group.name ?? memberships[0]?.group.name;

  // Titles from traits.
  // Reads `subcategory` — the canonical field on `TraitDefinitionProperties`. Every shipped
  // reputation definition (`reputation-trait-content.ts`, `economic-trait-content.ts`) stores
  // `subcategory: 'reputation'`; nothing writes `category` on a trait node. Reading `category`
  // here made this filter always empty, so `{title}` silently fell back to the agent name and
  // `{?has_title}` was permanently false (THR-787).
  const traits = getActorTraits(graph, agentId);
  // A scene written for a reputation calls the mortal by that one, not by whichever they hold
  // first: the elder who sent for the Steadfast Builder does not greet "the Renowned".
  const sceneTitles = requiredReputations(opts)
    .map(id => graph.getNode(id)?.name)
    .filter((name): name is string => !!name);
  const titles = [...new Set([
    ...sceneTitles,
    ...traits.filter(t => t.trait.properties?.subcategory === 'reputation').map(t => t.trait.name),
  ])].slice(0, 3);

  // Completed phases from beat history
  const completedPhases = [...new Set((beatHistory ?? []).map(b => b.phase))];

  // Pronouns (default: they/them — can be overridden by flavor choices)
  const gender = (props.gender as string) ?? '';
  const pronouns = getPronouns(gender);

  // Doom identity prose vocabulary (THR-21) — deterministic pick per agent
  let doomVerb: string | undefined;
  let doomAdj: string | undefined;
  let doomAtmosphere: string | undefined;
  if (doomIdentityMatrix) {
    // Deterministic index: sum of agentId char codes mod pool length
    const idHash = agentId.split('').reduce((s, c) => s + c.charCodeAt(0), 0);
    const { verbs, adjectives, atmospheres } = doomIdentityMatrix.proseTone;
    if (verbs.length > 0)       doomVerb       = verbs[idHash % verbs.length];
    if (adjectives.length > 0)  doomAdj        = adjectives[idHash % adjectives.length];
    if (atmospheres.length > 0) doomAtmosphere = atmospheres[idHash % atmospheres.length];
  }

  // Intelligence view (THR-113) — only populated when caller passes GameState
  const intelligence = state ? buildIntelligenceView(state, agentId) : undefined;

  // Economic mood (THR-725) — null inside the neutral prosperity band.
  const economicMood = resolveEconomicMood(graph, location?.id);

  return {
    agentName: agentNode?.name ?? 'the mortal',
    agentId,
    archetypeId: meetingRecord?.archetypeId ?? (props.archetypeId as string) ?? '',
    cultureName,
    primaryReach: (props.primaryReach as ReachDomain) ?? 'iron',
    factionRank,
    ...(factionName ? { factionName } : {}),
    ...(factionBinding?.rivalFactionName ? { rivalFactionName: factionBinding.rivalFactionName } : {}),
    ...(factionBinding
      ? { boundFactionMember: factionBinding.actorIsMember, boundFactionStanding: factionBinding.actorStanding }
      : {}),
    titles,
    notableArtifacts,
    strongAllies,
    rivals,
    currentLocationName,
    completedPhases,
    meetingChoiceRecord: meetingRecord,
    beatHistory: beatHistory ?? [],
    pronouns,
    doomVerb,
    doomAdj,
    doomAtmosphere,
    intelligence,
    tick,
    target: resolveSceneTargetContext(graph, agentId, opts?.targetId),
    cast: resolveSceneCastContext(graph, opts?.supportBundle, opts?.supportBindings),
    contextFragments: opts?.contextFragments,
    contextFragmentTemplateId: opts?.contextFragmentTemplateId,
    // Sphere coloring (THR-1516) — both halves of the `{sphere_flavor}` lookup. The
    // sphere is read off the actor node this builder already fetched; the approach is
    // a content-side map keyed by the template id every encounter-path caller threads.
    actorSphere: resolveActorSphere(graph, agentId),
    // The trade (THR-1982) — `{trade}` names the actor's work instead of inventing one.
    trade: displayTradeWord(graph.getNode(agentId))?.toLowerCase(),
    socialApproach: getSocialApproachForTemplate(opts?.templateId ?? opts?.contextFragmentTemplateId),
    // Opening coloration (THR-1635) — only the encounter path threads a reach, and only
    // that path renders the reserved slot, so the edge walks are skipped everywhere else.
    ...(opts?.templateReach
      ? {
          templateReach: opts.templateReach,
          placeColoration: gatherAgentPlaceColoration(graph, agentId),
        }
      : {}),
    // Identity axes (THR-573). Both are read from state the context builder already
    // resolved, so no caller threads a new required parameter; absent → the '*' path.
    sublocationTypeId: (location?.properties?.sublocationTypeId as string | undefined) ?? undefined,
    targetRole: opts?.targetId
      ? ((graph.getNode(opts.targetId)?.properties?.npcRole as string | undefined) ?? undefined)
      : undefined,
    // THR-884 — resolved through the cache's own precedence helper, so the class the
    // prose binds to is the class the template was filtered in under. A shared
    // function rather than a copied rule: two copies would be two things to drift.
    settingClass: settingClassForSubtype(
      locationTypeFromProperties(location?.properties as Record<string, unknown> | undefined),
    ),
    // Economic mood (THR-725) — read off the location already resolved above, walking one
    // tier up when the agent stands in a sublocation. Neutral band → all three stay absent.
    ...(economicMood
      ? {
          econAdj: economicMood.adj,
          econNoun: economicMood.noun,
          econAtmosphere: economicMood.atmosphere,
        }
      : {}),
    // The place's past (THR-1656) — the scene place, one tier up from a sublocation.
    placePast: placePastEnrichment(graph, resolveToParentLocation(graph, location ?? undefined)?.id ?? location?.id),
  };
}

// ─── Outcome Band Phrase Helper ────────────────────────────────────

/**
 * Resolve one occurrence of `placeholder` in `result` using a band-keyed phrase pool.
 * Uses pickWithRepetitionGuard when runtime is available; falls back to pool[0] otherwise.
 * Emits an outcome_band_prose_selected trace on each successful pick.
 */
function resolveBandPhrase(
  result: string,
  placeholder: string,
  pool: Record<string, import('../engine/proseSelection').PhraseEntry[]>,
  ctx: NarrativeContext,
  opts?: { runtime?: SimulationRuntime; rng?: () => number },
): string {
  const re = new RegExp(placeholder.replace(/[{}]/g, '\\$&'), 'g');
  if (!re.test(result)) return result;
  // Re-create the regex because .test() consumed it
  const replaceRe = new RegExp(placeholder.replace(/[{}]/g, '\\$&'), 'g');

  const band = ctx.outcomeBand!;
  const entries = pool[band] ?? [];
  if (entries.length === 0) return result.replace(replaceRe, '');

  const phraseTable = placeholder === '{outcome_phrase}' ? 'outcome_phrase' : 'q_flavor';
  const runtime = opts?.runtime;
  const rng = opts?.rng ?? mulberry32(hashString(`${ctx.agentId}:${ctx.tick ?? 0}:${placeholder}`));

  let picked: import('../engine/proseSelection').PhraseEntry;

  if (runtime) {
    const historyKey = ctx.agentId + (phraseTable === 'q_flavor' ? '__q' : '');
    if (!runtime.outcomeBandPhraseHistory.has(historyKey)) {
      runtime.outcomeBandPhraseHistory.set(historyKey, new Set());
    }
    const usedIds = runtime.outcomeBandPhraseHistory.get(historyKey)!;
    picked = pickWithRepetitionGuard(entries, rng, usedIds);
    if (usedIds.size > OUTCOME_BAND_PHRASE_HISTORY_WINDOW) {
      const oldest = usedIds.values().next().value;
      if (oldest !== undefined) usedIds.delete(oldest);
    }
  } else {
    picked = entries[0];
  }

  emitTrace({
    category: 'outcome_band_prose_selected',
    tick: ctx.tick ?? 0,
    agentId: ctx.agentId,
    band,
    phraseId: picked.phraseId,
    phraseTable,
    summary: `outcome_band_prose[${phraseTable}]: ${band} → ${picked.phraseId}`,
  });

  return result.replace(replaceRe, picked.text);
}

// ─── Opening coloration slot (THR-1635) ────────────────────────────

/**
 * Resolve `{frag:place_fact}` — the one stated fact about the town's culture or the
 * place's power an encounter opening adds. Returns the line with its leading space (the
 * compile pass writes the token flush against the paragraph), or `''` so a place with
 * no line reads byte for byte as authored. `{actor}` inside the line is resolved by the
 * rest of {@link enrichProse}. Emits one `opening_coloration_bound` trace.
 */
function resolveColorationSlot(ctx: NarrativeContext): string {
  const place = ctx.placeColoration;
  const templateId = ctx.contextFragmentTemplateId ?? 'unknown';
  const coloration = resolveOpeningColoration(
    { ...(place ?? {}), reach: ctx.templateReach ?? null },
    templateId,
  );
  emitTrace({
    category: 'opening_coloration_bound',
    tick: ctx.tick ?? 0,
    agentId: ctx.agentId,
    templateId,
    reach: ctx.templateReach ?? null,
    placeLocationId: place?.placeLocationId ?? null,
    kind: coloration.kind,
    reason: coloration.reason,
    ...(place?.foundation ? { foundation: place.foundation } : {}),
    ...(place?.cultureId ? { cultureId: place.cultureId } : {}),
    ...(coloration.variant !== undefined ? { variant: coloration.variant } : {}),
    ...(place?.dominantSphere ? { dominantSphere: place.dominantSphere } : {}),
    ...(place?.sphereShare != null ? { sphereShare: place.sphereShare } : {}),
    summary: `opening_coloration: ${templateId} ${ctx.templateReach ?? '-'} → ${
      coloration.kind === 'none' ? `none (${coloration.reason})` : `${coloration.cell}#${coloration.variant}`
    }`,
  });
  return coloration.text ? ` ${coloration.text}` : '';
}

// ─── Placeholder Resolution ────────────────────────────────────────

/**
 * THR-2096 — an encounter's title as the player reads it: `nameTemplate` enriched
 * against the scene's context ("The {faction}'s Bounty" → "The Merchant Consortium's
 * Bounty"), else `name`. Fail-soft: a throw or an unresolved token reads `name`.
 */
export function resolveEncounterTitle(
  template: { readonly name: string; readonly nameTemplate?: string },
  ctx: NarrativeContext | undefined,
): string {
  if (!template.nameTemplate || !ctx) return template.name;
  // A title token with nothing bound would read its prose fallback ("The their
  // people's Bounty"); the token-free name is the honest title then. Reachable where
  // the draw gate is skipped (a seed or `?spawn=` staging the template by id).
  if (template.nameTemplate.includes('{faction}') && !ctx.factionName && !ctx.factionRank) return template.name;
  if (template.nameTemplate.includes('{rival_faction}') && !ctx.rivalFactionName) return template.name;
  try {
    const title = enrichProse(template.nameTemplate, ctx).trim();
    return title && !title.includes('{') ? title : template.name;
  } catch {
    return template.name;
  }
}

/** Text after which the next word opens a sentence: nothing, a line break, or a full stop and a space. */
const SENTENCE_START = /(?:^|\n|[.!?]["'”’)]?\s+)["“]?$/u;

/**
 * Resolve all placeholders in a prose template using narrative context.
 *
 * opts.runtime — SimulationRuntime holding the per-actor phrase dedup history.
 *   Required for {outcome_phrase} / {q_flavor} repetition guarding; without it,
 *   the first pool entry is used deterministically (fail-soft, never throws).
 * opts.rng — Seeded PRNG for phrase selection. When absent, a stream seeded from
 *   agent, tick and placeholder is used, so the pick stays deterministic.
 */
export function enrichProse(
  template: string,
  ctx: NarrativeContext,
  opts?: { runtime?: SimulationRuntime; rng?: () => number },
): string {
  let result = template;

  // Context fragments (THR-573) — `{frag:<slot>}` splices an authored variant chosen by
  // the scene's identity axes (place / counterpart role). This runs FIRST, before every
  // other token, so tokens *inside* a fragment ({name}, {target}, {cast:*}) are resolved
  // by the rest of this pipeline exactly as if they had been written inline.
  // A declared slot always resolves (bound variant, else the '*' default), so authored
  // prose can reference its own slots unguarded. An undeclared slot or a table missing
  // its default is an authoring error: strip the token, warn once per template — never
  // per render — and let the rest of the paragraph stand.
  if (/\{frag:/.test(result)) {
    const boundAxes: BoundFragmentAxes = {
      place: ctx.sublocationTypeId ?? null,
      counterpartRole: ctx.targetRole ?? null,
      setting: ctx.settingClass ?? null,
    };
    result = result.replace(/\{frag:([A-Za-z0-9_.-]+)\}/g, (_match, slot: string) => {
      // THR-1635 — the reserved coloration slot is resolved from the scene's place
      // facts, not from the template's own fragment tables (it declares none for it).
      if (slot === COLORATION_FRAGMENT_SLOT) return resolveColorationSlot(ctx);
      const binding = resolveFragment(
        ctx.contextFragments,
        slot,
        boundAxes,
        ctx.contextFragmentTemplateId,
      );
      return binding?.text ?? '';
    });
    // Residual strip: malformed {frag:*} tokens (e.g. spaces in the slot) never leak.
    result = result.replace(/\{frag:[^}]*\}/g, '');
  }

  // THR-1857 — `{name} work{s}`: a name subject always takes the "s", whatever the
  // bearer's pronouns. Bound before the name tokens resolve, while the subject is still
  // visible; the pronoun `{s}` pass below handles the rest.
  result = bindNameSubjectVerbs(result);

  // Simple replacements
  result = result.replace(/{name}/g, ctx.agentName);
  // THR-933 — `{actor}` is an alias of `{name}`, not a second concept. The
  // background/event path in orchestrator.ts substitutes it directly
  // (`.replace(/{actor}/g, actor.name)`) and the content corpus adopted it as the
  // dominant convention (~1.3k uses in encounter-content.ts alone), but this
  // enricher — the attended stage's path — never learned the token, so an attended
  // render leaked it raw beside a correctly-resolved `{they}`. Same semantics as
  // the orchestrator: the actor's name. `{Actor}` is the sentence-initial form.
  result = result.replace(/{actor}/g, ctx.agentName);
  result = result.replace(/{Actor}/g, capitalize(ctx.agentName));
  // THR-1516 — `{sphere_flavor}`: the social-scene corpus's approach × sphere line.
  // Same class as `{actor}` and the word pools: `SPHERE_COLORING` was authored with a
  // resolver and zero callers, so the token reached the player raw. Resolved here,
  // on the one path that renders step prose, from the two context halves gathered
  // above. Missing either half (a non-social template, an actor with no sphere) is
  // the module's documented fail-soft: strip the token — and the sentence-ending
  // period the corpus writes after it, so ". ." never appears — and warn once per
  // template, never per render (the `{frag:*}` shape).
  if (SPHERE_FLAVOR_TOKEN.test(result)) {
    const phrase = ctx.socialApproach
      ? getSphereFlavorPhrase(ctx.socialApproach, ctx.actorSphere)
      : undefined;
    if (phrase !== undefined) {
      result = result.replace(SPHERE_FLAVOR_TOKEN_G, phrase);
    } else {
      warnSphereFlavorOnce(ctx);
      result = result.replace(SPHERE_FLAVOR_STRIP_G, '');
    }
  }
  result = result.replace(/{location}/g, ctx.currentLocationName);
  result = result.replace(/{culture}/g, ctx.cultureName);
  result = result.replace(/{they}/g, ctx.pronouns.they);
  result = result.replace(/{them}/g, ctx.pronouns.them);
  result = result.replace(/{their}/g, ctx.pronouns.their);
  // THR-1036 — the encounter corpus uses `{themselves}`, which the dead
  // `resolveEncounterNarrative` knew and this enricher did not, so it leaked raw.
  // Reflexive of `them`; the they/them default makes "themselves" the right form.
  result = result.replace(/{themselves}/g, ctx.pronouns.themselves ?? 'themselves');
  result = result.replace(/{s}/g, ctx.pronouns.s);
  // THR-1945 — `{es}` ("watch{es}", "go{es}") is `{s}` for a sibilant stem. The corpus
  // authors it and the foreshadowing path resolves it, but this enricher never did, so
  // it reached the player raw. Same derivation as the copula below.
  result = result.replace(/{es}/g, ctx.pronouns.s === '' ? '' : 'es');
  // THR-1810 — the copula after the subject pronoun. `{is}` and `{are}` are one token
  // spelled two ways (ambitionProse authors `{is}`, the rite prose `{are}`); both read
  // "is" for he/she and "are" for they. Derived from `s` so every caller's pronoun
  // shape works unchanged: the empty suffix is the plural arm.
  const copula = ctx.pronouns.s === '' ? 'are' : 'is';
  result = result.replace(/{is}/g, copula);
  result = result.replace(/{are}/g, copula);
  result = result.replace(/{They}/g, capitalize(ctx.pronouns.they));
  result = result.replace(/{Them}/g, capitalize(ctx.pronouns.them));
  result = result.replace(/{Their}/g, capitalize(ctx.pronouns.their));

  // Artifact references
  result = result.replace(/{artifact:weapon}/g,
    ctx.notableArtifacts.find(a => a.reach === 'iron')?.name ?? 'their weapon');
  result = result.replace(/{artifact:any}/g,
    ctx.notableArtifacts[0]?.name ?? 'a treasured possession');

  // Ally references
  result = result.replace(/{ally:strongest}/g,
    ctx.strongAllies[0]?.name ?? 'a trusted companion');
  result = result.replace(/{rival:strongest}/g,
    ctx.rivals[0]?.name ?? 'a bitter enemy');

  // Faction
  result = substituteFactionName(result,
    ctx.factionName ?? ctx.factionRank?.factionName ?? 'their people');
  result = substituteFactionName(result, ctx.rivalFactionName ?? 'their rivals', 'rival_faction');

  // Scene target (THR-694) — the entity the encounter is *with*. Every token carries a
  // fallback so absence reads as absence ("the other party") and no raw token leaks.
  // Colon-form tokens are resolved (and residually stripped) before the bare `{target}`,
  // which has no colon and is never matched by the colon patterns.
  const tgt = ctx.target;
  const tgtP = tgt?.pronouns;
  result = result.replace(/\{target:faction\}/g, tgt?.factionName ?? 'their people');
  result = result.replace(/\{target:They\}/g, capitalize(tgtP?.they ?? 'they'));
  result = result.replace(/\{target:Them\}/g, capitalize(tgtP?.them ?? 'them'));
  result = result.replace(/\{target:Their\}/g, capitalize(tgtP?.their ?? 'their'));
  result = result.replace(/\{target:they\}/g, tgtP?.they ?? 'they');
  result = result.replace(/\{target:them\}/g, tgtP?.them ?? 'them');
  result = result.replace(/\{target:their\}/g, tgtP?.their ?? 'their');
  result = result.replace(/\{target:s\}/g, tgtP?.s ?? '');
  // THR-1493 — `{target:place}` is "the place this scene is about", and it is the only
  // token that is true on both of an encounter's two arrival paths. On the organic draw
  // the target *is* the place the scene stands in, so it equals `{location}`. On a
  // `templateId` seed with `inheritContext`, `resolveSeedInheritance` carries the source
  // action's `targetId` through to the spawned action, so the target is the place the
  // parent beat was about — which `{location}` cannot name, because that reads the
  // agent's *current* position and a seed fires wherever the agent has drifted to.
  // The fallback is `currentLocationName` rather than the bare-`{target}` "the other
  // party": a place token must degrade to a place. That covers both ways the target can
  // fail to be one — a dead inherited target (which falls back to self-target, and
  // `resolveSceneTargetContext` returns undefined for self) and an agent-kind target.
  result = result.replace(
    /\{target:place\}/g,
    tgt?.kind === 'location' ? tgt.name : ctx.currentLocationName,
  );
  // THR-1545 — `{target:family}` is a monster target's family card line ("a beast of claw
  // and hunger"). Any other target has none, and the token strips: a sentence using it
  // must read cleanly without it.
  result = result.replace(/\{target:family\}/g, tgt?.family ?? '');
  // Residual strip: unknown {target:*} tokens never leak (matches only the colon form).
  result = result.replace(/\{target:[^}]+\}/g, '');
  result = result.replace(/\{target\}/g, tgt?.name ?? 'the other party');

  // Scene cast (THR-696) — `{cast:<key>}` names a support-bundle member. A declared key
  // always resolves (bound name, else the spec's authored name), so authored prose can
  // reference its own cast unguarded. An *undeclared* key is an authoring error, not a
  // runtime state: strip the token and warn in dev only.
  // A *missing block* is a caller that did not thread a bundle (every non-encounter path)
  // — strip silently, same as `{intel:*}` without a view. Only a key missing from a block
  // that exists is the authoring error worth warning about.
  result = result.replace(/\{cast:([A-Za-z0-9_.-]+)\}/g, (_match, key: string, offset: number, whole: string) => {
    const member = ctx.cast?.[key];
    // Some people are only ever called by their trade ("the Sage"), which has to open a sentence as "The Sage".
    if (member) {
      return SENTENCE_START.test(whole.slice(0, offset)) ? member.name.charAt(0).toUpperCase() + member.name.slice(1) : member.name;
    }
    if (ctx.cast && import.meta.env?.DEV) {
      console.warn(`[enrichProse] {cast:${key}} — no such key in this encounter's support bundle.`);
    }
    return '';
  });
  // Residual strip: malformed {cast:*} tokens (e.g. spaces in the key) never leak.
  result = result.replace(/\{cast:[^}]*\}/g, '');

  // Bound subject group (THR-522) — the specific culture/faction an Ascendant introduction
  // beat surfaces. Resolves to the Director-bound name when present, else a neutral fallback
  // so unbound/fail-soft offers never leak a raw token.
  result = result.replace(/{group}/g,
    ctx.boundGroupName ?? 'a people you have not yet named');

  // Title
  // 2026-12-06 — a title is an epithet ("Renowned"), not a name. After an
  // article it stands as written ("the Renowned"); bare, it used to print as
  // a name ("what kind of agent Renowned was"), so a bare token now reads
  // "{name} the {title}". With no title the name stands alone, without the
  // article that was written for the title.
  result = result.replace(/(\b(?:[Tt]he|[Aa]n?) )?\{title\}/g, (_match, article: string | undefined) => {
    const title = ctx.titles[0];
    if (!title) return ctx.agentName;
    if (article) return `${article}${title}`;
    return /^the\b/i.test(title) ? `${ctx.agentName} ${title}` : `${ctx.agentName} the ${title}`;
  });

  // Omen vocabulary (THR-19) — resolve silently to empty string when no omen active
  result = result.replace(/{omen_adj}/g, ctx.omenAdj ?? '');
  result = result.replace(/{omen_verb}/g, ctx.omenVerb ?? '');
  result = result.replace(/{omen_noun}/g, ctx.omenNoun ?? '');
  result = result.replace(/{omen_atmosphere}/g, ctx.omenAtmosphere ?? '');

  // Doom identity vocabulary (THR-21) — resolve silently to empty string when no matrix loaded
  // Economic mood (THR-725) — boom/bust coloration. Absent inside the neutral band, so the
  // tokens strip and the sentence stands as authored.
  result = result.replace(/{econ_adj}/g, ctx.econAdj ?? '');
  result = result.replace(/{econ_noun}/g, ctx.econNoun ?? '');
  result = result.replace(/{econ_atmosphere}/g, ctx.econAtmosphere ?? '');

  // The place's past (THR-1656). Ages are words already (`pastSpanLabel`). `{ruin.fall}`
  // strips rather than falls back: a fall is claimed only where the engine holds one, so
  // prose that names it guards the sentence with `{?has_ruin_fall}`.
  result = result.replace(/{place.founded_ago}/g, ctx.placePast?.foundedAgo ?? 'long');
  result = result.replace(/{place.founder}/g, ctx.placePast?.founder ?? 'its first settlers');
  result = result.replace(/{ruin.empire}/g, ctx.placePast?.ruinEmpire ?? 'a people long gone');
  result = result.replace(/{ruin.fall}/g, ctx.placePast?.ruinFall ?? '');

  // The actor's trade (THR-1982). Falls back to a plain noun so a sentence built on it
  // still reads; prose that must not claim a trade guards with `{?has_trade}`.
  result = result.replace(/{trade}/g, ctx.trade ?? TRADE_TOKEN_FALLBACK_WORD);

  result = result.replace(/{doom_verb}/g, ctx.doomVerb ?? '');
  result = result.replace(/{doom_adj}/g, ctx.doomAdj ?? '');
  result = result.replace(/{doom_atmosphere}/g, ctx.doomAtmosphere ?? '');

  // Intelligence placeholders (THR-113) — silent fallback to '' when no view.
  // Only emit `intelligence_referenced` when a placeholder for that category
  // was actually present in the source — otherwise every enrichProse call on
  // a template with zero {intel:*} tokens would log a false consumption.
  if (ctx.intelligence) {
    const referenced = new Set<string>();
    for (const category of INTEL_CATEGORIES) {
      const record = ctx.intelligence.byCategory[category];
      const detailRe = new RegExp(`\\{intel:${category}\\.detail\\}`, 'g');
      const reliabilityRe = new RegExp(`\\{intel:${category}\\.reliability\\}`, 'g');
      const labelRe = new RegExp(`\\{intel:${category}\\}`, 'g');
      const acquiredTicksAgoRe = new RegExp(`\\{intel:${category}\\.acquiredTicksAgo\\}`, 'g');
      const acquiredDaysAgoRe = new RegExp(`\\{intel:${category}\\.acquiredDaysAgo\\}`, 'g');
      const hadPlaceholder =
        detailRe.test(result) || reliabilityRe.test(result) || labelRe.test(result) ||
        acquiredTicksAgoRe.test(result) || acquiredDaysAgoRe.test(result);
      const label = record?.label ?? '';
      const detail = record?.detail ?? '';
      const reliability = record ? reliabilityDescriptor(record.reliability) : '';
      result = result.replace(new RegExp(`\\{intel:${category}\\.detail\\}`, 'g'), detail);
      result = result.replace(new RegExp(`\\{intel:${category}\\.reliability\\}`, 'g'), reliability);
      result = result.replace(new RegExp(`\\{intel:${category}\\}`, 'g'), label);
      // Age placeholders (THR-385). Silent strip when record absent.
      const ticksAgo = record ? Math.max(0, (ctx.tick ?? 0) - record.acquiredTick) : 0;
      const daysAgo = Math.floor(ticksAgo / TICKS_PER_DAY);
      result = result.replace(
        new RegExp(`\\{intel:${category}\\.acquiredTicksAgo\\}`, 'g'),
        record ? String(ticksAgo) : '',
      );
      result = result.replace(
        new RegExp(`\\{intel:${category}\\.acquiredDaysAgo\\}`, 'g'),
        record ? String(daysAgo) : '',
      );
      if (hadPlaceholder && record && !referenced.has(record.recordId)) {
        emitIntelligenceReferenced(
          ctx.tick ?? 0,
          ctx.agentId,
          record.recordId,
          'prose_enrichment',
          { intelCategory: category },
        );
        referenced.add(record.recordId);
      }
    }
  }
  // Residual strip: any unknown / malformed {intel:*} tokens (including
  // {intel:typo} or calls without an intelligence view) never leak to players.
  result = result.replace(/\{intel:[^}]+\}/g, '');

  // Causal predecessor placeholders (THR-116) — {cause:label}, {cause:ticksAgo}.
  if (ctx.cause) {
    result = result.replace(/\{cause:label\}/g, ctx.cause.label);
    result = result.replace(/\{cause:ticksAgo\}/g, String(ctx.cause.ticksAgo));
  }
  // Residual strip: {cause:*} tokens when no cause context — never leak raw tokens.
  result = result.replace(/\{cause:[^}]+\}/g, '');

  // Word-pool placeholders (THR-1036) — {adj}, {verb}/{verb}s, {noun}, {action}.
  // 153 of the 168 encounter templates are authored with these; a resolver for them
  // existed but was never called by anything, and this enricher — the path that
  // actually renders encounter prose — had never learned the tokens, so they reached
  // the player raw (Law 43). Same class as THR-933's `{actor}`: the corpus adopted a
  // token the enricher did not know.
  //
  // Runs after fragments and cast so tokens spliced in by those resolvers are covered
  // too, and before conditionals so a *kept* block's word tokens resolve.
  //
  // The seed is the untouched source template plus the agent, so the words are stable
  // across re-renders of the same line for the same agent (NFP #3) and still differ
  // between agents sharing a template.
  result = resolveWordPoolTokens(
    result,
    hashWordSeed(template + ctx.agentId),
    ctx.encounterToneTier ?? DEFAULT_ENCOUNTER_TONE_TIER,
  );

  // Conditional blocks: {?has_X}...{/has_X} and {?no_X}...{/no_X}
  result = resolveConditionals(result, ctx);

  // Outcome band phrases (THR-460) — {outcome_phrase} and {q_flavor}.
  // Requires ctx.outcomeBand; silently strips when absent (fail-soft).
  if (ctx.outcomeBand) {
    result = resolveBandPhrase(result, '{outcome_phrase}', OUTCOME_BAND_PROSE, ctx, opts);
    result = resolveBandPhrase(result, '{q_flavor}', OUTCOME_BAND_Q_FLAVOR, ctx, opts);
  } else {
    result = result.replace(/\{outcome_phrase\}/g, '');
    result = result.replace(/\{q_flavor\}/g, '');
  }

  return result;
}

/**
 * Resolve conditional blocks in prose.
 */
function resolveConditionals(prose: string, ctx: NarrativeContext): string {
  let result = prose;

  const loyaltyHigh = ctx.boundFactionMember === true
    && (ctx.boundFactionStanding ?? 0) >= FACTION_LOYALTY_HIGH_STANDING;

  // Build condition map
  const conditions: Record<string, boolean> = {
    has_artifact: ctx.notableArtifacts.length > 0,
    no_artifact: ctx.notableArtifacts.length === 0,
    has_ally: ctx.strongAllies.length > 0,
    no_ally: ctx.strongAllies.length === 0,
    has_rival: ctx.rivals.length > 0,
    no_rival: ctx.rivals.length === 0,
    has_faction: ctx.factionRank != null,
    no_faction: ctx.factionRank == null,
    // THR-2096 — the actor belongs to the faction the scene bound.
    has_faction_membership: ctx.boundFactionMember === true,
    no_faction_membership: ctx.boundFactionMember !== true,
    // THR-2096 — authored in the `fa.*` set-pieces and never resolved, so the raw
    // markers reached the veil. Loyalty reads the member's standing with the bound
    // faction; the dominant-reach trio reads the actor's primary reach.
    loyalty_high: loyaltyHigh,
    loyalty_low: !loyaltyHigh,
    iron_dominant: ctx.primaryReach === 'iron',
    shadow_dominant: ctx.primaryReach === 'shadow',
    other_dominant: ctx.primaryReach !== 'iron' && ctx.primaryReach !== 'shadow',
    has_title: ctx.titles.length > 0,
    no_title: ctx.titles.length === 0,
    // Scene target (THR-694). A location-kind target is present (has_target true) but
    // carries no relation, so all three relation conditionals resolve false for it.
    has_target: ctx.target != null,
    no_target: ctx.target == null,
    target_is_ally: ctx.target?.relation === 'ally',
    target_is_rival: ctx.target?.relation === 'rival',
    target_is_stranger: ctx.target?.relation === 'stranger',
    // THR-1545: whether `{target:family}` has a line to say — so a sentence built on it
    // can drop out whole for a target that is not a monster.
    target_has_family: ctx.target?.family != null,
    // THR-1656: whether the scene place fell in a past war the engine holds.
    has_ruin_fall: ctx.placePast?.ruinFall != null,
    no_ruin_fall: ctx.placePast?.ruinFall == null,
    // THR-1982: whether `{trade}` names a real trade.
    has_trade: ctx.trade != null,
    no_trade: ctx.trade == null,
  };

  // Intelligence conditionals (THR-113) — {?knows_<category>} / {?no_<category>}.
  // When ctx.intelligence is absent, all knows_* evaluate false and no_* evaluate true.
  for (const category of INTEL_CATEGORIES) {
    const has = ctx.intelligence?.flags[category] === true;
    conditions[`knows_${category}`] = has;
    conditions[`no_${category}`] = !has;
  }

  // Scene-cast conditionals (THR-696) — {?has_cast:<key>} / {?no_cast:<key>}. Same
  // dynamic-key shape as the intel conditionals above: one map entry per declared key,
  // resolved by the shared block loop below. Keys the bundle does not declare fall
  // through to the residual pass, which treats them as absent.
  for (const key of Object.keys(ctx.cast ?? {})) {
    conditions[`has_cast:${key}`] = true;
    conditions[`no_cast:${key}`] = false;
  }

  // Resolve {?condition}...{/condition} blocks
  for (const [key, value] of Object.entries(conditions)) {
    const regex = new RegExp(`\\{\\?${escapeRegExp(key)}\\}([\\s\\S]*?)\\{/${escapeRegExp(key)}\\}`, 'g');
    result = result.replace(regex, value ? '$1' : '');
  }

  // Residual pass for cast keys the bundle does not declare: `has_cast` is false (drop
  // the block), `no_cast` is true (keep the body). Without this, an undeclared key would
  // leak its raw markers, since the loop above only knows declared keys.
  result = result.replace(/\{\?has_cast:([A-Za-z0-9_.-]+)\}[\s\S]*?\{\/has_cast:\1\}/g, '');
  result = result.replace(/\{\?no_cast:([A-Za-z0-9_.-]+)\}([\s\S]*?)\{\/no_cast:\1\}/g, '$2');

  return result;
}

/** Escape a string for literal use inside a RegExp. */
function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// ─── Helpers ───────────────────────────────────────────────────────

function getPronouns(gender: string): { they: string; them: string; their: string; s: string } {
  switch (gender.toLowerCase()) {
    case 'male':
    case 'm':
      return { they: 'he', them: 'him', their: 'his', s: 's' };
    case 'female':
    case 'f':
      return { they: 'she', them: 'her', their: 'her', s: 's' };
    default:
      return { they: 'they', them: 'them', their: 'their', s: '' };
  }
}

function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}
