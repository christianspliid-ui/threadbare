/**
 * Nudge Model — hand resolution, forecast contribution, and band riders.
 * THR-773 (WS0 engine substrate).
 *
 * A nudge shifts the odds; it never picks the outcome. Everything here is pure:
 * given a step, a hand of committed ids, and the acting agent's traits, the same
 * inputs produce the same modifiers and the same band mapping, every time.
 *
 * **Zero PRNG draws.** Riders remap an already-resolved `StepOutcome`; they take
 * nothing from any rng stream, so the same seed plus the same nudges yields the
 * same d100 and every downstream stream consumer is untouched.
 *
 * Plan: `Docs/plans/2026-07-26-nudge-model-ws0-engine-substrate.md`
 */

import type { WorldGraph } from '../graph';
import type {
  ActionStep,
  NudgeRider,
  StepCarryoverFactorLine,
  StepNudge,
  StepOutcome,
  TraitVariant,
  UnifiedAction,
  UnifiedActionTemplate,
} from '../../types/unifiedAction';
import type { EncounterSupportBinding } from '../../types/encounter';
import type { SphereName } from '../../types/index';
import type { ForecastModifier } from './outcomeForecast';
import { cardOddsShift } from '../godsHandWeight';
import { cardAnswerLine } from '../../data/card-answer-content';
import { isDealtNudgeId } from './dealtNudgeId';
import type { ReachDomain } from '../../types/traits';
import {
  NUDGE_RIDER_PRIORITY,
  DIFFICULTY_WORD_BANDS,
  SPHERE_DISCOUNT,
  SPHERE_DISCOUNT_MIN_COST,
  CARD_BAND_FALLBACK,
  CARD_LINES_ENABLED,
  MAX_CARD_LINES_PER_STEP,
} from '../../data/nudge-constants';

/** Source prefix for a nudge's named forecast modifier. */
export const NUDGE_MODIFIER_SOURCE_PREFIX = 'nudge:';
/** Source prefix for a trait variant's named forecast modifier. */
export const TRAIT_MODIFIER_SOURCE_PREFIX = 'trait:';
/** Source prefix for a carryover line's named forecast modifier (THR-892). */
export const CARRYOVER_MODIFIER_SOURCE_PREFIX = 'carryover:';
/**
 * Source prefix for a modifier attributed to a cast member rather than to the
 * card that produced it — The Stumble (THR-1179).
 *
 * The delta is identical either way. What the prefix buys is that the test panel
 * can name *who faltered*, which is the only thing separating "the opposition
 * lost their footing" from "your hand steadied", and therefore the only thing
 * making The Stumble a distinct card rather than a re-skinned Boost.
 */
export const CAST_MODIFIER_SOURCE_PREFIX = 'cast:';

/** `$cast:<key>` sentinel prefix, accepted alongside a bare key on `opposes`. */
const OPPOSES_CAST_SENTINEL_PREFIX = '$cast:';

/**
 * The node id a card's {@link StepNudge.opposes} names, or undefined when the
 * scene bound no such cast member.
 *
 * Fail-soft by design (NFP #4): an unbound key returns undefined and the caller
 * falls back to card attribution. A Stumble authored against a cast member the
 * scene did not cast still moves the odds it charged the player for — it simply
 * cannot say whose fault it was.
 */
export function resolveOpposedCastNodeId(
  opposes: string | undefined,
  supportBindings: readonly EncounterSupportBinding[] | undefined,
): string | undefined {
  if (!opposes || !supportBindings || supportBindings.length === 0) return undefined;
  const key = opposes.startsWith(OPPOSES_CAST_SENTINEL_PREFIX)
    ? opposes.slice(OPPOSES_CAST_SENTINEL_PREFIX.length)
    : opposes;
  const binding = supportBindings.find((b) => b.key === key);
  return binding?.kind === 'actor' ? binding.nodeId : undefined;
}

