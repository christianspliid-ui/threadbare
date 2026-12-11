/**
 * A work's deciding moment is a scene (2026-12-09).
 *
 * Christian: "the scenes (encounters) and undertakings are the meat and potatoes of
 * the game". A played age showed the First destroy an army's host, raze a hold and
 * seize roads, and every one reached the player as a notice card with a verb for a
 * title. Nothing was played and nobody was in it.
 *
 * For a mortal the god holds a thread to, the checkpoint that would finish a big work
 * (destroy, seize, claim, bring low, track a beast, found) is now staged as a scene:
 * an encounter seed for one of the `work.climax.*` templates, aimed at the work's
 * object. The checkpoint waits while the scene is open, and when it resolves the
 * scene's outcome **is** the checkpoint's band (the `bandOverride` seam the review
 * pin already uses). A won scene finishes the work, a lost one halts it, and every
 * downstream consequence (completion, halts, the fork) runs as a roll's would.
 *
 * A seed that never becomes a scene (the mortal busy past the wait, the seed
 * withered) falls back to the roll after `WORK_CLIMAX_MAX_WAIT_TICKS`, so a work is
 * never stuck on a scene that will not come (NFP #4).
 *
 * Pure reads, except the seed the caller plants. No rng (NFP #3).
 */

import type { GameState } from '../types/gameState';
import type { WorldGraph } from './graph';
import type { StrategicActionTemplate, StrategicProjectRuntime, UndertakingVerbVariant } from '../types/strategicAction';
import type { PendingEncounterSeed, StepOutcome, UnifiedActionOutcome } from '../types/unifiedAction';
import { UNDERTAKING_PROGRESS_PER_ADVANCE } from '../data/strategic-action-constants';

// ─── Tunables (NFP #1) ──────────────────────────────────────────────

/** Master switch. Off: every checkpoint rolls, as before. */
export const WORK_CLIMAX_SCENES = true;

/** Every climax template id starts with this. */
export const WORK_CLIMAX_PREFIX = 'work.climax.';

/**
 * The scenes each big verb may play at its deciding checkpoint, in order. A mortal plays
 * the first one they have not told yet; once all are told, the work rolls as before
 * (a story is told once). Small works (use, raise) always roll.
 */
export const WORK_CLIMAX_TEMPLATES_BY_VARIANT: Readonly<Partial<Record<UndertakingVerbVariant, readonly string[]>>> = {
  destroy: ['work.climax.destroy'],
  'control:seize': ['work.climax.seize', 'work.climax.seize.night_road'],
  'control:claim': ['work.climax.claim'],
  'change:lower': ['work.climax.lower'],
  observe: ['work.climax.observe'],
  create: ['work.climax.create', 'work.climax.create.first_winter'],
};

/**
 * 2026-12-10 — Christian: a big work "should have a cool dialogue, like encounters",
 * not a pop-up. The work's first checkpoint is staged as an opening scene too: why
 * the mortal sets out and how. Its outcome is the first checkpoint's band.
 */
export const WORK_OPENING_SCENES = true;
export const WORK_OPENING_PREFIX = 'work.opening.';
export const WORK_OPENING_SEED_PREFIX = 'seed_opening_';
export const WORK_OPENING_TEMPLATES_BY_VARIANT: Readonly<Partial<Record<UndertakingVerbVariant, readonly string[]>>> = {
  destroy: ['work.opening.destroy'],
  'control:seize': ['work.opening.control'],
  'control:claim': ['work.opening.control'],
  'change:lower': ['work.opening.lower'],
  observe: ['work.opening.observe'],
  create: ['work.opening.create'],
};
export const WORK_OPENING_SEED_LABELS: Readonly<Record<string, string>> = {
  'work.opening.destroy': '{actor} has decided to break {work}.',
  'work.opening.control': '{actor} has decided to take {work}.',
  'work.opening.lower': '{actor} has decided to bring {work} low.',
  'work.opening.observe': '{actor} has decided to find out the truth of {work}.',
  'work.opening.create': '{actor} has decided to build something at {work}.',
};

/** How long a staged climax may wait to become a scene before the checkpoint rolls instead. */
export const WORK_CLIMAX_MAX_WAIT_TICKS = 45;

/** How strongly the climax seed is preferred when several are due. */
export const WORK_CLIMAX_SEED_PRIORITY = 0.95;

