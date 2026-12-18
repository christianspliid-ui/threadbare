/**
 * selectSubjectPage — what the Inspector renders for any subject the router opens
 * (THR-1822 § D7; THR-1876 § D5, § D7).
 *
 * One exhaustive dispatch over every `WorldRefKind`, content refs and graph event nodes.
 * Every page shares a header, an Act row where cards can target the subject, a body that
 * is **the page-layout table's rows** (never a body hand-built here — iterating a page is
 * editing `DETAIL_PAGE_REGISTRY`), and Connections last. The land page adds *In this land*.
 *
 * The body carries each row's `visibleAt` and `tab`; this selector never drops a section by
 * width — the Inspector filters by its size.
 */
import { displayTradeLabel } from '../../firstTrade';
import type { AnyRef, ContentRef } from '../../../types/contentRef';
import { isContentRef } from '../../../types/contentRef';
import type { WorldRef, WorldRefKind } from '../../../types/worldRef';
import { parseHexRefId } from '../../../types/worldRef';
import type { GameState } from '../../../types/gameState';
import type { GraphNode } from '../../../types/graph';
import type { TerrainType } from '../../../types';
import type { Section } from '../../../types/detailPage';
import type { SectionResolverContext } from '../../detailPageResolvers';
import type { RealmProjection } from '../../realmProjection';
import type { WorldGraph } from '../../graph';
import { generateDetailPage, generateGodPage, generateLandPage, generateRecordPage, subtitleForNode, composeSections } from '../../detailPageGenerator';
import { resolveToParentLocation, isPlaceNode } from '../../sublocationShape';
import { isArmyGroupNode } from '../../groupShape';
import { getFamiliarity, getKnowledgeLevel } from '../../familiarity';
import { dominionSheetVM } from '../../dominionViewModels';
import { hexKey as toHexKey } from '../../hexActorIndex';
import { getHexRegionData } from '../../hexRegion';
import { resolveContentEntry } from '../../contentEntryResolver';
import { SURFACE_BY_CONTENT_KIND } from '../../../data/surface-registry';
import { INSPECTOR_WORDS, positionalDangerWord } from '../../../data/view-content';
import { echoLineageLine } from '../../../data/account-content';
import type { ViewSelector } from '../readView';
import { readView } from '../readView';
import { buildConnections, containmentRows, type ConnectionSubject } from '../connections';
import { buildLandIndex } from '../landIndex';
import { hexContentsSelector } from '../hexContents';
import { buildActOn, type ActOnTarget } from './actOn';
import { landNameFor } from './landName';
import { biomeParagraphs, landHexSeed } from './landProse';
import { proseMarkupToHtml, tileAt } from './pageResolvers';
import { pickConceptArt } from '../../../data/concept-art-assets';
import { getOwnLocationConceptArtUrl } from '../../../data/location-concept-art';
import { attachmentDetailFromNode } from '../../attachmentTemplateDetail';
import { humanizeKeySegment } from '../../aftermathWords';
import { ATTACHMENT_TIER_NAMES } from '../../../types/attachments';
import { REALM_FACTION_CLASS, REALM_HEADWORD } from '../../../data/realm-content';
import { avatarGodTitleLine } from '../../../data/avatar-framing';
import { ascendantPortraitSrc } from './godSheet';
import { ICON_CLASSES, ICON_FOR_WORLD_REF_KIND, iconForKey, iconForSublocation } from '../../../data/icons/conceptIcons';
import type { IconName } from '../../../data/icons/iconRegistry';
import type { LocationSubtype } from '../../../types';
import type {
  ContentCardVM,
  GenericSubjectPageVM,
  LandPageVM,
  StateChipVM,
  SubjectHeaderVM,
  SubjectPageVM,
  WhereRowVM,
} from './subjectTypes';
import type { RefRow } from '../types';
import { CONNECTIONS_DOCKED_FOLD_AFTER } from '../viewConstants';

/** What the Inspector can hold: any ref, or a graph event node (which has no WorldRef). */
export type InspectorSubject = AnyRef | { kind: 'event-node'; id: string; name?: string };

