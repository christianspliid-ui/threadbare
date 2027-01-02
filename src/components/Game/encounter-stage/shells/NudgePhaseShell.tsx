/**
 * NudgePhaseShell — THR-775 (WS2 interface).
 *
 * The nudge encounter stage: motive strip, test panel, the hand, and the commit
 * that hands the step to fate. Rendered *inside* the existing EncounterVeil in
 * place of the legacy choice blocks — no new mount, no new modal host, and the
 * THR-668 interrupt registration is inherited from the veil.
 *
 * **Words, never numerals.** The difficulty, the forecast, and the tolls all
 * render as words (ruling 6). The numbers exist on the model for the designer
 * view alone, which lives in the DebugPanel and is off by default.
 *
 * Plan: `Docs/plans/2026-07-27-nudge-encounter-experience-ws1-ws2.md` § WS2
 */

import { PROBABILITY_CEILING } from '../../../../engine/resolutionService';
import { chanceAtCeiling, liftedToCeiling } from '../../../../engine/encounters/oddsCardAtCeiling';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { EntityVisual } from '../../../shared/EntityVisual';
import { Tooltip } from '../../../shared/Tooltip';
import { Icon } from '../../../shared/Icon';
import { ChanceWedge } from '../../../shared/ChanceWedge';
import { PIP_ODDS_TIERS } from '../../../../data/nudge-pip-vocabulary';
import type { ForecastTier } from '../../../../types/traces/encounter-traces';
import { Button } from '../../../shared/Button';
import { CostPips } from '../../../shared/OddsPips';
import { READING_BACKING } from '../../../shared/readingBacking';
import { CardFace } from '../../../shared/CardFace';
import { formatEssencePool, sphereWord } from '../../../shared/formatEssence';
import { gradientIndexForId } from '../../../../data/entity-visual-fallbacks';
import { resolveEncounterImagePath } from '../../../../data/encounterImageResolver';
import { CARD_JOB_DISPLAY, CARD_JOB_PICTURE_TAGS, nudgeGlyphLegendForHand } from '../../../../data/nudge-card-display';
import { getUITooltip } from '../../../../data/ui-content';
import { DECK_COUNT_TOOLTIP } from '../../../../data/card-offer-content';
import {
  NUDGE_BLOCKED_REASONS,
  NUDGE_COMMIT_LABEL,
  NUDGE_COMMIT_LABEL_SILENT,
  NUDGE_EMPTY_HAND_LINE,
  nudgeHandMoreLine,
  NUDGE_READING_LEGEND_STORE_KEY,
  NUDGE_BAR_ODDS_UNMOVED,
  forecastExactLine,
  forecastExactMark,
  forecastShortfallLine,
  NUDGE_BAR_ODDS_AT_CEILING,
  NUDGE_BAR_ODDS_AT_CEILING_OTHER_WORK,
  NUDGE_BAR_ODDS_LIFTED_TO_CEILING,
  FORECAST_TIER_WEDGE_SHARE,
  nudgeHandSharedHintLine,
  nudgeHandStepLine,
  SCENE_KEYS_ON_SCREEN,
} from '../../../../data/nudge-stage-content';
import { usePrefersReducedMotion } from '../../../../hooks/usePrefersReducedMotion';
import { GODS_CIRCLE_MARK, GODS_CIRCLE_NAME } from '../../../../engine/godsCircle';
import { HELD_GROUND_MARK, HELD_GROUND_NAME } from '../../../../engine/heldGround';
import { ForecastWedge, NudgeBalance, NudgeReadingMarks, forecastMoveDetail, forecastMoveLine } from './NudgeStageHeader';
import {
  isNudgeDesignerViewEnabled,
  subscribeNudgeDesignerView,
} from '../designerView';
import { useNudgeHand, type NudgeHandCard, type UseNudgeHandResult } from '../useNudgeHand';
import { getEssencePreviewSphere, setEssencePreviewSphere } from '../../ascendant-bar/essenceDisplay';
import type { SphereName } from '../../../../types/index';
import type { EncounterStageNudgePhaseModel } from '../types';

// ── Design tokens (the veil's ceremonial palette — Law 30, THR-1010) ───────
// These name the same tokens `EncounterVeil.tsx` uses; the values live in
// `index.css`. Previously both files declared their own `#d4af37`, which had
// drifted from `--accent-gold`. `TEXT_WHISPER` also rose to WCAG AA here
// (Law 45) — in this shell it carries the forecast qualifier, the factor
// sentences and the remaining-essence line, all of them information.
const GOLD = 'var(--veil-gold)';
const TEXT_WARM = 'var(--veil-text-warm)';
const TEXT_WHISPER = 'var(--veil-text-whisper)';
const FONT_PROSE = 'var(--font-prose)';

// ── The reading moved out (THR-1478) ───────────────────────────────
// The reach chip, the difficulty unit, the forecast and the factor lines now
// live in `NudgeStageHeader`, because `EncounterVeil` renders them *above* its
// prose — inside its own context strip — and this shell cannot reach that
// subtree from inside itself. The tokens and constants they used went with
// them. The standalone path below draws the same two components, so there is
// one implementation of the reading and two placements of it.

/**
 * THR-1724 — the hand wraps into rows of at most this many cards (Law 33,
 * amended 2026-10-04), replacing the sideways-scrolling single row.
 */
export const CARDS_PER_ROW = 5;
/**
 * A scene card's width: five fit one row of the scene's column at 1920 (Christian,
 * 2026-12-18: "a tighter 4-5 choices").
 */
export const SCENE_CARD_WIDTH_PX = 168;

/**
 * The first-contact reading legend retires once a hand has been committed under
 * it (2026-12-06): it has been on screen for a whole step by then, and from the
 * front door it stacked with two other hints above every story until "got it"
 * was pressed. Each word it names keeps its own hover. Fail-soft: a browser that
 * refuses storage simply keeps showing the legend.
 */
function retireReadingLegend(): void {
  try {
    localStorage.setItem(NUDGE_READING_LEGEND_STORE_KEY, 'true');
  } catch {
    // Private browsing or quota: the legend stays, which is the designed failure.
  }
}

/** The art path a nudge card's picture band draws, or undefined for the designed tile. */
function nudgeCardArtPath(card: Pick<NudgeHandCard, 'imageTag' | 'sphere' | 'job'>): string | undefined {
  // A card its scene gave no picture wears its job's picture (one per job, so a
  // dealt hand of one card per job shares none).
  const tag = card.imageTag ?? (card.job ? CARD_JOB_PICTURE_TAGS[card.job as keyof typeof CARD_JOB_PICTURE_TAGS] : undefined);
  return resolveEncounterImagePath({ tag, kind: 'nudge', sphere: card.sphere }) ?? undefined;
}

