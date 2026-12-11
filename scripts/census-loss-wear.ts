/**
 * Census — how fast do held mortals wear out when nobody plays?
 *
 *   npm run census:loss-wear -- --seeds 42,99,7 --ticks 600 --bound 2
 *
 * The First plus `--bound` mortals held on "Asks you", nobody playing (the worst
 * case: no cards, no help). Prints, per seed, each held mortal's story ending (kind
 * and tick) or their wear and quintessence ratio at the end, and the tally across seeds.
 */
import { initializeGameState, MAP_SIZE_PRESETS, devSeedTheFirst } from '../src/engine/gameInit';
import { runTick, resetEventCounter } from '../src/engine/orchestrator';
import { unattended } from '../src/engine/playerStepHold';
import { createBalancedCosmology } from '../src/engine/cosmology';
import { generateArchetypes } from '../src/engine/ascendant';
import { createSimulationRuntime, touchStructure } from '../src/engine/simulationRuntime';
import { resetReputationTraitInit } from '../src/engine/phaseReputationTraits';
import { lossWearOf } from '../src/engine/lossWear';

const argv = process.argv.slice(2);
const arg = (n: string) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
const seeds = (arg('--seeds') ?? '42,99,7').split(',').map(Number);
const ticks = Number(arg('--ticks') ?? 600);
const bound = Number(arg('--bound') ?? 2);

let held = 0, ended = 0, firstEnded = 0, before200 = 0;
for (const seed of seeds) {
  resetEventCounter();
  resetReputationTraitInit();
  const runtime = createSimulationRuntime();
  const preset = MAP_SIZE_PRESETS.medium;
  let { state } = initializeGameState(generateArchetypes(4, seed)[0], 'WEAR', createBalancedCosmology(), seed, preset.cols, preset.rows);
  const firstId = devSeedTheFirst(state);
  const ids = [firstId];
  for (const n of state.graph.getNodesByType('actor')
    .filter(n => n.id !== firstId && n.properties.actorType === 'individual' && n.properties.spotlightTier === 'spotlight')
    .slice(0, bound)) {
    ids.push(n.id);
    state.graph.addEdge({
      id: `edge_thread_census_${n.id}`, source: state.ascendantId, target: n.id, type: 'thread',
      properties: { courtPosition: 'retinue', attentionMode: 'pause', tier: 1, ticksAtCurrentTier: 0, establishedTick: 0,
        totalEssenceSpent: 0, maintenanceCurrent: true, awareness: 'faith', readBackstoryTier: 0, beatHistory: [] },
    } as never);
  }
  touchStructure(runtime);
  for (let i = 1; i <= ticks; i++) {
    state = unattended(runTick(state, [], runtime));
    const phase = (state as { phase?: string }).phase;
    if (phase && phase !== 'playing') break;
  }
  for (const id of ids) {
    held++;
    const n = state.graph.getNode(id);
    const e = n?.properties.storyEnded as { kind: string; tick: number } | undefined;
    const tag = id === firstId ? 'First' : 'held';
    if (e) {
      ended++; if (id === firstId) firstEnded++; if (e.tick < 200) before200++;
      console.log(`seed ${seed} ${tag} ${n?.name}: ENDED ${e.kind} at t${e.tick}`);
    } else {
      const q = Number(n?.properties.quintessence ?? 1), max = Number(n?.properties.quintessenceMax ?? 1);
      console.log(`seed ${seed} ${tag} ${n?.name}: lives to t${state.tick}, wear ${lossWearOf(n).toFixed(2)}, ratio ${(q / max).toFixed(2)}`);
    }
  }
}
console.log(`\nheld ${held}, story ended ${ended} (before t200: ${before200}), First ended ${firstEnded}/${seeds.length}`);
