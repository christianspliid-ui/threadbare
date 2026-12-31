/**
 * The dealer — the Repertoire fills an encounter's hand. THR-1247.
 *
 * Until now every encounter authored its whole 4–8 card hand from scratch, even
 * though the cards became generic and reusable at the THR-883 pivot and even
 * though the Repertoire (THR-887/1180) already knows exactly which cards *this*
 * god holds. Three costs compounded: authoring a hand was the most expensive
 * part of writing an encounter; hands drifted toward each author's favourite
 * three types; and the god's repertoire progression stayed invisible in play,
 * because an encounter only ever showed the cards its author happened to write.
 *
 * Dealing inverts that. The encounter authors its **specials** — the 0–2 cards
 * only it could offer — and declares a fill; this module supplies the rest from
 * cards the player already holds. A hand starts reading as *your god's* hand in
 * any scene.
 *
 * ─── Two properties this module is built around ─────────────────────
 *
 * **1. A minted card is an ordinary `StepNudge`.** Every downstream system —
 * hand partition, commit, dispatch, riders, forecast, echo harvest — is
 * unchanged and unaware that dealing exists. If anything downstream of assembly
 * ever branches on a `dealt.` id, the design has been violated: the entire cost
 * argument is that only assembly changes.
 *
 * **2. No PRNG, ever.** Dealing is pure over (repertoire, declaration, world
 * state), which preserves WS0's zero-rng hand property and makes a dealt hand
 * replayable from a save exactly as an authored one is. Variety across
 * encounters comes from context tags and the god's evolving repertoire, not
 * dice. Shuffle-feel is a *new decision* needing a seeded stream.
 *
 * Plan: `Docs/plans/2026-08-25-thr-1247-dealt-hands.md`
 */

import { repertoireContextOf } from '../cardDeck';
import type { ActionStep, DealContextTag, StepNudge } from '../../types/unifiedAction';
import type { SphereName } from '../../types/index';
import type { ReachDomain } from '../../types/traits';
import { DEALT_NUDGE_ID_PREFIX, isDealtNudgeId } from './dealtNudgeId';
import type { NudgeCardMember, NudgeCardPlayProfile } from '../../data/nudge-card-library';
import {
  BAND_FRAGMENTS,
  NUDGE_CARD_LIBRARY,
  PLAY_PROFILES,
  cardDisplayTitle,
  nudgeCardType,
} from '../../data/nudge-card-library';
import { cardJob } from './cardJob';
import type { CardJob } from './cardJob';
import type { RepertoireEntry } from '../nudgeCardRepertoire';
import { buildRepertoire } from '../nudgeCardRepertoire';
import type { EssenceEarnedBySphere } from '../../types/influence';
import type { EchoDefinition } from '../../types/echo';
import {
  DEAL_COMMON_OPTIONS_MIN,
  HAND_ALWAYS_HOLDS_A_TRADE,
  TRADE_JOBS,
  TRADE_LIBRARY_FILL,
  DEAL_DEFAULT_COUNT,
  SCENE_HAND_MAX,
  AUTHORED_ONE_ODDS_CARD,
  DEAL_HAND_MIN,
  DEAL_HAND_MAX_TOTAL_DELTA,
  DEAL_MOMENT_CARDS_MAX,
  DEAL_ONE_CARD_PER_JOB,
  DEAL_PROVENANCE_BONUS,
  DEAL_SPHERE_COMMON_WEIGHT,
  DEAL_SPHERE_COVERAGE_MIN,
  DEAL_SPHERE_PRIMARY_WEIGHT,
  DEAL_SPHERE_SECONDARY_WEIGHT,
  DEAL_SPREAD_PRIMARY_ONLY,
  DEAL_STAKES_EASY_BELOW,
  DEAL_STAKES_HARD_FROM,
  DEAL_STAKES_TYPES,
  DEAL_STAKES_WEIGHT,
  DEAL_TAG_MATCH_WEIGHT,
} from '../../data/nudge-constants';

/** Namespace every minted id carries, so a dealt card can never collide with an authored one. */
export { DEALT_NUDGE_ID_PREFIX };

const LIBRARY_BY_ID: ReadonlyMap<string, NudgeCardMember> = new Map(
  NUDGE_CARD_LIBRARY.map((m) => [m.id, m]),
);

/** True for an id minted by {@link mintDealtNudge}. Diagnostics and reporting only — never control flow. */
export { isDealtNudgeId };

/**
 * What the dealer knows about the god and the scene.
 *
 * Everything here is already computed by the caller for other reasons — the
 * dealer derives nothing on its own, which is what keeps it pure and cheap.
 */
