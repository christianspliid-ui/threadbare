/**
 * THR-1381 — the end of the age (plan `Docs/plans/2026-10-17-thr-1381-the-end-of-the-age.md`
 * § Engine pillar E1). Pure: no graph writes, no randomness.
 *
 * The authored/emergent split, stated once: the words live in
 * `src/data/twilight-content.ts`; who and what they name is read here from the run's
 * state — the clock that ended the age, the First and their fate, the sphere the world
 * leaned to, and the god's first harvested echo. Called twice on the same state, every
 * function here returns the same answer (the ceremony builds its beats when it opens,
 * `concludeRun` captures the memories at the harvest; time is stopped in between).
 */
import type { GameState } from '../types/gameState';
import type { DoomClockArchetype } from '../types/doomClock';
import { DOOM_CLOCK_ARCHETYPES } from '../types/doomClock';
import type { MemoryType, ResonanceMemory } from '../types/worldSoul';
import type { SphereName } from '../types/index';
import type { HarvestResult } from './cycleEnd';
import { completeTwilight, computeHarvest, readFirstStory, type FirstStory } from './cycleEnd';
import { ORDEAL_LEAN_POUR } from '../types/journeyEngine';
import { emitTrace } from './traceBuffer';
import { ARCHETYPE_STAGE_NAMES } from '../data/doom-content';
import {
  DOOM_ENDING_FALLBACK_TITLE,
  DOOM_ENDING_LINES,
  FIRST_ENDING_WORDS,
  MANDATE_FALLBACK_NAME,
  doomMandateReckon,
  mandateWhereMortal,
  mandateWherePlace,
  type ApotheosisResultClass,
  type OrdealHand,
  type OrdealOutcomeWord,
  TWILIGHT_COMPANIONS_SHOWN,
  TWILIGHT_GOD_FALLBACK,
  TWILIGHT_WORDS,
} from '../data/twilight-content';
import { echoDisplayName } from '../data/account-content';
import { MANDATE_DEED_MORTAL_FALLBACK } from '../data/ascendant-bar-content';
import { isPlaceNode } from './sublocationShape';
import {
  RESONANCE_SIGNIFICANCE_DIVINE,
  RESONANCE_SIGNIFICANCE_DOMINANCE,
  RESONANCE_SIGNIFICANCE_DOOM,
  RESONANCE_SIGNIFICANCE_MANDATE,
  TWILIGHT_MEMORIES_SHOWN,
} from '../data/game-config';
import { getFirstId } from './meetingEncounter';
import { isAspect } from './aspects';
import { readStoredCalling } from './calling';
import { firstPathFromRecord, firstPathInLine } from './firstPath';
import type { MeetingChoiceRecord } from '../types/meetingEncounter';
import { FIRST_THREAD_ENDING_MAX_LINES, FIRST_THREAD_TEMPLATES } from '../data/first-thread-stories';
import { getSpherePoints, rankSpherePoints } from './spherePoints';
import { isRoutineChapter } from './chapterArchive';
import { getUnifiedTemplateById } from '../data/unified-action-templates';
import { LOSS_MARK_GRUDGE_CAUSE } from './lossMark';
import { STORY_ENDED_PROPERTY } from './lossWear';
import { earnedHonours } from './honours';
import type { HonourDef } from '../data/honours-content';

/**
 * THR-2250 — the entity a Mandate ending's `reckon` names: the one holding the largest
 * `godHeld` share. `present` is false when its node is gone (name it, link nothing).
 */
export interface MandateReckonEntity {
  id: string;
  name: string;
  kind: 'place' | 'mortal';
  present: boolean;
}

/**
 * THR-2250 — `reckon` is the line under `line`: where the god's hand raised the Mandate
 * most (a Mandate ending), or how far it came (a Doom ending). Absent when there is
 * nothing true to say (no held share, a place whose node is gone, no Mandate at all).
 */
