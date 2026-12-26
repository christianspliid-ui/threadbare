/**
 * Reward Pool Assembly, Drawing, and Instantiation.
 *
 * Given a RewardPoolRecipe, queries the graph for matching attachment
 * candidates, applies tier curve weighting, and produces a weighted pool.
 * After drawing, instantiateReward clones the template node and creates
 * the appropriate edge (possesses or has_trait) for the recipient agent.
 *
 * Companion entries are registry-backed rather than graph nodes (THR-1096).
 * The recipient's `reward_tier_bonus` rule override slides the tier curve here,
 * at the single seeded draw path (THR-1241).
 *
 * **Tier first, then the item** (Game Design Laws 1–3, `Docs/game-design/laws.md`).
 * The draw rolls the rarity tier from the outcome's tier curve, and only then picks
 * an item inside that tier ({@link drawTierFirst}). The curve is therefore the rate
 * the player gets: adding, retiring or filtering items never moves it. Before this,
 * the curve was multiplied into every item's weight, so the tier with the most items
 * won — a success's Legendary was set at 5% and paid about 1.5% in live play.
 * A tier with nothing eligible falls one tier down, so the rarest tier's chance is
 * never inflated by an empty tier below it.
 *
 * Inside the rolled tier the draw picks the reward kind (possession, condition,
 * power…) by the recipe's own share among the kinds present there, and only then
 * the item (THR-1997). Before, the share was multiplied into every item's weight,
 * so the kind with the most items won: 25.8% of multi-kind prize draws landed off
 * the recipe's shares.
 *
 * The player's own mortals also carry a hidden Legendary deadline (`luck.ts`), so a
 * Legendary cannot stay away forever.
 */

import type { WorldGraph } from './graph';
import { readBonusOverride, type RuleOverrideContext } from './effects/ruleOverrideConsumers';
import { REWARD_TIER_BONUS_CAP } from '../data/effect-constants';
import {
  REWARD_EDGE_SOURCE,
  type ResolvedRewardRecipe,
  type RewardPoolRecipe,
  type AttachmentTier,
  type AttachmentCategory,
} from '../types/attachments';
import type { OutcomeType } from '../types/resolution';
import type { UnifiedActionOutcome } from '../types/unifiedAction';
import type { AttachmentEffect, ContentGrantEffect } from '../types/effects';
import type { ContentQuery, ContentQuerySite } from '../types/contentQuery';
import type { ContentObjectKindId } from '../data/content-objects';
import {
  resolveContentQueryDetailed,
  graphContentCatalogs,
  traceContentQuery,
  type ContentCatalogs,
} from './contentQuery';
import { contentQueryAdmitsBearer } from './contentQueryBearer';
import { mulberry32 } from '../lib/prng';
import { applyResourceDelta } from './effects/resourceDelta';
import { emitTrace } from './traceBuffer';
import { grantSpell, onItemAcquired } from './spellGrant';
import type { TraceEntry } from '../types/trace';
import { filterAgreementTemplates, type AgreementRewardTemplate } from '../data/agreement-reward-catalog';
import { filterCompanionTemplates, getCompanionTemplate } from '../data/companion-templates';
import { mintCompanion, isAtCompanionCap, isUniqueAlreadyInstanced } from './companions';
import { tryGeneratedReward } from './itemGenerator/rewardMinting';
import { isLegendaryDue, isLuckProtected, recordLegendaryWin } from './luck';

export interface PoolEntry {
  nodeId: string;
  weight: number;
  /**
   * The entry's rarity tier — what {@link drawTierFirst} groups by. Optional so a
   * hand-built pool (tests, the flat {@link drawFromPool}) stays valid; a missing
   * tier reads as 1, exactly as an undeclared tier did before.
   */
  tier?: number;
  /**
   * The reward kind the entry was drawn in for — the recipe's `categoryWeights` key
   * (THR-1997). {@link drawTierFirst} picks the kind inside the rolled tier before
   * the item. Optional: an entry without one is a kind of its own, so a hand-built
   * pool draws exactly as it did before.
   */
  category?: string;
  /** For agreement entries: the agreement template ID (nodeId will be the template ID). */
  isAgreement?: boolean;
  /** For companion entries: the companion template ID (THR-1096; registry-backed, not a graph node). */
  isCompanion?: boolean;
}

/**
 * Which node type (and subcategory) a reward category draws from, or `null` for
 * the categories that are not node-backed at all.
 *
 * Exported because the authoring-time gate (`validateRewardDrawPools`) has to
 * ask *exactly* this question against the seed catalogs. A recipe naming tags
 * that match nothing is a silently empty pool — the THR-844 rot class — and a
 * gate that reimplemented the mapping would drift from the runtime it guards,
 * which is the failure it exists to prevent (THR-1146).
 */
export function rewardCategoryNodeQuery(
  category: AttachmentCategory,
): { nodeType: 'artifact' | 'artifact_legendary' | 'trait'; subcategory?: string } | null {
  switch (category) {
    case 'possession':
    case 'spell':
      return { nodeType: 'artifact' };
    case 'condition':
    case 'blessing':
    case 'curse':
      return { nodeType: 'trait', subcategory: 'condition' };
    case 'bestowed_power':
      return { nodeType: 'trait', subcategory: 'bestowed' };
    // Holdings are NEVER drawn (THR-1297). A holding is earned by doing the
    // undertaking that takes or builds the place; it is not loot, and there is no
    // catalog of ownable towns to draw one from. The arm is explicit rather than
    // left to `default` so the *gate* understands the category — a recipe that
    // weights `holding` is an authoring error the liveness check can now name,
    // instead of a pool that silently comes up empty (the THR-844 rot class this
    // function exists to catch). `categoryWeights` stays holding-free.
    case 'holding':
      return null;
    // Agreements and companions are catalog/registry-backed, not graph nodes —
    // `assembleRewardPool` handles both before it ever reaches this mapping.
    default:
      return null;
  }
}

/**
 * Does a node-shaped candidate satisfy a recipe's tag filter?
 *
 * **Every** tag must be present, and tags carry their `#` in the library
 * (`'#weapon'`, not `'weapon'`) — the single most likely way for an author to
 * write a filter that matches nothing.
 *
 * THR-1487: the *runtime* no longer calls this — {@link getCandidateNodes} asks
 * `resolveContentQuery`, which applies the same ALL-of rule over a candidate's
 * effective tags. It stays exported and live because the shared-path test pins the two
 * against each other on every shipped recipe, which is the only thing standing between
 * "we moved the reward pool onto the resolver" and "we changed what the reward pool
 * draws". Deleting it would delete the proof.
 */
export function rewardCandidateMatchesTags(
  nodeTags: unknown,
  tagFilters?: readonly string[],
): boolean {
  if (!tagFilters || tagFilters.length === 0) return true;
  const tags = nodeTags as string[] | undefined;
  if (!tags) return false;
  return tagFilters.every(t => tags.includes(t));
}

