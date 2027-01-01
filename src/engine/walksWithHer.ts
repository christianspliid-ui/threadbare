/**
 * A place person who walks with her (2026-12-31).
 *
 * A held mortal's scenes share their people by place (`HELD_SCENES_SHARE_THEIR_PEOPLE`), so
 * she meets the same elder, sergeant or healer again. Nobody followed her out of town: in
 * three played ages no held mortal ever gained a companion. Now a won story with a place
 * person she has stood in `WALKS_WITH_SCENES_NEEDED` scenes with ends with that person
 * joining her, under the same name, as a companion (`companions.ts`): a small standing
 * lift on the reaches of what they do. A grave loss sends them home.
 *
 * The meetings are edges (`met_in_scene`, mortal to person) and so is who the companion
 * is (`walks_as`, companion to person), never fields: when the companion's node goes, by
 * any door, the edge goes with it and the town has its person back. Pure of
 * randomness: who joins is the person met most, ties by id. Fail-soft throughout.
 */
import type { GameState } from '../types/gameState';
import type { UnifiedAction, EncounterAftermathChange } from '../types/unifiedAction';
import { LOSS_OUTCOMES } from '../types/unifiedAction';
import { isRoutineTemplate } from './attentionCadence';
import { isHeldMortal } from './lossWear';
import { getCompanions, mintCompanion, removeCompanion } from './companions';
import { placeRoleFamily } from './encounterSupportBundle';
import { resolveStepDefinition } from './unifiedActionLifecycle';
import { getUnifiedTemplateById } from '../data/unified-action-templates';

/** `false`: place people stay where they are and no meeting is recorded. */
export const PLACE_PEOPLE_WALK_WITH_HER: boolean = true;
/** Scenes she must have stood in with the person, the won one included. */
export const WALKS_WITH_SCENES_NEEDED = 2;
/** People from her scenes who walk with one mortal at a time. */
export const WALKS_WITH_MAX = 1;
/** Ticks after one has left before another joins. */
export const WALKS_WITH_REST_TICKS = 36;

export const MET_IN_SCENE_EDGE = 'met_in_scene' as const;
/** Companion to the place person they are. While it stands, she is away from her place and is not cast there. */
export const WALKS_AS_EDGE = 'walks_as' as const;
/** On the mortal: the tick her last walking companion left. */
const LAST_LEFT_PROPERTY = 'walksWithLeftTick';

export const WALKS_WITH_ROW_ID = 'aftermath.walks_with';
export const WALKS_WITH_LEFT_ROW_ID = 'aftermath.walks_with_left';
export const WALKS_WITH_ROW_TITLE = 'Walks with them';
export const WALKS_WITH_LEFT_ROW_TITLE = 'Went home';
export const WALKS_WITH_DID_ROW_ID = 'aftermath.walks_with_did';
export const WALKS_WITH_DID_ROW_TITLE = 'At their side';
/**
 * A companion whose trade bore on the story is told doing it, once the story has ended
 * (agent round 20: "listed on every scene but never did or said anything"). Only a story
 * with a step in a reach she is good at gets the row, so it is earned, not a line on
 * every ending. `false` leaves her to the cast strip and the helps.
 */
export const COMPANION_ACTS_IN_THE_ENDING: boolean = true;
/** What each kind of companion did, by how the story went. `{name}` is her, `{actor}` the mortal. */
export const WALKS_WITH_DID_LINES: Readonly<Record<string, { readonly won: string; readonly lost: string }>> = {
  'companion.wayfarer': {
    won: '{name} knew the ground and said so in time.',
    lost: '{name} found the way out when it was needed.',
  },
  'companion.guild-scribe': {
    won: '{name} read the terms twice and caught the clause that mattered.',
    lost: '{name} wrote down what was said, for the next time.',
  },
  'companion.lantern-bearer': {
    won: '{name} went ahead with the light, and nothing came unannounced.',
    lost: '{name} saw it coming and called out. It was not enough.',
  },
  'companion.hedge-healer': {
    won: '{name} said the right word to the right person before it began.',
    lost: '{name} saw to the hurt afterwards and asked no questions.',
  },
  'companion.shadow-broker': {
    won: '{name} already knew who in the room could be bought.',
    lost: '{name} had warned {actor} who not to trust.',
  },
  'companion.temple-cantor': {
    won: '{name} sang the old words correctly, and it mattered.',
    lost: '{name} sang the old words correctly. It went badly anyway.',
  },
};

