/**
 * StyleGuide — visual component reference.
 *
 * Route: ?view=styleguide
 * Renders all shared primitives with sample data so agents and developers
 * can see what each component looks like without guessing from prop signatures.
 * No game state dependency — all sample data is hardcoded.
 */

import { useState, useMemo, useRef, useEffect } from 'react';
import { Button } from '../shared/Button';
import { IconButton } from '../shared/IconButton';
import { Card } from '../shared/Card';
import { ListRow } from '../shared/ListRow';
import { Modal, modalPanelStyle } from '../shared/Modal';
import { SheetColumns, SheetLayoutContext } from '../shared/SheetColumns';
import { DIALOG_SIZES, type DialogSize } from '../shared/dialogSize';
import { Overlay, type OverlayBackdrop } from '../shared/Overlay';
import { Panel } from '../shared/Panel';
import { Stage } from '../Game/stage/Stage';
import { StageSubjectPortrait } from '../Game/stage/StageSubjectPortrait';
import { StageLabelIcon } from '../Game/stage/StageLabelIcon';
import { GameScreenStateProvider, useGameScreenStore } from '../Game/frame/GameScreenState';
import type { StageVM } from '../../engine/views/stage/stageView';
import { STAGE_WORDS } from '../../data/view-content';
import { Icon, type IconSize } from '../shared/Icon';
import { Chip, type ChipStateTint } from '../shared/Chip';
import { Tabs } from '../shared/Tabs';
import { ICON_CREDITS, ICON_REGISTRY, type IconName } from '../../data/icons/iconRegistry';
import { RefRouterProvider } from '../../contexts/RefRouterContext';
import type { RefRouter } from '../../hooks/useRefRouter';
import type { AnyRef } from '../../types/contentRef';
import { Z_BAND, type OverlayBand } from '../shared/zBands';
import { getEscapeLayers, type EscapeLayerReading } from '../shared/useEscapeLayer';
import { glowShadow } from '../shared/sphereTint';
import { dialogContextClass, type DialogContext } from '../shared/dialogContext';
import { FRAME_TOKENS_PX, TYPE_SCALE_REM, layoutTierFor, remToPx, rootFontPx } from '../shared/layoutContract';
import { Medallion } from '../shared/Medallion';
import { BondStrip } from '../shared/BondStrip';
import { RowPicture } from '../shared/RowPicture';
import { ListHeadingIcon } from '../shared/ListHeadingIcon';
import { resolveEntityVisual as resolveSampleVisual } from '../../engine/views/entityVisualResolver';
import { QuietSlot } from '../shared/QuietSlot';
import { dialogHeadingIcon } from '../../data/view-content';
import { FlavorQuote } from '../shared/FlavorQuote';
import { RevealCard } from '../shared/RevealCard';
import { REVEAL_CATEGORY_TITLES, REVEAL_KINDS, pickFallbackFlavor } from '../../data/reveal-content';
import { Tooltip } from '../shared/Tooltip';
import { Dropdown } from '../shared/Dropdown';
import { ProgressBar } from '../shared/ProgressBar';
import { StepDots } from '../shared/StepDots';
import { FIGHT_CLOCK_PIP_SIZE } from '../../data/fight-screen-content';
import { RarityBadge } from '../shared/RarityBadge';
import { RarityBorderBox } from '../shared/RarityBorderBox';
import { SphereIcon } from '../shared/SphereIcon';
import { CardKeywordChip } from '../shared/CardKeywordChip';
import { CardFace, type CardFaceModel } from '../shared/CardFace';
import { CostPips, OddsPips } from '../shared/OddsPips';
import { ChanceWedge } from '../shared/ChanceWedge';
import { FateNeedle } from '../shared/FateNeedle';
import type { StepFateView } from '../../engine/views/stage/types';

/** One sample roll per way fate can land, for the style guide. */
const FATE_NEEDLE_SAMPLES: ReadonlyArray<{ label: string; fate: StepFateView }> = [
  { label: 'Held', fate: { roll: 31, probability: 0.67, cardFreeProbability: 0.55, outcome: 'success' } },
  { label: 'Your card turned it', fate: { roll: 60, probability: 0.67, cardFreeProbability: 0.55, outcome: 'success', cardSwing: 'turned' } },
  { label: 'By a hair', fate: { roll: 65, probability: 0.67, outcome: 'near_miss' } },
  { label: 'Held at a price', fate: { roll: 80, probability: 0.5, outcome: 'success_at_cost' } },
  { label: 'Broke', fate: { roll: 84, probability: 0.67, cardFreeProbability: 0.55, outcome: 'failure' } },
  { label: 'Your card cost it', fate: { roll: 50, probability: 0.4, cardFreeProbability: 0.55, outcome: 'failure', cardSwing: 'cost' } },
  { label: 'Brilliance', fate: { roll: 22, probability: 0.67, outcome: 'critical_success' } },
  { label: 'Disaster', fate: { roll: 88, probability: 0.67, outcome: 'critical_failure' } },
];

function FateNeedleGallery() {
  const [round, setRound] = useState(0);
  return (
    <div>
      <button type="button" onClick={() => setRound((r) => r + 1)} style={{ marginBottom: '0.75rem' }}>Replay</button>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '24px' }}>
        {FATE_NEEDLE_SAMPLES.map(({ label, fate }) => (
          <div key={`${label}-${round}`} data-testid="fate-needle-sample" style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 220, minHeight: 72 }}>
            <FateNeedle fate={fate} />
            <span style={{ fontSize: 'var(--text-xs)' }}>{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
import { FORECAST_TIER_COLORS } from '../shared/CardFace';
import { FORECAST_TIER_LADDER, FORECAST_TIER_WORDS, FORECAST_TIER_CHANCE_WORDS } from '../../data/nudge-stage-content';
import { DeltaCluster } from '../shared/DeltaCluster';
import { FirstUseCaption, FirstUseCaptionZone } from '../shared/FirstUseCaption';
import {
  PIP_ODDS_TIERS,
  PIP_PENALTY_TIER,
  PIP_STEP_PERCENT,
} from '../../data/nudge-pip-vocabulary';
import { NUDGE_CARD_TYPE_ICON_NAMES } from '../../data/nudge-card-display';
import { NUDGE_CARD_TYPES } from '../../data/nudge-card-library';
import { RivalIcon } from '../shared/RivalIcon';
import { SectionHeading } from '../shared/SectionHeading';
import { AnimateMount } from '../shared/AnimateMount';
import { EntityVisual } from '../shared/EntityVisual';
import type { EntityVisualDescriptor } from '../shared/entityVisualResolver';
import { ENTITY_GRADIENT_COUNT, gradientIndexForId } from '../../data/entity-visual-fallbacks';
import { getMonsterPortraitUrl } from '../../data/portrait-assets';
import { MONSTER_FAMILIES, MONSTER_FAMILY_IDS } from '../../data/monster-families';
import { DomainCard } from '../shared/DomainCard';
import { ReachStanding } from '../shared/ReachStanding';
import { GameErrorBoundary } from '../shared/GameErrorBoundary';
import type { RarityTier } from '../../types/rarity';
import { SPHERE_NAMES } from '../../types/index';
import { ActivityIcon } from '../shared/ActivityIcon';
import type { ActivityKind } from '../shared/ActivityIcon';
import { ProgressBand } from '../shared/ProgressBand';
import { Divider } from '../shared/Divider';
import { EntityLink } from '../shared/EntityLink';
import { HeldByLine } from '../shared/HeldByLine';
import { HoverCard } from '../shared/HoverCard';
import { Section } from '../shared/Section';
import { CardActContext, type CardActHandlers } from '../shared/CardActStrip';
import { LeanBalance } from '../shared/LeanBalance';
import {
  type DetailPage,
  type CardActOffer,
  type Section as DetailPageSection,
} from '../../types/detailPage';
import { CulturePhoneticsInspector } from '../Game/debug/CulturePhoneticsInspector';
import { WorldGraph } from '../../engine/graph';
import { buildPhoneticSignature } from '../../engine/culturePhonetics';
import type { CultureIdentity } from '../../types/culture';
import { outOfRangeReason } from '../../data/action-card-display';
import { TARGET_ACTION_CONSTANTS } from '../../engine/targetActions';

// ─── Phonetic sample graph ───────────────────────────────────────────────────

function buildSamplePhoneticGraph(): WorldGraph {
  const graph = new WorldGraph();
  const makeId: (foundation: string, sphere: string) => CultureIdentity = (f, s) => ({
    foundationBias: f, veneratedSpheres: [s as any],
    primaryBiome: 'grasslands', preferredBiomes: ['grasslands'], toleratedBiomes: [],
    archetypeLabel: `${f} / ${s}`, demonym: f === 'chaos' ? 'Kaoru' : 'Thalven',
    homePlaceName: f === 'chaos' ? 'Kaorheim' : 'Thalvenar',
    socialStructure: 'Flat', accountability: 'Personal',
    behavioralKeywords: [], materialVocabulary: [], metaphorPalette: [],
    formativeTraitSeedIds: [], behavioralTraitSeedIds: [],
    reachPreferences: { iron: 0, gold: 0, shadow: 0, veil: 0, heart: 0, eye: 0, stone: 0, star: 0 },
  });
  const cultures = [
    { id: 'sample_chaos', name: 'The Storm Kin', foundation: 'chaos', sphere: 'force', seed: 42 },
    { id: 'sample_order', name: 'The Stonewarden Pact', foundation: 'order', sphere: 'matter', seed: 77 },
    { id: 'sample_light', name: 'Dawnchildren of the Veil', foundation: 'light', sphere: 'spirit', seed: 13 },
  ];
  for (const c of cultures) {
    const identity = makeId(c.foundation, c.sphere);
    const sig = buildPhoneticSignature(identity, c.seed, c.id);
    graph.addNode({
      id: c.id, type: 'culture', name: c.name,
      properties: { cultureIdentity: identity, culturePhoneticSignature: sig },
    });
  }
  return graph;
}

// ─── Layout constants ────────────────────────────────────────────────────────

const NAV_WIDTH = 200;
const CONTENT_MAX_WIDTH = 1200;
const SECTION_GAP = '3rem';

// ─── Section registry ────────────────────────────────────────────────────────

const SECTIONS = [
  { id: 'tokens', label: 'Design Tokens' },
  { id: 'radius-shadow', label: 'Tokens · Radius and shadow (THR-1821)' },
  { id: 'buttons', label: 'Button' },
  { id: 'iconbutton', label: 'IconButton' },
  { id: 'icon', label: 'Icon (THR-1885)' },
  { id: 'chip', label: 'Chip (THR-1885)' },
  { id: 'tabs', label: 'Tabs (THR-1885)' },
  { id: 'panel-card', label: 'Panel and Card (THR-1884)' },
  { id: 'listrow', label: 'ListRow' },
  { id: 'modal', label: 'Modal' },
  { id: 'dialog-sizes', label: 'Dialog sizes and SheetColumns (THR-1820)' },
  { id: 'overlay', label: 'Overlay (THR-1884)' },
  { id: 'stage', label: 'Stage frame (THR-1892)' },
  { id: 'dialog-contexts', label: 'Dialogue contexts (THR-1586)' },
  { id: 'medallion', label: 'Medallion (THR-799)' },
  { id: 'bondstrip', label: 'BondStrip (THR-2097)' },
  { id: 'rowpicture', label: 'RowPicture (THR-2103)' },
  { id: 'listheadingicon', label: 'ListHeadingIcon (THR-2103)' },
  { id: 'quietslot', label: 'QuietSlot (THR-2097)' },
  { id: 'modal-header-icon', label: 'Modal.Header icon (THR-2101)' },
  { id: 'flavorquote', label: 'FlavorQuote (THR-799)' },
  { id: 'revealcard', label: 'RevealCard (THR-799)' },
  { id: 'tooltip', label: 'Tooltip' },
  { id: 'dropdown', label: 'Dropdown' },
  { id: 'progressbar', label: 'ProgressBar' },
  { id: 'progressband', label: 'ProgressBand' },
  { id: 'divider', label: 'Divider' },
  { id: 'stepdots', label: 'StepDots' },
  { id: 'rarity', label: 'Rarity' },
  { id: 'spheres', label: 'SphereIcon' },
  { id: 'chance-wedge', label: 'ChanceWedge — odds of a step' },
  { id: 'fate-needle', label: 'FateNeedle — where fate landed' },
  { id: 'odds-pips', label: 'OddsPips / CostPips (THR-890)' },
  { id: 'delta-cluster', label: 'DeltaCluster (THR-1082)' },
  { id: 'first-use-caption', label: 'FirstUseCaption (THR-1986)' },
  { id: 'card-keyword-chip', label: 'CardKeywordChip (THR-890)' },
  { id: 'card-face', label: 'CardFace (THR-1002)' },
  { id: 'rivalicon', label: 'RivalIcon' },
  { id: 'sectionheading', label: 'SectionHeading' },
  { id: 'animatemount', label: 'AnimateMount' },
  { id: 'entity-link', label: 'EntityLink (THR-1298)' },
  { id: 'held-by-line', label: 'HeldByLine (THR-1155)' },
  { id: 'entity-visual', label: 'EntityVisual (THR-637)' },
  { id: 'domaincard', label: 'DomainCard' },
  { id: 'reachstanding', label: 'ReachStanding (THR-1724)' },
  { id: 'activityicon', label: 'ActivityIcon' },
  { id: 'detail-page', label: 'Section / HoverCard' },
  { id: 'culture-phonetics', label: 'CulturePhoneticsInspector' },
];

// ─── Detail-page sample data ──────────────────────────────────────────────────
// The section shapes and the hover card are what remain of the detail-page cluster
// since THR-1912 retired DetailModal and DetailBreadcrumb (the Inspector replaced
// them). These fixtures keep Law 29's "every shared primitive renders at
// ?view=styleguide with sample data".

const SAMPLE_DETAIL_TRAIL = ['Encounter', 'Captain Veiren'];

function sampleLean(optionIndex: number, direction: CardActOffer['direction'], reach: CardActOffer['reach'], sphere: string, cost: number, tip: CardActOffer['tip']): CardActOffer {
  return {
    optionIndex, direction, reach, sphere, cost, tip, blockedReason: null,
    road: { family: 'encounter', templateId: `sample.${optionIndex}`, targetId: null },
    label: `Lean ${direction} · ${reach[0].toUpperCase()}${reach.slice(1)}`,
    desc: `It may tip Kael. Costs ${cost} essence; Kael still chooses.`,
  };
}

/** THR-1928 — a sample Crossroads row: the act strip's styleguide entry (Law 29). */
const SAMPLE_CROSSROADS_SECTION: DetailPageSection = {
  kind: 'cards', typeId: 'crossroads', label: 'Next, Kael weighs', labelTooltipId: 'ui.crossroads', gold: false, tier: 'routine', source: 'styleguide',
  tiles: [
    { title: "The Oath-Breaker's Rite", kindWord: 'A chance', lines: ['Kael has heard the oath-breaker will be named at dusk.'], offers: [
      sampleLean(0, 'toward', 'iron', 'force', 2, 'full'), sampleLean(0, 'away', 'iron', 'force', 2, 'half'),
    ] },
    { title: 'Survey the ruin', kindWord: 'A work', lines: ['Choosing the stone.'], offers: [
      { ...sampleLean(1, 'toward', 'eye', 'energy', 3, 'slight'), blockedReason: 'Not enough Energy essence.' },
    ] },
    { title: 'The Healing Vigil', kindWord: 'A chance', lines: ['Kael was asked to sit with the sick.'], marked: true,
      heldWeight: { direction: 'toward', reach: 'heart', sphere: 'spirit', refund: 3, label: 'Your weight · Heart', desc: 'Your hand rests on Kael, toward The Healing Vigil.' } },
  ],
  act: { kind: 'crossroads', subjectId: 'sample', intro: [{ text: 'Kael is torn.', tooltipId: 'ui.crossroads.settledness' }] },
};
/** Every kind of weight: the eight Reaches with the sphere each is paid in. */
const SAMPLE_LEAN_REACHES: readonly [CardActOffer['reach'], string][] = [
  ['iron', 'force'], ['stone', 'matter'], ['eye', 'energy'], ['gold', 'life'], ['veil', 'mind'], ['heart', 'spirit'], ['star', 'time'], ['shadow', 'entropy'],
];
const SAMPLE_CARD_ACT_HANDLERS: CardActHandlers = { fire: () => ({ ok: true }), lift: () => ({ ok: true }) };

const SAMPLE_DETAIL_SECTIONS: DetailPageSection[] = [
  {
    kind: 'prose',
    label: 'How Seren regards you',
    gold: true,
    tier: 'notable',
    typeId: 'disposition_toward_her',
    source: 'styleguide.sample',
    prose:
      'She keeps the gate because someone must, and because the keeping is the only claim she has left on the city.',
  },
  {
    kind: 'chips',
    label: 'What holds her',
    gold: false,
    tier: 'routine',
    typeId: 'holds',
    source: 'styleguide.sample',
    chips: [
      { label: 'authority taut', sphere: 'order', sentiment: 'neutral' },
      { label: 'owed a debt', sphere: 'exchange', sentiment: 'negative', flavour: 'unpaid since the thaw' },
      { label: 'trusted by the watch', sphere: 'bond', sentiment: 'positive' },
    ],
  },
  {
    kind: 'event-card',
    label: 'When you last touched her thread',
    gold: false,
    tier: 'chronicle',
    typeId: 'last_touch',
    source: 'styleguide.sample',
    whenLabel: 'MANY TURNS AGO · THE IRON MARKET',
    prose: 'You leaned on the scales and she chose not to see it.',
    eventRef: { nodeId: 'styleguide-sample-event', pageKind: 'event' },
  },
  {
    kind: 'panel',
    label: 'Standing among the compacts',
    gold: false,
    tier: 'routine',
    typeId: 'standing',
    source: 'styleguide.sample',
    rows: [
      { left: 'The Ashen Compact', right: 'warm', sentiment: 'positive' },
      { left: 'The Gilded Table', right: 'cooling', sentiment: 'negative' },
      { left: 'The Watch', right: 'steady', sentiment: 'neutral' },
    ],
  },
  {
    kind: 'portrait',
    label: 'As she is seen',
    gold: false,
    tier: 'notable',
    typeId: 'portrait',
    source: 'styleguide.sample',
    portraitRef: { subject: 'Captain Veiren', sphere: 'order' },
    bodyProse: 'Grey at the temple, and unhurried about it.',
  },
  // THR-1876 — the panel additions: a row naming a world thing, a row that explains itself,
  // and a proportion drawn as a bar beside its word (never a numeral).
  {
    kind: 'panel',
    label: 'Facts, with links and bars',
    gold: false,
    tier: 'routine',
    typeId: 'facts_additions',
    source: 'styleguide.sample',
    rows: [
      { left: 'Sworn to', right: 'The Ashen Compact', ref: { kind: 'faction', id: 'styleguide-sample-faction' } },
      { left: 'Your hold', right: 'Held', tooltipId: 'ui.dominion.held' },
      { left: 'Standing', right: 'Warm', meter: 0.7 },
    ],
  },
  // THR-1876 — the links shape: what Connections and *In this land* render through.
  {
    kind: 'links',
    label: 'Links',
    gold: false,
    tier: 'routine',
    typeId: 'links_sample',
    source: 'styleguide.sample',
    rows: [],
    groups: [
      {
        label: 'Who',
        total: 2,
        rows: [
          { ref: { kind: 'agent', id: 'styleguide-sample-a' }, name: 'Shutash', fact: 'Priest · Congregation of the Spheres' },
          { ref: { kind: 'agent', id: 'styleguide-sample-b' }, name: 'Wulfram', fact: 'heir' },
        ],
      },
    ],
  },
  // THR-1876 — the cards shape: conditions, works and powers as small tiles.
  {
    kind: 'cards',
    label: 'Cards',
    gold: false,
    tier: 'routine',
    typeId: 'cards_sample',
    source: 'styleguide.sample',
    tiles: [
      { title: 'Fevered', kindWord: 'Condition', lines: ['Burns through the night.'], durationWord: 'for four days', meter: 0.4 },
      { title: 'The Bridge Toll', kindWord: 'Work', lines: ['Raising stone across the ford.'] },
      // THR-2182 — a reach tile: its place on the ladder, the ladder on hover.
      {
        title: 'Iron',
        kindWord: 'Reach',
        lines: ['Formidable'],
        subline: 'Middle of the ladder · next Fearsome',
        wordHover: { label: 'Formidable', desc: 'Iron, low to high: Meek, Trained, Formidable, Fearsome, Legendary.' },
        titleTooltipId: 'reach.iron',
      },
    ],
  },
];

const SAMPLE_DETAIL_PAGE: DetailPage = {
  kind: 'actor',
  nodeId: 'styleguide-sample-actor',
  trail: SAMPLE_DETAIL_TRAIL,
  kindLabel: 'ACTOR',
  displayName: 'Captain Veiren',
  subtitle: 'Gatekeeper of the Iron Market · sworn to Order',
  sphere: 'order',
  isShowcase: true,
  sections: SAMPLE_DETAIL_SECTIONS,
  hasFullSheet: true,
};

/**
 * HoverCard anchors to a live element and portals to `document.body`, so a styleguide
 * entry needs an anchor that exists in the DOM before the card renders — hence the
 * element ref and the toggle rather than a bare render.
 */
function SampleHoverCardLauncher() {
  const anchor = useRef<HTMLSpanElement | null>(null);
  const [shown, setShown] = useState(false);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
      <span ref={anchor} style={{ color: 'var(--accent-gold)', textDecoration: 'underline' }}>
        Kael Thornweaver
      </span>
      <Button variant="secondary" size="sm" onClick={() => setShown(v => !v)}>
        {shown ? 'Hide hover card' : 'Show hover card'}
      </Button>
      {shown && anchor.current && (
        <HoverCard page={SAMPLE_DETAIL_PAGE} anchorEl={anchor.current} />
      )}
    </div>
  );
}

// ─── Sample data ──────────────────────────────────────────────────────────────

const RARITY_TIERS: RarityTier[] = [1, 2, 3, 4];

// ─── Helpers ───────────────────────────────────────────────────────────────────

function Row({ children, gap = 12 }: { children: React.ReactNode; gap?: number }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: `${gap}px` }}>
      {children}
    </div>
  );
}

