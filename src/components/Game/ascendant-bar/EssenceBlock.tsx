/**
 * EssenceBlock — the god's essence pools, readable as a spend (THR-1607, plan B4).
 *
 * What changed, and the law behind each piece:
 * - The fill scales to {@link ESSENCE_BAR_CEILING} (the starting pool), not `/10`,
 *   so a spend visibly moves the bar (Law 47). Under the old scale every pool of
 *   ten or more drew full, and pools start at fifty.
 * - Each row shows its whole-number balance — the one numeral Law 13's ratified
 *   exception allows, a resource-pool balance in persistent chrome
 *   (`formatEssencePool`).
 * - The order is fixed by the selector; a spend never reorders the list.
 * - The four Foundation spheres fold under *Elder powers*, closed by default,
 *   unless the god's own identity holds one.
 * - The whole row — icon, label, bar, numeral, arrow — is one hover target
 *   (THR-1713 D1): round-2 testers pointed at bars, not 13px digits. Its hover
 *   gives the sphere's role, a trend word, and what fed or drew the pool lately
 *   (D2), read from the engine's movement record; the arrow reads the same one.
 * - After a spend the row shows the Law 15 delta cluster for
 *   {@link ESSENCE_SPEND_FLASH_MS}; hovering a card lights the row it will draw
 *   from before the player commits.
 */
import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { SphereIcon } from '../../shared/SphereIcon';
import { Tooltip } from '../../shared/Tooltip';
import { DeltaCluster } from '../../shared/DeltaCluster';
import { getSphereColor } from '../../../data/sphereIcons';
import { SPHERE_COPY, ESSENCE_ELDER_FOLD_LABEL, ESSENCE_TREND_WORDS } from '../../../data/ascendant-bar-content';
import { sphereDeltaReading } from '../../../engine/aftermathWords';
import {
  ESSENCE_REFILL_RUNG_STEPS,
  ESSENCE_REFILL_TAG_SEPARATOR,
  ESSENCE_REFILL_KEY,
  ESSENCE_REFILL_WORDS,
  ESSENCE_UPKEEP_TAG,
  ESSENCE_LOW_HOVER,
  ESSENCE_LOW_ARIA,
  ESSENCE_ASLEEP_HOVER,
  ESSENCE_PRIMARY_HOVER,
  ESSENCE_REFILL_KEY_ON_SCREEN,
  essenceRefillAriaLabel,
} from '../../../data/essence-refill-content';
import type { SphereName } from '../../../types';
import { playerSpendSince, type EssenceMovementRecord } from '../../../engine/essenceMovement';
import type { EssenceRowView } from './selectors';
import {
  ESSENCE_BAR_CEILING,
  ESSENCE_SPEND_FLASH_MS,
  ESSENCE_FOUNDATION_FOLDED_DEFAULT,
  readElderHeaderLatch,
  writeElderHeaderLatch,
  subscribePricedSpheres,
  getPricedSpheresVersion,
  hasPricedSphere,
  hasNamedSphere,
  announceSpentSphere,
  hasSpentSphere,
  hasSpentAnySphere,
  essenceRunsLow,
  essenceFillPct,
  essenceBalanceText,
  getEssencePreviewSphere,
  subscribeEssencePreview,
} from './essenceDisplay';
import styles from './styles.module.css';
import { FirstUseCaption, FirstUseCaptionZone } from '../../shared/FirstUseCaption';

/**
 * The smallest player spend between two renders that lights the ▼. A refund can
 * leave a fraction behind; a hand or a cast costs whole measures.
 */
export const ESSENCE_SPEND_FLASH_MIN_DROP = 1;

const TREND_COLOR: Record<string, string> = {
  rising: 'var(--positive)',
  steady: 'var(--text-secondary)',
  ebbing: 'var(--negative)',
};

const TREND_ARROW: Record<string, string> = {
  rising: '↑', steady: '—', ebbing: '↓',
};

/**
 * Tracks the player's own spends from a pool and returns the spend still on
 * show, or 0 (THR-2061, plan E4/U5).
 *
 * Only `spend_nudge` and `spend_cast` in the movement record light it
 * (`playerSpendSince`): income, upkeep or a sustained control never do. A
 * spend of at least {@link ESSENCE_SPEND_FLASH_MIN_DROP} starts (or extends) the
 * flash; spends inside one flash accumulate, so two quick casts read as one
 * bigger bite. The timer lives in a ref and is cleared only by a new spend or
 * the unmount — a refill tick re-rendering the row can no longer cancel it and
 * leave the ▼ stuck (the round-5 fault).
 */