export interface DealContext {
  /** The god's primary sphere, if they have a sphere identity at all. */
  readonly primarySphere?: SphereName;
  /** The god's secondary sphere. */
  readonly secondarySphere?: SphereName;
  /** Tags the step declared. Empty ⇒ scoring proceeds on sphere and provenance alone. */
  readonly tags?: readonly DealContextTag[];
}

/** One candidate's scoring, kept for the `__DEBUG` deal report. */
export interface DealCandidateReport {
  readonly cardId: string;
  readonly title: string;
  readonly score: number;
  readonly sphereTerm: number;
  readonly tagTerm: number;
  /** The stakes lean — the step's difficulty favouring this core card (THR-2212). 0 when it does not. */
  readonly stakesTerm: number;
  readonly provenanceTerm: number;
  /** Absent ⇒ dealt. Present ⇒ why it was not. */
  readonly eliminated?: DealEliminationReason;
}

/**
 * Why a candidate did not make the hand.
 *
 * Reported rather than thrown, and reported *by name*: "why did I get this
 * hand" is the question the deal report exists to answer, and an unexplained
 * absence is the one answer it must never give.
 */
export type DealEliminationReason =
  | 'no_profile'
  | 'no_band_fragments'
  | 'type_already_authored'
  | 'type_excluded'
  /** A moment card for another Reach than the step tests. */
  | 'other_moment'
  /** Another card in the hand already does this card's job (`cardJob`). */
  | 'job_taken'
  | 'hand_full'
  | 'delta_budget'
  | 'not_selected';

export interface DealReport {
  /** Every repertoire member the dealer looked at, best score first. */
  readonly candidates: readonly DealCandidateReport[];
  /** Ids actually minted, in hand order. */
  readonly dealt: readonly string[];
  /** Cards asked for, after clamping to what the hand could hold. */
  readonly requested: number;
  /** Authored cards already on the step. */
  readonly authored: number;
}

export interface DealResult {
  readonly nudges: readonly StepNudge[];
  readonly report: DealReport;
}

// ─── The deal report (debug only) ────────────────────────────────────

/**
 * The most recent deal, kept so `window.__DEBUG.getRepertoire()` can answer
 * "why did I get this hand".
 *
 * **Diagnostic state, not a cache**, which is why it sits at module scope
 * despite the standing rule against module-level engine singletons (CLAUDE.md
 * § Load-Bearing Architectural Decisions). Nothing reads it on any gameplay
 * path — no selection, pricing, resolution or dispatch consults it — so a stale
 * entry surviving into a second session can mislead a developer for one call
 * and can never affect a run. It is the same shape, and the same trade, as
 * `resetNudgeWarnings()` next door in `nudges.ts`.
 *
 * The plan deliberately emits no trace for dealing (pure, replayable, and on
 * the render path where a trace would double-fire), so this and the TSV `dealt`
 * column carry the whole of the inspectability requirement (NFP #2).
 */
let _lastDeal: { readonly templateId: string; readonly report: DealReport } | undefined;

/** Record a deal for the debug bridge. No gameplay path reads this. */
export function recordDealReport(templateId: string, report: DealReport): void {
  _lastDeal = { templateId, report };
}

/** The most recent deal, or `undefined` if nothing has been dealt this session. */
export function lastDealReport(): { readonly templateId: string; readonly report: DealReport } | undefined {
  return _lastDeal;
}

/** Drop the recorded deal. Tests and session teardown. */
export function resetDealReport(): void {
  _lastDeal = undefined;
}

/**
 * Mint one library member into an ordinary `StepNudge`.
 *
 * The id is namespaced (`dealt.<memberId>`) so it can never collide with an
 * authored id in the same step, and `libraryCardId` is set so the twilight echo
 * harvest tallies a dealt play exactly as it tallies an authored one.
 *
 * **No `fiction` is surfaced.** Prose Doctrine v2 (THR-1224) retired the flavor
 * quote and no card face draws it; the field is still required on `StepNudge`
 * until the corpus strip (THR-1225), so it is minted empty rather than filled
 * from `CARD_CONTENT.quote` — writing the quote here would re-introduce, on the
 * newest surface in the system, exactly the thing the doctrine just retired.
 */