/** The hover of a scene card's job mark: what the job does, then the card's own line. */
export function cardHoverLine(card: Pick<NudgeHandCard, 'job' | 'effectLine' | 'resultLine'>): string | undefined {
  const job = card.job ? CARD_JOB_DISPLAY[card.job as keyof typeof CARD_JOB_DISPLAY] : undefined;
  const own = card.resultLine ?? card.effectLine;
  const parts = [job?.desc, own].filter((part): part is string => Boolean(part && part.trim()));
  return parts.length > 0 ? parts.join(' ') : undefined;
}

/** True when a staged card that moves odds (no other job to report) left the odds where they were. */
export function stagedOddsCardsUnmoved(hand: Pick<UseNudgeHandResult, 'cards' | 'selectedIds' | 'forecastMoved'>): boolean {
  if (hand.forecastMoved) return false;
  const staged = new Set(hand.selectedIds);
  return hand.cards.some((card) => staged.has(card.id) && !card.resultLine && card.forecastDelta !== 0);
}

/**
 * The hover of the whole scene card: what it does, what it costs, and why it cannot be
 * played when it cannot. Never empty, so every card answers a hover.
 */
export function cardWholeHoverLine(
  card: Pick<NudgeHandCard, 'job' | 'effectLine' | 'resultLine' | 'essenceCost' | 'payingSphere' | 'blockedReason' | 'state' | 'selected'>,
): string {
  const does = cardHoverLine(card);
  const price = card.essenceCost > 0
    ? `Costs ${card.essenceCost}${card.payingSphere ? ` ${sphereWord(card.payingSphere)}` : ''} essence.`
    : 'Free.';
  const blocked = card.state === 'dimmed' && !card.selected ? card.blockedReason : undefined;
  return [does, price, blocked].filter((part): part is string => Boolean(part && part.trim())).join(' ');
}

/** Ids of the cards whose picture another card in the same hand also wears. */
export function cardsSharingAPicture(cards: readonly NudgeHandCard[]): ReadonlySet<string> {
  const byPath = new Map<string, string[]>();
  for (const card of cards) {
    const path = nudgeCardArtPath(card) ?? '';
    byPath.set(path, [...(byPath.get(path) ?? []), card.id]);
  }
  const shared = new Set<string>();
  for (const ids of byPath.values()) if (ids.length > 1) for (const id of ids) shared.add(id);
  return shared;
}

/** The Mandate line when every card of a hand of two or more carries the same one, else null. */
export function sharedHandHint(cards: readonly NudgeHandCard[]): string | null {
  if (cards.length < 2) return null;
  const first = cards[0].mandateHint;
  if (!first) return null;
  return cards.every((card) => card.mandateHint === first) ? first : null;
}

/** The hand bar's lit button: the act the bar most wants taken. */
const PRIMARY_BAR_BUTTON_STYLE: CSSProperties = {
  padding: '10px 22px',
  borderRadius: 8,
  border: `1px solid ${GOLD}`,
  background: 'rgb(var(--veil-gold-rgb) / 0.1)',
  color: GOLD,
  fontFamily: 'var(--font-body)',
  fontSize: 'var(--text-base)',
  letterSpacing: '0.06em',
  cursor: 'pointer',
  whiteSpace: 'nowrap',
  flexShrink: 0,
};

/** The commit button keeps one width for both of its labels, so the row beside it holds still. */
const COMMIT_BUTTON_STYLE: CSSProperties = { ...PRIMARY_BAR_BUTTON_STYLE, minWidth: 320 };

/** The same button stepped back, while another act leads the bar. */
const QUIET_BAR_BUTTON_STYLE: CSSProperties = {
  ...PRIMARY_BAR_BUTTON_STYLE,
  padding: '10px 8px',
  border: '1px solid transparent',
  background: 'transparent',
  color: TEXT_WARM,
  fontSize: 'var(--text-sm)',
};

/** Gap between cards, both axes. */
const CARD_GAP_PX = 12;

/**
 * THR-1732 — the hand bar (essence left · commit · glyph legend) is pinned to
 * the bottom of whatever column scrolls the shell, so the commit — Law 48's
 * fire beat — never sits below the fold when the hand wraps to a second row.
 * Vertical padding under the commit row.
 */
export const HAND_BAR_PAD_Y_PX = 12;

/**
 * THR-1732 — height of the fade from transparent to the veil void above the
 * bar's solid base. It is also the bar's top padding, so in flow (hand fits)
 * the commit sits about where its old `marginTop: 24` put it, and when the
 * bar is stuck a card sliding under it reads as continuing, not cut.
 */
export const HAND_BAR_FADE_PX = 28;

/**
 * THR-1732 — a void skirt painted below the bar (a solid box-shadow offset
 * downward). Sticky resolves against the column's padding box, so the stuck bar
 * rides `VEIL_FOOTER_CLEARANCE_PX` (24) above the column edge, and without the
 * skirt the card scrolling beneath shows through that strip. Must be at least
 * the scrolling column's bottom padding; the scroll container clips the rest.
 */
export const HAND_BAR_SKIRT_PX = 32;

/** The veil's void colour — the solid base the bar's fade resolves to. */
const VOID = 'var(--veil-void)';

/** Nearest ancestor that scrolls vertically — the column the bar sticks to. */
function findScrollParent(el: HTMLElement | null): HTMLElement | null {
  let node = el?.parentElement ?? null;
  while (node) {
    const { overflowY } = getComputedStyle(node);
    if (overflowY === 'auto' || overflowY === 'scroll') return node;
    node = node.parentElement;
  }
  return null;
}

/**
 * THR-1732 — whether the scroll column holding the shell overflows. Drives the
 * bar's `data-hand-overflow` attribute only: presentation state for evidence
 * and tests, never game state, and the layout does not depend on it (sticky
 * does the work). No `ResizeObserver` (jsdom, old engines) ⇒ stays false.
 */
function useColumnOverflow(ref: RefObject<HTMLElement | null>): boolean {
  const [overflow, setOverflow] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const column = findScrollParent(el);
    if (!column) return;
    const measure = () => setOverflow(column.scrollHeight > column.clientHeight + 1);
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    observer.observe(column);
    measure();
    return () => observer.disconnect();
  }, [ref]);
  return overflow;
}

/**
 * THR-1942 — a card counts as "below the bar" when less than this share of its
 * height shows above the stuck hand bar.
 */
export const HAND_MORE_VISIBLE_FRACTION = 0.6;

/**
 * THR-1942 — gap left between the last card's bottom edge and the bar's top
 * when the "more cards below" line scrolls the hand into view.
 */
export const HAND_MORE_SCROLL_MARGIN_PX = 8;

/** Intersection ratios at which a card's move re-runs the count (every tenth). */
const HAND_MORE_INTERSECTION_STEPS = Array.from({ length: 11 }, (_, i) => i / 10);