export function useSpendFlash(movement: EssenceMovementRecord | undefined): number {
  const previous = useRef(movement);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const spent = playerSpendSince(previous.current, movement);
    previous.current = movement;
    if (!(spent >= ESSENCE_SPEND_FLASH_MIN_DROP)) return;
    setShown((s) => s + spent);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      setShown(0);
    }, ESSENCE_SPEND_FLASH_MS);
  }, [movement]);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  return shown;
}

/**
 * THR-1985 — the refill rung: three small dots, filled to the band. Tighter than
 * `StepDots` (its 6px gap does not fit under a two-digit balance in the
 * 1080p rail). Same step tokens, so it reads as the same magnitude mark.
 */
function RefillRung({ testId, band, filled, upkeep, label }: {
  testId?: string;
  band?: string;
  filled: number;
  upkeep?: boolean;
  label?: string;
}) {
  return (
    <span
      data-testid={testId}
      data-refill-band={band}
      data-upkeep={upkeep || undefined}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
      style={{ display: 'inline-flex', gap: 2, lineHeight: 0 }}
    >
      {Array.from({ length: ESSENCE_REFILL_RUNG_STEPS }, (_, i) => (
        <span
          key={i}
          style={{
            width: 4, height: 4, borderRadius: '50%',
            background: i < filled ? 'var(--step-completed)' : 'var(--step-pending)',
          }}
        />
      ))}
    </span>
  );
}

interface EssenceRowProps {
  row: EssenceRowView;
  previewed: boolean;
}

