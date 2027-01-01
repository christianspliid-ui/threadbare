/**
 * Meeting Encounter Engine — "Meet The First" agent generation.
 *
 * Handles the 4-step choice-based encounter that creates a bonded agent:
 *   1. Candidate generation from player intent (reach + sphere)
 *   2. Dilemma selection and axiological profile shaping
 *   3. Spark investment and trait assignment
 *   4. Agent creation and thread establishment
 *
 * Pure functions + seeded PRNG. No side effects except graph mutation
 * in the final createAgentFromMeeting step.
 */

import type { WorldGraph } from './graph';
import type { GraphNode } from '../types/graph';
import type { HexCoord } from '../types';
import { hexDistance } from '../lib/hexMath';
import { getLocationNodes, resolveToParentLocation } from './sublocationShape';
import type { ReachDomain } from '../types/traits';
import type { SphereName } from '../types/index';
import type { AxiologicalProfile, ValuePair } from '../types/agent';
// `deriveIntentFromHunger` stays out — the narrative flow derives intent in the
// sensing beat. `AscendantLens` came back in THR-1213 slice 2: dilemma selection
// now scores against it.
import type { AscendantLens } from '../types/hunger';
import { REACH_VALUE_PAIR, VALUE_PAIRS } from '../types/agent';
import { REACH_DOMAINS } from '../types/traits';
import type { NpcRole } from '../types/npc';
import { DEFAULT_REPUTATION } from '../types/disposition';
import { assignCooperationStrategy } from './disposition';
import type {
  MeetingEncounterState,
  MeetingCandidate,
  MeetingEncounterResult,
  MeetingChoiceRecord,
  DilemmaTemplate,
  DilemmaInstance,
  DilemmaChoiceRecord,
  DilemmaSelectionRecord,
  EnrichedDilemmaTemplate,
  IntentOption,
  NarrativeCandidate,
  MeetingCandidateGender,
  SparkVision,
  BondOutcome,
  BondTest,
  FormativeOutcome,
  FormativeTest,
  MeetingPoleLean,
  MeetingStepNudge,
} from '../types/meetingEncounter';
import {
  INTENT_OPTIONS,
  MEETING_CANDIDATE_COUNT,
  MEETING_CULTURED_PREFERENCE_RADIUS,
  MEETING_DILEMMA_COUNT_MIN,
  MEETING_DILEMMA_COUNT_MAX,
  MEETING_DILEMMA_TRADE_GATE,
  DILEMMA_SHIFT_MAGNITUDE,
  PRIMARY_REACH_BASE,
  SECONDARY_REACH_BASE,
  OTHER_REACH_BASE,
  REACH_VARIANCE,
  ASCENDANT_REACH_BIAS,
} from '../types/meetingEncounter';
import type { StepOutcome } from '../types/unifiedAction';
import type { BondReception } from '../data/meeting-nudge-constants';
import {
  BOND_RECEPTION_BY_BAND,
  BOND_RECEPTION_FALLBACK,
  MEETING_NEUTRAL_LEAN_COIN,
  MEETING_POLE_SHIFT_BY_BAND,
  MEETING_QUINTESSENCE_FLOOR,
  MEETING_SCAR_EROSION_BY_BAND,
  MEETING_TEST_ACTOR_ID,
  MEETING_TEST_CAPABILITY,
  MEETING_TEST_REACH,
  MEETING_TEST_SPHERE_FACTOR,
} from '../data/meeting-nudge-constants';
import { QUINTESSENCE_DEFAULT } from '../types/quintessence';
import { emitTrace } from './traceBuffer';
import { applyThreadingRite, noteThreadBound, riteShapeFor } from './threadingRite';
import { selectBondFateLine, selectFormativeFateLine } from './meetingFateLine';
import { applyRider, selectActiveRider, totalNudgeCost } from './encounters/nudges';
import { classifyNetLean, sumHandLean } from './encounters/poleLean';
import { mapResolverOutcomeToStep } from './unifiedActionResolution';
import { forecastAction, resolveAction } from './resolutionService';
import type { ForecastTier, ResolutionInput } from '../types/resolution';
import { CANDIDATE_VIGNETTES, type CandidateVignette } from '../data/candidate-vignettes';
import { SPARK_VISION_CATALOG } from '../data/spark-vision-catalog';
import { ARCHETYPE_NAME_MAP } from '../data/meeting-content';
import { mulberry32 } from '../lib/prng';
import { giveBirthMeans } from './mortalMeans';
import { writeFirstTrade } from './firstTrade';
import { standPresenceBeside, standWith } from './godsCircle';
import { pickCulturalName, pickGenderedName } from '../data/culture-name-pools';

// ─── Per-tick Meeting Counter ─────────────────────────────────────

/**
 * Per-tick sequence counter for meeting agent IDs.
 * Reset once per tick by orchestrator via resetMeetingCounter().
 * NFP #3: Determinism — IDs come from tick+counter.
 */
let meetingCounter = 0;
export function resetMeetingCounter(): void {
  meetingCounter = 0;
}

// ─── Seeded PRNG ──────────────────────────────────────────────────

/** Create a seeded PRNG from a base seed + salt string. */
function createSeededRng(baseSeed: number, salt: string): () => number {
  // Simple hash: mix seed with salt characters
  let h = baseSeed;
  for (let i = 0; i < salt.length; i++) {
    h = ((h << 5) - h + salt.charCodeAt(i)) | 0;
  }
  let s = h;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ─── Step 1: Intent Filtering ─────────────────────────────────────

/**
 * Filter and weight intent options based on ascendant's sphere/reach affinities.
 * Returns all 9 options but reordered — ascendant-aligned options first.
 */
export function getFilteredIntentOptions(
  ascendantSphereAlignment: { primary: SphereName; secondary: SphereName },
  ascendantReachAffinities: Partial<Record<ReachDomain, number>>,
  seed: number,
): IntentOption[] {
  const rng = createSeededRng(seed, 'intent_filter');

  // Score each option by affinity
  const scored = INTENT_OPTIONS.map(opt => {
    const affinity = ascendantReachAffinities[opt.reach] ?? 0;
    // Higher affinity = higher score, with some randomness
    const score = affinity * ASCENDANT_REACH_BIAS + rng() * (1 - ASCENDANT_REACH_BIAS);
    return { ...opt, score };
  });

  // Sort by score descending (highest affinity first)
  scored.sort((a, b) => b.score - a.score);

  return scored.map(({ score: _score, ...opt }) => opt);
}

// ─── Step 1: Candidate Generation ─────────────────────────────────

/**
 * Generate meeting candidates based on player's intent choices.
 * Creates MEETING_CANDIDATE_COUNT candidates from scratch.
 */
export function generateCandidates(
  primaryReach: ReachDomain,
  secondaryReach: ReachDomain,
  sphere: SphereName,
  locationCultureId: string,
  archetypeNameMap: Record<string, string>,
  seed: number,
  foundationBias?: string,
  primarySphereName?: string,
): MeetingCandidate[] {
  const rng = createSeededRng(seed, 'candidates');
  const candidates: MeetingCandidate[] = [];
  const usedNames = new Set<string>();

  for (let i = 0; i < MEETING_CANDIDATE_COUNT; i++) {
    const candidateRng = createSeededRng(seed, `candidate_${i}`);

    // Generate archetype ID from primary×secondary reach combination
    const archetypeKey = `${primaryReach}_${secondaryReach}`;
    const archetypeId = archetypeKey;
    const archetypeName = archetypeNameMap[archetypeKey] ?? 'Wanderer';

    // Generate axiological profile (random, hidden from player)
    const profile = generateAxiologicalProfile(candidateRng);

    // Generate reach capabilities (primary boosted, secondary slightly boosted)
    const capabilities = generateReachCapabilities(primaryReach, secondaryReach, candidateRng);

    // Assign cooperation strategy
    const cooperationStrategy = assignCooperationStrategy(archetypeId, profile, candidateRng);

    // Generate personality hints (visible to player, derived from profile)
    const hints = derivePersonalityHints(profile);

    const name = generateCandidateName(candidateRng, usedNames, foundationBias, primarySphereName);

    candidates.push({
      tempId: `meeting_candidate_${i}`,
      name,
      archetypeId,
      cultureId: locationCultureId,
      primaryReach,
      secondaryReach,
      sphere,
      vignetteText: '', // Filled by content layer
      personalityHints: hints,
      axiologicalSeed: profile,
      reachCapabilities: capabilities,
      cooperationStrategy,
      appearanceSeed: Math.floor(candidateRng() * 2147483647),
    });
  }

  return candidates;
}

/**
 * Generate a random axiological profile.
 * Each value pair gets a random value between -0.8 and +0.8.
 */
function generateAxiologicalProfile(rng: () => number): AxiologicalProfile {
  const profile: Record<string, number> = {};
  for (const pair of VALUE_PAIRS) {
    profile[pair] = (rng() * 1.6) - 0.8;
  }
  return profile as AxiologicalProfile;
}

/**
 * Generate reach capabilities with primary and secondary boosted.
 */
function generateReachCapabilities(
  primary: ReachDomain,
  secondary: ReachDomain,
  rng: () => number,
): Record<ReachDomain, number> {
  const caps: Partial<Record<ReachDomain, number>> = {};
  for (const reach of REACH_DOMAINS) {
    if (reach === primary) {
      caps[reach] = PRIMARY_REACH_BASE + (rng() * REACH_VARIANCE * 2 - REACH_VARIANCE);
    } else if (reach === secondary) {
      caps[reach] = SECONDARY_REACH_BASE + (rng() * REACH_VARIANCE * 2 - REACH_VARIANCE);
    } else {
      caps[reach] = OTHER_REACH_BASE + (rng() * REACH_VARIANCE * 2 - REACH_VARIANCE);
    }
    // Clamp to [0, 1]
    caps[reach] = Math.max(0, Math.min(1, caps[reach]!));
  }
  return caps as Record<ReachDomain, number>;
}

/**
 * Derive personality hints from axiological profile.
 * Returns 2-3 human-readable hints like "willful", "merciful".
 */
function derivePersonalityHints(profile: AxiologicalProfile): string[] {
  const hints: string[] = [];
  const entries = Object.entries(profile) as [ValuePair, number][];

  // Sort by absolute value (strongest traits first)
  entries.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));

  // Take top 3 strongest traits
  for (const [pair, value] of entries.slice(0, 3)) {
    hints.push(getPersonalityHint(pair, value));
  }

  return hints;
}

