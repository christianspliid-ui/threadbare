import { useState, useCallback, useEffect } from 'react';
import { AnimateMount } from '../shared/AnimateMount';
import { Z_BAND } from '../shared/zBands';
import type { ToastItem } from '../../types/notification';
import type { NavigationTarget } from '../../types/notification';
import { getSphereColor } from '../../data/sphereIcons';
import { renderProseWithIPK } from '../ProseKeyword';
import { TOPBAR_LOCKED_SUFFIX } from '../../data/ui-content';
// Band → left-border accent colour. Shared with the thread-row encounter badge
// (THR-664). Fail-soft: unknown band → undefined, falls through to sphere/gold.
import { BAND_ACCENT } from './outcomeBandAccent';
import { Icon } from '../shared/Icon';
import { ICON_FOR_WORLD_REF_KIND } from '../../data/icons/conceptIcons';
import { RowPicture, rowDressingAttrs } from '../shared/RowPicture';
import { ROW_VISUAL_KIND } from '../../engine/views/rowVisual';
import type { EntityVisualDescriptor } from '../../engine/views/entityVisualResolver';

// What clicking a notification navigates to draws the object-kind icon from
// `ICON_FOR_WORLD_REF_KIND` (THR-1906, Law 9) — one shape per kind, shared with Find and Connections.

/** Tooltip text for each navigation kind */
// THR-1911 (Inspector plan § D14): every toast opens a page in the Inspector.
const NAV_TOOLTIPS: Record<NavigationTarget['kind'], string> = {
  agent:     'Open their page',
  encounter: 'Open the encounter',
  hex:       'Open this land',
  location:  'Open the place',
  area:      'Open the area',
  faction:   'Open the faction',
  journey:   'Open the journey',
  receipt:   'Open the receipt',
  artifact:  'Open the artifact',
  attachment:'Open what was granted',
  army:      'Open the army',
};

/** Opacity for navigation glyph */
const NAV_GLYPH_OPACITY = 0.6;

/**
 * THR-1877 — how long a guarded receipt toast keeps its "Opens when this chapter
 * closes." line after a click. The shake itself runs `.anim-shake-no` (`--anim-slow`).
 */
const RECEIPT_LOCKED_HINT_MS = 2000;

/** Maximum number of toasts visible at once — oldest are hidden when exceeded */
const MAX_VISIBLE_TOASTS = 6;

interface ToastStackProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
  /** THR-2194 — a grouped toast's list was opened: keep it until dismissed. */
  onHold?: (id: string) => void;
  /** THR-2194 — a held grouped toast's list was folded: let it lapse again. */
  onRelease?: (id: string) => void;
  /** Called when a toast with actorId is clicked — navigates to that agent */
  onSelectAgent?: (agentId: string) => void;
  /** Called when a toast with a navigation target is clicked */
  onNavigate?: (target: NavigationTarget) => void;
  /**
   * THR-1877 (D7) — a ceremony or Stage moment holds the foreground. A receipt toast's
   * click then answers with a shake and "Opens when this chapter closes." and opens
   * nothing: the receipt waits for the moment, like the guarded top bar.
   */
  receiptOpenLocked?: boolean;
  /**
   * THR-2103 (decision 4) — each toast's subject picture, keyed by toast id, resolved by the
   * host (`GameView`): the picture of what the click opens. It leads the toast; the trailing
   * kind icon stays, because that is the click affordance, not the subject.
   */
  toastVisuals?: Readonly<Record<string, EntityVisualDescriptor | null>>;
  /** THR-2132 — a Stage moment is open: the stack keeps inside the Stage's window strip. */
  stageOpen?: boolean;
  /** The map stands still under its card: the stack starts below the card, so no toast covers its buttons (agent round 14). */
  belowStillCard?: boolean;
}

/** THR-2132 — the toast width while the Stage is open: the window strip less its gutters. */
export const TOAST_W_ON_STAGE = 'min(var(--toast-w), calc(var(--stage-window-w) - 2 * var(--stage-gutter)))';

function formatCount(count: number): string {
  return count > 1 ? `×${count}` : '';
}

function filterActive(toasts: ToastItem[], now: number): ToastItem[] {
  return toasts.filter(t => t.expiresAt > now);
}

/** Whether a navigation target's kind draws a row picture (`ROW_VISUAL_KIND`). */
function navTargetHasPicture(target: NavigationTarget): boolean {
  return !!(ROW_VISUAL_KIND as Readonly<Record<string, unknown>>)[target.kind];
}

/**
 * THR-2194 (Law 49) — a grouped toast: two or more same-kind toasts folded into one. Its
 * line carries the count in words, so the ×N badge stays off; its click opens the list.
 */
function isGroupedToast(toast: ToastItem): boolean {
  return (toast.groupMembers?.length ?? 0) > 1;
}

export const toastStackTestHelpers = { formatCount, filterActive, isGroupedToast };

/** Where the stack starts while the still card is up: the card's top edge (72) plus its height and a gap. */
export const STILL_CARD_BOTTOM_PX = 124;

