/**
 * The fate needle: a spark circles the step's chance wedge and stops where the
 * roll landed. Christian chose it on 2026-12-11 ("Needle on the wedge") to make
 * the moment fate answers a choice felt. The plan (where, how long, which
 * flourish) is pure and lives in `fateNeedlePlan.ts`; this draws it.
 *
 * Plays once when it mounts, large, then settles small beside the answer with
 * the spark left where it landed. A click skips to the end; reduced motion
 * shows the end at once (Law 44: nothing is carried by motion alone, the answer
 * line beside it says the same thing in words).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { arcSlicePath, wedgePath } from './ChanceWedge';
import { Tooltip } from './Tooltip';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { classifyForecast } from '../../engine/resolutionService';
import type { StepFateView } from '../../engine/views/stage/types';
import {
  FATE_NEEDLE_FLOURISH_MS,
  FATE_NEEDLE_PLAY_PX,
  FATE_NEEDLE_REST_PX,
  FATE_NEEDLE_TOOLTIP_LABEL,
  fateNeedleLine,
  FATE_NEEDLE_TOOLTIP_TAIL,
  fateNumbersLine,
  fateNeedleAngle,
  planFateNeedle,
  type FateNeedlePlan,
} from './fateNeedlePlan';

/** Drawing units: the needle is drawn on a 200-unit square and scaled. */
const VIEW = 200;
const C = VIEW / 2;
const RING_R = 86;
const RING_W = 8;
const FILL_R = 74;
const SLICE_R = 82;
const SPARK_R = 9;
const HUB_R = 5;
const PULSE_GROW = 30;
const RAY_INNER = 96;
const RAY_OUTER = 128;
const RAY_COUNT = 12;
const TAIL_TURNS = 0.18;
const TAIL_POINTS = 14;
/** How long the needle takes to shrink to its resting size. */
const SETTLE_MS = 450;

const COLOR = {
  loss: 'rgb(var(--veil-loss-rgb) / 1)',
  gold: 'rgb(var(--veil-gold-rgb) / 1)',
  push: 'rgb(var(--veil-gold-rgb) / 1)',
  spark: 'var(--text-bright, #fff3c8)',
};

/** Fill colour by the odds word the chance carries, so the dial reads like the header's wedge. */
function fillColor(share: number): string {
  return `rgb(var(--forecast-${classifyForecast(share)}-rgb) / 1)`;
}

const point = (r: number, s: number): [number, number] => [
  C + r * Math.sin(s * 2 * Math.PI),
  C - r * Math.cos(s * 2 * Math.PI),
];

/** Needles played this page load; the first few play long so the player learns them. UI-only. */
let needlesPlayed = 0;

