/**
 * MortalRoadsOverlay — where the god's held mortals are, and where each is walking.
 *
 * - **Every held mortal is named.** The First keeps the ring and name `StoryMarksOverlay`
 *   gives them; every other held mortal gets a thinner ring and their name here, so with
 *   three to six mortals none of them is an anonymous dot.
 * - **A road ahead.** A mortal who has set out shows the road still ahead of them as a
 *   dashed parchment line ending in a small ring on the hex they are making for, and
 *   under their name: "to Hawkgate · 3 hexes", then the story they set out for.
 * - **A lean.** A mortal pulled toward a place with no road chosen yet shows a faint
 *   dotted line straight to it and "drawn toward …": they may never go.
 *
 * The player cannot walk a mortal anywhere, so this is the map's whole answer to "where
 * is she going and why": it shows the mortal's own choice.
 *
 * Cost: positions are written straight to the DOM from one animation-frame loop (no
 * React render per camera move) and only when a value actually changed. The marks
 * re-render only when the host hands a new `mortals` list, which it does when a road
 * changes, never per tick.
 *
 * Parchment, never gold: gold on the map is the Dominion frontier.
 *
 * NFP #1: sizes and opacities are in `MORTAL_ROADS`.
 * NFP #4: no camera, no sprite and an off-screen mortal each hide the mark.
 */
import { useEffect, useRef, type CSSProperties, type RefObject } from 'react';
import * as THREE from 'three';
import { heldMortalCaption, type MapHeldMortalVM } from '../../../engine/views/map/heldMortals';
import { hexToWorld } from '../../../lib/worldPosition';
import type { AgentSpriteGroup } from '../scene/AgentSpriteMesh';
import { HEX_CONSTANTS } from '../scene/HexFillMesh';
import { MAP_OVERLAY_Z } from './mapOverlayZ';
import { mapTextBand } from './mapTextBands';
import { STORY_MARKS, firstRingDiameter } from './StoryMarksOverlay';

export const MORTAL_ROADS = {
  /** A held mortal's ring who is not the First: thinner than the First's, so the First still leads. */
  RING_STROKE_PX: 1.5,
  RING_OPACITY: 0.85,
  NAME_PX: 14,
  /** The line under the name that says where they are going, and the story line under that. */
  CAPTION_PX: 13,
  PURPOSE_PX: 13,
  /** Room one line of the name takes (px), for stacking the caption under the First's name. */
  NAME_LINE_PX: 18,
  /** The road: a dark bed under a dashed parchment line. */
  ROAD_BED_PX: 5,
  ROAD_LINE_PX: 2,
  ROAD_DASH: '7 6',
  ROAD_OPACITY: 0.9,
  /** A lean: thinner, dotted, fainter. */
  LEAN_LINE_PX: 1.5,
  LEAN_DASH: '2 7',
  LEAN_OPACITY: 0.6,
  /** The ring on the hex a road ends at: its share of the hex's on-screen height, with a floor and a ceiling (px). */
  DEST_HEX_FRACTION: 0.34,
  DEST_MIN_PX: 12,
  DEST_MAX_PX: 34,
  /** A name with no portrait on the map (the mortal is inside a town) stands this far above the hex per mortal already named there (px). */
  NAME_ONLY_STEP_PX: 18,
} as const;

export interface MortalRoadsOverlayProps {
  mortals: readonly MapHeldMortalVM[];
  /** False while a lens names the threaded mortals itself: the roads stay, the rings and names rest. */
  showNames: boolean;
  agentSpriteGroupRef: RefObject<AgentSpriteGroup | null>;
  cameraRef: RefObject<THREE.OrthographicCamera | null>;
  canvasWidth: number;
  canvasHeight: number;
  zoomK: number;
}

const HALO = '0 0 3px var(--bg-abyss), 0 0 3px var(--bg-abyss), 0 1px 2px var(--bg-abyss)';

/** The ring diameter on the hex a road ends at. Exported for tests. */
export function destinationRingDiameter(hexHeightPx: number): number {
  return Math.min(MORTAL_ROADS.DEST_MAX_PX, Math.max(MORTAL_ROADS.DEST_MIN_PX, hexHeightPx * MORTAL_ROADS.DEST_HEX_FRACTION));
}

/** An SVG path through screen points. Exported for tests. */
export function roadPath(points: readonly { x: number; y: number }[]): string {
  return points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
}

interface MortalEls {
  anchor: HTMLDivElement | null;
  ring: HTMLDivElement | null;
  text: HTMLDivElement | null;
  bed: SVGPathElement | null;
  line: SVGPathElement | null;
  dest: SVGCircleElement | null;
}

