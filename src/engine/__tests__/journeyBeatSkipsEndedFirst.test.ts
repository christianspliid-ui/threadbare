import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

/**
 * Agent players, 2026-12-28: the aftermath said "Ondra is dead", and a new Journey vision
 * opened for her a few minutes later. The beat phase passes by a First whose story ended,
 * except for the Return, which closes the age's story (`apotheosisAfterOrdeal.thr2234.test.ts`
 * holds that half). A source check: staging a journey to a death costs a minute a run.
 */
describe('phaseJourneyBeat', () => {
  it('asks nothing of a First who is dead or whose story ended, before the Return', () => {
    const src = readFileSync(new URL('../journeyEngine.ts', import.meta.url), 'utf8');
    const phase = src.slice(src.indexOf('export function phaseJourneyBeat'));
    const guard = phase.indexOf('firstProps.deceased === true');
    expect(guard).toBeGreaterThan(-1);
    const block = phase.slice(guard, guard + 320);
    expect(block).toContain('storyEnded');
    expect(block).toContain("getJourneyPhase(doomProgress) !== 'return') continue;");
    expect(guard).toBeLessThan(phase.indexOf('if (!beatCheck.shouldFire) continue;'));
  });
});
