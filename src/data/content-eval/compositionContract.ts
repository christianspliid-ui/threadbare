/**
 * The Composition Contract — THR-1045, Encounter Factory implementation item 2.
 *
 * Plan: `Docs/plans/2026-08-08-encounter-factory-workflow.md` §1 (the contract
 * table) and its Rulings block of 2026-08-08.
 *
 * **What this is for.** The composition audit (THR-1039) found the engine
 * resolving nine composition-block classes live while the authored corpus used
 * almost none of them: the 15 nudge-era encounters carry zero cast bundles, zero
 * `rewardPool`, zero `concepts`. Quality was whatever one authoring session
 * happened to produce. This function is the inverse — a checkable schema saying
 * what "composition-complete" means, so that scale produces composed encounters
 * rather than many thin ones fast.
 *
 * **Ruling 3: there is no exemption mechanism.** The plan's §1 originally
 * allowed `composition: { cast: { exempt: "..." } }`; Christian deleted it in
 * the 2026-08-08 grill round. A shape that cannot carry a block is a future
 * *encounter type with its own contract*, not a waiver. So every violation here
 * is a hard failure, and the only escape is `RETROFIT_PENDING` — a ratchet that
 * names a template *once*, only ever shrinks, and is not per-block.
 *
 * **Pure and authoring-time.** No graph, no fs, no runtime — every rule reads
 * the template plus committed catalogs, so the gate is fast enough to run per
 * template in CI and importable from a browser surface (the Package View,
 * THR-1046, renders these verdicts). Nothing under `src/engine/**` or the tick
 * loop may import it.
 *
 * **Two blocks delegate rather than restate**: `hand` runs `checkNudgeHand` and
 * `setting` runs `validateSettingEnvelope`. Restating either would give the
 * corpus two rules that drift; the contract's job is to say *which* blocks an
 * encounter owes, not to re-derive rules that already have owners.
 */

import type {
  ActionStep,
  AftermathVariant,
  EncounterAftermathChange,
  EncounterAftermathConceptRef,
  EncounterAftermathReaction,
  EncounterAftermathReactionEffect,
  OutcomeEffectsTable,
  StepOutcome,
  UnifiedActionOutcome,
  UnifiedActionTemplate,
} from '../../types/unifiedAction';
import { isStepSuccess, runnableStepSites } from '../../types/unifiedAction';
import type { EncounterSupportSpec } from '../../types/encounter';
import { ENCOUNTER_IMAGE_LIBRARY } from '../encounter-image-library';
import { validateSettingEnvelope } from '../settingClasses';
import { checkComposedHand, checkNudgeHand, nudgeBearingSteps } from './nudgeHandChecklist';
import { checkConsequenceDraw, familiesWiredByEffects, sentinelBindabilityViolations } from './consequenceDraw';
import {
  ANCHOR_SENTINEL_ACTOR,
  ANCHOR_SENTINEL_CAST_PREFIX,
  ANCHOR_SENTINEL_FACTION_PREFIX,
  classifyAnchorDeclaration,
} from './chipAnchorDeclarations';
// THR-1172 — the same predicate the renderer styles on, so the gate and the
// pixels cannot disagree about which nouns answer.
import { tooltipResolves } from '../../engine/tooltipResolver';
import { encounterStakesProblems } from './encounterStakesRules';
// THR-1499 — the binder's own field table and sentinel, so "this template binds $realm"
// is decided by the same rule that binds it at runtime.
import { SCENE_SENTINEL_FIELD_NAMES, SENTINEL_REALM } from '../../engine/sceneSentinels';
import {
  CHIP_STATE_NOUN_MAX_WORDS,
  CHIP_STATE_NOUN_REPUTATION_FORM,
} from './nudgeAuthoringConstants';

// ─── Contract constants (NFP #1 — every magic number is named) ───────

/** Steps per encounter. The contract's shape, not the engine's limit. */
export const COMPOSITION_STEPS_MIN = 1;
export const COMPOSITION_STEPS_MAX = 3;

/**
 * Outcome bands an aftermath must author (ruling 7): success / failure / one
 * extreme. A **floor, not a norm** — author more wherever the encounter warrants.
 */
export const COMPOSITION_BYOUTCOME_MIN_BANDS = 3;

/**
 * Game-system connections an encounter must make (Christian's standing rule,
 * nudge-authoring-spec §262–276). Counted from the manifest, so a connection
 * declared but never authored cannot inflate the count.
 */
export const COMPOSITION_SYSTEMS_QUOTA_MIN = 3;

/** Bands that read as the encounter having gone well. */
const SUCCESS_BANDS: readonly UnifiedActionOutcome[] = [
  'success',
  'contested_won',
  'critical_success',
  'success_at_cost',
];

/** Bands that read as the encounter having gone badly. */
const FAILURE_BANDS: readonly UnifiedActionOutcome[] = [
  'failure',
  'contested_lost',
  'critical_failure',
];

/**
 * The tails. Ruling 7 asks for "one extreme" on top of success and failure —
 * these are the bands a single playthrough is least likely to roll and which
 * therefore go unwritten unless a contract asks for them.
 */
const EXTREME_BANDS: readonly UnifiedActionOutcome[] = [
  'critical_success',
  'critical_failure',
  'success_at_cost',
];

/**
 * Aftermath effect kinds that leave something behind after the scene closes.
 *
 * This is the operative half of the Rewards block: "something persistent, per
 * THR-973's bar". An effect that only prints — `recent_event`, `emit_omen` —
 * is scene dressing, and an encounter whose entire consequence is dressing is
 * exactly the thin content the contract exists to stop shipping.
 *
 * Written as an exhaustive-by-inspection list rather than a negation, so a new
 * effect kind is un-counted until someone decides it persists.
 */
const PERSISTENT_EFFECT_KINDS: ReadonlySet<string> = new Set([
  'spawn_artifact',
  // THR-1672 — a taught spell is a `knows_spell` edge: the mortal keeps it.
  'spell_grant',
  'apply_condition',
  'condition_attachment',
  'assign_ambition',
  'grant_aspect',
  'unlock_action',
  'hidden_mark',
  'axiological_mark_apply',
  'secret_discovery',
  'spawn_clue',
  // THR-1664 — the visit sets the actor's own lead (`knows_clue_of` precision, or consumed).
  'sharpen_clue',
  'spawn_unique_location',
  'encounter_seed',
  'bond_change',
  'thread_strengthen',
  'thread_weaken',
  'thread_break',
  'thread_branch',
  'favor_creation',
  'signature_warhost',
  'faction_splinter',
  'faction_absorb',
  'faction_dissolve',
  'faction_declare_war',
  'faction_force_peace',
  // THR-1944 — a brokered oath writes a `sworn_to` edge.
  'faction_broker_fealty',
]);

/** Effect kinds that move a reputation surface. */
const REPUTATION_EFFECT_KINDS: ReadonlySet<string> = new Set([
  'reputation_score',
  'reputation_tally',
  'reputation_set',
  'faction_reputation_gain',
  // THR-1206 — the pairwise leg. Listed here rather than only in the chip-backing
  // set because it *is* a reputation surface, so an encounter whose only standing
  // move is this one still scores as touching reputation.
  'reputation_with',
]);

/** Effect kinds that touch a faction as an entity, not merely its standing. */
const FACTION_EFFECT_KINDS: ReadonlySet<string> = new Set([
  'faction_reputation_gain',
  'faction_splinter',
  'faction_absorb',
  'faction_dissolve',
  'faction_declare_war',
  'faction_force_peace',
  // THR-1944 — a brokered oath writes a `sworn_to` edge.
  'faction_broker_fealty',
]);

/** Effect kinds that put a condition on someone. */
const CONDITION_EFFECT_KINDS: ReadonlySet<string> = new Set([
  'apply_condition',
  'remove_condition',
  'condition_attachment',
]);

/**
 * Effect kinds that can back an authored consequence chip — UI Law 56.
 *
 * Deliberately its own list rather than a reuse of {@link PERSISTENT_EFFECT_KINDS},
 * which is scoped to the *Rewards* block ("does this encounter leave the player
 * something") and would answer a narrower question than the law asks. Law 56 asks
 * only whether the engine wrote state a later system can read. So this set is the
 * persistent kinds, plus:
 *
 * - **the reputation kinds** — a standing move is written state, and the ruling
 *   explicitly contemplates state the game writes without surfacing it;
 * - **the kinds that were simply never added to the persistent set.** That set is
 *   documented as "exhaustive-by-inspection … un-counted until someone decides it
 *   persists", and nobody ever decided about these. An attachment grant, a
 *   companion joining, an intelligence record, a planted compulsion, a
 *   quintessence shift, a clearance-gate tag, a registered archetype drift and a
 *   sphere amplification all write state the simulation reads later. Adding them
 *   *here* rather than widening the persistent set keeps the change additive
 *   (NFP #6): the Rewards block and the systems quota score exactly as before.
 *
 * `recent_event`, `intel_referenced_prose` and `emit_omen` stay out. The first two
 * print. `emit_omen` is the debatable one — an omen carries a duration and biases
 * later encounter selection — but this module already classifies it as scene
 * dressing, and a chip-backing rule is the wrong place to reverse that. The
 * practical effect is nil: the one swept chip whose fiction is an omen ("The
 * Season") is backed by an intelligence record alongside it.
 */
export const CHIP_BACKING_EFFECT_KINDS: ReadonlySet<string> = new Set([
  ...PERSISTENT_EFFECT_KINDS,
  ...REPUTATION_EFFECT_KINDS,
  'attachment_grant',
  // THR-2023 — a settled debt is the removal of an agreement edge: durable state.
  'debt_settle',
  'grant_companion',
  'remove_companion',
  'intelligence',
  // THR-1221 — `membership_change` is the same "never decided about" class as the
  // kinds above, and its absence was load-bearing rather than cosmetic: it is the
  // *only* kind that satisfies the `membership` consequence family
  // (`consequenceDraw.ts`), so an encounter that drew `membership`, wired it
  // correctly, and chipped the result had its chip rejected as unbacked. The
  // encounter's only remedies were to fold a legitimate consequence into prose or
  // to disobey its own draw, and the gate audits the draw. This file already
  // classifies the kind as durable in the other direction — `CAST_TARGET_PERSISTENT_KINDS`
  // lists it, and that set's comment calls a membership "a durable fact written
  // onto a specific someone". Two sets in one module disagreeing about one kind is
  // the whole defect; this is the side that was wrong.
  //
  // `agent_relocation` is the same defect's second instance, found by the test that
  // pins the two sets against each other rather than by inspection — it is the sole
  // satisfier of the `movement` family, so it failed identically. A relocation
  // rewrites the agent's `located_at` edge, which is core world state every spatial
  // system reads afterwards, so it clears this set's stated bar ("did the engine
  // write state a later system can read") without widening it toward dressing.
  'membership_change',
  'agent_relocation',
  'plant_compulsion',
  'quintessence_shift',
  'archetype_drift_register',
  'sphere_influence_amplify',
]);

// ─── Report shape ────────────────────────────────────────────────────

/**
 * The contract's blocks, as the plan's §1 table names them.
 *
 * A violation carries its block so a report can group by what is missing rather
 * than by which template is loudest, and so the Package View can badge a block
 * red without parsing prose.
 */
