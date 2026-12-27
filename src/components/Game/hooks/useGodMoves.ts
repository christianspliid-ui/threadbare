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
}

export function useGodMoves({
  gameState, setGameState, runtime, tiles, cols, rows, covered, running, setRunning, interruptHoldRef, setNamedPause, armOn, focusOn,
}: UseGodMovesParams): GodMovesHandle {
  const shown = useRef<{ signature: string; moves: readonly GodMoveVM[] }>({ signature: '', moves: NO_MOVES });
  const [askedId, setAskedId] = useState<string | null>(null);
  /** Whether the clock was running when the game held it for a move: taking the move lets it run on. */
  const ranBeforeAsk = useRef(false);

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
      if (step.why === 'no_new_chapter') return;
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
        setAskedId(step.ask.id);
        focusOn?.(step.ask.hex);
      }
    } catch (err) {
      console.warn('[useGodMoves] ask failed:', err);
    }
  }, [tick, chapters, covered, setGameState, setRunning, setNamedPause, interruptHoldRef, focusOn]);

  // The ask ends when the clock runs again or the move is gone.
  const askedStillOpen = askedId !== null && shown.current.moves.some(m => m.id === askedId);
  useEffect(() => {
    if (askedId === null) return;
    if (running) {
      setAskedId(null);
    } else if (!covered && !askedStillOpen) {
      // The move was taken: the world goes on as the player had it.
      setAskedId(null);
      if (ranBeforeAsk.current) setRunning(true);
    }
  }, [askedId, running, covered, askedStillOpen, setRunning]);

  const press = useCallback((move: GodMoveVM) => {
    try {
      if (move.cardId && move.ref) {
        focusOn?.(move.hex);
        armOn(move.cardId, move.ref);
        return;
      }
      const state = live.current.gameState;
      if (moveAvatarToHex(state.graph, state.ascendantId, move.hex, state.tick, tiles as HexTile[], cols, rows)) {
        // A move command is a player act, and time runs while the presence walks (as the Move button does).
        setGameState(prev => ({ ...prev, ...recordPlayerAct(prev) }));
        setRunning(true);
      }
    } catch (err) {
      console.warn('[useGodMoves] press failed:', err);
    }
  }, [armOn, focusOn, tiles, cols, rows, setGameState, setRunning]);

  return { moves: covered ? NO_MOVES : shown.current.moves, askedId, press };
}
