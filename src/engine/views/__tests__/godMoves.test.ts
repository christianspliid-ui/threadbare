/**
 * The god's moves on the map: what is listed, in what order, and when a closed chapter
 * holds the clock for one.
 */
import { describe, it, expect } from 'vitest';
import { WorldGraph } from '../../graph';
import type { GameState } from '../../../types/gameState';
import { TICKS_PER_DAY } from '../../../data/attention-constants';
import { BASE_SOURCE_INCOME, sourceUpkeepAtRank } from '../../../data/essence-sources';
import {
  GOD_MOVES_SHOWN, GOD_MOVE_ASKS_PER_SEASON, GOD_MOVE_CARD, GOD_MOVE_PAYING_PLACES, GOD_MOVE_REASON, GOD_MOVE_SCORE, GOD_MOVE_WALK_TO_CLAIM_HEXES,
} from '../../../data/god-moves-content';
import { WIN_DOMINION_TARGET } from '../../winPaths';
import { evaluateCardOnTarget, type ArmedTargetsVM } from '../armedTargets';
import { REACH_DEFEND_AFAR_RUNG } from '../../../data/anchors-content';
import {
  EMPTY_GOD_MOVE_ASKS, buildGodMoves, claimNetPerTick, closedHeldChapters, godMovesSignature, stepGodMoveAsk,
  type GodMoveAskLedger, type GodMoveVM, type GodMovesVM,
} from '../godMoves';

const GOD = 'god';

interface Town { id: string; name: string; hex: [number, number]; held?: Record<string, unknown> | true }

function makeState(opts: {
  presence?: [number, number];
  towns?: Town[];
  cards?: string[];
  pool?: number;
  chapters?: number;
  lessons?: Record<string, number>;
  asks?: GodMoveAskLedger;
  tick?: number;
} = {}): GameState {
  const g = new WorldGraph();
  const presence = opts.presence ?? [5, 5];
  g.addNode({
    id: GOD, type: 'actor', name: 'The God',
    properties: {
      actorType: 'ascendant', sphereAlignment: { primary: 'mind', secondary: 'spirit' }, homeSeatLocationId: 'seat',
      ...(opts.lessons ? { lessons: { openedAt: opts.lessons, doneAt: {} } } : {}),
    },
  });
  g.addNode({ id: 'seat', type: 'location', name: 'Hawkgate', properties: { hexCol: 40, hexRow: 40, locationSubtype: 'town' } });
  g.addEdge({ id: 'c_seat', source: GOD, target: 'seat', type: 'controls', properties: { homeSeat: true } });
  g.addNode({ id: 'here', type: 'location', name: 'Open country', properties: { hexCol: presence[0], hexRow: presence[1], locationSubtype: 'wilderness_waypoint' } });
  g.addNode({ id: 'avatar', type: 'actor', name: 'Presence', properties: { actorType: 'individual' } });
  g.addEdge({ id: 'e_av', source: 'avatar', target: GOD, type: 'avatar_of', properties: {} });
  g.addEdge({ id: 'e_at', source: 'avatar', target: 'here', type: 'located_at', properties: {} });
  for (const t of opts.towns ?? []) {
    const src = t.held === true ? { kind: 'shrine', sphereAffinity: 'mind', sanctity: 0, tier: 'dormant', discoveredBy: GOD } : t.held;
    g.addNode({ id: t.id, type: 'location', name: t.name, properties: { hexCol: t.hex[0], hexRow: t.hex[1], locationSubtype: 'town', ...(src ? { essenceSource: src } : {}) } });
    if (src) g.addEdge({ id: `c_${t.id}`, source: GOD, target: t.id, type: 'controls', properties: {} });
  }
  const pool = opts.pool ?? 20;
  return {
    tick: opts.tick ?? 100, graph: g, ascendantId: GOD,
    unlockedActionIds: opts.cards ?? [GOD_MOVE_CARD.claim, GOD_MOVE_CARD.tend, GOD_MOVE_CARD.defend],
    unifiedActions: [],
    essencePool: { force: pool, life: pool, energy: pool, matter: pool, mind: pool, spirit: pool, time: pool, entropy: pool },
    chapterArchive: Array.from({ length: opts.chapters ?? 0 }, (_, i) => ({ threaded: true, resolved: true, templateId: `story_${i}`, actorId: 'first' })),
    doomClock: { progress: 0.05 },
    godMoveAsks: opts.asks,
    visibilityMap: new Map(),
  } as unknown as GameState;
}

