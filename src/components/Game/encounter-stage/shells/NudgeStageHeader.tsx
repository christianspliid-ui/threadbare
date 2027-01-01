/**
 * NudgeStageHeader — THR-1478.
 *
 * The nudge stage's reading, split into the two pieces a host needs to place it:
 * {@link NudgeReadingMarks}, which sits inline in a header row, and
 * {@link NudgeBalance}, which hangs beneath it.
 *
 * **Why it is split.** Director find, 2026-09-12: *"we have redundancy in the
 * interface. please merge these two into one. i think the right placing is above
 * the prose."* The veil's context strip and this stage's test panel were drawing
 * the same portrait and the same reach on opposite sides of the prose. The merge
 * puts one block above the prose — but the portrait, name and location belong to
 * `EncounterVeil`'s `ContextStrip`, not to the nudge stage, so the stage
 * contributes *marks* into that row rather than owning a header of its own.
 *
 * `NudgePhaseShell` renders both pieces itself on the standalone path (the
 * meeting beats, which mount the shell with no context strip above them), so
 * there is one implementation of the reading and two placements of it.
 *
 * **What left the surface.** The objective line (`purposeLine`) — *"remove the
 * objective (hear them out). it is noise."* It survives in the designer view.
 * The `Forecast` label and the difficulty word went the same way, into the marks'
 * accessible names, their tooltips, and the first-contact legend (Laws 11, 12).
 */

import { useCallback, useState } from 'react';
import type { CSSProperties } from 'react';
import { Tooltip } from '../../../shared/Tooltip';
import { ReachIcon } from '../../../icons';
import { Icon } from '../../../shared/Icon';
import { CARD_JOB_DISPLAY } from '../../../../data/nudge-card-display';
import { NUDGE_FLOOR_STAGED_HOVER } from '../../../../data/nudge-stage-content';
import { ReachStanding } from '../../../shared/ReachStanding';
import { OddsPips } from '../../../shared/OddsPips';
import { FORECAST_TIER_COLORS } from '../../../shared/CardFace';
import { ChanceWedge } from '../../../shared/ChanceWedge';
import { getUITooltip } from '../../../../data/ui-content';
import {
  NUDGE_READING_LEGEND_ENTRIES,
  NUDGE_READING_LEGEND_STORE_KEY,
  NUDGE_FORECAST_SHIFT_LINES,
  NUDGE_FORECAST_HOLD_LINES,
  FORECAST_TIER_WORDS,
  NUDGE_LEGEND_FORECAST_SAMPLE_WORD,
  FORECAST_TIER_LADDER,
  NUDGE_FACTOR_KIND_TAGS,
  NUDGE_HEADER_TEST_LABEL,
  NUDGE_ODDS_DIFFICULTY_LINE,
  forecastExactLine,
  FORECAST_TIER_CHANCE_WORDS,
  nudgeHeaderActorShortName,
  SCENE_KEYS_ON_SCREEN,
} from '../../../../data/nudge-stage-content';
import {
  FORECAST_TIER_DOOMED_MAX,
  FORECAST_TIER_PERILOUS_MAX,
  FORECAST_TIER_UNCERTAIN_MAX,
  FORECAST_TIER_FAVORABLE_MAX,
  FORECAST_NEAR_NEXT_TIER_MARGIN,
} from '../../../../data/encounter-experience-constants';
import type { ForecastTier } from '../../../../types/traces/encounter-traces';
import type {
  EncounterStageForecastModel,
  EncounterStageTestPanelModel,
} from '../types';

// ── Tokens (the veil's ceremonial palette — Law 30) ────────────────
const TEXT_WARM = 'var(--veil-text-warm)';
const TEXT_WHISPER = 'var(--veil-text-whisper)';
const FONT_PROSE = 'var(--font-prose)';
const GOLD_DIM = 'rgb(var(--veil-gold-rgb) / 0.4)';

/**
 * Factor-sentence polarity (moved here with the lines themselves).
 *
 * These colour whole sentences, so Law 45 binds both. `against` takes the
 * measured loss-text floor — at 0.7, chosen to sit near the green's 0.75, it
 * painted 3.95:1 against `--veil-void`.
 */
const FACTOR_POLARITY_COLORS: Record<string, string> = {
  for: 'rgb(var(--veil-gain-rgb) / 0.75)',
  against: 'rgb(var(--veil-loss-rgb) / var(--veil-loss-text-alpha))',
  neutral: TEXT_WARM,
};

