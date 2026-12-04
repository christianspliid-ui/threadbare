// src/types/ambition.ts
import type { ReachDomain } from './traits';
import type { SphereName } from './index';
import type { AmbitionStrategicProfile } from './strategicAction';
import type { ValuePair } from './agent';
import type { WealthTier } from '../engine/wealth';

// ─── Ambition Categories ─────────────────────────────────────────
export type AmbitionCategory =
  | 'dominion'
  | 'mastery'
  | 'vengeance'
  | 'legacy'
  | 'survival'
  | 'discovery'
  | 'devotion';

// ─── Graph Conditions (milestone & abandonment checks) ──────────
export type GraphCondition =
  | { type: 'agent_reach_above'; reach: ReachDomain; threshold: number }
  | { type: 'agent_reach_below'; reach: ReachDomain; threshold: number }
  | { type: 'agent_has_bonds'; minCount: number; basis: string }
  /**
   * The agent holds (`owns` or `controls`) a Location or Place of this type. THR-1967
   * widened it additively: `locationType` may be a list (any one matches), and
   * `foundedBySelf` requires the held place to carry a `constructed_by` edge to the agent.
   */
  /*
   * THR-2284 (additive): `sinceWindow` asks that the founding (`constructed_by` edge's
   * `tick`) fall at or after the evaluation window's start — a town founded since the
   * want was born, not one founded long before it.
   */
  | { type: 'agent_controls_location'; locationType: string | readonly string[]; foundedBySelf?: boolean; sinceWindow?: boolean }
  /**
   * The agent's Means are at least this word (THR-1967): `getWealthTier(readWealth)`
   * at or above `tier` on the sheet's ladder. A missing agent reads `false`.
   */
  | { type: 'agent_means_at_least'; tier: WealthTier }
  /**
   * The agent holds at least `minCount` standing lanes (THR-1967): a `trades_with` edge
   * they toll (`controlledBy`), or whose Route they founded (`constructed_by` from the
   * identity node) or hold (`owns` on the identity node). Each lane counts once.
   */
  | { type: 'agent_holds_lanes'; minCount: number }
  /**
   * The agent's home settlement (residence origin, else last position, climbed to its
   * Location) contains a Place of this type (THR-1967). `false` with no home.
   */
  | { type: 'agent_home_has_place'; placeType: string }
  | { type: 'agent_has_trait'; trait: string }
  | { type: 'agent_lacks_trait'; trait: string }
  /**
   * The agent has kept at least `minCount` appointments (THR-1519, slice 3 of
   * THR-1479): the count of `appointment_kept` Event nodes the agent
   * `participated_in`. Missed meetings (`appointment_missed`) are deliberately not
   * counted — a broken promise is not progress toward anything. Fails soft to
   * `false` on a missing agent, so it can never auto-complete a milestone.
   */
  | { type: 'agent_kept_appointment'; minCount: number }
  /**
   * The pursuing agent is dead (THR-808).
   *
   * Self-referential twin of `target_agent_eliminated`, and the honest shape for the
   * "abandon when the agent dies" beat that content previously wrote as
   * `agent_lacks_trait: 'living'` — aliveness is engine state, not a trait, and no
   * producer has ever minted a `living` trait, so that gate was permanently false.
   */
  | { type: 'agent_deceased' }
  /**
   * The agent has held one position for `minTicks`, counted from the later of its
   * arrival and the evaluation window's start (THR-822).
   *
   * The window is what makes this safe as an abandonment trigger. Passed the pursuing
   * ambition's `assignedTick`, the condition cannot hold before `assignedTick +
   * minTicks` however long the agent had already been sitting still — so "they set out,
   * and then they stopped" is measured rather than assumed. Without a window (or
   * without a clock in the evaluation context) it fails soft to `false`.
   *
   * Residence is *observed*, not written by movement code — see `agentResidence.ts`.
   */
  | { type: 'agent_settled_since'; minTicks: number }
  /**
   * The agent is settled somewhere that is not where it originated, for `minTicks`
   * under the same window rule as `agent_settled_since` (THR-822).
   *
   * "Rooted, and not at home." Distinct from `agent_not_in_region`, which reads a
   * region literal an author has to know in advance; this reads the agent's own
   * first-observed position, so it works for any agent in any world.
   */
  | { type: 'agent_away_from_origin'; minTicks: number }
  | { type: 'target_agent_eliminated'; targetRef: string }
  /**
   * The culprit named by *this* grievance is dead (THR-1298 slice 6).
   *
   * The THR-812-safe shape of the beat both vengeance ambitions were originally
   * authored for. `target_agent_eliminated` needed the author to name the target, and
   * every shipped authoring named an unbindable `$`-ref because nobody can know at
   * authoring time who will do the harm. This names nobody: it reads `culpritAgentId`
   * off the `pursues` edge the milestone is being evaluated *for*, which is a real node
   * id the mint lane wrote at mint time.
   *
   * Carries no fields for the same reason — the edge is the binding. It fails soft to
   * `false` without an edge context or on a non-grievance ambition, so authoring it on
   * an ordinary template is inert rather than wrong.
   */
  | { type: 'grievance_culprit_eliminated' }
  /**
   * The holder's own hand has reached this grievance's culprit (THR-2283, slice 1 of
   * THR-2281). Reads the holder's `participated_in` edges (primary role) to
   * `undertaking_outcome` event nodes written at or after the window start whose victim
   * or target is the edge's `culpritAgentId`.
   *
   * With `harmClasses`: any one such deed of a listed class holds — and for
   * `named_death`, so does a culprit whose node carries `slainBy` = the holder, because a
   * beast felled in a fight is marked dead without an outcome node. Without it: the
   * summed `harmMagnitude` of those deeds must reach the edge's founding `harmMagnitude`
   * times `GRIEVANCE_ANSWER_RATIO` — an answer must weigh as much as the wrong.
   *
   * Fails soft to `false` with no edge context, no culprit, or no founding magnitude.
   */
  | { type: 'grievance_culprit_struck'; harmClasses?: readonly string[] }
  /**
   * The holding this grievance was minted over is the holder's again (THR-2283). Reads
   * the minting event (`mintedByEventId` on the edge) for its `targetNodeId`; true when
   * the holder `owns` or `controls` that node. `false` when either is gone.
   */
  | { type: 'grievance_holding_retaken' }
  /**
   * The holder's home settlement was struck after the want was born (THR-2284, slice 2
   * of THR-2281): a razing or a seizure (`property_destroyed`, `holding_seized`) whose
   * outcome node occurred at the home or at a Place inside it, at or after the window
   * start — the want's own minting event, and a harm the holder did, never count. Home is the rule
   * `agent_home_has_place` uses. `false` with no home recorded.
   */
  | { type: 'agent_home_struck' }
  /**
   * The holder has held a position for `minTicks` (the `agent_settled_since` window
   * rule) that is not the minting event's site, nor inside it, when the site is where
   * they came from — their residence origin (THR-2284): "made a life far from Dunmar".
   * A mortal who never lived there has not fled it. All sides are climbed to their
   * Location before comparing.
   * `false` with no clock, no minting event or site, or no observed residence.
   */
  | { type: 'agent_left_minting_site'; minTicks: number }
  /**
   * The agent is currently in the region it originated from — or is not (THR-841).
   *
   * The region-relative twins of `agent_away_from_origin`, and the pair authored
   * content actually needs. `agent_in_region` below takes a region *literal*, and no
   * literal can ever match: region ids are minted per world as `region_0…region_N`
   * (`worldSeed.ts`) with names generated from historical-culture ownership, so an
   * author writing `'homeland'` or `'cursed'` names nothing that will ever exist. Both
   * shipped authorings did exactly that and were permanently false.
   *
   * These read the agent's own first-observed position instead, so they work for any
   * agent in any world with nothing for an author to know in advance — the same move
   * THR-822 made for `agent_away_from_origin`, one tier coarser. Where that condition
   * is location-exact and durational ("rooted, and not at home"), these are
   * region-coarse and instantaneous ("back in my own country" / "over the border").
   *
   * Fail-soft to `false` whenever either side is unresolvable — no origin recorded, no
   * current position, or a location whose region the graph cannot resolve. An
   * unresolvable side is "we do not know", never a measured negative, so a milestone
   * cannot self-complete on missing data.
   */
  | { type: 'agent_in_origin_region' }
  | { type: 'agent_not_in_origin_region' }
  /**
   * *Walk the old stones* (THR-1658). The agent stands within
   * `OLD_BANNER_RUIN_REACH_HEXES` of an elder ruin of one of the dead empires it
   * descends from (`descent.ts`). Instantaneous; a milestone latches once met.
   * Fails soft to `false` with no descent, no resolvable hex, or no such ruin.
   */
  | { type: 'agent_at_ancestral_ruin' }
  /**
   * *Take ground on the old land* (THR-1658). The agent holds, on an `owns` edge whose
   * `acquiredTick >= windowStartTick`, a Location or Place whose region's historical
   * culture is one of its descent cultures. The window is load-bearing — some heirs
   * already own old ground at t0 — so no window in the context reads `false`.
   */
  | { type: 'agent_took_ancestral_ground' }
  /**
   * *Rooted off the old land* (THR-1658) — the descent drive's abandonment. The agent
   * has held one position for `minTicks` (windowed, as `agent_settled_since`) and that
   * position's region was none of its dead empires' land. Region-aware where
   * `agent_away_from_origin` is location-exact: moving to the next town, a ruin or a
   * Place on the old land is not leaving it. `false` with no descent, no clock, or an
   * unresolvable region.
   */
  | { type: 'agent_rooted_off_ancestral_land'; minTicks: number }
  /**
   * Region-literal conditions. **Unusable by authored content** — see the block above:
   * region ids are generated per world, so a literal written into a template can never
   * match one. `contentInvariants` pins that no template authors either.
   *
   * They remain for callers holding a region id captured at *runtime* — omen scopes
   * (`{ kind: 'regional'; regionId }`), effect scopes (`{ scope: 'region'; regionId }`)
   * and stealth all carry real ones.
   */
  | { type: 'agent_in_region'; region: string }
  | { type: 'agent_not_in_region'; region: string };