/** A reader that says the card can be cast on these places (what `armedTargets` would light). */
function lights(byCard: Record<string, Town[]>) {
  return (cardId: string): ArmedTargetsVM => ({
    actionId: cardId, cardName: cardId, targetWords: '', emptyLine: null, map: { lit: [], litLocked: [], hover: {} },
    lit: Object.fromEntries((byCard[cardId] ?? []).map(t => [`location:${t.id}`, {
      state: 'castable' as const, reason: null, ref: { kind: 'location', id: t.id }, name: t.name,
      hexKey: `${t.hex[0]},${t.hex[1]}`, hexKeys: [`${t.hex[0]},${t.hex[1]}`], slotId: `target_action_${cardId}`,
    }])),
  } as ArmedTargetsVM);
}

const MILL: Town = { id: 'mill', name: 'Millford', hex: [5, 6] };
const FAR: Town = { id: 'far', name: 'Farrow', hex: [5, 9] };

describe('buildGodMoves', () => {
  it('marks a place the claim card can take, with what it would pay and the count it would make', () => {
    const state = makeState({ towns: [MILL] });
    const vm = buildGodMoves(state, lights({ [GOD_MOVE_CARD.claim]: [MILL] }));
    expect(vm.moves.map(m => m.id)).toEqual(['claim:mill']);
    const move = vm.moves[0];
    expect(move.price).toBe(5);
    expect(move.hex).toEqual({ col: 5, row: 6 });
    const perDay = (BASE_SOURCE_INCOME.shrine - sourceUpkeepAtRank(0)) * TICKS_PER_DAY;
    expect(claimNetPerTick(state.graph, GOD, 'mill', 'mind') * TICKS_PER_DAY).toBeCloseTo(perDay, 10);
    expect(move.hover).toContain(`about ${Math.round(perDay)} Mind essence a day`);
    expect(move.hover).toContain(`of ${WIN_DOMINION_TARGET}`);
    expect(move.reasons).toEqual([GOD_MOVE_REASON.claim]);
  });

  it('names a held mortal who stands at a claimable place, without changing the order', () => {
    const state = makeState({ towns: [MILL, FAR] });
    state.graph.addNode({ id: 'first', type: 'actor', name: 'Ondra', properties: { actorType: 'individual' } });
    state.graph.addEdge({ id: 'at_first', source: 'first', target: 'far', type: 'located_at', properties: {} });
    state.graph.addEdge({ id: 'th_first', source: GOD, target: 'first', type: 'thread', properties: { courtPosition: 'the_first', tier: 1, attentionMode: 'pause' } });
    const vm = buildGodMoves(state, lights({ [GOD_MOVE_CARD.claim]: [MILL, FAR] }));
    const claims = vm.moves.filter(m => m.kind === 'claim');
    expect(claims[0].id).toBe('claim:mill');
    const far = claims.find(m => m.id === 'claim:far');
    expect(far?.hover).toContain('While Ondra is here');
    expect(far?.reasons).not.toContain(GOD_MOVE_REASON.claimForStory);
    expect(far?.score).toBeLessThan(GOD_MOVE_SCORE.walk);
    expect(claims[0].hover).not.toContain('Ondra');
  });

  it('never marks the seat, a place already held, or a place the card is already being played on', () => {
    const held: Town = { id: 'held', name: 'Oldbridge', hex: [5, 4], held: { kind: 'shrine', sphereAffinity: 'mind', sanctity: 0.6, tier: 'flowering', discoveredBy: GOD } };
    const state = makeState({ towns: [MILL, held] });
    const seat: Town = { id: 'seat', name: 'Hawkgate', hex: [40, 40] };
    const read = lights({ [GOD_MOVE_CARD.claim]: [held, seat, MILL] });
    expect(buildGodMoves(state, read).moves.map(m => m.id)).toEqual(['claim:mill']);
    (state as { unifiedActions: unknown[] }).unifiedActions = [{ actorId: GOD, templateId: GOD_MOVE_CARD.claim, targetId: 'mill' }];
    expect(buildGodMoves(state, read).moves).toEqual([]);
  });

  it('offers nothing a card not in the hand could do, and nothing the pool cannot pay', () => {
    const read = lights({ [GOD_MOVE_CARD.claim]: [MILL] });
    expect(buildGodMoves(makeState({ towns: [MILL], cards: ['some.other.card'] }), read).moves).toEqual([]);
    expect(buildGodMoves(makeState({ towns: [MILL], pool: 1 }), read).moves).toEqual([]);
  });

  it('marks a known place just outside the circle as a walk when the claim card reaches nothing', () => {
    const vm = buildGodMoves(makeState({ towns: [FAR] }), lights({}));
    expect(vm.moves.map(m => [m.id, m.kind, m.cardId])).toEqual([['walk:claim:far', 'walk', null]]);
    expect(vm.moves[0].hover).toContain('Walk to Farrow, 4 hexes away');
    const tooFar: Town = { id: 'x', name: 'Xan', hex: [5, 5 + GOD_MOVE_WALK_TO_CLAIM_HEXES + 1] };
    expect(buildGodMoves(makeState({ towns: [tooFar] }), lights({})).moves).toEqual([]);
  });

  it('puts a rival at a held place first, then ground that pays, then tending', () => {
    const contested: Town = { id: 'c', name: 'Greyford', hex: [5, 4], held: { kind: 'shrine', sphereAffinity: 'mind', sanctity: 0.2, tier: 'contested', contestedBy: 'rival_1', discoveredBy: GOD } };
    const quiet: Town = { id: 'q', name: 'Stonebridge', hex: [6, 5], held: true };
    const state = makeState({ towns: [contested, quiet, MILL] });
    const vm = buildGodMoves(state, lights({
      [GOD_MOVE_CARD.defend]: [contested, quiet],
      [GOD_MOVE_CARD.tend]: [contested, quiet],
      [GOD_MOVE_CARD.claim]: [MILL],
    }));
    // Two places are held already, so a third is held for reach and ranks under tending.
    expect(vm.moves.map(m => m.id)).toEqual(['defend:c', 'tend:q', 'claim:mill']);
    expect(vm.moves[2].reasons).toEqual([GOD_MOVE_REASON.claimReach]);
    expect(GOD_MOVE_PAYING_PLACES).toBe(2);
    expect(vm.moves.length).toBeLessThanOrEqual(GOD_MOVES_SHOWN);
  });

  it('has a signature that moves when a mark would', () => {
    const read = lights({ [GOD_MOVE_CARD.claim]: [MILL] });
    const a = godMovesSignature(buildGodMoves(makeState({ towns: [MILL] }), read));
    expect(a).toBe(godMovesSignature(buildGodMoves(makeState({ towns: [MILL], tick: 101 }), read)));
    expect(a).not.toBe(godMovesSignature(buildGodMoves(makeState({ towns: [MILL] }), lights({}))));
  });
});