/** Factor-line pip row (THR-970) — one notch below the card row's default. */
const FACTOR_PIP_SIZE = 10;
const FACTOR_PIP_GAP = 6;

/**
 * Reach chip edge (THR-972). An icon carrying meaning *alone*, with no text
 * label beside it, sizes up — Law 11 cites this value.
 */
export const REACH_ICON_PX = 34;


/** The chance wedge in the scene's title row, and at hand-bar and legend scale. */
const FORECAST_WEDGE_PX = 22;
const FORECAST_WEDGE_COMPACT_PX = 16;

// ── Marks ──────────────────────────────────────────────────────────

export interface NudgeReadingMarksProps {
  testPanel: EncounterStageTestPanelModel;
  /** Forecast with the current selection applied — moves as cards toggle. */
  forecast: EncounterStageForecastModel;
  /** Forecast with nothing selected, for the "was …" read. */
  baseForecast: EncounterStageForecastModel;
  forecastMoved: boolean;
  /** A staged card floors the step; the floor mark is drawn beside the odds. */
  floorStaged?: boolean;
  designerView: boolean;
  /** The acting mortal's name, so the skill word says whose it is. */
  actorName?: string;
}

/** The small caps label that says what the mark after it is. */
const READING_LABEL_STYLE: CSSProperties = {
  fontFamily: 'var(--font-body)',
  fontSize: 'var(--text-xs)',
  letterSpacing: '0.12em',
  textTransform: 'uppercase',
  color: TEXT_WHISPER,
  flexShrink: 0,
};
/** Space between a reading label and its mark, tighter than between two marks. */
const READING_LABEL_GAP_PX = 7;

/** The mark whose width the title row keeps free for the odds' moved mark. */
export const FORECAST_MOVED_SLOT_MARK = '\u25B2';

/**
 * Reach, the mortal's standing in it, the forecast — the title row's marks.
 *
 * THR-1724 (Christian, 2026-10-04): the encounter's title row is its metadata
 * row — title · reach icon · the sheet's reach readout · forecast pill.
 *
 * - **No difficulty mark.** The forecast already weighs difficulty against the
 *   mortal; a separate scale beside it was a second reading of half the same
 *   number. The raw difficulty stays in the designer view and the traces.
 * - **The skill moved here.** "{actor} is {word} in {reach}." was a factor line;
 *   it is now the character sheet's own readout (`ReachStanding`), with that
 *   sentence as its tooltip, so the actor is still named (Law 1).
 * - **The forecast is a word in a coloured pill** on the quest-difficulty ladder
 *   (`--forecast-*-rgb`). The word always shows (Law 31): the hue repeats it.
 */