/** Map a value pair + magnitude to a personality hint word. */
function getPersonalityHint(pair: ValuePair, value: number): string {
  const HINT_MAP: Record<ValuePair, [string, string]> = {
    mercy_ruthlessness: ['merciful', 'ruthless'],
    asceticism_extravagance: ['austere', 'lavish'],
    honesty_cunning: ['honest', 'cunning'],
    tradition_novelty: ['traditional', 'innovative'],
    loyalty_ambition: ['loyal', 'ambitious'],
    revelation_discretion: ['candid', 'guarded'],
    preservation_transformation: ['conservative', 'transformative'],
    sacrifice_survival: ['selfless', 'pragmatic'],
    courage_prudence: ['bold', 'cautious'],
  };
  const [virtue, flaw] = HINT_MAP[pair];
  return value >= 0 ? virtue : flaw;
}

/**
 * Generate a candidate name, preferring culture-specific pools when available.
 *
 * A known `gender` draws from the gendered pools (THR-1712): the vignette's
 * portrait and prose pronouns are fixed, so the name has to agree with them.
 * The ungendered path stays for callers that have no gender to honour.
 */
function generateCandidateName(
  rng: () => number,
  usedNames: Set<string>,
  foundationBias?: string,
  primarySphere?: string,
  gender?: MeetingCandidateGender,
): string {
  if (gender) return pickGenderedName(foundationBias ?? '', gender, rng, usedNames);
  return pickCulturalName(foundationBias ?? '', primarySphere ?? '', rng, usedNames);
}

// ─── Step 2: Dilemma Selection ────────────────────────────────────

// ── Resonance scoring constants (NFP #1) ──
//
// These moved here from the dormant `dilemmaSelection.ts` V2 module, which was
// deleted with them (THR-1213 slice 2): it held the only copy of this scoring
// and had zero production callers, so the weights had never priced a real deal.
// One home per knob — the vignette weight below is named for its own system.

/** Score per tag overlap between a dilemma's `emotionalRegister` and the hunger's tags. */
export const HUNGER_RESONANCE_WEIGHT = 2.0;

/** Score per tag overlap between a dilemma's `driveResonance` and the lens `driveTags`. */
export const DRIVE_RESONANCE_WEIGHT = 3.0;

/**
 * Chance a slot takes its *least* resonant candidate instead of its most.
 *
 * The variety valve, carried over from V2. A god who is always mirrored back at
 * themselves stops being a god with a perspective and becomes a filter; this is
 * the mechanical guarantee that resonance weighs the deal without dictating it.
 */
export const ANTI_RESONANCE_PROBABILITY = 0.15;

/** Deterministic jitter magnitude, for breaking ties inside a pool. */
export const RESONANCE_TIE_JITTER = 0.001;

/**
 * Score one candidate's resonance against the god's lens.
 *
 * Scores `emotionalRegister` — *not* the retired `hungerResonance`, which held
 * bare hunger ids and was compared against theme tags. Two disjoint
 * vocabularies, so this function's ancestor returned 0 for all 167 shipped
 * dilemmas, for every god, always (THR-1158). One tag space now.
 *
 * `DilemmaTemplate` does not declare `resonance` — only the enriched subtype
 * does — so this is a guarded read, the same shape as the `test` carriage
 * below. An unenriched template scores 0 and stays selectable: resonance
 * weighs, it never gates.
 */
export function scoreDilemmaResonance(
  template: DilemmaTemplate,
  lens: AscendantLens | undefined,
): number {
  if (!lens) return 0;
  const resonance = (template as Partial<EnrichedDilemmaTemplate>).resonance;
  if (!resonance) return 0;

  const hungerTags = new Set<string>(lens.hunger.dilemmaResonanceTags);
  const driveTags = new Set<string>(lens.driveTags);

  let score = 0;
  for (const tag of resonance.emotionalRegister) {
    if (hungerTags.has(tag)) score += HUNGER_RESONANCE_WEIGHT;
  }
  for (const tag of resonance.driveResonance) {
    if (driveTags.has(tag)) score += DRIVE_RESONANCE_WEIGHT;
  }
  return score;
}

/** One slot's pick, plus what the record needs to explain it. */
interface PoolPick {
  template: DilemmaTemplate;
  score: number;
  poolSize: number;
  antiResonance: boolean;
}

/**
 * Pick one template from a pool, weighted by resonance.
 *
 * **Draw-count discipline (NFP #3).** This runs on every pick whether or not a
 * lens is present, and consumes the same draws either way: one anti-resonance
 * roll, then one jitter draw per candidate. A lens changes only the *score*
 * term, never the shape of the stream — so passing a lens can never shift an
 * unrelated downstream pick, and the no-op gate's "this hunger's deal differs
 * from the no-lens deal at the same seed" comparison isolates resonance instead
 * of measuring stream drift. (That is the failure it would otherwise report as
 * a pass: with a lens-conditional draw count, *every* deal differs, and the
 * gate goes green while proving nothing.)
 *
 * With no lens every base score is 0, so the jitter alone orders the pool and
 * the pick is uniform over it — the same distribution as the plain
 * `floor(rng() * length)` this replaced, though not the same element.
 */
function pickFromPool(
  pool: readonly DilemmaTemplate[],
  lens: AscendantLens | undefined,
  rng: () => number,
): PoolPick | undefined {
  const antiResonance = rng() < ANTI_RESONANCE_PROBABILITY;
  if (pool.length === 0) return undefined;

  const scored = pool.map((template) => {
    const score = scoreDilemmaResonance(template, lens);
    return { template, score, sortKey: score + rng() * RESONANCE_TIE_JITTER };
  });
  scored.sort((a, b) => b.sortKey - a.sortKey);

  const winner = antiResonance ? scored[scored.length - 1] : scored[0];
  return {
    template: winner.template,
    score: winner.score,
    poolSize: pool.length,
    antiResonance,
  };
}

/**
 * Select dilemmas for a meeting encounter.
 * Ensures one dilemma targets the primary reach's value pair.
 * Fills remaining slots from reach-specific, domain-specific, and general pools.
 *
 * Thin wrapper over {@link selectDilemmasScored} for the callers that want only
 * the deal. Everything the lens changes is *which* eligible template wins a
 * slot — eligibility, count, slot structure and the THR-868 `test` carriage are
 * untouched.
 */
