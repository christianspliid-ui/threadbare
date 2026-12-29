import { describe, expect, it } from 'vitest';
import { reportedBand } from '../unifiedActionResolution';

/** Agent round 15: "The Unnamed won First Devotion, at a price" named no price. */
describe('the band an ending line is written in', () => {
  const state = { ascendantId: 'god' };

  it("reads a god's own cast at a price as won", () => {
    expect(reportedBand(state, 'god', 'success_at_cost')).toBe('success');
  });

  it("leaves a mortal's story and every other band as they are", () => {
    expect(reportedBand(state, 'kael', 'success_at_cost')).toBe('success_at_cost');
    expect(reportedBand(state, 'god', 'failure')).toBe('failure');
    expect(reportedBand(state, 'god', 'critical_success')).toBe('critical_success');
  });
});
