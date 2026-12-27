/**
 * GodMovesOverlay — the moves open to the god, standing on their hexes.
 *
 * Each move from `map.godMoves` is a small card-shaped mark under its hex: a card move
 * shows the card's price (tinted by the pool that pays), a walk shows the Move icon. The
 * words are in the hover. A press aims the card at that place, or sends the presence.
 * The move the clock is held for breathes in gold.
 *
 * The shape is a card on purpose: numbered discs are the Crossroads' roads, tags are
 * scenes, and a small card on the map means "a card of yours can be played here".
 *
 * Cost: one animation-frame loop writes positions straight to the DOM, only on change.
 *
 * NFP #1: sizes are in `GOD_MOVE_MARK` (`data/god-moves-content.ts`).
 * NFP #4: no camera hides the marks; a move with no hex is not in the list.
 */
import { useEffect, useMemo, useRef, type CSSProperties, type RefObject } from 'react';
import * as THREE from 'three';
import type { GodMoveVM } from '../../../engine/views/godMoves';
import { GOD_MOVE_ARIA, GOD_MOVE_MARK, GOD_MOVE_WALK_ICON } from '../../../data/god-moves-content';
import { getSphereColor } from '../../../data/sphereIcons';
import { hexToWorld } from '../../../lib/worldPosition';
import { HEX_CONSTANTS } from '../scene/HexFillMesh';
import { Icon } from '../../shared/Icon';
import { Tooltip } from '../../shared/Tooltip';
import { MAP_OVERLAY_Z } from './mapOverlayZ';

export interface GodMovesOverlayProps {
  moves: readonly GodMoveVM[];
  /** The move the clock is held for, or null. */
  askedId?: string | null;
  onPress?: (move: GodMoveVM) => void;
  cameraRef: RefObject<THREE.OrthographicCamera | null>;
  canvasWidth: number;
  canvasHeight: number;
  zoomK: number;
}

/** Each move's place among the moves on its hex (0 = leftmost). Exported for tests. */
export function moveSpreadIndex(moves: readonly Pick<GodMoveVM, 'hex'>[]): { index: number; count: number }[] {
  const counts = new Map<string, number>();
  for (const m of moves) counts.set(`${m.hex.col},${m.hex.row}`, (counts.get(`${m.hex.col},${m.hex.row}`) ?? 0) + 1);
  const seen = new Map<string, number>();
  return moves.map(m => {
    const key = `${m.hex.col},${m.hex.row}`;
    const index = seen.get(key) ?? 0;
    seen.set(key, index + 1);
    return { index, count: counts.get(key) ?? 1 };
  });
}

const PULSE_KEYFRAMES = `@keyframes god-move-asked { 0%, 100% { box-shadow: 0 0 4px var(--bg-abyss), 0 0 0 0 var(--veil-gold); } 50% { box-shadow: 0 0 4px var(--bg-abyss), 0 0 10px 3px var(--veil-gold); } }`;

