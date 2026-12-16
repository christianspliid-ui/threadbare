/**
 * Faction Encounter Content — Adventuring Guild quest templates.
 *
 * 10 quest templates across 4 tiers (standard, senior, elite, leadership).
 * Each template follows standard EncounterTemplate shape with additional
 * FactionEncounterMeta for faction-specific behavior (reputation rewards,
 * rank gating, quest type).
 *
 * Design doc: Docs/plans/2026-03-27-faction-vertical-slice-design.md — Phase 2
 */

import { ENCOUNTER_TYPE_MOTIVATIONS } from '../types/encounter';
import type { FactionEncounterMeta } from '../types/faction';
import type { ActionStep, AftermathOutcomeOverride, BranchAwareAftermathConfig, UnifiedActionTemplate } from '../types/unifiedAction';

// ─── Local Raw Type ───────────────────────────────────────────────

/** Shape used for raw faction encounter data. Converted to UnifiedActionTemplate at export. */
type FactionEntry = {
  id: string;
  name: string;
  /** THR-1727 — the stakes line's parts; passed through by `toUnifiedTemplate`. */
  stakes?: import('../types/encounterStakes').EncounterStakes;
  locationTypes: readonly string[];
  sublocationTypes?: string[];
  reachPrimary: string;
  reachSecondary?: string;
  encounterType: string;
  /**
   * THR-1488 — content tags, passed through to `UnifiedActionTemplate.tags` by the
   * converter below. This is where each faction's quest family gets the game word a
   * seed can name it by (`#circle_errand` rather than the `ac.quest` id prefix).
   *
   * Both halves are required: this declaration and the passthrough in
   * `toUnifiedTemplate`. The converter is an allowlist, so the field exists only
   * where it is named twice.
   */
  tags?: readonly import('../data/content-tags').ContentTag[];
  threatRating?: string;
  intrinsicTier?: string;
  motivations?: readonly import('../types/agent').ValuePair[];
  sphereAffinity?: string;
  questPriority?: number;
  steps: ReadonlyArray<{
    id?: string;
    name?: string;
    reach: string;
    difficulty: number;
    duration?: number;
    narrative: string;
    onSuccess: {
      narrative: string;
      rewardPool?: import('../types/attachments').RewardPoolRecipe;
      tierPromotionEligible?: boolean;
      reputationDelta?: number;
    };
    onFailure: {
      narrative: string;
      rewardPool?: import('../types/attachments').RewardPoolRecipe;
      tierPromotionEligible?: boolean;
      reputationDelta?: number;
    };
  }>;
};
import { MERCENARY_ENCOUNTER_META } from './mercenary-encounter-content';
import { THIEVES_GUILD_ENCOUNTER_META } from './thieves-guild-encounter-content';
import { MERCHANT_CONSORTIUM_ENCOUNTER_META } from './merchant-consortium-encounter-content';
import { TEMPLE_OF_SPHERES_ENCOUNTER_META } from './temple-of-spheres-encounter-content';
import { ARCANE_CIRCLE_ENCOUNTER_META } from './arcane-circle-encounter-content';
import { RANGERS_BROTHERHOOD_ENCOUNTER_META } from './rangers-brotherhood-encounter-content';
import { CIVIC_GUARD_ENCOUNTER_META } from './civic-guard-encounter-content';
import { UNDERKING_COURT_ENCOUNTER_META } from './underking-court-encounter-content';
import { HOLY_ORDER_DAWN_ENCOUNTER_META } from './holy-order-dawn-encounter-content';
import { BUILDERS_FELLOWSHIP_ENCOUNTER_META } from './builders-fellowship-encounter-content';
import { LOREKEEPERS_COVENANT_ENCOUNTER_META } from './lorekeepers-covenant-encounter-content';
import { REALM_FACTION_CLASS, REALM_ENCOUNTER_REPUTATION_REWARD, isRealmDefinitionId } from './realm-content';
import { CLASS_SCOPED_META_DEF_ID } from './faction-constants';

// ─── Constants ───────────────────────────────────────────────────────────

const FACTION_DIFFICULTY_BASE = 25;
const FACTION_DIFFICULTY_STEP = 10;
const FACTION_SENIOR_BASE = 35;
const FACTION_ELITE_BASE = 45;
const FACTION_JOIN_DIFFICULTY = 20;
const FACTION_PROMOTION_DIFFICULTY = 35;

// ─── Faction Encounter Metadata Registry ─────────────────────────────────

/**
 * Maps template ID → faction-specific metadata.
 * Keyed separately from the template so EncounterTemplate stays standard.
 */