/** A stable key for a subject: `agent:npc_98`, `hex:12,7`, `event-node:evt_3`. */
export function subjectKeyOf(subject: InspectorSubject): string {
  return `${subject.kind}:${subject.id}`;
}

/** Kinds whose card opens wide (THR-1827 call 12 — factions and past events). */
const OPENS_WIDE: ReadonlySet<string> = new Set<WorldRefKind | 'event-node'>(['faction', 'encounter', 'journey', 'receipt', 'event-node']);

function header(partial: Partial<SubjectHeaderVM> & Pick<SubjectHeaderVM, 'name' | 'kindLabel' | 'visual'>): SubjectHeaderVM {
  return {
    ref: null,
    epithet: null,
    mortalShape: null,
    whereLine: [],
    standing: [],
    doingLine: null,
    lede: null,
    mapLocated: false,
    hexKey: null,
    opensWide: false,
    follow: false,
    ...partial,
  };
}

function sentenceCase(word: string): string {
  return word.length > 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word;
}

function missingPage(subject: InspectorSubject | null): GenericSubjectPageVM {
  const key = subject ? subjectKeyOf(subject) : 'missing:';
  return {
    pageKind: 'missing',
    subjectKey: key,
    layoutKind: 'record',
    header: header({ name: INSPECTOR_WORDS.missingName, kindLabel: INSPECTOR_WORDS.missingLine, visual: { kind: 'missing', id: key, portraitGate: 'shown' } }),
    actOn: null,
    body: [{ kind: 'prose', typeId: 'unknown_stub', label: 'What we know', gold: false, tier: 'routine', source: 'missingPage', prose: INSPECTOR_WORDS.missingLine.charAt(0).toUpperCase() + INSPECTOR_WORDS.missingLine.slice(1) + '.' }],
    connections: { title: 'Connections', groups: [] },
  };
}

/** The Dominion band word as a standing chip, when the read answers for this object. */
function dominionChip(state: GameState, id: string): StateChipVM[] {
  const vm = dominionSheetVM(state.graph, state.ascendantId, id, state.controlEffects);
  return vm ? [{ label: vm.word, tooltipId: vm.tooltipId }] : [];
}

function hexOfNode(graph: WorldGraph, node: GraphNode): string | null {
  let place: GraphNode | undefined = node;
  if (node.type !== 'location') {
    const at = graph.getOutgoingEdges(node.id, 'located_at')[0];
    place = at ? graph.getNode(at.target) : undefined;
  }
  const loc = place ? resolveToParentLocation(graph, place) : undefined;
  const col = loc?.properties.hexCol as number | undefined;
  const row = loc?.properties.hexRow as number | undefined;
  return col != null && row != null ? toHexKey(col, row) : null;
}

/**
 * A where chip's carved idea (THR-2097, rule R2): a place within a place reads its own type
 * (else its parent's shape), a place its subtype, anything else its kind. Unknown keys draw
 * the fallback mark and warn once (`iconForKey`).
 */
function whereIcon(graph: WorldGraph, ref: WorldRef): IconName {
  const node = graph.getNode(ref.id);
  if (node && isPlaceNode(node)) {
    const parent = resolveToParentLocation(graph, node);
    const typeId = typeof node.properties.sublocationTypeId === 'string' ? node.properties.sublocationTypeId : '';
    return iconForSublocation(typeId, parent?.properties.locationSubtype as LocationSubtype | undefined);
  }
  if (node && ref.kind === 'location' && typeof node.properties.locationSubtype === 'string') {
    return iconForKey(ICON_CLASSES.place, node.properties.locationSubtype);
  }
  return ICON_FOR_WORLD_REF_KIND[ref.kind] ?? 'fallback';
}

