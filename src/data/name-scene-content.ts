/**
 * What brings a scene to a mortal who has earned a name (`src/engine/nameScenes.ts`).
 */

import { TICKS_PER_SEASON } from '../types/temporal';

/** Off: a scene written for a name waits to be drawn by luck. */
export const NAME_SCENES_ENABLED = true;
/** Time for the name to travel before somebody comes. */
export const NAME_SCENE_DELAY_TICKS = 10;
/**
 * The time between two such scenes, over all the mortals the god holds: they share one clock of
 * chapters. Half a season is about seven in an age of some thirty chapters.
 */
export const NAME_SCENE_MIN_TICKS_APART = Math.round(TICKS_PER_SEASON / 2);
/** How often one name's visitor sets out. The second time is for the one who never found the mortal. */
export const NAME_SCENE_TRIES = 2;
/** Recorded on the seed; seeds that are due are taken in the order they were planted. */
export const NAME_SCENE_PRIORITY = 0.6;

/** Every seed an earned name plants carries this id prefix: its header and its firing read it. */
export const NAME_SCENE_SEED_PREFIX = 'seed_name_';

/** The lead the scene's header shows. */
export const NAME_SCENE_FOLLOWS_LEAD = 'A name gets around';

/** The line under the lead: whose name, and what it is. "Renowned" is not a name one is called. */
export function nameSceneLabel(mortalName: string, traitName: string): string {
  return traitName === 'Renowned'
    ? `${mortalName} has become famous.`
    : `People have begun to call ${mortalName} the ${traitName}.`;
}
