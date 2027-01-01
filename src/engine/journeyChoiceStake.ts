/**
 * What a journey vision's choice changes in the mortal, as one short line under the
 * choice: "Leans Courageous · Heart grows", or "No lean" when it changes nothing in them.
 *
 * Agent round 20 (and rounds 9 to 11 on The Call): the vision was "the one screen that
 * felt like a different, vaguer game": no odds, no cost, no stated consequence, while a
 * scene card says its lean. The effects were always applied (`applyBeatChoiceEffects`);
 * nothing told them. Pure; reads only the choice's declared effects.
 *
 * ─── Constants ───────────────────────────────────────────────────
 * | JOURNEY_CHOICES_SHOW_THEIR_STAKE | true | false hides the line (the choice reads as before) |
 * | JOURNEY_CHOICE_NO_LEAN           | 'No lean' | shown for a choice that changes nothing in the mortal |
 */
import type { BeatChoice } from '../types/journeyEngine';
import type { ValuePair } from '../types/agent';
import { leanTagFor } from './meetingFateLine';

export const JOURNEY_CHOICES_SHOW_THEIR_STAKE: boolean = true;
export const JOURNEY_CHOICE_NO_LEAN = 'No lean';
/** A reach that rises or falls by the choice. `{reach}` is the reach's name. */
export const JOURNEY_CHOICE_REACH_LINES = { up: '{reach} grows', down: '{reach} wanes' } as const;
export const JOURNEY_CHOICE_STAKE_JOIN = ' · ';

const cap = (w: string): string => (w ? w.charAt(0).toUpperCase() + w.slice(1) : w);

/** The stake line for one choice, or null when the line is switched off. */
export function journeyChoiceStakeLine(effects: BeatChoice['effects'] | undefined): string | null {
  if (!JOURNEY_CHOICES_SHOW_THEIR_STAKE) return null;
  const parts: string[] = [];
  for (const [pair, shift] of Object.entries(effects?.axiologicalShifts ?? {})) {
    if (typeof shift !== 'number' || !Number.isFinite(shift) || shift === 0) continue;
    const tag = leanTagFor(pair as ValuePair, shift > 0 ? 'a' : 'b');
    if (tag) parts.push(tag);
  }
  for (const [reach, change] of Object.entries(effects?.reachChanges ?? {})) {
    if (typeof change !== 'number' || !Number.isFinite(change) || change === 0) continue;
    parts.push((change > 0 ? JOURNEY_CHOICE_REACH_LINES.up : JOURNEY_CHOICE_REACH_LINES.down).replace('{reach}', cap(reach)));
  }
  return parts.length > 0 ? parts.join(JOURNEY_CHOICE_STAKE_JOIN) : JOURNEY_CHOICE_NO_LEAN;
}