/** Why a nudge card is not playable right now. */
export type NudgeBlockedCode =
  | 'essence_unavailable'
  | 'sphere_locked'
  | 'unlock_missing'
  | 'trait_missing'
  /** The odds are at their ceiling and the card's only work is raising them (2026-12-27). */
  | 'odds_at_ceiling'
  /** The step's slots are full (`STEP_PLAY_LIMIT`, 2026-12-29). */
  | 'play_limit'
  /**
   * THR-2147 — a card whose only work is ending a condition the mortal does not
   * carry (The Balm on an unhurt mortal). Paying for it changes nothing, so the
   * stage withholds it like a card the god cannot play.
   */
  | 'no_target';

/** Sentinel a nudge grant uses to name the acting mortal. */
const ACTOR_SENTINEL = '$actor';

/**
 * THR-2147 — does this card have nothing to act on?
 *
 * True only for a card whose whole purchase is `remove_condition` on the acting
 * mortal and none of those conditions is held: no other grant, no odds, no rider,
 * no cost channel or drift. A card that also moves the odds is still worth playing.
 *
 * Reads the same `has_trait` set the remover reads (`collectHeldTraitIds` →
 * `encounterAftermath`'s `remove_condition`), so the hand and the write cannot
 * disagree. Fail-soft: a removal aimed at anyone but the actor is unresolvable
 * here, so the card is never blocked on it.
 */
export function nudgeHasNoTarget(
  nudge: Pick<StepNudge, 'grants' | 'forecastDelta' | 'rider' | 'costs' | 'valueDrift'>,
  heldTraits: ReadonlySet<string>,
): boolean {
  const grants = nudge.grants;
  if (!grants || grants.length === 0) return false;
  if (nudge.forecastDelta > 0 || nudge.rider || nudge.costs || nudge.valueDrift) return false;
  for (const grant of grants) {
    if (grant.kind !== 'remove_condition') return false;
    const target = grant.targetAgentId ?? ACTOR_SENTINEL;
    if (target !== ACTOR_SENTINEL) return false;
    if (heldTraits.has(grant.conditionTraitId)) return false;
  }
  return true;
}

export interface NudgeHandEntry {
  readonly nudge: StepNudge;
  /** Present only on a dimmed card — absent means playable. */
  readonly blocked?: NudgeBlockedCode;
}

export interface NudgeHand {
  readonly playable: readonly NudgeHandEntry[];
  readonly dimmed: readonly NudgeHandEntry[];
  /** Card ids withheld entirely (a trait-only card the agent cannot hold). */
  readonly hidden: readonly string[];
}

export interface NudgeHandContext {
  /** Essence available for the paying sphere (or the pooled total when ungated). */
  readonly availableEssence: (sphere: SphereName | undefined) => number;
  /** Spheres the ascendant can currently draw on. */
  readonly accessibleSpheres: readonly SphereName[];
  /**
   * THR-2201 — the god's own (bought) spheres, which alone earn the
   * {@link SPHERE_DISCOUNT} (rulebook §7, Law 37). Distinct from
   * `accessibleSpheres`, which is the `sphere_locked` gate: holding a little
   * essence in a sphere keeps its cards in hand but no longer makes them cheap.
   * Absent ⇒ `accessibleSpheres` (every pre-THR-2201 caller, NFP #6).
   */
  readonly discountSpheres?: readonly SphereName[];
  /** THR-2201 — authored-cost multiplier for step cards. Absent ⇒ 1. */
  readonly costScale?: number;
  /** Template ids the ascendant has unlocked (THR-613 milestone grants). */
  readonly unlockedTemplateIds: ReadonlySet<string>;
  /** Trait ids the acting mortal holds. */
  readonly heldTraits: ReadonlySet<string>;
  /**
   * THR-885 — is the acting mortal in a group right now? Gates `requiresGroup`
   * cards (The Fellowship). Absent is treated as "not in a group", so a caller
   * that does not know cannot accidentally deal a group card outside one.
   */
  readonly inGroup?: boolean;
  /**
   * THR-885 — is the acting mortal owed at least one live favor? Gates
   * `requiresFavor` cards (The Favor, call variant). Absent ⇒ no favor.
   */
  readonly hasCallableFavor?: boolean;
  /**
   * THR-887 — library card ids this god's repertoire actually holds, from
   * `buildRepertoire`. This is where sphere gating becomes lock/unlock rather
   * than only a discount: an authored option whose `libraryCardId` is not in
   * this set is signed by a sphere the god does not hold, and is withheld.
   *
   * **Absent ⇒ every card passes** (NFP #6), which is what keeps every
   * pre-THR-887 caller — and every authored option with no `libraryCardId` —
   * behaving exactly as it does today.
   */
  readonly repertoireCardIds?: ReadonlySet<string>;
}

