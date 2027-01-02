import { useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef, useSyncExternalStore, type ReactNode, type WheelEvent } from 'react';
import { EntityVisual } from '../shared/EntityVisual';
import { Icon } from '../shared/Icon';
import { ICON_FOR_CONSEQUENCE } from '../../data/icons/conceptIcons';
import type { IconName } from '../../data/icons/iconRegistry';
import { stageLabelIcon } from '../../data/stage-content';
import type { EntityVisualDescriptor } from '../../engine/views/entityVisualResolver';
import { StageLabelIcon } from './stage/StageLabelIcon';
import { StageSubjectPortrait } from './stage/StageSubjectPortrait';
import { FollowToggle, type FollowDescriptor } from './FollowToggle';
import { StoryMeterMark, storyMeterFilled } from './StoryMeter';
import { Tooltip } from '../shared/Tooltip';
import { useEscapeLayer } from '../shared/useEscapeLayer';
import {
  DeltaCluster,
  DELTA_CLUSTER_MAX,
  DELTA_GAIN_GLYPH,
} from '../shared/DeltaCluster';
import { ReachIcon, REACH_TO_SPHERE } from '../icons';
import {
  CONSEQUENCE_CATEGORY_LABELS,
  CONSEQUENCE_CATEGORY_ORDER,
  CONSEQUENCE_CATEGORY_TOOLTIP_IDS,
  CONSEQUENCE_LEGEND_STORE_KEY,
  deltaClusterLegendWord,
} from './encounter-stage/adapters/buildAftermathConsequences';
import type {
  EncounterStageModel,
  EncounterStageChoiceModel,
  EncounterStageNudgePhaseModel,
  EncounterStageResolutionCheckModel,
  EncounterStageHeaderModel,
  EncounterStageHistoryModel,
  EncounterStageCastModel,
  EncounterStageConsequenceCategory,
  EncounterStageFalloutModel,
} from './encounter-stage/types';
import type { ReachDomain } from '../../types/traits';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { FateNeedle } from '../shared/FateNeedle';
import { NarrativeSegments } from './encounter-stage/NarrativeSegments';
import {
  isNudgeDesignerViewEnabled,
  subscribeNudgeDesignerView,
} from './encounter-stage/designerView';
import { NudgePhaseShell, CARDS_PER_ROW } from './encounter-stage/shells/NudgePhaseShell';
import { EncounterStakesLine } from './encounter-stage/shells/EncounterStakesLine';
import { NudgeBalance, NudgeReadingMarks } from './encounter-stage/shells/NudgeStageHeader';
import { useNudgeHand } from './encounter-stage/useNudgeHand';
import { ProseTtsButton } from './Encounter/ProseTtsButton';
import { OpponentHeader } from './encounter-stage/OpponentHeader';
import { essencePoolLabel, formatEssence, sphereWord } from '../shared/formatEssence';
import { CostPips } from '../shared/OddsPips';
import {
  CHAPTER_ANSWER_BACK_LABEL,
  CHAPTER_ANSWER_RUN_LABEL,
  CHAPTER_ANSWER_WAITS_LINE,
  CHAPTER_ANSWER_LIVE_WAITS_LINE,
  NUDGE_BLOCKED_REASONS,
  NUDGE_COMMIT_LABEL,
  lastStepAnswer,
  finalStepAnswer,
} from '../../data/nudge-stage-content';
import { getDurationWord } from '../../data/domain-words';
import { AftermathCardOffer } from './encounter-stage/shells/CardOfferRow';
import type { CardOffer } from '../../engine/cardDeck';
import { CONSEQUENCE_LEGEND_MEANINGS, CONSEQUENCE_LEGEND_SEPARATOR } from '../../data/aftermath-legend-words';
import { SCENE_KEYS_ON_SCREEN } from '../../data/nudge-stage-content';
import { Z_BAND } from '../shared/zBands';
import { ChapterWaitWordBadge } from './ChapterWaitWord';

// ── Thread tier types ──────────────────────────────────────────────
type ThreadTier = 'strong' | 'light' | 'watched';

// ── Props ──────────────────────────────────────────────────────────
export interface EncounterVeilProps {
  open: boolean;
  model: EncounterStageModel;
  threadTier: ThreadTier;
  /**
   * The pool the footer states. THR-1803: the caller passes the paying
   * sphere's own pool, never the twelve pools summed (THR-1706's rule).
   */
  essence: number;
  /**
   * THR-1803 — the sphere `essence` belongs to, so the footer names it
   * ("◆ 45 Energy essence") the way the hand's budget line and the top bar's
   * per-sphere rows do. Omitted, the footer reads the bare "◆ 45 essence".
   */
  essenceSphere?: string;
  tick: number;
  autoResolveTick: number | null;
  onIntervene: (choiceId: string, essenceCost: number) => void;
  onBoost: (essenceCost: number) => void;
  onPeek: () => void;
  onDisregard: () => void;
  /**
   * THR-1724 — set the encounter down *without* deciding it: the veil closes,
   * the encounter stays pending, its badge stays standing (Law 40), and the
   * badge reopens it. Escape and "Show on map" minimise on the attended veil;
   * the empty-hand commit is the one deliberate way to let it play out unspent.
   * A host that omits it falls back to `onDisregard`, the old behaviour.
   */
  onMinimize?: () => void;
  onAcknowledgeAftermath: () => void;
  onAftermathReaction: (reactionId: string) => void;
  /**
   * THR-1477 — the id of the aftermath reaction the player has already taken on
   * this encounter, if any. The pick no longer closes the veil (so the sheet
   * opened from the aftermath can show what the ending wrote), which means the
   * reactions have to stop looking pickable once the choice is spent: the taken
   * one stays legible and the rest go quiet. A host that omits this gets the
   * previous always-live rendering, which is correct for a host that still
   * closes on the pick.
   */
  aftermathReactionTakenId?: string | null;
  /**
   * THR-1777 — why the last aftermath pick did not land, in player words. The
   * host used to drop a failed pick silently, so a click did nothing and said
   * nothing (Law 21). Rendered under the reactions while set.
   */
  aftermathReactionError?: string | null;
  /**
   * THR-636 — clicking the character chip opens the agent's detail surface.
   * THR-1477 — that surface is the *character sheet*, opened above this veil,
   * not the action drawer (which renders below it and so read as a dead click).
   * The veil stays mounted underneath: closing the sheet returns to the
   * encounter exactly where it was.
   */
  onSelectAgent?: (agentId: string) => void;
  /**
   * THR-1004 — open a non-person entity's sheet (a faction, an artifact). The
   * UI Law's link half: an aftermath chip that names a faction or a reward is
   * only fully present when the player can go look at it. Kept separate from
   * `onSelectAgent` because that handler opens a *person's* sheet — routing an
   * artifact through it would be a dead link wearing a
   * live one's clothes. A host that omits this leaves those names emphasised
   * and unclickable, which is the fail-open behaviour.
   */
  onSelectEntity?: (entityId: string, kind: 'faction' | 'artifact' | 'attachment' | 'location' | 'area') => void;
  /** THR-636 — "Show on map": close the veil and pan the camera to the encounter hex. */
  onShowOnMap?: (col: number, row: number) => void;
  /**
   * THR-1299 slice 4 — the follow affordance on the encounter's subject (ruling
   * 2.1 + Christian's extension: one state, two surfaces). Absent on a host with
   * no follow state to show; the context strip then renders no toggle.
   */
  followState?: import('./FollowToggle').FollowDescriptor;
  /** Flips follow state for the encounter's focal agent. */
  onToggleFollow?: (agentId: string) => void;
  /**
   * THR-775 — commit the selected nudge hand and let the step resolve. Called
   * only from the nudge stage; the legacy choice path still goes through
   * `onIntervene`. Absent ⇒ the commit button is inert, which is the correct
   * degradation for a host that has not wired the handler yet.
   */
  onCommitNudges?: (nudgeIds: string[], essenceCost: number) => void;
  /** THR-775 — open the motive explainer from the header's motive chip. */
  onOpenMotive?: (phase: EncounterStageNudgePhaseModel) => void;
  /**
   * THR-1812 — the step was committed on a paused clock and waits for world
   * time. The veil keeps its header and replaces the move with the answering
   * card: the choice line, why nothing has answered yet, *Let the world turn*
   * and *Back to the map*. Escape is *Back to the map*; the run button takes
   * focus, so Enter is *Let the world turn*.
   */
  answering?: { choiceLine: string; live?: boolean };
  /** THR-1812 — run the clock until this step answers, then pause again. */
  /** 2026-12-18: the three cards this won story offers, and the pick (engine/cardDeck.ts). */
  cardOffer?: CardOffer | null;
  onTakeCard?: (offerId: string, cardId: string) => void;
  onLetWorldTurn?: () => void;
  /** THR-1812 — close; the clock stays paused and the answer waits. */
  onBackToMap?: () => void;
  /**
   * THR-1895 — the frame the encounter plays in. The veil renders its content into
   * two slots (art, cast and *At stake* on the left; the rest on the right) and
   * hands them here; `StageHost` wraps them in the Stage panel over the dimmed map.
   * Absent (tests, the styleguide), the two columns render in place.
   */
  renderFrame?: (frame: EncounterVeilFrame) => ReactNode;
  /**
   * THR-2100 (S4.1) — the subject mortal's face (`StageVM.subjectVisual`, knowledge-gated).
   * Drawn once, in the left column under the scene picture (else first); the context
   * strip's chip stands down so the panel shows one face. Absent → the chip as before.
   */
  subjectVisual?: EntityVisualDescriptor | null;
}

/** THR-1895 — what the veil hands its frame: one path's two columns. */
export interface EncounterVeilFrame {
  path: 'step' | 'aftermath' | 'watched';
  /** The frame's accessible name (the encounter's title). */
  label: string;
  /** Art, cast and *At stake*; null when the path has none of them. */
  left: ReactNode | null;
  right: ReactNode;
  /**
   * A wheel anywhere in the frame outside the right column scrolls it
   * (`forwardVeilWheel`, THR-1856): the reader never has to find the scroll box first.
   */
  onWheel: (event: WheelEvent<HTMLDivElement>) => void;
}

/**
 * THR-1895 — the frame when no host supplies one: the same two columns, in place.
 * No portal and no full-screen cover; the Stage is the only thing that positions
 * the encounter on screen.
 */