export function selectDilemmas(
  templates: DilemmaTemplate[],
  primaryReach: ReachDomain,
  secondaryReach: ReachDomain,
  sphere: SphereName,
  archetypeId: string,
  locationSubtype: string,
  seed: number,
  lens?: AscendantLens,
  tradeRole?: NpcRole,
): DilemmaInstance[] {
  return selectDilemmasScored(
    templates, primaryReach, secondaryReach, sphere, archetypeId, locationSubtype, seed, lens, tradeRole,
  ).dilemmas;
}

/**
 * THR-2196 — may this dilemma be dealt to a candidate of this trade? A dilemma
 * whose backstory casts the mortal in a trade (`castsTrade`) is dealt only to a
 * candidate holding one of those roles, so the meeting and the bonded sheet
 * never tell two trades. Trade-neutral dilemmas, candidates with no known trade
 * and the switch off all pass. Pure: no PRNG, so the draw stream is unchanged.
 */
export function dilemmaFitsTrade(template: DilemmaTemplate, tradeRole: NpcRole | undefined): boolean {
  if (!MEETING_DILEMMA_TRADE_GATE) return true;
  const casts = template.castsTrade;
  if (!casts || casts.length === 0) return true;
  if (!tradeRole) return true;
  return casts.includes(tradeRole);
}

/**
 * {@link selectDilemmas}, plus the {@link DilemmaSelectionRecord} explaining the
 * deal. Separate export rather than a changed return type so every existing
 * caller and test keeps working unchanged (NFP #6).
 */
export function selectDilemmasScored(
  templates: DilemmaTemplate[],
  primaryReach: ReachDomain,
  secondaryReach: ReachDomain,
  sphere: SphereName,
  archetypeId: string,
  locationSubtype: string,
  seed: number,
  lens?: AscendantLens,
  /** THR-2196 — the candidate's trade role; gates `castsTrade` dilemmas. Absent ⇒ no gate. */
  tradeRole?: NpcRole,
): { dilemmas: DilemmaInstance[]; record: DilemmaSelectionRecord } {
  const rng = createSeededRng(seed, 'dilemma_select');
  const slots: Array<DilemmaSelectionRecord['slots'][number]> = [];

  // Determine count (2-3)
  const count = MEETING_DILEMMA_COUNT_MIN +
    Math.floor(rng() * (MEETING_DILEMMA_COUNT_MAX - MEETING_DILEMMA_COUNT_MIN + 1));

  const selected: DilemmaTemplate[] = [];
  const usedIds = new Set<string>();

  // Helper: filter eligible templates
  const eligible = (t: DilemmaTemplate) =>
    !usedIds.has(t.id) &&
    (t.archetypeIds == null || t.archetypeIds.length === 0 || t.archetypeIds.includes(archetypeId)) &&
    (t.locationSubtypes == null || t.locationSubtypes.length === 0 || t.locationSubtypes.includes(locationSubtype)) &&
    dilemmaFitsTrade(t, tradeRole);

  // 1. One axiological dilemma targeting the primary reach's value pair
  const primaryPair = REACH_VALUE_PAIR[primaryReach];
  const axiologicalCandidates = templates.filter(t =>
    t.category === 'axiological' && t.targetValuePair === primaryPair && eligible(t)
  );
  const axioPick = pickFromPool(axiologicalCandidates, lens, rng);
  if (axioPick) {
    selected.push(axioPick.template);
    usedIds.add(axioPick.template.id);
    slots.push({
      templateId: axioPick.template.id,
      score: axioPick.score,
      poolSize: axioPick.poolSize,
      antiResonance: axioPick.antiResonance,
    });
  }

  // 2. Fill remaining slots from other categories
  const remainingNeeded = count - selected.length;
  const otherCandidates = templates.filter(t => eligible(t) && !usedIds.has(t.id));

  // Prefer diversity: try to pick from different categories
  const byCategory = new Map<string, DilemmaTemplate[]>();
  for (const t of otherCandidates) {
    const cat = byCategory.get(t.category) ?? [];
    cat.push(t);
    byCategory.set(t.category, cat);
  }

  // Priority: reach_specific matching primary/secondary, then domain_specific matching sphere, then general
  const prioritized: DilemmaTemplate[] = [];
  const reachSpecific = otherCandidates.filter(t =>
    t.category === 'reach_specific' && (t.targetReach === primaryReach || t.targetReach === secondaryReach)
  );
  const domainSpecific = otherCandidates.filter(t =>
    t.category === 'domain_specific' && t.targetSphere === sphere
  );
  const general = otherCandidates.filter(t => t.category === 'general');
  const otherAxio = otherCandidates.filter(t =>
    t.category === 'axiological' && !usedIds.has(t.id)
  );

  prioritized.push(...reachSpecific, ...domainSpecific, ...general, ...otherAxio);

  // Deduplicate
  const seen = new Set<string>();
  const uniquePrioritized = prioritized.filter(t => {
    if (seen.has(t.id) || usedIds.has(t.id)) return false;
    seen.add(t.id);
    return true;
  });

  // Pick remaining. The priority window is unchanged — category priority still
  // decides *which candidates compete* for a slot; resonance decides which of
  // them wins it.
  for (let i = 0; i < remainingNeeded && i < uniquePrioritized.length; i++) {
    const window = uniquePrioritized.slice(
      0,
      Math.min(uniquePrioritized.length, remainingNeeded * 3),
    );
    const pick = pickFromPool(window, lens, rng);
    if (pick) {
      selected.push(pick.template);
      usedIds.add(pick.template.id);
      slots.push({
        templateId: pick.template.id,
        score: pick.score,
        poolSize: pick.poolSize,
        antiResonance: pick.antiResonance,
      });
      uniquePrioritized.splice(uniquePrioritized.indexOf(pick.template), 1);
    }
  }

  // Fail-soft: if we don't have enough, pad with any remaining eligible.
  // A padded slot is recorded with score 0 and poolSize 0 — the record should
  // say "resonance did not choose this one" rather than omit the slot and make
  // the deal and the explanation different lengths.
  while (selected.length < MEETING_DILEMMA_COUNT_MIN) {
    const any = templates.find(t => eligible(t) && !usedIds.has(t.id));
    if (!any) break;
    selected.push(any);
    usedIds.add(any.id);
    slots.push({ templateId: any.id, score: 0, poolSize: 0, antiResonance: false });
  }

  // Convert to instances.
  //
  // `test` rides along when the source template has been converted (THR-868).
  // This mapper is an explicit field allowlist, so the field has to be named
  // here or the converted path is unreachable no matter how many templates
  // carry a test. `DilemmaTemplate` does not declare it — only the enriched
  // subtype does — hence the guarded read rather than a plain property access.
  //
  // `resonance` rides along for the same reason (THR-1712): the scene-art
  // pickers score on `resonance.emotionalRegister`, and with it dropped every
  // scene tied at 0 and the backdrop fell back to the test index.
  const dilemmas = selected.map(t => {
    const { test, resonance, riteText } = t as Partial<EnrichedDilemmaTemplate>;
    return {
      templateId: t.id,
      category: t.category,
      setup: t.setup,
      godVoice: t.godVoice,
      choices: t.choices,
      ...(test ? { test } : {}),
      ...(resonance ? { resonance } : {}),
      ...(riteText ? { riteText } : {}),
    };
  });

  return {
    dilemmas,
    record: {
      ...(lens ? { hungerId: lens.hunger.id } : {}),
      slots,
    },
  };
}

// ─── Step 2: Apply Dilemma Choice ─────────────────────────────────

/**
 * Apply a dilemma choice to the accumulated meeting state.
 * Returns the updated axiological profile shifts and gate tags.
 */
export function applyDilemmaChoice(
  state: MeetingEncounterState,
  dilemmaIndex: number,
  choiceId: string,
): DilemmaChoiceRecord | null {
  if (!state.dilemmas || dilemmaIndex >= state.dilemmas.length) return null;

  const dilemma = state.dilemmas[dilemmaIndex];
  const choice = dilemma.choices.find(c => c.id === choiceId);
  if (!choice) return null;

  // Build choice record
  const record: DilemmaChoiceRecord = {
    dilemmaId: dilemma.templateId,
    category: dilemma.category,
    choiceId,
    gateTags: choice.gateTags,
    axiologicalShifts: choice.axiologicalShifts,
    reachChanges: choice.reachChanges,
    traitSeeds: choice.traitSeeds,
  };

  return record;
}

