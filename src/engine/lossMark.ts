/**
 * A lost scene leaves a mark the player can see (2026-12-09).
 *
 * Christian: "Losses should be interesting and consequential in moving the story
 * forward. Just failing with no consequence is boring." Until now a loss whose
 * ending named nothing planted a hidden mark (`failureStoryArtifact.ts`) and the
 * aftermath said, vaguely, that "someone may know of it". Nothing on the mortal or
 * in the world changed that a player could point to.
 *
 * This module is the visible half. When a mortal the god holds a thread to loses a
 * scene, and the ending's own changes name no loss, the loss lands on the world as
 * one of three things, chosen by what kind of scene it was:
 *
 * - **a wound or a weight** (a condition on the mortal, `has_trait` with a
 *   countdown): Wounded after a fight, Exhausted after work, Shaken after a
 *   reading of the signs. It costs them in the skills it names until it heals,
 *   and it shows on their sheet;
 * - **an enemy** (a `hostile_to` grudge, both ways, through `writeGrudge`): the
 *   named person who stood against them in a scene of people. The grudge licenses
 *   either of them to plot against the other later (`undertakingMotive`), so the
 *   loss can come back as a story.
 *
 * The aftermath row then says plainly what was left, in words, never numbers.
 *
 * Only for threaded mortals: a stranger's loss stays as it was, so the world's
 * background simulation does not change.
 *
 * NFP: every number and table is a named constant (#1); the pick is a pure function
 * of the action, template and graph (#2, #3: no rng); every write is fail-soft (#4).
 */

import type { GameState } from '../types/gameState';
import type { GraphNode } from '../types/graph';
import type { ReachDomain } from '../types/traits';
import type {
  EncounterAftermathConceptRef,
  UnifiedAction,
  UnifiedActionOutcome,
} from '../types/unifiedAction';
import { applyConditionToActor } from './effects/conditionApplier';
import { writeGrudge } from './grievance/grudgeEdge';
import { plantEnemyReturn } from './enemyReturns';
import { emitTrace } from './traceBuffer';

// ─── Tunables (NFP #1) ──────────────────────────────────────────────

/** Master switch. Off: a loss behaves exactly as before this module. */
export const LOSS_LEAVES_VISIBLE_MARK = true;

/** How long a condition from a plain loss lasts, in ticks (about two thirds of a season). */
export const LOSS_MARK_CONDITION_TICKS = 60;
/** How long it lasts after a grave loss (`critical_failure`). */
export const LOSS_MARK_GRAVE_CONDITION_TICKS = 120;

export type LossMarkKind = 'condition' | 'enemy';

/** What a lost scene of each reach leaves. `enemy` falls back to the condition when no one stood against them. */
export const LOSS_MARK_BY_REACH: Readonly<Record<ReachDomain, { readonly kind: LossMarkKind; readonly conditionId: string }>> = {
  iron: { kind: 'condition', conditionId: 'trait.condition.wounded' },
  stone: { kind: 'condition', conditionId: 'trait.condition.exhausted' },
  heart: { kind: 'enemy', conditionId: 'trait.condition.shaken' },
  gold: { kind: 'enemy', conditionId: 'trait.condition.shaken' },
  shadow: { kind: 'enemy', conditionId: 'trait.condition.shaken' },
  veil: { kind: 'condition', conditionId: 'trait.condition.shaken' },
  eye: { kind: 'condition', conditionId: 'trait.condition.shaken' },
  star: { kind: 'condition', conditionId: 'trait.condition.shaken' },
};

/** The row's title, by what was left. */
export const LOSS_MARK_TITLES: Readonly<Record<'wound' | 'weight' | 'enemy', string>> = {
  wound: 'A wound to carry',
  weight: 'It weighs on them',
  enemy: 'An enemy made',
};

/**
 * The row's sentence per condition. `{actor}` and `{scene}` are filled; the
 * condition's own name is the chip. Words only (Law IV).
 */
export const LOSS_MARK_CONDITION_LINES: Readonly<Record<string, { readonly plain: string; readonly grave: string; readonly title: 'wound' | 'weight' }>> = {
  'trait.condition.wounded': {
    title: 'wound',
    plain: '{actor} came out of {scene} hurt. Wounded, they fight worse until it heals.',
    grave: '{actor} came out of {scene} badly hurt. Wounded, they fight worse for a long while.',
  },
  'trait.condition.exhausted': {
    title: 'weight',
    plain: '{scene} wore {actor} down. Exhausted, they work slower until they rest.',
    grave: '{scene} wore {actor} to the bone. Exhausted, they work slower for a long while.',
  },
  'trait.condition.shaken': {
    title: 'weight',
    plain: '{actor} lost their nerve over {scene}. Shaken, they doubt themselves at the next hard choice.',
    grave: '{actor} lost their nerve over {scene} and has not found it again. Shaken, they doubt every hard choice for a long while.',
  },
};

