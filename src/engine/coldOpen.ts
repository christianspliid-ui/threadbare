/**
 * The cold open (2026-12-11): the game opens on a mortal, and the god is made by play.
 *
 * Before the world exists the player is shown three mortals, one found by each of three
 * awake hungers. Reaching for one decides the hunger, and with it the mandate, the map
 * and the spheres (the hunger's preset), which the world needs before it can be made.
 * The rest of the god's past (who it was, what it could not release, what the mortals
 * call it) starts as a seeded draw that fits the hunger and is remembered piece by piece
 * through spring: each remembering lets the player keep the draw or choose another.
 *
 * Pure: no module state, seeded randomness only. Fail-soft: every function returns a
 * usable value on missing data.
 */

import type { AccountRecord } from '../types/account';
import type { GameState, TickEvent } from '../types/gameState';
import { MAX_RECENT_EVENTS } from '../types/gameState';
import type { HungerDefinition } from '../types/hunger';
import { toStoredHungerId } from '../types/hunger';
import type { DilemmaInstance, NarrativeCandidate, MeetingStepNudge } from '../types/meetingEncounter';
import type { AscendantIdentity, RemembranceFragment, StirringImage } from '../types/remembrance';
import { HUNGER_CATALOG } from '../data/hunger-catalog';
import { COLD_OPEN_SCENES } from '../data/cold-open-scenes';
import { ORIGIN_FRAGMENTS, DRIVE_FRAGMENTS } from '../data/remembrance-fragments';
import {
  COLD_OPEN_CANDIDATE_COUNT,
  COLD_OPEN_HAND_SIZE,
  COLD_OPEN_QUIET_TICKS,
  REMEMBERING_CHAPTER_HOLD_MAX_TICKS,
  COLD_OPEN_UNNAMED,
  REMEMBERING_CHRONICLE,
  REMEMBERING_DUE_AFTER_BOND_TICKS,
  REMEMBERING_ORDER,
  type RememberingPiece,
} from '../data/cold-open-content';
import { awakeHungers, openCourts } from './accountRecord';
import { generateNarrativeCandidates } from './meetingEncounter';
import { buildPersonalitySeed, filterDriveFragments, filterOriginFragments } from './remembrance';
import { presetFromAlignment } from './spherePoints';
import { emitTrace } from './traceBuffer';
import { mulberry32 } from '../lib/prng';
import { getOriginPortraitUrl } from '../data/avatar-portrait-assets';

/** Salt for the cold open's own draws, so they do not move any other seeded draw. */
const COLD_OPEN_SALT = 0x434f4c44; // 'COLD'
/** Culture key for candidates drawn before a world exists; the meeting writes the real one. */
const NO_CULTURE_YET = 'default';
/** How much a remembering moment matters in the chronicle (0 to 1). */
const REMEMBERING_SIGNIFICANCE = 0.8;

/** One mortal the cold open shows, and the hunger that found them. */
export interface ColdOpenOffer {
  hunger: HungerDefinition;
  candidate: NarrativeCandidate;
}

/** What the cold open leaves on the game state. Absent on every other route. */
export interface ColdOpenState {
  /** The mortal the player reached for, carried into the meeting as it was shown. */
  candidate: NarrativeCandidate;
  /** The tick the First was bonded; null until then. The rememberings count from it. */
  bondTick: number | null;
  /** Which pieces of its past the god has remembered. */
  remembered: Record<RememberingPiece, boolean>;
  /** The world's introduction has been shown (`engine/worldIntro.ts`). Absent = not yet. */
  worldIntroSeen?: boolean;
}