function EssenceRow({ row, previewed }: EssenceRowProps) {
  const [expanded, setExpanded] = useState(false);
  const color = getSphereColor(row.sphere);
  const sphereCopy = SPHERE_COPY[row.sphere as SphereName];
  const label = sphereCopy?.label ?? row.sphere;
  const trendColor = TREND_COLOR[row.trend];
  const arrow = TREND_ARROW[row.trend];
  // THR-2148 (U1) — the bar ends at the pool's limit; the starting 50 is the fallback.
  const fillPct = essenceFillPct(row.level, row.cap ?? ESSENCE_BAR_CEILING);
  const balance = essenceBalanceText(row.level, row.cap);
  const spent = useSpendFlash(row.movement);
  const spendReading = spent > 0 ? sphereDeltaReading(-spent / ESSENCE_BAR_CEILING, label) : null;

  const refillWords = row.refill ? ESSENCE_REFILL_WORDS[row.refill.band] : null;
  const low = essenceRunsLow(row.level, row.cap);
  const baseHover = row.hoverDesc ?? sphereCopy?.role ?? '';
  const hover = row.isPrimary ? `${ESSENCE_PRIMARY_HOVER} ${baseHover}`.trim() : baseHover;

  return (
    <div>
      <Tooltip label={label} desc={low ? `${ESSENCE_LOW_HOVER} ${hover}`.trim() : hover} focusable={false} block>
      <div
        className={styles.essenceRow}
        data-testid={`essence-row-${row.sphere}`}
        data-previewed={previewed || undefined}
        data-low={low || undefined}
        onClick={() => setExpanded((v) => !v)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setExpanded((v) => !v); }}
        aria-expanded={expanded}
        style={previewed ? {
          background: 'var(--bg-hover)',
          boxShadow: `inset 2px 0 0 ${color}`,
        } : undefined}
      >
        <SphereIcon sphere={row.sphere} size={16} />
        {/* THR-2148 — two lines: the sphere word and "53 / 55" above, the bar and
            the refill rung below. On one line the limit took the bar's width
            (5px at 1920 in the 142px rail); stacked, the bar keeps most of it. */}
        <span className={styles.essenceRowBody}>
          <span className={styles.essenceRowLine}>
            <span style={{
              fontFamily: 'var(--font-body)', fontSize: 'var(--text-xs)',
              color: row.isPrimary ? 'var(--text-primary)' : row.isSecondary ? 'var(--text-secondary)' : 'var(--text-muted)',
              minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            }}>
              {label}
            </span>
            <span
              data-testid={`essence-balance-${row.sphere}`}
              data-cap={row.cap}
              aria-label={low ? `${balance.aria}, ${ESSENCE_LOW_ARIA}` : balance.aria}
              style={{
                fontFamily: 'var(--font-body)', fontSize: 'var(--text-sm)', fontWeight: 600, // THR-2125 R1 — the spendable pools read first
                color: low ? 'var(--warning)' : row.isPrimary || row.isSecondary ? 'var(--text-primary)' : 'var(--text-secondary)',
                flexShrink: 0, textAlign: 'right',
                fontVariantNumeric: 'tabular-nums',
                whiteSpace: 'nowrap',
                cursor: 'help',
              }}
            >
              {balance.text}
            </span>
          </span>
          <span className={styles.essenceRowLine}>
            {/* THR-2153 — the spend mark floats over the bar, out of flow: in flow
                it took its width from the sphere word ("M…") and the bar (0px). */}
            <span className={styles.essenceFillSlot}>
              <div className={styles.essenceFillBar}>
                <div
                  data-testid={`essence-fill-${row.sphere}`}
                  data-fill-pct={Math.round(fillPct)}
                  style={{
                    height: '100%', width: `${fillPct}%`,
                    background: color,
                    opacity: row.isPrimary ? 1 : row.isSecondary ? 0.75 : 0.5,
                    transition: 'width 0.4s ease-out',
                  }}
                />
              </div>
              {spendReading && (
                <span data-testid={`essence-spend-${row.sphere}`} className={styles.essenceSpendMark}>
                  <DeltaCluster
                    direction={spendReading.direction}
                    count={spendReading.count}
                    label={spendReading.label}
                  />
                </span>
              )}
            </span>
            {/* THR-1985 — how fast this pool refills: a rung at the bar's end, so it
                takes no width from the label; the word is the rung's accessible
                name and the row hover's refill sentence (Law 13: a word, never a rate). */}
            {row.refill && refillWords && (
              <RefillRung
                testId={`essence-refill-${row.sphere}`}
                band={row.refill.band}
                filled={refillWords.rung}
                upkeep={row.refill.upkeep}
                label={
                  row.refill.upkeep
                    ? `${essenceRefillAriaLabel(row.refill.band)}${ESSENCE_REFILL_TAG_SEPARATOR}${ESSENCE_UPKEEP_TAG}`
                    : essenceRefillAriaLabel(row.refill.band)
                }
              />
            )}
            {/* THR-2148 — the arrow ends the bar line, so the sphere word keeps the width. */}
            <span
              data-testid={`essence-trend-${row.sphere}`}
              data-trend={row.trend}
              aria-label={ESSENCE_TREND_WORDS[row.trend]}
              // THR-2177 (U4) — the arrow fits the 8 px bar line (the glyph overhangs into the row's padding), so the row is ~42 px, not 50.
              style={{ fontFamily: 'var(--font-body)', fontSize: 'var(--text-xs)', color: trendColor, minWidth: 12, lineHeight: 'var(--essence-bar-line, 8px)', alignSelf: 'center', textAlign: 'center' }}
            >
              {arrow}
            </span>
          </span>
        </span>
      </div>
      </Tooltip>
      {expanded && sphereCopy && (
        <div style={{
          fontFamily: 'var(--font-body)', fontStyle: 'italic',
          fontSize: 'var(--text-xs)', color: 'var(--text-muted)', lineHeight: 1.5,
          padding: '4px 6px 4px 30px',
        }}>
          {sphereCopy.role}
        </div>
      )}
    </div>
  );
}

interface EssenceBlockProps {
  rows: EssenceRowView[];
  /**
   * The quiet first map: a pool shows as a full row only once it is in use (the god's
   * own, priced by a card on screen, hovered, spent from or running low); the rest
   * wait as small marks on one line. Off by default: every pool is a row.
   */
  wakeOnUse?: boolean;
}

