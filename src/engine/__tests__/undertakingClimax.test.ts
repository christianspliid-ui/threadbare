/**
 * A big work's deciding checkpoint is a scene (`undertakingClimax.ts`): staged once,
 * for a threaded mortal only, and the scene's outcome is the band.
 */
import { describe, it, expect } from 'vitest';

import { WorldGraph } from '../graph';
import {
  buildClimaxSeed,
  buildOpeningSeed,
  climaxStateFor,
  shouldStageOpening,
  WORK_OPENING_SEED_PREFIX,
  WORK_OPENING_TEMPLATES_BY_VARIANT,
  shouldStageClimax,
  WORK_CLIMAX_MAX_WAIT_TICKS,
  WORK_CLIMAX_TEMPLATES_BY_VARIANT,
} from '../undertakingClimax';
import { getUnifiedTemplateById } from '../../data/unified-action-templates';
import { followsFromHeader, WORK_OPENING_FOLLOWS_LEAD } from '../views/stage/followsFromHeader';
import { UNDERTAKING_PROGRESS_PER_ADVANCE } from '../../data/strategic-action-constants';
import type { GameState } from '../../types/gameState';
import type { StrategicActionTemplate, StrategicProjectRuntime } from '../../types/strategicAction';
import type { ActionStep, UnifiedAction } from '../../types/unifiedAction';
import { WORK_SCENE_BARE_FLOOR } from '../../data/encounters/work-climaxes';
import { HELD_STORY_WORST_STEP_FLOOR } from '../../data/loop-shape';
import { computeClimaxFit, ensureClimaxFits } from '../climaxFit';
import { HELD_FLOOR_LIFTS_EVERY_STORY } from '../../data/loop-shape';
import { resolveStepDefinition } from '../unifiedActionLifecycle';

function world(threaded = true): GameState {
  const graph = new WorldGraph();
  graph.addNode({ id: 'god', type: 'actor', name: 'God', properties: {} });
  graph.addNode({ id: 'seren', type: 'actor', name: 'Seren', properties: { actorType: 'individual' } });
  if (threaded) graph.addEdge({ id: 't', source: 'god', target: 'seren', type: 'thread', properties: {} });
  return { tick: 50, seed: 1, graph, ascendantId: 'god', unifiedActions: [] } as unknown as GameState;
}

function project(over: Partial<StrategicProjectRuntime> = {}): StrategicProjectRuntime {
  return {
    projectId: 'p1', actorId: 'seren', templateId: 'cell.destroy.army', ambitionId: 'a',
    verb: 'destroy', behaviorFamily: 'conquest', progress: 18 - UNDERTAKING_PROGRESS_PER_ADVANCE, progressRequired: 18,
    startedTick: 0, lastProgressTick: 40, status: 'active', nextCheckpointTick: 50,
    objectHandle: { kind: 'node', nodeId: 'host' },
    ...over,
  } as StrategicProjectRuntime;
}

const destroy = { cellVariant: 'destroy' } as StrategicActionTemplate;