export function mintDealtNudge(
  member: NudgeCardMember,
  profile: NudgeCardPlayProfile,
): StepNudge {
  const bands = BAND_FRAGMENTS[member.id];
  return {
    id: `${DEALT_NUDGE_ID_PREFIX}${member.id}`,
    libraryCardId: member.id,
    name: cardDisplayTitle(member),
    ...(member.sphere ? { sphere: member.sphere } : {}),
    essenceCost: profile.essenceCost,
    forecastDelta: profile.forecastDelta,
    ...(profile.rider ? { rider: profile.rider } : {}),
    ...(profile.costs ? { costs: profile.costs } : {}),
    ...(profile.grants ? { grants: profile.grants } : {}),
    ...(member.imageTag ? { imageTag: member.imageTag } : {}),
    // Retired by Prose Doctrine v2 — see the doc comment above.
    effectLine: effectLineFor(member, profile),
    ...(bands ? { bandProse: { ...bands } } : {}),
  };
}

/**
 * The card's guidance line — words, never a numeral (the nudge law).
 *
 * Prefers the member's own authored phrasing (`PLAY_PROFILES[id].effectLine`,
 * the corpus THR-1248 landed) and falls back to a line built from the type's
 * keyword when a member has none, so a profiled member is always legible rather
 * than blank.
 *
 * **The fallback is now the safety net, not the normal path**, and the
 * distinction matters: the keyword line is identical for every member of a
 * family, so a repertoire holding three Boost members would deal three cards
 * reading the same sentence and the hand would stop being a decision. It exists
 * for the member added tomorrow before its line is written — the same trade, and
 * the same reasoning, as `cardDisplayTitle`'s title fallback next door.
 */
function effectLineFor(member: NudgeCardMember, profile: NudgeCardPlayProfile): string {
  if (profile.effectLine !== undefined) return profile.effectLine;
  const type = nudgeCardType(member.typeId);
  const keyword = type?.keyword ?? member.typeId;
  if (profile.forecastDelta > 0) return `${keyword} — leans the odds your way.`;
  if (profile.forecastDelta < 0) return `${keyword} — costs you ground for what it buys.`;
  return `${keyword} — changes what happens, not the odds.`;
}

/** Provenance sources that were *earned* rather than started with. */
const EARNED_SOURCES: ReadonlySet<RepertoireEntry['source']> = new Set([
  'milestone',
  'god_trait',
  'sphere_attunement',
  'discovery',
  'hunger',
  'echo',
]);

function sphereTermFor(member: NudgeCardMember, context: DealContext): number {
  if (!member.sphere) return DEAL_SPHERE_COMMON_WEIGHT;
  if (member.sphere === context.primarySphere) return DEAL_SPHERE_PRIMARY_WEIGHT;
  if (member.sphere === context.secondarySphere) return DEAL_SPHERE_SECONDARY_WEIGHT;
  // A signature card of a sphere this god does not hold. It is in the
  // repertoire (so it is legitimately theirs to play) but it argues for
  // nothing about who they are, so it scores below the common pool.
  return 0;
}

/** Which difficulty band a step falls in, or undefined when it authored no numeric difficulty. */
export function stakesBandFor(difficulty: unknown): 'easy' | 'middle' | 'hard' | undefined {
  if (typeof difficulty !== 'number' || !Number.isFinite(difficulty)) return undefined;
  if (difficulty < DEAL_STAKES_EASY_BELOW) return 'easy';
  if (difficulty >= DEAL_STAKES_HARD_FROM) return 'hard';
  return 'middle';
}

/**
 * The stakes lean (THR-2212): a sphereless member whose type the step's
 * difficulty band favours scores {@link DEAL_STAKES_WEIGHT}. Signature cards
 * never get it — they already carry the sphere term, and the lean exists to let
 * the step's stakes, not the god's identity, pick among the common cards.
 */
export function stakesTermFor(member: NudgeCardMember, difficulty: unknown): number {
  if (member.sphere) return 0;
  const band = stakesBandFor(difficulty);
  if (!band) return 0;
  return DEAL_STAKES_TYPES[band].includes(member.typeId) ? DEAL_STAKES_WEIGHT : 0;
}

function tagTermFor(profile: NudgeCardPlayProfile, context: DealContext): number {
  const declared = context.tags;
  if (!declared || declared.length === 0) return 0;
  const owned = profile.contextTags;
  if (!owned || owned.length === 0) return 0;
  const matches = owned.filter((t) => declared.includes(t)).length;
  return matches * DEAL_TAG_MATCH_WEIGHT;
}

/**
 * THR-2227 — the dealer's hand ceiling for a step: its own `handMax` when it names
 * one (only the Apotheosis's deciding step does), else `SCENE_HAND_MAX`.
 */
export function dealHandMaxFor(step: Pick<ActionStep, 'handMax'>): number {
  const own = step.handMax;
  return typeof own === 'number' && Number.isFinite(own) && own > 0 ? Math.floor(own) : SCENE_HAND_MAX;
}

