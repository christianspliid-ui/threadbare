/**
 * Mounting losses wear a mortal down, and a mortal worn near nothing can lose their
 * story (2026-12-10, Spliid: "as the losses mount the quintessence stat should fall.
 * as it falls towards 0 the likelyhood of loosing the agent to death, insanity, grief,
 * or any other interesting agent story ending condition should increase").
 *
 * Before this, a lost scene in the unified path took no quintessence at all, and
 * passive regen refilled a whole bar in under two seasons, so losses never mounted.
 *
 * **Wear.** Each lost scene of a mortal the god holds adds to `lossWear` (a 0–1
 * property on the mortal) and takes the same share of quintessence now. Passive regen
 * stops at `max × (1 − lossWear)` (`phaseQuintessence.ts`), so the bar stays low while
 * the losses are carried. A won scene lifts some wear off. The existing broken state
 * (`brokenState.ts`) takes over at the bottom on its own.
 *
 * **Endings.** At each lost scene, once the bar is below `STORY_ENDING_BELOW_RATIO`,
 * a seeded roll decides whether this loss is the last. The chance grows as the bar
 * falls. How the story ends follows what was lost: a fight or a labour ends in death,
 * a loss among people in grief (they walk away from the god's thread), a loss of the
 * mind or the hidden world in madness (the thread breaks in their hands). The First
 * can only die, since the game's whole spine leans on the First's thread.
 *
 * Deterministic (hash of seed, action and tick), fail-soft (never throws).
 */

import type { GameState } from '../types/gameState';
import type { ReachDomain } from '../types/traits';
import { TICKS_PER_SEASON } from '../types/temporal';
import type { EncounterAftermathConceptRef, UnifiedAction } from '../types/unifiedAction';
import { LOSS_OUTCOMES } from '../types/unifiedAction';
import { getQuintessenceRatio, QUINTESSENCE_MAX_DEFAULT, QUINTESSENCE_DEFAULT } from '../types/quintessence';
import { QUINTESSENCE_RATIO_FLOOR } from '../data/nudge-constants';
import { MEETING_QUINTESSENCE_FLOOR } from '../data/meeting-nudge-constants';
import { markMortalDead } from './agentLifecycle';
import { getFirstId } from './meetingEncounter';
import { emitTrace } from './traceBuffer';
import { isRoutineTemplate } from './attentionCadence';
import { ageSeasonIndex } from './ageSeason';

/** Master switch. Off: losses cost no quintessence and never end a story. */
export const LOSS_WEARS_MORTALS = true;

/** Wear one lost scene adds (and quintessence share it takes now). */
export const LOSS_WEAR_PER_LOSS = 0.2;
/**
 * Daily life wears nobody. A failed rest, a bad day foraging or a botched barter (a
 * routine template) adds no wear and takes no quintessence, and a good one lifts none:
 * a story ends from a run of lost stories, not from chores. Measured 2026-12-13 with
 * `npm run tune:reading`: chores were two thirds of a held mortal's resolved scenes
 * and most of the wear that ended them in the first season.
 */
export const CHORES_WEAR_MORTALS = false;
/** Wear a critical loss adds. */
export const LOSS_WEAR_PER_GRAVE_LOSS = 0.3;
/** Wear a won scene lifts: half of what an ordinary loss costs. It was the whole of it (0.15), then a quarter (0.05): a
 * win and a loss evened out; in the one-year age a mortal has 5 to 15 stories and wins two of three, and
 * no run of losses ever mounted (1 mortal lost of 18, six simulated games, 2026-12-22).
 * Half of it since 2026-12-31 (0.05 to 0.1, with `LOSS_WIN_RESTORES_QUINTESSENCE`): under the two-card
 * limit a player wins about six stories in ten, and at a quarter wear only piled up. Twelve played
 * ages (`tune:reading --seeds 42,99,7,1,2,3` and `4,5,6,8,9,10`, `--bound 2 --play`): 20 of 36 held
 * mortals lost and the First in 5 ages at 0.05; 15 of 36 and the First in 1 at 0.1, the losses falling
 * in summer and autumn. 0.13 read the same, and so did `STORY_ENDING_MAX_CHANCE` 0.75 (14 of 36). */