/**
 * THR-885 — The Signature. A card whose sphere the ascendant is aligned to costs
 * {@link SPHERE_DISCOUNT} less essence, floored at {@link SPHERE_DISCOUNT_MIN_COST}.
 *
 * Exported because the commit path must charge the same number the hand quoted:
 * `buildNudgeHand` uses it to decide affordability and `totalNudgeCost` uses it to
 * deduct, so a discounted card cannot be shown cheap and billed full.
 *
 * A card with no sphere is common-pool and never discounts.
 */
export function effectiveNudgeCost(
  nudge: Pick<StepNudge, 'sphere' | 'essenceCost'>,
  accessibleSpheres: readonly SphereName[] | undefined,
  /**
   * THR-2201 — multiplies the authored cost before the discount. Encounter-step
   * callers pass `NUDGE_ESSENCE_COST_SCALE`; the meeting path passes nothing.
   * Non-finite or non-positive ⇒ 1 (today's prices, fail-soft).
   */
  costScale: number = 1,
): number {
  const scale = Number.isFinite(costScale) && costScale > 0 ? costScale : 1;
  const authored = Math.max(0, nudge.essenceCost) * scale;
  if (!nudge.sphere || !accessibleSpheres?.includes(nudge.sphere)) return authored;
  // Never discount an authored-free card up or down — free is a decision.
  if (authored <= 0) return authored;
  return Math.max(SPHERE_DISCOUNT_MIN_COST, authored - SPHERE_DISCOUNT);
}

// ─── Trait variants ──────────────────────────────────────────────────

/**
 * Trait variants that apply to the acting agent, in authored order.
 *
 * Fail-soft: a variant naming a trait the agent does not hold is simply absent
 * from the result — no warn, because not holding a trait is the ordinary case.
 */
export function resolveTraitVariants(
  template: Pick<UnifiedActionTemplate, 'traitVariants'>,
  heldTraits: ReadonlySet<string>,
): readonly TraitVariant[] {
  const variants = template.traitVariants;
  if (!variants || variants.length === 0) return [];
  return variants.filter((v) => heldTraits.has(v.traitId));
}

/**
 * Collect the trait ids an agent holds, via the same `has_trait` walk the
 * `requiredTraits` gate uses. Fail-soft: a missing agent yields an empty set.
 */
export function collectHeldTraitIds(graph: WorldGraph, agentId: string): Set<string> {
  const held = new Set<string>();
  if (!graph.getNode(agentId)) return held;
  for (const edge of graph.getOutgoingEdges(agentId, 'has_trait')) {
    held.add(edge.target);
  }
  return held;
}

// ─── Hand assembly ───────────────────────────────────────────────────

const warnedTemplates = new Set<string>();

function warnOnce(templateId: string, message: string): void {
  const key = `${templateId}:${message}`;
  if (warnedTemplates.has(key)) return;
  warnedTemplates.add(key);
  console.warn(`[nudges] ${templateId}: ${message}`);
}

/** Test seam — clears the one-warn-per-template memo. */
export function resetNudgeWarnings(): void {
  warnedTemplates.clear();
}

/*
 * THR-884's `bindSettingFiction` fold is **gone** (THR-1225). It swapped in a
 * card's per-setting-class `fictionBySetting` variant at hand assembly; with
 * both that field and `fiction` retired there is no per-card string left to
 * resolve, so the fold, the `settingClass` it read, and the `resolveSettingVariant`
 * import it delegated to all went with it. Template *openings* still vary by
 * setting class — that path is untouched and lives in `fragmentResolution`.
 */