/**
 * The {@link ContentQuery} a reward category and recipe name together (THR-1487) — the
 * projection that lets the reward pool ask the shared resolver instead of the graph.
 *
 * Null for exactly the categories {@link rewardCategoryNodeQuery} answers null for, and
 * for the same three reasons: `holding` is undrawable by design (THR-1297), and
 * `agreement` / `companion` are registry-backed and filtered *per bearer* — a companion
 * at the cap or a unique already in the world is not offered, which is a fact about the
 * recipient rather than about the content, and therefore not something a content query
 * can or should express. Those two keep their existing catalog filters in
 * {@link assembleRewardPool}.
 *
 * `classes` carries the discrimination `rewardCategoryNodeQuery`'s `subcategory` half
 * carried: a Condition is the `condition` class of the Condition kind, not its `scar`
 * sibling, and a bestowed power is the `bestowed` class of Power and not a learned
 * spell.
 *
 * `sphereTint` is deliberately **not** projected into `anyTags`. The plan sketched it
 * that way, but no live code reads `sphereTint` at draw time today — adding it here
 * would narrow pools that currently ignore it, changing what shipped encounters hand
 * out under the banner of a refactor. It becomes an `anyTags` term when a slice takes
 * the decision to make it mean something.
 */
export function toContentQuery(
  recipe: RewardPoolRecipe,
  category: AttachmentCategory,
): ContentQuery | null {
  const base = baseContentQuery(recipe, category);
  if (!base) return null;
  // THR-1520: the bearer-trait term rides the query so a trace and a describer can
  // show it, and stays invisible to the resolver, which never reads it.
  return recipe.requiresBearerTrait !== undefined
    ? { ...base, requiresBearerTrait: recipe.requiresBearerTrait }
    : base;
}

function baseContentQuery(
  recipe: RewardPoolRecipe,
  category: AttachmentCategory,
): ContentQuery | null {
  switch (category) {
    case 'possession':
    case 'spell':
      // Both have always read the whole `artifact` node type — `spell` included, which
      // is a legacy quirk (a learned spell is a `trait`), preserved because the Kill
      // criterion is identity and correcting it here would be a silent content change.
      return { kind: 'item_template', tags: recipe.tagFilters };
    case 'condition':
    case 'blessing':
    case 'curse':
      return { kind: 'condition_template', classes: ['condition'], tags: recipe.tagFilters };
    case 'bestowed_power':
      return { kind: 'power_template', classes: ['bestowed'], tags: recipe.tagFilters };
    default:
      return null;
  }
}

/**
 * Map category to candidates, through the shared resolver (THR-1487).
 *
 * Was a hand-rolled `getNodesByType` + subcategory + tag filter; is now one
 * `resolveContentQuery`. The order changed with it — the resolver is totally ordered by
 * id, where this used to inherit graph insertion order — and that is an improvement
 * rather than a side effect: insertion order depends on which subsystems seeded first,
 * so the *same* world could pool the same candidates in a different order after an
 * unrelated seeding change, and `drawFromPool` walks the pool cumulatively.
 */
function getCandidateNodes(
  graph: WorldGraph,
  category: AttachmentCategory,
  tagFilters?: string[],
  catalogs?: ContentCatalogs,
  /** Template ids the bearer already holds — the query's `exclude` list (THR-1520). */
  exclude?: readonly string[],
): { candidates: Array<{ id: string; tier: number }>; excludedIds: readonly string[] } {
  const base = toContentQuery({ categoryWeights: {}, tagFilters }, category);
  if (!base) return { candidates: [], excludedIds: [] };
  const query = exclude !== undefined && exclude.length > 0 ? { ...base, exclude } : base;

  const { hits, excludedIds } = resolveContentQueryDetailed(query, catalogs ?? graphContentCatalogs(graph));
  return {
    // Tier defaults to 1 exactly where it used to: a node with no declared tier is a
    // tier-1 candidate, so it still draws under every curve.
    candidates: hits.map(hit => ({ id: hit.id, tier: hit.tier ?? 1 })),
    excludedIds,
  };
}

/**
 * The template id an instance on a bearer came from (THR-1520).
 *
 * `instantiateReward` clones a template under
 * `${REWARD_INSTANTIATE_PREFIX}_${bearerId}_${tick}_${templateId}`; the prefix and
 * the bearer are known at the call site and the tick is digits, so the template id is
 * whatever follows — including any underscores of its own. An id that does not wear the
 * reward form is a definition held directly (a starter attachment's `has_trait` edge
 * points at the definition node; `assignTrait` does the same) and is already the
 * template id. Round-trip pinned by `rewardPool-dedup.test.ts`, so a change to the
 * instance form fails there rather than silently ending dedup.
 */
export function templateIdOfHeldInstance(instanceId: string, bearerId: string): string {
  const ownPrefix = `${REWARD_INSTANTIATE_PREFIX}_${bearerId}_`;
  if (!instanceId.startsWith(ownPrefix)) return instanceId;
  const rest = instanceId.slice(ownPrefix.length);
  const m = /^\d+_(.+)$/.exec(rest);
  return m ? m[1] : instanceId;
}

/**
 * Everything the bearer already holds, as the reward pool's `exclude` list (THR-1520):
 * the template id behind each `possesses` / `has_trait` target, **and the target itself**.
 * Sorted and de-duplicated. A mortal who carries template X is never dealt X again, the
 * way a companion at the cap is never offered.
 *
 * Both ids are needed because an instantiated prize is a clone with the template's
 * `type` and tags, and the world view (`graphContentCatalogs`) reads by type — so the
 * bearer's own instance is a candidate in its own right, and excluding the template
 * alone would still let the pool deal them a clone of their clone. (Instances held by
 * *other* bearers remain candidates on the world view; that is a pre-existing leak of
 * the carve, recorded on the THR-1520 closeout rather than widened into here.)
 *
 * Reads the two edge types the pool writes and nothing else; a bonded legendary
 * (`bonded_to`) is never in a pool, and an agreement is edge-shaped and keeps its own
 * catalog filter.
 */
export function heldTemplateIdsOf(graph: WorldGraph, bearerId: string): string[] {
  const out = new Set<string>();
  for (const edgeType of ['possesses', 'has_trait'] as const) {
    for (const edge of graph.getOutgoingEdges(bearerId, edgeType)) {
      out.add(edge.target);
      out.add(templateIdOfHeldInstance(edge.target, bearerId));
    }
  }
  return [...out].sort();
}

/** What {@link assembleRewardPoolDetailed} knows beyond the pool itself (THR-1520). */
export interface AssembledRewardPool {
  readonly pool: PoolEntry[];
  /** Candidates dedup removed — matched the recipe, already held by the bearer. */
  readonly excludedIds: readonly string[];
  /** The bearer's held template ids that formed the `exclude` list; empty with no bearer. */
  readonly heldTemplateIds: readonly string[];
  /** False when the recipe's `requiresBearerTrait` term is unmet (or unjudgeable) — the pool is then empty. */
  readonly bearerAdmitted: boolean;
}

/**
 * The harm marker on a reward template's tags (THR-2095). Same string as
 * `HARMFUL_CONDITION_TAG` in `effects/conditionProxyEvents.ts` — kept as a local copy
 * because that module's dispatch imports this one, so importing it back would cycle.
 * `rewardPool-harm.test.ts` pins the two equal.
 */
export const REWARD_HARM_TAG = '#negative';

/** THR-2095 — the boon marker; a bad-outcome draw of a `#positive` template is not harm. */
export const REWARD_POSITIVE_TAG = '#positive';

/** True when the template node is tagged harmful. Fail-soft: no node or no tags reads as harmless. */
export function isHarmfulRewardTemplate(graph: WorldGraph, templateId: string): boolean {
  const tags = graph.getNode(templateId)?.properties?.tags;
  return Array.isArray(tags) && tags.includes(REWARD_HARM_TAG);
}

