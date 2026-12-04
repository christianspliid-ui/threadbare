/**
 * Coherence census — does what a mortal does follow what they want? (THR-2278)
 *
 * Piece 1 of the "wants with an aim and an end" work. Pieces 2 to 4 each need a
 * before and an after; this is the before. It reads six things off a seeded world
 * with no player, so the same script can be re-run after each piece lands:
 *
 *  1. **Alignment** — of a deciding mortal's encounter choices, the share whose
 *     `reachPrimary` sits in the active primary ambition's `reachAffinity`, beside
 *     the share the population's own reach mix would give by chance.
 *  2. **Lost on the short list** — of those choices, the share where a candidate in
 *     the primary want's reaches was in the board's top five and still lost.
 *  3. **Aim** — for every grievance `pursues` edge, the undertakings started for that
 *     ambition after `assignedTick`, and how many carry `victimAgentId ===
 *     culpritAgentId`.
 *  4. **Ends** — how each resolved ambition ended: the milestone conditions that were
 *     met, split into deed conditions and skill-or-trait conditions; abandonments
 *     apart; and whether any grievance ended through `grievance_culprit_eliminated`.
 *  5. **Open wants** — the share of `pursues` edges still active with no milestone.
 *  6. **Where minted wants land** — event-minted edges by holder `spotlightTier`.
 *  7. **Endings** (THR-2283) — ended wants by their named ending (`endedBy`); the
 *     share of ended grievances that ended on a deed against the culprit or on the
 *     culprit's death (`by_own_hand`, `answered`, `outlived`); the ends and open wants
 *     split by event-born (`mintedByEventId`) and everyday; and vendettas as a share of
 *     active wants beside `GRIEVANCE_SHARE_CEILING`.
 *  8. **Nearness** (THR-2291) — for every event-born want aimed at a living person
 *     (`resolveWantAims`, deciding holders only) while it is burning or hot: the share
 *     of holder-ticks spent within `NEAR_READING_HEXES` (5) of the person; for wants
 *     seen 30 ticks or more, the median of end distance over start distance; the share
 *     of the holder's scenes whose other party is the person; and the variety limits
 *     (scenes carrying `aimPull` above one, distinct templates per holder, ticks spent
 *     travelling for the aim, the most scenes one person was sought out in over any 30
 *     ticks, world-wide distinct templates and idle rate), plus the set-out journeys
 *     (`want_aim_set_out`: journey score against the score it beat) and run time.
 *     THR-2284 adds, for event-born
 *     wants: completed with no ending id, ended with no ending id on a template that has
 *     an ending row, and open on a deciding mortal past `COHERENCE_STALE_WANT_TICKS`
 *     with no work in progress in the want's name.
 *  8. **Moods** (THR-2285) — minted wants held by mortals who do not decide at the end
 *     of the run, split into moods (`mood: true`) and full wants, all statuses and
 *     still active; and how many moods were kindled into wants (`kindledTick`).
 *
 * Offline measure. It is not a gate and not a CI job.
 *
 * Definitions worth knowing before reading a number:
 *  - A "decision" is an `engagement_decision` trace whose `chosenId` is an encounter
 *    (an undertaking choice or an idle tick is not an encounter choice) and whose
 *    decider held an active primary ambition at the start of that tick.
 *  - The chosen encounter's reach is read from the same agent's `encounter_scoring`
 *    trace on the same tick (`selectedSurfaceAxes.reachPrimary`) when that trace names
 *    the same template, else from the template itself (the scorer builds that axis
 *    from the template's reach). The fallback count is printed. A decision with no
 *    resolvable reach is counted apart (`unresolved`) and left out of both shares.
 *  - "Chance" is the mean, over decisions, of the pooled share of all decisions in
 *    the run whose chosen reach lies in that decider's affinity set — the alignment a
 *    mortal would show if wants steered nothing and only the world's reach mix did.
 *  - Deed conditions are every milestone condition except the four that read a
 *    standing capability (`SKILL_OR_TRAIT_CONDITION_TYPES`). The per-type tally is
 *    printed so a reader can re-draw that line.
 *
 * Traces are drained per tick: the trace buffer is a ring, and an end-of-run read
 * under-counts (impediment #822).
 *
 * Time: about 5 to 6 minutes per seed at 400 ticks on medium.
 * Usage:
 *   npm run census:coherence                          # seeds 42,99,123 × 400 ticks
 *   npm run census:coherence -- --seeds 42 --ticks 60 # faster arm
 *   npm run census:coherence -- --json                # machine-readable
 *
 * Flags:
 *   --seeds N,N,...  Comma-separated seeds (default 42,99,123)
 *   --ticks N        Ticks per run (default 400)
 *   --map <preset>   Map size (default medium)
 *   --json           Emit one JSON object instead of the report
 */