export const FACTION_ENCOUNTER_META: ReadonlyMap<string, FactionEncounterMeta> = new Map([
  // Join & Promotion (TB-061)
  ['ag.join', { factionDefId: 'adventuring_guild', minRank: 'journeyman', reputationReward: 0.0, questType: 'standard' }],
  ['ag.promotion', { factionDefId: 'adventuring_guild', minRank: 'journeyman', reputationReward: 0.0, questType: 'standard' }],
  // Standard quests
  ['ag.quest.ruin_delve', { factionDefId: 'adventuring_guild', minRank: 'journeyman', reputationReward: 0.04, questType: 'standard' }],
  ['ag.quest.monster_hunt', { factionDefId: 'adventuring_guild', minRank: 'journeyman', reputationReward: 0.04, questType: 'standard' }],
  ['ag.quest.wilderness_survey', { factionDefId: 'adventuring_guild', minRank: 'journeyman', reputationReward: 0.04, questType: 'standard' }],
  ['ag.quest.escort_caravan', { factionDefId: 'adventuring_guild', minRank: 'journeyman', reputationReward: 0.04, questType: 'standard' }],
  ['ag.quest.recover_artifact', { factionDefId: 'adventuring_guild', minRank: 'journeyman', reputationReward: 0.05, questType: 'standard' }],
  ['ag.senior.deep_expedition', { factionDefId: 'adventuring_guild', minRank: 'sergeant', reputationReward: 0.06, questType: 'senior' }],
  ['ag.senior.bounty_hunt', { factionDefId: 'adventuring_guild', minRank: 'sergeant', reputationReward: 0.06, questType: 'senior' }],
  ['ag.senior.map_uncharted', { factionDefId: 'adventuring_guild', minRank: 'sergeant', reputationReward: 0.05, questType: 'senior' }],
  ['ag.elite.dragon_lair', { factionDefId: 'adventuring_guild', minRank: 'lieutenant', reputationReward: 0.08, questType: 'elite' }],
  ['ag.elite.lost_city', { factionDefId: 'adventuring_guild', minRank: 'lieutenant', reputationReward: 0.08, questType: 'elite' }],
  // Social encounters (TB-062)
  ['ag.social.sparring', { factionDefId: 'adventuring_guild', minRank: 'journeyman', reputationReward: 0.02, questType: 'standard' }],
  ['ag.social.tavern_tales', { factionDefId: 'adventuring_guild', minRank: 'journeyman', reputationReward: 0.02, questType: 'standard' }],
  ['ag.social.mentor', { factionDefId: 'adventuring_guild', minRank: 'journeyman', reputationReward: 0.02, questType: 'standard' }],
  ['ag.social.bounty_plan', { factionDefId: 'adventuring_guild', minRank: 'journeyman', reputationReward: 0.02, questType: 'standard' }],
  ['ag.social.share_maps', { factionDefId: 'adventuring_guild', minRank: 'journeyman', reputationReward: 0.02, questType: 'standard' }],
  ['ag.social.rivalry', { factionDefId: 'adventuring_guild', minRank: 'journeyman', reputationReward: 0.03, questType: 'standard' }],
  // Mercenary Company (TB-073)
  ...MERCENARY_ENCOUNTER_META,
  // Classical factions
  ...THIEVES_GUILD_ENCOUNTER_META,
  ...MERCHANT_CONSORTIUM_ENCOUNTER_META,
  ...TEMPLE_OF_SPHERES_ENCOUNTER_META,
  ...ARCANE_CIRCLE_ENCOUNTER_META,
  ...RANGERS_BROTHERHOOD_ENCOUNTER_META,
  ...CIVIC_GUARD_ENCOUNTER_META,
  ...UNDERKING_COURT_ENCOUNTER_META,
  ...HOLY_ORDER_DAWN_ENCOUNTER_META,
  ...BUILDERS_FELLOWSHIP_ENCOUNTER_META,
  ...LOREKEEPERS_COVENANT_ENCOUNTER_META,
  // Realms (THR-1155 slice 3) — class-scoped, because a Realm's definition id is minted
  // per world. These two ids are not speculative: `buildRealmDefinition` already names
  // them as every Realm's `joinEncounterTemplateId` / `promotionEncounterTemplateId`, so
  // the rows complete a promise the shipped definition already makes. The templates
  // themselves are THR-1454's content, which has now landed three rows below.
  ['realm.join', {
    factionDefId: CLASS_SCOPED_META_DEF_ID,
    factionClass: REALM_FACTION_CLASS,
    minRank: 'stranger',
    reputationReward: 0.0,
    questType: 'standard',
  }],
  ['realm.promotion', {
    factionDefId: CLASS_SCOPED_META_DEF_ID,
    factionClass: REALM_FACTION_CLASS,
    minRank: 'subject',
    reputationReward: 0.0,
    questType: 'standard',
  }],
  // THR-1454 — the first authored realm content. These three live in
  // `src/data/encounters/` as branching templates rather than here, because their
  // player-facing surface is a nudge hand; what they need from this table is the
  // *scoping*, which the plan doc (`2026-09-10-thr-1155-realms-and-areas.md`
  // § Content pillar) ruled is all realm-scoped spawn ever needs: "realm content is
  // faction content, and faction content already scopes through
  // `FACTION_ENCOUNTER_META`". A class-scoped row resolves against every per-world
  // Realm through `metaBelongsToDefinitionId`, so one row is the court work of all
  // of them.
  //
  // `questType: 'standard'` on all three is deliberate, not a default: the
  // tier-restricted rank gate (`RANK_GATED_QUEST_TYPES`) fires only on the senior
  // and elite types, and gating the family's *entry* rung behind the ladder it
  // exists to start a mortal up is a closed door. `minRank` still records who the
  // content is written for.
  ['encounter.realm.court_summons', {
    factionDefId: CLASS_SCOPED_META_DEF_ID,
    factionClass: REALM_FACTION_CLASS,
    minRank: 'subject',
    reputationReward: REALM_ENCOUNTER_REPUTATION_REWARD,
    questType: 'standard',
  }],
  ['encounter.realm.border_levy', {
    factionDefId: CLASS_SCOPED_META_DEF_ID,
    factionClass: REALM_FACTION_CLASS,
    minRank: 'stranger',
    reputationReward: REALM_ENCOUNTER_REPUTATION_REWARD,
    questType: 'standard',
  }],
  ['encounter.realm.tithe_demanded', {
    factionDefId: CLASS_SCOPED_META_DEF_ID,
    factionClass: REALM_FACTION_CLASS,
    minRank: 'stranger',
    reputationReward: REALM_ENCOUNTER_REPUTATION_REWARD,
    questType: 'standard',
  }],
  // THR-1448 — the town-keeper pair. A held town is a faction position: the two
  // templates carry `requiresHold: { ofRealm: true }` and reach a keeper through two
  // doors this row does not control — the filter's hold gate and the supply arm that
  // offers `requiresHold` content past the rank's `encounterAccess` allowlist. So
  // `minRank: 'stranger'` (the ladder's floor) is the whole point, not a default: the
  // keeper's own content gates on the hold, never on the rank, and cannot fade while
  // the town is kept. `questType: 'standard'` for the same reason the three above.
  ['encounter.realm.keepers_petition', {
    factionDefId: CLASS_SCOPED_META_DEF_ID,
    factionClass: REALM_FACTION_CLASS,
    minRank: 'stranger',
    reputationReward: REALM_ENCOUNTER_REPUTATION_REWARD,
    questType: 'standard',
  }],
  ['encounter.realm.crowns_reckoning', {
    factionDefId: CLASS_SCOPED_META_DEF_ID,
    factionClass: REALM_FACTION_CLASS,
    minRank: 'stranger',
    reputationReward: REALM_ENCOUNTER_REPUTATION_REWARD,
    questType: 'standard',
  }],
]);

// ─── Templates ───────────────────────────────────────────────────────────