/** The bad-outcome table a flipped draw uses — one shape for both draw routes. */
export function toBadOutcomeRecipe(resolved: ResolvedRewardRecipe): ResolvedRewardRecipe {
  // The harm table drops the recipe's bearer-trait term along with its tag filter: the
  // term says who may be dealt the *prize*, and a mortal who lacks it is not thereby
  // spared the wound (THR-1520).
  return {
    ...resolved,
    categoryWeights: BAD_OUTCOME_CATEGORY_WEIGHTS,
    tagFilters: undefined,
    requiresBearerTrait: undefined,
    admitsHarm: true,
  };
}

/**
 * Assemble a weighted pool. Each candidate's weight = categoryWeight × tierCurve[tier].
 * Agreement candidates come from the agreement catalog (edge-backed, not nodes).
 */
export function assembleRewardPoolDetailed(
  graph: WorldGraph,
  recipe: ResolvedRewardRecipe,
  /**
   * The agent who would receive the reward. Required for companion candidates —
   * the cap and unique filters are per-bearer, so without it companions are
   * simply not offered rather than offered wrongly (THR-1096) — and, since THR-1520,
   * for dedup against what they hold and for the `requiresBearerTrait` term.
   */
  bearerId?: string,
): AssembledRewardPool {
  const pool: PoolEntry[] = [];
  const heldTemplateIds = bearerId !== undefined ? heldTemplateIdsOf(graph, bearerId) : [];
  const excludedIds: string[] = [];

  // THR-1520: the recipe's bearer-trait term, judged here and never by the resolver.
  // Unmet — or unjudgeable, with no bearer — means nothing is offered from any category.
  const bearerAdmitted = contentQueryAdmitsBearer(graph, bearerId, { requiresBearerTrait: recipe.requiresBearerTrait });
  if (!bearerAdmitted) return { pool, excludedIds, heldTemplateIds, bearerAdmitted };
  // One view per assembly, so a multi-category recipe scans each kind once rather than
  // once per category. Nothing is scanned until a category asks for it, which is why
  // building this per draw costs no more than the per-category `getNodesByType` it
  // replaced (THR-1487).
  const catalogs = graphContentCatalogs(graph);

  for (const [category, categoryWeight] of Object.entries(recipe.categoryWeights)) {
    if (!categoryWeight || categoryWeight <= 0) continue;

    // Companion candidates come from the template registry, not the graph, and
    // are filtered per-bearer: nothing is offered at the cap, and a unique that
    // already exists in the world is never offered again.
    if (category === 'companion') {
      if (!bearerId) continue;
      if (isAtCompanionCap(graph, bearerId)) continue;
      for (const template of filterCompanionTemplates(recipe.tagFilters)) {
        if (template.unique && isUniqueAlreadyInstanced(graph, template.id)) continue;
        const tierWeight = recipe.tierCurve[template.tier as AttachmentTier] ?? 0;
        const weight = categoryWeight * tierWeight;
        if (weight > 0) {
          pool.push({ nodeId: template.id, weight, tier: template.tier, category, isCompanion: true });
        }
      }
      continue;
    }

    // Agreement candidates come from the catalog, not the graph
    if (category === 'agreement') {
      const templates = filterAgreementTemplates(recipe.tagFilters);
      for (const template of templates) {
        const tierWeight = recipe.tierCurve[template.tier as AttachmentTier] ?? 0;
        const weight = categoryWeight * tierWeight;
        if (weight > 0) {
          pool.push({ nodeId: template.id, weight, tier: template.tier, category, isAgreement: true });
        }
      }
      continue;
    }

    const { candidates, excludedIds: dropped } = getCandidateNodes(
      graph,
      category as AttachmentCategory,
      recipe.tagFilters,
      catalogs,
      heldTemplateIds,
    );
    for (const id of dropped) if (!excludedIds.includes(id)) excludedIds.push(id);

    for (const candidate of candidates) {
      // THR-2095 — a prize draw never deals a wound. Filtered here, in the pool, so
      // every recipe that weights `condition` on success is covered at once.
      if (!recipe.admitsHarm && isHarmfulRewardTemplate(graph, candidate.id)) continue;
      const tierWeight = recipe.tierCurve[candidate.tier as AttachmentTier] ?? 0;
      const weight = categoryWeight * tierWeight;
      if (weight > 0) {
        pool.push({ nodeId: candidate.id, weight, tier: candidate.tier, category });
      }
    }
  }

  return { pool, excludedIds, heldTemplateIds, bearerAdmitted };
}

/** The weighted pool alone — {@link assembleRewardPoolDetailed} without the dedup bookkeeping. */
export function assembleRewardPool(
  graph: WorldGraph,
  recipe: ResolvedRewardRecipe,
  bearerId?: string,
): PoolEntry[] {
  return assembleRewardPoolDetailed(graph, recipe, bearerId).pool;
}

/**
 * Draw from weighted pool using deterministic roll (0.0–1.0).
 *
 * A flat draw: every entry competes on its own weight. Right for an untiered
 * pool; **wrong for a reward pool**, where it lets the tier with the most items
 * win (Game Design Law 2). Reward draws go through {@link drawTierFirst}.
 */
export function drawFromPool(
  pool: PoolEntry[],
  roll: number,
): string | null {
  if (pool.length === 0) return null;

  const totalWeight = pool.reduce((sum, e) => sum + e.weight, 0);
  if (totalWeight <= 0) return null;

  const target = roll * totalWeight;
  let cumulative = 0;

  for (const entry of pool) {
    cumulative += entry.weight;
    if (target < cumulative) {
      return entry.nodeId;
    }
  }

  return pool[pool.length - 1].nodeId;
}

const REWARD_TIERS: readonly AttachmentTier[] = [1, 2, 3, 4];

/**
 * Master switch for the kind roll inside the rolled tier (THR-1997, Game Design
 * Law 2). On: the draw picks the reward kind by the recipe's share among the kinds
 * present at the tier, then the item. Off: the kinds compete item by item, so a kind
 * with more items wins — byte for byte the draw before THR-1997.
 */
export const REWARD_KIND_ROLL_ENABLED = true;

/** What {@link drawTierFirst} picked: the entry and the tier it was drawn from. */
export interface TierFirstPick {
  readonly nodeId: string;
  readonly tier: AttachmentTier;
}

function entryTier(entry: PoolEntry): AttachmentTier {
  const t = entry.tier;
  return (typeof t === 'number' && t >= 1 && t <= 4 ? Math.floor(t) : 1) as AttachmentTier;
}

/**
 * The tier-first draw (Game Design Laws 1–3). Rolls the rarity tier from the
 * curve, then picks an entry inside that tier by its weight.
 *
 * - **The curve is the rate.** Each tier's chance is its share of the curve's own
 *   total — never of the pool's — so how many items sit in a tier cannot move it.
 * - **One roll, no extra draw.** The tier band the roll lands in is re-scaled to
 *   `[0, 1)` and picks the entry. That position is uniform and independent of the
 *   tier, so the caller's stream spends exactly the one value it always did.
 * - **An empty tier falls one tier down**, and climbs only when nothing below it
 *   is eligible. The rarest tier is never fed by a gap beneath it (Law 3).
 * - **`forceTier`** (the Legendary deadline) is honoured only when that tier has an
 *   entry; otherwise the roll decides as usual.
 *
 * - **Then the kind, then the item** (THR-1997). Inside the tier the entries group
 *   by `category`; a kind weighs what one of its entries weighs (its recipe share
 *   times the tier's weight, the same for every entry of the kind), so the kinds
 *   compete on their shares, not on how many items each holds. The in-tier position
 *   is re-scaled once more to pick the item inside the kind — still the one roll.
 *   A kind with nothing at the rolled tier yields to the kinds that have one. An
 *   entry with no `category` is a kind of its own.
 *
 * Fail-soft (NFP #4): an empty pool returns null; a curve with no positive weight
 * falls back to the lowest tier present.
 */
