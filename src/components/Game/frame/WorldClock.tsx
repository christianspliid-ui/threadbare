/**
 * WorldClock — the map says whether time runs (Christian, 2026-12-28: "it's also very
 * invisible, frankly, for the player, whether time is running or not").
 *
 * Running: a gold line along the map's top edge fills once a day, one part per tick.
 * Standing still: the line goes pale, the map's edge darkens, and a card says why, with the
 * one press that sends time on. Under an open moment only the line shows.
 */
import { Tooltip } from '../../shared/Tooltip';
import { Button } from '../../shared/Button';
import { Icon } from '../../shared/Icon';
import { Z_BAND } from '../../shared/zBands';
import { dayDial } from '../../../engine/views/worldClock';
import { WORLD_CLOCK_WORDS as W } from '../../../data/world-clock-content';

const STILL_CARD_TOP_PX = 72;

export interface WorldClockProps {
  tick: number;
  running: boolean;
  quiet: boolean;
  /** The card over a still map; null while something else is in front of the player. */
  still: { reason: string | null; action: { label: string; onPress: () => void } | null } | null;
  onGoOn: () => void;
}

export function WorldClock({ tick, running, quiet, still, onGoOn }: WorldClockProps) {
  const { day, hour, of } = dayDial(tick);
  const desc = !running ? W.dialStopped : quiet ? W.dialSkipping : W.dialRunning;
  return (
    <>
      {/* The wrapper is out of the flow: the tooltip's own box would push the map down. */}
      <div className="absolute inset-x-0 top-0" style={{ zIndex: Z_BAND.hud }}>
        <Tooltip label={W.dialLabel.replace('{day}', String(day))} desc={desc} block>
          <div
            data-testid="day-line"
            data-state={!running ? 'still' : quiet ? 'skipping' : 'running'}
            className="flex w-full"
            style={{ gap: '2px', height: '8px' }}
          >
            {Array.from({ length: of }, (_, i) => (
              <span
                key={i}
                data-filled={i <= hour ? '' : undefined}
                style={{
                  flex: 1,
                  transition: 'background-color 200ms linear',
                  backgroundColor: i <= hour
                    ? (running ? 'var(--accent-gold)' : 'var(--text-tertiary)')
                    : 'color-mix(in srgb, var(--bg-raised) 80%, transparent)',
                  boxShadow: running && i === hour ? '0 0 12px 3px var(--accent-gold)' : 'none',
                }}
              />
            ))}
          </div>
        </Tooltip>
      </div>
      {still && (
        <>
          <div
            aria-hidden
            data-testid="still-frame"
            className="absolute inset-0 pointer-events-none"
            style={{
              zIndex: Z_BAND.mapOverlay,
              // A plain tint, not a backdrop filter: a filter over the 3D map costs whole frames.
              backgroundColor: 'color-mix(in srgb, var(--bg-abyss) 32%, transparent)',
              boxShadow: 'inset 0 0 0 2px var(--text-tertiary), inset 0 0 120px 20px var(--bg-abyss)',
            }}
          />
          <div
            role="status"
            data-testid="still-card"
            className="absolute flex items-center"
            style={{
              zIndex: Z_BAND.hud,
              // Below the lens tabs, which share the map's top edge.
              top: STILL_CARD_TOP_PX,
              maxWidth: 'calc(100% - var(--space-6, 24px))',
              left: '50%',
              transform: 'translateX(-50%)',
              gap: 'var(--space-3)',
              padding: 'var(--space-2) var(--space-3)',
              backgroundColor: 'var(--bg-surface)',
              boxShadow: '0 6px 24px var(--bg-abyss)',
              border: '1px solid var(--accent-gold)',
              borderRadius: 'var(--radius-md)',
              whiteSpace: 'nowrap',
            }}
          >
            <Icon name="pause" size="chip" decorative />
            <span style={{ font: 'var(--type-body)', color: 'var(--text-primary)' }}>{still.reason ?? W.stopped}</span>
            {still.action && (
              <Button variant="secondary" size="sm" onClick={still.action.onPress}>{still.action.label}</Button>
            )}
            <Tooltip label={W.goOn} desc={W.goOnTooltip}>
              <Button variant="primary" size="sm" icon={<Icon name="play" size="chip" decorative />} onClick={onGoOn}>{W.goOn}</Button>
            </Tooltip>
          </div>
        </>
      )}
    </>
  );
}