// ─── Milestone ──────────────────────────────────────────────────
export interface Milestone {
  readonly id: string;
  readonly condition: GraphCondition;
  readonly prose: readonly string[];
}

// ─── Completion & Abandonment ───────────────────────────────────
export interface CompletionRule {
  readonly requires: number;
  readonly of: number;
}

export interface AbandonmentTrigger {
  readonly condition: GraphCondition;
  readonly prose: readonly string[];
}

export interface BondModifier {
  readonly bondType: string;
  readonly modifier: number;
}

/**
 * One value-axis lean an ambition template declares (THR-1298).
 *
 * `pole` names which end of the pair the drive belongs to. `virtue` is the pair's
 * first-named pole (the `+1` end in signed storage), `vice` the second.
 */
export interface PoleAffinity {
  readonly valuePair: ValuePair;
  readonly pole: 'virtue' | 'vice';
  /** Relative pull, multiplied by `POLE_AFFINITY_WEIGHT`. */
  readonly weight: number;
}

// ─── Ambition Template ──────────────────────────────────────────
export interface AmbitionTemplate {
  readonly id: string;
  readonly displayName: string;
  readonly category: AmbitionCategory;

  // Filter 1 — Can I?
  readonly reachFloors: Partial<Record<ReachDomain, number>>;
  readonly requiredTraits: readonly string[];
  readonly blockingTraits: readonly string[];
  /**
   * Only a mortal who descends from a dead empire may take this up (THR-1658).
   * Read by `passesEligibility` against `AmbitionAgentSnapshot.descentCultureIds`.
   * Absent ⇒ no gate. A snapshot without the field fails the gate (fail-closed), so a
   * caller that does not know descent never hands the drive to someone without it.
   */
  readonly requiresDescent?: true;

