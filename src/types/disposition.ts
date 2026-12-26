// ─── Cooperation Strategy Types ──────────────────────────────────

/** Game-theoretic cooperation strategies for agents in social interactions */
export type CooperationStrategy =
  | 'tit-for-tat'
  | 'grudger'
  | 'pavlov'
  | 'always-cooperate'
  | 'always-defect';

export const COOPERATION_STRATEGIES: CooperationStrategy[] = [
  'tit-for-tat',
  'grudger',
  'pavlov',
  'always-cooperate',
  'always-defect',
];

// ─── Social Orientation (on action templates) ────────────────────

/** The cooperative/defective bias of an action template or candidate */
export type SocialOrientation = 'cooperative' | 'defective' | 'neutral';

// ─── Interaction History ─────────────────────────────────────────

/** A single interaction record between two actors */
export interface InteractionRecord {
  tick: number;
  actorMove: 'cooperate' | 'defect';
  targetMove: 'cooperate' | 'defect';
  context: string; // action template ID
  stakes: 'low' | 'high';
  /** The Chronicle line that told it (`phraseId`), so the same mortal is not given it twice. */
  told?: string;
}

// ─── Dilemma Events ──────────────────────────────────────────────

/** Outcome of a prisoner's dilemma interaction */
export type DilemmaOutcome =
  | 'mutual_trust'
  | 'betrayed'
  | 'exploitation'
  | 'mutual_distrust';

/** A significant social dilemma event that shapes reputation */
export interface DilemmaEvent {
  tick: number;
  actorId: string;
  targetId: string;
  actorMove: 'cooperate' | 'defect';
  targetMove: 'cooperate' | 'defect';
  outcome: DilemmaOutcome;
  stakes: number; // 0.0-1.0 scale
  context: string; // action template ID
}

// ─── Edge Property Interfaces ───────────────────────────────────

/**
 * Typed properties for 'relates_to' edges (inter-actor relationships).
 * Stored on GraphEdge.properties for edges of type 'relates_to'.
 */
export interface RelatesToEdgeProperties {
  /** Relationship polarity: -1 (hatred) to 1 (devotion) */
  sentiment: number;
  /** Bond intensity: 0 (stranger) to 1 (lifelong) */
  strength: number;
  /** Relationship basis category */
  basis: string;
  /** History of cooperation/defection moves */
  interactionLog?: InteractionRecord[];
  /**
   * Trust score: -1 (deep distrust) to 1 (absolute trust).
   * Evolves via cooperative (+0.03) / defective (-0.08) interactions.
   * Decays toward 0 per tick. Used by reputation walks and social scoring.
   */
  trust: number;
}

/**
 * Typed properties for 'member_of' edges (actor → faction/group membership).
 * Stored on GraphEdge.properties for edges of type 'member_of'.
 */
export interface MemberOfEdgeProperties {
  /** Membership role (e.g., 'member', 'adept', 'leader') — derived from rank tier ID */
  role: string;
  /**
   * Rank within the faction: 0 (recruit) to 1 (leader).
   * Used for faction intelligence gating and social scoring.
   */
  rank: number;
  /**
   * Tick when this membership was established.
   * Used for seniority calculations.
   */
  joinedTick: number;
  /**
   * Faction reputation: 0.0 to 1.0. The single lever that drives rank,
   * access, bonuses, and expulsion. Decays per tick without activity.
   * Optional for backward-compat with pre-faction member_of edges (defaults to 0).
   */
  reputation?: number;
  /**
   * Links to FactionDefinition.id for lookup of rank tiers, decay rates, etc.
   * Optional for backward-compat with pre-faction member_of edges (economic guilds).
   */
  factionDefId?: string;
  /**
   * Set to true when reputation crosses a rank threshold, triggering an
   * auto-injected promotion encounter candidate at elevated priority (9.0).
   * Cleared when the promotion encounter is completed.
   */
  promotionPending?: boolean;
  /**
   * Tick of the most recent faction-relevant activity.
   * Used to gate reputation decay behind a grace window so membership
   * erodes from neglect, not simply from time passing.
   */
  lastFactionActivityTick?: number;
}