/**
 * Apply accumulated dilemma choices to a candidate's base profile.
 * Returns the modified axiological profile.
 */
export function applyAxiologicalShifts(
  baseProfile: AxiologicalProfile,
  records: DilemmaChoiceRecord[],
): AxiologicalProfile {
  const result = { ...baseProfile };
  for (const record of records) {
    for (const [pair, shift] of Object.entries(record.axiologicalShifts)) {
      const key = pair as ValuePair;
      result[key] = Math.max(-1, Math.min(1, (result[key] ?? 0) + shift));
    }
  }
  return result;
}

/**
 * Apply accumulated reach changes from dilemma choices.
 */
export function applyReachChanges(
  baseCapabilities: Record<ReachDomain, number>,
  records: DilemmaChoiceRecord[],
): Record<ReachDomain, number> {
  const result = { ...baseCapabilities };
  for (const record of records) {
    if (record.reachChanges) {
      for (const [reach, delta] of Object.entries(record.reachChanges)) {
        const key = reach as ReachDomain;
        result[key] = Math.max(0, Math.min(1, (result[key] ?? 0) + delta));
      }
    }
  }
  return result;
}

// ─── Formative & Bond Tests (THR-868, WS6) ────────────────────────
//
// The meeting's converted beats resolve on the **same** attended ladder every
// WS2 encounter uses: `resolveAction` (sigmoid → d100 → OutcomeType) mapped to
// `StepOutcome` by the canonical `mapResolverOutcomeToStep`, with the committed
// hand's named deltas summed into `actionModifiers` and any rider applied after.
// There is no meeting-local resolver and no second band table — a parallel
// ladder here would drift from the one the rest of the game teaches.

// The three resolution inputs this ladder rolls against —
// `MEETING_TEST_CAPABILITY`, `MEETING_TEST_SPHERE_FACTOR`, `MEETING_TEST_REACH`
// (plus the `MEETING_TEST_ACTOR_ID` stand-in) — are imported from
// `meeting-nudge-constants.ts`. They were module-private here until the stage
// adapter needed them: the forecast word the player reads is computed from the
// same three values, so a UI-side copy would let the shown forecast drift from
// the band this function actually rolls. One definition, both readers.

/**
 * Net pole lean of a played hand.
 *
 * Cards with no `poleLean` abstain — they move the odds without arguing for an
 * outcome. A tie counts as `'none'`: a god who pulled equally both ways has not
 * chosen, and gets pure fate rather than a silent tiebreak toward pole `a`.
 */
export function computeNetPoleLean(
  nudges: readonly MeetingStepNudge[],
  playedNudgeIds: readonly string[],
): MeetingPoleLean {
  // THR-894: the summing itself lives in `poleLean.ts`, shared with agent-decided
  // branches. The meeting passes no axis — a `FormativeTest` declares one
  // `valuePair` for the whole beat, which is what makes its cards' `'a' | 'b'`
  // shorthand meaningful — and no epsilon, because unweighted cards make an exact
  // tie the only neutral case. Same rule, one implementation.
  return classifyNetLean(sumHandLean(nudges, playedNudgeIds));
}

/**
 * The one `ResolutionInput` a meeting test rolls against (THR-1714).
 *
 * Three readers share it: the band roll below, the two forecasts stamped on
 * each outcome, and `buildMeetingNudgePhaseModel`, which shows the player the
 * forecast word before they commit. One builder means the word read before the
 * roll, the word the fate line quotes, and the band rolled cannot drift apart.
 *
 * Pure; takes no rng draw.
 */
export function meetingResolutionInput(difficulty: number, nudgeDelta: number): ResolutionInput {
  return {
    actorId: MEETING_TEST_ACTOR_ID,
    domain: MEETING_TEST_REACH,
    capability: MEETING_TEST_CAPABILITY,
    difficulty: Math.max(0, Math.min(1, Number.isFinite(difficulty) ? difficulty : 0.5)),
    sphereFactor: MEETING_TEST_SPHERE_FACTOR,
    actionModifiers: nudgeDelta,
  };
}

/** Summed `forecastDelta` of a played hand. Unknown ids contribute nothing. */
function handNudgeDelta(
  nudges: readonly MeetingStepNudge[],
  playedNudgeIds: readonly string[],
): number {
  const byId = new Map(nudges.map((n) => [n.id, n]));
  return playedNudgeIds.reduce((sum, id) => sum + (byId.get(id)?.forecastDelta ?? 0), 0);
}

/**
 * The forecast going in, with and without the hand (THR-1714). Both use the
 * pure `forecastAction` on the exact input the band rolls against, so neither
 * touches `rng` — every seeded meeting keeps its draw order.
 */
function meetingForecastTiers(
  difficulty: number,
  nudges: readonly MeetingStepNudge[],
  playedNudgeIds: readonly string[],
): { baseForecastTier: ForecastTier; handForecastTier: ForecastTier } {
  return {
    baseForecastTier: forecastAction(meetingResolutionInput(difficulty, 0)).forecastTier,
    handForecastTier: forecastAction(
      meetingResolutionInput(difficulty, handNudgeDelta(nudges, playedNudgeIds)),
    ).forecastTier,
  };
}

/**
 * Resolve one band on the shared attended ladder, given a hand.
 *
 * Returns the post-rider `StepOutcome`. Riders take **zero** rng draws (WS0
 * semantics), so the d100 a given seed produces is identical with or without
 * them — only the band mapping changes.
 */
function resolveMeetingBand(
  difficulty: number,
  nudges: readonly MeetingStepNudge[],
  playedNudgeIds: readonly string[],
  rng: () => number,
): StepOutcome {
  const result = resolveAction(
    meetingResolutionInput(difficulty, handNudgeDelta(nudges, playedNudgeIds)),
    rng,
    undefined,
    'encounter',
  );

  // `rollBreakdown` is optional on `ResolutionResult`; absent means "no
  // near-miss information", which maps to the ordinary success/failure bands.
  const band = mapResolverOutcomeToStep(result.outcome, result.rollBreakdown?.nearMiss ?? false);
  // `selectActiveRider` reads a `{ nudges }` shape — `MeetingStepNudge` is
  // structurally a `StepNudge`, which is the whole point of the local extension.
  const rider = selectActiveRider({ nudges }, playedNudgeIds, 'meeting.formative_test');
  return applyRider(band, rider);
}

/** Which pole a band writes, given how the hand leaned and a seeded coin. */
function resolveWrittenPole(
  netLean: MeetingPoleLean,
  band: StepOutcome,
  rng: () => number,
): 'a' | 'b' {
  const magnitude = MEETING_POLE_SHIFT_BY_BAND[band] ?? 0;
  // A zero-lean hand gets pure fate: the coin picks the pole outright, and the
  // band only decides how hard it lands. Drawing the coin unconditionally would
  // desynchronise the stream between leaned and unleaned hands, so it is drawn
  // only on this branch — the one place its value is used.
  if (netLean === 'none') {
    return rng() < MEETING_NEUTRAL_LEAN_COIN ? 'a' : 'b';
  }
  const leaned = netLean;
  const opposite = leaned === 'a' ? 'b' : 'a';
  // Negative magnitude means the moment broke the other way.
  return magnitude >= 0 ? leaned : opposite;
}

/** Prose slot for a resolved formative test. */
function selectFormativeProse(
  test: FormativeTest,
  band: StepOutcome,
  writtenPole: 'a' | 'b',
): string {
  const magnitude = MEETING_POLE_SHIFT_BY_BAND[band] ?? 0;
  const prose = test.bandProse;
  if (magnitude > 0 && band === 'success_at_cost') return prose.tempered;
  if (magnitude >= 0) return writtenPole === 'a' ? prose.cleanA : prose.cleanB;
  if (band === 'near_miss') return prose.tempered;
  return writtenPole === 'a' ? prose.brokenIntoA : prose.brokenIntoB;
}

/**
 * Resolve a formative test — a present-tense trial the god leans and fate settles.
 *
 * Pure and seeded: same test + same played hand + same seed → same outcome, every
 * time (NFP #3). The caller owns the essence spend; `essenceSpent` here is what
 * the played hand *costs*, computed from the authored cards.
 */