// ─── CardFace sample models (THR-1002) ─────────────────────────────
// Hand-built rather than drawn from the registry: this surface is a *specimen
// sheet*, and a specimen has to hold still. A live slot would make the styleguide
// move whenever content was re-priced, which is the opposite of what a designer
// opens it for.

/** The nudge card's model — it *moves* the odds, so its odds zone is pips. */
const STYLEGUIDE_NUDGE_FACE: CardFaceModel = {
  id: 'sg.nudge.steady_hand',
  testIdPrefix: 'styleguide-nudge-card',
  picture: {
    tier: 'fallback',
    glyph: '◈',
    gradientIndex: 2,
    alt: 'Steady The Hand',
    kind: 'encounter',
  },
  keyword: { label: 'Boost', icon: '◈' },
  sphere: 'force',
  cost: 2,
  name: 'Steady The Hand',
  effectLine: 'His grip stops shaking.',
  odds: { kind: 'delta', value: 0.08 },
  selected: false,
  dimmed: false,
  disabled: false,
  designerLine: 'Δ0.080 · discounted',
};

/** The action card's model — it *rolls* the odds, so its odds zone is a word. */
const STYLEGUIDE_ACTION_FACE: CardFaceModel = {
  id: 'sg.action.mend_the_blight',
  testIdPrefix: 'styleguide-action-card',
  picture: {
    tier: 'fallback',
    glyph: '✸',
    gradientIndex: 5,
    alt: 'Mend The Blight',
    // There is no 'action' EntityVisualKind; an action's art is resolved through
    // `getActionArt`, and its fallback tile is the generic one.
    kind: 'unknown',
  },
  // Every chip on the action face carries its registry tooltip (Laws 1 + 17), and
  // the specimen names them so a designer can hover the sheet and read the same
  // copy the game shows. The nudge model above names none — that face's tooltips
  // are its own ticket, and its rendered DOM is pinned meanwhile.
  keyword: { label: 'Change', icon: '⟳', tooltipId: 'ui.card.verb.update' },
  secondaryKeyword: { label: 'Local', tooltipId: 'ui.card.scale.local' },
  reach: 'stone',
  sphere: 'life',
  markTooltips: true,
  cost: 3,
  costChannels: [{
    id: 'upkeep', icon: '↻', label: 'steady upkeep', delta: 0,
    tooltipId: 'ui.card.upkeep.steady',
  }],
  name: 'Mend The Blight',
  effectLine: 'The rot draws back from the roots.',
  odds: { kind: 'forecast', tier: 'favorable' },
  rarityTier: 2,
  selected: false,
  dimmed: false,
  disabled: false,
  designerLine: 'P 0.720 · eff 0.000 · local',
};

// ── Dialogue contexts (THR-1586) ───────────────────────────────────

/**
 * One static panel per dialogue context, side by side. Rendered with Modal's own
 * panel style (`modalPanelStyle`, Law 27) and the context class — not through a
 * portal, so all six sit on one screen. The two palette-owning contexts map their
 * own tokens onto the same local `--dlg-*` properties, so the preview shows them
 * on the shared frame without touching their tokens. Previews carry
 * `data-dialog-preview`, never `data-dialog-context`, so
 * `__DEBUG.getDialogContexts().open` lists only real dialogs.
 */
interface DialogContextPreviewSpec {
  readonly key: string;
  readonly label: string;
  readonly tokens: string;
  /** Worst-case ratio of a text tone on this ground, as recorded beside its tokens. */
  readonly worst: string;
  readonly context?: DialogContext;
  readonly vars?: Readonly<Record<string, string>>;
}

const DIALOG_CONTEXT_PREVIEWS: readonly DialogContextPreviewSpec[] = [
  { key: 'neutral', label: 'Information', tokens: '--bg-* (neutral)', worst: 'unchanged' },
  { key: 'story', label: 'Story', tokens: '--dialog-story-*', worst: '5.0:1', context: 'story' },
  { key: 'elder', label: 'Elder', tokens: '--dialog-elder-*', worst: '4.9:1', context: 'elder' },
  { key: 'gain', label: 'Gain', tokens: '--dialog-gain-*', worst: '4.9:1', context: 'gain' },
  {
    key: 'divine-whisper', label: 'Divine — whisper', tokens: '--premonition-whisper-*', worst: '5.2:1',
    vars: {
      '--dlg-bg': 'var(--premonition-whisper-bg)',
      '--dlg-text': 'rgb(var(--premonition-whisper-text-rgb))',
      '--dlg-text-dim': 'rgb(var(--premonition-whisper-text-rgb) / var(--premonition-text-dim-alpha))',
      '--dlg-accent-text': 'rgb(var(--premonition-whisper-rgb) / var(--premonition-accent-text-alpha))',
      '--dlg-rule': 'rgb(var(--premonition-whisper-rgb) / var(--premonition-accent-rule-alpha))',
      '--dlg-border': 'rgb(var(--premonition-whisper-rgb) / var(--premonition-accent-rule-alpha))',
    },
  },
  {
    key: 'divine-compulsion', label: 'Divine — compulsion', tokens: '--premonition-compulsion-*', worst: '4.6:1',
    vars: {
      '--dlg-bg': 'var(--premonition-compulsion-bg)',
      '--dlg-text': 'rgb(var(--premonition-compulsion-text-rgb))',
      '--dlg-text-dim': 'rgb(var(--premonition-compulsion-text-rgb) / var(--premonition-text-dim-alpha))',
      '--dlg-accent-text': 'rgb(var(--premonition-compulsion-rgb) / var(--premonition-accent-text-alpha))',
      '--dlg-rule': 'rgb(var(--premonition-compulsion-rgb) / var(--premonition-accent-rule-alpha))',
      '--dlg-border': 'rgb(var(--premonition-compulsion-rgb) / var(--premonition-accent-rule-alpha))',
    },
  },
  {
    key: 'encounter', label: 'Encounter', tokens: '--veil-*', worst: '4.9:1',
    vars: {
      '--dlg-bg': 'var(--veil-void)',
      '--dlg-text': 'var(--veil-text-bright)',
      '--dlg-text-dim': 'var(--veil-text-warm)',
      '--dlg-accent-text': 'var(--veil-gold-text)',
      '--dlg-rule': 'var(--veil-gold-dim)',
      '--dlg-border': 'var(--veil-gold-dim)',
    },
  },
];

