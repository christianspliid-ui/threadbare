/**
 * Mounting losses wear a held mortal down, and near nothing a loss can end their story
 * (`lossWear.ts`). Controls: a stranger is never worn, a win lifts wear, a full bar
 * never ends a story, and the First can only die.
 */
import { describe, it, expect } from 'vitest';

import { WorldGraph } from '../graph';
import {
  applyLossWear,
  PRICED_WIN_MEND_SHARE,
  PRICE_ROW_ID,
  CHORES_WEAR_MORTALS,
  LOSS_WEAR_PER_LOSS,
  LOSS_WEAR_HEAL_PER_WIN,
  LOSS_WEAR_EASE_PER_TICK,
  LOSS_WIN_RESTORES_QUINTESSENCE,
  STORY_ENDING_FIRST_CHANCE_MULT,
  STORY_ENDED_PROPERTY,
  STORY_ENDING_BELOW_RATIO,
  STORY_ENDING_ROW_ID,
  lossWearOf,
  regenCeiling,
  storyEndingChance,
  storyRiskOf,
  chancePercent,
  endingChanceOnLoss,
  WHOLE_MORTALS_SURVIVE_A_LOSS,
  WORN_ROW_LINES,
} from '../lossWear';
import { UNIFIED_ACTION_TEMPLATES } from '../../data/unified-action-templates';
import { phaseQuintessence } from '../phaseQuintessence';
import type { GameState } from '../../types/gameState';
import type { UnifiedAction, UnifiedActionOutcome } from '../../types/unifiedAction';

function baseState(q = 1): GameState {
  const graph = new WorldGraph();
  graph.addNode({ id: 'god', type: 'actor', name: 'The God', properties: { actorType: 'god' } });
  graph.addNode({ id: 'seren', type: 'actor', name: 'Seren', properties: { actorType: 'individual', quintessence: q, quintessenceMax: 1 } });
  graph.addNode({ id: 'ilsa', type: 'actor', name: 'Ilsa', properties: { actorType: 'individual', quintessence: 1, quintessenceMax: 1 } });
  graph.addEdge({ id: 't_seren', source: 'god', target: 'seren', type: 'thread', properties: {} });
  return { tick: 10, seed: 42, phase: 'playing', graph, ascendantId: 'god', effectStates: new Map() } as unknown as GameState;
}

function scene(outcome: UnifiedActionOutcome, actorId = 'seren', actionId = 'a1'): UnifiedAction {
  return {
    actionId, actorId, templateId: 'social.test', targetId: 'x', scale: 'personal', source: 'autonomous',
    startTick: 1, currentStep: 1, stepProgress: 0, stepDuration: 1, resolved: true, outcome, stepOutcomes: [],
  } as unknown as UnifiedAction;
}

const args = { actorName: 'Seren', sceneName: 'The Mill Lease', tick: 10 };