function InPlaceVeilFrame({ label, left, right, onWheel }: EncounterVeilFrame) {
  return (
    <div
      onWheel={onWheel}
      role="dialog"
      aria-modal="true"
      aria-label={label}
      data-testid="encounter-veil-frame"
      style={{ display: 'flex', height: '100%', minHeight: 0, background: 'var(--veil-void)' }}
    >
      {left && (
        <div data-veil-left="" style={{ width: 'var(--stage-left-col-w)', flexShrink: 0, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          {left}
        </div>
      )}
      <div data-veil-right="" style={{ flex: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        {right}
      </div>
    </div>
  );
}

/**
 * THR-1895 — the Stage's left column for an encounter (plan THR-1877 § D4): the scene
 * art as the hero picture (Law 7), its caption, then the cast and *At stake* together,
 * apart from the prose (THR-1724).
 */
function VeilLeftColumn({
  illustration,
  artOpacity,
  artFilter,
  visible,
  reducedMotion,
  cast,
  face,
}: {
  illustration: { src: string; alt?: string; caption?: string } | undefined;
  artOpacity: number;
  artFilter?: string;
  visible: boolean;
  reducedMotion: boolean;
  cast: ReactNode;
  /** THR-2100 — the subject's face, under the scene picture (else first). */
  face?: ReactNode;
}) {
  return (
    <div
      data-testid="veil-left-column"
      // THR-2124 — paints no surface: its host (the Stage panel, or the in-place frame) does.
      style={{ display: 'flex', flexDirection: 'column', gap: 16, minHeight: 0, flex: 1, overflowY: 'auto' }}
    >
      {illustration && (
        <figure style={{ margin: 0, flexShrink: 0, overflow: 'hidden' }}>
          <div
            role="img"
            aria-label={illustration.alt ?? ''}
            data-testid="veil-scene-art"
            style={{
              aspectRatio: '16 / 9',
              width: '100%',
              backgroundImage: `url(${illustration.src})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              opacity: visible ? artOpacity : 0,
              filter: artFilter,
              // Law 44 (THR-1010): reduced motion drops the 8s slow zoom and fades the
              // art in at --anim-fast. The art still arrives. The figure clips the zoom.
              transform: reducedMotion ? undefined : visible ? 'scale(1)' : 'scale(1.02)',
              transition: reducedMotion
                ? `opacity ${REDUCED_MOTION_FADE_S}s ease`
                : `opacity 1.2s ease ${ENTRANCE_DELAYS.art}s, transform 8s ease-out ${ENTRANCE_DELAYS.art}s`,
            }}
          />
          {illustration.caption && (
            <figcaption
              style={{
                padding: '8px 16px 0',
                fontFamily: FONT_PROSE,
                fontStyle: 'italic',
                fontSize: 'var(--text-xs)',
                color: TEXT_GHOST,
              }}
            >
              {illustration.caption}
            </figcaption>
          )}
        </figure>
      )}
      {face && <div data-testid="veil-subject-face" style={{ padding: illustration ? '0 16px' : '16px 16px 0', display: 'flex' }}>{face}</div>}
      {cast && <div data-testid="veil-scene-side" style={{ padding: '0 16px 16px', minWidth: 0 }}>{cast}</div>}
    </div>
  );
}

// ── Design tokens ──────────────────────────────────────────────────
// Law 30 (THR-1010): the ceremonial palette is a sanctioned *variant set*, so
// it keeps its own names — but the values live in `index.css`, not here. The
// local hex constants these replaced had drifted from the game-wide token
// (`GOLD #d4af37` vs `--accent-gold #d4a040`), which is exactly the two-golds
// drift the law names. `--veil-gold` now resolves to `--accent-gold`.
// ── Consequence chip anatomy (THR-1082) ────────────────────────────

/** Icon-tile edge for a consequence chip — matches `EntityVisual size="chip"`. */
const CONSEQUENCE_TILE_PX = 40;

/**
 * Floor for the `CATEGORY · NOUN` tag column, so a bare `PATH` still holds the
 * same left edge as its neighbours and the chip row reads as one column.
 */
const CONSEQUENCE_TAG_MIN_PX = 74;

/**
 * Ceiling for the same column. THR-1416 — at 190 every long authored tag wrapped
 * to **four** lines, which is the ragged look the ticket was filed for.
 *
 * The value is 210 rather than the 240 the ticket proposed, because the sentence
 * beside the tag is `flex: 1` inside a 540px container: every pixel the tag
 * gains is a pixel the prose loses. Measured over the four Grateful Kin bands
 * and the six widest authored tags in the corpus (the then display face at 16px / 0.16em, the
 * real row geometry):
 *
 * | maxWidth | tag lines | sentence column | row height | tag↔sentence gap |
 * | -- | -- | -- | -- | -- |
 * | 190 (was) | 4 | 270px | 136–163px | 48–75px |
 * | **210** | **3** | 250px | 136–163px (unchanged in 8/10) | 70–97px |
 * | 240 | 2–3 | 220px | 163–190px (**taller in 9/10**) | 119–146px |
 *
 * So 240 buys a shorter tag by making the *row* taller and the two columns less
 * even — the opposite of the ask. 210 drops the four-line wrap in 10/10 cases at
 * almost no cost to the prose. Raising this further trades prose width for tag
 * width; it is one number if that trade is ever wanted.
 */
const CONSEQUENCE_TAG_MAX_PX = 210;

/**
 * Delta-cluster glyph size. Above the Law 11 floor of 14 because the cluster is
 * the *headline* reading of a compact chip — it carries the meaning with no text
 * beside it, which is the case Law 11 says sizes up.
 */
const CONSEQUENCE_DELTA_PX = 15;

/**
 * Law 12 — the first-contact legend for the four categories.
 *
 * Ordered as the story reads them: what it cost, who it changed, what was
 * earned, what it opened. Each entry is a hover into the same tooltip registry
 * the chips themselves use (Law 17), so the legend teaches and the tooltip
 * explains without a second copy of the words.
 */
const CONSEQUENCE_LEGEND_ENTRIES: readonly {
  category: EncounterStageConsequenceCategory;
  /** THR-2100 (S4.3) — the category's carved shape, the same one its chip tile draws. */
  icon: IconName;
  label: string;
  /** THR-2061 (U7) — what the word means, beside it: "Scar · what it cost". */
  meaning: string;
  tooltipId: string;
}[] = CONSEQUENCE_CATEGORY_ORDER.map((category) => ({
  category,
  icon: ICON_FOR_CONSEQUENCE[category],
  label: CONSEQUENCE_CATEGORY_LABELS[category],
  meaning: CONSEQUENCE_LEGEND_MEANINGS[category],
  // THR-1136 — read from the shared map rather than rebuilt here. The chip tag
  // now draws the same tooltip, and an id spelled in two places is an id that
  // drifts in one of them.
  tooltipId: CONSEQUENCE_CATEGORY_TOOLTIP_IDS[category],
}));

/**
 * THR-1789 — the legend also teaches the magnitude cluster. Warm round 1 asked
 * "▲ / ▲▲ / ▲▲▲ … on what scale?", because the size words lived only in the
 * cluster's hover. Each size word comes from `DELTA_CLUSTER_WORDS` (Law 27).
 */
const CONSEQUENCE_LEGEND_DELTA_ENTRIES: readonly { count: number; glyphs: string; word: string }[] =
  Array.from({ length: DELTA_CLUSTER_MAX }, (_, i) => ({
    count: i + 1,
    glyphs: DELTA_GAIN_GLYPH.repeat(i + 1),
    word: deltaClusterLegendWord(i + 1),
  }));

/**
 * A reach state-noun draws the shared reach glyph — but only where one exists.
 *
 * `REACH_TO_SPHERE` and the tooltip registry now both hold the same eight reaches
 * (THR-1368 retired `reach.flesh`, which was the ninth). The guard stays on the icon
 * set rather than on the tooltip id, because `REACH_DISPLAY_NAMES` still carries
 * `time` and `life` — display words with no icon and no world-model node. Guarding
 * here is what keeps those from rendering a glyph with an undefined sphere colour:
 * they fall through to the category tile, a designed fallback, not a broken one (Law 4).
 */
function consequenceReach(domain: string | undefined): ReachDomain | undefined {
  if (!domain) return undefined;
  return domain in REACH_TO_SPHERE ? (domain as ReachDomain) : undefined;
}

const VOID = 'var(--veil-void)';
const FONT_PROSE = 'var(--font-prose)';
const GOLD = 'var(--veil-gold)';
const GOLD_DIM = 'var(--veil-gold-dim)';
// Law 45: these three carry subtitles, prompts and step prose, so all three sit
// at or above WCAG AA 4.5:1 against `--veil-void`. The pre-THR-1010 whisper
// (~2.2:1) and ghost (~1.4:1) tones survive as `--veil-text-atmosphere`, which
// is legal only for decoration duplicated elsewhere.
const TEXT_WARM = 'var(--veil-text-warm)';
const TEXT_WHISPER = 'var(--veil-text-whisper)';
const TEXT_GHOST = 'var(--veil-text-ghost)';
/** THR-2124 — the Stage's primary text (9.5:1): the title and the stakes line. */
const TEXT_BRIGHT = 'var(--veil-text-bright)';

/** Art opacity per thread tier */
const ART_OPACITY: Record<ThreadTier, number> = {
  strong: 0.85,
  light: 0.6,
  watched: 0.35,
};

/** Minimum clickable hit area per step dot — visual dot stays small, padding grows (THR-636). */
const STEP_NAV_MIN_HIT_PX = 24;

/**
 * Law 46 (THR-1010) — the boost pips are the veil's other small target, and
 * they were 12px square while the step navigator beside them already honoured
 * a 24px floor. Same pattern, same floor: the dot keeps its size, the button
 * grows around it.
 */
const BOOST_PIP_MIN_HIT_PX = 24;
const BOOST_PIP_DOT_PX = 12;

/**
 * Height of the veil's footer strip (`◆ N essence · Look away`), which is
 * `position: absolute; bottom: 0` over the content column at `zIndex: 20`.
 *
 * THR-1410 — the footer floats *over* the scroll column rather than sitting in
 * flow beside it, so the column must reserve the strip's height at its bottom
 * or the last interactive element scrolls underneath it and stops taking
 * clicks. The column used to reserve `8vh` (86.4px at the 1920×1080 viewport
 * contract), 8px short of the strip's measured 94px: the nudge shell's commit
 * overlapped the footer by exactly that 8px, and one card taller of content put
 * the authored-choice commit under it entirely — `elementFromPoint` at the
 * button's centre resolved to the footer `div`, so the encounter could not be
 * committed at all.
 *
 * The two numbers are paired deliberately. The strip pins this as a
 * `minHeight` and the column reserves it plus {@link VEIL_FOOTER_CLEARANCE_PX},
 * so the reservation is derived from the strip's own geometry and the pair
 * cannot drift apart the way a hand-tuned `vh` did (NFP #1 — retuning the
 * footer is a number change here, not a hunt through two inline style blocks).
 */
const VEIL_FOOTER_HEIGHT_PX = 94;

/**
 * Breathing room between the last interactive element in the scroll column and
 * the top of the footer strip (THR-1410). Clearing the strip by exactly its own
 * height leaves the commit button flush against it, which reads as an overlap
 * even when the hit target is intact.
 */
const VEIL_FOOTER_CLEARANCE_PX = 24;

/**
 * The pinned hand (2027-01-01): a hand of one row stays whole at the foot of the scene's
 * column. `HAND_PINS_WHOLE = false` restores the hand in the flow with only its commit bar
 * pinned. The skirt hides the column's bottom padding under it; the fade softens the cut
 * where the story scrolls beneath.
 */
export const HAND_PINS_WHOLE: boolean = true;
const HAND_PIN_SKIRT_PX = 32;
const HAND_PIN_FADE_PX = 30;

/**
 * THR-1895 — the right column's padding on the Stage panel: 20 px a side
 * (`--panel-padding`), so a hand of four 210 px cards (876 px) fits the 932 px
 * column at 1920×1080 (plan THR-1877 § D3). Was a `3vh` / `5vw` / `3vw` inset on
 * the full-screen veil.
 */
const VEIL_COLUMN_PADDING = 'var(--stage-gutter) var(--panel-padding, 20px) 0';

/**
 * THR-1856 — the pinned exit block's fade from transparent to the veil void,
 * also its top padding, so prose scrolling under it reads as continuing.
 */
const AFTERMATH_PIN_FADE_PX = 24;

/** THR-1856 — breathing room under the aftermath's exit at the column's edge. */
const AFTERMATH_PIN_PAD_BOTTOM_PX = 24;

/**
 * The exit block stays pinned only while it takes at most this share of the column. Agent
 * players, rounds nine and eleven: with two choices and three reward cards the pinned block
 * was 600 px of a 1000 px column, and the ending's paragraph showed a line and a half behind
 * it ("the payoff I wanted most"). Above the share it sits in flow, and the column scrolls
 * from the story down to the choices (Christian, 2026-12-06: scrolling there is fine).
 */
export const AFTERMATH_PIN_MAX_COLUMN_SHARE = 0.4;

/**
 * When the exit block sits in flow and starts below the fold, a mark pinned at the column's
 * foot says so and scrolls to it. Off restores the bare first screen.
 */
export const AFTERMATH_MARKS_WHAT_IS_BELOW = true;

/** A step after the first opens scrolled to the answer to the step before it. */
export const LATER_STEP_OPENS_AT_ITS_ANSWER: boolean = true;
/** Room left above that answer, in px. */
export const LATER_STEP_TOP_GAP_PX = 14;
/** Where the scene's column scrolls to so the last step's answer sits at its top. Pure. */
export function laterStepScrollTop(scrollTop: number, answerTop: number, columnTop: number): number {
  if (![scrollTop, answerTop, columnTop].every(Number.isFinite)) return scrollTop;
  return Math.max(0, scrollTop + (answerTop - columnTop) - LATER_STEP_TOP_GAP_PX);
}

/**
 * The mark stays while more than this much of the exit block is still under the column's
 * foot. It used to go once the block's top was 120 px in view, so the first won story
 * showed "Take one card", the top strip of three pictures, and neither the mark nor a way
 * on (agent round 23: the would-quit point of two players of three).
 */
export const AFTERMATH_BELOW_MARK_HIDDEN_PX = 48;
/** True while the way on (the exit block's foot) is still under the column's foot. */
export function exitHiddenBelow(exitBottom: number, columnBottom: number): boolean {
  return exitBottom - columnBottom > AFTERMATH_BELOW_MARK_HIDDEN_PX;
}
/**
 * The same mark over a *pinned* exit block, while more than this much of the ending is still
 * under it. Agent round 26: a pinned choice cut the second row of what changed in half, and
 * nothing said that more rows lay behind it (five pictures from one player).
 */
export const AFTERMATH_ROWS_BEHIND_PIN_PX = 20;
/** True while rows of the ending lie behind the pinned exit block. */
export function rowsBehindPin(scrollTop: number, clientHeight: number, scrollHeight: number): boolean {
  return scrollHeight - clientHeight - scrollTop > AFTERMATH_ROWS_BEHIND_PIN_PX;
}
/** How much of the column's height one press on that mark scrolls. */
const AFTERMATH_ROWS_SCROLL_SHARE = 0.4;
/** How often the mark is measured again: pictures and late rows move the block with no scroll. */
const AFTERMATH_BELOW_MARK_POLL_MS = 300;

const BELOW_MARK_STYLE: React.CSSProperties = {
  padding: '4px 18px',
  borderRadius: 999,
  border: `1px solid ${GOLD}`,
  background: VOID,
  color: GOLD,
  fontSize: 'var(--text-sm)',
  lineHeight: 1.2,
  cursor: 'pointer',
  boxShadow: `0 0 18px 10px ${VOID}`,
};

/** The mark's top edge, measured up from the column's foot. */
const AFTERMATH_BELOW_MARK_FROM_FOOT_PX = 40;

/**
 * THR-2140 — breathing room under the choice path's pinned Play. Small, because
 * the column already reserves the footer strip below it.
 */
const STAGE_COMMIT_PIN_PAD_BOTTOM_PX = 8;

/**
 * THR-1856 — a wheel turned anywhere on the veil scrolls its content column.
 * The column is 52–65% of the width; a wheel over the art or the void beside it
 * used to do nothing, so the player could not reach content below the fold
 * without first finding the column. Pure so it can be tested without layout.
 */
export function forwardVeilWheel(
  column: Pick<HTMLElement, 'scrollTop' | 'contains'> | null,
  target: EventTarget | null,
  deltaY: number,
): boolean {
  if (!column || deltaY === 0) return false;
  if (target instanceof Node && column.contains(target)) return false;
  column.scrollTop += deltaY;
  return true;
}

/**
 * THR-1895 — prose caps at the reading measure (`--measure-prose`, THR-1833), and
 * every other block fills its column: the 540 / 500 px caps of the full-screen veil
 * are gone with it (plan THR-1877 § D4).
 */
const PROSE_MEASURE = 'var(--measure-prose)';

/**
 * THR-2124 — the Stage's Now slot: the stakes line (or the subtitle fallback),
 * upright Text in the Stage's primary colour, one between-block gap above the scene.
 */
const STAGE_NOW_STYLE: React.CSSProperties = {
  fontFamily: 'var(--font-body)',
  fontSize: 'var(--text-sm)',
  color: TEXT_BRIGHT,
  marginBottom: 'var(--space-6)',
};

/**
 * THR-1895 — the aftermath's exit. Was "Return to the world"; on the Stage the world
 * never left the screen, so the ending simply continues (plan THR-1877 § D10).
 */
export const AFTERMATH_CONTINUE_LABEL = 'Continue';
/** The verdict headline's ink: a win, a win that cost something, a loss. */
const AFTERMATH_VERDICT_COLORS: Record<'gain' | 'cost' | 'loss', string> = {
  gain: 'rgb(var(--veil-gain-rgb) / 0.9)',
  cost: 'var(--veil-gold-text)',
  loss: 'rgb(var(--veil-loss-rgb) / 1)',
};
/** Space under the verdict headline. */
const AFTERMATH_VERDICT_GAP_PX = 10;
/** Space under the ending's result line, before what changed. */
const AFTERMATH_RESULT_GAP_PX = 18;

/**
 * Law 44 (THR-1010) — the one duration reduced motion collapses everything to,
 * in seconds because the veil's inline transitions are authored in seconds.
 * Mirrors `--anim-fast: 150ms` in `index.css`; kept as a named constant so
 * retuning stays a number change (NFP #1).
 */
const REDUCED_MOTION_FADE_S = 0.15;

/**
 * Resolved-step outcome → step-dot colour. Success/failure at a glance (THR-636).
 *
 * Law 30 (THR-1031): the polarity hues now come from `--veil-gain-rgb` /
 * `--veil-loss-rgb`, so the veil and the nudge shell cannot drift apart again.
 * The alphas are unchanged and still carry the ramp.
 *
 * `critical_failure` is the one value that moved. It was `#b91c1c`, a literal
 * declared here *and* in the shell's forecast map, and it is not decoration:
 * this map also colours the replay header's outcome **word** below, where
 * #b91c1c measured 3.05:1 on `--veil-void` — under Law 45's 4.5:1 floor. Full
 * loss red is 7.14:1 and makes the severity ramp symmetric with the success
 * side (success 0.55 → critical_success 0.9; failure 0.6 → critical_failure 1).
 */
const OUTCOME_DOT_COLOR: Record<string, string> = {
  critical_success: 'rgb(var(--veil-gain-rgb) / 0.9)',
  success:          'rgb(var(--veil-gain-rgb) / 0.55)',
  success_at_cost:  'rgb(var(--veil-gold-rgb) / 0.7)',
  near_miss:        'var(--accent-near-miss)',
  failure:          'rgb(var(--veil-loss-rgb) / var(--veil-loss-text-alpha))',
  critical_failure: 'rgb(var(--veil-loss-rgb) / 1)',
};

/** Fallback step-dot tone for a resolved step whose outcome the map lacks. */
const OUTCOME_DOT_FALLBACK = 'rgb(var(--veil-gain-rgb) / 0.5)';

/** Type glow colors for choice top line */
const TYPE_COLORS: Record<string, string> = {
  supportive: 'rgb(var(--veil-gain-rgb) / 0.3)',
  coercive: 'rgb(var(--veil-coercive-rgb) / 0.3)',
  withdrawn: 'rgb(var(--veil-neutral-rgb) / 0.2)',
};

/**
 * Type label colors — the stance word's ink, so Law 45 binds them as text.
 *
 * THR-1411 — measured on the ground the word actually sits on (`--veil-void`
 * under the card's own `--veil-gold` at 0.03 hovered / 0.06 selected), the
 * shipped alphas gave 6.89:1 supportive, **3.79:1 coercive** and **2.69:1
 * withdrawn** — two below the 4.5:1 floor. They read as passing for a year
 * because the attended veil never rendered the word at all (that is the bug
 * this ticket fixes), so the only surface showing them was the `watched`-tier
 * one nobody measured. Raised to the alphas below; `TYPE_COLORS` above is the
 * decorative glow line, not text, and Law 45 does not bind it.
 *
 * Ratios below are on `--veil-void`, the convention the Law 45 gate in
 * `encounterVeilLaws.test.ts` measures; the card's gold wash costs ~0.2 and
 * every one still clears the floor on that stricter ground (6.89 / 5.06 / 4.98).
 */
const TYPE_LABEL_COLORS: Record<string, string> = {
  supportive: 'rgb(var(--veil-gain-rgb) / 0.7)',      /* 7.12:1 */
  coercive: 'rgb(var(--veil-coercive-rgb) / 0.85)',   /* 5.30:1 */
  withdrawn: 'rgb(var(--veil-neutral-rgb) / 0.8)',    /* 5.19:1 */
};

// THR-1724 — the top-right "Strongly threaded · Paused" whisper and the
// "Moderate threat" line under it are gone (Christian, 2026-10-04). The tier is
// not something the player acts on here, the pause is named by the time control
// (Law 52, amended), and "threat" was a third difficulty vocabulary (Law 13).

/**
 * The veil's stacking band — the Stage band in `zBands.ts` (50), below the modal
 * band (60). Also its escape-layer rank (THR-1816): a modal over the veil takes
 * Escape first. A re-export of `Z_BAND.stage` (THR-1884).
 */
export const ENCOUNTER_VEIL_Z = Z_BAND.stage;


/** Staggered entrance animation delays (seconds) */
/** The fate needle starts this long after the prose begins to fade in, so it is seen. */
const FATE_NEEDLE_AFTER_PROSE_S = 0.3;

const ENTRANCE_DELAYS = {
  art: 0.2,
  tierLabel: 0.6,
  stepDots: 0.8,
  title: 0.9,
  agentLine: 1.0,
  divider: 1.1,
  prose: 1.2,
  choices: 1.5,
  footer: 1.8,
} as const;

// THR-1724 — the attended veil's walk-away label ("Look away") is gone with
// its button: Escape and "Show on map" minimise, and the empty-hand commit is
// the deliberate let-it-play-out. The watched tier keeps its own "Close".

// ── Component ──────────────────────────────────────────────────────
export function EncounterVeil({
  open,
  model,
  threadTier,
  essence,
  essenceSphere,
  tick,
  autoResolveTick,
  onIntervene,
  onBoost,
  onPeek,
  onDisregard,
  onMinimize,
  onAcknowledgeAftermath,
  onAftermathReaction,
  aftermathReactionTakenId,
  aftermathReactionError,
  onSelectAgent,
  onSelectEntity,
  onShowOnMap,
  onCommitNudges,
  onOpenMotive,
  followState,
  onToggleFollow,
  answering,
  cardOffer,
  onTakeCard,
  onLetWorldTurn,
  onBackToMap,
  renderFrame,
  subjectVisual = null,
}: EncounterVeilProps) {
  /**
   * Law 44 (THR-1010). The veil's ceremonial motion is entirely inline, so a
   * CSS `@media (prefers-reduced-motion: reduce)` block cannot reach it —
   * inline styles win. Read the query here and fold it into the style objects.
   *
   * Reduced motion collapses the *stagger and the zoom*, never the state
   * change: every beat still appears (Law 44's second clause — no information
   * carried by motion alone), it simply appears as one `--anim-fast` fade.
   */
  const reducedMotion = usePrefersReducedMotion();

  /**
   * THR-1478 — the nudge hand is owned *here*, not inside `NudgePhaseShell`.
   *
   * The merged header above the prose shows the live forecast, and the cards
   * that move it render below the prose inside the shell; two subtrees reading
   * one selection means one state, and this is the only component that contains
   * both. The hook is fail-soft on `undefined`, so the non-nudge path costs a
   * no-op rather than a branch.
   */
  const nudgeHand = useNudgeHand(model.nudgePhase);

  /** The designer view's numerals ride the same marks the player sees words on. */
  const nudgeDesignerView = useSyncExternalStore(
    subscribeNudgeDesignerView,
    isNudgeDesignerViewEnabled,
    isNudgeDesignerViewEnabled,
  );

  const ceremonialDelay = (delay: number) => (reducedMotion ? 0 : delay);
  const ceremonialDuration = (duration: number) =>
    reducedMotion ? REDUCED_MOTION_FADE_S : duration;

  const [visible, setVisible] = useState(false);
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null);
  // Watched tier state
  const [peeked, setPeeked] = useState(false);
  const [boostAmount, setBoostAmount] = useState(0);
  // THR-636 — index of the resolved step being replayed, or null for "the present".
  const [replayStepIndex, setReplayStepIndex] = useState<number | null>(null);

  /**
   * THR-1082 / Law 51 — the consequence legend is shown until the player says
   * they have it, and that dismissal outlives the session. Read lazily so the
   * storage hit happens once per mount rather than per render.
   *
   * Fail-soft (NFP #4): private browsing throws on `localStorage`, and the
   * designed failure is to *show* the legend rather than hide it — Law 12 says
   * a new vocabulary is introduced at first contact, so noisy beats missing.
   */
  const [legendDismissed, setLegendDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(CONSEQUENCE_LEGEND_STORE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const dismissConsequenceLegend = useCallback(() => {
    setLegendDismissed(true);
    try {
      localStorage.setItem(CONSEQUENCE_LEGEND_STORE_KEY, 'true');
    } catch {
      // Quota or private browsing — the dismissal still holds for this session.
    }
  }, []);

  // THR-1856 — the scrolling content column, so a wheel anywhere on the veil
  // scrolls it (`forwardVeilWheel`). One ref: only one path renders at a time.
  const contentColumnRef = useRef<HTMLDivElement>(null);
  // Agent round 25: on a second step the title, the aim and the risk stood above the answer
  // to the first step, and two lines of the new story showed above the cards. A later step
  // opens scrolled to that answer; the header is one scroll up.
  const currentStepAt = (model.history ?? []).findIndex((h) => h.status === 'current');
  useLayoutEffect(() => {
    if (!LATER_STEP_OPENS_AT_ITS_ANSWER || currentStepAt <= 0) return;
    const column = contentColumnRef.current;
    const answer = column?.querySelector?.('[data-testid="veil-last-step-answer"]');
    if (!column || !answer) return;
    column.scrollTop = laterStepScrollTop(column.scrollTop, answer.getBoundingClientRect().top, column.getBoundingClientRect().top);
  }, [currentStepAt]);
  const pinnedExitRef = useRef<HTMLDivElement>(null);
  const [exitInFlow, setExitInFlow] = useState(false);
  useEffect(() => {
    const column = contentColumnRef.current;
    const exit = pinnedExitRef.current;
    if (!column || !exit) { setExitInFlow(false); return; }
    const measure = () => {
      const columnPx = column.clientHeight;
      setExitInFlow(columnPx > 0 && exit.offsetHeight > columnPx * AFTERMATH_PIN_MAX_COLUMN_SHARE);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(column);
    observer.observe(exit);
    return () => observer.disconnect();
  });
  // Agent round 20: with the exit block in flow, the first screen of a won ending showed
  // no way on and no sign of the card to take. A small mark at the column's foot says
  // there is more and scrolls to it; it goes once any of the block is in view.
  const [exitBelowFold, setExitBelowFold] = useState(false);
  useEffect(() => {
    const column = contentColumnRef.current;
    const exit = pinnedExitRef.current;
    if (!AFTERMATH_MARKS_WHAT_IS_BELOW || !exitInFlow || !column || !exit) { setExitBelowFold(false); return; }
    const measure = () => {
      setExitBelowFold(exitHiddenBelow(exit.getBoundingClientRect().bottom, column.getBoundingClientRect().bottom));
    };
    measure();
    column.addEventListener('scroll', measure, { passive: true });
    const poll = setInterval(measure, AFTERMATH_BELOW_MARK_POLL_MS);
    return () => { column.removeEventListener('scroll', measure); clearInterval(poll); };
  });
  const scrollToExit = useCallback(() => {
    pinnedExitRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' });
  }, []);
  const [rowsHiddenByPin, setRowsHiddenByPin] = useState(false);
  useEffect(() => {
    // Set only on a change: this runs after every render (see NeedsYou.tsx, React error 185).
    const show = (next: boolean) => { if (next !== rowsHiddenByPin) setRowsHiddenByPin(next); };
    const column = contentColumnRef.current;
    if (!AFTERMATH_MARKS_WHAT_IS_BELOW || exitInFlow || !column || !pinnedExitRef.current) { show(false); return; }
    const measure = () => show(rowsBehindPin(column.scrollTop, column.clientHeight, column.scrollHeight));
    measure();
    column.addEventListener('scroll', measure, { passive: true });
    const poll = setInterval(measure, AFTERMATH_BELOW_MARK_POLL_MS);
    return () => { column.removeEventListener('scroll', measure); clearInterval(poll); };
  });
  const scrollRowsOn = useCallback(() => {
    const column = contentColumnRef.current;
    column?.scrollBy?.({ top: column.clientHeight * AFTERMATH_ROWS_SCROLL_SHARE, behavior: 'smooth' });
  }, []);
  const handleVeilWheel = useCallback((event: WheelEvent<HTMLDivElement>) => {
    // THR-1895 — a left column long enough to scroll keeps its own wheel, so the
    // cast list scrolls without dragging the scene along with it.
    if (event.target instanceof Element) {
      const left = event.target.closest('[data-testid="veil-left-column"]');
      if (left && left.scrollHeight > left.clientHeight + 1) return;
    }
    forwardVeilWheel(contentColumnRef.current, event.target, event.deltaY);
  }, []);

  // Trigger entrance animation after mount
  useEffect(() => {
    if (open) {
      // Delay one frame so initial state (opacity 0) is painted first
      const raf = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(raf);
    } else {
      setVisible(false);
      setSelectedChoiceId(null);
      setPeeked(false);
      setBoostAmount(0);
      setReplayStepIndex(null);
    }
  }, [open]);

  // THR-1724 — on the attended veil (a pending step, strong or light tier)
  // leaving is a *minimise*: the encounter stays pending behind its badge. The
  // aftermath and the watched tier have nothing pending to keep, so they still
  // close the old way.
  const isAttendedPending = !model.aftermath && threadTier !== 'watched';
  // THR-1812 — on the answering card, leaving is *Back to the map*.
  // THR-1856 — on the aftermath, leaving is acknowledging: Escape resolves what
  // "Continue" resolves, or a sibling step reopens the same ending.
  const handPinned = HAND_PINS_WHOLE && !answering && !!model.nudgePhase
    && model.nudgePhase.cards.length > 0 && model.nudgePhase.cards.length <= CARDS_PER_ROW;
  const leaveVeil = answering && onBackToMap
    ? onBackToMap
    : model.aftermath ? onAcknowledgeAftermath
    : isAttendedPending && onMinimize ? onMinimize : onDisregard;

  // THR-1816 — Escape leaves the veil only when it is the topmost surface: a
  // character sheet opened over it (MODAL_Z_ABOVE_INTERRUPT) takes the first
  // Escape, and the veil the next.
  useEscapeLayer(open, leaveVeil, ENCOUNTER_VEIL_Z);

  const hasArt = !!model.illustration;

  /**
   * THR-1895 — the encounter plays in a frame: the Stage panel when the host supplies
   * one, the same two columns in place otherwise. No path positions itself on screen.
   */
  const frame = (f: EncounterVeilFrame): ReactNode =>
    renderFrame ? renderFrame(f) : <InPlaceVeilFrame {...f} />;

  /**
   * THR-1895 — the left column: art, then the cast and *At stake* (plan THR-1877 § D4).
   * *At stake* is a forecast ("may decrease on failure"), so it shows only before the
   * roll; on the aftermath the consequences say what happened, and the cast stays.
   */
  const leftColumn = (
    art: { opacity: number; filter?: string },
    show: { cast: boolean; atStake: boolean },
  ): ReactNode | null => {
    const showCast = show.cast && model.cast.length > 0;
    const showAtStake = show.atStake && model.falloutPreview.length > 0;
    const castNode = showCast || showAtStake ? (
      <>
        {showCast && <CastStrip cast={model.cast} threadTier={threadTier} onSelectAgent={onSelectAgent} />}
        {showAtStake && <FalloutPreview fallout={model.falloutPreview} />}
      </>
    ) : null;
    const faceNode = subjectVisual ? (
      <StageSubjectPortrait
        visual={subjectVisual}
        onOpen={model.header.focalActorId && onSelectAgent ? () => onSelectAgent(model.header.focalActorId!) : undefined}
        aria-label={model.header.focalActorId && onSelectAgent ? `View ${subjectVisual.alt}` : undefined}
      />
    ) : null;
    if (!hasArt && !castNode && !faceNode) return null;
    return (
      <VeilLeftColumn
        face={faceNode}
        illustration={model.illustration}
        artOpacity={art.opacity}
        artFilter={art.filter}
        visible={visible}
        reducedMotion={reducedMotion}
        cast={castNode}
      />
    );
  };

  // Resolve current step index from history
  const { currentStepIndex, totalSteps } = useMemo(() => {
    const idx = model.history.findIndex((h) => h.status === 'current');
    return {
      currentStepIndex: idx >= 0 ? idx : 0,
      totalSteps: model.history.length,
    };
  }, [model.history]);

  const handleChoiceClick = useCallback(
    (choice: EncounterStageChoiceModel) => {
      // THR-2140 — a click on the selected choice keeps it selected. The old
      // toggle cleared it, so a second click (often on the coloured stance
      // label, read as a link) silently disarmed Play. Changing the choice is
      // a click on another one.
      setSelectedChoiceId(choice.id);
    },
    [],
  );

  const handleIntervene = useCallback(() => {
    if (!selectedChoiceId) return;
    const choice = model.choices.find((c) => c.id === selectedChoiceId);
    // THR-1720 — a choice the paying pool cannot cover is never committed.
    if (choice && choice.affordable) {
      onIntervene(choice.id, choice.essenceCost);
    }
  }, [selectedChoiceId, model.choices, onIntervene]);

  // THR-636 — the resolved step being replayed (read-only past), or null for "the present".
  const replayEntry =
    replayStepIndex !== null && model.history[replayStepIndex]?.status === 'resolved'
      ? model.history[replayStepIndex]
      : null;

  // THR-348 — the prose currently on screen, as ordered paragraphs for TTS.
  // Tracks the replay toggle so the narrator reads what the player is reading.
  //
  // Hoisted above the early returns below (THR-971). It used to sit just before
  // the final `createPortal`, *after* the `!open` / aftermath / mid-encounter
  // returns — so the moment a mounted veil crossed into aftermath mode React
  // saw one fewer hook than the previous render and threw "Rendered fewer hooks
  // than expected", taking the whole aftermath screen to the error boundary.
  // That is the natural play path (resolve an encounter, watch the ending), so
  // the surface this ticket rebuilds could not render at all.
  const narratableProse = useMemo<string[]>(() => {
    if (replayEntry) {
      return [replayEntry.replayNarrative || replayEntry.afterimage || ''].filter(Boolean);
    }
    const paragraphs = model.narrative.paragraphs.map((para) =>
      para.segments.map((s) => s.text).join(''),
    );
    if (model.scene.momentLine) paragraphs.push(model.scene.momentLine);
    return paragraphs.filter((p) => p.trim().length > 0);
  }, [replayEntry, model.narrative.paragraphs, model.scene.momentLine]);

  if (!open) return null;

  // ── Aftermath rendering path ───────────────────────────────────
  if (model.aftermath) {
    const aftermath = model.aftermath;
    // Law 12 — introduce the category vocabulary on first contact, and only
    // where there is something to introduce it against.
    // 2026-12-17 — the key is not drawn (SCENE_KEYS_ON_SCREEN); each row's word and triangles carry its hover.
    const showConsequenceLegend = SCENE_KEYS_ON_SCREEN && !legendDismissed && (aftermath.consequences?.length ?? 0) > 0;

    /**
     * Edge-only tone: every caller below applies this to a `border`, never to
     * text, so Law 45's floor does not bind it and the alphas stay as authored.
     * `consequenceToneColor` is the text-bearing sibling and is not the same.
     */
    const polarityColor = (polarity: 'gain' | 'loss' | 'mixed' | 'info') => {
      if (polarity === 'gain') return 'rgb(var(--veil-gain-rgb) / 0.65)';
      if (polarity === 'loss') return 'rgb(var(--veil-loss-rgb) / 0.65)';
      if (polarity === 'mixed') return 'rgb(var(--veil-mixed-rgb) / 0.65)';
      return TEXT_WHISPER;
    };

    /**
     * THR-971 — consequence chip toning. `seed` takes the veil's gold rather
     * than a gain/loss hue on purpose: a planted sequel is neither good news
     * nor bad, it is a debt the world now owes the story.
     *
     * Law 45 (THR-1031): this one colours the chip's *label*, not only its
     * edge, so the loss side takes the measured text floor — at the 0.65 it
     * shared with gain it painted 3.5:1.
     */
    const consequenceToneColor = (tone: 'gain' | 'loss' | 'seed' | 'info') => {
      if (tone === 'seed') return GOLD;
      if (tone === 'gain') return 'rgb(var(--veil-gain-rgb) / 0.65)';
      if (tone === 'loss') return 'rgb(var(--veil-loss-rgb) / var(--veil-loss-text-alpha))';
      return TEXT_WHISPER;
    };

    /**
     * THR-1004 — the UI Law's link half, routed by entity kind.
     *
     * Returns the click handler for a named entity, or `undefined` when this
     * host cannot open that kind — in which case the name stays emphasised
     * text. Never a dead link: a wrong-surface click (an artifact id handed to
     * the agent drawer) is worse than no affordance, because it looks live.
     */
    const openEntity = (
      entityId: string | undefined,
      kind: 'agent' | 'faction' | 'artifact' | 'companion' | 'attachment' | 'location' | 'area' | undefined,
    ): (() => void) | undefined => {
      if (!entityId) return undefined;
      // Absent kind = the narrative linker's cast scan, which has always been
      // people. Preserved so pre-THR-1004 segments behave exactly as before.
      if (!kind || kind === 'agent') {
        return onSelectAgent ? () => onSelectAgent(entityId) : undefined;
      }
      // A companion is a person, but not an agent node and not a thread — the
      // agent drawer and the stub-modal path would both open the wrong sheet
      // (THR-1096; `ThreadCategory` is the divine-court vocabulary THR-1099
      // ruled off-limits for companions). Their tile renders; their sheet is the
      // Companions row on the bearer's own surface. Non-interactive beats wrong.
      if (kind === 'companion') return undefined;
      // THR-1120 — a granted condition/blessing/curse/power. `entityId` is the
      // template node id (the grant itself is written by the reaction's effects,
      // after this veil closes), and the host opens the same AttachmentDetailView
      // the bearer's Attachments tab drills into. Fail-open like every kind above:
      // a host that cannot open one leaves the name as emphasised text.
      //
      // THR-1172 — `location` joins on the same terms: `entityId` is the location
      // node id and the host opens `LocationProfileModal`, the sheet the thread
      // list and the hex map already reach. It needed no new destination, only a
      // door — which is why the fix is a union member and a prop widening rather
      // than a surface.
      //
      // THR-1155 — `area` joins on the same terms, with one difference worth stating:
      // an Area has no sheet of its own. Its surface is the hex chronicle, which names
      // it and tells its history, so the host routes to the Area's centre hex. The
      // destination existed before the kind did; what was missing was a membership
      // solid enough for a chip to point at.
      return onSelectEntity ? () => onSelectEntity(entityId, kind) : undefined;
    };

    const aftermathEntrance = (delay: number, duration: number): React.CSSProperties =>
      reducedMotion
        ? {
            opacity: visible ? 1 : 0,
            transition: `opacity ${REDUCED_MOTION_FADE_S}s ease`,
          }
        : {
            opacity: visible ? 1 : 0,
            transform: visible ? 'translateY(0)' : 'translateY(8px)',
            transition: `opacity ${duration}s ease ${delay}s, transform ${duration}s ease ${delay}s`,
          };

    /** The ending's story paragraph, with its drop cap. */
    const aftermathStory = (text: string | undefined) => text && text.length > 0 && (
      <p
        data-testid="aftermath-overview"
        style={{
          // 2026-12-06 — how a story ends reads at the size and
          // brightness it began at; it was small grey italic.
          font: 'var(--type-body-prose)',
          color: TEXT_BRIGHT,
          marginBottom: 24,
          maxWidth: PROSE_MEASURE,
        }}
      >
        <span
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: '3.4em',
            float: 'left',
            lineHeight: 0.75,
            marginRight: '0.06em',
            marginTop: '0.08em',
            color: 'var(--veil-text-warm-dim)',
            fontStyle: 'normal',
          }}
        >
          {text[0]}
        </span>
        {text.slice(1)}
      </p>
    );

    return frame({
      path: 'aftermath',
      onWheel: handleVeilWheel,
      label: aftermath.title ?? 'Aftermath',
      left: leftColumn({ opacity: 0.5, filter: 'saturate(0.7)' }, { cast: true, atStake: false }),
      right: (
        <div
          ref={contentColumnRef}
          data-testid="aftermath-content-column"
          style={{
            flex: 1,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            padding: VEIL_COLUMN_PADDING,
            // The column's only scroll box, the whole height of the panel (Law 57).
            overflowY: 'auto',
          }}
        >
          {exitBelowFold && (
            <div style={{ position: 'sticky', top: `calc(100% - ${AFTERMATH_BELOW_MARK_FROM_FOOT_PX}px)`, height: 0, flexShrink: 0, zIndex: 3, display: 'flex', justifyContent: 'center', alignItems: 'flex-start' }}>
              <Tooltip label="More below" desc={onTakeCard && cardOffer ? 'A card to take, and the way on.' : 'Your answer, and the way on.'}>
                <button
                  className="focus-ring"
                  data-testid="aftermath-below-mark"
                  aria-label="Scroll down to the rest of the ending"
                  onClick={scrollToExit}
                  style={BELOW_MARK_STYLE}
                >
                  {onTakeCard && cardOffer ? '\u25AE \u2193' : '\u2193'}
                </button>
              </Tooltip>
            </div>
          )}
          {/* ── Encounter identity chrome (THR-1003) ─────────────────
              The aftermath is the last page of one encounter, not a separate
              screen, so it wears the header the step view wears: navigator,
              encounter title, context strip — the same three components, not
              copies of them, so the two surfaces cannot drift apart. */}
          <div style={aftermathEntrance(0.5, 0.8)}>
            {/* THR-1136 §2 — the dots are live on the ending too. THR-1003 left
                them inert because the aftermath rendered no replay view, and a
                control that does nothing is worse than no control; the director
                overruled the premise rather than the reasoning, so the fix is to
                give them the view they were missing. This is the same
                `StepReplayView` swap the live path performs, driven by the same
                `replayStepIndex` state — not a second replay implementation. */}
            <StepNavigator
              history={model.history}
              currentStepIndex={currentStepIndex}
              totalSteps={totalSteps}
              replayStepIndex={replayStepIndex}
              onSelectStep={setReplayStepIndex}
              mode="resolved"
            />
          </div>

          {/* Encounter title — what encounter this was */}
          <div
            data-testid="aftermath-encounter-title"
            data-stage-title=""
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'var(--text-xl)',
              lineHeight: 1.15,
              color: TEXT_BRIGHT,
              marginBottom: 6,
              ...aftermathEntrance(0.6, 0.8),
            }}
          >
            <StageLabelIcon label="encounterTitle" />
            {model.header.title}
          </div>

          {/* Context strip — who it happened to, and where */}
          <div data-testid="aftermath-context-strip" style={aftermathEntrance(0.7, 0.8)}>
            <ContextStrip
              faceShownElsewhere={Boolean(subjectVisual)}
              header={model.header}
              threadTier={threadTier}
              onSelectAgent={onSelectAgent}
              onShowOnMap={onShowOnMap}
              onLeave={onAcknowledgeAftermath}
              followState={followState}
              onToggleFollow={onToggleFollow}
            />
          </div>

          {/* Gold divider */}
          <div
            style={{
              height: 1,
              background:
                'linear-gradient(to right, transparent, rgb(var(--veil-gold-rgb) / 0.2), transparent)',
              marginBottom: 18,
              opacity: visible ? 1 : 0,
              transition: `opacity ${ceremonialDuration(1)}s ease ${ceremonialDelay(0.9)}s`,
            }}
          />

          {/* THR-1136 §2 — a resolved step's frozen replay takes the body,
              exactly as it does on the live path. The identity chrome above
              (navigator, title, context strip, divider) stays put, so the
              player never loses which encounter they are reading; only the
              ending itself is swapped out, and `StepReplayView`'s own return
              control brings it back. */}
          {replayEntry ? (
            <div data-testid="aftermath-step-replay" style={aftermathEntrance(0, 0.6)}>
              <StepReplayView entry={replayEntry} onReturn={() => setReplayStepIndex(null)} onSelectEntity={onSelectEntity} />
            </div>
          ) : (
          <>
          {/* Aftermath section marker — carries the veil's gold rather than the
              title's ghost tone, so the ending reads as a section *of* the
              encounter above it instead of a second title (THR-1003). */}
          <div
            data-testid="aftermath-section-label"
            style={{
              fontFamily: 'var(--font-body)',
              fontSize: 'var(--text-xs)',
              letterSpacing: '0.18em',
              textTransform: 'uppercase',
              // Literal rather than GOLD + `opacity`, because the entrance
              // spread below owns `opacity` and would overwrite it. Law 45
              // (THR-1010): this label is words, so it takes the AA gold —
              // at 0.45 it measured 2.5:1 on the composed surface.
              color: 'var(--veil-gold-text)',
              marginBottom: 14,
              ...aftermathEntrance(0.8, 0.8),
            }}
          >
            {aftermath.title ?? 'Aftermath'}
          </div>

          {/* 2026-12-27 — the roll that decided the chapter, on the same needle the
              earlier steps wear; its hover carries the numbers. */}
          {(() => {
            const final = finalStepAnswer(model.history);
            if (!final) return null;
            return (
              <div
                data-testid="aftermath-final-step"
                style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14, ...aftermathEntrance(0.85, 0.8) }}
              >
                <FateNeedle
                  key={`final|${final.fate.roll}`}
                  fate={final.fate}
                  testId="aftermath-fate-needle"
                  delayMs={ceremonialDelay(0.9) * 1000}
                />
                <div style={{ fontSize: 'var(--text-xs)', color: GOLD, letterSpacing: '0.04em' }}>{final.line}</div>
              </div>
            );
          })()}

          {/* THR-2178 — a chapter no step of which offered the god a move opens its
              ending saying so, in one plain line above the overview. */}
          {aftermath.aloneLine && (
            <p
              data-testid="aftermath-alone-line"
              style={{
                fontFamily: 'var(--font-body)',
                fontSize: 'var(--text-xs)',
                lineHeight: 1.6,
                color: TEXT_WARM,
                margin: '0 0 14px',
                maxWidth: PROSE_MEASURE,
                ...aftermathEntrance(0.9, 0.8),
              }}
            >
              {aftermath.aloneLine}
            </p>
          )}

          {/* 2026-12-06 — the result first, on its own: who won or lost and what
              decided it. What changed follows it, and the story comes after, so
              the outcome is in view even when a follow-up choice fills the
              bottom of the screen. An ending without a separate result line
              shows its overview whole, here, as before. */}
          {aftermath.verdict && (
            <div
              data-testid="aftermath-verdict"
              data-verdict-tone={aftermath.verdict.tone}
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'var(--text-2xl)',
                lineHeight: 1.1,
                letterSpacing: '0.04em',
                color: AFTERMATH_VERDICT_COLORS[aftermath.verdict.tone],
                marginBottom: AFTERMATH_VERDICT_GAP_PX,
                ...aftermathEntrance(0.9, 0.9),
              }}
            >
              {aftermath.verdict.word}
            </div>
          )}
          {/* The story first: what happened, in the scene's own words, then the
              result line and what changed. It sat under the ledger, where the
              pinned choice covered it (agent play round 1). */}
          {aftermath.resultLine && (
            <div style={aftermathEntrance(0.9, 0.9)}>{aftermathStory(aftermath.overviewStory)}</div>
          )}
          {aftermath.storyEnding && (
            <div
              data-testid="aftermath-story-ending"
              style={{
                borderLeft: `3px solid ${AFTERMATH_VERDICT_COLORS.loss}`,
                paddingLeft: 16,
                margin: `0 0 ${AFTERMATH_RESULT_GAP_PX}px`,
                maxWidth: PROSE_MEASURE,
                ...aftermathEntrance(1.0, 1.0),
              }}
            >
              <p style={{ font: 'var(--type-body-prose)', color: TEXT_BRIGHT, margin: 0 }}>{aftermath.storyEnding.line}</p>
              <p style={{ font: 'var(--type-body)', color: 'var(--text-secondary)', margin: '8px 0 0' }}>{aftermath.storyEnding.kept}</p>
            </div>
          )}
          {aftermath.resultLine ? (
            <p
              data-testid="aftermath-result"
              style={{
                font: 'var(--type-body-prose)',
                color: TEXT_BRIGHT,
                margin: `0 0 ${AFTERMATH_RESULT_GAP_PX}px`,
                maxWidth: PROSE_MEASURE,
                ...aftermathEntrance(1.0, 1.0),
              }}
            >
              {aftermath.resultLine}
            </p>
          ) : (
            <div style={aftermathEntrance(1.0, 1.0)}>{aftermathStory(aftermath.overview)}</div>
          )}

          {/* Actor moments */}
          {aftermath.actorMoments && aftermath.actorMoments.length > 0 && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 16,
                marginBottom: 24,
                ...aftermathEntrance(1.2, 0.9),
              }}
            >
              {aftermath.actorMoments.map((actor) => (
                <div
                  key={actor.id}
                  style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}
                >
                  {/* Portrait circle — Entity Visual Header primitive (THR-637) */}
                  <EntityVisual
                    size="chip"
                    shape="circle"
                    entity={{
                      id: actor.id,
                      kind: 'agent',
                      name: actor.actorName,
                      knownSrc: actor.portraitUrl,
                    }}
                    style={{ width: 36, height: 36 }}
                  />
                  {/* Name + summary */}
                  <div>
                    <div
                      style={{
                        fontFamily: 'var(--font-body)',
                        fontSize: 'var(--text-xs)',
                        letterSpacing: '0.06em',
                        color: TEXT_WARM,
                        marginBottom: 4,
                      }}
                    >
                      {actor.actorName}
                    </div>
                    {actor.summaryLines.map((line, i) => (
                      <div
                        key={i}
                        style={{
                          fontFamily: FONT_PROSE,
                          fontStyle: 'italic',
                          fontSize: 'var(--text-xs)',
                          lineHeight: 1.7,
                          color: TEXT_WHISPER,
                        }}
                      >
                        {line}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Consequence chips (THR-971) — what you got, what it cost, what it
              planted. Built from the same authored change set the legacy
              highlights/changes blocks below use, so exactly one of the two
              renders; drawing both would say everything twice. */}
          {aftermath.consequences && aftermath.consequences.length > 0 && (
            <div
              data-testid="aftermath-consequences"
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                marginBottom: 22,
                ...aftermathEntrance(1.3, 0.9),
              }}
            >
              {aftermath.consequences.map((chip) => (
                <div
                  key={chip.id}
                  data-testid={`consequence-chip-${chip.kind}`}
                  data-consequence-kind={chip.kind}
                  data-consequence-category={chip.category}
                  data-consequence-compact={chip.compact ? 'true' : 'false'}
                  style={{
                    display: 'flex',
                    // THR-1004 — the tile sets the row's height, so the row
                    // centres on it rather than sitting on the text baseline.
                    // THR-1082 — a compact chip is a single line of tag and
                    // cluster, so it centres regardless of whether art resolved.
                    alignItems: chip.icon || chip.compact ? 'center' : 'baseline',
                    gap: 12,
                    // A hairline, not a card — the ending stays dissolved into
                    // the void rather than resolving into a grid of boxes.
                    borderLeft: `2px solid ${consequenceToneColor(chip.tone)}`,
                    paddingLeft: 12,
                  }}
                >
                  {/* THR-1004 — the UI Law's image half. A chip that names an
                      entity opens with that entity's picture, the same way
                      every other detail surface does.

                      THR-1082 — three tiers, in order of how much they know:
                      the entity's own art, then the reach glyph when the changed
                      state is a reach (Law 9 — one icon vocabulary per element
                      class, and `ReachIcon` is the encounter surface's own), then
                      the category glyph. The third is a designed fallback, not a
                      broken one (Law 4). */}
                  {chip.icon ? (
                    <EntityVisual
                      size="chip"
                      entity={{
                        id: chip.icon.entityId,
                        kind: chip.icon.kind,
                        name: chip.icon.name,
                        knownSrc: chip.icon.src,
                      }}
                      // THR-2100 (R3) — a relic's painting is counted by `getStage().dressing.relicTiles`.
                      data-testid={chip.icon.routeKind === 'attachment' ? 'consequence-chip-relic' : `consequence-chip-icon-${chip.kind}`}
                      aria-label={chip.icon.name}
                      title={chip.icon.name}
                      onClick={openEntity(chip.icon.entityId, chip.icon.routeKind ?? (chip.icon.kind === 'monster' ? 'agent' : chip.icon.kind))}
                    />
                  ) : consequenceReach(chip.reachDomain) ? (
                    <span
                      data-testid={`consequence-chip-reach-${chip.category}`}
                      style={{ display: 'inline-flex', flexShrink: 0 }}
                    >
                      <ReachIcon
                        reach={consequenceReach(chip.reachDomain)!}
                        size={CONSEQUENCE_TILE_PX}
                      />
                    </span>
                  ) : (
                    <span
                      data-testid={`consequence-chip-shape-${chip.category}`}
                      data-consequence-icon={ICON_FOR_CONSEQUENCE[chip.category]}
                      aria-hidden="true"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: CONSEQUENCE_TILE_PX,
                        height: CONSEQUENCE_TILE_PX,
                        flexShrink: 0,
                        fontSize: 'var(--text-sm)',
                        color: consequenceToneColor(chip.tone),
                        border: `1px solid ${consequenceToneColor(chip.tone)}`,
                        borderRadius: 3,
                        opacity: 0.85,
                      }}
                    >
                      <Icon name={ICON_FOR_CONSEQUENCE[chip.category]} size="chip" decorative />
                    </span>
                  )}
                  {/* THR-1082 — `CATEGORY · NOUN`. The noun is the half that was
                      missing: "the bridge spent something" named no game state at
                      all, and a chip that cannot say *what* changed is unreadable
                      however well its magnitude is drawn. Law 31 — the category
                      colour never carries polarity alone; the category word rides
                      with it, and direction lives in the cluster. */}
                  <span
                    data-testid={`consequence-chip-tag-${chip.category}`}
                    style={{
                      fontFamily: 'var(--font-body)',
                      fontSize: 'var(--text-xs)',
                      letterSpacing: '0.16em',
                      color: consequenceToneColor(chip.tone),
                      flexShrink: 0,
                      minWidth: CONSEQUENCE_TAG_MIN_PX,
                      // A compact chip has no sentence beside it to make room for,
                      // so its tag runs on one line (2026-12-06).
                      maxWidth: chip.compact ? undefined : CONSEQUENCE_TAG_MAX_PX,
                    }}
                  >
                    {/* THR-1136 §3a — the category word carries Law 17's hover
                        tier. It was explained only by the first-contact legend
                        below, whose dismissal outlives the session (Law 51), so
                        a player who pressed "got it" once had no way left to ask
                        what BOON meant on any later ending. Same registry entry
                        the legend reads, so there is one set of words, not two.
                        Unguarded on purpose: unlike the noun — whose resolve
                        guard now lives inside `NarrativeSegments` (THR-1153) —
                        these four ids are a closed set shipped with the legend,
                        so a miss is a build-time content bug to fix rather than
                        a runtime case to fall back from. */}
                    {/* The stop sits on the word, not on `Tooltip`'s wrapper — the
                        sanctioned caller override (THR-1095, `interactions.md`
                        § Tooltip Pattern → Keyboard reachability). `Tooltip` now
                        makes its own wrapper focusable by default, but here the
                        ring should hug the category word itself rather than the
                        wrapper's box. Its probe sees this `tabIndex` and stands
                        down, so there is exactly one stop either way. Same
                        pattern on the legend entries below. */}
                    <Tooltip id={chip.categoryTooltipId}>
                      <span
                        className="focus-ring"
                        tabIndex={0}
                        data-testid={`consequence-chip-category-${chip.category}`}
                      >
                        {chip.categoryLabel}
                      </span>
                    </Tooltip>
                    {chip.nounLabel && (
                      // Warm on the wrapper, whisper on the separator alone.
                      // `NarrativeSegments` sets no colour on a plain segment, so
                      // the noun inherits — and inheriting TEXT_WARM is exactly the
                      // plain look this tag has always had. Its other two tiers
                      // colour themselves (`plainColor`, `linkColor`).
                      <span style={{ color: TEXT_WARM }}>
                        <span style={{ color: TEXT_WHISPER }}>{' · '}</span>
                        {/* THR-1122 gave the noun Law 17's hover tier. THR-1153
                            gives it the *click* tier, because Law 56's second
                            clause makes the noun the chip's referent — the one
                            word that names the graph object the ending changed.
                            Until this, a chip could declare `entityId` on its
                            `stateNoun` and the noun still went nowhere while a
                            decorated word inside the same sentence clicked
                            through: the most concentrated referent was the least
                            reachable one.

                            Drawn by `NarrativeSegments` rather than by a third
                            inline copy of the three-tier rule (Law 27) — this
                            block was one of the two copies THR-1105 collapsed,
                            and re-hand-rolling a click tier here is how that
                            drift starts again. A single segment carries all three
                            tiers, and each is still earned: the link only when
                            `openEntity` can route the kind (Law 21), the underline
                            only when the registry can answer, plain otherwise.
                            Outside any outer click target, so the default
                            `nested={false}` keeps a real `<button>`. */}
                        <NarrativeSegments
                          paragraph={{
                            id: `${chip.id}-noun`,
                            segments: [
                              {
                                text: chip.nounLabel,
                                emphasis: 'accent',
                                tooltipId: chip.nounTooltipId,
                                entityId: chip.nounEntityId,
                                entityKind: chip.nounEntityKind,
                              },
                            ],
                          }}
                          openEntity={openEntity}
                          linkColor={GOLD}
                          underlineColor={GOLD_DIM}
                          plainColor={TEXT_WARM}
                          testIdPrefix={`consequence-chip-noun-${chip.kind}`}
                        />
                      </span>
                    )}
                  </span>
                  <span
                    style={{
                      fontFamily: FONT_PROSE,
                      fontStyle: 'italic',
                      fontSize: 'var(--text-xs)',
                      lineHeight: 1.7,
                      color: TEXT_WARM,
                      flex: 1,
                    }}
                  >
                    {/* THR-1082 — Christian's ruling, 2026-08-10: incidental
                        drift "takes away from the encounter story", so a compact
                        chip draws no sentence at all. The sentence is not lost —
                        it is the cluster's hover text and its aria label, so the
                        banded word ("grew steadily") is still one hover away. */}
                    {/* THR-1105 — the three-tier segment rule (click where a page
                        exists, hover where the registry can explain, plain
                        otherwise) is one rule, so it is drawn by one component.
                        This block held a second inline copy until PR #1415 landed
                        and freed it; the rules and the reasoning behind them now
                        live in `NarrativeSegments.tsx` (Law 27). These chips sit
                        outside any outer click target, so they take the default
                        `nested={false}` and keep real `<button>` links. */}
                    {chip.compact ? (
                      // A row without a sentence still says its size in words, so the
                      // triangles are not the only reading on screen.
                      chip.delta?.reading ? (
                        <span data-testid="consequence-reading" style={{ color: TEXT_WHISPER, fontStyle: 'italic' }}>
                          {chip.delta.reading}
                        </span>
                      ) : null
                    ) : (
                      <NarrativeSegments
                        paragraph={chip.sentence}
                        openEntity={openEntity}
                        linkColor={GOLD}
                        underlineColor={GOLD_DIM}
                        plainColor={TEXT_WARM}
                        testIdPrefix={`consequence-chip-${chip.kind}`}
                      />
                    )}
                  </span>
                  {/* THR-1082 — the magnitude idiom, right-aligned so the eye can
                      run down the column and read every change's size without
                      reading a word. On a compact chip this *is* the reading; on
                      an authored one it annotates the sentence rather than
                      replacing it (Law 15). */}
                  {chip.delta && (
                    <DeltaCluster
                      direction={chip.delta.direction}
                      count={chip.delta.count}
                      // The compact chip's sentence lives here — the ladder's
                      // banded word stays one hover away rather than vanishing.
                      label={chip.compact && chip.sentenceText
                        ? `${chip.delta.label}. ${chip.sentenceText}`
                        : chip.delta.label}
                      color={consequenceToneColor(chip.tone)}
                      size={CONSEQUENCE_DELTA_PX}
                      word={chip.delta.word}
                    />
                  )}
                </div>
              ))}
              {/* THR-1082 / Law 12 — a vocabulary new to the player is
                  introduced at first contact, never inferred from context. The
                  THR-972 hand legend is the pattern; Law 51 keeps the dismissal
                  across sessions rather than re-teaching it every ending. */}
              {showConsequenceLegend && (
                <div
                  data-testid="consequence-legend"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 14,
                    paddingLeft: 14,
                    marginTop: 2,
                    fontFamily: 'var(--font-body)',
                    fontSize: 'var(--text-xs)',
                    letterSpacing: '0.04em',
                    color: TEXT_WHISPER,
                  }}
                >
                  {/* 2026-12-16 — only the kinds this ending shows: a key to four
                      words over three rows ran to two lines under them. */}
                  {CONSEQUENCE_LEGEND_ENTRIES.filter((entry) =>
                    aftermath.consequences!.some((chip) => chip.category === entry.category),
                  ).map((entry) => (
                    <Tooltip key={entry.category} id={entry.tooltipId}>
                      <span
                        className="focus-ring"
                        tabIndex={0}
                        data-testid={`consequence-legend-${entry.category}`}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap' }}
                      >
                        <Icon name={entry.icon} size="floor" decorative />
                        {entry.label}
                        {/* THR-2061 (U7) — the meaning, lower case after the word. */}
                        <span style={{ textTransform: 'none', letterSpacing: '0.02em' }}>
                          {`${CONSEQUENCE_LEGEND_SEPARATOR.trimEnd()} ${entry.meaning}`}
                        </span>
                      </span>
                    </Tooltip>
                  ))}
                  {/* THR-1789 — the cluster's scale, said once: which way, then
                      how much. Same dismissal as the categories (Law 51). */}
                  <span
                    data-testid="consequence-legend-delta"
                    // THR-2061 (U7) — the size words read lower case after their glyphs.
                    style={{ display: 'inline-flex', alignItems: 'center', flexWrap: 'wrap', gap: 6, textTransform: 'none', letterSpacing: '0.02em' }}
                  >
                    {/* 2026-12-16 — "▲ rose · ▼ fell" dropped: a triangle's way is its own word. */}
                    {CONSEQUENCE_LEGEND_DELTA_ENTRIES.map((entry, i) => (
                      <span key={entry.count} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap' }}>
                        {i > 0 && <span aria-hidden="true">{CONSEQUENCE_LEGEND_SEPARATOR.trim()}</span>}
                        <span aria-hidden="true">{entry.glyphs}</span>
                        <span>{entry.word}</span>
                      </span>
                    ))}
                  </span>
                  <button
                    className="focus-ring"
                    type="button"
                    onClick={dismissConsequenceLegend}
                    style={{
                      background: 'none',
                      border: 'none',
                      // Law 46 — the mark stays small, the hit area does not.
                      padding: '6px 8px',
                      margin: '-6px -8px',
                      font: 'inherit',
                      color: TEXT_WHISPER,
                      borderBottom: `1px solid ${GOLD_DIM}`,
                      cursor: 'pointer',
                    }}
                  >
                    got it
                  </button>
                </div>
              )}
            </div>
          )}

          {/* THR-1498 — the legacy `highlights` boxes are no longer drawn.
              Every shipped adapter now emits `consequences` from the same
              change set (the unified path since THR-971, gate duty since
              THR-1498), so the branch that rendered `h.detail` as a bare
              string was reachable only by an adapter that forgot the chips —
              and what it rendered then was a named entity with no tooltip and
              no link (Laws 1/17/21), the defect THR-1498 fixed. A model that
              carries highlights and no chips now draws nothing for them, which
              is a visible gap that gets fixed the right way rather than a
              quiet regression to inert text. `aftermath.highlights` stays on
              the model for consumers that read it as data. */}

          {/* Changes — legacy presentation, suppressed once chips exist */}
          {!aftermath.consequences?.length && aftermath.changes && aftermath.changes.length > 0 && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                marginBottom: 20,
                ...aftermathEntrance(1.4, 0.9),
              }}
            >
              {aftermath.changes.map((change) => (
                <div
                  key={change.id}
                  style={{
                    padding: '10px 14px',
                    border: `1px solid rgb(var(--veil-gold-rgb) / 0.1)`,
                    borderRadius: 2,
                    borderLeft: `3px solid ${polarityColor(change.polarity)}`,
                    background: 'rgba(255,255,255,0.02)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <div
                    style={{
                      fontFamily: 'var(--font-body)',
                      fontSize: 'var(--text-xs)',
                      letterSpacing: '0.05em',
                      color: TEXT_WARM,
                    }}
                  >
                    {change.title}
                  </div>
                  <div
                    style={{
                      fontFamily: FONT_PROSE,
                      fontStyle: 'italic',
                      fontSize: 'var(--text-xs)',
                      color: TEXT_WHISPER,
                      lineHeight: 1.65,
                    }}
                  >
                    {change.detail}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* THR-1856 — the reaction choice and the exit are pinned to the
              bottom of the scroll column (`position: sticky`), the THR-1732
              hand-bar pattern. A long ending with the legend open pushed both
              past y 1080, so a real decision and the only way out sat below the
              fold. When the ending fits, the block simply sits in flow. */}
          <div
            ref={pinnedExitRef}
            data-testid="aftermath-pinned-exit"
            data-exit-in-flow={exitInFlow ? 'true' : 'false'}
            style={{
              position: exitInFlow ? 'static' : 'sticky',
              bottom: 0,
              zIndex: 2,
              paddingTop: AFTERMATH_PIN_FADE_PX,
              paddingBottom: AFTERMATH_PIN_PAD_BOTTOM_PX,
              background: exitInFlow ? 'transparent' : `linear-gradient(to bottom, transparent 0px, ${VOID} ${AFTERMATH_PIN_FADE_PX}px)`,
            }}
          >
          {rowsHiddenByPin && (
            <div style={{ position: 'absolute', top: 0, right: 0 }}>
              <Tooltip label="More below" desc="More of what this story changed.">
                <button
                  className="focus-ring"
                  data-testid="aftermath-rows-mark"
                  aria-label="Scroll down to more of what changed"
                  onClick={scrollRowsOn}
                  style={BELOW_MARK_STYLE}
                >
                  {'\u2193'}
                </button>
              </Tooltip>
            </div>
          )}
          {/* Reactions */}
          {aftermath.reactions && aftermath.reactions.length > 0 && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                marginBottom: 20,
                ...aftermathEntrance(1.5, 0.9),
              }}
            >
              {/*
                THR-1029 §2 — the choice prompt renders only when there IS a
                choice. One reaction with a "choose which one" question above it
                is an acknowledgment wearing a decision's chrome (Law 25), and
                the director read the prompt back verbatim as the defect.

                The lone reaction keeps its button rather than folding into the
                aftermath's "Continue", because it is not inert: the
                reaction path (`applyAftermathReactionForAgent` in GameView)
                consumes matching hidden marks, runs `observeResolutionIntelligence`,
                and resolves the encounter notification — none of which the plain
                acknowledge path does. So what was wrong was the framing, not the
                control. Remove the question; keep the affordance.
              */}
              {/* THR-1477 — and once the choice is taken the question is answered:
                  a "which do you choose" prompt standing above a spent set is the
                  same Law 25 defect the length check above fixes, one beat later.
                  THR-2166 — but the line keeps its space: removing it moved Continue up
                  ~40px between the pick and the click, and the click missed (warm
                  playtest round 3, 3 of 3 testers). Hidden, not unmounted. */}
              {aftermath.reactionPrompt && aftermath.reactions.length > 1 && (
                <div
                  data-testid={aftermathReactionTakenId ? 'aftermath-reaction-prompt-spent' : 'aftermath-reaction-prompt'}
                  aria-hidden={aftermathReactionTakenId ? true : undefined}
                  style={{
                    visibility: aftermathReactionTakenId ? 'hidden' : undefined,
                    fontFamily: FONT_PROSE,
                    fontStyle: 'italic',
                    fontSize: 'var(--text-xs)',
                    color: TEXT_GHOST,
                    marginBottom: 6,
                    letterSpacing: '0.04em',
                  }}
                >
                  {aftermath.reactionPrompt}
                </div>
              )}
              {aftermath.reactions.map((reaction) => {
                // THR-1477 — once a reaction is taken the whole set is spent:
                // the encounter now stays open so the player can go read the
                // sheet, and a set of buttons that still look pickable after
                // the decision is made is a Law 21 dead control. The taken one
                // keeps its full legibility and is marked; the others go quiet.
                const choiceSpent = Boolean(aftermathReactionTakenId);
                const isTakenReaction = reaction.id === aftermathReactionTakenId;
                const inert = reaction.disabled || choiceSpent;
                const dimmed = reaction.disabled || (choiceSpent && !isTakenReaction);
                return (
                <button
                  className="focus-ring"
                  key={reaction.id}
                  disabled={inert}
                  data-testid={isTakenReaction ? 'aftermath-reaction-taken' : undefined}
                  aria-label={isTakenReaction ? `${reaction.label} — chosen` : undefined}
                  onClick={inert ? undefined : () => onAftermathReaction(reaction.id)}
                  style={{
                    background: isTakenReaction
                      ? 'rgb(var(--veil-gold-rgb) / 0.08)'
                      : 'rgb(var(--veil-gold-rgb) / 0.03)',
                    border: isTakenReaction
                      ? '1px solid rgb(var(--veil-gold-rgb) / 0.28)'
                      : '1px solid rgb(var(--veil-gold-rgb) / 0.1)',
                    borderRadius: 2,
                    fontFamily: FONT_PROSE,
                    fontStyle: 'italic',
                    fontSize: 'var(--text-xs)',
                    letterSpacing: '0.04em',
                    color: dimmed ? TEXT_GHOST : TEXT_WARM,
                    cursor: inert ? 'default' : 'pointer',
                    padding: '12px 16px',
                    textAlign: 'left',
                    opacity: dimmed ? 0.4 : 1,
                    transition: 'background-color 0.4s ease, color 0.4s ease, opacity 0.4s ease',
                  }}
                  onMouseEnter={(e) => {
                    if (!inert) {
                      e.currentTarget.style.background = 'rgb(var(--veil-gold-rgb) / 0.06)';
                    }
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = isTakenReaction
                      ? 'rgb(var(--veil-gold-rgb) / 0.08)'
                      : 'rgb(var(--veil-gold-rgb) / 0.03)';
                  }}
                >
                  {/*
                    THR-1084 — the entity named in a reaction links to its page,
                    the way the change-detail lines above it in this same modal
                    already do (Laws 1, 21). The label sits inside this button,
                    so the link is a `role="link"` span that stops propagation
                    rather than a nested `<button>` (invalid HTML) — the pick
                    still fires on every other pixel of the option. The full
                    decision is recorded in `NarrativeSegments.tsx`.
                  */}
                  <div data-testid={`aftermath-reaction-label-${reaction.id}`}>
                    {reaction.labelSegments ? (
                      <NarrativeSegments
                        paragraph={reaction.labelSegments}
                        openEntity={openEntity}
                        linkColor={GOLD}
                        underlineColor={GOLD_DIM}
                        plainColor={TEXT_WARM}
                        nested
                        testIdPrefix={`aftermath-reaction-label-${reaction.id}`}
                      />
                    ) : (
                      reaction.label
                    )}
                  </div>
                  {/*
                    THR-1029 §1 — the authored `intent` is what the pick means, and
                    it was being dropped at render while sitting in the data (Law 1;
                    a bare label is also the key:value-shaped half-sentence Law 16
                    rejects). Treatment is deliberately the step-choice card's own
                    intent line further down this file — same font, size, leading
                    and whisper tone — rather than a second one invented here (Law 27).
                  */}
                  {reaction.intent && (
                    <div
                      data-testid={`aftermath-reaction-intent-${reaction.id}`}
                      style={{
                        fontFamily: FONT_PROSE,
                        fontStyle: 'italic',
                        fontSize: 'var(--text-xs)',
                        lineHeight: 1.75,
                        color: TEXT_WHISPER,
                        marginTop: 6,
                      }}
                    >
                      {reaction.intentSegments ? (
                        <NarrativeSegments
                          paragraph={reaction.intentSegments}
                          openEntity={openEntity}
                          linkColor={GOLD}
                          underlineColor={GOLD_DIM}
                          plainColor={TEXT_WHISPER}
                          nested
                          testIdPrefix={`aftermath-reaction-intent-${reaction.id}`}
                        />
                      ) : (
                        reaction.intent
                      )}
                    </div>
                  )}
                </button>
                );
              })}
              {aftermathReactionError && !aftermathReactionTakenId && (
                <div
                  role="status"
                  data-testid="aftermath-reaction-error"
                  style={{
                    fontFamily: FONT_PROSE,
                    fontStyle: 'italic',
                    fontSize: 'var(--text-xs)',
                    lineHeight: 1.75,
                    color: TEXT_WHISPER,
                    marginTop: 4,
                  }}
                >
                  {aftermathReactionError}
                </div>
              )}
            </div>
          )}

          {/* THR-1136 §1 — the exit sits at the end of the ending it exits.
              It used to be pinned to the viewport's bottom-right corner, which
              on a wide screen put it a long way from the column it belonged to
              and read as window chrome rather than as the last line of the
              story (Law 1 — one reading order, top to bottom). The button and
              its handler are unchanged; only its position moved.

              Deliberately not rendered during a step replay: the replay has its
              own return, and offering "Continue" beside it would put
              two return-shaped controls with different destinations on one
              screen (Law 21). Closing the whole encounter stays one step away —
              leave the replay, then leave the ending. */}
          {onTakeCard && (
            <div style={aftermathEntrance(1.5, 0.8)}>
              <AftermathCardOffer offer={cardOffer ?? null} onTake={onTakeCard} />
            </div>
          )}
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-start',
              marginTop: 8,
              ...aftermathEntrance(1.6, 0.8),
            }}
          >
            <button
              className="focus-ring"
              data-testid="aftermath-continue"
              onClick={() => {
                // The outcome key has been on screen for a whole ending by now;
                // it retires with the first Continue, and each word keeps its hover.
                if (showConsequenceLegend) dismissConsequenceLegend();
                onAcknowledgeAftermath();
              }}
              // 2026-12-06 — the only way out of an ending was a faint italic word.
              // It is a button now, the same shape as the scene's own.
              style={{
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
              }}
            >
              {AFTERMATH_CONTINUE_LABEL}
            </button>
          </div>
          </div>
          </>
          )}
        </div>
      ),
    });
  }

  // ── Watched tier rendering path ────────────────────────────────
  if (threadTier === 'watched') {
    const tierModeLabel = peeked ? 'Watched · Boost' : 'Watched · Peek';

    // Shared entrance style helper for watched (uses same visible state)
    const watchedEntrance = (delay: number, duration: number): React.CSSProperties => ({
      opacity: visible ? 1 : 0,
      transition: `opacity ${ceremonialDuration(duration)}s ease ${ceremonialDelay(delay)}s`,
    });

    return frame({
      path: 'watched',
      onWheel: handleVeilWheel,
      label: model.header.title,
      left: leftColumn({ opacity: ART_OPACITY.watched, filter: 'grayscale(40%)' }, { cast: true, atStake: true }),
      right: (
      <div
        data-testid="veil-watched-column"
        style={{
          position: 'relative',
          flex: 1,
          minHeight: 0,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >

        {/* Tier label — top-right */}
        <div
          style={{
            position: 'absolute',
            top: 'var(--stage-gutter)',
            right: 'var(--panel-padding, 20px)',
            zIndex: 20,
            textAlign: 'right',
            ...watchedEntrance(0.6, 0.8),
          }}
        >
          <div
            style={{
              fontFamily: 'var(--font-body)',
              fontSize: 'var(--text-xs)',
              letterSpacing: '0.18em',
              textTransform: 'uppercase',
              color: GOLD,
              opacity: 0.5,
            }}
          >
            {tierModeLabel}
          </div>
          {/* THR-1551 — on a fight step the threat word gives way to one
              opponent line (name as a link, and the clock word); a step with
              neither prints nothing rather than a bare " threat". */}
          {model.header.opponentLine ? (
            <div
              data-testid="watched-opponent-line"
              style={{
                fontFamily: FONT_PROSE,
                fontStyle: 'italic',
                fontSize: 'var(--text-xs)',
                color: TEXT_WHISPER,
                marginTop: 4,
                letterSpacing: '0.05em',
              }}
            >
              Facing{' '}
              {model.header.opponentLine.opponentId && onSelectAgent ? (
                <button
                  type="button"
                  className="focus-ring"
                  onClick={() => onSelectAgent(model.header.opponentLine!.opponentId!)}
                  aria-label={`View ${model.header.opponentLine.name}`}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    padding: 0,
                    cursor: 'pointer',
                    font: 'inherit',
                    color: TEXT_WARM,
                    textDecoration: 'underline',
                    textUnderlineOffset: 3,
                  }}
                >
                  {model.header.opponentLine.name}
                </button>
              ) : (
                <span style={{ color: TEXT_WARM }}>{model.header.opponentLine.name}</span>
              )}
              {' — '}
              <Tooltip id={`fight.clock.${model.header.opponentLine.clockWord}`}>
                <span>{model.header.opponentLine.clockWord}</span>
              </Tooltip>
            </div>
          ) : model.header.threatLabel ? (
            <div
              style={{
                fontFamily: FONT_PROSE,
                fontStyle: 'italic',
                fontSize: 'var(--text-xs)',
                color: TEXT_GHOST,
                marginTop: 4,
                letterSpacing: '0.05em',
              }}
            >
              {model.header.threatLabel} threat
            </div>
          ) : null}
        </div>

        {/* ── Peek gate (before peek) ─────────────────────── */}
        {!peeked && (
          <div
            style={{
              position: 'relative',
              zIndex: 10,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 20,
              ...watchedEntrance(0.4, 1.0),
            }}
          >
            {/* Diamond icon */}
            <div
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: '1.8rem',
                color: GOLD,
                opacity: 0.35,
              }}
            >
              ◆
            </div>

            {/* Whisper text */}
            <div
              style={{
                fontFamily: FONT_PROSE,
                fontStyle: 'italic',
                fontSize: 'var(--text-xs)',
                color: TEXT_WHISPER,
                letterSpacing: '0.05em',
                textAlign: 'center',
              }}
            >
              This encounter runs in the background
            </div>

            {/* Peek button */}
            <button
              className="focus-ring"
              onClick={() => {
                setPeeked(true);
                onPeek();
              }}
              style={{
                background: 'rgb(var(--veil-gold-rgb) / 0.04)',
                border: '1px solid rgb(var(--veil-gold-rgb) / 0.12)',
                borderRadius: 2,
                fontFamily: FONT_PROSE,
                fontStyle: 'italic',
                fontSize: 'var(--text-xs)',
                letterSpacing: '0.06em',
                color: 'var(--veil-gold-text)',
                cursor: 'pointer',
                padding: '10px 24px',
                transition: 'background-color 0.4s ease, color 0.4s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgb(var(--veil-gold-rgb) / 0.08)';
                e.currentTarget.style.color = 'rgb(var(--veil-gold-rgb) / 0.7)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'rgb(var(--veil-gold-rgb) / 0.04)';
                e.currentTarget.style.color = 'rgb(var(--veil-gold-rgb) / 0.45)';
              }}
            >
              <EssenceMark insideControl /> 1 — Peer Through the Thread
            </button>
          </div>
        )}

        {/* ── Revealed view (after peek) ──────────────────── */}
        {peeked && (
          <div
            style={{
              position: 'relative',
              zIndex: 10,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 24,
              padding: '0 var(--panel-padding, 20px)',
              ...watchedEntrance(0.1, 0.6),
            }}
          >
            {/* Short prose — first paragraph only */}
            <div>
              {model.narrative.paragraphs.slice(0, 1).map((para) => {
                const text = para.segments.map((s) => s.text).join('');
                return (
                  <p
                    key={para.id}
                    style={{
                      fontFamily: FONT_PROSE,
                      fontStyle: 'italic',
                      fontSize: 'var(--text-xs)',
                      lineHeight: 1.85,
                      color: TEXT_WHISPER,
                      textAlign: 'center',
                      margin: 0,
                    }}
                  >
                    {text}
                  </p>
                );
              })}
            </div>

            {/* Gold divider */}
            <div
              style={{
                height: 1,
                width: '60%',
                background:
                  'linear-gradient(to right, transparent, rgb(var(--veil-gold-rgb) / 0.2), transparent)',
              }}
            />

            {/* Boost pip slider */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <div
                style={{
                  fontFamily: FONT_PROSE,
                  fontStyle: 'italic',
                  fontSize: 'var(--text-xs)',
                  color: TEXT_GHOST,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                }}
              >
                Boost
              </div>
              {/* Law 46 (THR-1010): the pip stays a 12px dot, the *button* is
                  BOOST_PIP_MIN_HIT_PX square — the same visual-dot /
                  grown-padding pattern the step navigator already used via
                  STEP_NAV_MIN_HIT_PX. Boosting spends essence, so a misclick
                  here costs the player something. The gap shrinks by the
                  padding each button gained so the row's visual rhythm is
                  unchanged. */}
              <div style={{ display: 'flex', gap: 10 - (BOOST_PIP_MIN_HIT_PX - BOOST_PIP_DOT_PX) }}>
                {[1, 2, 3, 4, 5].map((pip) => (
                  <button
                    key={pip}
                    className="focus-ring"
                    onClick={() => setBoostAmount(pip === boostAmount ? 0 : pip)}
                    style={{
                      width: BOOST_PIP_MIN_HIT_PX,
                      height: BOOST_PIP_MIN_HIT_PX,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: 'transparent',
                      border: 'none',
                      borderRadius: '50%',
                      cursor: 'pointer',
                      padding: 0,
                    }}
                    aria-label={`Boost ${pip}`}
                    aria-pressed={pip <= boostAmount}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        width: BOOST_PIP_DOT_PX,
                        height: BOOST_PIP_DOT_PX,
                        borderRadius: '50%',
                        border: `1px solid ${pip <= boostAmount ? 'rgb(var(--veil-gold-rgb) / 0.6)' : 'rgb(var(--veil-gold-rgb) / 0.2)'}`,
                        background:
                          pip <= boostAmount
                            ? 'rgb(var(--veil-gold-rgb) / 0.4)'
                            : 'transparent',
                        transition: 'background-color 0.3s ease, border-color 0.3s ease',
                      }}
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── Footer ─────────────────────────────────────── */}
        <div
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '16px var(--panel-padding, 20px)',
            zIndex: 20,
            background: `linear-gradient(to top, ${VOID} 0%, rgba(10,10,15,0.6) 60%, transparent 100%)`,
            ...watchedEntrance(0.8, 0.8),
          }}
        >
          {/* Essence display */}
          <div
            style={{
              fontFamily: FONT_PROSE,
              fontStyle: 'italic',
              fontSize: 'var(--text-xs)',
              color: GOLD,
              opacity: 0.35,
              letterSpacing: '0.04em',
            }}
          >
            {/* THR-1006 — the pool is a float; interpolating it raw put
                `193.60000000000005` on a mortal-facing surface. */}
            <EssenceMark /> {essencePoolLabel(essence, essenceSphere)}
          </div>

          {/* Action buttons */}
          <div style={{ display: 'flex', gap: 24, alignItems: 'center' }}>
            <button
              className="focus-ring"
              onClick={onDisregard}
              style={{
                background: 'transparent',
                border: 'none',
                fontFamily: FONT_PROSE,
                fontStyle: 'italic',
                fontSize: 'var(--text-xs)',
                letterSpacing: '0.06em',
                color: TEXT_GHOST,
                cursor: 'pointer',
                padding: '8px 0',
                transition: 'color 0.4s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = TEXT_WHISPER;
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = TEXT_GHOST;
              }}
            >
              Close
            </button>
            {peeked && (
              <button
                className="focus-ring"
                onClick={() => onBoost(boostAmount)}
                disabled={boostAmount === 0}
                style={{
                  background: 'transparent',
                  border: 'none',
                  fontFamily: FONT_PROSE,
                  fontStyle: 'italic',
                  fontSize: 'var(--text-xs)',
                  letterSpacing: '0.06em',
                  color: GOLD,
                  opacity: boostAmount > 0 ? 0.7 : 0.3,
                  cursor: boostAmount > 0 ? 'pointer' : 'default',
                  padding: '8px 0',
                  transition: 'opacity 0.4s ease, text-shadow 0.4s ease',
                }}
                onMouseEnter={(e) => {
                  if (boostAmount > 0) {
                    e.currentTarget.style.opacity = '1';
                    e.currentTarget.style.textShadow =
                      '0 0 20px rgb(var(--veil-gold-rgb) / 0.3)';
                  }
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.opacity = boostAmount > 0 ? '0.7' : '0.3';
                  e.currentTarget.style.textShadow = 'none';
                }}
              >
                Commit
              </button>
            )}
          </div>
        </div>
      </div>
      ),
    });
  }

  // THR-1724 — the nudge stage has no footer strip (see the footer below).
  const showVeilFooter = !model.nudgePhase;

  // Derived values for lightly threaded timer.
  //
  // THR-1068: clamped at zero. The raw difference goes negative once the
  // deadline passes, and the label then read "auto-resolves in -37 ticks" — a
  // countdown running backwards past a deadline that (until THR-1068 wired the
  // engine-side consumer) never fired. The engine now retires these records at
  // their deadline, so a negative is unreachable in a live run; the clamp holds
  // regardless, because a surface that renders a lie whenever its upstream
  // slips is a defect on its own terms. Zero reads as "now", not as a number.
  const ticksUntilAutoResolve =
    autoResolveTick !== null ? Math.max(0, autoResolveTick - tick) : null;

  const selectedChoice = model.choices.find((c) => c.id === selectedChoiceId);

  // `replayEntry` / `narratableProse` are computed once near the top of the
  // component (THR-971) so no early return can change the hook count.

  // ── Inline style helpers ───────────────────────────────────────
  function entranceStyle(
    delay: number,
    duration: number,
    translateY = 8,
  ): React.CSSProperties {
    if (reducedMotion) {
      return {
        opacity: visible ? 1 : 0,
        transition: `opacity ${REDUCED_MOTION_FADE_S}s ease`,
      };
    }
    return {
      opacity: visible ? 1 : 0,
      transform: visible ? 'translateY(0)' : `translateY(${translateY}px)`,
      transition: `opacity ${duration}s ease ${delay}s, transform ${duration}s ease ${delay}s`,
    };
  }

  const showAutoResolveTimer = threadTier === 'light' && ticksUntilAutoResolve !== null;

  return frame({
    path: 'step',
    onWheel: handleVeilWheel,
    label: model.header.title,
    left: leftColumn({ opacity: ART_OPACITY[threadTier] }, { cast: !replayEntry, atStake: !replayEntry }),
    right: (
    <div
      data-testid="veil-step-column"
      style={{
        position: 'relative',
        flex: 1,
        minHeight: 0,
        // THR-2124 — one surface: the host paints the void, the column paints nothing.
        overflow: 'hidden',
      }}
    >
      {/* ── Auto-resolve timer bar (lightly threaded only) ── */}
      {showAutoResolveTimer && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            zIndex: 30,
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: '0 var(--panel-padding, 20px)',
            height: 28,
          }}
        >
          {/* Warm amber timer bar */}
          <div
            style={{
              flex: 1,
              height: 2,
              background: 'rgb(var(--accent-near-miss-rgb) / 0.18)',
              borderRadius: 1,
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                height: '100%',
                width: '100%',
                background:
                  'linear-gradient(to right, rgb(var(--accent-near-miss-rgb) / 0.5), rgb(var(--veil-gold-rgb) / 0.25))',
              }}
            />
          </div>
          {/* Timer label */}
          <div
            style={{
              fontFamily: FONT_PROSE,
              fontStyle: 'italic',
              fontSize: 'var(--text-xs)',
              letterSpacing: '0.06em',
              color: 'var(--accent-near-miss)',
              whiteSpace: 'nowrap' as const,
            }}
          >
            {ticksUntilAutoResolve === 0
              ? 'auto-resolving now'
              : `auto-resolves ${getDurationWord(ticksUntilAutoResolve)}`}
          </div>
        </div>
      )}

      {/* ── Content zone (reading area) ───────────────────── */}
      <div
        ref={contentColumnRef}
        data-testid="veil-content-column"
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-start',
          padding: VEIL_COLUMN_PADDING,
          // THR-1895 — clear the auto-resolve bar when it shows.
          paddingTop: showAutoResolveTimer ? 'calc(var(--stage-gutter) + 28px)' : 'var(--stage-gutter)',
          // THR-1410 — the bottom reservation is px, not vh, because what it
          // has to clear is the footer strip, and the strip's height is what
          // the column must track. THR-1724 — the nudge stage draws no footer,
          // so it reserves only the clearance; its hand bar is sticky *in* the
          // flow (THR-1732), so it needs no reservation either.
          paddingBottom: showVeilFooter
            ? VEIL_FOOTER_HEIGHT_PX + VEIL_FOOTER_CLEARANCE_PX
            : VEIL_FOOTER_CLEARANCE_PX,
          zIndex: 10,
          // The column's only scroll box, the whole height of the panel (Law 57).
          overflowY: 'auto',
        }}
      >
        {/* Step navigator — outcome-coloured, clickable resolved steps enter replay */}
        <div style={entranceStyle(ENTRANCE_DELAYS.stepDots, 0.8)}>
          <StepNavigator
            history={model.history}
            currentStepIndex={currentStepIndex}
            totalSteps={totalSteps}
            replayStepIndex={replayStepIndex}
            onSelectStep={setReplayStepIndex}
          />
        </div>

        {/* Encounter title + narrate control (THR-348) */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            marginBottom: 6,
            ...entranceStyle(ENTRANCE_DELAYS.title, 0.8),
          }}
        >
          <div
            data-testid="veil-title"
            data-stage-title=""
            style={{
              // THR-2124 — the title is the header's strongest text (Who first).
              fontFamily: 'var(--font-display)',
              fontSize: 'var(--text-xl)',
              lineHeight: 1.15,
              color: TEXT_BRIGHT,
            }}
          >
            <StageLabelIcon label="encounterTitle" />
            {model.header.title}
            <ChapterWaitWordBadge word={model.header.waitWord} name={model.header.agentName ?? ''} style={{ verticalAlign: 'middle' }} />
          </div>
          {/* THR-1724 — the title row is the encounter's metadata row: title ·
              reach icon · the sheet's reach readout · forecast pill. */}
          {model.nudgePhase && (
            <span
              data-testid="veil-title-marks"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 12, marginLeft: 6, flexWrap: 'wrap' }}
            >
              <NudgeReadingMarks
                testPanel={model.nudgePhase.testPanel}
                forecast={nudgeHand.forecast}
                baseForecast={nudgeHand.baseForecast}
                forecastMoved={nudgeHand.forecastMoved}
                floorStaged={nudgeHand.floorStaged}
                designerView={nudgeDesignerView}
                actorName={model.header.agentName}
              />
            </span>
          )}
          <ProseTtsButton
            text={narratableProse}
            label="Narrate this scene"
            context={{
              encounterId: model.header.title,
              threadTier,
            }}
          />
        </div>

        {/* ── The one header block (THR-1478) ─────────────────────
            Character (portrait + name), follow, location + Show on map — and,
            on a nudge step, the stage's reading marks folded into the same row
            with the balance beneath them. Director find, 2026-09-12: *"we have
            redundancy in the interface. please merge these two into one. i think
            the right placing is above the prose."* The test panel that used to
            sit below the prose drew a second portrait and a second reach icon;
            merging here is what makes each of them appear once. */}
        <div style={entranceStyle(ENTRANCE_DELAYS.agentLine, 0.8)}>
          <ContextStrip
            faceShownElsewhere={Boolean(subjectVisual)}
            header={model.header}
            threadTier={threadTier}
            onSelectAgent={onSelectAgent}
            onShowOnMap={onShowOnMap}
            onLeave={leaveVeil}
            followState={followState}
            onToggleFollow={onToggleFollow}
            reachShownElsewhere={Boolean(model.nudgePhase)}
            belowBlock={model.nudgePhase ? (
              <NudgeBalance testPanel={model.nudgePhase.testPanel} onOpenEntity={onSelectEntity} />
            ) : undefined}
          />
        </div>

        {/* ── The opponent header (THR-1551) ──────────────────────
            Fight steps only. Not a second header: ContextStrip above carries the
            scene (place, mortal, step); this carries who the mortal is facing
            and how close it is to falling, and repeats none of its fields. */}
        {model.opponentHeader && !replayEntry && (
          <div style={entranceStyle(ENTRANCE_DELAYS.agentLine, 0.8)}>
            <OpponentHeader model={model.opponentHeader} onSelectOpponent={onSelectAgent} />
          </div>
        )}

        {/* THR-1727 — the stakes line: one formula sentence naming what this
            encounter is about and what it risks. It replaced both the template's
            hand-written summary and the THR-972 motive intro line; the summary
            below is the fallback for a template that authors no stakes. Fixed
            across the steps of a multi-step encounter (Law 37). */}
        {model.header.stakesLine ? (
          <EncounterStakesLine
            line={model.header.stakesLine}
            onSelectAgent={onSelectAgent}
            onSelectLocation={onSelectEntity ? (id) => onSelectEntity(id, 'location') : undefined}
            style={STAGE_NOW_STYLE}
          />
        ) : model.header.subtitle && (
          <div data-stage-now="" style={STAGE_NOW_STYLE}>
            {model.header.subtitle}
          </div>
        )}

        {/* A sequel says what it follows from: the premise the earlier ending
            planted, so a consequence reads as one and not as a new errand. */}
        {model.header.followsFrom && !replayEntry && (
          <div
            data-testid="veil-follows-from"
            style={{ ...STAGE_NOW_STYLE, fontStyle: 'italic', color: TEXT_WARM }}
          >
            <span style={{ fontStyle: 'normal', letterSpacing: '0.08em', textTransform: 'uppercase', fontSize: 'var(--text-xs)', marginRight: 8 }}>
              {model.header.followsFromLead ?? 'An earlier choice comes due'}
            </span>
            {model.header.followsFrom}
          </div>
        )}

        {/* Gold divider */}
        <div
          style={{
            height: 1,
            background:
              'linear-gradient(to right, transparent, rgb(var(--veil-gold-rgb) / 0.2), transparent)',
            marginBottom: 22,
            opacity: visible ? 1 : 0,
            transition: `opacity ${ceremonialDuration(1)}s ease ${ceremonialDelay(ENTRANCE_DELAYS.divider)}s`,
          }}
        />

        {/* Prose — live narrative, or a resolved step's frozen replay (THR-636).
            THR-1724: two columns — the scene on the left, who is in it and what
            it puts at stake on the right. */}
        <div
          data-testid="veil-scene-columns"
          style={{
            ...entranceStyle(ENTRANCE_DELAYS.prose, 1.0, 12),
          }}
        >
        <div data-testid="veil-scene-prose" style={{ flex: 1, minWidth: 0 }}>
          {replayEntry ? (
            <StepReplayView entry={replayEntry} onReturn={() => setReplayStepIndex(null)} onSelectEntity={onSelectEntity} />
          ) : (
          <>
          {/* THR-2052 — the step opens on the answer to the last one: a step
              committed on a running clock resolved out of sight, so this is
              where the player first learns how it went. */}
          {(() => {
            const answer = lastStepAnswer(model.history);
            if (!answer) return null;
            return (
              <div data-testid="veil-last-step-answer" style={{ marginBottom: 18, maxWidth: PROSE_MEASURE }}>
                {/* The fate needle (Christian, 2026-12-11, "Needle on the wedge"): the
                    roll played on the step's chance wedge, then left beside the line. */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    marginBottom: answer.prose ? 6 : 0,
                  }}
                >
                  {answer.fate && (
                    <FateNeedle
                      key={`${answer.line}|${answer.fate.roll}`}
                      fate={answer.fate}
                      delayMs={ceremonialDelay(ENTRANCE_DELAYS.prose + FATE_NEEDLE_AFTER_PROSE_S) * 1000}
                    />
                  )}
                  <div
                    style={{
                      fontSize: 'var(--text-xs)',
                      color: GOLD,
                      letterSpacing: '0.04em',
                    }}
                  >
                    {answer.line}
                  </div>
                </div>
                {answer.swing && (
                  <div
                    data-testid="veil-last-step-swing"
                    style={{ font: 'var(--type-body-prose)', color: TEXT_BRIGHT, marginBottom: answer.prose ? 6 : 0 }}
                  >
                    {answer.swing}
                  </div>
                )}
                {answer.cards.map((cardLine, i) => (
                  <div
                    key={`answer-card-${i}`}
                    data-testid="veil-last-step-card-line"
                    style={{ font: 'var(--type-flavor)', color: TEXT_WARM, marginBottom: answer.prose ? 6 : 0 }}
                  >
                    {cardLine}
                  </div>
                ))}
                {answer.prose && (
                  <p
                    style={{
                      font: 'var(--type-flavor)',
                      color: TEXT_WHISPER,
                      margin: 0,
                    }}
                  >
                    {answer.prose}
                  </p>
                )}
              </div>
            );
          })()}
          {model.narrative.paragraphs.map((para, pIdx) => {
            const text = para.segments.map((s) => s.text).join('');
            // Drop cap on first paragraph
            const isFirst = pIdx === 0;
            return (
              <p
                key={para.id}
                data-stage-scene-line={isFirst ? '' : undefined}
                style={{
                  // THR-2124 — story text reads at the Story size, upright.
                  // The story is the brightest text on the screen (2026-12-06).
                  font: 'var(--type-body-prose)',
                  color: TEXT_BRIGHT,
                  marginBottom: 'var(--space-3)',
                  maxWidth: PROSE_MEASURE,
                }}
              >
                {isFirst && text.length > 0 ? (
                  <>
                    <span
                      style={{
                        fontFamily: 'var(--font-display)',
                        fontSize: '3.4em',
                        float: 'left',
                        lineHeight: 0.75,
                        marginRight: '0.06em',
                        marginTop: '0.08em',
                        color: 'var(--veil-text-warm-dim)',
                        fontStyle: 'normal',
                      }}
                    >
                      {text[0]}
                    </span>
                    {text.slice(1)}
                  </>
                ) : (
                  text
                )}
              </p>
            );
          })}

          {/* Moment line from scene */}
          {model.scene.momentLine && (
            <div
              style={{
                fontFamily: FONT_PROSE,
                fontStyle: 'italic',
                fontSize: 'var(--text-xs)',
                color: GOLD,
                opacity: 0.4,
                marginTop: 8,
                letterSpacing: '0.04em',
              }}
            >
              {model.scene.momentLine}
            </div>
          )}

          {model.resolutionReadout && (
            <ResolutionReadoutBlock readout={model.resolutionReadout} />
          )}

          {/* THR-1670 — the spell the mortal cast on the most recent step, and
              what the step's roll did with it. */}
          {(() => {
            const last = [...(model.history ?? [])].reverse().find(s => s.status === 'resolved');
            return last?.cast ? <StepCastLine cast={last.cast} onSelectEntity={onSelectEntity} /> : null;
          })()}

          {/* Complication prose — most recent failed step with a complication (THR-20) */}
          {(() => {
            const mostRecentComplication = [...(model.history ?? [])].reverse().find(
              s => s.status === 'resolved' && s.complication,
            )?.complication;
            if (!mostRecentComplication) return null;
            return (
              <div
                style={{
                  marginTop: 16,
                  paddingTop: 12,
                  borderTop: '1px solid rgb(var(--veil-gold-rgb) / 0.15)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                  <span style={{ fontSize: 'var(--text-xs)', color: 'rgb(var(--veil-gold-rgb) / 0.5)', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                    ⊘ {mostRecentComplication.name}
                  </span>
                  {mostRecentComplication.severity === 'severe' && (
                    <span style={{ fontSize: 'var(--text-xs)', color: 'rgba(220, 100, 60, 0.7)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                      severe
                    </span>
                  )}
                </div>
                <p style={{ fontFamily: FONT_PROSE, fontStyle: 'italic', fontSize: 'var(--text-xs)', lineHeight: 1.7, color: 'rgb(var(--veil-gold-rgb) / 0.7)', margin: 0, maxWidth: PROSE_MEASURE }}>
                  {mostRecentComplication.prose}
                </p>
              </div>
            );
          })()}

          {/* THR-1041 — the scene's bound cast as entities, and what the step
              puts at risk. Both models were built by the adapter and read by
              nobody; they sit here, after the prose and before the move, in the
              order the player needs them: who is here, what it costs, what you
              do. */}
          </>
          )}
        </div>
        </div>

        {/* ── The player's move (hidden while replaying a resolved step) ──
            THR-775: a step carrying an authored nudge hand renders the nudge
            stage; everything else keeps the legacy choice blocks byte for
            byte. The branch is on data presence alone — remove a template's
            nudges and the old screen comes back, which is what makes the
            rollout per-template and reversible. */}
        {!replayEntry && (
        <div
          data-testid="veil-hand-mount"
          data-hand-pinned={handPinned ? '' : undefined}
          style={{
            marginTop: 28,
            ...entranceStyle(ENTRANCE_DELAYS.choices, 1.0, 16),
            // 2027-01-01 — a one-row hand stays whole at the foot of the column and the
            // story scrolls above it. Before, only the commit bar was pinned, so on a long
            // step the foot of every card (its plus, the thing chosen on) sat under the
            // bar until scrolled (agent round 20, three players). A hand that wraps to a
            // second row keeps the old flow: pinned whole it would leave the story no room.
            ...(handPinned ? {
              position: 'sticky' as const,
              bottom: 0,
              zIndex: 2,
              background: 'var(--veil-void)',
              boxShadow: `0 ${HAND_PIN_SKIRT_PX}px 0 var(--veil-void), 0 -${Math.round(HAND_PIN_FADE_PX / 2)}px ${HAND_PIN_FADE_PX}px ${Math.round(HAND_PIN_FADE_PX / 3)}px var(--veil-void)`,
            } : {}),
          }}
        >
          {answering ? (
            <ChapterAnsweringCard
              choiceLine={answering.choiceLine}
              live={answering.live === true}
              onLetWorldTurn={onLetWorldTurn}
              onBackToMap={onBackToMap ?? leaveVeil}
            />
          ) : model.nudgePhase ? (
            // THR-1732 — the shell's hand bar is `position: sticky` against
            // `veil-content-column`. No element between that column and this
            // mount may set `overflow`, or sticky stops working and the
            // commit drops back below the fold on a two-row hand.
            <NudgePhaseShell
              phase={model.nudgePhase}
              portraitUrl={model.header.portraitUrl}
              agentName={model.header.agentName}
              focalActorId={model.header.focalActorId}
              onCommit={onCommitNudges ?? (() => {})}
              onOpenMotive={onOpenMotive}
              // THR-1478 — same reasoning, one directive later: the reading is
              // in the context strip above the prose, so the shell is the hand
              // and the commit alone. The hand state is owned up here because
              // both subtrees read it.
              renderTestHeader={false}
              hand={nudgeHand}
              totalSteps={totalSteps}
            />
          ) : (
            <>
              {model.choices.map((choice) => (
                <ChoiceBlock
                  key={choice.id}
                  choice={choice}
                  selected={selectedChoiceId === choice.id}
                  onClick={() => handleChoiceClick(choice)}
                />
              ))}
              {/* THR-1121 — the choices path's commit, in the nudge stage's
                  pattern and position: under the hand, saying the same words.
                  It replaces the footer `Intervene` button, which sat across the
                  screen from what it committed. Still gated on a selection —
                  on this path the choice *is* the move, and it also keys which
                  authored ending the aftermath resolves to. */}
              {/* THR-2140 — pinned to the bottom of the scroll column, the
                  THR-1856 / THR-1732 pattern: two long choices pushed Play
                  past y 1080. The pin respects the column's footer
                  reservation, so it also stops sitting under the footer. */}
              {model.choices.length > 0 && (
                <div
                  data-testid="stage-commit-pin"
                  style={{
                    position: 'sticky',
                    bottom: 0,
                    zIndex: 2,
                    paddingTop: AFTERMATH_PIN_FADE_PX,
                    paddingBottom: STAGE_COMMIT_PIN_PAD_BOTTOM_PX,
                    background: `linear-gradient(to bottom, transparent 0px, ${VOID} ${AFTERMATH_PIN_FADE_PX}px)`,
                  }}
                >
                <StageCommit
                  // THR-1720 — selecting an unaffordable choice still lets the
                  // player read it, but it cannot be committed.
                  disabled={!selectedChoice || !selectedChoice.affordable}
                  essenceCost={selectedChoice?.essenceCost ?? 0}
                  onCommit={handleIntervene}
                />
                </div>
              )}
            </>
          )}
        </div>
        )}
      </div>

      {/* ── Footer chrome ─────────────────────────────────── */}
      {/* THR-1724 — with "Look away" gone the footer held only the pooled
          essence, which the nudge hand already states as the paying pool
          ("38 Mind essence left"). The nudge stage drops the strip and gives its
          height to the hand; the legacy choice path keeps it. */}
      {showVeilFooter && (
      <div
        data-testid="veil-footer"
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '16px var(--panel-padding, 20px)',
          // THR-1410 — the strip's height is what the content column reserves
          // above it, so it is pinned rather than left to fall out of the `vh`
          // padding: a floor here makes the reservation true by construction at
          // every viewport instead of only at the one it was measured on.
          boxSizing: 'border-box',
          minHeight: VEIL_FOOTER_HEIGHT_PX,
          zIndex: 20,
          background: `linear-gradient(to top, ${VOID} 0%, rgba(10,10,15,0.6) 60%, transparent 100%)`,
          ...entranceStyle(ENTRANCE_DELAYS.footer, 0.8),
        }}
      >
        {/* Essence display */}
        <div
          style={{
            fontFamily: FONT_PROSE,
            fontStyle: 'italic',
            fontSize: 'var(--text-xs)',
            color: GOLD,
            opacity: 0.35,
            letterSpacing: '0.04em',
          }}
        >
          {/* THR-1006 — second of three diamond readouts in this file; this is the
              branch the nudge stage actually mounts. */}
          <EssenceMark /> {essencePoolLabel(essence, essenceSphere)}
        </div>

        {/* THR-1724 — "Look away" is gone. Escape and "Show on map" minimise
            (the encounter waits behind its badge); the empty-hand commit is the
            one deliberate way to let it play out unspent. */}
        <div style={{ display: 'flex', gap: 24, alignItems: 'center' }}>
          {/* THR-1121 — the `Intervene` button that sat here is gone. It was the
              commit half of the legacy pair: a footer control, far from the
              choice it committed, that only lit up once a stance was selected.
              The commit now renders directly under the choices (`StageCommit`
              below), which is where the nudge stage has always put `Let fate
              decide` — one pattern for "hand this moment to fate", wherever the
              player is standing. */}
        </div>
      </div>
      )}
    </div>
    ),
  });
}