export function resolveFormativeTest(
  test: FormativeTest,
  testIndex: number,
  templateId: string,
  playedNudgeIds: readonly string[],
  seed: number,
): FormativeOutcome {
  const rng = createSeededRng(seed, `meeting_test_${testIndex}`);
  const netLean = computeNetPoleLean(test.nudges, playedNudgeIds);
  const band = resolveMeetingBand(test.difficulty, test.nudges, playedNudgeIds, rng);
  const writtenPole = resolveWrittenPole(netLean, band, rng);

  const magnitude = Math.abs(MEETING_POLE_SHIFT_BY_BAND[band] ?? 0);
  // Sign is relative to pole `a`, matching `AxiologicalProfile` polarity: the
  // first-named pole of a `ValuePair` is the positive direction.
  const shift = writtenPole === 'a' ? magnitude : -magnitude;

  return {
    testIndex,
    templateId,
    valuePair: test.valuePair,
    netLean,
    playedNudgeIds: [...playedNudgeIds],
    band,
    writtenPole,
    shift,
    quintessenceErosion: MEETING_SCAR_EROSION_BY_BAND[band] ?? 0,
    essenceSpent: totalNudgeCost({ nudges: test.nudges }, playedNudgeIds),
    prose: selectFormativeProse(test, band, writtenPole),
    ...meetingForecastTiers(test.difficulty, test.nudges, playedNudgeIds),
  };
}

/**
 * Resolve the bond test — the climax.
 *
 * The bond **always forms**. Fate decides only how the mortal receives it, and
 * every band including the worst produces a real relationship: a defiant First
 * still bonds, and defies you.
 *
 * Fail-soft: a malformed template (a reception slot missing its content) falls
 * back to `bargain` rather than throwing, so the meeting can never dead-end on
 * its own last beat.
 */
export function resolveBondTest(
  bondTest: BondTest,
  playedNudgeIds: readonly string[],
  seed: number,
): BondOutcome {
  const rng = createSeededRng(seed, 'meeting_bond');
  const band = resolveMeetingBand(bondTest.difficulty, bondTest.nudges, playedNudgeIds, rng);

  const mapped = BOND_RECEPTION_BY_BAND[band] ?? BOND_RECEPTION_FALLBACK;
  let reception: BondReception = mapped;
  let content = bondTest.receptions[reception];
  if (!content) {
    console.warn(
      `[meetingEncounter] bond test '${bondTest.id}' has no content for reception '${reception}' — falling back to '${BOND_RECEPTION_FALLBACK}'`,
    );
    reception = BOND_RECEPTION_FALLBACK;
    content = bondTest.receptions[BOND_RECEPTION_FALLBACK];
  }

  return {
    band,
    reception,
    playedNudgeIds: [...playedNudgeIds],
    essenceSpent: totalNudgeCost({ nudges: bondTest.nudges }, playedNudgeIds),
    prose: content?.prose ?? '',
    traitSeed: content?.traitSeed ?? '',
    ...meetingForecastTiers(bondTest.difficulty, bondTest.nudges, playedNudgeIds),
  };
}

/**
 * Fold resolved test outcomes into a `MeetingEncounterResult`.
 *
 * Runs *after* `buildNarrativeResult`, which already applied the legacy dilemma
 * shifts — a converted meeting simply has no legacy records to apply, so the two
 * paths compose instead of competing. Never mutates its input.
 *
 * Scarring accumulates across the formative tests and clamps at
 * `MEETING_QUINTESSENCE_FLOOR`: a First can be marked by a bad meeting but never
 * starts `critical` or `broken` (grill verdict 6).
 */
export function applyMeetingOutcomes(
  result: MeetingEncounterResult,
  formativeOutcomes: readonly FormativeOutcome[],
  bondOutcome: BondOutcome | undefined,
): MeetingEncounterResult {
  const axiologicalProfile = { ...result.axiologicalProfile };
  let erosion = 0;

  for (const outcome of formativeOutcomes) {
    const current = axiologicalProfile[outcome.valuePair] ?? 0;
    axiologicalProfile[outcome.valuePair] = Math.max(-1, Math.min(1, current + outcome.shift));
    erosion += outcome.quintessenceErosion;
  }

  // The reception seed joins the dilemma and spark seeds in the one accumulator
  // `createAgentFromMeeting` lands on the agent node as `narrativeDescriptors`
  // (THR-872). Producers stay generic — none of them needs to know where the
  // channel terminates.
  const traitSeeds = [...result.traitSeeds];
  if (bondOutcome?.traitSeed) traitSeeds.push(bondOutcome.traitSeed);

  const startingQuintessence = erosion > 0
    ? Math.max(MEETING_QUINTESSENCE_FLOOR, QUINTESSENCE_DEFAULT - erosion)
    : undefined;

  return {
    ...result,
    axiologicalProfile,
    traitSeeds,
    startingQuintessence,
    bondReception: bondOutcome?.reception,
    ...(bondOutcome ? { bondOutcome: { ...bondOutcome } } : {}),
    meetingChoiceRecord: {
      ...result.meetingChoiceRecord,
      formativeOutcomes: formativeOutcomes.map((o) => ({ ...o })),
      bondReception: bondOutcome?.reception,
    },
  };
}

// ─── Step 4: Create Agent ─────────────────────────────────────────

/**
 * Order-preserving dedupe of the meeting's accumulated `traitSeeds`.
 *
 * A First can reach the same descriptor twice — two dilemmas in different
 * categories may both seed `steadfast` — and the landed list is read as a set of
 * things true about this person, not a tally. Blank entries are dropped so a
 * content typo cannot put an empty chip on the profile.
 */
function normalizeNarrativeDescriptors(seeds: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const seed of seeds) {
    const trimmed = seed?.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
  }
  return out;
}

/**
 * Create the final agent from a completed meeting encounter.
 * Adds the agent node, thread edge, and located_at edge to the graph.
 * Returns the new agent's node ID.
 */
