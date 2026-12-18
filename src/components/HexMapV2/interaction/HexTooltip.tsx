import type { HexCoord, GeoParams } from '../../../types';
import type { LocationActivitySummary, AgentActivityThread } from '../../../types/locationActivity';
import { INTERACTION_CONSTANTS } from './HexRaycaster';
import { LOCATION_ACTIVITY_CONSTANTS } from '../../../engine/deriveLocationActivities';
import { geoWord, ELEVATION_WORDS, TEMPERATURE_WORDS, MOISTURE_WORDS } from '../../../data/geo-word-bands';
import { MAP_OVERLAY_Z } from '../overlay/mapOverlayZ';
import { terrainDisplayName } from '../palette/terrainPalette';
import type { BattleHexLine } from './battleHexLine';
import type { LensLine } from '../../../engine/views/lenses/lensTypes';
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  isNudgeDesignerViewEnabled,
  subscribeNudgeDesignerView,
} from '../../Game/encounter-stage/designerView';

/**
 * THR-1848 — the title line wraps inside the box instead of spilling past it
 * (Law 33). For the height estimate, a title is counted as this many px per
 * character at `--text-sm` weight 600, and each wrapped line adds this height.
 * Both are sized for the largest type step (2560, root 112.5%: ~9 px a glyph,
 * 1.3 × ~20 px a line) — over-estimating only lifts the box a little higher,
 * under-estimating drops it onto the hovered hex.
 */
export const TOOLTIP_TITLE_CHAR_PX = 9;
export const TOOLTIP_TITLE_LINE_PX = 27;
/** Horizontal padding inside the box (6px 10px), subtracted from the width cap. */
const TOOLTIP_PADDING_X = 20;

/**
 * 2026-12-16 — where the box goes. It used to sit centred above the hex and, near the
 * top, flip onto it — covering the very place it described, or hiding under the lens
 * bar that sits over the map's top edge. Now it sits beside the hex (right, else left),
 * level with it, and never above this inset from the map's top.
 */
export const TOOLTIP_TOP_INSET_PX = 64;
/** The gap kept to the map's other edges. */
export const TOOLTIP_EDGE_MARGIN_PX = 4;
/** A hex's on-screen radius when the map has not said (tests, a first frame). */
export const TOOLTIP_DEFAULT_HEX_RADIUS_PX = 24;
/** The widest the box grows before its lines wrap. */
export const TOOLTIP_MAX_WIDTH_PX = 280;

export interface TooltipPlacementInput {
  /** The hovered hex's centre on screen. */
  x: number;
  y: number;
  /** The hex's on-screen radius. */
  hexRadius: number;
  /** The box's size. */
  width: number;
  height: number;
  canvasWidth: number;
  canvasHeight: number;
}

/**
 * Where the box's top-left goes: beside the hex on the right, else on the left, level
 * with its centre; only on a map too narrow for either, above (or below) it. Clamped
 * inside the map, below the top inset. Pure.
 */
export function placeHexTooltip(p: TooltipPlacementInput): { left: number; top: number; side: 'right' | 'left' | 'above' | 'below' } {
  const gap = INTERACTION_CONSTANTS.TOOLTIP_OFFSET_Y;
  const m = TOOLTIP_EDGE_MARGIN_PX;
  const clampTop = (t: number) => Math.max(TOOLTIP_TOP_INSET_PX, Math.min(t, p.canvasHeight - p.height - m));
  const level = clampTop(p.y - p.height / 2);
  const right = p.x + p.hexRadius + gap;
  if (right + p.width <= p.canvasWidth - m) return { left: right, top: level, side: 'right' };
  const left = p.x - p.hexRadius - gap - p.width;
  if (left >= m) return { left, top: level, side: 'left' };
  const centred = Math.max(m, Math.min(p.x - p.width / 2, p.canvasWidth - p.width - m));
  const above = p.y - p.hexRadius - gap - p.height;
  if (above >= TOOLTIP_TOP_INSET_PX) return { left: centred, top: above, side: 'above' };
  return { left: centred, top: clampTop(p.y + p.hexRadius + gap), side: 'below' };
}

/**
 * THR-1818 — the river feature reads as a word, the same "River" the hex detail
 * panel's Feature row shows. No icon vocabulary owns map features, and an emoji
 * is outside every one (Law 9), so the word is the honest glyph.
 */
export const HEX_TOOLTIP_RIVER_LABEL = 'River';

