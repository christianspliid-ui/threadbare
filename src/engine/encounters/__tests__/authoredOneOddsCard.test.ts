/**
 * A scene's own cards obey "one card per job" for the plainest job
 * (`AUTHORED_ONE_ODDS_CARD`): of the cards a step wrote that only raise the odds, the
 * hand keeps one and the dealer fills the freed places from the deck.
 *
 * Christian, 2026-12-18: a scene's choices "all need to be distinct". Ward the Camp
 * wrote five cards that each only raised the odds, one per sphere; that was one
 * decision shown five times.
 */
import { describe, expect, it } from 'vitest';

import type { ActionStep, StepNudge } from '../../../types/unifiedAction';
import { UNIFIED_ACTION_TEMPLATES } from '../../../data/unified-action-templates';
import { DEAL_HAND_MIN, SCENE_HAND_MAX } from '../../../data/nudge-constants';
import { buildRepertoire } from '../../nudgeCardRepertoire';
import { cardJob } from '../cardJob';
import { composeDealtStep, hasDoubledAuthoredOdds, isPlainOddsCard, thinAuthoredOdds } from '../dealHand';

const odds = (id: string, sphere?: StepNudge['sphere'], essenceCost = 2): StepNudge =>
  ({ id, name: id, sphere, essenceCost, forecastDelta: 0.06, effectLine: 'It helps.' });

const CONTEXT = { primarySphere: 'mind', secondarySphere: 'spirit' } as const;

describe('thinAuthoredOdds', () => {
  it('keeps one plain odds card: the primary sphere, then the secondary, then no sphere', () => {
    const hand = [odds('a', 'force'), odds('b', 'spirit'), odds('c'), odds('d', 'mind')];
    expect(thinAuthoredOdds(hand, CONTEXT)?.map(n => n.id)).toEqual(['d']);
    expect(thinAuthoredOdds(hand.slice(0, 3), CONTEXT)?.map(n => n.id)).toEqual(['b']);
    expect(thinAuthoredOdds([odds('a', 'force'), odds('c')], CONTEXT)?.map(n => n.id)).toEqual(['c']);
  });

  it('breaks a tie on the cheaper card, then the lower id', () => {
    expect(thinAuthoredOdds([odds('z', 'mind', 2), odds('y', 'mind', 1)], CONTEXT)?.map(n => n.id)).toEqual(['y']);
    expect(thinAuthoredOdds([odds('z', 'mind'), odds('y', 'mind')], CONTEXT)?.map(n => n.id)).toEqual(['y']);
  });

  it('leaves every card with another job where the step put it', () => {
    const floor: StepNudge = { ...odds('floor'), rider: 'floor_at_cost' };
    const hand = [odds('a', 'force'), floor, odds('d', 'mind')];
    expect(thinAuthoredOdds(hand, CONTEXT)?.map(n => n.id)).toEqual(['floor', 'd']);
  });

  it('never thins a card that leans an answer or that only some mortals can use', () => {
    const towardYes: StepNudge = { ...odds('yes'), poleLean: { axis: 'mercy_ruthlessness', toward: 'positive' } };
    const towardNo: StepNudge = { ...odds('no'), poleLean: { axis: 'mercy_ruthlessness', toward: 'negative' } };
    const group: StepNudge = { ...odds('group'), requiresGroup: true };
    const trait: StepNudge = { ...odds('trait'), requiredTrait: 'warm' };
    for (const card of [towardYes, towardNo, group, trait]) expect(isPlainOddsCard(card)).toBe(false);
    const hand = [towardYes, towardNo, group, trait, odds('plain')];
    expect(hasDoubledAuthoredOdds(hand)).toBe(false);
    expect(thinAuthoredOdds(hand, CONTEXT)).toBe(hand);
  });

  it('hands an unchanged hand back by reference', () => {
    const hand = [odds('only', 'mind')];
    expect(thinAuthoredOdds(hand, CONTEXT)).toBe(hand);
    expect(thinAuthoredOdds(undefined, CONTEXT)).toBeUndefined();
  });
});

describe('composeDealtStep on a step that wrote its whole hand', () => {
  const repertoire = buildRepertoire({ primary: 'mind', secondary: 'spirit' });
  const step = {
    nudges: [odds('a', 'force'), odds('b', 'spirit'), odds('c'), odds('d', 'mind'), odds('e', 'matter')],
  } as unknown as ActionStep;

  it('keeps one of five odds cards and fills the hand from the deck, one job each', () => {
    const hand = composeDealtStep(step, repertoire, CONTEXT).step.nudges ?? [];
    expect(hand.filter(isPlainOddsCard).map(n => n.id)).toEqual(['d']);
    expect(hand.length).toBeGreaterThanOrEqual(DEAL_HAND_MIN);
    expect(hand.length).toBeLessThanOrEqual(SCENE_HAND_MAX);
    const jobs = hand.map(n => cardJob(n));
    expect(new Set(jobs).size).toBe(jobs.length);
  });

  it('gives the same hand to the same god every time', () => {
    const ids = () => (composeDealtStep(step, repertoire, CONTEXT).step.nudges ?? []).map(n => n.id);
    expect(ids()).toEqual(ids());
  });

  it('keeps every card the step wrote when there is no deck to fill from', () => {
    expect(composeDealtStep(step, [], CONTEXT).step).toBe(step);
    expect(composeDealtStep(step, undefined, CONTEXT).step).toBe(step);
  });
});

describe('every scene in the registry', () => {
  it('shows a mind and spirit god at most one plain odds card a hand', () => {
    const repertoire = buildRepertoire({ primary: 'mind', secondary: 'spirit' });
    const doubled: string[] = [];
    for (const template of UNIFIED_ACTION_TEMPLATES) {
      for (const step of (template.steps ?? []) as ActionStep[]) {
        if (!step?.nudges?.length && !step?.deal) continue;
        const hand = composeDealtStep(step, repertoire, { ...CONTEXT, tags: step.deal?.tags }).step.nudges ?? [];
        if (hand.filter(isPlainOddsCard).length > 1) doubled.push(template.id);
      }
    }
    expect(doubled).toEqual([]);
  });
});
