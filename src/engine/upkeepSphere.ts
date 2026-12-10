/**
 * Which pool pays the god's upkeep (dashboards, 2026-12-10).
 *
 * Thread upkeep (`processInfluenceMaintenance`) and source upkeep (`chargeSourceUpkeep`)
 * were both taken from the god's first sphere. That is also the pool every card without
 * a sphere of its own is paid from (`payingSphere`): 105 of the 208 priced god cards. A
 * played age held that pool near 2 while the other pools sat at 15 to 27, so most cards
 * read "Not enough mind essence" all game, and a god that tried every card cast about 5.
 *
 * Now each unit of upkeep is drawn from whichever pool is fullest at that moment, so
 * holding ground costs essence of any kind and the first sphere is left for cards.
 * Pure, zero PRNG.
 */

import type { SphereName } from '../types/index';
import { SPHERE_NAMES } from '../types/index';

/** Off: every upkeep is drawn from the first sphere, as before. */
export const UPKEEP_FROM_FULLEST_POOL = true;

/**
 * The pool the next upkeep charge is drawn from: the fullest one. Ties go to the first
 * sphere, then to `SPHERE_NAMES` order, so the choice is stable. Missing pool ⇒ primary.
 */
export function upkeepSphere(
  pool: Partial<Record<SphereName, number>> | undefined,
  primary: SphereName,
): SphereName {
  if (!UPKEEP_FROM_FULLEST_POOL || !pool) return primary;
  let best: SphereName = primary;
  let bestValue = Number.isFinite(pool[primary]) ? (pool[primary] as number) : 0;
  for (const s of SPHERE_NAMES) {
    const v = pool[s];
    if (typeof v === 'number' && Number.isFinite(v) && v > bestValue) {
      best = s;
      bestValue = v;
    }
  }
  return best;
}

/**
 * What a run of upkeep charges would draw from each pool, charged in order, each from
 * the fullest pool at its turn. Like the readout before it, it assumes every charge is
 * paid. Reads a copy; the pool passed in is never changed. Used by the income readout so
 * it names the pools the ledger will draw on.
 */
export function spreadUpkeep(
  pool: Partial<Record<SphereName, number>>,
  primary: SphereName,
  costs: readonly number[],
): Partial<Record<SphereName, number>> {
  const left: Partial<Record<SphereName, number>> = { ...pool };
  const drawn: Partial<Record<SphereName, number>> = {};
  for (const cost of costs) {
    if (!(cost > 0)) continue;
    const s = upkeepSphere(left, primary);
    left[s] = (left[s] ?? 0) - cost;
    drawn[s] = (drawn[s] ?? 0) + cost;
  }
  return drawn;
}