const LEGACY_FACTION_QUEST_TEMPLATES: FactionEntry[] = [
  // ── Standard Quests (Journeyman+) ──────────────────────────────────

  {
    id: 'ag.quest.ruin_delve',
    stakes: {
      goal: 'push through to the heart of the ruin',
      risk: 'be driven out of the ruin by a collapse',
      won: 'pushed through to the heart of the ruin',
      lost: 'was driven out of the ruin by a collapse',
    },
    tags: ['#guild_errand'],
    name: 'Delve into Ruins',
    locationTypes: ['town', 'city', 'capital'],
    steps: [
      {
        id: 'ag.quest.ruin_delve.1',
        name: 'Prepare for the Descent',
        narrative: 'The guild board lists a ruin site that needs clearing. You gather supplies and study the entry.',
        reach: 'eye',
        difficulty: FACTION_DIFFICULTY_BASE,
        duration: 2,
        onSuccess: { narrative: 'Your research reveals a promising entry point.' },
        onFailure: { narrative: 'The ruins prove harder to locate than expected.' },
      },
      {
        id: 'ag.quest.ruin_delve.2',
        name: 'Breach the Threshold',
        narrative: 'The entrance yawns before you, dust and danger in equal measure.',
        reach: 'iron',
        difficulty: FACTION_DIFFICULTY_BASE + FACTION_DIFFICULTY_STEP,
        duration: 3,
        onSuccess: {
          narrative: 'You push through crumbling passages into the heart of the ruin.',
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.50, condition: 0.30, bestowed_power: 0.20 },
            tagFilters: ['#ancient'],
          },
        },
        onFailure: {
          narrative: 'A collapse forces you to retreat. The ruin keeps its secrets.',
          rewardPool: {
            categoryWeights: { condition: 0.80, possession: 0.20 },
            tagFilters: ['#ancient'],
          },
        },
      },
    ],
    reachPrimary: 'eye',
    reachSecondary: 'iron',
    encounterType: 'explore',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.explore,
    questPriority: 3.0,
  },

  {
    id: 'ag.quest.monster_hunt',
    stakes: {
      goal: 'hunt down and kill the guild\'s beast',
      risk: 'fall back before the beast\'s fangs',
      won: 'hunted down and killed the beast',
      lost: 'fell back before the beast\'s fangs',
    },
    tags: ['#guild_errand'],
    name: 'Hunt the Beast',
    locationTypes: ['town', 'city', 'capital'],
    steps: [
      {
        id: 'ag.quest.monster_hunt.1',
        name: 'Track the Quarry',
        narrative: 'Reports of a dangerous beast. The guild needs it dealt with.',
        reach: 'eye',
        difficulty: FACTION_DIFFICULTY_BASE,
        duration: 2,
        onSuccess: { narrative: 'Tracks lead deep into the wilds. The beast is close.' },
        onFailure: { narrative: 'The trail goes cold in rough terrain.' },
      },
      {
        id: 'ag.quest.monster_hunt.2',
        name: 'Confront the Beast',
        narrative: 'The creature emerges from its lair, fangs bared.',
        reach: 'iron',
        difficulty: FACTION_DIFFICULTY_BASE + FACTION_DIFFICULTY_STEP,
        duration: 2,
        onSuccess: {
          narrative: 'Steel meets hide. The beast falls.',
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.50, condition: 0.30, bestowed_power: 0.20 },
            tagFilters: ['#beast'],
          },
        },
        onFailure: {
          narrative: 'The beast proves too fierce. A tactical retreat is the wiser course.',
          rewardPool: {
            categoryWeights: { condition: 0.80, possession: 0.20 },
            tagFilters: ['#beast'],
          },
        },
      },
    ],
    reachPrimary: 'iron',
    reachSecondary: 'eye',
    encounterType: 'duel',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.duel,
    questPriority: 3.0,
  },

  {
    id: 'ag.quest.wilderness_survey',
    stakes: {
      goal: 'bring the cartographer a full survey',
      risk: 'hand in notes too thin to use',
      won: 'brought the cartographer a full survey',
      lost: 'handed the cartographer notes too thin to use',
    },
    tags: ['#guild_errand'],
    name: 'Survey the Wilds',
    locationTypes: ['town', 'city', 'capital'],
    steps: [
      {
        id: 'ag.quest.wilderness_survey.1',
        name: 'Chart the Terrain',
        narrative: 'The guild needs maps of uncharted territory beyond the settlement.',
        reach: 'eye',
        difficulty: FACTION_DIFFICULTY_BASE - 5,
        duration: 2,
        onSuccess: { narrative: 'Your keen eye captures the landscape in careful detail.' },
        onFailure: { narrative: 'Fog and rain obscure your observations.' },
      },
      {
        id: 'ag.quest.wilderness_survey.2',
        name: 'Document Findings',
        narrative: 'Return to the guild hall with your survey notes.',
        reach: 'eye',
        difficulty: FACTION_DIFFICULTY_BASE,
        duration: 1,
        onSuccess: {
          narrative: 'The cartographer accepts your work with approval.',
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.70, condition: 0.20, bestowed_power: 0.10 },
            tagFilters: ['#survival'],
          },
        },
        onFailure: {
          narrative: 'Your notes are incomplete. The cartographer is disappointed.',
          rewardPool: {
            categoryWeights: { condition: 0.80, possession: 0.20 },
            tagFilters: ['#survival'],
          },
        },
      },
    ],
    reachPrimary: 'eye',
    reachSecondary: 'gold',
    encounterType: 'explore',
    threatRating: 'easy',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.explore,
    questPriority: 2.0,
  },

  {
    id: 'ag.quest.escort_caravan',
    stakes: {
      goal: 'guard the merchant caravan through the pass',
      risk: 'lose crates to the bandits at the pass',
      won: 'drove the bandits off and kept the caravan whole',
      lost: 'lost several crates to the bandits at the pass',
    },
    tags: ['#guild_errand'],
    name: 'Guard the Caravan',
    locationTypes: ['town', 'city', 'capital'],
    steps: [
      {
        id: 'ag.quest.escort_caravan.1',
        name: 'Join the Escort',
        narrative: 'A merchant caravan needs guards for a dangerous leg of their journey.',
        reach: 'heart',
        difficulty: FACTION_DIFFICULTY_BASE - 5,
        duration: 1,
        onSuccess: { narrative: 'The merchants welcome your sword arm.' },
        onFailure: { narrative: 'The caravan departed before you arrived.' },
      },
      {
        id: 'ag.quest.escort_caravan.2',
        name: 'Defend Against Ambush',
        narrative: 'Bandits strike at a narrow pass. The caravan depends on you.',
        reach: 'iron',
        difficulty: FACTION_DIFFICULTY_BASE + FACTION_DIFFICULTY_STEP,
        duration: 3,
        onSuccess: {
          narrative: 'The bandits scatter before your resolve. The merchants are grateful.',
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.50, condition: 0.30, bestowed_power: 0.20 },
            tagFilters: ['#gold'],
          },
        },
        onFailure: {
          narrative: 'The bandits seize several crates. The merchants are displeased.',
          rewardPool: {
            categoryWeights: { condition: 0.80, possession: 0.20 },
            tagFilters: ['#gold'],
          },
        },
      },
    ],
    reachPrimary: 'iron',
    reachSecondary: 'heart',
    encounterType: 'assist',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.assist,
    questPriority: 2.5,
  },

  {
    id: 'ag.quest.recover_artifact',
    stakes: {
      goal: 'recover the patron\'s lost heirloom',
      risk: 'retreat from its guardian empty-handed',
      won: 'felled the guardian and recovered the heirloom',
      lost: 'retreated from the guardian empty-handed',
    },
    tags: ['#guild_errand'],
    name: 'Recover Lost Artifact',
    locationTypes: ['town', 'city', 'capital'],
    steps: [
      {
        id: 'ag.quest.recover_artifact.1',
        name: 'Research the Location',
        narrative: 'A guild patron reports a family heirloom lost in dangerous territory.',
        reach: 'eye',
        difficulty: FACTION_DIFFICULTY_BASE,
        duration: 2,
        onSuccess: { narrative: 'Old records point to a likely hiding place.' },
        onFailure: { narrative: 'The records are contradictory. Multiple sites are possible.' },
      },
      {
        id: 'ag.quest.recover_artifact.2',
        name: 'Navigate the Dangers',
        narrative: 'The path to the artifact is fraught with peril.',
        reach: 'shadow',
        difficulty: FACTION_DIFFICULTY_BASE + FACTION_DIFFICULTY_STEP,
        duration: 2,
        onSuccess: { narrative: 'You slip past the dangers and find the resting place.' },
        onFailure: { narrative: 'A trap springs. You escape with your life but not the prize.' },
      },
      {
        id: 'ag.quest.recover_artifact.3',
        name: 'Secure the Prize',
        narrative: 'The artifact lies within reach — but something guards it.',
        reach: 'iron',
        difficulty: FACTION_DIFFICULTY_BASE + FACTION_DIFFICULTY_STEP * 2,
        duration: 2,
        onSuccess: {
          narrative: 'The guardian falls. The artifact is recovered.',
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.30, condition: 0.30, bestowed_power: 0.40 },
            tagFilters: ['#ancient'],
          },
        },
        onFailure: {
          narrative: 'The guardian proves too strong. You retreat empty-handed.',
          rewardPool: {
            categoryWeights: { condition: 0.70, possession: 0.30 },
            tagFilters: ['#ancient'],
          },
        },
      },
    ],
    reachPrimary: 'iron',
    reachSecondary: 'shadow',
    encounterType: 'acquire',
    reputationPolarity: 'positive', // heroic recovery of an artifact for institutional preservation (2a)
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.acquire,
    questPriority: 4.0,
  },

  // ── Senior Quests (Sergeant+) ──────────────────────────────────────

  {
    id: 'ag.senior.deep_expedition',
    stakes: {
      goal: 'lead the expedition to the bottom of the deep',
      risk: 'come back with spoiled rations and empty hands',
      won: 'led the expedition to a great find at the bottom',
      lost: 'found only empty galleries and spoiled rations',
    },
    name: 'Lead Deep Expedition',
    locationTypes: ['town', 'city', 'capital'],
    steps: [
      {
        id: 'ag.senior.deep_expedition.1',
        name: 'Assemble the Team',
        narrative: 'The guild entrusts one of its sergeants with an expedition into uncharted depths.',
        reach: 'heart',
        difficulty: FACTION_SENIOR_BASE,
        duration: 2,
        onSuccess: { narrative: 'A capable team rallies to the banner.' },
        onFailure: { narrative: 'Few volunteers step forward. The expedition is undermanned.' },
      },
      {
        id: 'ag.senior.deep_expedition.2',
        name: 'Descend into the Deep',
        narrative: 'The tunnels narrow. Light fails. Only courage pushes forward.',
        reach: 'iron',
        difficulty: FACTION_SENIOR_BASE + FACTION_DIFFICULTY_STEP,
        duration: 3,
        onSuccess: { narrative: 'Steady command holds the team together through the worst of it.' },
        onFailure: { narrative: 'Morale breaks. The team refuses to go deeper.' },
      },
      {
        id: 'ag.senior.deep_expedition.3',
        name: 'Claim the Discovery',
        narrative: 'At the bottom of the deep, something remarkable awaits.',
        reach: 'eye',
        difficulty: FACTION_SENIOR_BASE + FACTION_DIFFICULTY_STEP * 2,
        duration: 3,
        onSuccess: {
          narrative: 'A discovery that will echo in guild records for years.',
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.30, condition: 0.30, bestowed_power: 0.40 },
            tagFilters: ['#ancient'],
          },
        },
        onFailure: {
          narrative: 'The deep yields empty galleries and spoiled rations. The expedition is a costly failure.',
          rewardPool: {
            categoryWeights: { condition: 0.70, possession: 0.30 },
            tagFilters: ['#ancient'],
          },
        },
      },
    ],
    reachPrimary: 'eye',
    reachSecondary: 'iron',
    encounterType: 'explore',
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.explore,
    questPriority: 5.0,
  },

  {
    id: 'ag.senior.bounty_hunt',
    stakes: {
      goal: 'run the fugitive to ground',
      risk: 'let the fugitive slip away again',
      won: 'ran the fugitive to ground and took the bounty',
      lost: 'let the fugitive slip away, the bounty unpaid',
    },
    name: 'Track Dangerous Quarry',
    locationTypes: ['town', 'city', 'capital'],
    steps: [
      {
        id: 'ag.senior.bounty_hunt.1',
        name: 'Study the Mark',
        narrative: 'A dangerous fugitive has evaded lesser hunters. The guild calls on its sergeants to follow the mark unseen and take them where they least expect it.',
        reach: 'shadow',
        difficulty: FACTION_SENIOR_BASE,
        duration: 2,
        onSuccess: { narrative: 'You shadow the mark for two nights without being seen and learn where they sleep. You pick the alley where you will wait.' },
        onFailure: { narrative: 'The mark spots you on the second night and changes lodgings. The trail goes cold.' },
      },
      {
        id: 'ag.senior.bounty_hunt.2',
        name: 'Corner the Quarry',
        narrative: 'However the trail ran, the hunt comes down to one dark street. You come at the mark from cover with the blade drawn.',
        reach: 'iron',
        difficulty: FACTION_SENIOR_BASE + FACTION_DIFFICULTY_STEP * 2,
        duration: 4,
        onSuccess: {
          narrative: 'The quarry is brought to justice. The guild\'s reputation soars.',
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.30, condition: 0.30, bestowed_power: 0.40 },
            tagFilters: ['#shadow'],
          },
        },
        onFailure: {
          narrative: 'The quarry slips away again. The bounty remains uncollected.',
          rewardPool: {
            categoryWeights: { condition: 0.70, possession: 0.30 },
            tagFilters: ['#shadow'],
          },
        },
      },
    ],
    reachPrimary: 'shadow',
    reachSecondary: 'iron',
    encounterType: 'duel',
    threatRating: 'hard',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.duel,
    questPriority: 5.0,
  },

  {
    id: 'ag.senior.map_uncharted',
    stakes: {
      goal: 'walk and map the whole uncharted circuit',
      risk: 'hand in a survey full of gaps',
      won: 'walked and mapped the whole uncharted circuit',
      lost: 'handed in a survey full of gaps for partial credit',
    },
    name: 'Map Uncharted Territory',
    locationTypes: ['town', 'city', 'capital'],
    steps: [
      {
        id: 'ag.senior.map_uncharted.1',
        name: 'Venture Beyond Known Lands',
        narrative: 'The guild\'s maps end here. What lies beyond is your commission.',
        reach: 'eye',
        difficulty: FACTION_SENIOR_BASE,
        duration: 3,
        onSuccess: { narrative: 'New terrain unfolds before you. Your charcoal flies across parchment.' },
        onFailure: { narrative: 'The terrain is hostile and featureless. Your maps are sparse.' },
      },
      {
        id: 'ag.senior.map_uncharted.2',
        name: 'Complete the Survey',
        narrative: 'The full circuit must be walked. Every hill, every stream, every danger.',
        reach: 'gold',
        difficulty: FACTION_SENIOR_BASE + FACTION_DIFFICULTY_STEP,
        duration: 2,
        onSuccess: {
          narrative: 'A complete and accurate survey. The cartographers will be pleased.',
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.50, condition: 0.30, bestowed_power: 0.20 },
            tagFilters: ['#knowledge'],
          },
        },
        onFailure: {
          narrative: 'Gaps remain in the survey. Enough for partial credit, no more.',
          rewardPool: {
            categoryWeights: { condition: 0.80, possession: 0.20 },
            tagFilters: ['#knowledge'],
          },
        },
      },
    ],
    reachPrimary: 'eye',
    reachSecondary: 'gold',
    encounterType: 'create',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.create,
    questPriority: 4.0,
  },

  // ── Elite Quests (Lieutenant+) ─────────────────────────────────────

  {
    id: 'ag.elite.dragon_lair',
    stakes: {
      goal: 'breach the dragon\'s lair and make the beast yield',
      risk: 'flee the dragon\'s fury with only their life',
      won: 'breached the lair and made the dragon yield',
      lost: 'fled the dragon\'s fury with only their life',
    },
    name: 'Breach the Dragon\'s Lair',
    locationTypes: ['town', 'city', 'capital'],
    steps: [
      {
        id: 'ag.elite.dragon_lair.1',
        name: 'Scout the Approach',
        narrative: 'A dragon\'s lair has been located in the mountains. The guild sends its best.',
        reach: 'eye',
        difficulty: FACTION_ELITE_BASE,
        duration: 3,
        onSuccess: { narrative: 'You identify a path through the dragon\'s defenses.' },
        onFailure: { narrative: 'The approach is treacherous. Your scouts report heavy losses.' },
      },
      {
        id: 'ag.elite.dragon_lair.2',
        name: 'Enter the Lair',
        narrative: 'Heat and sulfur. The ground trembles with each breath of the sleeping beast.',
        reach: 'iron',
        difficulty: FACTION_ELITE_BASE + FACTION_DIFFICULTY_STEP,
        duration: 4,
        onSuccess: { narrative: 'You navigate the lair\'s hazards with skill born of experience.' },
        onFailure: { narrative: 'A partial cave-in cuts off your retreat. You barely escape.' },
      },
      {
        id: 'ag.elite.dragon_lair.3',
        name: 'Face the Dragon',
        narrative: 'The beast awakens. There is no retreat now.',
        reach: 'stone',
        difficulty: FACTION_ELITE_BASE + FACTION_DIFFICULTY_STEP * 3,
        duration: 3,
        onSuccess: {
          narrative: 'Against all odds, the dragon yields. A legend is born.',
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.20, condition: 0.30, bestowed_power: 0.50 },
            tagFilters: ['#beast'],
          },
        },
        onFailure: {
          narrative: 'The dragon\'s fury is beyond mortal reckoning. You flee with your life.',
          rewardPool: {
            categoryWeights: { condition: 0.70, possession: 0.30 },
            tagFilters: ['#beast'],
          },
        },
      },
    ],
    reachPrimary: 'iron',
    reachSecondary: 'stone',
    encounterType: 'explore',
    threatRating: 'deadly',
    intrinsicTier: 'story_beat',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.explore,
    questPriority: 8.0,
  },

  {
    id: 'ag.elite.lost_city',
    stakes: {
      goal: 'recover the lost city\'s treasures',
      risk: 'be driven from the inner sanctum by its guardians',
      won: 'recovered the lost city\'s treasures',
      lost: 'was driven from the inner sanctum by its guardians',
    },
    name: 'Expedition to Lost City',
    locationTypes: ['town', 'city', 'capital'],
    steps: [
      {
        id: 'ag.elite.lost_city.1',
        name: 'Decipher the Route',
        narrative: 'Ancient texts hint at a city swallowed by the wilds. The guild commissions its recovery.',
        reach: 'eye',
        difficulty: FACTION_ELITE_BASE,
        duration: 3,
        onSuccess: { narrative: 'The old maps align. A route crystallizes.' },
        onFailure: { narrative: 'The texts are too damaged. Key passages remain illegible.' },
      },
      {
        id: 'ag.elite.lost_city.2',
        name: 'Navigate the Wilds',
        narrative: 'Weeks of travel through untamed wilderness, following half-remembered paths.',
        reach: 'gold',
        difficulty: FACTION_ELITE_BASE + FACTION_DIFFICULTY_STEP,
        duration: 4,
        onSuccess: { narrative: 'Your expedition endures the wilds. The city\'s outline appears on the horizon.' },
        onFailure: { narrative: 'Disease and exhaustion thin your ranks. The expedition falters.' },
      },
      {
        id: 'ag.elite.lost_city.3',
        name: 'Explore the Ruins',
        narrative: 'The lost city stands in crumbling grandeur. What secrets does it hold?',
        reach: 'shadow',
        difficulty: FACTION_ELITE_BASE + FACTION_DIFFICULTY_STEP * 2,
        duration: 5,
        onSuccess: {
          narrative: 'The city yields treasures and knowledge beyond imagining.',
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.20, condition: 0.30, bestowed_power: 0.50 },
            tagFilters: ['#ancient'],
          },
        },
        onFailure: {
          narrative: 'Ancient guardians drive you from the inner sanctum. So close, yet so far.',
          rewardPool: {
            categoryWeights: { condition: 0.70, possession: 0.30 },
            tagFilters: ['#ancient'],
          },
        },
      },
    ],
    reachPrimary: 'eye',
    reachSecondary: 'shadow',
    encounterType: 'explore',
    threatRating: 'deadly',
    intrinsicTier: 'story_beat',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.explore,
    questPriority: 8.0,
  },
];