export function createAgentFromMeeting(
  graph: WorldGraph,
  result: MeetingEncounterResult,
  ascendantId: string,
  tick: number,
): string {
  // NFP #3: Determinism — agent IDs come from a tick+sequence counter.
  const agentId = `ind_meeting_${tick}_${meetingCounter++}`;

  const descriptors = normalizeNarrativeDescriptors(result.traitSeeds ?? []);

  // Create agent node with standard individual properties
  graph.addNode({
    id: agentId,
    type: 'actor',
    name: result.name,
    properties: {
      actorType: 'individual',
      axiologicalProfile: result.axiologicalProfile,
      domainCapabilities: Object.fromEntries(
        Object.entries(result.reachCapabilities).map(([k, v]) => [k, Math.round(v * 100)])
      ),
      locationId: result.locationId,
      narrativeArchetype: result.archetypeId,
      cooperationStrategy: result.cooperationStrategy,
      reputationScore: DEFAULT_REPUTATION,
      primaryReach: result.primaryReach,
      secondaryReach: result.secondaryReach,
      sphere: result.sphere,
      flavorChoices: result.flavorChoices ?? null,
      portraitAssetPath: result.portraitAssetPath ?? null,
      // Who the First is drawn as (THR-1712) — the prose resolvers read
      // `gender` for pronouns, so the world keeps calling her "she" after the
      // meeting. Spread so a legacy result without one leaves the node neutral.
      ...(result.gender ? { gender: result.gender } : {}),
      appearanceSeed: result.appearanceSeed,
      createdByMeeting: true,
      // Formative-test scarring (THR-868). Spread rather than written
      // unconditionally so an unscarred First carries no `quintessence`
      // property at all and the existing `QUINTESSENCE_DEFAULT` fallback
      // applies — the legacy path's node shape is unchanged.
      ...(result.startingQuintessence !== undefined
        ? { quintessence: result.startingQuintessence }
        : {}),
      // The meeting's accumulated `traitSeeds`, landed (THR-872). Before this
      // the field had three producers and no consumer, so every descriptor the
      // meeting authored — across 167 dilemma templates, every spark vision, and
      // the bond reception — was discarded at the graph boundary.
      //
      // ─── Why a property and not `has_trait` edges (load-bearing) ───────────
      // These are free-text narrative descriptors, not trait refs: 366 distinct
      // authored values (`cold_clarity`, `market_eye`, `oath-keeper`) against a
      // registered trait vocabulary that is namespaced (`trait.core.*`) and
      // deliberately closed. Landing them as traits would mean either minting 366
      // trait definitions that carry none of the scoring or domain semantics a
      // trait is defined by, or mapping-and-killing — discarding authored content
      // to fit a vocabulary it was never written against (NFP #6, additive over
      // destructive). They are character description, so they land as description
      // and surface in prose (NFP #5).
      //
      // Consequence to keep true: these values are NOT trait refs and must never
      // be fed to `resolveTraitPredicate` or `validateTraitRefs` — doing so would
      // register 366 dead refs. `agentDetail.ts` keeps them in their own list,
      // separate from `getAgentTraitNames`, for exactly that reason.
      ...(descriptors.length > 0 ? { narrativeDescriptors: descriptors } : {}),
    },
  });

  // Create located_at edge
  graph.addEdge({
    id: `${agentId}_located_at_${result.locationId}`,
    source: agentId,
    target: result.locationId,
    type: 'located_at',
    properties: {},
  });

  // Create thread edge (ascendant → mortal) with court position 'the_first'
  graph.addEdge({
    id: `edge_thread_${ascendantId}_${agentId}`,
    source: ascendantId,
    target: agentId,
    type: 'thread',
    properties: {
      courtPosition: 'the_first',
      tier: 1,
      ticksAtCurrentTier: 0,
      establishedTick: tick,
      totalEssenceSpent: 0,
      maintenanceCurrent: true,
      awareness: 'faith',
      readBackstoryTier: 0,
      // THR-1715: The First is born asking — her story chapters stop the world
      // and open the encounter veil. Both writers (bond and dev seed) agree, so
      // the dev route matches the player's path.
      attentionMode: 'pause',
      storyPhase: 'call',
      meetingChoiceRecord: result.meetingChoiceRecord,
      beatHistory: [],
    },
  });

  // The god's presence comes to stand where the First is, so her first stories fall
  // inside the circle of influence (`PRESENCE_STARTS_BESIDE_FIRST`).
  standPresenceBeside(graph, ascendantId, agentId);
  // And it stands with her from here on, until the player walks it elsewhere (`GOD_STANDS_WITH_A_MORTAL`).
  standWith(graph, ascendantId, agentId, tick);

  // THR-1644 S1 (D1): create, then apply — the meeting is the first and richest
  // rite, landed by the same writer as every other. The tests and the spark are
  // already folded into the node above (`applyMeetingOutcomes`, scale 1), so the
  // writer skips steps 1–3 and lands the bond reception — absent on legacy-path
  // threads, which is a meaningful distinction (see `MeetingChoiceRecord`) —
  // plus the rite's bookkeeping. Pinned by `meetingWriterGolden.thr1644.test.ts`.
  const ordinal = noteThreadBound(graph, ascendantId);
  // THR-1755 (D5): The First's mark is the spark's reach. The spark is folded into
  // the node already, so the writer is told the reach rather than handed a spark.
  const sparkReach = SPARK_VISION_CATALOG
    .find(v => v.id === result.meetingChoiceRecord?.sparkVisionId)?.reachInvestment;
  applyThreadingRite(graph, {
    agentId,
    ascendantId,
    tick,
    shape: riteShapeFor(ordinal, true),
    ordinal,
    viaMeeting: true,
    ...(sparkReach ? { markReach: sparkReach } : {}),
    ...(result.bondOutcome ? { bondOutcome: result.bondOutcome } : {}),
    ...(result.bondReception !== undefined ? { reception: result.bondReception } : {}),
    handPlayed: (result.bondOutcome?.playedNudgeIds.length ?? 0) > 0
      || (result.meetingChoiceRecord?.formativeOutcomes ?? []).some(o => o.playedNudgeIds.length > 0),
    outcomesPrefolded: true,
  });

  emitMeetingResolutionTraces(result, agentId, tick);

  // THR-1982 — the trade the player read lands before Means is born, so a healer
  // First is born with a healer's Means (`giveBirthMeans` reads `npcRole`).
  writeFirstTrade(graph, agentId, result.trade, result.vignetteId ?? null, tick);

  // THR-1936 — The First is minted after world creation's birth pass, so it is born
  // with Means here, like every other decider.
  giveBirthMeans(graph, agentId, tick);

  return agentId;
}

/** Forecast recorded on a trace whose outcome predates the forecast fields. */
const MEETING_TRACE_FORECAST_FALLBACK: ForecastTier = 'uncertain';

/**
 * Emit the meeting's two resolution traces (THR-1714), declared by THR-868 and
 * never emitted until now: one `meeting.test_resolved` per formative test and
 * one `meeting.bond_resolved` per completed meeting, each carrying the forecast
 * going in and the key of the fate line the player read.
 *
 * Emitted here, at the fold, rather than from the React beats: the agent id the
 * traces attach to exists only now, and the beats stay trace-free. An outcome
 * array that is absent (a legacy-path meeting, or one in flight from before this
 * change) emits nothing. Tracing is never on the critical path — `emitTrace` is
 * a no-op while tracing is off, and the agent is already written.
 */
function emitMeetingResolutionTraces(
  result: MeetingEncounterResult,
  agentId: string,
  tick: number,
): void {
  for (const o of result.meetingChoiceRecord?.formativeOutcomes ?? []) {
    const line = selectFormativeFateLine(o, result.name);
    emitTrace({
      category: 'meeting.test_resolved',
      tick,
      agentId,
      summary: `${result.name}: test ${o.testIndex + 1} resolved ${o.band}, wrote pole ${o.writtenPole} (lean ${o.netLean}) — ${line.key}`,
      testIndex: o.testIndex,
      templateId: o.templateId,
      valuePair: o.valuePair,
      netLean: o.netLean,
      playedNudgeIds: [...o.playedNudgeIds],
      band: o.band,
      writtenPole: o.writtenPole,
      shift: o.shift,
      quintessenceErosion: o.quintessenceErosion,
      essenceSpent: o.essenceSpent,
      baseForecastTier: o.baseForecastTier ?? MEETING_TRACE_FORECAST_FALLBACK,
      handForecastTier: o.handForecastTier ?? MEETING_TRACE_FORECAST_FALLBACK,
      fateLineKey: line.key,
    });
  }

  const bond = result.bondOutcome;
  if (bond) {
    const line = selectBondFateLine(bond, result.name);
    emitTrace({
      category: 'meeting.bond_resolved',
      tick,
      agentId,
      summary: `${result.name}: bond resolved ${bond.band}, received as ${bond.reception} — ${line.key}`,
      band: bond.band,
      receptionId: bond.reception,
      playedNudgeIds: [...bond.playedNudgeIds],
      startingQuintessence: result.startingQuintessence ?? QUINTESSENCE_DEFAULT,
      baseForecastTier: bond.baseForecastTier ?? MEETING_TRACE_FORECAST_FALLBACK,
      handForecastTier: bond.handForecastTier ?? MEETING_TRACE_FORECAST_FALLBACK,
      fateLineKey: line.key,
    });
  }
}

// ─── Narrative Candidate Generation ─────────────────────────────────

/** Number of narrative candidates to show the player. */
const NARRATIVE_CANDIDATE_COUNT = 3;

/**
 * Score multiplier applied to vignettes that resonate with the active Hunger.
 *
 * Named for its system (THR-1213 slice 2). It was `HUNGER_RESONANCE_WEIGHT` —
 * the third symbol of that name in the tree, and the only live one — which meant
 * tuning "the hunger resonance weight" could silently mean the candidate
 * vignettes or the dilemma deal. One knob, one name, one system.
 */
const VIGNETTE_HUNGER_RESONANCE_WEIGHT = 2.0;

/**
 * Generate 3 narrative candidates biased by Hunger resonance.
 * Vignettes that list `hungerId` in their `hungerResonance` array receive a
 * higher score and are more likely to appear.  The RNG ensures determinism
 * for the same seed while still producing different results across seeds.
 */
