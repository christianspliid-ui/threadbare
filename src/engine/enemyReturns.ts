/**
 * An enemy made by a loss comes back (2026-12-09, NEXT.md "Losses must carry
 * consequences").
 *
 * `lossMark.ts` makes a threaded mortal and the person they lost to into enemies.
 * Mortals who never decide (most named opponents) never act on a grudge, so before
 * this the enemy sat on the graph and a player never met them again. Now the loss
 * plants a scene some seasons out (`src/data/encounters/enemy-returns.ts`): the enemy
 * comes for the mortal, or the mortal goes after the enemy.
 *
 * Which of the two is fixed when the enemy is made, from the two ids, so the same
 * seed and choices tell the same story. A won scene settles the grudge (both
 * `hostile_to` edges of cause `scene_lost` go) and the row says so; a lost scene
 * is marked again by `lossMark.ts` (the grudge already stands, so the mortal is
 * left shaken).
 *
 * Fail-soft: every entry point swallows its own errors and returns null/false.
 */

import type { GameState } from '../types/gameState';
import type {
  EncounterAftermathConceptRef,
  PendingEncounterSeed,
  UnifiedAction,
} from '../types/unifiedAction';
import { LOSS_OUTCOMES } from '../types/unifiedAction';
import { TICKS_PER_SEASON } from '../types/temporal';
import { emitTrace } from './traceBuffer';

/** Master switch. Off: an enemy made by a loss is only a grudge on the graph. */
export const ENEMY_RETURNS_SCENES = true;

/** How long after the loss the enemy comes back: most of a season. */
export const ENEMY_RETURN_DELAY_TICKS = Math.round(TICKS_PER_SEASON * 0.8);

/** Below a work's deciding hour (0.95), above an ordinary sequel. */
export const ENEMY_RETURN_SEED_PRIORITY = 0.85;

export const ENEMY_RETURN_COMES_FOR_ID = 'enemy.returns.comes_for';
export const ENEMY_RETURN_VOW_ID = 'enemy.returns.vow';
export const ENEMY_RETURN_PREFIX = 'enemy.returns.';
export const ENEMY_RETURN_SEED_PREFIX = 'seed_enemy_';

/** The cause `lossMark.ts` writes. Kept here as a literal to avoid an import cycle. */
const SCENE_LOST_CAUSE = 'scene_lost';

export const ENEMY_RETURN_SEED_LABELS: Readonly<Record<string, string>> = {
  [ENEMY_RETURN_COMES_FOR_ID]: '{enemy} has not forgotten the day {actor} lost.',
  [ENEMY_RETURN_VOW_ID]: '{actor} has not forgotten the day {enemy} won.',
};

export const ENEMY_SETTLED_TITLE = 'An old score settled';
export const ENEMY_SETTLED_LINE = '{actor} and {enemy} are enemies no longer: the loss is answered.';

export function isEnemyReturnTemplate(templateId: string | undefined): boolean {
  return typeof templateId === 'string' && templateId.startsWith(ENEMY_RETURN_PREFIX);
}

/** A small stable string hash (FNV-1a), so the choice is the same every run. */
function stableHash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Who moves first, fixed by the pair. */
export function enemyReturnTemplateFor(actorId: string, enemyId: string): string {
  return stableHash(`${actorId}|${enemyId}`) % 2 === 0 ? ENEMY_RETURN_COMES_FOR_ID : ENEMY_RETURN_VOW_ID;
}

function fill(template: string, slots: Readonly<Record<string, string>>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => slots[key] ?? whole);
}