export function drawTierFirst(
  pool: readonly PoolEntry[],
  tierCurve: Readonly<Record<AttachmentTier, number>>,
  roll: number,
  forceTier?: AttachmentTier,
  kindRoll: boolean = REWARD_KIND_ROLL_ENABLED,
): TierFirstPick | null {
  if (pool.length === 0) return null;

  const byTier = new Map<AttachmentTier, PoolEntry[]>();
  for (const entry of pool) {
    if (!(entry.weight > 0)) continue;
    const t = entryTier(entry);
    const list = byTier.get(t);
    if (list) list.push(entry); else byTier.set(t, [entry]);
  }
  if (byTier.size === 0) return null;

  const r = Math.min(Math.max(roll, 0), 1 - Number.EPSILON);
  let target: AttachmentTier;
  let position: number;

  if (forceTier !== undefined && byTier.has(forceTier)) {
    target = forceTier;
    position = r;
  } else {
    const total = REWARD_TIERS.reduce((sum, t) => sum + Math.max(0, tierCurve[t] ?? 0), 0);
    if (total <= 0) {
      target = REWARD_TIERS.find(t => byTier.has(t)) ?? 1;
      position = r;
    } else {
      const scaled = r * total;
      let lo = 0;
      target = 1;
      position = 0;
      let landed = false;
      for (const t of REWARD_TIERS) {
        const w = Math.max(0, tierCurve[t] ?? 0);
        if (w <= 0) continue;
        target = t;
        if (scaled < lo + w) {
          position = (scaled - lo) / w;
          landed = true;
          break;
        }
        lo += w;
      }
      // Float edge: the roll sat on the curve's very top — the last positive tier.
      if (!landed) position = 1 - Number.EPSILON;
    }
  }

  // Cascade: the rolled tier, then down, then (only if nothing below) up.
  let tier = target;
  if (!byTier.has(tier)) {
    const below = REWARD_TIERS.filter(t => t < target && byTier.has(t)).pop();
    const above = REWARD_TIERS.find(t => t > target && byTier.has(t));
    tier = (below ?? above) as AttachmentTier;
  }

  const tierEntries = byTier.get(tier)!;
  let entries: readonly PoolEntry[] = tierEntries;
  if (kindRoll) {
    const kinds = groupByKind(tierEntries);
    if (kinds.length > 1) {
      const kindTotal = kinds.reduce((sum, k) => sum + k.weight, 0);
      const scaled = position * kindTotal;
      let lo = 0;
      let chosen = kinds[kinds.length - 1];
      let landed = false;
      for (const k of kinds) {
        if (scaled < lo + k.weight) {
          chosen = k;
          position = (scaled - lo) / k.weight;
          landed = true;
          break;
        }
        lo += k.weight;
      }
      if (!landed) position = 1 - Number.EPSILON;
      entries = chosen.entries;
    }
  }
  return pickByWeight(entries, position, tier);
}

interface KindGroup {
  readonly weight: number;
  readonly entries: PoolEntry[];
}

/**
 * The tier's entries grouped by reward kind, in first-seen order (deterministic for a
 * deterministic pool). A kind's weight is the mean of its entries' weights — one entry's
 * share-times-tier weight, since the assembler gives every entry of a kind at a tier the
 * same weight. An untagged entry is its own group at its own weight.
 */
function groupByKind(entries: readonly PoolEntry[]): KindGroup[] {
  const groups: Array<{ entries: PoolEntry[] }> = [];
  const byKind = new Map<string, { entries: PoolEntry[] }>();
  for (const entry of entries) {
    if (entry.category === undefined) {
      groups.push({ entries: [entry] });
      continue;
    }
    const g = byKind.get(entry.category);
    if (g) g.entries.push(entry);
    else {
      const fresh = { entries: [entry] };
      byKind.set(entry.category, fresh);
      groups.push(fresh);
    }
  }
  return groups.map(g => ({
    entries: g.entries,
    weight: g.entries.reduce((sum, e) => sum + e.weight, 0) / g.entries.length,
  }));
}

/** The entry a `[0, 1)` position lands on, each entry spanning its share of the weight. */
function pickByWeight(entries: readonly PoolEntry[], position: number, tier: AttachmentTier): TierFirstPick {
  const total = entries.reduce((sum, e) => sum + e.weight, 0);
  const pick = position * total;
  let cumulative = 0;
  for (const entry of entries) {
    cumulative += entry.weight;
    if (pick < cumulative) return { nodeId: entry.nodeId, tier };
  }
  return { nodeId: entries[entries.length - 1].nodeId, tier };
}

// ─── Tier Curves by Resolution Outcome ─────────────────────────────────
//
// Each curve is the chance of each rarity tier on a prize draw for that outcome,
// and it sums to 1 (the draw normalises any curve by its own total, so a curve
// that does not sum to 1 still reads as shares — but an authored curve should
// say its percentages outright, Law 1).
//
// Re-tuned with the tier-first draw (2026-10-14) so live play pays what the old
// flat draw actually paid. Fitted on 5,356 live draws (seeds 42/99/7, 600 ticks,
// draw-weighted, cascade included): the new draw reproduces the old per-outcome
// tier mix within 0.3 points. Christian's call was to keep today's feel and make it
// stable, not to hand out the old curves' face values: at face value a success's
// Legendary would have gone from the 1.5% players got to about 3.4%. A curve value
// sits a little above the rate players see, because a scene with nothing eligible at
// a tier hands out the tier below (Law 3). Plan § Measurements has the table.

/** @range each 0–1; sums to 1 */
export const TIER_CURVE_CRITICAL_SUCCESS: Record<AttachmentTier, number> = { 1: 0.225, 2: 0.465, 3: 0.255, 4: 0.055 };
/** @range each 0–1; sums to 1 */
export const TIER_CURVE_SUCCESS: Record<AttachmentTier, number> = { 1: 0.55, 2: 0.35, 3: 0.08, 4: 0.02 };
/** @range each 0–1; sums to 1. No Legendary on a failure. */
export const TIER_CURVE_FAILURE: Record<AttachmentTier, number> = { 1: 0.77, 2: 0.185, 3: 0.045, 4: 0.0 };
/** @range each 0–1; sums to 1. No Legendary on a critical failure. */
export const TIER_CURVE_CRITICAL_FAILURE: Record<AttachmentTier, number> = { 1: 0.62, 2: 0.26, 3: 0.12, 4: 0.0 };

export const BAD_OUTCOME_CHANCE_CRIT_SUCCESS = 0.0;
export const BAD_OUTCOME_CHANCE_SUCCESS = 0.05;
export const BAD_OUTCOME_CHANCE_FAILURE = 0.65;
export const BAD_OUTCOME_CHANCE_CRIT_FAILURE = 0.85;