export const WALKS_WITH_LINES = {
  joined: '{name} goes with {actor} from here.',
  left: '{name} has seen enough and goes home.',
} as const;

/**
 * What each kind of place person is on the road. A role not listed walks as a wayfarer.
 * Keys are role families (`PLACE_ROLE_FAMILIES`) and the plain roles the bundle casts.
 */
export const WALKS_WITH_TEMPLATE_BY_ROLE: Readonly<Record<string, string>> = {
  village_elder: 'companion.temple-cantor',
  shrine_celebrant: 'companion.temple-cantor',
  shrine_attendant: 'companion.lantern-bearer',
  merchant: 'companion.shadow-broker',
  town_healer: 'companion.hedge-healer',
  town_watch: 'companion.lantern-bearer',
  town_clerk: 'companion.guild-scribe',
  steward: 'companion.guild-scribe',
};
export const WALKS_WITH_DEFAULT_TEMPLATE = 'companion.wayfarer';

function metEdgeId(mortalId: string, personId: string): string {
  return `met_${mortalId}_${personId}`;
}

/** Scenes this mortal has stood in with this person. */
export function scenesMet(state: Pick<GameState, 'graph'>, mortalId: string, personId: string): number {
  const edge = state.graph.getEdge(metEdgeId(mortalId, personId));
  const n = Number(edge?.properties?.scenes ?? 0);
  return Number.isFinite(n) ? n : 0;
}

/** The companions of hers who came out of her scenes. */
export function walkingWith(state: Pick<GameState, 'graph'>, mortalId: string): { id: string; name: string; personId: string }[] {
  try {
    return getCompanions(state.graph, mortalId)
      .map(c => ({ id: c.id, name: c.name, personId: state.graph.getOutgoingEdges(c.id, WALKS_AS_EDGE)[0]?.target ?? '' }))
      .filter(c => c.personId !== '');
  } catch {
    return [];
  }
}

/** She has left her place to walk with a mortal: the places do not cast her meanwhile. */
export function hasWalkedAway(graph: Pick<GameState['graph'], 'getIncomingEdges'>, personId: string): boolean {
  try {
    return graph.getIncomingEdges(personId, WALKS_AS_EDGE).length > 0;
  } catch {
    return false;
  }
}

function row(id: string, title: string, line: string, polarity: 'gain' | 'loss', name: string, personId: string, action: UnifiedAction, actorName: string): EncounterAftermathChange {
  return {
    id,
    kind: 'future_hook',
    title,
    detail: line.replace(/\{name\}/g, name).replace(/\{actor\}/g, actorName),
    polarity,
    actorId: action.actorId,
    actorName,
    concepts: [{ text: name, entityId: personId, visualKind: 'agent', visualName: name }],
  } as EncounterAftermathChange;
}

/** The row for a walking companion whose trade bore on a step of this story, or null. */
function companionActed(
  state: GameState,
  action: UnifiedAction,
  walking: { id: string; name: string; personId: string },
  lost: boolean,
  actorName: string,
): EncounterAftermathChange | null {
  if (!COMPANION_ACTS_IN_THE_ENDING) return null;
  const companion = getCompanions(state.graph, action.actorId).find(c => c.id === walking.id);
  const lines = companion ? WALKS_WITH_DID_LINES[companion.templateId] : undefined;
  const template = getUnifiedTemplateById(action.templateId);
  if (!companion || !lines || !template) return null;
  const bore = template.steps.some((_, i) => {
    const reach = resolveStepDefinition(template, i)?.reach;
    return !!reach && (companion.domainContributions[reach] ?? 0) > 0;
  });
  if (!bore) return null;
  return row(WALKS_WITH_DID_ROW_ID, WALKS_WITH_DID_ROW_TITLE, lost ? lines.lost : lines.won, 'gain', walking.name, walking.personId, action, actorName);
}