describe('staging a work\'s deciding hour', () => {
  it('every climax template the table names exists and is never drawn', () => {
    for (const id of Object.values(WORK_CLIMAX_TEMPLATES_BY_VARIANT).flat()) {
      const template = getUnifiedTemplateById(id!);
      expect(template, id).toBeDefined();
      expect(template!.drawable).toBe(false);
      expect(template!.steps.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('stages the finishing checkpoint of a threaded mortal\'s big work', () => {
    expect(shouldStageClimax(world(), world().graph, project(), destroy, 50)).toBe('work.climax.destroy');
  });

  it('leaves alone: a stranger, an early checkpoint, a small work, a staged one', () => {
    const s = world();
    expect(shouldStageClimax(world(false), world(false).graph, project(), destroy, 50)).toBeUndefined();
    expect(shouldStageClimax(s, s.graph, project({ progress: 0 }), destroy, 50)).toBeUndefined();
    expect(shouldStageClimax(s, s.graph, project(), { cellVariant: 'use' } as StrategicActionTemplate, 50)).toBeUndefined();
    expect(shouldStageClimax(s, s.graph, project({ climaxSeedId: 'x' }), destroy, 50)).toBeUndefined();
    expect(shouldStageClimax(s, s.graph, project(), destroy, 49)).toBeUndefined();
  });

  it('a mortal plays each scene once, then the next one, then the work rolls', () => {
    const s = world();
    const seize = { cellVariant: 'control:seize' } as StrategicActionTemplate;
    expect(shouldStageClimax(s, s.graph, project(), seize, 50)).toBe('work.climax.seize');
    s.graph.getNode('seren')!.properties.familiarityRecord = { attemptCount: { 'work.climax.seize': 1 } };
    expect(shouldStageClimax(s, s.graph, project(), seize, 50)).toBe('work.climax.seize.night_road');
    s.graph.getNode('seren')!.properties.familiarityRecord = { attemptCount: { 'work.climax.seize': 1, 'work.climax.seize.night_road': 1 } };
    expect(shouldStageClimax(s, s.graph, project(), seize, 50)).toBeUndefined();
  });

  it('the seed aims the scene at the work\'s object and names it', () => {
    const seed = buildClimaxSeed({ project: project(), climaxTemplateId: 'work.climax.destroy', actorName: 'Seren', workName: 'the Iron Wolves Host', tick: 50 });
    expect(seed).toMatchObject({ templateId: 'work.climax.destroy', targetAgentId: 'seren', inheritedTargetId: 'host' });
    expect(seed.seedLabel).toContain('the Iron Wolves Host');
    expect(seed.seedLabel).not.toMatch(/\{/);
  });
});

describe('the scene decides the checkpoint', () => {
  const staged = project({ climaxSeedId: 'seed_climax_p1', climaxStagedTick: 50 });
  const scene = (over: Partial<UnifiedAction>) => ({ actionId: 'ua', spawnedFromSeedId: 'seed_climax_p1', resolved: false, ...over }) as UnifiedAction;

  it('waits while the seed is pending or the scene is open', () => {
    const s = world();
    expect(climaxStateFor(s, staged, 60).status).toBe('waiting');
    (s as { unifiedActions: UnifiedAction[] }).unifiedActions = [scene({})];
    expect(climaxStateFor(s, staged, 200).status).toBe('waiting');
  });

  it('a won scene is a success band, a lost one a failure band', () => {
    const s = world();
    (s as { unifiedActions: UnifiedAction[] }).unifiedActions = [scene({ resolved: true, outcome: 'success' })];
    expect(climaxStateFor(s, staged, 60)).toEqual({ status: 'settled', band: 'success' });
    (s as { unifiedActions: UnifiedAction[] }).unifiedActions = [scene({ resolved: true, outcome: 'critical_failure' })];
    expect(climaxStateFor(s, staged, 60)).toEqual({ status: 'settled', band: 'critical_failure' });
  });

  it('a scene that never came lets the checkpoint roll, and a settled one is spent once', () => {
    expect(climaxStateFor(world(), staged, 50 + WORK_CLIMAX_MAX_WAIT_TICKS).status).toBe('none');
    expect(climaxStateFor(world(), { ...staged, climaxSettled: true }, 60).status).toBe('none');
  });
});

describe('staging a work\'s opening (2026-12-10)', () => {
  it('every opening template the table names exists, is never drawn, and has two steps', () => {
    for (const id of new Set(Object.values(WORK_OPENING_TEMPLATES_BY_VARIANT).flat())) {
      const template = getUnifiedTemplateById(id!);
      expect(template, id).toBeDefined();
      expect(template!.drawable).toBe(false);
      expect(template!.steps).toHaveLength(2);
    }
  });

  it('stages the first checkpoint of a threaded mortal\'s big work, once', () => {
    const s = world();
    expect(shouldStageOpening(s, s.graph, project({ progress: 0 }), destroy, 50)).toBe('work.opening.destroy');
    expect(shouldStageOpening(s, s.graph, project({ progress: 0, openingStaged: true }), destroy, 50)).toBeUndefined();
    expect(shouldStageOpening(s, s.graph, project({ progress: 6 }), destroy, 50)).toBeUndefined();
    expect(shouldStageOpening(world(false), world(false).graph, project({ progress: 0 }), destroy, 50)).toBeUndefined();
    // A work that one advance would finish is the climax's, not the opening's.
    expect(shouldStageOpening(s, s.graph, project({ progress: 0, progressRequired: UNDERTAKING_PROGRESS_PER_ADVANCE }), destroy, 50)).toBeUndefined();
  });

  it('the opening seed names the work and opens under its own lead', () => {
    const seed = buildOpeningSeed({ project: project({ progress: 0 }), openingTemplateId: 'work.opening.destroy', actorName: 'Seren', workName: 'the Iron Wolves Host', tick: 50 });
    expect(seed.seedId.startsWith(WORK_OPENING_SEED_PREFIX)).toBe(true);
    expect(seed.seedLabel).toBe('Seren has decided to break the Iron Wolves Host.');
    expect(followsFromHeader({ spawnedFromSeedId: seed.seedId, spawnedFromSeedLabel: seed.seedLabel }, 'Seren').followsFromLead)
      .toBe(WORK_OPENING_FOLLOWS_LEAD);
  });
});

describe('work scenes are fair (2026-12-31)', () => {
  /** A mortal held on "Asks you" with no capability at all: an authored step is near nothing. */
  function heldWorld(): GameState {
    const graph = new WorldGraph();
    graph.addNode({ id: 'god', type: 'actor', name: 'God', properties: { actorType: 'ascendant' } });
    graph.addNode({ id: 'seren', type: 'actor', name: 'Seren', properties: { actorType: 'individual' } });
    graph.addNode({ id: 'host', type: 'location', name: 'The Host', properties: {} });
    graph.addEdge({ id: 't', source: 'god', target: 'seren', type: 'thread', properties: { courtPosition: 'the_first', attentionMode: 'pause' } });
    return { tick: 50, seed: 1, graph, ascendantId: 'god', unifiedActions: [], effectStates: new Map() } as unknown as GameState;
  }
  const scene = (templateId: string, currentStep: number): UnifiedAction => ({
    actionId: 'w1', actorId: 'seren', templateId, targetId: 'host', scale: 'local', source: 'system',
    startTick: 49, currentStep, stepProgress: 0, stepDuration: 1, resolved: false, stepOutcomes: [],
  } as unknown as UnifiedAction);

  it('every work scene step carries the floor every other held story has', () => {
    expect(WORK_SCENE_BARE_FLOOR).toBe(HELD_STORY_WORST_STEP_FLOOR);
    const ids = [...Object.values(WORK_CLIMAX_TEMPLATES_BY_VARIANT).flat(), ...Object.values(WORK_OPENING_TEMPLATES_BY_VARIANT).flat()];
    expect(ids.length).toBeGreaterThanOrEqual(8);
    for (const id of ids) {
      for (const step of getUnifiedTemplateById(id!)!.steps) {
        expect((step as ActionStep).bareFloor, id).toBe(WORK_SCENE_BARE_FLOOR);
        // The floor is not the Apotheosis's fit: the hand and the play limit stay as they are.
        expect((step as ActionStep).fitBareForecast, id).toBeUndefined();
      }
    }
  });

  // She has no hand for the work: the easiest step stands near 2 in 10 for her, so the
  // tests below set a floor she can reach (1 in 10) on a copy of the scene.
  const withFloor = (difficulty: number | undefined, bareFloor: number) => {
    const template = getUnifiedTemplateById('work.opening.create')!;
    return { ...template, steps: template.steps.map(st => ({ ...(st as ActionStep), ...(difficulty === undefined ? {} : { difficulty }), bareFloor })) } as typeof template;
  };

  it('a step she would stand under the floor on is lifted to it, and no further', () => {
    const template = withFloor(undefined, 0.1);
    const authored = resolveStepDefinition(template, 1, undefined);
    const fit = computeClimaxFit(heldWorld(), scene(template.id, 1), template)!;
    expect(fit.fitted).toBe(true);
    expect(fit.fittedDifficulty).toBeGreaterThan(0);
    expect(fit.fittedDifficulty).toBeLessThan(authored.difficulty);
    expect(fit.bareChance).toBeGreaterThanOrEqual(0.08);
    expect(fit.bareChance).toBeLessThanOrEqual(0.12);
    // Every reader of the step gets the fitted difficulty.
    expect(resolveStepDefinition(template, 1, undefined, fit).difficulty).toBe(fit.fittedDifficulty);
    expect(fit.earnedSlots).toBe(0);
  });

  it('a floor out of her reach gives her the easiest the step can be', () => {
    const template = getUnifiedTemplateById('work.opening.create')!;
    const fit = computeClimaxFit(heldWorld(), scene(template.id, 1), template)!;
    expect(fit.fitted).toBe(true);
    expect(fit.fittedDifficulty).toBe(0);
    expect(fit.bareChance).toBeLessThan(WORK_SCENE_BARE_FLOOR);
  });

  it('a step that already stands above the floor keeps its authored difficulty', () => {
    const template = withFloor(0, 0.1);
    const fit = computeClimaxFit(heldWorld(), scene(template.id, 0), template)!;
    expect(fit.fitted).toBe(false);
    expect(fit.fittedDifficulty).toBe(0);
  });

  // 2026-12-31: the floor lifts every held story step, not only one that asks for it.
  const plain = (over: Record<string, unknown> = {}) => {
    const template = getUnifiedTemplateById('work.opening.create')!;
    return { ...template, ...over, steps: template.steps.map(st => { const { bareFloor: _b, ...rest } = st as ActionStep; return rest; }) } as typeof template;
  };

  it('a held story step with no floor of its own is lifted by the held-story floor', () => {
    expect(HELD_FLOOR_LIFTS_EVERY_STORY).toBe(true);
    const template = plain();
    const authored = resolveStepDefinition(template, 1, undefined);
    const fit = computeClimaxFit(heldWorld(), scene(template.id, 1), template)!;
    expect(fit.heldFloor).toBe(true);
    expect(fit.fitted).toBe(true);
    expect(fit.fittedDifficulty).toBeLessThan(authored.difficulty);
    expect(resolveStepDefinition(template, 1, undefined, fit).difficulty).toBe(fit.fittedDifficulty);
  });

  it('the lift goes when she is switched off Asks you while the step is open', () => {
    const template = plain();
    const world = heldWorld();
    const fit = computeClimaxFit(world, scene(template.id, 1), template)!;
    const open = { ...scene(template.id, 1), climaxFit: fit };
    (world as { unifiedActions: UnifiedAction[] }).unifiedActions = [open];
    expect(ensureClimaxFits(world, [template])).toBe(world.unifiedActions);
    world.graph.getOutgoingEdges('god', 'thread')[0].properties.attentionMode = 'notify';
    expect(ensureClimaxFits(world, [template])[0].climaxFit).toBeUndefined();
  });

  it('a chore, and a mortal who is not held on Asks you, get no lift', () => {
    expect(computeClimaxFit(heldWorld(), scene('x', 1), plain({ routine: true }))).toBeUndefined();
    const world = heldWorld();
    world.graph.getOutgoingEdges('god', 'thread')[0].properties.attentionMode = 'notify';
    expect(computeClimaxFit(world, scene('x', 1), plain())).toBeUndefined();
  });
});