describe('losses wear a held mortal down', () => {
  it('a loss adds wear and takes quintessence now; a stranger is untouched', () => {
    const state = baseState();
    const r = applyLossWear(state, scene('failure'), 'heart', args);
    expect(r?.wearAfter).toBeCloseTo(LOSS_WEAR_PER_LOSS);
    expect(state.graph.getNode('seren')!.properties.quintessence).toBeCloseTo(1 - LOSS_WEAR_PER_LOSS);
    expect(r?.ending).toBeUndefined();
    expect(applyLossWear(state, scene('failure', 'ilsa'), 'heart', args)).toBeNull();
  });

  it('a story won at a price mends by its share of a clean win', () => {
    const state = baseState();
    for (let i = 0; i < 3; i++) applyLossWear(state, scene('failure', 'seren', `p${i}`), 'heart', { ...args, tick: 10 + i });
    const wear = lossWearOf(state.graph.getNode('seren'));
    const bar = state.graph.getNode('seren')!.properties.quintessence as number;
    applyLossWear(state, scene('success_at_cost'), 'heart', args);
    expect(lossWearOf(state.graph.getNode('seren'))).toBeCloseTo(wear - LOSS_WEAR_HEAL_PER_WIN * PRICED_WIN_MEND_SHARE);
    if (PRICED_WIN_MEND_SHARE === 0) expect(state.graph.getNode('seren')!.properties.quintessence).toBeCloseTo(bar);
    // It never wears her further: a priced win is still a win.
    expect(lossWearOf(state.graph.getNode('seren'))).toBeLessThanOrEqual(wear);
  });

  // Agent round 25: "Won, at a price" and two players of three could not find the price.
  it('a story won at a price names the mending it went without', () => {
    if (PRICED_WIN_MEND_SHARE !== 0) return;
    const worn = baseState();
    applyLossWear(worn, scene('failure', 'seren', 'p0'), 'heart', { ...args, tick: 10 });
    const r = applyLossWear(worn, scene('success_at_cost'), 'heart', args);
    expect(r?.wornRow?.id).toBe(PRICE_ROW_ID);
    expect(r?.wornRow?.detail).toContain('no less worn');
    expect(r?.ending).toBeUndefined();
    // Nothing to mend, nothing to name; and a clean win shows no price.
    expect(applyLossWear(baseState(), scene('success_at_cost'), 'heart', args)).toBeNull();
    const clean = baseState();
    applyLossWear(clean, scene('failure', 'seren', 'p0'), 'heart', { ...args, tick: 10 });
    expect(applyLossWear(clean, scene('success'), 'heart', args)?.wornRow).toBeUndefined();
  });

  it('regen stops short while the losses are carried, a win lifts wear, and rest eases it away', () => {
    const state = baseState();
    for (let i = 0; i < 3; i++) applyLossWear(state, scene('failure', 'seren', `a${i}`), 'heart', { ...args, tick: 10 + i });
    const wear = lossWearOf(state.graph.getNode('seren'));
    expect(wear).toBeCloseTo(3 * LOSS_WEAR_PER_LOSS);
    applyLossWear(state, scene('success'), 'heart', args);
    expect(lossWearOf(state.graph.getNode('seren'))).toBeCloseTo(wear - LOSS_WEAR_HEAL_PER_WIN);
    const rest = (n: number, from: number) => {
      for (let i = 0; i < n; i++) phaseQuintessence({ ...state, tick: from + i, tickEvents: [], recentEvents: [], pendingQuintessenceEvents: [] } as unknown as GameState);
    };
    rest(10, 20);
    const node = state.graph.getNode('seren')!;
    expect(lossWearOf(node)).toBeCloseTo(wear - LOSS_WEAR_HEAL_PER_WIN - 10 * LOSS_WEAR_EASE_PER_TICK);
    expect(node.properties.quintessence as number).toBeLessThanOrEqual(regenCeiling(node, 1) + 1e-9);
    expect(node.properties.quintessence as number).toBeLessThan(1);
    // Two seasons of rest and the losses are gone: the bar fills again.
    rest(2 * 90 + 200, 30);
    expect(lossWearOf(state.graph.getNode('seren'))).toBe(0);
    expect(state.graph.getNode('seren')!.properties.quintessence as number).toBeCloseTo(1, 5);
  });

  it('a win gives back part of what a loss took from the bar', () => {
    const state = baseState();
    applyLossWear(state, scene('failure', 'seren', 'l1'), 'heart', args);
    expect(state.graph.getNode('seren')!.properties.quintessence).toBeCloseTo(1 - LOSS_WEAR_PER_LOSS);
    applyLossWear(state, scene('success', 'seren', 'w1'), 'heart', { ...args, tick: 11 });
    expect(lossWearOf(state.graph.getNode('seren'))).toBeCloseTo(LOSS_WEAR_PER_LOSS - LOSS_WEAR_HEAL_PER_WIN);
    expect(state.graph.getNode('seren')!.properties.quintessence).toBeCloseTo(1 - LOSS_WEAR_PER_LOSS + LOSS_WIN_RESTORES_QUINTESSENCE);
    // Never above the ceiling the remaining wear leaves.
    for (let i = 0; i < 3; i++) applyLossWear(state, scene('failure', 'seren', `m${i}`), 'heart', { ...args, tick: 12 + i });
    applyLossWear(state, scene('success', 'seren', 'w2'), 'heart', { ...args, tick: 20 });
    const node = state.graph.getNode('seren')!;
    expect(node.properties.quintessence as number).toBeLessThanOrEqual(regenCeiling(node, 1) + 1e-9);
    expect(LOSS_WIN_RESTORES_QUINTESSENCE).toBeGreaterThan(0);
  });

  it('the First is far less likely to fall than anyone else', () => {
    const seen = { first: 0, other: 0 };
    for (let i = 0; i < 200; i++) {
      for (const who of ['first', 'other'] as const) {
        const state = baseState(0.05);
        state.graph.updateNode('seren', { properties: { lossWear: 0.9 } });
        if (who === 'first') state.graph.updateEdge('t_seren', { properties: { courtPosition: 'the_first' } });
        const r = applyLossWear(state, scene('failure', 'seren', `odds${i}`), 'iron', args);
        if (r?.ending) seen[who]++;
      }
    }
    expect(STORY_ENDING_FIRST_CHANCE_MULT).toBeLessThan(1);
    expect(seen.other).toBeGreaterThan(0);
    expect(seen.first).toBeLessThan(seen.other);
  });

  it('the chance of an ending is zero above the line and grows toward the bottom', () => {
    expect(storyEndingChance(1)).toBe(0);
    expect(storyEndingChance(STORY_ENDING_BELOW_RATIO)).toBe(0);
    expect(storyEndingChance(0.1)).toBeGreaterThan(storyEndingChance(0.3));
  });

  it('worn near nothing, losses end a story: grief after a loss among people cuts the thread', () => {
    let ended: ReturnType<typeof applyLossWear> = null;
    for (let i = 0; i < 40 && !ended?.ending; i++) {
      const state = baseState(0.05);
      state.graph.updateNode('seren', { properties: { lossWear: 0.9 } });
      ended = applyLossWear(state, scene('failure', 'seren', `try${i}`), 'heart', args);
      if (ended?.ending) {
        expect(ended.ending).toBe('grief');
        expect(ended.row?.id).toBe(STORY_ENDING_ROW_ID);
        expect(ended.row?.detail).toContain('Seren');
        expect(state.graph.getOutgoingEdges('god', 'thread')).toHaveLength(0);
        expect(state.graph.getNode('seren')!.properties[STORY_ENDED_PROPERTY]).toMatchObject({ kind: 'grief' });
      }
    }
    expect(ended?.ending).toBe('grief');
  });

  it('a lost fight that ends a story ends it in death', () => {
    let ended: ReturnType<typeof applyLossWear> = null;
    for (let i = 0; i < 40 && !ended?.ending; i++) {
      const state = baseState(0.05);
      state.graph.updateNode('seren', { properties: { lossWear: 0.9 } });
      ended = applyLossWear(state, scene('failure', 'seren', `fight${i}`), 'iron', args);
      if (ended?.ending) expect(state.graph.getNode('seren')!.properties.deceased).toBe(true);
    }
    expect(ended?.ending).toBe('death');
  });

  it('daily life wears nobody: a failed chore adds no wear and takes no quintessence', () => {
    const chore = UNIFIED_ACTION_TEMPLATES.find(t => t.routine === true)!;
    expect(chore).toBeDefined();
    const state = baseState();
    const r = applyLossWear(state, { ...scene('critical_failure'), templateId: chore.id }, 'stone', args);
    expect(CHORES_WEAR_MORTALS).toBe(false);
    expect(r).toBeNull();
    expect(lossWearOf(state.graph.getNode('seren'))).toBe(0);
    expect(state.graph.getNode('seren')!.properties.quintessence).toBe(1);
  });
});

