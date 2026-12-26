/**
 * A loss reads as one (agent players, round 4, 2026-12-16): "Losing barely hurt:
 * reputation fell a little and I still got three boons." A lost ending keeps one growth
 * row, and a held mortal's loss says what it wore away.
 */
import { describe, expect, it } from 'vitest';
import { foldGrowthOnLoss, LOSS_GROWTH_ROW_ID, LOSS_GROWTH_ROW_TITLE } from '../aftermathWords';
import { WORN_ROW_ID, WORN_ROW_LINES, wornRowFor } from '../lossWear';
import type { EncounterAftermathChange } from '../../types/unifiedAction';

const grew = (reach: string, beat = false): EncounterAftermathChange => ({
  id: `a:growth:${reach}`, kind: 'growth', title: `${reach} grew`, detail: `Thorne's ${reach} grew a little.`,
  polarity: 'gain', actorId: 'agent_t', concepts: [{ text: reach }], stateNoun: { text: reach },
  direction: 'gain', storyWeight: beat ? 'beat' : 'incidental',
});
const rep: EncounterAftermathChange = { id: 'a:rep', kind: 'reputation', title: 'Reputation shifted', detail: 'x', polarity: 'loss' };

describe('foldGrowthOnLoss', () => {
  it('folds every growth row of a lost ending into one learned row, in the first one\'s place', () => {
    const out = foldGrowthOnLoss([grew('Heart'), rep, grew('Stone')], 'failure', 'Thorne');
    expect(out.map(c => c.id)).toEqual([LOSS_GROWTH_ROW_ID, 'a:rep']);
    expect(out[0].title).toBe(LOSS_GROWTH_ROW_TITLE);
    expect(out[0].detail).toBe('Thorne lost, and still learned a little: Heart and Stone grew.');
  });

  it('keeps a tier crossing a beat', () => {
    const out = foldGrowthOnLoss([grew('Heart', true)], 'critical_failure', 'Thorne');
    expect(out[0].storyWeight).toBe('beat');
    expect(out[0].detail).toContain('new tier');
  });

  it('leaves a won or at-cost ending, and a loss with no growth, as it was', () => {
    const won = [grew('Heart'), grew('Stone')];
    expect(foldGrowthOnLoss(won, 'success', 'Thorne')).toEqual(won);
    expect(foldGrowthOnLoss(won, 'success_at_cost', 'Thorne')).toEqual(won);
    expect(foldGrowthOnLoss([rep], 'failure', 'Thorne')).toEqual([rep]);
  });
});

describe('wornRowFor', () => {
  it('is a cost row that names the mortal, and warns once another loss can end the story', () => {
    const wearing = wornRowFor('agent_t', 'Thorne', 0);
    expect(wearing.id).toBe(WORN_ROW_ID);
    expect(wearing.polarity).toBe('loss');
    expect(wearing.detail).toBe(WORN_ROW_LINES.wearing.replace('{actor}', 'Thorne'));
    const thin = wornRowFor('agent_t', 'Thorne', 0.25);
    expect(thin.detail).toBe("Thorne is worn down. One more lost story has a 25% chance of being Thorne's last.");
    // A real chance never prints as 0%.
    expect(wornRowFor('agent_t', 'Thorne', 0.004).detail).toContain('a 1% chance');
  });
});
