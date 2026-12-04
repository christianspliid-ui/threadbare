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
 *     active wants beside `GRIEVANCE_SHARE_CEILING`. THR-2284 adds, for event-born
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
 *   npm run census:coherence                          # seeds 42,99 × 400 ticks
 *   npm run census:coherence -- --seeds 42 --ticks 60 # faster arm
 *   npm run census:coherence -- --json                # machine-readable
 *
 * Flags:
 *   --seeds N,N,...  Comma-separated seeds (default 42,99)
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
import { GRIEVANCE_SHARE_CEILING } from '../src/data/grievance-constants';
import { hasWantEndings } from '../src/data/want-endings';
import { isAutonomousDecisionActor } from '../src/engine/decisionTier';

// ─── Constants ────────────────────────────────────────────────────

/** Seeds the proposal measured — two, so one lucky world cannot carry a reading. */
const COHERENCE_DEFAULT_SEEDS: readonly number[] = [42, 99];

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
      for (const t of getTraces()) {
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

  return {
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
