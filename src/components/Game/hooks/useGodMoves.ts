/**
 * useGodMoves — the god's open moves on the map, and the one hold a closed chapter may ask for.
 *
 * Reads `map.godMoves` while the map is in front of the player (nothing open over it),
 * hands the map a list that changes only when what it draws changes, and looks once at
 * each closed chapter of a held mortal (`stepGodMoveAsk`): when the best move is new or
 * matters, the clock is paused and named, like the presence's arrival. The ledger of what
 * was asked lives on the game state (`godMoveAsks`).
 *
 * A press on a mark aims the card at that place (arm, then cast: the banner's button
 * casts), or sends the presence for a walk.
 *
 * Fail-soft: any throw leaves the marks as they were and never touches the clock.
 */
import { useCallback, useEffect, useRef, useState, type Dispatch, type RefObject, type SetStateAction } from 'react';
import type { GameState } from '../../../types/gameState';
import type { HexTile } from '../../../types';
import type { WorldRef } from '../../../types/worldRef';
import type { SimulationRuntime } from '../../../engine/simulationRuntime';
import type { NeedsYouNamedPause } from '../../../engine/views/needsYou';
import { readView } from '../../../engine/views/readView';
import {
  godMovesSelector,
  godMovesSignature,
  godMovesStamp,
  stepGodMoveAsk,
  type GodMoveVM,
  type GodMovesVM,
} from '../../../engine/views/godMoves';
import { moveAvatarToHex } from '../../../engine/avatarMove';
import { presenceHex, standWith } from '../../../engine/godsCircle';
import { hexOfActor } from '../../../engine/warAims/context';
import { touchWorld } from '../../../engine/simulationRuntime';
import { recordPlayerAct } from '../../../engine/playerActs';
import { emitTrace } from '../../../engine/traceBuffer';
import type { InterruptAutoPauseHandle } from './useInterruptAutoPause';

const NO_MOVES: readonly GodMoveVM[] = [];

export interface UseGodMovesParams {
  gameState: GameState;
  setGameState: Dispatch<SetStateAction<GameState>>;
  runtime: SimulationRuntime | null;
  tiles: readonly HexTile[];
  cols: number;
  rows: number;
  /** Something is open over the map (a scene, a gift, the Stage, an armed card, the opening): no marks, no ask. */
  covered: boolean;
  running: boolean;
  setRunning: (running: boolean) => void;
  interruptHoldRef: RefObject<InterruptAutoPauseHandle | null>;
  setNamedPause: (pause: NeedsYouNamedPause | null) => void;
  armOn: (cardId: string, ref: WorldRef) => void;
  focusOn?: (hex: { col: number; row: number }) => void;
}

export interface GodMovesHandle {
  moves: readonly GodMoveVM[];
  /** The move the clock is held for, or null. */
  askedId: string | null;
  press: (move: GodMoveVM) => void;
  walkTo: (hex: { col: number; row: number }) => void;
  /** Walk to a held mortal and stand with them from then on. */
  standBeside: (actorId: string) => void;
}

/** The "A move is open" stop ends when the player acts, not only when the move leaves the list. */
export const ASK_ENDS_ON_THE_ACT = true;