export function NudgeReadingMarks({
  testPanel,
  forecast,
  baseForecast,
  forecastMoved,
  floorStaged,
  designerView,
  actorName,
}: NudgeReadingMarksProps) {
  const skillOwner = nudgeHeaderActorShortName(actorName);
  return (
    <>
      {/* 2026-12-06 — each mark carries its label: "Tests ★ Star · Kael: Destined"
          and "Odds Fated". Unlabelled, "Star · Destined" beside "Fated" read as
          two verdicts on the same thing. */}
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: READING_LABEL_GAP_PX, flexShrink: 0 }}>
      <span data-testid="nudge-test-label" style={READING_LABEL_STYLE}>{NUDGE_HEADER_TEST_LABEL}</span>
      {/* ── Reach ────────────────────────────────────────────────
          THR-972 directive 2, unchanged: the shared icon set's `ReachIcon` in
          its sphere colour, the name as its accessible name, the `reach.*`
          tooltip behind it. */}
      <Tooltip id={`reach.${testPanel.reach}`}>
        <span
          data-testid="nudge-reach-chip"
          data-reach={testPanel.reach}
          role="img"
          aria-label={testPanel.reachLabel}
          title={testPanel.reachLabel}
          style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}
        >
          <ReachIcon reach={testPanel.reach} size={REACH_ICON_PX} />
        </span>
      </Tooltip>
      </span>

      {/* ── The mortal's standing in the reach (THR-1724) ──────── */}
      {/* THR-1814 — the chip says it is this step's test, not a change: "Eye · Seer"
          then "Gold · Naive" reads as two tests, not as her changing (PC-6). */}
      {testPanel.skill && (
        <Tooltip
          id="ui.step_test"
          desc={`${testPanel.skill.sentence} ${getUITooltip('ui.step_test')?.desc ?? ''}`.trim()}
        >
          <span
            data-testid="nudge-skill-chip"
            aria-label={testPanel.skill.sentence}
            style={{ display: 'inline-flex', alignItems: 'center', flexShrink: 0, cursor: 'help' }}
          >
            <ReachStanding
              reach={testPanel.reach}
              tier={testPanel.skill.tier}
              layout="inline"
              nameTooltip={false}
              wordOwner={skillOwner || undefined}
              nameColor="var(--veil-gold-text)"
              wordColor={TEXT_WARM}
            />
          </span>
        </Tooltip>
      )}
      {designerView && (
        <span style={{ fontSize: 'var(--text-xs)', color: TEXT_WHISPER, fontVariantNumeric: 'var(--figures-tabular)' }}>
          d={testPanel.difficultyValue.toFixed(2)} ({testPanel.difficultyWord})
        </span>
      )}

      {/* ── Forecast ─────────────────────────────────────────────
          The word in its ladder colour, recolouring live as the hand moves it.
          The "your hand lifts/lowers the odds" note sits beside the pill, not beneath it, so the
          row keeps one height whether or not the forecast has moved. THR-1714:
          it names its cause in the present tense — "was Perilous" read as the
          roll having already happened. THR-1791: it names the direction, never
          a tier — the pill is the one odds word on the row. */}
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: READING_LABEL_GAP_PX, flexShrink: 0 }}>
        {/* The chance wedge (Christian, 2026-12-11): the mark on screen, the
            odds word and its chance in the hover. It refills as the hand moves the tier. */}
        {/* 2026-12-26 — the hover says how hard the test itself is: a mortal strong in one
            skill and weak in another showed the same odds on two scenes and nothing said why
            (agent players, round 7: "there must be a hidden difficulty rating"). A word in
            the hover, no second scale on the row (2026-10-04). */}
        <Tooltip
          id={`ui.forecast.${forecast.tier}`}
          desc={[
            forecastExactLine(forecast.probability, baseForecast?.probability),
            testPanel.difficultyWord ? NUDGE_ODDS_DIFFICULTY_LINE(testPanel.difficultyWord, skillOwner) : '',
            getUITooltip(`ui.forecast.${forecast.tier}`)?.desc ?? '',
          ].filter(Boolean).join(' ')}
        >
          <ForecastWedge tier={forecast.tier} word={forecast.word} />
        </Tooltip>
        {/* 2026-12-26 — the wedge counts clean wins. A staged floor card (Soft Landing)
            does not move it, so its own mark stands beside the odds, word in the hover. */}
        {floorStaged && (
          <Tooltip label={CARD_JOB_DISPLAY.floor.label} desc={NUDGE_FLOOR_STAGED_HOVER}>
            <span data-testid="nudge-floor-staged" style={{ display: 'inline-flex', cursor: 'help' }}>
              <Icon name={CARD_JOB_DISPLAY.floor.iconName} size="floor" label={CARD_JOB_DISPLAY.floor.label} />
            </span>
          </Tooltip>
        )}
        {/* Agent round 26: the mark appearing made a title row that just fitted wrap, and the
            whole panel dropped 39 px as a card was picked. Its place is kept while it is absent. */}
        {!forecastMoved && (
          <span
            data-testid="nudge-forecast-moved-slot"
            aria-hidden="true"
            style={{ fontSize: 'var(--text-xs)', whiteSpace: 'nowrap', visibility: 'hidden' }}
          >
            {FORECAST_MOVED_SLOT_MARK}
          </span>
        )}
        {forecastMoved && (() => {
          // 2026-12-26 — the mark alone on the title row, its sentence in the hover (and
          // on the hand bar, where the hand is played). The whole sentence here wrapped
          // the title row and pushed the hand down under the pointer as a card was
          // picked (agent players, round 7: "it moved the next card out from under my click").
          const line = forecastMoveLine(forecastMoveDetail(baseForecast, forecast));
          const mark = line.slice(0, 1);
          return (
            <Tooltip label={line.slice(1).trim()}>
              <span
                data-testid="nudge-forecast-moved"
                style={{ fontSize: 'var(--text-xs)', color: TEXT_WHISPER, whiteSpace: 'nowrap', cursor: 'help' }}
              >
                <span aria-hidden="true">{mark}</span>
                <span className="sr-only">{line.slice(1)}</span>
              </span>
            </Tooltip>
          );
        })()}
      </span>
      {designerView && (
        <span style={{ fontSize: 'var(--text-xs)', color: TEXT_WHISPER, fontVariantNumeric: 'var(--figures-tabular)' }}>
          p={forecast.probability.toFixed(3)}
          {testPanel.purposeLine ? ` · ${testPanel.purposeLine}` : ''}
        </span>
      )}
    </>
  );
}