// ── ChapterAnsweringCard (THR-1812) ────────────────────────────────

/**
 * What the veil shows after a commit on a paused clock: the move the player
 * made, named back to them, and that its answer needs world time — with the
 * one click that gives it. Sits where the move was, in the commit's own
 * button pattern (`StageCommit`), so the acknowledgement lands on the surface
 * the player clicked (Law 47) and the readout says why time waits (Law 52).
 */
function ChapterAnsweringCard({
  choiceLine,
  live = false,
  onLetWorldTurn,
  onBackToMap,
}: {
  choiceLine: string;
  /**
   * THR-2151 — the clock is running: the world is already turning, so there is no
   * *Let the world turn*. The waiting line sits over the sanctioned breathing
   * placeholder (Law 54) and the answer opens in this card's place. Content-light by
   * design (the card stops no time): the choice line and the waiting line only.
   */
  live?: boolean;
  onLetWorldTurn?: () => void;
  onBackToMap: () => void;
}) {
  return (
    <div data-testid="chapter-answering-card" data-live={live ? 'true' : undefined} role="status" aria-live="polite">
      <p
        data-testid="chapter-answering-choice"
        style={{ fontFamily: FONT_PROSE, fontStyle: 'italic', fontSize: 'var(--text-sm)', color: TEXT_WARM, margin: 0 }}
      >
        {choiceLine}
      </p>
      {live && (
        <div
          data-testid="chapter-answering-live-wait"
          className="animate-breathe"
          aria-hidden="true"
          style={{ marginTop: 16, height: 3, width: 160, borderRadius: 2, background: 'rgb(var(--veil-gold-rgb) / 0.35)' }}
        />
      )}
      <p
        data-testid="chapter-answering-waits"
        // THR-2151 — the live line carries information (where the answer lands), so
        // secondary text, not whisper (Law 45).
        style={{
          fontFamily: FONT_PROSE,
          fontSize: 'var(--text-xs)',
          color: live ? 'var(--text-secondary)' : TEXT_WHISPER,
          margin: live ? '10px 0 0' : '8px 0 0',
        }}
      >
        {live ? CHAPTER_ANSWER_LIVE_WAITS_LINE : CHAPTER_ANSWER_WAITS_LINE}
      </p>
      <div style={{ marginTop: 24, display: 'flex', alignItems: 'center', gap: 20 }}>
        {!live && (
          <button
            type="button"
            className="focus-ring"
            data-testid="chapter-answer-run"
            // Focus lands here so Enter lets the world turn.
            autoFocus
            onClick={onLetWorldTurn}
            disabled={!onLetWorldTurn}
            style={{
              padding: '10px 22px',
              borderRadius: 8,
              border: `1px solid ${GOLD}`,
              background: 'rgb(var(--veil-gold-rgb) / 0.1)',
              color: GOLD,
              fontFamily: 'var(--font-body)',
              fontSize: 'var(--text-base)',
              letterSpacing: '0.06em',
              cursor: onLetWorldTurn ? 'pointer' : 'default',
              opacity: onLetWorldTurn ? 1 : 0.4,
            }}
          >
            {CHAPTER_ANSWER_RUN_LABEL}
          </button>
        )}
        <button
          type="button"
          className="focus-ring"
          data-testid="chapter-answer-back"
          // On the live card this is the one way out (D4), so focus lands on it.
          autoFocus={live}
          onClick={onBackToMap}
          style={{
            background: 'none',
            border: 'none',
            padding: 0,
            color: TEXT_WARM,
            fontFamily: FONT_PROSE,
            fontSize: 'var(--text-xs)',
            textDecoration: 'underline',
            textUnderlineOffset: 3,
            cursor: 'pointer',
          }}
        >
          {CHAPTER_ANSWER_BACK_LABEL}
        </button>
      </div>
    </div>
  );
}

