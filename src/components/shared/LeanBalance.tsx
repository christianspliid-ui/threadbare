/**
 * LeanBalance — a beam on a pivot, and the god's weight on one end of it.
 *
 * Christian, 2026-12-28: "some kind of balance or weight where you either put your weight to
 * one direction or the other. Use that as a general interaction, fast interaction, but then
 * have the iconography show sort of what the leaning does by having different types of
 * leanings."
 *
 * - **Right end = toward, left end = away.** An end that is not offered is a bare beam.
 * - **The weight wears its kind**: the mark and colour of the Reach the road mostly tests,
 *   struck through when the lean is away from it. The number under it is the price.
 * - **The tip is the forecast.** Under the pointer the beam falls as far as the lean is
 *   likely to turn the mortal, before anything is paid.
 * - **One press** places the weight; it then rests there, ringed gold, and one more press
 *   lifts it. While lifting still returns the essence, the price shows as "+N".
 *
 * A beam on a pivot, never hanging pans: the pan scales mean "a bargain" (`iconRegistry`).
 * Every word is in the hover. The two halves are the hit areas and never move, so the
 * tipping beam cannot slide out from under the pointer.
 */
import { useMemo, useState, type CSSProperties } from 'react';
import type { CardActOffer, CardHeldWeight, LeanTip } from '../../types/detailPage';
import type { ReachDomain } from '../../types/traits';
import { renderCharge } from '../icons/heraldry/charges';
import { Button } from './Button';
import { Tooltip } from './Tooltip';

/** Sizes in px (NFP #1). */
export const LEAN_BALANCE = {
  WIDTH: 112,
  HEIGHT: 62,
  /** The beam's height from the top: the weights stand on it. */
  BEAM_Y: 38,
  WEIGHT: 28,
  PIVOT: 12,
  /** The heraldic marks are drawn in this space; larger leaves more rim around them. */
  MARK_SPACE: 70,
  /** Opacity of a weight not yet placed, and of one that cannot be. */
  REST_OPACITY: 0.85,
  BLOCKED_OPACITY: 0.35,
} as const;

/** How far the beam falls for each forecast, in degrees. */
export const LEAN_TIP_DEG: Readonly<Record<LeanTip, number>> = { full: 12, half: 6, slight: 2 };

type Direction = CardActOffer['direction'];
const SIDES: readonly Direction[] = ['away', 'toward'];

/** The Reach's own mark on a round weight. */
function WeightMark({ reach, sphere, struck, placed }: { reach: ReachDomain; sphere: string; struck: boolean; placed: boolean }) {
  const color = `var(--sphere-${sphere}, var(--text-primary))`;
  const size = LEAN_BALANCE.WEIGHT;
  const charge = useMemo(() => renderCharge(reach, color, size / LEAN_BALANCE.MARK_SPACE, size / 2, size / 2), [reach, color, size]);
  const c = size / 2;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden style={{ display: 'block' }}>
      <circle cx={c} cy={c} r={c - 1.5} fill="var(--bg-abyss)" stroke={placed ? 'var(--accent-gold)' : color} strokeWidth={placed ? 2.5 : 1.5} />
      {/* eslint-disable-next-line react/no-danger */}
      <g dangerouslySetInnerHTML={{ __html: charge }} />
      {struck && (
        <>
          <line x1={size * 0.2} y1={size * 0.8} x2={size * 0.8} y2={size * 0.2} stroke="var(--bg-abyss)" strokeWidth={5} />
          <line x1={size * 0.18} y1={size * 0.82} x2={size * 0.82} y2={size * 0.18} stroke="var(--text-primary)" strokeWidth={2} />
        </>
      )}
    </svg>
  );
}

export interface LeanBalanceProps {
  offers: readonly CardActOffer[];
  held?: CardHeldWeight;
  onPlace: (offer: CardActOffer) => void;
  onLift: () => void;
}