export type CompositionBlock =
  | 'steps'
  | 'hand'
  | 'setting'
  | 'cast'
  | 'rewards'
  | 'aftermath'
  | 'systems'
  | 'images'
  | 'draw'
  | 'stakes';

export interface CompositionViolation {
  readonly templateId: string;
  readonly block: CompositionBlock;
  /** Human-readable, naming what is missing and where. */
  readonly message: string;
  /** Where the rule is written down, so a failure is answerable without a search. */
  readonly planSection: string;
}

/** Which system each counted connection came from, for the report. */
export type SystemConnection =
  | 'cast'
  | 'rewards'
  | 'seeds'
  | 'conditions'
  | 'reputation'
  | 'factions'
  | 'content_query'
  | 'appointments';

/**
 * Canonical order, so two templates connecting to the same systems report
 * identically regardless of authoring order (NFP #3). Also the enumeration
 * {@link systemSurfacesForOutcome} initialises from — one list, so an eighth
 * connection cannot be added to the type and silently missed by that record.
 */
export const SYSTEM_CONNECTIONS: readonly SystemConnection[] = [
  'cast',
  'rewards',
  'seeds',
  'conditions',
  'reputation',
  'factions',
  'content_query',
  'appointments',
];

/** Whether an authored effect is a placed, timed seed — an appointment (THR-1479). */
function isAppointmentSeed(effect: EncounterAftermathReactionEffect): boolean {
  return effect.kind === 'encounter_seed' && effect.appointment !== undefined;
}

/**
 * Whether an `encounter_seed` runs a content query on *some* path — its own
 * kept branch, or an appointment's missed branch (THR-1518). The missed branch
 * is a seed in its own right (`evaluateEncounterSeeds` rewrites the pending seed
 * into it), so a query there is reached for exactly as a query on the kept one.
 */
function seedRunsQuery(effect: EncounterAftermathReactionEffect): boolean {
  if (effect.kind !== 'encounter_seed') return false;
  return effect.query !== undefined || effect.appointment?.missed?.query !== undefined;
}

export interface CompositionReport {
  readonly templateId: string;
  readonly violations: readonly CompositionViolation[];
  /** The systems the manifest actually connects to, in canonical order. */
  readonly systems: readonly SystemConnection[];
  /** Outcome bands the aftermath authors, across every variant. */
  readonly bands: readonly UnifiedActionOutcome[];
}

const PLAN = 'Docs/plans/2026-08-08-encounter-factory-workflow.md';

/** The plan section each block's rule is written in. */
const PLAN_SECTION: Readonly<Record<CompositionBlock, string>> = {
  steps: `${PLAN} §1 — Steps`,
  hand: `${PLAN} §1 — Nudge hand`,
  setting: `${PLAN} §1 — Setting envelope`,
  cast: `${PLAN} §1 — Cast (ruling 6)`,
  rewards: `${PLAN} §1 — Rewards/penalties`,
  aftermath: `${PLAN} §1 — Aftermath (ruling 7)`,
  systems: `${PLAN} §1 — Systems quota`,
  images: `${PLAN} §1 — Images`,
  // The one block whose rule is not in the factory-workflow plan: the draw was
  // designed later, in the palette-expansion pass (THR-1145).
  draw: 'Docs/plans/2026-08-16-consequence-palette-expansion.md § The Consequence Draw',
  // THR-1728 — the stakes line's parts, required on every encounter once the corpus carried them.
  stakes: 'Docs/plans/2026-10-04-thr-1727-encounter-stakes-line.md § Content pillar',
};

// ─── Manifest readers ────────────────────────────────────────────────

// `plainSteps` — a `template.steps` filter that dropped branch nodes — lived
// here until THR-1273 and was the single source of this module's fork blindness:
// every block that read it checked the plain half of a forked encounter and
// reported green over the arms, where a fork puts its prose, hand, difficulty
// and consequence. It is deliberately gone rather than narrowed. The premise it
// rested on ("a branch node carries no prose, hand, or afterimages") is true of
// the *node* and false of the encounter, and a helper whose name invites that
// substitution is a trap to re-enter. Ask `runnableStepSites` instead, which
// hands back the arm and a label naming it.

/** Every aftermath variant on the template — choice-keyed and fallback alike. */
function aftermathVariants(template: UnifiedActionTemplate): readonly AftermathVariant[] {
  const config = template.aftermathConfig;
  if (!config) return [];
  return [...Object.values(config.variants), config.fallback];
}

/**
 * Every aftermath effect the template authors anywhere — variant reactions and
 * the reactions inside an outcome band alike.
 *
 * The band arm is load-bearing and easy to omit: a band may author its own
 * `reactions`, and a sweep that reads only `variant.reactions` cannot see the
 * seed a `critical_failure` band plants (THR-973). `vertical-slice.test.ts`
 * learned this the same way.
 */
function allAftermathEffects(
  template: UnifiedActionTemplate,
): readonly EncounterAftermathReactionEffect[] {
  const out: EncounterAftermathReactionEffect[] = [];
  for (const variant of aftermathVariants(template)) {
    for (const reaction of variant.reactions ?? []) out.push(...reaction.effects);
    for (const band of Object.values(variant.byOutcome ?? {})) {
      for (const reaction of band?.reactions ?? []) out.push(...reaction.effects);
    }
  }
  // Step-outcome metadata carries the same effect vocabulary (THR-783), and an
  // encounter may put its whole consequence there rather than in an aftermath.
  // Branch arms included (THR-1273): a fork's variant is where a `personality_fork`
  // puts the consequence of taking that side, so reading only the plain half
  // reported the write as absent and pushed authors into an optional reaction.
  for (const step of allRunnableSteps(template)) {
    out.push(...(step.successMetadata?.effects ?? []));
    out.push(...(step.failureMetadata?.effects ?? []));
  }
  return out;
}

/** Every aftermath change authored on the template, band overrides included. */
function allAftermathChanges(
  template: UnifiedActionTemplate,
): readonly EncounterAftermathChange[] {
  const out: EncounterAftermathChange[] = [];
  for (const variant of aftermathVariants(template)) {
    // `changes` is declared required, so an unguarded spread reads as safe — but
    // the red baseline (THR-489) lets a mis-shaped literal compile, and ten
    // `hod.*` templates key `variants` by *step index → band* rather than
    // `choiceId → AftermathVariant`, which puts an object with no `changes` here.
    // The spread then threw `changes is not iterable` on every one of them,
    // against this module's own "never throws" contract (THR-1046 found it by
    // building a package for every live template). The shape defect itself is
    // tracked separately; this guard is what keeps a malformed template producing
    // violations rather than an exception. Shape defect: THR-1054.
    out.push(...(variant.changes ?? []));
    for (const band of Object.values(variant.byOutcome ?? {})) {
      out.push(...(band?.changes ?? []));
    }
  }
  return out;
}

/**
 * Every step the template can actually run, branch arms included.
 *
 * A naive `steps[]` walk that skips branch nodes is a false negative with teeth:
 * a branching encounter puts its whole consequence inside `variants`/`fallback`,
 * and such a walk reports every one of them as writing nothing. That is the
 * exact shape the THR-1141 corpus audit flagged as the gate's likely first bug —
 * and THR-1273 then measured it across every block, not just this one.
 *
 * Prefer {@link runnableStepSites} directly when the caller emits a message: it
 * carries the position and arm key, so a violation says which side of the fork
 * it found rather than a step index that is ambiguous across arms. This wrapper
 * is for the callers that only need the steps themselves.
 */
function allRunnableSteps(template: UnifiedActionTemplate): readonly ActionStep[] {
  return runnableStepSites(template.steps).map(site => site.step);
}

/** Outcome bands authored anywhere on the template's aftermath. */
function authoredBands(template: UnifiedActionTemplate): readonly UnifiedActionOutcome[] {
  const bands = new Set<UnifiedActionOutcome>();
  for (const variant of aftermathVariants(template)) {
    for (const band of Object.keys(variant.byOutcome ?? {}) as UnifiedActionOutcome[]) {
      bands.add(band);
    }
  }
  return [...bands];
}

// ─── Chip backing (UI Law 56, THR-1141) ──────────────────────────────

/**
 * One ending a player can actually be shown — a variant resolved at one band.
 *
 * The unit matters because {@link applyAftermathOutcomeBand} substitutes
 * **wholesale**: a band's `changes` replace the variant's rather than adding to
 * them, and so do its `reactions`. A sweep that unions both levels (which
 * {@link allAftermathChanges} deliberately does, for the "authored anywhere"
 * questions) therefore cannot answer Law 56, because it will credit a chip on
 * one band with a write that only exists on another.
 *
 * `band: undefined` is the base face — the ending reached whenever the roll
 * lands on an outcome the variant did not override. It is reachable on nearly
 * every template, since no encounter authors all seven bands.
 */
export interface AftermathFace {
  readonly variantKey: string;
  readonly band?: UnifiedActionOutcome;
  readonly changes: readonly EncounterAftermathChange[];
  readonly reactions: readonly EncounterAftermathReaction[];
  /**
   * The closing prose this face renders above its chips (THR-1473).
   *
   * Resolved by the same `??` substitution as `changes` and `reactions`, so a band
   * that overrides only its consequences still carries the variant's overview —
   * which is the text its chips will actually sit under, and therefore the text a
   * redundancy check has to compare them against.
   *
   * Carried here rather than re-walked by the caller for the reason this project
   * keeps re-learning: a second walk over the same config is a second answer
   * waiting to drift from the first.
   */
  readonly overview: string;
  /**
   * The outcome table this face's resolution applies (THR-1936): the variant's own,
   * else the template's. Optional, so a face built elsewhere without it reads as before.
   */
  readonly outcomeEffects?: OutcomeEffectsTable;
}

/** Every (variant × band) ending the config can render, resolved as the engine does. */
export function aftermathFaces(template: UnifiedActionTemplate): readonly AftermathFace[] {
  const config = template.aftermathConfig;
  if (!config) return [];
  const out: AftermathFace[] = [];

  const entries: (readonly [string, AftermathVariant | undefined])[] = [
    ...Object.entries(config.variants ?? {}),
    ['fallback', config.fallback],
  ];

  for (const [variantKey, variant] of entries) {
    if (!variant) continue;
    // Same `?? []` guards as `allAftermathChanges` — the red baseline (THR-489)
    // lets a mis-shaped variant compile with neither field (THR-1054), and this
    // module never throws (NFP #4).
    const baseChanges = variant.changes ?? [];
    const baseReactions = variant.reactions ?? [];
    const baseOverview = variant.overview ?? '';
    const outcomeEffects = variant.outcomeEffects ?? template.outcomeEffects;
    out.push({ variantKey, changes: baseChanges, reactions: baseReactions, overview: baseOverview, outcomeEffects });

    for (const [band, override] of Object.entries(variant.byOutcome ?? {})) {
      if (!override) continue;
      out.push({
        variantKey,
        band: band as UnifiedActionOutcome,
        // `??`, not a merge: this is the resolver's own substitution rule.
        changes: override.changes ?? baseChanges,
        reactions: override.reactions ?? baseReactions,
        overview: override.overview ?? baseOverview,
        outcomeEffects,
      });
    }
  }

  return out;
}

