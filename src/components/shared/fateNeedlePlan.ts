/**
 * The fate needle: how the moment fate answers a step is played.
 *
 * Christian, 2026-12-11, asked for "some kind of animation of the dice throw of
 * destiny to make the choice poignant" and chose "Needle on the wedge" from
 * moving previews. A spark circles the step's chance wedge and stops where the
 * d100 landed: inside the fill the step held, outside it broke. The cards'
 * share of the chance is a bright slice (red when they cost it), so a card that
 * won the roll is seen winning it.
 *
 * This module is the pure part: from the frozen roll to what is drawn and for
 * how long. `FateNeedle.tsx` draws it. Every number is a named constant.
 */

import { resolutionThreshold } from '../../engine/resolutionService';
import { isStepFailure, type StepOutcome } from '../../types/unifiedAction';
import type { StepFateView } from '../../engine/views/stage/types';

/** An ordinary step: one quick pass. */
export const FATE_NEEDLE_QUICK_MS = 900;
/** A step worth watching (near miss, brilliance, disaster, cards deciding it): the long pass. */
export const FATE_NEEDLE_LONG_MS = 2200;
/** Whole turns the spark runs before it settles, by pace. */
export const FATE_NEEDLE_QUICK_TURNS = 1;
export const FATE_NEEDLE_LONG_TURNS = 2;
/** The long pass's held breath: the spark slows to this far from where it lands, then tips over. */
export const FATE_NEEDLE_HOLD_GAP = 0.035;
/** Share of the long pass spent reaching the held breath. */
export const FATE_NEEDLE_HOLD_AT = 0.82;
/** How long the landing flourish (pulse, flash, burst) lasts. */
export const FATE_NEEDLE_FLOURISH_MS = 650;
/** The needle's size while it plays and once it has settled beside the answer. */
export const FATE_NEEDLE_PLAY_PX = 64;
export const FATE_NEEDLE_REST_PX = 26;
/** How many needles a session plays long before ordinary steps drop to the quick pass. */
export const FATE_NEEDLE_LONG_INTRO_COUNT = 2;

/** How the spark landed, read from the band and the cards. */
export type FateNeedleKind =
  | 'held'       // inside the fill
  | 'turned'     // inside the cards' bright slice: the cards won it
  | 'hair'       // inside, a hair from the edge
  | 'price'      // outside, but the step held at a price
  | 'broke'      // outside the fill
  | 'cost'       // inside the slice the cards carved away: the cards lost it
  | 'brilliance' // a double inside the fill
  | 'disaster';  // a double outside it

export type FateNeedlePace = 'quick' | 'long';

export interface FateNeedlePlan {
  /** Where the spark stops, as a share of the circle clockwise from 12 o'clock. */
  readonly landing: number;
  /** The chance the roll met: the wedge's fill. */
  readonly share: number;
  /** The cards' share of the chance, when any card moved it. */
  readonly slice?: { readonly from: number; readonly to: number; readonly kind: 'push' | 'setback' };
  readonly kind: FateNeedleKind;
  readonly held: boolean;
  readonly pace: FateNeedlePace;
  readonly durationMs: number;
  readonly turns: number;
}

const LONG_KINDS: ReadonlySet<FateNeedleKind> = new Set(['turned', 'hair', 'cost', 'brilliance', 'disaster']);

/** Smallest slice of chance worth drawing. */
const MIN_SLICE_SHARE = 0.01;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export function fateNeedleKind(outcome: StepOutcome, cardSwing?: 'turned' | 'cost'): FateNeedleKind {
  switch (outcome) {
    case 'critical_success': return 'brilliance';
    case 'critical_failure': return 'disaster';
    case 'success_at_cost': return 'price';
    case 'failure': return cardSwing === 'cost' ? 'cost' : 'broke';
    case 'near_miss': return cardSwing === 'turned' ? 'turned' : 'hair';
    case 'success': return cardSwing === 'turned' ? 'turned' : 'held';
  }
}

/**
 * Where the spark stops. The d100 lands on its own cell of the circle; when the
 * band says the other side (a floor or a resist moved it), the spark stops just
 * across the edge on the band's side, so the picture never contradicts the words.
 * A step held at a price may land on either side.
 */
export function fateNeedleLanding(fate: Pick<StepFateView, 'roll' | 'probability' | 'outcome'>): number {
  const p = clamp01(fate.probability);
  const cell = clamp01((Math.round(fate.roll) - 0.5) / 100);
  if (fate.outcome === 'success_at_cost') return cell;
  const held = !isStepFailure(fate.outcome);
  const EDGE = 0.005;
  if (held && cell >= p) return clamp01(p - EDGE);
  if (!held && cell < p) return clamp01(p + EDGE);
  return cell;
}

/**
 * The whole plan. `shownBefore` counts the needles this session has already
 * played: the first few play long, so the player learns what the spark means.
 */
