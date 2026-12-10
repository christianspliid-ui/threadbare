/**
 * Which honours this age earned (`src/data/honours-content.ts`). Pure, zero PRNG,
 * fail-soft to none. Read once when the age ends, by `buildTwilightBeats`.
 */

import type { GameState } from '../types/gameState';
import { HONOURS, HONOUR_BY_A_HAIR_PROGRESS, type HonourDef, type HonourId } from '../data/honours-content';

/** The fullest way to win, 0..1: the sphere Mandate's progress or any mortal path's. */
export function fullestWinPath(state: Pick<GameState, 'mandateState'>): number {
  const m = state.mandateState;
  if (!m) return 0;
  let best = Number.isFinite(m.progress) ? (m.progress as number) : 0;
  for (const p of m.winPaths ?? []) if (Number.isFinite(p.progress) && p.progress > best) best = p.progress;
  return best;
}

export function earnedHonourIds(state: Pick<GameState, 'mandateState'>): HonourId[] {
  try {
    const m = state.mandateState;
    if (!m) return [];
    if (m.completed) return [`won_${m.wonByPath ?? 'spheres'}` as HonourId];
    return fullestWinPath(state) >= HONOUR_BY_A_HAIR_PROGRESS ? ['by_a_hair'] : [];
  } catch {
    return [];
  }
}

export function earnedHonours(state: Pick<GameState, 'mandateState'>): HonourDef[] {
  const ids = new Set(earnedHonourIds(state));
  return HONOURS.filter(h => ids.has(h.id));
}