/** A card's vertical extent on screen (`getBoundingClientRect` top/bottom). */
export interface CardSpan {
  top: number;
  bottom: number;
}

/**
 * THR-1942 — how many cards sit under the hand bar: part of the card is below
 * the bar's top and less than `visibleFraction` of it shows between the
 * column's top and the bar. A card scrolled off the top is not "below". Pure,
 * so the hidden test runs against stubbed geometry.
 */
export function countCardsBelowBar(
  cards: readonly CardSpan[],
  viewTop: number,
  barTop: number,
  visibleFraction: number = HAND_MORE_VISIBLE_FRACTION,
): number {
  let below = 0;
  for (const card of cards) {
    const height = card.bottom - card.top;
    if (height <= 0 || card.bottom <= barTop) continue;
    const visible = Math.max(0, Math.min(card.bottom, barTop) - Math.max(card.top, viewTop));
    if (visible / height < visibleFraction) below += 1;
  }
  return below;
}

/** The card elements of the hand row (each card sits in a `display: contents` wrapper). */
function handCardElements(row: HTMLElement | null): HTMLElement[] {
  if (!row) return [];
  return [...row.children].map((wrap) => wrap.firstElementChild).filter((el): el is HTMLElement => el instanceof HTMLElement);
}

/**
 * THR-1942 — counts the cards under the stuck hand bar, live as the column
 * scrolls or resizes, and scrolls the column until the last card clears the
 * bar. Presentation state only. No scroll column (or jsdom's zero geometry)
 * ⇒ 0, so the line never shows.
 */
function useCardsBelowBar(
  shellRef: RefObject<HTMLElement | null>,
  rowRef: RefObject<HTMLElement | null>,
  barRef: RefObject<HTMLElement | null>,
  cardCount: number,
): { below: number; reveal: () => void } {
  const [below, setBelow] = useState(0);
  const reducedMotion = usePrefersReducedMotion();
  useEffect(() => {
    const column = findScrollParent(shellRef.current);
    const bar = barRef.current;
    if (!column || !bar) return;
    const measure = () => {
      const spans = handCardElements(rowRef.current).map((el) => el.getBoundingClientRect());
      // The bar's top HAND_BAR_FADE_PX is a see-through fade: a card shows
      // through it, so it is hidden only from the bar's solid base down.
      const barSolidTop = bar.getBoundingClientRect().top + HAND_BAR_FADE_PX;
      setBelow(countCardsBelowBar(spans, column.getBoundingClientRect().top, barSolidTop));
    };
    column.addEventListener('scroll', measure, { passive: true });
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(column);
    observer?.observe(bar);
    if (rowRef.current) observer?.observe(rowRef.current);
    // The veil's entrance moves the cards by transform, which fires neither
    // scroll nor resize. An intersection observer on the cards does fire, and
    // the animation/transition ends catch the settled position.
    const intersections = typeof IntersectionObserver === 'undefined'
      ? null
      : new IntersectionObserver(measure, { root: column, threshold: HAND_MORE_INTERSECTION_STEPS });
    for (const card of handCardElements(rowRef.current)) intersections?.observe(card);
    window.addEventListener('animationend', measure, true);
    window.addEventListener('transitionend', measure, true);
    measure();
    return () => {
      column.removeEventListener('scroll', measure);
      window.removeEventListener('animationend', measure, true);
      window.removeEventListener('transitionend', measure, true);
      observer?.disconnect();
      intersections?.disconnect();
    };
  }, [shellRef, rowRef, barRef, cardCount]);

  const reveal = useCallback(() => {
    const column = findScrollParent(shellRef.current);
    const bar = barRef.current;
    const last = handCardElements(rowRef.current).at(-1);
    if (!column || !bar || !last) return;
    const delta = last.getBoundingClientRect().bottom - bar.getBoundingClientRect().top + HAND_MORE_SCROLL_MARGIN_PX;
    if (delta > 0) column.scrollBy({ top: delta, behavior: reducedMotion ? 'auto' : 'smooth' });
  }, [shellRef, rowRef, barRef, reducedMotion]);

  return { below, reveal };
}

export interface NudgePhaseShellProps {
  phase: EncounterStageNudgePhaseModel;
  /** Focal agent portrait, when the header resolved one. */
  portraitUrl?: string | null;
  agentName?: string;
  /**
   * Focal agent's node id, for the portrait's resolver lookup and its stable
   * fallback-gradient identity. Absent ⇒ the action id stands in, which still
   * renders but gives the tile a per-encounter colour rather than a per-agent one.
   */
  focalActorId?: string;
  /** Commit the selected hand and let the step resolve. */
  onCommit: (nudgeIds: string[], essenceCost: number) => void;
  /**
   * Open the motive explainer. Unread since THR-1727 retired the motive intro
   * line it was attached to; kept so hosts that pass it still type-check (NFP #6).
   */
  onOpenMotive?: (phase: EncounterStageNudgePhaseModel) => void;
  /**
   * Render the reading — reach, difficulty, forecast, factor lines — inside this
   * shell (THR-1478).
   *
   * Defaults to
   * true so a host that mounts the shell whole (the meeting beats) keeps the
   * panel. `EncounterVeil` passes **false** and draws the marks inside its own
   * context strip above the prose, which is the merge the director asked for.
   */
  renderTestHeader?: boolean;
  /**
   * Externally-owned hand state (THR-1478).
   *
   * The merged header shows the *live* forecast, which moves as cards toggle —
   * so the veil, which renders that header, has to own the selection the cards
   * change. When supplied, this shell drives that hand instead of its own; the
   * single source of truth is what keeps the die above the prose and the cards
   * below it from ever disagreeing.
   */
  hand?: UseNudgeHandResult;
  /**
   * THR-1815 — one line said above commit, before the roll: what a miss can do
   * (the meeting test writes the opposite pole on a miss). Filled only by
   * `FormativeTestBeat`; every other host writes no pole and passes nothing.
   */
  missLine?: string;
  /**
   * THR-2218 — the chapter's step count, so the hand bar can say which step the
   * cards land on ("These cards go to step 1 of 2."). The veil passes its
   * tracker's total; hosts that omit it (one-step meeting beats) show nothing.
   */
  totalSteps?: number;
}

// ── Card ───────────────────────────────────────────────────────────

/** The hand legend's sample wedge: a dial a third full, with a one-step slice on it. */
const LEGEND_WEDGE_BASE = 0.35;
const LEGEND_WEDGE_SLICE = 0.2;

/**
 * One card of the hand.
 *
 * Exported for the Package View (THR-1046), which draws the same row from a
 * statically-built model so a designer reviewing an encounter sees the card the
 * *player* will see rather than a second rendering of the same fields. Pass
 * `card.interactive: false` there — the card is a display of authored content,
 * not a control, and a designer surface must not offer a commit that cannot fire.
 */