// ── ChoiceBlock sub-component ──────────────────────────────────────
interface ChoiceBlockProps {
  choice: EncounterStageChoiceModel;
  selected: boolean;
  onClick: () => void;
}

function formatSignedPercent(value: number): string {
  const percent = Math.round(value * 100);
  if (percent === 0) return '+0%';
  return `${percent > 0 ? '+' : ''}${percent}%`;
}

function formatProbability(value: number): string {
  return `${Math.round(value * 100)}%`;
}

/**
 * The resolution readout — **designer view only** (THR-1124).
 *
 * Every line this block renders is a raw magnitude: a capability and a
 * projected-success percentage, a `50/100` difficulty label, a threshold, a
 * roll and its margin. UI Law 13 puts all of that on the trace and the designer
 * view, never on a surface the player is reading — and this one renders inside
 * the veil, between the narrative and the complication prose.
 *
 * Gated rather than banded because the player already has this information in
 * words: the nudge stage's forecast pips and difficulty word say the same thing
 * in the register the veil speaks. Banding it here would be a second, quieter
 * voice saying it again. What is left is the designer's question — *is the
 * resolution math right?* — which is exactly what the designer view is for.
 *
 * The gate lives inside the block rather than at its one render site so that a
 * future second caller inherits it. A readout that has to be remembered about
 * is a readout that comes back.
 */
