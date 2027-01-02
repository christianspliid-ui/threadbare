/**
 * Generalized action targeting — filter UnifiedActionTemplates for any target node.
 *
 * getTargetActionSlots() is the core function. It accepts a TargetContext describing
 * any focused graph node and returns WheelSlot[] for the ActionDrawer.
 *
 * Filtering cascade (in order):
 *   1.  Node-type gate       — template.targetCategories includes target.nodeType
 *   2.  Subtype gate         — template.targetSubtypes includes target.subtype (if specified)
 *   3.  Trait gate           — all template.requiredTargetTraits present in target.traitIds
 *   3b. Node-property gate   — all template.requiredNodeProperties match target.properties
 *   3c. Reputation gate      — viewer's reputation with the target reaches template.requiredReputationWith
 *   4.  Sphere gate          — template.sphereAffinity is null OR in accessibleSpheres
 *   5.  Essence gate         — player can afford template.essenceCost
 *   6.  Range gate           — target in range from avatar (if positions available)
 *   7.  Revelation gate      — template.narrativeLayer revealed on target hex (if applicable)
 *   10. Held lock            — a non-stacking sustained verb the viewer already holds on
 *                              this target shows locked "Already held" (THR-1700)
 */

import { CAST_RANGE_HEXES, DEFAULT_CAST_RANGE, cardReachHexes, castRangeOf } from '../data/card-reach-content';
import { godAnchors, anchorReaches, earnedReachOf, type Anchor } from './anchors';
import type { TargetContext, TargetCategory } from '../types/targetContext';
import type { WheelSlot } from './wheel';
import type { UnifiedAction, UnifiedActionTemplate, HexRevelation } from '../types/unifiedAction';
import type { SphereName } from '../types/index';
import type { EssencePool } from '../types/influence';
import type { ReachDomain } from '../types/traits';
import { REACH_DOMAINS } from '../types/traits';
import type { HexPosition } from './delivery';
import { hexDistance } from './delivery';
import { hexKey } from '../lib/hexKey';
import type { WorldGraph } from './graph';
import { meetsReputationWithRequirement } from './reputation';
import { isActionRevealed } from './actionUnlock';
import { REACH_GATE_MIN_AFFINITY } from '../data/influence-content';
import { effectSourceFor } from '../data/actionEffectSource';
import { actionEffectsProse } from '../data/actionEffectsProse';
import { emitTrace } from './traceBuffer';
import { isActionStepBranch } from '../types/unifiedAction';
import { effectiveCastDifficulty, castForecastProbability } from './playerCastReadout';
import { classifyForecastTier } from './encounters/outcomeForecast';
import { ACTION_SCALE_WORDS, upkeepWord } from '../data/action-card-display';
import { tierScaledEssenceCost, tierScaledDifficulty } from './targetTierScaling';
import { castTargetBand, dominionScaledCost, dominionSphereFactor } from './dominion';
import { DOMINION_PLACE_ONLY_TEMPLATE_IDS } from '../data/dominion-content';
import { RIVAL_REBUKE_TEMPLATE_ID } from '../data/rival-rebuke-content';
import type { ControlEffect } from '../types/controlEffect';
import { findHeldNonStackingEffect, findPendingNonStackingCast, resolvePerTickCost } from './controlEffectSpawn';
import { upkeepSphere } from './upkeepSphere';

/**
 * The hardest step a template can present, with the reach it is rolled in
 * (THR-728; reach added THR-998).
 *
 * Player casts roll against this difficulty, so the focused card states the risk
 * before the cast rather than leaving it to be discovered in the receipt. Branch
 * steps are skipped: only branching encounters use them, and none is player-castable
 * — fail-soft, a template made entirely of branches simply reads as guaranteed.
 *
 * The reach matters because capability is per-reach and the floor cap is
 * `capability - MIN_PROBABILITY_BY_SCALE[scale]` — so how much of the authored price
 * survives depends on which reach the *hardest* step is rolled in, not on the
 * template's headline reach. Falls back to the template reach when no priced step
 * exists, which keeps the return total for a guaranteed casting.
 */
function hardestStep(
  template: UnifiedActionTemplate,
  targetProperties?: Readonly<Record<string, unknown>>,
): { difficulty: number; reach: ReachDomain } {
  let max = 0;
  let reach = template.reach;
  for (const step of template.steps) {
    if (isActionStepBranch(step)) continue;
    // THR-1073: a tier-scaled step's authored `difficulty` is only its tier-1
    // entry, so reading it raw would state a risk the roll will not use. Resolved
    // against the same table the resolver reads; a step without the marker
    // returns its authored difficulty unchanged.
    const difficulty = tierScaledDifficulty(step, targetProperties) ?? 0;
    if (Number.isFinite(difficulty) && difficulty > max) {
      max = difficulty;
      reach = step.reach ?? template.reach;
    }
  }
  return { difficulty: max, reach };
}