/** Bad outcome category weights — harmful attachments for failed draws */
export const BAD_OUTCOME_CATEGORY_WEIGHTS: Partial<Record<AttachmentCategory, number>> = {
  condition: 0.60,
  curse: 0.30,
  blessing: 0.10,
};

/** Reward node ID prefix */
export const REWARD_INSTANTIATE_PREFIX = 'reward';

/** Source tag for reward-created edges and cloned prizes — lives in `types/attachments.ts` since THR-1520; re-exported here for its callers. */
export { REWARD_EDGE_SOURCE };

/** Default ticks for condition duration when not specified on template */
export const REWARD_CONDITION_DEFAULT_TICKS = 15;
export const REWARD_SERVICE_MAX_DEPTH = 3;

/**
 * Map resolution outcome quality to tier curve and bad outcome chance.
 */
export function getTierCurveForOutcome(outcomeType: OutcomeType): {
  tierCurve: Record<AttachmentTier, number>;
  badOutcomeChance: number;
} {
  switch (outcomeType) {
    case 'critical_success':
      return { tierCurve: TIER_CURVE_CRITICAL_SUCCESS, badOutcomeChance: BAD_OUTCOME_CHANCE_CRIT_SUCCESS };
    case 'success':
      return { tierCurve: TIER_CURVE_SUCCESS, badOutcomeChance: BAD_OUTCOME_CHANCE_SUCCESS };
    case 'failure':
      return { tierCurve: TIER_CURVE_FAILURE, badOutcomeChance: BAD_OUTCOME_CHANCE_FAILURE };
    case 'critical_failure':
      return { tierCurve: TIER_CURVE_CRITICAL_FAILURE, badOutcomeChance: BAD_OUTCOME_CHANCE_CRIT_FAILURE };
  }
}

/**
 * Combine a template-level recipe with outcome-determined tier curve and bad outcome chance.
 */
export function resolveRewardRecipe(
  templateRecipe: RewardPoolRecipe,
  outcomeType: OutcomeType,
  tierBonus = 0,
): ResolvedRewardRecipe {
  const { tierCurve, badOutcomeChance } = getTierCurveForOutcome(outcomeType);
  // THR-2095 — only a win band's prize pool is kept free of harm. A failure-band
  // recipe (`failureMetadata`, often authored as `tagFilters: ['#wound']`) still
  // deals the harm its author wrote whether or not the flip fires.
  const admitsHarm = templateRecipe.admitsHarm === true || !REWARD_WIN_OUTCOMES.has(outcomeType);
  return {
    ...templateRecipe,
    tierCurve: shiftTierCurve(tierCurve, tierBonus),
    badOutcomeChance,
    ...(admitsHarm ? { admitsHarm: true } : {}),
  };
}

/** THR-2095 — the bands whose prize pool never holds a `#negative` template. */
export const REWARD_WIN_OUTCOMES: ReadonlySet<OutcomeType> = new Set<OutcomeType>(['success', 'critical_success']);

/**
 * Slide a tier curve's weight up (or down) the ladder by `bonus` bands (THR-1241).
 *
 * `reward_tier_bonus` is additive and the tiers are ordinal, so the honest
 * reading is "the same luck, aimed one rung higher" — the shape of the curve is
 * preserved and only where it sits moves. Weight pushed past the top band piles
 * onto the top band rather than vanishing, which is what keeps the curve summing
 * to what it summed to before (a curve that quietly lost mass would make a
 * blessed draw *less* likely to produce anything at all).
 *
 * Clamped to `REWARD_TIER_BONUS_CAP` so a stacked bonus cannot collapse every
 * draw into tier 4 and make the authored curves decorative.
 */
export function shiftTierCurve(
  curve: Record<AttachmentTier, number>,
  bonus: number,
): Record<AttachmentTier, number> {
  const shift = Math.round(
    Math.max(-REWARD_TIER_BONUS_CAP, Math.min(REWARD_TIER_BONUS_CAP, bonus)),
  );
  if (shift === 0) return curve;

  const tiers = Object.keys(curve).map(Number).sort((a, b) => a - b) as AttachmentTier[];
  const shifted = {} as Record<AttachmentTier, number>;
  for (const tier of tiers) shifted[tier] = 0;

  for (let i = 0; i < tiers.length; i++) {
    const destination = tiers[Math.min(tiers.length - 1, Math.max(0, i + shift))];
    shifted[destination] += curve[tiers[i]];
  }
  return shifted;
}

// ─── The single seeded draw path (THR-1146) ────────────────────────────

/**
 * Normalise any {@link OutcomeType} to one of the four bands the tier curves
 * are written for.
 *
 * `OutcomeType` carries a fifth member, `success_at_cost`, that
 * {@link getTierCurveForOutcome} has no arm for — it would return `undefined`
 * and the destructure in {@link resolveRewardRecipe} would throw, against
 * NFP #4. Both existing callers happen to map it away before they get here, so
 * the hole has never been reachable; closing it in the shared path means the
 * third caller cannot reopen it.
 */
function normaliseRewardOutcome(outcome: OutcomeType): OutcomeType {
  return outcome === 'success_at_cost' ? 'success' : outcome;
}

/**
 * Which tier curve an *action-level* outcome reads (THR-1146).
 *
 * The step route has {@link OutcomeType} already; an aftermath reaction has the
 * action's {@link UnifiedActionOutcome}, which additionally carries the two
 * contested bands. A contest won is a success and a contest lost is a failure —
 * the reward table has no third thing to say about them.
 */
export function mapActionOutcomeToRewardOutcome(
  outcome: UnifiedActionOutcome | undefined,
): OutcomeType {
  switch (outcome) {
    case 'critical_success': return 'critical_success';
    case 'critical_failure': return 'critical_failure';
    case 'failure':
    case 'contested_lost': return 'failure';
    case 'success':
    case 'success_at_cost':
    case 'contested_won': return 'success';
    // An aftermath always follows a resolved action, so this is unreachable in
    // practice; `success` keeps an unresolved one paying out rather than
    // throwing (NFP #4).
    default: return 'success';
  }
}

export interface SeededRewardDrawParams {
  readonly recipe: RewardPoolRecipe;
  /** The already-resolved outcome band. Sets the tier curve and bad-outcome chance. */
  readonly outcomeType: OutcomeType;
  readonly seed: number;
  readonly tick: number;
  /** Whose luck this is — part of the seed key. */
  readonly actorId: string;
  /** The encounter/action template — part of the seed key. */
  readonly templateId: string;
  /** Who receives the prize. Defaults to `actorId`. */
  readonly recipientId?: string;
  /**
   * THR-1241: rule-override context for the recipient's `reward_tier_bonus`.
   * Optional — omitted, the tier curve is the authored one.
   */
  readonly overrideCtx?: RuleOverrideContext;
  /**
   * Which route asked (THR-1487) — `reward_draw` for the aftermath effect,
   * `step_reward_pool` for the step route. Defaults to `reward_draw`, so a caller that
   * does not say is recorded as the older, better-known route rather than as unknown.
   */
  readonly site?: ContentQuerySite;
  /**
   * The player's ascendant (`state.ascendantId`). When the recipient is one of its
   * threaded mortals, the hidden Legendary deadline applies (`luck.ts`). Omitted, no
   * recipient is protected — the draw is the plain tier-first draw.
   */
  readonly playerAscendantId?: string;
}