function ResolutionReadoutBlock({
  readout,
}: {
  readout: NonNullable<EncounterStageModel['resolutionReadout']>;
}) {
  const designerView = useSyncExternalStore(
    subscribeNudgeDesignerView,
    isNudgeDesignerViewEnabled,
    // Server snapshot — the veil never renders server-side, but the third
    // argument keeps `useSyncExternalStore` quiet under test renderers.
    isNudgeDesignerViewEnabled,
  );

  const entries = [
    ...(readout.current ? [readout.current] : []),
    ...readout.previous,
  ];

  if (!designerView) return null;
  if (entries.length === 0) return null;

  return (
    <div
      style={{
        marginTop: 22,
        padding: '14px 16px',
        border: '1px solid rgb(var(--veil-gold-rgb) / 0.12)',
        background: 'rgb(var(--veil-gold-rgb) / 0.03)',
      }}
    >
      <div
        style={{
          fontFamily: 'var(--font-body)',
          fontSize: 'var(--text-xs)',
          letterSpacing: '0.16em',
          textTransform: 'uppercase',
          color: GOLD,
          opacity: 0.55,
          marginBottom: 12,
        }}
      >
        {readout.heading}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {entries.map((entry) => (
          <ResolutionCheckCard key={entry.id} entry={entry} />
        ))}
      </div>
    </div>
  );
}