/**
 * THR-1791 — which way the hand moved the odds, read on the forecast ladder.
 * Called when the tier moved; an unknown tier ranks as `uncertain`
 * (fail-soft), so a malformed pair reads as a lift rather than throwing.
 */
export function forecastShiftDirection(fromTier: string, toTier: string): 'up' | 'down' {
  const rank = (tier: string) => {
    const i = FORECAST_TIER_LADDER.indexOf(tier as (typeof FORECAST_TIER_LADDER)[number]);
    return i < 0 ? FORECAST_TIER_LADDER.indexOf('uncertain') : i;
  };
  return rank(toTier) < rank(fromTier) ? 'down' : 'up';
}

/**
 * THR-1858 — the direction of a move that may stay inside one tier. A tier
 * change decides it on the ladder; inside a tier the raw probabilities decide
 * it. The player still sees one tier word and a direction, never a number.
 */
export function forecastMoveDirection(
  from: Pick<EncounterStageForecastModel, 'tier' | 'probability'>,
  to: Pick<EncounterStageForecastModel, 'tier' | 'probability'>,
): 'up' | 'down' {
  if (from.tier !== to.tier) return forecastShiftDirection(from.tier, to.tier);
  return to.probability < from.probability ? 'down' : 'up';
}

/**
 * THR-1985 — the upper boundary of each rung below Fated, read from the tier
 * constants (never re-typed). Rung `i` spans (MAX[i-1], MAX[i]].
 */
const FORECAST_TIER_UPPER_BOUNDS: readonly number[] = [
  FORECAST_TIER_DOOMED_MAX,
  FORECAST_TIER_PERILOUS_MAX,
  FORECAST_TIER_UNCERTAIN_MAX,
  FORECAST_TIER_FAVORABLE_MAX,
];

/**
 * Float slack on the near-next margin: odds are quantised to hundredths, so an
 * exact-margin distance (0.2 − 0.15) must read the same going up and down.
 */
const FORECAST_NEAR_EPSILON = 1e-9;

export interface ForecastMoveDetail {
  direction: 'up' | 'down';
  /** The tier the move stayed inside; absent when the tier changed. */
  heldTier?: ForecastTier;
  /** The next rung in the move's direction, when the held odds sit within the margin of it. */
  nearNext?: ForecastTier;
}

/**
 * THR-1985 (plan E3) — what a move did, in words: its direction, and when it
 * stayed inside one tier, that the word held — or that it now sits close to
 * the next rung. Pure; an unknown tier reads as a plain direction (fail-soft).
 */
export function forecastMoveDetail(
  from: Pick<EncounterStageForecastModel, 'tier' | 'probability'>,
  to: Pick<EncounterStageForecastModel, 'tier' | 'probability'>,
): ForecastMoveDetail {
  const direction = forecastMoveDirection(from, to);
  if (from.tier !== to.tier) return { direction };
  const rung = FORECAST_TIER_LADDER.indexOf(to.tier as ForecastTier);
  if (rung < 0) return { direction };
  const heldTier = FORECAST_TIER_LADDER[rung];
  const p = to.probability;
  if (direction === 'up' && rung < FORECAST_TIER_UPPER_BOUNDS.length) {
    if (FORECAST_TIER_UPPER_BOUNDS[rung] - p <= FORECAST_NEAR_NEXT_TIER_MARGIN + FORECAST_NEAR_EPSILON) {
      return { direction, heldTier, nearNext: FORECAST_TIER_LADDER[rung + 1] };
    }
  } else if (direction === 'down' && rung > 0) {
    if (p - FORECAST_TIER_UPPER_BOUNDS[rung - 1] <= FORECAST_NEAR_NEXT_TIER_MARGIN + FORECAST_NEAR_EPSILON) {
      return { direction, heldTier, nearNext: FORECAST_TIER_LADDER[rung - 1] };
    }
  }
  return { direction, heldTier };
}