// ─── Join & Promotion Templates (TB-061) ────────────────────────────────

/**
 * Faction join encounter — appears at guild hall sublocations,
 * visible only to non-members (excludeIfMemberOf filter in questVisibility).
 */
const _FACTION_JOIN_RAW: FactionEntry = {
  id: 'ag.join',
  stakes: {
    goal: 'sign the Adventurers Guild register',
    risk: 'have the clerk withdraw the charter',
    won: 'signed the register as a guild journeyman',
    lost: 'saw a veteran object and the clerk withdraw the charter',
  },
  name: 'Petition the Adventurers Guild',
  locationTypes: ['town', 'city', 'capital'],
  sublocationTypes: ['sublocation-type.guild-hall'],
  steps: [
    {
      id: 'ag.join.1',
      name: 'Present Yourself',
      narrative: 'The guild hall buzzes with activity. A clerk looks up from the ledger as you approach.',
      reach: 'heart',
      difficulty: FACTION_JOIN_DIFFICULTY,
      duration: 1,
      onSuccess: { narrative: 'The clerk nods. "You look capable enough. Sign the charter."' },
      onFailure: { narrative: 'The clerk shakes their head. "Come back when you have something to show for yourself."' },
    },
    {
      id: 'ag.join.2',
      name: 'Sign the Charter',
      narrative: 'The guild charter lists the rights and obligations of membership. Your quill hovers.',
      reach: 'eye',
      difficulty: FACTION_JOIN_DIFFICULTY,
      duration: 1,
      onSuccess: { narrative: 'Your name joins the register. You are now a Journeyman of the Adventurers Guild.' },
      onFailure: { narrative: 'A veteran objects to your admission. The clerk withdraws the charter.' },
    },
  ],
  reachPrimary: 'heart',
  reachSecondary: 'eye',
  encounterType: 'hire',
  threatRating: 'easy',
  intrinsicTier: 'shaping',
  motivations: ENCOUNTER_TYPE_MOTIVATIONS.hire,
  questPriority: 6.0, // High priority — joining a faction is an important life event
};

