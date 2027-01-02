/**
 * godMoves — the moves open to the god on the map right now, and when the game asks.
 *
 * Words, ranking and the switches are in `src/data/god-moves-content.ts`.
 *
 * - `buildGodMoves` lists the moves: defend a contested place, walk to where a held
 *   mortal's road ends when that is outside the circle, claim a place the claim card can
 *   reach, tend a held place. A card move is listed only when `armedTargets` says the cast
 *   would be taken now, at a price the pool can pay, so a mark never promises a refusal.
 *   The cards arrive by lesson, so a move kind cannot show before its lesson has opened.
 * - `stepGodMoveAsk` decides, once for each closed chapter of a held mortal, whether the
 *   clock is held for the best move: the first of its kind, a rival at a held place, or a
 *   road that ends outside the circle. Never in a chapter a lesson arrived in, and at most
 *   `GOD_MOVE_ASKS_PER_SEASON` a season.
 *
 * Pure: reads the world, never writes it. No randomness.
 *
 * ─── Fail-soft ───────────────────────────────────────────────────
 * | No god, no presence, switch off | no moves |
 * | A card not in the hand          | its moves are left out |
 * | Any throw in one kind           | that kind is left out, the rest stand |
 */
import type { GameState } from '../../types/gameState';
import type { HexCoord, SphereName } from '../../types';
import type { WorldRef } from '../../types/worldRef';
import type { WorldGraph } from '../graph';
import {
  GOD_MOVES_ENABLED,
  GOD_MOVES_SHOWN,
  GOD_MOVE_ASKS_ENABLED,
  GOD_MOVE_ASKS_PER_SEASON,
  GOD_MOVE_ASK_ENDING_WAIT_TICKS,
  GOD_MOVE_ASK_WAITS_FOR_THE_ENDING,
  GOD_MOVE_ASK_LINE,
  GOD_MOVE_ASK_LINE_WALK,
  GOD_MOVE_ASK_WALK_WHY,
  GOD_MOVE_CARD,
  GOD_MOVE_CLAIMS_SHOWN,
  GOD_MOVE_CLAIM_NAMES_THE_STORY,
  GOD_MOVE_HOVER,
  GOD_MOVE_PAYING_PLACES,
  GOD_MOVE_REASON,
  GOD_MOVE_RIVAL_FALLBACK,
  GOD_MOVE_SCORE,
  GOD_MOVE_WALK_TO_CLAIM_HEXES,
  type GodMoveKind,
} from '../../data/god-moves-content';
import {
  BASE_SOURCE_INCOME,
  SANCTITY_BUILD_PER_ACTION,
  SANCTITY_FLOWERING_THRESHOLD,
  sourceDepthMultiplier,
  sourceTierMultiplier,
  sourceUpkeepAtRank,
} from '../../data/essence-sources';
import { TICKS_PER_DAY } from '../../data/attention-constants';
import { getUnifiedTemplateById } from '../../data/unified-action-templates';
import { sphereWord } from '../../data/essence-format';
import { heldSources, upkeepChargedSources } from '../essenceSources';
import { dominionScaledEssenceCost, sourceIncomeMultiplier } from '../dominion';
import { circleHandScaleNow, godsCircleRadius, presenceHex, presenceIdOf, readCircleGrowth, stoodWithId } from '../godsCircle';
import { hexDistance } from '../delivery';
import { HELD_GROUND_EASE, HELD_GROUND_REACH } from '../heldGround';
import { isActionRevealed } from '../actionUnlock';
import { lessonOpen, readLessonLedger } from '../lessons';
import { measureWinPaths } from '../winPaths';
import { isRoutineChapter } from '../chapterArchive';
import { getLocationNodes } from '../sublocationShape';
import { resolveLocationToHex } from '../encounterAwareness';
import { isHexKnown } from './knowledge';
import { ageSeasonIndex } from '../ageSeason';
import { armedCardName, armedTargetsSelector, armedTargetsStamp, buildArmedTargets, type ArmedTargetsVM } from './armedTargets';
import { buildHandCard, isGodCard } from './godRail';
import { buildHeldMortals } from './map/heldMortals';
import { payWords } from './heldPlacesLine';
import { readView, type ViewSelector } from './readView';
import { shouldAutoOpenEncounterNotification } from './stage/encounterNotificationRuntime';

