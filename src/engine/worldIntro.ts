/**
 * The world's introduction: four short pages about the world the god woke in, built from
 * the same lines the Chronicle's "Before you woke" holds. Pure; fail-soft (a page with
 * nothing to say is left out, and no pages means no introduction).
 */
import type { GameState } from '../types/gameState';
import type { BeforeYouWokeGroup, PastLine, PastSegment } from './worldPastWords';
import {
  WORLD_INTRO_CLOSING_LINE,
  WORLD_INTRO_COMING_LINE,
  WORLD_INTRO_HERE_LINE,
  WORLD_INTRO_LINES_PER_PAGE,
  WORLD_INTRO_PAGE_ORDER,
  WORLD_INTRO_TITLES,
  type WorldIntroPageKey,
} from '../data/world-intro-content';

export interface WorldIntroPage {
  key: WorldIntroPageKey;
  title: string;
  lines: PastLine[];
}

/** Where the First is, as the introduction names it. */
export interface WorldIntroFirst {
  id: string;
  name: string;
  /** The location she is at (the outer tier), when it resolves. */
  place?: { id: string; name: string };
  /** That place's own line of past, when it has one. */
  placeLine?: PastLine | null;
}

/** Fills `{slots}` in an authored line with plain text or a linked name. */
function fill(template: string, slots: Record<string, PastSegment>): PastSegment[] {
  const out: PastSegment[] = [];
  for (const part of template.split(/(\{[a-z]+\})/)) {
    if (!part) continue;
    const slot = /^\{([a-z]+)\}$/.exec(part);
    out.push(slot && slots[slot[1]] ? slots[slot[1]] : { text: part });
  }
  return out;
}

/** A group's real lines: its "nothing known" filler line is not something to introduce. */
function realLines(groups: readonly BeforeYouWokeGroup[], key: string): PastLine[] {
  const group = groups.find(g => g.key === key);
  if (!group || group.count === 0) return [];
  return group.lines.filter(l => !l.id.endsWith(':empty')).slice(0, WORLD_INTRO_LINES_PER_PAGE);
}

export function buildWorldIntro(input: {
  groups: readonly BeforeYouWokeGroup[];
  first: WorldIntroFirst | null;
  /** The name of the doom's last stage. */
  doomName?: string;
  /** Which pages to show, in order; the game's own order when left out. */
  order?: readonly WorldIntroPageKey[];
}): WorldIntroPage[] {
  const { groups, first, doomName } = input;
  const lines: Record<WorldIntroPageKey, PastLine[]> = { here: [], elder: [], living: [], coming: [] };

  if (first?.place) {
    lines.here.push({
      id: 'intro:here',
      segments: fill(WORLD_INTRO_HERE_LINE, {
        first: { text: first.name, ref: { kind: 'agent', id: first.id } },
        place: { text: first.place.name, ref: { kind: 'location', id: first.place.id } },
      }),
    });
    if (first.placeLine) lines.here.push(first.placeLine);
  }
  lines.elder = realLines(groups, 'elder');
  lines.living = realLines(groups, 'living');
  // A world with no war in living memory is introduced by how it was settled.
  if (lines.living.length === 0) lines.living = realLines(groups, 'settling');
  if (doomName) {
    lines.coming.push({ id: 'intro:coming', segments: fill(WORLD_INTRO_COMING_LINE, { doom: { text: doomName } }) });
    lines.coming.push({ id: 'intro:closing', segments: [{ text: WORLD_INTRO_CLOSING_LINE }] });
  }

  return (input.order ?? WORLD_INTRO_PAGE_ORDER)
    .filter(key => lines[key].length > 0)
    .map(key => ({ key, title: WORLD_INTRO_TITLES[key], lines: lines[key] }));
}

/** The introduction is owed: a cold open, the First bonded, not yet shown. */
export function worldIntroPending(state: Pick<GameState, 'coldOpen'>): boolean {
  const cold = state.coldOpen;
  return !!cold && cold.bondTick !== null && cold.worldIntroSeen !== true;
}

/** Marks the introduction shown. No-op outside a cold open or when already marked. */
export function noteWorldIntroSeen(state: Pick<GameState, 'coldOpen'>): Partial<GameState> {
  const cold = state.coldOpen;
  if (!cold || cold.worldIntroSeen) return {};
  return { coldOpen: { ...cold, worldIntroSeen: true } };
}
