import { describe, it, expect } from 'vitest';
import { sceneLeanTag } from '../buildNudgePhaseModel';
import type { UnifiedActionTemplate } from '../../../../types/unifiedAction';

const template = {
  steps: [{
    branchOnStep: 0,
    decidedBy: { routes: [
      { key: 'tell_all', reach: 'heart', axis: 'honesty_cunning', toward: 'positive' },
      { key: 'spin_it', reach: 'shadow', axis: 'honesty_cunning', toward: 'negative' },
      { key: 'wait', reach: 'stone' },
    ] },
    variants: {},
  }],
} as unknown as Pick<UnifiedActionTemplate, 'steps'>;

describe('sceneLeanTag', () => {
  it('names the pole of the route a card argues for', () => {
    expect(sceneLeanTag(template, { route: 'tell_all' })).toBe('Leans Honest');
    expect(sceneLeanTag(template, { route: 'spin_it' })).toBe('Leans Cunning');
  });
  it('names the pole of an axis lean', () => {
    expect(sceneLeanTag(template, { axis: 'honesty_cunning', toward: 'negative' })).toBe('Leans Cunning');
  });
  it('gives no tag for a route without an axis, an unknown route, or no lean', () => {
    expect(sceneLeanTag(template, { route: 'wait' })).toBeUndefined();
    expect(sceneLeanTag(template, { route: 'nowhere' })).toBeUndefined();
    expect(sceneLeanTag(template, undefined)).toBeUndefined();
  });
});
