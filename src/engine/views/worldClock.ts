/**
 * worldClock — what stops the clock besides an open moment, and when a quiet stretch may
 * run faster. Pure: the host (`useWorldStops`) keeps the watch between ticks and acts on it.
 *
 * A held mortal is idle when they have no action, no encounter and no road under them. The
 * stop comes once per idle spell: `Go on` never stops again for the same spell.
 */
import type { GameState } from '../../types/gameState';
import type { GraphNode } from '../../types/graph';
import type { MovementState } from '../../types/movement';
import { agentAppointmentSeeds } from '../appointments';
import { isAgentGone } from '../groups/groupQueries';
import { STORY_ENDED_PROPERTY } from '../lossWear';
import { TICKS_PER_DAY } from '../../data/attention-constants';
import {
  CLOCK_MIN_TICK_MS,
  IDLE_STOPS_APART_TICKS,
  IDLE_STOPS_ENABLED,
  IDLE_STOP_TICKS,
  QUIET_SKIP_AFTER_TICKS,
  QUIET_SKIP_ENABLED,
  QUIET_SKIP_FACTOR,
} from '../../data/world-clock-content';

export interface IdleSpell {
  /** The first tick the mortal was seen idle. */
  since: number;
  /** The clock has stopped for this spell. */
  told: boolean;
}
export type IdleWatch = Readonly<Record<string, IdleSpell>>;

export interface IdleStop {
  agentId: string;
  name: string;
  hex: { col: number; row: number } | null;
}

type ClockState = Pick<GameState, 'graph' | 'ascendantId' | 'tick' | 'unifiedActions' | 'encounterProgress' | 'pendingEncounterSeeds'>;

/** The mortals the god holds who can still act, in thread order. */
function heldMortals(state: ClockState): GraphNode[] {
  const out: GraphNode[] = [];
  for (const e of state.graph.getOutgoingEdges(state.ascendantId, 'thread')) {
    const node = state.graph.getNode(e.target);
    const props = node?.properties as Record<string, unknown> | undefined;
    if (!node || props?.actorType !== 'individual') continue;
    if (isAgentGone(node) || props[STORY_ENDED_PROPERTY] != null) continue;
    out.push(node);
  }
  return out;
}

/** Has this mortal nothing to do: no action, no encounter, no road, no meeting to wait for?
 * A scene that waits is an unresolved action. `encounterNotifications` is a log that keeps
 * old rows open for days: reading it as a wait hid nearly every idle spell. */
export function isMortalIdle(state: ClockState, node: GraphNode): boolean {
  if ((state.unifiedActions ?? []).some(a => a.actorId === node.id && !a.resolved)) return false;
  if ((state.encounterProgress ?? []).some(p => p.actorId === node.id && p.status === 'active')) return false;
  const road = (node.properties as Record<string, unknown>).movementState as MovementState | undefined;
  if ((road?.movementQueue?.length ?? 0) > 0) return false;
  if (agentAppointmentSeeds(state, node.id).length > 0) return false;
  return true;
}

/** Where a place stands on the map, or null. */
export function hexOfPlace(state: Pick<GameState, 'graph'>, placeId: string | undefined): { col: number; row: number } | null {
  const p = placeId ? state.graph.getNode(placeId)?.properties as Record<string, unknown> | undefined : undefined;
  return typeof p?.hexCol === 'number' && typeof p?.hexRow === 'number' ? { col: p.hexCol, row: p.hexRow } : null;
}

function hexOf(state: ClockState, nodeId: string): { col: number; row: number } | null {
  return hexOfPlace(state, state.graph.getOutgoingEdges(nodeId, 'located_at')[0]?.target);
}

/**
 * One tick of the idle watch. `lastStopTick` is the last time the clock stopped for
 * anything; an idle stop keeps its distance from it, and comes later if the spell lasts.
 */
export function stepIdleWatch(
  prev: IdleWatch,
  state: ClockState,
  opts: { lastStopTick: number | null; mayStop: boolean },
): { watch: IdleWatch; stop: IdleStop | null } {
  const watch: Record<string, IdleSpell> = {};
  let stop: IdleStop | null = null;
  const apart = opts.lastStopTick === null || state.tick - opts.lastStopTick >= IDLE_STOPS_APART_TICKS;
  for (const node of heldMortals(state)) {
    if (!isMortalIdle(state, node)) continue;
    const spell = prev[node.id] ?? { since: state.tick, told: false };
    const due = IDLE_STOPS_ENABLED && opts.mayStop && apart && !stop && !spell.told
      && state.tick - spell.since + 1 >= IDLE_STOP_TICKS;
    if (due) stop = { agentId: node.id, name: node.name, hex: hexOf(state, node.id) };
    watch[node.id] = due ? { ...spell, told: true } : spell;
  }
  return { watch, stop };
}

/** May this stretch run faster: enough quiet ticks behind it and nothing on screen to read? */
export function isQuietStretch(q: { running: boolean; quietTicks: number; somethingToRead: boolean }): boolean {
  return QUIET_SKIP_ENABLED && q.running && !q.somethingToRead && q.quietTicks >= QUIET_SKIP_AFTER_TICKS;
}

/** How long one tick lasts at the player's speed. */
export function tickMs(speed: number, quiet: boolean): number {
  return Math.max(CLOCK_MIN_TICK_MS, 1000 / (speed * (quiet ? QUIET_SKIP_FACTOR : 1)));
}

/** The day (from 1) and how many of its twelve parts have passed. */
export function dayDial(tick: number): { day: number; hour: number; of: number } {
  const t = Math.max(0, Math.floor(tick));
  return { day: Math.floor(t / TICKS_PER_DAY) + 1, hour: t % TICKS_PER_DAY, of: TICKS_PER_DAY };
}