export function FateNeedle({
  fate,
  delayMs = 0,
  testId = 'fate-needle',
}: {
  fate: StepFateView;
  /** Wait this long before the spin, so it plays once the screen around it has arrived. */
  delayMs?: number;
  testId?: string;
}) {
  const reduced = usePrefersReducedMotion();
  // The model is rebuilt every tick; key the plan on the roll's values, not the
  // object, so a re-render never restarts the spin.
  const [shownBefore] = useState(() => needlesPlayed);
  const { roll, probability, cardFreeProbability, outcome, cardSwing } = fate;
  const plan: FateNeedlePlan = useMemo(
    () => planFateNeedle({ roll, probability, cardFreeProbability, outcome, cardSwing }, shownBefore),
    [roll, probability, cardFreeProbability, outcome, cardSwing, shownBefore],
  );
  const [done, setDone] = useState(reduced);
  const [settled, setSettled] = useState(reduced);
  const spark = useRef<SVGCircleElement>(null);
  const hand = useRef<SVGLineElement>(null);
  const tail = useRef<SVGPathElement>(null);
  const pulse = useRef<SVGCircleElement>(null);
  const flash = useRef<SVGPathElement>(null);
  const rays = useRef<SVGGElement>(null);
  const skip = useRef<() => void>(() => {});

  useEffect(() => {
    needlesPlayed += 1;
    const place = (turns: number, tailFrom: number, tailAlpha: number) => {
      const s = ((turns % 1) + 1) % 1;
      const [x, y] = point(RING_R, s);
      spark.current?.setAttribute('cx', x.toFixed(2));
      spark.current?.setAttribute('cy', y.toFixed(2));
      hand.current?.setAttribute('x2', x.toFixed(2));
      hand.current?.setAttribute('y2', y.toFixed(2));
      let d = '';
      for (let i = 0; i <= TAIL_POINTS; i += 1) {
        const q = tailFrom + ((turns - tailFrom) * i) / TAIL_POINTS;
        const [px, py] = point(RING_R, ((q % 1) + 1) % 1);
        d += `${i ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`;
      }
      tail.current?.setAttribute('d', d);
      tail.current?.setAttribute('opacity', String(tailAlpha));
    };
    const finalTurns = plan.turns + plan.landing;
    let raf = 0;
    let settleTimer: ReturnType<typeof setTimeout> | undefined;
    const flourish = (t: number) => {
      pulse.current?.setAttribute('r', String(RING_R + t * PULSE_GROW));
      pulse.current?.setAttribute('opacity', String(1 - t));
      const wave = Math.sin(t * Math.PI);
      if (flash.current) flash.current.setAttribute('opacity', String(wave * (plan.kind === 'disaster' ? 0.9 : 0.6)));
      if (rays.current) {
        rays.current.setAttribute('opacity', String(wave));
        rays.current.setAttribute('transform', `rotate(${t * 20} ${C} ${C})`);
      }
    };
    const finish = () => {
      cancelAnimationFrame(raf);
      place(finalTurns, finalTurns, 0);
      flourish(1);
      setDone(true);
      settleTimer = setTimeout(() => setSettled(true), reduced ? 0 : FATE_NEEDLE_FLOURISH_MS);
    };
    skip.current = finish;
    if (reduced) {
      finish();
      return () => clearTimeout(settleTimer);
    }
    const t0 = performance.now() + delayMs;
    const spin = (now: number) => {
      if (now < t0) {
        raf = requestAnimationFrame(spin);
        return;
      }
      const t = Math.min(1, (now - t0) / plan.durationMs);
      const a = fateNeedleAngle(plan, t);
      place(a, Math.max(0, a - TAIL_TURNS * (1 - t * 0.8)), (1 - t) * 0.6);
      if (t < 1) {
        raf = requestAnimationFrame(spin);
        return;
      }
      setDone(true);
      const f0 = performance.now();
      const bloom = (n: number) => {
        const ft = Math.min(1, (n - f0) / FATE_NEEDLE_FLOURISH_MS);
        flourish(ft);
        if (ft < 1) raf = requestAnimationFrame(bloom);
        else settleTimer = setTimeout(() => setSettled(true), 0);
      };
      raf = requestAnimationFrame(bloom);
    };
    place(0, 0, 0);
    raf = requestAnimationFrame(spin);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(settleTimer);
    };
  }, [plan, reduced, delayMs]);

  const shareColor = fillColor(plan.share);
  const outcomeColor = plan.kind === 'brilliance'
    ? COLOR.gold
    : plan.kind === 'price' ? COLOR.gold : plan.held ? shareColor : COLOR.loss;
  const size = settled ? FATE_NEEDLE_REST_PX : FATE_NEEDLE_PLAY_PX;
  const shaking = done && !settled && !reduced && (plan.kind === 'broke' || plan.kind === 'disaster' || plan.kind === 'cost');

  return (
    <Tooltip
      label={FATE_NEEDLE_TOOLTIP_LABEL}
      desc={[fateNeedleLine(plan.kind, fate), fateNumbersLine(fate), FATE_NEEDLE_TOOLTIP_TAIL].filter(Boolean).join(' ')}
    >
      <svg
        data-testid={testId}
        data-fate-kind={plan.kind}
        data-fate-pace={plan.pace}
        data-fate-landing={plan.landing.toFixed(3)}
        data-fate-done={done ? 'true' : 'false'}
        role="img"
        aria-label={fateNeedleLine(plan.kind, fate)}
        width={size}
        height={size}
        viewBox={`0 0 ${VIEW} ${VIEW}`}
        onClick={() => skip.current()}
        style={{
          display: 'block',
          flexShrink: 0,
          overflow: 'visible',
          cursor: done ? 'help' : 'pointer',
          // The playing needle is drawn larger but takes the resting needle's height in its
          // row: when it shrank it pulled everything under it up 38 px a second after the
          // ending showed, and Continue moved from under the click (agent rounds 22, 23, 26).
          marginTop: -(size - FATE_NEEDLE_REST_PX) / 2,
          marginBottom: -(size - FATE_NEEDLE_REST_PX) / 2,
          transition: reduced ? 'none' : `width ${SETTLE_MS}ms ease, height ${SETTLE_MS}ms ease, margin ${SETTLE_MS}ms ease`,
          animation: shaking ? `fate-needle-shake ${plan.kind === 'disaster' ? 700 : 400}ms` : undefined,
        }}
      >
        <style>{'@keyframes fate-needle-shake{0%,100%{transform:none}20%{transform:translate(-4px,1px)}40%{transform:translate(3px,-1px)}60%{transform:translate(-2px,1px)}80%{transform:translate(1px,0)}}'}</style>
        <circle cx={C} cy={C} r={FILL_R} fill={shareColor} opacity={0.16} />
        {!plan.held && <path ref={flash} d={arcSlicePath(C, C, FILL_R, plan.share, 1)} fill={COLOR.loss} opacity={0} />}
        <circle cx={C} cy={C} r={RING_R} fill="none" stroke={shareColor} strokeWidth={RING_W} />
        <path d={wedgePath(C, C, FILL_R, plan.share)} fill={shareColor} opacity={plan.kind === 'disaster' && done ? 0.5 : 1} />
        {plan.slice && (
          <path
            data-testid={`${testId}-slice`}
            d={arcSlicePath(C, C, SLICE_R, plan.slice.from, plan.slice.to)}
            fill={plan.slice.kind === 'push' ? COLOR.push : COLOR.loss}
            opacity={done && (plan.kind === 'turned' || plan.kind === 'cost') ? 1 : 0.85}
          />
        )}
        {plan.kind === 'brilliance' && (
          <g ref={rays} opacity={0}>
            {Array.from({ length: RAY_COUNT }, (_, i) => {
              const [x1, y1] = point(RAY_INNER, i / RAY_COUNT);
              const [x2, y2] = point(RAY_OUTER, i / RAY_COUNT);
              return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={COLOR.gold} strokeWidth={3} strokeLinecap="round" />;
            })}
          </g>
        )}
        <circle ref={pulse} cx={C} cy={C} r={RING_R} fill="none" stroke={outcomeColor} strokeWidth={3} opacity={0} />
        <path ref={tail} d="" fill="none" stroke={COLOR.spark} strokeWidth={4} strokeLinecap="round" opacity={0} />
        <line ref={hand} x1={C} y1={C} x2={C} y2={C - RING_R} stroke={COLOR.spark} strokeWidth={2} opacity={0.8} />
        <circle ref={spark} cx={C} cy={C - RING_R} r={SPARK_R} fill={COLOR.spark} />
        <circle cx={C} cy={C} r={HUB_R} fill={COLOR.spark} />
      </svg>
    </Tooltip>
  );
}
