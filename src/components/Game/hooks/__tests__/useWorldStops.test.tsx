// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { WorldGraph } from '../../../../engine/graph';
import type { GameState } from '../../../../types/gameState';
import type { NeedsYouNamedPause } from '../../../../engine/views/needsYou';
import { useWorldStops, type UseWorldStopsParams } from '../useWorldStops';
import { IDLE_STOP_TICKS, OFFER_STOPS_APART_TICKS, QUIET_SKIP_AFTER_TICKS } from '../../../../data/world-clock-content';

function setup() {
  const graph = new WorldGraph();
  graph.addNode({ id: 'god', type: 'actor', name: 'God', properties: { actorType: 'ascendant' } });
  graph.addNode({ id: 'mira', type: 'actor', name: 'Mira', properties: { actorType: 'individual' } });
  graph.addEdge({ id: 't', source: 'god', target: 'mira', type: 'thread', properties: {} });
  const log = { running: true, pause: null as NeedsYouNamedPause | null, quiet: false, stops: 0 };
  const busy = [{ actorId: 'mira', resolved: false }];
  const fns = {
    setRunning: (r: boolean) => { log.running = r; if (!r) log.stops++; },
    setNamedPause: (p: NeedsYouNamedPause | null) => { log.pause = p; },
    setQuiet: (q: boolean) => { log.quiet = q; },
    focusOn: () => {},
  };
  const props = (tick: number, over: Partial<UseWorldStopsParams> & { busy?: boolean; events?: object[] } = {}): UseWorldStopsParams => ({
    gameState: { graph, ascendantId: 'god', tick, unifiedActions: over.busy ? busy : [], encounterProgress: [], pendingEncounterSeeds: [], tickEvents: over.events ?? [] } as unknown as GameState,
    running: log.running, covered: false, offer: null, answering: false, somethingToRead: false, ...fns, ...over,
  });
  const hook = renderHook((p: UseWorldStopsParams) => useWorldStops(p), { initialProps: props(0, { busy: true }) });
  return { log, props, step: (tick: number, over?: Parameters<typeof props>[1]) => hook.rerender(props(tick, over)) };
}

describe('useWorldStops', () => {
  it('stops for an idle held mortal, names them, and does not stop twice after Go on', () => {
    const { log, step } = setup();
    for (let t = 1; t < IDLE_STOP_TICKS; t++) step(t);
    expect(log.running).toBe(true);
    step(IDLE_STOP_TICKS);
    expect(log.running).toBe(false);
    expect(log.pause).toMatchObject({ line: 'Mira has nothing to do', agent: { id: 'mira' } });
    step(IDLE_STOP_TICKS);
    log.running = true;
    for (let t = IDLE_STOP_TICKS; t < 40; t++) step(t);
    expect(log.stops).toBe(1);
  });

  it('stops once for an offer, and not while the map is covered', () => {
    const { log, step } = setup();
    const offer = { id: 'gift', line: 'A gift waits' };
    step(1, { busy: true, offer, covered: true });
    expect(log.stops).toBe(0);
    step(2, { busy: true, offer });
    expect(log.pause).toMatchObject({ line: 'A gift waits', covers: 'beat_offer' });
    step(2, { busy: true, offer });
    log.running = true;
    for (let t = 3; t < 20; t++) step(t, { busy: true, offer });
    expect(log.stops).toBe(1);
  });

  it('an offer keeps its distance from the stop before it (2026-12-28)', () => {
    const { log, step } = setup();
    // The clock stood still at tick 5 for something else, then went on.
    log.running = false;
    step(5, { busy: true });
    log.running = true;
    const offer = { id: 'gift', line: 'A gift waits' };
    for (let t = 6; t < 5 + OFFER_STOPS_APART_TICKS; t++) step(t, { busy: true, offer });
    expect(log.running).toBe(true);
    step(5 + OFFER_STOPS_APART_TICKS, { busy: true, offer });
    expect(log.running).toBe(false);
    expect(log.pause).toMatchObject({ covers: 'beat_offer' });
  });

  it('sets time going again once the offer is answered, and not when it is put back', () => {
    const { log, step } = setup();
    const offer = { id: 'gift', line: 'A gift waits' };
    step(1, { busy: true, offer });
    step(1, { busy: true, offer });
    step(1, { busy: true, offer: null, covered: true });
    step(1, { busy: true, offer });
    expect(log.running).toBe(false);
    step(1, { busy: true, offer: null, covered: true });
    step(1, { busy: true, offer: null });
    expect(log.running).toBe(true);
  });

  it('leaves an answer on its way alone, but stops for harm to a held place', () => {
    const { log, step } = setup();
    for (let t = 1; t < 12; t++) step(t, { answering: true, offer: { id: 'gift', line: 'A gift waits' } });
    expect(log.stops).toBe(0);
    const events = [{ id: 'e1', type: 'rival_action', message: 'Oru broke Ashford', stopsClock: true, refs: [] }];
    step(12, { answering: true, events });
    expect(log.pause?.line).toBe('Oru broke Ashford');
  });

  it("keeps the god's arrival line when an idle spell comes due on the same tick", () => {
    const { log, step } = setup();
    for (let t = 1; t < IDLE_STOP_TICKS; t++) step(t);
    step(IDLE_STOP_TICKS, { events: [{ id: 'a', type: 'avatar_arrival', message: 'arrived' }] });
    expect(log.pause).toBeNull();
  });

  it('runs fast after quiet ticks, and at the player\'s speed when there is something to read', () => {
    const { log, step } = setup();
    for (let t = 1; t <= QUIET_SKIP_AFTER_TICKS; t++) step(t, { busy: true });
    expect(log.quiet).toBe(true);
    step(QUIET_SKIP_AFTER_TICKS + 1, { busy: true, somethingToRead: true });
    expect(log.quiet).toBe(false);
  });
});
