/**
 * Odds census: how often a step shown under each odds word actually succeeds.
 *
 * Runs a seeded world headlessly and reads every step record the roll froze
 * (`stepProseHistory`: the odds word shown and the outcome rolled). A word that
 * wins far less often than it promises is a word the player learns to distrust.
 *
 * Usage: npm run census:odds -- [--seeds 42,99] [--ticks 300] [--map medium]
 */
import { initializeGameState, MAP_SIZE_PRESETS } from '../src/engine/gameInit';
import type { MapSizePreset } from '../src/engine/gameInit';
import { runTick, resetEventCounter } from '../src/engine/orchestrator';
import { createBalancedCosmology } from '../src/engine/cosmology';
import { generateArchetypes } from '../src/engine/ascendant';
import { createSimulationRuntime } from '../src/engine/simulationRuntime';
import { resetReputationTraitInit } from '../src/engine/phaseReputationTraits';

const argv = process.argv.slice(2);
const arg = (name: string): string | undefined => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
};
const seeds = (arg('--seeds') ?? '42,99').split(',').map(Number);
const ticks = Number(arg('--ticks') ?? 300);
const map = (arg('--map') ?? 'medium') as MapSizePreset;
const TIERS = ['doomed', 'perilous', 'uncertain', 'favorable', 'fated'] as const;

const tally = new Map<string, Map<string, number>>();
for (const seed of seeds) {
  resetEventCounter();
  resetReputationTraitInit();
  const runtime = createSimulationRuntime();
  const preset = MAP_SIZE_PRESETS[map];
  let { state } = initializeGameState(generateArchetypes(4, seed)[0], 'OddsCensus', createBalancedCosmology(), seed, preset.cols, preset.rows);
  const seen = new Map<string, { tier: string; outcome: string }>();
  for (let i = 0; i < ticks; i++) {
    state = runTick(state, [], runtime);
    for (const action of state.unifiedActions ?? []) {
      for (const record of action.stepProseHistory ?? []) {
        if (record.forecastTier) seen.set(`${action.actionId}:${record.index}`, { tier: record.forecastTier, outcome: String(record.outcome) });
      }
    }
  }
  for (const { tier, outcome } of seen.values()) {
    const row = tally.get(tier) ?? new Map<string, number>();
    row.set(outcome, (row.get(outcome) ?? 0) + 1);
    tally.set(tier, row);
  }
}

console.log(`\nodds census: map ${map}, ${ticks} ticks, seeds ${seeds.join(',')}`);
for (const tier of TIERS) {
  const row = tally.get(tier);
  if (!row) { console.log(`${tier.padEnd(10)} no steps`); continue; }
  const total = [...row.values()].reduce((a, b) => a + b, 0);
  const parts = [...row.entries()].sort((a, b) => b[1] - a[1]).map(([o, n]) => `${o} ${(100 * n / total).toFixed(0)}%`);
  console.log(`${tier.padEnd(10)} ${String(total).padStart(5)} steps  ${parts.join(' · ')}`);
}
