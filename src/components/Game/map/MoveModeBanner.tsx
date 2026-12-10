/**
 * MoveModeBanner — the map's notice while the next click chooses where the god's own
 * presence goes.
 *
 * Pressing Move used to pause the clock and change nothing on screen, so the next click
 * on any hex silently sent the god walking. The banner says what the click will do,
 * whose move it is (the god's, never a mortal's) and how to back out.
 *
 * It sits top-centre inside the map area and takes no clicks except on Cancel, so the
 * hex under it can still be chosen.
 */
import { MOVE_MODE_BANNER } from '../../../data/frame-content';
import { Button } from '../../shared/Button';
import { Icon } from '../../shared/Icon';
import { Z_BAND } from '../../shared/zBands';

/** The banner's distance from the map's top edge: under the lens bar's row (px). */
const MOVE_BANNER_TOP_PX = 64;

export function MoveModeBanner({ onCancel }: { onCancel?: () => void }) {
  return (
    <div
      data-testid="move-mode-banner"
      role="status"
      style={{
        position: 'absolute',
        top: MOVE_BANNER_TOP_PX,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: Z_BAND.mapOverlay,
        display: 'flex',
        alignItems: 'center',
        gap: 14,
        padding: '10px 14px 10px 16px',
        background: 'var(--bg-surface)',
        border: '1px solid var(--text-primary)',
        borderRadius: 6,
        boxShadow: '0 4px 18px var(--bg-abyss)',
        pointerEvents: 'none',
        maxWidth: 'calc(100% - 32px)',
      }}
    >
      <Icon name="move" size="floor" decorative />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <div style={{ fontFamily: 'var(--font-body)', fontWeight: 700, fontSize: 'var(--text-sm)', color: 'var(--text-primary)' }}>
          {MOVE_MODE_BANNER.title}
        </div>
        <div style={{ fontFamily: 'var(--font-body)', fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
          {MOVE_MODE_BANNER.hint}
        </div>
      </div>
      <span style={{ pointerEvents: 'auto', whiteSpace: 'nowrap', flexShrink: 0 }}>
        <Button variant="secondary" size="sm" onClick={onCancel} data-testid="move-mode-cancel">
          {MOVE_MODE_BANNER.cancel} · {MOVE_MODE_BANNER.cancelKey}
        </Button>
      </span>
    </div>
  );
}
