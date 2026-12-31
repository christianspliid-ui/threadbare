/**
 * useWorldStops — time runs only while nothing needs the player (Christian, 2026-12-28).
 *
 * An open moment already holds the clock (`useInterruptAutoPause`), and a closed chapter may
 * ask for one map move (`useGodMoves`). This adds the three that were missing: a held mortal
 * with nothing to do, an offer that comes to wait, and a rival's harm to a held place. Each
 * stops the clock once and is named. An offer answered sets time going again; one put back
 * leaves it standing. Between stops it says when a stretch is quiet, so the clock may run faster.
 *
 * Fail-soft: a throw leaves the clock as it was.
 */
import { useEffect, useRef, useState } from 'react';
import type { GameState } from '../../../types/gameState';
import type { NeedsYouNamedPause } from '../../../engine/views/needsYou';
import { hexOfPlace, isQuietStretch, stepIdleWatch, type IdleWatch } from '../../../engine/views/worldClock';
import { HARM_STOPS_ENABLED, idleStopLine, OFFER_STOPS_APART_TICKS, OFFER_STOPS_ENABLED } from '../../../data/world-clock-content';
import { emitTrace } from '../../../engine/traceBuffer';

export interface UseWorldStopsParams {
  gameState: GameState;
  running: boolean;
  /** A moment, a card in hand or a window is over the map: nothing stops the clock from here. */
  covered: boolean;
  /** An offer the player could open now, and its line; null when none. */
  offer: { id: string; line: string } | null;
  /** "Let the world turn" is carrying an answer to its scene: a stop here would end it. */
  answering: boolean;
  /** A notice is on screen, or an answer is on its way: the clock keeps the player's own speed. */
  somethingToRead: boolean;
  setRunning: (running: boolean) => void;
  setNamedPause: (pause: NeedsYouNamedPause | null) => void;
  setQuiet: (quiet: boolean) => void;
  focusOn: (hex: { col: number; row: number }) => void;
}

export function useWorldStops({
  gameState, running, covered, offer, answering, somethingToRead, setRunning, setNamedPause, setQuiet, focusOn,
}: UseWorldStopsParams): void {
  const watch = useRef<IdleWatch>({});
  const lastStopTick = useRef<number | null>(null);
  const offerTold = useRef<string | null>(null);
  /** The offer the clock stands still for; `still` once the stop has landed. */
  const stoppedForOffer = useRef<{ id: string; still: boolean } | null>(null);
  const harmTold = useRef(new Set<string>());
  const [quietSince, setQuietSince] = useState<number | null>(null);
  const live = useRef({ gameState, running, covered, offer, answering });
  live.current = { gameState, running, covered, offer, answering };
  const tick = gameState.tick;

  // Any stop, whoever made it, is a stop: the next idle one keeps its distance.
  useEffect(() => {
    if (!running) lastStopTick.current = live.current.gameState.tick;
  }, [running]);

  const offerId = offer?.id ?? null;
  useEffect(() => {
    const now = live.current;
    try {
      const events = now.gameState.tickEvents ?? [];
      // The god's arrival stops the clock in this same pass, and its line stands.
      const free = now.running && !now.covered && !events.some(e => e.type === 'avatar_arrival');
      const mayStop = free && !now.answering;
      const step = stepIdleWatch(watch.current, now.gameState, { lastStopTick: lastStopTick.current, mayStop });
      const stopFor = (pause: NeedsYouNamedPause, cause: 'idle' | 'offer' | 'harm') => {
        setRunning(false);
        setNamedPause(pause);
        if (pause.hex) focusOn(pause.hex);
        emitTrace({ tick: now.gameState.tick, category: 'clock.stopped', cause, summary: `clock.stopped: ${pause.line} (${cause})` });
      };
      const harm = HARM_STOPS_ENABLED && free ? events.find(e => e.stopsClock && !harmTold.current.has(e.id)) : undefined;
      if (harm) {
        harmTold.current.add(harm.id);
        stopFor({ line: harm.message, hex: hexOfPlace(now.gameState, harm.refs?.find(r => r.kind === 'location')?.id), tick: now.gameState.tick, harm: true }, 'harm');
        return;
      }
      const offerApart = lastStopTick.current === null || now.gameState.tick - lastStopTick.current >= OFFER_STOPS_APART_TICKS;
      if (OFFER_STOPS_ENABLED && mayStop && offerApart && now.offer && offerTold.current !== now.offer.id) {
        // The idle watch keeps its spell untold: it may stop later, when the offer is behind the player.
        offerTold.current = now.offer.id;
        stoppedForOffer.current = { id: now.offer.id, still: false };
        stopFor({ line: now.offer.line, hex: null, tick: now.gameState.tick, covers: 'beat_offer' }, 'offer');
        return;
      }
      watch.current = step.watch;
      if (step.stop) {
        stopFor({ line: idleStopLine(step.stop.name), hex: step.stop.hex, tick: now.gameState.tick, agent: { id: step.stop.agentId, name: step.stop.name } }, 'idle');
      }
    } catch (err) {
      console.warn('[useWorldStops] step failed:', err);
    }
  }, [tick, running, covered, answering, offerId, setRunning, setNamedPause, focusOn]);

  // The offer the clock stood still for is answered: time goes on. Put back, it still waits.
  useEffect(() => {
    const stop = stoppedForOffer.current;
    if (!stop) return;
    if (running) {
      // Still running in the pass that asked for the stop; running after it is the player's Go on.
      if (stop.still) stoppedForOffer.current = null;
      return;
    }
    stop.still = true;
    if (covered || offerId === stop.id) return;
    stoppedForOffer.current = null;
    setRunning(true);
  }, [running, covered, offerId, setRunning]);

  // A quiet stretch starts when the clock runs with nothing to read, and starts over after either.
  const calm = running && !covered && !somethingToRead;
  useEffect(() => {
    setQuietSince(calm ? live.current.gameState.tick : null);
  }, [calm]);
  const quiet = isQuietStretch({ running: calm, somethingToRead, quietTicks: quietSince === null ? 0 : tick - quietSince });
  useEffect(() => { setQuiet(quiet); }, [quiet, setQuiet]);
}