function whereOf(state: GameState, node: GraphNode): WhereRowVM[] {
  const graph = state.graph;
  const dress = (rows: RefRow[]): WhereRowVM[] => rows.map(r => ({ ref: r.ref, name: r.name, icon: whereIcon(graph, r.ref) }));
  if (node.type === 'location') return dress(containmentRows(graph, state, node, false));
  // An unborne artifact has no `located_at`; it lies at its place (THR-2030).
  const at = graph.getOutgoingEdges(node.id, 'located_at')[0]
    ?? (node.type === 'artifact' || node.type === 'artifact_legendary' ? graph.getOutgoingEdges(node.id, 'lies_at')[0] : undefined);
  return dress(containmentRows(graph, state, at ? graph.getNode(at.target) : undefined, true));
}

/** The place subtypes whose own art leads their header over the landscape (THR-2098) — the lair, as on the land page. */
const PLACE_OWN_ART_SUBTYPES: ReadonlySet<string> = new Set(['lair', 'cleared_lair']);

/**
 * A town's header art (THR-2098, rule R1; plan decision 1): a lair's own art wins, as on the
 * land page; otherwise the place's tile terrain, so the resolver's `location` branch picks
 * the landscape. No hex or no tile ⇒ nothing, and the header draws the glyph tile (Law 4).
 */
export function placeArt(state: GameState, node: GraphNode): Pick<SubjectHeaderVM['visual'], 'src' | 'terrain'> {
  // Only a lair's own art beats the land: a town's subtype plate is a generic town, while
  // its landscape is its own country (plan decision 1).
  const subtype = node.properties.locationSubtype as string | undefined;
  const own = subtype && PLACE_OWN_ART_SUBTYPES.has(subtype) ? getOwnLocationConceptArtUrl(subtype) : null;
  if (own) return { src: own };
  const col = node.properties.hexCol;
  const row = node.properties.hexRow;
  if (typeof col !== 'number' || typeof row !== 'number') return {};
  const terrain = tileAt(state, col, row)?.terrain;
  return terrain ? { terrain } : {};
}

/** The body for a graph page kind, from the table, with the god as the protagonist. */
/**
 * THR-1911 — what only GameView holds, passed into the compose context when the Inspector
 * runs in the game (S2a's input note): the notices a badge click just revealed, and the
 * realm projection so a person's allegiance row names the Realm. Absent in the lab.
 */
export interface SubjectPageExtras {
  revealedNotices?: SectionResolverContext['revealedNotices'];
  realmProjection?: RealmProjection | null;
  /** THR-1928: the session runtime (set by `buildSubjectPage` from its own argument). */
  runtime?: SectionResolverContext['runtime'];
}

function graphBody(state: GameState, nodeId: string, pageKind: Parameters<typeof generateDetailPage>[0]['pageKind'], extras: SubjectPageExtras = {}): Section[] {
  // `generateDetailPage` keeps its legacy signature and cache; the Inspector's body reads
  // the same rows through the shared composer with the state in context, so state rows
  // (the Dominion row) resolve.
  return composeSections(pageKind, {
    nodeId,
    pageKind,
    graph: state.graph,
    seed: state.seed,
    tick: state.tick,
    protagonistId: state.ascendantId,
    state,
    ...(extras.revealedNotices ? { revealedNotices: extras.revealedNotices } : {}),
    ...(extras.realmProjection ? { realmProjection: extras.realmProjection } : {}),
    ...(extras.runtime ? { runtime: extras.runtime } : {}),
  });
}