describe('stepGodMoveAsk', () => {
  const move = (kind: GodMoveVM['kind'], extra: Partial<GodMoveVM> = {}): GodMoveVM => ({
    id: `${kind}:x`, kind, cardId: null, ref: null, hex: { col: 1, row: 1 }, name: 'Millford', price: 5, paySphere: null,
    hover: '', what: '', score: 1, reasons: [], ...extra,
  });
  const vm = (...moves: GodMoveVM[]): GodMovesVM => ({ moves, found: moves.length });
  const seen = (over: Partial<GodMoveAskLedger> = {}): GodMoveAskLedger => ({ ...EMPTY_GOD_MOVE_ASKS, chaptersSeen: 1, seenAtTick: 60, ...over });

  it('counts closed chapters of held mortals only', () => {
    const state = makeState({ chapters: 2 });
    (state.chapterArchive as unknown[]).push({ threaded: false, resolved: true, templateId: 'x' }, { threaded: true, resolved: true, routine: true, templateId: 'y' });
    expect(closedHeldChapters(state)).toBe(2);
  });

  it('does nothing until a new chapter has closed', () => {
    const state = makeState({ chapters: 1, asks: seen() });
    const step = stepGodMoveAsk(state, vm(move('claim')));
    expect(step.why).toBe('no_new_chapter');
    expect(step.ledger).toBe(state.godMoveAsks);
  });

  it('waits for the closed chapter\'s ending to be read, then asks', () => {
    const state = makeState({ chapters: 2, asks: seen(), tick: 100 });
    const ending = { kind: 'aftermath', resolved: false, autoResolveTick: null, createdTick: 98 };
    (state as { encounterNotifications?: unknown }).encounterNotifications = [ending];
    const waiting = stepGodMoveAsk(state, vm(move('claim')));
    expect(waiting.why).toBe('ending_owed');
    expect(waiting.ask).toBeNull();
    // The ledger is untouched, so the chapter is still new at the next look.
    expect(waiting.ledger).toBe(state.godMoveAsks);
    ending.resolved = true;
    expect(stepGodMoveAsk(state, vm(move('claim'))).why).toBe('first_of_kind');
  });

  it('an ending left unread for long, or one that waits on its badge, does not silence the map', () => {
    const state = makeState({ chapters: 2, asks: seen(), tick: 100 });
    (state as { encounterNotifications?: unknown }).encounterNotifications = [
      { kind: 'aftermath', resolved: false, autoResolveTick: null, createdTick: 80 },
      { kind: 'aftermath', resolved: false, autoResolveTick: null, createdTick: 99, badgeOnly: true },
      { kind: 'encounter', resolved: false, autoResolveTick: null, createdTick: 99 },
    ];
    expect(stepGodMoveAsk(state, vm(move('claim'))).why).toBe('first_of_kind');
  });

  it('holds the clock for the first move of a kind, and names the place', () => {
    const step = stepGodMoveAsk(makeState({ chapters: 2, asks: seen() }), vm(move('claim', { what: 'First Devotion on Millford' })));
    expect(step.ask?.kind).toBe('claim');
    expect(step.why).toBe('first_of_kind');
    expect(step.line).toBe('A move is open: First Devotion on Millford, 5 essence.');
    expect(step.ledger).toMatchObject({ chaptersSeen: 2, kindsAsked: ['claim'], asksBySeason: [1, 0, 0, 0] });
  });

  it('stays quiet for a kind already asked, unless a rival is at a place or a story lies outside the circle', () => {
    const asked = seen({ kindsAsked: ['claim', 'walk', 'defend', 'tend'] });
    expect(stepGodMoveAsk(makeState({ chapters: 2, asks: asked }), vm(move('claim'))).why).toBe('nothing_new');
    expect(stepGodMoveAsk(makeState({ chapters: 2, asks: asked }), vm(move('walk'))).why).toBe('nothing_new');
    expect(stepGodMoveAsk(makeState({ chapters: 2, asks: asked }), vm(move('walk', { towardStory: true }))).why).toBe('road_outside_circle');
    expect(stepGodMoveAsk(makeState({ chapters: 2, asks: asked }), vm(move('defend'))).why).toBe('rival');
  });

  it('never holds in a chapter a lesson arrived in, with no move open, or past the season\'s cap', () => {
    expect(stepGodMoveAsk(makeState({ chapters: 2, asks: seen(), lessons: { claim: 70 } }), vm(move('claim'))).why).toBe('lesson_arrived');
    expect(stepGodMoveAsk(makeState({ chapters: 2, asks: seen(), lessons: { claim: 50 } }), vm(move('claim'))).why).toBe('first_of_kind');
    expect(stepGodMoveAsk(makeState({ chapters: 2, asks: seen() }), vm()).why).toBe('no_moves');
    const capped = seen({ asksBySeason: [GOD_MOVE_ASKS_PER_SEASON, 0, 0, 0] });
    const step = stepGodMoveAsk(makeState({ chapters: 2, asks: capped }), vm(move('defend')));
    expect(step.why).toBe('season_cap');
    // The chapter is still counted as looked at, so it is not asked about again.
    expect(step.ledger.chaptersSeen).toBe(2);
  });

  it('lets a rival at a held place through the season cap', () => {
    const capped = seen({ asksBySeason: [GOD_MOVE_ASKS_PER_SEASON, 0, 0, 0], kindsAsked: ['defend'] });
    const step = stepGodMoveAsk(makeState({ chapters: 2, asks: capped }), vm(move('defend')));
    expect(step.why).toBe('rival');
    expect(step.ask?.kind).toBe('defend');
  });

  it('keeps the first chapter quiet: the lessons arrive with it', () => {
    const state = makeState({ chapters: 1, lessons: { one_mortal: 1, move: 47 } });
    expect(stepGodMoveAsk(state, vm(move('walk'))).why).toBe('lesson_arrived');
  });
});

