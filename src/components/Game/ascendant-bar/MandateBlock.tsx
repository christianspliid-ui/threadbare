import React, { useState } from 'react';
import { MANDATE_TREND_COLOR, MANDATE_TREND_ARROW, MANDATE_TREND_WORD } from '../../../data/ascendant-bar-content';
import type { MandateRowView } from './selectors';
import styles from './styles.module.css';
import { Tooltip } from '../../shared/Tooltip';
import { RACE_TOOLTIP_ID } from '../../../data/race-content';
import { mandatePercent } from '../../../engine/views/godRail';

/** How solid the fill starts at its left end, as a percent of the trend colour. */
const MANDATE_FILL_START_MIX = 55;

interface MandateBlockProps {
  mandate: MandateRowView;
  onOpen: () => void;
}

export function MandateBlock({ mandate, onOpen }: MandateBlockProps) {
  const [hov, setHov] = useState(false);
  const trendColor = MANDATE_TREND_COLOR[mandate.trend] ?? 'var(--text-secondary)';
  const arrow = MANDATE_TREND_ARROW[mandate.trend] ?? '—';
  const word = MANDATE_TREND_WORD[mandate.trend] ?? 'Holding';
  const fillPct = Math.round(mandate.progress * 100);

  return (
    <div
      className={styles.mandateBlock}
      onClick={onOpen}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onOpen(); }}
      aria-label="View mandate details"
    >
      {/* THR-2252 — while the race is shown, the forecast takes the flavour line's slot
          (same size, not italic); the flavour moves to the Mandate dialog. Height unchanged. */}
      {mandate.race ? (
        <div
          data-testid="mandate-race-line"
          data-race-state={mandate.race.state}
          style={{
            fontFamily: 'var(--font-body)', fontSize: 'var(--text-xs)',
            color: 'var(--text-primary)', lineHeight: 1.4,
          }}
        >
          <Tooltip id={RACE_TOOLTIP_ID} focusable={false}>{mandate.race.sentence}</Tooltip>
        </div>
      ) : (
        <div style={{
          fontFamily: 'var(--font-body)', fontSize: 'var(--text-xs)',
          color: hov ? 'var(--text-primary)' : 'var(--text-secondary)',
          fontStyle: 'italic', lineHeight: 1.4,
          transition: 'color 0.15s ease',
        }}>
          {mandate.flavorLine}
        </div>
      )}

      {/* THR-2154: what fills the goal — the god and the mortals bound to it. */}
      {mandate.fillLine && (
        <div
          data-testid="mandate-fill-line"
          style={{
            fontFamily: 'var(--font-body)', fontSize: 'var(--text-xs)',
            color: 'var(--text-secondary)', lineHeight: 1.4,
          }}
        >
          {mandate.fillLine}
        </div>
      )}

      {/* Progress bar + trend */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div className={styles.mandateFillBar}>
          <div data-testid="mandate-fill" style={{
            height: '100%', width: `${fillPct}%`,
            // The trend colours are CSS variables, so a hex alpha suffix ("var(--x)88") made
            // the whole declaration invalid and the bar drew empty at any percent (agent
            // players, round 7). color-mix takes a variable.
            background: `linear-gradient(90deg, color-mix(in srgb, ${trendColor} ${MANDATE_FILL_START_MIX}%, transparent), ${trendColor})`,
            boxShadow: mandate.trend === 'rising' ? `0 0 8px ${trendColor}` : undefined,
            transition: 'width 0.4s ease-out',
          }} />
        </div>
        {/* How far away the Mandate is: the nearest way to win, as a percent (round 4). */}
        <span data-testid="mandate-percent" style={{
          fontFamily: 'var(--font-body)', fontSize: 'var(--text-xs)', color: 'var(--text-primary)',
          fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap',
        }}>
          {mandatePercent(mandate)}%
        </span>
        <span style={{
          fontFamily: 'var(--font-body)', fontSize: 'var(--text-xs)', color: trendColor,
          display: 'flex', alignItems: 'center', gap: 4,
          whiteSpace: 'nowrap',
        }}>
          {word} <span style={{ fontSize: 'var(--text-xs)' }}>{arrow}</span>
        </span>
      </div>
    </div>
  );
}