/** THR-2227 — the step's delta budget: its own `handMaxTotalDelta`, else `DEAL_HAND_MAX_TOTAL_DELTA`. */
export function dealHandMaxTotalDeltaFor(step: Pick<ActionStep, 'handMaxTotalDelta'>): number {
  const own = step.handMaxTotalDelta;
  return typeof own === 'number' && Number.isFinite(own) && own > 0 ? own : DEAL_HAND_MAX_TOTAL_DELTA;
}

/**
 * Fill a step's hand from the god's repertoire.
 *
 * Pure, total, and zero-PRNG. Given the same repertoire, the same declaration
 * and the same context this returns the same cards in the same order, every
 * time — including after a reload.
 *
 * Selection runs in three passes, and the order is the design:
 *
 * 1. **Eligibility.** A candidate must be in the repertoire, carry a play
 *    profile *and* band fragments, not repeat a type an authored special
 *    already covers (no two cards answering the same question), and not be
 *    excluded by the declaration.
 * 2. **Scoring.** Sphere identity + context-tag match + stakes lean (the step's
 *    difficulty band, THR-2212) + earned-provenance bonus,
 *    with a deterministic tie-break on member id.
 * 3. **Constrained fill.** Take in score order while the composed hand stays
 *    inside the hand ceiling and under the delta budget, and never a second card
 *    for a job the hand already holds (`cardJob`, `DEAL_ONE_CARD_PER_JOB`). Variety rules (sphere
 *    spread, at least one ungated common card) are applied as *preferences
 *    within* that budget rather than as hard gates, because a hard gate on a
 *    thin repertoire would deal nothing at all — the fail-soft reading of the
 *    plan's "deal what exists".
 */