export function GodMovesOverlay({ moves, askedId = null, onPress, cameraRef, canvasWidth, canvasHeight, zoomK }: GodMovesOverlayProps) {
  const spread = useMemo(() => moveSpreadIndex(moves), [moves]);
  const markRefs = useRef<Map<string, HTMLElement>>(new Map());

  useEffect(() => {
    if (moves.length === 0) return;
    let running = true;
    let raf = 0;
    const vec = new THREE.Vector3();
    const last = new Map<Element, string>();
    const hexHeightPx = Math.sqrt(3) * HEX_CONSTANTS.HEX_SIZE * zoomK;
    const drop = hexHeightPx * GOD_MOVE_MARK.DROP_HEX_FRACTION;

    const update = () => {
      if (!running) return;
      const camera = cameraRef.current;
      if (camera) {
        const placed: { x: number; y: number }[] = [];
        moves.forEach((move, i) => {
          const el = markRefs.current.get(move.id);
          if (!el) return;
          const world = hexToWorld(move.hex, HEX_CONSTANTS.HEX_SIZE);
          vec.set(world.x, world.y, 0).project(camera);
          const { index, count } = spread[i];
          const rawX = (vec.x + 1) / 2 * canvasWidth + (index - (count - 1) / 2) * GOD_MOVE_MARK.SPREAD_PX;
          const rawY = (1 - vec.y) / 2 * canvasHeight + drop;
          // A move outside the view stays at the edge of the map: a mark nobody can see is no offer
          // (a played age pressed five hidden marks and claimed nothing).
          const pad = GOD_MOVE_MARK.EDGE_PAD_PX;
          let x = Math.min(Math.max(rawX, pad), Math.max(pad, canvasWidth - pad));
          const y = Math.min(Math.max(rawY, pad), Math.max(pad, canvasHeight - pad));
          // Two marks never share a spot (two places off the same edge would): the later one steps aside.
          const step = x > canvasWidth / 2 ? -GOD_MOVE_MARK.SPREAD_PX : GOD_MOVE_MARK.SPREAD_PX;
          for (let tries = 0; tries < moves.length; tries++) {
            if (!placed.some(p => Math.abs(p.x - x) < GOD_MOVE_MARK.SPREAD_PX && Math.abs(p.y - y) < GOD_MOVE_MARK.HEIGHT_PX)) break;
            x += step;
          }
          placed.push({ x, y });
          const next = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
          if (last.get(el) === next) return;
          last.set(el, next);
          el.style.display = '';
          el.dataset.offMap = x !== rawX || y !== rawY ? 'true' : 'false';
          el.style.transform = next;
        });
      }
      raf = requestAnimationFrame(update);
    };
    raf = requestAnimationFrame(update);
    return () => {
      running = false;
      cancelAnimationFrame(raf);
    };
  }, [moves, spread, cameraRef, canvasWidth, canvasHeight, zoomK]);

  if (moves.length === 0) return null;

  const anchor: CSSProperties = { position: 'absolute', left: 0, top: 0, display: 'none', width: 0, height: 0 };

  return (
    <div
      data-testid="god-moves"
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden', zIndex: MAP_OVERLAY_Z.GOD_MOVES }}
    >
      <style>{PULSE_KEYFRAMES}</style>
      {moves.map(move => {
        const asked = move.id === askedId;
        const tint = move.paySphere ? getSphereColor(move.paySphere) : 'var(--text-primary)';
        return (
          <div
            key={move.id}
            ref={el => {
              if (el) markRefs.current.set(move.id, el);
              else markRefs.current.delete(move.id);
            }}
            style={anchor}
          >
            <div style={{ position: 'absolute', left: -GOD_MOVE_MARK.WIDTH_PX / 2, top: -GOD_MOVE_MARK.HEIGHT_PX / 2, pointerEvents: 'auto' }}>
              <Tooltip label={move.what.charAt(0).toUpperCase() + move.what.slice(1)} desc={move.hover} fit focusable={false}>
                <button
                  type="button"
                  data-testid="god-move"
                  data-god-move={move.id}
                  data-move-kind={move.kind}
                  data-asked={asked ? 'true' : undefined}
                  aria-label={GOD_MOVE_ARIA.replace('{what}', move.what)}
                  onClick={(e) => { e.stopPropagation(); onPress?.(move); }}
                  style={{
                    width: GOD_MOVE_MARK.WIDTH_PX,
                    height: GOD_MOVE_MARK.HEIGHT_PX,
                    borderRadius: GOD_MOVE_MARK.RADIUS_PX,
                    padding: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: 'var(--font-body)',
                    fontWeight: 700,
                    fontSize: 'var(--text-base)',
                    lineHeight: 1,
                    color: 'var(--text-primary)',
                    background: 'var(--bg-abyss)',
                    border: `1.5px solid ${asked ? 'var(--veil-gold)' : 'var(--text-primary)'}`,
                    borderTop: `4px solid ${asked ? 'var(--veil-gold)' : tint}`,
                    boxShadow: '0 0 4px var(--bg-abyss)',
                    animation: asked ? `god-move-asked ${GOD_MOVE_MARK.ASKED_PULSE_S}s ease-in-out infinite` : undefined,
                    cursor: onPress ? 'pointer' : 'default',
                  }}
                >
                  {move.price === null
                    ? <Icon name={GOD_MOVE_WALK_ICON} size="floor" decorative />
                    : move.price}
                </button>
              </Tooltip>
            </div>
          </div>
        );
      })}
    </div>
  );
}
