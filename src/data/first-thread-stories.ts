/**
 * The First's own thread: which scene brings each opening vignette's premise back.
 *
 * One row per candidate vignette that has a thread authored. A vignette without a
 * row simply has no thread yet (`firstThread.ts` plants nothing). Add a row when
 * its scenes exist under `src/data/encounters/first-thread-*.ts`.
 */

import type { UnifiedActionTemplate } from '../types/unifiedAction';
import { FIRST_THREAD_SENTINEL, SENTINEL_WORD_FROM_THE_WALL_ID } from './encounters/first-thread-sentinel';
import { FIRST_THREAD_SABOTEUR, SABOTEUR_THE_THIRD_BOLT_ID } from './encounters/first-thread-saboteur';
import { FIRST_THREAD_ORATOR, ORATOR_WITHOUT_A_CROWD_ID } from './encounters/first-thread-orator';
import { CHAMPION_THE_THIRD_ROW_ID, FIRST_THREAD_CHAMPION } from './encounters/first-thread-champion';

export interface FirstThreadStory {
  /** The seed-only scene that opens the thread. */
  readonly templateId: string;
  /** What the chronicle says when the thread is planted. */
  readonly seedLabel: string;
}

/**
 * Ticks after the bond before the thread's first scene may fire: half a season,
 * after her first chapters and before the opening is forgotten.
 * @range 12–180
 */
export const FIRST_THREAD_DELAY_TICKS = 45;

/** Above an ordinary sequel (1.0), so her own story is not crowded out when it comes due. @range 1–3 */
export const FIRST_THREAD_SEED_PRIORITY = 2;

export const FIRST_THREAD_STORIES: Readonly<Record<string, FirstThreadStory>> = {
  'vignette.iron.sentinel': {
    templateId: SENTINEL_WORD_FROM_THE_WALL_ID,
    seedLabel: 'Something is still moving below the wall she used to watch.',
  },
  'vignette.shadow.saboteur': {
    templateId: SABOTEUR_THE_THIRD_BOLT_ID,
    seedLabel: 'Somebody walked out of the town behind the gate he opened.',
  },
  'vignette.heart.demagogue': {
    templateId: ORATOR_WITHOUT_A_CROWD_ID,
    seedLabel: 'The market square did something with his words after the guards moved him along.',
  },
  'vignette.iron.champion': {
    templateId: CHAMPION_THE_THIRD_ROW_ID,
    seedLabel: 'The woman in the third row won that night, and the pit has not forgiven her.',
  },
};

/** Every thread's scenes, in one list. `unified-action-templates.ts` registers it. */
export const FIRST_THREAD_SCENES: readonly UnifiedActionTemplate[] = [
  ...FIRST_THREAD_SENTINEL,
  ...FIRST_THREAD_SABOTEUR,
  ...FIRST_THREAD_ORATOR,
  ...FIRST_THREAD_CHAMPION,
];

/** Every scene that belongs to a First's own thread, by id. The ending reads it. */
export const FIRST_THREAD_TEMPLATES: ReadonlyMap<string, UnifiedActionTemplate> = new Map(
  FIRST_THREAD_SCENES.map(template => [template.id, template] as const),
);

/** The ending retells at most this many of her thread's scenes, the latest ones. @range 1–4 */
export const FIRST_THREAD_ENDING_MAX_LINES = 2;