// ─── Trust Constants ────────────────────────────────────────────

/**
 * THR-1422: re-exported from the central tuning file, not redeclared here.
 *
 * These three carried a second declaration in this module with its own
 * doc-comments and no importers, while `trustMechanics.ts` — the only consumer
 * — read `agent-behavior-constants.ts`. Tuning the copy in a types module would
 * have changed nothing in the simulation. That file is the tuning surface (it
 * carries the `@range` annotations the CMS panel renders), so it owns them;
 * this re-export mirrors the one `trustMechanics.ts` already publishes.
 */
export {
  TRUST_COOPERATE_DELTA,
  TRUST_DEFECT_DELTA,
  TRUST_DECAY_PER_TICK,
} from '../data/agent-behavior-constants';

/** Default trust for new relationships */
export const DEFAULT_TRUST = 0;

/** Default rank for backfilled member_of edges */
export const DEFAULT_MEMBER_RANK = 0.3;

// ─── Tunable Constants ───────────────────────────────────────────

/** Bonus to disposition when agent cooperates (paradoxical: rewards agents for being nice) */
export const DISPOSITION_COOPERATE_BONUS = 0.3;

/** Bonus to disposition when agent defects (paradoxical: rewards exploitation success) */
export const DISPOSITION_DEFECT_BONUS = 0.3;

/** Reputation decays per tick (accounts for agents forgetting/moving on) */
export const REPUTATION_DECAY_PER_TICK = 0.005;

/** Maximum interaction records to keep in agent's social memory */
export const INTERACTION_LOG_CAP = 10;

/** Stakes threshold above which a dilemma triggers narrative event */
export const DILEMMA_STAKES_THRESHOLD = 0.3;

/** Ticks two people leave each other alone after their dealings, so a tie moves a few times in an age. */
export const DILEMMA_PAIR_REST_TICKS = 96;

/** Above this the Chronicle line is about something serious (`*.medium` in `DILEMMA_STAKES_PROSE`)... */
export const DILEMMA_STAKES_WORD_MEDIUM = 0.5;

/** ...and above this about something that changes a life (`*.high`). */
export const DILEMMA_STAKES_WORD_HIGH = 0.6;

/** Base stakes floor — every dilemma candidate gets this minimum to enable non-gold/non-iron spheres */
export const STAKES_BASE = 0.15;

/** Reputation boost when agent cooperates */
export const REPUTATION_UPDATE_COOPERATE = 0.05;

/** Reputation penalty when agent defects */
export const REPUTATION_UPDATE_DEFECT = -0.08;

/** Default reputation for new acquaintances */
export const DEFAULT_REPUTATION = 0.5;

// ─── Stakes Computation Weights ──────────────────────────────────

/** Weight: interaction involves Gold domain (trade, wealth) */
export const STAKES_DOMAIN_GOLD = 0.3;

/** Weight: interaction involves Iron domain (warfare, conflict) */
export const STAKES_DOMAIN_IRON = 0.4;

/** Weight: extreme sentiment values (hatred or devotion) */
export const STAKES_EXTREME_SENTIMENT = 0.2;

/** Weight: one actor is faction leader (leadership role multiplier) */
export const STAKES_FACTION_LEADER = 0.3;

/** Weight: territory or strategic control is at stake */
export const STAKES_TERRITORY_CONTROL = 0.3;

// ─── Dilemma Outcome Effects ────────────────────────────────────

/** Sentiment boost for mutual trust outcome */
export const DILEMMA_MUTUAL_TRUST_SENTIMENT = 0.04;

/** Bond strength boost for mutual trust outcome */
export const DILEMMA_MUTUAL_TRUST_STRENGTH = 0.02;

/** Sentiment penalty for betrayal outcome */
export const DILEMMA_BETRAYAL_SENTIMENT = -0.15;

/** Sentiment penalty for mutual distrust outcome */
export const DILEMMA_MUTUAL_DISTRUST_SENTIMENT = -0.04;