export function MortalRoadsOverlay({
  mortals, showNames, agentSpriteGroupRef, cameraRef, canvasWidth, canvasHeight, zoomK,
}: MortalRoadsOverlayProps) {
  const compact = mapTextBand(zoomK) === 'world';
  const els = useRef<Map<string, MortalEls>>(new Map());
  const slot = (id: string): MortalEls => {
    let entry = els.current.get(id);
    if (!entry) {
      entry = { anchor: null, ring: null, text: null, bed: null, line: null, dest: null };
      els.current.set(id, entry);
    }
    return entry;
  };

  useEffect(() => {
    if (mortals.length === 0) return;
    let running = true;
    let raf = 0;
    const vec = new THREE.Vector3();
    const last = new Map<Element, string>();
    const write = (el: Element | null, key: string, value: string, apply: () => void) => {
      if (!el) return;
      const tag = `${key}:${value}`;
      if (last.get(el) === tag) return;
      last.set(el, tag);
      apply();
    };
    const project = (x: number, y: number) => {
      vec.set(x, y, 0).project(cameraRef.current!);
      return { x: (vec.x + 1) / 2 * canvasWidth, y: (1 - vec.y) / 2 * canvasHeight };
    };
    const projectHex = (hex: { col: number; row: number }) => {
      const world = hexToWorld(hex, HEX_CONSTANTS.HEX_SIZE);
      return project(world.x, world.y);
    };
    const hexHeightPx = Math.sqrt(3) * HEX_CONSTANTS.HEX_SIZE * zoomK;
    const lift = Math.max(STORY_MARKS.SCENE_LIFT_MIN_PX, hexHeightPx * STORY_MARKS.SCENE_LIFT_HEX_FRACTION);
    const destR = destinationRingDiameter(hexHeightPx) / 2;
    const margin = STORY_MARKS.OFFSCREEN_MARGIN_PX;
    const onScreen = (p: { x: number; y: number }) =>
      p.x >= -margin && p.x <= canvasWidth + margin && p.y >= -margin && p.y <= canvasHeight + margin;

    const update = () => {
      if (!running) return;
      if (cameraRef.current) {
        // Mortals named without a portrait, per hex, so two in one town do not overprint.
        const nameOnlyOnHex = new Map<string, number>();
        for (const mortal of mortals) {
          const entry = els.current.get(mortal.agentId);
          if (!entry) continue;
          const sprite = agentSpriteGroupRef.current?.spriteMap.get(mortal.agentId)?.sprite;
          const drawn = !!sprite && sprite.visible;
          const at = drawn ? project(sprite.position.x, sprite.position.y) : projectHex(mortal.hex);
          const ringPx = drawn ? Math.round(firstRingDiameter(sprite.scale.y * zoomK)) : 0;

          // Ring, name and caption.
          const anchor = entry.anchor;
          if (anchor) {
            const shown = onScreen(at);
            let y = at.y;
            let textShift: string;
            if (drawn) {
              // Under the ring; the First's own name (drawn by StoryMarksOverlay) takes one line first.
              const below = ringPx / 2 + STORY_MARKS.FIRST_NAME_GAP_PX + (mortal.isFirst && showNames ? MORTAL_ROADS.NAME_LINE_PX : 0);
              textShift = `translate(-50%, ${below}px)`;
            } else {
              const hexId = `${mortal.hex.col},${mortal.hex.row}`;
              const index = nameOnlyOnHex.get(hexId) ?? 0;
              nameOnlyOnHex.set(hexId, index + 1);
              // The First's bare name already stands at the lift; the others stack above it.
              y = at.y - lift - (mortal.isFirst ? 0 : (index + (showNames ? 1 : 0)) * MORTAL_ROADS.NAME_ONLY_STEP_PX);
              textShift = mortal.isFirst ? 'translate(-50%, 0)' : 'translate(-50%, -100%)';
            }
            write(anchor, 'pos', shown ? `${at.x.toFixed(1)},${y.toFixed(1)}` : 'off', () => {
              anchor.style.display = shown ? '' : 'none';
              if (shown) anchor.style.transform = `translate(${at.x.toFixed(1)}px, ${y.toFixed(1)}px)`;
            });
            const ring = entry.ring;
            write(ring, 'ring', String(ringPx), () => {
              ring!.style.display = ringPx > 0 ? '' : 'none';
              ring!.style.width = `${ringPx}px`;
              ring!.style.height = `${ringPx}px`;
            });
            const text = entry.text;
            write(text, 'shift', textShift, () => { text!.style.transform = textShift; });
          }

          // The road ahead, or the lean.
          const target = mortal.journey ?? mortal.lean;
          const points = mortal.journey
            ? [at, ...mortal.journey.route.map(projectHex)]
            : mortal.lean ? [at, projectHex(mortal.lean.destHex)] : [];
          // Stop the line at the destination ring's edge rather than its centre.
          if (points.length >= 2) {
            const end = points[points.length - 1];
            const prev = points[points.length - 2];
            const dx = end.x - prev.x;
            const dy = end.y - prev.y;
            const len = Math.hypot(dx, dy);
            if (len > destR) points[points.length - 1] = { x: end.x - dx / len * destR, y: end.y - dy / len * destR };
          }
          const d = points.length >= 2 && points.some(onScreen) ? roadPath(points) : '';
          write(entry.bed, 'd', d, () => entry.bed!.setAttribute('d', d));
          write(entry.line, 'd', d, () => entry.line!.setAttribute('d', d));
          const dest = entry.dest;
          const destAt = target ? projectHex(target.destHex) : null;
          const destTag = destAt && d ? `${destAt.x.toFixed(1)},${destAt.y.toFixed(1)},${destR.toFixed(1)}` : 'off';
          write(dest, 'dest', destTag, () => {
            dest!.style.display = destTag === 'off' ? 'none' : '';
            if (destAt && destTag !== 'off') {
              dest!.setAttribute('cx', destAt.x.toFixed(1));
              dest!.setAttribute('cy', destAt.y.toFixed(1));
              dest!.setAttribute('r', destR.toFixed(1));
            }
          });
        }
      }
      raf = requestAnimationFrame(update);
    };
    raf = requestAnimationFrame(update);
    return () => {
      running = false;
      cancelAnimationFrame(raf);
    };
  }, [mortals, showNames, agentSpriteGroupRef, cameraRef, canvasWidth, canvasHeight, zoomK]);

  if (mortals.length === 0) return null;

  const anchorStyle: CSSProperties = { position: 'absolute', left: 0, top: 0, display: 'none', width: 0, height: 0 };

  return (
    <div
      data-testid="mortal-roads"
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden', zIndex: MAP_OVERLAY_Z.MORTAL_ROADS }}
    >
      <svg width={canvasWidth} height={canvasHeight} style={{ position: 'absolute', inset: 0 }} aria-hidden>
        {mortals.map(mortal => {
          const lean = !mortal.journey && !!mortal.lean;
          return (
            <g key={mortal.agentId} data-mortal-road={mortal.agentId} data-mortal-road-kind={mortal.journey ? 'journey' : lean ? 'lean' : 'none'}>
              <path
                ref={el => { slot(mortal.agentId).bed = el; }}
                fill="none"
                stroke="var(--bg-abyss)"
                strokeOpacity={lean ? 0.35 : 0.55}
                strokeWidth={MORTAL_ROADS.ROAD_BED_PX}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                ref={el => { slot(mortal.agentId).line = el; }}
                fill="none"
                stroke="var(--text-primary)"
                strokeOpacity={lean ? MORTAL_ROADS.LEAN_OPACITY : MORTAL_ROADS.ROAD_OPACITY}
                strokeWidth={lean ? MORTAL_ROADS.LEAN_LINE_PX : MORTAL_ROADS.ROAD_LINE_PX}
                strokeDasharray={lean ? MORTAL_ROADS.LEAN_DASH : MORTAL_ROADS.ROAD_DASH}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle
                ref={el => { slot(mortal.agentId).dest = el; }}
                fill="none"
                stroke="var(--text-primary)"
                strokeOpacity={lean ? MORTAL_ROADS.LEAN_OPACITY : MORTAL_ROADS.ROAD_OPACITY}
                strokeWidth={lean ? MORTAL_ROADS.LEAN_LINE_PX : MORTAL_ROADS.ROAD_LINE_PX}
                strokeDasharray={lean ? MORTAL_ROADS.LEAN_DASH : undefined}
                style={{ display: 'none', filter: 'drop-shadow(0 0 2px var(--bg-abyss))' }}
              />
            </g>
          );
        })}
      </svg>
      {mortals.map(mortal => {
        const caption = heldMortalCaption(mortal);
        const named = showNames && !mortal.isFirst;
        const purpose = !compact && mortal.journey?.purpose ? mortal.journey.purpose : null;
        return (
          <div
            key={mortal.agentId}
            ref={el => { slot(mortal.agentId).anchor = el; }}
            data-held-mortal={mortal.agentId}
            style={anchorStyle}
          >
            <div
              ref={el => { slot(mortal.agentId).ring = el; }}
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                display: 'none',
                visibility: named ? 'visible' : 'hidden',
                transform: 'translate(-50%, -50%)',
                borderRadius: '50%',
                border: `${MORTAL_ROADS.RING_STROKE_PX}px solid var(--text-primary)`,
                opacity: MORTAL_ROADS.RING_OPACITY,
                boxShadow: '0 0 6px var(--bg-abyss), inset 0 0 4px var(--bg-abyss)',
                boxSizing: 'border-box',
              }}
            />
            <div
              ref={el => { slot(mortal.agentId).text = el; }}
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                whiteSpace: 'nowrap',
                fontFamily: 'var(--font-body)',
                color: 'var(--text-primary)',
                textShadow: HALO,
                lineHeight: 1.3,
              }}
            >
              {named && (
                <div data-held-mortal-name style={{ fontWeight: 600, fontSize: MORTAL_ROADS.NAME_PX }}>{mortal.name}</div>
              )}
              {caption && (
                <div data-held-mortal-caption style={{ fontSize: MORTAL_ROADS.CAPTION_PX }}>{caption}</div>
              )}
              {purpose && (
                <div data-held-mortal-purpose style={{ fontSize: MORTAL_ROADS.PURPOSE_PX, fontStyle: 'italic', color: 'var(--text-secondary)' }}>
                  for {purpose}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
