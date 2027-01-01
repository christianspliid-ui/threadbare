/**
 * StepProseRecord — the replay record for one resolved encounter step (THR-636).
 *
 * Captured at the moment a step resolves (not re-rendered at view time): the
 * `enrichProse` placeholders ({ally}, {artifact}) resolve against live world
 * state, so re-rendering later could show a *different* past than the player
 * experienced. This record freezes the truth so the step navigator can replay
 * exactly what was on screen.
 *
 * Deliberately lives in its own file rather than in unifiedAction.ts (278
 * importers) to keep its blast radius small — same pattern as chapterRecord.ts.
 * It imports one-way from unifiedAction.ts (StepOutcome) and traits.ts (ReachDomain).
 *
 * Field names/shapes are aligned with `ChapterStepRecord` (chapterRecord.ts,
 * THR-603) — the two serve different moments (per-step capture on an *active*
 * encounter here, vs. capture-at-completion for the archive) but reuse the same
 * vocabulary so a resolved step reads identically in either surface.
 */

import type { StepOutcome } from './unifiedAction';
import type { ReachDomain } from './traits';
import type { ForecastTier } from './traces/encounter-traces';

/**
 * Cap on retained step-prose records per action (drop-oldest on overflow).
 * Bounds memory on long/looping encounters; the navigator only ever shows the
 * steps that actually resolved, which is ≤ template step count in practice.
 */
export const STEP_PROSE_HISTORY_MAX = 24;

/**
 * What the god's played cards did to a step's roll: `'turned'` a step that would
 * have failed without them, or `'cost'` a step that would have held.
 */
export type CardSwing = 'turned' | 'cost';

export interface StepProseRecord {
  /** 0-indexed step position, mirrors `UnifiedAction.currentStep`. */
  readonly index: number;
  /** Display label, mirrors the live encounter stage adapter ("Step 2: dominion"). */
  readonly label: string;
  /** Enriched step narrative as the player read it while the step was live. */
  readonly narrativeProse: string;
  /** Enriched resolved-outcome afterimage (may be absent if the template authored none). */
  readonly afterimageProse?: string;
  /** Raw step outcome — band + word derived at render via stepOutcomeToOutcomeBand. */
  readonly outcome: StepOutcome;
  /** Reach domain that was tested on this step. */
  readonly reach: ReachDomain;
  /** The player's own divine intervention on this step, if any. */
  readonly choiceId?: string;
  /** Human-readable label for the god-action taken (rendered as a "you whispered…" beat). */
  readonly choiceText?: string;
  /** Complication prose if a complication fired on this step (THR-20). */
  readonly complicationProse?: string;
  /** Tick the step resolved. */
  readonly tick: number;
  /**
   * THR-2180 — the odds word the step carried when it rolled
   * (`classifyForecastTier(resolutionStats.probability)`). Absent on old saves,
   * no-roll steps and fights that ended before their roll: no odds line shows.
   */
  readonly forecastTier?: ForecastTier;
  /**
   * THR-2187 — what the god's played cards did on this step, frozen at the roll:
   * up to `MAX_CARD_LINES_PER_STEP` lines reading "<card name> — <band line>",
   * enriched, in commit order. Absent when no card was played, when no played
   * card has a line for the band, and on old saves. The Stage and the Ledger
   * both render these strings as-is, so a reread says the same thing.
   */
  readonly cardLines?: readonly string[];
  /**
   * The played cards changed how the step landed, asked of the same roll with
   * the cards taken out (`cardSwingFor`). Absent when no card was played, when
   * the cards changed nothing, and on old saves. Its sentence leads `cardLines`.
   */
  readonly cardSwing?: CardSwing;
  /**
   * The held place whose ground turned this step: it held, and on ground that was not
   * the god's the same roll would have failed (`groundSwingFor`). Its sentence is in `cardLines`.
   */
  readonly groundHeld?: string;
  /**
   * The roll itself, frozen for the fate needle: the d100 (1 to 100), the chance
   * it was rolled against, and that chance without the god's cards when any were
   * played. Absent on old saves, no-roll steps and fights that ended before their roll.
   */
  readonly fate?: StepFateRecord;
}

/** Where fate landed on a step: the d100 against the chance it met. */
export interface StepFateRecord {
  readonly roll: number;
  readonly probability: number;
  readonly cardFreeProbability?: number;
}