/** The seed's premise line, shown under "A long work comes to its hour". `{work}` is the work's object. */
export const WORK_CLIMAX_SEED_LABELS: Readonly<Record<string, string>> = {
  'work.climax.destroy': '{actor} has spent a long while working to break {work}.',
  'work.climax.seize': '{actor} has spent a long while working to take {work}.',
  'work.climax.claim': '{actor} has spent a long while making a claim on {work}.',
  'work.climax.lower': '{actor} has spent a long while working to bring {work} low.',
  'work.climax.observe': '{actor} has spent a long while following the trail of {work}.',
  'work.climax.create': '{actor} has spent a long while building something new at {work}.',
  'work.climax.seize.night_road': '{actor} has spent a long while working to take {work}.',
  'work.climax.create.first_winter': '{actor} has spent a long while building something new at {work}.',
};
const WORK_CLIMAX_SEED_LABEL_FALLBACK = '{actor} has spent a long while on the work at {work}.';

/** A scene's outcome as the checkpoint band it decides. */
const OUTCOME_TO_BAND: Readonly<Record<UnifiedActionOutcome, StepOutcome>> = {
  critical_success: 'critical_success',
  success: 'success',
  success_at_cost: 'success_at_cost',
  failure: 'failure',
  critical_failure: 'critical_failure',
  contested_lost: 'failure',
  contested_won: 'success',
} as Readonly<Record<UnifiedActionOutcome, StepOutcome>>;

// ─── Reads ──────────────────────────────────────────────────────────

export function isWorkClimaxTemplate(templateId: string): boolean {
  return templateId.startsWith(WORK_CLIMAX_PREFIX) || templateId.startsWith(WORK_OPENING_PREFIX);
}

/** The opening scene this mortal's work would play, or undefined (a small work, or told). */
export function openingTemplateFor(
  graph: WorldGraph,
  actorId: string,
  template: StrategicActionTemplate | undefined,
): string | undefined {
  const variant = template?.cellVariant;
  const options = variant ? WORK_OPENING_TEMPLATES_BY_VARIANT[variant] ?? [] : [];
  return options.find(id => !alreadyTold(graph, actorId, id));
}

/**
 * Should this work's first checkpoint be staged as its opening scene? Only a threaded
 * mortal's big work, only before any progress, only once, and never on a checkpoint
 * that would already finish it (that one is the climax's).
 */
export function shouldStageOpening(
  state: GameState,
  graph: WorldGraph,
  project: StrategicProjectRuntime,
  template: StrategicActionTemplate | undefined,
  tick: number,
): string | undefined {
  if (!WORK_OPENING_SCENES) return undefined;
  if (project.openingStaged || project.climaxSeedId) return undefined;
  if (project.status !== 'active' || project.progress > 0) return undefined;
  const scheduled = project.nextCheckpointTick ?? Number.POSITIVE_INFINITY;
  if (tick < scheduled) return undefined;
  if (project.progress + UNDERTAKING_PROGRESS_PER_ADVANCE >= project.progressRequired) return undefined;
  if (!isThreaded(state, graph, project.actorId)) return undefined;
  return openingTemplateFor(graph, project.actorId, template);
}

/** The seed that stages the opening scene (same slot as the climax). */
export function buildOpeningSeed(args: {
  readonly project: StrategicProjectRuntime;
  readonly openingTemplateId: string;
  readonly actorName: string;
  readonly workName: string;
  readonly tick: number;
}): PendingEncounterSeed {
  const seed = buildClimaxSeed({ ...args, climaxTemplateId: args.openingTemplateId });
  return {
    ...seed,
    seedId: `${WORK_OPENING_SEED_PREFIX}${args.project.projectId}`,
    sourceReactionId: 'work_opening',
    seedLabel: (WORK_OPENING_SEED_LABELS[args.openingTemplateId] ?? WORK_CLIMAX_SEED_LABEL_FALLBACK)
      .replace('{actor}', args.actorName).replace('{work}', args.workName),
  } as PendingEncounterSeed;
}

function isThreaded(state: GameState, graph: WorldGraph, actorId: string): boolean {
  if (!state.ascendantId) return false;
  return graph.getOutgoingEdges(state.ascendantId, 'thread').some(e => e.target === actorId);
}