/** What each tier holds (THR-1820 § 3) — the gallery's one line per tier. */
const DIALOG_SIZE_HOLDS: Record<DialogSize, string> = {
  s: 'S — one message or one decision: a notice, a receipt, a reveal, a short form.',
  m: 'M — one column of structured content: a ladder, a clock, a row of up to four cards.',
  l: 'L — a subject and its record side by side, in SheetColumns.',
  xl: 'XL — a work surface with its own panes; fixed at the 85vh cap.',
};

/** Dialog size tiers and SheetColumns (THR-1820, Law 57; Law 29 — the primitive's entry). */
function DialogSizesSection() {
  const [openSize, setOpenSize] = useState<DialogSize | null>(null);
  const close = () => setOpenSize(null);
  const sampleAside = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
      <div style={{ aspectRatio: '16 / 9', background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-panel)' }} />
      <span style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-lg)', color: 'var(--text-primary)' }}>Kael Thornweaver</span>
      <span style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>A smith of Bitterbury, threaded.</span>
    </div>
  );
  const sampleMain = (
    <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', margin: 0 }}>
      The record reads here: facts, tabs, lists. Each column scrolls only when the panel is at its cap (Law 57).
    </p>
  );
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
      <Label>Every dialog picks a tier; no free width. A panel grows to its tier before it scrolls or cuts a list (Law 57).</Label>
      {DIALOG_SIZES.map((size) => (
        <div key={size} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
          <Button variant="secondary" size="sm" onClick={() => setOpenSize(size)} data-testid={`styleguide-dialog-size-${size}`}>
            Open {size.toUpperCase()}
          </Button>
          <span style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>{DIALOG_SIZE_HOLDS[size]}</span>
        </div>
      ))}
      <Modal open={openSize !== null} onClose={close} size={openSize ?? 's'} aria-label={`Dialog size ${(openSize ?? 's').toUpperCase()}`}>
        <Modal.Header onClose={close}>Size {(openSize ?? 's').toUpperCase()}</Modal.Header>
        {openSize === 'l' || openSize === 'xl'
          ? <SheetColumns aside={sampleAside}>{sampleMain}</SheetColumns>
          : <Modal.Body><p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', margin: 0 }}>{DIALOG_SIZE_HOLDS[openSize ?? 's']}</p></Modal.Body>}
      </Modal>
      <Label>SheetColumns — two columns under 'two' (Modal at L / XL), stacked under 'one' or with no provider.</Label>
      <div style={{ display: 'flex', gap: 'var(--space-4)', alignItems: 'flex-start' }}>
        <div style={{ ...modalPanelStyle('m'), width: 720, maxHeight: 'none' }}>
          <SheetLayoutContext.Provider value="two">
            <SheetColumns aside={sampleAside}>{sampleMain}</SheetColumns>
          </SheetLayoutContext.Provider>
        </div>
        <div style={{ ...modalPanelStyle('s'), width: 320, maxHeight: 'none' }}>
          <SheetColumns aside={sampleAside}>{sampleMain}</SheetColumns>
        </div>
      </div>
    </div>
  );
}

function DialogContextPreview({ spec }: { spec: DialogContextPreviewSpec }) {
  const style = {
    ...modalPanelStyle(260),
    width: 260,
    maxHeight: 'none',
    flexShrink: 0,
    ...(spec.vars ?? {}),
  } as React.CSSProperties;
  return (
    <div className={dialogContextClass(spec.context)} data-dialog-preview={spec.key} style={style}>
      <Modal.Header>{spec.label}</Modal.Header>
      <div style={{ padding: 'var(--panel-padding)', display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
        <span style={{
          fontFamily: 'var(--font-display)',
          fontSize: 'var(--text-xs)',
          letterSpacing: '0.12em',
          textTransform: 'uppercase',
          color: 'var(--dlg-accent-text, var(--accent-gold))',
        }}>
          Eyebrow
        </span>
        <span style={{ fontSize: 'var(--text-sm)', color: 'var(--text-primary)' }}>
          Body line in --text-primary.
        </span>
        <span style={{ fontSize: 'var(--text-xs)', color: 'var(--dlg-text-dim, var(--text-muted))' }}>
          A dim line, for the quieter facts.
        </span>
        <span style={{ height: 1, background: 'var(--dlg-rule, var(--border-gold))' }} />
        <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)' }}>
          <code>{spec.tokens}</code> · worst {spec.worst}
        </span>
      </div>
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return (
    <span
      style={{
        fontSize: 'var(--text-xs)',
        color: 'var(--text-muted)',
        fontFamily: 'var(--font-mono, monospace)',
        display: 'block',
        marginBottom: '6px',
      }}
    >
      {children}
    </span>
  );
}

function Swatch({ token, hex }: { token: string; hex: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
      <div
        style={{
          width: '24px',
          height: '24px',
          borderRadius: '4px',
          backgroundColor: hex,
          border: '1px solid var(--border-subtle)',
          flexShrink: 0,
        }}
      />
      <code style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>{token}</code>
      <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>{hex}</span>
    </div>
  );
}

// ─── Radius and shadow · Overlay · Panel (THR-1884) ───────────────────────────

/** The four hierarchy levels as swatches (plan THR-1821 § Tokens). */
const RADIUS_SHADOW_LEVELS = [
  { level: 'page', radius: '--radius-page', shadow: '--shadow-page' },
  { level: 'panel', radius: '--radius-panel', shadow: '--shadow-panel' },
  { level: 'control', radius: '--radius-control', shadow: '--shadow-control' },
  { level: 'chip', radius: '--radius-chip', shadow: '--shadow-chip' },
] as const;

function RadiusShadowTokens() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <Row gap={24}>
        {RADIUS_SHADOW_LEVELS.map(({ level, radius, shadow }) => (
          <div key={level} style={{ textAlign: 'center' }}>
            <div
              data-token-level={level}
              style={{
                width: 112,
                height: level === 'chip' ? 32 : 72,
                background: 'var(--bg-raised)',
                border: '1px solid var(--border-subtle)',
                borderRadius: `var(${radius})`,
                boxShadow: `var(${shadow})`,
              }}
            />
            <Label>{level}</Label>
            <code style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', display: 'block' }}>{radius}</code>
            <code style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', display: 'block' }}>{shadow}</code>
          </div>
        ))}
      </Row>
      <Label>glowShadow(color, 'soft' | 'strong') — the one sanctioned tinted glow</Label>
      <Row gap={24}>
        {(['var(--accent-gold)', 'var(--sphere-mind, var(--text-secondary))'] as const).map((color) =>
          (['soft', 'strong'] as const).map((strength) => (
            <div key={`${color}-${strength}`} style={{ textAlign: 'center' }}>
              <div
                style={{
                  width: 72,
                  height: 72,
                  background: 'var(--bg-surface)',
                  border: `1px solid ${color}`,
                  borderRadius: 'var(--radius-panel)',
                  boxShadow: glowShadow(color, strength),
                }}
              />
              <Label>{strength}</Label>
            </div>
          )),
        )}
      </Row>
    </div>
  );
}

const OVERLAY_DEMO_BACKDROPS: readonly OverlayBackdrop[] = ['dim', 'heavy', 'void', 'none'];
const OVERLAY_DEMO_BANDS: readonly OverlayBand[] = ['focused', 'stage', 'modal', 'modalAboveInterrupt'];
/** How often the stacking demo re-reads the escape registry while it is open. */
const ESCAPE_READOUT_INTERVAL_MS = 250;

/** A live line per open escape layer, topmost first — what `__DEBUG.getEscapeLayers()` returns. */
function EscapeLayerReadout() {
  const [layers, setLayers] = useState<EscapeLayerReading[]>(() => getEscapeLayers());
  useEffect(() => {
    const id = setInterval(() => setLayers(getEscapeLayers()), ESCAPE_READOUT_INTERVAL_MS);
    return () => clearInterval(id);
  }, []);
  return (
    <ol data-testid="escape-layers-readout" style={{ margin: 0, paddingLeft: '1.25rem', fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
      {layers.length === 0 ? <li>no layer open</li> : layers.map((l, i) => <li key={i}>{l.label} · band {l.band}</li>)}
    </ol>
  );
}

/** THR-2100 — the Stage face samples: a known mortal's portrait and the silhouette below `recognised`. */
const STAGE_FACE_SAMPLES: { label: string; visual: EntityVisualDescriptor }[] = [
  { label: 'known (art)', visual: { tier: 'art', src: '/portraits/brooding-warrior.png', glyph: 'M', gradientIndex: 2, alt: 'Maren Ashfold', kind: 'agent' } },
  { label: 'below recognised (silhouette)', visual: { tier: 'fallback', glyph: '?', gradientIndex: 5, alt: 'A stranger', kind: 'agent' } },
];

/** THR-1892 — sample moments for the Stage frame entry (no map: the panel enters on its timeout). */
const STAGE_SAMPLE_VM: Record<'full' | 'compact', StageVM> = {
  full: {
    kind: 'story-beat', phase: null, palette: 'story', litHex: null, litSource: null, options: [], frame: [],
    place: { ref: { kind: 'location', id: 'sample_millbrook' }, name: 'Millbrook' },
    placeTag: 'Millbrook · where it is happening', placeTagSuffix: STAGE_WORDS.placeTagSuffix,
    subject: { ref: { kind: 'agent', id: 'sample_maren' }, name: 'Maren Ashfold' },
    subjectVisual: null,
    contextLine: null, layout: 'full',
  },
  compact: {
    kind: 'story-beat', phase: null, palette: 'story', litHex: null, litSource: null, options: [], frame: [],
    place: { ref: { kind: 'location', id: 'sample_millbrook' }, name: 'Millbrook' },
    placeTag: 'Millbrook · where it is happening', placeTagSuffix: STAGE_WORDS.placeTagSuffix,
    subject: { ref: { kind: 'agent', id: 'sample_maren' }, name: 'Maren Ashfold' },
    subjectVisual: null,
    contextLine: null, layout: 'compact',
  },
};

function StageSection() {
  const store = useGameScreenStore();
  const [layout, setLayout] = useState<'full' | 'compact' | null>(null);
  const close = () => setLayout(null);
  return (
    <GameScreenStateProvider value={store}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <Label>The panel a moment plays on, over the dimmed map, with the place lit in the window at the right. Escape or Continue closes it. The geometry is tokens only: full 1272 × 984 with a 280 px window at 1080p, 1592 × 1336 with a 520 px window at 1440p; compact 860 wide.</Label>
        <Row>
          <Button variant="secondary" size="sm" data-styleguide-stage="full" onClick={() => setLayout('full')}>Open the Stage — full</Button>
          <Button variant="secondary" size="sm" data-styleguide-stage="compact" onClick={() => setLayout('compact')}>Open the Stage — compact</Button>
        </Row>
        <Label>StageSubjectPortrait (THR-2100) — the one face every Stage moment draws, from `StageVM.subjectVisual` (knowledge-gated), at `--stage-subject-portrait-w`, 3:4. StageLabelIcon draws a label's carved shape from `STAGE_LABEL_ICONS`; empty rows draw nothing.</Label>
        <Row>
          {STAGE_FACE_SAMPLES.map(sample => (
            <div key={sample.label} style={{ display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'center' }}>
              <StageSubjectPortrait visual={sample.visual} />
              <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>{sample.label}</span>
            </div>
          ))}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
            <span><StageLabelIcon label="encounterTitle" />Encounter title</span>
            <span><StageLabelIcon label="journeyTitle" />Journey title</span>
            <span><StageLabelIcon label="dilemmaClaim" />Claim</span>
            <span><StageLabelIcon label="encounterAtStake" />At stake (no idea yet — THR-2104)</span>
          </div>
        </Row>
        {layout && (
          <Stage
            key={layout}
            kind="story-beat"
            vm={STAGE_SAMPLE_VM[layout]}
            label="Stage sample"
            onEscape={close}
            tick={0}
            left={<div style={{ padding: '20px', color: 'var(--text-secondary)', fontSize: 'var(--text-sm)' }}>Art, cast and At stake sit here.</div>}
            right={(
              <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <SectionHeading>The Unsafe Bridge</SectionHeading>
                <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 'var(--text-sm)', maxWidth: 'var(--measure-prose)' }}>
                  The header, the scene, the forecast and the hand sit here; a compact moment uses this one column.
                </p>
                <Row><Button variant="primary" size="sm" onClick={close}>Continue</Button></Row>
              </div>
            )}
          />
        )}
      </div>
    </GameScreenStateProvider>
  );
}

