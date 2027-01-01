import { describe, expect, it } from 'vitest';
import { JOURNEY_CHOICE_NO_LEAN, journeyChoiceStakeLine } from '../journeyChoiceStake';
import { JOURNEY_BEAT_TEMPLATES } from '../../data/journey-content';

describe('a journey choice says what it changes in the mortal (agent round 20)', () => {
  it('names the pole a shift leans toward and the reach that grows', () => {
    const line = journeyChoiceStakeLine({
      interventionType: 'supportive',
      axiologicalShifts: { mercy_ruthlessness: 0.1 },
      reachChanges: { heart: 0.05 },
    } as never);
    expect(line).toBe('Leans Merciful · Heart grows');
    // The other sign names the other pole: the line follows the number, not the author.
    expect(journeyChoiceStakeLine({ axiologicalShifts: { mercy_ruthlessness: -0.1 } } as never)).toBe('Leans Ruthless');
    expect(journeyChoiceStakeLine({ reachChanges: { iron: -0.05 } } as never)).toBe('Iron wanes');
  });

  it('a choice that changes nothing in them says so, and never shows an empty line', () => {
    expect(journeyChoiceStakeLine({ interventionType: 'withdrawn' } as never)).toBe(JOURNEY_CHOICE_NO_LEAN);
    expect(journeyChoiceStakeLine({ axiologicalShifts: { mercy_ruthlessness: 0 } } as never)).toBe(JOURNEY_CHOICE_NO_LEAN);
    expect(journeyChoiceStakeLine(undefined)).toBe(JOURNEY_CHOICE_NO_LEAN);
  });

  it('every written choice yields a line with no unfilled token', () => {
    const templates: any[] = Array.isArray(JOURNEY_BEAT_TEMPLATES) ? JOURNEY_BEAT_TEMPLATES as any[] : Object.values(JOURNEY_BEAT_TEMPLATES as any).flat() as any[];
    let n = 0;
    for (const t of templates) for (const v of t.variants ?? []) for (const c of v.choices ?? []) {
      const line = journeyChoiceStakeLine(c.effects);
      expect(line, c.id).toBeTruthy();
      expect(line, c.id).not.toMatch(/[{}]|undefined/);
      n += 1;
    }
    expect(n).toBeGreaterThan(10);
  });
});