export interface SeededRewardDraw {
  /** The draw flipped to the harmful table (failure bands mostly do). */
  readonly isBadOutcome: boolean;
  readonly poolSize: number;
  /** The draw roll, or null when the pool was empty and no draw happened. */
  readonly drawRoll: number | null;
  readonly drawnTemplateId: string | null;
  /** Null when the pool was empty or the template refused to instantiate. */
  readonly instantiation: InstantiateRewardResult | null;
  readonly tier: number | null;
  /** The authored pick's name — or, when {@link generated} is set, the generated item's name. */
  readonly templateName: string | null;
  /** Set when the generator stood in for the pool's pick (THR-1626). `drawnTemplateId` stays the authored pick. */
  readonly generated?: {
    readonly itemId: string;
    readonly coreId: string;
    readonly signatureId: string;
    readonly band: 2 | 3;
    readonly seedKey: string;
  };
}

/**
 * Resolve a {@link RewardPoolRecipe} into an actual prize: pick the tier curve
 * from the outcome, roll the bad-outcome flip, assemble the pool, draw, and
 * instantiate onto the recipient.
 *
 * **This is the one draw path.** THR-1146 added `reward_draw` as an aftermath
 * effect kind, and the obvious way to build it — copy the twenty lines out of
 * `resolveUnifiedReward` — would have produced two draws that agreed until the
 * day one of them was tuned. So the step route was moved onto this function in
 * the same change, and the identity the ticket asks for is a property of the
 * code rather than a claim a test has to keep re-checking: there is only one
 * implementation to be identical to.
 *
 * Callers own their own telemetry. The pool being empty is a *result*, not an
 * error — it comes back as `poolSize: 0` with nulls, and each caller records it
 * the way its surface wants (NFP #4).
 */
/**
 * One `content.query_*` per draw (THR-1487), not one per weighted category.
 *
 * A reward recipe unions up to three categories and the player receives one prize, so
 * three traces per draw would triple the ring's cost to say a thing the reader does not
 * ask — *"did this recipe find anything, and what did it hand over?"* is one question.
 * The recipe's categories are folded into the query's `kind` list, which is exactly what
 * `toContentQuery` projects them onto.
 *
 * The `aftermath_reward_draw` traces keep their own names and their own payloads: those
 * carry the instance and the roll, which a query resolution does not know.
 */
function traceRewardQuery(
  params: SeededRewardDrawParams,
  recipe: RewardPoolRecipe,
  candidateCount: number,
  pickedId: string | undefined,
  /** What dedup did (THR-1520): the exclude list the bearer's holdings formed, and how many candidates it removed. */
  dedup: { readonly heldTemplateIds: readonly string[]; readonly excludedCount: number },
): void {
  const kinds: ContentObjectKindId[] = [];
  for (const [category, weight] of Object.entries(recipe.categoryWeights)) {
    if (!weight || weight <= 0) continue;
    const query = toContentQuery(recipe, category as AttachmentCategory);
    if (!query) continue;
    const kind = query.kind as ContentObjectKindId;
    if (!kinds.includes(kind)) kinds.push(kind);
  }
  traceContentQuery({
    site: params.site ?? 'reward_draw',
    query: {
      kind: kinds,
      tags: recipe.tagFilters,
      ...(dedup.heldTemplateIds.length > 0 ? { exclude: dedup.heldTemplateIds } : {}),
      ...(recipe.requiresBearerTrait !== undefined ? { requiresBearerTrait: recipe.requiresBearerTrait } : {}),
    },
    excludedCount: dedup.excludedCount,
    // The weighted pool's size, not the resolved set's: the tier curve drops candidates
    // the band cannot reach, and what the reader wants to know is how much the draw had
    // left to choose from.
    candidateCount,
    tick: params.tick,
    pickedId,
    actorId: params.actorId,
    templateId: params.templateId,
  });
}

export function drawSeededReward(
  graph: WorldGraph,
  params: SeededRewardDrawParams,
): SeededRewardDraw {
  const { recipe, seed, tick, actorId, templateId } = params;
  const recipientId = params.recipientId ?? actorId;

  const rng = mulberry32(seed + tick * 41 + hashString(actorId) + hashString(templateId));

  // THR-1241: `reward_tier_bonus` owns this site — the single seeded draw path
  // every reward in the game runs through (THR-1146). It is read against the
  // *recipient*, not the actor: the bonus is "what the world gives you", and a
  // gift routed to someone else is their luck, not yours. Read before the rng
  // draws so the number of draws never depends on whether a bonus is present
  // (NFP #3 — same seed, same world).
  const tierBonus = params.overrideCtx !== undefined
    ? readBonusOverride(params.overrideCtx, recipientId, 'reward_tier_bonus', 'rewardPool.draw')
    : 0;
  const resolved = resolveRewardRecipe(
    recipe, normaliseRewardOutcome(params.outcomeType), tierBonus,
  );

  // Roll order is load-bearing: bad-outcome flip first, then the draw. Both
  // routes consume the same stream in the same order, so the same inputs give
  // the same prize.
  const badRoll = rng();
  const isBadOutcome = badRoll < resolved.badOutcomeChance;
  const effectiveRecipe = isBadOutcome ? toBadOutcomeRecipe(resolved) : resolved;

  // `recipientId` feeds the companion cap/unique filters (THR-1096); every other
  // category ignores it.
  const assembled = assembleRewardPoolDetailed(graph, effectiveRecipe, recipientId);
  const pool = assembled.pool;
  const dedup = { heldTemplateIds: assembled.heldTemplateIds, excludedCount: assembled.excludedIds.length };
  if (pool.length === 0) {
    traceRewardQuery(params, effectiveRecipe, pool.length, undefined, dedup);
    return {
      isBadOutcome, poolSize: 0, drawRoll: null,
      drawnTemplateId: null, instantiation: null, tier: null, templateName: null,
    };
  }

  const drawRoll = rng();
  // The hidden Legendary deadline (predetermination, Game Design Law 5): a prize
  // draw that can reach Legendary at all is a "win" for a protected recipient, and
  // the win that reaches its cycle's deadline is a Legendary whenever the pool
  // holds one. Pure reads here; the count moves after the pick.
  const countsAsWin = !isBadOutcome
    && (effectiveRecipe.tierCurve[4] ?? 0) > 0
    && isLuckProtected(graph, params.playerAscendantId, recipientId);
  const legendaryForced = countsAsWin
    && isLegendaryDue(graph, seed, params.playerAscendantId, recipientId)
    && pool.some(entry => entryTier(entry) === 4);
  const picked = drawTierFirst(pool, effectiveRecipe.tierCurve, drawRoll, legendaryForced ? 4 : undefined);
  const drawnTemplateId = picked?.nodeId ?? null;
  if (countsAsWin) {
    recordLegendaryWin(graph, seed, params.playerAscendantId, recipientId, picked?.tier ?? null, legendaryForced, tick);
  }
  traceRewardQuery(params, effectiveRecipe, pool.length, drawnTemplateId ?? undefined, dedup);
  if (!drawnTemplateId) {
    return {
      isBadOutcome, poolSize: pool.length, drawRoll,
      drawnTemplateId: null, instantiation: null, tier: null, templateName: null,
    };
  }

  // THR-1626: after the pick, on a prize draw only, the item generator may stand a
  // found thing in for an eligible authored item. It runs on its own hashed streams and
  // never touches `rng`, so the roll order above is unchanged.
  if (!isBadOutcome) {
    const gen = tryGeneratedReward({
      graph, seed, tick, recipientId, drawnTemplateId,
      requiredTags: effectiveRecipe.tagFilters ?? [],
      site: params.site ?? 'reward_draw',
    });
    if (gen.substituted) {
      return {
        isBadOutcome, poolSize: pool.length, drawRoll,
        drawnTemplateId, instantiation: gen.instantiation, tier: gen.band, templateName: gen.item.name,
        generated: { itemId: gen.instantiation.instanceId, coreId: gen.item.coreId, signatureId: gen.item.signatureId, band: gen.band, seedKey: gen.item.seedKey },
      };
    }
  }

  const instantiation = instantiateReward(graph, drawnTemplateId, recipientId, tick);

  // Companion templates live in the registry, not the graph, so the node lookup
  // misses them — read the registry for name and tier (THR-1096).
  const companionTemplate = getCompanionTemplate(drawnTemplateId);
  const templateNode = graph.getNode(drawnTemplateId);
  const tier = companionTemplate?.tier ?? (templateNode?.properties?.tier as number) ?? 1;
  const templateName = companionTemplate?.profession ?? templateNode?.name ?? null;

  return {
    isBadOutcome, poolSize: pool.length, drawRoll,
    drawnTemplateId, instantiation, tier, templateName,
  };
}

