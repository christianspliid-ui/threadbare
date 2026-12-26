/**
 * HeldPlacesLine — "Places: ⌂ 5 ⌂ 10 …" under the seat on the god's rail (2026-12-21).
 *
 * One chip per place the god has claimed: the place's own shape, what it pays a day, and
 * its state as a colour (red desecrated, amber contested, gold in flower). The name, the
 * state word and what to do about it are in the hover; a press centres the map on it.
 * Renders nothing while the god holds no place.
 */
import { Tooltip } from '../../shared/Tooltip';
import { Icon } from '../../shared/Icon';
import {
  HELD_PLACES_HOVER,
  HELD_PLACES_LABEL,
  HELD_PLACES_MORE_HOVER,
  HELD_PLACES_ON_RAIL,
  HELD_PLACES_RAIL_MAX,
  HELD_PLACE_CONTESTED_MARK,
  HELD_PLACE_STATE_COLOR,
} from '../../../data/held-places-content';
import type { HeldPlacesLineVM } from '../../../engine/views/heldPlacesLine';
import styles from './styles.module.css';

interface HeldPlacesLineProps {
  line: HeldPlacesLineVM | null | undefined;
  /** Centre the map on the place's location. */
  onCenter?: (locationId: string) => void;
}

export function HeldPlacesLine({ line, onCenter }: HeldPlacesLineProps) {
  if (!HELD_PLACES_ON_RAIL || !line || line.places.length === 0) return null;
  const shown = line.places.slice(0, HELD_PLACES_RAIL_MAX);
  const more = line.places.length - shown.length;
  return (
    <div className={styles.heldPlacesLine} data-testid="ascendant-bar-held-places" data-held-places={line.places.length}>
      <Tooltip label={HELD_PLACES_HOVER.label} desc={line.hover} focusable={false}>
        <span>{HELD_PLACES_LABEL}:</span>
      </Tooltip>
      {shown.map((p) => (
        <Tooltip key={p.hostId} label={p.name} desc={p.hover} focusable={false}>
          <button
            type="button"
            className={styles.heldPlaceChip}
            data-held-place={p.hostId}
            data-held-place-state={p.state}
            style={{ color: HELD_PLACE_STATE_COLOR[p.state] }}
            onClick={() => onCenter?.(p.locationId)}
            aria-label={`${p.name}. ${p.hover} Show on the map.`}
          >
            {p.icon
              ? <Icon name={p.icon} size="floor" decorative style={{ verticalAlign: '-0.125em' }} />
              : <span aria-hidden>◆</span>}
            <span className={styles.heldPlacePay} style={p.state === 'desecrated' ? { textDecoration: 'line-through' } : undefined}>+{p.pay}{p.state === 'contested' ? HELD_PLACE_CONTESTED_MARK : ''}</span>
          </button>
        </Tooltip>
      ))}
      {more > 0 && (
        <Tooltip label={HELD_PLACES_HOVER.label} desc={HELD_PLACES_MORE_HOVER.replace('{n}', String(more))} focusable={false}>
          <span data-testid="ascendant-bar-held-places-more">+{more}</span>
        </Tooltip>
      )}
    </div>
  );
}
