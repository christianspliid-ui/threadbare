/**
 * 2026-12-10 — Spliid: a Mandate lost by a hair "is a fine ending, and should probably
 * get an achievement". Honours are read from the Mandate at the age's end.
 */
import { describe, expect, it } from 'vitest';
import { earnedHonourIds } from '../honours';
import { HONOUR_BY_A_HAIR_PROGRESS } from '../../data/honours-content';

const m = (over: Record<string, unknown>) => ({ mandateState: { progress: 0, completed: false, ...over } as never });

describe('earnedHonourIds', () => {
  it('a doom ending with the Mandate all but won earns By a Hair', () => {
    expect(earnedHonourIds(m({ progress: 0.97 }))).toEqual(['by_a_hair']);
    expect(earnedHonourIds(m({ progress: HONOUR_BY_A_HAIR_PROGRESS - 0.01 }))).toEqual([]);
  });

  it('a mortal path all but filled counts too', () => {
    expect(earnedHonourIds(m({ progress: 0.2, winPaths: [{ id: 'legend', current: 14, target: 15, progress: 14 / 15 }] }))).toEqual(['by_a_hair']);
  });

  it('a won Mandate earns the honour of the way it was won', () => {
    expect(earnedHonourIds(m({ progress: 1, completed: true }))).toEqual(['won_spheres']);
    expect(earnedHonourIds(m({ progress: 0.3, completed: true, wonByPath: 'apotheosis' }))).toEqual(['won_apotheosis']);
  });

  it('no Mandate, no honour', () => {
    expect(earnedHonourIds({ mandateState: undefined } as never)).toEqual([]);
  });
});
