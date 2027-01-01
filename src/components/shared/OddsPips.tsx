/**
 * OddsPips / CostPips — THR-890.
 *
 * The two pip rows the nudge card row draws. `OddsPips` renders a magnitude in
 * the approved odds vocabulary (shape per tier, colour secondary); `CostPips`
 * renders an essence price as glyphs rather than a digit.
 *
 * Both are presentational only — the tiering lives in
 * `src/data/nudge-pip-vocabulary.ts` and the glyphs in
 * `src/data/nudge-card-display.ts`, so re-tuning the ladder never touches a
 * component (NFP #1).
 *
 * **Accessibility.** Shape carries magnitude, colour merely reinforces it, and
 * the row exposes its reading as text on `aria-label` — the glyph run itself is
 * `aria-hidden`, because a screen reader spelling out "black circle black circle
 * white circle" is worse than silence.
 */

import { DOMINION_GHOST_PIP_OPACITY } from '../../data/dominion-ui-content';
import { memo } from 'react';
import { NUDGE_FREE_COST_LABEL } from '../../data/nudge-stage-content';
import { oddsPips, pipReadingLabel, PIP_ODDS_TIERS, PIPS_PER_TIER, PIP_STEP_PERCENT } from '../../data/nudge-pip-vocabulary';
import { ChanceWedge } from './ChanceWedge';
import { Tooltip } from './Tooltip';
import { resolveTooltip } from '../../engine/tooltipResolver';
import { PROBABILITY_CEILING, PROBABILITY_FLOOR } from '../../engine/resolutionService';

/** Gold, matching the veil's essence accent (Law 30 — the token, not a copy). */
const ESSENCE_COLOR = 'var(--veil-gold)';
/** The dial a push is drawn on: the veil's gold, the step's own chance dimmed beneath the slice. */
const ODDS_WEDGE_DIAL_COLOR = 'var(--veil-gold)';
const ODDS_WEDGE_BASE_OPACITY = 0.3;
/** The wedge sits a little larger than the old glyph row's font size. */
const ODDS_WEDGE_EXTRA_PX = 4;
/** Between the push's number and its wedge. */
const ODDS_POINTS_GAP_PX = 4;

export interface OddsPipsProps {
  /**
   * Raw 0–1 magnitude, and it must be a quantity in **odds-space** — either a
   * movement of the odds (`forecastDelta`, signed) or where they stand (a
   * success probability). Both readings are intended: THR-890 put the forecast
   * into the card row's language on purpose, so the player reads one vocabulary
   * across the surface.
   *
   * What may *not* be passed is a number that is merely 0–1 shaped. THR-977:
   * the derived skill line fed its absolute capability here, and the row then
   * said "this moves the roll by ~85%" about a value meaning "she is very good
   * at stone". If a quantity does not answer "what are the odds, or what moves
   * them", it does not belong in this vocabulary — THR-972's ruling.
   */
  value: number;
  /** Glyph size in px. */
  size?: number;
  /** Dim the row without changing its reading (unaffordable cards). */
  muted?: boolean;
  /**
   * Hover the row with its tier's registry entry, `ui.card.odds.<tier>`
   * (THR-1713 D4). Replaces the raw `title` (Law 17); `aria-label` stays (Law 11).
   */
  tierTooltip?: boolean;
  /** The step's chance the push sits on (0–1). Absent: the slice starts at 12 o'clock. */
  base?: number;
  /**
   * Write the push as a number beside the wedge: "+18" is 18 more wins in 100
   * (agent players, round eleven: "a card never says how much it adds").
   */
  showPoints?: boolean;
  'data-testid'?: string;
}

/**
 * A magnitude as pips. Renders nothing at all below the vocabulary's epsilon —
 * a card that moves no odds says so by having no odds row, not by drawing an
 * empty one.
 */