  // Filter 2 — Should I?
  readonly sphereAffinities: readonly SphereName[];
  readonly bondModifiers: readonly BondModifier[];
  readonly boostingTraits: readonly string[];

  // Behavior — biases action selection
  readonly reachAffinity: Partial<Record<ReachDomain, number>>;

  /**
   * Which end of a value axis this drive speaks to (THR-1298).
   *
   * Revenge leans the vice pole of mercy; protection leans the virtue pole. With this,
   * two agents handed the same harm want different things because of who they *are*
   * rather than only what they can do — the reach terms above answer "can I", this
   * answers "is this me".
   *
   * A consequence named in the ruling and embraced: the god's fork-lean drifts these
   * poles, so pressing a mortal toward ruthlessness changes which drive their next
   * wound mints, with no further wiring.
   *
   * Every `valuePair` must be a member of `VALUE_PAIRS` — a schema test pins it, since
   * an unknown pair contributes 0 forever and reads as mistuning rather than a typo.
   */
  readonly poleAffinities?: readonly PoleAffinity[];

  // Progress
  readonly milestones: readonly Milestone[];
  readonly completion: CompletionRule;
  readonly abandonmentTriggers: readonly AbandonmentTrigger[];
  readonly abandonmentCooldown: number;

  // Strategic profile (optional — ambitions without this skip strategic candidate generation)
  readonly strategicProfile?: AmbitionStrategicProfile;

