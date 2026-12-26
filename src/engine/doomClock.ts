/**
 * Doom Clock Engine — thematic run timer with escalation stages and authored doom cards.
 *
 * The doom clock provides time pressure, world-shaping escalations, and a final climax window.
 */
import type {
  DoomClockArchetype,
  DoomClockDefinition,
  DoomClockStage,
  DoomClockState,
  DoomEscalationEvent,
} from '../types/doomClock';
import type { SphereName } from '../types/index';
import { DEFAULT_THRESHOLDS, ARCHETYPE_STAGE_NAMES } from '../data/doom-content';
import {
  DOOM_CARD_AGENT_TARGET_COUNT,
  DOOM_CARD_HEX_DELTA,
  DOOM_CARD_HEX_TARGET_COUNT,
  DOOM_CARD_LOCATION_TARGET_COUNT,
  DOOM_CARD_PRESSURE_MAGNITUDE,
  DOOM_CARD_PROSPERITY_DELTA,
  DOOM_CARD_UNREST_DELTA,
  DOOM_MIN_RUN_TICKS_AFTER_BOND,
  DOOM_RATE_FLOOR,
  RIVAL_GRACE_TICKS_AFTER_BOND,
} from '../data/game-config';

// ─── PRNG ───────────────────────────────────────────────────────