/**
 * Faction promotion encounter — appears when reputation >= next tier threshold.
 * Partial success mechanic: roll within PROMOTION_PARTIAL_SUCCESS_MARGIN of threshold → promoted with complication.
 */
const _FACTION_PROMOTION_RAW: FactionEntry = {
  id: 'ag.promotion',
  stakes: {
    goal: 'pass the guild masters\' promotion trial',
    risk: 'be sent off by the masters to prove themselves',
    won: 'passed the trial and rose a rank in the guild',
    lost: 'was sent off by the masters to prove themselves',
  },
  name: 'Guild Promotion Trial',
  locationTypes: ['town', 'city', 'capital'],
  sublocationTypes: ['sublocation-type.guild-hall'],
  steps: [
    {
      id: 'ag.promotion.1',
      name: 'The Trial Begins',
      narrative: 'The guild masters have summoned you. Your deeds speak well, but the trial must be passed.',
      reach: 'iron',
      difficulty: FACTION_PROMOTION_DIFFICULTY,
      duration: 2,
      onSuccess: { narrative: 'Your blade and resolve impress the judges.' },
      onFailure: { narrative: 'The trial reveals gaps in your readiness. Not yet.' },
    },
    {
      id: 'ag.promotion.2',
      name: 'Prove Your Worth',
      narrative: 'A final test — not of skill alone, but of character.',
      reach: 'heart',
      difficulty: FACTION_PROMOTION_DIFFICULTY + FACTION_DIFFICULTY_STEP,
      duration: 2,
      onSuccess: { narrative: 'The guild masters rise. "You have earned this. Welcome to your new rank."', tierPromotionEligible: true },
      onFailure: { narrative: 'The masters confer in whispers. "Not this time. Continue to prove yourself."' },
    },
  ],
  reachPrimary: 'iron',
  reachSecondary: 'heart',
  encounterType: 'lead',
  threatRating: 'moderate',
  intrinsicTier: 'shaping',
  motivations: ENCOUNTER_TYPE_MOTIVATIONS.lead,
  questPriority: 7.0, // Very high — promotion is a major milestone
};

// ─── Faction Social Templates (TB-062) ──────────────────────────────────

const FACTION_SOCIAL_DIFFICULTY_BASE = 25;
const FACTION_SOCIAL_DIFFICULTY_STEP = 10;

/**
 * 6 faction-scoped social encounters — only visible between agents
 * who share faction membership. These model guild camaraderie,
 * mentorship, competition, and shared purpose.
 */