interface HexTooltipProps {
  /** The hovered hex's radius on screen, so the box sits beside it (default {@link TOOLTIP_DEFAULT_HEX_RADIUS_PX}). */
  hexRadiusPx?: number;
  /** The place's kind ("Shrine", "City"), drawn under its name with the ground it stands on. */
  placeKind?: string;
  /**
   * Terrain name fallback when no `terrainKey` is given. Always passed through
   * `terrainDisplayName`, so a raw engine key here still renders Title Case.
   */
  terrainName: string;
  /** Hex coordinate for "(col, row)" display */
  coord: HexCoord;
  /** Screen X position from worldToScreen */
  screenX: number;
  /** Screen Y position from worldToScreen */
  screenY: number;
  /** Canvas width — used for horizontal clamping */
  canvasWidth: number;
  /** Canvas height — used for vertical clamping */
  canvasHeight: number;
  /** Raw terrain key — resolved to its display name via `terrainDisplayName` (THR-1818). */
  terrainKey?: string;
  /** Geo parameters for dev debug display */
  geoParams?: GeoParams;
  /** Whether the hex has a river */
  hasRiver?: boolean;
  /**
   * Location activity summary for the primary location on this hex.
   * When provided, replaces the terrain name with location name + murmur prose
   * and adds familiarity-gated agent thread list below.
   */
  locationActivity?: LocationActivitySummary;
  // THR-1898: trade-route lines left the plain tooltip; the Trade lens's hover tells them.
  /**
   * THR-1609: "You walk here as {name}." when the player's avatar stands on this
   * hex — the line that tells the player this figure is their own shape.
   */
  avatarLine?: string;
  /** Sphere tint for the avatar line's marker dot. */
  avatarColor?: string;
  /**
   * THR-2198 — the anomaly ring on this hex, in words, with a ring marker in the
   * halo's own colour so the line and the mark on the map read as one thing.
   */
  anomalyLine?: { text: string; color: string };
  /**
   * THR-1750 — while the Dominion lens is on: "Held ground, by Hesk Crossing".
   * The band word in its colour; the place's page explains the same band.
   */
  dominionLine?: { prefix: string; placeName: string | null; word: string; color: string; pressure?: string | null };
  /** THR-1750 — a band-drop badge on this hex: the `ui.dominion.drop` words + the chronicle line. */
  dominionDrop?: { lead: string; line: string };
  /**
   * THR-1847 — a siege or battle on this hex, in words: the `ui.siege` / `ui.battle`
   * label in the marker's colour, then who is fighting. Built by `battleHexLines`.
   */
  battleLines?: BattleHexLine[];
  /**
   * THR-1878 — the hex lens's lines for this hex while a lens is on ("Maren Ashfold,
   * your First, is here."). Name segments render in the name colour; the hover tier
   * is pointer-events: none, so the names route from the land page, not from here.
   */
  lensLines?: LensLine[];
}

// THR-1451 (Class C): `pct()` drew `73%` on the geo row. The reading exists —
// `HexDetailView` bands the same three parameters to words — so this row takes
// that ladder rather than the numeral. `f2` goes with it: a two-decimal float is
// the same Law 13 violation wearing a different format.

/** The threads whose line no earlier thread already says, in order. */
export function uniqueLines(threads: readonly AgentActivityThread[]): AgentActivityThread[] {
  const seen = new Set<string>();
  return threads.filter(t => (seen.has(t.visibleActivity) ? false : (seen.add(t.visibleActivity), true)));
}

/** Movement phase badge for agent thread entries */
function MovementBadge({ phase }: { phase: AgentActivityThread['movementPhase'] }) {
  if (!phase || phase === 'present') return null;
  const label = phase === 'arriving' ? '→' : '←';
  return (
    <span style={{ color: 'var(--text-tertiary)', marginLeft: 4, fontSize: 'var(--text-xs)' }}>
      {label}
    </span>
  );
}

/**
 * HTML tooltip overlay for the hex map canvas.
 *
 * Positioned beside the hovered hex (`placeHexTooltip`), never on it, and clamped inside
 * the map below the lens bar.
 * No animation on show/hide — tooltip is a data readout, not a dramatic element.
 *
 * When locationActivity is provided, shows:
 *   1. Location name (replaces terrain name)
 *   2. Murmur prose in italic (1-3 lines)
 *   3. Familiarity-gated agent thread list (max TOOLTIP_MAX_NAMED_AGENTS + "(N others)")
 * When not provided, falls back to terrain name + coordinates.
 *
 * Z-index MAP_OVERLAY_Z.HEX_TOOLTIP: top of the map-overlay band, above every
 * label overlay (THR-1665, Law 35) and below the HUD.
 * pointer-events: none so it never intercepts mouse events.
 */