/** The move line: direction, then "— close to {Next}" or "— still {Tier}" when the tier held. */
export function forecastMoveLine(detail: ForecastMoveDetail): string {
  const base = NUDGE_FORECAST_SHIFT_LINES[detail.direction];
  if (detail.nearNext) return base + NUDGE_FORECAST_HOLD_LINES.near.replace('{tier}', FORECAST_TIER_WORDS[detail.nearNext]);
  if (detail.heldTier) return base + NUDGE_FORECAST_HOLD_LINES.held.replace('{tier}', FORECAST_TIER_WORDS[detail.heldTier]);
  return base;
}

/**
 * The odds of a step as a chance wedge: a ring filled as far as the step tends
 * to win, in the tier's ladder colour. The word is spoken (aria-label) and lives
 * in the hover, never drawn. Exported for the hand bar and the legend, which draw
 * the same mark at their own scale.
 */
export function ForecastWedge({
  tier,
  word,
  compact = false,
}: {
  tier: string;
  word: string;
  compact?: boolean;
}) {
  const ink = FORECAST_TIER_COLORS[tier] ?? GOLD_DIM;
  const chance = FORECAST_TIER_CHANCE_WORDS[tier as ForecastTier];
  return (
    <ChanceWedge
      tier={tier}
      word={word}
      color={ink}
      size={compact ? FORECAST_WEDGE_COMPACT_PX : FORECAST_WEDGE_PX}
      testId={compact ? undefined : 'nudge-forecast-pill'}
      label={`Fate's forecast: ${word}${chance ? `, ${chance}` : ''}`}
    />
  );
}

// ── Balance ────────────────────────────────────────────────────────

/**
 * THR-1670 — a factor sentence, with its linked name (if any) as a button that
 * opens the entity's page (Law 4). A link whose text is not in the sentence, or a
 * host with no opener, renders the plain sentence.
 */
function FactorLineText({
  factor,
  onOpenEntity,
}: {
  factor: EncounterStageTestPanelModel['factors'][number];
  onOpenEntity?: (entityId: string, kind: 'attachment') => void;
}) {
  const link = factor.link;
  const at = link ? factor.text.indexOf(link.text) : -1;
  if (!link || at < 0 || !onOpenEntity) return <span>{factor.text}</span>;
  return (
    <span>
      {factor.text.slice(0, at)}
      <button
        type="button"
        className="focus-ring"
        data-testid={`nudge-factor-link-${factor.id}`}
        onClick={() => onOpenEntity(link.entityId, link.kind)}
        style={{
          background: 'transparent',
          border: 'none',
          padding: 0,
          font: 'inherit',
          color: 'inherit',
          fontStyle: 'italic',
          textDecoration: 'underline',
          textUnderlineOffset: 3,
          cursor: 'pointer',
        }}
      >
        {link.text}
      </button>
      {factor.text.slice(at + link.text.length)}
    </span>
  );
}

export interface NudgeBalanceProps {
  testPanel: EncounterStageTestPanelModel;
  /**
   * THR-1670 — opens a named entity a factor line links (the step cast's spell).
   * Absent: the name stays plain text (fail-open, never a dead link).
   */
  onOpenEntity?: (entityId: string, kind: 'attachment') => void;
}

/**
 * The factor sentences, and the legend that names how to read them.
 *
 * **The Balance disposition (THR-1478 item 5).** The per-sentence
 * `ui.nudge_factors` hover is gone. Every line already states its own reading in
 * its colour — green for, red against, unmarked context — so the hover was a
 * rulebook entry attached to content that did not need one, and it fired on
 * every line. The colour vocabulary it was teaching moved to the first-contact
 * legend (Law 12), where a vocabulary belongs; the registry entry itself lives
 * on as that legend item's tooltip, so nothing was deleted from the one tooltip
 * registry (Law 17).
 */