export interface GodMoveVM {
  /** `kind:targetId`: stable while the move stays open. */
  id: string;
  kind: GodMoveKind;
  /** The card a press aims, or null for a walk. */
  cardId: string | null;
  /** What the card lands on, or null for a walk. */
  ref: WorldRef | null;
  hex: HexCoord;
  /** The place (or the mortal) the move is at. */
  name: string;
  /** Essence the card costs, or null for a walk. */
  price: number | null;
  /** The pool that pays, for the mark's tint. */
  paySphere: SphereName | null;
  hover: string;
  /** The mark's accessible name. */
  what: string;
  /** For a walk: who goes and why, said after the clock's line. */
  askWhy?: string;
  /** A walk to where a held mortal's story is: the one walk worth holding the clock for again. */
  towardStory?: boolean;
  score: number;
  /** Why it ranks where it does. */
  reasons: string[];
}

export interface GodMovesVM {
  moves: GodMoveVM[];
  /** Moves found before the cap, so a reader can tell "none" from "more than shown". */
  found: number;
}

const EMPTY: GodMovesVM = { moves: [], found: 0 };

const fill = (template: string, slots: Record<string, string | number>): string =>
  template.replace(/\{(\w+)\}/g, (_, k: string) => String(slots[k] ?? ''));

const hexWords = (n: number): string => (n === 1 ? '1 hex' : `${n} hexes`);

function parseHexKey(key: string): HexCoord | null {
  const [c, r] = key.split(',').map(Number);
  return Number.isFinite(c) && Number.isFinite(r) ? { col: c, row: r } : null;
}

function primarySphereOf(graph: WorldGraph, godId: string): SphereName | undefined {
  return (graph.getNode(godId)?.properties?.sphereAlignment as { primary?: SphereName } | undefined)?.primary;
}

/** Whether the card is in the god's hand (the same test the rail and the arm use). */
function inHand(state: GameState, cardId: string): boolean {
  const t = getUnifiedTemplateById(cardId);
  return !!t && isGodCard(t) && isActionRevealed(t, state.unlockedActionIds);
}

/**
 * What a new claim would pay a tick, after its own upkeep: a new place is dormant, pays
 * the god's foremost sphere, and stands last in that sphere's diminishing returns.
 */
export function claimNetPerTick(graph: WorldGraph, godId: string, hostId: string, sphere: SphereName | undefined): number {
  const sameSphere = heldSources(graph, godId).filter(({ src }) => src.sphereAffinity === sphere && !src.desecrated).length;
  const gross = BASE_SOURCE_INCOME.shrine
    * sourceTierMultiplier('dormant')
    * sourceDepthMultiplier(sameSphere)
    * sourceIncomeMultiplier(graph, godId, hostId);
  return gross - sourceUpkeepAtRank(upkeepChargedSources(graph, godId).length);
}

type ReadArmed = (cardId: string) => ArmedTargetsVM;

/**
 * The castable targets of one hand card, or none when the card is not in the hand. A
 * place the god is already playing that card on is left out: the cast takes a few ticks
 * to land, and a mark that stayed would invite paying twice.
 */
function castable(state: GameState, read: ReadArmed, cardId: string) {
  if (!inHand(state, cardId)) return [];
  const under = new Set((state.unifiedActions ?? [])
    .filter(a => a.actorId === state.ascendantId && a.templateId === cardId)
    .map(a => a.targetId));
  return Object.values(read(cardId).lit).filter(e => e.state === 'castable' && e.ref.kind === 'location' && !under.has(e.ref.id));
}

