/**
 * Ascendant Bar selectors — pure functions from GameState to view models.
 *
 * All selectors are pure; callers memoize on gameState.worldVersion.
 * No side effects, no React hooks.
 *
 * THR-184: Ascendant Bar
 *
 * THR-1876 (THR-1822 § D16 step 4): moved here from
 * `components/Game/ascendant-bar/selectors.ts`, which now re-exports this module, so the
 * god rail and the god's own page (the `god` rows of the page-layout table) read one
 * set of selectors and cannot disagree.
 */

import type { GameState } from '../../../types/gameState';
import type { AscendantArchetype } from '../../../types/influence';
import type { SphereName } from '../../../types';
import { SPHERE_NAMES, FOUNDATION_SPHERE_NAMES } from '../../../types';
import {
  getQuintessenceRatio,
  getQuintessenceBand,
  type QuintessenceBand,
} from '../../../types/quintessence';
import { getOriginPortraitUrl } from '../../../data/avatar-portrait-assets';
import { UNIFIED_ACTION_TEMPLATES } from '../../../data/unified-action-templates';
import {
  REACH_COPY,
  COVENANT_UPKEEP_COPY,
  COVENANT_SOURCE_COPY,
  SPHERE_COPY,
  ASCENDANT_QUINTESSENCE_STRIP_SHOW_BELOW,
  ESSENCE_TREND_WORDS,
  ESSENCE_CAUSE_PHRASES,
  ESSENCE_FED_LEAD,
  ESSENCE_DRAWN_LEAD,
} from '../../../data/ascendant-bar-content';
import { readEssenceMovement, type EssenceMovementReading, type EssenceMovementRecord } from '../../../engine/essenceMovement';
import { readEssenceRefill, essenceDirection, type EssenceRefillBand } from '../essenceRefill';
import { computeMaxEssence } from '../../../engine/influence';
import {
  ESSENCE_CAP_HOVER,
  ESSENCE_REFILL_UPKEEP_HOVER,
  ESSENCE_REFILL_WORDS,
  ESSENCE_UPKEEP_PAYER_NOUNS,
} from '../../../data/essence-refill-content';
import { BASE_MAX_ESSENCE, MAX_ESSENCE_PER_THREAD } from '../../../data/influence-content';
import { upkeepPayers } from '../../../engine/essenceIncome';
import { countWord } from '../../../engine/aftermathWords';
import { formatEssencePool } from '../../../data/essence-format';
import { heldSources } from '../../../engine/essenceSources';
import { faithLine } from '../../../engine/prayers';
import { resolveToParentLocation } from '../../../engine/sublocationShape';
import { PLACE_ICON } from '../../../data/icons/conceptIcons';
import type { IconName } from '../../../data/icons/iconRegistry';
import { landNameFor } from './landName';
import type { SignaturePathState } from '../../../data/ascendant-bar-content';
import { mandateDeedLine, mandateFillLine } from '../../../data/ascendant-bar-content';
import { mandateTrendOf } from '../../mandateLedger';
import { APOTHEOSIS_THREAD_TIER, measureWinPaths, nearestApotheosisTier, WIN_PATHS_ENABLED, type WinPathId } from '../../winPaths';
import { doomDaysLeft } from '../doomDaysLeft';
import { goalPaceNeededLine, goalPaceOf, WIN_COUNTS_ARE_LIVE, GOAL_PACE_DEFAULT_WAY, GOAL_PACE_STRIP_ENABLED, GOAL_PACE_SWITCH_MARGIN, GOAL_PACE_WORDS, WAYS_SHOW_NO_COUNT_BEFORE_A_GAIN, WIN_PATH_WORDS, winPathGainCauseLine, winPathGainLine } from '../../../data/win-path-content';
import { MANDATE_CHECKPOINT_THRESHOLDS } from '../../../data/game-config';
import { sphereWord } from '../../../data/essence-format';
import type { RaceState } from '../../../types/mandate';
import { raceLever, shownRaceState } from '../../raceForecast';
import { raceWayLeverLine, raceChapterLeverRuns, racePlaceLeverRuns, raceForecastLine, raceRailWord, RACE_LEVER_STAY, type RaceLeverRun } from '../../../data/race-content';
import { DOOM_STAY_ACTIVE_LINE, DOOM_STAY_BUTTON } from '../../../data/doom-stay-content';
import { godsPeopleIds } from '../knowledge';
import { REACH_SIGNATURE_CONTENT_TEMPLATES } from '../../../data/reach-signature-content';
import { getAscendantProgress } from '../../../engine/phaseAscendantProgression';
import {
  getAscendantTierWord,
  getAscendantEchoLine,
} from '../../../data/ascendant-reach-register';
import { classifyTrayTier, type AscendantTrayTier } from '../../../engine/ascendantTray';
import { isActionRevealed } from '../../../engine/actionUnlock';
import type { UnifiedActionTemplate } from '../../../types/unifiedAction';
import { sourceUpkeepAtRank } from '../../../data/essence-sources';
import { TICKS_PER_DAY } from '../../../data/attention-constants';

// ─── Identity view ───────────────────────────────────────────────────────────

export interface AscendantIdentityView {
  divineName: string;
  mortalName: string;
  archetypeTitle: string;
  epithet: string | null;
  portraitSrc: string | null;
  primarySphere: SphereName;
  secondarySphere: SphereName;
}

/**
 * The god's face (THR-2097): its origin portrait, or null. The one portrait read — the rail's
 * identity view and the person page's Your First badge both call it (Law 3).
 */
export function ascendantPortraitSrc(gameState: Pick<GameState, 'ascendantIdentity' | 'coldOpen'>): string | null {
  // The cold open: a god that has not remembered who it was has no face yet.
  if (gameState.coldOpen && !gameState.coldOpen.remembered.origin) return null;
  const id = gameState.ascendantIdentity?.originFragmentId;
  return id ? getOriginPortraitUrl(id) : null;
}