export type AgeEnding =
  | { kind: 'mandate'; mandateName: string; title: string; line: string; close: string; reckon?: string; reckonEntity?: MandateReckonEntity }
  | {
      kind: 'doom'; archetype: DoomClockArchetype | null; finalStageName: string; title: string; line?: string; close: string;
      reckon?: string;
      /** The Mandate's name as `reckon` opens with it, so the screen can give it its tooltip. */
      reckonMandateName?: string;
    };

export type FirstFate = 'aspect' | 'lived' | 'died';

export interface TwilightFirst {
  id: string;
  name: string;
  fate: FirstFate;
  /** The stored calling label, lower case, when the First has one. */
  calling?: string;
  /** The rendered beat-2 line. */
  line: string;
  /** False when the First's node is gone (a death removed it): name them, link nothing. */
  present: boolean;
  /**
   * THR-2229 — the lines after `line`, in order: the Apotheosis, then the Ordeal, each
   * only when the thread edge holds its fact. Empty when neither does.
   */
  lines?: string[];
  /**
   * What you chose for the First, what the world came to call them, and how their own
   * thread went. Shown between `line` and `lines`. Absent when there is nothing to say.
   */
  storyLines?: string[];
  /** THR-2229 — the Apotheosis fact behind its line. */
  apotheosis?: { band: string; godPaid: boolean; result: ApotheosisResultClass };
  /** THR-2229 — the Ordeal fact behind its line. */
  ordeal?: { outcome: OrdealOutcomeWord; godPaid: boolean; hand: OrdealHand; band?: string };
}

/** One of the god's other bound mortals, as the ending retells them. */
export interface TwilightCompanion {
  id: string;
  name: string;
  died: boolean;
  /** "X lived to see the age end." / "X died before the age ended." */
  line: string;
  /** Their latest story, in its template's own closing sentence. */
  storyLine?: string;
  /** The enemy a lost scene left them, when one did. */
  enemyLine?: string;
}

export interface TwilightBeats {
  godName: string;
  ending: AgeEnding;
  first?: TwilightFirst;
  /** The god's other bound mortals, at most `TWILIGHT_COMPANIONS_SHOWN`. */
  companions?: TwilightCompanion[];
  /** This age's memories, in capture order, at most `TWILIGHT_MEMORIES_SHOWN`. */
  memories: ResonanceMemory[];
  /** Fail-soft rows that applied (`twilight.beats_built.fallbacks`). */
  fallbacks: string[];
  /** Honours this age earned (`honours.ts`); absent when none. */
  honours?: HonourDef[];
}

/** The god's name, as every age-end line names it. */
export function godName(state: GameState): string {
  const fromIdentity = state.ascendantIdentity?.divineName?.trim();
  if (fromIdentity) return fromIdentity;
  const node = state.graph.getNode(state.ascendantId);
  return node?.name?.trim() || TWILIGHT_GOD_FALLBACK;
}

function isDoomArchetype(v: unknown): v is DoomClockArchetype {
  return typeof v === 'string' && (DOOM_CLOCK_ARCHETYPES as readonly string[]).includes(v);
}

/** The doom kind's last stage name, or null when its data is missing. */
export function finalStageName(archetype: unknown): string | null {
  if (!isDoomArchetype(archetype)) return null;
  const name = ARCHETYPE_STAGE_NAMES[archetype]?.[4];
  return typeof name === 'string' && name.trim() ? name : null;
}

/** The fulfilled Mandate's name, or the fallback when its definition is missing. */
function mandateName(state: GameState): { name: string; missing: boolean } {
  const name = state.mandateDefinition?.name?.trim();
  return name ? { name, missing: false } : { name: MANDATE_FALLBACK_NAME, missing: true };
}

/**
 * THR-2250 — the entity id holding the largest `godHeld` share, summed over both
 * Mandate spheres (keys are `entityId|sphere`). Ties break on the id, so the answer
 * never depends on insertion order (NFP 3). Null when nothing positive is held.
 */