export const FACTION_SOCIAL_TEMPLATES: FactionEntry[] = [
  // 1. Sparring Match — iron/flesh, cooperative training
  {
    id: 'ag.social.sparring',
    stakes: {
      goal: 'win the sparring bout in the guild yard',
      risk: 'end the bout exhausted with no winner',
      won: 'won the sparring bout cleanly',
      lost: 'ended the bout exhausted with no winner',
    },
    name: 'Guild Sparring Match',
    locationTypes: ['town', 'city', 'capital'],
    reachPrimary: 'iron',
    reachSecondary: 'gold',
    encounterType: 'duel',
    threatRating: 'easy',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.duel,
    questPriority: 2.0,
    steps: [
      {
        id: 'ag.social.sparring.1',
        name: 'Challenge a Guildmate',
        narrative: 'In the guild yard, practice blades are drawn. A fellow adventurer meets your eye and nods.',
        reach: 'iron',
        difficulty: FACTION_SOCIAL_DIFFICULTY_BASE,
        duration: 1,
        onSuccess: { narrative: 'Blades clash in a rhythm of give and take. Both fighters sharpen their edge.', reputationDelta: 0.03 },
        onFailure: { narrative: 'Your guard drops and a practice blade taps your shoulder. A lesson learned.', reputationDelta: -0.01 },
      },
      {
        id: 'ag.social.sparring.2',
        name: 'Test Your Mettle',
        narrative: 'The bout intensifies. Guild members gather to watch.',
        reach: 'gold',
        difficulty: FACTION_SOCIAL_DIFFICULTY_BASE + FACTION_SOCIAL_DIFFICULTY_STEP,
        duration: 1,
        onSuccess: {
          narrative: 'A clean victory — both fighters bow, mutual respect deepened.',
          reputationDelta: 0.04,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.70, condition: 0.20, bestowed_power: 0.10 },
            tagFilters: ['#combat'],
          },
        },
        onFailure: {
          narrative: 'Exhaustion takes hold. The bout ends without a clear winner.',
          reputationDelta: -0.01,
          rewardPool: {
            categoryWeights: { condition: 0.80, possession: 0.20 },
            tagFilters: ['#combat'],
          },
        },
      },
    ],
  },

  // 2. Tavern Tales — heart/eye, sharing stories
  {
    id: 'ag.social.tavern_tales',
    stakes: {
      goal: 'pick a real lead out of the tavern tales',
      risk: 'go home with nothing but tall tales',
      won: 'picked a real lead out of the tavern tales',
      lost: 'went home with nothing but tall tales',
    },
    name: 'Share Tavern Tales',
    locationTypes: ['town', 'city', 'capital'],
    reachPrimary: 'heart',
    reachSecondary: 'eye',
    encounterType: 'assist',
    threatRating: 'trivial',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.assist,
    questPriority: 1.5,
    steps: [
      {
        id: 'ag.social.tavern_tales.1',
        name: 'Buy a Round',
        narrative: 'The guild common room is warm and loud. A fellow adventurer waves you over. She has a lead worth having, and she will only share it with someone she trusts.',
        reach: 'heart',
        difficulty: FACTION_SOCIAL_DIFFICULTY_BASE - 10,
        duration: 1,
        onSuccess: { narrative: 'You buy the round, listen to her story, and tell her one of your own that is true. By the third drink she counts you a friend.', reputationDelta: 0.03 },
        onFailure: { narrative: 'You talk too much about yourself. She stays polite and keeps her lead to herself.', reputationDelta: -0.01 },
      },
      {
        id: 'ag.social.tavern_tales.2',
        name: 'Trade Stories',
        narrative: 'The tales grow taller with each telling. Useful details hide among the embellishments.',
        reach: 'eye',
        difficulty: FACTION_SOCIAL_DIFFICULTY_BASE,
        duration: 1,
        onSuccess: {
          narrative: 'Among the tall tales a real lead surfaces, and you catch it: a location, a weakness, a name.',
          reputationDelta: 0.04,
          rewardPool: {
            categoryWeights: { possession: 1.0 },
            tagFilters: ['#heart'],
          },
        },
        onFailure: { narrative: 'Nothing but tall tales tonight. Entertaining, but not useful.', reputationDelta: -0.01 },
      },
    ],
  },

  // 3. Mentor Session — eye/heart, knowledge transfer
  {
    id: 'ag.social.mentor',
    stakes: {
      goal: 'teach a struggling guildmate the technique',
      risk: 'end the lesson with both sides frustrated',
      won: 'taught the guildmate and gained a student',
      lost: 'ended the lesson with both sides frustrated',
    },
    name: 'Guild Mentorship',
    locationTypes: ['town', 'city', 'capital'],
    reachPrimary: 'eye',
    reachSecondary: 'heart',
    encounterType: 'assist',
    threatRating: 'easy',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.assist,
    questPriority: 2.5,
    steps: [
      {
        id: 'ag.social.mentor.1',
        name: 'Offer Guidance',
        narrative: 'A guildmate struggles with a technique. Experience has its obligations.',
        reach: 'eye',
        difficulty: FACTION_SOCIAL_DIFFICULTY_BASE,
        duration: 2,
        onSuccess: { narrative: 'Your instruction lands. The student\'s form improves visibly.', reputationDelta: 0.04 },
        onFailure: { narrative: 'The lesson doesn\'t take. Perhaps a different approach is needed.', reputationDelta: -0.01 },
      },
      {
        id: 'ag.social.mentor.2',
        name: 'Forge Understanding',
        narrative: 'Knowledge passes between guild members — the living tradition of the adventurer\'s craft.',
        reach: 'heart',
        difficulty: FACTION_SOCIAL_DIFFICULTY_BASE + FACTION_SOCIAL_DIFFICULTY_STEP,
        duration: 1,
        onSuccess: {
          narrative: 'A bond of mentor and student forms. The guild grows stronger.',
          reputationDelta: 0.05,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.70, condition: 0.20, bestowed_power: 0.10 },
            tagFilters: ['#knowledge'],
          },
        },
        onFailure: {
          narrative: 'Frustration wins out. The session ends with both parties dissatisfied.',
          reputationDelta: -0.02,
          rewardPool: {
            categoryWeights: { condition: 0.80, possession: 0.20 },
            tagFilters: ['#knowledge'],
          },
        },
      },
    ],
  },

  // 4. Bounty Planning — shadow/iron, tactical coordination
  {
    id: 'ag.social.bounty_plan',
    stakes: {
      goal: 'learn the mark\'s bolt-holes without tipping them off',
      risk: 'watch the plan dissolve into argument',
      won: 'learned the mark\'s bolt-holes and planned the hunt',
      lost: 'watched the plan dissolve into argument',
    },
    name: 'Plan a Guild Bounty',
    locationTypes: ['town', 'city', 'capital'],
    reachPrimary: 'shadow',
    reachSecondary: 'iron',
    encounterType: 'lead',
    threatRating: 'easy',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.lead,
    questPriority: 2.5,
    steps: [
      {
        id: 'ag.social.bounty_plan.1',
        name: 'Study the Board',
        narrative: 'A fellow guild member has picked a posting off the board. Before anyone moves, someone has to learn where the mark goes to ground, quietly, without the mark hearing of it.',
        reach: 'shadow',
        difficulty: FACTION_SOCIAL_DIFFICULTY_BASE,
        duration: 1,
        onSuccess: { narrative: 'You follow the mark\'s runner for a day without being seen. By nightfall you know three bolt-holes and the back door of each.', reputationDelta: 0.03 },
        onFailure: { narrative: 'The runner notices you on the second street and leads you in circles. No bolt-holes, and the mark will hear of it.', reputationDelta: -0.01 },
      },
      {
        id: 'ag.social.bounty_plan.2',
        name: 'Coordinate the Hunt',
        narrative: 'A plan takes shape — who approaches from where, who watches the escape routes.',
        reach: 'iron',
        difficulty: FACTION_SOCIAL_DIFFICULTY_BASE + FACTION_SOCIAL_DIFFICULTY_STEP,
        duration: 2,
        onSuccess: { narrative: 'The plan is solid. Both guild members know their role for the hunt ahead.', reputationDelta: 0.05, tierPromotionEligible: true },
        onFailure: { narrative: 'Disagreement on tactics. The plan dissolves into argument.', reputationDelta: -0.02 },
      },
    ],
  },

  // 5. Share Maps — eye/gold, information exchange
  {
    id: 'ag.social.share_maps',
    stakes: {
      goal: 'trade maps fairly with a guildmate',
      risk: 'leave the guildmate feeling shortchanged',
      won: 'traded maps fairly and left better informed',
      lost: 'left the guildmate feeling shortchanged',
    },
    name: 'Exchange Guild Intelligence',
    locationTypes: ['town', 'city', 'capital'],
    reachPrimary: 'eye',
    reachSecondary: 'gold',
    encounterType: 'trade',
    threatRating: 'trivial',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.trade,
    questPriority: 1.5,
    steps: [
      {
        id: 'ag.social.share_maps.1',
        name: 'Compare Notes',
        narrative: 'Two guild members spread their maps across a table, comparing routes and warnings.',
        reach: 'eye',
        difficulty: FACTION_SOCIAL_DIFFICULTY_BASE - 5,
        duration: 1,
        onSuccess: { narrative: 'Gaps in each map are filled by the other. Both sets of notes improve.', reputationDelta: 0.03 },
        onFailure: { narrative: 'The maps cover different regions. Little overlap to exploit.', reputationDelta: 0.0 },
      },
      {
        id: 'ag.social.share_maps.2',
        name: 'Strike a Fair Trade',
        narrative: 'Good intelligence has value. The terms of exchange must satisfy both parties.',
        reach: 'gold',
        difficulty: FACTION_SOCIAL_DIFFICULTY_BASE,
        duration: 1,
        onSuccess: {
          narrative: 'A fair exchange — both adventurers leave better informed than they arrived.',
          reputationDelta: 0.04,
          rewardPool: {
            categoryWeights: { possession: 1.0 },
            tagFilters: ['#knowledge'],
          },
        },
        onFailure: { narrative: 'One party feels shortchanged. The exchange ends awkwardly.', reputationDelta: -0.02 },
      },
    ],
  },

  // 6. Guild Rivalry — iron/heart, competitive tension
  {
    id: 'ag.social.rivalry',
    stakes: {
      goal: 'win the guild rival\'s public challenge',
      risk: 'lose standing in the guild along with the rival',
      won: 'won the challenge and the rival\'s grudging respect',
      lost: 'let the rivalry fester and lost standing in the guild',
    },
    name: 'Guild Rivalry',
    locationTypes: ['town', 'city', 'capital'],
    reachPrimary: 'iron',
    reachSecondary: 'heart',
    encounterType: 'duel',
    threatRating: 'moderate',
    intrinsicTier: 'shaping',
    motivations: ENCOUNTER_TYPE_MOTIVATIONS.duel,
    questPriority: 3.0,
    steps: [
      {
        id: 'ag.social.rivalry.1',
        name: 'The Challenge',
        narrative: 'Tension simmers between guild members. A public challenge is issued — who is the better adventurer?',
        reach: 'iron',
        difficulty: FACTION_SOCIAL_DIFFICULTY_BASE + FACTION_SOCIAL_DIFFICULTY_STEP,
        duration: 1,
        onSuccess: { narrative: 'Your demonstration of skill silences the doubters.', reputationDelta: 0.04 },
        onFailure: { narrative: 'Your rival\'s display outshines your own. The crowd murmurs.', reputationDelta: -0.03 },
      },
      {
        id: 'ag.social.rivalry.2',
        name: 'Settle the Score',
        narrative: 'The rivalry demands resolution. Only one can walk away with the guild\'s respect.',
        reach: 'heart',
        difficulty: FACTION_SOCIAL_DIFFICULTY_BASE + FACTION_SOCIAL_DIFFICULTY_STEP * 2,
        duration: 2,
        onSuccess: {
          narrative: 'Grudging respect replaces hostility. The rivalry becomes a spur to excellence.',
          reputationDelta: 0.06,
          tierPromotionEligible: true,
          rewardPool: {
            categoryWeights: { possession: 0.50, condition: 0.30, bestowed_power: 0.20 },
            tagFilters: ['#combat'],
          },
        },
        onFailure: {
          narrative: 'The rivalry festers. Both parties lose standing in the guild\'s eyes.',
          reputationDelta: -0.04,
          rewardPool: {
            categoryWeights: { condition: 0.80, possession: 0.20 },
            tagFilters: ['#combat'],
          },
        },
      },
    ],
  },
];