export const OddsPips = memo(function OddsPips({
  value,
  size = 12,
  muted = false,
  tierTooltip = false,
  base,
  showPoints = false,
  'data-testid': dataTestId,
}: OddsPipsProps) {
  const reading = oddsPips(value);
  if (!reading) return null;

  // 2026-12-11 — Christian: "normalize odds iconography to always be wedges". The
  // pips became a slice of the chance wedge: a push adds a bright slice where the
  // step's chance ends, a setback carves a red one away. Same tiers, same hover.
  const steps = reading.polarity === 'penalty'
    ? reading.filled
    : PIP_ODDS_TIERS.indexOf(reading.tier) * PIPS_PER_TIER + reading.filled;
  const push = (steps * PIP_STEP_PERCENT) / 100;
  const from = base ?? 0;
  const slice = reading.polarity === 'penalty'
    ? { from: Math.max(0, from - push), to: from, color: reading.tier.color }
    : { from, to: Math.min(base == null ? 1 : Math.max(from, PROBABILITY_CEILING), from + push), color: reading.tier.color };

  // The push in wins per 100, held to what the step can still gain or lose. A roll is
  // clamped at the ceiling and the floor (`PROBABILITY_CEILING`, `PROBABILITY_FLOOR`), not
  // at 100 and 0: a card marked +33 at 74 gave 21, and the face said 26 (agent round 22).
  const room = Math.max(0, reading.polarity === 'penalty' ? from - PROBABILITY_FLOOR : PROBABILITY_CEILING - from);
  const points = Math.round(Math.sign(value) * Math.min(Math.abs(value), base == null ? 1 : room) * 100);

  const row = (
    <span
      data-testid={dataTestId}
      data-pip-tier={reading.tier.id}
      data-pip-filled={reading.filled}
      role="img"
      aria-label={pipReadingLabel(reading)}
      title={tierTooltip ? undefined : pipReadingLabel(reading)}
      style={{ display: 'inline-flex', alignItems: 'center', gap: ODDS_POINTS_GAP_PX, lineHeight: 1, opacity: muted ? 0.5 : 1 }}
    >
      {showPoints && points !== 0 && (
        <span
          aria-hidden="true"
          data-odds-points={points}
          style={{ font: 'var(--type-body-small)', fontVariantNumeric: 'tabular-nums', color: reading.polarity === 'penalty' ? reading.tier.color : ODDS_WEDGE_DIAL_COLOR }}
        >
          {points > 0 ? `+${points}` : `\u2212${Math.abs(points)}`}
        </span>
      )}
      <ChanceWedge
        share={from}
        slice={slice}
        color={ODDS_WEDGE_DIAL_COLOR}
        baseOpacity={ODDS_WEDGE_BASE_OPACITY}
        size={size + ODDS_WEDGE_EXTRA_PX}
      />
    </span>
  );
  return tierTooltip ? <Tooltip id={`ui.card.odds.${reading.tier.id}`} fit>{row}</Tooltip> : row;
});

/**
 * The framed badge's chrome (THR-972). Kept beside the pip constants so the
 * price treatment is re-tuned in one place (NFP #1).
 */
// Law 30 (THR-1010) — token-derived, so the cost frame cannot drift from the
// one gold the rest of the encounter surface paints.
const COST_FRAME_BORDER = 'rgb(var(--veil-gold-rgb) / 0.4)';
const COST_FRAME_BACKGROUND = 'rgb(var(--veil-gold-rgb) / 0.1)';

export interface CostPipsProps {
  /** Essence price — the *effective* cost, after any sphere discount. */
  cost: number;
  size?: number;
  /** Emphasise the price, as an unaffordable card does. */
  emphasised?: boolean;
  /**
   * Draw the price inside a bordered badge (THR-972).
   *
   * The director's find, 2026-08-02: a card's essence *price* and its odds
   * *contribution* both rendered as a small row of repeated glyphs, so two
   * vocabularies meaning opposite things — what you spend versus what you gain —
   * were separated only by glyph shape at 12px. Shape alone was not enough.
   *
   * The frame is the fix: a price now reads as a discrete token stamped on the
   * card, the way a cost pip reads on a physical card, while bare pip rows come
   * to mean one thing everywhere — effect on the odds. Off by default so the
   * running-total row at the commit bar, which is already labelled by position
   * and has no odds row to be confused with, stays unchanged.
   */
  framed?: boolean;
  /**
   * Hover the price with this registry entry (THR-1713 D4) — replaces the raw
   * `title` (Law 17); `aria-label` stays (Law 11).
   */
  tooltipId?: string;
  /**
   * THR-2206 — a line the price hover adds after the registry entry's own text
   * ("Paid from your own spheres, Mind first."). Ignored without {@link tooltipId}.
   */
  tooltipNote?: string;
  /**
   * THR-1750 — the par (Foreign-ground) price when this one is **cheaper**: the
   * difference is drawn as struck, faint pips after the paid ones, so "cheaper
   * here" is visible before the spend. Ignored unless greater than `cost`.
   */
  ghostFrom?: number;
  /**
   * THR-1750 — the par price when this one is **dearer**: the pips above par are
   * drawn in `--negative` (red is loss, Law 31). Ignored unless less than `cost`.
   */
  dearFrom?: number;
  'data-testid'?: string;
}