export function dealHand(
  step: Pick<ActionStep, 'nudges' | 'deal' | 'handMax' | 'handMaxTotalDelta'> & {
    readonly difficulty?: number;
    /** The Reach the step tests: which moment cards belong in its hand. */
    readonly reach?: ReachDomain;
  },
  repertoire: readonly RepertoireEntry[],
  context: DealContext,
): DealResult {
  const authored = step.nudges ?? [];
  const declaration = step.deal;
  const emptyReport: DealReport = {
    candidates: [],
    dealt: [],
    requested: 0,
    authored: authored.length,
  };
  if (!declaration) return { nudges: [], report: emptyReport };

  // Room left in the hand after what the encounter authored. A step that
  // already authored a full hand gets no fill rather than an oversized one.
  // THR-2227 — a step may name its own ceiling (the Apotheosis's deciding step);
  // every other step reads the constants, so its hand is unchanged.
  const handMax = dealHandMaxFor(step);
  const room = Math.max(0, handMax - authored.length);
  const asked = Math.max(
    0,
    Math.floor(
      Number.isFinite(declaration.count) ? declaration.count : DEAL_DEFAULT_COUNT,
    ),
  );
  let requested = Math.min(asked || DEAL_DEFAULT_COUNT, room);
  if (requested <= 0) {
    return { nudges: [], report: { ...emptyReport, requested: 0 } };
  }

  const authoredTypes = new Set(
    authored
      .map((n) => (n.libraryCardId ? memberTypeOf(n.libraryCardId) : undefined))
      .filter((t): t is string => t !== undefined),
  );
  const excluded = new Set<string>(declaration.exclude ?? []);

  // ── Pass 1 + 2: eligibility and scoring ──────────────────────────
  interface Scored extends DealCandidateReport {
    readonly member: NudgeCardMember;
    readonly profile: NudgeCardPlayProfile;
  }
  const scored: Scored[] = [];
  const rejected: DealCandidateReport[] = [];

  for (const entry of repertoire) {
    const member = entry.member;
    const profile = PLAY_PROFILES[member.id];
    const title = cardDisplayTitle(member);
    const base = { cardId: member.id, title, score: 0, sphereTerm: 0, tagTerm: 0, stakesTerm: 0, provenanceTerm: 0 };

    if (!profile) {
      rejected.push({ ...base, eliminated: 'no_profile' });
      continue;
    }
    if (Object.keys(BAND_FRAGMENTS[member.id] ?? {}).length === 0) {
      rejected.push({ ...base, eliminated: 'no_band_fragments' });
      continue;
    }
    if (excluded.has(member.typeId)) {
      rejected.push({ ...base, eliminated: 'type_excluded' });
      continue;
    }
    // A moment card is dealt only into its own kind of moment. Asked before the
    // authored-type rule: a scene that wrote its own Boost still gets the Reach's.
    if (member.reach !== undefined && member.reach !== step.reach) {
      rejected.push({ ...base, eliminated: 'other_moment' });
      continue;
    }
    if (member.reach === undefined && authoredTypes.has(member.typeId)) {
      rejected.push({ ...base, eliminated: 'type_already_authored' });
      continue;
    }

    const sphereTerm = sphereTermFor(member, context);
    const tagTerm = tagTermFor(profile, context);
    const stakesTerm = stakesTermFor(member, step.difficulty);
    const provenanceTerm = EARNED_SOURCES.has(entry.source) ? DEAL_PROVENANCE_BONUS : 0;
    scored.push({
      cardId: member.id,
      title,
      score: sphereTerm + tagTerm + stakesTerm + provenanceTerm,
      sphereTerm,
      tagTerm,
      stakesTerm,
      provenanceTerm,
      member,
      profile,
    });
  }

  // Descending score, then ascending id. The id tie-break is what makes this
  // replayable: two equally-scored cards must always resolve the same way.
  scored.sort((a, b) => (b.score - a.score) || a.cardId.localeCompare(b.cardId));

  // ── Pass 3: constrained fill ─────────────────────────────────────
  const authoredDelta = authored.reduce((sum, n) => sum + n.forecastDelta, 0);
  const taken: Scored[] = [];
  const takenIds = new Set<string>();
  const skipped = new Map<string, DealEliminationReason>();
  let delta = authoredDelta;

  const spheresSoFar = new Set(
    authored.map((n) => n.sphere).filter((s): s is SphereName => s !== undefined),
  );
  let commonSoFar = authored.filter((n) => n.sphere === undefined).length;

  // One card per job: a hand of five cards that all only move the odds is one
  // decision, not five (Christian, 2026-12-18). The cards the scene authored hold
  // their jobs first, so the fill never doubles one of them either.
  const jobsSoFar = new Set<CardJob>(authored.map((n) => cardJob(n)));
  const jobOf = (c: Scored): CardJob => cardJob(c.profile);
  const jobFree = (c: Scored): boolean => !DEAL_ONE_CARD_PER_JOB || !jobsSoFar.has(jobOf(c));

  const wouldFit = (c: Scored): boolean =>
    jobFree(c) && delta + c.profile.forecastDelta <= dealHandMaxTotalDeltaFor(step) + 1e-9;
  const whyNot = (c: Scored): DealEliminationReason => (jobFree(c) ? 'delta_budget' : 'job_taken');

  const take = (c: Scored): void => {
    taken.push(c);
    takenIds.add(c.cardId);
    jobsSoFar.add(jobOf(c));
    delta += c.profile.forecastDelta;
    if (c.member.sphere) spheresSoFar.add(c.member.sphere);
    // A moment card is not the god's "one ungated common card": that preference
    // still reaches into the repertoire exactly as it did before moment cards.
    else if (c.member.reach === undefined) commonSoFar++;
  };

  // The moment's own cards first, beside what the declaration asked for: they
  // widen the hand (room allowing) and never take a slot from the god's repertoire.
  // In a hand with no room to widen, a moment card takes one of the fill's slots
  // instead, as long as one slot is left for the god's own repertoire.
  for (const c of scored) {
    if (c.member.reach === undefined) continue;
    const momentsTaken = taken.length;
    const canWiden = requested < room;
    const canReplace = requested - momentsTaken > 1;
    if (momentsTaken >= DEAL_MOMENT_CARDS_MAX || (!canWiden && !canReplace) || !wouldFit(c)) {
      skipped.set(c.cardId, wouldFit(c) ? 'hand_full' : whyNot(c));
      continue;
    }
    take(c);
    if (canWiden) requested++;
  }

  // Variety first, inside the same budget: one ungated common card so an
  // essence-poor god always has something playable, then breadth of spheres.
  // Both are *preferences* — a repertoire that cannot satisfy them still deals.
  if (commonSoFar < DEAL_COMMON_OPTIONS_MIN) {
    const common = scored.find((c) => !c.member.sphere && wouldFit(c));
    if (common) take(common);
  }
  for (const c of scored) {
    if (taken.length >= requested) break;
    if (spheresSoFar.size >= DEAL_SPHERE_COVERAGE_MIN) break;
    // THR-2212: guarantee only the primary signature, so the rest of the hand
    // follows score order (sphere + tags + stakes) instead of every signature
    // card the god holds, whatever the step is about.
    if (DEAL_SPREAD_PRIMARY_ONLY && c.member.sphere !== context.primarySphere) continue;
    if (takenIds.has(c.cardId)) continue;
    if (!c.member.sphere || spheresSoFar.has(c.member.sphere)) continue;
    if (!wouldFit(c)) continue;
    take(c);
  }

  // Then straight score order for whatever room is left.
  for (const c of scored) {
    if (takenIds.has(c.cardId)) continue;
    if (taken.length >= requested) {
      skipped.set(c.cardId, 'hand_full');
      continue;
    }
    if (!wouldFit(c)) {
      skipped.set(c.cardId, whyNot(c));
      continue;
    }
    take(c);
  }

  // ── One trade in every hand (2026-12-31) ─────────────────────────
  // The god's own deck first; then one of the plain trades from the library
  // (`TRADE_LIBRARY_FILL`). It widens the hand when there is room. In a full hand it
  // takes the place of the last plain odds card the fill took, else the lowest-scored
  // other card: never a card the scene wrote, a moment card, the own-nature card, the
  // god's primary signature, a protection (floor, spare) or the hand's only card
  // payable from any pool. If
  // nothing may make way the hand gets no trade. A step that names its own ceiling
  // (the Apotheosis) and a chore (`noTrade`) are left alone.
  if (HAND_ALWAYS_HOLDS_A_TRADE && step.handMax === undefined && !declaration.noTrade && taken.length > 0) {
    const isTrade = (job: CardJob): boolean => TRADE_JOBS.includes(job);
    const holdsOne = authored.some((n) => isTrade(cardJob(n))) || taken.some((c) => isTrade(jobOf(c)));
    if (!holdsOne) {
      const own = scored.filter((c) => !takenIds.has(c.cardId) && isTrade(jobOf(c)));
      const key = `${step.reach ?? ''}|${step.difficulty ?? ''}|${authored.map((n) => n.id).join(',')}`;
      let h = 0;
      for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
      const fill: Scored[] = [];
      for (let i = 0; i < TRADE_LIBRARY_FILL.length; i++) {
        const id = TRADE_LIBRARY_FILL[(h + i) % TRADE_LIBRARY_FILL.length];
        const member = NUDGE_CARD_LIBRARY.find((m) => m.id === id);
        const profile = PLAY_PROFILES[id];
        if (!member || !profile || excluded.has(member.typeId) || authoredTypes.has(member.typeId)) continue;
        if (Object.keys(BAND_FRAGMENTS[id] ?? {}).length === 0) continue;
        // Offered to any god: outside the god's own spheres it is paid from any pool,
        // at full price, so it is minted without a sphere.
        const offered: NudgeCardMember = context.primarySphere === member.sphere || context.secondarySphere === member.sphere
          ? member
          : { ...member, sphere: undefined };
        fill.push({ cardId: id, title: cardDisplayTitle(member), score: 0, sphereTerm: 0, tagTerm: 0, stakesTerm: 0, provenanceTerm: 0, member: offered, profile });
      }
      const budget = dealHandMaxTotalDeltaFor(step) + 1e-9;
      const canWiden = authored.length + taken.length < handMax;
      const anyPool = authored.filter((n) => n.sphere === undefined).length + taken.filter((c) => !c.member.sphere).length;
      const evictable = (c: Scored): boolean =>
        c.member.reach === undefined
        && !['character', 'floor', 'spare'].includes(jobOf(c))
        // The god's own signature stays: it is in every hand the god deals.
        && (c.member.sphere === undefined || c.member.sphere !== context.primarySphere)
        && (c.member.sphere !== undefined || anyPool > 1);
      const evictAt = canWiden ? -1 : (() => {
        for (let i = taken.length - 1; i >= 0; i--) if (evictable(taken[i]) && jobOf(taken[i]) === 'odds') return i;
        // Else the lowest-scored card that may go (the later one on a tie).
        let worst = -1;
        for (let i = 0; i < taken.length; i++) {
          if (evictable(taken[i]) && (worst < 0 || taken[i].score <= taken[worst].score)) worst = i;
        }
        return worst;
      })();
      if (canWiden || (evictAt >= 0 && taken.length > 1)) {
        const freed = evictAt >= 0 ? taken[evictAt].profile.forecastDelta : 0;
        const pick = [...own, ...fill].find((c) => !takenIds.has(c.cardId) && delta - freed + c.profile.forecastDelta <= budget);
        if (pick) {
          if (evictAt >= 0) {
            const out = taken.splice(evictAt, 1)[0];
            takenIds.delete(out.cardId);
            jobsSoFar.delete(jobOf(out));
            delta -= out.profile.forecastDelta;
            skipped.set(out.cardId, 'hand_full');
          }
          take(pick);
          if (!scored.includes(pick)) scored.push(pick);
        }
      }
    }
  }

  const candidates: DealCandidateReport[] = [
    ...scored.map(({ member: _m, profile: _p, ...rest }) => ({
      ...rest,
      ...(takenIds.has(rest.cardId)
        ? {}
        : { eliminated: skipped.get(rest.cardId) ?? ('not_selected' as const) }),
    })),
    ...rejected,
  ];

  return {
    nudges: taken.map((c) => mintDealtNudge(c.member, c.profile)),
    report: {
      candidates,
      dealt: taken.map((c) => `${DEALT_NUDGE_ID_PREFIX}${c.cardId}`),
      requested,
      authored: authored.length,
    },
  };
}

