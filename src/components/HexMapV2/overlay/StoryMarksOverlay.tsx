/**
 * StoryMarksOverlay — where the player's story is happening, drawn over the map.
 *
 * - **The First** — a parchment ring around the First's portrait and their name under it,
 *   at every zoom, so the one mortal the story follows is never an anonymous dot. Inside
 *   a town the map draws no portrait, so their name stands over the town instead.
 * - **Scenes** — a tag standing on the hex of each scene from `map.storyMarkers`: an open
 *   scene reads its name and "waits for you", is lit (a breathing halo, a sheen across
 *   the tag, ripples from its diamond) and opens on click; a scene that just
 *   resolved reads how it went, dimmed, and leaves on its own.
 *
 * Zoom: the widest view (`mapTextBand` world) keeps the marks small — the First's name,
 * an open scene's name, and a bare diamond for a resolved one. Closer in, every tag
 * carries its caption.
 *
 * Cost: positions are written straight to the DOM (no React render per camera move, as
 * `LensNameTags` does) and only when a mark's screen position actually changed. The
 * marks themselves re-render only when the host hands a new `scenes` list, which it
 * does when a scene appears, changes or leaves — never per tick.
 *
 * Parchment, never gold: gold on the map is the Dominion frontier (see StageFocusLayer).
 *
 * NFP #1: sizes, gaps and opacities are in `STORY_MARKS`.
 * NFP #4: no camera, no sprite and no hex each hide the mark instead of throwing.
 */
import { useEffect, useMemo, useRef, type CSSProperties, type RefObject } from 'react';
import * as THREE from 'three';
import type { HexCoord } from '../../../types';
import type { MapStorySceneVM } from '../../../engine/views/map/storyMarkers';
import { hexToWorld } from '../../../lib/worldPosition';
import type { AgentSpriteGroup } from '../scene/AgentSpriteMesh';
import { HEX_CONSTANTS } from '../scene/HexFillMesh';
import { MAP_OVERLAY_Z } from './mapOverlayZ';
import { mapTextBand } from './mapTextBands';

export const STORY_MARKS = {
  /** The First's ring: stroke, and how far it stands off the portrait's edge (px). */
  FIRST_RING_STROKE_PX: 2,
  FIRST_RING_PAD_PX: 4,
  /** The ring's smallest and largest diameter, so it reads at the widest zoom and never swallows a hex up close. */
  FIRST_RING_MIN_PX: 26,
  FIRST_RING_MAX_PX: 120,
  /** Name size under the ring, and the gap to it. */
  FIRST_NAME_PX: 14,
  FIRST_NAME_GAP_PX: 3,
  /** Room the First's bare name takes above a hex when they are inside a place (no portrait): scene tags there stand this much higher. */
  FIRST_NAME_ONLY_STEP_PX: 20,
  /** Scene tag: name and caption sizes. */
  SCENE_TITLE_PX: 14,
  SCENE_CAPTION_PX: 12,
  /** How far above the hex centre a scene tag's foot stands, as a share of the hex's on-screen height, and its floor in px. */
  SCENE_LIFT_HEX_FRACTION: 0.42,
  SCENE_LIFT_MIN_PX: 16,
  /** Vertical step between tags that share a hex (px). */
  SCENE_STACK_STEP_PX: 44,
  SCENE_STACK_STEP_COMPACT_PX: 26,
  /** The diamond at a tag's foot (px). */
  SCENE_DIAMOND_PX: 9,
  /** A resolved scene's opacity. */
  SCENE_RESOLVED_OPACITY: 0.72,
  /** The light on an open scene: seconds per breath of its halo, per sweep of the sheen, per ripple from its diamond. */
  SCENE_HALO_S: 2.8,
  SCENE_SHEEN_S: 4.5,
  SCENE_RIPPLE_S: 2.6,
  /** How far the halo reaches past the tag (px), and the ripple's full diameter (px). */
  SCENE_HALO_REACH_PX: 30,
  SCENE_RIPPLE_PX: 72,
  /** Ripples in flight at once. */
  SCENE_RIPPLES: 3,
  /** The light's colour: candle-warm, brighter than the parchment text so it reads as light, not ink. */
  SCENE_LIGHT: '#ffe9b3',
  /** Marks further than this outside the canvas are hidden (px). */
  OFFSCREEN_MARGIN_PX: 80,
} as const;

