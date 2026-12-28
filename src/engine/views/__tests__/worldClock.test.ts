import { describe, it, expect } from 'vitest';
import { WorldGraph } from '../../graph';
import { dayDial, isMortalIdle, isQuietStretch, stepIdleWatch, tickMs, type IdleWatch } from '../worldClock';
import {
  CLOCK_MIN_TICK_MS, IDLE_STOPS_APART_TICKS, IDLE_STOP_TICKS, QUIET_SKIP_AFTER_TICKS, QUIET_SKIP_FACTOR,
} from '../../../data/world-clock-content';
import { STORY_ENDED_PROPERTY } from '../../lossWear';

type State = Parameters<typeof stepIdleWatch>[1];

function world(names: string[] = ['Mira']): State {
  const graph = new WorldGraph();
  graph.addNode({ id: 'god', type: 'actor', name: 'God', properties: { actorType: 'ascendant' } });
  for (const name of names) {
    graph.addNode({ id: name, type: 'actor', name, properties: { actorType: 'individual' } });
    graph.addEdge({ id: `t-${name}`, source: 'god', target: name, type: 'thread', properties: {} });
  }
  return { graph, ascendantId: 'god', tick: 0, unifiedActions: [], encounterProgress: [], encounterNotifications: [], pendingEncounterSeeds: [] } as unknown as State;
}

/** Runs the watch for `ticks` ticks and returns [tick, name] for each stop. */
function run(state: State, ticks: number, opts: { mayStop?: (t: number) => boolean } = {}) {
  let watch: IdleWatch = {};
  let last: number | null = null;
  const stops: [number, string][] = [];
  for (let t = 0; t < ticks; t++) {
    const r = stepIdleWatch(watch, { ...state, tick: t }, { lastStopTick: last, mayStop: opts.mayStop?.(t) ?? true });
    watch = r.watch;
    if (r.stop) { stops.push([t, r.stop.name]); last = t; }
  }
  return stops;
}

describe('stepIdleWatch', () => {
  it('stops once for an idle spell, on its fourth tick', () => {
    expect(run(world(), 40)).toEqual([[IDLE_STOP_TICKS - 1, 'Mira']]);
  });

  it('keeps stops apart when two mortals are idle together', () => {
    expect(run(world(['Mira', 'Oda']), 40)).toEqual([
      [IDLE_STOP_TICKS - 1, 'Mira'], [IDLE_STOP_TICKS - 1 + IDLE_STOPS_APART_TICKS, 'Oda'],
    ]);
  });

  it('waits while something covers the map, and stops after', () => {
    expect(run(world(), 40, { mayStop: t => t >= 20 })).toEqual([[20, 'Mira']]);
  });

  it('starts a new spell after the mortal was busy', () => {
    const idle = world();
    let watch: IdleWatch = { Mira: { since: 0, told: true } };
    const busy = { ...idle, tick: 10, unifiedActions: [{ actorId: 'Mira', resolved: false }] } as unknown as State;
    watch = stepIdleWatch(watch, busy, { lastStopTick: null, mayStop: true }).watch;
    expect(watch).toEqual({});
  });

  it('never stops for a mortal whose story has ended', () => {
    const s = world();
    s.graph.getNode('Mira')!.properties[STORY_ENDED_PROPERTY] = 'grief';
    expect(run(s, 40)).toEqual([]);
  });
});

describe('isMortalIdle', () => {
  const mira = (s: State) => s.graph.getNode('Mira')!;
  it('is idle with nothing on hand, and busy with an action, an encounter or a road', () => {
    const s = world();
    expect(isMortalIdle(s, mira(s))).toBe(true);
    const over = (o: object) => ({ ...s, ...o }) as unknown as State;
    expect(isMortalIdle(over({ unifiedActions: [{ actorId: 'Mira', resolved: false }] }), mira(s))).toBe(false);
    expect(isMortalIdle(over({ encounterProgress: [{ actorId: 'Mira', status: 'active' }] }), mira(s))).toBe(false);
    // The notification log keeps old rows open: they are no reason to call a mortal busy.
    expect(isMortalIdle(over({ encounterNotifications: [{ agentId: 'Mira', resolved: false }] }), mira(s))).toBe(true);
    mira(s).properties.movementState = { movementQueue: ['somewhere'] };
    expect(isMortalIdle(s, mira(s))).toBe(false);
  });
});

describe('the quiet stretch', () => {
  it('needs quiet ticks behind it and nothing to read', () => {
    expect(isQuietStretch({ running: true, quietTicks: QUIET_SKIP_AFTER_TICKS, somethingToRead: false })).toBe(true);
    expect(isQuietStretch({ running: true, quietTicks: QUIET_SKIP_AFTER_TICKS - 1, somethingToRead: false })).toBe(false);
    expect(isQuietStretch({ running: true, quietTicks: 99, somethingToRead: true })).toBe(false);
    expect(isQuietStretch({ running: false, quietTicks: 99, somethingToRead: false })).toBe(false);
  });
  it('shortens the tick, never under the floor', () => {
    expect(tickMs(1, false)).toBe(1000);
    expect(tickMs(1, true)).toBe(1000 / QUIET_SKIP_FACTOR);
    expect(tickMs(20, true)).toBe(CLOCK_MIN_TICK_MS);
  });
  it('reads the day and its part', () => {
    expect(dayDial(0)).toEqual({ day: 1, hour: 0, of: 12 });
    expect(dayDial(25)).toEqual({ day: 3, hour: 1, of: 12 });
  });
});
