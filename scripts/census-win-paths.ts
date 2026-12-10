/**
 * Census — what would each way to win read at the end of an unattended age?
 *
 *   npm run census:win-paths -- --seeds 42,99 --ticks 700 --bound 2
 *
 * The First plus `--bound` mortals on "Asks you", nobody playing. Samples every 100
 * ticks: the Mandate's own progress (sphere growth), story chapters won by bound
 * mortals, places bound mortals own or control, bound mortals alive, and whether a
 * bound mortal became an aspect (apotheosis). A player who plays cards reads higher.
 */
import { initializeGameState, MAP_SIZE_PRESETS, devSeedTheFirst } from '../src/engine/gameInit';
import { runTick, resetEventCounter } from '../src/engine/orchestrator';
import { unattended } from '../src/engine/playerStepHold';
import { createBalancedCosmology } from '../src/engine/cosmology';
import { generateArchetypes } from '../src/engine/ascendant';
import { createSimulationRuntime, touchStructure } from '../src/engine/simulationRuntime';
import { isRoutineChapter } from '../src/engine/chapterArchive';
import { resetReputationTraitInit } from '../src/engine/phaseReputationTraits';
import type { GameState } from '../src/types/gameState';

const argv = process.argv.slice(2);
const arg = (n: string) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
const seeds = (arg('--seeds') ?? '42,99').split(',').map(Number);
const ticks = Number(arg('--ticks') ?? 700);
const bound = Number(arg('--bound') ?? 2);

function sample(state: GameState): string {
  const g = state.graph;
  const threads = g.getOutgoingEdges(state.ascendantId, 'thread');
  const boundIds = new Set(threads.map(e => e.target));
  const won = (state.chapterArchive ?? []).filter(r => boundIds.has(r.actorId) && !isRoutineChapter(r)
    && (r.outcome === 'success' || r.outcome === 'critical_success')).length;
  const told = (state.chapterArchive ?? []).filter(r => boundIds.has(r.actorId) && !isRoutineChapter(r)).length;
  const places = new Set<string>();
  const edgeKinds: Record<string, number> = {};
  for (const id of boundIds) {
    for (const e of g.getOutgoingEdges(id)) {
      const t = g.getNode(e.target);
      if (t?.type === 'location' || t?.type === 'resource' || t?.type === 'route') {
        edgeKinds[e.type] = (edgeKinds[e.type] ?? 0) + 1;
        if (e.type === 'owns' || e.type === 'controls') places.add(e.target);
      }
    }
  }
  const alive = [...boundIds].filter(id => { const n = g.getNode(id); return n && n.properties.deceased !== true && n.properties.alive !== false; }).length;
  const ms = state.mandateState;
  return `t${state.tick} mandate=${(ms?.progress ?? 0).toFixed(2)}${ms?.completed ? '✓' : ''} chapters won/told=${won}/${told} places=${places.size} bound alive=${alive}/${boundIds.size} edges=${JSON.stringify(edgeKinds)}`;
}

for (const seed of seeds) {
  resetEventCounter();
  resetReputationTraitInit();
  const runtime = createSimulationRuntime();
  const preset = MAP_SIZE_PRESETS.medium;
  let { state } = initializeGameState(generateArchetypes(4, seed)[0], 'WIN', createBalancedCosmology(), seed, preset.cols, preset.rows);
  const firstId = devSeedTheFirst(state);
  for (const n of state.graph.getNodesByType('actor')
    .filter(n => n.id !== firstId && n.properties.actorType === 'individual' && n.properties.spotlightTier === 'spotlight')
    .slice(0, bound)) {
    state.graph.addEdge({
      id: `edge_thread_census_${n.id}`, source: state.ascendantId, target: n.id, type: 'thread',
      properties: { courtPosition: 'retinue', attentionMode: 'pause', tier: 1, ticksAtCurrentTier: 0, establishedTick: 0,
        totalEssenceSpent: 0, maintenanceCurrent: true, awareness: 'faith', readBackstoryTier: 0, beatHistory: [] },
    } as never);
  }
  touchStructure(runtime);
  for (let i = 1; i <= ticks; i++) {
    state = unattended(runTick(state, [], runtime));
    if (i % 100 === 0 || i === ticks) console.log(`seed ${seed} ${sample(state)}`);
    if ((state as { phase?: string }).phase && (state as { phase?: string }).phase !== 'playing') { console.log(`seed ${seed} phase ${(state as { phase?: string }).phase} at ${state.tick}`); break; }
  }
}