export function planFateNeedle(fate: StepFateView, shownBefore = Number.POSITIVE_INFINITY): FateNeedlePlan {
  const kind = fateNeedleKind(fate.outcome, fate.cardSwing);
  const share = clamp01(fate.probability);
  const bare = fate.cardFreeProbability;
  const slice = bare !== undefined && Math.abs(share - bare) >= MIN_SLICE_SHARE
    ? share > bare
      ? { from: clamp01(bare), to: share, kind: 'push' as const }
      : { from: share, to: clamp01(bare), kind: 'setback' as const }
    : undefined;
  const pace: FateNeedlePace = LONG_KINDS.has(kind) || shownBefore < FATE_NEEDLE_LONG_INTRO_COUNT ? 'long' : 'quick';
  return {
    landing: fateNeedleLanding(fate),
    share,
    ...(slice ? { slice } : {}),
    kind,
    held: !isStepFailure(fate.outcome),
    pace,
    durationMs: pace === 'long' ? FATE_NEEDLE_LONG_MS : FATE_NEEDLE_QUICK_MS,
    turns: pace === 'long' ? FATE_NEEDLE_LONG_TURNS : FATE_NEEDLE_QUICK_TURNS,
  };
}

const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;

/**
 * How far round the circle the spark is at time `t` (0 to 1), counted in turns
 * from 12 o'clock. The long pass holds its breath just short of where it lands.
 */
export function fateNeedleAngle(plan: Pick<FateNeedlePlan, 'landing' | 'turns' | 'pace'>, t: number): number {
  const target = plan.turns + plan.landing;
  const tt = clamp01(t);
  if (plan.pace === 'quick') return easeOutCubic(tt) * target;
  const breath = target - FATE_NEEDLE_HOLD_GAP;
  if (tt < FATE_NEEDLE_HOLD_AT) return easeOutCubic(tt / FATE_NEEDLE_HOLD_AT) * breath;
  return breath + (target - breath) * easeOutCubic((tt - FATE_NEEDLE_HOLD_AT) / (1 - FATE_NEEDLE_HOLD_AT));
}

/** The hover: what the spark means, in words, since the mark carries none. */
export const FATE_NEEDLE_TOOLTIP_LABEL = 'Where fate landed';
export const FATE_NEEDLE_TOOLTIP_LINES: Readonly<Record<FateNeedleKind, string>> = {
  held: 'The spark stopped inside the chance: the step held.',
  turned: 'The spark stopped in the slice your cards added: without them it would have failed.',
  hair: 'The spark stopped a hair inside the edge: the step held, just.',
  price: 'The spark fell outside the chance, but the step held at a price.',
  broke: 'The spark stopped outside the chance: the step failed.',
  cost: 'The spark stopped in the slice your cards took away: without them it would have held.',
  brilliance: 'A rare double, inside the chance: brilliance.',
  disaster: 'A rare double, outside the chance: disaster.',
};
/** A step that held at a price with the roll inside the chance (agent players, round ten: "outside the chance", rolled 73 of 74). */
export const FATE_NEEDLE_PRICE_INSIDE_LINE = 'The spark stopped inside the chance, within 5 of its edge: the step held at a price.';

/** The hover's first line: the kind's words, except a price paid on a roll that was inside. */
export function fateNeedleLine(kind: FateNeedleKind, fate: Pick<StepFateView, 'roll' | 'probability'>): string {
  if (kind === 'price' && Number.isFinite(fate.roll) && Number.isFinite(fate.probability)
    && Math.round(fate.roll) <= resolutionThreshold(clamp01(fate.probability))) {
    return FATE_NEEDLE_PRICE_INSIDE_LINE;
  }
  return FATE_NEEDLE_TOOLTIP_LINES[kind];
}
export const FATE_NEEDLE_TOOLTIP_TAIL = 'The circle fills as far as the step could win; the spark is the roll.';

/**
 * The roll in numbers, for the hover (agent players, round nine: "a loss at the
 * best odds with no roll shown"). The d100 wins at or under the chance, so the
 * line says which way is good. Where the band and the bare roll disagree (a
 * floor, a resist), the spark was drawn across the edge and the line says so.
 */
export const FATE_NUMBERS_LINE = 'Needed {need} or less of 100. Rolled {roll}.';
export const FATE_NUMBERS_BARE = 'Without your cards: {bare} or less.';
export const FATE_NUMBERS_HELD_ANYWAY = 'The roll alone would have failed; something else held it.';
export const FATE_NUMBERS_BROKE_ANYWAY = 'The roll alone would have held; something else broke it.';

export function fateNumbersLine(fate: Pick<StepFateView, 'roll' | 'probability' | 'cardFreeProbability' | 'outcome'>): string {
  if (!Number.isFinite(fate.roll) || !Number.isFinite(fate.probability)) return '';
  // The resolver's own threshold (rounded down), so the line never disagrees with the band.
  const need = resolutionThreshold(clamp01(fate.probability));
  const roll = Math.round(fate.roll);
  const parts = [FATE_NUMBERS_LINE.replace('{need}', String(need)).replace('{roll}', String(roll))];
  const bare = fate.cardFreeProbability;
  if (bare !== undefined && Number.isFinite(bare)) {
    const bareNeed = resolutionThreshold(clamp01(bare));
    if (bareNeed !== need) parts.push(FATE_NUMBERS_BARE.replace('{bare}', String(bareNeed)));
  }
  if (fate.outcome !== 'success_at_cost') {
    const held = !isStepFailure(fate.outcome);
    const rollHeld = roll <= need;
    if (held && !rollHeld) parts.push(FATE_NUMBERS_HELD_ANYWAY);
    if (!held && rollHeld) parts.push(FATE_NUMBERS_BROKE_ANYWAY);
  }
  return parts.join(' ');
}