export function ToastStack({ toasts, onDismiss, onHold, onRelease, onSelectAgent, onNavigate, receiptOpenLocked = false, toastVisuals, stageOpen = false, belowStillCard = false }: ToastStackProps) {
  // Track which toasts are in exit animation (right-click dismissed)
  const [dismissingIds, setDismissingIds] = useState<Set<string>>(new Set());
  // THR-1877 — the receipt toast whose click was refused, and a counter that restarts its shake.
  const [lockedHint, setLockedHint] = useState<{ id: string; n: number } | null>(null);
  // THR-2194 — the grouped toasts whose list is open.
  const [openGroupIds, setOpenGroupIds] = useState<ReadonlySet<string>>(() => new Set());
  const toggleGroup = useCallback((id: string) => {
    setOpenGroupIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }, []);
  useEffect(() => {
    if (!lockedHint) return undefined;
    const timer = setTimeout(() => setLockedHint(null), RECEIPT_LOCKED_HINT_MS);
    return () => clearTimeout(timer);
  }, [lockedHint]);

  const handleRightClickDismiss = useCallback((e: React.MouseEvent, id: string) => {
    e.preventDefault();
    e.stopPropagation();
    // Trigger fade-out animation, then remove after delay
    setDismissingIds(prev => new Set(prev).add(id));
    setTimeout(() => {
      onDismiss(id);
      setDismissingIds(prev => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }, 150);
  }, [onDismiss]);

  return (
    // THR-1711 (5): `absolute`, not `fixed`. GameView mounts the stack inside the
    // map area (a `relative` box), so it anchors to the map's own corner rather
    // than the viewport's, where it sat on top of the Chronicle sidebar. Top-right,
    // not bottom-right: the action drawer rises from the map's bottom edge, and a
    // bottom-anchored toast covered its Cast bar.
    <div
      data-testid="toast-stack"
      className="absolute right-4 top-4 flex flex-col gap-2 pointer-events-none"
      // THR-2132 — the Stage's band (Law 35), the height the raw `z-50` held: toasts stay
      // readable over a Stage moment, whose place tag now keeps to the window's bottom edge.
      // While the Stage is open the stack narrows to its window strip, so the panel never
      // clips a toast's first words (the strip is 280px at 1920, narrower than a toast).
      style={{ maxWidth: stageOpen ? TOAST_W_ON_STAGE : 'var(--toast-w)', zIndex: Z_BAND.stage, ...(belowStillCard ? { top: STILL_CARD_BOTTOM_PX } : {}) }}
      aria-live="polite"
      aria-label="Notifications"
    >
      {toasts.slice(-MAX_VISIBLE_TOASTS).map(toast => {
        const accentColor = (toast.band && BAND_ACCENT[toast.band])
          ?? (toast.sphere ? getSphereColor(toast.sphere) : 'var(--accent-gold-dim)');
        const navTarget = toast.navigationTarget;
        const isNavigable = Boolean(navTarget && onNavigate) || Boolean(toast.onClick) || Boolean(toast.actorId && onSelectAgent);
        const isDismissing = dismissingIds.has(toast.id);
        const receiptLocked = receiptOpenLocked && navTarget?.kind === 'receipt';
        const showLockedHint = receiptLocked && lockedHint?.id === toast.id;
        const visual = toastVisuals?.[toast.id] ?? null;
        // A toast names a subject when what its click opens is a person, place, faction, army or relic.
        const namesSubject = !!toastVisuals && !!navTarget && navTargetHasPicture(navTarget);
        const grouped = isGroupedToast(toast);
        const groupOpen = grouped && openGroupIds.has(toast.id);
        return (
          <AnimateMount key={toast.id} show={!isDismissing} animation="anim-fade-up" duration={150}>
            <div
              key={showLockedHint ? `locked-${lockedHint?.n}` : 'toast'}
              data-receipt-locked={receiptLocked ? 'true' : undefined}
              data-testid="toast"
              {...rowDressingAttrs(visual, namesSubject)}
              className={`pointer-events-auto rounded-md shadow-lg backdrop-blur-sm border-l-[3px] px-3 py-2 flex items-start gap-2 cursor-pointer group${showLockedHint ? ' anim-shake-no' : ''}`}
              style={{
                backgroundColor: 'var(--bg-raised)',
                borderLeftColor: accentColor,
                borderTop: '1px solid var(--border-subtle)',
                borderRight: '1px solid var(--border-subtle)',
                borderBottom: '1px solid var(--border-subtle)',
              }}
              data-toast-group={grouped ? toast.groupKey : undefined}
              data-toast-count={grouped ? toast.count : undefined}
              aria-expanded={grouped ? groupOpen : undefined}
              onClick={() => {
                // THR-2194 — a grouped toast opens (or folds) its list; it navigates nowhere.
                if (grouped) {
                  if (groupOpen) onRelease?.(toast.id); else onHold?.(toast.id);
                  toggleGroup(toast.id);
                  return;
                }
                // THR-1877 — a receipt waits while a moment holds the foreground.
                if (receiptLocked) {
                  setLockedHint(prev => ({ id: toast.id, n: (prev?.n ?? 0) + 1 }));
                  return;
                }
                // Prefer navigationTarget, fall back to legacy onClick/actorId
                if (navTarget && onNavigate) {
                  onNavigate(navTarget);
                } else if (toast.onClick) {
                  toast.onClick();
                } else if (toast.actorId && onSelectAgent) {
                  onSelectAgent(toast.actorId);
                }
                onDismiss(toast.id);
              }}
              onContextMenu={(e) => handleRightClickDismiss(e, toast.id)}
              role="status"
              aria-label={
                navTarget
                  ? `${toast.message.replace(/\*\*/g, '')} — ${receiptLocked ? TOPBAR_LOCKED_SUFFIX : NAV_TOOLTIPS[navTarget.kind]}`
                  : toast.message.replace(/\*\*/g, '')
              }
              aria-description="Right-click to dismiss"
            >
              <RowPicture visual={visual} />
              <div
                className="flex-1 leading-snug"
                style={{
                  fontSize: 'var(--text-xs)',
                  color: 'var(--text-secondary)',
                  fontFamily: 'var(--font-body)',
                }}
              >
                {/* IPK-aware: identity for plain text (THR-628) */}
                {renderProseWithIPK(toast.message)}
                {showLockedHint && (
                  <span
                    data-testid="toast-receipt-locked"
                    className="block"
                    style={{ color: 'var(--text-tertiary)', marginTop: 'var(--space-1)' }}
                  >
                    {TOPBAR_LOCKED_SUFFIX}
                  </span>
                )}
                {groupOpen && (
                  <ul data-testid="toast-group-list" className="block" style={{ marginTop: 'var(--space-1)', listStyle: 'none', padding: 0 }}>
                    {toast.groupMembers!.map(member => {
                      const opens = Boolean(member.navigationTarget && onNavigate) || Boolean(member.actorId && onSelectAgent);
                      return (
                        <li key={member.id}>
                          <button
                            type="button"
                            data-testid="toast-group-member"
                            disabled={!opens}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (member.navigationTarget && onNavigate) onNavigate(member.navigationTarget);
                              else if (member.actorId && onSelectAgent) onSelectAgent(member.actorId);
                              else return;
                              onDismiss(toast.id);
                            }}
                            title={member.navigationTarget ? NAV_TOOLTIPS[member.navigationTarget.kind] : undefined}
                            className="text-left w-full"
                            style={{
                              background: 'none',
                              border: 'none',
                              padding: 'var(--space-1) 0',
                              color: 'var(--text-secondary)',
                              font: 'inherit',
                              cursor: opens ? 'pointer' : 'default',
                              borderTop: '1px solid var(--border-subtle)',
                            }}
                          >
                            {renderProseWithIPK(member.message)}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
              {grouped && (
                <span
                  className="flex-shrink-0"
                  style={{ fontSize: 'var(--text-xs)', color: accentColor, opacity: NAV_GLYPH_OPACITY }}
                  title={groupOpen ? 'Fold the list' : 'Open the list'}
                  aria-hidden="true"
                >
                  <Icon name="disclosure" size="floor" decorative style={{ transform: groupOpen ? 'rotate(180deg)' : 'rotate(90deg)' }} />
                </span>
              )}
              {!grouped && toast.count > 1 && (
                <span
                  className="flex-shrink-0 px-1.5 py-0.5 rounded-full font-bold"
                  style={{
                    fontSize: 'var(--text-xs)',
                    backgroundColor: accentColor + '33',
                    color: accentColor,
                  }}
                >
                  {formatCount(toast.count)}
                </span>
              )}
              {/* Navigation glyph — show kind-specific icon if nav target, else legacy arrow */}
              {navTarget ? (
                <span
                  className="flex-shrink-0 transition-opacity"
                  style={{ fontSize: 'var(--text-xs)', color: accentColor, opacity: NAV_GLYPH_OPACITY }}
                  title={NAV_TOOLTIPS[navTarget.kind]}
                  aria-hidden="true"
                >
                  <Icon name={ICON_FOR_WORLD_REF_KIND[navTarget.kind]} size="floor" decorative />
                </span>
              ) : isNavigable && (
                <span
                  className="flex-shrink-0"
                  style={{ fontSize: 'var(--text-xs)', color: accentColor, opacity: NAV_GLYPH_OPACITY }}
                  aria-hidden="true"
                >
                  <Icon name="forward" size="floor" decorative />
                </span>
              )}
              {/* Keyboard-accessible dismiss button — visible on focus */}
              <button
                className="flex-shrink-0 opacity-0 group-focus-within:opacity-100 hover:opacity-100 transition-opacity"
                style={{
                  fontSize: 'var(--text-xs)',
                  color: 'var(--text-tertiary)',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  padding: '0 2px',
                  lineHeight: 1,
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  onDismiss(toast.id);
                }}
                aria-label="Dismiss notification"
                tabIndex={0}
              >
                <Icon name="close" size="floor" decorative />
              </button>
            </div>
          </AnimateMount>
        );
      })}
    </div>
  );
}