/** Has this mortal already been through this scene? The tellings count the seeding site keeps. */
function alreadyTold(graph: WorldGraph, actorId: string, templateId: string): boolean {
  const record = graph.getNode(actorId)?.properties?.familiarityRecord as
    | { attemptCount?: Record<string, number> } | undefined;
  return (record?.attemptCount?.[templateId] ?? 0) > 0;
}

/** The climax scene this mortal's work would play next, or undefined (a small work, or all told). */
export function climaxTemplateFor(
  graph: WorldGraph,
  actorId: string,
  template: StrategicActionTemplate | undefined,
): string | undefined {
  const variant = template?.cellVariant;
  const options = variant ? WORK_CLIMAX_TEMPLATES_BY_VARIANT[variant] ?? [] : [];
  return options.find(id => !alreadyTold(graph, actorId, id));
}

/**
 * Should this due checkpoint be staged as a scene instead of rolled? Only a threaded
 * mortal's big work, only on the checkpoint that would finish it, and only once.
 */
export function shouldStageClimax(
  state: GameState,
  graph: WorldGraph,
  project: StrategicProjectRuntime,
  template: StrategicActionTemplate | undefined,
  tick: number,
): string | undefined {
  if (!WORK_CLIMAX_SCENES) return undefined;
  if (project.climaxSeedId) return undefined;
  if (project.status !== 'active') return undefined;
  const scheduled = project.nextCheckpointTick ?? Number.POSITIVE_INFINITY;
  if (tick < scheduled) return undefined;
  if (project.progress + UNDERTAKING_PROGRESS_PER_ADVANCE < project.progressRequired) return undefined;
  if (!isThreaded(state, graph, project.actorId)) return undefined;
  return climaxTemplateFor(graph, project.actorId, template);
}

/** The work's object, as the scene's target: the thing being seized, razed or tracked. */
export function climaxTargetFor(project: StrategicProjectRuntime): string | undefined {
  if (project.objectHandle?.kind === 'node') return project.objectHandle.nodeId;
  return project.targetNodeId;
}

/** The seed that stages the scene. */
export function buildClimaxSeed(args: {
  readonly project: StrategicProjectRuntime;
  readonly climaxTemplateId: string;
  readonly actorName: string;
  readonly workName: string;
  readonly tick: number;
}): PendingEncounterSeed {
  const { project, climaxTemplateId, tick } = args;
  const target = climaxTargetFor(project);
  return {
    seedId: `seed_climax_${project.projectId}`,
    sourceEncounterId: `undertaking:${project.templateId}`,
    sourceReactionId: 'work_climax',
    templateId: climaxTemplateId,
    targetAgentId: project.actorId,
    ...(target ? { inheritedTargetId: target } : {}),
    eligibleAfterTick: tick,
    priority: WORK_CLIMAX_SEED_PRIORITY,
    seedLabel: (WORK_CLIMAX_SEED_LABELS[climaxTemplateId] ?? WORK_CLIMAX_SEED_LABEL_FALLBACK)
      .replace('{actor}', args.actorName).replace('{work}', args.workName),
    plantedTick: tick,
  } as PendingEncounterSeed;
}

export type ClimaxState =
  | { readonly status: 'none' }
  | { readonly status: 'waiting' }
  | { readonly status: 'settled'; readonly band: StepOutcome };

/**
 * Where this work's staged scene stands. `waiting` while the seed is pending or the
 * scene is open (and the wait has not run out); `settled` once the scene resolved,
 * carrying the band it decided; `none` for a work with no staged scene, or one whose
 * scene never came in time.
 */
export function climaxStateFor(state: GameState, project: StrategicProjectRuntime, tick: number): ClimaxState {
  const seedId = project.climaxSeedId;
  if (!seedId || project.climaxSettled) return { status: 'none' };
  const action = state.unifiedActions.find(a => a.spawnedFromSeedId === seedId);
  if (action?.resolved && action.outcome) {
    return { status: 'settled', band: OUTCOME_TO_BAND[action.outcome] ?? 'failure' };
  }
  if (action) return { status: 'waiting' };
  const waited = tick - (project.climaxStagedTick ?? tick);
  return waited < WORK_CLIMAX_MAX_WAIT_TICKS ? { status: 'waiting' } : { status: 'none' };
}