/**
 * The three difficulty-shaped fields a slot carries for the focused card (THR-998).
 *
 * `effectiveStepDifficulty` is omitted — not zeroed — when no capability map was
 * supplied, so the card can tell "the floor capped this away" (0) apart from "nobody
 * told me" (absent) and stay conservative in the second case.
 */
type CastReadoutFields = Pick<
  WheelSlot,
  'maxStepDifficulty' | 'effectiveStepDifficulty' | 'scale' | 'forecastTier' | 'scaleWord' | 'reach'
>;

function castDifficultyFields(
  template: UnifiedActionTemplate,
  capabilities: Partial<Record<ReachDomain, number>> | undefined,
  targetProperties?: Readonly<Record<string, unknown>>,
  sphereFactor?: number,
): CastReadoutFields {
  const { difficulty, reach } = hardestStep(template, targetProperties);
  const fields: CastReadoutFields = {
    maxStepDifficulty: difficulty,
    scale: template.scale ?? null,
    // The scale chip is a property of the template alone, so it is always
    // available — unlike the forecast, which needs the god's capability.
    scaleWord: ACTION_SCALE_WORDS[template.scale] ?? undefined,
    // THR-1002: the reach the odds actually leaned on, which is the hardest
    // step's — the same one `effectiveStepDifficulty` and `forecastTier` are
    // computed against below. The template's headline reach can differ, and a
    // mark disagreeing with the word beside it is two readings of one cast.
    reach,
  };
  if (capabilities) {
    fields.effectiveStepDifficulty = effectiveCastDifficulty(
      difficulty,
      capabilities[reach],
      template.scale,
      sphereFactor,
    );
    // THR-1002: the word the card prints, classified from the probability the
    // roll will use. Omitted above when no capability map was supplied, so the
    // card renders no odds zone rather than a tier nobody computed.
    fields.forecastTier = classifyForecastTier(
      castForecastProbability(difficulty, capabilities[reach], template.scale, sphereFactor),
    );
  }
  return fields;
}

// ─── Constants ──────────────────────────────────────────────────────────────

export const TARGET_ACTION_CONSTANTS = {
  /** Default target categories when template omits the field — backward compat */
  DEFAULT_TARGET_CATEGORIES: ['actor'] as readonly TargetCategory[],
  /** Maximum slots returned (prevents UI overflow) */
  MAX_SLOTS: 20,
  /** Slot ID prefix for non-intervention target actions */
  SLOT_ID_PREFIX: 'target_action_',
  /**
   * Locked reason on a non-stacking sustained card the viewer already holds on
   * this target (THR-1700). Words, not a number (Law 13).
   */
  ALREADY_HELD_REASON: 'Already held',
  /** THR-1672: a teaching card on a mortal who already knows all the god could teach. */
  NOTHING_TO_TEACH_REASON: 'They know everything you could teach',
  /** THR-2142: an observe card on a mortal whose every Reach the god already knows. */
  NOTHING_TO_REVEAL_REASON: 'You already see all it would show',
  /** Default angle step for laying out target_action slots */
  ANGLE_STEP_DEG: 36,
  /**
   * The default reach of a card from the god's presence, in hexes: 0, its own hex
   * (Christian, 2026-12-11 and 12). A card's own reach is `cardReachHexes`
   * (`card-reach-content.ts`); this is what an unlisted card gets.
   */
  PRESENCE_REACH_HEXES: CAST_RANGE_HEXES[DEFAULT_CAST_RANGE] ?? 0,
  /**
   * The presence gate also binds cards on people and places (through `standsAt`), not
   * only cards on bare land. A target the god holds a thread to is reached through the
   * thread, wherever it is. False restores the old rule: people and places anywhere.
   */
  PRESENCE_GATES_PEOPLE_AND_PLACES: true,
} as const;

// ─── Params ─────────────────────────────────────────────────────────────────