/** A pool nothing has asked for yet: its mark alone, the balance in its hover. */
function AsleepPool({ row, previewed }: { row: EssenceRowView; previewed: boolean }) {
  const label = SPHERE_COPY[row.sphere as SphereName]?.label ?? row.sphere;
  const balance = essenceBalanceText(row.level, row.cap);
  return (
    <Tooltip label={label} desc={ESSENCE_ASLEEP_HOVER.replace('{balance}', balance.text)} focusable={false}>
      <span
        data-testid={`essence-asleep-${row.sphere}`}
        data-previewed={previewed || undefined}
        role="img"
        aria-label={`${label}, ${balance.aria}`}
        style={{ display: 'inline-flex', opacity: previewed ? 1 : 0.6, cursor: 'help' }}
      >
        <SphereIcon sphere={row.sphere} size={14} />
      </span>
    </Tooltip>
  );
}

/**
 * THR-1858 — true once any elder pool has dropped by a spend
 * ({@link ESSENCE_SPEND_FLASH_MIN_DROP} or more) since the block mounted. The
 * baseline is the first reading, so a pool that only refills never trips it.
 * A row that vanishes counts as emptied: `selectEssenceRows` drops an elder
 * sphere at 0, so a charge that drains the pool removes its row (review gate).
 */