import { initializeGameState, MAP_SIZE_PRESETS } from '../src/engine/gameInit';
import type { MapSizePreset } from '../src/engine/gameInit';
import { runTick, resetEventCounter } from '../src/engine/orchestrator';
import { createBalancedCosmology } from '../src/engine/cosmology';
import { generateArchetypes } from '../src/engine/ascendant';
import { createSimulationRuntime } from '../src/engine/simulationRuntime';
import { resetReputationTraitInit } from '../src/engine/phaseReputationTraits';
import { enableTracing, disableTracing, getTraces, clearTraces } from '../src/engine/traceBuffer';
import { getAmbitionTemplateId } from '../src/engine/ambitionShape';
import {
  AMBITION_TEMPLATES,
  EVENT_MINTED_AMBITION_TEMPLATES,
  GRIEVANCE_AMBITION_TEMPLATES,
} from '../src/data/ambition-templates';
import { ENCOUNTER_TEMPLATES } from '../src/data/encounter-content';
import type { AmbitionTemplate } from '../src/types/ambition';
import type { WorldGraph } from '../src/engine/graph';
import { GRIEVANCE_SHARE_CEILING, GRIEVANCE_HEAT_BAND_HOT } from '../src/data/grievance-constants';
import { resolveWantAims, readAimJourney } from '../src/engine/wantAim';
import { resolveAgentHex } from '../src/engine/relocationIntent';
import { hexDistance } from '../src/lib/hexMath';
import { isAutonomousDecisionActor } from '../src/engine/decisionTier';
import { isEncounterAction } from '../src/engine/chapterArchive';
import { hasWantEndings } from '../src/data/want-endings';

// ─── Constants ────────────────────────────────────────────────────

/** Seeds the proposal measured, and 123 since the aim design (THR-2280) — so one lucky world cannot carry a reading. */
const COHERENCE_DEFAULT_SEEDS: readonly number[] = [42, 99, 123];

/** The length the baseline in THR-2278 was taken at. */
const COHERENCE_DEFAULT_TICKS = 400;

/** How far down the board's ranking counts as "on the short list". */
const COHERENCE_SHORT_LIST_SIZE = 5;

/** The tier an actor without the property is read as (matches `spotlightPull`). */
const COHERENCE_DEFAULT_TIER = 'spotlight';

/**
 * Milestone conditions that read a standing capability rather than something the
 * mortal did. Everything else counts as a deed.
 */
const SKILL_OR_TRAIT_CONDITION_TYPES: ReadonlySet<string> = new Set([
  'agent_reach_above',
  'agent_reach_below',
  'agent_has_trait',
  'agent_lacks_trait',
]);

/** The one condition that closes a grievance by the culprit's end. */
const GRIEVANCE_END_CONDITION = 'grievance_culprit_eliminated';

/**
 * THR-2284: an event-born want on a deciding mortal older than this, open, with no work
 * in progress in its name, is one the cooling curve should already have ended (the
 * longest idle life on the curve is about 225 ticks).
 */
const COHERENCE_STALE_WANT_TICKS = 240;

/** Named endings that close a grievance on a deed against the culprit, or on their death (THR-2283). */
const GRIEVANCE_DEED_OR_DEATH_ENDINGS: ReadonlySet<string> = new Set(['by_own_hand', 'answered', 'outlived']);

/** THR-2291 — the awareness range the THR-2280 baseline counted nearness at, kept so before and after compare. */
const NEAR_READING_HEXES = 5;

/** THR-2291 — a want counts for the start-against-end distance reading once seen this many ticks. */
const NEAR_READING_MIN_LIFE_TICKS = 30;

/** THR-2291 — the window the "hounded" variety limit counts scenes in. */
const HOUNDING_WINDOW_TICKS = 30;

// ─── Lookups ──────────────────────────────────────────────────────

const AMBITION_BY_ID: ReadonlyMap<string, AmbitionTemplate> = new Map(
  [...AMBITION_TEMPLATES, ...EVENT_MINTED_AMBITION_TEMPLATES, ...GRIEVANCE_AMBITION_TEMPLATES]
    .map(t => [t.id, t]),
);

const ENCOUNTER_REACH_BY_ID: ReadonlyMap<string, string> = new Map(
  ENCOUNTER_TEMPLATES.map(t => [t.id, t.reach as string]),
);

// ─── Types ────────────────────────────────────────────────────────

interface Share { n: number; of: number; share: number | undefined }