function graphPage(state: GameState, ref: WorldRef, node: GraphNode, extras: SubjectPageExtras = {}): GenericSubjectPageVM {
  const graph = state.graph;
  const actorType = node.properties.actorType;
  const key = subjectKeyOf(ref);
  const hk = hexOfNode(graph, node);
  const base = {
    subjectKey: key,
    header: header({
      ref,
      name: node.name,
      kindLabel: 'Thing',
      // THR-1843 — an heir of an earlier world's line reads it under their name.
      ...(typeof node.properties.echoLineageOf === 'string' ? { epithet: echoLineageLine(node.properties.echoLineageOf) } : {}),
      visual: { kind: ref.kind, id: node.id, portraitGate: 'shown' },
      whereLine: whereOf(state, node),
      mapLocated: hk !== null,
      hexKey: hk,
      opensWide: OPENS_WIDE.has(ref.kind),
    }),
  };

  // The god's own sheet is an `agent` ref whose actor is the ascendant (§ D1).
  if (node.id === state.ascendantId) return godPage(state, ref);

  if (node.type === 'actor' && actorType === 'faction') {
    return {
      ...base,
      pageKind: 'faction',
      layoutKind: 'faction',
      // A Realm reads as a Realm, never its stored `political` type (THR-1155; parity with the sheet, THR-1910).
      header: { ...base.header, kindLabel: node.properties.factionClass === REALM_FACTION_CLASS ? REALM_HEADWORD : sentenceCase(subtitleForNode(node, 'faction')), standing: dominionChip(state, node.id) },
      // THR-1911: a faction's cards, dealt as FactionSheet's drawer dealt them (the non-agent hand).
      actOn: buildActOn(state, { kind: 'faction', id: node.id }, node.name),
      body: graphBody(state, node.id, 'faction', extras),
      connections: buildConnections(graph, state, { cls: 'faction', id: node.id }),
    };
  }
  if (node.type === 'actor' && (actorType === 'group' || isArmyGroupNode(node))) {
    return {
      ...base,
      pageKind: 'army',
      layoutKind: 'group',
      header: { ...base.header, kindLabel: sentenceCase(subtitleForNode(node, 'group')), follow: true },
      actOn: null,
      body: graphBody(state, node.id, 'group', extras),
      connections: buildConnections(graph, state, { cls: 'army', id: node.id }),
    };
  }
  if (node.type === 'actor') {
    // Fail-soft: a state without its familiarity map (a fixture, an old save) reads a stranger.
    const fam = state.familiarityMap;
    const level = getKnowledgeLevel(fam && typeof fam.get === 'function' ? getFamiliarity(fam, node.id) : 0);
    const thread = graph.getOutgoingEdges(state.ascendantId, 'thread').find(e => e.target === node.id);
    // The player's own avatar reads as their mortal shape (THR-1990), as the retired sheet
    // did (THR-1609): the god knows it whole, so no knowledge chip and no silhouette, and
    // it wears the origin portrait. The archetype title lives on GameView; an
    // identity-derived one repeats the divine name, so the hunger stands in.
    const isAvatar = graph.getIncomingEdges(state.ascendantId, 'avatar_of').some(e => e.source === node.id);
    const identity = state.ascendantIdentity;
    const mortalShape = isAvatar
      ? { godTitleLine: avatarGodTitleLine(identity?.divineName, undefined, identity?.hungerName) }
      : null;
    const standing: StateChipVM[] = [];
    // THR-2097: The First's chip moves onto the portrait as the Your First badge (rule R1).
    const isFirst = thread?.properties.courtPosition === 'the_first';
    const firstOf = isFirst
      ? { godName: identity?.divineName ?? graph.getNode(state.ascendantId)?.name ?? '', godPortraitSrc: ascendantPortraitSrc(state) }
      : undefined;
    // Docked still says it as a chip; the wide header draws the badge and drops this chip.
    if (isFirst) standing.push({ label: INSPECTOR_WORDS.factFirst.replace(/^your/, 'Your') });
    if (!isAvatar) standing.push({ label: sentenceCase(level), tooltipId: `knowledge.${level}` });
    standing.push(...dominionChip(state, node.id));
    // The trade word first (THR-1982), so the header and the sheet's trade row agree.
    const role = displayTradeLabel(node);
    return {
      ...base,
      pageKind: 'person',
      layoutKind: 'actor',
      header: {
        ...base.header,
        kindLabel: role || sentenceCase(subtitleForNode(node, 'actor')),
        mortalShape,
        visual: isAvatar
          ? { kind: ref.kind, id: node.id, portraitGate: 'shown', src: ascendantPortraitSrc(state) }
          : { kind: ref.kind, id: node.id, portraitGate: level === 'stranger' ? 'silhouette' : 'shown' },
        standing,
        ...(firstOf ? { firstOf } : {}),
        follow: true,
      },
      actOn: buildActOn(state, { kind: 'agent', id: node.id }, node.name),
      body: graphBody(state, node.id, 'actor', extras),
      connections: buildConnections(graph, state, { cls: 'person', id: node.id }),
    };
  }
  if (node.type === 'location' || node.type === 'region') {
    const target: ActOnTarget = isPlaceNode(node) ? { kind: 'sublocation', id: node.id } : { kind: 'location', id: node.id };
    return {
      ...base,
      pageKind: 'location',
      layoutKind: 'place',
      header: {
        ...base.header,
        ...(ref.kind === 'location' && !isPlaceNode(node) ? { visual: { ...base.header.visual, ...placeArt(state, node) } } : {}),
        kindLabel: node.type === 'region' ? 'Area' : sentenceCase(subtitleForNode(node, 'place')),
        standing: dominionChip(state, node.id),
      },
      actOn: node.type === 'region' ? null : buildActOn(state, target, node.name),
      body: graphBody(state, node.id, 'place', extras),
      connections: node.type === 'region' ? { title: 'Connections', groups: [] } : buildConnections(graph, state, { cls: 'location', id: node.id }),
    };
  }
  if (node.type === 'artifact' || node.type === 'artifact_legendary') {
    const rarity = node.type === 'artifact_legendary' ? [{ label: 'Legendary' }] : [];
    return {
      ...base,
      pageKind: 'artifact',
      layoutKind: 'item',
      header: { ...base.header, kindLabel: sentenceCase(subtitleForNode(node, 'item')), standing: [...rarity, ...dominionChip(state, node.id)] },
      actOn: buildActOn(state, { kind: 'artifact', id: node.id }, node.name),
      body: graphBody(state, node.id, 'item', extras),
      connections: buildConnections(graph, state, { cls: 'artifact', id: node.id }),
    };
  }
  return missingPage(ref);
}