describe('the map and the real range gate agree on earned reach (2027-01-02)', () => {
  const CONTESTED: Town = { id: 'fort', name: 'Coldharbor', hex: [5, 20], held: { kind: 'shrine', sphereAffinity: 'mind', sanctity: 0, tier: 'dormant', discoveredBy: GOD, contestedBy: 'rival' } };
  const state = (rung: number, towns: Town[]) => ({
    ...makeState({ towns }),
    ascendantIdentity: { sphereAlignment: { primary: 'mind', secondary: 'spirit' } },
    godProgression: { rung, rungOpenedTick: {}, rungGiftQueue: [], nextRungGiftTick: 0 },
  }) as unknown as GameState;

  it('a far place under attack is marked for defence once the rung brings it', () => {
    const defend = (rung: number) => evaluateCardOnTarget(state(rung, [CONTESTED]), GOD_MOVE_CARD.defend, { kind: 'location', id: 'fort' }).state;
    expect(defend(0)).toBe('locked');
    expect(defend(REACH_DEFEND_AFAR_RUNG)).toBe('castable');
  });

  it('a touch card lands on a mortal standing at a far held place: the gate reads the anchors in the real hand', () => {
    const s = state(0, [{ id: 'far', name: 'Farrow', hex: [5, 20], held: true }, { id: 'other', name: 'Otham', hex: [5, 14] }]);
    for (const [id, at] of [['guest', 'far'], ['stranger', 'other']]) {
      s.graph.addNode({ id, type: 'actor', name: id, properties: { actorType: 'individual' } });
      s.graph.addEdge({ id: `at_${id}`, source: id, target: at, type: 'located_at', properties: {} });
      s.graph.addNode({ id: `ring_${id}`, type: 'artifact', name: `Ring of ${id}`, properties: { attachmentCategory: 'possession' } });
      s.graph.addEdge({ id: `has_${id}`, source: id, target: `ring_${id}`, type: 'possesses', properties: {} });
    }
    const withCard = { ...s, unlockedActionIds: ['action.imbue'] } as GameState;
    const verdict = (id: string) => evaluateCardOnTarget(withCard, 'action.imbue', { kind: 'artifact', id }).state;
    expect(verdict('ring_guest')).toBe('castable');
    expect(verdict('ring_stranger')).toBe('locked');
  });
});