/**
 * Partition a step's authored nudge hand into playable / dimmed / hidden.
 *
 * Trait-gated cards the agent cannot hold are *hidden* rather than dimmed —
 * a card the player can never afford to unlock is noise, not a goal. Every
 * other block reason dims, so the player can see the price of the option.
 *
 * Fail-soft: a step with no `nudges` returns three empty lists (the whole
 * feature is opt-in), and a `traitVariants.addNudgeIds` entry naming no
 * existing card is inert with a single warn.
 */
export function buildNudgeHand(
  step: Pick<ActionStep, 'nudges'>,
  template: Pick<UnifiedActionTemplate, 'id' | 'traitVariants'>,
  context: NudgeHandContext,
): NudgeHand {
  const nudges = step.nudges;
  if (!nudges || nudges.length === 0) {
    return { playable: [], dimmed: [], hidden: [] };
  }

  const byId = new Map(nudges.map((n) => [n.id, n]));
  const variants = resolveTraitVariants(template, context.heldTraits);
  const traitUnlockedIds = new Set<string>();
  for (const variant of variants) {
    for (const id of variant.addNudgeIds ?? []) {
      if (!byId.has(id)) {
        warnOnce(template.id, `traitVariant '${variant.traitId}' adds unknown nudge id '${id}'`);
        continue;
      }
      traitUnlockedIds.add(id);
    }
  }

  const playable: NudgeHandEntry[] = [];
  const dimmed: NudgeHandEntry[] = [];
  const hidden: string[] = [];

  for (const nudge of nudges) {
    // Trait-only card: held trait or a variant that unlocked it, else hidden.
    if (nudge.requiredTrait
      && !context.heldTraits.has(nudge.requiredTrait)
      && !traitUnlockedIds.has(nudge.id)) {
      hidden.push(nudge.id);
      continue;
    }

    // THR-885 — world-state gates. These *hide* rather than dim, for the same
    // reason `requiredTrait` does: the player cannot make themselves in a group,
    // or owed a favor, from inside the encounter, so showing the price is noise.
    if (nudge.requiresGroup && !context.inGroup) {
      hidden.push(nudge.id);
      continue;
    }

    if (nudge.requiresFavor && !context.hasCallableFavor) {
      hidden.push(nudge.id);
      continue;
    }

    if (nudge.requiredUnlock && !context.unlockedTemplateIds.has(nudge.requiredUnlock)) {
      dimmed.push({ nudge, blocked: 'unlock_missing' });
      continue;
    }

    if (nudge.sphere && !context.accessibleSpheres.includes(nudge.sphere)) {
      dimmed.push({ nudge, blocked: 'sphere_locked' });
      continue;
    }

    // THR-887 — the repertoire gate. Checked *after* the per-encounter sphere
    // check because they answer different questions: that one asks whether the
    // god can pay in this sphere right now, this one whether the god owns the
    // card at all. `sphere_locked` is the right code for both — the stage
    // withholds it and the designer view still lists it.
    if (
      context.repertoireCardIds
      && nudge.libraryCardId
      // A dealt card was put in the hand by the deal, which is the authority on what a
      // god is offered (2026-12-31: the one trade may come from outside the deck).
      && !isDealtNudgeId(nudge.id)
      && !context.repertoireCardIds.has(nudge.libraryCardId)
    ) {
      dimmed.push({ nudge, blocked: 'sphere_locked' });
      continue;
    }

    // THR-2147 — before the price check: a card with nothing to act on is
    // withheld, not shown dimmed as merely too dear.
    if (nudgeHasNoTarget(nudge, context.heldTraits)) {
      dimmed.push({ nudge, blocked: 'no_target' });
      continue;
    }

    // THR-885 — the discounted price is the price. Quoting the authored cost here
    // and charging the discounted one at commit (or the reverse) is the bug this
    // shared helper exists to make impossible.
    const cost = effectiveNudgeCost(
      nudge,
      context.discountSpheres ?? context.accessibleSpheres,
      context.costScale,
    );
    if (context.availableEssence(nudge.sphere) + 1e-9 < cost) {
      dimmed.push({ nudge, blocked: 'essence_unavailable' });
      continue;
    }

    playable.push({ nudge });
  }

  return { playable, dimmed, hidden };
}