export function generateNarrativeCandidates(
  hungerId: string,
  cultureId: string,
  seed: number,
  foundationBias?: string,
  primarySphere?: string,
): NarrativeCandidate[] {
  const rng = mulberry32(seed ^ 0x4d454554); // 'MEET' salt

  // Score vignettes by Hunger resonance
  const scored = CANDIDATE_VIGNETTES.map(v => {
    // Read boundary: hungerId arrives as an untyped string (identity or stub).
    const resonance = (v.hungerResonance as readonly string[]).includes(hungerId)
      ? VIGNETTE_HUNGER_RESONANCE_WEIGHT
      : 0;
    const jitter = rng() * 0.5;
    return { vignette: v, score: resonance + jitter };
  });

  scored.sort((a, b) => b.score - a.score);

  // Pick top candidates, preferring diversity of primary reach
  const selected: CandidateVignette[] = [];
  const usedPrimaryReaches = new Set<string>();

  for (const { vignette } of scored) {
    if (selected.length >= NARRATIVE_CANDIDATE_COUNT) break;
    if (usedPrimaryReaches.has(vignette.primaryReach) && selected.length < NARRATIVE_CANDIDATE_COUNT - 1) {
      const remaining = scored.filter(s =>
        !selected.includes(s.vignette) && !usedPrimaryReaches.has(s.vignette.primaryReach),
      );
      if (remaining.length > 0) continue;
    }
    selected.push(vignette);
    usedPrimaryReaches.add(vignette.primaryReach);
  }

  // Fill if diversity filter was too aggressive
  if (selected.length < NARRATIVE_CANDIDATE_COUNT) {
    for (const { vignette } of scored) {
      if (selected.length >= NARRATIVE_CANDIDATE_COUNT) break;
      if (!selected.includes(vignette)) {
        selected.push(vignette);
      }
    }
  }

  const usedNames = new Set<string>();

  return selected.map((vignette, i) => {
    const archetypeKey = `${vignette.primaryReach}_${vignette.secondaryReach}`;
    const archetypeId = ARCHETYPE_NAME_MAP[archetypeKey] ?? 'Wanderer';
    const axiologicalSeed = generateAxiologicalProfile(rng);
    const reachCapabilities = generateReachCapabilities(vignette.primaryReach, vignette.secondaryReach, rng);
    const cooperationStrategy = assignCooperationStrategy(archetypeId, axiologicalSeed, rng);
    const name = generateCandidateName(rng, usedNames, foundationBias, primarySphere, vignette.gender);

    return {
      tempId: `candidate_${seed}_${i}`,
      name,
      archetypeId,
      cultureId,
      primaryReach: vignette.primaryReach,
      secondaryReach: vignette.secondaryReach,
      sphere: deriveSphereFromReaches(vignette.primaryReach, vignette.secondaryReach, rng),
      vignetteText: vignette.prose,
      epithet: vignette.epithet,
      imageAssetPath: vignette.imageAssetPath,
      placeholderGradient: vignette.placeholderGradient,
      gender: vignette.gender,
      trade: { ...vignette.trade },
      vignetteId: vignette.id,
      axiologicalSeed,
      reachCapabilities,
      cooperationStrategy,
      appearanceSeed: Math.floor(rng() * 2147483647),
    };
  });
}

/** Derive a sphere from primary/secondary reach using canonical affinity map. */
function deriveSphereFromReaches(
  primary: ReachDomain,
  _secondary: ReachDomain,
  rng: () => number,
): SphereName {
  const REACH_SPHERE_MAP: Record<string, SphereName[]> = {
    iron:   ['force', 'matter'],
    gold:   ['matter', 'energy'],
    shadow: ['entropy', 'mind'],
    veil:   ['spirit', 'mind'],
    heart:  ['life', 'spirit'],
    eye:    ['mind', 'time'],
    stone:  ['matter', 'time'],
    star:   ['spirit', 'light'],
  };
  const options = REACH_SPHERE_MAP[primary] ?? ['force'];
  return options[Math.floor(rng() * options.length)];
}

/**
 * Generate reach-matched spark visions for the player to choose from.
 * Returns 3 visions whose `requiredPrimaryReach` matches the candidate's
 * primary reach.  If fewer than 3 matching visions exist, fills from the
 * rest of the catalog using a seeded shuffle.
 */
export function generateSparkVisions(
  primaryReach: ReachDomain,
  _ascendantPrimarySphere: SphereName,
  seed: number,
): SparkVision[] {
  const matching = SPARK_VISION_CATALOG.filter(
    v => v.requiredPrimaryReach === primaryReach,
  );

  if (matching.length >= 3) {
    return matching.slice(0, 3);
  }

  const rng = mulberry32(seed ^ 0x5350524b); // 'SPRK' salt
  const others = SPARK_VISION_CATALOG.filter(
    v => v.requiredPrimaryReach !== primaryReach,
  );
  // Fisher-Yates shuffle for deterministic ordering
  const shuffled = [...others];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const result = [...matching];
  for (const v of shuffled) {
    if (result.length >= 3) break;
    result.push(v);
  }
  return result.slice(0, 3);
}

/**
 * Put the chosen candidate's own face on every path card (THR-1712).
 *
 * The catalog's vision portraits are fixed per reach and depict whoever the
 * art happened to show — two men on the binding card for a woman the player
 * picked by her face. Image doctrine ruling 10 already says the candidate
 * portrait chosen at Sensing is the only human likeness the flow shows, so the
 * path frame keeps its scene backdrop and prose and takes the candidate's
 * portrait. Pure; a candidate without a portrait leaves the vision unchanged.
 */
export function bindSparkVisionsToCandidate(
  visions: readonly SparkVision[],
  candidate: Pick<NarrativeCandidate, 'imageAssetPath' | 'placeholderGradient'>,
): SparkVision[] {
  if (!candidate.imageAssetPath) return [...visions];
  return visions.map(v => ({
    ...v,
    portraitAssetPath: candidate.imageAssetPath,
    portraitPlaceholder: candidate.placeholderGradient || v.portraitPlaceholder,
  }));
}

/**
 * Input shape for buildNarrativeResult.
 */
export interface NarrativeResultInput {
  candidate: NarrativeCandidate;
  vision: SparkVision;
  dilemmaChoices: DilemmaChoiceRecord[];
  editedName: string | undefined;
  locationId: string;
  ascendantSphere: SphereName;
  tick: number;
}

/**
 * Assemble a MeetingEncounterResult from the narrative-flow choices.
 * Applies dilemma axiological shifts, the spark vision's reach investment,
 * and collects all founding gate tags and trait seeds.
 */
export function buildNarrativeResult(input: NarrativeResultInput): MeetingEncounterResult {
  const { candidate, vision, dilemmaChoices, editedName, locationId, ascendantSphere, tick } = input;

  // Apply dilemma axiological shifts
  let profile = { ...candidate.axiologicalSeed };
  for (const choice of dilemmaChoices) {
    for (const [pair, shift] of Object.entries(choice.axiologicalShifts)) {
      const current = profile[pair as ValuePair] ?? 0;
      profile[pair as ValuePair] = Math.max(-1, Math.min(1, current + (shift ?? 0)));
    }
  }

  // Apply vision reach investment
  const reachCapabilities = { ...candidate.reachCapabilities };
  reachCapabilities[vision.reachInvestment] = Math.min(
    1,
    (reachCapabilities[vision.reachInvestment] ?? 0) + vision.investmentAmount,
  );

  const foundingGateTags = dilemmaChoices.flatMap(c => c.gateTags);
  const traitSeeds = [
    ...dilemmaChoices.flatMap(c => c.traitSeeds ?? []),
    ...vision.traitGrants,
  ];

  const meetingChoiceRecord: MeetingChoiceRecord = {
    encounterTick: tick,
    locationId,
    candidateIndex: 0,
    archetypeId: candidate.archetypeId,
    dilemmaChoices,
    sparkVisionId: vision.id,
    ascendantSphere,
    foundingGateTags,
    primaryReach: candidate.primaryReach,
    secondaryReach: candidate.secondaryReach,
    ...(candidate.vignetteId ? { vignetteId: candidate.vignetteId } : {}),
  };

  return {
    name: editedName ?? candidate.name,
    archetypeId: candidate.archetypeId,
    cultureId: candidate.cultureId,
    axiologicalProfile: profile,
    reachCapabilities,
    primaryReach: candidate.primaryReach,
    secondaryReach: candidate.secondaryReach,
    sphere: candidate.sphere,
    cooperationStrategy: candidate.cooperationStrategy,
    foundingGateTags,
    traitSeeds,
    portraitAssetPath: candidate.imageAssetPath,
    ...(candidate.gender ? { gender: candidate.gender } : {}),
    ...(candidate.trade ? { trade: { ...candidate.trade } } : {}),
    ...(candidate.vignetteId ? { vignetteId: candidate.vignetteId } : {}),
    appearanceSeed: candidate.appearanceSeed,
    meetingChoiceRecord,
    locationId,
  };
}

// ─── State Machine Helpers ────────────────────────────────────────

