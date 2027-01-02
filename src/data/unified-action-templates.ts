/**
 * Unified Action Templates — all 108+ templates in one format.
 *
 * ═══════════════════════════════════════════════════════════════════
 * SOURCE OF TRUTH: This file owns the canonical list of all action
 * templates. Old files (action-template-content.ts, encounter-content.ts)
 * are preserved but deprecated.
 * ═══════════════════════════════════════════════════════════════════
 *
 * Templates are organized into three categories:
 *   action.*   — single-step CRUD actions (36 total, 4 per reach × 9 reaches)
 *   encounter.* — multi-step encounter templates (10+ templates)
 *   divine.*   — divine interventions for the ascendant (8 total)
 */

import type {
  UnifiedActionTemplate,
  ActionScale,
} from '../types/unifiedAction';
import type { ActorType } from '../types/graph';
import { ACTION_TEMPLATES, type ActionTemplateData } from './action-template-content';
import { REKINDLE_ESSENCE_COST } from './nudge-constants';
import { DOMINION_CLAIM_UPKEEP_PER_TICK } from './dominion-content';
import { UNDERTAKING_INSPIRE_MODIFIER } from './strategic-action-constants';
import { compileOpeningColoration } from '../engine/fragmentResolution';
import {
  TIER_ADVANCEMENT_ESSENCE_COST,
  TIER_ADVANCEMENT_DIFFICULTY,
  TIER_ADVANCEMENT_DURATION,
} from './attachment-tier-content';
import { ACTION_TECHNICAL_EFFECTS } from './action-technical-effects';
import { withDefaultSupportBundle } from './default-support-bundles';
import { withOutcomeStepDeal } from './outcome-step-deal';
import {
  REND_EARTH_AFTERMATH,
  CORRUPT_LAND_AFTERMATH,
  SCORCH_EARTH_AFTERMATH,
  ARTIFACT_CURSE_AFTERMATH,
  INCITE_UNREST_AFTERMATH,
} from './divine-working-aftermath';
import { withGroupAffinity } from '../engine/groups/groupEligibility';
import { ENCOUNTER_TEMPLATES, getAnyEncounterById } from './encounter-content';
import { ASCENDANT_POOL_BEAT_TEMPLATES } from './ascendant-pool-beat-templates';
import { ANOMALY_ENCOUNTER_TEMPLATES } from './encounter-anomaly-content';
import { SOCIAL_ENCOUNTER_TEMPLATES } from './social-encounter-content';
import { TAVERN_UNIFIED_ENCOUNTER_TEMPLATES } from './tavern-encounter-content';
import {
  FACTION_ENCOUNTER_TEMPLATES,
} from './faction-encounter-content';
import { ARMY_ENCOUNTER_TEMPLATES } from './army-encounter-content';
import { MONSTER_ENCOUNTER_TEMPLATES } from './monster-encounter-content';
import { FIGHT_ENCOUNTER_TEMPLATES } from './fights/fight-templates';
import { BORDERLAND_ENCOUNTER_TEMPLATES } from './borderland-encounter-content';
import { DECAY_CONSTANTS } from '../engine/decayCurve';
import { INTERVENTION_DEFINITIONS, DREAM_VALUE_DRIFT, COMPULSION_VALUE_DRIFT, INSPIRE_VALUE_DRIFT, KINDLE_SPARK_ESSENCE_COST, KINDLE_SPARK_VALUE_DRIFT } from './dream-content';
import { NPC_ACTION_TEMPLATES } from './npc-action-templates';
import { ROUTE_EVENT_ENCOUNTER_TEMPLATES } from './route-event-encounter-content';
import {
  THIEVES_GUILD_ENCOUNTER_TEMPLATES,
  THIEVES_GUILD_SOCIAL_TEMPLATES,
  TG_JOIN_TEMPLATE,
  TG_PROMOTION_TEMPLATE,
} from './thieves-guild-encounter-content';
import {
  LOC_BLESS_HARVEST_PROSPERITY_DELTA,
  LOC_BLESS_HARVEST_HEALTH_DELTA,
  LOC_BLESS_HARVEST_DURATION_TICKS,
  LOC_BLIGHT_PROSPERITY_DELTA,
  LOC_BLIGHT_HEALTH_DELTA,
  LOC_OPEN_MARKETS_PROSPERITY_DELTA,
  LOC_OPEN_MARKETS_UNREST_DELTA,
  LOC_STOKE_FORGES_PROSPERITY_DELTA,
  LOC_STOKE_FORGES_UNREST_DELTA,
  LOC_LAY_FOOTINGS_BUILD_DELTA,
  LOC_KEEP_STORES_FOOD_DELTA,
  LOC_TEND_SICK_HEALTH_DELTA,
  LOC_LET_DAMP_IN_HEALTH_DELTA,
  LOC_KEEP_VIGIL_UNREST_DELTA,
  LOC_SANCTIFY_MAGSAT_DELTA,
  LOC_SANCTIFY_DIVINE_PRESENCE_DELTA,
  LOC_AWAKEN_SPIRIT_PRESENCE_DELTA,
  LOC_SICKEN_WELLS_HEALTH_DELTA,
  LOC_SICKEN_WELLS_UNREST_DELTA,
  LOC_SICKEN_WELLS_MAGSAT_DELTA,
  LOC_SICKEN_WELLS_DURATION_TICKS,
  LOC_CURSE_ROADS_DURATION_TICKS,
  LOC_CURSE_ROADS_UNREST_DELTA,
} from './location-action-constants';
import {
  ARCANE_CIRCLE_ENCOUNTER_TEMPLATES,
  ARCANE_CIRCLE_SOCIAL_TEMPLATES,
  AC_JOIN_TEMPLATE,
  AC_PROMOTION_TEMPLATE,
} from './arcane-circle-encounter-content';
import {
  BUILDERS_FELLOWSHIP_ENCOUNTER_TEMPLATES,
  BUILDERS_FELLOWSHIP_SOCIAL_TEMPLATES,
  BF_JOIN_TEMPLATE,
  BF_PROMOTION_TEMPLATE,
} from './builders-fellowship-encounter-content';
import {
  CIVIC_GUARD_ENCOUNTER_TEMPLATES,
  CIVIC_GUARD_SOCIAL_TEMPLATES,
  CG_JOIN_TEMPLATE,
  CG_PROMOTION_TEMPLATE,
} from './civic-guard-encounter-content';
import {
  HOLY_ORDER_DAWN_ENCOUNTER_TEMPLATES,
  HOLY_ORDER_DAWN_SENIOR_TEMPLATES,
  HOLY_ORDER_DAWN_ELITE_TEMPLATES,
  HOLY_ORDER_DAWN_SOCIAL_TEMPLATES,
  HOD_JOIN_TEMPLATE,
  HOD_PROMOTION_TEMPLATE,
} from './holy-order-dawn-encounter-content';
import {
  UNDERKING_COURT_ENCOUNTER_TEMPLATES,
  UNDERKING_COURT_SENIOR_TEMPLATES,
  UNDERKING_COURT_ELITE_TEMPLATES,
  UNDERKING_COURT_SOCIAL_TEMPLATES,
  UK_JOIN_TEMPLATE,
  UK_PROMOTION_TEMPLATE,
} from './underking-court-encounter-content';
import {
  RANGERS_BROTHERHOOD_ENCOUNTER_TEMPLATES,
  RANGERS_BROTHERHOOD_SENIOR_TEMPLATES,
  RANGERS_BROTHERHOOD_ELITE_TEMPLATES,
  RANGERS_BROTHERHOOD_SOCIAL_TEMPLATES,
  RB_JOIN_TEMPLATE,
  RB_PROMOTION_TEMPLATE,
} from './rangers-brotherhood-encounter-content';
import {
  MERCHANT_CONSORTIUM_ENCOUNTER_TEMPLATES,
  MERCHANT_CONSORTIUM_SENIOR_TEMPLATES,
  MERCHANT_CONSORTIUM_ELITE_TEMPLATES,
  MERCHANT_CONSORTIUM_SOCIAL_TEMPLATES,
  MCT_JOIN_TEMPLATE,
  MCT_PROMOTION_TEMPLATE,
} from './merchant-consortium-encounter-content';
import {
  MERCENARY_ENCOUNTER_TEMPLATES,
  MERCENARY_SENIOR_TEMPLATES,
  MERCENARY_ELITE_TEMPLATES,
  MERCENARY_SOCIAL_TEMPLATES,
  MC_JOIN_TEMPLATE,
  MC_PROMOTION_TEMPLATE,
} from './mercenary-encounter-content';
import {
  LOREKEEPERS_COVENANT_ENCOUNTER_TEMPLATES,
  LOREKEEPERS_SENIOR_TEMPLATES,
  LOREKEEPERS_ELITE_TEMPLATES,
  LOREKEEPERS_SOCIAL_TEMPLATES,
  LK_JOIN_TEMPLATE,
  LK_PROMOTION_TEMPLATE,
} from './lorekeepers-covenant-encounter-content';
import {
  TEMPLE_OF_SPHERES_ENCOUNTER_TEMPLATES,
  TEMPLE_OF_SPHERES_SENIOR_TEMPLATES,
  TEMPLE_OF_SPHERES_ELITE_TEMPLATES,
  TEMPLE_OF_SPHERES_SOCIAL_TEMPLATES,
  TS_JOIN_TEMPLATE,
  TS_PROMOTION_TEMPLATE,
} from './temple-of-spheres-encounter-content';
import { FACTION_ACTION_ENCOUNTER_TEMPLATES } from './faction-action-encounters';
import { FACTION_GOVERNANCE_ENCOUNTER_TEMPLATES } from './faction-governance-encounters';
import { ASCENDANT_TRAP_ENCOUNTER_TEMPLATES } from './ascendant-trap-encounters';
import {
  DIVINE_EDICT_ESSENCE_COST,
  ANOINT_CHAMPION_ESSENCE_COST,
  ANOINT_CHAMPION_DURATION,
} from '../types/factionAction';
import {
  STIR_DISSENT_ESSENCE_COST,
  WHISPER_LEADER_ESSENCE_COST,
  RECOVER_DOCTRINE_ESSENCE_COST,
  SURFACE_DOUBTER_ESSENCE_COST,
  ANOINT_SUCCESSOR_ESSENCE_COST,
  KINDLE_CALLING_ESSENCE_COST,
} from './faction-action-constants';
import {
  SCHISM_ESSENCE_COST,
  DOOM_STAY_COST,
  DOOM_STAY_DIFFICULTY,
  DOOM_STAY_RATE,
  DOOM_STAY_RATE_CROOKED,
  DOOM_STAY_UPKEEP_PER_TICK,
} from './game-config';
import { DOOM_STAY_TEMPLATE_ID } from './doom-stay-content';
import { RIVAL_REBUKE_TEMPLATE_ID } from './rival-rebuke-content';
import { RIVAL_REBUKE_COST, RIVAL_REBUKE_DIFFICULTY } from './rival-scheme-config';
import { IMBUE_ESSENCE_COST, CONSECRATE_ESTABLISH_COST, CONSECRATE_PERTICK, CONSECRATE_RELIC_UPFRONT, BESTOW_COST, ANOINT_COST, SANCTIFY_PERTICK, SANCTIFY_DEVOTION_PER_TICK, HEARTH_BLESSING_PERTICK } from './ascendant-expression-constants';
import { TEACH_SPELL_ESSENCE_COST } from './spell-grant-constants';
// THR-553: content-only reach signatures (Gold/Shadow/Star/Eye/Heart-stub),
// authored on shipped primitives; reach-gated via each template's `requiresReach`.
import { REACH_SIGNATURE_CONTENT_TEMPLATES } from './reach-signature-content';
import { CONSECRATE_DEVOTION_PER_TICK } from '../types/ascendantPrimitives';
import { RIVAL_SHRINE_BETRAYAL_TEMPLATE } from './encounters/rival-shrine-betrayal';
import { VERTICAL_SLICE_TEMPLATES } from './encounters/vertical-slice';
import { COMPANY_DRAMA_TEMPLATES } from './encounters/company-drama';
import { WANDERING_HEALER_SHRINE_ACCESS_TEMPLATE } from './encounters/wandering-healer-shrine-access';
import { FLAWED_STEEL_TEMPLATE } from './encounters/flawed-steel';
// Non-local-scale branching encounters — THR-466 (cosmic Star, regional Stone/Veil/Eye/Gold)
import { COMET_AT_THE_TURNING_TEMPLATE } from './encounters/the-comet-at-the-turning';
import { WALL_OF_THE_MASON_LORD_TEMPLATE } from './encounters/the-wall-of-the-mason-lord';
import { PAGE_BENEATH_THE_SAINT_TEMPLATE } from './encounters/the-page-beneath-the-saint';
import { VERDICT_THAT_BURNS_TEMPLATE } from './encounters/the-verdict-that-burns';
import { GRANARIES_IN_THE_FAMINE_YEAR_TEMPLATE } from './encounters/the-granaries-in-the-famine-year';
import { MENTORSHIP_THE_OFFER_TEMPLATE } from './mentorship-templates/the-offer';
import { MENTORSHIP_GRADUATION_TEMPLATE } from './mentorship-templates/graduation';
import { MENTORSHIP_THE_FALLING_OUT_TEMPLATE } from './mentorship-templates/the-falling-out';
import {
  INSPIRE_MENTORSHIP_TEMPLATE,
  SEVER_THE_BOND_TEMPLATE,
} from './mentorship-templates/divine-actions';
import { SOUL_FERRYMAN_TEMPLATE } from './encounters/soul-ferryman';
import { APOTHEOSIS_ASCENSION_TEMPLATE } from './encounters/apotheosis-ascension';
import { ROAD_AMBUSH_TEMPLATE } from './encounters/road-ambush';
import { THE_UNCLAIMED_RELIC_TEMPLATE } from './encounters/the-unclaimed-relic';
import { THE_BROKEN_SEAL_TEMPLATE } from './encounters/the-broken-seal';
import { THE_DROWNED_ARCHIVE_TEMPLATE } from './encounters/the-drowned-archive';
import { ONE_BODY_SHORT_TEMPLATE } from './encounters/one-body-short';
import { TOLL_OF_BLADES_TEMPLATE } from './encounters/toll-of-blades';
import { THE_SIGN_OVER_THE_RUIN_TEMPLATE } from './encounters/the-sign-over-the-ruin';
// THR-1664 — the ruin visit's two seed-only branches (the survey's appointment).
import { RUIN_LEAD_VISIT } from './encounters/ruin-lead-visit';
import { RUIN_LEAD_COLD } from './encounters/ruin-lead-cold';
import { STANDING_THE_LINE_TEMPLATE } from './encounters/standing-the-line';
import { THE_GARRISONS_PRICE_TEMPLATE } from './encounters/the-garrisons-price';
import { COURTYARD_DUEL_TEMPLATE } from './encounters/the-courtyard-duel';
import { BRINK_RESCUE_TEMPLATE } from './encounters/the-brink-rescue';
import { LETTERS_OF_INTRODUCTION_TEMPLATE } from './encounters/the-letters-of-introduction';
import { WARLORDS_TRIBUTE_TEMPLATE } from './encounters/warlords-tribute';
import { SHADOW_COURT_AUDIENCE_TEMPLATE } from './encounters/shadow-court-audience';
import { PILGRIMS_OFFERING_TEMPLATE } from './encounters/pilgrims-offering';
import { VEILED_CONSULTATION_TEMPLATE } from './encounters/the-veiled-consultation';
import { THE_STONES_JUDGEMENT_TEMPLATE } from './encounters/the-stones-judgement';
import { THE_MERCHANTS_FAVOR_TEMPLATE } from './encounters/the-merchants-favor';
import { THE_ORACLE_CONSULTED_TEMPLATE } from './encounters/the-oracle-consulted';
import { THE_STAR_PILGRIM_TEMPLATE } from './encounters/the-star-pilgrim';
import { THE_INFILTRATORS_APPROACH_TEMPLATE } from './encounters/the-infiltrators-approach';
import { THE_RENOWNED_DUEL_TEMPLATE } from './encounters/the-renowned-duel';
import { THE_EXECUTIONERS_COMMISSION_TEMPLATE } from './encounters/the-executioners-commission';
import { THE_UNMARKED_CROSSING_TEMPLATE } from './encounters/the-unmarked-crossing';
import { THE_SILENT_CHAMBER_TEMPLATE } from './encounters/the-silent-chamber';
import { THE_JURY_OF_THE_RUINED_TEMPLATE } from './encounters/the-jury-of-the-ruined';
import { THE_BLINDED_ORACLE_TEMPLATE } from './encounters/the-blinded-oracle';
import { THE_UNFINISHED_RITE_TEMPLATE } from './encounters/the-unfinished-rite';
import { THE_BEAST_IN_THE_GRANARY_TEMPLATE } from './encounters/the-beast-in-the-granary';
import { COURT_SUMMONS_TEMPLATE } from './encounters/court-summons';
import { KEEPERS_PETITION_TEMPLATE } from './encounters/keepers-petition';
import { CROWNS_RECKONING_TEMPLATE } from './encounters/crowns-reckoning';
import { BORDER_LEVY_TEMPLATE } from './encounters/border-levy';
import { TITHE_DEMANDED_TEMPLATE } from './encounters/tithe-demanded';
import { PILOTS_RECKONING_TEMPLATE } from './encounters/pilots-reckoning';
import { OVERDUE_CARAVAN_TEMPLATE } from './encounters/overdue-caravan';
import { ASSIZE_LETTER_TEMPLATE } from './encounters/assize-letter';
import { COUNTING_HOUSE_DISPUTE_TEMPLATE } from './encounters/counting-house-dispute';
import { BELL_AT_THE_EXCHANGE_TEMPLATE } from './encounters/bell-at-the-exchange';
import { MASONS_COMMISSION_TEMPLATE } from './encounters/masons-commission';
import { LEDGER_BY_LAMPLIGHT_TEMPLATE } from './encounters/ledger-by-lamplight';
import { FAIR_BOUT_TEMPLATE } from './encounters/fair-bout';
import { LEVEE_BREACH_TEMPLATE } from './encounters/levee-breach';
import { SMUGGLERS_FORD_TEMPLATE } from './encounters/smugglers-ford';
import { CUNNING_FAIR_TEMPLATE } from './encounters/cunning-fair';
import { WELL_SINKING_TEMPLATE } from './encounters/well-sinking';
import { WELL_SINKING_SEQUELS } from './encounters/well-sinking-sequels';
import { BELL_TOWER_SEQUELS } from './encounters/bell-tower-sequels';
import { FIRST_THREAD_SCENES } from './first-thread-stories';
import { PROMISED_SEQUELS } from './encounters/promised-sequels';
import { KEPT_PROMISES } from './encounters/kept-promises';
import { NAME_SEQUELS } from './encounters/name-sequels';
import { COURTYARD_SEQUELS } from './encounters/courtyard-sequels';
import { RIVAL_STRIKES, STRIKE_SEQUELS } from './encounters/rival-strikes';
import { WORK_CLIMAXES } from './encounters/work-climaxes';
import { ENEMY_RETURNS } from './encounters/enemy-returns';
import { WORK_OPENINGS } from './encounters/work-openings';
import { TITHE_BARN_RAID_TEMPLATE } from './encounters/tithe-barn-raid';
import { DROWNED_MANS_TESTIMONY_TEMPLATE } from './encounters/drowned-mans-testimony';
import { BELL_TOWER_SHORING_TEMPLATE } from './encounters/bell-tower-shoring';
import { FEUD_MEDIATION_TEMPLATE } from './encounters/feud-mediation';
import { DEBT_ARBITRATION_TEMPLATE } from './encounters/debt-arbitration';
import { COMET_DISPUTATION_TEMPLATE } from './encounters/comet-disputation';
import { WOLF_WINTER_WATCH_TEMPLATE } from './encounters/wolf-winter-watch';
import { OATH_BREAKER_RITE_TEMPLATE } from './encounters/oath-breaker-rite';
import { HARVEST_ALMANAC_TEMPLATE } from './encounters/harvest-almanac';
import { PAWNBROKERS_STRONGROOM_TEMPLATE } from './encounters/pawnbrokers-strongroom';
import { TOLL_GATE_WRIT_TEMPLATE } from './encounters/toll-gate-writ';
import { BOUNDARY_SURVEY_SEQUELS } from './encounters/boundary-survey-sequels';
import { BOUNDARY_SURVEY_TEMPLATE } from './encounters/boundary-survey';
import { MILL_LEASE_SEQUELS } from './encounters/mill-lease-sequels';
import { CHARTER_INQUEST_SEQUELS } from './encounters/charter-inquest-sequels';
import { EASTER_RECKONING_SEQUELS } from './encounters/easter-reckoning-sequels';
import { RETURNED_HEIR_SEQUELS } from './encounters/returned-heir-sequels';
import { MILL_LEASE_AUCTION_TEMPLATE } from './encounters/mill-lease-auction';
import { INHERITANCE_WAKE_TEMPLATE } from './encounters/inheritance-wake';
import { FLOOD_DYKE_MENDING_TEMPLATE } from './encounters/flood-dyke-mending';
import { HIRED_KNIVES_TEMPLATE } from './encounters/hired-knives';
import { FORGED_CHARTER_INQUEST_TEMPLATE } from './encounters/forged-charter-inquest';
import { RESTLESS_OSSUARY_TEMPLATE } from './encounters/restless-ossuary';
import { DUCAL_NATIVITY_TEMPLATE } from './encounters/ducal-nativity';
import { JUDICIAL_DUEL_TEMPLATE } from './encounters/judicial-duel';
import { COINERS_MINT_TEMPLATE } from './encounters/coiners-mint';
import { CATHEDRAL_VAULT_TEMPLATE } from './encounters/cathedral-vault';
import { GRANARY_RIOT_TEMPLATE } from './encounters/granary-riot';
import { CATHEDRAL_LOAN_TEMPLATE } from './encounters/cathedral-loan';
import { HOSTAGE_EXCHANGE_TEMPLATE } from './encounters/hostage-exchange';
import { GUILDHALL_SPY_TEMPLATE } from './encounters/guildhall-spy';
import { SALT_MONOPOLY_TEMPLATE } from './encounters/salt-monopoly';
import { WITCH_TRIAL_TEMPLATE } from './encounters/witch-trial';
import { TOURNEY_MARSHAL_TEMPLATE } from './encounters/tourney-marshal';
import { HILL_CONDUIT_TEMPLATE } from './encounters/hill-conduit';
import { EASTER_RECKONING_TEMPLATE } from './encounters/easter-reckoning';
import { POISONED_FEAST_TEMPLATE } from './encounters/poisoned-feast';
import { TANNERY_FIRE_TEMPLATE } from './encounters/tannery-fire';
import { BLOODLETTING_HOUR_TEMPLATE } from './encounters/bloodletting-hour';
import { WOOL_STAPLE_TEMPLATE } from './encounters/wool-staple';
import { GALLOWS_PARDON_TEMPLATE } from './encounters/gallows-pardon';
import { SILVER_DRIFT_RESCUE_TEMPLATE } from './encounters/silver-drift-rescue';
import { FUGITIVE_FRIAR_TEMPLATE } from './encounters/fugitive-friar';
import { RETURNED_HEIR_TEMPLATE } from './encounters/returned-heir';
import { SIN_EATER_TEMPLATE } from './encounters/sin-eater';
import { EFFECT_SHELL_PROOF_TEMPLATES } from './effect-shell-proof-templates';
import {
  PERCEIVE_CAST_ATTENTION_COST,
  PERCEIVE_REFINE_HUSH_COST_SPIRIT,
  PERCEIVE_LISTEN_NAME_COST_MIND,
  PERCEIVE_READ_THREADS_COST_MIND,
  PERCEIVE_TASTE_WAKE_COST_TIME,
  RELAY_COMPOSE_CLUE_COST_MIND,
  RELAY_WHISPER_DIRECTION_COST,
} from '../engine/ruins/constants';
import {
  RECEDE_DISCOUNT_FRACTION,
  FOCUS_TIER_BOOST,
} from './self-action-constants';

// ─── Migration: ActionTemplateData → UnifiedActionTemplate ─────────

/**
 * Infer ActionScale from actor affinities.
 * faction/settlement actors operate at regional scale;
 * individual actors operate at personal scale.
 */
/**
 * Derive intrinsicTier from rarityTier per the attention model spec:
 *   1 (Mundane)  → 'background'
 *   2 (Uncommon) → 'shaping'
 *   3 (Rare)     → 'story_beat'
 *   4 (Epic)     → 'story_beat'
 */
function rarityTierToIntrinsicTier(
  rarityTier: number,
): UnifiedActionTemplate['intrinsicTier'] {
  if (rarityTier >= 3) return 'story_beat';
  if (rarityTier === 2) return 'shaping';
  return 'background';
}

function inferScaleFromActorAffinities(affinities?: string[]): ActionScale {
  if (!affinities || affinities.length === 0) return 'regional';
  if (affinities.includes('faction') || affinities.includes('settlement')) return 'regional';
  if (affinities.includes('individual')) return 'personal';
  return 'regional';
}

/**
 * Map encounterType to a CRUD classification.
 *
 * Audit 2026-04-17 (THR-90): All 10 encounter types reviewed.
 * - create/hire/build → 'create': these all establish a new entity or relationship.
 * - explore/acquire/steal/trade → 'read': these gather or extract existing value.
 *   Note: 'steal' uses 'read' (not 'delete') because the target inventory is
 *   not destroyed — value is redistributed. Future: could become 'delete' if we
 *   model per-item inventory destruction, but 'read' is correct for now.
 * - duel → 'delete': duels aim to remove a threat (defeat/kill the target).
 * - assist/lead → 'update' (default): these modify relationships or states
 *   without creating or removing entities.
 * Locked via encounterTypeToCrud-audit.test.ts as a regression gate.
 */
export function encounterTypeToCrud(
  encounterType: string,
): 'create' | 'read' | 'update' | 'delete' {
  switch (encounterType) {
    case 'create':
    case 'hire':
    case 'build':
      return 'create';
    case 'explore':
    case 'acquire':
    case 'steal':
    case 'trade':
      return 'read';
    case 'duel':
      return 'delete';
    default: // assist, lead, and any future types
      return 'update';
  }
}


/**
 * Convert an old ActionTemplateData (1-step CRUD action) to a UnifiedActionTemplate.
 */
export function migrateActionTemplate(old: ActionTemplateData): UnifiedActionTemplate {
  const affinities = old.actorAffinities as ActorType[] | undefined;
  const scale = inferScaleFromActorAffinities(old.actorAffinities);

  return {
    id: old.id,
    name: old.name,
    reach: old.reach,
    crudType: old.crudType,
    scale,
    steps: [
      {
        reach: old.reach,
        duration: { min: old.durationRange.min, max: old.durationRange.max },
        difficulty: old.difficulty,
        onSuccess: old.onSuccess,
        onFailure: old.onFailure,
        failBehavior: 'fail_action',
      },
    ],
    apCost: 1,
    actorAffinities: affinities ?? ['individual', 'faction'],
    locationSubtypes: old.locationSubtypes,
    sphereAffinity: old.sphereAffinity as UnifiedActionTemplate['sphereAffinity'],
    motivations: old.motivations,
    narrativeTemplates: {
      initiation: old.narrativeTemplates.initiation,
      success: old.narrativeTemplates.success,
      failure: old.narrativeTemplates.failure,
    },
    // Phase 17: pass through display fields
    spellName: old.spellName,
    description: old.description,
    // TB-100: pass through rarity tier (default 1 if not set)
    rarityTier: old.rarityTier ?? 1,
    // Single-step CRUD actions are always background regardless of rarity
    intrinsicTier: 'background',
  };
}

// ─── Divine Intervention Templates ───────────────────────────────

/**
 * The 8 divine intervention types as UnifiedActionTemplates.
 * Each has cosmic scale, ascendant-only affinity, and uses
 * apply_influence GraphOp to encode effects as data.
 */