function priceOf(state: GameState, cardId: string, primary: SphereName): { price: number; paySphere: SphereName; name: string } | null {
  const t = getUnifiedTemplateById(cardId);
  if (!t) return null;
  const card = buildHandCard(state, t, primary);
  if (!card.payable) return null;
  return { price: card.parCost, paySphere: card.paySphere, name: armedCardName(t) };
}

/**
 * What the card costs on this place: the god's Dominion there scales it, as the card's
 * own face and the charge do. The mark printed the price at par until 2027-01-02.
 */
function priceOn(state: GameState, cardId: string, targetId: string, par: number): number {
  const t = getUnifiedTemplateById(cardId);
  return t ? dominionScaledEssenceCost(state.graph, state.ascendantId, t, targetId).cost : par;
}

/** Every move open now, best first, capped at `GOD_MOVES_SHOWN`. */
export function buildGodMoves(state: GameState, read: ReadArmed = (id) => buildArmedTargets(state, id)): GodMovesVM {
  if (!GOD_MOVES_ENABLED) return EMPTY;
  const graph = state.graph;
  const godId = state.ascendantId;
  if (!graph || !godId || !graph.getNode(godId)) return EMPTY;
  const here = presenceHex(graph, godId);
  const primary = primarySphereOf(graph, godId);
  if (!here || !primary) return EMPTY;

  // A presence already on the road is offered no second walk.
  const presenceId = presenceIdOf(graph, godId);
  const queue = (presenceId ? graph.getNode(presenceId)?.properties?.movementState as { movementQueue?: unknown[] } | undefined : undefined)?.movementQueue;
  const walking = Array.isArray(queue) && queue.length > 0;

  const found: GodMoveVM[] = [];
  const kind = (run: () => void) => {
    try {
      run();
    } catch (err) {
      console.warn(`[godMoves] ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const held = heldSources(graph, godId);
  const heldById = new Map(held.map(h => [h.host.id, h]));
  const seatId = graph.getNode(godId)?.properties?.homeSeatLocationId as string | undefined;
  const rivalName = (id: string | undefined): string =>
    (id && ((state.rivalDefinitions ?? []).find(r => r.id === id)?.name || graph.getNode(id)?.name)) || GOD_MOVE_RIVAL_FALLBACK;

  // ── Defend: a held place a rival is at ──
  kind(() => {
    const card = priceOf(state, GOD_MOVE_CARD.defend, primary);
    if (!card) return;
    for (const entry of castable(state, read, GOD_MOVE_CARD.defend)) {
      const src = heldById.get(entry.ref.id)?.src;
      if (!src || (!src.contestedBy && !src.desecrated)) continue;
      const hex = parseHexKey(entry.hexKey);
      if (!hex) continue;
      const price = priceOn(state, GOD_MOVE_CARD.defend, entry.ref.id, card.price);
      found.push({
        id: `defend:${entry.ref.id}`, kind: 'defend', cardId: GOD_MOVE_CARD.defend, ref: entry.ref, hex, name: entry.name,
        price, paySphere: card.paySphere,
        hover: fill(src.desecrated ? GOD_MOVE_HOVER.defendDesecrated : GOD_MOVE_HOVER.defend, { card: card.name, place: entry.name, price, rival: rivalName(src.contestedBy) }) + GOD_MOVE_HOVER.press,
        what: `${card.name} on ${entry.name}`,
        score: GOD_MOVE_SCORE.defend, reasons: [GOD_MOVE_REASON.defend],
      });
    }
  });

  // ── Walk: a held mortal's road ends (or she stands) outside the circle ──
  kind(() => {
    if (walking || !lessonOpen(state, 'move') || circleHandScaleNow(state) === 1) return;
    const radius = godsCircleRadius(state);
    const mortals = buildHeldMortals(graph, godId, state.tick);
    // One walk at most: a mortal on the road to a story first, then the First, then by name (the list's order).
    const ordered = [...mortals].sort((a, b) => Number(!!b.journey?.purpose) - Number(!!a.journey?.purpose));
    // The mortal the god stands with takes the presence along: there is no walk to offer for her.
    const stoodWith = stoodWithId(graph, godId);
    for (const m of ordered) {
      if (m.agentId === stoodWith) continue;
      const dest = m.journey?.destHex ?? m.hex;
      const beyond = hexDistance(here, dest) - radius;
      if (beyond <= 0) continue;
      const toRoadEnd = !!m.journey;
      const place = toRoadEnd ? m.journey!.destName : m.name;
      found.push({
        id: `walk:${m.agentId}`, kind: 'walk', cardId: null, ref: null, hex: { col: dest.col, row: dest.row }, name: place,
        price: null, paySphere: null,
        hover: fill(toRoadEnd ? GOD_MOVE_HOVER.walk : GOD_MOVE_HOVER.walkStands, { place, mortal: m.name, hexes: hexWords(beyond), scale: circleHandScaleNow(state) }) + GOD_MOVE_HOVER.pressWalk,
        what: `walk to ${place}`,
        askWhy: fill(toRoadEnd ? GOD_MOVE_ASK_WALK_WHY.walk : GOD_MOVE_ASK_WALK_WHY.walkStands, { mortal: m.name }),
        towardStory: !!m.journey?.purpose,
        score: toRoadEnd ? GOD_MOVE_SCORE.walk + (m.journey?.purpose ? 1 : 0) : GOD_MOVE_SCORE.walkStands,
        reasons: [toRoadEnd ? GOD_MOVE_REASON.walk : GOD_MOVE_REASON.walkStands],
      });
      break;
    }
  });

  // ── Claim: a place the claim card reaches that is not yet the god's ──
  kind(() => {
    const card = priceOf(state, GOD_MOVE_CARD.claim, primary);
    if (!card) return;
    const dominion = measureWinPaths(state).find(p => p.id === 'dominion');
    // The held mortal whose story this hex would ease if it were held: her road ends within held ground's reach, or she stands there.
    const mortalsHere = GOD_MOVE_CLAIM_NAMES_THE_STORY && HELD_GROUND_EASE > 0 ? buildHeldMortals(graph, godId, state.tick) : [];
    const storyAt = (hex: HexCoord): { mortal: string; road: boolean } | null => {
      for (const m of mortalsHere) {
        if (m.journey && hexDistance(m.journey.destHex, hex) <= HELD_GROUND_REACH) return { mortal: m.name, road: true };
      }
      for (const m of mortalsHere) {
        if (!m.journey && hexDistance(m.hex, hex) <= HELD_GROUND_REACH) return { mortal: m.name, road: false };
      }
      return null;
    };
    const growth = readCircleGrowth(state);
    const charged = upkeepChargedSources(graph, godId).length;
    const open = castable(state, read, GOD_MOVE_CARD.claim)
      .filter(e => !heldById.has(e.ref.id) && e.ref.id !== seatId)
      .map(e => ({ entry: e, hex: parseHexKey(e.hexKey) }))
      .filter((x): x is { entry: typeof x.entry; hex: HexCoord } => !!x.hex)
      .map(x => ({ ...x, story: storyAt(x.hex) }))
      // A place a held mortal's story is at comes first, then the nearest.
      .sort((a, b) => Number(!!b.story?.road) - Number(!!a.story?.road) || hexDistance(here, a.hex) - hexDistance(here, b.hex) || a.entry.name.localeCompare(b.entry.name))
      .slice(0, GOD_MOVE_CLAIMS_SHOWN);
    const pays = charged < GOD_MOVE_PAYING_PLACES;
    const slots = (place: string, hostId: string) => ({
      card: card.name, place, price: priceOn(state, GOD_MOVE_CARD.claim, hostId, card.price), pay: payWords(claimNetPerTick(graph, godId, hostId, primary) * TICKS_PER_DAY),
      sphere: sphereWord(primary), places: (dominion?.current ?? 0) + 1, target: dominion?.target ?? '',
    });
    for (const { entry, hex, story } of open) {
      const forStory = story ? fill(story.road ? GOD_MOVE_HOVER.claimForStoryRoad : GOD_MOVE_HOVER.claimForStoryStands, { mortal: story.mortal }) : '';
      const circle = growth.placesToNext === null ? ''
        : growth.placesToNext <= 1 ? GOD_MOVE_HOVER.claimCircleNow
          : fill(GOD_MOVE_HOVER.claimCircle, { more: growth.placesToNext });
      found.push({
        id: `claim:${entry.ref.id}`, kind: 'claim', cardId: GOD_MOVE_CARD.claim, ref: entry.ref, hex, name: entry.name,
        price: priceOn(state, GOD_MOVE_CARD.claim, entry.ref.id, card.price), paySphere: card.paySphere,
        hover: forStory + fill(pays ? GOD_MOVE_HOVER.claim : GOD_MOVE_HOVER.claimReach, slots(entry.name, entry.ref.id)) + circle + GOD_MOVE_HOVER.press,
        what: `${card.name} on ${entry.name}`,
        // Only a road's end outranks the walk: where she merely stands, the pay-against-reach order still decides.
        score: (story?.road ? GOD_MOVE_SCORE.claimForStory : pays ? GOD_MOVE_SCORE.claim : GOD_MOVE_SCORE.claimReach) - hexDistance(here, hex) * 0.01,
        reasons: [...(story?.road ? [GOD_MOVE_REASON.claimForStory] : []), pays ? GOD_MOVE_REASON.claim : GOD_MOVE_REASON.claimReach],
      });
    }
    // Nothing in reach: the nearest known place the card takes is worth the walk.
    if (open.length > 0 || walking || !lessonOpen(state, 'move') || !inHand(state, GOD_MOVE_CARD.claim)) return;
    const radius = godsCircleRadius(state);
    const takes = getUnifiedTemplateById(GOD_MOVE_CARD.claim)?.targetSubtypes ?? [];
    const under = new Set((state.unifiedActions ?? []).filter(a => a.actorId === godId && a.templateId === GOD_MOVE_CARD.claim).map(a => a.targetId));
    const near = getLocationNodes(graph)
      .filter(n => takes.includes(String(n.properties?.locationSubtype ?? '')) && !heldById.has(n.id) && n.id !== seatId && !under.has(n.id))
      .map(n => ({ node: n, hex: resolveLocationToHex(graph, n.id) }))
      .filter((x): x is { node: typeof x.node; hex: HexCoord } => !!x.hex && isHexKnown(state, `${x.hex.col},${x.hex.row}`))
      .map(x => ({ ...x, away: hexDistance(here, x.hex) }))
      // Outside the circle only: a place inside it that the card refuses is refused for another reason, and a walk would not help.
      .filter(x => x.away > radius && x.away <= GOD_MOVE_WALK_TO_CLAIM_HEXES)
      .sort((a, b) => a.away - b.away || a.node.id.localeCompare(b.node.id))[0];
    if (!near) return;
    const place = near.node.name ?? near.node.id;
    found.push({
      id: `walk:claim:${near.node.id}`, kind: 'walk', cardId: null, ref: null, hex: { col: near.hex.col, row: near.hex.row }, name: place,
      price: null, paySphere: null,
      hover: fill(GOD_MOVE_HOVER.walkToClaim, { ...slots(place, near.node.id), hexes: hexWords(near.away) }) + GOD_MOVE_HOVER.pressWalk,
      what: `walk to ${place}`,
      askWhy: fill(GOD_MOVE_ASK_WALK_WHY.walkToClaim, { card: card.name }),
      score: (pays ? GOD_MOVE_SCORE.walkToClaim : GOD_MOVE_SCORE.walkToClaimReach) - near.away * 0.01,
      reasons: [GOD_MOVE_REASON.walkToClaim],
    });
  });

  // ── Tend: a held place that is quiet and not yet in flower ──
  kind(() => {
    const card = priceOf(state, GOD_MOVE_CARD.tend, primary);
    if (!card) return;
    for (const entry of castable(state, read, GOD_MOVE_CARD.tend)) {
      const src = heldById.get(entry.ref.id)?.src;
      if (!src || src.desecrated || src.contestedBy || src.tier === 'flowering') continue;
      const hex = parseHexKey(entry.hexKey);
      if (!hex) continue;
      const left = Math.max(1, Math.ceil((SANCTITY_FLOWERING_THRESHOLD - (src.sanctity ?? 0)) / SANCTITY_BUILD_PER_ACTION - 1e-9));
      const price = priceOn(state, GOD_MOVE_CARD.tend, entry.ref.id, card.price);
      found.push({
        id: `tend:${entry.ref.id}`, kind: 'tend', cardId: GOD_MOVE_CARD.tend, ref: entry.ref, hex, name: entry.name,
        price, paySphere: card.paySphere,
        hover: fill(GOD_MOVE_HOVER.tend, { card: card.name, place: entry.name, price, tendings: left === 1 ? 'one tending' : `${left} tendings` }) + GOD_MOVE_HOVER.press,
        what: `${card.name} on ${entry.name}`,
        // The place nearest to flower first.
        score: GOD_MOVE_SCORE.tend - left * 0.1, reasons: [GOD_MOVE_REASON.tend],
      });
    }
  });

  found.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  return { moves: found.slice(0, GOD_MOVES_SHOWN), found: found.length };
}

/** World-keyed: mortals walk and pools fill every tick. Reads each card's targets through the shared cache. */
export const godMovesSelector: ViewSelector<{ stamp: string }, GodMovesVM> = {
  id: 'map.godMoves',
  invalidation: 'world',
  key: (args) => args.stamp,
  fallback: () => EMPTY,
  build(ctx, { stamp }) {
    return buildGodMoves(ctx.state, (actionId) => readView(ctx.runtime, ctx.state, armedTargetsSelector, { actionId, stamp }, ctx.tiles));
  },
};

/** The cache stamp a caller passes to `godMovesSelector`. */
export function godMovesStamp(state: GameState): string {
  return `${armedTargetsStamp(state)}|${state.tick}`;
}

/** Changes exactly when what the map draws for the moves changes. */
export function godMovesSignature(vm: GodMovesVM): string {
  return vm.moves.map(m => `${m.id}@${m.hex.col},${m.hex.row}:${m.price ?? ''}:${m.hover}`).join('|');
}

// ─── The ask: when a closed chapter holds the clock for a move ────────────────

/** Kept on `GameState.godMoveAsks`. */
export interface GodMoveAskLedger {
  /** Closed chapters of held mortals already looked at. */
  readonly chaptersSeen: number;
  /** The tick the last of them was looked at (a lesson opened since then keeps the next ask quiet). */
  readonly seenAtTick: number;
  /** Kinds of move the clock has been held for at least once. */
  readonly kindsAsked: readonly GodMoveKind[];
  /** Holds in each season of the age, spring first. */
  readonly asksBySeason: readonly number[];
}

export const EMPTY_GOD_MOVE_ASKS: GodMoveAskLedger = { chaptersSeen: 0, seenAtTick: 0, kindsAsked: [], asksBySeason: [0, 0, 0, 0] };

export type GodMoveAskWhy = 'first_of_kind' | 'rival' | 'road_outside_circle';
export type GodMoveQuietWhy = 'no_new_chapter' | 'ending_owed' | 'switch_off' | 'no_moves' | 'lesson_arrived' | 'season_cap' | 'nothing_new';

export interface GodMoveAskStep {
  ledger: GodMoveAskLedger;
  /** The move the clock is held for, or null. */
  ask: GodMoveVM | null;
  why: GodMoveAskWhy | GodMoveQuietWhy;
  /** The clock's line while held. */
  line: string | null;
}

/** Closed chapters of held mortals: what the ask counts, so daily life never triggers it. */
export function closedHeldChapters(state: Pick<GameState, 'chapterArchive'>): number {
  return (state.chapterArchive ?? []).filter(r => r.threaded && r.resolved !== false && !isRoutineChapter(r)).length;
}

/** An ending that will open by itself and has not been read yet (see `GOD_MOVE_ASK_WAITS_FOR_THE_ENDING`). */
export function endingStillOwed(state: Pick<GameState, 'encounterNotifications' | 'tick'>): boolean {
  if (!GOD_MOVE_ASK_WAITS_FOR_THE_ENDING) return false;
  return (state.encounterNotifications ?? []).some(n => n.kind === 'aftermath'
    && shouldAutoOpenEncounterNotification(n)
    && state.tick - n.createdTick <= GOD_MOVE_ASK_ENDING_WAIT_TICKS);
}

/**
 * One look, taken on the map with nothing else open. Returns the same ledger object when
 * no new chapter has closed, so the caller can skip the write.
 */
export function stepGodMoveAsk(state: GameState, moves: GodMovesVM): GodMoveAskStep {
  const ledger = state.godMoveAsks ?? EMPTY_GOD_MOVE_ASKS;
  const closed = closedHeldChapters(state);
  if (closed <= ledger.chaptersSeen) return { ledger, ask: null, why: 'no_new_chapter', line: null };
  // The chapter's own ending comes first. The ledger is returned unseen, so the next look asks.
  if (endingStillOwed(state)) return { ledger, ask: null, why: 'ending_owed', line: null };
  const seen: GodMoveAskLedger = { ...ledger, chaptersSeen: closed, seenAtTick: state.tick };
  const quiet = (why: GodMoveQuietWhy): GodMoveAskStep => ({ ledger: seen, ask: null, why, line: null });
  if (!GOD_MOVES_ENABLED || !GOD_MOVE_ASKS_ENABLED) return quiet('switch_off');
  if (!moves.moves[0]) return quiet('no_moves');

  // A lesson that arrived since the last look already put something new in front of the player.
  const opened = Object.values(readLessonLedger(state.graph, state.ascendantId).openedAt);
  if (opened.some(t => typeof t === 'number' && t > ledger.seenAtTick)) {
    return quiet('lesson_arrived');
  }

  const season = ageSeasonIndex(state.doomClock?.progress ?? 0);

  const whyOf = (m: GodMoveVM): GodMoveAskWhy | null => !ledger.kindsAsked.includes(m.kind) ? 'first_of_kind'
    : m.kind === 'defend' ? 'rival'
      : m.kind === 'walk' && m.towardStory ? 'road_outside_circle'
        : null;
  // The highest move with a reason to ask: a claim already asked about, ranked first, must not silence a road outside the circle.
  const best = moves.moves.find(m => whyOf(m) !== null);
  const why = best ? whyOf(best) : null;
  if (!best || !why) return quiet('nothing_new');
  // A rival at a held place is never silenced by the cap: a place lost unwarned is the worse failure.
  if (why !== 'rival' && (ledger.asksBySeason[season] ?? 0) >= GOD_MOVE_ASKS_PER_SEASON) return quiet('season_cap');

  const asksBySeason = [0, 1, 2, 3].map(i => (ledger.asksBySeason[i] ?? 0) + (i === season ? 1 : 0));
  return {
    ledger: { ...seen, kindsAsked: ledger.kindsAsked.includes(best.kind) ? ledger.kindsAsked : [...ledger.kindsAsked, best.kind], asksBySeason },
    ask: best,
    why,
    line: best.kind === 'walk' || best.price == null
      ? fill(GOD_MOVE_ASK_LINE_WALK, { place: best.name }) + (best.askWhy ?? '')
      : fill(GOD_MOVE_ASK_LINE, { what: best.what, price: best.price }),
  };
}