/** What the overlay needs to ring and name the First. */
export interface StoryFirstMark {
  agentId: string;
  name: string;
}

export interface StoryMarksOverlayProps {
  first: StoryFirstMark | null;
  /** The First's hex — where their name stands when their portrait is not drawn. */
  firstHex: HexCoord | null;
  scenes: readonly MapStorySceneVM[];
  /** Opens an open scene. Absent → tags are display-only. */
  onSceneClick?: (notificationId: string) => void;
  agentSpriteGroupRef: RefObject<AgentSpriteGroup | null>;
  cameraRef: RefObject<THREE.OrthographicCamera | null>;
  canvasWidth: number;
  canvasHeight: number;
  zoomK: number;
}

const HALO = '0 0 3px var(--bg-abyss), 0 0 3px var(--bg-abyss), 0 1px 2px var(--bg-abyss)';

/** The index of each scene among the scenes on its hex (0 = lowest tag). Exported for tests. */
export function sceneStackIndex(scenes: readonly MapStorySceneVM[]): number[] {
  const seen = new Map<string, number>();
  return scenes.map(s => {
    const key = `${s.hexCol},${s.hexRow}`;
    const index = seen.get(key) ?? 0;
    seen.set(key, index + 1);
    return index;
  });
}

/** The First's ring diameter for a portrait of `portraitPx` on screen. Exported for tests. */
export function firstRingDiameter(portraitPx: number): number {
  const wanted = portraitPx + 2 * STORY_MARKS.FIRST_RING_PAD_PX;
  return Math.min(STORY_MARKS.FIRST_RING_MAX_PX, Math.max(STORY_MARKS.FIRST_RING_MIN_PX, wanted));
}