/**
 * Whether a step's writes can reach a face, given which half of the ladder it is.
 *
 * `successMetadata` fires on a win and `failureMetadata` on a loss, so crediting
 * both to every face would let a chip on a `critical_failure` band be "backed" by
 * a reward the run never drew. The base face takes both, because it is reached by
 * whichever bands the variant left unoverridden — either half may be one of them.
 */
function stepWritesReachFace(
  face: AftermathFace,
  half: 'success' | 'failure',
): boolean {
  if (face.band === undefined) return true;
  return half === 'success'
    ? SUCCESS_BANDS.includes(face.band)
    : FAILURE_BANDS.includes(face.band);
}

/**
 * Writes the template performs on a step, reachable from this face.
 *
 * Reads **three** authoring routes, because an encounter may put its whole
 * consequence in any of them: step-outcome effects (THR-783), a `rewardPool`
 * recipe, and the step's own `onSuccess`/`onFailure` graph operations. The third
 * is the one a chip-backing sweep is most likely to miss and the most direct
 * evidence there is — `soul_ferryman` writes every one of its twelve chips'
 * consequences as an `update_node` op and authors no aftermath effect at all, so
 * a gate reading only `effects` calls the corpus's most systemically-wired
 * encounter a Law 56 violation twelve times over.
 */
function stepBackingForFace(
  template: UnifiedActionTemplate,
  face: AftermathFace,
): readonly string[] {
  const out: string[] = [];
  for (const [index, step] of allRunnableSteps(template).entries()) {
    for (const [half, meta, ops] of [
      ['success', step.successMetadata, step.onSuccess],
      ['failure', step.failureMetadata, step.onFailure],
    ] as const) {
      if (!stepWritesReachFace(face, half)) continue;
      for (const effect of meta?.effects ?? []) {
        if (CHIP_BACKING_EFFECT_KINDS.has(effect.kind)) {
          out.push(`step ${index} ${half}Metadata.${effect.kind}`);
        }
      }
      if (meta?.rewardPool) out.push(`step ${index} ${half}Metadata.rewardPool`);
      for (const op of ops ?? []) out.push(`step ${index} on${half === 'success' ? 'Success' : 'Failure'}.${op.op}`);
    }
  }
  return out;
}

/** Writes a face's own reactions perform. */
function reactionBackingForFace(face: AftermathFace): readonly string[] {
  const out: string[] = [];
  for (const reaction of face.reactions) {
    for (const effect of reaction.effects ?? []) {
      if (CHIP_BACKING_EFFECT_KINDS.has(effect.kind)) {
        out.push(`reaction '${reaction.id}'.${effect.kind}`);
      }
    }
  }
  return out;
}

/**
 * Writes the outcome table performs for a face (2026-12-16). A banded face is backed
 * by its own band's row; an unbanded face can be reached at any outcome, so any row
 * backs it. The table fires at resolution (`applyOutcomeEffectsTable`), as a step's
 * metadata does, so it is a write the chips may stand on.
 */
function outcomeTableBackingForFace(face: AftermathFace): readonly string[] {
  const table = face.outcomeEffects;
  if (!table) return [];
  const rows = face.band ? [[face.band, table[face.band]] as const] : Object.entries(table);
  const out: string[] = [];
  for (const [band, effects] of rows) {
    for (const effect of effects ?? []) {
      if (CHIP_BACKING_EFFECT_KINDS.has(effect.kind)) out.push(`outcomeEffects.${band}.${effect.kind}`);
    }
  }
  return out;
}

/**
 * The writes that can back the chips on one ending. Exported for the CMS Package
 * View and the sweep runner, which both want to *show* the backing rather than
 * merely learn that some exists.
 */
export function chipBackingForFace(
  template: UnifiedActionTemplate,
  face: AftermathFace,
): readonly string[] {
  return [...reactionBackingForFace(face), ...outcomeTableBackingForFace(face), ...stepBackingForFace(template, face)];
}

/**
 * UI Law 56 — every consequence chip is backed by a write the engine performed.
 *
 * Christian's ruling, 2026-08-16, on the Unsafe Bridge's `PATH · THE RIVER
 * CROSSING`: *"the chips specifically show only things that have updated the game
 * state … we do not show prose in this section. basic game UX."* A chip whose
 * band writes nothing is scene prose wearing a chip's frame — it promises the
 * player an inspectable consequence and there is nothing to inspect.
 *
 * **This is a floor, not a semantic match.** The gate asks whether the ending
 * carrying a chip performs *any* qualifying write; it cannot ask whether that
 * particular write is the one the chip's sentence describes, because no machine
 * reads the sentence. Per-chip semantic verdicts are the author's, recorded in
 * the sweep — the floor is what stops the shipped shape (authored chip, empty
 * `effects`, no seed, no reward pool) from ever recurring silently.
 *
 * Engine-*derived* chips are out of scope by construction: they are a snapshot
 * diff assembled at resolution time, so their backing is the diff itself. Only
 * authored `changes` reach this function.
 */
function chipBackingViolations(template: UnifiedActionTemplate): readonly string[] {
  const out: string[] = [];
  for (const face of aftermathFaces(template)) {
    if (face.changes.length === 0) continue;
    if (chipBackingForFace(template, face).length > 0) continue;
    const where = face.band ? `${face.variantKey}/${face.band}` : face.variantKey;
    for (const change of face.changes) {
      out.push(
        `change '${change.id}' on ${where} claims state nothing wrote — `
          + 'that ending performs no qualifying write (Law 56). Back it with a real '
          + 'effect (a seed, a condition, a bond, a standing move), or fold the '
          + 'sentence into the band overview and delete the chip',
      );
    }
  }
  return out;
}

/**
 * Chip kinds whose quantity has **no player surface**, and so may not be
 * reported as a chip (Law 13's visibility-parity clause, THR-1136 §5).
 *
 * Exactly one member today, and the narrowness is the point: per-Reach
 * reputation tallies keep steering scoring and gating and keep minting the
 * Whispered/Known/Legendary traits at their thresholds — the *effect* is alive
 * and stays — but the number itself is rendered only in `TalliesDebugTab`, the
 * designer view. World standing and faction standing both pass the parity test
 * and keep their chips; this is not a ban on reporting reputation.
 */
const UNINSPECTABLE_CHANGE_KINDS: ReadonlySet<string> = new Set(['reputation_tally']);

/**
 * Law 13 visibility parity — a reported quantity must be player-inspectable.
 *
 * The asymmetry this closes: a chip naming a quantity the player can then never
 * look up. Christian's verdict on the per-Reach tallies, 2026-08-16: *"if we
 * make it invisible it has to be invisible in the aftermath also … they are
 * small and more systemic than telling the player anything. they are noise."*
 *
 * **Why this is a gate and not a review note.** The rule shipped as prose in
 * `laws.md` on 2026-08-16 and nothing enforced it, so fifteen authored tally
 * chips sat in the vertical slice reading green through every gate — including
 * the two encounters the director was handed to sample. He caught one by eye on
 * The Grateful Kin (2026-08-17) and only one, because a person reads the
 * encounter in front of them; the other fourteen were found by grepping the
 * kind. A rule a person has to notice is a rule the corpus outgrows.
 *
 * The fix an author takes is almost always **delete the chip and fold its
 * sentence into the band `overview`** — the overview is a prose surface and
 * never claims state, so nothing about the scene is lost. Keep the effect.
 */
export function chipVisibilityParityViolations(
  template: UnifiedActionTemplate,
): readonly string[] {
  const out: string[] = [];
  const reported = new Set<string>();

  for (const face of aftermathFaces(template)) {
    const where = face.band ? `${face.variantKey}/${face.band}` : face.variantKey;
    for (const change of face.changes) {
      if (reported.has(change.id)) continue;
      if (!UNINSPECTABLE_CHANGE_KINDS.has(change.kind)) continue;
      reported.add(change.id);
      out.push(
        `change '${change.id}' on ${where} reports a '${change.kind}', which has no player `
          + 'surface (Law 13 visibility parity, THR-1136 §5). The tally effect keeps running '
          + 'and keeps minting its threshold traits — delete the chip and fold its sentence '
          + 'into the band overview, or report the sheet-visible thing the ending wrote instead',
      );
    }
  }
  return out;
}

/**
 * UI Law 56 clause 2 — a chip that names a referent must anchor it.
 *
 * Clause 1 ({@link chipBackingViolations}) asks whether a write fired. This asks
 * what it was *about*: the referent must be an existing graph object, resolvable
 * in the live world, and the chip must point at that object. THR-1153 is why the
 * clause was needed — a chip could name the thing the ending changed and render
 * the name as inert text while the same object, decorated one line below inside
 * the sentence, clicked through. The most concentrated referent on the chip was
 * its least reachable one.
 *
 * **What counts as declaring a referent.** A `stateNoun` is the chip's referent
 * by construction — it is the word naming the changed object, drawn as the
 * `CATEGORY · NOUN` tag. Failing that, a non-empty `concepts` list is the older
 * authoring shape's way of naming one. A chip declaring **neither** is outside
 * this clause on purpose: it makes no claim the clause could be about, and the
 * `concepts` rule plus the composition ratchet already hold those templates.
 *
 * **The second half is the one that matters more.** A declared `entityId` that
 * resolves to nothing is worse than no anchor at all — it renders as a live link
 * and goes nowhere (Law 21), which is indistinguishable from a working link until
 * a player clicks it. So every declaration form is classified here, before the
 * content ships, against the same rule the renderer resolves with.
 */
