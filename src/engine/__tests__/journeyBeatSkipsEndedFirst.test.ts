import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

/**
 * Agent players, 2026-12-28: the aftermath said "Ondra is dead", and a new Journey vision
 * opened for her a few minutes later. The beat phase must pass by a First whose story ended.
 * A source check: staging a full journey to a death in a unit test costs a minute a run.
 */
describe('phaseJourneyBeat', () => {
  it('passes by a First who is dead or whose story ended', () => {
    const src = readFileSync(new URL('../journeyEngine.ts', import.meta.url), 'utf8');
    const phase = src.slice(src.indexOf('export function phaseJourneyBeat'));
    const guard = phase.indexOf('firstProps.deceased === true');
    expect(guard).toBeGreaterThan(-1);
    expect(guard).toBeLessThan(phase.indexOf('shouldBeatFire('));
    expect(phase.slice(guard, guard + 200)).toContain('storyEnded');
  });
});