export interface TargetActionParams {
  /** The focused target */
  target: TargetContext;
  /** All available templates */
  templates: readonly UnifiedActionTemplate[];
  /** Player's essence pool */
  pool: EssencePool;
  /** Player's primary sphere */
  primarySphere: SphereName;
  /** Avatar position (for range gating) — omit to skip range gating */
  avatarPos?: HexPosition;
  /** The god's circle of influence in hexes now (`godsCircleRadius`); a `circle` card lands this far. Omit: the god's own hex. */
  circleRadius?: number;
  /** The god's rung (`currentRung`): it widens the place cards (`anchors.ts` `earnedReachOf`). Omit: none earned. */
  rung?: number;
  /** Player's accessible spheres (for sphere gating) */
  accessibleSpheres: readonly SphereName[];
  /** Per-hex layer revelation state. Key: hexKey(col,row). Omit to skip revelation gating. */
  hexRevelation?: Readonly<Record<string, HexRevelation>>;
  /**
   * Tier of any existing thread from the ascendant to this target (1 = normal, 2 = strong),
   * or null if no thread exists. Used to suppress bind_thread_* actions when already threaded.
   */
  existingThreadTier?: number | null;
  /** Explicitly unlocked action IDs for the current run/account. */
  unlockedActionIds?: readonly string[];
  /**
   * The ascendant's fixed reach affinities (THR-503). Drives the reach gate:
   * templates declaring `requiresReach` are hidden unless the ascendant's affinity
   * in that reach is ≥ REACH_GATE_MIN_AFFINITY. Omit to disable reach gating
   * (fail-open — contexts without an ascendant, e.g. tests, see all reach cards).
   */
  ascendantDomainAffinities?: Partial<Record<ReachDomain, number>>;
  /**
   * The ascendant's cast capability per reach (THR-998), from
   * `castCapabilityByReach(graph, ascendantId)`.
   *
   * Drives `effectiveStepDifficulty` — how much of a template's authored price
   * survives the per-scale probability floor and actually reaches the roll — which
   * is the only number the focused card may differentiate its risk line on.
   *
   * Omit to skip the computation (tests, and any surface with no ascendant in
   * scope). Fail-soft and deliberately conservative: a slot built without this
   * carries no `effectiveStepDifficulty`, and the card then names the template's
   * scale rather than asserting a risk it cannot substantiate. Never falls back to
   * the authored difficulty — that fallback is the defect THR-998 removed.
   */
  ascendantCastCapabilities?: Partial<Record<ReachDomain, number>>;
  /**
   * World graph and the agent whose standing the reputation gate reads (THR-1206).
   *
   * Both are required together and both are optional: a surface with no graph or no
   * viewer in scope (tests, the codex, any listing that is not "what can *this* agent
   * do here") skips gate 3c entirely rather than hiding every gated template. Same
   * fail-open contract as `ascendantDomainAffinities` above, and for the same reason
   * — a gate that silently empties a catalog is worse than one that does not run.
   */
  graph?: WorldGraph;
  /** Build twenty — the god's own avatar(s): never offered a thread-binding card. */
  selfAvatarIds?: readonly string[];
  /** The agent whose reputation with the target is checked. See {@link graph}. */
  viewerAgentId?: string;
  /**
   * Sustained effects in play (`GameState.controlEffects`) and whose holdings count
   * as the viewer's (THR-1700) — the ascendant, which is the `ownerId` a player cast
   * stamps on its effect. Together they drive the held lock: a non-stacking verb
   * (`NON_STACKING_CONTROL_TEMPLATE_IDS`) already held on this target is shown
   * locked "Already held", because re-casting it would charge the full price and
   * establish nothing. Stacking verbs (consecrate) stay castable on purpose — their
   * per-tick effects add up. Both optional: omit either to skip the lock (fail-open,
   * like the other viewer-scoped gates).
   */
  heldControlEffects?: readonly ControlEffect[];
  /** Owner whose effects {@link heldControlEffects} locks against. */
  controlOwnerId?: string;
  /**
   * The god whose Dominion prices the cards (THR-1748). Falls back to
   * `controlOwnerId`, which every production caller sets to the ascendant.
   */
  ascendantId?: string;
  /**
   * Actions in play (`GameState.unifiedActions`). An unresolved cast of the same
   * non-stacking verb by {@link controlOwnerId} on this target also locks "Already
   * held" — its essence is already paid and its effect is on the way, so a second
   * cast in the resolution window would be refused at spawn after charging full
   * price (THR-1700 review gate). Optional; omit to skip the in-flight half.
   */
  pendingActions?: readonly Pick<UnifiedAction, 'actorId' | 'templateId' | 'targetId' | 'resolved'>[];
  /**
   * THR-2209 — the places Rebuke can be played on now (`rebukablePlaceIds`): a rival
   * landed there, unabsorbed, inside the window. Fail-closed, unlike the viewer gates
   * above: with no set, Rebuke is never offered, because a Rebuke on a place no rival
   * pressed would charge its price and answer nothing.
   */
  rebukeTargets?: ReadonlySet<string>;
  /**
   * THR-1672 — the spell a teaching card (a template whose step teaches, `teach_spell`)
   * would teach this target now, from `pickDivineSpell` on the current state. The god
   * chooses the gift, so the god sees it: the card's line names the spell (and says
   * *dark* for a transgression). `null` locks the card — there is nothing to teach.
   * Omit to skip both (fail-open, like the other viewer-scoped inputs).
   */
  spellTeachingPreview?: SpellTeachingPreview | null;
  /**
   * THR-2142 — true when the god already knows every Reach the observe revelation can
   * show on this target (`observeHasNothingLeft`). Locks an observe card: a cast would
   * charge and reveal nothing. Omit to skip (fail-open).
   */
  observeNothingLeft?: boolean;
}