interface SeedCoherence {
  seed: number;
  ticks: number;
  decisions: { counted: number; unresolved: number; noPrimaryWant: number; reachFromTemplate: number };
  alignment: { actual: Share; chance: Share };
  lostOnShortList: Share;
  aim: {
    grievanceEdges: number;
    undertakingsStarted: number;
    aimedAtCulprit: number;
    byEdge: Array<{ holder: string; culprit: string | undefined; started: number; aimed: number }>;
  };
  ends: {
    resolved: number;
    completed: number;
    abandoned: number;
    deedConditions: number;
    skillOrTraitConditions: number;
    byConditionType: Record<string, number>;
    abandonedByReason: Record<string, number>;
    grievancesResolved: number;
    grievancesEndedByCulpritEliminated: number;
  };
  openWants: Share;
  mintedWants: { total: number; onSpotlight: number; byTier: Record<string, number> };
  /** THR-2285: minted wants on holders who do not decide, as moods and as full wants. */
  moods: {
    onNonDeciders: number; asMood: number; asFullWant: number;
    activeAsMood: number; activeAsFullWant: number; kindled: number;
  };
  endings: {
    byEndedBy: Record<string, number>;
    grievancesOnDeedOrDeath: Share;
    eventBorn: {
      resolved: number; completed: number; abandoned: number; withEnding: number; openNoMilestone: Share;
      /** THR-2284: completed with no ending id — closed on skill or trait conditions alone. */
      completedWithoutEnding: number;
      /** THR-2284: ended with no ending id, on a template that has an ending row. */
      tabledEndedWithoutEnding: number;
      /** THR-2284: open on a deciding mortal, older than the stale age, no work in progress. */
      staleOnDeciders: number;
      openOnDeciders: number;
    };
    everyday: { resolved: number; completed: number; abandoned: number; openNoMilestone: Share };
    vendettaShareOfActive: Share;
  };
  nearness: {
    wants: number;
    holderTicksHot: Share;
    distanceRatio: { wants: number; median: number | undefined; startMedian: number | undefined; endMedian: number | undefined };
    scenesWithPersonHot: Share;
    variety: {
      scenesAimPulledHot: Share;
      meanDistinctTemplatesPerHolder: number | undefined;
      travellingTicksHot: Share;
      mostScenesOnePersonIn30Ticks: number;
      worldDistinctTemplates: number;
      idleRate: Share;
    };
    setOuts: { count: number; rerouted: number; journeyScores: number[]; beatScores: number[]; travelTicks: number[] };
    runMs: number;
  };
}

/** One aimed want, followed across the run. */
interface AimRecord {
  holderId: string;
  personId: string;
  firstTick: number;
  lastTick: number;
  startDist: number | undefined;
  lastDist: number | undefined;
  holderTicksHot: number;
  nearTicksHot: number;
  travellingTicksHot: number;
  scenesHot: number;
  scenesWithPersonHot: number;
  scenesAimPulledHot: number;
  templatesHot: Set<string>;
}

// ─── Arg parsing ──────────────────────────────────────────────────

function parseArgs(): { seeds: number[]; ticks: number; map: MapSizePreset; json: boolean } {
  const argv = process.argv.slice(2);
  let seeds = [...COHERENCE_DEFAULT_SEEDS];
  let ticks = COHERENCE_DEFAULT_TICKS;
  let map: MapSizePreset = 'medium';
  let json = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--seeds' && i + 1 < argv.length) {
      seeds = argv[++i].split(',').map(s => parseInt(s.trim(), 10)).filter(n => !isNaN(n));
    } else if (arg === '--ticks' && i + 1 < argv.length) {
      const t = parseInt(argv[++i], 10);
      if (!isNaN(t) && t > 0) ticks = t;
    } else if (arg === '--map' && i + 1 < argv.length) {
      map = argv[++i] as MapSizePreset;
    } else if (arg === '--json') {
      json = true;
    }
  }
  return { seeds, ticks, map, json };
}

// ─── Measurement ──────────────────────────────────────────────────

function share(n: number, of: number): Share {
  return { n, of, share: of > 0 ? n / of : undefined };
}

/** Per-actor affinity set of the active primary ambition, read at tick start. */
function primaryAffinitySnapshot(graph: WorldGraph): Map<string, ReadonlySet<string>> {
  const out = new Map<string, ReadonlySet<string>>();
  for (const edge of graph.getEdgesByType('pursues')) {
    const p = edge.properties as Record<string, unknown>;
    if (p.priority !== 'primary' || p.status !== 'active') continue;
    const templateId = getAmbitionTemplateId(graph.getNode(edge.target));
    const tmpl = templateId ? AMBITION_BY_ID.get(templateId) : undefined;
    if (!tmpl) continue;
    out.set(edge.source, new Set(Object.keys(tmpl.reachAffinity)));
  }
  return out;
}

interface DecisionRecord { agentId: string; reach: string | undefined; affinity: ReadonlySet<string>; lost: boolean }