// ─── Forecast contribution ───────────────────────────────────────────

/**
 * Named forecast modifiers contributed by the committed nudges and by any trait
 * variants that apply. The forecast pipeline already sums named modifiers
 * (`computeForecast`), so this only has to name them.
 *
 * Fail-soft: an `activeNudges` id with no matching authored card is skipped.
 */
export function collectNudgeModifiers(
  step: Pick<ActionStep, 'nudges' | 'carryoverFactorLines' | 'handMaxTotalDelta'>,
  activeNudgeIds: readonly string[] | undefined,
  variants: readonly TraitVariant[] = [],
  priorOutcome?: StepOutcome,
  supportBindings?: readonly EncounterSupportBinding[],
  /** The god's circle: the scale its priced cards gain for this mortal (`circleHandScaleFor`). Absent ⇒ 1. */
  circleScale: number = 1,
): ForecastModifier[] {
  const modifiers: ForecastModifier[] = [];

  if (activeNudgeIds && activeNudgeIds.length > 0 && step.nudges) {
    const byId = new Map(step.nudges.map((n) => [n.id, n]));
    for (const id of activeNudgeIds) {
      const nudge = byId.get(id);
      if (!nudge) continue;
      // The Stumble sources its modifier from the cast member it works against;
      // every other card sources from itself. Same delta, different author.
      const opposed = resolveOpposedCastNodeId(nudge.opposes, supportBindings);
      modifiers.push({
        source: opposed
          ? `${CAST_MODIFIER_SOURCE_PREFIX}${opposed}`
          : `${NUDGE_MODIFIER_SOURCE_PREFIX}${id}`,
        delta: cardOddsShift(nudge.forecastDelta, step, nudge, circleScale),
      });
    }
  }

  for (const variant of variants) {
    if (variant.forecastDelta === undefined || variant.forecastDelta === 0) continue;
    modifiers.push({
      source: `${TRAIT_MODIFIER_SOURCE_PREFIX}${variant.traitId}`,
      delta: variant.forecastDelta,
    });
  }

  // THR-892 — the prior step's outcome tilts this one, if the author declared a
  // delta for the band it landed on. Zero new rng: the draw happened last step.
  const carryover = resolveCarryoverLine(step, priorOutcome);
  if (carryover && carryover.line.forecastDelta) {
    modifiers.push({
      source: `${CARRYOVER_MODIFIER_SOURCE_PREFIX}${carryover.outcome}`,
      delta: carryover.line.forecastDelta,
    });
  }

  return modifiers;
}

/**
 * The carryover line this step draws, given the outcome the previous step landed
 * on (THR-892).
 *
 * Fail-soft (NFP #4): no prior outcome (this is step 0), no authored map, or an
 * outcome band the author left unwritten all yield `undefined` — the panel renders
 * one line fewer rather than inventing a fallback sentence for a band nobody wrote.
 */
export function resolveCarryoverLine(
  step: Pick<ActionStep, 'carryoverFactorLines'>,
  priorOutcome: StepOutcome | undefined,
): { outcome: StepOutcome; line: StepCarryoverFactorLine } | undefined {
  if (!priorOutcome) return undefined;
  const line = step.carryoverFactorLines?.[priorOutcome];
  if (!line) return undefined;
  return { outcome: priorOutcome, line };
}

/**
 * The outcome the step *before* `currentStep` resolved on, or `undefined` at the
 * head of an encounter. One reader so the adapter and resolution can never
 * disagree about which band the carryover keys off.
 */
export function priorStepOutcome(
  action: Pick<UnifiedAction, 'currentStep' | 'stepOutcomes'>,
): StepOutcome | undefined {
  if (action.currentStep <= 0) return undefined;
  return action.stepOutcomes?.[action.currentStep - 1];
}

/** Sum of a modifier list — the single additive term resolution consumes. */
export function sumModifiers(modifiers: readonly ForecastModifier[]): number {
  return modifiers.reduce((total, m) => total + m.delta, 0);
}