function OverlaySection() {
  const [demo, setDemo] = useState<{ backdrop: OverlayBackdrop; band: OverlayBand } | null>(null);
  const [stackOverlayOpen, setStackOverlayOpen] = useState(false);
  const [stackModalOpen, setStackModalOpen] = useState(false);
  const closeDemo = () => setDemo(null);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <Label>backdrop: dim | heavy | void | none (band: modal)</Label>
      <Row>
        {OVERLAY_DEMO_BACKDROPS.map((backdrop) => (
          <Button key={backdrop} variant="secondary" size="sm" onClick={() => setDemo({ backdrop, band: 'modal' })}>
            {backdrop}
          </Button>
        ))}
      </Row>
      <Label>band: focused | stage | modal | modalAboveInterrupt (backdrop: dim)</Label>
      <Row>
        {OVERLAY_DEMO_BANDS.map((band) => (
          <Button key={band} variant="secondary" size="sm" onClick={() => setDemo({ backdrop: 'dim', band })}>
            {band}
          </Button>
        ))}
      </Row>
      <Overlay
        open={demo !== null}
        onClose={closeDemo}
        label={demo ? `Overlay sample (${demo.backdrop}, ${demo.band})` : 'Overlay sample'}
        band={demo?.band ?? 'modal'}
        backdrop={demo?.backdrop ?? 'dim'}
        placement="center"
      >
        <Panel level="page" floating padding="standard" style={{ maxWidth: 420 }}>
          <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', marginTop: 0 }}>
            Backdrop <code>{demo?.backdrop}</code> on band <code>{demo?.band}</code> (z {demo ? Z_BAND[demo.band] : ''}).
            Escape closes it{demo?.backdrop === 'dim' || demo?.backdrop === 'heavy' ? '; so does a click on the backdrop' : ''}.
          </p>
          <Button variant="primary" size="sm" onClick={closeDemo}>Close</Button>
        </Panel>
      </Overlay>

      <Label>stacking demo — open the Overlay, open a Modal on it, press Escape: only the Modal closes (THR-1816)</Label>
      <Row>
        <Button variant="secondary" size="md" onClick={() => setStackOverlayOpen(true)}>
          Open the Overlay
        </Button>
      </Row>
      <EscapeLayerReadout />
      <Overlay
        open={stackOverlayOpen}
        onClose={() => setStackOverlayOpen(false)}
        label="Stacking demo overlay"
        band="focused"
        backdrop="heavy"
        placement="center"
      >
        <Panel level="page" floating padding="standard" style={{ maxWidth: 480, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <SectionHeading>Stacking demo</SectionHeading>
          <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', margin: 0 }}>
            Open layers, topmost first — the order Escape closes them in:
          </p>
          <EscapeLayerReadout />
          <Row>
            <Button variant="primary" size="sm" onClick={() => setStackModalOpen(true)}>Open a Modal on it</Button>
          </Row>
        </Panel>
      </Overlay>
      <Modal open={stackModalOpen} onClose={() => setStackModalOpen(false)} aria-label="Stacking demo modal" size="s">
        <Modal.Header onClose={() => setStackModalOpen(false)}>A Modal over the Overlay</Modal.Header>
        <Modal.Body>
          <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', marginTop: 0 }}>
            Press Escape: this Modal closes and the Overlay beneath stays open.
          </p>
          <EscapeLayerReadout />
        </Modal.Body>
      </Modal>
    </div>
  );
}

function PanelCardSection() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <Label>page ⊃ panel ⊃ inset, nested once</Label>
      <Panel level="page" padding="standard" style={{ maxWidth: 560 }}>
        <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>level="page"</span>
        <Panel level="panel" padding="standard" style={{ marginTop: '0.5rem' }}>
          <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>level="panel"</span>
          <Panel level="inset" padding="standard" style={{ marginTop: '0.5rem' }}>
            <span style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>level="inset" — a row inside a panel</span>
          </Panel>
        </Panel>
      </Panel>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
        <div>
          <Label>floating (a popover or dialog) vs in-layout</Label>
          <Row gap={16}>
            <Panel level="panel" padding="standard"><span style={{ fontSize: 'var(--text-sm)' }}>in-layout</span></Panel>
            <Panel level="panel" floating padding="standard"><span style={{ fontSize: 'var(--text-sm)' }}>floating</span></Panel>
          </Row>
        </div>
        <div>
          <Label>material="glass" over a map-coloured ground</Label>
          <div style={{ padding: '1rem', borderRadius: 'var(--radius-panel)', background: 'linear-gradient(135deg, var(--terrain-grassland, var(--bg-hover)), var(--terrain-forest, var(--bg-raised)))' }}>
            <Panel level="panel" material="glass" padding="standard"><span style={{ fontSize: 'var(--text-sm)' }}>A lens legend sits here.</span></Panel>
          </div>
        </div>
      </div>
      <Label>Card — the titled panel: header with count, trailing and close; body; footer (variants surface | raised | glass)</Label>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem' }}>
        {(['surface', 'raised', 'glass'] as const).map((variant) => (
          <div key={variant}>
            <Label>variant="{variant}"</Label>
            <Card variant={variant}>
              <Card.Header title={`Card.${variant}`} count={3} onBack={() => {}} />
              <Card.Body>
                <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', margin: 0 }}>
                  A thread of fate is woven here. The pattern is not yet clear.
                </p>
              </Card.Body>
              <Card.Footer>
                <Button variant="ghost" size="sm">Action</Button>
              </Card.Footer>
            </Card>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Icon, Chip and Tabs (THR-1885) ──────────────────────────────────────────

const ICON_SIZES: readonly IconSize[] = ['floor', 'chip', 'list', 'alone'];
const ICON_DEMO_TINTS = ['var(--text-primary)', 'var(--sphere-mind-bright)', 'var(--sphere-life-bright)'] as const;

/** The Law 10 audit sheet: every registry name, all four sizes, its meaning and source. */
function IconSection() {
  const names = Object.keys(ICON_REGISTRY) as IconName[];
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <Label>every IconName — sizes floor 14 · chip 18 · list 24 · alone 34 (px at 1080p), tinted through the parent's colour</Label>
      {names.map((name) => {
        const entry = ICON_REGISTRY[name];
        return (
          <div key={name} data-testid={`icon-sheet-${name}`} style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap' }}>
            <code style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', minWidth: 120 }}>{name}</code>
            {ICON_DEMO_TINTS.map((color) => (
              <span key={color} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', color }}>
                {ICON_SIZES.map((size) => (
                  <Icon key={size} name={name} size={size} decorative />
                ))}
              </span>
            ))}
            <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
              {entry.meaning} · {entry.source.family === 'own' ? 'our own drawing' : `${entry.source.slug} by ${entry.source.author}, game-icons.net`}
            </span>
          </div>
        );
      })}
      <Label>meaning-bearing (label → role="img" + aria-label) beside its decorative twin (aria-hidden, a word beside it)</Label>
      <Row gap={24}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-primary)' }}>
          <Icon name="fallback" size="alone" label="Not drawn yet" />
          <code style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>accessible name: "Not drawn yet"</code>
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-primary)' }}>
          <Icon name="fallback" size="list" decorative />
          <span style={{ fontSize: 'var(--text-sm)' }}>Not drawn yet</span>
        </span>
      </Row>
      <Label>
        credits: {ICON_CREDITS.join(', ')} ({names.length} entries)
      </Label>
    </div>
  );
}

const STUB_ROUTE_TARGET: AnyRef = { kind: 'agent', id: 'ind_0' };
const STUB_IDENTITY_VISUAL: EntityVisualDescriptor = {
  tier: 'fallback',
  glyph: 'S',
  gradientIndex: gradientIndexForId('ind_0'),
  alt: 'Shutash',
  kind: 'agent',
};

/**
 * A stand-in router: the styleguide has no world, so this one prints the ref an identity chip
 * opened instead of opening a card. Only the members `Chip` calls do anything; the rest are
 * inert. The cast is the price of standing up a `RefRouter` without a graph.
 */
function useStubRouter(onOpen: (ref: AnyRef) => void): RefRouter {
  return useMemo(
    () =>
      ({
        open: (ref: AnyRef) => onOpen(ref),
        canOpen: () => true,
        armHover: () => {},
        disarmHover: () => {},
        closeHover: () => {},
        hoverCard: null,
      }) as unknown as RefRouter,
    [onOpen],
  );
}

const CHIP_STATE_SAMPLES: readonly { label: string; tint: ChipStateTint }[] = [
  { label: 'Calm', tint: 'neutral' },
  { label: 'Healing', tint: 'positive' },
  { label: 'Wounded', tint: 'negative' },
  { label: 'Dreaming', tint: { sphere: 'mind' } },
];

function ChipSection() {
  const [opened, setOpened] = useState<string>('nothing yet');
  const [countOpens, setCountOpens] = useState(0);
  const [boostOn, setBoostOn] = useState(true);
  const [rareOn, setRareOn] = useState(false);
  const onOpen = useMemo(() => (ref: AnyRef) => setOpened(`${ref.kind}:${ref.id}`), []);
  const router = useStubRouter(onOpen);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <RefRouterProvider router={router}>
        <Label>identity — image, name, router link (a stub router prints the ref it opens); a dead ref reads as plain text</Label>
        <Row>
          {(['sm', 'md'] as const).map((size) => (
            <Chip key={size} role="identity" size={size} target={STUB_ROUTE_TARGET} label="Shutash" visual={STUB_IDENTITY_VISUAL} />
          ))}
          <Chip role="identity" target={null} label="The Drowned Abbot" visual={STUB_IDENTITY_VISUAL} />
          {/* THR-2097 — a where-line place chip: the place's carved idea where there is no image. */}
          <Chip role="identity" target={STUB_ROUTE_TARGET} label="Temple Quarter" icon="place-town" />
        </Row>
        <code data-testid="chip-router-readout" style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
          opened: {opened}
        </code>
      </RefRouterProvider>

      <Label>state — the word always; tints neutral · positive · negative · sphere; optional magnitude (Law 15)</Label>
      {(['sm', 'md'] as const).map((size) => (
        <Row key={size}>
          {CHIP_STATE_SAMPLES.map(({ label, tint }) => (
            <Chip key={label} role="state" size={size} label={label} tint={tint} icon="fallback" />
          ))}
          <Chip
            role="state"
            size={size}
            label="Bond"
            tint="positive"
            magnitude={<DeltaCluster direction="gain" count={2} label="Bond rose two steps" />}
          />
        </Row>
      ))}

      <Label>count — 0 renders nothing · 1 shows the number · 12; opening never clears it (Law 40)</Label>
      <Row>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
          <Chip role="count" count={0} of="styleguide-zero" icon="fallback" label="Nothing needs you" />
          <code style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>count 0 — renders nothing</code>
        </span>
        <Chip role="count" count={1} of="styleguide-one" icon="fallback" label="1 thing needs you" />
        <Chip
          role="count"
          count={12}
          of="styleguide-twelve"
          icon="fallback"
          label="12 things need you"
          tint="gold"
          onOpen={() => setCountOpens((n) => n + 1)}
        />
        <code style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>opened {countOpens}× — still 12</code>
      </Row>
      <Label>count with a noun — the number says what it counts (THR-2182: the Inspector row&apos;s cards)</Label>
      <Row>
        <Chip role="count" size="sm" count={4} of="styleguide-noun" icon="cards" label="4 cards" noun="cards" />
        <Chip role="count" size="sm" count={1} of="styleguide-noun-one" icon="cards" label="1 card" noun="card" />
      </Row>
      <Label>count, badge form — on an IconButton that already carries the name and tooltip</Label>
      <Row>
        <IconButton icon={<span aria-hidden="true">N</span>} badge={3} badgeOf="styleguide-badge" aria-label="3 notables" />
        <IconButton icon={<span aria-hidden="true">N</span>} badge={0} badgeOf="styleguide-badge-zero" aria-label="0 notables" />
      </Row>

      <Label>keyword — the vocabulary word; a toggle for filter rows (aria-pressed)</Label>
      <Row>
        <Chip role="keyword" keyword="Boost" icon="fallback" pressed={boostOn} onToggle={setBoostOn} />
        <Chip role="keyword" keyword="Rare" accent="var(--rarity-rare, var(--text-secondary))" pressed={rareOn} onToggle={setRareOn} />
        <Chip role="keyword" keyword="Ward" size="md" />
      </Row>
    </div>
  );
}

const TABS_SAMPLE_PROSE = { fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' } as const;

function TabsSection() {
  const [tab, setTab] = useState('now');
  const [lens, setLens] = useState<string | null>('dominion');
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <Label>kind="tabs" — ←/→ and Home/End move focus and selection; the unread count follows the word</Label>
      <div style={{ maxWidth: 480 }}>
        <Tabs kind="tabs" value={tab} onChange={setTab} label="Chronicle">
          <Tabs.Tab value="now" label="Now" />
          <Tabs.Tab value="years" label="Years" />
          <Tabs.Tab value="ledger" label="Ledger" count={{ value: 2, label: '2 new chapters' }} />
          <Tabs.Panel value="now"><p style={TABS_SAMPLE_PROSE}>What is happening this season.</p></Tabs.Panel>
          <Tabs.Panel value="years"><p style={TABS_SAMPLE_PROSE}>The chronicle, year by year.</p></Tabs.Panel>
          <Tabs.Panel value="ledger"><p style={TABS_SAMPLE_PROSE}>Chapters closed, and what they cost.</p></Tabs.Panel>
        </Tabs>
      </div>
      <Label>kind="toggle" allowNone — the lens bar: one at a time, press again to turn it off; key caps drawn, keys bound by the owner</Label>
      <div style={{ maxWidth: 640 }}>
        <Tabs kind="toggle" value={lens} onChange={setLens} allowNone label="Map lenses">
          <Tabs.Tab value="dominion" label="Dominion" keyCap="1" />
          <Tabs.Tab value="threads" label="Threads" keyCap="2" />
          <Tabs.Tab value="trouble" label="Trouble" keyCap="3" />
          <Tabs.Tab value="trade" label="Trade" keyCap="4" />
        </Tabs>
      </div>
      <code data-testid="tabs-lens-readout" style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
        lens: {lens ?? 'none'}
      </code>
    </div>
  );
}