function godPage(state: GameState, ref: WorldRef | null): GenericSubjectPageVM {
  const graph = state.graph;
  const node = graph.getNode(state.ascendantId);
  // The rail's identity reads (selectAscendantIdentityView) need GameView's archetype; the
  // god's page reads the same two words off the identity the god was created from.
  const identity = state.ascendantIdentity;
  const name = identity?.divineName ?? node?.name ?? 'Your god';
  const epithet = identity?.hungerName ?? null;
  const avatar = graph.getIncomingEdges(state.ascendantId, 'avatar_of')[0];
  const avatarNode = avatar ? graph.getNode(avatar.source) : undefined;
  return {
    pageKind: 'god',
    subjectKey: `agent:${state.ascendantId}`,
    layoutKind: 'god',
    header: header({
      ref,
      name,
      epithet,
      kindLabel: INSPECTOR_WORDS.godKind,
      visual: { kind: 'god', id: state.ascendantId, portraitGate: 'shown' },
      whereLine: avatarNode ? whereOf(state, avatarNode) : [],
    }),
    actOn: null,
    body: generateGodPage({ state }).sections,
    connections: buildConnections(graph, state, { cls: 'god', id: state.ascendantId }),
  };
}

/**
 * The land page's hero (THR-1876 § D10, THR-1916): a lair the land shows in *In this land*
 * gives its own art — a monster's den is the land's story; otherwise the terrain's
 * landscape, scored with the land's locations. No terrain ⇒ null, the designed fallback
 * tile (Law 4).
 */
export function landHeroArt(
  state: GameState,
  terrain: TerrainType | undefined,
  lairIds: readonly string[],
  locationIds: readonly string[],
): string | null {
  for (const id of lairIds) {
    const art = getOwnLocationConceptArtUrl(state.graph.getNode(id)?.properties.locationSubtype as string | undefined);
    if (art) return art;
  }
  if (!terrain) return null;
  const locations = locationIds.map(id => state.graph.getNode(id)).filter((n): n is GraphNode => !!n);
  return pickConceptArt(terrain, locations, null);
}

/**
 * 2026-12-16: the header's lede is the land prose's first sentence, so *The land* opened
 * by saying it again. The section starts after it.
 */