export function NudgeCard({
  card,
  designerView,
  onToggle,
  plainFace = false,
  hintOnBar = false,
  oddsBase,
}: {
  card: NudgeHandCard;
  /** The step's chance before any card, as a wedge share: the card's push is drawn on top of it. */
  oddsBase?: number;
  designerView: boolean;
  onToggle: () => void;
  /** The card's picture is one another card in the hand also wears: draw no picture band. */
  plainFace?: boolean;
  /** Every card in the hand carries the same Mandate line, so the bar says it once. */
  hintOnBar?: boolean;
}) {
  const dimmed = card.state === 'dimmed' && !card.selected;
  // THR-777: manifest lookup on the authored tag, sphere as a refinement.
  // THR-832 batch 2 generated the 16 nudge concept generics and gave the kind a
  // category generic, so this now resolves for every card in practice.
  const artPath = nudgeCardArtPath(card);

  // THR-1002: the zone stack moved to `shared/CardFace` so the action card draws
  // the same face. This adapter is all that remains of the nudge card, and its
  // DOM is pinned by `NudgeCard.snapshot.test.tsx`, written before the
  // extraction — if that snapshot moves, the primitive is wrong, not the pin.
  return (
    <CardFace
      designerView={designerView}
      onToggle={onToggle}
      model={{
        id: card.id,
        testIdPrefix: 'nudge-card',
        dataAttributes: {
          'data-nudge-state': card.selected ? 'selected' : card.state,
          'data-nudge-blocked': card.blockedCode ?? '',
          'data-nudge-keyword': card.keyword ?? '',
          'data-nudge-job': card.job ?? '',
          // The Mandate hint is words in the price's hover; this names the cards that carry it.
          'data-nudge-mandate': card.mandateHint && !hintOnBar ? 'counts' : '',
        },
        picture: {
          tier: artPath ? 'art' : 'fallback',
          // `src` present ⇒ art tier. With no text glyph (THR-1907) the fallback
          // tile draws the card type's icon, or the encounter kind's for a one-off.
          ...(artPath ? { src: artPath } : {}),
          glyph: '',
          ...(card.keywordIconName ? { iconName: card.keywordIconName } : {}),
          gradientIndex: gradientIndexForId(card.id),
          alt: card.name,
          kind: 'encounter',
        },
        // THR-1713 D4 — the keyword chip explains itself (Law 12), keyed on the
        // library type; a one-off authored option has no type and no chip.
        // 2026-12-18 — the chip is the card's job mark (`cardJob`): one icon, its word
        // in the hover. A hand holds one card per job, so no two cards wear one mark.
        ...(card.job && card.jobLabel
          ? {
              keyword: {
                label: card.jobLabel,
                iconName: card.jobIconName,
                iconOnly: true,
                tooltipId: `ui.card.job.${card.job}`,
                // The card's own line joins the job's sentence in the hover: the face
                // holds no sentence (2026-12-18).
                ...(cardHoverLine(card) ? { tooltipDesc: cardHoverLine(card) } : {}),
              },
            }
          : {}),
        // THR-1713 D4 — the dilemma's cards were the one surface whose cost,
        // odds and sphere marks never hovered: only the cast model set this.
        markTooltips: true,
        ...(card.sphere ? { sphere: card.sphere } : {}),
        // THR-1586: sphere tint when the nudge draws essence from a named sphere.
        ...(card.sphere && card.essenceCost > 0 ? { sphereTint: card.sphere } : {}),
        cost: card.essenceCost,
        // THR-1706 — name the pool that pays, in words, on the cost row.
        ...(card.payingSphere ? { costSphere: card.payingSphere } : {}),
        costEmphasised: dimmed && card.blockedCode === 'essence_unavailable',
        // THR-2206 — the price hover says where the price is drawn from.
        // The picture card draws no Mandate mark: its sentence joins the price hover.
        ...(card.costNote || (card.mandateHint && !hintOnBar)
          ? { costNote: [card.costNote, hintOnBar ? undefined : card.mandateHint].filter(Boolean).join(' ') }
          : {}),
        // THR-2208 — the spend counts toward the Mandate (only when it will).
        ...(card.mandateHint && !hintOnBar ? { costHint: card.mandateHint } : {}),
        ...(plainFace ? { hidePicture: true } : {}),
        pictureCard: { width: SCENE_CARD_WIDTH_PX },
        oddsAtFoot: true,
        ...(card.costChannels ? { costChannels: card.costChannels } : {}),
        ...(card.provenance ? { provenance: card.provenance } : {}),
        name: card.name,
        effectLine: card.effectLine,
        ...(card.leanLabel ? { leanLabel: card.leanLabel } : {}),
        ...(card.stakeTag ? { stakeTag: card.stakeTag } : {}),
        // The stake's own hover says what the price is and when it bites (round 18: a
        // player read "Notice 0 → 25" as a meter shown nowhere and played through it).
        ...(card.stakeTag && card.job && CARD_JOB_DISPLAY[card.job as keyof typeof CARD_JOB_DISPLAY]
          ? { stakeHover: { id: `ui.card.job.${card.job}`, desc: CARD_JOB_DISPLAY[card.job as keyof typeof CARD_JOB_DISPLAY].desc } }
          : {}),
        // A nudge *moves* the odds, so it reads them as pips (Law 10). THR-2147 —
        // one that does not says what it does instead, in the same slot.
        ...(card.resultLine
          ? { odds: null, resultLine: card.resultLine }
          : { odds: { kind: 'delta' as const, value: card.forecastDelta, ...(oddsBase !== undefined ? { base: oddsBase } : {}) } }),
        ...(card.blockedReason ? { blockedReason: card.blockedReason } : {}),
        selected: card.selected,
        dimmed,
        disabled: !card.interactive,
        designerLine: (
          <>
            Δ{card.forecastDelta.toFixed(3)}
            {card.discounted ? ' · discounted' : ''}
            {card.riderLabel ? ` · ${card.riderLabel}` : ''}
          </>
        ),
      }}
    />
  );
}

/**
 * THR-1858 — hovering or focusing a live nudge card lights the essence row it
 * would draw from, the same Law 47 preview the action card gives (THR-1607). A
 * card paid from an elder pool opens the Elder powers fold while it is hovered,
 * so its price lands on a bar the player can see. `display: contents` keeps the
 * card a direct flex child of the hand row, and keeps the card's own DOM (pinned
 * by its snapshot) untouched.
 */