function ResolutionCheckCard({ entry }: { entry: EncounterStageResolutionCheckModel }) {
  return (
    <div
      style={{
        borderLeft: `2px solid ${entry.state === 'pending' ? 'rgb(var(--veil-gold-rgb) / 0.35)' : 'rgb(var(--veil-gain-rgb) / 0.22)'}`,
        paddingLeft: 12,
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          gap: 12,
          alignItems: 'baseline',
          marginBottom: 4,
        }}
      >
        <div
          style={{
            fontFamily: 'var(--font-body)',
            fontSize: 'var(--text-xs)',
            letterSpacing: '0.08em',
            color: TEXT_WARM,
          }}
        >
          {entry.stepLabel}
        </div>
        <div
          style={{
            fontFamily: FONT_PROSE,
            fontStyle: 'italic',
            fontSize: 'var(--text-xs)',
            color: entry.state === 'pending' ? GOLD : TEXT_WHISPER,
            opacity: 0.7,
            whiteSpace: 'nowrap',
          }}
        >
          {entry.state === 'pending' ? 'roll pending' : entry.outcomeLabel}
        </div>
      </div>
      <div
        style={{
          fontFamily: FONT_PROSE,
          fontStyle: 'italic',
          fontSize: 'var(--text-xs)',
          lineHeight: 1.65,
          color: TEXT_WHISPER,
        }}
      >
        <div>
          Test: {entry.reachLabel} vs {entry.difficultyLabel} difficulty
        </div>
        <div>
          Capability {formatProbability(entry.capability)} · Modifiers {formatSignedPercent(entry.modifierTotal)} · Threshold {entry.threshold}
          {entry.forecastLabel ? ` · Forecast ${entry.forecastLabel}` : ''}
        </div>
        <div>
          {entry.roll !== undefined
            ? `Roll ${entry.roll} vs ${entry.threshold}${entry.margin !== undefined ? ` · Margin ${entry.margin}` : ''}`
            : `Projected success ${formatProbability(entry.probability)}`}
          {entry.critLabel ? ` · ${entry.critLabel}` : ''}
          {entry.nearMiss ? ' · Near miss' : ''}
        </div>
      </div>
    </div>
  );
}