export const LOSS_WEAR_HEAL_PER_WIN = 0.1;
/** Share of the bar a won scene gives back: half of what an ordinary loss takes (see above), so a mixed run holds
 * a mortal steady and only a losing streak drains them. Dashboard worlds 42/99/7, nobody playing: at 0.15
 * no story ended by losses, at 0.10 one of nine did (a six-loss streak). */
export const LOSS_WIN_RESTORES_QUINTESSENCE = 0.1;
/**
 * Share of a clean win's mending that a story won at a price (`success_at_cost`) gives.
 * It was the whole of it: a failed step inside a won story cost only some growth, so a
 * first season read as "nobody can lose" (agent rounds 20 to 22; Christian, 2026-12-06:
 * "just failing with no consequence is boring"). 0 mends nothing: the mortal's meter stays
 * where the last loss left it. 1 restores the old rule. Twelve played
 * ages each way (2027-01-01): 9 of 35 mortals lost at 0, and the nine seeds both arms share lose 6 either way.
 */
export const PRICED_WIN_MEND_SHARE: number = 0;
/** Wear that eases each tick on its own: one ordinary loss is gone after a season of rest. */
export const LOSS_WEAR_EASE_PER_TICK = LOSS_WEAR_PER_LOSS / TICKS_PER_SEASON;
/** Wear never quite reaches 1, so the regen ceiling is never zero. */
export const LOSS_WEAR_MAX = 0.95;
/** The property that carries wear on the mortal. */
export const LOSS_WEAR_PROPERTY = 'lossWear';

/**
 * Below this share of their quintessence, a loss can end a mortal's story.
 * Raised 0.35 to 0.65 on 2026-12-16 with `LOSS_WIN_RESTORES_QUINTESSENCE` 0.10 to 0.05, after
 * held stories were made harder (godsHandWeight.ts): a player who played every card lost a
 * third of their stories and still only 1 of 24 mortals, because the bar never sank far
 * enough. Six worlds, four held mortals each, every card played: 0.35 lost 2 of 24, 0.5 lost
 * 2, 0.65 lost 5. Christian's target is a quarter to a third.
 * Raised 0.65 to 0.8 on 2026-12-22 with the wear numbers above, for the one-year age: the second
 * loss a mortal carries is the first that can end the story. `npm run model:loops` holds the result
 * in the quarter-to-a-third band.
 */
export const STORY_ENDING_BELOW_RATIO = 0.8;
/** The chance at the very bottom. It falls to zero at `STORY_ENDING_BELOW_RATIO`. */
export const STORY_ENDING_MAX_CHANCE = 1;
/** The First's chance is this share of anyone else's: the game's spine bends before it breaks. */
export const STORY_ENDING_FIRST_CHANCE_MULT = 0.2;

export type StoryEndingKind = 'death' | 'grief' | 'madness';

/** How a story ends, by the reach of the scene that ended it. */
export const STORY_ENDING_BY_REACH: Readonly<Record<ReachDomain, StoryEndingKind>> = {
  iron: 'death',
  stone: 'death',
  heart: 'grief',
  gold: 'grief',
  shadow: 'madness',
  veil: 'madness',
  eye: 'madness',
  star: 'madness',
};

export const STORY_ENDING_TITLES: Readonly<Record<StoryEndingKind, string>> = {
  death: 'Their story ends',
  grief: 'Their story ends',
  madness: 'Their story ends',
};