const DIVINE_ACTION_TEMPLATES: UnifiedActionTemplate[] = [
  {
    id: 'divine.dream',
    progression: { tier: 1, offer: 'gift', giftBy: 'spine', generic: false },
    name: 'Dream',
    spellName: 'Oneiric Sending',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Reaches into the sleeping mind of a mortal and reshapes their dreaming landscape with divine intent. Desires and motivations shift beneath the surface, nudging the sleeper toward choices the deity favors. The effect lingers as a quiet conviction long after waking.',
    reach: 'heart',
    crudType: 'update',
    scale: 'cosmic',
    steps: [{
      reach: 'heart',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [{
        op: 'apply_influence',
        target: '$target',
        influence: {
          interventionType: 'dream',
          sphere: 'mind',
          ...DECAY_CONSTANTS.dream,
          // THR-1651: the dream deepens the lean the sleeper already has on the
          // value pair bound to the god's primary reach.
          valueDriftRule: { direction: 'own_lean', magnitude: DREAM_VALUE_DRIFT },
        },
      }],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: INTERVENTION_DEFINITIONS.dream.baseCost,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'mind',
    motivations: [],
    narrativeTemplates: {
      initiation: 'reaches into the sleeping mind',
      success: 'the dream takes hold, reshaping desire from within',
      failure: 'the mind resists the divine intrusion',
    },
  },
  {
    id: 'divine.persuade',
    progression: { tier: 1, offer: 'gift', giftBy: 'spine', generic: false },
    name: 'Persuade',
    spellName: 'Divine Compulsion',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Whispers an irresistible conviction into a mortal\'s soul, making the deity\'s preferred course feel like the only sensible choice. The mortal acts with sudden certainty, unaware of the divine origin of their resolve. The compulsion fades over time as natural doubt reasserts itself.',
    reach: 'heart',
    crudType: 'update',
    scale: 'cosmic',
    steps: [{
      reach: 'heart',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [{
        op: 'apply_influence',
        target: '$target',
        influence: {
          interventionType: 'persuade',
          sphere: 'spirit',
          ...DECAY_CONSTANTS.persuade,
          // THR-1651: the compulsion pushes toward the pole the god's primary
          // reach names first (ARCHETYPE_NAMES positive — Iron: Protector).
          valueDriftRule: { direction: 'first_pole', magnitude: COMPULSION_VALUE_DRIFT },
        },
      }],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: INTERVENTION_DEFINITIONS.persuade.baseCost,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'spirit',
    motivations: [],
    narrativeTemplates: {
      initiation: 'whispers divine conviction into a mortal soul',
      success: 'the mortal feels a sudden certainty of purpose',
      failure: 'the mortal\'s will proves unyielding',
    },
  },
  {
    id: 'divine.deceive',
    progression: { tier: 1, offer: 'market', generic: false },
    name: 'Deceive',
    spellName: 'Veil of Falsehood',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Drapes a divine illusion over mortal perception, causing the target to see and believe what the deity wills rather than what is real. The deceived mortal acts on false information with absolute confidence in its truth. The veil persists until the divine will withdraws or evidence overwhelms it.',
    reach: 'shadow',
    crudType: 'update',
    scale: 'cosmic',
    steps: [{
      reach: 'shadow',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [{
        op: 'apply_influence',
        target: '$target',
        influence: {
          interventionType: 'deceive',
          sphere: 'mind',
          ...DECAY_CONSTANTS.deceive,
        },
      }],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: INTERVENTION_DEFINITIONS.deceive.baseCost,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'mind',
    motivations: [],
    narrativeTemplates: {
      initiation: 'weaves a veil of falsehood across mortal perception',
      success: 'the mortal sees what the divine wills them to see',
      failure: 'the mortal\'s discernment pierces the veil',
    },
  },
  {
    id: 'divine.intimidate',
    progression: { tier: 1, offer: 'market', generic: false },
    name: 'Intimidate',
    spellName: 'Wrath Descending',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Presses divine force and terrible authority upon a mortal will, making resistance feel futile against a power that cannot be reasoned with. Fear runs cold through the target as the weight of the divine bears down. The intimidated mortal complies but carries resentment that may later surface.',
    reach: 'iron',
    crudType: 'update',
    scale: 'cosmic',
    steps: [{
      reach: 'iron',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [{
        op: 'apply_influence',
        target: '$target',
        influence: {
          interventionType: 'intimidate',
          sphere: 'force',
          ...DECAY_CONSTANTS.intimidate,
        },
      }],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: INTERVENTION_DEFINITIONS.intimidate.baseCost,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'force',
    motivations: [],
    narrativeTemplates: {
      initiation: 'presses divine force upon a mortal will',
      success: 'fear runs cold through the mortal\'s veins',
      failure: 'the mortal stands unbowed against divine pressure',
    },
  },
  {
    id: 'divine.inspire',
    progression: { tier: 1, offer: 'gift', giftBy: 'spine', generic: false },
    name: 'Inspire',
    spellName: 'Breath of Purpose',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Kindles divine fire within a mortal spirit, igniting a sense of calling and passionate purpose that seems to come from within. The inspired mortal pursues what they already care for with extraordinary energy and conviction. The flame burns down over time as ordinary doubt returns.',
    reach: 'heart',
    crudType: 'update',
    scale: 'cosmic',
    steps: [{
      reach: 'heart',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [{
        op: 'apply_influence',
        target: '$target',
        influence: {
          interventionType: 'inspire_intervention',
          sphere: 'life',
          ...DECAY_CONSTANTS.inspire_intervention,
          // THR-2088: the calling deepens the lean the mortal already has on the
          // value pair bound to the god's primary reach.
          valueDriftRule: { direction: 'own_lean', magnitude: INSPIRE_VALUE_DRIFT },
        },
      }],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: INTERVENTION_DEFINITIONS.inspire_intervention.baseCost,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'life',
    motivations: [],
    narrativeTemplates: {
      initiation: 'kindles divine fire within a mortal spirit',
      success: 'the mortal burns with sudden, inexplicable purpose',
      failure: 'the spark finds no purchase in this cold heart',
    },
  },
  {
    id: 'divine.kindle_spark',
    // THR-2086: an energy card a god can cast — Kindle, Wander and Illuminate had none.
    progression: { tier: 1, offer: 'market', generic: false },
    name: 'Kindle a Spark',
    spellName: 'The Struck Match',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Strikes a spark in a mortal and fans whatever already burns there. What they half-wanted, they now want hotly, for a while.',
    reach: 'heart',
    crudType: 'update',
    scale: 'cosmic',
    steps: [{
      reach: 'heart',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [{
        op: 'apply_influence',
        target: '$target',
        influence: {
          interventionType: 'inspire_intervention',
          sphere: 'energy',
          ...DECAY_CONSTANTS.inspire_intervention,
          // THR-2086: the spark deepens the lean the mortal already has on the value
          // pair bound to the god's primary reach — hotter than Inspire's calling.
          valueDriftRule: { direction: 'own_lean', magnitude: KINDLE_SPARK_VALUE_DRIFT },
        },
      }],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: KINDLE_SPARK_ESSENCE_COST,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'energy',
    motivations: [],
    narrativeTemplates: {
      initiation: 'strikes a spark against a mortal\'s spirit',
      success: 'the mortal is on their feet before they know why',
      failure: 'the spark falls on wet ground and gutters out',
    },
  },
  {
    id: 'divine.coincidence',
    progression: { tier: 2, offer: 'market', generic: false },
    name: 'Coincidence',
    spellName: 'Thread of Fate',
    rarityTier: 2,
    intrinsicTier: 'background',
    description: 'Arranges the threads of probability with divine precision so that events align in a way that seems like mere chance to mortal eyes. Opportunities appear at exactly the right moment, and obstacles dissolve without visible cause. The mortal never suspects the hand behind their good fortune.',
    reach: 'star',
    crudType: 'update',
    scale: 'cosmic',
    steps: [{
      reach: 'star',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [{
        op: 'apply_influence',
        target: '$target',
        influence: {
          interventionType: 'coincidence',
          sphere: 'time',
          ...DECAY_CONSTANTS.coincidence,
        },
      }],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: INTERVENTION_DEFINITIONS.coincidence.baseCost,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'time',
    motivations: [],
    narrativeTemplates: {
      initiation: 'arranges the threads of fate into unlikely alignment',
      success: 'what seems chance is divine architecture',
      failure: 'the threads of fate resist manipulation',
    },
  },
  {
    id: 'divine.omen',
    progression: { tier: 1, offer: 'gift', giftBy: 'spine', generic: false },
    name: 'Omen',
    spellName: 'Starfall Omen',
    rarityTier: 2,
    intrinsicTier: 'background',
    description: 'Plants a visible sign in the world — an unusual event, an uncanny coincidence, or a symbol that catches the eye of those who are watching. Mortals who recognize the omen feel its pull and adjust their behavior accordingly. Those who miss or misread the sign remain unaffected.',
    reach: 'stone',
    crudType: 'update',
    scale: 'cosmic',
    steps: [{
      reach: 'stone',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [{
        op: 'apply_influence',
        target: '$target',
        influence: {
          interventionType: 'omen',
          sphere: 'spirit',
          ...DECAY_CONSTANTS.omen,
        },
      }],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: INTERVENTION_DEFINITIONS.omen.baseCost,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'spirit',
    motivations: [],
    narrativeTemplates: {
      initiation: 'plants a symbol in the world\'s fabric for mortal eyes',
      success: 'the mortal reads the sign and feels its pull',
      failure: 'the sign passes unseen or misread',
    },
  },
  {
    id: 'divine.afflict_bless',
    progression: { tier: 2, offer: 'market', generic: false },
    name: 'Afflict/Bless',
    spellName: 'Aegis of Grace',
    rarityTier: 3,
    intrinsicTier: 'shaping',
    description: 'Reaches directly into mortal flesh and spirit to reshape the target\'s physical condition by divine decree. The touch can grant extraordinary health and resilience, or inflict crippling suffering depending on the deity\'s intent. The change is immediate and unambiguous, leaving no doubt of divine involvement.',
    reach: 'life',
    crudType: 'update',
    scale: 'cosmic',
    steps: [{
      reach: 'life',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [{
        op: 'apply_influence',
        target: '$target',
        influence: {
          interventionType: 'afflict_bless',
          sphere: 'life',
          ...DECAY_CONSTANTS.afflict_bless,
        },
      }],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: INTERVENTION_DEFINITIONS.afflict_bless.baseCost,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'life',
    motivations: [],
    narrativeTemplates: {
      initiation: 'reaches into mortal flesh to alter its condition',
      success: 'the divine touch reshapes body and spirit alike',
      failure: 'the mortal constitution repels the divine touch',
    },
  },

  // ─── THR-1969 — the god's stake S3: a mortal's Means, one band at a time ──────
  // Each moves the target's Means exactly one band through mortal wealth's
  // `economy_shift` (`bandStep`): the amount is computed from their live wealth at the
  // write, so the card always moves one word. The receipt is the Means change.
  {
    id: 'action.means.fortunes_favour',
    progression: { tier: 2, offer: 'market', generic: false },
    name: 'Fortune\'s Favour',
    spellName: 'The Turning Coin',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description: 'Tips the world\'s small chances toward one mortal: a debt forgiven, a buyer at the door, a purse found in the road. They rise one step in the world\'s eyes, and a mortal with more in hand wants differently.',
    reach: 'gold',
    crudType: 'update',
    scale: 'personal',
    steps: [{
      reach: 'gold',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    outcomeEffects: {
      critical_success: [{ kind: 'economy_shift', quantity: 'means', amount: 0, bandStep: 1, targetAgentId: '$target', reason: 'divine_favour' }],
      success: [{ kind: 'economy_shift', quantity: 'means', amount: 0, bandStep: 1, targetAgentId: '$target', reason: 'divine_favour' }],
      success_at_cost: [{ kind: 'economy_shift', quantity: 'means', amount: 0, bandStep: 1, targetAgentId: '$target', reason: 'divine_favour' }],
    },
    apCost: 1,
    essenceCost: 4,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'matter',
    targetCategories: ['actor'],
    targetSubtypes: ['individual'],
    motivations: ['loyalty_ambition'],
    narrativeTemplates: {
      initiation: 'leans on the small chances around a mortal until they tip',
      success: 'a door opens, a debt is forgiven, and the purse is heavier than it was',
      failure: 'the chances hold their shape; nothing falls their way today',
    },
  },
  {
    id: 'action.means.ruin',
    progression: { tier: 2, offer: 'market', generic: false },
    name: 'Ruin',
    spellName: 'The Empty Strongbox',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description: 'Lets misfortune find one mortal: a cargo lost, a partner fled, a strongbox opened by someone else. They fall one step, and a mortal with less in hand wants differently.',
    reach: 'shadow',
    crudType: 'update',
    scale: 'personal',
    steps: [{
      reach: 'shadow',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    outcomeEffects: {
      critical_success: [{ kind: 'economy_shift', quantity: 'means', amount: 0, bandStep: -1, targetAgentId: '$target', reason: 'divine_ruin' }],
      success: [{ kind: 'economy_shift', quantity: 'means', amount: 0, bandStep: -1, targetAgentId: '$target', reason: 'divine_ruin' }],
      success_at_cost: [{ kind: 'economy_shift', quantity: 'means', amount: 0, bandStep: -1, targetAgentId: '$target', reason: 'divine_ruin' }],
    },
    apCost: 1,
    essenceCost: 4,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'entropy',
    targetCategories: ['actor'],
    targetSubtypes: ['individual'],
    motivations: ['loyalty_ambition'],
    narrativeTemplates: {
      initiation: 'turns the small chances around a mortal against them',
      success: 'the cargo is lost, the partner gone, the strongbox empty',
      failure: 'misfortune passes them by; their luck holds for now',
    },
  },

  {
    // THR-773 (Nudge Model WS0) — the god's restore action, and the expensive
    // exception to the rebuild road. Unlock-gated via
    // `beat.milestone.the_guttering_thread`: it arrives only once a mortal the
    // player is bound to has actually been worn to nothing, so the consequence
    // lands before the mercy. Never in a starter pool.
    //
    // `difficulty: 0` — like every other divine verb, the god's hand does not
    // miss; the price is the essence, not a roll. The `quintessence_restore` op
    // routes through the resolution-intercept path (it needs GameState for the
    // mortal's receipt), not the graph executor.
    id: 'divine.rekindle_thread',
    progression: { tier: 2, offer: 'gift', giftBy: 'milestone', generic: false },
    name: 'Rekindle the Thread',
    spellName: 'The Lent Fire',
    rarityTier: 4,
    intrinsicTier: 'story_beat',
    description: 'A mortal you are bound to has been worn past the point of answering — not dead, not hurt, simply stopped. This spends something real of yours to put your own fire where theirs went out. They wake able to want things again, and they know whose warmth is carrying them. The debt runs both ways after this; that is the point of it, not a cost you failed to avoid.',
    reach: 'heart',
    crudType: 'update',
    scale: 'personal',
    steps: [{
      reach: 'heart',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [{
        op: 'quintessence_restore',
        target: '$target',
      }],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: REKINDLE_ESSENCE_COST,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'spirit',
    // A mortal: no target context carries the node type 'agent' (THR-1734).
    targetCategories: ['actor'],
    targetSubtypes: ['individual'],
    motivations: [],
    narrativeTemplates: {
      initiation: 'reaches for a thread gone slack and pours warmth back down it',
      success: 'the guttered fire catches again, burning on borrowed warmth',
      failure: 'the thread will not take the warmth; what is left in them refuses it',
    },
  },

  // ─── Social Scene Divine Actions ─────────────────────────────────────────

  {
    id: 'action.social.tip_scales',
    progression: { tier: 2, offer: 'market', generic: false },
    name: 'Tip the Scales',
    spellName: 'Divine Whisper',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description: 'You breathe a word into the space between thoughts during a negotiation or social contest. The target\'s argument sharpens — or their opponent\'s resolve wavers. The scales of the conversation shift toward the outcome you desire. Use it to help a bonded agent close a deal, win an argument, or hold firm under pressure.',
    reach: 'shadow',
    crudType: 'update',
    scale: 'personal',
    steps: [{
      reach: 'shadow',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [{
        op: 'update_node',
        nodeId: '$target',
        changes: { socialLeverageShift: 0.20 },
      }],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 12,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'mind',
    motivations: ['loyalty_ambition'],
    // A mortal: no target context carries the node type 'agent' (THR-1734).
    targetCategories: ['actor'],
    targetSubtypes: ['individual'],
    narrativeTemplates: {
      initiation: 'breathes a word into the space between thoughts',
      success: 'the scales of the conversation shift — something in the negotiation tilts',
      failure: 'the social current resists the divine nudge',
    },
  },

  {
    id: 'action.social.embolden',
    progression: { tier: 2, offer: 'market', generic: false },
    name: 'Embolden',
    spellName: 'Divine Courage',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description: 'A warmth fills the target\'s chest — the certainty that they are not alone. Their voice steadies. Their gaze hardens. In the next confrontation or social challenge, they will not be moved by counter-arguments or intimidation. Use it when a bonded agent needs to hold firm against pressure they might otherwise fold to.',
    reach: 'heart',
    crudType: 'update',
    scale: 'personal',
    steps: [{
      reach: 'heart',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [{
        op: 'update_node',
        nodeId: '$target',
        changes: { counterResistanceActive: true },
      }],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 8,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'force',
    motivations: ['courage_prudence'],
    // A mortal: no target context carries the node type 'agent' (THR-1734).
    targetCategories: ['actor'],
    targetSubtypes: ['individual'],
    narrativeTemplates: {
      initiation: 'breathes divine courage into a mortal chest',
      success: 'the target\'s resolve hardens — they will not be moved',
      failure: 'the divine courage fails to find purchase in this mortal',
    },
  },

  // ─── Secrets & Favors Divine Actions (THR-30) ───────────────────────────

  {
    id: 'action.secrets.reveal_secret',
    progression: { tier: 2, offer: 'market', generic: false },
    name: 'Reveal Secret',
    spellName: 'Divine Whisper',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description: 'You breathe knowledge into the world — a truth about one agent, delivered to the ears of another. The secret does not disappear; it becomes currency, moving from private weight to shared leverage. Use it to shift the balance of a relationship, trigger a reckoning, or protect someone who is about to be betrayed.',
    reach: 'eye',
    crudType: 'update',
    scale: 'personal',
    steps: [{
      reach: 'eye',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [{
        op: 'reveal_secret',
        target: '$target',
      }],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 10,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'mind',
    motivations: ['loyalty_ambition'],
    // A mortal: no target context carries the node type 'agent' (THR-1734).
    targetCategories: ['actor'],
    targetSubtypes: ['individual'],
    narrativeTemplates: {
      initiation: 'breathes a truth into the space between agents',
      success: 'the secret surfaces, and the room divides into those who knew and those who did not',
      failure: 'the truth finds no purchase; it passes unheard',
    },
  },

  {
    id: 'action.secrets.call_in_favor',
    progression: { tier: 2, offer: 'market', generic: false },
    name: 'Call in Favor',
    spellName: 'Burden of Obligation',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description: 'You stir the memory of debt in a mortal chest. They remember what they owe — not a threat, but a weight that has been there all along, waiting to be acknowledged. The favor is called in. The debt shifts from owed to paid.',
    reach: 'heart',
    crudType: 'update',
    scale: 'personal',
    steps: [{
      reach: 'heart',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [{
        op: 'call_in_favor',
        target: '$target',
      }],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 8,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'force',
    motivations: ['loyalty_ambition'],
    // A mortal: no target context carries the node type 'agent' (THR-1734).
    targetCategories: ['actor'],
    targetSubtypes: ['individual'],
    narrativeTemplates: {
      initiation: 'stirs the memory of a debt long owed',
      success: 'the obligation is discharged — a favor redeemed, the scales reset',
      failure: 'the reminder slips past; the debt remains, but the moment is gone',
    },
  },

  {
    id: 'action.secrets.plant_secret',
    progression: { tier: 3, offer: 'market', generic: false },
    name: 'Plant Secret',
    spellName: 'Whispered Untruth',
    rarityTier: 3,
    intrinsicTier: 'shaping',
    description: 'You seed a false truth into the world — a fabricated secret about an agent that begins to take on the weight of the real. The secret is believed because it is delivered by no visible hand, and because doubt is cheaper than certainty. Use it to engineer distrust, protect someone from scrutiny, or move a rival into checkmate.',
    reach: 'shadow',
    crudType: 'create',
    scale: 'personal',
    steps: [{
      reach: 'shadow',
      duration: { min: 1, max: 2 },
      difficulty: 0.0,
      onSuccess: [{
        op: 'plant_secret',
        source: '$actor',
        target: '$target',
        properties: { magnitude: 0.45, secretType: 'hidden_weakness' },
      }],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 14,
    actorAffinities: ['ascendant'],
    // Darkness — "mystery, shadow, concealment". Planting a secret is concealment
    // fuelled by the dark, not an act of intellect; the `shadow` Reach above already
    // says what the action does (THR-1114 — was `shadow`, a Reach in a Sphere field).
    sphereAffinity: 'darkness',
    motivations: ['honesty_cunning', 'loyalty_ambition'],
    // A mortal: no target context carries the node type 'agent' (THR-1734).
    targetCategories: ['actor'],
    targetSubtypes: ['individual'],
    narrativeTemplates: {
      initiation: 'breathes a false truth into the space between certainties',
      success: 'the fabrication takes hold — a secret that was never real now carries the weight of one',
      failure: 'the planted untruth fails to root; the moment slips past unmarked',
    },
  },

  // ─── Faction Divine Actions (THR-29) ─────────────────────────────────────

  {
    id: 'action.divine-edict',
    progression: { tier: 4, offer: 'market', generic: false },
    name: 'Divine Edict',
    spellName: 'Word of Dominion',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description: 'During a faction conclave, you speak a divine word into the debate — one position grows louder than the others, the room tilts, the vote shifts. The edict does not compel; it weights. The faction still decides, but the scales are no longer level.',
    reach: 'star',
    crudType: 'update',
    scale: 'regional',
    steps: [{
      reach: 'star',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [{
        op: 'update_node',
        nodeId: '$target',
        changes: { conclaveLeverageShift: 0.3 },
      }],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: DIVINE_EDICT_ESSENCE_COST,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'mind',
    motivations: ['preservation_transformation', 'loyalty_ambition'],
    targetCategories: ['faction'] as unknown as readonly import('../types/targetContext').TargetCategory[],
    narrativeTemplates: {
      initiation: 'speaks a divine word into the chamber of debate',
      success: 'the edict lands — the conclave tilts toward the ordained position',
      failure: 'the divine word disperses unheeded; the debate continues unchanged',
    },
  },

  // ─── THR-400: Faction Governance Verbs ──────────────────────────────────
  //
  // Four divine actions that operate on faction targets. Each fires a
  // `faction_verb` op which the unified-action runner intercepts and
  // dispatches to applyFactionGovernanceVerb (factionGovernanceVerbs.ts).
  //
  // Surfacing rules (drawer gating via requiredNodeProperties):
  //   - Stir Dissent      — always
  //   - Whisper to Leader — when faction.hasLeader is true
  //   - Recover Doctrine  — when faction.hasRecoverableDoctrine is true
  //   - Surface a Doubter — when faction.hasDoubter is true
  //
  // Reframe plan: Docs/plans/2026-05-11-thr-400-faction-action-expansion-reframe.md

  {
    id: 'action.faction.stir_dissent',
    progression: { tier: 3, offer: 'market', generic: false, flags: ['faction'] },
    name: 'Stir Dissent',
    spellName: 'Whisper of Old Grievances',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description:
      'You press a low cold breath into the faction\'s deliberations. Old grievances surface; small slights remembered. ' +
      'The room grows quieter than it should be — and dissent gathers, not yet voiced, in the silence between answers.',
    reach: 'shadow',
    crudType: 'update',
    scale: 'regional',
    steps: [{
      reach: 'shadow',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [{
        op: 'faction_verb',
        nodeId: '$target',
        factionVerbKind: 'stir_dissent',
      }],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: STIR_DISSENT_ESSENCE_COST,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'mind',
    motivations: ['honesty_cunning', 'loyalty_ambition'],
    targetCategories: ['faction'] as unknown as readonly import('../types/targetContext').TargetCategory[],
    narrativeTemplates: {
      initiation: 'breathes old grievances back into the faction\'s deliberations',
      success: 'the chamber goes still — dissent gathers like cold air under a door',
      failure: 'the breath disperses; the faction\'s confidence holds',
    },
  },

  {
    id: 'action.faction.whisper_leader',
    progression: { tier: 3, offer: 'market', generic: false, flags: ['faction'] },
    name: 'Whisper to the Leader',
    spellName: 'Voice Beneath the Voice',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description:
      'You lean close to the one who carries the faction\'s weight. Not a command — a question they were already asking themselves. ' +
      'They will answer it in their own voice; you have only chosen which voice rises. ' +
      'The next major decision tilts toward the pole you named.',
    reach: 'heart',
    crudType: 'update',
    scale: 'personal',
    steps: [{
      reach: 'heart',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [{
        op: 'faction_verb',
        nodeId: '$target',
        factionVerbKind: 'whisper_leader',
        factionVerbPreferredPole: 'sworn',
      }],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: WHISPER_LEADER_ESSENCE_COST,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'spirit',
    motivations: ['loyalty_ambition', 'honesty_cunning'],
    targetCategories: ['faction'] as unknown as readonly import('../types/targetContext').TargetCategory[],
    requiredNodeProperties: { hasLeader: true },
    narrativeTemplates: {
      initiation: 'leans close to the one who carries the faction\'s weight',
      success: 'the leader carries a question now that is not their own — and yet, somehow, always has been',
      failure: 'there is no head to lean toward; the body has no name',
    },
  },

  {
    id: 'action.faction.recover_doctrine',
    progression: { tier: 3, offer: 'market', generic: false, flags: ['faction'] },
    name: 'Recover Doctrine',
    spellName: 'Surfaced Teaching',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description:
      'You loose a thread of memory — older than any living member, older than the faction\'s current name. ' +
      'Somewhere, a forgotten teaching surfaces in the minds of those who never knew they were waiting for it. ' +
      'The doctrine you carried out of the ruins now lands inside the faction that lost it.',
    reach: 'star',
    crudType: 'update',
    scale: 'regional',
    steps: [{
      reach: 'star',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [{
        op: 'faction_verb',
        nodeId: '$target',
        factionVerbKind: 'recover_doctrine',
      }],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: RECOVER_DOCTRINE_ESSENCE_COST,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'mind',
    motivations: ['tradition_novelty', 'loyalty_ambition'],
    targetCategories: ['faction'] as unknown as readonly import('../types/targetContext').TargetCategory[],
    requiredNodeProperties: { hasRecoverableDoctrine: true },
    narrativeTemplates: {
      initiation: 'looses a thread of memory older than the faction\'s current name',
      success: 'inside the faction, a teaching surfaces that was old before the faction had its name',
      failure: 'the memory does not catch; the thread slips back into the dark',
    },
  },

  {
    id: 'action.faction.surface_doubter',
    progression: { tier: 3, offer: 'market', generic: false, flags: ['faction'] },
    name: 'Surface a Doubter',
    spellName: 'Seeing the Silent One',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description:
      'You let a name rise in the room — the one whose silence has been speaking. They feel themselves seen ' +
      'by something larger than the faction. The seeing is the cost. The seeing is the gift.',
    reach: 'eye',
    crudType: 'update',
    scale: 'personal',
    steps: [{
      reach: 'eye',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [{
        op: 'faction_verb',
        nodeId: '$target',
        factionVerbKind: 'surface_doubter',
      }],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: SURFACE_DOUBTER_ESSENCE_COST,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'spirit',
    motivations: ['honesty_cunning', 'mercy_ruthlessness'],
    targetCategories: ['faction'] as unknown as readonly import('../types/targetContext').TargetCategory[],
    requiredNodeProperties: { hasDoubter: true },
    narrativeTemplates: {
      initiation: 'lets a name rise in the room — the one whose silence has been speaking',
      success: 'the doubter feels themselves seen by a power larger than the faction',
      failure: 'no one inside this faction carries the silence that would answer',
    },
  },

  // ─── THR-433: Kindle a Calling (internal-pressure divine action) ────────
  //
  // Internal-pressure resolver — the faction holds a set of latent goal
  // candidates (drawn from member axiological pulls, leader bias, doctrine
  // pressure, recent dissent). Essence poured into Kindle a Calling biases
  // which candidate rises to manifest as the faction's active ambition; the
  // player never names the candidate. A `faction.encounter.calling_named` is
  // planted on the leader — the gather where the calling becomes named.
  //
  // Surfacing: target=faction, requires hasLeader (the calling-named encounter
  // is planted on the leader). Cannot replace an army-locked ambition (the
  // verb fires but resolves to no-op, with a trace explaining why).

  {
    id: 'action.faction.kindle_a_calling',
    progression: { tier: 3, offer: 'market', generic: false, flags: ['faction'] },
    name: 'Kindle a Calling',
    spellName: 'Heat in the Embers',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description:
      "You pour heat into the embers the faction has been keeping. Whatever was waiting to be wanted now wants. " +
      "You do not get to choose which want rises — you only choose to let it.",
    reach: 'heart',
    crudType: 'update',
    scale: 'regional',
    steps: [{
      reach: 'heart',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [{
        op: 'faction_verb',
        nodeId: '$target',
        factionVerbKind: 'kindle_a_calling',
      }],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: KINDLE_CALLING_ESSENCE_COST,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'force',
    motivations: ['loyalty_ambition', 'tradition_novelty'],
    targetCategories: ['faction'] as unknown as readonly import('../types/targetContext').TargetCategory[],
    requiredNodeProperties: { hasLeader: true },
    narrativeTemplates: {
      initiation: 'pours heat into the embers the faction has been keeping',
      success: 'something in the faction wakes — a calling no one named is rising now',
      failure: 'the heat passes through the faction without finding any ember to catch',
    },
  },

  // ─── THR-430: Schism (deferred faction-split divine action) ─────────────
  //
  // Schism is the only faction verb with deferred resolution. The cast plants
  // a pending-resolution marker on the faction; phaseSchismResolution decides
  // reform-or-split SCHISM_PENDING_DURATION_TICKS later based on faction state
  // at that moment. The player forces the crisis but does not choose the
  // outcome — the design hook.
  //
  // Implementation: a `plant_schism` GraphOp is intercepted in
  // unifiedActionResolution.ts (sibling to faction_verb) and dispatched to
  // applyPlantSchism, which snapshots baseline cohesion + sets pending props
  // on the faction node.

  {
    id: 'action.faction.schism',
    progression: { tier: 4, offer: 'market', generic: false, flags: ['faction'] },
    name: 'Schism',
    spellName: 'Two Truths Stand',
    rarityTier: 3,
    intrinsicTier: 'shaping',
    description:
      "You plant a doctrinal split inside the faction. Two truths surface where there was one. " +
      "The crisis is real now — what comes next is not yours to choose.",
    reach: 'star',
    crudType: 'update',
    scale: 'regional',
    steps: [{
      reach: 'star',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [{
        op: 'plant_schism',
        nodeId: '$target',
      }],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: SCHISM_ESSENCE_COST,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'chaos',
    motivations: ['preservation_transformation', 'loyalty_ambition'],
    targetCategories: ['faction'] as unknown as readonly import('../types/targetContext').TargetCategory[],
    narrativeTemplates: {
      initiation: 'plants a schism inside the faction',
      success: 'the faction tremors — two doctrines now, where one stood',
      failure: 'the words pass through the faction without finding purchase',
    },
  },

  {
    id: 'action.anoint-champion',
    progression: { tier: 3, offer: 'market', generic: false },
    name: 'Anoint Champion',
    spellName: 'Mantle of Purpose',
    rarityTier: 3,
    intrinsicTier: 'shaping',
    description: 'You lay an invisible mantle on a mortal — the weight of divine favor made tangible. For a span of ticks they carry the blessing: their deeds within the faction earn double esteem, and their presence in encounters carries the authority of one touched by something greater.',
    reach: 'iron',
    crudType: 'update',
    scale: 'personal',
    steps: [{
      reach: 'iron',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [{
        op: 'update_node',
        nodeId: '$target',
        changes: {
          championBlessing: {
            ticksRemaining: ANOINT_CHAMPION_DURATION,
            factionReputationGainMultiplier: 2.0,
            encounterScoreBoost: 0.2,
          },
        },
      }],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: ANOINT_CHAMPION_ESSENCE_COST,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'force',
    motivations: ['loyalty_ambition', 'courage_prudence'],
    // A mortal: no target context carries the node type 'agent' (THR-1734).
    targetCategories: ['actor'],
    targetSubtypes: ['individual'],
    narrativeTemplates: {
      initiation: 'lays the mantle of divine favor on a chosen mortal',
      success: 'the blessing settles — the anointed moves with the authority of the chosen',
      failure: 'the mantle finds no purchase; this mortal is not ready for the burden',
    },
  },

  // ─── THR-432: Anoint Successor (succession-binding divine action) ───────
  //
  // Companion to Anoint Champion. Where anoint-champion mantles a mortal *now*,
  // anoint-successor weaves a silent thread that catches *later* — when the
  // current crown falls. The verb fires on a non-leader, non-army faction
  // member; the engine adds a `will_succeed: agent → faction` edge that survives
  // any leader exit cause (death removes the leader's edges, but the will_succeed
  // edge is targeted at the faction node and persists). The thread is silent
  // until phaseFactionSuccession detects a leader exit; the resolved successor
  // gets a `leads` edge and a planted `faction.encounter.inheritance` scene.
  //
  // Drawer surfacing (§8.1 of plan doc): the verb appears when the focused
  // target is an agent who is a non-leader, non-army member of ≥1 faction.
  // The drawer's targetCategories: ['actor'] + targetSubtypes: ['individual'] gate handles surfacing;
  // refinement (hide for current leaders) is the consumer's responsibility.

  {
    id: 'action.faction.anoint_successor',
    progression: { tier: 4, offer: 'market', generic: false, flags: ['faction'] },
    name: 'Anoint Successor',
    spellName: 'Thread of Inheritance',
    rarityTier: 3,
    intrinsicTier: 'shaping',
    description:
      'You weave an invisible thread of inheritance around a mortal. ' +
      'When the current crown falls — and every crown falls — the thread will catch. ' +
      'They do not know yet. The leader they will replace does not know either. ' +
      'You have not chosen when; you have only chosen who.',
    reach: 'iron',
    crudType: 'create',
    scale: 'personal',
    steps: [{
      reach: 'iron',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [{
        op: 'anoint_successor',
        nodeId: '$target',
      }],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: ANOINT_SUCCESSOR_ESSENCE_COST,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'force',
    motivations: ['loyalty_ambition', 'tradition_novelty'],
    // A mortal: no target context carries the node type 'agent' (THR-1734).
    targetCategories: ['actor'],
    targetSubtypes: ['individual'],
    narrativeTemplates: {
      initiation: 'weaves a silent thread of inheritance around a chosen mortal',
      success: 'the thread settles, unseen — it will hold until a crown falls',
      failure: 'the thread finds no anchor; this mortal carries no future the faction will honor',
    },
  },

  // ─── Perceive Divine Actions (THR-151) ──────────────────────────────────
  {
    id: 'divine.perceive.cast_attention',
    progression: { tier: 1, offer: 'market', generic: false, flags: ['ruins'] },
    name: 'Cast Attention',
    spellName: 'Divine Gaze',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Turns the full weight of divine perception onto a ruined hex, searching for the faint echo of an undelved site. When any ruin lingers beneath the surface, a vague clue crystallises in the mind of a nearby mortal — a half-formed sense that something important is buried here. The bonded agent must be close enough for the impression to take root.',
    reach: 'eye',
    crudType: 'read',
    scale: 'cosmic',
    steps: [{
      reach: 'eye',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: PERCEIVE_CAST_ATTENTION_COST,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'spirit',
    targetCategories: ['hex'],
    narrativeLayer: 'ruins',
    bypassRevelationGate: true,
    motivations: ['tradition_novelty', 'courage_prudence'],
    narrativeTemplates: {
      initiation: 'turns divine gaze onto the hex, probing for the echo of old places',
      success: 'a vague sense stirs in a nearby mortal — something important is buried here',
      failure: 'no ruin is present or no bonded agent is close enough to receive the impression',
    },
  },
  {
    id: 'divine.perceive.refine_the_hush',
    progression: { tier: 1, offer: 'market', generic: false, flags: ['ruins'] },
    name: 'Refine the Hush',
    spellName: 'Deep Listening',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Reaches past the silence that settles over forgotten places and refines a vague impression into something more precise — a narrowed clue that points the mortal toward a specific district, chamber, or approach. The refinement requires a bonded agent already present, whose instincts carry the signal forward.',
    reach: 'eye',
    crudType: 'update',
    scale: 'cosmic',
    steps: [{
      reach: 'eye',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: PERCEIVE_REFINE_HUSH_COST_SPIRIT,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'spirit',
    targetCategories: ['hex'],
    narrativeLayer: 'ruins',
    bypassRevelationGate: true,
    motivations: ['tradition_novelty'],
    narrativeTemplates: {
      initiation: 'reaches into the hush that surrounds old places, refining the signal',
      success: 'the vague impression sharpens into a narrowed clue — the mortal knows more than before',
      failure: 'no vague clue exists here, or no bonded agent is adjacent to carry it forward',
    },
  },
  {
    id: 'divine.perceive.listen_for_a_name',
    progression: { tier: 1, offer: 'market', generic: false, flags: ['ruins'] },
    name: 'Listen for a Name',
    spellName: 'Cultural Echo',
    rarityTier: 2,
    intrinsicTier: 'background',
    description: 'Listens to the stone-memory of a ruined site until the name of the culture that built it surfaces — a ghost of language, art-style, or ritual pattern encoded in the material itself. A bonded agent nearby feels the resonance as a flash of recognition, unlocking culture-specific prose and investigation routes for this site.',
    reach: 'eye',
    crudType: 'read',
    scale: 'cosmic',
    steps: [{
      reach: 'eye',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: PERCEIVE_LISTEN_NAME_COST_MIND,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'mind',
    targetCategories: ['hex'],
    narrativeLayer: 'ruins',
    bypassRevelationGate: true,
    motivations: ['tradition_novelty'],
    narrativeTemplates: {
      initiation: 'listens to the stone-memory of the ruin for the name of its makers',
      success: 'a name surfaces — the culture that built this place is no longer a mystery',
      failure: 'the memory is too fragmented; the name will not come',
    },
  },
  {
    id: 'divine.perceive.read_the_threads',
    progression: { tier: 1, offer: 'market', generic: false, flags: ['ruins'] },
    name: 'Read the Threads',
    spellName: 'Thread Sight',
    rarityTier: 2,
    intrinsicTier: 'background',
    description: 'Traces the web of fate-threads converging on a hex to find whether a Place of Power is dormant there — a site of condensed world-soul energy, invisible to normal senses. No bonded agent is required: the god reads directly from the cosmic weave. If a Place of Power exists, a vague clue pointing to it forms in a mortal\'s awareness.',
    reach: 'eye',
    crudType: 'read',
    scale: 'cosmic',
    steps: [{
      reach: 'eye',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: PERCEIVE_READ_THREADS_COST_MIND,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'mind',
    targetCategories: ['hex'],
    narrativeLayer: 'ruins',
    bypassRevelationGate: true,
    motivations: ['tradition_novelty', 'courage_prudence'],
    narrativeTemplates: {
      initiation: 'traces the fate-threads converging on the hex, searching for a Place of Power',
      success: 'a Place of Power pulses beneath the surface — a mortal senses the convergence',
      failure: 'no Place of Power exists here, or the threads are too tangled to read',
    },
  },
  {
    id: 'divine.perceive.taste_the_wake',
    progression: { tier: 2, offer: 'market', generic: false, flags: ['ruins'] },
    name: 'Taste the Wake',
    spellName: 'Divine Mark Sweep',
    rarityTier: 3,
    intrinsicTier: 'shaping',
    description: 'Sweeps the residue of recent divine activity at a hex — the subtle wake any god leaves when they intervene or act through agents. If a rival god has been here, their marks are discoverable. A bonded agent must be present to ground the perception. What the god finds may reveal who else is paying attention to these ruins.',
    reach: 'eye',
    crudType: 'read',
    scale: 'cosmic',
    steps: [{
      reach: 'eye',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: PERCEIVE_TASTE_WAKE_COST_TIME,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'time',
    targetCategories: ['hex'],
    narrativeLayer: 'ruins',
    bypassRevelationGate: true,
    motivations: ['courage_prudence', 'mercy_ruthlessness'],
    narrativeTemplates: {
      initiation: 'tastes the divine wake left at this hex, searching for signs of rival activity',
      success: 'a residue of divine passage surfaces — someone else has been here, and their marks are exposed',
      failure: 'no divine marks are present, or no bonded agent is close enough to anchor the reading',
    },
  },

  // ─── Relay Divine Actions (THR-151) ─────────────────────────────────────
  {
    id: 'divine.relay.compose_a_clue',
    progression: { tier: 1, offer: 'market', generic: false },
    name: 'Compose a Clue',
    spellName: 'Divine Whisper',
    rarityTier: 2,
    intrinsicTier: 'background',
    description: 'Composes a direct clue from divine knowledge and deposits it into a bonded agent\'s awareness — a certainty about a ruin the god already perceives, bypassing any need for investigation. The mortal simply knows where the place lies, and never learns how. A divine mark is left on the mortal, discoverable by rival gods via Taste the Wake.',
    reach: 'heart',
    crudType: 'create',
    scale: 'cosmic',
    steps: [{
      reach: 'heart',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: RELAY_COMPOSE_CLUE_COST_MIND,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'mind',
    narrativeLayer: 'ruins',
    motivations: ['tradition_novelty', 'loyalty_ambition'],
    narrativeTemplates: {
      initiation: 'composes a clue from divine knowledge and begins relaying it to the bonded agent',
      success: '{actor} gains direct knowledge of the ruin — no investigation needed, though a divine mark is left',
      failure: 'the god has no known ruin to relay, or {actor} is not bonded',
    },
  },
  {
    id: 'divine.relay.whisper_the_direction',
    progression: { tier: 1, offer: 'market', generic: false, flags: ['whispers'] },
    name: 'Whisper the Direction',
    spellName: 'Pathfinder\'s Nudge',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Sends a one-time directional nudge along a divine thread, adjusting where a bonded agent will move on the next tick — steering them toward the ruins hex without revealing why they feel drawn there. No clue edge is created; the mortal simply finds themselves walking a different path than planned. Subtle enough that most mortals mistake it for their own instinct.',
    reach: 'heart',
    crudType: 'update',
    scale: 'cosmic',
    steps: [{
      reach: 'heart',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: RELAY_WHISPER_DIRECTION_COST,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'spirit',
    narrativeLayer: 'ruins',
    motivations: ['tradition_novelty', 'courage_prudence'],
    narrativeTemplates: {
      initiation: 'whispers a subtle directional nudge along the divine thread',
      success: '{actor}\'s path shifts — they will move toward the ruins on the next tick, unaware of the divine hand',
      failure: 'no bonded agent is in range, or no known ruin exists to direct them toward',
    },
  },

  // ─── Self-Targeting Divine Actions (THR-399) ────────────────────────────
  {
    id: 'divine.self.stillness',
    progression: { tier: 1, offer: 'gift', giftBy: 'spine', generic: true },
    name: 'Stillness',
    spellName: 'The Long Stillness',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'The god draws inward, releasing the constant attention that divine will requires and allowing essence to pool in the space of that letting-go. A moment of deliberate stillness restores what constant intervention depletes. The mortal world moves on without celestial interference — and the god is the richer for it.',
    reach: 'heart',
    crudType: 'update',
    scale: 'personal',
    steps: [{
      reach: 'heart',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 0,
    actorAffinities: ['ascendant'],
    targetCategories: ['actor'],
    requiredNodeProperties: { actorType: 'ascendant' },
    trayTier: 'self',
    motivations: [],
    narrativeTemplates: {
      initiation: 'withdraws divine attention, letting the world proceed without celestial touch',
      success: 'the stillness completes — essence pools in the quiet',
      failure: 'the stillness cannot hold; the god\'s attention is drawn back before it can settle',
    },
  },
  // THR-2207 — the god's answer to the Doom clock (plan 2026-11-13-thr-2202 slice 2).
  // A sustained self card held like Claim Dominion: an up-front price, then upkeep
  // each tick from the primary pool. While held, the god carries a
  // doom_rate_multiplier override (ControlSpec.ownerRuleOverride) that phaseDoom
  // folds with every other one. It slows the Unmaking and never stops it (Law 31).
  {
    id: DOOM_STAY_TEMPLATE_ID,
    progression: { tier: 1, offer: 'gift', giftBy: 'milestone', generic: true },
    name: 'Stay the Unmaking',
    // THR-2241: the Doom lines name this card, so its face says the same name.
    spellName: 'Stay the Unmaking',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description: 'Set your will against the ending. While you hold it, the Unmaking comes slower. It never stops.',
    reach: 'star',
    crudType: 'update',
    scale: 'cosmic',
    steps: [{
      reach: 'star',
      duration: { min: 1, max: 1 },
      difficulty: DOOM_STAY_DIFFICULTY,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: DOOM_STAY_COST,
    actorAffinities: ['ascendant'],
    targetCategories: ['actor'],
    requiredNodeProperties: { actorType: 'ascendant' },
    trayTier: 'self',
    durationMode: 'sustained',
    controlSpec: {
      // Fallback only: the live cost is DOOM_STAY_UPKEEP_PER_TICK from the primary.
      perTickCost: {},
      perTickCostFromPrimary: DOOM_STAY_UPKEEP_PER_TICK,
      perTickMutations: [],
      ownerRuleOverride: {
        rule: 'doom_rate_multiplier',
        value: DOOM_STAY_RATE,
        crookedValue: DOOM_STAY_RATE_CROOKED,
      },
      narrativeTemplates: {
        established: 'You set your will against the ending. The Unmaking slows.',
        crooked: 'Your will holds, but crookedly. The Unmaking slows only a little.',
        active: 'You hold the hour. The Unmaking comes slower.',
        // One line serves both endings (an empty purse, and a deliberate Release on
        // the god sheet's covenant row), so it names neither cause.
        lapsed: 'Your hold on the hour slips. The Unmaking runs at its own pace again.',
      },
    },
    motivations: [],
    narrativeTemplates: {
      initiation: 'sets its will against the ending',
      success: 'You set your will against the ending. The Unmaking slows.',
      failure: 'Your will holds, but crookedly. The Unmaking slows only a little.',
    },
  },
  {
    id: 'divine.self.recede',
    progression: { tier: 1, offer: 'gift', giftBy: 'spine', generic: true },
    name: 'Recede',
    spellName: 'The Tide Pulls Back',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'The god gathers its power inward rather than expending it outward, preparing the next divine expenditure to cost less than it otherwise would. Like a tide that retreats only to strike harder on its return, the god\'s next intervention is made from a position of accumulated readiness.',
    reach: 'veil',
    crudType: 'update',
    scale: 'personal',
    steps: [{
      reach: 'veil',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [{
        op: 'update_node',
        nodeId: '$target',
        changes: { nextActionDiscount: RECEDE_DISCOUNT_FRACTION },
      }],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 0,
    actorAffinities: ['ascendant'],
    targetCategories: ['actor'],
    requiredNodeProperties: { actorType: 'ascendant' },
    trayTier: 'self',
    motivations: [],
    narrativeTemplates: {
      initiation: 'pulls back like a tide gathering for the next wave',
      success: 'readiness accumulates — the next divine act will cost less than it should',
      failure: 'the gathering dissipates before it can be held',
    },
  },
  {
    id: 'divine.self.focus',
    progression: { tier: 2, offer: 'market', generic: true },
    name: 'Focus',
    spellName: 'The Single Eye',
    rarityTier: 2,
    intrinsicTier: 'background',
    description: 'The god narrows its perception to a single point of intent, excluding all distraction until a crystalline clarity of purpose is achieved. The next divine action is performed from a state of absolute concentration — more likely to succeed, more likely to succeed well. The focus cannot be held for long; it must be used quickly.',
    reach: 'star',
    crudType: 'update',
    scale: 'personal',
    steps: [{
      reach: 'star',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [{
        op: 'update_node',
        nodeId: '$target',
        changes: { nextActionTierBoost: FOCUS_TIER_BOOST },
      }],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 5,
    actorAffinities: ['ascendant'],
    targetCategories: ['actor'],
    requiredNodeProperties: { actorType: 'ascendant' },
    trayTier: 'self',
    motivations: [],
    narrativeTemplates: {
      initiation: 'narrows all divine attention to a single luminous point of intent',
      success: 'clarity achieved — the next act will be performed from perfect concentration',
      failure: 'the focus scatters before it can crystallise',
    },
  },
  {
    id: 'divine.self.reveal',
    progression: { tier: 4, offer: 'market', generic: true },
    name: 'Reveal',
    spellName: 'The True Face',
    rarityTier: 3,
    intrinsicTier: 'shaping',
    description: 'The god briefly strips away the veils of immanence and allows its true nature to shine through — not through a mortal vessel but as raw divine presence. Mortals within range cannot look away and cannot pretend they did not see. The moment passes, but those who witnessed it carry the impression forward: reverence or terror, or both at once.',
    reach: 'star',
    crudType: 'create',
    scale: 'personal',
    steps: [{
      reach: 'star',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 15,
    actorAffinities: ['ascendant'],
    targetCategories: ['actor'],
    requiredNodeProperties: { actorType: 'ascendant' },
    trayTier: 'rare',
    motivations: [],
    narrativeTemplates: {
      initiation: 'strips away the veils of immanence — the true face is about to show',
      success: 'those nearby witness raw divine presence; they cannot un-see it',
      failure: 'the true face begins to show, then folds back behind the veil',
    },
  },
];

// ─── Location Action Templates ────────────────────────────────────
//
// Divine actions targeting location nodes (keeps, markets, shrines, etc.).
// targetCategories: ['location'] — only appears when a location is focused.

const LOCATION_ACTION_TEMPLATES: UnifiedActionTemplate[] = [
  {
    id: 'loc.ward',
    progression: { tier: 1, offer: 'market', generic: false },
    name: 'Ward',
    spellName: 'Rune of Warding',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Weaves protective runes into the foundations of a place, erecting an invisible barrier against hostile forces. The ward draws on magical saturation to sustain itself and deflects mundane and supernatural threats alike. The protection holds until the inscribed runes are broken or the magical substrate weakens.',
    reach: 'veil',
    trayTier: 'core',
    crudType: 'create',
    scale: 'regional',
    steps: [{
      reach: 'veil',
      duration: { min: 2, max: 4 },
      difficulty: 0.25,
      onSuccess: [
        { op: 'update_node', nodeId: '$target', changes: { magicalSaturation: '+0.15' } },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 3,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'order',
    targetCategories: ['location'],
    motivations: ['courage_prudence', 'tradition_novelty'],
    narrativeTemplates: {
      initiation: 'weaves protective runes into the foundations of this place',
      success: 'the ward takes hold — unseen forces now guard this site',
      failure: 'the runes fray before setting; the ward does not hold',
    },
  },
  {
    id: 'loc.place_of_power',
    progression: { tier: 2, offer: 'gift', giftBy: 'milestone', generic: true },
    name: 'Place of Power',
    spellName: 'Leyline Nexus',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description: 'Channels divine essence deep into the ley lines beneath a location, transforming it into a nexus of concentrated magical energy. Practitioners working here find their abilities heightened and their rituals more potent. The awakening draws the attention of those sensitive to such flows of power.',
    reach: 'stone',
    trayTier: 'core',
    crudType: 'create',
    scale: 'regional',
    steps: [{
      reach: 'stone',
      duration: { min: 3, max: 5 },
      difficulty: 0.35,
      onSuccess: [
        { op: 'update_node', nodeId: '$target', changes: { magicalSaturation: '+0.30' } },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 5,
    actorAffinities: ['ascendant'],
    targetCategories: ['location'],
    motivations: ['loyalty_ambition', 'tradition_novelty'],
    narrativeTemplates: {
      initiation: 'channels divine essence into the ley lines beneath this location',
      success: 'a place of power awakens — essence flows freely here',
      failure: 'the ley lines resist; the consecration fades',
    },
  },
  // THR-2209 — the god's answer to a rival's landed hand (plan 2026-11-13-thr-2202
  // slice 3). Offered only on a place a rival pressed, unabsorbed, within
  // RIVAL_REBUKE_WINDOW_DAYS (targetActions `rebukeTargets`). On a landing it tends the
  // place for RIVAL_REBUKE_HOLD_DAYS, pushes the god's primary back on a clean landing,
  // and raises the rival's temper — unifiedActionResolution → engine/rivalRebuke.ts.
  {
    id: RIVAL_REBUKE_TEMPLATE_ID,
    progression: { tier: 1, offer: 'gift', giftBy: 'milestone', generic: true },
    name: 'Rebuke',
    // THR-2241: the rival lines name this card, so its face says the same name.
    spellName: 'Rebuke',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description: 'Answer a rival god where it pressed. The place holds against them for a few days, and some of what was taken comes back. The rival will remember.',
    reach: 'star',
    crudType: 'update',
    scale: 'regional',
    steps: [{
      reach: 'star',
      duration: { min: 1, max: 1 },
      difficulty: RIVAL_REBUKE_DIFFICULTY,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: RIVAL_REBUKE_COST,
    actorAffinities: ['ascendant'],
    targetCategories: ['location'],
    motivations: ['courage_prudence', 'loyalty_ambition'],
    narrativeTemplates: {
      initiation: 'turns to face the rival hand that pressed here',
      success: "You turned the rival's hand from this place. It holds against it for a few days.",
      failure: 'Your rebuke does not take. The place stands as the rival left it.',
    },
  },
  {
    id: 'loc.incite_unrest',
    progression: { tier: 1, offer: 'market', generic: false },
    name: 'Incite Unrest',
    spellName: 'Seeds of Discord',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Stirs whispers of grievance through a settlement, amplifying existing frustrations and fanning them into open discontent. Tensions rise as the people begin to question those who rule them and challenge the established order. Unrest that goes unaddressed can spiral into open rebellion.',
    reach: 'shadow',
    crudType: 'update',
    scale: 'regional',
    steps: [{
      reach: 'shadow',
      duration: { min: 2, max: 3 },
      difficulty: 0.30,
      onSuccess: [
        { op: 'update_node', nodeId: '$target', changes: { unrest: '+20' } },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 2,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'chaos',
    targetCategories: ['location'],
    motivations: ['mercy_ruthlessness', 'preservation_transformation'],
    narrativeTemplates: {
      initiation: 'stirs whispers of grievance through this settlement',
      success: 'tensions rise; the people begin to question their rulers',
      failure: 'the whispers are dismissed; order holds',
    },
    aftermathConfig: INCITE_UNREST_AFTERMATH,
  },
  {
    id: 'loc.fortify',
    progression: { tier: 1, offer: 'market', generic: false },
    name: 'Fortify',
    spellName: 'Iron Bulwark',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Breathes martial purpose into the walls of a fortification, strengthening existing defenses through divine will and physical effort. Garrison morale improves and structural weaknesses are reinforced against assault. The effect is most powerful on sites already dedicated to defense.',
    technicalEffect: 'Raises the target location\'s fortificationMultiplier by FORTIFY_MULTIPLIER_BONUS (seeding from its subtype base on the first cast), clamped to FORTIFY_MULTIPLIER_MAX. Persistent until a siege breach reduces it. Consumed by siege resolution: a fortified site starts sieges with higher defender momentum.',
    reach: 'iron',
    crudType: 'update',
    scale: 'regional',
    steps: [{
      reach: 'iron',
      duration: { min: 2, max: 4 },
      difficulty: 0.30,
      onSuccess: [
        { op: 'fortify_location', nodeId: '$target' },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 4,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'force',
    targetCategories: ['location'],
    // THR-2089: `fort` and `tower` are the defended subtypes the world generator emits;
    // without them Fortify had no legal target on the seeded world.
    targetSubtypes: ['keep', 'fortress', 'stronghold', 'watchtower', 'garrison', 'fort', 'tower'],
    motivations: ['courage_prudence', 'preservation_transformation'],
    narrativeTemplates: {
      initiation: 'breathes martial purpose into the walls of this fortification',
      success: 'the defenses are strengthened by divine will',
      failure: 'the blessing dissipates; the stones remain unchanged',
    },
  },

  // ─── Location Action Expansion (THR-401) ──────────────────────────
  // Six new settlement-scale verbs spanning economic, social, mystical, and
  // destructive shapes. Time-bounded countdowns are applied by a tick-aware
  // post-effect in unifiedActionResolution.applyLocationActionPostEffects.
  // Encounter seeding deferred per plan §13.

  {
    id: 'loc.bless_harvest',
    // THR-1935: a successful cast answers a hungry town's prayer.
    progression: { tier: 1, offer: 'gift', giftBy: 'milestone', generic: false, flags: ['answers_prayer'] },
    name: 'Bless the Harvest',
    spellName: 'Quiet Loam',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Pours life-essence into a settlement\'s agricultural cycle. The fields swell beyond their season; grain ripens too fast to be reasoned with, and the granaries fill toward glut. Mortals will not say it is the god who did this. They will say it was a good year.',
    reach: 'gold',
    crudType: 'update',
    scale: 'local',
    steps: [{
      reach: 'gold',
      duration: { min: 2, max: 3 },
      difficulty: 0.25,
      onSuccess: [
        { op: 'update_node', nodeId: '$target', changes: {
          prosperity: `+${LOC_BLESS_HARVEST_PROSPERITY_DELTA}`,
          populationHealth: `+${LOC_BLESS_HARVEST_HEALTH_DELTA}`,
        } },
        // THR-616 P2: also swell the staple resource stock toward Glut — the
        // economic leg over the P1 stock-tier substrate (tier re-derives next tick).
        { op: 'bless_harvest', nodeId: '$target' },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 4,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'life',
    targetCategories: ['location'],
    targetSubtypes: ['settlement', 'hamlet', 'town', 'city', 'capital'],
    motivations: ['preservation_transformation', 'mercy_ruthlessness'],
    narrativeTemplates: {
      initiation: 'kneels into the loam at the field\'s edge, pressing palms to soil that has fed these people for generations',
      success: 'grain swells in the husk before harvest is due — the miller\'s wife will say a prayer was answered; the miller will say it does not matter why',
      failure: 'the wind shifts wrong; whatever was reached for slips between divine hands, and the field is only a field',
    },
  },

  {
    id: 'loc.blight',
    progression: { tier: 1, offer: 'gift', giftBy: 'milestone', generic: false },
    name: 'Blight the Fields',
    spellName: 'The Slow Rot',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Turns a settlement\'s harvest against itself. The grain blackens in the ear, the herds sicken, the stores draw down toward famine. Mortals will not name the god who did this. They will say it was a bad year, and pray it does not come again.',
    reach: 'shadow',
    crudType: 'update',
    scale: 'local',
    steps: [{
      reach: 'shadow',
      duration: { min: 2, max: 3 },
      difficulty: 0.25,
      onSuccess: [
        { op: 'update_node', nodeId: '$target', changes: {
          prosperity: `${LOC_BLIGHT_PROSPERITY_DELTA}`,
          populationHealth: `${LOC_BLIGHT_HEALTH_DELTA}`,
        } },
        // THR-616 P2: draw the staple resource stock toward Famine — the
        // economic inverse of Bless the Harvest (tier re-derives next tick).
        { op: 'blight_harvest', nodeId: '$target' },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 4,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'entropy',
    targetCategories: ['location'],
    targetSubtypes: ['settlement', 'hamlet', 'town', 'city', 'capital'],
    motivations: ['mercy_ruthlessness', 'preservation_transformation'],
    narrativeTemplates: {
      initiation: 'lets a breath fall over the ripening fields, and the breath carries something that does not belong to the season',
      success: 'the grain darkens in the ear before it can be cut — the reeve will call it a bad year; the hungry will call it worse',
      failure: 'the rot fails to catch; the fields shrug off the touch and ripen as they always have',
    },
  },


  // ── THR-618 P4: the remaining divine economic verbs ──────────────────────

  {
    id: 'loc.reveal_vein',
    progression: { tier: 2, offer: 'gift', giftBy: 'milestone', generic: false },
    name: 'Reveal the Vein',
    spellName: 'The Buried Gleam',
    rarityTier: 2,
    intrinsicTier: 'background',
    description: 'Draws divine sight down through soil and stone until something worth digging answers back. A seam of ore, a bed of clay, a stand of timber the surveyors walked past for years — the land had it all along; it merely needed to be looked at properly.',
    reach: 'eye',
    crudType: 'update',
    scale: 'local',
    steps: [{
      reach: 'eye',
      duration: { min: 2, max: 3 },
      difficulty: 0.3,
      onSuccess: [
        { op: 'reveal_vein', nodeId: '$target' },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 5,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'matter',
    targetCategories: ['location'],
    targetSubtypes: ['settlement', 'hamlet', 'town', 'city', 'capital'],
    motivations: ['preservation_transformation', 'asceticism_extravagance'],
    narrativeTemplates: {
      initiation: 'turns the divine gaze downward, reading the land the way mortals read a ledger',
      success: 'a prospector kicks loose a stone and stops walking — by evening the whole settlement knows what the hill has been hiding',
      failure: 'the ground keeps its counsel; no prospector stops walking, and the vein stays under the hill another season',
    },
  },

  {
    id: 'loc.guide_caravan',
    progression: { tier: 2, offer: 'gift', giftBy: 'milestone', generic: false },
    name: 'Guide the Caravan',
    spellName: 'The Kind Mile',
    rarityTier: 2,
    intrinsicTier: 'background',
    description: 'Walks unseen alongside the wagons of a settlement. Fords run shallow, axles hold, and the watchers in the rocks find reasons to be elsewhere. Every road that feeds this place runs fuller and safer for a season — and no drover will ever know why the miles were kind.',
    // THR-1968: the card's Reach is the Reach its step rolls (it was 'eye').
    reach: 'gold',
    crudType: 'update',
    scale: 'local',
    steps: [{
      reach: 'gold',
      duration: { min: 2, max: 3 },
      difficulty: 0.3,
      onSuccess: [
        { op: 'guide_caravan', nodeId: '$target' },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 5,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'order',
    targetCategories: ['location'],
    targetSubtypes: ['settlement', 'hamlet', 'town', 'city', 'capital'],
    motivations: ['mercy_ruthlessness', 'loyalty_ambition'],
    narrativeTemplates: {
      initiation: 'lays divine attention along the roads like a hand smoothing a wrinkled map',
      success: 'every wagon comes in on time and nothing was lost to the road — the carters toast their luck, which has a name they do not know',
      failure: 'the roads shrug off the blessing; the miles stay exactly as long and as hungry as they were',
    },
  },

  {
    id: 'loc.sour_mine',
    progression: { tier: 2, offer: 'gift', giftBy: 'milestone', generic: false },
    name: 'Sour the Mine',
    spellName: 'The Pinched Seam',
    rarityTier: 2,
    intrinsicTier: 'background',
    description: 'Reaches into the diggings beneath a settlement and closes the hand of the land. Veins pinch to rubble, timber stands rot at the heart, the clay runs thin — the wealth beneath simply stops answering. Mortals will blame the surveyors, then the miners, then each other. The divine name will not come up.',
    reach: 'shadow',
    crudType: 'update',
    scale: 'local',
    steps: [{
      reach: 'shadow',
      duration: { min: 2, max: 3 },
      difficulty: 0.3,
      onSuccess: [
        { op: 'sour_mine', nodeId: '$target' },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 5,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'entropy',
    targetCategories: ['location'],
    targetSubtypes: ['settlement', 'hamlet', 'town', 'city', 'capital'],
    motivations: ['mercy_ruthlessness', 'honesty_cunning'],
    narrativeTemplates: {
      initiation: 'presses a thought into the stone beneath the workings, and the stone forgets what it held',
      success: 'the foreman calls the vein played out — twenty years early, and nobody can say why the mountain went barren',
      failure: 'the seam resists; the picks keep striking pay and the wagons keep filling',
    },
  },

  {
    id: 'loc.open_markets',
    // THR-1935: a successful cast answers a hungry town's prayer.
    progression: { tier: 1, offer: 'gift', giftBy: 'milestone', generic: false, flags: ['answers_prayer'] },
    name: 'Open the Markets',
    spellName: 'Awning Unfurled',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Catalyses trade through a settlement\'s public square. Stalls multiply by the hour; merchants who never knew each other shake hands. The risk is that a thieves\' guild has been waiting for the square to wake up too.',
    reach: 'gold',
    crudType: 'update',
    scale: 'local',
    steps: [{
      reach: 'gold',
      duration: { min: 1, max: 2 },
      difficulty: 0.20,
      onSuccess: [
        { op: 'update_node', nodeId: '$target', changes: {
          prosperity: `+${LOC_OPEN_MARKETS_PROSPERITY_DELTA}`,
          unrest: `${LOC_OPEN_MARKETS_UNREST_DELTA}`,
        } },
        // THR-1969 — the card's thieves'-guild promise comes true: the stamp opens
        // the founded-guild boost (`thievesGuildOfferWant`).
        { op: 'mark_markets_opened', nodeId: '$target' },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 3,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'order',
    targetCategories: ['location'],
    targetSubtypes: ['settlement', 'hamlet', 'town', 'city', 'capital', 'tradehub'],
    motivations: ['loyalty_ambition', 'tradition_novelty'],
    narrativeTemplates: {
      initiation: 'reaches into the empty square and unfolds it like a market awning, inviting commerce in',
      success: 'by third bell, two new stalls; by dusk, six — and for now, no one is collecting taxes',
      failure: 'the square stays empty; the merchants called on this morning have not yet learned to listen',
    },
  },

  {
    id: 'loc.stoke_forges',
    // THR-2086: an energy place card — prosperity up like Open the Markets, but the
    // square heats instead of calming. +6 crosses ECON_SHOCK_DELTA, so the boom plants
    // scenes on the town's mortals.
    progression: { tier: 1, offer: 'market', generic: false },
    name: 'Stoke the Forges',
    spellName: 'The Banked Coal Wakes',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Breathes fire into a town\'s hearths and forges. Smiths work past dark, mills turn faster, and coin moves. The heat does not stay in the forge: tempers run short and the streets grow loud.',
    reach: 'gold',
    crudType: 'update',
    scale: 'local',
    steps: [{
      reach: 'gold',
      duration: { min: 2, max: 3 },
      difficulty: 0.25,
      onSuccess: [
        { op: 'update_node', nodeId: '$target', changes: {
          prosperity: `+${LOC_STOKE_FORGES_PROSPERITY_DELTA}`,
          unrest: `+${LOC_STOKE_FORGES_UNREST_DELTA}`,
        } },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    // THR-2090: 3 → 2, the price every Hunger sphere's cheap place card carries (THR-2089 Decision 1).
    essenceCost: 2,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'energy',
    targetCategories: ['location'],
    targetSubtypes: ['settlement', 'hamlet', 'town', 'city', 'capital', 'tradehub'],
    motivations: ['preservation_transformation', 'courage_prudence'],
    narrativeTemplates: {
      initiation: 'breathes on the banked coals of the town\'s forges',
      success: 'every hearth in the town flares at once, and the hammers start before dawn',
      failure: 'the coals glow and settle; the town sleeps as it always has',
    },
  },

  // ─── THR-2089: cheap place cards for force, matter and time ──────────
  // Each sphere a Hunger can name gets a tier-1 market card a god can cast on a town
  // for 2 essence, so its Mandate half can be raised by the god's own hand.

  {
    id: 'loc.steel_walls',
    // Same op as Fortify; Fortify is the strongholds card at 4, this the towns card at 2.
    progression: { tier: 1, offer: 'market', generic: false },
    name: 'Steel the Walls',
    spellName: 'Iron in the Mortar',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Puts strength into a town\'s walls and gates. Timbers that were rotting hold, and the watch stands straighter. The next army to come against it pays more for every yard.',
    reach: 'iron',
    crudType: 'update',
    scale: 'local',
    steps: [{
      reach: 'iron',
      duration: { min: 1, max: 2 },
      difficulty: 0.25,
      onSuccess: [
        { op: 'fortify_location', nodeId: '$target' },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 2,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'force',
    targetCategories: ['location'],
    // Not city / capital: they seed at FORTIFICATION_GRAND, which is the fortify cap,
    // so the cast would change nothing on an unbreached one.
    targetSubtypes: ['settlement', 'hamlet', 'town'],
    motivations: ['courage_prudence', 'loyalty_ambition'],
    narrativeTemplates: {
      initiation: 'lays a hand on the town\'s gate and leans',
      success: 'the walls stand a hand\'s breadth taller, though no mason touched them',
      failure: 'the gate creaks and settles; the walls stay as they were',
    },
  },

  {
    id: 'loc.lay_footings',
    progression: { tier: 1, offer: 'market', generic: false },
    name: 'Lay the Footings',
    spellName: 'The Cornerstone Set',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Sets stone for a town\'s next building before anyone has dug for it. Whatever the town was going to raise next, it raises sooner.',
    reach: 'stone',
    crudType: 'update',
    scale: 'local',
    steps: [{
      reach: 'stone',
      duration: { min: 1, max: 2 },
      difficulty: 0.20,
      onSuccess: [
        { op: 'update_node', nodeId: '$target', changes: {
          buildProgress: `+${LOC_LAY_FOOTINGS_BUILD_DELTA}`,
        } },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 2,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'matter',
    targetCategories: ['location'],
    targetSubtypes: ['settlement', 'hamlet', 'town', 'city', 'capital'],
    // Offered only while the town has a next building picked (`economyNextBuilding`, which the
    // settlement economy writes only while a slot is free): on a full town buildProgress is
    // never spent, so the cast would buy nothing and pile up (review gate).
    requiredNodeProperties: { economyNextBuilding: undefined },
    motivations: ['preservation_transformation', 'tradition_novelty'],
    narrativeTemplates: {
      initiation: 'presses the earth flat where the town means to build',
      success: 'the footings are dug and set by morning, square and level',
      failure: 'the ground shifts under the lines and the stakes fall',
    },
  },

  {
    id: 'loc.keep_stores',
    progression: { tier: 1, offer: 'market', generic: false },
    name: 'Keep the Stores',
    spellName: 'Grain That Never Spoils',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Holds back time in a town\'s granaries and cellars. What was stored keeps, and the town has a little more to eat when the lean days come.',
    reach: 'gold',
    crudType: 'update',
    scale: 'local',
    steps: [{
      reach: 'gold',
      duration: { min: 1, max: 2 },
      difficulty: 0.20,
      onSuccess: [
        { op: 'update_node', nodeId: '$target', changes: {
          foodStore: `+${LOC_KEEP_STORES_FOOD_DELTA}`,
        } },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 2,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'time',
    targetCategories: ['location'],
    targetSubtypes: ['settlement', 'hamlet', 'town', 'city', 'capital'],
    motivations: ['preservation_transformation', 'courage_prudence'],
    narrativeTemplates: {
      initiation: 'breathes cold into the town\'s granaries',
      success: 'the grain in the jars is as sound as the day it was cut',
      failure: 'the cellar air stays warm; the mould keeps its own time',
    },
  },

  // ─── THR-2090: cheap place cards for life, entropy and spirit ────────
  // Slice 2: the last Hunger spheres get a tier-1, 2-essence town card. Tend and Damp
  // pull the same rope (life ↔ entropy); Vigil calms where Stoke the Forges heats
  // (spirit ↔ energy).

  {
    id: 'loc.tend_sick',
    progression: { tier: 1, offer: 'market', generic: false },
    name: 'Tend the Sick',
    spellName: 'The Fever Breaks',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Walks unseen through a town\'s sickrooms. Fevers break, wounds close clean, and the coughing in the lower streets goes quiet. A healthy town has little to gain from it.',
    reach: 'heart',
    crudType: 'update',
    scale: 'local',
    steps: [{
      reach: 'heart',
      duration: { min: 1, max: 2 },
      difficulty: 0.20,
      onSuccess: [
        { op: 'update_node', nodeId: '$target', changes: {
          populationHealth: `+${LOC_TEND_SICK_HEALTH_DELTA}`,
        } },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 2,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'life',
    targetCategories: ['location'],
    targetSubtypes: ['settlement', 'hamlet', 'town', 'city', 'capital'],
    motivations: ['mercy_ruthlessness', 'preservation_transformation'],
    narrativeTemplates: {
      initiation: 'passes down the street where the sick are kept',
      success: 'by morning the fevers have broken, and the healers take the credit',
      failure: 'the fever holds; the sick turn in their beds as before',
    },
  },

  {
    id: 'loc.let_damp_in',
    progression: { tier: 1, offer: 'market', generic: false },
    name: 'Let the Damp In',
    spellName: 'Cough in the Walls',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Lets the damp into a town\'s walls and wells. Nothing falls at once. The children cough, the old take to their beds, and a town worn thin enough grows restless with its sickness.',
    reach: 'shadow',
    crudType: 'update',
    scale: 'local',
    steps: [{
      reach: 'shadow',
      duration: { min: 1, max: 2 },
      difficulty: 0.25,
      onSuccess: [
        { op: 'update_node', nodeId: '$target', changes: {
          populationHealth: `-${LOC_LET_DAMP_IN_HEALTH_DELTA}`,
        } },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 2,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'entropy',
    targetCategories: ['location'],
    targetSubtypes: ['settlement', 'hamlet', 'town', 'city', 'capital'],
    motivations: ['mercy_ruthlessness', 'preservation_transformation'],
    narrativeTemplates: {
      initiation: 'breathes along the town\'s wet stones',
      success: 'black mould blooms on the whitewash, and the first cough starts in the lower streets',
      failure: 'the walls dry in the wind; the damp does not take',
    },
  },

  {
    id: 'loc.keep_vigil',
    // Calms a town's unrest, so it answers a prayer like Open the Markets (THR-1935).
    progression: { tier: 1, offer: 'market', generic: false, flags: ['answers_prayer'] },
    name: 'Keep the Vigil',
    spellName: 'Lamps for the Dead',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Lights the lamps on a town\'s graves and lets the living mourn properly. Old grievances lose their edge, and the streets are quieter for a while.',
    reach: 'heart',
    crudType: 'update',
    scale: 'local',
    steps: [{
      reach: 'heart',
      duration: { min: 1, max: 2 },
      difficulty: 0.20,
      onSuccess: [
        { op: 'update_node', nodeId: '$target', changes: {
          unrest: `-${LOC_KEEP_VIGIL_UNREST_DELTA}`,
        } },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 2,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'spirit',
    targetCategories: ['location'],
    targetSubtypes: ['settlement', 'hamlet', 'town', 'city', 'capital'],
    motivations: ['tradition_novelty', 'mercy_ruthlessness'],
    narrativeTemplates: {
      initiation: 'kneels among the town\'s graves at dusk',
      success: 'a lamp burns on every grave by nightfall, and the streets are quiet',
      failure: 'the lamps gutter out; the dead stay unmourned',
    },
  },

  {
    id: 'loc.sanctify_square',
    progression: { tier: 2, offer: 'market', generic: false, flags: ['consecration'] },
    name: 'Sanctify the Square',
    spellName: 'Stones That Remember',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description: 'Consecrates a settlement\'s public ground to divine presence. The square ceases to be merely a place where people meet — it becomes a place where they remember to mean what they say. Faith-related encounters fire more often here; threads to mortals on this hex deepen.',
    reach: 'star',
    crudType: 'create',
    scale: 'local',
    steps: [{
      reach: 'star',
      duration: { min: 2, max: 3 },
      difficulty: 0.30,
      onSuccess: [
        { op: 'update_node', nodeId: '$target', changes: {
          magicalSaturation: `+${LOC_SANCTIFY_MAGSAT_DELTA}`,
          divinePresence: `+${LOC_SANCTIFY_DIVINE_PRESENCE_DELTA}`,
        } },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 5,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'spirit',
    targetCategories: ['location'],
    targetSubtypes: ['settlement', 'hamlet', 'town', 'city', 'capital', 'shrine'],
    motivations: ['tradition_novelty', 'loyalty_ambition'],
    narrativeTemplates: {
      initiation: 'steps to the centre of the square and breathes out; the breath does not return',
      success: 'the square is no longer just a place where people meet — it is a place where they remember to mean what they say',
      failure: 'children keep playing, carts keep rolling; whatever was pressed into the stones has not yet taken root',
    },
  },

  {
    // THR-1969 — the god's stake S3. Writes the god's `blessed` edge (kind
    // holding_yield) on a place a faction controls or a mortal owns: its tax or holding
    // income is ×BLESS_HOLDING_YIELD_MULT for a year. A recast extends, never stacks;
    // a place no one holds takes nothing.
    id: 'loc.bless_holding',
    progression: { tier: 2, offer: 'market', generic: false },
    name: 'Bless the Holding',
    spellName: 'The Full Measure',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description: 'Lays a year\'s blessing on a held place. Its fields and stalls give half again what they gave, and whoever holds it, a lord\'s house or a landholder, draws the difference. The blessing fades at the year\'s end.',
    reach: 'gold',
    crudType: 'update',
    scale: 'local',
    steps: [{
      reach: 'gold',
      duration: { min: 1, max: 2 },
      difficulty: 0.25,
      onSuccess: [
        { op: 'bless_holding', nodeId: '$target' },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 4,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'order',
    targetCategories: ['location', 'sublocation'],
    motivations: ['loyalty_ambition', 'tradition_novelty'],
    narrativeTemplates: {
      initiation: 'walks the bounds of a held place and lays a measure over it',
      success: 'the harvest weighs heavier, the stalls stay full, and the holder\'s ledger swells',
      failure: 'the bounds are walked, but the measure does not take; the year runs as it would have',
    },
  },

  // ─── Divine Economy — essence-source verbs (THR-611, Slice 2) ─────────────
  // The Build → Defend loop over essence sources. Consecrate types a place to
  // your primary sphere and binds it (income begins); Deepen raises it toward
  // flowering (~2x income); Ward clears rival contestation and restores it.
  // Real graph-op step effects (consecrate_source / sanctify_source /
  // defend_source) mutate the `essenceSource` bag — not no-op cards (cf. THR-605).
  // Surfacing is the `the_wellspring` Ascendant Beat (Slice 3); Find/Claim of
  // *uncontrolled* sources — with latent-source worldgen seeding — shipped in
  // Slice 4 (see `loc.find_source` / `loc.claim_source` below).

  {
    id: 'loc.consecrate_source',
    progression: { tier: 1, offer: 'gift', giftBy: 'milestone', generic: true },
    name: 'Consecrate a Source',
    spellName: 'First Devotion',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description: 'Makes a place yours and dedicates it to your foremost sphere. It feeds you essence, weak at first, and it becomes held ground: the stories of your mortals at it and beside it are easier. Claimed on the hex you stand on, it starts one tending on.',
    technicalEffect: 'Turns the location into a typed essence source feeding your primary sphere and binds it to you. It begins at the dormant tier (base income); Deepen the Source raises it toward flowering. The place is held ground for your mortals.',
    reach: 'star',
    crudType: 'create',
    scale: 'local',
    steps: [{
      reach: 'star',
      duration: { min: 2, max: 3 },
      difficulty: 0.30,
      onSuccess: [
        { op: 'consecrate_source', nodeId: '$target' },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 5,
    actorAffinities: ['ascendant'],
    targetCategories: ['location'],
    targetSubtypes: ['settlement', 'hamlet', 'town', 'city', 'capital', 'shrine'],
    motivations: ['tradition_novelty', 'loyalty_ambition'],
    narrativeTemplates: {
      initiation: 'kneels at the heart of the place and names it — not aloud, but the way a god names a thing to make it belong to them',
      success: 'the ground answers to you now; what happens here happens partly for your sake',
      failure: 'the place stays only itself; whatever was reached for did not take hold in the stone',
    },
  },

  {
    id: 'loc.sanctify_source',
    progression: { tier: 1, offer: 'gift', giftBy: 'milestone', generic: true },
    name: 'Deepen the Source',
    spellName: 'Tended Ground',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Pours devotion into a source you have already consecrated, drawing it toward its flowering. A tended source gives far more than an untended one.',
    technicalEffect: 'Raises a consecrated source\'s sanctity. Enough repetitions carry it from dormant to flowering, roughly doubling its income. Has no effect on an unconsecrated place.',
    reach: 'star',
    crudType: 'update',
    scale: 'local',
    steps: [{
      reach: 'star',
      duration: { min: 1, max: 2 },
      difficulty: 0.25,
      onSuccess: [
        { op: 'sanctify_source', nodeId: '$target' },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 3,
    actorAffinities: ['ascendant'],
    targetCategories: ['location'],
    targetSubtypes: ['settlement', 'hamlet', 'town', 'city', 'capital', 'shrine'],
    motivations: ['preservation_transformation', 'tradition_novelty'],
    narrativeTemplates: {
      initiation: 'returns to the source and gives it what such things hunger for — attention, and the patience to keep giving it',
      success: 'the place grows heavier with meaning; more of your power runs through it than did yesterday',
      failure: 'the devotion spills wide and finds no root; the source is no deeper than before',
    },
  },

  {
    id: 'loc.defend_source',
    progression: { tier: 1, offer: 'gift', giftBy: 'milestone', generic: true },
    name: 'Ward the Source',
    spellName: 'Held Against Them',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description: 'Drives off whatever has been bleeding a source of yours and shores up what was lost. A contested source leaks; a warded one holds.',
    technicalEffect: 'Clears any rival contestation or desecration on the source and restores a measure of its sanctity, returning it to an uncontested tier.',
    reach: 'star',
    crudType: 'update',
    scale: 'local',
    steps: [{
      reach: 'star',
      duration: { min: 1, max: 2 },
      difficulty: 0.30,
      onSuccess: [
        { op: 'defend_source', nodeId: '$target' },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 4,
    actorAffinities: ['ascendant'],
    targetCategories: ['location'],
    targetSubtypes: ['settlement', 'hamlet', 'town', 'city', 'capital', 'shrine'],
    motivations: ['loyalty_ambition', 'sacrifice_survival'],
    narrativeTemplates: {
      initiation: 'sets a hand over the wounded place and refuses, with a god\'s whole weight, to let it be taken',
      success: 'the draining stops; whatever had its teeth in the source lets go, and the place begins to mend',
      failure: 'the ward will not close; the source goes on bleeding into hands that are not yours',
    },
  },

  // ─── Divine Economy — Find → Claim (THR-611, Slice 4) ─────────────────────
  // The front half of the loop: latent sources are seeded uncontrolled + hidden
  // at worldgen (essenceSourceSeeding.ts). Find reveals the ones near a place you
  // can see; Claim binds a discovered one, and — because worldgen types it by its
  // own locale — it pours *its* sphere the moment you take it (distinct from
  // Consecrate, which dedicates a plain place to *your* sphere). Real graph-op
  // steps (find_source / claim_source); surfaced by `the_wellspring` beat.

  {
    id: 'loc.find_source',
    progression: { tier: 1, offer: 'gift', giftBy: 'milestone', generic: true },
    name: 'Search for Wellsprings',
    spellName: 'The Seeking Sight',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Casts your attention across a stretch of the world and marks where power lies latent in the land — the springs and hollows and old stones that could be made to feed you, if you claimed them.',
    technicalEffect: 'Reveals nearby latent essence sources (hidden until found). Once revealed, a source can be Claimed. Reveals nothing if there is no undiscovered source in range.',
    reach: 'eye',
    crudType: 'read',
    scale: 'regional',
    steps: [{
      reach: 'eye',
      duration: { min: 1, max: 1 },
      difficulty: 0.20,
      onSuccess: [
        { op: 'find_source', nodeId: '$target' },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 3,
    actorAffinities: ['ascendant'],
    targetCategories: ['location'],
    motivations: ['revelation_discretion', 'tradition_novelty'],
    narrativeTemplates: {
      initiation: 'lets a god\'s attention move over the land the way wind moves over water, feeling for where it runs deep',
      success: 'the land gives up its quiet places to you; you know now where power waits to be taken',
      failure: 'the sight finds only surface; whatever sleeps in this country keeps itself hidden a while longer',
    },
  },

  {
    id: 'loc.claim_source',
    progression: { tier: 1, offer: 'gift', giftBy: 'milestone', generic: true },
    name: 'Claim a Wellspring',
    spellName: 'Taken for a God',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description: 'Lays hold of a source you have found and makes it answer to you. Where a consecrated place is dedicated to your own sphere, a claimed wellspring keeps the character of its country — and pours that into you from the moment it is yours. It becomes held ground: the stories of your mortals there are easier.',
    technicalEffect: 'Binds a discovered latent source to you (a controls edge), so its typed income — the sphere of its own locale — begins to flow. Must be Found first. Deepen or Ward it thereafter like any source.',
    reach: 'star',
    crudType: 'update',
    scale: 'local',
    steps: [{
      reach: 'star',
      duration: { min: 1, max: 2 },
      difficulty: 0.30,
      onSuccess: [
        { op: 'claim_source', nodeId: '$target' },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 5,
    actorAffinities: ['ascendant'],
    targetCategories: ['location'],
    targetSubtypes: ['grove', 'cavern', 'hot_spring', 'monument', 'ancient_road'],
    motivations: ['loyalty_ambition', 'preservation_transformation'],
    narrativeTemplates: {
      initiation: 'sets a claim on the place the way a god sets a name — quietly, and past any arguing',
      success: 'the wellspring turns toward you; what it holds, it holds for your sake now',
      failure: 'the place will not be held; the wellspring slips your grasp and stays its own',
    },
  },

  {
    id: 'loc.awaken_spirit',
    progression: { tier: 3, offer: 'market', generic: false },
    name: 'Awaken the Spirit of the Place',
    spellName: 'The Old Name Spoken',
    rarityTier: 3,
    intrinsicTier: 'shaping',
    description: 'Stirs the spirit of the settlement itself into present awareness. The place remembers — its founders, its lost laws, its half-forgotten customs. Your presence settles hard into the streets, and the ground keeps the mark of it.',
    reach: 'heart',
    crudType: 'create',
    scale: 'regional',
    steps: [{
      reach: 'heart',
      duration: { min: 3, max: 5 },
      difficulty: 0.40,
      onSuccess: [
        { op: 'update_node', nodeId: '$target', changes: {
          divinePresence: `+${LOC_AWAKEN_SPIRIT_PRESENCE_DELTA}`,
        } },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 2,
    essenceCost: 12,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'spirit',
    targetCategories: ['location'],
    targetSubtypes: ['settlement', 'hamlet', 'town', 'city', 'capital', 'ruin'],
    motivations: ['tradition_novelty', 'preservation_transformation', 'sacrifice_survival'],
    narrativeTemplates: {
      initiation: 'traces the oldest stone in the foundation, finds the name carved beneath the moss, and speaks it aloud',
      success: 'the spirit of the place answers; it has always been here — now it is here in a shape that can be seen',
      failure: 'the name is spoken into a stone that does not yet know how to listen',
    },
  },

  {
    id: 'loc.sicken_wells',
    progression: { tier: 2, offer: 'market', generic: false },
    name: 'Sicken the Wells',
    spellName: 'Hungry Water',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description: 'Folds a divine affliction into a settlement\'s water supply. Children stop drinking by the third morning; healers will call it the well-fever and not yet think to ask who taught the well to be hungry. Reversible by natural decay and counter-blessing.',
    reach: 'veil',
    crudType: 'update',
    scale: 'local',
    steps: [{
      reach: 'veil',
      duration: { min: 2, max: 3 },
      difficulty: 0.35,
      onSuccess: [
        { op: 'update_node', nodeId: '$target', changes: {
          populationHealth: `${LOC_SICKEN_WELLS_HEALTH_DELTA}`,
          unrest: `+${LOC_SICKEN_WELLS_UNREST_DELTA}`,
          magicalSaturation: `${LOC_SICKEN_WELLS_MAGSAT_DELTA}`,
        } },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 6,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'entropy',
    targetCategories: ['location'],
    targetSubtypes: ['settlement', 'hamlet', 'town', 'city', 'capital'],
    motivations: ['mercy_ruthlessness', 'preservation_transformation'],
    narrativeTemplates: {
      initiation: 'folds something soft into the water — a name, a refusal, a fragment of grief; the well drinks it',
      success: 'by the third morning, children will not drink; by the fifth, neither will mothers — the healers call it the well-fever',
      failure: 'the water remains water; the affliction folded into it has slid away unswallowed',
    },
  },

  {
    id: 'loc.curse_roads',
    progression: { tier: 2, offer: 'market', generic: false },
    name: 'Curse the Roads',
    spellName: 'Line in the Dust',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description: 'Hexes the trade and travel arteries connecting a settlement to the wider region. The roads still exist — they are simply no longer to be trusted. Caravans turn back; merchants stay home; the settlement begins to starve on its own pride.',
    reach: 'shadow',
    crudType: 'update',
    scale: 'regional',
    steps: [{
      reach: 'shadow',
      duration: { min: 2, max: 3 },
      difficulty: 0.35,
      onSuccess: [
        { op: 'update_node', nodeId: '$target', changes: {
          unrest: `+${LOC_CURSE_ROADS_UNREST_DELTA}`,
        } },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 5,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'chaos',
    targetCategories: ['location'],
    targetSubtypes: ['settlement', 'hamlet', 'town', 'city', 'capital', 'tradehub'],
    motivations: ['mercy_ruthlessness', 'preservation_transformation'],
    narrativeTemplates: {
      initiation: 'steps into the dust at the town gate and draws a line — the line is not visible; the line is the road forgetting where it goes',
      success: 'by the third week, three caravans have turned back; by the fourth, no one will travel after dark — the roads still exist; they are simply no longer to be trusted',
      failure: 'the dust settles, the road remembers itself; the next traveller arrives on schedule',
    },
  },
];

// Sentinel for engine post-effects to identify time-bounded location-action templates (THR-401).
// Keep this list in sync with applyLocationActionPostEffects.
export const LOCATION_ACTION_POST_EFFECT_TEMPLATE_IDS = new Set<string>([
  'loc.bless_harvest',
  'loc.awaken_spirit',
  'loc.sicken_wells',
  'loc.curse_roads',
]);

// ─── Attachment Action Templates ───────────────────────────────────
//
// Divine actions targeting artifact nodes (items, relics, etc.).
// targetCategories: both artifact tiers — the verbs write `properties.effects`,
// which the effect walker reads off either tier (THR-843).

const ATTACHMENT_ACTION_TEMPLATES: UnifiedActionTemplate[] = [
  // ─── THR-508: Imbue — early expression card (unlockable-generic) ─────────────
  // A generic divine verb unlocked early via Ascendant Beats. The verb is
  // universal; the power it produces is flavored by the ascendant's PRIMARY
  // SPHERE (two-domain lock, THR-503). On success an `imbue_item` GraphOp is
  // intercepted in unifiedActionResolution.ts and dispatched to applyImbueItem,
  // which appends a sphere-flavored passive effect to the artifact's `effects`.
  // That effect is read by collectAttachmentEffects for whichever agent holds
  // the artifact — so the imbued power genuinely applies, no new consumer.
  {
    id: 'action.imbue',
    progression: { tier: 1, offer: 'gift', giftBy: 'spine', generic: true },
    name: 'Imbue',
    spellName: 'Breath of the Sphere',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description:
      'You press a fragment of your own nature into the object until it holds. ' +
      'The item wakes with a power of your foremost sphere. Wherever it is carried you see the land around it, ' +
      'and your cards land there as if you stood beside it. You keep this through the last two items you imbued.',
    reach: 'star',
    trayTier: 'core',
    crudType: 'update',
    scale: 'local',
    steps: [{
      reach: 'star',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [{
        op: 'imbue_item',
        nodeId: '$target',
      }],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: IMBUE_ESSENCE_COST,
    actorAffinities: ['ascendant'],
    targetCategories: ['artifact', 'artifact_legendary'],
    motivations: ['loyalty_ambition', 'tradition_novelty'],
    narrativeTemplates: {
      initiation: 'presses a sliver of divine nature into this artifact',
      success: 'the artifact wakes — a power shaped by your sphere now lives in it',
      failure: 'the breath dissipates; the object will not take the imprint',
    },
  },
  // ─── THR-511: Consecrate — early expression card (unlockable-generic) ─────────
  // A generic divine verb (one per graph type: this one for locations). Converts
  // a temple/shrine into a faith-spreading site via a SUSTAINED ControlEffect: a
  // location-targeted control whose `perTickThreadAuras` advance every co-located
  // thread toward tier promotion (THR-509 `co_located_thread_aura`). The
  // establishment bridge (`spawnControlEffect`, THR-511) resolves the location's
  // hex coords and sets `targetNodeId` so the aura targets the right node; the
  // consumer side (`phaseControlEffects` → `applyCoLocatedThreadAura`) already
  // ships. The high-upfront relic variant that waives upkeep is `action.consecrate-relic`
  // (THR-518), immediately below.
  {
    id: 'action.consecrate',
    progression: { tier: 2, offer: 'market', generic: false, flags: ['consecration'] },
    name: 'Consecrate',
    spellName: 'Hallowing of the Ground',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description:
      'You sink your presence into the stones of a holy place until the ground itself ' +
      'remembers you. Those who keep faith here are drawn steadily closer to your design — ' +
      'so long as you sustain the devotion that holds the site.',
    reach: 'star',
    trayTier: 'core',
    crudType: 'update',
    scale: 'local',
    steps: [{
      reach: 'star',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: CONSECRATE_ESTABLISH_COST,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'spirit',
    targetCategories: ['location'],
    targetSubtypes: ['temple', 'shrine'],
    motivations: ['tradition_novelty', 'loyalty_ambition'],
    durationMode: 'sustained',
    controlSpec: {
      perTickCost: { spirit: CONSECRATE_PERTICK },
      // Faith-spread: each tick, advance every co-located thread's tier-promotion
      // clock. Reuses the THR-509 co_located_thread_aura primitive end-to-end.
      perTickThreadAuras: [{ magnitude: CONSECRATE_DEVOTION_PER_TICK }],
      narrativeTemplates: {
        established: 'the site is hallowed — your devotion takes root in the stone',
        active: 'the consecration holds — the faithful who gather here are drawn closer to your design',
        lapsed: 'the hallowing fades; the ground forgets the shape of your presence',
      },
    },
    narrativeTemplates: {
      initiation: 'consecrates this holy place, sinking divine presence into its foundations',
      success: 'the ground is hallowed — a font of devotion now spreads your design to the faithful',
      failure: 'the consecration will not hold; the site resists your presence',
    },
  },
  // ─── THR-518: Consecrate (relic variant) — early expression card (unlockable-generic) ─
  // The §4.4 alternative to the sustained-upkeep `action.consecrate`: pay a high
  // ONE-TIME cost to mint a permanent relic that sustains the consecration with
  // ZERO ongoing upkeep. Mechanically identical (same faith-spread aura) except
  // `perTickCost` is empty and the controlSpec carries `mintUpkeepRelic`. At
  // establishment, `spawnControlEffect` (THR-518) mints the relic artifact and
  // sets the spawned effect's `upkeepArtifactId` to the new node's id; while the
  // relic exists `getUpkeepStatus` → 'waived', and destroying it lapses the
  // effect (`upkeep_relic_destroyed`) — the rival contestation vector.
  {
    id: 'action.consecrate-relic',
    progression: { tier: 3, offer: 'market', generic: false, flags: ['consecration'] },
    name: 'Enshrine Relic',
    spellName: 'Reliquary of Hallowing',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description:
      'Rather than feed the consecration with a steady stream of devotion, you bind ' +
      'your presence into an enduring relic and enshrine it here. The ground stays ' +
      'hallowed for as long as the relic endures — at no further cost to you — but ' +
      'should it ever be destroyed, the hallowing dies with it.',
    reach: 'star',
    trayTier: 'core',
    crudType: 'update',
    scale: 'local',
    steps: [{
      reach: 'star',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: CONSECRATE_RELIC_UPFRONT,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'spirit',
    targetCategories: ['location'],
    targetSubtypes: ['temple', 'shrine'],
    motivations: ['tradition_novelty', 'loyalty_ambition'],
    durationMode: 'sustained',
    controlSpec: {
      // No per-tick essence drain — the relic waives upkeep entirely. The
      // faith-spread aura is unchanged from the sustained-upkeep variant.
      perTickCost: {},
      perTickThreadAuras: [{ magnitude: CONSECRATE_DEVOTION_PER_TICK }],
      // THR-518: mint a permanent relic at establishment and bind it as this
      // effect's dynamic upkeep substitute (spawnControlEffect handles the mint).
      mintUpkeepRelic: { relicName: 'Hallowed Reliquary', tags: ['consecration_relic'] },
      narrativeTemplates: {
        established: 'the relic is enshrined — its presence holds the hallowing without your steady hand',
        active: 'the consecration holds — the relic sustains the faithful drawn to your design',
        lapsed: 'the relic is undone; the hallowing dies with it and the ground forgets your presence',
      },
    },
    narrativeTemplates: {
      initiation: 'enshrines an enduring relic, binding the consecration into the holy place itself',
      success: 'the relic is set — the ground stays hallowed at no further cost while it endures',
      failure: 'the relic will not hold your presence; the enshrinement fails',
    },
  },
  // ─── THR-512: Bestow Power — early expression card (unlockable-generic) ───────
  // A generic divine verb (one per graph type: this one for agents). On success a
  // `bestow_power` GraphOp is intercepted in unifiedActionResolution.ts and
  // dispatched to applyBestowPower, which — gated on the thread's awareness (≥
  // faith) — mints a "divine gift" artifact the agent possesses, carrying a
  // passive reach bonus in the ascendant's PRIMARY DOMAIN (two-domain lock,
  // THR-503) plus a per-tick quintessence regen. Both effects are read by the
  // existing effect walkers (effectResolver / effectTick) for the holder — so the
  // gift genuinely applies, no new consumer subsystem.
  {
    id: 'action.bestow',
    progression: { tier: 2, offer: 'gift', giftBy: 'rung', generic: true },
    name: 'Bestow Power',
    spellName: 'Gift of the Divine',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description:
      'You reach into a soul that already knows your touch and leave a portion of your ' +
      'strength behind. The mortal wakes changed — quicker in your chosen art, and quietly ' +
      'replenished by a wellspring that is, in truth, a sliver of you. ' +
      // THR-1748: a bestowed mortal carries the god's ground one tier stronger.
      'They will tend your ground where they stand.',
    reach: 'star',
    trayTier: 'core',
    crudType: 'update',
    scale: 'personal',
    steps: [{
      reach: 'star',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [{
        op: 'bestow_power',
        nodeId: '$target',
      }],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: BESTOW_COST,
    actorAffinities: ['ascendant'],
    // A mortal: no target context carries the node type 'agent' (THR-1734).
    targetCategories: ['actor'],
    targetSubtypes: ['individual'],
    motivations: ['loyalty_ambition', 'tradition_novelty'],
    narrativeTemplates: {
      initiation: 'reaches into a faithful soul to leave a portion of divine strength behind',
      success: 'the gift takes — the mortal carries your power now, quicker in your art and quietly replenished',
      failure: 'the gift will not settle; this soul does not yet hold your connection deeply enough',
    },
  },
  // ─── THR-1672: Teach a Spell — acquisition channel 1, the divine grant ─────────
  // Built beside Bestow Power and following it (same reach, gate and resolution
  // site). On success a `teach_spell` GraphOp is intercepted in
  // unifiedActionResolution.ts and dispatched to applyTeachSpell, which picks a spell
  // from the god's own spheres (never elder magic) and writes it through the one grant
  // seam. Teaching a transgression costs the god doom and detection. A Spell, not a
  // Bestowal: Bestow Power is unchanged (Lane decision 3).
  {
    id: 'action.teach_spell',
    progression: { tier: 2, offer: 'market', generic: true },
    name: 'Teach a Spell',
    spellName: 'A Working Given',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description:
      'Put a working of your own into their hands. Dark magic taught is dark magic answered for.',
    reach: 'star',
    trayTier: 'core',
    crudType: 'update',
    scale: 'personal',
    steps: [{
      reach: 'star',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [{
        op: 'teach_spell',
        nodeId: '$target',
      }],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: TEACH_SPELL_ESSENCE_COST,
    actorAffinities: ['ascendant'],
    // `actor` + `individual`: no target context carries the node type `agent` (THR-1734).
    targetCategories: ['actor'],
    targetSubtypes: ['individual'],
    motivations: ['tradition_novelty', 'loyalty_ambition'],
    narrativeTemplates: {
      initiation: 'leans close to a faithful soul and leaves a working behind',
      success: 'the working takes — they know it now, and will not remember learning it',
      failure: 'the working will not settle; this soul does not yet hold your connection deeply enough',
    },
  },
  // ─── THR-513: Anoint — early expression card (unlockable-generic) ─────────────
  // A generic divine verb (one per graph type: this one for factions). On
  // success an `anoint_faction` GraphOp is intercepted in unifiedActionResolution.ts
  // and dispatched to applyAnointFaction, which reads the ascendant's PRIMARY
  // DOMAIN (two-domain lock, THR-503) and stamps a `chosen` status carrying a
  // domain-keyed power (THR-509 CHOSEN_POWER_TABLE). The per-tick consumer
  // phaseChosenFactionPowers (chosenFactionPowers.ts) reads that status and
  // grants the faction's members a power-keyed reputation gain — so the chosen
  // faction genuinely strengthens, no longer dead content.
  {
    id: 'action.anoint',
    progression: { tier: 3, offer: 'gift', giftBy: 'rung', generic: true },
    name: 'Anoint',
    spellName: 'Mark of the Chosen',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description:
      'You set your mark upon a whole order at once — not a soul but a banner, a charter, a creed. ' +
      'The faction becomes yours in the eyes of the world, and the favour you pour out lifts every ' +
      'hand that serves under it, steadily, for as long as your regard endures. ' +
      // THR-1748: an anointed faction's towns on the god's ground tend it.
      'Their towns on your ground will hold for you.',
    reach: 'star',
    trayTier: 'core',
    crudType: 'update',
    scale: 'regional',
    steps: [{
      reach: 'star',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [{
        op: 'anoint_faction',
        nodeId: '$target',
      }],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: ANOINT_COST,
    actorAffinities: ['ascendant'],
    motivations: ['loyalty_ambition', 'tradition_novelty'],
    targetCategories: ['faction'] as unknown as readonly import('../types/targetContext').TargetCategory[],
    narrativeTemplates: {
      initiation: 'sets a divine mark upon a whole faction, naming it chosen',
      success: 'the mark settles — the faction is chosen now, and your favour lifts all who serve it',
      failure: 'the mark will not hold; the faction does not yet stand close enough to you',
    },
  },
  {
    id: 'artifact.enchant',
    progression: { tier: 1, offer: 'market', generic: false, pricedIn: 'order' },
    name: 'Enchant',
    spellName: 'Rune Inscription',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Traces runes of power upon an artifact\'s surface, binding divine intent into the object\'s physical form. The enchanted artifact becomes a vessel for ongoing magical effect that persists in the hands of whoever wields it. Poorly formed runes can destabilize the binding and render the artifact inert.',
    reach: 'veil',
    trayTier: 'core',
    crudType: 'update',
    scale: 'local',
    // THR-996 authored these as the tier-advancement constants rather than literals
    // (NFP #1); THR-1073 made the *whole ramp* reachable. The tier-1 entries stay
    // here as the declared baseline — what an untiered or Mundane artifact costs,
    // and what any surface reading the template statically (the generated action
    // catalog, the Codex) shows. `essenceCostContext` / `difficultyContext` opt
    // this template into target-derived pricing, so a cast against a Storied or
    // Mythic artifact resolves TIER_ADVANCEMENT_ESSENCE_COST[2..3] and
    // TIER_ADVANCEMENT_DIFFICULTY[2..3] instead. See engine/targetTierScaling.ts.
    steps: [{
      reach: 'veil',
      duration: TIER_ADVANCEMENT_DURATION[1],
      difficulty: TIER_ADVANCEMENT_DIFFICULTY[1],
      difficultyContext: 'target_tier_scaled',
      onSuccess: [
        { op: 'advance_artifact_tier', nodeId: '$target' },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: TIER_ADVANCEMENT_ESSENCE_COST[1],
    essenceCostContext: 'target_tier_scaled',
    actorAffinities: ['ascendant'],
    // THR-843 precedent (attune/imbue/nullify/curse): both artifact tiers, so the
    // offered target set stays consistent across the artifact verbs.
    targetCategories: ['artifact', 'artifact_legendary'],
    motivations: ['loyalty_ambition', 'tradition_novelty'],
    narrativeTemplates: {
      initiation: 'traces runes of power upon this artifact',
      success: 'the enchantment sets — power flows through the object',
      failure: 'the runes fade before they can bind',
    },
  },
  {
    // THR-996: Empower is Enchant's martial counterpart — the same tier advance
    // (both ids are named by TIER_ADVANCEMENT_TEMPLATE_IDS), reached through Iron
    // rather than Veil, so a war-god can grow a blade without borrowing rune-craft.
    // Christian's verdict 2026-08-06: "Turn the enchantment system on."
    id: 'artifact.empower',
    progression: { tier: 1, offer: 'market', generic: false, pricedIn: 'force' },
    name: 'Empower',
    spellName: 'Forge Rite',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Drives divine strength into an artifact\'s material grain — the temper of the steel, the heft of the haft, the set of the stone. The empowered artifact carries that weight for whoever bears it afterward. Force driven in too hard can split the very thing it was meant to strengthen.',
    reach: 'iron',
    trayTier: 'core',
    crudType: 'update',
    scale: 'local',
    // Tier-scaled on the same terms as Enchant (THR-1073) — the two verbs share
    // TIER_ADVANCEMENT_TEMPLATE_IDS and must share the ramp, or the martial route
    // to Legendary would be the cheap one.
    steps: [{
      reach: 'iron',
      duration: TIER_ADVANCEMENT_DURATION[1],
      difficulty: TIER_ADVANCEMENT_DIFFICULTY[1],
      difficultyContext: 'target_tier_scaled',
      onSuccess: [
        { op: 'advance_artifact_tier', nodeId: '$target' },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: TIER_ADVANCEMENT_ESSENCE_COST[1],
    essenceCostContext: 'target_tier_scaled',
    actorAffinities: ['ascendant'],
    targetCategories: ['artifact', 'artifact_legendary'],
    motivations: ['loyalty_ambition', 'tradition_novelty'],
    narrativeTemplates: {
      initiation: 'drives divine strength into this artifact\'s grain',
      success: 'the temper holds — the object answers heavier in the hand',
      failure: 'the grain refuses the force and settles back unchanged',
    },
  },
  {
    id: 'artifact.attune',
    progression: { tier: 2, offer: 'market', generic: true },
    name: 'Attune',
    spellName: 'Sphere Resonance',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Harmonizes an artifact\'s magical signature with a specific divine sphere, aligning its latent power to a chosen domain. The attuned artifact responds more readily to sphere-aligned practitioners and enhances relevant capabilities. Misalignment causes the artifact to resist use by those of opposing spheres.',
    technicalEffect: 'Appends the ascendant\'s primary-sphere positive passive (the canonical SPHERE_EFFECT_TABLE effect — RNG-free) to the artifact\'s effects[] and stamps attunedSphere. Persistent; consumed by the effect walker, so whoever holds the artifact gains the sphere-aligned reach bonus.',
    reach: 'heart',
    crudType: 'update',
    scale: 'local',
    steps: [{
      reach: 'heart',
      duration: { min: 1, max: 2 },
      difficulty: 0.20,
      onSuccess: [
        { op: 'attune_artifact', nodeId: '$target' },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 2,
    actorAffinities: ['ascendant'],
    // THR-843: both artifact tiers, matching imbue / nullify / curse. Attune was
    // the one card of the four still declaring the narrow set, which made the
    // trio's offered targets inconsistent for no authored reason.
    targetCategories: ['artifact', 'artifact_legendary'],
    motivations: ['loyalty_ambition', 'tradition_novelty'],
    narrativeTemplates: {
      initiation: 'harmonizes this artifact with the divine sphere',
      success: 'the artifact resonates with new alignment',
      failure: 'the attunement fails; the artifact resists',
    },
  },
  {
    id: 'artifact.nullify',
    progression: { tier: 1, offer: 'market', generic: false },
    name: 'Nullify',
    spellName: 'Void Unraveling',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Systematically unravels every enchantment bound to an artifact, stripping away its magical properties and reducing it to an inert physical object. The nullified item retains its material form but no longer carries any special properties. Resisting enchantments may require greater effort to fully extinguish.',
    technicalEffect: 'Clears the artifact\'s effects[] array (every imbued/attuned/cursed power) and resets the attunedSphere / cursed / curseConcealed flags to inert. The inverse of imbue/attune/curse; the bearer loses all applied bonuses and curses via the effect walker. Fail-soft on an already-inert artifact.',
    reach: 'veil',
    crudType: 'delete',
    scale: 'local',
    steps: [{
      reach: 'veil',
      duration: { min: 1, max: 2 },
      difficulty: 0.25,
      onSuccess: [
        { op: 'nullify_artifact', nodeId: '$target' },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 3,
    actorAffinities: ['ascendant'],
    // Entropy — "decay, dissolution, transformation". Nullifying an artifact's power
    // is dissolution; `void` was reaching for an unmaking the twelve already cover
    // (THR-1114 — was `void`, which is nothing in the current cosmology).
    sphereAffinity: 'entropy',
    targetCategories: ['artifact', 'artifact_legendary'],
    motivations: ['tradition_novelty', 'courage_prudence'],
    narrativeTemplates: {
      initiation: 'unravels the enchantments bound to this artifact',
      success: 'the magic drains away; the artifact is mundane once more',
      failure: 'the enchantments hold against the nullification',
    },
  },
  {
    id: 'artifact.curse',
    progression: { tier: 2, offer: 'market', generic: false },
    name: 'Curse',
    spellName: 'Malediction Bound',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description: 'Binds a curse of ill fortune and misfortune into the physical form of an artifact, ensuring the curse travels with whoever possesses it. The affliction activates on contact and spreads its effects to the bearer without their knowledge. Dispelling a well-crafted curse binding requires significant magical effort.',
    technicalEffect: 'Appends a concealed per-tick quintessence drain (CURSE_QUINTESSENCE_DRAIN, the inverse of the bestow regen boon) to the artifact\'s effects[] and sets cursed / curseConcealed. Consumed each tick by the effect walker for whoever holds it; the bearer is not told. Clamped at 0 quintessence, never negative.',
    reach: 'shadow',
    crudType: 'update',
    scale: 'local',
    steps: [{
      reach: 'shadow',
      duration: { min: 1, max: 3 },
      difficulty: 0.35,
      onSuccess: [
        { op: 'curse_artifact', nodeId: '$target' },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 3,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'chaos',
    targetCategories: ['artifact', 'artifact_legendary'],
    motivations: ['mercy_ruthlessness', 'preservation_transformation'],
    narrativeTemplates: {
      initiation: 'binds a curse of misfortune to this object',
      success: 'the curse takes hold — ill fate clings to whoever carries it',
      failure: 'the curse fails to bind; the object remains unchanged',
    },
    aftermathConfig: ARTIFACT_CURSE_AFTERMATH,
  },
];

// ─── Company Action Templates (THR-74) ────────────────────────────
//
// Player soft-power verbs targeting a company (party) node. A company is an
// `actor` node with `actorType: 'group'` — so `targetContextBuilders` surfaces it
// with `subtype: 'group'`. Armies share `actorType: 'group'`, so the graph-op
// executor (`isCompanyNode`) is the real gate; `targetSubtypes: ['group']` narrows
// the drawer to group actors and the op fails soft on an army. Company nodes carry
// no `located_at` edge, so they only become drawer-selectable once the HexMapV2
// cluster (PR 3) makes them clickable — until then these are reachable-and-wired
// (beat-granted, effect fires when invoked) but not yet cast-in-browser.
const COMPANY_ACTION_TEMPLATES: UnifiedActionTemplate[] = [
  {
    id: 'company.bless',
    progression: { tier: 2, offer: 'gift', giftBy: 'milestone', generic: false },
    name: 'Bless this Company',
    spellName: 'Blessing of the Bound Road',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description: 'Lays a quiet grace over a company of travelling mortals, drawing their frayed loyalties back toward one another. For a while the small resentments that pull a band apart lose their teeth — a hard road that would have scattered them is one they walk together instead.',
    technicalEffect: 'Applies an immediate +BLESS_COMPANY_COHESION_DELTA cohesion boost to the target company and opens a dispute-suppression window (blessedUntilTick = tick + BLESS_COMPANY_DURATION_TICKS). While the window is open, isGroupBlessed suppresses negative dissent (groupCohesion), fray-driven dissolution (groupDissolution), and movement dissent (groupMovement). Fires the bless_company graph-op; fail-soft on a non-company target (armies share actorType:group).',
    reach: 'heart',
    crudType: 'update',
    scale: 'local',
    steps: [{
      reach: 'heart',
      duration: { min: 1, max: 2 },
      difficulty: 0.3,
      onSuccess: [
        { op: 'bless_company', nodeId: '$target' },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 4,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'spirit',
    targetCategories: ['actor'],
    targetSubtypes: ['group'],
    motivations: ['loyalty_ambition', 'preservation_transformation'],
    narrativeTemplates: {
      initiation: 'lays a blessing of fellowship over this company',
      success: 'the company draws close; old grievances quiet, and the road ahead is one they will walk together',
      failure: 'the blessing does not take; the company\'s frayed bonds hold their own course',
    },
  },
  {
    // THR-74 — the formation-nudge verb. Targets a threaded mortal (the anchor); the
    // `draw_together` graph-op then stamps a convergence pull on the anchor and every
    // scattered threaded, ungrouped mortal within DRAW_TOGETHER_RADIUS_HEXES. Each pulled
    // mortal's *own* encounter choices bend toward the anchor's hex (encounterScoring's
    // computeConvergenceBonus) — a tilt, never a command — and when enough colocate the
    // formation scan binds them, recording the company's cause as `draw_together`.
    // Individual agents are already drawer-selectable today (unlike company nodes), so this
    // verb is castable in-browser now; PR 3 still owns the map/cluster verification.
    id: 'company.draw_together',
    progression: { tier: 2, offer: 'gift', giftBy: 'milestone', generic: false },
    name: 'Draw Together',
    spellName: 'The Gathering Thread',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description: 'Reaches through the bond you hold with one wandering soul and lets every kindred spirit nearby feel the tug of it. Scattered travellers you have touched begin, without quite knowing why, to bend their roads toward one another — and where enough of them meet, a company is born.',
    technicalEffect: 'Fires the draw_together graph-op on the target (a threaded mortal, the convergence anchor). Stamps convergePullHex/convergePullUntilTick (= tick + DRAW_TOGETHER_DURATION_TICKS) on the anchor and every living, ungrouped, threaded mortal within DRAW_TOGETHER_RADIUS_HEXES. While the window holds, encounterScoring.computeConvergenceBonus boosts each mortal\'s candidate encounters by up to DRAW_TOGETHER_PULL_WEIGHT in inverse proportion to hex distance from the anchor, so they gravitate together; a company that then forms among them is attributed cause: draw_together. Fail-soft on a missing/non-mortal/unthreaded anchor; fires (no refund) even if no companions are in range.',
    reach: 'heart',
    crudType: 'update',
    scale: 'local',
    steps: [{
      reach: 'heart',
      duration: { min: 1, max: 2 },
      difficulty: 0.3,
      onSuccess: [
        { op: 'draw_together', nodeId: '$target' },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 4,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'spirit',
    targetCategories: ['actor'],
    targetSubtypes: ['individual'],
    motivations: ['loyalty_ambition', 'preservation_transformation'],
    narrativeTemplates: {
      initiation: 'pulls at the threads binding these wanderers, drawing their paths toward one another',
      success: 'the scattered souls turn, each toward the others, and the road begins to gather them into one company',
      failure: 'the pull finds no purchase; the wanderers keep their own separate roads',
    },
  },
  {
    // THR-732 — the memory verb. The only card in the game cast on something that has
    // already ended: `requiredNodeProperties: { groupStatus: 'disbanded' }` means the
    // drawer offers it on history surfaces and nowhere else, and Sunder's mirrored
    // gate below means the two are never offered on the same company at the same time.
    id: 'company.reunite',
    progression: { tier: 2, offer: 'gift', giftBy: 'milestone', generic: false },
    name: 'Reunite',
    spellName: 'The Unfinished Road',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description: 'Reaches back to a fellowship the world has already finished with, and reminds each of the survivors — in a dream, a turn of a familiar street, a face half-glimpsed in a crowd — that it was not supposed to end that way. Whether they answer is theirs to decide.',
    technicalEffect: 'Fires the reunite_company graph-op on a disbanded company. Opens reuniteUntilTick (= tick + REUNITE_DURATION_TICKS) on the dead company node and stamps Draw Together\'s own convergence pull (convergePullHexCol/_HexRow/_UntilTick) on every living, ungrouped former member, anchored on the old leader\'s hex where they still live. While the window holds, encounterScoring.computeConvergenceBonus bends those mortals\' encounter choices homeward and groupFormation adds REUNITE_COMPAT_BONUS to any pair who rode together, so the formation scan can bind them; the re-formed company is attributed cause: reunite and takes a variant of the old name. Requires GROUP_MIN_MEMBERS gatherable former members; fail-soft on a missing/non-company/still-active target. Unanswered windows close as a chronicle beat.',
    reach: 'heart',
    crudType: 'update',
    scale: 'local',
    steps: [{
      reach: 'heart',
      duration: { min: 1, max: 2 },
      difficulty: 0.3,
      onSuccess: [
        { op: 'reunite_company', nodeId: '$target' },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 4,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'spirit',
    targetCategories: ['actor'],
    targetSubtypes: ['group'],
    requiredNodeProperties: { groupStatus: 'disbanded' },
    motivations: ['loyalty_ambition', 'preservation_transformation'],
    narrativeTemplates: {
      initiation: 'calls after a company the world has already finished with',
      success: 'the scattered survivors each feel it — a name they had stopped saying, and a road that was never walked to its end',
      failure: 'the call goes out and finds no one; whatever that company was, it stays finished',
    },
  },
  {
    // THR-732 — the breaking verb, and Bless's exact mirror: same target class, same
    // window shape, every read amplifying where Bless suppresses. The two windows may
    // be open at once and neither cancels the other (plan: "no Bless/Sunder
    // cancellation logic — the tug-of-war is the story").
    id: 'company.sunder',
    progression: { tier: 2, offer: 'gift', giftBy: 'milestone', generic: false },
    name: 'Sunder',
    spellName: 'The Widening Silence',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description: 'Works a patient wedge into the small spaces between companions — the joke that lands wrong, the watch that runs long, the share that looks uneven in a certain light. Nothing is said that could not be taken back. Very little of it is.',
    technicalEffect: 'Applies an immediate SUNDER_COHESION_DELTA cohesion hit to the target company and opens an amplification window (sunderedUntilTick = tick + SUNDER_DURATION_TICKS). While the window is open, isGroupSundered multiplies each dissent\'s cohesion hit by SUNDER_DISSENT_MULT (groupCohesion), multiplies leave probability by SUNDER_LEAVE_MULT for a fraying company (groupDissolution), and makes the fray drama pool treat the company as frayed regardless of its true band (phaseGroups). Fires the sunder_company graph-op; fail-soft on a non-company or already-disbanded target. Does not cancel, and is not cancelled by, an open Bless window.',
    reach: 'shadow',
    crudType: 'update',
    scale: 'local',
    steps: [{
      reach: 'shadow',
      duration: { min: 1, max: 2 },
      difficulty: 0.3,
      onSuccess: [
        { op: 'sunder_company', nodeId: '$target' },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 4,
    actorAffinities: ['ascendant'],
    // `entropy` is the Creation sphere `reach: 'shadow'` maps to (REACH_TO_SPHERE) —
    // the unmaking of what held. Sunder is the only company verb not aligned to
    // spirit, which is the point: the other three work on bonds, this one works on
    // their decay.
    sphereAffinity: 'entropy',
    targetCategories: ['actor'],
    targetSubtypes: ['group'],
    requiredNodeProperties: { groupStatus: 'active' },
    motivations: ['loyalty_ambition', 'mercy_ruthlessness'],
    narrativeTemplates: {
      initiation: 'works a quiet wedge into the seams of this company',
      success: 'the small resentments find their teeth; what held them together holds a little less',
      failure: 'the wedge finds no seam — whatever binds this company is not so easily worked',
    },
  },
];

// ─── Sublocation Action Templates ─────────────────────────────────
//
// Divine actions targeting sublocation nodes (shrines, ruins, etc.).
// Note: sublocations use nodeType 'location' with a sublocationCategory subtype.

const SUBLOCATION_ACTION_TEMPLATES: UnifiedActionTemplate[] = [
  {
    id: 'sub.sanctify',
    progression: { tier: 1, offer: 'market', generic: false, flags: ['consecration'] },
    name: 'Sanctify',
    spellName: 'Sacred Ground',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Consecrates a sublocation to divine purpose through extended rites that suffuse the space with spiritual energy. The sanctified site becomes a point of divine presence that draws the faithful who gather there steadily closer to your design. The consecration holds for as long as you sustain it.',
    technicalEffect: 'Sustained control effect anchored on the Place (THR-662, a Place-scale consecrate): each tick it costs SANCTIFY_PERTICK spirit and pushes a co_located_thread_aura of SANCTIFY_DEVOTION_PER_TICK onto every thread standing in the Place, advancing their tier-promotion clock. Consumed by phaseControlEffects via applyCoLocatedThreadAura. Lapses when the upkeep is not paid. Fail-soft: a Place with no resolvable parent hex spawns no effect.',
    reach: 'veil',
    trayTier: 'core',
    crudType: 'create',
    scale: 'local',
    steps: [{
      reach: 'veil',
      duration: { min: 2, max: 3 },
      difficulty: 0.25,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 4,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'spirit',
    targetCategories: ['sublocation'],
    targetSubtypes: ['shrine', 'temple', 'ruin', 'cave'],
    motivations: ['tradition_novelty', 'loyalty_ambition'],
    durationMode: 'sustained',
    controlSpec: {
      perTickCost: { spirit: SANCTIFY_PERTICK },
      perTickThreadAuras: [{ magnitude: SANCTIFY_DEVOTION_PER_TICK }],
      narrativeTemplates: {
        established: 'the ground is sanctified — a small holy place now answers to you',
        active: 'the sanctity holds — those who keep faith here are drawn closer to your design',
        lapsed: 'the sanctity fades; the ground goes quiet again',
      },
    },
    narrativeTemplates: {
      initiation: 'consecrates this ground to divine purpose',
      success: 'the site is sanctified — the divine presence is felt here',
      failure: 'the consecration fails; the ground remains inert',
    },
  },
  {
    id: 'sub.trap',
    progression: { tier: 1, offer: 'market', generic: false },
    name: 'Trap',
    spellName: 'Hidden Snare',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Lays a divine snare within a sublocation that waits patiently for the intended victim to trigger it. The trap is invisible to mortal senses and activates with precision when the right conditions are met. An improperly anchored snare unravels before it can serve its purpose.',
    technicalEffect: 'Plants a concealed snare in the target sublocation: seeds the encounter.trap.sprung beat against the intended victim present there (or on its hex) via pendingEncounterSeeds. Consumed by encounter seeding, which spawns a real, failable negative encounter for that agent whose harm lands through its condition-weighted reward pools. Fail-soft: an empty room plants nothing and still succeeds.',
    reach: 'shadow',
    crudType: 'create',
    scale: 'local',
    steps: [{
      reach: 'shadow',
      duration: { min: 1, max: 2 },
      difficulty: 0.30,
      onSuccess: [
        { op: 'plant_trap', nodeId: '$target' },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 2,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'chaos',
    targetCategories: ['sublocation'],
    motivations: ['mercy_ruthlessness', 'courage_prudence'],
    narrativeTemplates: {
      initiation: 'lays a divine snare within this place',
      success: 'the trap is set — unseen and patient',
      failure: 'the snare unravels before it can be anchored',
    },
  },
  {
    id: 'sub.vision',
    progression: { tier: 1, offer: 'market', generic: false },
    name: 'Vision',
    spellName: 'Place Memory',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Casts divine sight deep into a sublocation to read the history and hidden nature encoded in its physical fabric. Ancient events, concealed mechanisms, and supernatural presences reveal themselves to the searching gaze. Places that actively resist scrutiny remain opaque even under sustained divine attention.',
    technicalEffect: 'Reveals concealed knowledge on the sublocation\'s hex: flips every unrevealed knows_secret_of edge held by any actor there to revealed. Consumed by the agent detail panel (which lists only unrevealed secrets) and by secret-decay, which exempts revealed secrets from fading. Deterministic. Fail-soft: a hex with nothing concealed keeps its silence.',
    reach: 'heart',
    crudType: 'read',
    scale: 'local',
    steps: [{
      reach: 'heart',
      duration: { min: 1, max: 1 },
      difficulty: 0.15,
      onSuccess: [
        { op: 'scry_sublocation', nodeId: '$target' },
      ],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 1,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'mind',
    targetCategories: ['sublocation'],
    motivations: ['loyalty_ambition', 'tradition_novelty'],
    narrativeTemplates: {
      initiation: 'casts divine sight into the hidden depths of this place',
      success: 'the vision opens — secrets are revealed',
      failure: 'the place resists divine scrutiny; it remains opaque',
    },
  },
  {
    id: 'sub.sanctify_tavern',
    progression: { tier: 2, offer: 'market', generic: false, flags: ['consecration', 'merge'] },
    name: 'Sanctify Tavern',
    spellName: 'Hearthfire Blessing',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description: 'Breathes a divine warmth into a tavern — the hearth burns brighter, the ale flows sweeter, and strangers find it easier to talk. For as long as you sustain the blessing, everyone gathered there meets and mingles more readily.',
    technicalEffect: 'Sustained control effect anchored on the tavern Place (THR-662): each tick it costs HEARTH_BLESSING_PERTICK life. While active, every agent deciding at that tavern gets HEARTH_BLESSING_SOCIAL_BOOST added to the tavern social multiplier (×1.3 → ×1.6) on its agent-to-agent social candidates. Consumed by phaseAgentDecision → generateSocialCandidates. Lapses when the upkeep is not paid. Does not stack: re-blessing a tavern you already hold establishes nothing (NON_STACKING_CONTROL_TEMPLATE_IDS). Fail-soft: no active blessing leaves the multiplier unchanged.',
    reach: 'heart',
    crudType: 'update',
    scale: 'local',
    steps: [{
      reach: 'heart',
      duration: { min: 2, max: 3 },
      difficulty: 0.20,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 15,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'life',
    targetCategories: ['sublocation'],
    requiredNodeProperties: { sublocationTypeId: 'sublocation-type.tavern' },
    motivations: ['preservation_transformation', 'loyalty_ambition'],
    durationMode: 'sustained',
    controlSpec: {
      perTickCost: { life: HEARTH_BLESSING_PERTICK },
      narrativeTemplates: {
        established: 'the hearth takes the blessing — the room is warmer than it was',
        active: 'the blessed hearth burns on — strangers here talk more easily',
        lapsed: 'the blessing goes out of the fire; the tavern is only a tavern again',
      },
    },
    narrativeTemplates: {
      initiation: 'breathes a whisper of warmth into this gathering place',
      success: 'the hearthfire blessing takes hold — laughter comes easier, strangers become friends',
      failure: 'the blessing dissipates before it can take root; the tavern remains unchanged',
    },
  },
];

// ─── Hex Action Templates ──────────────────────────────────────────
//
// Divine actions targeting hex tiles directly.
// targetCategories: ['hex'] — only appears when a hex tile is focused.
// Resolution: hexActionBridge converts these into HexMutation[] (not GraphOps)
// because hexes are not graph nodes.

const HEX_ACTION_TEMPLATES: UnifiedActionTemplate[] = [
  {
    id: 'hex.bless_land',
    progression: { tier: 1, offer: 'market', generic: false, pricedIn: 'life' },
    name: 'Bless the Land',
    spellName: 'Land\'s Blessing',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Extends divine favor over an entire hex, infusing the soil with benevolent energy that encourages growth and prosperity. The land responds with increased fertility and improved conditions for those who dwell there. The blessing persists as a gentle background influence that enriches the territory.',
    reach: 'star',
    crudType: 'create',
    scale: 'regional',
    steps: [{
      reach: 'star',
      duration: { min: 2, max: 4 },
      difficulty: 0.30,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 3,
    actorAffinities: ['ascendant'],
    targetCategories: ['hex'],
    narrativeLayer: 'land',
    bypassRevelationGate: true,
    motivations: ['tradition_novelty', 'sacrifice_survival'],
    narrativeTemplates: {
      initiation: 'extends divine favor over this land',
      success: 'the earth drinks in the blessing — life stirs beneath the soil',
      failure: 'the land resists the divine touch; the blessing scatters',
    },
  },
  {
    id: 'hex.corrupt_land',
    progression: { tier: 2, offer: 'market', generic: false },
    name: 'Corrupt the Land',
    spellName: 'Taint of Entropy',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description: 'Reaches into the foundations of a hex with corrupting intent, seeding darkness that spreads through soil and stone over time. The land begins to wither and become hostile to those who dwell there. Left unchecked, the corruption transforms the hex into a blighted zone.',
    reach: 'veil',
    crudType: 'delete',
    scale: 'regional',
    steps: [{
      reach: 'veil',
      duration: { min: 3, max: 5 },
      difficulty: 0.40,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 4,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'entropy',
    targetCategories: ['hex'],
    narrativeLayer: 'land',
    motivations: ['mercy_ruthlessness', 'preservation_transformation'],
    narrativeTemplates: {
      initiation: 'reaches into the foundations of this land with corrupting intent',
      success: 'darkness seeps into the soil — the land begins to wither',
      failure: 'the land holds firm against the corruption',
    },
    aftermathConfig: CORRUPT_LAND_AFTERMATH,
  },
  {
    id: 'hex.survey',
    progression: { tier: 1, offer: 'gift', giftBy: 'spine', generic: true },
    name: 'Survey Territory',
    spellName: 'Divine Survey',
    rarityTier: 1,
    intrinsicTier: 'background',
    trayTier: 'core',
    description: 'Casts divine sight across a territory to catalogue its features, resources, inhabitants, and notable characteristics. The survey reveals both the land layer and the people layer in a single act of divine perception — terrain, resources, faction presence, and mortal mood all become legible. Partial failures still yield fragments of useful information.',
    reach: 'eye',
    crudType: 'read',
    scale: 'local',
    steps: [{
      reach: 'eye',
      duration: { min: 1, max: 1 },
      difficulty: 0.10,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'continue_weakened',
    }],
    apCost: 1,
    essenceCost: 0,
    actorAffinities: ['ascendant'],
    targetCategories: ['hex'],
    narrativeLayer: 'land',
    motivations: ['courage_prudence'],
    narrativeTemplates: {
      initiation: 'casts divine sight across this territory',
      success: 'the land reveals its secrets — terrain, resources, faction presence, and the mood of the people become clear',
      failure: 'the land is shrouded; divine sight gains only fragments',
    },
  },
  {
    id: 'hex.seed_life',
    progression: { tier: 2, offer: 'market', generic: false },
    name: 'Seed Life',
    spellName: 'Verdant Awakening',
    rarityTier: 2,
    intrinsicTier: 'background',
    description: 'Pours concentrated vital essence into barren or depleted ground, kick-starting ecological recovery where none should be possible. Greenery takes root and spreads, transforming hostile terrain into land capable of supporting life. The process takes time and the new growth requires protection while it establishes itself.',
    reach: 'gold',
    crudType: 'create',
    scale: 'regional',
    steps: [{
      reach: 'gold',
      duration: { min: 4, max: 8 },
      difficulty: 0.50,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 6,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'life',
    targetCategories: ['hex'],
    narrativeLayer: 'land',
    bypassRevelationGate: true,
    targetSubtypes: [
      'desert', 'rocky_desert', 'tundra', 'badlands', 'dead_forest',
      'broken_lands', 'sand_dunes', 'moor_bog',
    ],
    motivations: ['mercy_ruthlessness', 'tradition_novelty'],
    narrativeTemplates: {
      initiation: 'pours vital essence into this barren ground',
      success: 'life takes root where none grew before — green tendrils pierce dead earth',
      failure: 'the land is too far gone; the seeds of life cannot find purchase',
    },
  },

  // ─── TB-046: Land One-Shot Templates ──────────────────────────────────────

  {
    id: 'hex.raise_landmark',
    progression: { tier: 3, offer: 'market', generic: false, pricedIn: 'matter' },
    name: 'Raise Landmark',
    spellName: 'Stone\'s Rising',
    rarityTier: 3,
    intrinsicTier: 'story_beat',
    description: 'Reaches deep into the foundations of a hex and shapes the earth itself, raising a permanent landmark from the ground by divine will. The newly created formation stands as a visible marker that mortals will recognize and navigate by for generations. Resistance from the earth requires immense effort to overcome.',
    reach: 'stone',
    crudType: 'create',
    scale: 'regional',
    steps: [{
      reach: 'stone',
      duration: { min: 4, max: 6 },
      difficulty: 0.45,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 8,
    actorAffinities: ['ascendant'],
    targetCategories: ['hex'],
    narrativeLayer: 'land',
    bypassRevelationGate: true,
    motivations: ['tradition_novelty', 'preservation_transformation'],
    narrativeTemplates: {
      initiation: 'reaches deep into the foundations of the earth and begins to shape',
      success: 'stone rises from the ground, sculpted by divine will — a new landmark stands where none existed',
      failure: 'the earth resists; the stone crumbles before it can take form',
    },
  },
  {
    id: 'hex.dowse_resources',
    progression: { tier: 1, offer: 'market', generic: false, pricedIn: 'matter' },
    name: 'Dowse for Resources',
    spellName: 'Earthen Dowsing',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Sends divine perception deep into the earth to locate and identify valuable resources hidden beneath the surface. Ore veins, underground water, and buried deposits shimmer into divine sight. Partial success reveals the presence of resources without pinpointing their exact nature or extent.',
    reach: 'eye',
    crudType: 'read',
    scale: 'local',
    steps: [{
      reach: 'eye',
      duration: { min: 1, max: 2 },
      difficulty: 0.20,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'continue_weakened',
    }],
    apCost: 1,
    essenceCost: 2,
    actorAffinities: ['ascendant'],
    targetCategories: ['hex'],
    narrativeLayer: 'land',
    motivations: ['courage_prudence'],
    narrativeTemplates: {
      initiation: 'sends perception deep into the earth, searching for what lies beneath',
      success: 'veins of resource shimmer into divine sight — the land yields its hidden wealth',
      failure: 'the earth holds its secrets close; no vein, no seam, no buried water answers the search',
    },
  },
  {
    id: 'hex.shift_season',
    progression: { tier: 2, offer: 'market', generic: false },
    name: 'Shift Season',
    spellName: 'Seasonal Turn',
    rarityTier: 2,
    intrinsicTier: 'background',
    description: 'Breathes change across a territory, compressing or expanding the natural rhythms of growth and decay through divine influence. The land experiences the effects of a season shift — harvests, dormancy, or flooding — in accelerated time. The natural order reasserts itself gradually after the divine pressure lifts.',
    reach: 'gold',
    crudType: 'update',
    scale: 'regional',
    steps: [{
      reach: 'gold',
      duration: { min: 2, max: 4 },
      difficulty: 0.35,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 3,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'life',
    targetCategories: ['hex'],
    narrativeLayer: 'land',
    motivations: ['mercy_ruthlessness', 'tradition_novelty'],
    narrativeTemplates: {
      initiation: 'breathes change across the land, shifting the rhythms of growth and decay',
      success: 'the seasons bend to divine will — the land transforms as if months have passed in moments',
      failure: 'the natural order reasserts itself; the seasons hold their course',
    },
  },
  {
    id: 'hex.scorch_earth',
    progression: { tier: 2, offer: 'market', generic: false },
    name: 'Scorch Earth',
    spellName: 'Iron Scorching',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description: 'Gathers devastating divine force and turns it upon a hex, consuming resources and scarring the terrain beyond immediate use. The scorched land becomes a barrier to those who relied on its fertility and a statement of terrifying power. Recovery takes time and the damage is visible to all who pass through.',
    reach: 'iron',
    crudType: 'update',
    scale: 'regional',
    steps: [{
      reach: 'iron',
      duration: { min: 1, max: 2 },
      difficulty: 0.30,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 7,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'force',
    targetCategories: ['hex'],
    narrativeLayer: 'land',
    motivations: ['mercy_ruthlessness', 'preservation_transformation'],
    narrativeTemplates: {
      initiation: 'gathers destructive force and turns it upon the earth',
      success: 'fire and ruin sweep the land — resources are consumed, the terrain scarred and barren',
      failure: 'the land endures the onslaught; the destruction fails to take hold',
    },
    aftermathConfig: SCORCH_EARTH_AFTERMATH,
  },
  {
    id: 'hex.rend_earth',
    progression: { tier: 4, offer: 'market', generic: false },
    name: 'Rend the Earth',
    spellName: 'Earth Sundering',
    rarityTier: 4,
    intrinsicTier: 'story_beat',
    description: 'Seizes the very bones of the ground and tears them apart with catastrophic force, transforming stable terrain into broken and impassable wreckage. The geological violence is irreversible on any human timescale and leaves the territory fundamentally altered. Only the most extreme divine effort can break the earth in this way.',
    reach: 'stone',
    crudType: 'delete',
    scale: 'regional',
    steps: [{
      reach: 'stone',
      duration: { min: 3, max: 5 },
      difficulty: 0.60,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 12,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'force',
    targetCategories: ['hex'],
    narrativeLayer: 'land',
    motivations: ['mercy_ruthlessness'],
    narrativeTemplates: {
      initiation: 'seizes the very bones of the earth and begins to tear',
      success: 'the ground splits and heaves — a catastrophic sundering that leaves only broken lands behind',
      failure: 'the foundations hold; the earth refuses to break',
    },
    aftermathConfig: REND_EARTH_AFTERMATH,
  },

  // ─── TB-046: Soul One-Shot Templates ──────────────────────────────────────

  {
    id: 'hex.attune_leyline',
    progression: { tier: 2, offer: 'market', generic: false, pricedIn: 'energy', flags: ['flows'] },
    name: 'Attune Leyline',
    spellName: 'Leyline Forging',
    rarityTier: 2,
    intrinsicTier: 'background',
    description: 'Reaches into the magical substrate of a hex and weaves new pathways for sphere energy where none existed before. The freshly ignited leyline begins channeling power through the territory, changing the local magical ecology. The new pathway is fragile at first and must be established against the resistance of existing flows.',
    reach: 'veil',
    crudType: 'create',
    scale: 'regional',
    steps: [{
      reach: 'veil',
      duration: { min: 3, max: 5 },
      difficulty: 0.40,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 5,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'energy', // THR-2087: an energy-priced card grows energy
    targetCategories: ['hex'],
    narrativeLayer: 'soul',
    bypassRevelationGate: true,
    motivations: ['tradition_novelty', 'sacrifice_survival'],
    narrativeTemplates: {
      initiation: 'reaches into the magical substrate and begins weaving new pathways of power',
      success: 'a leyline ignites — sphere influence flows where none existed before',
      failure: 'the magical fabric resists; the new pathway collapses before it can stabilize',
    },
  },
  {
    id: 'hex.forge_seer_token',
    progression: { tier: 3, offer: 'market', generic: false },
    name: "Forge Seer's Token",
    spellName: 'Token of Far-Sight',
    rarityTier: 3,
    intrinsicTier: 'background',
    description: 'Condenses divine perceptive power into a physical vessel, creating an object that carries the gift of sphere awareness wherever its bearer travels. The token hums with latent sight, making the invisible sphere currents of any location apparent to a trained eye. Failure causes the essence to dissipate before it can crystallize into form.',
    reach: 'eye',
    crudType: 'create',
    scale: 'personal',
    steps: [{
      reach: 'eye',
      duration: { min: 4, max: 6 },
      difficulty: 0.50,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 8,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'spirit',
    targetCategories: ['hex'],
    narrativeLayer: 'soul',
    bypassRevelationGate: true,
    motivations: ['courage_prudence', 'sacrifice_survival'],
    narrativeTemplates: {
      initiation: 'condenses divine perception into a physical vessel — a token of far-sight',
      success: 'the token crystallizes, humming with latent sight — wherever its bearer walks, the spheres reveal themselves',
      failure: 'the essence dissipates; the token crumbles to dust before it can hold form',
    },
  },
  {
    id: 'hex.read_currents',
    progression: { tier: 1, offer: 'market', generic: false, flags: ['flows'] },
    name: 'Read the Currents',
    spellName: 'Sphere Cartography',
    rarityTier: 2,
    intrinsicTier: 'background',
    trayTier: 'rare',
    description: 'Opens the inner eye to the full depth of magical flows coursing through a hex, reading sphere intensities and their interactions in precise detail. The soul of the land is laid bare — its magical composition, dominant influences, and hidden undercurrents made legible. Turbulent or conflicting flows can obscure the full picture.',
    reach: 'eye',
    crudType: 'read',
    scale: 'local',
    steps: [{
      reach: 'eye',
      duration: { min: 1, max: 2 },
      difficulty: 0.25,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'continue_weakened',
    }],
    apCost: 1,
    essenceCost: 3,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'spirit',
    targetCategories: ['hex'],
    narrativeLayer: 'soul',
    motivations: ['courage_prudence'],
    narrativeTemplates: {
      initiation: 'opens the inner eye to the full depth of magical currents flowing through this place',
      success: 'sphere influences and their intensities blaze into clarity — the soul of this land is laid bare',
      failure: 'the currents are turbulent and opaque; only fragments of the magical landscape can be read',
    },
  },
  {
    id: 'hex.shift_dominion',
    progression: { tier: 2, offer: 'gift', giftBy: 'rung', generic: true },
    name: 'Shift Dominion',
    spellName: 'Arcane Rebalance',
    rarityTier: 3,
    intrinsicTier: 'shaping',
    // THR-1748: re-targeted from hexes to places; the id keeps its `hex.` name
    // (§ Decided 15). On success it pushes the bought sphere whose opposing pole
    // weighs most there (DOMINION_BREAK_PRESSURE) — unifiedActionResolution.
    description: 'Break what stands against you in a place, so your hold can take root.',
    reach: 'veil',
    crudType: 'update',
    scale: 'regional',
    steps: [{
      reach: 'veil',
      duration: { min: 2, max: 4 },
      difficulty: 0.40,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 4,
    actorAffinities: ['ascendant'],
    targetCategories: ['location'],
    narrativeLayer: 'soul',
    motivations: ['tradition_novelty', 'preservation_transformation'],
    narrativeTemplates: {
      initiation: 'grasps the threads of sphere influence and begins to reweave the magical balance',
      success: 'the dominant sphere shifts — one rises as another fades, the magical ecology rebalanced by divine hand',
      failure: 'the sphere influences are too deeply rooted; the balance holds against interference',
    },
  },
  {
    id: 'hex.amplify_flow',
    progression: { tier: 2, offer: 'market', generic: false, pricedIn: 'energy', flags: ['flows'] },
    name: 'Amplify the Flow',
    spellName: 'Current Surge',
    rarityTier: 3,
    intrinsicTier: 'shaping',
    description: 'Feeds divine essence into the ambient magical currents of a hex, intensifying the power already flowing through it. Every location in the territory experiences a surge of magical saturation that heightens their existing properties. The amplification is temporary but can tip a balanced location into significant magical activity.',
    reach: 'veil',
    crudType: 'update',
    scale: 'regional',
    steps: [{
      reach: 'veil',
      duration: { min: 1, max: 3 },
      difficulty: 0.30,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 3,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'energy', // THR-2087: an energy-priced card grows energy
    targetCategories: ['hex'],
    narrativeLayer: 'soul',
    motivations: ['sacrifice_survival'],
    narrativeTemplates: {
      initiation: 'feeds divine essence into the ambient magical currents, amplifying what already flows',
      success: 'magical saturation surges through every location on this hex — the air hums with intensified power',
      failure: 'the magical channels cannot absorb more; the excess essence disperses harmlessly',
    },
  },
  {
    id: 'hex.sever_flow',
    progression: { tier: 3, offer: 'market', generic: false, flags: ['flows'] },
    name: 'Sever the Flow',
    spellName: 'Arcane Silencing',
    rarityTier: 3,
    intrinsicTier: 'shaping',
    description: 'Reaches into the magical substrate and cuts every line of sphere power passing through a hex, creating a zone where no magic flows. Locations within the severed territory lose their magical properties and sphere-dependent abilities become ineffective. Deeper leylines may carry power through channels too buried to sever.',
    reach: 'veil',
    crudType: 'delete',
    scale: 'regional',
    steps: [{
      reach: 'veil',
      duration: { min: 2, max: 4 },
      difficulty: 0.50,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 6,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'entropy',
    targetCategories: ['hex'],
    narrativeLayer: 'soul',
    motivations: ['mercy_ruthlessness'],
    narrativeTemplates: {
      initiation: 'reaches into the magical substrate and begins cutting — severing every line of power',
      success: 'silence falls over the hex — all sphere influence is cut, leaving a dead zone where no magic flows',
      failure: 'the leylines resist severance; power continues to flow through deeper channels',
    },
  },
  {
    id: 'hex.dispel_wild',
    progression: { tier: 2, offer: 'market', generic: false, pricedIn: 'order', flags: ['flows'] },
    name: 'Dispel the Wild',
    spellName: 'Wild Purging',
    rarityTier: 2,
    intrinsicTier: 'background',
    description: 'Gathers divine authority against the uncontrolled magical forces roiling through a territory and drives them out with decisive force. Hostile and chaotic sphere influences dissolve under the sustained divine effort, restoring a degree of magical calm to the hex. Deeply entrenched wild magic may require multiple applications to fully clear.',
    reach: 'veil',
    crudType: 'delete',
    scale: 'regional',
    steps: [{
      reach: 'veil',
      duration: { min: 1, max: 3 },
      difficulty: 0.35,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 4,
    actorAffinities: ['ascendant'],
    targetCategories: ['hex'],
    narrativeLayer: 'soul',
    motivations: ['mercy_ruthlessness', 'tradition_novelty'],
    narrativeTemplates: {
      initiation: 'gathers divine will against the uncontrolled magical forces roiling through this place',
      success: 'the wild magic is purged — hostile and chaotic influences dissolve under divine authority',
      failure: 'the wild magic is too deeply entrenched; it rages on despite the divine effort',
    },
  },

  // ─── TB-047: People One-Shot Templates ────────────────────────────────────

  {
    id: 'hex.send_herald',
    progression: { tier: 3, offer: 'market', generic: false },
    name: 'Send a Herald',
    spellName: 'Breath of Purpose',
    rarityTier: 3,
    intrinsicTier: 'shaping',
    description: 'Shapes a fragment of divine will into mortal form and sends it forth into the world as a herald bearing the deity\'s message and intent. The herald is a living agent aligned to the deity\'s sphere, capable of independent action in pursuit of the divine agenda. Failed manifestation leaves the divine essence formless and dissipated.',
    reach: 'heart',
    crudType: 'create',
    scale: 'regional',
    steps: [{
      reach: 'heart',
      duration: { min: 3, max: 5 },
      difficulty: 0.40,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 7,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'spirit',
    targetCategories: ['hex'],
    narrativeLayer: 'people',
    bypassRevelationGate: true,
    motivations: ['sacrifice_survival', 'tradition_novelty'],
    narrativeTemplates: {
      initiation: 'shapes a fragment of divine will into mortal form and sends it forth',
      success: 'a herald appears — a wandering agent aligned to your sphere, carrying your word into the world',
      failure: 'the divine essence cannot cohere into mortal form; the herald dissipates before taking shape',
    },
  },
  {
    id: 'hex.forge_instrument',
    progression: { tier: 4, offer: 'market', generic: false, pricedIn: 'matter' },
    name: 'Forge Divine Instrument',
    spellName: 'Instrument Forging',
    rarityTier: 4,
    intrinsicTier: 'story_beat',
    description: 'Shapes raw divine power into a physical instrument of focused purpose, imbuing it with the essence of a specific reach domain. The resulting tool amplifies its bearer\'s capabilities in that domain beyond natural limits. The forging is demanding and failure shatters the incomplete instrument entirely.',
    reach: 'star',
    crudType: 'create',
    scale: 'personal',
    steps: [{
      reach: 'star',
      duration: { min: 5, max: 8 },
      difficulty: 0.55,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 10,
    actorAffinities: ['ascendant'],
    targetCategories: ['hex'],
    narrativeLayer: 'people',
    bypassRevelationGate: true,
    motivations: ['preservation_transformation', 'sacrifice_survival'],
    narrativeTemplates: {
      initiation: 'begins shaping raw divine power into a physical instrument of focused purpose',
      success: 'the instrument takes form — a tool of divine making, humming with latent power in the reach it was shaped for',
      failure: 'the materials reject the divine imprint; the instrument shatters during forging',
    },
  },
  {
    id: 'hex.spark_encounter',
    progression: { tier: 2, offer: 'market', generic: false, pricedIn: 'chaos' },
    name: 'Spark an Encounter',
    spellName: 'Convergence Weaving',
    rarityTier: 2,
    intrinsicTier: 'background',
    description: 'Weaves threads of fate together, drawing mortals toward an unexpected meeting that would not have happened without divine intervention. The convergence creates conditions for significant events as the gathered parties must respond to each other. The spark is subtle but its consequences can ripple outward in unexpected directions.',
    reach: 'shadow',
    crudType: 'create',
    scale: 'local',
    steps: [{
      reach: 'shadow',
      duration: { min: 1, max: 2 },
      difficulty: 0.25,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 4,
    actorAffinities: ['ascendant'],
    targetCategories: ['hex'],
    narrativeLayer: 'people',
    bypassRevelationGate: true,
    motivations: ['courage_prudence', 'tradition_novelty'],
    narrativeTemplates: {
      initiation: 'weaves threads of fate together, drawing mortals toward a convergence',
      success: 'an encounter ignites — mortals are drawn together by unseen forces at this location',
      failure: 'the threads of fate slip free; the moment passes without convergence',
    },
  },
  {
    id: 'hex.stir_people',
    progression: { tier: 2, offer: 'market', generic: false, pricedIn: 'mind' },
    name: 'Stir the People',
    spellName: 'Heart\'s Stirring',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description: 'Whispers into the dreams and waking thoughts of a population, gently shifting the collective emotional and cultural orientation of the territory. Faction dispositions realign and cultural values drift toward or away from the deity\'s sphere as the subtle influence accumulates. Populations with strong cultural identity resist the stirring more effectively.',
    reach: 'heart',
    crudType: 'update',
    scale: 'regional',
    steps: [{
      reach: 'heart',
      duration: { min: 2, max: 3 },
      difficulty: 0.30,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 3,
    actorAffinities: ['ascendant'],
    targetCategories: ['hex'],
    narrativeLayer: 'people',
    motivations: ['tradition_novelty', 'mercy_ruthlessness'],
    narrativeTemplates: {
      initiation: 'whispers into the dreams and waking thoughts of the people, shifting their collective heart',
      success: 'a subtle change ripples through the populace — cultural values shift, faction dispositions realign',
      failure: 'the people are set in their ways; the divine whisper fails to take root',
    },
  },
  {
    id: 'hex.summon_congregation',
    progression: { tier: 2, offer: 'market', generic: false },
    name: 'Summon Congregation',
    spellName: 'Gathering Call',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description: 'Sends a divine summons across the land, drawing agents who are receptive to the deity\'s sphere toward a specific gathering point. Those who answer the call converge from adjacent territories, their arrivals feeling to them like personal choice rather than divine compulsion. Mortals with strong opposing sphere alignment are immune to the summons.',
    reach: 'heart',
    crudType: 'update',
    scale: 'regional',
    steps: [{
      reach: 'heart',
      duration: { min: 2, max: 4 },
      difficulty: 0.35,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 5,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'spirit',
    targetCategories: ['hex'],
    narrativeLayer: 'people',
    motivations: ['sacrifice_survival', 'preservation_transformation'],
    narrativeTemplates: {
      initiation: 'sends a divine call across the land, drawing the faithful toward this place',
      success: 'agents from adjacent hexes are drawn inward — a congregation gathers where the call was strongest',
      failure: 'the call goes unheeded; the people remain where they are',
    },
  },
  {
    id: 'hex.bestow_vision',
    progression: { tier: 1, offer: 'market', generic: false, flags: ['whispers'] },
    name: 'Bestow Vision',
    spellName: 'Prophetic Sending',
    rarityTier: 2,
    intrinsicTier: 'background',
    description: 'Reaches through a divine thread to plant a vivid vision of purpose in a mortal mind, shaping their ambitions and drawing their attention toward a specific goal the deity wishes pursued. The mortal wakes with a burning conviction and a clear image of what they must accomplish. Minds with strong resistance dismiss the vision as nightmare.',
    reach: 'eye',
    crudType: 'update',
    scale: 'personal',
    steps: [{
      reach: 'eye',
      duration: { min: 1, max: 2 },
      difficulty: 0.20,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 2,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'mind',
    targetCategories: ['hex'],
    narrativeLayer: 'people',
    motivations: ['mercy_ruthlessness', 'courage_prudence'],
    narrativeTemplates: {
      initiation: 'reaches through the thread to a mortal mind, shaping a vision of purpose',
      success: 'the vision takes hold — {actor} wakes with a new fire in their heart, a new ambition burning',
      failure: 'the mortal mind resists the vision; it fades like a half-remembered dream',
    },
  },
  {
    id: 'hex.scatter',
    progression: { tier: 3, offer: 'market', generic: false },
    name: 'Scatter',
    spellName: 'Iron Dispersal',
    rarityTier: 3,
    intrinsicTier: 'shaping',
    description: 'Unleashes a burst of divine martial force upon the gathered mortals of a territory, driving them apart with irresistible pressure. Agents flee, faction organization collapses, and the hex rapidly empties of coordinated activity. Mortals who are deeply bonded to each other or to the land resist the dispersal more stubbornly.',
    reach: 'iron',
    crudType: 'delete',
    scale: 'regional',
    steps: [{
      reach: 'iron',
      duration: { min: 1, max: 2 },
      difficulty: 0.30,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 5,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'force',
    targetCategories: ['hex'],
    narrativeLayer: 'people',
    motivations: ['mercy_ruthlessness'],
    narrativeTemplates: {
      initiation: 'unleashes divine force upon the gathered mortals, driving them apart',
      success: 'the people scatter — agents flee, faction presence dissolves, the hex empties of organized life',
      failure: 'the mortals hold firm; their bonds are stronger than the divine gale',
    },
  },
  {
    id: 'hex.smite',
    progression: { tier: 4, offer: 'market', generic: false },
    name: 'Smite',
    spellName: 'Divine Smiting',
    rarityTier: 3,
    intrinsicTier: 'shaping',
    description: 'Focuses terrible and absolute divine wrath upon a single mortal as an unmistakable demonstration of godly power and displeasure. The targeted individual is struck down by an overwhelming force that cannot be evaded by ordinary means. The act is public in its consequence and sends a clear message to those who witness its aftermath.',
    reach: 'iron',
    crudType: 'delete',
    scale: 'personal',
    steps: [{
      reach: 'iron',
      duration: { min: 1, max: 1 },
      difficulty: 0.20,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 15,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'force',
    targetCategories: ['hex'],
    narrativeLayer: 'people',
    motivations: ['mercy_ruthlessness', 'preservation_transformation'],
    narrativeTemplates: {
      initiation: 'focuses terrible, absolute divine wrath upon a single mortal',
      success: 'divine fire descends — the targeted agent is struck down, a demonstration of ultimate power',
      failure: 'something shields the mortal from the blow; the smite dissipates against an unexpected defense',
    },
  },
  {
    id: 'hex.incite_exodus',
    progression: { tier: 3, offer: 'market', generic: false },
    name: 'Incite Exodus',
    spellName: 'Umbral Exodus',
    rarityTier: 3,
    intrinsicTier: 'shaping',
    description: 'Plants seeds of fear and dissatisfaction in the minds of a territory\'s inhabitants, slowly poisoning their will to remain until departure feels like the only viable choice. The exodus builds gradually as the sense of dread spreads through the community. Populations with deep cultural roots resist the exodus longer before they finally break.',
    reach: 'shadow',
    crudType: 'delete',
    scale: 'regional',
    steps: [{
      reach: 'shadow',
      duration: { min: 2, max: 4 },
      difficulty: 0.35,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 4,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'entropy',
    targetCategories: ['hex'],
    narrativeLayer: 'people',
    motivations: ['mercy_ruthlessness', 'sacrifice_survival'],
    narrativeTemplates: {
      initiation: 'plants seeds of fear and dissatisfaction, slowly poisoning the will to remain',
      success: 'an exodus begins — people abandon the hex in a slow, unstoppable tide, and prosperity crumbles',
      failure: 'the people are too rooted here; fear alone cannot move them',
    },
  },

  // ─── TB-047: Ruins One-Shot Templates ─────────────────────────────────────

  {
    id: 'hex.mark_ground',
    progression: { tier: 1, offer: 'market', generic: false, pricedIn: 'time', flags: ['ruins'] },
    name: 'Mark the Ground',
    spellName: 'Questing Beacon',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Inscribes a subtle divine mark into the earth of a ruined site that is invisible to casual observers but irresistible to curious and questing minds. Agents who pass through the area feel an unexplained pull toward investigation that overrides other priorities. The mark fades if the ground rejects the inscription before it sets.',
    reach: 'eye',
    crudType: 'create',
    scale: 'local',
    steps: [{
      reach: 'eye',
      duration: { min: 1, max: 1 },
      difficulty: 0.10,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'continue_weakened',
    }],
    apCost: 1,
    essenceCost: 1,
    actorAffinities: ['ascendant'],
    targetCategories: ['hex'],
    narrativeLayer: 'ruins',
    bypassRevelationGate: true,
    motivations: ['courage_prudence'],
    narrativeTemplates: {
      initiation: 'inscribes a subtle divine mark into the earth — a beacon for the curious',
      success: 'the mark takes hold, invisible to mortal eyes but irresistible to the questing mind — agents will be drawn to investigate',
      failure: 'the mark fades before it can set; the ground rejects the inscription',
    },
  },
  {
    id: 'hex.plant_dream',
    progression: { tier: 2, offer: 'market', generic: false, flags: ['ruins', 'whispers'] },
    name: 'Plant a Dream of the Past',
    spellName: 'Memory Dream',
    rarityTier: 2,
    intrinsicTier: 'background',
    description: 'Reaches through a divine thread to plant vivid visions of ancient ruins and forgotten places in the sleeping mind of a mortal. The mortal wakes haunted by compelling images of crumbling towers and sealed vaults, feeling an inexplicable drive to seek the ruins out. The dream is too alien for some minds and they reject it as incoherent nightmare.',
    reach: 'eye',
    crudType: 'create',
    scale: 'personal',
    steps: [{
      reach: 'eye',
      duration: { min: 2, max: 3 },
      difficulty: 0.30,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 3,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'mind',
    targetCategories: ['hex'],
    narrativeLayer: 'ruins',
    bypassRevelationGate: true,
    motivations: ['tradition_novelty', 'courage_prudence'],
    narrativeTemplates: {
      initiation: 'reaches through the thread to plant visions of ancient places in a mortal mind',
      success: '{actor} dreams of crumbling towers and forgotten vaults — a new ambition stirs to seek the ruins here',
      failure: 'the dream is too strange, too alien; the mortal mind rejects it as nightmare',
    },
  },
  {
    id: 'hex.read_stones',
    progression: { tier: 2, offer: 'market', generic: false, flags: ['ruins'] },
    name: 'Read the Stones',
    spellName: 'Stone Memory',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Presses divine perception deep into ancient ruins to read the memory encoded in the stone itself, recovering a detailed picture of what once stood and what happened here. Every chamber, hidden passage, and trace of elder magic is revealed to the searching gaze. Too many ages of accumulated forgetting can fragment the memories beyond recovery.',
    reach: 'eye',
    crudType: 'read',
    scale: 'regional',
    steps: [{
      reach: 'eye',
      duration: { min: 3, max: 5 },
      difficulty: 0.45,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'continue_weakened',
    }],
    apCost: 1,
    essenceCost: 8,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'spirit',
    targetCategories: ['hex'],
    narrativeLayer: 'ruins',
    motivations: ['courage_prudence', 'tradition_novelty'],
    narrativeTemplates: {
      initiation: 'presses divine perception deep into the earth, reading the memory of stone itself',
      success: 'the ruins reveal themselves fully — every chamber, every trace of elder magic, every hidden passage laid bare to divine sight',
      failure: 'the stones are silent; too many ages have passed, the memories fragmented beyond reading',
    },
  },
  {
    id: 'hex.whisper_intuition',
    progression: { tier: 1, offer: 'market', generic: false, flags: ['whispers'] },
    name: 'Whisper of Intuition',
    spellName: 'Ruin Intuition',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Sends a divine hunch along a thread to an agent, nudging their instincts toward the hidden dangers and rewards of a nearby ruin site. The mortal proceeds with an uncanny sense of what to avoid and where to look, as if they have been here before. The whisper is subtle enough that most mortals mistake it for their own cleverness.',
    reach: 'eye',
    crudType: 'read',
    scale: 'personal',
    steps: [{
      reach: 'eye',
      duration: { min: 1, max: 1 },
      difficulty: 0.15,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'continue_weakened',
    }],
    apCost: 1,
    essenceCost: 2,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'mind',
    targetCategories: ['hex'],
    narrativeLayer: 'ruins',
    motivations: ['mercy_ruthlessness', 'courage_prudence'],
    narrativeTemplates: {
      initiation: 'sends a divine hunch along the thread — a nudge toward what lies hidden below',
      success: '{actor} feels certainty settle in their bones — the next delve into these ruins will be guided by more than luck',
      failure: 'the whisper is lost in the noise of mortal thought; {actor} remains unguided',
    },
  },
  {
    id: 'hex.consecrate_past',
    progression: { tier: 3, offer: 'market', generic: false, pricedIn: 'time', flags: ['ruins'] },
    name: 'Consecrate the Past',
    spellName: 'Past Consecration',
    rarityTier: 3,
    intrinsicTier: 'story_beat',
    description: 'Reaches into ancient ruins and suffuses them with a specific sphere\'s divine influence, reinterpreting their historical legacy through the deity\'s domain. Encounters spawned from the ruins begin reflecting the consecrated sphere\'s themes rather than the ruins\' original character. The old powers within the structure may resist being claimed for a new purpose.',
    reach: 'star',
    crudType: 'update',
    scale: 'regional',
    steps: [{
      reach: 'star',
      duration: { min: 3, max: 5 },
      difficulty: 0.40,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 5,
    actorAffinities: ['ascendant'],
    targetCategories: ['hex'],
    narrativeLayer: 'ruins',
    motivations: ['tradition_novelty', 'preservation_transformation'],
    narrativeTemplates: {
      initiation: 'reaches into the ancient ruins and begins to suffuse them with divine sphere influence',
      success: 'the ruins are consecrated — aligned to your sphere, encounter spawning shifts toward your domain',
      failure: 'the ruins reject the consecration; the old powers within resist being claimed',
    },
  },
  {
    id: 'hex.restore_fragment',
    progression: { tier: 3, offer: 'market', generic: false, pricedIn: 'matter', flags: ['ruins'] },
    name: 'Restore a Fragment',
    spellName: 'Fragment Restoration',
    rarityTier: 3,
    intrinsicTier: 'background',
    description: 'Undertakes the painstaking work of reassembling a portion of ruins, using divine will to guide the reconstruction of shattered stone and faded enchantment. The restored fragment becomes a functional sublocation that bridges the ancient past and the present day. Damage that is too deep or too diffuse resists even divine restoration efforts.',
    reach: 'stone',
    crudType: 'update',
    scale: 'regional',
    steps: [{
      reach: 'stone',
      duration: { min: 4, max: 7 },
      difficulty: 0.50,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 8,
    actorAffinities: ['ascendant'],
    targetCategories: ['hex'],
    narrativeLayer: 'ruins',
    motivations: ['tradition_novelty', 'sacrifice_survival'],
    narrativeTemplates: {
      initiation: 'begins the painstaking work of reassembling shattered stone and faded enchantment',
      success: 'a fragment of the ruin is restored — functional once more, a blended sublocation bridging past and present',
      failure: 'the damage is too deep; the fragment crumbles further despite divine effort',
    },
  },
  {
    id: 'hex.rewrite_history',
    progression: { tier: 4, offer: 'market', generic: false, flags: ['ruins'] },
    name: 'Rewrite History',
    spellName: 'Memory Revision',
    rarityTier: 4,
    intrinsicTier: 'story_beat',
    description: 'Reaches into the memory-traces saturating ancient ruins and reshapes what happened here, overwriting the historical record that the stones remember and mortals find. The legacy of the site shifts to tell a new story aligned with the deity\'s purposes. The oldest and strongest memories resist revision, anchored too deeply to displace.',
    reach: 'eye',
    crudType: 'update',
    scale: 'regional',
    steps: [{
      reach: 'eye',
      duration: { min: 3, max: 5 },
      difficulty: 0.55,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 6,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'mind',
    targetCategories: ['hex'],
    narrativeLayer: 'ruins',
    motivations: ['preservation_transformation', 'tradition_novelty'],
    narrativeTemplates: {
      initiation: 'reaches into the memory-traces of the ruins and begins to reshape what happened here',
      success: 'the past shifts — the historical culture legacy is rewritten, and the echoes tell a new story',
      failure: 'the old memories are too strong; history resists revision',
    },
  },
  {
    id: 'hex.bury_past',
    progression: { tier: 3, offer: 'market', generic: false, flags: ['ruins'] },
    name: 'Bury the Past',
    spellName: 'Earth Burial',
    rarityTier: 3,
    intrinsicTier: 'background',
    description: 'Commands the ground to close over ruins entirely, swallowing them into darkness and removing their presence from the accessible landscape. The buried ruins become inaccessible to mortals and their resources are denied to all parties indefinitely. Vast or deeply rooted ruins may prove too stubborn to fully conceal.',
    reach: 'stone',
    crudType: 'delete',
    scale: 'regional',
    steps: [{
      reach: 'stone',
      duration: { min: 2, max: 4 },
      difficulty: 0.40,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 6,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'entropy',
    targetCategories: ['hex'],
    narrativeLayer: 'ruins',
    motivations: ['mercy_ruthlessness', 'sacrifice_survival'],
    narrativeTemplates: {
      initiation: 'commands the earth to close over the ruins, swallowing the past into darkness',
      success: 'the ground seals shut — the ruins are buried, their traces erased, their elder magic denied to all',
      failure: 'the ruins are too vast or too stubborn to be buried; fragments remain exposed',
    },
  },
  {
    id: 'hex.desecrate',
    progression: { tier: 2, offer: 'market', generic: false, flags: ['ruins'] },
    name: 'Desecrate',
    spellName: 'Ruin Desecration',
    rarityTier: 2,
    intrinsicTier: 'background',
    description: 'Pours corrupting essence into ancient stones, twisting the character of the ruins from their original nature into something darker and more hostile. The desecrated site becomes a source of dangerous encounters aligned to entropic or chaotic spheres rather than the original historical theme. Protective wards from previous inhabitants may still hold against the corruption.',
    reach: 'veil',
    crudType: 'delete',
    scale: 'regional',
    steps: [{
      reach: 'veil',
      duration: { min: 1, max: 3 },
      difficulty: 0.35,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 4,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'entropy',
    targetCategories: ['hex'],
    narrativeLayer: 'ruins',
    motivations: ['mercy_ruthlessness'],
    narrativeTemplates: {
      initiation: 'pours corrupting essence into the ancient stones, twisting their nature',
      success: 'the ruins are desecrated — warped into a hostile source of dark encounters, cheaper than destruction but leaving the structure intact',
      failure: 'the ruins resist corruption; some protective ward holds against the desecration',
    },
  },

  // ─── TB-048: Land Control Templates ───────────────────────────────────────

  {
    id: 'hex.claim_dominion',
    progression: { tier: 2, offer: 'gift', giftBy: 'milestone', generic: true },
    name: 'Claim Dominion',
    spellName: 'Sovereign Claim',
    rarityTier: 3,
    intrinsicTier: 'story_beat',
    // THR-1748: re-targeted from hexes to places; the id keeps its `hex.` name
    // (§ Decided 15). Its per-tick push is the god's bought vector, written by
    // phaseDominion; upkeep comes from the primary sphere.
    description: 'Set your hand on a place and keep it there. While you hold, it grows more yours each day.',
    reach: 'star',
    crudType: 'update',
    scale: 'regional',
    steps: [{
      reach: 'star',
      duration: { min: 3, max: 5 },
      difficulty: 0.40,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 5,
    actorAffinities: ['ascendant'],
    targetCategories: ['location'],
    narrativeLayer: 'land',
    durationMode: 'sustained',
    controlSpec: {
      // Fallback only: the live cost is DOMINION_CLAIM_UPKEEP_PER_TICK from the primary.
      perTickCost: { spirit: 0.3 },
      perTickCostFromPrimary: DOMINION_CLAIM_UPKEEP_PER_TICK,
      perTickMutations: [],
      contestPrerequisites: {
        usurp: { reach: { domain: 'star', minTier: 2 } },
        destroy: { reach: { domain: 'iron', minTier: 1 } },
      },
      narrativeTemplates: {
        established: 'divine dominion is proclaimed over this land — your sphere sinks roots into the earth',
        active: 'your dominion endures — divine influence resists decay and corruption',
        lapsed: 'the claim fades; your sphere withdraws from this territory',
        usurped: 'a rival has seized your dominion — their sphere now suffuses this land',
        destroyed: 'your dominion is shattered — the land is left unclaimed and wild',
      },
    },
    motivations: ['preservation_transformation', 'sacrifice_survival'],
    narrativeTemplates: {
      initiation: 'reaches deep into the land, claiming it as sovereign divine territory',
      success: 'the land acknowledges its new master — divine influence seeps into the foundations',
      failure: 'the land resists the claim; other powers already hold sway here',
    },
  },
  {
    id: 'hex.cultivate',
    progression: { tier: 2, offer: 'market', generic: false },
    name: 'Cultivate',
    spellName: 'Sustained Bloom',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description: 'Pours sustained life-essence into a territory in a continuous effort that encourages growth, fertility, and prosperity over time. The land flourishes under the ongoing divine attention, with settlements gaining prosperity faster and ecological recovery accelerating. Cultivation ends abruptly if the divine will is withdrawn or overcome.',
    reach: 'gold',
    crudType: 'update',
    scale: 'regional',
    steps: [{
      reach: 'gold',
      duration: { min: 2, max: 4 },
      difficulty: 0.30,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 4,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'life',
    targetCategories: ['hex'],
    narrativeLayer: 'land',
    durationMode: 'sustained',
    controlSpec: {
      perTickCost: { life: 0.4 },
      perTickMutations: [{ field: 'divineInfluence', delta: 0.01, source: 'hex.cultivate' }],
      contestPrerequisites: {
        destroy: { reach: { domain: 'iron', minTier: 1 } },
      },
      narrativeTemplates: {
        established: 'divine fertility flows into the land — growing things respond to your sustained attention',
        active: 'the land flourishes under your care — locations gain prosperity faster',
        lapsed: 'the cultivation fades; the land returns to its natural rhythms',
        destroyed: 'the divine garden is trampled — fertility withdraws from this place',
      },
    },
    motivations: ['mercy_ruthlessness', 'tradition_novelty'],
    narrativeTemplates: {
      initiation: 'begins pouring sustained life-essence into the land, nurturing sustained growth',
      success: 'the land responds — a sustained bloom of fertility that will endure as long as the divine will holds',
      failure: 'the land is too barren or too corrupted to sustain divine cultivation',
    },
  },
  {
    id: 'hex.claim_resource',
    progression: { tier: 2, offer: 'gift', giftBy: 'milestone', generic: true },
    name: 'Claim Resource',
    spellName: 'Resource Binding',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description: 'Binds a discovered resource deposit to the deity\'s divine will, establishing a sustained extraction pipeline that generates essence income each tick. The claim is active as long as the binding holds and rivals do not seize control. A resource node under divine claim produces more reliably than unbound deposits.',
    reach: 'gold',
    crudType: 'update',
    scale: 'local',
    steps: [{
      reach: 'gold',
      duration: { min: 2, max: 3 },
      difficulty: 0.25,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 3,
    actorAffinities: ['ascendant'],
    targetCategories: ['hex'],
    narrativeLayer: 'land',
    durationMode: 'sustained',
    controlSpec: {
      perTickCost: { matter: 0.2 },
      // THR-1969 — the fallback for a good with no class; the pay is the claimed good's
      // sphere × CLAIM_RESOURCE_BASE_INCOME × its stock tier (`claimedGoodIncome`).
      perTickIncome: { matter: 0.5 },
      incomeFrom: 'claimed_good',
      contestPrerequisites: {
        usurp: { reach: { domain: 'gold', minTier: 2 } },
        destroy: { reach: { domain: 'stone', minTier: 1 } },
      },
      narrativeTemplates: {
        established: 'you bind the discovered resource deposit to your divine will',
        active: 'the resource flows steadily — essence income generated each tick',
        lapsed: 'the binding breaks; the resource deposit returns to its natural state',
        usurped: 'a rival has claimed your resource deposit',
        destroyed: 'the resource deposit is scattered, useless to anyone',
      },
    },
    motivations: ['sacrifice_survival', 'courage_prudence'],
    narrativeTemplates: {
      initiation: 'reaches into the discovered resource deposit and begins binding it to divine purpose',
      success: 'the resource is claimed — a sustained flow of essence begins',
      failure: 'the resource resists binding; perhaps it was already claimed or the deposit is too diffuse',
    },
  },

  // ─── TB-048: Soul Control Templates ───────────────────────────────────────

  {
    id: 'hex.anchor_sphere',
    progression: { tier: 3, offer: 'market', generic: false, pricedIn: 'energy', flags: ['flows', 'merge'] },
    name: 'Anchor the Sphere',
    spellName: 'Sphere Anchoring',
    rarityTier: 3,
    intrinsicTier: 'story_beat',
    description: 'Drives divine will into the magical substrate of a hex, anchoring the dominant sphere in place against natural drift and rival interference. As long as the anchor holds, the sphere influence cannot shift and competing Shift Dominion attempts are blocked. The anchor requires sustained spirit essence to maintain its grip on the flow.',
    reach: 'veil',
    crudType: 'update',
    scale: 'regional',
    steps: [{
      reach: 'veil',
      duration: { min: 3, max: 5 },
      difficulty: 0.45,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 6,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'energy', // THR-2087: an energy-priced card grows energy
    targetCategories: ['hex'],
    narrativeLayer: 'soul',
    durationMode: 'sustained',
    controlSpec: {
      perTickCost: { spirit: 0.5 },
      sustainThreshold: { field: 'divineInfluence', target: 'hex', operator: '>=', value: 0.3 },
      contestPrerequisites: {
        usurp: { reach: { domain: 'veil', minTier: 3 } },
        destroy: { reach: { domain: 'veil', minTier: 2 } },
      },
      narrativeTemplates: {
        established: 'the dominant sphere is locked in place by divine will',
        active: 'the sphere anchor holds — influence cannot drift, rival Shift Dominion is blocked',
        lapsed: 'the anchor snaps; the sphere influence begins to drift freely again',
        usurped: 'a rival has seized your sphere anchor, bending the local magic to their will',
        destroyed: 'the sphere anchor is shattered — a sudden release of pent-up magical energy',
      },
    },
    motivations: ['tradition_novelty', 'sacrifice_survival'],
    narrativeTemplates: {
      initiation: 'drives divine will into the magical substrate, anchoring the dominant sphere in place',
      success: 'the sphere is anchored — a sustained lock that prevents drift and resists rival interference',
      failure: 'the sphere influence is too turbulent to anchor; the currents resist being pinned',
    },
  },
  {
    id: 'hex.tap_source',
    progression: { tier: 2, offer: 'gift', giftBy: 'milestone', generic: true },
    name: 'Tap the Source',
    spellName: 'Source Tapping',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description: 'Weaves a sustained siphon into a sphere-aligned source node, drawing essence from the concentrated flow continuously as long as the connection holds. The income generated exceeds the maintenance cost, making the tap a net positive investment that compounds over time. Rivals who discover the siphon may attempt to seize or destroy the source.',
    reach: 'veil',
    crudType: 'update',
    scale: 'regional',
    steps: [{
      reach: 'veil',
      duration: { min: 2, max: 4 },
      difficulty: 0.35,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 4,
    actorAffinities: ['ascendant'],
    targetCategories: ['hex'],
    narrativeLayer: 'soul',
    durationMode: 'sustained',
    controlSpec: {
      perTickCost: { spirit: 0.2 },
      perTickIncome: { spirit: 0.8 },
      contestPrerequisites: {
        usurp: { reach: { domain: 'veil', minTier: 2 }, sphere: { name: 'spirit', relation: 'aligned' } },
        destroy: { reach: { domain: 'iron', minTier: 2 } },
      },
      narrativeTemplates: {
        established: 'you tap into the sphere-aligned source, siphoning its essence',
        active: 'essence flows steadily from the source — the canonical income-generating effect',
        lapsed: 'the siphon breaks; the source seals itself against further tapping',
        usurped: 'a rival has seized your essence source — they now drink from your well',
        destroyed: 'the source is disrupted — essence scatters into the earth, lost to all',
      },
    },
    motivations: ['sacrifice_survival', 'courage_prudence'],
    narrativeTemplates: {
      initiation: 'reaches into the sphere-aligned source and begins weaving a sustained siphon',
      success: 'the siphon takes hold — a steady flow of essence begins, more than the cost to maintain it',
      failure: 'the source resists tapping; the essence flows are too deep or too chaotic to capture',
    },
  },
  {
    id: 'hex.attune_thread',
    progression: { tier: 2, offer: 'gift', giftBy: 'rung', generic: true },
    name: 'Attune Thread',
    spellName: 'Thread Attunement',
    rarityTier: 2,
    intrinsicTier: 'background',
    description: 'Attunes the divine thread connecting the deity to a threaded agent so that it vibrates with sphere-sensing capability, granting passive awareness of sphere currents wherever the mortal travels. The attuned agent becomes an unwitting sensor reporting the magical landscape of every hex they enter. The attunement is severed if the thread itself is destroyed.',
    reach: 'eye',
    crudType: 'update',
    scale: 'personal',
    steps: [{
      reach: 'eye',
      duration: { min: 1, max: 2 },
      difficulty: 0.20,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 2,
    actorAffinities: ['ascendant'],
    targetCategories: ['hex'],
    narrativeLayer: 'soul',
    durationMode: 'sustained',
    controlSpec: {
      perTickCost: { spirit: 0.15 },
      contestPrerequisites: {
        destroy: { reach: { domain: 'veil', minTier: 2 } },
      },
      narrativeTemplates: {
        established: 'the thread vibrates with sphere-sensing — passive perception flows through your agent',
        active: 'wherever the threaded agent walks, the spheres reveal themselves to your sight',
        lapsed: 'the attunement fades; the thread returns to its natural state',
        destroyed: 'the attunement is violently severed — the thread shudders but holds',
      },
    },
    motivations: ['courage_prudence'],
    narrativeTemplates: {
      initiation: 'attunes the divine thread to the ambient sphere currents',
      success: 'the thread hums with sphere awareness — passive sensing activated through your agent',
      failure: 'the thread cannot carry the additional signal; the attunement fails',
    },
  },
  {
    id: 'hex.channel_current',
    progression: { tier: 3, offer: 'market', generic: false, pricedIn: 'energy', flags: ['flows', 'merge'] },
    name: 'Channel the Current',
    spellName: 'Current Channeling',
    rarityTier: 3,
    intrinsicTier: 'story_beat',
    description: 'Bends the sphere currents flowing through adjacent hexes, redirecting their flow toward a specific territory and increasing its magical saturation over time. The sustained channel creates a growing concentration of divine influence that raises the territory\'s sphere score above what natural flow would produce. Rival divine action can seize or shatter the channel entirely.',
    reach: 'veil',
    crudType: 'update',
    scale: 'regional',
    steps: [{
      reach: 'veil',
      duration: { min: 2, max: 4 },
      difficulty: 0.40,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 5,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'energy', // THR-2087: an energy-priced card grows energy
    targetCategories: ['hex'],
    narrativeLayer: 'soul',
    durationMode: 'sustained',
    controlSpec: {
      perTickCost: { spirit: 0.4 },
      perTickMutations: [{ field: 'divineInfluence', delta: 0.03, source: 'hex.channel_current' }],
      contestPrerequisites: {
        usurp: { reach: { domain: 'veil', minTier: 3 } },
        destroy: { reach: { domain: 'veil', minTier: 2 } },
      },
      narrativeTemplates: {
        established: 'sphere currents are redirected — influence flows from adjacent hexes toward this one',
        active: 'the current channel holds — sustained sphere flow redirection',
        lapsed: 'the channel collapses; sphere currents resume their natural flow',
        usurped: 'a rival seizes your current channel, redirecting the flow to serve their purposes',
        destroyed: 'the channel is shattered — a burst of magical energy dissipates harmlessly',
      },
    },
    motivations: ['tradition_novelty', 'preservation_transformation'],
    narrativeTemplates: {
      initiation: 'reaches into the sphere currents and begins bending their flow',
      success: 'the currents obey — a sustained redirection of sphere influence from adjacent hexes',
      failure: 'the currents are too strong to redirect; the channel cannot form',
    },
  },

  // ─── TB-048: People Control Templates ─────────────────────────────────────

  {
    id: 'hex.shepherd_flock',
    progression: { tier: 3, offer: 'market', generic: false },
    name: 'Shepherd the Flock',
    spellName: 'Flock Shepherding',
    rarityTier: 3,
    intrinsicTier: 'story_beat',
    description: 'Extends sustained divine presence over the people of a territory, applying constant gentle pressure that draws mortal hearts toward worship of the deity\'s sphere. The conversion pressure accumulates over time, gradually shifting agent devotion and cultural alignment. The shepherd must maintain the effort or the flock drifts back toward independence.',
    reach: 'heart',
    crudType: 'update',
    scale: 'regional',
    steps: [{
      reach: 'heart',
      duration: { min: 2, max: 4 },
      difficulty: 0.35,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 5,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'spirit',
    targetCategories: ['hex'],
    narrativeLayer: 'people',
    durationMode: 'sustained',
    controlSpec: {
      perTickCost: { spirit: 0.5 },
      contestPrerequisites: {
        usurp: { reach: { domain: 'heart', minTier: 2 }, sphere: { name: 'spirit', relation: 'aligned' } },
        destroy: { reach: { domain: 'shadow', minTier: 2 } },
      },
      narrativeTemplates: {
        established: 'your divine presence weighs upon the hearts of the people',
        active: 'sustained conversion pressure — agents drift toward worship of your sphere',
        lapsed: 'the pressure lifts; the people are free to follow their own inclinations',
        usurped: 'a rival shepherd claims your flock — their sphere now calls to these hearts',
        destroyed: 'the divine call is silenced — the people scatter from the broken covenant',
      },
    },
    motivations: ['preservation_transformation', 'mercy_ruthlessness'],
    narrativeTemplates: {
      initiation: 'begins extending sustained divine attention over the people of this hex',
      success: 'the flock responds — a sustained pressure that draws mortal hearts toward worship',
      failure: 'the people are too independent or too devoted to another to be shepherded',
    },
  },
  {
    id: 'hex.install_champion',
    progression: { tier: 4, offer: 'market', generic: false, pricedIn: 'order' },
    name: 'Install a Champion',
    spellName: 'Champion Installation',
    rarityTier: 4,
    intrinsicTier: 'story_beat',
    description: 'Elevates a chosen agent to faction leadership through sustained divine backing, providing them with the political support and aura of authority needed to hold a difficult position. The champion remains in power as long as the divine support continues and rivals do not mount a successful coup. Abandoning the champion triggers betrayal or deposition.',
    reach: 'shadow',
    crudType: 'update',
    scale: 'personal',
    steps: [{
      reach: 'shadow',
      duration: { min: 3, max: 5 },
      difficulty: 0.45,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 7,
    actorAffinities: ['ascendant'],
    targetCategories: ['hex'],
    narrativeLayer: 'people',
    durationMode: 'sustained',
    controlSpec: {
      perTickCost: { spirit: 0.6 },
      contestPrerequisites: {
        usurp: { reach: { domain: 'shadow', minTier: 3 } },
        destroy: { reach: { domain: 'iron', minTier: 2 } },
      },
      narrativeTemplates: {
        established: 'your chosen agent rises to faction leadership, empowered by divine mandate',
        active: 'the champion holds their position — neglect risks betrayal',
        lapsed: 'the champion is abandoned by divine support — betrayal or deposition follows',
        usurped: 'a rival elevates their own champion, displacing yours',
        destroyed: 'the champion is struck down — the faction falls into disarray',
      },
    },
    motivations: ['preservation_transformation', 'sacrifice_survival'],
    narrativeTemplates: {
      initiation: 'reaches into the political web and begins elevating a chosen agent to leadership',
      success: 'the champion is installed — sustained divine backing holds them in power',
      failure: 'the faction rejects the outsider; the installation is rebuffed',
    },
  },
  {
    id: 'hex.strengthen_thread',
    progression: { tier: 2, offer: 'gift', giftBy: 'rung', generic: true },
    name: 'Strengthen Thread',
    spellName: 'Thread Strengthening',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description: 'Pours sustained divine energy through the thread connecting the deity to an agent, amplifying their capabilities in a flexible reach domain. The enhanced agent performs beyond their normal limits as long as the divine energy flows. The thread returns to its natural state when the enhancement lapses or is forcibly severed.',
    reach: 'heart',
    crudType: 'update',
    scale: 'personal',
    steps: [{
      reach: 'heart',
      duration: { min: 1, max: 2 },
      difficulty: 0.20,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 3,
    actorAffinities: ['ascendant'],
    targetCategories: ['hex'],
    narrativeLayer: 'people',
    durationMode: 'sustained',
    controlSpec: {
      perTickCost: { spirit: 0.2 },
      contestPrerequisites: {
        destroy: { reach: { domain: 'veil', minTier: 2 } },
      },
      narrativeTemplates: {
        established: 'the thread thrums with enhanced divine power — your agent grows stronger',
        active: 'sustained thread enhancement — the mortal gains capability in a flexible reach',
        lapsed: 'the enhancement fades; the thread thins back to its natural strength',
        destroyed: 'the thread enhancement is ripped away — painful but the thread survives',
      },
    },
    motivations: ['sacrifice_survival', 'mercy_ruthlessness'],
    narrativeTemplates: {
      initiation: 'pours sustained divine energy through the thread, enhancing {actor}',
      success: 'the thread strengthens — sustained reach boost for the threaded agent',
      failure: 'the thread cannot carry more power; the enhancement fails to take hold',
    },
  },
  {
    id: 'hex.impose_decree',
    progression: { tier: 3, offer: 'market', generic: false, pricedIn: 'order' },
    name: 'Impose Decree',
    spellName: 'Divine Decree',
    rarityTier: 3,
    intrinsicTier: 'story_beat',
    description: 'Inscribes a divine behavioral constraint upon the fabric of a territory, establishing a law that agents within it feel compelled to obey as long as the decree holds. Highly independent agents resist the constraint, but most mortals comply with the behavioral directive without understanding its divine origin. A counter-decree from a rival divine can replace or nullify the original.',
    reach: 'shadow',
    crudType: 'update',
    scale: 'regional',
    steps: [{
      reach: 'shadow',
      duration: { min: 2, max: 4 },
      difficulty: 0.40,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 5,
    actorAffinities: ['ascendant'],
    targetCategories: ['hex'],
    narrativeLayer: 'people',
    durationMode: 'sustained',
    controlSpec: {
      perTickCost: { spirit: 0.4 },
      contestPrerequisites: {
        usurp: { reach: { domain: 'shadow', minTier: 3 } },
        destroy: { reach: { domain: 'heart', minTier: 2 } },
      },
      narrativeTemplates: {
        established: 'a divine decree is imposed — a behavioral constraint on all agents at this hex',
        active: 'the decree holds — high-independence agents resist, but most comply',
        lapsed: 'the decree loses force; the people return to their natural behaviors',
        usurped: 'a rival issues a counter-decree, replacing your law with their own',
        destroyed: 'the decree is broken — the people celebrate their liberation',
      },
    },
    motivations: ['preservation_transformation', 'tradition_novelty'],
    narrativeTemplates: {
      initiation: 'inscribes a divine decree upon the fabric of this place',
      success: 'the decree takes hold — a sustained behavioral constraint on all agents at this hex',
      failure: 'the people are too willful; the decree is ignored before it can take root',
    },
  },

  // ─── TB-048: Ruins Control Templates ──────────────────────────────────────

  {
    id: 'hex.bind_echoes',
    progression: { tier: 3, offer: 'market', generic: false, pricedIn: 'time', flags: ['ruins'] },
    name: 'Bind the Echoes',
    spellName: 'Echo Binding',
    rarityTier: 3,
    intrinsicTier: 'story_beat',
    description: 'Reaches into the ancient echoes saturating a ruined site and binds them to the deity\'s will, transforming the ruins into a sustained node of divine influence. Bound echoes resist rival interference and generate ongoing divine presence benefits while the binding holds. The echoes of the past break free when the binding is shattered or lapses from neglect.',
    reach: 'veil',
    crudType: 'update',
    scale: 'regional',
    steps: [{
      reach: 'veil',
      duration: { min: 3, max: 5 },
      difficulty: 0.40,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 5,
    actorAffinities: ['ascendant'],
    targetCategories: ['hex'],
    narrativeLayer: 'ruins',
    durationMode: 'sustained',
    controlSpec: {
      perTickCost: { spirit: 0.3 },
      perTickMutations: [{ field: 'divineInfluence', delta: 0.01, source: 'hex.bind_echoes' }],
      contestPrerequisites: {
        usurp: { reach: { domain: 'veil', minTier: 2 } },
        destroy: { reach: { domain: 'iron', minTier: 2 } },
      },
      narrativeTemplates: {
        established: 'the echoes of the past are bound to your will — the ruins become your influence node',
        active: 'the binding holds — rival interference is resisted, elder magic tapping is enabled',
        lapsed: 'the echoes break free; the ruins return to their wild, unbound state',
        usurped: 'a rival claims the echoes — the ruins answer to a new master',
        destroyed: 'the binding is shattered — the echoes scatter into silence',
      },
    },
    motivations: ['tradition_novelty', 'sacrifice_survival'],
    narrativeTemplates: {
      initiation: 'reaches into the ancient echoes and begins binding them to divine purpose',
      success: 'the echoes are bound — the ruins become a node of your sustained influence',
      failure: 'the echoes resist binding; the past refuses to serve the present',
    },
  },
  {
    id: 'hex.compel_exploration',
    progression: { tier: 2, offer: 'market', generic: false, flags: ['ruins'] },
    name: 'Compel Exploration',
    spellName: 'Exploration Compulsion',
    rarityTier: 2,
    intrinsicTier: 'background',
    description: 'Weaves a sustained compulsion into the divine threads of nearby agents, creating an irresistible drive to seek out and explore ruins in the surrounding area. The compelled agents pursue this goal with unusual persistence, overriding competing ambitions for as long as the compulsion holds. Strong-willed individuals may shake off the compulsion faster than expected.',
    reach: 'eye',
    crudType: 'update',
    scale: 'regional',
    steps: [{
      reach: 'eye',
      duration: { min: 1, max: 3 },
      difficulty: 0.30,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 4,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'mind',
    targetCategories: ['hex'],
    narrativeLayer: 'ruins',
    durationMode: 'sustained',
    controlSpec: {
      perTickCost: { mind: 0.4 },
      contestPrerequisites: {
        destroy: { reach: { domain: 'heart', minTier: 2 } },
      },
      narrativeTemplates: {
        established: 'a sustained divine compulsion draws threaded agents toward the ruins',
        active: 'the compulsion holds — threaded agents feel an irresistible pull to explore',
        lapsed: 'the compulsion fades; agents are free to pursue their own ambitions',
        destroyed: 'the compulsion is broken — agents shake off the divine obsession',
      },
    },
    motivations: ['courage_prudence', 'tradition_novelty'],
    narrativeTemplates: {
      initiation: 'begins weaving a sustained compulsion into the threads of nearby agents',
      success: 'the compulsion takes hold — threaded agents are drawn to seek ruins in this area',
      failure: 'the agents are too strong-willed; the compulsion cannot find purchase',
    },
  },
  {
    id: 'hex.seal_tomb',
    progression: { tier: 2, offer: 'market', generic: false, pricedIn: 'order', flags: ['ruins'] },
    name: 'Seal the Tomb',
    spellName: 'Tomb Sealing',
    rarityTier: 3,
    intrinsicTier: 'background',
    description: 'Inscribes sealing wards across every entry point to a ruined site, establishing a divine barrier that prevents all interaction with the ruins while the seal holds. The denial is inexpensive to maintain and effective as a strategic play to keep the ruins inaccessible to rivals. The seal also blocks the deity\'s own agents from entering, requiring careful timing.',
    reach: 'shadow',
    crudType: 'update',
    scale: 'regional',
    steps: [{
      reach: 'shadow',
      duration: { min: 2, max: 3 },
      difficulty: 0.25,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 3,
    actorAffinities: ['ascendant'],
    targetCategories: ['hex'],
    narrativeLayer: 'ruins',
    durationMode: 'sustained',
    controlSpec: {
      perTickCost: { spirit: 0.2 },
      contestPrerequisites: {
        destroy: { reach: { domain: 'stone', minTier: 2 } },
      },
      narrativeTemplates: {
        established: 'divine seals lock the ruins — nobody enters, including you',
        active: 'the seal holds — a cheap denial play preventing all interaction',
        lapsed: 'the seals crack open; the ruins are accessible once more',
        destroyed: 'the seals are broken — the ruins stand open and exposed',
      },
    },
    motivations: ['courage_prudence', 'mercy_ruthlessness'],
    narrativeTemplates: {
      initiation: 'inscribes sealing wards across the entrance to the ruins',
      success: 'the tomb is sealed — nobody may interact with these ruins while the seal holds',
      failure: 'the ruins are too vast or too old to seal; the wards cannot encompass them',
    },
  },
  {
    id: 'hex.ward_against_deep',
    progression: { tier: 2, offer: 'market', generic: false, flags: ['ruins'] },
    name: 'Ward Against the Deep',
    spellName: 'Delver\'s Ward',
    rarityTier: 3,
    intrinsicTier: 'shaping',
    description: 'Weaves a protective ward around an agent who is venturing into dangerous ruins, wrapping them in sustained divine protection against the elder-magic dangers lurking within. Encounter difficulty in the ruins is reduced for the warded agent as long as the divine protection holds. The ward is torn apart by sufficiently ancient or powerful forces in the deep.',
    reach: 'veil',
    crudType: 'update',
    scale: 'personal',
    steps: [{
      reach: 'veil',
      duration: { min: 2, max: 3 },
      difficulty: 0.30,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 4,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'spirit',
    targetCategories: ['hex'],
    narrativeLayer: 'ruins',
    durationMode: 'sustained',
    controlSpec: {
      perTickCost: { spirit: 0.5 },
      contestPrerequisites: {
        destroy: { reach: { domain: 'veil', minTier: 3 } },
      },
      narrativeTemplates: {
        established: 'a divine ward wraps around the exploring agent — protection against elder-magic dangers',
        active: 'the ward holds — encounter danger in ruins is reduced for the protected agent',
        lapsed: 'the ward fades; the mortal is exposed to the full danger of the deep',
        destroyed: 'the ward is torn apart — the mortal feels the cold of the deep rush in',
      },
    },
    motivations: ['mercy_ruthlessness', 'sacrifice_survival'],
    narrativeTemplates: {
      initiation: 'weaves a protective ward around an agent exploring dangerous ruins',
      success: 'the ward activates — sustained divine protection reducing elder-magic encounter danger',
      failure: 'the deep is too powerful here; the ward cannot form against such ancient forces',
    },
  },

  // ─── Undertaking Divine Actions (THR-51; retargeted onto undertakings, THR-1292 §3) ──

  {
    id: 'action.undertaking.inspire',
    progression: { tier: 2, offer: 'market', generic: false },
    name: 'Inspire Undertaking',
    spellName: 'Divine Inspiration',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description: 'Breathe divine conviction into a mortal at work. Their next checkpoint rolls easier. One nudge, one roll — consumed on use.',
    reach: 'heart',
    crudType: 'update',
    scale: 'personal',
    steps: [{
      reach: 'heart',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [{
        op: 'update_node',
        nodeId: '$target',
        changes: { undertakingInspireBonus: UNDERTAKING_INSPIRE_MODIFIER },
      }],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 12,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'spirit',
    motivations: ['loyalty_ambition', 'sacrifice_survival'],
    targetCategories: ['actor'],
    narrativeTemplates: {
      initiation: 'kindles a divine spark of purpose in a mortal already at work',
      success: 'the mortal\'s eyes catch fire — the next hard moment will come easier',
      failure: 'the spark finds no purchase in this weary soul',
    },
  },

  {
    id: 'action.undertaking.sabotage',
    progression: { tier: 2, offer: 'market', generic: false },
    name: 'Sabotage Undertaking',
    spellName: 'Divine Interference',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description: 'Whisper doubt into an undertaking in progress. Its next checkpoint rolls harder — a halt it would have survived may now stick.',
    reach: 'shadow',
    crudType: 'update',
    scale: 'personal',
    steps: [{
      reach: 'shadow',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [{
        op: 'update_node',
        nodeId: '$target',
        changes: { undertakingSabotaged: true },
      }],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 10,
    actorAffinities: ['ascendant'],
    sphereAffinity: 'entropy',
    motivations: ['honesty_cunning', 'mercy_ruthlessness'],
    targetCategories: ['actor'],
    narrativeTemplates: {
      initiation: 'breathes invisible doubt into the threads of a mortal\'s ambition',
      success: 'something goes wrong — the work will face a reckoning at its next milestone',
      failure: 'the sabotage finds no grip — the mortal\'s resolve is too strong',
    },
  },
];

// ─── Revelation Action Card Templates ─────────────────────────────
//
// Divine actions targeting actor (agent) nodes to deliberately discover
// agent information through the revelation system.
// targetCategories: ['actor'] — only appears in ActionDrawer when an agent is targeted.
// On completion, revelationAction field routes to resolveRevelationAction().

const REVELATION_ACTION_TEMPLATES: UnifiedActionTemplate[] = [
  {
    id: 'observe_agent',
    progression: { tier: 1, offer: 'gift', giftBy: 'spine', generic: true },
    name: 'Observe',
    spellName: 'Piercing Gaze',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Focuses divine sight upon a mortal to read the surface layer of their capabilities and current situation with clarity. A glimpse of what this individual can truly do becomes available, cutting through the ambiguity of casual observation. The gaze is quick and efficient, suited to initial assessment rather than deep understanding.',
    reach: 'eye',
    crudType: 'read',
    scale: 'cosmic',
    steps: [{
      reach: 'eye',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 5,
    actorAffinities: ['ascendant'],
    targetCategories: ['actor'],
    revelationAction: 'observe',
    motivations: ['honesty_cunning', 'courage_prudence'],
    narrativeTemplates: {
      initiation: 'focuses divine sight on this mortal, reading the truth of their capabilities',
      success: 'divine sight pierces through — a glimpse of what this mortal can truly do',
      failure: 'the mortal\'s nature eludes the divine gaze',
    },
  },
  {
    id: 'scry_agent',
    progression: { tier: 3, offer: 'market', generic: true },
    name: 'Scry',
    spellName: 'Far Sight',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description: 'Bends sustained divine attention upon a mortal, peeling back every layer of concealment until all capabilities, connections, and hidden nature stand fully revealed. The comprehensive picture that emerges leaves little about the subject unknown to a god with patience enough to look. The effort is significant but the knowledge gained is thorough.',
    reach: 'eye',
    crudType: 'read',
    scale: 'cosmic',
    steps: [{
      reach: 'eye',
      duration: { min: 2, max: 2 },
      difficulty: 0.0,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 15,
    actorAffinities: ['ascendant'],
    targetCategories: ['actor'],
    revelationAction: 'scry',
    motivations: ['honesty_cunning', 'loyalty_ambition'],
    narrativeTemplates: {
      initiation: 'pierces the veil around this mortal, bending all divine sight inward',
      success: 'the veil parts completely — all capabilities and connections stand revealed',
      failure: 'even sustained divine scrutiny cannot fully penetrate this mortal\'s nature',
    },
  },
  {
    id: 'whisper_insight',
    progression: { tier: 2, offer: 'market', generic: false, pricedIn: 'spirit' },
    name: 'Whisper Insight',
    spellName: 'Illuminating Whisper',
    rarityTier: 2,
    intrinsicTier: 'background',
    description: 'Sends a whisper into the mortal\'s inner world, touching the deepest values and motivations that define who they are and what they truly want. The truth that surfaces reveals not what the person does but what they care about, providing a window into their decision-making from the inside. Closed or defended minds hold their inner world private against the whisper.',
    reach: 'veil',
    crudType: 'read',
    scale: 'cosmic',
    steps: [{
      reach: 'veil',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 5,
    actorAffinities: ['ascendant'],
    targetCategories: ['actor'],
    revelationAction: 'whisper_insight',
    motivations: ['mercy_ruthlessness', 'honesty_cunning'],
    narrativeTemplates: {
      initiation: 'sends a whisper into the mortal mind, touching what they truly value',
      success: 'a truth surfaces — what this person holds dear whispers back through the connection',
      failure: 'the mortal\'s inner world remains closed, the whisper unheard',
    },
  },
  {
    id: 'dream_sending',
    progression: { tier: 3, offer: 'market', generic: false },
    name: 'Dream Sending',
    spellName: 'Prophetic Dream',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description: 'Visits a mortal in their dreams and draws out the ambitions, fears, and driving obsessions that shape their waking life, reading them like an open book from within the dreaming mind. Deep psychological truths surface like shapes rising from dark water, legible to a patient divine observer. A dreamscape that actively resists intrusion reveals only fragments before forcing the deity out.',
    reach: 'star',
    crudType: 'read',
    scale: 'cosmic',
    steps: [{
      reach: 'star',
      duration: { min: 2, max: 2 },
      difficulty: 0.0,
      onSuccess: [],
      onFailure: [],
      failBehavior: 'fail_action',
    }],
    apCost: 1,
    essenceCost: 15,
    actorAffinities: ['ascendant'],
    targetCategories: ['actor'],
    revelationAction: 'dream_sending',
    sphereAffinity: 'mind',
    motivations: ['mercy_ruthlessness', 'loyalty_ambition'],
    narrativeTemplates: {
      initiation: 'visits this mortal in their dreams, drawing out what drives and haunts them',
      success: 'the dream opens — ambitions and fears surface like shapes from deep water',
      failure: 'the mortal\'s dreamscape resists intrusion; they wake remembering nothing',
    },
  },
];

// ─── Thread Creation Action Templates ─────────────────────────────
//
// Divine actions allowing the player (Ascendant) to establish thread edges to
// non-agent entities: locations, factions, armies, and artifacts.
// Each template uses add_edge GraphOp to create an edge with edgeType 'thread'.
//
// actorAffinities: ['ascendant'] — only available to the player.
// targetCategories: varies by template — controls which node types show these in ActionDrawer.
// NOTE: establishedTick in edge properties is set to 0 (static) — the graphOpExecutor
// does not currently interpolate tick values into add_edge properties. The real tick is
// captured by the resolution pipeline if needed. Acceptable for tier-1 thread tracking.

export const THREAD_CREATION_TEMPLATES: UnifiedActionTemplate[] = [
  {
    id: 'bind_thread_location',
    progression: { tier: 1, offer: 'gift', giftBy: 'spine', generic: true },
    name: 'Bind Thread — Location',
    spellName: 'Place Thread',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Extends a thread of divine awareness to a location, binding the place\'s fate to the deity\'s attention and enabling ongoing observation and action at a distance. The thread carries information about events at the location back to the deity continuously. Without the thread, divine actions at this location remain blind to its evolving state.',
    reach: 'star',
    crudType: 'create',
    scale: 'cosmic',
    steps: [{
      reach: 'star',
      duration: { min: 1, max: 1 },
      difficulty: 0.2,
      onSuccess: [{
        op: 'add_edge',
        edgeType: 'thread',
        source: '$actor',
        target: '$target',
        properties: {
          tier: 1,
          ticksAtCurrentTier: 0,
          establishedTick: 0,
          totalEssenceSpent: 0,
          maintenanceCurrent: true,
          readBackstoryTier: 0,
          devotion: 0,
          courtPosition: null,
          attentionMode: 'auto_resolve',
        },
      }],
      onFailure: [],
      failBehavior: 'fail_action',
      narrativeTemplate: 'You extend a thread of divine awareness to {target}, binding its fate to your attention.',
    }],
    apCost: 0,
    essenceCost: 15,
    actorAffinities: ['ascendant'],
    targetCategories: ['location'],
    bypassRevelationGate: true,
    motivations: ['courage_prudence', 'sacrifice_survival'],
    narrativeTemplates: {
      initiation: 'extends a thread of divine awareness toward this place',
      success: 'the thread takes hold — this location is now bound to your divine attention',
      failure: 'the thread dissolves before it can anchor; the place remains beyond reach',
    },
  },
  {
    id: 'bind_thread_faction',
    progression: { tier: 3, offer: 'gift', giftBy: 'rung', generic: true },
    name: 'Bind Thread — Faction',
    spellName: 'Faction Thread',
    rarityTier: 2,
    intrinsicTier: 'background',
    description: 'Weaves a thread of divine influence toward a faction, drawing their collective ambitions and movements into the deity\'s sphere of awareness. The thread enables monitoring of the faction\'s activities and unlocks targeted divine actions against their members and operations. A faction\'s collective will can resist the initial binding if it is strong enough.',
    reach: 'star',
    crudType: 'create',
    scale: 'cosmic',
    steps: [{
      reach: 'star',
      duration: { min: 1, max: 1 },
      difficulty: 0.2,
      onSuccess: [{
        op: 'add_edge',
        edgeType: 'thread',
        source: '$actor',
        target: '$target',
        properties: {
          tier: 1,
          ticksAtCurrentTier: 0,
          establishedTick: 0,
          totalEssenceSpent: 0,
          maintenanceCurrent: true,
          readBackstoryTier: 0,
          devotion: 0,
          courtPosition: null,
          attentionMode: 'auto_resolve',
        },
      }],
      onFailure: [],
      failBehavior: 'fail_action',
      narrativeTemplate: 'You weave a thread of divine influence toward {target}, drawing the faction into your sphere of attention.',
    }],
    apCost: 0,
    essenceCost: 20,
    actorAffinities: ['ascendant'],
    targetCategories: ['actor'],
    targetSubtypes: ['faction'],
    bypassRevelationGate: true,
    motivations: ['loyalty_ambition', 'preservation_transformation'],
    narrativeTemplates: {
      initiation: 'weaves a thread of divine influence toward this faction',
      success: 'a thread of fate coils around the faction — their ambitions are now within your sight',
      failure: 'the faction\'s collective will resists the divine thread; it unravels before binding',
    },
  },
  {
    id: 'bind_thread_army',
    progression: { tier: 3, offer: 'gift', giftBy: 'rung', generic: true },
    name: 'Bind Thread — Army',
    spellName: 'Army Thread',
    rarityTier: 2,
    intrinsicTier: 'background',
    description: 'Casts a thread of awareness over a marching host, following the army\'s movements and activities as they cross the land. The thread enables the deity to track the army\'s current position and state without relying on mortal intelligence networks. Armies that move quickly across territory can sometimes pull the thread taut before it anchors fully.',
    reach: 'star',
    crudType: 'create',
    scale: 'cosmic',
    steps: [{
      reach: 'star',
      duration: { min: 1, max: 1 },
      difficulty: 0.2,
      onSuccess: [{
        op: 'add_edge',
        edgeType: 'thread',
        source: '$actor',
        target: '$target',
        properties: {
          tier: 1,
          ticksAtCurrentTier: 0,
          establishedTick: 0,
          totalEssenceSpent: 0,
          maintenanceCurrent: true,
          readBackstoryTier: 0,
          devotion: 0,
          courtPosition: null,
          attentionMode: 'auto_resolve',
        },
      }],
      onFailure: [],
      failBehavior: 'fail_action',
      narrativeTemplate: 'You cast a thread of awareness over {target}, following the army as it marches.',
    }],
    apCost: 0,
    essenceCost: 15,
    actorAffinities: ['ascendant'],
    targetCategories: ['actor'],
    // Narrow 'group' subtype to actors that are actually armies - they carry
    // an armyState property bag (guilds are also 'group' subtype but have no armyState).
    // See Gate 3b (requiredNodeProperties) in src/engine/targetActions.ts.
    targetSubtypes: ['group'],
    requiredNodeProperties: { armyState: undefined },
    bypassRevelationGate: true,
    motivations: ['courage_prudence', 'sacrifice_survival'],
    narrativeTemplates: {
      initiation: 'casts a thread of awareness across the marching host',
      success: 'the thread trails after the army — their movements are now a part of your divine sight',
      failure: 'the thread cannot keep pace; the army marches beyond your reach',
    },
  },
  {
    id: 'bind_thread_artifact',
    progression: { tier: 4, offer: 'gift', giftBy: 'rung', generic: true },
    name: 'Bind Thread — Artifact',
    spellName: 'Artifact Thread',
    rarityTier: 3,
    intrinsicTier: 'background',
    description: 'Reaches out to an artifact and senses its sphere resonance, establishing a thread of cosmic awareness that links the object to the deity\'s divine sight. The thread follows the artifact wherever it travels, keeping the deity informed of its location and the nature of its bearer. Heavily shielded or inert artifacts resist the initial resonance reading.',
    reach: 'star',
    crudType: 'create',
    scale: 'cosmic',
    steps: [{
      reach: 'star',
      duration: { min: 1, max: 1 },
      difficulty: 0.2,
      onSuccess: [{
        op: 'add_edge',
        edgeType: 'thread',
        source: '$actor',
        target: '$target',
        properties: {
          tier: 1,
          ticksAtCurrentTier: 0,
          establishedTick: 0,
          totalEssenceSpent: 0,
          maintenanceCurrent: true,
          readBackstoryTier: 0,
          devotion: 0,
          courtPosition: null,
          attentionMode: 'auto_resolve',
        },
      }],
      onFailure: [],
      failBehavior: 'fail_action',
      narrativeTemplate: 'You bind a thread of divine attention to {target}, feeling the artifact pulse with recognition.',
    }],
    apCost: 0,
    essenceCost: 25,
    actorAffinities: ['ascendant'],
    targetCategories: ['artifact'],
    bypassRevelationGate: true,
    motivations: ['revelation_discretion', 'preservation_transformation'],
    narrativeTemplates: {
      initiation: 'reaches out to the artifact, sensing its sphere resonance',
      success: 'a thread of cosmic resonance links the artifact to your divine awareness',
      failure: 'the artifact\'s enchantment resists the divine thread; the connection frays',
    },
  },
  {
    id: 'bind_thread_agent',
    progression: { tier: 1, offer: 'gift', giftBy: 'spine', generic: true },
    name: 'Bind Thread — Agent',
    spellName: 'Mortal Thread',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Reaches out to a mortal and draws a slender thread of divine attention through the veil between worlds, anchoring the mortal to the deity\'s awareness. The mortal feels nothing — a faint warmth, perhaps, quickly forgotten. The thread is delicate but real, carrying the shape of their fate back to divine sight and opening the path for deeper intervention.',
    reach: 'star',
    crudType: 'create',
    scale: 'cosmic',
    steps: [{
      reach: 'star',
      duration: { min: 1, max: 1 },
      difficulty: 0.2,
      onSuccess: [{
        op: 'add_edge',
        edgeType: 'thread',
        source: '$actor',
        target: '$target',
        properties: {
          tier: 1,
          ticksAtCurrentTier: 0,
          establishedTick: 0,
          totalEssenceSpent: 0,
          maintenanceCurrent: true,
          readBackstoryTier: 0,
          devotion: 0,
          // THR-1643: a mortal thread enters the court at 'watched' — the entry
          // tier of the attention model. `null` read as 'invisible' in
          // resolveEffectiveTier and phaseAttention, so the essence bought nothing.
          courtPosition: 'watched',
          attentionMode: 'auto_resolve',
        },
      }],
      onFailure: [],
      failBehavior: 'fail_action',
      narrativeTemplate: 'You draw a thread of divine attention to {target}, anchoring them at the edge of your awareness.',
    }],
    apCost: 0,
    essenceCost: 10,
    actorAffinities: ['ascendant'],
    targetCategories: ['actor'],
    targetSubtypes: ['individual'],
    bypassRevelationGate: true,
    motivations: ['loyalty_ambition', 'mercy_ruthlessness'],
    narrativeTemplates: {
      initiation: 'draws a slender thread of divine attention toward this mortal',
      success: 'the thread settles — this agent is now within your sight',
      failure: 'the thread finds no purchase; the mortal slips from your grasp',
    },
  },
  {
    id: 'bind_thread_agent_strong',
    progression: { tier: 4, offer: 'gift', giftBy: 'rung', generic: true },
    name: 'Bind Strong Thread — Agent',
    spellName: 'Strong Mortal Thread',
    rarityTier: 2,
    intrinsicTier: 'shaping',
    description: 'Pours sustained divine will into a mortal soul, forcing a deep thread through the veil and locking it at the level of Devoted connection from the moment of binding. The mortal may sense this one — a vivid dream, a strange conviction, a name on the tip of their tongue. The thread is thick and durable, but costs more to establish and demands more to maintain.',
    reach: 'star',
    crudType: 'create',
    scale: 'cosmic',
    steps: [{
      reach: 'star',
      duration: { min: 1, max: 2 },
      difficulty: 0.4,
      onSuccess: [{
        op: 'add_edge',
        edgeType: 'thread',
        source: '$actor',
        target: '$target',
        properties: {
          tier: 2,
          ticksAtCurrentTier: 0,
          establishedTick: 0,
          totalEssenceSpent: 0,
          maintenanceCurrent: true,
          readBackstoryTier: 0,
          devotion: 0,
          courtPosition: 'watched', // THR-1643 — see bind_thread_agent
          attentionMode: 'auto_resolve',
        },
      }],
      onFailure: [],
      failBehavior: 'fail_action',
      narrativeTemplate: 'You force a strong thread of divine will into {target}, binding their fate at the level of Devoted from the first moment.',
    }],
    apCost: 0,
    essenceCost: 25,
    actorAffinities: ['ascendant'],
    targetCategories: ['actor'],
    targetSubtypes: ['individual'],
    bypassRevelationGate: true,
    motivations: ['loyalty_ambition', 'sacrifice_survival'],
    narrativeTemplates: {
      initiation: 'forces a deep thread of divine will toward this mortal soul',
      success: 'a strong thread locks into place — this agent is Devoted, bound from the first moment',
      failure: 'the mortal\'s soul resists the deep binding; the thread cannot take hold at this strength',
    },
  },
];

// ─── Thread Management Templates (dormant / reactivate) ───────────

export const THREAD_MANAGEMENT_TEMPLATES: UnifiedActionTemplate[] = [
  {
    id: 'thread.dormant',
    progression: { tier: 1, offer: 'gift', giftBy: 'spine', generic: true },
    name: 'Dormant Thread',
    spellName: 'Dormant Thread',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Lets the divine thread go slack, withdrawing active attention from the mortal. The mortal fades from constant awareness — they will still exist and act, but their encounters no longer surface as tugs. Use when an agent needs no guidance for a time. The thread persists; reactivation is swift.',
    reach: 'star',
    crudType: 'update',
    scale: 'cosmic',
    steps: [{
      reach: 'star',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [{
        op: 'set_thread_courtposition',
        source: '$actor',
        target: '$target',
        changes: { courtPosition: 'dormant' },
      }],
      onFailure: [],
      failBehavior: 'fail_action',
      narrativeTemplate: 'The thread goes slack. {target} recedes from your active awareness.',
    }],
    apCost: 0,
    essenceCost: 0,
    actorAffinities: ['ascendant'],
    targetCategories: ['actor'],
    targetSubtypes: ['individual'],
    bypassRevelationGate: true,
    motivations: ['preservation_transformation', 'revelation_discretion'],
    narrativeTemplates: {
      initiation: 'lets the divine thread go slack',
      success: 'the thread quiets — this agent recedes from active attention',
      failure: 'the thread resists going dormant',
    },
  },
  {
    id: 'thread.reactivate',
    progression: { tier: 1, offer: 'gift', giftBy: 'spine', generic: true },
    name: 'Reactivate Thread',
    spellName: 'Reactivate Thread',
    rarityTier: 1,
    intrinsicTier: 'background',
    description: 'Pulls the slack thread taut again, restoring full attention to the mortal. Encounters will surface as tugs once more, and the mortal re-enters the normal curation queue.',
    reach: 'star',
    crudType: 'update',
    scale: 'cosmic',
    steps: [{
      reach: 'star',
      duration: { min: 1, max: 1 },
      difficulty: 0.0,
      onSuccess: [{
        op: 'set_thread_courtposition',
        source: '$actor',
        target: '$target',
        changes: { courtPosition: 'retinue' },
      }],
      onFailure: [],
      failBehavior: 'fail_action',
      narrativeTemplate: 'The thread pulls taut. {target} returns to full awareness.',
    }],
    apCost: 0,
    essenceCost: 0,
    actorAffinities: ['ascendant'],
    targetCategories: ['actor'],
    targetSubtypes: ['individual'],
    bypassRevelationGate: true,
    motivations: ['loyalty_ambition', 'preservation_transformation'],
    narrativeTemplates: {
      initiation: 'pulls the slack thread taut once more',
      success: 'the thread vibrates with restored awareness — this agent is fully present again',
      failure: 'the thread remains slack; {actor} cannot be drawn back to attention',
    },
  },
];

// ─── Unified Template Registry ────────────────────────────────────

/**
 * Apply the authored `ACTION_TECHNICAL_EFFECTS` overlay to one template.
 *
 * A template that declares its own `technicalEffect` wins outright — the overlay
 * fills gaps, it never overrides authored text.
 *
 * Named and shared (THR-1002) because it was previously inlined into the
 * `UNIFIED_ACTION_TEMPLATES` map alone, and `AGENT_INTERVENTION_TEMPLATES` —
 * assembled separately from the same source arrays — silently skipped it. Two
 * registries of the same templates disagreeing on a field is the drift this helper
 * exists to make impossible.
 */
function withTechnicalEffectOverlay(t: UnifiedActionTemplate): UnifiedActionTemplate {
  const authored = ACTION_TECHNICAL_EFFECTS[t.id];
  if (t.technicalEffect != null || !authored) return t;
  return { ...t, technicalEffect: authored };
}

/** Whether a template targets an individual mortal — the agent hand's own target (THR-1734). */
function targetsMortal(t: UnifiedActionTemplate): boolean {
  return (t.targetCategories ?? []).includes('actor')
    && (t.targetSubtypes ?? []).includes('individual');
}

/**
 * Templates surfaced on the agent action hand (THR-501).
 *
 * The legacy tier-based intervention wheel (`engine/wheel.ts::getAgentWheelSlots`) is
 * retired; the agent hand now draws its interventions from these unified templates via
 * `getTargetActionSlots`, so they pass the same unlock + sphere + reach + context filters
 * as every other action surface. Curated (not the full `UNIFIED_ACTION_TEMPLATES`) so the
 * divine action rail does not surface mortal guild/social encounter templates: the eight
 * divine interventions, revelation (observe), thread-creation cards, and the artifact-section
 * cards that target a mortal (THR-1734) only.
 */
export const AGENT_INTERVENTION_TEMPLATES: UnifiedActionTemplate[] = [
  ...DIVINE_ACTION_TEMPLATES,
  ...REVELATION_ACTION_TEMPLATES,
  ...THREAD_CREATION_TEMPLATES,
  // THR-1734: the artifact-section cards that target a mortal (Bestow Power, Teach a
  // Spell). They live beside Imbue for their unlock story, but the non-agent drawer is
  // the only surface that read that section, and it never focuses a mortal — so these
  // two were granted and never shown on the hand that is their only target.
  ...ATTACHMENT_ACTION_TEMPLATES.filter(targetsMortal),
  // THR-1002: through the same `ACTION_TECHNICAL_EFFECTS` overlay
  // `UNIFIED_ACTION_TEMPLATES` applies below. This assembly used to spread the raw
  // arrays, so 0 of these 44 carried a `technicalEffect` — and since the agent hand
  // is where most casts happen, the codex page for a divine verb had no mechanical
  // text and the drawer's Effect block (gated on that field) never rendered there at
  // all. The overlay was not missing, merely skipped; activating it is the fix, not
  // a second source of mechanical prose.
].map(withTechnicalEffectOverlay);

/**
 * All templates in unified format.
 * Migration functions are applied eagerly at module load time.
 */
const RAW_UNIFIED_ACTION_TEMPLATES: UnifiedActionTemplate[] = [
  ...ACTION_TEMPLATES.map(migrateActionTemplate),
  ...ENCOUNTER_TEMPLATES,
  ...DIVINE_ACTION_TEMPLATES,
  // THR-553: reach-gated content-only signatures (Gold/Shadow/Star/Eye/Heart-stub).
  ...REACH_SIGNATURE_CONTENT_TEMPLATES,
  ...LOCATION_ACTION_TEMPLATES,
  ...ATTACHMENT_ACTION_TEMPLATES,
  ...COMPANY_ACTION_TEMPLATES,
  ...SUBLOCATION_ACTION_TEMPLATES,
  ...HEX_ACTION_TEMPLATES,
  ...REVELATION_ACTION_TEMPLATES,
  ...THREAD_CREATION_TEMPLATES,
  ...THREAD_MANAGEMENT_TEMPLATES,
  ...NPC_ACTION_TEMPLATES,
  // Route events — banditry / toll / embargo from cargo manifests (THR-669)
  ...ROUTE_EVENT_ENCOUNTER_TEMPLATES,
  // Thieves guild — pre-migrated to UnifiedActionTemplate (THR-89)
  ...THIEVES_GUILD_ENCOUNTER_TEMPLATES,
  ...THIEVES_GUILD_SOCIAL_TEMPLATES,
  TG_JOIN_TEMPLATE,
  TG_PROMOTION_TEMPLATE,
  // Arcane Circle — pre-migrated to UnifiedActionTemplate (THR-91)
  ...ARCANE_CIRCLE_ENCOUNTER_TEMPLATES,
  ...ARCANE_CIRCLE_SOCIAL_TEMPLATES,
  AC_JOIN_TEMPLATE,
  AC_PROMOTION_TEMPLATE,
  // Builders Fellowship — pre-migrated to UnifiedActionTemplate (THR-93)
  ...BUILDERS_FELLOWSHIP_ENCOUNTER_TEMPLATES,
  ...BUILDERS_FELLOWSHIP_SOCIAL_TEMPLATES,
  BF_JOIN_TEMPLATE,
  BF_PROMOTION_TEMPLATE,
  // Civic Guard — pre-migrated to UnifiedActionTemplate (THR-92)
  ...CIVIC_GUARD_ENCOUNTER_TEMPLATES,
  ...CIVIC_GUARD_SOCIAL_TEMPLATES,
  CG_JOIN_TEMPLATE,
  CG_PROMOTION_TEMPLATE,
  // Holy Order of the Dawn — pre-migrated to UnifiedActionTemplate (THR-31)
  ...HOLY_ORDER_DAWN_ENCOUNTER_TEMPLATES,
  ...HOLY_ORDER_DAWN_SENIOR_TEMPLATES,
  ...HOLY_ORDER_DAWN_ELITE_TEMPLATES,
  ...HOLY_ORDER_DAWN_SOCIAL_TEMPLATES,
  HOD_JOIN_TEMPLATE,
  HOD_PROMOTION_TEMPLATE,
  // Underking Court — migrated to UnifiedActionTemplate (THR-31)
  ...UNDERKING_COURT_ENCOUNTER_TEMPLATES,
  ...UNDERKING_COURT_SENIOR_TEMPLATES,
  ...UNDERKING_COURT_ELITE_TEMPLATES,
  ...UNDERKING_COURT_SOCIAL_TEMPLATES,
  UK_JOIN_TEMPLATE,
  UK_PROMOTION_TEMPLATE,
  // Rangers Brotherhood — migrated to UnifiedActionTemplate (THR-31)
  ...RANGERS_BROTHERHOOD_ENCOUNTER_TEMPLATES,
  ...RANGERS_BROTHERHOOD_SENIOR_TEMPLATES,
  ...RANGERS_BROTHERHOOD_ELITE_TEMPLATES,
  ...RANGERS_BROTHERHOOD_SOCIAL_TEMPLATES,
  RB_JOIN_TEMPLATE,
  RB_PROMOTION_TEMPLATE,
  // Merchant Consortium — migrated to UnifiedActionTemplate (THR-31)
  ...MERCHANT_CONSORTIUM_ENCOUNTER_TEMPLATES,
  ...MERCHANT_CONSORTIUM_SENIOR_TEMPLATES,
  ...MERCHANT_CONSORTIUM_ELITE_TEMPLATES,
  ...MERCHANT_CONSORTIUM_SOCIAL_TEMPLATES,
  MCT_JOIN_TEMPLATE,
  MCT_PROMOTION_TEMPLATE,
  // Mercenary Company — migrated to UnifiedActionTemplate (THR-31)
  ...MERCENARY_ENCOUNTER_TEMPLATES,
  ...MERCENARY_SENIOR_TEMPLATES,
  ...MERCENARY_ELITE_TEMPLATES,
  ...MERCENARY_SOCIAL_TEMPLATES,
  MC_JOIN_TEMPLATE,
  MC_PROMOTION_TEMPLATE,
  // Lorekeepers Covenant — migrated to UnifiedActionTemplate (THR-31)
  ...LOREKEEPERS_COVENANT_ENCOUNTER_TEMPLATES,
  ...LOREKEEPERS_SENIOR_TEMPLATES,
  ...LOREKEEPERS_ELITE_TEMPLATES,
  ...LOREKEEPERS_SOCIAL_TEMPLATES,
  LK_JOIN_TEMPLATE,
  LK_PROMOTION_TEMPLATE,
  // Temple of Spheres — migrated to UnifiedActionTemplate (THR-31)
  ...TEMPLE_OF_SPHERES_ENCOUNTER_TEMPLATES,
  ...TEMPLE_OF_SPHERES_SENIOR_TEMPLATES,
  ...TEMPLE_OF_SPHERES_ELITE_TEMPLATES,
  ...TEMPLE_OF_SPHERES_SOCIAL_TEMPLATES,
  TS_JOIN_TEMPLATE,
  TS_PROMOTION_TEMPLATE,
  // Anomaly encounters — migrated to UnifiedActionTemplate (THR-106)
  ...ANOMALY_ENCOUNTER_TEMPLATES,
  // Monster encounters — migrated to UnifiedActionTemplate (THR-103)
  ...MONSTER_ENCOUNTER_TEMPLATES,
  // Standalone fight templates that are not a monster's — THR-1556 (the systemic duel)
  ...FIGHT_ENCOUNTER_TEMPLATES,
  // Army encounters — migrated to UnifiedActionTemplate (THR-104)
  ...ARMY_ENCOUNTER_TEMPLATES,
  // Borderland encounters — migrated to UnifiedActionTemplate (THR-107)
  ...BORDERLAND_ENCOUNTER_TEMPLATES,
  // Adventurers Guild — migrated to UnifiedActionTemplate (THR-102, wired THR-290)
  ...FACTION_ENCOUNTER_TEMPLATES,
  // Social encounters — migrated to UnifiedActionTemplate (THR-100 Phase 3)
  ...SOCIAL_ENCOUNTER_TEMPLATES,
  // Tavern encounters — migrated to UnifiedActionTemplate (THR-101 Phase 3)
  ...TAVERN_UNIFIED_ENCOUNTER_TEMPLATES,
  // Faction Action encounters — THR-29 (commission quest, rivalry, bounty, conclave, etc.)
  ...FACTION_ACTION_ENCOUNTER_TEMPLATES,
  // Faction Governance encounters — THR-400 (dissent surfaces, leader crossroads, doctrine surfaces, doubter chooses)
  ...FACTION_GOVERNANCE_ENCOUNTER_TEMPLATES,
  // Ascendant Trap encounter — THR-605 Slice 4 (the beat sub.trap's planted snare springs)
  ...ASCENDANT_TRAP_ENCOUNTER_TEMPLATES,
  // Vertical slice — THR-883 (the first eight locked-format encounters:
  // five shapes + three authored Seeded Sequels; mature systems only)
  ...VERTICAL_SLICE_TEMPLATES,
  ...COMPANY_DRAMA_TEMPLATES,
  RIVAL_SHRINE_BETRAYAL_TEMPLATE,
  WANDERING_HEALER_SHRINE_ACCESS_TEMPLATE,
  FLAWED_STEEL_TEMPLATE,
  // Non-local-scale branching encounters — THR-466 (cosmic Star, regional Stone/Veil/Eye/Gold)
  COMET_AT_THE_TURNING_TEMPLATE,
  WALL_OF_THE_MASON_LORD_TEMPLATE,
  PAGE_BENEATH_THE_SAINT_TEMPLATE,
  VERDICT_THAT_BURNS_TEMPLATE,
  GRANARIES_IN_THE_FAMINE_YEAR_TEMPLATE,
  // Mentor/apprentice encounters + divine actions (THR-75)
  MENTORSHIP_THE_OFFER_TEMPLATE,
  MENTORSHIP_GRADUATION_TEMPLATE,
  MENTORSHIP_THE_FALLING_OUT_TEMPLATE,
  INSPIRE_MENTORSHIP_TEMPLATE,
  SEVER_THE_BOND_TEMPLATE,
  SOUL_FERRYMAN_TEMPLATE,
  // Apotheosis capstone — Aspect apex milestone (THR-479)
  APOTHEOSIS_ASCENSION_TEMPLATE,
  ROAD_AMBUSH_TEMPLATE,
  THE_UNCLAIMED_RELIC_TEMPLATE,
  THE_BROKEN_SEAL_TEMPLATE,
  THE_DROWNED_ARCHIVE_TEMPLATE,
  ONE_BODY_SHORT_TEMPLATE,
  TOLL_OF_BLADES_TEMPLATE,
  THE_SIGN_OVER_THE_RUIN_TEMPLATE,
  // THR-1664 — seed-only: reached only through the survey's visit appointment.
  RUIN_LEAD_VISIT,
  RUIN_LEAD_COLD,
  STANDING_THE_LINE_TEMPLATE,
  THE_GARRISONS_PRICE_TEMPLATE,
  COURTYARD_DUEL_TEMPLATE,
  BRINK_RESCUE_TEMPLATE,
  LETTERS_OF_INTRODUCTION_TEMPLATE,
  // Reputation-gated encounters — THR-32 first tranche
  WARLORDS_TRIBUTE_TEMPLATE,
  SHADOW_COURT_AUDIENCE_TEMPLATE,
  PILGRIMS_OFFERING_TEMPLATE,
  VEILED_CONSULTATION_TEMPLATE,
  THE_STONES_JUDGEMENT_TEMPLATE,
  // Reputation-gated encounters — THR-146 middle tranche
  THE_MERCHANTS_FAVOR_TEMPLATE,
  THE_ORACLE_CONSULTED_TEMPLATE,
  THE_STAR_PILGRIM_TEMPLATE,
  THE_INFILTRATORS_APPROACH_TEMPLATE,
  THE_RENOWNED_DUEL_TEMPLATE,
  // Reputation-gated encounters — THR-147 final tranche
  THE_EXECUTIONERS_COMMISSION_TEMPLATE,
  THE_UNMARKED_CROSSING_TEMPLATE,
  THE_SILENT_CHAMBER_TEMPLATE,
  THE_JURY_OF_THE_RUINED_TEMPLATE,
  THE_BLINDED_ORACLE_TEMPLATE,
  // Effect shell proof pack — flip_table + result_bands (THR-53)
  ...EFFECT_SHELL_PROOF_TEMPLATES,
  THE_UNFINISHED_RITE_TEMPLATE,
  THE_BEAST_IN_THE_GRANARY_TEMPLATE,
  COURT_SUMMONS_TEMPLATE,
  BORDER_LEVY_TEMPLATE,
  TITHE_DEMANDED_TEMPLATE,
  // THR-1448 — the town-keeper pair, gated on the hold (`requiresHold`).
  KEEPERS_PETITION_TEMPLATE,
  CROWNS_RECKONING_TEMPLATE,
  PILOTS_RECKONING_TEMPLATE,
  OVERDUE_CARAVAN_TEMPLATE,
  ASSIZE_LETTER_TEMPLATE,
  COUNTING_HOUSE_DISPUTE_TEMPLATE,
  BELL_AT_THE_EXCHANGE_TEMPLATE,
  MASONS_COMMISSION_TEMPLATE,
  LEDGER_BY_LAMPLIGHT_TEMPLATE,
  FAIR_BOUT_TEMPLATE,
  LEVEE_BREACH_TEMPLATE,
  SMUGGLERS_FORD_TEMPLATE,
  CUNNING_FAIR_TEMPLATE,
  WELL_SINKING_TEMPLATE,
  // THR-1677 — the well sinking appointment's kept and missed sequels: seed-only
  // (`drawable: false`), registry-only (not LOCATION_BRANCHING), like hunt.trail_cold.
  ...WELL_SINKING_SEQUELS,
  TITHE_BARN_RAID_TEMPLATE,
  DROWNED_MANS_TESTIMONY_TEMPLATE,
  BELL_TOWER_SHORING_TEMPLATE,
  // THR-1678 — the bell tower appointment's kept and missed sequels: seed-only
  // (`drawable: false`), registry-only (not LOCATION_BRANCHING), like the well sinking's.
  ...BELL_TOWER_SEQUELS,
  // The First's own thread: seed-only scenes that bring the opening's premise back
  // (planted by `firstThread.ts`), registry-only like the sequels above.
  ...FIRST_THREAD_SCENES,
  ...PROMISED_SEQUELS,
  ...KEPT_PROMISES,
  ...NAME_SEQUELS,
  ...COURTYARD_SEQUELS,
  ...RIVAL_STRIKES,
  ...STRIKE_SEQUELS,
  // 2026-12-09 — a big work's deciding hour, staged by `undertakingClimax.ts` only.
  ...WORK_CLIMAXES,
  ...ENEMY_RETURNS,
  ...WORK_OPENINGS,
  FEUD_MEDIATION_TEMPLATE,
  DEBT_ARBITRATION_TEMPLATE,
  COMET_DISPUTATION_TEMPLATE,
  WOLF_WINTER_WATCH_TEMPLATE,
  OATH_BREAKER_RITE_TEMPLATE,
  HARVEST_ALMANAC_TEMPLATE,
  PAWNBROKERS_STRONGROOM_TEMPLATE,
  TOLL_GATE_WRIT_TEMPLATE,
  BOUNDARY_SURVEY_TEMPLATE,
  // THR-1679 — the boundary survey appointment's kept and missed sequels: seed-only (`drawable: false`), registry-only.
  ...BOUNDARY_SURVEY_SEQUELS,
  // THR-1680 — the mill lease appointment's kept and missed sequels: seed-only (`drawable: false`), registry-only.
  ...MILL_LEASE_SEQUELS,
  // THR-1688 — the forged charter appointment's kept and missed sequels: seed-only (`drawable: false`), registry-only.
  ...CHARTER_INQUEST_SEQUELS,
  // THR-1757 — the Easter reckoning appointment's kept and missed sequels: seed-only (`drawable: false`), registry-only.
  ...EASTER_RECKONING_SEQUELS,
  // THR-1840 — the returned heir appointment's kept and missed sequels: seed-only (`drawable: false`), registry-only.
  ...RETURNED_HEIR_SEQUELS,
  MILL_LEASE_AUCTION_TEMPLATE,
  INHERITANCE_WAKE_TEMPLATE,
  FLOOD_DYKE_MENDING_TEMPLATE,
  HIRED_KNIVES_TEMPLATE,
  FORGED_CHARTER_INQUEST_TEMPLATE,
  RESTLESS_OSSUARY_TEMPLATE,
  DUCAL_NATIVITY_TEMPLATE,
  JUDICIAL_DUEL_TEMPLATE,
  COINERS_MINT_TEMPLATE,
  CATHEDRAL_VAULT_TEMPLATE,
  GRANARY_RIOT_TEMPLATE,
  CATHEDRAL_LOAN_TEMPLATE,
  HOSTAGE_EXCHANGE_TEMPLATE,
  GUILDHALL_SPY_TEMPLATE,
  SALT_MONOPOLY_TEMPLATE,
  WITCH_TRIAL_TEMPLATE,
  TOURNEY_MARSHAL_TEMPLATE,
  HILL_CONDUIT_TEMPLATE,
  EASTER_RECKONING_TEMPLATE,
  POISONED_FEAST_TEMPLATE,
  TANNERY_FIRE_TEMPLATE,
  BLOODLETTING_HOUR_TEMPLATE,
  WOOL_STAPLE_TEMPLATE,
  GALLOWS_PARDON_TEMPLATE,
  SILVER_DRIFT_RESCUE_TEMPLATE,
  FUGITIVE_FRIAR_TEMPLATE,
  RETURNED_HEIR_TEMPLATE,
  SIN_EATER_TEMPLATE,
];

/**
 * Id prefixes of registry members that are verbs, not encounters (THR-1635): the
 * mortal `action.*` card verbs and the `npc_*` interaction verbs. Together with
 * ascendant-castable templates (divine, hex, location, artifact…) they are the part of
 * the registry whose step 0 is not an encounter opening.
 */
export const NON_ENCOUNTER_REGISTRY_PREFIXES: readonly string[] = ['action.', 'npc_'];

/**
 * Whether a registry member is encounter-shaped — a scene a mortal walks into, whose
 * step 0 is an opening — as opposed to a verb the god or a mortal casts (THR-1635).
 */
export function isEncounterShapedTemplate(
  t: Pick<UnifiedActionTemplate, 'id' | 'actorAffinities'>,
): boolean {
  if (t.actorAffinities.includes('ascendant' as ActorType)) return false;
  return !NON_ENCOUNTER_REGISTRY_PREFIXES.some((prefix) => t.id.startsWith(prefix));
}

/** THR-1635 — the coloration token, on encounter-shaped registry members only. */
function withOpeningColoration(t: UnifiedActionTemplate): UnifiedActionTemplate {
  return isEncounterShapedTemplate(t) ? compileOpeningColoration(t) : t;
}

/**
 * THR-604: overlay authored `technicalEffect` text (a single reviewable map in
 * `action-technical-effects.ts`) onto the assembled templates. Additive and
 * idempotent — a template already carrying an inline `technicalEffect` keeps it;
 * an id absent from the map is left untouched (renders "—"/`unauthored` in the
 * catalog). Applied once at module load.
 *
 * THR-698: `withDefaultSupportBundle` then attaches the family default cast to
 * linear templates that declare no `supportBundle` (template-declared bundles
 * win outright). Applied here so every consumer of the registry — decision
 * phase, CLI spawn, `__DEBUG.fireAction`, prose cast context — sees the same
 * merged template object.
 *
 * THR-74: `withGroupAffinity` then sweeps the ruins/delve, borderland-threat and
 * monster-combat families, adding `'group'` to `actorAffinities` on every
 * physical-challenge-shaped template. The spec is the predicate in
 * `groupEligibility.ts`, not a list — content later authored into those families
 * is picked up without touching this file. Additive: authored affinities are
 * extended, never replaced, so solo agents keep every encounter they had.
 *
 * THR-1693: the chain is exported as {@link withRegistryOverlays} so a template
 * that is not in the registry yet — `check:encounter --package` gating an
 * uncompiled package — is gated as the object the registry would hold. Gating
 * the bare module export instead failed an `encounter.*` package that leans on
 * the setting-class default cast, which the registered template carries.
 */
export function withRegistryOverlays(template: UnifiedActionTemplate): UnifiedActionTemplate {
  return withOpeningColoration(
    withGroupAffinity(withDefaultSupportBundle(withTechnicalEffectOverlay(withOutcomeStepDeal(template)))),
  );
}

export const UNIFIED_ACTION_TEMPLATES: UnifiedActionTemplate[] =
  RAW_UNIFIED_ACTION_TEMPLATES.map(withRegistryOverlays);

/**
 * Location-based branching encounter templates authored in src/data/encounters/.
 *
 * These templates have locationSubtypes and belong in the encounter cache, but
 * are NOT included in ENCOUNTER_TEMPLATES (encounter-content.ts). They must be
 * supplemented into the cache separately (THR-452).
 *
 * Excluded: mentorship / divine-action templates (no locationSubtypes; handled
 * by attachment / divine systems) and social/tavern branching templates (handled
 * dynamically by generateSocialCandidates).
 */
export const LOCATION_BRANCHING_ENCOUNTER_TEMPLATES: readonly UnifiedActionTemplate[] = ([
  // Vertical slice — THR-883: envelope-declared, cache-drawable at their subtypes.
  ...VERTICAL_SLICE_TEMPLATES,
  // NOTE (THR-733): the company-drama templates are deliberately NOT registered
  // here. They are group-EXCLUSIVE, and this list feeds the location cache,
  // whose ids `getAnyEncounterById` cannot resolve — a group-exclusive template
  // that is cache-registrable but pool-unresolvable reads to
  // `prerequisiteTemplateResolution.test.ts` as a template *acquiring*
  // exclusivity, which is the THR-811 polarity trap. They reach agents through
  // the registry path instead (`unifiedActionPhases` passes the whole
  // `UNIFIED_ACTION_TEMPLATES` to `generateUnifiedCandidates`), which is the
  // path the group gate is enforced on and the one the reachability suite pins.
  RIVAL_SHRINE_BETRAYAL_TEMPLATE,
  WANDERING_HEALER_SHRINE_ACCESS_TEMPLATE,
  FLAWED_STEEL_TEMPLATE,
  // Non-local-scale branching encounters — THR-466 (cosmic Star, regional Stone/Veil/Eye/Gold)
  COMET_AT_THE_TURNING_TEMPLATE,
  WALL_OF_THE_MASON_LORD_TEMPLATE,
  PAGE_BENEATH_THE_SAINT_TEMPLATE,
  VERDICT_THAT_BURNS_TEMPLATE,
  GRANARIES_IN_THE_FAMINE_YEAR_TEMPLATE,
  SOUL_FERRYMAN_TEMPLATE,
  ROAD_AMBUSH_TEMPLATE,
  THE_UNCLAIMED_RELIC_TEMPLATE,
  THE_BROKEN_SEAL_TEMPLATE,
  THE_DROWNED_ARCHIVE_TEMPLATE,
  ONE_BODY_SHORT_TEMPLATE,
  TOLL_OF_BLADES_TEMPLATE,
  THE_SIGN_OVER_THE_RUIN_TEMPLATE,
  STANDING_THE_LINE_TEMPLATE,
  THE_GARRISONS_PRICE_TEMPLATE,
  COURTYARD_DUEL_TEMPLATE,
  BRINK_RESCUE_TEMPLATE,
  LETTERS_OF_INTRODUCTION_TEMPLATE,
  WARLORDS_TRIBUTE_TEMPLATE,
  SHADOW_COURT_AUDIENCE_TEMPLATE,
  PILGRIMS_OFFERING_TEMPLATE,
  VEILED_CONSULTATION_TEMPLATE,
  THE_STONES_JUDGEMENT_TEMPLATE,
  THE_MERCHANTS_FAVOR_TEMPLATE,
  THE_ORACLE_CONSULTED_TEMPLATE,
  THE_STAR_PILGRIM_TEMPLATE,
  THE_INFILTRATORS_APPROACH_TEMPLATE,
  THE_RENOWNED_DUEL_TEMPLATE,
  THE_EXECUTIONERS_COMMISSION_TEMPLATE,
  THE_UNMARKED_CROSSING_TEMPLATE,
  THE_SILENT_CHAMBER_TEMPLATE,
  THE_JURY_OF_THE_RUINED_TEMPLATE,
  THE_BLINDED_ORACLE_TEMPLATE,
  THE_UNFINISHED_RITE_TEMPLATE,
  THE_BEAST_IN_THE_GRANARY_TEMPLATE,
  COURT_SUMMONS_TEMPLATE,
  BORDER_LEVY_TEMPLATE,
  TITHE_DEMANDED_TEMPLATE,
  KEEPERS_PETITION_TEMPLATE,
  CROWNS_RECKONING_TEMPLATE,
  // THR-1635 — the coloration token. The slice ids are skipped by the compile pass itself
  // (`COLORATION_EXCLUDED_TEMPLATE_PREFIXES`), so they stay the same objects.
  PILOTS_RECKONING_TEMPLATE,
  OVERDUE_CARAVAN_TEMPLATE,
  ASSIZE_LETTER_TEMPLATE,
  COUNTING_HOUSE_DISPUTE_TEMPLATE,
  BELL_AT_THE_EXCHANGE_TEMPLATE,
  MASONS_COMMISSION_TEMPLATE,
  LEDGER_BY_LAMPLIGHT_TEMPLATE,
  FAIR_BOUT_TEMPLATE,
  LEVEE_BREACH_TEMPLATE,
  SMUGGLERS_FORD_TEMPLATE,
  CUNNING_FAIR_TEMPLATE,
  WELL_SINKING_TEMPLATE,
  TITHE_BARN_RAID_TEMPLATE,
  DROWNED_MANS_TESTIMONY_TEMPLATE,
  BELL_TOWER_SHORING_TEMPLATE,
  FEUD_MEDIATION_TEMPLATE,
  DEBT_ARBITRATION_TEMPLATE,
  COMET_DISPUTATION_TEMPLATE,
  WOLF_WINTER_WATCH_TEMPLATE,
  OATH_BREAKER_RITE_TEMPLATE,
  HARVEST_ALMANAC_TEMPLATE,
  PAWNBROKERS_STRONGROOM_TEMPLATE,
  TOLL_GATE_WRIT_TEMPLATE,
  BOUNDARY_SURVEY_TEMPLATE,
  MILL_LEASE_AUCTION_TEMPLATE,
  INHERITANCE_WAKE_TEMPLATE,
  FLOOD_DYKE_MENDING_TEMPLATE,
  HIRED_KNIVES_TEMPLATE,
  FORGED_CHARTER_INQUEST_TEMPLATE,
  RESTLESS_OSSUARY_TEMPLATE,
  DUCAL_NATIVITY_TEMPLATE,
  JUDICIAL_DUEL_TEMPLATE,
  COINERS_MINT_TEMPLATE,
  CATHEDRAL_VAULT_TEMPLATE,
  GRANARY_RIOT_TEMPLATE,
  CATHEDRAL_LOAN_TEMPLATE,
  HOSTAGE_EXCHANGE_TEMPLATE,
  GUILDHALL_SPY_TEMPLATE,
  SALT_MONOPOLY_TEMPLATE,
  WITCH_TRIAL_TEMPLATE,
  TOURNEY_MARSHAL_TEMPLATE,
  HILL_CONDUIT_TEMPLATE,
  EASTER_RECKONING_TEMPLATE,
  POISONED_FEAST_TEMPLATE,
  TANNERY_FIRE_TEMPLATE,
  BLOODLETTING_HOUR_TEMPLATE,
  WOOL_STAPLE_TEMPLATE,
  GALLOWS_PARDON_TEMPLATE,
  SILVER_DRIFT_RESCUE_TEMPLATE,
  FUGITIVE_FRIAR_TEMPLATE,
  RETURNED_HEIR_TEMPLATE,
  SIN_EATER_TEMPLATE,
] as UnifiedActionTemplate[]).map((t) => compileOpeningColoration(t));

/**
 * Regional-scale templates registered into the encounter-cache path (THR-779).
 *
 * `generateUnifiedCandidates` — the array-scored path agents actually draw from —
 * skips `regional` and `cosmic` scale outright. These templates also sit in no
 * encounter-cache array and under no planted `encounterFamily` prefix, so all three
 * agent-facing draw paths rejected them and the content was unreachable in every run
 * (`Docs/audits/2026-07-26-nudge-migration-audit.md` § finding 3).
 *
 * The encounter-cache path is scale-agnostic, so registering them here restores
 * reachability without touching their authored `scale` — which stays load-bearing for
 * action priority ordering (`SCALE_PRIORITY` in `unifiedActionLifecycle.ts`).
 *
 * Consumed by `encounterCache.buildEntriesForLocationAndSublocations`, matched on
 * `locationSubtypes` exactly as `LOCATION_BRANCHING_ENCOUNTER_TEMPLATES` is. A template
 * listed here without `locationSubtypes` would register at no location at all, so the
 * membership test in `__tests__/regionalCacheRegistration.test.ts` pins that invariant.
 *
 * **Membership predicate** (not a count): every template carrying the THR-779 design
 * verdict **WIRE** — the regional-scale tail of guild rank progression (`*.senior.*` /
 * `*.elite.*`), the three regional `fa.*` faction set-pieces, and the two regional
 * `monster.encounter.*` templates. The other 44 orphans carry the **DELETE** verdict and
 * are removed in WS5's kill batch (THR-778), not here. Plus (THR-1641) every
 * `encounter.anomaly.*` template: local scale, but reached by no other path, since no
 * encounter-cache array holds them and the array-scored path is no longer called.
 *
 * Guild-rank gating **is** now applied to the 12 guild ids below (THR-805), but not here
 * — the gate lives in `filterByPrerequisites` and is keyed on each template's authored
 * `FACTION_ENCOUNTER_META.minRank`, so this list stays a pure reachability registration.
 *
 * Neither of the two mechanisms THR-805 was filed to choose between won:
 *   - `EncounterChain` was rejected on shape (a stage holds exactly one template id
 *     while each guild tier holds several) and on balance (`MAX_ACTIVE_CHAINS` is 2, so
 *     four guild chains would routinely suppress the starter chains' stage bonus).
 *   - The `faction_rank:` predicate in `effects.ts` was rejected as a dead gate: it
 *     reads `agentNode.properties.factionRank`, which **nothing writes**, so
 *     `ctx.factionRank` is permanently 0. Its integer-tier semantics also conflict with
 *     the `member_of` edge's normalized 0–1 `rank`.
 * `minRank` was already authored on ~150 metas and read by nobody — the substrate
 * existed, only its reader was missing.
 */
export const CACHE_REGISTERED_REGIONAL_TEMPLATE_IDS: readonly string[] = [
  // Builders' Fellowship — elite tier
  'bf.elite.engineer_wonder',
  'bf.elite.grand_monument',
  // Merchant Consortium — senior + elite tier
  'mct.senior.foreign_deal',
  'mct.elite.market_domination',
  'mct.elite.trade_summit',
  // Rangers' Brotherhood — senior + elite tier
  'rb.senior.ambush_raiders',
  'rb.senior.deep_scout',
  'rb.senior.map_unknown',
  'rb.elite.frontier_defense',
  'rb.elite.monster_hunt',
  // Temple of Spheres — elite tier
  'ts.elite.found_cathedral',
  'ts.elite.sphere_convergence',
  // Faction set-pieces
  'fa.alliance_ceremony',
  'fa.bounty_hunt',
  'fa.conclave_debate',
  // Monster set-pieces
  'monster.encounter.horde_raid',
  'monster.encounter.lair_defense',
  // Anomaly places (THR-1641). `local` scale, but orphaned all the same: the cache's
  // subtype lookup reads `ENCOUNTER_TEMPLATES` only, and the array-scored path that
  // would take a local template (`phaseIdleSelection`) is no longer called by the
  // orchestrator. One template per anomaly subtype, each keyed to that subtype alone.
  'encounter.anomaly.gleaming_vein',
  'encounter.anomaly.singing_dark',
  'encounter.anomaly.sap_of_ages',
  'encounter.anomaly.wild_apothecary',
  'encounter.anomaly.sealed_chamber',
  'encounter.anomaly.drowned_hoard',
  'encounter.anomaly.bones_old_world',
  'encounter.anomaly.fallen_star',
  'encounter.anomaly.moons_tears',
  'encounter.anomaly.dreaming_light',
];

/**
 * Resolved template objects for {@link CACHE_REGISTERED_REGIONAL_TEMPLATE_IDS}.
 * Fail-soft: an id that resolves to no template is dropped rather than thrown (NFP #4);
 * the regression test asserts the resolved count matches the id list so a silent drop
 * cannot pass unnoticed.
 */
export const CACHE_REGISTERED_REGIONAL_TEMPLATES: readonly UnifiedActionTemplate[] =
  CACHE_REGISTERED_REGIONAL_TEMPLATE_IDS
    .map(id => UNIFIED_ACTION_TEMPLATES.find(t => t.id === id))
    .filter((t): t is UnifiedActionTemplate => t !== undefined);

/**
 * Id → template index over the two registries this lookup owns, built once on first
 * call (THR-811).
 *
 * Derived-constant cache, not session state: both source arrays are built once at
 * module init (`UNIFIED_ACTION_TEMPLATES` from `RAW_UNIFIED_ACTION_TEMPLATES.map`,
 * `ASCENDANT_POOL_BEAT_TEMPLATES` as a readonly spread) and nothing mutates either
 * afterwards, so the index cannot go stale across sessions the way an engine cache
 * would. That is why it sits at module scope rather than on `SimulationRuntime`,
 * alongside the same-shaped `FACTION_ENCOUNTER_META`.
 *
 * Built lazily rather than eagerly because this module participates in an import
 * cycle with the engine (`withGroupAffinity`, `DECAY_CONSTANTS`) — a top-level
 * `new Map(...)` over `UNIFIED_ACTION_TEMPLATES` would read it during module
 * evaluation and can observe the TDZ hole depending on which side is entered first.
 */
let unifiedTemplateIndex: Map<string, UnifiedActionTemplate> | undefined;

function getUnifiedTemplateIndex(): Map<string, UnifiedActionTemplate> {
  if (unifiedTemplateIndex === undefined) {
    const index = new Map<string, UnifiedActionTemplate>();
    // First-wins, preserving the `.find`-chain precedence this replaces: the earliest
    // entry within an array, and UNIFIED_ACTION_TEMPLATES ahead of the pool beats.
    for (const t of UNIFIED_ACTION_TEMPLATES) if (!index.has(t.id)) index.set(t.id, t);
    for (const t of ASCENDANT_POOL_BEAT_TEMPLATES) if (!index.has(t.id)) index.set(t.id, t);
    unifiedTemplateIndex = index;
  }
  return unifiedTemplateIndex;
}

/**
 * Look up a template by its ID. Returns undefined if not found.
 * Checks UNIFIED_ACTION_TEMPLATES first, then the ascendant pool-beat templates
 * (THR-514 — intentionally not in UNIFIED_ACTION_TEMPLATES so beats never surface as
 * hand/codex cards), then all encounter pools via getAnyEncounterById.
 *
 * THR-811 replaced the two leading linear scans with {@link getUnifiedTemplateIndex}.
 * Same resolution order, same objects returned — but this runs once per cache entry
 * per agent per tick in `filterByPrerequisites`, where two `.find` passes over
 * ~1.5k templates measured 4× the cost of the narrower `getAnyEncounterById` it
 * replaced there. The trailing pool fallback stays a scan; it is only reached on an
 * index miss and `getAnyEncounterById` owns its own pools.
 */
export function getUnifiedTemplateById(id: string): UnifiedActionTemplate | undefined {
  return getUnifiedTemplateIndex().get(id)
    ?? getAnyEncounterById(id);
}

/**
 * Make a template resolvable by id **without putting it in any pool** (THR-775).
 *
 * Same shape as `ASCENDANT_POOL_BEAT_TEMPLATES`: present in the lookup index, absent
 * from `UNIFIED_ACTION_TEMPLATES`, so no scoring pass, hand filter, or codex sweep
 * can ever draw it. That is what lets `__DEBUG.spawnEncounter` stage a fixture — the
 * nudge golden exemplar — that no mortal will encounter on their own.
 *
 * Debug-only by construction: the sole caller is the dev bridge, which Vite drops
 * from production builds. Last-wins, so re-registering after an edit takes effect.
 */
export function registerDebugTemplate(template: UnifiedActionTemplate): void {
  getUnifiedTemplateIndex().set(template.id, template);
}