function NudgeCardEssencePreview({ sphere, children }: { sphere: SphereName | null; children: ReactNode }) {
  const start = useCallback(() => {
    if (sphere) setEssencePreviewSphere(sphere);
  }, [sphere]);
  const end = useCallback(() => {
    if (sphere && getEssencePreviewSphere() === sphere) setEssencePreviewSphere(null);
  }, [sphere]);
  // A card that unmounts mid-hover (the hand committed) must not leave its row lit.
  useEffect(() => end, [end]);
  return (
    <div
      style={{ display: 'contents' }}
      data-testid="nudge-card-essence-preview"
      data-preview-sphere={sphere ?? undefined}
      onMouseEnter={start}
      onMouseLeave={end}
      onFocus={start}
      onBlur={end}
    >
      {children}
    </div>
  );
}

// ── Shell ──────────────────────────────────────────────────────────

export function NudgePhaseShell({
  phase,
  portraitUrl,
  agentName,
  focalActorId,
  onCommit,
  renderTestHeader = true,
  hand: externalHand,
  missLine,
  totalSteps,
}: NudgePhaseShellProps) {
  // THR-2218 — said only when a hand is dealt: an empty hand plays no cards.
  const stepLine = totalSteps !== undefined ? nudgeHandStepLine(phase.stepIndex + 1, totalSteps) : null;
  const designerView = useSyncExternalStore(
    subscribeNudgeDesignerView,
    isNudgeDesignerViewEnabled,
    // Server snapshot — the stage never renders server-side, but the third
    // argument keeps `useSyncExternalStore` from warning under test renderers.
    isNudgeDesignerViewEnabled,
  );

  // Hooks cannot be called conditionally, but their *arguments* can: passing
  // `undefined` when a host owns the hand takes the documented fail-soft path
  // (an inert hand) rather than standing up a second selection state that would
  // silently diverge from the one the header is reading.
  const ownHand = useNudgeHand(externalHand ? undefined : phase);
  const hand = externalHand ?? ownHand;
  const barOddsLineRaw = hand.forecastMoved
                    ? (liftedToCeiling(hand.baseForecast.probability, hand.forecast.probability)
                        ? NUDGE_BAR_ODDS_LIFTED_TO_CEILING
                        : forecastMoveLine(forecastMoveDetail(hand.baseForecast, hand.forecast)))
                    : chanceAtCeiling(hand.forecast.probability)
                      ? (hand.cards.some((c) => hand.selectedIds.includes(c.id) && (c.otherWork || c.leanLabel)) ? NUDGE_BAR_ODDS_AT_CEILING_OTHER_WORK : NUDGE_BAR_ODDS_AT_CEILING)
                      : NUDGE_BAR_ODDS_UNMOVED;
  const barOddsLine = barOddsLineRaw.replace('{ceiling}', String(Math.round(PROBABILITY_CEILING * 100)));
  const glyphLegend = nudgeGlyphLegendForHand(hand.cards.map((c) => c.forecastDelta));
  const { testPanel } = phase;
  const shellRef = useRef<HTMLDivElement>(null);
  const handOverflow = useColumnOverflow(shellRef);
  const rowRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const cardsBelow = useCardsBelowBar(shellRef, rowRef, barRef, hand.cards.length);
  // The line never shows while the hand fits (THR-1942).
  const cardsBelowBar = handOverflow ? cardsBelow.below : 0;
  // 2026-12-06 (Christian: "make the different data easier to read in order to
  // be able to make choices"). A picture five cards share tells the cards apart
  // by nothing and pushes what does differ off the screen; a line every card
  // repeats is said once, on the bar.
  const sharedMandateHint = sharedHandHint(hand.cards);
  // Cards wait under the bar and none is staged: the bar's lit button leads to them.
  const handUnseen = cardsBelowBar > 0 && hand.selectedIds.length === 0;
  // 2026-12-26 — once "See your cards" has led the bar in this step, its slot stays. The
  // button used to vanish as the hand came into view and the silent commit slid under the
  // pointer, so a second click on the same spot let fate answer with no card played
  // (agent players, round 9: "a step lost on pressing the button to look at my hand").
  const [handLead, setHandLead] = useState<{ step: number; label: string } | null>(null);
  const handLeadLabel = handUnseen ? nudgeHandMoreLine(cardsBelowBar, hand.cards.length) : null;
  useEffect(() => {
    if (handLeadLabel) setHandLead(prev => (prev?.step === phase.stepIndex && prev.label === handLeadLabel ? prev : { step: phase.stepIndex, label: handLeadLabel }));
  }, [handLeadLabel, phase.stepIndex]);
  const handLeadSlot = !handUnseen && handLead?.step === phase.stepIndex ? handLead.label : null;

  return (
    <div ref={shellRef} data-testid="nudge-phase-shell" style={{ marginTop: 24 }}>
      {/* ── Motive ──────────────────────────────────────────────
          THR-1727 retired the motive intro line (THR-972) everywhere. Why the
          mortal is here is now the lead clause of the encounter's stakes line,
          which the veil renders in its subtitle slot (`EncounterStakesLine`). */}

      {/* ── The reading (THR-1478) ──────────────────────────────
          One block, and on the veil's path it is not this one. `EncounterVeil`
          passes `renderTestHeader={false}` and draws the same two components
          inside its context strip above the prose — the merge the director
          asked for, which also retires the second portrait and the second reach
          icon that used to sit down here.

          What remains is the standalone placement: the meeting beats mount this
          shell with no context strip above them, so the panel is where their
          reading lives. Portrait, then marks, then the balance beneath. */}
      {renderTestHeader && (
        <div
          data-testid="nudge-test-panel"
          style={{
            display: 'flex',
            gap: 18,
            padding: '14px 16px',
            borderRadius: 10,
            border: '1px solid rgb(var(--veil-gold-rgb) / 0.15)',
            // THR-2093 — this panel only renders standalone, over a meeting
            // beat's scene art; the shared backing keeps every line readable.
            ...READING_BACKING,
          }}
        >
          {/* THR-972 directive 1, option (a): the slot is the *agent's*
              portrait, not an encounter-image placeholder, so it resolves like
              one — inheriting the shared knowledge gate and the same bespoke →
              archetype source chain the veil header uses. Gradient identity keys
              on the agent rather than the action, so the same mortal keeps their
              fallback colour across encounters. */}
          <EntityVisual
            size="portrait"
            entity={{
              id: focalActorId ?? phase.actionId,
              kind: 'agent',
              name: agentName ?? 'The mortal',
              knownSrc: portraitUrl,
            }}
            data-testid="nudge-actor-portrait"
            aria-label={agentName ?? 'The mortal'}
            style={{ width: 64, flexShrink: 0 }}
          />

          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <NudgeReadingMarks
                testPanel={testPanel}
                forecast={hand.forecast}
                baseForecast={hand.baseForecast}
                forecastMoved={hand.forecastMoved}
                floorStaged={hand.floorStaged}
                designerView={designerView}
              />
            </div>
            <NudgeBalance testPanel={testPanel} />
          </div>
        </div>
      )}

      {/* ── The hand ───────────────────────────────────────────── */}
      <div style={{ marginTop: 22 }}>
        {/* THR-1724 — the "What you can do" heading is gone (Christian,
            2026-10-04): playable cards light up on hover instead, which says
            the same thing where the player's hand already is. */}
        {/* THR-1732 — the essence-left counter and the glyph legend that sat
            in a row here moved into the hand bar below, beside the commit
            where the price is paid; the row's height went to the hand. */}

        {/* THR-2227 — the Apotheosis's line above its hand: why the hand is the
            run's largest (earned cards), or that the purse cannot pay for any of it. */}
        {phase.climaxLine && (
          <p
            data-testid={`nudge-climax-line-${phase.climaxLine.kind}`}
            style={{ fontFamily: FONT_PROSE, fontStyle: 'italic', color: TEXT_WHISPER, margin: '0 0 10px' }}
          >
            {phase.climaxLine.text}
          </p>
        )}
        {hand.cards.length === 0 ? (
          phase.climaxLine?.kind === 'empty_purse' ? null : (
            <p style={{ fontFamily: FONT_PROSE, fontStyle: 'italic', color: TEXT_WHISPER, margin: 0 }}>
              {NUDGE_EMPTY_HAND_LINE}
            </p>
          )
        ) : (
          <div
            ref={rowRef}
            data-testid="nudge-card-row"
            style={{
              // THR-1724 — rows of at most CARDS_PER_ROW that wrap, replacing the
              // one sideways-scrolling row (Law 33, amended 2026-10-04). The cap
              // is a max-width, so a narrower column simply wraps sooner; the
              // veil's content column, not this row, owns any overflow.
              display: 'flex',
              flexWrap: 'wrap',
              // Cards in a row match the tallest, so quotes line up across it.
              alignItems: 'stretch',
              gap: CARD_GAP_PX,
              maxWidth: CARDS_PER_ROW * SCENE_CARD_WIDTH_PX + (CARDS_PER_ROW - 1) * CARD_GAP_PX,
            }}
          >
            {hand.cards.map((card) => (
              <NudgeCardEssencePreview
                key={card.id}
                sphere={card.interactive && card.payingSphere && card.essenceCost > 0 ? card.payingSphere : null}
              >
                {/* 2026-12-26 — the whole card answers a hover with what it does. The face holds
                    no sentence (2026-12-18), and the sentence sat behind the small job mark
                    alone: three agent players in a row could not tell what most cards do
                    ("I hovered over one card and got only a highlight"). The marks keep
                    their own hovers: the innermost trigger wins. */}
                <Tooltip label={card.name} desc={cardWholeHoverLine(card)} fit focusable={false} preferBelow>
                  <NudgeCard
                    card={card}
                    designerView={designerView}
                    onToggle={() => hand.toggle(card.id)}
                    plainFace={false}
                    hintOnBar={sharedMandateHint !== null}
                    oddsBase={FORECAST_TIER_WEDGE_SHARE[hand.baseForecast.tier as ForecastTier]}
                  />
                </Tooltip>
              </NudgeCardEssencePreview>
            ))}
          </div>
        )}
      </div>

      {/* ── Designer view: the cards the player never sees ─────── */}
      {designerView && phase.withheld.length > 0 && (
        <div
          data-testid="nudge-designer-withheld"
          style={{
            marginTop: 18,
            padding: '10px 12px',
            border: '1px dashed rgb(var(--veil-gold-rgb) / 0.25)',
            borderRadius: 8,
          }}
        >
          <div style={{ fontSize: 'var(--text-xs)', color: TEXT_WHISPER, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 6 }}>
            Withheld from the player stage
          </div>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, fontVariantNumeric: 'var(--figures-tabular)', fontSize: 'var(--text-xs)', color: TEXT_WARM }}>
            {phase.withheld.map((entry) => (
              <li key={entry.id} data-testid={`nudge-withheld-${entry.id}`}>
                {entry.name} — {NUDGE_BLOCKED_REASONS[entry.blockedCode]} ({entry.blockedCode})
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* ── The hand bar (THR-1732) ─────────────────────────────
          Essence left · commit · glyph legend, pinned to the bottom of the
          column that scrolls the shell (`position: sticky`). Hands deal 4–8
          cards and wrap at CARDS_PER_ROW, so a second row is ordinary; when it
          overflows the column, the cards scroll under this bar and the commit
          — Law 48's fire beat — stays on screen. When the hand fits, the bar
          simply sits in flow under the cards.

          Sticky needs no `overflow` declaration between this shell and the
          scrolling column (EncounterVeil's `veil-content-column`, the meeting
          beats' `overflow-y-auto` column). Keep it that way; if one appears,
          the bar degrades to today's in-flow commit row, never worse. */}
      <div
        ref={barRef}
        data-testid="nudge-hand-bar"
        data-hand-overflow={handOverflow ? 'true' : 'false'}
        data-cards-below={cardsBelowBar}
        style={{
          position: 'sticky',
          bottom: 0,
          // Above the cards (their hover lift), inside the veil's content zone (Law 35).
          zIndex: 2,
          paddingTop: HAND_BAR_FADE_PX,
          paddingBottom: HAND_BAR_PAD_Y_PX,
          background: `linear-gradient(to bottom, transparent 0px, ${VOID} ${HAND_BAR_FADE_PX}px)`,
          boxShadow: `0 ${HAND_BAR_SKIRT_PX}px 0 0 ${VOID}`,
        }}
      >
        {missLine && (
          <p
            data-testid="nudge-miss-line"
            style={{ fontSize: 'var(--text-xs)', color: TEXT_WHISPER, fontStyle: 'italic', margin: '0 0 8px' }}
          >
            {missLine}
          </p>
        )}
        {/* THR-1942 — a two-row hand scrolls under this bar; the bar says how
            many cards are hidden, and one click scrolls them into view. Quiet,
            where the miss line sits, after it when both show. While nothing is
            staged the same line is the bar's first button instead (below). */}
        {cardsBelowBar > 0 && !handUnseen && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="focus-ring"
            data-testid="nudge-hand-more"
            onClick={cardsBelow.reveal}
            // Ghost's leave handler restores its own muted text; this line rests in the veil's whisper.
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'transparent';
              e.currentTarget.style.color = TEXT_WHISPER;
            }}
            style={{
              height: 'auto',
              margin: '0 0 8px',
              padding: '2px 4px',
              color: TEXT_WHISPER,
              fontFamily: FONT_PROSE,
              fontStyle: 'italic',
            }}
          >
            {nudgeHandMoreLine(cardsBelowBar, hand.cards.length)}
          </Button>
        )}
        {sharedMandateHint && hand.cards.length > 0 && (
          <p
            data-testid="nudge-hand-mandate-hint"
            style={{ fontSize: 'var(--text-xs)', color: TEXT_WHISPER, fontStyle: 'italic', margin: '0 0 8px' }}
          >
            {nudgeHandSharedHintLine(sharedMandateHint)}
          </p>
        )}
        {/* THR-2057 — in a narrow column the row wraps (the legend drops to its own
            line) instead of crushing the count and the button to a word per line. */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', rowGap: 8 }}>
          {/* 2026-12-26 — the button leads the row, so nothing to its left can move it:
              it slid sideways under the pointer as the odds line and the price appeared
              (agent players, rounds 4 and 7: "the Play button moves after cards are picked"). */}
          {/* 2026-12-06 — played from the front door, the story filled the screen,
              the cards sat under this bar, and the one lit button was silence. While
              cards are hidden and none is staged, the lit button leads to the hand
              and silence steps back to a quiet one beside it. */}
          {handUnseen && (
            <button
              type="button"
              className="focus-ring"
              data-testid="nudge-hand-more"
              data-hand-more-primary="true"
              onClick={cardsBelow.reveal}
              style={PRIMARY_BAR_BUTTON_STYLE}
            >
              {nudgeHandMoreLine(cardsBelowBar, hand.cards.length)}
            </button>
          )}
          {handLeadSlot && (
            <span data-testid="nudge-hand-lead-slot" aria-hidden="true" style={{ ...PRIMARY_BAR_BUTTON_STYLE, visibility: 'hidden' }}>
              {handLeadSlot}
            </span>
          )}
          <button
            type="button"
            className="focus-ring"
            data-testid="nudge-commit"
            data-commit-quiet={handUnseen ? 'true' : 'false'}
            onClick={() => {
              retireReadingLegend();
              onCommit(hand.selectedIds, hand.selectedCost);
            }}
            style={handUnseen ? QUIET_BAR_BUTTON_STYLE : COMMIT_BUTTON_STYLE}
          >
            {/* THR-1714 — the button names the act. With a hand staged it is
                playing that hand; with none it is silence, which is a choice with
                odds of its own, not a skip. Changes the instant a card stages (Law 47). */}
            {hand.selectedIds.length > 0 ? NUDGE_COMMIT_LABEL : NUDGE_COMMIT_LABEL_SILENT}
          </button>
          {/* The running price of the selection, in the same pips the cards quote —
              the player should never have to convert between two cost notations to
              check what they are about to spend. The remaining-essence counter beside it
              stays a numeral: it is a pool balance, not a card face, and a
              forty-glyph row would be unreadable. */}
          {hand.selectedCost > 0 && (
            <span
              data-testid="nudge-selected-cost"
              style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 'var(--text-xs)', color: TEXT_WARM }}
            >
              <CostPips cost={hand.selectedCost} size={13} />
            </span>
          )}

          {/* 2026-12-17 — the wedge leads the commit row: alone on a line of its own it said nothing. */}
            {/* The odds, where the choice is made: the chance wedge, its word and
                chance in the hover. The header's wedge scrolls away with the story once
                the god goes down to the hand, and the hand is what moves it. */}
            <div
              data-testid="nudge-bar-odds"
              data-forecast-tier={hand.forecast.tier}
              // One line that shrinks, never a second row: a wrapped line grew the bar over the
              // cards' numbers and moved the button under the click (agent round 15, all three).
              style={{ display: 'flex', alignItems: 'center', gap: 8, flex: '1 1 0', minWidth: 0 }}
            >
              {/* THR-2218 — which step the hand lands on. 2026-12-17 (Christian: explanations
                  go in hovers) — said in the wedge's hover, after the odds word. */}
              <Tooltip
                id={`ui.forecast.${hand.forecast.tier}`}
                {...(stepLine && hand.cards.length > 0
                  ? { desc: `${forecastExactLine(hand.forecast.probability, hand.baseForecast.probability)} ${forecastShortfallLine(hand.baseForecast.probability, phase.baseShortfall)} ${stepLine} ${phase.baseSumLine ?? getUITooltip(`ui.forecast.${hand.forecast.tier}`)?.desc ?? ''}`.trim() }
                  : { desc: `${forecastExactLine(hand.forecast.probability, hand.baseForecast.probability)} ${forecastShortfallLine(hand.baseForecast.probability, phase.baseShortfall)} ${phase.baseSumLine ?? getUITooltip(`ui.forecast.${hand.forecast.tier}`)?.desc ?? ''}`.trim() })}
              >
                <span
                  {...(stepLine && hand.cards.length > 0 ? { 'data-testid': 'nudge-hand-step', 'data-step-line': stepLine } : {})}
                  style={{ display: 'inline-flex' }}
                >
                  <ForecastWedge tier={hand.forecast.tier} word={hand.forecast.word} compact />
                </span>
              </Tooltip>
              {/* The chance as a number, before and after the hand: the mark's own count, on screen. */}
              {forecastExactMark(hand.forecast.probability, hand.baseForecast.probability, phase.baseShortfall) && (
                <span
                  data-testid="nudge-bar-exact-chance"
                  aria-label={forecastExactLine(hand.forecast.probability, hand.baseForecast.probability)}
                  // Never shrinks: squeezed, "20 → 84" lost its second number under the slot marks (round 18).
                  style={{ fontSize: 'var(--text-sm)', fontWeight: 600, color: TEXT_WARM, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', flexShrink: 0 }}
                >
                  {forecastExactMark(hand.forecast.probability, hand.baseForecast.probability, phase.baseShortfall)}
                </span>
              )}
              {/* The god's circle of influence: a ringed dot beside the odds it moves, lit when this
                  mortal stands inside it. The word and what it does are in the hover (symbols over words). */}
              {phase.godsCircle && (
                <Tooltip label={GODS_CIRCLE_NAME} desc={phase.godsCircle.tooltip}>
                  <span
                    data-testid={`nudge-gods-circle-${phase.godsCircle.inside ? 'inside' : 'outside'}`}
                    aria-label={`${GODS_CIRCLE_NAME}. ${phase.godsCircle.tooltip}`}
                    style={{
                      display: 'inline-flex',
                      fontSize: 'var(--text-md)',
                      lineHeight: 1,
                      color: phase.godsCircle.inside ? GOLD : TEXT_WHISPER,
                      opacity: phase.godsCircle.inside ? 1 : 0.7,
                      cursor: 'help',
                    }}
                  >
                    {GODS_CIRCLE_MARK}
                    {phase.godsCircle.missedPoints ? (
                      <span data-testid="nudge-gods-circle-missed" style={{ marginLeft: 3, fontSize: 'var(--text-xs)', alignSelf: 'center' }}>+{phase.godsCircle.missedPoints}</span>
                    ) : null}
                  </span>
                </Tooltip>
              )}
              {/* Held ground: a small keep, lit when this mortal is at a place held for the god. */}
              {phase.heldGround && (
                <Tooltip label={HELD_GROUND_NAME} desc={phase.heldGround.tooltip}>
                  <span
                    data-testid={`nudge-held-ground-${phase.heldGround.on ? 'on' : 'off'}`}
                    aria-label={`${HELD_GROUND_NAME}. ${phase.heldGround.tooltip}`}
                    style={{
                      display: 'inline-flex',
                      fontSize: 'var(--text-md)',
                      lineHeight: 1,
                      color: phase.heldGround.on ? GOLD : TEXT_WHISPER,
                      opacity: phase.heldGround.on ? 1 : 0.7,
                      cursor: 'help',
                    }}
                  >
                    {HELD_GROUND_MARK}
                  </span>
                </Tooltip>
              )}
              {/* 2026-12-26 — "does not move the odds" is said only of a card that set out to
                  move them. A card with another job (Soft Landing: the step cannot end worse
                  than a win at a price) did its job, and the line told the player it had not. */}
              {(hand.forecastMoved || stagedOddsCardsUnmoved(hand)) && (
                <span
                  data-testid="nudge-bar-odds-line"
                  title={barOddsLine}
                  style={{ fontFamily: FONT_PROSE, fontSize: 'var(--text-xs)', color: TEXT_WHISPER, fontStyle: 'italic', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                >
                  {barOddsLine}
                </span>
              )}
            </div>
          {hand.slots && (
            <Tooltip id="ui.card.slots">
              <span
                data-testid="nudge-step-slots"
                aria-label={`${hand.slots.used} of ${hand.slots.limit} cards played`}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0 }}
              >
                {Array.from({ length: hand.slots.limit }, (_, i) => (
                  <span
                    key={i}
                    aria-hidden="true"
                    style={{
                      width: 9,
                      height: 12,
                      borderRadius: 2,
                      border: '1px solid rgb(var(--veil-gold-rgb) / 0.7)',
                      background: i < (hand.slots?.used ?? 0) ? 'rgb(var(--veil-gold-rgb) / 0.85)' : 'transparent',
                    }}
                  />
                ))}
              </span>
            </Tooltip>
          )}
          {phase.deck && (
            <Tooltip id="ui.card.deck" desc={`${DECK_COUNT_TOOLTIP.desc} Now: ${phase.deck.names.join(', ')}.`}>
              <span
                data-testid="nudge-deck-count"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 'var(--text-xs)', color: TEXT_WHISPER, whiteSpace: 'nowrap', flexShrink: 0 }}
              >
                <Icon name="cards" size="floor" label={DECK_COUNT_TOOLTIP.label} />
                {phase.deck.count}
              </span>
            </Tooltip>
          )}
          {/* Rounded down: promising essence the player cannot actually spend
              is worse than under-reporting a fraction of it. */}
          <Tooltip id="ui.nudge_essence">
            {/* THR-1706 — the paying sphere's own pool, named, not all twelve
                pools summed: the summed "600" matched no bar the player could
                see. Falls back to the pooled total when no sphere pays. */}
            <span
              data-testid="nudge-remaining-essence"
              {...(hand.budget ? { 'data-budget-sphere': hand.budget.sphere } : {})}
              data-paying-spheres={hand.payers.map((p) => p.sphere).join(',') || undefined}
              style={{ fontSize: 'var(--text-xs)', color: TEXT_WHISPER, whiteSpace: 'nowrap', flexShrink: 0 }}
            >
              {/* THR-1858 — every sphere the hand pays from, not the budget
                  sphere alone: a Chaos card's price must land on a number the
                  player can see. One payer reads exactly as before, and with no
                  budget sphere (no identity) the pooled total stays, since the
                  sphere-less cards are priced against it. */}
              {hand.budget && hand.payers.length > 1
                // Two pools: the numbers and their spheres only, so the odds keep their room.
                ? hand.payers.map((p) => `${formatEssencePool(p.remaining)} ${sphereWord(p.sphere)}`).join(' · ')
                : hand.budget
                  ? `${formatEssencePool(hand.budget.remaining)} ${sphereWord(hand.budget.sphere)} essence left`
                  : `${formatEssencePool(hand.remainingEssence)} essence left`}
            </span>
          </Tooltip>

          {/* No cards, no glyphs on screen to explain — the empty hand keeps
              its commit (let fate decide) and drops the key. */}
          {SCENE_KEYS_ON_SCREEN && hand.cards.length > 0 && glyphLegend.length > 0 && (
            <>
              {/* ── Glyph legend (THR-972 directive 5) ────────────────
                  *"help me understand which is which."* Naming the three vocabularies
                  once, on the bar the hand is played from, costs one line and removes the guess.
                  Each entry pairs the glyph with the noun it means, so this is a key
                  *to a symbol set* rather than a `label: value` readout — the pattern
                  the project treats as unfinished UX. Sits at the right of the
                  hand bar so it reads as chrome on the hand, not as a card. */}
              <Tooltip id="ui.nudge_glyphs">
                <span
                  data-testid="nudge-glyph-legend"
                  style={{ display: 'flex', alignItems: 'center', gap: 10, marginLeft: 'auto', flexWrap: 'wrap' }}
                >
                  {/* THR-2061 (U6) — only the pip shapes this hand carries, and ○ named. */}
                  {glyphLegend.map((entry) => (
                    <span
                      key={entry.id}
                      data-testid={`nudge-legend-${entry.id}`}
                      style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 'var(--text-xs)', color: TEXT_WHISPER, whiteSpace: 'nowrap' }}
                    >
                      {/* The odds entry stays on one line. */}
                      <span aria-hidden="true" style={{ fontSize: 'var(--text-xs)', lineHeight: 1, whiteSpace: 'nowrap', ...(entry.color ? { color: entry.color } : {}) }}>
                        {entry.id === 'price' && entry.glyph}
                      </span>
                      {/* The odds and setback entries draw the wedge itself, not a font glyph. */}
                      {entry.id !== 'price' && (
                        <ChanceWedge
                          share={LEGEND_WEDGE_BASE}
                          slice={entry.id === 'setback'
                            ? { from: LEGEND_WEDGE_BASE - LEGEND_WEDGE_SLICE, to: LEGEND_WEDGE_BASE, color: entry.color ?? 'currentColor' }
                            : { from: LEGEND_WEDGE_BASE, to: LEGEND_WEDGE_BASE + LEGEND_WEDGE_SLICE, color: PIP_ODDS_TIERS[0].color }}
                          color="var(--veil-gold)"
                          baseOpacity={0.3}
                          size={16}
                        />
                      )}
                      {entry.label}
                    </span>
                  ))}
                </span>
              </Tooltip>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