export const STORY_ENDING_LINES: Readonly<Record<StoryEndingKind, string>> = {
  death: '{actor} had lost too often to survive losing again. {scene} was the last of it: {actor} is dead.',
  grief: '{actor} had lost too much to carry any more. After {scene}, {actor} let go of your thread and walked away from all of it.',
  madness: '{actor} had lost too often to stay whole. After {scene}, something in {actor} broke, and your thread slipped through hands that no longer knew it.',
};

/**
 * The ending's headline on the scene that ended a mortal's story, in place of "Lost"
 * (agent players, round eleven: "my main character's death is a clipped grey line").
 * `false` on the switch restores the grey row under the ledger.
 */
export const STORY_ENDING_IS_THE_HEADLINE: boolean = true;
export const STORY_ENDING_VERDICTS: Readonly<Record<StoryEndingKind, string>> = {
  death: 'Dead',
  grief: 'Gone in grief',
  madness: 'Lost to madness',
};
/** Under the ending's line: what stays with the god. */
export const STORY_ENDING_KEPT_LINE = 'The stories they won with your hand in them stay in your Legend.';

/** Stamped on a mortal whose story ended this way (read by the ending and the sheet). */
export const STORY_ENDED_PROPERTY = 'storyEnded';

export const STORY_ENDING_ROW_ID = 'aftermath.story_ending';

/**
 * The row a held mortal's loss leaves when it does not end the story: the wear the loss
 * just took, said so the player sees it before the last loss. Agent players (round 4):
 * "losing barely hurt: reputation fell a little and I still got three boons", while the
 * loss had quietly taken quintessence. The words change once another loss can end it.
 */
export const WORN_ROW_ID = 'aftermath.worn';
export const WORN_ROW_TITLE = 'Worn down';
export const WORN_ROW_LINES = {
  /** The next loss cannot end the story yet. */
  wearing: 'The loss wore on {actor}.',
  /** It can: the chance is the roll's own number for one more ordinary loss. */
  thin: '{actor} is worn down. One more lost story has a {percent}% chance of being {actor}\'s last.',
} as const;

export interface WornRow {
  readonly id: string;
  readonly kind: 'trait';
  readonly title: string;
  readonly detail: string;
  readonly polarity: 'loss';
  readonly actorId: string;
  readonly actorName: string;
  readonly concepts: readonly EncounterAftermathConceptRef[];
  readonly stateNoun: EncounterAftermathConceptRef;
  readonly direction: 'loss';
  readonly storyWeight: 'beat';
}

/**
 * The worn row for a loss that did not end the story. `nextLossChance` is the chance
 * that the next ordinary loss does (`storyRiskOf`), not the one this loss just rolled:
 * the row is a warning about what comes, and it said nothing after a first loss whose
 * successor could already be the last (agent players, round 7: warned twice, nothing
 * ended, "so I stopped believing it"; the chance was 5%). Pure.
 */
export function wornRowFor(actorId: string, actorName: string, nextLossChance: number): WornRow {
  const chip: EncounterAftermathConceptRef = { text: actorName, entityId: actorId, visualKind: 'agent', visualName: actorName };
  const line = nextLossChance > 0 ? WORN_ROW_LINES.thin.replace(/\{percent\}/g, String(chancePercent(nextLossChance))) : WORN_ROW_LINES.wearing;
  return {
    id: WORN_ROW_ID,
    kind: 'trait',
    title: WORN_ROW_TITLE,
    detail: line.replace(/\{actor\}/g, actorName),
    polarity: 'loss',
    actorId,
    actorName,
    concepts: [chip],
    // 2026-12-16 — the row names what happened ("Worn down"); the portrait (from
    // `concepts`) says to whom. With the actor as the noun the row read
    // "SCAR · KAEL THORNWEAVER", a name where the change should be.
    stateNoun: { text: WORN_ROW_TITLE },
    direction: 'loss',
    storyWeight: 'beat',
  };
}