export function HexTooltip({
  hexRadiusPx = TOOLTIP_DEFAULT_HEX_RADIUS_PX,
  placeKind,
  terrainName,
  coord,
  screenX,
  screenY,
  canvasWidth,
  canvasHeight,
  terrainKey,
  geoParams,
  hasRiver,
  locationActivity,
  avatarLine,
  avatarColor,
  anomalyLine,
  dominionLine,
  dominionDrop,
  lensLines,
  battleLines,
}: HexTooltipProps) {
  // THR-1804 — grid coordinates and the raw terrain key are map plumbing; cold
  // playtest round 3 read "Wilderness (18, 11)" as debug info. Designer view only.
  const designerView = useSyncExternalStore(
    subscribeNudgeDesignerView,
    isNudgeDesignerViewEnabled,
    isNudgeDesignerViewEnabled,
  );
  const hasLocationData = locationActivity && locationActivity.agentThreads.length > 0 || locationActivity?.murmurs.length;

  // Estimated tooltip dimensions for clamping
  const murmurLineCount = locationActivity?.murmurs.length ?? 0;
  const threadCount = Math.min(
    locationActivity?.agentThreads.length ?? 0,
    LOCATION_ACTIVITY_CONSTANTS.TOOLTIP_MAX_NAMED_AGENTS,
  );
  const hasOverflow = (locationActivity?.agentThreads.length ?? 0) > LOCATION_ACTIVITY_CONSTANTS.TOOLTIP_MAX_NAMED_AGENTS;

  const estimatedWidth  = hasLocationData || (lensLines?.length ?? 0) > 0 || avatarLine || anomalyLine || battleLines?.length ? 240 : 180;
  const estimatedHeight = geoParams ? 100
    : hasLocationData
      ? 46 + murmurLineCount * 18 + threadCount * 16 + (hasOverflow ? 14 : 0) + 8
      : 46;
  const avatarLineHeight = (avatarLine ? 20 : 0) + (anomalyLine ? 36 : 0);
  const battleLineHeight = (battleLines?.length ?? 0) * 18;

  // Resolve terrain display name through the one display-name map (THR-1818)
  const displayTerrainName = terrainDisplayName(terrainKey || terrainName);
  const titleText = locationActivity ? locationActivity.locationName : displayTerrainName;
  const showRiverSuffix = !!hasRiver && !locationActivity && displayTerrainName !== HEX_TOOLTIP_RIVER_LABEL;
  // The river suffix sits on the title line and wraps with it, so it is measured too.
  const titleRenderedLength = titleText.length + (showRiverSuffix ? ` · ${HEX_TOOLTIP_RIVER_LABEL}`.length : 0);
  const titleCharsPerLine = Math.max(1, Math.floor((estimatedWidth - TOOLTIP_PADDING_X) / TOOLTIP_TITLE_CHAR_PX));
  const titleExtraLines = Math.max(0, Math.ceil(titleRenderedLength / titleCharsPerLine) - 1);
  const titleExtraHeight = titleExtraLines * TOOLTIP_TITLE_LINE_PX;
  // What the place is and the ground it stands on: "Shrine · Plateau".
  const kindLine = locationActivity && placeKind ? `${placeKind} · ${displayTerrainName}` : null;

  // The estimate places the first frame; the box's real size replaces it before paint.
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [measured, setMeasured] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    if (w > 0 && h > 0 && (measured?.w !== w || measured?.h !== h)) setMeasured({ w, h });
  });
  const size = measured ?? {
    w: estimatedWidth,
    h: estimatedHeight + avatarLineHeight + battleLineHeight + titleExtraHeight + (kindLine ? 18 : 0),
  };
  const { left, top } = placeHexTooltip({
    x: screenX, y: screenY, hexRadius: hexRadiusPx,
    width: size.w, height: size.h, canvasWidth, canvasHeight,
  });

  const dimStyle = {
    color:      'var(--text-tertiary)',
    fontSize: 'var(--text-xs)',
    fontWeight:  400 as const,
    fontFamily: 'monospace',
    lineHeight: 1.5,
  };

  // Familiarity-gated agent threads (max named + overflow line)
  // 2026-12-16: a line said once — three strangers "going about their business" read as
  // one line said three times; the rest join the count.
  const namedThreads = uniqueLines(locationActivity?.agentThreads ?? []).slice(0, LOCATION_ACTIVITY_CONSTANTS.TOOLTIP_MAX_NAMED_AGENTS);
  const overflowCount = Math.max(0, (locationActivity?.agentThreads.length ?? 0) - namedThreads.length);

  return (
    <div
      ref={boxRef}
      data-testid="hex-tooltip"
      style={{
        position:      'absolute',
        left:          `${left}px`,
        top:           `${top}px`,
        pointerEvents: 'none',
        zIndex:        MAP_OVERLAY_Z.HEX_TOOLTIP,
        background:    'var(--bg-surface)',
        border:        '1px solid rgba(255,255,255,0.08)',
        borderRadius:  '4px',
        padding:       '6px 10px',
        whiteSpace:    'nowrap',
        userSelect:    'none',
        maxWidth:      `${TOOLTIP_MAX_WIDTH_PX}px`,
      }}
    >
      {/* Primary line: location name (when available) or terrain name */}
      <div
        data-testid="hex-tooltip-title"
        style={{
          color:       'var(--accent-gold)',
          fontSize:    'var(--text-sm)',
          fontWeight:  600,
          fontFamily: 'var(--font-body)',
          lineHeight:  1.3,
          // THR-1848 — the box is `nowrap`; the title must not inherit it, or a
          // long name ("The Shattered Sanctum–Hawkgate Road") runs past the border.
          whiteSpace:  'normal',
          overflowWrap: 'anywhere',
        }}
      >
        {titleText}
        {showRiverSuffix && (
          <span
            data-testid="hex-tooltip-river"
            style={{ color: 'var(--text-secondary)', fontWeight: 400 }}
          >
            {' · '}{HEX_TOOLTIP_RIVER_LABEL}
          </span>
        )}
      </div>

      {kindLine && (
        <div
          data-testid="hex-tooltip-kind"
          style={{ color: 'var(--text-tertiary)', fontSize: 'var(--text-xs)', fontFamily: 'var(--font-body)', lineHeight: 1.4 }}
        >
          {kindLine}
        </div>
      )}

      {/* THR-1847 — the siege ring / crossed swords on this hex, in words */}
      {battleLines?.map(line => (
        <div
          key={line.id}
          data-testid={line.isSiege ? 'hex-tooltip-siege' : 'hex-tooltip-battle'}
          style={{ color: 'var(--text-primary)', fontSize: 'var(--text-xs)', fontFamily: 'var(--font-body)', lineHeight: 1.5, whiteSpace: 'normal' }}
        >
          <span style={{ color: line.color, fontWeight: 600 }}>{line.word}</span>
          {line.rest}
        </div>
      ))}

      {/* THR-2198 — the anomaly ring on this hex, named */}
      {anomalyLine && (
        <div
          data-testid="hex-tooltip-anomaly"
          style={{
            display:    'flex',
            alignItems: 'center',
            gap:        6,
            color:      'var(--text-primary)',
            fontSize:   'var(--text-xs)',
            fontFamily: 'var(--font-body)',
            lineHeight: 1.5,
            whiteSpace: 'normal',
          }}
        >
          <span
            aria-hidden
            style={{
              width: 8, height: 8, borderRadius: '50%', flexShrink: 0,
              border: `2px solid ${anomalyLine.color}`,
            }}
          />
          {anomalyLine.text}
        </div>
      )}

      {/* THR-1750 — the Dominion band of this ground, while the lens is on */}
      {dominionLine && (
        <div
          data-testid="hex-tooltip-dominion"
          style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-xs)', fontFamily: 'var(--font-body)', lineHeight: 1.5 }}
        >
          <span style={{ color: dominionLine.color, fontWeight: 600 }}>{dominionLine.word}</span>
          {dominionLine.prefix.slice(dominionLine.word.length)}
          {dominionLine.placeName && <span style={{ color: 'var(--text-primary)' }}>{dominionLine.placeName}</span>}
          {dominionLine.pressure && (
            <div data-testid="hex-tooltip-dominion-pressure" style={{ whiteSpace: 'normal' }}>{dominionLine.pressure}</div>
          )}
        </div>
      )}
      {/* THR-1878 — the lens's own lines for this hex, while a hex lens is on */}
      {lensLines && lensLines.length > 0 && lensLines.map((line, i) => (
        <div
          key={i}
          data-testid="hex-tooltip-lens-line"
          style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-xs)', fontFamily: 'var(--font-body)', lineHeight: 1.5, whiteSpace: 'normal' }}
        >
          {line.segments.map((seg, j) => seg.ref
            ? <span key={j} data-ref-kind={seg.ref.kind} style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{seg.text}</span>
            : <span key={j}>{seg.text}</span>)}
        </div>
      ))}
      {/* THR-1750 — a band drop: news, never an interrupt */}
      {dominionDrop && (
        <div
          data-testid="hex-tooltip-dominion-drop"
          style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-xs)', fontFamily: 'var(--font-body)', fontStyle: 'italic', lineHeight: 1.5, whiteSpace: 'normal' }}
        >
          {dominionDrop.lead} {dominionDrop.line}
        </div>
      )}

      {/* Secondary line: coordinates — designer view only (THR-1804) */}
      {designerView && (
        <div
          data-testid="hex-tooltip-coords"
          style={{
            color:      'var(--text-secondary)',
            fontSize:   'var(--text-xs)',
            fontWeight: 400,
            fontFamily: 'var(--font-body)',
            lineHeight: 1.4,
            marginBottom: locationActivity ? 4 : 0,
          }}
        >
          ({coord.col}, {coord.row})
          {!locationActivity && terrainKey && terrainKey !== displayTerrainName.toLowerCase() && (
            <span style={{ color: 'var(--text-tertiary)', marginLeft: 4 }}>{terrainKey}</span>
          )}
        </div>
      )}

      {/* The player's own shape on this hex (THR-1609) */}
      {avatarLine && (
        <div
          data-testid="hex-tooltip-avatar-line"
          style={{
            display:    'flex',
            alignItems: 'center',
            gap:        6,
            color:      'var(--text-primary)',
            fontSize:   'var(--text-xs)',
            fontFamily: 'var(--font-body)',
            fontStyle:  'italic',
            lineHeight: 1.5,
            whiteSpace: 'normal',
            marginBottom: 4,
          }}
        >
          <span
            aria-hidden
            style={{
              width: 8, height: 8, borderRadius: '50%', flexShrink: 0,
              border: `2px solid ${avatarColor ?? 'var(--accent-gold)'}`,
            }}
          />
          {avatarLine}
        </div>
      )}

      {/* Location murmur prose — italic, atmospheric */}
      {locationActivity?.murmurs && locationActivity.murmurs.length > 0 && (
        <>
          <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', marginBottom: 4 }} />
          {locationActivity.murmurs.map((murmur, i) => (
            <div
              key={i}
              style={{
                fontStyle:  'italic',
                color:      'var(--text-secondary)',
                fontSize:   'var(--text-xs)',
                fontFamily: 'var(--font-body)',
                lineHeight: 1.5,
                whiteSpace: 'normal',
              }}
            >
              {murmur}
            </div>
          ))}
        </>
      )}

      {/* Agent thread list — familiarity-gated */}
      {namedThreads.length > 0 && (
        <div style={{ marginTop: 6 }}>
          {namedThreads.map((thread) => (
            <div
              key={thread.agentId}
              style={{
                color:      'var(--text-secondary)',
                fontSize: 'var(--text-xs)',
                fontFamily: 'var(--font-body)',
                lineHeight: 1.4,
                display:    'flex',
                alignItems: 'baseline',
                gap:        4,
                whiteSpace: 'normal',
              }}
            >
              <span style={{ color: 'var(--text-tertiary)', fontSize: 'var(--text-xs)' }}>●</span>
              {/* A line wraps rather than ending in "…" — "going about their b…" said nothing. */}
              <span data-testid="hex-tooltip-person" style={{ flex: 1 }}>
                {thread.visibleActivity}
              </span>
              <MovementBadge phase={thread.movementPhase} />
            </div>
          ))}
          {overflowCount > 0 && (
            <div
              style={{
                color:      'var(--text-tertiary)',
                fontSize: 'var(--text-xs)',
                fontFamily: 'var(--font-body)',
                lineHeight: 1.4,
              }}
            >
              <span style={{ color: 'var(--text-tertiary)', fontSize: 'var(--text-xs)' }}>○</span>
              {' '}({overflowCount} {overflowCount === 1 ? 'other' : 'others'})
            </div>
          )}
        </div>
      )}

      {/* Geography, in the words the hex detail view already uses (THR-1451). This
          block was labelled "dev debug" but is not gated on anything — it renders to
          every player who hovers a hex, which is exactly the case Law 13 binds. */}
      {geoParams && (
        <div style={{ marginTop: 2, borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: 2 }}>
          <div style={dimStyle}>
            {geoWord(geoParams.elevation, ELEVATION_WORDS)} · {geoWord(geoParams.temperature, TEMPERATURE_WORDS)}
          </div>
          <div style={dimStyle}>{geoWord(geoParams.moisture, MOISTURE_WORDS)}</div>
        </div>
      )}
    </div>
  );
}
