/**
 * The ways to win as marks: one mark and one count each (Christian, 2026-12-11: "move the
 * concept word to the tooltip, use the icon in the UI"). The way's name, what adds one and
 * what it still needs are in each mark's hover. The way furthest along is drawn brighter;
 * while the forecast says the Doom lands first its count is amber.
 *
 * Two shapes: `row` is the folded rail row (marks and counts only); `list` is the opened
 * block (a line per way with its name and a small bar).
 */
import type { ReactElement } from 'react';
import type { RaceView, WinPathView } from '../../../engine/views/subjects/godSheet';
import { WIN_PATH_WORDS } from '../../../data/win-path-content';
import { Icon } from '../../shared/Icon';
import { Tooltip } from '../../shared/Tooltip';

const GOLD = 'var(--accent-gold, #d4a94a)';
const BEHIND = 'var(--warning, #fbbf24)';
/** Height of a way's bar in the opened block, px. */
const WAY_BAR_HEIGHT_PX = 4;

/** The hover's body: the rule, what is still needed, and the forecast on the leading way. */
export function winPathHoverBody(path: WinPathView, race: RaceView | null): string {
  return [
    path.won ? WIN_PATH_WORDS.wonTag + '.' : '',
    path.rule,
    path.needs,
    path.lead && race ? race.sentence : '',
  ].filter(Boolean).join(' ');
}

function countColor(path: WinPathView, race: RaceView | null): string {
  if (path.won) return GOLD;
  if (!path.lead) return 'var(--text-secondary)';
  if (race && (race.state === 'doom_first' || race.state === 'stalled')) return BEHIND;
  return 'var(--text-primary)';
}

export function WinPathMarks({ paths, race, shape }: {
  paths: readonly WinPathView[];
  race: RaceView | null;
  shape: 'row' | 'list';
}): ReactElement {
  if (shape === 'row') {
    return (
      <span data-testid="win-path-marks" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0, fontVariantNumeric: 'tabular-nums', fontSize: 'var(--text-xs)' }}>
        {paths.map((p) => (
          <Tooltip key={p.id} label={p.name} desc={winPathHoverBody(p, race)} focusable={false}>
            <span
              data-testid={`win-path-mark-${p.id}`}
              data-lead={p.lead ? 'true' : 'false'}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 2, whiteSpace: 'nowrap', color: countColor(p, race), fontWeight: p.lead ? 700 : 400 }}
            >
              <Icon name={p.icon} size="floor" decorative />
              {p.reading}
            </span>
          </Tooltip>
        ))}
      </span>
    );
  }
  return (
    <div data-testid="win-path-list" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {paths.map((p) => (
        <Tooltip key={p.id} label={p.name} desc={winPathHoverBody(p, race)} focusable={false} block>
          <div
            data-testid={`win-path-row-${p.id}`}
            data-lead={p.lead ? 'true' : 'false'}
            style={{ display: 'grid', gridTemplateColumns: '16px 86px 1fr auto', alignItems: 'center', gap: 6, fontSize: 'var(--text-xs)', fontFamily: 'var(--font-body)' }}
          >
            <span style={{ color: countColor(p, race), display: 'inline-flex' }}><Icon name={p.icon} size="floor" decorative /></span>
            <span style={{ color: p.lead || p.won ? 'var(--text-primary)' : 'var(--text-secondary)' }}>{p.name}</span>
            <span style={{ height: WAY_BAR_HEIGHT_PX, background: 'rgba(255,255,255,0.08)', borderRadius: 2, overflow: 'hidden' }}>
              <span style={{ display: 'block', height: '100%', width: `${Math.round(p.barFill * 100)}%`, background: p.won ? GOLD : p.lead ? 'var(--text-primary)' : 'var(--text-secondary)' }} />
            </span>
            <span style={{ color: countColor(p, race), fontVariantNumeric: 'tabular-nums', fontWeight: p.lead ? 700 : 400, textAlign: 'right' }}>
              {p.won ? WIN_PATH_WORDS.wonTag : p.reading}
            </span>
          </div>
        </Tooltip>
      ))}
    </div>
  );
}