export function selectAscendantIdentityView(
  gameState: GameState,
  archetype: AscendantArchetype,
  avatarName: string,
): AscendantIdentityView {
  const identity = gameState.ascendantIdentity;
  const primary = archetype.sphereAlignment.primary;
  const secondary = archetype.sphereAlignment.secondary;

  const portraitSrc = ascendantPortraitSrc(gameState);

  return {
    divineName: identity?.divineName ?? avatarName,
    mortalName: identity?.mortalName ?? avatarName,
    archetypeTitle: archetype.title,
    epithet: identity ? `${identity.hungerName}` : null,
    portraitSrc,
    primarySphere: primary,
    secondarySphere: secondary,
  };
}

// ─── Quintessence view ────────────────────────────────────────────────────────

export interface QuintessenceView {
  ratio: number;
  band: QuintessenceBand;
  lexiconWord: string;
  /**
   * Whether the identity strip shows it (THR-1713 D8): only once it has fallen
   * below {@link ASCENDANT_QUINTESSENCE_STRIP_SHOW_BELOW}. The sheet ignores this.
   */
  showOnStrip?: boolean;
}

export function selectQuintessenceView(
  gameState: GameState,
): QuintessenceView {
  const ascendantNode = gameState.graph.getNode(gameState.ascendantId);

  if (!ascendantNode) {
    return { ratio: 1.0, band: 'healthy', lexiconWord: 'Absolute', showOnStrip: false };
  }

  const ratio = getQuintessenceRatio(ascendantNode);
  const band = getQuintessenceBand(ascendantNode);

  // Map ratio to lexicon word (same logic as quintessenceToWord)
  const idx = Math.min(9, Math.floor(Math.max(0, Math.min(1, ratio)) * 10));
  const LEXICON = [
    'Fraying', 'Flickering', 'Tenuous', 'Steady', 'Rooted',
    'Resonant', 'Crystalline', 'Radiant', 'Transcendent', 'Absolute',
  ] as const;

  return {
    ratio,
    band,
    lexiconWord: LEXICON[idx],
    showOnStrip: ratio < ASCENDANT_QUINTESSENCE_STRIP_SHOW_BELOW,
  };
}

// ─── Essence rows ─────────────────────────────────────────────────────────────

export interface EssenceRowView {
  sphere: SphereName;
  level: number;
  trend: 'rising' | 'steady' | 'ebbing';
  isPrimary: boolean;
  isSecondary: boolean;
  /**
   * A Foundation sphere that is not one of the god's own (THR-1607). These fold
   * under the *Elder powers* disclosure — elder magic, discovered, not selected.
   */
  isElder: boolean;
  /**
   * The row's hover (THR-1713 D2): the sphere's role, its trend word, and up to
   * two things that fed it and two that drew on it — in words, never rates.
   */
  hoverDesc?: string;
  /**
   * THR-1985 — how fast the pool refills, as a band (a share of the god's total
   * income, never a rate). `upkeep` marks the deepest sphere, which pays thread
   * and source upkeep and carries "pays your upkeep" beside its word. Absent when
   * the ledger read gave no band (fail-soft: the row shows no word).
   */
  refill?: EssenceRowRefill;
  /**
   * THR-2148 (plan E1) — the pool's limit (`computeMaxEssence`), which the bar
   * ends at and the row reads as "53 / 55", and the thread count it is made of.
   * Absent when the cap could not be read (fail-soft: the bar ends at
   * `ESSENCE_BAR_CEILING` and the row shows the balance alone).
   */
  cap?: number;
  threads?: number;
  /**
   * THR-2061 (plan E4) — the sphere's movement record, passed through by
   * reference so the row's ▼ can read the player's own spends between two
   * renders (`playerSpendSince`). Absent ⇒ nothing has moved the pool yet.
   */
  movement?: EssenceMovementRecord;
}

export interface EssenceRowRefill {
  band: EssenceRefillBand;
  upkeep: boolean;
}

/** THR-2148 — the pool's limit and its parts, as the row hover's first sentence. */
export interface EssenceRowCap {
  cap: number;
  threads: number;
}

/** THR-2148 — who pays the god's upkeep (`upkeepPayers`); counts, never amounts. */
export interface EssenceRowUpkeep {
  threads: number;
  sources: number;
}

/**
 * The cap sentence, in its zero-, one- or many-thread form. Figures are whole
 * numbers from the economy's own constants (NFP #1).
 */
export function essenceCapSentence(cap: EssenceRowCap): string {
  const form = cap.threads <= 0 ? ESSENCE_CAP_HOVER.none : cap.threads === 1 ? ESSENCE_CAP_HOVER.one : ESSENCE_CAP_HOVER.many;
  return form
    .replace('{cap}', formatEssencePool(cap.cap))
    .replace('{base}', formatEssencePool(BASE_MAX_ESSENCE))
    .replace('{perThread}', formatEssencePool(MAX_ESSENCE_PER_THREAD));
}

/** One counted payer phrase: "thread", "two threads". */
function payerPhrase(count: number, nouns: { one: string; many: string }, alone: boolean): string {
  if (count === 1) return alone ? nouns.one : `one ${nouns.one}`;
  return `${countWord(count)} ${nouns.many}`;
}

/**
 * The paying row's upkeep sentence, with its payers counted in words. No digit
 * (THR-1426). `null` when nothing pays (before the bond); `undefined` payers
 * (the walk could not be read) give the uncounted form.
 */
export function essenceUpkeepSentence(refillWord: string, payers: EssenceRowUpkeep | undefined): string | null {
  if (!payers) return ESSENCE_REFILL_UPKEEP_HOVER.unknown.replace('{word}', refillWord);
  const groups: Array<[number, { one: string; many: string }]> = [
    [payers.threads, ESSENCE_UPKEEP_PAYER_NOUNS.thread],
    [payers.sources, ESSENCE_UPKEEP_PAYER_NOUNS.source],
  ];
  const present = groups.filter(([n]) => n > 0);
  if (present.length === 0) return null;
  if (present.length === 1 && present[0][0] === 1) {
    return ESSENCE_REFILL_UPKEEP_HOVER.one.replace('{word}', refillWord).replace('{payer}', present[0][1].one);
  }
  const phrase = present.map(([n, nouns]) => payerPhrase(n, nouns, false)).join(' and ');
  return ESSENCE_REFILL_UPKEEP_HOVER.many.replace('{word}', refillWord).replace('{payers}', phrase);
}