/** Total difficulty delta from applying trait variants (negative eases the step). */
export function sumVariantDifficultyDelta(variants: readonly TraitVariant[]): number {
  return variants.reduce((total, v) => total + (v.difficultyDelta ?? 0), 0);
}

// ─── Band riders ─────────────────────────────────────────────────────

/**
 * Rider remaps, defined over the **full six-value `StepOutcome` domain** so
 * every input is deterministic and no case falls through by accident.
 *
 * `floor_at_cost` floors every losing band (`near_miss`, `failure`,
 * `critical_failure`): the card's words promise the step cannot end worse.
 */
const RIDER_MAPS: Readonly<Record<NudgeRider, Readonly<Record<StepOutcome, StepOutcome>>>> = {
  no_crit_fail: {
    critical_success: 'critical_success',
    success: 'success',
    success_at_cost: 'success_at_cost',
    near_miss: 'near_miss',
    failure: 'failure',
    critical_failure: 'failure',
  },
  floor_at_cost: {
    critical_success: 'critical_success',
    success: 'success',
    success_at_cost: 'success_at_cost',
    near_miss: 'success_at_cost',
    failure: 'success_at_cost',
    // 2026-12-26: the card says the step cannot end worse than a win at a price, so a
    // disaster floors too. It used to pass through and a player lost badly on a floor card.
    critical_failure: 'success_at_cost',
  },
  /**
   * The Gambit (THR-885) — widen both ends. Every non-critical band steps one
   * further from the middle; the crits are already at the ends and pass through.
   *
   * `success_at_cost` widens *upward* to `success` (the cost is what falls away)
   * and `near_miss` widens *downward* to `failure`, which is the pairing that
   * keeps the map symmetric: the two middle bands move apart, not both up.
   */
  all_or_nothing: {
    critical_success: 'critical_success',
    success: 'critical_success',
    success_at_cost: 'success',
    near_miss: 'failure',
    failure: 'critical_failure',
    critical_failure: 'critical_failure',
  },
};

/**
 * The single rider that applies, given the committed hand. Strongest wins per
 * `NUDGE_RIDER_PRIORITY` — riders never stack.
 *
 * Fail-soft: an unrecognised rider value is ignored with one warn per template.
 */
export function selectActiveRider(
  step: Pick<ActionStep, 'nudges'>,
  activeNudgeIds: readonly string[] | undefined,
  templateId: string,
): NudgeRider | undefined {
  if (!activeNudgeIds || activeNudgeIds.length === 0 || !step.nudges) return undefined;

  const byId = new Map(step.nudges.map((n) => [n.id, n]));
  const present = new Set<NudgeRider>();
  for (const id of activeNudgeIds) {
    const rider = byId.get(id)?.rider;
    if (!rider) continue;
    if (!(rider in RIDER_MAPS)) {
      warnOnce(templateId, `unknown nudge rider '${String(rider)}' — ignored`);
      continue;
    }
    present.add(rider);
  }

  return NUDGE_RIDER_PRIORITY.find((rider) => present.has(rider));
}

/**
 * Apply a rider to a resolved outcome. Pure band-mapping — **no rng draw**.
 * Returns the input unchanged when no rider is active.
 */
export function applyRider(outcome: StepOutcome, rider: NudgeRider | undefined): StepOutcome {
  if (!rider) return outcome;
  return RIDER_MAPS[rider][outcome] ?? outcome;
}

// ─── Prose + display ─────────────────────────────────────────────────

/**
 * Band prose contributed by the committed nudges for the resolved outcome, in
 * authored order. Appended to the step's prose by the caller.
 */
export function collectNudgeBandProse(
  step: Pick<ActionStep, 'nudges'>,
  activeNudgeIds: readonly string[] | undefined,
  outcome: StepOutcome,
): string[] {
  if (!activeNudgeIds || activeNudgeIds.length === 0 || !step.nudges) return [];
  const byId = new Map(step.nudges.map((n) => [n.id, n]));
  const lines: string[] = [];
  for (const id of activeNudgeIds) {
    const line = byId.get(id)?.bandProse?.[outcome];
    if (line) lines.push(line);
  }
  return lines;
}