export function chipAnchorViolations(template: UnifiedActionTemplate): readonly string[] {
  const out: string[] = [];
  const supportKeys = new Set((template.supportBundle ?? []).map(spec => spec.key));
  // THR-1275 — `$artifact` is the one sentinel whose referent the template must
  // create, so the gate needs to know whether it does. Read through
  // `allAftermathEffects`, which since THR-1273 descends branch arms: a fork that
  // mints its artifact only inside one variant is still a template that mints one,
  // and a walk that missed it would reject a lawful chip.
  const mintsArtifact = allAftermathEffects(template).some(
    effect => effect.kind === 'spawn_artifact',
  );
  // THR-1499 — `$realm` is the second sentinel whose referent the *template* has to earn:
  // a standing chip claiming the crown moved is only honest on a template whose effects
  // bind `$realm` somewhere. Read off the sentinel-bearing fields the binder reads, so
  // the gate and the runtime agree about what "binds $realm" means.
  const bindsRealm = allAftermathEffects(template).some(effect =>
    SCENE_SENTINEL_FIELD_NAMES.some(
      field => (effect as unknown as Record<string, unknown>)[field] === SENTINEL_REALM,
    ),
  );
  // THR-1518 — `$appointment` is the third sentinel whose referent the template must
  // create: a PATH chip claiming a meeting is honest only on a template that plants one.
  const plantsAppointment = allAftermathEffects(template).some(isAppointmentSeed);
  // Faces overlap — a band that authors no `changes` inherits the variant's, so
  // the same chip is reachable on several endings. Reporting it once keeps the
  // fix list the shape an author acts on.
  const reported = new Set<string>();

  for (const face of aftermathFaces(template)) {
    const where = face.band ? `${face.variantKey}/${face.band}` : face.variantKey;
    for (const change of face.changes) {
      if (reported.has(change.id)) continue;

      const declared = [change.stateNoun, ...(change.concepts ?? [])].filter(
        (ref): ref is EncounterAftermathConceptRef => ref !== undefined,
      );
      for (const ref of declared) {
        if (ref.entityId) {
          const verdict = classifyAnchorDeclaration(ref.entityId, {
            supportKeys, mintsArtifact, bindsRealm, plantsAppointment,
          });
          if (!verdict.ok) {
            reported.add(change.id);
            out.push(
              `change '${change.id}' on ${where} declares an anchor that cannot resolve: `
                + `${verdict.reason} (Law 56 clause 2). A dead pointer renders as a live link`,
            );
            continue;
          }
        }
        // THR-1172 — the *tooltip* half of the same question, and the half that
        // was missing. `entityId` has been proven resolvable since THR-1164;
        // `tooltipId` was accepted on presence alone, so a dangling concept id
        // discharged the clause below and shipped a noun that underlines and
        // explains nothing. That is the director's report exactly.
        //
        // Checked context-free on purpose, because that is the check the surface
        // makes: `NarrativeSegments` styles on `tooltipResolves(seg.tooltipId)`
        // and `Tooltip` resolves with no context of its own. So a context-bearing
        // id (`agent.<id>`) is genuinely not underlined at render, and calling it
        // green here would be the gate disagreeing with the pixels.
        if (ref.tooltipId && !tooltipResolves(ref.tooltipId)) {
          reported.add(change.id);
          out.push(
            `change '${change.id}' on ${where} names '${ref.text}' and points it at `
              + `tooltip '${ref.tooltipId}', which resolves to nothing (Law 56 clause 2). `
              + 'An underline promises an answer; register the concept or drop the id',
          );
        }
      }
      if (reported.has(change.id)) continue;

      // The referent half. `stateNoun` wins when present — it is the chip's own
      // claim about what changed, and a decorated concept elsewhere in the
      // sentence does not discharge it.
      const referent = change.stateNoun ?? undefined;
      if (referent) {
        if (referent.entityId || referent.tooltipId) continue;
        reported.add(change.id);
        out.push(
          `change '${change.id}' on ${where} names '${referent.text}' and anchors nothing `
            + '(Law 56 clause 2). Point the noun at the object the ending wrote — '
            + `'${ANCHOR_SENTINEL_ACTOR}', '${ANCHOR_SENTINEL_CAST_PREFIX}<key>', `
            + `'${ANCHOR_SENTINEL_FACTION_PREFIX}<defId>', an attachment template id, or a `
            + 'tooltip id — or fold the sentence into the band overview and delete the chip',
        );
        continue;
      }

      const concepts = change.concepts ?? [];
      if (concepts.length === 0) continue;
      if (concepts.some(c => c.entityId || c.tooltipId)) continue;
      reported.add(change.id);
      out.push(
        `change '${change.id}' on ${where} names [${concepts.map(c => c.text).join('; ')}] `
          + 'and anchors none of them (Law 56 clause 2). Anchor the one the ending '
          + 'actually wrote, or fold the sentence into the band overview',
      );
    }
  }
  return out;
}

/**
 * THR-1212 — the chips {@link chipAnchorViolations} is deliberately silent about,
 * counted so the silence can be held to a ceiling.
 *
 * Clause 2 scopes itself to chips that **declare** a referent, for the reason
 * given above it: a chip naming nothing makes no claim the clause could be about.
 * That scoping is correct and stays. But it leaves a population the gate reports
 * green over — the older authoring shape, carrying neither a `stateNoun` nor a
 * `concepts` list — and "green" there means *unmeasured*, not *clean*. This
 * function is the measurement, and `check:chip-anchors --baseline` is the ratchet
 * that keeps it from growing while the factory retrofit cadence
 * (THR-1130 / THR-1222) drains it.
 *
 * **The predicate, stated exactly.** A chip id counts when at least one reachable
 * face authors it with no `stateNoun` and an empty (or absent) `concepts` list.
 * "At least one" rather than "every" because a band override substitutes `changes`
 * wholesale — the same id can be authored one way on `success` and another on the
 * base face, and a player reaching the referent-less face is shown a referent-less
 * chip regardless of how the other one reads. Counting per id rather than per face
 * matches what an author fixes: one chip, once.
 *
 * Read through {@link aftermathFaces}, the same walk clause 2 uses, on purpose —
 * a second walk would drift from the first and the two numbers would stop being
 * about the same corpus.
 */
export function chipsWithoutReferent(template: UnifiedActionTemplate): readonly string[] {
  const out = new Set<string>();
  for (const face of aftermathFaces(template)) {
    for (const change of face.changes) {
      if (out.has(change.id)) continue;
      if (change.stateNoun) continue;
      if ((change.concepts ?? []).length > 0) continue;
      out.add(change.id);
    }
  }
  return [...out];
}

/**
 * THR-1472 — a chip's `stateNoun` must be a **character-sheet word**.
 *
 * Clause 2 ({@link chipAnchorViolations}) asks whether the chip's referent
 * *resolves*. This asks whether its noun is *readable* — which is a different
 * failure and, until this shipped, an unmeasured one: `SCAR · THE NERVE THEY CAME
 * DOWN WITH` declares a perfectly resolvable anchor (`$actor`) and still tells the
 * player nothing, because reading it requires holding this encounter in memory.
 * A tag the player cannot read without the encounter is not a state, it is a
 * souvenir, and the sheet is where it ends up.
 *
 * Director ruling, 2026-09-12, reviewing the Snow on the Pass aftermath: the first
 * scar reads `EXHAUSTED` — *"generic & self-sufficient in its explanatory power and
 * so works in different contexts"* — and the second *"does not work for this exact
 * reason, it is contextually connected to this encounter"*.
 *
 * **The cover-the-title test, mechanised.** Cover the title and the overview: does
 * the tag alone still say what the mortal now has? Two signals stand in for it,
 * either of which is a finding:
 *
 *   1. **The noun runs long** — over {@link CHIP_STATE_NOUN_MAX_WORDS} words. A
 *      state name is short by nature (`exhausted`, `wounded`, `agreement`); length
 *      is the reliable tell that the author described the scene instead.
 *   2. **The anchor is a cast placeholder** — `$actor`, `$target`, `$cast:*`. The
 *      referent should be the state object the band wrote
 *      (`trait.condition.exhausted`), not the mortal carrying it. Pointing at the
 *      person is what an author does when there is no state object to point at —
 *      and that is the deeper defect: the two nerve scars were backed by a bare
 *      `quintessence_shift`, so no word for their state existed to be written.
 *
 * **Scoped to categorised chips.** An uncategorised `shell_state` change is not
 * drawn as a `CATEGORY · NOUN` tag, so there is no sheet entry to be unreadable.
 *
 * **One exemption, and only one.** {@link CHIP_STATE_NOUN_REPUTATION_FORM} is
 * already core game vocabulary and its referent genuinely is the other party, so it
 * is lawful on both halves. Near-misses in the retrofit corpus (`standing with the
 * company`, `trust with the quartermaster`) are reported on purpose: they should
 * become the reputation form or the generic word, not a second spelling of it.
 *
 * **Gating since THR-1480.** This shipped warn-tier under THR-1472 — the
 * clamp-follows-the-corpus rule from `nudgeAuthoringConstants.ts`: the vertical slice
 * was migrated and the retrofit corpus was not, so gating then would have turned a
 * green corpus red for work ticketed elsewhere. THR-1480 drained all 57 findings, and
 * the clamp followed: it is now added as an `aftermath` violation in
 * {@link checkCompositionContract}, beside the two Law 56 clauses it sits next to in
 * an author's head. A rule left advisory past its corpus is re-broken for free.
 *
 * Read through {@link aftermathFaces} — the same walk clause 2 and
 * {@link chipsWithoutReferent} use, so all three describe the same corpus.
 */
export function chipStateNounWordingViolations(
  template: UnifiedActionTemplate,
): readonly string[] {
  const out: string[] = [];
  const reported = new Set<string>();

  for (const face of aftermathFaces(template)) {
    const where = face.band ? `${face.variantKey}/${face.band}` : face.variantKey;
    for (const change of face.changes) {
      if (reported.has(change.id)) continue;
      // Uncategorised changes are not drawn as a tag — nothing to read on a sheet.
      if (!change.category) continue;
      const noun = change.stateNoun;
      if (!noun) continue;
      // The reputation form is lawful on both halves of the rule.
      if (noun.text === CHIP_STATE_NOUN_REPUTATION_FORM) continue;

      const words = noun.text.trim().split(/\s+/).filter(Boolean);
      if (words.length > CHIP_STATE_NOUN_MAX_WORDS) {
        reported.add(change.id);
        out.push(
          `change '${change.id}' on ${where} names a scene phrase, not a state: `
            + `'${noun.text}' runs ${words.length} words (max ${CHIP_STATE_NOUN_MAX_WORDS}). `
            + 'A chip noun is a character-sheet word — cover the title and the overview, '
            + 'and the tag alone must still say what the mortal now has (THR-1472)',
        );
        continue;
      }

      const anchor = noun.entityId;
      if (anchor && (anchor === '$actor' || anchor === '$target' || anchor.startsWith('$cast:'))) {
        reported.add(change.id);
        out.push(
          `change '${change.id}' on ${where} anchors its noun to the carrier `
            + `('${anchor}'), not to the state the band wrote. Point \`stateNoun\` at the `
            + 'state object (a condition id, an item, an agreement); if none exists, the '
            + 'chip is claiming a state nothing named — write the condition (THR-1472)',
        );
      }
    }
  }
  return out;
}

/** One anchor a chip declares, with enough context to say where it was written. */
export interface DeclaredChipAnchor {
  /** The `EncounterAftermathChange` carrying it. */
  readonly changeId: string;
  /** `variantKey` or `variantKey/band` — the ending this declaration is reachable on. */
  readonly where: string;
  /** The concept reference itself, carrying `entityId`, `visualKind` and `tooltipId`. */
  readonly ref: EncounterAftermathConceptRef;
}

/**
 * THR-1212 — every anchor this template declares, for the seeded-world no-op gate.
 *
 * {@link chipAnchorViolations} answers *"could this declaration ever resolve"* and
 * throws the answer away; the no-op gate needs the declarations themselves, so it can
 * ask the harder question *"does it resolve in a world that actually exists"*. That is
 * the THR-1165 class: two `$cast:` sentinels passed every static check while the
 * caravan they named was never cast.
 *
 * Read through {@link aftermathFaces} — the same walk clause 2 and
 * {@link chipsWithoutReferent} use — for the reason stated on those two: a second walk
 * drifts, and two populations that stop describing the same corpus is this ticket's
 * own subject in miniature.
 *
 * **Deduped by `changeId::entityId`, not by `changeId`.** Faces overlap (a band that
 * authors no `changes` inherits the variant's), so the same declaration is reachable on
 * several endings and reporting it once is what an author acts on. But one change can
 * carry a `stateNoun` *and* several `concepts`, each naming a different object — those
 * are distinct anchors and collapsing them to the change would hide every anchor after
 * the first. Refs without an `entityId` are omitted: they declare no anchor, so there is
 * nothing for a resolver to be right or wrong about.
 */