export function useGodMoves({
  gameState, setGameState, runtime, tiles, cols, rows, covered, running, setRunning, interruptHoldRef, setNamedPause, armOn, focusOn,
}: UseGodMovesParams): GodMovesHandle {
  const shown = useRef<{ signature: string; moves: readonly GodMoveVM[] }>({ signature: '', moves: NO_MOVES });
  const [askedId, setAskedId] = useState<string | null>(null);
  /** Whether the clock was running when the game held it for a move: taking the move lets it run on. */
  const ranBeforeAsk = useRef(false);
  /** The player's act count when the game asked: a cast since then means the asked move was made. */
  const actsAtAsk = useRef(0);

  let vm: GodMovesVM | null = null;
  if (!covered) {
    try {
      vm = readView(runtime, gameState, godMovesSelector, { stamp: godMovesStamp(gameState) }, tiles);
    } catch (err) {
      console.warn('[useGodMoves] read failed:', err);
    }
    if (vm) {
      const signature = godMovesSignature(vm);
      if (signature !== shown.current.signature) shown.current = { signature, moves: vm.moves };
    }
  }

  // One look at each closed chapter, taken with the map in front of the player.
  const live = useRef({ gameState, vm, running });
  live.current = { gameState, vm, running };
  const tick = gameState.tick;
  const chapters = gameState.chapterArchive?.length ?? 0;
  useEffect(() => {
    const { gameState: state, vm: now } = live.current;
    if (covered || !now) return;
    try {
      const step = stepGodMoveAsk(state, now);
      if (step.why === 'no_new_chapter' || step.why === 'ending_owed') return;
      emitTrace({
        tick: state.tick,
        category: 'map.god_move_ask',
        asked: !!step.ask,
        why: step.why,
        moveId: now.moves[0]?.id ?? null,
        movesOpen: now.found,
        summary: `map.god_move_ask: ${step.ask ? `held for ${step.ask.id}` : 'quiet'} (${step.why}), ${now.found} open`,
      });
      setGameState(prev => ({ ...prev, godMoveAsks: step.ledger }));
      if (step.ask && step.line) {
        ranBeforeAsk.current = interruptHoldRef.current?.getWasRunningBeforeInterrupt() ?? live.current.running;
        if (!interruptHoldRef.current?.pauseIfHeld()) setRunning(false);
        setNamedPause({ line: step.line, hex: step.ask.hex, tick: state.tick });
        actsAtAsk.current = state.playerActCount ?? 0;
        setAskedId(step.ask.id);
        focusOn?.(step.ask.hex);
      }
    } catch (err) {
      console.warn('[useGodMoves] ask failed:', err);
    }
  }, [tick, chapters, covered, setGameState, setRunning, setNamedPause, interruptHoldRef, focusOn]);

  // The ask ends when the clock runs again or the move is gone.
  const askedStillOpen = askedId !== null && shown.current.moves.some(m => m.id === askedId);
  // A cast takes days to land, so its move stays listed while the clock is held; the act itself
  // answers the ask (agent round 16: the banner stayed up after the cast it asked for).
  const actedSinceAsk = ASK_ENDS_ON_THE_ACT && askedId !== null && (gameState.playerActCount ?? 0) > actsAtAsk.current;
  useEffect(() => {
    if (askedId === null) return;
    if (running) {
      setAskedId(null);
    } else if (!covered && (!askedStillOpen || actedSinceAsk)) {
      // The move was taken: the world goes on as the player had it.
      setAskedId(null);
      if (actedSinceAsk) setNamedPause(null);
      if (ranBeforeAsk.current || actedSinceAsk) setRunning(true);
    }
  }, [askedId, running, covered, askedStillOpen, actedSinceAsk, setRunning, setNamedPause]);

  /** The god's presence sets out for a hex. Shared by a walk move and a stop that names a place out of reach. */
  const walkTo = useCallback((hex: { col: number; row: number }) => {
    try {
      const state = live.current.gameState;
      if (moveAvatarToHex(state.graph, state.ascendantId, hex, state.tick, tiles as HexTile[], cols, rows)) {
        // A move command is a player act, and time runs while the presence walks (as the Move button does).
        setGameState(prev => ({ ...prev, ...recordPlayerAct(prev) }));
        setRunning(true);
      }
    } catch (err) {
      console.warn('[useGodMoves] walk failed:', err);
    }
  }, [tiles, cols, rows, setGameState, setRunning]);

  const standBeside = useCallback((actorId: string) => {
    try {
      const state = live.current.gameState;
      const hex = hexOfActor(state.graph, actorId);
      const walking = hex ? moveAvatarToHex(state.graph, state.ascendantId, hex, state.tick, tiles as HexTile[], cols, rows) : false;
      // The walk drops whom the god stood with; the new choice is set after it, and only when the
      // presence is on its way or already there (no road means no free arrival).
      const here = presenceHex(state.graph, state.ascendantId);
      const there = !!hex && !!here && hex.col === here.col && hex.row === here.row;
      if (!walking && !there) return;
      standWith(state.graph, state.ascendantId, actorId, state.tick);
      if (runtime) touchWorld(runtime);
      setGameState(prev => ({ ...prev, ...recordPlayerAct(prev) }));
      if (walking) setRunning(true);
    } catch (err) {
      console.warn('[useGodMoves] stand beside failed:', err);
    }
  }, [tiles, cols, rows, runtime, setGameState, setRunning]);

  const press = useCallback((move: GodMoveVM) => {
    try {
      if (move.cardId && move.ref) {
        focusOn?.(move.hex);
        armOn(move.cardId, move.ref);
        return;
      }
      // A walk to a held mortal is a choice to stand with them: the presence goes to them and stays beside them.
      // (a walk to a place, `walk:claim:<place>`, is only a walk: agent round 21, "Walk there" did nothing).
      if (move.kind === 'walk' && move.id.startsWith('walk:') && !move.id.startsWith('walk:claim:')) { standBeside(move.id.slice('walk:'.length)); return; }
      walkTo(move.hex);
    } catch (err) {
      console.warn('[useGodMoves] press failed:', err);
    }
  }, [armOn, focusOn, walkTo, standBeside]);

  return { moves: covered ? NO_MOVES : shown.current.moves, askedId, press, walkTo, standBeside };
}