/**
 * The stage's commit control for the authored-choice path (THR-1121).
 *
 * Deliberately the same affordance the nudge stage uses — same words
 * (`NUDGE_COMMIT_LABEL`), same gold-outlined button, same running cost in
 * `CostPips` — because it is the same act: the player has finished shaping the
 * moment and is handing it to fate. Two screens saying "commit" two different
 * ways is what made the old footer pair read as legacy.
 *
 * It is a separate component rather than a shared import from `NudgePhaseShell`
 * because that shell's commit is bound to its hand's selection state; hoisting it
 * would mean threading a hand model through a path that has no hand. The shared
 * thing is the label and the pip renderer, and both are imported.
 */
function StageCommit({
  disabled,
  essenceCost,
  onCommit,
}: {
  disabled: boolean;
  essenceCost: number;
  onCommit: () => void;
}) {
  return (
    <div style={{ marginTop: 24, display: 'flex', alignItems: 'center', gap: 14 }}>
      <button
        type="button"
        className="focus-ring"
        data-testid="stage-commit"
        onClick={onCommit}
        disabled={disabled}
        style={{
          padding: '10px 22px',
          borderRadius: 8,
          border: `1px solid ${GOLD}`,
          background: 'rgb(var(--veil-gold-rgb) / 0.1)',
          color: GOLD,
          fontFamily: 'var(--font-body)',
          fontSize: 'var(--text-base)',
          letterSpacing: '0.06em',
          opacity: disabled ? 0.4 : 1,
          cursor: disabled ? 'default' : 'pointer',
        }}
      >
        {NUDGE_COMMIT_LABEL}
      </button>
      {essenceCost > 0 && (
        <span
          data-testid="stage-commit-cost"
          style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 'var(--text-xs)', color: TEXT_WARM }}
        >
          <CostPips cost={essenceCost} size={13} />
        </span>
      )}
    </div>
  );
}

/**
 * THR-1720 — how far an authored choice the paying pool cannot cover dims.
 * It dims rather than hides (the nudge card's `essence_unavailable` treatment):
 * the pool moves while the veil is open, and a choice that vanished and
 * reappeared would flicker.
 */
const UNAFFORDABLE_CHOICE_OPACITY = 0.45;

/** The reason line an unaffordable choice shows, naming the pool that pays. */
function unaffordableReason(choice: EncounterStageChoiceModel): string {
  return choice.payingSphere
    ? `Not enough ${sphereWord(choice.payingSphere)} essence`
    : NUDGE_BLOCKED_REASONS.essence_unavailable;
}

function ChoiceBlock({ choice, selected, onClick }: ChoiceBlockProps) {
  const [hovered, setHovered] = useState(false);
  const active = hovered || selected;
  const unaffordable = !choice.affordable;

  const typeColor = choice.interventionType
    ? TYPE_COLORS[choice.interventionType]
    : undefined;
  const typeLabelColor = choice.interventionType
    ? TYPE_LABEL_COLORS[choice.interventionType]
    : undefined;

  // THR-1121 — the `+N% success` branch that stood here is gone with the
  // mechanic it reported. A choice no longer buys odds (see
  // `unifiedActionResolution`), so printing a percentage beside one would be
  // advertising a purchase the engine does not make. `fate decides` stays: it
  // says what a withdrawn stance actually does, in the vocabulary the nudge
  // stage uses everywhere else — words, never numerals (WS2 ruling 6).
  const boostLabel =
    choice.interventionType === 'withdrawn' ? 'fate decides' : undefined;

  return (
    <button
      className="focus-ring"
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      data-testid="veil-choice"
      data-choice-affordable={choice.affordable}
      style={{
        position: 'relative',
        padding: '18px 22px',
        marginBottom: 12,
        borderRadius: 2,
        cursor: 'pointer',
        opacity: unaffordable ? UNAFFORDABLE_CHOICE_OPACITY : 1,
        background: selected
          ? 'rgb(var(--veil-gold-rgb) / 0.06)'
          : hovered
            ? 'rgb(var(--veil-gold-rgb) / 0.03)'
            : 'transparent',
        border: 'none',
        textAlign: 'left' as const,
        width: '100%',
        transition: 'background-color 0.5s ease',
      }}
    >
      {/* Type glow line at top */}
      {typeColor && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: '5%',
            right: '5%',
            height: 1,
            opacity: active ? 1 : 0,
            background: `linear-gradient(to right, transparent, ${typeColor}, transparent)`,
            transition: 'opacity 0.5s ease',
          }}
        />
      )}

      {/* Left border glow */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: '10%',
          bottom: '10%',
          width: 1,
          background: active
            ? `linear-gradient(to bottom, transparent, ${GOLD_DIM}, transparent)`
            : 'transparent',
          transition: 'background 0.5s ease',
        }}
      />

      {/* Intent text */}
      <div
        style={{
          fontFamily: FONT_PROSE,
          fontStyle: 'italic',
          fontSize: 'var(--text-xs)',
          lineHeight: 1.75,
          color: active ? TEXT_WARM : TEXT_WHISPER,
          transition: 'color 0.5s ease',
        }}
      >
        {choice.intent}
      </div>

      {/* Meta row (type label + essence cost + boost) */}
      <div
        style={{
          display: 'flex',
          gap: 16,
          alignItems: 'center',
          marginTop: 8,
          fontFamily: FONT_PROSE,
          fontStyle: 'italic',
          fontSize: 'var(--text-xs)',
          letterSpacing: '0.04em',
        }}
      >
        {/*
          THR-1048 — the stance in words, never `choice.interventionType`.
          The enum still picks the colour above; Law 31 wants a word beside
          that colour, and Law 14 wants it to be a word rather than the key.
        */}
        {choice.stanceLabel && (
          <span
            data-testid="choice-stance"
            style={{
              textTransform: 'lowercase',
              // THR-2140 — the word is warm text and the stance colour is a
              // small mark beside it (Law 31 keeps both). A whole word in a
              // saturated colour read as a link inside the button.
              color: TEXT_WARM,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              opacity: active ? 1 : 0,
              transition: 'opacity 0.5s ease',
            }}
          >
            <span
              aria-hidden="true"
              data-testid="choice-stance-mark"
              style={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                background: typeLabelColor ?? TEXT_WARM,
                flexShrink: 0,
              }}
            />
            {choice.stanceLabel}
          </span>
        )}
        <span
          style={{
            color: GOLD,
            opacity: active ? 0.7 : 0.35,
            transition: 'opacity 0.5s ease',
          }}
        >
          &#9670; {formatEssence(choice.essenceCost)}{' '}
          {/* THR-1706 — say which pool pays. */}
          {choice.payingSphere && choice.essenceCost > 0 ? `${sphereWord(choice.payingSphere)} essence` : 'essence'}
        </span>
        {unaffordable && (
          <span data-testid="choice-unaffordable-reason" style={{ color: TEXT_WARM }}>
            {unaffordableReason(choice)}
          </span>
        )}
        {boostLabel && (
          <span style={{ color: TEXT_GHOST }}>{boostLabel}</span>
        )}
      </div>

      {/* God voice (revealed on select) */}
      {choice.godVoice && (
        <div
          style={{
            fontFamily: 'var(--font-body)',
            fontStyle: 'italic',
            fontSize: 'var(--text-xs)',
            color: GOLD,
            opacity: selected ? 0.5 : 0,
            maxHeight: selected ? 80 : 0,
            overflow: 'hidden',
            marginTop: selected ? 12 : 0,
            paddingTop: selected ? 2 : 0,
            paddingLeft: 12,
            borderLeft: '1px solid rgb(var(--veil-gold-rgb) / 0.15)',
            transition: 'opacity 0.6s ease, max-height 0.6s ease, margin-top 0.6s ease, padding-top 0.6s ease',
            lineHeight: 1.7,
          }}
        >
          &ldquo;{choice.godVoice}&rdquo;
        </div>
      )}
    </button>
  );
}

/**
 * Two display strings reduced to the form that decides whether they say the
 * same thing (THR-1465). Case and surrounding/inner whitespace only — nothing
 * that would make two genuinely different roles collide.
 */
function normalizeForSameWord(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/gu, ' ');
}

// ── CastStrip sub-component (THR-1041) ─────────────────────────────
/**
 * The scene's bound cast, as image + name + role chips.
 *
 * `buildCast` has produced this model since the adapter was written and no
 * component ever read it, so a scene actor the support bundle spawned or reused
 * reached the player only as a name inside prose — a concept with no image, no
 * tooltip and no link, which is the Law 1 violation the composition audit
 * recorded (`Docs/audits/2026-08-08-encounter-composition-audit.md` §3).
 *
 * Shape borrowed from the styleguide-only `CastRail`/`CastTile` prototype: the
 * uppercase section label, the role line under the name, and reduced opacity for
 * the less-present entries. Not the components themselves — those are built on
 * `CastTileData` (attention priorities, relationship lines) which this model has
 * no producer for, so importing them would mean inventing data. A strip rather
 * than that prototype's full-height right rail, because the veil is a single
 * centred prose column with no rail to hang one in.
 */
function CastStrip({
  cast,
  threadTier,
  onSelectAgent,
}: {
  cast: EncounterStageCastModel[];
  threadTier: ThreadTier;
  onSelectAgent?: (agentId: string) => void;
}) {
  if (cast.length === 0) return null;

  return (
    <div
      data-testid="veil-cast-strip"
      // THR-1724 — the right-hand column of the scene, without its "In the
      // scene" heading: placement beside the prose already says it. One entry
      // per line, each still its portrait, tooltip and link (Laws 1, 21).
      style={{ paddingLeft: 16, borderLeft: '1px solid rgb(var(--veil-gold-rgb) / 0.15)' }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {cast.map((member) => {
          // Law 21: the link is live only when there is somewhere to go. An
          // unbound spec has no node, so the chip stays a plain name rather
          // than a control that does nothing when clicked.
          const canSelect = Boolean(member.nodeId && onSelectAgent);
          const rawRoleLine = member.roleLabel ?? member.role;
          // Laws 13/14 (THR-1465): an unbound spec's name falls back to its
          // `spawnName`, which for a generic walk-on *is* its role — so the chip
          // read "Wayside Keeper / Wayside Keeper", the same words twice, one of
          // them dressed as a person's name. When the two lines say the same
          // thing, only the name survives: a duplicate is not a second fact.
          // Compared case- and space-insensitively, because the two strings come
          // from different producers (`spawnName` vs `supportRoleWord`) and a
          // difference in casing alone is still the same word to the player.
          const roleLine = normalizeForSameWord(rawRoleLine) === normalizeForSameWord(member.name)
            ? undefined
            : rawRoleLine;
          // Law 17: the hover *explanation* goes through the Tooltip primitive.
          // `title` survives only as the assistive-tech duplicate of
          // `aria-label`, which the law explicitly permits — the raw-`title`
          // tooltip pattern is what it retires.
          const presence = member.reused
            ? 'Already part of this world before the scene.'
            : 'Drawn into the scene for this encounter.';
          const description = member.walksWith ?? (roleLine ? `${roleLine}. ${presence}` : presence);
          const label = canSelect
            ? `View ${member.name}`
            : roleLine
              ? `${member.name} — ${roleLine}`
              : member.name;

          return (
            <Tooltip key={member.id} label={member.name} desc={description}>
            <button
              type="button"
              className="focus-ring"
              data-testid={`veil-cast-chip-${member.id}`}
              onClick={canSelect ? () => onSelectAgent!(member.nodeId!) : undefined}
              disabled={!canSelect}
              title={label}
              aria-label={label}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                background: 'transparent',
                border: 'none',
                padding: 0,
                cursor: canSelect ? 'pointer' : 'default',
                // Prototype's priority dimming, on the signal this model
                // actually carries: a reused local reads as more present than a
                // walk-on the bundle had to spawn for the scene.
                opacity: member.reused ? 1 : 0.85,
              }}
            >
              <EntityVisual
                size="chip"
                shape="circle"
                entity={{
                  id: member.nodeId ?? member.id,
                  kind: 'agent',
                  name: member.name,
                  knownSrc: member.portraitUrl,
                }}
                style={{ width: 32, height: 32, opacity: ART_OPACITY[threadTier] }}
              />
              <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                <span
                  style={{
                    fontFamily: 'var(--font-body)',
                    fontSize: 'var(--text-xs)',
                    letterSpacing: '0.06em',
                    color: TEXT_WARM,
                    textDecoration: canSelect ? 'underline' : 'none',
                    textUnderlineOffset: 3,
                  }}
                >
                  {member.name}
                </span>
                {roleLine && (
                  <span
                    style={{
                      fontFamily: FONT_PROSE,
                      fontStyle: 'italic',
                      fontSize: 'var(--text-xs)',
                      color: TEXT_WHISPER,
                    }}
                  >
                    {roleLine}
                  </span>
                )}
              </span>
            </button>
            </Tooltip>
          );
        })}
      </div>
    </div>
  );
}

// ── FalloutPreview sub-component (THR-1041) ────────────────────────
/**
 * What the current step puts at risk, read from the step's own success/failure
 * metadata. `buildFalloutPreview` has produced this model unread for as long as
 * `buildCast` has; it belongs immediately above the choices, because it is the
 * stakes half of the decision the player is about to make.
 *
 * Deliberately unquantified — the model carries authored labels, never numbers.
 * A reputation delta rendered as a numeral would be the mechanical readout the
 * veil exists to keep out of the scene (NFP #5).
 */