export function withoutLede<T extends { kind: string; typeId: string }>(sections: T[], lede: string | null): T[] {
  if (!lede) return sections;
  const said = proseMarkupToHtml(lede);
  return sections.map(sec => {
    if (sec.typeId !== 'the_land' || sec.kind !== 'prose') return sec;
    const prose = (sec as unknown as { prose: string }).prose;
    if (!prose.startsWith(said)) return sec;
    const rest = prose.slice(said.length).replace(/^\s+/, '');
    return rest ? { ...sec, prose: rest } : sec;
  });
}

function landPage(state: GameState, col: number, row: number, runtimeState: { runtime: Parameters<typeof readView>[0] }): LandPageVM {
  const key = toHexKey(col, row);
  const tile = tileAt(state, col, row);
  const name = landNameFor(state, col, row);
  const lede = tile ? (biomeParagraphs(tile.terrain, landHexSeed(state.seed, col, row))[0].split(/(?<=[.!?])\s/)[0] ?? null) : null;
  const standing: StateChipVM[] = [];
  if (tile) standing.push({ label: positionalDangerWord(tile.dangerLevel ?? 0), tooltipId: 'ui.land.danger' });
  const contents = readView(runtimeState.runtime, state, hexContentsSelector, { hexKey: key }, state.tiles);
  const inThisLand = buildLandIndex(contents, state);
  const holder = inThisLand.rows.find(r => r.id === 'holder');
  if (holder && holder.rows.length === 0) standing.push({ label: INSPECTOR_WORDS.heldByNoOne, tooltipId: 'ui.land.holder' });
  const region = tile?.regionId ? getHexRegionData(state.graph, tile.regionId) : null;
  // A land named after its Area ("Dust Hollows") is not also "At Dust Hollows".
  const whereLine: RefRow[] = region && region.regionName !== name ? [{ ref: { kind: 'area', id: region.regionId, name: region.regionName }, name: region.regionName }] : [];
  const subject: ConnectionSubject = { cls: 'land', col, row };
  return {
    pageKind: 'land',
    subjectKey: `hex:${key}`,
    layoutKind: 'land',
    header: header({
      ref: { kind: 'hex', id: key, name },
      name,
      kindLabel: INSPECTOR_WORDS.landKind,
      visual: { kind: 'land', id: key, portraitGate: 'shown', src: landHeroArt(state, tile?.terrain, contents.lairs.map(l => l.ref.id), contents.locations.map(l => l.ref.id)) },
      whereLine,
      standing,
      lede,
      mapLocated: true,
      hexKey: key,
    }),
    actOn: buildActOn(state, { kind: 'hex', col, row }, name, true),
    body: withoutLede(generateLandPage({ state, col, row }).sections, lede),
    connections: buildConnections(state.graph, state, subject),
    inThisLand,
  };
}

function contentPage(state: GameState, ref: ContentRef): ContentCardVM | GenericSubjectPageVM {
  let entry: ReturnType<typeof resolveContentEntry> = null;
  try {
    entry = resolveContentEntry(ref);
  } catch {
    entry = null;
  }
  if (!entry) return missingPage(ref);
  const row = SURFACE_BY_CONTENT_KIND[ref.kind];
  const body = composeSections('content', { nodeId: ref.id, pageKind: 'content', graph: state.graph, seed: state.seed, tick: state.tick, contentRef: ref, state });
  return {
    pageKind: 'content',
    subjectKey: subjectKeyOf(ref),
    layoutKind: 'content',
    header: header({ name: entry.name, kindLabel: sentenceCase(entry.kindWord), visual: { kind: 'content', id: ref.id, portraitGate: 'shown' } }),
    actOn: null,
    body,
    connections: { title: 'Connections', groups: [] },
    // The Codex keeps its own home; "Read in the Codex" renders only when the kind reaches it.
    codexEntryId: row?.sheet === 'codex' ? ref.id : null,
  };
}

/**
 * An attachment ref names a template — committed content (THR-1822 § D7), so it opens as a
 * content card. Its body is the table's `content` rows (THR-1910, S2b): what the template
 * says of itself, then the attachment sheet's effect, duration, trigger and source rows.
 * The header carries the tier and kind in words (the sheet printed the raw subcategory).
 */