/** Join cause phrases as "a" / "a and b". */
function joinPhrases(phrases: readonly string[]): string {
  return phrases.length <= 1 ? (phrases[0] ?? '') : `${phrases.slice(0, -1).join(', ')} and ${phrases[phrases.length - 1]}`;
}

/**
 * The essence row's hover description. Pure; reads the movement record only
 * through `readEssenceMovement`. An absent record reads *Steady* with the role
 * alone (fail-soft — the designed empty state).
 */
export function essenceRowHover(
  sphere: SphereName,
  reading: EssenceMovementReading,
  refill?: EssenceRowRefill,
  cap?: EssenceRowCap,
  upkeep?: EssenceRowUpkeep,
): string {
  const role = SPHERE_COPY[sphere]?.role ?? '';
  // THR-2148 — the hover opens with the pool's limit and what it is made of.
  const capSentence = cap ? essenceCapSentence(cap) : '';
  // THR-1985 — then the refill speed; the deepest sphere's says when and why its
  // upkeep is taken, which is why a full pool sits just under its limit.
  const refillWord = refill ? ESSENCE_REFILL_WORDS[refill.band].row : '';
  const refillSentence = !refill
    ? ''
    : refill.upkeep
      ? (essenceUpkeepSentence(refillWord, upkeep) ?? `${refillWord}.`)
      : `${refillWord}.`;
  const parts = [capSentence, refillSentence, role, `${ESSENCE_TREND_WORDS[reading.trend]}.`];
  if (reading.feeds.length > 0) {
    parts.push(`${ESSENCE_FED_LEAD} ${joinPhrases(reading.feeds.map((c) => ESSENCE_CAUSE_PHRASES[c].fed))}.`);
  }
  if (reading.draws.length > 0) {
    parts.push(`${ESSENCE_DRAWN_LEAD} ${joinPhrases(reading.draws.map((c) => ESSENCE_CAUSE_PHRASES[c].drawn))}.`);
  }
  return parts.filter(Boolean).join(' ');
}

/**
 * The god's essence pools, in a **fixed** order (THR-1607, plan B4).
 *
 * Order: the identity spheres first (primary, then secondary), then every other
 * sphere in canonical `SPHERE_NAMES` order. Never by level — a sort on level made a
 * spend silently reorder the list, which round-1 testers read as the game hiding
 * what it had done. A creation sphere at 0 still hides, as before; the god's own
 * spheres always show.
 */
export function selectEssenceRows(
  gameState: GameState,
  archetype: AscendantArchetype,
): EssenceRowView[] {
  const pool = gameState.essencePool ?? {};
  const primary = archetype.sphereAlignment.primary;
  const secondary = archetype.sphereAlignment.secondary;
  const foundation = new Set<SphereName>(FOUNDATION_SPHERE_NAMES);
  // THR-1985 — one ledger read for every row's refill band.
  const refill = readEssenceRefill(gameState.graph, gameState.ascendantId, gameState.controlEffects, gameState.essencePool).spheres;
  // THR-2061 (E3) — the cap the essence phase clamps to; a full pool reads steady.
  let cap = Infinity;
  // THR-2148 (E1/E2) — the cap's parts and the upkeep payers, read once for every row.
  let rowCap: EssenceRowCap | undefined;
  try {
    cap = computeMaxEssence(gameState.graph, gameState.ascendantId);
    rowCap = { cap, threads: gameState.graph.getOutgoingEdges(gameState.ascendantId, 'thread').length };
  } catch { /* fail-soft: no cap ⇒ never "full", and the row shows the balance alone */ }
  let payers: EssenceRowUpkeep | undefined;
  try { payers = upkeepPayers(gameState.graph, gameState.ascendantId); } catch { /* fail-soft: the uncounted sentence */ }

  const identity: SphereName[] = primary === secondary ? [primary] : [primary, secondary];
  const rest = SPHERE_NAMES.filter((sphere) => !identity.includes(sphere));

  return [...identity, ...rest]
    .filter((sphere) => {
      const val = pool[sphere] ?? 0;
      return val > 0 || sphere === primary || sphere === secondary;
    })
    .map((sphere) => {
      const level = pool[sphere] ?? 0;
      const isPrimary = sphere === primary;
      const isSecondary = sphere === secondary && !isPrimary;
      const movement = gameState.essenceMovement?.[sphere];
      const band = refill[sphere]?.band;
      const rowRefill: EssenceRowRefill | undefined = band ? { band, upkeep: isPrimary } : undefined;
      // THR-2061 (E3) — the arrow follows the refill band, as the row's word
      // does; the movement history keeps only the hover's feeds and draws. The
      // hover's trend word reads the same direction, so the two cannot disagree.
      const trend = essenceDirection(refill[sphere], level, cap);
      const reading: EssenceMovementReading = { ...readEssenceMovement(movement, gameState.tick), trend };
      return {
        sphere,
        level,
        trend,
        isPrimary,
        isSecondary,
        isElder: foundation.has(sphere) && !isPrimary && !isSecondary,
        hoverDesc: essenceRowHover(sphere, reading, rowRefill, rowCap, payers),
        ...(rowCap ? { cap: rowCap.cap, threads: rowCap.threads } : {}),
        ...(rowRefill ? { refill: rowRefill } : {}),
        ...(movement ? { movement } : {}),
      };
    });
}

// ─── Action tray ─────────────────────────────────────────────────────────────

export interface ActionTrayItem {
  template: UnifiedActionTemplate;
  tier: AscendantTrayTier;
  spent: boolean;
  gated: boolean;
}

export interface ActionTrayView {
  core: ActionTrayItem[];
  self: ActionTrayItem[];
  rare: ActionTrayItem[];
  isEmpty: boolean;
}