export function NudgeBalance({ testPanel, onOpenEntity }: NudgeBalanceProps) {
  // Law 51 — dismissed once, not once per encounter. Fail-soft (NFP #4):
  // private browsing throws on `localStorage`, and the designed failure is to
  // *show* the legend, because Law 12 prefers noisy over missing.
  const [legendDismissed, setLegendDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(NUDGE_READING_LEGEND_STORE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const dismissLegend = useCallback(() => {
    setLegendDismissed(true);
    try {
      localStorage.setItem(NUDGE_READING_LEGEND_STORE_KEY, 'true');
    } catch {
      // Quota or private browsing — the dismissal still holds for this session.
    }
  }, []);

  const showLegend = SCENE_KEYS_ON_SCREEN && !legendDismissed;
  if (testPanel.factors.length === 0 && !showLegend) return null;

  return (
    <div data-testid="nudge-balance" style={{ marginTop: 8 }}>
      {testPanel.factors.length > 0 && (
        <ul
          style={{
            listStyle: 'none',
            margin: 0,
            padding: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
          }}
        >
          {testPanel.factors.map((factor) => (
            <li
              key={factor.id}
              data-testid={`nudge-factor-${factor.id}`}
              data-factor-polarity={factor.polarity}
              style={{
                fontFamily: FONT_PROSE,
                fontSize: 'var(--text-xs)',
                color: FACTOR_POLARITY_COLORS[factor.polarity] ?? TEXT_WARM,
                display: 'flex',
                alignItems: 'center',
                gap: FACTOR_PIP_GAP,
              }}
            >
              {/* THR-1713 D6 — Law 31: the polarity is a word as well as a
                  colour. Only the tag hovers; the per-line rulebook hover that
                  THR-1478 removed stays removed. Neutral lines carry no tag. */}
              {(factor.polarity === 'for' || factor.polarity === 'against') && (
                <Tooltip id={`ui.nudge_factor.${factor.polarity}`}>
                  <span
                    data-testid={`nudge-factor-kind-${factor.id}`}
                    data-factor-kind={factor.polarity}
                    style={{
                      fontFamily: 'var(--font-body)',
                      fontSize: 'var(--text-xs)',
                      letterSpacing: '0.12em',
                      textTransform: 'uppercase',
                      whiteSpace: 'nowrap',
                      cursor: 'help',
                    }}
                  >
                    {NUDGE_FACTOR_KIND_TAGS[factor.polarity]}
                  </span>
                </Tooltip>
              )}
              <FactorLineText factor={factor} onOpenEntity={onOpenEntity} />
              {/* THR-970 — the magnitude beside the sentence, in the same pip
                  vocabulary the cards use. Polarity stays on the text colour;
                  the pips carry size. An absent delta draws nothing at all (the
                  model's documented contract) rather than an empty row promising
                  a magnitude the line does not have — and OddsPips independently
                  returns null below the vocabulary's epsilon, so a sub-threshold
                  delta is silent too. */}
              {factor.delta !== undefined && (
                <OddsPips
                  value={factor.delta}
                  size={FACTOR_PIP_SIZE}
                  data-testid={`nudge-factor-pips-${factor.id}`}
                />
              )}
            </li>
          ))}
        </ul>
      )}

      {/* ── First-contact legend (Law 12) ───────────────────────
          Three marks arrived on this row at once and none of them spells itself
          out. `CONSEQUENCE_LEGEND_ENTRIES` on the aftermath is the pattern this
          follows: glyph beside noun, each hovering into the same tooltip the
          mark itself uses, dismissed once and remembered (Law 51). */}
      {showLegend && (
        <div
          data-testid="nudge-reading-legend"
          style={{
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
            marginTop: 10,
            fontSize: 'var(--text-xs)',
            // 2026-12-16 — no tracking: spaced out, the key ran to two lines of its own.
            letterSpacing: 'normal',
            color: TEXT_WHISPER,
          }}
        >
          {NUDGE_READING_LEGEND_ENTRIES.map((entry) => (
            <Tooltip key={entry.id} id={entry.tooltipId}>
              <span
                className="focus-ring"
                tabIndex={0}
                data-testid={`nudge-reading-legend-${entry.id}`}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
              >
                <LegendMark id={entry.id} />
                {entry.label}
              </span>
            </Tooltip>
          ))}
          <button
            className="focus-ring"
            type="button"
            data-testid="nudge-reading-legend-dismiss"
            onClick={dismissLegend}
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
  );
}

/**
 * The legend draws the *same* marks the row does, at legend scale — a key whose
 * symbols differ from the surface's is worse than no key at all. `balance` has
 * no single glyph, so it shows the polarity colours it is naming.
 */
function LegendMark({ id }: { id: 'forecast' | 'balance' }) {
  if (id === 'forecast') {
    return (
      <span aria-hidden="true">
        <ForecastWedge tier="uncertain" word={NUDGE_LEGEND_FORECAST_SAMPLE_WORD} compact />
      </span>
    );
  }
  return (
    <span aria-hidden="true" style={{ display: 'inline-flex', gap: 2 }}>
      {(['for', 'against', 'neutral'] as const).map((polarity) => (
        <span
          key={polarity}
          style={{
            width: 6,
            height: 6,
            borderRadius: '50%',
            background: FACTOR_POLARITY_COLORS[polarity],
          }}
        />
      ))}
    </span>
  );
}