export function topGodHeldEntity(held: Record<string, number> | undefined): string | null {
  return rankGodHeldEntities(held)[0] ?? null;
}

/**
 * THR-2250 — every entity id with a positive `godHeld` share, largest first (summed over
 * both Mandate spheres), ties on the id (NFP 3).
 */
export function rankGodHeldEntities(held: Record<string, number> | undefined): string[] {
  if (!held) return [];
  const totals = new Map<string, number>();
  for (const [key, points] of Object.entries(held)) {
    if (!Number.isFinite(points) || points <= 0) continue;
    const bar = key.lastIndexOf('|');
    const id = bar > 0 ? key.slice(0, bar) : key;
    totals.set(id, (totals.get(id) ?? 0) + points);
  }
  return [...totals.entries()]
    .sort((a, b) => (b[1] - a[1]) || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .map(([id]) => id);
}

/**
 * THR-2250 — a Mandate ending's "where" line (plan § Player-facing text). The largest
 * holder that can be named wins: a place gets "at {place}"; a mortal gets "through
 * {mortal}'s chapters" when its share came by chapters (the god threads it, or a deed
 * record names it), else "through {mortal}". Holders that cannot be named — an artifact,
 * a faction or culture, a place whose node is gone — are passed over (one fallback row
 * each). A mortal whose node is gone, known from the deed records, keeps its captured
 * name, else the deed fallback.
 */
export function mandateWhere(
  state: GameState,
  fallbacks: string[] = [],
): { reckon: string; entity: MandateReckonEntity } | null {
  const deeds = state.mandateState?.recentDeeds ?? [];
  for (const id of rankGodHeldEntities(state.mandateState?.godHeld)) {
    const node = state.graph.getNode(id);
    if (node) {
      const name = node.name?.trim();
      if (node.type === 'location' || isPlaceNode(node)) {
        if (!name) { fallbacks.push('mandate_where_place_unnamed'); continue; }
        return { reckon: mandateWherePlace(name), entity: { id, name, kind: 'place', present: true } };
      }
      // A mortal is an actor carrying `actorType: 'individual'` (`isMortalAgentNode`).
      if (node.type === 'actor' && node.properties?.actorType === 'individual') {
        if (!name) fallbacks.push('mandate_where_mortal_unnamed');
        const byChapters = deeds.some(d => d.actorId === id) || isThreadedByGod(state, id);
        return {
          reckon: mandateWhereMortal(name, MANDATE_DEED_MORTAL_FALLBACK, byChapters),
          entity: { id, name: name || MANDATE_DEED_MORTAL_FALLBACK, kind: 'mortal', present: !!name },
        };
      }
      fallbacks.push('mandate_where_unknown_kind');
      continue;
    }
    // The node is gone. Only a deed record says it was a mortal; a place is passed over.
    const deed = deeds.find(d => d.actorId === id);
    if (!deed) { fallbacks.push('mandate_where_node_gone'); continue; }
    const captured = deed.actorName?.trim();
    if (!captured) fallbacks.push('mandate_where_mortal_unnamed');
    return {
      reckon: mandateWhereMortal(captured, MANDATE_DEED_MORTAL_FALLBACK),
      entity: { id, name: captured || MANDATE_DEED_MORTAL_FALLBACK, kind: 'mortal', present: false },
    };
  }
  return null;
}

/** True when the god holds a `thread` edge to this mortal (its chapters can credit the Mandate). */
function isThreadedByGod(state: GameState, id: string): boolean {
  try {
    return state.graph.getOutgoingEdges(state.ascendantId, 'thread').some(e => e.target === id);
  } catch {
    return false;
  }
}

/** Which clock ended the age (Decided 1, 3). Mandate completed → 'mandate'; otherwise the doom kind. */
export function ageEnding(state: GameState, fallbacks: string[] = []): AgeEnding {
  const god = godName(state);
  if (state.mandateState?.completed) {
    const m = mandateName(state);
    if (m.missing) fallbacks.push('mandate_definition_missing');
    const where = mandateWhere(state, fallbacks);
    return {
      kind: 'mandate',
      mandateName: m.name,
      title: m.missing ? 'The Mandate, fulfilled' : TWILIGHT_WORDS.mandateTitle(m.name),
      line: TWILIGHT_WORDS.mandateLine(god),
      close: TWILIGHT_WORDS.mandateClose(god),
      ...(where ? { reckon: where.reckon, reckonEntity: where.entity } : {}),
    };
  }
  // THR-2250 — a Doom ending says how far the Mandate came; no Mandate, no line.
  const progress = state.mandateState?.progress;
  const reckonName = capitalize(mandateName(state).name);
  const reckon = state.mandateState && typeof progress === 'number'
    ? { reckon: doomMandateReckon(reckonName, progress), reckonMandateName: reckonName }
    : undefined;
  const archetype = state.doomDefinition?.archetype;
  const stage = finalStageName(archetype);
  if (stage === null || !isDoomArchetype(archetype)) {
    fallbacks.push('doom_data_missing');
    return {
      kind: 'doom',
      archetype: isDoomArchetype(archetype) ? archetype : null,
      finalStageName: DOOM_ENDING_FALLBACK_TITLE,
      title: DOOM_ENDING_FALLBACK_TITLE,
      close: TWILIGHT_WORDS.doomClose(god),
      ...(reckon ?? {}),
    };
  }
  return {
    kind: 'doom',
    archetype,
    finalStageName: stage,
    title: stage,
    line: DOOM_ENDING_LINES[archetype],
    close: TWILIGHT_WORDS.doomClose(god),
    ...(reckon ?? {}),
  };
}

/**
 * The First the god remembers after a death swept its `thread` edge
 * (`markMortalDead` writes it on the god's node). Null when nothing was noted.
 */
function rememberedFirst(state: GameState): { id: string; name: string } | null {
  const raw = state.graph.getNode(state.ascendantId)?.properties?.firstRemembered as { id?: unknown; name?: unknown } | undefined;
  return raw && typeof raw.id === 'string' ? { id: raw.id, name: typeof raw.name === 'string' && raw.name.trim() ? raw.name : 'Your First' } : null;
}

const APOTHEOSIS_FELL_BACK_BANDS: ReadonlySet<string> = new Set(['failure', 'critical_failure', 'contested_lost']);

/**
 * THR-2229 — how an Apotheosis read at its end. The band alone does not say which
 * pole was taken, so a success is "became your Aspect" when the First is one and
 * "turned away" (the withdrawal pole) when not.
 */
export function apotheosisResultClass(band: string, aspect: boolean): ApotheosisResultClass {
  if (APOTHEOSIS_FELL_BACK_BANDS.has(band)) return 'fell_back';
  const atCost = band === 'success_at_cost' || band === 'near_miss';
  if (aspect) return atCost ? 'aspect_at_cost' : 'aspect';
  return atCost ? 'turned_away_at_cost' : 'turned_away';
}

/** THR-2229 — how hard the god leaned on the Ordeal, from the choice's stored lean. */
export function ordealHand(lean: number | undefined): OrdealHand {
  const l = typeof lean === 'number' && Number.isFinite(lean) ? lean : 0;
  if (l >= ORDEAL_LEAN_POUR) return 'pour';
  return l > 0 ? 'steady' : 'alone';
}

/**
 * THR-2229 — beat 2's facts and lines about what the god did with its First: the
 * Apotheosis (the god's hand on it or not, and how it went), then the Ordeal (same).
 * Each only when the thread edge holds its fact; an old save's edge yields none.
 */
export function firstEndingLines(story: FirstStory): Pick<TwilightFirst, 'lines' | 'apotheosis' | 'ordeal'> {
  const props = story.props;
  const lines: string[] = [];
  const out: Pick<TwilightFirst, 'lines' | 'apotheosis' | 'ordeal'> = { lines };
  if (!props) return out;
  if (typeof props.apotheosisBand === 'string') {
    const result = apotheosisResultClass(props.apotheosisBand, story.aspect);
    const godPaid = props.apotheosisGodPaid === true;
    lines.push(godPaid
      ? FIRST_ENDING_WORDS.apotheosisWithHand(story.pronouns, result)
      : FIRST_ENDING_WORDS.apotheosisAlone(story.name, story.pronouns, result));
    out.apotheosis = { band: props.apotheosisBand, godPaid, result };
  }
  // Only an Ordeal written by its roll (THR-2226) carries `ordealGodPaid`.
  if (props.ordealOutcome && typeof props.ordealGodPaid === 'boolean') {
    const hand = ordealHand(props.ordealLean);
    lines.push(FIRST_ENDING_WORDS.ordeal(story.name, story.pronouns, hand, props.ordealOutcome));
    out.ordeal = { outcome: props.ordealOutcome, godPaid: props.ordealGodPaid, hand, ...(props.ordealBand ? { band: props.ordealBand } : {}) };
  }
  return out;
}

const WON_OUTCOMES: ReadonlySet<string> = new Set(['success', 'critical_success', 'contested_won']);

/**
 * How the First's own thread went (`first-thread-stories.ts`): the latest scenes of it
 * she played, each in the template's own closing sentence. Read from the chapter
 * archive, so the ending says only what happened.
 */
export function firstThreadLines(state: GameState, firstId: string, name: string): string[] {
  return (state.chapterArchive ?? [])
    .filter(c => c.actorId === firstId && c.resolved && c.outcome && FIRST_THREAD_TEMPLATES.has(c.templateId))
    .sort((a, b) => a.resolvedTick - b.resolvedTick)
    .slice(-FIRST_THREAD_ENDING_MAX_LINES)
    .map(c => {
      const words = FIRST_THREAD_TEMPLATES.get(c.templateId)?.narrativeTemplates;
      const sentence = WON_OUTCOMES.has(c.outcome as string) ? words?.success : words?.failure;
      return (sentence ?? '').replace(/\{name\}|\{actor\}/g, name);
    })
    .filter(sentence => sentence.length > 0);
}

/** The First and their fate (Decided 4), or undefined when no First was bonded. */
export function firstFate(state: GameState): TwilightFirst | undefined {
  const graph = state.graph;
  // THR-2229 — the First's thread survives the Return (its court position clears), so
  // a returned First is still found here; only a death sweeps it.
  const story = readFirstStory(state);
  const id = story?.props ? story.id : getFirstId(graph, state.ascendantId);
  if (!id || !graph.getNode(id)) {
    // The thread is gone: a death swept it. An Aspect stays an Aspect (its echo keeps
    // `aspect_of`); anyone else died before the age ended.
    const remembered = rememberedFirst(state);
    if (!remembered) return undefined;
    const fate: FirstFate = graph.getNode(remembered.id) && isAspect(graph, remembered.id) ? 'aspect' : 'died';
    return {
      id: remembered.id,
      name: remembered.name,
      fate,
      line: fate === 'aspect' ? TWILIGHT_WORDS.firstAspect(remembered.name) : TWILIGHT_WORDS.firstDied(remembered.name),
      present: !!graph.getNode(remembered.id),
      // THR-2229 — the death note keeps the climax facts, so the lines survive it.
      ...(story && story.id === remembered.id ? firstEndingLines({ ...story, name: remembered.name }) : { lines: [] }),
    };
  }
  const node = graph.getNode(id)!;
  const name = node.name?.trim() || 'Your First';
  const fate: FirstFate = isAspect(graph, id)
    ? 'aspect'
    : node.properties?.deceased === true || node.properties?.alive === false ? 'died' : 'lived';
  const callingTitle = readStoredCalling(node)?.title?.trim();
  const calling = callingTitle ? callingTitle.toLowerCase() : undefined;
  // A Return ending took them out of the god's hand: say how, whether or not the node
  // is also marked dead, so this screen and the Threads row ("Gone") agree.
  const returned = fate !== 'aspect' && story && story.id === id && story.returnEnding
    ? TWILIGHT_WORDS.firstReturned[story.returnEnding]
    : undefined;
  const line = fate === 'aspect'
    ? TWILIGHT_WORDS.firstAspect(name)
    : returned && story
    ? returned(name, story.pronouns)
    : fate === 'died'
    ? TWILIGHT_WORDS.firstDied(name)
    : TWILIGHT_WORDS.firstLived(name);
  const ending = story && story.id === id ? firstEndingLines({ ...story, name }) : { lines: [] };
  let storyLines: string[] = [];
  if (story && story.id === id) {
    // Read the record off her own thread edge: the Return clears `courtPosition`, so
    // the "which thread is the First's" lookup no longer finds a returned First.
    const record = state.ascendantId
      ? graph.getOutgoingEdges(state.ascendantId, 'thread').find(e => e.target === id)?.properties.meetingChoiceRecord
      : undefined;
    const pathTitle = firstPathFromRecord(record as MeetingChoiceRecord | undefined)?.title?.trim();
    const pathLine = TWILIGHT_WORDS.firstPathAndCalling(
      story.pronouns, pathTitle ? firstPathInLine(pathTitle) : undefined, calling,
    );
    storyLines = [...(pathLine ? [pathLine] : []), ...firstThreadLines(state, id, name)];
  }
  return { id, name, fate, ...(calling ? { calling } : {}), line, present: true, ...(storyLines.length > 0 ? { storyLines } : {}), ...ending };
}

/** The latest non-routine scene this mortal finished, told in its own closing sentence. */
export function companionStoryLine(state: GameState, id: string, name: string): string | undefined {
  const latest = (state.chapterArchive ?? [])
    .filter(c => c.actorId === id && c.resolved && c.outcome && !isRoutineChapter(c))
    .sort((a, b) => b.resolvedTick - a.resolvedTick);
  for (const c of latest) {
    const words = getUnifiedTemplateById(c.templateId)?.narrativeTemplates;
    const raw = WON_OUTCOMES.has(c.outcome as string) ? words?.success : words?.failure;
    if (!raw) continue;
    const sentence = raw
      .replace(/\{name\}|\{actor\}/g, name)
      .replace(/\{target\}/g, c.targetName?.trim() || '');
    // A sentence with a slot we cannot fill, or a hole where the target was, is not said.
    if (sentence.includes('{') || /\s[.,]|\s\s/.test(sentence)) continue;
    return sentence;
  }
  return undefined;
}

/** The first living enemy a lost scene left this mortal (`writeGrudge` cause `scene_lost`). */
function companionEnemy(state: GameState, id: string): string | undefined {
  try {
    for (const e of state.graph.getOutgoingEdges(id, 'hostile_to')) {
      if (e.properties?.cause !== LOSS_MARK_GRUDGE_CAUSE) continue;
      const enemy = state.graph.getNode(e.target);
      const name = enemy?.name?.trim();
      if (enemy && name && enemy.properties?.deceased !== true) return name;
    }
  } catch {
    // fail-soft: no enemy line
  }
  return undefined;
}

/**
 * The god's other bound mortals (NEXT.md item 4): everyone the god holds a thread to
 * besides the First, newest bond last, each with their fate, their latest story and
 * the enemy a loss left them.
 */
function companionFateLine(ended: unknown, died: boolean, name: string): string {
  const kind = (ended as { kind?: string } | undefined)?.kind;
  if (kind === 'grief') return TWILIGHT_WORDS.companionGrief(name);
  if (kind === 'madness') return TWILIGHT_WORDS.companionMadness(name);
  if (kind === 'death') return TWILIGHT_WORDS.companionWornDown(name);
  return died ? TWILIGHT_WORDS.companionDied(name) : TWILIGHT_WORDS.companionLived(name);
}

export function companionFates(state: GameState, firstId: string | undefined): TwilightCompanion[] {
  let edges: ReturnType<typeof state.graph.getOutgoingEdges> = [];
  try {
    edges = state.ascendantId ? state.graph.getOutgoingEdges(state.ascendantId, 'thread') : [];
  } catch {
    return [];
  }
  // 2026-12-10 — a mortal whose losses ended their story in grief or madness let go of
  // the thread (`lossWear.ts`); the ending still names them.
  const ids = edges.map(e => e.target);
  try {
    for (const n of state.graph.getNodesByType('actor')) {
      if (n.properties?.[STORY_ENDED_PROPERTY] && !ids.includes(n.id)) ids.push(n.id);
    }
  } catch {
    // fail-soft: the threaded ones only
  }
  const out: TwilightCompanion[] = [];
  for (const targetId of ids) {
    if (targetId === firstId) continue;
    const node = state.graph.getNode(targetId);
    if (!node || node.type !== 'actor' || node.properties?.actorType !== 'individual') continue;
    const name = node.name?.trim();
    if (!name) continue;
    const died = node.properties?.deceased === true || node.properties?.alive === false;
    const storyLine = companionStoryLine(state, node.id, name);
    const enemy = died ? undefined : companionEnemy(state, node.id);
    out.push({
      id: node.id,
      name,
      died,
      line: companionFateLine(node.properties?.[STORY_ENDED_PROPERTY], died, name),
      ...(storyLine ? { storyLine } : {}),
      ...(enemy ? { enemyLine: TWILIGHT_WORDS.companionEnemy(name, enemy) } : {}),
    });
    if (out.length >= TWILIGHT_COMPANIONS_SHOWN) break;
  }
  return out;
}

function capitalize(s: string): string {
  return s.length > 0 ? s[0].toUpperCase() + s.slice(1) : s;
}

/** The god's bought primary and secondary, the spheres a Mandate ending carries. */
function godSpheres(state: GameState): SphereName[] {
  try {
    return rankSpherePoints(getSpherePoints(state.graph.getNode(state.ascendantId)?.properties)).slice(0, 2);
  } catch {
    return [];
  }
}

function memory(cycle: number, memoryType: MemoryType, spheres: SphereName[], summary: string, significance: number): ResonanceMemory {
  return { id: `mem-${cycle}-${memoryType}`, cycleOrigin: cycle, memoryType, spheres, summary, significance, degradation: 0 };
}

/**
 * Up to three memories of this age, by rule (Decided 5), in a fixed order: the ending
 * (always), the sphere the world leaned to (when the aggregate names one), the god's
 * mark (its first harvested echo, when there is one). `summary` is stored rendered —
 * the next world has no graph to fill a template from.
 */
export function captureAgeMemories(state: GameState, harvest: HarvestResult, cycle: number): ResonanceMemory[] {
  const god = godName(state);
  const out: ResonanceMemory[] = [];

  const ending = ageEnding(state);
  if (ending.kind === 'mandate') {
    out.push(memory(cycle, 'mandate_triumph', godSpheres(state),
      TWILIGHT_WORDS.memoryMandateTriumph(god, ending.mandateName), RESONANCE_SIGNIFICANCE_MANDATE));
  } else {
    out.push(memory(cycle, 'doom_scar', [],
      TWILIGHT_WORDS.memoryDoomScar(ending.finalStageName, god), RESONANCE_SIGNIFICANCE_DOOM));
  }

  const dominant = state.worldSoul?.aggregate?.dominantSphere;
  if (dominant) {
    out.push(memory(cycle, 'sphere_dominance', [dominant],
      TWILIGHT_WORDS.memorySphereDominance(god, capitalize(dominant)), RESONANCE_SIGNIFICANCE_DOMINANCE));
  }

  const mark = harvest.divineEchoes?.[0];
  if (mark) {
    out.push(memory(cycle, 'divine_intervention', [...(mark.sphereAffinities ?? [])],
      TWILIGHT_WORDS.memoryDivine(god, mark.echoType, echoDisplayName(mark)), RESONANCE_SIGNIFICANCE_DIVINE));
  }

  return out;
}

/** Why each memory was captured — `resonance.memory_captured.reason`. */
export function memoryCaptureReason(m: ResonanceMemory): string {
  switch (m.memoryType) {
    case 'mandate_triumph': return 'the Mandate was fulfilled';
    case 'doom_scar': return 'doom ended the age';
    case 'sphere_dominance': return `the world leaned most to ${m.spheres[0] ?? 'a sphere'}`;
    case 'divine_intervention': return "the god's first harvested echo";
    default: return m.memoryType;
  }
}

/** Everything the ceremony shows (§ UI pillar). */
export function buildTwilightBeats(state: GameState, harvest: HarvestResult, cycle: number): TwilightBeats {
  const fallbacks: string[] = [];
  const ending = ageEnding(state, fallbacks);
  const first = firstFate(state);
  const companions = companionFates(state, first?.id);
  const memories = captureAgeMemories(state, harvest, cycle).slice(0, TWILIGHT_MEMORIES_SHOWN);
  const honours = earnedHonours(state);
  return {
    godName: godName(state),
    ending,
    ...(honours.length > 0 ? { honours } : {}),
    ...(first ? { first } : {}),
    ...(companions.length > 0 ? { companions } : {}),
    memories,
    fallbacks,
  };
}

export type TwilightOpen =
  | { ok: true; beats: TwilightBeats }
  | { ok: false; state: GameState };

/**
 * Open the ceremony for a state in `'twilight'`: build the beats once and trace them, or —
 * when building throws — complete the Twilight at once so the harvest still opens
 * (fail-soft table, `twilight.fallback { cause: 'beats_threw' }`). `build` is a seam for
 * that test; production passes nothing.
 */
export function openTwilight(
  state: GameState,
  build: (s: GameState) => TwilightBeats = s => buildTwilightBeats(s, computeHarvest(s), s.cycle),
): TwilightOpen {
  try {
    const beats = build(state);
    emitTrace({
      tick: state.tick,
      category: 'twilight.beats_built',
      ending: beats.ending.kind,
      firstFate: beats.first?.fate ?? 'none',
      memoryTypes: beats.memories.map(m => m.memoryType),
      ...(beats.fallbacks.length > 0 ? { fallbacks: [...beats.fallbacks] } : {}),
      summary: `twilight: "${beats.ending.title}" — First ${beats.first?.fate ?? 'none'}, ${beats.memories.length} memories`,
    });
    const first = beats.first;
    if (first) {
      const apotheosis = first.apotheosis
        ? `${first.apotheosis.band}:${first.apotheosis.result}:${first.apotheosis.godPaid ? 'godPaid' : 'alone'}`
        : undefined;
      const ordeal = first.ordeal ? `${first.ordeal.outcome}:${first.ordeal.hand}` : undefined;
      emitTrace({
        tick: state.tick,
        category: 'twilight.first_lines',
        firstId: first.id,
        fate: first.fate,
        ...(apotheosis ? { apotheosis } : {}),
        ...(ordeal ? { ordeal } : {}),
        summary: `twilight.first_lines: ${first.name} ${first.fate}; Apotheosis ${apotheosis ?? 'none'}; Ordeal ${ordeal ?? 'none'}`,
      });
    }
    return { ok: true, beats };
  } catch {
    return { ok: false, state: failTwilight(state, 'beats_threw') };
  }
}

/** The ceremony could not show: trace why and complete the Twilight, so the harvest opens. */
export function failTwilight(state: GameState, cause: 'beats_threw' | 'mount_failed'): GameState {
  emitTrace({
    tick: state.tick,
    category: 'twilight.fallback',
    cause,
    summary: `twilight.fallback: ${cause} — the age goes straight to the harvest`,
  });
  return completeTwilight(state);
}
