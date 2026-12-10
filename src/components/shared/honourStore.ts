/**
 * Honours kept across games (`src/data/honours-content.ts`). A UI record, not world
 * state: localStorage, one JSON value. Fail-soft: when localStorage throws, the count
 * lives in memory for the session.
 */

import { HONOUR_STORE_KEY } from '../../data/honours-content';

type Record_ = Record<string, { count: number }>;

let inMemory: Record_ = {};

function read(): Record_ {
  try {
    const raw = globalThis.localStorage?.getItem(HONOUR_STORE_KEY);
    if (!raw) return { ...inMemory };
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record_) : { ...inMemory };
  } catch {
    return { ...inMemory };
  }
}

/** Times each honour has been earned, this age included once it is recorded. */
export function honourCounts(): Readonly<Record<string, number>> {
  return Object.fromEntries(Object.entries(read()).map(([k, v]) => [k, v?.count ?? 0]));
}

/**
 * Record one age's honours, once per age key (a remount must not count twice).
 * Returns the count of each after recording.
 */
const recordedAges = new Set<string>();
export function recordHonours(ageKey: string, ids: readonly string[]): Readonly<Record<string, number>> {
  const rec = read();
  if (!recordedAges.has(ageKey)) {
    recordedAges.add(ageKey);
    for (const id of ids) rec[id] = { count: (rec[id]?.count ?? 0) + 1 };
    inMemory = rec;
    try {
      globalThis.localStorage?.setItem(HONOUR_STORE_KEY, JSON.stringify(rec));
    } catch {
      // Fail-soft: kept in memory for the session.
    }
  }
  return Object.fromEntries(ids.map(id => [id, rec[id]?.count ?? 0]));
}