function censusOneSeed(seed: number, ticks: number, map: MapSizePreset): SeedCoherence {
  resetEventCounter();
  resetReputationTraitInit();
  enableTracing();

  const decisions: DecisionRecord[] = [];
  let noPrimaryWant = 0;
  let fromTemplate = 0;
  /** Projects seen on any tick, keyed by id, so completed ones are not lost when pruned. */
  const projects = new Map<string, { actorId: string; ambitionId: string; victimAgentId?: string; startedTick: number }>();
  // THR-2291 — nearness.
  const aims = new Map<string, AimRecord>();
  const seenActions = new Set<string>();
  const worldTemplates = new Set<string>();
  const soughtOutTicks = new Map<string, number[]>();
  let engagementDecisions = 0;
  let idleDecisions = 0;
  const setOuts = { count: 0, rerouted: 0, journeyScores: [] as number[], beatScores: [] as number[], travelTicks: [] as number[] };
  const runStart = Date.now();

  let finalGraph: WorldGraph;
  let finalTick = 0;
  let activeWork = new Set<string>();
  try {
    const runtime = createSimulationRuntime();
    const preset = MAP_SIZE_PRESETS[map];
    const archetype = generateArchetypes(4, seed)[0];
    let { state } = initializeGameState(
      archetype, 'Census', createBalancedCosmology(), seed, preset.cols, preset.rows,
    );

    for (let i = 0; i < ticks; i++) {
      const affinities = primaryAffinitySnapshot(state.graph);

      clearTraces(); // drained per tick — see header
      state = runTick(state, [], runtime);

      const scoringByAgent = new Map<string, { templateId: string | null; reach: string | undefined }>();
      const boardByAgent = new Map<string, ReadonlyArray<{ family: string; id: string }>>();
      const chosenByAgent = new Map<string, string>();
      const chosenAimPull = new Map<string, number>();
      for (const t of getTraces()) {
        const c = (t as unknown as Record<string, any>).category;
        if (c === 'want_aim_set_out') {
          const w = t as unknown as Record<string, any>;
          if (w.rerouted) setOuts.rerouted++;
          else {
            setOuts.count++;
            setOuts.journeyScores.push(w.journeyScore);
            setOuts.beatScores.push(w.beatScore);
            setOuts.travelTicks.push(w.travelTicks);
          }
        }
        const a = t as unknown as Record<string, any>;
        const agentId = a.agentId as string | undefined;
        if (!agentId) continue;
        if (a.category === 'encounter_scoring') {
          scoringByAgent.set(agentId, {
            templateId: a.selectedTemplateId ?? null,
            reach: a.selectedSurfaceAxes?.reachPrimary,
          });
        } else if (a.category === 'decision_board_comparison') {
          boardByAgent.set(agentId, a.boardTop ?? []);
        } else if (a.category === 'engagement_decision') {
          if (typeof a.chosenId === 'string') chosenByAgent.set(agentId, a.chosenId);
        }
      }
      for (const [agentId, chosenId] of chosenByAgent) {
        const entry = (boardByAgent.get(agentId) ?? []).find(e => e.family === 'encounter' && e.id === chosenId) as
          { aimPull?: number } | undefined;
        if (entry?.aimPull !== undefined) chosenAimPull.set(agentId, entry.aimPull);
      }

      // ── 8: nearness, read after the tick ──
      const g = state.graph;
      const hotHolders = new Map<string, Array<{ rec: AimRecord; hot: boolean }>>();
      for (const node of g.getNodesByType('actor')) {
        if (!isAutonomousDecisionActor(node)) continue;
        const holderAims = resolveWantAims(g, node.id);
        if (holderAims.length === 0) continue;
        const here = resolveAgentHex(g, node.id);
        const memo = readAimJourney(node);
        const moving = ((node.properties.movementState as { movementQueue?: unknown[] } | undefined)?.movementQueue?.length ?? 0) > 0;
        for (const aim of holderAims) {
          if (!aim.person) continue;
          const dist = here && aim.person.hex ? hexDistance(here, aim.person.hex) : undefined;
          let rec = aims.get(aim.edgeId);
          if (!rec) {
            rec = {
              holderId: node.id, personId: aim.person.id, firstTick: state.tick, lastTick: state.tick,
              startDist: dist, lastDist: dist, holderTicksHot: 0, nearTicksHot: 0, travellingTicksHot: 0,
              scenesHot: 0, scenesWithPersonHot: 0, scenesAimPulledHot: 0, templatesHot: new Set(),
            };
            aims.set(aim.edgeId, rec);
          }
          rec.lastTick = state.tick;
          if (dist !== undefined) { rec.lastDist = dist; rec.startDist ??= dist; }
          const hot = aim.grip >= GRIEVANCE_HEAT_BAND_HOT;
          if (hot) {
            rec.holderTicksHot++;
            if (dist !== undefined && dist <= NEAR_READING_HEXES) rec.nearTicksHot++;
            const dest = (node.properties.movementState as { destinationId?: string } | undefined)?.destinationId;
            if (memo && memo.edgeId === aim.edgeId && moving && memo.arrivedTick === undefined
              && dest === memo.destinationId) rec.travellingTicksHot++;
          }
          const list = hotHolders.get(node.id) ?? [];
          list.push({ rec, hot });
          hotHolders.set(node.id, list);
        }
      }
      // A scene started this tick: a unified encounter action, or a legacy encounter
      // (social scenes run there and carry their other party as `targetAgentId`).
      const newScenes: Array<{ actorId: string; templateId: string; targetId: string | undefined }> = [];
      for (const action of state.unifiedActions ?? []) {
        if (seenActions.has(action.actionId)) continue;
        seenActions.add(action.actionId);
        if (!isEncounterAction(action.templateId)) continue;
        newScenes.push({ actorId: action.actorId, templateId: action.templateId, targetId: action.targetId });
      }
      for (const ep of state.encounterProgress ?? []) {
        const key = `ep|${ep.actorId}|${ep.encounterId}|${ep.startedTick}`;
        if (seenActions.has(key)) continue;
        seenActions.add(key);
        newScenes.push({ actorId: ep.actorId, templateId: ep.encounterId, targetId: ep.targetAgentId });
      }
      for (const action of newScenes) {
        worldTemplates.add(action.templateId);
        const held = hotHolders.get(action.actorId);
        if (!held) continue;
        const pull = chosenByAgent.get(action.actorId) === action.templateId ? chosenAimPull.get(action.actorId) : undefined;
        for (const { rec, hot } of held) {
          if (!hot) continue;
          rec.scenesHot++;
          rec.templatesHot.add(action.templateId);
          if (action.targetId === rec.personId) rec.scenesWithPersonHot++;
          if (pull !== undefined && pull > 1) {
            rec.scenesAimPulledHot++;
            if (action.targetId === rec.personId) {
              const list = soughtOutTicks.get(rec.personId) ?? [];
              list.push(state.tick);
              soughtOutTicks.set(rec.personId, list);
            }
          }
        }
      }

      for (const [agentId, chosenId] of chosenByAgent) {
        const affinity = affinities.get(agentId);
        if (!ENCOUNTER_REACH_BY_ID.has(chosenId)) continue; // an undertaking, not an encounter
        if (!affinity) { noPrimaryWant++; continue; }
        const scoring = scoringByAgent.get(agentId);
        // The scoring trace is the primary source; when this tick's trace names a
        // different template (the board picked, the scorer did not) fall back to the
        // template's own reach, which is what the scorer's surface axis is built from.
        const traced = scoring && scoring.templateId === chosenId ? scoring.reach : undefined;
        const reach = traced ?? ENCOUNTER_REACH_BY_ID.get(chosenId);
        if (traced === undefined) fromTemplate++;
        let lost = false;
        if (reach !== undefined && !affinity.has(reach)) {
          const top = (boardByAgent.get(agentId) ?? []).slice(0, COHERENCE_SHORT_LIST_SIZE);
          lost = top.some(e => e.family === 'encounter' && e.id !== chosenId
            && affinity.has(ENCOUNTER_REACH_BY_ID.get(e.id) ?? ''));
        }
        decisions.push({ agentId, reach, affinity, lost });
      }

      for (const p of state.strategicState?.projects ?? []) {
        if (!projects.has(p.projectId)) {
          projects.set(p.projectId, {
            actorId: p.actorId, ambitionId: p.ambitionId,
            victimAgentId: p.victimAgentId, startedTick: p.startedTick,
          });
        }
      }
    }
    finalGraph = state.graph;
    // The engine's own idle gauge (THR-1578): decisions that reached the board, and
    // of those, how many ended on the idle path.
    engagementDecisions = runtime.engagementLedger.boardDecisions;
    idleDecisions = runtime.engagementLedger.idleDecisions;
    finalTick = state.tick;
    activeWork = new Set((state.strategicState?.projects ?? [])
      .filter(p => p.status === 'active')
      .map(p => `${p.actorId}|${p.ambitionId}`));
  } finally {
    disableTracing();
  }

  // ── 1 + 2: alignment and short list ──
  const resolved = decisions.filter(d => d.reach !== undefined);
  const reachCounts = new Map<string, number>();
  for (const d of resolved) reachCounts.set(d.reach!, (reachCounts.get(d.reach!) ?? 0) + 1);
  let aligned = 0;
  let chanceSum = 0;
  let lost = 0;
  for (const d of resolved) {
    if (d.affinity.has(d.reach!)) aligned++;
    if (d.lost) lost++;
    let inSet = 0;
    for (const [reach, c] of reachCounts) if (d.affinity.has(reach)) inSet += c;
    chanceSum += inSet / resolved.length;
  }

  // ── edges: 3, 4, 5, 6 ──
  const edges = finalGraph.getEdgesByType('pursues');
  const byEdge: SeedCoherence['aim']['byEdge'] = [];
  let startedTotal = 0;
  let aimedTotal = 0;
  const byConditionType: Record<string, number> = {};
  const abandonedByReason: Record<string, number> = {};
  let deed = 0;
  let skill = 0;
  let completed = 0;
  let abandoned = 0;
  let grievancesResolved = 0;
  let grievancesEnded = 0;
  let active = 0;
  let activeNoMilestone = 0;
  let minted = 0;
  const moods = { onNonDeciders: 0, asMood: 0, asFullWant: 0, activeAsMood: 0, activeAsFullWant: 0, kindled: 0 };
  const byTier: Record<string, number> = {};
  const byEndedBy: Record<string, number> = {};
  let grievanceDeedOrDeath = 0;
  let activeGrievances = 0;
  const split = {
    eventBorn: {
      resolved: 0, completed: 0, abandoned: 0, withEnding: 0, active: 0, activeNoMilestone: 0,
      completedWithoutEnding: 0, tabledEndedWithoutEnding: 0, staleOnDeciders: 0, openOnDeciders: 0,
    },
    everyday: {
      resolved: 0, completed: 0, abandoned: 0, withEnding: 0, active: 0, activeNoMilestone: 0,
      completedWithoutEnding: 0, tabledEndedWithoutEnding: 0, staleOnDeciders: 0, openOnDeciders: 0,
    },
  };

  for (const edge of edges) {
    const p = edge.properties as Record<string, any>;
    const templateId = getAmbitionTemplateId(finalGraph.getNode(edge.target));
    const tmpl = templateId ? AMBITION_BY_ID.get(templateId) : undefined;

    if (p.grievance === true) {
      let started = 0;
      let aimed = 0;
      for (const proj of projects.values()) {
        if (proj.actorId !== edge.source || proj.ambitionId !== templateId) continue;
        if (proj.startedTick < (p.assignedTick ?? 0)) continue;
        started++;
        if (proj.victimAgentId !== undefined && proj.victimAgentId === p.culpritAgentId) aimed++;
      }
      byEdge.push({ holder: edge.source, culprit: p.culpritAgentId, started, aimed });
      startedTotal += started;
      aimedTotal += aimed;
    }

    const lane = typeof p.mintedByEventId === 'string' ? split.eventBorn : split.everyday;
    if (p.status === 'active') {
      lane.active++;
      if (p.grievance === true) activeGrievances++;
      if (!p.completedMilestones || p.completedMilestones.length === 0) lane.activeNoMilestone++;
      const holder = finalGraph.getNode(edge.source);
      if (holder && isAutonomousDecisionActor(holder)) {
        lane.openOnDeciders++;
        const age = finalTick - ((p.assignedTick as number | undefined) ?? 0);
        if (age > COHERENCE_STALE_WANT_TICKS && !activeWork.has(`${edge.source}|${templateId}`)) {
          lane.staleOnDeciders++;
          if (lane === split.eventBorn) {
            console.error(`[census] stale event-born want: ${edge.source} ${templateId} age ${age} heat ${String(p.heat)} grievance ${String(p.grievance === true)}`);
          }
        }
      }
    } else {
      lane.resolved++;
      if (p.status === 'completed') lane.completed++; else lane.abandoned++;
      if (typeof p.endedBy !== 'string') {
        if (p.status === 'completed') lane.completedWithoutEnding++;
        if (hasWantEndings(templateId)) lane.tabledEndedWithoutEnding++;
      }
      if (typeof p.endedBy === 'string') {
        lane.withEnding++;
        byEndedBy[p.endedBy] = (byEndedBy[p.endedBy] ?? 0) + 1;
        if (p.grievance === true && GRIEVANCE_DEED_OR_DEATH_ENDINGS.has(p.endedBy)) grievanceDeedOrDeath++;
      }
    }

    if (p.status === 'active') {
      active++;
      if (!p.completedMilestones || p.completedMilestones.length === 0) activeNoMilestone++;
    } else {
      if (p.grievance === true) grievancesResolved++;
      if (p.status === 'completed') {
        completed++;
        for (const id of (p.completedMilestones ?? []) as string[]) {
          const type = tmpl?.milestones.find(m => m.id === id)?.condition.type ?? 'unknown_milestone';
          byConditionType[type] = (byConditionType[type] ?? 0) + 1;
          if (SKILL_OR_TRAIT_CONDITION_TYPES.has(type)) skill++; else deed++;
          if (type === GRIEVANCE_END_CONDITION) grievancesEnded++;
        }
      } else if (p.status === 'abandoned') {
        abandoned++;
        const reason = (p.abandonedReason as string | undefined) ?? 'abandoned';
        abandonedByReason[reason] = (abandonedByReason[reason] ?? 0) + 1;
      }
    }

    if (typeof p.mintedByEventId === 'string') {
      const holderNode = finalGraph.getNode(edge.source);
      if (typeof p.kindledTick === 'number') moods.kindled++;
      if (holderNode && !isAutonomousDecisionActor(holderNode)) {
        moods.onNonDeciders++;
        if (p.mood === true) moods.asMood++; else moods.asFullWant++;
        if (p.status === 'active') {
          if (p.mood === true) moods.activeAsMood++; else moods.activeAsFullWant++;
        }
      }
      minted++;
      const tier = (finalGraph.getNode(edge.source)?.properties as Record<string, unknown> | undefined)?.spotlightTier;
      const key = typeof tier === 'string' ? tier : COHERENCE_DEFAULT_TIER;
      byTier[key] = (byTier[key] ?? 0) + 1;
    }
  }

  // ── 8: nearness ──
  const recs = [...aims.values()];
  const median = (xs: number[]): number | undefined => {
    if (xs.length === 0) return undefined;
    const sorted = [...xs].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  };
  const lived = recs.filter(r => r.lastTick - r.firstTick >= NEAR_READING_MIN_LIFE_TICKS
    && r.startDist !== undefined && r.lastDist !== undefined && r.startDist > 0);
  let mostSought = 0;
  for (const ticksList of soughtOutTicks.values()) {
    for (let i = 0; i < ticksList.length; i++) {
      let j = i;
      while (j < ticksList.length && ticksList[j] - ticksList[i] < HOUNDING_WINDOW_TICKS) j++;
      mostSought = Math.max(mostSought, j - i);
    }
  }
  const holdersWithScenes = recs.filter(r => r.scenesHot > 0);
  const sum = (f: (r: AimRecord) => number): number => recs.reduce((acc, r) => acc + f(r), 0);
  const nearness: SeedCoherence['nearness'] = {
    wants: recs.length,
    holderTicksHot: share(sum(r => r.nearTicksHot), sum(r => r.holderTicksHot)),
    distanceRatio: {
      wants: lived.length,
      median: median(lived.map(r => r.lastDist! / r.startDist!)),
      startMedian: median(lived.map(r => r.startDist!)),
      endMedian: median(lived.map(r => r.lastDist!)),
    },
    scenesWithPersonHot: share(sum(r => r.scenesWithPersonHot), sum(r => r.scenesHot)),
    variety: {
      scenesAimPulledHot: share(sum(r => r.scenesAimPulledHot), sum(r => r.scenesHot)),
      meanDistinctTemplatesPerHolder: holdersWithScenes.length > 0
        ? holdersWithScenes.reduce((acc, r) => acc + r.templatesHot.size, 0) / holdersWithScenes.length
        : undefined,
      travellingTicksHot: share(sum(r => r.travellingTicksHot), sum(r => r.holderTicksHot)),
      mostScenesOnePersonIn30Ticks: mostSought,
      worldDistinctTemplates: worldTemplates.size,
      idleRate: share(idleDecisions, engagementDecisions),
    },
    setOuts,
    runMs: Date.now() - runStart,
  };

  return {
    nearness,
    seed,
    ticks,
    decisions: {
      counted: resolved.length,
      unresolved: decisions.length - resolved.length,
      noPrimaryWant,
      reachFromTemplate: fromTemplate,
    },
    alignment: {
      actual: share(aligned, resolved.length),
      chance: { n: chanceSum, of: resolved.length, share: resolved.length > 0 ? chanceSum / resolved.length : undefined },
    },
    lostOnShortList: share(lost, resolved.length),
    aim: { grievanceEdges: byEdge.length, undertakingsStarted: startedTotal, aimedAtCulprit: aimedTotal, byEdge },
    ends: {
      resolved: completed + abandoned,
      completed,
      abandoned,
      deedConditions: deed,
      skillOrTraitConditions: skill,
      byConditionType,
      abandonedByReason,
      grievancesResolved,
      grievancesEndedByCulpritEliminated: grievancesEnded,
    },
    openWants: share(activeNoMilestone, edges.length > 0 ? active : 0),
    mintedWants: { total: minted, onSpotlight: byTier[COHERENCE_DEFAULT_TIER] ?? 0, byTier },
    moods,
    endings: {
      byEndedBy,
      grievancesOnDeedOrDeath: share(grievanceDeedOrDeath, grievancesResolved),
      eventBorn: {
        resolved: split.eventBorn.resolved,
        completed: split.eventBorn.completed,
        abandoned: split.eventBorn.abandoned,
        withEnding: split.eventBorn.withEnding,
        openNoMilestone: share(split.eventBorn.activeNoMilestone, split.eventBorn.active),
        completedWithoutEnding: split.eventBorn.completedWithoutEnding,
        tabledEndedWithoutEnding: split.eventBorn.tabledEndedWithoutEnding,
        staleOnDeciders: split.eventBorn.staleOnDeciders,
        openOnDeciders: split.eventBorn.openOnDeciders,
      },
      everyday: {
        resolved: split.everyday.resolved,
        completed: split.everyday.completed,
        abandoned: split.everyday.abandoned,
        openNoMilestone: share(split.everyday.activeNoMilestone, split.everyday.active),
      },
      vendettaShareOfActive: share(activeGrievances, active),
    },
  };
}