/**
 * Settle a resolved story of a held mortal: record who she stood with, and on a win let
 * the one she has met most join her; on a grave loss the one walking with her goes home.
 * Returns the aftermath row, or null when nothing a player should read happened.
 */
export function settleWalksWithHer(
  state: GameState,
  action: UnifiedAction,
  args: { readonly actorName: string; readonly tick: number },
): EncounterAftermathChange | null {
  if (!PLACE_PEOPLE_WALK_WITH_HER) return null;
  try {
    if (!action.resolved || !action.outcome) return null;
    if (isRoutineTemplate(action.templateId) || !isHeldMortal(state, action.actorId)) return null;
    const graph = state.graph;
    const mortalId = action.actorId;
    const lost = (LOSS_OUTCOMES as ReadonlySet<string>).has(action.outcome);

    // Who stood in this scene with her: the place's own people only.
    const people = (action.supportBindings ?? [])
      .filter(b => b.kind === 'actor')
      .map(b => graph.getNode(b.nodeId))
      .filter((n): n is NonNullable<typeof n> => !!n && n.properties.placeRoleHolder === true && n.properties.deceased !== true);
    for (const person of people) {
      const id = metEdgeId(mortalId, person.id);
      const scenes = scenesMet(state, mortalId, person.id) + 1;
      const existing = graph.getEdge(id);
      if (existing) graph.updateEdge(id, { properties: { ...existing.properties, scenes, lastTick: args.tick } });
      else graph.addEdge({ id, source: mortalId, target: person.id, type: MET_IN_SCENE_EDGE, properties: { scenes, sinceTick: args.tick, lastTick: args.tick } } as never);
    }

    // One whose person has died at home walks no further.
    for (const c of walkingWith(state, mortalId)) {
      const person = graph.getNode(c.personId);
      if (!person || person.properties.deceased === true) removeCompanion(graph, c.id, 'story', args.tick);
    }
    const walking = walkingWith(state, mortalId);
    if (action.outcome === 'critical_failure' && walking.length > 0) {
      const leaving = walking[0];
      const gone = removeCompanion(graph, leaving.id, 'story', args.tick);
      if (!gone) return null;
      graph.updateNode(mortalId, { properties: { [LAST_LEFT_PROPERTY]: args.tick } });
      return row(WALKS_WITH_LEFT_ROW_ID, WALKS_WITH_LEFT_ROW_TITLE, WALKS_WITH_LINES.left, 'loss', leaving.name, leaving.personId, action, args.actorName);
    }
    if (walking.length > 0) return companionActed(state, action, walking[0], lost, args.actorName);
    if (lost || walking.length >= WALKS_WITH_MAX) return null;
    const leftAt = Number(graph.getNode(mortalId)?.properties?.[LAST_LEFT_PROPERTY] ?? NaN);
    if (Number.isFinite(leftAt) && args.tick - leftAt < WALKS_WITH_REST_TICKS) return null;

    const joiner = people
      // A place person named as a thing ("The Wynn Haven") is a house, not someone who can walk.
      .filter(p => !hasWalkedAway(graph, p.id) && !/^the\s/i.test(p.name) && scenesMet(state, mortalId, p.id) >= WALKS_WITH_SCENES_NEEDED)
      .sort((a, b) => scenesMet(state, mortalId, b.id) - scenesMet(state, mortalId, a.id) || (a.id < b.id ? -1 : 1))[0];
    if (!joiner) return null;
    const role = String(joiner.properties.encounterSupportRole ?? '');
    const templateId = WALKS_WITH_TEMPLATE_BY_ROLE[placeRoleFamily(role) ?? role] ?? WALKS_WITH_DEFAULT_TEMPLATE;
    const minted = mintCompanion(graph, templateId, mortalId, args.tick, () => 0.5, { source: action.templateId, respectCap: true, name: joiner.name });
    if (!minted) return null;
    graph.addEdge({ id: `walks_as_${minted.companionId}`, source: minted.companionId, target: joiner.id, type: WALKS_AS_EDGE, properties: { sinceTick: args.tick } } as never);
    return row(WALKS_WITH_ROW_ID, WALKS_WITH_ROW_TITLE, WALKS_WITH_LINES.joined, 'gain', joiner.name, joiner.id, action, args.actorName);
  } catch {
    return null;
  }
}