export function selectActionTray(
  gameState: GameState,
): ActionTrayView {
  const ascendantId = gameState.ascendantId;

  // Filter templates for ascendant-specific innate actions
  const innateTemplates = UNIFIED_ACTION_TEMPLATES.filter(
    (t) =>
      (t.actorAffinities?.length ?? 0) > 0 &&
      t.actorAffinities!.every((a) => a === 'ascendant'),
  );

  // Spent actions: already queued in unifiedActions
  const spentTemplateIds = new Set(
    (gameState.unifiedActions ?? [])
      .filter((a) => a.actorId === ascendantId)
      .map((a) => a.templateId),
  );

  const ctx = { ascendantId, targetNodeId: ascendantId };

  const items: ActionTrayItem[] = innateTemplates.map((template) => ({
    template,
    tier: classifyTrayTier(template, ctx),
    spent: spentTemplateIds.has(template.id),
    gated: false,
  }));

  // THR-501: gate the Self and Rare tiers behind the run's unlock set so the turn-1
  // floor is Core only (Move + Investiture, hardcoded on the bar). The innate self-actions
  // (Meditate, Withdraw, Concentrate, Manifest, …) arrive as earned capabilities via
  // Ascendant Beats — `unlock_action` pushes their ids into `unlockedActionIds`. Core stays
  // always-on. Locked tiers are filtered out entirely (hidden, consistent with the unlock
  // gate on every other action surface), not shown dimmed.
  const core = items.filter((i) => i.tier === 'core');
  const self = items.filter(
    (i) => i.tier === 'self' && isActionRevealed(i.template, gameState.unlockedActionIds),
  );
  const rare = items.filter(
    (i) => i.tier === 'rare' && isActionRevealed(i.template, gameState.unlockedActionIds),
  );

  return { core, self, rare, isEmpty: items.length === 0 };
}

// ─── Mandate row ──────────────────────────────────────────────────────────────

export interface MandateRowView {
  name: string;
  /** The hunger's own words — `def.description` (THR-2154; was the stage description). */
  flavorLine: string;
  /** Mortals bound to the god: the First plus every threaded mortal, avatars excluded (THR-2154). */
  boundCount: number;
  /** "Rises when you spend Life or Spirit essence on Aldric's chapters, or on places." (THR-2154, THR-2236) */
  fillLine: string;
  progress: number;           // 0–1
  /**
   * How full the nearest way to win is, 0–1: the most-filled of the spheres and every
   * win path, since the Mandate is won by whichever fills first. Shown as a percent on
   * the rail (agent players, round 4: "no distance to the goal").
   */
  nearest: number;
  stage: string;
  trend: 'rising' | 'steady' | 'ebbing';
  /**
   * THR-2208 — the last deeds of bound mortals that raised the Mandate, newest first,
   * as the lines the player reads ("Kael's deed raised your Mandate in Mind."). Empty
   * until a deed credits. Never a number.
   */
  recentDeedLines: string[];
  /**
   * THR-2252 — which clock lands first at this pace, while the race is shown; `null`
   * while it is hidden (the surfaces keep today's text). Never a number (Law 13).
   */
  race: RaceView | null;
  /**
   * Build twenty-four — every way to win: stories, places, the aspect, then the spheres. The
   * Mandate is won by whichever fills first. A mark, a bar and a count per path.
   */
  paths: WinPathView[];
  /** The newest move of any way, as its notice read: "Legend 3/15. Kael won The Page's Errand." */
  lastGainLine: string | null;
}

/** One way to win, as the Mandate block shows it. */
export interface WinPathView {
  id: WinPathId;
  name: string;
  /** What counts, for the hover. */
  counts: string;
  progress: number;
  /** The path is the one this god's Mandate was won by. */
  won: boolean;
  /** The way's own mark. */
  icon: IconName;
  /** What adds one and what does not, for the mark's hover. */
  rule: string;
  /** The number beside the mark: "2/15", "8%", or the nearest thread tier "2/4". */
  reading: string;
  /** How full to draw its bar (0–1). The Apotheosis draws the nearest thread tier. */
  barFill: number;
  /** "13 more stories to win." / "Nearest: Kael, thread tier 2 of 4." Empty when won. */
  needs: string;
  /** The way furthest along (never more than one). */
  lead: boolean;
  /** Its last moves, newest first: "3/15 · Kael won The Page's Errand". */
  gains: string[];
  /** What a counted way still lacks (stories, places); null for a way that fills by degrees. */
  left: number | null;
}

/** The mark for each way to win (the symbol page's "Ways to win" row). */
export const WIN_PATH_ICON: Readonly<Record<WinPathId, IconName>> = {
  legend: 'way-legend',
  dominion: 'claim',
  apotheosis: 'aspect',
  spheres: 'way-remembrance',
};
/** Gains shown under one way in the Mandate window. */
export const WIN_PATH_GAINS_SHOWN_PER_WAY = 3;

/** THR-2252 — the shown race reading, in words. */
export interface RaceView {
  state: Exclude<RaceState, 'hidden'>;
  /** "At this pace, Doom ends the age before your Mandate is fulfilled." */
  sentence: string;
  /** The folded rail row's word: "Lands first" / "Doom lands first" / "Close finish". */
  word: string;
}

/**
 * THR-2252 — the one move, in words (plan decision 4). A chapter names the Mandate sphere
 * furthest from its target and a mortal bound to the god; Stay offers THR-2240's button
 * until it is held, then THR-2240's held line with no button.
 */
export type RaceLeverView =
  | { kind: 'chapter'; runs: RaceLeverRun[]; line: string; mortalId: string; sphere: SphereName }
  /** THR-2254 — tend the god's strongest place in the short sphere (an `EntityLink`, Law 21). */
  | { kind: 'place'; runs: RaceLeverRun[]; line: string; placeId: string; sphere: SphereName }
  /** A counted way leads: the act that adds one to it. */
  | { kind: 'way'; way: 'legend' | 'dominion'; line: string; mortalId: string | null }
  | { kind: 'stay'; line: string; button?: string };

/** THR-2252 — the shown race as words, or `null` while hidden or unreadable (fail-soft). */
export function selectRaceView(gameState: Pick<GameState, 'mandateState'>): RaceView | null {
  const state = shownRaceState(gameState.mandateState?.raceWatch);
  if (state === 'hidden') return null;
  const sentence = raceForecastLine(state);
  const word = raceRailWord(state);
  if (!sentence || !word) return null;
  return { state, sentence, word };
}