describe('the screens show the roll\'s own chance (2026-12-26)', () => {
  it('a whole mortal risks nothing; after one loss the next can be the last, and the row says so', () => {
    const state = baseState();
    expect(storyRiskOf(state, 'seren')).toEqual({ ratio: 1, nextLossChance: 0, isFirst: false });
    expect(storyRiskOf(state, 'ilsa')).toBeNull();

    const r = applyLossWear(state, scene('failure'), 'heart', args);
    // The loss that just landed could not end the story, the next one can.
    const risk = storyRiskOf(state, 'seren')!;
    expect(risk.ratio).toBeCloseTo(1 - LOSS_WEAR_PER_LOSS);
    expect(risk.nextLossChance).toBeCloseTo(storyEndingChance(1 - 2 * LOSS_WEAR_PER_LOSS));
    expect(risk.nextLossChance).toBeGreaterThan(0);
    expect(r?.wornRow?.detail).toBe(
      WORN_ROW_LINES.thin.replace(/\{actor\}/g, 'Seren').replace('{percent}', String(chancePercent(risk.nextLossChance))),
    );
  });

  it('the chance shown is the chance rolled', () => {
    const state = baseState(0.5);
    const shown = storyRiskOf(state, 'seren')!.nextLossChance;
    applyLossWear(state, scene('failure'), 'heart', args);
    const ratioAfter = (state.graph.getNode('seren')!.properties.quintessence as number);
    expect(shown).toBeCloseTo(storyEndingChance(ratioAfter));
  });

  it('a real chance never prints as 0%', () => {
    expect(chancePercent(0)).toBe(0);
    expect(chancePercent(0.004)).toBe(1);
    expect(chancePercent(0.25)).toBe(25);
  });
});