/** The enemy row's sentence. `{enemy}` is the chip. */
export const LOSS_MARK_ENEMY_LINES = {
  plain: '{enemy} had the better of {actor} in {scene}, and neither will forget it. They are enemies now.',
  grave: '{enemy} shamed {actor} in {scene}, and neither will forget it. They are enemies now, and it may come to blood.',
} as const;

/** The grudge cause a lost scene writes (an injury: it licenses a plot either way). */
export const LOSS_MARK_GRUDGE_CAUSE = 'scene_lost' as const;

const LOST_OUTCOMES: ReadonlySet<UnifiedActionOutcome> = new Set(['failure', 'critical_failure', 'contested_lost']);

// ─── The pick (pure) ────────────────────────────────────────────────

export interface LossMarkPlan {
  readonly kind: LossMarkKind;
  readonly grave: boolean;
  /** The condition to land (always set: it is also the enemy's fallback). */
  readonly conditionId: string;
  /** The person who stood against them, for `kind: 'enemy'`. */
  readonly enemyId?: string;
}

function isLivingPerson(node: GraphNode | undefined): node is GraphNode {
  if (!node || node.type !== 'actor') return false;
  if (node.properties.actorType !== 'individual') return false;
  return node.properties.deceased !== true;
}

/** The god holds a thread to this mortal. */
export function isThreadedMortal(state: GameState, agentId: string): boolean {
  if (!state.ascendantId) return false;
  return state.graph.getOutgoingEdges(state.ascendantId, 'thread').some(e => e.target === agentId);
}

/**
 * The named person who stood against the actor: the scene's target when it is a
 * person, else the first person the scene cast. Never the actor, never another
 * mortal of the god's own, never the dead.
 */
export function opposingPersonFor(state: GameState, action: UnifiedAction): string | undefined {
  const candidates = [
    action.targetId,
    ...(action.supportBindings ?? []).filter(b => b.kind === 'actor').map(b => b.nodeId),
  ];
  for (const id of candidates) {
    if (!id || id === action.actorId || id === state.ascendantId) continue;
    if (!isLivingPerson(state.graph.getNode(id))) continue;
    if (isThreadedMortal(state, id)) continue;
    return id;
  }
  return undefined;
}

/** What this lost scene should leave, or null when it leaves nothing new. Pure. */
export function planLossMark(
  state: GameState,
  action: UnifiedAction,
  reach: ReachDomain | undefined,
): LossMarkPlan | null {
  if (!LOSS_LEAVES_VISIBLE_MARK) return null;
  if (!action.outcome || !LOST_OUTCOMES.has(action.outcome)) return null;
  if (!isThreadedMortal(state, action.actorId)) return null;
  if (!isLivingPerson(state.graph.getNode(action.actorId))) return null;
  const rule = LOSS_MARK_BY_REACH[reach ?? 'star'] ?? LOSS_MARK_BY_REACH.star;
  const grave = action.outcome === 'critical_failure';
  if (rule.kind === 'enemy') {
    const enemyId = opposingPersonFor(state, action);
    if (enemyId) return { kind: 'enemy', grave, conditionId: rule.conditionId, enemyId };
  }
  return { kind: 'condition', grave, conditionId: rule.conditionId };
}

// ─── The write and the row ──────────────────────────────────────────

export interface LossMarkRow {
  readonly id: string;
  readonly kind: 'trait' | 'future_hook';
  readonly title: string;
  readonly detail: string;
  readonly polarity: 'loss';
  readonly actorId: string;
  readonly actorName: string;
  readonly concepts: readonly EncounterAftermathConceptRef[];
  readonly stateNoun: EncounterAftermathConceptRef;
  readonly direction: 'loss';
  readonly storyWeight: 'beat';
  readonly category?: 'scar';
}

/** A condition row reads as a scar (what the trial cost them). */
const SCAR_ROW_CATEGORY = 'scar' as const;