/** THR-2252 — the lever for the shown race state, or `null` (none offered, or unreadable). */
export function selectRaceLever(gameState: GameState): RaceLeverView | null {
  try {
    const shown = shownRaceState(gameState.mandateState?.raceWatch);
    const lever = raceLever(shown, gameState);
    if (!lever) return null;
    if (lever.kind === 'stay') {
      return lever.held ? { kind: 'stay', line: DOOM_STAY_ACTIVE_LINE } : { kind: 'stay', line: RACE_LEVER_STAY, button: DOOM_STAY_BUTTON };
    }
    if (lever.kind === 'legend' || lever.kind === 'dominion') {
      const mortalId = lever.kind === 'legend' ? lever.mortalId : null;
      let held: string | undefined;
      try { held = mortalId ? gameState.graph.getNode(mortalId)?.name : undefined; } catch { held = undefined; }
      return { kind: 'way', way: lever.kind, line: raceWayLeverLine(lever.kind, held), mortalId };
    }
    if (lever.kind === 'place') {
      let placeName: string | undefined;
      try { placeName = gameState.graph.getNode(lever.placeId)?.name; } catch { placeName = undefined; }
      const placeRuns = racePlaceLeverRuns(sphereWord(lever.sphere), placeName);
      return { kind: 'place', runs: placeRuns, line: placeRuns.map(r => r.text).join(''), placeId: lever.placeId, sphere: lever.sphere };
    }
    let name: string | undefined;
    try { name = gameState.graph.getNode(lever.mortalId)?.name; } catch { name = undefined; }
    const runs = raceChapterLeverRuns(sphereWord(lever.sphere), name);
    return { kind: 'chapter', runs, line: runs.map(r => r.text).join(''), mortalId: lever.mortalId, sphere: lever.sphere };
  } catch {
    return null;
  }
}

/**
 * Does any card a god can cast carry this sphere (THR-2081)? Same filter as the
 * Mandate census: an essence price, `ascendant` among its actors, `sphereAffinity`
 * equal to the sphere. False for energy until THR-2086 lands, which is when the
 * Mandate detail says that half rises only through the god's bond with the land.
 */
export function sphereHasAscendantCard(
  sphere: SphereName,
  templates: ReadonlyArray<{ essenceCost?: number; actorAffinities?: readonly string[]; sphereAffinity?: SphereName }> = UNIFIED_ACTION_TEMPLATES,
): boolean {
  return templates.some(t =>
    (t.essenceCost ?? 0) > 0 &&
    (t.actorAffinities ?? []).includes('ascendant') &&
    t.sphereAffinity === sphere);
}

/**
 * THR-2154: the mortals bound to the god — `godsPeopleIds` (the First plus every
 * threaded mortal, and the avatar) minus the avatar(s). Fail-soft: a graph read
 * that throws counts nobody.
 */
export function countBoundMortals(gameState: Pick<GameState, 'graph' | 'ascendantId'>): number {
  return boundMortalNames(gameState).length;
}

/**
 * THR-2236: the names of the living mortals bound to the god (same set `countBoundMortals`
 * counts), so the Mandate's fill line can name the one mortal whose chapters raise it.
 * A nameless node yields ''. Fail-soft: a graph read that throws names nobody.
 */
export function boundMortalNames(gameState: Pick<GameState, 'graph' | 'ascendantId'>): string[] {
  try {
    const { graph, ascendantId } = gameState;
    if (!graph || !ascendantId) return [];
    const people = godsPeopleIds(gameState);
    for (const e of graph.getIncomingEdges(ascendantId, 'avatar_of')) people.delete(e.source);
    people.delete(ascendantId);
    // A `thread` edge may also target an artifact or a place (Beat 2 threads a relic,
    // ascendantBeatSeeding.ts) — only actor nodes are mortals bound to the god. The dead
    // keep their thread edge (markMortalDead 'retain', and an Aspect echo), but make no
    // more scenes, so they are not counted.
    const names: string[] = [];
    for (const id of people) {
      const node = graph.getNode(id);
      if (node?.type !== 'actor') continue;
      const p = node.properties;
      if (p.deceased === true || p.status === 'dead' || p.deceasedTick != null) continue;
      names.push(typeof node.name === 'string' ? node.name : '');
    }
    return names;
  } catch {
    return [];
  }
}

export function selectMandateRow(gameState: GameState): MandateRowView | null {
  const { mandateDefinition: def, mandateState: state } = gameState;
  if (!def || !state) return null;

  const currentStageIdx = ['setup', 'escalation', 'culmination'].indexOf(state.currentStage);
  const progress = state.progress ?? 0;

  // THR-2208 — the word reads the ledger's last three days (`recentLedgerDelta` over
  // `MANDATE_TREND_WINDOW_TICKS`, THR-2236), not the
  // cumulative 2%-of-the-world gate it used to, which read "Holding" for most of a run.
  const trend = mandateTrendOf(state.recentLedgerDelta);
  const recentDeedLines = (state.recentDeeds ?? []).map(d =>
    mandateDeedLine(d.actorName, sphereWord(d.sphere), d.points));

  const STAGE_LABELS = ['I', 'II', 'III'] as const;

  // THR-2154: the rail leads with the hunger's words; the stage description stays in the
  // Mandate detail's stage list. The fill line says whose deeds count (THR-2081 Decision 2).
  // THR-2236: the line names the act that raises it — spend in its spheres on a bound
  // mortal's chapter, or on a place — and, with one mortal bound, names that mortal.
  const boundNames = boundMortalNames(gameState);
  const boundCount = boundNames.length;
  const sphereWords = [def.primarySphere, def.secondarySphere]
    .filter((s): s is SphereName => !!s)
    .map(sphereWord);

  const paths = selectWinPaths(gameState, progress);
  return {
    name: def.name,
    flavorLine: def.description,
    boundCount,
    fillLine: mandateFillLine(boundCount, countWord(boundCount), sphereWords, boundNames[0]),
    progress,
    nearest: nearestWinFill(progress, paths),
    stage: STAGE_LABELS[currentStageIdx] ?? 'I',
    trend,
    recentDeedLines,
    race: selectRaceView(gameState),
    paths,
    lastGainLine: state.recentGains?.[0] ? winPathGainLine(state.recentGains[0]) : null,
  };
}

/** The goal beside the Doom: one way, its count, and its bar against the Doom's on one scale. */
export interface GoalPaceView {
  id: WinPathId;
  name: string;
  icon: IconName;
  reading: string;
  /** The way's fill, 0 to 1. */
  fill: number;
  /** The Doom's fill, 0 to 1. */
  doom: number;
  pace: 'ahead' | 'behind' | 'won';
  /** Where the omens are judged, as shares of the bar (the last, at 1, is the bar's end). */
  marks: readonly number[];
  hoverLabel: string;
  hover: string;
}