/** The row a win at a price shows when it mended nothing a clean win would have. */
export const PRICE_ROW_ID = 'aftermath.price';
export const PRICE_ROW_TITLE = 'The price';
export const PRICE_ROW_LINE = '{actor} is no less worn. A clean win would have eased it.';

/**
 * "Won, at a price" named no price on any screen (agent round 25, two players of three: "I
 * couldn't find the price in the list"). The price a priced win has by rule is the mending
 * it forgoes (`PRICED_WIN_MEND_SHARE`); this row says so when there was something to mend. Pure.
 */
export function priceRowFor(actorId: string, actorName: string): WornRow {
  const chip: EncounterAftermathConceptRef = { text: actorName, entityId: actorId, visualKind: 'agent', visualName: actorName };
  return {
    ...wornRowFor(actorId, actorName, 0),
    id: PRICE_ROW_ID,
    title: PRICE_ROW_TITLE,
    detail: PRICE_ROW_LINE.replace(/\{actor\}/g, actorName),
    concepts: [chip],
    stateNoun: { text: PRICE_ROW_TITLE },
  };
}

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

/** A stable [0,1) roll from the world seed and the action, so a seed replays the same. */
export function storyEndingRoll(seed: number, actionId: string, tick: number): number {
  let h = 0x811c9dc5 ^ (seed >>> 0);
  const s = `${actionId}|${tick}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return (h >>> 0) / 0x100000000;
}

/** The chance that a loss at this ratio ends the story. Pure. */
export function storyEndingChance(ratio: number): number {
  if (ratio >= STORY_ENDING_BELOW_RATIO) return 0;
  return STORY_ENDING_MAX_CHANCE * (1 - clamp01(ratio) / STORY_ENDING_BELOW_RATIO);
}

/**
 * A whole mortal cannot be ended by one lost story: the rule this file was tuned to ("the
 * second loss a mortal carries is the first that can end the story"). Whole means wear
 * under `WHOLE_MORTAL_WEAR_BELOW` and a bar at or above `STORY_ENDING_BELOW_RATIO`. Before, a bar a few points
 * short of full (a win at a cost, a fight's blow) put the first loss just under the line:
 * a played age lost the First on day 4 to a roll of 1 in 100 on her first lost story.
 * `false` restores that.
 */
export const WHOLE_MORTALS_SURVIVE_A_LOSS: boolean = true;
/** Wear under this counts as none: the last sliver of an old loss easing away (half a win's mend). */
export const WHOLE_MORTAL_WEAR_BELOW = 0.05;

/**
 * The First's story cannot end in spring. She still wears and her bar still falls, so
 * summer finds her as the losses left her; only the ending waits. Written 2027-01-01: with
 * the circle's hand grown by rung and trades played alone, a played age lost the First on
 * day 2 (a wear trade, then one lost story), which ends the game inside the first half
 * hour, against the kinder spring. `false` restores that.
 */
export const FIRST_SURVIVES_SPRING: boolean = true;

/** The age's season as the ending chance reads it. Fail-soft: unreadable is "no season". */
function seasonOf(state: { doomClock?: { progress?: number } | null }): number | undefined {
  const p = state.doomClock?.progress;
  return typeof p === 'number' && Number.isFinite(p) ? ageSeasonIndex(p) : undefined;
}

/**
 * The chance that a loss ends this mortal's story: the one sum the roll, the rail and the
 * cards' prices read. `before` is the mortal before the loss lands.
 */
export function endingChanceOnLoss(
  before: { readonly wear: number; readonly ratio: number },
  ratioAfter: number,
  isFirst: boolean,
  /** The age's season (0 spring to 3 winter); left out, the season changes nothing. */
  season?: number,
): number {
  if (FIRST_SURVIVES_SPRING && isFirst && season === 0) return 0;
  if (WHOLE_MORTALS_SURVIVE_A_LOSS && before.wear < WHOLE_MORTAL_WEAR_BELOW && before.ratio >= STORY_ENDING_BELOW_RATIO) return 0;
  return storyEndingChance(ratioAfter) * (isFirst ? STORY_ENDING_FIRST_CHANCE_MULT : 1);
}

/** What `endingChanceOnLoss` needs of a mortal as she stands. */
function standing(node: { properties: Record<string, unknown> }): { wear: number; ratio: number } {
  const max = (node.properties.quintessenceMax ?? QUINTESSENCE_MAX_DEFAULT) as number;
  const q = (node.properties.quintessence ?? QUINTESSENCE_DEFAULT) as number;
  return { wear: lossWearOf(node), ratio: clamp01(q / (max > 0 ? max : 1)) };
}

/** The wear this mortal carries, 0–1. */
export function lossWearOf(node: { properties: Record<string, unknown> } | undefined): number {
  const w = node?.properties?.[LOSS_WEAR_PROPERTY];
  return typeof w === 'number' && Number.isFinite(w) ? clamp01(w) : 0;
}

/** Wear after one tick of rest. Pure. */
export function easedWear(wear: number): number {
  return Math.max(0, wear - LOSS_WEAR_EASE_PER_TICK);
}

/** Where passive regen stops for this node: its max, less what its losses wear away. */
export function regenCeiling(node: { properties: Record<string, unknown> }, max: number): number {
  return max * (1 - lossWearOf(node));
}

export function isHeldMortal(state: GameState, id: string): boolean {
  const node = state.graph.getNode(id);
  if (!node || node.type !== 'actor' || node.properties.actorType !== 'individual') return false;
  if (node.properties.deceased === true) return false;
  if (!state.ascendantId) return false;
  return state.graph.getOutgoingEdges(state.ascendantId, 'thread').some(e => e.target === id);
}

/** Where one more lost scene would leave this mortal. */
export interface LossLanding {
  readonly wearAfter: number;
  /** The quintessence to write now (harm already queued this tick lands after). */
  readonly qAfter: number;
  /** The share of the bar left once the loss and any queued harm have landed. */
  readonly ratioAfter: number;
}

/**
 * What a lost scene takes from this mortal: the one sum behind the roll, the scene's
 * At stake chip, the rail's meter and the Worn row, so the screen never shows a chance
 * the roll does not use. Pure (reads, never writes).
 */
export function lossLanding(
  state: Pick<GameState, 'pendingQuintessenceEvents'>,
  node: { id: string; properties: Record<string, unknown> },
  isFirst: boolean,
  grave = false,
): LossLanding {
  const wearBefore = lossWearOf(node);
  const max = (node.properties.quintessenceMax ?? QUINTESSENCE_MAX_DEFAULT) as number;
  const q = (node.properties.quintessence ?? QUINTESSENCE_DEFAULT) as number;
  const step = grave ? LOSS_WEAR_PER_GRAVE_LOSS : LOSS_WEAR_PER_LOSS;
  const wearAfter = Math.min(LOSS_WEAR_MAX, wearBefore + step);
  // The loss takes its share now, never below the floor (death is the roll's, not the
  // bar's). The First keeps the meeting's higher floor, as every other harm does.
  const floor = max * (isFirst ? MEETING_QUINTESSENCE_FLOOR : QUINTESSENCE_RATIO_FLOOR);
  // Harm already queued this tick (a fight's blows) lands after us: count it, so the
  // two together never cross the floor.
  const pending = (state.pendingQuintessenceEvents ?? [])
    .filter(ev => ev.targetNodeId === node.id)
    .reduce((sum, ev) => sum + (Number.isFinite(ev.delta) ? ev.delta : 0), 0);
  const landed = Math.max(floor, Math.min(q + pending - max * step, max * (1 - wearAfter)));
  return { wearAfter, qAfter: Math.min(q, landed - pending), ratioAfter: clamp01(landed / (max > 0 ? max : 1)) };
}

/** Where a card's wear leaves this mortal. Pure; the same floors a loss keeps. */
export function cardWearLanding(
  node: { id: string; properties: Record<string, unknown> },
  isFirst: boolean,
  wear: number,
): { wearAfter: number; qAfter: number } {
  const wearBefore = lossWearOf(node);
  const max = (node.properties.quintessenceMax ?? QUINTESSENCE_MAX_DEFAULT) as number;
  const q = (node.properties.quintessence ?? QUINTESSENCE_DEFAULT) as number;
  const step = Number.isFinite(wear) && wear > 0 ? wear : 0;
  const wearAfter = Math.min(LOSS_WEAR_MAX, wearBefore + step);
  const floor = max * (isFirst ? MEETING_QUINTESSENCE_FLOOR : QUINTESSENCE_RATIO_FLOOR);
  const qAfter = Math.min(q, Math.max(floor, Math.min(q - max * step, max * (1 - wearAfter))));
  return { wearAfter, qAfter };
}

/** A card wears the acting mortal (`costs.wear`). Held mortals only; false when nothing changed. */
export function applyCardWear(state: GameState, actorId: string, wear: number): boolean {
  try {
    if (!LOSS_WEARS_MORTALS || !(wear > 0) || !isHeldMortal(state, actorId)) return false;
    const node = state.graph.getNode(actorId)!;
    const isFirst = state.ascendantId ? getFirstId(state.graph, state.ascendantId) === node.id : false;
    const { wearAfter, qAfter } = cardWearLanding(node, isFirst, wear);
    state.graph.updateNode(node.id, {
      properties: node.properties.quintessence != null
        ? { [LOSS_WEAR_PROPERTY]: wearAfter, quintessence: qAfter }
        : { [LOSS_WEAR_PROPERTY]: wearAfter },
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Points in 100 a card's wear adds to "Story ends" if this story is then lost: the
 * roll's own sum with and without the wear. Null for anyone the god does not hold.
 */
export function cardWearEndingPoints(state: GameState, actorId: string, wear: number): number | null {
  try {
    if (!LOSS_WEARS_MORTALS || !isHeldMortal(state, actorId)) return null;
    const node = state.graph.getNode(actorId)!;
    const isFirst = state.ascendantId ? getFirstId(state.graph, state.ascendantId) === node.id : false;
    const plain = endingChanceOnLoss(standing(node), lossLanding(state, node, isFirst).ratioAfter, isFirst, seasonOf(state));
    const worn = cardWearLanding(node, isFirst, wear);
    const wornNode = { id: node.id, properties: { ...node.properties, [LOSS_WEAR_PROPERTY]: worn.wearAfter, quintessence: worn.qAfter } };
    const after = endingChanceOnLoss(standing(wornNode), lossLanding(state, wornNode, isFirst).ratioAfter, isFirst, seasonOf(state));
    return Math.max(0, Math.round((after - plain) * 100));
  } catch {
    return null;
  }
}

/** How near a held mortal's story is to ending, for the screens. */
export interface StoryRisk {
  /** The share of quintessence the mortal has now, 0–1. */
  readonly ratio: number;
  /** The chance that losing one more ordinary story ends theirs, 0–1 (the roll's own number). */
  readonly nextLossChance: number;
  readonly isFirst: boolean;
}

/**
 * The chance that this mortal's next lost story is the last, as the roll will compute
 * it for an ordinary loss (a grave loss takes more). Null for anyone the god does not
 * hold, and while losses wear nobody. Pure, fail-soft.
 */
export function storyRiskOf(state: GameState, actorId: string): StoryRisk | null {
  if (!LOSS_WEARS_MORTALS) return null;
  try {
    if (!isHeldMortal(state, actorId)) return null;
    const node = state.graph.getNode(actorId)!;
    const isFirst = state.ascendantId ? getFirstId(state.graph, state.ascendantId) === node.id : false;
    const { ratioAfter } = lossLanding(state, node, isFirst);
    return {
      ratio: clamp01(getQuintessenceRatio(node)),
      nextLossChance: endingChanceOnLoss(standing(node), ratioAfter, isFirst, seasonOf(state)),
      isFirst,
    };
  } catch {
    return null;
  }
}

/** A chance as the whole percent the screens print; a real chance never prints as 0. */
export function chancePercent(chance: number): number {
  if (!(chance > 0)) return 0;
  return Math.max(1, Math.min(100, Math.round(chance * 100)));
}

export interface StoryEndingRow {
  readonly id: string;
  readonly kind: 'future_hook';
  readonly title: string;
  readonly detail: string;
  readonly polarity: 'loss';
  readonly actorId: string;
  readonly actorName: string;
  readonly concepts: readonly EncounterAftermathConceptRef[];
  readonly stateNoun: EncounterAftermathConceptRef;
  readonly direction: 'loss';
  readonly storyWeight: 'beat';
  /** How the story ended, for the scene's headline. */
  readonly storyEnding: StoryEndingKind;
}

export interface LossWearResult {
  readonly wearBefore: number;
  readonly wearAfter: number;
  readonly ratioAfter: number;
  readonly ending?: StoryEndingKind;
  readonly row?: StoryEndingRow;
  /** A loss that did not end the story: what it wore away ({@link wornRowFor}). */
  readonly wornRow?: WornRow;
}

/**
 * Wear a held mortal by this resolved scene (a loss adds wear and takes quintessence;
 * a win lifts some), then, on a loss, roll whether their story ends. Null when the
 * actor is not a held mortal or nothing changed.
 */
export function applyLossWear(
  state: GameState,
  action: UnifiedAction,
  reach: ReachDomain,
  args: { readonly actorName: string; readonly sceneName: string; readonly tick: number },
): LossWearResult | null {
  if (!LOSS_WEARS_MORTALS) return null;
  try {
    if (!action.resolved || !action.outcome) return null;
    if (!isHeldMortal(state, action.actorId)) return null;
    if (!CHORES_WEAR_MORTALS && isRoutineTemplate(action.templateId)) return null;
    const node = state.graph.getNode(action.actorId)!;
    const lost = (LOSS_OUTCOMES as ReadonlySet<string>).has(action.outcome);
    const wearBefore = lossWearOf(node);
    const max = (node.properties.quintessenceMax ?? QUINTESSENCE_MAX_DEFAULT) as number;
    const q = (node.properties.quintessence ?? QUINTESSENCE_DEFAULT) as number;

    if (!lost) {
      // A win lifts wear and gives back what a loss takes from the bar, up to the
      // ceiling the remaining wear leaves. A mortal with no bar yet has nothing to mend.
      const mend = action.outcome === 'success_at_cost' ? PRICED_WIN_MEND_SHARE : 1;
      const wearAfter = Math.max(0, wearBefore - LOSS_WEAR_HEAL_PER_WIN * mend);
      const hasBar = node.properties.quintessence != null;
      const qAfter = hasBar ? Math.max(q, Math.min(max * (1 - wearAfter), q + max * LOSS_WIN_RESTORES_QUINTESSENCE * mend)) : q;
      if (wearAfter === wearBefore && qAfter === q) {
        // A priced win that a clean one would have mended names that as its price.
        if (mend >= 1) return null;
        const cleanWear = Math.max(0, wearBefore - LOSS_WEAR_HEAL_PER_WIN);
        const cleanQ = hasBar ? Math.max(q, Math.min(max * (1 - cleanWear), q + max * LOSS_WIN_RESTORES_QUINTESSENCE)) : q;
        if (cleanWear === wearBefore && cleanQ === q) return null;
        return { wearBefore, wearAfter, ratioAfter: getQuintessenceRatio(node), wornRow: priceRowFor(node.id, args.actorName) };
      }
      state.graph.updateNode(node.id, {
        properties: hasBar ? { [LOSS_WEAR_PROPERTY]: wearAfter, quintessence: qAfter } : { [LOSS_WEAR_PROPERTY]: wearAfter },
      });
      return { wearBefore, wearAfter, ratioAfter: getQuintessenceRatio(state.graph.getNode(node.id)!) };
    }

    const isFirst = state.ascendantId ? getFirstId(state.graph, state.ascendantId) === node.id : false;
    const { wearAfter, qAfter, ratioAfter } = lossLanding(state, node, isFirst, action.outcome === 'critical_failure');
    state.graph.updateNode(node.id, {
      properties: { [LOSS_WEAR_PROPERTY]: wearAfter, quintessence: qAfter },
    });

    // As she stood before the loss, not what the loss just wrote.
    const chance = endingChanceOnLoss({ wear: wearBefore, ratio: clamp01(q / (max > 0 ? max : 1)) }, ratioAfter, isFirst, seasonOf(state));
    const roll = storyEndingRoll(Number(state.seed ?? 0), action.actionId, args.tick);
    emitTrace({
      tick: args.tick,
      category: 'loss_mark',
      actorId: action.actorId,
      actionId: action.actionId,
      markKind: 'wear',
      summary: `Loss wear: ${action.actorId} ${wearBefore.toFixed(2)}→${wearAfter.toFixed(2)}, quintessence ratio ${ratioAfter.toFixed(2)}, ending chance ${chance.toFixed(2)}, roll ${roll.toFixed(2)}`,
    });
    if (chance <= 0 || roll >= chance) return { wearBefore, wearAfter, ratioAfter, wornRow: wornRowFor(node.id, args.actorName, storyRiskOf(state, node.id)?.nextLossChance ?? 0) };

    const kind: StoryEndingKind = isFirst ? 'death' : (STORY_ENDING_BY_REACH[reach] ?? 'grief');
    if (kind === 'death') {
      markMortalDead(state.graph, node.id, args.tick, { cause: 'worn_down', mode: 'retain' });
      // A ward or an echo kept them alive: the story goes on.
      if (state.graph.getNode(node.id)?.properties.deceased !== true) return { wearBefore, wearAfter, ratioAfter, wornRow: wornRowFor(node.id, args.actorName, storyRiskOf(state, node.id)?.nextLossChance ?? 0) };
    } else if (state.ascendantId) {
      for (const e of state.graph.getOutgoingEdges(state.ascendantId, 'thread')) {
        if (e.target === node.id) state.graph.removeEdge(e.id);
      }
    }
    state.graph.updateNode(node.id, {
      properties: { [STORY_ENDED_PROPERTY]: { kind, tick: args.tick, scene: args.sceneName } },
    });
    emitTrace({
      tick: args.tick,
      category: 'loss_mark',
      actorId: action.actorId,
      actionId: action.actionId,
      markKind: 'story_ending',
      summary: `Story ended: ${action.actorId} by ${kind} after ${action.templateId}`,
    });
    const chip: EncounterAftermathConceptRef = {
      text: args.actorName, entityId: node.id, visualKind: 'agent', visualName: args.actorName,
    };
    const row: StoryEndingRow = {
      id: STORY_ENDING_ROW_ID,
      kind: 'future_hook',
      title: STORY_ENDING_TITLES[kind],
      detail: STORY_ENDING_LINES[kind].replace(/\{actor\}/g, args.actorName).replace(/\{scene\}/g, args.sceneName),
      polarity: 'loss',
      actorId: node.id,
      actorName: args.actorName,
      concepts: [chip],
      stateNoun: chip,
      direction: 'loss',
      storyWeight: 'beat',
      storyEnding: kind,
    };
    return { wearBefore, wearAfter, ratioAfter, ending: kind, row };
  } catch {
    return null;
  }
}