/** One played card's line for a resolved step (THR-2187). */
export interface CardBandLine {
  /** The card's display name, as the hand showed it. */
  readonly name: string;
  /** The authored band line, raw (placeholders unresolved). */
  readonly line: string;
}

/**
 * THR-2187 — the lines the committed cards add to how a step went: each card's
 * line for the resolved band, or for the nearest band on the same side
 * (`CARD_BAND_FALLBACK`) when it authored none, capped at
 * `MAX_CARD_LINES_PER_STEP` in commit order. Pure, zero PRNG.
 *
 * Fail-soft: a committed id not on the step (a retired card) is skipped, and a
 * card with no line for the band or its fallback adds nothing. Returns `[]`
 * when `enabled` is false (the `CARD_LINES_ENABLED` kill switch).
 */
export function cardBandLines(
  step: Pick<ActionStep, 'nudges'>,
  activeNudgeIds: readonly string[] | undefined,
  outcome: StepOutcome,
  enabled: boolean = CARD_LINES_ENABLED,
  /**
   * The Reach the step tested. With it, a card from the god's repertoire answers in
   * that Reach's own nouns (`cardAnswerLine`) before its scene-neutral band line.
   */
  reach?: ReachDomain,
): CardBandLine[] {
  if (!enabled || !activeNudgeIds || activeNudgeIds.length === 0 || !step.nudges) return [];
  const byId = new Map(step.nudges.map((n) => [n.id, n]));
  const fallback = CARD_BAND_FALLBACK[outcome];
  const lines: CardBandLine[] = [];
  for (const id of activeNudgeIds) {
    if (lines.length >= MAX_CARD_LINES_PER_STEP) break;
    const nudge = byId.get(id);
    if (!nudge) continue;
    // Same lookup as collectNudgeBandProse, one card at a time, then the fallback.
    // Only a card dealt from the repertoire: a card the scene authored keeps the line it wrote.
    const answer = isDealtNudgeId(id) ? cardAnswerLine(nudge.libraryCardId, reach, outcome) : undefined;
    const exact = answer ?? collectNudgeBandProse(step, [id], outcome)[0];
    const line = exact ?? (fallback ? collectNudgeBandProse(step, [id], fallback)[0] : undefined);
    if (line && line.trim()) lines.push({ name: nudge.name, line: line.trim() });
  }
  return lines;
}

/** THR-2187 — how a card line reads on the Stage and in the Ledger. */
export function formatCardLine(name: string, line: string): string {
  return name ? `${name} — ${line}` : line;
}

/** Step difficulty → display word. Words only, never the number. */
export function difficultyWord(difficulty: number): string {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(difficulty) ? difficulty : 0));
  for (const band of DIFFICULTY_WORD_BANDS) {
    if (clamped >= band.min) return band.word;
  }
  return DIFFICULTY_WORD_BANDS[DIFFICULTY_WORD_BANDS.length - 1].word;
}

/**
 * Total essence a committed hand costs — what the commit path must deduct.
 *
 * `accessibleSpheres` is optional so every pre-THR-885 caller keeps charging the
 * authored price unchanged (NFP #6). Pass it wherever the hand was *built* with
 * spheres, or the player is quoted a discount they never receive.
 */
export function totalNudgeCost(
  step: Pick<ActionStep, 'nudges'>,
  activeNudgeIds: readonly string[] | undefined,
  accessibleSpheres?: readonly SphereName[],
  /** THR-2201 — see {@link effectiveNudgeCost}. Absent ⇒ 1 (the meeting path). */
  costScale?: number,
): number {
  if (!activeNudgeIds || activeNudgeIds.length === 0 || !step.nudges) return 0;
  const byId = new Map(step.nudges.map((n) => [n.id, n]));
  return activeNudgeIds.reduce((total, id) => {
    const nudge = byId.get(id);
    if (!nudge) return total;
    return total + effectiveNudgeCost(nudge, accessibleSpheres, costScale);
  }, 0);
}