// ─── Main component ────────────────────────────────────────────────────────────

export default function StyleGuide() {
  const [modalOpen, setModalOpen] = useState(false);
  const [revealOpen, setRevealOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [animShown, setAnimShown] = useState(true);
  const [activeSection, setActiveSection] = useState('tokens');

  function scrollTo(id: string) {
    setActiveSection(id);
    document.getElementById(`section-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <div
      style={{
        display: 'flex',
        height: '100vh',
        overflow: 'hidden',
        backgroundColor: 'var(--bg-abyss)',
        color: 'var(--text-primary)',
        fontFamily: 'var(--font-body)',
      }}
    >
      {/* ── Left Nav ──────────────────────────────────────────── */}
      <nav
        style={{
          width: `${NAV_WIDTH}px`,
          flexShrink: 0,
          backgroundColor: 'var(--bg-deep)',
          borderRight: '1px solid var(--border-subtle)',
          overflowY: 'auto',
          padding: '1.5rem 0',
        }}
      >
        <div
          style={{
            fontSize: 'var(--text-xs)',
            fontWeight: 700,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            color: 'var(--accent-gold)',
            padding: '0 1rem 0.75rem',
          }}
        >
          Style Guide
        </div>
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            onClick={() => scrollTo(s.id)}
            style={{
              display: 'block',
              width: '100%',
              textAlign: 'left',
              padding: '6px 1rem',
              fontSize: 'var(--text-xs)',
              color: activeSection === s.id ? 'var(--accent-gold)' : 'var(--text-secondary)',
              backgroundColor: activeSection === s.id ? 'var(--accent-gold-glow)' : 'transparent',
              border: 'none',
              cursor: 'pointer',
              borderLeft: activeSection === s.id ? '2px solid var(--accent-gold)' : '2px solid transparent',
              transition: 'all 0.15s',
            }}
          >
            {s.label}
          </button>
        ))}
      </nav>

      {/* ── Main Content ──────────────────────────────────────── */}
      <main style={{ flex: 1, overflowY: 'auto', padding: '2rem 2.5rem' }}>
        <div style={{ maxWidth: `${CONTENT_MAX_WIDTH}px`, margin: '0 auto' }}>

          {/* ── Design Tokens ─────────────────────────────────── */}
          <section id="section-tokens" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>Design Tokens</SectionHeading>
            <div style={{ marginTop: '1.25rem', display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1.5rem' }}>
              <div>
                <Label>Backgrounds</Label>
                <Swatch token="--bg-abyss" hex="#0a0a0e" />
                <Swatch token="--bg-deep" hex="#111114" />
                <Swatch token="--bg-surface" hex="#1a1a1f" />
                <Swatch token="--bg-raised" hex="#222228" />
                <Swatch token="--bg-hover" hex="#2a2a32" />
              </div>
              <div>
                <Label>Text</Label>
                {[
                  { token: '--text-primary', label: 'The Watcher stirs.' },
                  { token: '--text-secondary', label: 'A thread pulls taut.' },
                  { token: '--text-tertiary', label: 'Seen by none.' },
                  { token: '--text-muted', label: 'Forgotten whispers.' },
                ].map(({ token, label }) => (
                  <div key={token} style={{ marginBottom: '6px' }}>
                    <span style={{ color: `var(${token})`, fontSize: 'var(--text-xs)' }}>{label}</span>
                    <code style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginLeft: '8px' }}>{token}</code>
                  </div>
                ))}
              </div>
              <div>
                <Label>Gold Accent</Label>
                <Swatch token="--accent-gold" hex="#d4a82f" />
                <Swatch token="--accent-gold-dim" hex="#a07820" />
                <div style={{ marginTop: '8px', padding: '6px 10px', backgroundColor: 'var(--accent-gold-glow)', border: '1px solid var(--accent-gold-dim)', borderRadius: '4px', fontSize: 'var(--text-xs)', color: 'var(--accent-gold)' }}>
                  --accent-gold-glow (bg tint)
                </div>
              </div>
            </div>
            <LayoutContractColumns />
          </section>

          {/* ── Tokens · Radius and shadow (THR-1821) ──────────── */}
          <section id="section-radius-shadow" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>Tokens · Radius and shadow</SectionHeading>
            <div style={{ marginTop: '1.25rem' }}>
              <GameErrorBoundary>
                <RadiusShadowTokens />
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── Button ─────────────────────────────────────────── */}
          <section id="section-buttons" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>Button</SectionHeading>
            <div style={{ marginTop: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <GameErrorBoundary>
                <Label>variant: primary | secondary | ghost | danger (size: md)</Label>
                <Row>
                  <Button variant="primary" size="md">Primary</Button>
                  <Button variant="secondary" size="md">Secondary</Button>
                  <Button variant="ghost" size="md">Ghost</Button>
                  <Button variant="danger" size="md">Danger</Button>
                </Row>
                <Label>size: sm | md | lg (variant: primary)</Label>
                <Row>
                  <Button variant="primary" size="sm">Small</Button>
                  <Button variant="primary" size="md">Medium</Button>
                  <Button variant="primary" size="lg">Large</Button>
                </Row>
                <Label>disabled + loading + icon</Label>
                <Row>
                  <Button variant="primary" size="md" disabled>Disabled</Button>
                  <Button variant="secondary" size="md" loading>Loading...</Button>
                  <Button variant="ghost" size="md" icon={<span>✦</span>}>With Icon</Button>
                </Row>
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── IconButton ─────────────────────────────────────── */}
          <section id="section-iconbutton" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>IconButton</SectionHeading>
            <div style={{ marginTop: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <GameErrorBoundary>
                <Label>size: sm | md, variant: default | close, with badge</Label>
                <Row>
                  <div><Label>md/default</Label><IconButton icon={<span>⚙</span>} size="md" /></div>
                  <div><Label>sm/default</Label><IconButton icon={<span>⚙</span>} size="sm" /></div>
                  <div><Label>md/close</Label><IconButton icon={<span>✕</span>} variant="close" /></div>
                  <div><Label>active</Label><IconButton icon={<span>★</span>} active /></div>
                  <div><Label>with badge</Label><IconButton icon={<span>🔔</span>} badge={3} badgeOf="styleguide-iconbutton" /></div>
                  <div><Label>disabled</Label><IconButton icon={<span>⚙</span>} disabled /></div>
                </Row>
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── Icon, Chip and Tabs (THR-1885) ─────────────────── */}
          <section id="section-icon" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>Icon</SectionHeading>
            <div style={{ marginTop: '1.25rem' }}>
              <GameErrorBoundary>
                <IconSection />
              </GameErrorBoundary>
            </div>
          </section>

          <section id="section-chip" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>Chip — one component, four roles</SectionHeading>
            <div style={{ marginTop: '1.25rem' }}>
              <GameErrorBoundary>
                <ChipSection />
              </GameErrorBoundary>
            </div>
          </section>

          <section id="section-tabs" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>Tabs — one tab bar, and the same bar as a toggle row</SectionHeading>
            <div style={{ marginTop: '1.25rem' }}>
              <GameErrorBoundary>
                <TabsSection />
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── Panel and Card (THR-1884) ─────────────────────── */}
          <section id="section-panel-card" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>Panel and Card</SectionHeading>
            <div style={{ marginTop: '1.25rem' }}>
              <GameErrorBoundary>
                <PanelCardSection />
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── ListRow ────────────────────────────────────────── */}
          <section id="section-listrow" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>ListRow</SectionHeading>
            <div style={{ marginTop: '1.25rem', maxWidth: '480px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <GameErrorBoundary>
                <Label>basic title only</Label>
                <ListRow>
                  <ListRow.Title>Kael Thornweaver</ListRow.Title>
                </ListRow>

                <Label>title + subtitle</Label>
                <ListRow>
                  <ListRow.Title>Kael Thornweaver</ListRow.Title>
                  <ListRow.Subtitle>Wandering mercenary · Tier 2</ListRow.Subtitle>
                </ListRow>

                <Label>with leading + trailing + onClick</Label>
                <ListRow
                  onClick={() => {}}
                  trailing={<span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>→</span>}
                >
                  <ListRow.Leading>
                    <SphereIcon sphereName="force" size={16} />
                  </ListRow.Leading>
                  <ListRow.Title>Iron Domain</ListRow.Title>
                  <ListRow.Subtitle>Force-aligned</ListRow.Subtitle>
                </ListRow>

                <Label>selected + accentColor</Label>
                <ListRow selected accentColor="#d4a82f">
                  <ListRow.Title>Selected Item</ListRow.Title>
                  <ListRow.Subtitle>Gold accent active</ListRow.Subtitle>
                </ListRow>
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── Modal ──────────────────────────────────────────── */}
          <section id="section-modal" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>Modal</SectionHeading>
            <div style={{ marginTop: '1.25rem' }}>
              <GameErrorBoundary>
                <Label>open=true/false via button trigger. Escape or backdrop click to close.</Label>
                <Button variant="secondary" size="md" onClick={() => setModalOpen(true)}>
                  Open Sample Modal
                </Button>
                <Modal open={modalOpen} onClose={() => setModalOpen(false)} aria-label="Sample Modal">
                  <Modal.Header title="The Watcher Stirs" />
                  <Modal.Body>
                    <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                      A distant tremor passes through the web of fate. Something ancient has noticed your intervention.
                    </p>
                    <p style={{ fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
                      Modal is an <code>Overlay</code> on the modal band (z 60) with a floating page <code>Panel</code>. Width: its size tier (<code>size="s|m|l|xl"</code>, default S). Max-height: 85vh (<code>--modal-max-h</code>). Escape or backdrop click closes.
                    </p>
                  </Modal.Body>
                  <Modal.Footer>
                    <Button variant="ghost" size="sm" onClick={() => setModalOpen(false)}>Dismiss</Button>
                    <Button variant="primary" size="sm" onClick={() => setModalOpen(false)}>Acknowledge</Button>
                  </Modal.Footer>
                </Modal>
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── Dialog sizes (THR-1820) ───────────────────────── */}
          <section id="section-dialog-sizes" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>Dialog sizes</SectionHeading>
            <div style={{ marginTop: '1.25rem' }}>
              <GameErrorBoundary>
                <DialogSizesSection />
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── Overlay (THR-1884) ────────────────────────────── */}
          <section id="section-overlay" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>Overlay</SectionHeading>
            <div style={{ marginTop: '1.25rem' }}>
              <GameErrorBoundary>
                <OverlaySection />
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── Stage frame (THR-1892) ──────────────────────────── */}
          <section id="section-stage" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>Stage frame</SectionHeading>
            <div style={{ marginTop: '1.25rem' }}>
              <GameErrorBoundary>
                <StageSection />
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── Dialogue contexts (THR-1586) ─────────────────────── */}
          <section id="section-dialog-contexts" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>Dialogue contexts (THR-1586)</SectionHeading>
            <div style={{ marginTop: '1.25rem' }}>
              <GameErrorBoundary>
                <Label>
                  Colour says what kind of moment a dialog is. Reference surfaces stay
                  neutral, so colour keeps meaning <em>this is a moment</em>. Pass
                  {' '}<code>context</code> to <code>Modal</code>; divine and encounter own their palette.
                </Label>
                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '1.25rem' }}>
                  {DIALOG_CONTEXT_PREVIEWS.map((spec) => (
                    <DialogContextPreview key={spec.key} spec={spec} />
                  ))}
                </div>
                <Label>Sphere tint — resting edge and ground only; a selected card keeps its own border</Label>
                <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
                  <CardFace
                    model={{ ...STYLEGUIDE_NUDGE_FACE, id: 'sg.tint.untinted' }}
                    designerView={false}
                    onToggle={() => {}}
                  />
                  <CardFace
                    model={{ ...STYLEGUIDE_NUDGE_FACE, id: 'sg.tint.force', sphereTint: 'force' }}
                    designerView={false}
                    onToggle={() => {}}
                  />
                  <CardFace
                    model={{ ...STYLEGUIDE_ACTION_FACE, id: 'sg.tint.life', sphereTint: 'life' }}
                    designerView={false}
                    onToggle={() => {}}
                  />
                  <CardFace
                    model={{ ...STYLEGUIDE_ACTION_FACE, id: 'sg.tint.selected', sphereTint: 'life', selected: true }}
                    designerView={false}
                    onToggle={() => {}}
                  />
                </div>
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── Medallion (THR-799) ────────────────────────────── */}
          <section id="section-medallion" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>Medallion (THR-799)</SectionHeading>
            <div style={{ marginTop: '1.25rem' }}>
              <GameErrorBoundary>
                <Label>
                  Circular icon frame — outer ring, dark gap, clipping content disc. sm 40 / md 64 / lg 96.
                  lg defaults to full --accent-gold (the single bright-gold element on a ceremonial surface);
                  sm/md default to dim gold. Frames an already-resolved visual — it is not a second art path.
                </Label>
                <Row gap={20}>
                  <Medallion size="sm" title="sm — sphere">
                    <SphereIcon sphere="force" size={20} />
                  </Medallion>
                  <Medallion size="md" title="md — sphere">
                    <SphereIcon sphere="mind" size={30} />
                  </Medallion>
                  <Medallion size="lg" title="lg — sphere (hero)">
                    <SphereIcon sphere="chaos" size={44} />
                  </Medallion>
                  <Medallion size="md" title="md — glyph child">
                    <span style={{ color: 'var(--accent-gold)' }}>{'⚔'}</span>
                  </Medallion>
                  <Medallion size="md" accentColor="#c87533" title="md — custom accentColor" />
                </Row>
                <Label>No children → the fallback glyph, never an empty disc (fail-soft).</Label>
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── BondStrip (THR-2097) ───────────────────────────── */}
          <section id="section-bondstrip" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>BondStrip (THR-2097)</SectionHeading>
            <div style={{ marginTop: '1.25rem', maxWidth: '520px' }}>
              <GameErrorBoundary>
                <Label>
                  A tie between two parties, drawn (rule R4): face, the bond mark, face, the sentence under it.
                  Drawn only while the engine holds the tie. A missing face draws its kind's mark.
                </Label>
                <BondStrip bond={{ left: { name: 'Vael the Unbound', src: null }, right: { name: 'Kael Thornweaver', id: 'sample', src: null } }}>
                  <p style={{ margin: 0, color: 'var(--text-primary)', fontSize: '0.9rem' }}>Kael is bound to you by thread.</p>
                </BondStrip>
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── RowPicture (THR-2103) ──────────────────────────── */}
          <section id="section-rowpicture" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>RowPicture (THR-2103)</SectionHeading>
            <div style={{ marginTop: '1.25rem', maxWidth: '520px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <GameErrorBoundary>
                <Label>
                  The picture a list row leads with (rule R1), at chip size: a circle for a person, the rounded
                  tile for a place, faction, army or relic. The host resolves it; a stranger draws the silhouette.
                </Label>
                {(['agent', 'location', 'faction', 'artifact'] as const).map(kind => (
                  <div key={kind} style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <RowPicture visual={resolveSampleVisual({ id: `sample-${kind}`, kind, name: kind === 'agent' ? 'Ilsa Venn' : 'Harrow' }, null)} />
                    <span style={{ color: 'var(--text-primary)', fontSize: 'var(--text-sm)' }}>{kind === 'agent' ? 'Ilsa Venn' : kind}</span>
                  </div>
                ))}
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── ListHeadingIcon (THR-2103) ─────────────────────── */}
          <section id="section-listheadingicon" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>ListHeadingIcon (THR-2103)</SectionHeading>
            <div style={{ marginTop: '1.25rem', maxWidth: '520px' }}>
              <GameErrorBoundary>
                <Label>A list heading's carved shape, read from LIST_HEADING_ICONS (rule R2). A null row draws nothing.</Label>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--text-tertiary)', fontWeight: 700, fontSize: 'var(--text-xs)' }}>
                  <ListHeadingIcon id="chronicle" />
                  Chronicle
                </span>
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── QuietSlot (THR-2097) ───────────────────────────── */}
          <section id="section-quietslot" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>QuietSlot (THR-2097)</SectionHeading>
            <div style={{ marginTop: '1.25rem', maxWidth: '520px' }}>
              <GameErrorBoundary>
                <Label>An empty state (rule R8): one quiet line in a dashed frame, never a heading over nothing. No gold.</Label>
                <QuietSlot label="Act on Kael">None of your cards works on Kael.</QuietSlot>
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── Modal.Header icon (THR-2101) ───────────────────── */}
          <section id="section-modal-header-icon" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>Modal.Header icon (THR-2101)</SectionHeading>
            <div style={{ marginTop: '1.25rem', maxWidth: '520px' }}>
              <GameErrorBoundary>
                <Label>A dialog heading that names a game idea draws its carved shape (rule R2) from `DIALOG_HEADING_ICONS`: chip size, decorative, in the title's colour. A heading with no idea yet draws none.</Label>
                <div style={{ border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-panel)' }}>
                  <Modal.Header icon={dialogHeadingIcon('chapterLedger')}>Chapter Ledger</Modal.Header>
                </div>
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── FlavorQuote (THR-799) ──────────────────────────── */}
          <section id="section-flavorquote" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>FlavorQuote (THR-799)</SectionHeading>
            <div style={{ marginTop: '1.25rem', maxWidth: '520px' }}>
              <GameErrorBoundary>
                <Label>Inset quote well — ornamental divider, --type-flavor body, right-aligned attribution.</Label>
                <FlavorQuote attribution="Kael Thornweaver">
                  The thread was spun this way from the first. The weave simply reached it.
                </FlavorQuote>
                <Label>divider={'{false}'} — no ornament, for inline section use.</Label>
                <FlavorQuote divider={false}>What is held changes the hand that holds it.</FlavorQuote>
                <Label>
                  No children → renders nothing at all (zone omission, not an empty well). The bordered
                  box below is the StyleGuide's own marker, and is intentionally empty:
                </Label>
                <div style={{ border: '1px dashed var(--border-subtle)', padding: '8px', minHeight: '32px' }}>
                  <FlavorQuote>{null}</FlavorQuote>
                </div>
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── RevealCard (THR-799) ───────────────────────────── */}
          <section id="section-revealcard" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>RevealCard (THR-799)</SectionHeading>
            <div style={{ marginTop: '1.25rem' }}>
              <GameErrorBoundary>
                <Label>
                  Ceremonial presentation tier, composed on Modal (z-60, Escape/backdrop close inherited).
                  Zones: Title → Medallion → Banner → Body → Consequences → Quote → Dismiss, separated by
                  --space-ceremonial. A zone with no data is omitted entirely.
                </Label>
                <Button variant="secondary" size="md" onClick={() => setRevealOpen(true)}>
                  Open Sample RevealCard
                </Button>
                <RevealCard
                  open={revealOpen}
                  onClose={() => setRevealOpen(false)}
                  aria-label="Sample reveal card"
                >
                  <RevealCard.Title>{REVEAL_CATEGORY_TITLES.attachment}</RevealCard.Title>
                  <RevealCard.Medallion title="Old Steel">
                    <SphereIcon sphere="force" size={44} />
                  </RevealCard.Medallion>
                  <RevealCard.Banner>Old Steel</RevealCard.Banner>
                  <RevealCard.Body>
                    A blade carried through three winters and one betrayal. It has learned the shape of the hand.
                  </RevealCard.Body>
                  <RevealCard.Consequences
                    label="What follows"
                    items={[
                      { id: 'c1', title: 'Steadier in a press', desc: 'Force reads one step kinder.', icon: <SphereIcon sphere="force" size={18} /> },
                      { id: 'c2', title: 'Known blade', desc: 'Some will recognise it, and act on that.', icon: <SphereIcon sphere="mind" size={18} /> },
                      { id: 'c3', title: 'A debt of keeping', desc: 'What is held asks to be maintained.', icon: <SphereIcon sphere="matter" size={18} /> },
                    ]}
                  />
                  <RevealCard.Quote attribution="A smith of Darkhollow">
                    {pickFallbackFlavor('attachment', 'styleguide.sample')}
                  </RevealCard.Quote>
                  <RevealCard.Dismiss onClick={() => setRevealOpen(false)} />
                </RevealCard>

                <Label>RevealCard.Frame — the same zone stack with no Modal wrapper, for embedding inside a surface that is already a modal (no nested modals):</Label>
                <div className="frame-ceremonial" style={{ maxWidth: '520px', borderRadius: '12px', background: 'linear-gradient(180deg, var(--bg-deep), var(--bg-abyss))' }}>
                  <RevealCard.Frame>
                    <RevealCard.Title>{REVEAL_CATEGORY_TITLES.action_card}</RevealCard.Title>
                    <RevealCard.Medallion title="Kindle">
                      <SphereIcon sphere="energy" size={44} />
                    </RevealCard.Medallion>
                    <RevealCard.Banner>Kindle the Long Road</RevealCard.Banner>
                    <RevealCard.Quote>{pickFallbackFlavor('action_card', 'styleguide.sample')}</RevealCard.Quote>
                    <RevealCard.Dismiss label="Receive" onClick={() => {}} />
                  </RevealCard.Frame>
                </div>

                <Label>Category titles per reveal kind (REVEAL_CATEGORY_TITLES):</Label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  {REVEAL_KINDS.map((kind) => (
                    <div key={kind} style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
                      <code>{kind}</code> → {REVEAL_CATEGORY_TITLES[kind]}
                    </div>
                  ))}
                </div>
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── Tooltip ────────────────────────────────────────── */}
          <section id="section-tooltip" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>Tooltip</SectionHeading>
            <div style={{ marginTop: '1.25rem' }}>
              <GameErrorBoundary>
                <Label>Hover each target. Tooltip is viewport-aware and positions itself automatically.</Label>
                <Row gap={20}>
                  <Tooltip label="Force Sphere" desc="The raw power of physical momentum and kinetic energy.">
                    <Button variant="secondary" size="sm">Label only</Button>
                  </Tooltip>
                  <Tooltip label="Kael Thornweaver" desc="A wandering mercenary of Storied rank. His blade carries an edge of Old Steel.">
                    <Button variant="secondary" size="sm">Label + desc</Button>
                  </Tooltip>
                  <Tooltip label="Nested tooltip support" desc="Tooltips inside tooltips work up to depth 3.">
                    <span
                      style={{
                        fontSize: 'var(--text-xs)',
                        color: 'var(--text-secondary)',
                        borderBottom: '1px dashed var(--border-subtle)',
                        cursor: 'default',
                      }}
                    >
                      hover text trigger
                    </span>
                  </Tooltip>
                </Row>
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── Dropdown ───────────────────────────────────────── */}
          <section id="section-dropdown" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>Dropdown</SectionHeading>
            <div style={{ marginTop: '1.25rem' }}>
              <GameErrorBoundary>
                <Label>Portal-based. Escape or outside-click closes. Compound: Dropdown.Item.</Label>
                <Dropdown
                  open={dropdownOpen}
                  onOpenChange={setDropdownOpen}
                  trigger={
                    <Button variant="secondary" size="md" onClick={() => setDropdownOpen(!dropdownOpen)}>
                      Open Dropdown ▾
                    </Button>
                  }
                >
                  <Dropdown.Item onClick={() => setDropdownOpen(false)}>Inspect agent</Dropdown.Item>
                  <Dropdown.Item onClick={() => setDropdownOpen(false)}>Move to location</Dropdown.Item>
                  <Dropdown.Item onClick={() => setDropdownOpen(false)}>Dismiss</Dropdown.Item>
                </Dropdown>
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── ProgressBar ────────────────────────────────────── */}
          <section id="section-progressbar" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>ProgressBar</SectionHeading>
            <div style={{ marginTop: '1.25rem', maxWidth: '480px', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <GameErrorBoundary>
                {[0, 0.25, 0.5, 0.75, 1.0].map((progress) => (
                  <div key={progress}>
                    <Label>progress={progress} color="#d4a82f"</Label>
                    <ProgressBar progress={progress} color="#d4a82f" />
                  </div>
                ))}
                <Label>color="#4b0082" (Mythic / doom bar)</Label>
                <ProgressBar progress={0.6} color="#4b0082" />
                <Label>glow=false</Label>
                <ProgressBar progress={0.4} color="#c87533" glow={false} />
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── ProgressBand ───────────────────────────────────── */}
          <section id="section-progressband" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>ProgressBand</SectionHeading>
            <div style={{ marginTop: '1.25rem', maxWidth: '480px', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <GameErrorBoundary>
                <Label>low / mid / high values</Label>
                <ProgressBand label="Prosperity" value={18} />
                <ProgressBand label="Reputation" value={54} />
                <ProgressBand label="Doom" value={87} />
                <Label>with prose label</Label>
                <ProgressBand label="Essence" value={62} prose="recovering slowly" />
                <Label>sphere colors</Label>
                <ProgressBand label="Force" value={40} color="var(--sphere-force, #e87040)" />
                <ProgressBand label="Spirit" value={75} color="var(--sphere-spirit, #a070e8)" />
                <ProgressBand label="Mind" value={30} color="var(--sphere-mind, #70b8e8)" />
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── Divider ────────────────────────────────────────── */}
          <section id="section-divider" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>Divider</SectionHeading>
            <div style={{ marginTop: '1.25rem', maxWidth: '480px', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <GameErrorBoundary>
                <Label>subtle (default)</Label>
                <Divider />
                <Label>gold</Label>
                <Divider gold />
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── EntityLink (THR-1298) ──────────────────────────── */}
          <section id="section-entity-link" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>EntityLink</SectionHeading>
            <div style={{ marginTop: '1.25rem', maxWidth: '520px', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <GameErrorBoundary>
                <Label>With a route — Law 21: a named entity is clickable where a page exists.</Label>
                <p style={{ color: 'var(--text-secondary)' }}>
                  There is blood between them and{' '}
                  <EntityLink id="ind_0" name="Oswen" onOpenEntity={() => {}} />
                  {' — an old wrong that never quite closed.'}
                </p>
                <Label>
                  Without a route — the name still renders, as plain text. Law 25: a control that
                  does nothing does not render, so the fallback is a span and never an inert button.
                </Label>
                <p style={{ color: 'var(--text-secondary)' }}>
                  There is blood between them and <EntityLink id="ind_0" name="Oswen" />
                  {' — an old wrong that never quite closed.'}
                </p>
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── HeldByLine (THR-1155) ──────────────────────────── */}
          <section id="section-held-by-line" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>HeldByLine</SectionHeading>
            <div style={{ marginTop: '1.25rem', maxWidth: '520px', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <GameErrorBoundary>
                <Label>A Realm's seat — the town its court sits in.</Label>
                <HeldByLine
                  holder={{ id: 'faction_0', name: 'hold of Witness Skyfield', isRealm: true, isSeat: true, edgeId: 'e_controls_0' }}
                  onOpenFaction={() => {}}
                />
                <Label>A guild that holds the town its hall stands in — no seat, same line.</Label>
                <HeldByLine
                  holder={{ id: 'faction_def_arcane_circle', name: 'The Arcane Circle', isRealm: false, isSeat: false, edgeId: 'e_controls_1' }}
                  onOpenFaction={() => {}}
                />
                <Label>
                  Unclaimed — Law 4: ground no faction holds is a fact about the world, so it gets
                  a word rather than a missing row.
                </Label>
                <HeldByLine holder={null} onOpenFaction={() => {}} />
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── StepDots ───────────────────────────────────────── */}
          <section id="section-stepdots" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>StepDots</SectionHeading>
            <div style={{ marginTop: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <GameErrorBoundary>
                {[0, 1, 2, 3, 4].map((current) => (
                  <div key={current} style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <StepDots totalSteps={5} currentStepIndex={current} />
                    <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>step {current + 1} of 5</span>
                  </div>
                ))}
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <StepDots totalSteps={3} currentStepIndex={1} size={8} />
                  <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>size=8, 3 steps</span>
                </div>
                {/* THR-1551 — the fight clock: square magnitude pips at the glyph floor,
                    always followed by its word, so it never reads as step dots (Law 10). */}
                {([[0, 'untouched'], [1, 'bloodied'], [2, 'half-broken'], [3, 'failing']] as const).map(([filled, word]) => (
                  <div key={word} style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <StepDots
                      totalSteps={4}
                      currentStepIndex={filled}
                      variant="magnitude"
                      shape="square"
                      size={FIGHT_CLOCK_PIP_SIZE}
                      ariaLabel={word}
                    />
                    <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>shape=square, magnitude — the fight clock, {word}</span>
                  </div>
                ))}
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── Rarity ─────────────────────────────────────────── */}
          <section id="section-rarity" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>Rarity — Badge + BorderBox</SectionHeading>
            <div style={{ marginTop: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <GameErrorBoundary>
                <Label>RarityBadge — all tiers</Label>
                <Row>
                  {RARITY_TIERS.map((tier) => (
                    <span key={tier} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <RarityBadge tier={tier} />
                      <code style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>tier={tier}</code>
                    </span>
                  ))}
                </Row>
                <Label>RarityBorderBox — wraps any content with left-border accent</Label>
                {RARITY_TIERS.map((tier) => (
                  <RarityBorderBox key={tier} tier={tier}>
                    <div style={{ padding: '8px 12px', backgroundColor: 'var(--bg-surface)' }}>
                      <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
                        tier={tier} — <RarityBadge tier={tier} /> entity row content here
                      </span>
                    </div>
                  </RarityBorderBox>
                ))}
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── SphereIcon ─────────────────────────────────────── */}
          <section id="section-spheres" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>SphereIcon</SectionHeading>
            <div style={{ marginTop: '1.25rem' }}>
              <GameErrorBoundary>
                <Label>variant=&quot;base&quot; — size 16, all 12 spheres</Label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', marginBottom: '1rem' }}>
                  {SPHERE_NAMES.map((name) => (
                    <div key={name} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
                      <SphereIcon sphereName={name} size={16} variant="base" />
                      <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>{name}</span>
                    </div>
                  ))}
                </div>
                <Label>variant=&quot;bright&quot; — size 24, all 12 spheres</Label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', marginBottom: '1rem' }}>
                  {SPHERE_NAMES.map((name) => (
                    <div key={name} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
                      <SphereIcon sphereName={name} size={24} variant="bright" />
                      <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>{name}</span>
                    </div>
                  ))}
                </div>
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── ChanceWedge (2026-12-11) ──────────────────── */}
          <section id="section-chance-wedge" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>ChanceWedge — the odds of a step</SectionHeading>
            <div style={{ marginTop: '1.25rem' }}>
              <GameErrorBoundary>
                <Label>
                  A ring filled as far as the step tends to win, in the ladder colour. The word and
                  its chance live in the hover, never drawn.
                </Label>
                {FORECAST_TIER_LADDER.map((tier) => (
                  <div key={tier} style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '0.5rem' }}>
                    <ChanceWedge tier={tier} word={FORECAST_TIER_WORDS[tier]} color={FORECAST_TIER_COLORS[tier]} size={22} label={FORECAST_TIER_WORDS[tier]} />
                    <span style={{ fontSize: 'var(--text-xs)' }}>{FORECAST_TIER_WORDS[tier]}: {FORECAST_TIER_CHANCE_WORDS[tier]}</span>
                  </div>
                ))}
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── FateNeedle (2026-12-11) ──────────────────── */}
          <section id="section-fate-needle" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>FateNeedle — where fate landed</SectionHeading>
            <div style={{ marginTop: '1.25rem' }}>
              <GameErrorBoundary>
                <Label>
                  The step's answer: a spark circles the chance wedge and stops where the roll landed,
                  then settles small beside the answer line. Click a needle to skip; Replay plays them again.
                </Label>
                <FateNeedleGallery />
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── OddsPips / CostPips (THR-890) ──────────────────── */}
          <section id="section-odds-pips" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>OddsPips / CostPips — the odds vocabulary</SectionHeading>
            <div style={{ marginTop: '1.25rem' }}>
              <GameErrorBoundary>
                <Label>
                  Four tiers, five ~{PIP_STEP_PERCENT}% steps each. Shape carries magnitude
                  (colourblind-safe); colour reinforces it.
                </Label>
                {[...PIP_ODDS_TIERS, PIP_PENALTY_TIER].map((tier) => (
                  <div
                    key={tier.id}
                    style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '0.5rem' }}
                  >
                    <span style={{ width: 70, fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
                      {tier.label}
                    </span>
                    {[1, 2, 3, 4, 5].map((step) => {
                      // Reconstruct each step's raw magnitude from the tier's own
                      // band, so this gallery cannot drift from the tiering rule.
                      const percent = tier.minPercent + (step - 1) * PIP_STEP_PERCENT;
                      const value = (tier.id === 'penalty' ? -percent : percent) / 100;
                      return <OddsPips key={step} value={value} />;
                    })}
                  </div>
                ))}

                <Label>CostPips — essence price, never a digit on the card face</Label>
                <Row>
                  {[0, 1, 2, 3, 8].map((cost) => (
                    <span key={cost} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <CostPips cost={cost} />
                      <code style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>cost={cost}</code>
                    </span>
                  ))}
                </Row>
                <Label>CostPips — emphasised (an unaffordable card)</Label>
                <Row>
                  <CostPips cost={3} emphasised />
                </Row>
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── FirstUseCaption (THR-1986) ─────────────────────── */}
          <section id="section-first-use-caption" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>FirstUseCaption — a word that teaches itself once</SectionHeading>
            <div style={{ marginTop: '1.25rem' }}>
              <GameErrorBoundary>
                <Label>
                  One muted line under its panel until the player hovers the panel's tooltip,
                  presses inside it, or presses &ldquo;got it&rdquo; (remembered, Law 51). At most
                  two show at once; the rest wait in table order. Wrap the panel in
                  FirstUseCaptionZone; pass name for a caption about a mortal. Press
                  &ldquo;got it&rdquo; here and it stays dismissed (reset with
                  __DEBUG.resetFirstUseCaptions()).
                </Label>
                <div style={{ maxWidth: 320 }}>
                  <FirstUseCaptionZone id="essence">
                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>Life 50 · Order 50</div>
                    <FirstUseCaption id="essence" />
                  </FirstUseCaptionZone>
                </div>
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── DeltaCluster (THR-1082) ────────────────────────── */}
          <section id="section-delta-cluster" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>DeltaCluster — how much a state changed</SectionHeading>
            <div style={{ marginTop: '1.25rem' }}>
              <GameErrorBoundary>
                <Label>
                  The aftermath's magnitude idiom. Same triangle family as the encounter
                  hand's setback marker — a separate component from `OddsPips`, because
                  pips mean effect on the odds and these mean realised change (Law 10).
                </Label>
                <Row>
                  {([1, 2, 3] as const).map((count) => (
                    <span key={`gain-${count}`} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <DeltaCluster
                        direction="gain"
                        count={count}
                        label={`Stone rose, ${['a slight', 'a clear', 'a great'][count - 1]} amount`}
                      />
                      <code style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>gain ×{count}</code>
                    </span>
                  ))}
                </Row>
                <Row>
                  {([1, 2, 3] as const).map((count) => (
                    <span key={`loss-${count}`} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <DeltaCluster
                        direction="loss"
                        count={count}
                        label={`Standing fell, ${['a slight', 'a clear', 'a great'][count - 1]} amount`}
                      />
                      <code style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>loss ×{count}</code>
                    </span>
                  ))}
                </Row>
                <Label>PATH — a way opening has no scale, so it never draws a run</Label>
                <Row>
                  <DeltaCluster direction="opens" count={1} label="A way opens" />
                </Row>
                <Label>PATH with its own word (THR-1553) — a changed world object, not a way opening</Label>
                <Row>
                  <DeltaCluster direction="opens" count={1} label="the Mire Ox — slain" word="slain" />
                  <DeltaCluster direction="opens" count={1} label="the Mire Den — cleared" word="cleared" />
                  <DeltaCluster direction="opens" count={1} label="the Mire Ox's clock — half-broken" word="half-broken" />
                </Row>
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── CardFace (THR-1002) ─────────────────────────────
              The two card kinds side by side is the whole point of this entry: the
              ticket's claim is that they share a grammar, and the only way to check
              that claim is to look at them together. Different *fields* per context
              are expected (a nudge has a forecast delta and no rarity; a cast has
              rarity, a scale chip and an upkeep channel); different grammar is the
              defect. */}
          <section id="section-card-face" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>CardFace — one face, both cards</SectionHeading>
            <div style={{ marginTop: '1.25rem' }}>
              <GameErrorBoundary>
                <Label>A nudge model and an action model, same primitive</Label>
                <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', marginBottom: '1rem' }}>
                  <CardFace model={STYLEGUIDE_NUDGE_FACE} designerView={false} onToggle={() => {}} />
                  <CardFace model={STYLEGUIDE_ACTION_FACE} designerView={false} onToggle={() => {}} />
                </div>
                <Label>
                  Law 10 — the price is framed so it never reads as odds; a nudge
                  *moves* the odds and draws pips, a cast *rolls* them and draws the
                  forecast tier word
                </Label>
                <Label>selected · dimmed with its reason · designer view</Label>
                <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
                  <CardFace
                    model={{ ...STYLEGUIDE_ACTION_FACE, id: 'sg.action.selected', selected: true }}
                    designerView={false}
                    onToggle={() => {}}
                  />
                  <CardFace
                    model={{
                      ...STYLEGUIDE_ACTION_FACE,
                      id: 'sg.action.blocked',
                      dimmed: true,
                      disabled: true,
                      blockedReason: outOfRangeReason(TARGET_ACTION_CONSTANTS.PRESENCE_REACH_HEXES),
                    }}
                    designerView={false}
                    onToggle={() => {}}
                  />
                  <CardFace
                    model={STYLEGUIDE_NUDGE_FACE}
                    designerView
                    onToggle={() => {}}
                  />
                </div>
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── CardKeywordChip (THR-890) ──────────────────────── */}
          <section id="section-card-keyword-chip" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>CardKeywordChip — the 21 card keywords</SectionHeading>
            <div style={{ marginTop: '1.25rem' }}>
              <GameErrorBoundary>
                <Label>One chip per library card type — the player&apos;s vocabulary</Label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '1rem' }}>
                  {NUDGE_CARD_TYPES.map((type) => (
                    <CardKeywordChip
                      key={type.id}
                      keyword={type.keyword}
                      iconName={NUDGE_CARD_TYPE_ICON_NAMES[type.id]}
                    />
                  ))}
                </div>
                <Label>muted — an unaffordable card</Label>
                <Row>
                  <CardKeywordChip keyword="Boost" iconName={NUDGE_CARD_TYPE_ICON_NAMES.boost} muted />
                </Row>
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── RivalIcon ──────────────────────────────────────── */}
          <section id="section-rivalicon" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>RivalIcon</SectionHeading>
            <div style={{ marginTop: '1.25rem' }}>
              <GameErrorBoundary>
                <Label>2–3 spheres → one small SphereIcon per affinity (THR-1906)</Label>
                <Row gap={24}>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                    <RivalIcon spheres={['chaos', 'force']} size="2rem" />
                    <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>2 spheres</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                    <RivalIcon spheres={['mind', 'spirit', 'entropy']} size="2rem" />
                    <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>3 spheres</span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                    <RivalIcon spheres={['light', 'order']} size="3rem" />
                    <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>size="3rem"</span>
                  </div>
                </Row>
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── SectionHeading ─────────────────────────────────── */}
          <section id="section-sectionheading" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>SectionHeading</SectionHeading>
            <div style={{ marginTop: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <GameErrorBoundary>
                <Label>plain (default)</Label>
                <SectionHeading>Plain Heading</SectionHeading>
                <Label>ornamental (flanking gold rules)</Label>
                <SectionHeading ornamental>Ornamental Heading</SectionHeading>
                <Label>with count</Label>
                <SectionHeading count={12}>With Count</SectionHeading>
                <Label>as="h2"</Label>
                <SectionHeading as="h2">Heading Level 2</SectionHeading>
                <Label>with icon (THR-2103, rule R2 — read from a content table, never a literal)</Label>
                <SectionHeading count={3} icon="rivals">Rival gods</SectionHeading>
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── AnimateMount ───────────────────────────────────── */}
          <section id="section-animatemount" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>AnimateMount</SectionHeading>
            <div style={{ marginTop: '1.25rem' }}>
              <GameErrorBoundary>
                <Label>show prop controls mount/unmount with animation class. Toggle to see enter/exit.</Label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <Button variant="secondary" size="sm" onClick={() => setAnimShown(!animShown)}>
                    {animShown ? 'Hide' : 'Show'} element
                  </Button>
                  <AnimateMount show={animShown} animation="anim-fade-up">
                    <div
                      style={{
                        padding: '12px 16px',
                        backgroundColor: 'var(--bg-surface)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: 'var(--panel-radius)',
                        fontSize: 'var(--text-sm)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      Animated element — animation="anim-fade-up". This div mounts/unmounts with fade-up transition.
                    </div>
                  </AnimateMount>
                </div>
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── DomainCard ─────────────────────────────────────── */}
          <section id="section-domaincard" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>DomainCard</SectionHeading>
            <div style={{ marginTop: '1.25rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', maxWidth: '720px' }}>
              <GameErrorBoundary>
                {(['iron', 'shadow', 'heart', 'star'] as const).map((reach) => (
                  <div key={reach}>
                    <Label>reach="{reach}" tier=2 revealed=true</Label>
                    <DomainCard
                      reach={reach}
                      tier={2}
                      agentName="Kael Thornweaver"
                      revealed={true}
                    />
                  </div>
                ))}
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── ReachStanding (THR-1724) ──────────────────────── */}
          <section id="section-reachstanding" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>ReachStanding</SectionHeading>
            <div style={{ marginTop: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <GameErrorBoundary>
                <Label>layout="inline" — the encounter title row (tier 0–4)</Label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {[0, 1, 2, 3, 4].map((tier) => (
                    <ReachStanding key={tier} reach="stone" tier={tier} layout="inline" />
                  ))}
                </div>
                <Label>layout="stacked" — the sheet's DomainCard · revealed=false</Label>
                <div style={{ display: 'flex', gap: '24px' }}>
                  <ReachStanding reach="eye" tier={3} layout="stacked" />
                  <ReachStanding reach="veil" tier={1} layout="stacked" revealed={false} />
                </div>
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── ActivityIcon ───────────────────────────────────── */}
          <section id="section-activityicon" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>ActivityIcon</SectionHeading>
            <div style={{ marginTop: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <GameErrorBoundary>
                <Label>All 6 kinds at size=18 (default color)</Label>
                <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                  {(['boot', 'swords', 'coin', 'hammer', 'bandage', 'hourglass'] as ActivityKind[]).map((k) => (
                    <div key={k} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                      <ActivityIcon kind={k} size={18} />
                      <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>{k}</span>
                    </div>
                  ))}
                </div>
                <Label>All 6 kinds at size=24, color=var(--accent-gold)</Label>
                <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                  {(['boot', 'swords', 'coin', 'hammer', 'bandage', 'hourglass'] as ActivityKind[]).map((k) => (
                    <div key={k} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                      <ActivityIcon kind={k} size={24} color="var(--accent-gold)" />
                      <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>{k}</span>
                    </div>
                  ))}
                </div>
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── Detail page cluster ───────────────────────────── */}
          <section id="section-detail-page" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>Section / HoverCard</SectionHeading>
            <div style={{ marginTop: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              <GameErrorBoundary>
                <Label>
                  The detail-page cluster — live in the game since THR-1490, which resolved THR-966
                  as <em>mount</em>. Everything here is reached through one dispatcher,
                  {' '}<code>useRefRouter</code>, which reads <code>src/data/surface-registry.ts</code>
                  {' '}to decide what a kind opens — a card or a page opens in the Inspector. Nothing
                  else may open a subject; that is what makes "every link routes by kind" (Law 21) a
                  property of the system rather than of each caller remembering.
                </Label>

                <div>
                  <Label>
                    Whole pages live in the Inspector lab,{' '}
                    <a href="?view=inspector-lab" style={{ color: 'var(--accent-gold)' }}>?view=inspector-lab</a>
                    {' '}(THR-1876): every page kind at docked, wide and Full, from the seeded world, read from the
                    page-layout table. The style guide keeps one sample of each section shape.
                  </Label>
                </div>

                <div>
                  <Label>Section — one renderer per SectionKind, dispatched on `kind`</Label>
                  <div
                    style={{
                      maxWidth: '520px',
                      padding: '1rem',
                      backgroundColor: 'var(--bg-surface)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '4px',
                    }}
                  >
                    {SAMPLE_DETAIL_SECTIONS.map((section) => (
                      <Section key={section.typeId} section={section} />
                    ))}
                  </div>
                </div>

                <div>
                  <Label>LeanBalance in a CardActStrip (the Crossroads row): put weight toward or away in one press. Free, blocked and held.</Label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
                    {SAMPLE_LEAN_REACHES.map(([reach, sphere], i) => (
                      <LeanBalance key={reach} offers={[sampleLean(i, 'toward', reach, sphere, 2, 'full'), sampleLean(i, 'away', reach, sphere, 2, 'half')]} onPlace={() => {}} onLift={() => {}} />
                    ))}
                  </div>
                  <div style={{ maxWidth: '520px', padding: '1rem', backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: '4px' }}>
                    <CardActContext.Provider value={SAMPLE_CARD_ACT_HANDLERS}>
                      <Section section={SAMPLE_CROSSROADS_SECTION} />
                    </CardActContext.Provider>
                  </div>
                </div>

                <div>
                  <Label>
                    HoverCard — Law 20's Tier 1½. In the game it appears beside a name after
                    HOVER_CARD_DELAY_MS of dwell and carries the card's header plus
                    HOVER_CARD_MAX_SECTIONS sections; here it anchors to a stand-in so the surface
                    itself is inspectable
                  </Label>
                  <SampleHoverCardLauncher />
                </div>
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── CulturePhoneticsInspector ─────────────────────── */}
          <section id="section-culture-phonetics" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>CulturePhoneticsInspector</SectionHeading>
            <div style={{ marginTop: '1.25rem', maxWidth: '440px' }}>
              <GameErrorBoundary>
                <Label>Debug panel tab — shows phoneme inventory + sample names per culture. Re-roll samples button regenerates names.</Label>
                <SamplePhoneticInspector />
              </GameErrorBoundary>
            </div>
          </section>

          {/* ── EntityVisual (THR-637) ─────────────────────────── */}
          <section id="section-entity-visual" style={{ marginBottom: SECTION_GAP }}>
            <SectionHeading ornamental>EntityVisual — Entity Visual Header (THR-637)</SectionHeading>
            <div style={{ marginTop: '1.25rem' }}>
              <GameErrorBoundary>
                <EntityVisualDemo />
              </GameErrorBoundary>
            </div>
          </section>

          <div style={{ height: '4rem' }} />
        </div>
      </main>
    </div>
  );
}

// ─── EntityVisual demo (THR-637) ──────────────────────────────────────────────

function mkVisual(partial: Partial<EntityVisualDescriptor> & Pick<EntityVisualDescriptor, 'tier' | 'glyph' | 'kind' | 'alt'>): EntityVisualDescriptor {
  return { gradientIndex: 0, ...partial };
}

function EntityVisualDemo() {
  const heroArt = mkVisual({ tier: 'art', src: '/concept-art/mountains.png', glyph: '', gradientIndex: 4, alt: 'Ashen Peaks', kind: 'location' });
  const heroFallback = mkVisual({ tier: 'fallback', glyph: '', gradientIndex: 2, alt: 'Unmapped Reach', kind: 'location' });
  const portraitArt = mkVisual({ tier: 'art', src: '/portraits/trickster.png', glyph: 'K', gradientIndex: 1, alt: 'Kael', kind: 'agent' });
  const portraitFallback = mkVisual({ tier: 'fallback', glyph: 'S', gradientIndex: 3, alt: 'Serafina', kind: 'agent' });
  const chipArt = mkVisual({ tier: 'art', src: '/portraits/oathkeeper.png', glyph: 'V', gradientIndex: 5, alt: 'Veiren', kind: 'agent' });
  const chipFaction = mkVisual({ tier: 'fallback', glyph: '', gradientIndex: 0, alt: 'The Covenant', kind: 'faction' });
  const monsterArt = mkVisual({ tier: 'art', src: '/portraits/monster.png', glyph: '', gradientIndex: 5, alt: 'Grothmaw the Hollow', kind: 'monster' });
  const monsterFallback = mkVisual({ tier: 'fallback', glyph: '', gradientIndex: 5, alt: 'Grothmaw the Hollow', kind: 'monster' });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <Label>
        Three sizes (hero 16:9 · portrait 3:4 · chip), each shown in the art tier
        (curated image) and the designed fallback tier (authored glyph on an
        id-hashed Threadbare gradient). Fallbacks are deliberate states, never
        placeholder gray.
      </Label>

      <Row>
        <div style={{ width: 280 }}>
          <Label>hero — art</Label>
          <EntityVisual size="hero" descriptor={heroArt} />
        </div>
        <div style={{ width: 280 }}>
          <Label>hero — fallback</Label>
          <EntityVisual size="hero" descriptor={heroFallback} />
        </div>
      </Row>

      <Row>
        <div style={{ width: 120 }}>
          <Label>portrait — art</Label>
          <EntityVisual size="portrait" descriptor={portraitArt} />
        </div>
        <div style={{ width: 120 }}>
          <Label>portrait — fallback</Label>
          <EntityVisual size="portrait" descriptor={portraitFallback} />
        </div>
      </Row>

      <div>
        <Label>chip — art · fallback (person initial) · fallback (faction glyph)</Label>
        <Row>
          <EntityVisual size="chip" descriptor={chipArt} />
          <EntityVisual size="chip" descriptor={portraitFallback} />
          <EntityVisual size="chip" descriptor={chipFaction} />
        </Row>
      </div>

      <div>
        <Label>
          monster (THR-1550) — portrait · chip · fallback. A lair&apos;s beast is never a
          person tile and is not knowledge-gated: its look is public, like its lair.
        </Label>
        <Row>
          <div style={{ width: 120 }}>
            <EntityVisual size="portrait" descriptor={monsterArt} />
          </div>
          <EntityVisual size="chip" descriptor={monsterArt} />
          <EntityVisual size="chip" descriptor={monsterFallback} />
        </Row>
      </div>

      <div>
        <Label>
          monster families (THR-1554) — one pre-baked portrait per family, shared by
          every elite of that family; a family without art falls back to the portrait above.
        </Label>
        <Row>
          {MONSTER_FAMILY_IDS.map((family) => (
            <div key={family} style={{ width: 100, alignSelf: 'flex-start' }} data-testid={`styleguide-monster-family-${family}`}>
              <EntityVisual
                size="portrait"
                descriptor={mkVisual({
                  tier: 'art',
                  src: getMonsterPortraitUrl(family) ?? undefined,
                  glyph: '',
                  gradientIndex: gradientIndexForId(family),
                  alt: MONSTER_FAMILIES[family].cardLine,
                  kind: 'monster',
                })}
              />
              <Label>{family}</Label>
            </div>
          ))}
        </Row>
      </div>

      <div>
        <Label>Fallback gradient palette — {ENTITY_GRADIENT_COUNT} id-hashed gradients</Label>
        <Row>
          {Array.from({ length: ENTITY_GRADIENT_COUNT }, (_, i) => (
            <EntityVisual
              key={i}
              size="chip"
              descriptor={mkVisual({ tier: 'fallback', glyph: '', gradientIndex: i, alt: `gradient ${i}`, kind: 'unknown' })}
            />
          ))}
        </Row>
      </div>
    </div>
  );
}

function SamplePhoneticInspector() {
  const graph = useMemo(() => buildSamplePhoneticGraph(), []);
  return (
    <div style={{ border: '1px solid var(--border-subtle)', borderRadius: '4px', overflow: 'hidden' }}>
      <CulturePhoneticsInspector graph={graph} />
    </div>
  );
}

// ── The 1440p layout contract, live (THR-1819) ───────────────────────────────

/** What each type step is for (sizes only; faces and roles are THR-1833 / THR-1879). */
const TYPE_STEP_ROLES: Record<keyof typeof TYPE_SCALE_REM, string> = {
  xs: 'The floor — labels, metadata, chips',
  sm: 'UI text — values, rows, buttons',
  base: 'Story prose',
  lg: 'Section headings (Cinzel minimum)',
  xl: 'Panel and dialog titles',
  '2xl': 'Screen titles',
};

/** The text-container and height tokens shown beside the frame geometry. */
const TEXT_LAYOUT_TOKENS = [
  '--panel-padding', '--tooltip-max-w', '--hovercard-w', '--toast-w',
  '--stage-compact-w', '--measure-prose', '--modal-max-h', '--dialog-s-w', '--dialog-m-w',
] as const;

/** Re-read on resize so a designer dragging the window sees the tier change. */
function useViewportWidth(): number {
  const [width, setWidth] = useState(() => (typeof window === 'undefined' ? 0 : window.innerWidth));
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => setWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return width;
}

function LayoutContractColumns() {
  const width = useViewportWidth();
  const tier = layoutTierFor(width);
  const rootPx = rootFontPx();
  const rootStyle = typeof document === 'undefined' ? null : getComputedStyle(document.documentElement);
  const live = (name: string) => rootStyle?.getPropertyValue(name).trim() || '—';
  const rowStyle = { display: 'flex', alignItems: 'baseline', gap: '8px', marginBottom: '6px' } as const;
  const codeStyle = { fontSize: 'var(--text-xs)', color: 'var(--text-muted)' } as const;
  return (
    <div style={{ marginTop: '1.5rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }} data-testid="styleguide-layout-contract">
      <div>
        <Label>Type scale — root {rootPx}px, tier {tier}</Label>
        {(Object.keys(TYPE_SCALE_REM) as (keyof typeof TYPE_SCALE_REM)[]).map((step) => (
          <div key={step} style={rowStyle}>
            <span style={{ fontSize: `var(--text-${step})`, color: 'var(--text-primary)' }}>{TYPE_STEP_ROLES[step]}</span>
            <code style={codeStyle}>--text-{step} · {TYPE_SCALE_REM[step]}rem · {remToPx(TYPE_SCALE_REM[step])}px</code>
          </div>
        ))}
      </div>
      <div>
        <Label>Layout — {width}px wide, tier {tier}</Label>
        {[...Object.keys(FRAME_TOKENS_PX.base), ...TEXT_LAYOUT_TOKENS].map((name) => (
          <div key={name} style={rowStyle}>
            <code style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>{name}</code>
            <span style={codeStyle}>{live(name)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
