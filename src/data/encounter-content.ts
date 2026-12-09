/**
 * Encounter Content Package — 115 encounter templates (76 location-specific + 18 universal + 21 gap-fill) with cultural vocabulary overlays.
 *
 * ═══════════════════════════════════════════════════════════════════
 * CONTENT MANAGER: This is the file you edit to change encounter templates,
 * step sequences, difficulty curves, and cultural prose variations.
 * ═══════════════════════════════════════════════════════════════════
 */

import { ENCOUNTER_TYPE_MOTIVATIONS } from '../types/encounter';
import type { LocationSubtype } from '../types/index';
import type { UnifiedActionTemplate } from '../types/unifiedAction';
import { compileOpeningEnvelope, expandSettings, SETTING_CLASSES, type SettingClass } from './settingClasses';
import { compileOpeningColoration } from '../engine/fragmentResolution';
import { DEAL_DEFAULT_COUNT } from './nudge-constants';
import {
  LOAN_COLLECTION_SEED_DELAY_TICKS, LOAN_COLLECTION_SEED_ENABLED,
  LOAN_PRINCIPAL_MEANS, LOAN_RESENTMENT_SENTIMENT, LOAN_RESENTMENT_SENTIMENT_CRIT,
  MEANS_STEP, MEANS_STEP_BIG, MEANS_STEP_SMALL,
} from './mortal-means-constants';
import { W_LANE, W_PROSPERITY, W_PURSE, W_STOCK, W_UNREST, harvestStockAmount } from './economy-shift-constants';
import type { EncounterAftermathReactionEffect } from '../types/unifiedAction';

/** THR-2048 — the forge a mortal builds is theirs; held elsewhere, they are paid for the work. */
const HOLD_FORGE: EncounterAftermathReactionEffect = {
  kind: 'hold_place', placeTypeId: 'sublocation-type.forge', nameNoun: 'forge', heldElsewhereMeans: MEANS_STEP,
};
/** THR-2048 — the claim a prospector stakes is theirs; a claim held by another pays nothing. */
const HOLD_CLAIM: EncounterAftermathReactionEffect = {
  kind: 'hold_place', placeTypeId: 'sublocation-type.mine', nameNoun: 'claim', heldElsewhereMeans: 0,
};
/** THR-2051 — the tribute oath: the actor's own house swears to the crown the hall's town answers to. */
export const TRIBUTE_OATH: EncounterAftermathReactionEffect = {
  kind: 'faction_broker_fealty', brokerAgentId: '$actor', vassalAgentId: '$actor', liegeFrom: 'scene_town', oathKind: 'persuaded',
};
import {
  ENCOUNTER_TONE_ADJECTIVES,
  encounterToneTierForThreat,
  resolveWordPoolTokens,
} from './encounter-words';
import { getSocialEncounterById } from './social-encounter-content';
import { withOutcomeStepDeal } from './outcome-step-deal';
import { getFactionEncounterById } from './faction-encounter-content';
import { ROUTINE_THREAT_RATING } from '../types/encounterVisibility';
import { getMercenaryEncounterById } from './mercenary-encounter-content';
import { getArmyEncounterById } from './army-encounter-content';
import { getMonsterEncounterById } from './monster-encounter-content';
import { getFightEncounterById } from './fights/fight-templates';
import { getBorderlandEncounterById } from './borderland-encounter-content';
import { SECRET_DISCOVERY_ENCOUNTER_TEMPLATES } from './secret-encounter-content';

/**
 * THR-2023 — one band of The Loan: the borrower owes the lender (`$actor`), the
 * principal moves lender → borrower, and a failed band adds the borrower's resentment.
 *
 * The resentment comes FIRST. Agreements and bonds are both `relates_to` edges, and the
 * relationship readers (and `applyBondEdge`) take the first edge between two
 * people. Written after the debt, the bond would land on the debt edge and vanish when
 * the debt is settled; written before it, the bond is its own edge and is found first.
 */
function theLoanBand(
  resentment?: number,
): readonly import('../types/unifiedAction').EncounterAftermathReactionEffect[] {
  return [
    ...(resentment === undefined ? [] : [
      { kind: 'bond_change' as const, withAgentId: '$cast:borrower', sentimentDelta: resentment, reverseOnly: true },
    ]),
    { kind: 'attachment_grant', templateId: 'agreement.debt.minor', targetAgentId: '$cast:borrower', counterpartyId: '$actor' },
    { kind: 'economy_shift', quantity: 'means', amount: -LOAN_PRINCIPAL_MEANS, targetAgentId: '$actor' },
    { kind: 'economy_shift', quantity: 'means', amount: LOAN_PRINCIPAL_MEANS, targetAgentId: '$cast:borrower' },
    // THR-2044 — the lender comes back for what they are owed, inside the debt's term.
    // No targetAgentId (defaults to the acting lender); Debt Collection has no cast to inherit.
    ...(LOAN_COLLECTION_SEED_ENABLED ? [{
      kind: 'encounter_seed' as const,
      templateId: 'encounter.debt_collection',
      delayTicks: LOAN_COLLECTION_SEED_DELAY_TICKS,
      seedLabel: 'The loan falls due',
    }] : []),
  ];
}

// ─── Types ──────────────────────────────────────────────────────────

/**
 * Difficulty tier for an encounter, including base multiplier and tone adjectives.
 */
export interface EncounterDifficultyTier {
  /** Multiplier applied to base difficulty (e.g., 0.8 for easier, 1.3 for harder) */
  difficultyMultiplier: number;
  /** Tone adjectives to flavor prose at this difficulty level */
  toneAdjectives: string[];
}

// ─── Tunable Constants ──────────────────────────────────────────

/** Difficulty progression within a template (escalates per step).
 * Easy tier: starting agents (cap ~0.05–0.15) can pass step 1 ~10–20% of the time.
 * Formula: prob = cap + mods - diff/100, clamped [0.05, 0.95].
 * Design goal: agents always progress slowly, reaching cap ~1.0 around tick 1000. */
const DIFFICULTY_BASE = 10;
const DIFFICULTY_STEP = 8;

/** Difficulty base for moderate encounters (mid-game agents, cap ~0.30–0.50) */
const MODERATE_DIFFICULTY_BASE = 25;
const MODERATE_DIFFICULTY_STEP = 8;
/** Difficulty base for hard encounters (experienced agents, cap ~0.50–0.75) */
const HARD_DIFFICULTY_BASE = 40;
const HARD_DIFFICULTY_STEP = 10;
/** Difficulty base for deadly encounters (master-tier agents, cap ~0.75+) */
const DEADLY_DIFFICULTY_BASE = 60;
const DEADLY_DIFFICULTY_STEP = 10;

/** Difficulty base for universal (fallback) encounters — accessible to all agents */
const UNIVERSAL_DIFFICULTY_BASE = 5;
/** Difficulty step between stages in universal encounters */
const UNIVERSAL_DIFFICULTY_STEP = 5;
/** Difficulty base for reach-agnostic encounters — near-guaranteed pass for any agent */
const AGNOSTIC_DIFFICULTY_BASE = 3;
/** Difficulty step for reach-agnostic encounters */
const AGNOSTIC_DIFFICULTY_STEP = 3;

/**
 * Every LocationSubtype value — used by universal encounters that should
 * appear at any settlement regardless of type.
 */
const ALL_LOCATION_SUBTYPES: LocationSubtype[] = [
  'hamlet', 'town', 'city', 'capital',
  'camp', 'farmland',
  'castle', 'fort', 'tower', 'shrine', 'temple',
  'mining', 'ruins', 'ruined_tower', 'ruined_city', 'ruined_village',
  'battleground', 'oasis', 'unexplored_poi',
  'wilderness',
];

// ─── System 6 Constants (Economic Encounters) ────────────────────────

/** Prosperity gain applied to the host settlement from Market Day Festival */
export const MARKET_FESTIVAL_PROSPERITY_BOOST = 5;

/**
 * PRNG probability of a new relates_to edge forming between each pair of
 * agents present at Market Day Festival. Seeded roll per pair per tick.
 */
export const MARKET_FESTIVAL_RELATIONSHIP_CHANCE = 0.3;

/** Resource quantity bonus on a successful Rich Vein discovery */
export const RICH_VEIN_RESOURCE_BONUS = 20;

/** Resource quantity penalty (and injury condition) on a Rich Vein collapse */
export const RICH_VEIN_COLLAPSE_PENALTY = 10;

// ─── 3 Difficulty Tiers ─────────────────────────────────────────

/**
 * Encounter difficulty tiers determine how challenging an encounter is and what tone it carries.
 * Used to flavor prose and adjust difficulty multipliers for encounter steps.
 */
export const ENCOUNTER_DIFFICULTY_TIERS: Record<string, EncounterDifficultyTier> = {
  // Tone adjectives are owned by `encounter-words.ts` (THR-1036) so the enrichment path
  // and this table cannot drift apart — the drift is what let the tokens leak.
  early: {
    difficultyMultiplier: 0.8,
    toneAdjectives: ENCOUNTER_TONE_ADJECTIVES.early,
  },
  mid: {
    difficultyMultiplier: 1.0,
    toneAdjectives: ENCOUNTER_TONE_ADJECTIVES.mid,
  },
  late: {
    difficultyMultiplier: 1.3,
    toneAdjectives: ENCOUNTER_TONE_ADJECTIVES.late,
  },
};

// ─── Local Raw Type ──────────────────────────────────────────────

/** Shape used for raw encounter data in this file. Converted to UnifiedActionTemplate at export. */
type EncounterEntry = {
  id: string;
  name: string;
  /** THR-1727 — the stakes line's parts; passed through by the converter below. */
  stakes?: import('../types/encounterStakes').EncounterStakes;
  /**
   * THR-884: the setting envelope — the preferred way to place an encounter.
   * Declare classes (`['rural', 'wayside']`); the converter expands them through
   * `SETTING_CLASS_MAP` into `locationSubtypes`, which the encounter cache filters
   * on unchanged. Write toward the *widest honest envelope* and keep it honest with
   * per-class `openings` rather than by narrowing.
   */
  settings?: readonly SettingClass[];
  /**
   * Exact-subtype placement. Now the **override** for genuinely specific encounters
   * (a temple rite that belongs at `temple` and nowhere else); every other template
   * should prefer `settings`. Optional since THR-884 — an entry must carry at least
   * one of `settings` / `locationTypes`, enforced by `settingClasses.test.ts`.
   * Unioned with the expanded envelope when both are present.
   */
  locationTypes?: LocationSubtype[];
  sublocationTypes?: string[];
  /**
   * THR-884: per-setting-class opening paragraphs. Compiled by the converter into a
   * `{frag:opening}` fragment set on the `setting` axis, with the first step's
   * authored narrative as the `'*'` default. Must cover every class `settings`
   * declares (build-time test).
   */
  openings?: Readonly<Partial<Record<SettingClass, string>>>;
  reachPrimary: string;
  reachSecondary?: string;
  encounterType: string;
  /**
   * THR-1488 — the content tags another piece of content finds this one by, passed
   * straight through to `UnifiedActionTemplate.tags`.
   *
   * Declared here *and* in the converter below, because this file's
   * `toUnifiedTemplate` is a field allowlist rather than a spread: a field named in
   * only one of the two places is silently dropped and the template reads exactly as
   * it did before. That is the four-edit trap the slice's contract test exists to
   * hold — see the `supportBundle` block above for the same lesson learned the
   * expensive way.
   */
  tags?: readonly import('../data/content-tags').ContentTag[];
  threatRating?: string;
  intrinsicTier?: string;
  motivations?: readonly string[];
  sphereAffinity?: string;
  foreshadowing?: import('../types/foreshadowing').EncounterForeshadowingDefinition;
  reputationPolarity?: 'positive' | 'negative';
  favorGeneration?: { onSuccess: boolean; magnitudeRange: [number, number]; context: string };
  /** THR-724: births a `knows_secret_of` edge on success (see secretsFromResolution.ts). */
  secretDiscovery?: { onSuccess: boolean; sourceName: import('../types/encounter').SecretDiscoverySource };
  /**
   * THR-74: overrides the converter's default `actorAffinities: ['individual']`.
   * `['group']` (no `'individual'`) makes the template party-EXCLUSIVE — only a
   * company draws it, gated on `minGroupMembers` living members in
   * `generateUnifiedCandidates`. Absent for the ~76 individual-actor archetypes,
   * which keep the default.
   */
  actorAffinities?: readonly import('../types/graph').ActorType[];
  /** THR-74: minimum living company members required to draw a group-exclusive template. */
  minGroupMembers?: number;
  /**
   * THR-731: only drawable while an opposing band shares the company's hex.
   * Set by the confrontation family — an encounter about fighting a specific
   * enemy must not surface when that enemy is not there.
   */
  requiresOpposingBand?: boolean;
  /** THR-731: a decisive loss in this contest never kills. See the template field. */
  contestNonLethal?: boolean;
  /** THR-1526 — passed through to `UnifiedActionTemplate.drawable` (the converter is an allowlist). */
  drawable?: boolean;
  /** THR-1993 — passed through to `UnifiedActionTemplate.protagonistRoles` (the converter is an allowlist). */
  protagonistRoles?: readonly import('../types/npc').NpcRole[];
  /**
   * THR-838 (WS5): template-level trait variants, passed through to
   * `UnifiedActionTemplate.traitVariants`. Absent for every un-migrated entry.
   */
  traitVariants?: readonly import('../types/unifiedAction').TraitVariant[];
  /**
   * THR-1222 (retrofit batch 2) — the Composition Contract blocks, passed straight
   * through to the template below.
   *
   * **Why these had to be added rather than authored.** `toUnifiedTemplate` is a
   * field allowlist, not a spread: a field absent from both this type and the
   * converter is silently dropped, and the template renders exactly as it did
   * before. So a retrofit authored `aftermathConfig` here would have compiled,
   * read correctly to a reviewer, and connected nothing — the corpus's own
   * `favorGeneration` sat inert that way until THR-724 found it. The batch-1 slice
   * encounters avoided this only because they live in `src/data/encounters/` and
   * are authored as `UnifiedActionTemplate` directly, skipping the converter.
   *
   * Additive (NFP #6): every field is optional and absent on all ~200 un-retrofitted
   * entries, which is exactly how the template type reads "not authored".
   */
  supportBundle?: import('../types/encounter').EncounterSupportBundle;
  aftermathConfig?: import('../types/unifiedAction').UnifiedActionTemplate['aftermathConfig'];
  /** THR-1936 — the outcome table (band → effects); passed through by the converter. */
  outcomeEffects?: import('../types/unifiedAction').OutcomeEffectsTable;
  consequenceDraw?: readonly string[];
  consequenceSwap?: import('../types/unifiedAction').UnifiedActionTemplate['consequenceSwap'];
  steps: ReadonlyArray<{
    id?: string;
    name?: string;
    reach: string;
    difficulty: number;
    duration?: number;
    narrative: string;
    /** Band-specific afterimage shown when this step resolves as a critical
     *  success — the rare, flawless outcome. Falls through to the base
     *  onSuccess.narrative afterimage when absent (THR-584). */
    criticalSuccessAfterimage?: string;
    /** Band-specific afterimage shown when this step resolves as a critical
     *  failure — the rare, ruinous outcome. Falls through to the base
     *  onFailure.narrative afterimage when absent (THR-584). */
    criticalFailureAfterimage?: string;
    /**
     * THR-838 (WS5): the nudge-model authoring fields.
     *
     * `ActionStep` has carried all five since WS0/THR-820, but this file's raw
     * entry type declared none of them and the converter below built its steps
     * field-by-field — so a nudge hand authored on an entry here was dropped on
     * the floor, silently, with no type error. That made the ~41 Batch-1
     * templates living in this file unauthorable: the WS1 checklist asks for a
     * hand the pipeline could not carry. These five fields are the passthrough.
     *
     * All optional, all absent from every un-migrated entry, so the conversion
     * is byte-identical for templates that do not author them (NFP #6).
     */
    successAtCostAfterimage?: string;
    purposeLine?: string;
    factorLines?: readonly import('../types/unifiedAction').StepFactorLine[];
    nudges?: readonly import('../types/unifiedAction').StepNudge[];
    /**
     * THR-1634 (E1): the deal declaration (THR-1247). Same trap as the five
     * fields above: a `deal` authored here was dropped by the converter below,
     * silently, so a legacy entry could not ask the god's Repertoire for a
     * hand. Optional and absent from every entry that does not author it, so
     * the conversion stays byte-identical for those (NFP #6).
     */
    deal?: import('../types/unifiedAction').StepDealDeclaration;
    onSuccess: {
      narrative: string;
      rewardPool?: import('../types/attachments').RewardPoolRecipe;
      tierPromotionEligible?: boolean;
      reputationDelta?: number;
    };
    onFailure: {
      narrative: string;
      rewardPool?: import('../types/attachments').RewardPoolRecipe;
      reputationDelta?: number;
    };
  }>;
};

// ─── Converter ───────────────────────────────────────────────────

// Map legacy reach domains to their nearest valid equivalents.
// 'spirit' → 'veil' (mystical/spiritual), 'dominance' → 'stone' (structural authority)
function normalizeReach(reach: string): import('../types/traits').ReachDomain {
  if (reach === 'spirit') return 'veil';
  if (reach === 'dominance') return 'stone';
  return reach as import('../types/traits').ReachDomain;
}

function toCrudType(encounterType: string): UnifiedActionTemplate['crudType'] {
  switch (encounterType) {
    case 'create': case 'hire': case 'build': return 'create';
    case 'explore': case 'acquire': case 'steal': case 'trade': return 'read';
    case 'duel': return 'delete';
    default: return 'update';
  }
}

function toOutcomeMeta(
  outcome: { rewardPool?: import('../types/attachments').RewardPoolRecipe; tierPromotionEligible?: boolean; reputationDelta?: number },
): import('../types/unifiedAction').ActionStepOutcomeMetadata | undefined {
  if (outcome.rewardPool === undefined && outcome.tierPromotionEligible === undefined && outcome.reputationDelta === undefined) {
    return undefined;
  }
  return { rewardPool: outcome.rewardPool, tierPromotionEligible: outcome.tierPromotionEligible, reputationDelta: outcome.reputationDelta };
}

function toUnifiedTemplate(e: EncounterEntry): UnifiedActionTemplate {
  const motivations = (ENCOUNTER_TYPE_MOTIVATIONS as Record<string, readonly import('../types/agent').ValuePair[]>)[e.encounterType]
    ?? (e.motivations as readonly import('../types/agent').ValuePair[] ?? []);
  const firstStep = e.steps[0];
  const lastStep = e.steps[e.steps.length - 1];
  // THR-884: envelope expansion happens here, once, at conversion — never per tick.
  // THR-932: the openings *compile* is no longer done here. It moved to the shared
  // `compileOpeningEnvelope` applied to the finished template below, so the raw-entry
  // and direct-authored paths have one semantic instead of two. The old local version
  // *replaced* step-0 prose with the token (discarding the authored step paragraph);
  // the shared one prepends. Behavior-neutral for shipped content — no raw entry in
  // this corpus authors `openings` (verified 2026-08-01), so the replace path had no
  // shipped users.
  return compileOpeningEnvelope({
    id: e.id,
    name: e.name,
    reach: normalizeReach(e.reachPrimary),
    crudType: toCrudType(e.encounterType),
    // THR-1641: passthrough — projected as a tag by the encounter kind. The allowlist
    // used to spend it on `crudType` and drop it.
    encounterType: e.encounterType,
    scale: 'local',
    steps: e.steps.map((step, index) => {
      const dur = step.duration ?? 1;
      return {
        reach: normalizeReach(step.reach),
        duration: { min: dur, max: dur },
        difficulty: step.difficulty / 100,
        onSuccess: [],
        onFailure: [],
        failBehavior: (index < e.steps.length - 1 ? 'continue_weakened' : 'fail_action') as 'continue_weakened' | 'fail_action',
        // THR-884/THR-932: every step keeps its authored prose verbatim here. Step 0
        // additionally gets the `{frag:opening}` token *prepended* by
        // `compileOpeningEnvelope` below, when and only when the entry authored openings.
        narrativeTemplate: step.narrative,
        successAfterimage: step.onSuccess.narrative,
        failureAfterimage: step.onFailure.narrative,
        criticalSuccessAfterimage: step.criticalSuccessAfterimage,
        criticalFailureAfterimage: step.criticalFailureAfterimage,
        successMetadata: toOutcomeMeta(step.onSuccess),
        failureMetadata: toOutcomeMeta(step.onFailure),
        // THR-838 (WS5): nudge-model passthrough. Undefined for every
        // un-migrated entry, which is exactly how `ActionStep` reads "no hand".
        successAtCostAfterimage: step.successAtCostAfterimage,
        purposeLine: step.purposeLine,
        factorLines: step.factorLines,
        nudges: step.nudges,
        // THR-1634 (E1): the deal passthrough. Undefined ⇒ no dealing, as before.
        deal: step.deal,
      };
    }),
    apCost: 1,
    // THR-74: party-exclusive delves author `['group']` explicitly; every other
    // archetype keeps the individual-actor default. Group-swept templates (those
    // carrying both `'individual'` and `'group'`) are produced downstream by
    // `withGroupAffinity` in unified-action-templates.ts, not here.
    actorAffinities: e.actorAffinities ?? ['individual'],
    minGroupMembers: e.minGroupMembers,
    requiresOpposingBand: e.requiresOpposingBand,
    contestNonLethal: e.contestNonLethal,
    // THR-1526: the board-draw flag. Allowlist passthrough, like `tags` below.
    drawable: e.drawable,
    // THR-884: the envelope expands first (canonical class order), then any
    // exact-subtype override, then sublocations. Deduplicated so a template
    // declaring both `settings: ['sacred']` and `locationTypes: ['temple']`
    // registers `temple` once — the cache filter uses `includes`, but a duplicated
    // entry would double-count in the coverage matrix.
    locationSubtypes: [
      ...new Set<string>([
        ...expandSettings(e.settings),
        ...(e.locationTypes ?? []),
        ...(e.sublocationTypes ?? []),
      ]),
    ],
    settings: e.settings,
    openings: e.openings,
    // THR-1488: the tag passthrough — half of the four-edit trap. Without this line
    // an entry's authored `tags` never reach the template, so no query can find it
    // and the gate that swears queries resolve would report the family empty.
    tags: e.tags,
    sphereAffinity: e.sphereAffinity as UnifiedActionTemplate['sphereAffinity'],
    motivations,
    narrativeTemplates: {
      initiation: firstStep?.narrative ?? `${e.name} begins.`,
      success: lastStep?.onSuccess.narrative ?? `${e.name} succeeds.`,
      failure: lastStep?.onFailure.narrative ?? `${e.name} fails.`,
    },
    foreshadowing: e.foreshadowing,
    // THR-724: both fields were declared on the raw entry type but dropped here, so
    // the authored `favorGeneration` data was inert and no encounter in this file
    // could ever seed a secret. Pass them through to the resolution read site.
    secretDiscovery: e.secretDiscovery,
    favorGeneration: e.favorGeneration,
    // THR-838 (WS5): trait hooks, the template-level half of the nudge model.
    traitVariants: e.traitVariants,
    // THR-1222: the Composition Contract blocks. See the `EncounterEntry` fields
    // for why a passthrough was needed — the allowlist drops what it does not name,
    // so an authored aftermath would otherwise have been inert content.
    supportBundle: e.supportBundle,
    aftermathConfig: e.aftermathConfig,
    // THR-1936: the outcome table. Step ops stay empty; money is written by band here.
    ...(e.outcomeEffects ? { outcomeEffects: e.outcomeEffects } : {}),
    consequenceDraw: e.consequenceDraw,
    consequenceSwap: e.consequenceSwap,
    // THR-1727: the allowlist drops what it does not name — stakes must be named.
    ...(e.stakes ? { stakes: e.stakes } : {}),
    rarityTier: 1,
    intrinsicTier: 'background',
    // THR-1715: the allowlist drops what it does not name — the authored
    // threat rating is dropped here, so its one player-facing meaning (daily
    // life) must be carried as its own field.
    ...(e.threatRating === ROUTINE_THREAT_RATING ? { routine: true } : {}),
    // THR-1993: the role-fit gate. Absent on every ungated entry.
    ...(e.protagonistRoles ? { protagonistRoles: e.protagonistRoles } : {}),
  });
}

// ─── Encounter Templates ──────────────────────────────────────

/**
 * 76 location-specific encounter archetypes + 18 universal fallbacks.
 * Location-specific: 3 steps with escalating difficulty (25 → 35 → 45).
 * Universal: 2 steps, lower difficulty (20 → 25), available at every location type.
 * Reach-agnostic: 2 steps, extra-low difficulty (15 → 20), near-guaranteed pass.
 */
const ENCOUNTER_TEMPLATES_RAW: EncounterEntry[] = [
  {
    id: 'encounter.deep_descent',
    stakes: {
      goal: 'cross the old span and lift what lies on the far ledge',
      risk: 'fall when the span gives and leave the prize below',
      won: 'crossed the old span and lifted what lay on the far ledge',
      lost: 'fell short when the span gave and left the prize below',
    },
    name: 'The Deep Descent',
    locationTypes: ['ruins', 'ruined_tower', 'ruined_city', 'mining', 'unexplored_poi'],
    sublocationTypes: ['sublocation-type.dungeon'],
    reachPrimary: 'iron',
    reachSecondary: 'shadow',
    encounterType: 'explore',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ['courage_prudence', 'loyalty_ambition'],
    steps: [
      {
        id: 'deep_descent.entrance',
        name: 'The Entrance',
        reach: 'iron',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the `{adj}`/`{verb}` mad-lib shape (explore-family
        // batch, survey slice). Register: survey work is measurement under conditions
        // that do not care about you — the place answers or it does not, and the only
        // question is whether you read it right before the light or the weather turns.
        // Calibrated against `encounter.trial_by_combat` (THR-1036).
        narrative: 'The stair goes down further than the lamp reaches. {actor} counts the first twenty steps aloud. A count keeps its shape after the light stops being useful.',
        onSuccess: {
          narrative: '{actor} keeps the count past a hundred, then stops needing it. The air turns cold and stops moving, which is the good sign: the passage ahead has not fallen in.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} gets forty steps down and feels the stair shift underfoot. Turning back takes about a second to decide. Saying so at the surface takes considerably longer.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'deep_descent.labyrinth',
        name: 'The Labyrinth',
        reach: 'shadow',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'Below the stair the passages fork, and fork again, and none of the forks are marked. {actor} keeps a hand on the left wall — the old rule, imperfect, better than the alternative.',
        onSuccess: {
          narrative: '{actor} finds the draught instead: a thread of moving air that has to be coming from an opening. It arrives where the left wall would have, four hours sooner.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The left-wall rule returns {actor} to {their} own chalk mark. Then it does it again. The passages are a loop that has been dressed up as a maze.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'deep_descent.abyss',
        name: 'The Abyss',
        reach: 'iron',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 3,
        narrative: 'The passage ends at an edge. {actor} drops a stone and counts four before the water answers. What lies below was never meant to be reached from this side.',
        onSuccess: {
          narrative: '{actor} crosses on the old span, which holds, and lifts what is on the far ledge without examining it closely. The crossing back is worse — {their} hands are full now, and the span has been tested once already.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { condition: 0.4, bestowed_power: 0.4, possession: 0.2 },
            tagFilters: ['#ancient'],
          },
        },
        onFailure: {
          narrative: 'The span gives on the third step. {actor} reaches the near ledge instead of the far one, which is the difference between a bad week and a last one. The ledge below keeps what it has.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { condition: 0.4, bestowed_power: 0.4, possession: 0.2 },
            tagFilters: ['#ancient'],
          },
        },
      },
    ],
  },
  {
    id: 'encounter.trial_of_flame',
    stakes: {
      goal: 'reforge the master\'s old blade',
      risk: 'see the old blade crumble at the weld',
      won: 'reforged the old blade with an edge that holds',
      lost: 'watched the old blade crumble at the weld',
    },
    name: 'Trial of Flame',
    // THR-1993: a mastery trial of a forge craft.
    protagonistRoles: ['smith', 'spellsword', 'warmage'],
    locationTypes: ['mining', 'fort', 'camp'],
    sublocationTypes: ['sublocation-type.temple-quarter', 'sublocation-type.barracks'],
    reachPrimary: 'stone',
    reachSecondary: 'iron',
    encounterType: 'create',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ['courage_prudence', 'loyalty_ambition'],
    steps: [
      {
        id: 'trial_of_flame.ignition',
        name: 'The Ignition',
        reach: 'iron',
        difficulty: DIFFICULTY_BASE,
        duration: 3,
        // THR-1101 batch 8: the `create` family authored out of the `{adj}`/`{verb}`/
        // `{action}` mad-lib shape. Register for the family — the material has an
        // opinion, and craft is finding out what it is before it tells you the
        // expensive way. Calibrated against `encounter.trial_by_combat` (THR-1036).
        narrative: 'The forge comes up slow and then all at once. Heat rolls off the coals hard enough to bend the air behind it. The first billet waits on the anvil, cold and unimpressed.',
        onSuccess: {
          narrative: '{actor} finds the rhythm by the third strike. After that the steel goes where it is put.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} swings half a beat early. The billet splits along a line nobody had seen, and the split runs its whole length.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'trial_of_flame.tempering',
        name: 'The Tempering',
        reach: 'stone',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 4,
        narrative: 'The blade comes out the colour of a sunset and has to go into the ice at once. Every instinct says wait. Waiting ruins it.',
        onSuccess: {
          narrative: '{actor} counts the quench and pulls at the right moment. The blade rings once when it comes clear, one clean note.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The steel shatters. {actor}\'s moment of doubt costs them a blade and a chance at mastery.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'trial_of_flame.transformation',
        name: 'The Transformation',
        reach: 'stone',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 5,
        narrative: 'The master smith arrives with a bundle of rust and a name attached to it. What is left of the weapon is more story than steel. {actor} is asked to make it a weapon again.',
        onSuccess: {
          narrative: 'The reforged blade comes off the stone with an edge that holds. The master turns it twice and sets it down without comment. That is the whole verdict.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 1.0 },
          },
        },
        onFailure: {
          narrative: 'The old metal will not take the new. It crumbles at the weld and keeps crumbling, and what is left fits in one hand.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { possession: 1.0 },
          },
        },
      },
    ],
  },
  {
    id: 'encounter.spirit_walk',
    stakes: {
      goal: 'walk through the veil at the shrine and come back',
      risk: 'come back to the flagstones with nothing kept',
      won: 'held the opened veil and walked back out',
      lost: 'came back too fast and lost what was shown',
    },
    name: 'The Spirit Walk',
    locationTypes: ['shrine', 'temple'],
    reachPrimary: 'veil',
    reachSecondary: 'heart',
    encounterType: 'explore',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ['courage_prudence', 'loyalty_ambition'],
    steps: [
      {
        id: 'spirit_walk.threshold',
        name: 'The Threshold',
        reach: 'veil',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the `{adj}`/`{verb}` mad-lib shape (batch 12,
        // divination slice). Register: reading what was not written for you.
        narrative: 'The veil is thin at this shrine, and thinner after dark. The watchers on the far side turn toward {actor} the way a room goes quiet when a stranger walks in.',
        onSuccess: {
          narrative: '{actor} slows {their} breathing until the watching stops mattering, and walks through it.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'They crowd in all at once. {actor} comes back to the shrine floor with cold hands and no memory of having sat down.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'spirit_walk.communion',
        name: 'The Communion',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'One of them comes forward. It is old, and it is patient, and it has come to find out how much of {actor}\'s faith is habit.',
        onSuccess: {
          narrative: '{actor} gives the honest answer instead of the creditable one. What the spirit leaves behind sits warm under the breastbone for three days and is then gone.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} looks away first. The spirit does not follow, and the shrine is a room again — cold stone, a guttering wick, nobody in it.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'spirit_walk.transcendence',
        name: 'The Transcendence',
        reach: 'veil',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 3,
        narrative: 'The veil does not thin this time. It opens, and behind it the world is being taken apart and put back together, and has been all along.',
        onSuccess: {
          narrative: '{actor} holds it as long as a person can, then lets go before it lets go of {them}. What walks back out of the shrine is mostly {actor}.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { condition: 0.4, bestowed_power: 0.4, possession: 0.2 },
            tagFilters: ['#divine'],
          },
        },
        onFailure: {
          narrative: 'Too much, too fast. {actor} is on the flagstones again, breathing hard, already losing the shape of what was shown.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { condition: 0.4, bestowed_power: 0.4, possession: 0.2 },
            tagFilters: ['#divine'],
          },
        },
      },
    ],
  },
  {
    id: 'encounter.merchants_gambit',
    // THR-1936 S1: the seed row of the outcome table — a good day at the market pays,
    // a bad one costs, and the stakes say so before the roll.
    // THR-2108: stakes and every line rewritten from scratch to Prose Doctrine v2.
    stakes: {
      goal: 'settle the grain quarrel and turn down the bad salt',
      risk: 'lose their coin on bad salt and a night in the gate cell',
      won: 'settled the market\'s quarrels and turned down the bad salt',
      lost: 'took the bad salt and came away poorer',
      lostBadly: 'lost their coin on bad salt and a night in the gate cell',
    },
    outcomeEffects: {
      critical_success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP }],
      success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP }],
      failure: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP }],
      critical_failure: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP }],
    },
    name: 'Merchant\'s Gambit',
    locationTypes: ['town', 'city', 'capital', 'oasis'],
    // THR-2108: `urban` only — the one class whose whole subtype list is already in
    // `locationTypes`, so placement is unchanged. An oasis falls back to this line.
    settings: ['urban'],
    openings: {
      urban: '{name} reaches the market at {location} as the stalls open.',
    },
    reachPrimary: 'gold',
    reachSecondary: 'eye',
    encounterType: 'trade',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ['courage_prudence', 'loyalty_ambition'],
    secretDiscovery: { onSuccess: true, sourceName: 'observation' },
    steps: [
      {
        id: 'merchants_gambit.negotiation',
        name: 'The Negotiation',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        narrative: 'There {they} find{s} two grain merchants shouting over the same contract. A crowd has gathered, and one merchant has a hand on his knife.\n\n{actor} steps in to settle it. Neither merchant will name a price first.',
        successAtCostAfterimage: 'The merchants sign, but only after {actor} gives up {their} own fee to close the gap. {actor} earns no coin for the day.',
        criticalSuccessAfterimage: 'The merchants sign, and each one pays {actor} a fee on the spot.',
        criticalFailureAfterimage: 'Both merchants turn on {actor}. One shoves {actor} into the stall, the crates fall, and the stall owner wants {actor} to pay for them.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['social', 'presence'] },
        onSuccess: {
          narrative: '{actor} proposes a split of the contract. Each merchant gets a little less than he wanted, and both sign.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'Neither merchant will listen to a stranger. The shouting starts again, and the stall owner moves his goods indoors.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'merchants_gambit.deception',
        name: 'The Deception',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'A cloth seller offers {actor} a pile of wool bolts at a good price. {actor} suspects the bolts are cut short underneath, where buyers do not look.\n\n{actor} must check the cloth and speak up without starting a fight in the market.',
        successAtCostAfterimage: 'The seller charges only for the cloth that is there, but only if {actor} also buys a water-stained bolt at full price.',
        criticalSuccessAfterimage: 'The seller charges only for the cloth that is there, and adds an extra bolt to keep {actor} quiet.',
        criticalFailureAfterimage: '{actor} calls the bolts short in front of the whole row, and they are full length. The seller\'s friends make {actor} buy a bolt to settle the insult.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['insight', 'social'] },
        onSuccess: {
          narrative: '{actor} measures the cloth quietly and finds it short. {actor} offers a fair price for it, and the seller agrees.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} calls the bolts short, but they are not. The seller unrolls one across the stones for all to see and sells the wool to a rival.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'merchants_gambit.fortune',
        name: 'The Fortune',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'A merchant {actor} does not know offers a cargo of salt at a low price, paid after it sells. The salt has not been taxed, and no one else in the market will touch it.\n\n{actor} must turn the offer down without making an enemy.',
        successAtCostAfterimage: '{actor} turns down the salt. The merchant is offended and tells the market that {actor} called him a smuggler. {actor} spends the afternoon answering for it.',
        criticalSuccessAfterimage: 'While turning down the salt, {actor} sees the merchant\'s open ledger. It names the tax man he bribes. {actor} says the name aloud, and the merchant leaves the market.',
        criticalFailureAfterimage: '{actor} takes the salt, and the merchant is an informer for the tax men. {actor} loses the coin and spends the night in the gate cell.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['insight', 'peril'] },
        onSuccess: {
          narrative: '{actor} turns down the salt politely. The other merchants saw it, and they now agree to sell to {actor} on credit.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.9, condition: 0.1 },
          },
        },
        onFailure: {
          narrative: '{actor} takes the salt. The tax men seize it at the gate, with the ledger that names {actor} as the buyer. {actor} loses the coin {they} paid for it.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { possession: 0.9, condition: 0.1 },
          },
        },
      },
    ],
  },
  {
    id: 'encounter.shadow_hunt',
    stakes: {
      goal: 'get over the compound wall and out unseen',
      risk: 'be chased back over the wall with the watch doubled',
      won: 'got over the wall and out before the dog finished',
      lost: 'was chased back over the wall, and the watch doubled',
    },
    name: 'The Shadow Hunt',
    locationTypes: ['ruins', 'ruined_village', 'ruined_city', 'city'],
    reachPrimary: 'shadow',
    reachSecondary: 'star',
    encounterType: 'steal',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ['courage_prudence', 'loyalty_ambition'],
    steps: [
      {
        id: 'shadow_hunt.stalk',
        name: 'The Stalk',
        reach: 'shadow',
        difficulty: DIFFICULTY_BASE,
        duration: 2,
        // THR-1101: authored out of the `{adj}`/`{verb}` mad-lib shape (steal-family batch).
        // Register: theft is bookkeeping with consequences — a job is measured in what it
        // leaves behind, and the bill is presented later. Calibrated against
        // `encounter.trial_by_combat` (THR-1036). The prior prose also carried the retired
        // lyrical register ("glides through shadow like water"), removed with the tokens.
        narrative: 'The quarry keeps to broken ground, where a footfall carries and a silhouette does not. {actor} works the low line and pays for it in speed.',
        onSuccess: {
          narrative: 'The quarry never checks the back trail. {actor} follows it to a shuttered mill and marks the door that stays unbarred.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'Wet timber gives under {actor}\'s heel with a sound like a shot. The quarry is moving before the echo returns, and the trail after that is all guesswork.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'shadow_hunt.patience',
        name: 'The Patience',
        reach: 'star',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 1,
        narrative: 'The mill has one window worth watching and no cover within forty paces of it. {actor} takes the ditch and settles in for as long as it takes.',
        onSuccess: {
          // The bare `{They} move` here rendered as "she move" before this batch — the
          // {they}-plus-bare-verb class met in every batch since 3. Pronoun subject dropped.
          narrative: '{actor} lets three good chances pass because none of them are the fourth. The fourth comes at the turn of the watch, and {they} take{s} it.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} moves at the third chance instead of the fourth. The ditch gives up {their} outline, and the quarry is gone into the treeline.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'shadow_hunt.convergence',
        name: 'The Convergence',
        reach: 'shadow',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'The quarry goes to ground in a walled compound with one gate and a dog. {actor} has until the dog is fed.',
        onSuccess: {
          narrative: '{actor} is over the wall while the dog is still eating, and out again before the bowl is empty. The gate stays barred all night, which is what the household will remember.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.7, condition: 0.3 },
            tagFilters: ['#shadow'],
          },
        },
        onFailure: {
          narrative: 'The dog finishes early. {actor} goes back over the wall with a torn sleeve and a shout following, and the compound doubles its watch by morning.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { possession: 0.7, condition: 0.3 },
            tagFilters: ['#shadow'],
          },
        },
      },
    ],
  },
  {
    id: 'encounter.knowledge_test',
    stakes: {
      goal: 'pass the academy\'s three tests',
      risk: 'hand in a synthesis that falls apart on reading',
      won: 'passed the academy\'s three tests',
      lost: 'handed in a synthesis that fell apart on reading',
    },
    name: 'The Knowledge Test',
    locationTypes: ['tower', 'temple', 'capital'],
    reachPrimary: 'eye',
    reachSecondary: 'veil',
    encounterType: 'explore',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ['courage_prudence', 'loyalty_ambition'],
    steps: [
      {
        id: 'knowledge_test.archives',
        name: 'The Archives',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the `{adj}`/`{verb}` mad-lib shape (batch 13,
        // scholarship-and-hearsay slice). Register: knowledge held by other
        // people, with a price of admission.
        narrative: 'The library runs four floors and has no catalogue anyone will admit to keeping. One answer is in it. The examiners have declined to say which floor.',
        onSuccess: {
          narrative: 'It is not in the text. {actor} finds it in a margin, in a second hand, arguing with the author.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'The lamps are trimmed twice while {actor} reads. By dawn {they} can name eleven books that do not hold the answer, and the examiners write that down without comment.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'knowledge_test.riddle',
        name: 'The Riddle',
        reach: 'veil',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'The scholar recites the riddle without looking up from the desk. It has been answered twice in sixty years, and both answers were accepted before anyone found the fault in them.',
        onSuccess: {
          narrative: '{actor} takes it apart at the joint where the grammar lies about the meaning. The scholar writes the answer down, which {actor} understands to be the larger compliment.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} gives an answer that holds for three clauses and then does not. The scholar calls it a good failure and does not write it down.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'knowledge_test.synthesis',
        name: 'The Synthesis',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 3,
        narrative: 'Four schools have argued this for a century without any of them being wrong. {actor} is asked to say what shape the argument has, which no one has done.',
        onSuccess: {
          narrative: '{actor} finds the assumption all four schools share and had never thought to name. The argument does not end. It moves, for the first time in a century, and the academy will be a long while forgiving that.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { condition: 0.4, bestowed_power: 0.4, possession: 0.2 },
          },
        },
        onFailure: {
          narrative: 'The synthesis holds until the third reading, when two of its supports turn out to be the same support. The academy files the work politely. It will be useful to whoever tries this again in forty years.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { condition: 0.4, bestowed_power: 0.4, possession: 0.2 },
          },
        },
      },
    ],
  },
  {
    id: 'encounter.warlords_crucible',
    stakes: {
      goal: 'win the fortress and the warlord\'s title',
      risk: 'be put down and dragged out in chains',
      won: 'was left standing and took the fortress',
      lost: 'was put down and dragged out in chains',
    },
    name: 'The Warlord\'s Crucible',
    locationTypes: ['fort', 'castle', 'battleground'],
    reachPrimary: 'iron',
    reachSecondary: 'stone',
    encounterType: 'duel',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ['courage_prudence', 'loyalty_ambition'],
    steps: [
      {
        id: 'warlords_crucible.duel',
        name: 'The Duel',
        reach: 'iron',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the `{adj}`/`{verb}` mad-lib shape (duel-family batch).
        narrative: 'The garrison clears a square in the courtyard and lines the walls to watch. {actor} is handed a blade with another man\'s notches worn into the grip.',
        onSuccess: {
          narrative: '{actor} ends it with a turn of the wrist and a step back. The walls make a noise the fort has not made in years.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} plants a foot on loose gravel and the fight decides itself there. The yielding is quick, and the walls stay quiet about it.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'warlords_crucible.command',
        name: 'The Command',
        reach: 'stone',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 1,
        narrative: 'The siege arrives before the bruises fade. {actor} is given a garrison that has buried two captains this season and told to hold the gate.',
        onSuccess: {
          narrative: '{actor} spends the archers early and the reserves late, and the enemy breaks on the wall instead of through it. The garrison starts using {their} name for orders.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} holds the reserves too long. The gate goes in the third hour, and the fighting moves indoors, where plans do not reach.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'warlords_crucible.ascension',
        name: 'The Ascension',
        reach: 'iron',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'The warlord comes through the smoke without an escort, which is the whole message. The fortress and the title go to whoever is standing at the end of it.',
        onSuccess: {
          narrative: '{actor} is the one left standing. The fortress changes hands in the time it takes a body to fall, and the garrison decides, quietly, that this is acceptable.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { condition: 0.6, possession: 0.4 },
          },
        },
        onFailure: {
          narrative: '{actor} is put down in front of the garrison and dragged out in chains. The warlord does not bother to learn the name.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { condition: 0.6, possession: 0.4 },
          },
        },
      },
    ],
  },
  {
    id: 'encounter.healers_oath',
    stakes: {
      goal: 'break the sickness in the lower streets',
      risk: 'go down with the sickness they fought all month',
      won: 'broke the sickness in the lower streets',
      lost: 'went down with the sickness they fought all month',
    },
    name: 'The Healer\'s Oath',
    // THR-1993: the stake is her own oath as a healer.
    protagonistRoles: ['healer', 'alchemist', 'priest', 'acolyte', 'monk', 'chaplain'],
    locationTypes: ['temple', 'shrine'],
    sublocationTypes: ['sublocation-type.temple-quarter'],
    reachPrimary: 'stone',
    reachSecondary: 'heart',
    encounterType: 'assist',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ['courage_prudence', 'loyalty_ambition'],
    steps: [
      {
        id: 'healers_oath.diagnosis',
        name: 'The Diagnosis',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the `{adj}`/`{verb}` mad-lib shape, `assist` family batch.
        narrative: 'The patient has been sick eleven days and seen by three people who each named a different cause. {actor} starts the examination from the beginning, because nobody else has.',
        onSuccess: {
          narrative: '{actor} finds it in the hands — the swelling everyone took for the illness is what the illness left behind. The remedy follows from that.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} examines the patient twice and comes away with the same three guesses the others brought. The family is polite about it, which is worse.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'healers_oath.remedy',
        name: 'The Remedy',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 3,
        narrative: 'The temple stores are thinner than the season warrants. {actor} measures what is left and builds the remedy from that, not from the recipe.',
        onSuccess: {
          narrative: 'The patient keeps it down, then sleeps, then wakes asking for water. {actor} counts the water as the better sign.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The fever takes the remedy and keeps its course. {actor} sits with the patient through the night, which is the whole of what is left to offer.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'healers_oath.sacrifice',
        name: 'The Sacrifice',
        reach: 'stone',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 4,
        narrative: 'The sickness has outgrown the temple and taken the lower streets. {actor} has a cough of {their} own and no hour to spare naming it.',
        onSuccess: {
          narrative: '{actor} works the last of it standing, then sits down on the step and stays there a full day. The city counts its dead and finds the number smaller than it feared.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { blessing: 0.6, condition: 0.4 },
          },
        },
        onFailure: {
          narrative: '{actor} goes down with the sickness {they} spent the month fighting. The temple keeps working. The city remembers the effort and buries the rest.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { blessing: 0.6, condition: 0.4 },
          },
        },
      },
    ],
  },
  {
    id: 'encounter.diplomats_maze',
    stakes: {
      goal: 'bring three rival houses into one alliance',
      risk: 'see two houses walk out and the ruler keep the list',
      won: 'brought three rival houses into one alliance',
      lost: 'saw two houses walk out and the ruler keep the list',
    },
    name: 'The Diplomat\'s Maze',
    locationTypes: ['capital', 'city', 'town'],
    sublocationTypes: ['sublocation-type.throne-room'],
    reachPrimary: 'heart',
    reachSecondary: 'gold',
    encounterType: 'lead',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ['courage_prudence', 'loyalty_ambition'],
    steps: [
      {
        id: 'diplomats_maze.audience',
        name: 'The Audience',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE,
        duration: 2,
        narrative: 'The audience is granted for as long as it takes a clerk to read three petitions. {actor} kneels on stone worn smooth by better-connected knees and waits to be looked at.',
        onSuccess: {
          narrative: '{actor} speaks briefly and stops early. The ruler, who had prepared to be flattered for longer, looks up.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor}\'s words ring hollow. The ruler\'s gaze moves on to the next petitioner, and the audience is over before its time.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'diplomats_maze.bargain',
        name: 'The Bargain',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 4,
        narrative: 'The ruler names a price, then names it again with a different number, watching which of the two {actor} argues with. The accord will be built out of whichever answer comes first.',
        onSuccess: {
          narrative: '{actor} gives up the smaller concession loudly and the larger one not at all. Both sides sign believing they took the better half.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} argues the wrong number. The terms close in a shape that costs more each season, and the court remembers who agreed to it.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'diplomats_maze.alliance',
        name: 'The Alliance',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 5,
        narrative: 'The ruler\'s enemies keep their own doors and their own clerks. {actor} must get three houses that dislike each other into one room, and out of it still speaking.',
        onSuccess: {
          narrative: '{actor} finds the one grievance all three houses share and builds on that. The ruler signs last, which everyone present understands to mean the alliance is not the ruler\'s.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'Two houses leave before the third arrives. What {actor} assembled reads afterwards as a list of people who refused, and the ruler keeps that list.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  {
    id: 'encounter.starborn_vigil',
    stakes: {
      goal: 'read the dawn alignment and go through its passage',
      risk: 'watch the sky close and the passage go with it',
      won: 'read the alignment and went through the passage',
      lost: 'hesitated, and the sky closed over the passage',
    },
    name: 'The Starborn Vigil',
    locationTypes: ['tower', 'fort', 'castle', 'camp'],
    sublocationTypes: ['sublocation-type.temple-quarter'],
    reachPrimary: 'star',
    reachSecondary: 'veil',
    encounterType: 'explore',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ['courage_prudence', 'loyalty_ambition'],
    steps: [
      {
        id: 'starborn_vigil.vigil',
        name: 'The Vigil',
        reach: 'star',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the `{adj}`/`{verb}` mad-lib shape (batch 12,
        // divination slice). The failure line also carried THR-1107's `{they}`
        // + bare-verb defect ("she descend"), fixed here by rephrasing.
        narrative: '{actor} climbs above the roofline before dusk and settles in. The alignment lasts a quarter of an hour, near dawn, and there is no second showing.',
        onSuccess: {
          narrative: '{actor} is still awake when the constellations close. What they spell out is short, and legible, and not addressed to anyone in particular.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'Sleep takes {actor} an hour before dawn. The alignment happens on schedule, unobserved, and will not repeat in {their} lifetime.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'starborn_vigil.revelation',
        name: 'The Revelation',
        reach: 'veil',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'The pattern is about {actor}. That much is plain inside a minute. What it says about the next few years takes longer, and gets worse.',
        onSuccess: {
          narrative: '{actor} reads it through to the end without looking away. Knowing the shape of a life is not the same as being able to bend it, and {actor} takes both.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} decides the pattern means less than it means, and climbs down. The reading keeps. It always keeps.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'starborn_vigil.transcendence',
        name: 'The Transcendence',
        reach: 'star',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 3,
        narrative: 'Near the end of the night the pattern stops describing and starts offering. There is a passage through it, and it is open now, and it will not be open at sunrise.',
        onSuccess: {
          narrative: '{actor} goes through. What comes back down the tower stairs at dawn answers to the name, and takes the steps two at a time in the dark without once looking down.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { condition: 0.4, bestowed_power: 0.4, possession: 0.2 },
            tagFilters: ['#divine'],
          },
        },
        onFailure: {
          narrative: '{actor} hesitates one breath too long. The sky closes over, ordinary again. {actor} comes down the stairs a breath short of a different life.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { condition: 0.4, bestowed_power: 0.4, possession: 0.2 },
            tagFilters: ['#divine'],
          },
        },
      },
    ],
  },
  // ────────────────────────────────────────────────────────────────────
  // ACQUIRE (8 new templates)
  // ────────────────────────────────────────────────────────────────────
  {
    id: 'encounter.market_haggle',
    stakes: {
      goal: 'buy the goods without emptying the purse',
      risk: 'be outbid and watch the goods go',
      won: 'bought the goods without emptying the purse',
      lost: 'was outbid and walked out empty-handed',
    },
    // THR-1952 S2 — the Means half of this row of the money-encounter outcome table (THR-1872).
    outcomeEffects: {
      critical_success: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP_SMALL }],
      success: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP }],
    },
    name: 'The Market Haggle',
    locationTypes: ['town', 'city', 'capital', 'oasis'],
    sublocationTypes: ['sublocation-type.market-district'],
    reachPrimary: 'gold',
    reachSecondary: 'heart',
    encounterType: 'acquire',
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.acquire,
    steps: [
      {
        id: 'market_haggle.entrance',
        name: 'The Entrance',
        reach: 'gold',
        // THR-2179 (slice 2): a pure-fill dealt hand on step 0 only. One of the five
        // chapters The First most often met alone; steps 1+ stay the mortal's own.
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['finesse'] },
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        narrative: 'The market runs three deep at every stall and the noise makes honest talk impossible. {actor} picks out the one merchant not calling prices — the sign of a seller who already knows what the goods are worth.',
        onSuccess: {
          narrative: '{actor} opens with a number instead of a greeting. The merchant stops mid-count and looks up, which is the whole reason to open with a number.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'The opening offer lands a shade too low, and the merchant goes back to counting without answering. Being ignored costs more here than being refused — a refusal at least sets a floor.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'market_haggle.exchange',
        name: 'The Exchange',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'Now the slow part. Every price named is a claim about who can afford to walk away, and {actor} has to keep two sums running: what the goods are worth, and what the merchant believes {they} will pay.',
        onSuccess: {
          narrative: 'The two of them settle a hand\'s breadth above what {actor} hoped and well under what the merchant asked. Both shake on it a little too quickly, which means both think they won.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} pushes one round too many. The merchant names a final price, higher than the last, and starts wrapping the goods for someone else.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'market_haggle.closing',
        name: 'The Closing',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 3,
        narrative: 'A second buyer arrives at the stall with coin already counted. The merchant stays quiet and lets the two of them work it out; {actor} has until the wrapping is finished to beat the number.',
        onSuccess: {
          narrative: '{actor} beats the number without emptying the purse, and the goods change hands. The merchant remembers the face, which at this market is worth more than the margin.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.8, condition: 0.2 },
          },
        },
        onFailure: {
          narrative: 'The other buyer goes higher and does not blink. {actor} walks out past four stalls selling the same goods at twice the price, having learned exactly what the first merchant was willing to take.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { possession: 0.8, condition: 0.2 },
          },
        },
      },
    ],
  },
  {
    id: 'encounter.relic_hunt',
    stakes: {
      goal: 'bring the relic up out of the collapsed east wing',
      risk: 'lose the relic down a hole in the floor',
      won: 'brought the relic out as the doorway fell',
      lost: 'lost the relic down a hole in the floor',
    },
    name: 'The Relic Hunt',
    locationTypes: ['ruins', 'ruined_tower', 'ruined_city', 'unexplored_poi'],
    sublocationTypes: ['sublocation-type.dungeon', 'sublocation-type.library'],
    reachPrimary: 'eye',
    reachSecondary: 'shadow',
    encounterType: 'acquire',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.acquire,
    steps: [
      {
        id: 'relic_hunt.discovery',
        name: 'The Discovery',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        narrative: 'The ruin covers more ground than a village, and most of it has been picked over twice. What has not been picked over lies under the collapsed east wing, which is where {actor} starts.',
        onSuccess: {
          narrative: '{actor} works the rubble in grid lines rather than by instinct, and on the fourth pass finds an edge that is worked metal, not stone.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'Four hours of lifting stone, and every lift turns up more stone. {actor} marks the ground already covered before leaving — the next search will start where this one stopped.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'relic_hunt.retrieval',
        name: 'The Retrieval',
        reach: 'shadow',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'The relic sits under a slab the builders meant to stay put. The mechanism holding it has had centuries to settle, and settled mechanisms fail in one of two directions.',
        onSuccess: {
          narrative: '{actor} braces the slab before touching the relic, which is the order the builders did not plan for. The mechanism releases into the brace instead of into {them}.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The slab drops a hand\'s width and stops, and the sound it makes carries further than the ruin is wide. {actor} leaves with a torn shoulder and the knowledge that the relic is still there, still under stone.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'relic_hunt.escape',
        name: 'The Escape',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 3,
        narrative: 'Taking the relic took the load off a wall that had been carrying it. The east wing starts coming down in the order it was built, and {actor} has the length of that sequence to reach open air.',
        onSuccess: {
          narrative: '{actor} runs the line already marked on the descent and clears the doorway as the lintel goes. The relic is out, and the ruin has closed over the rest of what it held.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.8, condition: 0.2 },
          },
        },
        onFailure: {
          narrative: 'The floor opens under the last twenty feet. {actor} gets out; the relic goes down into the dark, into a space no map of this ruin records.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { possession: 0.8, condition: 0.2 },
          },
        },
      },
    ],
  },
  {
    id: 'encounter.harvest_bounty',
    // THR-1953 (S3): the world half of the outcome research row (THR-1872).
    outcomeEffects: {
      critical_success: [{ kind: 'economy_shift', quantity: 'stock', amount: harvestStockAmount('critical_success'), good: 'staple' }, { kind: 'economy_shift', quantity: 'prosperity', amount: W_PROSPERITY.step }],
      success: [{ kind: 'economy_shift', quantity: 'stock', amount: harvestStockAmount('success'), good: 'staple' }, { kind: 'economy_shift', quantity: 'prosperity', amount: W_PROSPERITY.small }],
      success_at_cost: [{ kind: 'economy_shift', quantity: 'stock', amount: harvestStockAmount('success_at_cost'), good: 'staple' }],
      critical_failure: [{ kind: 'economy_shift', quantity: 'stock', amount: harvestStockAmount('critical_failure'), good: 'staple' }],
    },
    stakes: {
      goal: 'bring in the heavy harvest and dry it right',
      risk: 'see the grain store go to mould by midwinter',
      won: 'brought in the harvest and the forgotten strip',
      lost: 'lost most of the forgotten strip to other families',
    },
    name: 'The Harvest Bounty',
    locationTypes: ['farmland', 'hamlet', 'oasis', 'ruined_village'],
    reachPrimary: 'stone',
    reachSecondary: 'gold',
    encounterType: 'acquire',
    threatRating: 'trivial',
    intrinsicTier: 'background',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.acquire,
    steps: [
      {
        id: 'harvest_bounty.gathering',
        name: 'The Gathering',
        reach: 'stone',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        narrative: 'The field came in heavy this year, and the whole crop wants cutting inside a week. {actor} starts at the near edge, where the grain has stood longest.',
        onSuccess: {
          narrative: '{actor} keeps a rhythm that holds all day rather than a pace that looks good for an hour. By dusk the near third is down and tied.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} cuts too high and leaves grain standing that will not be worth a second pass. It is not ruin, but the yield comes in a fifth short of what the field was carrying.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'harvest_bounty.preservation',
        name: 'The Preservation',
        reach: 'stone',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'Cut grain is not saved grain. It has to come to the right dryness — too damp and it heats in the sack, too dry and it shatters under the flail.',
        onSuccess: {
          narrative: '{actor} turns the drying floor twice a day and sets the sacks off the ground on slats. Come spring the store opens clean, without the sour smell that means a season wasted.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} sacks the grain a day early, while it still holds warmth. By midwinter the bottom of the store has gone to mould, and the smell reaches the door.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'harvest_bounty.surplus',
        name: 'The Surplus',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 3,
        narrative: 'Past the drainage ditch is a strip nobody counted, planted two seasons back and then left. It has gone on yielding without being asked, and it is standing ripe.',
        onSuccess: {
          narrative: '{actor} brings the strip in before word spreads and splits it — a share to the common store, the rest to {their} own. Both halves come out larger than anyone expected either to be.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.8, condition: 0.2 },
            tagFilters: ['#survival'],
          },
        },
        onFailure: {
          narrative: '{actor} can carry a quarter of the strip and no more. By the second trip three other families are working it, and the claim gets settled by who is standing in the rows.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { possession: 0.8, condition: 0.2 },
            tagFilters: ['#survival'],
          },
        },
      },
    ],
  },
  {
    id: 'encounter.spell_bargain',
    stakes: {
      goal: 'win the mage\'s spell and hold through the binding',
      risk: 'be left with a half-bound spell and a month of ache',
      won: 'won the spell and held still through the binding',
      lost: 'moved in the third hour, and the spell came apart',
    },
    name: 'The Spell Bargain',
    locationTypes: ['tower', 'temple', 'shrine'],
    reachPrimary: 'veil',
    reachSecondary: 'gold',
    encounterType: 'acquire',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.acquire,
    steps: [
      {
        id: 'spell_bargain.petition',
        name: 'The Petition',
        reach: 'veil',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        narrative: 'The mage takes petitioners on the second morning of each week and turns most of them away before noon. {actor} joins the line holding one argument for why the spell should go to {them} and not to the six people ahead.',
        onSuccess: {
          narrative: '{actor} asks for a narrow spell instead of a famous one, and names the exact use. The mage puts down the pen — a request that specific means the asker has already done the reading.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} asks for too much at once, and the mage hears a petitioner who does not know what the asking costs. The interview ends politely and early.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'spell_bargain.negotiation',
        name: 'The Negotiation',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'The mage names a price, and it is not coin. It is a year of service, or a name, or a debt payable on demand — and {actor} has to work out which of the three costs least in the end.',
        onSuccess: {
          narrative: '{actor} counters with the debt and adds a limit: one call, inside five years. The mage takes it, because a bounded debt is worth more than an open one nobody ever collects.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} offers coin against a price that was never about coin. The mage does not argue the point, and the spell stays on the shelf it has sat on for thirty years.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'spell_bargain.binding',
        name: 'The Binding',
        reach: 'veil',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 3,
        narrative: 'The binding takes four hours and cannot be paused. {actor} holds still while the shape of the spell is worked into a place that was not built to hold it, and it is felt the entire time.',
        onSuccess: {
          narrative: '{actor} holds through the fourth hour without breaking the posture. The spell settles where it was put, and afterwards {they} find{s} it by reaching — as a hand finds a tool left in the same place each night.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.8, condition: 0.2 },
          },
        },
        onFailure: {
          narrative: '{actor} moves in the third hour — a small shift, and enough. The spell fails to seat and comes apart, and the ache of a binding that half-took stays for a month afterwards.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { possession: 0.8, condition: 0.2 },
          },
        },
      },
    ],
  },
  {
    id: 'encounter.war_trophy',
    stakes: {
      goal: 'claim the fallen banner and keep it',
      risk: 'lose the banner to a raid in the night',
      won: 'kept the banner in the open and the ground clear',
      lost: 'lost the banner to a raid in the night',
    },
    name: 'The War Trophy',
    locationTypes: ['battleground', 'fort', 'castle'],
    sublocationTypes: ['sublocation-type.barracks'],
    reachPrimary: 'iron',
    reachSecondary: 'shadow',
    encounterType: 'acquire',
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.acquire,
    steps: [
      {
        id: 'war_trophy.claim',
        name: 'The Claim',
        reach: 'iron',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        narrative: 'The field has been quiet for an hour and the collecting has started. The banner is still where it fell, and four people have walked past it without picking it up, each waiting to see who moves first.',
        onSuccess: {
          narrative: '{actor} picks it up and does not hurry. Lifting a banner slowly, in front of witnesses, is how a claim becomes a fact instead of a theft.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} reaches a half-step behind someone else, and two hands close on the staff at once. Two claims on one banner, with an audience — this will not be settled by talking.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'war_trophy.contest',
        name: 'The Contest',
        reach: 'shadow',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'The rival holds the staff and will not swing first, which means this gets settled in front of the witnesses rather than between the two of them. {actor} starts building the case the witnesses will accept.',
        onSuccess: {
          narrative: '{actor} names the two people who saw the banner fall and asks them, out loud, who reached it first. The rival lets go rather than be told the answer by a crowd.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The witnesses do not remember it as {actor} needs them to. The rival walks off with the banner, and the version of the afternoon that gets told afterwards is the rival\'s.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'war_trophy.possession',
        name: 'The Possession',
        reach: 'iron',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 3,
        narrative: 'A banner is only cloth until people start acting as though it decides who they follow. Within a week two parties have sent word asking after it, and one of them did not ask politely.',
        onSuccess: {
          narrative: '{actor} keeps it in the open where it can be seen, and keeps the ground around it clear. Both parties send a second message; neither sends anyone.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.8, condition: 0.2 },
          },
        },
        onFailure: {
          narrative: 'The second party comes at night and does not come to talk. {actor} keeps a life and loses a banner, and within the month it flies over a camp two valleys away.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { possession: 0.8, condition: 0.2 },
          },
        },
      },
    ],
  },
  {
    id: 'encounter.sacred_offering',
    stakes: {
      goal: 'make an offering the shrine will accept',
      risk: 'balk at the shrine\'s price and walk away empty',
      won: 'gave the shrine a year and took its warmth back',
      lost: 'balked at the shrine\'s price and left the knife on the stone',
    },
    name: 'The Sacred Offering',
    locationTypes: ['shrine', 'temple'],
    reachPrimary: 'veil',
    reachSecondary: 'heart',
    encounterType: 'acquire',
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.acquire,
    steps: [
      {
        id: 'sacred_offering.preparation',
        name: 'The Preparation',
        reach: 'spirit',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        narrative: 'The shrine takes offerings but names no price, which makes it harder rather than easier. {actor} has to choose an object whose loss will actually be felt — the giving is the measure, not the goods.',
        onSuccess: {
          narrative: '{actor} brings the good knife rather than the spare. It is the one that would be missed, which is the only test the shrine applies.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} brings what was easiest to spare, and it sits on the stone looking exactly like what it is. The shrine stays a shrine and does not become more than that.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'sacred_offering.ritual',
        name: 'The Ritual',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'The words are fixed and short, and everyone in the valley knows them. Which means the words carry no weight on their own — all that is left to bring is meaning them.',
        onSuccess: {
          narrative: '{actor} says the fixed words slowly enough to hear them. Halfway through the second line the air in the shrine goes cold, and it stays cold until the last word is out.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} gets through the words at speed, correct in every syllable. The air does not change. The knife stays on the stone, and it is still a knife.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'sacred_offering.blessing',
        name: 'The Blessing',
        reach: 'spirit',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 3,
        narrative: 'What comes back is not a gift. It is an exchange, and the shrine names its half plainly: a year off the far end of {actor}\'s life, taken now rather than then.',
        onSuccess: {
          narrative: '{actor} agrees to the year and feels it go — not as pain, but as a subtraction, like a coin counted out of a purse in the dark. What arrives in its place is warm, and it stays.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.8, condition: 0.2 },
          },
        },
        onFailure: {
          narrative: '{actor} does not agree to the year. The cold leaves the shrine all at once, and the knife stays on the stone — {actor} finds {they} cannot pick it up again.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { possession: 0.8, condition: 0.2 },
          },
        },
      },
    ],
  },
  {
    id: 'encounter.rare_material',
    stakes: {
      goal: 'prove the old seam and haul the load to the buyer',
      risk: 'lose a third of the load to a broken axle, and its coin',
      won: 'brought the load in whole at the agreed price',
      lost: 'lost a third of the load and came away poorer',
    },
    // THR-1952 S2 — the Means half of this row of the money-encounter outcome table (THR-1872).
    // THR-1953 (S3): the world half of the outcome research row (THR-1872).
    outcomeEffects: {
      critical_success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP }, { kind: 'economy_shift', quantity: 'stock', amount: -W_STOCK.small, good: 'deposit' }],
      success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP }, { kind: 'economy_shift', quantity: 'stock', amount: -W_STOCK.small, good: 'deposit' }],
      failure: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP }],
      critical_failure: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP }],
    },
    name: 'The Rare Material',
    locationTypes: ['mining', 'camp', 'wilderness', 'unexplored_poi'],
    reachPrimary: 'stone',
    reachSecondary: 'gold',
    encounterType: 'acquire',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.acquire,
    steps: [
      {
        id: 'rare_material.search',
        name: 'The Search',
        reach: 'stone',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        narrative: 'The seam is supposed to run under this slope, on the word of a survey forty years old and one man who says his father worked it. {actor} has three days of daylight to test both claims.',
        onSuccess: {
          narrative: '{actor} follows the wet line down the slope instead of the old survey marks, and finds the seam exposed where a winter\'s runoff cut the bank back.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} works the slope for three days and turns up country rock and more country rock. The survey was forty years old, and the man\'s father may have meant a different slope entirely.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'rare_material.extraction',
        name: 'The Extraction',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'The seam runs under grazing land, which makes this two problems. The rock has to come out without bringing the slope with it, and the family that grazes the slope has to agree to let it happen.',
        onSuccess: {
          narrative: '{actor} settles with the family on a share of the take rather than a flat fee, which costs more and ends the argument. The rock comes out in clean blocks over eight days.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} cuts too close to the fault and the seam comes out as gravel. It is the same rock at a fraction of the price, and the family watched the whole eight days of it.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'rare_material.transport',
        name: 'The Transport',
        reach: 'stone',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 3,
        narrative: 'Eleven days to the buyer, four of them through country where the roads are a courtesy. A loaded cart moves at the speed of its worst stretch and is visible from a long distance off.',
        onSuccess: {
          narrative: '{actor} moves in short stages and pays for company on the two worst days. The load arrives whole, and the buyer honours the price agreed before the seam was proven.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.8, condition: 0.2 },
            tagFilters: ['#survival'],
          },
        },
        onFailure: {
          narrative: 'The axle goes on the fourth day, in the stretch with no houses on it. By the time {actor} reaches the buyer the load is two-thirds of what left, and the price has moved against {them} besides.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { possession: 0.8, condition: 0.2 },
            tagFilters: ['#survival'],
          },
        },
      },
    ],
  },
  {
    id: 'encounter.forbidden_tome',
    stakes: {
      goal: 'steal the forbidden book from the warded library',
      risk: 'drop the book on the stairs and flee out the window',
      won: 'carried the forbidden book out in a grain sack',
      lost: 'dropped the book on the stairs and fled out the window',
    },
    name: 'The Forbidden Tome',
    locationTypes: ['tower', 'ruins', 'capital'],
    reachPrimary: 'shadow',
    reachSecondary: 'veil',
    encounterType: 'acquire',
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.acquire,
    steps: [
      {
        id: 'forbidden_tome.location',
        name: 'The Location',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        narrative: 'The book is in no catalogue, which is itself a record of a kind. {actor} works backwards from the people who have cited it, and three of the four citations lead to the same private library.',
        onSuccess: {
          narrative: 'The fourth citation names a room. {actor} finds the house on a tax roll and the room on a builder\'s plan, and both are still standing.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'Every citation leads to another citation, and the chain runs out in a letter that references the book without saying where it sat. The trail is not cold so much as circular.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'forbidden_tome.infiltration',
        name: 'The Infiltration',
        reach: 'veil',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'The room is warded and the house is staffed. The wards are old enough to be predictable and the staff are not, which reverses the usual order of the problem.',
        onSuccess: {
          narrative: '{actor} goes in during the hour the house is loudest, when the staff are all accounted for elsewhere and one more set of footsteps is only the house being used. The wards read the footsteps as household.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'A maid comes up the back stairs an hour early. {actor} is out of the house before the shouting organises into a search, and the room will be watched from tonight onward.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'forbidden_tome.claiming',
        name: 'The Claiming',
        reach: 'shadow',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 3,
        narrative: 'The book comes off the shelf harder than it should, as though the shelf holds an opinion about it. {actor} has the rest of the loud hour to be out of the house with it.',
        onSuccess: {
          narrative: '{actor} gets it into a grain sack and walks out through the kitchen door with the rest of the evening\'s traffic. The house will not know the book is gone for a month, and by then {actor} will have read it.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.8, condition: 0.2 },
            tagFilters: ['#ancient', '#arcane'],
          },
        },
        onFailure: {
          narrative: 'The book comes off the shelf and the wards read it leaving. {actor} drops it on the stairs and takes the window, and the last sight of it is a servant setting it back in its place with a cloth over both hands.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { possession: 0.8, condition: 0.2 },
            tagFilters: ['#ancient', '#arcane'],
          },
        },
      },
    ],
  },
  // ────────────────────────────────────────────────────────────────────
  // CREATE (5 new templates; trial_of_flame is already in initial 10)
  // ────────────────────────────────────────────────────────────────────
  {
    id: 'encounter.brew_potion',
    stakes: {
      goal: 'brew the potion down to one vial',
      risk: 'burn the whole batch to a black ring',
      won: 'brewed the potion down to one good vial',
      lost: 'burned the whole batch to a black ring',
    },
    name: 'The Brew Potion',
    locationTypes: ['hamlet', 'shrine', 'camp', 'ruined_village'],
    reachPrimary: 'gold',
    reachSecondary: 'veil',
    encounterType: 'create',
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.create,
    steps: [
      {
        id: 'brew_potion.gathering',
        name: 'The Gathering',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE,
        duration: 3,
        narrative: 'The recipe calls for three herbs that grow nowhere convenient — one in standing water, one in deep shade, one only where a tree has fallen and rotted. {actor} goes out with a basket and a long afternoon.',
        onSuccess: {
          narrative: '{actor} comes back with all three, and the third one twice, because the first was picked too young.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'Two of the three, and the third replaced with a cousin close enough to argue about. The recipe will notice.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'brew_potion.brewing',
        name: 'The Brewing',
        reach: 'veil',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 4,
        narrative: 'The blend goes in in order and at heat, and the asking is done aloud. {actor} keeps {their} voice level and adds the shade-herb last.',
        onSuccess: {
          narrative: 'The surface goes still, and stays still when the pot is knocked. The asking was answered.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The mixture separates and stays separated. Oil on top, grit at the bottom, and no magic in either.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'brew_potion.distillation',
        name: 'The Distillation',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 5,
        narrative: 'What is in the pot is a cauldron of medicine. What is wanted is one vial. The reduction takes hours, and the magic burns off before the water does.',
        onSuccess: {
          narrative: '{actor} stops the reduction one breath before the colour turns, and bottles it warm. One vial, holding everything the cauldron held.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 1.0 },
            tagFilters: ['#veil'],
          },
        },
        onFailure: {
          narrative: 'It reduces past the point of return while {actor}\'s back is turned. What is left in the pot is a black ring, and the ring is all of it.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { possession: 1.0 },
            tagFilters: ['#veil'],
          },
        },
      },
    ],
  },
  {
    id: 'encounter.inscribe_ward',
    stakes: {
      goal: 'cut and bind the old ward to the stone',
      risk: 'see the binding fail and the ward go dead',
      won: 'cut and bound the old ward to the stone',
      lost: 'watched the binding fail and the ward go grey',
    },
    name: 'The Inscribe Ward',
    locationTypes: ['tower', 'temple', 'ruins', 'ruined_tower'],
    reachPrimary: 'veil',
    reachSecondary: 'eye',
    encounterType: 'create',
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.create,
    steps: [
      {
        id: 'inscribe_ward.knowledge',
        name: 'The Knowledge',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE,
        duration: 3,
        narrative: 'The ward is old enough that nobody living has drawn it correctly. {actor} starts where anyone would: with the books, and with the three of them that disagree.',
        onSuccess: {
          narrative: 'The disagreement turns out to be the answer. Two of the books copied a mistake; the third copied the ward. {actor} can draw it now.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'The books agree on the outer ring and part company after that. {actor} closes them knowing the shape and not the sequence, which is the half that matters.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'inscribe_ward.inscription',
        name: 'The Inscription',
        reach: 'veil',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 4,
        narrative: 'Forty-one marks, and the ward reads them in the order they were cut. {actor} works from the outside in, one mark to a sitting, hand braced against the stone.',
        onSuccess: {
          narrative: 'The last mark closes the ring, and the whole inscription settles half a hair deeper into the stone. The ward is awake.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The thirty-second mark runs long. It is a finger\'s width of extra line, and it makes the ward a decoration.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'inscribe_ward.activation',
        name: 'The Activation',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 5,
        narrative: 'A cut ward is a drawing until it is tied to the ground it sits on. The tying is done at night, out loud, and cannot be attempted twice.',
        onSuccess: {
          narrative: 'The air over the stone goes cold and stays cold. What comes at this place from now on will have to be invited.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 1.0 },
            tagFilters: ['#arcane'],
          },
        },
        onFailure: {
          narrative: 'The binding takes hold of the ground instead of the ward. The marks go grey from the centre outward, and by morning the stone is only stone.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { possession: 1.0 },
            tagFilters: ['#arcane'],
          },
        },
      },
    ],
  },
  {
    id: 'encounter.compose_saga',
    stakes: {
      goal: 'make the hall go quiet with a new saga',
      risk: 'sing it to the front two tables and lose the stage',
      won: 'made the hall go quiet with a new saga',
      lost: 'sang it to the front two tables and lost the stage',
    },
    name: 'The Compose Saga',
    locationTypes: ['town', 'city', 'capital'],
    reachPrimary: 'heart',
    reachSecondary: 'eye',
    encounterType: 'create',
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.create,
    steps: [
      {
        id: 'compose_saga.inspiration',
        name: 'The Inspiration',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE,
        duration: 3,
        narrative: 'A saga needs a spine — one true detail the rest can hang from. {actor} spends three days looking for it in other people\'s stories.',
        onSuccess: {
          narrative: 'It turns up in the part nobody thought was the point: a man who went back for a dog. The saga arranges itself around that.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'Every story {actor} turns up belongs to whoever told it first, and they told it better. Three days, and no spine.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'compose_saga.composition',
        name: 'The Composition',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 4,
        narrative: 'The spine is the easy part. What it needs now is four hundred lines that scan, in a meter a drunk room can still follow.',
        onSuccess: {
          narrative: 'It comes out in one long sitting and needs almost no cutting. {actor} reads it back at a whisper, and the meter holds from the first line to the last.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The lines scan and land flat. {actor} has written four hundred of them about a man and a dog, and left out why he went back.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'compose_saga.performance',
        name: 'The Performance',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 5,
        narrative: 'A hall with too many people in it and the beer already sold. {actor} has one verse to make them stop talking.',
        onSuccess: {
          narrative: 'The room goes quiet at the fourth line and stays quiet. When it ends nobody claps for a moment, which is better than clapping.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 1.0 },
          },
        },
        onFailure: {
          narrative: 'The room never stops talking. {actor} finishes it anyway, to the front two tables, and the landlord does not ask for a second night.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { possession: 1.0 },
          },
        },
      },
    ],
  },
  {
    id: 'encounter.craft_talisman',
    stakes: {
      goal: 'bind a spirit into a talisman',
      risk: 'drive the spirit off and keep only bone, wire and stone',
      won: 'bound the spirit into a warm talisman',
      lost: 'drove the spirit off and kept only bone, wire and stone',
    },
    name: 'The Craft Talisman',
    locationTypes: ['shrine', 'camp', 'wilderness', 'unexplored_poi'],
    reachPrimary: 'veil',
    reachSecondary: 'veil',
    encounterType: 'create',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.create,
    steps: [
      {
        id: 'craft_talisman.communion',
        name: 'The Communion',
        reach: 'spirit',
        difficulty: DIFFICULTY_BASE,
        duration: 3,
        narrative: 'A talisman is a house with a tenant, and the tenant is asked first. {actor} sits down where the spirit already lives and waits to be noticed.',
        onSuccess: {
          narrative: 'It comes close enough to be felt on the skin, and it stays. The tenant has agreed.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} sits until the light goes. The spirit is present the entire time and does not answer.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'craft_talisman.creation',
        name: 'The Creation',
        reach: 'veil',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 4,
        narrative: 'The house has to be built to fit. Bone, wire, and a stone the spirit picked out, worked small enough to hang from a neck.',
        onSuccess: {
          narrative: 'The pieces close around the stone and the weight changes in {actor}\'s palm. Heavier than it was, and warmer.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The wire is set a hair too tight. The stone cracks, the tenant leaves, and the rest comes apart in {actor}\'s hands.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'craft_talisman.binding',
        name: 'The Binding',
        reach: 'spirit',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 5,
        narrative: 'The last of it is an oath, said once, with terms on both sides. {actor} names what the spirit is given and what it is owed.',
        onSuccess: {
          narrative: 'The oath closes. The talisman goes quiet against the skin, and stays warm long after it should have cooled.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 1.0 },
            tagFilters: ['#arcane'],
          },
        },
        onFailure: {
          narrative: '{actor} names a term the spirit will not take. It is gone before the sentence finishes, and what is left is bone, wire, and a cold stone.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { possession: 1.0 },
            tagFilters: ['#arcane'],
          },
        },
      },
    ],
  },
  {
    id: 'encounter.raise_monument',
    stakes: {
      goal: 'raise a monument people will stop at',
      risk: 'leave a stone standing that nobody stops at',
      won: 'raised a monument people come back to',
      lost: 'named the wrong family first at a stone nobody visits',
    },
    name: 'The Raise Monument',
    locationTypes: ['capital', 'city', 'battleground'],
    reachPrimary: 'stone',
    reachSecondary: 'star',
    encounterType: 'create',
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.create,
    steps: [
      {
        id: 'raise_monument.design',
        name: 'The Design',
        reach: 'star',
        difficulty: DIFFICULTY_BASE,
        duration: 3,
        narrative: 'The commission is a monument. The argument is what it is a monument to. {actor} draws until the drawing answers that, then draws it again in stone thicknesses.',
        onSuccess: {
          narrative: 'The final drawing is plainer than the first six and reads from across a square. It will still read in two hundred years.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'The drawing is busy and clever and makes four points at once. From across the square it will make none of them.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'raise_monument.construction',
        name: 'The Construction',
        reach: 'stone',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 4,
        narrative: 'Forty hands, two seasons, and a quarry that ships short. {actor} spends more days arguing about stone than standing over it.',
        onSuccess: {
          narrative: 'The courses go up square, and the quarry is shamed into honest loads. It stands finished a week before the frost.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The base is laid on ground nobody tested. It settles unevenly over the winter, and by spring the crew has taken other work.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'raise_monument.dedication',
        name: 'The Dedication',
        reach: 'star',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 5,
        narrative: 'A monument becomes a monument when a crowd agrees it is one. The dedication is short, public, and cannot be given twice.',
        onSuccess: {
          narrative: '{actor} keeps it to four sentences and names the dead correctly. People come back to it the next day without being told to.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 1.0 },
          },
        },
        onFailure: {
          narrative: 'The speech runs long and names the wrong family first. The stone is standing. Nobody stops at it.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { possession: 1.0 },
          },
        },
      },
    ],
  },
  // ────────────────────────────────────────────────────────────────────
  // HIRE (6 templates, all new)
  // ────────────────────────────────────────────────────────────────────
  {
    id: 'encounter.recruit_militia',
    stakes: {
      goal: 'swear the farmers in as a militia',
      risk: 'get a fence of farmers who won\'t leave their fields',
      won: 'swore the farmers in one at a time',
      lost: 'got a fence of farmers, not a militia',
    },
    name: 'The Recruit Militia',
    locationTypes: ['hamlet', 'town', 'farmland', 'ruined_village', 'battleground'],
    reachPrimary: 'heart',
    reachSecondary: 'iron',
    encounterType: 'hire',
    reputationPolarity: 'positive', // lawful community defense recruitment (2a)
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.hire,
    steps: [
      {
        id: 'recruit_militia.selection',
        name: 'The Selection',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the `{adj}`/`{verb}` mad-lib shape (hire-family batch).
        // Register: a hire buys a promise, and the promise is only priced when keeping it
        // costs the hired party something. Calibrated against `encounter.trial_by_combat`
        // (THR-1036). Militia are the family's cheapest contract and its least enforceable.
        narrative: 'The call goes out at the mill and again at the well. {actor} watches who comes: a smith\'s daughter with a cooper\'s forearms, two brothers who arrive already arguing, an old man who fought once and wants to be asked again. Half of them are here because the harvest is in and the winter is long.',
        onSuccess: {
          narrative: '{actor} takes eleven and turns away nine, and does it in the open so the reasons are on the record. The nine grumble. The eleven stand straighter for having been chosen in front of witnesses.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'Six come forward, and two of those are boys lying about their age. {actor} takes the four who are not, and does not say aloud that four is not a militia.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'recruit_militia.training',
        name: 'The Training',
        reach: 'iron',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'A militia is not made of willing people. It is made of people who will hold a line on the third bad day. {actor} drills them in the stubble field until the shapes stop being instructions and start being habits.',
        onSuccess: {
          narrative: 'By the eighth day they form up without being told twice, and the brothers have stopped arguing where the others can hear. It is not discipline yet. It is the habit that discipline is built out of.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} pushes past what farmers will take from an outsider. Three stop coming. The rest keep coming and keep their hands in their pockets, which is worse than the three.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'recruit_militia.commitment',
        name: 'The Commitment',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'Drill is cheap. {actor} asks them to swear to muster when the horn goes — in weather, at night, with the crop standing in the field. Every face in the line does the arithmetic.',
        onSuccess: {
          narrative: 'They swear one at a time rather than together, which takes most of an afternoon and means more for taking it. The old man swears last and holds {actor}\'s wrist a moment afterward, a soldier\'s habit older than the oath.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The oath asks for the crop, and they will not give the crop. They will muster if the fighting reaches their own fields and not a mile past, and they say so to {actor}\'s face without shame. It is a fence, not a militia.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  {
    id: 'encounter.sway_mercenary',
    stakes: {
      goal: 'buy the mercenary captain\'s forty swords',
      risk: 'pay for the band and see it walk off to a better offer',
      won: 'bought the band and made leaving cost them more',
      lost: 'paid the band and kept it eleven days before it walked',
    },
    // THR-1952 S2 — the Means half of this row of the money-encounter outcome table (THR-1872).
    // THR-1953 (S3): the world half of the outcome research row (THR-1872).
    outcomeEffects: {
      critical_success: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP_BIG }, { kind: 'economy_shift', quantity: 'purse', amount: W_PURSE.step, targetFactionId: 'mercenary_company' }],
      success: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP_BIG }, { kind: 'economy_shift', quantity: 'purse', amount: W_PURSE.step, targetFactionId: 'mercenary_company' }],
      failure: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP }],
      critical_failure: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP }],
    },
    name: 'The Sway Mercenary',
    locationTypes: ['camp', 'battleground', 'fort'],
    reachPrimary: 'gold',
    reachSecondary: 'iron',
    encounterType: 'hire',
    reputationPolarity: 'positive', // legitimate mercenary hire — above-board offer with fair terms (2a)
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.hire,
    steps: [
      {
        id: 'sway_mercenary.approach',
        name: 'The Approach',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the mad-lib shape (hire-family batch). Mercenaries are
        // the family thesis at its plainest — coin buys attendance, and the contract is
        // tested on the day walking away pays better than staying.
        narrative: 'The band is camped where the road forks, which is a decision about tolls as much as water. {actor} comes in daylight, alone, with the coin visible and the terms short. The captain lets {them} stand a while before a stool is pushed out with a boot.',
        onSuccess: {
          narrative: 'The captain hears the number and does not laugh, which is the whole of the first hurdle. A cup is filled without being asked for. The talking starts.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'The number is low enough to be an insult, and {actor} learns this from the captain\'s face before the sentence is finished. The stool stays where it is. The camp goes back to its business around {them}.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'sway_mercenary.negotiation',
        name: 'The Negotiation',
        reach: 'iron',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'The captain has forty swords and a reputation for delivering exactly what was paid for, no less and never more. {actor} argues over the line where the contract ends, which is where the argument always is.',
        onSuccess: {
          narrative: 'They settle it in writing: what the band will do, what it will not, and what happens if the fighting outlasts the coin. The captain signs, and remarks that most employers skip the third clause and are surprised later.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} presses for a clause the captain will not sell — an obligation that outlasts the payment. The captain stands. Two of the band drift in behind {actor}\'s shoulder, unhurried, and the terms of the conversation change.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'sway_mercenary.loyalty',
        name: 'The Loyalty',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'The band takes half in advance, which is standard, and half on completion, which is where employers get clever and mercenaries get careful. {actor} has to decide how much of the second payment to hold back.',
        onSuccess: {
          narrative: '{actor} pays a third of the remainder early and unasked. The captain does the arithmetic aloud — the band now loses more by leaving than by staying — and grins at having been handled well. Loyalty is not what the coin buys. The price of walking is.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} holds the entire balance to the end, which is prudent and reads as distrust. The band honours the letter of the contract for eleven days. On the twelfth a better offer arrives from the other side, and the letter of the contract has no clause about that.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  {
    id: 'encounter.court_noble',
    stakes: {
      goal: 'win a place in the noble\'s house on fair terms',
      risk: 'see the house\'s name go to a less fussy candidate',
      won: 'won a place in the noble\'s house, two days a month free',
      lost: 'saw the house\'s name go to a less fussy candidate',
    },
    name: 'The Court Noble',
    locationTypes: ['capital', 'city', 'castle'],
    reachPrimary: 'heart',
    reachSecondary: 'gold',
    encounterType: 'hire',
    reputationPolarity: 'positive', // legitimate courtly employment — service rendered by merit (2a)
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.hire,
    steps: [
      {
        id: 'court_noble.presentation',
        name: 'The Presentation',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the mad-lib shape (hire-family batch). The court is the
        // family run backwards — here the noble is the buyer, and the price is quoted in
        // obligations rather than coin.
        narrative: 'The audience runs the length of a candle-mark and {actor} is fourth in a line of six. The three ahead are all asking for money. {actor} spends the wait learning what boredom looks like on this particular face, so as to recognise it later.',
        onSuccess: {
          narrative: '{actor} states the case in under a minute and stops talking while the noble is still interested. The candle has barely moved. The noble asks a question — the first real one of the afternoon — and the steward reaches for a pen.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} talks well past the point where the case was already made. The noble\'s attention withdraws in stages, politely, and by the end is being performed for the room. The steward\'s pen does not move.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'court_noble.demonstration',
        name: 'The Demonstration',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'Claims are cheap in a hall built to receive them. The noble sets {actor} a real problem out of the estate\'s own accounts — a mill that has lost money for two years under three different managers — and allows until evening.',
        onSuccess: {
          narrative: '{actor} has it by supper: the mill is sound, and the cartage contract is the theft. The noble reads the page twice, then looks up with the expression of a person revising an estimate upward.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} presents an answer that is tidy, plausible, and about the wrong half of the ledger. The noble declines to correct {them} in front of the room, which is a courtesy, and asks no second question, which is the verdict.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'court_noble.service',
        name: 'The Service',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'The offer, when it comes, is generous, and it is a leash. Retainer, lodging, the house\'s name standing behind {actor}\'s own — and the house\'s enemies inherited entire, and the expectation that {they} will be in this hall whenever the hall calls.',
        onSuccess: {
          narrative: '{actor} takes the position and negotiates two days a month that belong to no one but {them}. The noble allows it, amused, and has it entered in the book. Both parties understand that being written down is what makes it real.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} will not hand over the calendar, and the noble will not pay a retainer to a servant who keeps a door open. The refusal is received courteously and remembered precisely. The house\'s name goes to a candidate with fewer conditions attached.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  {
    id: 'encounter.bind_spirit',
    stakes: {
      goal: 'bind the spirit on clean terms',
      risk: 'bind it with a flaw the spirit will judge',
      won: 'bound the spirit with no loose clause',
      lost: 'bound the spirit with a flaw in the terms',
    },
    name: 'The Bind Spirit',
    locationTypes: ['shrine', 'temple', 'tower'],
    reachPrimary: 'veil',
    reachSecondary: 'veil',
    encounterType: 'hire',
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.hire,
    steps: [
      {
        id: 'bind_spirit.summoning',
        name: 'The Summoning',
        reach: 'spirit',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the mad-lib shape (hire-family batch). Same arithmetic as
        // the mercenary contract, with a counterparty that reads the terms more carefully
        // than the employer does. Uncanny, not pyrotechnic — the register canon's hard rule.
        narrative: '{actor} sets the circle in the old manner: salt, iron filings, and the name spoken once and not repeated. The temple is cold when {they} begin{s} and stays exactly as cold. Calling is the easy half. Being worth an answer is the other.',
        onSuccess: {
          narrative: 'The candle flames lean in toward the circle against the draught, and go on leaning. What has come does not show itself. It waits to hear why it was disturbed.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'The circle holds and the room stays as it was. {actor} speaks the name a second time, which the old manner forbids, and the silence that follows has the quality of having been considered and declined.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'bind_spirit.negotiation',
        name: 'The Negotiation',
        reach: 'veil',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'The spirit wants what it cannot reach unaided, and it will not name that until {actor} has offered first. Every offer teaches it more about {actor} than {they} learn{s} in return.',
        onSuccess: {
          narrative: 'They settle on years — a count of {actor}\'s own, paid at the end rather than the beginning. The spirit accepts with an eagerness that {actor} files away to examine later.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} offers memory, then blood, then service, and each is declined with the patience of a creature that has nowhere else to be. The last refusal comes with a suggestion of what would be accepted instead. {actor} has not the stomach for it.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'bind_spirit.binding',
        name: 'The Binding',
        reach: 'spirit',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'The binding is one sentence and every word of it bears load. {actor} must say what the spirit will do, for how long, and on what release — aloud, once, with no correction permitted afterward.',
        onSuccess: {
          narrative: '{actor} names the terms cleanly and leaves no clause to lean on. The cold goes out of the room all at once. What remains is bound, and attends, and is not tame.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} says "until I have no further need of you" and hears the flaw in it a heartbeat too late. The binding takes. It will hold for precisely as long as the spirit agrees the need is real, and the spirit is now the judge of that.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  {
    id: 'encounter.rally_faithful',
    stakes: {
      goal: 'get the congregation to leave for the fortnight',
      risk: 'watch the room find its reasons to stay home',
      won: 'sent twenty-two of the faithful out before dawn',
      lost: 'watched the room find its reasons to stay home',
    },
    name: 'The Rally Faithful',
    // THR-1993: the stake is her own congregation and her sermon.
    protagonistRoles: ['priest', 'acolyte', 'chaplain', 'pilgrim', 'warrior_priest', 'paladin', 'monk', 'oracle'],
    locationTypes: ['temple', 'shrine', 'town'],
    reachPrimary: 'heart',
    reachSecondary: 'veil',
    encounterType: 'hire',
    reputationPolarity: 'positive', // lawful religious community organization — communal and voluntary (2a)
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.hire,
    steps: [
      {
        id: 'rally_faithful.preaching',
        name: 'The Preaching',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the mad-lib shape (hire-family batch). The unpaid hire —
        // belief is the currency here, which makes it cheap to raise and impossible to bank.
        narrative: 'The temple seats ninety and about sixty come, most of them out of habit rather than heat. {actor} has one sermon in which to turn attendance into intent, and this congregation has sat through a great many sermons.',
        onSuccess: {
          narrative: '{actor} stops preaching about the god and starts preaching about the road outside, and the room changes temperature. Afterward nobody leaves promptly. They stand in the aisle asking what happens next.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'The sermon is correct in every particular and moves no one. The congregation files out on time and kindly, the manner of a room emptying after a duty has been discharged.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'rally_faithful.organization',
        name: 'The Organization',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'Fervour keeps badly. {actor} has until the week takes the heat out of them to give sixty willing people specific work with names written against it.',
        onSuccess: {
          narrative: 'By the third day there is a roster, a store of grain in the undercroft, and an argument about who holds the keys — which {actor} counts as the best of the three signs. People argue about keys once the work has become theirs.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} keeps every decision in {their} own hands, and sixty people stand about waiting to be told. Willingness does not survive going unused. By the week\'s end it is thirty, and the thirty have come to watch.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'rally_faithful.mission',
        name: 'The Mission',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'The ask is real now: a fortnight\'s walk, at their own cost, to a place with a reputation. {actor} puts it to them plainly rather than beautifully, because they will be a long distance from the beautiful version by the time it gets hard.',
        onSuccess: {
          narrative: 'Twenty-two go, and they are not the twenty-two {actor} expected — the loudest stay home and the quiet ones pack. They leave before dawn to avoid a send-off. Faith that declines an audience is the kind that arrives.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} asks for the fortnight and the room finds its reasons: the season, the children, a duty at home. None of the reasons are lies. The congregation keeps its faith, and keeps it here, where it costs a morning a week.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  {
    id: 'encounter.hire_guide',
    stakes: {
      goal: 'hire a guide who gets them across',
      risk: 'arrive four days late and short of water',
      won: 'hired a guide who got them across',
      lost: 'arrived four days late and short of water',
    },
    name: 'The Hire Guide',
    locationTypes: ['wilderness', 'oasis', 'camp', 'unexplored_poi'],
    reachPrimary: 'star',
    reachSecondary: 'gold',
    encounterType: 'hire',
    reputationPolarity: 'positive', // above-board guide hire for legitimate expedition (2a)
    threatRating: 'trivial',
    intrinsicTier: 'background',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.hire,
    steps: [
      {
        id: 'hire_guide.search',
        name: 'The Search',
        reach: 'star',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the mad-lib shape (hire-family batch). The family's
        // cheapest contract and the one whose counterparty is hardest to test before the
        // money is spent — competence here is only demonstrable once it is too late to shop.
        narrative: 'Four people at the waystation claim the route. {actor} quizzes each of them on the crossing itself. Which wells hold in a dry year? Where does the grass fail?',
        onSuccess: {
          narrative: '{actor} knows enough of the route to test them. Only one passes. She names the dry well at the third camp and the long stretch after it, and she is hired.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} does not know the route well enough to catch a wrong answer. {actor} hires the most confident of the four. The first day is flat and tests nothing.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'hire_guide.negotiation',
        name: 'The Negotiation',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'The guide asks a flat fee, half in advance. {actor} counters with less in advance and a bonus on arrival — the same coin, arranged so that some of it still matters on the fourth day.',
        onSuccess: {
          narrative: 'They settle slightly above what {actor} wanted and comfortably short of insult, with the bonus tied to the day of arrival rather than the fact of it. The guide starts talking about the route unprompted, which is the first work done for free.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The haggling runs three rounds past where it should have stopped, and {actor} wins the rate. The guide takes the job at a price {they} resent{s} being offered, and resentment is a poor navigator.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'hire_guide.journey',
        name: 'The Journey',
        reach: 'star',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'On the fourth day the route stops matching the ground under it. The season has moved the water. {actor} and the guide have to find the new crossing by the grass and the stars.',
        onSuccess: {
          narrative: '{actor} takes a bearing on the stars at dusk. The green line of the grass leads to the new water. They lose half a day instead of two. {actor} pays the bonus at the gate and asks about the return leg.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The guide holds to the described route for another day and a half rather than own a bad turn. They arrive four days late and short of water, and the fee is the smallest part of what the delay costs {actor}.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  // ────────────────────────────────────────────────────────────────────
  // DUEL (6 new; warlords_crucible is already in initial 10)
  // ────────────────────────────────────────────────────────────────────
  {
    id: 'encounter.tavern_brawl',
    stakes: {
      goal: 'come through the tavern brawl and settle the bill',
      risk: 'be shut out of every door that matters in town',
      won: 'came through the brawl and paid the keeper square',
      lost: 'got banned from the tavern in front of everyone',
      lostBadly: 'was shut out of every door that matters in town',
    },
    name: 'The Tavern Brawl',
    locationTypes: ['town', 'hamlet', 'camp', 'ruined_village'],
    reachPrimary: 'iron',
    reachSecondary: 'gold',
    encounterType: 'duel',
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.duel,
    secretDiscovery: { onSuccess: true, sourceName: 'observation' },
    steps: [
      {
        id: 'tavern_brawl.provocation',
        name: 'The Provocation',
        reach: 'iron',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the `{adj}`/`{verb}` mad-lib shape (duel-family batch).
        narrative: 'A drunk at the long table has decided {actor} is worth insulting, and has an audience for it. The room quiets by half, the way rooms do.',
        onSuccess: {
          narrative: '{actor} says almost nothing and does not move. The drunk runs out of material, and his friends develop an interest in their drinks.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} answers in kind, which is the one reply that could not be walked back. The drunk swings before the sentence lands.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'tavern_brawl.fighting',
        name: 'The Fighting',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 1,
        narrative: 'The table goes over. The drunk has three friends, the room has no room, and every one of them stands between {actor} and the door.',
        onSuccess: {
          narrative: '{actor} works close, where numbers matter less. All four end up on the boards, and {actor} is bleeding from the ear and still upright.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} goes under the weight of them. The night ends face down on the cobbles with the door shut behind {them}.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'tavern_brawl.aftermath',
        name: 'The Aftermath',
        reach: 'iron',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'The keeper comes out of the back with a ledger and a look. Broken furniture is a number, and the number is coming to {actor}.',
        criticalSuccessAfterimage: '{actor} not only settles the keeper\'s rage but leaves the tavern better than {they} found it — the broken table replaced, a song started, {their} name buying a round it did not pay for. This becomes the house\'s favorite story about the night everything nearly went wrong.',
        criticalFailureAfterimage: 'The keeper\'s anger finds a footing {actor} cannot argue past, and by morning the whole town has the tale — the stranger who broke the place and could not make it right. The doors that matter here shut ahead of {them}.',
        onSuccess: {
          narrative: '{actor} pays the number without arguing it, then pays a little past it. The keeper puts the ledger away and pours {them} one on the house.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { condition: 0.6, possession: 0.4 },
          },
        },
        onFailure: {
          narrative: '{actor} has no coin and no argument the keeper wants to hear. The banning is done at volume, in front of everyone who watched the fight.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { condition: 0.6, possession: 0.4 },
          },
        },
      },
    ],
  },
  {
    id: 'encounter.arcane_duel',
    stakes: {
      goal: 'beat the mage in the witnessed duel',
      risk: 'go down on the flagstones to the mage\'s counter',
      won: 'made the mage yield in the old form',
      lost: 'went down on the flagstones to the counter',
    },
    name: 'The Arcane Duel',
    locationTypes: ['tower', 'temple', 'ruins'],
    reachPrimary: 'veil',
    reachSecondary: 'eye',
    encounterType: 'duel',
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.duel,
    steps: [
      {
        id: 'arcane_duel.challenge',
        name: 'The Challenge',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the `{adj}`/`{verb}` mad-lib shape (duel-family batch).
        narrative: 'A mage lays a challenge down in front of witnesses, phrased so that refusing it is also an answer. The room waits to see which one {actor} gives.',
        onSuccess: {
          narrative: '{actor} accepts flatly, without dressing it up. The mage reconsiders the shape of his afternoon.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} accepts a beat too late and a word too carefully. The mage smiles at the pause, having already learned what he came to learn.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'arcane_duel.casting',
        name: 'The Casting',
        reach: 'veil',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 1,
        narrative: 'It is not a contest of force. Each of them shapes the air and waits to see what the other does about it, and the cost is paid in attention.',
        onSuccess: {
          narrative: '{actor} holds the working longer than the mage expects and turns it back on him. He gives ground across the flagstones, one careful step at a time.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor}\'s working comes apart at the seam. What the mage sends after it does not miss, and {actor} gives up the floor to keep {their} feet.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'arcane_duel.victory',
        name: 'The Victory',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'Both of them are down to one working apiece, and both know it. The next thing either of them does will be the last thing.',
        onSuccess: {
          narrative: '{actor} goes first and goes through. The mage\'s guard folds, and he says the word for surrender in the old form, which costs him more than the duel did.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { condition: 0.6, possession: 0.4 },
            tagFilters: ['#arcane'],
          },
        },
        onFailure: {
          narrative: '{actor} goes first and comes up short by a hand\'s breadth. The counter lands clean, and the flagstones arrive faster than expected.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { condition: 0.6, possession: 0.4 },
            tagFilters: ['#arcane'],
          },
        },
      },
    ],
  },
  {
    id: 'encounter.arena_combat',
    stakes: {
      goal: 'win the arena bout and the crowd',
      risk: 'be carried out under the gate by attendants',
      won: 'won the bout and the crowd\'s cheers',
      lost: 'was carried out under the gate',
    },
    name: 'The Arena Combat',
    locationTypes: ['city', 'capital', 'battleground'],
    reachPrimary: 'iron',
    reachSecondary: 'star',
    encounterType: 'duel',
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.duel,
    steps: [
      {
        id: 'arena_combat.entry',
        name: 'The Entry',
        reach: 'star',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the `{adj}`/`{verb}` mad-lib shape (duel-family batch).
        narrative: 'The gate lifts onto sand that has been raked and does not look it. The crowd has been drinking since noon and wants a name to shout.',
        onSuccess: {
          narrative: '{actor} walks the sand slowly and gives them the pause before giving them the name. By the far wall the noise has turned into a chant.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} comes out too fast, and the crowd reads it as nerves. The chant that starts is not the one {actor} wanted.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'arena_combat.combat',
        name: 'The Combat',
        reach: 'iron',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 1,
        narrative: 'Two of them, sent in staggered so the second arrives while {actor} is busy. The sand is deep along the wall, and everyone in the stands knows it.',
        onSuccess: {
          narrative: '{actor} takes the first at the edge of the deep sand and the second before he finishes turning. It ends quickly enough that the crowd feels cheated and cheers regardless.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} is worked toward the deep sand and spends the whole bout staying out of it. Both of them are still standing when the horn goes.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'arena_combat.triumph',
        name: 'The Triumph',
        reach: 'star',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: '{actor} is the last one upright, which in this place is a question rather than an answer. The crowd decides what it saw, and the crowd is not reliable.',
        onSuccess: {
          narrative: '{actor} raises a hand and the stands come apart. By evening there are three versions of the fight in the wine shops, and all of them are generous.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { condition: 0.6, possession: 0.4 },
          },
        },
        onFailure: {
          narrative: '{actor}\'s legs go on the walk back, and the noise turns while the gate is still ahead of {them}. Two attendants carry {them} out under it.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { condition: 0.6, possession: 0.4 },
          },
        },
      },
    ],
  },
  {
    id: 'encounter.shadow_ambush',
    stakes: {
      goal: 'turn on the assassin following them',
      risk: 'lose the assassin, who now knows their face',
      won: 'turned the hunt on the assassin and finished it',
      lost: 'lost the assassin, who now knows their face',
    },
    name: 'The Shadow Ambush',
    locationTypes: ['ruins', 'wilderness', 'camp', 'unexplored_poi'],
    reachPrimary: 'shadow',
    reachSecondary: 'iron',
    encounterType: 'duel',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.duel,
    steps: [
      {
        id: 'shadow_ambush.detection',
        name: 'The Detection',
        reach: 'shadow',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the `{adj}`/`{verb}` mad-lib shape (duel-family batch).
        narrative: 'A stone turns over somewhere behind and to the left, and then does not turn over again, which is worse. Someone has been walking in {actor}\'s footsteps for a while.',
        onSuccess: {
          narrative: '{actor} stops walking and turns before the killer expects it. The advantage he bought over the last mile is gone in one step.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} keeps walking. The first {actor} knows of him is a hand on the shoulder and a blade already moving.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'shadow_ambush.combat',
        name: 'The Combat',
        reach: 'iron',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 1,
        narrative: 'He fights the way ambushers do once the ambush is gone — close, fast, and already looking for the exit. There is no ground here that favors either of them.',
        onSuccess: {
          narrative: '{actor} gets inside his reach and stays there. He breaks off with a ruined arm and takes the dark with him.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} covers the wrong line twice. The second cut goes deep along the ribs, and the dark is suddenly all his.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'shadow_ambush.pursuit',
        name: 'The Pursuit',
        reach: 'shadow',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'He is wounded and running, and wounded men leave a line to follow. Following it into the ruins is exactly what he would want.',
        onSuccess: {
          narrative: '{actor} follows the blood and does not follow it into the obvious place. He is waiting in the second-most obvious one, and it goes badly for him.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { condition: 0.6, possession: 0.4 },
          },
        },
        onFailure: {
          narrative: '{actor} loses the line at the treeline and casts about until the light goes. The assassin is clear, and he has {actor}\'s face now.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { condition: 0.6, possession: 0.4 },
          },
        },
      },
    ],
  },
  {
    id: 'encounter.trial_by_combat',
    stakes: {
      goal: 'win the trial by combat and the verdict',
      risk: 'be sentenced even after winning the fight',
      won: 'came out of the trial with an innocent verdict',
      lost: 'won on the sand and was sentenced anyway',
    },
    name: 'The Trial By Combat',
    locationTypes: ['castle', 'fort', 'capital'],
    reachPrimary: 'iron',
    reachSecondary: 'heart',
    encounterType: 'duel',
    threatRating: 'deadly',
    intrinsicTier: 'story_beat',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.duel,
    steps: [
      {
        id: 'trial_by_combat.accusation',
        name: 'The Accusation',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        // THR-1036: authored out of the `{adj}`/`{verb}` mad-lib shape. The word pools now
        // resolve corpus-wide, but a template the player was reported reading deserves
        // written prose, not a substitution that happens to be grammatical.
        narrative: 'The charge is read twice — once in law, once in plain words — so nobody can claim they misheard it. {actor} is offered the old remedy: answer it in court, or answer it with a blade.',
        onSuccess: {
          narrative: '{actor} answers without raising {their} voice. The court had prepared for shouting, and the quiet unsettles it more.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} says too much, and the wrong parts of it. By the time {they} stop{s}, half the room has already decided, and the trial is a formality with swords in it.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'trial_by_combat.combat',
        name: 'The Combat',
        reach: 'iron',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 1,
        narrative: 'The floor is cleared and sanded for grip. The accuser has fought on these boards before and knows which ones give. {actor} learns them at speed.',
        onSuccess: {
          narrative: '{actor} ends it in three exchanges. The accuser stays down, still breathing — which the court notes, and the crowd resents.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The accuser is patient and {actor} is not. A shoulder gives, then a knee, and the sand takes the rest. {actor} is still alive when it stops, which the room reads as its own verdict.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'trial_by_combat.judgment',
        name: 'The Judgment',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'Winning the fight is not the same as winning the case, and the court takes its time making that clear. The judges confer behind a screen while {actor} waits in the sand.',
        onSuccess: {
          narrative: 'The verdict comes back innocent. Nobody uses the word proven. {actor} is free to go, and free to notice who will not meet {their} eye on the way out.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { condition: 0.6, possession: 0.4 },
          },
        },
        onFailure: {
          narrative: 'The court rules the victory a technicality and sentences {actor} anyway. The law is satisfied. Nobody in the room pretends justice is.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { condition: 0.6, possession: 0.4 },
          },
        },
      },
    ],
  },
  {
    id: 'encounter.honor_duel',
    stakes: {
      goal: 'answer the noble\'s insult on the dueling grass',
      risk: 'be put on the grass in under a minute',
      won: 'took the noble\'s arm and stopped there',
      lost: 'was put on the grass in under a minute',
    },
    name: 'The Honor Duel',
    locationTypes: ['castle', 'capital', 'fort'],
    reachPrimary: 'iron',
    reachSecondary: 'heart',
    encounterType: 'duel',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.duel,
    steps: [
      {
        id: 'honor_duel.insult',
        name: 'The Insult',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the `{adj}`/`{verb}` mad-lib shape (duel-family batch).
        // Sits directly beside `encounter.trial_by_combat`, the THR-1036 exemplar, so the
        // register is calibrated against it rather than derived independently.
        narrative: 'The noble makes it loud enough to carry and light enough to deny, which is the craft of it. The room turns to see whether {actor} knows the difference.',
        onSuccess: {
          narrative: '{actor} answers in the same register and no louder, and the denial stops being available. The seconds are named before the wine is finished.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} answers too plainly for a room that runs on the other thing. The insult is left standing, and the court agrees, without discussing it, that it heard no such remark.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'honor_duel.preparation',
        name: 'The Preparation',
        reach: 'iron',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 1,
        narrative: 'A day to prepare — enough time to get ready, and far too much time to think. {actor}\'s seconds settle the ground, the hour, and the blades.',
        onSuccess: {
          narrative: '{actor} sleeps, eats, and works the wrist until it stops complaining. By dawn the waiting has been spent rather than endured.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} spends the night rehearsing the duel and arrives having already lost it several times. The wrist is ready. {actor} is not.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'honor_duel.engagement',
        name: 'The Engagement',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'Frost on the grass, and a surgeon standing well back with a bag he expects to open. The noble has done this before and is in no hurry.',
        onSuccess: {
          narrative: '{actor} takes the noble\'s arm on the third pass and stops there, which is a choice every witness can see being made. The court will talk about the stopping, not the cut.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { condition: 0.6, possession: 0.4 },
          },
        },
        onFailure: {
          narrative: '{actor} is put on the grass in under a minute. The surgeon does his work while the noble accepts congratulations a polite distance away.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { condition: 0.6, possession: 0.4 },
          },
        },
      },
    ],
  },
  // ────────────────────────────────────────────────────────────────────
  // STEAL (4 new; shadow_hunt is already in initial 10)
  // ────────────────────────────────────────────────────────────────────
  {
    id: 'encounter.pickpocket',
    // THR-2128: stakes and every line rewritten from scratch to Prose Doctrine v2.
    stakes: {
      goal: 'take the wool-buyer\'s purse unseen',
      risk: 'spend the night in the market lockup',
      won: 'took the wool-buyer\'s purse unseen',
      lost: 'was caught by the wrist and ran off empty-handed',
      lostBadly: 'spent the night in the market lockup',
    },
    // THR-1952 S2 — the Means half of this row of the money-encounter outcome table (THR-1872).
    outcomeEffects: {
      critical_success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP }],
      success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP }],
      success_at_cost: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP }],
    },
    name: 'The Pickpocket',
    locationTypes: ['town', 'city', 'capital'],
    // THR-2128: `urban` is exactly this placement, so it is the one class declared
    // (plan decision 2). Subtype set unchanged.
    settings: ['urban'],
    openings: {
      urban: '{name} reaches the market square at {location} as the stalls open.',
    },
    reachPrimary: 'shadow',
    reachSecondary: 'gold',
    encounterType: 'steal',
    threatRating: 'easy', // THR-1715 C2: a scene, not a chore — re-rated off daily life
    intrinsicTier: 'background',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.steal,
    steps: [
      {
        id: 'pickpocket.selection',
        name: 'The Selection',
        reach: 'shadow',
        difficulty: DIFFICULTY_BASE,
        duration: 2,
        narrative: 'The market is crowded today, and the wardens walk it in pairs. A thief was caught here this morning and beaten in front of the stalls.\n\n{actor} must choose whose purse to take without drawing a warden\'s eye.',
        successAtCostAfterimage: '{actor} picks out a wool-buyer with a full purse. But a stallholder has watched {actor} all morning and will know {their} face again.',
        criticalSuccessAfterimage: '{actor} picks out a wool-buyer with a full purse and learns his round. He pays at the same stalls each day and never checks his purse between them.',
        criticalFailureAfterimage: 'A warden sees {actor} watching the crowd and warns {them} off. {actor} picks out a wool-buyer anyway, with the warden still close by.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['shadow', 'insight'] },
        onSuccess: {
          narrative: '{actor} picks out a wool-buyer who counts his coin and puts the purse in a loose side pocket.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} cannot find a careless mark. In the end {actor} settles on a wool-buyer who keeps one hand near his purse.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'pickpocket.approach',
        name: 'The Approach',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 1,
        narrative: 'The wool-buyer stands at a busy stall. A stranger who walks straight up to him will be noticed.\n\n{actor} must get to his side without him seeing {actor} come.',
        successAtCostAfterimage: '{actor} reaches the wool-buyer, but only by pushing through a crowd. Two of the people {actor} pushed past will remember {them}.',
        criticalSuccessAfterimage: '{actor} arrives with a crowd arguing over dye, and the wool-buyer turns to join the argument. His purse is now within {actor}\'s reach.',
        criticalFailureAfterimage: 'The wool-buyer notices {actor} hanging about and keeps a hand on his purse. {actor} gets to his side, but he is now watching for thieves.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['finesse', 'social'] },
        onSuccess: {
          narrative: '{actor} joins a crowd arguing over the price of dye and steps out of it at the wool-buyer\'s side. No one sees {actor} arrive.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} walks up too directly, and the wool-buyer turns to look. He tucks his purse under his arm, so {actor} must wait for him to pay before trying.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'pickpocket.extraction',
        name: 'The Extraction',
        reach: 'shadow',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: '{actor} is at the wool-buyer\'s side. He is paying for cloth with the purse in his hand, and a warden is walking toward the stall.\n\n{actor} must take the purse before he puts it away.',
        successAtCostAfterimage: '{actor} gets the purse, but tears the pocket taking it. The wool-buyer feels it at once, and {actor} must run with the market shouting behind {them}.',
        criticalSuccessAfterimage: '{actor} takes the purse so cleanly that the wool-buyer does not notice it is gone until evening.',
        criticalFailureAfterimage: 'The wool-buyer catches {actor}\'s wrist and holds on until the wardens come. {actor} spends the night in the market lockup.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['finesse', 'shadow', 'peril'] },
        onSuccess: {
          narrative: '{actor} takes the purse as the wool-buyer puts it back. {actor} is gone into the crowd before he reaches for it again.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.7, condition: 0.3 },
          },
        },
        onFailure: {
          narrative: 'The wool-buyer feels {actor}\'s hand and grabs {their} wrist. He shouts for the wardens, and {actor} pulls free and runs off empty-handed.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { possession: 0.7, condition: 0.3 },
          },
        },
      },
    ],
  },
  {
    id: 'encounter.vault_heist',
    // THR-2128: stakes and every line rewritten from scratch to Prose Doctrine v2, plus
    // the missing afterimage ladder and a pure-fill dealt hand on every step. Only
    // `arcane` is whole inside this placement, and its line cannot read right at a
    // castle, so no `settings`: the arrival sentence leads step 0 (plan decision 2).
    stakes: {
      goal: 'carry the money out of the counting-house vault',
      risk: 'go over the wall with none of the money',
      won: 'got out by the coal chute with the money',
      lost: 'dropped the strongbox and got away with none of the money',
    },
    // THR-1952 S2 — the Means half of this row of the money-encounter outcome table (THR-1872).
    outcomeEffects: {
      critical_success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP_BIG }],
      success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP_BIG }],
    },
    name: 'The Vault Heist',
    locationTypes: ['castle', 'capital', 'tower'],
    reachPrimary: 'shadow',
    reachSecondary: 'eye',
    encounterType: 'steal',
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.steal,
    steps: [
      {
        id: 'vault_heist.planning',
        name: 'The Planning',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE,
        duration: 2,
        narrative: '{actor} comes to {location} to rob the vault under its counting-house.\n\nThe vault has one stair down and two locks. The last thief who tried it was caught on the stair and hanged.\n\n{actor} must learn the night clerk\'s habits before going in.',
        successAtCostAfterimage: '{actor} learns the clerk\'s habits, but a guard notices {actor} near the door too often. The guards are watching for {them} now.',
        criticalSuccessAfterimage: '{actor} learns the clerk\'s habits, and finds a copy of the second key in a locksmith\'s shop. Both locks will open for {actor}.',
        criticalFailureAfterimage: 'A guard catches {actor} drawing the building and takes the drawing. {actor} still knows when the clerk leaves, but the guard will know {their} face.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['insight', 'shadow'] },
        onSuccess: {
          narrative: '{actor} watches the counting-house for a week. The night clerk leaves his post for an hour each night, and that hour is when {actor} will go in.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} learns when the clerk leaves his post, but not how to open the second lock. {actor} will have to go in without knowing.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'vault_heist.infiltration',
        name: 'The Infiltration',
        reach: 'shadow',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 1,
        narrative: 'The clerk has left his post. The stair is stone, and any noise on it carries to the room above.\n\n{actor} must reach the vault before the clerk comes back.',
        successAtCostAfterimage: '{actor} reaches the vault, but cuts {their} hand badly on the second lock. {actor} must carry the strongbox out bleeding.',
        criticalSuccessAfterimage: '{actor} reaches the vault, and the clerk does not come back until dawn. {actor} has the whole night to work.',
        criticalFailureAfterimage: '{actor} drops a tool on the stair, and the noise brings the clerk running. He sees {actor}\'s face before {actor} grabs the strongbox and runs.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['shadow', 'finesse'] },
        onSuccess: {
          narrative: '{actor} goes down the stair without a sound and opens the vault. The strongbox is inside.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} opens the vault, but the clerk comes back early. {actor} grabs the strongbox and has no time to close the vault behind {them}.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'vault_heist.escape',
        name: 'The Escape',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: '{actor} has the strongbox. Guards walk the square outside the counting-house all night.\n\n{actor} must get out of the counting-house with the money.',
        successAtCostAfterimage: '{actor} gets out with the money, but a guard sees {actor} go over the wall. The town watch will be looking for {them}.',
        criticalSuccessAfterimage: '{actor} gets out by the coal chute with the money, and is far from {location} by dawn.',
        criticalFailureAfterimage: 'A guard catches {actor} in the coal chute. {actor} fights free and runs, but leaves the money behind, and the guard has seen {actor}\'s face.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['insight', 'peril'] },
        onSuccess: {
          narrative: '{actor} leaves by the coal chute, which no guard is watching, and crosses the square with the money before dawn.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.7, condition: 0.3 },
          },
        },
        onFailure: {
          narrative: 'The coal chute is barred. {actor} drops the strongbox to climb the wall, and gets away with none of the money.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { possession: 0.7, condition: 0.3 },
          },
        },
      },
    ],
  },
  {
    id: 'encounter.grave_robbery',
    stakes: {
      goal: 'rob the captain\'s barrow of its gold',
      risk: 'drop the gorget and flee the barrow with the cold behind',
      won: 'robbed the captain\'s barrow and set the stone back',
      lost: 'dropped the gorget and fled the barrow with the cold behind',
    },
    // THR-1952 S2 — the Means half of this row of the money-encounter outcome table (THR-1872).
    outcomeEffects: {
      critical_success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP }],
      success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP }],
    },
    name: 'The Grave Robbery',
    locationTypes: ['ruins', 'ruined_village', 'battleground'],
    reachPrimary: 'shadow',
    reachSecondary: 'gold',
    encounterType: 'steal',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.steal,
    steps: [
      {
        id: 'grave_robbery.location',
        name: 'The Location',
        reach: 'shadow',
        difficulty: DIFFICULTY_BASE,
        duration: 2,
        narrative: 'The barrow field has forty mounds and one of them is worth opening. {actor} works from the old grave-tax rolls, which record what was buried with whom and were never meant to be read this closely.',
        onSuccess: {
          narrative: 'The rolls name a captain buried in harness. {actor} finds the mound by its frost, which lies thinner where the stone sits close under the turf.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} opens two mounds and finds a child and a horse. The rolls were copied badly a century ago, and the captain is under one of the other thirty-eight.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'grave_robbery.opening',
        name: 'The Opening',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 1,
        narrative: 'The capstone is set dry, without mortar, which means it can be lifted and will speak while it is lifted. {actor} works at it with a bar and a folded coat.',
        onSuccess: {
          narrative: 'The stone comes up onto the coat with barely a grind. The dark below it stays where it is, and the cold coming out of the hole is only cold.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The bar slips and the capstone drops back hard. The sound goes down into the ground rather than out of it, and what answers does not sound like an echo.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'grave_robbery.claiming',
        name: 'The Claiming',
        reach: 'shadow',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'The captain is still in harness, and the harness is still worth money. {actor} has as long as the air in the chamber stays breathable, which is not long.',
        onSuccess: {
          narrative: '{actor} takes the gorget and the rings and leaves the blade, which is bedded into the ribs and would need cutting free. The capstone goes back square, which is the part nobody bothers with.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.7, condition: 0.3 },
            tagFilters: ['#ancient'],
          },
        },
        onFailure: {
          narrative: '{actor} gets a hand on the gorget and then cannot make the hand let go of the barrow wall. The climb out costs the gorget, and the cold follows {them} across the field.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { possession: 0.7, condition: 0.3 },
            tagFilters: ['#ancient'],
          },
        },
      },
    ],
  },
  {
    id: 'encounter.smuggle_goods',
    stakes: {
      goal: 'run three crates of untaxed salt to the mill buyer',
      risk: 'lose the salt money and end up tied up in the mill',
      won: 'ran the salt crates to the mill buyer and got paid',
      lost: 'dropped the crates and their coin and ran for the road',
      lostBadly: 'was robbed of every coin and left tied up in the mill',
    },
    // THR-1952 S2 — the Means half of this row of the money-encounter outcome table (THR-1872).
    outcomeEffects: {
      critical_success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP_BIG }],
      success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP }],
      failure: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP }],
      critical_failure: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP_BIG }],
    },
    name: 'The Smuggle Goods',
    locationTypes: ['town', 'city', 'oasis'],
    reachPrimary: 'shadow',
    reachSecondary: 'gold',
    encounterType: 'steal',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.steal,
    steps: [
      {
        id: 'smuggle_goods.acquisition',
        name: 'The Acquisition',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE,
        duration: 2,
        narrative: 'The goods are three crates of untaxed salt in a yard behind a tannery, where the smell keeps honest people from lingering. {actor} has to buy them without leaving a name.',
        // THR-1666 S2: the missing afterimages and a dealt hand.
        successAtCostAfterimage: 'The seller hands over the crates but wants a third over the agreed price to do it. {actor} pays rather than argue in the yard.',
        criticalSuccessAfterimage: 'The seller is in a hurry and throws in a fourth crate to be rid of it. {actor} loads four and pays for three.',
        criticalFailureAfterimage: 'The crates are sand under a skin of salt, and two of the seller\'s friends block the gate while {actor} finds out. {actor} leaves the yard with nothing and a split lip.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['shadow', 'social'] },
        onSuccess: {
          narrative: 'The seller wants coin and no conversation, which suits. {actor} pays over a barrel head, and the crates are loaded before the price is repeated aloud.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'Two crates are salt and the third is sand with salt laid over the top. {actor} finds out at the barrel head, and the seller is already through the tannery gate.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'smuggle_goods.transportation',
        name: 'The Transportation',
        reach: 'shadow',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 1,
        narrative: 'The road has one checkpoint and the river has none, but the river has a ferryman who talks. {actor} takes the road, with the crates under a load of hides.',
        // THR-1666 S2: the missing afterimages and a dealt hand.
        successAtCostAfterimage: 'The cart gets through, but the guard keeps one crate as his fee. {actor} lets it go rather than have the rest searched.',
        criticalSuccessAfterimage: 'The guard knows the hide dealer and waves the cart through without a look. He even warns {actor} about the patrol on the east road.',
        criticalFailureAfterimage: 'The guard finds the salt and calls two more men. {actor} loses the crates and the cart, and walks back to town.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['shadow', 'journey'] },
        onSuccess: {
          narrative: 'The hides do the work. The checkpoint guard lifts one corner, decides against lifting the rest, and waves the cart through with the back of his hand.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The guard lifts the third hide instead of the first. The salt is counted out onto the road in front of {actor}, crate by crate, and the tally is written down.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'smuggle_goods.delivery',
        name: 'The Delivery',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'The buyer wants the crates at a mill outside the walls, after dark, which is either caution or a plan. {actor} arrives early to find out which.',
        // THR-1666 S2: the missing afterimages and a dealt hand.
        successAtCostAfterimage: 'The buyer pays, but in clipped coin worth two-thirds of its face. {actor} takes it rather than stand arguing at the mill after dark.',
        criticalSuccessAfterimage: 'The buyer pays in full, then buys the cart and the mule as well. {actor} walks home with twice the coin.',
        criticalFailureAfterimage: 'The buyer brought three men and no coin. They take the crates, the cart and {actor}\'s purse, and leave {actor} tied up in the mill until morning.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['shadow', 'peril'] },
        onSuccess: {
          narrative: 'The buyer comes alone and the coin is counted out on the millstone. {actor} leaves by a different road than the one {they} came in on.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.7, condition: 0.3 },
          },
        },
        onFailure: {
          narrative: 'There are four men at the mill and one of them is the buyer. {actor} leaves the crates in the yard and takes the road at a run, a mile off before the shouting stops.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { possession: 0.7, condition: 0.3 },
          },
        },
      },
    ],
  },
  {
    id: 'encounter.steal_secrets',
    stakes: {
      goal: 'copy the tower\'s letters and get down unseen',
      risk: 'be dragged off the wall with the copies found',
      won: 'copied the tower\'s letters and got down unseen',
      lost: 'was caught on the wall and the letters went back',
      lostBadly: 'broke loose from the guards, but lost the copies',
    },
    name: 'The Steal Secrets',
    locationTypes: ['castle', 'tower', 'capital'],
    reachPrimary: 'shadow',
    reachSecondary: 'eye',
    encounterType: 'steal',
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.steal,
    steps: [
      {
        id: 'steal_secrets.infiltration',
        name: 'The Infiltration',
        reach: 'shadow',
        difficulty: DIFFICULTY_BASE,
        duration: 2,
        narrative: 'The tower keeps its correspondence on the third floor and its guards on the first and second. {actor} goes up the outside, where the stonework is old enough to have handholds and sound enough to hold weight.',
        // THR-1667 S3: the missing afterimages and a dealt hand.
        successAtCostAfterimage: '{actor} reaches the window, but a handhold breaks away on the way up and drops into the yard. Someone below goes looking for what fell.',
        criticalSuccessAfterimage: 'On the way up {actor} passes a lit window and hears the steward give a guard the new watchword for the gate.',
        criticalFailureAfterimage: 'A handhold gives on the second floor. {actor} lands on the wall walk in front of a guard and runs for the dark with the alarm bell ringing.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['finesse', 'shadow'] },
        onSuccess: {
          narrative: '{actor} comes in through a window left open for the heat, and stands a while letting {their} eyes adjust. The floor below is loud with people who believe the stair is the only route up.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'A shutter swings on its own two floors up, and a guard on the wall walk looks for the reason. {actor} spends an hour flat against the stone, and goes back down the stones {they} climbed.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'steal_secrets.discovery',
        name: 'The Discovery',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 1,
        // The prior prose used `{their}` for the secrets' meaning, but the pronoun tokens
        // resolve to the acting agent — it rendered as the actor's. Third parties get nouns.
        narrative: 'The correspondence room is not locked, because a locked door on the third floor would tell everyone which door mattered. {actor} has to read enough to know what is worth taking.',
        // THR-1667 S3: the missing afterimages and a dealt hand.
        successAtCostAfterimage: '{actor} finds the letters worth having, but reads them by a candle stub and leaves a drop of wax on one sheet. A careful clerk would see it.',
        criticalSuccessAfterimage: 'One letter has not been answered yet. {actor} reads what the tower is being asked before the tower has decided what to say.',
        criticalFailureAfterimage: '{actor} knocks the candle over on the desk, and the letters that mattered go up with it. Nothing is left worth copying.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['insight', 'shadow'] },
        onSuccess: {
          narrative: 'The letters worth having are the ones filed under a dull heading and dated out of order. {actor} reads four of them twice, and puts every sheet back in the order it lay.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} reads a season of grain contracts and a dispute about a fence line. The letters that matter are in the room, and the night is spent.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'steal_secrets.exfiltration',
        name: 'The Exfiltration',
        reach: 'shadow',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'Going down the outside in the dark is harder than coming up it was, and now there is a reason to hurry. The window has been shut and latched since {actor} came through it.',
        // THR-1667 S3: the missing afterimages and a dealt hand.
        successAtCostAfterimage: '{actor} gets down with the copies, but has to force the latched window to do it. The latch hangs broken for the first guard who checks it.',
        criticalSuccessAfterimage: 'At the foot of the tower {actor} finds a servants\' door, barred only from the inside. {actor} lifts the bar and walks out into the street like a servant on an errand.',
        criticalFailureAfterimage: 'Guards drag {actor} off the stonework and find the copies inside {their} shirt. {actor} breaks loose and runs, and the copies stay with the guards.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['finesse', 'peril'] },
        onSuccess: {
          narrative: '{actor} goes down the same stones with the letters copied and the originals back in their order. The tower will not know it was read until the knowledge is used against it.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.7, condition: 0.3 },
            tagFilters: ['#shadow'],
          },
        },
        onFailure: {
          narrative: '{actor} is out on the stonework when the shutter is thrown open above. Hands come down and take {their} wrists, and the letters go back on the desk with a guard standing over them.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { possession: 0.7, condition: 0.3 },
            tagFilters: ['#shadow'],
          },
        },
      },
    ],
  },
  // ────────────────────────────────────────────────────────────────────
  // TRADE (5 new; merchants_gambit is already in initial 10)
  // ────────────────────────────────────────────────────────────────────
  {
    id: 'encounter.caravan_deal',
    stakes: {
      goal: 'strike a season-long deal with the caravan',
      risk: 'lose the cargo and its coin to a dispute on the weighing',
      won: 'won a place at the head of the caravan\'s board',
      lost: 'lost the cargo to a disputed weighing and came away poorer',
    },
    // THR-1952 S2 — the Means half of this row of the money-encounter outcome table (THR-1872).
    // THR-1953 (S3): the world half of the outcome research row (THR-1872).
    outcomeEffects: {
      critical_success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP }, { kind: 'economy_shift', quantity: 'lane_volume', amount: W_LANE.step }],
      success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP }, { kind: 'economy_shift', quantity: 'lane_volume', amount: W_LANE.step }],
      failure: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP }],
      critical_failure: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP }],
    },
    // THR-1526 / THR-1676: a seed target (The Pilot's Reckoning and The Last Lot at the
    // Exchange send a caravan master looking) whose opening stands alone on the board.
    drawable: true,
    name: 'The Caravan Deal',
    locationTypes: ['oasis', 'camp', 'town'],
    reachPrimary: 'gold',
    reachSecondary: 'star',
    encounterType: 'trade',
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.trade,
    steps: [
      {
        id: 'caravan_deal.meeting',
        name: 'The Meeting',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        narrative: '{actor} finds the caravan master counting water skins against a tally board and coming up three short for the next stage. That shortfall is the whole of {actor}\'s leverage, and it lasts exactly until the next well.',
        onSuccess: {
          narrative: 'The caravan master sets the tally board down, which in this trade is the same as agreeing to listen. {actor} is given a seat in the shade and a cup poured from the good skin.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'The caravan master hears the offer out and goes back to counting. The column forms up an hour later and leaves {actor} at the well with the price still unnamed.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'caravan_deal.negotiation',
        name: 'The Negotiation',
        reach: 'star',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'The route matters more than the cargo. {actor} argues for a share measured in stages travelled rather than a single fee — less at the outset, and a great deal more if the caravan runs the whole season.',
        onSuccess: {
          narrative: 'The terms settle on payment by stage, with the final stage counted double. The caravan master marks it on the tally board in charcoal, which in this company holds until the next reckoning.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} holds out for a single fee. The caravan master offers half of it, then withdraws the offer, then calls the column forward. The dust settles over an unmarked board.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'caravan_deal.exchange',
        name: 'The Exchange',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'The goods come off the pack animals in the grey hour before the heat. Every bale is weighed twice, once by each party, and the second weighing is the one that decides the price.',
        onSuccess: {
          narrative: 'Both weighings agree to within a handspan of rope. The caravan master writes {actor}\'s name at the head of the board for next season, which is worth more than the cargo ever was.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.9, condition: 0.1 },
          },
        },
        onFailure: {
          narrative: 'The weighings disagree by a full bale, and neither party will say the word thief aloud. The cargo stays with the caravan pending a reckoning four hundred miles from here, if it happens at all.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { possession: 0.9, condition: 0.1 },
          },
        },
      },
    ],
  },
  {
    id: 'encounter.guild_negotiation',
    stakes: {
      goal: 'get the guild\'s seal on a contract',
      risk: 'see the guild master close the folio',
      won: 'got the guild\'s seal on a contract',
      lost: 'saw the guild master close the folio over one clause',
    },
    // THR-1952 S2 — the Means half of this row of the money-encounter outcome table (THR-1872).
    outcomeEffects: {
      critical_success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP }],
      success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP }],
    },
    name: 'The Guild Negotiation',
    locationTypes: ['city', 'capital', 'town'],
    reachPrimary: 'gold',
    reachSecondary: 'heart',
    encounterType: 'trade',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.trade,
    secretDiscovery: { onSuccess: true, sourceName: 'observation' },
    steps: [
      {
        id: 'guild_negotiation.audience',
        name: 'The Audience',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        narrative: 'The guild hall keeps two waiting rooms: one with chairs and one without. {actor} is shown to the one without, which is the guild\'s opening offer and the cheapest it will ever make.',
        onSuccess: {
          narrative: 'After an hour the clerk returns and opens the inner door. The guild master does not stand, but does set down the pen — and the pen is what {actor} came to be worth.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'The clerk comes back at dusk to say the guild master\'s day is spent. The room without chairs has done its work, and {actor} has paid an afternoon to learn the rate.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'guild_negotiation.proposal',
        name: 'The Proposal',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'A guild does not buy goods. It buys the removal of a problem. {actor} orders the terms so that the guild\'s bottleneck, and not {actor}\'s margin, is the first figure on the page.',
        onSuccess: {
          narrative: 'The guild master reads as far as the third clause, then turns back and reads the first again. That second reading is a price being accepted before it is spoken aloud.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The guild master reads the first clause and stops there. The proposal solves {actor}\'s problem at the guild\'s expense, and it took one paragraph to say so.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'guild_negotiation.contract',
        name: 'The Contract',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'The contract is read aloud twice, because the guild has learned what silence during a first reading costs it. {actor} must hold to the terms {they} named while hearing them come back in a clerk\'s flat voice.',
        onSuccess: {
          narrative: 'Both seals go on the page inside the hour, rare enough that the clerk notes the date in the margin. The guild is bound to {actor} now, and it binds no one it expects to outgrow. The first payment is counted out before {actor} leaves the hall.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.9, condition: 0.1 },
          },
        },
        onFailure: {
          narrative: 'A clause on delivery timing reads one meaning aloud and another on the page. The guild master closes the folio, and the clerk carries it back toward the room without chairs.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { possession: 0.9, condition: 0.1 },
          },
        },
      },
    ],
  },
  {
    id: 'encounter.smuggler_pact',
    stakes: {
      goal: 'earn a smuggler\'s token and a route on no chart',
      risk: 'pay the smuggler and watch them walk off',
      won: 'earned the token and a route on no chart',
      lost: 'paid too soon for the route and lost the smuggler',
    },
    // THR-1952 S2 — the Means half of this row of the money-encounter outcome table (THR-1872).
    outcomeEffects: {
      failure: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP }],
      critical_failure: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP }],
    },
    name: 'The Smuggler Pact',
    locationTypes: ['camp', 'town', 'ruins'],
    reachPrimary: 'gold',
    reachSecondary: 'shadow',
    encounterType: 'trade',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.trade,
    secretDiscovery: { onSuccess: true, sourceName: 'spy_debrief' },
    steps: [
      {
        id: 'smuggler_pact.contact',
        name: 'The Contact',
        reach: 'shadow',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        narrative: 'Contact is made slowly: a name left with a bargeman, a coin left under a particular cup, then three days of behaving as though neither had happened. Smugglers price patience before they price cargo.',
        onSuccess: {
          narrative: 'On the fourth evening a stranger sits down across from {actor} uninvited and asks what tonnage {they} had in mind. No name is offered, and asking for one would end the conversation.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'The coin under the cup is gone by morning and no one comes. Either the signal was stale or {actor} is still being weighed, and from this side of the table the two look identical.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'smuggler_pact.negotiation',
        name: 'The Negotiation',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'The terms are simple and the risk is not: who holds the cargo when the excise men board, and who gets named if they do. Every clause is an argument about which of the two takes the rope.',
        onSuccess: {
          narrative: '{actor} agrees to carry the manifest in person, which moves the risk and therefore the price. The smuggler cuts a third off the cut and calls it fair payment for a spine.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} pushes the risk back across the table one clause too many. The smuggler stands, pays for both cups, and goes — a courtesy meaning the door is closed rather than merely shut.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'smuggler_pact.binding',
        name: 'The Binding',
        reach: 'shadow',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'There is no paper to sign, because paper is evidence. The pact binds as this trade binds: a route named aloud, a date, and a token exchanged that is worthless to anyone who has not been told what it stands for.',
        onSuccess: {
          narrative: 'The token changes hands. From tonight {actor} holds a route that appears on no chart and a name to give at the far end of it, which in this trade is the whole of a fortune.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.9, condition: 0.1 },
            tagFilters: ['#shadow'],
          },
        },
        onFailure: {
          narrative: '{actor} asks for the route before the token is offered, and the order of those two is the whole test. The smuggler is three streets gone before {actor} finishes the sentence.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { possession: 0.9, condition: 0.1 },
            tagFilters: ['#shadow'],
          },
        },
      },
    ],
  },
  {
    id: 'encounter.tribute_exchange',
    // THR-2128: stakes and every line rewritten from scratch to Prose Doctrine v2, plus
    // the missing afterimage ladder and a pure-fill dealt hand on every step. No
    // setting class is whole inside this placement, so no `settings`: the arrival
    // sentence leads step 0's narrative instead (plan decision 2). `risk` and `lost`
    // keep a loss word: every failure band costs the actor Means (THR-1936 test).
    stakes: {
      goal: 'win the crown\'s protection for the tribute',
      risk: 'pay the tribute and get no protection for it',
      won: 'paid the tribute and won the crown\'s protection',
      lost: 'paid the tribute and got no protection for it',
    },
    // THR-1952 S2 — the Means half of this row of the money-encounter outcome table (THR-1872).
    // THR-2051 — the oath half: every success band swears the actor's house to the crown
    // the hall's town answers to. Failure pays and swears nothing.
    outcomeEffects: {
      critical_success: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP }, TRIBUTE_OATH],
      success: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP_BIG }, TRIBUTE_OATH],
      success_at_cost: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP_BIG }, TRIBUTE_OATH],
      failure: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP_BIG }],
      critical_failure: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP_BIG }],
    },
    name: 'The Tribute Exchange',
    locationTypes: ['capital', 'castle', 'temple'],
    reachPrimary: 'gold',
    reachSecondary: 'heart',
    encounterType: 'trade',
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.trade,
    steps: [
      {
        id: 'tribute_exchange.presentation',
        name: 'The Presentation',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        narrative: '{actor} comes to {location} to pay tribute to the crown.\n\nThe crown has raised the tribute this year. Two houses that could not pay it lost their lands last spring.\n\n{actor} must present the gift so that the court takes it as a sign of good faith.',
        successAtCostAfterimage: 'The court is pleased with the gift, but only because {actor} adds a silver cup that {actor} meant to keep.',
        criticalSuccessAfterimage: 'The ruler is so pleased with the gift that {actor} is given a seat near the throne. The court will listen closely when {actor} speaks.',
        criticalFailureAfterimage: 'A steward says aloud that the gift is too small, and the court laughs. The talks will start with the crown expecting more.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['presence', 'social'] },
        onSuccess: {
          narrative: 'The ruler uncovers the best piece of the gift in person. The whole court sees that the crown is pleased.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'A steward uncovers the whole gift at once, and the court can see that it is small. The talks will start with the crown expecting more.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'tribute_exchange.negotiation',
        name: 'The Negotiation',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'The crown names the yearly payment it wants. The sum was settled before {actor} arrived, and the crown never lowers a sum in front of its court.\n\n{actor} must win better terms without asking for a lower sum.',
        successAtCostAfterimage: 'The crown agrees to take the payment after harvest, but adds a gift of horses each spring. {actor} accepts.',
        criticalSuccessAfterimage: 'The crown agrees to take the payment after harvest, and lets {actor} pay part of it in grain instead of coin.',
        criticalFailureAfterimage: '{actor} argues the sum, and the crown raises it twice. The court now sees {actor}\'s house as one that does not know its place.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['social', 'insight'] },
        onSuccess: {
          narrative: '{actor} accepts the sum, but asks to pay it after the harvest instead of before. The crown agrees.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} asks for a lower sum, and the crown raises it instead. {actor} must still swear to pay it.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'tribute_exchange.commitment',
        name: 'The Commitment',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'Now the oath must be sworn before witnesses. Its terms will bind {actor}\'s house after {actor} is gone.\n\n{actor} must swear to the payment and win the crown\'s promise of protection in return.',
        successAtCostAfterimage: 'The crown swears its protection, but only after {actor} agrees to pay the whole of this year\'s tribute today.',
        criticalSuccessAfterimage: 'The crown swears its protection and names {actor}\'s house a friend of the throne in front of the whole court.',
        criticalFailureAfterimage: '{actor} refuses one of the terms in front of the witnesses. The crown still takes this year\'s payment and strikes its promise of protection, and the court will remember the refusal.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['presence', 'social'] },
        onSuccess: {
          narrative: '{actor} swears to pay the tribute, and the crown swears to protect {actor}\'s house in return. Both oaths are written down.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.9, condition: 0.1 },
          },
        },
        onFailure: {
          narrative: '{actor} hesitates over the date of the first payment, in front of the witnesses. The crown still takes this year\'s payment, but strikes its promise of protection.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { possession: 0.9, condition: 0.1 },
          },
        },
      },
    ],
  },
  {
    id: 'encounter.barter_survival',
    stakes: {
      goal: 'trade ridge goods for food enough for the road',
      risk: 'spend their coin and still run out of grain on the road',
      won: 'reached the far settlement with grain to spare',
      lost: 'spent their coin and ran out of grain a day and a half short',
    },
    // THR-1952 S2 — the Means half of this row of the money-encounter outcome table (THR-1872).
    // THR-1953 (S3): the world half of the outcome research row (THR-1872).
    outcomeEffects: {
      success: [{ kind: 'economy_shift', quantity: 'stock', amount: -W_STOCK.small, good: 'staple' }],
      failure: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP }],
      critical_failure: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP }],
    },
    name: 'The Barter Survival',
    locationTypes: ['wilderness', 'hamlet', 'camp', 'ruined_village', 'oasis'],
    reachPrimary: 'gold',
    reachSecondary: 'gold',
    encounterType: 'trade',
    threatRating: 'trivial',
    intrinsicTier: 'background',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.trade,
    steps: [
      {
        id: 'barter_survival.hunt',
        name: 'The Hunt',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        narrative: 'The pack holds no goods a trader would look at twice. {actor} spends the morning on the ridge taking what the country gives up cheaply — snare meat, a pouch of dye-lichen, resin scraped off the cut faces of pines.',
        onSuccess: {
          narrative: 'By dusk the pack is heavy: two hares, the pouch full, resin enough to seal a boat seam. All of it keeps four days, and four days is the distance {actor} can now afford to walk.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'The snares come up empty and the lichen on this slope is the pale kind that dyes grey. {actor} walks out with a quarter of what the morning promised and a day gone against it.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'barter_survival.trade',
        name: 'The Trade',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'At the camp the rate is set by whoever arrived last and how hungry they looked doing it. {actor} lays the resin out first and keeps the hares covered, because meat named early prices everything after it.',
        onSuccess: {
          narrative: 'The resin goes for salt and a spare blade, and the hares go last for grain at a rate the camp calls generous. {actor} leaves carrying food that keeps a month in place of food that keeps four days.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} shows the meat first and the camp prices the rest against it. The grain costs twice what it should, and the spare blade stays on the trader\'s blanket.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'barter_survival.sustenance',
        name: 'The Sustenance',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'Grain lasts exactly as long as the discipline that portions it. {actor} measures the country ahead in days and the sack in handfuls, and the two figures do not agree.',
        onSuccess: {
          narrative: '{actor} stretches the sack by walking longer and eating later, and reaches the far settlement three days thinner with two handfuls left over. Two handfuls is a margin, and a margin counts.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.9, condition: 0.1 },
            tagFilters: ['#survival'],
          },
        },
        onFailure: {
          narrative: 'The sack runs out a day and a half short. {actor} comes into the settlement upright and not much more, and trades the spare blade for one meal at a rate that would have been an insult a week ago.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { possession: 0.9, condition: 0.1 },
            tagFilters: ['#survival'],
          },
        },
      },
    ],
  },
  {
    id: 'encounter.mystic_trade',
    stakes: {
      goal: 'trade the mystic a road for a true blessing',
      risk: 'give up a road for a mark that runs',
      won: 'traded the northern pass for a clean blessing',
      lost: 'gave up a road for a mark that ran',
    },
    name: 'The Mystic Trade',
    locationTypes: ['shrine', 'tower', 'temple'],
    reachPrimary: 'gold',
    reachSecondary: 'veil',
    encounterType: 'trade',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.trade,
    secretDiscovery: { onSuccess: true, sourceName: 'observation' },
    steps: [
      {
        id: 'mystic_trade.offering',
        name: 'The Offering',
        reach: 'veil',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        narrative: 'The mystic takes no coin, which does not make the price lower. {actor} sets out what was carried up the hill: beeswax, a measure of blood-red thread, a jar of rainwater caught off a roof nobody has ever repaired.',
        onSuccess: {
          narrative: 'The mystic slides the rainwater jar to the left of the others and leaves the rest where they lie. That one sorting is the whole of the acceptance, and it cost no words at all.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'The mystic looks at the beeswax for a long moment and then out the window. The offerings sit untouched until {actor} gathers them back up, which takes longer than setting them down did.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'mystic_trade.negotiation',
        name: 'The Negotiation',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'What the mystic asks for never matches the shape of what {actor} brought: a season of silence, a name surrendered, a road never walked again. The bargaining is over which of those {actor} can survive losing.',
        onSuccess: {
          narrative: 'The road is what they settle on. {actor} gives up the northern pass by name and in full knowledge of the cost, and the mystic writes it on the wall beneath the others who paid the same.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} offers the season of silence intending to keep half of it. The mystic hears the half inside the offer and names a second price, higher, that {actor} has already refused once.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'mystic_trade.blessing',
        name: 'The Blessing',
        reach: 'veil',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'The blessing comes at the hour the mystic picks, not the hour {actor} would have chosen. It arrives as a mark drawn in beeswax at the base of the throat and one sentence {actor} is told never to repeat.',
        onSuccess: {
          narrative: 'The mark takes cleanly and does not smear. {actor} walks down the hill hearing weather two valleys off before it arrives, and pays for the hearing with a pass {they} will never use again.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.9, condition: 0.1 },
            tagFilters: ['#arcane'],
          },
        },
        onFailure: {
          narrative: 'The mark takes badly and runs. What {actor} carries down the hill is the sentence without the sight — words that surface unbidden at the wrong hours, and a pass given up to buy them.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { possession: 0.9, condition: 0.1 },
            tagFilters: ['#arcane'],
          },
        },
      },
    ],
  },
  // ────────────────────────────────────────────────────────────────────
  // ASSIST (5 new; 1 already in initial 10)
  // ────────────────────────────────────────────────────────────────────
  {
    id: 'encounter.aid_refugees',
    // THR-1953 (S3): the world half of the outcome research row (THR-1872).
    outcomeEffects: {
      critical_success: [{ kind: 'economy_shift', quantity: 'stock', amount: -W_STOCK.small, good: 'staple' }, { kind: 'economy_shift', quantity: 'unrest', amount: -W_UNREST.step }],
      success: [{ kind: 'economy_shift', quantity: 'stock', amount: -W_STOCK.small, good: 'staple' }, { kind: 'economy_shift', quantity: 'unrest', amount: -W_UNREST.small }],
      failure: [{ kind: 'economy_shift', quantity: 'stock', amount: -W_STOCK.small, good: 'staple' }, { kind: 'economy_shift', quantity: 'unrest', amount: W_UNREST.small }],
      critical_failure: [{ kind: 'economy_shift', quantity: 'stock', amount: -W_STOCK.small, good: 'staple' }, { kind: 'economy_shift', quantity: 'unrest', amount: W_UNREST.step }],
    },
    stakes: {
      goal: 'feed and shelter the forty refugees',
      risk: 'see a fight break out over the last sack',
      won: 'fed and sheltered the forty for four days',
      lost: 'ran out of food on the second day',
    },
    name: 'The Refugee Aid',
    locationTypes: ['hamlet', 'town', 'ruined_village'],
    reachPrimary: 'heart',
    reachSecondary: 'gold',
    encounterType: 'assist',
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.assist,
    steps: [
      {
        id: 'refugees.recognition',
        name: 'The Recognition',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the `{adj}`/`{verb}` mad-lib shape, `assist` family batch.
        narrative: 'Forty of them wait at the edge of the fields, carrying what they could hold. They have not asked for aid, and they do not trust the town that turned them back once already. {actor} has to win them over before they will take anything.',
        // THR-1666 S2: the missing afterimages and a dealt hand.
        successAtCostAfterimage: '{actor} wins their trust, but it takes until dark, and the first night passes without food. The children cry through it.',
        criticalSuccessAfterimage: '{actor} sits with the elders and learns their names. One of them was a miller. He trusts {actor} enough to say where the town keeps its spare grain.',
        criticalFailureAfterimage: '{actor} promises rations to win them over and promises too many. When the food comes up short that night, the crowd shouts {actor} down at the cart, and the adults eat nothing.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['presence', 'social'] },
        onSuccess: {
          narrative: '{actor} sits down with the elders first and asks before offering. By dusk the refugees have agreed to follow {actor} into town, the two who cannot walk carried between them.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} talks at the crowd instead of to the people in it. They stay where they are. The two who cannot walk are still at the field\'s edge at dusk.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'refugees.shelter',
        name: 'The Shelter',
        reach: 'stone',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 3,
        narrative: 'There is canvas, a fallen barn, and four hours of light. {actor} decides what the barn is worth pulling apart for.',
        // THR-1666 S2: the missing afterimages and a dealt hand.
        successAtCostAfterimage: 'The shelter holds, but {actor} tears {their} hands raw pulling the barn apart, and binds them with canvas the shelter needed.',
        criticalSuccessAfterimage: 'The barn comes apart cleanly and the shelter goes up with a second room for the sick. The two who cannot walk sleep warm.',
        criticalFailureAfterimage: 'The barn wall comes down on {actor} as the last beam is pulled. {actor} crawls out bruised, and no shelter goes up that night.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['craft', 'labor'] },
        onSuccess: {
          narrative: 'The shelter is ugly and it holds. Forty people sleep dry, which the builders of better roofs rarely manage on a first night.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The frame goes up crooked and comes down in the wind before midnight. {actor} spends the dark hours re-tying canvas by feel.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'refugees.sustenance',
        name: 'The Sustenance',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 4,
        narrative: 'The food will not stretch to forty at a full ration. {actor} decides who eats first, and does it in the open where the decision can be watched being made.',
        // THR-1666 S2: the missing afterimages and a dealt hand.
        successAtCostAfterimage: 'The rations hold, but only because {actor} gives up {their} own share. {actor} goes hungry for all four days.',
        criticalSuccessAfterimage: 'The rations hold, and {actor} finds a sack of seed grain in the refugees\' own bundles, carried all this way unopened. Everyone eats a full portion by the fourth day.',
        criticalFailureAfterimage: 'The food runs out on the first day, and a fight breaks out over the last sack. {actor} takes a blow stopping it, and the sack splits in the mud.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['social', 'labor'] },
        onSuccess: {
          narrative: 'The rations hold four days — long enough for the town to be shamed into sending more. Nobody thanks {actor} directly. The bowls come back washed.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { blessing: 0.6, condition: 0.4 },
          },
        },
        onFailure: {
          narrative: 'The stores run out on the second day. {actor} divides what is left into portions too small to matter and hands them out anyway.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { blessing: 0.6, condition: 0.4 },
          },
        },
      },
    ],
  },
  {
    id: 'encounter.healer_aid',
    stakes: {
      goal: 'carry the vigil hall through the fever',
      risk: 'lose the quiet ones in the night',
      won: 'carried the vigil hall through the fever',
      lost: 'slept and woke to two beds already stripped',
    },
    name: 'The Healing Vigil',
    locationTypes: ['shrine', 'temple', 'tower'],
    reachPrimary: 'heart',
    reachSecondary: 'gold',
    encounterType: 'assist',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.assist,
    favorGeneration: { onSuccess: true, magnitudeRange: [0.2, 0.35], context: 'tended to them through the vigil' },
    steps: [
      {
        id: 'healer.diagnosis',
        name: 'The Diagnosis',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the `{adj}`/`{verb}` mad-lib shape, `assist` family batch.
        narrative: 'Nine in the vigil hall, and the ones who cough are not the worst of them. The healer on duty puts {actor} to work where the worry is: the quiet ones have stopped shivering.',
        onSuccess: {
          narrative: '{actor} works out the order of it — who has days, who has hours, who only looks worse than they are. The order is the treatment.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} treats the loudest symptoms first, which is the mistake the tired always make. By dawn the quiet ones have not improved.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'healer.treatment',
        name: 'The Treatment',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 3,
        narrative: 'The medicines are old stock and half of them are past their season. {actor} works out which will still do what the label claims.',
        onSuccess: {
          narrative: 'Fevers break in six of the nine before the second night. {actor} does not say aloud which six were expected to.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'Two of the remedies fail outright and the third makes the fever climb. {actor} stops it before it costs more than it already has.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'healer.recovery',
        name: 'The Recovery',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 4,
        narrative: 'The hard part is not the medicine. It is staying awake in a room that smells of sickness while people decide, hour by hour, whether to keep going.',
        onSuccess: {
          narrative: '{actor} is there when they wake, which turns out to be most of the work. The hall empties over a week, and nearly all of it walks out.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { blessing: 0.6, condition: 0.4 },
          },
        },
        onFailure: {
          narrative: '{actor} sleeps four hours and wakes to two beds already stripped. The rest of the hall watched it happen and does not mention it.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { blessing: 0.6, condition: 0.4 },
          },
        },
      },
    ],
  },
  {
    id: 'encounter.militia_aid',
    stakes: {
      goal: 'hold the village wall with the militia',
      risk: 'see the wall overrun from the east side',
      won: 'held the wall with the militia',
      lost: 'lost the wall and pulled back who they could',
    },
    name: 'The Militia Assistance',
    locationTypes: ['fort', 'castle', 'battleground'],
    reachPrimary: 'iron',
    reachSecondary: 'heart',
    encounterType: 'assist',
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.assist,
    steps: [
      {
        id: 'militia.assessment',
        name: 'The Assessment',
        reach: 'iron',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the `{adj}`/`{verb}` mad-lib shape, `assist` family batch.
        narrative: 'Sixty men with farm tools and eleven with real weapons, holding a wall never meant to be held. {actor} walks the line twice before speaking.',
        onSuccess: {
          narrative: '{actor} finds the gap on the east side that the militia had stopped seeing because it had always been there. That is where it would have broken.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} reads the line as a soldier reads a line, and these are not soldiers. The plan assumes a discipline the militia does not have.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'militia.coordination',
        name: 'The Coordination',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 3,
        narrative: 'They will not hold a formation they do not understand. {actor} has one afternoon to teach them a shape simple enough to survive fear.',
        onSuccess: {
          narrative: 'Two ranks, one order, and a signal they can hear over shouting. It is not tactics. It is enough.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The drill goes well and the militia learns it well, and none of it survives the first real noise. {actor} sees that coming and cannot mend it in an afternoon.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'militia.battle',
        name: 'The Battle',
        reach: 'iron',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 4,
        narrative: 'The line meets what it was built for at first light. {actor} fights where the wall is thinnest, because that is where the youngest are standing.',
        onSuccess: {
          narrative: 'The wall holds. Eleven dead, which the militia counts as a victory, and {actor} does not correct them.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { blessing: 0.6, condition: 0.4 },
          },
        },
        onFailure: {
          narrative: 'The east side goes first, and the rest goes quickly after. {actor} pulls back who {they} can and leaves the wall to what comes over it.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { blessing: 0.6, condition: 0.4 },
          },
        },
      },
    ],
  },
  {
    id: 'encounter.scholar_aid',
    stakes: {
      goal: 'copy the archive before the roof comes down',
      risk: 'lose the shelf to the falling roof',
      won: 'copied four volumes before the roof came down',
      lost: 'fell behind, and the shelf went down with the roof',
    },
    name: 'The Academic Preservation',
    locationTypes: ['ruins', 'temple'],
    reachPrimary: 'eye',
    reachSecondary: 'heart',
    encounterType: 'assist',
    threatRating: 'easy', // THR-1715 C2: a scene, not a chore — re-rated off daily life
    intrinsicTier: 'background',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.assist,
    steps: [
      {
        id: 'scholar.discovery',
        name: 'The Discovery',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the `{adj}`/`{verb}` mad-lib shape, `assist` family batch.
        narrative: 'Three scholars are packing an archive into crates while the roof above them gives up its tiles one at a time. They have run out of crates.',
        onSuccess: {
          narrative: '{actor} asks which volumes are irreplaceable and which are merely old. The eldest scholar is slow to answer honestly, and that answer halves the work.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} treats it all as equally precious, which is generous and useless. The crates fill with sermons while the ledgers stay on the shelf.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'scholar.organization',
        name: 'The Organization',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 3,
        narrative: 'Order first, then speed. {actor} sorts by what a later reader would need, not by what looks valuable in the hand.',
        onSuccess: {
          narrative: 'The crates leave labelled and in sequence. Whoever opens them in ten years will not have to guess.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor}\'s system holds until the third crate, then stops making sense to anyone but {them}. The scholars pack the remainder by instinct.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'scholar.transcription',
        name: 'The Transcription',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 4,
        narrative: 'Some of it will not survive the move at all. {actor} copies what cannot travel, working from the page while the light lasts.',
        onSuccess: {
          narrative: 'Four volumes exist twice by the time the roof comes down. The copies are plainer than the originals and will outlast them.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { blessing: 0.6, condition: 0.4 },
          },
        },
        onFailure: {
          narrative: 'The ink runs, the hand cramps, and the copying falls behind the weather. What is left on the shelf goes down with the roof.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { blessing: 0.6, condition: 0.4 },
          },
        },
      },
    ],
  },
  {
    id: 'encounter.guild_aid',
    // THR-1953 (S3): the world half of the outcome research row (THR-1872).
    outcomeEffects: {
      critical_success: [{ kind: 'economy_shift', quantity: 'purse', amount: W_PURSE.big, targetFactionId: 'merchant_consortium' }],
      success: [{ kind: 'economy_shift', quantity: 'purse', amount: W_PURSE.step, targetFactionId: 'merchant_consortium' }],
      failure: [{ kind: 'economy_shift', quantity: 'purse', amount: -W_PURSE.step, targetFactionId: 'merchant_consortium' }],
      critical_failure: [{ kind: 'economy_shift', quantity: 'purse', amount: -W_PURSE.big, targetFactionId: 'merchant_consortium' }],
    },
    stakes: {
      goal: 'save the failing guild from its creditors',
      risk: 'be left holding the ledger when the creditors come',
      won: 'saved the failing guild from its creditors',
      lost: 'saw the guild sold off in pieces to its creditors',
      lostBadly: 'was left holding the ledger when the creditors came',
    },
    name: 'The Guild Crisis',
    locationTypes: ['city', 'capital', 'town'],
    reachPrimary: 'gold',
    reachSecondary: 'heart',
    encounterType: 'assist',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.assist,
    steps: [
      {
        id: 'guild.crisis',
        name: 'The Crisis',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the `{adj}`/`{verb}` mad-lib shape, `assist` family batch.
        narrative: 'The guild has been solvent on paper for two years and solvent in fact for none of them. The treasurer shows {actor} the ledger, having shown it to nobody else.',
        // THR-1666 S2: the missing afterimages and a dealt hand.
        successAtCostAfterimage: '{actor} finds the bad contract, but the treasurer hears the finding as an accusation. He answers every question after that with the ledger closed.',
        criticalSuccessAfterimage: '{actor} finds the bad contract and the clerk who drew it up, still on the guild\'s books and still drawing a wage.',
        criticalFailureAfterimage: '{actor} declares the guild sound before the assembled masters. That night the treasurer burns the one page that showed the truth.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['insight', 'lore'] },
        onSuccess: {
          narrative: '{actor} finds the year it turned — a bad contract nobody wanted to be the one to refuse. Everything after it is consequence.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} reads the numbers and believes them, which is the error. The ledger was arranged to be believed.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'guild.negotiation',
        name: 'The Negotiation',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 3,
        narrative: 'Four creditors, and only two of them want their money back more than they want the guild gone. {actor} has to work out which two before committing to terms.',
        // THR-1666 S2: the missing afterimages and a dealt hand.
        successAtCostAfterimage: 'The two creditors take a schedule, but only at a higher rate. The guild will pay back more than it borrowed.',
        criticalSuccessAfterimage: '{actor} turns one of the hostile creditors, who sells his claim to the friendly two at a loss. All three left at the table want to be paid.',
        criticalFailureAfterimage: '{actor} offends the creditor who holds the largest debt. He calls it in on the spot, and the guild\'s strongbox is emptied onto the table before {actor} leaves.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['social', 'presence'] },
        onSuccess: {
          narrative: 'The two who wanted paying take a schedule. The two who wanted the guild leave with neither, and lose the room.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} argues the case well to the wrong half of the table. The terms that come back are worse than the ones on offer before {they} spoke.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'guild.restoration',
        name: 'The Restoration',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 4,
        narrative: 'Debt is arithmetic. Reputation is not. {actor} has to make the guild worth trading with again before the schedule comes due.',
        // THR-1666 S2: the missing afterimages and a dealt hand.
        successAtCostAfterimage: 'The orders come, but at prices below cost. {actor} signs them anyway, and the guild\'s first month of work is sold at a loss.',
        criticalSuccessAfterimage: 'Three houses place orders, and one pays the year in advance. The schedule is met with coin to spare.',
        criticalFailureAfterimage: 'The orders go to a rival guild, and the treasurer resigns rather than face the creditors. {actor} is left holding the ledger when the creditors arrive.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['craft', 'social'] },
        onSuccess: {
          narrative: 'Two houses place orders they would not have placed last season. The guild survives on that, and knows it.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { blessing: 0.6, condition: 0.4 },
          },
        },
        onFailure: {
          narrative: 'The orders do not come. The schedule comes due regardless, and the guild is sold off in pieces to the two who wanted it so.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { blessing: 0.6, condition: 0.4 },
          },
        },
      },
    ],
  },
  // ────────────────────────────────────────────────────────────────────
  // BUILD (6 new)
  // ────────────────────────────────────────────────────────────────────
  {
    id: 'encounter.forge_construction',
    stakes: {
      goal: 'build a forge that survives its first firing',
      risk: 'crack the hearth stone and pay for the stone',
      won: 'built a forge that fired clean the first time',
      lost: 'cracked the hearth stone and paid for the stone',
    },
    // THR-2048 — the place-holding row of the money-encounter outcome table (THR-1872).
    outcomeEffects: {
      critical_success: [HOLD_FORGE, { kind: 'economy_shift', quantity: 'prosperity', amount: W_PROSPERITY.step }],
      success: [HOLD_FORGE, { kind: 'economy_shift', quantity: 'prosperity', amount: W_PROSPERITY.small }],
      success_at_cost: [HOLD_FORGE, { kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP }],
      failure: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP }],
      critical_failure: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP }],
    },
    name: 'The Forge Construction',
    locationTypes: ['town', 'castle', 'fort'],
    reachPrimary: 'stone',
    reachSecondary: 'iron',
    encounterType: 'build',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.build,
    steps: [
      {
        id: 'forge.design',
        name: 'The Design',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE,
        duration: 5,
        // THR-1101: authored out of the `{adj}`/`{verb}` mad-lib shape (build-family batch).
        // Builders-Fellowship register per the `template-encounter-rewrite` voice guide —
        // craft patience, material detail, time measured in how long a thing takes to do
        // properly — calibrated against `encounter.trial_by_combat`, the THR-1036 exemplar.
        narrative: 'A forge is a box that has to survive what it holds. {actor} draws it out three times before the smiths will look at it — flue height, hearth depth, and where the heat goes when nobody is watching it.',
        onSuccess: {
          narrative: 'The smiths take the drawing away and argue over it, which is how they agree. Nobody says the plan is good. Somebody asks when the digging starts.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'The plan puts the bellows where the door has to be. An apprentice notices it first, and is polite about it, which is worse.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'forge.excavation',
        name: 'The Excavation',
        reach: 'stone',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 7,
        narrative: 'Foundation before anything else. {actor} has the ground opened to the depth the drawing calls for, and then a hand deeper, because the drawing has never stood out in the rain.',
        onSuccess: {
          narrative: 'The floor comes up level and dry. The diggers stop asking why they went the extra hand down.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'They strike water at four feet and {actor} decides to build over it. The pit takes the whole winter to admit that was wrong.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'forge.assembly',
        name: 'The Assembly',
        reach: 'iron',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 8,
        narrative: 'Stone, then iron, then fire. {actor} sets the hearth course by course while the smiths wait with the kind of patience that is really just watching.',
        onSuccess: {
          narrative: 'The first firing runs clean — the draw is right, the smoke goes where it was told. A smith puts his hand flat against the outer wall and finds it cool. That is the whole test.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The first firing splits the hearth stone end to end. Whatever stands here now, it is not yet a forge.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  {
    id: 'encounter.tower_restoration',
    stakes: {
      goal: 'rebuild the ruined tower so people will use it',
      risk: 'finish a tower nobody trusts to climb',
      won: 'rebuilt the tower, and a family moved in',
      lost: 'finished a tower nobody trusts to climb',
    },
    name: 'The Tower Restoration',
    locationTypes: ['ruins', 'ruined_tower', 'ruined_city'],
    reachPrimary: 'stone',
    reachSecondary: 'eye',
    encounterType: 'build',
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.build,
    steps: [
      {
        id: 'tower.assessment',
        name: 'The Assessment',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE,
        duration: 5,
        narrative: 'The tower has been coming down for two hundred years and has most of the way left to go. {actor} walks it from the base up, counting which stones are holding and which are only leaning.',
        onSuccess: {
          narrative: '{actor} finds the line where the old work stops and a bad repair starts. Everything above it comes down, everything below it stays. The decision takes an afternoon and saves a season.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} reads the cracks as settling, and they are not settling. That wall is travelling, a hair a year, and the survey has just written down that it is fine.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'tower.reconstruction',
        name: 'The Reconstruction',
        reach: 'stone',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 7,
        narrative: 'Stone has to come from somewhere, and the nearest quarry closed a lifetime ago. {actor} works the tower back up out of its own fallen courses, sorting what can be reset from what has to be cut fresh.',
        onSuccess: {
          narrative: 'The new courses go up matched close enough that you have to stand well back to find the seam. After a week the masons stop mentioning the seam.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The rebuilt section runs out of plumb by a thumb\'s width per course, and the error compounds. By the third course it is visible from the road.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'tower.completion',
        name: 'The Completion',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 8,
        narrative: 'What is left is roof, stair and rail — the parts that decide whether anyone will actually use the tower. {actor} finishes them the slow way.',
        onSuccess: {
          narrative: 'The stair takes weight without complaint and the roof sheds its first rain. A family moves in before the mortar has fully cured, which is the compliment.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The tower stands and nobody trusts it. The stair is sound. It is the memory of the ruin that keeps people standing at the bottom of it.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  {
    id: 'encounter.bridge_engineering',
    // THR-1953 (S3): the world half of the outcome research row (THR-1872).
    outcomeEffects: {
      critical_success: [{ kind: 'economy_shift', quantity: 'lane_volume', amount: W_LANE.big }],
      success: [{ kind: 'economy_shift', quantity: 'lane_volume', amount: W_LANE.step }],
    },
    stakes: {
      goal: 'build a bridge that carries the stone carts',
      risk: 'see the deck crack and the bridge closed',
      won: 'built a bridge that held the loaded carts',
      lost: 'saw the deck crack and the bridge closed',
    },
    name: 'The Bridge Engineering',
    locationTypes: ['wilderness', 'farmland', 'oasis'],
    reachPrimary: 'stone',
    reachSecondary: 'gold',
    encounterType: 'build',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.build,
    steps: [
      {
        id: 'bridge.planning',
        name: 'The Planning',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE,
        duration: 5,
        narrative: 'The chasm is wider at the top than at the bottom, which is the problem stated in one sentence. {actor} takes the measure of it twice, from both rims, because the rims disagree.',
        onSuccess: {
          narrative: 'The span works out shorter than anyone assumed, once the anchor points move upstream. The engineers check the figure twice and then stop checking it.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'The plan rests the load on rock that is only sitting there. Nobody catches it on paper.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'bridge.construction',
        name: 'The Construction',
        reach: 'stone',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 7,
        narrative: 'Piers first, then the span, then all the parts that were easy to draw. {actor} keeps the crews on the rope-work through a month of wind.',
        onSuccess: {
          narrative: 'The two halves meet within a finger of each other. The crews call it luck. {actor} knows it is arithmetic and lets them keep the luck.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'A pier settles during the pour and the whole span has to be shimmed true. It is straight now. It is also carrying a correction it was never designed to carry.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'bridge.testing',
        name: 'The Testing',
        reach: 'iron',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 8,
        narrative: 'A bridge nobody has loaded is a rumour. {actor} runs stone carts across it, heavier each pass, and stands underneath for the last one.',
        onSuccess: {
          narrative: 'The deck flexes and comes back, which is exactly what it was built to do. {actor} walks out from under it, and the crews finally cross without looking down.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The third pass opens a crack clean across the deck seam. Nobody is hurt. The bridge is closed by evening and the crossing goes back to the ford.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  {
    id: 'encounter.temple_expansion',
    stakes: {
      goal: 'raise the new temple hall from rite to first service',
      risk: 'raise a hall nobody wants to pray in',
      won: 'raised a new hall that holds a voice well',
      lost: 'raised a hall that echoes every word twice',
    },
    name: 'The Temple Expansion',
    locationTypes: ['shrine', 'temple', 'city'],
    reachPrimary: 'stone',
    reachSecondary: 'veil',
    encounterType: 'build',
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.build,
    steps: [
      {
        id: 'temple.consecration',
        name: 'The Consecration',
        reach: 'veil',
        difficulty: DIFFICULTY_BASE,
        duration: 5,
        narrative: 'The ground has to be spoken for before it is dug. {actor} walks the marked line at first light with the rite the temple keeps for it, which is older than the temple.',
        onSuccess: {
          narrative: 'The rite passes without incident, which is the correct outcome, and the priests treat it as one. Digging starts that afternoon.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} loses the thread of the rite halfway and finishes it from memory. The priests say the words were close enough. They also come back that night and say them again.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'temple.raising',
        name: 'The Raising',
        reach: 'stone',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 7,
        narrative: 'Walls and pillars, and the pillars matter more than they look. {actor} keeps the courses low and the pace slow while the mortar takes.',
        onSuccess: {
          narrative: 'The pillars come up plumb and the walls follow them. It is unremarkable work, and unremarkable is what a building wants.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'A pillar goes up half a degree off and takes the wall with it. The lean is small. It will be pointed out to visitors for the next hundred years.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'temple.sanctification',
        name: 'The Sanctification',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 8,
        narrative: 'The last thing a temple is given is use. {actor} stands at the back of the new hall for the first service, where the sound either comes together or does not.',
        onSuccess: {
          narrative: 'The room holds a voice better than the old hall ever did. Nobody planned that. The priests decide it was intended, and {actor} does not correct them.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The hall echoes wrong, and every word arrives twice. It is a fine building that people will go on quietly choosing not to pray in.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  {
    id: 'encounter.harbor_construction',
    // THR-1953 (S3): the world half of the outcome research row (THR-1872).
    outcomeEffects: {
      critical_success: [{ kind: 'economy_shift', quantity: 'prosperity', amount: W_PROSPERITY.step }, { kind: 'economy_shift', quantity: 'lane_volume', amount: W_LANE.step }],
      success: [{ kind: 'economy_shift', quantity: 'prosperity', amount: W_PROSPERITY.step }, { kind: 'economy_shift', quantity: 'lane_volume', amount: W_LANE.step }],
      failure: [{ kind: 'economy_shift', quantity: 'lane_volume', amount: -W_LANE.small }],
      critical_failure: [{ kind: 'economy_shift', quantity: 'lane_volume', amount: -W_LANE.step }],
    },
    stakes: {
      goal: 'build a harbor that works at every tide',
      risk: 'set the wharves a foot too high for easy unloading',
      won: 'built a harbor that works at every tide',
      lost: 'set the wharves a foot too high for easy unloading',
    },
    name: 'The Harbor Construction',
    locationTypes: ['city', 'capital', 'town'],
    reachPrimary: 'stone',
    reachSecondary: 'gold',
    encounterType: 'build',
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.build,
    steps: [
      {
        id: 'harbor.survey',
        name: 'The Survey',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE,
        duration: 5,
        narrative: 'A harbour is mostly a decision about where. {actor} takes soundings along four miles of coast, reading depth, bottom, and the way the wind sits in each bay.',
        onSuccess: {
          narrative: 'The best water is not the obvious bay but the one past it, with a bar that can be cut. The merchants argue for a week and then agree.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'The chosen bay sounds deep, and is deep only at the top of the tide. The mistake is six months from being visible.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'harbor.dredging',
        name: 'The Dredging',
        reach: 'stone',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 7,
        narrative: 'The channel has to be dug out from under water, which is as awkward as it sounds. {actor} runs the barges and the spoil-carts through a full season of it.',
        onSuccess: {
          narrative: 'The channel comes up to depth and holds it through the winter storms. A deep-hulled trader comes in without waiting on the tide, and the whole quay stops to watch.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The silt returns faster than it is lifted. The channel ends up deeper than it was and shallower than it needs to be, and it will want doing again every year.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'harbor.wharves',
        name: 'The Wharves',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 8,
        narrative: 'Timber, iron, and the exact height above the water that lets a loaded hull sit against it. {actor} builds the wharves to the tide rather than to the drawing.',
        onSuccess: {
          narrative: 'The wharves take their first cargo and the crews find they can work at any hour of the tide. Within a month nobody remembers the beach that used to be there.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The wharf decks sit a foot too high. Every cargo comes ashore up a ramp, slowly, and the traders begin quoting the delay in their prices.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  // ────────────────────────────────────────────────────────────────────
  // LEAD (4 new; 1 already in initial 10)
  // ────────────────────────────────────────────────────────────────────
  {
    id: 'encounter.expedition_leadership',
    stakes: {
      goal: 'lead the party out and back whole',
      risk: 'push past the turn and bring the party down in pieces',
      won: 'led the party out and back thin but whole',
      lost: 'pushed past the turn and brought the party down in pieces',
    },
    name: 'The Expedition Leadership',
    locationTypes: ['wilderness', 'unexplored_poi', 'ruined_city'],
    reachPrimary: 'heart',
    reachSecondary: 'heart',
    encounterType: 'lead',
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.lead,
    steps: [
      {
        id: 'expedition.gathering',
        name: 'The Gathering',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE,
        duration: 2,
        narrative: 'Six are willing to go, and four of them are willing for reasons {actor} would rather not depend on. The party has to be picked before the season closes the passes.',
        onSuccess: {
          narrative: '{actor} takes the four who asked what the return trip looked like and leaves the two who did not. The camp notices the choosing.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} takes whoever volunteered first. Two of them have never carried a full pack a full day, and the passes do not grade on intent.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'expedition.navigation',
        name: 'The Navigation',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 4,
        narrative: 'The map was drawn from a report rather than from a walk, and it disagrees with the valley in two places. {actor} reads the ground instead — water direction, tree lean, where the game trails give out.',
        onSuccess: {
          narrative: '{actor} trusts the ground over the paper, and the party loses half a day proving it right. Nobody argues with the map again.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} trusts the paper. The valley closes into scree, and the party spends the last of the light walking back the distance it walked out.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'expedition.triumph',
        name: 'The Triumph',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 5,
        narrative: 'The last stretch is what the expedition was funded for, and it is also where the food arithmetic stops being comfortable. {actor} has to decide how much of the return the party can spend getting there.',
        onSuccess: {
          narrative: '{actor} spends it and calls the turn early enough that the walk back is only hard. The party comes in thin and entire, which is the version worth reporting.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} presses past the turn. The objective is reached, and the party comes off the descent in twos and threes, each pair certain the order was wrong.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  {
    id: 'encounter.council_mediation',
    stakes: {
      goal: 'settle the council\'s dispute with a fair ruling',
      risk: 'rule for the strongest and watch the losers walk out',
      won: 'settled the council\'s dispute on the plain point of law',
      lost: 'ruled for the strongest and watched the losers walk out',
    },
    name: 'The Council Mediation',
    locationTypes: ['capital', 'city', 'castle'],
    reachPrimary: 'heart',
    reachSecondary: 'heart',
    encounterType: 'lead',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.lead,
    steps: [
      {
        id: 'council.assembly',
        name: 'The Assembly',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE,
        duration: 2,
        narrative: 'The council has sat twice this month and settled neither dispute. {actor} sends the summons for a third, knowing three of the seats will go looking for a reason not to fill.',
        onSuccess: {
          narrative: 'Every seat fills. Two members arrive late enough to make a point and early enough to be counted, which {actor} allows them.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'Four seats stay empty and the chamber talks around them. What is decided today can be denied tomorrow by the people who were not here to decide it.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'council.hearing',
        name: 'The Hearing',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 4,
        narrative: 'Each faction has an account, and each account is true from where it is told. {actor} has to hear all three without letting the longest become the loudest.',
        onSuccess: {
          narrative: '{actor} lets the quietest faction finish. What it says last turns out to be the grievance the other two had been talking around all morning.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} cuts the third account short for time. The council leaves with a decision and a faction that was not heard, and only one of those keeps.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'council.judgment',
        name: 'The Judgment',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 5,
        narrative: 'A ruling has to be spoken aloud, in the room, by a person who will still be in the city next week. {actor} is that person, and the council has come to watch {them} be it.',
        onSuccess: {
          narrative: '{actor} rules against the faction {they} privately agrees with, on the narrow point where the law is plain. The room dislikes it and does not challenge it.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} rules for the strongest faction and calls it compromise. The chamber empties fast, and the dispute walks out with the losers.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  {
    id: 'encounter.merchant_caravan',
    stakes: {
      goal: 'bring the caravan to market at a profit',
      risk: 'lose money on a wagon half full when the market closes',
      won: 'brought the caravan to market at a profit',
      lost: 'held too long, left a wagon half full and came away poorer',
    },
    // THR-1952 S2 — the Means half of this row of the money-encounter outcome table (THR-1872).
    // THR-1953 (S3): the world half of the outcome research row (THR-1872).
    outcomeEffects: {
      critical_success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP }, { kind: 'economy_shift', quantity: 'lane_volume', amount: W_LANE.step }],
      success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP }, { kind: 'economy_shift', quantity: 'lane_volume', amount: W_LANE.step }],
      failure: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP }],
      critical_failure: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP }],
    },
    name: 'The Merchant Caravan Leadership',
    locationTypes: ['town', 'city', 'farmland'],
    reachPrimary: 'gold',
    reachSecondary: 'gold',
    encounterType: 'lead',
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.lead,
    steps: [
      {
        id: 'caravan.organization',
        name: 'The Organization',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE,
        duration: 2,
        narrative: 'Nine merchants, four wagons, and every one of them certain their goods belong nearest the front. {actor} has the loading order to set before the gate opens.',
        onSuccess: {
          narrative: '{actor} loads by weight and tells the merchants it was by weight. The complaints are short, because the arithmetic can be checked.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} loads by whoever complained hardest. The axle that goes at noon is under the wagon that should have ridden third.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'caravan.route',
        name: 'The Route',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 4,
        narrative: 'Two roads reach the same market. The short one is taxed at a bridge and the long one is not taxed at all, which usually means it charges differently.',
        onSuccess: {
          narrative: '{actor} takes the taxed road and pays the toll out of the common purse. The caravan arrives a day early with every merchant still holding their own goods.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} takes the untaxed road. It saves the toll and costs two days, and the merchants do that subtraction out loud for the rest of the season.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'caravan.profit',
        name: 'The Profit',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 5,
        narrative: 'The market opens before dawn and the good prices go in the first hour. {actor} has to decide what to sell into the early rush and what to hold for buyers who arrive later with more patience and more coin.',
        onSuccess: {
          narrative: '{actor} sells the perishables at dawn and holds the cloth. By midday the cloth buyers are bidding against each other, which is the only reason the margin exists.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} holds too much too long. The stalls shutter around a wagon still half full, and the merchants take the next caravan out under a different name.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  {
    id: 'encounter.faction_unification',
    stakes: {
      goal: 'hold the factions together through the battle',
      risk: 'see the coalition break and the alliance die in retreat',
      won: 'held the factions together through the battle',
      lost: 'saw the coalition break and the alliance die in retreat',
    },
    // THR-1944 — a won unification swears one faction in the room to the realm the
    // mortal serves (the best-standing faction present, never an enemy of that realm).
    outcomeEffects: {
      critical_success: [{ kind: 'faction_broker_fealty', brokerAgentId: '$actor', oathKind: 'persuaded' }],
      success: [{ kind: 'faction_broker_fealty', brokerAgentId: '$actor', oathKind: 'persuaded' }],
      success_at_cost: [{ kind: 'faction_broker_fealty', brokerAgentId: '$actor', oathKind: 'persuaded' }],
    },
    name: 'The Faction Unification',
    locationTypes: ['capital', 'castle', 'ruins'],
    reachPrimary: 'heart',
    reachSecondary: 'gold',
    encounterType: 'lead',
    threatRating: 'deadly',
    intrinsicTier: 'story_beat',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.lead,
    steps: [
      {
        id: 'faction.coalition',
        name: 'The Coalition',
        reach: 'dominance',
        difficulty: DIFFICULTY_BASE,
        duration: 2,
        // THR-1101: authored out of the `{adj}`/`{verb}` mad-lib shape (story_beat tier).
        narrative: 'The factions agree on one point: the threat is real. Everything after that is grievance, and most of it predates anyone in the room. {actor} has until dusk to turn a shared enemy into a shared plan.',
        onSuccess: {
          narrative: '{actor} gets them into one room and keeps them there. Nobody concedes a grievance — they agree to postpone all of them, which is further than anyone has got in thirty years.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'The oldest grievance surfaces an hour in and the room takes sides on it. Two delegations leave before the threat is named. The ones who stay spend the evening explaining to {actor} why the others were always going to walk.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'faction.negotiation',
        name: 'The Negotiation',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 4,
        narrative: 'Terms are the hard part. Each faction wants its own losses counted first, and the ledger has only so many lines. {actor} works through the night with a scribe who has stopped pretending to be neutral.',
        onSuccess: {
          narrative: 'The terms are signed a little after dawn. Every faction gets slightly less than it demanded and slightly more than it expected, which is what a treaty looks like when it is going to hold.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The draft collapses over a clause about who commands whom. {actor} offers three redrafts and the room refuses all three. What began as a negotiation is now a record of who refused what, and it will be read back for years.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'faction.victory',
        name: 'The Victory',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 5,
        narrative: 'The plan survives contact for about an hour. After that it is {actor}\'s voice, the field, and whichever captains can still hear an order.',
        onSuccess: {
          narrative: 'The line holds because the factions hold it together, which surprises them more than it surprises {actor}. Afterward they argue about who held hardest. {actor} lets them.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The coalition breaks at the left flank and takes the rest with it. {actor} gets most of them off the field alive. The alliance does not survive the retreat, and each faction rides home with its own account of whose fault it was.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  {
    id: 'encounter.sanctuary_construction',
    stakes: {
      goal: 'make the cavern a place people will live in',
      risk: 'build a cave that only keeps the rain off',
      won: 'made the cavern a home, with washing strung in it',
      lost: 'built a sanctuary that only keeps the rain off',
    },
    name: 'The Sanctuary Construction',
    locationTypes: ['mining', 'unexplored_poi'],
    reachPrimary: 'stone',
    reachSecondary: 'heart',
    encounterType: 'build',
    threatRating: 'deadly',
    intrinsicTier: 'story_beat',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.build,
    steps: [
      {
        id: 'sanctuary.discovery',
        name: 'The Discovery',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE,
        duration: 5,
        // THR-1101: authored out of the `{adj}`/`{verb}` mad-lib shape (story_beat tier).
        narrative: 'The cavern runs deeper than the maps allow for, and the air at the back of it is dry and still. {actor} walks the length twice, counting paces, listening for water. A place people can live in has to be found before it can be built.',
        onSuccess: {
          narrative: 'The rock is sound and the drainage runs the right direction. {actor} marks out the first chamber in charcoal and then stands back from it for longer than the work requires.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} reads the fault lines wrong. A test cut brings down half a ceiling and the dust takes two days to settle. The cavern is still a cavern, and now the crew knows it.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'sanctuary.carving',
        name: 'The Carving',
        reach: 'stone',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 7,
        narrative: 'Chambers and halls, cut by hand out of rock that yields about a hand\'s breadth a day. The work is measured in seasons rather than days, and {actor} keeps a tally on the wall because the mind needs a number to hold.',
        onSuccess: {
          narrative: 'The halls come out true. Sound carries their full length without echo, which was not planned and is the part {actor} is quietly proudest of.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'A main span is cut too wide and the rock says so, in the small sounds it makes overnight. {actor} pulls the crew out before it comes down. What is left is smaller than the plan and safer than the pride that drew it.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'sanctuary.consecration',
        name: 'The Consecration',
        reach: 'veil',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 8,
        narrative: 'A refuge is only a refuge if the people inside believe it will hold them. {actor} performs the consecration in front of the first families to arrive, who have brought what they own and have nowhere else to take it.',
        onSuccess: {
          narrative: 'The rite lands. People stop clustering near the entrance. By evening a side hall has washing strung across it, which is how {actor} knows it worked.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The words come out flat and the room hears it. The sanctuary keeps the rain off, and that is all it does. Families bed down near the entrance for weeks afterward, closest to the door.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  {
    id: 'encounter.library_expansion',
    stakes: {
      goal: 'build the library and a vault that keeps it',
      risk: 'lose the bindings to a warm vault',
      won: 'built the library and a vault that keeps it',
      lost: 'lost the bindings to a warm vault',
    },
    name: 'The Library Expansion',
    locationTypes: ['tower', 'ruins', 'city'],
    reachPrimary: 'stone',
    reachSecondary: 'eye',
    encounterType: 'build',
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.build,
    steps: [
      {
        id: 'library.acquisition',
        name: 'The Acquisition',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE,
        duration: 5,
        narrative: 'Books come from estates, debts, and people who have stopped caring. {actor} spends the season buying badly kept libraries off families who want the shelf space back.',
        onSuccess: {
          narrative: 'Three crates of parish records nobody wanted turn out to run unbroken for ninety years. {actor} pays for them by weight and does not mention the dates.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} pays scholar\'s prices for a set of copies. They are handsome, and there are four other sets of them within a day\'s ride.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'library.organization',
        name: 'The Organization',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 7,
        narrative: 'A collection nobody can search is a pile. {actor} sets a scheme and starts moving shelves to fit it, which the scholars take personally.',
        onSuccess: {
          narrative: 'The scheme survives contact with the scholars. Within a month they are using it without being reminded, and complaining about the old one.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The scheme is elegant and nobody else can hold it in their head. The scholars keep a private order of their own on the side, which amounts to having none.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'library.preservation',
        name: 'The Preservation',
        reach: 'stone',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 8,
        narrative: 'Damp, rot, mice and light — the four things that eat books, in order of appetite. {actor} builds the vault against all four.',
        onSuccess: {
          narrative: 'The vault holds its temperature through a wet spring. {actor} opens it and finds the ink where it was left. That is the entire ambition.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The vault is dry, windowless, and — it emerges — warm. Warm is what glue likes. The bindings are the first to go.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  {
    id: 'encounter.warband_training',
    stakes: {
      goal: 'turn the recruits into a warband that holds',
      risk: 'hold the ground with a warband of strangers',
      won: 'built a warband that took the ground at full strength',
      lost: 'held the ground with a warband of strangers',
    },
    name: 'The Warband Training',
    locationTypes: ['fort', 'camp', 'castle'],
    reachPrimary: 'iron',
    reachSecondary: 'gold',
    encounterType: 'lead',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.lead,
    steps: [
      {
        id: 'warband.assembly',
        name: 'The Assembly',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE,
        duration: 2,
        narrative: 'The fighters who come are the ones without a better offer this season. {actor} has to turn a queue of separate reasons into a warband that will stand next to each other.',
        onSuccess: {
          narrative: '{actor} pays the first week in advance and posts the terms where they can be read. Eleven stay, which is more than the coin alone would hold.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} promises the campaign will be short. Half the queue signs; the other half has heard that promise before, from people who meant it.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'warband.discipline',
        name: 'The Discipline',
        reach: 'iron',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 4,
        narrative: 'Drill is where a warband finds out what it is. {actor} runs the line until the formation closes without being called for, which takes longer than any of the fighters expected.',
        onSuccess: {
          narrative: 'By the fourth day the line closes on its own when a gap opens. Nobody praises it. Closing on its own is what the praise would have been for.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The line breaks at the same place every run, and {actor} drills past the point where drilling helps. The fighters learn the movement and not the reason for it.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'warband.campaign',
        name: 'The Campaign',
        reach: 'iron',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 5,
        narrative: 'The first real contact is not the test. The test is the hour after it, when the warband learns whether {actor} counts the dead before the objective or after it.',
        onSuccess: {
          narrative: '{actor} counts first. The warband takes the ground the next morning instead, and takes it at the strength it started with.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} counts after. The objective is held, and the warband holds it as strangers, each of them privately deciding how long they will stay.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  {
    id: 'encounter.frontier_settlement',
    stakes: {
      goal: 'build a frontier settlement that runs without them',
      risk: 'leave a settlement that runs on them alone',
      won: 'built a frontier settlement that runs without them',
      lost: 'left a settlement that runs on them alone',
    },
    name: 'The Frontier Settlement',
    locationTypes: ['farmland', 'battleground', 'camp', 'mining', 'temple', 'unexplored_poi', 'ruined_tower', 'ruined_city', 'ruined_village', 'oasis'],
    reachPrimary: 'stone',
    reachSecondary: 'heart',
    encounterType: 'build',
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.build,
    steps: [
      {
        id: 'settlement.survey',
        name: 'The Survey',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE,
        duration: 5,
        narrative: 'Water, wood, ground that can be held, and soil that will feed people who are already hungry. {actor} looks for a place with three of the four, because four does not exist.',
        onSuccess: {
          narrative: '{actor} settles on a shoulder of high ground with a spring below it. The soil is thin. Everyone agrees that thin soil and a spring beats good soil and a well.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'The site has everything except a reason nobody else took it. That reason arrives with the spring floods.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'settlement.construction',
        name: 'The Construction',
        reach: 'stone',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 7,
        narrative: 'Shelter before wall, wall before comfort. {actor} holds to that order and takes the complaints, because the order is what carries people through a first winter.',
        onSuccess: {
          narrative: 'The wall closes before the frost, with the roofs already on. It is a poor-looking place, and every part of it is finished.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'Half the roofs go on, and the wall is a ditch and a promise. The settlement gets through the winter. It does not get through it whole.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'settlement.establishment',
        name: 'The Establishment',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 8,
        narrative: 'A settlement stops being a camp when the arguments start being about ordinary things. {actor} has to watch the first of them settled without being the one who settles it.',
        onSuccess: {
          narrative: 'A dispute over a boundary stone goes to three neighbours instead of to {actor}, and comes back settled. Nobody sends for {actor} about the second one.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'Every question still comes to {actor}, including the small ones. The place runs. It runs on one person, and everybody there can see how that ends.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  // ────────────────────────────────────────────────────────────────────
  // GOLD SUBLOCATION ENCOUNTERS (System 6 — 12 templates)
  // ────────────────────────────────────────────────────────────────────

  // ── Market District (2) ──────────────────────────────────────────
  {
    id: 'encounter.the_haggle',
    stakes: {
      goal: 'strike a deal with the old stallholder',
      risk: 'leave the stall empty-handed',
      won: 'struck the deal on their own terms',
      lost: 'left the stall empty-handed, the deal dead',
    },
    // THR-1952 S2 — the Means half of this row of the money-encounter outcome table (THR-1872).
    outcomeEffects: {
      critical_success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP }],
      success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP }],
    },
    name: 'The Haggle',
    locationTypes: ['hamlet', 'town', 'city', 'capital'],
    sublocationTypes: ['sublocation-type.market-district'],
    reachPrimary: 'gold',
    reachSecondary: 'heart',
    encounterType: 'trade',
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.trade,
    steps: [
      {
        id: 'the_haggle.opening',
        name: 'The Opening Bid',
        reach: 'gold',
        // THR-2179 (slice 2): a pure-fill dealt hand on step 0 only. One of the five
        // chapters The First most often met alone; steps 1+ stay the mortal's own.
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['finesse'] },
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        narrative: '{actor} squares off against a merchant who has held this pitch for eleven years. The first price named is a barb — too high by half, as any fool could see.',
        onSuccess: {
          narrative: '{actor} names a counter to the copper. The merchant blinks, recalculates, and the dance begins in earnest.',
          reputationDelta: 0.03,
        },
        onFailure: {
          narrative: '{actor} hesitates a beat too long. The merchant smiles, scenting hesitation, and repeats the opening price without moving a finger.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'the_haggle.pressure',
        name: 'The Pressure',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'Stalls around them fall quiet. {actor} must read the merchant\'s resolve — break it with words, or yield ground to save the deal.',
        onSuccess: {
          narrative: '{actor} finds the angle: a past debt, a future favour, a word that lands like a coin on stone. The merchant folds.',
          reputationDelta: 0.07,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor}\'s words slide past the merchant\'s guard without catching. The deal stalls, and the crowd loses interest.',
          reputationDelta: -0.04,
        },
      },
      {
        id: 'the_haggle.close',
        name: 'The Close',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'One price remains between profit and insult. {actor} must close the gap without breaking what goodwill remains.',
        onSuccess: {
          narrative: 'Hands clasp. The deal is struck at {actor}\'s terms — not all of them, but enough. Both walk away richer for the sparring.',
          reputationDelta: 0.12,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.9, condition: 0.1 },
          },
        },
        onFailure: {
          narrative: 'The merchant pulls back at the last. {actor} leaves the stall empty-handed, the deal dead in the dust.',
          reputationDelta: -0.06,
          rewardPool: {
            categoryWeights: { possession: 0.9, condition: 0.1 },
          },
        },
      },
    ],
  },
  {
    id: 'encounter.market_day_festival',
    // THR-1953 (S3): the world half of the outcome research row (THR-1872).
    outcomeEffects: {
      critical_success: [{ kind: 'economy_shift', quantity: 'prosperity', amount: W_PROSPERITY.step }],
      success: [{ kind: 'economy_shift', quantity: 'prosperity', amount: W_PROSPERITY.small }],
    },
    stakes: {
      goal: 'turn a festival stranger into a contact',
      risk: 'press too hard and lose the stranger',
      won: 'turned a festival stranger into a contact',
      lost: 'pressed too hard and lost the stranger',
    },
    name: 'Market Day Festival',
    locationTypes: ['hamlet', 'town', 'city', 'capital'],
    // THR-2105: the arrival line (doctrine v2 P1). The envelope stays as narrow as
    // today's placement: `urban` plus the hamlet override below; a hamlet resolves to
    // `rural`, which falls back to the one declared opening.
    settings: ['urban'],
    openings: {
      urban: '{name} arrives at {location} on the morning of the market festival.',
    },
    sublocationTypes: ['sublocation-type.market-district'],
    reachPrimary: 'gold',
    reachSecondary: 'heart',
    encounterType: 'trade',
    threatRating: 'trivial',
    intrinsicTier: 'background',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.trade,
    steps: [
      {
        id: 'market_day_festival.celebration',
        name: 'The Celebration',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        narrative: 'The whole of {location} is in the market square. Prices are low, and strangers share tables. A merchant from out of town has set up by the well and knows traders in every town on the road. Locals have already tried to win the merchant over and been turned away.\n\n{actor} must catch the merchant\'s eye before the day ends.',
        // THR-2105: the missing afterimages and a dealt hand.
        successAtCostAfterimage: '{actor} wins the merchant\'s attention by buying at the stall at full price. {actor} spends most of {their} coin to do it.',
        criticalSuccessAfterimage: 'The merchant takes a liking to {actor} early in the day. They spend the afternoon together at the stalls.',
        criticalFailureAfterimage: '{actor} bumps the merchant\'s table and knocks the goods into the mud. The merchant tells the whole square about it.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['social', 'presence'] },
        onSuccess: {
          narrative: '{actor} spends the day at the stalls and gets talking with the merchant. The merchant agrees to share a drink when the fires are lit.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} spends the day in the crowd and never gets near the merchant. {actor} must try again after dark.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'market_day_festival.connections',
        name: 'The Connections',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'The fires are lit, and the crowd thins. The merchant leaves at dawn. {actor} has this one evening to turn a friendly talk into a promise of help.',
        // THR-2105: the missing afterimages and a dealt hand.
        successAtCostAfterimage: 'The merchant agrees to help, but only after {actor} pays for every drink that night. {actor} wakes with an empty purse.',
        criticalSuccessAfterimage: 'The merchant gives {actor} a name and writes a letter to go with it. {actor} leaves with a contact and the proof of it.',
        criticalFailureAfterimage: '{actor} pushes for a promise the merchant will not give. The merchant leaves early and warns the other traders about {actor}.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['presence', 'social'] },
        onSuccess: {
          narrative: 'The merchant gives {actor} a name to use in any town on the road. {actor} has a contact who will answer when called.',
          reputationDelta: 0.09,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.9, condition: 0.1 },
          },
        },
        onFailure: {
          narrative: '{actor} presses too hard, and the merchant goes back into the crowd. The festival ends with no contact made.',
          reputationDelta: -0.03,
          rewardPool: {
            categoryWeights: { possession: 0.9, condition: 0.1 },
          },
        },
      },
    ],
  },

  // ── Mine (2) ────────────────────────────────────────────────────
  {
    id: 'encounter.the_rich_vein',
    // THR-1953 (S3): the world half of the outcome research row (THR-1872).
    outcomeEffects: {
      critical_success: [{ kind: 'economy_shift', quantity: 'stock', amount: W_STOCK.big, good: 'deposit' }, { kind: 'economy_shift', quantity: 'prosperity', amount: W_PROSPERITY.step }],
      success: [{ kind: 'economy_shift', quantity: 'stock', amount: W_STOCK.big, good: 'deposit' }, { kind: 'economy_shift', quantity: 'prosperity', amount: W_PROSPERITY.small }],
      critical_failure: [{ kind: 'economy_shift', quantity: 'stock', amount: -W_STOCK.step, good: 'deposit' }],
    },
    stakes: {
      goal: 'bring out the rich ore before the shaft gives',
      risk: 'be caught when the shaft comes down',
      won: 'braced the shaft and brought the ore out',
      lost: 'got out of the fallen shaft with a ruined leg',
    },
    name: 'The Rich Vein',
    locationTypes: ['mining', 'hamlet', 'town', 'city', 'capital'],
    sublocationTypes: ['sublocation-type.mine'],
    reachPrimary: 'gold',
    reachSecondary: 'stone',
    encounterType: 'acquire',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.acquire,
    steps: [
      {
        id: 'the_rich_vein.survey',
        name: 'The Survey',
        reach: 'stone',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        narrative: '{actor} descends into the shaft where a seam of ore runs deep in the cold rock, far richer than the ledgers suggest.',
        onSuccess: {
          narrative: '{actor} reads the stone correctly — the vein is real, running deep and wide. The foreman scratches his beard and does not speak for a while.',
          reputationDelta: 0.04,
        },
        onFailure: {
          narrative: '{actor} misjudges the depth. The vein twists away into harder rock, unreachable with the tools on hand.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'the_rich_vein.extraction',
        name: 'The Extraction',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: '{actor} must fund and organise the extraction before word spreads and rivals move in.',
        onSuccess: {
          narrative: '{actor}\'s arrangements hold. Carts of ore roll out, and the settlement\'s stores swell.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor}\'s planning buckles under the weight of the hauling. The seam is still there; the season to work it is not.',
          reputationDelta: -0.04,
        },
      },
      {
        id: 'the_rich_vein.collapse',
        name: 'The Risk',
        reach: 'stone',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 3,
        narrative: 'The shaft groans. {actor} must decide — press on into the unstable seam, or pull back and lose the haul.',
        onSuccess: {
          narrative: '{actor} reads the warning in the rock and braces the shaft in time. The ore comes out, and everyone comes out with it.',
          reputationDelta: 0.14,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.8, condition: 0.2 },
            tagFilters: ['#survival'],
          },
        },
        onFailure: {
          narrative: 'The shaft comes down with terrible finality. {actor} escapes, but the ore is buried, and the leg that got out will not be the same leg afterwards.',
          reputationDelta: -0.10,
          rewardPool: {
            categoryWeights: { possession: 0.8, condition: 0.2 },
            tagFilters: ['#survival'],
          },
        },
      },
    ],
  },
  {
    id: 'encounter.labor_dispute',
    // THR-1953 (S3): the world half of the outcome research row (THR-1872).
    outcomeEffects: {
      failure: [{ kind: 'economy_shift', quantity: 'unrest', amount: W_UNREST.step }, { kind: 'economy_shift', quantity: 'stock', amount: -W_STOCK.small, good: 'deposit' }, { kind: 'economy_shift', quantity: 'prosperity', amount: -W_PROSPERITY.small }],
      critical_failure: [{ kind: 'economy_shift', quantity: 'unrest', amount: W_UNREST.big }, { kind: 'economy_shift', quantity: 'stock', amount: -W_STOCK.small, good: 'deposit' }, { kind: 'economy_shift', quantity: 'prosperity', amount: -W_PROSPERITY.step }],
    },
    stakes: {
      goal: 'get the striking miners back to work',
      risk: 'send the miners down carrying a grudge',
      won: 'got the miners back to work on honest terms',
      lost: 'sent the miners down carrying a grudge',
    },
    name: 'Labor Dispute',
    locationTypes: ['mining', 'hamlet', 'town', 'city', 'capital'],
    sublocationTypes: ['sublocation-type.mine'],
    reachPrimary: 'gold',
    reachSecondary: 'heart',
    encounterType: 'lead',
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.lead,
    steps: [
      {
        id: 'labor_dispute.grievance',
        name: 'The Grievance',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE,
        duration: 2,
        narrative: 'The miners have downed tools. A foreman presents their list of grievances to {actor}, the one the miners have agreed will hear them.',
        onSuccess: {
          narrative: '{actor} listens without flinching. The miners\' litany runs long — some of it fair, some of it embellishment. {actor} separates the two.',
          reputationDelta: 0.04,
        },
        onFailure: {
          narrative: '{actor}\'s attention wanders, and the foreman sees it wander. The jaw tightens. This is going to cost more than it should.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'labor_dispute.resolution',
        name: 'The Resolution',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 4,
        narrative: '{actor} must choose: pay the miners fairly and accept the cost, or squeeze them and risk a harder fight later.',
        onSuccess: {
          narrative: '{actor} offers terms — not generous, but honest. The tools go back to work, and word spreads that {actor} is fair.',
          reputationDelta: 0.12,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} lowballs the settlement. The miners go back down slowly, carrying a resentment the mine will feel for seasons.',
          reputationDelta: -0.06,
        },
      },
    ],
  },

  // ── Harbor (2) ─────────────────────────────────────────────────
  {
    id: 'encounter.foreign_trader',
    stakes: {
      goal: 'strike a fair deal with the foreign captain',
      risk: 'pay the captain too much for sound goods',
      won: 'struck a fair deal with the foreign captain',
      lost: 'paid the captain too much for sound goods',
    },
    // THR-1952 S2 — the Means half of this row of the money-encounter outcome table (THR-1872).
    outcomeEffects: {
      critical_success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP }],
      success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP_SMALL }],
      failure: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP }],
      critical_failure: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP }],
    },
    name: 'Foreign Trader',
    locationTypes: ['town', 'city', 'capital'],
    sublocationTypes: ['sublocation-type.harbor'],
    reachPrimary: 'gold',
    reachSecondary: 'eye',
    encounterType: 'trade',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.trade,
    steps: [
      {
        id: 'foreign_trader.appraisal',
        name: 'The Appraisal',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        narrative: 'A foreign vessel has docked. The captain spreads exotic wares across the quay, and {actor} must determine what is genuinely rare and what is dockside theatre.',
        onSuccess: {
          narrative: '{actor}\'s eye cuts through the display. Two items are genuine; the rest is clever staging. {actor} knows which is which.',
          reputationDelta: 0.04,
        },
        onFailure: {
          narrative: '{actor}\'s appraisal lands in the middle and commits to neither reading. The captain notices, and prices accordingly.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'foreign_trader.negotiation',
        name: 'The Negotiation',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'The captain quotes a price in a coin nobody on this quay mints. {actor} must negotiate across that, a language barrier, and a set of customs neither side has thought to explain.',
        onSuccess: {
          narrative: '{actor} bridges the gap with coin and a trader\'s instinct for when to stop talking. The goods change hands at terms both sides can defend at home.',
          reputationDelta: 0.10,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.9, condition: 0.1 },
          },
        },
        onFailure: {
          narrative: 'A term goes wrong in translation. {actor} overpays, or misses what the captain was actually offering. The goods are sound; the price is not.',
          reputationDelta: -0.05,
          rewardPool: {
            categoryWeights: { possession: 0.9, condition: 0.1 },
          },
        },
      },
    ],
  },
  {
    id: 'encounter.pirate_raid',
    // THR-1953 (S3): the world half of the outcome research row (THR-1872).
    outcomeEffects: {
      failure: [{ kind: 'economy_shift', quantity: 'prosperity', amount: -W_PROSPERITY.step }, { kind: 'economy_shift', quantity: 'stock', amount: -W_STOCK.small, good: 'staple' }],
      // THR-2046 — a harbor stripped bare leaves its sea road threatened.
      critical_failure: [{ kind: 'economy_shift', quantity: 'prosperity', amount: -W_PROSPERITY.big }, { kind: 'economy_shift', quantity: 'stock', amount: -W_STOCK.step, good: 'staple' }, { kind: 'economy_shift', quantity: 'lane_threat', amount: 1 }],
    },
    stakes: {
      goal: 'drive the pirate raiders off the quay',
      risk: 'see the harbor stripped back to the stone',
      won: 'drove the pirate raiders into the water',
      lost: 'saw the harbor stripped back to the stone',
    },
    name: 'Pirate Raid',
    locationTypes: ['town', 'city', 'capital'],
    sublocationTypes: ['sublocation-type.harbor'],
    reachPrimary: 'iron',
    reachSecondary: 'gold',
    encounterType: 'duel',
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.duel,
    steps: [
      {
        id: 'pirate_raid.warning',
        name: 'The Warning',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the `{adj}`/`{verb}` mad-lib shape (duel-family batch).
        narrative: 'Sails on the horizon, wrong colours. {actor} has minutes to rally the harbor guards and get a defence onto the quay before the raiders make land.',
        onSuccess: {
          narrative: '{actor} gets the chains up and the archers onto the warehouse roofs with time to spare. The first boat comes in under arrow fire and thinks better of the second.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor}\'s orders arrive out of sequence and half of them not at all. The docks are still arguing when the first hull scrapes stone.',
          reputationDelta: -0.04,
        },
      },
      {
        id: 'pirate_raid.repel',
        name: 'The Repel',
        reach: 'iron',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 1,
        narrative: 'Raiders pour across the gangplanks. {actor} is in the thick of it — defend the cargo sheds or let them burn.',
        onSuccess: {
          narrative: '{actor} holds the line at the shed doors and makes them pay for every yard of it. They take more losses than the cargo is worth and pull back to the boats.',
          reputationDelta: 0.09,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} is pushed off the quay. The sheds go up, and the harbor smells of burnt pitch and grain for a week after the ships depart.',
          reputationDelta: -0.07,
        },
      },
      {
        id: 'pirate_raid.aftermath',
        name: 'The Aftermath',
        reach: 'iron',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'The raiders are rallying for a second push. {actor} must lead the counterattack before they regroup.',
        onSuccess: {
          narrative: '{actor} takes them while they are still forming up and drives them into the water. The harbor will not be struck again this season.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { condition: 0.6, possession: 0.4 },
            tagFilters: ['#beast'],
          },
        },
        onFailure: {
          narrative: 'The second wave comes in wider, and the defence is not there to meet it. {actor} survives. The harbor is stripped back to the stone.',
          reputationDelta: -0.12,
          rewardPool: {
            categoryWeights: { condition: 0.6, possession: 0.4 },
            tagFilters: ['#beast'],
          },
        },
      },
    ],
  },

  // ── Counting House (2) ─────────────────────────────────────────
  {
    id: 'encounter.the_loan',
    stakes: {
      goal: 'set fair terms on a loan to a desperate borrower',
      // THR-2023 — the lender's coin goes out on every band, so the loss is named.
      risk: 'lend the coin on terms the borrower resents from day one',
      won: 'set a loan both sides signed without flinching',
      lost: 'lent the coin on terms the borrower resents already',
    },
    // THR-2023 — the acting mortal is the lender; the borrower is cast, and owes them
    // on every band. Failure adds the resentment its prose names. The lender lays the
    // principal out, so a success costs them (no Means-want lean — correctly).
    outcomeEffects: {
      critical_success: theLoanBand(),
      success: theLoanBand(),
      success_at_cost: theLoanBand(),
      failure: theLoanBand(LOAN_RESENTMENT_SENTIMENT),
      critical_failure: theLoanBand(LOAN_RESENTMENT_SENTIMENT_CRIT),
    },
    /**
     * THR-2023 — the borrower. `lazy-materialize-on-trigger` because the debt is
     * *about* them (the THR-1165 lesson: a bind-only default let a debt land on scenery).
     */
    supportBundle: [
      {
        kind: 'actor',
        key: 'borrower',
        delivery: 'lazy-materialize-on-trigger',
        persistence: 'must-persist',
        reuseNpcRoles: ['laborer', 'civilian'],
        supportRole: 'loan_borrower',
        spawnNpcRole: 'laborer',
        spawnName: 'Wenna Tull',
      },
    ],
    name: 'The Loan',
    locationTypes: ['town', 'city', 'capital'],
    sublocationTypes: ['sublocation-type.counting-house'],
    reachPrimary: 'gold',
    reachSecondary: 'heart',
    encounterType: 'assist',
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.assist,
    steps: [
      {
        id: 'the_loan.proposal',
        name: 'The Proposal',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        narrative: 'A desperate borrower sits across the ledger and asks for forty silver. {actor} sets the rate, the schedule and the surety, and the house\'s coin rides on every number.',
        onSuccess: {
          narrative: '{actor} names a fair rate, a schedule the borrower can actually meet, and a surety that protects the house. The borrower haggles one point down and agrees to the rest.',
          reputationDelta: 0.04,
        },
        onFailure: {
          narrative: '{actor}\'s terms lean too far in one direction. The borrower balks, or the house extends more than wisdom allows. The ledger closes exposed.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'the_loan.binding',
        name: 'The Binding',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 3,
        narrative: '{actor} must read the borrower\'s true intent before ink touches parchment. A cautious lender and a desperate debtor — the agreement must hold both.',
        onSuccess: {
          narrative: 'The agreement is struck. Both parties sign without flinching, and the debt is recorded as what it is: an obligation freely made.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { blessing: 0.6, condition: 0.4 },
          },
        },
        onFailure: {
          narrative: '{actor}\'s judgment slips. The borrower signs, but the terms breed resentment before the ink is dry.',
          reputationDelta: -0.04,
          rewardPool: {
            categoryWeights: { blessing: 0.6, condition: 0.4 },
          },
        },
      },
    ],
  },
  {
    id: 'encounter.debt_collection',
    // Named by a sequel seed (The Verdict That Burns) and also met on the board: it
    // stands alone as a scene, so it stays drawable.
    drawable: true,
    stakes: {
      goal: 'collect the overdue debt in full',
      risk: 'see the debtor hide the coin and the debt go uncollectable',
      won: 'collected the overdue debt in full',
      lost: 'saw the debtor hide the coin and the debt go uncollectable',
    },
    // THR-1952 S2 — the Means half of this row of the money-encounter outcome table (THR-1872).
    // THR-2023 — the actor collects what is owed *to them*: the oldest debt is paid on the
    // good bands and written off on the bad ones. Owed nothing, the pay rows still stand.
    outcomeEffects: {
      critical_success: [
        { kind: 'debt_settle', creditorAgentId: '$actor', settlement: 'paid' },
        { kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP },
      ],
      success: [
        { kind: 'debt_settle', creditorAgentId: '$actor', settlement: 'paid' },
        { kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP },
      ],
      success_at_cost: [
        { kind: 'debt_settle', creditorAgentId: '$actor', settlement: 'paid' },
        { kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP_SMALL },
      ],
      failure: [
        { kind: 'debt_settle', creditorAgentId: '$actor', settlement: 'written_off' },
      ],
      critical_failure: [
        { kind: 'debt_settle', creditorAgentId: '$actor', settlement: 'written_off' },
        { kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP_SMALL },
      ],
    },
    name: 'Debt Collection',
    locationTypes: ['town', 'city', 'capital'],
    sublocationTypes: ['sublocation-type.counting-house'],
    reachPrimary: 'gold',
    reachSecondary: 'iron',
    encounterType: 'hire',
    reputationPolarity: 'positive', // legitimate debt enforcement — contract authority, not violence (2a)
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.hire,
    steps: [
      {
        id: 'debt_collection.demand',
        name: 'The Demand',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: wedged tokens removed (hire-family batch). The authored bones were sound;
        // the `{adj}`/`{verb}` slots sat inside otherwise working sentences.
        narrative: 'The agreement is past due. {actor} presents the ledger to the debtor, who has an explanation ready and a second one waiting behind it. Every word is a delay wearing the manners of cooperation.',
        onSuccess: {
          narrative: '{actor} lays out the terms without apology and without heat, and reads the total aloud twice. The debtor stops explaining and starts proposing dates.',
          reputationDelta: 0.04,
        },
        onFailure: {
          narrative: '{actor} allows one further week as a courtesy. The debtor hears a precedent rather than a courtesy, and by the next visit the debt has become a matter for lawyers.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'debt_collection.enforcement',
        name: 'The Enforcement',
        reach: 'iron',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'Words have failed. What remains to {actor} is consequence rather than violence: the guild notified, the credit withdrawn, the debtor\'s name read out where the suppliers can hear it.',
        onSuccess: {
          narrative: '{actor} files the notice and takes no further step. Payment arrives inside four days, in full, delivered by a clerk who will not meet {their} eye.',
          reputationDelta: 0.10,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The debtor moves faster than the notice — strongbox emptied, counting-house lease signed over to a cousin. {actor} holds a contract that is entirely valid and entirely uncollectable.',
          reputationDelta: -0.08,
        },
      },
    ],
  },

  // ── Smuggler's Den (2) ─────────────────────────────────────────
  {
    id: 'encounter.black_market_deal',
    stakes: {
      goal: 'pay the broker\'s price for the goods and carry them out',
      risk: 'lose the goods and land on a watcher\'s list',
      won: 'paid the broker\'s price and carried the goods out',
      lost: 'lost the goods and landed on a watcher\'s list',
    },
    // THR-1952 S2 — the Means half of this row of the money-encounter outcome table (THR-1872).
    outcomeEffects: {
      critical_success: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP_SMALL }],
      success: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP }],
    },
    // THR-1526 / THR-1679: a seed target (The Cooper's Pawned Box sends the losing buyer's
    // broker looking) whose opening stands alone on the board.
    drawable: true,
    name: 'Black Market Deal',
    locationTypes: ['hamlet', 'town', 'city', 'capital'],
    sublocationTypes: ['sublocation-type.smugglers-den'],
    reachPrimary: 'gold',
    reachSecondary: 'shadow',
    encounterType: 'steal',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.steal,
    steps: [
      {
        id: 'black_market_deal.contact',
        name: 'The Contact',
        reach: 'shadow',
        difficulty: DIFFICULTY_BASE,
        duration: 2,
        narrative: '{actor} follows directions given twice and written down nowhere, to a back room that smells of tallow and wet wool. The broker is there. So, perhaps, is a watcher.',
        onSuccess: {
          narrative: '{actor} arrives on the hour, reads the room, and gives the signal the broker is waiting on. The goods come out from under the table wrapped in sacking.',
          reputationDelta: 0.03,
        },
        onFailure: {
          narrative: '{actor} looks at the door twice and at the broker once too often. Two men by the wall stop talking. The broker packs up and leaves without a word.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'black_market_deal.purchase',
        name: 'The Purchase',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 1,
        // `the situation` is in the evasive set, which is enforced at zero in every field
        // class — it went out with the tokens rather than surviving beside them.
        narrative: 'The goods are real. The risk is real. {actor} has to buy quickly, pay without haggling, and be gone before anyone in the room decides {they} might be worth following.',
        onSuccess: {
          narrative: '{actor} completes the exchange in under a minute. No names. No receipts. The sacking goes under a coat, and the coat goes out the door.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.7, condition: 0.3 },
            tagFilters: ['#shadow'],
          },
        },
        onFailure: {
          narrative: 'The watcher was real. The goods are seized, and {actor}\'s name goes onto a list kept by people who do not lose lists. That will cost more than the coin did.',
          reputationDelta: -0.10,
          rewardPool: {
            categoryWeights: { possession: 0.7, condition: 0.3 },
            tagFilters: ['#shadow'],
          },
        },
      },
    ],
  },
  {
    id: 'encounter.the_fence',
    stakes: {
      goal: 'sell the stolen goods and leave the quarter unseen',
      risk: 'be marked by a constable on the way out',
      won: 'sold the goods and left the quarter unseen',
      lost: 'got the coin, and the constable\'s eye with it',
    },
    // THR-1952 S2 — the Means half of this row of the money-encounter outcome table (THR-1872).
    outcomeEffects: {
      critical_success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP }],
      success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP }],
    },
    name: 'The Fence',
    locationTypes: ['hamlet', 'town', 'city', 'capital'],
    sublocationTypes: ['sublocation-type.smugglers-den'],
    reachPrimary: 'shadow',
    reachSecondary: 'gold',
    encounterType: 'steal',
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.steal,
    steps: [
      {
        id: 'the_fence.transaction',
        name: 'The Transaction',
        reach: 'shadow',
        difficulty: DIFFICULTY_BASE,
        duration: 2,
        narrative: '{actor} has goods that cannot be sold honestly. The fence names a price worth about a third of them, which is the going insult. {They} can take it, or carry the risk to the next door down.',
        onSuccess: {
          narrative: 'The exchange is made without either of them saying aloud what is being sold. {actor} walks out lighter and richer, and no ledger anywhere is the wiser.',
          reputationDelta: 0.04,
        },
        onFailure: {
          narrative: 'The fence turns the goods over once, sets them down, and waves {actor} off without naming a price. Word travels from there: the original owner is asking after them by name.',
          reputationDelta: -0.08,
        },
      },
      {
        id: 'the_fence.clean_exit',
        name: 'The Clean Exit',
        reach: 'shadow',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 1,
        narrative: 'Coin in hand, {actor} has to leave the quarter without becoming interesting. The people on these streets remember faces for a living.',
        onSuccess: {
          narrative: '{actor} takes the alleys at an unhurried pace and comes out onto the main road with the coin quiet in {their} coat. Nobody follows.',
          reputationDelta: 0.07,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.7, condition: 0.3 },
          },
        },
        onFailure: {
          narrative: '{actor} walks too fast for the hour. A constable marks the pace; a woman in a doorway marks the face. The coin was earned. The attention was not.',
          reputationDelta: -0.06,
          rewardPool: {
            categoryWeights: { possession: 0.7, condition: 0.3 },
          },
        },
      },
    ],
  },

  // ── Caravan Rest (2) ──────────────────────────────────────────
  {
    id: 'encounter.toll_bridge',
    // THR-1953 (S3): the world half of the outcome research row (THR-1872).
    outcomeEffects: {
      // THR-2046 — a toll the road calls fair is a toll on the road.
      critical_success: [{ kind: 'economy_shift', quantity: 'lane_toll', amount: 1 }],
      success: [{ kind: 'economy_shift', quantity: 'lane_toll', amount: 1 }],
      failure: [{ kind: 'economy_shift', quantity: 'lane_volume', amount: -W_LANE.small }],
      critical_failure: [{ kind: 'economy_shift', quantity: 'lane_volume', amount: -W_LANE.step }],
    },
    stakes: {
      goal: 'set a toll the merchants will pay at the bridge',
      risk: 'watch the merchants find other roads',
      won: 'set a toll the road calls fair',
      lost: 'watched the merchants turn to other roads',
    },
    name: 'Toll Bridge',
    locationTypes: ['hamlet', 'town', 'city', 'capital', 'camp'],
    sublocationTypes: ['sublocation-type.caravan-rest'],
    reachPrimary: 'gold',
    reachSecondary: 'heart',
    encounterType: 'lead',
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.lead,
    steps: [
      {
        id: 'toll_bridge.control',
        name: 'The Control',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE,
        duration: 2,
        narrative: '{actor} holds the only crossing for a day\'s ride. Merchants pass or they go around. The toll is the whole question — how much is enough, and how much is too much.',
        onSuccess: {
          narrative: '{actor} sets a toll merchants can bear without real complaint. Coin flows, and nobody loses a day going around.',
          reputationDelta: 0.04,
        },
        onFailure: {
          narrative: '{actor}\'s toll is too steep. One merchant turns back; another finds a shortcut and tells the rest. The crossing earns less than it did before the gate went up.',
          reputationDelta: -0.04,
        },
      },
      {
        id: 'toll_bridge.reputation',
        name: 'The Reputation',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 4,
        narrative: 'Word of the toll travels up and down the road faster than the wagons do. {actor} has a chance to shape what is said: a fair tax, or a bandit with a gate.',
        onSuccess: {
          narrative: 'Caravans speak of {actor}\'s toll as reasonable — expensive, but posted, and the same for everyone. The road stays open and the coin keeps coming.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The stories run in the wrong direction. Merchants start finding other routes, and each week the gate takes in a little less than the last.',
          reputationDelta: -0.06,
        },
      },
    ],
  },
  {
    id: 'encounter.caravan_guard',
    stakes: {
      goal: 'guard the caravan to the gate with no losses',
      risk: 'lose two guards at the ford',
      won: 'brought the caravan in whole and earned the bonus',
      lost: 'lost two guards at the ford and the bonus',
    },
    // THR-1952 S2 — the Means half of this row of the money-encounter outcome table (THR-1872).
    outcomeEffects: {
      critical_success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP }],
      success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP }],
    },
    name: 'Caravan Guard',
    locationTypes: ['hamlet', 'town', 'city', 'capital', 'camp'],
    sublocationTypes: ['sublocation-type.caravan-rest'],
    reachPrimary: 'iron',
    reachSecondary: 'gold',
    encounterType: 'hire',
    reputationPolarity: 'positive', // legitimate escort contract — fair pay, clear terms (2a)
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.hire,
    steps: [
      {
        id: 'caravan_guard.contract',
        name: 'The Contract',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: wedged tokens removed (hire-family batch). Here {actor} is the hired party
        // rather than the employer — the same contract read from the other side of the table.
        narrative: 'A merchant needs six swords for a route that has attracted attention twice this season. {actor} settles the rate and the terms at the caravan-rest, before the wagons are loaded and the merchant\'s need turns into leverage.',
        onSuccess: {
          narrative: '{actor} agrees plain terms: pay by the day, a bonus on undamaged delivery, and a written line on who decides when to run. The merchant signs gladly, having been robbed once already by an ambiguity.',
          reputationDelta: 0.03,
        },
        onFailure: {
          narrative: '{actor} holds out for the higher rate. The merchant hires four cheaper swords instead and leaves a day early, and the coin leaves with them.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'caravan_guard.escort',
        name: 'The Escort',
        reach: 'iron',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'Three days on the road. On the second, riders hold the ridge line for an hour without closing. {actor} has to face them down with six swords before they pick a wagon.',
        onSuccess: {
          narrative: '{actor} rides out to the foot of the ridge with four swords at {their} back and draws steel in plain view. The riders weigh the fight, decide it is not worth the cargo, and are gone by dusk.',
          reputationDelta: 0.10,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} keeps the guard bunched at the front and does not ride out. The riders come in at the third wagon from the ditch side and are away with the bolt-cloth inside two minutes. The merchant does not shout, which is worse than shouting.',
          reputationDelta: -0.08,
        },
      },
      {
        id: 'caravan_guard.delivery',
        name: 'The Delivery',
        reach: 'iron',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'The last stretch is the one the guards have already been paid for and the one they are most tempted to hurry. Word comes up the road of a second party waiting at the ford. {actor} has to take six tired swords through it and keep the wagons moving.',
        onSuccess: {
          narrative: '{actor} sends two swords across the ford first and leads the rest in behind the wagons. The waiting party fights for a minute, loses a man, and breaks. The bonus is paid at the gate, and the merchant asks for {actor} by name on the next run.',
          reputationDelta: 0.14,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The ford is precisely what the rumour said. {actor} gets the wagons through and two of the six swords do not come out with them. The cargo arrives; the bonus does not; and the merchant pays the day-rate in full without being asked, which is its own verdict.',
          reputationDelta: -0.10,
        },
      },
    ],
  },

  // ─── Higher-Difficulty Location-Specific Templates (diff 40–90) ────
  //
  // 30+ templates for mid-game and late-game agents across all archetypes.
  // Difficulty tiers: moderate (40–50), hard (60–70), deadly (80–90).
  // Added in Phase 15 Plan 03 to extend progression beyond the early-game pool.

  // ── Settlement Types ──────────────────────────────────────────────

  {
    id: 'encounter.guild_initiation_trial',
    stakes: {
      goal: 'pass the guild\'s trial and take the oath',
      risk: 'have the guild\'s door closed to them for good',
      won: 'passed the guild\'s trial and took the oath',
      lost: 'had membership withheld before the masters',
      lostBadly: 'had the guild\'s door closed to them for good',
    },
    name: 'Guild Initiation Trial',
    locationTypes: ['hamlet', 'town', 'city'],
    reachPrimary: 'heart',
    reachSecondary: 'iron',
    encounterType: 'hire',
    reputationPolarity: 'positive', // sanctioned institutional membership trial (2a)
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ['mercy_ruthlessness', 'loyalty_ambition'],
    steps: [
      {
        id: 'guild_initiation.challenge',
        name: 'The Opening Challenge',
        reach: 'iron',
        difficulty: MODERATE_DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: wedged tokens removed (hire-family batch). The two crit-band afterimages
        // below were already authored and are left untouched.
        narrative: 'The guild masters watch from the gallery as {actor} steps onto the trial floor. The sand has not been swept since the last candidate, which is not an oversight.',
        onSuccess: {
          narrative: '{actor} takes the first exchange without hurrying and without decorating it. Up in the gallery, two masters stop talking to each other.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} opens well and then adds a flourish nobody asked for. A master writes one short line and does not look up again.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'guild_initiation.prove_worth',
        name: 'Prove Your Worth',
        reach: 'heart',
        difficulty: MODERATE_DIFFICULTY_BASE + MODERATE_DIFFICULTY_STEP,
        duration: 2,
        // THR-1101: the bare `{they} stand` below rendered as "she stand" and predates this
        // batch — it sits on a line carrying no word-pool token, so the campaign's own scan
        // could never have flagged it (impediment #567). Found by rendering the family.
        narrative: 'The final test is not skill — it is allegiance. {actor} must declare what {they} stand{s} for before the assembled guild.',
        criticalSuccessAfterimage: '{actor} says the one sentence the guild did not know it was waiting to hear. The masters offer the oath and a place near the centre of the room with it — and a few of the older ones begin watching {them} as an inheritance rather than an applicant.',
        criticalFailureAfterimage: 'The declaration lands wrong before the whole assembled guild — not merely hollow but revealing, a glimpse of {actor} that the masters will not unsee. Membership is not withheld this once. It is closed.',
        onSuccess: {
          narrative: '{actor} names the one order {they} would refuse, and names it ahead of everything the guild came to hear. The oath is offered before the sentence is done.',
          reputationDelta: 0.10,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The declaration is the one the guild hears most often, in the words it usually hears it in. Membership is withheld rather than refused, and the masters take care to say so aloud.',
          reputationDelta: -0.05,
        },
      },
    ],
  },

  {
    id: 'encounter.master_craftsman_challenge',
    // THR-2128: stakes and every line rewritten from scratch to Prose Doctrine v2, plus
    // the missing afterimages and a pure-fill dealt hand on both steps.
    stakes: {
      goal: 'make the joint hold and win the patron\'s favour',
      risk: 'see the joint fail and lose the fee',
      won: 'made the joint hold and won the patron\'s favour',
      lost: 'made ordinary work and got no more commissions',
      lostBadly: 'saw the joint fail and lost the fee',
    },
    // THR-1952 S2 — the Means half of this row of the money-encounter outcome table (THR-1872).
    outcomeEffects: {
      critical_success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP }],
      success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP }],
      failure: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP_SMALL }],
    },
    name: 'Master Craftsman Challenge',
    locationTypes: ['town', 'city', 'capital'],
    // THR-2128: `urban` is exactly this placement, so it is the one class declared
    // (plan decision 2). Subtype set unchanged.
    settings: ['urban'],
    openings: {
      urban: '{name} reaches the craft quarter at {location} in the morning, looking for work.',
    },
    reachPrimary: 'stone',
    reachSecondary: 'gold',
    encounterType: 'create',
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    motivations: ['preservation_transformation', 'asceticism_extravagance'],
    steps: [
      {
        id: 'master_craftsman.design',
        name: 'The Commission',
        reach: 'stone',
        difficulty: HARD_DIFFICULTY_BASE,
        duration: 2,
        narrative: 'A rich patron has a piece that no craftsman here will make. The drawing calls for a joint that looks too weak to hold. The last craftsman who tried it lost both the fee and the patron\'s trust.\n\n{actor} reads the drawing{?has_trade} with {their} {trade}\'s eye{/has_trade}, and must work out how to make the joint hold.',
        successAtCostAfterimage: '{actor} works out how to make the joint hold, but it needs costly wood. The fee will cover less than {actor} hoped.',
        criticalSuccessAfterimage: '{actor} works out how to make the joint hold, and shows the patron why the others failed. The patron raises the fee.',
        criticalFailureAfterimage: '{actor} ruins a good piece of wood testing the joint and must buy another. {actor} takes the commission already out of pocket.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['craft', 'insight'] },
        onSuccess: {
          narrative: '{actor} studies the drawing and finds the answer: the joint will hold if it is cut in a different order. {actor} takes the commission.',
          reputationDelta: 0.06,
        },
        onFailure: {
          narrative: '{actor} cannot see how to make the joint hold, but takes the commission anyway. {actor} will have to work it out at the bench.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'master_craftsman.execution',
        name: 'The Execution',
        reach: 'gold',
        difficulty: HARD_DIFFICULTY_BASE + HARD_DIFFICULTY_STEP,
        duration: 3,
        narrative: '{actor} works on the piece for many days. The patron comes often and questions every choice {actor} makes.\n\n{actor} must finish a piece good enough to satisfy the patron.',
        successAtCostAfterimage: 'The joint holds, but {actor} works through the nights to finish in time. {actor} falls ill for days after the patron pays.',
        criticalSuccessAfterimage: 'The patron cannot fault the piece and pays at once. Word of the piece spreads, and other patrons come to {actor} with work.',
        criticalFailureAfterimage: 'The joint fails when the patron tests it. The patron refuses the piece and pays no fee, and the craft guild hears of it.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['craft', 'labor'] },
        onSuccess: {
          narrative: 'The joint holds, and the patron pays the full fee without arguing. The patron will ask for {actor} again.',
          reputationDelta: 0.14,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.6, bestowed_power: 0.4 },
            tagFilters: ['#craft'],
          },
        },
        onFailure: {
          narrative: 'The piece is sound, but it is ordinary work. The patron pays for it and does not offer another commission.',
          reputationDelta: -0.06,
          rewardPool: {
            categoryWeights: { possession: 0.6, bestowed_power: 0.4 },
            tagFilters: ['#craft'],
          },
        },
      },
    ],
  },

  {
    id: 'encounter.political_intrigue',
    stakes: {
      goal: 'seal a deal at court among three factions',
      risk: 'watch the deal come apart at the table',
      won: 'sealed the deal the court actually wanted',
      lost: 'watched the deal come apart at the table',
    },
    name: 'Political Intrigue at Court',
    locationTypes: ['city', 'capital'],
    reachPrimary: 'heart',
    reachSecondary: 'shadow',
    encounterType: 'lead',
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    motivations: ['honesty_cunning', 'loyalty_ambition'],
    steps: [
      {
        id: 'political_intrigue.read_room',
        name: 'Read the Room',
        reach: 'eye',
        difficulty: HARD_DIFFICULTY_BASE,
        duration: 1,
        narrative: 'The court is a maze of alliances and grievances, most of them undeclared. {actor} maps the currents before speaking a word.',
        onSuccess: {
          narrative: '{actor} reads the court like a familiar text — every faction\'s hope and fear legible by the second pass.',
          reputationDelta: 0.04,
        },
        onFailure: {
          narrative: '{actor} misreads a key faction\'s intent, and proceeds on false ground without knowing it yet.',
          reputationDelta: -0.04,
        },
      },
      {
        id: 'political_intrigue.play_factions',
        name: 'Play the Factions',
        reach: 'shadow',
        difficulty: HARD_DIFFICULTY_BASE + HARD_DIFFICULTY_STEP,
        duration: 2,
        narrative: 'The opening comes. {actor} must balance three competing demands without naming which of the three {they} actually came for.',
        onSuccess: {
          narrative: '{actor} moves through the court\'s web without snagging it. Two factions leave satisfied, one intrigued. The outcome belongs to {actor}.',
          reputationDelta: 0.12,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The court sees through the maneuvering. Old alliances cool, and the new enemies are the patient kind.',
          reputationDelta: -0.08,
        },
      },
      {
        id: 'political_intrigue.secure_outcome',
        name: 'Secure the Outcome',
        reach: 'heart',
        difficulty: HARD_DIFFICULTY_BASE + HARD_DIFFICULTY_STEP * 2,
        duration: 2,
        narrative: 'The final negotiation. {actor} sits across from the strongest power in the room, at the table where the reading either paid off or did not.',
        onSuccess: {
          narrative: '{actor} finds what that power actually values, which is not what it has been saying, and offers that instead. The agreement is sealed.',
          reputationDelta: 0.16,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The final deal comes apart at the table. {actor} leaves court having learned exactly what overreach costs, at the price it usually asks.',
          reputationDelta: -0.10,
        },
      },
    ],
  },

  {
    id: 'encounter.trade_caravan_escort',
    // THR-1953 (S3): the world half of the outcome research row (THR-1872).
    outcomeEffects: {
      critical_success: [{ kind: 'economy_shift', quantity: 'lane_volume', amount: W_LANE.step }],
      success: [{ kind: 'economy_shift', quantity: 'lane_volume', amount: W_LANE.step }],
      // THR-2046 — a caravan lost to the ambush leaves its road threatened.
      failure: [{ kind: 'economy_shift', quantity: 'lane_threat', amount: 1 }],
      critical_failure: [{ kind: 'economy_shift', quantity: 'lane_threat', amount: 1 }, { kind: 'economy_shift', quantity: 'lane_volume', amount: -W_LANE.small }],
    },
    stakes: {
      goal: 'bring the caravan through the treeline ambush',
      risk: 'lose the lead wagon and two guards to the ambush',
      won: 'drove off the ambush and brought the caravan through',
      lost: 'lost half the goods and a guard to the ambush',
    },
    name: 'Trade Caravan Escort',
    locationTypes: ['hamlet', 'town', 'city'],
    reachPrimary: 'iron',
    reachSecondary: 'gold',
    encounterType: 'assist',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ['mercy_ruthlessness', 'asceticism_extravagance'],
    steps: [
      {
        id: 'caravan_escort.depart',
        name: 'Departure',
        reach: 'iron',
        difficulty: MODERATE_DIFFICULTY_BASE,
        duration: 1,
        narrative: 'The caravan master is nervous — two caravans lost this season. {actor} must hold the convoy together from the first hour.',
        // THR-1666 S2: the missing afterimages and a dealt hand.
        successAtCostAfterimage: 'The caravan leaves in good order, but only after {actor} pays two frightened drivers from {their} own purse to stay.',
        criticalSuccessAfterimage: 'The caravan master trusts {actor} with the route. {actor} picks a road the two lost caravans did not take.',
        criticalFailureAfterimage: 'Two drivers refuse to leave and take their wagons back to the yard. The caravan sets out short, and the master blames {actor}.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['journey', 'presence'] },
        onSuccess: {
          narrative: '{actor} sets a pace the slowest wagon can keep and a clear watch rotation. The caravan departs in good order.',
          reputationDelta: 0.04,
        },
        onFailure: {
          narrative: 'The convoy staggers at the first sign of trouble. {actor} spends the whole first day managing fear, not movement.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'caravan_escort.ambush',
        name: 'Ambush on the Road',
        reach: 'iron',
        difficulty: MODERATE_DIFFICULTY_BASE + MODERATE_DIFFICULTY_STEP,
        duration: 2,
        narrative: 'Shapes move in the treeline, keeping pace. {actor} has seconds to react before the caravan freezes.',
        // THR-1666 S2: the missing afterimages and a dealt hand.
        successAtCostAfterimage: '{actor} drives them off, but a guard takes an arrow in the shoulder and a wagon loses a wheel in the rush. The caravan goes on more slowly.',
        criticalSuccessAfterimage: '{actor} catches the ambushers\' leader in the treeline, and the rest scatter. The caravan passes without a single wagon stopping.',
        criticalFailureAfterimage: 'The ambushers cut the lead wagon loose and drive it off. {actor} is knocked down in the fight, and the caravan loses its best goods and two guards.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['might', 'peril'] },
        onSuccess: {
          narrative: '{actor} drives them off with decisive force before the first wagon stops. The caravan passes safely.',
          reputationDelta: 0.10,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.7, condition: 0.3 },
            tagFilters: ['#combat'],
          },
        },
        onFailure: {
          narrative: 'The ambush costs them half the goods and one of the guards. The caravan limps on.',
          reputationDelta: -0.07,
          rewardPool: {
            categoryWeights: { possession: 0.7, condition: 0.3 },
            tagFilters: ['#combat'],
          },
        },
      },
    ],
  },

  {
    id: 'encounter.festival_of_spheres',
    // THR-2128: stakes and every line rewritten from scratch to Prose Doctrine v2, plus
    // the missing afterimage ladder and a pure-fill dealt hand on both steps.
    stakes: {
      goal: 'make a worthy offering at the festival',
      risk: 'give the least they carry and see it set at the back',
      won: 'made an offering the priest praised above the rest',
      lost: 'gave the least they carried and saw it set at the back',
    },
    name: 'Festival of the Spheres',
    locationTypes: ['town', 'city', 'capital'],
    // THR-2128: `urban` is exactly this placement, so it is the one class declared
    // (plan decision 2). Subtype set unchanged.
    settings: ['urban'],
    openings: {
      urban: '{name} reaches the square at {location} on the first day of the festival.',
    },
    reachPrimary: 'veil',
    reachSecondary: 'heart',
    encounterType: 'explore',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ['tradition_novelty', 'loyalty_ambition'],
    steps: [
      {
        id: 'festival_spheres.participate',
        name: 'Join the Rites',
        reach: 'veil',
        difficulty: MODERATE_DIFFICULTY_BASE - 5,
        duration: 1,
        narrative: 'Pilgrims have come from many lands, and each land does the rites differently. Yesterday a pilgrim did the wrong rite and was led out of the square.\n\n{actor} must take part in the rites without giving offence.',
        successAtCostAfterimage: '{actor} gets through the rites, but kneels on stone for hours to do it. {actor}\'s knees are bruised and stiff.',
        criticalSuccessAfterimage: 'A priest sees {actor} do the old rite well and asks {actor} to stand near the altar for the offering.',
        criticalFailureAfterimage: '{actor} does the wrong rite in front of a priest. The priest warns {actor} that one more mistake will see {them} led out.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['lore', 'social'] },
        onSuccess: {
          narrative: '{actor} copies the woman in front all evening. The priests take {actor} for one of the faithful.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} kneels when the others stand. No one speaks of it, but the people nearby now distrust {actor}.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'festival_spheres.commune',
        name: 'The Communal Offering',
        reach: 'heart',
        difficulty: MODERATE_DIFFICULTY_BASE + MODERATE_DIFFICULTY_STEP - 5,
        duration: 2,
        narrative: 'The last rite is the offering. Each pilgrim must give up one of their own belongings. The crowd judges each pilgrim by how quickly they choose and how much they give.\n\n{actor} must choose what to give.',
        successAtCostAfterimage: '{actor} gives a good gift, but it is the warm cloak {actor} needs for the road.',
        criticalSuccessAfterimage: 'The priest holds up {actor}\'s gift and blesses it in front of the crowd. The pilgrims nearby bow to {actor} as the rite ends.',
        criticalFailureAfterimage: '{actor} takes so long to choose that the crowd starts to laugh. The priest takes the gift without a word, and the crowd now thinks {actor} stingy.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['presence', 'social'] },
        onSuccess: {
          narrative: '{actor} chooses quickly and gives more than the rite asks. The priest praises the gift above the others.',
          reputationDelta: 0.12,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { bestowed_power: 0.5, condition: 0.5 },
            tagFilters: ['#heart'],
          },
        },
        onFailure: {
          narrative: '{actor} gives the cheapest item {actor} carries. The priest thanks {actor} and sets it at the back of the table.',
          reputationDelta: -0.02,
          rewardPool: {
            categoryWeights: { bestowed_power: 0.5, condition: 0.5 },
            tagFilters: ['#heart'],
          },
        },
      },
    ],
  },

  {
    id: 'encounter.plague_outbreak',
    stakes: {
      goal: 'contain the plague before the quarantine breaks',
      risk: 'see the quarantine break and the plague spread',
      won: 'contained the plague without turning cruel',
      lost: 'lost the east gate, and the plague got out',
      lostBadly: 'barred the wrong doors, and the town remembers who chose',
    },
    name: 'Plague Outbreak',
    locationTypes: ['hamlet', 'town', 'city'],
    reachPrimary: 'eye',
    reachSecondary: 'heart',
    encounterType: 'assist',
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    motivations: ['mercy_ruthlessness', 'revelation_discretion'],
    steps: [
      {
        id: 'plague_outbreak.diagnose',
        name: 'Diagnose the Sickness',
        reach: 'eye',
        difficulty: HARD_DIFFICULTY_BASE,
        duration: 2,
        narrative: 'The sick fill the streets. {actor} must determine what the illness actually is before panic does more damage than the disease.',
        onSuccess: {
          narrative: '{actor} identifies the sickness and how it travels — well water, not breath. Containment becomes possible.',
          reputationDelta: 0.06,
        },
        onFailure: {
          narrative: '{actor} cannot determine the cause. Treatment is guesswork and the disease spreads.',
          reputationDelta: -0.05,
        },
      },
      {
        id: 'plague_outbreak.contain',
        name: 'Contain the Spread',
        reach: 'heart',
        difficulty: HARD_DIFFICULTY_BASE + HARD_DIFFICULTY_STEP,
        duration: 3,
        narrative: 'Containment means separating families, closing markets, enforcing a quarantine against a people already broken by fear.',
        criticalSuccessAfterimage: 'The outbreak does not merely fade — it breaks against {actor} and turns. Households that had shut their doors open them again to nurse their neighbors. The settlement will remember the sickness as the season it learned to hold together.',
        criticalFailureAfterimage: 'The quarantine breaks in the worst place, and {actor} keeps the memory of which door {they} chose to bar and which {they} left open. The settlement survives. It does not forgive, and it does not forget who decided.',
        onSuccess: {
          narrative: '{actor} holds the line without turning cruel about it. The outbreak peaks and begins to fade.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { condition: 0.4, bestowed_power: 0.4, possession: 0.2 },
            tagFilters: ['#healing'],
          },
        },
        onFailure: {
          narrative: 'The quarantine breaks at the east gate. The disease escapes containment and the settlement darkens.',
          reputationDelta: -0.10,
          rewardPool: {
            categoryWeights: { condition: 0.4, bestowed_power: 0.4, possession: 0.2 },
            tagFilters: ['#healing'],
          },
        },
      },
    ],
    foreshadowing: {
      fallback: '{name.first} has heard of the {encounter.heading} spreading through these lands. {pronoun.subject_capitalized} move{s} to help, though {pronoun.subject} cannot say what, exactly, awaits.',
      variants: [
        {
          id: 'plague_outbreak.unknown',
          when: { intelligenceTier: 'unknown' },
          template: '{name.first} has caught word of sickness spreading through the settlements. {pronoun.subject_capitalized} move{s} toward the outbreak, uncertain what {pronoun.subject} will find — or what {pronoun.subject} can do.',
        },
        {
          id: 'plague_outbreak.rumor',
          when: { intelligenceTier: 'rumor' },
          template: 'Rumor paints the {encounter.heading} in the worst colors it has — shuttered doors, empty markets, quarantine fires burning through the night. {name.first} does not yet know the truth of it.',
        },
        {
          id: 'plague_outbreak.briefed',
          when: { intelligenceTier: 'briefed' },
          template: 'Word has reached {name.first} through the healer guilds in {encounter_location} — symptoms catalogued, the likely vector named. {pronoun.subject_capitalized} know{s} what needs doing. The question is how much time remains to do it.',
        },
        {
          id: 'plague_outbreak.expert',
          when: { intelligenceTier: 'expert' },
          template: '{name.first} has encountered this before. The disease has a pattern and it follows it. {pronoun.subject_capitalized} arrive{s} with grim clarity, already planning the quarantine, already mourning what it will cost.',
        },
        {
          id: 'plague_outbreak.threat',
          when: { topMotive: 'threat' },
          template: 'The outbreak has reached a settlement {name.first} cannot allow to fall. {pronoun.subject_capitalized} move{s} fast, calculating not mercy but necessity, each hour already counted in lives.',
        },
        {
          id: 'plague_outbreak.healer_curiosity',
          when: { topMotive: 'awareness', dominantReach: 'eye' },
          template: 'The disease fascinates {name.first} as disasters do — not with pleasure, but with the need to understand. {pronoun.subject_capitalized} want{s} to trace the vector, read the pattern, before trying to stop it.',
        },
      ],
    },
  },

  // ── Fort/Castle Types ─────────────────────────────────────────────

  {
    id: 'encounter.siege_defense_planning',
    stakes: {
      goal: 'ready the walls before the enemy arrives',
      risk: 'face the siege with a spent, undermanned garrison',
      won: 'readied the walls and a rested garrison',
      lost: 'left the repairs unfinished and the garrison spent',
    },
    name: 'Siege Defense Planning',
    locationTypes: ['fort', 'castle'],
    reachPrimary: 'iron',
    reachSecondary: 'star',
    encounterType: 'build',
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    motivations: ['mercy_ruthlessness', 'preservation_transformation'],
    steps: [
      {
        id: 'siege_defense.assess',
        name: 'Assess the Fortifications',
        reach: 'eye',
        difficulty: HARD_DIFFICULTY_BASE,
        duration: 2,
        // THR-1101: `{adj}` tokens removed from otherwise-authored prose (build-family batch).
        // These nine templates were the family's second failure shape — a word-pool token
        // wedged into a finished sentence, which is where the ungrammatical readings came
        // from ("stand another generation at {adj} least"). Surgical, not rewritten.
        narrative: 'The enemy is days away. {actor} walks the walls and towers, cataloguing every weakness with an honesty nobody will thank {them} for.',
        onSuccess: {
          narrative: '{actor} produces a clear assessment. The garrison knows exactly where to spend its last reserves.',
          reputationDelta: 0.06,
        },
        onFailure: {
          narrative: '{actor} overestimates the walls\' strength. The flaws stay hidden until the worst moment to find them.',
          reputationDelta: -0.05,
        },
      },
      {
        id: 'siege_defense.fortify',
        name: 'Reinforce and Rally',
        reach: 'iron',
        difficulty: HARD_DIFFICULTY_BASE + HARD_DIFFICULTY_STEP,
        duration: 3,
        narrative: 'Stone and mortar fly. {actor} drives the garrison through exhausting repairs while keeping their spirits from breaking.',
        onSuccess: {
          narrative: 'The walls hold. When the enemy arrives, they find a garrison rested and ready.',
          reputationDelta: 0.14,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The repairs are unfinished and the garrison is spent. The fort will face the siege undermanned.',
          reputationDelta: -0.08,
        },
      },
    ],
  },

  {
    id: 'encounter.prisoner_interrogation',
    stakes: {
      goal: 'break the prisoner\'s story',
      risk: 'leave with sore knuckles and nothing new',
      won: 'broke the prisoner\'s story open',
      lost: 'left with sore knuckles and a name already known',
    },
    name: 'Prisoner Interrogation',
    locationTypes: ['fort', 'castle'],
    reachPrimary: 'shadow',
    reachSecondary: 'heart',
    encounterType: 'acquire',
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    motivations: ['honesty_cunning', 'mercy_ruthlessness'],
    steps: [
      {
        id: 'prisoner_interrogation.approach',
        name: 'Choose Your Approach',
        reach: 'eye',
        difficulty: HARD_DIFFICULTY_BASE,
        duration: 1,
        narrative: 'The prisoner sits across the table — frightened, defiant, calculating. {actor} must read which before a word is spoken.',
        onSuccess: {
          narrative: '{actor} reads the prisoner accurately and picks the approach that fits.',
          reputationDelta: 0.04,
        },
        onFailure: {
          narrative: '{actor} misreads the prisoner\'s mask. The opening exchange gives away more than it takes.',
          reputationDelta: -0.04,
        },
      },
      {
        id: 'prisoner_interrogation.extract',
        name: 'Extract the Truth',
        reach: 'shadow',
        difficulty: HARD_DIFFICULTY_BASE + HARD_DIFFICULTY_STEP,
        duration: 2,
        narrative: 'The prisoner is holding one fact worth the whole afternoon. {actor} has to trick it out of him with a bluff he believes.',
        onSuccess: {
          narrative: '{actor} leans in and says the partner talked an hour ago. It is a lie. The prisoner believes it, curses the partner by name, and gives up the fact to save his own neck.',
          reputationDelta: 0.12,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The prisoner sees through the bluff and holds his secrets tight. {actor} leaves with sore knuckles and an afternoon spent for a name that was already known.',
          reputationDelta: -0.07,
        },
      },
    ],
  },

  {
    id: 'encounter.fortification_engineering',
    stakes: {
      goal: 'raise the castle\'s new wing on hard ground',
      risk: 'find a flaw on the last day and redo the work',
      won: 'raised the castle\'s new wing square and true',
      lost: 'found a flaw on the last day and had to redo the work',
    },
    name: 'Fortification Engineering',
    locationTypes: ['fort', 'castle'],
    reachPrimary: 'stone',
    reachSecondary: 'iron',
    encounterType: 'build',
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    motivations: ['preservation_transformation', 'sacrifice_survival'],
    steps: [
      {
        id: 'fortification_engineering.design',
        name: 'Survey and Design',
        reach: 'stone',
        difficulty: HARD_DIFFICULTY_BASE,
        duration: 2,
        narrative: 'The castle needs its expansion, and the terrain will not have it. {actor} must find a design that works with the land rather than against it.',
        onSuccess: {
          narrative: '{actor} finds the elegant solution — the expansion carries straight out of the existing structure as though it had always been planned.',
          reputationDelta: 0.07,
        },
        onFailure: {
          narrative: 'The terrain defeats {actor}\'s first three designs. The fourth is a compromise, and nobody in the yard pretends otherwise.',
          reputationDelta: -0.04,
        },
      },
      {
        id: 'fortification_engineering.build',
        name: 'Oversee Construction',
        reach: 'iron',
        difficulty: HARD_DIFFICULTY_BASE + HARD_DIFFICULTY_STEP,
        duration: 4,
        narrative: 'Weeks of hard labor under {actor}\'s direction. Stone, mortar, timber — and the endless work of keeping the workforce motivated and unhurt.',
        onSuccess: {
          narrative: 'The expansion stands square and true. The castle is stronger than it has ever been.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'A structural flaw shows itself on the final day. The work has to be partly redone, and the cost is taken out of somebody.',
          reputationDelta: -0.08,
        },
      },
    ],
  },

  // ── Ruins Types (Pale Cairn / Grey Meadowguard content deserts) ───

  {
    id: 'encounter.delve_into_depths',
    stakes: {
      goal: 'bring a prize up from the ruin\'s lowest floor',
      risk: 'climb out with empty hands',
      won: 'brought a sealed case up from the ruin\'s lowest floor',
      lost: 'climbed out with empty hands and the route in mind',
    },
    name: 'Delve into the Depths',
    // THR-1488 — the first raw entry in this file to carry a content tag, and the
    // mechanism's own argument: this *is* a delve, but `encounterFamily: 'encounter.delve'`
    // could never find it, because the family was an id prefix (`encounter.delve.`) and
    // this id spells the word with an underscore. Carrying `#delve` joins it to the
    // family by what it is rather than by how its id happens to be punctuated — which
    // widens the family from three members to four, on purpose.
    tags: ['#delve'],
    locationTypes: ['ruins', 'ruined_city', 'ruined_tower', 'ruined_village'],
    reachPrimary: 'eye',
    reachSecondary: 'iron',
    encounterType: 'explore',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ['courage_prudence', 'revelation_discretion'],
    steps: [
      {
        id: 'delve_depths.descend',
        name: 'Find the Way Down',
        reach: 'eye',
        difficulty: MODERATE_DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the mad-lib shape (explore-family batch, survey slice).
        narrative: 'The upper floors were stripped a generation ago; the scavengers left the marks of their own tools on the doorframes. {actor} looks instead for a floor that has fallen through, which is how the lower levels are usually found.',
        onSuccess: {
          narrative: '{actor} finds a stair under a fallen ceiling and spends the afternoon moving rubble one block at a time. The gap it opens is narrow enough to argue about, and wide enough.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'Every stair {actor} finds ends in packed fill. It was poured deliberately, and poured from below — this place was shut by the people who lived in it.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'delve_depths.navigate',
        name: 'Navigate the Ruin',
        reach: 'eye',
        difficulty: MODERATE_DIFFICULTY_BASE + MODERATE_DIFFICULTY_STEP,
        duration: 2,
        narrative: 'The lower levels have been shut long enough that the first lamp burns badly. {actor} moves along the walls, where the floor is still carried by the joists.',
        onSuccess: {
          narrative: '{actor} works out the building\'s plan from three rooms and stops guessing after that. Storerooms below kitchens, kitchens below halls. The map fills in ahead of {their} feet.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'A floor lets go under {actor} and takes a room\'s worth of ceiling down with it. The dust clears on the wrong side of the drop. The lamp is still lit, which is more luck than {actor} will admit to later.',
          reputationDelta: -0.05,
        },
      },
      {
        id: 'delve_depths.retrieve',
        name: 'Retrieve the Prize',
        reach: 'iron',
        difficulty: MODERATE_DIFFICULTY_BASE + MODERATE_DIFFICULTY_STEP * 2,
        duration: 2,
        narrative: 'The lowest floor is dry, which is the first surprise, and occupied, which is the second. {actor} came for one item and has a decision to make about how long to stay.',
        onSuccess: {
          narrative: '{actor} comes up into daylight carrying a sealed case and a lungful of dust that will take a week to clear. The ruin gave up one floor of the several it has.',
          reputationDelta: 0.14,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.4, bestowed_power: 0.4, condition: 0.2 },
            tagFilters: ['#ancient'],
          },
        },
        onFailure: {
          narrative: '{actor} goes back up with empty hands and an accurate memory of the route. The bottom floor is still down there, and now {actor} knows exactly how far.',
          reputationDelta: -0.07,
          rewardPool: {
            categoryWeights: { possession: 0.4, bestowed_power: 0.4, condition: 0.2 },
            tagFilters: ['#ancient'],
          },
        },
      },
    ],
  },

  {
    id: 'encounter.decipher_ancient_inscriptions',
    stakes: {
      goal: 'read the ancient inscription to its end',
      risk: 'get four clauses of nine and miss who and why',
      won: 'read the inscription and the names of the builders',
      lost: 'got four clauses of nine and missed who and why',
    },
    name: 'Decipher Ancient Inscriptions',
    locationTypes: ['ruins', 'ruined_city'],
    reachPrimary: 'eye',
    reachSecondary: 'veil',
    encounterType: 'explore',
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    motivations: ['revelation_discretion', 'tradition_novelty'],
    steps: [
      {
        id: 'decipher_inscriptions.locate',
        name: 'Locate the Text',
        reach: 'eye',
        difficulty: HARD_DIFFICULTY_BASE,
        duration: 1,
        // THR-1101 (batch 13, scholarship slice).
        narrative: 'The carving covers walls, floors and lintels, and most of it was cut by masons who could not read it either. One surface is the text. The rest is border.',
        onSuccess: {
          narrative: '{actor} finds it by the spacing — the one panel where the carver left room for the words to be wrong. Under the grime the letters are sharp enough to argue with.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} spends two days on a lintel and comes away with a clean, confident reading of a decorative border. It says the same four words forty-one times.',
          reputationDelta: -0.04,
        },
      },
      {
        id: 'decipher_inscriptions.translate',
        name: 'Work the Translation',
        reach: 'veil',
        difficulty: HARD_DIFFICULTY_BASE + HARD_DIFFICULTY_STEP,
        duration: 3,
        narrative: 'The grammar has a case for things done to you by the dead. No living tongue has needed one, so every rendering {actor} writes is a little bit of a lie.',
        onSuccess: {
          narrative: '{actor} breaks it on the numerals. The inscription names the people who raised this place, and the year they walked away from it — a century before any record says they existed.',
          reputationDelta: 0.16,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { bestowed_power: 0.6, possession: 0.4 },
            tagFilters: ['#ancient', '#knowledge'],
          },
        },
        onFailure: {
          narrative: '{actor} gets four clauses out of nine. They are the four describing what was done — the subject and the reason both sit in the five that will not come.',
          reputationDelta: -0.06,
          rewardPool: {
            categoryWeights: { bestowed_power: 0.6, possession: 0.4 },
            tagFilters: ['#ancient', '#knowledge'],
          },
        },
      },
    ],
  },

  {
    id: 'encounter.restless_spirits',
    stakes: {
      goal: 'quiet the spirits clinging to the ruin',
      risk: 'drive the spirits deeper into the ruin',
      won: 'quieted the spirits, and the ruin is no longer haunted',
      lost: 'saw the spirits turn away into the ruin',
    },
    name: 'Restless Spirits',
    locationTypes: ['ruins', 'ruined_tower', 'ruined_village'],
    reachPrimary: 'veil',
    reachSecondary: 'heart',
    encounterType: 'assist',
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    motivations: ['mercy_ruthlessness', 'tradition_novelty'],
    steps: [
      {
        id: 'restless_spirits.commune',
        name: 'Make Contact',
        reach: 'veil',
        difficulty: HARD_DIFFICULTY_BASE,
        duration: 1,
        narrative: 'The spirits cling to the ruin\'s bones — neither gone nor present, howling at what they cannot release. {actor} must reach them across the veil.',
        onSuccess: {
          narrative: '{actor} opens the channel and makes contact. The spirits are old, confused, but aware.',
          reputationDelta: 0.06,
        },
        onFailure: {
          narrative: 'The spirits recoil at {actor}\'s approach. Contact is not made — only felt, like a wound under cold water.',
          reputationDelta: -0.04,
        },
      },
      {
        id: 'restless_spirits.resolve',
        name: 'Offer Resolution',
        reach: 'heart',
        difficulty: HARD_DIFFICULTY_BASE + HARD_DIFFICULTY_STEP,
        duration: 2,
        narrative: '{actor} must understand what holds the spirits here and offer them a reason to let go — not through force, but through compassion.',
        onSuccess: {
          narrative: 'One by one, the presences still. The ruin is quieter. Not empty — but no longer haunted.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { bestowed_power: 0.6, condition: 0.4 },
            tagFilters: ['#ancient'],
          },
        },
        onFailure: {
          narrative: 'The spirits cannot be reached. They turn from {actor}\'s offering and retreat deeper into the ruin.',
          reputationDelta: -0.07,
          rewardPool: {
            categoryWeights: { bestowed_power: 0.6, condition: 0.4 },
            tagFilters: ['#ancient'],
          },
        },
      },
    ],
  },

  {
    id: 'encounter.salvage_operation',
    stakes: {
      goal: 'haul a good load out of the ruin',
      risk: 'be driven back by a collapse with nothing but rubble',
      won: 'hauled a good load out of the ruin',
      lost: 'was driven back by a collapse with two good beams',
    },
    // THR-1952 S2 — the Means half of this row of the money-encounter outcome table (THR-1872).
    outcomeEffects: {
      critical_success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP }],
      success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP }],
    },
    name: 'Salvage Operation',
    locationTypes: ['ruins', 'ruined_city', 'ruined_village'],
    reachPrimary: 'stone',
    reachSecondary: 'gold',
    encounterType: 'acquire',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ['preservation_transformation', 'asceticism_extravagance'],
    steps: [
      {
        id: 'salvage_operation.survey',
        name: 'Survey the Pickings',
        reach: 'eye',
        difficulty: MODERATE_DIFFICULTY_BASE - 5,
        duration: 1,
        narrative: 'The ruin offers plenty — and hazard in the same measure. {actor} must assess what can be safely removed and what must be left to gravity.',
        onSuccess: {
          narrative: '{actor} identifies the high-value salvage that can come out without bringing the rest down after it.',
          reputationDelta: 0.04,
        },
        onFailure: {
          narrative: '{actor} misjudges which walls are still carrying load. The best pickings sit behind the ones that are.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'salvage_operation.extract',
        name: 'Extract the Goods',
        reach: 'stone',
        difficulty: MODERATE_DIFFICULTY_BASE + MODERATE_DIFFICULTY_STEP - 5,
        duration: 2,
        narrative: 'Beams, stonework, ironwork, timber — {actor} takes each piece in the reverse of the order it was set, while the ruin groans overhead.',
        onSuccess: {
          narrative: '{actor} carries out a considerable load. A profitable day\'s work from the bones of the old world.',
          reputationDelta: 0.10,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.8, condition: 0.2 },
            tagFilters: ['#ancient'],
          },
        },
        onFailure: {
          narrative: 'A partial collapse in the north corner forces {actor} back. What comes out is a cart-load of rubble with two good beams in it.',
          reputationDelta: -0.05,
          rewardPool: {
            categoryWeights: { possession: 0.8, condition: 0.2 },
            tagFilters: ['#ancient'],
          },
        },
      },
    ],
  },

  {
    id: 'encounter.seal_the_breach',
    stakes: {
      goal: 'seal the breach before it reaches the foundations',
      risk: 'see the ruin fold in around an open breach',
      won: 'sealed the breach in the ruin',
      lost: 'ran as the seal cracked and the floor gave way',
    },
    name: 'Seal the Breach',
    locationTypes: ['ruins', 'ruined_city'],
    reachPrimary: 'veil',
    reachSecondary: 'iron',
    encounterType: 'build',
    threatRating: 'deadly',
    intrinsicTier: 'story_beat',
    motivations: ['courage_prudence', 'sacrifice_survival'],
    steps: [
      {
        id: 'seal_breach.locate',
        name: 'Find the Source',
        reach: 'eye',
        difficulty: DEADLY_DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the `{adj}`/`{verb}` mad-lib shape (story_beat tier).
        narrative: 'A pressure comes up out of the ruin\'s lower levels, steady as a draught. It is not weather and it is not spirit-work. {actor} has to find where it enters before it reaches the foundations.',
        onSuccess: {
          narrative: '{actor} tracks it down three levels to a seam in the floor that has no business being a seam. The pressure is strongest at arm\'s length above it.',
          reputationDelta: 0.06,
        },
        onFailure: {
          narrative: 'The pressure reads identical on every level, which means {actor} has spent two days measuring an effect and not a source. The upper rooms have started to feel it too.',
          reputationDelta: -0.05,
        },
      },
      {
        id: 'seal_breach.prepare',
        name: 'Prepare the Sealing',
        reach: 'veil',
        difficulty: DEADLY_DIFFICULTY_BASE + DEADLY_DIFFICULTY_STEP,
        duration: 2,
        narrative: 'The sealing rite has to be right the first time. A botched seal does not fail closed — it fails open, and it takes whoever was holding it. {actor} lays the anchors out and checks them twice while there is still light.',
        onSuccess: {
          narrative: 'The rite holds under load. The breach pushes back hard enough to crack an anchor stone, and {actor} keeps the shape of it anyway.',
          reputationDelta: 0.10,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'An anchor slips at the third recitation and the rite comes apart in {actor}\'s hands. The recoil throws {them} clear with scorched palms and ringing ears. The breach is wider than it was, and now it has been touched.',
          reputationDelta: -0.08,
        },
      },
      {
        id: 'seal_breach.close',
        name: 'Seal It Shut',
        reach: 'iron',
        difficulty: DEADLY_DIFFICULTY_BASE + DEADLY_DIFFICULTY_STEP * 2,
        duration: 3,
        narrative: 'The last of it is will and not craft. {actor} has to drive the seal home against a pressure that has spent three days learning what frightens {them}.',
        onSuccess: {
          narrative: 'The breach shuts with a sound like the world letting out a breath it had been holding. {actor} stays kneeling in the quiet for longer than is dignified.',
          reputationDelta: 0.20,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The seal cracks under the last push and {actor} runs. Behind {them} the floor gives, and the ruin folds inward around a gap a person could now walk through upright.',
          reputationDelta: -0.12,
        },
      },
    ],
  },

  // ── Wilderness/Camp/Mining ─────────────────────────────────────────

  {
    id: 'encounter.beast_hunt',
    stakes: {
      goal: 'track down and kill the camp-raiding beast',
      risk: 'lose the beast and take a torn arm',
      won: 'killed the beast in the clearing',
      lost: 'lost the beast to the trees, with a torn arm',
    },
    name: 'Beast Hunt',
    locationTypes: ['wilderness', 'camp'],
    reachPrimary: 'iron',
    reachSecondary: 'eye',
    encounterType: 'acquire',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ['mercy_ruthlessness', 'courage_prudence'],
    steps: [
      {
        id: 'beast_hunt.track',
        name: 'Track the Beast',
        reach: 'eye',
        difficulty: MODERATE_DIFFICULTY_BASE,
        duration: 1,
        narrative: 'The creature has been raiding the outlying camps for weeks, and always on the nights with no moon. {actor} must find its trail before the next dark.',
        onSuccess: {
          narrative: '{actor} reads the signs correctly — a bent branch, a print in soft earth, a scrape of hair at chest height. The trail is clear.',
          reputationDelta: 0.04,
        },
        onFailure: {
          narrative: 'The creature crosses water twice and the trail ends in gravel. {actor} circles back empty and starts again from the last camp it hit.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'beast_hunt.confront',
        name: 'The Confrontation',
        reach: 'iron',
        difficulty: MODERATE_DIFFICULTY_BASE + MODERATE_DIFFICULTY_STEP,
        duration: 2,
        narrative: 'The beast is larger than the rumours had it. {actor} faces it alone in a clearing with a single opening, and the beast is standing in it.',
        onSuccess: {
          narrative: '{actor} ends the hunt in the opening, where the beast has to come straight on. The camps will sleep tonight.',
          reputationDelta: 0.12,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.5, condition: 0.5 },
            tagFilters: ['#combat'],
          },
        },
        onFailure: {
          narrative: 'The beast breaks past into the trees and is gone in four strides. {actor} retreats with a torn arm and a hunt that is now personal on both sides.',
          reputationDelta: -0.06,
          rewardPool: {
            categoryWeights: { possession: 0.5, condition: 0.5 },
            tagFilters: ['#combat'],
          },
        },
      },
    ],
  },

  {
    id: 'encounter.prospecting_expedition',
    stakes: {
      goal: 'find ore and sink a shaft into it',
      risk: 'spend a season and their coin on three dry shafts',
      won: 'struck ore at eleven feet in the second shaft',
      lost: 'spent a season and their coin on three dry shafts',
    },
    // THR-1952 S2 — the Means half of this row of the money-encounter outcome table (THR-1872).
    // THR-2048 — success stakes the claim (the place-holding row).
    outcomeEffects: {
      critical_success: [HOLD_CLAIM],
      success: [HOLD_CLAIM],
      success_at_cost: [HOLD_CLAIM, { kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP }],
      failure: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP }],
      critical_failure: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP }],
    },
    name: 'Prospecting Expedition',
    locationTypes: ['wilderness', 'mining'],
    reachPrimary: 'eye',
    reachSecondary: 'stone',
    encounterType: 'explore',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ['revelation_discretion', 'asceticism_extravagance'],
    steps: [
      {
        id: 'prospecting.survey',
        name: 'Survey the Ground',
        reach: 'eye',
        difficulty: MODERATE_DIFFICULTY_BASE,
        duration: 2,
        // THR-1101: authored out of the mad-lib shape (explore-family batch, survey slice).
        narrative: 'Ore leaves signs on the surface for anyone holding the list: stained water, a slope where one plant will not grow, a ridge of rock running against the grain of the rest. {actor} walks the ground for nine days with that list in mind.',
        onSuccess: {
          narrative: 'Three of the signs turn up inside a half-mile of each other, which is more than coincidence usually pays for. {actor} drives a stake and writes down the bearing from two hills.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'The signs turn up one at a time, miles apart, each with an innocent explanation. {actor} comes back with a notebook full of maybes and boots worth less than at the start.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'prospecting.verify',
        name: 'Verify the Vein',
        reach: 'stone',
        difficulty: MODERATE_DIFFICULTY_BASE + MODERATE_DIFFICULTY_STEP,
        duration: 2,
        narrative: '{actor} sinks test shafts at the three best marks. Each shaft costs a week and tells the truth exactly once, at the bottom.',
        onSuccess: {
          narrative: 'The second shaft strikes ore at eleven feet and keeps finding it for another six. {actor} has a mine here, given ground held long enough to dig it.',
          reputationDelta: 0.12,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.7, bestowed_power: 0.3 },
            tagFilters: ['#stone'],
          },
        },
        onFailure: {
          narrative: 'All three shafts bottom out in dry rock. The expedition cost a season and four hired backs, and produced an accurate map of where the ore is not.',
          reputationDelta: -0.06,
          rewardPool: {
            categoryWeights: { possession: 0.7, bestowed_power: 0.3 },
            tagFilters: ['#stone'],
          },
        },
      },
    ],
  },

  {
    id: 'encounter.hermits_wisdom',
    stakes: {
      goal: 'find the hermit and pass the silent test',
      risk: 'get weather talk and be sent home',
      won: 'found the hermit and passed the silent test',
      lost: 'got weather talk and an early end to the test',
    },
    name: "Hermit's Wisdom",
    locationTypes: ['wilderness'],
    reachPrimary: 'heart',
    reachSecondary: 'eye',
    encounterType: 'explore',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ['loyalty_ambition', 'revelation_discretion'],
    steps: [
      {
        id: 'hermits_wisdom.find',
        name: 'Find the Hermit',
        reach: 'eye',
        difficulty: MODERATE_DIFFICULTY_BASE - 5,
        duration: 1,
        // THR-1101 (batch 13, scholarship slice).
        narrative: 'The hermit has been out here long enough to be good at it. Nobody keeps a camp this quiet by accident, and that is the first true thing anyone learns about the hermit.',
        onSuccess: {
          narrative: '{actor} follows the wrong signs for a day, then the right ones: a cold fire ring, a grave someone still weeds. The hermit is sitting where the smoke would not show.',
          reputationDelta: 0.04,
        },
        onFailure: {
          narrative: '{actor} walks four days of good country and finds only what the weather put there. The hermit may well have watched {them} go.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'hermits_wisdom.earn_trust',
        name: 'Earn the Teaching',
        reach: 'heart',
        difficulty: MODERATE_DIFFICULTY_BASE + MODERATE_DIFFICULTY_STEP - 5,
        duration: 2,
        narrative: 'The hermit puts water on and asks nothing at all. The silence is the examination, and it runs as long as {actor} lets it run.',
        onSuccess: {
          narrative: '{actor} gives the true reason instead of the presentable one, and the night goes long. What {actor} carries back out is a question, not an answer, and it will not put itself down.',
          reputationDelta: 0.12,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { bestowed_power: 0.7, condition: 0.3 },
            tagFilters: ['#knowledge'],
          },
        },
        onFailure: {
          narrative: 'The hermit talks about the weather until the fire burns down, kindly and at length. Walking back, {actor} works out that the examination ended early.',
          reputationDelta: -0.03,
          rewardPool: {
            categoryWeights: { bestowed_power: 0.7, condition: 0.3 },
            tagFilters: ['#knowledge'],
          },
        },
      },
    ],
  },

  {
    id: 'encounter.bandit_ambush',
    stakes: {
      goal: 'break the bandit ambush on the narrow track',
      risk: 'lose the pack, the coin in it and a good deal of blood',
      won: 'broke the ambush from the bandits\' own rocks',
      lost: 'fled down the streambed without the pack or the coin in it',
    },
    // THR-1952 S2 — the Means half of this row of the money-encounter outcome table (THR-1872).
    outcomeEffects: {
      failure: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP }],
      critical_failure: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP }],
    },
    name: 'Bandit Ambush',
    locationTypes: ['wilderness', 'camp'],
    reachPrimary: 'iron',
    reachSecondary: 'shadow',
    encounterType: 'duel',
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    motivations: ['courage_prudence', 'mercy_ruthlessness'],
    steps: [
      {
        id: 'bandit_ambush.react',
        name: 'Immediate Response',
        reach: 'iron',
        difficulty: HARD_DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the `{adj}`/`{verb}` mad-lib shape (duel-family batch).
        narrative: 'The ambush was set by someone who knew the road — rocks above, trees on both sides, and the track narrowing exactly where it should not.',
        onSuccess: {
          narrative: '{actor} is moving before the first arrow lands, out of the channel and into the rocks. The plan was a good one and it lasted four seconds.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} stops to look, which is the half-second the whole ambush was built around. They close from three sides.',
          reputationDelta: -0.05,
        },
      },
      {
        id: 'bandit_ambush.turn_tables',
        name: 'Turn the Tables',
        reach: 'shadow',
        difficulty: HARD_DIFFICULTY_BASE + HARD_DIFFICULTY_STEP,
        duration: 2,
        narrative: 'Outnumbered, but the terrain does not care who set it. {actor} works uphill through the rocks the bandits left unwatched, because nobody comes that way.',
        onSuccess: {
          narrative: '{actor} comes down on them from their own high ground. Two run, one is not given the chance, and the road is quiet inside a minute.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.5, condition: 0.5 },
            tagFilters: ['#combat'],
          },
        },
        onFailure: {
          narrative: 'The bandits hold the rocks and the road both. {actor} gets clear down the streambed, lighter by a pack and a good deal of blood.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { possession: 0.5, condition: 0.5 },
            tagFilters: ['#combat'],
          },
        },
      },
    ],
  },

  {
    id: 'encounter.mineral_vein_discovery',
    // THR-1953 (S3): the world half of the outcome research row (THR-1872).
    outcomeEffects: {
      critical_success: [{ kind: 'economy_shift', quantity: 'stock', amount: W_STOCK.step, good: 'deposit' }],
      success: [{ kind: 'economy_shift', quantity: 'stock', amount: W_STOCK.step, good: 'deposit' }],
    },
    stakes: {
      goal: 'follow the seam and measure what it is worth',
      risk: 'find the vein a third of what was promised',
      won: 'mapped the richest seam in forty years',
      lost: 'found the vein a third of what was promised',
    },
    name: 'Mineral Vein Discovery',
    locationTypes: ['mining'],
    reachPrimary: 'stone',
    reachSecondary: 'gold',
    encounterType: 'explore',
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    motivations: ['preservation_transformation', 'asceticism_extravagance'],
    steps: [
      {
        id: 'mineral_vein.survey',
        name: 'Follow the Formation',
        reach: 'stone',
        difficulty: HARD_DIFFICULTY_BASE,
        duration: 2,
        // THR-1101: authored out of the mad-lib shape (explore-family batch, survey slice).
        narrative: 'The seam runs into the mountain at an angle that says it goes a long distance. Following it is straightforward. Deciding where to stop is the part that costs money.',
        onSuccess: {
          narrative: '{actor} reads the fracture pattern right and keeps going past where a careful person would have turned around. At two hundred feet the seam widens instead of pinching.',
          reputationDelta: 0.07,
        },
        onFailure: {
          narrative: 'At ninety feet the seam thins to a finger\'s width and then to a stain. {actor} has spent three weeks proving that the mountain is mostly mountain.',
          reputationDelta: -0.05,
        },
      },
      {
        id: 'mineral_vein.assess',
        name: 'Assess the Vein',
        reach: 'gold',
        difficulty: HARD_DIFFICULTY_BASE + HARD_DIFFICULTY_STEP,
        duration: 3,
        narrative: 'The vein is real. Now it has to be sold. {actor} files the claim at the assay office, pays the fee, and puts the first cartload in front of the ore buyers to set a price.',
        onSuccess: {
          narrative: '{actor} plays the three buyers against each other and gets a price per load no one has paid for this mountain\'s ore in forty years. The claim pays for itself inside a season.',
          reputationDelta: 0.16,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.6, bestowed_power: 0.4 },
            tagFilters: ['#stone'],
          },
        },
        onFailure: {
          narrative: 'The buyers assay the cartload and offer a third of what {actor} asked. The claim is still worth digging. It is not worth what {actor} has already told people it was worth.',
          reputationDelta: -0.06,
          rewardPool: {
            categoryWeights: { possession: 0.6, bestowed_power: 0.4 },
            tagFilters: ['#stone'],
          },
        },
      },
    ],
  },

  // ── Shrine/Temple Types ───────────────────────────────────────────

  {
    id: 'encounter.pilgrimage_trial',
    stakes: {
      goal: 'give up what they would rather keep and reach the shrine',
      risk: 'stand an hour at a shrine that stays shut',
      won: 'gave up what they would rather keep, and was received',
      lost: 'stood an hour at a shrine that stayed shut',
    },
    name: 'Pilgrimage Trial',
    locationTypes: ['shrine', 'temple'],
    reachPrimary: 'veil',
    reachSecondary: 'heart',
    encounterType: 'explore',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ['tradition_novelty', 'courage_prudence'],
    steps: [
      {
        id: 'pilgrimage_trial.journey',
        name: 'The Sacred Path',
        reach: 'heart',
        difficulty: MODERATE_DIFFICULTY_BASE,
        duration: 2,
        // THR-1101 (batch 13, scholarship slice).
        narrative: 'The road is not the hard part. Custom is that a pilgrim gives up what they would rather keep, chooses it alone, and is never asked afterward what it was.',
        onSuccess: {
          narrative: '{actor} gives up the one {they} had been hoping would not count. The road afterwards is the same road and walks differently.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} offers up what was already spent. The road takes it, because the road takes everything, and the walk afterwards is exactly the walk before.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'pilgrimage_trial.arrive',
        name: 'Arrival at the Shrine',
        reach: 'veil',
        difficulty: MODERATE_DIFFICULTY_BASE + MODERATE_DIFFICULTY_STEP,
        duration: 2,
        narrative: 'The last mile is walked without company. The veil is thin at the shrine, and thin things are poor at telling a guard apart from a lie.',
        onSuccess: {
          narrative: 'The shrine does not do anything. {actor} is received all the same, and walks back out carrying a stillness {they} did not bring in.',
          reputationDelta: 0.12,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { bestowed_power: 0.6, condition: 0.4 },
            tagFilters: ['#divine'],
          },
        },
        onFailure: {
          narrative: '{actor} stands in the doorway for an hour. The threshold does for {them} what it does for strangers, which is to stay a doorway, and there is no one to appeal to about it.',
          reputationDelta: -0.05,
          rewardPool: {
            categoryWeights: { bestowed_power: 0.6, condition: 0.4 },
            tagFilters: ['#divine'],
          },
        },
      },
    ],
  },

  {
    id: 'encounter.sacred_text_study',
    stakes: {
      goal: 'get past the custodians to what the doctrine hides',
      risk: 'leave word-perfect and none the wiser',
      won: 'found what the doctrine was locking away',
      lost: 'left word-perfect and none the wiser',
    },
    name: 'Sacred Text Study',
    locationTypes: ['shrine', 'temple'],
    reachPrimary: 'eye',
    reachSecondary: 'veil',
    encounterType: 'explore',
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    motivations: ['revelation_discretion', 'tradition_novelty'],
    steps: [
      {
        id: 'sacred_text.access',
        name: 'Gain Access',
        reach: 'heart',
        difficulty: HARD_DIFFICULTY_BASE,
        duration: 1,
        // THR-1101 (batch 13, scholarship slice).
        narrative: 'The custodians do not refuse outright. They ask what {actor} intends to do with what is written there, and they have been asked that before by people who lied well.',
        onSuccess: {
          narrative: '{actor} answers smaller than expected — one question, honestly bounded. A custodian unlocks the case and then stays in the room.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} answers too well. The senior custodian thanks {them} for the interest and recommends the copies kept for visitors, which are accurate and say little.',
          reputationDelta: -0.04,
        },
      },
      {
        id: 'sacred_text.study',
        name: 'Study the Texts',
        reach: 'eye',
        difficulty: HARD_DIFFICULTY_BASE + HARD_DIFFICULTY_STEP,
        duration: 4,
        narrative: 'Four days in a room with no window, by design. The text is layered, and each layer was written for a reader who had already survived the one above it.',
        onSuccess: {
          narrative: 'On the fourth day the outer doctrine stops being the point and becomes the lock. What it was keeping shut is shorter than {actor} expected, and worse.',
          reputationDelta: 0.14,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { bestowed_power: 0.7, condition: 0.3 },
            tagFilters: ['#knowledge'],
          },
        },
        onFailure: {
          narrative: '{actor} leaves with the doctrine word-perfect and no sense of what it is for. The custodians are pleased. It is what most readers take away.',
          reputationDelta: -0.06,
          rewardPool: {
            categoryWeights: { bestowed_power: 0.7, condition: 0.3 },
            tagFilters: ['#knowledge'],
          },
        },
      },
    ],
  },

  {
    id: 'encounter.mystical_vision_quest',
    stakes: {
      goal: 'bring the answer back from the vision',
      risk: 'lose the answer at the crossing back',
      won: 'brought the answer back from the vision',
      lost: 'lost the answer at the crossing back',
    },
    name: 'Mystical Vision Quest',
    locationTypes: ['shrine', 'temple'],
    reachPrimary: 'veil',
    reachSecondary: 'eye',
    encounterType: 'explore',
    threatRating: 'deadly',
    intrinsicTier: 'story_beat',
    motivations: ['courage_prudence', 'tradition_novelty'],
    steps: [
      {
        id: 'vision_quest.enter',
        name: 'Enter the Vision',
        reach: 'veil',
        difficulty: DEADLY_DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the `{adj}`/`{verb}` mad-lib shape (story_beat tier).
        narrative: 'The potion is bitter and slow. {actor} counts sixty breaths before the room stops behaving like a room. Nobody who has crossed this threshold has come back able to describe it usefully.',
        onSuccess: {
          narrative: '{actor} comes through whole. The self thins on the crossing and holds, which is the part that cannot be taught to anyone.',
          reputationDelta: 0.06,
        },
        onFailure: {
          narrative: 'The crossing tears. {actor} is stuck half through it, awake and unable to make a sound, for what the priests outside measure as a quarter of an hour.',
          reputationDelta: -0.06,
        },
      },
      {
        id: 'vision_quest.navigate',
        name: 'Navigate the Vision',
        reach: 'eye',
        difficulty: DEADLY_DIFFICULTY_BASE + DEADLY_DIFFICULTY_STEP,
        duration: 2,
        narrative: 'The vision is vast and does not reward reason. {actor} came in with a question, and has to keep hold of both the question and the thread back to {their} own body.',
        onSuccess: {
          narrative: '{actor} finds the answer and grips it while the vision rearranges itself around {them} twice.',
          reputationDelta: 0.10,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The thread goes slack. {actor} wanders a beautiful, unreadable country until the priests haul {them} back by the body.',
          reputationDelta: -0.08,
        },
      },
      {
        id: 'vision_quest.return',
        name: 'Return with the Gift',
        reach: 'veil',
        difficulty: DEADLY_DIFFICULTY_BASE + DEADLY_DIFFICULTY_STEP * 2,
        duration: 2,
        narrative: 'Carrying it back is the hard part. The knowledge wants to stay where it was found, and it thins as {actor} nears the threshold.',
        onSuccess: {
          narrative: '{actor} comes back into {their} body still holding it. The priests do not ask what {they} saw — it is legible enough in {their} face.',
          reputationDelta: 0.20,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { bestowed_power: 0.8, condition: 0.2 },
            tagFilters: ['#divine'],
          },
        },
        onFailure: {
          narrative: 'The knowledge dissolves in {actor}\'s hands at the crossing. {They} return{s} with the outline of it and none of the content, and the outline will not leave {them} alone.',
          reputationDelta: -0.10,
          rewardPool: {
            categoryWeights: { bestowed_power: 0.8, condition: 0.2 },
            tagFilters: ['#divine'],
          },
        },
      },
    ],
  },

  // ── Deadly-Tier (diff 80–90) ──────────────────────────────────────

  {
    id: 'encounter.dragons_challenge',
    stakes: {
      goal: 'last the dragon\'s contest to the end',
      risk: 'leave with a truth from the dragon they never wanted said',
      won: 'lasted the dragon\'s contest and earned its word',
      lost: 'lost the dragon\'s contest and was let go',
      lostBadly: 'left with a truth from the dragon they never wanted said',
    },
    name: "Dragon's Challenge",
    locationTypes: ['wilderness', 'ruins'],
    reachPrimary: 'iron',
    reachSecondary: 'veil',
    encounterType: 'duel',
    threatRating: 'deadly',
    intrinsicTier: 'story_beat',
    motivations: ['courage_prudence', 'sacrifice_survival'],
    steps: [
      {
        id: 'dragons_challenge.approach',
        name: 'Approach the Dragon',
        reach: 'eye',
        difficulty: DEADLY_DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the `{adj}`/`{verb}` mad-lib shape (story_beat tier).
        narrative: 'The creature waits and does not pretend to be asleep. It has outlasted the language {actor} would use to flatter it. Cowardice reads as prey and contempt reads as a challenge already made; {actor} has to walk in as neither.',
        onSuccess: {
          narrative: '{actor} comes in level, hands visible, and stops at a distance {they} chose rather than one the dragon allowed. The great head turns. Interest is not safety, but it is a beginning.',
          reputationDelta: 0.07,
        },
        onFailure: {
          narrative: 'The dragon has {actor} placed before the scree is crossed, and lets {them} hear the sound it keeps for creatures it has already dismissed.',
          reputationDelta: -0.06,
        },
      },
      {
        id: 'dragons_challenge.contest',
        name: 'The Contest',
        reach: 'iron',
        difficulty: DEADLY_DIFFICULTY_BASE + DEADLY_DIFFICULTY_STEP,
        duration: 3,
        narrative: 'The dragon names the terms itself: will, cunning, endurance, in that order and with no stated end. Most who accept do not walk away from it. {actor} accepts.',
        criticalSuccessAfterimage: '{actor} does not merely endure the contest — {they} turn{s} it, and set{s} the dragon a question it has not been asked in an age. The creature goes still, then answers. What passes between them is not victory but recognition. The dragon keeps few names. It keeps this one.',
        criticalFailureAfterimage: '{actor} fails the contest in a way the dragon finds genuinely interesting, which is worse than losing. It lets {them} go with a parting word that will not stop echoing — a truth about {actor} that {they} would have paid the dragon to keep to itself.',
        onSuccess: {
          narrative: '{actor} lasts to the end of the contest. The dragon acknowledges it out loud, once, and does not repeat itself. The acknowledgement is the whole prize, and both parties know it.',
          reputationDelta: 0.18,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { bestowed_power: 0.7, condition: 0.3 },
            tagFilters: ['#ancient'],
          },
        },
        onFailure: {
          narrative: '{actor} loses the contest and is permitted to leave. The dragon does not say whether mercy or boredom decided that, and {actor} will turn the question over for years.',
          reputationDelta: -0.10,
          rewardPool: {
            categoryWeights: { bestowed_power: 0.7, condition: 0.3 },
            tagFilters: ['#ancient'],
          },
        },
      },
    ],
  },

  {
    id: 'encounter.arcane_cataclysm',
    stakes: {
      goal: 'unmake the source of the spreading ruin-power',
      risk: 'turn back while the villages downriver flee',
      won: 'unmade the source and quieted the ruin',
      lost: 'turned back with the source still burning',
    },
    name: 'Arcane Cataclysm',
    locationTypes: ['ruins', 'temple'],
    reachPrimary: 'veil',
    reachSecondary: 'eye',
    encounterType: 'build',
    threatRating: 'deadly',
    intrinsicTier: 'story_beat',
    motivations: ['courage_prudence', 'preservation_transformation'],
    steps: [
      {
        id: 'arcane_cataclysm.contain',
        name: 'Contain the Cascade',
        reach: 'veil',
        difficulty: DEADLY_DIFFICULTY_BASE,
        duration: 2,
        // THR-1101: authored out of the `{adj}`/`{verb}` mad-lib shape (story_beat tier).
        narrative: 'Old power has come unanchored in the ruin and is spreading at a walking pace. It consumes what it touches without heat and without noise, which is the part that empties the corridors ahead of it.',
        onSuccess: {
          narrative: '{actor} finds the anchor points still standing and binds the leading edge of the cascade to them. It stops spreading. It does not stop.',
          reputationDelta: 0.07,
        },
        onFailure: {
          narrative: 'The cascade goes through {actor}\'s first binding without slowing. Two more chambers are gone by evening, and the ruin\'s map is out of date.',
          reputationDelta: -0.07,
        },
      },
      {
        id: 'arcane_cataclysm.neutralize',
        name: 'Neutralize the Source',
        reach: 'eye',
        difficulty: DEADLY_DIFFICULTY_BASE + DEADLY_DIFFICULTY_STEP,
        duration: 3,
        narrative: 'The source sits at the centre, and the route to it runs back through every room the cascade has already taken. {actor} will not be able to trust the floor.',
        onSuccess: {
          narrative: '{actor} reaches the centre and unmakes the source in the order it was built. The ruin goes quiet in stages, room by room, over most of an hour.',
          reputationDelta: 0.20,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The corruption closes the last approach and {actor} turns back with the source still burning. The ruin is written off, and the villages downriver are told to move.',
          reputationDelta: -0.12,
        },
      },
    ],
  },

  {
    id: 'encounter.grand_tournament',
    stakes: {
      goal: 'win the Grand Tournament',
      risk: 'fall in the final before the whole city',
      won: 'won the Grand Tournament',
      lost: 'lost the final and went home runner-up',
      lostBadly: 'fell in the final before the whole city',
    },
    name: 'Grand Tournament',
    locationTypes: ['city', 'capital', 'castle'],
    reachPrimary: 'iron',
    reachSecondary: 'star',
    encounterType: 'duel',
    threatRating: 'deadly',
    intrinsicTier: 'story_beat',
    motivations: ['mercy_ruthlessness', 'sacrifice_survival'],
    steps: [
      {
        id: 'grand_tournament.qualify',
        name: 'The Qualifying Round',
        reach: 'iron',
        difficulty: DEADLY_DIFFICULTY_BASE - 5,
        duration: 1,
        // THR-1101: authored out of the `{adj}`/`{verb}` mad-lib shape (story_beat tier).
        narrative: 'Three hundred enter and thirty advance. The qualifiers are fought on packed sand in front of a half-empty stand, and the people who matter are in it, taking notes.',
        onSuccess: {
          narrative: '{actor} advances. It is the third bout that draws comment from the gallery — a recovery none of them had watched a competitor make before.',
          reputationDelta: 0.06,
        },
        onFailure: {
          narrative: '{actor} goes out in the qualifiers. The gallery has moved on to the next pairing before the sand is behind {them}.',
          reputationDelta: -0.05,
        },
      },
      {
        id: 'grand_tournament.semifinals',
        name: 'The Semifinals',
        reach: 'iron',
        difficulty: DEADLY_DIFFICULTY_BASE + DEADLY_DIFFICULTY_STEP - 5,
        duration: 2,
        narrative: 'The semifinal draw is the one nobody wanted. The opponent has been fighting these rounds since before {actor} could hold a blade, and every competitor {they} put down came away having learned one specific, expensive lesson.',
        onSuccess: {
          narrative: '{actor} takes the semifinal on a move the opponent has apparently never had used against {them}. The crowd is slow to react, and then very loud.',
          reputationDelta: 0.12,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The opponent demonstrates, patiently and at length, why the draw was the one nobody wanted. {actor} does not reach the final.',
          reputationDelta: -0.07,
        },
      },
      {
        id: 'grand_tournament.final',
        name: 'The Final',
        reach: 'star',
        difficulty: DEADLY_DIFFICULTY_BASE + DEADLY_DIFFICULTY_STEP,
        duration: 3,
        narrative: 'The final fills the stands and empties the streets. Skill got {actor} here and skill is now the baseline; what the city has come for is a story it can repeat.',
        criticalSuccessAfterimage: '{actor} takes the final without a killing blow — the reigning champion lowers a blade and kneels. The city will tell this version for a generation, and each retelling makes the name larger.',
        criticalFailureAfterimage: '{actor} falls in the final round, and the fall is the kind the crowd goes silent for. The name still travels — but attached now to a single ruinous mistake that no one here will let {them} forget.',
        onSuccess: {
          narrative: '{actor} takes the Grand Tournament. The name is out of the arena and into the city before the sand is raked, and out past the city walls within the week.',
          reputationDelta: 0.22,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { bestowed_power: 0.5, possession: 0.3, condition: 0.2 },
            tagFilters: ['#combat'],
          },
        },
        onFailure: {
          narrative: '{actor} loses the final. Runner-up at the Grand Tournament is a career for most people, and the crowd says so as it files out, which does not help tonight.',
          reputationDelta: -0.05,
          rewardPool: {
            categoryWeights: { bestowed_power: 0.5, possession: 0.3, condition: 0.2 },
            tagFilters: ['#combat'],
          },
        },
      },
    ],
  },

  // ─── 18 Universal Encounter Templates ───────────────────────────
  //
  // Available at every location type. Low difficulty, 2 steps, minimal
  // rewards. These exist to prevent content starvation at frontier
  // settlements that lack archetype-specific encounter templates.
  //
  // Coverage: 2 per canonical Reach (Iron, Gold, Shadow, Veil, Heart,
  // Eye, Stone, Star) + 2 reach-agnostic fallbacks with extra-low
  // difficulty. No Flesh reach — Flesh is now Quintessence (meta-property).

  // ── Iron (2) ──────────────────────────────────────────────────────

  {
    id: 'encounter.patrol_perimeter',
    // THR-2108: stakes and every line rewritten from scratch to Prose Doctrine v2.
    stakes: {
      goal: 'walk the boundary and close the worst gaps',
      risk: 'pull down a length of fence and widen the gap',
      won: 'closed the worst gaps for the night',
      lost: 'ran out of timber with the worst gap still open',
      lostBadly: 'pulled down a length of fence and widened the gap',
    },
    name: 'Patrol the Perimeter',
    locationTypes: [...ALL_LOCATION_SUBTYPES],
    // THR-2108: all eight classes, so each gets a doctrine v2 P1 arrival line. Expands
    // to exactly ALL_LOCATION_SUBTYPES (pinned both ways by settingClasses.test.ts):
    // placement is unchanged.
    settings: SETTING_CLASSES,
    openings: {
      rural: '{name} arrives at {location} in the evening, as the herds come in from the fields.',
      urban: '{name} arrives at {location} as the watch changes at the gates.',
      stronghold: '{name} reaches {location} and is put on the evening watch.',
      sacred: '{name} arrives at {location} as the outer gate is shut for the night.',
      arcane: '{name} arrives at {location} in the last hour of daylight.',
      ruin: '{name} makes camp inside the broken walls of {location} late in the day.',
      wayside: '{name} reaches {location} at dusk and joins the travelers camped there.',
      battlefield: '{name} reaches the camp at {location} as the sentries are posted.',
    },
    reachPrimary: 'iron',
    reachSecondary: 'shadow',
    encounterType: 'lead',
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ['courage_prudence', 'mercy_ruthlessness'],
    steps: [
      {
        id: 'patrol_perimeter.walk',
        name: 'Walk the Boundary',
        reach: 'iron',
        difficulty: UNIVERSAL_DIFFICULTY_BASE,
        duration: 1,
        narrative: 'There {they} find{s} the people angry. A thief got in last night and took a sack of grain from the stores, and no one saw how.\n\n{actor} offers to walk the whole boundary before dark and find the gap.',
        successAtCostAfterimage: '{actor} walks the whole boundary, but the last stretch runs through a ditch full of brambles. {actor} comes back with torn legs.',
        criticalSuccessAfterimage: 'Halfway round, {actor} finds a hole dug under the wall. Fresh tracks lead out through it and back in. This is where the thief got in.',
        criticalFailureAfterimage: '{actor} slips on the ditch bank and twists an ankle far from the gate. The walk ends there, and {actor} limps back in the dark.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['journey', 'insight'] },
        onSuccess: {
          narrative: '{actor} walks the whole boundary before dark. {actor} finds every gap a thief could use and marks the worst of them.',
          reputationDelta: 0.02,
        },
        onFailure: {
          narrative: 'The boundary is too long to walk before dark. {actor} checks only part of it and does not find the thief\'s gap.',
          reputationDelta: -0.01,
        },
      },
      {
        id: 'patrol_perimeter.secure',
        name: 'Secure the Weak Points',
        reach: 'shadow',
        difficulty: UNIVERSAL_DIFFICULTY_BASE + UNIVERSAL_DIFFICULTY_STEP,
        duration: 1,
        narrative: '{actor} has found the gaps. There is not enough timber and stone to close them all before night.\n\n{actor} must choose which gaps to close and which to watch.',
        successAtCostAfterimage: '{actor} closes the worst gap with timber taken from a neighbour\'s woodpile. The neighbour finds out in the morning and blames {actor} in front of everyone.',
        criticalSuccessAfterimage: 'While {actor} works, two neighbours stop to help and bring a cart of stone. By dusk every gap is closed, not only the worst.',
        criticalFailureAfterimage: '{actor} pulls out a rotten post to replace it, and a whole length of fence falls with it. The gap is now far wider than before.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['labor', 'craft'] },
        onSuccess: {
          narrative: '{actor} closes the worst gaps with timber and stone and sets a lamp by the rest. The boundary is safe for the night.',
          reputationDelta: 0.03,
        },
        onFailure: {
          narrative: '{actor} runs out of timber before the worst gap is closed. The boundary stays open for the night.',
          reputationDelta: -0.01,
        },
      },
    ],
  },
  {
    id: 'encounter.sharpen_blades',
    stakes: {
      goal: 'put a true edge back on the blade',
      risk: 'leave the edge worse than they found it',
      won: 'put a true edge back on the blade',
      lost: 'got an edge that cuts rope and nothing harder',
      lostBadly: 'left the blade with two edges arguing along it',
    },
    name: 'Sharpen Blades',
    // THR-1222 — the widest *honest* envelope, replacing `[...ALL_LOCATION_SUBTYPES]`.
    // Steel gets an edge wherever there is a bench and an hour: a wayside camp, a
    // steading after the day's work, a fort yard out of the watch's way. Not
    // `sacred`/`arcane`/`ruin` — nobody sits down to hone a knife in a temple.
    settings: ['wayside', 'rural', 'stronghold'],
    openings: {
      wayside: '{name} stops where the road stops, and the fire at {location} is already lit.',
      rural: '{name} comes off the lane at {location} with the day\'s work finished and the light not yet gone.',
      stronghold: '{name} finds a bench in the yard at {location}, out of the way of the watch.',
    },
    reachPrimary: 'stone',
    reachSecondary: 'iron',
    encounterType: 'build',
    threatRating: 'trivial',
    intrinsicTier: 'background',
    motivations: ['tradition_novelty', 'courage_prudence'],
    /**
     * THR-838 (WS5 Batch 1) — migrated to the nudge model.
     *
     * Vignette record (checklist step 1; no schema field for these yet):
     *   Motive hooks   — `chance` above all: the sitting-down encounter, drawn
     *                    because the day stopped and the blade is on the hip.
     *                    `choice` for one who keeps a schedule about it. Never
     *                    `mission`; nobody is sent to hone a knife.
     *   Quintessence   — light. A ruined edge costs the next fight some margin,
     *   stakes           and costs this evening a whetstone. No wound here.
     *   Scene tag      — `camp.night.maintenance` (audit tag: place:hamlet ·
     *                    reach:iron · situation:encounter).
     *
     * Both steps sit far under `NUDGE_OFF_REACH_MAX_DIFFICULTY` (0.05 and 0.10
     * against a 0.45 ceiling) — `background` tier is open draw, so the roster
     * that meets this mostly holds neither `iron` nor `stone` and the hand has
     * to move the forecast for them anyway.
     */
    traitVariants: [
      {
        // `core_humility` virtue pole — a seeded Core definition, so the ref is
        // live for `validateTraitRefs()` (checklist step 5's hard constraint).
        traitId: 'trait.core.core_humility.virtue',
        forecastDelta: 0.04,
        difficultyDelta: -0.01,
        factorLine: 'They can be told the edge is bad, including by the edge.',
        addNudgeIds: ['sharpen.admit_the_nick'],
      },
    ],
    /**
     * THR-1222 — the scene's second person. A multi-class envelope inherits no
     * family default (THR-1044), so this template declares its own, and it is
     * written to be class-honest in all three: someone else with steel on their
     * hip is at the fire, in the steading yard and in the fort yard alike.
     * `lazy-materialize-on-trigger` because the mark and the favour below are
     * *about* them — the THR-1165 lesson, where a bind-only default let a debt
     * land on scenery.
     */
    supportBundle: [
      {
        kind: 'actor',
        key: 'blade_owner',
        delivery: 'lazy-materialize-on-trigger',
        persistence: 'must-persist',
        supportRole: 'camp_blade_owner',
        spawnNpcRole: 'wanderer',
        spawnName: 'The One Who Asked',
      },
    ],
    consequenceDraw: ['possession', 'condition'],
    consequenceSwap: {
      from: 'place',
      to: 'condition',
      reason:
        'The `place` family needs a condition carrying `targetLocationId`, and no '
        + 'sentinel on this template can supply one. Verified in the CLI (seed 42, '
        + 'medium): a spawned `encounter.sharpen_blades` resolves `targetId === actorId`, '
        + 'so `$target` is an agent and the binder\'s location-kind check rejects it — '
        + 'the effect would no-op silently, which is the vacuous wiring the gate exists '
        + 'to prevent. `spawn_unique_location`, the family\'s only sentinel-free kind, '
        + 'mints a place for honing a knife. Traded to `condition` (weight 4 in stone since THR-2010; 8 in iron, the '
        + 'reach\'s own signature and the corpus\'s thinnest channel at 1 user).',
    },
    aftermathConfig: {
      branchOnStep: 0,
      variants: {},
      fallback: {
        overview:
          'The blade goes back on the hip. Whatever it is now, it is what it will be '
          + 'the next time it is wanted in a hurry.',
        changes: [],
        reactions: [
          {
            id: 'sharpen.bank_the_fire',
            label: 'Bank the fire',
            intent: 'The hour is spent either way.',
            effects: [],
          },
        ],
        byOutcome: {
          critical_success: {
            overview:
              'The edge comes up finer than the smith who made it ever got it. The one who '
              + 'asked holds their own blade out without saying anything, and gets it back '
              + 'sharper than it has been in a year. That is the sort of thing a person keeps '
              + 'account of.',
            changes: [
              {
                id: 'sharpen.true_hands',
                kind: 'trait',
                title: 'True Hands',
                causeClause: 'They held one angle for four hundred strokes and never lost it',
                detail: 'The hands know exactly what they did, and will not be talked out of it for a while.',
                polarity: 'gain',
                category: 'boon',
                direction: 'gain',
                stateNoun: { text: 'inspired', entityId: 'trait.condition.inspired', visualKind: 'attachment' },
                concepts: [{ text: 'know exactly what they did' }],
              },
            ],
            reactions: [
              {
                id: 'sharpen.hand_it_back',
                label: 'Hand it back',
                intent: 'Their steel, returned better than it was lent.',
                effects: [
                  { kind: 'condition_attachment', templateId: 'trait.condition.inspired' },
                  {
                    kind: 'favor_creation',
                    magnitudeRange: [0.1, 0.25],
                    context: 'Their blade was trued by a hand that asked nothing for it',
                    debtorAgentId: '$cast:blade_owner',
                  },
                ],
              },
            ],
          },
          success_at_cost: {
            overview:
              'The edge is back. It cost the ball of a thumb to find every flaw first, and '
              + 'the cut is on the hand that holds the work. The one who asked saw it happen '
              + 'and said nothing, which is its own kind of debt.',
            changes: [
              {
                id: 'sharpen.opened_thumb',
                kind: 'trait',
                title: 'Opened Thumb',
                causeClause: 'They found the last nick with the ball of their thumb',
                detail: 'A working hand with a cut in the worst place on it.',
                polarity: 'loss',
                category: 'scar',
                direction: 'loss',
                stateNoun: { text: 'wounded', entityId: 'trait.condition.wounded', visualKind: 'attachment' },
                concepts: [{ text: 'a cut in the worst place on it' }],
              },
            ],
            reactions: [
              {
                id: 'sharpen.wrap_the_hand',
                label: 'Wrap the hand',
                intent: 'The work is done and the hand can be dealt with after.',
                effects: [
                  { kind: 'condition_attachment', templateId: 'trait.condition.wounded' },
                  {
                    kind: 'favor_creation',
                    magnitudeRange: [0.05, 0.15],
                    context: 'They watched the cut happen over their blade and kept quiet about it',
                    debtorAgentId: '$cast:blade_owner',
                  },
                ],
              },
            ],
          },
          failure: {
            overview:
              'What goes back in the sheath will cut rope. Against anything that argues, it '
              + 'is a heavy piece of metal with an opinion about being sharp. The one who '
              + 'asked takes their own blade back unhoned and does not ask again.',
            changes: [],
            reactions: [
              {
                id: 'sharpen.sheathe_it',
                label: 'Sheathe it',
                intent: 'Better to find out here than somewhere it matters.',
                effects: [],
              },
            ],
          },
        },
      },
    },
    steps: [
      {
        id: 'sharpen_blades.assess',
        name: 'Inspect the Edge',
        reach: 'iron',
        difficulty: UNIVERSAL_DIFFICULTY_BASE,
        duration: 1,
        purposeLine: 'Read the steel',
        factorLines: [
          { text: 'The blade has been in {their} hand for years and has a known feel.', polarity: 'for' },
          { text: 'Firelight lies about steel, and there is only firelight.', polarity: 'against' },
        ],
        narrative: '{actor} draws the blade slowly across a thumbnail and watches where it bites and where it skates. A nick catches. A rolled stretch near the guard does not catch at all, which is worse.',
        successAtCostAfterimage: '{actor} finds every flaw in the edge. {They} cut{s} {their} thumb open on the worst nick.',
        criticalSuccessAfterimage: '{actor} finds every nick and the rolled stretch near the guard in one pass. {They} know{s} exactly where to grind.',
        criticalFailureAfterimage: '{actor} checks only half the blade and decides the edge is sound. The nicks on the other half go unseen.',
        nudges: [
          {
            // Shared generic pool — the `focus` family.
            id: 'sharpen.turn_it_to_the_light',
            name: 'Tilt it to firelight',
            essenceCost: 1,
            forecastDelta: 0.06,
            imageTag: 'generic.focus',
            effectLine: 'Turn the blade so the flames show every nick along it.',
            bandProse: {
              success: 'The firelight shows every nick along the blade, and {actor} marks each one.',
              near_miss: 'The firelight shows the nicks at once. {actor} finds the rolled stretch near the guard only on the last turn of the blade.',
            },
          },
          {
            id: 'sharpen.let_the_flaw_show',
            name: 'Show the flaw',
            sphere: 'matter',
            essenceCost: 2,
            forecastDelta: 0.11,
            imageTag: 'generic.matter',
            effectLine: 'Bring the steel\'s damage up to its surface, where their eye can find it.',
            bandProse: {
              success_at_cost: 'The damage rises to the surface and shows that a long stretch of the edge is past saving.',
              failure: 'The damage rises to the surface of the steel, but the firelight is too dim for {actor} to see it there.',
            },
          },
          {
            id: 'sharpen.remember_the_last_edge',
            name: 'Remember the last edge',
            sphere: 'mind',
            essenceCost: 2,
            forecastDelta: 0.10,
            imageTag: 'generic.memory',
            effectLine: 'Bring back how the blade felt when it was new, so they can tell what it has lost.',
            bandProse: {
              failure: '{actor} remembers how the new blade felt, but cannot match that memory to the damage in front of {them}.',
            },
          },
          {
            id: 'sharpen.lend_the_dawn_early',
            name: 'Lend the dawn early',
            sphere: 'light',
            essenceCost: 2,
            forecastDelta: 0.09,
            imageTag: 'generic.light',
            effectLine: 'Grey the sky before its time, so they inspect the blade in flat daylight.',
            bandProse: {
              critical_success: 'In the early grey light {actor} sees the whole blade at once, from guard to tip.',
              near_miss: 'The early light fades before {actor} finishes turning the blade, so the last part is checked by firelight.',
            },
          },
          {
            id: 'sharpen.hold_the_hour',
            name: 'Hold the hour',
            sphere: 'time',
            essenceCost: 2,
            forecastDelta: 0.12,
            imageTag: 'generic.time-slow',
            effectLine: 'Slow the night around them, so they have time to check every hand-span of steel.',
            bandProse: {
              failure: 'The slowed night gives {actor} more time, but {they} spend{s} it all on the tip and never check{s} the rest.',
              critical_failure: 'The slowed night drags on, and {actor} checks the same stretch of steel over and over. {They} never look{s} at the rest.',
            },
          },
          {
            // Trait-only card: cost 0, the price paid by being this person.
            id: 'sharpen.admit_the_nick',
            name: 'Admit the nick',
            requiredTrait: 'trait.core.core_humility.virtue',
            essenceCost: 0,
            forecastDelta: 0.08,
            imageTag: 'generic.oath',
            effectLine: 'Draw on their humility, so they look straight at the damage they hoped to ignore.',
            bandProse: {
              near_miss: '{actor} admits the blade is damaged. The rolled stretch near the guard is the last flaw {they} look{s} at.',
            },
          },
        ],
        onSuccess: {
          narrative: '{actor} finds the nicks and the rolled stretch near the guard. {They} know{s} where to grind and how much good steel is left.',
          reputationDelta: 0.02,
        },
        onFailure: {
          narrative: 'The firelight is too poor to show the damage. {actor} misses the rolled stretch near the guard and starts grinding on a guess.',
          reputationDelta: -0.01,
        },
      },
      {
        id: 'sharpen_blades.grind',
        name: 'Work the Whetstone',
        reach: 'stone',
        difficulty: UNIVERSAL_DIFFICULTY_BASE + UNIVERSAL_DIFFICULTY_STEP,
        duration: 1,
        purposeLine: 'Put the edge back',
        factorLines: [
          { text: 'Stone on steel is a rhythm the hands already know.', polarity: 'for' },
          { text: 'The whetstone is worn dish-shaped in the middle.', polarity: 'against' },
          { text: 'There is no water left to wet it with.', polarity: 'against' },
        ],
        narrative: 'Stone on steel, over and over, until the sound of the camp goes away behind it. {actor} keeps the angle by feel — the same angle for four hundred strokes, which is easy for thirty and hard after that.',
        successAtCostAfterimage: 'The edge comes back, but the grinding takes off so much steel that the blade cannot be sharpened like this again.',
        criticalSuccessAfterimage: 'The edge comes up finer than when the blade was new. It shaves the hair off {their} forearm.',
        criticalFailureAfterimage: '{actor} loses the angle and grinds two different bevels into the blade. The edge is now worse than it was at the start.',
        nudges: [
          {
            // Shared generic pool — the `focus` family.
            id: 'sharpen.find_the_rhythm',
            name: 'Find the rhythm',
            essenceCost: 1,
            forecastDelta: 0.06,
            imageTag: 'generic.focus',
            effectLine: 'Set a steady count in their hands, so every stroke matches the last.',
            bandProse: {
              success: 'The steady count keeps every stroke the same, and the edge comes up evenly.',
              near_miss: 'The steady count keeps the strokes even. {actor} loses it once near the tip and grinds that stretch again.',
            },
          },
          {
            id: 'sharpen.even_the_pressure',
            name: 'Even the pressure',
            sphere: 'force',
            essenceCost: 2,
            forecastDelta: 0.11,
            imageTag: 'generic.strength',
            effectLine: 'Spread their weight along the whole blade, so each stroke grinds it alike.',
            bandProse: {
              success_at_cost: 'The even pressure grinds the blade true, but it wears a new hollow into the whetstone.',
              failure: 'The pressure stays even, but the whetstone is worn hollow, so the new bevel comes out crooked.',
            },
          },
          {
            id: 'sharpen.take_the_rust_first',
            name: 'Take the rust first',
            sphere: 'entropy',
            essenceCost: 2,
            forecastDelta: 0.10,
            imageTag: 'generic.decay',
            effectLine: 'Eat the corrosion off the steel, so the whetstone bites clean metal.',
            bandProse: {
              failure: 'The rust comes off, and under it the steel is pitted too deep for the whetstone to fix.',
            },
          },
          {
            id: 'sharpen.keep_the_angle',
            name: 'Keep the angle',
            sphere: 'order',
            essenceCost: 2,
            forecastDelta: 0.13,
            imageTag: 'generic.oath',
            effectLine: 'Lock their wrist at one slope, so the whetstone cuts a single bevel.',
            bandProse: {
              critical_success: 'The wrist stays at one angle for the whole job, and the bevel runs in one clean line from guard to point.',
              failure: 'The worn stone has a hollow in it, and the blade tips into it. {actor}\'s locked wrist cannot keep the angle there.',
            },
          },
          {
            id: 'sharpen.warm_the_stone',
            name: 'Warm the stone',
            sphere: 'energy',
            essenceCost: 2,
            forecastDelta: 0.09,
            imageTag: 'generic.warmth',
            effectLine: 'Heat the grit, so it cuts fast instead of dragging.',
            bandProse: {
              near_miss: 'The warm stone cuts fast. Its grit is almost worn away by the time {actor} reaches the tip.',
              critical_failure: 'The stone gets too hot and cracks in two. The break tears a chip out of the edge.',
            },
          },
        ],
        onSuccess: {
          narrative: 'The edge is sharp again from guard to tip. {actor} sheathes the blade, ready for the next fight.',
          reputationDelta: 0.03,
          // THR-2010: on Stone the draw is `possession` + `condition` — the edge is
          // paid for in kind. On Iron it was `secret`, wired by the favour creations.
          rewardPool: {
            categoryWeights: { possession: 1.0 },
            tagFilters: ['#stone'],
          },
        },
        onFailure: {
          narrative: 'The angle slips on the worn stone. The edge comes out too dull for {actor} to fight with.',
          reputationDelta: -0.01,
        },
      },
    ],
  },

  // ── Gold (2) ──────────────────────────────────────────────────────

  {
    id: 'encounter.barter_supplies',
    stakes: {
      goal: 'trade goods for the supplies they need',
      risk: 'be called a cheat before the whole market',
      won: 'closed a fair trade with the trader',
      lost: 'left the market with what they came with',
    },
    name: 'Barter for Supplies',
    locationTypes: [...ALL_LOCATION_SUBTYPES],
    // THR-2105: all eight classes, so each gets a doctrine v2 P1 arrival line. Expands
    // to exactly ALL_LOCATION_SUBTYPES (pinned both ways by settingClasses.test.ts):
    // placement is unchanged.
    settings: SETTING_CLASSES,
    openings: {
      rural: '{name} arrives at {location} in the morning, on the day the trader\'s cart comes through.',
      urban: '{name} arrives at the market in {location} in the middle of the morning.',
      stronghold: '{name} comes to the gate of {location}, where traders sell to the garrison.',
      sacred: '{name} arrives at {location} as the pilgrims gather in the yard to trade.',
      arcane: '{name} climbs to {location}, where a trader brings supplies up each season.',
      ruin: '{name} reaches the broken walls of {location} late in the afternoon.',
      wayside: 'Travelling the road, {name} stops for the night at {location}.',
      battlefield: '{name} reaches the camp market behind the lines at {location}.',
    },
    reachPrimary: 'gold',
    reachSecondary: 'heart',
    encounterType: 'trade',
    threatRating: 'trivial',
    intrinsicTier: 'background',
    motivations: ['loyalty_ambition', 'mercy_ruthlessness'],
    steps: [
      {
        id: 'barter_supplies.offer',
        name: 'Make an Offer',
        reach: 'gold',
        difficulty: UNIVERSAL_DIFFICULTY_BASE,
        duration: 1,
        narrative: 'There {they} find{s} a trader selling meal, salt and lamp oil. {actor}\'s food ran out on the road, and {their} purse is nearly empty.\n\n{actor} has goods and a day\'s labor to offer instead. The trader will deal, but only for a fair offer.',
        // THR-1634 S1: the missing afterimages and a dealt hand.
        successAtCostAfterimage: 'The trader takes the offer, but only after {actor} adds a day of work to it. {actor} pays more than the goods are worth.',
        criticalSuccessAfterimage: 'The trader wants what {actor} brought more than {actor} guessed. {actor} sets the price for the rest of the trade.',
        criticalFailureAfterimage: 'The offer insults the trader, who ends the talk and turns to the next customer.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['social', 'labor'] },
        onSuccess: {
          narrative: 'The trader likes the offer and names a price for the whole load. {actor} has a deal on the table.',
          reputationDelta: 0.02,
        },
        onFailure: {
          narrative: 'The trader turns the offer down as too small. {actor} must offer more before the trader will talk again.',
          reputationDelta: -0.01,
        },
      },
      {
        id: 'barter_supplies.seal',
        name: 'Seal the Deal',
        reach: 'heart',
        difficulty: UNIVERSAL_DIFFICULTY_BASE + UNIVERSAL_DIFFICULTY_STEP,
        duration: 1,
        narrative: 'The trader wants proof before handing anything over. A buyer cheated this trader last week with a cracked pot sold as sound. {actor} must show that the goods are what {they} say{s} they are.',
        // THR-1634 S1: the missing afterimages and a dealt hand.
        successAtCostAfterimage: 'The deal closes, but the trader keeps back part of what was promised. {actor} takes the short measure rather than lose the trade.',
        criticalSuccessAfterimage: 'The deal closes, and the trader adds a second sack of meal at no charge.',
        criticalFailureAfterimage: 'At the last word the trader accuses {actor} of cheating, loud enough for the next stalls to hear. The deal is off, and the story spreads through the market.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['social', 'presence'] },
        onSuccess: {
          narrative: 'The trader checks the goods and finds them sound. The deal closes, and {actor} leaves with the meal, salt and oil.',
          reputationDelta: 0.03,
          rewardPool: {
            categoryWeights: { possession: 1.0 },
            tagFilters: ['#gold'],
          },
        },
        onFailure: {
          narrative: 'The trader does not trust the goods and calls off the deal. {actor} leaves with what {they} came with.',
          reputationDelta: -0.01,
        },
      },
    ],
  },
  {
    id: 'encounter.assess_holdings',
    stakes: {
      goal: 'count every coin and plan the next trade',
      risk: 'spend the coin on the wrong purchase',
      won: 'counted everything and planned the next trade',
      lost: 'set the ledger aside no clearer than before',
    },
    // THR-1314: id keeps the engine literal; the player-facing name says *Freeholds*.
    name: 'Take Stock of Freeholds',
    locationTypes: [...ALL_LOCATION_SUBTYPES],
    // THR-2105: all eight classes, so each gets a doctrine v2 P1 arrival line. Expands
    // to exactly ALL_LOCATION_SUBTYPES (pinned both ways by settingClasses.test.ts):
    // placement is unchanged.
    settings: SETTING_CLASSES,
    openings: {
      rural: '{name} arrives at {location} on market day, with a purse to spend.',
      urban: '{name} arrives at {location} and takes a room for the night above the market.',
      stronghold: '{name} reaches {location} and is given a corner of the barracks for the night.',
      sacred: '{name} arrives at {location} and sits down in the quiet of the outer yard.',
      arcane: '{name} arrives at {location} and is given a table in the lower hall.',
      ruin: '{name} makes camp in the ruins of {location} for the night.',
      wayside: 'Travelling the road, {name} stops for the night at {location}.',
      battlefield: '{name} reaches the camp at {location}, where the sutlers sell to the soldiers.',
    },
    reachPrimary: 'gold',
    reachSecondary: 'eye',
    encounterType: 'trade',
    threatRating: 'trivial',
    intrinsicTier: 'background',
    motivations: ['tradition_novelty', 'loyalty_ambition'],
    steps: [
      {
        id: 'assess_holdings.count',
        name: 'Count What Remains',
        reach: 'gold',
        difficulty: UNIVERSAL_DIFFICULTY_BASE,
        duration: 1,
        narrative: 'Prices here are higher than {actor} expected. {actor} has already spent more than planned on the road, and does not know how much is left.\n\n{actor} must count everything {they} own{s} before buying anything else.',
        // THR-1634 S1: the missing afterimages and a dealt hand.
        successAtCostAfterimage: 'The count comes out right, but it takes the whole day. {actor} loses a day\'s work to the ledger.',
        criticalSuccessAfterimage: '{actor} finds three coins sewn into the lining of an old coat. The holdings are larger than {actor} thought.',
        criticalFailureAfterimage: 'The count shows a real loss: coin {actor} was sure of is gone. {actor} traces it to the last market and knows who short-changed {them}.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['insight', 'craft'] },
        onSuccess: {
          narrative: '{actor} counts every coin and every thing of value. {actor} now knows exactly what there is to spend.',
          reputationDelta: 0.02,
        },
        onFailure: {
          narrative: 'The count does not add up, and {actor} cannot find the mistake. {actor} must plan without a sure number.',
          reputationDelta: -0.01,
        },
      },
      {
        id: 'assess_holdings.plan',
        name: 'Plan the Next Purchase',
        reach: 'eye',
        difficulty: UNIVERSAL_DIFFICULTY_BASE + UNIVERSAL_DIFFICULTY_STEP,
        duration: 1,
        narrative: '{actor} needs more things than the coin can buy. A wrong choice now will leave {actor} short of something later. {actor} must decide what to buy and what to do without.',
        // THR-1634 S1: the missing afterimages and a dealt hand.
        successAtCostAfterimage: 'A plan forms, but it needs {actor} to sell a tool {they} would rather keep. {actor} marks it for sale.',
        criticalSuccessAfterimage: '{actor} learns that the smith sells cheaper the day after market. {actor} plans the purchase for then.',
        criticalFailureAfterimage: '{actor} commits to the wrong purchase. The coin is spent before the mistake is plain.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['insight', 'lore'] },
        onSuccess: {
          narrative: '{actor} makes a plan: what to buy here, what to save, and what to trade at the next market.',
          reputationDelta: 0.03,
          rewardPool: {
            categoryWeights: { possession: 1.0 },
            tagFilters: ['#gold'],
          },
        },
        onFailure: {
          narrative: '{actor} cannot settle on a plan. {actor} sets the ledger aside no clearer than before.',
          reputationDelta: -0.01,
        },
      },
    ],
  },

  // ── Shadow (2) ────────────────────────────────────────────────────

  {
    id: 'encounter.night_watch',
    // THR-2128: stakes and every line rewritten from scratch to Prose Doctrine v2.
    stakes: {
      goal: 'keep the camp safe through the night',
      risk: 'wake the camp by charging at a child',
      won: 'kept the camp safe through the night',
      lost: 'woke the whole camp before finding the cause of a noise',
      lostBadly: 'woke the camp by charging at a child',
    },
    name: 'Keep the Night Watch',
    locationTypes: [...ALL_LOCATION_SUBTYPES],
    // THR-2128: all eight classes, so each gets a doctrine v2 P1 arrival line. Expands
    // to exactly ALL_LOCATION_SUBTYPES (pinned both ways by settingClasses.test.ts):
    // placement is unchanged. Every line puts the actor in a travellers' camp, so the
    // steps' "the camp" reads right in each class.
    settings: SETTING_CLASSES,
    openings: {
      rural: '{name} stops at {location} at dusk and camps by the barns with other travellers.',
      urban: '{name} arrives at {location} at dusk and camps with other travellers outside the walls.',
      stronghold: '{name} reaches {location} at dusk and camps with other travellers below the walls.',
      sacred: '{name} arrives at {location} at dusk and camps with the pilgrims outside the gate.',
      arcane: '{name} reaches {location} at dusk and camps with other travellers at the foot of the tower.',
      ruin: '{name} makes camp with other travellers in the ruins of {location} at dusk.',
      wayside: '{name} stops at {location} at dusk and camps with other travellers.',
      battlefield: '{name} reaches the camp at {location} at dusk.',
    },
    reachPrimary: 'shadow',
    reachSecondary: 'iron',
    encounterType: 'lead',
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ['courage_prudence', 'mercy_ruthlessness'],
    steps: [
      {
        id: 'night_watch.vigil',
        name: 'Stand Vigil',
        reach: 'shadow',
        difficulty: UNIVERSAL_DIFFICULTY_BASE,
        duration: 1,
        narrative: 'Thieves came to this camp two nights ago. They took packs from beside the sleepers while the watch slept.\n\n{actor} takes the night watch and must stay awake and unseen through the night.',
        successAtCostAfterimage: '{actor} stays hidden by lying still in the wet grass. {actor} stays awake, but is shaking with cold by midnight.',
        criticalSuccessAfterimage: 'Near midnight {actor} hears two thieves on the road, counting the tents they mean to rob. They move off without seeing {actor}, and {actor} sees where they go.',
        criticalFailureAfterimage: '{actor} falls asleep by the fire and does not wake until near midnight. No one knows what passed the camp in that time.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['shadow', 'peril'] },
        onSuccess: {
          narrative: '{actor} sits in the dark beyond the firelight, where no one on the road can see {them}. The hours pass, and {actor} stays awake.',
          reputationDelta: 0.02,
        },
        onFailure: {
          narrative: '{actor} dozes off by the fire and wakes with a start. The fire is low, and {actor} does not know how long the camp went unwatched.',
          reputationDelta: -0.01,
        },
      },
      {
        id: 'night_watch.respond',
        name: 'Respond to a Disturbance',
        reach: 'iron',
        difficulty: UNIVERSAL_DIFFICULTY_BASE + UNIVERSAL_DIFFICULTY_STEP,
        duration: 1,
        narrative: 'Late in the night {actor} hears movement at the edge of the camp.\n\n{actor} must find the cause without waking the camp.',
        successAtCostAfterimage: 'It is a fox at the hens. {actor} drives it off, but it takes two hens with it, and their owner blames the watch.',
        criticalSuccessAfterimage: 'It is a thief at the edge of the firelight, and he runs when {actor} stands. He drops what he carried: a knife and an empty sack.',
        criticalFailureAfterimage: '{actor} charges the sound with a raised blade and finds a child from the camp looking for the latrine. The child screams, the whole camp wakes, and no one sleeps again that night.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['might', 'peril'] },
        onSuccess: {
          narrative: 'It is a stray dog looking for scraps. {actor} chases it off quietly, and the camp sleeps on.',
          reputationDelta: 0.03,
        },
        onFailure: {
          narrative: '{actor} is too slow and too loud. The camp wakes shouting before {actor} finds what made the sound.',
          reputationDelta: -0.01,
        },
      },
    ],
  },
  {
    id: 'encounter.listen_for_rumors',
    // THR-2108: stakes and every line rewritten from scratch to Prose Doctrine v2.
    stakes: {
      goal: 'learn the truth about the robbery on the road',
      risk: 'believe the lie the locals tell strangers',
      won: 'learned who robbed the merchant and where they wait',
      lost: 'left without knowing who robbed the merchant',
      lostBadly: 'believed the lie the locals tell strangers',
    },
    name: 'Listen for Rumors',
    locationTypes: [...ALL_LOCATION_SUBTYPES],
    // THR-2108: all eight classes, so each gets a doctrine v2 P1 arrival line. Expands
    // to exactly ALL_LOCATION_SUBTYPES (pinned both ways by settingClasses.test.ts):
    // placement is unchanged.
    settings: SETTING_CLASSES,
    openings: {
      rural: '{name} arrives at {location} at midday and sits down by the well.',
      urban: '{name} arrives at {location} and takes a seat in a busy tavern near the market.',
      stronghold: '{name} reaches {location} and is given a place at the end of the barracks table.',
      sacred: '{name} arrives at {location} as the pilgrims gather in the yard after prayers.',
      arcane: '{name} arrives at {location} and waits in the lower hall with the servants.',
      ruin: '{name} reaches the ruins of {location} and joins the scavengers camped there.',
      wayside: '{name} stops at {location} for the night and sits down by the common fire.',
      battlefield: '{name} reaches the camp at {location} and sits down among the soldiers at supper.',
    },
    reachPrimary: 'eye',
    reachSecondary: 'shadow',
    encounterType: 'explore',
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ['tradition_novelty', 'mercy_ruthlessness'],
    secretDiscovery: { onSuccess: true, sourceName: 'spy_debrief' },
    steps: [
      {
        id: 'listen_for_rumors.loiter',
        name: 'Loiter and Listen',
        reach: 'shadow',
        difficulty: UNIVERSAL_DIFFICULTY_BASE,
        duration: 1,
        narrative: 'Everyone here is talking about the road ahead. A merchant was robbed on it last week and lost his whole cart. {actor} must travel that road soon.\n\n{actor} needs to hear what is said about the robbery, without anyone noticing {them} listen.',
        successAtCostAfterimage: '{actor} hears the stories, but only by buying drinks for whoever is talking. By evening {actor} has spent a day\'s wages.',
        criticalSuccessAfterimage: 'A carter who has drunk too much takes {actor} for a friend. He names the men who robbed the merchant and the place where they wait.',
        criticalFailureAfterimage: 'A woman asks {actor} outright why {they} keep{s} listening to other people\'s talk. {actor} has no answer ready, and soon everyone nearby is watching {them}.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['shadow', 'social'] },
        onSuccess: {
          narrative: '{actor} sits through the evening, and no one takes notice. {actor} hears every story told about the robbery.',
          reputationDelta: 0.02,
        },
        onFailure: {
          narrative: 'People notice {actor} listening and stop talking when {they} come{s} near. {actor} hears only scraps of the stories.',
          reputationDelta: -0.01,
        },
      },
      {
        id: 'listen_for_rumors.sift',
        name: 'Sift Truth from Gossip',
        reach: 'eye',
        difficulty: UNIVERSAL_DIFFICULTY_BASE + UNIVERSAL_DIFFICULTY_STEP,
        duration: 1,
        narrative: 'The stories do not agree. One blames bandits, one blames the merchant\'s own guards, and one blames a lord\'s men.\n\n{actor} must work out which story is true.',
        successAtCostAfterimage: 'One story holds up, but {actor} checks it by asking the wrong man. He answers, and then starts asking around about {actor}.',
        criticalSuccessAfterimage: 'One of the talkers saw the robbery and tells {actor} all of it. {actor} learns who robbed the merchant, and why.',
        criticalFailureAfterimage: '{actor} believes the story the locals tell to fool strangers. {actor} leaves sure of a lie.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['insight', 'lore'] },
        onSuccess: {
          narrative: '{actor} finds the one story that holds up. {actor} now knows who robbed the merchant and where they wait on the road.',
          reputationDelta: 0.03,
          rewardPool: {
            categoryWeights: { condition: 0.6, bestowed_power: 0.2, possession: 0.2 },
            tagFilters: ['#knowledge'],
          },
        },
        onFailure: {
          narrative: '{actor} cannot tell which story is true. {actor} leaves without a name or a place to watch for.',
          reputationDelta: -0.01,
          rewardPool: {
            categoryWeights: { condition: 0.6, bestowed_power: 0.2, possession: 0.2 },
            tagFilters: ['#knowledge'],
          },
        },
      },
    ],
  },

  // ── Veil (2) ──────────────────────────────────────────────────────

  {
    id: 'encounter.ward_the_camp',
    stakes: {
      goal: 'ward the camp before night falls',
      risk: 'leave the camp open to what comes in at night',
      won: 'set a ward around the camp that held',
      lost: 'lost the ward\'s anchor before midnight',
      lostBadly: 'left a gap in the circle nobody could find',
    },
    name: 'Ward the Camp',
    // THR-1222 — the widest honest envelope. A circle gets walked wherever people
    // stop for a night they are not sure of: the roadside camp, the outlying
    // steading, the fort whose walls are real but whose garrison still salts the
    // threshold. Not `urban` — a city has a watch and does not need the veil minded.
    settings: ['wayside', 'rural', 'stronghold'],
    openings: {
      wayside: '{name} walks the edge of the camp at {location} while there is still light to see the ground by.',
      rural: '{name} takes the long way round the yards at {location}, where the fields give out and the dark starts.',
      stronghold: '{name} paces the inside of the wall at {location}, which is a thing the wall does not do for itself.',
    },
    reachPrimary: 'veil',
    reachSecondary: 'star',
    encounterType: 'build',
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ['tradition_novelty', 'courage_prudence'],
    /**
     * THR-838 (WS5 Batch 1) — migrated to the nudge model.
     *
     * Vignette record (checklist step 1; no schema field for these yet):
     *   Motive hooks   — `chance` first: the camp is made and the dark is
     *                    coming, so somebody walks the edge. `choice` for one
     *                    who does it every night on principle. `mission` only
     *                    where a caravan master posted the watch.
     *   Quintessence   — light. A failed ward costs a bad night and a jumpy
     *   stakes           watch, never a wound. The aftermath owes no more.
     *   Scene tag      — `camp.night.ward` (audit tag: place:hamlet ·
     *                    reach:veil · situation:encounter).
     *
     * Both steps sit far under `NUDGE_OFF_REACH_MAX_DIFFICULTY` (0.05 and 0.10
     * against a 0.45 ceiling). This is `background` tier — open-draw content a
     * mortal meets by having stopped for the night — so the hand has to move
     * the forecast for a roster that mostly holds neither `veil` nor `star`.
     */
    traitVariants: [
      {
        // `core_integrity` virtue pole — a seeded Core definition, so the ref is
        // live for `validateTraitRefs()` (checklist step 5's hard constraint).
        traitId: 'trait.core.core_integrity.virtue',
        forecastDelta: 0.04,
        difficultyDelta: -0.01,
        factorLine: 'They will not call a circle closed while they can see the gap.',
        addNudgeIds: ['ward_camp.walk_it_again'],
      },
    ],
    /**
     * THR-1222 — the person the ward is *for*. A ward walked for nobody is a
     * superstition; walked for someone sleeping inside it, it is a promise. Declared
     * rather than inherited because the envelope spans three classes (THR-1044), and
     * written class-honest: someone is bedded down inside the circle at a camp, a
     * steading and a fort alike.
     */
    supportBundle: [
      {
        kind: 'actor',
        key: 'sleeper',
        delivery: 'lazy-materialize-on-trigger',
        persistence: 'must-persist',
        supportRole: 'camp_sleeper',
        spawnNpcRole: 'wanderer',
        spawnName: 'The One Who Sleeps Inside It',
      },
    ],
    consequenceDraw: ['condition', 'omen'],
    consequenceSwap: {
      from: 'thread',
      to: 'condition',
      reason:
        'The `thread` family is unwirable from authored content. `thread_strengthen` '
        + 'and its siblings take literal `ascendantId` and `mortalId`, neither of which '
        + 'is in `SCENE_SENTINEL_FIELDS` (`encounterAftermath.ts`), so no `$actor` / '
        + '`$target` / `$cast:` sentinel binds them and a template cannot know either '
        + 'node id; the handler then looks up an existing `thread` edge between the two '
        + 'and skips when it finds none. Corroborated by the corpus: zero shipped '
        + 'templates author any thread effect. Traded to `condition` (weight 9 in veil, '
        + 'the reach\'s highest), which is what a ward actually leaves behind.',
    },
    aftermathConfig: {
      branchOnStep: 0,
      variants: {},
      fallback: {
        overview:
          'The circle is walked and the night starts. Whatever is out there was going to '
          + 'be out there either way; the only question was whether anyone had drawn a line '
          + 'it would notice.',
        changes: [],
        reactions: [
          {
            id: 'ward_camp.take_first_watch',
            label: 'Take first watch',
            intent: 'Somebody sits up regardless.',
            effects: [],
          },
        ],
        byOutcome: {
          critical_success: {
            overview:
              'The circle closes with nothing left open, and it holds past dawn — longer '
              + 'than the hand that drew it. The one sleeping inside it wakes rested for the '
              + 'first time in a week and does not know why. Something further out reads the '
              + 'line and turns along it instead of across.',
            changes: [
              {
                id: 'ward_camp.kept_ward',
                kind: 'trait',
                title: 'Kept Ward',
                causeClause: 'They closed a circle that outlasted the watch that drew it',
                detail: 'The veil sits close and friendly around them, and will for a while yet.',
                polarity: 'gain',
                category: 'boon',
                direction: 'gain',
                stateNoun: { text: 'blessed', entityId: 'trait.condition.blessed', visualKind: 'attachment' },
                concepts: [{ text: 'sits close and friendly around them' }],
              },
            ],
            reactions: [
              {
                id: 'ward_camp.let_them_sleep',
                label: 'Let them sleep',
                intent: 'The line holds. No reason to wake anyone and say so.',
                effects: [
                  { kind: 'condition_attachment', templateId: 'trait.condition.blessed' },
                  {
                    kind: 'emit_omen',
                    category: 'sphere_surge',
                    // Low intensity on purpose: this is one camp, one night. The scope
                    // is `global` because `local` needs literal hex coordinates content
                    // cannot know, and the engine silently degrades an incomplete local
                    // scope to global anyway — better to declare what will happen.
                    intensity: 0.18,
                    durationTicks: 24,
                    narrativeHook: 'Somewhere a circle was closed properly, and the dark has been going round it since.',
                    scope: { kind: 'global' },
                    // `spirit`, not `veil` — Reaches and Spheres are orthogonal axes
                    // (CLAUDE.md, load-bearing). Veil is the reach that draws the circle;
                    // spirit is the sphere the circle is drawn against.
                    sphereAlignment: 'spirit',
                  },
                ],
              },
            ],
          },
          success_at_cost: {
            overview:
              'The circle closes. It closes because the last of the salt went into it, and '
              + 'salt is not a thing the road hands out. The line will hold tonight and there '
              + 'is nothing left to draw another one with tomorrow.',
            changes: [],
            reactions: [
              {
                id: 'ward_camp.spend_the_salt',
                label: 'Spend the salt',
                intent: 'Tonight is the night that has to be got through.',
                effects: [
                  {
                    kind: 'emit_omen',
                    category: 'sphere_surge',
                    intensity: 0.12,
                    durationTicks: 12,
                    narrativeHook: 'A ward was closed with the last of what closed it, and the veil noticed the price more than the line.',
                    scope: { kind: 'global' },
                    sphereAlignment: 'spirit',
                  },
                ],
              },
            ],
          },
          critical_failure: {
            overview:
              'The circle is walked and does not close, and the part that stays open is the '
              + 'part nobody can find again in the dark. The one sleeping inside it sleeps '
              + 'badly and wakes worse. Whatever the line was meant to turn came in and looked '
              + 'around and went out the same way.',
            changes: [
              {
                id: 'ward_camp.open_line',
                kind: 'trait',
                title: 'The Open Line',
                causeClause: 'They called a circle closed with a gap still in it',
                detail: 'Something got a look at them through the gap, and the looking stuck.',
                polarity: 'loss',
                category: 'scar',
                direction: 'loss',
                stateNoun: { text: 'cursed', entityId: 'trait.condition.cursed', visualKind: 'attachment' },
                concepts: [{ text: 'the looking stuck' }],
              },
            ],
            reactions: [
              {
                id: 'ward_camp.walk_it_again_at_dawn',
                label: 'Walk it again at dawn',
                intent: 'In daylight the gap will be obvious. That is not much comfort now.',
                effects: [
                  { kind: 'condition_attachment', templateId: 'trait.condition.cursed' },
                  {
                    kind: 'emit_omen',
                    category: 'doom_echo',
                    intensity: 0.22,
                    durationTicks: 24,
                    narrativeHook: 'A ward was left open somewhere, and what came through it has not gone far.',
                    scope: { kind: 'global' },
                    sphereAlignment: 'darkness',
                  },
                ],
              },
            ],
          },
        },
      },
    },
    steps: [
      {
        id: 'ward_the_camp.trace',
        name: 'Trace the Boundary',
        reach: 'veil',
        difficulty: UNIVERSAL_DIFFICULTY_BASE,
        duration: 1,
        purposeLine: 'Close the circle',
        factorLines: [
          { text: 'The ground is soft enough to hold a drawn line.', polarity: 'for' },
          { text: 'Camp sprawls wider than one walk around it.', polarity: 'against' },
          { text: 'The picket rope cuts the circle in two places.', polarity: 'against' },
        ],
        narrative: '{actor} walks the edge of camp with two fingers out, brushing stone, bark, tent rope, the wheel of a cart. The line has to come back to where it started, and the ground keeps offering reasons it should not.',
        successAtCostAfterimage: 'The circle closes, but it runs inside the horse lines. The horses are left outside the ward for the night.',
        criticalSuccessAfterimage: 'The line comes back to its start cleanly, and the circle closes tight around the whole camp.',
        criticalFailureAfterimage: '{actor} walks the boundary again and again, but the ends never meet. {They} can no longer tell where the gap is.',
        nudges: [
          {
            // Shared generic pool — the `focus` family.
            id: 'ward_camp.steady_the_hand',
            name: 'Steady the hand',
            essenceCost: 1,
            forecastDelta: 0.06,
            imageTag: 'generic.focus',
            effectLine: 'Calm their fingers, so the traced line comes back to where it started.',
            bandProse: {
              success: 'The calmed fingers keep the line steady all the way round, and it closes where it started.',
              near_miss: 'The soft ground on the north side smears the line. {actor}\'s calm fingers trace that stretch again, and the circle closes.',
            },
          },
          {
            id: 'ward_camp.salt_from_the_pack',
            name: 'Salt from the pack',
            sphere: 'matter',
            essenceCost: 2,
            forecastDelta: 0.10,
            imageTag: 'generic.matter',
            effectLine: 'Lay a line of white grains along the trace, so the circle has a body.',
            bandProse: {
              success_at_cost: 'The salt line closes the circle, but it uses up the cooking salt, and {actor} eats unsalted food for days.',
              failure: 'The wind blows most of the salt off the line before {actor} finishes the circle.',
            },
          },
          {
            id: 'ward_camp.hold_the_dark_off',
            name: 'Hold the dark off',
            sphere: 'darkness',
            essenceCost: 2,
            forecastDelta: 0.09,
            imageTag: 'generic.dark',
            effectLine: 'Push the night back from the camp\'s edge while they draw the line.',
            bandProse: {
              failure: 'The dark stays back from the camp\'s edge, but {actor} loses track of the line at the picket rope and it fails.',
            },
          },
          {
            id: 'ward_camp.true_the_circle',
            name: 'True the circle',
            sphere: 'order',
            essenceCost: 2,
            forecastDelta: 0.12,
            imageTag: 'generic.ward',
            effectLine: 'Bend the traced path into a perfect round.',
            bandProse: {
              critical_success: 'The circle comes out perfectly round, and every tent and cart in the camp stands inside it.',
              failure: 'The circle comes out perfectly round, but its two ends do not meet, so a gap stays open.',
            },
          },
          {
            id: 'ward_camp.lend_the_line_heat',
            name: 'Lend the line heat',
            sphere: 'energy',
            essenceCost: 2,
            forecastDelta: 0.11,
            imageTag: 'generic.warmth',
            effectLine: 'Warm the traced boundary, so it stays alive after they pass.',
            bandProse: {
              near_miss: 'The warmth fades near the gate before {actor} gets back to it. {actor} traces that stretch a second time before the circle closes.',
              critical_failure: 'The heat dries the traced earth to dust, and the wind blows the line away before moonrise.',
            },
          },
          {
            // Trait-only card: cost 0, the price paid by being this person.
            // Unlocked either by holding the trait or through the template's
            // traitVariant naming it in `addNudgeIds`.
            id: 'ward_camp.walk_it_again',
            name: 'Walk it again',
            requiredTrait: 'trait.core.core_integrity.virtue',
            essenceCost: 0,
            forecastDelta: 0.08,
            imageTag: 'generic.oath',
            effectLine: 'Draw on their integrity, so they trace the whole boundary a second time.',
            bandProse: {
              near_miss: 'On the second walk {actor} finds a gap by the picket rope and closes it with the last of the light.',
            },
          },
        ],
        onSuccess: {
          narrative: 'The circle closes around the camp. {actor} can tell where the boundary runs without looking at it.',
          reputationDelta: 0.02,
        },
        onFailure: {
          narrative: 'The line does not close. A gap is left open where the picket rope crosses it.',
          reputationDelta: -0.01,
        },
      },
      {
        id: 'ward_the_camp.anchor',
        name: 'Anchor the Ward',
        reach: 'star',
        difficulty: UNIVERSAL_DIFFICULTY_BASE + UNIVERSAL_DIFFICULTY_STEP,
        duration: 1,
        purposeLine: 'Give it a root',
        factorLines: [
          { text: 'The sky is open and the stars are out to be read.', polarity: 'for' },
          { text: 'A drawn circle wants a weight, and there is little in the pack.', polarity: 'against' },
        ],
        narrative: 'A traced circle fades by dawn unless it is tied to a heavier thing. {actor} kneels at the north of the line and reaches past the camp for a hold — a star, a vow, the slow turn the sky makes over a sleeping road.',
        successAtCostAfterimage: 'The ward takes root, but {actor} has to give up the ring from {their} hand to anchor it.',
        criticalSuccessAfterimage: 'The ward anchors firmly and lasts past dawn. When rain comes in the morning, the ground inside the circle stays dry.',
        criticalFailureAfterimage: 'The anchor fails and the ward comes apart. {actor} stays kneeling at the line for a long time, and the camp sleeps unprotected.',
        nudges: [
          {
            // Shared generic pool — the `luck` family.
            id: 'ward_camp.a_gap_in_the_wind',
            name: 'Still the wind',
            essenceCost: 1,
            forecastDelta: 0.06,
            imageTag: 'generic.luck',
            effectLine: 'Calm the gusts around them for the length of the work.',
            bandProse: {
              success: 'The calmed wind lets {actor} set the anchor before the next gust comes.',
              near_miss: 'The wind calms only briefly. {actor} sets the anchor just before the next gust hits.',
            },
          },
          {
            id: 'ward_camp.give_it_a_name',
            name: 'Give it a name',
            sphere: 'spirit',
            essenceCost: 2,
            forecastDelta: 0.12,
            imageTag: 'generic.oath',
            effectLine: 'Bind a spoken word to the ward, so the ward resists being moved.',
            bandProse: {
              success_at_cost: 'The spoken name holds the ward down all night, but {actor} loses {their} voice for days after.',
              failure: '{actor} speaks the name, but the ward does not bind to it and slips loose.',
            },
          },
          {
            id: 'ward_camp.set_a_star_over_it',
            name: 'Set a star overhead',
            sphere: 'light',
            essenceCost: 2,
            forecastDelta: 0.10,
            imageTag: 'generic.light',
            effectLine: 'Tie the ward to one point in the sky, so it hangs from that mark all night.',
            bandProse: {
              failure: '{actor} ties the ward to the star too loosely. It slips free before midnight.',
            },
          },
          {
            id: 'ward_camp.let_it_outlast_dawn',
            name: 'Outlast the watch',
            sphere: 'time',
            essenceCost: 2,
            forecastDelta: 0.11,
            imageTag: 'generic.time-slow',
            effectLine: 'Lengthen the ward\'s life, so it keeps working after its maker sleeps.',
            bandProse: {
              critical_success: 'The ward lasts through dawn and through the breaking of camp, and still holds at noon.',
              failure: 'The longer life does not take. The ward fades during the second watch, long before dawn.',
            },
          },
          {
            id: 'ward_camp.let_the_edges_blur',
            name: 'Soften the seam',
            sphere: 'chaos',
            essenceCost: 2,
            forecastDelta: 0.09,
            imageTag: 'generic.dark',
            effectLine: 'Blur the join where the circle closes, so nothing hunting for it can find it.',
            bandProse: {
              near_miss: 'The join blurs only after {actor} goes over it a second time, and then the ward takes hold for the night.',
              critical_failure: 'The blurring spreads past the join and wipes out the traced line. The ward comes apart from the middle.',
            },
          },
        ],
        onSuccess: {
          narrative: 'The ward takes hold for the night. It is strong enough to turn back what creeps into camp in the dark.',
          reputationDelta: 0.03,
        },
        onFailure: {
          narrative: 'The anchor slips free. The ward will fade before midnight, and the camp will lie open for the rest of the night.',
          reputationDelta: -0.01,
        },
      },
    ],
  },
  {
    id: 'encounter.trace_ley_lines',
    // THR-2108: stakes and every line rewritten from scratch to Prose Doctrine v2.
    stakes: {
      goal: 'find where the shifted ley line runs',
      risk: 'sink in a bog and lose the map',
      won: 'followed the ley line and mapped where it runs',
      lost: 'lost the line with no map to show for it',
      lostBadly: 'sank in a bog and lost the map',
    },
    name: 'Trace the Ley Lines',
    locationTypes: [...ALL_LOCATION_SUBTYPES],
    // THR-2108: all eight classes, so each gets a doctrine v2 P1 arrival line. Expands
    // to exactly ALL_LOCATION_SUBTYPES (pinned both ways by settingClasses.test.ts):
    // placement is unchanged.
    settings: SETTING_CLASSES,
    openings: {
      rural: '{name} arrives at {location} and walks out to the old stones in the fields.',
      urban: '{name} arrives at {location} and climbs to the oldest part of the town.',
      stronghold: '{name} reaches {location} and is let up onto the walls.',
      sacred: '{name} arrives at {location} and sits down in the inner yard.',
      arcane: '{name} arrives at {location} and is given the roof for the night.',
      ruin: '{name} reaches the ruins of {location} at dusk.',
      wayside: '{name} stops at {location} for the night, away from the road.',
      battlefield: '{name} reaches {location}, where the army is camped on the old field.',
    },
    reachPrimary: 'veil',
    reachSecondary: 'eye',
    encounterType: 'explore',
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ['tradition_novelty', 'mercy_ruthlessness'],
    steps: [
      {
        id: 'trace_ley_lines.sense',
        name: 'Sense the Current',
        reach: 'veil',
        difficulty: UNIVERSAL_DIFFICULTY_BASE,
        duration: 1,
        narrative: 'Spells cast here have started to fail. Last month a hedge-witch lost her sight trying one. A ley line runs under this ground, and it has moved.\n\n{actor} must find where the line runs now.',
        successAtCostAfterimage: '{actor} feels the pull, but it comes as a hard pain in the head. The headache lasts until dark.',
        criticalSuccessAfterimage: '{actor} feels two lines, not one. They cross under the spot where {actor} sits.',
        criticalFailureAfterimage: 'The line pulls back hard. {actor} falls with a nosebleed and loses the rest of the hour.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['lore', 'wild'] },
        onSuccess: {
          narrative: '{actor} sits still and feels the pull of the line. It runs under this ground, faint but steady.',
          reputationDelta: 0.02,
        },
        onFailure: {
          narrative: '{actor} sits until dark and feels no pull at all. {actor} cannot tell where the line runs.',
          reputationDelta: -0.01,
        },
      },
      {
        id: 'trace_ley_lines.map',
        name: 'Map the Flow',
        reach: 'eye',
        difficulty: UNIVERSAL_DIFFICULTY_BASE + UNIVERSAL_DIFFICULTY_STEP,
        duration: 1,
        narrative: '{actor} can feel the line, but cannot yet say where it goes.\n\n{actor} must follow it across the land and mark its path before the light fails.',
        successAtCostAfterimage: '{actor} follows the line to its end, but the end is far out in open country. Night falls first, and {actor} sleeps out there without a fire.',
        criticalSuccessAfterimage: 'The line ends at an old standing stone. The locals pray there in secret, and they ask {actor} to keep the place quiet.',
        criticalFailureAfterimage: '{actor} follows the line into a bog and sinks to the waist. {actor} crawls out without the map and without a boot.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['journey', 'lore'] },
        onSuccess: {
          narrative: '{actor} follows the line to where it runs strongest and marks its path on a map. Spells cast along it will hold.',
          reputationDelta: 0.03,
          rewardPool: {
            categoryWeights: { condition: 0.3, bestowed_power: 0.5, possession: 0.2 },
            tagFilters: ['#knowledge'],
          },
        },
        onFailure: {
          narrative: '{actor} loses the line halfway and cannot find it again. {actor} has no map to show for the day.',
          reputationDelta: -0.01,
          rewardPool: {
            categoryWeights: { condition: 0.3, bestowed_power: 0.5, possession: 0.2 },
            tagFilters: ['#knowledge'],
          },
        },
      },
    ],
  },

  // ── Heart (2) ─────────────────────────────────────────────────────

  {
    id: 'encounter.local_tales',
    stakes: {
      goal: 'learn the old stories of this land',
      risk: 'repeat the story wrong and be laughed at',
      won: 'learned the old stories of this land',
      lost: 'forgot the names in the stories by morning',
      lostBadly: 'got the story wrong and was laughed at for it',
    },
    name: 'Gather Local Tales',
    locationTypes: [...ALL_LOCATION_SUBTYPES],
    // THR-2105: all eight classes, so each gets a doctrine v2 P1 arrival line. Expands
    // to exactly ALL_LOCATION_SUBTYPES (pinned both ways by settingClasses.test.ts):
    // placement is unchanged.
    settings: SETTING_CLASSES,
    openings: {
      rural: '{name} arrives at {location} in the evening and joins the families at the fire.',
      urban: '{name} arrives at {location} and finds a seat in the oldest tavern there.',
      stronghold: '{name} reaches {location} in the evening, when the old soldiers sit by the hearth.',
      sacred: '{name} arrives at {location}, where the old keepers sit out in the evening.',
      arcane: '{name} arrives at {location} and is shown to the hall where the servants eat.',
      ruin: '{name} makes camp in the ruins of {location} as night falls.',
      wayside: 'Travelling the road, {name} stops for the night at {location}.',
      battlefield: '{name} reaches the camp at {location}, where the old soldiers talk by the fires.',
    },
    reachPrimary: 'heart',
    reachSecondary: 'eye',
    encounterType: 'create',
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ['tradition_novelty', 'loyalty_ambition'],
    secretDiscovery: { onSuccess: true, sourceName: 'tavern_gossip' },
    steps: [
      {
        id: 'local_tales.listen',
        name: 'Listen to the Locals',
        reach: 'heart',
        difficulty: UNIVERSAL_DIFFICULTY_BASE,
        duration: 1,
        narrative: 'The old people here remember a story about this land that is not written down anywhere. Each year fewer of them are left to tell it, and the young have stopped listening.\n\n{actor} has one evening to hear it before moving on.',
        // THR-1634 S1: the missing afterimages and a dealt hand.
        successAtCostAfterimage: 'The locals talk, but only after {actor} buys drinks for everyone there. {actor} spends a day\'s wages on it.',
        criticalSuccessAfterimage: 'An old woman takes a liking to {actor} and tells the story the others will not: a name, and where that person is buried.',
        criticalFailureAfterimage: '{actor} asks one question too many. The locals decide {actor} is a spy, and the keeper asks {them} to leave.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['social', 'presence'] },
        onSuccess: {
          narrative: 'The old people talk freely to {actor}. {actor} hears the whole story, with its names and places.',
          reputationDelta: 0.02,
        },
        onFailure: {
          narrative: 'The old people go quiet when {actor} asks. {actor} hears only scraps of the story.',
          reputationDelta: -0.01,
        },
      },
      {
        id: 'local_tales.record',
        name: 'Commit to Memory',
        reach: 'eye',
        difficulty: UNIVERSAL_DIFFICULTY_BASE + UNIVERSAL_DIFFICULTY_STEP,
        duration: 1,
        narrative: '{actor} has heard the story once. It has many names and places, and {actor} must keep them straight to tell it again. If {actor} tells it wrong, the people who know it will laugh.',
        // THR-1634 S1: the missing afterimages and a dealt hand.
        successAtCostAfterimage: '{actor} keeps the story but mixes up two of the names. {actor} will have to ask again before trusting it.',
        criticalSuccessAfterimage: '{actor} keeps every name and place. Two of the tellings disagree about one name, and {actor} finds out which one is true.',
        criticalFailureAfterimage: '{actor} remembers the story wrong and repeats it in the next village. The people there know the true version and laugh at {actor}.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['lore', 'insight'] },
        onSuccess: {
          narrative: '{actor} fixes the story in mind, with every name and place in order. {actor} can tell it again the way the old people told it.',
          reputationDelta: 0.03,
          rewardPool: {
            categoryWeights: { condition: 0.6, bestowed_power: 0.2, possession: 0.2 },
            tagFilters: ['#knowledge'],
          },
        },
        onFailure: {
          narrative: 'By morning {actor} has forgotten the names in the stories. {actor} cannot retell them properly.',
          reputationDelta: -0.01,
          rewardPool: {
            categoryWeights: { condition: 0.6, bestowed_power: 0.2, possession: 0.2 },
            tagFilters: ['#knowledge'],
          },
        },
      },
    ],
  },
  {
    id: 'encounter.tend_the_weary',
    stakes: {
      goal: 'get a worn-out stranger back on their feet',
      risk: 'make the weary one sick with spoiled food',
      won: 'got the weary one back on their feet',
      lost: 'had too little food to help the weary one stand',
      lostBadly: 'made the weary one sick with spoiled food',
    },
    name: 'Tend the Weary',
    locationTypes: [...ALL_LOCATION_SUBTYPES],
    // THR-2105: all eight classes, so each gets a doctrine v2 P1 arrival line. Expands
    // to exactly ALL_LOCATION_SUBTYPES (pinned both ways by settingClasses.test.ts):
    // placement is unchanged.
    settings: SETTING_CLASSES,
    openings: {
      rural: '{name} arrives at {location} in the late afternoon, as the field hands come in.',
      urban: '{name} arrives at {location} and stops at the well in the main square.',
      stronghold: '{name} reaches the gate of {location} in the late afternoon.',
      sacred: '{name} arrives at {location}, where travelers rest on the steps.',
      arcane: '{name} climbs the long path to {location} and stops at the door to rest.',
      ruin: '{name} reaches the broken walls of {location} late in the day.',
      wayside: 'Travelling the road, {name} stops for a rest at {location}.',
      battlefield: '{name} reaches the camp at {location} as the wounded are carried back from the line.',
    },
    reachPrimary: 'heart',
    reachSecondary: 'star',
    encounterType: 'assist',
    threatRating: 'trivial',
    intrinsicTier: 'background',
    motivations: ['mercy_ruthlessness', 'loyalty_ambition'],
    steps: [
      {
        id: 'tend_the_weary.approach',
        name: 'Offer Comfort',
        reach: 'heart',
        difficulty: UNIVERSAL_DIFFICULTY_BASE,
        duration: 1,
        narrative: 'There {they} find{s} a traveler sitting by the path, too tired to stand. The traveler has walked for days without food and has fallen twice today. Others have passed by without stopping.\n\nThe traveler will not last the night out here without help.',
        // THR-1634 S1: the missing afterimages and a dealt hand.
        successAtCostAfterimage: 'The weary one accepts the comfort and then talks until dark. {actor} loses the evening to it.',
        criticalSuccessAfterimage: 'The weary one accepts the comfort, gives {actor} their name, and says how far they have walked and why.',
        criticalFailureAfterimage: 'The weary one takes the help as pity and shouts at {actor} in front of the other travelers. {actor} is marked as a meddler here.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['presence', 'social'] },
        onSuccess: {
          narrative: 'The traveler lets {actor} help. {actor} gets them sitting up and talking, and they agree to take food.',
          reputationDelta: 0.02,
        },
        onFailure: {
          narrative: 'The traveler pulls away from {actor} and will not talk. {actor} must try again with food instead of words.',
          reputationDelta: -0.01,
        },
      },
      {
        id: 'tend_the_weary.sustain',
        name: 'Share Food and Warmth',
        reach: 'star',
        difficulty: UNIVERSAL_DIFFICULTY_BASE + UNIVERSAL_DIFFICULTY_STEP,
        duration: 1,
        narrative: 'The traveler needs food and warmth more than words. {actor} has little of either to spare. Whatever {actor} gives tonight, {actor} goes without.',
        // THR-1634 S1: the missing afterimages and a dealt hand.
        successAtCostAfterimage: 'The weary one recovers on {actor}\'s own food. {actor} goes hungry that night.',
        criticalSuccessAfterimage: 'The weary one recovers and presses a carved bone keepsake into {actor}\'s hand as thanks.',
        criticalFailureAfterimage: 'The food {actor} shares has turned. The weary one is sicker by morning, and their family blames {actor}.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['labor', 'presence'] },
        onSuccess: {
          narrative: 'The traveler eats and warms up by the fire. By morning they are back on their feet and able to walk on.',
          reputationDelta: 0.03,
          rewardPool: {
            categoryWeights: { possession: 1.0 },
            tagFilters: ['#heart'],
          },
        },
        onFailure: {
          narrative: '{actor} has too little food to make a difference. The traveler is still too weak to stand.',
          reputationDelta: -0.01,
        },
      },
    ],
  },

  // ── Eye (2) ───────────────────────────────────────────────────────

  {
    id: 'encounter.study_surroundings',
    stakes: {
      goal: 'read the land from the high ground',
      risk: 'scare the birds off and take the herders\' blame',
      won: 'read the land and found where the ley runs',
      lost: 'could not find where the ley runs',
      lostBadly: 'scared the birds off and took the herders\' blame',
    },
    name: 'Study the Surroundings',
    locationTypes: [...ALL_LOCATION_SUBTYPES],
    // THR-2105: all eight classes, so each gets a doctrine v2 P1 arrival line. Expands
    // to exactly ALL_LOCATION_SUBTYPES (pinned both ways by settingClasses.test.ts):
    // placement is unchanged.
    settings: SETTING_CLASSES,
    openings: {
      rural: '{name} arrives at {location} in the morning and asks the way to the high ground.',
      urban: '{name} arrives at {location} and climbs to the top of the town wall.',
      stronghold: '{name} reaches {location} and is allowed up onto the tower roof.',
      sacred: '{name} arrives at {location} and climbs to the highest point of its grounds.',
      arcane: '{name} climbs to the top of {location} in the clear morning.',
      ruin: '{name} reaches {location} and climbs the highest of the broken walls.',
      wayside: 'Travelling through the wilds, {name} stops at {location} and climbs the nearest hill.',
      battlefield: '{name} reaches {location} and climbs the ridge above the camp.',
    },
    reachPrimary: 'eye',
    reachSecondary: 'veil',
    encounterType: 'explore',
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ['tradition_novelty', 'mercy_ruthlessness'],
    steps: [
      {
        id: 'study_surroundings.observe',
        name: 'Observe the Terrain',
        reach: 'eye',
        difficulty: UNIVERSAL_DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the mad-lib shape (explore-family batch, survey slice).
        // The two failure lines also carried pre-existing `nothing` (a natural indefinite,
        // enforced at zero in outcome prose) on untokened lines — fixed here per the
        // batch-5 rule that a template being authored gets its whole prose read.
        narrative: 'The herders here say the land around {location} is hard to cross. Paths vanish in it, and one herder lost a whole flock there last spring.\n\n{actor} must learn the land from the high ground before going on.',
        // THR-1634 S1: the missing afterimages and a dealt hand.
        successAtCostAfterimage: '{actor} maps the land, but the climb down in poor light costs {them} a twisted ankle.',
        criticalSuccessAfterimage: '{actor} spots a pass through the hills that the road does not use. It will cut a day off the next journey.',
        criticalFailureAfterimage: '{actor} misreads the ground and takes the wrong path down. {actor} spends the night lost in the scrub.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['insight', 'journey'] },
        onSuccess: {
          narrative: '{actor} maps the land below: the paths, the water and the safe ground. {actor} knows the way on.',
          reputationDelta: 0.02,
        },
        onFailure: {
          narrative: 'Haze hides the land below. {actor} cannot map the paths and must go on without knowing the safe ground.',
          reputationDelta: -0.01,
        },
      },
      {
        id: 'study_surroundings.sense',
        name: 'Read the Deeper Signs',
        reach: 'veil',
        difficulty: UNIVERSAL_DIFFICULTY_BASE + UNIVERSAL_DIFFICULTY_STEP,
        duration: 1,
        narrative: 'The herders say a ley line runs somewhere near here, and that the birds will not land on it. {actor} must find it without scaring the birds off. The herders believe that brings bad luck on the flocks.',
        // THR-1634 S1: the missing afterimages and a dealt hand.
        successAtCostAfterimage: '{actor} learns where the ley line runs, but sitting on it leaves {their} hands numb for a day.',
        criticalSuccessAfterimage: '{actor} finds where the ley line crosses the stream, a place few people know.',
        criticalFailureAfterimage: '{actor} disturbs the place instead of reading it. The birds leave the trees at once, and the local herders blame {actor} for the bad omen.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['lore', 'wild'] },
        onSuccess: {
          narrative: '{actor} finds where the ley line runs, under a hill where no bird lands. {actor} now knows where the power in this land runs.',
          reputationDelta: 0.03,
          rewardPool: {
            categoryWeights: { condition: 0.3, bestowed_power: 0.5, possession: 0.2 },
            tagFilters: ['#knowledge'],
          },
        },
        onFailure: {
          narrative: '{actor} cannot find the ley line. {actor} goes on without knowing where it runs.',
          reputationDelta: -0.01,
          rewardPool: {
            categoryWeights: { condition: 0.3, bestowed_power: 0.5, possession: 0.2 },
            tagFilters: ['#knowledge'],
          },
        },
      },
    ],
  },
  {
    id: 'encounter.decipher_old_markings',
    // THR-2108: stakes and every line rewritten from scratch to Prose Doctrine v2.
    stakes: {
      goal: 'read the old marks on the stone',
      risk: 'misread the marks and call them a curse',
      won: 'read the marks and showed they are no curse',
      lost: 'copied marks they could not read',
      lostBadly: 'misread the marks and called them a curse',
    },
    name: 'Decipher Old Markings',
    locationTypes: [...ALL_LOCATION_SUBTYPES],
    // THR-2108: all eight classes, so each gets a doctrine v2 P1 arrival line. Expands
    // to exactly ALL_LOCATION_SUBTYPES (pinned both ways by settingClasses.test.ts):
    // placement is unchanged.
    settings: SETTING_CLASSES,
    openings: {
      rural: '{name} arrives at {location} in the morning and stops at the old boundary stone by the lane.',
      urban: '{name} arrives at {location} and walks the oldest street, under the town wall.',
      stronghold: '{name} reaches {location} and is let into the old part of the keep.',
      sacred: '{name} arrives at {location} and is shown down to the crypt.',
      arcane: '{name} climbs to {location} and is shown the oldest room at its base.',
      ruin: '{name} reaches the ruins of {location} in the middle of the day.',
      wayside: 'Travelling the road, {name} stops at {location} beside an old stone marker.',
      battlefield: '{name} reaches {location}, where the army has camped around an old standing stone.',
    },
    reachPrimary: 'eye',
    reachSecondary: 'gold',
    encounterType: 'explore',
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ['tradition_novelty', 'loyalty_ambition'],
    steps: [
      {
        id: 'decipher_old_markings.find',
        name: 'Find the Inscriptions',
        reach: 'eye',
        difficulty: UNIVERSAL_DIFFICULTY_BASE,
        duration: 1,
        narrative: 'There {they} find{s} old marks cut into the stone. The people here say the marks are a curse, and a family has already left its home because of them.\n\n{actor} wants to find out what the marks say.',
        successAtCostAfterimage: '{actor} finds the marks, but has to scrape off moss to see them. Part of the cutting comes away with the moss.',
        criticalSuccessAfterimage: '{actor} finds a second set of marks under the first. The stone was cut twice, by two different hands.',
        criticalFailureAfterimage: '{actor} scrapes too hard while cleaning the stone, and a corner breaks off. The marks on that corner are lost.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['insight', 'lore'] },
        onSuccess: {
          narrative: '{actor} cleans the stone and finds every mark on it. There are more marks than anyone here knew about.',
          reputationDelta: 0.02,
        },
        onFailure: {
          narrative: 'Moss and weather have worn the stone smooth. {actor} finds only part of the marks.',
          reputationDelta: -0.01,
        },
      },
      {
        id: 'decipher_old_markings.read',
        name: 'Interpret the Symbols',
        reach: 'gold',
        difficulty: UNIVERSAL_DIFFICULTY_BASE + UNIVERSAL_DIFFICULTY_STEP,
        duration: 1,
        narrative: '{actor} has found the marks, but the letters are old, and few people can read them.\n\n{actor} must work out what they say.',
        successAtCostAfterimage: '{actor} reads the marks, but only after paying an old man a day\'s wages to explain the old words. The marks are a boundary sign, not a curse.',
        criticalSuccessAfterimage: 'The marks are a miner\'s claim that was never worked. {actor} learns where the vein of ore lies.',
        criticalFailureAfterimage: '{actor} reads the marks wrong and tells the people they are a curse. Now they believe it more than before.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['lore', 'craft'] },
        onSuccess: {
          narrative: 'The marks are an old boundary sign, not a curse. {actor} tells the people here, and they stop fearing the stone.',
          reputationDelta: 0.03,
          rewardPool: {
            categoryWeights: { condition: 0.5, bestowed_power: 0.2, possession: 0.3 },
            tagFilters: ['#knowledge'],
          },
        },
        onFailure: {
          narrative: '{actor} cannot read the marks. {actor} copies them onto a scrap of hide to show a scholar later.',
          reputationDelta: -0.01,
          rewardPool: {
            categoryWeights: { condition: 0.5, bestowed_power: 0.2, possession: 0.3 },
            tagFilters: ['#knowledge'],
          },
        },
      },
    ],
  },

  // ── Stone (2) ─────────────────────────────────────────────────────

  {
    id: 'encounter.mend_equipment',
    // THR-2128: stakes and every line rewritten from scratch to Prose Doctrine v2.
    stakes: {
      goal: 'mend the worn gear before more of it breaks',
      risk: 'have the repair break on the road',
      won: 'mended the gear well enough to hold',
      lost: 'packed the broken gear away unmended',
      lostBadly: 'had the repair break on the road the next day',
    },
    name: 'Mend Equipment',
    locationTypes: [...ALL_LOCATION_SUBTYPES],
    // THR-2128: all eight classes, so each gets a doctrine v2 P1 arrival line. Expands
    // to exactly ALL_LOCATION_SUBTYPES (pinned both ways by settingClasses.test.ts):
    // placement is unchanged.
    settings: SETTING_CLASSES,
    openings: {
      rural: '{name} stops at {location} for the day and borrows a bench in a barn.',
      urban: '{name} arrives at {location} and takes a bench in the yard of an inn.',
      stronghold: '{name} reaches {location} and is given a corner of the yard for the day.',
      sacred: '{name} arrives at {location} and is given a bench in the outer yard.',
      arcane: '{name} reaches {location} and is given a table in the lower hall.',
      ruin: '{name} makes camp in the ruins of {location} for the day.',
      wayside: 'Travelling the road, {name} stops at {location} for the day.',
      battlefield: '{name} reaches the camp at {location} and finds a quiet place behind the tents.',
    },
    reachPrimary: 'stone',
    reachSecondary: 'iron',
    encounterType: 'build',
    threatRating: 'trivial',
    intrinsicTier: 'background',
    motivations: ['tradition_novelty', 'courage_prudence'],
    steps: [
      {
        id: 'mend_equipment.assess',
        name: 'Assess the Damage',
        reach: 'stone',
        difficulty: UNIVERSAL_DIFFICULTY_BASE,
        duration: 1,
        narrative: '{actor}\'s gear is worn from the road. A strap broke yesterday, and {actor} lost a whole day of travel to it.\n\n{actor} must find everything that needs mending before more of it breaks.',
        successAtCostAfterimage: '{actor} finds the crack in the haft by testing it, and the crack grows. The haft will be harder to mend now.',
        criticalSuccessAfterimage: '{actor} lays the gear out together and sees why it wears out. Every strap is rubbed on the same side, because the pack has been riding crooked.',
        criticalFailureAfterimage: '{actor} takes a buckle apart and loses its pin. That strap must now be mended without a buckle.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['craft', 'insight'] },
        onSuccess: {
          narrative: '{actor} finds the worst of the damage: a cracked haft and a loose strap.',
          reputationDelta: 0.02,
        },
        onFailure: {
          narrative: 'The damage is worse than {actor} thought. {actor} cannot find all of it, and must start on the parts {actor} can see.',
          reputationDelta: -0.01,
        },
      },
      {
        id: 'mend_equipment.repair',
        name: 'Make Repairs',
        reach: 'iron',
        difficulty: UNIVERSAL_DIFFICULTY_BASE + UNIVERSAL_DIFFICULTY_STEP,
        duration: 1,
        narrative: '{actor} has no proper tools or spare parts here, only cord, wire and a knife.\n\n{actor} must make the repairs with what {actor} has.',
        criticalSuccessAfterimage: 'The repair holds better than the gear did when it was new. While mending it, {actor} learns a stronger knot for the straps, and will use it from now on.',
        criticalFailureAfterimage: 'The repair holds on the bench but breaks the next day on the road. {actor} must stop and mend it again.',
        successAtCostAfterimage: 'The repair holds, but it uses up the last of {actor}\'s cord and wire. The next strap that breaks will have to wait.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['craft', 'labor'] },
        onSuccess: {
          narrative: 'The repair is rough, but it holds when {actor} tests it. The gear will last until {actor} reaches a smith.',
          reputationDelta: 0.03,
        },
        onFailure: {
          narrative: 'The repair does not hold. {actor} packs the broken gear away until {actor} can find better tools.',
          reputationDelta: -0.01,
        },
      },
    ],
  },
  {
    id: 'encounter.shore_up_shelter',
    // THR-2108: stakes and every line rewritten from scratch to Prose Doctrine v2.
    stakes: {
      goal: 'make the old hut safe and dry before night',
      risk: 'split the wall and lose the hut',
      won: 'made the hut dry and slept well',
      lost: 'ran out of timber with the hut no better',
      lostBadly: 'split the wall, and nobody will sleep in the hut now',
    },
    name: 'Shore Up Shelter',
    locationTypes: [...ALL_LOCATION_SUBTYPES],
    // THR-2108: all eight classes, so each gets a doctrine v2 P1 arrival line. Expands
    // to exactly ALL_LOCATION_SUBTYPES (pinned both ways by settingClasses.test.ts):
    // placement is unchanged.
    settings: SETTING_CLASSES,
    openings: {
      rural: '{name} arrives at {location} as a storm comes in over the fields.',
      urban: '{name} arrives at {location} in the rain, and every inn is full.',
      stronghold: '{name} reaches {location} in the rain and is given an old shed against the wall.',
      sacred: '{name} arrives at {location} in the rain and is sent to the pilgrims\' hut.',
      arcane: '{name} arrives at {location} in the rain and is given an old storehouse at the foot of the tower.',
      ruin: '{name} reaches the ruins of {location} as the rain starts.',
      wayside: 'Travelling the road, {name} stops at {location} as the rain starts.',
      battlefield: '{name} reaches {location} in the rain, where the camp is short of tents.',
    },
    reachPrimary: 'stone',
    reachSecondary: 'gold',
    encounterType: 'build',
    threatRating: 'trivial',
    intrinsicTier: 'background',
    motivations: ['tradition_novelty', 'loyalty_ambition'],
    steps: [
      {
        id: 'shore_up_shelter.survey',
        name: 'Survey the Structure',
        reach: 'stone',
        difficulty: UNIVERSAL_DIFFICULTY_BASE,
        duration: 1,
        narrative: 'The only shelter left is an old hut. Its roof leaks, and one wall has started to lean. The last people to sleep there woke up soaked and sick.\n\n{actor} must make the hut safe and dry before night.',
        successAtCostAfterimage: '{actor} finds the rotten beam by putting a foot through it. The ankle swells before the check is done.',
        criticalSuccessAfterimage: 'The walls are sounder than they look. The real danger is a crack up the chimney, and {actor} finds it before the fire is lit.',
        criticalFailureAfterimage: '{actor} leans on the wrong post, and part of the roof comes down. The hut is now open to the rain.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['craft', 'insight'] },
        onSuccess: {
          narrative: '{actor} checks the roof, the walls and the posts. {actor} finds the rotten beam and the loose stones, and knows where to start.',
          reputationDelta: 0.02,
        },
        onFailure: {
          narrative: '{actor} cannot tell which posts hold up the roof. Every part of the hut looks just as weak.',
          reputationDelta: -0.01,
        },
      },
      {
        id: 'shore_up_shelter.reinforce',
        name: 'Reinforce What Matters',
        reach: 'gold',
        difficulty: UNIVERSAL_DIFFICULTY_BASE + UNIVERSAL_DIFFICULTY_STEP,
        duration: 1,
        narrative: '{actor} knows what needs fixing, but has no timber or rope.\n\n{actor} must trade or beg for what the work needs before the light goes.',
        successAtCostAfterimage: 'The hut holds, but the timber came from a neighbour\'s woodpile. The neighbour comes that evening and complains in front of everyone.',
        criticalSuccessAfterimage: 'The timber {actor} gets is old seasoned oak. The hut ends up sounder than when it was first built.',
        criticalFailureAfterimage: 'The wedge {actor} drives in splits the old wall. The hut still stands, but nobody will sleep in it now.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['labor', 'craft'] },
        onSuccess: {
          narrative: '{actor} trades for timber and rope and props up the wall. The hut stays dry, and {actor} sleeps well.',
          reputationDelta: 0.03,
        },
        onFailure: {
          narrative: '{actor} runs out of timber before the work is done. The hut is no better than before, and the rain comes in.',
          reputationDelta: -0.01,
        },
      },
    ],
  },

  // ── Star (2) ──────────────────────────────────────────────────────

  {
    id: 'encounter.commune_with_stars',
    stakes: {
      goal: 'read an omen in the clear night sky',
      risk: 'mistake a warning for good news and spread it',
      won: 'read a thread of fate in the stars',
      lost: 'saw a sign but could not read its meaning',
    },
    name: 'Commune with the Stars',
    locationTypes: [...ALL_LOCATION_SUBTYPES],
    // THR-2105: all eight classes, so each gets a doctrine v2 P1 arrival line. Expands
    // to exactly ALL_LOCATION_SUBTYPES (pinned both ways by settingClasses.test.ts):
    // placement is unchanged.
    settings: SETTING_CLASSES,
    openings: {
      rural: '{name} arrives at {location} at dusk, as the farmers bring the animals in.',
      urban: '{name} arrives at {location} as the lamps are lit along the streets.',
      stronghold: '{name} reaches {location} at nightfall and is given a place on the wall.',
      sacred: '{name} arrives at {location} at dusk, as the keepers close the doors for the night.',
      arcane: '{name} climbs to the top of {location} as the sun goes down.',
      ruin: '{name} makes camp in the ruins of {location} as night falls.',
      wayside: 'Travelling through the wilds, {name} stops for the night at {location}.',
      battlefield: '{name} reaches the camp at {location} after dark, when the fighting has stopped for the day.',
    },
    reachPrimary: 'star',
    reachSecondary: 'veil',
    encounterType: 'create',
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ['tradition_novelty', 'loyalty_ambition'],
    steps: [
      {
        id: 'commune_with_stars.gaze',
        name: 'Read the Sky',
        reach: 'star',
        difficulty: UNIVERSAL_DIFFICULTY_BASE,
        duration: 1,
        narrative: 'The sky is clear tonight for the first time in many nights. The last reader here told everyone the signs were good, and the floods came a month later.\n\nThe people ask {actor} to read the stars and tell them what is coming.',
        // THR-1634 S1: the missing afterimages and a dealt hand.
        successAtCostAfterimage: '{actor} reads the omen, but only by staying out through the cold night. {actor} is worn out the next day.',
        criticalSuccessAfterimage: '{actor} reads the omen in full before dawn. {actor} can tell the people exactly what the sign means.',
        criticalFailureAfterimage: '{actor} reads a warning of death in the stars and cannot put it aside. {actor} is shaken for days.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['lore', 'insight'] },
        onSuccess: {
          narrative: '{actor} finds an omen: the same sign, twice, in the same part of the sky. {actor} knows it is a true sign, but not yet what it means.',
          reputationDelta: 0.02,
        },
        onFailure: {
          narrative: 'Cloud comes in from the west before {actor} can find a clear sign. {actor} has only a glimpse of the omen to work from.',
          reputationDelta: -0.01,
        },
      },
      {
        id: 'commune_with_stars.interpret',
        name: 'Interpret the Omen',
        reach: 'veil',
        difficulty: UNIVERSAL_DIFFICULTY_BASE + UNIVERSAL_DIFFICULTY_STEP,
        duration: 1,
        narrative: '{actor} has the sign but not its meaning. The people are waiting for an answer, and they will act on whatever {actor} tells them. If {actor} reads it wrong, they will prepare for the wrong danger.',
        // THR-1634 S1: the missing afterimages and a dealt hand.
        successAtCostAfterimage: '{actor} works out the omen\'s meaning, but it takes until dawn, and {actor} sleeps through the next day\'s work.',
        criticalSuccessAfterimage: 'The omen names its danger plainly: an early frost. {actor} can warn the farmers before it comes.',
        criticalFailureAfterimage: '{actor} reads the omen as good news and tells the people so. It was a warning, and they blame {actor} when the danger comes.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['lore', 'insight'] },
        onSuccess: {
          narrative: '{actor} works out the omen: a hard season is coming. The people believe {actor} and start to prepare for it.',
          reputationDelta: 0.03,
          rewardPool: {
            categoryWeights: { condition: 0.3, bestowed_power: 0.5, possession: 0.2 },
            tagFilters: ['#divine'],
          },
        },
        onFailure: {
          narrative: '{actor} cannot work out what the omen means. {actor} tells the people the truth: there is a sign, but no answer.',
          reputationDelta: -0.01,
          rewardPool: {
            categoryWeights: { condition: 0.3, bestowed_power: 0.5, possession: 0.2 },
            tagFilters: ['#divine'],
          },
        },
      },
    ],
  },
  {
    id: 'encounter.offer_small_prayer',
    stakes: {
      goal: 'say a prayer at the roadside and wait it out',
      risk: 'get up clinging to an answer of their own making',
      won: 'said the prayer and rose with the next step chosen',
      lost: 'rose no better for the asking',
      lostBadly: 'got up certain of an answer they built themselves',
    },
    name: 'Offer a Small Prayer',
    // THR-1222 — a small prayer is said where the person is when they need to say
    // it, which is mostly not a temple. `sacred` is in the envelope because that is
    // where it is easiest; the other three are where it actually happens.
    settings: ['wayside', 'rural', 'sacred', 'stronghold'],
    openings: {
      wayside: '{name} stops walking at {location} for the length of it, which is all the ceremony there is out here.',
      rural: '{name} steps out of the lamplight at {location} where the yard gives onto the fields.',
      sacred: '{name} finds a corner of {location} that nobody is using and does not light anything.',
      stronghold: '{name} says it on the wall at {location}, under the noise of the yard, where it will not be remarked on.',
    },
    reachPrimary: 'star',
    reachSecondary: 'heart',
    encounterType: 'assist',
    threatRating: 'trivial',
    intrinsicTier: 'background',
    motivations: ['mercy_ruthlessness', 'tradition_novelty'],
    /**
     * THR-838 (WS5 Batch 1) — migrated to the nudge model.
     *
     * Vignette record (checklist step 1; no schema field for these yet):
     *   Motive hooks   — `chance` above all: the roadside encounter, drawn
     *                    because the walking stopped and the sky is right there.
     *                    `choice` for one who keeps the hours. Never `mission`;
     *                    nobody is dispatched to say a private prayer.
     *   Quintessence   — light. Nothing is lost by asking and going unheard;
     *   stakes           what is at stake is the hour and the knee.
     *   Scene tag      — `road.dusk.devotion` (audit tag: place:hamlet ·
     *                    reach:star · situation:encounter).
     *
     * The paired half of `encounter.shrine_offering`: the same act with no
     * shrine to do it at, so the whole rite has to be carried by the person.
     * Both steps sit far under `NUDGE_OFF_REACH_MAX_DIFFICULTY` (0.05 and 0.10
     * against a 0.45 ceiling) — `background` tier is open draw, so most of the
     * roster that meets this holds neither `star` nor `heart` and the hand has
     * to move the forecast for them regardless.
     *
     * Pre-migration detectors: abstraction 1.27, vagueness 1.27, not-X-but-Y 2
     * (the "not a voice, not a vision, but a settling" line, twice over).
     */
    traitVariants: [
      {
        // `core_hope` virtue pole — a seeded Core definition, so the ref is live
        // for `validateTraitRefs()` (checklist step 5's hard constraint).
        traitId: 'trait.core.core_hope.virtue',
        forecastDelta: 0.04,
        difficultyDelta: -0.01,
        factorLine: 'They kneel down already believing the road is not empty.',
        addNudgeIds: ['prayer.expect_an_answer', 'prayer.take_it_on_faith'],
      },
    ],
    /**
     * THR-1222 — the one it is said for. A prayer has a subject even when the subject
     * is elsewhere and will never hear about it, and naming them is what stops this
     * scene being a mood. Class-honest across all four: everywhere has someone absent
     * that somebody is worried about.
     */
    supportBundle: [
      {
        kind: 'actor',
        key: 'the_absent',
        delivery: 'lazy-materialize-on-trigger',
        persistence: 'must-persist',
        supportRole: 'prayer_subject',
        spawnNpcRole: 'wanderer',
        spawnName: 'The One It Is Said For',
      },
    ],
    // Drawn hand, wired as drawn — no swap. A prayer that is answered gives the
    // speaker something to want (`drive`) and somewhere to be (`movement`).
    consequenceDraw: ['drive', 'movement'],
    aftermathConfig: {
      branchOnStep: 0,
      variants: {},
      fallback: {
        overview:
          'It is said, and it takes about as long as it takes. The road is still the road '
          + 'afterwards.',
        changes: [],
        reactions: [
          {
            id: 'prayer.walk_on',
            label: 'Walk on',
            intent: 'It was going to be said whether or not anything came of it.',
            effects: [],
          },
        ],
        byOutcome: {
          critical_success: {
            overview:
              'Something answers. Not in words and not in any way {name} could put to '
              + 'somebody else afterwards, but the shape of it is unmistakable and it is '
              + 'pointing — at a direction, and at a thing worth doing when they get there. '
              + 'They stop being a person on a road and start being a person going somewhere.',
            changes: [
              {
                id: 'prayer.the_answer',
                kind: 'future_hook',
                title: 'The Answer',
                causeClause: 'They asked for nothing in particular and were given something specific',
                detail: 'A direction to walk in, and a reason that will not let go of them.',
                polarity: 'gain',
                category: 'path',
                direction: 'opens',
                stateNoun: { text: 'seed', tooltipId: 'ui.aftermath_seed' },
                concepts: [{ text: 'a reason that will not let go of them' }],
              },
            ],
            reactions: [
              {
                id: 'prayer.go_where_it_points',
                label: 'Go where it points',
                intent: 'There is no arguing with the only clear thing that has happened all year.',
                effects: [
                  {
                    kind: 'assign_ambition',
                    templateId: 'ambition_spread_faith',
                    narrativeHook: 'Something answered a small prayer on a road, and they have not been able to keep quiet about it since.',
                  },
                  { kind: 'condition_attachment', templateId: 'trait.condition.blessed' },
                  {
                    kind: 'agent_relocation',
                    // `away`, not `nearest_settlement`: an answered prayer sends people
                    // somewhere they were not going. The intent tilts existing movement
                    // scoring — it does not teleport — so the journey stays on the map.
                    destination: { kind: 'away', minHexDistance: 3 },
                    mode: 'travel',
                  },
                ],
              },
            ],
          },
          success: {
            overview:
              'Nothing answers, and it helps anyway. The words go out and the weight of the '
              + 'thing they were about is a little further off than it was. {name} walks on '
              + 'toward the nearest place with people in it, which was the sensible plan '
              + 'before and is easier to keep to now.',
            changes: [],
            reactions: [
              {
                id: 'prayer.walk_toward_people',
                label: 'Walk toward people',
                intent: 'Whatever was heard or not heard, the night still has to be spent somewhere.',
                effects: [
                  {
                    kind: 'agent_relocation',
                    destination: { kind: 'nearest_settlement' },
                    mode: 'travel',
                  },
                ],
              },
            ],
          },
          critical_failure: {
            overview:
              'Nothing answers, and this time the nothing has a shape to it. {name} kneels '
              + 'past the point where kneeling was the plan, building an answer out of the '
              + 'wind because getting up without one has become unthinkable. What they get up '
              + 'with is not comfort and will not leave them alone.',
            changes: [
              {
                id: 'prayer.the_shaped_silence',
                kind: 'future_hook',
                title: 'The Shaped Silence',
                causeClause: 'They would not get up until the silence said something, so it did',
                detail: 'An errand nobody set them, that they will not be talked out of.',
                polarity: 'mixed',
                category: 'path',
                direction: 'opens',
                stateNoun: { text: 'seed', tooltipId: 'ui.aftermath_seed' },
                concepts: [{ text: 'will not be talked out of' }],
              },
            ],
            reactions: [
              {
                id: 'prayer.follow_the_silence',
                label: 'Follow the silence',
                intent: 'It is an answer if you decide it is, and that decision has been made.',
                effects: [
                  {
                    kind: 'assign_ambition',
                    templateId: 'ambition_spread_faith',
                    narrativeHook: 'They knelt until the silence gave them an errand, and have been running it ever since.',
                  },
                  {
                    kind: 'agent_relocation',
                    destination: { kind: 'away', minHexDistance: 4 },
                    mode: 'travel',
                  },
                ],
              },
            ],
          },
        },
      },
    },
    steps: [
      {
        id: 'offer_small_prayer.kneel',
        name: 'Find a Quiet Place',
        reach: 'star',
        difficulty: UNIVERSAL_DIFFICULTY_BASE,
        duration: 1,
        purposeLine: 'Quiet the road',
        factorLines: [
          { text: 'The words are old, and {they} learned them before {they} could read.', polarity: 'for' },
          { text: 'The road is loud and has no reason to stop.', polarity: 'against' },
        ],
        narrative: '{actor} goes down on one knee in the dirt at the road\'s edge and asks the road for a sign: which way to walk tomorrow, and what to walk there for.',
        successAtCostAfterimage: '{actor} says the whole prayer and asks for the sign. It takes so long that the carter {actor} walks with drives on without {them}.',
        criticalSuccessAfterimage: 'The road goes quiet around {actor}. {actor} says every word of the prayer clearly and asks for the sign without hurrying.',
        criticalFailureAfterimage: '{actor} loses the words halfway and never asks for the sign. A passing carter laughs at {them}. {actor} stays kneeling, embarrassed.',
        nudges: [
          {
            // Shared generic pool — the `focus` family.
            id: 'prayer.steady_the_breath',
            name: 'Steady the breath',
            essenceCost: 1,
            forecastDelta: 0.06,
            imageTag: 'generic.focus',
            effectLine: 'Slow their breathing, so they settle into the prayer.',
            bandProse: {
              success: 'The slow breathing calms {actor}, and each line of the prayer comes to {them} in order.',
              near_miss: 'The slow breathing lasts until a dog barks behind the hedge. {actor} loses {their} place and starts the prayer over.',
            },
          },
          {
            id: 'prayer.open_the_ear',
            name: 'Open the ear',
            sphere: 'spirit',
            essenceCost: 2,
            forecastDelta: 0.11,
            imageTag: 'generic.blessing',
            effectLine: 'Turn a listening power toward the road, so the prayer is heard.',
            bandProse: {
              success_at_cost: 'A listening power turns toward the road. {actor} feels it come close, and the closeness frightens {them}.',
              failure: 'A listening power turns toward the road, but {actor} never asks for the sign, and it turns away again.',
            },
          },
          {
            id: 'prayer.lend_the_last_light',
            name: 'Lend the last light',
            sphere: 'light',
            essenceCost: 2,
            forecastDelta: 0.09,
            imageTag: 'generic.light',
            effectLine: 'Keep the sun up a little longer, so they need not hurry the words.',
            bandProse: {
              critical_success: 'The sun stays up past its hour, and {actor} says every word without hurrying.',
              near_miss: 'The sun stays up a little longer, then sets. {actor} rushes the last lines of the prayer in the dark.',
            },
          },
          {
            id: 'prayer.stretch_the_pause',
            name: 'Stretch the pause',
            sphere: 'time',
            essenceCost: 2,
            forecastDelta: 0.10,
            imageTag: 'generic.time-slow',
            effectLine: 'Lengthen the silence after each line, so they have room to finish.',
            bandProse: {
              failure: 'The silence after each line runs long, and {actor} spends it unsure what to say next.',
              critical_failure: 'The long silences break up the prayer. {actor} loses the words in the gaps and cannot find them again.',
            },
          },
          {
            id: 'prayer.draw_the_dusk_close',
            name: 'Draw the dusk close',
            sphere: 'darkness',
            essenceCost: 2,
            forecastDelta: 0.08,
            imageTag: 'generic.dark',
            effectLine: 'Gather shadow around them, so nobody on the road sees them kneeling.',
            bandProse: {
              near_miss: 'Shadow hides {actor} from the road. In the dark {actor} loses track of the hour and ends the prayer late.',
            },
          },
          {
            // Trait-only card: cost 0, the price paid by being this person.
            id: 'prayer.expect_an_answer',
            name: 'Expect an answer',
            requiredTrait: 'trait.core.core_hope.virtue',
            essenceCost: 0,
            forecastDelta: 0.08,
            imageTag: 'generic.oath',
            effectLine: 'Draw on their hope, so they pray as if a reply is already coming.',
            bandProse: {
              critical_failure: '{actor} is so sure a reply is coming that {they} stop{s} praying to listen for it, and the words are lost.',
            },
          },
        ],
        onSuccess: {
          narrative: '{actor} says the whole prayer and asks which road to take tomorrow, and what to go there for. {actor} stays kneeling to wait for an answer.',
          reputationDelta: 0.02,
        },
        onFailure: {
          narrative: 'The road is too loud with carts and voices. {actor} loses the words and never asks for the sign, but stays kneeling a while longer.',
          reputationDelta: -0.01,
        },
      },
      {
        id: 'offer_small_prayer.listen',
        name: 'Wait for an Answer',
        reach: 'heart',
        difficulty: UNIVERSAL_DIFFICULTY_BASE + UNIVERSAL_DIFFICULTY_STEP,
        duration: 1,
        purposeLine: 'Wait without filling it',
        factorLines: [
          { text: 'This is not the first wait, and it runs longer than it feels.', polarity: 'for' },
          { text: 'There is work left undone, and it has an hour on it.', polarity: 'against' },
        ],
        narrative: 'Half of praying is shutting up afterward. {actor} stays down, hands still flat, and lets the wait run past the point where it starts to itch.',
        successAtCostAfterimage: '{actor} stays kneeling through a cold rain. {actor} rises soaked to the skin and shivering, but sure of {their} next step.',
        criticalSuccessAfterimage: '{actor} rises from the wait certain of which road to take and what to do at the end of it.',
        criticalFailureAfterimage: 'No answer comes, and {actor} will not get up without one. {actor} makes up an answer in {their} own head and leaves believing it is a true sign.',
        nudges: [
          {
            // Shared generic pool — the `focus` family.
            id: 'prayer.hold_the_quiet',
            name: 'Hold the quiet',
            essenceCost: 1,
            forecastDelta: 0.06,
            imageTag: 'generic.focus',
            effectLine: 'Keep them still on their knees after the words are done.',
            bandProse: {
              success: '{actor} keeps still and silent for the whole wait, and does not cut it short.',
              near_miss: '{actor} keeps still until {their} knee aches too much, and gets up before the wait is over.',
            },
          },
          {
            id: 'prayer.set_the_errand_down',
            name: 'Set the errand down',
            sphere: 'mind',
            essenceCost: 2,
            forecastDelta: 0.10,
            imageTag: 'generic.warmth',
            effectLine: 'Lift tomorrow\'s tasks from their mind while they wait.',
            bandProse: {
              failure: 'With tomorrow\'s tasks gone from {their} mind, {actor} forgets the question too, and waits with no clear request.',
            },
          },
          {
            id: 'prayer.slow_the_pulse',
            name: 'Slow the pulse',
            sphere: 'life',
            essenceCost: 2,
            forecastDelta: 0.09,
            imageTag: 'generic.vigor',
            effectLine: 'Calm their heartbeat, so the noise inside them falls below the road\'s.',
            bandProse: {
              near_miss: '{actor}\'s heartbeat slows, and the road sounds louder for it. The noise of passing carts keeps breaking into the wait.',
            },
          },
          {
            id: 'prayer.keep_the_hour',
            name: 'Keep the hour',
            sphere: 'order',
            essenceCost: 2,
            forecastDelta: 0.11,
            imageTag: 'generic.ward',
            effectLine: 'Give the wait a fixed length, so they know when it ends.',
            bandProse: {
              failure: 'The wait lasts its fixed hour and ends with no answer. {actor} gets up when the hour is over.',
              critical_failure: '{actor} spends the fixed hour counting the time instead of listening, and fills the end of it with an answer of {their} own.',
            },
          },
          {
            id: 'prayer.thin_the_veil',
            name: 'Thin the veil',
            sphere: 'spirit',
            essenceCost: 2,
            forecastDelta: 0.12,
            imageTag: 'generic.light',
            effectLine: 'Draw the other world closer, so less stands between them and an answer.',
            bandProse: {
              success_at_cost: 'The other world comes closer than {actor} wants. {actor} shakes for a long time after the wait.',
              failure: 'The other world comes close, and still no answer comes through it. {actor} gets up shaken and with no reply.',
            },
          },
          {
            // Trait-only card: cost 0, the price paid by being this person.
            id: 'prayer.take_it_on_faith',
            name: 'Take it on faith',
            requiredTrait: 'trait.core.core_hope.virtue',
            essenceCost: 0,
            forecastDelta: 0.08,
            imageTag: 'generic.oath',
            effectLine: 'Let their hope carry the wait, so silence does not discourage them.',
            bandProse: {
              critical_success: '{actor}\'s hope keeps {them} kneeling long after most would stop, and {they} understand{s} {their} path near the end.',
              near_miss: '{actor}\'s hope keeps {them} kneeling past the sensible hour. {actor} gets a stiff, cold knee for the extra time.',
            },
          },
        ],
        onSuccess: {
          narrative: 'The wait calms {actor}, though no voice speaks. {actor} rises with {their} next step chosen.',
          reputationDelta: 0.03,
          rewardPool: {
            categoryWeights: { possession: 1.0 },
            tagFilters: ['#divine'],
          },
        },
        onFailure: {
          narrative: 'No answer comes. Carts rattle past while {actor} waits. {actor} rises no better off than before, shoulders {their} pack, and walks on.',
          reputationDelta: -0.01,
        },
      },
    ],
  },

  // ── Reach-Agnostic (2) ────────────────────────────────────────────
  //
  // These use common reaches but at extra-low difficulty (15 → 20)
  // so any agent passes regardless of capability. True fallbacks.

  {
    id: 'encounter.rest_and_recover',
    stakes: {
      goal: 'find a dry hollow and sleep the night through',
      risk: 'wake with a fever from the cold ground',
      won: 'slept deep and woke renewed',
      lost: 'rose no more rested than when they lay down',
      lostBadly: 'woke with a fever from the cold ground',
    },
    name: 'Rest and Recover',
    locationTypes: [...ALL_LOCATION_SUBTYPES],
    // THR-2105: all eight classes, so each gets a doctrine v2 P1 arrival line. Expands
    // to exactly ALL_LOCATION_SUBTYPES (pinned both ways by settingClasses.test.ts):
    // placement is unchanged.
    settings: SETTING_CLASSES,
    openings: {
      rural: '{name} arrives at {location} after dark, and every barn is already full.',
      urban: '{name} arrives at {location} after dark, too late to find a bed at any inn.',
      stronghold: '{name} reaches {location} after dark, and the gate is shut for the night.',
      sacred: '{name} arrives at {location} after dark, and the doors are closed to travelers.',
      arcane: '{name} arrives at {location} after dark, and no one answers the door.',
      ruin: '{name} reaches the ruins of {location} as night falls.',
      wayside: 'Travelling through the wilds, {name} stops for the night at {location}.',
      battlefield: '{name} reaches {location} after dark, and the camp has no room to spare.',
    },
    reachPrimary: 'heart',
    reachSecondary: 'stone',
    encounterType: 'assist',
    threatRating: 'trivial',
    intrinsicTier: 'background',
    motivations: ['courage_prudence', 'loyalty_ambition'],
    steps: [
      {
        id: 'rest_and_recover.settle',
        name: 'Find Shelter',
        reach: 'heart',
        difficulty: AGNOSTIC_DIFFICULTY_BASE,
        duration: 1,
        narrative: '{actor} has walked for days on little sleep and is close to falling down. Rain is coming, and the ground is already cold.\n\n{actor} needs a dry place out of the wind before the rain starts.',
        // THR-1666 S2: the missing afterimages and a dealt hand.
        successAtCostAfterimage: '{actor} finds a dry hollow, but only after walking an extra hour in the dark. {actor} lies down with sore feet.',
        criticalSuccessAfterimage: '{actor} finds a dry hollow with a spring beside it and dead wood for a fire. {actor} sleeps well and wakes rested.',
        criticalFailureAfterimage: '{actor} settles in a hollow that floods when the rain starts, and spends the night on {their} feet, soaked through.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['wild', 'journey'] },
        onSuccess: {
          narrative: '{actor} finds a dry hollow under a bank, out of the wind, and lies down before the rain starts.',
          reputationDelta: 0.02,
        },
        onFailure: {
          narrative: '{actor} finds no dry place before the rain starts. {actor} lies down wet and cold.',
          reputationDelta: -0.01,
        },
      },
      {
        id: 'rest_and_recover.sleep',
        name: 'Sleep It Off',
        reach: 'stone',
        difficulty: AGNOSTIC_DIFFICULTY_BASE + AGNOSTIC_DIFFICULTY_STEP,
        duration: 1,
        narrative: '{actor} needs a full night\'s sleep to be fit for the road. If {actor} sleeps badly, the cold ground will draw the heat out of {them} by morning.',
        // THR-1666 S2: the missing afterimages and a dealt hand.
        successAtCostAfterimage: '{actor} sleeps, but wakes to find the fire out and the food gone to a fox. {actor} starts the day with nothing to eat.',
        criticalSuccessAfterimage: '{actor} sleeps through the night and wakes before dawn with no ache left from the road.',
        criticalFailureAfterimage: '{actor} wakes in the night with a fever from the cold ground, and starts the day weaker than the one before.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['wild', 'might'] },
        onSuccess: {
          narrative: '{actor} sleeps through the night and wakes rested. {actor} is fit for the road again.',
          reputationDelta: 0.03,
          rewardPool: {
            categoryWeights: { possession: 1.0 },
            tagFilters: ['#heart'],
          },
        },
        onFailure: {
          narrative: '{actor} wakes again and again in the cold. {actor} rises no more rested than when {they} lay down.',
          reputationDelta: -0.01,
        },
      },
    ],
  },
  {
    id: 'encounter.forage_provisions',
    stakes: {
      goal: 'bring back enough roots and water to eat',
      risk: 'drop the load to a boar and spend the evening up a tree',
      won: 'brought back enough roots and water to eat',
      lost: 'came back with half the load and a sore shoulder',
      lostBadly: 'dropped the load to a boar and spent the evening up a tree',
    },
    name: 'Forage for Provisions',
    locationTypes: [...ALL_LOCATION_SUBTYPES],
    // THR-2105: all eight classes, so each gets a doctrine v2 P1 arrival line. Expands
    // to exactly ALL_LOCATION_SUBTYPES (pinned both ways by settingClasses.test.ts):
    // placement is unchanged.
    settings: SETTING_CLASSES,
    openings: {
      rural: '{name} arrives at {location} with an empty pack and walks out past the last field.',
      urban: '{name} arrives at {location} with no coin for food and walks out past the walls.',
      stronghold: '{name} reaches {location}, where the garrison has no food to spare for travelers.',
      sacred: '{name} arrives at {location}, where the keepers have nothing left to give.',
      arcane: '{name} arrives at {location} and goes down to the wild ground below the tower.',
      ruin: '{name} reaches the ruins of {location}, where weeds grow over everything.',
      wayside: 'Travelling through the wilds, {name} stops at {location} with an empty pack.',
      battlefield: '{name} reaches {location}, where the armies have taken every crop nearby.',
    },
    reachPrimary: 'eye',
    reachSecondary: 'stone',
    encounterType: 'explore',
    threatRating: 'trivial',
    intrinsicTier: 'background',
    motivations: ['loyalty_ambition', 'mercy_ruthlessness'],
    steps: [
      {
        id: 'forage_provisions.search',
        name: 'Search the Land',
        reach: 'eye',
        difficulty: AGNOSTIC_DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the mad-lib shape (explore-family batch, survey slice).
        narrative: '{actor}\'s food ran out yesterday, and the last water was bad. Some roots here are good to eat, and some will make a person sick.\n\n{actor} must find enough food and clean water for the next day.',
        // THR-1666 S2: the missing afterimages and a dealt hand.
        successAtCostAfterimage: '{actor} finds roots and clean water, but loses {their} knife in the reeds digging them out.',
        criticalSuccessAfterimage: '{actor} finds wild onion, a clean spring and a hare\'s run. There is food for three days, not one.',
        criticalFailureAfterimage: '{actor} eats a root that looked safe and was not. The day is lost to sickness, and the satchel stays empty.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['wild', 'insight'] },
        onSuccess: {
          narrative: '{actor} finds good roots and a clean spring. There is enough here to eat for another day.',
          reputationDelta: 0.02,
        },
        onFailure: {
          narrative: '{actor} finds only bitter roots and standing water. {actor} must dig harder to bring back enough.',
          reputationDelta: -0.01,
        },
      },
      {
        id: 'forage_provisions.gather',
        name: 'Gather and Carry',
        reach: 'stone',
        difficulty: AGNOSTIC_DIFFICULTY_BASE + AGNOSTIC_DIFFICULTY_STEP,
        duration: 1,
        narrative: 'The roots are deep, and the spring is a long walk from camp. {actor} must dig the food out and carry it back with the water. Wild boar feed on this ground too.',
        // THR-1666 S2: the missing afterimages and a dealt hand.
        successAtCostAfterimage: '{actor} carries the load home, but a strap breaks at the ford and the best of it goes downstream.',
        criticalSuccessAfterimage: '{actor} finishes early and has time for a second trip. {actor} brings home more food than planned.',
        criticalFailureAfterimage: 'A boar has claimed the same patch and charges while {actor} is digging. {actor} drops the load and spends the evening up a tree.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['labor', 'wild'] },
        onSuccess: {
          narrative: '{actor} brings the roots and water back to camp. {actor} eats tonight and has some left for tomorrow.',
          reputationDelta: 0.03,
          rewardPool: {
            categoryWeights: { possession: 1.0 },
            tagFilters: ['#survival'],
          },
        },
        onFailure: {
          narrative: 'The load slips at the stream, and half of it is lost. {actor} comes back with half the food and a sore shoulder.',
          reputationDelta: -0.01,
        },
      },
    ],
  },

  // ─── Additional Universal Encounter Templates (Phase 15 Plan 03) ───
  //
  // 19 new universal templates spanning difficulty 15–70.
  // Use ALL_LOCATION_SUBTYPES to guarantee baseline content at every
  // location type including content deserts (ruins, unexplored_poi, etc.).
  // Narrative text is location-agnostic — {actor} placeholder only.

  // ── Low Difficulty (diff 15–30) — Early-Game ──────────────────────

  {
    id: 'encounter.forage_the_land',
    // THR-2108: stakes and every line rewritten from scratch to Prose Doctrine v2.
    stakes: {
      goal: 'find and dig out a day\'s wild food',
      risk: 'hurt a wrist in a fall and bring home no food',
      won: 'dug out more food than they hoped',
      lost: 'broke the roots in hard ground and lost the day',
      lostBadly: 'hurt a wrist in a fall and brought home no food',
    },
    name: 'Forage the Land',
    locationTypes: [...ALL_LOCATION_SUBTYPES],
    // THR-2108: all eight classes, so each gets a doctrine v2 P1 arrival line. Expands
    // to exactly ALL_LOCATION_SUBTYPES (pinned both ways by settingClasses.test.ts):
    // placement is unchanged.
    settings: SETTING_CLASSES,
    openings: {
      rural: '{name} arrives at {location} late in the season, after the harvest is in.',
      urban: '{name} leaves {location} at dawn and walks out to the common land beyond the walls.',
      stronghold: '{name} leaves {location} at dawn to search the land beyond the walls.',
      sacred: '{name} arrives at {location} and walks out into the woods behind it.',
      arcane: '{name} comes down from {location} at first light to search the hillside.',
      ruin: '{name} reaches the ruins of {location} and searches the overgrown ground around them.',
      wayside: 'Travelling the road, {name} stops at {location} at midday.',
      battlefield: '{name} reaches {location}, where the armies have stripped the land.',
    },
    reachPrimary: 'stone',
    reachSecondary: 'eye',
    encounterType: 'explore',
    threatRating: 'trivial',
    intrinsicTier: 'background',
    motivations: ['preservation_transformation', 'revelation_discretion'],
    steps: [
      {
        id: 'forage_land.look',
        name: 'Read the Terrain',
        reach: 'eye',
        difficulty: AGNOSTIC_DIFFICULTY_BASE,
        duration: 1,
        narrative: '{actor}\'s food is gone, and there is none to buy here. Others have already picked this land over.\n\n{actor} must find a day\'s wild food before dark.',
        successAtCostAfterimage: '{actor} finds good ground, but it takes the whole day. The digging must wait until morning.',
        criticalSuccessAfterimage: '{actor} finds a spring the locals have forgotten, with watercress growing in it.',
        criticalFailureAfterimage: '{actor} misreads the ground and walks into a bog. The day ends with {actor} cold, wet and empty-handed.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['wild', 'insight'] },
        onSuccess: {
          narrative: '{actor} searches the low ground and the stream banks first. {actor} finds roots, greens and a patch of berries.',
          reputationDelta: 0.02,
        },
        onFailure: {
          narrative: '{actor} searches until the light goes and finds only bitter roots. There is too little to eat.',
          reputationDelta: -0.01,
        },
      },
      {
        id: 'forage_land.harvest',
        name: 'Harvest What Is Found',
        reach: 'stone',
        difficulty: AGNOSTIC_DIFFICULTY_BASE + AGNOSTIC_DIFFICULTY_STEP,
        duration: 1,
        narrative: '{actor} has found food, but it lies deep in hard ground.\n\n{actor} must dig it out before dark, with only a stick and bare hands.',
        successAtCostAfterimage: '{actor} gets the roots out, but breaks the digging stick and blisters both hands.',
        criticalSuccessAfterimage: '{actor} digs out the roots and finds an old winter store of nuts and dried apples buried beneath them.',
        criticalFailureAfterimage: 'The bank gives way while {actor} is digging, and {actor} hurts a wrist in the fall. {actor} brings home no food at all.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['labor', 'craft'] },
        onSuccess: {
          narrative: '{actor} digs out the roots and finds a second patch beside the first. {actor} carries home more food than {they} hoped.',
          reputationDelta: 0.03,
          rewardPool: {
            categoryWeights: { possession: 1.0 },
            tagFilters: ['#survival'],
          },
        },
        onFailure: {
          narrative: 'The ground is too hard, and the roots break instead of coming up. {actor} loses the day and brings home only a handful.',
          reputationDelta: -0.01,
        },
      },
    ],
  },

  {
    id: 'encounter.rest_and_reflect',
    stakes: {
      goal: 'make peace with the month before the road starts again',
      risk: 'have the whole month crash in at once',
      won: 'made peace with the month and slept',
      lost: 'gave up on the month and watched the fire',
      lostBadly: 'fought the month all night and rested not at all',
    },
    // THR-1526: a seed target (it re-seeds itself) whose opening stands alone.
    drawable: true,
    name: 'Rest and Reflect',
    // THR-1222 — putting the road down happens wherever the road stops. Kept to the
    // three places a traveller actually sleeps; a temple is somewhere you go *to*,
    // not somewhere you end up because the light went.
    settings: ['wayside', 'rural', 'stronghold'],
    openings: {
      wayside: '{name} sits down at {location} without deciding to, which is how the body says the day is over.',
      rural: '{name} is given the bench by the door at {location} and the last of what was warm.',
      stronghold: '{name} finds the step at {location} where the wall still holds the day\'s heat.',
    },
    reachPrimary: 'heart',
    reachSecondary: 'eye',
    encounterType: 'explore',
    threatRating: 'trivial',
    intrinsicTier: 'background',
    motivations: ['loyalty_ambition', 'courage_prudence'],
    /**
     * THR-838 (WS5 Batch 1) — migrated to the nudge model.
     *
     * Vignette record (checklist step 1; no schema field for these yet):
     *   Motive hooks   — `chance` above all: this is the encounter a mortal
     *                    draws because the day ended, not because anyone sent
     *                    them. `choice` for one who stops on purpose. Never
     *                    `mission`; nobody is dispatched to sit down.
     *   Quintessence   — light. Two gentle steps and no trap. Failing here
     *   stakes           costs a night's recovery, not a limb, and the
     *                    aftermath owes no more than that.
     *   Scene tag      — `camp.night.rest` (audit tag: place:hamlet ·
     *                    reach:heart · situation:encounter).
     *
     * Both steps sit far under `NUDGE_OFF_REACH_MAX_DIFFICULTY` (0.03 and 0.06
     * against a 0.45 ceiling), which is what makes an open-draw hand do
     * anything here — this is background content any mortal can draw, so it
     * cannot be gated to actors who hold `heart`.
     */
    traitVariants: [
      {
        // `core_hope` virtue pole — a seeded Core definition, so the ref is
        // live for `validateTraitRefs()` (checklist step 5's hard constraint).
        traitId: 'trait.core.core_hope.virtue',
        forecastDelta: 0.04,
        difficultyDelta: -0.01,
        factorLine: 'Hopeful, they lie down expecting the morning to be better.',
        addNudgeIds: ['rest_reflect.trust_the_morning'],
      },
    ],
    /**
     * THR-1222 — whoever is sitting the other side of the fire. Reflection with a
     * witness is a different scene from reflection alone: it is the presence of
     * somebody not asking questions that lets the thinking happen.
     */
    supportBundle: [
      {
        kind: 'actor',
        key: 'the_other_one',
        delivery: 'lazy-materialize-on-trigger',
        persistence: 'must-persist',
        supportRole: 'fireside_companion',
        spawnNpcRole: 'wanderer',
        spawnName: 'The One Who Does Not Ask',
      },
    ],
    // Drawn hand, wired as drawn — no swap. What surfaces while resting is a thing
    // that will come back (`story_seed`); what it makes you do is go there (`movement`).
    consequenceDraw: ['story_seed', 'movement'],
    aftermathConfig: {
      branchOnStep: 0,
      variants: {},
      fallback: {
        overview:
          'The day gets put down. Some of it stays down and some of it does not, and which '
          + 'is which is not up to the person doing the putting.',
        changes: [],
        reactions: [
          {
            id: 'rest_reflect.sleep_on_it',
            label: 'Sleep on it',
            intent: 'Tomorrow is a road again either way.',
            effects: [],
          },
        ],
        byOutcome: {
          critical_success: {
            overview:
              'One day comes back whole — not the feeling of it, the thing itself, in order, '
              + 'with the part {name} had been getting wrong in the right place at last. It is '
              + 'unfinished business and now it has an address. The one across the fire watches '
              + 'them work it out and says nothing, which is the useful thing to say.',
            changes: [
              {
                id: 'rest_reflect.the_whole_day',
                kind: 'future_hook',
                title: 'The Whole Day, In Order',
                causeClause: 'They stopped long enough for it to come back the way it happened',
                detail: 'Unfinished business with a place attached to it, and no more excuse for leaving it.',
                polarity: 'mixed',
                category: 'path',
                direction: 'opens',
                stateNoun: { text: 'seed', tooltipId: 'ui.aftermath_seed' },
                concepts: [{ text: 'no more excuse for leaving it' }],
              },
            ],
            reactions: [
              {
                id: 'rest_reflect.go_back_for_it',
                label: 'Go back for it',
                intent: 'It has waited long enough and now it will not stop being there.',
                effects: [
                  {
                    kind: 'encounter_seed',
                    templateId: 'encounter.rest_and_reflect',
                    delayTicks: 36,
                    seedLabel: 'The same day, come back around again',
                    priority: 2,
                  },
                  {
                    kind: 'agent_relocation',
                    destination: { kind: 'away', minHexDistance: 3 },
                    mode: 'travel',
                  },
                ],
              },
            ],
          },
          success: {
            overview:
              'The weight settles. The small grievances sink far enough out of the way that '
              + 'the morning will not start on top of them, which is the whole of what this was '
              + 'for. {name} means to be somewhere with a roof on it by the next night.',
            changes: [],
            reactions: [
              {
                id: 'rest_reflect.make_for_a_roof',
                label: 'Make for a roof',
                intent: 'One night on the ground was the plan. Two is a decision.',
                effects: [
                  {
                    kind: 'agent_relocation',
                    destination: { kind: 'nearest_settlement' },
                    mode: 'travel',
                  },
                ],
              },
            ],
          },
          critical_failure: {
            overview:
              'The stopping is a mistake. Everything that had been kept moving catches up at '
              + 'once and arrives in no order at all, and what {name} gets instead of rest is '
              + 'the whole of it at the same time. It will be back tomorrow night, and the '
              + 'night after, until it is dealt with somewhere other than a fire.',
            changes: [
              {
                id: 'rest_reflect.all_at_once',
                kind: 'future_hook',
                title: 'All At Once',
                causeClause: 'They stopped moving and it all caught up in the same minute',
                detail: 'A thing that will be waiting at every fire until it is answered somewhere else.',
                polarity: 'loss',
                category: 'scar',
                direction: 'opens',
                stateNoun: { text: 'seed', tooltipId: 'ui.aftermath_seed' },
                concepts: [{ text: 'waiting at every fire' }],
              },
            ],
            reactions: [
              {
                id: 'rest_reflect.get_up_and_walk',
                label: 'Get up and walk',
                intent: 'Moving was working. It can go back to working.',
                effects: [
                  {
                    kind: 'encounter_seed',
                    templateId: 'encounter.rest_and_reflect',
                    delayTicks: 12,
                    seedLabel: 'The same night, not yet finished with them',
                    priority: 3,
                  },
                  {
                    kind: 'agent_relocation',
                    destination: { kind: 'away', minHexDistance: 2 },
                    mode: 'travel',
                  },
                ],
              },
            ],
          },
        },
      },
    },
    steps: [
      {
        id: 'rest_reflect.rest',
        name: 'Allow the Rest',
        reach: 'heart',
        difficulty: AGNOSTIC_DIFFICULTY_BASE,
        duration: 1,
        purposeLine: 'Put the road down',
        factorLines: [
          { text: 'The fire is already lit and someone else built it.', polarity: 'for' },
          { text: 'Their boots have not come off in three days.', polarity: 'against' },
          { text: 'Every noise past the firelight sounds like a horse.', polarity: 'against' },
        ],
        narrative: '{actor} has walked since before light. The road is still in {their} legs when {they} sit{s} down against the wall, and the fire is close enough to dry one boot at a time.',
        successAtCostAfterimage: '{actor} sleeps through the night. {They} wake{s} with a stiff shoulder from the cold wall.',
        criticalSuccessAfterimage: '{actor} falls asleep at dusk and does not stir until the birds start. {They} wake{s} fully rested.',
        criticalFailureAfterimage: '{actor} does not sleep at all. {They} sit{s} up all night with {their} back to the wall, watching the dark past the fire.',
        nudges: [
          {
            // Shared generic pool — the `focus` family.
            id: 'rest_reflect.steady_the_breath',
            name: 'Steady the breath',
            essenceCost: 1,
            forecastDelta: 0.06,
            imageTag: 'generic.focus',
            effectLine: 'Ease their breathing until sleep comes.',
            bandProse: {
              success: '{actor}\'s breathing slows, and {they} fall{s} asleep without trouble.',
              near_miss: '{actor}\'s breathing slows, but sleep comes late, after the fire has burned low.',
            },
          },
          {
            id: 'rest_reflect.let_the_ache_out',
            name: 'Loose the ache',
            sphere: 'life',
            essenceCost: 2,
            forecastDelta: 0.10,
            imageTag: 'generic.warmth',
            effectLine: 'Ease the soreness in their legs, so the hard ground stops hurting.',
            bandProse: {
              success_at_cost: 'The soreness leaves {actor}\'s legs, but {their} lower back aches all night instead.',
              failure: 'The soreness leaves {actor}\'s legs, but a blister on {their} heel keeps {them} awake.',
            },
          },
          {
            id: 'rest_reflect.stretch_the_night',
            name: 'Stretch the night',
            sphere: 'time',
            essenceCost: 2,
            forecastDelta: 0.12,
            imageTag: 'generic.time-slow',
            effectLine: 'Lengthen the dark hours, so there is more time to sleep.',
            bandProse: {
              critical_success: 'The night runs long, and {actor} sleeps through all of it. {They} get{s} up in the morning without any pain.',
              failure: 'The night runs long, but {actor} spends the extra hours awake.',
            },
          },
          {
            id: 'rest_reflect.quiet_the_road_behind',
            name: 'Quiet the road behind',
            sphere: 'spirit',
            essenceCost: 2,
            forecastDelta: 0.11,
            imageTag: 'generic.ward',
            effectLine: 'Keep the day\'s troubles out of their dreams.',
            bandProse: {
              near_miss: 'The day\'s troubles stay out of {actor}\'s dreams, though {they} lie{s} awake over them for a while first.',
              critical_failure: '{actor} never falls asleep, so keeping the day\'s troubles out of {their} dreams does no good. Regret over {their} own mistakes keeps {them} up instead.',
            },
          },
          {
            id: 'rest_reflect.bank_the_dark',
            name: 'Bank the dark',
            sphere: 'darkness',
            essenceCost: 2,
            forecastDelta: 0.09,
            imageTag: 'generic.dark',
            effectLine: 'Deepen the shadows round the fire, so there is less out there to watch.',
            bandProse: {
              failure: 'The shadows deepen round the fire, but every sound from the dark still wakes {actor}.',
            },
          },
          {
            // Trait-only card: cost 0, the price paid by being this person.
            // Unlocked either by holding the trait or through the template's
            // traitVariant naming it in `addNudgeIds`.
            id: 'rest_reflect.trust_the_morning',
            name: 'Trust the morning',
            requiredTrait: 'trait.core.core_hope.virtue',
            essenceCost: 0,
            forecastDelta: 0.08,
            imageTag: 'generic.oath',
            effectLine: 'Draw on their hope, so they sleep sure that tomorrow will be kind.',
            bandProse: {
              near_miss: '{actor} worries late into the evening, then falls asleep sure that tomorrow will be kind.',
            },
          },
        ],
        onSuccess: {
          narrative: '{actor} sleeps through the night and wakes rested. The ache of the road is gone from {their} legs.',
          reputationDelta: 0.02,
        },
        onFailure: {
          narrative: '{actor} cannot stay asleep and wakes again and again before midnight. In the morning {they} get{s} up stiffer and more tired than before.',
          reputationDelta: -0.01,
        },
      },
      {
        id: 'rest_reflect.reflect',
        name: 'Sit with What Has Passed',
        reach: 'eye',
        difficulty: AGNOSTIC_DIFFICULTY_BASE + AGNOSTIC_DIFFICULTY_STEP,
        duration: 1,
        purposeLine: 'Count the road back',
        factorLines: [
          { text: 'A whole night of firelight and no one asking for {them}.', polarity: 'for' },
          { text: 'Most of the last month happened on no sleep.', polarity: 'against' },
        ],
        narrative: 'Where has {actor} actually been? {they} walk{s} the last month back in {their} head, one stop at a time, starting from the fire and going backward.',
        successAtCostAfterimage: '{actor} finds the choice that went wrong this month. {They} see{s} that the mistake was {their} own.',
        criticalSuccessAfterimage: '{actor} remembers the whole month in order and sees clearly what went right and what went wrong.',
        criticalFailureAfterimage: '{actor} goes over the month until the days get mixed up. By morning {they} cannot say what happened when.',
        nudges: [
          {
            // Shared generic pool — the `luck` family.
            id: 'rest_reflect.a_stray_recollection',
            name: 'Remember one day',
            essenceCost: 1,
            forecastDelta: 0.06,
            imageTag: 'generic.luck',
            effectLine: 'Bring a single past stop back to them, whole and clear.',
            bandProse: {
              success: 'One afternoon on the road comes back to {actor} clearly, and the rest of that week comes back with it.',
              near_miss: 'One afternoon comes back to {actor} clearly. From it, {actor} works out the rest of the month by dawn.',
            },
          },
          {
            id: 'rest_reflect.hold_the_order',
            name: 'Hold the order',
            sphere: 'mind',
            essenceCost: 2,
            forecastDelta: 0.13,
            imageTag: 'generic.memory',
            effectLine: 'Keep the month\'s stops in sequence in their mind.',
            bandProse: {
              success_at_cost: 'The month stays in order, so {actor} cannot skip the part {they} want{s} to forget.',
              failure: 'The first weeks stay in order, but {actor} loses the order of the last ones.',
            },
          },
          {
            id: 'rest_reflect.turn_the_coal',
            name: 'Turn the coal',
            sphere: 'light',
            essenceCost: 2,
            forecastDelta: 0.10,
            imageTag: 'generic.light',
            effectLine: 'Brighten the fire, so they have light to think by.',
            bandProse: {
              critical_success: 'The fire burns bright all night, and by the time it dies {actor} understands the whole month.',
              failure: 'The fire burns bright, but {actor} only thinks about the people {they} keep{s} trying to forget.',
            },
          },
          {
            id: 'rest_reflect.let_the_weight_settle',
            name: 'Settle the weight',
            sphere: 'entropy',
            essenceCost: 2,
            forecastDelta: 0.11,
            imageTag: 'generic.decay',
            effectLine: 'Sink the small grievances out of their way, so the large ones stand clear.',
            bandProse: {
              near_miss: 'The small grievances fade. {actor} finds the large one only near dawn.',
              critical_failure: '{actor} has been marking the days of the month by their small grievances. With those gone, {they} lose{s} track of which day was which.',
            },
          },
          {
            id: 'rest_reflect.name_the_dead',
            name: 'Name the dead',
            sphere: 'spirit',
            essenceCost: 2,
            forecastDelta: 0.09,
            imageTag: 'generic.blessing',
            effectLine: 'Bring every lost companion to mind, so the count comes out honest.',
            bandProse: {
              failure: '{actor} names every lost companion {they} can remember. At dawn {they} remember{s} others {they} left out.',
            },
          },
        ],
        onSuccess: {
          narrative: '{actor} remembers the month back to its start and finds the one choice that shaped the rest of it.',
          reputationDelta: 0.03,
          rewardPool: {
            categoryWeights: { possession: 1.0 },
            tagFilters: ['#heart'],
          },
        },
        onFailure: {
          narrative: '{actor} cannot keep the month in order. {They} give{s} up and spend{s} the rest of the night looking at the fire.',
          reputationDelta: -0.01,
        },
      },
    ],
  },

  {
    id: 'encounter.local_gossip',
    stakes: {
      goal: 'earn the account the talkers keep from strangers',
      risk: 'believe an account made up to fool them',
      won: 'was trusted with the account the talkers keep to themselves',
      lost: 'heard only what the locals tell everyone',
      lostBadly: 'believed an account made up to fool them',
    },
    name: 'Local Gossip',
    locationTypes: [...ALL_LOCATION_SUBTYPES],
    // THR-2105: all eight classes, so each gets a doctrine v2 P1 arrival line. Expands
    // to exactly ALL_LOCATION_SUBTYPES (pinned both ways by settingClasses.test.ts):
    // placement is unchanged.
    settings: SETTING_CLASSES,
    openings: {
      rural: '{name} arrives at {location} in the evening, when the day\'s work is done.',
      urban: '{name} arrives at {location} and takes a seat in a busy tavern.',
      stronghold: '{name} reaches {location} in the evening, when the garrison is off duty.',
      sacred: '{name} arrives at {location} as the pilgrims settle for the evening.',
      arcane: '{name} arrives at {location}, where the servants eat together after dark.',
      ruin: '{name} reaches {location} and finds scavengers camped in the old walls.',
      wayside: 'Travelling the road, {name} stops for the evening at {location}.',
      battlefield: '{name} reaches the camp at {location} as the soldiers gather round the fires.',
    },
    reachPrimary: 'heart',
    reachSecondary: 'shadow',
    encounterType: 'explore',
    threatRating: 'trivial',
    intrinsicTier: 'background',
    motivations: ['loyalty_ambition', 'honesty_cunning'],
    secretDiscovery: { onSuccess: true, sourceName: 'tavern_gossip' },
    steps: [
      {
        id: 'local_gossip.listen',
        name: 'Find the Talkers',
        reach: 'heart',
        difficulty: AGNOSTIC_DIFFICULTY_BASE,
        duration: 1,
        // THR-1101 (batch 13, hearsay slice).
        narrative: 'A group of old talkers here hears everything that happens in {location}. Something happened this season that they will not tell strangers. The last outsider who asked about it was sent away with a lie.\n\n{actor} must win the talkers\' trust before they will say anything true.',
        // THR-1667 S3: the missing afterimages and a dealt hand.
        successAtCostAfterimage: 'The talkers take {actor} in, but only after {actor} buys drinks for the whole table all evening. {actor} learns a lot and leaves with an empty purse.',
        criticalSuccessAfterimage: 'The oldest of the talkers takes a liking to {actor}. She tells the stories the others leave out, including the ones about her own family.',
        criticalFailureAfterimage: '{actor} laughs at a story about a drunk, and the drunk\'s son is sitting among the talkers. The talk stops, and nobody tells {actor} anything after that.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['social', 'presence'] },
        onSuccess: {
          narrative: 'The talkers make room for {actor} and start telling stories. They do not trust {actor} yet, but they are talking.',
          reputationDelta: 0.02,
        },
        onFailure: {
          narrative: 'The talkers keep to themselves and ignore {actor}. {actor} must work harder to be let in.',
          reputationDelta: -0.01,
        },
      },
      {
        id: 'local_gossip.sort',
        name: 'Sort the True from the Embellished',
        reach: 'shadow',
        difficulty: AGNOSTIC_DIFFICULTY_BASE + AGNOSTIC_DIFFICULTY_STEP,
        duration: 1,
        narrative: 'The talkers tell {actor} many versions of the story. Most are made up, or changed each time they are told. Only one is true, and the talkers keep that one for people they trust.',
        // THR-1667 S3: the missing afterimages and a dealt hand.
        successAtCostAfterimage: '{actor} finds the true account, but asks too many questions to get it. The talkers grow wary and stop talking to {them}.',
        criticalSuccessAfterimage: 'One talker tells {actor} the true account and more besides: two families here have an old quarrel that neither will speak of.',
        criticalFailureAfterimage: '{actor} believes the wrong account. One of the talkers made it up to fool {actor}, and {actor} repeats it as true.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['insight', 'shadow'] },
        onSuccess: {
          narrative: 'Late in the evening, one of the talkers tells {actor} the true account. {actor} now knows what the locals keep from strangers.',
          reputationDelta: 0.03,
          rewardPool: {
            categoryWeights: { possession: 1.0 },
            tagFilters: ['#heart'],
          },
        },
        onFailure: {
          narrative: 'No one trusts {actor} with the true account. {actor} leaves knowing only what the locals tell everyone.',
          reputationDelta: -0.01,
        },
      },
    ],
  },

  {
    id: 'encounter.tend_to_wounds',
    stakes: {
      goal: 'set the broken arm before the swelling closes',
      risk: 'lose the patient to a wound under his belt',
      won: 'set the broken arm, and he slept',
      lost: 'bound the arm as it lay, out of true for life',
      lostBadly: 'lost him to the wound under his belt',
    },
    name: 'Tend to Wounds',
    // THR-1222 — wider than the other two camp scenes, and honestly so: a hurt body
    // gets worked on wherever it is when someone competent reaches it. The camp, the
    // steading kitchen, the fort's back room, and the temple — which keeps the only
    // people in most of this world who do this for a living.
    settings: ['wayside', 'rural', 'stronghold', 'sacred'],
    openings: {
      wayside: '{name} clears a flat place by the fire at {location}, because the ground is what there is.',
      rural: '{name} is given the kitchen table at {location} and the good lamp without being asked twice.',
      stronghold: '{name} takes the back room at {location}, where the noise of the yard does not reach.',
      sacred: '{name} is shown to the side chamber at {location}, where this has been done before and the floor drains.',
    },
    reachPrimary: 'eye',
    reachSecondary: 'heart',
    encounterType: 'assist',
    threatRating: 'trivial',
    intrinsicTier: 'background',
    motivations: ['mercy_ruthlessness', 'revelation_discretion'],
    /**
     * THR-838 (WS5 Batch 1) — migrated to the nudge model.
     *
     * Vignette record (checklist step 1):
     *   Motive hooks   — `chance` (the hurt arrive where {actor} happens to be)
     *                    and `choice` (a mortal who goes toward them). `mission`
     *                    where a guild or a lord sends a hand after a bad day.
     *   Quintessence   — moderate on step two and asymmetric: the erosion here
     *   stakes           is watching someone lose a limb {they} could have kept,
     *                    which the failure prose owes plainly.
     *   Scene tag      — `sickroom.table.wounded` (audit tag: place:hamlet ·
     *                    reach:eye · situation:encounter).
     */
    traitVariants: [
      {
        traitId: 'trait.core.core_warmth.virtue',
        forecastDelta: 0.05,
        difficultyDelta: -0.02,
        factorLine: 'Warm, {they} get{s} a hand on the man before asking him anything.',
        addNudgeIds: ['tend_wounds.hold_them_still'],
      },
    ],
    /**
     * THR-1222 — the patient. This is the one encounter of the six where the second
     * person is not optional scenery: there is no tending without someone to tend.
     * `must-persist` because the knowledge below is *about* them and the debt of
     * having been put back together outlives the scene.
     */
    supportBundle: [
      {
        kind: 'actor',
        key: 'patient',
        delivery: 'lazy-materialize-on-trigger',
        persistence: 'must-persist',
        supportRole: 'tended_patient',
        spawnNpcRole: 'wanderer',
        spawnName: 'The One Who Was Carried In',
      },
    ],
    // Drawn hand, wired as drawn — no swap. `possession` lands as the pouch that
    // gets left behind; `knowledge` as what a body tells you about where it has been.
    consequenceDraw: ['possession', 'knowledge'],
    aftermathConfig: {
      branchOnStep: 0,
      variants: {},
      fallback: {
        overview:
          'The work is done or it is not, and either way the light gets put out and the '
          + 'room goes back to being a room.',
        changes: [],
        reactions: [
          {
            id: 'tend_wounds.wash_the_hands',
            label: 'Wash the hands',
            intent: 'Whatever happened here, this part is the same.',
            effects: [],
          },
        ],
        byOutcome: {
          critical_success: {
            overview:
              'Everything that had to come out came out, and what went back together went '
              + 'back the way it was built. The patient will keep the arm and the use of it. '
              + 'They press their pouch on {name} on the way out and will not hear otherwise — '
              + 'and the state the wound was in said plainly where they had been and what had '
              + 'been happening there.',
            changes: [
              {
                id: 'tend_wounds.the_pouch',
                kind: 'item',
                title: "Herbalist's Pouch",
                causeClause: 'They would not take it back and there was no arguing with them about it',
                detail: 'Dried leaves, crushed roots, and a mortar small enough to carry.',
                polarity: 'gain',
                category: 'boon',
                direction: 'gain',
                stateNoun: { text: "Herbalist's Pouch", entityId: 'reward_tools_instruments_herbalists_pouch', visualKind: 'attachment' },
                concepts: [{ text: 'Dried leaves, crushed roots' }],
              },
            ],
            reactions: [
              {
                id: 'tend_wounds.take_the_pouch',
                label: 'Take the pouch',
                intent: 'Refusing it twice would be the unkind thing.',
                effects: [
                  {
                    kind: 'attachment_grant',
                    templateId: 'reward_tools_instruments_herbalists_pouch',
                  },
                  {
                    kind: 'intelligence',
                    category: 'cultural_knowledge',
                    label: 'What the wound had been doing',
                    detail:
                      'The dirt in it was not road dirt, and it had been bound once already '
                      + 'by somebody who knew a knot this country does not teach.',
                    reliability: 0.85,
                  },
                ],
              },
            ],
          },
          success_at_cost: {
            overview:
              'The patient keeps the arm. Getting there used everything {name} was carrying '
              + 'to use, and there is nothing left in the kit for the next one. It also took '
              + 'most of a night on {name}\'s feet, and that gets paid for tomorrow. What the '
              + 'wound showed while it was open is worth remembering even so.',
            changes: [
              {
                id: 'tend_wounds.worked_through',
                kind: 'trait',
                title: 'Worked Through',
                causeClause: 'They stayed on their feet over the table until it was finished',
                detail: 'Everything since has a lag on it, and will until they sleep properly.',
                polarity: 'loss',
                category: 'scar',
                direction: 'loss',
                stateNoun: { text: 'exhausted', entityId: 'trait.condition.exhausted', visualKind: 'attachment' },
                concepts: [{ text: 'Everything since has a lag on it' }],
              },
            ],
            reactions: [
              {
                id: 'tend_wounds.empty_the_kit',
                label: 'Empty the kit',
                intent: 'The person in front of you is the one you have.',
                effects: [
                  { kind: 'condition_attachment', templateId: 'trait.condition.exhausted' },
                  {
                    kind: 'intelligence',
                    category: 'cultural_knowledge',
                    label: 'What the wound had been doing',
                    detail:
                      'Bound once already, and badly, by somebody working fast in the dark — '
                      + 'which says more about where they came from than they did.',
                    reliability: 0.7,
                  },
                ],
              },
            ],
          },
          failure: {
            overview:
              'It closes badly. It will hold and it will hurt for the rest of a life, and '
              + 'the patient is decent about it, which is worse than if they were not. Nobody '
              + 'in the room learns anything from this except how it went.',
            changes: [],
            reactions: [
              {
                id: 'tend_wounds.put_the_light_out',
                label: 'Put the light out',
                intent: 'There is nothing more to be done tonight by looking at it longer.',
                effects: [],
              },
            ],
          },
          critical_failure: {
            // THR-1222: authored because `check:encounter-live` proved the gap. The
            // deterministic proof run rolls `critical_failure`, fell through to the
            // fallback face, and reported `reward_node` failing — the step promises
            // something persistent and an unauthored band delivered nothing. The band
            // this scene most needed was the one that was missing.
            overview:
              'It goes wrong in the quiet way, where nothing dramatic happens and the '
              + 'breathing just gets further apart. {name} works past the point where working '
              + 'is the thing to do, and then stops, because there is a point past that too. '
              + 'The one who was carried in does not get carried out.',
            changes: [
              {
                id: 'tend_wounds.under_their_hands',
                kind: 'trait',
                title: 'Under Their Hands',
                causeClause: 'They were the last person to try, and trying was not enough',
                detail: 'A face that arrives unasked, at the edge of every quiet hour for a long while.',
                polarity: 'loss',
                category: 'scar',
                direction: 'loss',
                stateNoun: { text: 'grieving', entityId: 'trait.condition.grieving', visualKind: 'attachment' },
                concepts: [{ text: 'arrives unasked' }],
              },
            ],
            reactions: [
              {
                id: 'tend_wounds.close_their_eyes',
                label: 'Close their eyes',
                intent: 'It is the last useful thing there is to do with these hands tonight.',
                effects: [
                  { kind: 'condition_attachment', templateId: 'trait.condition.grieving' },
                  {
                    kind: 'intelligence',
                    category: 'cultural_knowledge',
                    label: 'What the wound had been doing',
                    detail:
                      'Whatever bound it the first time bound it to travel, not to heal — '
                      + 'somebody wanted them moving more than they wanted them alive.',
                    reliability: 0.9,
                  },
                ],
              },
            ],
          },
        },
      },
    },
    steps: [
      {
        id: 'tend_wounds.assess',
        name: 'Assess the Injury',
        reach: 'eye',
        difficulty: AGNOSTIC_DIFFICULTY_BASE,
        duration: 1,
        purposeLine: 'Find the worst wound',
        factorLines: [
          { text: 'The bleeding has slowed enough to see where it starts.', polarity: 'for' },
          { text: 'He will not lie flat and will not say which arm.', polarity: 'against' },
        ],
        narrative: 'They get him onto the table with his coat still on. {actor} cuts the sleeve away first, because the blood on the outside of a coat says one and the blood inside it says another.',
        successAtCostAfterimage: '{actor} finds the break, but only by moving the arm, and the man screams in pain.',
        criticalSuccessAfterimage: '{actor} finds every injury quickly, before the man even stops shouting.',
        criticalFailureAfterimage: '{actor} spends an hour on the arm and never looks under the man\'s belt. The wound there keeps bleeding.',
        nudges: [
          {
            // Shared generic pool — the `focus` family.
            id: 'tend_wounds.steady_the_hands',
            name: 'Steady the hands',
            essenceCost: 1,
            forecastDelta: 0.06,
            imageTag: 'generic.focus',
            effectLine: 'Still the tremor in their fingers, so they read his injuries right.',
            bandProse: {
              success: '{actor}\'s fingers stay steady, and {they} get{s} the coat off without hurting the man more.',
              near_miss: '{actor}\'s fingers stay steady, but the lamp is dim, and the search goes slowly.',
            },
          },
          {
            id: 'tend_wounds.lamp_over_the_table',
            name: 'Light the table',
            sphere: 'light',
            essenceCost: 2,
            forecastDelta: 0.11,
            imageTag: 'generic.light',
            effectLine: 'Brighten the lamp above him, so every wound shows plainly.',
            bandProse: {
              critical_success: 'Under the bright lamp {actor} sees the wound under the man\'s belt as well as the broken arm.',
              failure: 'The bright lamp shows the arm plainly. The wound under the man\'s belt stays covered, and {actor} does not look there.',
            },
          },
          {
            id: 'tend_wounds.slow_the_bleeding',
            name: 'Slow the bleeding',
            sphere: 'life',
            essenceCost: 3,
            forecastDelta: 0.14,
            imageTag: 'generic.warmth',
            effectLine: 'Thicken his blood, so they have time to look properly.',
            bandProse: {
              success_at_cost: 'The man\'s blood thickens long enough for {actor} to look, but the bleeding starts again when {they} move{s} him.',
              failure: 'The arm stops bleeding, but the man keeps getting paler from a wound {actor} has not found.',
            },
          },
          {
            id: 'tend_wounds.quiet_the_room',
            name: 'Quiet the room',
            sphere: 'order',
            essenceCost: 2,
            forecastDelta: 0.10,
            imageTag: 'generic.ward',
            effectLine: 'Hush the people around him, so nobody shouts over his answers.',
            bandProse: {
              near_miss: 'The room goes quiet. The man\'s answers are weak, but {actor} hears enough to find the break.',
              critical_failure: 'The room stays silent, and everyone in it watches {actor} miss the worst wound.',
            },
          },
          {
            id: 'tend_wounds.stop_the_clock',
            name: 'Stop the clock',
            sphere: 'time',
            essenceCost: 2,
            forecastDelta: 0.09,
            imageTag: 'generic.time-slow',
            effectLine: 'Slow the hour, so they have longer to examine him.',
            bandProse: {
              failure: 'The hour slows, but {actor} spends all the extra time on the arm, and the arm is not the worst wound.',
            },
          },
          {
            // Trait-only card: cost 0.
            id: 'tend_wounds.hold_them_still',
            name: 'Hold him still',
            requiredTrait: 'trait.core.core_warmth.virtue',
            essenceCost: 0,
            forecastDelta: 0.08,
            imageTag: 'generic.oath',
            effectLine: 'Draw on their warmth, so he lies calm under their touch.',
            bandProse: {
              near_miss: 'The man lies calm under {actor}\'s hands until the swelling is pressed. He flinches, and that is where {actor} finds the break.',
            },
          },
        ],
        onSuccess: {
          narrative: '{actor} finds the break under the swelling and knows how to set it.',
          reputationDelta: 0.02,
        },
        onFailure: {
          narrative: '{actor} finds the broken arm but misses the wound under the man\'s belt. It keeps bleeding while {they} work{s} on the arm.',
          reputationDelta: -0.01,
        },
      },
      {
        id: 'tend_wounds.treat',
        name: 'Apply the Treatment',
        reach: 'heart',
        difficulty: AGNOSTIC_DIFFICULTY_BASE + AGNOSTIC_DIFFICULTY_STEP,
        duration: 1,
        purposeLine: 'Set it and hold',
        factorLines: [
          { text: 'There is clean linen and a fire to boil water on.', polarity: 'for' },
          { text: 'Setting the arm means holding him down while he fights.', polarity: 'against' },
          { text: 'The only spirits in the house are what he has already drunk.', polarity: 'against' },
        ],
        narrative: 'The bone has to go back before the swelling closes over it. {actor} has two people to hold him, a strip of boiled linen, and the length of time he can stand it.',
        successAtCostAfterimage: '{actor} sets the arm. The man will never use that hand fully again.',
        criticalSuccessAfterimage: '{actor} sets the bone in one clean pull. The man falls asleep before the splint is tied.',
        // THR-1741: a critical failure here is the death the step-1 crit, the
        // aftermath `critical_failure` overview and the stakes `lostBadly` all tell.
        // The crooked arm is the plain `failure` ending (stakes `lost`).
        criticalFailureAfterimage: '{actor} sets the arm while the man grows weaker. He dies of the wound under his belt.',
        nudges: [
          {
            // Shared generic pool — the `strength` family.
            id: 'tend_wounds.one_clean_pull',
            name: 'Pull it clean',
            essenceCost: 1,
            forecastDelta: 0.07,
            imageTag: 'generic.strength',
            effectLine: 'Guide their grip, so the bone goes back in a single motion.',
            bandProse: {
              success: '{actor} pulls once, the bone goes back into place, and the man stops screaming.',
              near_miss: '{actor} pulls once and the bone goes back, but only on the second try at the grip.',
            },
          },
          {
            id: 'tend_wounds.dull_the_pain',
            name: 'Dull the pain',
            sphere: 'spirit',
            essenceCost: 3,
            forecastDelta: 0.15,
            imageTag: 'generic.blessing',
            effectLine: 'Numb his arm, so he stops fighting the people holding him.',
            bandProse: {
              failure: 'The man feels no pain and stops fighting, but the bone still will not go back into place.',
              critical_failure: 'With the arm numb, {actor} can work, but the wound under the man\'s belt has made him too weak. He dies before the splint is tied.',
            },
          },
          {
            id: 'tend_wounds.clean_water',
            name: 'Clean water',
            sphere: 'matter',
            essenceCost: 2,
            forecastDelta: 0.11,
            imageTag: 'generic.matter',
            effectLine: 'Purify the wash, so no rot sets in after the bone is set.',
            bandProse: {
              success_at_cost: 'The wash stays clean and the arm does not rot, but the man gets a fever from his other wound.',
              failure: '{actor} spends so long washing the arm clean that the swelling closes over the break.',
            },
          },
          {
            id: 'tend_wounds.steady_the_lamp_arm',
            name: 'Steady the lamp',
            sphere: 'light',
            essenceCost: 2,
            forecastDelta: 0.09,
            imageTag: 'generic.light',
            effectLine: 'Keep the light fixed over the arm while they work.',
            bandProse: {
              failure: 'The steady lamp shows the break clearly, but the swelling has already closed over it, so {actor} cannot push the bone back.',
            },
          },
          {
            id: 'tend_wounds.hold_the_flesh_closed',
            name: 'Hold the flesh closed',
            sphere: 'life',
            essenceCost: 2,
            forecastDelta: 0.12,
            imageTag: 'generic.vigor',
            effectLine: 'Draw the wound\'s edges together as they bind it.',
            bandProse: {
              critical_success: 'The edges of the cut close under the linen and start to heal within days.',
              failure: 'The cut closes while {actor} binds it, but it opens again under the bandage by evening.',
            },
          },
        ],
        onSuccess: {
          narrative: '{actor} sets the arm and splints it. The man falls asleep before the last knot is tied.',
          reputationDelta: 0.03,
          rewardPool: {
            categoryWeights: { possession: 1.0 },
            tagFilters: ['#healing'],
          },
        },
        onFailure: {
          narrative: 'The bone will not go back into place. {actor} binds the arm as it lies and tells the man\'s wife it will stay crooked.',
          reputationDelta: -0.01,
        },
      },
    ],
  },

  {
    id: 'encounter.scout_the_perimeter',
    stakes: {
      goal: 'close the weak side of the place before light',
      risk: 'leave the gap worse and the watch set light',
      won: 'stopped the gap with stakes and thorn before light',
      lost: 'found the gap and left it open at dawn',
      lostBadly: 'cut the ditch bank open and left the gap worse',
    },
    name: 'Scout the Perimeter',
    // THR-1222 — a perimeter is a thing you walk where there is something inside it
    // worth walking around. Camp, steading, fort. A city's edge belongs to its watch
    // and is not one traveller's circuit.
    settings: ['wayside', 'rural', 'stronghold'],
    openings: {
      wayside: '{name} goes out past the last of the firelight at {location} while there is still a difference between shapes.',
      rural: '{name} takes the field boundary at {location}, which is the only line the place has.',
      stronghold: '{name} walks the ground outside the wall at {location}, where the wall stops being the answer.',
    },
    reachPrimary: 'eye',
    reachSecondary: 'iron',
    encounterType: 'explore',
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ['revelation_discretion', 'courage_prudence'],
    /**
     * THR-838 (WS5 Batch 1) — migrated to the nudge model.
     *
     * Vignette record (checklist step 1):
     *   Motive hooks   — `mission` (posted to walk the line) and `choice` (a
     *                    cautious mortal who wants the ground in {their} head
     *                    before dark). `chance` is thin here and `divine` is
     *                    the god's own hand, which the motive line already says.
     *   Quintessence   — moderate. Step two puts them on the weak approach
     *   stakes           with a billhook in the dark; a critical failure is a
     *                    real injury, and the failure reward pool is weighted
     *                    to conditions to match.
     *   Scene tag      — `perimeter.dusk.watch` (audit tag: place:hamlet ·
     *                    reach:eye · situation:encounter).
     *
     * Difficulties 0.10 and 0.15 — well under `NUDGE_OFF_REACH_MAX_DIFFICULTY`,
     * which an open-draw background template must be.
     */
    traitVariants: [
      {
        traitId: 'trait.core.core_humility.virtue',
        forecastDelta: 0.04,
        difficultyDelta: -0.01,
        factorLine: 'Humble, they walk the line again instead of trusting the first pass.',
        addNudgeIds: ['scout_perimeter.walk_it_twice'],
      },
    ],
    /**
     * THR-1222 — the one who posted the watch, or would have if anyone had thought
     * of it. They are the reason a circuit is a duty rather than a walk, and they are
     * who decides afterwards whether the walker is one of theirs.
     */
    supportBundle: [
      {
        kind: 'actor',
        key: 'watch_setter',
        delivery: 'lazy-materialize-on-trigger',
        persistence: 'must-persist',
        supportRole: 'watch_setter',
        spawnNpcRole: 'lookout',
        spawnName: 'The One Who Sets the Watch',
      },
    ],
    /**
     * Drawn hand, wired as drawn — **no swap**, and the brief's one budgeted swap is
     * not spent here. Its §2c flagged `membership` as the likely trade ("a camp chore
     * granting faction membership reads odd at first") and asked the drafter to author
     * it if a company was in scope. One is: `membership_change` takes a faction
     * *definition* id, not a node id and not a sentinel — `the-beast-in-the-granary`
     * and `toll-of-blades` both author bare `'civic_guard'` / `'mercenary_company'` —
     * so a watch roster is reachable from content. Standing a perimeter watch is
     * exactly how a traveller earns a place on one.
     */
    consequenceDraw: ['membership', 'omen'],
    aftermathConfig: {
      branchOnStep: 0,
      variants: {},
      fallback: {
        overview:
          'The circuit gets walked. What is out there is out there whether or not anybody '
          + 'went and looked, but the going and looking is the difference between knowing and '
          + 'hoping.',
        changes: [],
        reactions: [
          {
            id: 'scout_perimeter.report_it',
            label: 'Report it',
            intent: 'Somebody should hear what the ground looked like.',
            effects: [],
          },
        ],
        byOutcome: {
          critical_success: {
            overview:
              'The circuit is walked twice and the second pass finds what the first one had '
              + 'no reason to look at: the approach nobody had counted, and the fact that it '
              + 'has been used. The one who sets the watch listens to the whole of it and then '
              + 'puts {name} on the roster, which is not a thing that is discussed.',
            changes: [
              {
                id: 'scout_perimeter.on_the_roster',
                kind: 'faction_reputation',
                title: 'On the Roster',
                causeClause: 'They walked it twice and came back with the approach nobody had counted',
                detail: 'A place on the watch, given by someone who does not hand them out.',
                polarity: 'gain',
                category: 'bond',
                direction: 'gain',
                stateNoun: { text: 'reputation with {target}', entityId: '$faction:mercenary_company', visualKind: 'faction', tooltipId: 'ui.reputation_with' },
                concepts: [{ text: 'someone who does not hand them out' }],
              },
            ],
            reactions: [
              {
                id: 'scout_perimeter.take_the_watch',
                label: 'Take the watch',
                intent: 'It is the roster or the road, and the roster comes with a fire.',
                effects: [
                  {
                    kind: 'membership_change',
                    factionId: 'mercenary_company',
                    op: 'join',
                    chronicle: true,
                  },
                  {
                    kind: 'emit_omen',
                    category: 'cultural',
                    intensity: 0.15,
                    durationTicks: 24,
                    narrativeHook: 'Somebody walked a perimeter properly and found the way in, and the people who use that way have not heard yet.',
                    scope: { kind: 'global' },
                  },
                ],
              },
            ],
          },
          success: {
            overview:
              'The line is clean. Nothing has crossed it that should not have, and {name} can '
              + 'say so and be believed, which is worth more than the walk took. The watch is '
              + 'set differently tonight on the strength of it.',
            changes: [],
            reactions: [
              {
                id: 'scout_perimeter.set_the_watch',
                label: 'Set the watch',
                intent: 'A clean report is still a report, and it changes where people stand.',
                effects: [
                  {
                    kind: 'membership_change',
                    factionId: 'mercenary_company',
                    op: 'rank_delta',
                    rankDelta: 0.05,
                  },
                ],
              },
            ],
          },
          critical_failure: {
            overview:
              'The circuit gets walked and comes back with the wrong answer said confidently. '
              + 'The line is called clean and it is not, and the watch is set light on the '
              + 'strength of that. Whatever uses the approach tonight will find it exactly as '
              + 'open as {name} said it was closed.',
            changes: [
              {
                id: 'scout_perimeter.the_wrong_all_clear',
                kind: 'faction_reputation',
                title: 'The Wrong All-Clear',
                causeClause: 'They called the line clean and the watch was set light on it',
                detail: 'A word given to people who acted on it, and it was not worth acting on.',
                polarity: 'loss',
                category: 'scar',
                direction: 'loss',
                stateNoun: { text: 'reputation with {target}', entityId: '$faction:mercenary_company', visualKind: 'faction', tooltipId: 'ui.reputation_with' },
                concepts: [{ text: 'not worth acting on' }],
              },
            ],
            reactions: [
              {
                id: 'scout_perimeter.stand_by_the_report',
                label: 'Stand by the report',
                intent: 'Taking it back now would not un-set the watch.',
                effects: [
                  {
                    kind: 'membership_change',
                    factionId: 'mercenary_company',
                    op: 'rank_delta',
                    rankDelta: -0.1,
                  },
                  {
                    kind: 'emit_omen',
                    category: 'doom_echo',
                    intensity: 0.2,
                    durationTicks: 18,
                    narrativeHook: 'A perimeter was called clean that was not, and something is going to walk in through the gap on the strength of it.',
                    scope: { kind: 'global' },
                  },
                ],
              },
            ],
          },
        },
      },
    },
    steps: [
      {
        id: 'scout_perimeter.map',
        name: 'Map the Approaches',
        reach: 'eye',
        difficulty: UNIVERSAL_DIFFICULTY_BASE + 5,
        duration: 1,
        purposeLine: 'Walk the ground',
        factorLines: [
          { text: 'The ditch on the north side has been dry for a month.', polarity: 'for' },
          { text: 'Thorn scrub covers the whole eastern slope to head height.', polarity: 'against' },
          { text: 'Light goes off the western wall an hour before dusk.', polarity: 'against' },
        ],
        narrative: '{actor} walks the outside edge of the place, hand on the wall where there is wall. Where a man could come up unseen, {they} stop{s} and look{s} back at the roofs to see what he would see.',
        successAtCostAfterimage: '{actor} walks the whole circuit and marks every approach. The thorn on the east slope cuts {their} legs, and {they} limp{s} back inside.',
        criticalSuccessAfterimage: '{actor} walks the whole circuit in one pass and finds every approach. Two of them were never marked before, and fresh tracks show that one is in use.',
        criticalFailureAfterimage: '{actor} gets lost in the thorn scrub and comes out past the ditch after dark. {They} find{s} the thin stretch of wall on the west side, but {they} never see{s} the open path up the east slope and call{s} the rest of the line clean.',
        nudges: [
          {
            // Shared generic pool — the `light` family.
            id: 'scout_perimeter.hold_the_last_light',
            name: 'Hold the last light',
            essenceCost: 1,
            forecastDelta: 0.07,
            imageTag: 'generic.light',
            effectLine: 'Delay the sunset, so more of the ground stays in view.',
            bandProse: {
              success: 'The sunset comes late, and {actor} has daylight on the ditch for the whole circuit.',
              near_miss: 'The sunset comes late, but the extra light falls on ground {actor} has already walked.',
            },
          },
          {
            id: 'scout_perimeter.still_the_scrub',
            name: 'Still the scrub',
            sphere: 'life',
            essenceCost: 2,
            forecastDelta: 0.11,
            imageTag: 'generic.matter',
            effectLine: 'Flatten the brush on the hardest slope, so they can see through it.',
            bandProse: {
              success_at_cost: 'The thorn on the east slope lies flat while {actor} crosses it, then springs back and cuts {their} legs on the way out.',
              failure: 'The thorn on the east slope lies flat, but the bare ground shows {actor} no path, and the approach stays hidden.',
            },
          },
          {
            id: 'scout_perimeter.read_the_prints',
            name: 'Read the prints',
            sphere: 'mind',
            essenceCost: 2,
            forecastDelta: 0.13,
            imageTag: 'generic.memory',
            effectLine: 'Make the earth show who has walked on it.',
            bandProse: {
              critical_success: 'The earth in the ditch shows fresh prints, and {actor} learns from them that one man uses this approach at night.',
              failure: 'The earth in the ditch shows prints, but they are all weeks old, and {actor} takes the approach for unused.',
            },
          },
          {
            id: 'scout_perimeter.carry_the_sound',
            name: 'Carry the sound',
            sphere: 'energy',
            essenceCost: 2,
            forecastDelta: 0.10,
            imageTag: 'generic.rumor',
            effectLine: 'Bring the noises beyond the wall to their ears.',
            bandProse: {
              near_miss: '{actor} hears a latch on the far gate and goes back to check it. It is the last approach {they} mark{s}.',
              critical_failure: 'Every sound beyond the wall reaches {actor} at once, and {they} cannot tell where any of them come from.',
            },
          },
          {
            id: 'scout_perimeter.settle_the_dust',
            name: 'Settle the dust',
            sphere: 'matter',
            essenceCost: 2,
            forecastDelta: 0.09,
            imageTag: 'generic.dark',
            effectLine: 'Hush their footsteps, so nothing gives away where they walk.',
            bandProse: {
              failure: '{actor} walks without a sound, but the dogs smell {them} and bark at every corner, so {they} cannot stop to look closely.',
            },
          },
          {
            // Trait-only card: cost 0.
            id: 'scout_perimeter.walk_it_twice',
            name: 'Walk it twice',
            requiredTrait: 'trait.core.core_humility.virtue',
            essenceCost: 0,
            forecastDelta: 0.08,
            imageTag: 'generic.oath',
            effectLine: 'Draw on their humility, so they check every approach a second time.',
            bandProse: {
              near_miss: 'On the second pass {actor} finds the gap in the scrub, but the second pass uses up the last of the daylight.',
            },
          },
        ],
        onSuccess: {
          narrative: '{actor} walks the whole circuit and marks every approach, including two that no one had marked before.',
          reputationDelta: 0.03,
        },
        onFailure: {
          narrative: 'The thorn scrub and the ditch slow {actor} down. {They} check{s} three sides of the place, but the fourth side is too dark to see.',
          reputationDelta: -0.01,
        },
      },
      {
        id: 'scout_perimeter.report',
        name: 'Act on What Was Found',
        reach: 'iron',
        difficulty: UNIVERSAL_DIFFICULTY_BASE + UNIVERSAL_DIFFICULTY_STEP + 5,
        duration: 1,
        purposeLine: 'Close the weak side',
        factorLines: [
          { text: 'The smith has cut thorn stakes before and knows the length.', polarity: 'for' },
          { text: 'Everyone who could swing a billhook is already asleep.', polarity: 'against' },
        ],
        narrative: 'Knowing where the wall is thin does nothing by itself. {actor} has one night, whoever will get up, and whatever is stacked behind the smithy.',
        successAtCostAfterimage: '{actor} stops the gap before light, but uses the timber meant for the byre roof to do it. The byre stays open to the rain.',
        criticalSuccessAfterimage: '{actor} sets stakes in the ditch and drags thorn across the slope by midnight. A boy keeps watch from a roof for the rest of the night.',
        criticalFailureAfterimage: '{actor} works on the gap until dawn and cuts through the ditch bank. At first light the gap is wider and more open than before.',
        nudges: [
          {
            // Shared generic pool — the `strength` family.
            id: 'scout_perimeter.one_more_pull',
            name: 'Steady the arms',
            essenceCost: 1,
            forecastDelta: 0.07,
            imageTag: 'generic.strength',
            effectLine: 'Lend strength to their shoulders, so they last until the work is done.',
            bandProse: {
              success: '{actor} sets every stake before {their} arms give out.',
              near_miss: '{actor}\'s arms last, and the final stake goes into the ditch as the sky turns grey.',
            },
          },
          {
            id: 'scout_perimeter.wake_the_willing',
            name: 'Wake the willing',
            sphere: 'order',
            essenceCost: 2,
            forecastDelta: 0.12,
            imageTag: 'generic.oath',
            effectLine: 'Rouse enough of the town to help, so there are hands for the work.',
            bandProse: {
              success_at_cost: 'Enough people get up to help. Two of them are hurt in the work and cannot go to the fields tomorrow.',
              failure: 'Many people get up to help, but none of them knows how to cut a stake, and the work goes too slowly.',
            },
          },
          {
            id: 'scout_perimeter.set_the_timber_true',
            name: 'Set the timber true',
            sphere: 'matter',
            essenceCost: 2,
            forecastDelta: 0.13,
            imageTag: 'generic.ward',
            effectLine: 'Seat each stake firmly, so what goes in stays in.',
            bandProse: {
              critical_success: 'Every stake goes deep into clay, and by midnight the whole ditch is lined with stakes that do not move.',
              failure: 'Setting each stake firmly takes {actor} so long that dawn comes before any stake stands in the gap.',
            },
          },
          {
            id: 'scout_perimeter.keep_the_arms_warm',
            name: 'Keep the arms warm',
            sphere: 'energy',
            essenceCost: 2,
            forecastDelta: 0.10,
            imageTag: 'generic.strength',
            effectLine: 'Stoke the workers\' bodies against the cold, so the pace holds toward dawn.',
            bandProse: {
              failure: 'The workers stay warm and keep their pace all night, but that pace is too slow to close the gap by dawn.',
            },
          },
          {
            id: 'scout_perimeter.stretch_the_hours',
            name: 'Stretch the hours',
            sphere: 'time',
            essenceCost: 2,
            forecastDelta: 0.11,
            imageTag: 'generic.time-slow',
            effectLine: 'Lengthen the night, so they have more dark to work in.',
            bandProse: {
              near_miss: 'The long night gives {actor} time to set the stakes. The thorn goes across the slope just before light.',
              critical_failure: 'The night runs long, and {actor} spends the extra hours cutting the ditch bank wider.',
            },
          },
        ],
        onSuccess: {
          narrative: '{actor} stops the gap before light. Stakes stand in the ditch, and thorn lies across the slope.',
          reputationDelta: 0.04,
          rewardPool: {
            categoryWeights: { possession: 0.70, condition: 0.20, bestowed_power: 0.10 },
            tagFilters: ['#combat'],
          },
        },
        onFailure: {
          narrative: 'The gap is still open at dawn. {actor} knows where it is but has not closed any of it.',
          reputationDelta: -0.02,
          rewardPool: {
            categoryWeights: { condition: 0.80, possession: 0.20 },
            tagFilters: ['#combat'],
          },
        },
      },
    ],
  },

  // ── Moderate Difficulty (diff 35–50) — Mid-Game Universal ─────────

  {
    id: 'encounter.barter_with_travelers',
    // THR-2108: stakes and every line rewritten from scratch to Prose Doctrine v2.
    stakes: {
      goal: 'trade with the travelers for cloth and food',
      risk: 'call the travelers cheats and have them spread the story',
      won: 'traded with the travelers at a fair price',
      lost: 'watched the travelers leave without a trade',
      lostBadly: 'called the travelers cheats and had them spread the story',
    },
    // THR-1952 S2 — the Means half of this row of the money-encounter outcome table (THR-1872).
    outcomeEffects: {
      critical_success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP_SMALL }],
      success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP_SMALL }],
    },
    name: 'Barter with Travelers',
    locationTypes: [...ALL_LOCATION_SUBTYPES],
    // THR-2108: all eight classes, so each gets a doctrine v2 P1 arrival line. Expands
    // to exactly ALL_LOCATION_SUBTYPES (pinned both ways by settingClasses.test.ts):
    // placement is unchanged.
    settings: SETTING_CLASSES,
    openings: {
      rural: '{name} arrives at {location} in the afternoon, after a long day on the lanes.',
      urban: '{name} arrives at {location} and goes down to the inn yard by the gate.',
      stronghold: '{name} reaches {location} and waits in the outer yard with the other visitors.',
      sacred: '{name} arrives at {location} on a feast day, when the yard is full of pilgrims.',
      arcane: '{name} climbs to {location} late in the morning.',
      ruin: '{name} stops to rest in the ruins of {location} at midday.',
      wayside: 'Travelling the road, {name} stops for the night at {location}.',
      battlefield: '{name} reaches the camp at {location}, where traders follow the army.',
    },
    reachPrimary: 'gold',
    reachSecondary: 'heart',
    encounterType: 'trade',
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ['asceticism_extravagance', 'loyalty_ambition'],
    steps: [
      {
        id: 'barter_travelers.meet',
        name: 'Make the Approach',
        reach: 'heart',
        difficulty: MODERATE_DIFFICULTY_BASE - 5,
        duration: 1,
        narrative: 'There {they} find{s} a band of travelers resting their mules. They carry cloth, tools and dried food. {actor} needs supplies, and the last trader on the road cheated {them}.\n\nThe travelers are wary of strangers. {actor} must win their trust before they will open their packs.',
        successAtCostAfterimage: 'The travelers agree to trade, but first {actor} must share {their} food with the whole band.',
        criticalSuccessAfterimage: 'The travelers like {actor} at once. They open every pack before {actor} asks.',
        criticalFailureAfterimage: '{actor} reaches for a pack too soon, and the travelers take {them} for a thief. Their guard draws a knife and stands between {actor} and the goods.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['social', 'presence'] },
        onSuccess: {
          narrative: 'The travelers like {actor} and invite {them} to their fire. They open their packs to show what they carry.',
          reputationDelta: 0.03,
        },
        onFailure: {
          narrative: 'The travelers stay wary of {actor}. They show only a few of their goods and keep the rest packed.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'barter_travelers.deal',
        name: 'Strike the Deal',
        reach: 'gold',
        difficulty: MODERATE_DIFFICULTY_BASE + MODERATE_DIFFICULTY_STEP - 5,
        duration: 1,
        narrative: '{actor} wants a bolt of cloth and a sack of dried food. The travelers ask more than {actor} can pay.\n\n{actor} must settle on a price both sides accept.',
        successAtCostAfterimage: 'The deal closes at the travelers\' price. {actor} gets the cloth and the food, but pays too much for them.',
        criticalSuccessAfterimage: 'The deal closes at a good price. One of the travelers also tells {actor} which roads ahead are safe.',
        criticalFailureAfterimage: '{actor} calls the travelers cheats in the heat of the haggling. They leave at once, and they will tell the story at every stop on their road.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['social', 'journey'] },
        onSuccess: {
          narrative: '{actor} and the travelers agree on a fair price. {actor} pays and leaves with the cloth and the food.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.8, condition: 0.2 },
            tagFilters: ['#trade'],
          },
        },
        onFailure: {
          narrative: 'Neither side will move on the price. The travelers pack up and leave in the morning without a trade.',
          reputationDelta: -0.04,
          rewardPool: {
            categoryWeights: { possession: 0.8, condition: 0.2 },
            tagFilters: ['#trade'],
          },
        },
      },
    ],
  },

  {
    id: 'encounter.defend_against_predators',
    stakes: {
      goal: 'drive the circling predator off',
      risk: 'leave the predator still out there at dusk',
      won: 'drove the circling predator off for the day',
      lost: 'pushed the predator back, still out there at dusk',
    },
    name: 'Defend Against Predators',
    locationTypes: [...ALL_LOCATION_SUBTYPES],
    reachPrimary: 'iron',
    reachSecondary: 'eye',
    encounterType: 'assist',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ['mercy_ruthlessness', 'courage_prudence'],
    favorGeneration: { onSuccess: true, magnitudeRange: [0.2, 0.40], context: 'stood between them and danger' },
    steps: [
      {
        id: 'defend_predators.detect',
        name: 'Detect the Threat',
        reach: 'eye',
        difficulty: MODERATE_DIFFICULTY_BASE,
        duration: 1,
        narrative: 'The circling animal is large enough to be patient. {actor} reads the signs before it shows itself — the behavior of other animals, a smell, a pattern of silence.',
        onSuccess: {
          narrative: '{actor} places the predator early, two ridges out. {actor} is ready when it moves.',
          reputationDelta: 0.04,
        },
        onFailure: {
          narrative: '{actor} does not read the signs in time. The predator closes first, and the ground it picks is its own.',
          reputationDelta: -0.04,
        },
      },
      {
        id: 'defend_predators.drive_off',
        name: 'Drive It Off',
        reach: 'iron',
        difficulty: MODERATE_DIFFICULTY_BASE + MODERATE_DIFFICULTY_STEP,
        duration: 2,
        narrative: 'The predator is not deterred by numbers or noise alone. {actor} must make it understand the cost of attacking.',
        onSuccess: {
          narrative: '{actor} drives the predator off with decisive force. It will not return today.',
          reputationDelta: 0.10,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The predator holds its ground. {actor} drives it back but not away — it is still out there at dusk.',
          reputationDelta: -0.05,
        },
      },
    ],
  },

  {
    id: 'encounter.investigate_anomaly',
    // THR-2108: stakes and every line rewritten from scratch to Prose Doctrine v2,
    // plus the missing afterimage ladder and a pure-fill dealt hand on both steps.
    stakes: {
      goal: 'find the cause of the cold room',
      risk: 'faint in the cold corner and learn no cause',
      won: 'found the cause of the cold room',
      lost: 'left knowing only when the cold began',
      lostBadly: 'fainted in the cold corner and learned no cause',
    },
    name: 'Investigate Anomaly',
    locationTypes: [...ALL_LOCATION_SUBTYPES],
    // THR-2108: all eight classes, so each gets a doctrine v2 P1 arrival line. Expands
    // to exactly ALL_LOCATION_SUBTYPES (pinned both ways by settingClasses.test.ts):
    // placement is unchanged.
    settings: SETTING_CLASSES,
    openings: {
      rural: '{name} arrives at {location} in the evening and is taken to a farmhouse at the edge of the fields.',
      urban: '{name} arrives at {location} and is sent to an empty house near the market.',
      stronghold: '{name} reaches {location} and is taken to a store room under the keep.',
      sacred: '{name} arrives at {location} and is led to a side chapel that has been shut.',
      arcane: '{name} climbs to {location} and is shown to a study on the upper floor.',
      ruin: '{name} reaches the ruins of {location} and comes to the one room that still has a roof.',
      wayside: '{name} stops at {location} for the night, in an old hut beside the road.',
      battlefield: '{name} reaches the camp at {location} and is taken to a supply hut behind the lines.',
    },
    reachPrimary: 'eye',
    reachSecondary: 'veil',
    encounterType: 'explore',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ['revelation_discretion', 'tradition_novelty'],
    steps: [
      {
        id: 'investigate_anomaly.observe',
        name: 'Observe the Anomaly',
        reach: 'eye',
        difficulty: MODERATE_DIFFICULTY_BASE,
        duration: 1,
        narrative: 'Everyone here avoids this room. Lamps go out in it with no wind, and the air is always cold. A servant who slept here last week has not spoken since.\n\n{actor} must find what is wrong with the room.',
        successAtCostAfterimage: '{actor} finds the cold corner, but stays in it too long. {actor}\'s hands go numb and do not warm until morning.',
        criticalSuccessAfterimage: '{actor} finds the cold corner and lifts the boards beneath it. An old sign is cut into the floor there.',
        criticalFailureAfterimage: 'The lamp in {actor}\'s hand goes out in the cold corner. {actor} panics in the dark and runs from the room.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['insight', 'peril'] },
        onSuccess: {
          narrative: '{actor} searches the room and finds the cold spot in one corner. Lamps go out only when they are carried near it.',
          reputationDelta: 0.04,
        },
        onFailure: {
          narrative: '{actor} searches the room for an hour and finds no cause. The cold moves each time {actor} goes near it.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'investigate_anomaly.understand',
        name: 'Understand the Cause',
        reach: 'veil',
        difficulty: MODERATE_DIFFICULTY_BASE + MODERATE_DIFFICULTY_STEP,
        duration: 2,
        narrative: '{actor} knows where the cold comes from, but not why. Searching the room will tell {them} no more.\n\n{actor} must look into the Veil to learn the cause.',
        successAtCostAfterimage: '{actor} learns the cause, but the cold gets into {their} bones. {actor} shivers through the night and is weak the next day.',
        criticalSuccessAfterimage: '{actor} learns the cause and the cure. A spirit is bound to this room, and {actor} learns the words that set it free. The room is warm by morning.',
        criticalFailureAfterimage: '{actor} looks too deep into the Veil and faints in the cold corner. {actor} wakes at dawn with no memory of what {they} saw.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['lore', 'peril'] },
        onSuccess: {
          narrative: '{actor} learns the cause. A spirit passed through this room last winter, and its cold has stayed in the corner. The people here can now have the room blessed.',
          reputationDelta: 0.12,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { bestowed_power: 0.6, condition: 0.4 },
            tagFilters: ['#knowledge'],
          },
        },
        onFailure: {
          narrative: '{actor} cannot find the cause. {actor} learns only that the cold began last winter.',
          reputationDelta: -0.05,
          rewardPool: {
            categoryWeights: { bestowed_power: 0.6, condition: 0.4 },
            tagFilters: ['#knowledge'],
          },
        },
      },
    ],
  },

  {
    id: 'encounter.rally_the_locals',
    // THR-2128: stakes and every line rewritten from scratch to Prose Doctrine v2, plus
    // the missing afterimage ladder and a pure-fill dealt hand on both steps.
    stakes: {
      goal: 'give the people here a reason to stay',
      risk: 'anger the crowd and be told to leave',
      won: 'gave the people a reason to stay and rebuild',
      lost: 'did not move them, and more now talk of leaving',
      lostBadly: 'angered the crowd and was told to leave',
    },
    name: 'Rally the Locals',
    locationTypes: [...ALL_LOCATION_SUBTYPES],
    // THR-2128: all eight classes, so each gets a doctrine v2 P1 arrival line. Expands
    // to exactly ALL_LOCATION_SUBTYPES (pinned both ways by settingClasses.test.ts):
    // placement is unchanged.
    settings: SETTING_CLASSES,
    openings: {
      rural: '{name} arrives at {location} in the evening, as the farmers come in from the fields.',
      urban: '{name} arrives at {location} and finds a crowd gathered in the square.',
      stronghold: '{name} reaches {location} at dusk, as the people of the village below its walls gather in the yard.',
      sacred: '{name} arrives at {location} as the faithful gather for evening prayers.',
      arcane: '{name} climbs to {location} and finds the servants and their families gathered in the lower hall.',
      ruin: '{name} reaches the ruins of {location}, where a few families still live among the walls.',
      wayside: '{name} stops at {location} at dusk, where the families who live there sit round the fire.',
      battlefield: '{name} reaches the camp at {location}, where the families who follow the army have gathered.',
    },
    reachPrimary: 'heart',
    reachSecondary: 'star',
    encounterType: 'lead',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ['sacrifice_survival', 'loyalty_ambition'],
    secretDiscovery: { onSuccess: true, sourceName: 'confession' },
    steps: [
      {
        id: 'rally_locals.assess_mood',
        name: 'Assess the Mood',
        reach: 'eye',
        difficulty: MODERATE_DIFFICULTY_BASE - 5,
        duration: 1,
        narrative: 'The people here have lost heart. Bandits burned their stores this winter, and some of them have already packed up and left.\n\n{actor} must find out what has made them give up.',
        successAtCostAfterimage: '{actor} learns the real trouble, but it takes all night and much of {actor}\'s coin, spent on drinks for anyone who will talk.',
        criticalSuccessAfterimage: 'An old man tells {actor} the real trouble: no one came to help them this winter. He agrees to stand beside {actor} when {actor} speaks.',
        criticalFailureAfterimage: '{actor} asks the wrong questions, and word goes round that a stranger is prying. The people come to hear {actor} speak, but they come suspicious.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['insight', 'social'] },
        onSuccess: {
          narrative: '{actor} listens and learns the real trouble. The people do not blame the bandits most; they feel that no one came to help them.',
          reputationDelta: 0.04,
        },
        onFailure: {
          narrative: '{actor} hears only the first complaint people give. {actor} will speak to them without knowing the real trouble.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'rally_locals.inspire',
        name: 'Inspire Action',
        reach: 'heart',
        difficulty: MODERATE_DIFFICULTY_BASE + MODERATE_DIFFICULTY_STEP - 5,
        duration: 1,
        narrative: 'The people have gathered to hear {actor}. They want a reason to hope, and they will know if {actor} offers a false one.\n\n{actor} must give them a reason to stay and carry on.',
        successAtCostAfterimage: 'The people agree to stay, but only after {actor} promises to send help from the next town. They will hold {actor} to that promise.',
        criticalSuccessAfterimage: 'The people rise to their feet. That night they share out the last of their stores and agree to rebuild together.',
        criticalFailureAfterimage: '{actor} speaks carelessly of those who left, and the crowd turns angry. {actor} is told to leave before morning.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['presence', 'social'] },
        onSuccess: {
          narrative: 'The people listen, and they believe {actor}. They agree among themselves to stay and rebuild.',
          reputationDelta: 0.12,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor}\'s words do not move them. The people go home, and more of them talk of leaving.',
          reputationDelta: -0.06,
        },
      },
    ],
  },

  {
    id: 'encounter.negotiate_dispute',
    stakes: {
      goal: 'settle the quarrel over the injury',
      risk: 'send both parties off with the grievance',
      won: 'settled the quarrel over the injury',
      lost: 'sent both parties off with the grievance',
    },
    name: 'Negotiate a Dispute',
    locationTypes: [...ALL_LOCATION_SUBTYPES],
    reachPrimary: 'heart',
    reachSecondary: 'star',
    encounterType: 'lead',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ['mercy_ruthlessness', 'loyalty_ambition'],
    steps: [
      {
        id: 'negotiate_dispute.hear',
        name: 'Hear Both Sides',
        reach: 'heart',
        difficulty: MODERATE_DIFFICULTY_BASE,
        duration: 1,
        narrative: 'Two parties arrive at {actor} with opposing accounts of the same injury. Both believe they are right. Both may be.',
        onSuccess: {
          narrative: '{actor} hears both accounts through to the end. By the third telling the shape of the real dispute has surfaced.',
          reputationDelta: 0.04,
        },
        onFailure: {
          narrative: '{actor} favors one account before hearing the other in full. The mediation is decided before it opens; only the sitting remains.',
          reputationDelta: -0.04,
        },
      },
      {
        id: 'negotiate_dispute.resolve',
        name: 'Broker the Resolution',
        reach: 'star',
        difficulty: MODERATE_DIFFICULTY_BASE + MODERATE_DIFFICULTY_STEP,
        duration: 2,
        narrative: 'A resolution both parties can accept requires finding what each of them actually values, which is rarely what either has asked for out loud.',
        onSuccess: {
          narrative: '{actor} finds the common ground. Both parties leave dissatisfied in equal measure, which is what an accepted settlement looks like.',
          reputationDelta: 0.10,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The dispute will not resolve today. {actor} separates the parties, which is not the same as separating them from the grievance.',
          reputationDelta: -0.05,
        },
      },
    ],
  },

  {
    id: 'encounter.shadow_in_the_night',
    // THR-2108: stakes and every line rewritten from scratch to Prose Doctrine v2.
    stakes: {
      goal: 'take back the stolen ledger unseen',
      risk: 'be seen and leave the ledger behind',
      won: 'took back the ledger and left no trace',
      lost: 'met a lock too good to open and left the ledger',
      lostBadly: 'was seen and left the ledger behind',
    },
    name: 'Shadow in the Night',
    locationTypes: [...ALL_LOCATION_SUBTYPES],
    // THR-2108: all eight classes, so each gets a doctrine v2 P1 arrival line. Expands
    // to exactly ALL_LOCATION_SUBTYPES (pinned both ways by settingClasses.test.ts):
    // placement is unchanged.
    settings: SETTING_CLASSES,
    openings: {
      rural: '{name} arrives at {location} after dark, when the farmhouses are shut.',
      urban: '{name} enters {location} after dark, when the streets are empty.',
      stronghold: '{name} reaches {location} after dark, as the watch changes.',
      sacred: '{name} arrives at {location} after the last prayers, when the doors are shut.',
      arcane: '{name} climbs to {location} after dark, while the lamps still burn on the upper floor.',
      ruin: '{name} reaches the ruins of {location} after dark.',
      wayside: '{name} reaches {location} after dark, while the camp sleeps.',
      battlefield: '{name} slips into the camp at {location} after dark.',
    },
    reachPrimary: 'shadow',
    reachSecondary: 'eye',
    encounterType: 'steal',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ['honesty_cunning', 'courage_prudence'],
    steps: [
      {
        id: 'shadow_night.move',
        name: 'Move Unseen',
        reach: 'shadow',
        difficulty: MODERATE_DIFFICULTY_BASE + 5,
        duration: 1,
        narrative: 'A man here keeps a stolen ledger locked in his room. Its owner has paid {actor} to take it back. The last thief who tried was caught and beaten.\n\n{actor} must reach the room without being seen.',
        successAtCostAfterimage: '{actor} gets in unseen, but cuts a hand on a nail at the fence. {actor} must work the lock with a bleeding hand.',
        criticalSuccessAfterimage: '{actor} walks right past the sleeping guard dog, and it never wakes.',
        criticalFailureAfterimage: 'A dog finds {actor} at the fence and barks until a lamp is lit. {actor} hides under the woodpile while the yard is searched.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['shadow', 'finesse'] },
        onSuccess: {
          narrative: '{actor} keeps to the dark and reaches the room unseen. No one wakes.',
          reputationDelta: 0.04,
        },
        onFailure: {
          narrative: 'A board creaks under {actor}\'s foot, and a lamp is lit. {actor} hides until it goes out and loses half the night.',
          reputationDelta: -0.04,
        },
      },
      {
        id: 'shadow_night.complete',
        name: 'Complete the Task',
        reach: 'eye',
        difficulty: MODERATE_DIFFICULTY_BASE + MODERATE_DIFFICULTY_STEP + 5,
        duration: 2,
        narrative: '{actor} is in the room, but it is dark, and the ledger is locked in a chest.\n\n{actor} must open the chest by touch and get out before the man wakes.',
        successAtCostAfterimage: '{actor} takes the ledger, but knocks a jar off a shelf on the way out. The house wakes, and {actor} escapes through a window with the man shouting behind {them}.',
        criticalSuccessAfterimage: '{actor} takes the ledger and leaves an old book of the same size in its place. The man will not notice the theft for weeks.',
        criticalFailureAfterimage: '{actor} breaks a pick in the lock, and the man wakes and sees {actor}\'s face. {actor} runs, and the ledger stays in the chest.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['finesse', 'insight'] },
        onSuccess: {
          narrative: '{actor} opens the chest, takes the ledger and puts the room back as it was. {actor} is gone before dawn, and the man does not know the ledger is missing.',
          reputationDelta: 0.12,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.6, condition: 0.4 },
            tagFilters: ['#stealth'],
          },
        },
        onFailure: {
          narrative: 'The lock on the chest is too good for {actor}. {actor} leaves without the ledger before the house wakes.',
          reputationDelta: -0.06,
          rewardPool: {
            categoryWeights: { possession: 0.6, condition: 0.4 },
            tagFilters: ['#stealth'],
          },
        },
      },
    ],
  },

  // ── High Difficulty (diff 55–70) — Late-Game Universal ────────────

  {
    id: 'encounter.master_local_craft',
    // THR-2128: stakes and every line rewritten from scratch to Prose Doctrine v2, plus
    // the missing afterimages and a pure-fill dealt hand on both steps.
    stakes: {
      goal: 'make a piece the masters cannot fault',
      risk: 'see the piece split in front of the masters',
      won: 'made a piece the masters could not fault',
      lost: 'made good work and stayed an outsider',
      lostBadly: 'saw the piece split in front of the masters',
    },
    name: 'Master the Local Craft',
    locationTypes: [...ALL_LOCATION_SUBTYPES],
    // THR-2128: all eight classes, so each gets a doctrine v2 P1 arrival line. Expands
    // to exactly ALL_LOCATION_SUBTYPES (pinned both ways by settingClasses.test.ts):
    // placement is unchanged.
    settings: SETTING_CLASSES,
    openings: {
      rural: '{name} arrives at {location} in spring, to learn the craft the place is known for.',
      urban: '{name} arrives at {location} and finds the street where its masters keep their workshops.',
      stronghold: '{name} reaches {location} and asks to work in the forge below the walls.',
      sacred: '{name} arrives at {location} and asks to work beside the monks who make its icons.',
      arcane: '{name} climbs to {location} and asks to learn how its lenses are ground.',
      ruin: '{name} reaches the ruins of {location}, where a few masters still keep up the old craft.',
      wayside: '{name} stops at {location} and joins the travelling makers who camp there.',
      battlefield: '{name} reaches the camp at {location} and asks to work beside the armourers.',
    },
    reachPrimary: 'stone',
    reachSecondary: 'gold',
    encounterType: 'create',
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    motivations: ['preservation_transformation', 'asceticism_extravagance'],
    steps: [
      {
        id: 'master_craft.study',
        name: 'Study the Tradition',
        reach: 'eye',
        difficulty: HARD_DIFFICULTY_BASE,
        duration: 2,
        narrative: 'The masters here keep their methods secret. The last outsider who asked worked for them a whole season and was turned away.\n\n{actor} must earn the masters\' trust.',
        successAtCostAfterimage: '{actor} earns the masters\' trust, but only by working for them unpaid all season.',
        criticalSuccessAfterimage: 'An old master takes {actor} as a pupil and shows {actor} the one step the others keep hidden.',
        criticalFailureAfterimage: '{actor} suggests a change to the method, and the masters take offence. They let {actor} try the final test, but they expect {actor} to fail.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['craft', 'social'] },
        onSuccess: {
          narrative: '{actor} learns the craft in the order the masters teach it and suggests no changes. The masters begin to trust {actor} and teach {them} more.',
          reputationDelta: 0.06,
        },
        onFailure: {
          narrative: '{actor} learns the steps but not the reasons for them. The masters still let {actor} try the final test.',
          reputationDelta: -0.04,
        },
      },
      {
        id: 'master_craft.execute',
        name: 'Demonstrate Mastery',
        reach: 'stone',
        difficulty: HARD_DIFFICULTY_BASE + HARD_DIFFICULTY_STEP,
        duration: 3,
        narrative: '{actor} has learned all that the masters will teach.\n\nThe final test is simple: {actor} must make one piece in the local style that the masters cannot fault.',
        successAtCostAfterimage: 'The masters cannot fault the piece, but {actor} works through many nights to finish it. {actor} is worn out and ill for days after.',
        criticalSuccessAfterimage: 'The masters cannot fault the piece and accept {actor} as one of them. One master takes it apart to learn how {actor} made it, and they begin to change their own methods.',
        criticalFailureAfterimage: 'The piece splits as a master lifts it. The masters turn {actor} away and will not let {them} try again.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['craft', 'labor'] },
        onSuccess: {
          narrative: 'The masters cannot fault the piece. They accept {actor} as one of them.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.5, bestowed_power: 0.5 },
            tagFilters: ['#craft'],
          },
        },
        onFailure: {
          narrative: 'The piece is good, but it is not made in the local style. The masters do not accept {actor} as one of them.',
          reputationDelta: -0.07,
          rewardPool: {
            categoryWeights: { possession: 0.5, bestowed_power: 0.5 },
            tagFilters: ['#craft'],
          },
        },
      },
    ],
  },

  {
    id: 'encounter.confront_the_unknown',
    // THR-2128: stakes and every line rewritten from scratch to Prose Doctrine v2, plus
    // the missing afterimages and a pure-fill dealt hand on both steps.
    stakes: {
      goal: 'drive the old spirit out of this place',
      risk: 'come out unable to sleep in the dark',
      won: 'outlasted the old spirit until it left',
      lost: 'gave in first and left the spirit still there',
      lostBadly: 'came out unable to sleep in the dark',
    },
    name: 'Confront the Unknown',
    locationTypes: [...ALL_LOCATION_SUBTYPES],
    // THR-2128: all eight classes, so each gets a doctrine v2 P1 arrival line. Expands
    // to exactly ALL_LOCATION_SUBTYPES (pinned both ways by settingClasses.test.ts):
    // placement is unchanged.
    settings: SETTING_CLASSES,
    openings: {
      rural: '{name} arrives at {location} at dusk and is taken to a barn the farmers will not enter.',
      urban: '{name} arrives at {location} and is taken to a cellar the townsfolk keep locked.',
      stronghold: '{name} reaches {location} and is taken to a tower the guards will not climb.',
      sacred: '{name} arrives at {location} and is taken to a crypt the priests have sealed.',
      arcane: '{name} climbs to {location} and is taken to a locked room on the top floor.',
      ruin: '{name} reaches the ruins of {location} and finds the hall the locals warned about.',
      wayside: '{name} stops at {location} and is warned away from a grove nearby.',
      battlefield: '{name} reaches the camp at {location} and is taken to a field where no one will bury the dead.',
    },
    reachPrimary: 'iron',
    reachSecondary: 'veil',
    encounterType: 'duel',
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    motivations: ['courage_prudence', 'sacrifice_survival'],
    steps: [
      {
        id: 'confront_unknown.identify',
        name: 'Identify the Threat',
        reach: 'eye',
        difficulty: HARD_DIFFICULTY_BASE,
        duration: 1,
        narrative: 'An old spirit is bound to this place. Two people who went in last month came out unable to speak, and everyone else now keeps away.\n\n{actor} must learn what binds the spirit here before facing it.',
        successAtCostAfterimage: '{actor} learns what binds the spirit, but gets too close to it while doing so. {actor}\'s hands shake and will not stop.',
        criticalSuccessAfterimage: '{actor} learns what binds the spirit, and finds the words of the old pact carved on a stone nearby. {actor} knows what will break its hold.',
        criticalFailureAfterimage: 'The spirit notices {actor} while {actor} studies it. Now it knows {actor} is coming, and {actor} still does not know what binds it.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['insight', 'lore'] },
        onSuccess: {
          narrative: '{actor} learns what binds the spirit: an old pact that was broken long ago. The spirit is still dangerous, but {actor} knows what {actor} is facing.',
          reputationDelta: 0.06,
        },
        onFailure: {
          narrative: '{actor} cannot work out what binds the spirit. {actor} must face it without knowing.',
          reputationDelta: -0.05,
        },
      },
      {
        id: 'confront_unknown.face',
        name: 'Face It Directly',
        reach: 'iron',
        difficulty: HARD_DIFFICULTY_BASE + HARD_DIFFICULTY_STEP,
        duration: 2,
        narrative: '{actor} goes in to face the spirit. It cannot be fought with weapons, only outlasted.\n\n{actor} must stand against it until it gives in.',
        successAtCostAfterimage: '{actor} outlasts the spirit and it leaves, but the effort drains {actor}. {actor} is weak and grey-faced for days.',
        criticalSuccessAfterimage: '{actor} breaks the spirit\'s hold on the place, and it is gone for good. The people here can use the place again.',
        criticalFailureAfterimage: 'The spirit gets inside {actor}\'s mind before {actor} escapes. {actor} walks out without a wound, but from that night on cannot sleep without a light.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['might', 'peril'] },
        onSuccess: {
          narrative: '{actor} does not look away and does not give ground. In the end the spirit draws back and leaves the place.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { bestowed_power: 0.6, condition: 0.4 },
            tagFilters: ['#combat'],
          },
        },
        onFailure: {
          narrative: '{actor} gives in first and stumbles out. The spirit is still there, and {actor} has bad dreams of it for many nights.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { bestowed_power: 0.6, condition: 0.4 },
            tagFilters: ['#combat'],
          },
        },
      },
    ],
  },

  {
    id: 'encounter.weave_political_alliance',
    stakes: {
      goal: 'seal an alliance between the partners',
      risk: 'see the alliance dissolve with its price named aloud',
      won: 'sealed the alliance with the room behind it',
      lost: 'watched the alliance dissolve at the sealing',
      lostBadly: 'saw the alliance dissolve with its price named aloud',
    },
    name: 'Weave a Political Alliance',
    locationTypes: [...ALL_LOCATION_SUBTYPES],
    reachPrimary: 'star',
    reachSecondary: 'shadow',
    encounterType: 'lead',
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    motivations: ['loyalty_ambition', 'honesty_cunning'],
    secretDiscovery: { onSuccess: true, sourceName: 'confession' },
    steps: [
      {
        id: 'political_alliance.identify',
        name: 'Identify the Right Partners',
        reach: 'eye',
        difficulty: HARD_DIFFICULTY_BASE,
        duration: 1,
        narrative: 'An alliance is worth exactly what its partners are. {actor} has to sort who actually holds power from who merely holds a seat.',
        onSuccess: {
          narrative: '{actor} maps where the power actually sits, which is two seats over from where the seating chart puts it.',
          reputationDelta: 0.06,
        },
        onFailure: {
          narrative: '{actor} misjudges who holds what. The partners approached turn out to be weaker than their titles, and titles are what {actor} read.',
          reputationDelta: -0.05,
        },
      },
      {
        id: 'political_alliance.negotiate',
        name: 'Negotiate the Terms',
        reach: 'shadow',
        difficulty: HARD_DIFFICULTY_BASE + HARD_DIFFICULTY_STEP,
        duration: 2,
        narrative: 'Every partner wants a specific concession and will name only half of it aloud. {actor} has to read the unnamed half off the pauses.',
        onSuccess: {
          narrative: '{actor} answers the requirements nobody stated. The alliance takes shape around them.',
          reputationDelta: 0.12,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'A key partner withdraws when the unstated requirement goes unmet. The alliance closes one signature short, which is the same as not closing.',
          reputationDelta: -0.07,
        },
      },
      {
        id: 'political_alliance.seal',
        name: 'Seal the Alliance',
        reach: 'star',
        difficulty: HARD_DIFFICULTY_BASE + HARD_DIFFICULTY_STEP * 2,
        duration: 2,
        narrative: 'The signing ceremony. {actor} has to hold the alliance together through the point at which its full cost becomes clear to everyone in the room at once.',
        criticalSuccessAfterimage: '{actor} seals the alliance and, in the same breath, binds a partner no one thought could be brought to the table. The room recalculates. What was an agreement is now a power that will outlast its makers.',
        criticalFailureAfterimage: 'The alliance dissolves at the sealing, and it dissolves loudly — a partner names the true price aloud, in front of everyone. {actor} leaves worse off than on arrival, and every enemy made in that room now knows exactly what {actor} wanted.',
        onSuccess: {
          narrative: '{actor} seals the alliance with the kind of authority that makes the room believe it will hold, which is most of what makes it hold.',
          reputationDelta: 0.18,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The alliance dissolves at the sealing. The partners leave in opposite directions, and the work leaves with them.',
          reputationDelta: -0.10,
        },
      },
    ],
  },

  {
    id: 'encounter.arcane_resonance_study',
    // THR-2128: stakes and every line rewritten from scratch to Prose Doctrine v2.
    stakes: {
      goal: 'learn what happened in the old room',
      risk: 'feel the memory but fail to put it into words',
      won: 'learned of the killing and the name of the one who died',
      lost: 'felt the room\'s memory but could not put it into words',
    },
    name: 'Arcane Resonance Study',
    locationTypes: [...ALL_LOCATION_SUBTYPES],
    // THR-2128: all eight classes, so each gets a doctrine v2 P1 arrival line. Expands
    // to exactly ALL_LOCATION_SUBTYPES (pinned both ways by settingClasses.test.ts):
    // placement is unchanged.
    settings: SETTING_CLASSES,
    openings: {
      rural: '{name} arrives at {location} and is let into an old farmhouse that is kept for guests.',
      urban: '{name} arrives at {location} and is let into an old hall near the market.',
      stronghold: '{name} reaches {location} and is let into the old council room under the keep.',
      sacred: '{name} arrives at {location} and is let into the old chapter house.',
      arcane: '{name} climbs to {location} and is let into a sealed room on the upper floor.',
      ruin: '{name} reaches the ruins of {location} and finds a room that still has all its walls.',
      wayside: '{name} stops at {location} and finds an old hut that other travellers avoid.',
      battlefield: '{name} reaches the camp at {location} and is taken to the old hut where the captains met.',
    },
    reachPrimary: 'veil',
    reachSecondary: 'eye',
    encounterType: 'explore',
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    motivations: ['tradition_novelty', 'revelation_discretion'],
    steps: [
      {
        id: 'arcane_resonance.attune',
        name: 'Attune to the Resonance',
        reach: 'veil',
        difficulty: HARD_DIFFICULTY_BASE,
        duration: 2,
        narrative: 'A crime was done in this room long ago, and the room still holds the memory of it. People who stay in it for long hear shouting, and one of them was found last month with a bleeding nose.\n\n{actor} must sit still and let the memory come.',
        successAtCostAfterimage: 'The memory comes, but it brings a headache that does not lift. {actor} holds on to the memory through the pain.',
        criticalSuccessAfterimage: 'The memory comes whole: a room full of people, a raised voice, and the blow that ended the quarrel. {actor} holds all of it at once.',
        criticalFailureAfterimage: 'The memory brings an old terror with it. {actor} comes out of the trance shaking and sick, and remembers only a shout and a slammed door.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['lore', 'insight'] },
        onSuccess: {
          narrative: '{actor} sees what the room remembers: a room full of people, and a quarrel.',
          reputationDelta: 0.06,
        },
        onFailure: {
          narrative: '{actor} sees only pieces of the memory: a shout, and a door slammed shut. {actor} cannot tell what happened.',
          reputationDelta: -0.05,
        },
      },
      {
        id: 'arcane_resonance.interpret',
        name: 'Interpret What Was Felt',
        reach: 'eye',
        difficulty: HARD_DIFFICULTY_BASE + HARD_DIFFICULTY_STEP,
        duration: 2,
        narrative: '{actor} has felt the memory, but cannot yet say what it means.\n\n{actor} must put it into words: what happened here, and who was part of it.',
        successAtCostAfterimage: '{actor} puts it into words, but gets one detail wrong. {actor} names the killer as the man who died.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['lore', 'insight'] },
        criticalSuccessAfterimage: '{actor} learns what happened here and why. {actor} learns who killed the man, and where the body was buried.',
        criticalFailureAfterimage: '{actor} lets the whole memory in at once and faints. For days after, {actor} hears the shouting in other rooms.',
        onSuccess: {
          narrative: '{actor} puts the memory into words. A man was killed in a quarrel in this room, and {actor} learns the name of the one who died.',
          reputationDelta: 0.14,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { bestowed_power: 0.7, condition: 0.3 },
            tagFilters: ['#knowledge'],
          },
        },
        onFailure: {
          narrative: '{actor} cannot put the memory into words. {actor} knows there was a quarrel here, but not who was in it or how it ended.',
          reputationDelta: -0.06,
          rewardPool: {
            categoryWeights: { bestowed_power: 0.7, condition: 0.3 },
            tagFilters: ['#knowledge'],
          },
        },
      },
    ],
  },

  // ─── Content Audit Gap-Fill (Phase: Variety Pass) ────────────────────
  // Fills coverage gaps identified in the trivial/easy content audit:
  // - Veil: zero trivials → 4 added; Star: thin → 4 added; Stone easy gap → 3 added
  // - Iron/Shadow trivials beyond generic → location-flavored added
  // - Castle/fort/tower/mining/shrine/ruins/wilderness specifics
  // - Encounter type diversity (hire, steal, create, duel at trivial)

  // ═══════════════════════════════════════════════════════════════════
  //  VEIL TRIVIALS & EASY (was: 0 trivials, 3 easy)
  // ═══════════════════════════════════════════════════════════════════

  {
    id: 'encounter.read_the_wards',
    stakes: {
      goal: 'map the old wards in the stone',
      risk: 'finish with a ward-map too thin to trust',
      won: 'mapped every strength and gap in the wards',
      lost: 'came away with a ward-map too thin to trust',
    },
    name: 'Read the Wards',
    locationTypes: ['castle', 'fort', 'tower', 'temple'],
    reachPrimary: 'veil',
    reachSecondary: 'eye',
    encounterType: 'explore',
    threatRating: 'trivial',
    intrinsicTier: 'background',
    motivations: ['revelation_discretion', 'tradition_novelty'],
    steps: [
      {
        id: 'read_wards.sense',
        name: 'Sense the Weave',
        reach: 'veil',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        narrative: 'The stones here hum with old protections. {actor} places a palm flat against the wall and listens with senses beyond hearing.',
        onSuccess: {
          // THR-1101: authored out of the `{adj}`/`{verb}` mad-lib shape (batch 12,
          // divination slice).
          narrative: 'The pattern opens in {actor}\'s mind, layer on layer, each one laid deliberately over the last. Whoever built this was not in a hurry.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} feels the hum and gets no further. It stays a sound in the teeth, steady, and closed.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'read_wards.interpret',
        name: 'Interpret the Purpose',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'Reading the shape of a ward is straightforward work. Reading what it was built to keep out is a different trade entirely.',
        onSuccess: {
          // THR-1101 batch 12: pre-existing `something` in outcome prose — evasive
          // set, enforced at zero in every field class. Carried no `{adj}` token,
          // so no token scan would ever have found it.
          narrative: '{actor} traces the ward to its anchor and reads its intent. It was raised against one named threat, and the name is still legible.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The purpose slips away like smoke. {actor} can tell the ward is guarding, and not what it is guarding against.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'read_wards.catalogue',
        name: 'Catalogue the Defences',
        reach: 'veil',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 2,
        narrative: '{actor} starts at the gate and works inward: every ward, every binding, every glyph still asleep in the mortar. A full census, or none.',
        onSuccess: {
          narrative: 'The full ward-map settles into {actor}\'s memory like a diagram drawn in light. Every vulnerability, every strength, known.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 1.0 },
            tagFilters: ['#veil'],
          },
        },
        onFailure: {
          narrative: 'Too many layers, laid by too many hands. {actor} finishes with a survey good enough to be careful by and not good enough to trust.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  {
    id: 'encounter.minor_cantrip',
    stakes: {
      goal: 'cast, hold and set down a small cantrip',
      risk: 'let the cantrip sputter out',
      won: 'cast, held and set down the cantrip',
      lost: 'let the cantrip sputter out at the release',
    },
    name: 'Practice a Minor Cantrip',
    locationTypes: ['shrine', 'temple', 'tower', 'ruins'],
    reachPrimary: 'veil',
    reachSecondary: 'star',
    encounterType: 'create',
    threatRating: 'trivial',
    intrinsicTier: 'background',
    motivations: ['tradition_novelty', 'revelation_discretion'],
    steps: [
      {
        id: 'minor_cantrip.focus',
        name: 'Draw the Focus',
        reach: 'veil',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        narrative: 'A quiet corner. A steady breath. {actor} traces a three-stroke sigil in the air with one finger, willing the smallest thread of power into being.',
        onSuccess: {
          narrative: 'Light gathers at {actor}\'s fingertip — faint, trembling, but real. The sigil holds.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'The sigil flickers and dissipates. {actor}\'s concentration wavers, and the thread escapes.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'minor_cantrip.sustain',
        name: 'Hold the Working',
        reach: 'star',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 1,
        narrative: 'Casting is easy. Holding is hard. The cantrip pulls against {actor}\'s attention the whole time, wanting to come apart.',
        onSuccess: {
          narrative: 'Three heartbeats. Five. Ten. The cantrip holds, obedient and unremarkable. Small magic is still magic.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The working collapses after two breaths. {actor} lets it go and shakes out {their} hand. Tomorrow, then.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'minor_cantrip.release',
        name: 'Shape the Release',
        reach: 'veil',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'The cantrip completes when released properly — not dropped, but set down, like a stone pressed into wet mortar.',
        onSuccess: {
          narrative: 'The cantrip settles into the world with a soft click, like a key turning. A small piece of work done exactly right, and {actor} notices.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 1.0 },
            tagFilters: ['#veil'],
          },
        },
        onFailure: {
          narrative: 'The release is clumsy. The cantrip sputters away harmlessly — no damage done, but no craft achieved.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  {
    id: 'encounter.hedge_remedy',
    stakes: {
      goal: 'brew a hedge remedy that takes',
      risk: 'lay on a remedy that falls short of enough',
      won: 'brewed a hedge remedy that took',
      lost: 'laid on a remedy that fell short of enough',
    },
    name: 'Brew a Hedge Remedy',
    locationTypes: ['wilderness', 'oasis', 'farmland', 'hamlet'],
    reachPrimary: 'veil',
    reachSecondary: 'eye',
    encounterType: 'create',
    threatRating: 'trivial',
    intrinsicTier: 'background',
    motivations: ['mercy_ruthlessness', 'tradition_novelty'],
    steps: [
      {
        id: 'hedge_remedy.gather',
        name: 'Gather the Ingredients',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        narrative: '{actor} combs the undergrowth for the right leaves, the right bark, the right fungus. Folk medicine begins with knowing where to look.',
        onSuccess: {
          // THR-1101 batch 8: was `{actor} has what {they} need{they}.` — a mangled `{s}`
          // suffix that rendered as "she has what she needshe". Pre-existing, unrelated to
          // the mad-lib rewrite, fixed here because the line was being rewritten anyway.
          narrative: 'Yarrow, willow bark, and a nameless grey fungus that grows only in shadow. {actor} has all three by dusk.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'Wrong season, wrong soil. {actor} finds substitutes, but substitutes are never quite the same.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'hedge_remedy.prepare',
        name: 'Prepare the Poultice',
        reach: 'veil',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'The line between herbalism and magic blurs in the mortar. {actor} grinds steadily and says the old words under {their} breath.',
        onSuccess: {
          narrative: 'The poultice warms under {actor}\'s hands, which yarrow does not do on its own. The remedy works.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The mixture turns grey and smells of iron. {actor} discards it before it does more harm than the wound.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'hedge_remedy.apply',
        name: 'Apply with Care',
        reach: 'veil',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'Healing is the gentlest magic and the most exacting. {actor} lays the remedy on flesh and wills it to take.',
        onSuccess: {
          narrative: 'The wound closes, the fever breaks, the cough eases. {actor} wipes {their} hands and keeps quiet. The remedy speaks for itself.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 1.0 },
            tagFilters: ['#healing'],
          },
        },
        onFailure: {
          narrative: 'The remedy helps, and stops helping short of enough. {actor} has found the limit of what a hedge remedy can do, and does not pretend otherwise.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  {
    id: 'encounter.test_the_seal',
    stakes: {
      goal: 'read the binding seal on the ruin door',
      risk: 'come away with burnt fingers and no reading',
      won: 'read the seal\'s age, strength and tradition',
      lost: 'kept the place but lost the reading of the seal',
    },
    name: 'Test a Binding Seal',
    locationTypes: ['ruins', 'ruined_tower', 'ruined_city'],
    reachPrimary: 'veil',
    reachSecondary: 'iron',
    encounterType: 'explore',
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ['revelation_discretion', 'courage_prudence'],
    steps: [
      {
        id: 'test_seal.approach',
        name: 'Approach the Seal',
        reach: 'veil',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the `{adj}`/`{verb}` mad-lib shape (batch 12,
        // divination slice).
        narrative: 'A door in the ruin was shut with will and sigil rather than lock and key. {actor} feels the pressure of it from ten paces out.',
        onSuccess: {
          narrative: '{actor} places the tradition: old work, careful work, and still bad-tempered about visitors.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'The pressure moves {actor} back a pace without touching {them}. The warning lands. The language it is written in does not.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'test_seal.probe',
        name: 'Probe the Edges',
        reach: 'iron',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'Testing a seal means finding where it gives, if it gives at all. {actor} leans on the edges of it, a little at a time.',
        onSuccess: {
          narrative: 'A hairline weakness. The seal holds, but {actor} knows where it could be opened — or reinforced.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The seal pushes back harder than it was pushed. {actor} withdraws with two burnt fingers and a better estimate of the work.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'test_seal.record',
        name: 'Record the Findings',
        reach: 'veil',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 2,
        narrative: 'Knowledge of a seal — its strength, its age, its purpose — is valuable to those who know what to do with it.',
        onSuccess: {
          narrative: '{actor} fixes the whole schema in memory: age, tradition, strength, and a fair guess at what is on the other side of it.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { condition: 0.5, bestowed_power: 0.5 },
            tagFilters: ['#ancient'],
          },
        },
        onFailure: {
          narrative: 'The detail goes soft within the hour. {actor} keeps the location and loses the reading, which is the worse half to lose.',
          reputationDelta: -0.08,
        },
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════
  //  STAR TRIVIALS & EASY (was: 2 trivials, 1 easy)
  // ═══════════════════════════════════════════════════════════════════

  {
    id: 'encounter.shrine_offering',
    stakes: {
      goal: 'stay at the shrine until an answer comes',
      risk: 'take the wind for an answer and follow it',
      won: 'came away with a heading from the shrine',
      lost: 'got up cold with no reply to carry off',
      lostBadly: 'took the wind for an answer and followed it',
    },
    name: 'Leave a Shrine Offering',
    // THR-1130 (batch 3) — the widest honest envelope. The old
    // `locationTypes: ['shrine', 'temple', 'ruins']` maps to exactly `sacred` +
    // `ruin`; `wayside` is the deliberate widening, because the rite needs
    // stones and a hollow, not a roof. A cairn at a crossroads is a shrine to
    // whoever kneels at it, and the opening says so rather than assuming it.
    // Not `urban` — a city shrine has a keeper and an offering box, which is a
    // different scene about a different kind of giving.
    settings: ['sacred', 'ruin', 'wayside'],
    openings: {
      sacred: '{name} comes up to the stones at {location} with the pack already half open, which is a thing decided a long way back down the road.',
      ruin: '{name} finds the shrine at {location} under its own fallen roof, and the hollow in the altar stone still holding rain.',
      wayside: '{name} stops at the cairn above the road at {location}, where the stones are stacked by people who did not stay to watch.',
    },
    reachPrimary: 'star',
    reachSecondary: 'heart',
    encounterType: 'create',
    threatRating: 'trivial',
    intrinsicTier: 'background',
    motivations: ['tradition_novelty', 'mercy_ruthlessness'],
    /**
     * THR-838 (WS5 Batch 1) — migrated to the nudge model.
     *
     * Vignette record (checklist step 1; no schema field for these yet):
     *   Motive hooks   — `choice` above all: the shrine is a place one goes to,
     *                    and the gift was picked before the walk. `chance` for
     *                    one who passes the stones with a bad week behind them.
     *                    `mission` only where a household sends its youngest.
     *   Quintessence   — moderate, and the only one in the pair that bites: the
     *   stakes           gift is really given, and step 0 decides how much it
     *                    cost to give. No wound, but a real ledger entry.
     *   Scene tag      — `shrine.dusk.offering` (audit tag: place:hamlet ·
     *                    reach:star · situation:encounter).
     *
     * The paired half of `encounter.offer_small_prayer`: the same rite with
     * stones to do it at, so the shape is given and what is tested is what the
     * person brings to it. Three steps sit at 0.10 / 0.18 / 0.26 against the
     * 0.45 `NUDGE_OFF_REACH_MAX_DIFFICULTY` ceiling — `background` tier is open
     * draw, so the roster meeting this mostly holds neither `star` nor `heart`.
     *
     * Pre-migration detectors: abstraction 0.89, vagueness 2.23 (fail),
     * not-X-but-Y 2 (fail), second person 2 (fail — "What do you give a god?").
     */
    traitVariants: [
      {
        // `core_integrity` virtue pole — seeded Core definition, live ref for
        // `validateTraitRefs()` (checklist step 5's hard constraint).
        traitId: 'trait.core.core_integrity.virtue',
        forecastDelta: 0.04,
        difficultyDelta: -0.01,
        factorLine: 'What {they} bring{s} to the stones is what {they} would bring unwatched.',
        addNudgeIds: ['shrine.give_the_good_one', 'shrine.mean_it_going_down'],
      },
      {
        // `core_hope` virtue pole — the same seeded family the paired
        // `offer_small_prayer` uses, and for the same reason: staying past the
        // sensible hour is a hope test, not a devotion test.
        traitId: 'trait.core.core_hope.virtue',
        forecastDelta: 0.03,
        difficultyDelta: -0.01,
        factorLine: 'They stay down past the hour a harder head would call it off.',
        addNudgeIds: ['shrine.wait_one_hour_more'],
      },
    ],
    /**
     * THR-1130 (batch 3) — the one who came before, whose gift is still in the
     * hollow. Declared rather than inherited because the envelope spans three
     * classes (THR-1044), and this is the cast that is honest in all three: a
     * temple has a keeper and a ruin does not, but *somebody gave here last*
     * is true of a forecourt, a fallen roof and a roadside cairn alike.
     *
     * It is also the cast the scene needs rather than the cast it could have.
     * The paired half — `encounter.offer_small_prayer` — names the absent
     * subject a prayer is *for*; this one names the stranger the gift is
     * *measured against*, which is what turns "leave an item on a rock" into a
     * scene with a second person's judgement in it.
     */
    supportBundle: [
      {
        kind: 'actor',
        key: 'the_one_before',
        delivery: 'lazy-materialize-on-trigger',
        persistence: 'must-persist',
        supportRole: 'prior_petitioner',
        spawnNpcRole: 'wanderer',
        spawnName: 'The One Who Came Before',
      },
    ],
    /**
     * Drawn hand, wired as drawn — **no swap**, and that is the whole news of
     * batch 3.
     *
     * The batch-3 brief recorded this hand as unwirable 2-of-2 and recommended
     * waiting: `thread_*` took a literal `ascendantId`/`mortalId` no template
     * could know, and the `place` family needed a location in `$target`, which
     * a self-targeted rite never has. THR-1446 then shipped both sentinels —
     * `$ascendant` for the divine end of a thread, `$here` for the ground the
     * scene stands on — so the hand the brief called impossible is authored
     * here at full weight, and the swap budget is untouched.
     *
     * - `thread` (weight 8 in star) — `thread_strengthen` / `thread_weaken`
     *   between `$ascendant` and `$actor`. This is the encounter's actual
     *   subject: a mortal gives to a god and waits to hear back, so the line
     *   between them is the thing the outcome moves. It is a mutation, not a
     *   creation — an unthreaded mortal's offering strengthens nothing and
     *   traces `edge_missing`, which is the honest reading of a stranger
     *   leaving a comb on some stones.
     * - `place` (weight 4 in star) — `apply_condition` on `$here`, landing
     *   `trait.condition.location.tended_shrine` on the stones themselves.
     */
    consequenceDraw: ['thread', 'place'],
    /**
     * `branchOnStep` is inert on a linear template — there are no choiceIds to
     * key `variants` on, so `fallback` carries the whole ending and the bands
     * layer over it (THR-969). Kept at 0 to match the batch-2 shape.
     *
     * Four `byOutcome` bands against ruling 7's floor of three. The axis is the
     * one the fiction already has: did anything answer, and what did the giving
     * cost. Every chip is backed by a write in its own band's reaction (Law 56)
     * — `thread_strengthen`, `apply_condition`, and `thread_weaken` on the way
     * down.
     *
     * THR-1565 retired the `critical_success` band's third chip, 'A Heading',
     * with the `encounter_seed` that backed it. The seed named no `templateId`
     * and no `query`, so `evaluateEncounterSeeds` discarded it at maturity every
     * time: the chip promised somewhere to be, and nothing ever arrived. The
     * heading stays in the band's overview, which is prose, not a claim.
     */
    aftermathConfig: {
      branchOnStep: 0,
      variants: {},
      fallback: {
        overview:
          'The gift is in the hollow and the knees are wet, and the walk back starts whether '
          + 'or not anything came of it. Stones keep no record. The one who left the last gift '
          + 'here never learned what happened to it either.',
        changes: [],
        reactions: [
          {
            id: 'shrine_offering.start_the_walk_back',
            label: 'Start the walk back',
            intent: 'The rite is done either way, and the light is going.',
            effects: [],
          },
        ],
        byOutcome: {
          critical_success: {
            overview:
              'What arrives is not a voice. It is a heading — the plain sense of which way to '
              + 'go, arriving whole, the way a hand laid on the shoulder turns someone without '
              + 'saying anything. The gift stays in the hollow and is gone by morning. Behind, '
              + 'the stones sit differently: a shrine that has been given to and has answered '
              + 'is a shrine people start stopping at.',
            changes: [
              {
                id: 'shrine_offering.the_line_pulls_tight',
                kind: 'trait',
                title: 'The Line Pulls Tight',
                causeClause: 'They gave the one thing that cost them and stayed to hear the reply',
                detail: 'The thread between god and giver runs shorter than it did at dusk.',
                polarity: 'gain',
                category: 'bond',
                direction: 'gain',
                stateNoun: { text: 'thread', tooltipId: 'ui.thread' },
                concepts: [{ text: 'runs shorter than it did at dusk' }],
              },
              {
                id: 'shrine_offering.tended_stones',
                kind: 'trait',
                title: 'A Tended Shrine',
                causeClause: 'The hollow was filled properly and did not stay full',
                detail: 'The stones here are being kept, and the next traveller up the road will see it.',
                polarity: 'gain',
                category: 'boon',
                direction: 'gain',
                stateNoun: {
                  text: 'tended',
                  entityId: 'trait.condition.location.tended_shrine',
                  visualKind: 'attachment',
                },
                // THR-1462 — the stones themselves, now that `$here` is a chip anchor.
                //
                // The ticket asked for this on `stateNoun`, and that is no longer the
                // lawful channel: THR-1472 (director ruling 2026-09-12, gated by THR-1480)
                // holds that a `stateNoun` names the **state object** the band wrote — the
                // condition — and never the thing carrying it. A place carrying a location
                // condition is the carrier exactly as a mortal is, so moving the noun to
                // `$here` would trade one asymmetry for a rule that landed after this
                // ticket was filed.
                //
                // The concept channel is where "the object the sentence is about" belongs,
                // and it is a first-class anchor (`declaredChipAnchors` walks it). So the
                // tag still reads `BOON · TENDED` and routes to the condition's page, and
                // the stones are what the player clicks — which is what the ticket was
                // actually after. Same shape The Beast in the Granary already ships: the
                // noun on the condition, the ground on a concept.
                concepts: [{ text: 'The stones here', entityId: '$here', visualKind: 'location' }],
              },
            ],
            reactions: [
              {
                id: 'shrine_offering.follow_the_heading',
                label: 'Follow the heading',
                intent: 'It arrived plain enough to walk on. Waiting for a second one would be greed.',
                effects: [
                  {
                    kind: 'thread_strengthen',
                    ascendantId: '$ascendant',
                    mortalId: '$actor',
                    delta: 0.12,
                    reason: 'Gave at the stones and stayed for the reply.',
                  },
                  {
                    kind: 'apply_condition',
                    conditionTraitId: 'trait.condition.location.tended_shrine',
                    targetLocationId: '$here',
                    intensity: 0.55,
                    durationTicks: 72,
                  },
                ],
              },
            ],
          },
          success_at_cost: {
            overview:
              'Something answers, and it is worth what it cost, and what it cost is still '
              + 'standing. The ring went into the hollow — the ring that was meant to settle a '
              + 'debt somebody else is still counting. The stones took it without comment, '
              + 'which is how stones take everything.',
            changes: [
              {
                id: 'shrine_offering.paid_in_the_wrong_coin',
                kind: 'trait',
                title: 'Paid in the Wrong Coin',
                causeClause: 'The gift that was heard was the gift that was owed elsewhere',
                detail: 'The thread runs shorter, and there is a debt still standing behind it.',
                polarity: 'gain',
                category: 'bond',
                direction: 'gain',
                stateNoun: { text: 'thread', tooltipId: 'ui.thread' },
                concepts: [{ text: 'a debt still standing behind it' }],
              },
            ],
            reactions: [
              {
                id: 'shrine_offering.let_the_debt_wait',
                label: 'Leave the debt standing',
                intent: 'It was going to be settled late in any case. Now it will be settled later.',
                effects: [
                  {
                    kind: 'thread_strengthen',
                    ascendantId: '$ascendant',
                    mortalId: '$actor',
                    delta: 0.07,
                    reason: 'Gave what was owed elsewhere, and was heard.',
                  },
                  {
                    kind: 'recent_event',
                    eventType: 'narrative',
                    message: 'The ring went to the shrine and the debt it was meant for is still open.',
                    significance: 0.4,
                  },
                ],
              },
            ],
          },
          failure: {
            overview:
              'Wind, and the stones, and the light going out of the sky in the order it always '
              + 'does. The gift sits in the hollow looking like an item on a rock. No part of '
              + 'the rite was done badly. It simply was not answered, which is most of what '
              + 'happens at shrines.',
            changes: [],
            reactions: [
              {
                id: 'shrine_offering.walk_out_in_the_dark',
                label: 'Walk out in the dark',
                intent: 'Nothing came. The road home does not care either way.',
                effects: [
                  {
                    kind: 'recent_event',
                    eventType: 'narrative',
                    message: 'A gift was left at the stones and nothing came of it.',
                    significance: 0.25,
                  },
                ],
              },
            ],
          },
          critical_failure: {
            overview:
              'The wind does all the talking and it gets taken for an answer. What walks out of '
              + 'the shrine is a certainty built on site out of cold and wanting, and it points '
              + 'the way the wind happened to be blowing. A god that is spoken for has less to '
              + 'say next time.',
            changes: [
              {
                id: 'shrine_offering.answered_themselves',
                kind: 'trait',
                title: 'Answered Themselves',
                causeClause: 'They put a voice into the hush and then believed it',
                detail: 'The thread between god and giver has gone slack, and neither end pulled it.',
                polarity: 'loss',
                category: 'bond',
                direction: 'loss',
                stateNoun: { text: 'thread', tooltipId: 'ui.thread' },
                concepts: [{ text: 'gone slack' }],
              },
            ],
            reactions: [
              {
                id: 'shrine_offering.set_off_on_it',
                label: 'Set off on it',
                intent: 'It felt like an answer at the time, and there is no second opinion to be had out here.',
                effects: [
                  {
                    kind: 'thread_weaken',
                    ascendantId: '$ascendant',
                    mortalId: '$actor',
                    delta: 0.1,
                    reason: 'Manufactured a reply at the stones and left on it.',
                  },
                  {
                    kind: 'recent_event',
                    eventType: 'narrative',
                    message: 'They left the shrine sure of a heading nobody gave them.',
                    significance: 0.5,
                  },
                ],
              },
            ],
          },
        },
      },
    },
    steps: [
      {
        id: 'shrine_offering.select',
        name: 'Choose the Gift',
        reach: 'star',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        purposeLine: 'Weigh what to give',
        factorLines: [
          { text: 'The same coin has been in the pack since spring, kept for this.', polarity: 'for' },
          { text: 'The pack holds three days of food and one knife, both spoken for.', polarity: 'against' },
        ],
        narrative: 'A god is owed better than the cheapest item in the pack. {actor} turns the pack out onto a flat stone and looks at it: coin, a comb, dried meat, a ring off a dead man\'s hand.',
        successAtCostAfterimage: '{actor} gives the ring. {actor} had kept it to pay a debt, and now that debt stays unpaid.',
        criticalSuccessAfterimage: '{actor} picks the coin kept since spring at once. It is the gift {actor} always meant to bring.',
        criticalFailureAfterimage: '{actor} picks the broken comb and calls it a humble gift. {actor} knows it is the cheapest item in the pack.',
        nudges: [
          {
            // Shared generic pool — the `focus` family.
            id: 'shrine.count_it_honestly',
            name: 'Count it honestly',
            essenceCost: 1,
            forecastDelta: 0.06,
            imageTag: 'generic.focus',
            effectLine: 'Clear their eye, so they judge each item in the pack at its worth.',
            bandProse: {
              success: 'With a clear eye, {actor} sees which item will cost {them} the most to give up, and picks it.',
              near_miss: '{actor} judges each item at its worth, and picks the worn one only after a long look at the coin.',
            },
          },
          {
            id: 'shrine.feel_the_weight',
            name: 'Feel the weight',
            sphere: 'spirit',
            essenceCost: 2,
            forecastDelta: 0.11,
            imageTag: 'generic.blessing',
            effectLine: 'Make them sense what each item would cost them to lose.',
            bandProse: {
              success_at_cost: '{actor} feels how much the ring will cost {them} to lose, and gives it anyway.',
              failure: '{actor} feels no loss in any item on the stone, so the gift costs {them} little.',
            },
          },
          {
            id: 'shrine.remember_the_asking',
            name: 'Remember the asking',
            sphere: 'mind',
            essenceCost: 2,
            forecastDelta: 0.10,
            imageTag: 'generic.memory',
            effectLine: 'Bring back what they mean to ask for, so the gift fits the request.',
            bandProse: {
              failure: '{actor} remembers the request clearly, but cannot match any item in the pack to it.',
              critical_failure: '{actor} remembers the request so clearly that every item looks too small for it, and {they} give{s} the cheapest one.',
            },
          },
          {
            // THR-1130 (batch 3) — was `shrine.let_the_grain_show` / "Let the
            // grain show". Batch 2's calibration applied to the residue: `Let`
            // can open an imperative, so it is not a lexicon gap — but the
            // doctrine's bar is an *instruction*, and "Let the grain show" is a
            // permission. Renamed rather than widening the verb list, id and
            // name together so the two cannot drift.
            id: 'shrine.read_the_grain',
            name: 'Read the grain',
            sphere: 'matter',
            essenceCost: 2,
            forecastDelta: 0.09,
            imageTag: 'generic.matter',
            effectLine: 'Strip the shine off the goods, so each shows its true worth.',
            bandProse: {
              critical_success: 'With the shine gone, the coin shows as the item {actor} loves most.',
              near_miss: 'With the shine gone, every item looks worn and cheap, and {actor} struggles to choose.',
            },
          },
          {
            id: 'shrine.count_what_is_going',
            name: 'Count what is going',
            sphere: 'entropy',
            essenceCost: 2,
            forecastDelta: 0.08,
            imageTag: 'generic.decay',
            effectLine: 'Show them which goods will spoil or wear out soon.',
            bandProse: {
              failure: '{actor} sees which goods will spoil soon, and gives the shrine one of those.',
            },
          },
          {
            // Trait-only card: cost 0, the price paid by being this person.
            id: 'shrine.give_the_good_one',
            name: 'Give the good one',
            requiredTrait: 'trait.core.core_integrity.virtue',
            essenceCost: 0,
            forecastDelta: 0.08,
            imageTag: 'generic.oath',
            effectLine: 'Draw on their integrity, so they offer the thing they would miss.',
            bandProse: {
              near_miss: '{actor} gives the item {they} will miss, and regrets it at once.',
            },
          },
        ],
        onSuccess: {
          narrative: '{actor} chooses a worn item {they} use{s} every day and will miss. {actor} holds it ready for the stones.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} picks the item {they} would have thrown out by autumn. It is a cheap gift, and {actor} knows it.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'shrine_offering.place',
        name: 'Place with Reverence',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 1,
        purposeLine: 'Set it down right',
        factorLines: [
          { text: '{Their} mother did this at the same stones, and {they} watched it done.', polarity: 'for' },
          { text: '{Their} knees are wet and the light is going.', polarity: 'against' },
        ],
        narrative: 'An offering is placed, never dropped. {actor} kneels at the weathered stones, holds the gift a while on both palms, and sets it in the hollow where rain has worn a dish.',
        successAtCostAfterimage: 'The gift goes into the hollow properly. {actor} kneels so long on the wet stone that {their} knees stay stiff for days.',
        criticalSuccessAfterimage: 'The gift sits in the hollow exactly where it should. {actor} feels sure the offering is made right.',
        criticalFailureAfterimage: '{actor} fumbles the gift, and it drops into the wet grass. {actor} picks it out muddy and sets it in the hollow, ashamed.',
        nudges: [
          {
            // Shared generic pool — the `focus` family.
            id: 'shrine.steady_the_hands',
            name: 'Steady the hands',
            essenceCost: 1,
            forecastDelta: 0.06,
            imageTag: 'generic.focus',
            effectLine: 'Calm their grip, so the gift goes down cleanly.',
            bandProse: {
              success: '{actor}\'s hands stay steady, and the gift goes into the hollow cleanly.',
              near_miss: '{actor}\'s hands shake just before letting go. The gift catches on the edge of the hollow, and {actor} pushes it in.',
            },
          },
          {
            id: 'shrine.keep_the_old_form',
            name: 'Keep the old form',
            sphere: 'order',
            essenceCost: 2,
            forecastDelta: 0.11,
            imageTag: 'generic.memory',
            effectLine: 'Bring the ancient rite to mind, so they follow its steps.',
            bandProse: {
              failure: '{actor} follows every step of the old rite, but goes through them by rote without meaning them.',
              critical_failure: '{actor} fixes on getting the old rite right, and fumbles the gift while going through the steps.',
            },
          },
          {
            id: 'shrine.find_the_hollow',
            name: 'Find the hollow',
            sphere: 'matter',
            essenceCost: 2,
            forecastDelta: 0.10,
            imageTag: 'generic.matter',
            effectLine: 'Guide their hands to the worn dish in the stone.',
            bandProse: {
              near_miss: '{actor}\'s hands find the hollow late, under moss, and {actor} has to move the gift into it.',
            },
          },
          {
            id: 'shrine.warm_it_first',
            name: 'Warm it first',
            sphere: 'life',
            essenceCost: 2,
            forecastDelta: 0.08,
            imageTag: 'generic.warmth',
            effectLine: 'Put the heat of their body into the gift, so it arrives carrying its owner.',
            bandProse: {
              success_at_cost: '{actor} warms the gift in {their} hands before setting it down, and feels the loss sharply once {they} let{s} go.',
              near_miss: '{actor} warms the gift in {their} hands, but it is cold again by the time it touches the stone.',
            },
          },
          {
            // THR-1130 (batch 3) — was `shrine.let_it_fall_true` / "Let it fall
            // true". Same calibration; "Trust the hand" is the instruction the
            // permission was standing in for, and keeps the chaos-sphere sense
            // that aiming is the problem.
            id: 'shrine.trust_the_hand',
            name: 'Trust the hand',
            sphere: 'chaos',
            essenceCost: 2,
            forecastDelta: 0.09,
            imageTag: 'generic.luck',
            effectLine: 'Let chance guide the placing, so aim stops mattering.',
            bandProse: {
              critical_success: '{actor} does not aim, and by chance the gift lands in the centre of the hollow.',
              near_miss: '{actor} does not aim, and by chance the gift lands just off the dish. {actor} has to push it in.',
            },
          },
          {
            // Trait-only card: cost 0, the price paid by being this person.
            id: 'shrine.mean_it_going_down',
            name: 'Mean it going down',
            requiredTrait: 'trait.core.core_integrity.virtue',
            essenceCost: 0,
            forecastDelta: 0.08,
            imageTag: 'generic.oath',
            effectLine: 'Make their sincerity plain as the gift touches stone.',
            bandProse: {
              failure: '{actor} means the offering with all {their} heart, and still the stones give no sign.',
            },
          },
        ],
        onSuccess: {
          narrative: 'The gift is in the hollow. For a breath the air over the stones turns heavy and still, and {actor} knows the gift is taken.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} sets the gift in the hollow, and no sign comes that it is taken. {actor} stays kneeling on wet knees.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'shrine_offering.listen',
        name: 'Listen for an Answer',
        reach: 'star',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 2,
        purposeLine: 'Stay past the rite',
        factorLines: [
          { text: 'No one is waiting, and there is no bed to reach by dark.', polarity: 'for' },
          { text: 'Most who wait at these stones hear the wind and go home.', polarity: 'against' },
        ],
        narrative: 'The faithful stay on after the gift is down. {actor} keeps the knee on wet stone and listens through the wind for whatever sits behind it.',
        successAtCostAfterimage: '{actor} gets {their} answer: a clear sense of which road to take. By then the cold is deep in {their} legs, and {actor} has to pull on the stones to stand.',
        criticalSuccessAfterimage: '{actor} rises with a heading: a plain sense of which road to take next. {actor} turns to face it before leaving the stones.',
        criticalFailureAfterimage: 'No reply comes, and {actor} takes the wind for one. {actor} sets off in the direction the wind is blowing, sure it is a sign.',
        nudges: [
          {
            // Shared generic pool — the `focus` family.
            id: 'shrine.outlast_the_cold',
            name: 'Outlast the cold',
            essenceCost: 1,
            forecastDelta: 0.06,
            imageTag: 'generic.focus',
            effectLine: 'Keep their body warm on the wet stone, so they stay.',
            bandProse: {
              success: 'The warmth keeps {actor} on the stone past the hour most people leave, and {actor} is still there when the heading comes.',
              near_miss: 'The warmth keeps {actor} on the stone until dusk, and {actor} has to walk home in the dark.',
            },
          },
          {
            id: 'shrine.listen_past_the_wind',
            name: 'Listen past the wind',
            sphere: 'spirit',
            essenceCost: 2,
            forecastDelta: 0.12,
            imageTag: 'generic.light',
            effectLine: 'Separate any reply from the noise of the gusts.',
            bandProse: {
              failure: '{actor} listens past the wind and hears no reply behind it.',
              critical_failure: '{actor} listens so hard past the gusts that {they} take{s} the wind itself for the reply.',
            },
          },
          {
            id: 'shrine.hold_the_last_light',
            name: 'Hold the last light',
            sphere: 'time',
            essenceCost: 2,
            forecastDelta: 0.10,
            imageTag: 'generic.time-slow',
            effectLine: 'Delay the dusk, so the wait does not run out of daylight.',
            bandProse: {
              near_miss: 'The dusk comes late, and {actor} spends most of the extra light waiting for the wind to drop.',
            },
          },
          {
            // THR-1130 (batch 3) — was `shrine.let_the_dark_come` / "Let the
            // dark come". Same calibration. Waiting for the dark is the act;
            // permitting it was never something the player could do.
            id: 'shrine.wait_for_dark',
            name: 'Wait for dark',
            sphere: 'darkness',
            essenceCost: 2,
            forecastDelta: 0.09,
            imageTag: 'generic.dark',
            effectLine: 'Bring the night early, so there is less to distract them.',
            bandProse: {
              critical_success: 'Night comes early and the wind dies. In the dark {actor} understands the heading clearly.',
              near_miss: 'Night comes early, and in the dark {actor} hears {their} own heartbeat and almost takes it for the reply.',
            },
          },
          {
            id: 'shrine.set_down_the_wanting',
            name: 'Set down the wanting',
            sphere: 'mind',
            essenceCost: 2,
            forecastDelta: 0.11,
            imageTag: 'generic.ward',
            effectLine: 'Quiet their own desires, so the request stays honest.',
            bandProse: {
              success_at_cost: '{actor} stops hoping for one answer in particular. {actor} gets a heading, and it is not the one {actor} wanted.',
              failure: '{actor} sets aside {their} own wants, and forgets what {they} came to ask along with them.',
            },
          },
          {
            // Trait-only card: cost 0, the price paid by being this person.
            id: 'shrine.wait_one_hour_more',
            name: 'Wait one hour more',
            requiredTrait: 'trait.core.core_hope.virtue',
            essenceCost: 0,
            forecastDelta: 0.08,
            imageTag: 'generic.oath',
            effectLine: 'Draw on their hope, so they stay past the point of giving up.',
            bandProse: {
              near_miss: '{actor}\'s hope keeps {them} waiting long past dark. {actor} gets a cold, stiff knee for the extra time.',
              critical_failure: '{actor}\'s hope keeps {them} waiting long past sense, and {they} walk{s} home in the dark sure of an answer {they} made up.',
            },
          },
        ],
        onSuccess: {
          narrative: '{actor} becomes certain of a heading. No voice or light comes, only a clear sense of which road to take next.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 1.0 },
            tagFilters: ['#divine'],
          },
        },
        onFailure: {
          narrative: 'No reply comes before dark. {actor} gets up cold, with the gift given and no answer to carry home.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  {
    id: 'encounter.read_the_stars',
    stakes: {
      goal: 'read the old markers in the moonless sky',
      risk: 'lose the reading at first light',
      won: 'carried the reading down off the hill intact',
      lost: 'lost every word of the reading at first light',
    },
    name: 'Read the Night Sky',
    locationTypes: ['wilderness', 'camp', 'oasis', 'battleground'],
    reachPrimary: 'star',
    reachSecondary: 'eye',
    encounterType: 'explore',
    threatRating: 'trivial',
    intrinsicTier: 'background',
    motivations: ['revelation_discretion', 'tradition_novelty'],
    steps: [
      {
        id: 'read_stars.observe',
        name: 'Chart the Constellations',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the `{adj}` mad-lib shape (batch 12, divination
        // slice).
        narrative: 'Clear sky, no moon. {actor} lies back on cold ground and finds the old markers first — the Forge, the Wanderer, the Broken Crown.',
        onSuccess: {
          narrative: 'The stars are where they should be. {actor} takes the season off them, and the north, and one reading that will keep until morning.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'Cloud comes in off the west. {actor} gets half the sky and loses the half that mattered.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'read_stars.interpret',
        name: 'Read the Portents',
        reach: 'star',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'Stars give time and direction to anybody who looks up. The rest of it they give to whoever is still lying there at the third hour.',
        onSuccess: {
          narrative: 'The pattern says one clear word and no more. {actor} could not repeat it aloud, and makes the next three decisions faster than {they} would have.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The stars are only stars tonight. {actor} gets up, brushes the dew off {their} back, and allows that the fault may be the reader.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'read_stars.divine',
        name: 'Accept the Omen',
        reach: 'star',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'An omen does not instruct. It puts weight on one side of a scale that was already tipping, and leaves the walking to the walker.',
        onSuccess: {
          narrative: '{actor} takes the reading down off the hill intact: a warning, or a promise, or a question that will need answering before winter.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 1.0 },
            tagFilters: ['#divine'],
          },
        },
        onFailure: {
          narrative: 'It fades like a dream at first light. {actor} keeps the certainty of having been told, and not one word of what.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  {
    id: 'encounter.tend_the_dead',
    stakes: {
      goal: 'lay the restless dead to rest under a cairn',
      risk: 'leave a rough cairn that will not last winter',
      won: 'laid the dead to rest under a lasting cairn',
      lost: 'raised a rough cairn that will not last winter',
    },
    name: 'Tend the Resting Dead',
    locationTypes: ['battleground', 'ruins', 'ruined_village', 'ruined_city'],
    reachPrimary: 'star',
    reachSecondary: 'heart',
    encounterType: 'assist',
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ['mercy_ruthlessness', 'tradition_novelty'],
    steps: [
      {
        id: 'tend_dead.find',
        name: 'Find the Unquiet',
        reach: 'star',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        narrative: 'Not all the dead rest well. {actor} walks the killing ground, listening for the whispers of those who linger.',
        onSuccess: {
          narrative: '{actor} finds them — not ghosts, not yet, but echoes of pain caught between the world and the door out of it.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'The dead are silent. Perhaps they rest after all. Perhaps {actor} simply cannot hear them.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'tend_dead.rites',
        name: 'Speak the Words',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: '{actor} does not know the proper rites for every faith, every culture, every fallen soul. But grief is a universal language.',
        onSuccess: {
          narrative: 'The words are imperfect. The intent is not. The air eases, and the ground feels lighter underfoot.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor}\'s words fall flat. The dead want a name, a kin, a truth — and {actor} can offer none of the three.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'tend_dead.mark',
        name: 'Mark the Place',
        reach: 'star',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 2,
        narrative: 'The last duty: mark the place so others know. A cairn. A carved stone. A marker that says: here, people mattered.',
        onSuccess: {
          narrative: '{actor} raises a cairn that will outlast the season. Passers-by will stop at the spot, and know the dead here were counted.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.70, condition: 0.20, bestowed_power: 0.10 },
            tagFilters: ['#divine'],
          },
        },
        onFailure: {
          narrative: 'The cairn is rough and badly stacked. It will not survive the winter. But the attempt was made.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { condition: 0.80, possession: 0.20 },
            tagFilters: ['#divine'],
          },
        },
      },
    ],
  },
  {
    id: 'encounter.blessing_of_passage',
    stakes: {
      goal: 'bless the road for travelers',
      risk: 'leave a blessing that fades by the next rain',
      won: 'blessed the road for all who walk it after',
      lost: 'left a thin blessing that fades by the next rain',
    },
    name: 'Bless the Road',
    locationTypes: ['camp', 'hamlet', 'oasis', 'farmland'],
    reachPrimary: 'veil',
    reachSecondary: 'star',
    encounterType: 'create',
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ['tradition_novelty', 'mercy_ruthlessness'],
    steps: [
      {
        id: 'bless_road.prepare',
        name: 'Prepare the Blessing',
        reach: 'veil',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        // THR-1101 batch 8: `{they} carry` was the pronoun-plus-bare-verb defect batches
        // 3–7 each met — `{s}` cannot reach a verb inside a subordinate clause, so a
        // gendered render read "she carry". Pronoun subject dropped rather than patched.
        narrative: 'Travelers deserve safe roads. {actor} gathers salt, water, and one word of protection, taken from whatever faith is close to hand.',
        onSuccess: {
          narrative: 'The materials are simple and the faith is sincere. Both are what the work needs, and {actor} has both.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'The faith falters before it reaches {actor}\'s hands. A blessing said in doubt is a sentence said out loud.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'bless_road.walk',
        name: 'Walk the Boundary',
        reach: 'veil',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: '{actor} walks the road\'s edge, scattering salt at the crossroads and touching each boundary stone. The words come without being reached for.',
        onSuccess: {
          narrative: 'The road feels different underfoot — lighter, less grudging, as if the ground has stopped bracing against being walked on.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The road takes the effort and does not change. {actor} cannot tell whether the blessing set or ran off into the dirt.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'bless_road.seal',
        name: 'Seal with Conviction',
        reach: 'veil',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'The final word is the hardest. It has to carry far enough to still be there when the next traveler comes through.',
        onSuccess: {
          narrative: 'Done. Travelers will feel it without knowing what it is — an easier mile, and weather that turns kind at the right hour.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.70, condition: 0.20, bestowed_power: 0.10 },
            tagFilters: ['#divine'],
          },
        },
        onFailure: {
          narrative: 'The blessing is thin. It will fade before the next rain. But for one day, the road was safer.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { condition: 0.80, possession: 0.20 },
            tagFilters: ['#divine'],
          },
        },
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════
  //  STONE EASY & LOCATION-SPECIFIC (was: only 1 easy — temple_expansion)
  // ═══════════════════════════════════════════════════════════════════

  {
    id: 'encounter.patch_the_walls',
    stakes: {
      goal: 'patch the fortress wall down to the footing',
      risk: 'leave a patch the foundation will undo',
      won: 'patched the wall and braced its foundation',
      lost: 'patched the wall over a shifting foundation',
    },
    name: 'Patch the Walls',
    locationTypes: ['castle', 'fort', 'tower', 'ruined_tower'],
    reachPrimary: 'stone',
    reachSecondary: 'iron',
    encounterType: 'build',
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ['tradition_novelty', 'courage_prudence'],
    steps: [
      {
        id: 'patch_walls.assess',
        name: 'Survey the Damage',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        narrative: '{actor} runs a hand along the stonework, testing mortar joints with a thumbnail. Every fortress tells its age in cracks.',
        onSuccess: {
          narrative: 'The weak points are catalogued — here, where frost has pried; there, where a siege engine left its mark and nobody wrote it down.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} misses the deeper cracks, the ones hidden behind moss and forty years of nobody looking.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'patch_walls.repair',
        name: 'Mix and Lay',
        reach: 'stone',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 3,
        narrative: 'Mortar, water, aggregate, patience. {actor} works with cold hands, pressing new life into old stone.',
        onSuccess: {
          narrative: 'The patch holds. Not elegant, but sound — the wall is whole again where it was failing.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The mortar cures wrong — too wet, too fast. {actor}\'s patch will need patching.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'patch_walls.reinforce',
        name: 'Brace the Foundation',
        reach: 'stone',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 3,
        narrative: 'The surface is repaired. But the foundation beneath the crack — that is what decides whether the wall stands through winter.',
        onSuccess: {
          narrative: '{actor} braces the foundation with cairn-stone and iron pins. This wall will stand another generation at least.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The foundation shifts under the repair. {actor}\'s work is adequate above ground and a question below it.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  {
    id: 'encounter.dig_a_well',
    stakes: {
      goal: 'dig and line a well that holds',
      risk: 'leave a leaking well for someone else to finish',
      won: 'dug and lined a well of clean water',
      lost: 'left a leaking well for someone else to finish',
    },
    name: 'Dig a Well',
    locationTypes: ['hamlet', 'farmland', 'camp', 'oasis'],
    reachPrimary: 'stone',
    reachSecondary: 'eye',
    encounterType: 'build',
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ['mercy_ruthlessness', 'tradition_novelty'],
    steps: [
      {
        id: 'dig_well.divine_water',
        name: 'Find the Water',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        narrative: 'Water is down there. The question is where, and how deep. {actor} reads the land — the way grass grows greener in one line, the way mud persists after rain.',
        onSuccess: {
          narrative: '{actor} drives a stake into the spot and turns the sod back. Mud. Good mud. The water is close.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'Dry earth, then more dry earth. {actor} chose the wrong spot, and the spot took three days to say so.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'dig_well.dig',
        name: 'Break the Ground',
        reach: 'stone',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 3,
        narrative: 'Spade, bucket, aching shoulders. {actor} digs steadily, one load at a time, deeper and deeper.',
        onSuccess: {
          narrative: 'Water seeps into the hole — clear, cold, and rising. {actor} cups a palmful and drinks. The well is true.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The walls of the hole collapse inward. {actor} climbs out covered in clay and starts considering a different site.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'dig_well.line',
        name: 'Line and Cap',
        reach: 'stone',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 3,
        narrative: 'A hole is not a well. {actor} lines the shaft with dressed stone, builds a rim, mounts a windlass. Craft is what turns a pit into water a village can rely on.',
        onSuccess: {
          narrative: 'The well is finished. Clean water, close to where people live. {actor} leaves behind the one kind of work that will outlast {them}.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The lining shifts. The well works, and it leaks — usable, not permanent. The finishing falls to whoever comes after.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  {
    id: 'encounter.clear_the_rubble',
    stakes: {
      goal: 'clear the rubble down to the old foundation',
      risk: 'waste the day on broken stone',
      won: 'cleared down to a sound foundation and a cache',
      lost: 'found only more rubble under the rubble',
    },
    name: 'Clear the Rubble',
    locationTypes: ['ruins', 'ruined_village', 'ruined_city', 'ruined_tower', 'battleground'],
    reachPrimary: 'stone',
    reachSecondary: 'iron',
    encounterType: 'build',
    threatRating: 'trivial',
    intrinsicTier: 'background',
    motivations: ['tradition_novelty', 'courage_prudence'],
    steps: [
      {
        id: 'clear_rubble.sort',
        name: 'Sort What Can Be Saved',
        reach: 'stone',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        narrative: '{actor} picks through the wreckage with care — good stone here, rotten timber there, a hinge that still works.',
        onSuccess: {
          narrative: 'A tidy pile of salvage grows. {actor} finds enough sound material to make the clearing worth the week.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'Everything is cracked, warped, or ruined past saving. The rubble gives back broken stone and a wasted day.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'clear_rubble.haul',
        name: 'Haul and Stack',
        reach: 'iron',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'The heavy work. {actor} lifts, drags, and stacks until the arms stop registering the weight, turning chaos into cleared ground.',
        onSuccess: {
          narrative: 'The site is clear. For the first time in years, the ground beneath the ruin sees daylight. A foundation could go down here.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor}\'s strength gives out before the job is done. Half-cleared rubble is worse than untouched rubble.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'clear_rubble.discover',
        name: 'What Lies Beneath',
        reach: 'stone',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 2,
        narrative: 'Beneath the rubble the original foundation shows itself — and now and then, what somebody took the trouble to bury under it.',
        onSuccess: {
          narrative: '{actor} uncovers the foundation line, intact and true. Set into it, a sealed compartment, still whole.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.6, condition: 0.4 },
            tagFilters: ['#ancient'],
          },
        },
        onFailure: {
          narrative: 'The foundation is too far gone to tell much. Under the rubble was more rubble.',
          reputationDelta: -0.08,
        },
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════
  //  IRON TRIVIALS — LOCATION-FLAVORED (was: only generic sharpen_blades)
  // ═══════════════════════════════════════════════════════════════════

  {
    id: 'encounter.drill_the_watch',
    stakes: {
      goal: 'drill the watch until it holds under a false alarm',
      risk: 'watch the watch scatter at the false alarm',
      won: 'drilled the watch until it held under a false alarm',
      lost: 'watched the watch scatter at the false alarm',
    },
    name: 'Drill the Watch',
    locationTypes: ['castle', 'fort', 'camp', 'town'],
    reachPrimary: 'iron',
    reachSecondary: 'heart',
    encounterType: 'lead',
    threatRating: 'trivial',
    intrinsicTier: 'background',
    motivations: ['courage_prudence', 'loyalty_ambition'],
    steps: [
      {
        id: 'drill_watch.assemble',
        name: 'Call the Muster',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        narrative: '{actor} rings the bell and watches who comes running and who comes when it suits them. Discipline starts at the muster or it does not start.',
        onSuccess: {
          narrative: 'Full turnout, faster than {actor} expected. Not sharp, but present and willing, which is the harder half.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'Half the watch is late. Two are drunk. {actor} holds the post and has not yet been granted what the post is supposed to come with.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'drill_watch.run',
        name: 'Run the Drill',
        reach: 'iron',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'Posts, rotations, challenge-and-response. {actor} drills the basics past boredom and into reflex.',
        onSuccess: {
          narrative: 'By the third repetition the watch moves without thinking about it. {actor} says so once, out loud — this will hold through the night.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'Confusion at the third post. The rotation collapses into an argument about whose relief was whose. {actor} will run it again tomorrow.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'drill_watch.test',
        name: 'Test with a Surprise',
        reach: 'iron',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: '{actor} stages a test — a false alarm, an intruder who is only a sergeant in a borrowed cloak — to see whether the drill holds when it is not expected.',
        onSuccess: {
          narrative: 'The watch responds. Not cleanly, but the drill holds. When it happens for real they will be ready enough.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'Panic. The watch scatters in four directions. {actor} calls a halt and starts again from the muster, because that is where it came apart.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  {
    id: 'encounter.spar_with_a_stranger',
    stakes: {
      goal: 'earn a nod from the stranger in the sparring yard',
      risk: 'walk off bruised and beaten in the yard',
      won: 'earned the stranger\'s nod with blunt steel',
      lost: 'lost the last exchange and bowed out bruised',
    },
    name: 'Spar with a Stranger',
    locationTypes: ['town', 'city', 'camp', 'fort'],
    reachPrimary: 'iron',
    reachSecondary: 'eye',
    encounterType: 'duel',
    threatRating: 'trivial',
    intrinsicTier: 'background',
    motivations: ['courage_prudence', 'loyalty_ambition'],
    steps: [
      {
        id: 'spar_stranger.size_up',
        name: 'Size Up the Opponent',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the `{adj}`/`{verb}` mad-lib shape (duel-family batch).
        narrative: 'A stranger in the yard. Good stance, calm eyes, blunt steel on the rack behind {them}. {actor} watches {them} move and reads the story the body tells.',
        onSuccess: {
          narrative: 'Left-handed, favors the riposte, drops the shoulder before striking. {actor} has the measure of them before the first touch.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} misjudges the stranger\'s reach by a hand. The first exchange will teach it properly.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'spar_stranger.cross',
        name: 'Cross Blades',
        reach: 'iron',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'The first touch. Blunt steel rings in the cold morning air. {actor} tests, feints, and learns.',
        onSuccess: {
          narrative: 'Three exchanges, and {actor} finds the rhythm. The stranger grins — they have found a morning worth getting up for.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The stranger is faster than advertised. {actor} takes one across the forearm that will be purple by noon, and adjusts. Learning hurts.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'spar_stranger.respect',
        name: 'Earn the Nod',
        reach: 'iron',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'A sparring match ends when one of them does enough to be worth acknowledging. {actor} presses for the last exchange.',
        onSuccess: {
          narrative: 'The stranger lowers the blade and nods once. No words are offered and none are needed — steel says it plainly enough.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 1.0 },
            tagFilters: ['#combat'],
          },
        },
        onFailure: {
          narrative: 'The stranger takes the last exchange cleanly and does not make a show of it. {actor} bows, bruised, and files the lesson.',
          reputationDelta: -0.08,
        },
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════
  //  SHADOW TRIVIALS — LOCATION-FLAVORED (was: only pickpocket)
  // ═══════════════════════════════════════════════════════════════════

  {
    id: 'encounter.case_the_joint',
    stakes: {
      goal: 'learn the guard rota and the ways in',
      risk: 'be marked by the watch at the corner',
      won: 'learned the building better than its sleepers',
      lost: 'could not put a price on the strongroom',
    },
    name: 'Case the Joint',
    locationTypes: ['city', 'capital', 'town', 'castle'],
    reachPrimary: 'shadow',
    reachSecondary: 'eye',
    encounterType: 'explore',
    threatRating: 'trivial',
    intrinsicTier: 'background',
    motivations: ['revelation_discretion', 'loyalty_ambition'],
    steps: [
      {
        id: 'case_joint.observe',
        name: 'Watch and Count',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the mad-lib shape (explore-family batch, survey slice).
        narrative: '{actor} finds a doorway with a view and settles in for the evening. How many guards, on what hours, and which of the doors does not quite sit in its frame.',
        onSuccess: {
          narrative: 'The pattern comes clear by the second night: the shift changes late, the north corner is unwatched for the length of it, and a kitchen boy props the side door with a boot to smoke.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'Three nights, and the pattern refuses to settle. The guard rota turns on a schedule {actor} cannot find from the outside, which is either good practice or bad luck.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'case_joint.map',
        name: 'Map the Approaches',
        reach: 'shadow',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'Knowing the inside is half of it. {actor} walks the outside — alleys, rooftops, the drain that runs under the yard — at hours when walking there is unremarkable.',
        onSuccess: {
          narrative: 'Three routes in, two out, and a third out through a cooper\'s yard that no one has thought to watch since the cooper died. {actor} commits all six to memory and writes down none of them.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'A watchman marks {actor} standing too long at the same corner and says so, pleasantly, which is worse than shouting. That corner is spent now, and so is that face for a fortnight.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'case_joint.assess',
        name: 'Judge the Risk',
        reach: 'shadow',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'Every job carries a price that is only ever paid on failure. {actor} sets what is inside against what the magistrate here does to people caught inside, and the second figure is the easier one to learn.',
        onSuccess: {
          narrative: '{actor} knows the building better than the people sleeping in it. The risk has a number now, and the number is survivable. The decision stops being a guess and becomes a choice.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 1.0 },
            tagFilters: ['#shadow'],
          },
        },
        onFailure: {
          narrative: 'The figures will not come out. {actor} cannot price the strongroom without opening it, and cannot open it without paying the price first. Uncertainty has buried more thieves than watchmen have.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  {
    id: 'encounter.dead_drop',
    // THR-2128: stakes and every line rewritten from scratch to Prose Doctrine v2, plus
    // the missing afterimage ladder and a pure-fill dealt hand on every step.
    stakes: {
      goal: 'pass the message on and leave unseen',
      risk: 'be followed back to their lodging',
      won: 'passed the message on and left unseen',
      lost: 'was seen by a watcher who will know them again',
      lostBadly: 'was followed back to their lodging',
    },
    name: 'Service a Dead Drop',
    locationTypes: ['town', 'city', 'capital', 'camp'],
    // THR-2128: `urban` is the only class wholly inside this placement, so it is the
    // only one declared (plan decision 2). The camp falls back to the urban line,
    // which is written to read right there too. Subtype set unchanged.
    settings: ['urban'],
    openings: {
      urban: '{name} arrives at {location} in the morning with a message to pass on.',
    },
    reachPrimary: 'shadow',
    reachSecondary: 'heart',
    encounterType: 'trade',
    threatRating: 'trivial',
    intrinsicTier: 'background',
    motivations: ['revelation_discretion', 'loyalty_ambition'],
    steps: [
      {
        id: 'dead_drop.approach',
        name: 'Walk the Route',
        reach: 'shadow',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        narrative: 'The message must go into a hiding place, for a contact {actor} has never met. The last messenger on this route was followed and has not been seen since.\n\n{actor} must reach the hiding place without being followed.',
        successAtCostAfterimage: 'No one follows {actor}, but the long route takes all morning. {actor} reaches the hiding place late and loses half a day.',
        criticalSuccessAfterimage: '{actor} spots the man following {them} and leads him off in the wrong direction. {actor} reaches the hiding place alone.',
        criticalFailureAfterimage: 'A man follows {actor} from the start. {actor} reaches the hiding place knowing that the man is watching.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['shadow', 'journey'] },
        onSuccess: {
          narrative: '{actor} takes a long route and doubles back twice. No one follows {actor} to the hiding place.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} sees the same face twice in the crowd. {actor} goes on to the hiding place, but cannot be sure the man has gone.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'dead_drop.exchange',
        name: 'Make the Exchange',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 1,
        narrative: 'The hiding place is a loose stone in an old wall. The contact\'s reply should be behind it.\n\n{actor} must leave the message and take the reply without anyone seeing.',
        successAtCostAfterimage: '{actor} makes the exchange, but tears the reply pulling it from the wall. Half of it is lost.',
        criticalSuccessAfterimage: '{actor} makes the exchange, and the reply holds more than {actor} expected: a name, a date, and the place of a meeting.',
        criticalFailureAfterimage: '{actor} drops the reply in the street, and a passer-by picks it up and hands it back. That stranger has now seen {actor}\'s face and the paper.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['finesse', 'social'] },
        onSuccess: {
          narrative: '{actor} leaves the message and takes the reply. The reply gives a name and a date.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The hiding place is empty, and the contact has left no reply. {actor} leaves the message anyway.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'dead_drop.vanish',
        name: 'Vanish into the Crowd',
        reach: 'shadow',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'The message is left. Anyone who saw {actor} at the wall could follow {actor} to the next contact.\n\n{actor} must leave without being recognised.',
        successAtCostAfterimage: '{actor} gets away unseen, but only by leaving {location} for the rest of the day. {actor} loses a day\'s work.',
        criticalSuccessAfterimage: '{actor} gets away unseen, and sees who was watching the hiding place. {actor} will know that face again.',
        criticalFailureAfterimage: 'A watcher follows {actor} back to {their} lodging. {actor} must find a new place to sleep before nightfall.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['shadow', 'peril'] },
        onSuccess: {
          narrative: '{actor} slips into the crowd and is gone. No one follows {actor} from the wall.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 1.0 },
            tagFilters: ['#shadow'],
          },
        },
        onFailure: {
          narrative: 'A man in a doorway watches {actor} for too long. He does not follow, but he will know {actor} again.',
          reputationDelta: -0.08,
        },
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════
  //  LOCATION-GAP FILLS (castle, fort, mining, tower, wilderness)
  // ═══════════════════════════════════════════════════════════════════

  {
    id: 'encounter.inspect_the_armoury',
    stakes: {
      goal: 'count the armoury and get repairs signed off',
      risk: 'file a report that changes nothing',
      won: 'counted the armoury and got the requisition signed',
      lost: 'filed a vague report that will change nothing',
    },
    name: 'Inspect the Armoury',
    locationTypes: ['castle', 'fort'],
    reachPrimary: 'eye',
    reachSecondary: 'gold',
    encounterType: 'explore',
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ['courage_prudence', 'tradition_novelty'],
    steps: [
      {
        id: 'inspect_armoury.count',
        name: 'Count the Stock',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the mad-lib shape (explore-family batch, survey slice).
        narrative: '{actor} walks the racks with a slate: swords, spears, shields, bows. Two columns only — fit for use, and rusted past a smith\'s help.',
        onSuccess: {
          narrative: 'The count comes out at forty-three serviceable blades, eleven shields, and a crossbow wanting a string. Enough to arm a wall, and not enough to lose any of it.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'A messenger takes {actor} away at the second rack and the count never resumes. The figure that goes in the ledger is an estimate, and estimates have a habit of becoming the number everyone plans around.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'inspect_armoury.test',
        name: 'Test the Quality',
        reach: 'iron',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: '{actor} draws a blade at random and tries the edge, the weight in the hand, the temper against a thumbnail. An armoury says more about a garrison than its commander does.',
        onSuccess: {
          narrative: 'Good steel under clean oil, and the racks arranged so the worst blades are drawn first at drill. The quartermaster is doing the job unwatched, which is the only test worth running.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'Pitted edges, shields warped where they were stacked wet, and a rack of spears with the heads gone loose. The armoury has been signed off every month by a name {actor} can read on the ledger.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'inspect_armoury.report',
        name: 'File the Report',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'An inspection without a report is a walk through a shed. {actor} sits down with the slate and turns four days of counting into a page a commander will actually read.',
        onSuccess: {
          narrative: 'The report runs to one page and a schedule: what to repair this month, what to replace before winter, what to requisition and from whom. The commander reads it twice and signs the requisition that evening.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.70, condition: 0.20, bestowed_power: 0.10 },
            tagFilters: ['#combat'],
          },
        },
        onFailure: {
          narrative: 'The report says the armoury needs attention and stops there. No rack numbers, no smith named, no line to draw the money against. It will be filed, and the racks will look the same in spring.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { condition: 0.80, possession: 0.20 },
            tagFilters: ['#combat'],
          },
        },
      },
    ],
  },
  {
    id: 'encounter.shore_up_the_mine',
    // THR-1953 (S3): the world half of the outcome research row (THR-1872).
    outcomeEffects: {
      failure: [{ kind: 'economy_shift', quantity: 'stock', amount: -W_STOCK.small, good: 'deposit' }],
      critical_failure: [{ kind: 'economy_shift', quantity: 'stock', amount: -W_STOCK.small, good: 'deposit' }],
    },
    stakes: {
      goal: 'shore up the mine\'s rotten timbers',
      risk: 'see a timber crack and the section closed',
      won: 'shored up the timbers, and the cart passed',
      lost: 'saw a timber crack and the section closed off',
    },
    name: 'Shore Up the Mine',
    locationTypes: ['mining'],
    reachPrimary: 'stone',
    reachSecondary: 'eye',
    encounterType: 'build',
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ['tradition_novelty', 'courage_prudence'],
    steps: [
      {
        id: 'shore_mine.inspect',
        name: 'Inspect the Timbers',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        narrative: '{actor} taps the support beams and listens. Good wood answers differently from rot. A mine gives its warnings to anyone willing to stand still for them.',
        onSuccess: {
          narrative: 'Three beams need replacing and one of them needs replacing today. {actor} marks them in chalk and moves deeper.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor}\'s ear isn\'t tuned to timber. The mine keeps its secrets and its schedule.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'shore_mine.brace',
        name: 'Cut and Brace',
        reach: 'stone',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 3,
        narrative: 'New timber against old stone. {actor} cuts, fits, and hammers fast, because the ceiling has started making noise.',
        onSuccess: {
          narrative: 'The new brace takes the weight. The groaning stops. {actor} wipes dust from {their} face and moves to the next beam.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The fit is wrong — too short, too green. {actor} braces it anyway and hopes the timber holds through winter.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'shore_mine.test',
        name: 'Test the Load',
        reach: 'stone',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 2,
        narrative: 'The real test: driving a loaded cart through the shored section. If the timbers hold under it, the mine stays open.',
        onSuccess: {
          narrative: 'The cart passes. The timbers hold. The mine earns another season, and {actor} earns a nod from men who do not hand them out.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'A timber cracks under load. Nobody is buried, and the section is closed off. More work tomorrow.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  {
    id: 'encounter.map_the_passages',
    stakes: {
      goal: 'map the passages and the way back out',
      risk: 'run out of lamp oil with the bottom unmapped',
      won: 'mapped the passages and the way back out',
      lost: 'ran low on oil with the bottom third unmapped',
    },
    name: 'Map the Passages',
    locationTypes: ['ruins', 'ruined_tower', 'ruined_city', 'mining'],
    reachPrimary: 'eye',
    reachSecondary: 'stone',
    encounterType: 'explore',
    threatRating: 'trivial',
    intrinsicTier: 'background',
    motivations: ['revelation_discretion', 'tradition_novelty'],
    steps: [
      {
        id: 'map_passages.enter',
        name: 'Mark the Entrance',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the mad-lib shape (explore-family batch, survey slice).
        narrative: '{actor} scratches a chalk mark at the entrance and starts the tally. Left hand on the wall, paces counted under the breath, a knot in a cord at every hundred.',
        onSuccess: {
          narrative: 'The first junction goes down on the slate: three passages, two of them blind within twenty paces, one that drops. The cord has four knots in it.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} loses the count at the second turning and will not admit which side of it. Chalk does not hold on wet stone; by the return trip the marks are grey smears at knee height.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'map_passages.chart',
        name: 'Chart the Depths',
        reach: 'stone',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'Deeper, the rock changes and starts giving useful answers. {actor} reads the strata, the draught, and where the water chooses to run. Underground has a geography of its own, and it is not the surface one.',
        onSuccess: {
          narrative: 'The chart comes together rough and correct: distances paced, elevations guessed within a fathom, and the route back marked in a heavier hand than the rest.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'Two of the passages meet where the chart says they cannot. {actor} has drawn a map of a place that does not exist, using measurements taken from one that does.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'map_passages.complete',
        name: 'Complete the Survey',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 2,
        narrative: 'The last passages, and the lamp oil is a real number now. {actor} walks the remaining branches on tired legs, marking each dead end so the next surveyor need not walk it twice.',
        onSuccess: {
          narrative: 'The map is finished. It is ugly and it is right. Anyone carrying a copy gets in, and — the part that matters — gets back out.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 1.0 },
            tagFilters: ['#ancient'],
          },
        },
        onFailure: {
          narrative: 'The oil runs low before the legs do, which settles it. {actor} hands over a chart of the upper levels with the bottom third left blank, and marks the blank honestly rather than guessing at it.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  {
    id: 'encounter.catalogue_the_tower',
    stakes: {
      goal: 'catalogue every book in the tower library',
      risk: 'leave half the library uncatalogued',
      won: 'catalogued every book in the tower',
      lost: 'catalogued only two walls of the four',
    },
    name: 'Catalogue the Tower Library',
    locationTypes: ['tower'],
    reachPrimary: 'eye',
    reachSecondary: 'veil',
    encounterType: 'explore',
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ['revelation_discretion', 'tradition_novelty'],
    steps: [
      {
        id: 'catalogue_tower.inventory',
        name: 'Take Inventory',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the mad-lib shape (explore-family batch, survey slice).
        narrative: 'Dust, cobwebs, and the smell of vellum that has been damp at least once. {actor} starts at the bottom shelf and works upward, counting spines and writing the number at the end of each run.',
        onSuccess: {
          narrative: 'Two hundred and thirty texts, fourteen scrolls, and three cases still sealed with wax that has a sigil pressed into it. {actor} now knows the size of the job.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'The shelving follows no order {actor} can find — not subject, not age, not size. One section gets counted twice, and an alcove behind the stair gets missed until the light moves.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'catalogue_tower.classify',
        name: 'Classify the Contents',
        reach: 'veil',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 3,
        narrative: 'Not every book in a tower is only a book. {actor} goes along the shelves with a palm out, feeling for the ones warmer than the room has any reason to make them.',
        onSuccess: {
          narrative: 'Seven answer the hand. Three of those are warded on top of it, and one is warm enough to read by. {actor} moves each with a cloth and does not open the warm one.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The whole room reads the same to {actor}\'s hand — faintly wrong, and uniformly so. The tower is either hiding which books matter, or the honest answer is all of them.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'catalogue_tower.record',
        name: 'Record the Finds',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 2,
        narrative: 'A catalogue is worth exactly its accuracy. {actor} writes title, condition, subject, and — where the hand felt one — the signature, for every text on the shelves.',
        onSuccess: {
          narrative: 'The catalogue is complete down to the water damage on the third shelf. Scholars will use it for a century, and none of them will learn whose winter it cost.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.70, condition: 0.20, bestowed_power: 0.10 },
            tagFilters: ['#knowledge'],
          },
        },
        onFailure: {
          narrative: 'The catalogue covers two walls of the four. Good enough that the next reader does not repeat the work, not good enough to find one named book without walking the shelves.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { condition: 0.80, possession: 0.20 },
            tagFilters: ['#knowledge'],
          },
        },
      },
    ],
  },
  {
    id: 'encounter.gather_firewood',
    stakes: {
      goal: 'lay in a dry, covered woodstack',
      risk: 'pile wet wood rough against the wall',
      won: 'laid in a dry, covered woodstack',
      lost: 'piled the wood rough against the wall',
    },
    name: 'Gather Firewood',
    locationTypes: ['wilderness', 'camp', 'farmland', 'ruins'],
    reachPrimary: 'stone',
    reachSecondary: 'eye',
    encounterType: 'acquire',
    threatRating: 'trivial',
    intrinsicTier: 'background',
    motivations: ['tradition_novelty', 'mercy_ruthlessness'],
    steps: [
      {
        id: 'gather_wood.find',
        name: 'Find the Good Wood',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        narrative: 'Not all wood burns clean. {actor} hunts the dry timber — standing deadwood, storm-fallen oak, any trunk with two seasons of drying behind it.',
        onSuccess: {
          narrative: '{actor} finds a windfall — a dead oak, bark-stripped and bone-dry. Enough to burn hot for days.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'Green wood, wet wood, punky wood that crumbles at the axe. {actor} collects what there is, knowing it will smoke more than it burns.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'gather_wood.carry',
        name: 'Bundle and Carry',
        reach: 'stone',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'Finding wood is easy. Carrying enough of it back is the work. {actor} bundles, ties, and shoulders the load.',
        onSuccess: {
          narrative: 'A full bundle, well-tied and balanced across the shoulders. The camp will eat warm tonight because {actor} did the carrying.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The bundle splits halfway back and the best of it goes down a bank. {actor} arrives with half a load and aching shoulders.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'gather_wood.stack',
        name: 'Stack for the Season',
        reach: 'stone',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'A proper woodstack is engineering. Air flow, rain cover, the oldest wood where the hand reaches first. {actor} stacks with care.',
        onSuccess: {
          narrative: 'The stack is tight, covered, and ordered oldest to greenest. Months of warmth, secured against weather and theft.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 1.0 },
            tagFilters: ['#survival'],
          },
        },
        onFailure: {
          narrative: 'The stack collapses twice. {actor} piles it rough against the wall and hopes the rain holds off.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  {
    id: 'encounter.prospect_the_seam',
    stakes: {
      goal: 'stake a claim on the seam before dark',
      risk: 'pay the filing fee on a seam already filed',
      won: 'staked the claim and entered it at the assay office',
      lost: 'paid the filing fee on a seam already filed',
    },
    // THR-2048 — the claim staked is held; a failed stake stakes nothing and never takes a
    // claim away, but the filing fee the stakes name is spent (review gate round 1).
    outcomeEffects: {
      critical_success: [HOLD_CLAIM],
      success: [HOLD_CLAIM],
      success_at_cost: [HOLD_CLAIM],
      failure: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP_SMALL }],
      critical_failure: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP }],
    },
    name: 'Prospect the Seam',
    locationTypes: ['mining', 'wilderness', 'ruins'],
    reachPrimary: 'gold',
    reachSecondary: 'stone',
    encounterType: 'explore',
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ['revelation_discretion', 'asceticism_extravagance'],
    steps: [
      {
        id: 'prospect_seam.sample',
        name: 'Take Samples',
        reach: 'stone',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        // THR-1101: authored out of the mad-lib shape (explore-family batch, survey slice).
        narrative: '{actor} takes a hammer to the face and works along it, a sample every few paces. Grain, colour, and how the stone breaks — three questions, asked over and over.',
        onSuccess: {
          narrative: 'The breaks come away clean and heavy, and the colour holds through six samples running. The seam goes back into the hill rather than along it. Worth the next week.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'The good rock stops a handspan behind the face. What looked like a seam is a skin over ordinary stone — the find that has ruined every prospector who stopped sampling early.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'prospect_seam.estimate',
        name: 'Estimate the Yield',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: '{actor} does the arithmetic on a board: depth, richness, the cost of hauling it to a road. A seam that pays at the face can still lose money by the time it reaches a buyer.',
        onSuccess: {
          narrative: 'The numbers come out on the right side, with room left over for the winter the figures do not know about yet. {actor} checks them once more and lets {themselves} believe it.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'Too deep, too much rock on top, and forty miles to a road that carries a cart. The ore is there. Getting it out costs more than it sells for.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'prospect_seam.stake',
        name: 'Stake the Claim',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 2,
        narrative: 'A find is only a find if it can be held. {actor} builds cairns at the corners and blazes the trees along the boundary, which is the law here and also the argument.',
        onSuccess: {
          narrative: 'The claim is staked, the boundary walked with a witness, and the entry made at the assay office before dark. {actor} owns a piece of the mountain on paper, which is the only place ownership has ever lived.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.8, condition: 0.2 },
            tagFilters: ['#stone'],
          },
        },
        onFailure: {
          narrative: 'There is a cairn at the north corner already, weathered by one winter. {actor} did the survey work and another prospector did the paperwork, and only the second of those counts.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  {
    id: 'encounter.wildcraft_shelter',
    stakes: {
      goal: 'build a dry shelter from what the land offers',
      risk: 'spend the night in a shelter that leaks',
      won: 'built a shelter that stayed dry in the rain',
      lost: 'spent the night under a roof that leaked in three places',
    },
    name: 'Build a Wildcraft Shelter',
    locationTypes: ['wilderness', 'unexplored_poi', 'battleground'],
    reachPrimary: 'stone',
    reachSecondary: 'eye',
    encounterType: 'build',
    threatRating: 'trivial',
    intrinsicTier: 'background',
    motivations: ['tradition_novelty', 'courage_prudence'],
    steps: [
      {
        id: 'wildcraft_shelter.site',
        name: 'Choose the Site',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        narrative: 'Not too close to water, not too exposed to wind, not beneath anything that might fall. {actor} reads the terrain with a survivor\'s eye.',
        onSuccess: {
          narrative: 'Good ground: dry, out of the prevailing wind, with a natural windbreak on two sides.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} picks a spot that looks right and drains badly. Tomorrow\'s rain will make the case.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'wildcraft_shelter.build',
        name: 'Raise the Shelter',
        reach: 'stone',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'Branches, bracken, bark. {actor} builds with what the land offers — no nails, no rope, just knowledge and effort.',
        onSuccess: {
          narrative: 'The shelter stands: low, snug, and dry enough. Not comfortable, but alive. {actor} crawls inside having earned it.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The frame collapses as soon as {actor} adds the roof layer. Back to the first three branches.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'wildcraft_shelter.improve',
        name: 'Weatherproof',
        reach: 'stone',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 2,
        narrative: 'The difference between surviving the night and surviving the week is weatherproofing. {actor} layers, seals, and banks the walls up with earth.',
        onSuccess: {
          narrative: 'Rain drums on the roof. Inside stays dry. {actor} watches the weather from the other side of it and allows a rare smile.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'Leaks in three places. {actor} spends the night moving pots around and cursing the wind.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  {
    id: 'encounter.negotiate_passage',
    // THR-2128: stakes and every line rewritten from scratch to Prose Doctrine v2, plus
    // the missing afterimage ladder and a pure-fill dealt hand on every step. No
    // setting class is whole inside this placement, so no `settings`: the arrival
    // sentence leads step 0's narrative instead (plan decision 2).
    stakes: {
      goal: 'get through the checkpoint on good terms',
      risk: 'be pushed through the checkpoint without their pack',
      won: 'got through the checkpoint and may pass again',
      lost: 'got through, but will not be let through again',
      lostBadly: 'was pushed through the checkpoint without their pack',
    },
    name: 'Negotiate Safe Passage',
    locationTypes: ['wilderness', 'camp', 'fort', 'hamlet'],
    reachPrimary: 'heart',
    reachSecondary: 'gold',
    encounterType: 'trade',
    threatRating: 'easy',
    intrinsicTier: 'background',
    motivations: ['mercy_ruthlessness', 'loyalty_ambition'],
    steps: [
      {
        id: 'negotiate_passage.approach',
        name: 'Make the Approach',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        narrative: '{actor} comes to {location} and finds the road closed by armed guards.\n\nThe guards stopped a merchant this morning and took his cart. They let through only the people they trust.\n\n{actor} must convince them that {actor} is no threat.',
        successAtCostAfterimage: 'The guards believe {actor}, but only after they search {actor}\'s pack and keep the knife they find in it.',
        criticalSuccessAfterimage: 'The guard captain takes a liking to {actor} at once and offers {them} a seat by the fire while they talk.',
        criticalFailureAfterimage: '{actor} reaches into {their} pack too fast, and a guard knocks {actor} down. The guards still hear {actor} out, but with a spear held at {their} throat.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['social', 'presence'] },
        onSuccess: {
          narrative: 'The guards see that {actor} is a traveller and not a threat. They lower their spears and listen.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'The guards do not trust {actor}. They keep their spears raised, but they will still hear what {actor} offers.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'negotiate_passage.terms',
        name: 'Agree the Terms',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 1,
        narrative: 'The guards will let {actor} pass for a price. They ask for coin, a favour, or news from the road.\n\n{actor} must agree a price that {actor} can pay.',
        successAtCostAfterimage: 'The guards agree, but part of the price is carrying a guard\'s letter to a town far off {actor}\'s road.',
        criticalSuccessAfterimage: '{actor} tells the guards about bandits on the road behind. The news is worth more to them than coin, and they ask no other price.',
        criticalFailureAfterimage: '{actor} pays the price, and then the guards raise it. {actor} pays again and has little coin left for the road.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['social', 'insight'] },
        onSuccess: {
          narrative: '{actor} pays a fair toll in coin. The guards agree to let {actor} pass.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The guards ask a high price, and {actor} pays it. They agree to let {actor} pass, but they still do not trust {actor}.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'negotiate_passage.honour',
        name: 'Honour the Agreement',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'The price is paid. The guards walk {actor} through their post and watch for any sign of a trick.\n\n{actor} must keep to the terms until {actor} is past the last guard.',
        successAtCostAfterimage: '{actor} gets through, but the guards make {actor} wait until dark before letting {them} go. {actor} must travel the next stretch of road at night.',
        criticalSuccessAfterimage: '{actor} crosses without trouble. The guards give {actor} a token to show at the next checkpoint on the road.',
        criticalFailureAfterimage: 'A guard says that {actor} has broken the terms. The guards take {actor}\'s pack and push {actor} through without it.',
        deal: { count: DEAL_DEFAULT_COUNT, tags: ['presence', 'journey'] },
        onSuccess: {
          narrative: '{actor} keeps to the terms and crosses without trouble. The guards will let {actor} through again.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.70, condition: 0.20, bestowed_power: 0.10 },
            tagFilters: ['#gold'],
          },
        },
        onFailure: {
          narrative: 'A guard takes offence at a joke {actor} makes. {actor} gets through, but the guards will not let {actor} pass here again.',
          reputationDelta: -0.08,
          rewardPool: {
            categoryWeights: { condition: 0.80, possession: 0.20 },
            tagFilters: ['#gold'],
          },
        },
      },
    ],
  },
  {
    id: 'encounter.garrison_gossip',
    stakes: {
      goal: 'piece together the garrison from mess-hall talk',
      risk: 'leave with forty true facts and no sense of them',
      won: 'pieced together the garrison from mess-hall talk',
      lost: 'left with forty true facts and no sense of them',
    },
    name: 'Garrison Gossip',
    locationTypes: ['castle', 'fort', 'tower'],
    reachPrimary: 'eye',
    reachSecondary: 'shadow',
    encounterType: 'explore',
    threatRating: 'trivial',
    intrinsicTier: 'background',
    motivations: ['revelation_discretion', 'loyalty_ambition'],
    steps: [
      {
        id: 'garrison_gossip.listen',
        name: 'Sit and Listen',
        reach: 'heart',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        // THR-1101 (batch 13, hearsay slice).
        narrative: 'The mess hall after dark. {actor} nurses a cup and lets the talk go past — complaints, boasts, the same three stories the garrison tells about itself.',
        onSuccess: {
          narrative: 'The complaints are the useful part. By the third round {actor} knows who is obeyed, who is only feared, and which watch nobody volunteers for.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'The table goes quiet when {actor} sits, then starts up again on the weather. They are not unfriendly. They are simply not going to do this tonight.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'garrison_gossip.steer',
        name: 'Steer the Conversation',
        reach: 'shadow',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 1,
        narrative: 'A question with the weight taken out of it, set down at the right moment. {actor} steers by agreeing with the wrong man at the right time.',
        onSuccess: {
          narrative: 'Nobody notices doing it. Between them the table gives up troop strength, how long the stores last, and precisely which of the commander\'s orders get quietly rounded off.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'One question too many, and a sergeant changes the subject with some skill. {actor} drinks the rest of the cup and lets it go. The table will remember the question longer than the answer.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'garrison_gossip.file',
        name: 'File It Away',
        reach: 'eye',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'Overheard talk is not intelligence until it has been arranged. {actor} sits with it afterwards and works out which pieces contradict each other.',
        onSuccess: {
          narrative: 'The contradictions are where the useful part was hiding. {actor} walks out understanding this garrison better than the officers who file reports on it.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 1.0 },
            tagFilters: ['#eye'],
          },
        },
        onFailure: {
          narrative: 'It will not arrange. {actor} comes away with forty true statements and no idea which three matter, which is worse company than an empty notebook.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  {
    id: 'encounter.mend_fishing_nets',
    stakes: {
      goal: 'mend the fishing nets for a meal and a bed',
      risk: 'have the pay docked for a missed flaw',
      won: 'mended the nets and earned a meal and a bed',
      lost: 'had a third of the pay docked for a missed flaw',
    },
    // THR-1952 S2 — the Means half of this row of the money-encounter outcome table (THR-1872).
    outcomeEffects: {
      critical_success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP_SMALL }],
      success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP_SMALL }],
      failure: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP_SMALL }],
      critical_failure: [{ kind: 'economy_shift', quantity: 'means', amount: -MEANS_STEP_SMALL }],
    },
    name: 'Mend the Fishing Nets',
    locationTypes: ['hamlet', 'oasis', 'camp'],
    reachPrimary: 'stone',
    reachSecondary: 'heart',
    encounterType: 'assist',
    threatRating: 'trivial',
    intrinsicTier: 'background',
    motivations: ['mercy_ruthlessness', 'tradition_novelty'],
    steps: [
      {
        id: 'mend_nets.inspect',
        name: 'Find the Tears',
        reach: 'stone',
        difficulty: DIFFICULTY_BASE,
        duration: 1,
        narrative: '{actor} spreads the nets across the dock boards and runs fingers along the mesh, feeling for gaps, for weakness, for the places where the catch escapes.',
        onSuccess: {
          narrative: 'Seven tears, two worn sections, and a knot that was never properly tied. {actor} has the full picture.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} misses the subtler damage — the stretched mesh that will split under the first heavy catch.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'mend_nets.repair',
        name: 'Tie the Knots',
        reach: 'stone',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP,
        duration: 2,
        narrative: 'Net-mending is rhythmic, patient work. {actor}\'s fingers learn the pattern: loop, pull, tighten. Repeat.',
        onSuccess: {
          narrative: 'The nets are whole again. The fisher at the dock nods once — no words needed between people who understand useful work.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor}\'s knots are clumsy — too loose, or the wrong gauge. Serviceable, but a real net-mender would wince.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'mend_nets.deliver',
        name: 'Return to the Dock',
        reach: 'gold',
        difficulty: DIFFICULTY_BASE + DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'Good work deserves fair payment. {actor} returns the mended nets and settles the account.',
        onSuccess: {
          narrative: 'A meal, a bed, and the quiet satisfaction of being useful. Some days that is the whole of it.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 1.0 },
            tagFilters: ['#gold'],
          },
        },
        onFailure: {
          narrative: 'The fisher finds a flaw {actor} missed. Payment is docked a third. Fair enough.',
          reputationDelta: -0.08,
        },
      },
    ],
  },

  // ─── Party-exclusive delves (THR-74 PR 2b) ──────────────────────
  // Group-EXCLUSIVE content: `actorAffinities: ['group']` (no 'individual') +
  // `minGroupMembers: 2`. Unreachable to solo agents by construction — only a
  // company fielding ≥2 living members draws them (generateUnifiedCandidates
  // group gate, THR-74 reachability seam). Physical-challenge shaped (iron/stone
  // qualifying, shadow supporting; no heart/gold/star step), so best-member
  // substitution spotlights a different companion on each step: {actor} is the
  // acting member for that step while the others back them.
  {
    id: 'encounter.sunken_vault',
    stakes: {
      goal: 'haul the treasure out of the sunken vault',
      risk: 'leave the prize to the rising water',
      won: 'hauled the treasure out of the sunken vault',
      lost: 'lost their footing and left the prize below',
    },
    // THR-1952 S2 — the Means half of this row of the money-encounter outcome table (THR-1872).
    outcomeEffects: {
      critical_success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP }],
      success: [{ kind: 'economy_shift', quantity: 'means', amount: MEANS_STEP }],
    },
    name: 'The Sunken Vault',
    locationTypes: ['ruins', 'ruined_tower', 'ruined_city', 'mining', 'unexplored_poi'],
    sublocationTypes: ['sublocation-type.dungeon'],
    reachPrimary: 'iron',
    reachSecondary: 'stone',
    encounterType: 'explore',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    actorAffinities: ['group'],
    minGroupMembers: 2,
    motivations: ['courage_prudence', 'loyalty_ambition'],
    steps: [
      {
        id: 'sunken_vault.door',
        name: 'The Sealed Door',
        reach: 'iron',
        difficulty: MODERATE_DIFFICULTY_BASE,
        duration: 1,
        narrative: 'A slab of black stone bars the vault, swollen shut by centuries of flood. It will not yield to one pair of hands. {actor} sets their shoulder to it while the others find their grip.',
        onSuccess: {
          narrative: '{actor} braces and the company heaves as one; the slab grinds inward on a gasp of stale air.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'The slab holds. {actor} slips on the wet floor and the company loses the grip they had won, breath spent for nothing.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'sunken_vault.channels',
        name: 'The Drowned Channels',
        reach: 'shadow',
        difficulty: MODERATE_DIFFICULTY_BASE + MODERATE_DIFFICULTY_STEP,
        duration: 2,
        narrative: 'Beyond the door the passages fork and flood, half-submerged and lightless. {actor} reads the current where the others see only black water, calling the turnings back over their shoulder.',
        onSuccess: {
          narrative: '{actor} finds the dry line through the maze, and the company wades after their voice into the vault\'s heart.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} misreads a fork and the company backs out of a dead flooded gallery, colder and turned around.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'sunken_vault.haul',
        name: 'The Rising Water',
        reach: 'stone',
        difficulty: MODERATE_DIFFICULTY_BASE + MODERATE_DIFFICULTY_STEP * 2,
        duration: 3,
        narrative: 'The prize sits on a plinth as the water climbs their knees, then their waists. {actor} takes the weight and the company forms a chain to pass it back toward the light before the vault drowns them with it.',
        onSuccess: {
          narrative: '{actor} bears the load hand to hand up the chain, and the company breaks the surface soaked and laughing, the vault\'s treasure between them.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.5, condition: 0.3, bestowed_power: 0.2 },
            tagFilters: ['#ancient'],
          },
        },
        onFailure: {
          narrative: 'The water wins. {actor} loses their footing and the company hauls each other out empty-handed, the prize left to the dark below.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  {
    id: 'encounter.broken_span',
    stakes: {
      goal: 'get the company across the chasm and out',
      risk: 'be overrun and lose the company\'s haul',
      won: 'got the company across and out with the prize',
      lost: 'was overrun, and the company fled without its haul',
    },
    name: 'The Broken Span',
    locationTypes: ['ruins', 'ruined_tower', 'mining', 'unexplored_poi', 'cavern'],
    sublocationTypes: ['sublocation-type.dungeon'],
    reachPrimary: 'stone',
    reachSecondary: 'iron',
    encounterType: 'explore',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    actorAffinities: ['group'],
    minGroupMembers: 2,
    motivations: ['courage_prudence', 'loyalty_ambition'],
    steps: [
      {
        id: 'broken_span.anchor',
        name: 'The Anchor',
        reach: 'stone',
        difficulty: MODERATE_DIFFICULTY_BASE,
        duration: 1,
        narrative: 'The bridge has fallen into a chasm with no bottom the light can find. {actor} drives a line into the living rock while the company tests every span of it with their weight.',
        onSuccess: {
          narrative: '{actor} sets the anchor true; it takes the strain of them all without a groan.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'The rock crumbles around {actor}\'s spike. The company draws back from the edge, the crossing still ahead and no purchase won.',
          reputationDelta: -0.02,
        },
      },
      {
        id: 'broken_span.crossing',
        name: 'The Crossing',
        reach: 'iron',
        difficulty: MODERATE_DIFFICULTY_BASE + MODERATE_DIFFICULTY_STEP,
        duration: 2,
        narrative: '{actor} goes first across the swaying line, hand over hand above the dark, the others feeding the rope and watching the anchor hold.',
        onSuccess: {
          narrative: '{actor} reaches the far ledge and turns to belay the rest; one by one the company crosses into the deep on their strength.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} swings hard into the far wall and the company hauls them back bruised; the span is not crossed this way.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'broken_span.rearguard',
        name: 'The Rearguard',
        reach: 'iron',
        difficulty: MODERATE_DIFFICULTY_BASE + MODERATE_DIFFICULTY_STEP * 2,
        duration: 3,
        narrative: 'Something in the dark has smelled them cross. {actor} holds the choke at the ledge\'s mouth while the company drags their prize clear behind.',
        onSuccess: {
          narrative: '{actor} breaks the pursuit at the narrow place, and the company withdraws intact into open air, the deep sealed behind them.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { condition: 0.4, possession: 0.4, bestowed_power: 0.2 },
            tagFilters: ['#ancient'],
          },
        },
        onFailure: {
          narrative: 'The choke gives. {actor} is overrun and the company scatters for the light, leaving more behind than they carried out.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  {
    id: 'encounter.hollow_watch',
    stakes: {
      goal: 'bring the warren down on the nest',
      risk: 'lose part of the company in the collapse',
      won: 'brought the warren down on the nest',
      lost: 'barely cleared the early collapse, and lost people',
    },
    name: 'The Hollow Watch',
    locationTypes: ['ruins', 'ruined_city', 'mining', 'fort', 'unexplored_poi'],
    sublocationTypes: ['sublocation-type.dungeon', 'sublocation-type.barracks'],
    reachPrimary: 'iron',
    reachSecondary: 'stone',
    encounterType: 'explore',
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    actorAffinities: ['group'],
    minGroupMembers: 2,
    motivations: ['courage_prudence', 'loyalty_ambition'],
    steps: [
      {
        id: 'hollow_watch.breach',
        name: 'The Breach',
        reach: 'iron',
        difficulty: HARD_DIFFICULTY_BASE,
        duration: 2,
        narrative: 'The warren has grown up into the ruin\'s bones, and what nests there must be cleared before it spreads. {actor} takes the first dark mouth of it while the company packs in close behind their back.',
        onSuccess: {
          narrative: '{actor} carries the threshold and the company floods the breach behind them, driving the nesting things back off their own ground.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: 'The breach turns into a killing box. {actor} is forced back onto the company and they give up the mouth of it, bloodied.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'hollow_watch.line',
        name: 'The Line',
        reach: 'stone',
        difficulty: HARD_DIFFICULTY_BASE + HARD_DIFFICULTY_STEP,
        duration: 3,
        narrative: 'Deeper in, the warren comes for them from every gallery at once. {actor} anchors the line in a chamber they can hold while the others fight shoulder to shoulder around them.',
        onSuccess: {
          narrative: '{actor} will not be moved, and the company holds the chamber until the tide of them breaks and thins.',
          reputationDelta: 0.08,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The line bends. {actor} is cut from the others for a heartbeat too long, and the company gives ground it will have to win twice.',
          reputationDelta: -0.04,
        },
      },
      {
        id: 'hollow_watch.collapse',
        name: 'The Collapse',
        reach: 'iron',
        difficulty: HARD_DIFFICULTY_BASE + HARD_DIFFICULTY_STEP * 2,
        duration: 3,
        narrative: 'One deep gallery holds the heart of the warren. {actor} sets the last props to fall while the company buys the moments it takes, everyone counting the same breaths.',
        onSuccess: {
          narrative: '{actor} brings the gallery down on the nest and the company runs out ahead of the dust, the hollow watch finally silent behind them.',
          reputationDelta: 0.15,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { condition: 0.4, bestowed_power: 0.35, possession: 0.25 },
            tagFilters: ['#ancient'],
          },
        },
        onFailure: {
          narrative: 'The collapse comes early. {actor} barely clears the fall and the company counts heads in the dark outside, not liking the number.',
          reputationDelta: -0.1,
        },
      },
    ],
  },

  // ─── Band counter-encounters (THR-731 PR 2) ─────────────────────
  // The band's side of a contested engagement. `bandOpposition.synthesizeBandCounter`
  // picks one of these by `bandRole` when a band is walked into, and the pair resolves
  // through the shipped TB-044 contested path.
  //
  // They are ordinary group-exclusive templates, deliberately: a band is a company,
  // and a defender band standing its watch or a raider band working a road is a
  // perfectly good encounter for it to draw on its own. Fencing them off into a
  // synth-only pool would have been the special-casing this ticket is under orders to
  // resist — and would have left them unreachable and unverifiable in a live run.
  //
  // Two steps, not three: the answering side is reacting, not mounting an expedition.
  {
    id: 'encounter.band_defend',
    stakes: {
      goal: 'hold the hall doorway against the strangers',
      risk: 'give ground and leave the hall open',
      won: 'held the hall doorway against the strangers',
      lost: 'gave ground and left the hall open',
    },
    name: 'Hold the Ground',
    locationTypes: ['hamlet', 'town', 'city', 'capital', 'castle', 'fort', 'tower', 'temple', 'shrine'],
    sublocationTypes: ['sublocation-type.barracks', 'sublocation-type.guild-hall'],
    reachPrimary: 'iron',
    reachSecondary: 'eye',
    encounterType: 'duel',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    actorAffinities: ['group'],
    minGroupMembers: 2,
    motivations: ['courage_prudence', 'loyalty_ambition'],
    steps: [
      {
        id: 'band_defend.mark',
        name: 'The Mark',
        reach: 'eye',
        difficulty: MODERATE_DIFFICULTY_BASE,
        duration: 1,
        narrative: 'Strangers with purpose in their walk, and the hall behind them to lose. {actor} counts the approach and passes the number down the line without turning their head.',
        onSuccess: {
          narrative: '{actor} reads them before they are close enough to matter, and the band is standing where it means to stand when they arrive.',
          reputationDelta: 0.04,
        },
        onFailure: {
          narrative: '{actor} misjudges the approach, and the band is still finding its ground when the strangers reach it.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'band_defend.ground',
        name: 'The Ground',
        reach: 'iron',
        difficulty: MODERATE_DIFFICULTY_BASE + MODERATE_DIFFICULTY_STEP,
        duration: 1,
        narrative: 'No speeches. {actor} sets themselves in the doorway and the others close up either side, and what the faction pays them for comes due.',
        onSuccess: {
          narrative: '{actor} holds the doorway and the band holds behind them; whatever the strangers came for, they do not leave with it.',
          reputationDelta: 0.1,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The line bends and then it is not a line. {actor} gives ground they were sent to keep, and the hall is open behind them.',
          reputationDelta: -0.08,
        },
      },
    ],
  },
  {
    id: 'encounter.band_raid',
    stakes: {
      goal: 'take the road from the ambush in the grass',
      risk: 'be met on the way in and driven back',
      won: 'took the road before anyone fought for it',
      lost: 'was met on the way in and fell back to the grass',
    },
    name: 'Take the Road',
    locationTypes: ['camp', 'farmland', 'ruins', 'ruined_village', 'ancient_road', 'oasis', 'unexplored_poi'],
    reachPrimary: 'shadow',
    reachSecondary: 'iron',
    encounterType: 'duel',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    actorAffinities: ['group'],
    minGroupMembers: 2,
    motivations: ['courage_prudence', 'loyalty_ambition'],
    steps: [
      {
        id: 'band_raid.wait',
        name: 'The Wait',
        reach: 'shadow',
        difficulty: MODERATE_DIFFICULTY_BASE,
        duration: 1,
        narrative: 'The road runs where it has always run, and the band has been in the grass beside it since before light. {actor} holds the others still with one flat hand.',
        onSuccess: {
          narrative: '{actor} keeps the band silent past the point where silence is comfortable, and nothing on the road knows they are there.',
          reputationDelta: 0.04,
        },
        onFailure: {
          narrative: 'Someone shifts, a bird goes up, and {actor} watches the road ahead of them learn exactly where they are lying.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'band_raid.spring',
        name: 'The Spring',
        reach: 'iron',
        difficulty: MODERATE_DIFFICULTY_BASE + MODERATE_DIFFICULTY_STEP,
        duration: 1,
        narrative: '{actor} comes out of the grass first because that is what going first means, and the rest of the band comes out behind them.',
        onSuccess: {
          narrative: '{actor} takes the road out from under them, and the band closes it before anyone on it decides to fight for it.',
          reputationDelta: 0.1,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'They were ready. {actor} is met on the way in, and the band goes back into the grass with less than it brought.',
          reputationDelta: -0.08,
        },
      },
    ],
  },

  // ─── Confrontation family (THR-731 PR 3) ────────────────────────
  // The company's side of a band engagement, and the reason a fight reads as a
  // confrontation rather than as whatever errand the company happened to be on
  // when it walked into one.
  //
  // All four carry `requiresOpposingBand: true`, so they are unreachable unless a
  // band is standing on the hex — these are encounters *about* a specific enemy,
  // and one that surfaces with nobody on the other side is a scene with an empty
  // chair in it. The band answers with `encounter.band_defend` / `band_raid`
  // (PR 2) and the pair resolves on the shipped TB-044 contested ladder.
  //
  // Reaches rotate across steps on purpose: best-member substitution puts a
  // different companion in {actor} for each one, so a confrontation spotlights
  // the whole company rather than its strongest fighter three times.
  {
    id: 'encounter.confront_ambush',
    stakes: {
      goal: 'break the ambush on the road',
      risk: 'leave the road to the ambushers, carrying what they can',
      won: 'broke the ambush and sent them back into the grass',
      lost: 'left the road to the ambushers, carrying what they could',
    },
    name: 'The Ambush',
    locationTypes: ['camp', 'farmland', 'ruins', 'ruined_village', 'ancient_road', 'oasis', 'unexplored_poi'],
    reachPrimary: 'eye',
    reachSecondary: 'iron',
    encounterType: 'duel',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    actorAffinities: ['group'],
    minGroupMembers: 2,
    requiresOpposingBand: true,
    motivations: ['courage_prudence', 'loyalty_ambition'],
    steps: [
      {
        id: 'confront_ambush.quiet',
        name: 'The Wrong Quiet',
        reach: 'eye',
        difficulty: MODERATE_DIFFICULTY_BASE,
        duration: 1,
        narrative: 'The birds went up a while back and have not come down. {actor} keeps walking at the same pace and looks at the treeline without turning their head.',
        onSuccess: {
          narrative: '{actor} names the shapes in the grass before the grass moves, and the company is already turning to face them when it does.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} reads the quiet as quiet. The company is strung out along the road when the road stops being empty.',
          reputationDelta: -0.03,
        },
      },
      {
        id: 'confront_ambush.rush',
        name: 'The First Rush',
        reach: 'iron',
        difficulty: MODERATE_DIFFICULTY_BASE + MODERATE_DIFFICULTY_STEP,
        duration: 1,
        narrative: 'They come out of the ground on both sides at once. {actor} meets the nearest of them before the company has finished understanding what is happening.',
        onSuccess: {
          narrative: '{actor} breaks the rush where it is thinnest, and the company comes through the gap they made instead of dying strung out along the road.',
          reputationDelta: 0.1,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The rush goes through. {actor} is turned around by it and the company is fighting in three places that cannot see each other.',
          reputationDelta: -0.06,
        },
      },
      {
        id: 'confront_ambush.break',
        name: 'The Break',
        reach: 'heart',
        difficulty: MODERATE_DIFFICULTY_BASE + MODERATE_DIFFICULTY_STEP * 2,
        duration: 1,
        narrative: 'Ambushes end when one side decides they have had enough of it. {actor} sets about making that decision for the other side.',
        onSuccess: {
          narrative: '{actor} holds the company together past the point the road expected them to run, and it is the other side that goes back into the grass.',
          reputationDelta: 0.14,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} cannot make the line hold. The company leaves the road to whoever wanted it, carrying what they can.',
          reputationDelta: -0.1,
        },
      },
    ],
  },
  {
    id: 'encounter.confront_den_assault',
    stakes: {
      goal: 'storm the den and carry out what it keeps',
      risk: 'come back out the way in, with less than they brought',
      won: 'stormed the den and carried out what it kept',
      lost: 'came back out the way in, with less than they brought',
    },
    name: 'Den Assault',
    locationTypes: ['ruins', 'ruined_tower', 'ruined_city', 'mining', 'unexplored_poi', 'cavern'],
    sublocationTypes: ['sublocation-type.dungeon'],
    reachPrimary: 'iron',
    reachSecondary: 'shadow',
    encounterType: 'duel',
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    actorAffinities: ['group'],
    minGroupMembers: 2,
    requiresOpposingBand: true,
    motivations: ['courage_prudence', 'loyalty_ambition'],
    steps: [
      {
        id: 'confront_den_assault.approach',
        name: 'The Approach',
        reach: 'shadow',
        difficulty: HARD_DIFFICULTY_BASE,
        duration: 1,
        narrative: 'Going in after them means giving up the ground they know for the ground they chose. {actor} takes the company the last stretch on the side where the wind runs the wrong way for sentries.',
        onSuccess: {
          narrative: '{actor} brings the company to the mouth of it unannounced, and whoever was supposed to be watching is still watching the road.',
          reputationDelta: 0.06,
        },
        onFailure: {
          narrative: 'Something goes over in the dark and the noise carries. {actor} arrives at a den that has had time to arrange itself.',
          reputationDelta: -0.04,
        },
      },
      {
        id: 'confront_den_assault.mouth',
        name: 'The Mouth',
        reach: 'iron',
        difficulty: HARD_DIFFICULTY_BASE + HARD_DIFFICULTY_STEP,
        duration: 1,
        narrative: 'The entrance is narrow, which cuts both ways. {actor} goes in first because the company cannot go in abreast and someone has to be the one who does not.',
        onSuccess: {
          narrative: '{actor} takes the narrow part and holds it open long enough for the company to come through behind them.',
          reputationDelta: 0.12,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The narrow part holds against them instead. {actor} is pushed back into the company, and the den keeps its door.',
          reputationDelta: -0.08,
        },
      },
      {
        id: 'confront_den_assault.deep',
        name: 'The Deep End',
        reach: 'stone',
        difficulty: HARD_DIFFICULTY_BASE + HARD_DIFFICULTY_STEP * 2,
        duration: 2,
        narrative: 'Past the entrance it opens out, and every turning belongs to them. {actor} keeps the company moving toward the part of it worth taking.',
        onSuccess: {
          narrative: '{actor} carries the company all the way in, and the den stops being anybody\'s. What was kept here is theirs to carry out.',
          reputationDelta: 0.18,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.5, condition: 0.3, bestowed_power: 0.2 },
          },
        },
        onFailure: {
          narrative: '{actor} takes the company as deep as it will go and no further. They come back out through their own way in, with less than they brought.',
          reputationDelta: -0.12,
        },
      },
    ],
  },
  {
    id: 'encounter.confront_guild_falls',
    stakes: {
      goal: 'take the guild hall and the names that run it',
      risk: 'retreat from the hall with the guild knowing whose it was',
      won: 'took the guild hall and the names that ran it',
      lost: 'retreated from the hall with the guild knowing whose it was',
    },
    name: 'The Guild Falls',
    locationTypes: ['hamlet', 'town', 'city', 'capital', 'castle', 'fort', 'tower', 'temple', 'shrine'],
    // `guild-hall`, hyphenated — the id worldgen actually mints (34 on seed 42
    // medium). Shipped as `guildhall` in PR 3 (and in `band_defend` above), which
    // matched nothing in any world and was the sole reason this capstone and the
    // band's own counter-encounter could never draw.
    sublocationTypes: ['sublocation-type.guild-hall'],
    reachPrimary: 'iron',
    reachSecondary: 'eye',
    encounterType: 'duel',
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    actorAffinities: ['group'],
    minGroupMembers: 2,
    requiresOpposingBand: true,
    motivations: ['courage_prudence', 'loyalty_ambition'],
    steps: [
      {
        id: 'confront_guild_falls.names',
        name: 'The Names',
        reach: 'eye',
        difficulty: HARD_DIFFICULTY_BASE,
        duration: 1,
        narrative: 'A guild is not a building. {actor} spends the last of the waiting working out which of the people inside it the rest of them will not stand without.',
        onSuccess: {
          narrative: '{actor} comes back with the names that matter, and the company walks in knowing who they are walking in for.',
          reputationDelta: 0.07,
        },
        onFailure: {
          narrative: '{actor} gets the shape of it and not the substance. The company goes in against a hall full of strangers.',
          reputationDelta: -0.05,
        },
      },
      {
        id: 'confront_guild_falls.door',
        name: 'The Door',
        reach: 'shadow',
        difficulty: HARD_DIFFICULTY_BASE + HARD_DIFFICULTY_STEP,
        duration: 1,
        narrative: 'They keep people on the door for exactly this. {actor} finds the way past them that does not begin with shouting.',
        onSuccess: {
          narrative: '{actor} has the company inside before the hall knows the door has been used, and the watch is behind them now instead of in front.',
          reputationDelta: 0.1,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: 'The door does what a door is for. {actor} is seen, and the hall has as long as it takes to cross the yard.',
          reputationDelta: -0.07,
        },
      },
      {
        id: 'confront_guild_falls.hall',
        name: 'The Hall',
        reach: 'iron',
        difficulty: HARD_DIFFICULTY_BASE + HARD_DIFFICULTY_STEP * 2,
        duration: 2,
        narrative: 'The whole thing comes down to a room and the people standing in it. {actor} goes at the ones whose names they came for.',
        onSuccess: {
          narrative: '{actor} takes the hall, and what the guild was is now a building and some furniture. The people who made it what it was are not standing in it.',
          reputationDelta: 0.2,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.4, condition: 0.3, bestowed_power: 0.3 },
          },
        },
        onFailure: {
          narrative: 'The hall holds. {actor} gets the company back out through the door they came in by, and the guild will know exactly whose company it was.',
          reputationDelta: -0.14,
        },
      },
    ],
  },
  {
    id: 'encounter.confront_standoff',
    stakes: {
      goal: 'end the standoff with both companies walking off',
      risk: 'back the company off and give up the ground',
      won: 'ended the standoff with both companies walking off',
      lost: 'backed the company off and gave up the ground',
    },
    name: 'The Standoff',
    locationTypes: ['hamlet', 'town', 'city', 'camp', 'farmland', 'ruins', 'ruined_village', 'ancient_road', 'oasis', 'unexplored_poi'],
    reachPrimary: 'gold',
    reachSecondary: 'iron',
    encounterType: 'duel',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    actorAffinities: ['group'],
    minGroupMembers: 2,
    requiresOpposingBand: true,
    // The non-lethal rung. Conflict at this scale should not only ever be
    // slaughter, so a decisive loss here costs cohesion and standing and takes
    // nobody's life — see `contestNonLethal` on the template type.
    contestNonLethal: true,
    motivations: ['courage_prudence', 'loyalty_ambition'],
    steps: [
      {
        id: 'confront_standoff.line',
        name: 'The Line',
        reach: 'iron',
        difficulty: MODERATE_DIFFICULTY_BASE,
        duration: 1,
        narrative: 'Nobody has drawn anything yet. {actor} steps out where the other side can count the company properly, and lets them.',
        onSuccess: {
          narrative: '{actor} stands where they can be counted and does not shift, and the arithmetic on the other side comes up short.',
          reputationDelta: 0.05,
        },
        onFailure: {
          narrative: '{actor} steps out and the company does not come with them cleanly. What the other side counts is a company that is not sure.',
          reputationDelta: -0.04,
        },
      },
      {
        id: 'confront_standoff.word',
        name: 'The Word',
        reach: 'gold',
        difficulty: MODERATE_DIFFICULTY_BASE + MODERATE_DIFFICULTY_STEP,
        duration: 1,
        narrative: 'Somebody has to say the thing that lets the other side leave. {actor} finds a way to say it that does not sound like mercy.',
        onSuccess: {
          narrative: '{actor} gives them the road and they take it. Both companies walk off the field on their own feet.',
          reputationDelta: 0.12,
          tierPromotionEligible: true,
        },
        onFailure: {
          narrative: '{actor} says it wrong, or says it to the wrong one. The other side holds the ground and the company backs off first.',
          reputationDelta: -0.08,
        },
      },
    ],
  },

  // Borderland encounters migrated to UnifiedActionTemplate (THR-107) —
  // now spread into UNIFIED_ACTION_TEMPLATES via unified-action-templates.ts.

];

export const ENCOUNTER_TEMPLATES: UnifiedActionTemplate[] = ENCOUNTER_TEMPLATES_RAW
  .map(toUnifiedTemplate)
  // THR-1635 — the `{frag:place_fact}` token at the end of step 0's situation paragraph.
  .map((t) => compileOpeningColoration(t));

// ─── Cultural Encounter Overlays ───────────────────────────────────

/**
 * 6 cultural vocabulary sets that modify step prose generation
 * without changing the underlying structure. Each covers foundation
 * sphere affinities (chaos, order, light, darkness) plus key creation
 * spheres (force, mind).
 */
export const CULTURAL_ENCOUNTER_OVERLAYS: Record<
  string,
  {
    adjectives: string[];
    verbs: string[];
    atmosphere: string;
  }
> = {
  chaos: {
    adjectives: ['wild', 'untamed', 'feverish', 'whirling', 'fractured'],
    verbs: ['tears', 'shatters', 'erupts', 'cascades', 'splinters'],
    atmosphere: 'Reality bends under forces too vast to control or predict.',
  },
  order: {
    adjectives: ['measured', 'pristine', 'exact', 'geometrical', 'immaculate'],
    verbs: ['aligns', 'crystallizes', 'locks', 'settles', 'resolves'],
    atmosphere: 'Every element falls into place with inexorable precision.',
  },
  light: {
    adjectives: ['radiant', 'luminous', 'blazing', 'pure', 'clear'],
    verbs: ['blazes', 'burns', 'illuminates', 'cleanses', 'reveals'],
    atmosphere: 'Truth and clarity cast all shadows into retreat.',
  },
  darkness: {
    adjectives: ['shrouded', 'murky', 'shadowed', 'hidden', 'obsidian'],
    verbs: ['conceals', 'devours', 'suffocates', 'corrupts', 'obscures'],
    atmosphere: 'Mystery and danger lurk in every crevice and silence.',
  },
  force: {
    adjectives: ['violent', 'crushing', 'relentless', 'thunderous', 'merciless'],
    verbs: ['smashes', 'crushes', 'obliterates', 'overwhelms', 'annihilates'],
    atmosphere: 'Raw power manifests without mercy or restraint.',
  },
  mind: {
    adjectives: ['subtle', 'intricate', 'labyrinthine', 'profound', 'arcane'],
    verbs: ['unravels', 'deciphers', 'perceives', 'comprehends', 'calculates'],
    atmosphere: 'Intellect and pattern recognition become the only weapons.',
  },
};

// ─── Encounter Inspection Vignettes ────────────────────────────────
//
// Prose describing what a player/god observes when inspecting a location
// with active encounter activity, completed success, or failed attempt.

export const ENCOUNTER_INSPECTION_VIGNETTES = {
  inProgress: [
    'The air thrums with barely-contained trial. A figure moves through the test, strain evident in every breath and gesture. The outcome hangs unresolved.',
    'Ritual markers glow faintly on the ground, pulsing with the cadence of the encounter\'s progression. The candidate struggles forward, will against demand.',
    'The location crackles with sacred tension. An encounter is underway—the veil between triumph and ruin paper-thin here.',
    'Threads of consequence shimmer around the encounter. The outcome is not yet written; the candidate still pushes against their limit.',
    'The ground seems to hold its breath. An encounter unfolds—a test older than kingdoms, demanding payment in will or blood.',
    'Unresolved power coils in this place. The encounter is active; success is still possible, but the way is steep and uncertain.',
    'A figure stands at the threshold between trials, the encounter\'s weight pressing down. The next moment will reshape them or break them.',
    'The location is thick with challenge and determination. An encounter is being faced; the candidate is neither victor nor corpse—yet.',
    'Echoes of ancient tests linger here, now playing out again through a new candidate. The outcome remains suspended, waiting.',
    'The air smells of sweat and magic. An encounter is underway—hope and despair both possible in the next heartbeat.',
  ],
  completed: [
    'The location is serene now, the encounter\'s fire extinguished. A figure bears the marks of having passed through trial—scarred, changed, unmistakably stronger.',
    'This place remembers victory. The encounter has been completed; remnants of challenge still linger, but the candidate walks freely, bearing the weight of their triumph.',
    'A glow of completion rests upon this location. The encounter is finished; the candidate succeeded, and the land itself seems to acknowledge their new standing.',
    'The traces of trial have faded, leaving behind only the echo of a completed encounter. The candidate moves with the certainty of having endured and prevailed.',
    'This location holds the silence of finished trials. The encounter is complete; the candidate stands transformed, carrying proof of their passage in bearing and breath.',
  ],
  failed: [
    'The ground is scarred here, torn by an encounter that ended in defeat. The candidate retreated or was cast back; failure clings to this place like ash.',
    'Something is broken here—not just in stone and structure, but in the air itself. An encounter failed; the candidate was found wanting, and the trial\'s mercy is the only mercy they received.',
    'The location is hollow now, drained. An encounter was attempted and did not end in victory. The candidate bears the invisible marks of trial that broke them.',
  ],
};

// ═══════════════════════════════════════════════════════════════════
// ENCOUNTER SYSTEM CONNECTIONS
// ═══════════════════════════════════════════════════════════════════

/**
 * Connections between encounters and other game systems: doom clock,
 * cultural forces, and rival god interference. These templates describe
 * how external forces shape or complicate an encounter's outcome.
 */
export interface EncounterSystemConnection {
  id: string;
  trigger: string;
  prose: string;
}

export const ENCOUNTER_SYSTEM_CONNECTIONS: {
  doom: EncounterSystemConnection[];
  culture: EncounterSystemConnection[];
  rival: EncounterSystemConnection[];
} = {
  doom: [
    {
      id: 'doom_intensification',
      trigger: 'Rising doom clock (>60%) intensifies encounter stakes',
      prose: 'The air thickens with dread. As doom rises, the encounter\'s weight compounds—{location} itself seems to turn hostile, magic warping under pressure. {actor} must not merely pass the trial but do so before the world\'s collapse becomes complete.',
    },
    {
      id: 'doom_corruption',
      trigger: 'High doom (>80%) corrupts encounter outcome',
      prose: 'The encounter has been touched by the approaching unmaking. Reality flickers here; success feels possible, but fragile. Even if {actor} prevails, the victory tastes ashen—tainted by knowledge that the world itself might not survive to remember {their} triumph.',
    },
    {
      id: 'doom_acceleration',
      trigger: 'Encounter completion (success or failure) accelerates doom by 5 ticks',
      prose: 'The {location} trembles as the encounter concludes. Whether {actor} triumphed or fell, the trial\'s conclusion sends ripples outward—the doom clock ticks faster, as if the world must compress its reckoning into dwindling moments.',
    },
  ],
  culture: [
    {
      id: 'culture_facilitation',
      trigger: 'Encounter\'s culture shares {actor}\'s cultural identity (>70% similarity)',
      prose: 'The encounter speaks {actor}\'s language. The rituals, the methods, the values tested here align with {their} own culture\'s traditions. {They} move through the trial with native grace—threads of {their} people\'s wisdom guide each step, making the impossible merely difficult.',
    },
    {
      id: 'culture_opposition',
      trigger: 'Encounter\'s culture opposes {actor}\'s cultural values (tension >0.6)',
      prose: 'The encounter demands something {actor}\'s culture forbids. Each test feels like a betrayal of {their} own people. {They} must choose between honoring the tradition and passing the trial—a choice that will mark {them} forever in the eyes of {their} kind.',
    },
    {
      id: 'culture_transformation',
      trigger: 'Success in culturally opposed encounter grants cultural trait',
      prose: 'By passing this encounter on foreign terms, {actor} is reforged. The culture of the trial seeps into {their} bones—{they} carry back not just triumph but a piece of something alien, woven now into {their} identity. {They} are no longer purely what {they} were.',
    },
  ],
  rival: [
    {
      id: 'rival_interference',
      trigger: 'Rival god opposes {actor}\'s sphere (faction conflict)',
      prose: '{actor} is not alone in the encounter. Phantom presence shadows every choice—a rival god, sensing vulnerability. The trial becomes a battleground; {actor} must overcome not just the encounter\'s design but the subtle corruption that seeks to twist success into ruin.',
    },
    {
      id: 'rival_corruption',
      trigger: 'Rival agent stationed in encounter location',
      prose: 'The encounter has been corrupted from within. A servant of a rival god moves through the trial\'s spaces, ready to tip the scales. {actor} must not only face the test but navigate {their} presence—and decide whether to confront {them} directly or move unseen.',
    },
    {
      id: 'rival_escalation',
      trigger: 'Encounter victory grants {rival god} 0.3 escalation in response',
      prose: 'As {actor} claims triumph, distant divine laughter echoes. A rival god recognizes the shift in power and rises to meet it. The victory is real—but {it} has been noticed, and the consequences ripple outward faster now. The game\'s stakes climb.',
    },
  ],
};

// ─── Narrative Resolver ──────────────────────────────────────────

/**
 * Resolve template placeholders in an encounter narrative string.
 *
 * Replaces {actor}, {adj}, {verb}, {verb}s, {themselves}, {their},
 * {them}, {They}, {they}, {action}, {noun}, {target}, {it}.
 *
 * Multiple occurrences of {adj} in the same string get different adjectives
 * by cycling through the pool with an incrementing offset.
 *
 * **The word-pool half of this now lives in `encounter-words.ts` (THR-1036),** because
 * this function had zero callers while `enrichProse()` — the path that actually renders
 * encounter prose — did not know the tokens, so all 153 templates using them leaked raw
 * `{adj}` / `{verb}s` to the player. The pools moved to a shared module rather than being
 * duplicated; this signature is unchanged and delegates.
 */
export function resolveEncounterNarrative(
  narrative: string,
  actorName: string,
  stepId: string,
  threatRating: string = 'moderate',
): string {
  let text = narrative;

  // Replace {actor} globally
  text = text.replace(/\{actor\}/g, actorName);

  // Replace pronouns
  text = text.replace(/\{themselves\}/g, 'themselves');
  text = text.replace(/\{their\}/g, 'their');
  text = text.replace(/\{them\}/g, 'them');
  text = text.replace(/\{They\}/g, 'They');
  text = text.replace(/\{they\}/g, 'they');
  text = text.replace(/\{it\}/g, 'it');

  // Replace {target} with generic (no target context in display)
  text = text.replace(/\{target\}/g, 'their opponent');

  return resolveWordPoolTokens(text, stepId, encounterToneTierForThreat(threatRating));
}

// ─── Lookup Functions ───────────────────────────────────────────

/**
 * Return all encounters available at a given location type.
 */
export function getEncountersByLocationType(locationType: string): UnifiedActionTemplate[] {
  return ENCOUNTER_TEMPLATES.filter(encounter =>
    encounter.locationSubtypes?.includes(locationType as LocationSubtype)
  );
}

/**
 * Get encounter templates that match a sublocation's type.
 * Templates with sublocation entries in locationSubtypes are matched against the sublocation type ID.
 * Templates without sublocation entries use locationSubtypes for fallback (locationTypes).
 */
export function getEncountersBySublocationAndLocation(
  sublocationTypeId: string,
  locationType: string,
): UnifiedActionTemplate[] {
  return ENCOUNTER_TEMPLATES.filter(t => {
    const hasSublocation = t.locationSubtypes?.some(s => s.startsWith('sublocation-type.'));
    if (hasSublocation) {
      return t.locationSubtypes?.includes(sublocationTypeId as LocationSubtype);
    }
    return t.locationSubtypes?.includes(locationType as LocationSubtype);
  });
}

/**
 * Return all encounters available at a location, including those that target
 * sublocation types present at that location subtype.
 * Use this when building the full encounter list for a location view.
 */
export function getEncountersForLocation(
  locationType: string,
  sublocationTypeIds: string[],
): UnifiedActionTemplate[] {
  return ENCOUNTER_TEMPLATES.filter(t => {
    const hasSublocation = t.locationSubtypes?.some(s => s.startsWith('sublocation-type.'));
    if (hasSublocation) {
      return t.locationSubtypes?.some(st => sublocationTypeIds.includes(st));
    }
    return t.locationSubtypes?.includes(locationType as LocationSubtype);
  });
}

/**
 * Retrieve a specific encounter by ID (exploration templates only).
 */
export function getEncounterById(id: string): UnifiedActionTemplate | undefined {
  return ENCOUNTER_TEMPLATES.find(encounter => encounter.id === id);
}

/**
 * Retrieve any encounter by ID — checks exploration templates first,
 * then social/faction/mercenary/army/monster/borderland/secret templates.
 * Use this everywhere an encounter might be any type (resolution, advancement, display).
 */
export function getAnyEncounterById(id: string): UnifiedActionTemplate | undefined {
  const found = ENCOUNTER_TEMPLATES.find(encounter => encounter.id === id)
    ?? findPoolEncounterById(id);
  return found ? colorPoolEncounter(found) : undefined;
}

/**
 * THR-1635 — compiled copies of the pool templates `getAnyEncounterById` resolves, keyed by
 * the pool's own object, so one pool template always resolves to one compiled object (stable
 * identity for memo-keyed callers) and each is compiled once rather than per lookup. The
 * pools are compiled here, at their one shared read point, instead of in eight modules.
 * `ENCOUNTER_TEMPLATES` members are already compiled; the compile pass is idempotent, so
 * passing them through again returns the same object.
 */
const coloredPoolEncounters = new WeakMap<UnifiedActionTemplate, UnifiedActionTemplate>();

function colorPoolEncounter(template: UnifiedActionTemplate): UnifiedActionTemplate {
  const cached = coloredPoolEncounters.get(template);
  if (cached) return cached;
  // Build twenty — every pool's scenes deal their rolling steps a hand, as the registry does.
  const compiled = compileOpeningColoration(withOutcomeStepDeal(template));
  coloredPoolEncounters.set(template, compiled);
  return compiled;
}

function findPoolEncounterById(id: string): UnifiedActionTemplate | undefined {
  return getSocialEncounterById(id)
    ?? getFactionEncounterById(id)
    ?? getMercenaryEncounterById(id)
    ?? getArmyEncounterById(id)
    ?? getMonsterEncounterById(id)
    // THR-1556 — the standalone non-monster fights (the systemic duel).
    ?? getFightEncounterById(id)
    ?? getBorderlandEncounterById(id)
    ?? SECRET_DISCOVERY_ENCOUNTER_TEMPLATES.find(encounter => encounter.id === id);
}
