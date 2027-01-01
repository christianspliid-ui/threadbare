/**
 * Agent Lifecycle Engine — death, birth, and migration mechanics.
 *
 * Adds population dynamics so the world evolves over time instead of
 * staying frozen with the same agents from world seeding.
 *
 * All functions are pure (read graph, return events + mutations).
 */
import { genderForArchetype } from '../data/portrait-assets';
import type { GameState, TickEvent } from '../types/gameState';
import type { SphereName } from '../types/index';
import type { ReachDomain } from '../types/traits';
import { SPHERE_NAMES } from '../types/index';
import { DEFAULT_REPUTATION } from '../types/disposition';
import { NARRATIVE_ARCHETYPES } from '../data/archetype-content';
import type { CultureIdentity, CulturePhoneticSignature } from '../types/culture';
import { pickCulturalName } from '../data/culture-name-pools';
import { assignCooperationStrategy } from './disposition';
import { generateAxiologicalProfile } from './agentGeneration';
import { assignInitialAmbitions, assignAmbitionToActor, spentSpotlightPull } from './ambitionAssignment';
import { collectBusyActorIds } from './spotlightPull';
import { AMBITION_TEMPLATES } from '../data/ambition-templates';
import { validateAgentIntegrity } from './agentValidation';
import { emitTrace } from './traceBuffer';
import { getAvatarsOf, getAgentLocation, getAgentsAtLocation, getActorCultures } from './graphQueries';
import { markAspectEchoOnDeath } from './aspects';
import {
  readFlagOverride,
  readMultiplierOverride,
  type RuleOverrideContext,
} from './effects/ruleOverrideConsumers';
import type { EncounterCacheManager } from './encounterCache';
import { touchWorld, type SimulationRuntime } from './simulationRuntime';
import { drainMintQueue } from './binding/mintInhabitant';
import { generateRoleCapabilities } from './npcGraduation';
import { BORN_LATER_PREFER_CONTENT_LOCATIONS, BORN_LATER_MIN_TEMPLATES } from '../data/agent-behavior-constants';
import { LAST_DEATH_TICK_PROPERTY } from '../data/death-site-unrest-constants';
import { resolveToParentLocation } from './sublocationShape';

/** THR-2229 — the thread facts the god's note on its First keeps past a death. */
const FIRST_ENDING_THREAD_FACTS = [
  'apotheosisBand', 'apotheosisGodPaid', 'ordealOutcome', 'ordealBand', 'ordealGodPaid', 'ordealLean',
  'returnEnding', 'returnEndingTick',
] as const;

// ─── Seeded PRNG ──────────────────────────────────────────────────

