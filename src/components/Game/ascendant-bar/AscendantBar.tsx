/**
 * AscendantBar — the god rail's body (THR-184; rebuilt from `GOD_RAIL_SECTIONS` by
 * THR-1894, frame plan § F6).
 *
 * The rail is drawn from one list, top to bottom (THR-1828 call 2): the pinned
 * sections (identity; essence with Attention under it), then **the hand**, headed
 * "Your cards", filling the rail's free height, then the folded rows at the foot —
 * Reaches, Mandate, Covenants, Signatures, Hooks — one line each, opening in place
 * above the row. Which sections exist and where they sit is `GOD_RAIL_SECTIONS`; how
 * each draws is `GOD_RAIL_COMPONENTS`; what each shows is the `godRail` view model.
 * Nothing here is a hand-placed section (Law 58).
 *
 * The open set of folded rows is a remembered preference (Law 51,
 * `GOD_RAIL_OPEN_ROWS_KEY`); every row starts closed.
 */
import { useCallback, useContext, useMemo, useState, type CSSProperties, type ReactElement } from 'react';
import type { GameState } from '../../../types/gameState';
import type { AscendantArchetype } from '../../../types/influence';
import type { AscendantIdentity } from '../../../types/remembrance';
import type { CodexRunStateFilter } from '../../Codex/codexRunState';
import { countHooks, countVowFaces } from './HooksBlock';
import { WinPathMarks } from './WinPathMarks';
import styles from './styles.module.css';
import { NEWLY_REVEALED_STYLE, type OpeningRevealShow } from '../GameView/openingReveal';
import type { OpeningRevealSurfaceId } from '../../../data/opening-reveal-table';
import { GOD_RAIL_OPEN_ROW_MAX_VH, GOD_RAIL_OPEN_ROWS_KEY, GOD_RAIL_SECTIONS, type GodRailSectionDef, type GodRailSectionId } from '../../../data/frame-registry';
import { GOD_RAIL_ARIA } from '../../../data/frame-content';
import { godRailSelector, godRailStamp, type GodRailArgs, type GodRailVM } from '../../../engine/views/godRail';
import { readView } from '../../../engine/views/readView';
import { ViewSourceContext } from '../../../contexts/ViewSourceContext';
import { GOD_RAIL_COMPONENTS, type GodRailBag } from '../frame/godRailComponents';
import type { HandRest } from '../frame/HandSection';
import { Tooltip } from '../../shared/Tooltip';
import { Icon } from '../../shared/Icon';
import { useFirstUseCaptionVisible } from '../../shared/FirstUseCaption';
import { GOD_RAIL_DEFINITION_LINE_STYLE, godRailDefinitionLine } from '../frame/godRailDefinitions';

/**
 * THR-2183 — the first-use caption each folded row draws inside its own body. While it
 * shows, the row's definition line steps aside so the same idea never appears twice.
 * Only the Reaches body renders captions inside the row (`godRailComponents.tsx`).
 */
const FOLDED_ROW_OWN_CAPTION: Partial<Record<GodRailSectionId, string>> = { reaches: 'reaches' };

interface AscendantBarProps {
  gameState: GameState;
  archetype: AscendantArchetype;
  ascendantIdentity: AscendantIdentity | null;
  avatarName: string;
  worldVersion: number;
  onOpenSheet: () => void;
  onOpenMandate: () => void;
  onMove?: () => void;
  onInvestiture?: () => void;
  /** Queue a voluntary release of a sustained control (THR-613 §3.4). */
  onReleaseControl?: (effectId: string) => void;
  /** Open the Codex path catalog, optionally pre-filtered to a run state (THR-613 Slice 3b-tail). */
  onOpenCodex?: (filter?: CodexRunStateFilter) => void;
  /** Open an attachment's sheet from a Hooks chip (THR-1330). */
  onOpenAttachment?: (templateNodeId: string) => void;
  /** A quiet first screen (THR-1648): the mandate arrives with the bond. Omitted means shown. */
  showMandate?: boolean;
  /** THR-1792 — centre the map on the god's seat (the Seat line's link). */
  onCenterOnSeat?: (locationId: string) => void;
  /** Walk the presence to a held mortal and stand with them. */
  onStandWith?: (actorId: string) => void;
  /** THR-1837 — the staged opening reveal. Omitted means everything shows. */
  opening?: { show: OpeningRevealShow; newly: ReadonlySet<OpeningRevealSurfaceId> };
  /** THR-1894 — why the hand rests (a moment is open), or null while it answers. */
  handRest?: HandRest;
}

function readOpenRows(): GodRailSectionId[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(GOD_RAIL_OPEN_ROWS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is GodRailSectionId => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function writeOpenRows(rows: readonly GodRailSectionId[]): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(GOD_RAIL_OPEN_ROWS_KEY, JSON.stringify(rows));
  } catch {
    /* private browsing: the choice holds for the session */
  }
}