function mulberry32(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ─── Doom Card Authoring ────────────────────────────────────────

type CardBlueprint = Omit<DoomEscalationEvent, 'id' | 'narrativeHook'> & {
  key: string;
};

const ARCHETYPE_CARD_SPHERES: Record<DoomClockArchetype, SphereName> = {
  breach: 'entropy',
  convergence: 'force',
  changing: 'chaos',
  sundering: 'force',
  failing: 'time',
  ascension: 'spirit',
  reckoning: 'mind',
};

const DOOM_CARD_BLUEPRINTS: Record<
  DoomClockArchetype,
  [
    CardBlueprint,
    CardBlueprint,
    CardBlueprint,
    CardBlueprint,
    CardBlueprint[],
  ]
> = {
  breach: [
    // Stage 1 is "Strange Whispers" and stage 2 "Reality Cracks": the whispers card
    // leads and the rifts follow, so the stage-two popup no longer titles a card
    // about whispers "Reality Cracks" (agent players, 2026-12-14).
    {
      key: 'borrowed_voices',
      title: 'Borrowed Voices',
      description: 'People in several towns hear a dead relative calling from the well. Neighbors have stopped trusting what they hear.',
      effectType: 'location_unrest',
      targetKind: 'settlements',
      targetCount: DOOM_CARD_LOCATION_TARGET_COUNT,
      magnitude: DOOM_CARD_UNREST_DELTA,
      effectSummary: 'Unrest rises in several towns.',
    },
    {
      key: 'hairline_rifts',
      title: 'Hairline Rifts',
      description: 'Thin cracks have opened in the air above some fields. The grass under them goes black.',
      effectType: 'hex_corruption',
      targetKind: 'random_hexes',
      targetCount: DOOM_CARD_HEX_TARGET_COUNT,
      magnitude: DOOM_CARD_HEX_DELTA,
      effectSummary: 'Several hexes are corrupted.',
    },
    {
      key: 'barrier_thinning',
      title: 'The Wards Go Out',
      description: 'Old ward stones have gone dark, and nobody alive knows how to light them.',
      effectType: 'hex_divine_drain',
      targetKind: 'random_hexes',
      targetCount: DOOM_CARD_HEX_TARGET_COUNT,
      magnitude: DOOM_CARD_HEX_DELTA,
      effectSummary: 'Divine influence drains from several hexes.',
    },
    {
      key: 'incursion_lines',
      title: 'Things Come Through',
      description: 'Things that do not belong here come through every night. Farmers sleep behind town walls, and nobody works the fields.',
      effectType: 'prosperity_shock',
      targetKind: 'settlements',
      targetCount: DOOM_CARD_LOCATION_TARGET_COUNT,
      magnitude: DOOM_CARD_PROSPERITY_DELTA,
      effectSummary: 'Several towns lose prosperity.',
    },
    [
      {
        key: 'open_gate',
        title: 'The Gate Opens',
        description: 'One of the cracks is now as wide as a barn door. Something is holding it open from the other side.',
        effectType: 'hex_corruption',
        targetKind: 'random_hexes',
        targetCount: DOOM_CARD_HEX_TARGET_COUNT + 2,
        magnitude: DOOM_CARD_HEX_DELTA,
        effectSummary: 'Several hexes are corrupted.',
      },
      {
        key: 'panic_of_realms',
        title: 'Nobody Sleeps',
        description: 'Whole towns are awake at night with every lamp lit. Fights break out over oil.',
        effectType: 'location_unrest',
        targetKind: 'settlements',
        targetCount: DOOM_CARD_LOCATION_TARGET_COUNT + 1,
        magnitude: DOOM_CARD_UNREST_DELTA,
        effectSummary: 'Unrest rises in several towns.',
      },
      {
        key: 'shattered_warding',
        title: 'The Last Wards Break',
        description: 'The wards that still held have cracked from top to bottom, all in one night.',
        effectType: 'hex_divine_drain',
        targetKind: 'random_hexes',
        targetCount: DOOM_CARD_HEX_TARGET_COUNT + 2,
        magnitude: DOOM_CARD_HEX_DELTA,
        effectSummary: 'Divine influence drains from several hexes.',
      },
    ],
  ],
  convergence: [
    {
      key: 'drawn_inward',
      title: 'The Same Way',
      description: 'Traders, soldiers and pilgrims have all begun to travel the same way. None of them can say why.',
      effectType: 'prosperity_shock',
      targetKind: 'prosperous_settlements',
      targetCount: DOOM_CARD_LOCATION_TARGET_COUNT,
      magnitude: DOOM_CARD_PROSPERITY_DELTA,
      effectSummary: 'Several of the richest towns lose prosperity.',
    },
    {
      key: 'pressure_front',
      title: 'Stones Roll Uphill',
      description: 'Loose stones roll toward the same far point, uphill if they have to. Doors on that side will not stay shut.',
      effectType: 'location_pressure',
      targetKind: 'all_locations',
      targetCount: 0,
      magnitude: DOOM_CARD_PRESSURE_MAGNITUDE,
      sphere: 'force',
      effectSummary: 'Force grows stronger in every place.',
    },
    {
      key: 'crowding_of_fates',
      title: 'No Room Left',
      description: 'Towns on the way are full of strangers. There are people sleeping on the stairs and prophets on every corner.',
      effectType: 'location_unrest',
      targetKind: 'settlements',
      targetCount: DOOM_CARD_LOCATION_TARGET_COUNT,
      magnitude: DOOM_CARD_UNREST_DELTA,
      effectSummary: 'Unrest rises in several towns.',
    },
    {
      key: 'narrowing_world',
      title: 'Empty Villages',
      description: 'Villages at the edge of the land stand empty, with the shrine lamps burned out.',
      effectType: 'hex_divine_drain',
      targetKind: 'random_hexes',
      targetCount: DOOM_CARD_HEX_TARGET_COUNT,
      magnitude: DOOM_CARD_HEX_DELTA,
      effectSummary: 'Divine influence drains from several hexes.',
    },
    [
      {
        key: 'singularity',
        title: 'Everyone Walks',
        description: 'Whole towns get up one morning and start to walk. Those who stay fight over what was left behind.',
        effectType: 'location_unrest',
        targetKind: 'settlements',
        targetCount: DOOM_CARD_LOCATION_TARGET_COUNT + 1,
        magnitude: DOOM_CARD_UNREST_DELTA,
        effectSummary: 'Unrest rises in several towns.',
      },
      {
        key: 'crushing_pull',
        title: 'Shops Without Owners',
        description: 'In the rich towns the shops are open and full, and there is nobody behind the counter.',
        effectType: 'prosperity_shock',
        targetKind: 'prosperous_settlements',
        targetCount: DOOM_CARD_LOCATION_TARGET_COUNT + 1,
        magnitude: DOOM_CARD_PROSPERITY_DELTA,
        effectSummary: 'Several of the richest towns lose prosperity.',
      },
      {
        key: 'world_knot',
        title: 'The Pull',
        description: 'Bridges lean, wells run sideways, and a dropped cup does not fall straight down.',
        effectType: 'location_pressure',
        targetKind: 'all_locations',
        targetCount: 0,
        magnitude: DOOM_CARD_PRESSURE_MAGNITUDE + 1,
        sphere: 'force',
        effectSummary: 'Force grows stronger in every place.',
      },
    ],
  ],
  changing: [
    {
      key: 'new_pattern',
      title: 'Things Work Differently',
      description: 'Bread rises without yeast in one town and will not rise at all in the next. Old remedies have begun to do something else.',
      effectType: 'location_pressure',
      targetKind: 'all_locations',
      targetCount: 0,
      magnitude: DOOM_CARD_PRESSURE_MAGNITUDE,
      sphere: 'chaos',
      effectSummary: 'Chaos grows stronger in every place.',
    },
    {
      key: 'civic_dissonance',
      title: 'Two Calendars',
      description: 'Half of the town keeps the old days and half keeps the new ones. They no longer agree on when the market is.',
      effectType: 'location_unrest',
      targetKind: 'settlements',
      targetCount: DOOM_CARD_LOCATION_TARGET_COUNT,
      magnitude: DOOM_CARD_UNREST_DELTA,
      effectSummary: 'Unrest rises in several towns.',
    },
    {
      key: 'shed_skin',
      title: 'Fields Change Overnight',
      description: 'Some fields have come up in a crop that nobody planted. Others have come up in nothing.',
      effectType: 'hex_corruption',
      targetKind: 'random_hexes',
      targetCount: DOOM_CARD_HEX_TARGET_COUNT,
      magnitude: DOOM_CARD_HEX_DELTA,
      effectSummary: 'Several hexes are corrupted.',
    },
    {
      key: 'dislocated_labor',
      title: 'Trades Nobody Needs',
      description: 'Iron no longer holds an edge in some towns, and the smiths are out of work. They will not be the last.',
      effectType: 'prosperity_shock',
      targetKind: 'prosperous_settlements',
      targetCount: DOOM_CARD_LOCATION_TARGET_COUNT,
      magnitude: DOOM_CARD_PROSPERITY_DELTA,
      effectSummary: 'Several of the richest towns lose prosperity.',
    },
    [
      {
        key: 'the_replacement',
        title: 'The New Rules',
        description: 'Water boils cold and shadows point the wrong way. By the end of the week, children think that it is normal.',
        effectType: 'location_pressure',
        targetKind: 'all_locations',
        targetCount: 0,
        magnitude: DOOM_CARD_PRESSURE_MAGNITUDE + 1,
        sphere: 'chaos',
        effectSummary: 'Chaos grows stronger in every place.',
      },
      {
        key: 'mass_unmaking_of_custom',
        title: 'Oaths Stop Holding',
        description: 'Marriages, contracts and oaths of service are all said to be over. Many people act on it the same day.',
        effectType: 'location_unrest',
        targetKind: 'settlements',
        targetCount: DOOM_CARD_LOCATION_TARGET_COUNT + 1,
        magnitude: DOOM_CARD_UNREST_DELTA,
        effectSummary: 'Unrest rises in several towns.',
      },
      {
        key: 'broken_economies',
        title: 'Coin Is Worth Nothing',
        description: 'The markets have stopped taking coin, and have not agreed on what to take instead.',
        effectType: 'prosperity_shock',
        targetKind: 'prosperous_settlements',
        targetCount: DOOM_CARD_LOCATION_TARGET_COUNT + 1,
        magnitude: DOOM_CARD_PROSPERITY_DELTA,
        effectSummary: 'Several of the richest towns lose prosperity.',
      },
    ],
  ],
  sundering: [
    {
      key: 'fault_lines',
      title: 'Fault Lines',
      description: 'Cracks have opened under roads, walls and fields. Some can be stepped over.',
      effectType: 'hex_corruption',
      targetKind: 'random_hexes',
      targetCount: DOOM_CARD_HEX_TARGET_COUNT,
      magnitude: DOOM_CARD_HEX_DELTA,
      effectSummary: 'Several hexes are corrupted.',
    },
    {
      key: 'route_collapse',
      title: 'Roads Drop Away',
      description: 'Whole stretches of road have fallen in. Carts go the long way round, or do not go.',
      effectType: 'prosperity_shock',
      targetKind: 'settlements',
      targetCount: DOOM_CARD_LOCATION_TARGET_COUNT,
      magnitude: DOOM_CARD_PROSPERITY_DELTA,
      effectSummary: 'Several towns lose prosperity.',
    },
    {
      key: 'splintering_will',
      title: 'Nobody in Charge',
      description: 'The ground shook during the council meeting, and the council left. The town has noticed that they were first out.',
      effectType: 'location_unrest',
      targetKind: 'settlements',
      targetCount: DOOM_CARD_LOCATION_TARGET_COUNT,
      magnitude: DOOM_CARD_UNREST_DELTA,
      effectSummary: 'Unrest rises in several towns.',
    },
    {
      key: 'severed_wardpaths',
      title: 'Shrines Split in Two',
      description: 'The cracks run straight through shrines and ward stones, and what they guarded is no longer guarded.',
      effectType: 'hex_divine_drain',
      targetKind: 'random_hexes',
      targetCount: DOOM_CARD_HEX_TARGET_COUNT,
      magnitude: DOOM_CARD_HEX_DELTA,
      effectSummary: 'Divine influence drains from several hexes.',
    },
    [
      {
        key: 'great_break',
        title: 'The Great Break',
        description: 'All of the cracks have widened at once. In places the other side can no longer be seen.',
        effectType: 'hex_corruption',
        targetKind: 'random_hexes',
        targetCount: DOOM_CARD_HEX_TARGET_COUNT + 2,
        magnitude: DOOM_CARD_HEX_DELTA,
        effectSummary: 'Several hexes are corrupted.',
      },
      {
        key: 'shattered_supply',
        title: 'Nothing Arrives',
        description: 'No carts have come in for a month. Towns are eating their seed corn.',
        effectType: 'prosperity_shock',
        targetKind: 'settlements',
        targetCount: DOOM_CARD_LOCATION_TARGET_COUNT + 1,
        magnitude: DOOM_CARD_PROSPERITY_DELTA,
        effectSummary: 'Several towns lose prosperity.',
      },
      {
        key: 'falling_citadels',
        title: 'Walls Come Down',
        description: 'The strongest walls in the land have fallen over. Nobody was attacking them.',
        effectType: 'location_unrest',
        targetKind: 'settlements',
        targetCount: DOOM_CARD_LOCATION_TARGET_COUNT + 1,
        magnitude: DOOM_CARD_UNREST_DELTA,
        effectSummary: 'Unrest rises in several towns.',
      },
    ],
  ],
  failing: [
    {
      key: 'waning_core',
      title: 'Fires Burn Low',
      description: 'Fires give less heat than they did, and blessings wear off by evening.',
      effectType: 'hex_divine_drain',
      targetKind: 'random_hexes',
      targetCount: DOOM_CARD_HEX_TARGET_COUNT,
      magnitude: DOOM_CARD_HEX_DELTA,
      effectSummary: 'Divine influence drains from several hexes.',
    },
    {
      key: 'slow_hunger',
      title: 'Thin Harvest',
      description: 'The fields were sown and tended as they always are, and gave half.',
      effectType: 'prosperity_shock',
      targetKind: 'settlements',
      targetCount: DOOM_CARD_LOCATION_TARGET_COUNT,
      magnitude: DOOM_CARD_PROSPERITY_DELTA,
      effectSummary: 'Several towns lose prosperity.',
    },
    {
      key: 'weariness_of_peoples',
      title: 'Short Tempers',
      description: 'Everybody is tired, and sleep does not help. People quarrel over nothing.',
      effectType: 'location_unrest',
      targetKind: 'settlements',
      targetCount: DOOM_CARD_LOCATION_TARGET_COUNT,
      magnitude: DOOM_CARD_UNREST_DELTA,
      effectSummary: 'Unrest rises in several towns.',
    },
    {
      key: 'unheld_edges',
      title: 'The Edges Go First',
      description: 'The outlying fields have gone gray and soft underfoot. Animals will not cross them.',
      effectType: 'hex_corruption',
      targetKind: 'random_hexes',
      targetCount: DOOM_CARD_HEX_TARGET_COUNT,
      magnitude: DOOM_CARD_HEX_DELTA,
      effectSummary: 'Several hexes are corrupted.',
    },
    [
      {
        key: 'systemic_collapse',
        title: 'The Granaries Are Empty',
        description: 'Several towns have opened their winter stores, and found dust in the sacks.',
        effectType: 'prosperity_shock',
        targetKind: 'settlements',
        targetCount: DOOM_CARD_LOCATION_TARGET_COUNT + 1,
        magnitude: DOOM_CARD_PROSPERITY_DELTA,
        effectSummary: 'Several towns lose prosperity.',
      },
      {
        key: 'dying_wards',
        title: 'The Lamps Go Out',
        description: 'Shrine lamps that have burned for a hundred years went out in one night.',
        effectType: 'hex_divine_drain',
        targetKind: 'random_hexes',
        targetCount: DOOM_CARD_HEX_TARGET_COUNT + 2,
        magnitude: DOOM_CARD_HEX_DELTA,
        effectSummary: 'Divine influence drains from several hexes.',
      },
      {
        key: 'slow_riot',
        title: 'Bread Riots',
        description: 'People have waited in line all day for bread and been told that there is none. They have broken down the door to see.',
        effectType: 'location_unrest',
        targetKind: 'settlements',
        targetCount: DOOM_CARD_LOCATION_TARGET_COUNT + 1,
        magnitude: DOOM_CARD_UNREST_DELTA,
        effectSummary: 'Unrest rises in several towns.',
      },
    ],
  ],
  ascension: [
    {
      key: 'distant_radiance',
      title: 'A Light in the Hills',
      description: 'Somebody is on the way to becoming a god. Your mortals can see the light of it with their eyes shut.',
      effectType: 'agent_pressure',
      targetKind: 'threaded_agents',
      targetCount: DOOM_CARD_AGENT_TARGET_COUNT,
      magnitude: DOOM_CARD_PRESSURE_MAGNITUDE,
      sphere: 'spirit',
      effectSummary: 'Your mortals are put under strain.',
    },
    {
      key: 'courts_tremble',
      title: 'Kneel or Run',
      description: 'A new god is coming, and the towns cannot agree whether to kneel or run. Some have started fighting over it.',
      effectType: 'location_unrest',
      targetKind: 'settlements',
      targetCount: DOOM_CARD_LOCATION_TARGET_COUNT,
      magnitude: DOOM_CARD_UNREST_DELTA,
      effectSummary: 'Unrest rises in several towns.',
    },
    {
      key: 'pilgrim_drain',
      title: 'Shrines Left Empty',
      description: 'The pilgrims have all gone to look at the new god. The small shrines are locked.',
      effectType: 'hex_divine_drain',
      targetKind: 'random_hexes',
      targetCount: DOOM_CARD_HEX_TARGET_COUNT,
      magnitude: DOOM_CARD_HEX_DELTA,
      effectSummary: 'Divine influence drains from several hexes.',
    },
    {
      key: 'tribute_and_fear',
      title: 'Tribute',
      description: 'Rich towns are sending gold to the one who will be a god. They would like to be remembered kindly.',
      effectType: 'prosperity_shock',
      targetKind: 'prosperous_settlements',
      targetCount: DOOM_CARD_LOCATION_TARGET_COUNT,
      magnitude: DOOM_CARD_PROSPERITY_DELTA,
      effectSummary: 'Several of the richest towns lose prosperity.',
    },
    [
      {
        key: 'false_sunrise',
        title: 'A Second Sunrise',
        description: 'The sun came up twice this morning. Your mortals have been told whose doing it was, and that they should kneel.',
        effectType: 'agent_pressure',
        targetKind: 'threaded_agents',
        targetCount: DOOM_CARD_AGENT_TARGET_COUNT + 1,
        magnitude: DOOM_CARD_PRESSURE_MAGNITUDE + 1,
        sphere: 'spirit',
        effectSummary: 'Your mortals are put under strain.',
      },
      {
        key: 'mass_submission',
        title: 'Everyone Kneels',
        description: 'Towns have been given one day to swear to the new god. In some of them the vote was close.',
        effectType: 'location_unrest',
        targetKind: 'settlements',
        targetCount: DOOM_CARD_LOCATION_TARGET_COUNT + 1,
        magnitude: DOOM_CARD_UNREST_DELTA,
        effectSummary: 'Unrest rises in several towns.',
      },
      {
        key: 'hollowed_altars',
        title: 'Altars Go Cold',
        description: 'One by one the old altars have gone cold, and what was prayed into them has gone somewhere else.',
        effectType: 'hex_divine_drain',
        targetKind: 'random_hexes',
        targetCount: DOOM_CARD_HEX_TARGET_COUNT + 2,
        magnitude: DOOM_CARD_HEX_DELTA,
        effectSummary: 'Divine influence drains from several hexes.',
      },
    ],
  ],
  reckoning: [
    {
      key: 'old_ledgers',
      title: 'Old Ledgers',
      description: 'Somebody has nailed old account books to the doors of rich houses. The names in them are still in use.',
      effectType: 'location_unrest',
      targetKind: 'prosperous_settlements',
      targetCount: DOOM_CARD_LOCATION_TARGET_COUNT,
      magnitude: DOOM_CARD_UNREST_DELTA,
      effectSummary: 'Unrest rises in several towns.',
    },
    {
      key: 'collected_interest',
      title: 'Interest',
      description: 'Lenders dead for fifty years have sent for their money. The letters are in the right handwriting.',
      effectType: 'prosperity_shock',
      targetKind: 'prosperous_settlements',
      targetCount: DOOM_CARD_LOCATION_TARGET_COUNT,
      magnitude: DOOM_CARD_PROSPERITY_DELTA,
      effectSummary: 'Several of the richest towns lose prosperity.',
    },
    {
      key: 'memory_sharpens',
      title: 'Everyone Remembers',
      description: 'People wake up remembering old wrongs down to the last word, including the ones they did.',
      effectType: 'location_pressure',
      targetKind: 'all_locations',
      targetCount: 0,
      magnitude: DOOM_CARD_PRESSURE_MAGNITUDE,
      sphere: 'mind',
      effectSummary: 'Mind grows stronger in every place.',
    },
    {
      key: 'sites_of_blame',
      title: 'The Ground Remembers',
      description: 'Fields where something was buried and never spoken of have turned black.',
      effectType: 'hex_corruption',
      targetKind: 'random_hexes',
      targetCount: DOOM_CARD_HEX_TARGET_COUNT,
      magnitude: DOOM_CARD_HEX_DELTA,
      effectSummary: 'Several hexes are corrupted.',
    },
    [
      {
        key: 'debts_collected',
        title: 'Named in the Square',
        description: 'Every morning a voice in the square reads out a name and what was done. People have stopped going to look.',
        effectType: 'location_unrest',
        targetKind: 'prosperous_settlements',
        targetCount: DOOM_CARD_LOCATION_TARGET_COUNT + 1,
        magnitude: DOOM_CARD_UNREST_DELTA,
        effectSummary: 'Unrest rises in several towns.',
      },
      {
        key: 'confiscation_of_comfort',
        title: 'Paid Back',
        description: 'Houses, horses and rings have turned up at the doors of those they were stolen from, three generations ago.',
        effectType: 'prosperity_shock',
        targetKind: 'prosperous_settlements',
        targetCount: DOOM_CARD_LOCATION_TARGET_COUNT + 1,
        magnitude: DOOM_CARD_PROSPERITY_DELTA,
        effectSummary: 'Several of the richest towns lose prosperity.',
      },
      {
        key: 'names_remembered',
        title: 'Nothing Is Forgotten',
        description: 'Nobody can forget anything now. Judges have stopped needing witnesses, and families have stopped eating together.',
        effectType: 'location_pressure',
        targetKind: 'all_locations',
        targetCount: 0,
        magnitude: DOOM_CARD_PRESSURE_MAGNITUDE + 1,
        sphere: 'mind',
        effectSummary: 'Mind grows stronger in every place.',
      },
    ],
  ],
};

/**
 * The spheres an archetype's doom cards explicitly press — every authored
 * `sphere:` across its five stages, deduplicated (THR-1774). Only pressure cards
 * carry one; a systemic doom (Breach, Sundering, Failing) returns `[]`. Read by
 * the consistency test that holds `DOOM_ARCHETYPE_SPHERE` (the doom bar sigil)
 * equal to what the cards do.
 */
export function getDoomCardSpheres(archetype: DoomClockArchetype): SphereName[] {
  const stages = DOOM_CARD_BLUEPRINTS[archetype];
  if (!stages) return [];
  const spheres = new Set<SphereName>();
  for (const entry of stages) {
    for (const blueprint of Array.isArray(entry) ? entry : [entry]) {
      if (blueprint.sphere) spheres.add(blueprint.sphere);
    }
  }
  return [...spheres];
}

function blueprintToEvent(
  archetype: DoomClockArchetype,
  stage: number,
  blueprint: CardBlueprint,
  suffix: string,
): DoomEscalationEvent {
  const sphere = blueprint.sphere ?? ARCHETYPE_CARD_SPHERES[archetype];
  return {
    id: `doom_${archetype}_stage_${stage}_${suffix}`,
    title: blueprint.title,
    description: blueprint.description,
    narrativeHook: blueprint.key,
    sphere,
    effectType: blueprint.effectType,
    targetKind: blueprint.targetKind,
    targetCount: blueprint.targetCount,
    magnitude: blueprint.magnitude,
    effectSummary: blueprint.effectSummary,
  };
}

function buildStageEvents(
  archetype: DoomClockArchetype,
  stage: number,
  seed: number,
): DoomEscalationEvent[] {
  const blueprintSet = DOOM_CARD_BLUEPRINTS[archetype][stage - 1];

  if (stage < 5) {
    const blueprint = blueprintSet as CardBlueprint;
    return [blueprintToEvent(archetype, stage, blueprint, blueprint.key)];
  }

  const climaxPool = blueprintSet as CardBlueprint[];
  const rng = mulberry32(seed + stage * 104729);
  const picks = new Set<number>();
  while (picks.size < Math.min(2, climaxPool.length)) {
    picks.add(Math.floor(rng() * climaxPool.length));
  }
  return [...picks].map((index) => {
    const blueprint = climaxPool[index];
    return blueprintToEvent(archetype, stage, blueprint, blueprint.key);
  });
}

// ─── Generator ───────────────────────────────────────────────────

export function generateDoomClock(
  archetype: DoomClockArchetype,
  totalTicks: number,
  seed: number,
): DoomClockDefinition {
  const stageNames = ARCHETYPE_STAGE_NAMES[archetype];

  const stages = DEFAULT_THRESHOLDS.map((threshold, i) => ({
    stage: i + 1,
    name: stageNames[i],
    tickThreshold: threshold,
    events: buildStageEvents(archetype, i + 1, seed),
  })) as [DoomClockStage, DoomClockStage, DoomClockStage, DoomClockStage, DoomClockStage];

  return {
    archetype,
    totalTicks,
    stages,
  };
}

// ─── State Machine ───────────────────────────────────────────────

export function createDoomClockState(
  archetype: DoomClockArchetype,
  totalTicks: number,
): DoomClockState {
  return {
    definitionArchetype: archetype,
    currentTick: 0,
    totalTicks,
    currentStage: 1,
    progress: 0,
    stageTransitions: [0],
    expired: false,
    tickModifier: 1.0,
    nextEscalationSeverityModifier: 0,
    counterOmens: 0,
    resolvedEvents: [],
    // THR-1646: a fresh clock sleeps until The First is bonded.
    wokeAtTick: null,
  };
}

/**
 * THR-1646 — when did the doom clock wake? `null` while it sleeps. A clock with
 * no `wokeAtTick` field at all predates the wake (old save, hand-built fixture)
 * and reads as woken at tick 0 — it behaves exactly as it always did.
 */
export function resolveDoomWokeAtTick(clock: DoomClockState | undefined): number | null {
  // Fail-soft: no clock at all (partial fixtures) reads like a pre-wake-era clock.
  if (clock?.wokeAtTick === undefined) return 0;
  return clock.wokeAtTick;
}

/** THR-1646 — the first tick the Unmaking may begin, or `null` while the clock sleeps. */
export function doomFloorMetAtTick(clock: DoomClockState | undefined): number | null {
  const woke = resolveDoomWokeAtTick(clock);
  return woke === null ? null : woke + DOOM_MIN_RUN_TICKS_AFTER_BOND;
}

/**
 * THR-1646 — true while rivals must hold: before the clock wakes, and for
 * `RIVAL_GRACE_TICKS_AFTER_BOND` ticks after.
 */
export function isRivalGraceActive(clock: DoomClockState | undefined, tick: number): boolean {
  const woke = resolveDoomWokeAtTick(clock);
  return woke === null || tick < woke + RIVAL_GRACE_TICKS_AFTER_BOND;
}

export function getDoomClockStage(progress: number): number {
  for (let i = 0; i < DEFAULT_THRESHOLDS.length; i++) {
    if (progress < DEFAULT_THRESHOLDS[i]) return i + 1;
  }
  return 5;
}

/**
 * Advance the clock one tick.
 *
 * `rateMultiplier` (THR-2207) is the product of every active `doom_rate_multiplier`
 * override this tick. It scales this tick's advance only and is never stored:
 * `tickModifier` stays the clock's own rate. (Before THR-2207 `phaseDoom` wrote the
 * multiplied modifier back into state, so a 0.5 multiplier halved the rate every
 * tick.) A multiplied advance is clamped at `DOOM_RATE_FLOOR` (Law 31).
 */
export function advanceDoomClock(state: DoomClockState, rateMultiplier = 1): DoomClockState {
  if (state.expired) return state;

  const step = rateMultiplier === 1
    ? state.tickModifier
    : Math.max(DOOM_RATE_FLOOR, state.tickModifier * rateMultiplier);
  const newTick = state.currentTick + step;
  const clampedTick = Math.min(newTick, state.totalTicks);
  const newProgress = clampedTick / state.totalTicks;
  const newStage = getDoomClockStage(newProgress);
  const expired = clampedTick >= state.totalTicks;

  const transitions = [...state.stageTransitions];
  if (newStage > state.currentStage) {
    transitions.push(clampedTick);
  }

  return {
    ...state,
    currentTick: clampedTick,
    lastStep: clampedTick - state.currentTick,
    progress: newProgress,
    currentStage: newStage,
    stageTransitions: transitions,
    expired,
  };
}

export function accelerateDoomClock(state: DoomClockState, amount: number): DoomClockState {
  return {
    ...state,
    tickModifier: state.tickModifier + amount,
  };
}

export function decelerateDoomClock(state: DoomClockState, amount: number): DoomClockState {
  return {
    ...state,
    tickModifier: Math.max(0.1, state.tickModifier - amount),
  };
}
