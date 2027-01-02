/**
 * The Inspector page's parts (THR-1876 § D5): the Act row, the Connections block,
 * *In this land* and "More when widened". Each renders a view model; none reads the graph.
 */
import { useEffect, useState, type CSSProperties } from 'react';
import type { ActOnVM, ConnectionsVM, LandIndexVM } from '../../../engine/views/subjects/subjectTypes';
import type { SphereName } from '../../../types';
import { Chip } from '../../shared/Chip';
import { Button } from '../../shared/Button';
import { QuietSlot } from '../../shared/QuietSlot';
import { LinkRows, SectionLabel } from '../../shared/Section';
import { INSPECTOR_WORDS } from '../../../data/view-content';
import { bandAccentColor } from '../outcomeBandAccent';
import { Tooltip } from '../../shared/Tooltip';
import { ForecastWedge } from '../encounter-stage/shells/NudgeStageHeader';

const blockStyle: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', minWidth: 0 };

/** What a press on an armed card reports back (the host's one cast path). */
export interface ActCastResult {
  cast: boolean;
  reason: string | null;
}

/**
 * Act on <name> (call 1): the subject's cards, sphere-tinted (the loved tint).
 *
 * With `onCast` (the game, THR-1911) each card is a button and casting takes two beats
 * (Law 48): the first press arms the card and offers "Cast on <name>", the second press
 * (or Cast) casts it. A locked card arms nothing: it shakes and names its reason (Law 47).
 * Without `onCast` (the lab) the cards are plain chips — no dead buttons (Law 25).
 */
export function ActOnRow({ actOn, targetName, onCast, compact = false }: {
  actOn: ActOnVM;
  targetName?: string;
  onCast?: (actionId: string) => ActCastResult;
  /** THR-1913 — the row tray: no heading drawn (the row above names the target); the section keeps its name. */
  compact?: boolean;
}) {
  const [armed, setArmed] = useState<string | null>(null);
  const [shaking, setShaking] = useState<string | null>(null);
  const [said, setSaid] = useState<{ id: string; reason: string } | null>(null);
  const name = targetName ?? '';
  // A card that left the row (cast, spent, gone locked) disarms itself.
  useEffect(() => {
    if (armed && !actOn.cards.some(c => c.actionId === armed && c.available)) setArmed(null);
  }, [actOn.cards, armed]);

  const press = (actionId: string, available: boolean, reason: string | null) => {
    if (!onCast) return;
    if (!available) {
      setArmed(null);
      setShaking(actionId);
      setSaid(reason ? { id: actionId, reason } : null);
      setTimeout(() => setShaking(s => (s === actionId ? null : s)), 400);
      return;
    }
    if (armed !== actionId) {
      setArmed(actionId);
      setSaid(null);
      return;
    }
    const result = onCast(actionId);
    setArmed(null);
    if (!result.cast && result.reason) setSaid({ id: actionId, reason: result.reason });
  };

  // THR-2097 (rule R8): nothing castable is one quiet line in a dashed frame — no gold heading over nothing.
  if (actOn.cards.length === 0) {
    return <QuietSlot data-inspector-act="" label={actOn.heading}>{actOn.emptyLine}</QuietSlot>;
  }
  // 2026-12-17 (Christian: "Explanatory text should be tooltips"): why a card is locked
  // ("Your presence is not here…") is the dimmed card's hover, not a line under the row.
  // A press on a locked card still says it, since that answers the press.
  return (
    <section data-inspector-act="" style={blockStyle} aria-label={actOn.heading}>
      {/* THR-2123 (decision 3): an ordinary heading — the page's one gold is the Now highlight (Law 31). */}
      {!compact && <SectionLabel label={actOn.heading} gold={false} />}
      {(
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
          {actOn.cards.map(card => {
            const tint = card.sphere ? { sphere: card.sphere as SphereName } : ('neutral' as const);
            const isArmed = armed === card.actionId;
            const reason = said?.id === card.actionId ? said.reason : null;
            const chip = (
              <Chip
                role="state"
                size="sm"
                label={card.name}
                tint={tint}
                onOpen={onCast ? () => press(card.actionId, card.available, card.reason) : undefined}
                style={isArmed ? { outline: '2px solid var(--border-gold)', outlineOffset: '2px' } : undefined}
              />
            );
            return (
              <span key={card.actionId} data-act-card={card.actionId} data-available={card.available ? 'true' : 'false'} data-armed={isArmed ? 'true' : 'false'}
                className={shaking === card.actionId ? 'anim-shake-no' : undefined}
                style={{ display: 'inline-flex', flexDirection: 'column', gap: '4px', opacity: card.available ? 1 : 0.6, minWidth: 0 }}>
                {!card.available && card.reason
                  ? <Tooltip label={card.name} desc={card.reason}>{chip}</Tooltip>
                  : chip}
                {card.fate && (
                  <span data-act-fate={card.fate.word} style={{ fontSize: 'var(--text-xs)', fontWeight: 700, color: bandAccentColor(card.fate.band, 'var(--accent-gold)') }}>
                    {card.fate.word}
                  </span>
                )}
                {isArmed && card.odds && card.oddsTier && (
                  <Tooltip id={`ui.forecast.${card.oddsTier}`}>
                    {/* The wedge, its word in the hover: "Odds: Fated" was a bare word where every
                        other odds is a mark (agent round 26). */}
                    <span data-act-odds={card.odds} aria-label={INSPECTOR_WORDS.castOdds.replace('{word}', card.odds)} style={{ display: 'inline-flex' }}>
                      <ForecastWedge tier={card.oddsTier} word={card.odds} compact />
                    </span>
                  </Tooltip>
                )}
                {isArmed && (
                  <Button variant="primary" size="sm" onClick={() => press(card.actionId, true, null)} data-act-cast={card.actionId}>
                    {INSPECTOR_WORDS.castOn.replace('{name}', name)}
                  </Button>
                )}
                {reason && <span role={said?.id === card.actionId ? 'status' : undefined} style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)' }}>{reason}</span>}
              </span>
            );
          })}
        </div>
      )}
    </section>
  );
}