/** The view model through the session's cache; outside a provider (tests, the style guide) built fresh. */
function useGodRailView(gameState: GameState, args: GodRailArgs): GodRailVM {
  const source = useContext(ViewSourceContext);
  return source
    ? readView(source.runtime, source.state, godRailSelector, args, source.tiles)
    : readView(null, gameState, godRailSelector, args);
}

/**
 * THR-2099 — how many mortals the rail names by face (The First, vows with a mortal
 * counterparty), whether or not their row is open. Read by the `data-rail-faces` debug
 * attribute only. A covenant is always held on a place or a land (`spawnControlEffect`
 * refuses any other target), so the Covenants row has no face to draw.
 */
function railFaceCount(vm: GodRailVM, gameState: GameState): string {
  const first = vm.identity?.first?.visual ? 1 : 0;
  return String(first + countVowFaces(gameState));
}

function FoldedRow({
  def,
  summary,
  summaryTooltipId,
  summaryHover,
  summaryNode,
  open,
  onToggle,
  children,
}: {
  def: GodRailSectionDef;
  summary: string;
  /** Marks in place of the summary words (the Mandate row's ways to win); each carries its own hover. */
  summaryNode?: ReactElement | null;
  /** THR-2252 — a hover on the summary word (the Mandate row's race word). */
  summaryTooltipId?: string;
  /** The reason behind the summary word; wins over `summaryTooltipId` when given. */
  summaryHover?: { label: string; desc: string };
  open: boolean;
  onToggle: () => void;
  children: ReactElement | null;
}) {
  const ownCaption = FOLDED_ROW_OWN_CAPTION[def.id];
  const ownCaptionShowing = useFirstUseCaptionVisible(ownCaption ?? '');
  // THR-2183 — the opened row's definition line: its hover's first sentence.
  const definition = useMemo(() => godRailDefinitionLine(def.tooltipId), [def.tooltipId]);
  const showDefinition = definition !== null && !(ownCaption && ownCaptionShowing);
  // THR-2099 (R2) — the row's carved shape before its word, in the word's colour.
  const label = (
    <span style={{ fontWeight: 700, color: 'var(--text-tertiary)', whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
      {def.icon && <Icon name={def.icon} size="floor" decorative />}
      {def.label}
    </span>
  );
  return (
    <div data-god-rail-section={def.id} data-place="folded" data-open={open ? 'true' : 'false'} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {open && children && (
        <div data-testid={`god-rail-row-body-${def.id}`} style={{ maxHeight: `${GOD_RAIL_OPEN_ROW_MAX_VH}vh`, overflowY: 'auto', minHeight: 0 }}>
          {showDefinition && (
            <p data-testid={`god-rail-row-definition-${def.id}`} style={GOD_RAIL_DEFINITION_LINE_STYLE}>
              {definition}
            </p>
          )}
          {children}
        </div>
      )}
      <button
        type="button"
        className={`focus-ring ${styles.foldedRow}`}
        aria-expanded={open}
        onClick={onToggle}
        data-testid={`god-rail-row-${def.id}`}
      >
        {def.tooltipId ? <Tooltip id={def.tooltipId} focusable={false}>{label}</Tooltip> : label}
        {summaryNode ? (
          <span data-testid={`god-rail-row-summary-${def.id}`} style={{ minWidth: 0, overflow: 'hidden' }}>{summaryNode}</span>
        ) : summary && (
          <span data-testid={`god-rail-row-summary-${def.id}`} style={{ color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>
            {summaryHover
              ? <Tooltip label={summaryHover.label} desc={summaryHover.desc} focusable={false}>{summary}</Tooltip>
              : summaryTooltipId ? <Tooltip id={summaryTooltipId} focusable={false}>{summary}</Tooltip> : summary}
          </span>
        )}
        <Icon name="disclosure" size="floor" decorative style={{ marginLeft: 'auto', flexShrink: 0, transform: open ? 'rotate(180deg)' : 'rotate(90deg)' }} />
      </button>
    </div>
  );
}

export function AscendantBar({
  gameState,
  archetype,
  ascendantIdentity: _ascendantIdentity,
  avatarName,
  worldVersion: _worldVersion,
  onOpenSheet,
  onOpenMandate,
  onMove,
  onInvestiture,
  onReleaseControl,
  onOpenCodex,
  onOpenAttachment,
  showMandate = true,
  onCenterOnSeat,
  onStandWith,
  opening,
  handRest = null,
}: AscendantBarProps) {
  const [openRows, setOpenRows] = useState<GodRailSectionId[]>(() => readOpenRows());
  const toggleRow = useCallback((id: GodRailSectionId) => {
    setOpenRows((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      writeOpenRows(next);
      return next;
    });
  }, []);

  // THR-1307: the Hooks count is the block's own walk, so the row and the block agree.
  const hookCount = countHooks(gameState);
  const args: GodRailArgs = useMemo(() => ({
    primarySphere: archetype.sphereAlignment.primary,
    secondarySphere: archetype.sphereAlignment.secondary,
    archetypeTitle: archetype.title,
    avatarName,
    hookCount,
    stamp: godRailStamp(gameState),
  }), [archetype, avatarName, hookCount, gameState]);
  const vm = useGodRailView(gameState, args);

  const shown = (id: string) => opening?.show[id as OpeningRevealSurfaceId] ?? true;
  const newly = (id: string) => opening?.newly.has(id as OpeningRevealSurfaceId) ?? false;

  // Bodies are plain functions of the bag (no hooks), so a closed row can build its body cheaply.
  const bag: GodRailBag = {
    vm, gameState, shown, newly, handRest,
    onOpenSheet, onOpenMandate, onMove, onInvestiture, onReleaseControl, onOpenCodex, onOpenAttachment, onCenterOnSeat, onStandWith,
  };

  /** Whether a section renders now: its reveal and its gate, and — for a row the list marks `rendersWhenEmpty: false` — whether it holds anything (THR-1814 rule 4). */
  const holdsSomething = (id: GodRailSectionId): boolean =>
    id === 'reaches' || id === 'mandate' || id === 'covenants' || id === 'signatures' || id === 'hooks' ? vm.rows[id].renders : true;
  const gated = (def: GodRailSectionDef): boolean => {
    switch (def.id) {
      case 'identity': return shown('identity');
      case 'essence': return shown('essence');
      case 'hand': return shown('hand');
      case 'reaches': return shown('reaches');
      case 'mandate': return showMandate && shown('mandate');
      // Signatures waits for Reaches, as before.
      case 'signatures': return shown('reaches');
      case 'covenants': return true;
      case 'hooks': return true;
    }
  };
  const renders = (def: GodRailSectionDef): boolean => gated(def) && (def.rendersWhenEmpty || holdsSomething(def.id));

  // The gold reveal ring on a section whose own surface just arrived (Attention and
  // Investiture ring their own rows inside the section).
  const ringed = (def: GodRailSectionDef) =>
    def.revealSurfaces.some((s) => s !== 'attention' && s !== 'investiture' && s !== 'essence_all' && newly(s));
  const ring = (def: GodRailSectionDef, style?: CSSProperties) =>
    ringed(def)
      ? { 'data-newly-revealed': 'true', style: { ...style, ...NEWLY_REVEALED_STYLE } }
      : { style };

  const sections = [...GOD_RAIL_SECTIONS].sort((a, b) => a.order - b.order);
  const visible = sections.filter(renders);
  const pinned = visible.filter((d) => d.place === 'pinned');
  const fill = visible.filter((d) => d.place === 'fill');
  const folded = visible.filter((d) => d.place === 'folded');
  const rowOf = (id: GodRailSectionId) =>
    id === 'reaches' || id === 'mandate' || id === 'covenants' || id === 'signatures' || id === 'hooks' ? vm.rows[id] : null;

  return (
    <aside
      className={styles.bar}
      aria-label={GOD_RAIL_ARIA}
      data-testid="god-rail"
      data-sections-rendered={visible.map((d) => d.id).join(',')}
      data-rail-icons={visible.map((d) => `${d.id}:${d.icon ?? 'none'}`).join(',')}
      data-rail-faces={railFaceCount(vm, gameState)}
      data-rows-open={openRows.filter((id) => folded.some((d) => d.id === id)).join(',')}
    >
      {pinned.map((def) => (
        <div key={def.id} data-god-rail-section={def.id} data-place="pinned" {...ring(def)}>
          {GOD_RAIL_COMPONENTS[def.id](bag)}
        </div>
      ))}
      {fill.map((def) => (
        <div key={def.id} data-god-rail-section={def.id} data-place="fill" {...ring(def, { flex: 1, minHeight: 'auto', display: 'flex', flexDirection: 'column' })}>
          {/* THR-2177 (U3) — min-height auto: the wrapper's floor is the hand's own
              `data-hand-floor` min-height, so the folded rows give way first. */}
          {GOD_RAIL_COMPONENTS[def.id](bag)}
        </div>
      ))}
      {folded.length > 0 && (
        <div data-testid="god-rail-folded-rows" className={styles.foldedRows}>
          {folded.map((def) => (
            <div key={def.id} {...ring(def, { flexShrink: 0 })}>
              <FoldedRow def={def} summary={rowOf(def.id)?.summary ?? ''} summaryNode={def.id === 'mandate' && vm.bodies.mandate && vm.bodies.mandate.paths.length > 0 ? <WinPathMarks paths={vm.bodies.mandate.paths} race={vm.bodies.mandate.race} shape="row" /> : null} summaryTooltipId={rowOf(def.id)?.summaryTooltipId} summaryHover={rowOf(def.id)?.summaryHover} open={openRows.includes(def.id)} onToggle={() => toggleRow(def.id)}>
                {GOD_RAIL_COMPONENTS[def.id](bag)}
              </FoldedRow>
            </div>
          ))}
        </div>
      )}
    </aside>
  );
}
