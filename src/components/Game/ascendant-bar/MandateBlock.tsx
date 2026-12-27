import type { MandateRowView } from './selectors';
import styles from './styles.module.css';
import { WinPathMarks } from './WinPathMarks';

interface MandateBlockProps {
  mandate: MandateRowView;
  onOpen: () => void;
}

/**
 * The opened Mandate row: the four ways to win, a line each, and the last thing that moved
 * one of them. Before 2026-12-27 this block drew one bar (sphere growth), one percent (the
 * fullest way) and two sentences about sphere growth, and no player could tell what the
 * percent was of. What a way counts is in its hover; the forecast is on the leading way.
 */
export function MandateBlock({ mandate, onOpen }: MandateBlockProps) {
  return (
    <div
      className={styles.mandateBlock}
      onClick={onOpen}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onOpen(); }}
      aria-label="View mandate details"
    >
      <WinPathMarks paths={mandate.paths} race={mandate.race} shape="list" />
      {mandate.lastGainLine && (
        <div
          data-testid="mandate-last-gain"
          style={{ fontFamily: 'var(--font-body)', fontSize: 'var(--text-xs)', color: 'var(--text-secondary)', lineHeight: 1.4 }}
        >
          {mandate.lastGainLine}
        </div>
      )}
    </div>
  );
}