/**
 * `GOAL_PACE_DEFAULT_WAY`, until another way is further along by `GOAL_PACE_SWITCH_MARGIN`
 * (by fill, never the forecast's `leadWay`, which flips between "lands first" and "fullest").
 */
export function selectGoalPace(gameState: GameState): GoalPaceView | null {
  if (!GOAL_PACE_STRIP_ENABLED) return null;
  try {
    const st = gameState.mandateState;
    if (!st || !gameState.mandateDefinition) return null;
    const paths = selectWinPaths(gameState, st.progress ?? 0);
    if (paths.length === 0) return null;
    const won = paths.find(p => p.won);
    const fullest = paths.reduce((best, p) => (p.progress > best.progress ? p : best), paths[0]);
    // Stories are what every god does, so their way holds the strip until another is clearly
    // further along: one claimed place (1/12) must not rename the goal on day 2.
    const usual = paths.find(p => p.id === GOAL_PACE_DEFAULT_WAY) ?? fullest;
    const doom = Math.max(0, Math.min(1, gameState.doomClock?.progress ?? 0));
    // The way shown changes only on the margin: a count that swapped ways with every claimed
    // place was distrusted (agent round 19, "3/18 then 3/12"). The verdict is the fullest way's.
    const way = won ?? (fullest.progress >= usual.progress + GOAL_PACE_SWITCH_MARGIN ? fullest : usual);
    const fill = won ? 1 : way.progress;
    // The omen's own comparison: the fullest way at least as full as the Doom holds it.
    const pace: GoalPaceView['pace'] = won || st.completed ? 'won' : goalPaceOf([fullest.progress], doom);
    const days = doomDaysLeft(gameState.doomClock, st.raceWatch, gameState.tick, 1);
    const paceNeeded = pace === 'won' ? '' : goalPaceNeededLine(way.left, days);
    return {
      id: way.id, name: way.name, icon: way.icon,
      reading: way.reading || `${Math.round(way.progress * 100)}%`,
      fill, doom, pace,
      marks: MANDATE_CHECKPOINT_THRESHOLDS.filter(t => t < 1),
      hoverLabel: way.name,
      hover: [GOAL_PACE_WORDS.oneOfFour, way.counts, way.needs, paceNeeded, pace === 'won' ? '' : GOAL_PACE_WORDS.goal, GOAL_PACE_WORDS[pace], pace === 'won' ? '' : GOAL_PACE_WORDS.omens].filter(Boolean).join(' '),
    };
  } catch {
    return null; // Fail-soft: the Doom bar stands alone.
  }
}

/** The most-filled way to win, clamped to 0–1 (non-finite reads as 0). Pure. */
export function nearestWinFill(progress: number, paths: readonly Pick<WinPathView, 'progress'>[]): number {
  const fills = [progress, ...paths.map(p => p.progress)].filter(n => Number.isFinite(n));
  return Math.max(0, Math.min(1, fills.length > 0 ? Math.max(...fills) : 0));
}

/** Build twenty-four — the ways to win: the mortal-judged paths, then the spheres (the Mandate's own fill). */
export function selectWinPaths(gameState: GameState, sphereProgress: number): WinPathView[] {
  if (!WIN_PATHS_ENABLED) return [];
  const st = gameState.mandateState;
  // Measured now, not as the Mandate phase last stored it: while the clock stands on a
  // story's ending the stored count lagged the aftermath's "Legend 4/18" (agent rounds 18, 19).
  let mortal = st?.winPaths ?? [];
  try {
    if (WIN_COUNTS_ARE_LIVE || !st?.winPaths) mortal = measureWinPaths(gameState);
  } catch { /* fail-soft: the stored reading stands */ }
  const wonBy = st?.wonByPath;
  const sphereWon = !!st?.completed && !wonBy;
  const clamp = (n: number): number => (Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0);
  const rows: Array<{ id: WinPathId; progress: number; won: boolean; current?: number; target?: number }> = [
    ...mortal.map(p => ({ id: p.id, progress: clamp(p.progress), won: wonBy === p.id, current: p.current, target: p.target })),
    { id: 'spheres' as WinPathId, progress: clamp(sphereProgress), won: sphereWon },
  ];
  // The way furthest along; nothing leads while every way is empty.
  const top = rows.reduce((best, r) => (r.progress > best.progress ? r : best), rows[0]);
  // While the forecast shows, the way it was read from leads, so the amber count, the
  // forecast in its hover and the advice line all speak of the same way.
  const raceShown = shownRaceState(st?.raceWatch) !== 'hidden';
  const forecastWay = raceShown ? st?.raceWatch?.leadWay : undefined;
  const leadId = forecastWay ?? (top && top.progress > 0 ? top.id : null);
  let nearest: { tier: number; mortalId: string | null } = { tier: 0, mortalId: null };
  let nearestName = '';
  try {
    nearest = nearestApotheosisTier(gameState);
    nearestName = nearest.mortalId ? gameState.graph.getNode(nearest.mortalId)?.name ?? '' : '';
  } catch { /* fail-soft: nobody is near */ }
  return rows.map((p) => {
    let reading = `${Math.round(p.progress * 100)}%`;
    let barFill = p.progress;
    let needs = '';
    let lacks: number | null = null;
    if (p.id === 'legend' || p.id === 'dominion') {
      const current = p.current ?? 0;
      const target = p.target ?? 0;
      reading = `${current}/${target}`;
      const left = Math.max(0, target - current);
      lacks = left;
      needs = p.won || left === 0 ? '' : WIN_PATH_WORDS.needs(left, WIN_PATH_WORDS.unit[p.id](left));
    } else if (p.id === 'apotheosis') {
      if (p.won || p.progress >= 1) {
        reading = `${p.current ?? 1}/${p.target ?? 1}`;
      } else {
        // A thread tier is not a share of the win: tier 3 of 4 on day 4 read "nearly won"
        // while an offer and a won story still stood between (design read, 2026-12-31).
        reading = WAYS_SHOW_NO_COUNT_BEFORE_A_GAIN ? '' : `${nearest.tier}/${APOTHEOSIS_THREAD_TIER}`;
        barFill = WAYS_SHOW_NO_COUNT_BEFORE_A_GAIN ? 0 : clamp(nearest.tier / APOTHEOSIS_THREAD_TIER);
        needs = nearest.mortalId
          ? WIN_PATH_WORDS.nearestTier(nearestName || 'a held mortal', nearest.tier, APOTHEOSIS_THREAD_TIER)
          : WIN_PATH_WORDS.noneHeld;
      }
    }
    if (WAYS_SHOW_NO_COUNT_BEFORE_A_GAIN && !p.won && Math.round(p.progress * 100) <= 0 && p.id !== leadId && p.id !== GOAL_PACE_DEFAULT_WAY) reading = '';
    const gains = (st?.recentGains ?? [])
      .filter(g => g.path === p.id)
      .slice(0, WIN_PATH_GAINS_SHOWN_PER_WAY)
      .map(g => `${g.current}/${g.target} · ${winPathGainCauseLine(g)}`);
    return {
      id: p.id, progress: p.progress, won: p.won, left: lacks,
      name: WIN_PATH_WORDS.name[p.id], counts: WIN_PATH_WORDS.counts[p.id], rule: WIN_PATH_WORDS.rule[p.id],
      icon: WIN_PATH_ICON[p.id], reading, barFill, needs, lead: p.id === leadId, gains,
    };
  });
}

