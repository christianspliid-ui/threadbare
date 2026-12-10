/**
 * CrossroadsMarksOverlay — the roads a held mortal weighs, numbered on the map.
 *
 * Each road of the Crossroads reading that leads somewhere else stands as a numbered
 * disc on its hex (the same number the panel beside the map gives it), with a faint
 * dotted line from the mortal. Pointing at a disc lights its road in the panel; pressing
 * it arms that road's lean there. A road at the mortal's own hex gets no disc: the panel
 * says "here".
 *
 * Cost: one animation-frame loop writes positions straight to the DOM, only on change.
 *
 * NFP #1: sizes are in `CROSSROADS_MARKS`.
 * NFP #4: no camera hides the marks; a road with no hex is not in the list.
 */
import { useEffect, useMemo, useRef, type CSSProperties, type RefObject } from 'react';
import * as THREE from 'three';
import type { HexCoord } from '../../../types';
import { hexToWorld } from '../../../lib/worldPosition';
import type { AgentSpriteGroup } from '../scene/AgentSpriteMesh';
import { HEX_CONSTANTS } from '../scene/HexFillMesh';
import { MAP_OVERLAY_Z } from './mapOverlayZ';
import { STORY_MARKS } from './StoryMarksOverlay';

export const CROSSROADS_MARKS = {
  DISC_PX: 26,
  /** The disc stands this share of the hex's on-screen height above and right of its centre, clear of the place's own picture. */
  LIFT_HEX_FRACTION: 0.26,
  /** Discs that share a hex stand this far apart (px). */
  SPREAD_PX: 30,
  LINE_PX: 1.5,
  LINE_DASH: '2 7',
  LINE_OPACITY: 0.55,
  LINE_OPACITY_LIT: 0.95,
} as const;

/** What the overlay needs: whose roads, and where each numbered one leads. */
export interface CrossroadsMapMarks {
  agentId: string;
  mortalHex: HexCoord | null;
  roads: readonly { rank: number; hex: HexCoord; title: string; marked: boolean }[];
}

export interface CrossroadsMarksOverlayProps {
  marks: CrossroadsMapMarks;
  hoveredRank: number | null;
  onHoverRank?: (rank: number | null) => void;
  onPressRank?: (rank: number) => void;
  agentSpriteGroupRef: RefObject<AgentSpriteGroup | null>;
  cameraRef: RefObject<THREE.OrthographicCamera | null>;
  canvasWidth: number;
  canvasHeight: number;
  zoomK: number;
}

/** Each road's place among the roads on its hex (0 = leftmost). Exported for tests. */
export function roadSpreadIndex(roads: readonly { hex: HexCoord }[]): { index: number; count: number }[] {
  const counts = new Map<string, number>();
  for (const r of roads) counts.set(`${r.hex.col},${r.hex.row}`, (counts.get(`${r.hex.col},${r.hex.row}`) ?? 0) + 1);
  const seen = new Map<string, number>();
  return roads.map(r => {
    const key = `${r.hex.col},${r.hex.row}`;
    const index = seen.get(key) ?? 0;
    seen.set(key, index + 1);
    return { index, count: counts.get(key) ?? 1 };
  });
}