describe('a whole mortal survives a lost story (2026-12-31)', () => {
  it('the switch is on', () => {
    expect(WHOLE_MORTALS_SURVIVE_A_LOSS).toBe(true);
  });

  it('no wear and a bar at the line or above: no chance, though the loss lands her under it', () => {
    // A win at a cost left her at 0.9; the loss lands her at 0.7.
    expect(storyRiskOf(baseState(0.9), 'seren')!.nextLossChance).toBe(0);
    expect(endingChanceOnLoss({ wear: 0, ratio: STORY_ENDING_BELOW_RATIO }, 0.5, false)).toBe(0);
    // The last sliver of an old loss counts as none.
    expect(endingChanceOnLoss({ wear: 0.04, ratio: 1 }, 0.7, false)).toBe(0);
  });

  it('wear carried, or a bar already under the line: the line\'s own chance, and the First\'s share of it', () => {
    expect(endingChanceOnLoss({ wear: 0.2, ratio: 1 }, 0.5, false)).toBeCloseTo(storyEndingChance(0.5), 10);
    expect(endingChanceOnLoss({ wear: 0, ratio: 0.5 }, 0.3, false)).toBeCloseTo(storyEndingChance(0.3), 10);
    expect(endingChanceOnLoss({ wear: 0.2, ratio: 1 }, 0.5, true)).toBeCloseTo(storyEndingChance(0.5) * STORY_ENDING_FIRST_CHANCE_MULT, 10);
  });

  it('a first loss on a bar a little short never ends the story, whatever the roll', () => {
    for (let seed = 0; seed < 200; seed++) {
      const state = { ...baseState(0.85), seed } as GameState;
      applyLossWear(state, scene('failure', 'seren', `a${seed}`), 'heart', { actorName: 'Seren', sceneName: 'A Scene', tick: 10 });
      expect(lossWearOf(state.graph.getNode('seren'))).toBeCloseTo(LOSS_WEAR_PER_LOSS, 10);
      expect(state.graph.getNode('seren')!.properties[STORY_ENDED_PROPERTY]).toBeUndefined();
    }
  });

  it('a win mends half of what a loss wears, and never all of it', () => {
    expect(LOSS_WEAR_HEAL_PER_WIN).toBeGreaterThanOrEqual(LOSS_WEAR_PER_LOSS / 2);
    expect(LOSS_WEAR_HEAL_PER_WIN).toBeLessThan(LOSS_WEAR_PER_LOSS);
  });
});

// 2027-01-01: a played age lost the First on day 2 (a wear trade, then one lost story).
describe('the First survives spring', () => {
  const worn = { wear: 0.5, ratio: 0.3 };
  it('her story cannot end in spring, and can from summer', async () => {
    const { endingChanceOnLoss, FIRST_SURVIVES_SPRING } = await import('../lossWear');
    expect(FIRST_SURVIVES_SPRING).toBe(true);
    expect(endingChanceOnLoss(worn, 0.1, true, 0)).toBe(0);
    expect(endingChanceOnLoss(worn, 0.1, true, 1)).toBeGreaterThan(0);
    expect(endingChanceOnLoss(worn, 0.1, true)).toBeGreaterThan(0);
  });
  it('another mortal can be lost in spring', async () => {
    const { endingChanceOnLoss } = await import('../lossWear');
    expect(endingChanceOnLoss(worn, 0.1, false, 0)).toBeGreaterThan(0);
  });
});