/**
 * Type of a library member id, for the "no two cards answering the same
 * question" rule.
 *
 * Resolved through the library rather than parsed out of the id string: ids are
 * structured today (`card.<type>.<variant>`) but that is a naming convention,
 * not a contract, and parsing it here would quietly make it load-bearing.
 *
 * An id the library does not know contributes no type — the fail-soft reading,
 * so a stale authored `libraryCardId` cannot suppress a whole family from the
 * fill on its way out.
 */
function memberTypeOf(libraryCardId: string): string | undefined {
  return LIBRARY_BY_ID.get(libraryCardId)?.typeId;
}

/**
 * The slice of `GameState` the deal is derived from.
 *
 * Narrow on purpose: the dealer must stay pure and cheaply testable, and a
 * `GameState` parameter would drag the whole world into a module whose entire
 * value is that it is a function of five fields.
 */
export interface DealStateSlice {
  readonly ascendantIdentity?: {
    readonly sphereAlignment?: { readonly primary?: SphereName; readonly secondary?: SphereName };
    readonly hungerId?: string;
  } | null;
  readonly unlockedActionIds?: readonly string[];
  readonly essenceEarnedBySphere?: EssenceEarnedBySphere;
  /** THR-1753 — Foundation spheres found in ruins; open their signed cards. */
  readonly foundationSpheresFound?: readonly SphereName[];
  readonly echoDefinitions?: readonly EchoDefinition[];
  /** 2026-12-18: cards won from finished stories (engine/cardDeck.ts). */
  readonly wonCardIds?: readonly string[];
}