// ─── Reaches — the two permanent domains + current depth (THR-613 §5.D) ───────

export interface ReachRowView {
  reach: string;
  /** Authored display name, e.g. "Iron". */
  label: string;
  /** Tooltip body — what this reach is. */
  body: string;
  /**
   * God-scale tier word from `ASCENDANT_REACH_REGISTER`, e.g. "Load-Bearing" (THR-869).
   * Never a number, and never a mortal capability word — the god is not "Trained".
   */
  tierWord: string;
  /** Mortal-past echo line for this reach — the sheet renders it as row body. */
  echoLine: string;
  rank: 'primary' | 'secondary';
  /** A Deepening beat is queued for this reach — the tier-up is waiting to be entered. */
  pendingDeepening: boolean;
}

/**
 * The ascendant's two permanent reaches and how deep the god currently runs in each.
 *
 * Reads the engine's `getAscendantProgress` rather than recomputing capability here, so
 * the bar shows the same tier the Deepening beat fires on — one source of truth (the
 * tier the player reads and the tier the beat trips on cannot drift apart).
 *
 * Fail-soft (NFP #4): returns [] when there is no ascendant or the progression state is
 * unreadable; the caller renders `REACH_EMPTY_COPY` rather than throwing.
 */
export function selectReachRows(gameState: GameState): ReachRowView[] {
  const progress = getAscendantProgress(gameState);
  if (!progress) return [];
  return progress.reaches.map((r) => {
    const copy = REACH_COPY[r.reach];
    // Fail-soft (NFP #4): if capability/tier come back non-finite (e.g. a malformed
    // trait edge upstream), fall back to the lowest tier word rather than rendering
    // "NaN" or an empty slot. Defence in depth alongside the computeRawScore guard.
    const safeTier = Number.isFinite(r.tier) ? r.tier : 1;
    return {
      reach: r.reach,
      label: copy?.label ?? r.reach,
      body: copy?.body ?? '',
      tierWord: getAscendantTierWord(r.reach, safeTier),
      echoLine: getAscendantEchoLine(r.reach),
      rank: r.isPrimary ? 'primary' : 'secondary',
      pendingDeepening: r.pendingDeepening,
    };
  });
}

// ─── Reach-signature paths — the three-state legibility surface (THR-613 §5.B) ─

export interface SignaturePathView {
  reach: string;
  /** Authored reach display name, e.g. "Iron". */
  reachLabel: string;
  /** The signature's display name, e.g. "Warhost". */
  name: string;
  /** The signature's spell/title name, e.g. "The Call to Arms". Null if unauthored. */
  spellName: string | null;
  state: SignaturePathState;
  /** True for the god's primary reach (rank 0 in the domain ordering). */
  isPrimary: boolean;
}

/**
 * The eight reach signatures partitioned into the three legible states (plan §5.B):
 * available / acquirable (both in the god's permanent domains) and
 * locked-this-incarnation (a signature of a reach the god did not take).
 *
 * The god's domains come from `getAscendantProgress` — the same read the Reaches
 * readout and the Deepening beat use, so the three surfaces cannot drift on what
 * counts as "your reach". Earned-ness comes from `unlockedActionIds` (a signature
 * is granted by its reach's acquisition beat → its id lands in the unlock set).
 *
 * Ordering: your paths first (primary reach first, then secondary), then the
 * not-this-incarnation paths alphabetically by reach label — a stable, deterministic
 * layout independent of the template declaration order.
 *
 * Pure; memoize on worldVersion. Fail-soft (NFP #4): returns [] when there is no
 * ascendant / progression is unreadable, so the caller renders SIGNATURE_EMPTY_COPY
 * rather than throwing.
 */
export function selectSignaturePaths(gameState: GameState): SignaturePathView[] {
  const progress = getAscendantProgress(gameState);
  if (!progress) return [];

  // reach → rank within the god's domains (0 = primary). Absent ⇒ not a domain.
  const domainRank = new Map<string, number>();
  progress.reaches.forEach((r, i) => domainRank.set(r.reach, i));
  const unlocked = new Set(gameState.unlockedActionIds ?? []);

  const views: SignaturePathView[] = REACH_SIGNATURE_CONTENT_TEMPLATES.map((tmpl) => {
    const reach = tmpl.reach as string;
    const rank = domainRank.get(reach);
    const inDomain = rank !== undefined;
    const state: SignaturePathState = !inDomain
      ? 'locked_incarnation'
      : unlocked.has(tmpl.id)
        ? 'available'
        : 'acquirable';
    return {
      reach,
      reachLabel: REACH_COPY[reach]?.label ?? reach,
      name: tmpl.name,
      spellName: tmpl.spellName ?? null,
      state,
      isPrimary: rank === 0,
    };
  });

  return views.sort((a, b) => {
    const aYours = a.state !== 'locked_incarnation';
    const bYours = b.state !== 'locked_incarnation';
    if (aYours !== bYours) return aYours ? -1 : 1;
    if (aYours) {
      // Both yours: preserve domain rank (primary first).
      return (domainRank.get(a.reach) ?? 0) - (domainRank.get(b.reach) ?? 0);
    }
    // Both locked: alphabetical by reach label for a stable layout.
    return a.reachLabel.localeCompare(b.reachLabel);
  });
}

