/**
 * The weight of the god's hand (godsHandWeight.ts): held stories are harder, cards
 * count for more, and neither reaches a step that keeps its own numbers.
 */
import { describe, expect, it } from 'vitest';
import { WorldGraph } from '../graph';
import {
  CARD_ODDS_SCALE,
  HELD_STORY_DIFFICULTY_RISE,
  cardOddsScaleFor,
  cardOddsShift,
  FREE_CARDS_COUNT_DOUBLE,
  heldStoryDifficultyRise,
  isFreeCard,
} from '../godsHandWeight';
import { collectNudgeModifiers } from '../encounters/nudges';
import type { ActionStep } from '../../types/unifiedAction';

function graph(attentionMode: 'pause' | 'auto_resolve' | null, courtPosition = 'the_first'): WorldGraph {
  const g = new WorldGraph();
  g.addNode({ id: 'asc_1', type: 'actor', name: 'The God', properties: {} });
  g.addNode({ id: 'agent_1', type: 'actor', name: 'Thessa', properties: {} });
  if (attentionMode !== null) {
    g.addEdge({
      id: 'thread_1', source: 'asc_1', target: 'agent_1', type: 'thread',
      properties: {
        courtPosition, tier: 1, attentionMode, ticksAtCurrentTier: 0, establishedTick: 0,
        totalEssenceSpent: 0, maintenanceCurrent: true, readBackstoryTier: 0,
      } as unknown as Record<string, unknown>,
    });
  }
  return g;
}

const dealt = { deal: {} } as unknown as ActionStep;
const bare = {} as unknown as ActionStep;
const story = { routine: false };

describe('heldStoryDifficultyRise', () => {
  it('raises a story step that offers a hand to a mortal held on Asks you', () => {
    expect(heldStoryDifficultyRise(graph('pause'), 'agent_1', story, dealt)).toBe(HELD_STORY_DIFFICULTY_RISE);
    expect(HELD_STORY_DIFFICULTY_RISE).toBeGreaterThan(0);
  });

  it('leaves everyone the god does not hold on Asks you alone', () => {
    expect(heldStoryDifficultyRise(graph(null), 'agent_1', story, dealt)).toBe(0);
    expect(heldStoryDifficultyRise(graph('auto_resolve'), 'agent_1', story, dealt)).toBe(0);
    expect(heldStoryDifficultyRise(graph('pause', 'dormant'), 'agent_1', story, dealt)).toBe(0);
    expect(heldStoryDifficultyRise(graph('pause'), 'nobody', story, dealt)).toBe(0);
  });

  it('leaves chores, fights, hand-less steps and fitted climaxes alone', () => {
    const g = graph('pause');
    expect(heldStoryDifficultyRise(g, 'agent_1', { routine: true }, dealt)).toBe(0);
    expect(heldStoryDifficultyRise(g, 'agent_1', story, { ...dealt, fightRole: 'clash' } as unknown as ActionStep)).toBe(0);
    expect(heldStoryDifficultyRise(g, 'agent_1', story, bare)).toBe(0);
    expect(heldStoryDifficultyRise(g, 'agent_1', story, { ...dealt, handMaxTotalDelta: 0.9 } as unknown as ActionStep)).toBe(0);
    expect(heldStoryDifficultyRise(g, 'agent_1', undefined, dealt)).toBe(0);
    expect(heldStoryDifficultyRise(g, 'agent_1', story, undefined)).toBe(0);
  });
});

describe('cardOddsShift', () => {
  it('scales a card on an ordinary step and not on a step with its own hand budget', () => {
    expect(cardOddsShift(0.1, dealt)).toBeCloseTo(0.1 * CARD_ODDS_SCALE);
    expect(cardOddsScaleFor({ handMaxTotalDelta: 0.9 } as unknown as ActionStep)).toBe(1);
    expect(cardOddsShift(Number.NaN, dealt)).toBe(0);
  });

  it('is what the roll adds for a played card, and never for a trait or a carryover', () => {
    const step = {
      nudges: [{ id: 'a', forecastDelta: 0.1 }, { id: 'b', forecastDelta: 0 }],
    } as unknown as ActionStep;
    const mods = collectNudgeModifiers(step, ['a', 'b'], [
      { traitId: 't', forecastDelta: 0.05, factorLine: '' } as never,
    ]);
    expect(mods.find(m => m.source.endsWith('a'))?.delta).toBeCloseTo(0.1 * CARD_ODDS_SCALE);
    expect(mods.find(m => m.source.includes('t'))?.delta).toBeCloseTo(0.05);
  });
});

describe('free cards', () => {
  it('a card with no essence and no price on another clock is free; one with a doom price is not', () => {
    expect(isFreeCard({ essenceCost: 0 })).toBe(true);
    expect(isFreeCard({ essenceCost: 0, costs: { doomDelta: -1 } })).toBe(true);
    expect(isFreeCard({ essenceCost: 0, costs: { doomDelta: 1 } })).toBe(false);
    expect(isFreeCard({ essenceCost: 0, costs: { detectionDelta: 0.2 } })).toBe(false);
    expect(isFreeCard({ essenceCost: 3 })).toBe(false);
    expect(isFreeCard(undefined)).toBe(false);
    expect(isFreeCard({})).toBe(false);
  });

  // Round 4 agent players: a held step opened Doomed and two free cards made it Fated.
  it('moves the odds by its written amount, so free cards alone cannot lift a Doomed step past Perilous', () => {
    expect(FREE_CARDS_COUNT_DOUBLE).toBe(false);
    expect(cardOddsShift(0.08, dealt, { essenceCost: 0 })).toBeCloseTo(0.08);
    expect(cardOddsShift(0.14, dealt, { essenceCost: 0, costs: { doomDelta: 1 } })).toBeCloseTo(0.14 * CARD_ODDS_SCALE);
    expect(cardOddsShift(0.12, dealt, { essenceCost: 4 })).toBeCloseTo(0.12 * CARD_ODDS_SCALE);
    const step = {
      ...dealt,
      nudges: [{ id: 'trait', forecastDelta: 0.08, essenceCost: 0 }, { id: 'paid', forecastDelta: 0.12, essenceCost: 5 }],
    } as unknown as ActionStep;
    const mods = collectNudgeModifiers(step, ['trait', 'paid']);
    expect(mods.find(m => m.source.endsWith('trait'))?.delta).toBeCloseTo(0.08);
    expect(mods.find(m => m.source.endsWith('paid'))?.delta).toBeCloseTo(0.12 * CARD_ODDS_SCALE);
  });
});