export function StoryMarksOverlay({
  first, firstHex, scenes, onSceneClick, agentSpriteGroupRef, cameraRef, canvasWidth, canvasHeight, zoomK,
}: StoryMarksOverlayProps) {
  const compact = mapTextBand(zoomK) === 'world';
  const stack = useMemo(() => sceneStackIndex(scenes), [scenes]);
  const firstRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const nameRef = useRef<HTMLDivElement | null>(null);
  const sceneRefs = useRef<Map<string, HTMLElement>>(new Map());

  useEffect(() => {
    if (!first && scenes.length === 0) return;
    let running = true;
    let raf = 0;
    const vec = new THREE.Vector3();
    const last = new Map<HTMLElement, string>();
    const place = (el: HTMLElement, x: number, y: number) => {
      const margin = STORY_MARKS.OFFSCREEN_MARGIN_PX;
      const shown = x >= -margin && x <= canvasWidth + margin && y >= -margin && y <= canvasHeight + margin;
      const next = shown ? `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)` : '';
      if (last.get(el) === next) return;
      last.set(el, next);
      el.style.display = shown ? '' : 'none';
      if (shown) el.style.transform = next;
    };
    const project = (x: number, y: number) => {
      vec.set(x, y, 0).project(cameraRef.current!);
      return { x: (vec.x + 1) / 2 * canvasWidth, y: (1 - vec.y) / 2 * canvasHeight };
    };
    const hexHeightPx = Math.sqrt(3) * HEX_CONSTANTS.HEX_SIZE * zoomK;
    const lift = Math.max(STORY_MARKS.SCENE_LIFT_MIN_PX, hexHeightPx * STORY_MARKS.SCENE_LIFT_HEX_FRACTION);
    const step = compact ? STORY_MARKS.SCENE_STACK_STEP_COMPACT_PX : STORY_MARKS.SCENE_STACK_STEP_PX;
    // -1 = not yet written, 0 = name only (no portrait on the map), >0 = the ring's diameter.
    let lastRingPx = -1;
    const dressFirst = (ringPx: number) => {
      if (ringPx === lastRingPx) return;
      lastRingPx = ringPx;
      const ring = ringRef.current;
      const name = nameRef.current;
      if (!ring || !name) return;
      ring.style.display = ringPx > 0 ? '' : 'none';
      ring.style.width = `${ringPx}px`;
      ring.style.height = `${ringPx}px`;
      name.style.transform = ringPx > 0
        ? `translate(-50%, ${ringPx / 2 + STORY_MARKS.FIRST_NAME_GAP_PX}px)`
        : 'translate(-50%, -100%)';
    };
    const firstHexKey = firstHex ? `${firstHex.col},${firstHex.row}` : null;

    const update = () => {
      if (!running) return;
      const camera = cameraRef.current;
      if (camera) {
        const firstEl = firstRef.current;
        let nameOnly = false;
        if (firstEl && first) {
          const entry = agentSpriteGroupRef.current?.spriteMap.get(first.agentId);
          if (entry && entry.sprite.visible) {
            const at = project(entry.sprite.position.x, entry.sprite.position.y);
            place(firstEl, at.x, at.y);
            dressFirst(Math.round(firstRingDiameter(entry.sprite.scale.y * zoomK)));
          } else if (firstHex) {
            nameOnly = true;
            const world = hexToWorld(firstHex, HEX_CONSTANTS.HEX_SIZE);
            const at = project(world.x, world.y);
            place(firstEl, at.x, at.y - lift);
            dressFirst(0);
          } else if (last.get(firstEl) !== '') {
            last.set(firstEl, '');
            firstEl.style.display = 'none';
          }
        }
        scenes.forEach((scene, i) => {
          const el = sceneRefs.current.get(scene.id);
          if (!el) return;
          const world = hexToWorld({ col: scene.hexCol, row: scene.hexRow }, HEX_CONSTANTS.HEX_SIZE);
          const at = project(world.x, world.y);
          const sharesFirstHex = nameOnly && firstHexKey === `${scene.hexCol},${scene.hexRow}`;
          place(el, at.x, at.y - lift - stack[i] * step - (sharesFirstHex ? STORY_MARKS.FIRST_NAME_ONLY_STEP_PX : 0));
        });
      }
      raf = requestAnimationFrame(update);
    };
    raf = requestAnimationFrame(update);
    return () => {
      running = false;
      cancelAnimationFrame(raf);
    };
  }, [first, firstHex, scenes, stack, compact, agentSpriteGroupRef, cameraRef, canvasWidth, canvasHeight, zoomK]);

  if (!first && scenes.length === 0) return null;

  const anchor: CSSProperties = { position: 'absolute', left: 0, top: 0, display: 'none', width: 0, height: 0 };

  return (
    <div
      data-testid="story-marks"
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden', zIndex: MAP_OVERLAY_Z.STORY_MARKS }}
    >
      {first && (
        <div ref={firstRef} data-story-first={first.agentId} style={anchor}>
          <div
            ref={ringRef}
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              display: 'none',
              transform: 'translate(-50%, -50%)',
              borderRadius: '50%',
              border: `${STORY_MARKS.FIRST_RING_STROKE_PX}px solid var(--text-primary)`,
              boxShadow: '0 0 6px var(--bg-abyss), inset 0 0 4px var(--bg-abyss)',
              boxSizing: 'border-box',
            }}
          />
          <div
            ref={nameRef}
            data-story-first-name
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              whiteSpace: 'nowrap',
              fontFamily: 'var(--font-body)',
              fontWeight: 700,
              fontSize: STORY_MARKS.FIRST_NAME_PX,
              color: 'var(--text-primary)',
              textShadow: HALO,
            }}
          >
            {first.name}
          </div>
        </div>
      )}
      {scenes.map(scene => {
        const open = scene.state === 'open';
        const clickable = open && !!onSceneClick && !!scene.notificationId;
        const bare = compact && !open;
        return (
          <div
            key={scene.id}
            ref={el => {
              if (el) sceneRefs.current.set(scene.id, el);
              else sceneRefs.current.delete(scene.id);
            }}
            data-story-scene={scene.id}
            data-story-scene-state={scene.state}
            style={anchor}
          >
            <div
              role={clickable ? 'button' : undefined}
              tabIndex={clickable ? 0 : undefined}
              title={clickable ? `Open ${scene.title}` : undefined}
              onClick={clickable ? (e) => { e.stopPropagation(); onSceneClick!(scene.notificationId!); } : undefined}
              onKeyDown={clickable ? (e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return;
                e.preventDefault();
                onSceneClick!(scene.notificationId!);
              } : undefined}
              style={{
                position: 'absolute',
                left: 0,
                bottom: 0,
                transform: 'translateX(-50%)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 2,
                opacity: open ? 1 : STORY_MARKS.SCENE_RESOLVED_OPACITY,
                pointerEvents: clickable ? 'auto' : 'none',
                cursor: clickable ? 'pointer' : undefined,
              }}
            >
              {!bare && (
                <div style={{ position: 'relative' }}>
                  {open && (
                    <div
                      aria-hidden
                      className="story-mark-light"
                      style={{
                        position: 'absolute',
                        inset: -STORY_MARKS.SCENE_HALO_REACH_PX,
                        borderRadius: '50%',
                        background: `radial-gradient(closest-side, color-mix(in srgb, ${STORY_MARKS.SCENE_LIGHT} 80%, transparent) 30%, color-mix(in srgb, ${STORY_MARKS.SCENE_LIGHT} 30%, transparent) 60%, transparent)`,
                        mixBlendMode: 'screen',
                        animation: `storyMarkHalo ${STORY_MARKS.SCENE_HALO_S}s ease-in-out infinite`,
                      }}
                    />
                  )}
                  <div
                    style={{
                      position: 'relative',
                      overflow: 'hidden',
                      padding: compact ? '1px 7px' : '3px 9px 4px',
                      borderRadius: 4,
                      background: 'color-mix(in srgb, var(--bg-abyss) 86%, transparent)',
                      border: `1px solid ${open ? STORY_MARKS.SCENE_LIGHT : 'color-mix(in srgb, var(--text-primary) 35%, transparent)'}`,
                      boxShadow: open ? `0 0 14px 2px color-mix(in srgb, ${STORY_MARKS.SCENE_LIGHT} 60%, transparent)` : undefined,
                      whiteSpace: 'nowrap',
                      textAlign: 'center',
                      fontFamily: 'var(--font-body)',
                      lineHeight: 1.15,
                    }}
                  >
                    <div data-story-scene-title style={{ fontWeight: 700, fontSize: STORY_MARKS.SCENE_TITLE_PX, color: 'var(--text-primary)' }}>
                      {scene.title}
                    </div>
                    {!compact && (
                      <div data-story-scene-caption style={{ fontStyle: 'italic', fontSize: STORY_MARKS.SCENE_CAPTION_PX, color: 'var(--text-secondary, var(--text-primary))' }}>
                        {scene.caption}
                      </div>
                    )}
                    {open && (
                      <div
                        aria-hidden
                        data-story-scene-sheen
                        className="story-mark-light"
                        style={{
                          position: 'absolute',
                          top: 0,
                          bottom: 0,
                          left: 0,
                          width: '34%',
                          background: `linear-gradient(90deg, transparent, color-mix(in srgb, ${STORY_MARKS.SCENE_LIGHT} 60%, transparent), transparent)`,
                          transform: 'translateX(-160%) skewX(-20deg)',
                          animation: `storyMarkSheen ${STORY_MARKS.SCENE_SHEEN_S}s ease-in-out infinite`,
                          pointerEvents: 'none',
                        }}
                      />
                    )}
                  </div>
                </div>
              )}
              <div aria-hidden style={{ position: 'relative', width: STORY_MARKS.SCENE_DIAMOND_PX, height: STORY_MARKS.SCENE_DIAMOND_PX }}>
                {open && Array.from({ length: STORY_MARKS.SCENE_RIPPLES }, (_, r) => (
                  <div
                    key={r}
                    className="story-mark-light"
                    style={{
                      position: 'absolute',
                      left: '50%',
                      top: '50%',
                      width: STORY_MARKS.SCENE_RIPPLE_PX,
                      height: STORY_MARKS.SCENE_RIPPLE_PX,
                      borderRadius: '50%',
                      border: `2px solid ${STORY_MARKS.SCENE_LIGHT}`,
                      boxShadow: `0 0 8px ${STORY_MARKS.SCENE_LIGHT}`,
                      boxSizing: 'border-box',
                      opacity: 0,
                      transform: 'translate(-50%, -50%) scale(0.25)',
                      animation: `storyMarkRipple ${STORY_MARKS.SCENE_RIPPLE_S}s ease-out ${(r * STORY_MARKS.SCENE_RIPPLE_S) / STORY_MARKS.SCENE_RIPPLES}s infinite`,
                    }}
                  />
                ))}
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    transform: 'rotate(45deg)',
                    background: open ? STORY_MARKS.SCENE_LIGHT : 'color-mix(in srgb, var(--text-primary) 55%, var(--bg-abyss))',
                    border: '1px solid var(--bg-abyss)',
                    boxShadow: open ? `0 0 10px 2px ${STORY_MARKS.SCENE_LIGHT}` : undefined,
                  }}
                />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