export function declaredChipAnchors(
  template: UnifiedActionTemplate,
): readonly DeclaredChipAnchor[] {
  const out: DeclaredChipAnchor[] = [];
  const seen = new Set<string>();
  for (const face of aftermathFaces(template)) {
    const where = face.band ? `${face.variantKey}/${face.band}` : face.variantKey;
    for (const change of face.changes) {
      const declared = [change.stateNoun, ...(change.concepts ?? [])].filter(
        (ref): ref is EncounterAftermathConceptRef => ref !== undefined,
      );
      for (const ref of declared) {
        if (!ref.entityId) continue;
        const key = `${change.id}::${ref.entityId}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ changeId: change.id, where, ref });
      }
    }
  }
  return out;
}

/**
 * Effect kinds that write a **persistent consequence** to the person they name.
 *
 * Deliberately not "every effect that takes a `$cast:` field". An `intelligence`
 * record filed about a cast member is a note in someone's head and costs nothing
 * if the scene had no such person; a bond, a mark, an agreement, a membership or
 * a relocation is a durable fact written onto a specific someone, and writing it
 * onto the wrong someone — or onto nobody — is the failure {@link castTargetViolations}
 * exists to catch.
 */
export const CAST_TARGET_PERSISTENT_KINDS: ReadonlySet<string> = new Set([
  'bond_change',
  'hidden_mark',
  'attachment_grant',
  'membership_change',
  'agent_relocation',
]);

/** Effect fields that name the *person* a persistent consequence is written onto. */
const CAST_TARGET_FIELDS = ['withAgentId', 'targetAgentId', 'counterpartyId'] as const;

/**
 * THR-1165 — a persistent consequence must name a cast member the scene actually casts.
 *
 * `$cast:<key>` binds through `action.supportBindings`, produced from the template's
 * `supportBundle` at spawn. Two distinct ways that can come to nothing, and the
 * corpus contained only the second, which is why the first alone would have reported
 * green over the whole defect:
 *
 * 1. **The key is not declared at all.** The sentinel resolves to `undefined`, the
 *    effect no-ops down its invalid-target path, and nothing says so. Zero templates
 *    were in this state when the rule was written — the gate is a guard, not a sweep.
 *
 * 2. **The key is declared, but only as ambient scenery.** This is the one that bit.
 *    `withDefaultSupportBundle` merges a setting-class cast onto any template that
 *    declares no bundle of its own, and *every* default spec is `delivery: 'pre-seeded'`
 *    — bind-only by design (`default-support-bundles.ts`: "defaults are bind-only").
 *    A bind-only spec attaches an NPC the world already put there and materializes
 *    nobody, so the binding exists only when a matching role happens to stand at the
 *    location. Measured on seed 42, `encounter.slice.riders_behind_caravan` spawned
 *    with `supportBindings: []` and its `bond_change` wrote nothing.
 *
 * **And when it does bind, it binds the scenery.** That is the sharper half. The
 * wayside default's `keeper` is a hermit named "Wayside Keeper"; the urban default's
 * `trader` is a "Market Trader". So `hidden_mark` labelled *"Sells deeds to land that
 * was never his"* aimed at `$cast:trader` does not mark the swindler the scene is
 * about — it brands whichever honest merchant was standing in the square. A write
 * that lands on the wrong person is worse than one that lands nowhere.
 *
 * The rule therefore asks for a spec that *produces* the person: a materializing
 * delivery, which the template must declare itself. Fictionally that is also the
 * right shape — the subject of a scene is cast by the scene, not borrowed from the
 * furniture.
 */
export function castTargetViolations(template: UnifiedActionTemplate): readonly string[] {
  const out: string[] = [];
  const specByKey = new Map((template.supportBundle ?? []).map(spec => [spec.key, spec]));
  const reported = new Set<string>();

  for (const face of aftermathFaces(template)) {
    const where = face.band ? `${face.variantKey}/${face.band}` : face.variantKey;
    for (const reaction of face.reactions) {
      for (const effect of reaction.effects ?? []) {
        const kind = (effect as { kind?: string }).kind;
        if (!kind || !CAST_TARGET_PERSISTENT_KINDS.has(kind)) continue;

        for (const field of CAST_TARGET_FIELDS) {
          const value = (effect as unknown as Record<string, unknown>)[field];
          if (typeof value !== 'string' || !value.startsWith(ANCHOR_SENTINEL_CAST_PREFIX)) continue;
          const key = value.slice(ANCHOR_SENTINEL_CAST_PREFIX.length);

          // One report per (reaction, effect kind, field, key) — the same effect is
          // reachable from several faces when a band inherits its variant's reactions.
          const dedupe = `${reaction.id}|${kind}|${field}|${key}`;
          if (reported.has(dedupe)) continue;

          const spec = specByKey.get(key);
          if (!spec) {
            reported.add(dedupe);
            out.push(
              `reaction '${reaction.id}' on ${where}: ${kind}.${field} names '${value}', `
                + 'which this template\'s supportBundle does not declare — the sentinel '
                + 'resolves to nothing and the write silently never lands',
            );
            continue;
          }
          if (spec.kind !== 'actor') {
            reported.add(dedupe);
            out.push(
              `reaction '${reaction.id}' on ${where}: ${kind}.${field} names '${value}', `
                + `which is a '${spec.kind}' spec — a persistent consequence needs a person`,
            );
            continue;
          }
          if (spec.delivery === 'pre-seeded') {
            reported.add(dedupe);
            out.push(
              `reaction '${reaction.id}' on ${where}: ${kind}.${field} names '${value}', `
                + `a bind-only 'pre-seeded' spec (role '${spec.supportRole}'). It binds an NPC `
                + 'the world already placed and materializes none, so the write lands only when '
                + 'that role happens to stand there — and when it does, it lands on ambient '
                + 'scenery rather than the scene\'s subject. Declare a materializing spec for '
                + 'the person this consequence is actually about',
            );
          }
        }
      }
    }
  }
  return out;
}

/** Actor specs in the resolved support bundle — cast, as opposed to places. */
function castSpecs(template: UnifiedActionTemplate): readonly EncounterSupportSpec[] {
  return (template.supportBundle ?? []).filter(spec => spec.kind === 'actor');
}

/**
 * Whether the template carries a reward draw or a persistent consequence.
 *
 * Two authoring routes, either sufficient: a `rewardPool` recipe on a step's
 * outcome metadata, or an aftermath effect that leaves something behind.
 */
function hasReward(template: UnifiedActionTemplate): boolean {
  if (hasRewardPoolRecipe(template)) return true;
  return allAftermathEffects(template).some(e => PERSISTENT_EFFECT_KINDS.has(e.kind));
}

/**
 * Whether any step outcome carries a `rewardPool` recipe.
 *
 * Split out of {@link hasReward} because the consequence draw needs this half
 * alone: a `rewardPool` is the pre-`reward_draw` authoring route to a possession,
 * so it satisfies the `possession` family, while the persistent-effect half of
 * `hasReward` says nothing about which family was wired.
 */
function hasRewardPoolRecipe(template: UnifiedActionTemplate): boolean {
  // Branch arms included (THR-1273) — a fork may author its draw on one side only.
  for (const step of allRunnableSteps(template)) {
    if (step.successMetadata?.rewardPool || step.failureMetadata?.rewardPool) return true;
  }
  return false;
}

/**
 * The game systems this encounter actually connects to.
 *
 * Counted from what is authored, never from what is declared: an encounter that
 * *names* a faction in prose but touches no faction surface has not connected to
 * the faction system, and a quota that counted prose would be satisfiable by
 * writing the word.
 */
export function systemConnections(
  template: UnifiedActionTemplate,
): readonly SystemConnection[] {
  const effects = allAftermathEffects(template);
  const changes = allAftermathChanges(template);
  const found = new Set<SystemConnection>();

  if (castSpecs(template).length > 0) found.add('cast');
  if (hasReward(template)) found.add('rewards');
  // THR-1518 — an appointment seed earns `appointments` *in place of* `seeds`,
  // not beside it. The plan's ceiling: an appointment is worth two of the
  // quota's three at most (`appointments` + `content_query` when its missed
  // branch is a query), the same as a query seed today (`seeds` + `content_query`).
  // Counting it as `seeds` too would make one effect worth the whole quota, and a
  // quota one effect can satisfy is not a quota.
  if (effects.some(e => e.kind === 'encounter_seed' && !isAppointmentSeed(e))) found.add('seeds');
  if (effects.some(isAppointmentSeed)) found.add('appointments');
  if (effects.some(e => CONDITION_EFFECT_KINDS.has(e.kind))) found.add('conditions');

  // THR-1489 — the content query as a counted connection.
  //
  // **The double count is the mechanism, not an oversight.** A seed carrying a
  // query scores both `seeds` and `content_query`, so it is worth two of the
  // quota's three where a seed naming a literal id is worth one. That is
  // deliberate: THR-1481's kill criterion is that the primitive dies by never
  // being reached for, and a quota that priced the query identically to the
  // literal would give an author no reason to prefer it. The cheaper route *is*
  // the incentive. What it costs is that a template can reach quota with two
  // authored systems instead of three, which is the trade the slice accepts —
  // and the brief die's floor (`query_prize`) is the other half, so reaching for
  // the query is rolled rather than merely rewarded.
  //
  // Counted off an explicit `ContentQuery` literal only. A legacy
  // `RewardPoolRecipe` *projects* onto a query at resolution time (slice 3), but
  // it is not authored as one, and counting it would hand the new key to the
  // whole legacy corpus on day one — which would make the census measure
  // nothing and the "new factory output required to carry it" rule unenforceable.
  //
  // THR-1518 — an appointment's *missed* branch is a seed too, so a query there
  // counts (`seedRunsQuery`). The Crossroads' missed branch is `#crossroads_debt`.
  if (effects.some(seedRunsQuery)) {
    found.add('content_query');
  }

  const reputationChange = changes.some(
    c => c.kind === 'reputation' || c.kind === 'reputation_tally' || c.kind === 'faction_reputation',
  );
  if (reputationChange || effects.some(e => REPUTATION_EFFECT_KINDS.has(e.kind))) {
    found.add('reputation');
  }

  const factionCast = castSpecs(template).some(
    spec => spec.kind === 'actor' && spec.factionDefId !== undefined,
  );
  const factionChange = changes.some(c => c.kind === 'faction_reputation');
  if (factionCast || factionChange || effects.some(e => FACTION_EFFECT_KINDS.has(e.kind))) {
    found.add('factions');
  }

  return SYSTEM_CONNECTIONS.filter(s => found.has(s));
}

// ─── Where a connection is authored (THR-1132) ───────────────────────

/**
 * The three places a system connection can be authored, relative to one run.
 *
 * {@link systemConnections} answers "does this template touch the seed system
 * *at all*" — the right question for Stage 3, which reads a template and never
 * runs it. Stage 4 runs it, and a run reaches exactly one outcome band and picks
 * at most one reaction, so the same union answer over-promises there: a seed
 * authored on `critical_failure` cannot arrive on a run that rolled
 * `success_at_cost`, and one riding a reaction cannot arrive until somebody
 * picks it.
 *
 * Reporting that absence as a *failure* is what THR-1132 measured: on unmodified
 * `main` the six slice templates scored 0 proved / 6 failed with every ✗ of this
 * shape. So the live proof asks this narrower question instead, and the two
 * consumers keep sharing one walk of the template — a second hand-rolled
 * "where is this authored" predicate is exactly the drift the module's header
 * warns about.
 */
export interface SystemSurface {
  /** Authored where this run's band reaches it without a reaction pick. */
  readonly unconditional: boolean;
  /**
   * Ids of the reactions carrying this connection on a band this run can reach.
   *
   * Ids rather than a flag, because a run applies exactly *one* reaction: a seed
   * on `leave_them_to_it` is unreachable on a run that picked `pay_them_back`,
   * and a boolean cannot tell those apart. Sorted, so the set reads identically
   * regardless of authoring order (NFP #3).
   */
  readonly reactionIds: readonly string[];
  /** Authored on some outcome band other than the one this run rolled. */
  readonly otherBand: boolean;
  /**
   * Authored in step-outcome metadata on a side its step did not take this run
   * (THR-1693) — a `successMetadata` write on a step that failed, a
   * `failureMetadata` write on one that succeeded, or either on a step the run
   * never reached. Only ever set when the caller passes the run's step outcomes;
   * without them step metadata stays band-agnostic, as it always was.
   */
  readonly otherStepSide: boolean;
}

/** Which side of a step's outcome a piece of step metadata fires on. */
interface StepSide {
  /** The step's index in `template.steps` — the index `stepOutcomes` is parallel to. */
  readonly index: number;
  readonly side: 'success' | 'failure';
}

/** One authored effect or change, tagged with where it sits. */
interface LocatedAuthoring {
  readonly systems: readonly SystemConnection[];
  /** The reaction carrying it, or `undefined` when it fires without a pick. */
  readonly reactionId?: string;
  /** `undefined` = variant-level, so every band reaches it. */
  readonly band?: UnifiedActionOutcome;
  /**
   * The condition-effect kinds this entry contributes, when it contributes any.
   *
   * The `systems` list alone cannot tell an *additive* condition write from a
   * *removal* — both contribute `'conditions'`. `undefined` on a
   * `'conditions'` entry means the contribution is an authored aftermath
   * `change`, which states outright that a trait moved.
   */
  readonly conditionKinds?: readonly string[];
  /** Authored in a step's `failureMetadata`, so it fires only if that step failed. */
  readonly fromFailureMetadata?: boolean;
  /** Authored in step-outcome metadata: the step and the side it fires on (THR-1693). */
  readonly stepSide?: StepSide;
}

/**
 * Whether an effect kind promises a persistent consequence.
 *
 * Exported so the live proof can look for the *right* arrival evidence: a
 * `favor_creation` lands as a graph edge and a trace, never as an `item` or
 * `trait` change, so a stage that reads only `aftermathSummary.changes` reports
 * an arrived reward as missing (THR-1132).
 */
export function isPersistentEffectKind(kind: string): boolean {
  return PERSISTENT_EFFECT_KINDS.has(kind);
}

/**
 * Whether an effect kind *adds* a condition, as opposed to lifting one.
 *
 * Exported for the same reason as {@link isPersistentEffectKind}: a condition
 * promised as an aftermath *effect* lands on the effect's own trace and leaves
 * `aftermathSummary.changes` untouched, so a stage reading only the authored
 * changes reports an arrived condition as missing (THR-1132's lesson, which was
 * applied to rewards and never to conditions — THR-1221).
 *
 * `remove_condition` is deliberately excluded. It traces `success: true` having
 * removed zero edges when the target carries nothing, so counting it as arrival
 * evidence would let a no-op launder itself into a pass.
 */
export function isAdditiveConditionEffectKind(kind: string): boolean {
  return CONDITION_EFFECT_KINDS.has(kind) && kind !== 'remove_condition';
}

/** Which connections one effect contributes. Mirrors {@link systemConnections}'s arms. */
function systemsOfEffect(effect: EncounterAftermathReactionEffect): readonly SystemConnection[] {
  const out: SystemConnection[] = [];
  if (PERSISTENT_EFFECT_KINDS.has(effect.kind)) out.push('rewards');
  if (effect.kind === 'encounter_seed' && !isAppointmentSeed(effect)) out.push('seeds');
  if (isAppointmentSeed(effect)) out.push('appointments');
  // Same predicate as `systemConnections`'s arm, so the Stage 3 union answer and
  // the Stage 4 per-band answer cannot disagree about whether a query is here.
  if (seedRunsQuery(effect)) out.push('content_query');
  if (CONDITION_EFFECT_KINDS.has(effect.kind)) out.push('conditions');
  if (REPUTATION_EFFECT_KINDS.has(effect.kind)) out.push('reputation');
  if (FACTION_EFFECT_KINDS.has(effect.kind)) out.push('factions');
  return out;
}

/** Which connections one aftermath change contributes. */
function systemsOfChange(change: EncounterAftermathChange): readonly SystemConnection[] {
  const out: SystemConnection[] = [];
  if (change.kind === 'item' || change.kind === 'trait') out.push('rewards');
  if (change.kind === 'trait') out.push('conditions');
  if (
    change.kind === 'reputation'
    || change.kind === 'reputation_tally'
    || change.kind === 'faction_reputation'
  ) {
    out.push('reputation');
  }
  if (change.kind === 'faction_reputation') out.push('factions');
  return out;
}

/** Every authored effect and change, tagged with its band and reaction provenance. */
function locatedAuthoring(template: UnifiedActionTemplate): readonly LocatedAuthoring[] {
  const out: LocatedAuthoring[] = [];
  const push = (
    systems: readonly SystemConnection[],
    reactionId?: string,
    band?: UnifiedActionOutcome,
    tags?: { conditionKinds?: readonly string[]; fromFailureMetadata?: boolean; stepSide?: StepSide },
  ): void => {
    if (systems.length > 0) out.push({ systems, reactionId, band, ...tags });
  };

  /** Tags one effect with its condition kind, so a removal is distinguishable. */
  const effectTags = (
    effect: EncounterAftermathReactionEffect,
    fromFailureMetadata = false,
  ): { conditionKinds?: readonly string[]; fromFailureMetadata?: boolean } =>
    CONDITION_EFFECT_KINDS.has(effect.kind)
      ? { conditionKinds: [effect.kind], fromFailureMetadata }
      : { fromFailureMetadata };

  for (const variant of aftermathVariants(template)) {
    // Same `?? []` guard as `allAftermathChanges`, for the same reason: the red
    // baseline lets a mis-shaped variant compile with no `changes` (THR-1054).
    for (const change of variant.changes ?? []) push(systemsOfChange(change));
    for (const reaction of variant.reactions ?? []) {
      for (const effect of reaction.effects) {
          push(systemsOfEffect(effect), reaction.id, undefined, effectTags(effect));
        }
    }
    for (const [band, override] of Object.entries(variant.byOutcome ?? {})) {
      const outcome = band as UnifiedActionOutcome;
      for (const change of override?.changes ?? []) {
        push(systemsOfChange(change), undefined, outcome);
      }
      for (const reaction of override?.reactions ?? []) {
        for (const effect of reaction.effects) {
            push(systemsOfEffect(effect), reaction.id, outcome, effectTags(effect));
          }
      }
    }
  }

  // Step-outcome metadata (THR-783) fires with the step rather than with an
  // aftermath pick, so it needs no reaction id. Whether it is *band*-agnostic is
  // a separate question, and the answer is "usually, but not always" — this
  // comment previously said "unconditional and band-agnostic", which is false in
  // one provable case and cost a false positive (THR-1221).
  //
  // The subtlety: `failureMetadata` fires on that STEP's own outcome, while the
  // band is the ACTION's aggregate. `computeFinalActionOutcome` returns
  // `success_at_cost` whenever any step failed, so on a `continue_weakened` step
  // a failure both fires `failureMetadata` *and* lands on a success-side band.
  // Tagging that to the failure bands would be wrong. Symmetrically, a step can
  // succeed while a later one fails, so `successMetadata` reaches failure bands.
  // Band-agnostic is therefore the correct default and stays.
  //
  // The one provable exception: when a step declares `fail_action`, a failure
  // there resolves the action immediately (`unifiedActionLifecycle.ts:177-190`),
  // so that metadata can only ever be read on a failure-side band. Tagging it is
  // a TIGHTENING — it can move a system from `unconditional` to `otherBand` for a
  // success-side run, never the reverse — so it cannot launder a missing write
  // into a pass. It is also the only case where the implication actually holds.
  const failureOnlyBands = FAILURE_BANDS;
  // Branch arms included (THR-1273). The band tagging below reads `failBehavior`
  // off the arm that actually runs, which is the arm's own field — a fork may
  // declare `fail_action` on one side and not the other.
  //
  // Every step-metadata entry also records its step index and side (THR-1693), so
  // a caller holding the run's `stepOutcomes` can scope it to the side the step
  // actually took. Branch arms share their fork's index: whichever arm ran, its
  // outcome is `stepOutcomes[index]`.
  for (const { step, index } of runnableStepSites(template.steps)) {
    const onSuccess: StepSide = { index, side: 'success' };
    const onFailure: StepSide = { index, side: 'failure' };
    for (const effect of step.successMetadata?.effects ?? []) {
      push(systemsOfEffect(effect), undefined, undefined, { ...effectTags(effect), stepSide: onSuccess });
    }
    const failureResolvesAction = step.failBehavior === 'fail_action';
    for (const effect of step.failureMetadata?.effects ?? []) {
      const tags = { ...effectTags(effect, true), stepSide: onFailure };
      if (failureResolvesAction) {
        for (const band of failureOnlyBands) push(systemsOfEffect(effect), undefined, band, tags);
      } else {
        push(systemsOfEffect(effect), undefined, undefined, tags);
      }
    }
    if (step.successMetadata?.rewardPool) push(['rewards'], undefined, undefined, { stepSide: onSuccess });
    if (step.failureMetadata?.rewardPool) {
      if (failureResolvesAction) {
        for (const band of failureOnlyBands) push(['rewards'], undefined, band, { stepSide: onFailure });
      } else {
        push(['rewards'], undefined, undefined, { stepSide: onFailure });
      }
    }
  }

  return out;
}

/**
 * Whether no condition write this run could reach was in a position to fire.
 *
 * {@link systemSurfacesForOutcome} narrows "authored anywhere" to "authored
 * where this run's band and reaction reach it", which is the right question for
 * every other claim. For conditions it is still too generous, in two ways that
 * both report correct engine behaviour as a missing write:
 *
 * - **A removal is not a promise.** `remove_condition` lifts a condition *if the
 *   target carries one*, and traces `success: true` having removed zero edges
 *   when it does not. Nothing is owed, so nothing can be missing.
 * - **`failureMetadata` fires on its own step's failure.** On a
 *   `continue_weakened` step that write is correctly band-agnostic — a failed
 *   step still lands on a success-side band — but a history in which *no* step
 *   failed provably never fired it. Which step outcomes a run rolled is runtime
 *   knowledge, so the caller passes `anyStepFailed` in.
 *
 * THR-1221 measured this on `encounter.border.toll_of_blades`: seed 42 rolls a
 * pure `near_miss` history, which aggregates to `success_at_cost` without any
 * step failing, so the `exhausted` mint on step 1 never fired and the reaction's
 * `remove_condition` correctly found nothing to lift. Every condition write the
 * run could reach was one of those two cases, and the claim read the pair as an
 * undelivered promise.
 *
 * This is a **tightening**: it only ever moves a claim from asserted to skipped,
 * and only when *every* reachable write is unassertable — one reachable
 * `apply_condition` on a fired path returns `false` and keeps the claim strict.
 *
 * Returns `false` when no condition write is reachable at all; the caller's own
 * scope check already reports that case, and answering `true` would let
 * "nothing authored" borrow this skip's reason.
 */
export function reachableConditionWritesCannotFire(
  template: UnifiedActionTemplate,
  outcome: UnifiedActionOutcome | undefined,
  appliedReactionId: string | undefined,
  anyStepFailed: boolean,
): boolean {
  let sawReachable = false;
  for (const entry of locatedAuthoring(template)) {
    if (!entry.systems.includes('conditions')) continue;
    const reachesBand = entry.band === undefined || outcome === undefined || entry.band === outcome;
    if (!reachesBand) continue;
    // A reaction-borne write is reachable only when this run picked that reaction.
    if (entry.reactionId !== undefined && entry.reactionId !== appliedReactionId) continue;
    sawReachable = true;

    // `undefined` kinds = an authored `change`, which states a trait moved.
    const additive = entry.conditionKinds === undefined
      || entry.conditionKinds.some(isAdditiveConditionEffectKind);
    if (!additive) continue;                            // removal — promises nothing
    if (entry.fromFailureMetadata === true && !anyStepFailed) continue;  // never fired
    return false;                                       // could have fired — assert it
  }
  return sawReachable;
}

/**
 * Whether a step-metadata entry fired on the step outcomes a run recorded.
 *
 * Mirrors the engine's own selector (`getStepOutcomeMetadata` in
 * `unifiedActionResolution.ts`): `isStepSuccess` picks `successMetadata`, and it
 * counts `near_miss` and `success_at_cost` as success; anything else picks
 * `failureMetadata`. A step with no recorded outcome never ran — a `fail_action`
 * failure earlier ended the action — so neither side fired.
 */
function stepSideFired(stepSide: StepSide, stepOutcomes: readonly StepOutcome[]): boolean {
  const outcome = stepOutcomes[stepSide.index];
  if (outcome === undefined) return false;
  return isStepSuccess(outcome) === (stepSide.side === 'success');
}

/**
 * Where each system connection is authored, relative to the band a run rolled.
 *
 * `outcome === undefined` (the run never resolved) collapses to the union
 * answer: nothing is `otherBand` when there is no band to be other than, which
 * keeps an unresolved run reporting the same failures it does today rather than
 * excusing them.
 *
 * `stepOutcomes` (THR-1693) scopes step-outcome metadata to the side each step
 * actually took. Without it a `successMetadata` reward reads as owed on a run
 * whose step failed — at journeyman/expert difficulty the proof ascendant loses
 * most natural runs, so the live proof reported 3/6, 2/6 and 4/6 of a batch
 * failed when every block arrived on its path (impediment rows 1111, 1113,
 * 1118). Like the `fail_action` band tagging this is a **tightening**: it only
 * moves an entry from reachable to `otherStepSide`, never the reverse, and a
 * write the step's own outcome did select stays reachable and asserted.
 * Omitted, the answer is exactly what it was before.
 *
 * A connection can be authored in several places at once — the returned flags
 * are independent, not a partition.
 */
export function systemSurfacesForOutcome(
  template: UnifiedActionTemplate,
  outcome: UnifiedActionOutcome | undefined,
  stepOutcomes?: readonly StepOutcome[],
): Readonly<Record<SystemConnection, SystemSurface>> {
  interface MutableSurface {
    unconditional: boolean;
    reactionIds: Set<string>;
    otherBand: boolean;
    otherStepSide: boolean;
  }
  const building = {} as Record<SystemConnection, MutableSurface>;
  for (const system of SYSTEM_CONNECTIONS) {
    building[system] = {
      unconditional: false,
      reactionIds: new Set(),
      otherBand: false,
      otherStepSide: false,
    };
  }

  for (const entry of locatedAuthoring(template)) {
    const reachesThisRun = entry.band === undefined || outcome === undefined || entry.band === outcome;
    const stepFired = entry.stepSide === undefined
      || stepOutcomes === undefined
      || stepSideFired(entry.stepSide, stepOutcomes);
    for (const system of entry.systems) {
      if (!reachesThisRun) {
        building[system].otherBand = true;
      } else if (!stepFired) {
        building[system].otherStepSide = true;
      } else if (entry.reactionId !== undefined) {
        building[system].reactionIds.add(entry.reactionId);
      } else {
        building[system].unconditional = true;
      }
    }
  }

  // Cast is neither band- nor reaction-scoped: a support bundle is prepared at
  // stage time, before any roll. It reports as unconditional so a caller reading
  // this record uniformly gets today's answer for it.
  if (castSpecs(template).length > 0) building.cast.unconditional = true;
  if (castSpecs(template).some(spec => spec.kind === 'actor' && spec.factionDefId !== undefined)) {
    building.factions.unconditional = true;
  }

  const surfaces = {} as Record<SystemConnection, SystemSurface>;
  for (const system of SYSTEM_CONNECTIONS) {
    surfaces[system] = {
      unconditional: building[system].unconditional,
      reactionIds: [...building[system].reactionIds].sort(),
      otherBand: building[system].otherBand,
      otherStepSide: building[system].otherStepSide,
    };
  }
  return surfaces;
}

// ─── The contract ────────────────────────────────────────────────────

/**
 * Run every Composition Contract block over one template.
 *
 * Returns a report whose `violations` is empty iff the template is
 * composition-complete. Ordered by block, most structural first, so a fix list
 * reads top-down.
 *
 * Never throws (NFP #4): a malformed template produces violations, not an
 * exception, because this runs in CI over content authored by agents.
 */
export function checkCompositionContract(
  template: UnifiedActionTemplate,
): CompositionReport {
  const violations: CompositionViolation[] = [];
  const add = (block: CompositionBlock, message: string): void => {
    violations.push({
      templateId: template.id,
      block,
      message,
      planSection: PLAN_SECTION[block],
    });
  };

  // ─── Steps ─────────────────────────────────────────────────────────
  // The count is over *positions* the player traverses, so a branch counts once
  // however many arms it has — the player runs exactly one of them (THR-1273).
  // `plainSteps` counted zero for a branch position, which understated every
  // fork by one and let a 4-position fork read as 3.
  const positions = (template.steps ?? []).length;
  if (positions < COMPOSITION_STEPS_MIN || positions > COMPOSITION_STEPS_MAX) {
    add(
      'steps',
      `${positions} step position(s), outside ${COMPOSITION_STEPS_MIN}–${COMPOSITION_STEPS_MAX}`,
    );
  }
  // Quality is per *arm*: reach, difficulty and prose live on the concrete step,
  // and a branch node carries none of them, so a walk that skipped branches left
  // every arm of every fork unchecked.
  for (const { step, label } of runnableStepSites(template.steps)) {
    if (!step.reach) add('steps', `${label} declares no reach`);
    if (typeof step.difficulty !== 'number') add('steps', `${label} declares no difficulty`);
    if (!step.narrativeTemplate?.trim()) add('steps', `${label} has no narrativeTemplate`);
  }

  // ─── Hand (delegated) ──────────────────────────────────────────────
  // `checkNudgeHand` returns a single `no-hand` violation for a template with no
  // nudge-bearing step, which is exactly the contract's answer too: a factory
  // encounter owes a hand. Deliberately *not* re-stated here.
  for (const violation of checkNudgeHand(template)) add('hand', violation);
  // THR-1247 — the composed-hand rules for a step that declares a `deal`. Adds
  // nothing for a template with no declaration, which is every shipped one; on a
  // composed step it owns the whole-hand rules `checkNudgeHand` stands down from.
  for (const violation of checkComposedHand(template)) add('hand', violation);

  // ─── Setting envelope (delegated) ──────────────────────────────────
  for (const problem of validateSettingEnvelope(template)) add('setting', problem);
  if ((template.settings?.length ?? 0) === 0) {
    add('setting', 'declares no `settings` — the envelope is what binds cast and openings');
  }

  // ─── Cast (ruling 6) ───────────────────────────────────────────────
  // The binding is mandatory; `{cast:*}` tokens are not. Christian's ruling:
  // authors write role-voiced prose ("the keeper waits…"), and the template must
  // declare the binding that makes her a real spawned person — portrait, cast
  // strip, click, persistence. Tokens are the tool for spots where the generated
  // name earns something, not a requirement everywhere.
  //
  // Read off the *resolved* bundle, so an `encounter.*` family default satisfies
  // this exactly as an explicit bundle does (THR-1044). `UNIFIED_ACTION_TEMPLATES`
  // applies `withDefaultSupportBundle` at assembly, so a template read from the
  // live catalog carries whichever it resolved to.
  const cast = castSpecs(template);
  if (cast.length === 0) {
    add(
      'cast',
      'no actor support binding — declare a `supportBundle` actor spec, or an '
        + '`encounter.*` id whose setting class carries a family default',
    );
  }

  // A `{cast:<key>}` token that names no spec strips silently at render, so the
  // sentence loses its person and nothing surfaces. Check declaration, which is
  // the whole guarantee the resolver offers (THR-696).
  const castKeys = new Set((template.supportBundle ?? []).map(spec => spec.key));
  for (const { text, where } of authoredProse(template)) {
    for (const match of text.matchAll(/\{cast:([A-Za-z0-9_.-]+)\}/gu)) {
      const key = match[1];
      if (!castKeys.has(key)) {
        add('cast', `${where}: {cast:${key}} names no key in the support bundle`);
      }
    }
  }

  // ─── Rewards / penalties ───────────────────────────────────────────
  if (!hasReward(template)) {
    add(
      'rewards',
      'nothing persists — author a `rewardPool` draw on a step outcome, or an '
        + 'aftermath effect that leaves something behind (spawn_artifact, a condition, a seed, …)',
    );
  }

  // ─── Aftermath ─────────────────────────────────────────────────────
  const variants = aftermathVariants(template);
  const bands = authoredBands(template);
  if (variants.length === 0) {
    add('aftermath', 'no `aftermathConfig` — the encounter has no authored ending');
  } else {
    if (bands.length < COMPOSITION_BYOUTCOME_MIN_BANDS) {
      add(
        'aftermath',
        `authors ${bands.length} outcome band(s), under the floor of `
          + `${COMPOSITION_BYOUTCOME_MIN_BANDS} (success / failure / one extreme)`,
      );
    }
    if (!bands.some(b => SUCCESS_BANDS.includes(b))) {
      add('aftermath', 'no success-side band — the encounter has no authored win');
    }
    if (!bands.some(b => FAILURE_BANDS.includes(b))) {
      add('aftermath', 'no failure-side band — the encounter has no authored loss');
    }
    if (!bands.some(b => EXTREME_BANDS.includes(b))) {
      add(
        'aftermath',
        'no extreme band — author at least one of '
          + `${EXTREME_BANDS.join(', ')}; the tails are the endings a playthrough never reaches`,
      );
    }
    for (const [index, variant] of variants.entries()) {
      if (!variant.overview?.trim()) add('aftermath', `variant ${index} has no overview`);
    }
  }

  // An anchor per change (Law 2). Plan §1's Aftermath row.
  //
  // THR-1053 settled this against the shipped renderer. The rule used to demand
  // `concepts` specifically, on the stated ground that Law 2 wants every named
  // game concept reachable. `buildAftermathConsequences.ts` does not support that
  // ground, in three readings taken off the code rather than from the plan:
  //
  //   1. `link(id, enrich(body))` runs **unconditionally** on the change's
  //      `detail` (`:660,:666`) — never gated on `concepts`. So the linker
  //      already delivers reachability for every entity it can resolve.
  //   2. `applyConceptDecorations` returns the paragraph untouched when
  //      `concepts` is absent (`:537`), and the module doc calls both paths
  //      fail-open by design (`:78-82`).
  //   3. The chip's icon tile is driven by `stateNoun`; `concepts` is only its
  //      fallback (`:668-670`). A rule naming just the fallback is the contract
  //      disagreeing with the code it governs.
  //
  // What `concepts` actually buys is narrower than Law 2 compliance: per its own
  // doc it decorates the *derived* vocabulary — reaches, standing, factions,
  // rewards — "that no scan could find", and leaves any segment the linker
  // already claimed alone. So demanding it on every change asks an author either
  // to re-declare what the linker decorates, or to invent a concept for a
  // sentence that names none ("Jorun walks with her now" names no vocabulary at
  // all). That is mechanism for its own sake, and it failed all 191 templates.
  //
  // **Why this narrows rather than deletes.** Law 56 clause 2
  // ({@link chipAnchorViolations}) excludes the chip that declares *neither*
  // anchor, explicitly "because … the `concepts` rule plus the composition
  // ratchet already hold those templates". Delete this rule and that exclusion
  // becomes a hole: nothing would require a chip to say what it points at. So
  // the floor stays and only its shape changes — declare an anchor, either one —
  // which is also the renderer's own precedence order.
  //
  // **Ruling 3 (no exemptions) is untouched.** That ruling forbids an exemption
  // *mechanism* — a per-template opt-out. Every template is still measured by
  // this same predicate; none gets an escape hatch.
  for (const change of allAftermathChanges(template)) {
    const anchors = (change.stateNoun ? 1 : 0) + (change.concepts?.length ?? 0);
    if (anchors === 0) {
      add(
        'aftermath',
        `change '${change.id}' declares no anchor (Law 2) — give it a \`stateNoun\` `
          + 'naming the state that changed, or a `concepts` entry for vocabulary the '
          + 'narrative linker cannot reach on its own',
      );
    }
  }

  // Per-chip backing (Law 56). Resolved per *face*, not unioned across the
  // template — see `chipBackingViolations`.
  for (const violation of chipBackingViolations(template)) add('aftermath', violation);

  // Law 56 clause 2 (THR-1164). Reported under the same block as clause 1 — an
  // author fixing an ending's chips wants both halves in one list.
  for (const violation of chipAnchorViolations(template)) add('aftermath', violation);

  // THR-1130 — Law 13's half of the same pin. Clause 2 above asks whether the
  // chip's referent is real; this asks whether the player can ever look the
  // reported quantity up. Both failures produce a chip that tells the player
  // nothing they can act on, so they belong in the same block.
  for (const violation of chipVisibilityParityViolations(template)) add('aftermath', violation);

  // THR-1165 — the write's *target*, as opposed to the chip's referent. Same block
  // again: a chip anchored to `$cast:x` and a bond written to `$cast:x` fail together
  // and are fixed by the same spec.
  for (const violation of castTargetViolations(template)) add('aftermath', violation);

  // THR-1480 — promoted from the warn channel now that the corpus is drained.
  // Clause 2 above asks whether the referent *resolves*; this asks whether the noun
  // is *readable*, so it belongs beside its siblings rather than in a report nobody
  // fails on. The clamp follows the corpus (`nudgeAuthoringConstants.ts`): THR-1472
  // shipped this warn-tier with 57 findings standing, because gating then would have
  // turned a green corpus red for work ticketed elsewhere. That work is this ticket,
  // the findings are zero, and a rule left advisory past its corpus is a rule the
  // next author re-breaks for free.
  for (const violation of chipStateNounWordingViolations(template)) add('aftermath', violation);

  // ─── Systems quota ─────────────────────────────────────────────────
  const systems = systemConnections(template);
  if (systems.length < COMPOSITION_SYSTEMS_QUOTA_MIN) {
    add(
      'systems',
      `connects to ${systems.length} game system(s) `
        + `[${systems.join(', ') || 'none'}], under the quota of ${COMPOSITION_SYSTEMS_QUOTA_MIN}`,
    );
  }

  // THR-1518 — both branches or a composition error. An appointment with no
  // missed branch is the cutscene-with-a-walk the director's ruling forbids
  // (*a meeting that cannot be missed is not a promise*). The seed-liveness gate
  // (`appointment_missing_branch`, THR-1479) already fails `check:encounter` on
  // it; this is the same rule where an author reads the composition report, and
  // it earns the `appointments` key back — a template cannot reach quota on a
  // half-authored appointment.
  for (const effect of allAftermathEffects(template)) {
    if (!isAppointmentSeed(effect) || effect.kind !== 'encounter_seed') continue;
    const missed = effect.appointment?.missed;
    if (missed && (missed.templateId || missed.query)) continue;
    add(
      'systems',
      `appointment seed '${effect.seedLabel}' authors no missed branch — a meeting that `
        + 'cannot be missed is not a promise; give `appointment.missed` a gated literal '
        + 'or a query, authored with the parent (THR-1479)',
    );
  }

  // ─── Images ────────────────────────────────────────────────────────
  // Resolve, don't trust. A card whose `imageTag` names no library row falls
  // back to the category generic at render — silently, so the art an author
  // believed they picked is simply never seen.
  //
  // Narrowed against plan §1 on purpose: the plan's row reads "step illustration
  // tag + card art tags", and there is no step-level image field in
  // `ActionStep` — only `UnifiedActionTemplate.illustrationUrl` (a path, not a
  // library id). So the checkable rule is card tags resolving, plus a declared
  // `illustrationUrl` being public-absolute. Requiring an illustration to exist
  // is a content requirement, not a resolution one.
  const libraryIds = new Set(ENCOUNTER_IMAGE_LIBRARY.map(entry => entry.id));
  for (const step of nudgeBearingSteps(template)) {
    for (const nudge of step.nudges) {
      if (nudge.imageTag && !libraryIds.has(nudge.imageTag)) {
        add(
          'images',
          `card '${nudge.id}' names imageTag '${nudge.imageTag}', which is not a library row`,
        );
      }
    }
  }
  if (template.illustrationUrl && !template.illustrationUrl.startsWith('/')) {
    add(
      'images',
      `illustrationUrl '${template.illustrationUrl}' must be public-absolute (start with "/")`,
    );
  }

  // ─── Consequence draw (THR-1145) ───────────────────────────────────
  // Presence-conditional: a template with no `consequenceDraw` is silent here.
  // The corpus predates the draw, and requiring the field would fail exactly the
  // templates that are *not* on the ratchet — the ones the factory has already
  // finished. See `checkConsequenceDraw`'s doc comment for why that trade runs
  // this way round. The effects walk is shared rather than repeated: this module
  // owns "what does this template author", and a second walk is the drift its
  // header warns about.
  for (const problem of checkConsequenceDraw(
    template,
    familiesWiredByEffects(allAftermathEffects(template), hasRewardPoolRecipe(template)),
  )) {
    add('draw', problem);
  }

  // THR-1446 — presence is not resolvability. The check above asks whether an effect of
  // the family's kind is authored; this one asks whether its sentinel can actually bind
  // on this template's declared target shape. Unconditional rather than gated on
  // `consequenceDraw`: a silently no-opping effect is a defect on any template, drawn
  // hand or not, and the corpus that predates the draw is exactly where it hides.
  for (const problem of sentinelBindabilityViolations(allAftermathEffects(template))) {
    add('draw', problem);
  }

  // ─── Stakes (THR-1728) ─────────────────────────────────────────────
  // The veil opens on the stakes line and the Chapter Ledger closes on the result
  // line; a template without `stakes` shows the scene's opening prose in that slot
  // instead. Same predicate as the validator's required mode, so the factory cannot
  // ship a batch that falls back again.
  for (const problem of encounterStakesProblems(template)) add('stakes', problem);

  return { templateId: template.id, violations, systems, bands };
}

/**
 * Every authored prose string on a template, with a label naming where it came
 * from.
 *
 * Exported because the runner's token dry-run sweeps the same surface — one
 * definition of "the prose this template authors", so a field added to the
 * format reaches both the contract and the dry-run at once.
 */
export function authoredProse(
  template: UnifiedActionTemplate,
): readonly { readonly text: string; readonly where: string }[] {
  const out: { text: string; where: string }[] = [];
  const push = (text: string | undefined, where: string): void => {
    if (text && text.trim() !== '') out.push({ text, where });
  };

  for (const [cls, text] of Object.entries(template.openings ?? {})) {
    push(text, `opening[${cls}]`);
  }

  // Branch arms included (THR-1273). A fork's variants are where its most
  // divergent prose lives — and the verbatim cross-variant sentence that run
  // caught by hand is exactly what an echo detector reading both arms would see.
  for (const { step, label: at } of runnableStepSites(template.steps)) {
    push(step.narrativeTemplate, `${at}.narrativeTemplate`);
    push(step.purposeLine, `${at}.purposeLine`);
    push(step.successAfterimage, `${at}.successAfterimage`);
    push(step.failureAfterimage, `${at}.failureAfterimage`);
    push(step.successAtCostAfterimage, `${at}.successAtCostAfterimage`);
    push(step.criticalSuccessAfterimage, `${at}.criticalSuccessAfterimage`);
    push(step.criticalFailureAfterimage, `${at}.criticalFailureAfterimage`);
    for (const line of step.factorLines ?? []) push(line.text, `${at}.factorLine`);
    for (const [band, line] of Object.entries(step.carryoverFactorLines ?? {})) {
      push(line?.text, `${at}.carryover[${band}]`);
    }
    for (const nudge of step.nudges ?? []) {
      push(nudge.name, `${at}.card[${nudge.id}].name`);
      push(nudge.effectLine, `${at}.card[${nudge.id}].effectLine`);
      for (const [band, text] of Object.entries(nudge.bandProse ?? {})) {
        push(text, `${at}.card[${nudge.id}].bandProse[${band}]`);
      }
    }
  }

  for (const [index, variant] of aftermathVariants(template).entries()) {
    push(variant.overview, `aftermath[${index}].overview`);
    push(variant.reactionPrompt, `aftermath[${index}].reactionPrompt`);
    // Guarded for the same reason as `allAftermathChanges` — see the note there
    // (mis-shaped `variants` entries, THR-1054). Both readers of `variant.changes`
    // must guard, or the one that does not is the one that throws.
    for (const change of variant.changes ?? []) {
      push(change.title, `aftermath[${index}].change[${change.id}].title`);
      push(change.detail, `aftermath[${index}].change[${change.id}].detail`);
    }
    for (const [band, override] of Object.entries(variant.byOutcome ?? {})) {
      push(override?.overview, `aftermath[${index}].byOutcome[${band}].overview`);
      for (const change of override?.changes ?? []) {
        push(change.title, `aftermath[${index}].byOutcome[${band}].change[${change.id}].title`);
        push(change.detail, `aftermath[${index}].byOutcome[${band}].change[${change.id}].detail`);
      }
    }
  }

  for (const set of template.contextFragments ?? []) {
    for (const [key, text] of Object.entries(set.variants)) {
      push(text, `fragment[${set.slot}][${key}]`);
    }
  }

  return out;
}
