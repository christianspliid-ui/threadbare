/**
 * Agent Detail Aggregator — Combines graph data into a single AgentDetail object
 * for the AgentDetailPanel component.
 *
 * Task 5: Gated Agent Detail Aggregators
 * - getAgentDetail: Internal engine use (all data)
 * - getAgentInfoCard: Tier 2 UI (knowledge level filtered)
 * - getAgentFullProfile: Tier 3 UI (detailed profile, knowledge level filtered)
 */

import { wantAimSheetLine } from './wantAim';
import { describeWantEnding } from './wantEndings';
import { hasWantEndings } from '../data/want-endings';
import { readTrade } from './firstTrade';
import { buildDeadPastLine, type PastLine } from './worldPastWords';
import type { WorldGraph } from './graph';
import { resolveAmbitionProseFor } from './ambitionProse';
import type { AxiologicalProfile, ValuePair } from '../types/agent';
import type { CoreProfile } from '../types/coreRegistry';
import { getAgentAttachments, type AttachmentSummary, type AttachmentFullEntry } from './agentAttachments';
import { isAppointmentFavour, APPOINTMENT_FAVOUR_PROP } from './appointments';
import type { ReachDomain, TraitDefinitionProperties, TraitAssignmentProperties } from '../types/traits';
import type { InfluenceTier } from '../types/influence';
import { TIER_NAMES } from '../types/influence';
import { getArchetype, type NarrativeArchetype } from '../data/archetype-content';
import type { CooperationStrategy, InteractionRecord } from '../types/disposition';
import { DEFAULT_REPUTATION } from '../types/disposition';
import type { KnowledgeLevel } from '../types/familiarity';
import { getCapabilityWord, getCapabilityTier, getValueWord, getReputationWord, getBondStrengthWord } from '../data/domain-words';
import { computeCapability } from './domainCapability';
import { REACH_DOMAINS } from '../types/traits';
import { RECENT_TIER_CROSS_WINDOW_TICKS } from '../data/agent-behavior-constants';
import { generateQuotes, generateBackstory, humanizeDescriptor } from './profileGenerator';
import type { AmbitionCategory } from '../types/ambition';
import { generateTieredBackstory } from './backstoryGenerator';
import type { BackstoryResult } from '../types/prose';
import { findAmbitionTemplateById } from '../data/ambition-templates';
import {
  getGrievanceHeatWord,
  getGrudgeCauseClause,
  type GrievanceHeatWord,
} from '../data/grievance-prose';
import { COMPLETED_AMBITIONS_MAX_DISPLAY, REACH_ROWS_BY_LEVEL } from '../types/agentKnowledge';
import { getAgentPortraitUrlFromProperties } from '../data/portrait-assets';
import { getCompanions, type CompanionEntry } from './companions';
import { getOriginVignetteById } from '../data/origin-vignettes';
import { getAxisByReach, getAxisById, getAxisByValuePair } from '../types/axisRegistry';
import type { FormativeOutcome } from '../types/meetingEncounter';
import { poleWordsFor } from './meetingFateLine';
import { getDivineInfluences } from './interventionEffects';
import { getCurrentStrength } from './decayCurve';
import { isWhisperHeld } from './premonitionSteer';
import { WHISPER_HOLD_MAX_TICKS } from '../data/premonition-constants';
import { durationLabel } from './aftermathWords';
import { getFirstMarkDisplay, type FirstMarkDisplay } from './firstMark';
import type { RiteHistoryEntry } from './threadingRite';
import { deriveSeasonAndYear } from '../types/temporal';
import { riteSheetLine } from '../data/threading-rite-prose';
import { influenceChipNoun, influenceChipHover } from './castTargetChanges';
import type { InterventionType, DivineInfluenceEntry, DivineInfluenceKind } from '../types/dream';
import {
  getAgentLocationId,
  getAgentFaction,
  getAgentBonds,
  getIncomingBonds,
  getActorTraits,
  getActorCultures,
  getAgentAmbitions,
  getMentorships,
  type MentorshipSummary, getFactionMembershipEdges } from './graphQueries';
import type { SphereName } from '../types';
import type { MemberOfEdgeProperties } from '../types/disposition';
import { gripWord, type HoldStanding } from './holdStanding';
import { getFactionDefinition } from '../data/faction-definition-lookup';
import { computeRankFromReputation } from '../types/faction';
import {
  getGroupOfKinds,
  getGroupLeader,
  getGroupMembers,
  getGroupCohesion,
  getCohesionState,
  type CohesionState,
} from './groups/groupQueries';
import { getGroupKind, type GroupKind } from './groupShape';
import { NETWORK_SIZE_WORDS } from '../data/strategic-action-constants';

/**
 * The kinds a mortal's sheet will name. Battles are not something anyone *belongs*
 * to, so they are not here.
 */
const SHEET_GROUP_KINDS: readonly GroupKind[] = ['company', 'army', 'network'] as const;

/** The catalogue's word for each kind (UI Law 14 — the game word, never the code word). */
const GROUP_KIND_WORDS: Readonly<Record<GroupKind, string>> = {
  company: 'Company',
  army: 'Army',
  network: 'Network',
  battle: 'Battle',
};

/**
 * The banded phrase for a network's size — never a numeral (Law 13).
 *
 * A god does not count a ring's members; they get a sense of how far it goes.
 */
function networkSizeWord(count: number): string {
  let word = NETWORK_SIZE_WORDS[NETWORK_SIZE_WORDS.length - 1]?.[1] ?? 'a web';
  for (const [ceiling, phrase] of NETWORK_SIZE_WORDS) {
    if (count <= ceiling) { word = phrase; break; }
  }
  return word;
}
import { getStrategicTemplate } from './strategicActionCandidates';
import { describeWorkProgress } from './workProgress';
import { readStoredCalling } from './calling';
import { BOUNTY_CAUSE_LINE, COMMISSION_CAUSE_LINE } from '../data/mortal-means-constants';
import { bountiesOnTarget } from './factionBounties';

// ─── Seeded PRNG ─────────────────────────────────────────────────