function shuffled<T>(items: readonly T[], rng: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Three mortals, each the best match for a different awake hunger. A vignette is shown
 * once; a hunger whose matches are all taken gives its next one.
 */
export function drawColdOpenOffers(
  account: Pick<AccountRecord, 'awakeHungerIds'>,
  seed: number,
  wokenHungerId?: string | null,
): ColdOpenOffer[] {
  const rng = mulberry32((seed ^ COLD_OPEN_SALT) >>> 0);
  const awake = awakeHungers(account, HUNGER_CATALOG);
  const pool = awake.length > 0 ? awake : [...HUNGER_CATALOG];
  const order = shuffled(pool, rng);
  // A hunger woken this run leads, so the player meets what they just woke.
  const woken = wokenHungerId ? order.find(h => h.id === wokenHungerId || toStoredHungerId(h.id) === wokenHungerId) : undefined;
  const hungers = (woken ? [woken, ...order.filter(h => h !== woken)] : order).slice(0, COLD_OPEN_CANDIDATE_COUNT);

  const offers: ColdOpenOffer[] = [];
  const usedVignettes = new Set<string>();
  const usedNames = new Set<string>();
  hungers.forEach((hunger, i) => {
    const drawn = generateNarrativeCandidates(toStoredHungerId(hunger.id), NO_CULTURE_YET, seed + i);
    const candidate = drawn.find(c => !usedVignettes.has(c.vignetteId ?? c.tempId) && !usedNames.has(c.name)) ?? drawn[0];
    if (!candidate) return;
    usedVignettes.add(candidate.vignetteId ?? candidate.tempId);
    usedNames.add(candidate.name);
    offers.push({ hunger, candidate: { ...candidate, tempId: `candidate_${seed}_${i}` } });
  });
  return offers;
}

const weightFor = (fragment: RemembranceFragment, hunger: HungerDefinition): number =>
  fragment.hungerWeights[toStoredHungerId(hunger.id)] ?? 0;

/** The offered fragments with the one that best fits the hunger first. Stable for ties. */
function fittedFirst(fragments: readonly RemembranceFragment[], hunger: HungerDefinition): RemembranceFragment[] {
  return [...fragments]
    .map((fragment, index) => ({ fragment, index }))
    .sort((a, b) => weightFor(b.fragment, hunger) - weightFor(a.fragment, hunger) || a.index - b.index)
    .map(x => x.fragment);
}

/** The three memories the god may remember, the one that fits its hunger first. */
export function originOptionsFor(hunger: HungerDefinition, stirring: StirringImage | null, seed: number): RemembranceFragment[] {
  const offered = stirring ? filterOriginFragments(stirring, ORIGIN_FRAGMENTS, seed) : [];
  return fittedFirst(offered.length > 0 ? offered : ORIGIN_FRAGMENTS.slice(0, COLD_OPEN_CANDIDATE_COUNT), hunger);
}

/** The things the god could not release, for its remembered origin, the fitting one first. */
export function driveOptionsFor(hunger: HungerDefinition, origin: RemembranceFragment, seed: number): RemembranceFragment[] {
  const offered = filterDriveFragments(origin, DRIVE_FRAGMENTS, seed);
  return fittedFirst(offered.length > 0 ? offered : DRIVE_FRAGMENTS.slice(0, COLD_OPEN_CANDIDATE_COUNT), hunger);
}

/** The catalog hunger behind an identity; the first hunger when the id is unknown. */
export function hungerOfIdentity(identity: Pick<AscendantIdentity, 'hungerId'>): HungerDefinition {
  return HUNGER_CATALOG.find(h => toStoredHungerId(h.id) === identity.hungerId) ?? HUNGER_CATALOG[0];
}

/**
 * The god as it stands the moment a mortal is chosen: the hunger is the player's, the
 * past is a draw that fits it and waits to be remembered, and it has no name yet.
 */
export function identityFromColdOpen(
  hunger: HungerDefinition,
  account: Pick<AccountRecord, 'secondCourtHungerIds'>,
  stirring: StirringImage | null,
  seed: number,
  mortalName: string,
): AscendantIdentity {
  const origin = originOptionsFor(hunger, stirring, seed)[0];
  const drive = driveOptionsFor(hunger, origin, seed)[0];
  const court = openCourts(account, hunger)[0];
  return {
    mortalName,
    originFragmentId: origin.id,
    driveFragmentId: drive.id,
    timeSinceAscension: origin.timeSinceAscension ?? 'recent',
    mortalTags: [...origin.tags, ...drive.tags],
    divineName: COLD_OPEN_UNNAMED,
    hungerId: toStoredHungerId(hunger.id),
    hungerName: hunger.name,
    mandateDirection: hunger.mandateDirection,
    courtType: court?.courtType ?? 'high_house',
    sphereAlignment: hunger.sphereAlignment,
    spherePoints: presetFromAlignment(hunger.sphereAlignment),
    domainAffinities: hunger.domainAffinities,
    personalitySeed: buildPersonalitySeed(origin, drive, hunger, seed),
    ascendantLens: hunger.ascendantLens,
  };
}

/** The state the cold open starts a world with. */
export function createColdOpenState(candidate: NarrativeCandidate): ColdOpenState {
  return { candidate, bondTick: null, remembered: { origin: false, drive: false, name: false } };
}

/**
 * The scene written for this mortal's own opening moment (`cold-open-scenes.ts`), as the
 * meeting plays it; null for a vignette with no scene, which keeps the drawn dilemma.
 */
export function coldOpenSceneFor(vignetteId: string | undefined): DilemmaInstance | null {
  const template = vignetteId ? COLD_OPEN_SCENES.get(vignetteId) : undefined;
  if (!template?.test) return null;
  return {
    templateId: template.id,
    category: template.category,
    setup: template.setup,
    godVoice: template.godVoice,
    choices: template.choices,
    test: template.test,
    resonance: template.resonance,
  };
}

/**
 * The opening scene's hand: the cheapest card for each way she may go and the cheapest
 * that only steadies, in the authored order. A new player reads three cards, not seven.
 */
export function coldOpenHand<T extends Pick<MeetingStepNudge, 'id' | 'essenceCost' | 'poleLean'>>(nudges: readonly T[]): T[] {
  const cheapest = (pick: (n: T) => boolean): T | undefined =>
    nudges.filter(pick).reduce<T | undefined>((best, n) => (!best || n.essenceCost < best.essenceCost ? n : best), undefined);
  const chosen = new Set<T>();
  for (const pick of [(n: T) => n.poleLean === 'a', (n: T) => n.poleLean === 'b', (n: T) => n.poleLean === undefined]) {
    const card = cheapest(pick);
    if (card) chosen.add(card);
  }
  for (const n of nudges) {
    if (chosen.size >= COLD_OPEN_HAND_SIZE) break;
    chosen.add(n);
  }
  return nudges.filter(n => chosen.has(n)).slice(0, COLD_OPEN_HAND_SIZE);
}

/**
 * Takes the drawn face off the god's two nodes at arrival: until the origin is
 * remembered the god has no portrait, on the map or on its page. Writes the graph in
 * place; call once, before the first render.
 */
export function veilGodFace(state: Pick<GameState, 'graph' | 'ascendantId'>): void {
  const node = state.ascendantId ? state.graph.getNode(state.ascendantId) : undefined;
  if (!node) return;
  state.graph.updateNode(node.id, { properties: { originFragmentId: '' } });
  const avatarId = node.properties.avatarId;
  if (typeof avatarId === 'string' && state.graph.getNode(avatarId)) {
    state.graph.updateNode(avatarId, { properties: { originFragmentId: '', portraitAssetPath: '' } });
  }
}

/** Marks the bond on the cold open state. No-op on other routes or when already marked. */
export function noteColdOpenBond(state: Pick<GameState, 'coldOpen' | 'tick'>): Partial<GameState> {
  const cold = state.coldOpen;
  if (!cold || cold.bondTick !== null) return {};
  return { coldOpen: { ...cold, bondTick: state.tick } };
}

/** The piece of its past the god is due to remember now, or null. */
/** Running ticks left of the clear map after the cold open's bond; 0 outside a cold open. Pure. */
export function coldOpenQuietTicksLeft(state: Pick<GameState, 'coldOpen' | 'tick'>): number {
  const bondTick = state.coldOpen?.bondTick;
  if (bondTick === null || bondTick === undefined || !Number.isFinite(bondTick)) return 0;
  return Math.max(0, COLD_OPEN_QUIET_TICKS - Math.max(0, state.tick - bondTick));
}

/**
 * Is a remembering held by an open chapter? `chapterOpenSinceTick` is the tick a chapter
 * beat last mounted with no Aftermath dismissed since (null = none open). Pure.
 */
export function rememberingHeldByChapter(chapterOpenSinceTick: number | null, tick: number): boolean {
  if (chapterOpenSinceTick === null || !Number.isFinite(chapterOpenSinceTick)) return false;
  return tick - chapterOpenSinceTick <= REMEMBERING_CHAPTER_HOLD_MAX_TICKS;
}

export function dueRemembering(state: Pick<GameState, 'coldOpen' | 'tick'>): RememberingPiece | null {
  const cold = state.coldOpen;
  if (!cold || cold.bondTick === null) return null;
  const next = REMEMBERING_ORDER.find(piece => !cold.remembered[piece]);
  if (!next) return null;
  return state.tick - cold.bondTick >= REMEMBERING_DUE_AFTER_BOND_TICKS[next] ? next : null;
}

/** True while the god has not yet remembered its own face. */
export function godFaceUnremembered(state: Pick<GameState, 'coldOpen'>): boolean {
  return !!state.coldOpen && !state.coldOpen.remembered.origin;
}

export type RememberedChoice =
  | { piece: 'origin'; fragment: RemembranceFragment; mortalName: string }
  | { piece: 'drive'; fragment: RemembranceFragment }
  | { piece: 'name'; divineName: string };

/**
 * Writes a remembered piece onto the god. The hunger, the spheres and the world they
 * shaped do not change: only who the god was, what drove it and what it is called.
 * Returns the state patch; the caller touches the world (the graph is written in place).
 */
export function applyRemembering(state: GameState, choice: RememberedChoice, seed: number): Partial<GameState> {
  const cold = state.coldOpen;
  const identity = state.ascendantIdentity;
  if (!cold || !identity) return {};
  try {
    const hunger = hungerOfIdentity(identity);
    const originOf = (id: string) => ORIGIN_FRAGMENTS.find(f => f.id === id);
    const driveOf = (id: string) => DRIVE_FRAGMENTS.find(f => f.id === id);
    let next: AscendantIdentity = identity;
    let line = REMEMBERING_CHRONICLE[choice.piece];
    if (choice.piece === 'origin') {
      const drive = driveOf(identity.driveFragmentId);
      next = {
        ...identity,
        originFragmentId: choice.fragment.id,
        mortalName: choice.mortalName,
        timeSinceAscension: choice.fragment.timeSinceAscension ?? 'recent',
        mortalTags: [...choice.fragment.tags, ...(drive?.tags ?? [])],
        personalitySeed: drive ? buildPersonalitySeed(choice.fragment, drive, hunger, seed) : identity.personalitySeed,
      };
      // 2026-12-26 — a god with no name yet goes by the name it has just remembered,
      // until it remembers what it is called now. Two agent players typed a name here
      // and "stayed The Unnamed for the rest of the session".
      const typed = choice.mortalName.trim();
      if (identity.divineName === COLD_OPEN_UNNAMED && typed !== '' && typed !== COLD_OPEN_UNNAMED) {
        next = { ...next, divineName: typed };
      }
      line = line.replace('{mortalName}', choice.mortalName);
    } else if (choice.piece === 'drive') {
      const origin = originOf(identity.originFragmentId);
      next = {
        ...identity,
        driveFragmentId: choice.fragment.id,
        mortalTags: [...(origin?.tags ?? []), ...choice.fragment.tags],
        personalitySeed: origin ? buildPersonalitySeed(origin, choice.fragment, hunger, seed) : identity.personalitySeed,
      };
    } else {
      const divineName = choice.divineName.trim() || identity.divineName;
      next = { ...identity, divineName };
      line = line.replace('{divineName}', divineName);
    }

    // The god's two nodes carry the same facts for the pages and portraits that read the graph.
    const node = state.ascendantId ? state.graph.getNode(state.ascendantId) : undefined;
    if (node) {
      const avatarId = node.properties.avatarId;
      const avatar = typeof avatarId === 'string' ? state.graph.getNode(avatarId) : undefined;
      if (choice.piece === 'origin') {
        state.graph.updateNode(node.id, { properties: { originFragmentId: next.originFragmentId } });
        if (avatar) {
          state.graph.updateNode(avatar.id, {
            name: next.mortalName,
            properties: { originFragmentId: next.originFragmentId, portraitAssetPath: getOriginPortraitUrl(next.originFragmentId) },
          });
        }
      }
      if (next.divineName !== identity.divineName) state.graph.updateNode(node.id, { name: next.divineName });
    }

    const event: TickEvent = {
      id: `remembered_${choice.piece}_${state.tick}`,
      tick: state.tick,
      type: 'narrative',
      message: line,
      significance: REMEMBERING_SIGNIFICANCE,
    };
    emitTrace({
      tick: state.tick,
      category: 'cold_open.remembered',
      piece: choice.piece,
      summary: `cold_open.remembered: ${choice.piece} (${choice.piece === 'name' ? next.divineName : choice.fragment.id})`,
    });
    return {
      ascendantIdentity: next,
      coldOpen: { ...cold, remembered: { ...cold.remembered, [choice.piece]: true } },
      recentEvents: [...(state.recentEvents ?? []), event].slice(-MAX_RECENT_EVENTS),
    };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    emitTrace({
      tick: state.tick,
      category: 'cold_open.remembered',
      piece: choice.piece,
      error,
      summary: `cold_open.remembered: ${choice.piece} failed and was kept as drawn (${error})`,
    });
    // Fail-soft: the piece counts as remembered so the surface never loops.
    return { coldOpen: { ...cold, remembered: { ...cold.remembered, [choice.piece]: true } } };
  }
}