// ─── Reward Instantiation ──────────────────────────────────────────────

export interface InstantiateRewardResult {
  instanceId: string;
  edgeId: string;
  /** 'possession' | 'condition' | 'bestowed' | 'service' | 'companion' | 'spell' — determines edge type/runtime handling */
  category: 'possession' | 'condition' | 'bestowed' | 'service' | 'companion' | 'spell';
  /** Human-readable reward name for timeline/debug surfaces */
  displayName: string;
  /**
   * THR-1672 — the spell a teaching book taught its new holder on the way in, for the
   * reward line's "and learned <spell>". Absent when nothing was taught.
   */
  taughtSpellName?: string;
}

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = ((hash << 5) - hash + input.charCodeAt(i)) | 0;
  }
  return hash;
}

function selectGrantedTemplateId(
  effect: ContentGrantEffect,
  recipientAgentId: string,
  tick: number,
  sourceTemplateId: string,
): string | null {
  if (effect.templateIds.length === 0) return null;
  if (effect.selection !== 'random') return effect.templateIds[0];

  const rng = mulberry32(
    tick * 131 + hashString(recipientAgentId) + hashString(sourceTemplateId),
  );
  const index = Math.floor(rng() * effect.templateIds.length);
  return effect.templateIds[index] ?? effect.templateIds[0] ?? null;
}

function applyServiceReward(
  graph: WorldGraph,
  templateNodeId: string,
  recipientAgentId: string,
  tick: number,
  effects: AttachmentEffect[],
  depth: number,
): InstantiateRewardResult | null {
  let grantedResult: InstantiateRewardResult | null = null;

  for (const effect of effects) {
    if (effect.type !== 'content_grant') continue;

    const grantedTemplateId = selectGrantedTemplateId(effect, recipientAgentId, tick, templateNodeId);
    if (!grantedTemplateId || grantedTemplateId === templateNodeId) continue;

    const granted = instantiateRewardInternal(graph, grantedTemplateId, recipientAgentId, tick, depth + 1);
    if (!granted) continue;
    grantedResult = granted;
    break;
  }

  if (!grantedResult) return null;
  return {
    instanceId: grantedResult.instanceId,
    edgeId: grantedResult.edgeId,
    category: 'service',
    displayName: grantedResult.displayName,
  };
}

/**
 * Clone a template node and create the appropriate edge to the recipient agent.
 * Returns null if template or agent node is missing.
 *
 * Edge types:
 * - artifact → `possesses` edge with modifiers/grants/tags
 * - trait (subcategory: 'condition') → `has_trait` edge with ticksRemaining
 * - trait (subcategory: 'bestowed') → `has_trait` edge, permanent (no expiry)
 */
/** THR-2258 — the clone property naming its reward template node. */
export const REWARD_TEMPLATE_ID_PROPERTY = 'rewardTemplateId';

/**
 * THR-2258 — what an Aftermath row about a granted reward should link to.
 *
 * An item is held, so it links its own instance as an `artifact`. A trait-shaped
 * grant (condition, blessing, bestowed power, spell) is an `attachment`, and links
 * the template it was cloned from: the clone is removed when a condition runs out,
 * and a link to it would then open "no longer in the world". A companion keeps its
 * own kind. Fail-soft: an id with no node keeps the `artifact` route it always had.
 */
export function rewardLinkTarget(
  graph: WorldGraph,
  instanceId: string,
): { readonly visualKind: 'artifact' | 'attachment' | 'companion'; readonly entityId: string } {
  const node = graph.getNode(instanceId);
  if (!node) return { visualKind: 'artifact', entityId: instanceId };
  if (node.type === 'companion') return { visualKind: 'companion', entityId: instanceId };
  if (node.type === 'trait') {
    const templateId = node.properties[REWARD_TEMPLATE_ID_PROPERTY];
    const target = typeof templateId === 'string' && graph.getNode(templateId) ? templateId : instanceId;
    return { visualKind: 'attachment', entityId: target };
  }
  return { visualKind: 'artifact', entityId: instanceId };
}

export function instantiateReward(
  graph: WorldGraph,
  templateNodeId: string,
  recipientAgentId: string,
  tick: number,
): InstantiateRewardResult | null {
  return instantiateRewardInternal(graph, templateNodeId, recipientAgentId, tick, 0);
}

