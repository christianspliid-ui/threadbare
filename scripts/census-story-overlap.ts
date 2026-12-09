/**
 * Census — one story at a time? (build twenty-three)
 *
 *   npm run census:story-overlap -- --seeds 42,99,7 --ticks 360 --bound 3
 *
 * Runs the medium map with The First pre-bonded and `--bound` more spotlit mortals
 * bound on "Asks you" (pause mode), with nobody playing (holds released each tick).
 * Counts, over the watched mortals' story chapters (non-routine actions):
 *   - ticks with two or more stories open at once;
 *   - stories that start while another watched story is open;
 *   - step switches: a step of story B reached while story A was the last one to
 *     move and is still open (the weave Spliid called hard to follow);
 *   - chapters whose wait word is "Theirs alone" (no move for the god), by template.
 */
import { initializeGameState, MAP_SIZE_PRESETS, devSeedTheFirst } from '../src/engine/gameInit';
import { runTick, resetEventCounter } from '../src/engine/orchestrator';
import { unattended, chapterWaitWord } from '../src/engine/playerStepHold';
import { createBalancedCosmology } from '../src/engine/cosmology';
import { generateArchetypes } from '../src/engine/ascendant';
import { createSimulationRuntime, touchStructure } from '../src/engine/simulationRuntime';
import { isRoutineTemplate, isPausedThreadActor } from '../src/engine/attentionCadence';
import { resetReputationTraitInit } from '../src/engine/phaseReputationTraits';
import { getUnifiedTemplateById } from '../src/data/unified-action-templates';
import { isWatchedStory } from '../src/engine/watchedStory';

const argv = process.argv.slice(2);
const arg = (n: string) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
const seeds = (arg('--seeds') ?? '42,99,7').split(',').map(Number);
const ticks = Number(arg('--ticks') ?? 360);
const bound = Number(arg('--bound') ?? 3);

const alone = new Map<string, number>();
const sources = new Map<string, number>();
const longest = new Map<string, number>();
const watchedOnly = argv.includes('--watched');
let tot = { quietTicks: 0, stories: 0, overlapTicks: 0, startsWhileOpen: 0, switches: 0, steps: 0, theirsAlone: 0, waits: 0 };
for (const seed of seeds) {
  resetEventCounter();
  resetReputationTraitInit();
  const runtime = createSimulationRuntime();
  const preset = MAP_SIZE_PRESETS.medium;
  const archetype = generateArchetypes(4, seed)[0];
  let { state } = initializeGameState(archetype, 'OVLP', createBalancedCosmology(), seed, preset.cols, preset.rows);
  const firstId = devSeedTheFirst(state);
  const picks = state.graph.getNodesByType('actor')
    .filter(n => n.id !== firstId && n.properties.actorType === 'individual' && n.properties.spotlightTier === 'spotlight')
    .slice(0, bound);
  for (const n of picks) {
    state.graph.addEdge({
      id: `edge_thread_census_${n.id}`, source: state.ascendantId, target: n.id, type: 'thread',
      properties: {
        courtPosition: 'retinue', attentionMode: 'pause', tier: 1, ticksAtCurrentTier: 0,
        establishedTick: 0, totalEssenceSpent: 0, maintenanceCurrent: true, awareness: 'faith',
        readBackstoryTier: 0, beatHistory: [],
      },
    } as never);
  }
  touchStructure(runtime);

  const seen = new Set<string>();
  const lastStep = new Map<string, number>();
  let lastMoved: string | null = null;
  const s = { quietTicks: 0, stories: 0, overlapTicks: 0, startsWhileOpen: 0, switches: 0, steps: 0, theirsAlone: 0, waits: 0 };
  for (let i = 0; i < ticks; i++) {
    state = unattended(runTick(state, [], runtime));
    const open = (state.unifiedActions ?? []).filter(a => !a.resolved && !isRoutineTemplate(a.templateId)
      && isPausedThreadActor(state.graph, a.actorId) && (!watchedOnly || isWatchedStory(state.graph, a)));
    const openIds = new Set(open.map(a => a.actionId));
    if (open.length >= 2) s.overlapTicks++;
    if (open.length === 0) s.quietTicks++;
    for (const a of open) {
      const age = state.tick - a.startTick;
      const prev = longest.get(a.templateId) ?? 0;
      if (age > prev) longest.set(a.templateId, age);
    }
    for (const a of open) {
      if (!seen.has(a.actionId)) {
        seen.add(a.actionId);
        s.stories++;
        if (open.some(o => o.actionId !== a.actionId && seen.has(o.actionId) && o.startTick < a.startTick)) {
          s.startsWhileOpen++;
          sources.set(`${a.source}${a.compelledByGod ? '+compelled' : ''}`, (sources.get(`${a.source}${a.compelledByGod ? '+compelled' : ''}`) ?? 0) + 1);
        }
        const word = chapterWaitWord(state.graph, a.actorId, getUnifiedTemplateById(a.templateId), a.choiceHistory, a.effectiveTier);
        if (word === 'theirs_alone') { s.theirsAlone++; alone.set(a.templateId, (alone.get(a.templateId) ?? 0) + 1); }
        else if (word === 'waits') s.waits++;
      }
      if (lastStep.get(a.actionId) !== a.currentStep) {
        lastStep.set(a.actionId, a.currentStep);
        s.steps++;
        if (lastMoved && lastMoved !== a.actionId && openIds.has(lastMoved)) s.switches++;
        lastMoved = a.actionId;
      }
    }
  }
  console.log(`seed ${seed}: ${s.stories} stories (${s.waits} wait for you, ${s.theirsAlone} theirs alone) · ${s.overlapTicks}/${ticks} ticks with 2+ open · ${s.quietTicks} with none · ${s.startsWhileOpen} started while another was open · ${s.switches} of ${s.steps} steps switched story`);
  for (const k of Object.keys(tot) as (keyof typeof tot)[]) tot[k] += s[k];
}
console.log(`total: ${JSON.stringify(tot)}`);
console.log('started while open, by source:', [...sources.entries()].map(([k, v]) => `${k}×${v}`).join(', '));
console.log('longest open (ticks):', [...longest.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${k}=${v}`).join(', '));
console.log('theirs alone, by template:', [...alone.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}×${v}`).join(', '));