/**
 * Connections (call 8), always last: six groups in one order, each counted, sorted, and
 * — docked, only when the page must fold to fit — folded to its first rows plus "Show all N".
 */
export function ConnectionsBlock({
  connections,
  folded,
  onShowAll,
}: {
  connections: ConnectionsVM;
  folded: ReadonlySet<string>;
  onShowAll: (groupId: string) => void;
}) {
  if (connections.groups.length === 0) return null; // Law 25
  return (
    <section data-inspector-connections="" style={blockStyle} aria-label={connections.title}>
      <SectionLabel label={connections.title} gold={false} />
      {connections.groups.map(group => {
        const isFolded = folded.has(group.id) && group.rows.length > group.foldAfter;
        const rows = isFolded ? group.rows.slice(0, group.foldAfter) : group.rows;
        return (
          <div key={group.id} data-connections-group={group.id} data-folded={isFolded ? 'true' : 'false'} style={{ minWidth: 0 }}>
            <div style={{ fontSize: 'var(--text-xs)', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '4px' }}>
              {group.total > 1 ? `${group.label} · ${group.total}` : group.label}
            </div>
            <LinkRows rows={rows} />
            {isFolded && (
              <Button variant="ghost" size="sm" onClick={() => onShowAll(group.id)} style={{ marginTop: '4px' }}>
                {INSPECTOR_WORDS.showAll.replace('{n}', String(group.total))}
              </Button>
            )}
          </div>
        );
      })}
    </section>
  );
}

/**
 * *In this land* (call 17): its places first, then who and what is here; never folded.
 * 2026-12-16: an empty row is not drawn ("No one lives here." / "No one holds this land."
 * stood on every patch of open ground; the header's "Held by no one" already says the
 * second), and a land with nothing in it draws no section (Law 25).
 */
export function InThisLand({ index }: { index: LandIndexVM }) {
  const rows = index.rows.filter(row => row.rows.length > 0);
  if (rows.length === 0) return null;
  return (
    <section data-inspector-in-this-land="" style={blockStyle} aria-label={index.title}>
      <SectionLabel label={index.title} gold={false} />
      {rows.map(row => (
        <div key={row.id} data-land-row={row.id} style={{ minWidth: 0 }}>
          {/* THR-2123 (decision 3): a Text 700 row, not a third heading rank. */}
          <div style={{ fontSize: 'var(--text-sm)', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 'var(--space-1)' }}>{row.label}</div>
          <LinkRows rows={row.rows} />
        </div>
      ))}
    </section>
  );
}

/**
 * "More when widened: Chronicle · Chapters" — what this size hides that a wider one shows.
 * A button that widens when the host can widen; otherwise the same words as a plain line
 * (the lab, where every size is already drawn). Never shown when nothing is hidden.
 */
export function MoreWhenWidened({ hidden, onWiden }: { hidden: readonly string[]; onWiden?: () => void }) {
  if (hidden.length === 0) return null;
  const text = `${INSPECTOR_WORDS.moreWhenWidened}: ${hidden.join(' · ')}`;
  return onWiden ? (
    <Button variant="ghost" size="sm" onClick={onWiden} data-inspector-more="">{text}</Button>
  ) : (
    <p data-inspector-more="" style={{ margin: 0, fontSize: 'var(--text-sm)', color: 'var(--text-tertiary)' }}>{text}</p>
  );
}