/**
 * Compose a step's hand **from world state** — the form both the engine and the
 * stage adapter call.
 *
 * ─── Why this exists, and why it is not adapter-only ────────────────
 * Resolution does not receive the hand the player saw. It re-derives its step
 * with `resolveStepDefinition(template, …)`, which returns the *authored*
 * `nudges` and nothing else, and then looks each committed id up in that list —
 * `collectNudgeModifiers`, `selectActiveRider`, `dispatchNudgeCommitments` and
 * `collectNudgeBandProse` all do exactly that, and all of them skip an id they
 * cannot find (a deliberate fail-soft, and the right one for a retired card).
 *
 * So composing in the adapter alone would have shipped a card that renders,
 * prices, and charges — and then contributes no delta, no rider, no cost
 * channel, no grant and no band prose, because resolution never knew it existed.
 * Shown-but-inert is the precise failure the liveness gates in this system exist
 * to catch, and it would have passed every one of them.
 *
 * **Re-deriving is sound because dealing is pure and zero-PRNG.** Same
 * repertoire, same declaration, same context ⇒ the same cards in the same order,
 * on the render path and at resolution and after a reload. That determinism was
 * a stated property of the design with a kill criterion attached; this is the
 * thing it buys.
 */
export function composeDealtStepFromState<T extends Pick<ActionStep, 'nudges' | 'deal'>>(
  step: T,
  state: DealStateSlice | undefined,
): { readonly step: T; readonly report?: DealReport };
export function composeDealtStepFromState<T extends Pick<ActionStep, 'nudges' | 'deal'>>(
  step: T | undefined,
  state: DealStateSlice | undefined,
): { readonly step: T | undefined; readonly report?: DealReport };
// Overloaded so a caller holding a non-optional step keeps one. The runtime
// guard still tolerates `undefined`, because `resolveStepDefinition` is typed
// `ActionStep` while genuinely returning `undefined` for an out-of-range index —
// a pre-existing inaccuracy its own callers guard against, and one this wrapper
// must not convert into a throw on the resolution path (NFP #4).
export function composeDealtStepFromState<T extends Pick<ActionStep, 'nudges' | 'deal'>>(
  step: T | undefined,
  state: DealStateSlice | undefined,
): { readonly step: T | undefined; readonly report?: DealReport } {
  if (!step) return { step };
  // A step with no declaration and no doubled odds card has nothing to compose:
  // it comes back by reference, before a repertoire is built for it.
  if (!step.deal && !hasDoubledAuthoredOdds(step.nudges)) return { step };
  const identity = state?.ascendantIdentity;
  // Absent identity ⇒ absent repertoire ⇒ no dealing, exactly as THR-887's
  // authored-card gate treats a legacy archetype run. A god with no sphere
  // identity has no repertoire to deal *from*; defaulting to "deal anyway"
  // would hand out cards nobody earned.
  if (!identity) return { step };
  const repertoire = buildRepertoire(repertoireContextOf(state)!);
  return composeDealtStep(step, repertoire, {
    primarySphere: identity.sphereAlignment?.primary,
    secondarySphere: identity.sphereAlignment?.secondary,
    tags: step.deal?.tags,
  });
}

