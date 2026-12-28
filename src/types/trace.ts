import type { SphereName } from './index';
// THR-1065: these payload interfaces are `TraceEntry` members. Type-only and
// circular — they extend `TraceBase` declared here — which `import type` erases.
import type {
  ForecastComputedTrace,
  HandFilteredTrace,
  DriftThresholdCrossedTrace,
  BranchDecidedTrace,
  DetectionThresholdCrossedTrace,
  SpotlightChangedTrace,
  CallbackEligibilityComputedTrace,
} from './traces/encounter-traces';
import type {
  MentorshipOfferedTrace,
  MentorshipStartedTrace,
  MentorshipLessonTrace,
  MentorshipGraduatedTrace,
  MentorshipSurpassedTrace,
  MentorshipSeveredTrace,
} from './traces/mentorship-traces';
import type {
  CrossroadsLeanPlacedTrace,
  CrossroadsLeanLiftedTrace,
  CrossroadsLeanOutcomeTrace,
  CrossroadsLeanWaitingTrace,
  CrossroadsSnapshotTrace,
} from './traces/crossroads-traces';
import type { ReachDomain } from './traits';
import type { ValuePair } from './agent';
import type { OrdealOutcome, SceneActivity } from './journeyEngine';
import type { UiRefOpenedTrace, UiRefUnroutableTrace, ViewFallbackTrace, StageTrace, UiMapCameraJumpTrace, UiMapLensChangedTrace, UiCardArmTrace } from './traces/ui-traces';
import type { FightClockTrace, FightEndTrace, FightEndingTrace, FightForkTrace, FightStepTrace, FightTriggerGrudgeTrace } from './traces/fight-traces';
import type { WarReportedTrace } from './traces/war-traces';
import type {
  FightTriggerTrace,
  MonsterDrivenOffTrace,
  MonsterFelledTrace,
  MonsterHardenedTrace,
  MonsterMintedTrace,
  HuntTrackCompletedTrace,
} from './traces/monster-traces';
import type { SpherePressureResolvedTrace, SphereSeededTrace, SpherePointsFallbackTrace, HexPressureTrace, TownPressureTrace } from './traces/sphere-traces';
import type { AccountLoadedTrace, AccountSavedTrace, AccountUnreadableTrace, HarvestDivineEchoPickedTrace, AccountWorldShapedTrace, AccountPlacesTiltedTrace, EchoSeededTrace, EchoSeedSkippedTrace, AgeEndedTrace, AgeCloseWaitsTrace, AgeSeasonTurnedTrace, TwilightBeatsBuiltTrace, TwilightFirstLinesTrace, TwilightFallbackTrace, ResonanceMemoryCapturedTrace, ResonanceMemoryEvictedTrace, AccountHungerWokenTrace, AccountCardsUnsealedTrace } from './traces/account-traces';
import type { DominionBandChangeTrace, DominionTendTrace, DominionNeglectTrace, DominionRaidTrace, DominionAttunementTrace, DominionSeatFloorTrace, DominionReadTrace, DominionLensRebuiltTrace } from './traces/dominion-traces';
import type { ItemGeneratedTrace, ItemGenerateFallbackTrace, RewardGeneratedTrace } from './traces/item-generator-traces';
import type { LuckBagRollTrace, LuckLegendaryCycleTrace } from './traces/luck-traces';
import type { ModifierResolutionTrace } from './modifiers';
import type { LapseReason } from './controlEffect';
import type { NarrativeLayer, StepOutcome, ActionScale, UnifiedActionOutcome } from './unifiedAction';
import type { OutcomeType } from './resolution';
import type { RarityTier } from './rarity';
import type {
  AttentionTier,
  EncounterPromotionTrace,
  CuratorDecisionTrace,
  AttentionPoolTrace,
  StoryBeatQueueTrace,
  ThreadStoryComposedTrace,
} from './attention';
import type { CourtPosition, EssenceMovementCause } from './influence';
import type { BeatKind, BeatTrigger } from './ascendantBeat';
import type {
  BehaviorFamily, DecisionFamily, StrategicVerb, StrategicExecutionMode, UndertakingHarmClass, UndertakingMomentClass,
  UndertakingVerb,
  UndertakingVerbVariant,
  UndertakingObjectTypeId,
} from './strategicAction';
import type { ComplicationSeverity } from './complication';
import type { SyllableTemplate } from './culture';
import type { ReliabilityBand } from '../engine/intelligence';
import type { MotiveReceipt } from './foreshadowing';
import type { IntelligenceCategory } from './unifiedAction';
import type { NarrativeEventType, NarrativeTier } from './narrative';
import type { ForeshadowingSignals } from './foreshadowing';
import type {
  FactionMemberWorkTrace,
  FactionStirDissentTrace,
  FactionSuccessionTrace,
  FactionAnointSuccessorTrace,
  FactionWhisperLeaderTrace,
  FactionRecoverDoctrineTrace,
  FactionSurfaceDoubterTrace,
  FactionKindleCallingTrace,
  SchismPlantedTrace,
  SchismResolvedTrace,
  FactionReformedTrace,
} from './factionAction';

/** Known trace categories for filtering in debug panel */
export type TraceCategory =
  | 'action_selection' | 'narrative_generation' | 'context_harvest'
  | 'dilemma_resolution' | 'tick_summary' | 'encounter_resolution'
  | 'encounter_step_prose_recorded'
  | 'surface_fragments_bound'
  | 'familiarity_change' | 'movement' | 'intervention_effect'
  | 'influence.applied' | 'influence.no_lean' // THR-1651: cast value drifts
  | 'action_execution' | 'modifier_resolution'
  | 'prosperity_tick' | 'wealth_delta' | 'econ_shock_seeded'
  | 'trade_route_volume_change' | 'trade_route_dissolved' | 'trade_route_upkeep'
  // THR-1931 — the faction purse
  | 'economy.purse.day' | 'economy.purse.band_change' | 'economy.purse.army_raised'
  // THR-1936 — a mortal's Means
  | 'economy.means.birth' | 'economy.means.shift'
  // THR-2008 — a faction pays for a member's founding (the founding patron)
  | 'economy.founding.patron'
  // THR-1953 — money encounters change the world
  | 'economy.world.shift'
  // THR-2048 — a scene leaves a mortal holding a place
  | 'encounter.place.held'
  // THR-2077 — a scene leaves the town's guild holding a town building
  | 'encounter.place.guild_held'
  // THR-2042 — a faction's commission taken up or lapsed
  | 'economy.commission'
  // THR-2072 — a faction's bounty collected in a duel or lapsed
  | 'economy.bounty'
  // THR-1933 — war aims
  | 'war.aim.picked' | 'war.aim.defend' | 'war.aim.hold' | 'war.aim.reaim' | 'war.aim.value_fallback'
  // THR-1955 — regional monopolies and embargo
  | 'faction.embargo.laid' | 'faction.embargo.lifted'
  // THR-1937 — undertakings in the economy (S1)
  | 'undertaking.economy.found_town' | 'undertaking.economy.found_town_refused'
  | 'undertaking.economy.open_lane' | 'undertaking.economy.found_guild'
  // THR-1967 — undertakings in the economy (S3)
  | 'undertaking.economy.trade_pay' | 'undertaking.economy.ambition_met'
  // THR-1966 — undertakings in the economy (S2)
  | 'undertaking.economy.raise_building'
  // THR-1932 — the crown (fealty)
  | 'oath_sworn' | 'oath_refused' | 'oath_broken' | 'rebellion'
  // THR-1974 — a liege pays its vassal's soldiers
  | 'oath_wages'
  | 'oath_raise_funded'
  // THR-1923 — the settlement economy
  | 'settlement_economy_day' | 'settlement_growth'
  | 'settlement_building_raised' | 'settlement_building_lost' | 'settlement_building_idle'
  | 'surplus_route_born' | 'surplus_route_ended'
  | 'settlement_land_shock' | 'settlement_happiness'
  | 'settlement_tier_change' | 'target_action_filter'
  | 'founded_place_culture' // THR-1839
  | 'journey.choice_applied' // THR-1854: what a journey choice moved on the First
  | 'journey.vision_scene' | 'journey.ordeal_roll' // THR-2226: the vision's scene; the Ordeal's roll
  | 'journey.start_floor' // THR-2233: where a First's journey began; visions passed before it
  | 'apotheosis.hand_built' | 'apotheosis.premonition' // THR-2227: the climax hand on entry; its warning
  | 'apotheosis.first_offer' | 'apotheosis.first_passed' | 'journey.return_waits' // THR-2234: the First's offer after the Ordeal; the Return waits
  | 'hex_state' | 'unrest_tick' | 'saturation_tick' | 'location_trait' | 'artifact_trait'
  // THR-1934 — unrest as pressure
  | 'unrest.target' | 'unrest.leave' | 'unrest.leave.none' | 'unrest.leave.skipped' | 'unrest.riot_seed'
  // THR-2040 — a town's famine or glut plants one of its scenes for a resident
  | 'larder.seed'
  // THR-1935 — prayers and the faithful
  | 'prayer.opened' | 'prayer.answered' | 'prayer.unbidden' | 'prayer.closed'
  | 'prayer.faith_lapsed' | 'prayer.faith_starved' | 'prayer.slight_landed'
  // THR-1969 — the god's stake S3: a blessed holding and Claim Resource's pay
  | 'prayer.blessed_holding' | 'prayer.claim_income'
  | 'battle_recorded' | 'fight_recorded'
  | 'economic_chronicle' | 'encounter_awareness' | 'faction_awareness'
  | 'encounter_cache' | 'encounter_filter' | 'idle_decision'
  | 'attention.story_breath_start' | 'attention.routine_suppressed' // THR-1715
  | 'attention.story_waits_its_turn' // build twenty-three
  | 'encounter.tellings_capped' // THR-1218
  | 'agent.restless_road' // THR-1959
  | 'first_path_recalled' // THR-1988
  | 'first_path_road' // THR-2214
  | 'want_aim_set_out' // THR-2291
  | 'encounter_scoring' | 'road_hex_transition' | 'agent_reroute'
  | 'return_resolution' | 'ripple_consequence' | 'control_effect'
  | 'doom_card' | 'mandate_checkpoint' | 'mandate_milestone_prose'
  | 'mandate_baseline_settled' // THR-2080
  | 'mandate_ledger_credit' // THR-2081
  | 'mandate.deed_credit' // THR-2208
  | 'mandate.race_turned' // THR-2251
  | 'mandate.win_path_moved' // a way to win moved, with what moved it
  | 'map.god_move_ask' // a closed chapter was looked at for a move on the map: held the clock, or why not
  | 'revelation' | 'tick_health' | 'tick_crash'
  | 'agent_revelation' | 'interaction_depth'
  | 'faction_ambition'
  | 'reputation_trait'
  | 'personality_trait_emerged'
  | 'personality_origin_seeded'
  | 'core_personality'
  | 'reaction_selected'
  | 'player_receipt'
  | 'aftermath_reaction_refused' // THR-1777: a player's aftermath pick did not land
  | 'receipt.target_changes' | 'beat.gift_placed' // THR-1606: what your hand did
  | 'receipt.economy' // THR-1968: what an economic card changed on its target
  | 'beat.spine_deferred' // THR-1647: a due spine gift waits for the player
  | 'beat.arrival_offer' // THR-1716: the opening beat offered at arrival, before any tick
  | 'beat.settled_as_played' // THR-1786: Beat 0 settled silently for an already-bonded First
  | 'progression.rung_opened' // THR-1811: the god's summed attunement marks opened a rung
  | 'progression.rung_gift_offered' // THR-1811: a rung key gift took the slot, or was skipped as held
  | 'offering.offered' // THR-1811: the world offered three cards
  | 'offering.taken' // THR-1811: the god took one up and paid in earned essence
  | 'offering.passed' // THR-1811: let pass, expired, or a failed choice
  | 'clock.first_run' // THR-1716: the clock ran for the first time this session
  | 'clock.stopped' // the clock stopped by itself for something that needs the player
  | 'rarity_graduation'
  | 'rarity_importance'
  | 'divine_proximity_phase'
  | 'divine_proximity_accumulation'
  | 'prose_rarity_bias'
  | 'encounter_promotion'
  | 'curator_decision'
  | 'attention_pool'
  | 'story_beat_queue'
  | 'thread_story_composed'
  | 'slot_overflow'
  | 'slot_disposal'
  | 'condition_overflow'
  | 'slot_expansion'
  | 'meeting_sensing'
  | 'meeting_testing'
  | 'meeting_spark'
  | 'meeting_bond'
  | 'settlement_genome'
  | 'settlement_reassessment'
  | 'culture_generation'
  | 'culture_sublocation'
  | 'culture_phonetic_signature_built'
  | 'phonetic_name_generated'
  | 'strategic_candidate_board'
  | 'strategic_action_started'
  | 'strategic_project_progress'
  | 'strategic_world_change'
  | 'strategic_control_lifecycle'
  // Undertaking harm outcomes (THR-1298)
  | 'undertaking_outcome_event'
  | 'grievance_transition'
  | 'ambition_displaced'
  // A want has an end (THR-2283)
  | 'want_ended'
  | 'want_mood'
  // Attention follows ambition (THR-1348)
  | 'spotlight_pull'
  | 'covet_rivalry_seeded'
  // Verb × object undertakings (THR-1392)
  | 'undertaking_cell_unreachable'
  | 'undertaking_tier_defaulted'
  // The owed readers (THR-1428)
  | 'undertaking_reader'
  // The dormant kinds — rings and the plot (THR-1430)
  | 'ring_run'
  | 'plot_resolved'
  // The dormant kinds — powers and conditions (THR-1429)
  | 'power_learned'
  | 'condition_inflicted'
  // The power runtime (THR-1571)
  | 'spell.seeded'
  | 'spell.cast_resolved'
  | 'spell.backlash'
  | 'effect.teleported'
  // The step cast (THR-1670)
  | 'spell.cast_decided'
  // The seeded spell generator (THR-1572)
  | 'spell.library_built'
  | 'spell.generated'
  | 'spell.generate_fallback'
  | 'spell.notice_placed'
  // Spells as divine gifts and found tomes (THR-1672)
  | 'spell.granted'
  | 'spell.grant_skipped'
  | 'spell.tome_unread'
  | 'spell.divine_teaching_priced'
  | 'spell.divine_echo'
  // Innate powers (THR-1671)
  | 'power.innate_stamped'
  // Undertaking checkpoints (THR-1292)
  | 'undertaking_checkpoint'
  | 'undertaking_fork'
  // Follow affordance (THR-1299)
  | 'follow_change'
  // Moment queue lifecycle (THR-1299 slice 2)
  | 'moment_surface'
  // The calling (THR-1299 slice 5)
  | 'calling_change'
  // The one prioritization board (THR-1292 §4)
  | 'decision_board_comparison'
  | 'decision_board_error'
  // The forecast window (THR-1582)
  | 'engagement_decision'
  // Omen agenda traces (THR-19)
  | 'omen_selection'
  | 'omen_beat'
  // Encounter aftermath traces (THR-111)
  | 'cli_auto_aftermath'
  | 'encounter_aftermath_applied'
  | 'encounter_aftermath_effect'
  | 'encounter_seed_planted'
  | 'encounter_seed_triggered'
  /** Auto-resolve deadline retiring an unattended notification (THR-1068). */
  | 'encounter_notification'
  | 'hidden_mark_placed'
  /** 2026-12-09 — a threaded mortal's lost scene left a visible mark (`lossMark.ts`). */
  | 'loss_mark'
  | 'hidden_mark_revealed'
  | 'intelligence_granted'
  | 'intelligence_referenced'
  | 'authored_attachment_created'
  // Complication outcome traces (THR-20)
  | 'complication_selection'
  // Multi-target aftermath traces (THR-114)
  | 'aftermath_target_resolved'
  | 'faction_reputation_changed'
  // Reputation unification (THR-1206)
  | 'reputation_with_changed'
  | 'reputation_with_pruned'
  | 'reputation_set_applied'
  // THR-2257 — a lost encounter forfeits its earlier steps' reputation gains
  | 'reputation_lost_encounter_settled'
  | 'condition_applied'
  | 'condition_removed'
  // Location conditions (THR-1143)
  | 'location_condition_applied'
  | 'aftermath_target_invalid'
  // Nudge card dispatch (THR-885)
  | 'nudge_cost_charged'
  | 'nudge_dispatch_failed'
  | 'nudge_attunement_unlock'
  | 'essence_movement_roll' // THR-1713: a sphere's movement window closed
  // World-shaping aftermath traces (THR-115)
  | 'artifact_spawned'
  | 'omen_emitted'
  | 'omen_decayed'
  // The Compulsion — per-agent decision urges (THR-886)
  | 'compulsion_planted'
  | 'compulsion_decayed'
  | 'faction_splintered'
  | 'faction_absorbed'
  | 'faction_dissolved'
  | 'faction_war_declared'
  | 'faction_peace_forced'
  // Causation + conditional aftermath traces (THR-116)
  | 'causation_edge_created'
  | 'causation_edge_creation_skipped'
  | 'aftermath_effect_skipped_by_when'
  | 'aftermath_effect_when_passed'
  | 'thread_mutation_applied'
  | 'thread_mutation_skipped'
  // Intelligence reliability decay traces (THR-137)
  | 'intelligence_decayed'
  // Secrets & Favors traces (THR-30)
  | 'secret_discovered'
  | 'secret_revealed'
  | 'favor_created'
  | 'favor_redeemed'
  | 'favor_broken'
  | 'favor_tension'
  | 'secret_decayed'
  // Portfolio-pinning traces (THR-148)
  | 'portfolio.pinned'
  | 'portfolio.unpinned'
  // Ruins layer traces (THR-149)
  | 'ruins.clue_discovered'
  | 'ruins.clue_consumed'
  | 'ruins.clue_decayed'
  | 'ruins.clue_rumor_sweep' // THR-1506: one aggregate per rumour sweep
  | 'ruins.clue_sharpened' // THR-1663: a held lead changed precision
  | 'ruins.lead_found' // THR-1702: a spent lead became a known place
  | 'ruins.delve_admitted'
  | 'ruins.delve_blocked'
  | 'ruins.delve_beat'
  | 'ruins.delve_emergence'
  | 'ruins.delve_consequence'
  | 'ruins.ruin_transformed'
  | 'ruins.pop_stream'
  | 'ruins.pop_holder_changed'
  | 'ruins.pop_stream_decayed'
  | 'ruins.divine_mark_composed'
  | 'ruins.divine_mark_discovered'
  | 'ruins.clue_suppressed_no_eligible_recipient'
  | 'ruins.clue_receiver_selected'
  | 'ruins.density_seeded'
  // Ruins layer — delve variant traces (THR-152)
  | 'ruins.delve_start'
  | 'ruins.delve_tick'
  | 'ruins.delve_success'
  | 'ruins.delve_partial'
  | 'ruins.delve_fail'
  | 'ruins.delve_aborted'
  | 'ruins.schema_drift'
  // Ruins layer — transformation traces (THR-153)
  | 'ruins.elder_essence_awarded'
  | 'ruins.foundation_sphere_found'
  | 'ruins.emergence_orphaned'
  // Ruins layer — quest hook traces (THR-156)
  | 'ruins.quest_hook_issued'
  | 'ruins.quest_hook_suppressed'
  // Siege attention tier traces (THR-18)
  | 'siege_spotlight_fired'
  | 'siege_regional_seeded'
  // Ambient agent phase profiling (THR-186)
  | 'tick_phase_profile'
  // Encounter cache rebuild tracking (THR-187)
  | 'encounter_cache_rebuild'
  // Tick-loop observability (THR-580)
  | 'tick_profile'
  | 'distance_matrix_rebuild'
  // Incident snapshot capture (THR-1134)
  | 'incident_bundle'
  // Hex→actor index unresolved actors warning (THR-188)
  | 'engine_warning'
  // Effect shells (THR-53)
  | 'effect_shell'
  // Encounter foreshadowing traces (THR-389)
  | 'foreshadowing'
  // Composition phase runner (THR-225)
  | 'composition.phase_activated'
  | 'composition.failed'
  | 'composition.phase_eval_failed'
  // Composition dual-voice story-beat wiring (THR-254)
  | 'composition.story_beat_template_missing'
  // Encounter Experience traces (THR-339 wiring — emitters in Phase B modules)
  // The dash above was a semicolon until THR-928. A naive "read the union" scan
  // that delimits on the first `;` stopped here and reported the ~120 members
  // below as unregistered — which is how THR-928 came to be filed against
  // `forecast_computed`, a member present since 2026-05-07. Keep comments in
  // this union semicolon-free.
  | 'forecast_computed'
  | 'hand_filtered'
  | 'drift_threshold_crossed'
  | 'axiological_mark_applied'
  | 'detection_threshold_crossed'
  | 'spotlight_changed'
  | 'callback_eligibility_computed'
  // Ascendant self-action effects (THR-399)
  | 'self_action'
  // Ascendant buff consumption (THR-416)
  | 'buff_consumed'
  // Location action expansion (THR-401)
  | 'location_action_resolved'
  | 'location_property_decay'
  | 'location_countdown_expired'
  | 'location_flag_consumed'
  // Faction governance verbs (THR-400)
  | 'faction_stir_dissent'
  | 'faction_whisper_leader'
  | 'faction_recover_doctrine'
  | 'faction_surface_doubter'
  // Off-screen guild work for ambient members (THR-815)
  | 'faction_member_work'
  // A spotlight mortal's guild join resolved (THR-1640)
  | 'guild_join_resolved'
  // Schism — deferred faction-split divine action (THR-430)
  | 'schism_planted'
  | 'schism_resolved'
  | 'faction_reformed'
  // Faction succession (THR-432)
  | 'faction_succession'
  | 'faction_anoint_successor'
  // Faction internal-pressure resolver (THR-433)
  | 'faction_kindle_calling'
  // Survey people-layer prose composer (THR-415)
  | 'survey_prose_composed'
  // Mentor/apprentice lifecycle (THR-75)
  | 'mentorship_offered'
  | 'mentorship_started'
  | 'mentorship_lesson'
  | 'mentorship_graduated'
  | 'mentorship_surpassed'
  | 'mentorship_severed'
  // The Crossroads (THR-1926)
  | 'crossroads_lean_placed'
  | 'crossroads_lean_lifted'
  | 'crossroads_lean_outcome'
  | 'crossroads_lean_waiting'
  | 'crossroads_snapshot'
  // KPI harness (THR-457)
  | 'kpi'
  // Branching encounter curator boost (THR-452)
  | 'branching_curator_nudge'
  // Resolution input telemetry (THR-451)
  | 'resolution.input'
  // Doom identity milestone crossing (THR-293)
  | 'doom_milestone'
  // Outcome band prose selection (THR-460)
  | 'outcome_band_prose_selected'
  // Opening coloration line (THR-1635)
  | 'opening_coloration_bound'
  // The worldgen past (THR-1631)
  | 'world_past_seeded'
  // Cool-failure story-artifact guarantee (THR-571 C1)
  | 'outcome_story_artifact'
  // Interaction-gated camera centering (THR-463)
  | 'camera_center'
  // Aspect apex milestone (THR-479)
  | 'aspect_attained'
  | 'aspect_echoed'
  // Ascendant Beats — Divine Cadence (THR-500)
  | 'ascendant.beat.scheduled'
  | 'ascendant.beat.offered'
  | 'ascendant.beat.skipped'
  | 'ascendant.beat.resolved'
  | 'ascendant.beat.seeded'
  // Delivery-beat playback — Witness opens the scene on The First (THR-1650)
  | 'beat.delivery_played'
  | 'beat.delivery_skipped'
  // The quiet day between chapters — a world-opened chapter waits (THR-2266)
  | 'encounter.auto_open_held'
  // The opening — the meeting comes to the player (THR-1605 S1)
  | 'meeting.location_picked'
  // The cold open: the god remembers a piece of its past (2026-12-11)
  | 'cold_open.remembered'
  | 'meeting.essence_spent'
  // Meet The First resolutions — first emitted by THR-1714 (declared THR-868)
  | 'meeting.test_resolved'
  | 'meeting.bond_resolved'
  // The First keeps her trade (THR-1982)
  | 'first.trade.written'
  | 'encounter.filter.role_fit'
  | 'encounter.filter.reputation_fit'
  // The threading rite — one writer; The First is the first (THR-1644 S1)
  | 'thread.court_position_resolved'
  | 'rite.queued'
  | 'rite.applied'
  // The rite on screen (THR-1754 S2)
  | 'rite.degraded'
  // The opening — the doom clock waits for The First (THR-1646 S2)
  | 'doom.wake'
  // Which doom the world drew at its making (THR-1774)
  | 'doom.archetype_drawn'
  | 'doom.expiry_held'
  // Stay the Unmaking slows the clock (THR-2207)
  | 'doom.stay_applied'
  // The Doom feeds at a place (THR-2255)
  | 'doom.fed'
  | 'doom.feed_absorbed'
  | 'doom.feed_alert'
  | 'rival.grace_hold'
  | 'action.unlock.granted'
  // Ascendant expression cards (THR-508)
  | 'ascendant_expression'
  // Ascendant action primitives (THR-509) + chosen-faction consumer (THR-513)
  | 'ascendant_primitive'
  | 'chosen_faction_power'
  // Reach signature: Iron / Warhost (THR-550)
  | 'ascendant.signature.warhost'
  // Reach signature: Veil / Rend the Gate (THR-551)
  | 'ascendant.signature.rift'
  | 'ascendant.signature.rift_leak'
  // Reach signature: Stone / The Great Work (THR-552)
  | 'ascendant.signature.unique_location'
  // Encounter chapter archive (THR-603)
  | 'encounter.chapter_archived'
  // Encounter stakes line (THR-1727)
  | 'encounter.stakes_line'
  // Minimised-step hold (THR-1730)
  | 'encounter.player_hold_set'
  | 'encounter.player_hold_released'
  // A beat that did not stop the world (THR-2211)
  | 'encounter.stop_skipped'
  // Mortal economy — resource stock tiers (THR-615)
  | 'resource_stock_tier_change'
  // Mortal economy — trade cargo manifests (THR-616)
  | 'route_cargo_assigned'
  // Player action progression — god-side capability growth (THR-613)
  | 'ascendant.progression.practice'
  | 'ascendant.progression.tier_up'
  | 'ascendant.progression.deepening_enqueued'
  | 'ascendant.progression.milestone_enqueued'
  | 'ascendant.progression.control_release'
  // Divine economy — source upkeep charged from the primary sphere (THR-1747)
  | 'source_upkeep'
  // Notable agendas — living world (THR-630)
  | 'notable.agenda_launched'
  | 'notable.agenda_phase_advanced'
  | 'notable.agenda_countered'
  | 'notable.agenda_completed'
  | 'notable.roster_scan'
  // Route events — cargo manifests materialize encounters (THR-669)
  | 'route_event_scan'
  | 'route_event_seeded'
  // Army supply — provisions ride trade conduits (THR-626)
  | 'army_supply_scan'
  | 'army_supply_seeded'
  // Economic power — monopoly resolution + sphere drift (THR-617)
  | 'monopoly_transition'
  | 'economic_power_scan'
  | 'scarcity_arc_phase'
  // Companies — the group layer (THR-74)
  | 'group_phase'
  | 'group_formed'
  | 'group_dissolved'
  // NPC bands — companies get opposition their own size (THR-731)
  | 'band_spawned'
  | 'group_contested'
  // World-minted ambitions — events write mortal desire (THR-726)
  | 'ambition_minted'
  // Agent residence — origin + dwell, observed not written (THR-822)
  | 'agent_residence'
  // Nudge Model — WS0 engine substrate (THR-773)
  | 'nudge_played'
  | 'agent_broken'
  | 'agent_mended'
  // ─── Emitted-but-unregistered categories (THR-928) ────────────────────
  // Every category below is emitted by a live `emitTrace` call site and was
  // absent from this union, so the two vocabularies had silently diverged —
  // the THR-800 / THR-803 "two vocabularies that never intersected" shape.
  //
  // Being absent here is not cosmetic. `TRACE_CATEGORIES` seeds DebugPanel's
  // enabled-category set, and the panel filters on membership, so a category
  // missing from the pair was **invisible in the trace inspector** no matter
  // how faithfully it was emitted. That is an NFP #2 (inspectability) defect,
  // not a typing nicety.
  //
  // Three of these — graph_op_execution, choice_set_player_resolved and
  // choice_set_player_dismissed — already had a wired TraceEntry member and
  // already sat in TRACE_CATEGORIES, so their absence here made the
  // `TRACE_CATEGORIES: TraceCategory[]` annotation itself fail to typecheck.
  //
  // Membership predicate, re-runnable: any `category: '<literal>'` inside an
  // emitTrace call whose literal is not a member of this union. See the
  // regression gate in src/types/__tests__/trace-vocabulary.test.ts, which
  // fails if the set ever diverges again.
  | 'action'
  | 'aftermath_agent_relocation'
  | 'aftermath_invalid_tally_key'
  | 'aftermath_membership_change'
  | 'aftermath_reward_draw'
  | 'aftermath_reward_draw_empty'
  | 'aftermath_invalid_tally_key_rate_limited'
  | 'aftermath_sentinel_bound'
  | 'agent_validation'
  | 'agreement_expired'
  | 'agreement_settled'
  | 'debt_settle_noop'
  | 'ambition_progress'
  | 'bond_change_applied'
  | 'branch_decided'
  | 'chain_progress'
  | 'companion_departed'
  | 'companion_joined'
  | 'choice_set_player_dismissed'
  | 'choice_set_player_resolved'
  | 'complication_partial_progress'
  | 'consequence_applied'
  // The content query's two traces (THR-1487). Dotted rather than underscored so the
  // `content` category reads as one family in the inspector's filter list, the way the
  // sites that emit them read as one system.
  | 'content.query_resolved'
  | 'content.query_empty'
  | 'death_site_spirit_pressure'
  | 'debug_tick_batch'
  | 'tick_replayed'
  | 'divine_premonition'
  | 'economic_trait_acquired'
  | 'economic_trait_lost'
  | 'effect_reaction'
  | 'encounter'
  | 'encounter_seed_family_matched'
  | 'encounter_seed_waiting'
  | 'encounter_trait'
  | 'faction_action'
  | 'faction_bonus'
  | 'faction_promotion'
  | 'faction_reputation'
  | 'faction_reputation_gain_error'
  | 'faction_reputation_trait'
  | 'graph_op_execution'
  | 'relocation_arrived'
  | 'relocation_expired'
  // Appointments (THR-1479)
  | 'appointment_planted'
  | 'appointment_regime'
  | 'appointment_kept'
  | 'appointment_missed'
  | 'reputation_walk'
  | 'seed_context_inherited'
  | 'social_encounter_generation'
  | 'social_outcome'
  | 'trust_change'
  // Dotted categories. Each already had a wired TraceEntry member and was still
  // absent from this union, so the emitted trace could never be selected in the
  // inspector. Found by the regression gate, not by hand — a first scan keyed on
  // /[a-z0-9_]+/ misses every dotted name, and the same omission is why these
  // outlived the 34 above.
  // Edge integrity (THR-1177)
  | 'edge_schema_refused'
  | 'chronicle.aggregated'
  | 'chronicle.aggregate_failed'
  // Chronicle growth gate — a stranger's growth left out (THR-1986)
  | 'chronicle.intake.skipped'
  // Alert news kept in the Chronicle (THR-1896)
  | 'chronicle.intake.alert'
  | 'naming.constrained_reject'
  | 'rival.scheme_phase_advanced'
  | 'rival.scheme_materialized'
  // Rival temper (THR-2185)
  | 'rival.hostility_changed'
  // Rebuke landed on a rival-pressed place (THR-2209)
  | 'rival.rebuked'
  // Effect vocabulary activation (THR-1239)
  | 'effect.event_raised'
  | 'effect.charge_spent'
  // Overlay / rule-override persistence (THR-1240)
  | 'effect.overlay_applied'
  | 'effect.overlay_expired'
  // Rule-override consumption at owning sites (THR-1241)
  | 'effect.rule_override_consumed'
  // Consolidation — the two primitives wired in stage 4 (THR-1242)
  | 'effect.suppressed'
  | 'effect.revealed'
  // The binder — scored cast/stage binding + persistence ledger (THR-1296)
  | 'binding_decision'
  | 'binding_severed'
  | 'binder_mint'
  // One geography — the Area partition minted at worldgen (THR-1155)
  | 'area_coverage'
  // Realms — a nation founded at worldgen (THR-1155)
  | 'realm_founded'
  // World scenario — faith and politics at game start, once per world (THR-1632)
  | 'worldgen_scenario_applied'
  // Realms — the political map rebuilt from the towns they hold (THR-1155)
  | 'realm_projection_rebuilt'
  // Realms — a town changed hands, so the border moved (THR-1155)
  | 'realm_territory_change'
  // The ref router — where the player's navigation went, and where it did not (THR-1490).
  // Interfaces in `src/types/traces/ui-traces.ts`.
  | 'ui_ref_opened'
  | 'ui_ref_unroutable'
  // The view-model seam — a selector fell back instead of building (THR-1822).
  | 'view_fallback'
  // The home list — a homed surface held behind the foreground, or fallen back (THR-1877).
  | 'ui_stage'
  // The map camera — a programmatic camera move (THR-1900).
  | 'ui_map_camera_jump'
  // The map lens — a lens turned on, off or over (THR-1878).
  | 'ui_map_lens_changed'
  // Card-first arming — a card armed, staged, cast, refused or disarmed (THR-1914).
  | 'ui_card_arm'
  // Fights — one per fight step (THR-1537). Interfaces in `src/types/traces/fight-traces.ts`.
  | 'fight.step'
  // Fights — the clock writer and the one end per fight (THR-1538).
  | 'fight.clock'
  | 'fight.end'
  // Fights — one per runtime fork decision (THR-1540).
  | 'fight.fork'
  // Fights — the fighter-side ending, once per fight (THR-1548).
  | 'fight.ending'
  // War news — one per reportWar call (THR-1564). Interface in `src/types/traces/war-traces.ts`.
  | 'war.reported'
  // Monsters — the card at mint and at legendary hardening (THR-1544).
  // Interfaces in `src/types/traces/monster-traces.ts`.
  | 'monster.minted'
  | 'monster.hardened'
  // Monsters — what felling or driving one off did to its lair (THR-1546).
  | 'monster.felled'
  | 'monster.driven_off'
  // Fights — the lair-arrival trigger, spawned or skipped (THR-1547).
  // Interface in `src/types/traces/monster-traces.ts`.
  | 'fight.trigger'
  // Hunts — a hunter finished tracking a beast (THR-1560).
  // Interface in `src/types/traces/monster-traces.ts`.
  | 'hunt.tracked'
  // Sphere scores — pressure resolved / bag seeded (THR-1768).
  // Interfaces in `src/types/traces/sphere-traces.ts`.
  | 'sphere_pressure'
  | 'sphere_seeded'
  // A hex-aimed push anchored on a place, or dropped (THR-2087)
  | 'sphere_pressure.hex_resolved'
  | 'sphere_pressure.hex_unanchored'
  // The god's push at a town re-aimed onto one of its Places (THR-2094)
  | 'sphere_pressure.town_resolved'
  // Buy your spheres — the bought vector was missing or invalid, preset used (THR-1749)
  | 'sphere_points.fallback'
  // Dominion — the god's home turf (THR-1748). Interfaces in `src/types/traces/dominion-traces.ts`.
  | 'dominion.band_change'
  | 'dominion.tend'
  | 'dominion.neglect'
  | 'dominion.raid'
  | 'dominion.attunement'
  | 'dominion.seat_floor'
  | 'dominion.read'
  // Dominion lens projection rebuilt (THR-1750)
  | 'dominion.lens_rebuilt'
  // The account record — what carries between runs (THR-1813). Interfaces in `src/types/traces/account-traces.ts`.
  | 'account.loaded'
  | 'account.saved'
  | 'account.unreadable'
  | 'account.world_shaped'
  | 'account.places_tilted'
  | 'harvest.divine_echo_picked'
  // Choices widen across runs (THR-1844)
  | 'account.hunger_woken'
  | 'account.cards_unsealed'
  // Echoes stand in the new world (THR-1843)
  | 'echo.seeded'
  | 'echo.seed_skipped'
  // The end of the age — Twilight beats and World-Soul memories (THR-1381). Interfaces in `src/types/traces/account-traces.ts`.
  | 'age.ended'
  | 'age.season_turned' // the god's season turned (ageSeason.ts)
  | 'age.close_waits' // a won age waits for the First's Return (ageCloses.ts)
  | 'twilight.beats_built'
  | 'twilight.first_lines' // THR-2229
  | 'twilight.fallback'
  | 'resonance.memory_captured'
  | 'resonance.memory_evicted'
  // Item generator — a generated item minted, or the generator gave up (THR-1570).
  // Interfaces in `src/types/traces/item-generator-traces.ts`.
  | 'item.generated'
  | 'item.generate_fallback'
  // Found things in the reward draw (THR-1626).
  | 'reward.generated'
  // Luck protection for the player's own mortals — the marble bag and the
  // Legendary deadline (Game Design Laws § I). Interfaces in
  // `src/types/traces/luck-traces.ts`.
  | 'luck.bag_roll'
  | 'luck.legendary_cycle';

export const TRACE_CATEGORIES: TraceCategory[] = [
  'edge_schema_refused',
  'area_coverage',
  'realm_founded',
  'worldgen_scenario_applied',
  'realm_projection_rebuilt',
  'realm_territory_change',
  'ui_ref_opened',
  'ui_ref_unroutable',
  'view_fallback',
  'ui_stage',
  'ui_map_camera_jump',
  'ui_map_lens_changed',
  'ui_card_arm',
  'action_selection', 'narrative_generation', 'context_harvest',
  'dilemma_resolution', 'tick_summary', 'encounter_resolution',
  'encounter_step_prose_recorded',
  'surface_fragments_bound',
  'familiarity_change', 'movement', 'intervention_effect',
  'influence.applied', 'influence.no_lean',
  'action_execution', 'modifier_resolution',
  'prosperity_tick', 'wealth_delta', 'econ_shock_seeded',
  'trade_route_volume_change', 'trade_route_dissolved', 'trade_route_upkeep',
  'economy.purse.day', 'economy.purse.band_change', 'economy.purse.army_raised',
  'economy.means.birth', 'economy.means.shift', 'economy.world.shift',
  'encounter.place.held', 'encounter.place.guild_held',
  'economy.founding.patron', 'economy.commission', 'economy.bounty',
  'war.aim.picked', 'war.aim.defend', 'war.aim.hold', 'war.aim.reaim', 'war.aim.value_fallback',
  'faction.embargo.laid', 'faction.embargo.lifted',
  'undertaking.economy.found_town', 'undertaking.economy.found_town_refused',
  'undertaking.economy.open_lane', 'undertaking.economy.found_guild',
  'undertaking.economy.trade_pay', 'undertaking.economy.ambition_met',
  'undertaking.economy.raise_building',
  'oath_sworn', 'oath_refused', 'oath_broken', 'rebellion',
  'oath_wages',
  'oath_raise_funded',
  'settlement_economy_day', 'settlement_growth',
  'settlement_building_raised', 'settlement_building_lost', 'settlement_building_idle',
  'surplus_route_born', 'surplus_route_ended',
  'settlement_land_shock', 'settlement_happiness',
  'settlement_tier_change', 'target_action_filter',
  'founded_place_culture',
  'journey.choice_applied',
  'journey.vision_scene', 'journey.ordeal_roll',
  'journey.start_floor',
  'apotheosis.hand_built', 'apotheosis.premonition',
  'apotheosis.first_offer', 'apotheosis.first_passed', 'journey.return_waits',
  'hex_state', 'unrest_tick', 'saturation_tick', 'location_trait', 'artifact_trait',
  'unrest.target', 'unrest.leave', 'unrest.leave.none', 'unrest.leave.skipped', 'unrest.riot_seed',
  'larder.seed',
  'prayer.opened', 'prayer.answered', 'prayer.unbidden', 'prayer.closed',
  'prayer.faith_lapsed', 'prayer.faith_starved', 'prayer.slight_landed',
  'prayer.blessed_holding', 'prayer.claim_income',
  'battle_recorded', 'fight_recorded',
  'economic_chronicle', 'encounter_awareness', 'faction_awareness',
  'encounter_cache', 'encounter_filter', 'idle_decision',
  'attention.story_breath_start', 'attention.routine_suppressed',
  'attention.story_waits_its_turn',
  'encounter.tellings_capped',
  'agent.restless_road',
  'first_path_recalled',
  'first_path_road',
  'want_aim_set_out',
  'encounter_scoring', 'road_hex_transition', 'agent_reroute',
  'return_resolution', 'ripple_consequence', 'control_effect',
  'doom_card', 'mandate_checkpoint', 'mandate_milestone_prose',
  'mandate_baseline_settled',
  'mandate_ledger_credit',
  'mandate.deed_credit',
  'mandate.race_turned',
  'mandate.win_path_moved',
  'map.god_move_ask',
  'revelation', 'tick_health', 'tick_crash',
  'agent_revelation', 'interaction_depth',
  'faction_ambition',
  'reputation_trait',
  'rarity_graduation',
  'rarity_importance',
  'divine_proximity_phase',
  'divine_proximity_accumulation',
  'prose_rarity_bias',
  'encounter_promotion',
  'curator_decision',
  'attention_pool',
  'story_beat_queue',
  'thread_story_composed',
  'slot_overflow',
  'slot_disposal',
  'condition_overflow',
  'slot_expansion',
  'meeting_sensing',
  'meeting_testing',
  'meeting_spark',
  'meeting_bond',
  'settlement_genome',
  'settlement_reassessment',
  'culture_generation',
  'culture_sublocation',
  'culture_phonetic_signature_built',
  'phonetic_name_generated',
  'strategic_candidate_board',
  'strategic_action_started',
  'strategic_project_progress',
  'strategic_world_change',
  'strategic_control_lifecycle',
  'undertaking_outcome_event',
  'grievance_transition',
  'ambition_displaced',
  'want_ended',
  'want_mood',
  'spotlight_pull',
  'covet_rivalry_seeded',
  'undertaking_cell_unreachable',
  'undertaking_tier_defaulted',
  'undertaking_reader',
  'ring_run',
  'plot_resolved',
  'power_learned',
  'condition_inflicted',
  'spell.seeded',
  'spell.cast_resolved',
  'spell.backlash',
  'effect.teleported',
  'spell.cast_decided',
  'spell.library_built',
  'spell.generated',
  'spell.generate_fallback',
  'spell.notice_placed',
  'spell.granted',
  'spell.grant_skipped',
  'spell.tome_unread',
  'spell.divine_teaching_priced',
  'spell.divine_echo',
  'power.innate_stamped',
  'undertaking_checkpoint',
  'undertaking_fork',
  'follow_change',
  'moment_surface',
  'calling_change',
  'decision_board_comparison',
  'decision_board_error',
  'engagement_decision',
  'omen_selection',
  'omen_beat',
  // Mortal economy — resource stock tiers (THR-615)
  'resource_stock_tier_change',
  // Mortal economy — trade cargo manifests (THR-616)
  'route_cargo_assigned',
  // Fix: three TraceEntry members that were defined but missing from this array (THR-111)
  'graph_op_execution',
  'choice_set_player_resolved',
  'choice_set_player_dismissed',
  // New encounter aftermath traces (THR-111)
  'cli_auto_aftermath',
  'encounter_aftermath_applied',
  'encounter_aftermath_effect',
  'encounter_seed_planted',
  'encounter_seed_triggered',
  'encounter_notification',
  'hidden_mark_placed',
  'loss_mark',
  'hidden_mark_revealed',
  'intelligence_granted',
  'intelligence_referenced',
  'authored_attachment_created',
  // Complication outcome traces (THR-20)
  'complication_selection',
  // Multi-target aftermath traces (THR-114)
  'aftermath_target_resolved',
  'faction_reputation_changed',
  // Reputation unification (THR-1206)
  'reputation_with_changed',
  'reputation_with_pruned',
  'reputation_set_applied',
  'reputation_lost_encounter_settled',
  'condition_applied',
  'condition_removed',
  // Location conditions (THR-1143)
  'location_condition_applied',
  'aftermath_target_invalid',
  // Nudge card dispatch (THR-885)
  'nudge_cost_charged',
  'nudge_dispatch_failed',
  'nudge_attunement_unlock',
  'essence_movement_roll',
  // World-shaping aftermath traces (THR-115)
  'artifact_spawned',
  'omen_emitted',
  'omen_decayed',
  // The Compulsion — per-agent decision urges (THR-886)
  'compulsion_planted',
  'compulsion_decayed',
  'faction_splintered',
  'faction_absorbed',
  'faction_dissolved',
  'faction_war_declared',
  'faction_peace_forced',
  // Causation + conditional aftermath traces (THR-116)
  'causation_edge_created',
  'causation_edge_creation_skipped',
  'aftermath_effect_skipped_by_when',
  'aftermath_effect_when_passed',
  'thread_mutation_applied',
  'thread_mutation_skipped',
  // Intelligence reliability decay traces (THR-137)
  'intelligence_decayed',
  // Secrets & Favors traces (THR-30)
  'secret_discovered',
  'secret_revealed',
  'favor_created',
  'favor_redeemed',
  'favor_broken',
  'favor_tension',
  'secret_decayed',
  // Portfolio-pinning traces (THR-148)
  'portfolio.pinned',
  'portfolio.unpinned',
  // Ruins layer (PR 1 — THR-149)
  'ruins.clue_discovered',
  'ruins.clue_consumed',
  'ruins.clue_decayed',
  'ruins.clue_rumor_sweep',
  'ruins.clue_sharpened',
  'ruins.lead_found',
  'ruins.delve_admitted',
  'ruins.delve_blocked',
  'ruins.delve_beat',
  'ruins.delve_emergence',
  'ruins.delve_consequence',
  'ruins.ruin_transformed',
  'ruins.pop_stream',
  'ruins.pop_holder_changed',
  'ruins.pop_stream_decayed',
  'ruins.divine_mark_composed',
  'ruins.divine_mark_discovered',
  'ruins.clue_suppressed_no_eligible_recipient',
  'ruins.clue_receiver_selected',
  'ruins.density_seeded',
  // Delve variant traces (THR-152)
  'ruins.delve_start',
  'ruins.delve_tick',
  'ruins.delve_success',
  'ruins.delve_partial',
  'ruins.delve_fail',
  'ruins.delve_aborted',
  'ruins.schema_drift',
  // Transformation traces (THR-153)
  'ruins.elder_essence_awarded',
  'ruins.foundation_sphere_found',
  'ruins.emergence_orphaned',
  // Quest hook traces (THR-156)
  'ruins.quest_hook_issued',
  'ruins.quest_hook_suppressed',
  // Siege attention tier traces (THR-18)
  'siege_spotlight_fired',
  'siege_regional_seeded',
  // Ambient agent phase profiling (THR-186)
  'tick_phase_profile',
  // Encounter cache rebuild tracking (THR-187)
  'encounter_cache_rebuild',
  // Tick-loop observability (THR-580)
  'tick_profile',
  'distance_matrix_rebuild',
  // Incident snapshot capture (THR-1134)
  'incident_bundle',
  // Hex→actor index unresolved actors warning (THR-188)
  'engine_warning',
  // Effect shells (THR-53)
  'effect_shell',
  // Encounter foreshadowing traces (THR-389)
  'foreshadowing',
  // Composition phase runner (THR-225)
  'composition.phase_activated',
  'composition.failed',
  'composition.phase_eval_failed',
  // Composition dual-voice story-beat wiring (THR-254)
  'composition.story_beat_template_missing',
  // Encounter Experience traces (THR-339)
  'forecast_computed',
  'hand_filtered',
  'drift_threshold_crossed',
  'axiological_mark_applied',
  'detection_threshold_crossed',
  'spotlight_changed',
  'callback_eligibility_computed',
  // Ascendant self-action effects (THR-399)
  'self_action',
  // Ascendant buff consumption (THR-416)
  'buff_consumed',
  // Location action expansion (THR-401)
  'location_action_resolved',
  'location_property_decay',
  'location_countdown_expired',
  'location_flag_consumed',
  // Faction governance verbs (THR-400)
  'faction_stir_dissent',
  'faction_whisper_leader',
  'faction_recover_doctrine',
  'faction_surface_doubter',
  // Off-screen guild work for ambient members (THR-815)
  'faction_member_work',
  // A spotlight mortal's guild join resolved (THR-1640)
  'guild_join_resolved',
  // Schism — deferred faction-split divine action (THR-430)
  'schism_planted',
  'schism_resolved',
  'faction_reformed',
  // Faction succession (THR-432)
  'faction_succession',
  'faction_anoint_successor',
  // Faction internal-pressure resolver (THR-433)
  'faction_kindle_calling',
  // Survey people-layer prose composer (THR-415)
  'survey_prose_composed',
  // Mentor/apprentice lifecycle (THR-75)
  'mentorship_offered',
  'mentorship_started',
  'mentorship_lesson',
  'mentorship_graduated',
  'mentorship_surpassed',
  'mentorship_severed',
  // The Crossroads (THR-1926)
  'crossroads_lean_placed',
  'crossroads_lean_lifted',
  'crossroads_lean_outcome',
  'crossroads_lean_waiting',
  'crossroads_snapshot',
  // KPI harness (THR-457)
  'kpi',
  // Branching encounter curator boost (THR-452)
  'branching_curator_nudge',
  // Resolution input telemetry (THR-451)
  'resolution.input',
  // Fights — one per fight step (THR-1537)
  'fight.step',
  // Fights — the clock writer and the one end per fight (THR-1538)
  'fight.clock',
  'fight.end',
  // Fights — one per runtime fork decision (THR-1540)
  'fight.fork',
  // Fights — the fighter-side ending (THR-1548)
  'fight.ending',
  // War news — one per reportWar call (THR-1564)
  'war.reported',
  // Monsters — the card at mint and at legendary hardening (THR-1544)
  'monster.minted',
  'monster.hardened',
  // Monsters — felled / driven off (THR-1546)
  'monster.felled',
  'monster.driven_off',
  // Fights — the lair-arrival trigger (THR-1547)
  'fight.trigger',
  // Hunts — tracking finished (THR-1560)
  'hunt.tracked',
  // Sphere scores — pressure resolved / bag seeded (THR-1768)
  'sphere_pressure',
  'sphere_seeded',
  // Hex-aimed pushes (THR-2087)
  'sphere_pressure.hex_resolved',
  'sphere_pressure.hex_unanchored',
  // Town pushes re-aimed onto a Place (THR-2094)
  'sphere_pressure.town_resolved',
  // Buy your spheres — preset fallback (THR-1749)
  'sphere_points.fallback',
  // Dominion (THR-1748)
  'dominion.band_change',
  'dominion.tend',
  'dominion.neglect',
  'dominion.raid',
  'dominion.attunement',
  'dominion.seat_floor',
  'dominion.read',
  'dominion.lens_rebuilt',
  // The account record (THR-1813)
  'account.loaded',
  'account.saved',
  'account.unreadable',
  'account.world_shaped',
  'account.places_tilted',
  'harvest.divine_echo_picked',
  // Choices widen across runs (THR-1844)
  'account.hunger_woken',
  'account.cards_unsealed',
  // Echoes stand in the new world (THR-1843)
  'echo.seeded',
  'echo.seed_skipped',
  // The end of the age (THR-1381)
  'age.ended',
  'age.close_waits',
  'age.season_turned',
  'twilight.beats_built',
  'twilight.first_lines',
  'twilight.fallback',
  'resonance.memory_captured',
  'resonance.memory_evicted',
  // Item generator — minted / fell back (THR-1570)
  'item.generated',
  'item.generate_fallback',
  // Found things in the reward draw (THR-1626)
  'reward.generated',
  // Luck protection — marble bag rolls and Legendary cycles (Game Design Laws § I)
  'luck.bag_roll',
  'luck.legendary_cycle',
  // Doom identity milestone crossing (THR-293)
  'doom_milestone',
  // Outcome band prose selection (THR-460)
  'outcome_band_prose_selected',
  // Opening coloration line (THR-1635)
  'opening_coloration_bound',
  // The worldgen past (THR-1631)
  'world_past_seeded',
  // Cool-failure story-artifact guarantee (THR-571 C1)
  'outcome_story_artifact',
  // Interaction-gated camera centering (THR-463)
  'camera_center',
  // Aspect apex milestone (THR-479)
  'aspect_attained',
  'aspect_echoed',
  // Ascendant Beats — Divine Cadence (THR-500)
  'ascendant.beat.scheduled',
  'ascendant.beat.offered',
  'ascendant.beat.skipped',
  'ascendant.beat.resolved',
  'ascendant.beat.seeded',
  // Delivery-beat playback (THR-1650)
  'beat.delivery_played',
  'beat.delivery_skipped',
  // The quiet day between chapters (THR-2266)
  'encounter.auto_open_held',
  // The opening (THR-1605 S1)
  'meeting.location_picked',
  'cold_open.remembered',
  'meeting.essence_spent',
  // Meet The First resolutions (THR-1714)
  'meeting.test_resolved',
  'meeting.bond_resolved',
  // The First keeps her trade (THR-1982)
  'first.trade.written',
  'encounter.filter.role_fit',
  'encounter.filter.reputation_fit',
  // The threading rite (THR-1644 S1)
  'thread.court_position_resolved',
  'rite.queued',
  'rite.applied',
  'rite.degraded',
  // The opening (THR-1646 S2)
  'doom.wake',
  'doom.archetype_drawn',
  'doom.expiry_held',
  'doom.stay_applied',
  'doom.fed',
  'doom.feed_absorbed',
  'doom.feed_alert',
  'rival.grace_hold',
  'action.unlock.granted',
  // Ascendant expression cards (THR-508)
  'ascendant_expression',
  // Ascendant action primitives (THR-509) + chosen-faction consumer (THR-513)
  'ascendant_primitive',
  'chosen_faction_power',
  // Emergent personality traits (THR-527)
  'personality_trait_emerged',
  // Origin-vignette birth seeding of the personality baseline (THR-561)
  'personality_origin_seeded',
  // Core personality foundation layer (THR-542)
  'core_personality',
  // Autonomous in-encounter choice (THR-530)
  'reaction_selected',
  // Divine Receipt — player action resolution feedback (THR-727)
  'player_receipt',
  // A player's aftermath pick refused by the resolver (THR-1777)
  'aftermath_reaction_refused',
  'receipt.target_changes', 'beat.gift_placed',
  // What an economic card changed on its target (THR-1968)
  'receipt.economy',
  // Spine gifts wait for the player (THR-1647)
  'beat.spine_deferred',
  // The arrival hands the player into the first beat (THR-1716)
  'beat.arrival_offer',
  // A bonded First's opening beat settles as already played (THR-1786)
  'beat.settled_as_played',
  'progression.rung_opened',
  'progression.rung_gift_offered',
  'offering.offered',
  'offering.taken',
  'offering.passed',
  'clock.first_run',
  'clock.stopped',
  // Reach signature: Iron / Warhost (THR-550)
  'ascendant.signature.warhost',
  // Reach signature: Veil / Rend the Gate (THR-551)
  'ascendant.signature.rift',
  'ascendant.signature.rift_leak',
  // Reach signature: Stone / The Great Work (THR-552)
  'ascendant.signature.unique_location',
  // Encounter chapter archive (THR-603)
  'encounter.chapter_archived',
  // Encounter stakes line (THR-1727)
  'encounter.stakes_line',
  // Minimised-step hold (THR-1730)
  'encounter.player_hold_set',
  'encounter.player_hold_released',
  // A beat that did not stop the world (THR-2211)
  'encounter.stop_skipped',
  // Player action progression — god-side capability growth (THR-613)
  'ascendant.progression.practice',
  'ascendant.progression.tier_up',
  'ascendant.progression.deepening_enqueued',
  'ascendant.progression.milestone_enqueued',
  'ascendant.progression.control_release',
  // Divine economy — source upkeep (THR-1747)
  'source_upkeep',
  // Notable agendas — living world (THR-630)
  'notable.agenda_launched',
  'notable.agenda_phase_advanced',
  'notable.agenda_countered',
  'notable.agenda_completed',
  'notable.roster_scan',
  // Route events (THR-669)
  'route_event_scan',
  'route_event_seeded',
  // Army supply (THR-626)
  'army_supply_scan',
  'army_supply_seeded',
  // Economic power (THR-617)
  'monopoly_transition',
  'economic_power_scan',
  'scarcity_arc_phase',
  // Companies — the group layer (THR-74)
  'group_phase',
  'group_formed',
  'group_dissolved',
  // NPC bands (THR-731)
  'band_spawned',
  'group_contested',
  // World-minted ambitions (THR-726)
  'ambition_minted',
  // Agent residence (THR-822)
  'agent_residence',
  // Nudge Model — WS0 engine substrate (THR-773)
  'nudge_played',
  'agent_broken',
  'agent_mended',
  // Emitted-but-unregistered categories (THR-928). Registering them here is what
  // makes them selectable — and therefore visible — in the DebugPanel trace
  // inspector. Until now each was emitted faithfully and then filtered out of
  // the panel, because DebugPanel seeds its enabled set from this array.
  'action',
  'aftermath_agent_relocation',
  'aftermath_invalid_tally_key',
  'aftermath_membership_change',
  'aftermath_reward_draw',
  'aftermath_reward_draw_empty',
  'aftermath_invalid_tally_key_rate_limited',
  'aftermath_sentinel_bound',
  'agent_validation',
  'ambition_progress',
  'agreement_expired',
  'agreement_settled',
  'debt_settle_noop',
  'bond_change_applied',
  'branch_decided',
  'chain_progress',
  'companion_departed',
  'companion_joined',
  'complication_partial_progress',
  'consequence_applied',
  'content.query_resolved',
  'content.query_empty',
  'death_site_spirit_pressure',
  'debug_tick_batch',
  'tick_replayed',
  'divine_premonition',
  'economic_trait_acquired',
  'economic_trait_lost',
  'effect_reaction',
  'encounter',
  'encounter_seed_family_matched',
  'encounter_seed_waiting',
  'encounter_trait',
  'faction_action',
  'faction_bonus',
  'faction_promotion',
  'faction_reputation',
  'faction_reputation_gain_error',
  'faction_reputation_trait',
  'relocation_arrived',
  'relocation_expired',
  // Appointments (THR-1479)
  'appointment_planted',
  'appointment_regime',
  'appointment_kept',
  'appointment_missed',
  'reputation_walk',
  'seed_context_inherited',
  'social_encounter_generation',
  'social_outcome',
  'trust_change',
  'chronicle.aggregated',
  'chronicle.aggregate_failed',
  'chronicle.intake.skipped',
  'chronicle.intake.alert',
  'naming.constrained_reject',
  'rival.scheme_phase_advanced',
  'rival.scheme_materialized',
  'rival.hostility_changed',
  'rival.rebuked',
  'effect.event_raised',
  'effect.charge_spent',
  'effect.overlay_applied',
  'effect.overlay_expired',
  'effect.rule_override_consumed',
  'effect.suppressed',
  'effect.revealed',
  // The binder (THR-1296)
  'binding_decision',
  'binding_severed',
  'binder_mint',
];

/** Base shape for all trace entries */
/**
 * Trace: a generic writer chokepoint refused an edge that violated EDGE_SCHEMA (THR-1177).
 *
 * Emitted from `graphOpExecutor.executeAddEdge` and
 * `strategicGraphOps.createRelationEdge` when the proposed edge's type is unregistered
 * or an endpoint's node type is not what the family declares. The write is refused
 * fail-soft — the op returns its failure shape and nothing throws (NFP #4).
 *
 * **Volume is a signal, not noise.** A healthy world emits ZERO of these: the
 * seed-42/medium/120-tick smoke asserts exactly that. A run that starts emitting them
 * means either content is authoring an edge shape the schema forbids, or a schema row
 * has drifted from a deliberate writer — the THR-1176 `belongs_to` case. Read the
 * `reason` to tell those apart: `unknown_type` is almost always content reaching for a
 * family nobody registered, while `source_type`/`target_type` is usually drift.
 */
export interface EdgeSchemaRefusedTrace extends TraceBase {
  category: 'edge_schema_refused';
  /** The edge family that was refused — may not be a registered EdgeType at all. */
  edgeType: string;
  /** Which chokepoint refused it, so the offending writer is one grep away. */
  chokepoint: 'graph_op_add_edge' | 'create_relation_edge';
  reason: 'unknown_type' | 'source_type' | 'target_type';
  sourceId: string;
  targetId: string;
  /** Resolved node types; `undefined` when the node did not exist. */
  sourceNodeType?: string;
  targetNodeType?: string;
}

/**
 * One geography — emitted once per world at the Area mint (THR-1155).
 *
 * `unstamped` is the count of land hexes the detector left with no `regionId` after
 * the nearest-cluster fill. It must be 0: an Area is a game object a hex belongs to,
 * so a land hex without one is a hole that an `'region'`-scoped effect, an `$area`
 * sentinel or the chronicle's region line will fall through. The coverage test
 * asserts it against generated worlds rather than a fixture, because the hole this
 * replaces was a property of real terrain (islands the watershed could not reach),
 * and no fixture would have had one.
 */
export interface AreaCoverageTrace extends TraceBase {
  category: 'area_coverage';
  /** Areas minted — one `region` node each. */
  areas: number;
  /** Land hexes the partition covers. */
  hexes: number;
  /** Land hexes with no Area. Must be 0. */
  unstamped: number;
}

/**
 * One Realm founded at worldgen (THR-1155) — one per culture domain.
 *
 * `heldLocations` counts the `controls` edges the mint wrote, never *holdings*: that
 * noun belongs to the `owns` edge (THR-1314), and a Realm does not own its towns, it
 * holds them. `seatLocationId` is null when the domain seated no settlement at all —
 * a court with no hall, which the fail-soft table permits and the capital marker skips.
 */
export interface RealmFoundedTrace extends TraceBase {
  category: 'realm_founded';
  /** The Realm faction node id. */
  realmId: string;
  /** The culture whose domain this Realm is. */
  cultureId: string;
  /** The Location its court sits in, or null when it holds none. */
  seatLocationId: string | null;
  /** How many Locations it holds at tick 0. */
  heldLocations: number;
}

/**
 * The world scenario block applied at worldgen (THR-1632) — once per world. Lists every
 * congregation, the holy-place floor per culture (`shortBy` > 0 when a heartland had no
 * room), the fringe links written and the settlements beyond reach, the town guilds
 * labelled, the pilgrim routes seeded, and every skip by id with its reason.
 */
export interface WorldgenScenarioAppliedTrace extends TraceBase {
  category: 'worldgen_scenario_applied';
  scenario: {
    templeCongregationsPerCulture: number;
    holyPlacesMinPerCulture: number;
    wildernessProvinceCount: number;
    cornerWildernessCount: number;
    cultureFringeMaxHexes: number;
    seedCongregationPilgrimRoutes: boolean;
    labelSettlementGuilds: boolean;
  };
  congregations: Array<{ id: string; cultureId: string; veneratedSphere: string | null; seatId: string | null; hallCount: number }>;
  holyPlaces: Record<string, { before: number; added: number; shortBy: number }>;
  fringe: { linked: number; outOfRange: number };
  settlementGuildsLabelled: number;
  pilgrimRoutes: number;
  skipped: Array<{ step: 'congregation' | 'holy' | 'fringe' | 'guild' | 'route'; id: string; reason: string }>;
}

/**
 * The political map rebuilt (THR-1155) — once per rebuild, never per tick.
 *
 * `reason` is the point of this trace. `'version'` is the healthy path: a writer moved
 * a `controls` edge and called `touchStructure`, so the projection rebuilt when it was
 * asked for. `'fingerprint'` means the edges changed and the version did **not** — a
 * writer forgot to bump, the belt caught it, and the map is right one read late. A
 * `'fingerprint'` line in a test run is a defect to fix at its writer, not a feature to
 * rely on.
 */
export interface RealmProjectionTrace extends TraceBase {
  category: 'realm_projection_rebuilt';
  reason: 'version' | 'fingerprint';
  /** Realms with territory — a Realm holding nothing is not on the map. */
  realms: number;
  /** Hexes some Realm claims. */
  claimedHexes: number;
  /** Hexes beyond every Realm's reach. Wilderness, reported rather than hidden. */
  unclaimedHexes: number;
  /** The counter the version check read, so a stale read is legible after the fact. */
  structuralCacheVersion: number;
}

/**
 * A town changed hands (THR-1155) — the one runtime producer of a faction's `controls`
 * edge, emitted once per conquered Location.
 *
 * `outcome` says which of the four things happened, and the three that are *not* a
 * transfer are the reason this trace exists rather than a boolean. `'taken'` is a
 * retarget (the town had a holder and now has another); `'claimed'` is a fresh edge on
 * ground nobody held, which is the rule *the army that sacks a town takes it* rather
 * than *takes it from someone*; `'retained'` is a double aftermath over the victor's
 * own town, where nothing is written and saying so is the point; `'vacated'` is the old
 * power vacuum, still reached when the victor army belongs to no faction at all.
 */
export interface RealmTerritoryChangeTrace extends TraceBase {
  category: 'realm_territory_change';
  outcome: 'taken' | 'claimed' | 'retained' | 'vacated';
  /** The Location that changed hands. */
  locationId: string;
  /** The Realm that held it, or `null` on `'claimed'` — nobody held it. */
  fromFactionId: string | null;
  /** The Realm that holds it now, or `null` on `'vacated'` — nobody holds it. */
  toFactionId: string | null;
  /** The army whose victory did it, so the line can name the war it came from. */
  victorArmyId: string;
  /** Whether a seat moved with the town — the court a conquest can take by accident. */
  seatMoved: boolean;
}

// ─── Effect vocabulary activation (THR-1239) ────────────────────────
//
// Categories are dotted (`effect.*`), matching the `chronicle.*` / `naming.*` /
// `rival.*` precedent. They are deliberately NOT folded into `effect_reaction`:
// that category carries action-trigger firings, and an event *raise* is a
// different question ("did the production site fire at all?") from a reaction
// ("did an attachment respond?"). Answering the first from the second is exactly
// the confusion the raise sites were added to end.

/**
 * Trace: a production site raised an `EffectEvent` for an agent.
 *
 * `reactivesFired` is the payload the raise actually produced — a raise that
 * fires with `reactivesFired: 0` still proves the site is live, which is the
 * distinction a dead executor family could not previously be diagnosed against.
 */
export interface EffectEventRaisedTrace extends TraceBase {
  category: 'effect.event_raised';
  /** The `EffectEvent['type']` raised — e.g. 'entered_hex', 'combat_started'. */
  event: string;
  agentId: string;
  /** How many reactive effects the event triggered on this agent. */
  reactivesFired: number;
  /** The site that raised it, so the producer is one grep away. */
  site: string;
}

/** Trace: a `consumable_charge` charge was spent on a matching-reach step. */
export interface EffectChargeSpentTrace extends TraceBase {
  category: 'effect.charge_spent';
  attachmentId: string;
  attachmentName: string;
  /** Bearer of the attachment (the agent who completed the step). */
  agentId: string;
  /** Reach of the step that consumed the charge. */
  reach: string;
  chargesRemaining: number;
  /** True when this spend emptied the attachment and `destroyOnEmpty` is set. */
  destroyed: boolean;
}

/**
 * Trace: a terrain overlay or rule override was persisted, or expired off.
 *
 * These are the two halves of one lifecycle and share a shape deliberately — the
 * question a reader asks of the buffer is "what is currently in force on this hex
 * / this agent, and when does it lift?", which is answered by pairing an
 * `applied` against its `expired`. Splitting them into unrelated shapes would
 * make that pairing a join rather than a filter.
 *
 * `key` is the collection key, not the source: `hexKey(col, row)` for a terrain
 * overlay, the agent id for a rule override.
 */
export interface EffectOverlayTrace extends TraceBase {
  category: 'effect.overlay_applied' | 'effect.overlay_expired';
  kind: 'terrain' | 'rule';
  /** `hexKey(col,row)` for terrain, agent id for rule. */
  key: string;
  /** `TerrainOverlayType` for terrain, `RuleOverrideKey` for rule. */
  overlay: string;
  sourceAttachmentId: string;
  /** Ticks left at emit time; 0 on expiry, and on an overlay dropped fail-soft. */
  ticksRemaining: number;
}

/**
 * Trace: an owning site read a rule override that was NOT at its neutral value.
 *
 * Emitted from `ruleOverrideConsumers.ts` — the one read path stage 3 wires into
 * the eleven sites that own a `RuleOverrideKey`. Deliberately **only on a
 * non-neutral read**: every site reads its key unconditionally (that is what
 * makes the neutral safe to use without a null check), so tracing every read
 * would emit on the order of agents x keys x ticks and drown the buffer in
 * "nothing was in force". A reader asking "did this artifact do anything?" wants
 * the reads that changed an outcome, and those are exactly the ones here.
 *
 * `site` is the owning-site tag (`'movementCost'`, `'agentLifecycle.death'`, ...)
 * rather than a file path, so the trace survives a file move and answers "which
 * rule did this bend?" without a second lookup.
 */
export interface RuleOverrideConsumedTrace extends TraceBase {
  category: 'effect.rule_override_consumed';
  /** The `RuleOverrideKey` that was read. */
  key: string;
  agentId: string;
  /** Effective folded value at the moment of the read. */
  value: number | boolean | string;
  /** Owning-site tag, e.g. `'movementCost'`. */
  site: string;
}

/**
 * Trace: a `suppress` effect silenced an attachment (THR-1242).
 *
 * Emitted from `effectSuppression.applySuppressions`, the only writer of
 * `EffectRuntimeState.suppressed`. Silence is the hardest state to debug from
 * the outside — an effect that stops contributing looks identical to one that
 * was never wired — so this names the source that did it and when it lifts.
 *
 * Emitted on the transition only, not every tick the suppression holds: the
 * writer skips a target already suppressed to the same expiry, so a shroud worn
 * for twenty ticks produces one row rather than twenty.
 */
export interface EffectSuppressedTrace extends TraceBase {
  category: 'effect.suppressed';
  agentId: string;
  /** The attachment being silenced. */
  attachmentId: string;
  /** The attachment whose `suppress` effect did it. */
  sourceAttachmentId: string;
  /** The agent bearing that source — may differ from `agentId` under a radius scope. */
  sourceAgentId: string;
  /** Tick at which the silence lifts. */
  untilTick: number;
}

/**
 * Trace: a `reveal` effect lifted fog on arrival (THR-1242).
 *
 * Emitted from `phaseMovement` when a bearer's reveal radius stamps previously
 * unvisited locations into their exploration record. Absent when the radius
 * found nothing new, so a row here means the horizon actually moved — which is
 * the question a reader asks about a scrying lens.
 */
export interface EffectRevealedTrace extends TraceBase {
  category: 'effect.revealed';
  agentId: string;
  /** Hex radius the reveal reached. */
  range: number;
  /** How many locations became known that were not already. */
  revealedCount: number;
}

/** One scored row on the binder's board — reuse, modify, or the single mint row. */
export interface BindingDecisionRow {
  /** Candidate node id, or the literal `'mint'` for the mint row. */
  nodeId: string;
  /** Whether this row is the additive-modify variant of the candidate. */
  modified: boolean;
  score: number;
  castRoleFit: number;
  scarcity: number;
  storyTies: number;
  distance: number;
  identity: number;
  /** Present only when the row was excluded before scoring mattered. */
  vetoed?: 'identity_contradiction';
}

/**
 * Trace: the binder chose who fills a cast slot (THR-1296 §2).
 *
 * One per cast slot per bind pass, and — following `UndertakingCheckpointTrace`'s
 * stated emission rule — **emitted on refusals and deferrals too**. A slot that
 * bound nothing is exactly the case a reader needs to see; a trace that only
 * records successes cannot answer "why is this moment generic?", which is the
 * question this system exists to make answerable.
 *
 * `rows` is capped at `BINDER_MAX_CANDIDATE_ROWS` — the payload is a debugging
 * aid, not a ledger, and the ledger lives in `strategicState.bindings`.
 */
export interface BindingDecisionTrace extends TraceBase {
  category: 'binding_decision';
  projectId: string;
  castKey: string;
  stepIndex: number;
  mode: 'reuse' | 'modify' | 'mint' | 'deferred_awaiting_mint' | 'refused';
  winnerNodeId?: string;
  /** Why nothing bound, when `mode` is `'refused'`. */
  refusedReason?:
    | 'no_candidates'
    | 'all_vetoed'
    | 'mint_queue_full'
    | 'binder_error'
    /** The remote-anchor gate (THR-1296 §6) — refused at proposal, before any project exists. */
    | 'no_remote_anchor';
  rows: ReadonlyArray<BindingDecisionRow>;
  /** Rows considered before the trace cap — `rows.length` may be smaller. */
  rowsConsidered: number;
}

/**
 * Trace: a binding stopped being live (THR-1296 §4).
 *
 * `cause` names the reaper class, which is the whole point — before this, the
 * `removeNode` funnel was silent, so a siege razing a bound stage and a
 * housekeeping sweep dissolving one were indistinguishable from outside.
 */
export interface BindingSeveredTrace extends TraceBase {
  category: 'binding_severed';
  projectId: string;
  castKey: string;
  nodeId: string;
  /**
   * The first three mirror `UndertakingBindingBrokenCause` exactly — a severance
   * trace must be able to name every cause the ledger can record, or the two
   * vocabularies drift and the trace silently under-reports (the THR-928 shape).
   * The last two are trace-only: a seed drop and a deferred dissolution are events
   * worth seeing that do not leave a `broken` ledger record behind them.
   */
  cause:
    | 'node_removed'
    | 'deceased'
    | 'severed'
    | 'seed_drop'
    | 'dissolution_deferred';
  persistence: 'must-persist' | 'scene-only';
}

/**
 * Trace: the binder's mint valve moved (THR-1296 §5).
 *
 * One per queue event, so the whole life of a mint request is readable end to end —
 * `queued` when a bind asked for a person the world does not have, `minted` when the
 * lifecycle valve actually bore them, `refused` when the queue was full or the
 * placement had evaporated by the time the valve came round.
 *
 * `queueDepth` is on every entry on purpose. The budget (one per tick) is the
 * deliverable, not a dial to raise, so the number that says whether it is holding —
 * a queue that only grows — has to be visible without reconstructing it from a
 * count of `queued` minus `minted` across the ring.
 */
export interface BinderMintTrace extends TraceBase {
  category: 'binder_mint';
  projectId: string;
  castKey: string;
  outcome: 'queued' | 'minted' | 'refused';
  /** Why nothing was queued or born. */
  refusedReason?: 'queue_full' | 'placement_missing' | 'duplicate_request' | 'mint_error';
  role: string;
  /** The id the mint took (or would have taken) — `mint_<projectId>_<castKey>`. */
  nodeId?: string;
  /** Where they were born — stage or place tier. */
  placementNodeId?: string;
  /** Requests still owed after this event. */
  queueDepth: number;
  /** Ticks between the request and the birth — the valve's observed latency. */
  waitedTicks?: number;
}

export interface TraceBase {
  id: number;
  tick: number;
  timestamp: number;
  category: string;
  agentId?: string;
  summary: string;
}

/** Stage snapshot for action selection pipeline */
export interface PipelineStageSnapshot {
  stageName: string;
  candidateIds: string[];
  scores: number[];
  notes?: string;
}

/** Trace: agent picks an action via 5-stage pipeline */
export interface ActionSelectionTrace extends TraceBase {
  category: 'action_selection';
  stages: PipelineStageSnapshot[];
  finalPick: {
    actionId: string;
    actionName: string;
    targetId?: string;
    targetName?: string;
    score: number;
    probability: number;
    roll: number;
  };
}

/** Trace: prose generated for a narrative event */
export interface NarrativeGenerationTrace extends TraceBase {
  category: 'narrative_generation';
  tier: 'routine' | 'notable' | 'chronicle';
  templateId?: string;
  sphereWords?: string[];
  personalityClause?: string;
  culturalFlavorApplied?: boolean;
  finalProse: string;
  /** THR-86: structural shape chosen for routine prose */
  shape?: string;
  /** THR-86: placeholder names resolved via enrichProse */
  placeholdersResolved?: string[];
  /** THR-86: reason enrichProse was skipped for this routine event */
  fallbackReason?: 'no_graph' | 'no_actor_id';
  /** THR-31: present when the template is faction-scoped */
  factionId?: string;
  /** THR-31: number of voice-bible lexicon hits (for voice lint debugging) */
  voiceLintHits?: number;
}

/** Trace: narrative context harvested for an event */
export interface ContextHarvestTrace extends TraceBase {
  category: 'context_harvest';
  harvestedCount: number;
  rankedTop: Array<{ nodeId: string; name: string; score: number }>;
  selectedIds: string[];
  oppositionTension: number;
}

/** Trace: 2×2 dilemma resolved between two agents */
export interface DilemmaResolutionTrace extends TraceBase {
  category: 'dilemma_resolution';
  targetId: string;
  actorStrategy: string;
  targetStrategy: string;
  actorMove: 'cooperate' | 'defect';
  targetMove: 'cooperate' | 'defect';
  outcome: string;
  stakes: number;
  sentimentDelta: number;
  reputationDeltas: { actor: number; target: number };
}

/** Trace: tick summary emitted at end of each tick */
export interface TickSummaryTrace extends TraceBase {
  category: 'tick_summary';
  phaseEventCounts: Record<string, number>;
  agentsProcessed: number;
  doomStage: number;
  essenceTotal: number;
  mandateProgress: number;
}

/** Trace: encounter step resolved */
export interface EncounterResolutionTrace extends TraceBase {
  category: 'encounter_resolution';
  encounterId: string;
  actorId: string;
  stepId: string;
  stepName: string;
  difficulty: number;
  capability: number;
  probability: number;
  roll: number;
  success: boolean;
  status: 'active' | 'completed' | 'abandoned' | 'initiated';
  traitChanges: string[];
  /** Summary of reward granted on completion (populated by encounter resolution) */
  rewardSummary?: string;
}

/** Trace: familiarity gained with an actor */
export interface FamiliarityChangeTrace extends TraceBase {
  category: 'familiarity_change';
  actorId: string;
  actorName: string;
  source: 'worship_tier_1' | 'worship_tier_2' | 'worship_tier_3' | 'proximity' | 'scry' | 'narrative_contact' | 'dilemma';
  oldFamiliarity: number;
  newFamiliarity: number;
  levelChanged: boolean;
  newLevel?: string;
  amount: number;
  multiplier: number;
}

/** Trace: divine intervention effect applied to an agent */
export interface InterventionEffectTrace extends TraceBase {
  category: 'intervention_effect';
  interventionType: string;
  targetAgentId: string;
  targetAgentName: string;
  sphere: string;
  effects: string[];
  consequenceMessage: string;
  initialStrength?: number;
  maxDuration?: number;
}

/**
 * Trace: a cast wrote a non-empty value drift onto a mortal (THR-1651). One per
 * resolved `valueDriftRule` — Oneiric Sending and Divine Compulsion today.
 */
export interface InfluenceAppliedTrace extends TraceBase {
  category: 'influence.applied';
  /** `dream` | `persuade` — the payload's intervention type (the op carries no template id). */
  interventionType: string;
  casterId: string;
  targetId: string;
  /** The value pair bound to the caster's primary reach, e.g. `mercy_ruthlessness`. */
  valuePair: string;
  /** Signed raw drift (before decay strength scales it in the overlay). */
  drift: number;
  /** The payload's `maxDuration` in ticks. */
  durationTicks: number;
}

/**
 * Trace: a cast's drift resolved to nothing and no influence was written
 * (THR-1651) — a dream on a mortal at exactly 0 on the axis (`no_lean`), or a
 * caster with no reach affinities (`no_reach`). Failure is plot: the receipt
 * says the dream found nothing to hold.
 */
export interface InfluenceNoLeanTrace extends TraceBase {
  category: 'influence.no_lean';
  interventionType: string;
  casterId: string;
  targetId: string;
  /** The pair that was read, or `null` when the caster had no reach. */
  valuePair: string | null;
  reason: 'no_lean' | 'no_reach';
}

/** Trace: CRUD action executed */
export interface ActionExecutionTrace extends TraceBase {
  category: 'action_execution';
  templateId: string;
  actorId: string;
  outcome: string;
  opsApplied: number;
  opsFailed: number;
  duration: number;
}

/** Trace: prosperity ticked for a settlement location */
export interface ProsperityTickTrace extends TraceBase {
  category: 'prosperity_tick';
  locationId: string;
  baseIncome: number;
  tradeBonus: number;
  disruptionPenalty: number;
  netDelta: number;
  previousProsperity: number;
  newProsperity: number;
  previousTier: string;
  newTier: string;
  tierChanged: boolean;
}

/**
 * Trace: a prosperity swing large enough to be a shock planted themed scene seeds (THR-725).
 *
 * Emitted once per shock event — never once per planted seed — so trace volume scales with
 * how often the economy lurches, not with settlement count. Cause-agnostic: divine verbs,
 * battle aftermath, and any future cause all arrive through the same prosperity-delta test,
 * which is why `cause` is a coarse label rather than an action id.
 */
export interface EconShockSeededTrace extends TraceBase {
  category: 'econ_shock_seeded';
  locationId: string;
  /** Signed prosperity swing that tripped ECON_SHOCK_DELTA, on the 0–100 scale. */
  delta: number;
  polarity: 'boom' | 'bust';
  /** Templates the seeds will spawn, one per planted seed. */
  templateIds: string[];
  seedIds: string[];
  /** Agents the seeds were planted on. */
  targetAgentIds: string[];
  /** Coarse origin of the swing: a direct property write vs. a queued ProsperityShock. */
  cause: 'direct_write' | 'prosperity_shock' | 'mixed';
}

/** Trace: wealth delta applied to an actor */
export interface WealthDeltaTrace extends TraceBase {
  category: 'wealth_delta';
  actorId: string;
  previousWealth: number;
  delta: number;
  newWealth: number;
  reason: 'trade_success' | 'trade_failure' | 'route_control' | 'sublocation_income'
         | 'location_tithe'
         // THR-1439: the active harvest of a held Location — the same funnel as the
         // passive tithe above, with its own cause so the sheet can name which it was.
         | 'draw_yield'
         | 'prosperous_home' | 'disruption' | 'agreement_broken'
         | 'mercenary_hire' | 'assassination_commission' | 'influence_purchase'
         | 'construction' | 'monopoly';
  sourceActionId?: string;
  sourceActorId?: string;
}

/** THR-1932 — the offer score's parts, shared by the sworn and refused traces. */
export interface OathOfferParts {
  protection: number; gift: number; standing: number; pride: number; score: number; threat: number;
}

/** THR-1932 — a faction swore fealty to a realm. */
export interface OathSwornTrace extends TraceBase {
  category: 'oath_sworn';
  vassalId: string;
  liegeId: string;
  kind: 'persuaded' | 'bought' | 'coerced';
  parts: OathOfferParts;
  giftPaid: number;
  coercedBy?: { siegeBattleId?: string; townTakenId?: string };
  /** THR-1974 — what the vassal costs to keep (the gift's daily base). */
  oathValue?: number;
  /** THR-1944 — the mortal whose encounter win brokered the oath (no offer score gated it). */
  brokeredBy?: string;
}

/** THR-1932 — a courted faction refused (the best-scoring candidate only). */
export interface OathRefusedTrace extends TraceBase {
  category: 'oath_refused';
  candidateId: string;
  liegeId: string;
  parts: OathOfferParts;
  affordableGift: number;
  /** THR-1974 — what the candidate costs to keep (the gift's daily base). */
  oathValue?: number;
}

/** THR-1974 — a liege paid (or could not pay) the soldiers its vassal could not. */
export interface OathWagesTrace extends TraceBase {
  category: 'oath_wages';
  vassalId: string;
  liegeId: string;
  armiesCovered: string[];
  armiesUncovered: string[];
  paid: number;
  /** wealth(liege) − its reserve, before this oath's wages. */
  liegeSpareBefore: number;
  /** First day covered after a day not covered (drives wages_taken_up). */
  started: boolean;
  /** First day uncovered after a day covered (drives wages_stopped). */
  stopped: boolean;
}

/** THR-2020 — a liege paid for the raise of a standing-army vassal that fielded none. */
export interface OathRaiseFundedTrace extends TraceBase {
  category: 'oath_raise_funded';
  vassalId: string;
  liegeId: string;
  armyId: string;
  /** What the liege paid: ARMY_CREATION_GOLD_COST (it must also hold the first day's upkeep). */
  cost: number;
  /** wealth(liege) − its reserve, before the raise. */
  liegeSpareBefore: number;
}

/** THR-1932 — an oath broke: loyalty fell to Distrusted, or one end is gone. */
export interface OathBrokenTrace extends TraceBase {
  category: 'oath_broken';
  vassalId: string;
  liegeId: string;
  kind: 'persuaded' | 'bought' | 'coerced';
  swornTick: number;
  loyalty: number;
  reason: string;
  lossesInWindow: Record<string, number>;
  taxPaidTotal: number;
}

/** THR-1932 — a breaking realm vassal earning enough rose against its liege. */
export interface RebellionTrace extends TraceBase {
  category: 'rebellion';
  rebelId: string;
  crownId: string;
  rebelIncome: number;
  crownIncome: number;
}

/** THR-1931 — one faction's pay day: income by source, upkeep paid, armies left unpaid. */
export interface PurseDayTrace extends TraceBase {
  category: 'economy.purse.day';
  factionId: string;
  wealthBefore: number;
  wealthAfter: number;
  income: {
    townTax: number; placeYield: number; landRent: number; tolls: number;
    guildWork: number; guildTaxIn: number; guildTaxOut: number;
  };
  upkeepOwed: number;
  upkeepPaid: number;
  armiesUnpaid: string[];
  /** Settlement ids this faction collected town tax from. */
  taxHolderOf: string[];
  /** THR-1974 — wages this faction paid its vassals yesterday (counted in its Means band). */
  wagesToVassals?: number;
}

/** THR-1931 — a faction's Means band moved. */
export interface PurseBandChangeTrace extends TraceBase {
  category: 'economy.purse.band_change';
  factionId: string;
  from: string;
  to: string;
  /** Days of upkeep in hand; null when the faction fields no army (absolute bands). */
  days: number | null;
}

/** THR-1931 — `spawnArmy` charged a faction the raise cost. */
export interface PurseArmyRaisedTrace extends TraceBase {
  category: 'economy.purse.army_raised';
  factionId: string;
  armyId: string;
  cost: number;
  wealthAfter: number;
}

/** THR-1936 — a decider was born with Means at world creation (role wealth + home shift). */
export interface MeansBirthTrace extends TraceBase {
  category: 'economy.means.birth';
  agentId: string;
  role: string | null;
  homeTier: string | null;
  wealth: number;
}

/** THR-1936 — an `economy_shift` on a mortal's Means moved their wealth. */
export interface MeansShiftTrace extends TraceBase {
  category: 'economy.means.shift';
  agentId: string;
  sourceTemplateId: string | null;
  /** The band the outcome table keyed on; null when the shift came from a reaction. */
  band: string | null;
  /** After the poor-loss scale. */
  amount: number;
  wealthBefore: number;
  wealthAfter: number;
  bandBefore: string;
  bandAfter: string;
  reason: string;
}

/**
 * THR-2008 — a founding the mortal could not pay for was paid by their faction (the
 * founding patron): the patron's treasury paid the whole cost, the founder paid nothing.
 */
export interface FoundingPatronTrace extends TraceBase {
  category: 'economy.founding.patron';
  agentId: string;
  patronId: string;
  cost: number;
  templateId: string;
  treasuryBefore: number;
  treasuryAfter: number;
}

/**
 * THR-1953 — an `economy_shift` on a world quantity moved it: a settlement's prosperity,
 * unrest or stock, the lane volume at it, or a faction's purse.
 */
export interface WorldEconomyShiftTrace extends TraceBase {
  category: 'economy.world.shift';
  quantity: 'prosperity' | 'unrest' | 'stock' | 'lane_volume' | 'purse' | 'lane_threat' | 'lane_toll';
  /** The settlement, the lane's edge id, or the faction the write landed on. */
  nodeId: string;
  /** The goods a stock write moved (resource ids); absent for the other quantities. */
  goods?: readonly string[];
  /** THR-2046 — lane quantities only: the encounter's own lane (`seed`) or the town's (`fallback`). */
  laneSource?: 'seed' | 'fallback';
  /** THR-2046 — `lane_toll` only: the faction or mortal now holding the toll. */
  holderId?: string;
  sourceTemplateId: string | null;
  band: string | null;
  /** The signed amount actually applied after the clamp (summed across goods for stock). */
  amount: number;
  before: number;
  after: number;
}

/**
 * THR-2048 — a `hold_place` outcome row ran: the actor raised a Place, took up an unheld
 * one, already held it, or found it held by someone else (and was paid for the work).
 */
export interface EncounterPlaceHeldTrace extends TraceBase {
  category: 'encounter.place.held';
  sourceTemplateId: string | null;
  band: string | null;
  siteId: string;
  placeTypeId: string;
  result: 'raised' | 'taken_up' | 'already_theirs' | 'held_elsewhere';
  /** The Place held (or found held); null when a raise failed. */
  placeId: string | null;
  /** `held_elsewhere` only: who holds it. */
  heldBy?: string;
  /** `held_elsewhere` only: the Means actually paid for the work. */
  meansPaid?: number;
}

/**
 * THR-2077 — a `guild_hold_place` outcome row ran: the town's guild raised a building,
 * took up an unheld one, already held it, found it held by another faction, or nothing
 * was written (no guild present, no free slot).
 */
export interface EncounterPlaceGuildHeldTrace extends TraceBase {
  category: 'encounter.place.guild_held';
  sourceTemplateId: string | null;
  siteId: string;
  buildingId: string;
  result: 'raised' | 'taken_up' | 'already_theirs' | 'held_elsewhere' | 'no_fellowship' | 'no_room';
  guildId: string | null;
  affinity: string | null;
  /** The building Place held (or found held); null when none was written. */
  placeId: string | null;
  /** `held_elsewhere` only: who holds it (a faction's `controls` or a freehold's `owns`). */
  heldBy?: string;
}

/**
 * THR-2042 — a faction's commission was taken up by a decider member (their Means paid
 * from its escrow) or lapsed untaken (its escrow back to the purse).
 */
export interface CommissionTrace extends TraceBase {
  category: 'economy.commission';
  action: 'taken' | 'lapsed';
  factionId: string;
  commissionId: string;
  /** The escrow paid out (taken) or refunded (lapsed). */
  escrow: number;
  /** Taken only. */
  wealthBefore?: number;
  wealthAfter?: number;
}

/**
 * THR-2072 — a faction's bounty was collected by the hunter who beat its target in a duel
 * (the escrow paid out), or lapsed uncollected (the escrow back to the purse).
 */
export interface BountyTrace extends TraceBase {
  category: 'economy.bounty';
  action: 'collected' | 'lapsed';
  bountyId: string;
  factionId: string;
  targetId: string;
  /** The escrow paid out (collected) or refunded (lapsed). */
  escrow: number;
  /** Lapsed only. */
  reason?: 'expired' | 'target_gone';
  /** Collected only. */
  hunterId?: string;
  /** Collected only: false for an unseen hunter or a clamped shift. */
  meansPaid?: boolean;
}

/** THR-1937 — a mortal founded a town: who rules it and why. */
export interface FoundTownTrace extends TraceBase {
  category: 'undertaking.economy.found_town';
  founderId: string;
  locationId: string;
  rulerId: string;
  rulerReason: 'faction_rank' | 'realm_tie' | 'id_tie' | 'founder';
  /** Town-holding factions the founder belongs to. */
  candidateFactionIds: string[];
  /** The location the cell's site resolved to. */
  siteId: string;
  /** Hexes from the site to the free hex chosen. */
  hexOffset: number;
}

/** THR-1937 — a founding found no free ground near its site; nothing was founded. */
export interface FoundTownRefusedTrace extends TraceBase {
  category: 'undertaking.economy.found_town_refused';
  founderId: string;
  siteId: string;
  outcome: 'no_ground';
}

/** THR-1966 — a mortal's `create × place` in a settlement: the town's next building, or why not. */
export interface RaiseBuildingTrace extends TraceBase {
  category: 'undertaking.economy.raise_building';
  builderId: string;
  settlementId: string;
  /** The building picked when the work started. */
  plannedBuildingId: string | null;
  /** The building raised; null when nothing was. */
  raisedBuildingId: string | null;
  /** The Place it stands as; null when nothing was raised. */
  placeId: string | null;
  outcome: 'raised' | 'repicked' | 'no_room';
}

/** THR-1937 — a mortal opened a lane and tolls it. */
export interface OpenLaneTrace extends TraceBase {
  category: 'undertaking.economy.open_lane';
  founderId: string;
  fromId: string;
  toId: string;
  taxRate: number;
}

/** THR-1937 — a mortal founded a guild: its calling and opening purse. */
export interface FoundGuildTrace extends TraceBase {
  category: 'undertaking.economy.found_guild';
  founderId: string;
  factionId: string;
  guildType: string | null;
  reachProfile: Record<string, number>;
  openingPurse: number;
}

/** THR-1967 — a trade run paid its trader (or did not: once a day). */
export interface TradePayTrace extends TraceBase {
  category: 'undertaking.economy.trade_pay';
  traderId: string;
  /** The `trades_with` edge the run actually traded. */
  edgeKey: string;
  carriedPerDay: number;
  /** Means banked; 0 inside the cooldown. */
  paid: number;
  skipped: 'cooldown' | null;
}

/** THR-1967 — a faction's resource_acquisition was met by a regional monopoly. */
export interface FactionAmbitionMetTrace extends TraceBase {
  category: 'undertaking.economy.ambition_met';
  factionId: string;
  ambition: 'resource_acquisition';
  monopolyResourceIds: string[];
  next: 'defensive_consolidation';
}

/** THR-1933 — an army took a conquer target by value (raise or re-aim). */
export interface WarAimPickedTrace extends TraceBase {
  category: 'war.aim.picked';
  armyId: string;
  factionId: string;
  townId: string;
  reason: 'richest' | 'feeds_staple' | 'breaks_monopoly' | 'completes_monopoly';
  value: number;
  bonuses: number;
  hexes: number;
  score: number;
  /** In-reach enemy towns scored. */
  candidates: number;
  /** The fewest-hex in-reach candidate (the "not just the nearest" predicate). */
  nearestEnemyTownId: string | null;
  /** THR-1974 — the faction the army fought for on this pick (its paying liege, else its own). */
  commanderFactionId?: string;
  /**
   * THR-1970 — some in-reach town is worth more than the nearest before the distance
   * discount (value × (1 + bonuses), × the revenge focus where it applies): the picks where
   * value could beat distance.
   */
  richerThanNearest: boolean;
}

/** THR-1933 — an army turned to defend a threatened own or sworn holding. */
export interface WarAimDefendTrace extends TraceBase {
  category: 'war.aim.defend';
  armyId: string;
  factionId: string;
  holdingId: string;
  againstArmyId: string;
  sworn: boolean;
  hexes: number;
}

/** THR-1933 — no enemy town in reach; the army holds. */
export interface WarAimHoldTrace extends TraceBase {
  category: 'war.aim.hold';
  armyId: string;
  factionId: string;
  enemiesKnown: number;
  outOfReach: number;
  /** THR-1974 — the faction the army fought for (its paying liege, else its own). */
  commanderFactionId?: string;
}

/** THR-1933 — the daily re-aim changed an army's objective. */
export interface WarAimReaimTrace extends TraceBase {
  category: 'war.aim.reaim';
  armyId: string;
  from: { type: string; targetNodeId: string } | null;
  to: { type: string; targetNodeId: string } | null;
  why: 'threat' | 'target_no_longer_enemy' | 'target_out_of_reach' | 'target_taken' | 'no_objective'
    | 'target_on_paymaster_side'; // THR-2026: the end-of-tick paymaster guard
}

/** THR-1933 — the purse is off, so towns are priced by prosperity. */
/** THR-1955 — a monopoly holder laid an embargo on an enemy's towns, or it was lifted. */
export interface FactionEmbargoTrace extends TraceBase {
  category: 'faction.embargo.laid' | 'faction.embargo.lifted';
  holderId: string;
  targetFactionId: string;
  resourceId: string;
  anchorLocationId: string;
  /** Embargoed towns (derived) at the moment of the trace. */
  townIds: string[];
  /** Embargoed `trades_with` lanes (derived). */
  roads: number;
  untilTick: number;
  /** Lifted only: why. */
  why?: 'expired' | 'monopoly_lost';
}

export interface WarAimValueFallbackTrace extends TraceBase {
  category: 'war.aim.value_fallback';
  reason: 'purse_not_built' | 'purse_disabled';
}

/** Trace: trade route volume changed */
export interface TradeRouteVolumeChangeTrace extends TraceBase {
  category: 'trade_route_volume_change';
  edgeId: string;
  sourceId: string;
  targetId: string;
  previousVolume: number;
  newVolume: number;
  /** `traffic` (THR-1636): a standing lane stepped one toward its ambient traffic level. */
  cause: 'established' | 'expanded' | 'decayed' | 'disrupted' | 'taxed' | 'traffic';
  causingActorId?: string;
  causingActionId?: string;
}

/** Trace: trade route removed after volume decayed to 0 */
export interface TradeRouteDissolvedTrace extends TraceBase {
  category: 'trade_route_dissolved';
  edgeId: string;
  sourceId: string;
  targetId: string;
  establishedTick: number;
  peakVolume: number;
  totalTicksActive: number;
  causeOfDeath: 'decay';
  /** THR-1615: the Route identity nodes removed with the lane (normally one; empty for an unminted lane). */
  identityNodeIds?: string[];
}

/**
 * Trace: the whole trade web at a glance, once per lane-traffic settle tick
 * (THR-1636 S1) — never one per lane per tick. Counts are this tick's classes.
 */
export interface TradeRouteUpkeepTrace extends TraceBase {
  category: 'trade_route_upkeep';
  carrying: number;
  suspended: number;
  idle: number;
  /** Lanes whose volume stepped this settle tick, by direction. */
  steppedUp: number;
  steppedDown: number;
}

/**
 * Trace: places founded during play took their people (THR-1839) — one aggregate per tick
 * on which any did, never on a quiet tick. Each link names the culture and the hex distance
 * to the nearest heartland, the same draw-free fringe rule worldgen applies.
 */
export interface FoundedPlaceCultureTrace extends TraceBase {
  category: 'founded_place_culture';
  maxHexes: number;
  /** THR-1849: `heartland` — founded inside a living culture's province (dist 0); `fringe` — outside every one. */
  linked: Array<{ locationId: string; cultureId: string; dist: number; kind: 'heartland' | 'fringe' }>;
}

/**
 * Trace: a journey beat choice landed on the First (THR-1854) — one per choice. The
 * deltas are the ones that applied after clamping; empty maps mean the choice moved
 * nothing on her (a withdrawal, or a value already at its pole).
 */
export interface JourneyChoiceAppliedTrace extends TraceBase {
  category: 'journey.choice_applied';
  templateId: string;
  variantKey: string;
  choiceId: string;
  axiological: Partial<Record<ValuePair, number>>;
  reaches: Partial<Record<ReachDomain, number>>;
}

/**
 * Trace: a journey vision read the First's scene (THR-2226) — one per vision fired.
 * `fit` says how the picked variant's `scenes` tag read against the activity.
 */
export interface JourneyVisionSceneTrace extends TraceBase {
  category: 'journey.vision_scene';
  actorId: string;
  activity: SceneActivity;
  placeId?: string;
  variantKey: string;
  fit: 'fit' | 'mismatch' | 'untagged';
}

/**
 * Trace: a First's journey began (THR-2233) — once per First, at the first vision.
 * `skippedBeats` counts the visions of the starting phase that passed before the bond
 * and will not be caught up.
 */
export interface JourneyStartFloorTrace extends TraceBase {
  category: 'journey.start_floor';
  actorId: string;
  journeyStartDoom: number;
  phase: string;
  skippedBeats: number;
}

/**
 * Trace: the Ordeal was rolled (THR-2226) — one per Ordeal. `chance` is what the roll
 * used (the fitted bare chance plus the lean); `luckDrawIndex` is the First's bag count
 * before the draw (absent when the bag did not deal), so a census can tell a lean that
 * moved the band from a bag position that did.
 */
export interface JourneyOrdealRollTrace extends TraceBase {
  category: 'journey.ordeal_roll';
  actorId: string;
  choiceId: string;
  difficulty: number;
  lean: number;
  bareChance: number;
  chance: number;
  roll: number;
  luckDrawIndex?: number;
  band: StepOutcome;
  outcome: OrdealOutcome;
  godPaid: boolean;
}

/**
 * Trace: an Apotheosis step was entered and its hand built (THR-2227) — one per
 * step entry. `bareChance` is the fitted no-card chance; `earned` the cards the
 * First's paid chapters added; `payable` a coarse count of cards the purse covers.
 */
export interface ApotheosisHandBuiltTrace extends TraceBase {
  category: 'apotheosis.hand_built';
  actorId: string;
  actionId: string;
  stepIndex: number;
  authored: number;
  dealt: number;
  earned: number;
  payable: number;
  fittedDifficulty: number;
  bareChance: number;
  fitted: boolean;
}

/** Trace: the Apotheosis premonition fired for a mortal (THR-2227), once per offer. */
export interface ApotheosisPremonitionTrace extends TraceBase {
  category: 'apotheosis.premonition';
  mortalId: string;
  /** Ticks until the hold-and-cooldown offer; null for the First's journey (THR-2234). */
  ticksUntilOffer: number | null;
  /** THR-2234 — what brought the offer into view (absent on pre-THR-2234 traces). */
  trigger?: 'offer_in_view' | 'crisis_answered' | 'ordeal_answered';
}

/** Trace: the First was offered the Apotheosis after the Ordeal (THR-2234) — once per journey. */
export interface ApotheosisFirstOfferTrace extends TraceBase {
  category: 'apotheosis.first_offer';
  mortalId: string;
}

/** Trace: the First met the Ordeal below tier 4, so this journey has no Apotheosis (THR-2234). */
export interface ApotheosisFirstPassedTrace extends TraceBase {
  category: 'apotheosis.first_passed';
  mortalId: string;
  tier: number;
}

/** Trace: the First's Return held this tick, waiting for the Apotheosis (THR-2234). */
export interface JourneyReturnWaitsTrace extends TraceBase {
  category: 'journey.return_waits';
  actorId: string;
  doomProgress: number;
}

/** Trace: settlement changes tier (hamlet↔town↔city) via sustained prosperity */
export interface SettlementTierChangeTrace extends TraceBase {
  category: 'settlement_tier_change';
  locationId: string;
  locationName: string;
  previousSubtype: string;
  newSubtype: string;
  direction: 'promotion' | 'demotion';
  sustainedTicks: number;
  prosperity: number;
  /**
   * THR-1923 — what moved the tier: the settlement economy's population, a seat lost or
   * gained, or (with `SETTLEMENT_ECONOMY_DRIVES_TIER` off) the prosperity trigger.
   */
  cause?: 'population' | 'seat_lost' | 'seat_gained' | 'prosperity';
}

/** THR-1923 — one spotlight settlement's day in the settlement economy. */
export interface SettlementEconomyDayTrace extends TraceBase {
  category: 'settlement_economy_day';
  locationId: string;
  population: number;
  cap: number;
  workedHexes: number;
  foodYield: number;
  foodNeed: number;
  foodBalance: number;
  buildYield: number;
  upkeep: number;
  buildBalance: number;
  importedFood: number;
  importedGoods: number;
  pullCount: number;
}

/** THR-1923 — a settlement gained or lost a person. */
export interface SettlementGrowthTrace extends TraceBase {
  category: 'settlement_growth';
  locationId: string;
  delta: 1 | -1;
  population: number;
  cause: 'surplus' | 'starvation';
}

/** THR-1923 — a building raised, lost or idled. */
export interface SettlementBuildingTrace extends TraceBase {
  category: 'settlement_building_raised' | 'settlement_building_lost' | 'settlement_building_idle';
  locationId: string;
  buildingId: string;
  placeId: string;
  /** Raised: the winning score and the runner-up, so "why this one" is answerable. */
  score?: number;
  runnerUp?: string;
  reason?: 'upkeep_short' | 'input_lost' | 'adopted';
}

/** THR-1923 — a surplus route born or ended. */
export interface SurplusRouteTrace extends TraceBase {
  category: 'surplus_route_born' | 'surplus_route_ended';
  fromId: string;
  toId: string;
  carries: 'food' | 'goods';
  carriedPerDay: number;
  reason?: 'own_seat' | 'nearest_buyer' | 'surplus_ended' | 'blockaded';
}

/** THR-1923 — a land shock written (a god verb) or a siege's first and last day. */
export interface SettlementLandShockTrace extends TraceBase {
  category: 'settlement_land_shock';
  locationId: string;
  hexKey: string | null;
  channel: 0 | 1 | 2;
  factor: number;
  untilTick: number;
  source: 'bless_harvest' | 'blight' | 'sour_mine' | 'reveal_vein' | 'siege';
}

/** THR-1923 — a settlement's happiness term changed. */
export interface SettlementHappinessTrace extends TraceBase {
  category: 'settlement_happiness';
  locationId: string;
  happiness: number;
  /** The contentment input it hands the unrest target (THR-1934). */
  unrestTarget: number;
}
/**
 * Trace: location traits minted, released or superseded this tick (THR-790).
 *
 * One aggregate per tick in which any place-tier Location gained or lost a
 * `trait.condition.location.*` trait through `phaseLocationTraits`. Each mint names
 * the scalar it read and the value that crossed the threshold, so "why is this town
 * Welcoming?" is answerable from the buffer alone. Never emitted on a quiet tick.
 */
export interface LocationTraitTrace extends TraceBase {
  category: 'location_trait';
  minted: ReadonlyArray<{
    locationId: string;
    traitId: string;
    input: 'prosperity' | 'unrest' | 'saturation' | 'bloodshed' | 'economy';
    value: number;
    sustainTicks: number;
  }>;
  released: ReadonlyArray<{ locationId: string; traitId: string; value: number }>;
  superseded: ReadonlyArray<{ locationId: string; removed: string; by: string }>;
  /** Mints held back because the definition node was missing from the graph (fail-soft). */
  skippedMissingDefinition: number;
}
/**
 * Trace: a battle left (or failed to leave) its record on the ground (THR-1528).
 *
 * Emitted once per resolved battle by `resolveBattle` → `recordBattleFought`, including
 * on failure, so "why does this battlefield carry no record?" is answerable from the
 * buffer. The debug layer only: nothing player-facing reads it — the record is state.
 */
export interface BattleRecordedTrace extends TraceBase {
  category: 'battle_recorded';
  battleId: string;
  /** Absent when the write failed. */
  eventId?: string;
  /** The outer-tier Location the record names; absent when no place resolved. */
  locationId?: string;
  resolutionType: 'attacker_victory' | 'defender_victory' | 'stalemate' | 'mutual_destruction';
  severity: 'minor' | 'major' | 'total' | null;
  /** Commanders given a `participated_in` edge. */
  participants: number;
  error?: string;
}

/**
 * Trace: a fight left (or did not leave) its record on the ground (THR-1574).
 *
 * Emitted once per ended fight by the first dispatcher branch (`fights/fightRecord`),
 * including when it skips — a no-roll end or a zero-clash rout writes no record — so
 * "why does this lair carry no fight record?" is answerable from the buffer. The debug
 * layer only: nothing player-facing reads it — the record is state.
 */
export interface FightRecordedTrace extends TraceBase {
  category: 'fight_recorded';
  actionId: string;
  /** Present only when a record was written. */
  eventId?: string;
  /** The outer-tier Location the record names. */
  locationId?: string;
  /** Why no record was written: no exchange happened, or no place resolved. */
  skipped?: 'no_exchanges' | 'no_place';
  /** The fighter and opponent given a `participated_in` edge. */
  participants?: number;
  error?: string;
}

/**
 * Trace: an artifact trait stamped, climbed or removed (THR-1521).
 *
 * One entry per change, not per tick — the events are rare (a masterwork minted, a
 * blade cursed, a storied thing reaching its next word every
 * `ARTIFACT_STORIED_ENCOUNTERS_PER_LEVEL` encounters). `source` names the writer
 * (`mint_masterwork`, `curse_artifact`, `encounter_presence:<count>`), so "why is this
 * thing Storied?" is answerable from the buffer alone.
 */
export interface ArtifactTraitTrace extends TraceBase {
  category: 'artifact_trait';
  artifactId: string;
  artifactName: string;
  traitId: string;
  change: 'stamped' | 'climbed' | 'removed';
  level: number;
  source: string;
}
/** Trace: player target-action filter cascade (emitted once per getTargetActionSlots call) */
export interface TargetActionFilterTrace extends TraceBase {
  category: 'target_action_filter';
  targetNodeId: string;
  targetNodeType: string;
  targetSubtype: string | null;
  templatesConsidered: number;
  filteredByNodeType: number;
  filteredBySubtype: number;
  filteredByTraits: number;
  filteredBySphere: number;
  filteredByEssence: number;
  filteredByRange: number;
  /** Templates hidden by the reach gate (THR-503). Optional — older traces omit it. */
  filteredByReach?: number;
  /** Cards locked "Already held" by the held lock (THR-1700). Optional — older traces omit it. */
  lockedByHeld?: number;
  slotsGenerated: number;
}

/** Trace: hex tile state ticked (decay or terrain transformation) */
export interface HexStateTickTrace extends TraceBase {
  category: 'hex_state';
  col: number;
  row: number;
  prevDivineInfluence: number;
  newDivineInfluence: number;
  prevCorruption: number;
  newCorruption: number;
  terrainChanged: boolean;
  prevTerrain?: string;
  newTerrain?: string;
}

/** Trace: unrest ticked for a settlement location */
export interface UnrestTickTrace extends TraceBase {
  category: 'unrest_tick';
  locationId: string;
  locationName: string;
  prevUnrest: number;
  newUnrest: number;
  decayApplied: number;
  prosperityDamper: number;
  thresholdsCrossed: string[];
  /** THR-1934 — the target the number drifts toward (pressure model only). */
  target?: number;
}

/** THR-1934 — a settlement's daily unrest target, written when its target or band moved. */
export interface UnrestTargetTrace extends TraceBase {
  category: 'unrest.target';
  locationId: string;
  target: number;
  inputs: { hunger: number; poverty: number; siege: number; sickness: number; deathSite: number; contentment: number };
  hungerDays: number;
  hungerSource: 'settlement_economy' | 'stock_tier';
  band: 'calm' | 'restless' | 'lawless' | 'on_the_edge' | 'rising';
}

/** THR-1934 — a Restless town loses a person and a mortal leans away (or no one can). */
export interface UnrestLeaveTrace extends TraceBase {
  category: 'unrest.leave' | 'unrest.leave.none' | 'unrest.leave.skipped';
  fromId: string;
  toId: string | null;
  /** False until the settlement economy counts people. */
  personMoved: boolean;
  leaningAgentId: string | null;
  fleeMinted: boolean;
}

/** THR-1934 — a town turned Lawless while hungry, and a granary riot was seeded. */
export interface UnrestRiotSeedTrace extends TraceBase {
  category: 'unrest.riot_seed';
  locationId: string;
  targetAgentId: string | null;
  seeded: boolean;
}

/** THR-2040 — a town's famine or glut tried to plant one of its scenes for a resident. */
export interface LarderSeedTrace extends TraceBase {
  category: 'larder.seed';
  locationId: string;
  state: 'famine' | 'glut';
  /** null when nothing was picked (disabled, guarded, or no row fits). */
  templateId: string | null;
  targetAgentId: string | null;
  skipped?: 'disabled' | 'cooldown' | 'riot' | 'scarcity_arc' | 'no_row' | 'no_resident';
}

/** THR-1957 — one lord's view as a town on the edge sees it (the defection trace's parts). */
export interface TownLordViewParts {
  factionId: string;
  protection: number;
  standing: number;
  fed: number;
  solvent: number;
  view: number;
}

/** THR-1957 — a held town on the edge weighed the lords near it, and turned (or did not). */
export interface UnrestDefectTrace extends TraceBase {
  category: 'unrest.defect.considered' | 'unrest.defect';
  locationId: string;
  holderId: string;
  holderView: number;
  best: TownLordViewParts | null;
  margin: number;
}

/** THR-1957 — a town at the rising line rose, emptied, or had no one to rise. */
export interface UnrestRisingTrace extends TraceBase {
  category: 'unrest.rising' | 'unrest.rising.no_one';
  locationId: string;
  holderId: string | null;
  path: 'split' | 'founded' | 'emptied' | 'none';
  newFactionId: string | null;
  residentsMoved: number;
  sackedBuildingId: string | null;
  /** THR-2033 — the sacked building's card name, or null. */
  sackedBuildingName?: string | null;
  /** THR-2033 — whether the sacked building's Place was removed (else it stands, stripped). */
  sackedPlaceRemoved?: boolean;
}

/** THR-1935 — a hungry town on the god's ground opened a prayer. */
export interface PrayerOpenedTrace extends TraceBase {
  category: 'prayer.opened';
  townId: string;
  eventId: string;
  band: string;
  unrest: number;
  /** unrestInputs.hunger */
  hunger: number;
  largestInput: 'hunger' | null;
  closesTick: number;
  forced: boolean;
}

/** THR-1935 — a successful answering cast answered a prayer, or aided a hungry town off the god's ground. */
export interface PrayerAnsweredTrace extends TraceBase {
  category: 'prayer.answered' | 'prayer.unbidden';
  townId: string;
  /** Null for unbidden aid. */
  eventId: string | null;
  templateId: string;
  actionId: string;
  pressure: number;
  split: Partial<Record<SphereName, number>>;
}

/** THR-1935 — a prayer closed: unanswered, recovered (faith formed or not) or unrecovered. */
export interface PrayerClosedTrace extends TraceBase {
  category: 'prayer.closed';
  townId: string;
  eventId: string;
  status: 'unanswered' | 'recovered' | 'unrecovered';
  faithFormed: boolean;
  skipped: 'cap' | 'hosts_source' | 'home_seat' | 'helper_failed' | null;
}

/** THR-1935 — a faithful town's faith lapsed (hunger) or was drained by a rival's crack. */
export interface FaithChangeTrace extends TraceBase {
  category: 'prayer.faith_lapsed' | 'prayer.faith_starved';
  townId: string;
  sanctityBefore: number;
  sanctityAfter: number;
  cause: 'hunger' | 'rival_scheme';
  rivalId: string | null;
}

/** THR-1935 — a rival landed first on a town whose prayer went unanswered. */
export interface SlightLandedTrace extends TraceBase {
  category: 'prayer.slight_landed';
  townId: string;
  rivalId: string;
  via: 'raid' | 'scheme';
}

/**
 * THR-1969 — the god blessed a holding (its yield ×`mult` until the year's end), or
 * Claim Resource's pay was resolved from the claimed good (logged when it changes).
 */
export interface DivineYieldTrace extends TraceBase {
  category: 'prayer.blessed_holding' | 'prayer.claim_income';
  targetId: string;
  holderId: string | null;
  sphere: SphereName | null;
  mult: number;
}

/** Trace: magical saturation ticked for a location */
export interface MagicalSaturationTickTrace extends TraceBase {
  category: 'saturation_tick';
  locationId: string;
  prevSaturation: number;
  newSaturation: number;
  decayApplied: number;
}

/** Trace: economic chronicle entry generated */
export interface EconomicChronicleTrace extends TraceBase {
  category: 'economic_chronicle';
  trigger: string;
  templateIndex: number;
  significance: number;
  actorIds: string[];
}

/** Trace: per-reach encounter awareness computation */
export interface EncounterAwarenessTrace extends TraceBase {
  category: 'encounter_awareness';
  agentId: string;
  reach: ReachDomain;
  capability: number;
  hopsGranted: number;
  encountersVisible: number;
}

/** Trace: faction network intelligence added encounters */
export interface FactionAwarenessTrace extends TraceBase {
  category: 'faction_awareness';
  agentId: string;
  factionId: string;
  factionPrimaryReach: ReachDomain;
  agentRank: number;
  maxEntries: number;
  entriesAdded: number;
}

/** Trace: encounter cache update event */
export interface CacheUpdateTrace extends TraceBase {
  category: 'encounter_cache';
  event: string;
  locationId?: string;
  entriesAdded: number;
  entriesRemoved: number;
  totalEntries: number;
}

/** Trace: 5-stage filter pipeline results */
export interface FilterPipelineTrace extends TraceBase {
  category: 'encounter_filter';
  agentId: string;
  cacheSize: number;
  afterAwareness: number;
  afterVisibility: number;
  afterPrerequisites: number;
  afterThreat: number;
  afterCap: number;
  /** Distinct templates entering the cap stage minus distinct templates leaving it (THR-1633 S1). Optional: traces from before THR-1633 lack it. */
  capCutTemplates?: number;
  /** Which own-hex order filled the cap's local slots (THR-1687). Absent when no own-hex pass ran (cap not reached, no agent hex, reserves took every slot). */
  capLocalOrder?: 'walk' | 'template_hash';
  /**
   * Candidates after the story-breath stage (THR-1715). Equal to
   * `afterPrerequisites` for every agent not inside a pause-mode breath.
   * Optional: traces from before THR-1715 lack it.
   */
  storyBreath?: number;
  /**
   * True when cap Phase 1e-ter reserved the road a held Crossroads lean names
   * (THR-2188). Absent otherwise, and on traces from before THR-2188.
   */
  leanReserved?: boolean;
}

/** Trace: a paused mortal's story candidates wait while another mortal's watched story is open (build twenty-three). */
export interface StoryWaitsItsTurnTrace extends TraceBase {
  category: 'attention.story_waits_its_turn';
  agentId: string;
  /** The mortal whose story is open. */
  waitingFor: string;
  /** Story candidates held back this decision. */
  heldBack: number;
}

/** Trace: a pause-mode mortal's story chapter ended and the story breath began (THR-1715). */
export interface StoryBreathStartTrace extends TraceBase {
  category: 'attention.story_breath_start';
  agentId: string;
  /** The chapter that ended. */
  actionId: string;
  templateId: string;
  /** tick + PAUSED_STORY_BREATH_TICKS */
  breathUntilTick: number;
}

/**
 * Trace: the tellings cap (THR-1218 D5) dropped at least one story candidate for
 * a paused mortal — story templates she has already told PAUSED_STORY_MAX_TELLINGS
 * times. A relaxed pass (long drought) emits nothing.
 */
export interface TellingsCappedTrace extends TraceBase {
  category: 'encounter.tellings_capped';
  agentId: string;
  /** Story templates at the cap, dropped this decision. */
  droppedTemplateIds: string[];
  /** Story candidates left after the cap. */
  remainingStoryCandidates: number;
  relaxed: false;
}

/**
 * Trace: the restless road (THR-1959, THR-1218 D6). Emitted each time a paused
 * mortal's story drought reaches STORY_DROUGHT_TICKS (cooldown permitting):
 * `set_out` when she took the road, `story_at_home` when a story is already
 * among her candidates, `no_destination` when no place in reach holds one she
 * may still draw (or no path leads there).
 */
export interface RestlessRoadTrace extends TraceBase {
  category: 'agent.restless_road';
  agentId: string;
  droughtTicks: number;
  outcome: 'set_out' | 'story_at_home' | 'no_destination';
  fromLocationId: string;
  toLocationId: string | null;
  hexDistance: number | null;
  /** `set_out`: the drawable story templates at the destination. `story_at_home`: the story candidates she already has. Else empty. */
  storyTemplateIds: string[];
}

/** Trace: The First's first chapter after the bond opens by recalling the path the god chose (THR-1988). */
export interface FirstPathRecalledTrace extends TraceBase {
  category: 'first_path_recalled';
  agentId: string;
  /** The chosen spark vision. */
  visionId: string;
  /** The chapter that carries the recall line. */
  actionId: string;
  templateId: string;
}

/**
 * Trace: the path's road (THR-2214). Emitted each time The First's path road is
 * due (cooldown and story breath permitting): `set_out` when she took the road
 * toward a story that fits her path, `no_destination` when no place in reach
 * holds one she may still draw (or no path leads there).
 */
export interface FirstPathRoadTrace extends TraceBase {
  category: 'first_path_road';
  agentId: string;
  /** The chosen spark vision. */
  visionId: string;
  /** Why the road was due: no chapter of hers has resolved since the bond, or a drought of fitting chapters. */
  dueReason: 'no_chapter_yet' | 'path_drought';
  /** Ticks since her latest path-fitting chapter started (else since the bond). */
  droughtTicks: number;
  outcome: 'set_out' | 'no_destination';
  fromLocationId: string;
  toLocationId: string | null;
  hexDistance: number | null;
  /** `set_out`: the story she sets out for. */
  targetTemplateId: string | null;
}

/**
 * Trace: a holder sets out for their want's aim (THR-2291), or is re-routed after a
 * person who has moved (`rerouted: true`). Carries both scores of the comparison, so
 * the journey constants can be read against what they beat.
 */
export interface WantAimSetOutTrace extends TraceBase {
  category: 'want_aim_set_out';
  agentId: string;
  /** The `pursues` edge. */
  edgeId: string;
  templateId: string;
  sense: 'toward' | 'away' | 'stay';
  personId?: string;
  destinationId: string;
  grip: number;
  travelTicks: number;
  threatModifier: number;
  journeyScore: number;
  /** The best remaining candidate's `finalScore` it beat (`-Infinity` reads as none). */
  beatScore: number;
  rerouted?: true;
}

/**
 * Trace: routine (daily-life) actions kept off the player's screen this tick
 * (THR-1715). Aggregated: at most one per tick.
 */
export interface RoutineSuppressedTrace extends TraceBase {
  category: 'attention.routine_suppressed';
  /** Routine notifications not built this tick. */
  count: number;
  /** Threaded actors affected (capped at ROUTINE_SUPPRESSED_TRACE_AGENT_CAP). */
  agentIds: string[];
}

/** Trace: agent movement transition or decision */
export interface MovementTrace extends TraceBase {
  category: 'movement';
  agentId: string;
  agentName: string;
  event: 'step' | 'arrive' | 'sublocation_enter' | 'sublocation_return' | 'reroute' | 'depart' | 'arrival_goal';
  /**
   * For `arrival_goal` (THR-1930): whether the encounter the journey was for reached
   * the board on arrival. Written however the decision then ends — another encounter,
   * an undertaking, an appointment or idle — unlike the DECIDE timeline event's copy.
   */
  arrivalGoal?: 'kept' | 'dropped';
  /**
   * For a `dropped` arrival goal: the stage that should have kept the goal and cut it
   * instead (the THR-1639 defect). Absent when an eligibility stage dropped it, which
   * is fair (threat, reputation, prerequisites, visibility).
   */
  arrivalGoalCutBy?: 'story_breath' | 'cap';
  fromLocationId?: string;
  fromLocationName?: string;
  toLocationId?: string;
  toLocationName?: string;
  destinationId?: string;
  destinationName?: string;
  sublocationId?: string;
  sublocationName?: string;
  encounterId?: string;
  queueLength?: number;
  /** For reroute: old destination vs new */
  oldDestinationId?: string;
  oldDestinationName?: string;
}

/** Trace: agent chose to idle — explains why no encounter was selected */
export interface IdleDecisionTrace extends TraceBase {
  category: 'idle_decision';
  agentId: string;
  agentName: string;
  locationId: string;
  /** Why the agent idled instead of acting */
  reason: 'no_candidates_after_filter' | 'no_candidates_after_cooldown' | 'below_score_threshold';
  /** Filter pipeline counts — how candidates were eliminated */
  filterPipeline: {
    cacheSize: number;
    afterAwareness: number;
    afterVisibility: number;
    afterPrerequisites: number;
    afterThreat: number;
    afterCap: number;
  };
  /** Candidates surviving filter but eliminated by cooldown */
  candidatesBeforeCooldown: number;
  candidatesAfterCooldown: number;
  /** Best score among surviving candidates (null if none survived) */
  bestScore: number | null;
  /** Threshold that bestScore failed to meet */
  scoreThreshold: number;
  /** What the agent chose to do while idle */
  idleAction: 'drift' | 'trivial_local' | 'stay';
  /** Drift target location (if idleAction === 'drift') */
  driftTargetId?: string;
  driftTargetName?: string;
}

/** Trace: encounter scoring and selection */
export interface ScoringTrace extends TraceBase {
  category: 'encounter_scoring';
  agentId: string;
  topCandidates: Array<{
    templateId: string;
    locationId: string;
    isLocal: boolean;
    valuePerTick: number;
    desireMultiplier: number;
    /** THR-531: amplified personality alignment (axiologicalScore × PERSONALITY_SELECTION_WEIGHT)
     * that drives the desire multiplier. Higher = encounter matches the agent's dominant axes. */
    personalityBias?: number;
    /** THR-531: axiological alignment over the encounter's motivation pairs (pre-weight) —
     * absolute over unpinned axes, signed over pinned ones (THR-1525). */
    axiologicalScore?: number;
    /** THR-1525: how many of the candidate's motivations carry a pole pin (0 or absent = both poles drawn on every axis). */
    pinnedAxes?: number;
    familiarityPenalty?: number;
    explorationBonus?: number;
    finalScore: number;
    travelCost: number;
    completionProb: number;
    resonance?: number;
    globalResonance?: number;
    worldSoulDrift?: Record<string, number>;
    chainBonus?: number;
    rarityMultiplier?: number;
    /** Role-reach affinity multiplier (1.0 = no match, >1.0 = role reach matches encounter) */
    roleAffinityMultiplier?: number;
    /** Phase 4: Expected utility from 5-tier outcome ladder */
    expectedUtility?: number;
    /** THR-1579 — the engagement forecast `F`: P(the action ends in the success family). */
    engagementForecast?: number;
    /** THR-1582 — the forecast window's multiplier on this candidate (already in `finalScore`). */
    forecastFit?: number;
    /** THR-1582 — where `engagementForecast` sat against the mortal's window. */
    forecastZone?: 'refused' | 'below' | 'in' | 'above' | 'certain';
    /** Phase 4: Push benefit estimate (Q spend for better odds) */
    pushBenefit?: number;
    /** Phase 4: Resist benefit estimate (downgrade protection) */
    resistBenefit?: number;
    /** Doom identity + omen bias applied for this encounter type (THR-81) */
    identityBiasBonus?: number;
    /** Novelty pressure multiplier (1.0 = no pressure, <1.0 = penalized by recency/quota). THR-453 */
    noveltyMultiplier?: number;
    /** Surface key used for novelty/recency tracking (templateId + sorted context axes). THR-475 */
    surfaceKey?: string;
    /** Signed economic-context term from settlement boom/bust × template-family affinity (THR-725). 0 in the neutral band. */
    economicContextBonus?: number;
    /** Additive pool term from the place's location traits × the template's tags (THR-790). 0 at an unmarked place. */
    locationTraitBonus?: number;
  }>;
  selectedTemplateId: string | null;
  selectedLocationId: string | null;
  /** Surface key of the selected encounter (undefined when idle). THR-475 */
  selectedSurfaceKey?: string | null;
  /** Axis values that produced the selected surface key, for Debug Panel inspectability. THR-475 */
  selectedSurfaceAxes?: Partial<Record<'reachPrimary' | 'socialRole' | 'sublocationTypeId', string>>;
  /** Novelty multiplier applied to the selected encounter. THR-475 */
  selectedNoveltyMultiplier?: number | null;
  action: 'start_local' | 'queue_movement' | 'attempt_remote' | 'idle';
  /** True when novelty pressure changed which template was selected vs the pre-novelty winner. THR-453 */
  noveltyChangedSelection?: boolean;
  /** Template ID that would have won without novelty pressure (only set when noveltyChangedSelection=true). THR-453 */
  preNoveltyWinnerId?: string | null;
}

/** Trace: agent advanced one hex along a road during movement */
export interface RoadHexTransitionTrace extends TraceBase {
  category: 'road_hex_transition';
  agentId: string;
  fromHex: { col: number; row: number };
  toHex: { col: number; row: number };
  roadType: 'major' | 'trail';
  /** Current hex index in the road path (e.g., 4 of 8) */
  hexProgress: number;
  /** Total hexes in the road segment */
  hexTotal: number;
  ticksAccumulated: number;
  hexCost: number;
}

/** Trace: agent rerouted mid-movement to a new destination */
export interface AgentRerouteTrace extends TraceBase {
  category: 'agent_reroute';
  agentId: string;
  oldDestinationId: string;
  newDestinationId: string;
  currentHexPosition: { col: number; row: number };
  reason: 'better_encounter' | 'target_invalid' | 'threat';
  oldScore: number;
  newScore: number;
}

/** Trace: Return convergence resolved for The First */
export interface ReturnResolutionTrace extends TraceBase {
  category: 'return_resolution';
  agentId: string;
  outcome: string;
  /** The intent reach the founding gates read (THR-2009). */
  intentReach?: string;
  /** Where it came from: 'record' | 'vision' | 'none'. */
  intentReachSource?: string;
  /** The `primary_secondary` archetype key the archetype reads compared against (THR-2034). */
  archetypeKey?: string;
  ordealOutcome: string;
  eligibleOutcomes: string[];
  scores: Record<string, number>;
}

/** Trace: ripple consequence applied to a connection */
export interface RippleConsequenceTrace extends TraceBase {
  category: 'ripple_consequence';
  sourceAgentId: string;
  returnOutcome: string;
  targetNodeId: string;
  targetName: string;
  targetType: string;
  consequence: string;
}

/** Trace: a doom card resolved into world-scale effects. */
export interface DoomCardTrace extends TraceBase {
  category: 'doom_card';
  stage: number;
  archetype: string;
  cardId: string;
  cardTitle: string;
  severity: number;
  effectType?: string;
  targetCount?: number;
}

/** Trace: a remembrance mandate checkpoint passed or missed. */
export interface MandateCheckpointTrace extends TraceBase {
  category: 'mandate_checkpoint';
  checkpointIndex: number;
  doomProgressThreshold: number;
  requiredPrimaryDelta: number;
  observedPrimaryDelta: number;
  passed: boolean;
  exceeded: boolean;
  counterOmensDelta: number;
  severityPenaltyDelta: number;
}

/** Trace: a mandate stage transition resolved its narration (THR-1197). */
export interface MandateMilestoneProseTrace extends TraceBase {
  category: 'mandate_milestone_prose';
  mandateId: string;
  transition: string;
  /** False when no line was authored for this mandate and the fallback stood in. */
  authored: boolean;
}

/** Trace: a sphere-growth Mandate re-took its baseline from the settled world (THR-2080). */
export interface MandateBaselineSettledTrace extends TraceBase {
  category: 'mandate_baseline_settled';
  mandateId: string;
  oldPrimaryBaseline?: number;
  newPrimaryBaseline: number;
  oldSecondaryBaseline?: number;
  newSecondaryBaseline: number;
}

/** Trace: one change to the Mandate's god ledger (THR-2081, `mandateLedger.ts`). */
export interface MandateLedgerCreditTrace extends TraceBase {
  category: 'mandate_ledger_credit';
  entityId: string;
  sphere: SphereName;
  /** Signed weighted points: + the god's growth, − opposition taking back held points. */
  points: number;
  cause: 'god' | 'opposition';
  /** The writers netted into the sphere-pressure trace this credit came from. */
  sources: string[];
  ledgerAfter: number;
}

/** Trace: a bound mortal's closed chapter credited the Mandate (THR-2208, `mandateDeedForChapter`). */
export interface MandateDeedCreditTrace extends TraceBase {
  category: 'mandate.deed_credit';
  actorId: string;
  /** The chapter's template id. */
  encounterId: string;
  actionId: string;
  band: string;
  chapterSphere?: SphereName;
  /** Essence the god paid per sphere on the chapter's cards. */
  spend: Partial<Record<SphereName, number>>;
  credits: { sphere: SphereName; points: number }[];
  /** THR-2249 — `cast` for the god's own cast on a place; absent = a mortal's deed. */
  source?: 'deed' | 'cast';
  /** THR-2249 — the place a cast credit is keyed to. */
  targetId?: string;
  /** THR-2249 — the essence the god paid on the cast. */
  essencePaid?: number;
}

/**
 * Trace: the shown race state changed (THR-2251, `raceForecast.ts`) — a turn after the
 * two-day hold, or the first sight of the age (`from: 'hidden'`).
 */
export interface MandateRaceTurnedTrace extends TraceBase {
  category: 'mandate.race_turned';
  from: 'hidden' | 'mandate_first' | 'doom_first' | 'close' | 'stalled';
  to: 'hidden' | 'mandate_first' | 'doom_first' | 'close' | 'stalled';
  /** True for the once-per-age first sight, which the census does not count as a turn. */
  firstSight: boolean;
  mandateProgress: number;
  doomProgress: number;
  mandateEndTick: number | null;
  doomEndTick: number | null;
}

/** Trace: a way to win moved, with the count after the move (`winPaths.ts`, `winPathGains`). */
export interface MandateWinPathMovedTrace extends TraceBase {
  category: 'mandate.win_path_moved';
  path: 'legend' | 'dominion' | 'apotheosis';
  current: number;
  target: number;
  delta: number;
}

/** Trace: a closed chapter was looked at for a move on the map (`views/godMoves.ts`, `stepGodMoveAsk`). */
export interface GodMoveAskTrace extends TraceBase {
  category: 'map.god_move_ask';
  /** Whether the clock was held. */
  asked: boolean;
  /** Why it was held, or why it stayed quiet. */
  why: string;
  /** The best move at that moment (`kind:targetId`), or null when none was open. */
  moveId: string | null;
  /** Moves open at that moment, before the cap. */
  movesOpen: number;
}

/** Trace: control effect ticked (per-tick drain, income, threshold check) */
export interface ControlEffectTickTrace extends TraceBase {
  category: 'control_effect';
  type: 'control_effect_tick';
  effectId: string;
  templateId: string;
  targetHex: { col: number; row: number };
  essenceDrained: Partial<Record<SphereName, number>>;
  essenceGenerated: Partial<Record<SphereName, number>>;
  thresholdChecked: boolean;
  thresholdPassed: boolean;
  active: boolean;
  ticksActive: number;
}

/** Trace: control effect lapsed (essence depleted, threshold failed, etc.) */
export interface ControlEffectLapseTrace extends TraceBase {
  category: 'control_effect';
  type: 'control_effect_lapsed';
  effectId: string;
  templateId: string;
  targetHex: { col: number; row: number };
  lapseReason: LapseReason;
  totalTicksActive: number;
  totalEssenceDrained: Partial<Record<SphereName, number>>;
}

/** Trace: control effect established after successful sustained action */
export interface ControlEffectEstablishedTrace extends TraceBase {
  category: 'control_effect';
  type: 'control_effect_established';
  effectId: string;
  templateId: string;
  ownerId: string;
  targetHex: { col: number; row: number };
  ritualEssenceInvested: number;
  encounterNodeId?: string;
}

/** Trace: narrative layer revealed on a hex via Find action */
export interface LayerRevealedTrace extends TraceBase {
  category: 'revelation';
  type: 'layer_revealed';
  hexCol: number;
  hexRow: number;
  layer: NarrativeLayer;
  layers?: readonly NarrativeLayer[];  // all layers revealed in this cast (multi-layer reveals)
  revealedBy: string;  // action template ID or encounter ID
}

/** Trace: tick health check failed (structural problem detected post-tick) */
export interface TickHealthTrace extends TraceBase {
  category: 'tick_health';
  findings: Array<{
    check: string;
    severity: 'critical' | 'error' | 'warning';
    message: string;
    detail?: unknown;
  }>;
}

/** Trace: unhandled exception during tick execution (fail-soft: previous state returned) */
export interface TickCrashTrace extends TraceBase {
  category: 'tick_crash';
  type: 'tick_exception';
  error: string;
  stack?: string;
}

/**
 * Trace: a `__DEBUG.tick(n)` batch advanced the sim (THR-689).
 * Exactly one entry per call — never one per tick, which would evict most of a run's
 * real traces from the 2000-entry ring buffer.
 */
export interface DebugTickBatchTrace extends TraceBase {
  category: 'debug_tick_batch';
  /** Ticks asked for, before clamping to DEBUG_TICK_MAX. */
  requested: number;
  /** Ticks actually advanced. */
  ticksRun: number;
  /** True when `requested` exceeded DEBUG_TICK_MAX. */
  capped: boolean;
  stoppedReason: 'completed' | 'capped' | 'phase_left_playing' | 'error';
  durationMs: number;
}

/**
 * Trace: `runTick` ran a tick number it had already run on the same graph (THR-1921).
 * A caller ticked from a stale state — the graph is mutated in place, so the second
 * pass steps the world twice and re-mints the same tick-event ids. Detected, never refused.
 */
export interface TickReplayedTrace extends TraceBase {
  category: 'tick_replayed';
  /** The tick number being run again. */
  tick: number;
  /** The highest tick this runtime already ran on this graph. */
  lastTick: number;
}

/** Trace: hidden sublocation discovered on a hex */
export interface HiddenSiteRevealedTrace extends TraceBase {
  category: 'revelation';
  type: 'hidden_site_revealed';
  hexCol: number;
  hexRow: number;
  sublocationId: string;
  sublocationName: string;
  hasElderMagic: boolean;
}

/** Trace: a specific agent knowledge facet revealed to the player */
export interface RevelationTrace extends TraceBase {
  category: 'agent_revelation';
  agentId: string;
  /** `'holding'` (THR-1297): that someone owns a place is a knowable fact about them. */
  facetType: 'value' | 'domain' | 'bond' | 'ambition' | 'disposition' | 'possession' | 'power' | 'condition' | 'agreement' | 'threat' | 'chronicle_event' | 'holding';
  facetId: string;
  source: 'encounter_observation' | 'divine_action' | 'social_gossip' | 'faction_intel' | 'co_location' | 'public_event' | 'dilemma_witness' | 'first_sighting' | 'power_use_witnessed' | 'agreement_witnessed';
  interactionDepthBefore: number;
  interactionDepthAfter: number;
}

/** Trace: cumulative interaction depth updated for an agent */
export interface InteractionDepthTrace extends TraceBase {
  category: 'interaction_depth';
  agentId: string;
  source: 'dilemma' | 'encounter_observed' | 'divine_action' | 'social_encounter' | 'co_location' | 'faction_ambient';
  depthBefore: number;
  depthAfter: number;
}

/** Trace: a graph node graduated to a higher rarity tier */
export interface RarityGraduationTrace extends TraceBase {
  category: 'rarity_graduation';
  nodeId: string;
  nodeCategory: 'actor' | 'location' | 'sublocation' | 'attachment';
  previousTier: RarityTier;
  newTier: RarityTier;
  trigger: 'player_action' | 'organic_threshold' | 'story_event';
  cause: string;
}

/** Trace: importance accumulated on a graph node */
export interface RarityImportanceTrace extends TraceBase {
  category: 'rarity_importance';
  nodeId: string;
  nodeName: string;
  source: 'player_action' | 'encounter_resolved' | 'chronicle_reference' | 'divine_proximity' | 'sphere_event';
  delta: number;
  newImportance: number;
  currentTier: RarityTier;
}

/** Trace: divine proximity phase summary emitted once per tick. */
export interface DivineProximityPhaseTrace extends TraceBase {
  category: 'divine_proximity_phase';
  ascendantCount: number;
  scanCount: number;
  accumulatedCount: number;
  skippedAscendantCount: number;
}

/** Trace: per-node divine proximity accumulation (capped per tick). */
export interface DivineProximityAccumulationTrace extends TraceBase {
  category: 'divine_proximity_accumulation';
  ascendantId: string;
  nodeId: string;
  nodeName: string;
  hexDistance: number;
  delta: number;
  newImportance: number;
  currentTier: RarityTier;
}

/** Trace: rarity floor elevated narrative tier classification */
export interface ProseRarityBiasTrace extends TraceBase {
  category: 'prose_rarity_bias';
  eventType: NarrativeEventType;
  subjectId?: string;
  rarityTier: number;
  baseTier: NarrativeTier;
  biasedTier: NarrativeTier;
  tags: string[];
}

/** Trace: settlement genome pipeline result at worldgen or reassessment */
export interface SettlementGenomeTrace extends TraceBase {
  category: 'settlement_genome';
  locationId: string;
  locationName: string;
  tier: string;
  cultureBias: string;
  cultureStrength: number;
  spheresAboveThreshold: { sphere: string; value: number }[];
  reachesAboveThreshold: { reach: string; value: number }[];
  position: 'heartland' | 'borderland';
  passContributions: {
    infrastructure: string[];
    culture: { substitutions: string[]; additions: string[] };
    sphere: string[];
    reach: string[];
    archetype: string[] | null;
  };
  archetypeMatch: string | null;
  totalSublocations: number;
  totalNpcs: number;
  npcBudgetUsed: number;
  npcBudgetMax: number;
}

/** Trace: settlement reassessment triggered by tier change, reach shift, etc. */
export interface SettlementReassessmentTrace extends TraceBase {
  category: 'settlement_reassessment';
  locationId: string;
  trigger: 'promotion' | 'demotion' | 'reach_threshold' | 'faction_change' | 'vitality_crisis';
  previousTier: string | null;
  newTier: string | null;
  sublocationsAdded: string[];
  sublocationsRuined: string[];
  archetypeChange: { from: string | null; to: string | null } | null;
}

// ═══════════════════════════════════════════════════════════════════
// Culture Phonetics Traces (THR-15)
// ═══════════════════════════════════════════════════════════════════

/** Trace: phonetic signature built for a culture at worldgen */
export interface CulturePhoneticSignatureBuiltTrace extends TraceBase {
  category: 'culture_phonetic_signature_built';
  cultureId: string;
  seedHash: number;
  vowelCount: number;
  onsetCount: number;
  codaCount: number;
  templates: SyllableTemplate[];
  personalRange: [number, number];
  settlementRange: [number, number];
}

/** Trace: phonetic generator produced a name */
export interface PhoneticNameGeneratedTrace extends TraceBase {
  category: 'phonetic_name_generated';
  cultureId: string;
  mode: 'personal' | 'settlement' | 'homeland';
  name: string;
  attemptsUsed: number;
}

/** Trace: culture identity generation and trait assignment */
export interface CultureGenerationTrace extends TraceBase {
  category: 'culture_generation';
  cultureId: string;
  demonym?: string;
  traitNodeId?: string;
  entityId?: string;
  edgeCulturalStrength?: number;
}

/** Trace: cultural sublocation creation or ruin */
export interface CultureSublocationTrace extends TraceBase {
  category: 'culture_sublocation';
  locationId: string;
  sublocationId: string;
  cultureId: string;
  tier: string;
  isSubstitution: boolean;
}

// ═══════════════════════════════════════════════════════════════════
// Strategic Action Traces
// ═══════════════════════════════════════════════════════════════════

/** Trace: strategic candidate board evaluated for an actor */
export interface StrategicCandidateBoardTrace extends TraceBase {
  category: 'strategic_candidate_board';
  actorId: string;
  ambitionIds: string[];
  candidatesGenerated: number;
  candidatesRejected: number;
  topCandidateIds: string[];
  chosenCandidateId: string | null;
  featureEnabled: boolean;
  /**
   * Why candidates were refused (THR-1297 §2), capped at
   * `STRATEGIC_BOARD_TRACE_REFUSAL_CAP`; `candidatesRejected` stays the exact count.
   *
   * Before this, refusals reached the outside world as a bare number, so every
   * generation gate — `no_valid_targets`, `no_eligible_apprentice`, and now
   * `no_motive`, whose fail-soft row reads "never a silent skip" — was invisible from
   * a trace dump. Optional because the field is additive over every existing emitter.
   *
   * Mutable rather than `ReadonlyArray` to match `topCandidateIds`/`ambitionIds`
   * above: every emitter casts an object literal to this type, and a readonly array
   * here makes the target un-assignable back to that literal, which turns a widely
   * used `as` into a "types do not sufficiently overlap" error at each call site.
   */
  refusals?: { templateId: string; reason: string }[];
}

/** Trace: strategic action started (instant or project) */
export interface StrategicActionStartedTrace extends TraceBase {
  category: 'strategic_action_started';
  actorId: string;
  candidateId: string;
  /**
   * The template this start came from, carried as its own field.
   *
   * `candidateId` embeds it (`strat_${templateId}_${targetId}_${tick}`) and every
   * template id itself contains underscores, so recovering the template from that
   * string is a parse that guesses where the id ends. The composition gate in
   * `scripts/undertaking-census.ts` counts *distinct templates started*, which is
   * a question about this field; asking it of a concatenation is how a gate ends
   * up measuring its own parser (NFP #2).
   */
  templateId: string;
  behaviorFamily: BehaviorFamily;
  verb: StrategicVerb;
  targetNodeId?: string;
  targetHex?: { col: number; row: number };
  executionMode: StrategicExecutionMode;
  /**
   * Who started it (THR-1300 slice 2). Absent or `'board'` is an organic start; a
   * `'review_lever'` start bypassed the gates in `bypassedGates` and is excluded from
   * the census, so a review session cannot masquerade as throughput.
   */
  startedBy?: 'board' | 'review_lever';
  /** The generation gates a review start skipped — always the closed list, named. */
  bypassedGates?: readonly string[];
}

/** Trace: multi-tick strategic project progress update */
export interface StrategicProjectProgressTrace extends TraceBase {
  category: 'strategic_project_progress';
  actorId: string;
  projectId: string;
  progress: number;
  progressRequired: number;
  status: 'active' | 'completed' | 'stalled' | 'failed';
  /**
   * The proper name a completed undertaking earned at christening (THR-1297 §5).
   *
   * Rides this trace rather than taking one of its own: the plan's tracing section
   * asks for additive payload on an existing interface, and `decisionBoardLiveness`
   * drains a per-tick ring buffer that a separate emission demonstrably overflowed
   * (impediment #822's class). Absent on every `status` but `completed`, and absent
   * there too whenever the undertaking produced no nameable node — most do not.
   *
   * Present, it is the only record of why a node's name changed mid-run, which is
   * what lets an inspector tell a christening from an ordinary rename (NFP #2).
   */
  christenedName?: string;
  /** The node the name above was written onto. */
  christenedNodeId?: string;
  /**
   * What the completion paid into the actor's capability (THR-1440), on the raw
   * 0–100 `domainCapabilities` scale.
   *
   * Rides this trace for the same reason the christening above does — an additive
   * payload rather than a category of its own, because a separate per-tick emission
   * evicts other categories from the ring buffer the liveness sampler drains.
   *
   * Present only on `status: 'completed'`, and absent even there when the actor
   * carries no capability model or its leaning Reach is already at `CAPABILITY_MAX`.
   * Never present on an instant completion — those pay nothing, deliberately.
   */
  capabilityGrowth?: { reach: ReachDomain; delta: number };
  /**
   * THR-1560 — the completed template defers its payoff (`deferredPayoff`): no outcome
   * node was written and no grievance was satisfied, on purpose. Present only then.
   */
  payoffDeferred?: boolean;
}

/**
 * Which anchor the outcome's `occurred_at` site came from (THR-1444).
 *
 * Three values rather than a bare id, because "the harm has a site" and "the harm has
 * *its own* site" are different facts and only one of them is what the undertaking
 * intended. `unresolved` is the case that used to be a swallowed `console.warn`.
 */
export type UndertakingOutcomeSiteResolution =
  /** The undertaking's own `originLocationId`, still in the graph. */
  | 'origin'
  /** Where the actor stands now — the origin was absent, or named a node since removed. */
  | 'actor_position'
  /** Neither anchor resolves to a live node; the event is deliberately siteless. */
  | 'unresolved';

/**
 * Trace: a harm-carrying undertaking outcome was written as a graph event node
 * (THR-1298).
 *
 * This is the causal seam the reactive loop turns on — it is the record of *who did
 * what to whom*, emitted at the moment the harm becomes durable and before anything has
 * minted from it. An inspector reading a vendetta backwards lands here: the grievance's
 * `mintedByEventId` names the node this trace announced.
 *
 * Volume is bounded by harm outcomes, which are rare — most undertakings carry no
 * `harmClass` at all, so this stays far under the 1/tick budget rather than competing
 * with the per-tick categories that overflow the ring buffer.
 */
export interface UndertakingOutcomeEventTrace extends TraceBase {
  category: 'undertaking_outcome_event';
  projectId: string;
  harmClass: UndertakingHarmClass;
  culpritAgentId: string;
  /** Absent when no owner could be resolved — the harm still registers for witnesses. */
  victimAgentId?: string;
  harmMagnitude: number;
  chainDepth: number;
  /** Set when this outcome answers a standing grievance rather than opening one. */
  answersGrievance?: boolean;
  /**
   * The location the `occurred_at` edge points at. Absent when `siteResolution` is
   * `unresolved` — a harm with no site mints no grievance, so its absence is the
   * single most load-bearing thing an inspector can read here (THR-1444).
   */
  siteId?: string;
  /** Which anchor supplied `siteId` (THR-1444). */
  siteResolution: UndertakingOutcomeSiteResolution;
  /**
   * Set when `originLocationId` was present but named a node the graph no longer
   * holds — the undertaking outlived its own origin. This is the signal that used to
   * be an unread `console.warn`; a rising count means locations are being retired out
   * from under in-flight undertakings.
   */
  siteOriginStale?: true;
  /**
   * The slain victim's living bonds this harm was routed to as their own wound
   * (`viaBondOf`, THR-1536). Absent when the victim is alive, not an individual, or
   * had no bond warm enough to grieve.
   */
  griefBondIds?: string[];
}

/** Every state a grievance can move through (THR-1298 slice 5). */
export type GrievanceTransition =
  | 'minted'
  | 'heat_fed'
  | 'replaced'
  | 'demoted_to_grudge'
  | 'succeeded_to_bond'
  | 'reignited'
  | 'grudge_only'
  | 'chain_ended'
  // ── Closure doors (THR-1298 slice 6) ──
  //
  // Three ways an account closes, and they are deliberately three transitions rather
  // than one: `satisfied` is the victim getting what they wanted, `settled` is somebody
  // buying the quarrel off, and `suppressed_countermint` is the *other* party's harm
  // declining to become a vendetta because it was the answer rather than a fresh
  // injury. Collapsing them would make "why did this chain stop" unanswerable.
  | 'satisfied'
  | 'settled'
  | 'suppressed_countermint';

/**
 * Trace: a grievance changed state (THR-1298 slice 5).
 *
 * The reactive loop's whole causal story is *why this agent still wants this*, and
 * every answer to that is a transition here: it opened, another harm fed it, a worse
 * harm displaced it, it cooled into a grudge, or it passed to the dead victim's closest
 * bond. Without this trace the heat number on the edge is a value with no history, and
 * "why is everyone in this town pursuing revenge" has no read path (NFP #2).
 *
 * Volume is bounded by mint cadence (≥ 75 ticks) and the 15-tick decay pass, on which
 * only *crossing* the cool threshold emits — decay itself is silent. Comfortably under
 * the 1/tick budget.
 */
export interface GrievanceTransitionTrace extends TraceBase {
  category: 'grievance_transition';
  /** The agent holding (or about to hold) the grievance. */
  agentId: string;
  transition: GrievanceTransition;
  /** Absent when the harm named no hand — an unattributed loss mints no vendetta. */
  culpritAgentId?: string;
  /** Heat after the transition, when the grievance still exists. */
  heat?: number;
  /** Human-readable reason — the replacement's "names the turn" line, or a skip cause. */
  detail?: string;
}

/**
 * Trace: an event-born want closed by a named ending (THR-2283, slice 1 of THR-2281).
 *
 * One per closed want, from `closeWant()` — the only writer that closes a want with a
 * row in `WANT_ENDINGS`. `door` says which code path found the ending; `endedByEventId`
 * names the deed node when a deed decided it; `answered` is the summed harm on the
 * culprit when the struck condition read it. `grievance_transition` keeps firing beside
 * it for a vendetta, so its existing readers lose nothing.
 */
export interface WantEndedTrace extends TraceBase {
  category: 'want_ended';
  agentId: string;
  templateId: string;
  /** The ending id (`WANT_ENDINGS`) or a system ending: `displaced`, `replaced`, `died`. */
  endedBy: string;
  outcome: 'completed' | 'abandoned';
  door: 'milestone_pass' | 'work_completion' | 'cooling' | 'displacement' | 'replacement' | 'death';
  endedByEventId?: string;
  culpritAgentId?: string;
  heat?: number;
  /** Summed harm on the culprit, when the door read it. */
  answered?: number;
  /** THR-2285: the want was carried as a mood — it closed with no chronicle line. */
  mood: boolean;
}

/**
 * Trace: moods on one milestone pass (THR-2285, slice 3 of THR-2281).
 *
 * ONE aggregate per pass, never per agent. `mintedAsMood`: wants minted this pass on a
 * holder who does not decide. `quieted`: wants already held that became moods because
 * their holder no longer decides. `kindled`: moods whose holder now decides, taken up
 * as wants. `sampleAgentIds` is capped at the mint trace's sample cap.
 */
export interface WantMoodTrace extends TraceBase {
  category: 'want_mood';
  mintedAsMood: number;
  quieted: number;
  kindled: number;
  sampleAgentIds: string[];
}

/**
 * Trace: a vendetta took a full mortal's secondary want (THR-1383).
 *
 * Emitted once per displacement, from the mint-block gate in `ambitionTick`. The
 * `pursues` edge it closes carries `abandonedReason: 'displaced_by_grievance'`, but an
 * edge property is a value with no history — this is the read path for "why did Oswen
 * stop building the granary" (NFP #2). Volume is bounded by the mint cadence (one pass
 * per `MINT_LOOKBACK_TICKS`) and by one displacement per mortal per pass.
 */
export interface AmbitionDisplacedTrace extends TraceBase {
  category: 'ambition_displaced';
  /** The mortal whose want was set aside. */
  agentId: string;
  /** Template of the want that yielded its slot. */
  displacedTemplateId: string;
  /** Template of the vendetta that took it. */
  grievanceTemplateId: string;
  culpritAgentId: string;
  /** Magnitude of the founding harm — at or above `GRIEVANCE_DISPLACE_MIN_MAGNITUDE`. */
  harmMagnitude: number;
}

/** One reason a spotlight pull was refused (THR-1348). Every refusal is a reason, never a throw. */
export type SpotlightPullRefusal = 'budget' | 'no_capability_path' | 'already_pulled' | 'disabled';

/**
 * The two doors into the spotlight that share the THR-1348 budget (THR-1653): an
 * ambition's pull at assignment, and a notable's graduation in `phaseNpcGraduation`.
 */
export type SpotlightAdmitVia = 'ambition' | 'graduation';

/**
 * Trace: attention follows ambition (THR-1348) — one aggregate per tick in which at
 * least one pull ran or was refused. A strategic-profiled ambition assigned to a
 * mortal below the spotlight pulls the holder up through `hydrateToTier` and, to hold
 * the deciding population flat, demotes the least-recently-witnessed spotlight mortal
 * with no strategic ambition. Emitted from `spotlightPull`'s per-tick accumulator,
 * flushed at the end of the ambition phase (NFP #2: the ledger on the node says *that*
 * a mortal was pulled; this says *who else* was considered that tick and why a pull
 * was refused).
 */
export interface SpotlightPullTrace extends TraceBase {
  category: 'spotlight_pull';
  pulled: ReadonlyArray<{
    agentId: string;
    /** The ambition template; `''` for a graduation admission. */
    templateId: string;
    /** Which door admitted them (THR-1653): an ambition's pull, or graduation. Absent ⇒ `'ambition'`. */
    via?: SpotlightAdmitVia;
    fromTier: 'ambient' | 'notable';
    /** The spotlight mortal that stepped back, or null for a net-additive overflow pull. */
    demotedId: string | null;
    /** Which candidate class stepped back (THR-1523); absent for a net-additive pull. */
    demotedReason?: 'no_strategic_want' | 'unwatched_builder';
    /** For an unwatched builder: ticks since their last activity when they stepped back. */
    demotedUnwatchedTicks?: number;
  }>;
  refused: ReadonlyArray<{ agentId: string; templateId: string; reason: SpotlightPullRefusal; via?: SpotlightAdmitVia }>;
  /** The deciding population (`isAutonomousDecisionActor`) after this tick's pulls. */
  autonomousAfter: number;
}

/**
 * Trace: a covet rivalry was seeded (THR-1388) — the mortal was refused a destroy
 * against the same owner `COVET_RIVALRY_THRESHOLD` boards running and now holds a
 * `hostile_to` edge (cause `covets`) the motive gate reads as rivalry.
 */
export interface CovetRivalrySeededTrace extends TraceBase {
  category: 'covet_rivalry_seeded';
  actorId: string;
  /** The faction or mortal whose holding was refused. */
  ownerId: string;
  /** The last refused target. */
  targetId: string;
  /** The count at seeding. */
  refusals: number;
  /** The destroy-heavy ambition that drove the refusals. */
  ambitionId: string;
}

/**
 * Trace: a verb × object cell nobody can complete (THR-1392). Emitted by the resolver
 * when a type declares no semantic for the variant, and by cell enumeration (slice 2)
 * when no object of the type exists or none is under the rule's ownership. A cell
 * nobody can ever take is the new "variant that never fires" (NFP #2).
 */
export interface UndertakingCellUnreachableTrace extends TraceBase {
  category: 'undertaking_cell_unreachable';
  verb: UndertakingVerb;
  objectTypeId: UndertakingObjectTypeId;
  reason: 'no_object_exists' | 'no_owned_object' | 'no_semantic_declared';
}

/**
 * Trace: an object's tier source was missing and it fell to the default (THR-1392).
 * The acceptance counts these per type against `TIER_DEFAULT_SHARE_MAX`.
 */
export interface UndertakingTierDefaultedTrace extends TraceBase {
  category: 'undertaking_tier_defaulted';
  objectTypeId: UndertakingObjectTypeId;
  objectId: string;
  tier: 1 | 2 | 3;
}

/**
 * Trace: a ring completed a run against a target (THR-1430).
 *
 * `memberId` is the point of the trace as much as the product is: a ring acts at a
 * distance, so *which* member's position qualified the target is the only way to
 * read back why a run reached where it did.
 */
export interface RingRunTrace extends TraceBase {
  category: 'ring_run';
  ringId: string;
  leaderId: string;
  targetId: string;
  product: 'familiarity' | 'clue' | 'mark' | 'nothing_new';
  memberId: string;
}

/**
 * Trace: a plot's strike resolved (THR-1430).
 *
 * `outcome` is deliberately wider than the band: a `warded` plot rolled a success and
 * still failed to kill, and reading that back off the band alone is impossible.
 */
export interface PlotResolvedTrace extends TraceBase {
  category: 'plot_resolved';
  actorId: string;
  targetId: string;
  motive: string;
  band: string;
  outcome: 'slain' | 'slain_exposed' | 'survived' | 'caught' | 'warded';
  witnessId?: string;
  /** The peril grace actually waited — zero when the target was not followed. */
  deferredTicks: number;
}

/**
 * Trace: a reader ran at a cell completion (THR-1428).
 *
 * One per reader applied, and — this is the point — one per reader *refused*. A
 * survey of somewhere already known produces nothing new, and a run that only traced
 * the writes would show that as silence indistinguishable from a reader that never
 * fired at all (NFP #2). `refused` names which it was.
 */
export interface UndertakingReaderTrace extends TraceBase {
  category: 'undertaking_reader';
  actorId: string;
  /** `'cell.observe.location'`, `'cell.destroy.location'`, `'cell.use.power'`. */
  cellId: string;
  reader: 'familiarity' | 'clue' | 'chart' | 'mark' | 'ruin_delve_stamp' | 'spell_price' | 'spell_exhausted'
        /** The seal's reader (THR-1429): `use × Power` refusing a bound art. */
        | 'spell_suppressed';
  /** The observed / ruined node, or the power. */
  objectId: string;
  /** The edge or node written, when one was. */
  productId?: string;
  /** The band read from `ctx.outcome`, when the lifecycle carried one. */
  outcome?: string;
  /** THR-1438: `'army_stands_nowhere'` — a scouted army whose position the map cannot name. */
  refused?: 'army_stands_nowhere'
        | 'already_known' | 'clue_already_held' | 'map_already_held' | 'nobody_there'
          | 'schema_violation' | 'exhausted' | 'no_band_row' | 'nothing_eligible'
          /** `use × Power` on a power a seal has bound (THR-1429). */
          | 'power_suppressed'
          /** THR-1702: the surveyor already found this never-site (spent lead, or `knows_of.foundTick`). */
          | 'already_found';
}

/**
 * Trace: a mortal learned a spell (THR-1429, `create × Power`).
 *
 * `wielded: false` is not a failure — it is the slot cap saying the spell is known
 * and not carried, which is a different fact from a refusal and has to read as one
 * (NFP #2). A refusal names itself in `refused` and writes nothing.
 */
export interface PowerLearnedTrace extends TraceBase {
  category: 'power_learned';
  actorId: string;
  spellTemplateId: string;
  /** The sphere shelf the spell was drawn from — the tradition, in the UL's word. */
  tradition: string;
  wielded: boolean;
  refused?: 'not_a_caster' | 'no_spell_to_learn' | 'already_known' | 'no_definition';
}

/**
 * Trace: the world's casters were seeded with their first spell (THR-1571, one
 * aggregate per world). `fallbackCantrip` counts casters whose tradition shelf was
 * empty — the generator's (THR-1572) signal, not a defect here.
 */
export interface SpellSeededTrace extends TraceBase {
  category: 'spell.seeded';
  casters: number;
  seeded: number;
  bySpell: Record<string, number>;
  fallbackCantrip: number;
  /** THR-1572 — casters per tradition among those seeded from a library. */
  byTradition?: Record<string, number>;
  /** THR-1572 — casters seeded from their tradition's generated library. */
  fromLibrary?: number;
}

/** Trace: the world's spell libraries were built at worldgen (THR-1572, one aggregate per world). */
export interface SpellLibraryBuiltTrace extends TraceBase {
  category: 'spell.library_built';
  /** Traditions in use (one library each). */
  traditions: number;
  spells: number;
  /** Casters per tradition. */
  byTradition: Record<string, number>;
  /** Slots the validator could not fill. */
  emptySlots: number;
  /** Seeded carriers' summed per-tick soul drain, as a share of their summed passive regeneration. */
  soulDrainShare: number;
}

/** Trace: one spell was generated into a tradition's library (THR-1572). */
export interface SpellGeneratedTrace extends TraceBase {
  category: 'spell.generated';
  spellId: string;
  name: string;
  traditionId: string;
  coreId: string;
  tier: number;
  agency: 'fate_woven' | 'deliberate';
  arena: string;
  priceLayer: string;
  sphere: string;
  seedKey: string;
  rerolls: number;
}

/** Trace: a library slot was left empty (THR-1572). */
export interface SpellGenerateFallbackTrace extends TraceBase {
  category: 'spell.generate_fallback';
  traditionId: string;
  tier: number;
  slot: number;
  seedKey: string;
  reason: 'no_eligible_core' | 'validator_exhausted' | 'threw';
  lastProblems: string[];
}

/** Trace: a transgression spell was noticed — a hidden mark placed on its caster (THR-1572). */
export interface SpellNoticePlacedTrace extends TraceBase {
  category: 'spell.notice_placed';
  casterId: string;
  spellId: string;
  markId: string;
  severity: number;
  site: 'cast' | 'carried';
}

/** Where a known spell came from — the `source` on its `knows_spell` edge (THR-1672). */
export type SpellGrantSourceTrace = 'seeded' | 'learn_spell' | 'debug' | 'divine' | 'tome';

/** Trace: a mortal came to know a spell, through the one grant seam (THR-1672, every channel). */
export interface SpellGrantedTrace extends TraceBase {
  category: 'spell.granted';
  spellId: string;
  source: SpellGrantSourceTrace;
  /** False when the slots were full: known, not carried. */
  wielded: boolean;
  grantedBy?: string;
  viaItemId?: string;
}

/** Trace: a teaching or a `spell_grant` found nothing to teach (THR-1672). */
export interface SpellGrantSkippedTrace extends TraceBase {
  category: 'spell.grant_skipped';
  source: SpellGrantSourceTrace;
  reason: 'empty_pool' | 'already_known' | 'disabled' | 'gate';
}

/** Trace: a teaching book found nothing for this reader (THR-1672). The book is still a book. */
export interface SpellTomeUnreadTrace extends TraceBase {
  category: 'spell.tome_unread';
  itemId: string;
  kind: 'arcane' | 'ancient';
}

/** Trace: the god paid for teaching dark magic — doom and detection (THR-1672). */
export interface SpellDivineTeachingPricedTrace extends TraceBase {
  category: 'spell.divine_teaching_priced';
  ascendantId: string;
  spellId: string;
  doomDelta: number;
  regionId: string;
  detectionDelta: number;
}

/** Trace: a god-taught transgression was cast, and the cast echoed back to the god (THR-1672). */
export interface SpellDivineEchoTrace extends TraceBase {
  category: 'spell.divine_echo';
  ascendantId: string;
  casterId: string;
  spellId: string;
  regionId: string;
  detectionDelta: number;
  landed: boolean;
}

/** Trace: one cast resolved through `resolveCast` (THR-1571). A refusal writes nothing. */
export interface SpellCastResolvedTrace extends TraceBase {
  category: 'spell.cast_resolved';
  site: 'step' | 'undertaking';
  siteRef: string;
  casterId: string;
  spellId: string;
  band: string;
  landed: boolean;
  /** Effect types executed (empty on a fizzle). */
  applied: string[];
  /** Cost types paid. */
  paid: string[];
  soulPrice?: number;
  refused?: string;
  /** Carried triggers the cast's `'spell_cast'` raise fired on the caster. */
  triggersFired: number;
  /**
   * THR-1683 — the cast's graph writes (the chips' source). `channel: 'cast_condition'`
   * marks the bearing the cast channel wrote for the spell's modifier-only effects.
   */
  writes?: Array<{
    kind: string;
    actorId: string;
    ref: string;
    channel?: 'cast_condition';
    harmful?: boolean;
    fromBacklash?: boolean;
    fromPrice?: boolean;
  }>;
  /** THR-1683 — the cast channel: what rode it, what could not (stateful), and why not, if not. */
  channel?: {
    applied: boolean;
    carried: string[];
    skipped: string[];
    durationTicks?: number;
    reason?: string;
  };
  /** THR-1683 — mortals the spell's target filter (`ally`/`enemy`) turned away. */
  filterRejected?: number;
}

/** Trace: a cast's backlash fired (THR-1571). */
export interface SpellBacklashTrace extends TraceBase {
  category: 'spell.backlash';
  siteRef: string;
  casterId: string;
  spellId: string;
  trigger: string;
  band: string;
  effectType: string;
}

/**
 * Trace: a caster who could reach for a spell on a step decided (THR-1670). Once
 * per step, the first time the decision is made. `preCardProbability` is absent
 * when a gate (cooldown, cost, seal, target) declined before the odds were read.
 */
export interface SpellCastDecidedTrace extends TraceBase {
  category: 'spell.cast_decided';
  actionId: string;
  stepIndex: number;
  casterId: string;
  spellId: string;
  preCardProbability?: number;
  threshold: number;
  decision: 'cast' | 'declined';
  declinedReason?: string;
}

/**
 * Trace: a lair's elite was minted with its family's innate power (THR-1671).
 * `stamped: false` when the family was unknown or the definition would not resolve.
 */
export interface PowerInnateStampedTrace extends TraceBase {
  category: 'power.innate_stamped';
  eliteId: string;
  family: string;
  powerId: string;
  stamped: boolean;
}

/** Trace: a `teleport` / `forced_move` moved a mortal (THR-1571). */
export interface EffectTeleportedTrace extends TraceBase {
  category: 'effect.teleported';
  actorId: string;
  from: string;
  to: string;
  primitive: 'teleport' | 'forced_move';
}

/**
 * Trace: a condition was put on somebody (THR-1429, `create × Condition` and
 * `destroy × Power`).
 *
 * `sign` is the whole story of the cell: you bless friends, you curse enemies, and
 * you seal a rival's art. A `no_sign` refusal is a stranger — deliberately not a
 * neutral third outcome.
 */
export interface ConditionInflictedTrace extends TraceBase {
  category: 'condition_inflicted';
  actorId: string;
  targetId: string;
  templateId: string;
  sign: 'blessing' | 'curse' | 'seal';
  /** The motive that opened the gate, for a curse or a seal. */
  motive?: string;
  ticksRemaining: number;
  refused?: 'no_sign' | 'no_template' | 'target_gone' | 'power_not_wielded' | 'mint_failed';
}

/**
 * Trace: one undertaking checkpoint resolved (THR-1292 §2).
 *
 * Emitted once per checkpoint *attempt*, including the deferred ones — a
 * checkpoint that never rolled because the actor was absent is exactly the thing
 * a tuning pass needs to see, and a trace that only fires on the rolls would hide
 * a stage nobody ever reaches (NFP #2).
 */
export interface UndertakingCheckpointTrace extends TraceBase {
  category: 'undertaking_checkpoint';
  actorId: string;
  projectId: string;
  templateId: string;
  checkpointIndex: number;
  reach: ReachDomain;
  /** Absent on a deferral — nothing was rolled */
  band?: StepOutcome;
  effect?: 'advance' | 'advance_at_cost' | 'halt';
  roll?: number;
  probability?: number;
  capability?: number;
  difficulty?: number;
  /** Inspire/sabotage riders and escalation stakes, folded into one additive term */
  modifiers?: number;
  /** Set when a review pin substituted this band after an honest roll (THR-1300 slice 2). */
  bandPinned?: StepOutcome;
  halts: number;
  atCost: boolean;
  progress: number;
  progressRequired: number;
  /** Set instead of the roll fields when the checkpoint could not resolve */
  deferred?: 'actor_absent' | 'actor_busy' | 'awaiting_mint';
  /**
   * Set instead of the roll fields when the checkpoint *ended* the undertaking
   * outright rather than deferring it — the actor node is gone, so there is
   * nothing to defer to and no retry coming.
   *
   * Deliberately not a fourth `deferred` member (THR-1297 slice 6): a deferral is
   * re-attempted on the next interval and this is terminal, so folding them into
   * one field would make the two indistinguishable in exactly the readout that
   * exists to tell outcomes apart. Before this field the row carried neither
   * `band` nor `deferred` and its summary rendered `undefined → undefined`; the
   * two-seed census counted 9 such rows on seed 99 and could only bucket them as
   * `unrecorded`.
   */
  ended?: 'actor_lost';
  presentation: 'interrupt' | 'badge' | 'none';
}

/**
 * Trace: the halt ratchet forced the abandon-or-escalate fork (THR-1292 §2).
 *
 * Carries every input to the weight, not just the verdict, because the fork is
 * first-guess calibration the plan explicitly invites retuning — and a verdict
 * without its terms cannot be retuned from a log (NFP #2).
 */
export interface UndertakingForkTrace extends TraceBase {
  category: 'undertaking_fork';
  actorId: string;
  projectId: string;
  escalationWeight: number;
  threshold: number;
  decision: 'abandon' | 'escalate';
  halts: number;
  ambitionActive: boolean;
  courage01: number;
  /** Abandon only — the §2.2 residue rule's input (`everInterrupted`) */
  visibleFailure?: boolean;
}

/**
 * Trace: the player changed who they are watching (THR-1299 slice 1).
 *
 * Four actions rather than two because follow state has two layers: `follow` /
 * `unfollow` move the explicit list, while `mute` / `unmute` move the negative
 * term that expresses un-following a **default**-followed agent. A trace that
 * collapsed them would make the most interesting question — did the player set
 * down a mortal the god had reached for? — unanswerable from the buffer.
 *
 * `source` distinguishes the two shipped affordances from an init seed and a
 * debug lever, so a constructed browser proof is never mistaken for play.
 */
export interface FollowChangeTrace extends TraceBase {
  category: 'follow_change';
  agentId: string;
  action: 'follow' | 'unfollow' | 'mute' | 'unmute';
  source: 'arc_panel' | 'encounter_ui' | 'init' | 'debug';
}

/**
 * Trace: one moment record moved through the queue (THR-1299 slice 2).
 *
 * `queued` fires once per record pushed; `dropped` when the cap evicts one that
 * nobody acknowledged; `opened` / `acknowledged` when a surface pops it and when
 * the player dismisses it. The four events together answer the one question the
 * checkpoint trace cannot — not *what presentation was computed* but *whether
 * anything ever showed it* — which is the exact gap `undertaking-checkpoint-events`
 * was registered LEAKED for.
 */
export interface MomentSurfaceTrace extends TraceBase {
  category: 'moment_surface';
  event: 'queued' | 'opened' | 'acknowledged' | 'dropped';
  projectId: string;
  actorId: string;
  momentClass: UndertakingMomentClass;
  presentation: 'interrupt' | 'badge' | 'none';
}

/**
 * Trace: a mortal's calling was derived or changed (THR-1299 slice 5).
 *
 * Carries both scores, because the hysteresis gate is first-guess calibration
 * the plan explicitly invites retuning — and a change without its margin cannot
 * be retuned from a log (NFP #2). `cause: 'initial'` is the first derivation,
 * which stamps a name without a change; the telemetry gate counts the rest.
 */
export interface CallingChangeTrace extends TraceBase {
  category: 'calling_change';
  agentId: string;
  fromTitleKey: string | null;
  toTitleKey: string;
  cause: 'ambition_change' | 'undertaking_complete' | 'tier_promotion' | 'initial';
  incumbentScore: number;
  challengerScore: number;
}

/**
 * Trace: what the one prioritization board would have chosen (THR-1292 §4).
 *
 * The cross-family comparison this records has **never been traced** — nothing
 * anywhere captured what the losing family's best score was, which is precisely
 * why the board must run in shadow before it decides anything. One of these per
 * agent decision while the mode is `'shadow'` or `'live'`.
 *
 * `agreement` compares the *family* the two paths picked, not the specific
 * candidate: the board is a redesign, so a divergence in which encounter is best
 * is uninteresting next to a divergence in whether an encounter should happen at
 * all. It is telemetry, never a gate — the cutover criteria are distributional
 * (see `BOARD_UNDERTAKING_SHARE_RANGE` and its siblings).
 */
/**
 * Trace: the forecast window's verdict on one agent decision (THR-1582, forecast
 * window S4). One per decision that reached the board. Names every board candidate's
 * engagement forecast `F`, the mortal's proficiency on its primary reach, the
 * difficulty its steps demand, the fit and the zone — so "why did this mortal take
 * that?" and "why did it idle?" are answerable from the trace alone (NFP #2).
 * Read by `window.__DEBUG.getEngagementVerdicts`.
 */
/**
 * Trace: a guild join resolved on the live unified-action path (THR-1640). One per
 * resolved join. Names the band, whether it landed (a success-family band), and
 * whether a `member_of` edge was written — so "why did a chosen join not become a
 * membership?" is answerable from the trace alone (NFP #2). Read by
 * `window.__DEBUG.getGuildJoinFunnel`.
 */
export interface GuildJoinResolvedTrace extends TraceBase {
  category: 'guild_join_resolved';
  agentId: string;
  templateId: string;
  /** The definition the join is about, or null when the meta did not resolve. */
  factionDefId: string | null;
  /** The resolved band, e.g. `success_at_cost`. */
  outcome: string;
  /** True when the band is in `FACTION_LIFECYCLE_SUCCESS_BANDS`. */
  landed: boolean;
  /** True when a `member_of` edge was written this resolution. */
  joined: boolean;
  /** Why no membership, when `joined` is false. */
  reason: 'joined' | 'band_not_landed' | 'already_member' | 'no_faction_node' | 'unresolved_meta';
}

export interface EngagementDecisionTrace extends TraceBase {
  category: 'engagement_decision';
  agentId: string;
  /** Window edges after the personality and setback shifts. */
  windowLow: number;
  windowHigh: number;
  courageLean: number;
  consecutiveFailures: number;
  setbackShift: number;
  candidates: ReadonlyArray<{
    kind: 'encounter' | 'undertaking';
    /** Template id (encounter) or undertaking template id. */
    id: string;
    /** `F` — P(the action ends in the success family); per-checkpoint advance for an undertaking. */
    forecast: number;
    /** Capability on the primary reach (the dice curve). */
    proficiency: number;
    /** Mean demanded proficiency after the scale offset; NaN when unknown. */
    difficulty: number;
    fit: number;
    zone: 'refused' | 'below' | 'in' | 'above' | 'certain';
    exempt?: 'too_easy';
  }>;
  chosenId: string | null;
  /** `in_window` — the winner's forecast was in the window; `best_available` — it was not; `idle` — nothing chosen. */
  reason: 'in_window' | 'best_available' | 'idle';
}

/** THR-2071 — the scorer context terms the live board reads (`boardContextSum`). */
export type BoardContextTerm =
  | 'economic' | 'locationTrait' | 'resonance' | 'globalResonance'
  | 'reputation' | 'faction' | 'chain' | 'intel'
  // THR-2073 — the scorer's late additive pulls, scaled by BOARD_LATE_PULL_WEIGHT.
  | 'attraction' | 'convergence' | 'hunch' | 'relocation' | 'appointment'
  | 'brokenDrift' | 'ruins' | 'anomaly';

export interface DecisionBoardComparisonTrace extends TraceBase {
  category: 'decision_board_comparison';
  agentId: string;
  mode: 'shadow' | 'live';
  /**
   * Under `'shadow'`, what the legacy contests decided this tick. Under `'live'`
   * (THR-1349 slice 3) the only legacy contest left is the encounter scorer's own
   * pick, so this is that pick — `'encounter'` with its template, or `'idle'` — and
   * `agreement` reads as the drift between the encounter scorer and the board.
   * Reported by the census, never gated.
   */
  legacyWinner: { family: DecisionFamily; id: string | null; score: number };
  /** The board’s top `BOARD_TRACE_TOP_N`, descending. */
  boardTop: ReadonlyArray<{
    family: DecisionFamily;
    id: string;
    score: number;
    evt: number;
    desireMultiplier: number;
    temperamentWeight: number;
    advanceProbability?: number;
    /** The ambition-centrality input to `desireMultiplier`; undertakings only. */
    ambitionBoost?: number;
    /**
     * The held-town term inside `temperamentWeight` (THR-1448): `1` on a Location the
     * actor holds, `HELD_REALM_AFFINITY_SHARE` on the Realm's other holdings, else `0`.
     * Undertakings only. Carried so the census can measure the term's spread rather
     * than assert it exists.
     */
    heldTownAffinity?: number;
    /** THR-1582 — the forecast window's multiplier on this entry (already in `score`). */
    forecastFit?: number;
    /** THR-1582 — where the entry's forecast sat against the mortal's window. */
    forecastZone?: 'refused' | 'below' | 'in' | 'above' | 'certain';
    /** THR-1668 — the arrival commitment on the encounter the mortal walked to (already in `score`). */
    arrivalCommitment?: number;
    /** THR-2036 — a restless road's goal, ranked first whatever its score. */
    restlessRoadGoal?: true;
    /** THR-2279 — the undertaking strikes its grievance's culprit (`GRIEVANCE_CULPRIT_AIM_WEIGHT`, already in `temperamentWeight`). */
    aimedAtCulprit?: true;
    /** THR-2279 — same grievance, another victim; score held to `GRIEVANCE_OTHER_QUARREL_SHARE` of the culprit's best. */
    cappedBelowCulprit?: true;
    /** THR-1663 — the lead pull on a survey of a held lead's ruin, already in `desireMultiplier`. */
    leadPull?: number;
    /** THR-1686 — the `leaning` appointment overrun discount on an encounter (already in `score`). */
    appointmentDiscount?: number;
    /** THR-1781 — the pull of the god's live whispers on an encounter (already in `score`). */
    whisperPull?: number;
    /** THR-1926 — the god's held Crossroads lean on this exact road (already in `score`). */
    crossroadsLean?: number;
    /** THR-2067 — the trade's lean on an encounter of the mortal's role reach (already in `score`). */
    roleAffinityPull?: number;
    /** THR-2068 — The First's chosen path's lean on an encounter of its two Reaches (already in `score`). */
    firstPathPull?: number;
    /** THR-2291 — a fresh want's pull on a scene with the person it is aimed at (already in `score`). */
    aimPull?: number;
    /** THR-2071 — the scorer's context lean on an encounter (already in `score`); absent when 1. */
    contextPull?: number;
    /** THR-2071 — the non-zero context terms behind `contextPull`, by name; present even at weight 0. */
    contextTerms?: Partial<Record<BoardContextTerm, number>>;
    /** THR-1969 — Open the Markets' thieves' guild boost on `create × faction` (already in `temperamentWeight`). */
    thievesGuildOffer?: number;
    /** THR-1952 — the Means want's multiplier on paying work (already in `score`). */
    meansMultiplier?: number;
  }>;
  /**
   * THR-1952 — the deciding mortal's Means want (mortal wealth S2): what it was made of
   * and the multiplier it put on paying work. Absent when Means is off or the decider
   * is no mortal.
   */
  meansWant?: {
    wealth: number;
    poverty: number;
    greed: number;
    generosity: number;
    unafforded: boolean;
    want: number;
    multiplier: number;
  };
  /** Whether legacy and the board agree on the winning *family*. */
  agreement: boolean;
  /**
   * The board's verdict **after `BOARD_SCORE_FLOOR` is applied** — `'idle'` when
   * the board is empty *or* its best entry fails the floor. In `'live'` this is
   * what the agent then did.
   *
   * Carried as its own field rather than left to be re-derived from `boardTop[0]`
   * by every reader, because re-deriving it is exactly how the cutover gate went
   * blind: the balance-telemetry copy of this value omitted the floor and so
   * reported `idle 0.0%` on a run that idled 91.8% of the time (THR-1301).
   */
  boardFamily: DecisionFamily;
  encounterCandidates: number;
  undertakingCandidates: number;
}

/**
 * Trace: the board scorer threw and contributed nothing to this decision.
 *
 * Explicitly **not** the empty `catch` the legacy strategic path degrades
 * through. A shadow period that swallowed board throws would report perfect
 * agreement while measuring nothing, and the cutover gate would then be evaluated
 * against a board that never ran (NFP #2, NFP #4).
 */
export interface DecisionBoardErrorTrace extends TraceBase {
  category: 'decision_board_error';
  agentId: string;
  mode: 'shadow' | 'live';
  message: string;
}

/** Trace: strategic action produced a world graph change */
export interface StrategicWorldChangeTrace extends TraceBase {
  category: 'strategic_world_change';
  actorId: string;
  projectId?: string;
  verb: StrategicVerb;
  /**
   * The cell that completed (THR-1392): the verb variant, the object type and the
   * object's id. Set by `undertakingResolver`; absent on the template model's path.
   */
  undertakingVerb?: UndertakingVerbVariant;
  objectTypeId?: UndertakingObjectTypeId;
  objectId?: string;
  /** Whether the cell's semantic reported success (the live proof's `mutation_object` reads it). */
  succeeded?: boolean;
  graphOps: string[];
  catalystSeeded: boolean;
  affectedNodeIds: string[];
  /**
   * Set when the change moved a holding through `src/engine/holdings.ts` (THR-1297).
   *
   * Additive on the existing category rather than a new one, deliberately: a holding
   * change IS a strategic world change, and a separate category would mean a reader
   * following ownership had two feeds to merge. `verb` here is the holdings verb, not
   * the `StrategicVerb` above — a seize and a grant are the same `control` verb to the
   * action layer and entirely different events to anyone asking who owns the place.
   */
  holdingTransfer?: {
    verb: 'grant' | 'transfer' | 'release' | 'raze';
    nodeId: string;
    fromActorId?: string;
    toActorId?: string;
  };
}

/**
 * Trace: a control stance ended, was renewed, or a re-claim was refused by the
 * post-collapse cooldown (THR-1286, THR-1287).
 *
 * `collapsed` fires when neglect degrades a stance to 1 and the record + its
 * `controls` edge are retired; `reclaim_refused` fires when candidate generation
 * declines to re-propose a target the actor let collapse inside the cooldown;
 * `already_held` fires when generation declines a target the actor still actively
 * controls, whose claim could only fail `already_controls`; `renewed` fires when the
 * holder works the hold and the neglect clock resets (THR-1287); `seized` fires when
 * another mortal takes the place and the loser's stance is retired with it.
 *
 * Every member is registered on this interface rather than duck-typed at the emit
 * site: `emitTrace`'s `Omit` collapses the `TraceEntry` union, so an unregistered
 * field is silently dropped instead of failing to compile.
 */
export interface StrategicControlLifecycleTrace extends TraceBase {
  category: 'strategic_control_lifecycle';
  actorId: string;
  targetNodeId: string;
  event:
    | 'collapsed' | 'reclaim_refused' | 'already_held' | 'renewed' | 'seized'
    // THR-1448 — the standing a hold opens with the Realm whose ground the town sits
    // on, and its closing when the stance ends. Agent-facing member names; the player
    // word is *subject* (`position` names the divine court).
    | 'position_opened' | 'position_closed';
  /** The Realm the standing names; on `position_opened` / `position_closed`. */
  realmNodeId?: string;
  /** Whether the standing minted a new `member_of` edge; `false` when already a member. On `position_opened`. */
  membershipMinted?: boolean;
  /** Why no membership landed when the Realm could not be joined; on `position_opened`. */
  membershipRefused?: string;
  /** The cell whose completion renewed the hold; only present on `renewed`. */
  variant?: UndertakingVerbVariant;
  /** Degradation before the renewal; only on `renewed`. */
  degradationBefore?: number;
  /** Degradation after the renewal, floored at 0; only on `renewed`. */
  degradationAfter?: number;
  /** The mortal who took the place; only on `seized`. */
  seizedById?: string;
  /** Ticks remaining on the cooldown; only present on `reclaim_refused`. */
  cooldownRemaining?: number;
  /** Whether the dead `controls` edge was found and removed; on `collapsed` and `seized`. */
  edgeReleased?: boolean;
}

// ═══════════════════════════════════════════════════════════════════
// Encounter Aftermath Traces (THR-111)
// ═══════════════════════════════════════════════════════════════════

/** Trace: headless aftermath reaction pick from CLI/debug bridge tooling. */
export interface CliAutoAftermathTrace extends TraceBase {
  category: 'cli_auto_aftermath';
  encounterId: string;
  actionId: string;
  reactionId: string;
  source: 'cli' | 'debug-bridge';
}

/** Trace: encounter aftermath reaction applied — summary of all effects fired */
export interface EncounterAftermathAppliedTrace extends TraceBase {
  category: 'encounter_aftermath_applied';
  encounterId: string;
  actionId: string;
  actorId: string;
  reactionId: string;
  /** Category string for each effect in the reaction, in order */
  effectKinds: readonly string[];
}

/** Trace: single aftermath reaction effect applied (one per effect.kind in reaction.effects) */
export interface EncounterAftermathEffectTrace extends TraceBase {
  category: 'encounter_aftermath_effect';
  encounterId: string;
  actionId: string;
  reactionId: string;
  /** Index in reaction.effects array */
  effectIndex: number;
  effectKind:
    | 'reputation_score' | 'reputation_tally'
    | 'recent_event' | 'encounter_seed' | 'hidden_mark' | 'intelligence'
    | 'reputation_set' | 'apply_condition' | 'remove_condition' | 'condition_attachment'
    | 'grant_aspect' | 'signature_warhost'
    | 'plant_compulsion'
    // THR-1142. Note this union is a *subset* of the live effect vocabulary and
    // has been since it was written — which is why nearly every case in
    // `encounterAftermath.ts` reaches for a cast to emit its trace. Kinds are
    // added here as their dispatchers learn to emit without one; the cast
    // ratchet (THR-1065) is what keeps that direction of travel.
    | 'agent_relocation'
    // THR-1144.
    | 'membership_change'
    // THR-1146.
    | 'reward_draw'
    // THR-1150 — added so this arm emits its four traces unlaundered. It is also
    // the arm that most needed checking: its "no member" no-op was silent, and the
    // trace that now reports it would otherwise have gone in behind a cast.
    | 'faction_reputation_gain'
    // THR-1664 — the visit's band sets the actor's own lead; emitted unlaundered.
    | 'sharpen_clue'
    | 'spell_grant'
    // THR-1206 — added here rather than cast at the call site, which is the
    // direction of travel this union's own note describes. Its arm emits four
    // traces (no-actor, no-counterparty, refused write, applied) and all four go
    // in unlaundered.
    | 'reputation_with'
    // THR-1944 — a brokered oath; its applied and refused traces go in unlaundered.
    | 'faction_broker_fealty';
  /** Kind-specific payload for inspection */
  effectDetail: Readonly<Record<string, unknown>>;
  success: boolean;
  failReason?: string;
  /** The entity this effect actually landed on (promoted from effectDetail for filter convenience). */
  effectiveTargetId?: string;
  /** Whether the actor fallback was used or a specific target was supplied. */
  effectiveTargetKind?: 'agent' | 'faction' | 'sublocation' | 'location' | 'actor_fallback';
}

/** Trace: encounter seed planted by aftermath reaction */
export interface EncounterSeedPlantedTrace extends TraceBase {
  category: 'encounter_seed_planted';
  seedId: string;
  targetAgentId: string;
  sourceEncounterId: string;
  sourceReactionId: string;
  templateId?: string;
  encounterFamily?: string;
  delayTicks: number;
  eligibleAfterTick: number;
  seedLabel: string;
  priority: number;
  /** THR-31: present for faction-sourced seeds */
  sourceFactionId?: string;
  /** THR-31: human-readable cause, e.g. "betrayal follow-up" */
  reason?: string;
}

/** Trace: encounter seed consumed — fired into an action, used as a narrative beat, or discarded */
export interface EncounterSeedTriggeredTrace extends TraceBase {
  category: 'encounter_seed_triggered';
  seedId: string;
  targetAgentId: string;
  /** Ticks elapsed between seed.plantedTick and current tick */
  ticksBetweenPlantAndTrigger: number;
  /** templateId if fired, 'family:<name>' if family-only, 'none' if discarded */
  resolvedTemplateId: string;
  outcome: 'fired' | 'discarded';
  /** 'target_agent_missing' | 'no_template_or_family' | 'place_never_reached' (THR-1929) */
  discardReason?: string;
  /** THR-2046 — the lane the spawned action carries (a route-event seed's, re-validated). */
  laneEdgeId?: string;
}

/** Trace: hidden mark placed on an agent by aftermath reaction */
/** 2026-12-09 — a threaded mortal's lost scene left a visible mark (`lossMark.ts`). */
export interface LossMarkTrace extends TraceBase {
  category: 'loss_mark';
  actorId: string;
  actionId: string;
  /** 2026-12-10 — `wear` and `story_ending` come from `lossWear.ts`. */
  markKind: 'condition' | 'enemy' | 'wear' | 'story_ending';
  conditionId?: string;
  enemyId?: string;
}

export interface HiddenMarkPlacedTrace extends TraceBase {
  category: 'hidden_mark_placed';
  markId: string;
  actorId: string;
  sourceEncounterId: string;
  sourceTemplateId: string;
  markCategory: string;
  severity: number;
  revealFamilies: readonly string[];
  label: string;
  /** THR-31: present for faction-sourced marks */
  sourceFactionId?: string;
}

/**
 * Trace: THR-571 C1 — a failure-band resolution left (or was guaranteed) a story artifact.
 * Emitted once per resolved failure/critical_failure action by the cool-failure post-pass.
 * `artifactKind` is the concrete persistence kind: an already-present complication/seed/mark,
 * or the fallback hidden mark the post-pass planted. `'none'` only appears on the fail-soft
 * path (artifact placement threw) — the failure still resolved, but left nothing.
 */
export interface OutcomeStoryArtifactTrace extends TraceBase {
  category: 'outcome_story_artifact';
  actionId: string;
  actorId: string;
  outcome: UnifiedActionOutcome;
  /** Whether the artifact was already present or planted as the guaranteed fallback. */
  source: 'existing' | 'fallback';
  artifactKind: 'complication' | 'seed' | 'mark' | 'none';
  /** Reference to the concrete artifact (markId, complication templateId, seed hook id). */
  refId?: string;
}

/** Trace: hidden mark revealed (consumed) by a matching encounter or action */
export interface HiddenMarkRevealedTrace extends TraceBase {
  category: 'hidden_mark_revealed';
  markId: string;
  actorId: string;
  /** templateId of the encounter or action that matched revealFamilies */
  revealedBy: string;
  ticksSincePlacement: number;
}

/** Trace: intelligence record granted to an agent by aftermath reaction */
export interface IntelligenceGrantedTrace extends TraceBase {
  category: 'intelligence_granted';
  recordId: string;
  agentId: string;
  sourceEncounterId: string;
  intelCategory: string;
  label: string;
  reliability: number;
  targetRegion?: string;
  targetEntityId?: string;
}

/** Trace: intelligence record referenced/used (non-destructive) — closes the grant→consume loop (THR-113) */
export interface IntelligenceReferencedTrace extends TraceBase {
  category: 'intelligence_referenced';
  recordId: string;
  agentId: string;
  /** Where the reference happened. */
  referencedBy: 'scoring_boost' | 'prose_enrichment' | 'resolution_match' | 'difficulty_modifier' | 'aftermath_prose';
  /** Optional: templateId of the encounter involved (scoring / resolution / aftermath_prose). */
  templateId?: string;
  /** Optional: intelligence category (prose_enrichment / aftermath_prose). */
  intelCategory?: string;
}

/** Trace: intelligence record reliability decayed this tick (THR-137) */
export interface IntelligenceDecayedTrace extends TraceBase {
  category: 'intelligence_decayed';
  recordId: string;
  agentId: string;
  intelCategory: IntelligenceCategory;
  reliabilityBefore: number;
  reliabilityAfter: number;
  delta: number;
  /** Non-undefined only when the decay crossed a descriptor boundary. */
  crossedThreshold?: ReliabilityBand;
}

/** Trace: authored attachment created from encounter GraphOp, aftermath effect, or support bundle */
export interface AuthoredAttachmentCreatedTrace extends TraceBase {
  category: 'authored_attachment_created';
  sourceEncounterId: string;
  sourceTemplateId: string;
  ownerActorId: string;
  attachmentNodeId: string;
  attachmentName: string;
  /** Node category: possession / condition / agreement / etc. */
  attachmentCategory: string;
  origin: 'aftermath_effect' | 'step_graphop' | 'support_bundle';
}

// ═══════════════════════════════════════════════════════════════════
// Multi-Target Aftermath Traces (THR-114)
// ═══════════════════════════════════════════════════════════════════

/** Trace: aftermath effect target resolved — emitted once per effect, just after resolveAftermathTarget() */
export interface AftermathTargetResolvedTrace extends TraceBase {
  category: 'aftermath_target_resolved';
  encounterId: string;
  actionId: string;
  reactionId: string;
  effectIndex: number;
  effectKind: string;
  effectiveTargetId: string;
  effectiveTargetKind: 'agent' | 'faction' | 'sublocation' | 'location' | 'actor_fallback';
}

/** Trace: a `$target` / `$cast:` / `role:` aftermath sentinel rebound (THR-695, Slice B). */
export interface AftermathSentinelBoundTrace extends TraceBase {
  category: 'aftermath_sentinel_bound';
  actionId: string;
  effectKind: string;
  /** The effect field the sentinel appeared on (e.g. 'targetAgentId', 'withAgentId'). */
  field: string;
  /** '$target' | '$cast:<key>' | 'role:<key>' */
  sentinel: string;
  /** Resolved node id, or null when the sentinel could not be bound (effect will no-op). */
  resolvedNodeId: string | null;
}

/** Trace: a `bond_change` aftermath effect applied a sentiment/trust mutation (THR-695, Slice B). */
export interface BondChangeAppliedTrace extends TraceBase {
  category: 'bond_change_applied';
  actorId: string;
  withAgentId: string;
  sentimentBefore: number;
  sentimentAfter: number;
  created: boolean;
  reciprocal: boolean;
}

/**
 * Trace: an `agent_relocation` aftermath effect sent someone somewhere (THR-1142).
 *
 * `mode: 'travel'` means an intent was written and the agent has NOT moved — they
 * walk there through the ordinary movement system. `expiresAtTick` is absent for
 * an instant move, which has nothing to expire.
 */
export interface AgentRelocationTrace extends TraceBase {
  category: 'aftermath_agent_relocation';
  /** Human-readable destination name, for reading the trace without a graph lookup. */
  destination: string;
  destinationNodeId?: string;
  destinationHex: { col: number; row: number };
  mode: 'travel' | 'instant';
  expiresAtTick?: number;
  templateId?: string;
  // Attribution back to the ending that sent them.
  encounterId?: string;
  actionId?: string;
  reactionId?: string;
  effectIndex?: number;
}

/**
 * Trace: a `membership_change` aftermath effect moved one person in, out, or up a
 * faction (THR-1144).
 *
 * `oldRank`/`newRank` are on the `member_of` edge's canonical 0–1 scale and are
 * both present only for `rank_delta`; `join` reports the rank it started someone
 * at, `leave` the rank they left with.
 */
export interface MembershipChangeTrace extends TraceBase {
  category: 'aftermath_membership_change';
  factionId: string;
  op: 'join' | 'leave' | 'rank_delta';
  oldRank?: number;
  newRank?: number;
  /** Role string on the edge after the write, when one was written. */
  role?: string;
  templateId?: string;
  // Attribution back to the ending that moved them.
  encounterId?: string;
  actionId?: string;
  reactionId?: string;
  effectIndex?: number;
}

/**
 * Trace: a `reward_draw` aftermath effect drew a random prize (THR-1146).
 *
 * `roll` and `poolSize` are both recorded because together they make the draw
 * *re-derivable*: the same seed key and the same pool reproduce the same prize,
 * so a surprising item is diagnosable from the trace alone rather than by
 * replaying the encounter.
 *
 * `isBadOutcome` marks the draw that flipped to the harmful table — a failure
 * band mostly hands out a wound, not a blade, and the trace should say which
 * table it read.
 */
export interface RewardDrawTrace extends TraceBase {
  category: 'aftermath_reward_draw';
  /** The drawn template, and the instance it became on the recipient. */
  drawnTemplateId: string;
  instanceId: string;
  templateName?: string;
  tier?: number;
  attachmentCategory?: string;
  poolSize: number;
  roll: number;
  isBadOutcome: boolean;
  /** Who received it — may differ from the actor when the effect names a target. */
  recipientId: string;
  templateId?: string;
  // Attribution back to the ending that paid out.
  encounterId?: string;
  actionId?: string;
  reactionId?: string;
  effectIndex?: number;
}

/**
 * Trace: a `reward_draw` matched nothing and paid out nothing (THR-1146).
 *
 * This is the THR-844 rot class caught at runtime. `check:encounter` fails an
 * empty recipe at authoring time, so a live one means either the world has not
 * seeded the catalog this recipe wants, or the recipe reached a world where its
 * category genuinely has no candidates. Fail-soft by contract (NFP #4): the
 * encounter proceeds, and this trace is the only evidence — which is why it
 * carries the whole recipe rather than a summary.
 */
export interface RewardDrawEmptyTrace extends TraceBase {
  category: 'aftermath_reward_draw_empty';
  /** The categories and tags that matched nothing — enough to fix the content from. */
  categoryWeights: Readonly<Record<string, number>>;
  tagFilters?: readonly string[];
  isBadOutcome: boolean;
  recipientId: string;
  templateId?: string;
  encounterId?: string;
  actionId?: string;
  reactionId?: string;
  effectIndex?: number;
}

/**
 * A `ContentQuery` as a trace carries it (THR-1487).
 *
 * Structurally identical to `ContentQuery` in `src/types/contentQuery.ts`, and widened
 * in exactly two places — `kind` to `string` and the tier bounds to `number` — so that
 * this file does not have to import the content-object registry. `trace.ts` is imported
 * by most of the engine; pulling a data module in behind it would drag the registry into
 * every one of those import graphs to buy nothing.
 *
 * **Declared rather than `Record<string, unknown>`** because a cast at an `emitTrace`
 * boundary is what THR-1065's ratchet exists to prevent: it tells the compiler not to
 * check the payload, and two payloads had silently diverged from their interfaces behind
 * exactly that. A `ContentQuery` is assignable to this, so the emit sites carry no cast.
 */
export interface TracedContentQuery {
  readonly kind: string | readonly string[];
  readonly classes?: readonly string[];
  readonly tags?: readonly string[];
  readonly anyTags?: readonly string[];
  readonly tier?: number | { readonly min?: number; readonly max?: number };
  readonly exclude?: readonly string[];
  /** The bearer-trait term (THR-1520), judged at the site rather than by the resolver. */
  readonly requiresBearerTrait?: { readonly traitId: string; readonly minLevel?: number };
}

/**
 * Trace: a content query resolved to something (THR-1487).
 *
 * The generalisation of {@link RewardDrawTrace} to every site that names content by kind
 * and tags rather than by literal id. The reward traces keep their own names — they
 * carry the prize and the instance it became, which is more than a query resolution
 * knows — so this is a companion, not a replacement.
 *
 * `query` is carried whole rather than summarised, for the same reason
 * {@link RewardDrawEmptyTrace} carries its recipe: the trace has to be enough to fix the
 * content from, without the reader having to find the template first.
 */
export interface ContentQueryResolvedTrace extends TraceBase {
  category: 'content.query_resolved';
  /** Which system asked. A `ContentQuerySite` (`src/types/contentQuery.ts`). */
  site: string;
  query: TracedContentQuery;
  candidateCount: number;
  /** The set exceeded `CONTENT_QUERY_MAX_CANDIDATES`; a draw saw only the sorted head. */
  truncated: boolean;
  /** Present when the site drew rather than merely resolved. */
  pickedId?: string;
  actorId?: string;
  /** The encounter or undertaking that carried the query. */
  templateId?: string;
  /**
   * Where a location-gated site judged the query (THR-1511): the Location whose
   * subtype the `locationSubtypes` filter read, and whether it was the seed's
   * `resolutionLocationId` anchor or the target's own feet. Absent on sites with
   * no location gate.
   */
  judgedAtLocationId?: string;
  judgedAt?: 'resolution_anchor' | 'target_location';
  /** Candidates the query's `exclude` list removed — the bearer already held them (THR-1520). */
  excludedCount?: number;
}

/**
 * Trace: a content query matched nothing, and the site fail-softed (THR-1487).
 *
 * The THR-844 rot class, caught at runtime and named. The authoring gate
 * (`validateContentQueries`) fails an empty query before it ships, so a live one means
 * the world differs from the library it was authored against — which is exactly the case
 * a gate cannot see and a trace can.
 */
export interface ContentQueryEmptyTrace extends TraceBase {
  category: 'content.query_empty';
  site: string;
  query: TracedContentQuery;
  actorId?: string;
  templateId?: string;
  /** As on {@link ContentQueryResolvedTrace} (THR-1511): the last place the gate was judged at. */
  judgedAtLocationId?: string;
  judgedAt?: 'resolution_anchor' | 'target_location';
  /**
   * Candidates `exclude` removed (THR-1520). An empty query whose count is non-zero is a
   * bearer who already holds everything the recipe could deal — a different fix from a
   * filter that names nothing.
   */
  excludedCount?: number;
}

/**
 * Trace: a travel intent ended (THR-1142) — the agent reached the destination, or
 * gave up when the TTL lapsed.
 *
 * `relocation_expired` is not an error: an intent is a lean on the movement
 * scoring, so a mortal with a better reason to stay legitimately never arrives.
 */
export interface RelocationResolvedTrace extends TraceBase {
  category: 'relocation_arrived' | 'relocation_expired';
  agentName?: string;
  destination: string;
  destinationHex: { col: number; row: number };
  /** Ticks between the intent being written and this resolution. */
  ticksTaken: number;
  templateId?: string;
}

// ─── Appointments (THR-1479) ───────────────────────────────────────────────

/** Trace: an encounter ending — or a completed undertaking (THR-1519) — planted a placed, timed seed, or refused to. */
export interface AppointmentPlantedTrace extends TraceBase {
  category: 'appointment_planted';
  seedId: string;
  locationId: string;
  dueTick: number;
  windowTicks: number;
  counterpartyId?: string;
  /** The encounter template the seed fires, or the undertaking template that planted it. */
  templateId?: string;
  /**
   * Which planter called (THR-1519): an encounter ending's `encounter_seed` effect, or
   * a completed undertaking's `appointmentPayoff`. Absent on pre-THR-1519 traces.
   */
  source?: 'encounter' | 'undertaking';
  /**
   * Present when the plant fell back to a placeless seed — or, for a lead visit
   * (THR-1664), why no visit was arranged: the surveyor held no lead on the ruin, the
   * lead was not `narrowed`, or a visit to it was already pending.
   */
  refused?: 'over_max' | 'place_unresolved' | 'lead_visit_no_lead' | 'lead_visit_not_narrowed' | 'lead_visit_visit_pending';
  /**
   * THR-1560 — the payoff said the meeting must have a place (`requirePlace`), so the
   * refusal pushed no seed at all rather than a placeless one.
   */
  seedWithheld?: boolean;
}

/** Regime of a mortal's nearest-due appointment (THR-1479). */
export type AppointmentRegime = 'far' | 'leaning' | 'departing' | 'waiting' | 'lost';

/** Trace: the mortal's appointment regime changed. Fires on change only, never per tick. */
export interface AppointmentRegimeTrace extends TraceBase {
  category: 'appointment_regime';
  seedId: string;
  regime: AppointmentRegime;
  slack: number;
  travelTicks: number;
  leaveMargin: number;
  /** True when this tick queued the journey to the place. */
  journeyQueued?: boolean;
  /**
   * THR-1686 — set when the waiting hold kept the mortal at the place: where it would
   * have gone (`heldFrom`, a location id) and which mover was refused (`heldBy`). Fires
   * on every hold, not on change, so a mortal that stayed behind can be explained.
   */
  heldFrom?: string;
  heldBy?: 'idle_drift' | 'forced_travel' | 'company';
}

/** Trace: present in the window; the kept sequel fired at the place. */
export interface AppointmentKeptTrace extends TraceBase {
  category: 'appointment_kept';
  seedId: string;
  locationId: string;
  dueTick: number;
  arrivedTick: number;
  resolvedTemplateId: string;
}

/** Trace: the window closed; the seed converted to its missed branch. */
export interface AppointmentMissedTrace extends TraceBase {
  category: 'appointment_missed';
  seedId: string;
  locationId: string;
  dueTick: number;
  reason: 'absent' | 'unreachable' | 'chose_to_miss' | 'place_lost';
  missedTemplateId?: string;
  missedQuery?: string;
  /**
   * THR-1560 — a `place_lost` seed whose appointment carried `requirePlace` was
   * dropped (its favour released first) instead of firing its kept branch placeless.
   */
  dropped?: boolean;
}

/** Trace: a family-only encounter seed resolved to a concrete template (THR-697, Slice D). */
export interface SeedFamilyMatchedTrace extends TraceBase {
  category: 'encounter_seed_family_matched';
  seedId: string;
  family: string;
  /** Number of eligible templates in the draw pool (after affinity + location filters). */
  candidateCount: number;
  resolvedTemplateId: string;
}

/**
 * Trace: a ripe templateId sequel holds because the mortal stands somewhere its
 * template does not accept (THR-1929). Emitted once per seed, on its first held tick.
 */
export interface SeedWaitingForPlaceTrace extends TraceBase {
  category: 'encounter_seed_waiting';
  seedId: string;
  templateId: string;
  /** The Location-tier subtype the mortal stood at when judged. */
  judgedSubtype?: string;
  /** The Place's sublocation type, when the mortal stands inside one. */
  judgedSublocationTypeId?: string;
  /** Last tick the seed may still fire before it withers. */
  waitsUntilTick: number;
}

/** Trace: inherited scene context attached to a seeded encounter at spawn (THR-697, Slice D). */
export interface SeedContextInheritedTrace extends TraceBase {
  category: 'seed_context_inherited';
  seedId: string;
  /** Inherited target that survived graph re-validation, or null (fell back to self-target). */
  inheritedTargetId: string | null;
  /** Bindings that survived graph re-validation. */
  bindingCount: number;
  /** Bindings dropped because their node was gone at spawn. */
  droppedBindingCount: number;
}

/** Trace: faction node reputation changed by aftermath effect */
export interface FactionReputationChangedTrace extends TraceBase {
  category: 'faction_reputation_changed';
  factionId: string;
  previous: number;
  result: number;
  delta: number;
  /** Which effect kind caused the change */
  kind: 'reputation_score' | 'reputation_tally' | 'reputation_set';
  encounterId: string;
  reactionId: string;
}

/**
 * Trace: a `reputation_with` edge moved (THR-1206).
 *
 * Emitted on every edge-leg write, including the mint. `cause` carries the effect id,
 * the migration tag, or `'decay'` — a standing that changed with no story behind it is
 * the failure mode this field exists to make impossible to miss (NFP #2).
 *
 * The membership and bond legs keep their own traces (`faction_reputation_changed`,
 * the trust helpers), because they are separate stores with separate consumers; this
 * one covers only the edge the unification added.
 */
export interface ReputationWithChangedTrace extends TraceBase {
  category: 'reputation_with_changed';
  /** a — whose standing moved. */
  sourceId: string;
  /** b — with whom, or where. A sublocation target is already resolved to its place. */
  targetId: string;
  delta: number;
  newScore: number;
  cause: string;
}

/**
 * Trace: a `reputation_with` edge decayed back to neutral and was deleted (THR-1206).
 *
 * The deletion is the fade-out, and it is what keeps the family sparse — so the prune
 * is traced rather than silent, or a standing would vanish from the profile with
 * nothing in the causal trail saying when or why.
 */
export interface ReputationWithPrunedTrace extends TraceBase {
  category: 'reputation_with_pruned';
  sourceId: string;
  targetId: string;
  finalScore: number;
}

/** Trace: reputation_set effect applied (absolute assignment) */
export interface ReputationSetAppliedTrace extends TraceBase {
  category: 'reputation_set_applied';
  targetId: string;
  targetKind: 'agent' | 'faction';
  value: number;
  previous: number;
  encounterId: string;
  reactionId: string;
}

/**
 * Trace: a lost encounter's reputation settled to its final band (THR-2257).
 *
 * The step deltas keep their own movement on the sheet as each step lands; this
 * records the one correction the ending applied, so the causal trail shows why
 * the score fell back after an earlier step had raised it (NFP #2).
 */
export interface ReputationLostEncounterSettledTrace extends TraceBase {
  category: 'reputation_lost_encounter_settled';
  actionId: string;
  templateId: string;
  outcome: string;
  /** The earlier steps' folded net, before the ending step. */
  priorNet: number;
  /** The ending step's own measured movement. */
  stepNet: number;
  /** The correction applied to `reputationScore` (≤ 0), after the [0, 1] clamp. */
  correction: number;
  /** The net the ending's reputation row reports. */
  settledNet: number;
}

/** Trace: apply_condition effect succeeded — has_trait edge added to graph */
export interface ConditionAppliedTrace extends TraceBase {
  category: 'condition_applied';
  targetId: string;
  targetKind: 'agent' | 'faction' | 'sublocation' | 'location';
  conditionTraitId: string;
  durationTicks: number;
  intensity: number;
  encounterId: string;
  reactionId: string;
}

/** Trace: remove_condition effect ran (removedCount may be 0 if no matching edges found) */
export interface ConditionRemovedTrace extends TraceBase {
  category: 'condition_removed';
  targetId: string;
  targetKind: 'agent' | 'faction' | 'sublocation' | 'location';
  conditionTraitId: string;
  removedCount: number;
  encounterId: string;
  reactionId: string;
}

/**
 * Trace: a condition landed on a **place** (THR-1143).
 *
 * Emitted *in addition to* `condition_applied`, not instead of it — the generic
 * trace keeps carrying every condition write so existing readers are untouched,
 * and this one exists so "what is happening to the world's places" is one
 * category filter rather than a predicate over a mixed stream. `carrierKind`
 * distinguishes a hex from a settlement, which the node id alone does not.
 */
export interface LocationConditionAppliedTrace extends TraceBase {
  category: 'location_condition_applied';
  locationId: string;
  locationName: string;
  /** `hex` when the node carries terrain, else the location subtype, else 'location'. */
  carrierKind: string;
  conditionTemplateId: string;
  /** Live decay counter written to the edge. 0 = indefinite (no `ticksRemaining` written). */
  ticksRemaining: number;
  encounterId: string;
  reactionId: string;
}

/**
 * Trace: a committed nudge card charged a non-essence cost (THR-885).
 *
 * One per channel per commit, not one per card — the channels are summed across
 * the hand before they are charged, so a per-card trace would report deltas that
 * were never individually applied.
 */
export interface NudgeCostChargedTrace extends TraceBase {
  category: 'nudge_cost_charged';
  encounterId: string;
  channel: 'detection' | 'doom';
  /** Delta actually applied after clamping — not necessarily the one requested. */
  appliedDelta: number;
  /** Detection channel only. */
  regionId?: string;
  fromPressure?: number;
  toPressure?: number;
  /** Doom channel only. */
  tickModifier?: number;
}

/**
 * Trace: a nudge card's grant or cost failed to apply (THR-885).
 *
 * Fail-soft evidence. A host API that throws must not take the step's outcome or
 * the rest of the hand with it, so the throw is caught and recorded here instead.
 */
export interface NudgeDispatchFailedTrace extends TraceBase {
  category: 'nudge_dispatch_failed';
  encounterId: string;
  channel: 'grants' | 'detection' | 'doom';
  failReason: string;
}

/**
 * Trace: a sphere crossed an attunement mark (THR-1180).
 *
 * One per crossing per sphere, ever — the crossing window is half-open
 * (`before < threshold <= after`), so the mark is reported by the phase that
 * reaches it and by no later phase. That is what makes this readable as a
 * progression log rather than a per-tick level reading.
 *
 * `unlockedCardIds` names what the mark puts within reach *in the library*, not
 * what this god gained: the identity floor still gates access, so a god without
 * the sphere crosses the mark and holds nothing new. Carrying the list anyway
 * is deliberate — an empty array here would read as a broken counter when the
 * real answer is a locked sphere.
 *
 * Named `nudge_attunement_unlock` rather than the plan's dotted
 * `nudge.attunement_unlock`: every category in this union is snake_case, and one
 * dotted stray would be invisible to the category filters (NFP #2).
 */
export interface NudgeAttunementUnlockTrace extends TraceBase {
  category: 'nudge_attunement_unlock';
  sphere: SphereName;
  /** The mark crossed — a row of `SPHERE_ATTUNEMENT_THRESHOLDS`. */
  threshold: number;
  /** Library members gated on exactly this (sphere, threshold). May be empty. */
  unlockedCardIds: string[];
  /** Lifetime essence earned in `sphere` after the crossing. */
  earnedTotal: number;
}

/**
 * Trace: one sphere's essence-movement window closed (THR-1713).
 *
 * Emitted once per sphere per window roll — never per phase, which would be a
 * trace storm on the hottest seam in the tick. Carries the closed window's net
 * movement by cause, so "why did Matter drift 50 → 42?" is one trace away.
 */
export interface EssenceMovementRollTrace extends TraceBase {
  category: 'essence_movement_roll';
  sphere: SphereName;
  /** The closed window's start tick. */
  fromTick: number;
  byCause: Partial<Record<EssenceMovementCause, number>>;
}

/**
 * Trace: The Compulsion planted a decision urge on one mortal (THR-886).
 *
 * Carries the bias map rather than a summary number, because "why did this agent
 * pick a duel?" is answerable only if the weight that tilted them is legible
 * (NFP #2). Keyed per mortal — `agentId` is the dreamer, not a bystander.
 */
export interface CompulsionPlantedTrace extends TraceBase {
  category: 'compulsion_planted';
  compulsionId: string;
  /** Authored weights before scaling — the thing an author can compare to their template. */
  encounterBias: Readonly<Record<string, number>>;
  expiresTick: number;
  sourceEncounterId: string;
  sourceReactionId: string;
}

/**
 * Trace: a planted compulsion lapsed or was evicted at the cap (THR-886).
 *
 * `failReason: 'cap_evicted'` distinguishes the two, mirroring how `omen_decayed`
 * reports the same distinction — an urge that expired did its job, one that was
 * evicted never got the chance.
 */
export interface CompulsionDecayedTrace extends TraceBase {
  category: 'compulsion_decayed';
  compulsionId: string;
  livedTicks: number;
  failReason?: 'cap_evicted';
}

/**
 * Trace: an agent's ambition advanced, resolved, was assigned — or could not be
 * evaluated at all (THR-1285).
 *
 * `ambition_progress` has been in `TRACE_CATEGORIES` since TB-062 with **no declared
 * payload**, so it was absent from the `TraceEntry` union and all three of
 * `ambitionTick`'s emit sites were type errors against `TraceEntryInput`, sitting in
 * the THR-489 baseline. Declaring the payload here is the same fix THR-1175 applied to
 * `secret_discovered` / `favor_created` a few interfaces up, and for the same reason:
 * it removes those three rather than adding a fourth for this ticket's tripwire, and
 * the next author to emit one gets checked instead of baselined.
 *
 * Fields are optional beyond `category` because the sites carry different subsets — a
 * milestone emits `result` + `milestones`, an assignment emits `templateId`, and the
 * unevaluable-ambition tripwire emits `ambitionNodeId` + `reason` with no template to
 * name. Narrowing further would mean widening the emit sites to satisfy the type,
 * which is how a payload interface ends up asserted past with `as` instead of used.
 */
/**
 * Trace: faction-scale world movement — army spawn/movement/attrition, battle and siege
 * resolution, faction ambitions, and the lair lifecycle (escalation, clearing,
 * reinfestation).
 *
 * `faction_ambition` has been in `TRACE_CATEGORIES` since TB-062 with **no declared
 * payload**, so it was absent from the `TraceEntry` union and all 35 of its emit sites
 * were type errors against `TraceEntryInput` — every one of them written as
 * `as Parameters<typeof emitTrace>[0]` to get past it, and every one sitting in the
 * THR-489 baseline. Declaring the payload here is the same fix THR-1175 applied to
 * `secret_discovered` / `favor_created` and THR-1174 to `ambition_progress`, for the
 * same reason: it removes those errors rather than adding two more for THR-1319's
 * clearing traces, and the next author to emit one gets checked instead of baselined.
 *
 * Fields are optional beyond `category` because the sites carry genuinely different
 * subsets — an army row names `armyId`, a battle row `battleId`, a lair row
 * `locationId` — and several carry nothing but the summary. Narrowing further would
 * mean widening 35 emit sites to satisfy the type, which is how a payload interface
 * ends up asserted past with `as` instead of used.
 */
export interface FactionAmbitionTrace extends TraceBase {
  category: 'faction_ambition';
  /** Faction the row is about, where one owns it. */
  factionId?: string;
  /** Army the row is about — spawn, movement, attrition, disband. */
  armyId?: string;
  /** Battle or siege the row is about. */
  battleId?: string;
  /** Location the row is about — the lair lifecycle rows use this. */
  locationId?: string;
  /** What happened, when the site distinguishes several outcomes. */
  result?: string;
}

export interface AmbitionProgressTrace extends TraceBase {
  category: 'ambition_progress';
  actorId?: string;
  /** The ambition template, when the row is about one. Absent on the tripwire. */
  templateId?: string;
  /** Graph node id of the ambition — the tripwire's subject. */
  ambitionNodeId?: string;
  /** What happened: milestone reached, ambition resolved, ambition assigned. */
  result?: string;
  /** Completed milestone ids at the time of the row. */
  milestones?: string[];
  /** Discriminates the tripwire row (`'skipped'`) from the progress rows. */
  event?: string;
  /** Why the ambition could not be evaluated — see `AmbitionSkipReason`. */
  reason?: string;
  /**
   * THR-1630: on a re-evaluation assignment, how many of the actor's bonds matched the
   * template's `bondModifiers` (through `bondBasisMatches`), and their written bases.
   */
  bondsMatched?: number;
  bondBases?: string[];
}

/**
 * Trace: a social-leverage edge was written, or was not (THR-1175).
 *
 * `secret_discovered` and `favor_created` have been in `TRACE_CATEGORIES` since
 * THR-30 with **no declared payload**, so they were absent from the `TraceEntry`
 * union and every one of their five emit sites was a type error against
 * `TraceEntryInput`. Six errors sat in the THR-489 baseline for it. Declaring the
 * payloads is the actual fix: it removes those six rather than adding a seventh
 * and eighth for this ticket's new refusal traces, and it means the next author
 * to emit one gets checked instead of baselined.
 *
 * Fields are optional beyond `category` because the five sites legitimately carry
 * different subsets — the orchestrator and `secretsFromResolution` emit success
 * only, the aftermath applier emits success *and* three failure shapes, and the
 * graph layer emits refusals that have no encounter around them at all. A
 * narrower type would have to be satisfied by widening the emit sites, which is
 * how a payload interface ends up asserted past with `as` instead of used.
 */
export interface SocialLeverageEdgeTrace extends TraceBase {
  category: 'secret_discovered' | 'favor_created';
  /** Encounter-scoped provenance, when the write came from an aftermath effect. */
  encounterId?: string;
  actionId?: string;
  reactionId?: string;
  effectIndex?: number;
  effectKind?: string;
  encounterContext?: string;
  /** Legacy sibling of `category`, still emitted by the orchestrator. */
  event?: string;
  success?: boolean;
  failReason?: string;
  /** `owes_favor` endpoints. */
  debtorId?: string;
  creditorId?: string;
  context?: string;
  /** `knows_secret_of` endpoints. */
  discovererId?: string;
  subjectId?: string;
  secretType?: string;
  source?: string;
  targetId?: string;
  magnitude?: number;
  /**
   * Endpoint-refusal detail (THR-1175). `refusedRole` says which end was wrong
   * and `foundNodeType`/`foundActorType` say what it actually was, because
   * "refused" on its own does not tell a content author what to change.
   */
  edgeType?: 'owes_favor' | 'knows_secret_of';
  refusedRole?: 'debtor' | 'creditor' | 'discoverer' | 'subject';
  refusedNodeId?: string;
  foundNodeType?: string;
  foundActorType?: string;
  debtorNodeType?: string;
  debtorActorType?: string;
  /** Whether the content named its debtor, or fell back to the action target. */
  debtorDeclared?: boolean;
}

/** Trace: aftermath effect target could not be resolved or effect kind does not support the target kind */
export interface AftermathTargetInvalidTrace extends TraceBase {
  category: 'aftermath_target_invalid';
  encounterId: string;
  reactionId: string;
  effectIndex: number;
  effectKind: string;
  attemptedTargetKind?: 'agent' | 'faction' | 'sublocation' | 'location';
  attemptedTargetId?: string;
  reason: 'target_node_missing' | 'target_kind_not_supported' | 'condition_template_missing' | 'no_actor_id' | 'participant_unresolved' | 'multiple_targets_specified'
    // THR-1206 — a `reputation_with` that named nobody to have standing with. The
    // target resolver falls back to the actor when no counterparty field is set, and
    // standing with yourself is not a thing, so the arm refuses loudly rather than
    // minting a self-edge no consumer can read.
    | 'no_counterparty'
    // THR-1953 — a world `economy_shift` whose target exists but nothing moved: a clamp at
    // 0 or 100, a lane already full, no lane at the town, a switched-off or excluded purse.
    | 'no_move'
    // THR-2046 — a `lane_threat` clear asked of a blockaded lane (only the blockade verb
    // lifts a blockade), and a `lane_toll` with no faction and no mortal to hold it.
    | 'blockaded'
    | 'no_holder'
    // THR-2077 — a `guild_hold_place` named no settlement or no known building.
    | 'not_a_settlement'
    | 'unknown_building';
}

// ═══════════════════════════════════════════════════════════════════
// Complication Outcome Traces (THR-20)
// ═══════════════════════════════════════════════════════════════════

/** Trace: complication selector ran for a failure-tier step outcome */
export interface ComplicationSelectionTrace extends TraceBase {
  category: 'complication_selection';
  actionId: string;
  actorId: string;
  stepIndex: number;
  outcome: StepOutcome;
  severity: ComplicationSeverity;
  /** All candidates that passed requirement filtering, with their scores */
  candidates: ReadonlyArray<{ templateId: string; score: number }>;
  /** The templateId that was selected (or 'none' if pool was empty) */
  selected: string;
  /** Human-readable rationale string for the selection (e.g., 'omen_synergy,reach_affinity') */
  reason: string;
}

/** Trace: encounter foreshadowing variant resolution + cache status (THR-389). */
export interface ForeshadowingTrace extends TraceBase {
  category: 'foreshadowing';
  agentId: string;
  encounterId: string;
  variantsConsidered: string[];
  variantPicked: string | null;
  signals: ForeshadowingSignals;
  interventionAttributionId: string | null;
  cacheHit: boolean;
}

/** Discriminated union of all trace types */
/**
 * Trace: an emergent personality trait crystallized (grant) or dissolved (release)
 * at the hysteresis thresholds (THR-527). `details` carries the axis id, pole word,
 * grant/release kind, live position, and the underlying ±1 profile value.
 */
export interface PersonalityTraitEmergedTrace extends TraceBase {
  category: 'personality_trait_emerged';
  actorId?: string;
  details?: Record<string, unknown>;
}

/**
 * Trace: an event in the **Core** personality foundation layer (THR-542). One
 * category covers all three Core mechanics, discriminated by `details.kind`:
 *
 *  - `seeded`    — a fresh Core baseline was drawn for an agent at birth.
 *  - `emerge` / `fade` — a continuum crossed (or fell back inside) an emergence
 *                  threshold (hysteresis), `details.continuumId` + `side` + `position`.
 *  - `bend`      — under low Quintessence, the Core nudged a coupled reach axis;
 *                  `details.reach` + `continuumId` + `nudge` + `quintessenceNorm`.
 *  - `unknown_continuum` — fail-soft: a stored Core value referenced no known
 *                  continuum and was skipped.
 *
 * The Core is character (who the agent is), kept distinct from the Quintessence
 * scalar (how bendable they are) — see `coreRegistry.ts` canon-safe framing.
 */
export interface CorePersonalityTrace extends TraceBase {
  category: 'core_personality';
  actorId?: string;
  details?: Record<string, unknown>;
}

/**
 * Trace: the origin-vignette birth-seeding pass drew pre-history vignettes and laid
 * their signed axis contributions onto agents' personality **baselines** (THR-561).
 *
 * Emitted as ONE aggregate entry per tick (never one-per-agent) — the bulk tick-1
 * seeding touches every mortal at once and a per-agent burst would wrap the 2000-entry
 * trace ring buffer (the buffer-overflow flakiness class — see `Docs/impediments.md`).
 * Per-agent provenance stays inspectable on `node.properties.originVignettes`.
 *
 * `details.kind` discriminates:
 *  - `seeded`        — `count` agents seeded this tick, `vignettesApplied` total draws.
 *  - `unknown_axis`  — fail-soft: `count` vignette contributions referenced an axis id
 *                      absent from the registry and were skipped.
 */
export interface PersonalityOriginSeededTrace extends TraceBase {
  category: 'personality_origin_seeded';
  actorId?: string;
  details?: Record<string, unknown>;
}

/**
 * Trace: a permanent formative mark moved an agent's moral **baseline** on one axis
 * (THR-529). Unlike `drift_threshold_crossed` (a held temporary drift band), this records
 * a permanent shift to the standing `AxiologicalProfile` value. Fields capture the reach,
 * the legacy ValuePair key mutated, the (clamped) signed magnitude, and the before/after
 * baseline on the ±1 axis scale.
 */
export interface AxiologicalMarkAppliedTrace extends TraceBase {
  category: 'axiological_mark_applied';
  agentId?: string;
  /** Reach whose axis was marked (e.g. 'iron'). */
  reach: string;
  /** Legacy `AxiologicalProfile` ValuePair storage key mutated (e.g. 'mercy_ruthlessness'). */
  valuePair: string;
  /** Signed magnitude actually applied after clamping to ±FORMATIVE_MARK_MAX_MAGNITUDE. */
  signedMagnitude: number;
  /** Baseline before the mark, on the ±1 axis scale. */
  previousBaseline: number;
  /** Baseline after the mark, clamped to [−1, +1]. */
  newBaseline: number;
  encounterId?: string;
  reactionId?: string;
}

/**
 * Context-fragment bindings for one encounter instantiation (THR-573).
 *
 * Emitted **once per encounter instantiation** that resolves ≥1 fragment slot — never
 * per step render and never per agent-tick, which would flood the ring buffer.
 * `surfaceKey` ties the prose identity back to the selection identity, so a trace reader
 * can confirm the scene the player read matches the surface the scorer picked.
 */
export interface SurfaceFragmentsBoundTrace extends TraceBase {
  category: 'surface_fragments_bound';
  templateId: string;
  surfaceKey: string;
  bindings: ReadonlyArray<{
    slot: string;
    axis: string;
    value: string;
    usedDefault: boolean;
  }>;
}

export type TraceEntry =
  | SocialLeverageEdgeTrace
  | SurfaceFragmentsBoundTrace
  | PersonalityTraitEmergedTrace
  | PersonalityOriginSeededTrace
  | CorePersonalityTrace
  | AxiologicalMarkAppliedTrace
  | ActionSelectionTrace
  | NarrativeGenerationTrace
  | ContextHarvestTrace
  | DilemmaResolutionTrace
  | TickSummaryTrace
  | EncounterResolutionTrace
  | FamiliarityChangeTrace
  | InterventionEffectTrace
  | InfluenceAppliedTrace
  | InfluenceNoLeanTrace
  | ActionExecutionTrace
  | ModifierResolutionTrace
  | ProsperityTickTrace
  | EconShockSeededTrace
  | UndertakingReaderTrace
  | WealthDeltaTrace
  | PurseDayTrace
  | OathSwornTrace
  | OathWagesTrace
  | OathRaiseFundedTrace
  | OathRefusedTrace
  | OathBrokenTrace
  | RebellionTrace
  | PurseBandChangeTrace
  | PurseArmyRaisedTrace
  | MeansBirthTrace
  | MeansShiftTrace
  | FoundingPatronTrace
  | WorldEconomyShiftTrace
  | EncounterPlaceHeldTrace
  | EncounterPlaceGuildHeldTrace
  | CommissionTrace
  | BountyTrace
  | WarAimPickedTrace
  | WarAimDefendTrace
  | WarAimHoldTrace
  | WarAimReaimTrace
  | WarAimValueFallbackTrace
  | FactionEmbargoTrace
  | FoundTownTrace
  | FoundTownRefusedTrace
  | RaiseBuildingTrace
  | OpenLaneTrace
  | FoundGuildTrace
  | TradePayTrace
  | FactionAmbitionMetTrace
  | TradeRouteVolumeChangeTrace
  | TradeRouteDissolvedTrace
  | TradeRouteUpkeepTrace
  | SettlementTierChangeTrace
  | FoundedPlaceCultureTrace
  | JourneyChoiceAppliedTrace
  | JourneyVisionSceneTrace
  | JourneyStartFloorTrace
  | JourneyOrdealRollTrace
  | ApotheosisHandBuiltTrace
  | ApotheosisPremonitionTrace
  | ApotheosisFirstOfferTrace
  | ApotheosisFirstPassedTrace
  | JourneyReturnWaitsTrace
  | LocationTraitTrace
  | BattleRecordedTrace
  | FightRecordedTrace
  | ArtifactTraitTrace
  | TargetActionFilterTrace
  | HexStateTickTrace
  | UnrestTickTrace
  | MagicalSaturationTickTrace
  | EconomicChronicleTrace
  | EncounterAwarenessTrace
  | FactionAwarenessTrace
  | CacheUpdateTrace
  | EdgeSchemaRefusedTrace
  | AreaCoverageTrace
  | RealmFoundedTrace
  | WorldgenScenarioAppliedTrace
  | RealmProjectionTrace
  | RealmTerritoryChangeTrace
  // The ref router — where the player navigation went (THR-1490)
  | UiRefOpenedTrace
  | UiRefUnroutableTrace
  // The view-model seam — a selector fell back (THR-1822)
  | ViewFallbackTrace
  | StageTrace
  | UiMapCameraJumpTrace
  | UiMapLensChangedTrace
  | UiCardArmTrace
  // Effect vocabulary activation (THR-1239)
  | EffectEventRaisedTrace
  | EffectChargeSpentTrace
  | EffectOverlayTrace
  | RuleOverrideConsumedTrace
  | EffectSuppressedTrace
  | EffectRevealedTrace
  | BindingDecisionTrace
  | BindingSeveredTrace
  | BinderMintTrace
  | FilterPipelineTrace
  | StoryBreathStartTrace
  | StoryWaitsItsTurnTrace
  | TellingsCappedTrace
  | RestlessRoadTrace
  | FirstPathRecalledTrace
  | FirstPathRoadTrace
  | WantAimSetOutTrace
  | RoutineSuppressedTrace
  | ScoringTrace
  | MovementTrace
  | IdleDecisionTrace
  | RoadHexTransitionTrace
  | AgentRerouteTrace
  | ReturnResolutionTrace
  | RippleConsequenceTrace
  | DoomCardTrace
  | MandateCheckpointTrace
  | MandateMilestoneProseTrace
  | MandateBaselineSettledTrace
  | MandateLedgerCreditTrace
  | MandateDeedCreditTrace
  | MandateRaceTurnedTrace
  | MandateWinPathMovedTrace
  | GodMoveAskTrace
  | ControlEffectTickTrace
  | ControlEffectLapseTrace
  | ControlEffectEstablishedTrace
  | LayerRevealedTrace
  | HiddenSiteRevealedTrace
  | DebugTickBatchTrace
  | TickReplayedTrace
  | RevelationTrace
  | InteractionDepthTrace
  | ReputationTraitTrace
  | GraphOpExecutionTrace
  | RarityGraduationTrace
  | RarityImportanceTrace
  | DivineProximityPhaseTrace
  | DivineProximityAccumulationTrace
  | ProseRarityBiasTrace
  | EncounterPromotionTrace
  | CuratorDecisionTrace
  | AttentionPoolTrace
  | StoryBeatQueueTrace
  | SlotOverflowTrace
  | SlotDisposalTrace
  | ConditionOverflowTrace
  | SlotExpansionTrace
  | SettlementGenomeTrace
  | SettlementReassessmentTrace
  | CultureGenerationTrace
  | CultureSublocationTrace
  | CulturePhoneticSignatureBuiltTrace
  | PhoneticNameGeneratedTrace
  | StrategicCandidateBoardTrace
  | StrategicActionStartedTrace
  | StrategicProjectProgressTrace
  | UndertakingOutcomeEventTrace
  | GrievanceTransitionTrace
  | WantEndedTrace
  | WantMoodTrace
  | AmbitionDisplacedTrace
  | SpotlightPullTrace
  | CovetRivalrySeededTrace
  | UndertakingCellUnreachableTrace
  | UndertakingTierDefaultedTrace
  | RingRunTrace
  | PlotResolvedTrace
  | PowerLearnedTrace
  | SpellSeededTrace
  | SpellCastResolvedTrace
  | SpellBacklashTrace
  | SpellCastDecidedTrace
  | SpellLibraryBuiltTrace
  | SpellGeneratedTrace
  | SpellGenerateFallbackTrace
  | SpellNoticePlacedTrace
  | SpellGrantedTrace
  | SpellGrantSkippedTrace
  | SpellTomeUnreadTrace
  | SpellDivineTeachingPricedTrace
  | SpellDivineEchoTrace
  | PowerInnateStampedTrace
  | EffectTeleportedTrace
  | ConditionInflictedTrace
  | UndertakingCheckpointTrace
  | UndertakingForkTrace
  | FollowChangeTrace
  | MomentSurfaceTrace
  | CallingChangeTrace
  | DecisionBoardComparisonTrace
  | EngagementDecisionTrace
  | DecisionBoardErrorTrace
  | StrategicWorldChangeTrace
  | StrategicControlLifecycleTrace
  | ChoiceSetPlayerResolvedTrace
  | ChoiceSetPlayerDismissedTrace
  | OmenSelectionTrace
  | OmenBeatTrace
  | UndertakingPortentTrace
  | OmenDecayedTrace
  // Encounter aftermath traces (THR-111)
  | CliAutoAftermathTrace
  | EncounterAftermathAppliedTrace
  | EncounterAftermathEffectTrace
  | EncounterSeedPlantedTrace
  | EncounterSeedTriggeredTrace
  | HiddenMarkPlacedTrace
  | LossMarkTrace
  | HiddenMarkRevealedTrace
  // Cool-failure story-artifact guarantee (THR-571 C1)
  | OutcomeStoryArtifactTrace
  | IntelligenceGrantedTrace
  | IntelligenceReferencedTrace
  | IntelligenceDecayedTrace
  | AuthoredAttachmentCreatedTrace
  // Complication outcome traces (THR-20)
  | ComplicationSelectionTrace
  // Encounter foreshadowing traces (THR-389)
  | ForeshadowingTrace
  // Multi-target aftermath traces (THR-114)
  | AftermathTargetResolvedTrace
  | FactionReputationChangedTrace
  | ReputationWithChangedTrace
  | ReputationWithPrunedTrace
  | ReputationSetAppliedTrace
  | ReputationLostEncounterSettledTrace
  | ConditionAppliedTrace
  | LocationConditionAppliedTrace
  | ConditionRemovedTrace
  | AftermathTargetInvalidTrace
  // Nudge card dispatch (THR-885)
  | NudgeCostChargedTrace
  | NudgeDispatchFailedTrace
  | NudgeAttunementUnlockTrace
  | EssenceMovementRollTrace
  | CompulsionPlantedTrace
  | CompulsionDecayedTrace
  | AmbitionProgressTrace
  | FactionAmbitionTrace
  // Scene-targeting aftermath sentinels + bond_change (THR-695, Slice B)
  | AftermathSentinelBoundTrace
  | BondChangeAppliedTrace
  | AgentRelocationTrace
  | AppointmentPlantedTrace
  | AppointmentRegimeTrace
  | AppointmentKeptTrace
  | AppointmentMissedTrace
  | MembershipChangeTrace
  | RewardDrawTrace
  | RewardDrawEmptyTrace
  // The content query (THR-1487)
  | ContentQueryResolvedTrace
  | ContentQueryEmptyTrace
  | RelocationResolvedTrace
  // Companions (THR-1096)
  | CompanionJoinedTrace
  | CompanionDepartedTrace
  | AgreementExpiredTrace
  | AgreementSettledTrace
  | DebtSettleNoopTrace
  // Seed system v2: family matching + context inheritance (THR-697, Slice D)
  | SeedFamilyMatchedTrace
  | SeedWaitingForPlaceTrace
  | SeedContextInheritedTrace
  // (Initiative traces retired with the pipeline — THR-1292 §3)
  // Portfolio-pinning traces (THR-148)
  | PortfolioPinnedTrace
  | PortfolioUnpinnedTrace
  // Siege attention tier traces (THR-18)
  | SiegeSpotlightFiredTrace
  | SiegeRegionalSeededTrace
  // Ambient agent phase profiling (THR-186)
  | TickPhaseProfileTrace
  // Encounter cache rebuild tracking (THR-187)
  | EncounterCacheRebuildTrace
  // Tick-loop observability (THR-580)
  | TickProfileTrace
  | DistanceMatrixRebuildTrace
  // Incident snapshot capture (THR-1134)
  | IncidentBundleTrace
  // Hex→actor index engine warning (THR-188)
  | EngineWarningTrace
  // Effect shell traces (THR-53)
  | EffectShellFlipRevealedTrace
  | EffectShellGateTransitionTrace
  | EffectShellBandSelectedTrace
  | EffectShellDuplicatePolicyAppliedTrace
  // Composition phase runner traces (THR-225)
  | CompositionPhaseActivatedTrace
  | CompositionFailedTrace
  | CompositionPhaseEvalFailedTrace
  // Rival scheme traces (THR-66)
  | RivalSchemeLaunchedTrace
  | RivalSchemePhaseAdvancedTrace
  | RivalSchemeCounteredTrace
  | RivalSchemeCompletedTrace
  | RivalSchemeMaterializedTrace
  | RivalHostilityChangedTrace
  | RivalRebukedTrace
  // Economic scheme family traces (THR-619)
  | RivalSchemeStockDrainedTrace
  | RivalSchemeRouteSeveredTrace
  | RivalSchemeSourceContestedTrace
  | RivalSchemeSourceDesecratedTrace
  // Notable agenda traces (THR-630)
  | NotableAgendaLaunchedTrace
  | NotableAgendaPhaseAdvancedTrace
  | NotableAgendaCounteredTrace
  | NotableAgendaCompletedTrace
  | NotableRosterScanTrace
  // Route event traces (THR-669)
  | RouteEventScanTrace
  | RouteEventSeededTrace
  // Army supply traces (THR-626)
  | ArmySupplyScanTrace
  | ArmySupplySeededTrace
  // Economic power traces (THR-617)
  | MonopolyTransitionTrace
  | EconomicPowerScanTrace
  | ScarcityArcPhaseTrace
  // Unrest as pressure (THR-1934)
  // The settlement economy (THR-1923)
  | SettlementEconomyDayTrace
  | SettlementGrowthTrace
  | SettlementBuildingTrace
  | SurplusRouteTrace
  | SettlementLandShockTrace
  | SettlementHappinessTrace
  | UnrestTargetTrace
  | UnrestLeaveTrace
  | UnrestRiotSeedTrace
  | LarderSeedTrace
  | UnrestDefectTrace
  | UnrestRisingTrace
  // Prayers and the faithful (THR-1935)
  | PrayerOpenedTrace
  | PrayerAnsweredTrace
  | PrayerClosedTrace
  | FaithChangeTrace
  | SlightLandedTrace
  | DivineYieldTrace
  // Company traces (THR-74)
  | GroupPhaseTrace
  | GroupFormedTrace
  | GroupDissolvedTrace
  // NPC bands (THR-731)
  | BandSpawnedTrace
  | GroupContestedTrace
  // Composition dual-voice story-beat wiring (THR-254)
  | CompositionStoryBeatTemplateMissingTrace
  // Encounter foreshadowing (THR-389)
  | ForeshadowingResolutionTrace
  // Ascendant buff consumption (THR-416)
  | BuffConsumedTrace
  // Faction governance verbs (THR-400)
  | FactionStirDissentTrace
  | FactionWhisperLeaderTrace
  | FactionRecoverDoctrineTrace
  | FactionSurfaceDoubterTrace
  // Off-screen guild work for ambient members (THR-815)
  | FactionMemberWorkTrace
  // A spotlight mortal's guild join resolved (THR-1640)
  | GuildJoinResolvedTrace
  // Schism — deferred faction-split divine action (THR-430)
  | SchismPlantedTrace
  | SchismResolvedTrace
  | FactionReformedTrace
  // Faction succession (THR-432)
  | FactionSuccessionTrace
  | FactionAnointSuccessorTrace
  // Faction internal-pressure resolver (THR-433)
  | FactionKindleCallingTrace
  // Branching encounter curator nudge (THR-452)
  | BranchingCuratorNudgeTrace
  // Resolution input telemetry (THR-451)
  | ResolutionInputTrace
  // Fights (THR-1537)
  | FightStepTrace
  | FightClockTrace
  | FightEndTrace
  | FightForkTrace
  | FightEndingTrace
  | WarReportedTrace
  // Monsters (THR-1544)
  | MonsterMintedTrace
  | ItemGeneratedTrace
  | ItemGenerateFallbackTrace
  | RewardGeneratedTrace
  | LuckBagRollTrace
  | LuckLegendaryCycleTrace
  | MonsterHardenedTrace
  | MonsterFelledTrace
  | MonsterDrivenOffTrace
  | FightTriggerTrace
  | HuntTrackCompletedTrace
  // Sphere scores (THR-1768)
  | SpherePressureResolvedTrace
  | SphereSeededTrace
  | SpherePointsFallbackTrace
  | HexPressureTrace
  | TownPressureTrace
  // Dominion (THR-1748)
  | DominionBandChangeTrace
  | DominionTendTrace
  | DominionNeglectTrace
  | DominionRaidTrace
  | DominionAttunementTrace
  | DominionSeatFloorTrace
  | DominionReadTrace
  | DominionLensRebuiltTrace
  // The account record (THR-1813)
  | AccountLoadedTrace
  | AccountSavedTrace
  | AccountUnreadableTrace
  | AccountWorldShapedTrace
  | AccountPlacesTiltedTrace
  | HarvestDivineEchoPickedTrace
  // Choices widen across runs (THR-1844)
  | AccountHungerWokenTrace
  | AccountCardsUnsealedTrace
  // Echoes stand in the new world (THR-1843)
  | EchoSeededTrace
  | EchoSeedSkippedTrace
  // The end of the age (THR-1381)
  | AgeEndedTrace
  | AgeCloseWaitsTrace
  | AgeSeasonTurnedTrace
  | TwilightBeatsBuiltTrace
  | TwilightFirstLinesTrace
  | TwilightFallbackTrace
  | ResonanceMemoryCapturedTrace
  | ResonanceMemoryEvictedTrace
  // Grudges boil over — the grudge source of `fight.trigger` (THR-1558)
  | FightTriggerGrudgeTrace
  // Story-so-far digest (THR-455)
  | ThreadStoryComposedTrace
  // Event feed hygiene (THR-456)
  | ChronicleAggregatedTrace
  | ChronicleIntakeSkippedTrace
  | ChronicleAlertIntakeTrace
  | NamingConstrainedRejectTrace
  | NamingFatalFallbackTrace
  | ProseRepetitionSkipTrace
  | ChronicleAggregateFailedTrace
  // Doom identity milestone (THR-293)
  | MilestoneTriggeredTrace
  // Outcome band prose selection (THR-460)
  | OutcomeBandProseSelectedTrace
  // Opening coloration line (THR-1635)
  | OpeningColorationBoundTrace
  // The worldgen past (THR-1631)
  | WorldPastSeededTrace
  // Interaction-gated camera centering (THR-463)
  | CameraCenterTrace
  // Aspect apex milestone (THR-479)
  | AspectAttainedTrace
  | AspectEchoedTrace
  // Ascendant Beats — Divine Cadence (THR-500)
  | BeatScheduledTrace
  | BeatOfferedTrace
  | BeatSkippedTrace
  | BeatResolvedTrace
  | BeatSeededTrace
  | BeatDeliveryTrace
  | EncounterAutoOpenHeldTrace
  | MeetingLocationPickedTrace
  | ColdOpenRememberedTrace
  | MeetingEssenceSpentTrace
  | DoomWakeTrace
  | DoomArchetypeDrawnTrace
  | DoomExpiryHeldTrace
  | DoomStayTrace
  | DoomFedTrace
  | DoomFeedAbsorbedTrace
  | DoomFeedAlertTrace
  | RivalGraceHoldTrace
  | ActionUnlockGrantedTrace
  // Encounter chapter archive (THR-603)
  | ChapterArchivedTrace
  | EncounterStakesLineTrace
  | PlayerHoldSetTrace
  | EncounterStopSkippedTrace
  | PlayerHoldReleasedTrace
  // Mortal economy — resource stock tiers (THR-615)
  | ResourceStockTierChangeTrace
  // Mortal economy — trade cargo manifests (THR-616)
  | RouteCargoAssignedTrace
  // Player action progression — god-side capability growth (THR-613)
  | PlayerPracticeTrace
  | PlayerTierUpTrace
  | DeepeningEnqueueTrace
  | MilestoneEnqueueTrace
  | ControlReleaseTrace
  // Divine economy — source upkeep (THR-1747)
  | SourceUpkeepTrace
  // Divine Receipt — player action resolution feedback (THR-727)
  | PlayerReceiptTrace
  | AftermathReactionRefusedTrace
  | ReceiptTargetChangesTrace
  | ReceiptEconomyTrace
  | BeatGiftPlacedTrace
  | SpineDeferredTrace
  | BeatArrivalOfferTrace
  | BeatSettledAsPlayedTrace
  | ProgressionRungOpenedTrace
  | ProgressionRungGiftOfferedTrace
  | OfferingOfferedTrace
  | OfferingTakenTrace
  | OfferingPassedTrace
  | ClockFirstRunTrace
  | ClockStoppedTrace
  // World-minted ambitions (THR-726)
  | AmbitionMintedTrace
  // Agent residence (THR-822)
  | AgentResidenceTrace
  // Nudge Model — WS0 engine substrate (THR-773)
  | NudgePlayedTrace
  | AgentBrokenTrace
  | AgentMendedTrace
  // Nudge Model — WS6 Meet The First conversion (THR-868)
  | MeetingTestResolvedTrace
  | MeetingBondResolvedTrace
  | FirstTradeWrittenTrace
  | RoleFitRejectTrace
  | ReputationFitRejectTrace
  // The threading rite (THR-1644 S1)
  | ThreadCourtPositionResolvedTrace
  | RiteQueuedTrace
  | RiteDegradedTrace
  | RiteAppliedTrace
  // Retrofitted from the orphaned-payload set (THR-1065). Each declared a
  // `category` literal and an authored payload, but was never a union member —
  // so `trace.category === '<its literal>'` was a TS2367 "no overlap" error and
  // every consumer laundered it through `as string`.
  //
  // Named one-by-one rather than via the `EncounterExperienceTraceEntry` /
  // `MentorshipTraceEntry` aggregate aliases: the ratchet in
  // `src/types/__tests__/trace-vocabulary.test.ts` scans this declaration at
  // SOURCE level, deliberately, so an alias would satisfy the type checker while
  // leaving the gate unable to see which interfaces are covered.
  | TickHealthTrace
  | TickCrashTrace
  | SelfActionTrace
  | SurveyProseComposedTrace
  | KpiSnapshotTrace
  | ClueRumorSweepTrace
  | ClueSharpenedTrace
  | LeadFoundTrace
  | ForecastComputedTrace
  | HandFilteredTrace
  | DriftThresholdCrossedTrace
  | BranchDecidedTrace
  | DetectionThresholdCrossedTrace
  | SpotlightChangedTrace
  | CallbackEligibilityComputedTrace
  | MentorshipOfferedTrace
  | MentorshipStartedTrace
  | MentorshipLessonTrace
  | MentorshipGraduatedTrace
  | MentorshipSurpassedTrace
  | MentorshipSeveredTrace
  | CompulsionOutcomeTrace
  | WhisperOutcomeTrace
  | CrossroadsLeanPlacedTrace
  | CrossroadsLeanLiftedTrace
  | CrossroadsLeanOutcomeTrace
  | CrossroadsLeanWaitingTrace
  | CrossroadsSnapshotTrace;

/**
 * Trace: a paid God's Will compulsion resolved at the mortal's next full decision
 * (THR-1781) — taken, or lapsed with its reason. Emitted by `phaseAgentDecision`.
 * The pay and dismiss moments are `PremonitionTrace` (src/types/premonition.ts).
 */
export interface CompulsionOutcomeTrace extends TraceBase {
  category: 'divine_premonition';
  subtype: 'compulsion_outcome';
  agentId: string;
  agentName: string;
  /** The template the player paid to compel. */
  templateId: string;
  /** THR-2068 — `done`: the compelled scene resolved and archived. */
  outcome: 'taken' | 'lapsed_expired' | 'lapsed_unavailable' | 'done';
  /** Ticks between the payment and this decision (on `done`: start to resolution). */
  heldTicks: number;
  /** The compelled scene's band, on `done` only. */
  band?: UnifiedActionOutcome;
}

/**
 * Trace: a paid whisper lapsed unread — the mortal reached no full decision within
 * WHISPER_HOLD_MAX_TICKS of the payment (THR-1781). Emitted by `phaseAgentDecision`.
 */
export interface WhisperOutcomeTrace extends TraceBase {
  category: 'divine_premonition';
  subtype: 'whisper_outcome';
  agentId: string;
  agentName: string;
  /** The whisper's `whisper_*` behavior tag. */
  behaviorTag: string;
  outcome: 'lapsed_expired';
  /** Ticks between the payment and this decision. */
  heldTicks: number;
}

/**
 * `Omit` that distributes over a union instead of collapsing it (THR-1065).
 *
 * Plain `Omit<A | B, K>` is not a union of omits — it resolves `keyof (A | B)` to
 * the keys A and B *share*, producing ONE object type carrying only the common
 * fields. Applied to `TraceEntry` that means every category-specific field
 * (`encounterId`, `finalTier`, `channel`, …) becomes an excess property, and the
 * only way to emit a faithful payload is `as unknown as`. That is the mechanism
 * behind the 81 casts at emitTrace boundaries, and behind THR-1082 raising the
 * typecheck baseline rather than dropping fields from a trace.
 *
 * The naked type parameter is what makes the conditional distributive — this is
 * load-bearing, not stylistic. Inlining the body without `T extends unknown ?`
 * silently restores the collapse.
 */
export type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

/**
 * What a caller passes to `emitTrace` (THR-1065).
 *
 * `id` and `timestamp` are assigned by the buffer. `summary` is optional *here
 * and only here*: `normalizeTraceEntry` synthesizes one from `summary` →
 * `message` → `type:action` → `trace:<category>` before the entry is stored, so
 * the runtime has always tolerated its absence, while `TraceEntry` itself keeps
 * `summary` required for every reader. Requiring it at the input boundary would
 * force ~15 payload interfaces that never declared one to grow a field their
 * emit sites do not supply.
 */
type TraceInputOf<T> = T extends unknown
  ? Omit<T, 'id' | 'timestamp' | 'summary'> & { summary?: string }
  : never;

export type TraceEntryInput = TraceInputOf<TraceEntry>;

/**
 * Trace: residence observed across every individual actor this interval (THR-822).
 *
 * Emitted from `phaseAmbitionProgress`, which is an all-agents phase — so this is ONE
 * aggregate entry per tick, never one per agent. `moved + firstSightings` is the count
 * of actor nodes written this interval; a run where `moved` is persistently zero means
 * the world has gone static, and one where `noPosition` is large means agents are
 * losing their `located_at` edges.
 */
export interface AgentResidenceTrace extends TraceBase {
  category: 'agent_residence';
  /** Individual actors walked. */
  observed: number;
  /** Agents observed at a different position than last interval. */
  moved: number;
  /** Agents observed for the first time — origin recorded on this pass. */
  firstSightings: number;
  /** Agents still at the position they were last observed at. */
  unchanged: number;
  /** Agents with no `located_at` edge; left unrecorded rather than given a false arrival. */
  noPosition: number;
}

/**
 * Trace: the player committed a nudge into an attended encounter step (THR-773).
 *
 * Player-action-driven and therefore low volume — a handful per session, one
 * entry per play. This is *not* an all-agents phase, so the aggregate-batching
 * rule does not apply.
 */
export interface NudgePlayedTrace extends TraceBase {
  category: 'nudge_played';
  actionId: string;
  templateId: string;
  nudgeId: string;
  essenceSpent: number;
  forecastBefore: import('./traces/encounter-traces').ForecastTier;
  forecastAfter: import('./traces/encounter-traces').ForecastTier;
  /** Rider carried by this nudge, when it has one. */
  rider?: string;
}

/**
 * Trace: a mortal entered the broken state (THR-773).
 *
 * Fires on **transition only** — never per tick, never per agent per tick. The
 * quintessence phase reconciles every actor each tick; only the ones that
 * actually crossed emit.
 */
export interface AgentBrokenTrace extends TraceBase {
  category: 'agent_broken';
  agentId: string;
  /** Quintessence ratio at the moment of the crossing. */
  ratio: number;
  cause: string;
}

/** Trace: a broken mortal mended back into the story (THR-773). Transition-only. */
export interface AgentMendedTrace extends TraceBase {
  category: 'agent_mended';
  agentId: string;
  ticksBroken: number;
}

/**
 * Trace: a formative test's fate roll resolved during Meet The First (THR-868).
 *
 * Player-driven and once-per-game: at most `MEETING_FORMATIVE_TEST_COUNT` of
 * these ever exist in a run, so one entry per resolution — the aggregate-batching
 * rule governs all-agents tick phases, and the meeting is neither.
 *
 * `netLean` against `writtenPole` is the diagnostic that matters: the two
 * disagreeing is the design working (fate overrode the god's argument), and
 * `netLean: 'none'` on every entry across a session means the authored hands are
 * not carrying pole leans at all.
 */
export interface MeetingTestResolvedTrace extends TraceBase {
  category: 'meeting.test_resolved';
  /** Which formative test in the sequence (0-indexed). */
  testIndex: number;
  /** Converted dilemma template this test was drawn from. */
  templateId: string;
  valuePair: import('./agent').ValuePair;
  /** Pole lean of the played hand, before fate. */
  netLean: 'a' | 'b' | 'none';
  playedNudgeIds: string[];
  /** Resolved band on the shared six-value ladder. */
  band: import('./unifiedAction').StepOutcome;
  /** The pole the band actually wrote. */
  writtenPole: 'a' | 'b';
  /** Signed shift applied, relative to pole `a`. */
  shift: number;
  /** Erosion this band cost, before the floor clamp. 0 on non-scarring bands. */
  quintessenceErosion: number;
  essenceSpent: number;
  /** Forecast with no cards played (THR-1714). */
  baseForecastTier: import('./resolution').ForecastTier;
  /** Forecast with the played hand (THR-1714). */
  handForecastTier: import('./resolution').ForecastTier;
  /**
   * Which fate line the player read (THR-1714) — `${leanState}.${fateAnswer}`,
   * `.noforecast` suffixed when the outcome predates the forecast fields.
   */
  fateLineKey: string;
}

/**
 * Trace: a thread from the god to a mortal resolved its court position
 * (THR-1644 S1, D3). One per rite-bearing thread write. `resolvedPosition`
 * differs from `cardPosition` exactly when the thread made a new First.
 */
export interface ThreadCourtPositionResolvedTrace extends TraceBase {
  category: 'thread.court_position_resolved';
  ascendantId: string;
  /** What the template asked for. */
  cardPosition: import('./influence').CourtPosition;
  /** What was written — `the_first` when D3 fired. */
  resolvedPosition: import('./influence').CourtPosition;
  reason: import('../engine/threadingRite').CourtPositionReason;
  /** The god's count of threads ever bound, after this one. */
  threadsBoundCount: number;
}

/** Trace: a pending threading rite was recorded (THR-1644 S1). */
export interface RiteQueuedTrace extends TraceBase {
  category: 'rite.queued';
  ordinal: number;
  shape: import('../engine/threadingRite').RiteShape;
  /** 0 = opens now (or resolves now, with no surface). */
  queuedBehind: number;
  /** True → the queue was full and the rite resolved as the bond alone, no hand. */
  overflowed: boolean;
}

/**
 * Trace: a short rite found no converted test for the mortal's primary reach and
 * plays the bond alone (THR-1754 S2, plan § Fail-soft).
 */
export interface RiteDegradedTrace extends TraceBase {
  category: 'rite.degraded';
  from: import('../engine/threadingRite').RiteShape;
  to: import('../engine/threadingRite').RiteShape;
  primaryReach: import('./traits').ReachDomain | null;
}

/**
 * Trace: the one rite writer ran (THR-1644 S1, D1) — for the meeting and for
 * every card-route thread. `outcomesPrefolded` marks the meeting, whose test
 * shifts are already on the node (its `meeting.test_resolved` traces carry them).
 */
export interface RiteAppliedTrace extends TraceBase {
  category: 'rite.applied';
  shape: import('../engine/threadingRite').RiteShape;
  viaMeeting: boolean;
  /** False = bond without a hand, or an engine-side fallback. */
  handPlayed: boolean;
  outcomesPrefolded: boolean;
  poleShifts: Array<{ pair: string; before: number; after: number; scale: number }>;
  reachInvestment?: { reach: import('./traits').ReachDomain; amount: number };
  quintessence?: { before: number; preClamp: number; after: number };
  reception?: string;
  markTraitId?: string;
  /** THR-1755: a First's bond that granted no mark — the switch is off, or the reach has no god-given trait. */
  markSkipped?: import('../engine/firstMark').FirstMarkSkip;
  fallbackReason?: import('../engine/threadingRite').RiteFallbackReason;
}

/**
 * Trace: the bond test resolved, closing Meet The First (THR-868).
 *
 * Exactly one per completed meeting. `startingQuintessence` is the post-clamp
 * value actually written to the agent node — if it ever equals
 * `MEETING_QUINTESSENCE_FLOOR`, the floor did real work and the scar constants
 * are worth a look.
 */
export interface MeetingBondResolvedTrace extends TraceBase {
  category: 'meeting.bond_resolved';
  band: import('./unifiedAction').StepOutcome;
  /** awe | devotion | bargain | doubt | defiance */
  receptionId: string;
  playedNudgeIds: string[];
  /** Starting quintessence after scarring, post-floor. */
  startingQuintessence: number;
  /** Forecast with no cards played (THR-1714). */
  baseForecastTier: import('./resolution').ForecastTier;
  /** Forecast with the played hand (THR-1714). */
  handForecastTier: import('./resolution').ForecastTier;
  /**
   * Which fate line the player read (THR-1714) — `${leanState}.${fateAnswer}`,
   * `.noforecast` suffixed when the outcome predates the forecast fields.
   */
  fateLineKey: string;
}

/**
 * Trace: the bond (or the dev seed) wrote The First's trade (THR-1982). Once per
 * First. `vignetteId` is null for the dev seed.
 */
export interface FirstTradeWrittenTrace extends TraceBase {
  category: 'first.trade.written';
  vignetteId: string | null;
  role: import('./npc').NpcRole;
  word: string;
}

/**
 * Trace: `protagonist_role_fit` dropped a job-cast template for an actor whose
 * trade is outside its `protagonistRoles` (THR-1982). One per rejected template.
 */
export interface RoleFitRejectTrace extends TraceBase {
  category: 'encounter.filter.role_fit';
  templateId: string;
  actorRole: string;
  allowedRoles: string[];
}

/**
 * Trace: `filterByReputationGates` dropped a scene written for a reputation the actor
 * does not have (`requiredTargetTraits`). One per rejected template.
 */
export interface ReputationFitRejectTrace extends TraceBase {
  category: 'encounter.filter.reputation_fit';
  templateId: string;
  missing: string[];
}

/**
 * Trace: the world minted ambitions from events this re-eval tick (THR-726).
 * ONE aggregate entry per tick — never per-agent (trace-volume rule) — so an
 * all-agents scan never floods the buffer.
 */
export interface AmbitionMintedTrace extends TraceBase {
  category: 'ambition_minted';
  /** Total ambitions minted across all agents this tick. */
  mintedCount: number;
  /** Count of mints by the originating event class. */
  byEventClass: Record<string, number>;
  /** Capped sample of agent ids that received a minted ambition. */
  sampleAgentIds: string[];
  /**
   * How many of this tick's mints were grievances rather than ordinary wants
   * (THR-1298). The ratio against `mintedCount` is the vendetta-monoculture reading the
   * plan's kill criterion is measured on.
   */
  grievanceCount?: number;
  /** Capped sample of the hands those grievances are held against. */
  sampleCulpritAgentIds?: string[];
  /** How many of this tick's grievance mints took a full mortal's secondary want (THR-1383). */
  displacedCount?: number;
}

/**
 * Trace: the player picked an aftermath reaction and the resolver refused it
 * (THR-1777). Before, the veil dropped the refusal silently. Player-scale.
 */
export interface AftermathReactionRefusedTrace extends TraceBase {
  category: 'aftermath_reaction_refused';
  agentId: string;
  /** The aftermath the veil was showing, when it carried one. */
  actionId?: string;
  reactionId: string;
  /** The resolver's refusal, verbatim — the veil shows a plain line instead. */
  reason: string;
}

/**
 * Trace: a Divine Receipt was enqueued, acknowledged, a reaction applied, the queue
 * capped, or a fallback receipt built (THR-727). Player-scale (a handful per session),
 * so one trace per event — no aggregate batching (that rule is for all-agents phases).
 */
export interface PlayerReceiptTrace extends TraceBase {
  category: 'player_receipt';
  event: 'enqueued' | 'acknowledged' | 'reaction_applied' | 'queue_capped' | 'fallback_receipt';
  actionId: string;
  templateId: string;
  presentation: 'modal' | 'toast';
  band?: string;
  changeCount: number;
  /** Only present on `reaction_applied`. */
  reactionId?: string;
  /**
   * Which sentence the toast carried (THR-1002): `true` when it was the
   * aftermath overview's first sentence, `false` when the overview was absent,
   * blank or still placeholder-laden and the band's frame line stood in.
   *
   * Registered here rather than duck-typed onto the payload because `emitTrace`'s
   * `Omit` collapses the union — an unregistered field is silently dropped, and
   * the fallback *rate* is the measurement this ticket's kill criterion reads
   * ("if the first sentence is a fragment or a placeholder on more than a handful
   * of casts, fall back to the frame line and file the authoring as content work").
   */
  toastOverviewUsed?: boolean;
}

/**
 * Trace: a player cast's receipt captured changes on its target (THR-1606) —
 * the influence, trait or condition the cast wrote onto the mortal it touched.
 */
export interface ReceiptTargetChangesTrace extends TraceBase {
  category: 'receipt.target_changes';
  templateId: string;
  targetId: string;
  changeKinds: string[];
}

/**
 * Trace: what an economic card changed on its target (THR-1968, god's stake S2) —
 * one row per `economy` change, whether it crossed a band, and how the receipt was
 * shown. Words, not amounts: the amounts are on the graph.
 */
export interface ReceiptEconomyTrace extends TraceBase {
  category: 'receipt.economy';
  actionId: string;
  targetId: string;
  changes: Array<{ quantity: string; title: string; crossed: boolean }>;
  presentation: 'modal' | 'toast';
}

/**
 * Trace: a spine gift placed something in the world (THR-1606) — Take the
 * Seat raised a seat in a settlement, Leave Your Mark gave a bearer an artifact.
 */
export interface BeatGiftPlacedTrace extends TraceBase {
  category: 'beat.gift_placed';
  beatId: string;
  placedNodeId: string;
  /** The settlement (seat) or the bearer (artifact). */
  anchorId: string;
}

/**
 * Trace: a due spine gift (beats 1–4) was held back (THR-1647 S4) — The First is
 * not bonded yet, the minimum gap since the last gift has not run, or the player
 * has not acted since the last gift and the idle fallback has not elapsed.
 * Deduped per (beatId, reason).
 */
export interface SpineDeferredTrace extends TraceBase {
  category: 'beat.spine_deferred';
  beatId: string;
  reason: 'first_not_bonded' | 'min_gap' | 'awaiting_player_act';
}

/**
 * Trace: the opening spine beat was offered at arrival, before any tick
 * (THR-1716). Emitted once by `offerArrivalSpineBeat` from the UI arrival site;
 * the headless CLI never emits it.
 */
export interface BeatArrivalOfferTrace extends TraceBase {
  category: 'beat.arrival_offer';
  beatId: string;
}

/**
 * Trace: a spine beat settled as already played instead of being offered
 * (THR-1786). Beat 0 narrates the god threading The First; on a route where The
 * First is already bonded, the Director resolves it in place (grants, record,
 * cursor) and writes one chronicle line rather than asking the player again.
 */
export interface BeatSettledAsPlayedTrace extends TraceBase {
  category: 'beat.settled_as_played';
  beatId: string;
  /** `warm_start`: a no-choice opening gift settled before the warm-up's first tick (THR-1787). */
  reason: 'first_already_bonded' | 'warm_start' | 'cold_open';
}

/**
 * Trace: the simulation clock ran for the first time this session (THR-1716) —
 * the bond's "Let them walk.", the Play control, the Space hotkey, or a debug tick.
 */
export interface ClockFirstRunTrace extends TraceBase {
  category: 'clock.first_run';
  source: 'bond_release' | 'play_control' | 'hotkey' | 'debug';
}

/** Trace: the clock stopped by itself (`useWorldStops`): a held mortal idle, an offer waiting, or harm to a held place. */
export interface ClockStoppedTrace extends TraceBase {
  category: 'clock.stopped';
  cause: 'idle' | 'offer' | 'harm';
}

/** Trace: a location's resource crossed a stock tier boundary. THR-615 */
export interface ResourceStockTierChangeTrace extends TraceBase {
  category: 'resource_stock_tier_change';
  locationId: string;
  resourceId: string;
  /** Previous tier, or 'unset' on the first derivation for this resource. */
  fromTier: 'scarce' | 'adequate' | 'surplus' | 'unset';
  toTier: 'scarce' | 'adequate' | 'surplus';
  /** Normalized supply − demand balance that produced the new tier. */
  balance: number;
  /** Whether a threaded agent's home location produced a livelihood tug. */
  emittedTug: boolean;
}

/** Trace: a trade route was assigned (or refreshed) a cargo manifest. THR-616 */
export interface RouteCargoAssignedTrace extends TraceBase {
  category: 'route_cargo_assigned';
  /** The trades_with edge id. */
  edgeId: string;
  /** Endpoint node ids. */
  sourceId: string;
  targetId: string;
  /** Resource ids carried, highest value first. */
  goods: string[];
  /** Summed base value of the carried goods (route richness). */
  totalValue: number;
  /** Whether the manifest carries a staple. */
  carriesStaple: boolean;
}

/** Trace: a resolved encounter was distilled into a persistent Chapter Record. THR-603 */
export interface ChapterArchivedTrace extends TraceBase {
  category: 'encounter.chapter_archived';
  actionId: string;
  templateId: string;
  outcome: string; // UnifiedActionOutcome
  /** Whether the actor was threaded at resolution time. */
  threaded: boolean;
  /** Post-append archive size — surfaces eviction pressure (inspectability). */
  archiveSize: number;
}

/**
 * Trace: an encounter action's stakes context was frozen on the tick path, and the
 * stakes line it yields (THR-1727). Emitted once per action. `fallback` names why
 * the line is not the full formula, when it is not.
 */
export interface EncounterStakesLineTrace extends TraceBase {
  category: 'encounter.stakes_line';
  actionId: string;
  templateId: string;
  leadSource: 'choice' | 'mission' | 'chance' | 'divine' | 'none';
  fallback:
    /** THR-1728: no stakes — the veil shows the scene's opening prose (never the description). */
    | 'no_stakes_initiation_used'
    /** Pre-THR-1728 value; kept so older trace buffers still type-check. */
    | 'no_stakes_description_used'
    | 'no_mission_name'
    | 'no_location'
    | 'over_length_lead_dropped'
    | null;
  /** The opening line as stamped (unenriched), for inspection. */
  line: string;
}

/** Trace: the player minimised a pause-tier encounter step; it now waits for them (THR-1730). */
export interface PlayerHoldSetTrace extends TraceBase {
  category: 'encounter.player_hold_set';
  actionId: string;
  templateId: string;
  stepIndex: number;
}

/**
 * Trace: a pause-thread beat that did not stop the world (THR-2211) — a Fated
 * step whose whole hand is dealt, posted on a fuse, or an ending the god took no
 * part in, posted to its badge.
 */
export interface EncounterStopSkippedTrace extends TraceBase {
  category: 'encounter.stop_skipped';
  actionId: string;
  actorId: string;
  stepIndex: number;
  reason: 'fated_fuse' | 'untouched_ending';
  /** The step's forecast tier before any card (fused steps only). */
  forecastTier?: string;
  /** The tick the fuse runs out (fused steps only). */
  fuseUntil?: number;
}

/** Why a minimised-step hold ended (THR-1730). */
export type PlayerHoldReleaseReason =
  | 'commit' | 'dismiss' | 'step_changed' | 'thread_not_pause' | 'resolved' | 'max_ticks' | 'disabled';

/** Trace: a minimised-step hold ended, and why (THR-1730). */
export interface PlayerHoldReleasedTrace extends TraceBase {
  category: 'encounter.player_hold_released';
  actionId: string;
  stepIndex: number;
  /** tick - sinceTick */
  heldTicks: number;
  reason: PlayerHoldReleaseReason;
}

/** Trace: the Director scheduled an ascendant beat to offer this turn. THR-500 */
export interface BeatScheduledTrace extends TraceBase {
  category: 'ascendant.beat.scheduled';
  turn: number;
  beatId: string;
  kind: BeatKind;
  trigger: BeatTrigger;
  poolSize: number;
  /**
   * Source `UnifiedActionTemplate` id the beat resolves into, when the beat
   * declares one. For `delivery` beats this is the wrapped branching-encounter
   * id (THR-506) — the trace then names the otherwise-unreachable content a
   * divine vision is hosting. Absent for beats with no bound template. */
  templateId?: string;
}

/** Trace: an ascendant beat was offered to the player. THR-500 */
export interface BeatOfferedTrace extends TraceBase {
  category: 'ascendant.beat.offered';
  turn: number;
  beatId: string;
  boundNodeIds: string[];
  /** Source template id (delivery beats: the wrapped branching encounter). THR-506 */
  templateId?: string;
}

/**
 * Trace: a beat was declined this turn — either the Director chose not to offer one
 * (`pending` / `cadence` / `empty_pool`), or the resolve path cleared a pending beat
 * whose definition/template could not be resolved (`missing_template`, THR-517).
 */
export interface BeatSkippedTrace extends TraceBase {
  category: 'ascendant.beat.skipped';
  turn: number;
  reason: 'pending' | 'cadence' | 'empty_pool' | 'missing_template';
  beatId?: string;
}

/**
 * Trace: a delivery beat's Witness playback outcome (THR-1650). `beat.delivery_played`
 * — the source encounter opened on The First. `beat.delivery_skipped` — it could not
 * bind The First, so it was withheld at offer time (`beatId` absent, `filteredCount`
 * set) or, for a beat already pending, resolved without playing or running aftermath.
 */
export interface BeatDeliveryTrace extends TraceBase {
  category: 'beat.delivery_played' | 'beat.delivery_skipped';
  turn: number;
  beatId?: string;
  sourceTemplateId?: string;
  subjectId: string | null;
  reason?: 'no_first' | 'no_anchor' | 'ineligible' | 'template_missing' | 'open_failed';
  /** Offer-time withholding only: how many delivery beats were filtered out this draw. */
  filteredCount?: number;
}

/**
 * Trace: a chapter the world would open waits (THR-2266). Emitted once per hold, when the
 * auto-open scan holds the first beat of a new chapter for the quiet day after another
 * chapter's Aftermath closed (`CHAPTER_BREATHER_TICKS`). `ticksLeft` is the running ticks
 * before it opens on its own; Needs you offers it early.
 */
export interface EncounterAutoOpenHeldTrace extends TraceBase {
  category: 'encounter.auto_open_held';
  turn: number;
  notificationId: string;
  agentId: string;
  encounterId: string;
  reason: 'breather';
  heldBy: string[];
  ticksLeft: number;
}

/**
 * Trace: the Meet-The-First auto-trigger chose where the meeting takes place
 * (THR-1605 S1). Exactly one per run — the trigger is one-shot. `fallback: true`
 * means no settlement existed and the avatar's own location was used.
 */
/** Trace: the god remembered a piece of its past in spring (the cold open, 2026-12-11). */
export interface ColdOpenRememberedTrace extends TraceBase {
  category: 'cold_open.remembered';
  piece: 'origin' | 'drive' | 'name';
  /** Set when the write failed and the piece was kept as drawn (fail-soft). */
  error?: string;
}

export interface MeetingLocationPickedTrace extends TraceBase {
  category: 'meeting.location_picked';
  locationId: string;
  /** From the avatar's resolved hex; -1 on the fallback path. */
  hexDistance: number;
  /** Picked for its current culture. */
  cultured: boolean;
  fallback: boolean;
}

/**
 * Trace: a Meet-The-First test hand was paid for (THR-1706). Before this the
 * meeting's cards previewed a spend and never charged it. One per test the
 * player commits with priced cards; `ok: false` means the pool could not cover
 * the hand at commit time and nothing was charged.
 */
export interface MeetingEssenceSpentTrace extends TraceBase {
  category: 'meeting.essence_spent';
  /** Formative test index, or the bond test's step index. */
  testIndex: number;
  /** The sphere billed first — the god's primary. */
  primarySphere: string;
  spent: number;
  ok: boolean;
}

/**
 * Trace: which doom the world drew at its making (THR-1774). Emitted once by
 * `initializeGameState` (tick 0) — dropped harmlessly when tracing is off;
 * `getOpeningState().doomArchetype` is the inspection path that always answers.
 */
export interface DoomArchetypeDrawnTrace extends TraceBase {
  category: 'doom.archetype_drawn';
  archetype: string;
  /** `override` = an explicit argument (tests, the showcase pin, `?doom=`). */
  source: 'draw' | 'override' | 'fallback';
  identityKey: string;
  seed: number;
  /** The uniform roll, present when the doom was drawn. */
  roll?: number;
}

/**
 * Trace: the doom clock woke (THR-1646 S2) — the first `phaseDoom` tick with The
 * First bonded. `tick` becomes `doomClock.wokeAtTick`. Once per cycle.
 */
export interface DoomWakeTrace extends TraceBase {
  category: 'doom.wake';
  archetype: string;
}

/**
 * Trace: the doom clock has expired but the floor under the Unmaking is unmet
 * (THR-1646 S2), so Culmination holds. Once per cycle.
 */
export interface DoomExpiryHeldTrace extends TraceBase {
  category: 'doom.expiry_held';
  wokeAtTick: number;
  /** `wokeAtTick + DOOM_MIN_RUN_TICKS_AFTER_BOND` — the first tick the Unmaking may begin. */
  floorMetAtTick: number;
}

/**
 * Trace: Stay the Unmaking is held this tick (THR-2207) — Doom advanced at `rate`
 * (the product of every `doom_rate_multiplier`, clamped at `DOOM_RATE_FLOOR`).
 * `upkeepPaid` is the effect's per-tick essence draw. Emitted each held tick.
 */
export interface DoomStayTrace extends TraceBase {
  category: 'doom.stay_applied';
  rate: number;
  crooked: boolean;
  upkeepPaid: number;
  effectId: string;
}

/**
 * Trace (THR-2255): a failure fed the Doom at an untended place. `magnitude` is the
 * clock ticks it pushed; `placeId` the top-level place it is recorded at.
 */
export interface DoomFedTrace extends TraceBase {
  category: 'doom.fed';
  placeId: string;
  actorId: string;
  complicationId: string;
  magnitude: number;
}

/**
 * Trace (THR-2255): a failure on ground the god tends fed the Doom nothing (or only
 * `1 − DOOM_FEED_ABSORB_SHARE` of it). `magnitude` is what was absorbed.
 */
export interface DoomFeedAbsorbedTrace extends TraceBase {
  category: 'doom.feed_absorbed';
  placeId: string;
  actorId: string;
  magnitude: number;
  tendedBy: string[];
}

/** Trace (THR-2255): the last-stage daily alert named a doom-fed place to Rebuke. */
export interface DoomFeedAlertTrace extends TraceBase {
  category: 'doom.feed_alert';
  placeId: string;
  stage: number;
}

/**
 * Trace: the rivals held their hand this tick (THR-1646 S2) — the doom clock is
 * asleep or inside its post-bond grace window. Once per cycle, on the first held tick.
 */
export interface RivalGraceHoldTrace extends TraceBase {
  category: 'rival.grace_hold';
  /** `null` while the doom clock still sleeps (no bond yet). */
  graceEndsAtTick: number | null;
}

/** Trace: a pending ascendant beat resolved. THR-500 */
export interface BeatResolvedTrace extends TraceBase {
  category: 'ascendant.beat.resolved';
  turn: number;
  beatId: string;
  outcome: string;
  grantedActionIds: string[];
  seededNodeIds: string[];
}

/**
 * Trace: a spine beat seeded graph state on resolution (THR-520, plan §4.1). One
 * trace per seeding beat records what was minted/mutated — the `add_node`/`add_edge`
 * surface for the throne/artifact the onboarding promises. `failSoft` names the reason
 * a seed no-opped (e.g. no location to seat, no ascendant sphere) so a soft skip is
 * inspectable rather than silent.
 */
export interface BeatSeededTrace extends TraceBase {
  category: 'ascendant.beat.seeded';
  turn: number;
  beatId: string;
  /** The seed variant that ran (`home_seat` | `threaded_artifact`). */
  seed: string;
  /** Node ids created or designated by this seed (the throne location, the new artifact). */
  seededNodeIds: string[];
  /** Edge ids created by this seed (`thread` / `possesses` / `controls`). */
  seededEdgeIds: string[];
  /** Set when the seed soft-skipped; absent on success. */
  failSoft?: string;
}

/** Trace: an action was unlocked into the run-scoped unlock set. THR-500 */
export interface ActionUnlockGrantedTrace extends TraceBase {
  category: 'action.unlock.granted';
  turn: number;
  actionId: string;
  via: 'beat' | 'debug' | 'offering' | 'rung';
}

/** Trace: the god's summed attunement marks opened a card rung (THR-1811). */
export interface ProgressionRungOpenedTrace extends TraceBase {
  category: 'progression.rung_opened';
  rung: number;
  rungMarks: number;
  queuedGiftIds: string[];
}

/** Trace: a rung key gift took the beat slot, or was skipped because the god holds it (THR-1811). */
export interface ProgressionRungGiftOfferedTrace extends TraceBase {
  category: 'progression.rung_gift_offered';
  rung: number;
  actionId: string;
  skipped?: 'held' | 'missing';
}

/** One offered card as the offering trace records it (THR-1811). */
export interface OfferingTraceCard {
  actionId: string;
  tier: number;
  weight: number;
  price: number;
  paySphere: string | null;
  word: 'paid_from' | 'at_double' | 'beyond';
}

/** Trace: the world offered cards in the beat slot (THR-1811). */
export interface OfferingOfferedTrace extends TraceBase {
  category: 'offering.offered';
  rung: number;
  candidateCount: number;
  offered: OfferingTraceCard[];
  expiresTurn: number;
}

/** Trace: the god took up an offered card and paid in earned essence (THR-1811). */
export interface OfferingTakenTrace extends TraceBase {
  category: 'offering.taken';
  actionId: string;
  tier: number;
  price: number;
  paidFrom: string;
  offSphere: boolean;
  spendableAfter: number;
}

/** Trace: an offering passed — let pass, expired at the day boundary, or a choice that failed its checks (THR-1811). */
export interface OfferingPassedTrace extends TraceBase {
  category: 'offering.passed';
  reason: 'let_pass' | 'expired' | 'not_offered' | 'unaffordable';
  offeredIds: string[];
}

/**
 * Trace: the ascendant accrued reach practice from resolving an in-domain action
 * (THR-613, plan §3.1). `total` is the post-accrual `reachPractice[reach]` — the
 * additive raw-score term feeding Domain Capability. `delta` is this action's gain.
 */
export interface PlayerPracticeTrace extends TraceBase {
  category: 'ascendant.progression.practice';
  turn: number;
  reach: ReachDomain;
  delta: number;
  total: number;
}

/**
 * Trace: the ascendant's derived Domain Capability tier in a reach rose (THR-613,
 * plan §3.2). Emitted once per tier step when the progression phase advances the
 * snapshot and enqueues the matching Deepening beat.
 */
export interface PlayerTierUpTrace extends TraceBase {
  category: 'ascendant.progression.tier_up';
  turn: number;
  reach: ReachDomain;
  fromTier: number;
  toTier: number;
}

/**
 * Trace: a Deepening beat was enqueued (set `pending`) before the Beat Director ran,
 * preempting the cadence draw for that turn (THR-613, plan §3.2).
 */
export interface DeepeningEnqueueTrace extends TraceBase {
  category: 'ascendant.progression.deepening_enqueued';
  turn: number;
  reach: ReachDomain;
  beatId: string;
}

/**
 * Trace: a Milestone (breadth) beat was enqueued because the god's holdings crossed a
 * named threshold (THR-613, plan §4.2). Carries the counts that fired it so the
 * inspector can see *why* without re-deriving them — `sourceCount` / `floweringCount`
 * are the essence-source reads at enqueue time.
 */
export interface MilestoneEnqueueTrace extends TraceBase {
  category: 'ascendant.progression.milestone_enqueued';
  turn: number;
  beatId: string;
  /** Essence-source reads at enqueue time (source / held-ground milestones). */
  sourceCount?: number;
  floweringCount?: number;
  /** THR-1747: the bond tick the Wellspring milestone counted from. */
  bondTick?: number;
  /**
   * THR-1747: set when the beat was recorded fired without being offered, because
   * the god already held every card it grants (THR-647: never offer a held card).
   */
  skipped?: 'all_grants_held';
}

/**
 * Trace: source upkeep (THR-1747). Emitted by `phaseEssenceSources` only on ticks where
 * some controlled source's paid/unpaid upkeep state flips — mirrors the thread-upkeep
 * trace; never every tick, never one per source.
 */
export interface SourceUpkeepTrace extends TraceBase {
  category: 'source_upkeep';
  /** Controlled sources charged this tick. */
  sources: number;
  paidCount: number;
  unpaidCount: number;
  /** Hosts that went paid → unpaid this tick. */
  lapsedIds: string[];
  /** Hosts that went unpaid → paid this tick. */
  restoredIds: string[];
  /** Essence taken from the primary sphere this tick. */
  essenceSpent: number;
  /** The primary sphere charged. */
  sphere: SphereName;
}

/**
 * Trace: a sustained control was released from the Covenants panel (THR-613, plan
 * §3.4). Declared with the progression trace family; emitted by the `release_control`
 * op in Slice 4.
 */
export interface ControlReleaseTrace extends TraceBase {
  category: 'ascendant.progression.control_release';
  turn: number;
  controlId: string;
  contested: boolean;
}

/** Trace: a mortal became an Aspect of the god (apex milestone grant). THR-479 */
export interface AspectAttainedTrace extends TraceBase {
  category: 'aspect_attained';
  ascendantId: string;
  mortalId: string;
  originEncounterId: string;
  sourceTier: number;
}

/** Trace: an Aspect's mortal body died — the bond persists as mythic echo. THR-479 */
export interface AspectEchoedTrace extends TraceBase {
  category: 'aspect_echoed';
  ascendantId: string;
  mortalId: string;
}

/** Trace: reputation trait tally change, assignment, or removal */
export interface ReputationTraitTrace extends TraceBase {
  category: 'reputation_trait';
  agentId: string;
  reach: ReachDomain | 'power';
  polarity: 'positive' | 'negative' | 'renown';
  action: 'tally_increment' | 'trait_assigned' | 'trait_reinforced' | 'trait_removed' | 'trait_decayed';
  tallyValue?: number;
  traitLevel?: number;
  cause?: string;
}

/** Trace: batch graph operation execution result */
export interface GraphOpExecutionTrace extends TraceBase {
  category: 'graph_op_execution';
  ops: Array<{
    op: string;
    success: boolean;
    error?: string;
    createdId?: string;
  }>;
}

// ═══════════════════════════════════════════════════════════════════
// Slot System Traces
// ═══════════════════════════════════════════════════════════════════

/** Trace: possession deactivated because slot cap exceeded */
export interface SlotOverflowTrace extends TraceBase {
  category: 'slot_overflow';
  agentId: string;
  slotTag: string;
  currentCount: number;
  effectiveCap: number;
  deactivatedItemId: string;
  deactivatedItemName: string;
}

/** Trace: inactive overflow item disposed of (sold, gifted, offered, or dropped) */
export interface SlotDisposalTrace extends TraceBase {
  category: 'slot_disposal';
  agentId: string;
  slotTag: string;
  itemId: string;
  itemName: string;
  method: 'sell' | 'gift' | 'offer' | 'drop';
  recipientId?: string;
  reputationDelta?: number;
  wealthDelta?: number;
}

/** Trace: condition cap exceeded — overflow consequence triggered */
export interface ConditionOverflowTrace extends TraceBase {
  category: 'condition_overflow';
  agentId: string;
  conditionSlot: string;
  currentCount: number;
  cap: number;
  overflowEvent: 'incapacitation_check' | 'mortality_check' | 'corruption_check' | 'transcendence_check' | 'rejection';
  outcome: 'passed' | 'failed';
  consequenceTraitId?: string;
}

/** Trace: slot-expanding effect changed effective cap */
export interface SlotExpansionTrace extends TraceBase {
  category: 'slot_expansion';
  agentId: string;
  sourceItemId: string;
  targetSlot: string;
  bonusSlots: number;
  newEffectiveCap: number;
}

// ═══════════════════════════════════════════════════════════════════
// Choice Set Player Resolution Traces (THR-73)
// ═══════════════════════════════════════════════════════════════════

/** Trace: player confirmed a choice_set selection and consequences executed */
export interface ChoiceSetPlayerResolvedTrace extends TraceBase {
  category: 'choice_set_player_resolved';
  actorId: string;
  choiceId: string;
  selectedOptionId: string;
  consequenceCount: number;
}

/** Trace: player dismissed a choice_set modal (timeout or manual cancel, no consequences fired) */
export interface ChoiceSetPlayerDismissedTrace extends TraceBase {
  category: 'choice_set_player_dismissed';
  actorId: string;
  choiceId: string;
}


// ═══════════════════════════════════════════════════════════════════
// Omen Agenda Traces (THR-19)
// ═══════════════════════════════════════════════════════════════════

/** Trace: omen slot selection pipeline ran — which candidates scored and why */
export interface OmenSelectionTrace extends TraceBase {
  category: 'omen_selection';
  slot: 'primary' | 'secondary';
  candidates: Array<{ templateId: string; score: number }>;
  selected: string | null;
  reason: string;
}

/** Trace: omen beat emitted — atmospheric micro-event fired */
export interface OmenBeatTrace extends TraceBase {
  category: 'omen_beat';
  omenId: string;
  slot: 'primary' | 'secondary';
  prose: string;
}

/**
 * Trace: a mortal's work cast a portent — an `undertaking_outcome` node became an
 * emitted omen (THR-1432). Shares the `omen_emitted` category with the aftermath's
 * emit_omen effect; `sourceReactionId: 'undertaking_outcome'` tells them apart.
 * Carries every candidate and its score so "why did the razing portend and not the
 * seizure" is answerable from the trace alone (NFP #2).
 */
export interface UndertakingPortentTrace extends TraceBase {
  category: 'omen_emitted';
  omenId: string;
  omenCategory: string;
  intensity: number;
  expiresTick: number;
  sourceEncounterId: string;
  sourceReactionId: 'undertaking_outcome';
  outcomeNodeId: string;
  harmClass: string;
  score: number;
  followed: boolean;
  candidates: Array<{ outcomeNodeId: string; harmClass: string; score: number; followed: boolean }>;
}

/**
 * Trace: an emitted omen left the world (THR-115) — expired at its `expiresTick`, or
 * evicted at `EMITTED_OMEN_MAX_ACTIVE` (`failReason: 'cap_evicted'`). Typed by
 * THR-1432, which added a third emitter; the two older emit sites already wrote this
 * shape untyped.
 */
export interface OmenDecayedTrace extends TraceBase {
  category: 'omen_decayed';
  omenId: string;
  livedTicks: number;
  failReason?: 'cap_evicted';
}

/** Trace: agent added to player's protagonist portfolio (THR-148) */
export interface PortfolioPinnedTrace extends TraceBase {
  category: 'portfolio.pinned';
  agentId: string;
  agentName: string;
  pinnedCount: number;
  summary: string;
}

/** Trace: agent removed from player's protagonist portfolio (THR-148) */
export interface PortfolioUnpinnedTrace extends TraceBase {
  category: 'portfolio.unpinned';
  agentId: string;
  agentName: string;
  pinnedCount: number;
  summary: string;
}

// ─── Siege Attention Tier Traces (THR-18) ────────────────────────────

/** Trace: siege spotlight fired — tier context for attention pipeline */
export interface SiegeSpotlightFiredTrace extends TraceBase {
  category: 'siege_spotlight_fired';
  siegeId: string;
  templateId: string;
  intrinsicTier: AttentionTier;
  effectiveTier: AttentionTier;
  courtPositionUsed: CourtPosition;
  bondedActorId: string | null;
}

/** Trace: siege regional encounter seeded for a nearby actor */
export interface SiegeRegionalSeededTrace extends TraceBase {
  category: 'siege_regional_seeded';
  siegeId: string;
  templateId: string;
  actorId: string;
  intrinsicTier: AttentionTier;
  effectiveTier: AttentionTier;
  triggerType: 'allied_defender' | 'allied_attacker' | 'shadow' | 'heart' | 'sabotage';
}

/**
 * Trace: per-tick aggregate profile.
 *
 * Originally introduced for O(N_all) phase optimizations (THR-186): emitted by
 * `effect_tick` / `familiarity_gain` / `mastery_decay` with actor-counter payloads.
 * Widened by THR-238 to also serve as the registry's per-phase profile trace —
 * registered phases emit `phase: <id>` with `durationMs` + `eventDelta`. The
 * actor-counter fields remain optional so legacy emitters keep their existing payload.
 */
export interface TickPhaseProfileTrace extends TraceBase {
  category: 'tick_phase_profile';
  /** Free-form phase id. Legacy values: 'effect_tick' | 'familiarity_gain' | 'mastery_decay'. */
  phase: string;
  // ── Legacy actor-counter payload (THR-186 emitters) ───────────────────────
  totalActors?: number;
  processedActors?: number;
  skippedActors?: number;
  // ── Registry payload (THR-238 emitters) ───────────────────────────────────
  /** Wall-clock duration of `phase.run` in milliseconds. */
  durationMs?: number;
  /** Number of `tickEvents` added by this phase. */
  eventDelta?: number;
}

/** Trace: encounter cache rebuilt from scratch (THR-187) */
export interface EncounterCacheRebuildTrace extends TraceBase {
  category: 'encounter_cache_rebuild';
  reason: 'initial' | 'structural_invalidation' | 'fallback_after_failed_update';
  locationCount: number;
  totalRebuildsThisSession: number;
  durationMs?: number;
}

/**
 * Trace: the distance matrix was rebuilt from scratch (THR-580).
 *
 * Mirrors `encounter_cache_rebuild` for the previously-dark distance matrix.
 * `buildDistanceMatrix` is O(L·(L+E)) BFS-per-location; if this fires most ticks
 * past the stall point, the driver is `structuralCacheVersion` over-invalidation
 * (see the load-bearing decision on structuralCacheVersion), not raw agent count.
 * Routes to the dedicated timing ring (profiling-gated), not the shared buffer.
 */
export interface DistanceMatrixRebuildTrace extends TraceBase {
  category: 'distance_matrix_rebuild';
  locationCount: number;
  totalRebuildsThisSession: number;
  durationMs?: number;
}

/**
 * Trace: an incident snapshot was captured (THR-1134).
 *
 * Emitted once per capture — a person pressing a button, so player-scale, with
 * nothing to batch. `failedSections` is the load-bearing field: a bundle that
 * shipped with a section as `{ error }` is still a useful bundle, and this is
 * where a reader learns which block to distrust.
 */
export interface IncidentBundleTrace extends TraceBase {
  category: 'incident_bundle';
  /** Whether the opt-in world tier was included. */
  includeWorld: boolean;
  /** Serialized size of the downloaded file. */
  bytes: number;
  /** Sections that built cleanly. */
  sections: readonly string[];
  /** Sections that threw and shipped as `{ error }`. */
  failedSections: readonly string[];
  /** Whether trace recording was armed when the snapshot was taken. */
  tracingWasOn: boolean;
}

/**
 * Trace: per-tick rollup summarizing the whole `runTick` (THR-580).
 *
 * The "which tick got slow and why" record. Emitted once at the end of `runTick`
 * when profiling is enabled; routes to the dedicated timing ring. `slowestPhase`
 * is computed from the `tick_phase_profile` traces collected this tick.
 */
export interface TickProfileTrace extends TraceBase {
  category: 'tick_profile';
  /** Wall-clock for the whole runTick body, in milliseconds. */
  totalMs: number;
  /** Phases timed this tick (registered + inline). */
  phaseCount: number;
  /** Phase id with the maximum `durationMs` this tick. */
  slowestPhase: string;
  slowestPhaseMs: number;
  /** Actor-node count from the graph — the stall's independent variable. */
  agentCount: number;
  /** True if the encounter cache rebuilt this tick. */
  encounterCacheRebuilt: boolean;
  /** True if the distance matrix rebuilt this tick. */
  distanceMatrixRebuilt: boolean;
}

/** Trace: hex→actor index found actors whose location could not be resolved (THR-188). Rate-limited to once per session. */
export interface EngineWarningTrace extends TraceBase {
  category: 'engine_warning';
  source: 'hex_actor_index';
  unresolvedCount: number;
}

// ═══════════════════════════════════════════════════════════════════
// Effect Shell Traces (THR-53)
// ═══════════════════════════════════════════════════════════════════

import type {
  FlipTableState,
  DuplicateGainPolicy,
  ResultBandConfig,
} from './contentShells';
import type { ClearanceGateState } from './contentShells';

/** Trace: flip_table variant revealed */
export interface EffectShellFlipRevealedTrace extends TraceBase {
  category: 'effect_shell';
  subkind: 'flip_revealed';
  actorId: string;
  runtimeId: string;
  templateId: string;
  flipId: string;
  variantKey: string;
  previousState: FlipTableState;
  nextState: FlipTableState;
}

/** Trace: clearance_gate state transitioned */
export interface EffectShellGateTransitionTrace extends TraceBase {
  category: 'effect_shell';
  subkind: 'gate_transition';
  actorId: string;
  runtimeId: string;
  previousState: ClearanceGateState;
  nextState: ClearanceGateState;
  revealedSignals: readonly string[];
}

/** Trace: result band selected for an action resolution */
export interface EffectShellBandSelectedTrace extends TraceBase {
  category: 'effect_shell';
  subkind: 'band_selected';
  actorId: string;
  templateId: string;
  margin: number;
  selectedBandId: string;
  selectedOutcomeBand: ResultBandConfig['outcomeBand'];
}

/** Trace: duplicate-gain policy consulted at attachment grant time */
export interface EffectShellDuplicatePolicyAppliedTrace extends TraceBase {
  category: 'effect_shell';
  subkind: 'duplicate_policy_applied';
  actorId: string;
  templateId: string;
  policy: DuplicateGainPolicy;
  outcome: 'stacked' | 'refreshed' | 'flipped' | 'worsened' | 'ignored';
}

export type EffectShellTrace =
  | EffectShellFlipRevealedTrace
  | EffectShellGateTransitionTrace
  | EffectShellBandSelectedTrace
  | EffectShellDuplicatePolicyAppliedTrace;

// ═══════════════════════════════════════════════════════════════════
// Composition Phase Runner Traces (THR-225)
// ═══════════════════════════════════════════════════════════════════

/** Trace: a composition phase activated successfully */
export interface CompositionPhaseActivatedTrace extends TraceBase {
  category: 'composition.phase_activated';
  compositionId: string;
  phaseId: string;
  activatedNodes: string[];
  storyBeatQueued: boolean;
  voiceHint?: 'divine' | 'mortal';
  templateResolved: boolean;
}

/** Trace: phase story-beat template id not found in registry (fail-soft path) */
export interface CompositionStoryBeatTemplateMissingTrace extends TraceBase {
  category: 'composition.story_beat_template_missing';
  compositionId: string;
  phaseId: string;
  templateId: string;
}

/** Trace: a composition transitioned to failed status */
export interface CompositionFailedTrace extends TraceBase {
  category: 'composition.failed';
  compositionId: string;
  failingPhaseId?: string;
  reason: string;
}

/** Trace: phase predicate evaluation threw an error */
export interface CompositionPhaseEvalFailedTrace extends TraceBase {
  category: 'composition.phase_eval_failed';
  compositionId: string;
  phaseId: string;
  error: string;
}

// ─── Rival scheme traces (THR-66) ────────────────────────────────

/** Trace: a rival launched a multi-phase scheme. */
export interface RivalSchemeLaunchedTrace extends TraceBase {
  category: 'rival.scheme_launched';
  rivalId: string;
  compositionId: string;
  family: string;
  escalationTier: number;
  targetNodeId?: string;
}

/** Trace: a scheme phase activated and its concrete move fired. */
export interface RivalSchemePhaseAdvancedTrace extends TraceBase {
  category: 'rival.scheme_phase_advanced';
  rivalId: string;
  compositionId: string;
  phaseId: string;
  move: string;
  targetNodeId?: string;
}

/** Trace: the player countered a scheme (stalled it or failed it). */
export interface RivalSchemeCounteredTrace extends TraceBase {
  category: 'rival.scheme_countered';
  rivalId: string;
  compositionId: string;
  outcome: 'stalled' | 'failed';
  byActorId?: string;
}

/** Trace: a scheme ran all four phases to completion. */
export interface RivalSchemeCompletedTrace extends TraceBase {
  category: 'rival.scheme_completed';
  rivalId: string;
  compositionId: string;
}

/**
 * Trace (THR-829): a scheme's `materialize` move took hold at its target. The
 * graph-free attribution record — rivals are not graph nodes, so this (with the
 * composition's `sponsorRivalId`) replaces the never-bound `sponsors_scheme` edge.
 */
export interface RivalSchemeMaterializedTrace extends TraceBase {
  category: 'rival.scheme_materialized';
  rivalId: string;
  targetId: string;
  compositionId: string;
}

/**
 * Trace (THR-2185): a rival's temper toward the god moved — a scheme beat of its own,
 * the god breaking one of its schemes, or a quiet day's cooling.
 */
export interface RivalHostilityChangedTrace extends TraceBase {
  category: 'rival.hostility_changed';
  rivalId: string;
  from: number;
  to: number;
  cause: 'scheme' | 'countered' | 'rebuked' | 'cooled';
  placeId?: string;
}

/**
 * Trace (THR-2209): the god's Rebuke landed on a place a rival just pressed. The place
 * is tended until `heldUntil`; `pushed` is the primary-sphere push back (0 on a crooked
 * landing, or when the place was no longer that rival's last landing); the temper fields
 * are absent when no rival's temper was raised.
 */
export interface RivalRebukedTrace extends TraceBase {
  category: 'rival.rebuked';
  rivalId: string | null;
  placeId: string;
  band: string;
  heldUntil: number;
  pushed: number;
  temperBefore?: number;
  temperAfter?: number;
  /** THR-2255: what the Rebuke answered — a rival's landing or a Doom feeding. */
  targetKind?: 'rival' | 'doom';
}

// ─── Economic scheme family traces (THR-619) ─────────────────────

/** Trace: an economic scheme's `drain_stock` move soured a resource. */
export interface RivalSchemeStockDrainedTrace extends TraceBase {
  category: 'rival.scheme_stock_drained';
  rivalId: string;
  compositionId: string;
  targetNodeId: string;
  /** Which resource class was drained (the target's richest). */
  resourceId: string;
  quantityBefore: number;
  quantityAfter: number;
}

/**
 * Trace: an economic scheme's `sever_route` move cut trade conduits and blinded
 * the region (the Flow Web nervous-system coupling).
 */
export interface RivalSchemeRouteSeveredTrace extends TraceBase {
  category: 'rival.scheme_route_severed';
  rivalId: string;
  compositionId: string;
  targetNodeId: string;
  /** Trade partners whose `trades_with` conduit was cut. */
  severedPartnerIds: string[];
  /** Region whose intelligence went dark; absent when the target has no region. */
  region?: string;
  /** How many of the player's intelligence records lost reliability. */
  intelRecordsDegraded: number;
}

/**
 * Trace: a profane scheme's `contest_source` move opened a rival drain on one of
 * the player's essence sources (THR-621). The source flips to the `contested`
 * tier; the Defend leg is the counter.
 */
export interface RivalSchemeSourceContestedTrace extends TraceBase {
  category: 'rival.scheme_source_contested';
  rivalId: string;
  compositionId: string;
  /** Host node carrying the contested `essenceSource` bag. */
  targetNodeId: string;
  /** Source taxonomy row (`shrine`, `placeOfPower`, …). */
  sourceKind: string;
  /** Public tier the source held before the drain opened. */
  tierBefore: string;
  /** Essence per tick this drain redirects from the player at open. */
  drainPerTick: number;
}

/**
 * Trace: a profane scheme's `desecrate_source` move profaned a source the rival
 * had held for the whole arc (THR-621) — or found it warded and landed on
 * nothing, which is the Defend leg working.
 */
export interface RivalSchemeSourceDesecratedTrace extends TraceBase {
  category: 'rival.scheme_source_desecrated';
  rivalId: string;
  compositionId: string;
  targetNodeId: string;
  /** False when the player warded the source before the crack beat landed. */
  desecrated: boolean;
  /** Essence per tick now redirected from the player to this rival. */
  drainPerTick: number;
}

// ═══════════════════════════════════════════════════════════════════
// Notable Agenda Traces (THR-630)
// ═══════════════════════════════════════════════════════════════════

/** Trace: a notable launched a four-phase agenda on the composition runner. */
export interface NotableAgendaLaunchedTrace extends TraceBase {
  category: 'notable.agenda_launched';
  notableId: string;
  compositionId: string;
  family: string;
  prominence: number;
  targetNodeId?: string;
  /** THR-1654: true for the local roster (seeded settlement notables), false for leaders. */
  local?: boolean;
  /** THR-1654: which part of a local notable's own story the target came from. */
  targetSource?: 'quarrel' | 'quarrel_holding' | 'neighbour_place' | 'home';
}

/** Trace: an agenda phase activated and its concrete move fired. */
export interface NotableAgendaPhaseAdvancedTrace extends TraceBase {
  category: 'notable.agenda_phase_advanced';
  notableId: string;
  compositionId: string;
  phaseId: string;
  move: string;
  targetNodeId?: string;
}

/** Trace: the player countered an agenda (stalled it or failed it). */
export interface NotableAgendaCounteredTrace extends TraceBase {
  category: 'notable.agenda_countered';
  notableId: string;
  compositionId: string;
  outcome: 'stalled' | 'failed';
  byActorId?: string;
}

/** Trace: an agenda ran all four phases to completion. */
export interface NotableAgendaCompletedTrace extends TraceBase {
  category: 'notable.agenda_completed';
  notableId: string;
  compositionId: string;
}

/**
 * Trace: one aggregate roster-scan record per scan tick (never per-notable —
 * per-agent bursts flood the ring buffer).
 */
export interface NotableRosterScanTrace extends TraceBase {
  category: 'notable.roster_scan';
  candidatesScored: number;
  activeAgendas: number;
  launched: number;
  skippedThreaded: number;
  /** THR-1654: the local roster's share of the same scan (its own cap, its own slots). */
  localCandidatesScored?: number;
  localActiveAgendas?: number;
  localLaunched?: number;
}

// ═══════════════════════════════════════════════════════════════════
// Route Event Traces (THR-669)
// ═══════════════════════════════════════════════════════════════════

/** Trace: one aggregate route-event scan record per scan tick. */
export interface RouteEventScanTrace extends TraceBase {
  category: 'route_event_scan';
  routesScanned: number;
  eligibleRoutes: number;
  seedsPlanted: number;
}

/** Trace: a route event materialized into an encounter seed. */
export interface RouteEventSeededTrace extends TraceBase {
  category: 'route_event_seeded';
  routeEdgeId: string;
  eventKind: 'ambush' | 'toll' | 'embargo';
  templateId: string;
  targetAgentId: string;
}

/**
 * Trace: one aggregate army-supply scan (THR-626). One per scan tick regardless
 * of army count — per-army detail rides `supplyLines`, which stays small because
 * armies are faction-scale and few.
 */
export interface ArmySupplyScanTrace extends TraceBase {
  category: 'army_supply_scan';
  armiesScanned: number;
  cutOff: number;
  strained: number;
  starving: number;
  seedsPlanted: number;
  supplyLines: ReadonlyArray<{
    armyId: string;
    hostId: string | null;
    hops: number | null;
    threatened: boolean;
    throughput: number;
    supplyBefore: number;
    supplyAfter: number;
    tier: 'supplied' | 'strained' | 'starving';
    /** THR-1974 — the faction whose town feeds the army (own or its paying liege); null when cut off. */
    hostFactionId?: string | null;
  }>;
}

/** Trace: a starving-army anomaly materialized into an encounter seed (THR-626). */
export interface ArmySupplySeededTrace extends TraceBase {
  category: 'army_supply_seeded';
  armyId: string;
  anomaly: 'forage' | 'mutiny' | 'siege_lifted';
  templateId: string;
  targetAgentId: string;
  supplyTier: 'supplied' | 'strained' | 'starving';
}

// ═══════════════════════════════════════════════════════════════════
// Economic Power Traces (THR-617)
// ═══════════════════════════════════════════════════════════════════

/** Trace: a faction established or lost a resource monopoly. */
export interface MonopolyTransitionTrace extends TraceBase {
  category: 'monopoly_transition';
  factionId: string;
  resourceId: string;
  transition: 'established' | 'broken';
  controlFraction: number;
  /** THR-1955 — the region's anchor place (regional rule only). */
  anchorLocationId?: string;
  /** THR-1955 — false when `MONOPOLY_MIN_HOLD_DAYS` de-duplication kept the line out of the chronicle. */
  chronicled?: boolean;
}

/** Trace: one aggregate economic-power scan record per scan tick. */
export interface EconomicPowerScanTrace extends TraceBase {
  category: 'economic_power_scan';
  monopoliesHeld: number;
  established: number;
  broken: number;
  flowsDrifted: number;
  scarcityArcsActive: number;
  scarcityArcTransitions: number;
}

/** Trace: a scarcity arc opened, advanced a phase, or dissolved. */
export interface ScarcityArcPhaseTrace extends TraceBase {
  category: 'scarcity_arc_phase';
  locationId: string;
  resourceId: string;
  /** `spent` (THR-1919): held flashpoint long enough to free its arc slot. */
  phase: 'shortage' | 'hoarding' | 'unrest' | 'flashpoint' | 'recovered' | 'spent';
}

// ═══════════════════════════════════════════════════════════════════
// Encounter Foreshadowing Traces (THR-389)
// ═══════════════════════════════════════════════════════════════════

/** Trace: foreshadowing resolver ran for an (agentId, encounterId) pair */
export interface ForeshadowingResolutionTrace extends TraceBase {
  category: 'foreshadowing';
  agentId: string;
  encounterId: string;
  /** Variant IDs that satisfied all `when` predicates (empty in Phase 1). */
  variantsConsidered: string[];
  /** The variant picked, or null when the generic fallback was used. */
  variantPicked: string | null;
  signals: {
    intelligenceTier: 'unknown' | 'rumor' | 'briefed' | 'expert';
    topMotive: 'awareness' | 'visibility' | 'prereqs' | 'threat' | 'capability' | 'cooldown';
    dominantReach: ReachDomain;
  };
  interventionAttributionId: string | null;
  cacheHit: boolean;
  /** Populated only on resolver error (fail-soft path). */
  error?: string;
  /**
   * THR-631 Phase B: provenance of each composed clause when the receipt-driven
   * or composed-generic path rendered the prose, e.g.
   * ['knowledge:rumor', 'pull:ambition', 'expect:perilous/hedged'].
   */
  compositionKeys?: string[];
  /** THR-631 Phase B: the Motive Receipt consumed, or null on the generic path. */
  receipt?: MotiveReceipt | null;
}

// ═══════════════════════════════════════════════════════════════════
// Ascendant Self-Action Traces (THR-399)
// ═══════════════════════════════════════════════════════════════════

/** Trace: an ascendant self-action effect was applied */
export interface SelfActionTrace extends TraceBase {
  category: 'self_action';
  templateId: string;
  ascendantId: string;
  /** For Stillness: sphere that received essence, and how much. */
  essenceRegen?: { sphere: string; delta: number; newTotal: number };
  /** For Recede: the discount fraction stored as a buff. */
  discountStored?: number;
  /** For Focus: the tier boost stored as a buff. */
  tierBoostStored?: number;
  /** For Reveal: number of mortals affected on the avatar's hex. */
  mortalsAffected?: number;
  /** For Reveal: hex coordinates of the avatar. */
  revealHex?: { col: number; row: number };
}

/** Trace: Recede/Focus buff was consumed when the next non-self action fired (THR-416) */
export interface BuffConsumedTrace extends TraceBase {
  category: 'buff_consumed';
  ascendantId: string;
  /** Template ID of the action that consumed the buff. */
  consumingTemplateId: string;
  /** Discount fraction applied (0 if Recede was not active). */
  discountApplied: number;
  /** Tier boost applied (0 if Focus was not active). */
  tierBoostApplied: number;
  /** Essence cost after discount. */
  effectiveEssenceCost: number;
  /** Rarity tier after Focus boost. */
  effectiveRarityTier: number;
}

/** Trace: Survey people-layer prose band composed (THR-415) */
export interface SurveyProseComposedTrace extends TraceBase {
  category: 'revelation';
  type: 'survey_prose_composed';
  hexCol: number;
  hexRow: number;
  /** Mood bucket that fired, or 'none' if the hex had no location unrest data. */
  moodBucket: 'calm' | 'restless' | 'agitated' | 'boiling' | 'none';
  /** Number of factions that cleared SURVEY_FACTION_PRESENCE_MIN. */
  factionCount: number;
  /** Length of the composed prose band in characters; 0 means the TickEvent was skipped. */
  composedLength: number;
  /** Named mortals included in the people-layer clause (THR-440); 0 means the fallback fired. */
  namedMortalCount: number;
}

/** Trace: KPI snapshot emitted by CLI `kpi` command or `window.__DEBUG.getKpiReport()` (THR-457) */
export interface KpiSnapshotTrace extends TraceBase {
  category: 'kpi';
  report: import('../engine/kpi/gameplayKpi').GameplayKpiReport;
}

/**
 * Trace: one clue rumour sweep (THR-1506) — `phaseClueRumors`, every
 * `CLUE_RUMOR_INTERVAL_TICKS`. ONE aggregate entry per sweep, never one per
 * settlement; the per-clue detail is the `ruins.clue_discovered` trace that
 * `produceClueConsequence` emits for each spawned edge.
 */
export interface ClueRumorSweepTrace extends TraceBase {
  category: 'ruins.clue_rumor_sweep';
  /** Settlements that owned a rumour-bearing place and rolled. */
  rolled: number;
  /** Settlements whose roll passed. */
  passed: number;
  /** Clue edges written this sweep. */
  spawned: number;
  /** Passed, but no ruin within `CLUE_RUMOR_RUIN_RADIUS`. */
  suppressedNoRuin: number;
  /** Passed, but nobody in the settlement to hear it. */
  suppressedNoPool: number;
  /** Passed, but Narrative Gravity found no eligible recipient. */
  suppressedNoRecipient: number;
  /** Passed, but over `CLUE_RUMOR_MAX_PER_SWEEP`. */
  capped: number;
  /** Spawned clues by `ClueSource`. */
  bySource: Partial<Record<import('./knowledge').ClueSource, number>>;
}

/**
 * Trace: a held lead changed precision (THR-1663, seeded things stay alive S2/S3).
 * S2 writes `via: 'survey'` — a survey of a site the surveyor already holds a lead
 * on raises the lead instead of refusing. `visit` / `missed_visit` are S3's.
 */
export interface ClueSharpenedTrace extends TraceBase {
  category: 'ruins.clue_sharpened';
  knowerId: string;
  targetRuinId: string;
  from: import('./knowledge').CluePrecision;
  to: import('./knowledge').CluePrecision | 'cold';
  via: 'survey' | 'visit' | 'missed_visit';
  band?: StepOutcome;
}

/**
 * Trace: a spent lead became a known place (THR-1702). Emitted by `phaseClueDecay` when a
 * `located` lead sits on a site no delve can ever enter: the holder's `knows_of` edge is
 * created or stamped with `foundTick`, and the lead is removed.
 */
export interface LeadFoundTrace extends TraceBase {
  category: 'ruins.lead_found';
  knowerId: string;
  /** Same key the other `ruins.clue_*` traces use. */
  targetRuinId: string;
  /** `locationClassOf` the site (`'wonder'` | `'ruin'` | …), `'unknown'` when unclassed. */
  siteClass: string;
  knowsOf: 'created' | 'stamped';
  /** tick − the lead's `discoveredTick`. */
  heldTicks: number;
}

/** Emitted by branchingCurator.ts when a branching template's score is boosted (THR-452). */
export interface BranchingCuratorNudgeTrace extends TraceBase {
  category: 'branching_curator_nudge';
  agentId: string;
  templateId: string;
  /** Multiplier applied to the template's finalScore. */
  weight: number;
  cooldownTicks: number;
  /** THR-603: doom-phase generosity multiplier folded into `weight` this tick (1.0 = neutral). */
  curationPhaseMultiplier?: number;
}

/** Full resolution input payload emitted at every NPC action resolution (THR-451 Phase A). */
export interface ResolutionInputTrace extends TraceBase {
  category: 'resolution.input';
  actorId: string;
  templateId: string;
  scale: ActionScale;
  /**
   * THR-1578: the reach the step rolled on (a fight step's card reach when it moved
   * the clash). Absent only for a step with no reach. Lets a measurement read the
   * roller's raw score directly instead of inverting the capability sigmoid.
   */
  reach?: ReachDomain;
  capability: number;
  /** Post-normalization, post-scale-offset difficulty fed to the resolver. */
  difficulty: number;
  /** Pre-scale-offset difficulty (after intel adjustment). */
  rawDifficulty: number;
  /** SCALE_DIFFICULTY_OFFSETS[scale] that was applied. */
  scaleOffsetApplied: number;
  sphereFactor: number;
  actionModifiers: number;
  /**
   * THR-1535: the standing-modifier share of `actionModifiers` (items, conditions,
   * the effect family, terrain, place conditions, sphere alignment). Absent when 0,
   * and on a fight step, whose standing rides its fight named terms instead.
   */
  standingModifiers?: number;
  influenceNudge: number;
  /** Effective probability after all floor adjustments. */
  probability: number;
  /** True if difficulty-cap floor fired (capable actors where cap ≥ scaleMinP). */
  scaleFloorApplied: boolean;
  /** True if probability post-process floor fired (incapable actors where cap < scaleMinP). */
  probabilityFloorApplied: boolean;
  roll: number;
  /** Final outcome after probability floor + scale-gated crit-failure downgrade. */
  outcome: OutcomeType;
  /**
   * THR-571: Raw resolver outcome BEFORE any floor upgrade or scale severity mapping.
   * Makes the exact outcome-ladder erasure the floor/gate used to perform observable forever.
   */
  rawOutcome?: OutcomeType;
  /** THR-571: Whether the raw roll classified as a critical (doubles) outcome, pre-erasure. */
  critClassification?: 'critical_success' | 'critical_failure' | 'none';
  /**
   * THR-571: True when the probability floor rewrote a sub-floor failure/critical_failure
   * into a floored success band (now success_at_cost, was 'success'). Distinct from
   * probabilityFloorApplied, which only reports that P itself was raised to the floor.
   */
  floorUpgradeApplied?: boolean;
  /**
   * THR-728: True when the player safety floor rewrote a player cast's
   * failure/critical_failure into success_at_cost. Stacked after, and kept
   * distinct from, `floorUpgradeApplied` — that one reports an incapable actor
   * scraping through the scale floor, this one reports that a paid divine cast
   * cannot outright fail. Absent/false for every NPC resolution.
   */
  playerFloorApplied?: boolean;
  /**
   * THR-74: the company this step was resolved for, when the actor belongs to
   * one and the template is group-eligible. Present → `capability` above is the
   * *acting member's* capability, not the nominal actor's, and `actionModifiers`
   * includes the company's assist + cohesion bonus. Absent → an ordinary
   * individual resolution, unchanged.
   */
  groupId?: string;
  /** THR-74: the member substituted in for this step's reach. */
  actingMemberId?: string;
  /** THR-74: how many companions cleared the assist tier gate. */
  groupAssistCount?: number;
  /** THR-74: assist + cohesion bonus folded into `actionModifiers`. */
  groupBonus?: number;
}

// ─── THR-456: Event Feed Hygiene trace types ──────────────────────────────────

/** Trace: same-hex same-tick agent_encounter cluster collapsed into one event */
export interface ChronicleAggregatedTrace extends TraceBase {
  category: 'chronicle.aggregated';
  hexCoords: { col: number; row: number };
  memberCount: number;
  memberIds: string[];
  phraseId: string;
}

/**
 * Trace: a growth line the Chronicle left out because the god holds no thread
 * to the actor (THR-1986). Only skips are traced; an admitted entry is its own
 * record.
 */
/** Trace: this tick's alerts kept in the Chronicle, exempted, or left out as unthreaded (THR-1896). */
export interface ChronicleAlertIntakeTrace extends TraceBase {
  category: 'chronicle.intake.alert';
  writtenIds: string[];
  exemptIds: string[];
  suppressedIds: string[];
  unseenIds: string[];
}

export interface ChronicleIntakeSkippedTrace extends TraceBase {
  category: 'chronicle.intake.skipped';
  eventId: string;
  eventType: 'tier_promotion' | 'agent_action_resolved' | 'rarity_graduation';
  actorId: string;
  reason: 'not_threaded';
}

/** Trace: phonetic name candidate rejected by constraint (length/syllables/consonants/vowels/repeats) */
export interface NamingConstrainedRejectTrace extends TraceBase {
  category: 'naming.constrained_reject';
  cultureId: string;
  rejectedCandidate: string;
  reason: 'length' | 'syllables' | 'consonants' | 'vowels' | 'repeats' | 'sound';
  attempt: number;
}

/** Trace: all naming paths exhausted; using fixed canon fallback */
export interface NamingFatalFallbackTrace extends TraceBase {
  category: 'naming.fatal_fallback';
  cultureId: string;
  fallbackName: string;
}

/** Trace: phrase skipped in repetition guard; using least-recently-used alternative */
export interface ProseRepetitionSkipTrace extends TraceBase {
  category: 'prose.repetition_skip';
  phraseId: string;
  lastUseTick: number;
}

/** Trace: event aggregation threw; raw events returned unchanged */
export interface ChronicleAggregateFailedTrace extends TraceBase {
  category: 'chronicle.aggregate_failed';
  errorMessage: string;
}

/** Trace: doom identity milestone threshold crossed for the first time (THR-293) */
export interface MilestoneTriggeredTrace extends TraceBase {
  category: 'doom_milestone';
  archetype: import('./doomClock').DoomClockArchetype;
  label: string;
  threshold: number;
  progress: number;
}

/** Trace: enrichProse selected a band-flavored phrase for {outcome_phrase} or {q_flavor} (THR-460) */
export interface OutcomeBandProseSelectedTrace extends TraceBase {
  category: 'outcome_band_prose_selected';
  /** The outcome band that drove the selection (e.g. 'surge', 'catastrophe'). */
  band: string;
  /** The phraseId that was chosen from the pool. */
  phraseId: string;
  /** Which placeholder table was used. */
  phraseTable: 'outcome_phrase' | 'q_flavor';
}

/**
 * Trace: enrichProse resolved the reserved `{frag:place_fact}` slot (THR-1635) — which
 * culture custom or sphere fact an encounter opening stated, or why it stated none.
 * One per enrichProse call that carries the slot; nothing while tracing is disabled.
 */
export interface OpeningColorationBoundTrace extends TraceBase {
  category: 'opening_coloration_bound';
  agentId: string;
  templateId: string;
  reach: string | null;
  placeLocationId: string | null;
  kind: 'culture' | 'sphere' | 'none';
  /** 'culture', 'sphere', 'no_place', 'no_culture', 'unknown_foundation',
   *  'culture_cell_unauthored', 'sphere_below_share', 'sphere_cell_unauthored', 'no_reach'. */
  reason: string;
  foundation?: string;
  cultureId?: string;
  variant?: number;
  dominantSphere?: string;
  sphereShare?: number;
}

/**
 * Trace: the worldgen past pass ran (THR-1631 S1) — what it wrote and every miss by id.
 * Exactly one per world, at tick 0; nothing while tracing is disabled.
 */
export interface WorldPastSeededTrace extends TraceBase {
  category: 'world_past_seeded';
  events: { elderWar: 0 | 1; livingWars: number };
  foundedSettlements: number;
  dead: { founder: number; fallen_commander: number; wonder_finder: number };
  descent: { mortals: number; candidates: number; byCulture: Record<string, number> };
  misses: {
    elderWar?: 'fewer_than_two_empires_with_battlefields';
    warsWithoutBurnedTown: string[];
    realmPairsAvailable: number;
  };
  /** S3 (THR-1657): past-minted ambitions, and every source skipped with its reason. */
  ambitions?: {
    minted: Array<{ actorId: string; templateId: string; sourceId: string; culpritId?: string; kinOfId?: string }>;
    skipped: Array<{ sourceId: string; templateId: string; reason: string }>;
  };
  durationMs: number;
}

/** Trace: camera center decision for interaction-gated follow mode (THR-463). */
export interface CameraCenterTrace extends TraceBase {
  category: 'camera_center';
  agentId: string;
  hexCol: number;
  hexRow: number;
  centered: boolean;
  reason: 'pending_encounter' | 'populated_arrival' | 'suppressed';
}

// ─── Companies — the group layer (THR-74) ────────────────────────────

/**
 * Trace: aggregate summary of `phaseGroups`, emitted **once per tick**.
 *
 * `phaseGroups` walks every active company, so per-company traces would flood the
 * ring buffer and evict semantic traces (the all-agents-phase rule). Per-company
 * detail belongs in `getGroups()` / the Companies tab, not here.
 */
export interface GroupPhaseTrace extends TraceBase {
  category: 'group_phase';
  /** Active companies at the start of the phase. */
  activeGroups: number;
  /** Companies that chose and applied a destination this tick. */
  movesExecuted: number;
  /** Dissent registrations across all companies this tick. */
  dissents: number;
  cohesionDeltasApplied: number;
  /** Members who evaluated leaving (whether or not they left). */
  leaveDecisions: number;
  /** Colocated candidate sets examined by the formation scan. */
  formationCandidateSets: number;
  /** Threaded companies that crossed below the fray line and fired an authored moment this tick. */
  frayMomentsFired: number;
  /** Threaded companies whose founding fired a Seeking Companions moment this tick. */
  seekingMomentsFired: number;
  /** Companies re-formed under an open Reunite window this tick (THR-732). */
  reunionMomentsFired: number;
  /** Reunite windows that closed unanswered this tick (THR-732). */
  reunionLapsesFired: number;
}

/** Trace: a company came into being. Event-scale — rare, one per formation. */
export interface GroupFormedTrace extends TraceBase {
  category: 'group_formed';
  groupId: string;
  groupType: 'party' | 'squad' | 'faction_band';
  name: string;
  memberIds: string[];
  /** Mirrors `GroupFormationCause` (groupQueries.ts) — kept inline to avoid a types→engine import. */
  cause: 'systemic' | 'seeking_companions' | 'draw_together' | 'band_spawn' | 'reunite' | 'raised_warband';
  startingCohesion: number;
}

/**
 * Trace: a faction fielded an NPC band (THR-731). Event-scale — rare, one per
 * spawn, same class as `group_formed` (which also fires for the band's node).
 * This carries the *why*: which faction, in which role, answering what.
 */
export interface BandSpawnedTrace extends TraceBase {
  category: 'band_spawned';
  groupId: string;
  groupName: string;
  factionId: string;
  factionName: string;
  bandRole: 'raider' | 'defender';
  memberIds: string[];
  /** Members the faction still holds in reserve after fielding this band. */
  membersRemaining: number;
}

/**
 * Trace: a company and a band resolved as one contested pair (THR-731).
 *
 * Event-scale — one per engagement, not per tick. Carries both group ids and every
 * consequence applied, so "why did that company lose someone?" is answerable from
 * the trace alone without replaying the resolution.
 */
export interface GroupContestedTrace extends TraceBase {
  category: 'group_contested';
  initiatorActionId: string;
  /** Synthetic — the band's counter never enters `state.unifiedActions`. */
  counterActionId: string;
  initiatorGroupId: string;
  bandGroupId: string;
  verdict: 'initiator_won' | 'band_won' | 'mutual_failure';
  /** Absent on `mutual_failure`: nobody won, so nobody is the winner. */
  winnerGroupId?: string;
  loserGroupId?: string;
  winnerCohesionDelta: number;
  loserCohesionDelta: number;
  /** Set only when a decisive loss killed a member. */
  casualtyId?: string;
  /** False when the two groups already carried a standing rivalry. */
  grudgeWritten: boolean;
}

/** Trace: a company ended. The node persists as `disbanded` history. */
export interface GroupDissolvedTrace extends TraceBase {
  category: 'group_dissolved';
  groupId: string;
  reason: 'cohesion_floor' | 'goal_complete' | 'leader_death' | 'betrayal' | 'undersize';
  finalCohesion: number;
  ticksActive: number;
}

// ─── Companions (THR-1096) ──────────────────────────────────────

/** Trace: a companion joined a bearer's side. Raw contributions, never banded. */
export interface CompanionJoinedTrace extends TraceBase {
  category: 'companion_joined';
  bearerId: string;
  companionId: string;
  companionName: string;
  templateId: string;
  /** Encounter or action id that brought them. */
  source: string;
  /** Raw capability points — traces keep numbers. */
  contributions: Record<string, number>;
  /** Present for contracted companions only. */
  ticksRemaining?: number | null;
}

/** Trace: an agreement edge was removed because its term ran out (THR-1999). */
export interface AgreementExpiredTrace extends TraceBase {
  category: 'agreement_expired';
  edgeId: string;
  sourceId: string;
  targetId: string;
  agreementType: string | undefined;
  acquiredTick: number | undefined;
  /** The full term as written; the agreement ended at acquiredTick + term. */
  term: number | null | undefined;
}

/** Trace: a debt edge was removed before its term because it was paid or written off (THR-2023). */
export interface AgreementSettledTrace extends TraceBase {
  category: 'agreement_settled';
  edgeId: string;
  debtorId: string;
  creditorId: string;
  settlement: 'paid' | 'written_off';
  acquiredTick: number | undefined;
  /** The debtor's actual Means change (0 when written off, Means is off, or the debtor is gone). */
  meansDelta: number;
  /** The encounter whose band settled it. */
  templateId?: string;
}

/** Trace: a debt_settle effect found nothing to settle (THR-2023). */
export interface DebtSettleNoopTrace extends TraceBase {
  category: 'debt_settle_noop';
  creditorId: string | null;
  debtorId?: string;
  reason: 'no_debt_owed' | 'creditor_unbound' | 'disabled';
  templateId?: string;
}

/** Trace: a companion left. Never silent — every departure has a named reason. */
export interface CompanionDepartedTrace extends TraceBase {
  category: 'companion_departed';
  bearerId: string;
  companionId: string;
  companionName: string;
  templateId: string;
  reason: 'contract_ended' | 'lured_away' | 'story' | 'bearer_missing';
  /** Ticks the companion spent at the bearer's side. */
  ticksAccompanied: number;
}