export function LeanBalance({ offers, held, onPlace, onLift }: LeanBalanceProps) {
  const [under, setUnder] = useState<Direction | null>(null);
  const pointed = under ? offers.find(o => o.direction === under && !o.blockedReason) : undefined;
  const fall = held ? { direction: held.direction, deg: LEAN_TIP_DEG.full } : pointed ? { direction: pointed.direction, deg: LEAN_TIP_DEG[pointed.tip] } : null;
  const angle = fall ? (fall.direction === 'toward' ? fall.deg : -fall.deg) : 0;
  const { WIDTH, HEIGHT, BEAM_Y, WEIGHT, PIVOT } = LEAN_BALANCE;
  const blocked = !held && offers.length > 0 && offers.every(o => o.blockedReason !== null);

  return (
    <div data-lean-balance={held ? `held:${held.direction}` : ''} data-lean-angle={angle} style={{ position: 'relative', width: WIDTH, height: HEIGHT, flex: 'none' }}>
      {/* The hit areas: two still halves over the drawing. */}
      {SIDES.map(side => {
        const offer = offers.find(o => o.direction === side);
        const resting = held?.direction === side ? held : undefined;
        const shown = resting ?? offer;
        if (!shown) return null;
        const reason = resting ? null : offer?.blockedReason ?? null;
        const half: CSSProperties = { position: 'absolute', top: 0, left: side === 'away' ? 0 : WIDTH / 2, width: WIDTH / 2, height: HEIGHT, zIndex: 1 };
        return (
          <div key={side} style={half} onPointerEnter={() => setUnder(side)} onPointerLeave={() => setUnder(null)} onFocus={() => setUnder(side)} onBlur={() => setUnder(null)}>
            <Tooltip label={shown.label} desc={reason ? `${reason} ${shown.desc}` : shown.desc} block>
              <Button
                variant="ghost"
                size="sm"
                aria-label={shown.label}
                aria-pressed={!!resting}
                aria-disabled={reason !== null}
                {...(resting ? { 'data-lean-held': side } : { 'data-act-offer': `${offer?.optionIndex}:${side}` })}
                onClick={() => {
                  if (resting) onLift();
                  else if (offer && !reason) onPlace(offer);
                }}
                style={{ width: WIDTH / 2, height: HEIGHT, padding: 0, cursor: reason ? 'not-allowed' : 'pointer' }}
              />
            </Tooltip>
          </div>
        );
      })}

      <div aria-hidden style={{ position: 'absolute', inset: 0, zIndex: 2, pointerEvents: 'none' }}>
        <svg width={WIDTH} height={HEIGHT} style={{ position: 'absolute', inset: 0 }}>
          <path d={`M ${WIDTH / 2} ${BEAM_Y + 1} l ${PIVOT / 2} ${PIVOT} h ${-PIVOT} Z`} fill="var(--text-tertiary)" />
        </svg>
        <div
          data-lean-beam=""
          style={{
            position: 'absolute', inset: 0, transformOrigin: `${WIDTH / 2}px ${BEAM_Y}px`,
            transform: `rotate(${angle}deg)`, transition: 'transform var(--anim-fast) ease-out',
          }}
        >
          <div style={{ position: 'absolute', left: 4, right: 4, top: BEAM_Y - 1.5, height: 3, borderRadius: 2, background: held ? 'var(--accent-gold)' : 'var(--text-tertiary)', opacity: blocked ? LEAN_BALANCE.BLOCKED_OPACITY : 1 }} />
          {SIDES.map(side => {
            const offer = offers.find(o => o.direction === side);
            const resting = held?.direction === side ? held : undefined;
            const shown = resting ?? offer;
            if (!shown) return null;
            const opacity = resting || (under === side && !offer?.blockedReason) ? 1 : offer?.blockedReason ? LEAN_BALANCE.BLOCKED_OPACITY : LEAN_BALANCE.REST_OPACITY;
            return (
              <div key={side} style={{ position: 'absolute', top: BEAM_Y - 1.5 - WEIGHT, [side === 'away' ? 'left' : 'right']: 8, opacity }}>
                <WeightMark reach={shown.reach} sphere={shown.sphere} struck={side === 'away'} placed={!!resting} />
              </div>
            );
          })}
        </div>
        {SIDES.map(side => {
          const offer = offers.find(o => o.direction === side);
          const resting = held?.direction === side ? held : undefined;
          const price = resting ? (resting.refund > 0 ? `+${resting.refund}` : null) : offer ? String(offer.cost) : null;
          if (price === null) return null;
          return (
            <span
              key={side}
              data-lean-price={side}
              style={{
                position: 'absolute', bottom: 0, [side === 'away' ? 'left' : 'right']: 8, width: WEIGHT, textAlign: 'center',
                fontSize: 'var(--text-xs)', fontWeight: 700, lineHeight: 1,
                color: 'var(--text-primary)', opacity: offer?.blockedReason ? LEAN_BALANCE.BLOCKED_OPACITY : 1,
              }}
            >
              {price}
            </span>
          );
        })}
      </div>
    </div>
  );
}