export function CrossroadsMarksOverlay({
  marks, hoveredRank, onHoverRank, onPressRank, agentSpriteGroupRef, cameraRef, canvasWidth, canvasHeight, zoomK,
}: CrossroadsMarksOverlayProps) {
  const spread = useMemo(() => roadSpreadIndex(marks.roads), [marks.roads]);
  const discRefs = useRef<Map<number, HTMLElement>>(new Map());
  const lineRefs = useRef<Map<number, SVGLineElement>>(new Map());

  useEffect(() => {
    if (marks.roads.length === 0) return;
    let running = true;
    let raf = 0;
    const vec = new THREE.Vector3();
    const last = new Map<Element, string>();
    const project = (x: number, y: number) => {
      vec.set(x, y, 0).project(cameraRef.current!);
      return { x: (vec.x + 1) / 2 * canvasWidth, y: (1 - vec.y) / 2 * canvasHeight };
    };
    const hexHeightPx = Math.sqrt(3) * HEX_CONSTANTS.HEX_SIZE * zoomK;
    const lift = hexHeightPx * CROSSROADS_MARKS.LIFT_HEX_FRACTION;
    const margin = STORY_MARKS.OFFSCREEN_MARGIN_PX;

    const update = () => {
      if (!running) return;
      if (cameraRef.current) {
        const sprite = agentSpriteGroupRef.current?.spriteMap.get(marks.agentId)?.sprite;
        let from: { x: number; y: number } | null = null;
        if (sprite && sprite.visible) from = project(sprite.position.x, sprite.position.y);
        else if (marks.mortalHex) {
          const world = hexToWorld(marks.mortalHex, HEX_CONSTANTS.HEX_SIZE);
          from = project(world.x, world.y);
        }
        marks.roads.forEach((road, i) => {
          const world = hexToWorld(road.hex, HEX_CONSTANTS.HEX_SIZE);
          const centre = project(world.x, world.y);
          const { index, count } = spread[i];
          const x = centre.x + lift + (index - (count - 1) / 2) * CROSSROADS_MARKS.SPREAD_PX;
          const y = centre.y - lift;
          const shown = x >= -margin && x <= canvasWidth + margin && y >= -margin && y <= canvasHeight + margin;
          const disc = discRefs.current.get(road.rank);
          if (disc) {
            const next = shown ? `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)` : '';
            if (last.get(disc) !== next) {
              last.set(disc, next);
              disc.style.display = shown ? '' : 'none';
              if (shown) disc.style.transform = next;
            }
          }
          const line = lineRefs.current.get(road.rank);
          if (line) {
            const next = shown && from ? `${from.x.toFixed(1)},${from.y.toFixed(1)},${x.toFixed(1)},${y.toFixed(1)}` : '';
            if (last.get(line) !== next) {
              last.set(line, next);
              line.style.display = next ? '' : 'none';
              if (next && from) {
                line.setAttribute('x1', from.x.toFixed(1));
                line.setAttribute('y1', from.y.toFixed(1));
                line.setAttribute('x2', x.toFixed(1));
                line.setAttribute('y2', y.toFixed(1));
              }
            }
          }
        });
      }
      raf = requestAnimationFrame(update);
    };
    raf = requestAnimationFrame(update);
    return () => {
      running = false;
      cancelAnimationFrame(raf);
    };
  }, [marks, spread, agentSpriteGroupRef, cameraRef, canvasWidth, canvasHeight, zoomK]);

  if (marks.roads.length === 0) return null;

  const anchor: CSSProperties = { position: 'absolute', left: 0, top: 0, display: 'none', width: 0, height: 0 };
  const half = CROSSROADS_MARKS.DISC_PX / 2;

  return (
    <div
      data-testid="crossroads-marks"
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden', zIndex: MAP_OVERLAY_Z.CROSSROADS_MARKS }}
    >
      <svg width={canvasWidth} height={canvasHeight} style={{ position: 'absolute', inset: 0 }} aria-hidden>
        {marks.roads.map(road => (
          <line
            key={road.rank}
            ref={el => {
              if (el) lineRefs.current.set(road.rank, el);
              else lineRefs.current.delete(road.rank);
            }}
            stroke="var(--text-primary)"
            strokeOpacity={hoveredRank === road.rank || road.marked ? CROSSROADS_MARKS.LINE_OPACITY_LIT : CROSSROADS_MARKS.LINE_OPACITY}
            strokeWidth={CROSSROADS_MARKS.LINE_PX}
            strokeDasharray={CROSSROADS_MARKS.LINE_DASH}
            strokeLinecap="round"
            style={{ display: 'none', filter: 'drop-shadow(0 0 2px var(--bg-abyss))' }}
          />
        ))}
      </svg>
      {marks.roads.map(road => {
        const lit = hoveredRank === road.rank || road.marked;
        return (
          <div
            key={road.rank}
            ref={el => {
              if (el) discRefs.current.set(road.rank, el);
              else discRefs.current.delete(road.rank);
            }}
            data-crossroads-mark={road.rank}
            style={anchor}
          >
            <button
              type="button"
              title={road.title}
              aria-label={`${road.rank + 1}. ${road.title}`}
              onMouseEnter={() => onHoverRank?.(road.rank)}
              onMouseLeave={() => onHoverRank?.(null)}
              onClick={(e) => { e.stopPropagation(); onPressRank?.(road.rank); }}
              style={{
                position: 'absolute',
                left: -half,
                top: -half,
                width: CROSSROADS_MARKS.DISC_PX,
                height: CROSSROADS_MARKS.DISC_PX,
                borderRadius: '50%',
                padding: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: 'var(--font-body)',
                fontWeight: 700,
                fontSize: 'var(--text-xs)',
                lineHeight: 1,
                color: lit ? 'var(--bg-abyss)' : 'var(--text-primary)',
                background: lit ? 'var(--text-primary)' : 'var(--bg-abyss)',
                border: '1.5px solid var(--text-primary)',
                boxShadow: '0 0 6px var(--bg-abyss)',
                cursor: onPressRank ? 'pointer' : 'default',
                pointerEvents: 'auto',
              }}
            >
              {road.rank + 1}
            </button>
          </div>
        );
      })}
    </div>
  );
}