export function buildEnemyReturnSeed(args: {
  readonly actorId: string;
  readonly actorName: string;
  readonly enemyId: string;
  readonly enemyName: string;
  readonly sourceTemplateId: string;
  readonly tick: number;
}): PendingEncounterSeed {
  const templateId = enemyReturnTemplateFor(args.actorId, args.enemyId);
  return {
    seedId: `${ENEMY_RETURN_SEED_PREFIX}${args.actorId}_${args.enemyId}`,
    sourceEncounterId: args.sourceTemplateId,
    sourceReactionId: 'enemy_returns',
    templateId,
    targetAgentId: args.actorId,
    inheritedTargetId: args.enemyId,
    // The enemy finds the mortal (or the mortal the enemy): wherever they are.
    firesPlaceless: true,
    eligibleAfterTick: args.tick + ENEMY_RETURN_DELAY_TICKS,
    priority: ENEMY_RETURN_SEED_PRIORITY,
    seedLabel: fill(ENEMY_RETURN_SEED_LABELS[templateId], { actor: args.actorName, enemy: args.enemyName }),
    plantedTick: args.tick,
  } as PendingEncounterSeed;
}

/** Plant the enemy's return once per pair. True when a seed was planted. */
export function plantEnemyReturn(
  state: GameState,
  args: Parameters<typeof buildEnemyReturnSeed>[0],
): boolean {
  if (!ENEMY_RETURNS_SCENES) return false;
  try {
    const seed = buildEnemyReturnSeed(args);
    const pending = state.pendingEncounterSeeds ?? [];
    if (pending.some(s => s.seedId === seed.seedId)) return false;
    state.pendingEncounterSeeds = [...pending, seed];
    emitTrace({
      tick: args.tick,
      category: 'encounter_seed_planted',
      agentId: args.actorId,
      seedId: seed.seedId,
      templateId: seed.templateId,
      summary: `Enemy returns: ${args.enemyId} will meet ${args.actorId} again after tick ${seed.eligibleAfterTick} (${seed.templateId})`,
    } as never);
    return true;
  } catch {
    return false;
  }
}

export interface EnemySettledRow {
  readonly id: string;
  readonly kind: 'future_hook';
  readonly title: string;
  readonly detail: string;
  readonly polarity: 'gain';
  readonly actorId: string;
  readonly actorName: string;
  readonly concepts: readonly EncounterAftermathConceptRef[];
  readonly stateNoun: EncounterAftermathConceptRef;
  readonly direction: 'gain';
  readonly storyWeight: 'beat';
}

export const ENEMY_SETTLED_ROW_ID = 'aftermath.enemy_settled';

/**
 * A won return scene ends the feud: drop both `scene_lost` grudges between the mortal
 * and the scene's target, and say so. Null when this is not a won return scene or no
 * such grudge stood.
 */
export function settleEnemyReturn(
  state: GameState,
  action: UnifiedAction,
  actorName: string,
): EnemySettledRow | null {
  try {
    if (!isEnemyReturnTemplate(action.templateId) || !action.outcome) return null;
    if ((LOSS_OUTCOMES as ReadonlySet<string>).has(action.outcome)) return null;
    const enemyId = action.targetId;
    const enemy = enemyId ? state.graph.getNode(enemyId) : undefined;
    if (!enemy) return null;
    const grudges = [
      ...state.graph.getOutgoingEdges(action.actorId, 'hostile_to').filter(e => e.target === enemyId),
      ...state.graph.getOutgoingEdges(enemyId, 'hostile_to').filter(e => e.target === action.actorId),
    ].filter(e => e.properties?.cause === SCENE_LOST_CAUSE);
    if (grudges.length === 0) return null;
    for (const e of grudges) state.graph.removeEdge(e.id);
    const enemyChip: EncounterAftermathConceptRef = {
      text: enemy.name, entityId: enemy.id, visualKind: 'agent', visualName: enemy.name,
    };
    const actorChip: EncounterAftermathConceptRef = {
      text: actorName, entityId: action.actorId, visualKind: 'agent', visualName: actorName,
    };
    return {
      id: ENEMY_SETTLED_ROW_ID,
      kind: 'future_hook',
      title: ENEMY_SETTLED_TITLE,
      detail: fill(ENEMY_SETTLED_LINE, { actor: actorName, enemy: enemy.name }),
      polarity: 'gain',
      actorId: action.actorId,
      actorName,
      concepts: [actorChip, enemyChip],
      stateNoun: enemyChip,
      direction: 'gain',
      storyWeight: 'beat',
    };
  } catch {
    return null;
  }
}