function mulberry32(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ─── Value Label Lookup ───────────────────────────────────────────

const VALUE_LABELS: Record<ValuePair, [string, string]> = {
  mercy_ruthlessness: ['Merciful', 'Ruthless'],
  asceticism_extravagance: ['Ascetic', 'Extravagant'],
  honesty_cunning: ['Honest', 'Cunning'],
  tradition_novelty: ['Traditional', 'Innovative'],
  loyalty_ambition: ['Loyal', 'Ambitious'],
  revelation_discretion: ['Revealing', 'Discreet'],
  preservation_transformation: ['Preserving', 'Transforming'],
  sacrifice_survival: ['Self-Sacrificing', 'Self-Preserving'],
  courage_prudence: ['Courageous', 'Prudent'],
};

/**
 * THR-2149 — the Nature chip word for a value: the axis registry's pole word
 * (Fair / Scheming), the same word the meeting fate line and the personality row
 * use, so a mortal who "leans Scheming" is never shown as "Cunning". The intensity
 * prefix is kept. A pair no reach axis owns (`courage_prudence`) falls back to
 * `getValueWord`.
 */
export function natureValueWord(pair: ValuePair, value: number): string {
  if (!getAxisByValuePair(pair)) return getValueWord(pair, value);
  return `${intensityPrefix(Math.abs(value))}${naturePoleWord(pair, value >= 0 ? 'a' : 'b')}`;
}

/** A pole's bare Nature word: pole `a` is the virtue (positive), `b` the vice. */
export function naturePoleWord(pair: ValuePair, pole: 'a' | 'b'): string {
  const axis = getAxisByValuePair(pair);
  if (axis) return pole === 'a' ? axis.virtue.word : axis.vice.word;
  // The fate line's own fallback, so the lean chip and the line it echoes agree.
  return poleWordsFor(pair)[pole];
}

/** One lean the threading meeting wrote, in the meeting's own pole word (THR-2261). */
export interface MeetingLean {
  readonly pair: ValuePair;
  readonly word: string;
  /** The pole the meeting wrote (THR-2261), so the sheet can tell a lean it already shows. */
  readonly pole: 'a' | 'b';
}

/**
 * THR-2149 — the leans the threading meeting wrote on this mortal, read from the
 * thread edge's `meetingChoiceRecord.formativeOutcomes`: the pole each test's band
 * actually wrote, one per value pair (the later test wins). Pure. No thread edge,
 * no record, or a test that shifted nothing yields no lean (fail-soft).
 */
export function meetingLeans(graph: WorldGraph, agentId: string): MeetingLean[] {
  const edge = graph.getIncomingEdges(agentId, 'thread').find(e => e.properties.meetingChoiceRecord != null);
  const record = edge?.properties.meetingChoiceRecord as { formativeOutcomes?: readonly FormativeOutcome[] } | undefined;
  const byPair = new Map<ValuePair, { word: string; pole: 'a' | 'b' }>();
  for (const o of record?.formativeOutcomes ?? []) {
    if (!o?.valuePair || (o.writtenPole !== 'a' && o.writtenPole !== 'b') || !o.shift) continue;
    // THR-2261: the meeting's own word (`poleWordsFor`), so the chip echoes the fate line
    // and the card tag word for word. The Nature row beside it keeps the axis words.
    byPair.set(o.valuePair, { word: poleWordsFor(o.valuePair)[o.writtenPole], pole: o.writtenPole });
  }
  return [...byPair].map(([pair, { word, pole }]) => ({ pair, word, pole }));
}

// ─── Prototype flag ──────────────────────────────────────────────
/** Set to false to gate intent visibility by familiarity tier */
export const PROTOTYPE_INTENT_VISIBLE = true;

// ─── Active Intent (aggregated for display) ───────────────────────

/**
 * The vendetta half of an `ActiveIntent` (THR-1298 slice 7).
 *
 * Present only on a drive the world minted from a harm. Its absence is the ordinary
 * case — most drives are wants, and a want has no culprit.
 */
export interface IntentGrievance {
  /**
   * Graph node id of the culprit, for the click-through (UI Law 17). Absent when the
   * edge names nobody — which the fail-soft table admits: a harm whose culprit could
   * not be resolved still mints a drive, it just has no one to point at.
   */
  culpritId?: string;
  /** Culprit's display name; falls back to the id when the node is gone (killed, purged). */
  culpritName?: string;
  /**
   * `burning` · `hot` · `cooling` — the heat as a word (UI Laws 13/14).
   *
   * The numeral never leaves the engine: a player cannot inspect `0.62`, and a grievance
   * that says "cooling" tells them the thing the number was for.
   */
  heatWord: GrievanceHeatWord;
}

export interface ActiveIntent {
  templateId: string;
  displayName: string;
  category: AmbitionCategory;
  priority: 'primary' | 'secondary';
  completedMilestones: number;
  requiredMilestones: number;
  milestoneDescriptions?: string[];
  reachAffinity: Partial<Record<ReachDomain, number>>;
  /**
   * Prose stem naming the event the world minted this drive from (THR-726), e.g.
   * "the razing of Thornhall". Absent on a drive the agent chose for themselves.
   */
  mintedByLabel?: string;
  /** Set when this drive is a vendetta rather than a want (THR-1298). */
  grievance?: IntentGrievance;
  /**
   * THR-2291 — what the holder is doing about this want's aim now ("On the road after
   * them."). Present only on the holder's one live aim; never on a mood.
   */
  aimLine?: string;
  /**
   * THR-2284: `burning` · `hot` · `cooling` on a soft event-born want — one born of an
   * event, with an ending row, that is not a vendetta. A vendetta carries its own on
   * `grievance.heatWord`. Absent on a want that does not cool.
   */
  heatWord?: GrievanceHeatWord;
  /**
   * THR-2285: the holder carries this minted want as a mood — felt, shown, never
   * promised. The sheet words it "Carried, not pursued" in place of the priority word.
   */
  mood?: boolean;
  /**
   * The ambition's own authored flavor line (THR-1299 slice 4, THR-1279 verdict
   * 2: `AMBITION: name` + flavor). The template's first `selectionProse` line —
   * the same one the assignment event narrates with — so the sheet and the
   * chronicle tell one story. Absent when the template authored none.
   */
  flavorText?: string;
}

/**
 * A standing `hostile_to` edge between two agents, shaped for the BondsTab (THR-1298).
 *
 * Distinct from a `relates_to` bond with negative sentiment: a bond that has soured can
 * sweeten again, while a grudge is a fact about what happened. It never decays — the
 * cooled vendetta that wrote it is gone from the board, and this is what it left behind.
 */
export interface GrudgeSummary {
  targetId: string;
  targetName: string;
  /** Prose clause naming why the blood stands, e.g. "an old wrong that never closed". */
  causeClause: string;
}

/**
 * A fulfilled ambition, shaped for the ChronicleTab §Completed Ambitions list
 * (THR-721). Sourced only from `pursues` edges carrying `status: 'completed'` and
 * their `resolvedTick` — biography ("who they became"), not a failure ledger, so
 * abandoned/failed ambitions are excluded (those narrate through chronicle events).
 */
export interface CompletedAmbition {
  ambitionId: string;
  name: string;
  description?: string;
  /** Tick the ambition resolved; undefined when the edge lacks `resolvedTick`. */
  resolvedTick?: number;
  /**
   * How it ended, in the ending's own Story-row words (THR-2283) — present on a want
   * closed by a named ending, absent on an everyday want (which keeps its name).
   */
  storyRow?: string;
}

export interface TopValue {
  pair: ValuePair;
  value: number;
  label: string;
}

export interface BondSummary {
  targetId: string;
  targetName: string;
  sentiment: number;
  strength: number;
  basis: string;
}

/** Compact summary of one known secret for UI display */
export interface SecretSummary {
  subjectId: string;
  subjectName: string;
  secretType: string;
  magnitude: number;
  revealed: boolean;
  /**
   * How the holder came by it (THR-1439) — `'stolen'` when it was taken off somebody
   * else, whatever the cultivating cell wrote otherwise. The sheet says *taken from*
   * rather than *knows* on a stolen one, so the theft is visible on the surface the
   * god actually opens.
   */
  source?: string;
  /** Whose it was before it was stolen, when it was (THR-1439). */
  stolenFromName?: string;
}

/** Compact summary of one favor for UI display */
export interface FavorSummary {
  counterpartyId: string;
  counterpartyName: string;
  magnitude: number;
  context: string;
  /** true = agent is the debtor; false = agent is the creditor */
  isDebtor: boolean;
  /**
   * THR-1479 — present when the favour is the promise behind an appointment: the
   * place and the due tick, and whether the meeting was missed. A broken
   * appointment favour still lists (unlike an ordinary broken favour), because
   * "broken" is the reading the sheet owes until the reckoning retires it.
   */
  appointment?: {
    placeId: string;
    placeName: string;
    dueTick: number;
    broken: boolean;
  };
}

/** Social leverage data bundled into AgentDetail (THR-30) */
export interface LeverageSummary {
  /** Unrevealed secrets THIS agent knows about others */
  secretsHeld: SecretSummary[];
  /** Unrevealed secrets others hold about THIS agent */
  secretsAbout: SecretSummary[];
  /** Favors THIS agent owes to others (debts) */
  favorsOwed: FavorSummary[];
  /** Favors others owe to THIS agent (credits) */
  favorsOwedToMe: FavorSummary[];
}

/**
 * One undertaking as the player may see it (THR-1292 §3).
 *
 * Deliberately carries no `nextCheckpointTick`, `deferrals` or difficulty delta:
 * those are scheduling internals, and a surface that showed them would be telling
 * the player things the fiction never told their god.
 */
export interface ActiveUndertakingSummary {
  readonly projectId: string;
  readonly templateId: string;
  /** Authored display name, falling back to the id when a template is missing. */
  readonly displayName: string;
  /** Completion 0–100, clamped — progress can exceed the requirement on a crit. */
  readonly percentComplete: number;
  /**
   * The one word for how far the work has come (THR-1962, `describeWorkProgress`):
   * the trouble word when it has halted, else the progress word — the same word the
   * thread row and the sheet show.
   */
  readonly progressWord: string;
  /** Accumulated halt-ratchet points; non-zero means the work is going badly. */
  readonly halts: number;
  /** Whether its owner has already doubled down once at the fork. */
  readonly escalated: boolean;
  /** Band of the most recent resolved checkpoint, when there has been one. */
  readonly lastBand?: import('../types/unifiedAction').StepOutcome;
}

export interface AgentDetail {
  id: string;
  name: string;
  tier: InfluenceTier;
  tierName: string;
  locationId: string;
  locationName: string;
  factionName: string | null;
  factionRank?: string;
  factionReputation?: number;
  factionDefId?: string;
  factionThemeColor?: string;
  archetype: NarrativeArchetype | null;
  profile: AxiologicalProfile;
  domainCapabilities: Record<ReachDomain, number>;
  /**
   * Capability per reach on the dice curve (`computeCapability`, 0–1, traits and
   * items included) — THR-1583. Every reach *word* the sheet and tooltips show reads
   * this, never the raw `domainCapabilities` above, so they agree with the encounter
   * skill line.
   */
  reachCapabilities: Record<ReachDomain, number>;
  topValues: TopValue[];
  topBonds: BondSummary[];
  cooperationStrategy: CooperationStrategy | null;
  reputationScore: number;
  recentInteractions: InteractionRecord[];
  /** Attachment data — populated by getAgentAttachments() when available */
  possessions?: import('./agentAttachments').AttachmentSummary[];
  conditions?: import('./agentAttachments').AttachmentSummary[];
  powersAndAgreements?: import('./agentAttachments').AttachmentSummary[];
  /** Active ambitions sorted primary-first. Always populated in prototype. */
  intents?: ActiveIntent[];
  /** Archetype-based portrait image path, or null if no portrait available */
  portraitUrl: string | null;
  /** Quintessence value (0–1.0) — existential health. Undefined if not yet initialized. */
  quintessence?: number;
  /**
   * Wealth (0–100). The sheet renders the *tier word*, never the number (THR-1428,
   * UI Law IV) — it is carried raw here because the tier table is the one authority on
   * where the words fall, and a surface that received a pre-worded value could not be
   * re-banded by changing a constant.
   */
  wealth?: number;
  /** What last moved that wealth, in words — the tooltip's line. */
  wealthSource?: string;
  /**
   * Places this mortal knows the way to (THR-1428): `knows_of` familiarity and any
   * live lead they hold. What a survey *earned*, made inspectable — an aftermath may
   * only move what the player can see.
   */
  knownPlaces?: readonly { readonly id: string; readonly name: string; readonly lead?: string }[];
  /** Trait summaries for display — grouped by category. Only includes public traits. */
  traits?: TraitSummary[];
  /** Social leverage data: secrets and favors (THR-30). Undefined if none. */
  leverage?: LeverageSummary;
  /** Mentor/apprentice relationships involving this agent, in both directions (THR-75). */
  mentorship?: MentorshipSummary[];
}

/** Display-ready trait summary for the AgentDetailPanel */
export interface TraitSummary {
  id: string;
  name: string;
  category: string;
  level: number;
  maxLevel: number;
  description: string;
  flavorText: string;
  visibility: string;
  domainContributions: Record<string, number>;
}

// ─── Active Effects (divine influences visible on agent card) ────────

/** Display-friendly labels for each intervention type */
const INTERVENTION_LABELS: Record<DivineInfluenceKind, string> = {
  dream: 'Dream',
  persuade: 'Persuaded',
  deceive: 'Deceived',
  intimidate: 'Intimidated',
  inspire_intervention: 'Inspired',
  coincidence: 'Coincidence',
  omen: 'Omen',
  afflict_bless: 'Blessed / Afflicted',
  compel: 'Compelled',
};

export interface ActiveEffect {
  /** Source intervention type or 'scry_court' for court positions */
  type: DivineInfluenceKind | 'scry_court';
  /** Human-readable label */
  label: string;
  /** Sphere used for this effect (for color coding) */
  sphere?: SphereName;
  /** Current strength 0–1 (for divine influences with decay) */
  strength?: number;
  /** Ticks remaining before expiry */
  ticksRemaining?: number;
  /**
   * THR-1606 — the effect on hover, in words: what the influence does to the
   * mortal and when it fades. Absent when the influence carries no value drift.
   */
  hover?: string;
}

// ─── Familiarity-gated Info Card (Tier 2) ──────────────────────────

export interface AgentInfoCardData {
  id: string;
  name: string;
  locationId: string;
  locationName: string;
  primarySphere?: string;
  /**
   * The First's mark (THR-1644 D5, THR-1755) — the god's blessing in one reach,
   * read from the agent's `has_trait` edge to a `god_mark` trait (Law 56: the chip
   * is state). Ungated: the god knows its own mark. Excluded from `allTraits`.
   */
  godMark?: FirstMarkDisplay;
  /**
   * The rite line (THR-1754): "Bound in spring, Year 1 — took your thread in
   * doubt." from the newest entry of the node's `riteHistory`. Ungated like the
   * mark: the god remembers its own rite.
   */
  riteLine?: string;
  archetypeId?: string;
  archetypeLabel?: string;
  factionName?: string;
  /** Faction rank display name (e.g. 'Journeyman', 'Sergeant') — set when knowledge >= 'recognised' */
  factionRank?: string;
  /** Faction reputation 0–1 — set when knowledge >= 'known' */
  factionReputation?: number;
  /** Faction definition ID for lookups — set when factionName is set */
  factionDefId?: string;
  /**
   * Graph **node** id of the faction this agent belongs to (THR-1149).
   *
   * Deliberately separate from `factionDefId`: the sheet-opening surfaces
   * (`FactionSheet`, `resolveEntityVisual`) take a node id and look it up in the
   * live graph, while `factionDefId` keys the static definition table. Several
   * chapters of one order share a `factionDefId`, so passing the def id where a
   * node id belongs opens the wrong chapter's sheet — or none at all.
   */
  factionNodeId?: string;
  /** Faction theme color for UI styling */
  factionThemeColor?: string;
  /**
   * A held town is a faction position (THR-1448) — the hold line under the Faction
   * strand's rank: *keeps Ashford for the Realm of the Vael · grip firm*. Set at
   * `recognised`+ when the mortal keeps a town through an active stance. The Realm
   * fields are absent for a hold in unclaimed wilds, and the line then reads
   * *keeps Ashford · grip firm*. The grip is a word, never the number (Law 13).
   */
  holdTownName?: string;
  holdTownId?: string;
  holdRealmName?: string;
  holdRealmNodeId?: string;
  holdGripWord?: string;
  cultureName?: string;
  /** `pole` (THR-2261): which side of the pair the word names — `a` for value ≥ 0. */
  topValues?: { pair: ValuePair; word: string; pole?: 'a' | 'b' }[];
  /**
   * THR-1815: `recentTierCross` marks a row appended beyond the top N because the
   * agent crossed a tier in that domain within `RECENT_TIER_CROSS_WINDOW_TICKS`.
   */
  domains?: { domain: ReachDomain; word: string; tier: number; recentTierCross?: true }[];
  /** Agent gender for pronoun resolution in prose (e.g. 'male', 'female'). Defaults to neutral. */
  gender?: string;
  /**
   * THR-1655 carries `targetId` (the name links to the other party) and `basis` (the bond
   * word the sheet shows — kin, friend, rival …) through the gate unchanged.
   */
  topBonds?: { targetId?: string; name: string; strengthWord: string; sentiment: string; basis?: string }[];
  /**
   * Standing blood with other agents (THR-1298). Gated with `topBonds` at `known`+ —
   * a grudge is the same class of fact as a bond, and learning one before the other
   * would tell the player who someone hates before they know who they trust.
   */
  grudges?: GrudgeSummary[];
  /**
   * THR-2072 — each faction with an open price on this mortal's head, oldest posting
   * first, one entry per faction. Set only while one is open; the Blood row reads it.
   */
  bountiesOn?: { factionId: string; factionName: string }[];
  /**
   * Live marks and favours between this agent and others (THR-1439), gated with
   * `topBonds` and `grudges` at `known`+ for the same reason: what somebody holds over
   * whom is the same class of fact as who they trust.
   *
   * The strand has been computed on `AgentDetail` since THR-30; it reached the *card*
   * only with THR-1439, because until then its only renderers were the unmounted
   * `AgentDetailPanel` (impediment #981) and the debug tab, both of which read
   * `AgentDetail` directly. `getAgentInfoCard` copies fields onto a fresh object rather
   * than spreading the detail, so a field absent here is absent on the live sheet no
   * matter what the engine computed.
   */
  leverage?: LeverageSummary;
  quotes?: string[];
  cooperationStrategy?: string;
  reputationWord?: string;
  allTraits?: string[];
  backstoryParagraph1?: string;
  knowledgeLevel: KnowledgeLevel;
  /** Influence tier (0-4) for this agent — set when knowledge >= 'recognised' */
  influenceTier?: InfluenceTier;
  /** Tiered backstory — set when knowledge >= 'recognised' AND influenceTier >= 1 */
  backstory?: BackstoryResult;
  /**
   * Companions travelling with this agent (THR-1096). Ungated — unlike the
   * attachment fields below, which need intimate+ knowledge.
   */
  companions?: CompanionEntry[];
  /** Attachment data for Tier 3 modal (intimate+ knowledge) */
  possessions?: AttachmentFullEntry[];
  afflictions?: AttachmentFullEntry[];
  giftsAndBurdens?: AttachmentFullEntry[];
  /** Places and resources this agent holds (THR-1297) — their `owns` edges' faces. */
  holdings?: AttachmentFullEntry[];
  /**
   * Spells learned but not currently carried (THR-1429). Known is the biography and
   * is unlimited; wielded is capped and appears in `giftsAndBurdens`. A sheet showing
   * only the carried ones would say a spell dropped for want of a slot was forgotten.
   */
  knownSpells?: import('./agentAttachments').KnownSpellEntry[];
  /**
   * Wealth (0–100) and what last moved it (THR-1428). The sheet renders the *tier
   * word*, never the number (UI Law IV): the raw value travels because the tier table
   * is the one authority on where the words fall.
   *
   * Ungated, the same way `holdings` is: what somebody visibly holds — a road they
   * toll, a town that pays them — is a public fact about them, and holding income
   * moves this the moment a mortal takes a freehold.
   */
  wealth?: number;
  wealthSource?: string;
  /**
   * Places this mortal knows the way to, and the leads they are still following
   * (THR-1428). What a survey earned, made inspectable — an aftermath may only move
   * what the player can see.
   */
  knownPlaces?: readonly { readonly id: string; readonly name: string; readonly lead?: string }[];
  /** Full intent list for the character sheet modal (prototype: always visible) */
  intents?: ActiveIntent[];
  /** Fulfilled ambitions for the ChronicleTab §Completed Ambitions list (THR-721). */
  completedAmbitions?: CompletedAmbition[];
  /** Primary intent summary for compact AgentInfoCard (prototype: always visible) */
  primaryIntentSummary?: { displayName: string; category: AmbitionCategory };
  /**
   * Whether the god may read this mortal's mind, and through which door (THR-1433).
   * Stamped by the hook that builds the card from live state (`canReadIntention`);
   * every ambition gate on the sheet reads it through `readIntentionFromCard`, which
   * falls back to the card's own tier when a caller built the card without one.
   */
  intentionRead?: import('./intentionReading').IntentionRead;
  /**
   * The intention line (THR-1404, THR-1433): what the mortal is up to — the ambition
   * and the work it heads toward — present only when `intentionRead` is readable
   * and the mortal pursues something. `how` is the tooltip sentence (Law 17).
   */
  intention?: {
    readonly ambition: string;
    readonly heading?: string;
    readonly through: import('./intentionReading').IntentionReadThrough;
    readonly how: string;
  };
  /**
   * The calling (THR-1299 slice 5) — what the world calls this mortal for what
   * they do. Derived, never a stat; gated with the archetype label at
   * `recognised`+, because a name the world uses is the same class of fact.
   */
  calling?: { title: string; titleKey: string; sinceTick: number };
  /**
   * The trade (THR-1982) — what this mortal did before the thread, in the word the
   * meeting used (`tradeWord`). Only The First carries one today. Fixed, unlike the
   * calling. Same `recognised`+ gate as the archetype label.
   */
  tradeWord?: string;
  /** Portrait URL — only present if knowledge >= recognised */
  portraitUrl?: string;
  /** Active divine effects on this agent (always visible — player's own actions) */
  activeEffects?: ActiveEffect[];
  /** Axiological profile — only populated at intimate+ knowledge (for archetype epithet) */
  axiologicalProfile?: AxiologicalProfile;
  /**
   * Core personality profile (the 5 foundation continuums) — only populated at
   * intimate+ knowledge, same gate as `axiologicalProfile`. Read from
   * `node.properties.coreProfile` (THR-542 slice 1). Partial: absent continuums
   * read as neutral (0.5). Drives the character-sheet Core section.
   */
  coreProfile?: CoreProfile;
  /**
   * Emergent personality traits (`subcategory: 'personality'`) — the "who they
   * currently are" layer that crystallizes when a live moral-axis position crosses
   * a threshold (THR-527 phase / THR-562 sheet row). Populated at intimate+ and
   * excluded from `allTraits` so the sheet renders them in their own distinguished
   * Personality section rather than the generic trait chips.
   */
  personalityTraits?: PersonalityTraitDisplay[];
  /**
   * The permanent contributors that shaped this agent's moral baseline — the
   * "born as → marked by" layer beneath the emergent `personalityTraits`
   * ("becoming") and the live `axiologicalProfile` ("now"). Populated at
   * intimate+ (same gate as `personalityTraits`). Two sources, each keyed to the
   * axis it pushed on: drawn origin vignettes (`node.originVignettes`, THR-561)
   * and permanent traits carrying `axisContributions` (the slot formative-mark
   * traits use, THR-529). Empty/absent when the agent was born neutral.
   */
  personalityContributors?: PersonalityContributorDisplay[];
  /** Rarity tier for this agent (1–4). Populated from node.properties.rarityTier. */
  rarityTier?: number;
  /**
   * Current company membership (THR-74), or undefined when the agent travels alone.
   * A company is a visible band on the map, so this is public — not knowledge-gated.
   * Cohesion is exposed only as the prose-state ladder; the raw number never reaches
   * a player-facing surface (that lives in the DebugPanel Companies tab).
   */
  company?: {
    id: string;
    name: string;
    cohesionState: CohesionState;
    /** This agent's own standing in the company. */
    role: 'leader' | 'member';
    /** Fellow members in join order, for the click-through roster. */
    members: { id: string; name: string; role: 'leader' | 'member' }[];
    /**
     * Groups this company has standing blood with — THR-731. Names only: the
     * `hostile_to` edge carries a `since` tick and a cause, and neither belongs on a
     * player surface. Present only when at least one grudge exists, so a company
     * that has never fought anyone renders no Rivals line at all.
     */
    rivals?: string[];
    /**
     * The catalogue's word for what this group is (THR-1430): `Company`, `Army` or
     * `Network`. "Ring" is a design gloss and reaches no surface (UI Law 14).
     */
    kindWord: string;
    /**
     * Where a network's members actually are, as linked place names (Law 1).
     *
     * Present for networks only, and it is the point of the line: a company is
     * somewhere, a network is a web laid over the map, so "where is it?" is answered
     * by a list of places rather than one.
     */
    memberLocations?: { id: string; name: string }[];
    /**
     * The banded size phrase — "a few", "a handful", "a web". Never a numeral
     * (Law 13); a ring's exact headcount is not something the god can count.
     */
    sizeWord?: string;
  };
  /**
   * How this mortal died, when they are dead (THR-1430).
   *
   * Present only on a retained `deceased` node — which, since the plot, is a thing
   * the player can be looking at. `by` obeys the same seen-rule the chronicle does:
   * a name appears only where a mark or a culprit-provenance hostile edge exists, so
   * a clean kill shows a death with no killer.
   */
  death?: {
    /** The cause word: `slain` · `fell in a fight` · `died`. */
    causeWord: string;
    /** The killer's name, only where somebody could actually know it. */
    by?: string;
    /**
     * For someone who died before the god woke (THR-1656): what they were and how long
     * ago they died, as declared segments. Absent for anyone the past pass did not seed.
     */
    pastLine?: PastLine;
  };
}

/**
 * One emergent personality trait, shaped for the character-sheet Personality section
 * (THR-562). Pole/reach are parsed from the canonical id `trait.personality.<reach>.<pole>`.
 */
export interface PersonalityTraitDisplay {
  id: string;
  /** Pole word, e.g. "Greedy" / "Generous". */
  name: string;
  pole: 'virtue' | 'vice';
  /** Reach the axis belongs to, e.g. "gold". */
  reach: string;
  flavorText?: string;
  description?: string;
}

/**
 * One permanent contributor to an agent's moral baseline, shaped for the
 * character-sheet Personality section (THR-567). Each row is keyed to the canonical
 * axis it pushed on so the UI can group contributors under their axis, ordered as
 * the born→marked story.
 */
export interface PersonalityContributorDisplay {
  /** Stable id for React keys — vignette id, or `${traitId}.${axisId}`. */
  id: string;
  /** Which layer this contributor belongs to: an origin vignette or a permanent mark trait. */
  source: 'origin' | 'mark';
  /** Canonical axis id (`${reach}_axis`) this contributor pushes on. */
  axisId: string;
  /** Reach owning the axis, e.g. "gold" — for grouping + sphere colour. */
  reach: string;
  /** Which pole the contribution leans toward (sign of its delta). */
  pole: 'virtue' | 'vice';
  /** Primary display line — the vignette prose, or the trait name. */
  text: string;
  /** Optional secondary line — a trait's flavour/description (vignettes carry none). */
  detail?: string;
}

// ─── Familiarity-gated Full Profile (Tier 3) ──────────────────────

export interface AgentFullProfileData {
  quotes?: string[];
  backstoryParagraph1?: string;
  fullBackstory?: string;
  historyTimeline?: { tick: number; event: string }[];
  allTraits?: string[];
  dispositionRecord?: InteractionRecord[];
  /** Portrait URL — always present at intimate+ knowledge */
  portraitUrl?: string;
}

function intensityPrefix(absVal: number): string {
  if (absVal >= 0.8) return 'Deeply ';
  if (absVal >= 0.5) return '';
  return 'Somewhat ';
}

export function getAgentDetail(
  graph: WorldGraph,
  agentId: string,
  ascendantId: string,
  /** The current tick — agreements show their remaining term with it (THR-1999). */
  tick?: number,
): AgentDetail | null {
  const agentNode = graph.getNode(agentId);
  if (!agentNode) return null;

  const props = agentNode.properties as Record<string, unknown>;

  const threadEdges = graph.getIncomingEdges(agentId, 'thread');
  const threadEdge = threadEdges.find(e => e.source === ascendantId);
  // tier defaults to 0 (Stranger) for non-retinue agents — all other detail data is still valid
  const tier: InfluenceTier = threadEdge
    ? (threadEdge.properties as Record<string, unknown>).tier as InfluenceTier
    : 0;
  const profile = (props.axiologicalProfile as AxiologicalProfile) || {} as AxiologicalProfile;
  const domainCapabilities = (props.domainCapabilities as Record<ReachDomain, number>) || {} as Record<ReachDomain, number>;
  // THR-1583: the words read the dice curve, the same read the skill line makes.
  // Fail-soft per reach — a throwing walk reads 0 rather than losing the sheet.
  const reachCapabilities = {} as Record<ReachDomain, number>;
  for (const reach of REACH_DOMAINS) {
    let capability = 0;
    try { capability = computeCapability(graph, agentId, reach); } catch { capability = 0; }
    reachCapabilities[reach] = Number.isFinite(capability) ? capability : 0;
  }
  // Resolve location via located_at edge (authoritative), fallback to legacy property
  const locationId = getAgentLocationId(graph, agentId) ?? ((props.locationId as string) || '');

  let locationName = '(unknown)';
  if (locationId) {
    const locNode = graph.getNode(locationId);
    if (locNode) locationName = locNode.name;
  }

  let factionName: string | null = null;
  let factionRank: string | undefined;
  let factionReputation: number | undefined;
  let factionDefId: string | undefined;
  let factionThemeColor: string | undefined;
  const factionResult = getAgentFaction(graph, agentId);
  if (factionResult) {
    factionName = factionResult.faction.name;
    const memberEdge = getFactionMembershipEdges(graph, agentId)
      .find(edge => edge.target === factionResult.faction.id);
    const memberProps = memberEdge?.properties as Partial<MemberOfEdgeProperties> | undefined;
    factionDefId = memberProps?.factionDefId;
    if (factionDefId) {
      const definition = getFactionDefinition(factionDefId);
      if (definition) {
        factionReputation = memberProps?.reputation ?? 0;
        factionRank = computeRankFromReputation(factionReputation, definition).name;
        factionThemeColor = definition.themeColor;
      }
    }
  }

  const archetypeId = props.narrativeArchetype as string | undefined;
  const archetype = archetypeId ? getArchetype(archetypeId) ?? null : null;
  const portraitUrl = getAgentPortraitUrlFromProperties(props);

  const valuePairs = Object.keys(profile) as ValuePair[];
  const sortedValues = valuePairs
    .map(pair => ({ pair, value: profile[pair] }))
    .sort((a, b) => Math.abs(b.value) - Math.abs(a.value))
    .slice(0, 3);

  const topValues: TopValue[] = sortedValues.map(({ pair, value }) => {
    const absVal = Math.abs(value);
    const [leftLabel, rightLabel] = VALUE_LABELS[pair] || [pair, pair];
    const label = value >= 0
      ? `${intensityPrefix(absVal)}${leftLabel}`
      : `${intensityPrefix(absVal)}${rightLabel}`;
    return { pair, value, label };
  });

  const bondEntries = getAgentBonds(graph, agentId);
  const bonds: BondSummary[] = bondEntries
    .map(b => ({
      targetId: b.agent.id,
      targetName: b.agent.name ?? '(unknown)',
      sentiment: b.sentiment,
      strength: (b.edge.properties.strength as number) ?? 0,
      basis: (b.edge.properties.basis as string) ?? 'unknown',
    }))
    .sort((a, b) => b.strength - a.strength)
    .slice(0, 5);

  // ─── Disposition data ───────────────────────────────────────────
  const cooperationStrategy = (props.cooperationStrategy as CooperationStrategy) ?? null;
  const reputationScore = (props.reputationScore as number) ?? DEFAULT_REPUTATION;

  // Gather interaction logs from all relates_to edges (both directions)
  const allInteractions: InteractionRecord[] = [];
  const outBonds = getAgentBonds(graph, agentId);
  const inBonds = getIncomingBonds(graph, agentId);
  for (const b of [...outBonds, ...inBonds]) {
    const log = b.edge.properties.interactionLog as InteractionRecord[] | undefined;
    if (log && Array.isArray(log)) {
      allInteractions.push(...log);
    }
  }

  // Sort by tick descending, take last 3
  allInteractions.sort((a, b) => b.tick - a.tick);
  const recentInteractions = allInteractions.slice(0, 3);

  // ─── Attachment data ────────────────────────────────────────────
  const attachments = getAgentAttachments(graph, agentId, tick);

  const toSummary = (e: AttachmentFullEntry): AttachmentSummary => ({
    id: e.id,
    name: e.name,
    subcategory: e.subcategory,
    tier: e.tier,
    mechanicalSummary: e.mechanicalSummary,
    ticksRemaining: e.ticksRemaining,
    totalTicks: e.totalTicks,
    durationLabel: e.durationLabel,
  });

  const possessions = attachments.possessions.map(toSummary);
  const conditions = attachments.conditions.map(toSummary);
  const powersAndAgreements = [
    ...attachments.powers.map(toSummary),
    ...attachments.agreements.map(toSummary),
  ];

  // ─── Intent data ─────────────────────────────────────────────────
  const intents = getAgentIntents(graph, agentId);

  // ─── Trait data ─────────────────────────────────────────────────
  const traitSummaries = getAgentTraitSummaries(graph, agentId);

  // ─── Leverage data (THR-30) ──────────────────────────────────────
  const secretsHeld: SecretSummary[] = graph.getOutgoingEdges(agentId, 'knows_secret_of')
    .filter(e => !(e.properties.revealed as boolean))
    .map(e => {
      const subjectNode = graph.getNode(e.target);
      // THR-1439: provenance, so a stolen mark reads as a theft rather than as
      // knowledge that arrived from nowhere.
      const source = typeof e.properties.source === 'string' ? e.properties.source : undefined;
      const stolenFrom = typeof e.properties.stolenFromId === 'string'
        ? graph.getNode(e.properties.stolenFromId)?.name : undefined;
      return {
        subjectId: e.target,
        subjectName: subjectNode?.name ?? '(unknown)',
        secretType: (e.properties.secretType as string) ?? 'hidden_weakness',
        magnitude: (e.properties.magnitude as number) ?? 0,
        revealed: false,
        ...(source ? { source } : {}),
        ...(stolenFrom ? { stolenFromName: stolenFrom } : {}),
      };
    })
    .sort((a, b) => b.magnitude - a.magnitude)
    .slice(0, 5);

  const secretsAbout: SecretSummary[] = graph.getIncomingEdges(agentId, 'knows_secret_of')
    .filter(e => !(e.properties.revealed as boolean))
    .map(e => {
      const holderNode = graph.getNode(e.source);
      return {
        subjectId: e.source,
        subjectName: holderNode?.name ?? '(unknown)',
        secretType: (e.properties.secretType as string) ?? 'hidden_weakness',
        magnitude: (e.properties.magnitude as number) ?? 0,
        revealed: false,
      };
    })
    .sort((a, b) => b.magnitude - a.magnitude)
    .slice(0, 5);

  const favorsOwed: FavorSummary[] = graph.getOutgoingEdges(agentId, 'owes_favor')
    // THR-1479: an appointment favour lists while broken — the sheet owes the
    // "broken" reading until the reckoning's aftermath retires the edge.
    .filter(e => !(e.properties.redeemed as boolean)
      && (!(e.properties.broken as boolean) || isAppointmentFavour(e)))
    .map(e => {
      const creditorNode = graph.getNode(e.target);
      const appointmentProps = isAppointmentFavour(e)
        ? e.properties[APPOINTMENT_FAVOUR_PROP] as { locationId?: string; dueTick?: number }
        : undefined;
      const appointment = appointmentProps && typeof appointmentProps.locationId === 'string'
        ? {
            placeId: appointmentProps.locationId,
            placeName: graph.getNode(appointmentProps.locationId)?.name ?? appointmentProps.locationId,
            dueTick: typeof appointmentProps.dueTick === 'number' ? appointmentProps.dueTick : 0,
            broken: !!(e.properties.broken as boolean),
          }
        : undefined;
      return {
        counterpartyId: e.target,
        counterpartyName: creditorNode?.name ?? '(unknown)',
        magnitude: (e.properties.magnitude as number) ?? 0,
        context: (e.properties.context as string) ?? '',
        isDebtor: true,
        ...(appointment ? { appointment } : {}),
      };
    })
    .sort((a, b) => b.magnitude - a.magnitude)
    .slice(0, 5);

  const favorsOwedToMe: FavorSummary[] = graph.getIncomingEdges(agentId, 'owes_favor')
    .filter(e => !(e.properties.redeemed as boolean) && !(e.properties.broken as boolean))
    .map(e => {
      const debtorNode = graph.getNode(e.source);
      return {
        counterpartyId: e.source,
        counterpartyName: debtorNode?.name ?? '(unknown)',
        magnitude: (e.properties.magnitude as number) ?? 0,
        context: (e.properties.context as string) ?? '',
        isDebtor: false,
      };
    })
    .sort((a, b) => b.magnitude - a.magnitude)
    .slice(0, 5);

  const hasLeverage = secretsHeld.length > 0 || secretsAbout.length > 0
    || favorsOwed.length > 0 || favorsOwedToMe.length > 0;
  const leverage: LeverageSummary | undefined = hasLeverage
    ? { secretsHeld, secretsAbout, favorsOwed, favorsOwedToMe }
    : undefined;

  // ─── Mentorship data (THR-75) ──────────────────────────────────
  const mentorshipEntries = getMentorships(graph, agentId);
  const mentorship = mentorshipEntries.length > 0 ? mentorshipEntries : undefined;

  return {
    id: agentId,
    name: agentNode.name,
    tier,
    tierName: TIER_NAMES[tier] || 'Unknown',
    locationId,
    locationName,
    factionName,
    factionRank,
    factionReputation,
    factionDefId,
    factionThemeColor,
    archetype,
    profile,
    domainCapabilities,
    reachCapabilities,
    topValues,
    topBonds: bonds,
    cooperationStrategy,
    reputationScore,
    recentInteractions,
    possessions: possessions.length > 0 ? possessions : undefined,
    conditions: conditions.length > 0 ? conditions : undefined,
    powersAndAgreements: powersAndAgreements.length > 0 ? powersAndAgreements : undefined,
    intents: intents.length > 0 ? intents : undefined,
    portraitUrl,
    quintessence: (props.quintessence as number | undefined),
    wealth: (props.wealth as number | undefined),
    wealthSource: describeWealthSource(props.lastWealthReason as string | undefined),
    knownPlaces: collectKnownPlaces(graph, agentId),
    traits: traitSummaries.length > 0 ? traitSummaries : undefined,
    leverage,
    mentorship,
  };
}

// ─── What a mortal holds and what they know (THR-1428) ──────────────

/**
 * The last thing that moved this mortal's wealth, in words. The reason is stamped by
 * `applyWealthDelta`'s callers as a machine key; the sheet never shows a key
 * (UI Law 14), so it is turned into a phrase here or dropped entirely.
 *
 * *Freehold* is kept to what an `owns` edge holds; a `controls`-edge Location is
 * *controlled* (UL § Freehold).
 */
function describeWealthSource(reason: string | undefined): string | undefined {
  switch (reason) {
    case 'route_control': return 'tolls on a road they hold';
    case 'sublocation_income': return 'a freehold that pays its way';
    case 'location_tithe': return 'the tithe of a place they control';
    // THR-1439: the active harvest reads differently from the passive tithe above —
    // the tithe arrives, the harvest was gone and taken.
    case 'draw_yield': return 'a tithe drawn by their own hand';
    case 'trade_success': return 'a trade that went well';
    case 'trade_failure': return 'a trade that did not';
    case 'disruption': return 'a road gone bad';
    case 'agreement_broken': return 'a bargain broken against them';
    // THR-1936 — Means at birth and from the money encounters' outcome tables.
    case 'birth': return 'what their walk of life left them';
    case 'theft': return 'something taken that was not theirs';
    case 'paid_work': return 'work that paid';
    case 'venture_gain': return 'a venture that paid';
    case 'venture_loss': return 'a venture that cost them';
    // THR-1952 — founding costs (switched off until the pace predicate holds).
    case 'founding': return 'what it cost to found something';
    // THR-1969 — the god's hand on a mortal's purse (Fortune's Favour, Ruin).
    case 'divine_favour': return 'a turn of fortune no one could explain';
    case 'divine_ruin': return 'a run of ruin no one could explain';
    // THR-2042 — the same constant the aftermath change's cause reads.
    case 'commission': return COMMISSION_CAUSE_LINE;
    // THR-2072 — a bounty collected in a duel.
    case 'bounty': return BOUNTY_CAUSE_LINE;
    default: return undefined;
  }
}

/** The known-places line for a place a mortal's lead ended at (THR-1702). */
export const KNOWN_PLACE_FOUND_LINE = 'found it';

/**
 * Places this mortal knows the way to, and the leads they are still following.
 * Read straight from the graph edges the readers write — the row and the world cannot
 * disagree (Law 56). Sorted by name so the list is stable between reads. Exported for tests.
 */
export function collectKnownPlaces(
  graph: WorldGraph,
  agentId: string,
): { id: string; name: string; lead?: string }[] {
  const known = new Map<string, { id: string; name: string; lead?: string }>();

  for (const edge of graph.getOutgoingEdges(agentId, 'knows_of')) {
    const node = graph.getNode(edge.target);
    if (!node?.name) continue;
    // THR-1702: a place whose lead finished its climb (`knows_of.foundTick`) is found.
    known.set(node.id, typeof edge.properties?.foundTick === 'number'
      ? { id: node.id, name: node.name, lead: KNOWN_PLACE_FOUND_LINE }
      : { id: node.id, name: node.name });
  }
  // A live lead is knowledge too, and it is the more interesting kind: it says the
  // place is half-found rather than merely remembered.
  for (const edge of graph.getOutgoingEdges(agentId, 'knows_clue_of')) {
    if (edge.properties?.consumed === true) continue;
    const node = graph.getNode(edge.target);
    if (!node?.name) continue;
    const precision = edge.properties?.precision;
    // THR-1702: a place already found stays "found it" — a later lead there is inert and
    // the next decay sweep removes it, so it must not read as the climb restarting.
    if (known.get(node.id)?.lead === KNOWN_PLACE_FOUND_LINE) continue;
    const lead = precision === 'located' ? 'knows where it lies'
      : precision === 'narrowed' ? 'has a lead on it'
      : 'has heard of it';
    known.set(node.id, { id: node.id, name: node.name, lead });
  }

  return [...known.values()].sort((a, b) => a.name.localeCompare(b.name));
}

// ─── Familiarity-gated Aggregators ──────────────────────────────────

/**
 * Extract trait names from an agent's has_trait edges.
 * @private
 */
function getAgentTraitNames(graph: WorldGraph, agentId: string): string[] {
  return getActorTraits(graph, agentId).map(t => t.trait.name);
}

/**
 * Narrative descriptors landed by the Meet-The-First meeting (THR-872), rendered
 * for display. Empty for every agent the meeting did not create.
 *
 * Kept deliberately separate from `getAgentTraitNames`: these are free-text
 * character description, not trait refs, and must never reach the trait
 * predicate or `validateTraitRefs` (see `createAgentFromMeeting`).
 *
 * Fail-soft (NFP #4): a property of the wrong shape yields an empty list rather
 * than throwing inside the profile build.
 * @private
 */
function getAgentNarrativeDescriptors(graph: WorldGraph, agentId: string): string[] {
  const raw = (graph.getNode(agentId)?.properties as Record<string, unknown> | undefined)
    ?.narrativeDescriptors;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((d): d is string => typeof d === 'string' && d.trim().length > 0)
    .map(humanizeDescriptor);
}

/**
 * Emergent personality traits, shaped for the character-sheet Personality section
 * (THR-562). Filters the agent's has_trait edges to the `personality` subcategory and
 * parses pole/reach from the canonical id `trait.personality.<reach>.<pole>`. A malformed
 * id (missing pole segment) is skipped fail-soft rather than mislabelled.
 * @private
 */
function getPersonalityTraitDisplays(graph: WorldGraph, agentId: string): PersonalityTraitDisplay[] {
  return getActorTraits(graph, agentId)
    .map(({ trait }): PersonalityTraitDisplay | null => {
      const def = trait.properties as unknown as TraitDefinitionProperties;
      if (def.subcategory !== 'personality') return null;
      // id shape: trait.personality.<reach>.<pole>
      const parts = trait.id.split('.');
      const reach = parts[2];
      const pole = parts[3];
      if (pole !== 'virtue' && pole !== 'vice') return null;
      return {
        id: trait.id,
        name: trait.name,
        pole,
        reach: reach ?? 'unknown',
        flavorText: def.flavorText ?? undefined,
        description: def.description ?? undefined,
      };
    })
    .filter((t): t is PersonalityTraitDisplay => t != null)
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Permanent contributors to an agent's moral baseline (THR-567) — the enumerable
 * "born as → marked by" provenance beneath the emergent personality traits. Two
 * sources, each mapped to the canonical axis it pushed on:
 *
 *   1. **Origin vignettes** ("born as") — the ids the birth-seeding phase drew and
 *      recorded on `node.properties.originVignettes` (THR-561), resolved back to
 *      their content via `getOriginVignetteById`. An unknown id is skipped fail-soft.
 *   2. **Permanent axis-contributing traits** ("marked by") — the agent's standing
 *      traits (non-decaying `has_trait` edges) whose definition carries
 *      `axisContributions`. This is the slot a formative-mark trait (THR-529) uses;
 *      one row per (trait × axis) so a multi-axis trait groups under each axis.
 *
 * Note the landed formative-mark effect (`axiological_mark_apply`) currently moves
 * the baseline *in place* without leaving a trait, so its provenance is not
 * enumerable here — only the resulting live position (`axiologicalProfile`) reflects
 * it. Marks authored as permanent axis-contributing traits surface automatically.
 *
 * A contribution referencing an axis id absent from the registry is skipped (the
 * same fail-soft the baseline computation applies). Sorted origin-first, then by
 * axis order, so the UI reads born→marked per axis.
 * @private
 */
function getPersonalityContributorDisplays(graph: WorldGraph, agentId: string): PersonalityContributorDisplay[] {
  const node = graph.getNode(agentId);
  if (!node) return [];
  const out: PersonalityContributorDisplay[] = [];

  // 1. Origin vignettes — provenance ids on the node.
  const vignetteIds = (node.properties as Record<string, unknown>).originVignettes;
  if (Array.isArray(vignetteIds)) {
    for (const vid of vignetteIds) {
      if (typeof vid !== 'string') continue;
      const v = getOriginVignetteById(vid);
      if (!v) continue; // unknown id — skip fail-soft.
      const axis = getAxisByReach(v.reach);
      out.push({
        id: v.id,
        source: 'origin',
        axisId: axis.axisId,
        reach: axis.reachDomain,
        pole: v.pole,
        text: v.text,
      });
    }
  }

  // 2. Permanent traits carrying axisContributions — one row per (trait × axis).
  for (const { trait, edge } of getActorTraits(graph, agentId)) {
    const assignment = edge.properties as unknown as TraitAssignmentProperties;
    // Temporary assignments (a finite tick countdown) are not part of the standing baseline.
    if (typeof assignment.ticksRemaining === 'number') continue;
    const def = trait.properties as unknown as TraitDefinitionProperties;
    const contribs = def.axisContributions;
    if (!contribs) continue;
    for (const [axisId, delta] of Object.entries(contribs)) {
      if (typeof delta !== 'number' || delta === 0) continue;
      const axis = getAxisById(axisId);
      if (!axis) continue; // unknown axis — skip fail-soft.
      out.push({
        id: `${trait.id}.${axisId}`,
        source: 'mark',
        axisId,
        reach: axis.reachDomain,
        pole: delta >= 0 ? 'virtue' : 'vice',
        text: trait.name,
        detail: def.flavorText || def.description || undefined,
      });
    }
  }

  return out;
}

/**
 * Build display-ready trait summaries from an agent's has_trait edges.
 * Excludes condition traits (shown separately in Conditions section).
 * Only includes 'public' visibility traits for the standard detail panel.
 * @private
 */
function getAgentTraitSummaries(graph: WorldGraph, agentId: string): TraitSummary[] {
  return getActorTraits(graph, agentId)
    .map(({ trait, edge, level }) => {
      const def = trait.properties as unknown as TraitDefinitionProperties;
      const assignment = edge.properties as unknown as TraitAssignmentProperties;
      // Skip conditions — displayed in their own section
      if (def.subcategory === 'condition') return null;
      // Skip divine-only traits unless visibility is overridden on the edge
      if ((assignment.visibility ?? def.visibility) === 'divine_only') return null;
      return {
        id: trait.id,
        name: trait.name,
        category: def.subcategory ?? 'innate',
        level,
        maxLevel: def.maxLevel ?? 1,
        description: def.description ?? '',
        flavorText: def.flavorText ?? '',
        visibility: assignment.visibility ?? def.visibility ?? 'public',
        domainContributions: (def.domainContributions ?? {}) as Record<string, number>,
      };
    })
    .filter((t): t is TraitSummary => t != null)
    .sort((a, b) => {
      // Sort by category, then name
      const catOrder = ['innate', 'cultural', 'bestowed', 'destiny', 'mastery', 'reputation', 'scar'];
      const ai = catOrder.indexOf(a.category);
      const bi = catOrder.indexOf(b.category);
      if (ai !== bi) return ai - bi;
      return a.name.localeCompare(b.name);
    });
}

/**
 * Extract culture name from an agent's belongs_to edges.
 * Returns the first culture name found, or undefined if no culture edges exist.
 * @private
 */
function getAgentCultureName(graph: WorldGraph, agentId: string): string | undefined {
  const cultures = getActorCultures(graph, agentId);
  return cultures.length > 0 ? cultures[0].culture.name : undefined;
}

/**
 * Aggregate active ambitions into display-ready ActiveIntent objects.
 * Sorted primary-first. Always populated in prototype (PROTOTYPE_INTENT_VISIBLE = true).
 * @private
 */
function getAgentIntents(graph: WorldGraph, agentId: string): ActiveIntent[] {
  const ambitionEntries = getAgentAmbitions(graph, agentId)
    .filter(a => a.status === 'active');

  // TODO(THR-22): gate by familiarity tier when PROTOTYPE_INTENT_VISIBLE = false
  const intents: ActiveIntent[] = [];

  for (const entry of ambitionEntries) {
    const templateId = entry.ambition.properties.templateId as string;
    if (!templateId) continue; // fail-soft

    const template = findAmbitionTemplateById(templateId);
    if (!template) continue; // fail-soft

    const completedMilestoneIds = (entry.edge.properties.completedMilestones as string[]) ?? [];
    const priority = (entry.edge.properties.priority as 'primary' | 'secondary') ?? 'secondary';

    // Provenance and grievance state live on the *edge*, not the ambition node: the node
    // is shared per templateId, so two agents avenging two different harms pursue the
    // same node and only the edge knows whose harm it was (THR-1298).
    const props = entry.edge.properties;
    const mintedByLabel = typeof props.mintedByLabel === 'string' ? props.mintedByLabel : undefined;

    let grievance: IntentGrievance | undefined;
    if (props.grievance === true) {
      const culpritId = typeof props.culpritAgentId === 'string' ? props.culpritAgentId : undefined;
      // Fall back to the id, never to silence: a culprit whose node is gone is exactly
      // the case where the player most wants to know a vendetta is still being carried.
      const culpritName = culpritId
        ? (graph.getNode(culpritId)?.name ?? culpritId)
        : undefined;
      grievance = {
        ...(culpritId && { culpritId }),
        ...(culpritName && { culpritName }),
        heatWord: getGrievanceHeatWord(props.heat as number | undefined),
      };
    }

    intents.push({
      templateId,
      displayName: template.displayName,
      category: template.category,
      priority,
      completedMilestones: completedMilestoneIds.length,
      requiredMilestones: template.completion.requires,
      reachAffinity: { ...template.reachAffinity },
      ...(mintedByLabel && { mintedByLabel }),
      ...(grievance && { grievance }),
      ...((): { aimLine?: string } => {
        const aimLine = wantAimSheetLine(graph, agentId, entry.edge.id);
        return aimLine ? { aimLine } : {};
      })(),
      ...(!grievance && mintedByLabel && hasWantEndings(templateId) && typeof props.heat === 'number'
        && { heatWord: getGrievanceHeatWord(props.heat) }),
      ...(props.mood === true && { mood: true }),
      // THR-1779 — the line authors pronoun tokens; fill them for this mortal.
      ...(template.selectionProse?.[0] && {
        flavorText: resolveAmbitionProseFor(template.selectionProse[0], graph, agentId),
      }),
    });
  }

  // Sort: primary first, then secondary
  intents.sort((a, b) => {
    if (a.priority === 'primary' && b.priority !== 'primary') return -1;
    if (a.priority !== 'primary' && b.priority === 'primary') return 1;
    return 0;
  });

  return intents;
}

/**
 * Fulfilled ambitions for an agent, newest-first, for the ChronicleTab §Completed
 * Ambitions list (THR-721). Reads only `pursues` edges with `status: 'completed'`
 * and their `resolvedTick` (written by `ambitionTick.ts`). Abandoned/failed
 * ambitions are excluded — this is "who they became," not a failure ledger.
 * Capped at COMPLETED_AMBITIONS_MAX_DISPLAY (newest kept). Pure + fail-soft.
 */
export function getCompletedAmbitions(graph: WorldGraph, agentId: string): CompletedAmbition[] {
  // THR-2283: an ended want that carries a named ending shows for both outcomes — a vow
  // gone cold is part of the story too. An everyday want still shows only completed.
  const completed = getAgentAmbitions(graph, agentId)
    .filter(a => a.status === 'completed'
      || (a.status === 'abandoned' && typeof a.edge.properties.endedBy === 'string'));

  const results: CompletedAmbition[] = [];
  for (const entry of completed) {
    const templateId = entry.ambition.properties.templateId as string | undefined;
    const template = templateId ? findAmbitionTemplateById(templateId) : undefined;
    // Fail-soft: fall back to the ambition node name, then the id, so a missing
    // template never drops the entry (the completion still happened).
    const name = template?.displayName
      ?? (entry.ambition.properties.name as string | undefined)
      ?? entry.ambition.id;
    const resolvedTick = typeof entry.edge.properties.resolvedTick === 'number'
      ? (entry.edge.properties.resolvedTick as number)
      : undefined;

    const storyRow = describeWantEnding(graph, entry.edge, agentId);
    results.push({
      ambitionId: entry.ambition.id,
      name,
      resolvedTick,
      ...(storyRow ? { storyRow } : {}),
    });
  }

  // Newest first; entries missing a resolvedTick sort last (never throw).
  results.sort((a, b) => (b.resolvedTick ?? -Infinity) - (a.resolvedTick ?? -Infinity));

  return results.slice(0, COMPLETED_AMBITIONS_MAX_DISPLAY);
}

/**
 * The three keys a `hostile_to` edge stamps its provenance under.
 *
 * Duplicated from `undertakingMotive.ts` rather than shared, deliberately: that copy
 * gates a *verb* and this one renders a *line*, and a future migration that unifies the
 * spellings should be free to retire one reader without the other silently inheriting
 * its behaviour. The divergence itself is documented in `grievance/grudgeEdge.ts`.
 */
const HOSTILE_PROVENANCE_KEYS = ['cause', 'reason', 'basis'] as const;

/** The word the sheet uses for each way a mortal left (THR-1430). */
const DEATH_CAUSE_WORDS: Readonly<Record<string, string>> = {
  plot: 'slain',
  commission: 'slain',
  band: 'fell in a fight',
  lifecycle: 'died',
  // THR-1538 — a fight is a public deed; the sheet names the victor (see `killerIsKnown`).
  fight: 'slain',
  // THR-1566 — a commander who fell when their army broke.
  battle: 'fell in battle',
};

/**
 * Whether anyone could actually know who did this killing (THR-1430).
 *
 * The same seen-rule the chronicle uses, and the reason a clean kill names nobody:
 * a name reaches the sheet only where a witness carries a mark about the culprit, or
 * where somebody wrote a culprit-provenance hostile edge at them. `slainBy` is always
 * on the node — it is how the world knows — but the *player* is not the world.
 */
function killerIsKnown(graph: WorldGraph, victimId: string, killerId: string): boolean {
  try {
    // THR-1538 — a death in a fight was seen: a fight is a public deed, and plan doc
    // 1's chronicle line names the victor, so the sheet and the lair card do too.
    // THR-1566 — so was a death in battle: two armies watched it.
    const cause = graph.getNode(victimId)?.properties.deathCause;
    if (cause === 'fight' || cause === 'battle') return true;
    for (const edge of graph.getIncomingEdges(killerId, 'knows_secret_of')) {
      if (edge.source !== killerId) return true;
    }
    for (const edge of graph.getIncomingEdges(killerId, 'hostile_to')) {
      const props = edge.properties as Record<string, unknown>;
      if (HOSTILE_PROVENANCE_KEYS.some(k => typeof props[k] === 'string')) return true;
    }
    // The victim's own grudge, when the plot missed and they lived to hold one.
    return graph.getOutgoingEdges(victimId, 'hostile_to').some(e => e.target === killerId);
  } catch {
    // Fail-soft: an unreadable graph names nobody, which is the safe direction.
    return false;
  }
}

/**
 * Actor kinds that are not a *person* you can have history with.
 *
 * Factions, cultures and companies are all `type: 'actor'` — the node type does not
 * separate them, only `actorType` does — and every one of them writes or receives
 * `hostile_to`. An excommunication edge points from a guild at a member; a band's
 * opposition edge points between companies. Neither belongs in a list of people, and
 * filtering on `type === 'actor'` would have admitted all of them.
 *
 * Stated as an exclusion rather than an `=== 'individual'` allowlist so an actor whose
 * `actorType` is missing or new still renders their name. On a prose surface, a
 * stranger's name is a better failure than a real grudge silently disappearing.
 */
const COLLECTIVE_ACTOR_TYPES: ReadonlySet<string> = new Set(['faction', 'culture', 'group']);

/**
 * Standing grudges between this agent and other agents (THR-1298 slice 7).
 *
 * Read in both directions because `writeGrudge` writes the pair but the other two
 * writers do not: a one-sided edge from a mentorship falling-out still means blood, and
 * reading only outgoing would make the line depend on which half happened to be written.
 *
 * **Agent-to-agent only.** A faction's excommunication edge points at this agent too,
 * and it belongs on the Faction section rather than in a list of people — a guild is not
 * somebody you have history *with* in the sense this line means.
 *
 * Deterministic order (NFP #3): node-id sorted, so the prose never reshuffles between
 * two reads of an unchanged graph. Pure and fail-soft — a missing node is skipped, never
 * thrown on.
 */
export function getAgentGrudges(graph: WorldGraph, agentId: string): GrudgeSummary[] {
  // Map rather than Set: a pair written from both directions carries provenance on
  // whichever half its writer stamped, and first-seen wins so the reading is stable.
  const byTarget = new Map<string, string | undefined>();

  const record = (otherId: string, properties: Record<string, unknown>): void => {
    if (otherId === agentId || byTarget.has(otherId)) return;
    const other = graph.getNode(otherId);
    if (!other || other.type !== 'actor') return;
    if (COLLECTIVE_ACTOR_TYPES.has(String(other.properties.actorType))) return;
    let provenance: string | undefined;
    for (const key of HOSTILE_PROVENANCE_KEYS) {
      const value = properties[key];
      if (typeof value === 'string') { provenance = value; break; }
    }
    byTarget.set(otherId, provenance);
  };

  for (const edge of graph.getOutgoingEdges(agentId, 'hostile_to')) record(edge.target, edge.properties);
  for (const edge of graph.getIncomingEdges(agentId, 'hostile_to')) record(edge.source, edge.properties);

  return [...byTarget.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([targetId, provenance]) => ({
      targetId,
      targetName: graph.getNode(targetId)?.name ?? targetId,
      causeClause: getGrudgeCauseClause(provenance),
    }));
}

/**
 * Get info card data for an agent, filtered by knowledge level.
 * Returns null if agent not found or has no thread edge from ascendant.
 */
/**
 * THR-1815: the domain of a still-recent `lastTierCross`, or null. Fail-soft: an
 * unknown domain, a malformed record, or a tick in the future reads as nothing,
 * so the card renders as it did before.
 */
export function readRecentTierCross(raw: unknown, tick: number): ReachDomain | null {
  if (!raw || typeof raw !== 'object') return null;
  const { domain, tick: crossTick } = raw as { domain?: unknown; tick?: unknown };
  if (typeof domain !== 'string' || typeof crossTick !== 'number') return null;
  if (!(REACH_DOMAINS as readonly string[]).includes(domain)) return null;
  const age = tick - crossTick;
  if (age < 0 || age > RECENT_TIER_CROSS_WINDOW_TICKS) return null;
  return domain as ReachDomain;
}

export function getAgentInfoCard(
  graph: WorldGraph,
  agentId: string,
  ascendantId: string,
  knowledgeLevel: KnowledgeLevel,
  seed = 0,
  tick = 0,
  /**
   * The mortal's hold standing (THR-1448), resolved by the caller through the
   * runtime's political map — `null`/absent when they hold nothing or the caller has
   * no map. The card reads it; it never builds a projection of its own.
   */
  hold: HoldStanding | null = null,
  /**
   * The Reaches the god has read on this mortal (`AgentKnowledge.revealedDomains`,
   * Piercing Gaze). Each one joins `card.domains` whatever the knowledge level, so a
   * Gaze always shows on the sheet: before this the level alone picked the rows, and a
   * Reach read outside the top few was revealed and never drawn.
   */
  revealedDomains: ReadonlySet<string> | null = null,
): AgentInfoCardData | null {
  const detail = getAgentDetail(graph, agentId, ascendantId, tick);
  if (!detail) return null;

  const agentNode = graph.getNode(agentId);
  if (!agentNode) return null;

  const agentProps = agentNode.properties as Record<string, unknown>;
  const primarySphere = agentProps.primarySphere as string | undefined;
  const rarityTier = agentProps.rarityTier as number | undefined;
  const agentGender = agentProps.gender as string | undefined;
  const cultureName = getAgentCultureName(graph, agentId);
  const traitNames = getAgentTraitNames(graph, agentId);
  const narrativeDescriptors = getAgentNarrativeDescriptors(graph, agentId);

  // Base card (always visible)
  const card: AgentInfoCardData = {
    id: detail.id,
    name: detail.name,
    locationId: detail.locationId,
    locationName: detail.locationName,
    primarySphere,
    cultureName,
    knowledgeLevel,
    rarityTier,
    gender: agentGender,
  };

  const godMark = getFirstMarkDisplay(graph, agentId);
  if (godMark) card.godMark = godMark;

  const riteLine = getRiteSheetLine(graph, agentId);
  if (riteLine) card.riteLine = riteLine;

  // Companions — deliberately ungated (THR-1096 decision 8). Person-knowledge
  // gating does not apply: a mortal's companions belong to the bearer, and the
  // bearer's god sees the people around their own threads. Fail-open by design.
  const companions = getCompanions(graph, agentId);
  if (companions.length > 0) {
    card.companions = companions;
  }

  // What they hold and what they know (THR-1428) — ungated with `holdings` for the
  // same reason: a road somebody tolls is a public fact about them, and the places
  // they have surveyed are the product of work the world watched them do.
  if (detail.wealth != null) {
    card.wealth = detail.wealth;
    if (detail.wealthSource) card.wealthSource = detail.wealthSource;
  }
  if (detail.knownPlaces && detail.knownPlaces.length > 0) {
    card.knownPlaces = detail.knownPlaces;
  }

  // Intent data — always visible in prototype
  // TODO(THR-22): gate by familiarity tier when PROTOTYPE_INTENT_VISIBLE = false
  if (detail.intents && detail.intents.length > 0) {
    card.intents = detail.intents;
    const primary = detail.intents.find(i => i.priority === 'primary');
    if (primary) {
      card.primaryIntentSummary = {
        displayName: primary.displayName,
        category: primary.category,
      };
    }
  }

  // Company membership (THR-74) — public: a company is a visible band travelling
  // together, so it is not knowledge-gated. Cohesion is carried only as the prose
  // state; the number stays in debug.
  // THR-1430: asked through the kind-aware sibling, so a mortal's *ring* reaches the
  // sheet too. `getGroupOf` is company-only by design and would simply have omitted it.
  const group = getGroupOfKinds(graph, agentId, SHEET_GROUP_KINDS);
  if (group) {
    const leader = getGroupLeader(graph, group.id);
    const members = getGroupMembers(graph, group.id);
    const groupKind = getGroupKind(group) ?? 'company';
    card.company = {
      id: group.id,
      name: group.name,
      cohesionState: getCohesionState(getGroupCohesion(group)),
      role: leader?.id === agentId ? 'leader' : 'member',
      members: members.map(m => ({
        id: m.id,
        name: m.name,
        role: m.id === leader?.id ? 'leader' : 'member',
      })),
      kindWord: GROUP_KIND_WORDS[groupKind] ?? 'Company',
    };

    // A network is a web laid over the map, so where its people *are* is the line
    // that says what it is. Deduplicated by place and sorted, so the same list reads
    // the same way twice (NFP #3).
    if (groupKind === 'network') {
      const seen = new Map<string, string>();
      for (const m of members) {
        const locId = getAgentLocationId(graph, m.id);
        const loc = locId ? graph.getNode(locId) : undefined;
        if (loc && !seen.has(loc.id)) seen.set(loc.id, loc.name ?? loc.id);
      }
      card.company.memberLocations = [...seen.entries()]
        .map(([id, name]) => ({ id, name }))
        .sort((a, b) => a.name.localeCompare(b.name));
      card.company.sizeWord = networkSizeWord(members.length);
    }

    // Standing rivalries (THR-731). The grudge writer stamps `hostile_to` both ways
    // on a resolved group contest, but read both directions anyway: a one-sided edge
    // from any other writer still means blood, and reading only outgoing would make
    // the line depend on which half of a pair happened to be written first.
    const rivalIds = new Set<string>();
    for (const edge of graph.getOutgoingEdges(group.id, 'hostile_to')) rivalIds.add(edge.target);
    for (const edge of graph.getIncomingEdges(group.id, 'hostile_to')) rivalIds.add(edge.source);
    const rivals = [...rivalIds]
      // Deterministic order (NFP #3) — the prose must not reshuffle between reads.
      .sort((a, b) => a.localeCompare(b))
      .map(id => graph.getNode(id)?.name)
      .filter((name): name is string => !!name);
    if (rivals.length > 0) card.company.rivals = rivals;
  }

  // ── The dead (THR-1430) ──
  //
  // Since the plot, a death can leave a body the player is looking at — so the sheet
  // has to say what happened. The cause word is the node's own; *by whom* obeys the
  // chronicle's seen-rule, so a clean kill renders a death with no killer named,
  // which is the mechanically "unfair" and narratively correct answer.
  if (agentProps.deceased === true) {
    const causeWord = DEATH_CAUSE_WORDS[agentProps.deathCause as string] ?? 'died';
    const slainBy = typeof agentProps.slainBy === 'string' ? agentProps.slainBy : undefined;
    card.death = { causeWord };
    const pastLine = buildDeadPastLine(graph, agentId);
    if (pastLine) card.death.pastLine = pastLine;
    if (slainBy && killerIsKnown(graph, agentId, slainBy)) {
      const killer = graph.getNode(slainBy);
      if (killer?.name) card.death.by = killer.name;
    }
  }

  // Completed ambitions — biography for the ChronicleTab (THR-721). Populated in
  // the same read pass; the tab gates display on the primary-ambition gate.
  const completedAmbitions = getCompletedAmbitions(graph, agentId);
  if (completedAmbitions.length > 0) {
    card.completedAmbitions = completedAmbitions;
  }

  // Recognised+: expose influence tier; gate backstory on tier >= 1
  if (knowledgeLevel !== 'stranger') {
    card.influenceTier = detail.tier;
    if (detail.tier >= 1) {
      // Read readBackstoryTier from the thread edge
      const threadEdges = graph.getIncomingEdges(agentId, 'thread');
      const threadEdge = threadEdges.find(e => e.source === ascendantId);
      const readBackstoryTier = ((threadEdge?.properties as Record<string, unknown>)?.readBackstoryTier as number) ?? 0;
      card.backstory = generateTieredBackstory(agentId, graph, seed, detail.tier, readBackstoryTier as 0 | 1 | 2 | 3 | 4);
    }
  }

  // Recognised+: archetype, faction, culture, 1 domain (vague), 1 value, portrait
  if (knowledgeLevel !== 'stranger') {
    if (detail.archetype) {
      card.archetypeId = detail.archetype.id;
      card.archetypeLabel = detail.archetype.name;
    }
    if (detail.portraitUrl) {
      card.portraitUrl = detail.portraitUrl;
    }
    // A held town is a faction position (THR-1448). Today a mortal's hold has no words
    // on any player surface — `degradation` is a debug label and a marker opacity —
    // and the visibility-parity rule makes this the sheet's one line for it.
    if (hold) {
      const town = graph.getNode(hold.townId);
      if (town) {
        card.holdTownId = town.id;
        card.holdTownName = town.name ?? town.id;
        card.holdGripWord = gripWord(hold.grip);
        if (hold.realmNodeId) {
          const realm = graph.getNode(hold.realmNodeId);
          if (realm) {
            card.holdRealmNodeId = realm.id;
            card.holdRealmName = realm.name ?? realm.id;
          }
        }
      }
    }

    if (detail.factionName) {
      card.factionName = detail.factionName;
      // Populate faction rank/reputation from member_of edge
      const factionResult = getAgentFaction(graph, agentId);
      if (factionResult) {
        // The node id is what opens the sheet and resolves the heraldry
        // (THR-1149) — set it from the membership itself, not from the
        // definition, and set it whether or not a definition resolves.
        card.factionNodeId = factionResult.faction.id;
        const memberEdges = getFactionMembershipEdges(graph, agentId)
          .filter(e => e.target === factionResult.faction.id);
        if (memberEdges.length > 0) {
          const memberProps = memberEdges[0].properties as Partial<MemberOfEdgeProperties>;
          const factionDefId = memberProps.factionDefId;
          if (factionDefId) {
            card.factionDefId = factionDefId;
            const def = getFactionDefinition(factionDefId);
            if (def) {
              const rep = memberProps.reputation ?? 0;
              const rank = computeRankFromReputation(rep, def);
              card.factionRank = rank.name;
              card.factionThemeColor = def.themeColor;
              // known+ gets reputation number
              if (knowledgeLevel !== 'recognised') {
                card.factionReputation = rep;
              }
            }
          }
        }
      }
    }

    // Top 1 value for recognised
    const valuesToShow = knowledgeLevel === 'recognised' ? detail.topValues.slice(0, 1) : detail.topValues;
    if (valuesToShow.length > 0) {
      card.topValues = valuesToShow.map(tv => ({
        pair: tv.pair,
        word: natureValueWord(tv.pair, tv.value),
        pole: tv.value >= 0 ? 'a' : 'b',
      }));
    }

    // Top 1 domain (vague) for recognised, top 3 for known+
    const domainCount = knowledgeLevel === 'recognised' ? REACH_ROWS_BY_LEVEL.recognised : REACH_ROWS_BY_LEVEL.known;
    const sortedDomains = Object.entries(detail.reachCapabilities)
      .map(([domain, value]) => ({ domain: domain as ReachDomain, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, domainCount);

    const domainRows: NonNullable<AgentInfoCardData['domains']> = sortedDomains.map(({ domain, value }) => ({
      domain,
      word: getCapabilityWord(domain, value),
      tier: getCapabilityTier(value),
    }));

    // THR-1815 (PC-6): the aftermath names a tier-up; the card must list that domain
    // while it is recent, even when it sits below the top N. Appended, never swapped.
    const recentCross = readRecentTierCross(agentProps.lastTierCross, tick);
    if (recentCross && !domainRows.some(r => r.domain === recentCross)) {
      const value = detail.reachCapabilities[recentCross] ?? 0;
      domainRows.push({
        domain: recentCross,
        word: getCapabilityWord(recentCross, value),
        tier: getCapabilityTier(value),
        recentTierCross: true,
      });
    }

    if (domainRows.length > 0) card.domains = domainRows;
  }

  // THR-2139 — the reputation word is set at every level; the sheet's reputation row
  // (`personRows.ts` `reputation`) is its one gate. It was set only at intimate+, so at
  // `known` the row counted as revealed but had no word and read "no one has spoken of
  // it" beside an Aftermath that had just moved it.
  card.reputationWord = getReputationWord(detail.reputationScore);

  // THR-2072 — the factions with an open price on this mortal. Not gated on knowledge: a
  // bounty is a posted price anyone can hear of, unlike a private grudge. Set only while
  // one is open (Law 56), so the Blood row line goes when the bounty does.
  try {
    const bountiesOn = bountiesOnTarget(graph, agentId, tick);
    if (bountiesOn.length > 0) card.bountiesOn = bountiesOn;
  } catch {
    // Fail-soft: no line rather than no sheet.
  }

  // Known+: key bonds and 1 quote
  if (knowledgeLevel !== 'stranger' && knowledgeLevel !== 'recognised') {
    if (detail.topBonds.length > 0) {
      card.topBonds = detail.topBonds.map(bond => ({
        targetId: bond.targetId,
        name: bond.targetName,
        strengthWord: getBondStrengthWord(bond.strength),
        sentiment: bond.sentiment >= 0 ? 'positive' : 'negative',
        basis: bond.basis,
      }));
    }

    // Standing grudges (THR-1298). Set only when at least one exists, so an agent who
    // has never wronged anyone renders no section at all rather than an empty heading.
    const grudges = getAgentGrudges(graph, agentId);
    if (grudges.length > 0) card.grudges = grudges;

    // Live marks and favours (THR-1439), gated here with bonds and grudges. `detail`
    // already carries the strand, computed since THR-30 — it simply had no renderer a
    // player could open until the Bonds tab's Agreements rows, and this copy is what
    // gets it there. `undefined` when the agent holds and owes nothing, so the section
    // keeps its placeholder rather than rendering an empty list.
    if (detail.leverage) card.leverage = detail.leverage;

    // Known level: exactly 1 quote
    if (knowledgeLevel === 'known') {
      const dominantValueLabels = detail.topValues
        .slice(0, 3)
        .map(tv => getValueWord(tv.pair, tv.value));

      const prng = mulberry32(agentId.charCodeAt(0) ^ (agentId.length * 37));
      const allQuotes = generateQuotes(
        {
          archetypeId: detail.archetype?.id ?? 'sage',
          dominantValues: dominantValueLabels,
          primarySphere: primarySphere ?? 'eye',
          name: detail.name,
        },
        prng,
      );
      card.quotes = [allQuotes[0]];
    }
  }

  // Intimate+: full 9 domains, quotes, cooperation strategy, reputation, all traits, backstory paragraph 1
  if (knowledgeLevel === 'intimate' || knowledgeLevel === 'transparent') {
    // All 8 domains
    card.domains = Object.entries(detail.reachCapabilities)
      .map(([domain, value]) => ({
        domain: domain as ReachDomain,
        word: getCapabilityWord(domain as ReachDomain, value),
        tier: getCapabilityTier(value),
      }));

    // Generate all quotes
    const dominantValueLabels = detail.topValues
      .slice(0, 3)
      .map(tv => getValueWord(tv.pair, tv.value));

    const prng = mulberry32(agentId.charCodeAt(0) ^ (agentId.length * 37));
    const quotes = generateQuotes(
      {
        archetypeId: detail.archetype?.id ?? 'sage',
        dominantValues: dominantValueLabels,
        primarySphere: primarySphere ?? 'eye',
        name: detail.name,
      },
      prng,
    );
    card.quotes = quotes;

    card.cooperationStrategy = detail.cooperationStrategy ?? undefined;

    // Emergent personality traits render in their own distinguished Personality
    // section (THR-562); pull them out of the generic trait chips so they aren't
    // shown twice.
    const personalityTraits = getPersonalityTraitDisplays(graph, agentId);
    if (personalityTraits.length > 0) {
      card.personalityTraits = personalityTraits;
    }
    const personalityNames = new Set(personalityTraits.map(t => t.name));

    // Permanent baseline contributors ("born as → marked by") — the layer beneath
    // the emergent traits and the live axis position (THR-567).
    const personalityContributors = getPersonalityContributorDisplays(graph, agentId);
    if (personalityContributors.length > 0) {
      card.personalityContributors = personalityContributors;
    }

    // All (non-personality) traits, plus the meeting's narrative descriptors
    // (THR-872) — the character-sheet trait list is the first production reader
    // of the landed field. Descriptors follow the earned traits: what the world
    // has since made of this person reads before how they were first drawn.
    // The First's mark has its own chip in Identity (THR-1755) — never shown twice.
    const genericTraitNames = traitNames.filter(n => !personalityNames.has(n) && n !== godMark?.name);
    const displayTraits = [
      ...genericTraitNames,
      ...narrativeDescriptors.filter(d => !genericTraitNames.includes(d)),
    ];
    if (displayTraits.length > 0) {
      card.allTraits = displayTraits;
    }

    // Generate backstory paragraph 1
    const bondNames = detail.topBonds.map(b => b.targetName);
    const cultureNameForBackstory = cultureName ?? 'The Forgotten Lands';

    const prng2 = mulberry32((agentId.charCodeAt(0) ^ 0xdeadbeef) * 17);
    const backstory = generateBackstory(
      {
        archetypeId: detail.archetype?.id ?? 'sage',
        cultureName: cultureNameForBackstory,
        traitNames,
        narrativeDescriptors,
        bondNames,
        name: detail.name,
        primarySphere: primarySphere ?? 'eye',
      },
      prng2,
    );

    const paragraphs = backstory.split('\n\n');
    card.backstoryParagraph1 = paragraphs[0];

    // Attachment data (intimate+)
    const attachments = getAgentAttachments(graph, agentId, tick);
    if (attachments.possessions.length > 0) {
      card.possessions = attachments.possessions;
    }
    if (attachments.conditions.length > 0) {
      card.afflictions = attachments.conditions;
    }
    if (attachments.holdings.length > 0) {
      card.holdings = attachments.holdings;
    }
    const giftsAndBurdens = [...attachments.powers, ...attachments.agreements];
    if (giftsAndBurdens.length > 0) {
      card.giftsAndBurdens = giftsAndBurdens;
    }
    if (attachments.knownSpells.length > 0) {
      card.knownSpells = attachments.knownSpells;
    }

    // Expose axiological profile for archetype epithet derivation (intimate+)
    const axioProfile = (agentNode.properties as Record<string, unknown>).axiologicalProfile as AxiologicalProfile | undefined;
    if (axioProfile) {
      card.axiologicalProfile = axioProfile;
    }

    // Expose Core profile for the character-sheet Core section (intimate+)
    const coreProfile = (agentNode.properties as Record<string, unknown>).coreProfile as CoreProfile | undefined;
    if (coreProfile) {
      card.coreProfile = coreProfile;
    }
  }

  // ─── Active Effects (always visible — player's own divine actions) ──
  const divineInfluences = getDivineInfluences(graph, agentId);
  const activeEffects: ActiveEffect[] = [];

  for (const influence of divineInfluences) {
    // THR-1781: a paid whisper waiting for its first decision has not started
    // fading — show it at full strength, with the time left in its hold.
    if (isWhisperHeld(influence, tick)) {
      const heldRemaining = Math.max(0, influence.tickApplied + WHISPER_HOLD_MAX_TICKS - tick);
      const heldHover = influenceChipHover(influence, durationLabel(heldRemaining));
      activeEffects.push({
        type: influence.interventionType,
        label: influenceChipNoun(influence.interventionType)
          ?? INTERVENTION_LABELS[influence.interventionType]
          ?? influence.interventionType,
        sphere: influence.sphere,
        strength: influence.initialStrength,
        ticksRemaining: heldRemaining,
        ...(heldHover ? { hover: heldHover } : {}),
      });
      continue;
    }
    if (influence.awaitingFirstRead === true) continue; // lapsed unread — don't show
    const strength = getCurrentStrength({
      initialStrength: influence.initialStrength,
      decayRate: influence.decayRate,
      minimumStrength: influence.minimumStrength,
      maxDuration: influence.maxDuration,
      tickApplied: influence.tickApplied,
    }, tick);

    if (strength <= 0) continue; // Expired — don't show

    const ticksRemaining = Math.max(0, (influence.tickApplied + influence.maxDuration) - tick);

    // THR-1606: the chip wears its sheet noun (Dreaming / Compelled) and carries
    // what it does on hover — each chip is one real `divineInfluences` entry (Law 56).
    const hover = influenceChipHover(influence, durationLabel(ticksRemaining));
    activeEffects.push({
      type: influence.interventionType,
      label: influenceChipNoun(influence.interventionType)
        ?? INTERVENTION_LABELS[influence.interventionType]
        ?? influence.interventionType,
      sphere: influence.sphere,
      strength,
      ticksRemaining,
      ...(hover ? { hover } : {}),
    });
  }

  if (activeEffects.length > 0) {
    card.activeEffects = activeEffects;
  }

  // The calling rides the same gate as the archetype label (THR-1299 slice 5).
  if (knowledgeLevel !== 'stranger') {
    const stored = readStoredCalling(agentNode);
    if (stored) card.calling = { title: stored.title, titleKey: stored.titleKey, sinceTick: stored.sinceTick };
    const trade = readTrade(agentNode);
    if (trade) card.tradeWord = trade.word;
  }

  if (revealedDomains && revealedDomains.size > 0) {
    const rows = card.domains ? [...card.domains] : [];
    for (const [domain, value] of Object.entries(detail.reachCapabilities) as [ReachDomain, number][]) {
      if (!revealedDomains.has(domain) || rows.some(r => r.domain === domain)) continue;
      rows.push({ domain, word: getCapabilityWord(domain, value), tier: getCapabilityTier(value) });
    }
    if (rows.length > 0) card.domains = rows;
  }

  return card;
}

/**
 * Get full profile data for an agent, filtered by knowledge level.
 * Returns undefined if knowledge level is below intimate.
 */
export function getAgentFullProfile(
  graph: WorldGraph,
  agentId: string,
  ascendantId: string,
  knowledgeLevel: KnowledgeLevel,
): AgentFullProfileData | undefined {
  // Only intimate+ can see full profile details
  if (knowledgeLevel === 'stranger' || knowledgeLevel === 'recognised' || knowledgeLevel === 'known') {
    return undefined;
  }

  const detail = getAgentDetail(graph, agentId, ascendantId);
  if (!detail) return undefined;

  const agentNode = graph.getNode(agentId);
  if (!agentNode) return undefined;

  const profile: AgentFullProfileData = {};

  const primarySphere = (agentNode.properties as Record<string, unknown>).primarySphere as string | undefined;
  const traitNames = getAgentTraitNames(graph, agentId);
  const narrativeDescriptors = getAgentNarrativeDescriptors(graph, agentId);
  const cultureName = getAgentCultureName(graph, agentId) ?? 'The Forgotten Lands';
  const dominantValueLabels = detail.topValues
    .slice(0, 3)
    .map(tv => getValueWord(tv.pair, tv.value));

  // Intimate+: quotes and backstory paragraph 1
  if (knowledgeLevel === 'intimate' || knowledgeLevel === 'transparent') {
    const prng = mulberry32(agentId.charCodeAt(0) ^ (agentId.length * 37));
    profile.quotes = generateQuotes(
      {
        archetypeId: detail.archetype?.id ?? 'sage',
        dominantValues: dominantValueLabels,
        primarySphere: primarySphere ?? 'eye',
        name: detail.name,
      },
      prng,
    );

    const bondNames = detail.topBonds.map(b => b.targetName);

    const prng2 = mulberry32((agentId.charCodeAt(0) ^ 0xdeadbeef) * 17);
    const backstory = generateBackstory(
      {
        archetypeId: detail.archetype?.id ?? 'sage',
        cultureName,
        traitNames,
        narrativeDescriptors,
        bondNames,
        name: detail.name,
        primarySphere: primarySphere ?? 'eye',
      },
      prng2,
    );

    const paragraphs = backstory.split('\n\n');
    profile.backstoryParagraph1 = paragraphs[0];
  }

  // Transparent only: full backstory and history timeline
  if (knowledgeLevel === 'transparent') {
    const bondNames = detail.topBonds.map(b => b.targetName);

    const prng = mulberry32((agentId.charCodeAt(0) ^ 0xdeadbeef) * 17);
    const backstory = generateBackstory(
      {
        archetypeId: detail.archetype?.id ?? 'sage',
        cultureName,
        traitNames,
        narrativeDescriptors,
        bondNames,
        name: detail.name,
        primarySphere: primarySphere ?? 'eye',
      },
      prng,
    );
    profile.fullBackstory = backstory;

    // History timeline from interactions
    profile.historyTimeline = detail.recentInteractions.map(interaction => ({
      tick: interaction.tick,
      event: `${interaction.actorMove} → ${interaction.targetMove} (${interaction.context})`,
    }));

    profile.dispositionRecord = detail.recentInteractions;
  }

  return profile;
}

// ─── Undertaking projection (THR-1292 §3) ───────────────────────────

/**
 * Project this agent's active undertakings into the player-facing summary.
 *
 * Replaces the retired `activeInitiative` node-property read. Two things it does
 * that the property read could not: it returns *all* of an agent's undertakings
 * rather than assuming one, and it reads the runtime record, so the surface can
 * never disagree with the engine about whether the work is still going.
 *
 * Fail-soft (NFP #4): no strategic state, or none for this agent, yields
 * `undefined` — the same shape the old absent-property path produced, so a surface
 * that renders nothing keeps rendering nothing.
 */
export function summarizeActiveUndertakings(
  strategicState: import('../types/strategicAction').StrategicRuntimeState | undefined,
  agentId: string,
): readonly ActiveUndertakingSummary[] | undefined {
  if (!strategicState) return undefined;
  const summaries: ActiveUndertakingSummary[] = [];
  for (const project of strategicState.projects) {
    if (project.actorId !== agentId || project.status !== 'active') continue;
    const template = getStrategicTemplate(project.templateId);
    summaries.push({
      projectId: project.projectId,
      templateId: project.templateId,
      displayName: template?.displayName ?? project.templateId,
      percentComplete: Math.max(0, Math.min(100, Math.round(
        (project.progress / Math.max(1, project.progressRequired)) * 100,
      ))),
      progressWord: describeWorkProgress(project).word,
      halts: project.halts ?? 0,
      escalated: project.escalated === true,
      lastBand: project.lastCheckpoint?.band,
    });
  }
  return summaries.length > 0 ? summaries : undefined;
}

/**
 * The sheet's rite line (THR-1754): the newest `riteHistory` entry, in the
 * calendar's words. Undefined for a mortal who never took part in a rite.
 */
export function getRiteSheetLine(graph: WorldGraph, agentId: string): string | undefined {
  const history = graph.getNode(agentId)?.properties.riteHistory;
  if (!Array.isArray(history) || history.length === 0) return undefined;
  const last = history[history.length - 1] as Partial<RiteHistoryEntry> | undefined;
  if (!last || typeof last.tick !== 'number') return undefined;
  const { season, year } = deriveSeasonAndYear(last.tick);
  return riteSheetLine(season, year, last.reception);
}