function attachmentPage(state: GameState, ref: WorldRef): ContentCardVM | GenericSubjectPageVM {
  const node = state.graph.getNode(ref.id);
  if (!node) return missingPage(ref);
  const detail = attachmentDetailFromNode(node);
  const body = composeSections('content', { nodeId: node.id, pageKind: 'content', graph: state.graph, seed: state.seed, tick: state.tick, protagonistId: state.ascendantId, state });
  const kindWord = detail
    ? `${ATTACHMENT_TIER_NAMES[detail.tier] ?? ''} ${humanizeKeySegment(detail.subcategory)}`.trim()
    : ((node.properties.subcategory ?? node.properties.category) as string | undefined)?.replace(/[-_]+/g, ' ');
  return {
    pageKind: 'content',
    subjectKey: subjectKeyOf(ref),
    layoutKind: 'content',
    header: header({ ref, name: node.name, kindLabel: kindWord ? sentenceCase(kindWord.toLowerCase()) : INSPECTOR_WORDS.contentKind, visual: { kind: 'content', id: ref.id, portraitGate: 'shown' } }),
    actOn: null,
    body,
    connections: { title: 'Connections', groups: [] },
    codexEntryId: null,
  };
}

/**
 * A companion (a `companion` node, walking with its bearer through `accompanies`). S1 shows
 * who they are and whom they walk with; the person rows that suit a companion come with S2a.
 */
function companionPage(state: GameState, ref: WorldRef, node: GraphNode): GenericSubjectPageVM {
  const graph = state.graph;
  const bearerEdge = graph.getIncomingEdges(node.id, 'accompanies')[0];
  const bearer = bearerEdge ? graph.getNode(bearerEdge.source) : undefined;
  const text = node.properties.joinSentence as string | undefined;
  const body: Section[] = text
    ? [{ kind: 'prose', typeId: 'who_they_are', label: 'Who they are', gold: true, tier: 'routine', source: 'companionNode', prose: text }]
    : [];
  const profession = node.properties.profession as string | undefined;
  return {
    pageKind: 'person',
    subjectKey: subjectKeyOf(ref),
    layoutKind: 'actor',
    header: header({
      ref,
      name: node.name,
      kindLabel: profession ? sentenceCase(profession.replace(/[-_]+/g, ' ')) : INSPECTOR_WORDS.factCompanion,
      visual: { kind: 'companion', id: node.id, portraitGate: 'shown' },
      whereLine: bearer ? whereOf(state, bearer) : [],
      follow: true,
    }),
    actOn: null,
    body,
    connections: bearer
      ? {
          title: 'Connections',
          groups: [{
            id: 'who',
            label: 'Who',
            rows: [{ ref: { kind: 'agent', id: bearer.id, name: bearer.name }, name: bearer.name, fact: INSPECTOR_WORDS.factCompanion, mapLocated: false, hexKey: null, staleFact: null }],
            total: 1,
            foldAfter: CONNECTIONS_DOCKED_FOLD_AFTER,
          }],
        }
      : { title: 'Connections', groups: [] },
  };
}

function recordPage(state: GameState, ref: WorldRef): GenericSubjectPageVM {
  const record = { kind: ref.kind as 'encounter' | 'journey' | 'receipt', id: ref.id, name: ref.name };
  const chapter = record.kind === 'encounter' ? (state.chapterArchive ?? []).find(c => c.actionId === ref.id) : undefined;
  const receipt = record.kind === 'receipt' ? (state.playerActionReceipts ?? []).find(r => r.id === ref.id) : undefined;
  const name = chapter?.templateName ?? receipt?.templateName ?? ref.name ?? INSPECTOR_WORDS.recordUnnamed;
  const eventNodeId = chapter?.eventNodeId && state.graph.getNode(chapter.eventNodeId) ? chapter.eventNodeId : undefined;
  return {
    pageKind: 'record',
    subjectKey: subjectKeyOf(ref),
    layoutKind: 'record',
    header: header({ ref, name, kindLabel: INSPECTOR_WORDS.recordKind, visual: { kind: 'record', id: ref.id, portraitGate: 'shown' }, opensWide: true }),
    actOn: null,
    body: generateRecordPage({ state, record }).sections,
    connections: eventNodeId ? buildConnections(state.graph, state, { cls: 'record', id: eventNodeId }) : { title: 'Connections', groups: [] },
  };
}