/**
 * A card that only raises the odds, for anyone, toward no answer in particular.
 *
 * `cardJob` calls a card `odds` when it has no rider, cost or grant. Two kinds of
 * card read that way and are still their own decision, so they are never thinned:
 * one that leans the mortal toward an answer (`poleLean`; two of them pull opposite
 * ways), and one only some mortals or some moments can use (a trait, a group, a
 * favor, an unlock).
 */
export function isPlainOddsCard(n: StepNudge): boolean {
  return cardJob(n) === 'odds'
    && n.poleLean === undefined
    && n.requiredTrait === undefined
    && n.requiredUnlock === undefined
    && !n.requiresGroup
    && !n.requiresFavor;
}

/** True when a step wrote more than one card that only raises the odds. */
export function hasDoubledAuthoredOdds(nudges: readonly StepNudge[] | undefined): boolean {
  if (!AUTHORED_ONE_ODDS_CARD || !nudges) return false;
  let seen = 0;
  for (const n of nudges) if (isPlainOddsCard(n) && ++seen > 1) return true;
  return false;
}

/**
 * Of a step's own cards that only raise the odds, keep one (`AUTHORED_ONE_ODDS_CARD`).
 *
 * Which one is a function of the god and the cards alone, so the scene and the
 * roll always agree: the god's primary sphere, then its secondary, then a card of
 * no sphere, then any other; the cheaper card on a tie, then the lower id. Every
 * card with another job stays, in its authored order. Unchanged hands come back by
 * reference.
 */
export function thinAuthoredOdds(
  nudges: readonly StepNudge[] | undefined,
  context: Pick<DealContext, 'primarySphere' | 'secondarySphere'>,
): readonly StepNudge[] | undefined {
  if (!nudges || !hasDoubledAuthoredOdds(nudges)) return nudges;
  const rank = (n: StepNudge): number =>
    n.sphere === undefined ? 2
      : n.sphere === context.primarySphere ? 0
        : n.sphere === context.secondarySphere ? 1
          : 3;
  const odds = nudges.filter(isPlainOddsCard);
  const keep = [...odds].sort((a, b) =>
    (rank(a) - rank(b)) || (a.essenceCost - b.essenceCost) || a.id.localeCompare(b.id))[0];
  return nudges.filter((n) => n === keep || !isPlainOddsCard(n));
}

/**
 * Compose a step's authored hand with its dealt fill.
 *
 * The pure form: hand out a step whose `nudges` is `[...authored, ...dealt]`,
 * which `buildNudgeHand` then partitions exactly as it partitions a
 * fully-authored one. A step with no declaration comes back **identical by
 * reference**, so the no-dealing path allocates nothing and cannot change
 * behavior (NFP #6).
 */
export function composeDealtStep<T extends Pick<ActionStep, 'nudges' | 'deal'>>(
  step: T,
  repertoire: readonly RepertoireEntry[] | undefined,
  context: DealContext,
): { readonly step: T; readonly report?: DealReport } {
  if (!repertoire || repertoire.length === 0) return { step };
  // A scene's own odds cards are thinned to one, and the freed places are dealt
  // from the deck like any other fill (`AUTHORED_ONE_ODDS_CARD`).
  const kept = thinAuthoredOdds(step.nudges, context);
  const thinned = kept !== step.nudges;
  if (!step.deal && !thinned) return { step };
  const base: T = thinned
    ? { ...step, nudges: kept, deal: step.deal ?? { count: dealHandMaxFor(step as Pick<ActionStep, 'handMax'>) } }
    : step;
  const result = dealHand(base, repertoire, context);
  if (result.nudges.length === 0) {
    // Nothing to deal: the thinned hand stands if it is still a hand
    // (`DEAL_HAND_MIN`); a step left with less keeps every card it wrote.
    const stillAHand = (base.nudges?.length ?? 0) >= DEAL_HAND_MIN;
    return { step: step.deal || stillAHand ? base : step, report: result.report };
  }
  return {
    step: { ...base, nudges: [...(base.nudges ?? []), ...result.nudges] },
    report: result.report,
  };
}