/** What a teaching card would teach its target (THR-1672). */
export type SpellTeachingPreview =
  | { readonly spellName: string; readonly dark: boolean }
  /** The card's gate refuses this target (no thread, too little awareness, switched off). */
  | { readonly lockedReason: string };

/** Whether a template's steps teach a spell (the `teach_spell` op). */
function teachesSpell(template: UnifiedActionTemplate): boolean {
  return template.steps.some(step => !isActionStepBranch(step) && (step.onSuccess ?? []).some(op => op.op === 'teach_spell'));
}

// ─── Filter result (for trace) ──────────────────────────────────────────────

interface FilterCounts {
  considered: number;
  byNodeType: number;
  bySubtype: number;
  byTraits: number;
  byNodeProperties: number;
  bySphere: number;
  byEssence: number;
  byRange: number;
  byRevelation: number;
  byUnlock: number;
  byReach: number;
  byReputation: number;
  byHeld: number;
}

// ─── Main function ───────────────────────────────────────────────────────────

/**
 * Generate WheelSlot[] for any target node.
 *
 * Returns an empty array (never throws) when no templates pass all filters.
 * Caps output at TARGET_ACTION_CONSTANTS.MAX_SLOTS.
 */
/**
 * The pool a player cast is priced from and charged from (THR-1977): the card's own
 * sphere, else the god's primary. One resolver for every player surface — the drawer
 * slot, the hand on the god rail, and the moment act — so a card the hand prices
 * "Energy · 10" is charged 10 from Energy, never from no pool at all. (The debug
 * bridge's cast lever is a dev lever that fires at list price and still charges only
 * a card's own sphere.)
 */
export function payingSphere(
  template: Pick<UnifiedActionTemplate, 'sphereAffinity'>,
  primarySphere: SphereName,
  /**
   * The god's pool now. Given, a card with no sphere of its own is paid from the
   * fullest pool (`UNSPHERED_CARDS_PAY_FROM_FULLEST`), ties to the primary.
   */
  pool?: Partial<Record<SphereName, number>>,
): SphereName {
  if (template.sphereAffinity) return template.sphereAffinity as SphereName;
  return UNSPHERED_CARDS_PAY_FROM_FULLEST && pool ? upkeepSphere(pool, primarySphere) : primarySphere;
}

/**
 * Dashboards 2026-12-10: 105 of the 208 priced god cards have no sphere of their own and
 * were all paid from the first sphere, the one pool every played age keeps near empty
 * (about 0.5 a tick in, scene cards and these casts out) while the other pools sat at
 * 5 to 20 unused. A card with no sphere of its own now takes any essence: the fullest pool.
 */
export const UNSPHERED_CARDS_PAY_FROM_FULLEST = true;

/**
 * The reach gate (THR-503) as one predicate (THR-1811): a card requiring a reach
 * outside the god's permanent two is hidden for the whole run. The drawer and the
 * world's offering (`godProgression.offerableCards`) both read this, so the offering
 * never offers a card the drawer would hide.
 *
 * Fail-open: no affinities supplied (tests, old fixtures) → visible; an unknown
 * `requiresReach` → warned and treated as ungated (NFP #4).
 */
export function isWithinGodReaches(
  template: Pick<UnifiedActionTemplate, 'id' | 'requiresReach'>,
  ascendantDomainAffinities: Partial<Record<ReachDomain, number>> | undefined,
): boolean {
  if (!template.requiresReach || !ascendantDomainAffinities) return true;
  const reachIsKnown = (REACH_DOMAINS as readonly string[]).includes(template.requiresReach);
  if (!reachIsKnown) {
    console.warn(`[targetActions] template ${template.id} declares unknown requiresReach "${template.requiresReach}" — ungating.`);
    return true;
  }
  const affinity = ascendantDomainAffinities[template.requiresReach] ?? 0;
  return affinity >= REACH_GATE_MIN_AFFINITY;
}