// ─── Lookup ──────────────────────────────────────────────────────────────

/** All faction lifecycle templates (join, promotion) — separate from quest templates. */
const _FACTION_LIFECYCLE_RAW: readonly FactionEntry[] = [
  _FACTION_JOIN_RAW,
  _FACTION_PROMOTION_RAW,
];

// ─── Unified Templates (THR-102 Phase 3) ─────────────────────────────────

function encounterTypeToCrud(encounterType: string): 'create' | 'read' | 'update' | 'delete' {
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
    default:
      return 'update';
  }
}

function rarityTierForTemplate(templateId: string): 1 | 2 | 3 {
  if (templateId.startsWith('ag.elite.')) return 3;
  if (templateId.startsWith('ag.senior.') || templateId === 'ag.promotion') return 2;
  if (templateId === 'ag.quest.recover_artifact') return 2;
  return 1;
}

function intrinsicTierForRarity(rarityTier: 1 | 2 | 3): 'background' | 'shaping' | 'story_beat' {
  if (rarityTier >= 3) return 'story_beat';
  if (rarityTier === 2) return 'shaping';
  return 'background';
}

function buildAftermathConfig(templateId: string, templateName: string): BranchAwareAftermathConfig {
  const changes = [
    {
      id: `${templateId}.standing`,
      kind: 'reputation' as const,
      title: 'Guild Standing',
      detail: 'Results from this contract reshape how the Adventuring Guild reads them.',
      polarity: 'mixed' as const,
    },
  ];

  const baseEffects = [
    {
      // Guild contract work by a member — the leg that carries rank and access
      // (THR-1207). Was a `reputation_tally` on an off-axis key, which the
      // aftermath handler discarded on every resolution.
      kind: 'faction_reputation_gain' as const,
      factionId: 'adventuring_guild',
      amount: 0.05,
    },
  ];

  const intelligenceEffects = (
    templateId === 'ag.quest.wilderness_survey'
    || templateId === 'ag.senior.map_uncharted'
    || templateId === 'ag.social.share_maps'
  ) ? [
    {
      kind: 'intelligence' as const,
      category: 'agent_network' as const,
      label: `${templateName} notes`,
      detail: `Fresh route, terrain, and contact intelligence gathered during ${templateName.toLowerCase()}.`,
      reliability: 0.72,
    },
  ] : [];

  const seedEffects = (
    templateId === 'ag.quest.escort_caravan'
    || templateId === 'ag.quest.recover_artifact'
    || templateId === 'ag.senior.deep_expedition'
    || templateId === 'ag.elite.lost_city'
  ) ? [
    {
      kind: 'encounter_seed' as const,
      encounterFamily: 'ag.quest',
      delayTicks: 16,
      seedLabel: `${templateName} leaves unfinished consequences in the guild network`,
      priority: 1.05,
    },
  ] : [];

  const hiddenMarkEffects = (
    templateId === 'ag.elite.dragon_lair'
    || templateId === 'ag.social.rivalry'
  ) ? [
    {
      kind: 'hidden_mark' as const,
      category: 'reputation_note' as const,
      severity: 0.45,
      label: `${templateName} was witnessed and discussed across guild circles`,
      revealFamilies: ['ag.quest', 'ag.social', 'investigation'],
    },
  ] : [];

  return {
    branchOnStep: 0,
    variants: {},
    fallback: {
      overview:
        `The guild records ${templateName.toLowerCase()} in ledger ink and tavern retellings. ` +
        'Whatever happened now shapes which contracts find this agent next.',
      changes,
      reactionPrompt: 'What does the god keep from this contract?',
      reactions: [
        {
          id: `${templateId}.record_outcome`,
          label: 'Record the outcome in guild memory.',
          intent:
            'The guild remembers who finishes hard work, who improvises under pressure, and who comes back changed. ' +
            'The god preserves that pressure in the network.',
          effects: [
            ...baseEffects,
            ...intelligenceEffects,
            ...seedEffects,
            ...hiddenMarkEffects,
          ],
          closeAfterSelection: true,
        },
      ],
      // THR-2196: a lost register signing is not a joining. Only ag.join carries
      // the band; the shared contract ending of the other ag templates is unchanged.
      ...(templateId === 'ag.join' ? {
        outcomeEffects: AG_JOIN_OUTCOME_EFFECTS,
        byOutcome: {
          failure: AG_JOIN_DEFERRED_BAND,
          critical_failure: AG_JOIN_DEFERRED_BAND,
          contested_lost: AG_JOIN_DEFERRED_BAND,
        },
      } : {}),
    },
  };
}

/** How heavily the veteran's objection weighs when a later scene looks for it (2026-12-16). */
const AG_JOIN_OBJECTION_SEVERITY = 0.35;
/** Ticks before a refused petitioner may be called back to the register. */
const AG_JOIN_RETRY_DELAY_TICKS = 90;

/**
 * The veteran's objection (2026-12-16). A lost signing used to leave nothing behind;
 * now the guild keeps a note of who spoke against the mortal, and the god may send
 * them back to the register a season later.
 */
const AG_JOIN_OBJECTION_MARK = {
  kind: 'hidden_mark' as const,
  category: 'reputation_note' as const,
  severity: AG_JOIN_OBJECTION_SEVERITY,
  label: 'A guild veteran objected at the register and had the charter withdrawn',
  targetAgentId: '$actor',
  revealFamilies: ['ag.quest', 'ag.social', 'social'],
};

const AG_JOIN_OUTCOME_EFFECTS = {
  failure: [AG_JOIN_OBJECTION_MARK],
  critical_failure: [AG_JOIN_OBJECTION_MARK],
};

/**
 * THR-2196 — the ending of a lost ag.join. The veteran's objection is written as a
 * hidden mark by the fallback's outcome effects, which backs the chip (Law 56).
 */