function instantiateRewardInternal(
  graph: WorldGraph,
  templateNodeId: string,
  recipientAgentId: string,
  tick: number,
  depth: number,
): InstantiateRewardResult | null {
  if (depth > REWARD_SERVICE_MAX_DEPTH) return null;

  // Companion templates are registry-backed, not graph nodes — check the
  // registry before the node lookup, which would otherwise return null (THR-1096).
  if (getCompanionTemplate(templateNodeId)) {
    const prng = mulberry32(
      tick * 149 + hashString(recipientAgentId) + hashString(templateNodeId),
    );
    const minted = mintCompanion(graph, templateNodeId, recipientAgentId, tick, prng, {
      source: REWARD_EDGE_SOURCE,
      respectCap: true,
    });
    if (!minted) return null;
    return {
      instanceId: minted.companionId,
      edgeId: minted.edgeId,
      category: 'companion',
      displayName: minted.name,
    };
  }

  const template = graph.getNode(templateNodeId);
  if (!template) return null;

  const agent = graph.getNode(recipientAgentId);
  if (!agent) return null;

  // THR-1672 — a spell is not cloned. A spell definition node is shared by every
  // bearer (THR-1395); before this, a spell template here fell into the condition
  // branch below and wrote an *expiring* `has_trait` to a per-bearer clone and no
  // `knows_spell` at all. It routes through the one grant seam instead.
  if (template.type === 'trait' && template.properties.subcategory === 'spell') {
    const granted = grantSpell(graph, recipientAgentId, templateNodeId, { source: 'learn_spell', tick });
    if (!granted.granted || !granted.definitionId || !granted.knowsEdgeId) return null;
    return { instanceId: granted.definitionId, edgeId: granted.knowsEdgeId, category: 'spell', displayName: granted.spellName ?? template.name };
  }

  if (
    (template.type === 'artifact' || template.type === 'artifact_legendary')
    && template.properties.rewardMode === 'service'
  ) {
    const serviceEffects = template.properties.effects as AttachmentEffect[] | undefined;
    if (!serviceEffects || serviceEffects.length === 0) return null;
    return applyServiceReward(
      graph,
      templateNodeId,
      recipientAgentId,
      tick,
      serviceEffects,
      depth,
    );
  }

  // The same reward can reach the same mortal twice in one tick (two scenes resolving
  // together); the second copy takes the next free id instead of throwing on a duplicate.
  const baseInstanceId = `${REWARD_INSTANTIATE_PREFIX}_${recipientAgentId}_${tick}_${templateNodeId}`;
  let instanceId = baseInstanceId;
  for (let copy = 2; graph.getNode(instanceId); copy += 1) instanceId = `${baseInstanceId}_${copy}`;

  // Clone node with new ID and reward metadata
  graph.addNode({
    id: instanceId,
    type: template.type,
    name: template.name,
    properties: {
      ...template.properties,
      source: REWARD_EDGE_SOURCE,
      acquiredTick: tick,
      // THR-2258 — the template this clone came from. A condition's clone is removed
      // when it expires; the Aftermath row links the template, which stays.
      [REWARD_TEMPLATE_ID_PROPERTY]: templateNodeId,
    },
  });

  const edgeId = `${instanceId}_edge`;
  const subcategory = template.properties.subcategory as string | undefined;

  let rewardResult: InstantiateRewardResult | null = null;

  if (template.type === 'artifact' || template.type === 'artifact_legendary') {
    // Possession → possesses edge
    const reachBonus = template.properties.reachBonus as Record<string, number> | undefined;
    graph.addEdge({
      id: edgeId,
      source: recipientAgentId,
      target: instanceId,
      type: 'possesses',
      properties: {
        modifiers: reachBonus ?? {},
        tags: (template.properties.tags as string[]) ?? [],
      },
    });
    rewardResult = { instanceId, edgeId, category: 'possession', displayName: template.name };
    // THR-1672 — a book that teaches teaches its new holder (acquisition channel 4).
    const taught = onItemAcquired(graph, recipientAgentId, instanceId, tick, 'reward');
    if (taught) rewardResult.taughtSpellName = taught.spellName;
  } else if (template.type === 'trait' && subcategory === 'bestowed') {
    // Bestowed power → has_trait edge, permanent
    const domainContributions = template.properties.domainContributions as Record<string, number> | undefined;
    graph.addEdge({
      id: edgeId,
      source: recipientAgentId,
      target: instanceId,
      type: 'has_trait',
      properties: {
        level: 1,
        acquiredTick: tick,
        ticksRemaining: null,
        source: REWARD_EDGE_SOURCE,
        visibility: template.properties.visibility ?? 'public',
        modifiers: domainContributions ?? {},
      },
    });
    rewardResult = { instanceId, edgeId, category: 'bestowed', displayName: template.name };
  } else if (template.type === 'trait') {
    // Condition (wound/blessing/curse/disease) → has_trait edge with expiry
    const domainContributions = template.properties.domainContributions as Record<string, number> | undefined;
    // THR-1484: the authored total is spelled `durationTicks` on a `has_trait`
    // edge — that is what `readEdgeDuration` (agentAttachments.ts) reads and what
    // edgeSchema.ts documents. This writer produced 13 of the 14 duration-bearing
    // condition edges in a seed-42 medium world at tick 60, all of them under the
    // unread name `totalTicks`, so the Duration row and progress bar were blank
    // for nearly every condition a player could open. `totalTicks` is the name the
    // *view prop* carries; the edge property is never spelled that way.
    const durationTicks = (template.properties.ticksRemaining as number | undefined) ?? REWARD_CONDITION_DEFAULT_TICKS;
    graph.addEdge({
      id: edgeId,
      source: recipientAgentId,
      target: instanceId,
      type: 'has_trait',
      properties: {
        level: 1,
        acquiredTick: tick,
        ticksRemaining: durationTicks,
        durationTicks,
        source: REWARD_EDGE_SOURCE,
        visibility: template.properties.visibility ?? 'public',
        modifiers: domainContributions ?? {},
      },
    });
    rewardResult = { instanceId, edgeId, category: 'condition', displayName: template.name };
  }

  if (!rewardResult) {
    // Unknown node type — skip
    return null;
  }

  // Apply any resource_delta effects immediately (TB-104 Phase 1B)
  const rewardEffects = (template.properties.effects ?? []) as AttachmentEffect[];
  for (const eff of rewardEffects) {
    if (eff.type !== 'resource_delta') continue;
    const agentNode = graph.getNode(recipientAgentId);
    if (!agentNode) break;
    const agentProps = agentNode.properties as Record<string, unknown>;
    const deltaResult = applyResourceDelta(eff, {
      essence: (agentProps.essence as number) ?? 0,
      quintessence: (agentProps.quintessence as number) ?? 0,
      quintessenceMax: (agentProps.quintessenceMax as number) ?? Infinity,
      doom: (agentProps.doom as number) ?? 0,
      doomThreshold: (agentProps.doomThreshold as number) ?? 100,
    }, recipientAgentId, 'reward');
    if (deltaResult.applied) {
      agentProps[eff.resource] = deltaResult.after;
      graph.updateNode(recipientAgentId, { properties: agentProps });
      emitTrace({
        category: 'effect_reaction',
        tick,
        agentId: recipientAgentId,
        event: 'resource_delta_applied',
        ...deltaResult.trace,
      } as unknown as TraceEntry);
    }
  }

  return rewardResult;
}

// ─── Agreement Reward Instantiation ───────────────────────────────

export interface InstantiateAgreementResult {
  edgeId: string;
  displayName: string;
}

/**
 * Create a `relates_to` edge with agreement properties from a template.
 * Agreements are edge-backed — no node is cloned.
 *
 * @param graph - World graph
 * @param recipientId - Agent who receives the agreement
 * @param counterpartyId - The other party (can be a location, faction, or agent)
 * @param template - Agreement template from the catalog
 * @param tick - Current game tick
 */
export function instantiateAgreementReward(
  graph: WorldGraph,
  recipientId: string,
  counterpartyId: string,
  template: AgreementRewardTemplate,
  tick: number,
): InstantiateAgreementResult | null {
  const recipient = graph.getNode(recipientId);
  if (!recipient) return null;

  const edgeId = `agreement_${recipientId}_${counterpartyId}_${tick}_${template.id}`;
  // A story's ending and the player's answer under it can grant the same favour on one tick: it is one favour.
  if (graph.getEdge(edgeId)) return { edgeId, displayName: template.name };

  graph.addEdge({
    id: edgeId,
    source: recipientId,
    target: counterpartyId,
    type: 'relates_to',
    properties: {
      agreement: true,
      agreementName: template.name,
      tier: template.tier,
      tags: template.tags,
      effects: template.effects,
      active: true,
      acquiredTick: tick,
      source: REWARD_EDGE_SOURCE,
      ticksRemaining: template.ticksRemaining,
      terms: template.terms,
      agreementType: template.agreementType,
    },
  });

  return { edgeId, displayName: template.name };
}