export function getTargetActionSlots(params: TargetActionParams): WheelSlot[] {
  const {
    target,
    templates,
    pool,
    primarySphere,
    avatarPos,
    accessibleSpheres,
    hexRevelation,
    existingThreadTier,
    unlockedActionIds,
    ascendantDomainAffinities,
    ascendantCastCapabilities,
    graph,
    viewerAgentId,
    heldControlEffects,
    controlOwnerId,
    pendingActions,
    rebukeTargets,
  } = params;

  const counts: FilterCounts = {
    considered: 0,
    byNodeType: 0,
    bySubtype: 0,
    byTraits: 0,
    byNodeProperties: 0,
    bySphere: 0,
    byEssence: 0,
    byRange: 0,
    byRevelation: 0,
    byUnlock: 0,
    byReach: 0,
    byReputation: 0,
    byHeld: 0,
  };

  const slots: WheelSlot[] = [];
  let anchors: Anchor[] | undefined;

  for (const template of templates) {
    if (slots.length >= TARGET_ACTION_CONSTANTS.MAX_SLOTS) break;

    counts.considered++;

    // 1. Node-type gate
    const categories = template.targetCategories?.length
      ? template.targetCategories
      : TARGET_ACTION_CONSTANTS.DEFAULT_TARGET_CATEGORIES;

    // Hex targets are built by buildHexTargetContext which always sets properties.terrain.
    // Location targets (specific locations) never set properties.terrain.
    const isHexTarget = target.nodeType === 'location' && !!target.properties.terrain;
    // THR-400 — faction targets are actor nodes with `actorType: 'faction'`,
    // surfaced via buildActorTargetContext. Templates declare `'faction'` in
    // `targetCategories` (with a structural cast — `TargetCategory` does not
    // yet enumerate `'faction'`). Accept when target.subtype === 'faction'.
    const isFactionTarget = target.nodeType === 'actor' && target.subtype === 'faction';
    const nodeTypeMatches = (categories as readonly string[]).includes(target.nodeType)
      || (target.nodeType === 'location' && (categories as readonly string[]).includes('sublocation') && target.subtype === 'sublocation')
      || (isHexTarget && (categories as readonly string[]).includes('hex'))
      || (isFactionTarget && (categories as readonly string[]).includes('faction'));

    // THR-1748: Claim and Shift Dominion hold a place, never a bare hex.
    if (!nodeTypeMatches || (isHexTarget && DOMINION_PLACE_ONLY_TEMPLATE_IDS.has(template.id))) {
      counts.byNodeType++;
      continue;
    }

    // 1a. Build twenty — the god's own avatar is not a mortal to bind. An agent player
    // armed Mortal Thread and was offered their own god, walking the world, as a target.
    if (template.id.startsWith('bind_thread') && params.selfAvatarIds?.includes(target.nodeId)) {
      counts.byNodeType++;
      continue;
    }

    // 1b. Rebuke gate (THR-2209): only on a place a rival just pressed.
    if (template.id === RIVAL_REBUKE_TEMPLATE_ID && !rebukeTargets?.has(target.nodeId)) {
      counts.byNodeType++;
      continue;
    }

    // 2. Subtype gate
    if (template.targetSubtypes && template.targetSubtypes.length > 0) {
      // THR-1911: a Place's own category sits beside its 'sublocation' subtype.
      const gateSubtype = target.subtype === 'sublocation' ? (target.sublocationCategory ?? null) : target.subtype;
      if (!gateSubtype || !(template.targetSubtypes as readonly string[]).includes(gateSubtype)) {
        counts.bySubtype++;
        continue;
      }
    }

    // 2b. Thread-dedup gate — hide bind_thread_* templates when a thread already exists.
    // An ascendant may only hold one thread to any given target. Once threaded,
    // bind_thread_* create actions are suppressed entirely (upgrade/downgrade is separate).
    if (template.id.startsWith('bind_thread_') && existingThreadTier != null) {
      continue;
    }

    // 3. Trait gate (AND logic — all required traits must be present)
    if (template.requiredTargetTraits && template.requiredTargetTraits.length > 0) {
      const allPresent = template.requiredTargetTraits.every(traitId =>
        target.traitIds.includes(traitId)
      );
      if (!allPresent) {
        counts.byTraits++;
        continue;
      }
    }

    // 3b. Node-property gate (AND logic — all required properties must match)
    if (template.requiredNodeProperties) {
      const entries = Object.entries(template.requiredNodeProperties);
      if (entries.length > 0) {
        const allMatch = entries.every(([key, val]) =>
          val === undefined ? target.properties[key] != null : target.properties[key] === val,
        );
        if (!allMatch) {
          counts.byNodeProperties++;
          continue;
        }
      }
    }

    // 3c. Reputation gate (THR-1206) — the viewer's standing WITH this target must
    //     reach the authored band. The sibling of the faction-rank gate in the
    //     encounter filter pipeline: rank asks about standing inside a group you
    //     belong to, this asks about standing with anyone or anywhere.
    //
    //     Fail-open when the caller supplied no graph/viewer (see TargetActionParams).
    if (template.requiredReputationWith && graph && viewerAgentId) {
      const clears = meetsReputationWithRequirement(
        graph, viewerAgentId, target.nodeId, template.requiredReputationWith.atLeast,
      );
      if (!clears) {
        counts.byReputation++;
        continue;
      }
    }

    // 7. Revelation gate — must come before sphere/essence/range so unrevealed
    //    templates are fully hidden (not shown as locked)
    //    Design: "Change, Control, and Destroy only appear if layer is revealed"
    //    Create and Read (Find) actions are exempt — they bypass the gate.
    if (template.narrativeLayer && !template.bypassRevelationGate) {
      const isGatedCrudType = template.crudType !== 'create' && template.crudType !== 'read';
      if (isGatedCrudType) {
        if (hexRevelation && target.position) {
          const key = hexKey(target.position.col, target.position.row);
          const revelation = hexRevelation[key];
          const layerRevealed = revelation?.[template.narrativeLayer] ?? false;
          if (!layerRevealed) {
            counts.byRevelation++;
            continue;
          }
        } else if (!hexRevelation) {
          // Fail-soft: missing hexRevelation map → treat all layers as unrevealed
          // This means non-Create layer-gated templates are hidden until revelation is initialized
          counts.byRevelation++;
          continue;
        }
        // If target has no position, skip revelation gating (non-hex targets)
      }
    }

    // 8. Unlock gate — hide non-starter, non-unlocked templates.
    if (!isActionRevealed(template, unlockedActionIds)) {
      counts.byUnlock++;
      continue;
    }

    // 9. Reach gate (THR-503) — permanent two-domain membership filter.
    //    Every ascendant holds a fixed primary + secondary reach for the whole
    //    run, so a card requiring a reach outside that set is hidden entirely
    //    (like the unlock gate), never surfaced as aspiration. Skipped when no
    //    affinities are supplied (e.g. tests) → fail-open for visibility.
    //    THR-1811: one predicate, read here and by the world's offering.
    if (!isWithinGodReaches(template, ascendantDomainAffinities)) {
      counts.byReach++;
      continue;
    }

    // 4. Sphere gate
    if (template.sphereAffinity) {
      const sphereAllowed = (accessibleSpheres as readonly string[]).includes(template.sphereAffinity);
      if (!sphereAllowed) {
        counts.bySphere++;
        // Still show as locked slot rather than hiding entirely
      }
    }

    // 5. Essence gate
    // THR-1073: templates marked `essenceCostContext: 'target_tier_scaled'` price
    // themselves from the focused target's attachment tier. Resolved here as well
    // as at the charge (`preparePlayerCast`) so the card never advertises a price
    // the pool will not be charged — a card reading 4 while the cast takes 14
    // would be a worse defect than the flat price it replaces. Every other
    // template gets its authored `essenceCost` back unchanged.
    // THR-1748: then the target's Dominion band — the same pieces
    // `dominionScaledEssenceCost` uses at the charge, so preview equals charge.
    // Par for every band while DOMINION_PRICES_LIVE is false (§ Decided 13).
    const dominionAscendantId = params.ascendantId ?? controlOwnerId;
    const dominionBand = castTargetBand(graph, dominionAscendantId, target.nodeId);
    const parEssenceCost = tierScaledEssenceCost(template, target.properties);
    const essenceCost = dominionScaledCost(parEssenceCost, dominionBand);
    const sphere = payingSphere(template, primarySphere, pool as Partial<Record<SphereName, number>>);
    const currentEssence = (pool as Record<string, number>)[sphere] ?? 0;
    const canAffordEssence = essenceCost === 0 || currentEssence >= essenceCost;

    // 6. Range gate (only if positions provided)
    let rangeStatus: WheelSlot['rangeStatus'] = 'unlimited';
    let hexDist: number | null = null;

    // A thread carries the god's hand: a threaded target is never out of reach.
    const presenceBinds = TARGET_ACTION_CONSTANTS.PRESENCE_GATES_PEOPLE_AND_PLACES && existingThreadTier == null;
    // The card's own reach: null = anywhere (`card-reach-content.ts`).
    const cardReach = cardReachHexes(template.id, params.circleRadius);
    const targetPos = target.position ?? (presenceBinds ? target.standsAt ?? null : null);
    if (avatarPos && targetPos) {
      hexDist = hexDistance(avatarPos, targetPos);
      rangeStatus = cardReach === null ? 'unlimited' : hexDist <= cardReach ? 'in_range' : 'out_of_range';
      // Anchors (2026-12-22): a touch card also lands at a place the god holds and
      // where a mortal on its thread stands. Cards with a range of their own do not.
      if (rangeStatus === 'out_of_range' && castRangeOf(template.id) === DEFAULT_CAST_RANGE) {
        anchors ??= graph ? godAnchors(graph, params.ascendantId ?? controlOwnerId ?? '') : [];
        if (anchorReaches(anchors, targetPos)) rangeStatus = 'in_range';
      } else if (rangeStatus === 'out_of_range' && graph && castRangeOf(template.id) === 'circle') {
        // The place cards land further once the god has earned it (2027-01-02).
        const godId = params.ascendantId ?? controlOwnerId ?? '';
        anchors ??= godAnchors(graph, godId);
        if (earnedReachOf({ graph, ascendantId: godId, templateId: template.id, targetId: target.nodeId, hex: targetPos, rung: params.rung ?? 0, anchors })) rangeStatus = 'in_range';
      }
    } else {
      rangeStatus = 'unlimited';
    }

    // Determine availability
    let available = canAffordEssence && rangeStatus !== 'out_of_range';
    let lockedReason: string | null = null;

    // 10. Held lock (THR-1700) — checked first: when the verb is already held,
    //     "Already held" is the true reason, whatever the pool says. (The card
    //     face still leads with range when out of range — actionBlockedReason.)
    const held = controlOwnerId && template.durationMode === 'sustained'
      ? (findHeldNonStackingEffect(heldControlEffects, template.id, controlOwnerId, target.nodeId)
        ?? findPendingNonStackingCast(pendingActions, template.id, controlOwnerId, target.nodeId))
      : undefined;

    if (held) {
      counts.byHeld++;
      available = false;
      lockedReason = TARGET_ACTION_CONSTANTS.ALREADY_HELD_REASON;
    } else if (!canAffordEssence) {
      counts.byEssence++;
      available = false;
      lockedReason = `Not enough ${sphere} essence`;
    } else if (rangeStatus === 'out_of_range') {
      counts.byRange++;
      available = false;
      lockedReason = hexDist !== null ? `Out of range (${hexDist} hexes)` : 'Out of range';
    }

    // 11. Nothing to teach (THR-1672) — a teaching card whose pool is empty on this
    //     target is shown locked, with the reason in words (Law 13).
    const teaching = params.spellTeachingPreview !== undefined && teachesSpell(template);
    const preview = params.spellTeachingPreview;
    if (teaching && available && (preview === null || (preview && 'lockedReason' in preview))) {
      available = false;
      lockedReason = preview && 'lockedReason' in preview ? preview.lockedReason : TARGET_ACTION_CONSTANTS.NOTHING_TO_TEACH_REASON;
    }
    // 12. Nothing to reveal (THR-2142) — an observe card on a mortal whose every Reach
    //     the god already knows is shown locked, so it is never paid for nothing.
    if (available && params.observeNothingLeft && template.revelationAction === 'observe') {
      available = false;
      lockedReason = TARGET_ACTION_CONSTANTS.NOTHING_TO_REVEAL_REASON;
    }
    const teachingLine = teaching && preview && 'spellName' in preview
      ? `Will teach ${preview.spellName}${preview.dark ? ' — dark magic' : ''}.`
      : undefined;

    const slotId = `${TARGET_ACTION_CONSTANTS.SLOT_ID_PREFIX}${template.id}`;
    const angleDeg = (slots.length * TARGET_ACTION_CONSTANTS.ANGLE_STEP_DEG) % 360;

    // Build per-tick cost label for sustained actions (TB-044)
    let perTickCostLabel: string | undefined;
    // The dearest single-sphere per-tick cost, which is what the upkeep band reads
    // (THR-1002). A working charging two spheres is banded by the heavier of them:
    // the band answers "how costly is holding this open", and the worst channel is
    // what decides that.
    let maxPerTickCost = 0;
    let maxPerTickSphere: string | undefined;
    if (template.durationMode === 'sustained' && template.controlSpec) {
      const parts: string[] = [];
      // THR-1748: the upkeep the effect will actually charge — Claim's comes from the
      // god's primary sphere (`perTickCostFromPrimary`), not its authored fallback.
      const upkeep = resolvePerTickCost(template.controlSpec, graph, dominionAscendantId ?? '');
      for (const [sphere, cost] of Object.entries(upkeep)) {
        if (cost && cost > 0) {
          parts.push(`${cost} ${sphere}`);
          if (cost > maxPerTickCost) {
            maxPerTickCost = cost;
            maxPerTickSphere = sphere;
          }
        }
      }
      if (parts.length > 0) perTickCostLabel = `${parts.join(' + ')}/tick`;
    }

    slots.push({
      id: slotId,
      label: template.name,
      type: 'target_action',
      angleDeg,
      available,
      lockedReason,
      essenceCost,
      dominionBand,
      // THR-1750: the Foreign price, so the card can show "cheaper here" against it.
      // Only for a priced card aimed at a world object — a free card has no chip.
      ...(parEssenceCost > 0 && target.nodeId ? { dominionParCost: parEssenceCost } : {}),
      // THR-1977: the pool the price was judged against is the pool the cast is
      // charged from. A card with no `sphereAffinity` used to carry `null` here, and
      // `commitPlayerCast` charges nothing for a null sphere — Observe and Agent
      // Thread were priced "Energy · 5 / 10" and cast for free.
      sphere,
      interventionType: null,
      rangeStatus,
      hexDistance: hexDist,
      // THR-2170: the reach the range gate used, so the blocked reason can name it.
      ...(rangeStatus === 'unlimited' || cardReach === null ? {} : { rangeLimitHexes: cardReach }),
      description: template.narrativeTemplates.initiation,
      durationMode: template.durationMode,
      perTickCostLabel,
      // THR-1002: the band the card prints. `perTickCostLabel` keeps the numeral
      // for the designer view, which is the only place it is allowed (Law 13).
      upkeepWord: upkeepWord(maxPerTickCost),
      ...(maxPerTickSphere ? { upkeepSphere: maxPerTickSphere } : {}),
      // THR-1002: carried, not re-derived. The card links its name to the codex
      // entry, which is keyed on the bare template id — and the verb chip reads
      // the declared CRUD type rather than the third dot-segment of the slot id.
      templateId: template.id,
      crudType: template.crudType,
      spellName: template.spellName,
      technicalDescription: template.description,
      technicalEffect: template.technicalEffect,
      effectsLine: teachingLine ?? actionEffectsProse(template),
      effectSource: effectSourceFor(template),
      narrativeLayer: template.narrativeLayer as WheelSlot['narrativeLayer'],
      rarityTier: template.rarityTier,
      ...castDifficultyFields(template, ascendantCastCapabilities, target.properties, dominionSphereFactor(dominionBand, 'player')),
    });
  }

  // THR-1700: a held lock also emits, so "why is this card locked?" has a trace.
  if (counts.byUnlock > 0 || counts.byReach > 0 || counts.byHeld > 0) {
    emitTrace({
      category: 'target_action_filter',
      summary: 'action.gate.unlock_filter',
      tick: 0,
      targetNodeId: target.nodeId,
      targetNodeType: target.nodeType,
      targetSubtype: target.subtype ?? null,
      templatesConsidered: counts.considered,
      filteredByNodeType: counts.byNodeType,
      filteredBySubtype: counts.bySubtype,
      filteredByTraits: counts.byTraits,
      filteredBySphere: counts.bySphere,
      filteredByEssence: counts.byEssence,
      filteredByRange: counts.byRange,
      filteredByReach: counts.byReach,
      lockedByHeld: counts.byHeld,
      slotsGenerated: slots.length,
    });
  }

  return slots;
}

/**
 * Map a target_action slot ID back to its template ID.
 * Returns undefined if the slot ID is not a target_action slot.
 */
export function templateIdFromSlotId(slotId: string): string | undefined {
  if (!slotId.startsWith(TARGET_ACTION_CONSTANTS.SLOT_ID_PREFIX)) return undefined;
  return slotId.slice(TARGET_ACTION_CONSTANTS.SLOT_ID_PREFIX.length);
}