const AG_JOIN_DEFERRED_BAND: AftermathOutcomeOverride = {
  overview:
    'A veteran objected and the clerk withdrew the charter. {name} leaves without a Guild name, '
    + 'and the veteran has told the hall why.',
  changes: [
    {
      id: 'ag.join.objection',
      kind: 'reputation',
      title: 'Spoken Against',
      detail: 'A guild veteran objected at the register. The hall remembers.',
      polarity: 'loss',
      concepts: [{ text: 'objected', tooltipId: 'ui.hidden_mark' }],
    },
  ],
  reactionPrompt: 'The Guild said not yet.',
  reactions: [
    {
      id: 'join_ask_again',
      label: 'Send them back next season',
      intent: 'The god does not let a veteran have the last word. In a season the mortal stands at the '
        + 'register again, and this time the hall knows what was said.',
      effects: [
        {
          kind: 'encounter_seed',
          templateId: 'ag.join',
          targetAgentId: '$actor',
          delayTicks: AG_JOIN_RETRY_DELAY_TICKS,
          seedLabel: 'The guild register opens again next season, and the veteran who objected will be there.',
        },
      ],
      closeAfterSelection: true,
    },
    {
      id: 'join_deferred',
      label: 'Let them walk away from it',
      intent: 'Not every door is worth a second knock. The mortal goes on without the Guild.',
      effects: [],
      closeAfterSelection: true,
    },
  ],
};

/**
 * THR-2161 — the two elite quests' step-2 hands. These were the last cards on
 * the retired player-pick path (`authoredChoices`), though they picked no
 * ending: no variant keyed to their ids. They are now an ordinary nudge hand —
 * two authored specials plus a Repertoire fill. The old "do nothing" card is
 * gone; in the nudge model the god declines by not playing.
 */
const ELITE_STEP_HANDS: Readonly<Record<string, Readonly<Record<number, Pick<ActionStep, 'nudges' | 'deal'>>>>> = {
  'ag.elite.dragon_lair': {
    2: {
      nudges: [
        {
          id: 'ag.elite.dragon_lair.steady_the_line',
          name: 'Steady the Line',
          essenceCost: 2,
          forecastDelta: 0.08,
          effectLine: 'Fill the line-holders with resolve. The fire still burns, but no one breaks and runs.',
        },
        {
          id: 'ag.elite.dragon_lair.bind_the_beast',
          name: 'Bind the Beast',
          essenceCost: 3,
          forecastDelta: 0.14,
          effectLine: 'Pin the dragon in a narrow gap. It opens a killing chance, and everyone present will remember the terror.',
        },
      ],
      deal: { count: 2, tags: ['might', 'peril'] },
    },
  },
  'ag.elite.lost_city': {
    2: {
      nudges: [
        {
          id: 'ag.elite.lost_city.illuminate_the_way',
          name: 'Illuminate the Way',
          essenceCost: 2,
          forecastDelta: 0.08,
          effectLine: 'Light a clear path through the fallen halls. The expedition sees each trap before it springs.',
        },
        {
          id: 'ag.elite.lost_city.break_the_seal',
          name: 'Break the Seal',
          essenceCost: 3,
          forecastDelta: 0.14,
          effectLine: 'Tear open the oldest chamber. The prize is within reach, and so is whatever guarded it.',
        },
      ],
      deal: { count: 2, tags: ['lore', 'insight'] },
    },
  },
};

function toUnifiedTemplate(template: FactionEntry): UnifiedActionTemplate {
  const rarityTier = rarityTierForTemplate(template.id);
  const steps = template.steps.map((step, index) => {
    const duration = step.duration ?? 1;
    return {
      reach: step.reach,
      duration: { min: duration, max: duration },
      difficulty: step.difficulty / 100,
      onSuccess: [],
      onFailure: [],
      failBehavior: index < template.steps.length - 1 ? 'continue_weakened' as const : 'fail_action' as const,
      narrativeTemplate: step.narrative,
      successAfterimage: step.onSuccess.narrative,
      failureAfterimage: step.onFailure.narrative,
      successMetadata: {
        rewardPool: step.onSuccess.rewardPool,
        tierPromotionEligible: step.onSuccess.tierPromotionEligible,
        reputationDelta: step.onSuccess.reputationDelta,
      },
      failureMetadata: {
        rewardPool: step.onFailure.rewardPool,
        tierPromotionEligible: step.onFailure.tierPromotionEligible,
        reputationDelta: step.onFailure.reputationDelta,
      },
      ...(ELITE_STEP_HANDS[template.id]?.[index] ?? {}),
    };
  });

  const lastStep = template.steps[template.steps.length - 1];

  return {
    id: template.id,
    name: template.name,
    rarityTier,
    intrinsicTier: intrinsicTierForRarity(rarityTier),
    reach: template.reachPrimary,
    crudType: encounterTypeToCrud(template.encounterType),
    // THR-1641: passthrough — projected as a tag by the encounter kind.
    encounterType: template.encounterType,
    scale: 'local',
    steps,
    apCost: 1,
    actorAffinities: ['individual'],
    locationSubtypes: [
      ...template.locationTypes,
      ...(template.sublocationTypes ?? []),
    ],
    sphereAffinity: template.sphereAffinity,
    // THR-1488: the other half of the tag passthrough. See the `tags` field on
    // `FactionEntry` — the converter drops what it does not name.
    tags: template.tags,
    motivations: template.motivations,
    narrativeTemplates: {
      initiation: template.steps[0]?.narrative ?? `${template.name} begins.`,
      success: lastStep?.onSuccess.narrative ?? `${template.name} succeeds.`,
      failure: lastStep?.onFailure.narrative ?? `${template.name} fails.`,
    },
    aftermathConfig: buildAftermathConfig(template.id, template.name),
    // THR-1727: the allowlist drops what it does not name — stakes must be named.
    ...(template.stakes ? { stakes: template.stakes } : {}),
  };
}

export const FACTION_ENCOUNTER_TEMPLATES: UnifiedActionTemplate[] = [
  ...LEGACY_FACTION_QUEST_TEMPLATES,
  ..._FACTION_LIFECYCLE_RAW,
  ...FACTION_SOCIAL_TEMPLATES,
].map(toUnifiedTemplate);

export const FACTION_JOIN_TEMPLATE: UnifiedActionTemplate = FACTION_ENCOUNTER_TEMPLATES.find(t => t.id === 'ag.join')!;
export const FACTION_PROMOTION_TEMPLATE: UnifiedActionTemplate = FACTION_ENCOUNTER_TEMPLATES.find(t => t.id === 'ag.promotion')!;
export const FACTION_LIFECYCLE_TEMPLATES: readonly UnifiedActionTemplate[] = [FACTION_JOIN_TEMPLATE, FACTION_PROMOTION_TEMPLATE];

/**
 * Look up a faction encounter template by ID (quests + lifecycle).
 */
export function getFactionEncounterById(id: string): UnifiedActionTemplate | undefined {
  return FACTION_ENCOUNTER_TEMPLATES.find(t => t.id === id);
}

/**
 * Get all faction template IDs for a given definition.
 */
export function getFactionTemplateIds(factionDefId: string): string[] {
  return [...FACTION_ENCOUNTER_META.entries()]
    .filter(([, meta]) => metaBelongsToDefinitionId(meta, factionDefId))
    .map(([id]) => id);
}

/**
 * Whether a meta row is content for the definition `factionDefId` names.
 *
 * An authored row matches one id exactly. A class-scoped row (THR-1155 slice 3) matches
 * every definition of its class — `realm.quest.*` is the court work of *every* Realm,
 * because the content is authored once and the Realms are minted per world.
 */
export function metaBelongsToDefinitionId(
  meta: FactionEncounterMeta,
  factionDefId: string,
): boolean {
  if (meta.factionClass === REALM_FACTION_CLASS) return isRealmDefinitionId(factionDefId);
  if (meta.factionClass) return false;
  return meta.factionDefId === factionDefId;
}