function eventNodePage(state: GameState, id: string): GenericSubjectPageVM {
  const node = state.graph.getNode(id);
  if (!node || node.type !== 'event') return missingPage({ kind: 'event-node', id });
  return {
    pageKind: 'record',
    subjectKey: `event-node:${id}`,
    layoutKind: 'event',
    // An encounter step's node name carries "(step N)"; the record is named by the template it stores.
    header: header({ name: (node.properties.templateName as string | undefined) ?? node.name, kindLabel: INSPECTOR_WORDS.recordKind, visual: { kind: 'record', id, portraitGate: 'shown' }, opensWide: true }),
    actOn: null,
    body: generateRecordPage({ state, eventNodeId: id }).sections,
    connections: buildConnections(state.graph, state, { cls: 'record', id }),
  };
}

/**
 * The one dispatcher. Exhaustive over `WorldRefKind` (a new kind is a compile error here),
 * content refs and graph event nodes. A gone or mismatched subject is the missing page.
 */
export function buildSubjectPage(state: GameState, subject: InspectorSubject, runtime: Parameters<typeof readView>[0] = null, extras: SubjectPageExtras = {}): SubjectPageVM {
  if (subject.kind === 'event-node') return eventNodePage(state, subject.id);
  if (isContentRef(subject as AnyRef)) return contentPage(state, subject as ContentRef);
  const ref = subject as WorldRef;
  const graph = state.graph;
  switch (ref.kind) {
    case 'hex': {
      const at = parseHexRefId(ref.id);
      return at && tileAt(state, at.col, at.row) ? landPage(state, at.col, at.row, { runtime }) : missingPage(ref);
    }
    case 'agent':
    case 'companion':
    case 'faction':
    case 'army':
    case 'location':
    case 'sublocation':
    case 'area':
    case 'artifact': {
      const node = graph.getNode(ref.id);
      if (!node) return missingPage(ref);
      if (node.type === 'companion') return companionPage(state, ref, node);
      // A Place is a Location node carrying `parentLocationId` — one page class for both tiers.
      if ((ref.kind === 'location' || ref.kind === 'sublocation') && node.type !== 'location') return missingPage(ref);
      const withRuntime = runtime && !extras.runtime ? { ...extras, runtime } : extras;
      if (ref.kind === 'sublocation' && !isPlaceNode(node)) return graphPage(state, { ...ref, kind: 'location' }, node, withRuntime);
      return graphPage(state, ref, node, withRuntime);
    }
    case 'attachment':
      return attachmentPage(state, ref);
    case 'encounter': {
      // A resolved encounter's id may name its graph event node (Connections' story rows):
      // with no chapter under that id, the event node is the record.
      const chapter = (state.chapterArchive ?? []).some(c => c.actionId === ref.id);
      if (!chapter && graph.getNode(ref.id)?.type === 'event') return eventNodePage(state, ref.id);
      return recordPage(state, ref);
    }
    case 'journey':
    case 'receipt':
      return recordPage(state, ref);
  }
}

export interface SubjectPageArgs {
  subject: InspectorSubject;
}

/** The registered selector (`__DEBUG.getView('subjectPage', { subject })`). World-keyed. */
export const subjectPageSelector: ViewSelector<SubjectPageArgs, SubjectPageVM> = {
  id: 'subjectPage',
  invalidation: 'world',
  key: (args) => (args?.subject ? subjectKeyOf(args.subject) : 'missing:'),
  fallback: (args) => missingPage(args?.subject ?? null),
  build(ctx, args) {
    // Fail-soft: no subject is the missing page, never a throw.
    return args?.subject ? buildSubjectPage(ctx.state, args.subject, ctx.runtime) : missingPage(null);
  },
};