/** The price numeral is drawn this much larger than a pip glyph, so it reads at a glance. */
const COST_NUMERAL_SCALE = 1.25;

/**
 * An essence price as a numeral in its frame (was pips until 2026-12-11). A zero cost reads as the word `Free` rather than an
 * absent row: "this costs nothing" is information, and a blank would read as
 * "cost unknown".
 */
export const CostPips = memo(function CostPips({
  cost,
  size = 12,
  emphasised = false,
  framed = false,
  tooltipId,
  tooltipNote,
  ghostFrom,
  dearFrom,
  'data-testid': dataTestId,
}: CostPipsProps) {
  // THR-2206 — the note joins the registry entry's text; the label stays the registry's.
  const noteDesc = tooltipId && tooltipNote
    ? [resolveTooltip(tooltipId)?.desc, tooltipNote].filter(Boolean).join(' ')
    : undefined;
  const wrap = (node: React.ReactElement) => (tooltipId
    ? <Tooltip id={tooltipId} fit {...(noteDesc ? { desc: noteDesc } : {})}>{node}</Tooltip>
    : node);
  const rounded = Math.max(0, Math.round(cost));

  // The badge chrome, shared by the "Free" and priced branches so a free card
  // and a two-essence card read as the same *kind* of token.
  const frameStyle: React.CSSProperties = framed
    ? {
        display: 'inline-flex',
        alignItems: 'center',
        padding: '2px 7px',
        borderRadius: 5,
        border: `1px solid ${COST_FRAME_BORDER}`,
        background: COST_FRAME_BACKGROUND,
      }
    : {};

  if (rounded === 0) {
    return wrap(
      <span
        data-testid={dataTestId}
        data-cost-pips={0}
        data-cost-framed={framed || undefined}
        style={{
          fontSize: size,
          lineHeight: 1,
          color: ESSENCE_COLOR,
          letterSpacing: '0.06em',
          opacity: emphasised ? 1 : 0.85,
          ...frameStyle,
        }}
      >
        {NUDGE_FREE_COST_LABEL}
      </span>,
    );
  }

  // 2026-12-11 — Spliid: "since we use numbers for essence, we should go with essence
  // cost also being numbers. use the magic the gathering standard having numbers top
  // right corner of card." The price is a numeral in its frame; this overrides the
  // old no-numeral rule (Law 13) for the price only. Odds stay pips.
  const label = `${rounded} essence`;
  const ghost = ghostFrom !== undefined && ghostFrom > rounded ? Math.round(ghostFrom) : undefined;
  const dear = dearFrom !== undefined && dearFrom < rounded;
  return wrap(
    <span
      data-testid={dataTestId}
      data-cost-pips={rounded}
      data-cost-framed={framed || undefined}
      {...(dear ? { 'data-cost-dear': rounded - Math.round(dearFrom!) } : {})}
      role="img"
      aria-label={label}
      title={tooltipId ? undefined : label}
      style={{
        fontSize: Math.round(size * COST_NUMERAL_SCALE),
        fontFamily: 'var(--font-display)',
        fontWeight: 700,
        fontVariantNumeric: 'var(--figures-tabular)',
        lineHeight: 1,
        color: dear ? 'var(--negative)' : ESSENCE_COLOR,
        textShadow: emphasised ? `0 0 6px ${ESSENCE_COLOR}` : undefined,
        whiteSpace: 'nowrap',
        ...frameStyle,
      }}
    >
      <span aria-hidden="true">
        {ghost !== undefined && (
          <span data-cost-ghost={ghost - rounded} style={{ opacity: DOMINION_GHOST_PIP_OPACITY, textDecoration: 'line-through', marginRight: '0.3em', fontWeight: 400 }}>
            {ghost}
          </span>
        )}
        {rounded}
      </span>
    </span>,
  );
});
