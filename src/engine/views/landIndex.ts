/**
 * *In this land* — the land page's index of what the hex holds (THR-1822 § D9; THR-1827
 * call 17; THR-1876 § D7.3).
 *
 * Built from `hexContents` (one answer to "what is on this hex"). `People` and `Holder`
 * always render, with their empty lines; `Lair`, `Ruins`, `Halls`, `Resources` and
 * `Covenants` render only when present. Never folded by count (THR-1820).
 * Rows pass `knowledgeFilterFor(ctx, 'landIndex')` — OPEN today (THR-1822 § D5).
 */
import { displayTradeLabel } from '../firstTrade';
import type { GameState } from '../../types/gameState';
import type { WorldGraph } from '../graph';
import { getLocationHolder } from '../realmHolder';
import { RESOURCE_DEFINITIONS } from '../../data/resource-content';
import { getAbundanceLabel } from '../../types/resource';
import {
  IN_THIS_LAND_TITLE,
  LAND_INDEX_ALWAYS_ROWS,
  LAND_INDEX_EMPTY_LINES,
  LAND_INDEX_LABELS,
  LAND_INDEX_WHEN_PRESENT_ROWS,
  type LandIndexRowId,
} from '../../data/view-content';
import type { HexContentsVM } from './hexContents';
import type { RefRow } from './types';
import type { LandIndexRowVM, LandIndexVM, LinkRowVM } from './subjects/subjectTypes';
import { selectCovenantRows } from './subjects/godSheet';
import { buildLairMonsterCardModel } from './stage/buildLairMonsterCardModel';
import { LAIR_MONSTER_WORDS } from '../../data/subject-sheet-words';
import { subtitleForNode } from '../detailPageGenerator';
import { WAYPOINT_SUBTYPE } from './hexPlaceHover';

function sentenceCase(word: string): string {
  return word.length > 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word;
}

function linkRow(row: RefRow, hexKey: string, fact = ''): LinkRowVM {
  return { ref: row.ref, name: row.name, fact, mapLocated: true, hexKey, staleFact: null };
}

/** The work a person does, as the player reads it — the trade word first (THR-1982). */
function roleOf(graph: WorldGraph, id: string): string {
  return displayTradeLabel(graph.getNode(id));
}

/**
 * The lair's monster as a row under its lair (THR-1992): the monster's name links, and its
 * fact is the lair card's clock word — "untouched", "half-broken", "slain by Vara". The
 * same `buildLairMonsterCardModel` the lair's place page reads. No monster → no row.
 */
function lairMonsterRow(state: GameState, lairId: string, hexKey: string): LinkRowVM | null {
  let model: ReturnType<typeof buildLairMonsterCardModel> = null;
  try {
    model = buildLairMonsterCardModel(state.graph, lairId, state.tick, state.ascendantId ?? '');
  } catch {
    return null;
  }
  const m = model?.monster;
  if (!m) return null;
  const fact = m.slainBy ? `${m.clock.word} ${LAIR_MONSTER_WORDS.slainByLead} ${m.slainBy}` : m.clock.word;
  return linkRow({ ref: { kind: 'agent', id: m.id, name: m.name }, name: m.name }, hexKey, fact);
}

/** The rows of each kind, before the always / when-present rule. */
function rowsFor(id: LandIndexRowId, contents: HexContentsVM, state: GameState): LinkRowVM[] {
  const graph = state.graph;
  const key = contents.hexKey;
  switch (id) {
    case 'places': {
      // 2026-12-16: the hex's own places, first — a city's hex never named the city. A lair
      // or a ruin has its own row; a movement waypoint is no place to a player.
      const listed = new Set([...contents.lairs, ...contents.ruins].map(r => r.ref.id));
      return contents.locations.flatMap(l => {
        const node = graph.getNode(l.ref.id);
        if (!node || listed.has(l.ref.id) || node.properties.discovered === false) return [];
        if (node.properties.locationSubtype === WAYPOINT_SUBTYPE) return [];
        return [linkRow(l, key, sentenceCase(subtitleForNode(node, 'place')))];
      });
    }
    case 'people':
      return contents.people.map(p => linkRow(p, key, roleOf(graph, p.ref.id)));
    case 'holder': {
      const seen = new Set<string>();
      const out: LinkRowVM[] = [];
      for (const loc of contents.locations) {
        const holder = getLocationHolder(graph, loc.ref.id);
        if (!holder || seen.has(holder.id)) continue;
        seen.add(holder.id);
        out.push(linkRow({ ref: { kind: 'faction', id: holder.id }, name: holder.name }, key, loc.name));
      }
      return out;
    }
    case 'lair':
      return contents.lairs.flatMap(l => {
        const monster = lairMonsterRow(state, l.ref.id, key);
        return monster ? [linkRow(l, key), monster] : [linkRow(l, key)];
      });
    case 'ruins':
      return contents.ruins.map(r => linkRow(r, key));
    case 'halls':
      return contents.halls.map(h => linkRow(h, key, h.hallAt));
    case 'resources':
      return contents.resources
        .filter(r => r.at)
        .map(r => linkRow(
          { ref: r.at!.ref, name: RESOURCE_DEFINITIONS[r.type]?.name ?? r.type.replace(/_/g, ' ') },
          key,
          getAbundanceLabel(r.quantity),
        ));
    case 'covenants': {
      const ids = new Set(contents.covenants.map(c => c.effectId));
      return selectCovenantRows(state)
        .filter(c => ids.has(c.effectId))
        .map(c => linkRow({ ref: { kind: 'hex', id: key, name: c.target }, name: c.title }, key, c.upkeepLine));
    }
  }
}

export function buildLandIndex(contents: HexContentsVM, state: GameState): LandIndexVM {
  const rows: LandIndexRowVM[] = [];
  const places = rowsFor('places', contents, state);
  if (places.length > 0) rows.push({ id: 'places', label: LAND_INDEX_LABELS.places, rows: places, emptyLine: null });
  for (const id of LAND_INDEX_ALWAYS_ROWS) {
    const r = rowsFor(id, contents, state);
    rows.push({ id, label: LAND_INDEX_LABELS[id], rows: r, emptyLine: r.length === 0 ? LAND_INDEX_EMPTY_LINES[id] : null });
  }
  for (const id of LAND_INDEX_WHEN_PRESENT_ROWS) {
    if (id === 'places') continue;
    const r = rowsFor(id, contents, state);
    if (r.length > 0) rows.push({ id, label: LAND_INDEX_LABELS[id], rows: r, emptyLine: null });
  }
  return { hexKey: contents.hexKey, title: IN_THIS_LAND_TITLE, rows };
}