function useElderCharge(elderRows: readonly EssenceRowView[]): boolean {
  const baseline = useRef<Map<SphereName, number> | null>(null);
  const [charged, setCharged] = useState(false);
  const levels = elderRows.map((r) => `${r.sphere}:${r.level}`).join('|');
  useEffect(() => {
    if (charged) return;
    if (baseline.current === null) {
      baseline.current = new Map(elderRows.map((r) => [r.sphere, r.level]));
      return;
    }
    const now = new Map(elderRows.map((r) => [r.sphere, r.level]));
    for (const [sphere, before] of baseline.current) {
      const level = now.get(sphere) ?? 0;
      if (before - level >= ESSENCE_SPEND_FLASH_MIN_DROP) {
        setCharged(true);
        return;
      }
    }
    for (const r of elderRows) {
      const before = baseline.current.get(r.sphere);
      if (before === undefined || r.level > before) baseline.current.set(r.sphere, r.level);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `levels` is the content key of `elderRows`
  }, [levels, charged]);
  return charged;
}

export function EssenceBlock({ rows, wakeOnUse = false }: EssenceBlockProps) {
  const [elderOpen, setElderOpen] = useState(!ESSENCE_FOUNDATION_FOLDED_DEFAULT);
  const preview = useSyncExternalStore(
    subscribeEssencePreview,
    getEssencePreviewSphere,
    getEssencePreviewSphere,
  );

  const ownRows = rows.filter((r) => !r.isElder);
  const elderRows = rows.filter((r) => r.isElder);
  // THR-1858 — the first charge to an elder pool opens the fold: a Chaos card's
  // price drained a pool the player could not see (warm round 2). It opens once;
  // the player may fold it again afterwards.
  const elderCharged = useElderCharge(elderRows);
  useEffect(() => {
    if (elderCharged && !wakeOnUse) setElderOpen(true);
  }, [elderCharged, wakeOnUse]);
  const [elderHeaderLatched, setElderHeaderLatched] = useState(readElderHeaderLatch);
  const elderHoveredNow = elderRows.some((r) => r.sphere === preview);
  // THR-2231 — a card face that prices its cost in an elder pool ("✦2 Order")
  // shows the header too: the word on the card must have a row to point at.
  const pricedVersion = useSyncExternalStore(
    subscribePricedSpheres,
    getPricedSpheresVersion,
    getPricedSpheresVersion,
  );
  const elderPricedNow = elderRows.some((r) => hasPricedSphere(r.sphere));
  // The quiet first map: remember each pool the player has spent from, so its row
  // stays once the movement window that recorded the spend has rolled away.
  const movementKey = rows.map((r) => `${r.sphere}:${r.movement?.current.fromTick ?? ''}:${r.level}`).join('|');
  useEffect(() => {
    for (const r of rows) {
      if (playerSpendSince(undefined, r.movement) >= ESSENCE_SPEND_FLASH_MIN_DROP) announceSpentSphere(r.sphere);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `movementKey` is the content key of `rows`
  }, [movementKey]);
  useEffect(() => {
    if (elderHeaderLatched || !(elderCharged || elderHoveredNow || elderPricedNow)) return;
    setElderHeaderLatched(true);
    writeElderHeaderLatch();
  }, [elderHeaderLatched, elderCharged, elderHoveredNow, elderPricedNow, pricedVersion]);

  if (rows.length === 0) {
    return (
      <div style={{ fontFamily: 'var(--font-body)', fontStyle: 'italic', fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
        No essence gathered yet.
      </div>
    );
  }

  // A hovered card that draws on an elder power opens the fold for as long as it
  // is hovered — the preview must land on a row the player can see.
  const elderHovered = elderRows.some((r) => r.sphere === preview);
  // On the quiet first map the fold opens by the player's hand alone.
  const elderShown = wakeOnUse ? elderOpen || elderRows.some((r) => hasNamedSphere(r.sphere)) : elderOpen || elderHovered;
  // THR-1986 — the header itself waits for the first elder charge or elder-card
  // hover, then stays (latched, Law 51).
  // On the quiet first map it waits for a spend from an elder pool, and nothing else.
  const elderHeaderShown = wakeOnUse
    ? elderCharged || elderRows.some((r) => hasSpentSphere(r.sphere) || hasNamedSphere(r.sphere))
    : elderHeaderLatched || elderCharged || elderHovered || elderPricedNow;

  const awake = (r: EssenceRowView) =>
    // A price on a card does not wake a pool (agent players, 2026-12-17: a card with no
    // sphere of its own prices in whichever pool is fullest, so every pool woke in turn).
    !wakeOnUse || r.isPrimary || hasSpentSphere(r.sphere) || hasNamedSphere(r.sphere) || essenceRunsLow(r.level, r.cap);
  const awakeRows = ownRows.filter(awake);
  const asleepRows = ownRows.filter((r) => !awake(r));
  // The refill dots are named once the player has a spend to watch come back.
  const refillKeyShown = ESSENCE_REFILL_KEY_ON_SCREEN && rows.some((r) => r.refill) && (!wakeOnUse || hasSpentAnySphere());

  return (
    // THR-1894 (frame plan § F6): the spheres held, two to a row, so the hand keeps the rail's height.
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '2px 8px' }}>
      {awakeRows.map((row) => (
        <EssenceRow key={row.sphere} row={row} previewed={row.sphere === preview} />
      ))}
      {asleepRows.length > 0 && (
        <div
          data-testid="essence-asleep"
          style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: 10, padding: '4px 6px' }}
        >
          {asleepRows.map((row) => <AsleepPool key={row.sphere} row={row} previewed={row.sphere === preview} />)}
        </div>
      )}
      {elderRows.length > 0 && elderHeaderShown && (
        <>
          <div style={{ gridColumn: '1 / -1' }}>
          <FirstUseCaptionZone id="elder_powers">
          <Tooltip id="ui.essence.foundation_fold" focusable={false}>
            <button
              type="button"
              data-testid="essence-elder-fold"
              aria-expanded={elderShown}
              onClick={() => setElderOpen((v) => !v)}
              className={styles.essenceRow}
              style={{
                border: 'none', background: 'none', width: '100%',
                fontFamily: 'var(--font-body)', fontStyle: 'italic', fontSize: 'var(--text-xs)',
                color: 'var(--text-muted)', textAlign: 'left',
              }}
            >
              <svg
                width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"
                className={`${styles.chevron} ${elderShown ? styles.chevronOpen : ''}`}
              >
                <path d="M3 2 L7 5 L3 8" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {ESSENCE_ELDER_FOLD_LABEL}
            </button>
          </Tooltip>
          <FirstUseCaption id="elder_powers" />
          </FirstUseCaptionZone>
          </div>
          {elderShown && elderRows.map((row) => (
            <EssenceRow key={row.sphere} row={row} previewed={row.sphere === preview} />
          ))}
        </>
      )}
      {/* THR-1985 — Law 12: the rung is named once, under the rows, since a
          row is too narrow for its word; each row's hover still says it. */}
      {refillKeyShown && (
        <div
          data-testid="essence-refill-key"
          style={{
            gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: 6,
            padding: '2px 6px', fontFamily: 'var(--font-body)', fontStyle: 'italic',
            fontSize: 'var(--text-xs)', color: 'var(--text-muted)',
          }}
        >
          <RefillRung filled={ESSENCE_REFILL_WORDS.steady.rung} />
          {ESSENCE_REFILL_KEY}
        </div>
      )}
    </div>
  );
}
