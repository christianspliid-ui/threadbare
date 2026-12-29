/**
 * map.storyMarkers — where the player's story is happening, as marks for the map.
 *
 * Two kinds of mark, both read off state the game already keeps:
 *
 * - **The First** — the bonded mortal's id and name, so the map can ring and name them.
 * - **Scenes** — one mark per scene of a threaded mortal that has a hex: `open` while a
 *   step waits on the player, `resolved` for `RESOLVED_KEEP_TICKS` after a scene ends.
 *   A scene is all the notifications that share a mortal and an encounter, so a
 *   three-step chapter is one mark, not three.
 *
 * Pure: notifications and a tick in, a short list out. The host keeps the previous
 * list when `storyMarkersSignature` is unchanged, so the map redraws only when a mark
 * appears, changes or leaves — never because a tick passed.
 *
 * NFP #1: every window and cap is in `STORY_MARKER_CONSTANTS`.
 * NFP #4: a notification with no hex makes no mark; an unknown band reads "unfolded".
 */
import type { EncounterNotification } from '../../../types/encounterVisibility';
import { outcomeBandWord } from '../../../data/outcome-band-content';

export const STORY_MARKER_CONSTANTS = {
  /** How long a finished scene keeps its mark, in ticks since its last notification. */
  RESOLVED_KEEP_TICKS: 20,
  /** The most scene marks drawn at once: open scenes first, then the newest. */
  MAX_SCENES: 6,
  /** What an open scene's mark says under its name (the Stage's own wait word). */
  OPEN_CAPTION: 'waits for you',
  /**
   * An open scene on a fuse does not wait: it plays out alone at its deadline. Said so the
   * mark is true (agent rounds 14 and 15: a story that "waits for you" broke untold).
   */
  FUSED_CAPTION: 'plays out alone within the day',
} as const;

export type StorySceneState = 'open' | 'resolved';

export interface MapStorySceneVM {
  /** Stable per scene: the mortal and the encounter. */
  id: string;
  state: StorySceneState;
  hexCol: number;
  hexRow: number;
  /** The scene's name as the Stage titles it. */
  title: string;
  /** `waits for you`, or the one-word verdict of how it went. */
  caption: string;
  /** The notification a click opens; null for a resolved scene. */
  notificationId: string | null;
  agentId: string;
  agentName: string;
}

/** A step that waits on the player: unresolved, playable, not an ending's badge. */
function waitsOnPlayer(n: EncounterNotification): boolean {
  return !n.resolved && n.kind !== 'aftermath' && !n.noPlayerMove && !n.badgeOnly;
}

function sceneKey(n: EncounterNotification): string {
  return `${n.agentId}|${n.actionId ?? n.encounterId}`;
}

export function buildStoryScenes(
  notifications: readonly EncounterNotification[] | undefined,
  tick: number,
): MapStorySceneVM[] {
  if (!notifications || notifications.length === 0) return [];

  interface Scene { open: EncounterNotification | null; latest: EncounterNotification }
  const scenes = new Map<string, Scene>();
  for (const n of notifications) {
    if (typeof n.hexCol !== 'number' || typeof n.hexRow !== 'number') continue;
    const key = sceneKey(n);
    const open = waitsOnPlayer(n) ? n : null;
    const scene = scenes.get(key);
    if (!scene) {
      scenes.set(key, { open, latest: n });
      continue;
    }
    if (n.createdTick >= scene.latest.createdTick) scene.latest = n;
    if (open && (!scene.open || open.createdTick >= scene.open.createdTick)) scene.open = open;
  }

  const marks: (MapStorySceneVM & { createdTick: number })[] = [];
  for (const [id, scene] of scenes) {
    const source = scene.open ?? scene.latest;
    if (!scene.open && tick - source.createdTick > STORY_MARKER_CONSTANTS.RESOLVED_KEEP_TICKS) continue;
    marks.push({
      id,
      state: scene.open ? 'open' : 'resolved',
      hexCol: source.hexCol as number,
      hexRow: source.hexRow as number,
      title: source.encounterName,
      caption: scene.open
        ? (scene.open.autoResolveTick != null ? STORY_MARKER_CONSTANTS.FUSED_CAPTION : STORY_MARKER_CONSTANTS.OPEN_CAPTION)
        : outcomeBandWord(source.outcomeBand),
      notificationId: scene.open ? source.id : null,
      agentId: source.agentId,
      agentName: source.agentName,
      createdTick: source.createdTick,
    });
  }

  marks.sort((a, b) =>
    (a.state === b.state ? 0 : a.state === 'open' ? -1 : 1)
    || b.createdTick - a.createdTick
    || a.id.localeCompare(b.id));
  return marks.slice(0, STORY_MARKER_CONSTANTS.MAX_SCENES).map(({ createdTick: _createdTick, ...mark }) => mark);
}

/** Everything a mark draws, as one string: equal signatures mean nothing to redraw. */
export function storyScenesSignature(scenes: readonly MapStorySceneVM[]): string {
  return scenes
    .map(s => `${s.id}:${s.state}:${s.hexCol},${s.hexRow}:${s.title}:${s.caption}:${s.notificationId ?? ''}`)
    .join('|');
}