// ─── Report ───────────────────────────────────────────────────────

const pct = (s: number | undefined): string => (s === undefined ? 'n/a' : `${(s * 100).toFixed(1)}%`);
const fmtShare = (s: Share): string => `${pct(s.share)} (${s.n} of ${s.of})`;
const fmtTally = (r: Record<string, number>): string =>
  Object.entries(r).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k, v]) => `${k} ${v}`).join(', ') || 'none';

function report(all: SeedCoherence[]): void {
  for (const c of all) {
    console.log(`\n─── seed ${c.seed} · ${c.ticks} ticks ───────────────────────────────`);
    console.log(`Decisions   ${c.decisions.counted} counted (${c.decisions.reachFromTemplate} reach read from the template) · ${c.decisions.unresolved} without a resolvable reach · ${c.decisions.noPrimaryWant} by mortals with no active primary want`);
    console.log(`Alignment   ${fmtShare(c.alignment.actual)} in line with the primary want, against ${pct(c.alignment.chance.share)} by chance`);
    console.log(`Short list  ${fmtShare(c.lostOnShortList)} lost a top-${COHERENCE_SHORT_LIST_SIZE} in-want encounter`);
    console.log(`Aim         ${c.aim.aimedAtCulprit} of ${c.aim.undertakingsStarted} undertakings for ${c.aim.grievanceEdges} grievances were aimed at the culprit`);
    console.log(`Ends        ${c.ends.resolved} resolved (${c.ends.completed} completed, ${c.ends.abandoned} abandoned) · conditions met: ${c.ends.deedConditions} deed, ${c.ends.skillOrTraitConditions} skill or trait`);
    console.log(`            by type: ${fmtTally(c.ends.byConditionType)}`);
    console.log(`            abandoned: ${fmtTally(c.ends.abandonedByReason)}`);
    console.log(`            grievances resolved ${c.ends.grievancesResolved}, ended by culprit eliminated ${c.ends.grievancesEndedByCulpritEliminated}`);
    console.log(`Open wants  ${fmtShare(c.openWants)} of active wants have no milestone`);
    console.log(`Minted      ${c.mintedWants.onSpotlight} of ${c.mintedWants.total} on spotlight mortals (${fmtTally(c.mintedWants.byTier)})`);
    const m = c.moods;
    console.log(`Moods       minted wants on mortals who do not decide: ${m.onNonDeciders} (${m.asMood} as moods, ${m.asFullWant} as full wants) · still active: ${m.activeAsMood} moods, ${m.activeAsFullWant} full wants · kindled into wants: ${m.kindled}`);
    const e = c.endings;
    console.log(`Endings     by id: ${fmtTally(e.byEndedBy)}`);
    console.log(`            grievances ended on a deed against the culprit or the culprit's death: ${fmtShare(e.grievancesOnDeedOrDeath)}`);
    console.log(`            event-born: ${e.eventBorn.resolved} ended (${e.eventBorn.completed} completed, ${e.eventBorn.abandoned} abandoned; ${e.eventBorn.withEnding} with an ending id) · open with no milestone ${fmtShare(e.eventBorn.openNoMilestone)}`);
    console.log(`            event-born completed with no ending id (skill or trait alone): ${e.eventBorn.completedWithoutEnding} · ended with no ending id on a template with endings: ${e.eventBorn.tabledEndedWithoutEnding}`);
    console.log(`            event-born open on deciding mortals: ${e.eventBorn.openOnDeciders}, of which older than ${COHERENCE_STALE_WANT_TICKS} ticks with no work in progress: ${e.eventBorn.staleOnDeciders}`);
    console.log(`            everyday:   ${e.everyday.resolved} ended (${e.everyday.completed} completed, ${e.everyday.abandoned} abandoned) · open with no milestone ${fmtShare(e.everyday.openNoMilestone)}`);
    console.log(`Vendettas   ${fmtShare(e.vendettaShareOfActive)} of active wants (ceiling ${pct(GRIEVANCE_SHARE_CEILING)})`);
    const n = c.nearness;
    const num = (x: number | undefined, d = 2): string => (x === undefined ? 'n/a' : x.toFixed(d));
    console.log(`Nearness    ${n.wants} wants aimed at a living person (deciding holders)`);
    console.log(`            burning or hot, holder-ticks within ${NEAR_READING_HEXES} hexes: ${fmtShare(n.holderTicksHot)}`);
    console.log(`            lived ${NEAR_READING_MIN_LIFE_TICKS}+ ticks (${n.distanceRatio.wants}): median end/start distance ${num(n.distanceRatio.median)} (start ${num(n.distanceRatio.startMedian, 1)}, end ${num(n.distanceRatio.endMedian, 1)} hexes)`);
    console.log(`            scenes with the aimed person as the other party, burning or hot: ${fmtShare(n.scenesWithPersonHot)}`);
    const v = n.variety;
    console.log(`Variety     scenes carrying aimPull > 1: ${fmtShare(v.scenesAimPulledHot)} · distinct templates per holder ${num(v.meanDistinctTemplatesPerHolder)} · ticks travelling for the aim ${fmtShare(v.travellingTicksHot)}`);
    console.log(`            most scenes one person was sought out in over ${HOUNDING_WINDOW_TICKS} ticks: ${v.mostScenesOnePersonIn30Ticks} · world distinct templates ${v.worldDistinctTemplates} · idle ${fmtShare(v.idleRate)}`);
    const js = n.setOuts.journeyScores;
    const bs = n.setOuts.beatScores;
    const q = (xs: number[], f: number): string => {
      if (xs.length === 0) return 'n/a';
      const s2 = [...xs].sort((a, b) => a - b);
      return s2[Math.min(s2.length - 1, Math.floor(f * s2.length))].toFixed(3);
    };
    console.log(`Set out     ${n.setOuts.count} journeys, ${n.setOuts.rerouted} re-routes · journey score p10/p50/p90 ${q(js, 0.1)}/${q(js, 0.5)}/${q(js, 0.9)} · beat p10/p50/p90 ${q(bs, 0.1)}/${q(bs, 0.5)}/${q(bs, 0.9)} · travel ticks ${[...n.setOuts.travelTicks].sort((a, b) => a - b).map(t => t.toFixed(0)).join(' ')}`);
    console.log(`Run time    ${(n.runMs / 1000).toFixed(1)} s for ${c.ticks} ticks`);
  }
  console.log('');
}

// ─── Main ─────────────────────────────────────────────────────────

const args = parseArgs();
const results = args.seeds.map(s => censusOneSeed(s, args.ticks, args.map));

if (args.json) {
  console.log(JSON.stringify({ seeds: args.seeds, ticks: args.ticks, map: args.map, results }, null, 2));
} else {
  console.log(`\nCoherence census — seeds [${args.seeds.join(', ')}] × ${args.ticks} ticks · ${args.map}`);
  report(results);
}