function FalloutPreview({ fallout }: { fallout: EncounterStageFalloutModel[] }) {
  if (fallout.length === 0) return null;

  return (
    <div
      data-testid="veil-fallout-preview"
      style={{ marginTop: 18, paddingLeft: 16, display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}
    >
      <span
        style={{
          fontFamily: 'var(--font-body)',
          fontSize: 'var(--text-xs)',
          letterSpacing: '0.16em',
          textTransform: 'uppercase',
          color: TEXT_WHISPER,
        }}
      >
        At stake
      </span>
      {fallout.map((entry, index) => (
        // 2026-12-17 — marks on screen, the sentence in the hover (Christian: explanations are tooltips).
        <Tooltip key={`${entry.kind}-${index}`} label={entry.label} desc={entry.hover ?? ''}>
        <span
          data-testid="veil-fallout-entry"
          data-fallout-kind={entry.kind}
          style={{
            fontFamily: FONT_PROSE,
            fontStyle: 'italic',
            fontSize: 'var(--text-xs)',
            // The story chip is the one stake that ends something: the danger colour.
            color: entry.kind === 'story' ? 'var(--negative)' : 'var(--veil-gold-text)',
            letterSpacing: '0.04em',
            border: entry.kind === 'story' ? '1px solid color-mix(in srgb, var(--negative) 40%, transparent)' : '1px solid rgb(var(--veil-gold-rgb) / 0.15)',
            borderRadius: 2,
            padding: '2px 8px',
            ...(entry.kind === 'story' ? { display: 'inline-flex', alignItems: 'center', gap: 6, fontStyle: 'normal', fontWeight: 700 } : {}),
          }}
        >
          {entry.kind === 'story' && entry.quintessenceRatio !== undefined && (
            <StoryMeterMark filled={storyMeterFilled(entry.quintessenceRatio)} color="var(--negative)" />
          )}
          {entry.label}
        </span>
        </Tooltip>
      ))}
    </div>
  );
}

// ── Stage dressing marks (THR-2100) ────────────────────────────────

/**
 * The essence count's carved shape, in place of ◆ (S4.2). Not decorative: it carries the
 * `ui.essence_panel` tooltip, so hovering it explains essence (Law 17) where the ◆
 * explained nothing. The word "essence" stays printed beside it (Law 1).
 *
 * `insideControl`: inside a button the mark is decorative and carries no tooltip — a
 * tooltip trigger is its own tab stop, and a focusable element inside a button is a dead
 * stop that also renames the button for screen readers.
 */
function EssenceMark({ insideControl = false }: { insideControl?: boolean }) {
  const name = stageLabelIcon('encounterEssence');
  if (!name) return null;
  return (
    <span data-stage-label-icon={name} style={{ display: 'inline-flex', verticalAlign: 'middle' }}>
      {insideControl
        ? <Icon name={name} size="chip" decorative />
        : <Icon name={name} size="chip" label="Divine Essence" tooltipId="ui.essence_panel" />}
    </span>
  );
}

/** A reach word's mark beside it (R2): `ReachIcon`, the encounter surface's own reach vocabulary. */
function ReachMark({ label }: { label: string | undefined }) {
  const reach = consequenceReach(label?.toLowerCase());
  if (!reach) return null;
  return (
    <span style={{ display: 'inline-flex', verticalAlign: 'middle', marginRight: 6 }}>
      <ReachIcon reach={reach} size={14} />
    </span>
  );
}

// ── ContextStrip sub-component (THR-636) ───────────────────────────
function ContextStrip({
  header,
  threadTier,
  onSelectAgent,
  onShowOnMap,
  onLeave,
  followState,
  onToggleFollow,
  reachShownElsewhere = false,
  faceShownElsewhere = false,
  belowBlock,
}: {
  header: EncounterStageHeaderModel;
  threadTier: ThreadTier;
  onSelectAgent?: (agentId: string) => void;
  onShowOnMap?: (col: number, row: number) => void;
  /** What "Show on map" does to the veil after panning (THR-1724: minimise on a pending step). */
  onLeave: () => void;
  followState?: FollowDescriptor;
  onToggleFollow?: (agentId: string) => void;
  /**
   * THR-1724 — the nudge stage draws the reach in the title row, so this row's
   * text reach chip stands down (the reach appears exactly once, THR-1478).
   */
  reachShownElsewhere?: boolean;
  /** THR-2100 — the left column draws the subject's face, so the 28px chip stands down (one face). */
  faceShownElsewhere?: boolean;
  /** Anything the marks need beneath them — today, the balance and its legend. */
  belowBlock?: ReactNode;
}) {
  const name = header.agentName ?? header.familyLabel;
  const canSelectAgent = Boolean(header.focalActorId && onSelectAgent);
  // THR-1299 slice 4 — the follow toggle on the encounter's subject. Only a real
  // focal actor can be followed; a family-labelled scene has nobody to follow.
  const canToggleFollow = Boolean(header.focalActorId && followState && onToggleFollow);
  const hasHex = header.hexCol !== undefined && header.hexRow !== undefined;
  const canShowOnMap = hasHex && Boolean(onShowOnMap);
  const hasLocation = Boolean(header.locationLabel) && header.locationLabel !== 'Unknown Location';

  return (
    <div data-testid="encounter-context-block" style={{ marginBottom: 16 }}>
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        flexWrap: 'wrap',
      }}
    >
      {/* Character — portrait + name (clickable to agent detail) */}
      {name && (
        <button
          className="focus-ring"
          onClick={canSelectAgent ? () => onSelectAgent!(header.focalActorId!) : undefined}
          disabled={!canSelectAgent}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            background: 'transparent',
            border: 'none',
            padding: 0,
            cursor: canSelectAgent ? 'pointer' : 'default',
          }}
          aria-label={canSelectAgent ? `View ${name}` : name}
        >
          {/* Character portrait — Entity Visual Header primitive (THR-637) */}
          {!faceShownElsewhere && <EntityVisual
            size="chip"
            shape="circle"
            entity={{
              id: header.focalActorId ?? name,
              kind: 'agent',
              name,
              knownSrc: header.portraitUrl,
            }}
            style={{ width: 28, height: 28, opacity: ART_OPACITY[threadTier] }}
          />}
          <span
            style={{
              fontFamily: 'var(--font-body)',
              fontSize: 'var(--text-xs)',
              letterSpacing: '0.06em',
              color: TEXT_WARM,
              textDecoration: canSelectAgent ? 'underline' : 'none',
              textUnderlineOffset: 3,
            }}
          >
            {name}
          </span>
        </button>
      )}

      {/* THR-1299 slice 4 — follow this mortal from the encounter itself. */}
      {canToggleFollow && (
        <FollowToggle
          descriptor={followState!}
          onToggle={() => onToggleFollow!(header.focalActorId!)}
          surface="encounter_ui"
          compact
          name={name}
        />
      )}

      {/* Reach chip — current step's reach.
          THR-1478: stands down where `inlineMarks` renders. The marks draw the
          reach as the icon-set `ReachIcon` (THR-972's directive), and the whole
          point of the merge was that the reach appears exactly once. */}
      {header.reachLabel && !reachShownElsewhere && (
        <span
          style={{
            fontFamily: FONT_PROSE,
            fontStyle: 'italic',
            fontSize: 'var(--text-xs)',
            color: 'var(--veil-gold-text)',
            letterSpacing: '0.05em',
            border: '1px solid rgb(var(--veil-gold-rgb) / 0.15)',
            borderRadius: 2,
            padding: '2px 8px',
          }}
        >
          <ReachMark label={header.reachLabel} />
          {header.reachLabel}
        </span>
      )}

      {/* Location + "Show on map" camera-focus link */}
      {hasLocation && (
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            fontFamily: FONT_PROSE,
            fontStyle: 'italic',
            fontSize: 'var(--text-xs)',
            color: TEXT_WHISPER,
            letterSpacing: '0.04em',
          }}
        >
          {header.locationLabel}
          {canShowOnMap && (
            <button
              className="focus-ring"
              onClick={() => {
                onShowOnMap!(header.hexCol!, header.hexRow!);
                onLeave();
              }}
              style={{
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                color: GOLD,
                opacity: 0.55,
                fontFamily: FONT_PROSE,
                fontStyle: 'italic',
                fontSize: 'var(--text-xs)',
                letterSpacing: '0.04em',
                padding: 0,
                textDecoration: 'underline',
                textUnderlineOffset: 3,
              }}
            >
              Show on map
            </button>
          )}
        </span>
      )}

    </div>
    {belowBlock}
    </div>
  );
}

// ── StepNavigator sub-component (THR-636) ──────────────────────────
function StepNavigator({
  history,
  currentStepIndex,
  totalSteps,
  replayStepIndex,
  onSelectStep,
  mode = 'live',
}: {
  history: EncounterStageModel['history'];
  currentStepIndex: number;
  totalSteps: number;
  replayStepIndex: number | null;
  onSelectStep?: (index: number | null) => void;
  /**
   * THR-1003 — `resolved` is the aftermath's reading of the same flow: every
   * dot in its outcome colour and the trailing count reading as finished
   * ("all 2 resolved") rather than as a position ("2 of 2").
   *
   * THR-1136 — it no longer implies inert dots. That was THR-1003's *inference*
   * from the aftermath having no replay view, not the rule; the rule is that a
   * control which cannot act must not be drawn, and it is now enforced directly
   * by whether the host passed `onSelectStep`. The aftermath passes one, so its
   * resolved dots open the same replay the live path shows.
   */
  mode?: 'live' | 'resolved';
}) {
  const resolvedMode = mode === 'resolved';
  // THR-1136 §2 — in resolved mode a dot is clickable when the host gave it
  // somewhere to go. Gating on `onSelectStep` rather than on the mode keeps
  // THR-1003's real rule (never offer a control that cannot act) while letting
  // the aftermath, which now renders a replay view, opt in.
  const canSelect = onSelectStep !== undefined;
  // An encounter can end before its last step (early exit, termination), so the
  // aftermath count reports what actually resolved rather than asserting the
  // whole flow ran.
  const resolvedCount = history.filter((step) => step.status === 'resolved').length;

  // THR-1152 — the re-read has to say its own name. THR-1136 §2 shipped the
  // mechanism correctly and shipped no affordance with it: the whole control was
  // a 7px dot beside the italic word "resolved", which on a single-step
  // encounter is one dot and reads as a status bullet. The director — who
  // ordered the feature — played the Bridge aftermath and reported the
  // capability absent. A control only its implementer can find has not shipped.
  //
  // So the dots keep doing the work and a labeled text control announces it in
  // words. It opens the earliest step there is a past for; from there the dots
  // teach themselves, because the player has now seen what they do.
  // Resolved-only in both modes. On the live path the current step's dot is
  // clickable too, but it is the way *back* to the present (`onSelectStep(null)`),
  // not a past to open — counting it would label a one-step-in encounter as
  // having something to re-read when it does not.
  const replayableIndices = history
    .map((step, i) => ({ step, i }))
    .filter(({ step }) => step.status === 'resolved')
    .map(({ i }) => i);
  // THR-1003's rule holds: a control that cannot act is not drawn. Nothing to
  // re-read (no host handler, no finished step) means no invitation to try —
  // and mid-replay `StepReplayView` already owns the one return-shaped control
  // on screen, so offering a second entrance here would be the Law 21 failure
  // the aftermath's exit is suppressed to avoid.
  const replayEntryIndex =
    canSelect && replayStepIndex === null && replayableIndices.length > 0 ? replayableIndices[0] : null;
  const replayLabel = resolvedMode
    ? replayableIndices.length === 1
      ? 're-read this step'
      : 're-read the steps'
    : replayableIndices.length === 1
      ? 're-read the finished step'
      : 're-read the finished steps';
  return (
    <div style={{ display: 'flex', gap: 0, alignItems: 'center', marginBottom: 24 }}>
      {history.map((step, i) => {
        const isCurrent = step.status === 'current';
        const isResolved = step.status === 'resolved';
        const isReplaying = replayStepIndex === i;
        // A resolved ending has no "current" step, so only finalized ones open.
        const clickable = canSelect && (resolvedMode ? isResolved : isResolved || isCurrent);
        const dotColor = isReplaying || isCurrent
          ? GOLD
          : isResolved
            ? (step.outcome ? (OUTCOME_DOT_COLOR[step.outcome] ?? OUTCOME_DOT_FALLBACK) : OUTCOME_DOT_FALLBACK)
            : TEXT_GHOST;
        const size = isCurrent || isReplaying ? 9 : 7;
        // THR-1551 — a fight step names itself ("First exchange"), not "Step N".
        const name = step.stepTitle ?? `Step ${i + 1}`;
        const title = isResolved
          ? `${name} — ${step.outcomeWord ?? 'resolved'}`
          : isCurrent
            ? `${name} — in progress`
            : name;
        return (
          <button
            className="focus-ring"
            // THR-1417 — the index fallback is the second layer, not the fix. The
            // defect was a producer writing `undefined` into a non-optional
            // `stepId` (`buildGateDutyEncounterStageModel`, repaired there); this
            // keeps a future producer's omission from silently costing every dot
            // its identity across re-renders. Both layers are falsified
            // independently — see `stepNavigatorKeys.test.tsx`.
            key={step.stepId ?? `step-${i}`}
            onClick={clickable ? () => onSelectStep?.(isCurrent || isReplaying ? null : i) : undefined}
            disabled={!clickable}
            title={title}
            aria-label={title}
            style={{
              width: STEP_NAV_MIN_HIT_PX,
              height: STEP_NAV_MIN_HIT_PX,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'transparent',
              border: 'none',
              padding: 0,
              cursor: clickable ? 'pointer' : 'default',
            }}
          >
            <span
              style={{
                width: size,
                height: size,
                borderRadius: '50%',
                background: dotColor,
                boxShadow: isReplaying
                  ? '0 0 8px rgb(var(--veil-gold-rgb) / 0.4)'
                  : isCurrent
                    ? '0 0 8px rgb(var(--veil-gold-rgb) / 0.2)'
                    : 'none',
                outline: isReplaying ? '2px solid rgb(var(--veil-gold-rgb) / 0.5)' : 'none',
                outlineOffset: 2,
                opacity: isCurrent && !isReplaying ? 0.7 : 1,
                transition: 'background-color 0.3s ease, box-shadow 0.3s ease, opacity 0.3s ease',
              }}
            />
          </button>
        );
      })}
      <span
        style={{
          fontFamily: FONT_PROSE,
          fontStyle: 'italic',
          fontSize: 'var(--text-xs)',
          color: TEXT_GHOST,
          marginLeft: 8,
          letterSpacing: '0.04em',
        }}
      >
        {resolvedMode
          ? resolvedCount < totalSteps
            ? `${resolvedCount} of ${totalSteps} resolved`
            : totalSteps === 1
              ? 'resolved'
              : `all ${totalSteps} resolved`
          : replayStepIndex !== null
            ? `replaying ${replayStepIndex + 1} of ${totalSteps}`
            : `${currentStepIndex + 1} of ${totalSteps}`}
      </span>
      {/* THR-1152 — the affordance in words. The status span above stays status;
          overloading "resolved" with a second, silent job as a button is what
          produced the unreadable surface in the first place. */}
      {replayEntryIndex !== null && (
        <>
          <span
            aria-hidden="true"
            style={{ color: TEXT_GHOST, marginLeft: 8, fontSize: 'var(--text-xs)', opacity: 0.5 }}
          >
            ·
          </span>
          <button
            className="focus-ring"
            data-testid="step-replay-invitation"
            onClick={() => onSelectStep?.(replayEntryIndex)}
            aria-label={replayLabel}
            style={{
              background: 'transparent',
              border: 'none',
              padding: '4px 0',
              marginLeft: 8,
              fontFamily: FONT_PROSE,
              fontStyle: 'italic',
              fontSize: 'var(--text-xs)',
              letterSpacing: '0.04em',
              color: GOLD,
              // The underline is the point: gold italic beside ghost italic was
              // already the ambiguity the director could not read. A link that
              // looks like a link needs no hover to be found.
              textDecoration: 'underline',
              textDecorationColor: 'rgb(var(--veil-gold-rgb) / 0.35)',
              textUnderlineOffset: 3,
              opacity: 0.75,
              cursor: 'pointer',
              transition: 'opacity 0.2s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.opacity = '1';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.opacity = '0.75';
            }}
          >
            {replayLabel}
          </button>
        </>
      )}
    </div>
  );
}

// ── StepCastLine sub-component (THR-1670) ──────────────────────────
/**
 * The step cast under a step's afterimage: "✦ Casting <Spell>" (the name opens
 * the spell's Power page, Law 4), then the cast line — landed or fizzled — and
 * the backlash line when the price bit. GM narration, words only (Law 21).
 */
function StepCastLine({
  cast,
  onSelectEntity,
}: {
  cast: NonNullable<EncounterStageHistoryModel['cast']>;
  onSelectEntity?: (entityId: string, kind: 'attachment') => void;
}) {
  return (
    <div
      data-testid="step-cast-line"
      data-cast-landed={cast.landed ? 'true' : 'false'}
      style={{
        marginTop: 16,
        paddingTop: 12,
        borderTop: '1px solid rgb(var(--veil-gold-rgb) / 0.15)',
      }}
    >
      <div
        style={{
          fontSize: 'var(--text-xs)',
          color: 'rgb(var(--veil-gold-rgb) / 0.55)',
          letterSpacing: '0.08em',
          textTransform: 'uppercase',
          marginBottom: 6,
        }}
      >
        <StageLabelIcon label="encounterCast" />
        {cast.casterName ? `${cast.casterName} casts ` : 'Casting '}
        {onSelectEntity ? (
          <button
            type="button"
            className="focus-ring"
            data-testid="step-cast-spell-link"
            onClick={() => onSelectEntity(cast.spellNodeId, 'attachment')}
            style={{
              background: 'transparent',
              border: 'none',
              padding: 0,
              font: 'inherit',
              letterSpacing: 'inherit',
              textTransform: 'inherit',
              color: GOLD,
              textDecoration: 'underline',
              textUnderlineOffset: 3,
              cursor: 'pointer',
            }}
          >
            {cast.spellName}
          </button>
        ) : (
          <span style={{ color: GOLD }}>{cast.spellName}</span>
        )}
        {' · '}
        {cast.landed ? 'it lands' : 'it fizzles'}
      </div>
      <p
        style={{
          fontFamily: FONT_PROSE,
          fontStyle: 'italic',
          fontSize: 'var(--text-xs)',
          lineHeight: 1.7,
          color: TEXT_WARM,
          margin: 0,
          maxWidth: PROSE_MEASURE,
        }}
      >
        {cast.prose}
      </p>
      {cast.backlashProse && (
        <p
          data-testid="step-cast-backlash"
          style={{
            fontFamily: FONT_PROSE,
            fontStyle: 'italic',
            fontSize: 'var(--text-xs)',
            lineHeight: 1.7,
            color: 'rgba(220, 100, 60, 0.75)',
            margin: '6px 0 0',
            maxWidth: PROSE_MEASURE,
          }}
        >
          {cast.backlashProse}
        </p>
      )}
    </div>
  );
}

// ── StepReplayView sub-component (THR-636) ─────────────────────────
function StepReplayView({
  entry,
  onReturn,
  onSelectEntity,
}: {
  entry: EncounterStageHistoryModel;
  onReturn: () => void;
  onSelectEntity?: (entityId: string, kind: 'attachment') => void;
}) {
  const prose = entry.replayNarrative || entry.afterimage || '';
  const outcomeColor = entry.outcome ? (OUTCOME_DOT_COLOR[entry.outcome] ?? GOLD) : GOLD;
  return (
    <div>
      {/* Replay header — step label · outcome word · reach */}
      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          gap: 12,
          marginBottom: 14,
          flexWrap: 'wrap',
        }}
      >
        <span
          style={{
            fontFamily: 'var(--font-body)',
            fontSize: 'var(--text-xs)',
            letterSpacing: '0.14em',
            textTransform: 'uppercase',
            color: TEXT_GHOST,
          }}
        >
          {entry.stepLabel}
        </span>
        {entry.outcomeWord && (
          <span
            style={{
              fontFamily: FONT_PROSE,
              fontStyle: 'italic',
              fontSize: 'var(--text-xs)',
              color: outcomeColor,
              letterSpacing: '0.05em',
            }}
          >
            {entry.outcomeWord}
          </span>
        )}
        {entry.reachLabel && (
          <span
            style={{
              fontFamily: FONT_PROSE,
              fontStyle: 'italic',
              fontSize: 'var(--text-xs)',
              color: 'rgb(var(--veil-gold-rgb) / 0.55)',
              border: '1px solid rgb(var(--veil-gold-rgb) / 0.15)',
              borderRadius: 2,
              padding: '1px 7px',
            }}
          >
            <ReachMark label={entry.reachLabel} />
            {entry.reachLabel}
          </span>
        )}
      </div>

      {/* THR-2180 — a good-odds step that missed says so, under its band word */}
      {entry.oddsMissedLine && (
        <p
          data-testid="step-replay-odds-missed"
          style={{
            margin: 0,
            fontFamily: FONT_PROSE,
            fontStyle: 'italic',
            fontSize: 'var(--text-xs)',
            color: TEXT_GHOST,
          }}
        >
          {entry.oddsMissedLine}
        </p>
      )}

      {/* Frozen narrative the player saw at this step's resolution */}
      {prose && (
        <p
          style={{
            fontFamily: FONT_PROSE,
            fontStyle: 'italic',
            fontSize: 'var(--text-xs)',
            lineHeight: 1.85,
            color: TEXT_WARM,
            marginBottom: 14,
            maxWidth: PROSE_MEASURE,
          }}
        >
          {prose}
        </p>
      )}

      {/* Afterimage, if distinct from the narrative */}
      {entry.afterimage && entry.afterimage !== prose && (
        <p
          style={{
            fontFamily: FONT_PROSE,
            fontStyle: 'italic',
            fontSize: 'var(--text-xs)',
            lineHeight: 1.7,
            color: TEXT_WHISPER,
            marginBottom: 14,
            maxWidth: PROSE_MEASURE,
          }}
        >
          {entry.afterimage}
        </p>
      )}

      {/* THR-2187 — what the played cards did, frozen at the roll */}
      {entry.cardLines?.map((line, i) => (
        <p
          key={`card-line-${i}`}
          data-testid="step-replay-card-line"
          style={{
            margin: '0 0 8px 0',
            fontFamily: FONT_PROSE,
            fontStyle: 'italic',
            fontSize: 'var(--text-xs)',
            lineHeight: 1.7,
            color: TEXT_WHISPER,
            maxWidth: PROSE_MEASURE,
          }}
        >
          {line}
        </p>
      ))}

      {/* The god-action taken on this step */}
      {entry.choiceText && (
        <div
          style={{
            fontFamily: 'var(--font-body)',
            fontStyle: 'italic',
            fontSize: 'var(--text-xs)',
            color: GOLD,
            opacity: 0.5,
            marginBottom: 14,
            paddingLeft: 12,
            borderLeft: '1px solid rgb(var(--veil-gold-rgb) / 0.15)',
            lineHeight: 1.7,
          }}
        >
          You whispered: {entry.choiceText}
        </div>
      )}

      {/* THR-1670 — the spell cast on this step */}
      {entry.cast && <StepCastLine cast={entry.cast} onSelectEntity={onSelectEntity} />}

      {/* Complication, if one fired */}
      {entry.complication && (
        <div
          style={{
            marginTop: 8,
            marginBottom: 14,
            paddingTop: 12,
            borderTop: '1px solid rgb(var(--veil-gold-rgb) / 0.15)',
          }}
        >
          <div
            style={{
              fontSize: 'var(--text-xs)',
              color: 'rgb(var(--veil-gold-rgb) / 0.5)',
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              marginBottom: 6,
            }}
          >
            ⊘ {entry.complication.name}
          </div>
          <p
            style={{
              fontFamily: FONT_PROSE,
              fontStyle: 'italic',
              fontSize: 'var(--text-xs)',
              lineHeight: 1.7,
              color: 'rgb(var(--veil-gold-rgb) / 0.7)',
              margin: 0,
              maxWidth: PROSE_MEASURE,
            }}
          >
            {entry.complication.prose}
          </p>
        </div>
      )}

      {/* Return to the present */}
      <button
        className="focus-ring"
        onClick={onReturn}
        style={{
          background: 'transparent',
          border: 'none',
          fontFamily: FONT_PROSE,
          fontStyle: 'italic',
          fontSize: 'var(--text-xs)',
          letterSpacing: '0.06em',
          color: GOLD,
          opacity: 0.6,
          cursor: 'pointer',
          padding: '8px 0',
          marginTop: 8,
        }}
      >
        ← Return to the present
      </button>
    </div>
  );
}