  // Prose
  readonly selectionProse: readonly string[];
  readonly milestoneProse: Record<string, readonly string[]>;
  readonly completionProse: readonly string[];
  readonly abandonmentProse: readonly string[];
}


// ─── Active Ambition (on an agent) ──────────────────────────────
export type AmbitionPriority = 'primary' | 'secondary';
export type AmbitionStatus = 'active' | 'completed' | 'abandoned';

export interface ActiveAmbition {
  readonly templateId: string;
  readonly priority: AmbitionPriority;
  readonly status: AmbitionStatus;
  readonly assignedTick: number;
  readonly completedMilestones: readonly string[];
  readonly resolvedTick?: number;
}

// ─── Edge properties for 'pursues' edge ─────────────────────────
export interface PursuesEdgeProperties {
  readonly priority: AmbitionPriority;
  readonly status: AmbitionStatus;
  readonly assignedTick: number;
  readonly completedMilestones: string[];
  readonly resolvedTick?: number;
  /**
   * Why an `abandoned` edge closed, when the reason is one the chronicle names
   * (THR-1383). Absent on an ordinary abandonment. `displaced_by_grievance`: a heavy
   * enough harm took this secondary want's slot for a vendetta.
   */
  readonly abandonedReason?: 'displaced_by_grievance';
  /**
   * The named ending that closed this edge (THR-2283): an id from `WANT_ENDINGS` or one
   * of the system endings (`displaced`, `replaced`, `died`). Written only by
   * `closeWant()`; absent on an everyday want and on an edge still active.
   */
  readonly endedBy?: string;
  /** The deed's outcome node, when a deed closed the want (THR-2283). Provenance only. */
  readonly endedByEventId?: string;
  /**
   * THR-2285: the holder carries this want as a mood — they feel it but do not decide,
   * so the world cannot keep it as a promise. A mood is evaluated, cools and ends like a
   * want, but raises no chronicle line and no milestone toast; the sheet shows it as
   * "Carried, not pursued". Set at mint (and on any later pass) while the holder is not
   * `isAutonomousDecisionActor`; removed when they come to decide (kindling).
   */
  readonly mood?: true;
  /** THR-2285: the tick a mood was kindled into a want. Provenance only. */
  readonly kindledTick?: number;
  /** Present when the world minted this ambition from an event node (THR-726). */
  readonly mintedByEventId?: string;
  /** Prose stem naming the minting event, for motive-receipt provenance (THR-726). */
  readonly mintedByLabel?: string;

  // ─── Grievance state (THR-1298) ─────────────────────────────────
  //
  // Per-instance, so it lives on the edge rather than the ambition node: ambition nodes
  // are shared per `templateId`, and two agents avenging two different harms pursue the
  // same node. Every field is optional — a drive without them is an ordinary ambition,
  // which is most of them.

  /** `true` marks this drive as a vendetta rather than a want. */
  readonly grievance?: true;
  /** Who the grievance is held against. */
  readonly culpritAgentId?: string;
  /** How badly the founding harm landed, on the `HARM_MAGNITUDE_BY_CLASS` scale. */
  readonly harmMagnitude?: number;
  /** Current heat; decays on the milestone pass and demotes to a grudge when cold. */
  readonly heat?: number;
  /** How far down a revenge chain this sits — capped so chains stay spotlight-only. */
  readonly chainDepth?: number;
}