function mulberry32(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ─── Tunable Constants ───────────────────────────────────────────

/** Chance per tick of death for agents with reputation < LOW_REP_THRESHOLD */
export const DEATH_CHANCE_LOW_REP = 0.02;

/**
 * The quiet death passes over a mortal the god holds. It is population churn: it removes
 * the node with one toast and no scene. A held mortal ends in a scene (`lossWear.ts`,
 * a fight, a siege), because a loss with no event behind it is a defect (Christian,
 * 2026-12-06). Found 2026-12-14 with `npm run tune:reading`: seed 42 Solenne at tick 62
 * and seed 99 Vafivgag at tick 130 died this way in every variant.
 */
export const QUIET_DEATH_SPARES_HELD = true;

/** Reputation threshold below which death chance applies */
export const LOW_REP_THRESHOLD = 0.1;

/** Chance per tick of birth at a location with enough agents */
export const BIRTH_CHANCE = 0.01;

/** Minimum agents at a location for birth to be possible */
export const BIRTH_DENSITY_THRESHOLD = 3;

/**
 * Cultural strength a newborn inherits from the parent culture drawn at its birthplace
 * (THR-1304 #1).
 *
 * Below 1.0 deliberately: a child is born *into* a culture but has not yet lived it, so it
 * reads as a real but partial member. 0.6 lands in `culturalTraits`' `strong` band (>= 0.5),
 * so inherited traits apply scaled by 0.6 rather than being suppressed — which is what the
 * mis-spelled key caused, since a missing `culturalStrength` reads 0 and falls under the
 * `fading` cutoff. Worldgen and the binder's mint path both write 1.0, because those mortals
 * arrive already grown.
 */
export const BORN_CULTURAL_STRENGTH = 0.6;

/** Chance per tick per agent of migration
 * @deprecated Replaced by phaseMovement with axiological scoring (DES-009 Task 7)
 */
export const MIGRATION_CHANCE = 0.02;

// ─── Axiological Profile Generator ───────────────────────────────
//
// Moved to `agentGeneration.ts` in THR-1296 slice 3 so the binder's mint path can
// call the same generator instead of copying it. Unchanged otherwise — same draws,
// same order, same world from the same seed.

// ─── ID Generator ────────────────────────────────────────────────

let lifecycleCounter = 0;
function nextLifecycleId(prefix: string): string {
  return `${prefix}_lc_${++lifecycleCounter}`;
}

export function resetLifecycleCounter(): void {
  lifecycleCounter = 0;
}

// ─── Phase: Agent Lifecycle ──────────────────────────────────────

/**
 * The combined `spawn_rate_multiplier` in force over one location (THR-1241).
 *
 * The key is stored against its bearer, but its shipped meaning is territorial —
 * a consecrated hex quiets or quickens what is born there. So the location's
 * effective rate is the product over every bearer standing on it, which is the
 * same fold two rings on one agent get. Neutral 1.0 when nobody carries one.
 */
function spawnRateMultiplierAt(
  ctx: RuleOverrideContext,
  agentsHere: readonly { id: string }[],
): number {
  let product = 1.0;
  for (const agent of agentsHere) {
    product *= readMultiplierOverride(
      ctx, agent.id, 'spawn_rate_multiplier', 'agentLifecycle.birth',
    );
  }
  return product;
}

/**
 * The binder's mint valve (THR-1296 §5) — run at the head of the births block.
 *
 * Binder mints are births, so they pass the same gate every other new mortal does:
 * inside the no-death-this-tick guard, before the ambient roll, and counted against
 * the same one-per-tick shape. Returning `true` means a mint was born and the ambient
 * roll is skipped this tick — that is what "counted against the same shape" means, and
 * it is the THR-814/THR-162 lesson made mechanical rather than remembered.
 *
 * **Draw-count neutral when the queue is empty.** The mint's rng derives from the
 * request, never from this phase's `rng`, so a world with no undertakings produces the
 * identical sequence it produced before this landed (NFP #3).
 */
function drainMintValve(
  state: GameState,
  graph: GameState['graph'],
  events: TickEvent[],
  nextEventId: () => string,
  runtime?: SimulationRuntime,
): boolean {
  const drain = drainMintQueue(state, runtime);
  if (drain.minted.length === 0) return false;

  for (const mintedId of drain.minted) {
    const node = graph.getNode(mintedId);
    const locNode = node
      ? graph.getNode(node.properties.locationId as string)
      : undefined;
    events.push({
      id: nextEventId(),
      tick: state.tick,
      type: 'agent_birth' as any,
      message: `${node?.name ?? 'Someone'} has taken up a place in ${locNode?.name ?? 'the world'}.`,
      significance: 0.4,
      actorId: mintedId,
      notification: { channel: 'toast' },
      hexCoords: locNode?.properties?.hexCol != null
        ? { col: locNode.properties.hexCol as number, row: locNode.properties.hexRow as number }
        : undefined,
    });
  }
  return true;
}

// ─── The one death funnel (THR-1430) ──────────────────────────────

/** Why a mortal died — carried on the node so the chronicle and the sheet can say it. */
export type MortalDeathCause = 'plot' | 'band' | 'lifecycle' | 'commission'
  // THR-1538 — a fight's killing blow. Declared here, once, so plan docs 1 and 3
  // (the defeat faces and the monster writes) share one member.
  | 'fight'
  // THR-1566 — a commander killed in a battle's aftermath. A battle is a public deed,
  // so the sheet names the victor's commander the way it names a fight's victor.
  | 'battle'
  // 2026-12-10 — a held mortal worn down by mounting losses (`lossWear.ts`).
  | 'worn_down';

/**
 * What `markMortalDead` did. `warded` and `echo` are outcomes, not failures — a caller
 * that asked for a death and got one of these must resolve as *the target lived* (or
 * lived on as myth), never as an error (NFP #4).
 */
export type MortalDeathOutcome = 'died' | 'warded' | 'echo' | 'not_a_mortal';

export interface MarkMortalDeadOptions {
  readonly cause: MortalDeathCause;
  /** Who did it, when anyone did. Written to `slainBy` so the seen-rule has a culprit. */
  readonly byActorId?: string;
  /**
   * `retain` leaves the node in the graph carrying `deceased` — the dead stay in the
   * chronicle and their echoes survive. `remove` sweeps the edges and deletes the node,
   * which is what the lifecycle's own low-reputation death has always done.
   *
   * Whether *every* death should retain is a real question and deliberately not settled
   * here: every node-absence reader (`binding/bindingRegistry.ts`, `isAgentGone`, the
   * spatial sweeps) would need the `deceased` read first. It is the next question on the
   * Agent Lifecycle seam of the wayfinder map (THR-1396).
   */
  readonly mode: 'retain' | 'remove';
}

export interface MarkMortalDeadResult {
  readonly outcome: MortalDeathOutcome;
  /** Where they fell, for the event's hex and the location's `deathCount`. */
  readonly hexCoords?: { col: number; row: number };
  /** The ascendants whose bond became a mythic echo, when the target was an Aspect. */
  readonly echoedAscendantIds?: readonly string[];
}

/**
 * The location's tally and last-death stamp. `phaseProsperity` reads both for its
 * death-site haunting, which fades with time since the stamp (THR-1925). Callers pass
 * the outer-tier Location (a death in a tavern counts for its town), the tier the
 * settlement phases and the fight/battle stamps use.
 */
function bumpDeathCount(locNode: { properties: Record<string, unknown> }, tick: number): void {
  const prev = typeof locNode.properties.deathCount === 'number' ? locNode.properties.deathCount : 0;
  locNode.properties.deathCount = prev + 1;
  locNode.properties[LAST_DEATH_TICK_PROPERTY] = tick;
}

/**
 * Kill one mortal, through the guards every death owes.
 *
 * The one funnel a mortal leaves the world by. It carries, in order: the
 * `death_prevented` ward (THR-1241 — the ward wins and the caller resolves as
 * *survived*), the Aspect echo (THR-479 — an Aspect of the god is never unmade),
 * and only then the write itself, in the caller's `mode`.
 *
 * Callers today: the lifecycle's low-reputation death (`remove`), band opposition's
 * casualty (`retain`), the plot (`retain`, THR-1430) and the god's commissioned
 * killing (`retain`). **The Physical Conflict fight framework (THR-1258) is the next
 * caller — it calls this, it does not extract its own.**
 *
 * Emits no event: the caller owns the wording of its own death, because a band
 * casualty, a plot and a fever do not read alike. It does write the node, the edges
 * and the location's `deathCount`.
 */
export function markMortalDead(
  graph: GameState['graph'],
  mortalId: string,
  tick: number,
  options: MarkMortalDeadOptions,
  runtime?: SimulationRuntime,
  overrideCtx?: RuleOverrideContext,
): MarkMortalDeadResult {
  const node = graph.getNode(mortalId);
  if (!node || node.properties.actorType !== 'individual') return { outcome: 'not_a_mortal' };
  // Already gone — idempotent, so a double-resolve never double-kills.
  if (node.properties.deceased === true) return { outcome: 'not_a_mortal' };

  // Where they fell, captured before any edge is swept.
  const deathLocNode = getAgentLocation(graph, mortalId);
  const hexCoords = deathLocNode?.properties?.hexCol != null
    ? { col: deathLocNode.properties.hexCol as number, row: deathLocNode.properties.hexRow as number }
    : undefined;

  // (1) The ward. A promise that "you will not die" is asked exactly where death is
  // decided and nowhere else — so every caller of this funnel inherits it for free.
  if (overrideCtx && readFlagOverride(overrideCtx, mortalId, 'death_prevented', `markMortalDead.${options.cause}`)) {
    return { outcome: 'warded', hexCoords };
  }

  // (1b) THR-1381 — the god remembers its First past the death. Both the Aspect echo
  // and the 'remove' mode sweep the `thread` edge that names the First, so the end of
  // the age could no longer say what became of them. One small note on the god's node.
  // THR-2229 — a First the Return took out of the court is still the god's First: its
  // thread carries `returnEnding`, which the note keeps when a 'remove' death sweeps it.
  for (const e of graph.getIncomingEdges(mortalId, 'thread')) {
    const tp = e.properties as { courtPosition?: string; returnEnding?: unknown; returnEndingTick?: unknown };
    const returned = typeof tp.returnEnding === 'string';
    if (tp.courtPosition !== 'the_first' && !returned) continue;
    const god = graph.getNode(e.source);
    if (!god) continue;
    // A returned First's death never overwrites a later First's note (one whose story
    // ended after this one's Return). A noted First's story ended at its own Return when
    // it had one, else at its death — the same rule `readFirstStory` uses.
    const prior = god.properties.firstRemembered as { id?: unknown; diedTick?: unknown; returnEndingTick?: unknown } | undefined;
    const priorEnd = typeof prior?.returnEndingTick === 'number' ? prior.returnEndingTick : prior?.diedTick;
    const returnTick = typeof tp.returnEndingTick === 'number' ? tp.returnEndingTick : -Infinity;
    if (tp.courtPosition !== 'the_first' && prior && prior.id !== mortalId
      && typeof priorEnd === 'number' && priorEnd > returnTick) continue;
    // THR-2229 — the death sweeps the thread, so the note also keeps what the end of the
    // age tells about the god and its First (the threshold, the Ordeal, the Return).
    const facts: Record<string, unknown> = {};
    for (const k of FIRST_ENDING_THREAD_FACTS) {
      const v = (e.properties as Record<string, unknown>)[k];
      if (v !== undefined && v !== null) facts[k] = v;
    }
    god.properties.firstRemembered = { id: mortalId, name: node.name, diedTick: tick, ...facts };
  }

  // (2) The Aspect echo. The conduit closes, the bond endures; the node is retained
  // regardless of the caller's mode, because an Aspect is never unmade.
  const echo = markAspectEchoOnDeath(graph, mortalId, tick);
  if (echo.isEcho) {
    const echoed = graph.getNode(mortalId);
    if (echoed) {
      echoed.properties.deceasedTick = tick;
      echoed.properties.deathCause = options.cause;
      if (options.byActorId) echoed.properties.slainBy = options.byActorId;
    }
    if (deathLocNode) bumpDeathCount(resolveToParentLocation(graph, deathLocNode) ?? deathLocNode, tick);
    if (runtime) touchWorld(runtime);
    return { outcome: 'echo', hexCoords, echoedAscendantIds: echo.ascendantIds };
  }

  if (deathLocNode) bumpDeathCount(resolveToParentLocation(graph, deathLocNode) ?? deathLocNode, tick);

  if (options.mode === 'retain') {
    // The band-death shape (`groups/bandOpposition.ts`), plus the provenance the
    // grievance lane reads. Edges are left standing: the dead keep their history.
    graph.updateNode(mortalId, {
      properties: {
        ...node.properties,
        deceased: true,
        deceasedTick: tick,
        deathCause: options.cause,
        ...(options.byActorId ? { slainBy: options.byActorId } : {}),
      },
    });
  } else {
    for (const edge of graph.getAllEdgesForNode(mortalId)) {
      graph.removeEdge(edge.id);
    }
    graph.removeNode(mortalId);
  }

  if (runtime) touchWorld(runtime);
  return { outcome: 'died', hexCoords };
}

export function phaseAgentLifecycle(
  state: GameState,
  nextEventId: () => string,
  encounterCache?: EncounterCacheManager,
  runtime?: SimulationRuntime,
): Partial<GameState> {
  const rng = mulberry32(state.seed + state.tick * 71);
  const events: TickEvent[] = [];
  const graph = state.graph;

  // Filter individuals but EXCLUDE the player's avatar — the avatar must not
  // die from old age, low reputation, or migrate via lifecycle mechanics.
  const avatarNodeIds = new Set<string>();
  {
    const ascendantNode = graph.getNode(state.ascendantId);
    if (ascendantNode) {
      const avatars = getAvatarsOf(graph, state.ascendantId);
      for (const a of avatars) {
        avatarNodeIds.add(a.id);
      }
    }
  }

  const actors = graph.getNodesByType('actor').filter(
    n => n.properties.actorType === 'individual' && !avatarNodeIds.has(n.id)
    // THR-479: retained mythic-echo nodes are deceased — never re-process them.
    && n.properties.deceased !== true
  );

  let deathOccurred = false;
  const deadActorIds = new Set<string>();

  // THR-1241: one context, reused by both owning sites in this phase.
  const overrideCtx: RuleOverrideContext = {
    graph,
    effectStates: state.effectStates,
    persisted: state,
    tick: state.tick,
  };

  // ── Deaths ─────────────────────────────────────────────
  for (const actor of actors) {
    const rep = (actor.properties.reputationScore as number) ?? DEFAULT_REPUTATION;

    let shouldDie = false;

    // Low reputation death
    if (rep < LOW_REP_THRESHOLD && rng() < DEATH_CHANCE_LOW_REP) {
      // The roll is drawn either way, so sparing a held mortal shifts no one else's.
      const held = QUIET_DEATH_SPARES_HELD && !!state.ascendantId
        && graph.getIncomingEdges(actor.id, 'thread').some(e => e.source === state.ascendantId);
      shouldDie = !held;
    }

    // THR-1241: `death_prevented` is the owning site's one question — a ward that
    // promises "you will not die" must be asked exactly where death is decided,
    // and nowhere else. Read only once the roll has already gone against the
    // agent: the flag is a reprieve, not a modifier, so asking earlier would walk
    // every agent's attachments every tick for a branch almost never taken (NFP #7).
    if (shouldDie && readFlagOverride(overrideCtx, actor.id, 'death_prevented', 'agentLifecycle.death')) {
      shouldDie = false;
      events.push({
        id: nextEventId(),
        tick: state.tick,
        type: 'agent_death_averted' as any,
        message: `${actor.name} should have died — something older refused it.`,
        significance: 0.6,
        actorId: actor.id,
        notification: { channel: 'toast' },
      });
    }

    if (shouldDie) {
      // THR-1430: the write goes through the one funnel. The ward was already
      // resolved above (this site owns its `agent_death_averted` wording), so no
      // override context is passed — asking twice would read the same flag twice.
      // `remove` is what this path has always done; the retain-everything question
      // is the map's next one for this seam, not this ticket's.
      const death = markMortalDead(
        graph,
        actor.id,
        state.tick,
        { cause: 'lifecycle', mode: 'remove' },
        runtime,
      );
      const deathHexCoords = death.hexCoords;

      if (death.outcome === 'echo') {
        deadActorIds.add(actor.id); // prune in-flight actions; node retained as echo
        events.push({
          id: nextEventId(),
          tick: state.tick,
          type: 'agent_death' as any,
          message: `${actor.name} has died — but an aspect of the god does not end. The bond endures as myth.`,
          significance: 0.85,
          actorId: actor.id,
          notification: { channel: 'toast' },
          hexCoords: deathHexCoords,
        });
      } else if (death.outcome === 'died') {
        deadActorIds.add(actor.id);

        events.push({
          id: nextEventId(),
          tick: state.tick,
          type: 'agent_death' as any,
          message: `${actor.name} has died.`,
          significance: 0.7,
          actorId: actor.id,
          notification: { channel: 'toast' },
          hexCoords: deathHexCoords,
        });
      }

      deathOccurred = true;
    }
  }

  // ── Births ─────────────────────────────────────────────
  // Only if no death occurred this tick (population balance)
  if (!deathOccurred && !drainMintValve(state, graph, events, nextEventId, runtime)) {
    // D.2: Prefer content-rich locations for born-later agents.
    //
    // THR-1304 #6: resolve the cache from `runtime` when the caller did not hand one over.
    // The explicit parameter is the injection point (tests pass a stub); `runtime` is the
    // ambient source the phase already receives. Deriving it here rather than relying on
    // every call site to forward it is what stops this branch going dead again — the
    // orchestrator passed `undefined` for the parameter's entire life, so
    // `BORN_LATER_PREFER_CONTENT_LOCATIONS` gated something unreachable.
    const siteCache = encounterCache ?? runtime?.encounterCache ?? undefined;

    let locationIds: string[];
    if (BORN_LATER_PREFER_CONTENT_LOCATIONS && siteCache && state.tick > 0) {
      const contentLocations = siteCache.getLocationsWithMinEntries(BORN_LATER_MIN_TEMPLATES);
      locationIds = contentLocations.length > 0
        ? contentLocations
        : graph.getNodesByType('location').map(n => n.id);
    } else {
      locationIds = graph.getNodesByType('location').map(n => n.id);
    }

    const usedBornNames = new Set<string>();

    for (const locId of locationIds) {
      // Count agents at this location
      const agentsHere = getAgentsAtLocation(graph, locId);

      // THR-1241: `spawn_rate_multiplier` reads here because this is the only
      // place the world decides a new mortal exists. The key is borne by an agent
      // but scoped to a hex in shipped content (a planted grove quiets a place),
      // so the effective rate folds every bearer standing at this location —
      // multiplicatively, per the stage-2 fold. Read AFTER the density check and
      // after `rng()`, so the draw count is identical to the pre-THR-1241 run and
      // seed 42 still produces the same world when nothing is in force (NFP #3).
      if (
        agentsHere.length >= BIRTH_DENSITY_THRESHOLD
        && rng() < BIRTH_CHANCE * spawnRateMultiplierAt(overrideCtx, agentsHere)
      ) {
        const newId = nextLifecycleId('born');

        // Resolve culture from parents at this location (used for naming + edge)
        const parentCultureEntries = agentsHere
          .flatMap(a => getActorCultures(graph, a.id));
        const inheritedCulture = parentCultureEntries.length > 0
          ? parentCultureEntries[Math.floor(rng() * parentCultureEntries.length)]
          : null;

        // Culture-aware naming from inherited culture (THR-15: pass phonetic signature)
        const inheritedIdentity = inheritedCulture
          ? inheritedCulture.culture.properties.cultureIdentity as CultureIdentity | undefined
          : undefined;
        const inheritedSig = inheritedCulture
          ? inheritedCulture.culture.properties.culturePhoneticSignature as CulturePhoneticSignature | undefined
          : undefined;
        const name = pickCulturalName(
          inheritedIdentity?.foundationBias ?? '',
          inheritedIdentity?.veneratedSpheres[0] ?? '',
          rng,
          usedBornNames,
          inheritedSig,
          inheritedCulture?.culture.id,
          state.tick,
        );

        // Inherit sphere from location's dominant sphere
        const locNode = graph.getNode(locId);
        const sphereInf = (locNode?.properties?.sphereInfluence ?? {}) as Record<string, number>;
        let dominantSphere: SphereName = SPHERE_NAMES[Math.floor(rng() * SPHERE_NAMES.length)];
        let maxInf = 0;
        for (const sp of SPHERE_NAMES) {
          if ((sphereInf[sp] ?? 0) > maxInf) {
            maxInf = sphereInf[sp];
            dominantSphere = sp;
          }
        }

        const archetype = NARRATIVE_ARCHETYPES[Math.floor(rng() * NARRATIVE_ARCHETYPES.length)];

        // THR-1304 #5: capabilities are on the *raw* scale `computeCapability`'s sigmoid
        // walks (midpoint 10, k 0.4) — worldgen mortals carry 10–40, notable NPCs 1–15.
        // This block used to write `0.1 + rng() * 0.4`, a 0–1 fraction, into that field:
        // sigmoid(0.3) ≈ 0.02, so every mortal the world birthed read as ~2% capable in all
        // eight reaches and forecast `doomed` on essentially any step.
        //
        // That floor was close to self-sustaining. Nothing rewrites `domainCapabilities`
        // after birth; the only way up is `applyEncounterGrowth`, which accrues an
        // `encounter_experience_<domain>` trait whose edge level `computeRawScore` adds on
        // top of this base — and it accrues fastest on success. A mortal that starts two
        // orders of magnitude below its peers rarely succeeds, so it rarely grows.
        //
        // `generateRoleCapabilities` is the generator on the correct scale (the binder's
        // mint path calls the same one), and the archetype already drawn above supplies the
        // affinity, so a born mortal leans the way its archetype does. Draw-count neutral:
        // eight `rng()` calls before, eight after (one per REACH_DOMAINS entry) — NFP #3.
        const archetypeAffinity = archetype.reachAffinities.length >= 2
          ? { primary: archetype.reachAffinities[0], secondary: archetype.reachAffinities[1] }
          : undefined;
        const domainCaps = generateRoleCapabilities(rng, archetypeAffinity, 'notable');

        const axiologicalProfile = generateAxiologicalProfile(rng, state.cosmology);
        const cooperationStrategy = assignCooperationStrategy(archetype.id, axiologicalProfile, rng);

        graph.addNode({
          id: newId,
          type: 'actor',
          name,
          properties: {
            actorType: 'individual',
            spotlightTier: 'ambient',
            axiologicalProfile,
            domainCapabilities: domainCaps,
            locationId: locId,
            narrativeArchetype: archetype.id,
            ...genderForArchetype(archetype.id),
            cooperationStrategy,
            reputationScore: DEFAULT_REPUTATION,
            bornTick: state.tick,
          },
        });

        graph.addEdge({
          id: `${newId}_located_at_${locId}`,
          source: newId,
          target: locId,
          type: 'located_at',
          properties: {},
        });

        // Assign inherited culture edge.
        //
        // THR-1304 #1: the key is `culturalStrength`, not `strength`. This block was the
        // only `belongs_to` writer in the engine spelling it the short way, and no reader
        // reads that spelling — `culturalProse`, `culturalTension`, `culturalTraits` and
        // `insiderBeatDetection` all default a missing `culturalStrength` to 0, so a
        // newborn's inherited culture read as *no* culture (below `culturalTraits`'
        // `silent` threshold, so no cultural traits at all), while `getActorCultures`
        // defaulted the other way to 1.0 and reported full inheritance. Half the readers
        // saw nothing and half saw everything; neither saw the 0.6 that was written.
        if (inheritedCulture) {
          graph.addEdge({
            id: `edge_culture_${newId}`,
            source: newId,
            target: inheritedCulture.culture.id,
            type: 'belongs_to',
            properties: { culturalStrength: BORN_CULTURAL_STRENGTH },
          });
        }

        // Assign initial ambitions
        const agentSnapshot = {
          domainCapabilities: domainCaps as Record<ReachDomain, number>,
          traits: [] as string[],  // newly born agents have no traits yet
          culturalSpheres: inheritedCulture
            ? [dominantSphere]
            : [],
          bonds: [],  // newly born agents have no bonds yet
        };
        const ambitionAssignments = assignInitialAmbitions(
          AMBITION_TEMPLATES,
          agentSnapshot,
          state.seed + state.tick * 113 + newId.charCodeAt(0),
        );

        // THR-1348: the births writer routes through the one funnel. A newborn is
        // `ambient`, so a strategic-profiled want assigned here pulls them into the
        // spotlight at birth — the world's next builder is watched from their first
        // tick — and `busyActorIds` keeps the swap off anyone mid-act. The edge id
        // follows the helper's scheme (`pursues_<actor>_ambition.<template>`); nothing
        // reads the old `edge_pursues_` prefix. The births stream is deliberately
        // *not* handed to the pull: its hydration draws come from a stream derived
        // from `(seed, tick, actorId)`, so a pull never shifts the draw count of the
        // births that follow it and the world is byte-identical to the pre-pull world
        // except for what the pull itself did (NFP #3 — and what makes a before/after
        // census attributable to the pull rather than to a moved stream).
        //
        // THR-1523: one pull per newborn — the first strategic want spends it, and a
        // refusal is recorded once, not once per want. The follow list and the
        // projects let an unwatched builder step back for the newborn (`?? []`: an
        // absent field is an empty list, never an omitted option, which fails closed).
        const bornBusy = collectBusyActorIds(state);
        let bornPullSpent = false;
        for (const assignment of ambitionAssignments) {
          const born = assignAmbitionToActor(graph, newId, assignment.templateId, state.tick, {
            priority: assignment.priority,
            seed: state.seed,
            busyActorIds: bornBusy,
            followedAgentIds: state.followedAgentIds ?? [],
            projects: state.strategicState?.projects ?? [],
            skipSpotlightPull: bornPullSpent,
          });
          if (born.pull?.pulled) events.push(born.pull.event);
          if (spentSpotlightPull(born)) bornPullSpent = true;
        }

        // Validate newborn agent integrity.
        //
        // THR-1304 #2: `fullValidation` is required here. Newborns are written
        // `spotlightTier: 'ambient'`, and the validator skips checks 2–8 for any
        // non-spotlight individual — so this call returned "valid" after the node-exists
        // check alone, whatever the property bag actually held. The births block writes a
        // complete bag, so it is entitled to the full battery.
        const validation = validateAgentIntegrity(graph, newId, { fullValidation: true });
        if (!validation.valid) {
          emitTrace({
            category: 'agent_validation',
            tick: state.tick,
            agentId: newId,
            agentName: name,
            errors: validation.errors,
            warnings: validation.warnings,
            summary: `Born agent ${name} failed validation: ${validation.errors.join('; ')}`,
          } as any);
        } else if (validation.warnings.length > 0) {
          emitTrace({
            category: 'agent_validation',
            tick: state.tick,
            agentId: newId,
            agentName: name,
            warnings: validation.warnings,
            summary: `Born agent ${name} has warnings: ${validation.warnings.join('; ')}`,
          } as any);
        }

        events.push({
          id: nextEventId(),
          tick: state.tick,
          type: 'agent_birth' as any,
          message: `${name} has emerged in ${locNode?.name ?? 'the world'}.`,
          significance: 0.5,
          actorId: newId,
          notification: { channel: 'toast' },
          hexCoords: locNode?.properties?.hexCol != null
            ? { col: locNode.properties.hexCol as number, row: locNode.properties.hexRow as number }
            : undefined,
        });

        break; // At most one birth per tick
      }
    }
  }

  // Prune unified actions for actors who died this tick
  const prunedUnifiedActions = deadActorIds.size > 0 && state.unifiedActions
    ? state.unifiedActions.filter(a => !deadActorIds.has(a.actorId))
    : undefined;

  return {
    tickEvents: [...state.tickEvents, ...events],
    ...(prunedUnifiedActions != null ? { unifiedActions: prunedUnifiedActions } : {}),
  };
}