// ─── Covenants — the god's sustained controls (THR-613 §5.A) ───────────────────

export interface CovenantRowView {
  effectId: string;
  /** The covenant's ongoing prose — what the god is holding (narrativeTemplates.active). */
  title: string;
  /** Where it's held — the resolved target node name, else the land at its hex. */
  target: string;
  /** Plain-register upkeep phrase (cost / income / free). Never a raw float. */
  upkeepLine: string;
  /** A rival is contesting this covenant (a contestation encounter is live). */
  contested: boolean;
  /** THR-1747: a sustained control, or a controlled essence source. */
  kind: 'control' | 'source';
  /** THR-1747: whether the row offers Release (controls yes, sources no). */
  releasable: boolean;
}

/**
 * The god's active sustained controls, one row per covenant (plan §5.A). Reads the
 * live `controlEffects`, keeps only the ascendant's own active ones, and hides any
 * the player has already queued for release this tick (optimistic — the row leaves
 * the panel the instant Release is pressed, before phaseControlEffects consumes it).
 *
 * Prose-first: the upkeep reads as a phrase, and the per-tick cost/income floats are
 * never surfaced. Pure; memoize on worldVersion. Fail-soft (NFP #4): missing target
 * node → falls back to the land's name (the naming rule) rather than throwing.
 */
export function selectCovenantRows(gameState: GameState): CovenantRowView[] {
  const effects = gameState.controlEffects ?? [];
  const ownerId = gameState.ascendantId;
  const releasing = new Set(gameState.pendingControlReleases ?? []);

  const controlRows: CovenantRowView[] = effects
    .filter((e) => e.active && e.ownerId === ownerId && !releasing.has(e.effectId))
    .map((e) => {
      const targetNode = e.targetNodeId ? gameState.graph.getNode(e.targetNodeId) : null;
      // THR-1876: a land is named by the one naming rule, never by its raw coordinates.
      const target = targetNode?.name ?? landNameFor(gameState, e.targetHexCol, e.targetHexRow);
      const hasCost = Object.values(e.perTickCost).some((v) => (v ?? 0) > 0);
      const hasIncome = e.perTickIncome
        ? Object.values(e.perTickIncome).some((v) => (v ?? 0) > 0)
        : false;
      const upkeepLine =
        hasCost ? COVENANT_UPKEEP_COPY.cost
        : hasIncome ? COVENANT_UPKEEP_COPY.income
        : COVENANT_UPKEEP_COPY.free;
      return {
        effectId: e.effectId,
        title: e.narrativeTemplates.active,
        target,
        upkeepLine,
        contested: !!e.encounterNodeId,
        kind: 'control' as const,
        releasable: true,
      };
    });

  // THR-1747: controlled essence sources join the list after the controls — the god
  // pays to keep them (`chargeSourceUpkeep`), so they belong among its holdings. Same
  // walk as the charge (`heldSources`, home seat excluded; a desecrated source is listed
  // but owes nothing, and says so). No Release.
  const sourceRows: CovenantRowView[] = [];
  // The same count the charge makes (`chargeSourceUpkeep`): desecrated places owe nothing and take no rank.
  let upkeepRank = 0;
  for (const { host, src } of heldSources(gameState.graph, ownerId)) {
    const costADay = src.desecrated ? 0 : sourceUpkeepAtRank(upkeepRank++) * TICKS_PER_DAY;
    sourceRows.push({
      effectId: `source-${host.id}`,
      // THR-1935: a faithful town's row is its faith line, not the source-tier word, so
      // "dormant" never names a town's faith (one resolver with the place page).
      title: src.kind === 'faithfulCommunity'
        ? (faithLine(host.name, src.sanctity) ?? COVENANT_SOURCE_COPY.titleDormant)
        : src.tier === 'flowering'
          ? COVENANT_SOURCE_COPY.titleFlowering
          : COVENANT_SOURCE_COPY.titleDormant,
      target: host.name ?? COVENANT_SOURCE_COPY.titleDormant,
      upkeepLine: src.desecrated
        ? COVENANT_SOURCE_COPY.upkeepDesecrated
        : src.upkeepCurrent === false
          ? COVENANT_SOURCE_COPY.upkeepUnpaid
          : COVENANT_SOURCE_COPY.upkeepPaidSum.replace('{cost}', String(Math.round(costADay * 10) / 10)),
      contested: !!src.contestedBy,
      kind: 'source',
      releasable: false,
    });
  }
  return [...controlRows, ...sourceRows];
}

// ── Home seat (THR-1792) ─────────────────────────────────────────────────────

export interface HomeSeatView {
  /** The seat's place-tier location id — what the map centres on. */
  locationId: string;
  /** The settlement's name as the player reads it. */
  name: string;
  /** THR-2099: the town's own place shape (`PLACE_ICON[subtype]`); null when the subtype has none. */
  icon?: IconName | null;
}

function placeIconFor(subtype: unknown): IconName | null {
  return typeof subtype === 'string' && Object.prototype.hasOwnProperty.call(PLACE_ICON, subtype)
    ? PLACE_ICON[subtype as keyof typeof PLACE_ICON]
    : null;
}

/**
 * The god's home seat, once the Seat beat has set `homeSeatLocationId`; null before.
 * Climbs a sublocation to its place-tier parent so the centre handler always gets a
 * node that carries a hex. Fail-soft: a dangling id reads as no seat.
 */
export function selectHomeSeat(gameState: GameState): HomeSeatView | null {
  const graph = gameState.graph;
  const ascendant = gameState.ascendantId ? graph.getNode(gameState.ascendantId) : undefined;
  const seatId = ascendant?.properties.homeSeatLocationId as string | undefined;
  if (!seatId) return null;
  const place = resolveToParentLocation(graph, graph.getNode(seatId));
  if (!place) return null;
  return { locationId: place.id, name: place.name ?? place.id, icon: placeIconFor(place.properties.locationSubtype) };
}