/** The row's stable id, so a re-render never duplicates it. */
export const LOSS_MARK_ROW_ID = 'aftermath.loss_mark';

function fill(template: string, slots: Readonly<Record<string, string>>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => slots[key] ?? whole);
}

/**
 * Land the plan on the world and say what it left. Returns null when nothing
 * landed (the condition was refused, the grudge already stood), so the caller
 * keeps its old row. Fail-soft: never throws.
 */
export function applyLossMark(
  state: GameState,
  action: UnifiedAction,
  plan: LossMarkPlan,
  args: { readonly actorName: string; readonly sceneName: string; readonly tick: number },
): LossMarkRow | null {
  try {
    const actorChip: EncounterAftermathConceptRef = {
      text: args.actorName, entityId: action.actorId, visualKind: 'agent', visualName: args.actorName,
    };
    if (plan.kind === 'enemy' && plan.enemyId) {
      const enemy = state.graph.getNode(plan.enemyId);
      const wrote = enemy
        ? writeGrudge(state.graph, action.actorId, plan.enemyId, args.tick, LOSS_MARK_GRUDGE_CAUSE, {
          ...(action.eventNodeId ? { sourceEventId: action.eventNodeId } : {}),
          upgradeCause: true,
        })
        : false;
      if (enemy && wrote) {
        // The enemy comes back in a scene of its own, some seasons on (`enemyReturns.ts`).
        plantEnemyReturn(state, {
          actorId: action.actorId, actorName: args.actorName,
          enemyId: enemy.id, enemyName: enemy.name,
          sourceTemplateId: action.templateId, tick: args.tick,
        });
        const enemyChip: EncounterAftermathConceptRef = {
          text: enemy.name, entityId: enemy.id, visualKind: 'agent', visualName: enemy.name,
        };
        emitTrace({
          tick: args.tick,
          category: 'loss_mark',
          actorId: action.actorId,
          actionId: action.actionId,
          markKind: 'enemy',
          enemyId: enemy.id,
          summary: `Loss mark: ${action.actorId} and ${enemy.id} are enemies after ${action.templateId}`,
        });
        return {
          id: LOSS_MARK_ROW_ID,
          kind: 'future_hook',
          title: LOSS_MARK_TITLES.enemy,
          detail: fill(plan.grave ? LOSS_MARK_ENEMY_LINES.grave : LOSS_MARK_ENEMY_LINES.plain, {
            enemy: enemy.name, actor: args.actorName, scene: args.sceneName,
          }),
          polarity: 'loss',
          actorId: action.actorId,
          actorName: args.actorName,
          concepts: [enemyChip, actorChip],
          stateNoun: enemyChip,
          direction: 'loss',
          storyWeight: 'beat',
        };
      }
      // No new grudge (one already stood): the loss weighs on them instead.
    }

    const lines = LOSS_MARK_CONDITION_LINES[plan.conditionId];
    const condition = state.graph.getNode(plan.conditionId);
    if (!lines || !condition) return null;
    const applied = applyConditionToActor(state, action.actorId, plan.conditionId, {
      tick: args.tick,
      durationTicks: plan.grave ? LOSS_MARK_GRAVE_CONDITION_TICKS : LOSS_MARK_CONDITION_TICKS,
      edgeId: `has_trait_${action.actorId}_${plan.conditionId}_loss_${action.actionId}`,
      edgeProperties: { cause: 'scene_lost', sourceActionId: action.actionId },
    });
    if (!applied.applied) return null;
    emitTrace({
      tick: args.tick,
      category: 'loss_mark',
      actorId: action.actorId,
      actionId: action.actionId,
      markKind: 'condition',
      conditionId: plan.conditionId,
      summary: `Loss mark: ${action.actorId} is ${condition.name} after ${action.templateId}`,
    });
    const conditionChip: EncounterAftermathConceptRef = {
      text: condition.name, entityId: condition.id,
    };
    return {
      id: LOSS_MARK_ROW_ID,
      kind: 'trait',
      title: LOSS_MARK_TITLES[lines.title],
      detail: fill(plan.grave ? lines.grave : lines.plain, { actor: args.actorName, scene: args.sceneName }),
      polarity: 'loss',
      actorId: action.actorId,
      actorName: args.actorName,
      concepts: [conditionChip, actorChip],
      stateNoun: conditionChip,
      direction: 'loss',
      storyWeight: 'beat',
      category: SCAR_ROW_CATEGORY,
    };
  } catch {
    return null;
  }
}
