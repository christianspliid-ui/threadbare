/**
 * The chance wedge: a ring filled as far as a step really wins.
 *
 * Christian, 2026-12-11, chose this mark for a scene's odds ("Chance wedge")
 * under the rule "move the concept word to the tooltip, use the icon in the UI".
 * The fill is the tier's measured win share (`FORECAST_TIER_WEDGE_SHARE`), the
 * colour is the tier's ladder colour, and the odds word with its chance line
 * lives in the hover and the aria-label. Symbol page row: "Odds of a step".
 */

import { FORECAST_TIER_WEDGE_SHARE } from '../../data/nudge-stage-content';
import type { ForecastTier } from '../../types/traces/encounter-traces';

/** Ring stroke as a share of the mark's size. */
const WEDGE_RING_WIDTH_SHARE = 0.09;
/** Gap between the ring and the wedge, as a share of the mark's size. */
const WEDGE_RING_GAP_SHARE = 0.07;
/** Opacity of the empty part of the dial, so the unfilled share still reads. */
const WEDGE_EMPTY_ALPHA = 0.16;

/** SVG path for a pie slice from 12 o'clock, clockwise, covering `share` of a circle. */
export function wedgePath(cx: number, cy: number, r: number, share: number): string {
  const s = Math.max(0, Math.min(1, share));
  if (s <= 0) return '';
  if (s >= 0.9999) {
    return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.001} ${cy - r} Z`;
  }
  const angle = s * 2 * Math.PI;
  const x = cx + r * Math.sin(angle);
  const y = cy - r * Math.cos(angle);
  const large = s > 0.5 ? 1 : 0;
  return `M ${cx} ${cy} L ${cx} ${cy - r} A ${r} ${r} 0 ${large} 1 ${x.toFixed(3)} ${y.toFixed(3)} Z`;
}

/** SVG path for a pie slice between two shares of the circle, clockwise from 12 o'clock. */
export function arcSlicePath(cx: number, cy: number, r: number, from: number, to: number): string {
  const a = Math.max(0, Math.min(1, Math.min(from, to)));
  const b = Math.max(0, Math.min(1, Math.max(from, to)));
  if (b - a <= 0) return '';
  if (a <= 0) return wedgePath(cx, cy, r, b);
  const p = (t: number) => [cx + r * Math.sin(t * 2 * Math.PI), cy - r * Math.cos(t * 2 * Math.PI)].map((v) => v.toFixed(3));
  const [x1, y1] = p(a);
  const [x2, y2] = p(b);
  return `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${b - a > 0.5 ? 1 : 0} 1 ${x2} ${y2} Z`;
}

/** A slice drawn over the dial: what a card adds (or takes) on top of the step's chance. */
export interface WedgeSlice {
  readonly from: number;
  readonly to: number;
  readonly color: string;
}

export function ChanceWedge({
  tier,
  color,
  size = 18,
  label,
  testId,
  word,
  share: shareOverride,
  slice,
  baseOpacity = 1,
}: {
  tier?: ForecastTier | string;
  /** The tier's ladder colour. */
  color: string;
  size?: number;
  /** Spoken name; omit when a parent already names the mark. */
  label?: string;
  testId?: string;
  /** The odds word, carried as data for tests and tools, never drawn. */
  word?: string;
  /** Fill this share instead of the tier's (a probability, or 0 for a bare push). */
  share?: number;
  /** A brighter slice on top: a card's push, or a setback carved away. */
  slice?: WedgeSlice;
  /** Opacity of the base fill when a slice is drawn over it. */
  baseOpacity?: number;
}) {
  const share = shareOverride ?? FORECAST_TIER_WEDGE_SHARE[tier as ForecastTier] ?? 0.5;
  const c = size / 2;
  const ringWidth = Math.max(1, size * WEDGE_RING_WIDTH_SHARE);
  const ringR = c - ringWidth / 2;
  const wedgeR = ringR - ringWidth / 2 - Math.max(1, size * WEDGE_RING_GAP_SHARE);
  return (
    <svg
      data-testid={testId}
      data-forecast-tier={tier}
      data-forecast-word={word}
      data-chance-share={share.toFixed(2)}
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={{ display: 'inline-block', flexShrink: 0, verticalAlign: 'middle', color }}
    >
      <circle cx={c} cy={c} r={wedgeR} fill="currentColor" opacity={WEDGE_EMPTY_ALPHA} />
      <circle cx={c} cy={c} r={ringR} fill="none" stroke="currentColor" strokeWidth={ringWidth} />
      <path d={wedgePath(c, c, wedgeR, share)} fill="currentColor" opacity={baseOpacity} style={{ transition: 'd 0.3s ease' }} />
      {/* The slice reaches into the ring's gap, so a card's push stands out from the dial. */}
      {slice && <path d={arcSlicePath(c, c, ringR - ringWidth / 2, slice.from, slice.to)} fill={slice.color} />}
    </svg>
  );
}