/**
 * Create initial meeting encounter state.
 *
 * The new narrative flow generates candidates via the orchestrator during
 * the sensing beat, so we no longer derive intent here.
 */
export function createMeetingEncounterState(
  locationId: string,
  ascendantId: string,
  tick: number,
): MeetingEncounterState {
  return {
    id: `meeting_${tick}_${locationId}`,
    currentStep: 'sensing',
    locationId,
    ascendantId,
    startedTick: tick,
    status: 'active',
  };
}

/**
 * Location subtypes where the Meet-The-First beat can open.
 *
 * The dilemmas describe merchants, guards, children and councils, so the beat
 * needs a place people actually live. Exported (THR-874) because the GameView
 * auto-trigger and the `?firstunmet` dev seeder both gate on it — they held
 * separate inline copies, and a drift between them silently made the beat
 * unreachable from the one dev URL built to reach it.
 */
export const MEETING_SETTLED_LOCATION_SUBTYPES: readonly string[] = [
  'town', 'city', 'hamlet', 'village', 'capital',
  'port', 'outpost', 'fortress', 'monastery', 'trading_post',
];

/**
 * True once the ascendant holds a `thread` edge at court position `the_first`
 * (THR-1605 S1). The one read of "has the player met their First?" — the doom
 * wake (S2), the spine gift gates (S4) and the first-screen reveal (S5) all ask
 * through here rather than re-scanning thread edges inline.
 */
export function isFirstBonded(graph: WorldGraph, ascendantId: string): boolean {
  return getFirstId(graph, ascendantId) !== null;
}

/** The First's node id — the target of the god's `the_first` thread — or null before the bond (THR-1837). */
export function getFirstId(graph: WorldGraph, ascendantId: string): string | null {
  const edge = graph.getOutgoingEdges(ascendantId, 'thread').find(e =>
    (e.properties.courtPosition as string) === 'the_first',
  );
  return edge ? edge.target : null;
}

/** Result of {@link pickMeetingLocation}: the settlement and why it won. */
export interface MeetingLocationPick {
  readonly locationId: string;
  /** Hex distance from the avatar's resolved hex (or the map centre, see below). */
  readonly hexDistance: number;
  /** True when the settlement carries a current culture. */
  readonly cultured: boolean;
}

function hexOf(node: GraphNode | undefined): HexCoord | null {
  const col = node?.properties.hexCol;
  const row = node?.properties.hexRow;
  return typeof col === 'number' && typeof row === 'number' ? { col, row } : null;
}

function hasCurrentCulture(graph: WorldGraph, locationId: string): boolean {
  return graph.getOutgoingEdges(locationId, 'belongs_to').some(e =>
    (e.properties.cultureLayer as string | undefined) === 'current',
  );
}

/**
 * Pick the settlement where the Meet-The-First beat takes place (THR-1605 S1).
 *
 * The god *senses* the three souls from a height and the candidates are born at
 * the meeting location, so the avatar does not have to stand there. The meeting
 * goes to the settlement nearest the avatar, which keeps every
 * `{agent.location}` line in the dilemma library true as written.
 *
 * - Candidates: outer-tier Locations (`getLocationNodes`, never a Place) whose
 *   subtype is in {@link MEETING_SETTLED_LOCATION_SUBTYPES}.
 * - Score: hex distance from the avatar's hex, resolved upward through
 *   `located_at` → parent Location. With no resolvable avatar hex, distance is
 *   measured from the centre of the settlements' bounding box (fail-soft).
 * - A settlement with a current culture within
 *   {@link MEETING_CULTURED_PREFERENCE_RADIUS} beats a nearer uncultured one.
 * - Ties break on node id: deterministic, no PRNG (NFP #3).
 *
 * Returns `null` when no settlement exists; the caller falls back to the
 * avatar's own location. Never throws.
 */
export function pickMeetingLocation(
  graph: WorldGraph,
  ascendantId: string,
): MeetingLocationPick | null {
  const settlements = getLocationNodes(graph)
    .map(node => ({ node, hex: hexOf(node) }))
    .filter((c): c is { node: GraphNode; hex: HexCoord } =>
      c.hex !== null
      && MEETING_SETTLED_LOCATION_SUBTYPES.includes(c.node.properties.locationSubtype as string));
  if (settlements.length === 0) return null;

  let origin: HexCoord | null = null;
  const avatarId = graph.getIncomingEdges(ascendantId, 'avatar_of')[0]?.source;
  const locEdge = avatarId ? graph.getOutgoingEdges(avatarId, 'located_at')[0] : undefined;
  if (locEdge) {
    const at = graph.getNode(locEdge.target);
    origin = hexOf(at) ?? hexOf(resolveToParentLocation(graph, at));
  }
  if (!origin) {
    const cols = settlements.map(s => s.hex.col);
    const rows = settlements.map(s => s.hex.row);
    origin = {
      col: Math.round((Math.min(...cols) + Math.max(...cols)) / 2),
      row: Math.round((Math.min(...rows) + Math.max(...rows)) / 2),
    };
  }

  const scored = settlements
    .map(({ node, hex }) => ({
      locationId: node.id,
      hexDistance: hexDistance(origin, hex),
      cultured: hasCurrentCulture(graph, node.id),
    }))
    .sort((a, b) => a.hexDistance - b.hexDistance || (a.locationId < b.locationId ? -1 : a.locationId > b.locationId ? 1 : 0));

  const nearestCultured = scored.find(s => s.cultured);
  if (nearestCultured && nearestCultured.hexDistance <= MEETING_CULTURED_PREFERENCE_RADIUS) {
    return nearestCultured;
  }
  return scored[0];
}

/**
 * Check if the Meet The First action is available.
 * Requires: no active First, cooldown expired, location has agents.
 */
export function isMeetTheFirstAvailable(
  graph: WorldGraph,
  ascendantId: string,
  currentTick: number,
): boolean {
  // Check no existing 'the_first' court position
  if (isFirstBonded(graph, ascendantId)) return false;

  // Check cooldown
  const ascendant = graph.getNode(ascendantId);
  if (ascendant) {
    const cooldownUntil = (ascendant.properties.firstSlotCooldownUntil as number) ?? 0;
    if (currentTick < cooldownUntil) return false;
  }

  return true;
}

/**
 * Build the final MeetingEncounterResult from a completed state.
 */
export function buildMeetingResult(
  state: MeetingEncounterState,
  ascendantSphere: SphereName,
): MeetingEncounterResult | null {
  if (state.status !== 'active' || !state.candidates || state.selectedCandidateIndex == null) {
    return null;
  }

  const candidate = state.candidates[state.selectedCandidateIndex];
  if (!candidate) return null;

  const records = state.dilemmaChoiceRecords ?? [];

  // Apply all dilemma shifts to the candidate's base profile
  const finalProfile = applyAxiologicalShifts(candidate.axiologicalSeed, records);

  // Apply reach changes
  const finalCapabilities = applyReachChanges(candidate.reachCapabilities, records);

  // Collect all gate tags and trait seeds
  const gateTags = records.flatMap(r => r.gateTags);
  const traitSeeds = [
    ...records.flatMap(r => r.traitSeeds ?? []),
    ...(state.accumulatedTraitSeeds ?? []),
  ];

  const name = state.editedName ?? candidate.name;

  const meetingChoiceRecord: MeetingChoiceRecord = {
    encounterTick: state.startedTick,
    locationId: state.locationId,
    candidateIndex: state.selectedCandidateIndex ?? 0,
    archetypeId: candidate.archetypeId,
    dilemmaChoices: records,
    sparkVisionId: state.sparkVisionId ?? '',
    ascendantSphere,
    foundingGateTags: gateTags,
    primaryReach: candidate.primaryReach,
    secondaryReach: candidate.secondaryReach,
  };

  return {
    name,
    archetypeId: candidate.archetypeId,
    cultureId: candidate.cultureId,
    axiologicalProfile: finalProfile,
    reachCapabilities: finalCapabilities,
    primaryReach: candidate.primaryReach,
    secondaryReach: candidate.secondaryReach,
    sphere: candidate.sphere,
    cooperationStrategy: candidate.cooperationStrategy,
    foundingGateTags: gateTags,
    traitSeeds,
    flavorChoices: state.flavorChoices,
    appearanceSeed: candidate.appearanceSeed,
    meetingChoiceRecord,
    locationId: state.locationId,
  };
}
